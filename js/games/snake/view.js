// Snake picture: one sharp 2D canvas. The body is a single rounded ribbon that flows between the cells.
import { BELT, DIRS, ICE } from './sim.js';

export const PAINTS = [
  { id: 'lime', name: 'Limette', c: '#c3e04e' },
  { id: 'sky', name: 'Blau', c: '#69aef2' },
  { id: 'amber', name: 'Bernstein', c: '#f1ae3a' },
  { id: 'violet', name: 'Violett', c: '#ac8cf0' },
  { id: 'white', name: 'Weiß', c: '#e8ece4' },
  { id: 'teal', name: 'Türkis', c: '#3fc4ab' },
  { id: 'pink', name: 'Pink', c: '#ee7fae' },
  { id: 'copper', name: 'Kupfer', c: '#cf8a62' },
];
export const FOOD = '#ff6b4a';
const INK = '#0b1411';
const LOCKS = ['#f1ae3a', '#69aef2', '#ee7fae'];
const RINGS = ['#69aef2', '#f1ae3a', '#ee7fae', '#3fc4ab'];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, k) => { const p = rgb(a); const q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join()})`; };
const alpha = (hex, a) => `rgba(${rgb(hex).join()},${a})`;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The centre line of a snake at progress t (0..1) of the running step, head first, in cells.
 * Returns separate runs where the body leaves the board on one side or goes through a portal.
 */
export function bodyRuns(sim, s, t) {
  const { cells } = s;
  const n = cells.length;
  const moving = s.moved;
  const runs = [];
  let run = [];
  const heads = [];
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    if (i === 0 && moving) {
      run.push([c.x - c.dx * (1 - t), c.y - c.dy * (1 - t)]);
      heads.push(run[0]);
    } else run.push([c.x, c.y]);
    if (i === 0 && !moving) heads.push(run[0]);
    const next = cells[i + 1] || (moving ? s.tail : null);
    if (!next) break;
    const back = [c.x - c.dx, c.y - c.dy];
    if (back[0] !== next.x || back[1] !== next.y) {
      const outside = back[0] < 0 || back[1] < 0 || back[0] >= sim.cols || back[1] >= sim.rows;
      if (outside) run.push(back);
      else if (i === 0 && moving) run[0] = heads[0] = [c.x - c.dx * (1 - t) * 0.3, c.y - c.dy * (1 - t) * 0.3];
      runs.push(run);
      const k = i === 0 && moving ? t : 1;
      run = [[next.x + c.dx * k, next.y + c.dy * k]];
      if (i === 0 && moving && t < 1) heads.push(run[0]);
    }
    if (i === n - 1) run.push([next.x + c.dx * t, next.y + c.dy * t]);
  }
  runs.push(run);
  return { runs, heads };
}

/** Rounds the corners of a run and cuts it into short pieces: [x, y, length so far]. */
function flatten(run, from) {
  const out = [[run[0][0], run[0][1], from]];
  let len = from;
  const add = (x, y) => {
    const p = out[out.length - 1];
    const d = Math.hypot(x - p[0], y - p[1]);
    if (d < 1e-4) return;
    len += d;
    out.push([x, y, len]);
  };
  for (let i = 1; i < run.length; i++) {
    const [x, y] = run[i];
    const a = run[i - 1];
    const b = run[i + 1];
    if (!b) { add(x, y); break; }
    const la = Math.hypot(x - a[0], y - a[1]);
    const lb = Math.hypot(b[0] - x, b[1] - y);
    const r = Math.min(0.5, i === 1 ? la : la / 2, i === run.length - 2 ? lb : lb / 2);
    const ux = la ? (x - a[0]) / la : 0;
    const uy = la ? (y - a[1]) / la : 0;
    const vx = lb ? (b[0] - x) / lb : 0;
    const vy = lb ? (b[1] - y) / lb : 0;
    if (r < 0.02 || Math.abs(ux * vx + uy * vy) > 0.99) { add(x, y); continue; }
    const p = [x - ux * r, y - uy * r];
    const q = [x + vx * r, y + vy * r];
    for (let j = 0; j <= 5; j++) {
      const k = j / 5;
      add((1 - k) ** 2 * p[0] + 2 * k * (1 - k) * x + k * k * q[0], (1 - k) ** 2 * p[1] + 2 * k * (1 - k) * y + k * k * q[1]);
    }
  }
  return out;
}

export function createView(host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'snk-canvas';
  host.prepend(canvas);
  const g = canvas.getContext('2d');
  const still = document.createElement('canvas'); // ground, border and walls, redrawn only when they change
  const shade = document.createElement('canvas'); // darkness
  let stillKey = '';
  let box = { x: 0, y: 0, w: 100, h: 100 };
  let sim = null;
  let look = { paints: [PAINTS[0]], me: 0, dark: false, dim: 0 };
  let dpr = 1;
  let c = 10;
  let X = 0;
  let Y = 0;
  let time = 0;
  let rings = [];
  let gulps = [];
  let turnOf = [];
  let shake = 0;
  let risen = new Map();

  function setBox(next) {
    box = next;
    fit();
  }
  function fit() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(host.clientWidth * dpr));
    const H = Math.max(1, Math.round(host.clientHeight * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    if (!sim) return;
    c = Math.max(3, Math.floor(Math.min(box.w / sim.cols, box.h / sim.rows) * dpr));
    X = Math.round((box.x + box.w / 2) * dpr - (c * sim.cols) / 2);
    Y = Math.round((box.y + box.h / 2) * dpr - (c * sim.rows) / 2);
    stillKey = '';
  }

  /* ---- Ground ---- */

  const edge = () => Math.max(2, Math.round(c * 0.1));
  function drawStill() {
    const m = edge() + Math.round(c * 0.3);
    still.width = c * sim.cols + m * 2;
    still.height = c * sim.rows + m * 2;
    const q = still.getContext('2d');
    q.translate(m, m);
    const w = c * sim.cols;
    const h = c * sim.rows;
    const ground = q.createLinearGradient(0, 0, w * 0.3, h);
    ground.addColorStop(0, '#1d3128');
    ground.addColorStop(1, '#16261f');
    q.fillStyle = ground;
    q.fillRect(0, 0, w, h);
    q.fillStyle = 'rgba(214,236,214,.036)';
    for (let y = 0; y < sim.rows; y++) for (let x = y % 2; x < sim.cols; x += 2) q.fillRect(x * c, y * c, c, c);
    if (sim.floor) {
      for (let k = 0; k < sim.floor.length; k++) {
        if (sim.floor[k] !== ICE) continue;
        const x = (k % sim.cols) * c;
        const y = Math.floor(k / sim.cols) * c;
        q.fillStyle = '#2c4a55';
        q.fillRect(x, y, c, c);
        q.strokeStyle = 'rgba(205,236,244,.16)';
        q.lineWidth = Math.max(1, c * 0.035);
        q.beginPath();
        q.moveTo(x + c * 0.15, y + c * 0.55);
        q.lineTo(x + c * 0.55, y + c * 0.15);
        q.moveTo(x + c * 0.45, y + c * 0.85);
        q.lineTo(x + c * 0.85, y + c * 0.45);
        q.stroke();
      }
    }
    const e = edge();
    if (sim.wrap) {
      // Open border: only the corners are marked, with small gates along the sides.
      q.fillStyle = 'rgba(214,236,214,.5)';
      const l = c * 1.2;
      for (const [x, y, a, b] of [[-e, -e, 1, 1], [w + e, -e, -1, 1], [-e, h + e, 1, -1], [w + e, h + e, -1, -1]]) {
        q.fillRect(Math.min(x, x + a * l), Math.min(y, y + b * e), l, e);
        q.fillRect(Math.min(x, x + a * e), Math.min(y, y + b * l), e, l);
      }
      q.fillStyle = 'rgba(214,236,214,.2)';
      for (let x = 2; x < sim.cols - 1; x += 1) for (const y of [-e, h]) q.fillRect(x * c - c * 0.12, y + e * 0.25, c * 0.24, e * 0.5);
      for (let y = 2; y < sim.rows - 1; y += 1) for (const x of [-e, w]) q.fillRect(x + e * 0.25, y * c - c * 0.12, e * 0.5, c * 0.24);
    } else {
      q.fillStyle = '#7f9a86';
      q.fillRect(-e, -e, w + e * 2, e);
      q.fillRect(-e, h, w + e * 2, e);
      q.fillRect(-e, 0, e, h);
      q.fillRect(w, 0, e, h);
    }
    const slab = Math.round(c * 0.13);
    for (const k of sim.walls) { q.fillStyle = 'rgba(0,0,0,.34)'; q.fillRect((k % sim.cols) * c, Math.floor(k / sim.cols) * c + slab, c, c); }
    const has = (x, y) => x >= 0 && y >= 0 && x < sim.cols && y < sim.rows && sim.walls.has(y * sim.cols + x);
    for (const k of sim.walls) {
      const x = k % sim.cols;
      const y = Math.floor(k / sim.cols);
      const r = c * 0.16;
      const [n, s, o, l] = [has(x, y - 1), has(x, y + 1), has(x + 1, y), has(x - 1, y)];
      q.fillStyle = '#5d7a69';
      q.beginPath();
      q.roundRect(x * c, y * c, c, c, [n || l ? 0 : r, n || o ? 0 : r, s || o ? 0 : r, s || l ? 0 : r]);
      q.fill();
      if (!n) { q.fillStyle = '#86a491'; q.fillRect(x * c + (l ? 0 : r), y * c, c - (l ? 0 : r) - (o ? 0 : r), Math.max(1, c * 0.06)); }
      if (!s) { q.fillStyle = '#3d5448'; q.fillRect(x * c + (l ? 0 : r * 0.4), y * c + c - slab, c - (l ? 0 : r * 0.4) - (o ? 0 : r * 0.4), slab); }
    }
    stillKey = key();
    return m;
  }
  const key = () => `${sim.wallVersion}|${sim.walls.size}|${c}|${sim.cols}x${sim.rows}|${sim.wrap}`;

  /* ---- Things on the board. x and y are cells, the centre of a cell is a whole number. ---- */

  const px = (v) => (v + 0.5) * c;
  const line = (color, width) => { g.strokeStyle = color; g.lineWidth = Math.max(1, c * width); };
  const plate = (x, y, size, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(px(x) - (c * size) / 2, px(y) - (c * size) / 2, c * size, c * size, c * r); g.fill(); };
  const at = (k) => [k % sim.cols, Math.floor(k / sim.cols)];
  const dots = (x, y, n, r, color) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(px(x) + (i - (n - 1) / 2) * c * r * 3, px(y), c * r, 0, 7); g.fill(); }
  };
  const raised = (x, y, size, face, side) => {
    plate(x, y + 0.09, size, 0.12, side);
    plate(x, y - 0.03, size, 0.12, face);
  };
  const letter = (x, y, text, color, size = 0.5) => {
    g.fillStyle = color;
    g.font = `800 ${Math.round(c * size)}px Figtree, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, px(x), px(y) + c * 0.03);
  };

  function drawFloor() {
    if (!sim.floor) return;
    for (let k = 0; k < sim.floor.length; k++) {
      if (sim.floor[k] < BELT) continue;
      const [x, y] = at(k);
      const d = DIRS[sim.floor[k] - BELT];
      g.fillStyle = '#26352c';
      g.fillRect(x * c, y * c, c, c);
      g.save();
      g.beginPath();
      g.rect(x * c, y * c, c, c);
      g.clip();
      g.translate(px(x), px(y));
      g.rotate(Math.atan2(d.y, d.x));
      line('#8fae98', 0.09);
      const run = calm() ? 0 : (time * 1.6) % 0.5;
      for (let i = -1; i < 3; i++) {
        const o = (i * 0.5 + run - 0.35) * c;
        g.beginPath();
        g.moveTo(o - c * 0.12, -c * 0.24);
        g.lineTo(o + c * 0.1, 0);
        g.lineTo(o - c * 0.12, c * 0.24);
        g.stroke();
      }
      g.restore();
    }
  }

  function drawThings(t) {
    for (const o of sim.goals) { line('#e6d9a8', 0.07); g.setLineDash([c * 0.2, c * 0.14]); g.strokeRect(px(o.x) - c * 0.36, px(o.y) - c * 0.36, c * 0.72, c * 0.72); g.setLineDash([]); dots(o.x, o.y, 1, 0.09, '#e6d9a8'); }
    for (const p of sim.portals) {
      const [x, y] = at(p.k);
      const color = RINGS[p.color % RINGS.length];
      g.fillStyle = '#07100c';
      g.beginPath();
      g.arc(px(x), px(y), c * 0.46, 0, 7);
      g.fill();
      line(color, 0.1);
      const a = calm() ? 0 : time * 1.4;
      g.beginPath();
      g.arc(px(x), px(y), c * 0.42, a, a + 5.2);
      g.stroke();
      letter(x, y, 'ABCD'[p.color], color, 0.46);
    }
    for (const m of sim.pistons) {
      const [x, y] = at(m.k);
      if (m.state === 2) {
        raised(x, y, 0.94, '#c25b45', '#6e2b20');
        line('#7d3427', 0.1);
        g.beginPath();
        for (const o of [-0.2, 0.1]) { g.moveTo(px(x) + c * (o - 0.12), px(y) + c * 0.2); g.lineTo(px(x) + c * (o + 0.22), px(y) - c * 0.24); }
        g.stroke();
      } else {
        const warn = m.state === 1 && (calm() || Math.floor(time * 9) % 2 === 0);
        line(warn ? '#ff8a6e' : 'rgba(214,236,214,.3)', warn ? 0.12 : 0.06);
        g.strokeRect(px(x) - c * 0.38, px(y) - c * 0.38, c * 0.76, c * 0.76);
        if (m.state === 1) letter(x, y, '!', '#ff8a6e', 0.6);
      }
    }
    for (const o of sim.doors) {
      const [x, y] = at(o.k);
      const color = LOCKS[o.color];
      if (o.open) { line(alpha(color, 0.35), 0.06); g.strokeRect(px(x) - c * 0.42, px(y) - c * 0.42, c * 0.84, c * 0.84); continue; }
      raised(x, y, 0.98, color, mix(color, '#000000', 0.5));
      dots(x, y - 0.03, o.color + 1, 0.085, INK);
    }
    for (const o of sim.gates) {
      const [x, y] = at(o.k);
      if (o.open) { line('rgba(230,217,168,.3)', 0.06); g.strokeRect(px(x) - c * 0.42, px(y) - c * 0.42, c * 0.84, c * 0.84); continue; }
      raised(x, y, 0.98, '#e6d9a8', '#83794f');
      g.fillStyle = '#4b4630';
      for (const i of [-0.24, 0, 0.24]) g.fillRect(px(x) + c * (i - 0.045), px(y) - c * 0.36, c * 0.09, c * 0.64);
    }
    for (const o of sim.keys) {
      const color = LOCKS[o.color];
      line(color, 0.11);
      g.beginPath();
      g.arc(px(o.x), px(o.y), c * 0.31, 0, 7);
      g.stroke();
      dots(o.x, o.y, o.color + 1, 0.07, color);
    }
    for (const o of sim.mines) {
      const r = c * 0.25;
      line('#ff8a6e', 0.09);
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.moveTo(px(o.x) + Math.cos(a) * r, px(o.y) + Math.sin(a) * r); g.lineTo(px(o.x) + Math.cos(a) * c * 0.42, px(o.y) + Math.sin(a) * c * 0.42); }
      g.stroke();
      g.fillStyle = '#3a1712';
      g.beginPath();
      g.arc(px(o.x), px(o.y), r, 0, 7);
      g.fill();
      g.stroke();
    }
    for (const p of sim.pending) {
      const [x, y] = at(p.k);
      line(`rgba(255,138,110,${calm() ? 0.8 : 0.45 + 0.4 * Math.sin(time * 10)})`, 0.08);
      g.strokeRect(px(x) - c * 0.4, px(y) - c * 0.4, c * 0.8, c * 0.8);
    }
    for (const o of sim.boxes) {
      const k = o.movedAt === sim.tick ? t : 1;
      const x = k < 1 ? o.px + (o.x - o.px) * k : o.x;
      const y = k < 1 ? o.py + (o.y - o.py) * k : o.y;
      raised(x, y, 0.84, '#e6d9a8', '#83794f');
      line('#a3976a', 0.07);
      g.strokeRect(px(x) - c * 0.22, px(y) - c * 0.25, c * 0.44, c * 0.44);
    }
    drawFood(t);
    for (const m of sim.movers) {
      const now = sim.moverCells(m);
      const k = m.movedAt === sim.tick ? t : 1;
      now.forEach((cell, i) => {
        const [x1, y1] = at(cell);
        const [x0, y0] = at(m.from[i] ?? cell);
        const x = x0 + (x1 - x0) * k;
        const y = y0 + (y1 - y0) * k;
        raised(x, y, 0.86, i ? '#a9b4c4' : '#dfe5ee', '#4c5665');
        if (!i) { g.fillStyle = '#39424f'; g.beginPath(); g.arc(px(x), px(y) - c * 0.03, c * 0.13, 0, 7); g.fill(); }
      });
    }
    if (sim.hunter) {
      const h = sim.hunter;
      const k = h.movedAt === sim.tick ? t : 1;
      const [x1, y1] = at(h.k);
      const [x0, y0] = at(h.from);
      const x = px(x0 + (x1 - x0) * k);
      const y = px(y0 + (y1 - y0) * k);
      const out = h.stun > 0;
      g.fillStyle = out ? '#5c3a35' : '#e8452c';
      g.beginPath();
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + (calm() || out ? 0 : time * 2.4); g.lineTo(x + Math.cos(a) * c * 0.5, y + Math.sin(a) * c * 0.5); g.lineTo(x + Math.cos(a + Math.PI / 4) * c * 0.22, y + Math.sin(a + Math.PI / 4) * c * 0.22); }
      g.closePath();
      g.fill();
      g.fillStyle = out ? '#9a7f79' : '#fff1ea';
      g.beginPath();
      g.arc(x, y, c * 0.12, 0, 7);
      g.fill();
      line('#ff8a6e', 0.07);
      g.beginPath();
      g.arc(x, y, c * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, h.hp / h.max));
      g.stroke();
    }
  }

  function drawFood() {
    const now = new Set();
    for (const f of sim.foods) {
      now.add(f.id);
      if (!risen.has(f.id)) risen.set(f.id, time);
      const k = calm() ? 1 : clamp((time - risen.get(f.id)) / 0.18, 0, 1);
      const r = c * 0.31 * (1 - (1 - k) ** 2) * (1 + (calm() ? 0 : 0.035 * Math.sin(time * 4 + f.id)));
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(px(f.x), px(f.y) + c * 0.08, r, 0, 7);
      g.fill();
      g.fillStyle = FOOD;
      g.beginPath();
      g.arc(px(f.x), px(f.y), r, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,240,226,.72)';
      g.beginPath();
      g.arc(px(f.x) - r * 0.32, px(f.y) - r * 0.36, r * 0.2, 0, 7);
      g.fill();
    }
    for (const id of risen.keys()) if (!now.has(id)) risen.delete(id);
    const b = sim.bonus;
    if (!b) return;
    const r = c * 0.33;
    g.fillStyle = '#fff0c9';
    g.beginPath();
    g.moveTo(px(b.x), px(b.y) - r);
    g.lineTo(px(b.x) + r, px(b.y));
    g.lineTo(px(b.x), px(b.y) + r);
    g.lineTo(px(b.x) - r, px(b.y));
    g.fill();
    if (!b.until) return;
    line('rgba(255,240,201,.95)', 0.09);
    g.beginPath();
    g.arc(px(b.x), px(b.y), c * 0.54, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp((b.until - sim.clock) / b.total, 0, 1));
    g.stroke();
  }

  /* ---- The snake ---- */

  function drawSnake(s, i, t, dt) {
    if (!s.cells.length) return;
    const paint = look.paints[i] || PAINTS[i % PAINTS.length];
    const { runs, heads } = bodyRuns(sim, s, t);
    let len = 0;
    const lines = runs.map((r) => { const f = flatten(r, len); len = f[f.length - 1][2]; return f; });
    const W = 0.7;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const dead = !s.alive;
    // Fine steps where the end gets slim, longer ones along the body: no visible rings.
    const cuts = [len];
    while (cuts[0] > 0) { const left = cuts[0]; cuts.unshift(Math.max(0, left - (len - left < 2.4 ? 0.09 : Math.max(0.25, len / 60)))); }
    const width = (at2) => { // slim end, a swallowed bite travels as a slight bulge
      const end = len - at2;
      let w = end < 2.4 ? 0.26 + (W - 0.26) * Math.sqrt(clamp(end / 2.4, 0, 1)) : W;
      for (const b of gulps) if (b.i === i) w += 0.17 * Math.exp(-(((at2 - b.at) / 0.55) ** 2));
      return w;
    };
    const color = (k) => { const base = mix(paint.c, '#0f3a2c', 0.04 + k * 0.44); return dead ? mixRgb(base, clamp(s.fade * 3 - k * 1.4, 0, 1)) : base; };
    if (dead) s.fade = Math.min(1, (s.fade || 0) + dt * 1.4);
    /** The part of the body between two lengths. */
    const trace = (a, b) => {
      g.beginPath();
      for (const f of lines) {
        if (f[f.length - 1][2] < a || f[0][2] > b) continue;
        let open = false;
        const put = (x, y) => { if (open) g.lineTo(px(x), px(y)); else { g.moveTo(px(x), px(y)); open = true; } };
        for (let q = 0; q < f.length; q++) {
          const p = f[q];
          const n = f[q + 1];
          if (p[2] >= a && p[2] <= b) put(p[0], p[1]);
          if (!n) break;
          for (const cut of [a, b]) {
            if (p[2] >= cut || n[2] <= cut) continue;
            const k = (cut - p[2]) / (n[2] - p[2]);
            put(p[0] + (n[0] - p[0]) * k, p[1] + (n[1] - p[1]) * k);
          }
        }
      }
      g.stroke();
    };
    // First a dark rim, so neighbouring parts of the body stay apart, then the body from its end to the head.
    g.strokeStyle = '#0f1b15';
    for (const rim of [true, false]) {
      for (let j = cuts.length - 2; j >= 0; j--) {
        const [a, b] = [cuts[j], cuts[j + 1]];
        if (!rim) g.strokeStyle = color(a / Math.max(len, 9));
        g.lineWidth = c * (width((a + b) / 2) + (rim ? 0.14 : 0));
        trace(a, b);
      }
    }
    // Light along the back.
    if (!dead) {
      g.strokeStyle = 'rgba(255,255,255,.13)';
      g.lineWidth = Math.max(1, c * 0.13);
      g.beginPath();
      for (const f of lines) f.forEach((p, j) => { if (p[2] > len - 2.6 && j) return; const x = px(p[0]) - c * 0.1; const y = px(p[1]) - c * 0.13; if (j) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
    g.lineCap = 'butt';
    // Head: a little wider than the body, two narrow slits show where it is going.
    const want = Math.atan2(s.queue[0] && s.moved && t > 0.6 ? s.queue[0].y : s.dir.y, s.queue[0] && s.moved && t > 0.6 ? s.queue[0].x : s.dir.x);
    const old = turnOf[i] ?? want;
    const diff = Math.atan2(Math.sin(want - old), Math.cos(want - old));
    turnOf[i] = calm() ? want : old + diff * Math.min(1, dt * 26);
    for (const [hx, hy] of heads) {
      g.save();
      g.translate(px(hx), px(hy));
      g.rotate(turnOf[i]);
      g.fillStyle = dead ? '#7d8a80' : mix(paint.c, '#ffffff', 0.16);
      g.beginPath();
      g.ellipse(c * 0.03, 0, c * 0.42, c * 0.385, 0, 0, 7);
      g.fill();
      g.fillStyle = INK;
      for (const side of [-1, 1]) {
        g.beginPath();
        if (dead) g.rect(c * 0.06, side * c * 0.2 - c * 0.03, c * 0.2, c * 0.06);
        else g.ellipse(c * 0.17, side * c * 0.19, c * 0.1, c * 0.052, side * 0.25, 0, 7);
        g.fill();
      }
      g.restore();
    }
  }
  const mixRgb = (value, k) => { const p = value.match(/\d+/g).map(Number); const q = [88, 100, 92]; return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join()})`; };

  function drawDark(t) {
    const w = sim.cols * 12;
    const h = sim.rows * 12;
    if (shade.width !== w || shade.height !== h) { shade.width = w; shade.height = h; }
    const q = shade.getContext('2d');
    q.globalCompositeOperation = 'source-over';
    q.fillStyle = `rgba(5,9,7,${0.965 * look.dim})`;
    q.clearRect(0, 0, w, h);
    q.fillRect(0, 0, w, h);
    q.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const s = q.createRadialGradient((x + 0.5) * 12, (y + 0.5) * 12, r * 5, (x + 0.5) * 12, (y + 0.5) * 12, r * 12);
      s.addColorStop(0, `rgba(0,0,0,${a})`);
      s.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = s;
      q.fillRect(0, 0, w, h);
    };
    sim.snakes.forEach((s, i) => { if (s.cells.length && (i === look.me || look.all)) for (const [x, y] of bodyRuns(sim, s, t).heads) hole(x, y, 4, 1); });
    // Food shows up for a moment every few seconds, mines and portals glimmer all the time.
    const blink = clamp(1.6 - Math.abs(((time % 3.2) - 0.7) * 3), 0, 1);
    for (const f of sim.foods) hole(f.x, f.y, 1, blink);
    for (const o of sim.mines) hole(o.x, o.y, 0.8, 0.5);
    for (const o of sim.portals) hole(...at(o.k), 0.9, 0.5);
    if (sim.hunter) hole(...at(sim.hunter.k), 1, 0.75);
    g.imageSmoothingEnabled = true;
    g.drawImage(shade, 0, 0, c * sim.cols, c * sim.rows);
  }

  function draw(dt, t) {
    if (!sim) return;
    time += dt;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (stillKey !== key()) drawStill();
    const m = edge() + Math.round(c * 0.3);
    shake = Math.max(0, shake - dt * 4);
    const sx = calm() ? 0 : Math.round(Math.sin(time * 70) * shake * c * 0.12);
    g.translate(X + sx, Y);
    g.drawImage(still, -m, -m);
    g.save();
    g.beginPath();
    g.rect(0, 0, c * sim.cols, c * sim.rows);
    g.clip();
    drawFloor();
    // Walls lie above belts and ice, but below everything that moves.
    drawThings(t);
    gulps = gulps.filter((b) => (b.at += dt * 11) < (sim.snakes[b.i]?.cells.length || 0));
    sim.snakes.forEach((s, i) => { if (i !== look.me) drawSnake(s, i, t, dt); });
    if (sim.snakes[look.me]) drawSnake(sim.snakes[look.me], look.me, t, dt);
    look.dim = clamp(look.dim + (look.dark ? dt : -dt) * 2.5, 0, 1);
    if (look.dim > 0) drawDark(t);
    rings = rings.filter((r) => (r.t += dt) < r.life);
    for (const r of rings) {
      const k = r.t / r.life;
      line(alpha(r.color, 1 - k), 0.1 * (1 - k) + 0.02);
      g.beginPath();
      g.arc(px(r.x), px(r.y), c * (0.35 + (calm() ? 0.2 : r.size) * (1 - (1 - k) ** 2)), 0, 7);
      g.stroke();
    }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  return {
    setBox,
    fit,
    draw,
    show(next, options) {
      sim = next;
      look = { ...look, ...options };
      rings = [];
      gulps = [];
      turnOf = [];
      risen = new Map();
      shake = 0;
      fit();
    },
    update(next) { sim = next; },
    options(o) { Object.assign(look, o); },
    ring(x, y, color, size = 0.7, life = 0.35) { rings.push({ x, y, color, size, life, t: 0 }); },
    gulp(i) { gulps.push({ i, at: 0.4 }); },
    shake(v) { shake = v; },
    /** Board in CSS pixels. */
    frame: () => ({ l: X / dpr, t: Y / dpr, r: (X + c * (sim?.cols || 0)) / dpr, b: (Y + c * (sim?.rows || 0)) / dpr, cell: c / dpr }),
    head(i, t) {
      const s = sim?.snakes[i];
      return s?.cells.length ? bodyRuns(sim, s, t).heads[0] : null;
    },
    point: (x, y) => [(X + (x + 0.5) * c) / dpr, (Y + (y + 0.5) * c) / dpr],
    destroy() { canvas.width = canvas.height = still.width = shade.width = 0; canvas.remove(); },
  };
}
