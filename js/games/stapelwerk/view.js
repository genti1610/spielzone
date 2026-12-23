// Drop Stack picture: one sharp 2D canvas with the field, held piece, previews and the short effects around them.
// All sizes are snapped to whole device pixels, so edges never blur.
import { COLS, ROWS, HIDDEN_ROWS, VISIBLE_ROWS, PIECES, TYPES, N, E, S, W, STAR, typeOf, jointsOf } from './sim.js';
import { calm, clamp } from './ui.js';

// Mineral pigments, index = type (I O T S Z J L, garbage).
export const PIGMENT = ['', '#ece3cf', '#d8653b', '#2f9d93', '#5277dd', '#dba638', '#c9466f', '#86a94e', '#5a5661'];
const HOT = '#fff3e2';
const WIPE = 0.17;
const FALL = 0.13;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, to, k) => { const a = rgb(hex); const b = rgb(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
const alpha = (hex, a) => `rgba(${rgb(hex).join()},${a})`;
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * Where everything goes, in CSS pixels. pads: on-screen keys, rivals: number of other fields, goal: task line on top,
 * menu: size of the start panel (then only the field is shown).
 */
export function arrange(w, h, { pads = false, rivals = 0, goal = false, menu = null } = {}) {
  const wide = w > h * 0.95;
  const low = wide && h < 480;
  const out = { w, h, wide, low, mini: 0, rivals: null };
  if (menu) {
    if (wide) {
      const cell = Math.min((h - (low ? 16 : 44)) / 20, (w - menu.w - 60) / (low ? 12 : 19));
      const room = w - menu.w - (low ? 24 : 60);
      Object.assign(out, { cell, x: Math.max(12, (room - cell * COLS) / 2), y: (h - cell * 20) / 2 });
    } else {
      const cell = Math.min((w - 40) / COLS, (h - 24) / 20);
      Object.assign(out, { cell, x: (w - cell * COLS) / 2, y: Math.min(14, h - menu.h + 70 - cell * 20) });
    }
    return out;
  }
  if (wide) {
    const pad = low ? 6 : clamp(h * 0.026, 12, 24);
    const padW = low && pads ? 176 : 0;
    const perCol = low ? 2 : rivals > 3 ? 3 : Math.max(1, rivals);
    const rCols = rivals ? Math.ceil(rivals / perCol) : 0;
    const label = low ? 15 : 24;
    let mini = 0;
    if (rivals) mini = low ? Math.min(6, Math.floor(((h - 12) / perCol - label) / 20)) : clamp(Math.floor(((h - pad * 2 - (perCol - 1) * 12) / perCol - label) / 20), 4, rivals === 1 ? 17 : 11);
    const rW = rCols * (mini * COLS + (low ? 8 : 18));
    const side = low ? 64 : clamp(w * 0.13, 104, 168);
    const cell = Math.min((h - pad * 2) / 20, (w - padW * 2 - side * 2 - rW - 24) / COLS);
    const boardW = cell * COLS;
    const gap = low ? 8 : 22;
    const total = side * 2 + gap * 2 + boardW + (rW ? rW + gap : 0);
    const left = padW ? Math.max(padW, Math.min((w - boardW) / 2 - side - gap, w - padW - total)) : (w - total) / 2;
    const x = left + side + gap;
    const y = (h - cell * 20) / 2;
    const pc = low ? 12 : clamp(cell * 0.82, 15, 30);
    return Object.assign(out, {
      cell, x, y, mini, side,
      hold: { x: x - gap - side, y, w: side, h: pc * (low ? 3.2 : 4), cell: pc },
      next: { x: x + boardW + gap, y, w: side, cell: pc, col: true, step: Math.min(pc * 3.25, (cell * 20 - pc * (low ? 1.6 : 1)) / 5), head: low ? 14 : 24 },
      stats: { x: x - gap - side, y: y + pc * (low ? 3.2 : 4) + (low ? 24 : 44), w: side },
      rivals: rivals ? { x: x + boardW + gap + side + gap, y, w: rW, h: cell * 20 } : null,
    });
  }
  // Upright: hold, score and previews in one strip above the field.
  const padH = pads ? 140 : 14;
  let top = 6;
  if (goal) top += 46;
  const mini = rivals ? (rivals > 3 ? 3 : 3.4) : 0;
  if (rivals) { out.rivals = { x: 8, y: top, w: w - 16, h: mini * 20 + 6 }; top += mini * 20 + 10; }
  const strip = h < 640 ? 52 : 62;
  const cell = Math.min((w - 12) / COLS, (h - top - strip - padH) / 20);
  const boardW = cell * COLS;
  const spare = h - top - strip - padH - cell * 20;
  const y = top + strip + Math.max(0, spare / 2);
  const x = (w - boardW) / 2;
  const pc = Math.min(12, strip * 0.18);
  const edge = Math.max(10, Math.min(x, 26));
  const nextW = Math.min(196, w * 0.5);
  return Object.assign(out, {
    cell, x, y, mini, side: 66,
    hold: { x: edge, y: y - strip + 14, w: pc * 5.2, h: strip - 22, cell: pc },
    next: { x: w - edge - nextW, y: y - strip + 14, w: nextW, h: strip - 22, cell: pc, col: false, step: nextW / 5, head: 0 },
    stats: { x: edge + pc * 5.2 + 12, y: y - strip + 2, w: w - edge * 2 - nextW - pc * 5.2 - 20 },
  });
}

export function createView(host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ds-canvas';
  host.appendChild(canvas);
  const g = canvas.getContext('2d');
  let dpr = 1;
  let L = null; // layout in CSS px
  let c = 10; // cell in device px
  let X = 0;
  let Y = 0;
  let sprites = new Map();
  let time = 0;
  let trails = [];
  let flashes = [];
  let clear = null;
  let beam = null;
  let nudge = 0;
  let speed = 0;
  let rise = 0;
  let dim = 0;
  let level = 1;

  function setLayout(next) {
    L = next;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(L.w * dpr);
    const h = Math.round(L.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const mid = (L.x + (L.cell * COLS) / 2) * dpr;
    const foot = (L.y + L.cell * VISIBLE_ROWS) * dpr;
    const size = Math.max(4, Math.floor(L.cell * dpr));
    if (size !== c) sprites = new Map();
    c = size;
    X = Math.round(mid - (c * COLS) / 2);
    Y = Math.round(foot - c * VISIBLE_ROWS);
  }

  /* ---- Cells ---- */

  /** One cell of a piece, flat towards its joined neighbours. Drawn once per size, colour and joints. */
  function sprite(type, joints, size, star) {
    const key = `${type}|${joints}|${size}|${star ? 1 : 0}`;
    let s = sprites.get(key);
    if (s) return s;
    if (sprites.size > 900) sprites.clear();
    s = document.createElement('canvas');
    s.width = s.height = size;
    const q = s.getContext('2d');
    const m = Math.max(1, Math.round(size * 0.03));
    const r = size * 0.13;
    const [n, e, b, w] = [joints & N, joints & E, joints & S, joints & W];
    const x0 = w ? 0 : m;
    const x1 = e ? size : size - m;
    const y0 = n ? 0 : m;
    const y1 = b ? size : size - m;
    const base = PIGMENT[type];
    const shape = () => {
      q.beginPath();
      q.roundRect(x0, y0, x1 - x0, y1 - y0, [n || w ? 0 : r, n || e ? 0 : r, b || e ? 0 : r, b || w ? 0 : r]);
    };
    shape();
    const body = q.createLinearGradient(0, 0, size * 0.25, size);
    body.addColorStop(0, mix(base, '#ffffff', 0.09));
    body.addColorStop(1, mix(base, '#0b0710', 0.12));
    q.fillStyle = body;
    q.fill();
    q.save();
    shape();
    q.clip();
    const line = Math.max(1, Math.round(size * 0.07));
    if (!n) { q.fillStyle = mix(base, '#ffffff', 0.42); q.fillRect(0, y0, size, line); }
    if (!b) { q.fillStyle = mix(base, '#0b0710', 0.42); q.fillRect(0, y1 - line, size, line); }
    if (!w) { q.fillStyle = 'rgba(255,255,255,.1)'; q.fillRect(x0, 0, line, size); }
    if (!e) { q.fillStyle = 'rgba(10,4,14,.16)'; q.fillRect(x1 - line, 0, line, size); }
    // Hairline towards joined neighbours keeps single cells countable.
    q.fillStyle = 'rgba(10,4,14,.2)';
    if (e) q.fillRect(size - Math.max(1, Math.round(size * 0.02)), 0, size, size);
    if (b) q.fillRect(0, size - Math.max(1, Math.round(size * 0.02)), size, size);
    q.restore();
    if (star) {
      q.fillStyle = '#ff7a45';
      q.beginPath();
      const h = size * 0.33;
      q.moveTo(size / 2, size / 2 - h);
      q.lineTo(size / 2 + h, size / 2);
      q.lineTo(size / 2, size / 2 + h);
      q.lineTo(size / 2 - h, size / 2);
      q.closePath();
      q.fill();
      q.fillStyle = HOT;
      q.beginPath();
      q.arc(size / 2, size / 2, size * 0.1, 0, 7);
      q.fill();
    }
    sprites.set(key, s);
    return s;
  }
  const cellAt = (v, x, y, size) => g.drawImage(sprite(typeOf(v), v & (N | E | S | W), size, v & STAR), Math.round(x), Math.round(y));

  function piece(type, rot, x, y, size) {
    const joints = jointsOf(type, rot);
    const t = TYPES.indexOf(type) + 1;
    PIECES[type].states[rot].forEach(([a, b], i) => cellAt(t | joints[i], x + a * size, y + b * size, size));
  }

  /** Outline around a set of cells: the landing shadow and the hint. */
  function outline(type, rot, x, y, color, fill, stroke, width) {
    const joints = jointsOf(type, rot);
    g.fillStyle = alpha(color, fill);
    g.strokeStyle = alpha(color, stroke);
    g.lineWidth = width;
    const m = width / 2 + Math.max(1, c * 0.03);
    g.beginPath();
    PIECES[type].states[rot].forEach(([a, b], i) => {
      const px = X + (x + a) * c;
      const py = Y + (y + b - HIDDEN_ROWS) * c;
      if (y + b < HIDDEN_ROWS) return;
      g.fillRect(px + (joints[i] & W ? 0 : m), py + (joints[i] & N ? 0 : m), c - (joints[i] & W ? 0 : m) - (joints[i] & E ? 0 : m), c - (joints[i] & N ? 0 : m) - (joints[i] & S ? 0 : m));
      const l = px + (joints[i] & W ? -m : m);
      const r = px + c - (joints[i] & E ? -m : m);
      const t = py + (joints[i] & N ? -m : m);
      const d = py + c - (joints[i] & S ? -m : m);
      if (!(joints[i] & N)) { g.moveTo(l, py + m); g.lineTo(r, py + m); }
      if (!(joints[i] & S)) { g.moveTo(l, py + c - m); g.lineTo(r, py + c - m); }
      if (!(joints[i] & W)) { g.moveTo(px + m, t); g.lineTo(px + m, d); }
      if (!(joints[i] & E)) { g.moveTo(px + c - m, t); g.lineTo(px + c - m, d); }
    });
    g.stroke();
  }

  /* ---- Effects ---- */

  function push(v) { if (!calm()) speed += v; }
  function dropped({ from, to, piece: p }) {
    push(Math.min(9, 3 + (to - from) * 0.4) * dpr * 22);
    if (to - from < 2 || calm()) return;
    const cols = new Map();
    for (const [a, b] of PIECES[p.type].states[p.rot]) cols.set(a, Math.min(cols.get(a) ?? 9, b));
    trails.push({ t: 0, color: PIGMENT[TYPES.indexOf(p.type) + 1], cols: [...cols].map(([a, b]) => ({ x: p.x + a, y0: from + b, y1: to + b })) });
  }
  function locked(p) {
    clear = null;
    flashes.push({ t: 0, cells: PIECES[p.type].states[p.rot].map(([a, b]) => [p.x + a, p.y + b]) });
  }
  function cleared(e) {
    flashes = [];
    // Old row of every row in the new grid, so the stack above can fall into place.
    const from = [];
    const gone = new Set(e.rows);
    const kept = [];
    for (let r = 0; r < ROWS; r++) if (!gone.has(r)) kept.push(r);
    for (let r = 0; r < ROWS; r++) from[r] = r < e.n ? r : kept[r - e.n];
    clear = { t: 0, rows: e.rows, full: e.full, from, n: e.n, landed: false };
    if (e.n === 4 || e.spin || e.empty) beam = { t: 0, y: (e.rows[0] + e.rows.at(-1) + 1) / 2 - HIDDEN_ROWS, h: e.empty ? 20 : e.n };
  }

  function step(dt) {
    time += dt;
    trails = trails.filter((q) => (q.t += dt) < 0.22);
    flashes = flashes.filter((q) => (q.t += dt) < 0.14);
    if (clear) {
      clear.t += dt;
      if (!clear.landed && clear.t > WIPE + FALL * 0.8) { clear.landed = true; push(dpr * (30 + clear.n * 26)); }
      if (clear.t > WIPE + FALL) clear = null;
    }
    if (beam && (beam.t += dt) > 0.5) beam = null;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) {
      const h = Math.min(0.008, left);
      speed += (-900 * nudge - 46 * speed) * h;
      nudge += speed * h;
    }
    rise = Math.max(0, rise - dt * 26);
  }

  /* ---- Picture ---- */

  function drawBoard() {
    const w = c * COLS;
    const h = c * VISIBLE_ROWS;
    // The well gets warmer with the level, nothing else changes colour.
    const heat = clamp((level - 1) / 19, 0, 1);
    const fill = g.createLinearGradient(0, Y, 0, Y + h);
    fill.addColorStop(0, mix('#0c0a11', '#160a0c', heat));
    fill.addColorStop(1, mix('#120f19', '#241013', heat));
    g.fillStyle = fill;
    g.fillRect(X, Y, w, h);
    g.fillStyle = 'rgba(255,240,225,.017)';
    for (let i = 1; i < COLS; i += 2) g.fillRect(X + i * c, Y, c, h);
    g.fillStyle = 'rgba(255,240,225,.055)';
    const t = Math.max(1, Math.round(dpr * 0.75));
    for (let i = 1; i < COLS; i++) g.fillRect(X + i * c, Y, t, h);
    for (let i = 1; i < VISIBLE_ROWS; i++) g.fillRect(X, Y + i * c, w, t);
  }
  function drawEdge(danger) {
    const w = c * COLS;
    const h = c * VISIBLE_ROWS;
    const t = Math.max(2, Math.round(dpr * 2));
    const pulse = danger ? 0.55 + (calm() ? 0.2 : 0.2 * Math.sin(time * 6)) : 0;
    g.fillStyle = danger ? `rgba(255,98,66,${pulse})` : 'rgba(255,240,225,.3)';
    g.fillRect(X - t, Y, t, h + t);
    g.fillRect(X + w, Y, t, h + t);
    g.fillRect(X, Y + h, w, t);
    if (danger) {
      g.fillStyle = 'rgba(255,98,66,.4)';
      for (let i = 0; i < 20; i += 2) g.fillRect(X + (i * w) / 20, Y, w / 20, Math.max(1, dpr));
    }
  }

  function drawStack(grid) {
    if (clear && clear.t < WIPE + FALL) {
      const k = clear.t < WIPE ? 0 : easeIn((clear.t - WIPE) / FALL);
      for (let r = clear.n; r < ROWS; r++) {
        const y = clear.from[r] + (r - clear.from[r]) * k;
        grid[r].forEach((v, x) => v && y >= HIDDEN_ROWS - 1 && cellAt(v, X + x * c, Y + (y - HIDDEN_ROWS) * c, c));
      }
      if (clear.t < WIPE) {
        // Rows heat up, then close from the middle outwards into a thin line.
        for (const r of clear.rows) {
          for (let x = 0; x < COLS; x++) {
            const a = clamp((clear.t - 0.045 - Math.abs(x - 4.5) * 0.009) / 0.085, 0, 1);
            const y = Y + (r - HIDDEN_ROWS) * c;
            if (a <= 0) cellAt(clear.full[r][x], X + x * c, y, c);
            g.fillStyle = alpha(HOT, a > 0 ? 1 - a * 0.35 : clamp(clear.t / 0.045, 0, 1));
            const h = calm() ? c : Math.max(dpr, c * (1 - easeOut(a)));
            if (a < 1) g.fillRect(X + x * c, y + (c - h) / 2, c, h);
          }
        }
      }
      return;
    }
    const up = rise * c;
    for (let r = HIDDEN_ROWS - 1; r < ROWS; r++) {
      for (let x = 0; x < COLS; x++) {
        const v = grid[r][x];
        if (v) cellAt(v, X + x * c, Y + (r - HIDDEN_ROWS) * c + up, c);
      }
    }
  }

  /** opts: ghost, dim, tip, side (hold and previews), count (previews), menu */
  function draw(f, dt, opts) {
    if (!L) return;
    step(dt);
    level = opts.menu ? 1 : f.level;
    dim = clamp(dim + (opts.dim ? dt * 1.6 : -dt * 5), 0, 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    const shift = Math.round(clamp(nudge, -c * 0.2, c * 0.35));
    g.translate(0, shift);
    drawBoard();
    g.save();
    g.beginPath();
    g.rect(X, Y, c * COLS, c * VISIBLE_ROWS);
    g.clip();

    for (const q of trails) {
      const a = (1 - q.t / 0.22) ** 2 * 0.34;
      for (const { x, y0, y1 } of q.cols) {
        const top = Y + (Math.max(HIDDEN_ROWS, y0) - HIDDEN_ROWS) * c;
        const end = Y + (y1 - HIDDEN_ROWS) * c;
        if (end <= top) continue;
        const s = g.createLinearGradient(0, top, 0, end);
        s.addColorStop(0, alpha(q.color, 0));
        s.addColorStop(1, alpha(q.color, a));
        g.fillStyle = s;
        g.fillRect(X + x * c, top, c, end - top);
      }
    }
    drawStack(f.grid);
    if (opts.tip) outline(opts.tip.type, opts.tip.rot, opts.tip.x, opts.tip.y, HOT, 0.1 + (calm() ? 0.06 : 0.06 * Math.sin(time * 5)), 0.95, Math.max(2, c * 0.08));
    const p = f.active;
    if (p) {
      const color = PIGMENT[TYPES.indexOf(p.type) + 1];
      if (opts.ghost) { const y = f.ghostY(); if (y !== p.y) outline(p.type, p.rot, p.x, y, color, 0.13, 0.75, Math.max(1.5 * dpr, c * 0.055)); }
      piece(p.type, p.rot, X + p.x * c, Y + (p.y - HIDDEN_ROWS) * c, c);
      // Lock delay: the resting piece brightens until it sets.
      if (p.touched && p.timer > 0.06) {
        g.fillStyle = alpha(HOT, Math.min(0.34, p.timer * 0.6));
        for (const [a, b] of PIECES[p.type].states[p.rot]) g.fillRect(X + (p.x + a) * c, Y + (p.y + b - HIDDEN_ROWS) * c, c, c);
      }
    }
    for (const q of flashes) {
      g.fillStyle = alpha(HOT, 0.5 * (1 - q.t / 0.14));
      for (const [x, y] of q.cells) g.fillRect(X + x * c, Y + (y - HIDDEN_ROWS) * c, c, c);
    }
    if (dim > 0) {
      const edge = Y + c * VISIBLE_ROWS * (1 - easeOut(dim));
      g.fillStyle = 'rgba(12,8,14,.66)';
      g.fillRect(X, edge, c * COLS, Y + c * VISIBLE_ROWS - edge);
    }
    g.restore();

    const top = f.grid.findIndex((row) => row.some(Boolean));
    drawEdge(!opts.menu && !f.done && top >= 0 && top < HIDDEN_ROWS + 5);
    drawMeter(f.pending);
    if (beam) {
      const k = beam.t / 0.5;
      const reach = calm() ? 0 : easeOut(k) * c * 5;
      const y = Y + beam.y * c;
      const h = Math.max(dpr, beam.h * c * 0.5 * (1 - easeOut(k)));
      const s = g.createLinearGradient(X - reach, 0, X + c * COLS + reach, 0);
      s.addColorStop(0, alpha(HOT, 0));
      s.addColorStop(0.3, alpha(HOT, 0.5 * (1 - k)));
      s.addColorStop(0.7, alpha(HOT, 0.5 * (1 - k)));
      s.addColorStop(1, alpha(HOT, 0));
      g.fillStyle = s;
      g.fillRect(X - reach, y - h, c * COLS + reach * 2, h * 2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!opts.menu && L.hold) drawSide(f, opts.count ?? 5);
  }

  /** Rows about to arrive from a rival, one notch per row, beside the field. */
  function drawMeter(pending) {
    const n = Math.min(VISIBLE_ROWS, pending.reduce((s, e) => s + e.n, 0));
    if (!n) return;
    const w = Math.max(4 * dpr, c * 0.2);
    const x = X - w - 5 * dpr;
    g.fillStyle = '#ff5f3f';
    for (let i = 0; i < n; i++) g.fillRect(x, Y + (VISIBLE_ROWS - 1 - i) * c + dpr, w, c - 2 * dpr);
  }

  function centred(type, cx, cy, size, faded) {
    const cells = PIECES[type].states[0];
    const xs = cells.map((q) => q[0]);
    const ys = cells.map((q) => q[1]);
    const x = cx - ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * size;
    const y = cy - ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * size;
    g.globalAlpha = faded;
    piece(type, 0, x, y, size);
    g.globalAlpha = 1;
  }
  function drawSide(f, count) {
    const { hold, next } = L;
    if (f.hold) centred(f.hold, (hold.x + hold.w / 2) * dpr, (hold.y + hold.h / 2 + (L.wide ? next.head / 2 : 0)) * dpr, Math.floor(hold.cell * dpr), f.holdUsed ? 0.32 : 1);
    f.queue.slice(0, count).forEach((type, i) => {
      const size = Math.floor(next.cell * dpr * (i ? (next.col ? 0.86 : 0.88) : 1));
      if (next.col) centred(type, (next.x + next.w / 2) * dpr, (next.y + next.head + next.step * (i + 0.42)) * dpr, size, 1 - i * 0.09);
      else centred(type, (next.x + next.step * (i + 0.5)) * dpr, (next.y + next.h / 2) * dpr, size, 1 - i * 0.09);
    });
  }

  return {
    canvas,
    setLayout,
    draw,
    dropped,
    locked,
    cleared,
    garbage(n) { clear = null; if (!calm()) rise = Math.min(8, n); push(dpr * 60); },
    reset() { trails = []; flashes = []; clear = null; beam = null; nudge = speed = rise = dim = 0; },
    /** The field in CSS pixels. */
    frame: () => ({ l: X / dpr, t: Y / dpr, r: (X + c * COLS) / dpr, b: (Y + c * VISIBLE_ROWS) / dpr, cell: c / dpr }),
    destroy() { canvas.width = canvas.height = 0; canvas.remove(); sprites.clear(); },
  };
}
