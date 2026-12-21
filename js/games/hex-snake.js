// Turbo Snake — Smooth Snake with wrap portals, boost & golden apples
export function mountHexSnake(container, { onScore, sound }) {
  const COLS = 24;
  const ROWS = 18;
  const CELL = 26;
  const W = COLS * CELL;
  const H = ROWS * CELL;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let apple = null;
  let gold = null;
  let goldTimer = 0;
  let boost = false;
  let score = 0;
  let tickAcc = 0;
  let paused = false;
  let gameOver = false;
  let rafId = 0;
  let lastTime = 0;
  let touchStart = null;

  function randomEmpty() {
    while (true) {
      const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!snake.some((s) => s.x === p.x && s.y === p.y)) return p;
    }
  }

  function restart() {
    snake = [
      { x: 6, y: 9 },
      { x: 5, y: 9 },
      { x: 4, y: 9 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    apple = randomEmpty();
    gold = null;
    goldTimer = 0;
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

    if (snake.some((s) => s.x === head.x && s.y === head.y)) {
      gameOver = true;
      sound.gameover();
      return;
    }

    snake.unshift(head);

    if (head.x === apple.x && head.y === apple.y) {
      score += 10;
      onScore(score);
      sound.score();
      apple = randomEmpty();
      if (!gold && Math.random() < 0.28) {
        gold = randomEmpty();
        goldTimer = 7.5;
      }
    } else if (gold && head.x === gold.x && head.y === gold.y) {
      score += 40;
      onScore(score);
      sound.powerup();
      gold = null;
      snake.push({ ...snake[snake.length - 1] });
    } else {
      snake.pop();
    }
  }

  function setDir(x, y) {
    if (x === -dir.x && y === -dir.y) return;
    nextDir = { x, y };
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

  const onKeyUp = (e) => {
    if (e.key.toLowerCase() === 'shift') boost = false;
  };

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

  function update(dt) {
    if (paused || gameOver) return;
    if (gold) {
      goldTimer -= dt;
      if (goldTimer <= 0) gold = null;
    }
    const baseRate = Math.min(16, 8 + score / 80);
    const interval = 1 / (boost ? baseRate * 1.65 : baseRate);
    tickAcc += dt;
    while (tickAcc >= interval) {
      tickAcc -= interval;
      step();
      if (gameOver) break;
    }
  }

  function draw() {
    ctx.fillStyle = '#071214';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += CELL) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += CELL) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Apple
    if (apple) {
      ctx.fillStyle = '#fb7185';
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(apple.x * CELL + CELL / 2, apple.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Golden bonus
    if (gold) {
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(gold.x * CELL + CELL / 2, gold.y * CELL + CELL / 2, CELL * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Snake body
    snake.forEach((s, i) => {
      const t = i / Math.max(1, snake.length);
      ctx.fillStyle = i === 0 ? '#eef2ff' : `rgba(94, 234, 212, ${1 - t * 0.55})`;
      ctx.beginPath();
      ctx.roundRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4, 7);
      ctx.fill();
    });

    if (gameOver) {
      ctx.fillStyle = 'rgba(6,8,15,0.74)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef2ff';
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.fillText('SELBSTKISS!', W / 2, H / 2 - 18);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 18);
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
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    },
  };
}
