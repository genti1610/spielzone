// Gravity Flip — Polarity runner through neon energy gates
export function mountGravityFlip(container, { onScore, sound }) {
  const W = 720;
  const H = 420;
  const FLOOR_H = 38;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let playerY = H - FLOOR_H - 28;
  let vy = 0;
  let gravDir = 1;
  let speed = 290;
  let score = 0;
  let walls = [];
  let coins = [];
  let trail = [];
  let spawnTimer = 0.9;
  let paused = false;
  let gameOver = false;
  let rafId = 0;
  let lastTime = 0;

  function restart() {
    playerY = H - FLOOR_H - 28;
    vy = 0;
    gravDir = 1;
    speed = 290;
    score = 0;
    walls = [];
    coins = [];
    trail = [];
    spawnTimer = 0.7;
    gameOver = false;
    onScore(0);
  }

  function flip() {
    if (gameOver) { restart(); return; }
    if (paused) return;
    gravDir *= -1;
    vy = gravDir * 240;
    sound.jump();
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'w' || k === 's') {
      e.preventDefault();
      flip();
    }
  };

  const onPointerDown = () => flip();

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (paused || gameOver) return;
    speed = Math.min(580, speed + dt * 10);
    score += dt * 12;
    onScore(Math.floor(score));

    vy += gravDir * 1950 * dt;
    playerY += vy * dt;

    const minY = FLOOR_H;
    const maxY = H - FLOOR_H - 28;
    if (playerY < minY) { playerY = minY; vy = 0; }
    if (playerY > maxY) { playerY = maxY; vy = 0; }

    trail.push({ x: 132, y: playerY + 14 });
    if (trail.length > 18) trail.shift();
    for (const t of trail) t.x -= speed * dt * 0.45;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const top = Math.random() < 0.5;
      const wh = 105 + Math.random() * 90;
      walls.push({ x: W + 20, y: top ? FLOOR_H : H - FLOOR_H - wh, w: 30, h: wh });
      if (Math.random() < 0.75) {
        coins.push({
          x: W + 35,
          y: top ? H - FLOOR_H - 42 : FLOOR_H + 42,
          r: 10,
        });
      }
      spawnTimer = Math.max(0.68, 1.35 - (speed - 290) / 560);
    }

    const px = 120;
    const ps = 28;

    walls = walls.filter((w) => {
      w.x -= speed * dt;
      if (px + ps > w.x + 2 && px < w.x + w.w - 2 && playerY + ps > w.y + 2 && playerY < w.y + w.h - 2) {
        gameOver = true;
        sound.gameover();
      }
      return w.x + w.w > -20;
    });

    coins = coins.filter((c) => {
      c.x -= speed * dt;
      if (Math.hypot(c.x - (px + ps / 2), c.y - (playerY + ps / 2)) < 24) {
        score += 35;
        onScore(Math.floor(score));
        sound.score();
        return false;
      }
      return c.x > -30;
    });
  }

  function draw() {
    ctx.fillStyle = '#070d1d';
    ctx.fillRect(0, 0, W, H);

    // Floors
    ctx.fillStyle = '#172036';
    ctx.fillRect(0, 0, W, FLOOR_H);
    ctx.fillRect(0, H - FLOOR_H, W, FLOOR_H);
    ctx.fillStyle = 'rgba(94, 234, 212, 0.45)';
    ctx.fillRect(0, FLOOR_H - 2, W, 2);
    ctx.fillRect(0, H - FLOOR_H, W, 2);

    // Trail
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i];
      ctx.globalAlpha = (i / trail.length) * 0.45;
      ctx.fillStyle = gravDir === 1 ? '#5eead4' : '#a78bfa';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4 + (i / trail.length) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Walls
    ctx.fillStyle = '#fb7185';
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 12;
    for (const w of walls) {
      ctx.beginPath();
      ctx.roundRect(w.x, w.y, w.w, w.h, 6);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Coins
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 12;
    for (const c of coins) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Player
    ctx.fillStyle = gravDir === 1 ? '#5eead4' : '#a78bfa';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.roundRect(120, playerY, 28, 28, 7);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (gameOver) {
      ctx.fillStyle = 'rgba(6,8,15,0.74)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef2ff';
      ctx.font = '800 36px system-ui, sans-serif';
      ctx.fillText('ABSTURZ!', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${Math.floor(score)}`, W / 2, H / 2 + 18);
      ctx.fillStyle = '#9aa6c7';
      ctx.font = '500 15px system-ui, sans-serif';
      ctx.fillText('Klicken oder Leertaste zum Neustarten', W / 2, H / 2 + 50);
      ctx.textAlign = 'left';
    }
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
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
