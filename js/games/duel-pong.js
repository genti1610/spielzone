// Cyber Duel — 1P vs smart AI or local 2P Pong
export function mountDuelPong(container, { onScore, sound }) {
  const W = 720;
  const H = 440;
  const P_H = 88;
  const P_W = 14;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let twoPlayer = false;
  let p1Y = H / 2;
  let p2Y = H / 2;
  let p1Score = 0;
  let p2Score = 0;
  let ball = { x: W / 2, y: H / 2, vx: 320, vy: 160, r: 9 };
  let keys = {};
  let paused = false;
  let rafId = 0;
  let lastTime = 0;

  function serve(dir = 1) {
    ball.x = W / 2;
    ball.y = H / 2;
    const a = (Math.random() - 0.5) * 0.9;
    ball.vx = Math.cos(a) * 340 * dir;
    ball.vy = Math.sin(a) * 340;
  }

  function restart() {
    p1Score = 0;
    p2Score = 0;
    p1Y = H / 2;
    p2Y = H / 2;
    onScore(0);
    serve(Math.random() < 0.5 ? 1 : -1);
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === ' ') {
      e.preventDefault();
      twoPlayer = !twoPlayer;
      sound.click();
    }
    if (['arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  };

  const onKeyUp = (e) => {
    keys[e.key.toLowerCase()] = false;
  };

  const onPointerMove = (e) => {
    if (twoPlayer) return;
    const r = canvas.getBoundingClientRect();
    p1Y = Math.max(P_H / 2, Math.min(H - P_H / 2, ((e.clientY - r.top) / r.height) * H));
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);

  function update(dt) {
    if (paused) return;
    const sp = 420;
    if (keys['w']) p1Y -= sp * dt;
    if (keys['s']) p1Y += sp * dt;

    if (twoPlayer) {
      if (keys['arrowup']) p2Y -= sp * dt;
      if (keys['arrowdown']) p2Y += sp * dt;
    } else {
      const diff = ball.y - p2Y;
      p2Y += Math.max(-290 * dt, Math.min(290 * dt, diff * 6.5 * dt));
    }

    p1Y = Math.max(P_H / 2, Math.min(H - P_H / 2, p1Y));
    p2Y = Math.max(P_H / 2, Math.min(H - P_H / 2, p2Y));

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); sound.click(); }
    if (ball.y + ball.r > H) { ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy); sound.click(); }

    // Left paddle
    if (ball.vx < 0 && ball.x - ball.r <= 28 + P_W && ball.x >= 20 && Math.abs(ball.y - p1Y) <= P_H / 2 + ball.r) {
      const hit = (ball.y - p1Y) / (P_H / 2);
      const speed = Math.min(680, Math.hypot(ball.vx, ball.vy) * 1.07);
      ball.vx = Math.cos(hit * 0.9) * speed;
      ball.vy = Math.sin(hit * 0.9) * speed;
      ball.x = 28 + P_W + ball.r;
      sound.score();
    }

    // Right paddle
    if (ball.vx > 0 && ball.x + ball.r >= W - 28 - P_W && ball.x <= W - 20 && Math.abs(ball.y - p2Y) <= P_H / 2 + ball.r) {
      const hit = (ball.y - p2Y) / (P_H / 2);
      const speed = Math.min(680, Math.hypot(ball.vx, ball.vy) * 1.07);
      ball.vx = -Math.cos(hit * 0.9) * speed;
      ball.vy = Math.sin(hit * 0.9) * speed;
      ball.x = W - 28 - P_W - ball.r;
      sound.score();
    }

    if (ball.x < -20) {
      p2Score += 1;
      sound.hit();
      serve(1);
    } else if (ball.x > W + 20) {
      p1Score += 1;
      onScore(p1Score * 10);
      sound.powerup();
      serve(-1);
    }
  }

  function draw() {
    ctx.fillStyle = '#080b16';
    ctx.fillRect(0, 0, W, H);

    // Center dashed line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2, 16);
    ctx.lineTo(W / 2, H - 16);
    ctx.stroke();
    ctx.setLineDash([]);

    // Scores
    ctx.textAlign = 'center';
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(94, 234, 212, 0.28)';
    ctx.fillText(String(p1Score), W / 2 - 76, 78);
    ctx.fillStyle = 'rgba(167, 139, 250, 0.28)';
    ctx.fillText(String(p2Score), W / 2 + 76, 78);

    // Mode pill
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#9aa6c7';
    ctx.fillText(twoPlayer ? 'Modus: 2-Spieler (Leertaste = 1P vs KI)' : 'Modus: 1P vs KI (Leertaste = 2-Spieler)', W / 2, H - 16);

    // Paddles
    ctx.fillStyle = '#5eead4';
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(28, p1Y - P_H / 2, P_W, P_H, 7);
    ctx.fill();

    ctx.fillStyle = '#a78bfa';
    ctx.shadowColor = '#a78bfa';
    ctx.beginPath();
    ctx.roundRect(W - 28 - P_W, p2Y - P_H / 2, P_W, P_H, 7);
    ctx.fill();

    // Ball
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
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
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
    },
  };
}
