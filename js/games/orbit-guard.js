// Orbit Guard — 360° radial shield defender
export function mountOrbitGuard(container, { onScore, sound }) {
  const W = 640;
  const H = 480;
  const CX = W / 2;
  const CY = H / 2;
  const SHIELD_R = 86;
  const SHIELD_ARC = Math.PI * 0.42;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let angle = -Math.PI / 2;
  let keys = { left: false, right: false };
  let score = 0;
  let lives = 3;
  let enemies = [];
  let particles = [];
  let spawnTimer = 0.8;
  let elapsed = 0;
  let shake = 0;
  let paused = false;
  let gameOver = false;
  let rafId = 0;
  let lastTime = 0;

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, color });
    }
  }

  function restart() {
    score = 0;
    lives = 3;
    enemies = [];
    particles = [];
    spawnTimer = 0.6;
    elapsed = 0;
    shake = 0;
    gameOver = false;
    onScore(0);
  }

  const onPointerMove = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    angle = Math.atan2(y - CY, x - CX);
  };

  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    onPointerMove(e);
  };

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (gameOver && (k === ' ' || k === 'enter')) restart();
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
    elapsed += dt;
    shake = Math.max(0, shake - dt * 24);
    if (keys.left) angle -= dt * 5.2;
    if (keys.right) angle += dt * 5.2;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.hypot(W / 2, H / 2) + 20;
      const gold = Math.random() < 0.16;
      const speed = (gold ? 185 : 135) + Math.min(180, elapsed * 4.5);
      enemies.push({
        x: CX + Math.cos(a) * dist,
        y: CY + Math.sin(a) * dist,
        speed,
        r: gold ? 10 : 12,
        gold,
      });
      spawnTimer = Math.max(0.32, 0.95 - elapsed * 0.014);
    }

    enemies = enemies.filter((en) => {
      const dx = CX - en.x;
      const dy = CY - en.y;
      const d = Math.hypot(dx, dy);
      en.x += (dx / d) * en.speed * dt;
      en.y += (dy / d) * en.speed * dt;

      if (d <= SHIELD_R + en.r && d >= SHIELD_R - 14) {
        const ea = Math.atan2(en.y - CY, en.x - CX);
        if (Math.abs(normAngle(ea - angle)) <= SHIELD_ARC / 2 + 0.14) {
          if (en.gold) {
            score += 30;
            sound.powerup();
            burst(en.x, en.y, '#fbbf24', 16);
          } else {
            score += 10;
            sound.score();
            burst(en.x, en.y, '#5eead4', 10);
          }
          onScore(score);
          return false;
        }
      }

      if (d <= 28 + en.r) {
        lives -= 1;
        shake = 12;
        burst(en.x, en.y, '#fb7185', 20);
        if (lives <= 0) {
          gameOver = true;
          sound.gameover();
        } else {
          sound.hit();
        }
        return false;
      }
      return true;
    });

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

    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, W, H);

    // Subtle orbit rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1.5;
    for (const r of [SHIELD_R, 155, 225]) {
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Core
    ctx.beginPath();
    ctx.arc(CX, CY, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#a78bfa';
    ctx.shadowColor = '#a78bfa';
    ctx.shadowBlur = 24;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(CX, CY, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#eef2ff';
    ctx.fill();

    // Shield arc
    ctx.beginPath();
    ctx.arc(CX, CY, SHIELD_R, angle - SHIELD_ARC / 2, angle + SHIELD_ARC / 2);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Enemies
    for (const en of enemies) {
      ctx.beginPath();
      ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
      ctx.fillStyle = en.gold ? '#fbbf24' : '#fb7185';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.4);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Lives
    ctx.fillStyle = '#fb7185';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('❤'.repeat(Math.max(0, lives)), 20, 32);

    if (gameOver) {
      ctx.fillStyle = 'rgba(6,8,15,0.74)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef2ff';
      ctx.font = '800 36px system-ui, sans-serif';
      ctx.fillText('KERN GETROFFEN', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 18);
      ctx.fillStyle = '#9aa6c7';
      ctx.font = '500 15px system-ui, sans-serif';
      ctx.fillText('Klicken oder Leertaste zum Neustarten', W / 2, H / 2 + 50);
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
