// Wüstensprint — 120Hz fixed-timestep runner with 3D extruded shading, dynamic contact shadows & smooth day/dusk/night cycle
import { createHiDPICanvas, drawBevelBlock, drawOverlayCard, pointerToCanvas, isPortrait, isTouch, drawKey } from './engine.js';

// Pure rules (also used by the headless beatability check)
export const SPRINT = {
  FIXED_DT: 1 / 120,
  GROUND_Y: 262,
  GRAVITY: 2460,
  JUMP_VEL: -735,
  RELEASE_GRAV_MULT: 2.42, // continuous variable-jump cut, never abrupt
  FAST_DROP_ACCEL: 3650,
  COYOTE_TIME: 0.085,
  JUMP_BUFFER: 0.12,
  START_SPEED: 345,
  MAX_SPEED: 840,
  SPEED_TAU: 48, // seconds: exponential approach to MAX_SPEED
  BIRD_RUSH: 1.12, // birds fly towards the runner a bit faster than the ground scrolls
  RESTART_LOCK: 0.65,
};

/** Speed (base units) after t seconds of running. */
export function sprintSpeedAt(t) {
  return SPRINT.MAX_SPEED - (SPRINT.MAX_SPEED - SPRINT.START_SPEED) * Math.exp(-t / SPRINT.SPEED_TAU);
}

/** One physics step for the runner. Returns 'jump', 'land' or null. */
export function sprintStepPlayer(p, ducking, jumpHeld, dt) {
  let event = null;
  if (p.grounded) p.coyote = SPRINT.COYOTE_TIME;
  else p.coyote = Math.max(0, p.coyote - dt);

  if (p.buffer > 0) {
    p.buffer = Math.max(0, p.buffer - dt);
    if (p.coyote > 0) {
      p.vy = SPRINT.JUMP_VEL;
      p.grounded = false;
      p.coyote = 0;
      p.buffer = 0;
      event = 'jump';
    }
  }

  if (!p.grounded) {
    let g = SPRINT.GRAVITY;
    if (p.vy < 0 && !jumpHeld) {
      g *= SPRINT.RELEASE_GRAV_MULT;
      p.vy *= Math.pow(0.18, dt);
    }
    if (ducking) g += SPRINT.FAST_DROP_ACCEL;
    p.vy += g * dt;
    p.y += p.vy * dt;
    if (p.y >= SPRINT.GROUND_Y) {
      p.impact = p.vy;
      p.y = SPRINT.GROUND_Y;
      p.vy = 0;
      p.grounded = true;
      event = 'land';
    }
  }
  return event;
}

/** Hitbox of the runner standing at world x `heroX`. */
export function sprintBox(heroX, y, ducking, grounded) {
  const duck = ducking && grounded;
  const h = duck ? 28 : 48;
  const w = duck ? 48 : 34;
  return { x: heroX + 5, y: y - h + 5, w: w - 10, h: h - 7 };
}

export function sprintHits(box, o) {
  const insetX = o.type === 'rock' ? 5 : 4;
  const insetY = o.type === 'bird' ? 4 : 3;
  return (
    box.x + box.w > o.x + insetX &&
    box.x < o.x + o.w - insetX &&
    box.y + box.h > o.y + insetY &&
    box.y < o.y + o.h - insetY
  );
}

/** Random obstacle shape for the given score (no position yet). */
export function sprintMakeObstacle(score, rand = Math.random) {
  const G = SPRINT.GROUND_Y;
  const roll = rand();
  const birdChance = score >= 130 ? Math.min(0.38, 0.18 + score / 1900) : 0;
  const rockChance = score >= 50 ? 0.24 : 0;
  if (roll < birdChance) {
    const t = rand();
    // low: jump it · mid: duck under it (or jump) · high: keep running, do not jump
    const tier = t < 0.34 ? 'low' : t < 0.78 ? 'mid' : 'high';
    const y = tier === 'low' ? G - 38 : tier === 'mid' ? G - 52 : G - 114;
    return { type: 'bird', tier, y, w: 44, h: 22, flap: rand() * Math.PI * 2 };
  }
  if (roll < birdChance + rockChance) {
    const large = score > 160 && rand() < 0.5;
    const h = large ? 32 : 24;
    return { type: 'rock', y: G - h, w: large ? 42 : 30, h, large };
  }
  const count = score > 220 && rand() < 0.36 ? 3 : rand() < 0.5 ? 2 : 1;
  const big = rand() < 0.48;
  const h = big ? 52 : 38;
  const w = count === 3 ? 54 : count === 2 ? 38 : big ? 24 : 20;
  return { type: 'cactus', y: G - h, w, h, count, big };
}

/** Distance from one obstacle's leading edge to the next one (speedPx = world px/s). */
export function sprintGapAfter(o, speedPx, score, speedScale = 1, rand = Math.random) {
  const airTime = (2 * Math.abs(SPRINT.JUMP_VEL)) / SPRINT.GRAVITY;
  const diff = 1 - Math.exp(-score / 780);
  const reaction = 0.25 - diff * 0.09;
  const variance = (1 - diff * 0.52) * (75 + rand() * 175) * speedScale;
  return o.w + speedPx * (airTime * 0.74 + reaction) + variance;
}

export function mountWuestensprint(container, { onScore, getBest, sound }) {
  const { FIXED_DT, GROUND_Y, JUMP_BUFFER, START_SPEED, MAX_SPEED } = SPRINT;
  const touch = isTouch();

  // Layout (decided on mount and on every restart)
  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let portrait = false;
  let zoom = 1;
  let VW = 760; // visible world width
  let TOP = 0; // world y at the top edge of the canvas
  let groundScreen = 262;
  let HERO_X = 88;
  let speedScale = 1;
  let duckBtn = null;
  let jumpBtn = null;

  const PALETTES = [
    { // Night
      skyTop: [11, 16, 28],
      skyBot: [21, 31, 50],
      mesaLit: [29, 41, 64],
      mesaDark: [16, 23, 38],
      mesaFar: [18, 26, 44],
      groundTop: [24, 32, 48],
      groundBot: [11, 15, 23],
      horizonLine: [71, 85, 105],
      heroFront: [214, 222, 236],
      heroSide: [112, 125, 152],
      heroTop: [248, 250, 253],
      cactusFront: [244, 63, 94],
      cactusSide: [159, 18, 57],
      cactusTop: [253, 164, 175],
      rockFront: [148, 163, 184],
      rockSide: [71, 85, 105],
      rockTop: [203, 213, 225],
      birdFront: [251, 191, 36],
      birdSide: [180, 83, 9],
      birdTop: [253, 230, 138],
      orb: [226, 232, 240],
      starAlpha: 1,
    },
    { // Dusk / Sunset
      skyTop: [36, 18, 48],
      skyBot: [88, 36, 58],
      mesaLit: [92, 43, 62],
      mesaDark: [48, 21, 38],
      mesaFar: [58, 27, 48],
      groundTop: [54, 32, 46],
      groundBot: [22, 14, 22],
      horizonLine: [190, 120, 138],
      heroFront: [214, 222, 236],
      heroSide: [112, 125, 152],
      heroTop: [248, 250, 253],
      cactusFront: [251, 113, 133],
      cactusSide: [159, 18, 57],
      cactusTop: [254, 205, 211],
      rockFront: [196, 148, 160],
      rockSide: [108, 68, 84],
      rockTop: [232, 198, 206],
      birdFront: [94, 234, 212],
      birdSide: [15, 118, 110],
      birdTop: [204, 251, 241],
      orb: [253, 186, 116],
      starAlpha: 0.42,
    },
    { // Crisp Desert Day
      skyTop: [20, 56, 78],
      skyBot: [48, 108, 126],
      mesaLit: [84, 126, 138],
      mesaDark: [38, 68, 82],
      mesaFar: [44, 82, 98],
      groundTop: [46, 74, 86],
      groundBot: [18, 32, 40],
      horizonLine: [125, 178, 192],
      heroFront: [214, 222, 236],
      heroSide: [112, 125, 152],
      heroTop: [248, 250, 253],
      cactusFront: [52, 211, 153],
      cactusSide: [6, 120, 87],
      cactusTop: [167, 243, 208],
      rockFront: [203, 213, 225],
      rockSide: [100, 116, 139],
      rockTop: [241, 245, 249],
      birdFront: [244, 114, 182],
      birdSide: [157, 23, 77],
      birdTop: [251, 207, 232],
      orb: [254, 240, 138],
      starAlpha: 0.06,
    },
  ];

  function rgbStr(c, alpha = 1) {
    const r = Math.round(c[0]);
    const g = Math.round(c[1]);
    const b = Math.round(c[2]);
    return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
  }

  const STAGE_NAMES = ['Nacht', 'Abendrot', 'Wüstentag'];

  function lerp3(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
  }

  function samplePalette(cyclePos) {
    const idx = Math.floor(cyclePos) % PALETTES.length;
    const next = (idx + 1) % PALETTES.length;
    const rawT = cyclePos - Math.floor(cyclePos);
    // Smooth plateau at each biome, smooth cosine transition over last 35%
    const t = rawT < 0.65 ? 0 : 0.5 - 0.5 * Math.cos(((rawT - 0.65) / 0.35) * Math.PI);
    const A = PALETTES[idx];
    const B = PALETTES[next];
    return {
      skyTop: rgbStr(lerp3(A.skyTop, B.skyTop, t)),
      skyBot: rgbStr(lerp3(A.skyBot, B.skyBot, t)),
      mesaLit: rgbStr(lerp3(A.mesaLit, B.mesaLit, t)),
      mesaDark: rgbStr(lerp3(A.mesaDark, B.mesaDark, t)),
      mesaFar: rgbStr(lerp3(A.mesaFar, B.mesaFar, t)),
      groundTop: rgbStr(lerp3(A.groundTop, B.groundTop, t)),
      groundBot: rgbStr(lerp3(A.groundBot, B.groundBot, t)),
      horizonLine: rgbStr(lerp3(A.horizonLine, B.horizonLine, t)),
      heroFront: rgbStr(lerp3(A.heroFront, B.heroFront, t)),
      heroSide: rgbStr(lerp3(A.heroSide, B.heroSide, t)),
      heroTop: rgbStr(lerp3(A.heroTop, B.heroTop, t)),
      cactusFront: rgbStr(lerp3(A.cactusFront, B.cactusFront, t)),
      cactusSide: rgbStr(lerp3(A.cactusSide, B.cactusSide, t)),
      cactusTop: rgbStr(lerp3(A.cactusTop, B.cactusTop, t)),
      rockFront: rgbStr(lerp3(A.rockFront, B.rockFront, t)),
      rockSide: rgbStr(lerp3(A.rockSide, B.rockSide, t)),
      rockTop: rgbStr(lerp3(A.rockTop, B.rockTop, t)),
      birdFront: rgbStr(lerp3(A.birdFront, B.birdFront, t)),
      birdSide: rgbStr(lerp3(A.birdSide, B.birdSide, t)),
      birdTop: rgbStr(lerp3(A.birdTop, B.birdTop, t)),
      orb: rgbStr(lerp3(A.orb, B.orb, t)),
      starAlpha: A.starAlpha + (B.starAlpha - A.starAlpha) * t,
      nightMask: idx === 0 ? 1 - t : next === 0 ? t : 0,
    };
  }

  // Draws a 3D oblique-extruded box: top thickness strip + right depth side + beveled front face
  function drawExtrudedBox(x, y, w, h, frontCol, sideCol, topCol, dx = 5, dy = -3, radius = 2.5) {
    if (w <= 0 || h <= 0) return;
    // Top extruded quad
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(x + 1, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.lineTo(x + w + dx, y + dy);
    ctx.lineTo(x + w - 1, y);
    ctx.closePath();
    ctx.fill();

    // Right extruded side quad
    ctx.fillStyle = sideCol;
    ctx.beginPath();
    ctx.moveTo(x + w, y + 1);
    ctx.lineTo(x + w + dx, y + dy);
    ctx.lineTo(x + w + dx, y + h + dy);
    ctx.lineTo(x + w, y + h - 1);
    ctx.closePath();
    ctx.fill();

    // Beveled front face (no downward shadow so stacked body parts weld cleanly)
    drawBevelBlock(ctx, x, y, w, h, frontCol, Math.min(radius, w * 0.4, h * 0.4), 0);
  }

  function drawContactShadow(cx, groundY, baseRx, baseRy, heightAboveGround, maxHeight = 165) {
    const t = Math.max(0, 1 - heightAboveGround / maxHeight);
    if (t <= 0.02) return;
    const rx = Math.max(2, baseRx * (0.38 + 0.62 * t));
    const ry = Math.max(1.2, baseRy * (0.42 + 0.58 * t));
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.44 * t * t).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx + 3, groundY + 4, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const runner = { y: GROUND_Y, vy: 0, grounded: true, coyote: 0, buffer: 0, impact: 0 };
  let prevY = GROUND_Y;
  let ducking = false;
  let jumpHeld = false;
  let keyJump = false;
  let keyDuck = false;
  let duckTimer = 0; // short duck after a swipe
  const pointers = new Map();
  let clock = 0;
  let jumpedAt = -1;
  let legPhase = 0;
  let squashX = 1;
  let squashY = 1;

  let speed = START_SPEED;
  let runTime = 0;
  let distance = 0;
  let prevDistance = 0;
  let scrolled = 0;
  let prevScrolled = 0;
  let score = 0;
  let nextMilestone = 100;
  let stage = 0;
  let banner = 0;
  let bannerText = '';
  let bestAtStart = 0;

  let obstacles = [];
  let clouds = [];
  let farMesas = [];
  let nearMesas = [];
  let pebbles = [];
  let stars = [];
  let dust = [];
  let speedLines = [];
  let nextObsX = 0;

  let shake = 0;
  let started = false;
  let paused = false;
  let gameOver = false;
  let deadTime = 0;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  const contactX = () => HERO_X + 30;

  function setupLayout() {
    const tall = isPortrait(container);
    const w = tall ? 400 : 760;
    const h = tall
      ? Math.round(Math.min(780, Math.max(580, (400 * container.clientHeight) / Math.max(1, container.clientWidth))))
      : 320;
    if (canvas && w === W && h === H) return false;
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    }
    portrait = tall;
    W = w;
    H = h;
    zoom = tall ? 400 / 520 : 1;
    VW = W / zoom;
    groundScreen = tall ? Math.round(H * 0.62) : GROUND_Y;
    TOP = GROUND_Y - groundScreen / zoom;
    HERO_X = tall ? 34 : 88;
    // Slower ground on the narrow view keeps the same time to react to what appears on screen
    speedScale = tall ? 0.78 : 1;

    if (tall) {
      // thumb zone: anchored to the bottom edge
      const bh = Math.max(82, Math.min(160, H - groundScreen - 96));
      const top = H - bh - 16;
      duckBtn = { x: 14, y: top, w: 179, h: bh };
      jumpBtn = { x: 207, y: top, w: 179, h: bh };
    } else {
      duckBtn = touch ? { x: W - 162, y: 262, w: 148, h: 52 } : null;
      jumpBtn = null;
    }

    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointerdown', onPointerDown);
    initBackdrop();
    return true;
  }

  function initBackdrop() {
    const skyTop = TOP + (portrait ? 110 : 30);
    clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * (VW / 5) + Math.random() * 55,
      y: skyTop + Math.random() * (portrait ? 220 : 68),
      w: 56 + Math.random() * 44,
      h: 12 + Math.random() * 5,
      s: 0.1 + Math.random() * 0.09,
    }));
    farMesas = Array.from({ length: 6 }, (_, i) => ({
      x: i * 165 + Math.random() * 35,
      w: 115 + Math.random() * 75,
      h: (44 + Math.random() * 42) * (portrait ? 1.9 : 1),
      plateau: 0.36 + Math.random() * 0.24,
    }));
    nearMesas = Array.from({ length: 7 }, (_, i) => ({
      x: i * 140 + Math.random() * 25,
      w: 92 + Math.random() * 72,
      h: (26 + Math.random() * 36) * (portrait ? 1.5 : 1),
      plateau: 0.34 + Math.random() * 0.26,
      ridge: 0.42 + Math.random() * 0.18,
    }));
    pebbles = Array.from({ length: 22 }, (_, i) => ({
      x: i * 38 + Math.random() * 24,
      yOff: 7 + Math.random() * (portrait ? 80 : 38),
      w: 4 + Math.random() * 10,
      h: 2 + Math.random() * 3,
    }));
    stars = Array.from({ length: portrait ? 56 : 38 }, () => ({
      x: Math.random() * VW,
      y: TOP + 14 + Math.random() * (GROUND_Y - TOP - 110),
      r: 0.8 + Math.random() * 1.5,
      a: 0.28 + Math.random() * 0.65,
    }));
    speedLines = Array.from({ length: 14 }, () => ({
      x: Math.random() * VW,
      y: 36 + Math.random() * (GROUND_Y - 54),
      len: 28 + Math.random() * 54,
      spd: 1.25 + Math.random() * 0.55,
    }));
  }

  function spawnDust(count = 6, burstSpeed = 1) {
    for (let i = 0; i < count; i++) {
      const life = 0.24 + Math.random() * 0.16;
      dust.push({
        x: HERO_X + 8 + Math.random() * 18,
        y: GROUND_Y - 1,
        vx: -speed * speedScale * 0.34 - Math.random() * 65 * burstSpeed,
        vy: (-24 - Math.random() * 62) * burstSpeed,
        life,
        maxLife: life,
        size: 2.8 + Math.random() * 2.4,
      });
    }
  }

  // Obstacles live in "ground coordinates" (p). Birds are drawn further out and close in faster,
  // but reach the runner exactly at their ground position, so the spacing stays fair.
  function screenX(o, p) {
    return o.type === 'bird' ? contactX() + (p - contactX()) * SPRINT.BIRD_RUSH : p;
  }

  function scheduleObstacle() {
    const o = sprintMakeObstacle(score);
    o.p = nextObsX;
    o.x = screenX(o, o.p);
    o.prevX = o.x;
    obstacles.push(o);
    nextObsX += sprintGapAfter(o, speed * speedScale, score, speedScale);
  }

  function syncHeld() {
    let pJump = false;
    let pDuck = false;
    for (const ptr of pointers.values()) {
      if (ptr.role === 'jump') pJump = true;
      else pDuck = true;
    }
    jumpHeld = keyJump || pJump;
    ducking = keyDuck || pDuck || duckTimer > 0;
  }

  function releaseInput() {
    keyJump = false;
    keyDuck = false;
    duckTimer = 0;
    pointers.clear();
    syncHeld();
  }

  function restart() {
    setupLayout();
    Object.assign(runner, { y: GROUND_Y, vy: 0, grounded: true, coyote: SPRINT.COYOTE_TIME, buffer: 0, impact: 0 });
    prevY = GROUND_Y;
    releaseInput();
    legPhase = 0;
    squashX = 1;
    squashY = 1;
    speed = START_SPEED;
    runTime = 0;
    distance = 0;
    prevDistance = 0;
    scrolled = 0;
    prevScrolled = 0;
    score = 0;
    nextMilestone = 100;
    stage = 0;
    banner = 0;
    bestAtStart = typeof getBest === 'function' ? getBest() : 0;
    obstacles = [];
    dust = [];
    shake = 0;
    nextObsX = VW + 260;
    started = false;
    gameOver = false;
    deadTime = 0;
    accumulator = 0;
    for (let i = 0; i < 4; i++) scheduleObstacle();
    onScore(0);
  }

  function tryRestart() {
    if (gameOver && deadTime >= SPRINT.RESTART_LOCK) {
      sound.click();
      restart();
    }
  }

  function pressJump() {
    if (paused || gameOver) return;
    started = true;
    duckTimer = 0;
    runner.buffer = JUMP_BUFFER;
    syncHeld();
  }

  // A downward swipe starts as a touch (= jump). Take that jump back if it has only just begun.
  function cancelFreshJump() {
    runner.buffer = 0;
    if (jumpedAt >= 0 && clock - jumpedAt < 0.18 && !runner.grounded && runner.vy < 0) {
      Object.assign(runner, { y: GROUND_Y, vy: 0, grounded: true });
      prevY = GROUND_Y;
    }
  }

  function physicsStep(dt) {
    prevY = runner.y;
    prevDistance = distance;
    prevScrolled = scrolled;
    for (const o of obstacles) o.prevX = o.x;

    squashX += (1 - squashX) * Math.min(1, dt * 18);
    squashY += (1 - squashY) * Math.min(1, dt * 18);
    shake = Math.max(0, shake - dt * 28);

    if (gameOver) deadTime += dt;
    if (!started || gameOver) return;

    clock += dt;
    if (duckTimer > 0) {
      duckTimer = Math.max(0, duckTimer - dt);
      if (duckTimer === 0) syncHeld();
    }

    runTime += dt;
    speed = sprintSpeedAt(runTime);
    distance += speed * dt;
    const nextScore = Math.floor(distance / 22);
    if (nextScore !== score) {
      score = nextScore;
      onScore(score);
    }

    banner = Math.max(0, banner - dt);
    const nextStage = Math.floor(score / 280 + 0.2);
    if (nextStage !== stage) {
      stage = nextStage;
      banner = 1.8;
      bannerText = `Stufe ${stage + 1} · ${STAGE_NAMES[stage % STAGE_NAMES.length]}`;
      sound.powerup();
    }
    if (score >= nextMilestone) {
      if (banner <= 0) {
        banner = 1.1;
        bannerText = `${nextMilestone} Punkte`;
        sound.score();
      }
      nextMilestone += 100;
    }

    const event = sprintStepPlayer(runner, ducking, jumpHeld, dt);
    if (event === 'jump') {
      jumpedAt = clock;
      squashX = 0.82;
      squashY = 1.22;
      spawnDust(7, 1.15);
      sound.jump();
    } else if (event === 'land') {
      const hard = runner.impact > 780;
      squashX = hard ? 1.26 : 1.16;
      squashY = hard ? 0.78 : 0.86;
      spawnDust(hard ? 8 : 5, hard ? 1.25 : 0.95);
      sound.place();
    }
    if (runner.grounded) legPhase += dt * (speed / 22);

    const dx = speed * speedScale * dt;
    nextObsX -= dx;
    scrolled += dx;

    for (const c of clouds) {
      c.x -= dx * c.s;
      if (c.x + c.w < -30) c.x = VW + 40 + Math.random() * 90;
    }
    for (const m of farMesas) {
      m.x -= dx * 0.11;
      if (m.x + m.w < -20) m.x = VW + 30 + Math.random() * 70;
    }
    for (const m of nearMesas) {
      m.x -= dx * 0.24;
      if (m.x + m.w < -20) m.x = VW + 20 + Math.random() * 60;
    }
    for (const pb of pebbles) {
      pb.x -= dx;
      if (pb.x + pb.w < -10) pb.x = VW + Math.random() * 45;
    }
    if (speed > 520) {
      for (const sl of speedLines) {
        sl.x -= dx * sl.spd;
        if (sl.x + sl.len < -20) {
          sl.x = VW + Math.random() * 110;
          sl.y = 32 + Math.random() * (GROUND_Y - 52);
        }
      }
    }

    const dBox = sprintBox(HERO_X, runner.y, ducking, runner.grounded);
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.p -= dx;
      o.x = screenX(o, o.p);
      if (o.type === 'bird') o.flap += dt * 11.5;

      if (sprintHits(dBox, o)) {
        gameOver = true;
        deadTime = 0;
        shake = 11;
        releaseInput();
        sound.gameover();
        return;
      }

      if (o.x + o.w < -80) obstacles.splice(i, 1);
    }

    while (nextObsX < VW + 380) scheduleObstacle();

    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
      p.life -= dt;
      if (p.life <= 0) dust.splice(i, 1);
    }
  }

  function draw3DMesa(m, litCol, darkCol, scaleH = 1) {
    const h = m.h * scaleH;
    const baseY = GROUND_Y;
    const topY = baseY - h;
    const pSpan = m.w * m.plateau;
    const leftTopX = m.x + m.w * 0.22;
    const rightTopX = leftTopX + pSpan;
    const ridgeX = leftTopX + pSpan * (m.ridge || 0.52);

    // Sunlit left cliff + front plateau facet
    ctx.fillStyle = litCol;
    ctx.beginPath();
    ctx.moveTo(m.x, baseY);
    ctx.lineTo(leftTopX, topY);
    ctx.lineTo(ridgeX, topY);
    ctx.lineTo(ridgeX + m.w * 0.08, baseY);
    ctx.closePath();
    ctx.fill();

    // Shaded right extruded canyon wall
    ctx.fillStyle = darkCol;
    ctx.beginPath();
    ctx.moveTo(ridgeX, topY);
    ctx.lineTo(rightTopX, topY + 2);
    ctx.lineTo(m.x + m.w, baseY);
    ctx.lineTo(ridgeX + m.w * 0.08, baseY);
    ctx.closePath();
    ctx.fill();

    // Plateau rim highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftTopX, topY + 0.5);
    ctx.lineTo(rightTopX, topY + 2.5);
    ctx.stroke();
  }

  // Crystal spires: `count` faceted prisms that fill the obstacle box (lit left face, shaded right).
  function drawCrystals(o, drawX, pal) {
    drawContactShadow(drawX + o.w * 0.5, GROUND_Y, o.w * 0.56, 4.2, 0);
    const step = o.w / o.count;
    for (let i = 0; i < o.count; i++) {
      const h = o.count === 1 || i === 1 ? o.h : o.h * 0.86;
      const x0 = drawX + i * step;
      const x1 = x0 + step + 1;
      const mid = x0 + step * 0.52;
      const top = GROUND_Y - h;
      const shoulder = top + Math.min(12, h * 0.24);
      const face = (points, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
      };
      face([[x0 + 1, GROUND_Y], [x0, shoulder], [mid, top], [mid, GROUND_Y]], pal.cactusFront);
      face([[mid, GROUND_Y], [mid, top], [x1, shoulder + 4], [x1 - 1, GROUND_Y]], pal.cactusSide);
      face([[x0, shoulder], [mid, top], [x1, shoulder + 4], [mid, shoulder + 6]], pal.cactusTop);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 + 0.5, GROUND_Y - 2);
      ctx.lineTo(x0 + 0.5, shoulder);
      ctx.lineTo(mid, top + 0.5);
      ctx.stroke();
    }
  }

  function drawRock3D(o, drawX, pal) {
    drawContactShadow(drawX + o.w * 0.5, GROUND_Y, o.w * 0.56, 4.5, 0);
    const x = drawX;
    const topY = GROUND_Y - o.h;
    const w = o.w;

    // Extruded dark right 3D facet
    ctx.fillStyle = pal.rockSide;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.56, topY);
    ctx.lineTo(x + w * 0.84 + 5, topY + o.h * 0.24 - 2);
    ctx.lineTo(x + w + 5, GROUND_Y - 2);
    ctx.lineTo(x + w, GROUND_Y);
    ctx.lineTo(x + w * 0.64, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Top lit facet
    ctx.fillStyle = pal.rockTop;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.16, topY + o.h * 0.28);
    ctx.lineTo(x + w * 0.34, topY);
    ctx.lineTo(x + w * 0.68, topY + 2);
    ctx.lineTo(x + w * 0.54, topY + o.h * 0.34);
    ctx.closePath();
    ctx.fill();

    // Front main facet
    ctx.fillStyle = pal.rockFront;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x + w * 0.16, topY + o.h * 0.28);
    ctx.lineTo(x + w * 0.54, topY + o.h * 0.34);
    ctx.lineTo(x + w * 0.68, topY + 2);
    ctx.lineTo(x + w * 0.88, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.16, topY + o.h * 0.28);
    ctx.lineTo(x + w * 0.54, topY + o.h * 0.34);
    ctx.lineTo(x + w * 0.68, topY + 2);
    ctx.stroke();
  }

  // Survey drone (the flying obstacle): hull on the hitbox, two spinning rotors above it.
  function drawDrone(o, drawX, pal) {
    const altitude = GROUND_Y - (o.y + o.h);
    drawContactShadow(drawX + 22, GROUND_Y, 18, 3.6, altitude, 135);
    const x = drawX;
    const y = o.y;
    const spin = Math.abs(Math.cos(o.flap * 1.7));

    ctx.fillStyle = pal.birdSide;
    ctx.fillRect(x + 7, y + 3, 3, 6);
    ctx.fillRect(x + 34, y + 3, 3, 6);
    ctx.fillStyle = pal.birdTop;
    for (const cx of [x + 8.5, x + 35.5]) {
      ctx.beginPath();
      ctx.ellipse(cx, y + 3, 3 + spin * 8, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawExtrudedBox(x + 4, y + 8, 36, 12, pal.birdFront, pal.birdSide, pal.birdTop, 4, -2.5, 6);
    // Sensor eye faces the runner, blinking lamp on the belly
    ctx.fillStyle = '#10141f';
    ctx.beginPath();
    ctx.arc(x + 11, y + 14, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 9.4, y + 12.4, 2, 2);
    ctx.fillStyle = Math.sin(o.flap) > 0 ? '#ff6b72' : '#5b2a30';
    ctx.fillRect(x + 25, y + 20, 6, 2.5);
  }

  // The runner: a one-wheeled courier robot with a cargo pack and an antenna pennant.
  function drawHero3D(interpY, pal) {
    const heightAboveGround = Math.max(0, GROUND_Y - interpY);
    const isDuck = ducking && runner.grounded;
    drawContactShadow(HERO_X + (isDuck ? 23 : 17), GROUND_Y, isDuck ? 24 : 17, 4.8, heightAboveGround, 155);

    const spin = runner.grounded ? legPhase * 1.4 : legPhase * 0.4;
    const bob = runner.grounded ? Math.abs(Math.sin(legPhase)) * 1.5 : 0;

    ctx.save();
    ctx.translate(HERO_X + 17, interpY);
    ctx.scale(squashX, squashY);
    ctx.translate(-(HERO_X + 17), -interpY);

    const wheel = (cx, r) => {
      const cy = interpY - r;
      ctx.fillStyle = '#141925';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.heroSide;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = spin + (k * Math.PI) / 3;
        ctx.moveTo(cx - Math.cos(a) * (r - 3), cy - Math.sin(a) * (r - 3));
        ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      }
      ctx.stroke();
      ctx.fillStyle = pal.heroTop;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    };
    const antenna = (x, y, tx, ty) => {
      ctx.strokeStyle = pal.heroSide;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 3, ty + 2, tx, ty);
      ctx.stroke();
      const wave = Math.sin(legPhase * 0.7) * 1.5;
      ctx.fillStyle = '#56c2f0';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 10, ty + 1 + wave);
      ctx.lineTo(tx, ty + 6);
      ctx.closePath();
      ctx.fill();
    };
    const visor = (x, y, w, h) => {
      ctx.fillStyle = '#101624';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, h / 2);
      ctx.fill();
      ctx.fillStyle = '#8fe0ff';
      ctx.fillRect(x + w - 8, y + h / 2 - 1.5, 5, 3);
    };

    if (isDuck) {
      const top = interpY - 28;
      antenna(HERO_X + 9, top + 6, HERO_X - 7, top + 3);
      wheel(HERO_X + 12, 8);
      wheel(HERO_X + 36, 6);
      drawExtrudedBox(HERO_X, top + 6, 12, 12, '#e6a532', '#8f6116', '#f7cb74', 4, -2.5, 2.5);
      drawExtrudedBox(HERO_X + 9, top + 4, 37, 16, pal.heroFront, pal.heroSide, pal.heroTop, 5, -3, 8);
      visor(HERO_X + 28, top + 7, 18, 8);
    } else {
      const top = interpY - 48 + bob;
      antenna(HERO_X + 10, top + 4, HERO_X + 2, top - 9);
      // strut from wheel to body
      ctx.fillStyle = pal.heroSide;
      ctx.fillRect(HERO_X + 14, top + 28, 7, interpY - 10 - (top + 28));
      wheel(HERO_X + 17, 10.5);
      drawExtrudedBox(HERO_X - 3, top + 14, 11, 16, '#e6a532', '#8f6116', '#f7cb74', 4, -2.5, 2.5);
      drawExtrudedBox(HERO_X + 5, top + 2, 26, 29, pal.heroFront, pal.heroSide, pal.heroTop, 5, -3, 9);
      visor(HERO_X + 14, top + 8, 19, 10);
      ctx.fillStyle = 'rgba(16, 22, 36, 0.35)';
      ctx.fillRect(HERO_X + 10, top + 23, 16, 2);
    }

    ctx.restore();
  }

  function drawCard(opts) {
    const lift = portrait ? Math.round(H / 2 - groundScreen * 0.55) : 0;
    ctx.save();
    if (lift > 0) {
      ctx.fillStyle = 'rgba(10, 11, 14, 0.76)';
      ctx.fillRect(0, H - lift, W, lift);
      ctx.translate(0, -lift);
    }
    drawOverlayCard(ctx, W, H, opts);
    ctx.restore();
  }

  function draw(alpha) {
    const interpY = prevY + (runner.y - prevY) * alpha;
    const interpDist = prevScrolled + (scrolled - prevScrolled) * alpha;
    const pal = samplePalette(score / 280);
    const bottom = GROUND_Y + (H - groundScreen) / zoom;

    ctx.save();
    if (shake > 0 && !paused) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    ctx.translate(0, groundScreen);
    ctx.scale(zoom, zoom);
    ctx.translate(0, -GROUND_Y);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, TOP, 0, GROUND_Y);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(-20, TOP - 20, VW + 40, GROUND_Y - TOP + 20);

    // Stars (smoothly interpolated with day/dusk/night)
    if (pal.starAlpha > 0.01) {
      ctx.fillStyle = '#e2e8f0';
      for (const s of stars) {
        ctx.globalAlpha = s.a * pal.starAlpha;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      ctx.globalAlpha = 1;
    }

    // Celestial body (Moon / Sun with soft corona)
    const orbX = VW - 94;
    const orbY = TOP + (portrait ? 150 : 58);
    const orbGlow = ctx.createRadialGradient(orbX, orbY, 6, orbX, orbY, 48);
    orbGlow.addColorStop(0, pal.orb);
    orbGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = orbGlow;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = pal.orb;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 21, 0, Math.PI * 2);
    ctx.fill();
    if (pal.nightMask > 0.05) {
      ctx.globalAlpha = pal.nightMask;
      ctx.fillStyle = pal.skyTop;
      ctx.beginPath();
      ctx.arc(orbX + 8, orbY - 6, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Soft clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (const c of clouds) {
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, c.h * 0.5);
      ctx.fill();
    }

    // Far parallax 3D faceted desert mesas
    for (const m of farMesas) {
      draw3DMesa(m, pal.mesaFar, pal.mesaDark, 1);
    }

    // Near parallax 3D faceted desert mesas
    for (const m of nearMesas) {
      draw3DMesa(m, pal.mesaLit, pal.mesaDark, 1);
    }

    // 3D Desert Floor Plane with depth gradient & perspective pebbles
    const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, bottom);
    groundGrad.addColorStop(0, pal.groundTop);
    groundGrad.addColorStop(1, pal.groundBot);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-20, GROUND_Y, VW + 40, bottom - GROUND_Y + 20);

    // Beveled horizon rim
    ctx.fillStyle = pal.horizonLine;
    ctx.fillRect(-20, GROUND_Y, VW + 40, 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-20, GROUND_Y + 2.5, VW + 40, 2);

    // Scrolling ground strata ticks & pebbles
    const tickOff = interpDist % 44;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let x = -tickOff; x < VW; x += 44) {
      ctx.fillRect(x, GROUND_Y + 11, 14, 2);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (const pb of pebbles) {
      ctx.fillRect(pb.x, GROUND_Y + pb.yOff, pb.w, pb.h);
    }

    // High-speed wind lines
    if (speed > 520 && started && !gameOver) {
      const intensity = Math.min(1, (speed - 520) / 280);
      ctx.strokeStyle = `rgba(241, 245, 249, ${(0.22 * intensity).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const sl of speedLines) {
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x + sl.len * (0.6 + 0.6 * intensity), sl.y);
      }
      ctx.stroke();
    }

    // Obstacles
    for (const o of obstacles) {
      const ox = o.prevX + (o.x - o.prevX) * alpha;
      if (o.type === 'cactus') drawCrystals(o, ox, pal);
      else if (o.type === 'rock') drawRock3D(o, ox, pal);
      else drawDrone(o, ox, pal);
    }

    // 3D Dust particles
    for (const p of dust) {
      const lifeRatio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = lifeRatio * 0.72;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 3D Shaded T-Rex
    drawHero3D(interpY, pal);
    ctx.restore();

    // HUD (screen space)
    const size = portrait || touch ? 15 : 12.5;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
    ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`STUFE ${stage + 1} · ${STAGE_NAMES[stage % STAGE_NAMES.length].toUpperCase()}`, 16, 26);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(speed / 9)} km/h`, W - 16, 26);
    ctx.textAlign = 'left';
    const tempo = (speed - START_SPEED) / (MAX_SPEED - START_SPEED);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(W - 96, 34, 80, 4);
    ctx.fillStyle = '#56c2f0';
    ctx.fillRect(W - 96, 34, Math.max(3, 80 * tempo), 4);

    if (banner > 0 && !gameOver) {
      ctx.globalAlpha = Math.min(1, banner * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `600 ${portrait ? 20 : 17}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(bannerText, W / 2, portrait ? 84 : 58);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    const duckActive = ducking && !gameOver;
    if (duckBtn) drawKey(ctx, duckBtn, '▼  DUCKEN', { active: duckActive, size: 15 });
    if (jumpBtn) drawKey(ctx, jumpBtn, '▲  SPRINGEN', { active: jumpHeld && !gameOver, size: 15 });

    if (!started && !gameOver) {
      const best = typeof getBest === 'function' ? getBest() : 0;
      drawCard({
        title: 'Wüstensprint',
        subtitle: best > 0 ? `Rekord: ${best}` : 'Bereit zum Sprint',
        hint: touch ? 'Tippen = Springen · halten = höher' : 'Leertaste ↑ springen · ↓ ducken',
        accent: '#56c2f0',
      });
      // keep the buttons readable while waiting
      if (duckBtn && portrait) drawKey(ctx, duckBtn, '▼  DUCKEN', { active: false, size: 15 });
      if (jumpBtn) drawKey(ctx, jumpBtn, '▲  SPRINGEN', { active: false, size: 15 });
    } else if (gameOver) {
      const ready = deadTime >= SPRINT.RESTART_LOCK;
      drawCard({
        title: score > bestAtStart && bestAtStart > 0 ? 'Neuer Rekord' : 'Runde vorbei',
        subtitle: `${score} Punkte · Rekord ${Math.max(score, bestAtStart)}`,
        hint: ready ? (touch ? 'Tippen für Neustart' : 'Leertaste oder Klick für Neustart') : ' ',
        accent: '#56c2f0',
      });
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
    if (k === ' ' || k === 'arrowup' || k === 'w') {
      e.preventDefault();
      if (e.repeat) return;
      if (gameOver) {
        tryRestart();
        return;
      }
      keyJump = true;
      pressJump();
    } else if (k === 'arrowdown' || k === 's') {
      e.preventDefault();
      keyDuck = true;
      syncHeld();
    } else if (gameOver && k === 'enter' && !e.repeat && !e.target.closest?.('button')) {
      e.preventDefault();
      tryRestart();
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'w') keyJump = false;
    else if (k === 'arrowdown' || k === 's') keyDuck = false;
    syncHeld();
  };

  const inside = (pt, b) => b && pt.x >= b.x - 6 && pt.x <= b.x + b.w + 6 && pt.y >= b.y - 8 && pt.y <= b.y + b.h + 8;

  function onPointerDown(e) {
    e.preventDefault();
    if (paused) return;
    if (gameOver) {
      tryRestart();
      return;
    }
    const pt = pointerToCanvas(e, canvas, W, H);
    if (inside(pt, duckBtn)) {
      pointers.set(e.pointerId, { role: 'duck' });
      syncHeld();
      return;
    }
    pointers.set(e.pointerId, { role: 'jump', startY: e.clientY });
    pressJump();
  }

  const onPointerMove = (e) => {
    const ptr = pointers.get(e.pointerId);
    if (paused || !ptr || ptr.role !== 'jump' || e.clientY - ptr.startY < 26) return;
    ptr.role = 'swipe';
    ptr.at = clock;
    cancelFreshJump();
    syncHeld();
  };

  const onPointerUp = (e) => {
    const ptr = pointers.get(e.pointerId);
    if (!ptr) return;
    pointers.delete(e.pointerId);
    // a quick flick still ducks long enough to clear a bird
    if (ptr.role === 'swipe') duckTimer = Math.max(0, 0.5 - (clock - ptr.at));
    syncHeld();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('blur', releaseInput);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) releaseInput();
      else lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', releaseInput);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
