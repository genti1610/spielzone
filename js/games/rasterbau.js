// Rasterbau — 8x8 drag-and-drop block puzzle with combo streaks, multi-line clears and fair piece generation
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  drawOverlayCard,
  isPortrait,
  isTouch,
} from './engine.js';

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

const UI_FONT = 'system-ui, -apple-system, sans-serif';
const MONO_FONT = 'ui-monospace, Menlo, monospace';

const SERIES_GRACE = 3; // placements without a clear before the streak ends
const END_CARD_SEC = 0.8; // show the stuck board before the result card
const RESTART_GUARD_SEC = 1.2;
const CLEAR_SEC = 0.3;
const RETURN_SEC = 0.16;
const DRAG_THRESHOLD = 8;
const TOUCH_LIFT = 58; // gap between fingertip and the lowest block of the dragged piece

export function mountRasterbau(container, { onScore = () => {}, getBest = () => 0, sound }) {
  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let L = null;
  const touch = isTouch();
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let grid;
  let tray;
  let score = 0;
  let streak = 0;
  let sinceClear = 0;
  let linesTotal = 0;
  let moves = 0;
  let gameOver = false;
  let endTime = 0;
  let paused = false;
  let drag = null; // { id, idx, px, py, sx, sy, moved, armed, touch }
  let returning = null; // { idx, x, y, t }
  let clearing = []; // { r, c, color, t }
  let settling = []; // { r, c, t }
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

  const cellCount = (shape) => shape.flat().filter(Boolean).length;
  const BIG_SHAPES = SHAPES.filter((s) => cellCount(s) >= 4);

  function makePiece(shape) {
    return { shape, color: COLORS[Math.floor(Math.random() * COLORS.length)], used: false };
  }

  // Large shapes get steadily more likely as the score grows.
  function randomPiece(pressure) {
    const pool = Math.random() < pressure * 0.6 ? BIG_SHAPES : SHAPES;
    return makePiece(pool[Math.floor(Math.random() * pool.length)]);
  }

  // A fresh tray always contains at least one playable piece (two on a crowded board early on).
  function dealTray() {
    const pressure = Math.min(1, score / 5000);
    const need = fillRatio() > 0.55 && pressure < 0.6 ? 2 : 1;
    for (let attempt = 0; attempt < 80; attempt++) {
      const next = [randomPiece(pressure), randomPiece(pressure), randomPiece(pressure)];
      if (next.filter((p) => fitsAnywhere(p.shape)).length >= need) {
        tray = next;
        return;
      }
    }
    const fitting = SHAPES.filter(fitsAnywhere);
    const sure = fitting.length ? fitting[Math.floor(Math.random() * fitting.length)] : SHAPES[0];
    tray = [makePiece(sure), randomPiece(0), randomPiece(0)];
  }

  function buildLayout(portrait) {
    if (!portrait) {
      return { portrait, cell: 52, bx: 72, by: 94, dockY: 536, dockH: 150, slotW: 170, dockCell: 28, pad: 62 };
    }
    const cell = Math.floor(Math.min(43, (H - 250) / 8));
    const bx = Math.round((W - cell * 8) / 2);
    const by = 74;
    const dockH = 136;
    const boardBottom = by + cell * 8;
    // Dock sits a little below the board, leaving thumb room underneath.
    const dockY = Math.round(boardBottom + 20 + Math.max(0, H - boardBottom - 20 - dockH) * 0.4);
    return { portrait, cell, bx, by, dockY, dockH, slotW: 118, dockCell: 21, pad: 14 };
  }

  function setupCanvas() {
    const portrait = isPortrait(container);
    const nextW = portrait ? 360 : 560;
    const nextH = portrait
      ? Math.max(540, Math.min(780, Math.round((360 * container.clientHeight) / Math.max(1, container.clientWidth))))
      : 700;
    if (canvas && nextW === W && nextH === H) return;
    removeCanvas();
    W = nextW;
    H = nextH;
    L = buildLayout(portrait);
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.webkitTouchCallout = 'none';
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
  }

  function removeCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.remove();
    canvas = null;
  }

  function restart() {
    setupCanvas();
    grid = emptyGrid();
    score = 0;
    streak = 0;
    sinceClear = 0;
    linesTotal = 0;
    moves = 0;
    gameOver = false;
    endTime = 0;
    paused = false;
    drag = null;
    returning = null;
    clearing = [];
    settling = [];
    particles = [];
    popups = [];
    shake = 0;
    dealTray();
    onScore(0);
  }

  function slotRect(i) {
    const x = (W - L.slotW * 3) / 2 + i * L.slotW;
    return { x, y: L.dockY, w: L.slotW, h: L.dockH };
  }

  const shapeSize = (shape, cell) => ({ w: shape[0].length * cell, h: shape.length * cell });

  // Top-left of the dragged piece: above the fingertip on touch, centred on a mouse cursor.
  function dragOrigin() {
    const sz = shapeSize(tray[drag.idx].shape, L.cell);
    return {
      x: drag.px - sz.w / 2,
      y: drag.touch ? drag.py - sz.h - TOUCH_LIFT : drag.py - sz.h / 2,
    };
  }

  // The board position the piece would land on, or null. Preview and drop share this.
  function dragTarget() {
    if (!drag || !drag.moved) return null;
    const shape = tray[drag.idx].shape;
    const o = dragOrigin();
    const rawC = (o.x - L.bx) / L.cell;
    const rawR = (o.y - L.by) / L.cell;
    const maxC = 8 - shape[0].length;
    const maxR = 8 - shape.length;
    // Tolerate a little overshoot past the board edge.
    if (rawC < -0.8 || rawC > maxC + 0.8 || rawR < -0.8 || rawR > maxR + 0.8) return null;
    const c = Math.max(0, Math.min(maxC, Math.round(rawC)));
    const r = Math.max(0, Math.min(maxR, Math.round(rawR)));
    return shapeFits(shape, r, c) ? { r, c } : null;
  }

  function fullLines(cells) {
    const rows = [];
    const cols = [];
    for (let i = 0; i < 8; i++) {
      if (cells[i].every(Boolean)) rows.push(i);
      if (cells.every((row) => row[i])) cols.push(i);
    }
    return { rows, cols };
  }

  const multiplier = (s) => 1 + Math.max(0, s - 1) * 0.5;

  function place(idx, r, c) {
    const p = tray[idx];
    const { cell, bx, by } = L;
    let cells = 0;
    for (let y = 0; y < p.shape.length; y++) {
      for (let x = 0; x < p.shape[y].length; x++) {
        if (!p.shape[y][x]) continue;
        grid[r + y][c + x] = p.color;
        settling.push({ r: r + y, c: c + x, t: 0 });
        cells++;
      }
    }
    p.used = true;
    moves++;
    sound.place();

    const { rows, cols } = fullLines(grid);
    const lines = rows.length + cols.length;
    let gained = cells;

    if (lines > 0) {
      streak += 1;
      sinceClear = 0;
      linesTotal += lines;
      const midR = r + (p.shape.length - 1) / 2;
      const midC = c + (p.shape[0].length - 1) / 2;
      const gone = new Set();
      for (const rr of rows) for (let cc = 0; cc < 8; cc++) gone.add(rr * 8 + cc);
      for (const cc of cols) for (let rr = 0; rr < 8; rr++) gone.add(rr * 8 + cc);
      for (const key of gone) {
        const rr = Math.floor(key / 8);
        const cc = key % 8;
        const color = grid[rr][cc];
        // Wave outwards from the placed piece.
        const delay = (Math.abs(rr - midR) + Math.abs(cc - midC)) * 0.022;
        clearing.push({ r: rr, c: cc, color, t: -delay });
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 40 + Math.random() * 110;
          particles.push({
            x: bx + (cc + 0.5) * cell,
            y: by + (rr + 0.5) * cell,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 50,
            life: 0.45 + delay,
            max: 0.55,
            delay,
            color,
            s: 3 + Math.random() * 3,
          });
        }
      }
      for (const key of gone) grid[Math.floor(key / 8)][key % 8] = null;
      settling = settling.filter((s) => !gone.has(s.r * 8 + s.c));

      gained += Math.round(lines * lines * 10 * multiplier(streak));
      sound.clearLine(streak);
      if (!calm) shake = Math.min(6, 1 + lines * 1.5);
      const emptied = grid.every((row) => row.every((v) => !v));
      if (emptied) {
        gained += 500;
        sound.powerup();
      }
      const names = ['', 'Linie', 'Doppel', 'Dreifach', 'Vierfach'];
      const sub = [`+${gained}`];
      if (streak > 1) sub.push(`Serie ${streak}`);
      popups.push({
        x: W / 2,
        y: by + cell * Math.max(1.5, Math.min(6.5, midR + 0.5)),
        text: emptied ? 'Brett leer' : names[lines] || `${lines} Linien`,
        sub: sub.join(' · '),
        life: 1.2,
      });
    } else {
      sinceClear += 1;
      if (sinceClear >= SERIES_GRACE) streak = 0;
    }

    score += gained;
    onScore(score);

    if (tray.every((t) => t.used)) dealTray();
    if (tray.every((t) => t.used || !fitsAnywhere(t.shape))) {
      gameOver = true;
      endTime = 0;
    }
  }

  // ---- Drawing -----------------------------------------------------------

  function drawPiece(shape, color, ox, oy, cell, gap, radius, elevation) {
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (shape[y][x]) drawBevelBlock(ctx, ox + x * cell + gap, oy + y * cell + gap, cell - gap * 2, cell - gap * 2, color, radius, elevation);
      }
    }
  }

  function drawHeader() {
    const { portrait, pad } = L;
    const left = portrait ? pad : L.bx - 10;
    const right = W - left;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a1a6b3';
    ctx.font = `500 13px ${UI_FONT}`;
    ctx.fillText('Punkte', left, portrait ? 20 : 30);
    ctx.fillStyle = '#eef0f5';
    ctx.font = `600 28px ${MONO_FONT}`;
    ctx.fillText(score.toLocaleString('de-DE'), left, portrait ? 50 : 62);

    // Streak: multiplier plus the placements left to keep it alive
    ctx.textAlign = 'center';
    const on = streak > 0;
    ctx.fillStyle = on ? '#56c2f0' : '#7c8291';
    ctx.font = `600 13px ${UI_FONT}`;
    const label = on ? `Serie ${streak} · ×${multiplier(streak).toLocaleString('de-DE')}` : `Linien ${linesTotal}`;
    ctx.fillText(label, W / 2, portrait ? 30 : 42);
    for (let i = 0; i < SERIES_GRACE; i++) {
      ctx.fillStyle = on && i < SERIES_GRACE - sinceClear ? '#56c2f0' : '#262932';
      ctx.beginPath();
      ctx.roundRect(W / 2 - 26 + i * 18, portrait ? 40 : 52, 14, 4, 2);
      ctx.fill();
    }
    ctx.textAlign = 'left';
  }

  function drawBoard(target) {
    const { cell, bx, by, portrait } = L;
    const rim = portrait ? 6 : 10;
    ctx.fillStyle = '#08090b';
    ctx.beginPath();
    ctx.roundRect(bx - rim, by - rim, cell * 8 + rim * 2, cell * 8 + rim * 2, portrait ? 11 : 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(238,240,245,0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Lines the current drop would complete take on the dragged colour.
    let preview = { rows: [], cols: [] };
    let color = null;
    if (target) {
      const p = tray[drag.idx];
      const tmp = grid.map((row) => row.slice());
      p.shape.forEach((row, y) => row.forEach((v, x) => { if (v) tmp[target.r + y][target.c + x] = p.color; }));
      preview = fullLines(tmp);
      color = p.color;
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const x = bx + c * cell;
        const y = by + r * cell;
        const hi = preview.rows.includes(r) || preview.cols.includes(c);
        const col = grid[r][c];
        ctx.fillStyle = (r + c) % 2 ? '#14161b' : '#111318';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, cell - 4, cell - 4, 6);
        ctx.fill();
        if (col) {
          const s = settling.find((q) => q.r === r && q.c === c);
          const grow = s && !calm ? Math.sin(Math.min(1, s.t / 0.16) * Math.PI) * 2 : 0;
          drawBevelBlock(ctx, x + 2 - grow, y + 2 - grow, cell - 4 + grow * 2, cell - 4 + grow * 2, hi ? color : col, 6, 3);
        }
      }
    }

    if (color) {
      ctx.strokeStyle = '#eef0f5';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(238,240,245,0.16)';
      const strip = (x, y, w, h) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 8);
        ctx.fill();
        ctx.stroke();
      };
      for (const r of preview.rows) strip(bx, by + r * cell, cell * 8, cell);
      for (const c of preview.cols) strip(bx + c * cell, by, cell, cell * 8);
    }

    for (const q of clearing) {
      const k = Math.max(0, q.t) / CLEAR_SEC;
      if (k >= 1) continue;
      const size = (cell - 4) * (1 - k * k);
      const x = bx + q.c * cell + (cell - size) / 2;
      const y = by + q.r * cell + (cell - size) / 2;
      drawBevelBlock(ctx, x, y, size, size, q.color, 6, 0);
      ctx.fillStyle = `rgba(255,255,255,${q.t < 0 ? 0 : 0.75 * (1 - k)})`;
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, 6);
      ctx.fill();
    }
  }

  function drawHint() {
    const { cell, bx, by } = L;
    const cx = bx + cell * 4;
    const cy = by + cell * 4;
    // a sheet keeps the text off the grid lines
    ctx.fillStyle = 'rgba(23, 25, 30, 0.96)';
    ctx.beginPath();
    ctx.roundRect(bx + 12, cy - 40, cell * 8 - 24, 76, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(238, 240, 245, 0.15)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef0f5';
    ctx.font = `600 16px ${UI_FONT}`;
    ctx.fillText(touch ? 'Teil mit dem Finger aufs Brett ziehen' : 'Teil mit der Maus aufs Brett ziehen', cx, cy - 8, cell * 8 - 40);
    ctx.fillStyle = '#a1a6b3';
    ctx.font = `400 13px ${UI_FONT}`;
    ctx.fillText('Volle Reihen und Spalten lösen sich auf', cx, cy + 18, cell * 8 - 40);
    ctx.textAlign = 'left';
  }

  function dockOrigin(i) {
    const s = slotRect(i);
    const sz = shapeSize(tray[i].shape, L.dockCell);
    return { x: s.x + (s.w - sz.w) / 2, y: s.y + (s.h - sz.h) / 2 };
  }

  function drawDock() {
    for (let i = 0; i < 3; i++) {
      const s = slotRect(i);
      ctx.fillStyle = '#14161b';
      ctx.beginPath();
      ctx.roundRect(s.x + 4, s.y, s.w - 8, s.h, 14);
      ctx.fill();
      const p = tray[i];
      if (!p || p.used || (drag && drag.moved && drag.idx === i) || (returning && returning.idx === i)) continue;
      const o = dockOrigin(i);
      ctx.globalAlpha = fitsAnywhere(p.shape) ? 1 : 0.3;
      drawPiece(p.shape, p.color, o.x, o.y, L.dockCell, 1, 4, 2);
      ctx.globalAlpha = 1;
    }
  }

  function draw() {
    const { cell, bx, by } = L;
    ctx.fillStyle = '#0f1013';
    ctx.fillRect(0, 0, W, H);
    drawHeader();

    const target = dragTarget();
    ctx.save();
    if (shake > 0.1) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBoard(target);
    ctx.restore();

    if (moves === 0 && !(drag && drag.moved)) drawHint();
    drawDock();

    if (returning) {
      const p = tray[returning.idx];
      const k = 1 - (1 - returning.t / RETURN_SEC) ** 2;
      const home = dockOrigin(returning.idx);
      const size = cell + (L.dockCell - cell) * k;
      drawPiece(p.shape, p.color, returning.x + (home.x - returning.x) * k, returning.y + (home.y - returning.y) * k, size, 1, 5, 2);
    }

    if (drag && drag.moved) {
      const p = tray[drag.idx];
      const o = dragOrigin();
      ctx.globalAlpha = target ? 0.82 : 0.95;
      drawPiece(p.shape, p.color, o.x, o.y, cell, 3, 6, 6);
      ctx.globalAlpha = 1;
      if (target) {
        // Landing outline stays visible on top of the lifted piece.
        for (let y = 0; y < p.shape.length; y++) {
          for (let x = 0; x < p.shape[y].length; x++) {
            if (!p.shape[y][x]) continue;
            const px = bx + (target.c + x) * cell + 2;
            const py = by + (target.r + y) * cell + 2;
            ctx.beginPath();
            ctx.roundRect(px, py, cell - 4, cell - 4, 6);
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = p.color;
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#eef0f5';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      }
    }

    for (const p of particles) {
      if (p.delay > 0) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;

    for (const pp of popups) {
      const y = pp.y - (1.2 - pp.life) * 28;
      ctx.globalAlpha = Math.min(1, pp.life * 1.6);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(8,9,11,0.9)';
      ctx.lineWidth = 5;
      ctx.fillStyle = '#eef0f5';
      ctx.font = `700 28px ${UI_FONT}`;
      ctx.strokeText(pp.text, pp.x, y);
      ctx.fillText(pp.text, pp.x, y);
      ctx.fillStyle = '#56c2f0';
      ctx.font = `600 15px ${MONO_FONT}`;
      ctx.strokeText(pp.sub, pp.x, y + 24);
      ctx.fillText(pp.sub, pp.x, y + 24);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;

    if (gameOver && endTime >= END_CARD_SEC) {
      drawOverlayCard(ctx, W, H, {
        title: 'Kein Zug mehr',
        subtitle: `${score.toLocaleString('de-DE')} Punkte · ${linesTotal} Linien`,
        hint: endTime < RESTART_GUARD_SEC ? ' ' : touch ? 'Tippen für neue Runde' : 'Klick für neue Runde',
      });
    } else if (gameOver) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e5664e';
      ctx.font = `600 16px ${UI_FONT}`;
      ctx.fillText('Kein Teil passt mehr', W / 2, L.dockY - 8);
      ctx.textAlign = 'left';
    }
  }

  // ---- Simulation --------------------------------------------------------

  function update(dt) {
    if (paused) return;
    shake = Math.max(0, shake - dt * 24);
    if (gameOver) {
      const before = endTime;
      endTime += dt;
      if (before < END_CARD_SEC && endTime >= END_CARD_SEC) sound.gameover();
    }
    if (returning) {
      returning.t += dt;
      if (returning.t >= RETURN_SEC) returning = null;
    }
    for (const q of clearing) q.t += dt;
    clearing = clearing.filter((q) => q.t < CLEAR_SEC);
    for (const s of settling) s.t += dt;
    settling = settling.filter((s) => s.t < 0.16);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.delay > 0) p.delay -= dt;
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
      }
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].life -= dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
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

  // ---- Input -------------------------------------------------------------

  function onDown(e) {
    if (e.button > 0) return;
    e.preventDefault();
    if (paused || drag) return;
    if (gameOver) {
      if (endTime >= RESTART_GUARD_SEC) restart();
      return;
    }
    const m = pointerToCanvas(e, canvas, W, H);
    for (let i = 0; i < 3; i++) {
      const s = slotRect(i);
      if (!tray[i] || tray[i].used) continue;
      if (m.x >= s.x && m.x <= s.x + s.w && m.y >= s.y && m.y <= s.y + s.h) {
        returning = null;
        const isFinger = e.pointerType !== 'mouse';
        // A finger lifts the piece into view at once; a mouse waits for movement.
        drag = { id: e.pointerId, idx: i, px: m.x, py: m.y, sx: m.x, sy: m.y, moved: isFinger, armed: false, touch: isFinger };
        canvas.setPointerCapture?.(e.pointerId);
        sound.click();
        break;
      }
    }
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const m = pointerToCanvas(e, canvas, W, H);
    drag.px = m.x;
    drag.py = m.y;
    if (Math.hypot(m.x - drag.sx, m.y - drag.sy) > DRAG_THRESHOLD) {
      drag.moved = true;
      drag.armed = true;
    }
  }

  function sendBack() {
    if (!drag) return;
    if (drag.moved) {
      const o = dragOrigin();
      returning = { idx: drag.idx, x: o.x, y: o.y, t: 0 };
    }
    drag = null;
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    // A tap without any movement never places a piece.
    const target = drag.armed ? dragTarget() : null;
    if (!target) {
      sendBack();
      return;
    }
    const idx = drag.idx;
    drag = null;
    place(idx, target.r, target.c);
  }

  function onCancel(e) {
    if (drag && e.pointerId === drag.id) sendBack();
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onBlur() {
    sendBack();
  }

  function onVisibility() {
    if (document.hidden) sendBack();
  }

  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      paused = Boolean(v);
      if (paused) sendBack();
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      removeCanvas();
    },
  };
}
