// 3D Interpolated Turbo Snake — HiDPI, sub-cell 60/120fps interpolation, 2-step input queue, combo bar & 5 beveled stages
import {
  createHiDPICanvas,
  drawBevelBlock,
  draw3DSphere,
  drawOverlayCard,
  pointerToCanvas,
  isPortrait,
  isTouch,
} from './engine.js';

export function mountHexSnake(container, { onScore, getBest, sound }) {
  // Grid and logical size are (re)computed by setupCanvas()
  let COLS = 30;
  let ROWS = 18;
  let CELL = 28;
  let HUD_H = 36;
  let BAR_H = 0; // control strip with the turbo button (phones / touch only)
  let W = 840;
  let H = 540;
  let portrait = false;
  let canvas = null;
  let ctx = null;

  const STAGE_COLORS = [
    '#334155',
    '#2dd4bf',
    '#38bdf8',
    '#a78bfa',
    '#fb923c',
    '#f43f5e',
  ];

  // 5 progressive obstacle stages — center spawn (11..17, 9) and wrap lanes kept clear
  // Portrait grid (18 x ~22): the row through the spawn point stays free here as well
  function portraitWalls(st, add) {
    const cy = Math.floor(ROWS / 2);
    const bar = Math.round(ROWS * 0.25);
    if (st >= 2) {
      for (let x = 5; x <= 12; x++) {
        if (x === 8 || x === 9) continue;
        add(x, bar);
        add(x, ROWS - 1 - bar);
      }
    }
    if (st >= 3) {
      for (let i = 0; i < 3; i++) {
        for (const [ox, sx] of [[2, 1], [COLS - 3, -1]]) {
          add(ox + i * sx, 2);
          add(ox, 2 + i);
          add(ox + i * sx, ROWS - 3);
          add(ox, ROWS - 3 - i);
        }
      }
    }
    if (st >= 4) {
      for (let y = cy - 4; y <= cy + 3; y++) {
        if (y === cy || y === cy - 1) continue;
        add(3, y);
        add(COLS - 4, y);
      }
    }
    if (st >= 5) {
      for (const x of [6, COLS - 7]) {
        add(x, cy - 3);
        add(x, cy + 3);
      }
      for (let x = 7; x <= 10; x++) {
        add(x, 1);
        add(x, ROWS - 2);
      }
    }
  }

  function wallsForStage(st) {
    const out = [];
    const add = (x, y) => {
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS) {
        if (!out.some((w) => w.x === x && w.y === y)) out.push({ x, y });
      }
    };

    if (portrait) {
      portraitWalls(st, add);
      return out;
    }

    if (st >= 2) {
      for (let x = 9; x <= 20; x++) {
        if (x === 14 || x === 15) continue;
        add(x, 4);
        add(x, 13);
      }
    }
    if (st >= 3) {
      for (let i = 0; i < 4; i++) {
        add(3 + i, 2);
        add(3, 2 + i);
        add(26 - i, 2);
        add(26, 2 + i);
        add(3 + i, 15);
        add(3, 15 - i);
        add(26 - i, 15);
        add(26, 15 - i);
      }
    }
    if (st >= 4) {
      for (let y = 6; y <= 11; y++) {
        if (y === 8 || y === 9) continue;
        add(7, y);
        add(22, y);
      }
    }
    if (st >= 5) {
      for (let y = 7; y <= 10; y++) {
        add(14, y === 8 || y === 9 ? -1 : y);
        add(15, y === 8 || y === 9 ? -1 : y);
      }
      add(11, 7);
      add(18, 7);
      add(11, 10);
      add(18, 10);
      for (let x = 13; x <= 16; x++) {
        add(x, 1);
        add(x, 16);
      }
    }
    return out;
  }

  let snake = [];
  let prevSnake = [];
  let walls = [];
  let stage = 1;
  let dir = { x: 1, y: 0 };
  let prevDir = { x: 1, y: 0 };
  let dirQueue = []; // 2-step input queue
  let apple = null;
  let crystal = null;
  let crystalTimer = 0;
  let slowTimer = 0;
  let stageFlash = 0;
  let combo = 1;
  let maxCombo = 1;
  let comboTimer = 0;
  const COMBO_DURATION = 4.4;
  let keyBoost = false;
  let boostPointer = null; // finger holding the turbo button
  let started = false; // the snake waits for the first direction
  let pendingWalls = []; // announced walls of the next stage
  let pendingTimer = 0;
  let overTime = 0;
  let score = 0;
  let tickAcc = 0;
  let currentInterval = 0.12;
  let paused = false;
  let gameOver = false;
  let crashBump = 0;
  let shake = 0;
  let time = 0;
  let particles = [];
  let popups = [];
  let rafId = 0;
  let lastTime = 0;
  let touchStart = null;

  const boosting = () => keyBoost || boostPointer !== null;
  const turboBtn = () => ({ x: W * 0.5 - (portrait ? 130 : 110), y: H - BAR_H + 10, w: portrait ? 260 : 220, h: BAR_H - 20 });

  function isBlocked(x, y, ignoreTail = false) {
    const limit = ignoreTail ? snake.length - 1 : snake.length;
    for (let i = 0; i < limit; i++) {
      if (snake[i].x === x && snake[i].y === y) return true;
    }
    for (let i = 0; i < walls.length; i++) {
      if (walls[i].x === x && walls[i].y === y) return true;
    }
    return false;
  }

  function randomEmpty() {
    for (let tries = 0; tries < 300; tries++) {
      const p = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS),
      };
      if (
        !isBlocked(p.x, p.y) &&
        !pendingWalls.some((w) => w.x === p.x && w.y === p.y) &&
        (!apple || apple.x !== p.x || apple.y !== p.y) &&
        (!crystal || crystal.x !== p.x || crystal.y !== p.y)
      ) {
        return p;
      }
    }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!isBlocked(x, y)) return { x, y };
      }
    }
    return { x: 1, y: 1 };
  }

  function spawnBurst(gx, gy, color, count = 12) {
    const cx = gx * CELL + CELL * 0.5;
    const cy = HUD_H + gy * CELL + CELL * 0.5;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 45 + Math.random() * 115;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2.2 + Math.random() * 2.6,
        color,
        life: 0.42 + Math.random() * 0.22,
        maxLife: 0.64,
      });
    }
  }

  function addPopup(gx, gy, text, color = '#56c2f0') {
    popups.push({
      x: gx * CELL + CELL * 0.5,
      y: HUD_H + gy * CELL + 6,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  function computeInterval() {
    // The narrow portrait grid starts a touch slower
    const baseRate = Math.min(18.5, (portrait ? 6.8 : 7.8) * Math.pow(1.11, stage - 1) + score / 520);
    const rate = slowTimer > 0 ? baseRate * 0.68 : boosting() ? baseRate * 1.58 : baseRate;
    return 1 / rate;
  }

  function setupCanvas() {
    portrait = isPortrait(container);
    const touch = isTouch();
    let w;
    let h;
    let cols = 30;
    let rows = 18;
    const cell = portrait ? 24 : 28;
    const hud = portrait ? 54 : 36;
    const bar = portrait ? 92 : touch ? 80 : 0;
    if (portrait) {
      cols = 18;
      const target = (cols * cell * container.clientHeight) / Math.max(1, container.clientWidth);
      rows = Math.max(18, Math.min(28, Math.floor((target - hud - bar) / cell)));
    }
    w = cols * cell;
    h = hud + rows * cell + bar;
    if (canvas && w === W && h === H) return;
    unbindCanvas();
    COLS = cols;
    ROWS = rows;
    CELL = cell;
    HUD_H = hud;
    BAR_H = bar;
    W = w;
    H = h;
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);
  }

  function unbindCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerEnd);
    canvas.removeEventListener('pointercancel', onPointerEnd);
    canvas.remove();
    canvas = null;
  }

  function restart() {
    setupCanvas();
    started = false;
    keyBoost = false;
    boostPointer = null;
    touchStart = null;
    pendingWalls = [];
    pendingTimer = 0;
    overTime = 0;
    stage = 1;
    walls = wallsForStage(stage);
    const hx = Math.floor(COLS / 2) + (portrait ? 1 : 0);
    const hy = Math.floor(ROWS / 2);
    snake = [0, 1, 2, 3].map((i) => ({ x: hx - i, y: hy }));
    prevSnake = snake.map((s) => ({ ...s }));
    dir = { x: 1, y: 0 };
    prevDir = { x: 1, y: 0 };
    dirQueue = [];
    apple = null;
    crystal = null;
    apple = randomEmpty();
    crystalTimer = 0;
    slowTimer = 0;
    stageFlash = 0;
    combo = 1;
    maxCombo = 1;
    comboTimer = 0;
    score = 0;
    tickAcc = 0;
    currentInterval = computeInterval();
    gameOver = false;
    crashBump = 0;
    shake = 0;
    particles = [];
    popups = [];
    onScore(0);
  }

  // 2-step input queue: prevents rapid double-turn self-collision
  function queueDir(nx, ny) {
    if (paused || gameOver) return;
    if (!started) {
      // First direction starts the run. Steering "backwards" simply turns the resting snake around.
      if (nx === -dir.x && ny === -dir.y) {
        snake.reverse();
        prevSnake = snake.map((s) => ({ ...s }));
      }
      dir = { x: nx, y: ny };
      prevDir = { x: nx, y: ny };
      started = true;
      tickAcc = 0;
      sound.click();
      return;
    }
    // A full queue lets the newest input replace the second turn, so it is checked against the first
    const full = dirQueue.length >= 2;
    const ref = full ? dirQueue[0] : dirQueue[dirQueue.length - 1] || dir;
    if (nx === ref.x && ny === ref.y) return;
    if (nx === -ref.x && ny === -ref.y) return;
    if (full) dirQueue[1] = { x: nx, y: ny };
    else dirQueue.push({ x: nx, y: ny });
  }

  function step() {
    prevDir = { ...dir };
    if (dirQueue.length > 0) {
      dir = dirQueue.shift();
    }

    const head = {
      x: (snake[0].x + dir.x + COLS) % COLS,
      y: (snake[0].y + dir.y + ROWS) % ROWS,
    };

    const willEatApple = apple && head.x === apple.x && head.y === apple.y;
    const willEatGold = crystal && head.x === crystal.x && head.y === crystal.y && crystal.kind === 'gold';

    // Tail vacates its cell unless the snake grows this tick
    if (isBlocked(head.x, head.y, !willEatApple && !willEatGold)) {
      prevSnake = snake.map((s) => ({ ...s }));
      gameOver = true;
      crashBump = 0.42;
      shake = 7;
      spawnBurst(head.x, head.y, '#f87171', 18);
      sound.hit?.();
      sound.gameover?.();
      return;
    }

    prevSnake = snake.map((s) => ({ ...s }));
    snake.unshift(head);

    if (willEatApple) {
      if (comboTimer > 0) {
        combo = Math.min(6, combo + 1);
      } else {
        combo = 1;
      }
      maxCombo = Math.max(maxCombo, combo);
      comboTimer = COMBO_DURATION;

      const pts = 10 * stage * combo;
      score += pts;
      spawnBurst(head.x, head.y, '#fb7185', 14);
      addPopup(head.x, head.y, combo > 1 ? `+${pts} ×${combo}` : `+${pts}`, combo > 1 ? '#fbbf24' : '#fda4af');

      // Ensure prevSnake matches new snake length so tail stays anchored smoothly
      prevSnake.push({ ...prevSnake[prevSnake.length - 1] });

      const newStage = Math.min(5, 1 + Math.floor(score / 180));
      if (newStage > stage) {
        stage = newStage;
        stageFlash = 1.1;
        // New walls are announced first and only turn solid after a short warning
        pendingWalls = wallsForStage(stage).filter(
          (w) =>
            !walls.some((o) => o.x === w.x && o.y === w.y) &&
            !(crystal && crystal.x === w.x && crystal.y === w.y),
        );
        pendingTimer = 2;
        addPopup(head.x, Math.max(1, head.y - 1), `STUFE ${stage}!`, '#56c2f0');
        sound.powerup?.();
      } else if (combo >= 3 && sound.clearLine) {
        sound.clearLine(combo);
      } else {
        sound.score?.();
      }

      onScore(score);
      apple = randomEmpty();

      if (!crystal && Math.random() < 0.36) {
        crystal = {
          ...randomEmpty(),
          kind: Math.random() < 0.42 ? 'slow' : 'gold',
        };
        crystalTimer = 8.0;
      }
    } else if (crystal && head.x === crystal.x && head.y === crystal.y) {
      if (crystal.kind === 'slow') {
        slowTimer = 6.5;
        const pts = 30 * combo;
        score += pts;
        snake.pop();
        spawnBurst(head.x, head.y, '#38bdf8', 16);
        addPopup(head.x, head.y, `CHRONO +${pts}`, '#38bdf8');
      } else {
        const pts = 55 * combo;
        score += pts;
        prevSnake.push({ ...prevSnake[prevSnake.length - 1] });
        comboTimer = Math.max(comboTimer, COMBO_DURATION * 0.85);
        spawnBurst(head.x, head.y, '#fbbf24', 18);
        addPopup(head.x, head.y, `GOLD +${pts}`, '#fbbf24');
      }
      onScore(score);
      sound.powerup?.();
      crystal = null;
    } else {
      snake.pop();
    }
  }

  function update(dt) {
    if (paused) return;
    time += dt;
    if (gameOver) overTime += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (stageFlash > 0) stageFlash = Math.max(0, stageFlash - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-5.5 * dt);
      p.vy *= Math.exp(-5.5 * dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y -= 24 * dt;
      p.life -= dt;
      if (p.life <= 0) popups.splice(i, 1);
    }

    if (!started || gameOver) return;

    if (pendingWalls.length) {
      pendingTimer -= dt;
      if (pendingTimer <= 0) solidifyWalls();
    }

    if (crystal) {
      crystalTimer -= dt;
      if (crystalTimer <= 0) crystal = null;
    }
    if (slowTimer > 0) slowTimer = Math.max(0, slowTimer - dt);
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - dt);
      if (comboTimer === 0) combo = 1;
    }

    currentInterval = computeInterval();
    tickAcc += dt;
    while (tickAcc >= currentInterval) {
      tickAcc -= currentInterval;
      step();
      currentInterval = computeInterval();
      if (gameOver) {
        tickAcc = 0;
        break;
      }
    }
  }

  // Cells occupied by the snake, an item or right in front of the head stay open
  function solidifyWalls() {
    const head = snake[0];
    for (const w of pendingWalls) {
      if (snake.some((s) => s.x === w.x && s.y === w.y)) continue;
      if (apple && apple.x === w.x && apple.y === w.y) continue;
      if (crystal && crystal.x === w.x && crystal.y === w.y) continue;
      const dx = Math.min(Math.abs(w.x - head.x), COLS - Math.abs(w.x - head.x));
      const dy = Math.min(Math.abs(w.y - head.y), ROWS - Math.abs(w.y - head.y));
      if (dx + dy <= 3) continue;
      walls.push(w);
    }
    pendingWalls = [];
    sound.click();
  }

  function interpCoord(prev, curr, max, t) {
    let d = curr - prev;
    if (d > 1) d -= max;
    else if (d < -1) d += max;
    const raw = prev + d * t;
    return {
      raw,
      wrapped: ((raw % max) + max) % max,
      wrappedEdge: Math.abs(curr - prev) > 1,
    };
  }

  function draw() {
    const boost = boosting();
    ctx.save();
    if (shake > 0.1 && !paused) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Playfield background
    ctx.fillStyle = '#081015';
    ctx.fillRect(0, 0, W, H);
    const fieldB = HUD_H + ROWS * CELL;

    // Subtle checker & calibrated grid
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.014)';
          ctx.fillRect(x * CELL, HUD_H + y * CELL, CELL, CELL);
        }
      }
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += CELL) {
      ctx.beginPath();
      ctx.moveTo(x, HUD_H);
      ctx.lineTo(x, fieldB);
      ctx.stroke();
    }
    for (let y = HUD_H; y <= fieldB; y += CELL) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    if (stageFlash > 0) {
      ctx.fillStyle = `rgba(94, 234, 212, ${stageFlash * 0.09})`;
      ctx.fillRect(0, HUD_H, W, fieldB - HUD_H);
    }

    // Announced walls of the next stage (not solid yet)
    if (pendingWalls.length) {
      ctx.strokeStyle = STAGE_COLORS[Math.min(STAGE_COLORS.length - 1, stage - 1)];
      ctx.globalAlpha = 0.4 + 0.4 * Math.abs(Math.sin(time * 7));
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      for (const w of pendingWalls) {
        ctx.strokeRect(w.x * CELL + 3.5, HUD_H + w.y * CELL + 3.5, CELL - 7, CELL - 7);
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // 3D Beveled Stage Walls
    const wallTint = STAGE_COLORS[Math.min(STAGE_COLORS.length - 1, stage - 1)];
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      drawBevelBlock(
        ctx,
        w.x * CELL + 1.5,
        HUD_H + w.y * CELL + 1.5,
        CELL - 3,
        CELL - 3,
        '#243042',
        5,
        3
      );
      // Stage-colored top accent rivet
      ctx.fillStyle = wallTint;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.roundRect(w.x * CELL + 7, HUD_H + w.y * CELL + 7, CELL - 14, 3, 1.5);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 3D Shaded Apple with subtle bob & leaf
    if (apple) {
      const pulse = 1 + Math.sin(time * 5.2) * 0.06;
      const ax = apple.x * CELL + CELL * 0.5;
      const ay = HUD_H + apple.y * CELL + CELL * 0.5;
      const ar = CELL * 0.37 * pulse;

      // Soft ambient glow
      const glow = ctx.createRadialGradient(ax, ay, 2, ax, ay, CELL * 0.85);
      glow.addColorStop(0, 'rgba(244, 63, 94, 0.30)');
      glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ax, ay, CELL * 0.85, 0, Math.PI * 2);
      ctx.fill();

      draw3DSphere(ctx, ax, ay, ar, '#f43f5e', 3);

      // Emerald leaf stem
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.ellipse(ax + 3, ay - ar + 1, 4.2, 2.1, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D Shaded Bonus Gold / Chrono-Slow Crystal
    if (crystal) {
      const blink = crystalTimer < 2.0 ? 0.55 + 0.45 * Math.sin(time * 18) : 1;
      const pulse = 1 + Math.sin(time * 7.0) * 0.08;
      const cx = crystal.x * CELL + CELL * 0.5;
      const cy = HUD_H + crystal.y * CELL + CELL * 0.5;
      const cr = CELL * 0.39 * pulse;
      const col = crystal.kind === 'slow' ? '#38bdf8' : '#fbbf24';

      ctx.save();
      ctx.globalAlpha = blink;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL * 0.95);
      glow.addColorStop(0, crystal.kind === 'slow' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(251, 191, 36, 0.36)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, CELL * 0.95, 0, Math.PI * 2);
      ctx.fill();

      draw3DSphere(ctx, cx, cy, cr, col, 3);

      // Orbiting halo ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, cr + 3.2, time * 3.5, time * 3.5 + Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    }

    // Sub-cell interpolation factor t in [0, 1]
    const t = gameOver
      ? crashBump
      : Math.max(0, Math.min(1, currentInterval > 0 ? tickAcc / currentInterval : 1));

    // Compute smooth interpolated segment centers
    const pts = [];
    for (let i = 0; i < snake.length; i++) {
      const curr = snake[i];
      const prev = prevSnake[i] || curr;
      if (gameOver && i === 0) {
        const bx = ((curr.x + dir.x * crashBump) % COLS + COLS) % COLS;
        const by = ((curr.y + dir.y * crashBump) % ROWS + ROWS) % ROWS;
        pts.push({
          x: bx * CELL + CELL * 0.5,
          y: HUD_H + by * CELL + CELL * 0.5,
          wrapped: false,
        });
      } else {
        const ix = interpCoord(prev.x, curr.x, COLS, t);
        const iy = interpCoord(prev.y, curr.y, ROWS, t);
        pts.push({
          x: ix.wrapped * CELL + CELL * 0.5,
          y: HUD_H + iy.wrapped * CELL + CELL * 0.5,
          wrapped: ix.wrappedEdge || iy.wrappedEdge,
        });
      }
    }

    // Turbo aura trail when boosting
    if (boost && !gameOver) {
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const ratio = 1 - i / Math.max(1, pts.length);
        ctx.fillStyle = `rgba(94, 234, 212, ${0.14 * ratio})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, CELL * (0.42 + 0.16 * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw smooth connecting capsules + 3D shaded segments back-to-front (tail -> head)
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      const frac = i / Math.max(1, pts.length - 1);
      const r = i === 0 ? CELL * 0.44 : CELL * (0.41 - frac * 0.13);

      const hueColor =
        i === 0
          ? '#7be4d4'
          : slowTimer > 0
          ? i % 2 === 0
            ? '#38bdf8'
            : '#0ea5e9'
          : boost
          ? i % 2 === 0
            ? '#5eead4'
            : '#2dd4bf'
          : i % 2 === 0
          ? '#2dd4bf'
          : '#14b8a6';

      // Connect smoothly to next closer-to-head segment if no screen-edge wrap between them
      if (i > 0) {
        const prevPt = pts[i - 1];
        const dist = Math.hypot(prevPt.x - p.x, prevPt.y - p.y);
        if (dist < CELL * 1.65) {
          const midX = (p.x + prevPt.x) * 0.5;
          const midY = (p.y + prevPt.y) * 0.5;
          draw3DSphere(ctx, midX, midY, r * 0.96, hueColor, 2);
        }
      }

      draw3DSphere(ctx, p.x, p.y, r, hueColor, i === 0 ? 3.5 : 2.5);
    }

    // Expressive smooth-turning eyes on head
    if (pts.length > 0) {
      const headPt = pts[0];
      const blend = Math.min(1, t * 2.2);
      let lx = prevDir.x + (dir.x - prevDir.x) * blend;
      let ly = prevDir.y + (dir.y - prevDir.y) * blend;
      const len = Math.hypot(lx, ly) || 1;
      lx /= len;
      ly /= len;
      const px = -ly;
      const py = lx;

      const eyeFwd = 4.5;
      const eyeSide = 4.6;
      for (const s of [-1, 1]) {
        const ex = headPt.x + lx * eyeFwd + px * eyeSide * s;
        const ey = headPt.y + ly * eyeFwd + py * eyeSide * s;
        ctx.fillStyle = '#091216';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lx * 0.7 - 0.5, ey + ly * 0.7 - 0.5, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score / stage popups
    ctx.textAlign = 'center';
    ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (let i = 0; i < popups.length; i++) {
      const p = popups[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, Math.max(46, Math.min(W - 46, p.x)), Math.max(HUD_H + 16, p.y));
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Top Machined HUD Header Bar
    ctx.fillStyle = '#0d141c';
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HUD_H - 0.5);
    ctx.lineTo(W, HUD_H - 0.5);
    ctx.stroke();

    // Stage badge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.beginPath();
    ctx.roundRect(10, 6, portrait ? 96 : 86, 24, 6);
    ctx.fill();
    ctx.fillStyle = wallTint === '#334155' ? '#56c2f0' : wallTint;
    ctx.font = `700 ${portrait ? 13 : 12}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`STUFE ${stage}/5`, portrait ? 19 : 20, 22.5);

    // Length, goal & status
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 ${portrait ? 13 : 12}px system-ui, -apple-system, sans-serif`;
    const statusTag = slowTimer > 0 ? ' · CHRONO' : boost ? ' · TURBO' : '';
    const goal = stage < 5 ? ` · Stufe ${stage + 1} ab ${stage * 180}` : '';
    if (portrait) ctx.fillText(`Länge ${snake.length}${goal}${statusTag}`, 10, 46);
    else ctx.fillText(`Länge ${snake.length}${goal}${statusTag}`, 108, 22);

    // Combo Multiplier Bar (center)
    const barW = 160;
    const barH = portrait ? 8 : 10;
    const barX = portrait ? 128 : (W - barW) * 0.5 + 40;
    const barY = portrait ? 22 : 17;
    const comboRatio = comboTimer > 0 ? comboTimer / COMBO_DURATION : 0;

    ctx.textAlign = 'center';
    ctx.font = `700 ${portrait ? 13 : 11}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = combo > 1 ? '#fbbf24' : '#64748b';
    ctx.fillText(`COMBO ×${combo}`, barX + barW / 2, portrait ? 17 : 13);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 4);
    ctx.fill();

    if (comboRatio > 0) {
      ctx.fillStyle = comboRatio > 0.3 ? '#fbbf24' : '#f43f5e';
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(8, barW * comboRatio), barH, 4);
      ctx.fill();
    }

    // Score & Best (right)
    ctx.textAlign = 'right';
    ctx.font = `700 ${portrait ? 16 : 13}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(`${score.toLocaleString('de-DE')} Punkte`, W - 12, portrait ? 23 : 22);
    ctx.textAlign = 'left';

    // Turbo button strip
    if (BAR_H > 0) {
      ctx.fillStyle = '#0d141c';
      ctx.fillRect(0, fieldB, W, BAR_H);
      const b = turboBtn();
      drawBevelBlock(ctx, b.x, b.y + (boost ? 2 : 0), b.w, b.h, boost ? '#0f766e' : '#1c2938', 12, boost ? 1 : 3);
      ctx.fillStyle = boost ? '#ccfbf1' : '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.font = '700 17px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('TURBO (HALTEN)', W / 2, b.y + b.h / 2 + 6 + (boost ? 2 : 0));
      ctx.textAlign = 'left';
    }

    if (!started && !gameOver) {
      // Ready card sits above the snake so the start position stays visible
      const cw = 340;
      const cy = HUD_H + ROWS * CELL * 0.14;
      const cx = (W - cw) / 2;
      ctx.fillStyle = 'rgba(24, 25, 28, 0.94)';
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, 86, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef0f5';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('Turbo Snake', W / 2, cy + 36);
      ctx.fillStyle = '#8e929c';
      ctx.font = '400 13.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(isTouch() ? 'Wischen, um loszufahren' : 'Pfeiltasten oder WASD starten · Shift = Turbo', W / 2, cy + 64);
      ctx.textAlign = 'left';
    }

    if (gameOver) {
      drawOverlayCard(ctx, W, H, {
        title: 'Runde vorbei',
        subtitle: `${score.toLocaleString('de-DE')} Punkte · Stufe ${stage} · ×${maxCombo}`,
        hint: isTouch() ? 'Tippen für Neustart' : 'Leertaste, Enter oder Klick für Neustart',
        accent: '#56c2f0',
      });
    }

    ctx.restore();
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onKeyDown = (e) => {
    if (paused) return;
    const k = e.key.toLowerCase();
    if (k === 'shift') keyBoost = true;
    if (k === 'arrowleft' || k === 'a') {
      e.preventDefault();
      queueDir(-1, 0);
    } else if (k === 'arrowright' || k === 'd') {
      e.preventDefault();
      queueDir(1, 0);
    } else if (k === 'arrowup' || k === 'w') {
      e.preventDefault();
      queueDir(0, -1);
    } else if (k === 'arrowdown' || k === 's') {
      e.preventDefault();
      queueDir(0, 1);
    } else if (gameOver && (k === ' ' || k === 'enter')) {
      e.preventDefault();
      if (overTime > 0.6) restart();
    }
  };

  const onKeyUp = (e) => {
    if (e.key.toLowerCase() === 'shift') keyBoost = false;
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    if (paused) return;
    if (gameOver) {
      if (overTime > 0.6) restart();
      return;
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    const pt = pointerToCanvas(e, canvas, W, H);
    if (BAR_H > 0 && pt.y >= H - BAR_H) {
      const b = turboBtn();
      if (pt.x >= b.x - 10 && pt.x <= b.x + b.w + 10) boostPointer = e.pointerId;
      return;
    }
    touchStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  // Turn as soon as the finger has travelled far enough, then re-anchor so swipes can be chained
  const onPointerMove = (e) => {
    if (!touchStart || e.pointerId !== touchStart.id || paused) return;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    touchStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0);
    else queueDir(0, dy > 0 ? 1 : -1);
  };

  const onPointerEnd = (e) => {
    if (e.pointerId === boostPointer) boostPointer = null;
    if (touchStart && e.pointerId === touchStart.id) touchStart = null;
  };

  const onBlur = () => {
    keyBoost = false;
    boostPointer = null;
    touchStart = null;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) onBlur();
      else lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      unbindCanvas();
    },
  };
}
