// Neon Drift — True 3D camera projection highway racer with 3D volumetric prisms, lateral camera follow & boost pads
import { createHiDPICanvas, pointerToCanvas, draw3DSphere, drawOverlayCard, isPortrait, isTouch, drawKey } from './engine.js';

// Pure rules (also used by the headless beatability check). Units are virtual road metres.
export const NDRIFT = {
  FIXED_DT: 1 / 120,
  LANE_W: 134,
  PLAYER_Z: 185,
  SPAWN_Z: 2450,
  LANE_RATE: 16,
  START_SPEED: 980,
  MAX_SPEED: 2150,
  SPEED_TAU: 75, // seconds: exponential approach to MAX_SPEED
  ZONE_SECONDS: 15,
  BOOST_MULT: 1.38,
  DASH_MULT: 1.48,
  DASH_TIME: 0.38,
  DASH_COOLDOWN: 1.85,
  RESTART_LOCK: 0.65,
};

export function ndriftSpeedAt(t) {
  return NDRIFT.MAX_SPEED - (NDRIFT.MAX_SPEED - NDRIFT.START_SPEED) * Math.exp(-t / NDRIFT.SPEED_TAU);
}

/** Seconds of driving (at base speed) between two obstacle rows. */
export function ndriftRowInterval(zone) {
  return Math.max(0.46, 0.96 * Math.pow(0.92, zone - 1));
}

/** Gap before `next`: extra room when the only open lanes are on opposite sides. */
export function ndriftRowGap(zone, prev, next) {
  const open = (row) => [-1, 0, 1].filter((l) => !row.some((it) => it.kind !== 'boost' && it.lane === l));
  const from = prev ? open(prev) : [0];
  const to = open(next);
  const farSwitch = from.length === 1 && to.length === 1 && Math.abs(from[0] - to[0]) === 2;
  return ndriftRowInterval(zone) + (farSwitch ? 0.18 : 0);
}

/** One obstacle row: blocks one or two lanes, sometimes with a boost pad in an open lane. */
export function ndriftMakeRow(zone, rand = Math.random) {
  const items = [];
  const z = NDRIFT.SPAWN_Z;
  const twoBlocked = zone >= 2 && rand() < Math.min(0.54, 0.24 + zone * 0.055);
  const pool = [-1, 0, 1];
  const count = twoBlocked ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const l = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    const isMover = zone >= 2 && count === 1 && rand() < 0.36;
    const tall = !isMover && rand() < 0.35;
    items.push({
      kind: isMover ? 'mover' : 'wall',
      lane: l,
      prevLane: l,
      z,
      prevZ: z,
      dir: l === 1 ? -1 : l === -1 ? 1 : rand() < 0.5 ? 1 : -1,
      h: isMover ? 50 : tall ? 86 : 62,
      depth: isMover ? 74 : 92,
    });
  }
  if (pool.length > 0 && rand() < 0.32) {
    const open = pool[Math.floor(rand() * pool.length)];
    items.push({ kind: 'boost', lane: open, prevLane: open, z: z + 60, prevZ: z + 60, dir: 0, h: 2, depth: 155 });
  }
  return items;
}

export function ndriftMoveItem(it, dz, dt) {
  it.z -= dz;
  if (it.kind === 'mover' && it.z < 1950 && it.z > 420) {
    it.lane += it.dir * dt * 1.12;
    if (it.lane > 1) {
      it.lane = 1;
      it.dir = -1;
    }
    if (it.lane < -1) {
      it.lane = -1;
      it.dir = 1;
    }
  }
}

export function ndriftStepX(x, lane, dt) {
  const target = (lane - 1) * NDRIFT.LANE_W;
  return x + (target - x) * Math.min(1, dt * NDRIFT.LANE_RATE);
}

/** Swept overlap of an item with the craft hull. */
export function ndriftOverlaps(it, playerX) {
  return (
    it.z <= NDRIFT.PLAYER_Z + 38 &&
    it.prevZ + it.depth >= NDRIFT.PLAYER_Z - 28 &&
    Math.abs(it.lane * NDRIFT.LANE_W - playerX) < NDRIFT.LANE_W * 0.41
  );
}

export function mountNeonDrift(container, { onScore, getBest, sound }) {
  const { FIXED_DT, LANE_W, PLAYER_Z, SPAWN_Z, START_SPEED, DASH_TIME, DASH_COOLDOWN } = NDRIFT;
  const ROAD_HALF_W = 216;
  const touch = isTouch();

  // Layout & camera (decided on mount and on every restart)
  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let portrait = false;
  let HORIZON_Y = 136;
  let FOCAL = 305;
  let CAM_HEIGHT = 138;
  let CAM_FOLLOW = 0.35;
  let buttons = [];

  const ZONES = [
    {
      name: 'Cyber',
      skyTop: '#060f1c',
      skyBot: '#102642',
      sunTop: '#5eead4',
      sunBot: '#0284c7',
      road: '#0e1625',
      shoulder: '#162238',
      accent: '#5eead4',
      obsFront: '#f43f5e',
      obsTop: '#fda4af',
      obsSide: '#9f1239',
      moverFront: '#a78bfa',
      moverTop: '#ddd6fe',
      moverSide: '#5b21b6',
    },
    {
      name: 'Sunset',
      skyTop: '#1a0924',
      skyBot: '#461538',
      sunTop: '#fde047',
      sunBot: '#f43f5e',
      road: '#170f21',
      shoulder: '#261736',
      accent: '#f472b6',
      obsFront: '#fb923c',
      obsTop: '#fed7aa',
      obsSide: '#9a3412',
      moverFront: '#38bdf8',
      moverTop: '#bae6fd',
      moverSide: '#0369a1',
    },
    {
      name: 'Volt',
      skyTop: '#111508',
      skyBot: '#2b250e',
      sunTop: '#fef08a',
      sunBot: '#eab308',
      road: '#151510',
      shoulder: '#232217',
      accent: '#fbbf24',
      obsFront: '#f43f5e',
      obsTop: '#fda4af',
      obsSide: '#881337',
      moverFront: '#2dd4bf',
      moverTop: '#99f6e4',
      moverSide: '#115e59',
    },
    {
      name: 'Redline',
      skyTop: '#1a0609',
      skyBot: '#3b0c15',
      sunTop: '#fb7185',
      sunBot: '#991b1b',
      road: '#180b0f',
      shoulder: '#2a1219',
      accent: '#38bdf8',
      obsFront: '#facc15',
      obsTop: '#fef08a',
      obsSide: '#a16207',
      moverFront: '#c084fc',
      moverTop: '#e9d5ff',
      moverSide: '#6b21a8',
    },
  ];

  // True 3D projection: world (wx, wy, wz) -> screen (sx, sy, scale)
  // wy = 0 is road surface, wy > 0 is height above road; wz > 0 is forward depth from camera
  function project3D(wx, wy, wz, camX, focalBoost = 0) {
    const dz = Math.max(24, wz);
    const scale = (FOCAL + focalBoost) / dz;
    const sx = W * 0.5 + (wx - camX) * scale;
    const sy = HORIZON_Y + (CAM_HEIGHT - wy) * scale;
    return { sx, sy, scale };
  }

  let laneIdx = 1; // 0, 1, 2
  let playerX = 0;
  let prevPlayerX = 0;
  let bankAngle = 0;
  let prevBankAngle = 0;

  let baseSpeed = START_SPEED; // world Z units / sec
  let runTime = 0;
  let spawnDist = 0;
  let nextRow = null;
  let banner = 0;
  let bestAtStart = 0;
  let deadTime = 0;
  const pointers = new Map();
  let pressed = { left: 0, right: 0 };
  let scrollZ = 0;
  let prevScrollZ = 0;
  let score = 0;
  let zone = 1;
  let combo = 1;
  let hasShield = false;
  let dashTimer = 0;
  let dashCooldown = 0;
  let boostPadTimer = 0;
  let shake = 0;
  let time = 0;

  let items = [];
  let pylons = [];
  let pickupTimer = 0.75;
  let particles = [];
  let stars = [];

  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  function setupLayout() {
    const tall = isPortrait(container);
    const w = tall ? 400 : 740;
    const h = tall
      ? Math.round(Math.min(780, Math.max(580, (400 * container.clientHeight) / Math.max(1, container.clientWidth))))
      : 460;
    if (canvas && w === W && h === H) return;
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    }
    portrait = tall;
    W = w;
    H = h;
    HORIZON_Y = tall ? Math.round(H * 0.3) : 136;
    FOCAL = tall ? 200 : 305;
    CAM_HEIGHT = tall ? 250 : 138; // higher camera on the narrow view so all lanes stay readable
    CAM_FOLLOW = tall ? 0.06 : 0.35;
    if (tall) {
      const playerBottom = HORIZON_Y + (CAM_HEIGHT - 8) * (FOCAL / (PLAYER_Z - 20));
      const top = Math.min(H - 70, Math.max(playerBottom + 16, H - 134));
      const bh = H - top - 14;
      buttons = [
        { id: 'left', x: 12, y: top, w: 112, h: bh },
        { id: 'dash', x: 132, y: top, w: 136, h: bh },
        { id: 'right', x: 276, y: top, w: 112, h: bh },
      ];
    } else {
      buttons = touch ? [{ id: 'dash', x: W - 132, y: H - 82, w: 118, h: 68 }] : [];
    }
    stars = Array.from({ length: 46 }, () => ({
      x: Math.random() * W,
      y: Math.random() * (HORIZON_Y + 8),
      r: 0.7 + Math.random() * 1.5,
      a: 0.25 + Math.random() * 0.65,
    }));
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointerdown', onPointerDown);
  }

  function initPylons() {
    pylons = [];
    for (let z = 140; z <= SPAWN_Z; z += 230) {
      pylons.push({ z, prevZ: z });
    }
  }

  function burst(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 240;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.36,
        maxLife: 0.36,
        color,
      });
    }
  }

  function restart() {
    setupLayout();
    laneIdx = 1;
    playerX = 0;
    prevPlayerX = 0;
    bankAngle = 0;
    prevBankAngle = 0;
    baseSpeed = START_SPEED;
    runTime = 0;
    scrollZ = 0;
    prevScrollZ = 0;
    score = 0;
    zone = 1;
    combo = 1;
    hasShield = false;
    dashTimer = 0;
    dashCooldown = 0;
    boostPadTimer = 0;
    items = [];
    particles = [];
    spawnDist = START_SPEED * 1.1;
    nextRow = ndriftMakeRow(1);
    pickupTimer = 0.75;
    banner = 0;
    shake = 0;
    started = false;
    gameOver = false;
    deadTime = 0;
    accumulator = 0;
    pointers.clear();
    bestAtStart = typeof getBest === 'function' ? getBest() : 0;
    initPylons();
    // Seed a few distant objects so the 3D highway immediately shows depth
    items.push({ kind: 'wall', lane: -1, prevLane: -1, z: 2300, prevZ: 2300, dir: 0, h: 64, depth: 84 });
    items.push({ kind: 'boost', lane: 0, prevLane: 0, z: 1050, prevZ: 1050, dir: 0, h: 2, depth: 150 });
    items.push({ kind: 'orb', lane: 1, prevLane: 1, z: 1750, prevZ: 1750, dir: 0, h: 32, depth: 32 });
    onScore(0);
  }

  function ensureStarted() {
    if (!started && !gameOver) {
      started = true;
      sound.click();
    }
  }

  function tryRestart() {
    if (gameOver && deadTime >= NDRIFT.RESTART_LOCK) {
      sound.click();
      restart();
    }
  }

  function shiftLane(dir) {
    if (gameOver || paused) return;
    ensureStarted();
    pressed[dir < 0 ? 'left' : 'right'] = 0.12;
    const next = Math.max(0, Math.min(2, laneIdx + dir));
    if (next !== laneIdx) {
      laneIdx = next;
      sound.click();
    }
  }

  function screenCamX() {
    return playerX * CAM_FOLLOW;
  }

  function triggerDash() {
    if (gameOver || paused) return;
    if (!started) {
      ensureStarted();
      return;
    }
    if (dashCooldown > 0) return;
    dashTimer = DASH_TIME;
    dashCooldown = DASH_COOLDOWN;
    const p = project3D(playerX, 18, PLAYER_Z, screenCamX());
    burst(p.sx, p.sy, '#5eead4', 18);
    sound.powerup();
  }

  function laneBlocked(lane) {
    return items.some((it) => (it.kind === 'wall' || it.kind === 'mover') && Math.round(it.lane) === lane && it.z > SPAWN_Z - 320);
  }

  function spawnRow() {
    const row = nextRow;
    nextRow = ndriftMakeRow(zone);
    const blocked = new Set(row.filter((it) => it.kind !== 'boost').map((it) => it.lane));
    // never hide a pickup inside a new wall
    items = items.filter((it) => !((it.kind === 'orb' || it.kind === 'shield' || it.kind === 'boost') && blocked.has(it.lane) && it.z > SPAWN_Z - 260));
    items.push(...row);
  }

  function addScore(points) {
    score += points;
    onScore(Math.floor(score));
  }

  function physicsStep(dt) {
    prevPlayerX = playerX;
    prevBankAngle = bankAngle;
    prevScrollZ = scrollZ;
    for (const it of items) {
      it.prevZ = it.z;
      it.prevLane = it.lane;
    }
    for (const py of pylons) py.prevZ = py.z;

    time += dt;
    shake = Math.max(0, shake - dt * 28);
    pressed.left = Math.max(0, pressed.left - dt);
    pressed.right = Math.max(0, pressed.right - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (gameOver) deadTime += dt;
    if (!started || gameOver) return;

    runTime += dt;
    banner = Math.max(0, banner - dt);
    const nextZone = 1 + Math.floor(runTime / NDRIFT.ZONE_SECONDS);
    if (nextZone !== zone) {
      zone = nextZone;
      banner = 1.7;
      sound.powerup();
    }

    dashTimer = Math.max(0, dashTimer - dt);
    dashCooldown = Math.max(0, dashCooldown - dt);
    boostPadTimer = Math.max(0, boostPadTimer - dt);

    const speedMult = (dashTimer > 0 ? NDRIFT.DASH_MULT : 1) * (boostPadTimer > 0 ? NDRIFT.BOOST_MULT : 1);
    baseSpeed = ndriftSpeedAt(runTime);
    const curSpeed = baseSpeed * speedMult;

    scrollZ = (scrollZ + curSpeed * dt) % 180;

    addScore(dt * 44 * combo * speedMult);

    const dxTarget = (laneIdx - 1) * LANE_W - playerX;
    playerX = ndriftStepX(playerX, laneIdx, dt);

    const targetBank = Math.max(-0.44, Math.min(0.44, (dxTarget / LANE_W) * 0.52));
    bankAngle += (targetBank - bankAngle) * Math.min(1, dt * 15);

    for (const py of pylons) {
      py.z -= curSpeed * dt;
      if (py.z < 30) {
        py.z += Math.ceil((SPAWN_Z - py.z) / 230) * 230;
        py.prevZ = py.z;
      }
    }

    // Rows are spaced by distance, so a boost or dash never squeezes them together
    spawnDist -= curSpeed * dt;
    if (spawnDist <= 0) {
      const row = nextRow;
      spawnRow();
      spawnDist += baseSpeed * ndriftRowGap(zone, row, nextRow);
    }

    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      const roll = Math.random();
      const kind = !hasShield && roll < 0.16 ? 'shield' : roll < 0.34 ? 'boost' : 'orb';
      const l = Math.floor(Math.random() * 3) - 1;
      if (!laneBlocked(l)) {
        items.push({
          kind,
          lane: l,
          prevLane: l,
          z: SPAWN_Z,
          prevZ: SPAWN_Z,
          dir: 0,
          h: kind === 'boost' ? 2 : 34,
          depth: kind === 'boost' ? 155 : 36,
        });
        pickupTimer = 1.05 + Math.random() * 0.7;
      } else {
        pickupTimer = 0.2;
      }
    }

    const pProj = project3D(playerX, 20, PLAYER_Z, screenCamX());

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      ndriftMoveItem(it, curSpeed * dt, dt);

      if (ndriftOverlaps(it, playerX)) {
        if (it.kind === 'orb') {
          combo = Math.min(8, combo + 1);
          addScore(85 * combo);
          burst(pProj.sx, pProj.sy - 8, '#fbbf24', 14);
          sound.score();
          items.splice(i, 1);
          continue;
        }
        if (it.kind === 'shield') {
          hasShield = true;
          addScore(100);
          burst(pProj.sx, pProj.sy - 8, '#38bdf8', 18);
          sound.powerup();
          items.splice(i, 1);
          continue;
        }
        if (it.kind === 'boost') {
          if (!it.triggered) {
            it.triggered = true;
            boostPadTimer = 1.45;
            addScore(110 * combo);
            shake = Math.max(shake, 4);
            burst(pProj.sx, pProj.sy + 4, '#5eead4', 16);
            sound.powerup();
          }
          continue;
        }
        // Solid 3D obstacle ('wall' or 'mover')
        if (dashTimer > 0 || boostPadTimer > 0.95) {
          addScore(140 * combo);
          shake = 7;
          burst(pProj.sx, pProj.sy - 10, '#f43f5e', 20);
          sound.hit();
          items.splice(i, 1);
          continue;
        }
        if (hasShield) {
          hasShield = false;
          combo = Math.max(1, combo - 1);
          shake = 9;
          burst(pProj.sx, pProj.sy - 10, '#38bdf8', 24);
          sound.hit();
          items.splice(i, 1);
          continue;
        }
        gameOver = true;
        deadTime = 0;
        shake = 14;
        pointers.clear();
        burst(pProj.sx, pProj.sy - 10, '#f43f5e', 32);
        sound.gameover();
        items.splice(i, 1);
        return;
      }

      if (it.z + it.depth < 35) items.splice(i, 1);
    }
  }

  function fillQuad(p0, p1, p2, p3, fillStyle, strokeStyle = null) {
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

  // Draws a true 8-vertex projected 3D volumetric prism [x0..x1, 0..h, z0..z1]
  function draw3DPrism(cx, h, z0, depth, halfW, camX, focalBoost, frontCol, topCol, sideCol, isMover) {
    const z1 = z0 + depth;
    const x0 = cx - halfW;
    const x1 = cx + halfW;

    // Ground contact shadow slightly wider than prism
    const sh0 = project3D(x0 - 8, 0, z0 - 4, camX, focalBoost);
    const sh1 = project3D(x1 + 8, 0, z0 - 4, camX, focalBoost);
    const sh2 = project3D(x1 + 8, 0, z1 + 8, camX, focalBoost);
    const sh3 = project3D(x0 - 8, 0, z1 + 8, camX, focalBoost);
    fillQuad(sh0, sh1, sh2, sh3, 'rgba(0, 0, 0, 0.45)');

    const fBL = project3D(x0, 0, z0, camX, focalBoost);
    const fBR = project3D(x1, 0, z0, camX, focalBoost);
    const fTR = project3D(x1, h, z0, camX, focalBoost);
    const fTL = project3D(x0, h, z0, camX, focalBoost);

    const bBL = project3D(x0, 0, z1, camX, focalBoost);
    const bBR = project3D(x1, 0, z1, camX, focalBoost);
    const bTR = project3D(x1, h, z1, camX, focalBoost);
    const bTL = project3D(x0, h, z1, camX, focalBoost);

    // Side face (true camera frustum culling: right face if x1 < camX, left face if x0 > camX)
    if (x1 < camX) {
      fillQuad(fBR, bBR, bTR, fTR, sideCol, 'rgba(255,255,255,0.16)');
    } else if (x0 > camX) {
      fillQuad(bBL, fBL, fTL, bTL, sideCol, 'rgba(255,255,255,0.16)');
    }

    // Top face (visible whenever h < CAM_HEIGHT)
    if (h < CAM_HEIGHT) {
      fillQuad(bTL, bTR, fTR, fTL, topCol, 'rgba(255,255,255,0.25)');
    }

    // Front face with vertical gradient shading
    const grad = ctx.createLinearGradient(0, fTL.sy, 0, fBL.sy);
    grad.addColorStop(0, frontCol);
    grad.addColorStop(1, sideCol);
    fillQuad(fBL, fBR, fTR, fTL, grad, 'rgba(255,255,255,0.28)');

    // Mover directional hazard stripe on front face
    if (isMover && fBR.sx - fBL.sx > 14) {
      const midY = (fTL.sy + fBL.sy) * 0.5;
      const barH = Math.max(2, (fBL.sy - fTL.sy) * 0.16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillRect(fBL.sx + 4, midY - barH * 0.5, Math.max(4, fBR.sx - fBL.sx - 8), barH);
    }
  }

  function drawBoostPad3D(cx, z0, depth, camX, focalBoost, accent) {
    const z1 = z0 + depth;
    const hw = LANE_W * 0.36;
    const p0 = project3D(cx - hw, 0.5, z0, camX, focalBoost);
    const p1 = project3D(cx + hw, 0.5, z0, camX, focalBoost);
    const p2 = project3D(cx + hw, 0.5, z1, camX, focalBoost);
    const p3 = project3D(cx - hw, 0.5, z1, camX, focalBoost);
    fillQuad(p0, p1, p2, p3, 'rgba(14, 165, 233, 0.22)', accent);

    // Three animated glowing 3D perspective chevrons on the pad
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = Math.max(1.2, 2.8 * p0.scale);
    for (let k = 0; k < 3; k++) {
      const f = ((k / 3) + time * 2.2) % 1;
      const cz = z0 + depth * f;
      const tipZ = Math.min(z1, cz + depth * 0.18);
      const l = project3D(cx - hw * 0.68, 1, cz, camX, focalBoost);
      const m = project3D(cx, 1, tipZ, camX, focalBoost);
      const r = project3D(cx + hw * 0.68, 1, cz, camX, focalBoost);
      ctx.beginPath();
      ctx.moveTo(l.sx, l.sy);
      ctx.lineTo(m.sx, m.sy);
      ctx.lineTo(r.sx, r.sy);
      ctx.stroke();
    }
  }

  // Draws the 3D polyhedral interceptor craft with bank-shaded wings, 3D canopy & twin thrusters
  function drawInterceptor3D(px, bank, camX, focalBoost, zPal) {
    const cosB = Math.cos(bank);
    const sinB = Math.sin(bank);
    const boostActive = dashTimer > 0 || boostPadTimer > 0;
    const hoverY = 14 + Math.sin(time * 7.5) * 2.2 + (boostActive ? 4 : 0);

    // Transform local craft vertex (lx, ly, lz) -> projected 3D world point
    const V = (lx, ly, lz) => {
      const rx = lx * cosB - ly * sinB;
      const ry = lx * sinB + ly * cosB;
      return project3D(px + rx, hoverY + ry, PLAYER_Z + lz, camX, focalBoost);
    };

    // Hover shadow on road surface (wy = 0)
    const sNose = project3D(px, 0.3, PLAYER_Z + 52, camX, focalBoost);
    const sL = project3D(px - 34 * cosB, 0.3, PLAYER_Z - 18, camX, focalBoost);
    const sTail = project3D(px, 0.3, PLAYER_Z - 8, camX, focalBoost);
    const sR = project3D(px + 34 * cosB, 0.3, PLAYER_Z - 18, camX, focalBoost);
    fillQuad(sNose, sR, sTail, sL, 'rgba(0, 0, 0, 0.48)');

    // Key 3D hull vertices
    const nose = V(0, 1, 56);
    const spineTop = V(0, 13, -4);
    const canopyFront = V(0, 6, 30);
    const canopyL = V(-9, 5, 6);
    const canopyR = V(9, 5, 6);
    const wingRootL = V(-10, 3, 18);
    const wingRootR = V(10, 3, 18);
    const wingTipL = V(-38, -2, -20);
    const wingTipR = V(38, -2, -20);
    const wingRearL = V(-14, 1, -18);
    const wingRearR = V(14, 1, -18);
    const rearTopL = V(-9, 9, -20);
    const rearTopR = V(9, 9, -20);
    const rearBotL = V(-11, -3, -20);
    const rearBotR = V(11, -3, -20);

    // Dynamic wing shading driven by banking angle relative to overhead zenith sun
    // Banking right (bank > 0) tilts left wing up into light, right wing down into shadow
    const leftLight = Math.max(0.35, Math.min(1.15, 0.78 + bank * 0.65));
    const rightLight = Math.max(0.35, Math.min(1.15, 0.78 - bank * 0.65));
    const baseHull = boostActive ? [167, 139, 250] : [94, 234, 212];
    const shade = (f) =>
      `rgb(${Math.min(255, Math.round(baseHull[0] * f))},${Math.min(255, Math.round(baseHull[1] * f))},${Math.min(255, Math.round(baseHull[2] * f))})`;

    // Draw far wing first based on bank sign so overlap order is 100% correct
    const drawLeftWing = () => {
      fillQuad(nose, wingRootL, wingTipL, wingRearL, shade(leftLight), 'rgba(255,255,255,0.28)');
      fillQuad(nose, canopyL, rearTopL, wingRootL, shade(leftLight * 1.08));
    };
    const drawRightWing = () => {
      fillQuad(nose, wingRearR, wingTipR, wingRootR, shade(rightLight), 'rgba(255,255,255,0.28)');
      fillQuad(nose, wingRootR, rearTopR, canopyR, shade(rightLight * 1.08));
    };

    if (bank >= 0) {
      drawRightWing();
      drawLeftWing();
    } else {
      drawLeftWing();
      drawRightWing();
    }

    // 3D Faceted Cockpit Canopy
    ctx.beginPath();
    ctx.moveTo(canopyFront.sx, canopyFront.sy);
    ctx.lineTo(canopyR.sx, canopyR.sy);
    ctx.lineTo(spineTop.sx, spineTop.sy);
    ctx.lineTo(canopyL.sx, canopyL.sy);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = zPal.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rear fuselage bulkhead facing camera
    fillQuad(rearBotL, rearBotR, rearTopR, rearTopL, '#1e293b', 'rgba(255,255,255,0.2)');

    // Twin Thruster Glows + Afterburner Cones
    for (const side of [-1, 1]) {
      const nozzle = V(side * 6.5, 2.5, -21);
      const flameTip = V(side * 6.5, 2, boostActive ? -58 : -36);
      const rCore = boostActive ? 6.8 : 4.8;

      // Exhaust plume cone
      ctx.strokeStyle = boostActive ? 'rgba(56, 189, 248, 0.85)' : 'rgba(94, 234, 212, 0.65)';
      ctx.lineWidth = rCore * 1.35;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(nozzle.sx, nozzle.sy);
      ctx.lineTo(flameTip.sx, flameTip.sy);
      ctx.stroke();
      ctx.lineCap = 'butt';

      // Hot thruster core
      const glow = ctx.createRadialGradient(nozzle.sx, nozzle.sy, 1, nozzle.sx, nozzle.sy, rCore * 2.1);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.45, boostActive ? '#38bdf8' : zPal.accent);
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(nozzle.sx, nozzle.sy, rCore * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // White ring while obstacles can be rammed
    if (dashTimer > 0 || boostPadTimer > 0.95) {
      const c = V(0, 4, 6);
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.ellipse(c.sx, c.sy, portrait ? 52 : 66, portrait ? 30 : 34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Energy Shield Bubble
    if (hasShield) {
      const center = V(0, 4, 6);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(center.sx, center.sy, 46, 26, bank * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function draw(alpha) {
    const zPal = ZONES[(zone - 1) % ZONES.length];
    const interpX = prevPlayerX + (playerX - prevPlayerX) * alpha;
    const interpBank = prevBankAngle + (bankAngle - prevBankAngle) * alpha;
    const camX = interpX * CAM_FOLLOW; // Lateral 3D camera follow
    const boostActive = dashTimer > 0 || boostPadTimer > 0;
    const focalBoost = boostActive ? -26 : 0; // Subtle wide-FOV speed kick during boost

    ctx.save();
    if (shake > 0 && !paused) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Subtle 3D world horizon roll when banking across lanes
    ctx.translate(W * 0.5, HORIZON_Y);
    ctx.rotate(-interpBank * 0.048);
    ctx.translate(-W * 0.5, -HORIZON_Y);

    // Sky Backdrop (oversized slightly to cover camera roll corners)
    const sky = ctx.createLinearGradient(0, -30, 0, HORIZON_Y + 4);
    sky.addColorStop(0, zPal.skyTop);
    sky.addColorStop(1, zPal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(-40, -40, W + 80, HORIZON_Y + 44);

    // Stars (parallax shift opposite camX)
    ctx.fillStyle = '#f8fafc';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      const sx = ((s.x - camX * 0.08) % W + W) % W;
      ctx.fillRect(sx, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // Horizon Synth Sun with scanline slices
    const sunX = W * 0.5 - camX * 0.12;
    const sunGrad = ctx.createLinearGradient(0, HORIZON_Y - 62, 0, HORIZON_Y);
    sunGrad.addColorStop(0, zPal.sunTop);
    sunGrad.addColorStop(1, zPal.sunBot);
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, HORIZON_Y + 2, 54, Math.PI, 0);
    ctx.fill();

    // Horizon mountain silhouettes
    ctx.fillStyle = '#070b13';
    ctx.beginPath();
    ctx.moveTo(-40, HORIZON_Y + 2);
    const mShift = -camX * 0.16;
    const peaks = [
      [-30, 0], [65, -24], [145, -9], [235, -34], [310, -10],
      [430, -12], [515, -36], [600, -14], [690, -28], [785, 0],
    ];
    for (const [px, py] of peaks) ctx.lineTo(px * (W / 740) + mShift, HORIZON_Y + 2 + py);
    ctx.lineTo(W + 40, HORIZON_Y + 2);
    ctx.closePath();
    ctx.fill();

    // Ground Abyss Plane
    ctx.fillStyle = '#060911';
    ctx.fillRect(-40, HORIZON_Y, W + 80, H - HORIZON_Y + 50);

    // 3D Shoulder Apron & Main Road Deck
    const farSL = project3D(-ROAD_HALF_W - 22, 0, SPAWN_Z, camX, focalBoost);
    const farSR = project3D(ROAD_HALF_W + 22, 0, SPAWN_Z, camX, focalBoost);
    const nearSL = project3D(-ROAD_HALF_W - 22, 0, 80, camX, focalBoost);
    const nearSR = project3D(ROAD_HALF_W + 22, 0, 80, camX, focalBoost);
    fillQuad(farSL, farSR, nearSR, nearSL, zPal.shoulder);

    const farL = project3D(-ROAD_HALF_W, 0, SPAWN_Z, camX, focalBoost);
    const farR = project3D(ROAD_HALF_W, 0, SPAWN_Z, camX, focalBoost);
    const nearL = project3D(-ROAD_HALF_W, 0, 80, camX, focalBoost);
    const nearR = project3D(ROAD_HALF_W, 0, 80, camX, focalBoost);
    fillQuad(farL, farR, nearR, nearL, zPal.road);

    // Perspective Z-grid strips
    const zOff = (prevScrollZ + ((scrollZ - prevScrollZ + 180) % 180) * alpha) % 180;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
    ctx.lineWidth = 1.3;
    for (let z = 110 + (180 - zOff); z < SPAWN_Z; z += 180) {
      const l = project3D(-ROAD_HALF_W, 0, z, camX, focalBoost);
      const r = project3D(ROAD_HALF_W, 0, z, camX, focalBoost);
      ctx.beginPath();
      ctx.moveTo(l.sx, l.sy);
      ctx.lineTo(r.sx, r.sy);
      ctx.stroke();
    }

    // Neon Guardrails & Lane Dividers
    ctx.strokeStyle = zPal.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(farL.sx, farL.sy);
    ctx.lineTo(nearL.sx, nearL.sy);
    ctx.moveTo(farR.sx, farR.sy);
    ctx.lineTo(nearR.sx, nearR.sy);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.6;
    for (const divX of [-LANE_W * 0.5, LANE_W * 0.5]) {
      const f = project3D(divX, 0, SPAWN_Z, camX, focalBoost);
      const n = project3D(divX, 0, 80, camX, focalBoost);
      ctx.beginPath();
      ctx.moveTo(f.sx, f.sy);
      ctx.lineTo(n.sx, n.sy);
      ctx.stroke();
    }

    // Roadside 3D Neon Pylons for sensation of speed
    for (const py of pylons) {
      const pz = py.prevZ + (py.z - py.prevZ) * alpha;
      if (pz < 85 || pz > SPAWN_Z) continue;
      for (const side of [-1, 1]) {
        const wx = side * (ROAD_HALF_W + 46);
        const base = project3D(wx, 0, pz, camX, focalBoost);
        const top = project3D(wx, 92, pz, camX, focalBoost);
        ctx.strokeStyle = zPal.accent;
        ctx.globalAlpha = Math.max(0.08, Math.min(0.65, 1 - pz / SPAWN_Z));
        ctx.lineWidth = Math.max(1, 3.6 * base.scale);
        ctx.beginPath();
        ctx.moveTo(base.sx, base.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Painter's Algorithm: sort 3D items + player craft far-to-near
    const renderQueue = items
      .map((it) => ({
        it,
        iz: it.prevZ + (it.z - it.prevZ) * alpha,
        ilane: it.prevLane + (it.lane - it.prevLane) * alpha,
      }))
      .filter((e) => e.iz + e.it.depth > 55 && e.iz <= SPAWN_Z)
      .sort((a, b) => b.iz - a.iz);

    let playerDrawn = false;
    for (const entry of renderQueue) {
      if (!playerDrawn && entry.iz < PLAYER_Z) {
        drawInterceptor3D(interpX, interpBank, camX, focalBoost, zPal);
        playerDrawn = true;
      }
      const { it, iz, ilane } = entry;
      const wx = ilane * LANE_W;
      if (it.kind === 'boost') {
        drawBoostPad3D(wx, iz, it.depth, camX, focalBoost, zPal.accent);
      } else if (it.kind === 'orb' || it.kind === 'shield') {
        const p = project3D(wx, 24 + Math.sin(time * 6 + iz * 0.01) * 4, iz, camX, focalBoost);
        const sh = project3D(wx, 0, iz, camX, focalBoost);
        const r = Math.max(3.5, 14.5 * p.scale);
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(sh.sx, sh.sy, r * 0.95, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        draw3DSphere(ctx, p.sx, p.sy, r, it.kind === 'shield' ? '#38bdf8' : '#fbbf24', 0);
        if (it.kind === 'shield') {
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = Math.max(1, 1.8 * p.scale);
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r * 1.38, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const isMover = it.kind === 'mover';
        draw3DPrism(
          wx,
          it.h,
          iz,
          it.depth,
          isMover ? 45 : 50,
          camX,
          focalBoost,
          isMover ? zPal.moverFront : zPal.obsFront,
          isMover ? zPal.moverTop : zPal.obsTop,
          isMover ? zPal.moverSide : zPal.obsSide,
          isMover
        );
      }
    }

    if (!playerDrawn) {
      drawInterceptor3D(interpX, interpBank, camX, focalBoost, zPal);
    }

    ctx.restore(); // Reset camera roll for crisp screen-aligned particles & HUD

    // Screen-space impact/pickup particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4.2, 4.2);
    }
    ctx.globalAlpha = 1;

    // HUD
    const size = portrait ? 15 : touch ? 17 : 13;
    const row = portrait ? 28 : 26;
    ctx.fillStyle = '#f1f5f9';
    ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`ZONE ${zone} · ${zPal.name.toUpperCase()} · ×${combo}`, 16, row);

    const ready = 1 - Math.min(1, dashCooldown / DASH_COOLDOWN);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(16, row + 10, 118, 6, 3);
    ctx.fill();
    ctx.fillStyle = boostPadTimer > 0 ? '#38bdf8' : ready >= 1 ? zPal.accent : '#a78bfa';
    ctx.beginPath();
    ctx.roundRect(16, row + 10, Math.max(4, 118 * ready), 6, 3);
    ctx.fill();

    ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
    ctx.textAlign = 'right';
    const kmh = Math.round(baseSpeed * (boostActive ? 1.42 : 1) * 0.28);
    ctx.fillText(`${kmh} km/h`, W - 16, row);
    if (hasShield) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('SCHILD AKTIV', W - 16, row + 20);
    }
    ctx.textAlign = 'left';

    if (banner > 0 && !gameOver) {
      ctx.globalAlpha = Math.min(1, banner * 2);
      ctx.fillStyle = zPal.accent;
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Zone ${zone} · ${zPal.name}`, W / 2, portrait ? 86 : 70);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    if (!started && !gameOver) {
      const best = typeof getBest === 'function' ? getBest() : 0;
      drawOverlayCard(ctx, W, H, {
        title: 'Neon Drift',
        subtitle: best > 0 ? `Rekord: ${best}` : 'Weiche den Blöcken aus',
        hint: portrait || touch ? 'Tippen zum Start · Wischen = Spur' : '← → Spur · Leertaste Dash (rammt Blöcke)',
        accent: zPal.accent,
      });
    } else if (gameOver) {
      const finalScore = Math.floor(score);
      drawOverlayCard(ctx, W, H, {
        title: finalScore > bestAtStart && bestAtStart > 0 ? 'Neuer Rekord' : 'Crash',
        subtitle: `${finalScore} Punkte · Zone ${zone} · Rekord ${Math.max(finalScore, bestAtStart)}`,
        hint: deadTime >= NDRIFT.RESTART_LOCK ? (touch ? 'Tippen für Neustart' : 'Leertaste oder Klick für Neustart') : ' ',
        accent: zPal.accent,
      });
    }

    for (const b of buttons) drawButton(b);
  }

  function drawButton(b) {
    const dash = b.id === 'dash';
    const active = dash ? dashTimer > 0 : pressed[b.id] > 0;
    drawKey(ctx, b, dash ? 'DASH' : b.id === 'left' ? '◀' : '▶', { active, size: dash ? 15 : 20 });
    if (dash) {
      // recharge bar along the bottom edge of the key
      const ready = 1 - Math.min(1, dashCooldown / DASH_COOLDOWN);
      ctx.fillStyle = ready >= 1 ? '#56c2f0' : '#4b5266';
      ctx.fillRect(b.x + 14, b.y + b.h - 8, (b.w - 28) * ready, 3);
    }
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
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') {
      e.preventDefault();
      if (!e.repeat) shiftLane(-1);
    } else if (k === 'arrowright' || k === 'd') {
      e.preventDefault();
      if (!e.repeat) shiftLane(1);
    } else if (k === ' ' || k === 'arrowup' || k === 'w') {
      e.preventDefault();
      if (e.repeat) return;
      if (gameOver) tryRestart();
      else triggerDash();
    } else if (gameOver && k === 'enter' && !e.repeat && !e.target.closest?.('button')) {
      e.preventDefault();
      tryRestart();
    }
  };

  // Buttons react at once; the road reacts to a swipe (lane / dash) or, on release, to a tap
  function onPointerDown(e) {
    e.preventDefault();
    if (paused) return;
    if (gameOver) {
      tryRestart();
      return;
    }
    const pt = pointerToCanvas(e, canvas, W, H);
    const b = buttons.find((o) => pt.x >= o.x - 4 && pt.x <= o.x + o.w + 4 && pt.y >= o.y - 6 && pt.y <= o.y + o.h + 14);
    if (b) {
      if (b.id === 'dash') triggerDash();
      else shiftLane(b.id === 'left' ? -1 : 1);
      return;
    }
    if (!started) {
      ensureStarted();
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, rx: pt.x / W, swiped: false });
  }

  const onPointerMove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p || paused) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) > (p.swiped ? 70 : 28) && Math.abs(dx) > Math.abs(dy)) {
      shiftLane(dx < 0 ? -1 : 1);
      p.swiped = true;
      p.x = e.clientX;
      p.y = e.clientY;
    } else if (!p.swiped && dy < -40 && -dy > Math.abs(dx)) {
      triggerDash();
      p.swiped = true;
      p.x = e.clientX;
      p.y = e.clientY;
    }
  };

  const onPointerUp = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (p.swiped || paused || e.type === 'pointercancel') return;
    if (p.rx < 0.36) shiftLane(-1);
    else if (p.rx > 0.64) shiftLane(1);
    else triggerDash();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) pointers.clear();
      else lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
