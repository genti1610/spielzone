// Gravity Flip — Fixed-timestep deterministic gravity-switch runner
export function mountGravityFlip(container, { onScore, sound }) {
  const W = 720;
  const H = 400;
  const FLOOR_H = 36;
  const PLAYER_X = 128;
  const PLAYER_SIZE = 28;
  const MIN_Y = FLOOR_H;
  const MAX_Y = H - FLOOR_H - PLAYER_SIZE;
  const CORRIDOR_TRAVEL = MAX_Y - MIN_Y;

  // Deterministic physics constants
  const FIXED_DT = 1 / 120;
  const GRAVITY = 2600;       // px/s²
  const LAUNCH_VY = 260;      // instant snap off the surface
  const MAX_VY = 920;         // terminal velocity cap
  const COYOTE_TIME = 0.09;   // forgiving late-flip window after leaving ground
  const BUFFER_TIME = 0.12;   // forgiving early-flip window before landing
  const START_SPEED = 290;
  const MAX_SPEED = 520;
  const HITBOX_INSET = 4;     // small fair margin inside visual rectangle

  // Exact time to cross from floor to ceiling under these constants:
  // s = v0*t + 0.5*a*t^2  (simplified with cap fallback ~0.39s)
  const FLIP_CROSS_TIME = 0.40;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let y = MAX_Y;
  let vy = 0;
  let gravDir = 1; // 1 = down (floor), -1 = up (ceiling)
  let grounded = true;
  let coyoteTimer = COYOTE_TIME;
  let bufferTimer = 0;

  let speed = START_SPEED;
  let distance = 0;
  let bonus = 0;
  let score = 0;
  let lastSide = 'bottom';
  let nextWallX = W + 220;

  let walls = [];
  let coins = [];
  let dust = [];

  let squashX = 1;
  let squashY = 1;
  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  function spawnLandingDust(posY, isCeiling) {
    const baseY = isCeiling ? FLOOR_H : H - FLOOR_H;
    const dirY = isCeiling ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      dust.push({
        x: PLAYER_X + PLAYER_SIZE * (0.2 + Math.random() * 0.6),
        y: baseY,
        vx: -speed * 0.35 + (Math.random() - 0.5) * 90,
        vy: dirY * (30 + Math.random() * 75),
        life: 0.22 + Math.random() * 0.12,
        maxLife: 0.34,
        size: 3 + Math.random() * 2,
      });
    }
  }

  function queueFlip() {
    if (gameOver) {
      restart();
      return;
    }
    if (paused) return;
    if (!started) {
      started = true;
    }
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
    // Alternate sides often, occasionally repeat same side for rhythm
    const flipSide = Math.random() < 0.72;
    const side = flipSide ? (lastSide === 'top' ? 'bottom' : 'top') : lastSide;
    lastSide = side;

    const wallW = 28;
    // Height strictly capped so player always has a clear wide opening
    const minH = Math.round(CORRIDOR_TRAVEL * 0.28);
    const maxH = Math.round(CORRIDOR_TRAVEL * 0.52);
    const wallH = minH + Math.floor(Math.random() * (maxH - minH + 1));

    const wallY = side === 'top' ? FLOOR_H : H - FLOOR_H - wallH;
    walls.push({ x: nextWallX, y: wallY, w: wallW, h: wallH, side });

    // Place coin cleanly in the open lane, aligned with the opposite surface
    if (Math.random() < 0.75) {
      coins.push({
        x: nextWallX + wallW / 2,
        y: side === 'top' ? H - FLOOR_H - 32 : FLOOR_H + 32,
        r: 8,
      });
    }

    // Mathematically guaranteed clearable spacing based on current speed
    const reactionMargin = Math.max(0.18, 0.34 - (speed - START_SPEED) / 1400);
    const minGap = speed * (FLIP_CROSS_TIME + reactionMargin);
    const extraGap = 40 + Math.random() * 140;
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
    lastSide = 'bottom';
    walls = [];
    coins = [];
    dust = [];
    squashX = 1;
    squashY = 1;
    nextWallX = W + 180;
    started = false;
    gameOver = false;
    accumulator = 0;

    // Pre-populate upcoming walls cleanly
    for (let i = 0; i < 4; i++) scheduleNextWall();
    onScore(0);
  }

  function physicsStep(dt) {
    // Relax squash-and-stretch smoothly back to 1
    squashX += (1 - squashX) * Math.min(1, dt * 16);
    squashY += (1 - squashY) * Math.min(1, dt * 16);

    if (!started || gameOver) return;

    // Gradual, predictable speed progression
    speed = Math.min(MAX_SPEED, speed + dt * 7.5);
    distance += speed * dt;
    score = Math.floor(distance / 28) + bonus;
    onScore(score);

    // Coyote & buffer timers
    if (grounded) {
      coyoteTimer = COYOTE_TIME;
    } else {
      coyoteTimer = Math.max(0, coyoteTimer - dt);
    }
    if (bufferTimer > 0) {
      bufferTimer = Math.max(0, bufferTimer - dt);
      if (coyoteTimer > 0) {
        executeFlip();
      }
    }

    // Vertical gravity integration with hard terminal velocity
    vy += gravDir * GRAVITY * dt;
    if (vy > MAX_VY) vy = MAX_VY;
    if (vy < -MAX_VY) vy = -MAX_VY;
    y += vy * dt;

    // Floor / ceiling collision & clean landing state
    const wasGrounded = grounded;
    if (y >= MAX_Y) {
      y = MAX_Y;
      vy = 0;
      grounded = gravDir === 1;
      if (grounded && !wasGrounded) {
        squashX = 1.22;
        squashY = 0.8;
        spawnLandingDust(y, false);
      }
    } else if (y <= MIN_Y) {
      y = MIN_Y;
      vy = 0;
      grounded = gravDir === -1;
      if (grounded && !wasGrounded) {
        squashX = 1.22;
        squashY = 0.8;
        spawnLandingDust(y, true);
      }
    } else {
      grounded = false;
    }

    // Scroll world
    const dx = speed * dt;
    nextWallX -= dx;
    for (const w of walls) w.x -= dx;
    for (const c of coins) c.x -= dx;

    while (nextWallX < W + 320) {
      scheduleNextWall();
    }

    // Player forgiving hitbox
    const pL = PLAYER_X + HITBOX_INSET;
    const pR = PLAYER_X + PLAYER_SIZE - HITBOX_INSET;
    const pT = y + HITBOX_INSET;
    const pB = y + PLAYER_SIZE - HITBOX_INSET;

    // Wall collision & cleanup
    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i];
      if (pR > w.x && pL < w.x + w.w && pB > w.y && pT < w.y + w.h) {
        gameOver = true;
        sound.gameover();
        return;
      }
      if (w.x + w.w < -40) {
        walls.splice(i, 1);
      }
    }

    // Coin pickup & cleanup
    const pCX = PLAYER_X + PLAYER_SIZE / 2;
    const pCY = y + PLAYER_SIZE / 2;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (Math.hypot(c.x - pCX, c.y - pCY) <= c.r + PLAYER_SIZE * 0.52) {
        bonus += 15;
        score = Math.floor(distance / 28) + bonus;
        onScore(score);
        sound.score();
        coins.splice(i, 1);
      } else if (c.x < -30) {
        coins.splice(i, 1);
      }
    }

    // Dust particles
    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) dust.splice(i, 1);
    }
  }

  function draw() {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, W, H);

    // Subtle corridor guide lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    const midY = H / 2;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(W, midY);
    ctx.stroke();

    // Floor & ceiling
    ctx.fillStyle = '#1b212c';
    ctx.fillRect(0, 0, W, FLOOR_H);
    ctx.fillRect(0, H - FLOOR_H, W, FLOOR_H);
    ctx.fillStyle = gravDir === -1 ? '#5eead4' : '#323c4e';
    ctx.fillRect(0, FLOOR_H - 2, W, 2);
    ctx.fillStyle = gravDir === 1 ? '#5eead4' : '#323c4e';
    ctx.fillRect(0, H - FLOOR_H, W, 2);

    // Walls
    ctx.fillStyle = '#e05d6f';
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

    // Landing dust
    for (const p of dust) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.65;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Player with clean squash & stretch anchored at contact edge
    const drawW = PLAYER_SIZE * squashX;
    const drawH = PLAYER_SIZE * squashY;
    const drawX = PLAYER_X + (PLAYER_SIZE - drawW) / 2;
    const drawY = gravDir === 1 ? y + (PLAYER_SIZE - drawH) : y;

    ctx.fillStyle = grounded ? '#5eead4' : '#e4e4e7';
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, 4);
    ctx.fill();

    // Small direction chevron inside player so gravity polarity is unmistakable
    ctx.fillStyle = '#0d1117';
    const cx = drawX + drawW / 2;
    const cy = drawY + drawH / 2;
    ctx.beginPath();
    if (gravDir === 1) {
      ctx.moveTo(cx - 5, cy - 2);
      ctx.lineTo(cx + 5, cy - 2);
      ctx.lineTo(cx, cy + 4);
    } else {
      ctx.moveTo(cx - 5, cy + 2);
      ctx.lineTo(cx + 5, cy + 2);
      ctx.lineTo(cx, cy - 4);
    }
    ctx.closePath();
    ctx.fill();

    // Clean start prompt
    if (!started && !gameOver) {
      ctx.fillStyle = 'rgba(13, 17, 23, 0.55)';
      ctx.fillRect(0, FLOOR_H, W, H - FLOOR_H * 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e4e4e7';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('Leertaste oder Klick zum Starten', W / 2, H / 2 + 6);
      ctx.textAlign = 'left';
    }

    // Game over overlay
    if (gameOver) {
      ctx.fillStyle = 'rgba(9, 11, 15, 0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eceef2';
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.fillText('Vorbei', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 16);
      ctx.fillStyle = '#939aa8';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText('Leertaste oder Klick für Neustart', W / 2, H / 2 + 48);
      ctx.textAlign = 'left';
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
      paused = v;
      if (!paused) lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
