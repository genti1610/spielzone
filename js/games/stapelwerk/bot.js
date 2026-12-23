// Stapelwerk rivals: they look at every straight drop of the current and the held piece and pick the best by a few rules of thumb.
import { COLS, ROWS, PIECES, hits, stamp, removeRows } from './sim.js';

function rate(grid, n, style) {
  let holes = 0;
  let rough = 0;
  let sum = 0;
  let high = 0;
  let covered = 0;
  const h = [];
  for (let c = 0; c < COLS; c++) {
    let top = 0;
    while (top < ROWS && !grid[top][c]) top++;
    h.push(ROWS - top);
    for (let r = top + 1; r < ROWS; r++) if (!grid[r][c]) { holes++; covered += Math.min(4, r - top); }
  }
  for (let c = 0; c < COLS; c++) {
    sum += h[c];
    high = Math.max(high, h[c]);
    if (c < COLS - 1 && !(style.well && c === COLS - 2)) rough += Math.abs(h[c] - h[c + 1]);
    const side = Math.min(c ? h[c - 1] : 99, c < COLS - 1 ? h[c + 1] : 99) - h[c];
    if (side > 2 && !(style.well && c === COLS - 1)) rough += side * 0.8;
  }
  const danger = high > 12 ? (high - 12) * 3 : 0;
  // Strong ones keep the right column free and wait for four rows at once.
  const gain = style.well && high < 11 ? [0, -2.5, -1.5, 1, 14][n] : [0, 1, 3, 6, 12][n];
  const block = style.well && high < 11 ? h[COLS - 1] * 0.9 : 0;
  return gain - holes * 5.2 - covered * 0.35 - rough * 0.72 - sum * 0.16 - danger - block;
}

/** Best straight drop: { hold, type, rot, x, y, v } */
export function choose(field, style = {}) {
  const { grid, active, hold, queue } = field;
  if (!active) return null;
  const list = [[active.type, false]];
  const other = hold || queue[0];
  if (!field.holdUsed && other && other !== active.type) list.push([other, true]);
  let best = null;
  for (const [type, swap] of list) {
    for (let rot = 0; rot < (type === 'O' ? 1 : 4); rot++) {
      for (let x = -2; x < COLS; x++) {
        let y = 0;
        if (hits(grid, type, rot, x, y)) continue;
        while (!hits(grid, type, rot, x, y + 1)) y++;
        const g = grid.map((row) => row.slice());
        const { rows, allHidden } = stamp(g, { type, rot, x, y });
        if (allHidden) continue;
        removeRows(g, rows);
        const v = rate(g, rows.length, style) + (style.noise ? (Math.random() - 0.5) * style.noise : 0);
        if (!best || v > best.v) best = { v, hold: swap, type, rot, x, y };
      }
    }
  }
  return best;
}

/** Lets the field play one piece the way `choose` wants it. */
export function playOne(field, style) {
  const m = choose(field, style);
  if (!m) { field.drop(); return; }
  if (m.hold) field.swap();
  if (!field.active || field.done) return;
  Object.assign(field.active, { rot: m.rot, x: m.x, y: m.y, turnedLast: false });
  field.lock();
}

// pace: pieces per second, noise: how badly they judge
export const RIVALS = [
  { name: 'Paula Purzel', pace: 0.42, noise: 9, color: '#f25a9b' },
  { name: 'Klaus Klotz', pace: 0.6, noise: 6, color: '#22b47c' },
  { name: 'Tilda Turm', pace: 0.8, noise: 4, color: '#9a63e8' },
  { name: 'Rudi Ruckzuck', pace: 1.05, noise: 3, color: '#f47a20' },
  { name: 'Kante und Ecke', pace: 0.8, noise: 2.5, color: '#4db4f0', twin: true },
  { name: 'Fränzi Flink', pace: 1.35, noise: 1.5, well: true, color: '#e3241c' },
  { name: 'Meister Stapel', pace: 1.7, noise: 0.8, well: true, color: '#f5c11e' },
  { name: 'Die Drillinge', pace: 1.25, noise: 1, well: true, color: '#ffffff', twin: true, third: true },
];
