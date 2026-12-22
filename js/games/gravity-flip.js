// Gravity Flip — 120Hz 2.5D extruded perspective corridor with coyote/buffer polarity switch & mid-air polarity rings
import { createHiDPICanvas, drawBevelBlock, draw3DSphere, drawOverlayCard } from './engine.js';

export function mountGravityFlip(container, { onScore, getBest, sound }) {
  const W = 740;
  const H = 400;
  const FLOOR_H = 38;
  const DECK_DEPTH = 10; // 3D visible inner ceiling/floor perspective deck strip
  const EXTRUDE_X = 12;  // 3D extruded barrier side face width
  const PLAYER_X = 136;
  const PLAYER_SIZE = 28;
  const MIN_Y = FLOOR_H;
  const MAX_Y = H - FLOOR_H - PLAYER_SIZE;
  const CORRIDOR_TRAVEL = MAX_Y - MIN_Y;

  const FIXED_DT = 1 / 120;
  const GRAVITY = 2720;
  const LAUNCH_VY = 268;
  const MAX_VY = 950;
  const COYOTE_TIME = 0.09;
  const BUFFER_TIME = 0.12;
  const START_SPEED = 298;
  const MAX_SPEED = 635;
  const HITBOX_INSET = 4;
  const FLIP_CROSS_TIME = 0.39;

  const ZONES = [
    { name: 'Cryo', accent: '#5eead4', bgTop: '#0b1019', bgBot: '#101827', wall: '#f43f5e', wallSide: '#9f1239', wallCap: '#fda4af' },
    { name: 'Solar', accent: '#fbbf24', bgTop: '#16120b', bgBot: '#211910', wall: '#fb7185', wallSide: '#9f1239', wallCap: '#fecdd3' },
    { name: 'Flux', accent: '#a78bfa', bgTop: '#110c1c', bgBot: '#1c1330', wall: '#fb923c', wallSide: '#9a3412', wallCap: '#fed7aa' },
    { name: 'Apex', accent: '#38bdf8', bgTop: '#09131d', bgBot: '#0f2133', wall: '#ef4444', wallSide: '#991b1b', wallCap: '#fca5a5' },
  ];

  const { canvas, ctx } = createHiDPICanvas(container, W, H);

  let y = MAX_Y;
  let prevY = MAX_Y;
  let vy = 0;
  let gravDir = 1; // 1 = floor, -1 = ceiling
  let grounded = true;
  let coyoteTimer = COYOTE_TIME;
  let bufferTimer = 0;
  let airFlips = 0; // Granted by touching blue mid-air polarity ring pickups

  let speed = START_SPEED;
  let distance = 0;
  let prevDistance = 0;
  let bonus = 0;
  let score = 0;
  let zone = 1;
  let lastSide = 'bottom';
  let patternCount = 0;
  let nextWallX = W + 210;

  let walls = [];
  let coins = [];
  let polarityRings = []; // Blue mid-air polarity ring pickups
  let ringBursts = [];
  let dust = [];
  let panels = [];
  let trail = [];

  let squashX = 1;
  let squashY = 1;
  let shake = 0;
  let time = 0;
  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  panels = Array.from({ length: 8 }, (_, i) => ({
    x: i * 118,
    w: 88,
  }));

  function spawnLandingDust(isCeiling, col = '#cbd5e1') {
    const baseY = isCeiling ? FLOOR_H : H - FLOOR_H;
    const dirY = isCeiling ? 1 : -1;
    for (let i = 0; i < 7; i++) {
      const life = 0.24 + Math.random() * 0.12;
      dust.push({
        x: PLAYER_X + PLAYER_SIZE * (0.15 + Math.random() * 0.7),
        y: baseY,
        vx: -speed * 0.3 + (Math.random() - 0.5) * 95,
        vy: dirY * (28 + Math.random() * 82),
        life,
        maxLife: life,
        size: 2.8 + Math.random() * 2.2,
        color: col,
      });
    }
  }

  function spawnRingWave(x, y, color = '#38bdf8') {
    ringBursts.push({ x, y, r: 10, maxR: 54, life: 0.28, maxLife: 0.28, color });
  }

  function queueFlip() {
    if (gameOver) {
      restart();
      return;
    }
    if (paused) return;
    if (!started) started = true;
    bufferTimer = BUFFER_TIME;
  }

  function executeFlip(isMidAir = false) {
    gravDir *= -1;
    vy = gravDir * (isMidAir ? LAUNCH_VY * 1.15 : LAUNCH_VY);
    grounded = false;
    coyoteTimer = 0;
    bufferTimer = 0;
    squashX = 0.76;
    squashY = 1.28;
    if (isMidAir) {
      spawnRingWave(PLAYER_X + PLAYER_SIZE * 0.5, y + PLAYER_SIZE * 0.5, '#38bdf8');
      sound.powerup();
    } else {
      sound.jump();
    }
  }

  function scheduleNextWall() {
    patternCount += 1;
    const wallW = 28;
    const diff = Math.min(1, (zone - 1) / 7);

    // Advanced Gate Pattern with Blue Mid-Air Polarity Ring Pickup!
    // Appears regularly from pattern 3 onward (and more frequently in higher zones)
    const usePolarityRingPattern =
      patternCount >= 3 && (patternCount % 4 === 0 || (zone >= 2 && Math.random() < 0.34));

    if (usePolarityRingPattern) {
      // Staggered S-curve chicane:
      // 1) Entry barrier forces player off `entrySide` toward `oppositeSide`.
      // 2) A Blue Mid-Air Polarity Ring sits right along the mid-corridor trajectory!
      //    Touching it flips polarity mid-air (and/or arms a mid-air flip) to swoop back
      //    under/over the staggered second barrier and sweep an arc of 3 golden orbs!
      const entrySide = lastSide === 'top' ? 'bottom' : 'top';
      const oppSide = entrySide === 'bottom' ? 'top' : 'bottom';
      lastSide = entrySide;

      const h1 = Math.round(CORRIDOR_TRAVEL * 0.46);
      const y1 = entrySide === 'top' ? FLOOR_H : H - FLOOR_H - h1;
      walls.push({ x: nextWallX, prevX: nextWallX, y: y1, w: wallW, h: h1, side: entrySide });

      // Place blue polarity ring along the crossing arc past wall 1
      const ringOffset = Math.max(86, Math.round(speed * 0.23));
      const ringX = nextWallX + wallW + ringOffset;
      const ringY = entrySide === 'bottom' ? H * 0.44 : H * 0.56;
      polarityRings.push({
        x: ringX,
        prevX: ringX,
        y: ringY,
        r: 17,
        phase: Math.random() * Math.PI * 2,
      });

      // Staggered second barrier on opposite side — placed far enough so both the immediate
      // ring-assisted mid-air swoop AND a late rail-touch flip remain 100% clearable!
      const secondX = ringX + Math.max(138, Math.round(speed * 0.38));
      const h2 = Math.round(CORRIDOR_TRAVEL * 0.48);
      const y2 = oppSide === 'top' ? FLOOR_H : H - FLOOR_H - h2;
      walls.push({ x: secondX, prevX: secondX, y: y2, w: wallW, h: h2, side: oppSide });

      // Rewarding coin arc along the mid-air flip swoop trajectory!
      const swoopY = entrySide === 'bottom' ? H - FLOOR_H - 36 : FLOOR_H + 36;
      coins.push({ x: secondX - 24, prevX: secondX - 24, y: (ringY + swoopY) * 0.5, r: 8.5 });
      coins.push({ x: secondX + wallW * 0.5, prevX: secondX + wallW * 0.5, y: swoopY, r: 8.5 });

      const reactionMargin = Math.max(0.16, 0.34 - diff * 0.16);
      const minGap = speed * (FLIP_CROSS_TIME + reactionMargin);
      nextWallX = secondX + wallW + minGap + (1 - diff * 0.4) * (40 + Math.random() * 95);
      return;
    }

    const isDoubleGate = zone >= 2 && Math.random() < Math.min(0.42, 0.16 + zone * 0.06);
    if (isDoubleGate) {
      // Paired ceiling + floor gate with guaranteed passage + optional polarity ring inside!
      const gapH = Math.max(114, 156 - zone * 7);
      const topH = 44 + Math.floor(Math.random() * Math.max(12, H - FLOOR_H * 2 - gapH - 88));
      const botY = FLOOR_H + topH + gapH;
      const botH = H - FLOOR_H - botY;
      walls.push({ x: nextWallX, prevX: nextWallX, y: FLOOR_H, w: wallW, h: topH, side: 'top' });
      walls.push({ x: nextWallX, prevX: nextWallX, y: botY, w: wallW, h: botH, side: 'bottom' });

      const centerGapY = FLOOR_H + topH + gapH * 0.5;
      if (Math.random() < 0.55) {
        polarityRings.push({
          x: nextWallX + wallW * 0.5,
          prevX: nextWallX + wallW * 0.5,
          y: centerGapY,
          r: 16,
          phase: Math.random() * Math.PI * 2,
        });
      } else {
        coins.push({ x: nextWallX + wallW * 0.5, prevX: nextWallX + wallW * 0.5, y: centerGapY, r: 8.5 });
      }
    } else {
      const side = Math.random() < 0.72 ? (lastSide === 'top' ? 'bottom' : 'top') : lastSide;
      lastSide = side;
      const minH = Math.round(CORRIDOR_TRAVEL * 0.31);
      const maxH = Math.round(CORRIDOR_TRAVEL * 0.56);
      const wallH = minH + Math.floor(Math.random() * (maxH - minH + 1));
      const wallY = side === 'top' ? FLOOR_H : H - FLOOR_H - wallH;
      walls.push({ x: nextWallX, prevX: nextWallX, y: wallY, w: wallW, h: wallH, side });
      if (Math.random() < 0.8) {
        coins.push({
          x: nextWallX + wallW * 0.5,
          prevX: nextWallX + wallW * 0.5,
          y: side === 'top' ? H - FLOOR_H - 34 : FLOOR_H + 34,
          r: 8.5,
        });
      }
    }

    const reactionMargin = Math.max(0.15, 0.34 - diff * 0.17);
    const minGap = speed * (FLIP_CROSS_TIME + reactionMargin);
    const extraGap = (1 - diff * 0.45) * (38 + Math.random() * 120);
    nextWallX += wallW + minGap + extraGap;
  }

  function restart() {
    y = MAX_Y;
    prevY = MAX_Y;
    vy = 0;
    gravDir = 1;
    grounded = true;
    coyoteTimer = COYOTE_TIME;
    bufferTimer = 0;
    airFlips = 0;
    speed = START_SPEED;
    distance = 0;
    prevDistance = 0;
    bonus = 0;
    score = 0;
    zone = 1;
    lastSide = 'bottom';
    patternCount = 0;
    walls = [];
    coins = [];
    polarityRings = [];
    ringBursts = [];
    dust = [];
    trail = [];
    squashX = 1;
    squashY = 1;
    shake = 0;
    nextWallX = W + 200;
    started = false;
    gameOver = false;
    accumulator = 0;
    for (let i = 0; i < 4; i++) scheduleNextWall();
    onScore(0);
  }

  function physicsStep(dt) {
    prevY = y;
    prevDistance = distance;
    for (const w of walls) w.prevX = w.x;
    for (const c of coins) c.prevX = c.x;
    for (const r of polarityRings) r.prevX = r.x;

    time += dt;
    squashX += (1 - squashX) * Math.min(1, dt * 17);
    squashY += (1 - squashY) * Math.min(1, dt * 17);
    shake = Math.max(0, shake - dt * 26);

    for (let i = ringBursts.length - 1; i >= 0; i--) {
      const rb = ringBursts[i];
      rb.life -= dt;
      rb.r = 10 + (rb.maxR - 10) * (1 - Math.max(0, rb.life / rb.maxLife));
      if (rb.life <= 0) ringBursts.splice(i, 1);
    }

    if (!started || gameOver) return;

    speed = Math.min(MAX_SPEED, speed + dt * (8.5 + speed * 0.0085));
    distance += speed * dt;

    const prevZone = zone;
    zone = 1 + Math.floor(score / 180);
    if (zone > prevZone) sound.powerup();

    const nextScore = Math.floor(distance / 25) + bonus;
    if (nextScore !== score) {
      score = nextScore;
      onScore(score);
    }

    if (grounded) coyoteTimer = COYOTE_TIME;
    else coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (bufferTimer > 0) {
      bufferTimer = Math.max(0, bufferTimer - dt);
      if (coyoteTimer > 0) {
        executeFlip(false);
      } else if (airFlips > 0) {
        airFlips -= 1;
        executeFlip(true);
      }
    }

    vy += gravDir * GRAVITY * dt;
    if (vy > MAX_VY) vy = MAX_VY;
    if (vy < -MAX_VY) vy = -MAX_VY;
    y += vy * dt;

    const wasGrounded = grounded;
    if (y >= MAX_Y) {
      y = MAX_Y;
      vy = 0;
      grounded = gravDir === 1;
      if (grounded && !wasGrounded) {
        squashX = 1.24;
        squashY = 0.78;
        spawnLandingDust(false);
        sound.place();
      }
    } else if (y <= MIN_Y) {
      y = MIN_Y;
      vy = 0;
      grounded = gravDir === -1;
      if (grounded && !wasGrounded) {
        squashX = 1.24;
        squashY = 0.78;
        spawnLandingDust(true);
        sound.place();
      }
    } else {
      grounded = false;
    }

    const dx = speed * dt;
    nextWallX -= dx;
    for (const p of panels) {
      p.x -= dx * 0.28;
      if (p.x + p.w < -24) p.x = W + 40 + Math.random() * 50;
    }
    for (const w of walls) w.x -= dx;
    for (const c of coins) c.x -= dx;
    for (const r of polarityRings) {
      r.x -= dx;
      r.phase += dt * 4.5;
    }
    while (nextWallX < W + 380) scheduleNextWall();

    // Motion trail
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].x -= dx;
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }
    trail.push({ x: PLAYER_X, y, life: 0.14, maxLife: 0.14 });

    const pL = PLAYER_X + HITBOX_INSET;
    const pR = PLAYER_X + PLAYER_SIZE - HITBOX_INSET;
    const pT = y + HITBOX_INSET;
    const pB = y + PLAYER_SIZE - HITBOX_INSET;

    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i];
      if (pR > w.x && pL < w.x + w.w && pB > w.y && pT < w.y + w.h) {
        gameOver = true;
        shake = 11;
        sound.gameover();
        return;
      }
      if (w.x + w.w < -50) walls.splice(i, 1);
    }

    const pCX = PLAYER_X + PLAYER_SIZE * 0.5;
    const pCY = y + PLAYER_SIZE * 0.5;

    // Blue Mid-Air Polarity Ring Pickups: touching in mid-air triggers an intentional mid-air polarity flip
    // (or if grounded, arms an instant mid-air flip charge!)
    for (let i = polarityRings.length - 1; i >= 0; i--) {
      const r = polarityRings[i];
      if (Math.hypot(r.x - pCX, r.y - pCY) <= r.r + PLAYER_SIZE * 0.55) {
        bonus += 20;
        score = Math.floor(distance / 25) + bonus;
        onScore(score);
        spawnRingWave(r.x, r.y, '#38bdf8');
        if (!grounded) {
          // Immediately flip polarity mid-air AND keep 1 backup charge if tapped again!
          executeFlip(true);
        } else {
          airFlips = Math.min(2, airFlips + 1);
          sound.powerup();
        }
        polarityRings.splice(i, 1);
      } else if (r.x < -40) {
        polarityRings.splice(i, 1);
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (Math.hypot(c.x - pCX, c.y - pCY) <= c.r + PLAYER_SIZE * 0.54) {
        bonus += 15;
        score = Math.floor(distance / 25) + bonus;
        onScore(score);
        spawnRingWave(c.x, c.y, '#fbbf24');
        sound.score();
        coins.splice(i, 1);
      } else if (c.x < -30) {
        coins.splice(i, 1);
      }
    }

    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) dust.splice(i, 1);
    }
  }

  function drawExtrudedBarrier(w, wx, zPal) {
    // 2.5D Corridor perspective: side face extrudes right by EXTRUDE_X and angles toward corridor vertical center
    const isTop = w.y <= FLOOR_H + 2;
    const capY = isTop ? w.y + w.h : w.y;
    const capShiftY = ((H * 0.5 - capY) / (H * 0.5)) * 7; // Converges toward corridor eye-level!
    const rootY = isTop ? FLOOR_H : H - FLOOR_H;
    const rootShiftY = isTop ? DECK_DEPTH * 0.7 : -DECK_DEPTH * 0.7;

    // 1. 3D Extruded right side wall face
    ctx.fillStyle = zPal.wallSide;
    ctx.beginPath();
    if (isTop) {
      ctx.moveTo(wx + w.w, rootY);
      ctx.lineTo(wx + w.w + EXTRUDE_X, rootY + rootShiftY);
      ctx.lineTo(wx + w.w + EXTRUDE_X, capY + capShiftY);
      ctx.lineTo(wx + w.w, capY);
    } else {
      ctx.moveTo(wx + w.w, capY);
      ctx.lineTo(wx + w.w + EXTRUDE_X, capY + capShiftY);
      ctx.lineTo(wx + w.w + EXTRUDE_X, rootY + rootShiftY);
      ctx.lineTo(wx + w.w, rootY);
    }
    ctx.closePath();
    ctx.fill();

    // 2. 3D End-cap face (underside of top barrier OR top face of bottom barrier)
    if (Math.abs(capShiftY) > 0.6) {
      ctx.fillStyle = zPal.wallCap;
      ctx.beginPath();
      ctx.moveTo(wx + 2, capY);
      ctx.lineTo(wx + EXTRUDE_X, capY + capShiftY);
      ctx.lineTo(wx + w.w + EXTRUDE_X, capY + capShiftY);
      ctx.lineTo(wx + w.w, capY);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Beveled lit front face
    drawBevelBlock(ctx, wx, w.y, w.w, w.h, zPal.wall, 3.5, 0);

    // Subtle machined hazard slits on front face
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    for (let sy = w.y + 10; sy < w.y + w.h - 10; sy += 14) {
      ctx.fillRect(wx + 5, sy, w.w - 10, 3);
    }
  }

  function drawPolarityRing(r, rx) {
    const pulse = 1 + Math.sin(r.phase * 1.4) * 0.08;
    const rad = r.r * pulse;

    ctx.save();
    ctx.translate(rx, r.y);

    // Soft outer halo
    const glow = ctx.createRadialGradient(0, 0, rad * 0.3, 0, 0, rad * 1.65);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // 3D extruded back shadow torus
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(3, 1.5, rad * 0.88, rad, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Bright cyan-blue front polarity ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 0.88, rad, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Specular inner rim
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-0.8, -0.8, rad * 0.72, rad * 0.84, 0, -1.8, 0.9);
    ctx.stroke();

    // Orbiting polarity nodes
    for (let k = 0; k < 2; k++) {
      const a = r.phase + k * Math.PI;
      const nx = Math.cos(a) * rad * 0.88;
      const ny = Math.sin(a) * rad;
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.arc(nx, ny, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center polarity flip arrows (⇅)
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.2, -1.5);
    ctx.lineTo(-4.2, -1.5);
    ctx.closePath();
    ctx.moveTo(0, 6.5);
    ctx.lineTo(4.2, 1.5);
    ctx.lineTo(-4.2, 1.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function draw(alpha) {
    const zPal = ZONES[(zone - 1) % ZONES.length];
    const interpY = prevY + (y - prevY) * alpha;
    const interpDist = prevDistance + (distance - prevDistance) * alpha;

    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Recessed corridor back wall gradient
    const bgGrad = ctx.createLinearGradient(0, FLOOR_H, 0, H - FLOOR_H);
    bgGrad.addColorStop(0, zPal.bgTop);
    bgGrad.addColorStop(0.5, zPal.bgBot);
    bgGrad.addColorStop(1, zPal.bgTop);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Recessed 3D industrial back-wall panels with inset bevels
    const wallTop = FLOOR_H + DECK_DEPTH + 10;
    const wallH = H - (FLOOR_H + DECK_DEPTH + 10) * 2;
    for (const p of panels) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.roundRect(p.x, wallTop, p.w, wallH, 6);
      ctx.fill();

      // Inner recessed bevel shadow & bottom highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x + 0.5, wallTop + 0.5, p.w - 1, wallH - 1, 6);
      ctx.stroke();

      // Subtle center ambient conduit line
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(p.x + 12, H * 0.5 - 1, p.w - 24, 2);
    }

    // 3D Angled Ceiling Underside Deck & Floor Top Deck (perspective depth strips)
    const ceilDeck = ctx.createLinearGradient(0, FLOOR_H, 0, FLOOR_H + DECK_DEPTH);
    ceilDeck.addColorStop(0, '#222b3b');
    ceilDeck.addColorStop(1, '#101520');
    ctx.fillStyle = ceilDeck;
    ctx.fillRect(0, FLOOR_H, W, DECK_DEPTH);

    const floorDeck = ctx.createLinearGradient(0, H - FLOOR_H - DECK_DEPTH, 0, H - FLOOR_H);
    floorDeck.addColorStop(0, '#101520');
    floorDeck.addColorStop(1, '#263042');
    ctx.fillStyle = floorDeck;
    ctx.fillRect(0, H - FLOOR_H - DECK_DEPTH, W, DECK_DEPTH);

    // Perspective seam ribs across the 3D ceiling & floor decks
    const seamOff = (interpDist * 1.0) % 56;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let sx = -seamOff; sx < W + 24; sx += 56) {
      // Ceiling underside perspective rib
      ctx.moveTo(sx, FLOOR_H);
      ctx.lineTo(sx + EXTRUDE_X, FLOOR_H + DECK_DEPTH);
      // Floor top perspective rib
      ctx.moveTo(sx, H - FLOOR_H);
      ctx.lineTo(sx + EXTRUDE_X, H - FLOOR_H - DECK_DEPTH);
    }
    ctx.stroke();

    // Beveled 3D Front Ceiling & Floor Rails
    drawBevelBlock(ctx, -4, -4, W + 8, FLOOR_H + 4, '#18202e', 0, 0);
    drawBevelBlock(ctx, -4, H - FLOOR_H, W + 8, FLOOR_H + 4, '#18202e', 0, 0);

    // Active Polarity Magnetic Rail Trim
    ctx.fillStyle = gravDir === -1 ? zPal.accent : '#334155';
    ctx.fillRect(0, FLOOR_H - 2.5, W, 2.5);
    ctx.fillStyle = gravDir === 1 ? zPal.accent : '#334155';
    ctx.fillRect(0, H - FLOOR_H, W, 2.5);

    // 3D Extruded Barrier Blocks
    for (const w of walls) {
      const wx = w.prevX + (w.x - w.prevX) * alpha;
      drawExtrudedBarrier(w, wx, zPal);
    }

    // 3D Shaded Golden Energy Orbs
    for (const c of coins) {
      const cx = c.prevX + (c.x - c.prevX) * alpha;
      draw3DSphere(ctx, cx, c.y, c.r, '#fbbf24', 3);
    }

    // Blue Mid-Air Polarity Ring Pickups
    for (const r of polarityRings) {
      const rx = r.prevX + (r.x - r.prevX) * alpha;
      drawPolarityRing(r, rx);
    }

    // Ring pickup shockwaves
    for (const rb of ringBursts) {
      ctx.globalAlpha = Math.max(0, rb.life / rb.maxLife);
      ctx.strokeStyle = rb.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rb.x, rb.y, rb.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Dust particles
    for (const p of dust) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.72;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Player Contact Shadow on nearest rail (floor or ceiling)
    const distToFloor = MAX_Y - interpY;
    const distToCeil = interpY - MIN_Y;
    if (distToFloor < 130) {
      const t = Math.max(0, 1 - distToFloor / 130);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.45 * t * t).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(PLAYER_X + PLAYER_SIZE * 0.5 + 3, H - FLOOR_H - 2, 14 * (0.4 + 0.6 * t), 3.2 * (0.4 + 0.6 * t), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (distToCeil < 130) {
      const t = Math.max(0, 1 - distToCeil / 130);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.45 * t * t).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(PLAYER_X + PLAYER_SIZE * 0.5 + 3, FLOOR_H + 2, 14 * (0.4 + 0.6 * t), 3.2 * (0.4 + 0.6 * t), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player motion ghost trail
    for (const tr of trail) {
      ctx.globalAlpha = (tr.life / tr.maxLife) * 0.18;
      ctx.fillStyle = zPal.accent;
      ctx.beginPath();
      ctx.roundRect(tr.x, tr.y, PLAYER_SIZE, PLAYER_SIZE, 6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3D Beveled Player Core with squash-and-stretch + 3D extruded side + directional chevron
    const drawW = PLAYER_SIZE * squashX;
    const drawH = PLAYER_SIZE * squashY;
    const drawX = PLAYER_X + (PLAYER_SIZE - drawW) * 0.5;
    const drawY = gravDir === 1 ? interpY + (PLAYER_SIZE - drawH) : interpY;

    // Armed mid-air flip aura ring
    if (airFlips > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(drawX + drawW * 0.5, drawY + drawH * 0.5, PLAYER_SIZE * 0.78 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3D extruded side of player core
    const pShiftY = ((H * 0.5 - (drawY + drawH * 0.5)) / (H * 0.5)) * 4;
    ctx.fillStyle = grounded ? 'rgba(15, 118, 110, 0.85)' : '#64748b';
    ctx.beginPath();
    ctx.moveTo(drawX + drawW - 2, drawY + 2);
    ctx.lineTo(drawX + drawW + 5, drawY + 2 + pShiftY);
    ctx.lineTo(drawX + drawW + 5, drawY + drawH - 2 + pShiftY);
    ctx.lineTo(drawX + drawW - 2, drawY + drawH - 2);
    ctx.closePath();
    ctx.fill();

    const bodyCol = grounded ? zPal.accent : '#f1f5f9';
    drawBevelBlock(ctx, drawX, drawY, drawW, drawH, bodyCol, 6, 0);

    // Directional gravity chevron
    ctx.fillStyle = '#0b1018';
    const cx = drawX + drawW * 0.5;
    const cy = drawY + drawH * 0.5;
    ctx.beginPath();
    if (gravDir === 1) {
      ctx.moveTo(cx - 5.5, cy - 2.5);
      ctx.lineTo(cx + 5.5, cy - 2.5);
      ctx.lineTo(cx, cy + 4.5);
    } else {
      ctx.moveTo(cx - 5.5, cy + 2.5);
      ctx.lineTo(cx + 5.5, cy + 2.5);
      ctx.lineTo(cx, cy - 4.5);
    }
    ctx.closePath();
    ctx.fill();

    // Top-left HUD on bevel rail
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = '600 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`ZONE ${zone} · ${zPal.name.toUpperCase()}`, 16, 23);

    if (airFlips > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`AIR-FLIP ×${airFlips}`, 175, 23);
    }

    if (!started && !gameOver) {
      const best = typeof getBest === 'function' ? getBest() : 0;
      drawOverlayCard(ctx, W, H, {
        title: 'Gravity Flip',
        subtitle: best > 0 ? `Rekord: ${best}` : 'Polarity Corridor',
        hint: 'Leertaste / Klick = Schwerkraft wechseln · Blaue Ringe = Mid-Air Flip',
        accent: zPal.accent,
      });
    } else if (gameOver) {
      const best = Math.max(score, typeof getBest === 'function' ? getBest() : 0);
      drawOverlayCard(ctx, W, H, {
        title: 'Kollision',
        subtitle: `Score ${score} · Zone ${zone} · Best ${best}`,
        hint: 'Leertaste oder Klick für Neustart',
        accent: zPal.accent,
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
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'w' || k === 's') {
      e.preventDefault();
      queueFlip();
    } else if (gameOver && k === 'enter') {
      e.preventDefault();
      restart();
    }
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    queueFlip();
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (!paused) lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
