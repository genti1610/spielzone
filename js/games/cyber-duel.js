// Cyber Duel — 3D perspective air-hockey court (upright court on phones), 480Hz sub-stepped Magnus spin physics,
// predictive AI and host-authoritative online matches
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  draw3DSphere,
  isPortrait,
  isTouch,
} from './engine.js';

export function mountCyberDuel(container, { onScore, getBest, sound, net }) {
  const online = Boolean(net);
  const hosting = online && net.isHost;
  const remote = online && !net.isHost;
  // Logical court coordinates: u (x) in [0..TABLE_W] goal to goal, v (y) in [0..TABLE_H] across, z >= 0 (elevation).
  // Landscape draws u left→right in perspective; portrait draws u bottom→top as a flat top view.
  let W = 740;
  let H = 440;
  let portrait = false;
  let TABLE_W = 680;
  let TABLE_H = 350;
  let PADDLE_X1 = 30;
  let PADDLE_X2 = TABLE_W - 30;
  let PAD_LEN = 78;
  let PAD_WIDE = 118;
  let BALL_R = 9;
  const PADDLE_THICK = 14;
  const WIN_SCORE = 7;
  const PORTRAIT_M = 14; // court margin on the upright layout

  // 3D Trapezoidal Perspective Court Parameters (landscape)
  const COURT_TOP_Y = 72;
  const COURT_BOT_Y = 382;
  const TOP_SCALE = 0.84;
  const BOT_SCALE = 1.02;
  const FRONT_LIP_H = 22;

  const FIXED_DT = 1 / 120;
  const SUBSTEPS = 4; // 480Hz puck physics
  const MAGNUS_K = 0.34; // ay += spin * vx * k

  // react: seconds before the AI answers a new shot, err: aiming error in px, read: how much spin it anticipates
  const LEVELS = [
    { name: 'Leicht', speed: 240, react: 0.24, err: 64, read: 0.2, aim: 0.2, mult: 1 },
    { name: 'Mittel', speed: 330, react: 0.15, err: 50, read: 0.6, aim: 0.45, mult: 1.5 },
    { name: 'Schwer', speed: 455, react: 0.07, err: 36, read: 0.9, aim: 0.6, mult: 2 },
  ];

  let canvas = null;
  let ctx = null;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function projectCourt(u, v, z = 0) {
    if (portrait) {
      const flip = flipped();
      const sy = PORTRAIT_M + (flip ? u : TABLE_W - u) * scaleU();
      return { sx: PORTRAIT_M + (flip ? TABLE_H - v : v) * scaleV(), sy: sy - z * 0.45, syFloor: sy, scale: 1 };
    }
    const rawT = v / TABLE_H;
    // Slight homography foreshortening so far half compresses naturally
    const perspT = rawT / (1.14 - 0.14 * rawT);
    const scale = TOP_SCALE + (BOT_SCALE - TOP_SCALE) * perspT;
    const syFloor = COURT_TOP_Y + (COURT_BOT_Y - COURT_TOP_Y) * perspT;
    const sx = W * 0.5 + (u - TABLE_W * 0.5) * scale;
    const sy = syFloor - z * scale;
    return { sx, sy, syFloor, scale };
  }

  // Online both players share one court size; upright screens stretch it to fit (offline these are 1)
  const scaleU = () => (H - PORTRAIT_M * 2) / TABLE_W;
  const scaleV = () => (W - PORTRAIT_M * 2) / TABLE_H;

  // Unprojects a canvas point back to the court position across the table (v)
  function unprojectPointerV(pt) {
    if (portrait) {
      const v = clamp((pt.x - PORTRAIT_M) / scaleV(), 0, TABLE_H);
      return flipped() ? TABLE_H - v : v;
    }
    const p = clamp((pt.y - COURT_TOP_Y) / (COURT_BOT_Y - COURT_TOP_Y), 0, 1);
    const rawT = (1.14 * p) / (1 + 0.14 * p);
    return clamp(rawT * TABLE_H, 0, TABLE_H);
  }

  const makePad = () => ({ y: 0, prevY: 0, vel: 0, h: PAD_LEN, wide: 0, armed: false, smash: 0, cool: 0, target: null, score: 0 });
  let pads = [makePad(), makePad()]; // 0 = P1, 1 = P2 / KI

  let phase = 'menu'; // 'menu' | 'play' | 'over'
  let twoPlayer = false;
  let level = 1;
  let winner = 0; // index of the winning side
  let sessionScore = 0;
  let rally = 0;
  let serveWait = 0;
  let serveDir = 1;
  let server = -1; // side that may smash the serve (-1 = nobody)
  let overTime = 0;
  let menuArm = 0; // second tap on "Menü" confirms leaving a running match

  let balls = [];
  let gate = null; // { x, y, kind: 'wide'|'multi'|'power', r, phase }
  let gateTimer = 4.5;
  let aiTargetY = 0;
  let aiRecalcTimer = 0;

  let particles = [];
  let keys = {};
  const pointers = new Map(); // finger id -> { side, x, y, moved, start }
  let shake = 0;
  let time = 0;
  let paused = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;
  let nextBallId = 0;

  // Online state
  let guestId = null;
  let guestReady = false;
  let guestAwaySince = 0;
  let autoStart = true;
  let events = [];
  let snapDue = 0;
  let sentPhase = '';
  let ticker = null;
  let heartbeat = 0;
  const offs = [];
  let bootId = hosting ? Math.random().toString(36).slice(2) : '';
  const snaps = [];
  const views = new Map(); // puck id -> { lead, trail }
  let clockOffset = null;
  let lastSnapAt = 0;
  let rtt = 0;
  const rttSamples = [];
  let smashPending = false; // a guest tap waiting to be sent (the socket delivers in order, once is enough)
  let sentY = null;
  let sendDue = 0;
  let lastSmashAt = 0;

  function burstCourt(u, v, color, count = 12) {
    if (hosting && events.length < 30) events.push(['b', Math.round(u), Math.round(v), color, count]);
    const p = projectCourt(u, v, 8);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 195;
      const life = 0.28 + Math.random() * 0.14;
      particles.push({ x: p.sx, y: p.sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, maxLife: life, color });
    }
  }

  // Each new shot towards the AI gets its own reaction delay, aiming error and intended angle
  function briefAi(b) {
    const lv = LEVELS[level];
    b.aiWait = lv.react;
    b.aiErr = Math.random() * 2 - 1;
    b.aiAim = Math.random() * 2 - 1;
  }

  function spawnPuck(dir = 1, power = false) {
    rally = 0;
    serveWait = 0;
    server = -1;
    const a = (Math.random() - 0.5) * 0.62;
    const sp = power ? 470 : 360;
    const b = {
      id: ++nextBallId,
      x: TABLE_W * 0.5,
      y: TABLE_H * 0.5,
      prevX: TABLE_W * 0.5,
      prevY: TABLE_H * 0.5,
      vx: Math.cos(a) * sp * dir,
      vy: Math.sin(a) * sp,
      spin: (Math.random() - 0.5) * 0.8,
      r: BALL_R,
      z: 7,
      lastHit: dir > 0 ? 0 : 1,
      powerShot: power,
      trail: [],
    };
    briefAi(b);
    balls = [b];
  }

  function resetPads() {
    pads = [makePad(), makePad()];
    for (const p of pads) {
      p.y = TABLE_H * 0.5;
      p.prevY = p.y;
    }
    pointers.clear();
  }

  function resetMatch() {
    resetPads();
    sessionScore = 0;
    rally = 0;
    winner = 0;
    balls = [];
    gate = null;
    gateTimer = 4.2;
    particles = [];
    shake = 0;
    accumulator = 0;
    overTime = 0;
    menuArm = 0;
    aiTargetY = TABLE_H * 0.5;
    aiRecalcTimer = 0;
    onScore(0);
  }

  function startMatch() {
    resetMatch();
    phase = 'play';
    serveDir = Math.random() < 0.5 ? 1 : -1;
    serveWait = online ? 2 : 1.2;
    autoStart = false;
    sound.click();
  }

  function toMenu() {
    resetMatch();
    phase = 'menu';
  }

  function setupCanvas() {
    const nextPortrait = isPortrait(container);
    const w = nextPortrait ? 420 : 740;
    const h = nextPortrait
      ? Math.round(clamp((420 * container.clientHeight) / Math.max(1, container.clientWidth), 560, 780))
      : 440;
    if (canvas && w === W && h === H) return;
    unbindCanvas();
    portrait = nextPortrait;
    W = w;
    H = h;
    TABLE_W = online ? 680 : portrait ? H - PORTRAIT_M * 2 : 680;
    TABLE_H = online ? 370 : portrait ? W - PORTRAIT_M * 2 : 350;
    PADDLE_X1 = online ? 40 : portrait ? 46 : 30;
    PADDLE_X2 = TABLE_W - PADDLE_X1;
    PAD_LEN = online ? 82 : portrait ? 86 : 78;
    PAD_WIDE = online ? 122 : portrait ? 128 : 118;
    BALL_R = online ? 9 : portrait ? 10 : 9;
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
  }

  function unbindCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.remove();
    canvas = null;
  }

  function restart() {
    setupCanvas();
    if (remote) return; // only the host resets an online match
    toMenu();
    snapDue = 0;
  }

  // Tap / click / Space: power serve while the countdown runs, otherwise arm a short smash window
  function smash(side) {
    if (paused || phase !== 'play') return;
    if (!twoPlayer && side !== 0 && !guestDrives()) return;
    const pad = pads[side];
    if (balls.length === 0) {
      if (server === side) {
        spawnPuck(serveDir, true);
        play('shoot', false);
      }
      return;
    }
    if (pad.cool > 0) return;
    pad.smash = 0.24;
    pad.cool = 0.75;
  }

  // Simulates puck flight, rail bounces and part of the spin drift up to the AI's paddle
  function predictBallLandingY(b) {
    const lv = LEVELS[level];
    let sx = b.x;
    let sy = b.y;
    let svx = b.vx;
    let svy = b.vy;
    let sSpin = b.spin * lv.read;
    const stepDt = 1 / 60;
    let steps = 0;

    while (sx < PADDLE_X2 - PADDLE_THICK * 0.5 && steps < 200) {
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

    // Faster shots are harder to read, so every level stays beatable
    const pace = clamp(Math.hypot(b.vx, b.vy) / 450, 0.75, 1.8);
    return sy + b.aiErr * lv.err * pace + b.aiAim * lv.aim * pads[1].h * 0.4;
  }

  function moveAi(dt) {
    const lv = LEVELS[level];
    const pad = pads[1];
    let threat = null;
    let bestEta = Infinity;
    for (const b of balls) {
      if (b.vx > 0) {
        if (b.aiWait > 0) b.aiWait -= dt;
        const eta = (PADDLE_X2 - b.x) / Math.max(40, b.vx);
        if (b.aiWait <= 0 && eta > -0.05 && eta < bestEta) {
          bestEta = eta;
          threat = b;
        }
      }
    }
    aiRecalcTimer -= dt;
    if (aiRecalcTimer <= 0) {
      aiTargetY = threat ? predictBallLandingY(threat) : TABLE_H * 0.5;
      aiRecalcTimer = 0.07;
    }
    const maxStep = lv.speed * (threat ? 1 : 0.45) * dt;
    pad.y += clamp((aiTargetY - pad.y) * (7 + level * 1.5) * dt, -maxStep, maxStep);
  }

  function movePads(dt) {
    const speed = 455;
    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      if (i === 1 && guestDrives()) {
        if (pad.target !== null) pad.y += (pad.target - pad.y) * Math.min(1, dt * 32);
      } else if (i === 1 && !twoPlayer) {
        moveAi(dt);
      } else {
        let neg;
        let pos;
        if (i === 0) {
          neg = keys.w || keys.a || (!twoPlayer && (keys.arrowup || keys.arrowleft));
          pos = keys.s || keys.d || (!twoPlayer && (keys.arrowdown || keys.arrowright));
        } else {
          neg = keys.arrowup || keys.arrowleft;
          pos = keys.arrowdown || keys.arrowright;
        }
        if (neg || pos) {
          pad.target = null;
          if (neg) pad.y -= speed * dt;
          if (pos) pad.y += speed * dt;
        } else if (pad.target !== null) {
          pad.y += (pad.target - pad.y) * Math.min(1, dt * 32);
        }
      }
      pad.y = clamp(pad.y, pad.h * 0.5, TABLE_H - pad.h * 0.5);
      pad.vel = pad.vel * 0.5 + ((pad.y - pad.prevY) / dt) * 0.5;
    }
  }

  function addScore(points) {
    if (twoPlayer || online) return; // best score only counts offline matches against the AI
    sessionScore += Math.round(points * LEVELS[level].mult);
    onScore(sessionScore);
  }

  function hitPaddle(b, side) {
    const pad = pads[side];
    const dir = side === 0 ? 1 : -1;
    const faceX = side === 0 ? PADDLE_X1 + PADDLE_THICK * 0.5 : PADDLE_X2 - PADDLE_THICK * 0.5;
    // Only the front half of the paddle returns: a ball that already slipped past stays past
    const behind = side === 0 ? b.x < PADDLE_X1 - 6 : b.x > PADDLE_X2 + 6;
    if (
      b.vx * dir >= 0 ||
      behind ||
      (b.x - faceX) * dir > b.r ||
      Math.abs(b.y - pad.y) > pad.h * 0.5 + b.r
    ) {
      return;
    }

    rally += 1;
    const hit = clamp((b.y - pad.y) / (pad.h * 0.5), -1, 1);
    const isSmash = pad.armed || pad.smash > 0;
    pad.armed = false;
    pad.smash = 0;

    const baseSp = Math.min(820, Math.max(390, Math.hypot(b.vx, b.vy) / (b.powerShot ? 1.22 : 1)) * 1.055);
    const finalSp = isSmash ? Math.min(930, baseSp * 1.26) : baseSp;
    const ang = clamp(hit * 0.82 + pad.vel * 0.00055, -0.98, 0.98);

    b.vx = dir * Math.cos(ang) * finalSp;
    b.vy = Math.sin(ang) * finalSp;
    b.x = faceX + dir * (b.r + 0.1);
    // Magnus spin from the moving paddle: mirrored for the right side so the swipe curves the same way
    b.spin = clamp(b.spin * 0.25 + dir * (pad.vel / 115 + hit * 0.95), -4.6, 4.6);
    b.lastHit = side;
    b.powerShot = isSmash;

    if (side === 0) {
      addScore(isSmash ? 8 : 4);
      briefAi(b);
    }
    shake = Math.max(shake, isSmash ? 6 : 2.5);
    burstCourt(b.x, b.y, isSmash ? '#fb923c' : side === 0 ? '#5eead4' : '#a78bfa', isSmash ? 16 : 9);
    if (isSmash) play('shoot', false);
    else play('score');
  }

  // Returns true when this goal ended the match
  function scoreGoal(side, b) {
    const pad = pads[side];
    pad.score += 1;
    shake = 8;
    burstCourt(side === 0 ? TABLE_W - 8 : 8, b.y, side === 0 ? '#5eead4' : '#a78bfa', 22);
    if (side === 0) {
      addScore(30 + rally * 3);
      play('powerup');
    } else {
      play('hit');
    }
    if (pad.score < WIN_SCORE) return false;
    winner = side;
    phase = 'over';
    overTime = 0;
    balls = [];
    gate = null;
    pointers.clear();
    if (side === 0) addScore(100);
    else if (!twoPlayer && !guestDrives()) sound.gameover();
    return true;
  }

  function physicsStep(dt) {
    for (const p of pads) p.prevY = p.y;
    for (const b of balls) {
      b.prevX = b.x;
      b.prevY = b.y;
    }

    time += dt;
    shake = Math.max(0, shake - dt * 28);
    menuArm = Math.max(0, menuArm - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (phase === 'over') overTime += dt;
    if (phase !== 'play') return;

    for (const p of pads) {
      p.smash = Math.max(0, p.smash - dt);
      p.cool = Math.max(0, p.cool - dt);
      p.wide = Math.max(0, p.wide - dt);
      p.h += ((p.wide > 0 ? PAD_WIDE : PAD_LEN) - p.h) * Math.min(1, dt * 14);
    }
    movePads(dt);

    if (balls.length === 0) {
      serveWait -= dt;
      if (serveWait <= 0) spawnPuck(serveDir, false);
      return;
    }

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

        // Rail bounces along both long sides
        if (b.y - b.r < 0) {
          b.y = b.r;
          b.vy = Math.abs(b.vy);
          b.spin *= 0.74;
          play('click');
        } else if (b.y + b.r > TABLE_H) {
          b.y = TABLE_H - b.r;
          b.vy = -Math.abs(b.vy);
          b.spin *= 0.74;
          play('click');
        }

        // Powerup Gate pickup
        if (gate && Math.hypot(b.x - gate.x, b.y - gate.y) < gate.r + b.r) {
          play('powerup');
          const gCol = gate.kind === 'wide' ? '#5eead4' : gate.kind === 'multi' ? '#fbbf24' : '#fb923c';
          burstCourt(gate.x, gate.y, gCol, 18);

          if (gate.kind === 'wide') {
            pads[b.lastHit].wide = 9.5;
          } else if (gate.kind === 'power') {
            pads[b.lastHit].armed = true;
            b.powerShot = true;
            b.vx *= 1.24;
            b.vy *= 1.24;
            shake = Math.max(shake, 5);
          } else if (balls.length + spawnedBalls.length < 3) {
            const sp = Math.hypot(b.vx, b.vy);
            const splitA = Math.atan2(-b.vy || 80, b.vx) + (b.vy >= 0 ? -0.28 : 0.28);
            const nb = {
              id: ++nextBallId,
              x: gate.x,
              y: gate.y,
              prevX: gate.x,
              prevY: gate.y,
              vx: Math.cos(splitA) * sp,
              vy: Math.sin(splitA) * sp,
              spin: -b.spin * 0.85,
              r: BALL_R,
              z: 7,
              lastHit: b.lastHit,
              powerShot: false,
              trail: [],
            };
            briefAi(nb);
            spawnedBalls.push(nb);
          }
          gate = null;
        }

        hitPaddle(b, 0);
        hitPaddle(b, 1);

        // Goal Checks
        const scorer = b.x < -18 ? 1 : b.x > TABLE_W + 18 ? 0 : -1;
        if (scorer >= 0) {
          balls.splice(i, 1);
          if (scoreGoal(scorer, b)) return;
          if (balls.length === 0 && spawnedBalls.length === 0) {
            serveDir = scorer === 0 ? -1 : 1;
            serveWait = 1.1;
            server = scorer === 0 ? 1 : 0; // whoever conceded serves
            if (server === 1 && !twoPlayer && !guestDrives()) server = -1;
          }
          break;
        }
      }
    }

    for (const nb of spawnedBalls) balls.push(nb);
  }

  /* ---- Online: the host simulates, the guest steers the right paddle, everyone else watches ---- */

  const SNAP_PLAY = 1 / 20;
  const SNAP_IDLE = 1 / 4;
  const SOUNDS = new Set(['click', 'score', 'shoot', 'hit', 'powerup']);
  const GUEST_GRACE = 8; // seconds the AI covers a dropped guest before a spectator may take over

  // Sound and sparks of the simulation; the host also forwards them with the next snapshot
  function play(name, arg) {
    sound[name](arg);
    if (hosting && events.length < 30) events.push(['s', name, arg ?? null]);
  }

  const playerById = (id) => net.players().find((p) => p.id === id) || null;
  const mySide = () => {
    if (!online) return 0;
    if (hosting) return 0;
    return guestId === net.selfId ? 1 : null;
  };
  // A guest on an upright phone sees the table turned round, so the own paddle is at the bottom
  const flipped = () => portrait && remote && guestId === net.selfId;
  const guestDrives = () => hosting && guestReady && Boolean(playerById(guestId)?.connected);

  function assignGuest() {
    const others = net.players().filter((p) => !p.isHost);
    const current = others.find((p) => p.id === guestId);
    if (current?.connected) {
      guestAwaySince = 0;
      return;
    }
    if (current) {
      if (!guestAwaySince) guestAwaySince = performance.now();
      if (performance.now() - guestAwaySince < GUEST_GRACE * 1000) return;
    }
    const next = others.find((p) => p.connected);
    const nextId = next ? next.id : current ? current.id : null;
    if (nextId === guestId) return;
    guestId = nextId;
    guestAwaySince = 0;
    guestReady = false;
    pads[1].target = null;
    snapDue = 0;
  }

  const round1 = (n) => Math.round(n * 10) / 10;

  function snapshot() {
    return {
      b: bootId,
      t: time,
      ph: phase,
      p: pads.map((p) => [round1(p.y), round1(p.h), p.armed || p.smash > 0 ? 1 : 0, p.score]),
      k: balls.map((b) => [b.id, round1(b.x), round1(b.y), round1(b.vx), round1(b.vy), Math.round(b.spin * 100) / 100, b.powerShot ? 1 : 0]),
      g: gate ? [round1(gate.x), round1(gate.y), gate.kind] : null,
      sw: serveWait,
      sd: serveDir,
      sv: server,
      ra: rally,
      w: winner,
      sh: round1(shake),
      gid: guestId,
    };
  }

  function sendSnapshot(toId) {
    const snap = snapshot();
    if (toId) {
      net.send('snap', snap, toId);
      return;
    }
    snap.ev = events;
    net.send('snap', snap);
    events = [];
  }

  function hostTick(dt) {
    assignGuest();
    snapDue -= dt;
    if (snapDue <= 0 || phase !== sentPhase) {
      sentPhase = phase;
      snapDue = phase === 'play' ? SNAP_PLAY : SNAP_IDLE;
      sendSnapshot();
    }
  }

  function onGuestSync(_, from) {
    if (!hosting) return;
    assignGuest();
    if (from === guestId) {
      guestReady = true;
      if (autoStart && phase === 'menu') {
        autoStart = false;
        startMatch();
        serveWait = 2.5;
      }
    }
    sendSnapshot(from);
  }

  // Guest input is only a wish: right sender, finite numbers, clamped to the table
  function onGuestInput(data, from) {
    if (!hosting || from !== guestId || !data) return;
    guestReady = true;
    const pad = pads[1];
    if (Number.isFinite(data.y)) pad.target = clamp(data.y, pad.h * 0.5, TABLE_H - pad.h * 0.5);
    if (data.s === true) smash(1); // smash() itself enforces the cooldown
  }

  function onSnapshot(d, from) {
    if (!remote || !d || !Array.isArray(d.p) || !Array.isArray(d.k) || from !== net.players().find((p) => p.isHost)?.id) return;
    const now = performance.now() / 1000;
    const last = snaps[snaps.length - 1];
    if (d.b !== bootId || (last && d.t < last.t - 0.5)) {
      // The host reloaded: its clock and ball ids start again
      bootId = d.b;
      snaps.length = 0;
      views.clear();
      clockOffset = null;
    } else if (last && d.t <= last.t) {
      if (d.t < last.t) return;
      snaps.pop();
    }
    snaps.push(d);
    if (snaps.length > 12) snaps.shift();
    lastSnapAt = now;

    const sample = d.t - now;
    if (clockOffset === null || Math.abs(sample - clockOffset) > 0.5) clockOffset = sample;
    else clockOffset += (sample - clockOffset) * (sample > clockOffset ? 0.3 : 0.05);

    const wasPhase = phase;
    const wasGuest = guestId;
    phase = d.ph;
    guestId = d.gid;
    serveWait = d.sw;
    serveDir = d.sd;
    server = d.sv;
    rally = d.ra;
    winner = d.w;
    shake = d.sh;
    d.p.forEach(([, h, glow, score], i) => {
      pads[i].h = h;
      pads[i].armed = Boolean(glow);
      pads[i].score = score;
    });
    if (wasGuest !== guestId || (wasPhase !== 'play' && phase === 'play')) {
      pads[1].target = null;
      smashPending = false;
      pads[1].y = pads[1].prevY = d.p[1][0];
    }
    if (d.g) gate = { x: d.g[0], y: d.g[1], kind: d.g[2], r: 18, phase: gate ? gate.phase : 0 };
    else gate = null;

    for (const ev of d.ev || []) {
      if (ev[0] === 's' && SOUNDS.has(ev[1])) sound[ev[1]](ev[2] ?? undefined);
      else if (ev[0] === 'b') burstCourt(ev[1], ev[2], ev[3], ev[4]);
    }
    if (wasPhase === 'play' && phase === 'over' && mySide() !== null) {
      if (winner === mySide()) sound.powerup();
      else sound.gameover();
    }
    if (phase !== 'play') pointers.clear();
  }

  // Runs the puck on past the newest snapshot (rails, spin and the own paddle), purely for display
  function predict(state, seconds, side) {
    let [, x, y, vx, vy, spin] = state;
    const step = 1 / 120;
    for (let left = Math.min(seconds, 0.4); left > 0; left -= step) {
      const dt = Math.min(step, left);
      const sp = Math.hypot(vx, vy);
      vy = clamp(vy + spin * vx * MAGNUS_K * dt, -sp * 0.84, sp * 0.84);
      vx = (vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, sp * sp - vy * vy));
      spin *= Math.pow(0.89, dt);
      x += vx * dt;
      y += vy * dt;
      if (y < BALL_R) {
        y = BALL_R;
        vy = Math.abs(vy);
      } else if (y > TABLE_H - BALL_R) {
        y = TABLE_H - BALL_R;
        vy = -Math.abs(vy);
      }
      if (side !== null) {
        const pad = pads[side];
        const dir = side === 0 ? 1 : -1;
        const face = (side === 0 ? PADDLE_X1 : PADDLE_X2) + dir * PADDLE_THICK * 0.5;
        const depth = (face - x) * dir + BALL_R; // how far the puck is into the striking face
        if (vx * dir < 0 && depth >= 0 && depth < BALL_R * 2 && Math.abs(y - pad.y) <= pad.h * 0.5 + BALL_R) {
          const ang = clamp(((y - pad.y) / (pad.h * 0.5)) * 0.82, -0.98, 0.98);
          const next = Math.max(390, sp * 1.055);
          vx = dir * Math.cos(ang) * next;
          vy = Math.sin(ang) * next;
          x = face + dir * BALL_R;
        }
      }
      if (x < -18 || x > TABLE_W + 18) break;
    }
    return [x, y, vx, spin];
  }

  // Position of one puck at host time `at`: between two snapshots, or predicted beyond the newest
  function sampleBall(id, at, side) {
    let older = null;
    let newer = null;
    for (const s of snaps) {
      const found = s.k.find((k) => k[0] === id);
      if (!found) continue;
      if (s.t <= at) older = { t: s.t, k: found };
      else {
        newer = { t: s.t, k: found };
        break;
      }
    }
    if (older && newer) {
      const f = (at - older.t) / Math.max(1e-4, newer.t - older.t);
      return [
        older.k[1] + (newer.k[1] - older.k[1]) * f,
        older.k[2] + (newer.k[2] - older.k[2]) * f,
        newer.k[3],
        newer.k[5],
      ];
    }
    if (older) return predict(older.k, at - older.t, side);
    return newer ? [newer.k[1], newer.k[2], newer.k[3], newer.k[5]] : null;
  }

  function paddleAt(i, at) {
    let older = snaps[0];
    let newer = snaps[snaps.length - 1];
    for (const s of snaps) {
      if (s.t <= at) older = s;
      else {
        newer = s;
        break;
      }
    }
    if (at >= newer.t) return newer.p[i][0];
    if (at <= older.t) return older.p[i][0];
    return older.p[i][0] + ((newer.p[i][0] - older.p[i][0]) * (at - older.t)) / (newer.t - older.t);
  }

  function guestFrame(dt) {
    time += dt;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    shake = Math.max(0, shake - dt * 28);
    if (gate) gate.phase += dt * 4;
    const latest = snaps[snaps.length - 1];
    if (!latest) return;

    const side = mySide();
    const view = performance.now() / 1000 + clockOffset; // host time of the data arriving right now
    const past = view - 0.075; // small buffer for smooth interpolation

    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      pad.prevY = pad.y;
      if (i !== side) {
        pad.y = paddleAt(i, past);
        pad.prevY = pad.y;
        continue;
      }
      // Own paddle: predicted locally, answers without waiting for the host
      const flip = flipped();
      let neg = keys.w || keys.a || keys.arrowup || keys.arrowleft;
      let pos = keys.s || keys.d || keys.arrowdown || keys.arrowright;
      if (flip) [neg, pos] = [pos, neg];
      if (phase === 'play' && (neg || pos)) {
        const from = pad.target ?? pad.y;
        pad.target = clamp(from + (pos ? 455 * dt : 0) - (neg ? 455 * dt : 0), pad.h * 0.5, TABLE_H - pad.h * 0.5);
      }
      if (pad.target !== null) pad.y += (pad.target - pad.y) * Math.min(1, dt * 32);
      pad.y = clamp(pad.y, pad.h * 0.5, TABLE_H - pad.h * 0.5);
      pad.prevY = pad.y;
    }
    pads[0].vel = pads[1].vel = 0;

    // Incoming pucks are shown where the host will be when my input arrives; outgoing ones slightly late
    const seen = new Set();
    balls = [];
    for (const [id, , , vx, , , power] of latest.k) {
      seen.add(id);
      let v = views.get(id);
      const incoming = side === 1 ? vx > 0 : side === 0 ? vx < 0 : false;
      // round trip plus the send interval and the paddle easing on the host
      const lead = incoming ? Math.min(0.4, rtt + 0.06) : -0.075;
      if (!v) views.set(id, (v = { lead, trail: [] }));
      // catch up quickly, fall back gently: the shown time always runs forwards
      v.lead += clamp(lead - v.lead, -0.6 * dt, 1.4 * dt);
      const at = sampleBall(id, view + v.lead, side);
      if (!at) continue;
      const [x, y, speedX, spin] = at;
      v.trail.push({ x, y, spin, power });
      if (v.trail.length > 15) v.trail.shift();
      balls.push({ id, x, y, prevX: x, prevY: y, vx: speedX, spin, powerShot: Boolean(power), r: BALL_R, z: power ? 10.5 : 7, trail: v.trail });
    }
    for (const id of views.keys()) if (!seen.has(id)) views.delete(id);

    // Send the paddle at most 20 times a second, a smash right away
    sendDue -= dt;
    if (side === 1 && phase === 'play') {
      const y = Math.round(pads[1].target ?? pads[1].y);
      if (smashPending || (sendDue <= 0 && (y !== sentY || sendDue < -0.5))) {
        net.send('in', { y, s: smashPending }, net.players().find((p) => p.isHost)?.id);
        sentY = y;
        smashPending = false;
        sendDue = 0.05;
      }
    }
  }

  function guestSmash() {
    if (mySide() !== 1 || phase !== 'play') return;
    const now = performance.now();
    if (now - lastSmashAt < 300) return;
    lastSmashAt = now;
    smashPending = true;
  }

  function guestHeartbeat() {
    const hostId = net.players().find((p) => p.isHost)?.id;
    if (!hostId) return;
    if (!snaps.length || performance.now() / 1000 - lastSnapAt > 1.5) net.send('sync', {}, hostId);
    net.send('rtt', { at: performance.now() }, hostId);
  }

  function startOnline() {
    if (hosting) {
      offs.push(
        net.on('sync', onGuestSync),
        net.on('in', onGuestInput),
        net.on('rtt', (data, from) => net.send('rtt-reply', { at: data?.at }, from)),
        net.onPlayers(() => {
          assignGuest();
          snapDue = 0;
        }),
      );
      assignGuest();
      // Background tabs get no animation frames: a worker keeps the match running for the others
      const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 25);'], { type: 'text/javascript' }));
      ticker = new Worker(url);
      URL.revokeObjectURL(url);
      ticker.onmessage = () => {
        if (document.hidden) advance(performance.now());
      };
    } else {
      offs.push(
        net.on('snap', onSnapshot),
        net.on('rtt-reply', (data) => {
          const sample = (performance.now() - data?.at) / 1000;
          if (!(sample >= 0 && sample < 3)) return;
          // the quickest of the last pings is the true path; slower ones were only waiting for a busy tab
          rttSamples.push(sample);
          if (rttSamples.length > 6) rttSamples.shift();
          rtt = Math.min(...rttSamples);
        }),
      );
      guestHeartbeat();
      heartbeat = setInterval(guestHeartbeat, 1000);
    }
  }

  function stopOnline() {
    for (const off of offs) off();
    offs.length = 0;
    ticker?.terminate();
    ticker = null;
    clearInterval(heartbeat);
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

  // Upright table for phones: flat top view, own goal at the bottom
  function drawUprightArena() {
    const x = PORTRAIT_M;
    const y = PORTRAIT_M;
    const w = W - PORTRAIT_M * 2;
    const h = H - PORTRAIT_M * 2;
    ctx.fillStyle = '#1e2636';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 14);
    ctx.fill();
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(x, y, w, h);
    const teal = 'rgba(94, 234, 212, 0.55)';
    const violet = 'rgba(167, 139, 250, 0.55)';
    ctx.fillStyle = flipped() ? teal : violet;
    ctx.fillRect(x, y - 4, w, 4);
    ctx.fillStyle = flipped() ? violet : teal;
    ctx.fillRect(x, y + h, w, 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([7, 8]);
    ctx.beginPath();
    ctx.moveTo(x + 6, y + h / 2);
    ctx.lineTo(x + w - 6, y + h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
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

    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(pFloor.sx, pFloor.sy, rx * 0.9, rx * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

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
    ctx.font = '800 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pMid.sx, pMid.sy + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  function drawPaddle(side, v) {
    const pad = pads[side];
    const u = side === 0 ? PADDLE_X1 : PADDLE_X2;
    const armed = pad.armed || pad.smash > 0;
    if (portrait) {
      const c = projectCourt(u, v, 0);
      const len = pad.h * scaleV();
      drawBevelBlock(
        ctx,
        c.sx - len / 2,
        c.sy - PADDLE_THICK / 2 - 2,
        len,
        PADDLE_THICK,
        armed ? '#fbbf24' : side === 0 ? '#2dd4bf' : '#8b5cf6',
        6,
        5,
      );
    } else if (side === 0) {
      draw3DStriker(u, v, pad.h, '#5eead4', '#0d9488', '#115e59', armed);
    } else {
      draw3DStriker(u, v, pad.h, '#a78bfa', '#7c3aed', '#4c1d95', armed);
    }
  }

  function sideName(side) {
    if (online) {
      if (side === mySide()) return 'Du';
      const p = side === 0 ? net.players().find((x) => x.isHost) : playerById(guestId);
      return p ? p.name : 'KI';
    }
    if (side === 0) return twoPlayer ? 'Spieler 1' : 'Du';
    return twoPlayer ? 'Spieler 2' : `KI ${LEVELS[level].name}`;
  }

  // Text centred on (x, y), optionally turned around for the player on the far side of the phone
  function faceText(text, x, y, font, color, flipped = false) {
    ctx.save();
    ctx.translate(x, y);
    if (flipped) ctx.rotate(Math.PI);
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function drawScores() {
    const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    if (portrait) {
      for (let side = 0; side < 2; side++) {
        const y = projectCourt(TABLE_W * (side === 0 ? 0.32 : 0.68), 0).sy;
        const flip = side === 1 && twoPlayer;
        const dir = flip ? -1 : 1;
        faceText(String(pads[side].score), W / 2, y, `800 64px ${mono}`, side === 0 ? 'rgba(94, 234, 212, 0.45)' : 'rgba(167, 139, 250, 0.45)', flip);
        faceText(sideName(side), W / 2, y + 46 * dir, `600 13px ${mono}`, side === 0 ? '#5eead4' : '#a78bfa', flip);
      }
      return;
    }
    const scL = projectCourt(TABLE_W * 0.34, TABLE_H * 0.48, 0);
    const scR = projectCourt(TABLE_W * 0.66, TABLE_H * 0.48, 0);
    faceText(String(pads[0].score), scL.sx, scL.sy, `800 48px ${mono}`, 'rgba(94, 234, 212, 0.3)');
    faceText(String(pads[1].score), scR.sx, scR.sy, `800 48px ${mono}`, 'rgba(167, 139, 250, 0.3)');
    ctx.font = `600 13px ${mono}`;
    ctx.fillStyle = '#5eead4';
    ctx.fillText(`${sideName(0)} · ${pads[0].score}/${WIN_SCORE}`, 22, 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#a78bfa';
    ctx.fillText(`${sideName(1)} · ${pads[1].score}/${WIN_SCORE}`, W - 22, 29);
    ctx.textAlign = 'left';
  }

  // Button rectangles shared by drawing and hit testing
  function uiButtons() {
    if (online) {
      if (!hosting || phase === 'play') return [];
      const wide = { x: W / 2 - 150, w: 300, h: 52, primary: true };
      if (phase === 'over') return [{ ...wide, id: 'again', y: H / 2 + 26, label: 'Revanche' }];
      return [{ ...wide, id: 'start', y: H / 2 + 24, label: playerById(guestId)?.connected ? 'Match starten' : 'Gegen die KI starten' }];
    }
    if (phase === 'menu') {
      const pw = 360;
      const x = (W - pw) / 2 + 16;
      const inner = pw - 32;
      const top = H / 2 - 150;
      const out = [
        { id: 'one', x, y: top + 62, w: inner / 2 - 4, h: 48, label: '1 Spieler', on: !twoPlayer },
        { id: 'two', x: x + inner / 2 + 4, y: top + 62, w: inner / 2 - 4, h: 48, label: '2 Spieler', on: twoPlayer },
      ];
      if (!twoPlayer) {
        LEVELS.forEach((lv, i) => {
          const bw = (inner - 16) / 3;
          out.push({ id: `lv${i}`, x: x + i * (bw + 8), y: top + 122, w: bw, h: 48, label: lv.name, on: level === i });
        });
      }
      out.push({ id: 'start', x, y: top + 188, w: inner, h: 52, label: 'Match starten', primary: true });
      return out;
    }
    if (phase === 'over') {
      const y = H / 2 + 26;
      return [
        { id: 'again', x: W / 2 - 158, y, w: 154, h: 50, label: 'Revanche', primary: true },
        { id: 'menu', x: W / 2 + 4, y, w: 154, h: 50, label: 'Menü' },
      ];
    }
    const armed = menuArm > 0;
    return [
      portrait
        ? { id: 'quit', x: W - PORTRAIT_M - (armed ? 100 : 66), y: PORTRAIT_M + TABLE_W / 2 - 24, w: armed ? 96 : 62, h: 48, label: armed ? 'Beenden?' : 'Menü' }
        : { id: 'quit', x: W / 2 - 48, y: 10, w: 96, h: 32, label: armed ? 'Beenden?' : 'Menü' },
    ];
  }

  function drawButton(b) {
    drawBevelBlock(ctx, b.x, b.y, b.w, b.h, b.primary ? '#56c2f0' : b.on ? '#17303d' : '#20232a', 9, 3);
    if (b.on) {
      ctx.strokeStyle = '#56c2f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 8);
      ctx.stroke();
    }
    faceText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, '600 14px system-ui, -apple-system, sans-serif', b.primary ? '#07131a' : b.on ? '#56c2f0' : '#aab4c4');
  }

  function drawPanel(y, h) {
    ctx.fillStyle = 'rgba(10, 11, 14, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#17191e';
    ctx.beginPath();
    ctx.roundRect((W - 360) / 2, y, 360, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawOnlineUi() {
    const sans = 'system-ui, -apple-system, sans-serif';
    const side = mySide();
    if (remote && (!snaps.length || performance.now() / 1000 - lastSnapAt > 1.5)) {
      drawPanel(H / 2 - 50, 100);
      faceText('Warte auf den Host …', W / 2, H / 2, `500 17px ${sans}`, '#eef0f5');
      return;
    }
    if (phase === 'menu') {
      drawPanel(H / 2 - 100, 200);
      faceText('Cyber Duel', W / 2, H / 2 - 64, `600 24px ${sans}`, '#eef0f5');
      const rival = playerById(guestId);
      const line = hosting
        ? rival?.connected
          ? `Gegner: ${rival.name}`
          : 'Noch kein Gegner verbunden'
        : side === 1
        ? 'Du bist dran, sobald der Host startet'
        : 'Du schaust zu';
      faceText(line, W / 2, H / 2 - 22, `400 15px ${sans}`, '#aab4c4');
      if (!hosting) faceText(`Gespielt wird bis ${WIN_SCORE}`, W / 2, H / 2 + 34, `400 13px ${sans}`, '#8e929c');
    } else if (phase === 'over') {
      drawPanel(H / 2 - 100, 200);
      const title = side === null ? `${sideName(winner)} gewinnt!` : winner === side ? 'Sieg!' : 'Niederlage';
      faceText(title, W / 2, H / 2 - 62, `600 24px ${sans}`, '#eef0f5');
      faceText(`${pads[0].score} : ${pads[1].score}`, W / 2, H / 2 - 24, '600 20px ui-monospace, SFMono-Regular, Menlo, monospace', winner === 0 ? '#5eead4' : '#a78bfa');
      if (!hosting) faceText('Der Host startet die Revanche', W / 2, H / 2 + 44, `400 14px ${sans}`, '#8e929c');
    } else if (side === null) {
      const y = portrait ? H / 2 - 16 : H - 16;
      faceText('Du schaust zu', W / 2, y, `500 14px ${sans}`, '#8b95a7');
    }
    for (const b of uiButtons()) drawButton(b);
  }

  function drawUi() {
    if (online) {
      drawOnlineUi();
      return;
    }
    const sans = 'system-ui, -apple-system, sans-serif';
    const touch = isTouch();
    if (phase === 'menu') {
      const top = H / 2 - 150;
      drawPanel(top, 300);
      faceText('Cyber Duel', W / 2, top + 34, `600 24px ${sans}`, '#eef0f5');
      if (twoPlayer) {
        const text = touch ? 'Jeder zieht in seiner Hälfte' : portrait ? 'P1: A / D · P2: ← / →' : 'P1: W / S · P2: ↑ / ↓';
        faceText(text, W / 2, top + 146, `400 14px ${sans}`, '#aab4c4');
      }
      const hint = touch ? 'Ziehen bewegt · Tippen = Smash' : 'Leertaste startet · Klick = Smash';
      faceText(`${hint} · bis ${WIN_SCORE}`, W / 2, top + 270, `400 13px ${sans}`, '#8e929c');
    } else if (phase === 'over') {
      if (portrait && twoPlayer) {
        // Each player reads the result from their own side
        drawPanel(H / 2 - 70, 170);
        for (let side = 0; side < 2; side++) {
          const y = side === 0 ? H / 2 + 160 : H / 2 - 160;
          const text = winner === side ? 'Gewonnen!' : 'Verloren';
          faceText(text, W / 2, y, `700 34px ${sans}`, winner === side ? '#5eead4' : '#94a3b8', side === 1);
        }
      } else {
        drawPanel(H / 2 - 100, 200);
      }
      const title = twoPlayer ? `${sideName(winner)} gewinnt!` : winner === 0 ? 'Sieg!' : 'KI gewinnt';
      const titleY = portrait && twoPlayer ? H / 2 - 36 : H / 2 - 62;
      faceText(title, W / 2, titleY, `600 24px ${sans}`, '#eef0f5');
      const sub = twoPlayer ? `Endstand ${pads[0].score} : ${pads[1].score}` : `${pads[0].score} : ${pads[1].score} · ${sessionScore.toLocaleString('de-DE')} Punkte`;
      faceText(sub, W / 2, titleY + 36, '500 16px ui-monospace, SFMono-Regular, Menlo, monospace', winner === 0 ? '#5eead4' : '#a78bfa');
      if (!twoPlayer) {
        const best = Math.max(sessionScore, typeof getBest === 'function' ? getBest() : 0);
        faceText(`Rekord ${best.toLocaleString('de-DE')}`, W / 2, H / 2 + 4, `400 13px ${sans}`, '#8e929c');
      }
    }
    for (const b of uiButtons()) drawButton(b);
  }

  function draw(alpha) {
    ctx.save();
    if (shake > 0 && !paused) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    ctx.fillStyle = '#080b14';
    ctx.fillRect(-10, -10, W + 20, H + 20);
    if (portrait) drawUprightArena();
    else draw3DTableArena();

    // On the shared-phone result screen the big "Gewonnen / Verloren" replaces the court scores
    if (phase === 'play' || (phase === 'over' && !(portrait && twoPlayer))) drawScores();
    if (gate) drawPowerupGate3D(gate);

    for (let side = 0; side < 2; side++) {
      const p = pads[side];
      drawPaddle(side, p.prevY + (p.y - p.prevY) * alpha);
    }

    // Pucks, floor shadow and curved spin trail
    for (const b of balls) {
      const bx = b.prevX + (b.x - b.prevX) * alpha;
      const by = b.prevY + (b.y - b.prevY) * alpha;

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

      const sh = projectCourt(bx - (portrait ? 0 : -4), by + 4, 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sh.sx, sh.sy, b.r * sh.scale * 1.05, b.r * sh.scale * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      const pk = projectCourt(bx, by, b.z);
      const pr = b.r * pk.scale;
      draw3DSphere(ctx, pk.sx, pk.sy, pr, b.powerShot ? '#fde047' : '#f8fafc', 0);

      if (Math.abs(b.spin) > 0.65) {
        const spinA = time * b.spin * 5.5;
        ctx.strokeStyle = b.spin > 0 ? 'rgba(56, 189, 248, 0.75)' : 'rgba(244, 114, 182, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pk.sx, pk.sy, pr * 1.22, spinA, spinA + Math.PI * 0.85);
        ctx.stroke();
      }
    }

    // Serve countdown in the centre circle
    if (phase === 'play' && balls.length === 0) {
      const c = projectCourt(TABLE_W * 0.5, TABLE_H * 0.5, 0);
      ctx.strokeStyle = serveDir > 0 ? '#a78bfa' : '#5eead4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c.sx, c.sy, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(serveWait / 1.2, 0, 1));
      ctx.stroke();
      if (server >= 0 && (!online || server === mySide())) {
        const hint = isTouch() ? 'Tippen = harter Aufschlag' : server === 1 && !online ? 'Enter = harter Aufschlag' : 'Leertaste = harter Aufschlag';
        const flip = portrait && server === 1 && !online;
        const y = portrait ? c.sy + (server === 0 || online ? 74 : -74) : c.sy + 66;
        faceText(hint, c.sx, y, '500 14px system-ui, -apple-system, sans-serif', '#cbd5e1', flip);
      }
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    if (!portrait && phase === 'play' && mySide() !== null) {
      const help = online
        ? `Du spielst ${mySide() === 0 ? 'links' : 'rechts'} · ${isTouch() ? 'Ziehen, Tippen = Smash' : 'Maus oder W/S · Klick = Smash'}`
        : isTouch()
        ? 'Ziehen bewegt · Tippen = Smash'
        : twoPlayer
        ? 'P1: W/S, Leertaste = Smash · P2: ↑/↓, Enter = Smash'
        : 'Maus oder W/S (Schwung = Spin) · Klick oder Leertaste = Smash';
      faceText(`Rally ${rally} · ${help}`, W / 2, H - 16, '500 12.5px system-ui, -apple-system, sans-serif', '#8b95a7');
    }

    drawUi();
    ctx.restore();
  }

  function advance(now) {
    if (!lastTime) lastTime = now;
    // An online host must keep up with real time even when ticks are sparse
    const frameDt = Math.min(hosting ? 0.25 : 0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (paused) return;
    if (remote) {
      guestFrame(frameDt);
      return;
    }
    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      physicsStep(FIXED_DT);
      accumulator -= FIXED_DT;
    }
    if (hosting) hostTick(frameDt);
  }

  function loop() {
    advance(performance.now());
    draw(paused || remote ? 1 : accumulator / FIXED_DT);
    rafId = requestAnimationFrame(loop);
  }

  function press(id) {
    if (id === 'one' || id === 'two') {
      twoPlayer = id === 'two';
      sound.click();
    } else if (id.startsWith('lv')) {
      level = Number(id.slice(2));
      sound.click();
    } else if (id === 'start') {
      startMatch();
    } else if (id === 'again') {
      if (overTime > 0.8) startMatch();
    } else if (id === 'menu') {
      if (overTime > 0.8) {
        sound.click();
        toMenu();
      }
    } else if (id === 'quit') {
      sound.click();
      if (menuArm > 0) toMenu();
      else menuArm = 2;
    }
  }

  const onKeyDown = (e) => {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k.startsWith('arrow')) e.preventDefault();
    keys[k] = true;

    if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (remote) guestSmash();
      else if (online && phase === 'play') smash(0);
      else if (phase === 'menu') startMatch();
      else if (phase === 'over') press('again');
      else smash(k === 'enter' && twoPlayer ? 1 : 0);
    } else if (online) {
      // no mode or level switching in a shared room
    } else if (k === 'm' && !e.shiftKey && !e.repeat) {
      if (phase === 'menu') press(twoPlayer ? 'one' : 'two');
      else press(phase === 'over' ? 'menu' : 'quit');
    } else if (phase === 'menu' && (k === '1' || k === '2' || k === '3')) {
      press(`lv${Number(k) - 1}`);
    }
  };

  const onKeyUp = (e) => {
    keys[e.key.toLowerCase()] = false;
  };

  const clampTarget = (side, v) => clamp(v, pads[side].h * 0.5, TABLE_H - pads[side].h * 0.5);
  const hitKey = (side) => (remote ? guestSmash() : smash(side));

  const sideAt = (pt) => {
    if (portrait) return pt.y > PORTRAIT_M + TABLE_W / 2 ? 0 : 1;
    return pt.x < W / 2 ? 0 : 1;
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    if (paused) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const pt = pointerToCanvas(e, canvas, W, H);
    const hit = uiButtons().find((b) => pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h);
    if (hit) {
      press(hit.id);
      return;
    }
    if (phase !== 'play') return;

    const side = online ? mySide() : twoPlayer ? sideAt(pt) : 0;
    if (side === null) return; // spectator
    if (e.pointerType === 'mouse') {
      if (!twoPlayer) pads[side].target = clampTarget(side, unprojectPointerV(pt));
      hitKey(side);
      return;
    }
    // A second finger on the same side is an instant smash
    for (const p of pointers.values()) {
      if (p.side === side) {
        hitKey(side);
        return;
      }
    }
    pointers.set(e.pointerId, { side, x: e.clientX, y: e.clientY, moved: 0, start: performance.now() });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
  };

  // Mouse steers absolutely (1P). Fingers drag relatively, so they never have to sit on the paddle.
  const onPointerMove = (e) => {
    if (paused || phase !== 'play') return;
    if (e.pointerType === 'mouse') {
      const side = mySide();
      if (!twoPlayer && side !== null) pads[side].target = clampTarget(side, unprojectPointerV(pointerToCanvas(e, canvas, W, H)));
      return;
    }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const scale = W / Math.max(1, canvas.getBoundingClientRect().width);
    // court units per canvas pixel; a turned view also turns the drag round
    const delta = portrait ? ((e.clientX - p.x) / scaleV()) * (flipped() ? -1 : 1) : e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    p.moved += Math.abs(delta);
    const pad = pads[p.side];
    const from = pad.target ?? pad.y;
    pad.target = clamp(from + delta * scale * (portrait ? 1.3 : 1.45), pad.h * 0.5, TABLE_H - pad.h * 0.5);
  };

  const onPointerUp = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (p.moved < 10 && performance.now() - p.start < 350) hitKey(p.side);
  };

  const onPointerCancel = (e) => {
    pointers.delete(e.pointerId);
  };

  const onBlur = () => {
    keys = {};
    pointers.clear();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  restart();
  if (online) startOnline();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      if (online) return; // a shared match cannot be frozen by one side
      paused = Boolean(v);
      if (paused) onBlur();
      else lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      stopOnline();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      unbindCanvas();
    },
  };
}
