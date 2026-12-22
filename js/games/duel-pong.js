// Cyber Duel — 3D perspective air-hockey/table-tennis court, 480Hz sub-stepped Magnus spin physics & predictive AI
import { createHiDPICanvas, pointerToCanvas, drawBevelBlock, draw3DSphere, drawOverlayCard } from './engine.js';

export function mountDuelPong(container, { onScore, getBest, sound }) {
  const W = 740;
  const H = 440;

  // Logical court coordinates: u in [0..TABLE_W], v in [0..TABLE_H], z >= 0 (elevation)
  const TABLE_W = 680;
  const TABLE_H = 350;
  const PADDLE_X1 = 30;
  const PADDLE_X2 = TABLE_W - 30;
  const PADDLE_THICK = 14;
  const WIN_SCORE = 7;

  // 3D Trapezoidal Perspective Court Parameters
  const COURT_TOP_Y = 72;
  const COURT_BOT_Y = 382;
  const TOP_SCALE = 0.84;
  const BOT_SCALE = 1.02;
  const FRONT_LIP_H = 22;

  const FIXED_DT = 1 / 120;
  const SUBSTEPS = 4; // 480Hz puck physics
  const MAGNUS_K = 0.34; // ay += spin * vx * k

  const { canvas, ctx } = createHiDPICanvas(container, W, H);

  //Clickable mode toggle pill bounds on canvas HUD
  const MODE_BTN = { x: W * 0.5 - 66, y: 12, w: 132, h: 26 };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Projects logical table coordinates (u, v, z) onto 3D trapezoidal perspective canvas
  function projectCourt(u, v, z = 0) {
    const rawT = v / TABLE_H;
    // Slight homography foreshortening so far half compresses naturally
    const perspT = rawT / (1.14 - 0.14 * rawT);
    const scale = TOP_SCALE + (BOT_SCALE - TOP_SCALE) * perspT;
    const syFloor = COURT_TOP_Y + (COURT_BOT_Y - COURT_TOP_Y) * perspT;
    const sx = W * 0.5 + (u - TABLE_W * 0.5) * scale;
    const sy = syFloor - z * scale;
    return { sx, sy, syFloor, scale };
  }

  // Unprojects canvas pointer Y back to logical court v in [0..TABLE_H]
  function unprojectPointerV(canvasY) {
    const p = clamp((canvasY - COURT_TOP_Y) / (COURT_BOT_Y - COURT_TOP_Y), 0, 1);
    const rawT = (1.14 * p) / (1 + 0.14 * p);
    return clamp(rawT * TABLE_H, 0, TABLE_H);
  }

  let twoPlayer = false;
  let p1Y = TABLE_H * 0.5;
  let p2Y = TABLE_H * 0.5;
  let prevP1Y = TABLE_H * 0.5;
  let prevP2Y = TABLE_H * 0.5;
  let pointerTargetY = null;
  let p1Vel = 0;
  let p2Vel = 0;

  let p1H = 78;
  let p2H = 78;
  let p1Wide = 0;
  let p2Wide = 0;
  let p1PowerArmed = false;
  let p2PowerArmed = false;
  let smashWindow = 0; // Active Spacebar smash window!

  let p1Score = 0;
  let p2Score = 0;
  let sessionScore = 0;
  let rally = 0;
  let serveWait = 0;
  let nextServeDir = 1;
  let matchWinner = 0; // 0 = playing, 1 = P1, 2 = P2/KI

  let balls = [];
  let gate = null; // { x, y, kind: 'wide'|'multi'|'power', r, phase }
  let gateTimer = 4.5;
  let aiTargetY = TABLE_H * 0.5;
  let aiRecalcTimer = 0;

  let particles = [];
  let keys = {};
  let shake = 0;
  let time = 0;
  let paused = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  function burstCourt(u, v, color, count = 12) {
    const p = projectCourt(u, v, 8);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 195;
      const life = 0.28 + Math.random() * 0.14;
      particles.push({ x: p.sx, y: p.sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, maxLife: life, color });
    }
  }

  function spawnPuck(dir = 1, power = false) {
    rally = 0;
    serveWait = 0;
    const a = (Math.random() - 0.5) * 0.62;
    const sp = power ? 470 : 370;
    balls = [
      {
        x: TABLE_W * 0.5,
        y: TABLE_H * 0.5,
        prevX: TABLE_W * 0.5,
        prevY: TABLE_H * 0.5,
        vx: Math.cos(a) * sp * dir,
        vy: Math.sin(a) * sp,
        spin: (Math.random() - 0.5) * 0.8,
        r: 9,
        z: 7,
        lastHit: dir > 0 ? 1 : 2,
        powerShot: power,
        trail: [],
      },
    ];
  }

  function restart() {
    p1Score = 0;
    p2Score = 0;
    sessionScore = 0;
    rally = 0;
    matchWinner = 0;
    p1Y = TABLE_H * 0.5;
    p2Y = TABLE_H * 0.5;
    prevP1Y = p1Y;
    prevP2Y = p2Y;
    pointerTargetY = null;
    p1Vel = 0;
    p2Vel = 0;
    p1Wide = 0;
    p2Wide = 0;
    p1PowerArmed = false;
    p2PowerArmed = false;
    smashWindow = 0;
    gate = null;
    gateTimer = 4.2;
    particles = [];
    shake = 0;
    accumulator = 0;
    onScore(0);
    spawnPuck(Math.random() < 0.5 ? 1 : -1);
  }

  function toggleMode() {
    twoPlayer = !twoPlayer;
    pointerTargetY = null;
    sound.click();
    restart();
  }

  function triggerServeOrSmash() {
    if (matchWinner !== 0) {
      restart();
      return;
    }
    if (paused) return;
    if (balls.length === 0 && serveWait > 0) {
      spawnPuck(nextServeDir, true);
      sound.shoot(false);
      return;
    }
    smashWindow = 0.22;
  }

  // Predictive AI: simulates puck trajectory + wall bounces + partial spin drift to PADDLE_X2
  function predictBallLandingY(b, tier) {
    if (!b || b.vx <= 15) return TABLE_H * 0.5;
    let sx = b.x;
    let sy = b.y;
    let svx = b.vx;
    let svy = b.vy;
    // Higher AI tiers read more of the Magnus curve!
    const spinReadFactor = Math.min(0.92, 0.35 + tier * 0.11);
    let sSpin = b.spin * spinReadFactor;
    const stepDt = 1 / 60;
    let steps = 0;

    while (sx < PADDLE_X2 - PADDLE_THICK * 0.5 && steps < 140) {
      svy += sSpin * svx * MAGNUS_K * stepDt;
      sSpin *= Math.pow(0.88, stepDt);
      sx += svx * stepDt;
      sy += svy * stepDt;
      if (sy - b.r < 0) {
        sy = b.r;
        svy = Math.abs(svy);
      } else if (sy + b.r > TABLE_H) {
        sy = TABLE_H - b.r;
        svy = -Math.abs(svy);
      }
      steps += 1;
    }

    // Add slight human-like aim offset so AI tries to angle returns & stays beatable on lower tiers
    const maxErr = Math.max(4, 24 - tier * 3.5);
    const offset = Math.sin(time * 2.7 + b.y * 0.05) * maxErr;
    return clamp(sy + offset, p2H * 0.4, TABLE_H - p2H * 0.4);
  }

  function physicsStep(dt) {
    prevP1Y = p1Y;
    prevP2Y = p2Y;
    for (const b of balls) {
      b.prevX = b.x;
      b.prevY = b.y;
    }

    time += dt;
    shake = Math.max(0, shake - dt * 28);
    smashWindow = Math.max(0, smashWindow - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (matchWinner !== 0) return;

    p1Wide = Math.max(0, p1Wide - dt);
    p2Wide = Math.max(0, p2Wide - dt);
    p1H += ((p1Wide > 0 ? 118 : 78) - p1H) * Math.min(1, dt * 14);
    p2H += ((p2Wide > 0 ? 118 : 78) - p2H) * Math.min(1, dt * 14);

    // P1 Controls (W/S or Mouse in 1P mode)
    const padSpeed = 455;
    if (keys['w'] || keys['s'] || ( !twoPlayer && (keys['arrowup'] || keys['arrowdown']) )) {
      pointerTargetY = null;
      if (keys['w'] || (!twoPlayer && keys['arrowup'])) p1Y -= padSpeed * dt;
      if (keys['s'] || (!twoPlayer && keys['arrowdown'])) p1Y += padSpeed * dt;
    } else if (!twoPlayer && pointerTargetY !== null) {
      p1Y += (pointerTargetY - p1Y) * Math.min(1, dt * 32);
    }

    // P2 Controls (ArrowUp/ArrowDown in 2P mode, or Smart Predictive AI in 1P mode)
    const aiTier = 1 + Math.min(5, Math.floor((p1Score + Math.max(0, p1Score - p2Score)) / 2));
    if (twoPlayer) {
      if (keys['arrowup']) p2Y -= padSpeed * dt;
      if (keys['arrowdown']) p2Y += padSpeed * dt;
    } else {
      aiRecalcTimer -= dt;
      if (aiRecalcTimer <= 0) {
        // Pick the most urgent incoming puck (closest time-to-impact heading right)
        let threat = null;
        let bestEta = Infinity;
        for (const b of balls) {
          if (b.vx > 0) {
            const eta = (PADDLE_X2 - b.x) / Math.max(40, b.vx);
            if (eta < bestEta) {
              bestEta = eta;
              threat = b;
            }
          }
        }
        aiTargetY = threat ? predictBallLandingY(threat, aiTier) : TABLE_H * 0.5;
        aiRecalcTimer = Math.max(0.035, 0.11 - aiTier * 0.012);
      }
      const aiMaxSpd = Math.min(470, 275 + aiTier * 36);
      const diff = aiTargetY - p2Y;
      const desiredStep = diff * (6.5 + aiTier * 1.1) * dt;
      p2Y += clamp(desiredStep, -aiMaxSpd * dt, aiMaxSpd * dt);
    }

    p1Y = clamp(p1Y, p1H * 0.5, TABLE_H - p1H * 0.5);
    p2Y = clamp(p2Y, p2H * 0.5, TABLE_H - p2H * 0.5);

    p1Vel = p1Vel * 0.5 + ((p1Y - prevP1Y) / dt) * 0.5;
    p2Vel = p2Vel * 0.5 + ((p2Y - prevP2Y) / dt) * 0.5;

    if (balls.length === 0) {
      serveWait -= dt;
      if (serveWait <= 0) spawnPuck(nextServeDir, false);
      return;
    }

    // Powerup Gate spawning
    if (gate) {
      gate.phase += dt * 4;
    } else {
      gateTimer -= dt;
      if (gateTimer <= 0) {
        const roll = Math.random();
        const kind = roll < 0.35 ? 'wide' : roll < 0.68 ? 'multi' : 'power';
        gate = {
          x: TABLE_W * 0.5 + (Math.random() - 0.5) * 150,
          y: 65 + Math.random() * (TABLE_H - 130),
          kind,
          r: 18,
          phase: 0,
        };
        gateTimer = 8.5;
      }
    }

    // 480Hz Sub-stepped Puck Physics with Magnus Effect!
    const subDt = dt / SUBSTEPS;
    const spawnedBalls = [];

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.trail.push({ x: b.x, y: b.y, spin: b.spin, power: b.powerShot });
      if (b.trail.length > 15) b.trail.shift();

      b.z = 7 + (b.powerShot ? 3.5 : 0);

      let scored = false;
      for (let s = 0; s < SUBSTEPS; s++) {
        // Real Magnus effect: ay += spin * vx * k (conserving target rally speed smoothly)
        const targetSp = Math.hypot(b.vx, b.vy);
        const ay = b.spin * b.vx * MAGNUS_K;
        b.vy += ay * subDt;
        // Clamp extreme vertical stall so puck always progresses cleanly across table
        if (Math.abs(b.vy) > targetSp * 0.84) {
          b.vy = Math.sign(b.vy) * targetSp * 0.84;
        }
        const signVx = b.vx >= 0 ? 1 : -1;
        b.vx = signVx * Math.sqrt(Math.max(120 * 120, targetSp * targetSp - b.vy * b.vy));
        b.spin *= Math.pow(0.89, subDt);

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Top & Bottom court rail bounces
        if (b.y - b.r < 0) {
          b.y = b.r;
          b.vy = Math.abs(b.vy);
          b.spin *= 0.74;
          sound.click();
        } else if (b.y + b.r > TABLE_H) {
          b.y = TABLE_H - b.r;
          b.vy = -Math.abs(b.vy);
          b.spin *= 0.74;
          sound.click();
        }

        // Powerup Gate pickup
        if (gate && Math.hypot(b.x - gate.x, b.y - gate.y) < gate.r + b.r) {
          sound.powerup();
          const gCol = gate.kind === 'wide' ? '#5eead4' : gate.kind === 'multi' ? '#fbbf24' : '#fb923c';
          burstCourt(gate.x, gate.y, gCol, 18);

          if (gate.kind === 'wide') {
            if (b.lastHit === 2) p2Wide = 9.5;
            else p1Wide = 9.5;
          } else if (gate.kind === 'power') {
            if (b.lastHit === 2) p2PowerArmed = true;
            else p1PowerArmed = true;
            b.powerShot = true;
            b.vx *= 1.24;
            b.vy *= 1.24;
            shake = Math.max(shake, 5);
          } else if (balls.length + spawnedBalls.length < 3) {
            const sp = Math.hypot(b.vx, b.vy);
            const splitA = Math.atan2(-b.vy || 80, b.vx) + (b.vy >= 0 ? -0.28 : 0.28);
            spawnedBalls.push({
              x: gate.x,
              y: gate.y,
              prevX: gate.x,
              prevY: gate.y,
              vx: Math.cos(splitA) * sp,
              vy: Math.sin(splitA) * sp,
              spin: -b.spin * 0.85,
              r: 9,
              z: 7,
              lastHit: b.lastHit,
              powerShot: false,
              trail: [],
            });
          }
          gate = null;
        }

        // Left Striker (P1) Collision
        const p1FaceX = PADDLE_X1 + PADDLE_THICK * 0.5;
        if (
          b.vx < 0 &&
          b.x - b.r <= p1FaceX &&
          b.x + b.r >= PADDLE_X1 - PADDLE_THICK &&
          Math.abs(b.y - p1Y) <= p1H * 0.5 + b.r
        ) {
          rally += 1;
          const hit = clamp((b.y - p1Y) / (p1H * 0.5), -1, 1);
          const isSmash = p1PowerArmed || smashWindow > 0;
          p1PowerArmed = false;
          smashWindow = 0;

          const baseSp = Math.min(820, Math.max(390, Math.hypot(b.vx, b.vy) / (b.powerShot ? 1.22 : 1)) * 1.055);
          const finalSp = isSmash ? Math.min(930, baseSp * 1.26) : baseSp;
          const ang = clamp(hit * 0.82 + p1Vel * 0.00055, -0.98, 0.98);

          b.vx = Math.cos(ang) * finalSp;
          b.vy = Math.sin(ang) * finalSp;
          b.x = p1FaceX + b.r + 0.1;
          // Impart real Magnus spin from moving paddle swipe! (vx > 0: downward swipe p1Vel > 0 -> spin > 0 -> ay > 0)
          b.spin = clamp(b.spin * 0.25 + p1Vel / 115 + hit * 0.95, -4.6, 4.6);
          b.lastHit = 1;
          b.powerShot = isSmash;

          sessionScore += isSmash ? 8 : 4;
          onScore(sessionScore);
          shake = Math.max(shake, isSmash ? 6 : 2.5);
          burstCourt(b.x, b.y, isSmash ? '#fb923c' : '#5eead4', isSmash ? 16 : 9);
          if (isSmash) sound.shoot(false);
          else sound.score();
        }

        // Right Striker (P2 / AI) Collision
        const p2FaceX = PADDLE_X2 - PADDLE_THICK * 0.5;
        if (
          b.vx > 0 &&
          b.x + b.r >= p2FaceX &&
          b.x - b.r <= PADDLE_X2 + PADDLE_THICK &&
          Math.abs(b.y - p2Y) <= p2H * 0.5 + b.r
        ) {
          rally += 1;
          const hit = clamp((b.y - p2Y) / (p2H * 0.5), -1, 1);
          const isSmash = p2PowerArmed || (twoPlayer && smashWindow > 0);
          p2PowerArmed = false;
          if (twoPlayer) smashWindow = 0;

          const baseSp = Math.min(820, Math.max(390, Math.hypot(b.vx, b.vy) / (b.powerShot ? 1.22 : 1)) * 1.055);
          const finalSp = isSmash ? Math.min(930, baseSp * 1.26) : baseSp;
          const ang = clamp(hit * 0.82 + p2Vel * 0.00055, -0.98, 0.98);

          b.vx = -Math.cos(ang) * finalSp;
          b.vy = Math.sin(ang) * finalSp;
          b.x = p2FaceX - b.r - 0.1;
          // Note: vx < 0 heading left, so downward swipe (p2Vel > 0) needs spin < 0 for ay = spin * vx * k > 0!
          b.spin = clamp(b.spin * 0.25 - p2Vel / 115 - hit * 0.95, -4.6, 4.6);
          b.lastHit = 2;
          b.powerShot = isSmash;

          shake = Math.max(shake, isSmash ? 6 : 2.5);
          burstCourt(b.x, b.y, isSmash ? '#fb923c' : '#a78bfa', isSmash ? 16 : 9);
          if (isSmash) sound.shoot(false);
          else sound.score();
        }

        // Goal Checks
        if (b.x < -18) {
          p2Score += 1;
          shake = 8;
          burstCourt(8, b.y, '#a78bfa', 22);
          sound.hit();
          balls.splice(i, 1);
          scored = true;
          if (p2Score >= WIN_SCORE) {
            matchWinner = 2;
            balls = [];
            sound.gameover();
          } else if (balls.length === 0 && spawnedBalls.length === 0) {
            nextServeDir = 1;
            serveWait = 0.65;
          }
          break;
        } else if (b.x > TABLE_W + 18) {
          p1Score += 1;
          sessionScore += 30 + rally * 3;
          onScore(sessionScore);
          shake = 8;
          burstCourt(TABLE_W - 8, b.y, '#5eead4', 22);
          sound.powerup();
          balls.splice(i, 1);
          scored = true;
          if (p1Score >= WIN_SCORE) {
            matchWinner = 1;
            sessionScore += 100;
            onScore(sessionScore);
            balls = [];
          } else if (balls.length === 0 && spawnedBalls.length === 0) {
            nextServeDir = -1;
            serveWait = 0.65;
          }
          break;
        }
      }

      if (scored) continue;
    }

    for (const nb of spawnedBalls) balls.push(nb);
  }

  function fillQuadPts(p0, p1, p2, p3, fillStyle, strokeStyle = null) {
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function draw3DTableArena() {
    const padU = 18;
    const padV = 14;

    // Outer chassis corners at top of table rail (z = 12) and court surface (z = 0)
    const oTL = projectCourt(-padU, -padV, 12);
    const oTR = projectCourt(TABLE_W + padU, -padV, 12);
    const oBR = projectCourt(TABLE_W + padU, TABLE_H + padV, 12);
    const oBL = projectCourt(-padU, TABLE_H + padV, 12);

    // Table drop shadow onto dark room floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.moveTo(oTL.sx - 6, oTL.sy + 26);
    ctx.lineTo(oTR.sx + 6, oTR.sy + 26);
    ctx.lineTo(oBR.sx + 10, oBR.sy + FRONT_LIP_H + 16);
    ctx.lineTo(oBL.sx - 10, oBL.sy + FRONT_LIP_H + 16);
    ctx.closePath();
    ctx.fill();

    // Extruded 3D Front Thickness Lip / Chassis Apron below front edge!
    const lipGrad = ctx.createLinearGradient(0, oBL.sy, 0, oBL.sy + FRONT_LIP_H);
    lipGrad.addColorStop(0, '#1e293b');
    lipGrad.addColorStop(0.5, '#0f172a');
    lipGrad.addColorStop(1, '#070b13');
    ctx.fillStyle = lipGrad;
    ctx.beginPath();
    ctx.moveTo(oBL.sx, oBL.sy);
    ctx.lineTo(oBR.sx, oBR.sy);
    ctx.lineTo(oBR.sx, oBR.sy + FRONT_LIP_H);
    ctx.lineTo(oBL.sx, oBL.sy + FRONT_LIP_H);
    ctx.closePath();
    ctx.fill();

    // Glowing front chassis LED trim strip
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(oBL.sx + 18, oBL.sy + FRONT_LIP_H * 0.55);
    ctx.lineTo(W * 0.5 - 8, oBL.sy + FRONT_LIP_H * 0.55);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.42)';
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + 8, oBR.sy + FRONT_LIP_H * 0.55);
    ctx.lineTo(oBR.sx - 18, oBR.sy + FRONT_LIP_H * 0.55);
    ctx.stroke();

    // Elevated Outer Rim Top Deck
    fillQuadPts(oTL, oTR, oBR, oBL, '#1e2636', 'rgba(255, 255, 255, 0.14)');

    // Recessed Arena Floor (z = 0) + Visible Back Inner Wall Face (z = 12 down to z = 0 at v = 0)!
    const fTL = projectCourt(0, 0, 0);
    const fTR = projectCourt(TABLE_W, 0, 0);
    const fBR = projectCourt(TABLE_W, TABLE_H, 0);
    const fBL = projectCourt(0, TABLE_H, 0);

    const rTL = projectCourt(0, 0, 12);
    const rTR = projectCourt(TABLE_W, 0, 12);
    const rBR = projectCourt(TABLE_W, TABLE_H, 12);
    const rBL = projectCourt(0, TABLE_H, 12);

    // Recessed floor surface gradient
    const floorGrad = ctx.createLinearGradient(0, fTL.sy, 0, fBL.sy);
    floorGrad.addColorStop(0, '#0a101d');
    floorGrad.addColorStop(0.5, '#0d1526');
    floorGrad.addColorStop(1, '#090f1b');
    fillQuadPts(fTL, fTR, fBR, fBL, floorGrad);

    // Visible 3D recessed inner wall along the far back rail (v = 0, z = 12 -> 0)
    fillQuadPts(rTL, rTR, fTR, fTL, '#131b2b', 'rgba(255,255,255,0.08)');
    // Left & Right goal slot inner threshold glow
    fillQuadPts(rTL, fTL, fBL, rBL, 'rgba(94, 234, 212, 0.14)');
    fillQuadPts(fTR, rTR, rBR, fBR, 'rgba(167, 139, 250, 0.14)');

    // Perspective Court Grid & Markings on Recessed Floor (z = 0)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const u = (TABLE_W * i) / 8;
      const a = projectCourt(u, 0, 0);
      const b = projectCourt(u, TABLE_H, 0);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    for (let j = 1; j < 5; j++) {
      const v = (TABLE_H * j) / 5;
      const a = projectCourt(0, v, 0);
      const b = projectCourt(TABLE_W, v, 0);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    // Center court circle (projected perspective ellipse!) + center dashed laser net
    const cMid = projectCourt(TABLE_W * 0.5, TABLE_H * 0.5, 0);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cMid.sx, cMid.sy, 54 * cMid.scale, 44 * cMid.scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    const netTop = projectCourt(TABLE_W * 0.5, 8, 0);
    const netBot = projectCourt(TABLE_W * 0.5, TABLE_H - 8, 0);
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.moveTo(netTop.sx, netTop.sy);
    ctx.lineTo(netBot.sx, netBot.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Front rail inner rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rBL.sx, rBL.sy);
    ctx.lineTo(rBR.sx, rBR.sy);
    ctx.stroke();
  }

  // Draws a 3D elevated striker paddle with projected court drop-shadow, extruded vertical faces & lit top deck
  function draw3DStriker(cx, cy, h, topCol, sideCol, frontCol, powerArmed) {
    const u0 = cx - PADDLE_THICK * 0.5;
    const u1 = cx + PADDLE_THICK * 0.5;
    const v0 = cy - h * 0.5;
    const v1 = cy + h * 0.5;
    const zBase = 2;
    const zTop = 18;

    // 1. Contact drop shadow on court floor (z = 0)
    const s0 = projectCourt(u0 + 3, v0 + 3, 0);
    const s1 = projectCourt(u1 + 5, v0 + 3, 0);
    const s2 = projectCourt(u1 + 5, v1 + 4, 0);
    const s3 = projectCourt(u0 + 3, v1 + 4, 0);
    fillQuadPts(s0, s1, s2, s3, 'rgba(0, 0, 0, 0.48)');

    const bTL = projectCourt(u0, v0, zBase);
    const bTR = projectCourt(u1, v0, zBase);
    const bBR = projectCourt(u1, v1, zBase);
    const bBL = projectCourt(u0, v1, zBase);

    const tTL = projectCourt(u0, v0, zTop);
    const tTR = projectCourt(u1, v0, zTop);
    const tBR = projectCourt(u1, v1, zTop);
    const tBL = projectCourt(u0, v1, zTop);

    // 2. Inner court-facing strike wall (right face for P1, left face for P2)
    if (cx < TABLE_W * 0.5) {
      fillQuadPts(bTR, bBR, tBR, tTR, powerArmed ? '#fb923c' : sideCol, 'rgba(255,255,255,0.2)');
    } else {
      fillQuadPts(bBL, bTL, tTL, tBL, powerArmed ? '#fb923c' : sideCol, 'rgba(255,255,255,0.2)');
    }

    // 3. Front end-cap face (facing viewer at v1)
    fillQuadPts(bBL, bBR, tBR, tBL, frontCol, 'rgba(255,255,255,0.18)');

    // 4. Lit 3D Top Deck
    fillQuadPts(tTL, tTR, tBR, tBL, powerArmed ? '#fde047' : topCol, 'rgba(255,255,255,0.45)');
  }

  function drawPowerupGate3D(g) {
    const pFloor = projectCourt(g.x, g.y, 0);
    const pMid = projectCourt(g.x, g.y, 12 + Math.sin(g.phase) * 2.5);
    const col = g.kind === 'wide' ? '#5eead4' : g.kind === 'multi' ? '#fbbf24' : '#fb923c';
    const label = g.kind === 'wide' ? '↔' : g.kind === 'multi' ? '×2' : '⚡';
    const rx = g.r * pMid.scale;
    const ry = g.r * pMid.scale * 0.82;

    // Shadow on floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(pFloor.sx, pFloor.sy, rx * 0.9, rx * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Extruded 3D holo-gate ring
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(pMid.sx + 2, pMid.sy + 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(pMid.sx, pMid.sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pMid.sx, pMid.sy + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  function draw(alpha) {
    const interpP1Y = prevP1Y + (p1Y - prevP1Y) * alpha;
    const interpP2Y = prevP2Y + (p2Y - prevP2Y) * alpha;

    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Studio Cyber Room Backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.7);
    bg.addColorStop(0, '#111827');
    bg.addColorStop(1, '#06080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 3D Trapezoidal Perspective Table & Recessed Arena
    draw3DTableArena();

    // Score watermark projected on court halves
    const scL = projectCourt(TABLE_W * 0.34, TABLE_H * 0.48, 0);
    const scR = projectCourt(TABLE_W * 0.66, TABLE_H * 0.48, 0);
    ctx.textAlign = 'center';
    ctx.font = '800 48px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.fillText(String(p1Score), scL.sx, scL.sy + 16);
    ctx.fillStyle = 'rgba(167, 139, 250, 0.22)';
    ctx.fillText(String(p2Score), scR.sx, scR.sy + 16);
    ctx.textAlign = 'left';

    // Powerup Gate
    if (gate) {
      drawPowerupGate3D(gate);
    }

    // 3D Elevated Strikers (P1 Cyan, P2 Violet)
    draw3DStriker(PADDLE_X1, interpP1Y, p1H, '#5eead4', '#0d9488', '#115e59', p1PowerArmed || smashWindow > 0);
    draw3DStriker(PADDLE_X2, interpP2Y, p2H, '#a78bfa', '#7c3aed', '#4c1d95', p2PowerArmed);

    // 3D Shaded Sphere Pucks + Dynamic Floor Shadow + Curved Spin Trail
    for (const b of balls) {
      const bx = b.prevX + (b.x - b.prevX) * alpha;
      const by = b.prevY + (b.y - b.prevY) * alpha;

      // Curved spin-colored ribbon trail in 3D court space
      for (let i = 0; i < b.trail.length; i++) {
        const tr = b.trail[i];
        const pt = projectCourt(tr.x, tr.y, b.z * 0.85);
        const frac = (i + 1) / b.trail.length;
        ctx.globalAlpha = frac * 0.34;
        ctx.fillStyle = tr.power
          ? '#fb923c'
          : Math.abs(tr.spin) > 1.2
          ? tr.spin > 0
            ? '#38bdf8'
            : '#f472b6'
          : '#94a3b8';
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, b.r * pt.scale * (0.35 + 0.55 * frac), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Dynamic shadow projected directly onto recessed court floor (z = 0)
      const sh = projectCourt(bx + 4, by + 4, 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sh.sx, sh.sy, b.r * sh.scale * 1.05, b.r * sh.scale * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Elevated 3D Sphere Puck
      const pk = projectCourt(bx, by, b.z);
      const pr = b.r * pk.scale;
      const puckCol = b.powerShot ? '#fde047' : '#f8fafc';
      draw3DSphere(ctx, pk.sx, pk.sy, pr, puckCol, 0);

      // Visible rotating spin seam indicator when Magnus spin is active!
      if (Math.abs(b.spin) > 0.65) {
        const spinA = time * b.spin * 5.5;
        ctx.strokeStyle = b.spin > 0 ? 'rgba(56, 189, 248, 0.75)' : 'rgba(244, 114, 182, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pk.sx, pk.sy, pr * 1.22, spinA, spinA + Math.PI * 0.85);
        ctx.stroke();
      }
    }

    // Screen-space particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Top HUD & Clickable 3D Mode Switch Button (Tab or Click!)
    const aiTier = 1 + Math.min(5, Math.floor((p1Score + Math.max(0, p1Score - p2Score)) / 2));
    ctx.font = '600 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#5eead4';
    ctx.fillText(`P1 · ${p1Score}/${WIN_SCORE}`, 22, 29);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a78bfa';
    ctx.fillText(`${twoPlayer ? 'P2' : `KI LVL ${aiTier}`} · ${p2Score}/${WIN_SCORE}`, W - 22, 29);
    ctx.textAlign = 'left';

    drawBevelBlock(ctx, MODE_BTN.x, MODE_BTN.y, MODE_BTN.w, MODE_BTN.h, '#1e293b', 7, 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(twoPlayer ? '2P LOKAL (TAB)' : '1P vs KI (TAB)', W * 0.5, MODE_BTN.y + 17);

    // Bottom hint bar below front table lip
    ctx.fillStyle = '#8b95a7';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Rally ${rally} · ${twoPlayer ? 'P1: W/S · P2: ↑/↓' : 'Maus oder W/S (Schwung = Spin-Kurve!)'} · Space = Smash / Aufschlag`,
      W * 0.5,
      H - 12
    );
    ctx.textAlign = 'left';

    if (matchWinner !== 0) {
      const p1Won = matchWinner === 1;
      const title = p1Won ? (twoPlayer ? 'Spieler 1 gewinnt!' : 'Sieg!') : twoPlayer ? 'Spieler 2 gewinnt!' : 'KI gewinnt';
      const best = Math.max(sessionScore, typeof getBest === 'function' ? getBest() : 0);
      drawOverlayCard(ctx, W, H, {
        title,
        subtitle: `Endstand ${p1Score} : ${p2Score} · Score ${sessionScore} (Best ${best})`,
        hint: 'Leertaste oder Klick für Revanche · Tab wechselt 1P/2P',
        accent: p1Won ? '#5eead4' : '#a78bfa',
      });
    }

    ctx.restore();
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const frameDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!paused) {
      accumulator += frameDt;
      while (accumulator >= FIXED_DT) {
        physicsStep(FIXED_DT);
        accumulator -= FIXED_DT;
      }
    }

    draw(accumulator / FIXED_DT);
    rafId = requestAnimationFrame(loop);
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'tab') {
      e.preventDefault();
      if (!e.repeat) toggleMode();
    } else if (k === ' ') {
      e.preventDefault();
      if (!e.repeat) triggerServeOrSmash();
    } else if (k === 'arrowup' || k === 'arrowdown') {
      e.preventDefault();
    } else if (matchWinner !== 0 && k === 'enter') {
      e.preventDefault();
      restart();
    }
  };

  const onKeyUp = (e) => {
    keys[e.key.toLowerCase()] = false;
  };

  const onPointerMove = (e) => {
    if (twoPlayer) return;
    const pt = pointerToCanvas(e, canvas, W, H);
    pointerTargetY = unprojectPointerV(pt.y);
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    const pt = pointerToCanvas(e, canvas, W, H);
    if (
      pt.x >= MODE_BTN.x &&
      pt.x <= MODE_BTN.x + MODE_BTN.w &&
      pt.y >= MODE_BTN.y &&
      pt.y <= MODE_BTN.y + MODE_BTN.h
    ) {
      toggleMode();
      return;
    }
    if (!twoPlayer) {
      pointerTargetY = unprojectPointerV(pt.y);
    }
    triggerServeOrSmash();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) {
        keys = {};
      } else {
        lastTime = 0;
      }
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
