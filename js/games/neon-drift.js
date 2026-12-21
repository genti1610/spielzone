// Neon Drift — 3-lane reflex runner with dash invulnerability & energy orbs
export function mountNeonDrift(container, { onScore, sound }) {
  const W = 720;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const lanes = [-1, 0, 1];
  let laneIndex = 1;
  let playerX = 0;
  let speed = 340;
  let score = 0;
  let combo = 1;
  let dashTimer = 0;
  let dashCooldown = 0;
  let obstacles = [];
  let orbs = [];
  let particles = [];
  let spawnTimer = 0;
  let orbTimer = 0;
  let roadOffset = 0;
  let shake = 0;
  let paused = false;
  let gameOver = false;
  let rafId = 0;
  let lastTime = 0;

  function laneToX(lane, y) {
    const t = Math.max(0, y / H);
    const roadHalf = 55 + t * 230;
    return W / 2 + lane * (roadHalf * 0.66);
  }

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 200;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  function restart() {
    laneIndex = 1;
    playerX = 0;
    speed = 340;
    score = 0;
    combo = 1;
    dashTimer = 0;
    dashCooldown = 0;
    obstacles = [];
    orbs = [];
    particles = [];
    spawnTimer = 0.6;
    orbTimer = 1.0;
    shake = 0;
    gameOver = false;
    onScore(0);
  }

  function move(dir) {
    if (gameOver || paused) return;
    const next = Math.max(0, Math.min(2, laneIndex + dir));
    if (next !== laneIndex) {
      laneIndex = next;
      sound.click();
    }
  }

  function triggerDash() {
    if (gameOver) {
      restart();
      return;
    }
    if (paused || dashCooldown > 0) return;
    dashTimer = 0.32;
    dashCooldown = 1.8;
    sound.powerup();
    spawnBurst(W / 2 + playerX, H - 78, '#5eead4', 18);
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { e.preventDefault(); move(-1); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); move(1); }
    else if (k === ' ' || k === 'arrowup' || k === 'w') { e.preventDefault(); triggerDash(); }
    else if (gameOver && k === 'enter') { restart(); }
  };

  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    if (rx < 0.38) move(-1);
    else if (rx > 0.62) move(1);
    else triggerDash();
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (paused || gameOver) return;
    const mult = dashTimer > 0 ? 1.65 : 1;
    speed = Math.min(760, speed + dt * 11);
    roadOffset = (roadOffset + speed * mult * dt) % 60;
    score += dt * 18 * combo * mult;
    onScore(Math.floor(score));

    dashTimer = Math.max(0, dashTimer - dt);
    dashCooldown = Math.max(0, dashCooldown - dt);
    shake = Math.max(0, shake - dt * 28);

    const targetOffset = lanes[laneIndex] * 155;
    playerX += (targetOffset - playerX) * Math.min(1, dt * 16);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const blocked = Math.random() < 0.32 ? 2 : 1;
      const pool = [0, 1, 2];
      for (let i = 0; i < blocked; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        const l = pool.splice(idx, 1)[0];
        obstacles.push({ lane: l, y: -20 });
      }
      spawnTimer = Math.max(0.48, 1.15 - (speed - 340) / 700);
    }

    orbTimer -= dt;
    if (orbTimer <= 0) {
      orbs.push({ lane: Math.floor(Math.random() * 3), y: -20 });
      orbTimer = 1.35 + Math.random() * 0.9;
    }

    for (const o of obstacles) o.y += speed * mult * dt * (0.45 + (o.y / H) * 0.75);
    for (const c of orbs) c.y += speed * mult * dt * (0.45 + (c.y / H) * 0.75);

    const playerY = H - 78;
    const pLeft = W / 2 + playerX - 20;
    const pRight = W / 2 + playerX + 20;

    obstacles = obstacles.filter((o) => {
      const ox = laneToX(lanes[o.lane], o.y);
      const scale = 0.35 + (o.y / H) * 0.85;
      const hw = 28 * scale;
      if (Math.abs(o.y - playerY) < 26 && pRight > ox - hw && pLeft < ox + hw) {
        if (dashTimer > 0) {
          score += 60;
          spawnBurst(ox, o.y, '#fb7185', 16);
          sound.hit();
          shake = 6;
          return false;
        }
        gameOver = true;
        shake = 12;
        sound.gameover();
        spawnBurst(W / 2 + playerX, playerY, '#fb7185', 28);
        return false;
      }
      return o.y < H + 60;
    });

    orbs = orbs.filter((c) => {
      const cx = laneToX(lanes[c.lane], c.y);
      if (Math.abs(c.y - playerY) < 34 && Math.abs(cx - (W / 2 + playerX)) < 40) {
        combo = Math.min(8, combo + 1);
        score += 100 * combo;
        sound.score();
        spawnBurst(cx, c.y, '#fbbf24', 12);
        return false;
      }
      return c.y < H + 50;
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
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070c1b');
    bg.addColorStop(1, '#1a1033');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Horizon glow
    const glow = ctx.createRadialGradient(W / 2, 0, 10, W / 2, 0, 260);
    glow.addColorStop(0, 'rgba(94, 234, 212, 0.25)');
    glow.addColorStop(1, 'rgba(94, 234, 212, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Road trapezoid
    ctx.beginPath();
    ctx.moveTo(W / 2 - 55, 0);
    ctx.lineTo(W / 2 + 55, 0);
    ctx.lineTo(W / 2 + 285, H);
    ctx.lineTo(W / 2 - 285, H);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Moving lane dividers
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.26)';
    ctx.lineWidth = 2;
    for (let y = roadOffset; y < H; y += 60) {
      const t = y / H;
      const len = 10 + t * 22;
      const d = (55 + t * 230) * 0.33;
      ctx.beginPath();
      ctx.moveTo(W / 2 - d, y);
      ctx.lineTo(W / 2 - d * 1.06, y + len);
      ctx.moveTo(W / 2 + d, y);
      ctx.lineTo(W / 2 + d * 1.06, y + len);
      ctx.stroke();
    }

    // Orbs
    for (const c of orbs) {
      const x = laneToX(lanes[c.lane], c.y);
      const r = 6 + (c.y / H) * 12;
      ctx.beginPath();
      ctx.arc(x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Obstacles
    for (const o of obstacles) {
      const x = laneToX(lanes[o.lane], o.y);
      const s = 0.35 + (o.y / H) * 0.85;
      const w = 64 * s;
      const h = 24 * s;
      ctx.fillStyle = '#fb7185';
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, o.y - h / 2, w, h, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Player ship
    const px = W / 2 + playerX;
    const py = H - 78;
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = dashTimer > 0 ? '#a78bfa' : '#5eead4';
    ctx.shadowColor = dashTimer > 0 ? '#a78bfa' : '#5eead4';
    ctx.shadowBlur = dashTimer > 0 ? 28 : 16;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(24, 22);
    ctx.lineTo(0, 11);
    ctx.lineTo(-24, 22);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // HUD: Combo & Dash bar
    ctx.fillStyle = 'rgba(238,242,255,0.9)';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`x${combo} Kombo`, 20, 32);

    const ready = 1 - Math.min(1, dashCooldown / 1.8);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(20, 44, 120, 8, 4);
    ctx.fill();
    ctx.fillStyle = ready >= 1 ? '#5eead4' : '#a78bfa';
    ctx.beginPath();
    ctx.roundRect(20, 44, 120 * ready, 8, 4);
    ctx.fill();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = ready >= 1 ? '#5eead4' : '#9aa6c7';
    ctx.fillText(ready >= 1 ? 'DASH BEREIT' : 'DASH LÄDT…', 20, 70);

    if (gameOver) {
      ctx.fillStyle = 'rgba(6,8,15,0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef2ff';
      ctx.font = '800 38px system-ui, sans-serif';
      ctx.fillText('CRASH!', W / 2, H / 2 - 20);
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillStyle = '#5eead4';
      ctx.fillText(`Score: ${Math.floor(score)}`, W / 2, H / 2 + 18);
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
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
