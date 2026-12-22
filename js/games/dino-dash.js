// Dino Run — Fixed-timestep desert runner with variable jump, ducking, pterodactyls & day/night cycle
export function mountDinoDash(container, { onScore, sound }) {
  const W = 760;
  const H = 320;
  const GROUND_Y = 262;
  const DINO_X = 86;
  const FIXED_DT = 1 / 120;
  const GRAVITY = 2400;
  const JUMP_VEL = -710;
  const FAST_DROP_ACCEL = 3200;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let y = GROUND_Y;
  let vy = 0;
  let grounded = true;
  let jumpHeld = false;
  let ducking = false;
  let bufferTimer = 0;
  let coyoteTimer = 0;
  let legPhase = 0;

  let speed = 340;
  let distance = 0;
  let score = 0;
  let nextMilestone = 100;
  let phase = 0; // 0 = night, 1 = dusk, 2 = day, etc.

  let obstacles = [];
  let clouds = [];
  let hills = [];
  let stars = [];
  let dust = [];
  let nextObsX = W + 220;

  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;

  function initBackdrop() {
    clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * 160 + Math.random() * 60,
      y: 36 + Math.random() * 72,
      w: 52 + Math.random() * 38,
      s: 0.14 + Math.random() * 0.12,
    }));
    hills = Array.from({ length: 8 }, (_, i) => ({
      x: i * 130,
      w: 110 + Math.random() * 90,
      h: 28 + Math.random() * 38,
    }));
    stars = Array.from({ length: 34 }, () => ({
      x: Math.random() * W,
      y: 18 + Math.random() * 145,
      r: 0.8 + Math.random() * 1.4,
      a: 0.3 + Math.random() * 0.6,
    }));
  }

  function spawnDust(count = 5) {
    for (let i = 0; i < count; i++) {
      dust.push({
        x: DINO_X + 10 + Math.random() * 16,
        y: GROUND_Y - 2,
        vx: -speed * 0.35 - Math.random() * 50,
        vy: -25 - Math.random() * 55,
        life: 0.28 + Math.random() * 0.14,
        maxLife: 0.42,
        size: 3 + Math.random() * 2,
      });
    }
  }

  function scheduleObstacle() {
    const canBird = score >= 140;
    const isBird = canBird && Math.random() < Math.min(0.42, 0.18 + score / 1800);

    if (isBird) {
      // Three clean heights: low (jump), mid (duck!), high (safe / flavor)
      const tier = Math.random();
      const birdY = tier < 0.45 ? GROUND_Y - 40 : tier < 0.82 ? GROUND_Y - 70 : GROUND_Y - 115;
      obstacles.push({ type: 'bird', x: nextObsX, y: birdY, w: 42, h: 22, flap: Math.random() * 6 });
    } else {
      const count = score > 220 && Math.random() < 0.38 ? 3 : Math.random() < 0.5 ? 2 : 1;
      const big = Math.random() < 0.45;
      const h = big ? 52 : 38;
      const w = count === 3 ? 52 : count === 2 ? 36 : big ? 24 : 20;
      obstacles.push({ type: 'cactus', x: nextObsX, y: GROUND_Y - h, w, h, count, big });
    }

    // Exponentially tighter spacing, always clearable at current speed
    const diff = Math.min(1, score / 1200);
    const minGap = speed * (0.62 - diff * 0.16);
    const randGap = (1 - diff * 0.45) * (90 + Math.random() * 190);
    nextObsX += minGap + randGap;
  }

  function restart() {
    y = GROUND_Y;
    vy = 0;
    grounded = true;
    jumpHeld = false;
    ducking = false;
    bufferTimer = 0;
    coyoteTimer = 0.08;
    speed = 340;
    distance = 0;
    score = 0;
    nextMilestone = 100;
    phase = 0;
    obstacles = [];
    dust = [];
    nextObsX = W + 220;
    started = false;
    gameOver = false;
    accumulator = 0;
    for (let i = 0; i < 4; i++) scheduleObstacle();
    onScore(0);
  }

  function getDinoBox() {
    const h = ducking && grounded ? 28 : 48;
    const w = ducking && grounded ? 48 : 34;
    return { x: DINO_X + 4, y: y - h + 4, w: w - 8, h: h - 6 };
  }

  function startJump() {
    if (gameOver) {
      restart();
      return;
    }
    if (paused) return;
    if (!started) started = true;
    jumpHeld = true;
    bufferTimer = 0.12;
  }

  function physicsStep(dt) {
    if (!started || gameOver) return;

    // Exponential speed ramp with soft ceiling
    speed = Math.min(820, speed + dt * (11 + speed * 0.012));
    distance += speed * dt;
    score = Math.floor(distance / 22);
    onScore(score);

    if (score >= nextMilestone) {
      nextMilestone += 100;
      sound.powerup();
      if (score % 300 === 0) phase = (phase + 1) % 3;
    }

    if (grounded) coyoteTimer = 0.08;
    else coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (bufferTimer > 0) {
      bufferTimer = Math.max(0, bufferTimer - dt);
      if (coyoteTimer > 0) {
        vy = JUMP_VEL;
        grounded = false;
        coyoteTimer = 0;
        bufferTimer = 0;
        spawnDust(6);
        sound.jump();
      }
    }

    // Variable jump height + fast fall when ducking
    if (!grounded) {
      let g = GRAVITY;
      if (vy < 0 && !jumpHeld) g *= 2.15; // crisp short-hop when releasing early
      if (ducking) g += FAST_DROP_ACCEL;
      vy += g * dt;
      y += vy * dt;
      if (y >= GROUND_Y) {
        y = GROUND_Y;
        vy = 0;
        grounded = true;
        spawnDust(5);
      }
    } else {
      legPhase += dt * (speed / 24);
    }

    const dx = speed * dt;
    nextObsX -= dx;
    for (const c of clouds) {
      c.x -= dx * c.s;
      if (c.x + c.w < -20) c.x = W + 40 + Math.random() * 80;
    }
    for (const h of hills) {
      h.x -= dx * 0.16;
      if (h.x + h.w < 0) h.x = W + Math.random() * 30;
    }

    const dBox = getDinoBox();
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= dx * (o.type === 'bird' ? 1.12 : 1);
      if (o.type === 'bird') o.flap += dt * 11;

      const ox = o.x + 4;
      const oy = o.y + 3;
      const ow = o.w - 8;
      const oh = o.h - 6;

      if (dBox.x + dBox.w > ox && dBox.x < ox + ow && dBox.y + dBox.h > oy && dBox.y < oy + oh) {
        gameOver = true;
        sound.gameover();
        return;
      }
      if (o.x + o.w < -60) obstacles.splice(i, 1);
    }

    while (nextObsX < W + 340) scheduleObstacle();

    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) dust.splice(i, 1);
    }
  }

  function drawCactus(o, color) {
    ctx.fillStyle = color;
    const step = o.w / o.count;
    for (let i = 0; i < o.count; i++) {
      const cx = o.x + i * step + step * 0.3;
      const cw = Math.max(8, step * 0.42);
      const ch = i === 1 ? o.h : o.h * 0.84;
      const cy = GROUND_Y - ch;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, ch, 2);
      ctx.fill();
      // Arms
      ctx.fillRect(cx - 5, cy + ch * 0.28, 5, 5);
      ctx.fillRect(cx - 5, cy + ch * 0.14, 4, ch * 0.2);
      ctx.fillRect(cx + cw, cy + ch * 0.42, 5, 5);
      ctx.fillRect(cx + cw + 1, cy + ch * 0.24, 4, ch * 0.22);
    }
  }

  function drawBird(o, color) {
    ctx.fillStyle = color;
    const wingUp = Math.sin(o.flap) > 0;
    const bx = o.x;
    const by = o.y;
    ctx.beginPath();
    ctx.roundRect(bx + 6, by + 6, 26, 12, 4);
    ctx.fill();
    // Beak
    ctx.beginPath();
    ctx.moveTo(bx + 6, by + 8);
    ctx.lineTo(bx - 4, by + 12);
    ctx.lineTo(bx + 6, by + 16);
    ctx.fill();
    // Wing
    ctx.beginPath();
    if (wingUp) {
      ctx.moveTo(bx + 14, by + 8);
      ctx.lineTo(bx + 28, by - 10);
      ctx.lineTo(bx + 34, by + 8);
    } else {
      ctx.moveTo(bx + 14, by + 15);
      ctx.lineTo(bx + 28, by + 28);
      ctx.lineTo(bx + 34, by + 15);
    }
    ctx.fill();
  }

  function drawDino(color, eyeColor) {
    ctx.fillStyle = color;
    const duck = ducking && grounded;
    const stepA = grounded ? (Math.sin(legPhase) > 0 ? 0 : 6) : 2;
    const stepB = grounded ? (Math.sin(legPhase) > 0 ? 6 : 0) : 2;

    if (duck) {
      const top = y - 28;
      ctx.beginPath();
      ctx.roundRect(DINO_X, top + 6, 36, 16, 3);
      ctx.roundRect(DINO_X + 26, top, 24, 16, 3);
      ctx.fill();
      ctx.fillStyle = eyeColor;
      ctx.fillRect(DINO_X + 41, top + 4, 4, 4);
      ctx.fillStyle = color;
      ctx.fillRect(DINO_X + 8, y - 8 + stepA * 0.4, 6, 8);
      ctx.fillRect(DINO_X + 20, y - 8 + stepB * 0.4, 6, 8);
    } else {
      const top = y - 48;
      // Head
      ctx.beginPath();
      ctx.roundRect(DINO_X + 12, top, 26, 20, 3);
      // Torso
      ctx.roundRect(DINO_X + 4, top + 16, 24, 22, 3);
      // Tail
      ctx.roundRect(DINO_X - 8, top + 20, 14, 10, 2);
      ctx.fill();
      // Eye
      ctx.fillStyle = eyeColor;
      ctx.fillRect(DINO_X + 28, top + 5, 4, 4);
      // Legs
      ctx.fillStyle = color;
      ctx.fillRect(DINO_X + 6, y - 12, 7, 12 - stepA * 0.6);
      ctx.fillRect(DINO_X + 18, y - 12, 7, 12 - stepB * 0.6);
    }
  }

  function draw() {
    const palettes = [
      { skyTop: '#0d111a', skyBot: '#151c2b', hill: '#131823', ground: '#475569', dino: '#5eead4', obs: '#f43f5e', bird: '#fbbf24', moon: '#e2e8f0' },
      { skyTop: '#1f122a', skyBot: '#331c2e', hill: '#231326', ground: '#9d7c91', dino: '#fde047', obs: '#fb7185', bird: '#5eead4', moon: '#fdba74' },
      { skyTop: '#102027', skyBot: '#1a3640', hill: '#132830', ground: '#64748b', dino: '#f1f5f9', obs: '#fb923c', bird: '#e879f9', moon: '#f8fafc' },
    ];
    const pal = palettes[phase];

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(1, pal.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // Moon / Sun
    ctx.fillStyle = pal.moon;
    ctx.beginPath();
    ctx.arc(W - 92, 62, 22, 0, Math.PI * 2);
    ctx.fill();
    if (phase === 0) {
      ctx.fillStyle = pal.skyTop;
      ctx.beginPath();
      ctx.arc(W - 84, 56, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (const c of clouds) {
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, 12, 6);
      ctx.fill();
    }

    // Parallax hills
    ctx.fillStyle = pal.hill;
    for (const h of hills) {
      ctx.beginPath();
      ctx.moveTo(h.x, GROUND_Y);
      ctx.quadraticCurveTo(h.x + h.w / 2, GROUND_Y - h.h * 1.4, h.x + h.w, GROUND_Y);
      ctx.fill();
    }

    // Ground line + subtle speed ticks
    ctx.fillStyle = '#0a0d12';
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, GROUND_Y, W, 2);
    const tickOff = (distance * 0.8) % 36;
    ctx.fillStyle = 'rgba(148,163,184,0.28)';
    for (let x = -tickOff; x < W; x += 36) {
      ctx.fillRect(x, GROUND_Y + 12, 12, 2);
    }

    // Obstacles
    for (const o of obstacles) {
      if (o.type === 'cactus') drawCactus(o, pal.obs);
      else drawBird(o, pal.bird);
    }

    // Dust
    for (const p of dust) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.7;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    drawDino(pal.dino, pal.skyTop);

    // Subtle speed indicator
    ctx.fillStyle = 'rgba(241,245,249,0.75)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(speed / 10)} km/h`, W - 18, 26);
    ctx.textAlign = 'left';

    if (!started && !gameOver) {
      ctx.fillStyle = 'rgba(9,11,15,0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('Leertaste oder Klick zum Starten', W / 2, H / 2 - 6);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 13px system-ui, sans-serif';
      ctx.fillText('↑ / Leertaste = Springen (halten für hoch) · ↓ = Ducken', W / 2, H / 2 + 20);
      ctx.textAlign = 'left';
    }

    if (gameOver) {
      ctx.fillStyle = 'rgba(9,11,15,0.75)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 14);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText('Leertaste oder Klick für Neustart', W / 2, H / 2 + 44);
      ctx.textAlign = 'left';
    }
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        physicsStep(FIXED_DT);
        accumulator -= FIXED_DT;
      }
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'w') {
      e.preventDefault();
      if (!e.repeat) startJump();
    } else if (k === 'arrowdown' || k === 's') {
      e.preventDefault();
      ducking = true;
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'w') jumpHeld = false;
    else if (k === 'arrowdown' || k === 's') ducking = false;
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    startJump();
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
      paused = v;
      if (!paused) lastTime = 0;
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
