// Gravity Flip — Fixed-timestep deterministic runner with zones, parallax pillars & double-gate patterns
export function mountGravityFlip(container, { onScore, sound }) {
  const W = 740;
  const H = 400;
  const FLOOR_H = 36;
  const PLAYER_X = 132;
  const PLAYER_SIZE = 28;
  const MIN_Y = FLOOR_H;
  const MAX_Y = H - FLOOR_H - PLAYER_SIZE;
  const CORRIDOR_TRAVEL = MAX_Y - MIN_Y;

  const FIXED_DT = 1 / 120;
  const GRAVITY = 2700;
  const LAUNCH_VY = 265;
  const MAX_VY = 940;
  const COYOTE_TIME = 0.09;
  const BUFFER_TIME = 0.12;
  const START_SPEED = 295;
  const MAX_SPEED = 620;
  const HITBOX_INSET = 4;
  const FLIP_CROSS_TIME = 0.39;

  const ZONES = [
    { accent: '#5eead4', bg: '#0c1018', wall: '#f43f5e' },
    { accent: '#fbbf24', bg: '#14120c', wall: '#fb7185' },
    { accent: '#a78bfa', bg: '#100c1a', wall: '#fb923c' },
    { accent: '#38bdf8', bg: '#0a131c', wall: '#ef4444' },
  ];

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let y = MAX_Y;
  let vy = 0;
  let gravDir = 1;
  let grounded = true;
  let coyoteTimer = COYOTE_TIME;
  let bufferTimer = 0;

  let speed = START_SPEED;
  let distance = 0;
  let bonus = 0;
  let score = 0;
  let zone = 1;
  let lastSide = 'bottom';
  let nextWallX = W + 220;

  let walls = [];
  let coins = [];
  let dust = [];
  let pillars = [];

  let squashX = 1;
  let squashY = 1;
  let shake = 0;
  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  pillars = Array.from({ length: 10 }, (_, i) => ({
    x: i * 110,
    w: 22 + Math.random() * 26,
  }));

  function spawnLandingDust(isCeiling) {
    const baseY = isCeiling ? FLOOR_H : H - FLOOR_H;
    const dirY = isCeiling ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      dust.push({
        x: PLAYER_X + PLAYER_SIZE * (0.2 + Math.random() * 0.6),
        y: baseY,
        vx: -speed * 0.32 + (Math.random() - 0.5) * 90,
        vy: dirY * (30 + Math.random() * 75),
        life: 0.24 + Math.random() * 0.1,
        maxLife: 0.34,
        size: 3 + Math.random() * 2,
      });
    }
  }

  function queueFlip() {
    if (gameOver) { restart(); return; }
    if (paused) return;
    if (!started) started = true;
    bufferTimer = BUFFER_TIME;
  }

  function executeFlip() {
    gravDir *= -1;
    vy = gravDir * LAUNCH_VY;
    grounded = false;
    coyoteTimer = 0;
    bufferTimer = 0;
    squashX = 0.78;
    squashY = 1.24;
    sound.jump();
  }

  function scheduleNextWall() {
    const side = Math.random() < 0.72 ? (lastSide === 'top' ? 'bottom' : 'top') : lastSide;
    lastSide = side;

    const wallW = 28;
    const isGate = zone >= 2 && Math.random() < Math.min(0.45, 0.18 + zone * 0.06);

    if (isGate) {
      // Paired ceiling + floor gate with wide guaranteed passage
      const gapH = Math.max(108, 152 - zone * 8);
      const topH = 44 + Math.floor(Math.random() * (H - FLOOR_H * 2 - gapH - 88));
      const botY = FLOOR_H + topH + gapH;
      const botH = H - FLOOR_H - botY;
      walls.push({ x: nextWallX, y: FLOOR_H, w: wallW, h: topH });
      walls.push({ x: nextWallX, y: botY, w: wallW, h: botH });
      coins.push({ x: nextWallX + wallW / 2, y: FLOOR_H + topH + gapH / 2, r: 8 });
    } else {
      const minH = Math.round(CORRIDOR_TRAVEL * 0.3);
      const maxH = Math.round(CORRIDOR_TRAVEL * 0.56);
      const wallH = minH + Math.floor(Math.random() * (maxH - minH + 1));
      const wallY = side === 'top' ? FLOOR_H : H - FLOOR_H - wallH;
      walls.push({ x: nextWallX, y: wallY, w: wallW, h: wallH });
      if (Math.random() < 0.8) {
        coins.push({
          x: nextWallX + wallW / 2,
          y: side === 'top' ? H - FLOOR_H - 32 : FLOOR_H + 32,
          r: 8,
        });
      }
    }

    const diff = Math.min(1, zone / 8);
    const reactionMargin = Math.max(0.14, 0.34 - diff * 0.18);
    const minGap = speed * (FLIP_CROSS_TIME + reactionMargin);
    const extraGap = (1 - diff * 0.45) * (35 + Math.random() * 125);
    nextWallX += wallW + minGap + extraGap;
  }

  function restart() {
    y = MAX_Y;
    vy = 0;
    gravDir = 1;
    grounded = true;
    coyoteTimer = COYOTE_TIME;
    bufferTimer = 0;
    speed = START_SPEED;
    distance = 0;
    bonus = 0;
    score = 0;
    zone = 1;
    lastSide = 'bottom';
    walls = [];
    coins = [];
    dust = [];
    squashX = 1;
    squashY = 1;
    shake = 0;
    nextWallX = W + 190;
    started = false;
    gameOver = false;
    accumulator = 0;
    for (let i = 0; i < 4; i++) scheduleNextWall();
    onScore(0);
  }

  function physicsStep(dt) {
    squashX += (1 - squashX) * Math.min(1, dt * 16);
    squashY += (1 - squashY) * Math.min(1, dt * 16);
    shake = Math.max(0, shake - dt * 26);

    if (!started || gameOver) return;

    // Exponential speed progression
    speed = Math.min(MAX_SPEED, speed + dt * (8 + speed * 0.008));
    distance += speed * dt;
    const prevZone = zone;
    zone = 1 + Math.floor(score / 180);
    if (zone > prevZone) sound.powerup();

    score = Math.floor(distance / 26) + bonus;
    onScore(score);

    if (grounded) coyoteTimer = COYOTE_TIME;
    else coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (bufferTimer > 0) {
      bufferTimer = Math.max(0, bufferTimer - dt);
      if (coyoteTimer > 0) executeFlip();
    }

    vy += gravDir * GRAVITY * dt;
    if (vy > MAX_VY) vy = MAX_VY;
    if (vy < -MAX_VY) vy = -MAX_VY;
    y += vy * dt;

    const wasGrounded = grounded;
    if (y >= MAX_Y) {
      y = MAX_Y; vy = 0; grounded = gravDir === 1;
      if (grounded && !wasGrounded) { squashX = 1.22; squashY = 0.8; spawnLandingDust(false); }
    } else if (y <= MIN_Y) {
      y = MIN_Y; vy = 0; grounded = gravDir === -1;
      if (grounded && !wasGrounded) { squashX = 1.22; squashY = 0.8; spawnLandingDust(true); }
    } else {
      grounded = false;
    }

    const dx = speed * dt;
    nextWallX -= dx;
    for (const p of pillars) {
      p.x -= dx * 0.25;
      if (p.x + p.w < -10) p.x = W + 60 + Math.random() * 80;
    }
    for (const w of walls) w.x -= dx;
    for (const c of coins) c.x -= dx;
    while (nextWallX < W + 340) scheduleNextWall();

    const pL = PLAYER_X + HITBOX_INSET;
    const pR = PLAYER_X + PLAYER_SIZE - HITBOX_INSET;
    const pT = y + HITBOX_INSET;
    const pB = y + PLAYER_SIZE - HITBOX_INSET;

    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i];
      if (pR > w.x && pL < w.x + w.w && pB > w.y && pT < w.y + w.h) {
        gameOver = true;
        shake = 10;
        sound.gameover();
        return;
      }
      if (w.x + w.w < -40) walls.splice(i, 1);
    }

    const pCX = PLAYER_X + PLAYER_SIZE / 2;
    const pCY = y + PLAYER_SIZE / 2;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (Math.hypot(c.x - pCX, c.y - pCY) <= c.r + PLAYER_SIZE * 0.52) {
        bonus += 15;
        score = Math.floor(distance / 26) + bonus;
        onScore(score);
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

  function draw() {
    const zPal = ZONES[(zone - 1) % ZONES.length];
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.fillStyle = zPal.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle parallax background pillars
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (const p of pillars) {
      ctx.fillRect(p.x, FLOOR_H, p.w, H - FLOOR_H * 2);
    }

    // Floor & ceiling
    ctx.fillStyle = '#181e29';
    ctx.fillRect(0, 0, W, FLOOR_H);
    ctx.fillRect(0, H - FLOOR_H, W, FLOOR_H);
    ctx.fillStyle = gravDir === -1 ? zPal.accent : '#2f394a';
    ctx.fillRect(0, FLOOR_H - 2, W, 2);
    ctx.fillStyle = gravDir === 1 ? zPal.accent : '#2f394a';
    ctx.fillRect(0, H - FLOOR_H, W, 2);

    // Walls
    ctx.fillStyle = zPal.wall;
    for (const w of walls) {
      ctx.fillRect(Math.round(w.x), Math.round(w.y), w.w, w.h);
    }

    // Coins
    ctx.fillStyle = '#fbbf24';
    for (const c of coins) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dust
    for (const p of dust) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.65;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Player
    const drawW = PLAYER_SIZE * squashX;
    const drawH = PLAYER_SIZE * squashY;
    const drawX = PLAYER_X + (PLAYER_SIZE - drawW) / 2;
    const drawY = gravDir === 1 ? y + (PLAYER_SIZE - drawH) : y;

    ctx.fillStyle = grounded ? zPal.accent : '#f1f5f9';
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, 5);
    ctx.fill();

    // Direction chevron
    ctx.fillStyle = '#0d1117';
    const cx = drawX + drawW / 2;
    const cy = drawY + drawH / 2;
    ctx.beginPath();
    if (gravDir === 1) {
      ctx.moveTo(cx - 5, cy - 2); ctx.lineTo(cx + 5, cy - 2); ctx.lineTo(cx, cy + 4);
    } else {
      ctx.moveTo(cx - 5, cy + 2); ctx.lineTo(cx + 5, cy + 2); ctx.lineTo(cx, cy - 4);
    }
    ctx.closePath();
    ctx.fill();

    // Zone indicator
    ctx.fillStyle = 'rgba(241,245,249,0.8)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`Zone ${zone}`, 18, 22);

    if (!started && !gameOver) {
      ctx.fillStyle = 'rgba(10,12,18,0.5)';
      ctx.fillRect(0, FLOOR_H, W, H - FLOOR_H * 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('Leertaste oder Klick zum Starten', W / 2, H / 2 + 6);
      ctx.textAlign = 'left';
    }

    if (gameOver) {
      ctx.fillStyle = 'rgba(9,11,15,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.fillText('Vorbei', W / 2, H / 2 - 18);
      ctx.fillStyle = zPal.accent;
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score} · Zone ${zone}`, W / 2, H / 2 + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText('Leertaste oder Klick für Neustart', W / 2, H / 2 + 48);
      ctx.textAlign = 'left';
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
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onKeyDown = (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'w' || k === 's') {
      e.preventDefault();
      queueFlip();
    }
  };
  const onPointerDown = (e) => { e.preventDefault(); queueFlip(); };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; if (!paused) lastTime = 0; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
