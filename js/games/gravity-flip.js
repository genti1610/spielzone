// Gravity Flip — 120Hz 2.5D extruded perspective corridor with coyote/buffer polarity switch & mid-air polarity rings
import { createHiDPICanvas, drawBevelBlock, draw3DSphere, drawOverlayCard, isPortrait, isTouch, drawKey } from './engine.js';

// Pure rules (also used by the headless beatability check)
export const GFLIP = {
  FIXED_DT: 1 / 120,
  FLOOR_H: 38,
  SIZE: 28,
  GRAVITY: 2720,
  LAUNCH_VY: 268,
  MAX_VY: 950,
  COYOTE_TIME: 0.09,
  BUFFER_TIME: 0.12,
  START_SPEED: 298,
  MAX_SPEED: 635,
  HITBOX_INSET: 4,
  WALL_W: 28,
  GATE_W: 14,
  RESTART_LOCK: 0.65,
};

export function gflipGeom(worldH, playerX) {
  const minY = GFLIP.FLOOR_H;
  const maxY = worldH - GFLIP.FLOOR_H - GFLIP.SIZE;
  return { H: worldH, PX: playerX, MIN_Y: minY, MAX_Y: maxY, TRAVEL: maxY - minY };
}

/** Time a flip needs to travel from one rail to the other. */
export function gflipCrossTime(geom) {
  let y = 0;
  let vy = GFLIP.LAUNCH_VY;
  let t = 0;
  while (y < geom.TRAVEL) {
    vy = Math.min(GFLIP.MAX_VY, vy + GFLIP.GRAVITY * GFLIP.FIXED_DT);
    y += vy * GFLIP.FIXED_DT;
    t += GFLIP.FIXED_DT;
  }
  return t;
}

export function gflipSpeedAfter(speed, dt) {
  return Math.min(GFLIP.MAX_SPEED, speed + dt * (8.5 + speed * 0.0085));
}

function launch(p, midAir) {
  p.gravDir *= -1;
  p.vy = p.gravDir * (midAir ? GFLIP.LAUNCH_VY * 1.15 : GFLIP.LAUNCH_VY);
  p.grounded = false;
  p.coyote = 0;
  p.buffer = 0;
}

/** One physics step of the player core. Returns 'flip', 'airflip', 'land' or null. */
export function gflipStepPlayer(p, geom, dt) {
  let event = null;
  if (p.grounded) p.coyote = GFLIP.COYOTE_TIME;
  else p.coyote = Math.max(0, p.coyote - dt);

  if (p.buffer > 0) {
    p.buffer = Math.max(0, p.buffer - dt);
    if (p.coyote > 0) {
      launch(p, false);
      event = 'flip';
    } else if (p.air > 0) {
      p.air -= 1;
      launch(p, true);
      event = 'airflip';
    }
  }

  p.vy = Math.max(-GFLIP.MAX_VY, Math.min(GFLIP.MAX_VY, p.vy + p.gravDir * GFLIP.GRAVITY * dt));
  p.y += p.vy * dt;

  const wasGrounded = p.grounded;
  if (p.y >= geom.MAX_Y) {
    p.y = geom.MAX_Y;
    p.vy = 0;
    p.grounded = p.gravDir === 1;
  } else if (p.y <= geom.MIN_Y) {
    p.y = geom.MIN_Y;
    p.vy = 0;
    p.grounded = p.gravDir === -1;
  } else {
    p.grounded = false;
  }
  if (p.grounded && !wasGrounded) {
    p.air = 0; // the backup charge only lasts until the next landing
    event = 'land';
  }
  return event;
}

export function gflipHitsWall(y, w, geom) {
  const l = geom.PX + GFLIP.HITBOX_INSET;
  const r = geom.PX + GFLIP.SIZE - GFLIP.HITBOX_INSET;
  return r > w.x && l < w.x + w.w && y + GFLIP.SIZE - GFLIP.HITBOX_INSET > w.y && y + GFLIP.HITBOX_INSET < w.y + w.h;
}

export function gflipTouchesRing(y, ring, geom) {
  return Math.hypot(ring.x - (geom.PX + GFLIP.SIZE / 2), ring.y - (y + GFLIP.SIZE / 2)) <= ring.r + GFLIP.SIZE * 0.55;
}

/** Ring contact: flips in mid-air and leaves one backup flip. */
export function gflipUseRing(p) {
  if (p.grounded) {
    p.air = Math.min(2, p.air + 1);
    return false;
  }
  launch(p, true);
  p.air = 1;
  return true;
}

/** Builds the next obstacle pattern starting at world x. `speed` is in world px/s. */
export function gflipMakePattern({ geom, speed, zone, count, lastSide, x, rand = Math.random }) {
  const { FLOOR_H, WALL_W: wallW } = GFLIP;
  const { H, TRAVEL } = geom;
  const cross = gflipCrossTime(geom);
  const diff = Math.min(1, (zone - 1) / 7);
  const walls = [];
  const coins = [];
  const rings = [];
  const wall = (wx, y, h, side) => walls.push({ x: wx, prevX: wx, y, w: wallW, h, side });
  const coin = (cx, cy) => coins.push({ x: cx, prevX: cx, y: cy, r: 8.5 });
  const ring = (rx, ry, r) => rings.push({ x: rx, prevX: rx, y: ry, r, phase: rand() * Math.PI * 2 });

  // Staggered S-curve chicane with a mid-air polarity ring
  if (count >= 3 && (count % 4 === 0 || (zone >= 2 && rand() < 0.34))) {
    const entrySide = lastSide === 'top' ? 'bottom' : 'top';
    const oppSide = entrySide === 'bottom' ? 'top' : 'bottom';
    const h1 = Math.round(TRAVEL * 0.46);
    wall(x, entrySide === 'top' ? FLOOR_H : H - FLOOR_H - h1, h1, entrySide);

    const ringX = x + wallW + Math.max(86, Math.round(speed * 0.23));
    const ringY = entrySide === 'bottom' ? H * 0.44 : H * 0.56;
    ring(ringX, ringY, 17);

    const secondX = ringX + Math.max(138, Math.round(speed * 0.38));
    const h2 = Math.round(TRAVEL * 0.48);
    wall(secondX, oppSide === 'top' ? FLOOR_H : H - FLOOR_H - h2, h2, oppSide);

    const swoopY = entrySide === 'bottom' ? H - FLOOR_H - 36 : FLOOR_H + 36;
    coin(secondX - 24, (ringY + swoopY) * 0.5);
    coin(secondX + wallW * 0.5, swoopY);

    const margin = Math.max(0.16, 0.34 - diff * 0.16);
    const nextX = secondX + wallW + speed * (cross + margin) + (1 - diff * 0.4) * (40 + rand() * 95);
    return { walls, coins, rings, nextX, lastSide: entrySide };
  }

  let side = lastSide;
  let lead = 0;
  if (zone >= 2 && rand() < Math.min(0.42, 0.16 + zone * 0.06)) {
    // Two thin stubs, one on each rail: flip and be airborne while passing between them
    const spread = Math.min(30, 8 + zone * 3);
    const topH = 44 + Math.floor(rand() * spread);
    const botH = 44 + Math.floor(rand() * spread);
    const gateW = GFLIP.GATE_W;
    lead = speed * 0.12;
    wall(x + lead, FLOOR_H, topH, 'top');
    wall(x + lead, H - FLOOR_H - botH, botH, 'bottom');
    walls[0].w = gateW;
    walls[1].w = gateW;
    const centerY = (FLOOR_H + topH + (H - FLOOR_H - botH)) / 2;
    if (rand() < 0.55) ring(x + lead + gateW * 0.5, centerY, 16);
    else coin(x + lead + gateW * 0.5, centerY);
  } else {
    side = rand() < 0.72 ? (lastSide === 'top' ? 'bottom' : 'top') : lastSide;
    const minH = Math.round(TRAVEL * 0.31);
    const maxH = Math.round(TRAVEL * 0.56);
    const h = minH + Math.floor(rand() * (maxH - minH + 1));
    wall(x, side === 'top' ? FLOOR_H : H - FLOOR_H - h, h, side);
    if (rand() < 0.8) coin(x + wallW * 0.5, side === 'top' ? H - FLOOR_H - 34 : FLOOR_H + 34);
  }

  const margin = Math.max(0.15, 0.34 - diff * 0.17);
  const nextX = x + lead + wallW + speed * (cross + margin) + (1 - diff * 0.45) * (38 + rand() * 120);
  return { walls, coins, rings, nextX, lastSide: side };
}

export function mountGravityFlip(container, { onScore, getBest, sound }) {
  const { FIXED_DT, FLOOR_H, BUFFER_TIME, START_SPEED, MAX_SPEED } = GFLIP;
  const DECK_DEPTH = 10; // 3D visible inner ceiling/floor perspective deck strip
  const EXTRUDE_X = 12;  // 3D extruded barrier side face width
  const PLAYER_SIZE = GFLIP.SIZE;
  const touch = isTouch();

  // Layout (decided on mount and on every restart)
  let canvas = null;
  let ctx = null;
  let CW = 0; // canvas logical size
  let CH = 0;
  let portrait = false;
  let zoom = 1;
  let originY = 0;
  let W = 740; // visible corridor width in world units
  let H = 400; // corridor height in world units
  let PLAYER_X = 136;
  let speedScale = 1;
  let geom = gflipGeom(H, PLAYER_X);
  let pad = null;
  let padHeld = 0;

  const ZONES = [
    { name: 'Cryo', accent: '#5eead4', bgTop: '#0b1019', bgBot: '#101827', wall: '#f43f5e', wallSide: '#9f1239', wallCap: '#fda4af' },
    { name: 'Solar', accent: '#fbbf24', bgTop: '#16120b', bgBot: '#211910', wall: '#fb7185', wallSide: '#9f1239', wallCap: '#fecdd3' },
    { name: 'Flux', accent: '#a78bfa', bgTop: '#110c1c', bgBot: '#1c1330', wall: '#fb923c', wallSide: '#9a3412', wallCap: '#fed7aa' },
    { name: 'Apex', accent: '#38bdf8', bgTop: '#09131d', bgBot: '#0f2133', wall: '#ef4444', wallSide: '#991b1b', wallCap: '#fca5a5' },
  ];

  // y, vy, gravDir (1 = floor, -1 = ceiling), grounded, coyote/buffer timers, backup air flips
  const player = { y: 0, vy: 0, gravDir: 1, grounded: true, coyote: 0, buffer: 0, air: 0 };
  let prevY = 0;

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
  let deadTime = 0;
  let banner = 0;
  let bestAtStart = 0;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  function setupLayout() {
    const tall = isPortrait(container);
    const cw = tall ? 400 : 740;
    const ch = tall
      ? Math.round(Math.min(780, Math.max(580, (400 * container.clientHeight) / Math.max(1, container.clientWidth))))
      : 400;
    if (canvas && cw === CW && ch === CH) return;
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    }
    portrait = tall;
    CW = cw;
    CH = ch;
    H = tall ? 500 : 400;
    zoom = tall ? Math.min(400 / 480, (CH - 190) / H) : 1;
    W = CW / zoom;
    PLAYER_X = tall ? 52 : 136;
    // Slower corridor on the narrow view keeps the same time to react to what appears on screen
    speedScale = tall ? 0.72 : 1;
    geom = gflipGeom(H, PLAYER_X);
    if (tall) {
      const spare = CH - 56 - H * zoom;
      const padH = Math.min(230, spare - 34);
      originY = 56 + Math.max(0, (spare - padH - 34) / 2);
      const padY = originY + H * zoom + 18;
      pad = { x: 14, y: padY, w: CW - 28, h: padH };
    } else {
      originY = 0;
      pad = null;
    }
    ({ canvas, ctx } = createHiDPICanvas(container, CW, CH));
    canvas.addEventListener('pointerdown', onPointerDown);
  }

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
    if (paused) return;
    if (gameOver) {
      if (deadTime >= GFLIP.RESTART_LOCK) {
        sound.click();
        restart();
      }
      return;
    }
    started = true;
    player.buffer = BUFFER_TIME;
  }

  function flipFeedback(midAir) {
    squashX = 0.76;
    squashY = 1.28;
    if (midAir) {
      spawnRingWave(PLAYER_X + PLAYER_SIZE * 0.5, player.y + PLAYER_SIZE * 0.5, '#38bdf8');
      sound.powerup();
    } else {
      sound.jump();
    }
  }

  function scheduleNextWall() {
    patternCount += 1;
    const next = gflipMakePattern({
      geom,
      speed: speed * speedScale,
      zone,
      count: patternCount,
      lastSide,
      x: nextWallX,
    });
    walls.push(...next.walls);
    coins.push(...next.coins);
    polarityRings.push(...next.rings);
    lastSide = next.lastSide;
    nextWallX = next.nextX;
  }

  function restart() {
    setupLayout();
    Object.assign(player, { y: geom.MAX_Y, vy: 0, gravDir: 1, grounded: true, coyote: GFLIP.COYOTE_TIME, buffer: 0, air: 0 });
    prevY = geom.MAX_Y;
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
    panels = Array.from({ length: 8 }, (_, i) => ({ x: i * 118, w: 88 }));
    squashX = 1;
    squashY = 1;
    shake = 0;
    banner = 0;
    padHeld = 0;
    nextWallX = W + 220;
    started = false;
    gameOver = false;
    deadTime = 0;
    accumulator = 0;
    bestAtStart = typeof getBest === 'function' ? getBest() : 0;
    for (let i = 0; i < 4; i++) scheduleNextWall();
    onScore(0);
  }

  function addScore() {
    const nextScore = Math.floor(distance / 25) + bonus;
    if (nextScore !== score) {
      score = nextScore;
      onScore(score);
    }
  }

  function physicsStep(dt) {
    prevY = player.y;
    prevDistance = distance;
    for (const w of walls) w.prevX = w.x;
    for (const c of coins) c.prevX = c.x;
    for (const r of polarityRings) r.prevX = r.x;

    time += dt;
    squashX += (1 - squashX) * Math.min(1, dt * 17);
    squashY += (1 - squashY) * Math.min(1, dt * 17);
    shake = Math.max(0, shake - dt * 26);
    padHeld = Math.max(0, padHeld - dt);

    for (let i = ringBursts.length - 1; i >= 0; i--) {
      const rb = ringBursts[i];
      rb.life -= dt;
      rb.r = 10 + (rb.maxR - 10) * (1 - Math.max(0, rb.life / rb.maxLife));
      if (rb.life <= 0) ringBursts.splice(i, 1);
    }

    if (gameOver) deadTime += dt;
    if (!started || gameOver) return;

    speed = gflipSpeedAfter(speed, dt);
    distance += speed * dt;

    addScore();
    banner = Math.max(0, banner - dt);
    const nextZone = 1 + Math.floor(score / 180);
    if (nextZone > zone) {
      zone = nextZone;
      banner = 1.7;
      sound.powerup();
    }

    const event = gflipStepPlayer(player, geom, dt);
    if (event === 'flip' || event === 'airflip') flipFeedback(event === 'airflip');
    else if (event === 'land') {
      squashX = 1.24;
      squashY = 0.78;
      spawnLandingDust(player.gravDir === -1);
      sound.place();
    }

    const dx = speed * speedScale * dt;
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
    trail.push({ x: PLAYER_X, y: player.y, life: 0.14, maxLife: 0.14 });

    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i];
      if (gflipHitsWall(player.y, w, geom)) {
        gameOver = true;
        deadTime = 0;
        shake = 11;
        sound.gameover();
        return;
      }
      if (w.x + w.w < -50) walls.splice(i, 1);
    }

    const pCX = PLAYER_X + PLAYER_SIZE * 0.5;
    const pCY = player.y + PLAYER_SIZE * 0.5;

    // Mid-air polarity rings: flip on contact and grant one backup flip
    for (let i = polarityRings.length - 1; i >= 0; i--) {
      const r = polarityRings[i];
      if (gflipTouchesRing(player.y, r, geom)) {
        bonus += 20;
        addScore();
        spawnRingWave(r.x, r.y, '#38bdf8');
        if (gflipUseRing(player)) flipFeedback(true);
        else sound.powerup();
        polarityRings.splice(i, 1);
      } else if (r.x < -40) {
        polarityRings.splice(i, 1);
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (Math.hypot(c.x - pCX, c.y - pCY) <= c.r + PLAYER_SIZE * 0.54) {
        bonus += 15;
        addScore();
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
      ctx.fillRect(wx + w.w * 0.2, sy, w.w * 0.6, 3);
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
    const interpY = prevY + (player.y - prevY) * alpha;
    const { gravDir, grounded, air: airFlips } = player;
    const interpDist = prevDistance + (distance - prevDistance) * alpha;

    ctx.save();
    if (portrait) {
      ctx.fillStyle = '#0a0c11';
      ctx.fillRect(0, 0, CW, CH);
    }
    ctx.save();
    ctx.translate(0, originY);
    ctx.scale(zoom, zoom);
    if (portrait) {
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
    }
    if (shake > 0 && !paused) {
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
    const distToFloor = geom.MAX_Y - interpY;
    const distToCeil = interpY - geom.MIN_Y;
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

    ctx.restore(); // back to screen space
    drawHud(zPal);
    ctx.restore();
  }

  function drawHud(zPal) {
    const { gravDir, air: airFlips } = player;
    const size = portrait || touch ? 15 : 12.5;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`ZONE ${zone} · ${zPal.name.toUpperCase()}`, 16, portrait ? 28 : 23);
    if (airFlips > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`AIR-FLIP ×${airFlips}`, portrait ? 172 : 175, portrait ? 28 : 23);
    }
    // Progress to the next zone
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.fillText(`${Math.round(speed / 9)} m/s`, CW - 16, portrait ? 28 : 23);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(16, portrait ? 38 : 29, 110, 3);
    ctx.fillStyle = zPal.accent;
    ctx.fillRect(16, portrait ? 38 : 29, Math.max(3, 110 * Math.min(1, (score - (zone - 1) * 180) / 180)), 3);

    const centerY = originY + (H * zoom) / 2;
    if (banner > 0 && !gameOver) {
      ctx.globalAlpha = Math.min(1, banner * 2);
      ctx.fillStyle = zPal.accent;
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Zone ${zone} · ${zPal.name}`, CW / 2, originY + 74 * zoom + 16);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    const card = (opts) => {
      // centre the card on the corridor, not on the whole canvas
      const lift = Math.max(0, CH / 2 - centerY);
      ctx.save();
      ctx.fillStyle = 'rgba(10, 11, 14, 0.76)';
      if (lift > 0) ctx.fillRect(0, CH - lift, CW, lift);
      ctx.translate(0, -lift);
      drawOverlayCard(ctx, CW, CH, opts);
      ctx.restore();
    };

    if (!started && !gameOver) {
      const best = typeof getBest === 'function' ? getBest() : 0;
      card({
        title: 'Gravity Flip',
        subtitle: best > 0 ? `Rekord: ${best}` : 'Blaue Ringe = Flip in der Luft',
        hint: touch ? 'Tippen = Schwerkraft wechseln' : 'Leertaste oder Klick = Schwerkraft wechseln',
        accent: zPal.accent,
      });
    } else if (gameOver) {
      card({
        title: score > bestAtStart && bestAtStart > 0 ? 'Neuer Rekord' : 'Kollision',
        subtitle: `${score} Punkte · Zone ${zone} · Rekord ${Math.max(score, bestAtStart)}`,
        hint: deadTime >= GFLIP.RESTART_LOCK ? (touch ? 'Tippen für Neustart' : 'Leertaste oder Klick für Neustart') : ' ',
        accent: zPal.accent,
      });
    }

    if (pad) {
      const active = padHeld > 0;
      drawKey(ctx, pad, `${gravDir === 1 ? '▲' : '▼'}  FLIP`, { active, size: 16 });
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
    if (paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'w' || k === 's') {
      e.preventDefault();
      queueFlip();
    } else if (gameOver && k === 'enter' && !e.target.closest?.('button')) {
      e.preventDefault();
      queueFlip();
    }
  };

  // The whole canvas is the flip button
  function onPointerDown(e) {
    e.preventDefault();
    if (paused) return;
    padHeld = 0.12;
    queueFlip();
  }

  window.addEventListener('keydown', onKeyDown);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) player.buffer = 0;
      else lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
