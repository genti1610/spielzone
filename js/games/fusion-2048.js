// Fusion 2048 — Polished classic with Undo, crisp palette & swipe controls
export function mountFusion2048(container, { onScore, sound }) {
  const SIZE = 4;
  const W = 460;
  const H = 460;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const colors = {
    0: ['#1a2133', '#1a2133'],
    2: ['#1f2d47', '#eef2ff'],
    4: ['#243b5c', '#eef2ff'],
    8: ['#0d9488', '#eef2ff'],
    16: ['#0284c7', '#eef2ff'],
    32: ['#4f46e5', '#eef2ff'],
    64: ['#7c3aed', '#eef2ff'],
    128: ['#a78bfa', '#0b0d14'],
    256: ['#5eead4', '#041514'],
    512: ['#38bdf8', '#041514'],
    1024: ['#fb7185', '#0b0d14'],
    2048: ['#fbbf24', '#0b0d14'],
  };

  let grid = [];
  let prevState = null;
  let score = 0;
  let paused = false;
  let gameOver = false;
  let touchStart = null;

  function emptyCells() {
    const cells = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) cells.push([r, c]);
      }
    }
    return cells;
  }

  function addRandomTile() {
    const empty = emptyCells();
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
  }

  function canMove() {
    if (emptyCells().length > 0) return true;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = grid[r][c];
        if (r + 1 < SIZE && grid[r + 1][c] === v) return true;
        if (c + 1 < SIZE && grid[r][c + 1] === v) return true;
      }
    }
    return false;
  }

  function slideLine(line) {
    const filtered = line.filter((x) => x !== 0);
    const result = [];
    let gained = 0;
    for (let i = 0; i < filtered.length; i++) {
      if (filtered[i] === filtered[i + 1]) {
        const val = filtered[i] * 2;
        result.push(val);
        gained += val;
        i++;
      } else {
        result.push(filtered[i]);
      }
    }
    while (result.length < SIZE) result.push(0);
    return { result, gained };
  }

  function move(dir) {
    if (paused || gameOver) return;
    const snapshot = grid.map((row) => [...row]);
    const prevScore = score;
    let moved = false;
    let gainedTotal = 0;

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < SIZE; r++) {
        const src = dir === 'left' ? [...grid[r]] : [...grid[r]].reverse();
        const { result, gained } = slideLine(src);
        const finalRow = dir === 'left' ? result : result.reverse();
        if (finalRow.some((v, i) => v !== grid[r][i])) moved = true;
        grid[r] = finalRow;
        gainedTotal += gained;
      }
    } else {
      for (let c = 0; c < SIZE; c++) {
        const col = grid.map((row) => row[c]);
        const src = dir === 'up' ? col : col.reverse();
        const { result, gained } = slideLine(src);
        const finalCol = dir === 'up' ? result : result.reverse();
        if (finalCol.some((v, i) => v !== grid[i][c])) moved = true;
        for (let r = 0; r < SIZE; r++) grid[r][c] = finalCol[r];
        gainedTotal += gained;
      }
    }

    if (!moved) return;
    prevState = { grid: snapshot, score: prevScore };
    score += gainedTotal;
    onScore(score);
    addRandomTile();
    if (gainedTotal > 0) sound.score();
    else sound.click();
    if (!canMove()) {
      gameOver = true;
      sound.gameover();
    }
    draw();
  }

  function undo() {
    if (!prevState || paused) return;
    grid = prevState.grid;
    score = prevState.score;
    gameOver = false;
    prevState = null;
    onScore(score);
    sound.click();
    draw();
  }

  function restart() {
    grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    prevState = null;
    score = 0;
    gameOver = false;
    addRandomTile();
    addRandomTile();
    onScore(0);
    draw();
  }

  function draw() {
    ctx.fillStyle = '#0d1220';
    ctx.fillRect(0, 0, W, H);

    const gap = 14;
    const cell = (W - gap * (SIZE + 1)) / SIZE;

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = grid[r][c];
        const x = gap + c * (cell + gap);
        const y = gap + r * (cell + gap);
        const [bg, fg] = colors[v] || ['#f472b6', '#0b0d14'];

        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 12);
        ctx.fill();

        if (v > 0) {
          ctx.fillStyle = fg;
          ctx.font = `800 ${v >= 1024 ? 28 : v >= 128 ? 32 : 38}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
        }
      }
    }

    if (gameOver) {
      ctx.fillStyle = 'rgba(6,8,15,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#eef2ff';
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.fillText('KEINE ZÜGE MEHR', W / 2, H / 2 - 20);
      ctx.fillStyle = '#5eead4';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 16);
      ctx.fillStyle = '#9aa6c7';
      ctx.font = '500 15px system-ui, sans-serif';
      ctx.fillText('Z = Rückgängig · R = Neustart', W / 2, H / 2 + 52);
    }
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { e.preventDefault(); move('left'); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); move('right'); }
    else if (k === 'arrowup' || k === 'w') { e.preventDefault(); move('up'); }
    else if (k === 'arrowdown' || k === 's') { e.preventDefault(); move('down'); }
    else if (k === 'z') { e.preventDefault(); undo(); }
  };

  const onPointerDown = (e) => {
    touchStart = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e) => {
    if (!touchStart) return;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  restart();

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    },
  };
}
