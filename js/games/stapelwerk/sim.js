// Drop Stack rules without any picture: one playing field with bag, wall kicks, hold, lock delay, spins, scoring and garbage.
export const COLS = 10;
export const VISIBLE_ROWS = 20;
export const HIDDEN_ROWS = 3;
export const ROWS = VISIBLE_ROWS + HIDDEN_ROWS; // rows 3..22 are visible
export const TYPES = 'IOTSZJLG'; // G is garbage
export const BAG = [...'IOTSZJL'];

export const PIECES = {
  I: {
    states: [
      [[0,1],[1,1],[2,1],[3,1]],
      [[2,0],[2,1],[2,2],[2,3]],
      [[0,2],[1,2],[2,2],[3,2]],
      [[1,0],[1,1],[1,2],[1,3]],
    ],
  },
  O: {
    states: [
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
    ],
  },
  T: {
    states: [
      [[1,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,1],[1,2]],
      [[1,0],[0,1],[1,1],[1,2]],
    ],
  },
  S: {
    states: [
      [[1,0],[2,0],[0,1],[1,1]],
      [[1,0],[1,1],[2,1],[2,2]],
      [[1,1],[2,1],[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]],
    ],
  },
  Z: {
    states: [
      [[0,0],[1,0],[1,1],[2,1]],
      [[2,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[1,2],[2,2]],
      [[1,0],[0,1],[1,1],[0,2]],
    ],
  },
  J: {
    states: [
      [[0,0],[0,1],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[1,2]],
      [[0,1],[1,1],[2,1],[2,2]],
      [[1,0],[1,1],[0,2],[1,2]],
    ],
  },
  L: {
    states: [
      [[2,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[1,2],[2,2]],
      [[0,1],[1,1],[2,1],[0,2]],
      [[0,0],[1,0],[1,1],[1,2]],
    ],
  },
};
// Kick tables: offsets tried in order when a turn is blocked (+y is down)
export const JLSTZ_KICKS = {
  '0>1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
  '1>0': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
  '1>2': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
  '2>1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
  '2>3': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
  '3>2': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
  '3>0': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
  '0>3': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
};

export const I_KICKS = {
  '0>1': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
  '1>0': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
  '1>2': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
  '2>1': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
  '2>3': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
  '3>2': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
  '3>0': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
  '0>3': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
};
const LOCK_DELAY_SEC = 0.5;
const MAX_LOCK_RESETS = 15;
const SPAWN_X = 3;
// Exponential gravity: seconds per row across levels 1..20
function gravityIntervalForLevel(lvl) {
  const clamped = Math.max(1, Math.min(20, lvl));
  if (clamped >= 20) return 0.008;
  return Math.max(0.012, Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1) * 0.85);
}
const VS_MAX_GARBAGE_PER_LOCK = 8;
const COMBO_ATTACK = [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5];
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A cell is one integer: type 1..8, joints to the neighbours of the same piece (N 16, E 32, S 64, W 128), star 256. */
export const N = 16;
export const E = 32;
export const S = 64;
export const W = 128;
export const STAR = 256;
export const typeOf = (v) => v & 15;
export const GARBAGE = 8;

export function jointsOf(type, rot) {
  const cells = PIECES[type].states[rot];
  const has = (x, y) => cells.some(([a, b]) => a === x && b === y);
  return cells.map(([x, y]) => (has(x, y - 1) ? N : 0) | (has(x + 1, y) ? E : 0) | (has(x, y + 1) ? S : 0) | (has(x - 1, y) ? W : 0));
}

export const emptyGrid = () => Array.from({ length: ROWS }, () => Array(COLS).fill(0));
export const encodeGrid = (grid) => grid.map((row) => row.map((v) => (v ? TYPES[typeOf(v) - 1] : '.')).join('')).join('');

/** Joins equal neighbours, for fields that arrive as plain letters. */
export function joinCells(grid) {
  const t = (r, c) => (grid[r]?.[c] ? typeOf(grid[r][c]) : 0);
  return grid.map((row, r) => row.map((v, c) => {
    if (!v) return 0;
    const k = typeOf(v);
    const star = v & STAR;
    if (k === GARBAGE) return v;
    return k | star | (t(r - 1, c) === k ? N : 0) | (t(r, c + 1) === k ? E : 0) | (t(r + 1, c) === k ? S : 0) | (t(r, c - 1) === k ? W : 0);
  }));
}
export function decodeGrid(text) {
  if (typeof text !== 'string' || text.length !== ROWS * COLS || !/^[IOTSZJLG.]*$/.test(text)) return null;
  return joinCells(Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => TYPES.indexOf(text[r * COLS + c]) + 1)));
}
/** Task fields: rows from top to bottom, resting on the floor. '.' empty, letters as above, '*' garbage with a star. */
export function parseField(rows) {
  const grid = emptyGrid();
  rows.forEach((row, i) => [...row].forEach((ch, c) => {
    grid[ROWS - rows.length + i][c] = ch === '.' ? 0 : ch === '*' ? GARBAGE | STAR : TYPES.indexOf(ch) + 1;
  }));
  return joinCells(grid);
}
export const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);

export function hits(grid, type, rot, px, py) {
  for (const [x, y] of PIECES[type].states[rot]) {
    const cx = px + x;
    const cy = py + y;
    if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
    if (cy >= 0 && grid[cy][cx]) return true;
  }
  return false;
}

/** Turned position after wall kicks, or null. */
export function turned(grid, p, dir) {
  const rot = (p.rot + dir + 4) % 4;
  if (p.type === 'O') return { ...p, kick: 0 };
  const kicks = (p.type === 'I' ? I_KICKS : JLSTZ_KICKS)[`${p.rot}>${rot}`];
  for (let i = 0; i < kicks.length; i++) {
    const [kx, ky] = kicks[i];
    if (!hits(grid, p.type, rot, p.x + kx, p.y + ky)) return { ...p, rot, x: p.x + kx, y: p.y + ky, kick: i };
  }
  return null;
}

/** Spin check for a T that was turned into place: 0 none, 1 small, 2 full. */
export function spinOf(grid, p, turnedLast, kick) {
  if (p.type !== 'T' || !turnedLast) return 0;
  const cx = p.x + 1;
  const cy = p.y + 1;
  const full = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const x = cx + a;
    const y = cy + b;
    return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && Boolean(grid[y][x]));
  });
  if (full.filter(Boolean).length < 3) return 0;
  return (full[p.rot] && full[(p.rot + 1) % 4]) || kick === 4 ? 2 : 1;
}

/** Writes the piece and removes full rows. Returns { rows, stars, allHidden }. Changes grid in place. */
export function stamp(grid, p) {
  const cells = PIECES[p.type].states[p.rot];
  const joints = jointsOf(p.type, p.rot);
  const type = TYPES.indexOf(p.type) + 1;
  let allHidden = true;
  cells.forEach(([x, y], i) => {
    const cy = p.y + y;
    if (cy >= HIDDEN_ROWS) allHidden = false;
    if (cy >= 0) grid[cy][p.x + x] = type | joints[i];
  });
  const rows = [];
  let stars = 0;
  for (let r = 0; r < ROWS; r++) if (grid[r].every(Boolean)) { rows.push(r); stars += grid[r].filter((v) => v & STAR).length; }
  return { rows, stars, allHidden };
}
export function removeRows(grid, rows) {
  for (const r of rows) {
    // Pieces that are cut apart get round ends again.
    if (r > 0) grid[r - 1] = grid[r - 1].map((v) => v & ~S);
    if (r < ROWS - 1) grid[r + 1] = grid[r + 1].map((v) => v & ~N);
    grid.splice(r, 1);
    grid.unshift(Array(COLS).fill(0));
  }
}

/**
 * One field. options: random, queue (fixed list of letters, then the pieces run out), startLevel, versus (attack and garbage), byTime (level rises with time, s).
 * emit(kind, data): move, turn, hold, step, drop, lock, clear, garbage, attack, over, empty (no pieces left), spawn
 */
export function createField({ random = Math.random, queue: fixed = null, startLevel = 1, versus = false, byTime = 0, tune = {} } = {}, emit = () => {}) {
  const f = {
    grid: emptyGrid(), queue: fixed ? [...fixed] : [], active: null, hold: null, holdUsed: false, serial: 0, drawn: 0, placed: 0,
    score: 0, lines: 0, level: startLevel, combo: -1, b2b: false, time: 0, dead: false, done: false,
    pending: [], attackTotal: 0, garbageSeq: 0, stars: 0, spins: 0, quads: 0, bestCombo: 0,
    dir: 0, soft: false, touch: false, tune: { das: 0.135, arr: 0.028, soft: 0.036, ...tune },
  };
  let gravity = 0;
  let das = 0;
  let arr = 0;

  f.levelNow = () => Math.min(20, Math.max(startLevel + Math.floor(f.lines / 10), byTime ? Math.floor(f.time / byTime) + 1 : 1));

  f.refill = () => {
    while (!fixed && f.queue.length < 7) {
      const bag = [...BAG];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      f.queue.push(...bag);
    }
  };
  f.take = () => { f.refill(); f.drawn++; const t = f.queue.shift(); f.refill(); return t; };

  f.spawn = (from = null) => {
    let type = from || f.take();
    if (!type && f.hold) { type = f.hold; f.hold = null; }
    if (!type) { f.active = null; f.done = true; emit('empty'); return; }
    f.serial++;
    // Spawn fully inside the visible field; move up only if the stack is in the way, else it is over.
    const top = type === 'I' ? HIDDEN_ROWS - 1 : HIDDEN_ROWS;
    const free = [top, top - 1, top - 2].find((row) => !hits(f.grid, type, 0, SPAWN_X, row));
    const y = free ?? top;
    f.active = { type, rot: 0, x: SPAWN_X, y, low: y, timer: 0, resets: 0, touched: false, turnedLast: false, kick: 0 };
    gravity = 0;
    if (free === undefined) f.die();
    else emit('spawn');
  };
  f.die = () => { f.dead = true; f.done = true; emit('over'); };
  f.grounded = () => hits(f.grid, f.active.type, f.active.rot, f.active.x, f.active.y + 1);
  f.ghostY = () => { let y = f.active.y; while (!hits(f.grid, f.active.type, f.active.rot, f.active.x, y + 1)) y++; return y; };

  // A move or turn after touchdown restarts the lock delay, 15 times at most.
  const moved = () => { const a = f.active; if (a.touched && ++a.resets <= MAX_LOCK_RESETS) a.timer = 0; };
  const deeper = () => {
    const a = f.active;
    if (a.y <= a.low) return false;
    Object.assign(a, { low: a.y, resets: 0, timer: 0, touched: false });
    return true;
  };
  const ready = () => f.active && !f.done;

  f.shift = (dx, silent = false) => {
    if (!ready() || hits(f.grid, f.active.type, f.active.rot, f.active.x + dx, f.active.y)) return false;
    f.active.x += dx;
    f.active.turnedLast = false;
    moved();
    if (!silent) emit('move');
    return true;
  };
  f.turn = (dir) => {
    if (!ready()) return false;
    const next = turned(f.grid, f.active, dir);
    if (!next) return false;
    const o = f.active.type === 'O';
    Object.assign(f.active, { rot: next.rot, x: next.x, y: next.y });
    if (!o) { Object.assign(f.active, { turnedLast: true, kick: next.kick }); if (!deeper()) moved(); }
    emit('turn');
    return true;
  };
  f.swap = () => {
    if (!ready() || f.holdUsed || (!f.hold && fixed && !f.queue.length)) return false;
    const prev = f.hold;
    f.hold = f.active.type;
    f.holdUsed = true;
    emit('hold');
    f.spawn(prev);
    return true;
  };
  f.step1 = (soft) => {
    if (!ready() || f.grounded()) return false;
    f.active.y++;
    f.active.turnedLast = false;
    deeper();
    if (soft) f.add(1);
    return true;
  };
  f.add = (pts) => { if (pts > 0) { f.score += pts; emit('score'); } };
  f.drop = () => {
    if (!ready()) return;
    const from = f.active.y;
    const to = f.ghostY();
    f.active.y = to;
    if (to > from) { f.active.turnedLast = false; f.add((to - from) * 2); }
    emit('drop', { from, to, piece: { ...f.active } });
    f.lock();
  };

  f.lock = () => {
    const a = f.active;
    const spin = spinOf(f.grid, a, a.turnedLast, a.kick);
    emit('lock', { ...a });
    const before = f.grid.map((row) => row.slice());
    const { rows, stars, allHidden } = stamp(f.grid, a);
    f.active = null;
    f.placed++;
    if (allHidden) { f.die(); return; }
    const n = rows.length;
    const lv = f.level;
    let pts = 0;
    let attack = 0;
    const info = { n, spin, rows, stars, piece: a, b2b: false, combo: 0, empty: false, levelUp: false, sent: 0, blocked: 0, pts: 0, before };
    f.stars += stars;
    if (n) {
      const full = f.grid.map((row) => row.slice());
      info.full = full;
      removeRows(f.grid, rows);
      f.combo++;
      f.bestCombo = Math.max(f.bestCombo, f.combo);
      f.lines += n;
      f.level = f.levelNow();
      attack = (spin === 2 ? [0, 2, 4, 6] : spin ? [0, 0, 1] : [0, 0, 1, 2, 4])[n] || 0;
      const hard = spin > 0 || n === 4;
      pts = (spin === 2 ? [0, 800, 1200, 1600][n] : spin ? [0, 200, 400][n] || 400 : [0, 100, 300, 500, 800][n]) * lv;
      info.b2b = hard && f.b2b;
      attack += COMBO_ATTACK[Math.min(f.combo, COMBO_ATTACK.length - 1)];
      if (info.b2b) { attack++; pts = Math.round(pts * 1.5); }
      f.b2b = hard;
      if (spin === 2) f.spins++;
      if (n === 4) f.quads++;
      if (f.combo > 0) { pts += 50 * f.combo * lv; info.combo = f.combo; }
      if (f.grid.every((row) => row.every((v) => !v))) {
        info.empty = true;
        pts += (info.b2b && n === 4 ? 3200 : [0, 800, 1200, 1800, 2000][n]) * lv;
        attack += 6;
      }
      info.levelUp = f.level > lv;
    } else {
      f.combo = -1;
      pts = [0, 100, 400][spin] * lv;
    }
    f.add(pts);
    info.pts = pts;
    if (versus) {
      // Own attack first cancels what is incoming; the rest goes to a rival.
      while (attack > 0 && f.pending.length) {
        const used = Math.min(attack, f.pending[0].n);
        attack -= used;
        info.blocked += used;
        f.pending[0].n -= used;
        if (!f.pending[0].n) f.pending.shift();
      }
      if (attack > 0) { f.attackTotal += attack; info.sent = attack; }
    }
    emit('clear', info);
    f.holdUsed = false;
    if (f.done) return;
    if (versus && !n && !f.raise()) { f.die(); return; }
    f.spawn();
    if (info.sent) emit('attack', info.sent);
  };

  /** Pushes waiting garbage in from below. False if the stack left the field. */
  f.raise = () => {
    let room = VS_MAX_GARBAGE_PER_LOCK;
    let fits = true;
    while (room > 0 && f.pending.length) {
      const next = f.pending[0];
      const rows = Math.min(room, next.n);
      for (let i = 0; i < rows; i++) {
        if (f.grid.shift().some(Boolean)) fits = false;
        f.grid.push(Array.from({ length: COLS }, (_, c) => (c === next.hole ? 0 : GARBAGE)));
      }
      room -= rows;
      next.n -= rows;
      if (!next.n) f.pending.shift();
    }
    if (room < VS_MAX_GARBAGE_PER_LOCK) emit('garbage', VS_MAX_GARBAGE_PER_LOCK - room);
    return fits;
  };

  f.press = (dir, touch = false) => { f.dir = dir; f.touch = touch; das = 0; arr = 0; if (dir) f.shift(dir); };
  f.turnDir = (dir) => { if (dir !== f.dir) { f.dir = dir; das = 0; arr = 0; } };
  f.softPress = () => { gravity = 0; f.step1(true); };

  f.step = (dt) => {
    if (f.done) return;
    f.time += dt;
    f.level = f.levelNow();
    if (!f.active) return;
    if (f.dir) {
      // Slower repeat for thumbs on the on-screen arrows, so a long tap does not overshoot.
      const wait = f.touch ? Math.max(0.17, f.tune.das) : f.tune.das;
      const every = f.touch ? Math.max(0.045, f.tune.arr) : f.tune.arr;
      das += dt;
      if (das >= wait) {
        arr += dt;
        let guard = COLS;
        while (arr >= every && guard--) {
          arr -= every;
          if (!f.shift(f.dir, every < 0.01)) { arr = 0; break; }
        }
      }
    }
    const base = gravityIntervalForLevel(f.level);
    const interval = f.soft ? Math.min(base, f.tune.soft) : base;
    gravity += dt;
    while (gravity >= interval) {
      gravity -= interval;
      if (!f.step1(f.soft)) { gravity = 0; break; }
    }
    // The timer is not cleared by leaving the ground, so lifting kicks cannot stall forever.
    if (f.active && f.grounded()) {
      f.active.touched = true;
      f.active.timer += dt;
      if (f.active.timer >= LOCK_DELAY_SEC || f.active.resets > MAX_LOCK_RESETS) f.lock();
    }
  };
  f.refill();
  return f;
}
