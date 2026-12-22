// Dino Run — 120Hz fixed-timestep runner with 3D extruded shading, dynamic contact shadows & smooth day/dusk/night cycle
import { createHiDPICanvas, drawBevelBlock, drawOverlayCard } from './engine.js';

export function mountDinoDash(container, { onScore, getBest, sound }) {
  const W = 760;
  const H = 320;
  const GROUND_Y = 262;
  const DINO_X = 88;

  const FIXED_DT = 1 / 120;
  const GRAVITY = 2460;
  const JUMP_VEL = -735;
  const RELEASE_GRAV_MULT = 2.42; // Smooth variable jump apex (cuts upward velocity continuously, never abruptly)
  const FAST_DROP_ACCEL = 3650;
  const COYOTE_TIME = 0.085; // 85ms
  const JUMP_BUFFER = 0.12;  // 120ms

  const { canvas, ctx } = createHiDPICanvas(container, W, H);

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
      dinoFront: [94, 234, 212],
      dinoSide: [20, 148, 132],
      dinoTop: [167, 243, 208],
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
      dinoFront: [253, 224, 71],
      dinoSide: [182, 132, 16],
      dinoTop: [254, 249, 195],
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
      dinoFront: [241, 245, 249],
      dinoSide: [148, 163, 184],
      dinoTop: [255, 255, 255],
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
      dinoFront: rgbStr(lerp3(A.dinoFront, B.dinoFront, t)),
      dinoSide: rgbStr(lerp3(A.dinoSide, B.dinoSide, t)),
      dinoTop: rgbStr(lerp3(A.dinoTop, B.dinoTop, t)),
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

  let y = GROUND_Y;
  let prevY = GROUND_Y;
  let vy = 0;
  let grounded = true;
  let jumpHeld = false;
  let ducking = false;
  let bufferTimer = 0;
  let coyoteTimer = COYOTE_TIME;
  let legPhase = 0;
  let squashX = 1;
  let squashY = 1;

  let speed = 345;
  let distance = 0;
  let prevDistance = 0;
  let score = 0;
  let nextMilestone = 100;

  let obstacles = [];
  let clouds = [];
  let farMesas = [];
  let nearMesas = [];
  let pebbles = [];
  let stars = [];
  let dust = [];
  let speedLines = [];
  let nextObsX = W + 240;

  let shake = 0;
  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  function initBackdrop() {
    clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * 155 + Math.random() * 55,
      y: 30 + Math.random() * 68,
      w: 56 + Math.random() * 44,
      h: 12 + Math.random() * 5,
      s: 0.1 + Math.random() * 0.09,
    }));
    farMesas = Array.from({ length: 6 }, (_, i) => ({
      x: i * 165 + Math.random() * 35,
      w: 115 + Math.random() * 75,
      h: 44 + Math.random() * 42,
      plateau: 0.36 + Math.random() * 0.24,
    }));
    nearMesas = Array.from({ length: 7 }, (_, i) => ({
      x: i * 140 + Math.random() * 25,
      w: 92 + Math.random() * 72,
      h: 26 + Math.random() * 36,
      plateau: 0.34 + Math.random() * 0.26,
      ridge: 0.42 + Math.random() * 0.18,
    }));
    pebbles = Array.from({ length: 22 }, (_, i) => ({
      x: i * 38 + Math.random() * 24,
      yOff: 7 + Math.random() * 38,
      w: 4 + Math.random() * 10,
      h: 2 + Math.random() * 3,
    }));
    stars = Array.from({ length: 38 }, () => ({
      x: Math.random() * W,
      y: 14 + Math.random() * 150,
      r: 0.8 + Math.random() * 1.5,
      a: 0.28 + Math.random() * 0.65,
    }));
    speedLines = Array.from({ length: 14 }, () => ({
      x: Math.random() * W,
      y: 36 + Math.random() * (GROUND_Y - 54),
      len: 28 + Math.random() * 54,
      spd: 1.25 + Math.random() * 0.55,
    }));
  }

  function spawnDust(count = 6, burstSpeed = 1) {
    for (let i = 0; i < count; i++) {
      const life = 0.24 + Math.random() * 0.16;
      dust.push({
        x: DINO_X + 8 + Math.random() * 18,
        y: GROUND_Y - 1,
        vx: -speed * 0.34 - Math.random() * 65 * burstSpeed,
        vy: (-24 - Math.random() * 62) * burstSpeed,
        life,
        maxLife: life,
        size: 2.8 + Math.random() * 2.4,
      });
    }
  }

  function scheduleObstacle() {
    const canBird = score >= 130;
    const canRock = score >= 50;
    const roll = Math.random();
    const birdChance = canBird ? Math.min(0.38, 0.16 + score / 1900) : 0;
    const rockChance = canRock ? 0.24 : 0;

    let obsW = 24;
    if (roll < birdChance) {
      // Low (jump), Mid (duck or jump), High (stand/duck safe — punishes blind full jump)
      const tier = Math.random();
      const birdY = tier < 0.42 ? GROUND_Y - 38 : tier < 0.8 ? GROUND_Y - 68 : GROUND_Y - 114;
      obsW = 44;
      obstacles.push({
        type: 'bird',
        x: nextObsX,
        prevX: nextObsX,
        y: birdY,
        w: obsW,
        h: 22,
        flap: Math.random() * Math.PI * 2,
      });
    } else if (roll < birdChance + rockChance) {
      const large = score > 160 && Math.random() < 0.5;
      obsW = large ? 42 : 30;
      const h = large ? 32 : 24;
      obstacles.push({
        type: 'rock',
        x: nextObsX,
        prevX: nextObsX,
        y: GROUND_Y - h,
        w: obsW,
        h,
        large,
      });
    } else {
      const count = score > 220 && Math.random() < 0.36 ? 3 : Math.random() < 0.5 ? 2 : 1;
      const big = Math.random() < 0.48;
      const h = big ? 52 : 38;
      obsW = count === 3 ? 54 : count === 2 ? 38 : big ? 24 : 20;
      obstacles.push({
        type: 'cactus',
        x: nextObsX,
        prevX: nextObsX,
        y: GROUND_Y - h,
        w: obsW,
        h,
        count,
        big,
      });
    }

    // Exponential difficulty ramp with mathematically guaranteed landing + re-jump clearance
    const fullJumpAirTime = (2 * Math.abs(JUMP_VEL)) / GRAVITY; // ~0.597s
    const diff = 1 - Math.exp(-score / 780);
    const reactionWindow = 0.22 - diff * 0.085; // never below 0.135s landing margin
    const guaranteedClearGap = speed * (fullJumpAirTime * 0.74 + reactionWindow);
    const extraVariance = (1 - diff * 0.52) * (75 + Math.random() * 175);
    nextObsX += obsW + guaranteedClearGap + extraVariance;
  }

  function restart() {
    y = GROUND_Y;
    prevY = GROUND_Y;
    vy = 0;
    grounded = true;
    jumpHeld = false;
    ducking = false;
    bufferTimer = 0;
    coyoteTimer = COYOTE_TIME;
    legPhase = 0;
    squashX = 1;
    squashY = 1;
    speed = 345;
    distance = 0;
    prevDistance = 0;
    score = 0;
    nextMilestone = 100;
    obstacles = [];
    dust = [];
    shake = 0;
    nextObsX = W + 240;
    started = false;
    gameOver = false;
    accumulator = 0;
    for (let i = 0; i < 4; i++) scheduleObstacle();
    onScore(0);
  }

  function getDinoBox(currY) {
    const isDuck = ducking && grounded;
    const h = isDuck ? 28 : 48;
    const w = isDuck ? 48 : 34;
    return {
      x: DINO_X + 5,
      y: currY - h + 5,
      w: w - 10,
      h: h - 7,
    };
  }

  function pressJump() {
    if (gameOver) {
      restart();
      return;
    }
    if (paused) return;
    if (!started) started = true;
    jumpHeld = true;
    bufferTimer = JUMP_BUFFER;
  }

  function physicsStep(dt) {
    prevY = y;
    prevDistance = distance;
    for (const o of obstacles) o.prevX = o.x;

    squashX += (1 - squashX) * Math.min(1, dt * 18);
    squashY += (1 - squashY) * Math.min(1, dt * 18);
    shake = Math.max(0, shake - dt * 28);

    if (!started || gameOver) return;

    // Exponential speed curve approaching asymptotic ceiling 840 px/s
    speed = Math.min(840, speed + dt * (10.5 + (840 - speed) * 0.016));
    distance += speed * dt;
    const nextScore = Math.floor(distance / 22);
    if (nextScore !== score) {
      score = nextScore;
      onScore(score);
    }

    if (score >= nextMilestone) {
      nextMilestone += 100;
      sound.powerup();
    }

    if (grounded) coyoteTimer = COYOTE_TIME;
    else coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (bufferTimer > 0) {
      bufferTimer = Math.max(0, bufferTimer - dt);
      if (coyoteTimer > 0) {
        vy = JUMP_VEL;
        grounded = false;
        coyoteTimer = 0;
        bufferTimer = 0;
        squashX = 0.82;
        squashY = 1.22;
        spawnDust(7, 1.15);
        sound.jump();
      }
    }

    if (!grounded) {
      let g = GRAVITY;
      // Smooth continuous variable-jump cut when jump key is released early
      if (vy < 0 && !jumpHeld) {
        g *= RELEASE_GRAV_MULT;
        vy *= Math.pow(0.18, dt);
      }
      if (ducking) {
        g += FAST_DROP_ACCEL;
      }
      vy += g * dt;
      y += vy * dt;
      if (y >= GROUND_Y) {
        const impactVel = vy;
        y = GROUND_Y;
        vy = 0;
        grounded = true;
        squashX = impactVel > 780 ? 1.26 : 1.16;
        squashY = impactVel > 780 ? 0.78 : 0.86;
        spawnDust(impactVel > 780 ? 8 : 5, impactVel > 780 ? 1.25 : 0.95);
        sound.place();
      }
    } else {
      legPhase += dt * (speed / 22);
    }

    const dx = speed * dt;
    nextObsX -= dx;

    for (const c of clouds) {
      c.x -= dx * c.s;
      if (c.x + c.w < -30) c.x = W + 40 + Math.random() * 90;
    }
    for (const m of farMesas) {
      m.x -= dx * 0.11;
      if (m.x + m.w < -20) m.x = W + 30 + Math.random() * 70;
    }
    for (const m of nearMesas) {
      m.x -= dx * 0.24;
      if (m.x + m.w < -20) m.x = W + 20 + Math.random() * 60;
    }
    for (const pb of pebbles) {
      pb.x -= dx;
      if (pb.x + pb.w < -10) pb.x = W + Math.random() * 45;
    }
    if (speed > 470) {
      for (const sl of speedLines) {
        sl.x -= dx * sl.spd;
        if (sl.x + sl.len < -20) {
          sl.x = W + Math.random() * 110;
          sl.y = 32 + Math.random() * (GROUND_Y - 52);
        }
      }
    }

    const dBox = getDinoBox(y);
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= dx * (o.type === 'bird' ? 1.14 : 1);
      if (o.type === 'bird') o.flap += dt * 11.5;

      const insetX = o.type === 'rock' ? 5 : 4;
      const insetY = o.type === 'bird' ? 4 : 3;
      const ox = o.x + insetX;
      const oy = o.y + insetY;
      const ow = o.w - insetX * 2;
      const oh = o.h - insetY * 2;

      if (
        dBox.x + dBox.w > ox &&
        dBox.x < ox + ow &&
        dBox.y + dBox.h > oy &&
        dBox.y < oy + oh
      ) {
        gameOver = true;
        shake = 11;
        sound.gameover();
        return;
      }

      if (o.x + o.w < -80) obstacles.splice(i, 1);
    }

    while (nextObsX < W + 380) scheduleObstacle();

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

  function drawCactus3D(o, drawX, pal) {
    drawContactShadow(drawX + o.w * 0.5, GROUND_Y, o.w * 0.54, 4.2, 0);
    const step = o.w / o.count;
    for (let i = 0; i < o.count; i++) {
      const cx = drawX + i * step + step * 0.24;
      const cw = Math.max(8, step * 0.44);
      const ch = i === 1 ? o.h : o.h * (o.count === 1 ? 1 : 0.84);
      const cy = GROUND_Y - ch;

      // Left arm (3D extruded)
      drawExtrudedBox(cx - 5, cy + ch * 0.16, 4.5, ch * 0.22, pal.cactusFront, pal.cactusSide, pal.cactusTop, 3.5, -2, 1.5);
      drawExtrudedBox(cx - 5, cy + ch * 0.31, 6, 5, pal.cactusFront, pal.cactusSide, pal.cactusTop, 3.5, -2, 1.5);

      // Main trunk
      drawExtrudedBox(cx, cy, cw, ch, pal.cactusFront, pal.cactusSide, pal.cactusTop, 4.5, -2.5, 2.5);

      // Right arm
      drawExtrudedBox(cx + cw - 1, cy + ch * 0.42, 6.5, 5, pal.cactusFront, pal.cactusSide, pal.cactusTop, 3.5, -2, 1.5);
      drawExtrudedBox(cx + cw + 1.5, cy + ch * 0.24, 4.5, ch * 0.22, pal.cactusFront, pal.cactusSide, pal.cactusTop, 3.5, -2, 1.5);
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

  function drawBird3D(o, drawX, pal) {
    const altitude = GROUND_Y - (o.y + o.h);
    drawContactShadow(drawX + 20, GROUND_Y, 17, 3.6, altitude, 135);

    const wingLift = Math.sin(o.flap) * 14;
    const bx = drawX;
    const by = o.y;

    // Far wing (3D shaded back layer)
    ctx.fillStyle = pal.birdSide;
    ctx.beginPath();
    ctx.moveTo(bx + 18, by + 8);
    ctx.lineTo(bx + 32, by + 7 - wingLift * 0.85 - 4);
    ctx.lineTo(bx + 39, by + 8);
    ctx.closePath();
    ctx.fill();

    // Head crest + body (3D extruded)
    drawExtrudedBox(bx + 7, by + 6, 26, 11, pal.birdFront, pal.birdSide, pal.birdTop, 4, -2.5, 3);
    // Tail vane
    drawExtrudedBox(bx + 32, by + 8, 9, 5, pal.birdFront, pal.birdSide, pal.birdTop, 3, -2, 1.5);

    // Sculpted 3D beak
    ctx.fillStyle = pal.birdTop;
    ctx.beginPath();
    ctx.moveTo(bx + 8, by + 7);
    ctx.lineTo(bx - 5, by + 11.5);
    ctx.lineTo(bx + 8, by + 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.birdSide;
    ctx.beginPath();
    ctx.moveTo(bx + 8, by + 13);
    ctx.lineTo(bx - 5, by + 11.5);
    ctx.lineTo(bx + 8, by + 16);
    ctx.closePath();
    ctx.fill();

    // Near wing (3D faceted)
    ctx.fillStyle = wingLift < 0 ? pal.birdTop : pal.birdFront;
    ctx.beginPath();
    ctx.moveTo(bx + 13, by + 10);
    ctx.lineTo(bx + 26, by + 10 - wingLift);
    ctx.lineTo(bx + 34, by + 11);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#090d16';
    ctx.fillRect(bx + 10, by + 9, 3, 3);
  }

  function drawDino3D(interpY, pal) {
    const heightAboveGround = Math.max(0, GROUND_Y - interpY);
    const isDuck = ducking && grounded;
    drawContactShadow(DINO_X + (isDuck ? 23 : 17), GROUND_Y, isDuck ? 24 : 18, 4.8, heightAboveGround, 155);

    const stepA = grounded ? (Math.sin(legPhase) > 0 ? 0 : 6) : 2.5;
    const stepB = grounded ? (Math.sin(legPhase) > 0 ? 6 : 0) : 1;

    ctx.save();
    ctx.translate(DINO_X + 17, interpY);
    ctx.scale(squashX, squashY);
    ctx.translate(-(DINO_X + 17), -interpY);

    if (isDuck) {
      const top = interpY - 28;
      // Back leg
      drawExtrudedBox(DINO_X + 20, interpY - 9 + stepB * 0.35, 7, 9 - stepB * 0.35, pal.dinoSide, pal.dinoSide, pal.dinoFront, 3, -1.5, 1.5);
      // Tail + low horizontal torso
      drawExtrudedBox(DINO_X - 9, top + 9, 13, 8, pal.dinoFront, pal.dinoSide, pal.dinoTop, 4, -2.5, 2);
      drawExtrudedBox(DINO_X + 1, top + 6, 30, 15, pal.dinoFront, pal.dinoSide, pal.dinoTop, 5, -3, 3);
      // Forward tucked head & jaw
      drawExtrudedBox(DINO_X + 27, top + 1, 24, 15, pal.dinoFront, pal.dinoSide, pal.dinoTop, 5, -3, 3);
      // Front leg
      drawExtrudedBox(DINO_X + 7, interpY - 9 + stepA * 0.35, 7, 9 - stepA * 0.35, pal.dinoFront, pal.dinoSide, pal.dinoTop, 3.5, -2, 1.5);
      // Eye
      ctx.fillStyle = '#0b101b';
      ctx.fillRect(DINO_X + 41, top + 5, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(DINO_X + 42.5, top + 5.5, 1.5, 1.5);
    } else {
      const top = interpY - 48;
      // Far leg
      drawExtrudedBox(DINO_X + 18, interpY - 13, 7, Math.max(5, 13 - stepB * 0.7), pal.dinoSide, pal.dinoSide, pal.dinoFront, 3.5, -2, 1.5);
      // Dorsal ridge plates
      drawExtrudedBox(DINO_X + 3, top + 12, 4, 5, pal.dinoTop, pal.dinoSide, pal.dinoTop, 2.5, -1.5, 1);
      drawExtrudedBox(DINO_X + 8, top + 4, 4, 5, pal.dinoTop, pal.dinoSide, pal.dinoTop, 2.5, -1.5, 1);
      // Tail
      drawExtrudedBox(DINO_X - 9, top + 21, 14, 9, pal.dinoFront, pal.dinoSide, pal.dinoTop, 4.5, -2.5, 2);
      // Torso
      drawExtrudedBox(DINO_X + 3, top + 16, 23, 21, pal.dinoFront, pal.dinoSide, pal.dinoTop, 5.5, -3, 3);
      // Tiny T-Rex forearm
      drawExtrudedBox(DINO_X + 24, top + 23, 8, 4.5, pal.dinoFront, pal.dinoSide, pal.dinoTop, 3.5, -2, 1.5);
      // Head & lower jaw
      drawExtrudedBox(DINO_X + 12, top, 26, 17, pal.dinoFront, pal.dinoSide, pal.dinoTop, 5.5, -3, 3.5);
      drawExtrudedBox(DINO_X + 19, top + 14, 16, 4.5, pal.dinoFront, pal.dinoSide, pal.dinoTop, 4.5, -2, 1.5);
      // Near leg
      drawExtrudedBox(DINO_X + 6, interpY - 13, 7.5, Math.max(5, 13 - stepA * 0.7), pal.dinoFront, pal.dinoSide, pal.dinoTop, 4, -2, 1.5);
      // Eye + glint
      ctx.fillStyle = '#0b101b';
      ctx.fillRect(DINO_X + 28, top + 4.5, 4.2, 4.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(DINO_X + 29.8, top + 5, 1.5, 1.5);
    }

    ctx.restore();
  }

  function draw(alpha) {
    const interpY = prevY + (y - prevY) * alpha;
    const interpDist = prevDistance + (distance - prevDistance) * alpha;
    const pal = samplePalette(score / 280);

    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND_Y);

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
    const orbGlow = ctx.createRadialGradient(W - 94, 58, 6, W - 94, 58, 48);
    orbGlow.addColorStop(0, pal.orb);
    orbGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = orbGlow;
    ctx.beginPath();
    ctx.arc(W - 94, 58, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = pal.orb;
    ctx.beginPath();
    ctx.arc(W - 94, 58, 21, 0, Math.PI * 2);
    ctx.fill();
    if (pal.nightMask > 0.05) {
      ctx.globalAlpha = pal.nightMask;
      ctx.fillStyle = pal.skyTop;
      ctx.beginPath();
      ctx.arc(W - 86, 52, 19, 0, Math.PI * 2);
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
    const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    groundGrad.addColorStop(0, pal.groundTop);
    groundGrad.addColorStop(1, pal.groundBot);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    // Beveled horizon rim
    ctx.fillStyle = pal.horizonLine;
    ctx.fillRect(0, GROUND_Y, W, 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, GROUND_Y + 2.5, W, 2);

    // Scrolling ground strata ticks & pebbles
    const tickOff = (interpDist * 0.95) % 44;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let x = -tickOff; x < W; x += 44) {
      ctx.fillRect(x, GROUND_Y + 11, 14, 2);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (const pb of pebbles) {
      ctx.fillRect(pb.x, GROUND_Y + pb.yOff, pb.w, pb.h);
    }

    // High-speed wind lines
    if (speed > 470 && started && !gameOver) {
      const intensity = Math.min(1, (speed - 470) / 330);
      ctx.strokeStyle = `rgba(241, 245, 249, ${(0.22 * intensity).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const sl of speedLines) {
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x + sl.len * (0.6 + 0.6 * intensity), sl.y);
      }
      ctx.stroke();
    }

    // 3D Obstacles
    for (const o of obstacles) {
      const ox = o.prevX + (o.x - o.prevX) * alpha;
      if (o.type === 'cactus') drawCactus3D(o, ox, pal);
      else if (o.type === 'rock') drawRock3D(o, ox, pal);
      else drawBird3D(o, ox, pal);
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
    drawDino3D(interpY, pal);

    // Minimalist HUD
    ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
    ctx.font = '600 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(speed / 9)} km/h`, W - 18, 24);
    ctx.textAlign = 'left';

    if (!started && !gameOver) {
      const best = typeof getBest === 'function' ? getBest() : 0;
      drawOverlayCard(ctx, W, H, {
        title: 'Dino Run',
        subtitle: best > 0 ? `Rekord: ${best}` : 'Bereit zum Sprint',
        hint: 'Leertaste / ↑ = Springen (halten = höher) · ↓ = Ducken & Fast-Drop',
        accent: '#5eead4',
      });
    } else if (gameOver) {
      const best = Math.max(score, typeof getBest === 'function' ? getBest() : 0);
      drawOverlayCard(ctx, W, H, {
        title: 'Game Over',
        subtitle: `Score ${score} · Best ${best}`,
        hint: 'Leertaste oder Klick für Neustart',
        accent: '#5eead4',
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
    if (k === ' ' || k === 'arrowup' || k === 'w') {
      e.preventDefault();
      if (!e.repeat) pressJump();
    } else if (k === 'arrowdown' || k === 's') {
      e.preventDefault();
      ducking = true;
    } else if (gameOver && k === 'enter') {
      e.preventDefault();
      restart();
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'w') jumpHeld = false;
    else if (k === 'arrowdown' || k === 's') ducking = false;
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    pressJump();
  };

  const onPointerUp = () => {
    jumpHeld = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  initBackdrop();
  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) {
        jumpHeld = false;
        ducking = false;
      } else {
        lastTime = 0;
      }
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    },
  };
}
