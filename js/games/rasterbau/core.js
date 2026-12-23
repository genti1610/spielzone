// Rasterbau rules without any picture: board, pieces, goals, bot. Also used by the level generator and the solver check.
export const N = 8;
export const HOLE = -1; // no cell here

const S = {
  a: 'x', b: 'xx', c: 'x/x', d: 'xxx', e: 'x/x/x', f: 'xxxx', g: 'x/x/x/x', h: 'xxxxx', i: 'x/x/x/x/x',
  j: 'xx/xx', k: 'xxx/xxx/xxx', l: 'xxx/xxx', m: 'xx/xx/xx',
  n: 'x./x./xx', o: '.x/.x/xx', p: 'xxx/x..', q: 'xxx/..x', r: 'xx/x.', s: 'xx/.x', t: '.x/xx', u: 'x./xx',
  v: 'xxx/.x.', w: '.x./xxx', x: 'xx./.xx', y: '.xx/xx.', z: 'x../.x./..x', A: '..x/.x./x..',
  B: 'x../x../xxx', C: 'xxx/x../x..', D: 'xxx/..x/..x', E: '..x/..x/xxx',
  F: 'xx/x./x.', G: 'xx/.x/.x', H: 'x../xxx', I: '..x/xxx', J: 'x./xx/x.', K: '.x/xx/.x', L: 'x./xx/.x', M: '.x/xx/x.',
  O: '.x./xxx/.x.', P: 'x.x/xxx', Q: 'xxx/x.x',
};
export const SHAPES = Object.fromEntries(Object.entries(S).map(([id, text]) => {
  const rows = text.split('/');
  const cells = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => ch === 'x' && cells.push([r, c])));
  return [id, { id, cells, h: rows.length, w: rows[0].length, n: cells.length }];
}));

// A cell is one integer: colour (3 bits), ice layers (2), lock, key, treasure, bomb countdown (4).
export const COLORS = ['', 'r', 'g', 'b', 'c', 'n']; // red, green, blue, cream, natural wood
export const col = (v) => v & 7;
export const ice = (v) => (v >> 3) & 3;
export const LOCK = 32;
export const KEY = 64;
export const GOLD = 128;
export const bomb = (v) => (v >> 8) & 15;
export const cellOf = (c, { i = 0, lock = false, key = false, gold = false, b = 0 } = {}) =>
  c | (i << 3) | (lock ? LOCK : 0) | (key ? KEY : 0) | (gold ? GOLD : 0) | (b << 8);

/** Board text: 64 characters. '.' empty, '#' no cell, r g b c n blocks, R G B C N the same under ice, 1-5 colour index under double ice, L locked chest, K key, 'extra' {index: bomb countdown}. */
export function parseBoard(text, bombs = {}) {
  const board = new Int16Array(64);
  for (let i = 0; i < 64; i++) {
    const ch = text[i] ?? '.';
    if (ch === '#') board[i] = HOLE;
    else if (ch === '.') board[i] = 0;
    else if (ch === 'L') board[i] = cellOf(5, { lock: true, gold: true });
    else if (ch === 'K') board[i] = cellOf(4, { key: true });
    else if (ch >= '1' && ch <= '5') board[i] = cellOf(Number(ch), { i: 2 });
    else {
      const low = ch.toLowerCase();
      board[i] = cellOf(COLORS.indexOf(low), { i: ch !== low ? 1 : 0 });
    }
    if (bombs[i]) board[i] = cellOf(col(board[i]) || 1, { b: bombs[i] });
  }
  return board;
}

export function fits(board, shape, r, c) {
  if (r < 0 || c < 0 || r + shape.h > N || c + shape.w > N) return false;
  for (const [y, x] of shape.cells) if (board[(r + y) * N + c + x] !== 0) return false;
  return true;
}

export function spots(board, shape) {
  const out = [];
  for (let r = 0; r + shape.h <= N; r++) for (let c = 0; c + shape.w <= N; c++) if (fits(board, shape, r, c)) out.push([r, c]);
  return out;
}
export const fitsAnywhere = (board, shape) => {
  for (let r = 0; r + shape.h <= N; r++) for (let c = 0; c + shape.w <= N; c++) if (fits(board, shape, r, c)) return true;
  return false;
};

export function fullLines(board) {
  const rows = [];
  const cols = [];
  for (let i = 0; i < N; i++) {
    let row = 0;
    let colN = 0;
    for (let j = 0; j < N; j++) {
      const a = board[i * N + j];
      const b = board[j * N + i];
      if (a === 0) row = -99;
      else if (a > 0) row++;
      if (b === 0) colN = -99;
      else if (b > 0) colN++;
    }
    if (row > 1) rows.push(i);
    if (colN > 1) cols.push(i);
  }
  return { rows, cols };
}

export const newTally = () => ({ lines: 0, r: 0, g: 0, b: 0, c: 0, n: 0 });

/**
 * Puts a piece ({ s: shape id, c: colour index, b?: bomb countdown on its first cell }) on `board` (changed in place) and counts into `tally`.
 * plan: silhouette task, full lines stay. Returns what happened, for score and picture.
 */
export function place(board, piece, r, c, tally, plan = false) {
  const shape = SHAPES[piece.s];
  const put = shape.cells.map(([y, x]) => (r + y) * N + c + x);
  put.forEach((i, k) => { board[i] = cellOf(piece.c, { b: k === 0 && piece.b ? piece.b + 1 : 0 }); });
  const out = { put, rows: [], cols: [], gone: [], cracked: [], opened: [], boom: [], n: 0 };
  if (!plan) {
    const { rows, cols } = fullLines(board);
    out.rows = rows;
    out.cols = cols;
    out.n = rows.length + cols.length;
    if (out.n) {
      const hit = new Set();
      for (const y of rows) for (let x = 0; x < N; x++) hit.add(y * N + x);
      for (const x of cols) for (let y = 0; y < N; y++) hit.add(y * N + x);
      let key = false;
      for (const i of hit) {
        const v = board[i];
        if (v <= 0 || v & LOCK) continue;
        if (ice(v)) { board[i] = v - 8; out.cracked.push(i); continue; }
        if (v & KEY) key = true;
        tally[COLORS[col(v)]]++;
        out.gone.push([i, v]);
        board[i] = 0;
      }
      if (key) for (let i = 0; i < 64; i++) if (board[i] > 0 && board[i] & LOCK) { board[i] &= ~LOCK; out.opened.push(i); }
      tally.lines += out.n;
    }
    for (let i = 0; i < 64; i++) {
      if (board[i] > 0 && bomb(board[i])) {
        board[i] -= 256;
        if (!bomb(board[i])) out.boom.push(i);
      }
    }
  }
  return out;
}

/** What is left to do: [{ k, left, of? }]. k: lines, r, g, b, c, n, ice, gold, bomb, plan */
export function remaining(board, goal, tally) {
  const out = [];
  for (const [k, v] of Object.entries(goal)) {
    if (k === 'ice' || k === 'gold' || k === 'bomb' || k === 'plan') {
      let n = 0;
      for (const cell of board) {
        if (k === 'plan') n += cell === 0 ? 1 : 0;
        else if (cell > 0) n += k === 'ice' ? ice(cell) : k === 'gold' ? (cell & GOLD ? 1 : 0) : bomb(cell) ? 1 : 0;
      }
      out.push({ k, left: n });
    } else out.push({ k, left: Math.max(0, v - tally[k]) });
  }
  return out;
}
export const solved = (board, goal, tally) => remaining(board, goal, tally).every((g) => g.left === 0);

/* ---- Judging a board (bot, solver, fair dealing) ---- */

export function openness(board) {
  // Fewer blocks, fewer ragged edges, room for big pieces.
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const r = i >> 3;
    const c = i & 7;
    const full = board[i] !== 0;
    if (board[i] > 0) s -= 1;
    if (c < 7 && (board[i + 1] !== 0) !== full) s -= 0.55;
    if (r < 7 && (board[i + 8] !== 0) !== full) s -= 0.55;
    if (!full) {
      const walls = (c === 0 || board[i - 1] !== 0) + (c === 7 || board[i + 1] !== 0) + (r === 0 || board[i - 8] !== 0) + (r === 7 || board[i + 8] !== 0);
      if (walls === 4) s -= 2.5;
      else if (walls === 3) s -= 0.8;
    }
  }
  if (fitsAnywhere(board, SHAPES.k)) s += 3;
  if (fitsAnywhere(board, SHAPES.h)) s += 1.5;
  if (fitsAnywhere(board, SHAPES.i)) s += 1.5;
  return s;
}

/** Can all pieces be placed in some order? Returns [[index, r, c], ...] or null. Gives up after `budget` tries. */
export function placeAll(board, pieces, budget = 4000) {
  let left = budget;
  const walk = (b, rest) => {
    if (!rest.length) return [];
    for (const i of rest) {
      const list = spots(b, SHAPES[pieces[i].s]);
      for (const [r, c] of list) {
        if (left-- <= 0) return null;
        const next = b.slice();
        place(next, pieces[i], r, c, newTally());
        const tail = walk(next, rest.filter((j) => j !== i));
        if (tail) return [[i, r, c], ...tail];
      }
    }
    return null;
  };
  return walk(board, pieces.map((_, i) => i));
}

/** Best single move for the demo and the test player. */
export function botMove(board, pieces, noise = 0) {
  let best = null;
  pieces.forEach((p, i) => {
    if (!p) return;
    for (const [r, c] of spots(board, SHAPES[p.s])) {
      const b = board.slice();
      const e = place(b, p, r, c, newTally());
      const v = openness(b) + e.n * 6 + Math.random() * noise;
      if (!best || v > best.v) best = { v, i, r, c };
    }
  });
  return best;
}

/* ---- Endless ---- */

export const DIFFS = {
  locker: { name: 'Locker', text: 'Kleine Teile, viel Hilfe', big: 0.1, helper: 0.55, bomb: 0 },
  normal: { name: 'Normal', text: 'Wird mit der Zeit enger', big: 0.3, helper: 0.2, bomb: 0 },
  knifflig: { name: 'Knifflig', text: 'Sperrige Teile und Bomben', big: 0.55, helper: 0, bomb: 0.28 },
};
const BASIC = [...'abcdefgjjlmnopqrstuvwxy'];
const BIG = [...'hiklmBCDEnopqfg'];
const WILD = [...'zAOPQJKLM'];

/** Three new pieces that can all be placed in at least one order, so a loss is never the dealer's fault. */
export function deal(board, diff, score, rnd) {
  const d = DIFFS[diff];
  const push = Math.min(0.35, score / 12000);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const one = () => {
    const x = rnd();
    const s = x < d.big + push ? pick(BIG) : diff === 'knifflig' && x > 0.86 ? pick(WILD) : pick(BASIC);
    return { s, c: 1 + Math.floor(rnd() * 5) };
  };
  let set = null;
  for (let t = 0; t < 60; t++) {
    const next = [one(), one(), one()];
    if (d.helper && rnd() < d.helper) {
      // One piece that completes a line right away, if there is one.
      const good = [...new Set(BASIC)].filter((s) => spots(board, SHAPES[s]).some(([r, c]) => {
        const b = board.slice();
        return place(b, { s, c: 1 }, r, c, newTally()).n > 0;
      }));
      if (good.length) next[Math.floor(rnd() * 3)].s = pick(good);
    }
    if (placeAll(board, next, 1500)) { set = next; break; }
  }
  set ??= [{ s: 'a', c: 1 }, { s: fitsAnywhere(board, SHAPES.b) ? 'b' : 'a', c: 2 }, { s: 'a', c: 3 }];
  if (d.bomb && score > 150 && rnd() < d.bomb) set[Math.floor(rnd() * 3)].b = 9;
  return set;
}
