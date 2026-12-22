// Prism Breaker — Handcrafted levels, armored & explosive bricks, power-ups & exponential speed
export function mountPrismBreak(container, { onScore, sound }) {
  const W = 740;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Legend: .=empty, 1=normal, 2=armored(2hp), 3=heavy(3hp), X=explosive TNT, S=steel(unbreakable)
  const LEVELS = [
    [
      '1111111111',
      '1111X11111',
      '1122112211',
      '.11111111.',
    ],
    [
      '....22....',
      '..11XX11..',
      '.12111121.',
      '12S1111S21',
      '1111221111',
    ],
    [
      '2221XX1222',
      '2S112211S2',
      '1112332111',
      '1X221122X1',
      '.11111111.',
    ],
    [
      '3311XX1133',
      '2S212212S2',
      '1X133331X1',
      '22S1111S22',
      '1112XX2111',
    ],
    [
      'S333XX333S',
      '3X223322X3',
      '322S22S223',
      '21X2222X12',
      '1122332211',
    ],
  ];

  const ROW_COLORS = ['#f43f5e', '#fb923c', '#fbbf24', '#5eead4', '#38bdf8'];

  let paddleX = W / 2;
  let paddleW = 118;
  let basePaddleW = 118;
  let wideTimer = 0;
  let pierceTimer = 0;
  let keys = { left: false, right: false };

  let balls = [];
  let bricks = [];
  let powerups = [];
  let particles = [];

  let score = 0;
  let combo = 0;
  let level = 1;
  let lives = 3;
  let launched = false;
  let paused = false;
  let gameOver = false;
  let shake = 0;
  let rafId = 0;
  let lastTime = 0;

  function buildLevel(lvl) {
    bricks = [];
    powerups = [];
    const layout = LEVELS[(lvl - 1) % LEVELS.length];
    const extraHp = Math.floor((lvl - 1) / LEVELS.length);
    const cols = 10;
    const pad = 7;
    const bw = (W - 64 - pad * (cols - 1)) / cols;
    const bh = 24;

    layout.forEach((rowStr, r) => {
      for (let c = 0; c < rowStr.length; c++) {
        const ch = rowStr[c];
        if (ch === '.') continue;
        const x = 32 + c * (bw + pad);
        const y = 52 + r * (bh + pad);
        if (ch === 'S') {
          bricks.push({ x, y, w: bw, h: bh, type: 'steel', hp: 99, maxHp: 99, color: '#475569' });
        } else if (ch === 'X') {
          bricks.push({ x, y, w: bw, h: bh, type: 'tnt', hp: 1, maxHp: 1, color: '#f97316' });
        } else {
          const hp = Number(ch) + extraHp;
          bricks.push({ x, y, w: bw, h: bh, type: 'normal', hp, maxHp: hp, color: ROW_COLORS[r % ROW_COLORS.length] });
        }
      }
    });
  }

  function ballSpeed() {
    return Math.min(640, 340 * Math.pow(1.09, level - 1));
  }

  function resetBall() {
    launched = false;
    combo = 0;
    const sp = ballSpeed();
    balls = [{ x: paddleX, y: H - 52, vx: sp * 0.55 * (Math.random() < 0.5 ? 1 : -1), vy: -sp * 0.84, r: 7.5, trail: [] }];
  }

  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 220;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.2, color });
    }
  }

  function maybeDropPowerup(x, y) {
    if (Math.random() > 0.22) return;
    const r = Math.random();
    const kind = r < 0.34 ? 'multi' : r < 0.64 ? 'wide' : r < 0.86 ? 'pierce' : 'life';
    powerups.push({ x, y, vy: 145, kind });
  }

  function detonateAt(cx, cy) {
    shake = 10;
    burst(cx, cy, '#fb923c', 26);
    sound.hit();
    for (let i = bricks.length - 1; i >= 0; i--) {
      const b = bricks[i];
      if (b.type === 'steel') continue;
      const d = Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy);
      if (d < 92) {
        bricks.splice(i, 1);
        score += 30 * level;
        burst(b.x + b.w / 2, b.y + b.h / 2, b.color, 8);
      }
    }
  }

  function remainingBreakable() {
    return bricks.filter((b) => b.type !== 'steel').length;
  }

  function restart() {
    score = 0;
    level = 1;
    lives = 3;
    wideTimer = 0;
    pierceTimer = 0;
    paddleW = basePaddleW;
    paddleX = W / 2;
    particles = [];
    gameOver = false;
    buildLevel(level);
    resetBall();
    onScore(0);
  }

  function update(dt) {
    if (paused || gameOver) return;
    shake = Math.max(0, shake - dt * 28);
    if (wideTimer > 0) {
      wideTimer = Math.max(0, wideTimer - dt);
      paddleW = wideTimer > 0 ? 174 : basePaddleW;
    }
    if (pierceTimer > 0) pierceTimer = Math.max(0, pierceTimer - dt);

    if (keys.left) paddleX = Math.max(paddleW / 2, paddleX - dt * 560);
    if (keys.right) paddleX = Math.min(W - paddleW / 2, paddleX + dt * 560);

    if (!launched) {
      balls[0].x = paddleX;
      balls[0].y = H - 52;
      return;
    }

    // Power-ups falling
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.y += p.vy * dt;
      if (p.y >= H - 40 && p.y <= H - 16 && Math.abs(p.x - paddleX) <= paddleW / 2 + 14) {
        sound.powerup();
        if (p.kind === 'wide') wideTimer = 10;
        else if (p.kind === 'pierce') pierceTimer = 7;
        else if (p.kind === 'life') lives = Math.min(5, lives + 1);
        else if (p.kind === 'multi' && balls.length < 5) {
          const src = balls[0];
          balls.push({ x: src.x, y: src.y, vx: -src.vx, vy: src.vy, r: 7.5, trail: [] });
          balls.push({ x: src.x, y: src.y, vx: src.vx * 0.7, vy: -Math.abs(src.vy), r: 7.5, trail: [] });
        }
        powerups.splice(i, 1);
      } else if (p.y > H + 20) {
        powerups.splice(i, 1);
      }
    }

    const alive = [];
    for (const b of balls) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 8) b.trail.shift();

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); sound.click(); }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); sound.click(); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); sound.click(); }

      const py = H - 36;
      if (b.vy > 0 && b.y + b.r >= py && b.y - b.r <= py + 14 && Math.abs(b.x - paddleX) <= paddleW / 2 + b.r) {
        const hit = (b.x - paddleX) / (paddleW / 2);
        const sp = Math.min(720, Math.hypot(b.vx, b.vy) * 1.015);
        const ang = hit * (Math.PI * 0.37) - Math.PI / 2;
        b.vx = Math.cos(ang) * sp;
        b.vy = Math.sin(ang) * sp;
        b.y = py - b.r;
        combo = 0;
        sound.click();
      }

      for (let i = bricks.length - 1; i >= 0; i--) {
        const br = bricks[i];
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          if (br.type === 'steel') {
            b.vy = -b.vy;
            sound.click();
            break;
          }

          if (pierceTimer <= 0) {
            const overlapX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
            const overlapY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
            if (overlapX < overlapY) b.vx = -b.vx;
            else b.vy = -b.vy;
          }

          br.hp -= 1;
          combo += 1;
          shake = Math.max(shake, 3);
          if (br.hp <= 0) {
            const cx = br.x + br.w / 2;
            const cy = br.y + br.h / 2;
            bricks.splice(i, 1);
            if (br.type === 'tnt') {
              detonateAt(cx, cy);
            } else {
              burst(cx, cy, br.color, 11);
              maybeDropPowerup(cx, cy);
              sound.score();
            }
            score += (20 + Math.min(10, combo) * 5) * level;
            onScore(score);
          } else {
            sound.hit();
          }
          break;
        }
      }

      if (b.y - b.r < H) alive.push(b);
    }

    balls = alive;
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

    if (remainingBreakable() === 0) {
      level += 1;
      score += 200 * level;
      onScore(score);
      sound.powerup();
      buildLevel(level);
      resetBall();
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

    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, W, H);

    // Bricks
    for (const br of bricks) {
      ctx.fillStyle = br.color;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 4);
      ctx.fill();

      if (br.type === 'tnt') {
        ctx.fillStyle = '#0b0d14';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', br.x + br.w / 2, br.y + br.h / 2 + 1);
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
      } else if (br.type === 'steel') {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (br.hp > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#090d14';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(br.hp), br.x + br.w / 2, br.y + br.h / 2 + 1);
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
      }
    }

    // Falling power-ups
    const pColors = { multi: '#38bdf8', wide: '#5eead4', pierce: '#fbbf24', life: '#f43f5e' };
    const pLabels = { multi: '×3', wide: '↔', pierce: '⚡', life: '+' };
    for (const p of powerups) {
      ctx.fillStyle = pColors[p.kind];
      ctx.beginPath();
      ctx.roundRect(p.x - 13, p.y - 10, 26, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#090d14';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pLabels[p.kind], p.x, p.y + 1);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }

    // Paddle
    ctx.fillStyle = wideTimer > 0 ? '#5eead4' : '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(paddleX - paddleW / 2, H - 36, paddleW, 13, 6);
    ctx.fill();

    // Balls + trail
    for (const b of balls) {
      for (let i = 0; i < b.trail.length; i++) {
        ctx.globalAlpha = (i / b.trail.length) * 0.28;
        ctx.fillStyle = pierceTimer > 0 ? '#fbbf24' : '#5eead4';
        ctx.beginPath();
        ctx.arc(b.trail[i].x, b.trail[i].y, b.r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = pierceTimer > 0 ? '#fbbf24' : '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.55);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // HUD
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`Level ${level}`, 32, 28);
    if (pierceTimer > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`PIERCE ${pierceTimer.toFixed(1)}s`, 110, 28);
    }
    ctx.fillStyle = '#f43f5e';
    ctx.textAlign = 'right';
    ctx.fillText('●'.repeat(Math.max(0, lives)), W - 32, 28);
    ctx.textAlign = 'left';

    if (!launched && !gameOver) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText('Klick oder Leertaste zum Starten', W / 2, H / 2 + 56);
      ctx.textAlign = 'left';
    }

    if (gameOver) {
      ctx.fillStyle = 'rgba(9,11,15,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score} · Level ${level}`, W / 2, H / 2 + 16);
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
    paddleX = Math.max(paddleW / 2, Math.min(W - paddleW / 2, ((e.clientX - r.left) / r.width) * W));
  };
  const onPointerDown = () => {
    if (gameOver) restart();
    else if (!launched) { launched = true; sound.click(); }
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
