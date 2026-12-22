// Turbo Snake — Level obstacle stages, smooth eyes, combo timer & exponential speed
export function mountHexSnake(container, { onScore, sound }) {
  const COLS = 26;
  const ROWS = 18;
  const CELL = 26;
  const W = COLS * CELL;
  const H = ROWS * CELL;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Stage obstacle maps (x, y) — safe center spawn kept open
  function wallsForStage(stage) {
    const out = [];
    if (stage >= 2) {
      for (let x = 9; x <= 16; x++) out.push({ x, y: 4 });
    }
    if (stage >= 3) {
      for (let x = 9; x <= 16; x++) out.push({ x, y: 13 });
    }
    if (stage >= 4) {
      for (let y = 6; y <= 11; y++) { out.push({ x: 4, y }); out.push({ x: 21, y }); }
    }
    return out;
  }

  let snake = [];
  let walls = [];
  let stage = 1;
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let apple = null;
  let gold = null;
  let goldTimer = 0;
  let slowTimer = 0;
  let boost = false;
  let score = 0;
  let tickAcc = 0;
  let paused = false;
  let gameOver = false;
  let rafId = 0;
  let lastTime = 0;
  let touchStart = null;

  function isBlocked(x, y) {
    return snake.some((s) => s.x === x && s.y === y) || walls.some((w) => w.x === x && w.y === y);
  }

  function randomEmpty() {
    for (let tries = 0; tries < 200; tries++) {
      const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!isBlocked(p.x, p.y)) return p;
    }
    return { x: 1, y: 1 };
  }

  function restart() {
    stage = 1;
    walls = wallsForStage(stage);
    snake = [
      { x: 13, y: 9 },
      { x: 12, y: 9 },
      { x: 11, y: 9 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    apple = randomEmpty();
    gold = null;
    goldTimer = 0;
    slowTimer = 0;
    score = 0;
    tickAcc = 0;
    gameOver = false;
    onScore(0);
  }

  function step() {
    dir = nextDir;
    const head = {
      x: (snake[0].x + dir.x + COLS) % COLS,
      y: (snake[0].y + dir.y + ROWS) % ROWS,
    };

    if (isBlocked(head.x, head.y)) {
      gameOver = true;
      sound.gameover();
      return;
    }

    snake.unshift(head);

    if (head.x === apple.x && head.y === apple.y) {
      score += 10 * stage;
      const newStage = Math.min(4, 1 + Math.floor(score / 120));
      if (newStage > stage) {
        stage = newStage;
        walls = wallsForStage(stage).filter((w) => !snake.some((s) => s.x === w.x && s.y === w.y));
        sound.powerup();
      } else {
        sound.score();
      }
      onScore(score);
      apple = randomEmpty();
      if (!gold && Math.random() < 0.3) {
        gold = { ...randomEmpty(), kind: Math.random() < 0.4 ? 'slow' : 'gold' };
        goldTimer = 7;
      }
    } else if (gold && head.x === gold.x && head.y === gold.y) {
      if (gold.kind === 'slow') {
        slowTimer = 6;
        score += 25;
      } else {
        score += 50;
        snake.push({ ...snake[snake.length - 1] });
      }
      onScore(score);
      sound.powerup();
      gold = null;
    } else {
      snake.pop();
    }
  }

  function setDir(x, y) {
    if (x === -dir.x && y === -dir.y) return;
    nextDir = { x, y };
  }

  function update(dt) {
    if (paused || gameOver) return;
    if (gold) {
      goldTimer -= dt;
      if (goldTimer <= 0) gold = null;
    }
    if (slowTimer > 0) slowTimer = Math.max(0, slowTimer - dt);

    const baseRate = Math.min(18, 7.5 * Math.pow(1.12, stage - 1) + score / 280);
    const rate = slowTimer > 0 ? baseRate * 0.68 : boost ? baseRate * 1.6 : baseRate;
    const interval = 1 / rate;
    tickAcc += dt;
    while (tickAcc >= interval) {
      tickAcc -= interval;
      step();
      if (gameOver) break;
    }
  }

  function draw() {
    ctx.fillStyle = '#091214';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += CELL) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += CELL) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Walls
    ctx.fillStyle = '#334155';
    for (const w of walls) {
      ctx.beginPath();
      ctx.roundRect(w.x * CELL + 1, w.y * CELL + 1, CELL - 2, CELL - 2, 4);
      ctx.fill();
    }

    // Apple
    if (apple) {
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(apple.x * CELL + CELL / 2, apple.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bonus / Slow crystal
    if (gold) {
      ctx.fillStyle = gold.kind === 'slow' ? '#38bdf8' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(gold.x * CELL + CELL / 2, gold.y * CELL + CELL / 2, CELL * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snake body
    snake.forEach((s, i) => {
      const t = i / Math.max(1, snake.length);
      ctx.fillStyle = i === 0 ? '#f1f5f9' : `rgba(94,234,212,${1 - t * 0.55})`;
      ctx.beginPath();
      ctx.roundRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4, 6);
      ctx.fill();
    });

    // Head eyes tracking direction
    const h = snake[0];
    if (h) {
      const hx = h.x * CELL + CELL / 2 + dir.x * 5;
      const hy = h.y * CELL + CELL / 2 + dir.y * 5;
      ctx.fillStyle = '#091214';
      ctx.beginPath();
      ctx.arc(hx - dir.y * 4, hy + dir.x * 4, 2.3, 0, Math.PI * 2);
      ctx.arc(hx + dir.y * 4, hy - dir.x * 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(241,245,249,0.75)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`Stage ${stage}${slowTimer > 0 ? ' · SLOW' : ''}`, 12, 20);

    if (gameOver) {
      ctx.fillStyle = 'rgba(7,9,13,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score} · Stage ${stage}`, W / 2, H / 2 + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText('Klick oder Leertaste für Neustart', W / 2, H / 2 + 48);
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

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'shift') boost = true;
    if (k === 'arrowleft' || k === 'a') { e.preventDefault(); setDir(-1, 0); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); setDir(1, 0); }
    else if (k === 'arrowup' || k === 'w') { e.preventDefault(); setDir(0, -1); }
    else if (k === 'arrowdown' || k === 's') { e.preventDefault(); setDir(0, 1); }
    else if (gameOver && (k === ' ' || k === 'enter')) restart();
  };
  const onKeyUp = (e) => { if (e.key.toLowerCase() === 'shift') boost = false; };
  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    touchStart = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    if (!touchStart) return;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    },
  };
}
