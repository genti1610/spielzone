// Cyber Duel — Exponential rally speed, spin physics, power-up orbs & escalating AI levels
export function mountDuelPong(container, { onScore, sound }) {
  const W = 740;
  const H = 440;
  const P_W = 13;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let twoPlayer = false;
  let p1Y = H / 2;
  let p2Y = H / 2;
  let p1PrevY = H / 2;
  let p2PrevY = H / 2;
  let p1H = 88;
  let p2H = 88;
  let p1Wide = 0;
  let p2Wide = 0;

  let p1Score = 0;
  let p2Score = 0;
  let rally = 0;
  let balls = [];
  let orb = null;
  let orbTimer = 6;
  let particles = [];
  let keys = {};
  let paused = false;
  let rafId = 0;
  let lastTime = 0;

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3, color });
    }
  }

  function serve(dir = 1) {
    rally = 0;
    const a = (Math.random() - 0.5) * 0.75;
    balls = [{ x: W / 2, y: H / 2, vx: Math.cos(a) * 350 * dir, vy: Math.sin(a) * 350, r: 8.5, lastHit: 0 }];
  }

  function restart() {
    p1Score = 0;
    p2Score = 0;
    p1Y = H / 2;
    p2Y = H / 2;
    p1Wide = 0;
    p2Wide = 0;
    orb = null;
    orbTimer = 5;
    particles = [];
    onScore(0);
    serve(Math.random() < 0.5 ? 1 : -1);
  }

  function update(dt) {
    if (paused) return;
    p1PrevY = p1Y;
    p2PrevY = p2Y;
    p1Wide = Math.max(0, p1Wide - dt);
    p2Wide = Math.max(0, p2Wide - dt);
    p1H = p1Wide > 0 ? 132 : 88;
    p2H = p2Wide > 0 ? 132 : 88;

    const sp = 460;
    if (keys['w']) p1Y -= sp * dt;
    if (keys['s']) p1Y += sp * dt;

    if (twoPlayer) {
      if (keys['arrowup']) p2Y -= sp * dt;
      if (keys['arrowdown']) p2Y += sp * dt;
    } else {
      const targetBall = balls.reduce((a, b) => (b.x > a.x ? b : a), balls[0]);
      const aiSpeed = Math.min(480, 270 + p1Score * 28);
      const diff = targetBall.y - p2Y;
      p2Y += Math.max(-aiSpeed * dt, Math.min(aiSpeed * dt, diff * 7 * dt));
    }

    p1Y = Math.max(p1H / 2, Math.min(H - p1H / 2, p1Y));
    p2Y = Math.max(p2H / 2, Math.min(H - p2H / 2, p2Y));

    const p1Vel = (p1Y - p1PrevY) / Math.max(0.001, dt);
    const p2Vel = (p2Y - p2PrevY) / Math.max(0.001, dt);

    orbTimer -= dt;
    if (!orb && orbTimer <= 0) {
      orb = {
        x: W / 2 + (Math.random() - 0.5) * 180,
        y: 80 + Math.random() * (H - 160),
        kind: Math.random() < 0.5 ? 'wide' : 'multi',
        r: 14,
      };
      orbTimer = 9;
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); sound.click(); }
      if (b.y + b.r > H) { b.y = H - b.r; b.vy = -Math.abs(b.vy); sound.click(); }

      if (orb && Math.hypot(b.x - orb.x, b.y - orb.y) < orb.r + b.r) {
        sound.powerup();
        burst(orb.x, orb.y, '#fbbf24', 16);
        if (orb.kind === 'wide') {
          if (b.lastHit === 2) p2Wide = 9;
          else p1Wide = 9;
        } else if (balls.length < 3) {
          balls.push({ x: orb.x, y: orb.y, vx: -b.vx, vy: -b.vy, r: 8.5, lastHit: b.lastHit });
        }
        orb = null;
      }

      // Left paddle
      if (b.vx < 0 && b.x - b.r <= 28 + P_W && b.x >= 18 && Math.abs(b.y - p1Y) <= p1H / 2 + b.r) {
        rally += 1;
        const hit = (b.y - p1Y) / (p1H / 2);
        const speed = Math.min(780, Math.hypot(b.vx, b.vy) * 1.075);
        const ang = Math.max(-1.0, Math.min(1.0, hit * 0.9 + p1Vel * 0.0005));
        b.vx = Math.cos(ang) * speed;
        b.vy = Math.sin(ang) * speed;
        b.x = 28 + P_W + b.r;
        b.lastHit = 1;
        burst(b.x, b.y, '#5eead4', 8);
        sound.score();
      }

      // Right paddle
      if (b.vx > 0 && b.x + b.r >= W - 28 - P_W && b.x <= W - 18 && Math.abs(b.y - p2Y) <= p2H / 2 + b.r) {
        rally += 1;
        const hit = (b.y - p2Y) / (p2H / 2);
        const speed = Math.min(780, Math.hypot(b.vx, b.vy) * 1.075);
        const ang = Math.max(-1.0, Math.min(1.0, hit * 0.9 + p2Vel * 0.0005));
        b.vx = -Math.cos(ang) * speed;
        b.vy = Math.sin(ang) * speed;
        b.x = W - 28 - P_W - b.r;
        b.lastHit = 2;
        burst(b.x, b.y, '#a78bfa', 8);
        sound.score();
      }

      if (b.x < -20) {
        p2Score += 1;
        sound.hit();
        balls.splice(i, 1);
        if (balls.length === 0) serve(1);
      } else if (b.x > W + 20) {
        p1Score += 1;
        onScore(p1Score * 10 + rally * 2);
        sound.powerup();
        balls.splice(i, 1);
        if (balls.length === 0) serve(-1);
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
    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, 16);
    ctx.lineTo(W / 2, H - 16);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'center';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(94,234,212,0.32)';
    ctx.fillText(String(p1Score), W / 2 - 78, 72);
    ctx.fillStyle = 'rgba(167,139,250,0.32)';
    ctx.fillText(String(p2Score), W / 2 + 78, 72);

    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `${twoPlayer ? '2-Spieler' : `1P vs KI (Lvl ${1 + Math.floor(p1Score / 2)})`} · Rally ${rally} · Leertaste wechselt Modus`,
      W / 2,
      H - 14
    );

    if (orb) {
      ctx.strokeStyle = orb.kind === 'wide' ? '#5eead4' : '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(orb.kind === 'wide' ? '↔' : '×2', orb.x, orb.y + 1);
      ctx.textBaseline = 'alphabetic';
    }

    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.roundRect(28, p1Y - p1H / 2, P_W, p1H, 6);
    ctx.fill();

    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.roundRect(W - 28 - P_W, p2Y - p2H / 2, P_W, p2H, 6);
    ctx.fill();

    ctx.fillStyle = '#f1f5f9';
    for (const b of balls) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.3);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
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
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === ' ') { e.preventDefault(); twoPlayer = !twoPlayer; sound.click(); }
    if (['arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  };
  const onKeyUp = (e) => { keys[e.key.toLowerCase()] = false; };
  const onPointerMove = (e) => {
    if (twoPlayer) return;
    const r = canvas.getBoundingClientRect();
    p1Y = Math.max(p1H / 2, Math.min(H - p1H / 2, ((e.clientY - r.top) / r.height) * H));
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
    },
  };
}
