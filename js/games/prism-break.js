// Prism Breaker — Juicy neon brick breaker with multi-ball drops
export function mountPrismBreak(container, { onScore, sound }) {
  const W = 720;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const palette = ['#fb7185', '#fbbf24', '#5eead4', '#38bdf8', '#a78bfa'];
  let paddleX = W / 2;
  const paddleW = 116;
  const paddleH = 14;
  let keys = { left: false, right: false };
  let balls = [];
  let bricks = [];
  let particles = [];
  let score = 0;
  let level = 1;
  let lives = 3;
  let launched = false;
  let paused = false;
  let gameOver = false;
  let shake = 0;
  let rafId = 0;
  let lastTime = 0;

  function buildBricks() {
    bricks = [];
    const cols = 9;
    const rows = Math.min(6, 4 + (level - 1));
    const pad = 8;
    const bw = (W - 60 - pad * (cols - 1)) / cols;
    const bh = 24;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: 30 + c * (bw + pad),
          y: 52 + r * (bh + pad),
          w: bw,
          h: bh,
          hp: r === 0 && level > 1 ? 2 : 1,
          color: palette[r % palette.length],
        });
      }
    }
  }

  function resetBall() {
    launched = false;
    balls = [{ x: paddleX, y: H - 52, vx: 220 * (Math.random() < 0.5 ? 1 : -1), vy: -310, r: 8 }];
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, color });
    }
  }

  function restart() {
    score = 0;
    level = 1;
    lives = 3;
    particles = [];
    gameOver = false;
    paddleX = W / 2;
    buildBricks();
    resetBall();
    onScore(0);
  }

  const onPointerMove = (e) => {
    const r = canvas.getBoundingClientRect();
    paddleX = Math.max(paddleW / 2, Math.min(W - paddleW / 2, ((e.clientX - r.left) / r.width) * W));
  };

  const onPointerDown = () => {
    if (gameOver) { restart(); return; }
    if (!launched) { launched = true; sound.click(); }
  };

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (k === ' ') {
      e.preventDefault();
      if (gameOver) restart();
      else if (!launched) { launched = true; sound.click(); }
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    if (k === 'arrowright' || k === 'd') keys.right = false;
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function update(dt) {
    if (paused || gameOver) return;
    shake = Math.max(0, shake - dt * 22);
    if (keys.left) paddleX = Math.max(paddleW / 2, paddleX - dt * 520);
    if (keys.right) paddleX = Math.min(W - paddleW / 2, paddleX + dt * 520);

    if (!launched) {
      balls[0].x = paddleX;
      balls[0].y = H - 52;
      return;
    }

    const aliveBalls = [];
    for (const b of balls) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); sound.click(); }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); sound.click(); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); sound.click(); }

      // Paddle collision
      const py = H - 36;
      if (b.vy > 0 && b.y + b.r >= py && b.y - b.r <= py + paddleH && Math.abs(b.x - paddleX) <= paddleW / 2 + b.r) {
        const hitPos = (b.x - paddleX) / (paddleW / 2);
        const speed = Math.min(540, Math.hypot(b.vx, b.vy) * 1.02);
        const ang = hitPos * (Math.PI * 0.36) - Math.PI / 2;
        b.vx = Math.cos(ang) * speed;
        b.vy = Math.sin(ang) * speed;
        b.y = py - b.r;
        sound.click();
      }

      // Brick collisions
      for (let i = bricks.length - 1; i >= 0; i--) {
        const br = bricks[i];
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          br.hp -= 1;
          b.vy = -b.vy;
          shake = 4;
          if (br.hp <= 0) {
            bricks.splice(i, 1);
            score += 25 * level;
            onScore(score);
            burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 12);
            sound.score();
            if (balls.length < 3 && Math.random() < 0.14) {
              balls.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vx: -b.vx, vy: Math.abs(b.vy), r: 8 });
              sound.powerup();
            }
          } else {
            sound.hit();
          }
          break;
        }
      }

      if (b.y - b.r < H) aliveBalls.push(b);
    }

    balls = aliveBalls;
    if (balls.length === 0) {
      lives -= 1;
      if (lives <= 0) {
        gameOver = true;
        sound.gameover();
      } else {
        sound.hit();
        resetBall();
      }
    }

    if (bricks.length === 0) {
      level += 1;
      sound.powerup();
      buildBricks();
      resetBall();
    }

    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.fillStyle = '#080c17';
    ctx.fillRect(0, 0, W, H);

    // Bricks
    for (const br of bricks) {
      ctx.fillStyle = br.color;
      ctx.globalAlpha = br.hp === 2 ? 1 : 0.9;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 6);
      ctx.fill();
      if (br.hp === 2) {
        ctx.strokeStyle = '#eef2ff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Paddle
    ctx.fillStyle = '#a78bfa';
    ctx.shadowColor = '#a78bfa';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(paddleX - paddleW / 2, H - 36, paddleW, paddleH, 7);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Balls
    for (const b of balls) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = '#eef2ff';
      ctx.shadowColor = '#5eead4';
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.35);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#eef2ff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`Level ${level}`, 30, 30);
    ctx.fillStyle = '#fb7185';
    ctx.fillText('❤'.repeat(Math.max(0, lives)), W - 96, 30);

    if (!launched && !gameOver) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9aa6c7';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('Klick oder Leertaste zum Starten', W / 2, H / 2 + 40);
      ctx.textAlign = 'left';
    }

    if (gameOver) {
      ctx.fillStyle = 'rgba(6,8,15,0.74)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef2ff';
      ctx.font = '800 36px system-ui, sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 18);
      ctx.fillStyle = '#9aa6c7';
      ctx.font = '500 15px system-ui, sans-serif';
      ctx.fillText('Klicken oder Leertaste zum Neustarten', W / 2, H / 2 + 52);
      ctx.textAlign = 'left';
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

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
