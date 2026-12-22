// Orbit Guard — Multi-wave radial defense with enemy types, splitters & Space shockwave pulse
export function mountOrbitGuard(container, { onScore, sound }) {
  const W = 680;
  const H = 480;
  const CX = W / 2;
  const CY = H / 2;
  const SHIELD_R = 88;
  const SHIELD_ARC = Math.PI * 0.44;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let angle = -Math.PI / 2;
  let keys = { left: false, right: false };
  let score = 0;
  let wave = 1;
  let lives = 3;
  let pulseCharge = 100;
  let pulseWave = 0;
  let enemies = [];
  let particles = [];
  let spawnTimer = 0.7;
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
      const sp = 60 + Math.random() * 210;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.38, color });
    }
  }

  function triggerPulse() {
    if (gameOver) { restart(); return; }
    if (paused || pulseCharge < 100) return;
    pulseCharge = 0;
    pulseWave = 30;
    sound.powerup();
    shake = 7;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (Math.hypot(en.x - CX, en.y - CY) < 220) {
        burst(en.x, en.y, '#5eead4', 10);
        score += 15;
        enemies.splice(i, 1);
      }
    }
    onScore(score);
  }

  function spawnEnemy() {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.hypot(W / 2, H / 2) + 24;
    const baseSpeed = 125 * Math.pow(1.08, wave - 1);
    const r = Math.random();

    let kind = 'normal';
    let speed = baseSpeed;
    let rad = 11;
    let hp = 1;
    if (r < 0.12) { kind = 'gold'; speed = baseSpeed * 1.1; rad = 9; }
    else if (wave >= 2 && r < 0.32) { kind = 'dart'; speed = baseSpeed * 1.48; rad = 8; }
    else if (wave >= 3 && r < 0.48) { kind = 'splitter'; speed = baseSpeed * 0.92; rad = 14; }
    else if (wave >= 4 && r < 0.62) { kind = 'tank'; speed = baseSpeed * 0.72; rad = 16; hp = 2; }

    enemies.push({
      x: CX + Math.cos(a) * dist,
      y: CY + Math.sin(a) * dist,
      speed,
      r: rad,
      kind,
      hp,
    });
  }

  function restart() {
    score = 0;
    wave = 1;
    lives = 3;
    pulseCharge = 100;
    pulseWave = 0;
    enemies = [];
    particles = [];
    spawnTimer = 0.6;
    elapsed = 0;
    shake = 0;
    gameOver = false;
    onScore(0);
  }

  function update(dt) {
    if (paused || gameOver) return;
    elapsed += dt;
    wave = 1 + Math.floor(elapsed / 16);
    shake = Math.max(0, shake - dt * 26);
    if (keys.left) angle -= dt * 5.6;
    if (keys.right) angle += dt * 5.6;

    if (pulseWave > 0) {
      pulseWave += dt * 560;
      if (pulseWave > 260) pulseWave = 0;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      if (wave >= 5 && Math.random() < 0.35) spawnEnemy();
      spawnTimer = Math.max(0.28, 0.92 * Math.pow(0.9, wave - 1));
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      const dx = CX - en.x;
      const dy = CY - en.y;
      const d = Math.hypot(dx, dy);
      en.x += (dx / d) * en.speed * dt;
      en.y += (dy / d) * en.speed * dt;

      if (d <= SHIELD_R + en.r && d >= SHIELD_R - 14) {
        const ea = Math.atan2(en.y - CY, en.x - CX);
        if (Math.abs(normAngle(ea - angle)) <= SHIELD_ARC / 2 + 0.14) {
          if (en.kind === 'tank' && en.hp > 1) {
            en.hp -= 1;
            en.x -= (dx / d) * 62;
            en.y -= (dy / d) * 62;
            sound.hit();
            burst(en.x, en.y, '#94a3b8', 8);
            continue;
          }
          if (en.kind === 'splitter') {
            for (const off of [-0.45, 0.45]) {
              const na = ea + off;
              enemies.push({
                x: CX + Math.cos(na) * (SHIELD_R + 75),
                y: CY + Math.sin(na) * (SHIELD_R + 75),
                speed: en.speed * 1.15,
                r: 8,
                kind: 'dart',
                hp: 1,
              });
            }
          }
          pulseCharge = Math.min(100, pulseCharge + (en.kind === 'gold' ? 24 : 12));
          if (en.kind === 'gold') {
            score += 40;
            if (lives < 3 && Math.random() < 0.25) lives += 1;
            sound.powerup();
            burst(en.x, en.y, '#fbbf24', 16);
          } else {
            score += en.kind === 'tank' ? 35 : 15;
            sound.score();
            burst(en.x, en.y, '#5eead4', 10);
          }
          onScore(score);
          enemies.splice(i, 1);
          continue;
        }
      }

      if (d <= 26 + en.r) {
        lives -= 1;
        shake = 12;
        burst(en.x, en.y, '#f43f5e', 20);
        if (lives <= 0) {
          gameOver = true;
          sound.gameover();
        } else {
          sound.hit();
        }
        enemies.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, W, H);

    // Radar rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (const r of [SHIELD_R, 155, 225]) {
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Expanding shockwave
    if (pulseWave > 0) {
      ctx.strokeStyle = '#5eead4';
      ctx.globalAlpha = Math.max(0, 1 - pulseWave / 260);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(CX, CY, pulseWave, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Core
    ctx.beginPath();
    ctx.arc(CX, CY, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#a78bfa';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(CX, CY, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();

    // Shield
    ctx.beginPath();
    ctx.arc(CX, CY, SHIELD_R, angle - SHIELD_ARC / 2, angle + SHIELD_ARC / 2);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Enemies by type
    const colors = { normal: '#f43f5e', gold: '#fbbf24', dart: '#fb923c', splitter: '#e879f9', tank: '#94a3b8' };
    for (const en of enemies) {
      ctx.fillStyle = colors[en.kind] || '#f43f5e';
      ctx.beginPath();
      if (en.kind === 'dart') {
        const a = Math.atan2(CY - en.y, CX - en.x);
        ctx.moveTo(en.x + Math.cos(a) * en.r * 1.3, en.y + Math.sin(a) * en.r * 1.3);
        ctx.lineTo(en.x + Math.cos(a + 2.4) * en.r, en.y + Math.sin(a + 2.4) * en.r);
        ctx.lineTo(en.x + Math.cos(a - 2.4) * en.r, en.y + Math.sin(a - 2.4) * en.r);
        ctx.closePath();
      } else {
        ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
      }
      ctx.fill();
      if (en.kind === 'tank' && en.hp > 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.38);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // HUD
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`Welle ${wave}`, 20, 28);
    ctx.fillStyle = '#f43f5e';
    ctx.fillText('●'.repeat(Math.max(0, lives)), W - 70, 28);

    // Pulse bar
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(20, 40, 110, 6);
    ctx.fillStyle = pulseCharge >= 100 ? '#5eead4' : '#a78bfa';
    ctx.fillRect(20, 40, 110 * (pulseCharge / 100), 6);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = pulseCharge >= 100 ? '#5eead4' : '#94a3b8';
    ctx.fillText(pulseCharge >= 100 ? 'SCHOCKWELLE (SPACE)' : 'LÄDT…', 20, 62);

    if (gameOver) {
      ctx.fillStyle = 'rgba(7,9,13,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.fillText('KERN GETROFFEN', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score} · Welle ${wave}`, W / 2, H / 2 + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText('Klick oder Leertaste für Neustart', W / 2, H / 2 + 48);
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

  const onPointerMove = (e) => {
    const r = canvas.getBoundingClientRect();
    angle = Math.atan2(((e.clientY - r.top) / r.height) * H - CY, ((e.clientX - r.left) / r.width) * W - CX);
  };
  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    onPointerMove(e);
  };
  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (k === ' ') { e.preventDefault(); triggerPulse(); }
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
