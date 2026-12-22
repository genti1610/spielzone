// Block Blast — 8x8 drag-and-drop block puzzle with combo streaks, multi-line clears and fair piece generation
import { createHiDPICanvas, pointerToCanvas, drawBevelBlock, drawOverlayCard } from './engine.js';

const SHAPES = [
  [[1]],
  [[1, 1]],
  [[1], [1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 1, 1, 1]],
  [[1], [1], [1], [1]],
  [[1, 1, 1, 1, 1]],
  [[1], [1], [1], [1], [1]],
  [[1, 1], [1, 1]],
  [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
  [[1, 1, 1], [1, 1, 1]],
  [[1, 1], [1, 1], [1, 1]],
  [[1, 0], [1, 0], [1, 1]],
  [[0, 1], [0, 1], [1, 1]],
  [[1, 1, 1], [1, 0, 0]],
  [[1, 1, 1], [0, 0, 1]],
  [[1, 1], [1, 0]],
  [[1, 1], [0, 1]],
  [[0, 1], [1, 1]],
  [[1, 0], [1, 1]],
  [[1, 1, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[0, 0, 1], [0, 1, 0], [1, 0, 0]],
  [[1, 0, 0], [1, 0, 0], [1, 1, 1]],
  [[1, 1, 1], [1, 0, 0], [1, 0, 0]],
];

const COLORS = ['#e8a33d', '#e5664e', '#56c2f0', '#4fbf8e', '#a58be8', '#e86f9d', '#d9d15a'];

export function mountBlockBlast(container, { onScore = () => {}, getBest = () => 0, sound }) {
  const W = 560;
  const H = 700;
  const CELL = 54;
  const BX = (W - CELL * 8) / 2;
  const BY = 96;
  const DOCK_Y = BY + CELL * 8 + 40;
  const SLOT_W = 170;
  const DOCK_CELL = 28;

  const { canvas, ctx } = createHiDPICanvas(container, W, H);

  let grid;
  let tray;
  let score = 0;
  let streak = 0;
  let sinceClear = 0;
  let gameOver = false;
  let paused = false;
  let drag = null; // { idx, px, py }
  let flashRows = [];
  let flashCols = [];
  let particles = [];
  let popups = [];
  let shake = 0;
  let rafId = 0;
  let lastTime = 0;

  const emptyGrid = () => Array.from({ length: 8 }, () => Array(8).fill(null));

  function shapeFits(shape, r, c) {
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const gr = r + y;
        const gc = c + x;
        if (gr < 0 || gr > 7 || gc < 0 || gc > 7 || grid[gr][gc]) return false;
      }
    }
    return true;
  }

  function fitsAnywhere(shape) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (shapeFits(shape, r, c)) return true;
    return false;
  }

  function fillRatio() {
    let n = 0;
    for (const row of grid) for (const v of row) if (v) n++;
    return n / 64;
  }

  function randomPiece(largeBias) {
    const pool = largeBias > 0.5
      ? SHAPES.filter((s) => s.flat().filter(Boolean).length >= 3)
      : SHAPES;
    const shape = pool[Math.floor(Math.random() * pool.length)];
    return { shape, color: COLORS[Math.floor(Math.random() * COLORS.length)], used: false };
  }

  function dealTray() {
    const fill = fillRatio();
    const pressure = Math.min(1, score / 4000);
    for (let attempt = 0; attempt < 60; attempt++) {
      const next = [randomPiece(pressure), randomPiece(pressure), randomPiece(pressure)];
      const fitting = next.filter((p) => fitsAnywhere(p.shape)).length;
      const need = fill > 0.55 ? 2 : fill > 0.4 ? 1 : 0;
      if (fitting >= need) {
        tray = next;
        return;
      }
    }
    tray = [randomPiece(0), randomPiece(0), randomPiece(0)];
  }

  function restart() {
    grid = emptyGrid();
    score = 0;
    streak = 0;
    sinceClear = 0;
    gameOver = false;
    drag = null;
    flashRows = [];
    flashCols = [];
    particles = [];
    popups = [];
    dealTray();
    onScore(0);
  }

  function slotRect(i) {
    const x = (W - SLOT_W * 3) / 2 + i * SLOT_W;
    return { x, y: DOCK_Y, w: SLOT_W, h: 150 };
  }

  function shapeSize(shape, cell) {
    return { w: shape[0].length * cell, h: shape.length * cell };
  }

  function burst(x, y, color, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 240;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.5 + Math.random() * 0.3, max: 0.8, color, s: 3 + Math.random() * 4 });
    }
  }

  function dragAnchor() {
    if (!drag) return null;
    const p = tray[drag.idx];
    const sz = shapeSize(p.shape, CELL);
    const tlx = drag.px - sz.w / 2;
    const tly = drag.py - sz.h / 2 - 54;
    const c = Math.round((tlx - BX) / CELL);
    const r = Math.round((tly - BY) / CELL);
    return { r, c, tlx, tly };
  }

  function place(idx, r, c) {
    const p = tray[idx];
    let cells = 0;
    for (let y = 0; y < p.shape.length; y++) {
      for (let x = 0; x < p.shape[y].length; x++) {
        if (!p.shape[y][x]) continue;
        grid[r + y][c + x] = p.color;
        cells++;
        burst(BX + (c + x + 0.5) * CELL, BY + (r + y + 0.5) * CELL, p.color, 2);
      }
    }
    p.used = true;
    sound.place();

    const rows = [];
    const cols = [];
    for (let i = 0; i < 8; i++) {
      if (grid[i].every(Boolean)) rows.push(i);
      if (grid.every((row) => row[i])) cols.push(i);
    }
    const lines = rows.length + cols.length;
    let gained = cells;

    if (lines > 0) {
      streak += 1;
      sinceClear = 0;
      const colorOf = (rr, cc) => grid[rr][cc] || '#ffffff';
      for (const rr of rows) for (let cc = 0; cc < 8; cc++) burst(BX + (cc + 0.5) * CELL, BY + (rr + 0.5) * CELL, colorOf(rr, cc), 5);
      for (const cc of cols) for (let rr = 0; rr < 8; rr++) burst(BX + (cc + 0.5) * CELL, BY + (rr + 0.5) * CELL, colorOf(rr, cc), 5);
      flashRows = rows;
      flashCols = cols;
      setTimeout(() => { flashRows = []; flashCols = []; }, 260);
      for (const rr of rows) for (let cc = 0; cc < 8; cc++) grid[rr][cc] = null;
      for (const cc of cols) for (let rr = 0; rr < 8; rr++) grid[rr][cc] = null;
      const mult = 1 + (streak - 1) * 0.5;
      gained += Math.round(lines * lines * 10 * mult);
      sound.clearLine(streak);
      shake = Math.min(10, 3 + lines * 2);
      popups.push({ x: W / 2, y: BY + CELL * 4, text: lines > 1 ? `${lines} Linien` : 'Linie', sub: streak > 1 ? `Serie x${streak}` : '', life: 1.1 });
      if (grid.every((row) => row.every((v) => !v))) {
        gained += 500;
        popups.push({ x: W / 2, y: BY + CELL * 3, text: 'Brett leer', sub: '+500', life: 1.4 });
      }
    } else {
      sinceClear += 1;
      if (sinceClear >= 3) streak = 0;
    }

    score += gained;
    onScore(score);

    if (tray.every((t) => t.used)) dealTray();
    if (tray.filter((t) => !t.used).every((t) => !fitsAnywhere(t.shape))) {
      gameOver = true;
      sound.gameover();
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0.1) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.fillStyle = '#0f1013';
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#a1a6b3';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Serie', 40, 44);
    ctx.fillStyle = '#eef0f5';
    ctx.font = '600 28px ui-monospace, Menlo, monospace';
    ctx.fillText(String(score), 40, 78);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#a1a6b3';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText('Bestwert', W - 40, 44);
    ctx.fillStyle = '#eef0f5';
    ctx.font = '600 20px ui-monospace, Menlo, monospace';
    ctx.fillText(String(Math.max(getBest(), score)), W - 40, 74);
    ctx.textAlign = 'left';

    // Streak pips
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < Math.max(0, 3 - sinceClear) && streak > 0 ? '#56c2f0' : '#262932';
      ctx.beginPath();
      ctx.roundRect(40 + i * 18, 52, 14, 4, 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7c8291';
    ctx.font = '500 11px ui-monospace, Menlo, monospace';
    ctx.fillText(`x${Math.max(1, streak)}`, 98, 57);

    // Board well
    ctx.fillStyle = '#08090b';
    ctx.beginPath();
    ctx.roundRect(BX - 10, BY - 10, CELL * 8 + 20, CELL * 8 + 20, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(238,240,245,0.1)';
    ctx.stroke();

    const anchor = dragAnchor();
    const valid = anchor && shapeFits(tray[drag.idx].shape, anchor.r, anchor.c);

    // Preview-completing lines
    let hiRows = new Set();
    let hiCols = new Set();
    if (valid) {
      const sh = tray[drag.idx].shape;
      const tmp = grid.map((row) => row.slice());
      for (let y = 0; y < sh.length; y++) for (let x = 0; x < sh[y].length; x++) if (sh[y][x]) tmp[anchor.r + y][anchor.c + x] = 'x';
      for (let i = 0; i < 8; i++) {
        if (tmp[i].every(Boolean)) hiRows.add(i);
        if (tmp.every((row) => row[i])) hiCols.add(i);
      }
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const x = BX + c * CELL;
        const y = BY + r * CELL;
        const flash = flashRows.includes(r) || flashCols.includes(c);
        const hi = hiRows.has(r) || hiCols.has(c);
        const col = grid[r][c];
        if (col) {
          drawBevelBlock(ctx, x + 2, y + 2, CELL - 4, CELL - 4, flash ? '#ffffff' : col, 6, 3);
        } else {
          ctx.fillStyle = hi ? 'rgba(86,194,240,0.28)' : (r + c) % 2 ? '#14161b' : '#111318';
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 6);
          ctx.fill();
        }
        if (hi && col) {
          ctx.strokeStyle = '#56c2f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 6);
          ctx.stroke();
        }
      }
    }

    // Ghost
    if (anchor && valid) {
      const p = tray[drag.idx];
      ctx.globalAlpha = 0.45;
      for (let y = 0; y < p.shape.length; y++) for (let x = 0; x < p.shape[y].length; x++) {
        if (!p.shape[y][x]) continue;
        drawBevelBlock(ctx, BX + (anchor.c + x) * CELL + 2, BY + (anchor.r + y) * CELL + 2, CELL - 4, CELL - 4, p.color, 6, 0);
      }
      ctx.globalAlpha = 1;
    }

    // Dock
    ctx.fillStyle = '#7c8291';
    ctx.font = '500 12px system-ui, sans-serif';
    ctx.fillText('Teile aufs Brett ziehen', BX, DOCK_Y - 14);
    for (let i = 0; i < 3; i++) {
      const s = slotRect(i);
      ctx.fillStyle = '#14161b';
      ctx.beginPath();
      ctx.roundRect(s.x + 6, s.y, s.w - 12, s.h, 14);
      ctx.fill();
      const p = tray[i];
      if (!p || p.used || (drag && drag.idx === i)) continue;
      const sz = shapeSize(p.shape, DOCK_CELL);
      const ox = s.x + (s.w - sz.w) / 2;
      const oy = s.y + (s.h - sz.h) / 2;
      const playable = fitsAnywhere(p.shape);
      ctx.globalAlpha = playable ? 1 : 0.35;
      for (let y = 0; y < p.shape.length; y++) for (let x = 0; x < p.shape[y].length; x++) {
        if (p.shape[y][x]) drawBevelBlock(ctx, ox + x * DOCK_CELL + 1, oy + y * DOCK_CELL + 1, DOCK_CELL - 2, DOCK_CELL - 2, p.color, 4, 2);
      }
      ctx.globalAlpha = 1;
    }

    // Dragged piece
    if (drag) {
      const p = tray[drag.idx];
      const sz = shapeSize(p.shape, CELL);
      const tlx = drag.px - sz.w / 2;
      const tly = drag.py - sz.h / 2 - 54;
      for (let y = 0; y < p.shape.length; y++) for (let x = 0; x < p.shape[y].length; x++) {
        if (p.shape[y][x]) drawBevelBlock(ctx, tlx + x * CELL + 2, tly + y * CELL + 2, CELL - 4, CELL - 4, p.color, 6, 6);
      }
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;

    // Popups
    for (const pp of popups) {
      ctx.globalAlpha = Math.min(1, pp.life * 1.6);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef0f5';
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.fillText(pp.text, pp.x, pp.y - (1.4 - pp.life) * 30);
      if (pp.sub) {
        ctx.fillStyle = '#56c2f0';
        ctx.font = '600 18px ui-monospace, Menlo, monospace';
        ctx.fillText(pp.sub, pp.x, pp.y + 26 - (1.4 - pp.life) * 30);
      }
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;

    if (gameOver) {
      drawOverlayCard(ctx, W, H, { title: 'Kein Zug mehr', subtitle: `Punkte ${score}`, hint: 'Klick für neue Runde' });
    }
    ctx.restore();
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      shake = Math.max(0, shake - dt * 30);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 500 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].life -= dt;
        if (popups[i].life <= 0) popups.splice(i, 1);
      }
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onDown = (e) => {
    if (paused) return;
    if (gameOver) { restart(); return; }
    const m = pointerToCanvas(e, canvas, W, H);
    for (let i = 0; i < 3; i++) {
      const s = slotRect(i);
      const p = tray[i];
      if (!p || p.used) continue;
      if (m.x >= s.x && m.x <= s.x + s.w && m.y >= s.y && m.y <= s.y + s.h) {
        drag = { idx: i, px: m.x, py: m.y };
        canvas.setPointerCapture?.(e.pointerId);
        sound.click();
        break;
      }
    }
  };
  const onMove = (e) => {
    if (!drag) return;
    const m = pointerToCanvas(e, canvas, W, H);
    drag.px = m.x;
    drag.py = m.y;
  };
  const onUp = () => {
    if (!drag) return;
    const a = dragAnchor();
    const p = tray[drag.idx];
    const idx = drag.idx;
    drag = null;
    if (a && shapeFits(p.shape, a.r, a.c)) place(idx, a.r, a.c);
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; if (!v) lastTime = 0; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    },
  };
}
