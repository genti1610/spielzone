// Snake rule engine: no DOM, no drawing. One engine for the journey (hand-built levels), the endless
// garden and every multiplayer round. A step moves each snake by one cell; `dt` is the real time that
// step stands for, so combos and level times do not depend on how fast the snake is.

/** Order matters: d ^ 1 is the opposite direction. */
export const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];
export const dirIndex = (x, y) => DIRS.findIndex((d) => d.x === x && d.y === y);

export const FLOOR = 0;
export const ICE = 1;
export const BELT = 2; // BELT + direction index

export const RULES = [
  { id: 'walls', name: 'Hecken', desc: 'Jeder zweite Apfel lässt eine Hecke wachsen.' },
  { id: 'wrap', name: 'Randlos', desc: 'Am Rand kommst du gegenüber wieder heraus.' },
  { id: 'portal', name: 'Brunnen', desc: 'Rein in den einen, raus aus dem anderen.' },
  { id: 'igel', name: 'Igel', desc: 'Igel laufen ihre Runden im Garten.' },
  { id: 'moles', name: 'Maulwürfe', desc: 'Wo die Erde wackelt, kommt gleich einer hoch.' },
  { id: 'poison', name: 'Giftpilze', desc: 'Nicht anbeißen.' },
  { id: 'keys', name: 'Käfige', desc: 'Erst den Schlüssel holen, dann fressen.' },
  { id: 'boxes', name: 'Kisten', desc: 'Schieb Kisten auf die Platten.' },
  { id: 'fly', name: 'Wanderäpfel', desc: 'Die Äpfel bleiben nicht liegen.' },
  { id: 'light', name: 'Dunkelheit', desc: 'Du siehst nur deinen Laternenkreis.' },
  { id: 'twin', name: 'Zwilling', desc: 'Nach dem Fressen tauschen Kopf und Schwanz.' },
  { id: 'cheese', name: 'Lochkette', desc: 'Dein Körper hat Lücken zum Durchschlüpfen.' },
  { id: 'statues', name: 'Statuen', desc: 'Teile deines Körpers werden zu Stein.' },
  { id: 'peace', name: 'Friedlich', desc: 'Kein Aus. Vor Hindernissen wartest du.' },
];

const CONFLICTS = [['peace', 'cheese']];
export const rulesConflict = (a, b) => CONFLICTS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export const DIFFICULTIES = {
  soft: { name: 'Gemütlich', base: 4.6, gain: 0.045, max: 7.5, factor: 0.5, wrap: true, plan: ['hedge', 'rain', 'portal', 'hedge', 'rain'] },
  normal: { name: 'Normal', base: 6.4, gain: 0.06, max: 12, factor: 1, plan: ['hedge', 'rain', 'igel', 'mole', 'dusk', 'hedge', 'portal', 'poison', 'rain', 'igel', 'hedge', 'mole'] },
  hard: { name: 'Hart', base: 8.4, gain: 0.065, max: 15.5, factor: 1.5, plan: ['hedge', 'mole', 'igel', 'hedge', 'dusk', 'poison', 'badger', 'rain', 'igel', 'mole', 'hedge', 'portal'] },
  mad: { name: 'Wahnsinn', base: 10.8, gain: 0.07, max: 19, factor: 2, plan: ['hedge', 'igel', 'mole', 'badger', 'hedge', 'dusk', 'poison', 'igel', 'rain', 'mole', 'badger', 'hedge'] },
};
const APPLES_PER_STAGE = 5;
export const COMBO_TIME = 4.5;
const COLORS = 6;

/**
 * cfg: { cols, rows, flags: [], foods: number | 'rnd', rate,
 *        snakes: [{ ai: null | 'easy' | 'normal' | 'hard' }],
 *        rules: 'solo' | 'last' | 'harvest',
 *        level?: see levels.js, endless?: key of DIFFICULTIES,
 *        shrinkAt?: seconds until the hedge closes in ('last'), limit?: seconds ('harvest') }
 */
export function createSim(cfg, rng = Math.random) {
  const { cols, rows } = cfg;
  const N = cols * rows;
  const level = cfg.level || null;
  const diff = cfg.endless ? DIFFICULTIES[cfg.endless] : null;
  const flags = new Set(cfg.flags || []);
  if (diff?.wrap) flags.add('wrap');
  const has = (f) => flags.has(f);
  const wrap = has('wrap');
  const peace = has('peace');
  const baseRate = cfg.rate || diff?.base || 7;
  const solo = (cfg.rules || 'solo') === 'solo';

  const NB = new Int16Array(N * 4); // -1 = beyond the border
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (let d = 0; d < 4; d++) {
        let nx = x + DIRS[d].x;
        let ny = y + DIRS[d].y;
        if (wrap) {
          nx = (nx + cols) % cols;
          ny = (ny + rows) % rows;
        }
        NB[(y * cols + x) * 4 + d] = nx < 0 || ny < 0 || nx >= cols || ny >= rows ? -1 : ny * cols + nx;
      }
    }
  }
  const K = (x, y) => y * cols + x;
  const PX = (k) => k % cols;
  const PY = (k) => Math.floor(k / cols);
  const rand = (n) => Math.floor(rng() * n);

  const sim = {
    cols, rows, flags, wrap, peace, level,
    rules: cfg.rules || 'solo',
    snakes: [],
    foods: [], // { id, x, y, kind: 'apple' | 'gold' | 'honey', locked, color, until }
    keys: [],
    poisons: [],
    walls: new Set(),
    stones: new Set(),
    pending: [], // announced hedges { k, at }
    boxes: [],
    goals: [],
    portals: [], // { k, to, color }
    doors: [], // { k, color, open }
    gates: [], // { k, open }
    movers: [], // { id, kind, path, i, step, loop, len, every, movedAt }
    moles: [], // { k, period, up, phase, state: 0 hidden, 1 warning, 2 up }
    hunter: null,
    bonus: null,
    floor: new Uint8Array(N),
    events: [],
    tick: 0,
    clock: 0,
    hold: 0,
    eaten: 0,
    stage: 1,
    combo: 0,
    comboUntil: 0,
    darkUntil: 0,
    rainUntil: 0,
    slowUntil: 0,
    wallVersion: 0,
    bonusTaken: false,
    deaths: [], // snake indexes in the order they left ('last')
    over: false,
    result: null, // 'dead' | 'win' | 'rival' | 'round'
    winner: -1,
  };

  let nextId = 1;
  let rndTarget = 1 + rand(5);
  let boxCooldown = 0;
  let orderAt = 0;
  let planAt = 0;
  let ring = 0;
  let nextRing = cfg.shrinkAt || 0;
  const boxTarget = !level && has('boxes') ? (N < 200 ? 1 : 2) : 0;
  const wallCap = Math.floor(N * 0.14);
  const stoneCap = Math.max(5, Math.floor(N * 0.1));
  const emit = (type, data = {}) => sim.events.push({ type, ...data });
  const aliveSnakes = () => sim.snakes.filter((s) => s.alive);
  const headOf = (s) => K(s.cells[0].x, s.cells[0].y);

  sim.need = level?.need || 0;
  sim.isDark = () => has('light') || sim.clock < sim.darkUntil;

  /** Cells per second right now (without turbo). */
  sim.rate = () => {
    let r = baseRate;
    if (diff) r = Math.min(diff.max, baseRate * (1 + diff.gain * (sim.stage - 1)));
    return sim.clock < sim.slowUntil ? r * 0.66 : r;
  };

  /* ---------------- occupancy ---------------- */

  const portalAt = (k) => sim.portals.find((p) => p.k === k);
  /** Cell reached by leaving k in direction d (through a well if there is one), or -1. */
  const go = (k, d) => {
    const n = NB[k * 4 + d];
    if (n < 0 || !sim.portals.length) return n;
    return portalAt(n)?.to ?? n;
  };
  const moverCells = (m) => {
    const out = [];
    for (let j = 0; j < m.len; j++) out.push(m.path[m.loop ? (m.i - j * m.step + m.path.length * 4) % m.path.length : m.i]);
    return out;
  };
  sim.moverCells = moverCells;

  function staticMap() {
    const m = new Uint8Array(N);
    for (const k of sim.walls) m[k] = 1;
    for (const k of sim.stones) m[k] = 1;
    for (const d of sim.doors) if (!d.open) m[d.k] = 1;
    for (const g of sim.gates) if (!g.open) m[g.k] = 1;
    for (const f of sim.foods) if (f.locked) m[K(f.x, f.y)] = 1;
    for (const p of sim.poisons) m[K(p.x, p.y)] = 1;
    for (const b of sim.boxes) m[K(b.x, b.y)] = 1;
    return m;
  }

  function occupiedMap() {
    const m = staticMap();
    for (const f of sim.foods) m[K(f.x, f.y)] = 1;
    for (const p of sim.keys) m[K(p.x, p.y)] = 1;
    for (const g of sim.goals) m[K(g.x, g.y)] = 1;
    for (const p of sim.portals) m[p.k] = 1;
    for (const o of sim.moles) m[o.k] = 1;
    for (const o of sim.movers) for (const k of solo && !level ? o.path : moverCells(o)) m[k] = 1;
    for (const p of sim.pending) m[p.k] = 1;
    if (sim.hunter) m[sim.hunter.k] = 1;
    if (sim.bonus) m[K(sim.bonus.x, sim.bonus.y)] = 1;
    for (const s of sim.snakes) for (const c of s.cells) m[K(c.x, c.y)] = 1;
    return m;
  }

  function flood(starts, blocked) {
    const seen = new Uint8Array(N);
    const queue = [];
    for (const k of starts) {
      seen[k] = 1;
      queue.push(k);
    }
    for (let i = 0; i < queue.length; i++) {
      for (let d = 0; d < 4; d++) {
        const n = go(queue[i], d);
        if (n >= 0 && !seen[n] && !blocked[n]) {
          seen[n] = 1;
          queue.push(n);
        }
      }
    }
    return seen;
  }

  const headKeys = () => aliveSnakes().map(headOf);

  function openNeighbours(k, blocked) {
    let n = 0;
    for (let d = 0; d < 4; d++) {
      const j = NB[k * 4 + d];
      if (j >= 0 && !blocked[j]) n++;
    }
    return n;
  }

  /**
   * May a new obstacle stand on k? It must not create a dead end (fewer than two ways out is certain
   * death without reversing), must not split the free area and must keep wells clear.
   */
  function canBlock(k, removable) {
    const blocked = staticMap();
    if (blocked[k]) return false;
    blocked[k] = 1;
    const around = [];
    for (let d = 0; d < 4; d++) {
      const n = NB[k * 4 + d];
      if (n < 0) continue;
      if (portalAt(n)) return false;
      if (!permanent(n) && openNeighbours(n, blocked) < 2) return false;
      if (!blocked[n]) around.push(n);
    }
    if (removable && openNeighbours(k, blocked) < 2) return false;
    if (around.length > 1) {
      const seen = flood([around[0]], blocked);
      if (around.some((n) => !seen[n])) return false;
    }
    return true;
  }

  function apart(ax, ay, bx, by) {
    let dx = Math.abs(ax - bx);
    let dy = Math.abs(ay - by);
    if (wrap) {
      dx = Math.min(dx, cols - dx);
      dy = Math.min(dy, rows - dy);
    }
    return dx + dy;
  }

  function headDistance(k) {
    let best = Infinity;
    for (const s of aliveSnakes()) {
      // before the first move the snake may still be turned around, so both ends count
      for (const c of sim.tick ? [s.cells[0]] : [s.cells[0], s.cells[s.cells.length - 1]]) best = Math.min(best, apart(PX(k), PY(k), c.x, c.y));
    }
    return best;
  }

  /** True if k lies straight ahead of a head: obstacles never appear there. */
  function inPath(k, reach) {
    for (const s of aliveSnakes()) {
      let c = headOf(s);
      const d = dirIndex(s.dir.x, s.dir.y);
      for (let i = 0; i < reach; i++) {
        c = NB[c * 4 + d];
        if (c < 0) break;
        if (c === k) return true;
      }
    }
    return false;
  }

  function pick(taken, ok) {
    const list = [];
    for (let k = 0; k < N; k++) if (!taken[k]) list.push(k);
    while (list.length) {
      const i = rand(list.length);
      const k = list[i];
      if (ok(k)) return k;
      list[i] = list[list.length - 1];
      list.pop();
    }
    return -1;
  }

  /* ---------------- things that appear ---------------- */

  const item = (k, extra) => ({ id: nextId++, x: PX(k), y: PY(k), px: PX(k), py: PY(k), ...extra });
  const freeColor = (used) => {
    for (let i = 0; i < COLORS; i++) if (!used.has(i)) return i;
    return rand(COLORS);
  };

  function spawnFood(kind = 'apple', until = 0) {
    const occ = occupiedMap();
    const heads = headKeys();
    const reach = flood(heads, staticMap());
    const body = staticMap();
    for (const s of sim.snakes) for (const c of s.cells) body[K(c.x, c.y)] = 1;
    const clear = flood(heads, body);
    const tiers = [
      (k) => reach[k] && clear[k] && headDistance(k) >= 3,
      (k) => reach[k] && headDistance(k) >= 2,
      (k) => reach[k],
      () => !heads.length,
    ];
    let k = -1;
    for (const ok of tiers) {
      k = pick(occ, ok);
      if (k >= 0) break;
    }
    if (k < 0) return false;
    const food = item(k, { kind, color: 0, locked: false, until, vx: rng() < 0.5 ? -1 : 1, vy: rng() < 0.5 ? -1 : 1 });
    if (has('keys') && kind === 'apple') {
      let cage = -1;
      for (const ok of tiers.slice(0, 2)) {
        cage = pick(occ, (c) => ok(c) && headDistance(c) >= 4 && !inPath(c, 6) && canBlock(c, true));
        if (cage >= 0) break;
      }
      if (cage >= 0) {
        Object.assign(food, { x: PX(cage), y: PY(cage), px: PX(cage), py: PY(cage), locked: true });
        food.color = freeColor(new Set(sim.foods.filter((f) => f.locked).map((f) => f.color)));
        sim.foods.push(food);
        const reach2 = flood(heads, staticMap());
        const occ2 = occupiedMap();
        let key = pick(occ2, (c) => reach2[c] && apart(PX(c), PY(c), food.x, food.y) >= 4);
        if (key < 0) key = pick(occ2, (c) => reach2[c]);
        if (key >= 0) sim.keys.push(item(key, { color: food.color, lock: food.id }));
        else food.locked = false;
        return true;
      }
    }
    sim.foods.push(food);
    return true;
  }

  function foodTarget() {
    const base = cfg.foods === 'rnd' ? rndTarget : cfg.foods || 1;
    return sim.clock < sim.rainUntil ? base + 6 : base;
  }

  /** Journey: apples come up in the order the level names them, on the first spot that is free. */
  function refillLevelFood() {
    let want = (level.atOnce || 1) - sim.foods.length;
    if (sim.snakes.length === 1) want = Math.min(want, sim.need - sim.eaten - sim.foods.length);
    const order = level.apples;
    while (want > 0) {
      const occ = occupiedMap();
      let found = -1;
      for (let j = 0; j < order.length && found < 0; j++) if (!occ[order[(orderAt + j) % order.length]]) found = (orderAt + j) % order.length;
      if (found < 0) return;
      sim.foods.push(item(order[found], { kind: 'apple', color: 0, locked: false, until: 0, vx: 1, vy: 1 }));
      orderAt = found + 1;
      want -= 1;
    }
  }

  function refillFood() {
    if (level) {
      refillLevelFood();
      return;
    }
    const target = foodTarget();
    let guard = 12;
    while (sim.foods.filter((f) => f.kind === 'apple').length < target && guard-- > 0) if (!spawnFood()) break;
  }

  function addWall() {
    if (sim.walls.size + sim.pending.length >= wallCap) return;
    const k = pick(occupiedMap(), (c) => {
      if (headDistance(c) < 5 || inPath(c, 8)) return false;
      for (const w of sim.walls) if (Math.abs(PX(w) - PX(c)) <= 1 && Math.abs(PY(w) - PY(c)) <= 1) return false;
      return canBlock(c, false);
    });
    if (k >= 0) announce([k]);
  }

  function announce(cells) {
    for (const k of cells) sim.pending.push({ k, at: sim.clock + 2.2 });
    emit('announce', { x: PX(cells[0]), y: PY(cells[0]) });
  }

  /** A short hedge of 2-4 cells somewhere away from the snake. */
  function addHedge() {
    const shapes = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]]];
    let placed = 0;
    for (let tries = 0; tries < 40 && placed < 2 + Math.floor(sim.stage / 6); tries++) {
      if (sim.walls.size + sim.pending.length >= wallCap) break;
      const shape = shapes[rand(shapes.length)];
      const ox = rand(cols - 3);
      const oy = rand(rows - 3);
      const occ = occupiedMap();
      const cells = shape.map(([x, y]) => K(ox + x, oy + y));
      if (cells.some((k) => occ[k] || headDistance(k) < 5 || inPath(k, 8))) continue;
      // every obstacle keeps a lane of free cells around it, so the garden never gets a dead end
      const near = cells.some((k) => [...sim.walls, ...sim.pending.map((p) => p.k)].some((w) => Math.abs(PX(w) - PX(k)) <= 1 && Math.abs(PY(w) - PY(k)) <= 1));
      const edge = cells.some((k) => !wrap && (PX(k) === 1 || PY(k) === 1 || PX(k) === cols - 2 || PY(k) === rows - 2));
      if (near || edge || !cells.every((k) => canBlock(k, false))) continue;
      announce(cells);
      placed++;
    }
  }

  function settlePending() {
    if (!sim.pending.length) return;
    const keep = [];
    for (const p of sim.pending) {
      if (sim.clock < p.at) {
        keep.push(p);
        continue;
      }
      const busy = sim.snakes.some((s) => s.cells.some((c) => K(c.x, c.y) === p.k));
      if (p.ring) {
        if (busy) keep.push(p);
        else {
          clearCell(p.k);
          grow(p.k);
        }
        continue;
      }
      if (busy || headDistance(p.k) <= 2 || inPath(p.k, 4)) {
        p.tries = (p.tries || 0) + 1;
        p.at = sim.clock + 0.8;
        if (p.tries < 6) keep.push(p);
        continue;
      }
      if (canBlock(p.k, false)) grow(p.k);
    }
    sim.pending = keep;
  }

  function grow(k) {
    sim.walls.add(k);
    sim.wallVersion++;
    emit('wall', { x: PX(k), y: PY(k) });
    validateBoxes();
  }

  function clearCell(k) {
    const at = (o) => K(o.x, o.y) === k;
    const cage = sim.foods.find((f) => at(f));
    if (cage) sim.keys = sim.keys.filter((key) => key.lock !== cage.id);
    for (const key of sim.keys.filter(at)) {
      const food = sim.foods.find((f) => f.id === key.lock);
      if (food) food.locked = false;
    }
    sim.foods = sim.foods.filter((f) => !at(f));
    sim.keys = sim.keys.filter((f) => !at(f));
    sim.poisons = sim.poisons.filter((f) => !at(f));
    sim.goals = sim.goals.filter((f) => !at(f));
    sim.boxes = sim.boxes.filter((f) => !at(f));
    const well = portalAt(k);
    if (well) sim.portals = sim.portals.filter((p) => p !== well && p.k !== well.to);
    sim.moles = sim.moles.filter((m) => m.k !== k);
    sim.movers = sim.movers.filter((m) => !m.path.includes(k));
  }

  /** 'last': after a while the hedge closes in ring by ring, so no round lasts forever. */
  function shrink() {
    if (!cfg.shrinkAt || sim.clock < nextRing) return;
    if (ring * 2 >= Math.min(cols, rows) - 1) return;
    const cells = [];
    for (let y = ring; y < rows - ring; y++) {
      for (let x = ring; x < cols - ring; x++) {
        if (x === ring || y === ring || x === cols - 1 - ring || y === rows - 1 - ring) if (!sim.walls.has(K(x, y))) cells.push(K(x, y));
      }
    }
    sim.pending = sim.pending.filter((p) => !cells.includes(p.k));
    for (const k of cells) sim.pending.push({ k, at: sim.clock + 2.6, ring: true });
    emit('shrink', { x: PX(cells[0] || 0), y: PY(cells[0] || 0) });
    ring += 1;
    nextRing = sim.clock + 7;
  }

  function placePoisons() {
    if (!has('poison') || level) return;
    const target = Math.min(2 + Math.floor(sim.eaten / 3), Math.floor(N * 0.035) + 2);
    let guard = 4;
    while (sim.poisons.length < target && guard-- > 0) {
      const k = pick(occupiedMap(), (c) => headDistance(c) >= 4 && !inPath(c, 7) && canBlock(c, true));
      if (k < 0) break;
      sim.poisons.push(item(k, {}));
    }
  }

  function addPortals() {
    const stat = staticMap();
    const safe = (k) => {
      if (headDistance(k) < 4 || inPath(k, 6)) return false;
      for (let d = 0; d < 4; d++) {
        const n = NB[k * 4 + d];
        if (n < 0 || stat[n] || portalAt(n)) return false;
      }
      return true;
    };
    const a = pick(occupiedMap(), safe);
    if (a < 0) return;
    const b = pick(occupiedMap(), (k) => safe(k) && apart(PX(k), PY(k), PX(a), PY(a)) >= 6);
    if (b < 0) return;
    const color = freeColor(new Set(sim.portals.map((p) => p.color)));
    sim.portals.push({ k: a, to: b, color }, { k: b, to: a, color });
  }

  function movePortals() {
    const first = sim.portals[0];
    if (!first) return;
    // never while a body still runs through it
    const used = sim.snakes.some((s) => s.cells.some((c) => K(c.x, c.y) === first.k || K(c.x, c.y) === first.to));
    if (used) return;
    sim.portals = sim.portals.filter((p) => p.k !== first.k && p.k !== first.to);
    addPortals();
  }

  function addMole() {
    const k = pick(occupiedMap(), (c) => headDistance(c) >= 5 && !inPath(c, 7) && canBlock(c, true) && sim.moles.every((m) => apart(PX(m.k), PY(m.k), PX(c), PY(c)) >= 3));
    if (k < 0) return;
    const period = Math.round(sim.rate() * 4);
    sim.moles.push({ k, period, up: Math.round(period * 0.38), phase: period - (sim.tick % period), state: 0 });
  }

  function addMover() {
    for (let tries = 0; tries < 60; tries++) {
      const len = 4 + rand(4);
      const d = rng() < 0.5 ? 0 : 2;
      const start = rand(N);
      const path = [start];
      while (path.length < len) {
        const n = NB[path[path.length - 1] * 4 + d];
        if (n < 0 || Math.abs(PX(n) - PX(start)) + Math.abs(PY(n) - PY(start)) >= len) break;
        path.push(n);
      }
      const occ = occupiedMap();
      if (path.length < len || path.some((k) => occ[k] || headDistance(k) < 4 || inPath(k, 6))) continue;
      sim.movers.push({ id: nextId++, kind: 'igel', path, i: 0, step: 1, loop: false, len: 1, every: 2, movedAt: sim.tick, from: [path[0]] });
      return;
    }
  }

  function addHunter(seconds) {
    if (sim.hunter) return;
    const reach = flood(headKeys(), staticMap());
    const k = pick(occupiedMap(), (c) => reach[c] && headDistance(c) >= 9);
    if (k < 0) return;
    sim.hunter = { k, from: k, home: k, every: 2, stun: 0, hp: 0, max: 0, movedAt: sim.tick, until: sim.clock + seconds, dir: 0 };
  }

  /* ---------------- boxes ---------------- */

  function permanent(k) {
    return k < 0 || sim.walls.has(k) || sim.stones.has(k);
  }

  /** Cells from which a lone box can still be pushed onto `goal`. */
  function aliveCells(goal) {
    const seen = new Uint8Array(N);
    const queue = [K(goal.x, goal.y)];
    seen[queue[0]] = 1;
    const bad = (k) => permanent(k) || Boolean(portalAt(k)) || sim.floor[k] >= BELT;
    for (let i = 0; i < queue.length; i++) {
      for (let d = 0; d < 4; d++) {
        const back = d ^ 1;
        const from = NB[queue[i] * 4 + back];
        if (from < 0 || seen[from] || bad(from)) continue;
        if (permanent(NB[from * 4 + back])) continue; // no room for the pushing head
        seen[from] = 1;
        queue.push(from);
      }
    }
    return seen;
  }

  function frozenBoxes() {
    const movable = new Set();
    const at = (k) => sim.boxes.find((b) => K(b.x, b.y) === k);
    let changed = true;
    while (changed) {
      changed = false;
      for (const b of sim.boxes) {
        if (movable.has(b)) continue;
        const k = K(b.x, b.y);
        const open = (d) => {
          const n = NB[k * 4 + d];
          if (permanent(n)) return false;
          const other = at(n);
          return !other || movable.has(other);
        };
        if ((open(0) && open(1)) || (open(2) && open(3))) {
          movable.add(b);
          changed = true;
        }
      }
    }
    return sim.boxes.filter((b) => !movable.has(b));
  }

  function itemsReachable() {
    const stat = staticMap();
    for (const f of sim.foods) if (f.locked) stat[K(f.x, f.y)] = 0;
    const reach = flood(headKeys(), stat);
    for (const f of sim.foods) {
      const k = K(f.x, f.y);
      if (!reach[k]) return false;
      if (!peace && openNeighbours(k, stat) < 2) return false;
    }
    return sim.keys.every((p) => reach[K(p.x, p.y)]);
  }

  function crumble(box) {
    const i = sim.boxes.indexOf(box);
    if (i < 0) return;
    sim.boxes.splice(i, 1);
    boxCooldown = 6;
    if (level) sim.lostBoxes.push(box.home);
    emit('crumble', { x: box.x, y: box.y });
  }

  function validateBoxes(pushed) {
    if (!sim.boxes.length) return;
    const sets = sim.goals.map(aliveCells);
    for (const b of sim.boxes.slice()) if (!sets.some((s) => s[K(b.x, b.y)])) crumble(b);
    for (const b of frozenBoxes()) crumble(b);
    if (level) return;
    if (pushed && sim.boxes.includes(pushed) && !itemsReachable()) crumble(pushed);
    for (const b of sim.boxes.slice()) {
      if (itemsReachable()) break;
      crumble(b);
    }
  }

  function interior(k) {
    for (let d = 0; d < 4; d++) if (permanent(NB[k * 4 + d])) return false;
    return true;
  }

  function refillBoxes() {
    if (level) {
      // a wedged crate breaks and comes back where it stood
      if (boxCooldown > 0 || !sim.lostBoxes.length) return;
      const home = sim.lostBoxes[0];
      if (occupiedMap()[home] || headDistance(home) < 3 || inPath(home, 4)) return;
      sim.lostBoxes.shift();
      sim.boxes.push(item(home, { home }));
      emit('box', { x: PX(home), y: PY(home) });
      return;
    }
    if (!boxTarget || boxCooldown > 0 || sim.boxes.length >= boxTarget) return;
    const heads = headKeys();
    if (sim.goals.length < boxTarget) {
      const reach = flood(heads, staticMap());
      const g = pick(occupiedMap(), (c) => reach[c] && interior(c) && headDistance(c) >= 3);
      if (g >= 0) sim.goals.push(item(g, {}));
    }
    if (!sim.goals.length) return;
    const reach = flood(heads, staticMap());
    const sets = sim.goals.map(aliveCells);
    const gap = (c) => Math.min(...sim.goals.map((g) => Math.abs(PX(c) - g.x) + Math.abs(PY(c) - g.y)));
    const occ = occupiedMap();
    const ok = (c) => reach[c] && interior(c) && sets.some((s) => s[c]) && headDistance(c) >= 3 && !inPath(c, 5) && canBlock(c, true);
    let k = pick(occ, (c) => ok(c) && gap(c) >= 3 && gap(c) <= 9);
    if (k < 0) k = pick(occ, (c) => ok(c) && gap(c) >= 2);
    if (k < 0) {
      const unused = sim.goals.findIndex((g) => !sim.boxes.some((b) => b.x === g.x && b.y === g.y));
      if (unused >= 0) sim.goals.splice(unused, 1);
      boxCooldown = 4;
      return;
    }
    const box = item(k, {});
    sim.boxes.push(box);
    if (!itemsReachable() || frozenBoxes().includes(box)) {
      sim.boxes.pop();
      boxCooldown = 3;
    } else emit('box', { x: box.x, y: box.y });
  }

  /* ---------------- things that move by themselves ---------------- */

  const bodyAt = (k) => sim.snakes.some((s) => s.cells.some((c) => K(c.x, c.y) === k));
  /** The cell a head is about to enter: hedgehogs and trains give way there. */
  const headNext = (k) => aliveSnakes().some((s) => {
    const turn = s.queue.find((q) => q.x !== s.dir.x && q.x !== -s.dir.x) || s.dir;
    return NB[headOf(s) * 4 + dirIndex(turn.x, turn.y)] === k || NB[headOf(s) * 4 + dirIndex(s.dir.x, s.dir.y)] === k;
  });

  function moveMovers() {
    for (const m of sim.movers) {
      if ((sim.tick + (m.offset || 0)) % m.every !== 0) continue;
      const n = m.path.length;
      let step = m.step;
      let i = m.i + step;
      if (m.loop) i = (i + n) % n;
      else if (i < 0 || i >= n) {
        step = -step;
        i = m.i + step;
      }
      const k = m.path[i];
      m.from = moverCells(m);
      m.waiting = bodyAt(k) || headNext(k) || sim.boxes.some((b) => K(b.x, b.y) === k) || sim.hunter?.k === k;
      if (m.waiting) {
        // a blocked hedgehog simply turns back
        if (!m.loop) m.step = -m.step;
        continue;
      }
      m.step = step;
      m.i = i;
      m.movedAt = sim.tick;
    }
  }

  function moveMoles() {
    const warn = Math.max(4, Math.round(sim.rate() * 0.9));
    for (const m of sim.moles) {
      const c = (sim.tick + m.phase) % m.period;
      const upAt = m.period - m.up;
      if (c >= upAt) {
        if (c === upAt) {
          m.state = bodyAt(m.k) || headNext(m.k) || sim.boxes.some((b) => K(b.x, b.y) === m.k) ? 0 : 2;
          if (m.state) emit('mole', { x: PX(m.k), y: PY(m.k) });
        }
      } else m.state = c >= upAt - warn ? 1 : 0;
    }
  }

  function hunterBlocked() {
    const m = staticMap();
    for (const s of aliveSnakes()) s.cells.forEach((c, i) => i && (m[K(c.x, c.y)] = 1));
    for (const o of sim.movers) for (const k of moverCells(o)) m[k] = 1;
    for (const o of sim.moles) if (o.state === 2) m[o.k] = 1;
    return m;
  }

  function moveHunter() {
    const h = sim.hunter;
    if (!h) return null;
    if (h.until && sim.clock > h.until) {
      emit('leave', { x: PX(h.k), y: PY(h.k) });
      sim.hunter = null;
      return null;
    }
    if (h.stun > 0) {
      h.stun -= 1;
      return null;
    }
    if (sim.tick % h.every !== 0) return null;
    const s = aliveSnakes()[0];
    if (!s) return null;
    // distance field from the head
    const blocked = hunterBlocked();
    const dist = new Int16Array(N).fill(-1);
    const queue = [headOf(s)];
    dist[queue[0]] = 0;
    for (let i = 0; i < queue.length && dist[h.k] < 0; i++) {
      for (let d = 0; d < 4; d++) {
        const n = NB[queue[i] * 4 + d];
        if (n >= 0 && dist[n] < 0 && (!blocked[n] || n === h.k) && !portalAt(n)) {
          dist[n] = dist[queue[i]] + 1;
          queue.push(n);
        }
      }
    }
    h.from = h.k;
    let best = -1;
    for (let d = 0; d < 4; d++) {
      const n = NB[h.k * 4 + d];
      if (n >= 0 && dist[n] >= 0 && !blocked[n] && (best < 0 || dist[n] < dist[NB[h.k * 4 + best]])) best = d;
    }
    if (best < 0) return null; // the body is a wall for him: he waits
    h.k = NB[h.k * 4 + best];
    h.dir = best;
    h.movedAt = sim.tick;
    return h.k === headOf(s) ? s : null;
  }

  /* ---------------- movement ---------------- */

  /** What would happen if snake s moved in `dir` now (without doing it). */
  function probe(s, dir) {
    const d = dirIndex(dir.x, dir.y);
    const k = NB[headOf(s) * 4 + d];
    const plan = { s, dir, k, food: null, box: null, boxTo: -1, blocked: null };
    const stop = (why) => {
      plan.blocked = why;
      return plan;
    };
    if (k < 0) return stop('border');
    const x = PX(k);
    const y = PY(k);
    plan.entry = { x, y };
    if (sim.walls.has(k)) return stop('wall');
    if (sim.stones.has(k)) return stop('stone');
    if (sim.doors.some((o) => o.k === k && !o.open)) return stop('door');
    if (sim.gates.some((o) => o.k === k && !o.open)) return stop('gate');
    if (sim.floor[k] >= BELT && sim.floor[k] - BELT === (d ^ 1)) return stop('belt');
    if (sim.movers.some((m) => moverCells(m).includes(k))) return stop('mover');
    if (sim.moles.some((m) => m.k === k && m.state === 2)) return stop('mole');
    if (sim.hunter?.k === k) return stop('caught');
    const well = portalAt(k);
    if (well) {
      plan.k = well.to;
      plan.well = well;
      return plan;
    }
    const food = sim.foods.find((f) => f.x === x && f.y === y);
    if (food) {
      if (food.locked) return stop('cage');
      plan.food = food;
    }
    const box = sim.boxes.find((b) => b.x === x && b.y === y);
    if (box) {
      const to = NB[k * 4 + d];
      const at = (p) => K(p.x, p.y) === to;
      const taken = permanent(to) || sim.boxes.some(at) || sim.foods.some(at) || sim.keys.some(at) || sim.poisons.some(at) || portalAt(to) || sim.floor[to] >= BELT
        || (sim.bonus && at(sim.bonus)) || sim.doors.some((o) => o.k === to && !o.open) || sim.gates.some((o) => o.k === to && !o.open)
        || sim.movers.some((m) => moverCells(m).includes(to)) || sim.moles.some((m) => m.k === to && m.state) || sim.hunter?.k === to;
      if (taken) return stop('box');
      plan.box = box;
      plan.boxTo = to;
    }
    if (!peace && sim.poisons.some((p) => p.x === x && p.y === y)) return stop('poison');
    return plan;
  }

  function resolve(plans) {
    const vac = new Set();
    for (const p of plans) if (!p.blocked && !p.food && p.s.grow <= 0) vac.add(p.s.cells[p.s.cells.length - 1]);
    for (const p of plans) {
      if (p.blocked) continue;
      if (p.box && sim.snakes.some((o) => o.cells.some((c) => !vac.has(c) && K(c.x, c.y) === p.boxTo))) {
        p.blocked = 'box';
        continue;
      }
      if (peace) continue;
      for (const o of aliveSnakes()) {
        if (o.cells.some((c) => c.solid && !vac.has(c) && K(c.x, c.y) === p.k)) {
          p.blocked = o === p.s ? 'self' : 'other';
          break;
        }
      }
    }
    for (const a of plans) {
      for (const b of plans) {
        if (a === b || a.blocked === 'border') continue;
        if (a.k === b.k) a.blocked = 'head';
        else if (b.box && b.boxTo === a.k && !a.blocked) a.blocked = 'box';
      }
    }
  }

  const sliding = (s) => sim.floor[headOf(s)];

  /** Direction of the next step: belts and ice overrule the player, turns wait until solid ground. */
  function nextDir(s, consume) {
    const f = sliding(s);
    if (f >= BELT) return DIRS[f - BELT];
    if (f === ICE) return s.dir;
    if (s.ai) return botDirection(s);
    const queue = consume ? s.queue : s.queue.slice();
    while (queue.length) {
      const q = queue.shift();
      if (q.x * s.dir.x + q.y * s.dir.y === 0 || (peace && s.stopped)) return q;
    }
    return s.dir;
  }

  /** Would the next step end the run? Grants a few milliseconds of grace. */
  sim.wouldCrash = (i) => {
    const s = sim.snakes[i];
    if (!s?.alive || sim.over || sim.hold > 0 || peace || s.pendingSwap || s.ai) return false;
    const p = probe(s, nextDir(s, false));
    resolve([p]);
    return Boolean(p.blocked);
  };

  function reverse(s) {
    const old = s.cells;
    const n = old.length;
    const cells = [];
    for (let j = 0; j < n; j++) {
      const c = old[n - 1 - j];
      const link = j < n - 1 ? old[n - 2 - j] : old[0];
      cells.push({ x: c.x, y: c.y, solid: c.solid, stone: c.stone, dx: -link.dx, dy: -link.dy });
    }
    cells[0].solid = true;
    s.cells = cells;
    s.tail = null;
    s.queue = [];
    s.dir = { x: cells[0].dx, y: cells[0].dy };
    s.pendingSwap = false;
    const free = (dir) => {
      const p = probe(s, dir);
      resolve([p]);
      return !p.blocked;
    };
    if (!free(s.dir)) {
      const side = [{ x: s.dir.y, y: s.dir.x }, { x: -s.dir.y, y: -s.dir.x }];
      s.dir = side.find(free) || s.dir;
    }
    emit('swap', { x: cells[0].x, y: cells[0].y, snake: s.index });
  }

  function markStones(s) {
    const n = s.cells.length;
    for (let i = Math.max(2, n - Math.min(6, Math.ceil(n * 0.55))); i < n; i++) s.cells[i].stone = true;
  }

  function petrify(c) {
    const k = K(c.x, c.y);
    if (occupiedMap()[k] || headDistance(k) < 3 || !canBlock(k, false)) return;
    sim.stones.add(k);
    sim.wallVersion++;
    if (sim.stones.size > stoneCap) {
      const old = [...sim.stones].find((o) => o !== k && openNeighbours(o, staticMap()) >= 2);
      sim.stones.delete(old === undefined ? k : old);
      if (old === undefined) return;
    }
    emit('stone', { x: c.x, y: c.y });
    validateBoxes();
  }

  function moveFoods() {
    for (const f of sim.foods) {
      f.px = f.x;
      f.py = f.y;
    }
    if (sim.foods.some((f) => f.until && sim.clock > f.until)) sim.foods = sim.foods.filter((f) => !f.until || sim.clock <= f.until);
    if (!has('fly') || sim.tick % Math.max(2, Math.round(sim.rate() / 3)) !== 0) return;
    const reach = flood(headKeys(), staticMap());
    for (const f of sim.foods) {
      if (f.locked) continue;
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        let x = f.x + f.vx * sx;
        let y = f.y + f.vy * sy;
        if (wrap) {
          x = (x + cols) % cols;
          y = (y + rows) % rows;
        }
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const k = K(x, y);
        if (occupiedMap()[k] || !reach[k] || openNeighbours(k, staticMap()) < 2) continue;
        f.vx *= sx;
        f.vy *= sy;
        f.x = x;
        f.y = y;
        f.movedAt = sim.tick;
        break;
      }
    }
  }

  /* ---------------- bot ---------------- */

  const LAPSE = { easy: 0.12, normal: 0.05, hard: 0 };

  function botDirection(s) {
    const blocked = staticMap();
    for (const p of sim.pending) if (p.at - sim.clock < 1.2) blocked[p.k] = 1;
    for (const m of sim.movers) for (const k of moverCells(m)) blocked[k] = 1;
    for (const m of sim.moles) if (m.state) blocked[m.k] = 1;
    if (sim.hunter) blocked[sim.hunter.k] = 1;
    for (const o of aliveSnakes()) o.cells.forEach((c, i) => i < o.cells.length - 1 && c.solid && (blocked[K(c.x, c.y)] = 1));
    const targets = new Set([...sim.foods.filter((f) => !f.locked), ...sim.keys].map((f) => K(f.x, f.y)));
    const rivals = aliveSnakes().filter((o) => o !== s);
    const tail = s.cells[s.cells.length - 1];
    const options = [];
    for (const dir of DIRS) {
      if (dir.x === -s.dir.x && dir.y === -s.dir.y) continue;
      const p = probe(s, dir);
      resolve([p]);
      if (p.blocked || p.box) continue;
      if (sim.pending.some((q) => q.k === p.k && q.at - sim.clock < 0.5)) continue;
      const seen = new Int16Array(N).fill(-1);
      seen[p.k] = 0;
      const queue = [p.k];
      let dist = p.food ? 0 : 9999;
      let tailSeen = false;
      for (let i = 0; i < queue.length; i++) {
        for (let d = 0; d < 4; d++) {
          const n = go(queue[i], d);
          if (n < 0) continue;
          if (n === K(tail.x, tail.y) && i > 0) tailSeen = true;
          if (seen[n] >= 0 || blocked[n]) continue;
          seen[n] = seen[queue[i]] + 1;
          if (targets.has(n) && seen[n] < dist) dist = seen[n];
          queue.push(n);
        }
      }
      const risk = rivals.some((o) => apart(o.cells[0].x, o.cells[0].y, PX(p.k), PY(p.k)) === 1) ? 1 : 0;
      options.push({ dir, room: queue.length + (tailSeen ? s.cells.length : 0), dist, risk });
    }
    if (!options.length) return s.dir;
    const need = Math.min(s.cells.length + 3, Math.max(...options.map((o) => o.room)));
    const safe = options.filter((o) => o.room >= need);
    if (rng() < (LAPSE[s.ai] ?? 0.05)) return safe[rand(safe.length)].dir; // keeps the bot beatable
    safe.sort((a, b) => a.risk - b.risk || a.dist - b.dist || b.room - a.room);
    return safe[0].dir;
  }

  /* ---------------- end of a run ---------------- */

  function kill(s, reason, dir) {
    s.alive = false;
    s.crash = { reason, x: dir.x, y: dir.y };
    emit('crash', { x: s.cells[0].x, y: s.cells[0].y, reason, snake: s.index, dx: dir.x, dy: dir.y });
  }

  /** Every third segment of a crashed snake stays behind as an apple. */
  function dropApples(s) {
    const occ = occupiedMap();
    for (const c of s.cells) occ[K(c.x, c.y)] = 0;
    s.cells.forEach((c, i) => {
      const k = K(c.x, c.y);
      if (i % 3 === 1 && !occ[k] && sim.foods.length < 24) sim.foods.push(item(k, { kind: 'apple', color: 0, locked: false, until: 0, vx: 1, vy: 1 }));
    });
    s.cells = [];
    s.tail = null;
  }

  function crashAll(dead) {
    for (const p of dead) kill(p.s, p.blocked, p.dir);
    if (level && sim.snakes.length > 1) {
      if (sim.snakes[0].alive) dead.forEach((p) => dropApples(p.s));
      else finish('dead');
      return;
    }
    if (solo) {
      finish('dead');
      return;
    }
    for (const p of dead) {
      sim.deaths.push(p.s.index);
      dropApples(p.s);
      if (sim.rules === 'harvest') {
        p.s.apples = Math.max(0, p.s.apples - 2);
        p.s.score = p.s.apples;
        p.s.backAt = sim.clock + 1.6;
      }
    }
    if (sim.rules === 'last' && aliveSnakes().length <= 1) finish('round');
  }

  function finish(result) {
    sim.over = true;
    sim.result = result;
    if (result === 'round') {
      const rank = sim.ranking();
      const [a, b] = rank;
      sim.winner = !b || a.place < b.place ? a.index : -1;
    }
    if (result === 'win') emit('win', {});
  }

  /** Places of the round, ties share a place: [{ index, place, apples }]. */
  sim.ranking = () => {
    const key = (s) => {
      if (sim.rules === 'harvest') return s.apples;
      if (s.alive) return 1e6 + s.apples;
      return s.diedAt * 1000 + s.apples;
    };
    const list = sim.snakes.map((s) => ({ index: s.index, apples: s.apples, key: key(s) })).sort((a, b) => b.key - a.key);
    list.forEach((e, i) => {
      e.place = i && list[i - 1].key === e.key ? list[i - 1].place : i + 1;
    });
    return list;
  };

  function respawn() {
    for (const s of sim.snakes) {
      if (s.alive || !s.backAt || sim.clock < s.backAt) continue;
      const occ = occupiedMap();
      const options = [];
      for (let k = 0; k < N; k++) {
        const d = rand(4);
        const cells = [k];
        let ok = !occ[k];
        for (let i = 1; i < 3 && ok; i++) {
          const n = NB[cells[i - 1] * 4 + (d ^ 1)];
          ok = n >= 0 && !occ[n];
          cells.push(n);
        }
        let a = k;
        for (let i = 0; i < 4 && ok; i++) {
          a = NB[a * 4 + d];
          ok = a >= 0 && !occ[a];
        }
        if (ok) options.push({ cells, d, far: headDistance(k) + rng() });
      }
      if (!options.length) continue;
      options.sort((a, b) => b.far - a.far);
      const { cells, d } = options[Math.min(rand(4), options.length - 1)];
      Object.assign(s, {
        alive: true, crash: null, backAt: 0, grow: 0, tail: null, queue: [], moved: false, dir: { ...DIRS[d] },
        cells: cells.map((k, i) => ({ x: PX(k), y: PY(k), dx: DIRS[d].x, dy: DIRS[d].y, solid: !has('cheese') || i % 2 === 0 })),
      });
      emit('back', { x: PX(cells[0]), y: PY(cells[0]), snake: s.index });
    }
  }

  /* ---------------- eating, stages ---------------- */

  function eat(p) {
    const s = p.s;
    const kind = p.food.kind;
    sim.foods = sim.foods.filter((f) => f !== p.food);
    const at = { x: p.entry.x, y: p.entry.y, snake: s.index };
    if (kind === 'honey') {
      sim.slowUntil = sim.clock + 6.5;
      addPoints(s, 30 * Math.max(1, sim.combo), at, 'honey');
      return;
    }
    if (kind === 'gold') {
      sim.comboUntil = Math.max(sim.comboUntil, sim.clock + COMBO_TIME);
      s.grow += 1;
      addPoints(s, 55 * Math.max(1, sim.combo), at, 'gold');
      return;
    }
    s.grow += level?.grow || 1;
    s.apples += 1;
    if (s.index === 0 || !level) sim.eaten += 1;
    if (diff) {
      sim.combo = sim.clock < sim.comboUntil ? Math.min(6, sim.combo + 1) : 1;
      sim.comboUntil = sim.clock + COMBO_TIME;
      addPoints(s, 10 * sim.stage * sim.combo, at, 'eat');
      if (!sim.foods.some((f) => f.kind !== 'apple') && rng() < 0.3) spawnFood(rng() < 0.42 ? 'honey' : 'gold', sim.clock + 8);
      if (sim.eaten % APPLES_PER_STAGE === 0) stageUp();
    } else if (level) addPoints(s, 10 * level.world, at, 'eat');
    else addPoints(s, 1, at, 'eat');
    if (cfg.foods === 'rnd') rndTarget = 1 + rand(6);
    if (level) {
      hitHunter();
      if (has('twin') && sim.eaten < sim.need) s.pendingSwap = true;
      return;
    }
    if (has('walls') && sim.eaten % 2 === 0) addWall();
    if (has('statues') && sim.eaten % 3 === 0) markStones(s);
    if (has('poison')) sim.poisons.splice(0, Math.ceil(sim.poisons.length / 2));
    if (has('twin')) s.pendingSwap = true;
    if (has('portal') && sim.eaten % 4 === 0) movePortals();
    if (has('moles') && sim.eaten % 6 === 0 && sim.moles.length < 9) addMole();
    if (has('igel') && sim.eaten % 10 === 0 && sim.movers.length < 5) addMover();
  }

  function addPoints(s, points, at, type) {
    s.score += diff ? Math.round(points * diff.factor) : points;
    emit(type, { ...at, points: diff ? Math.round(points * diff.factor) : points, combo: sim.combo });
  }

  function hitHunter() {
    const h = sim.hunter;
    if (!h?.max) return;
    h.hp -= 1;
    h.stun = level.hunter.stun ?? 10;
    const third = Math.ceil(h.max / 3);
    const phase = Math.floor((h.max - h.hp) / third);
    if (phase !== h.phase) {
      h.phase = phase;
      h.every = Math.max(1, level.hunter.pace?.[Math.min(phase, level.hunter.pace.length - 1)] ?? h.every);
      if (h.hp > 0) emit('angry', { x: PX(h.k), y: PY(h.k), phase });
    }
    emit('hit', { x: PX(h.k), y: PY(h.k), hp: h.hp });
  }

  function stageUp() {
    sim.stage += 1;
    const what = diff.plan[planAt++ % diff.plan.length];
    if (what === 'hedge') addHedge();
    else if (what === 'rain') sim.rainUntil = sim.clock + 9;
    else if (what === 'igel') addMover();
    else if (what === 'mole') for (let i = 0; i < 3; i++) addMole();
    else if (what === 'dusk') sim.darkUntil = sim.clock + 16;
    else if (what === 'portal') {
      if (sim.portals.length) movePortals();
      else addPortals();
    } else if (what === 'poison') flags.add('poison');
    else if (what === 'badger') addHunter(14);
    emit('stage', { stage: sim.stage, what });
  }

  /* ---------------- step ---------------- */

  sim.step = (dt = 1 / sim.rate()) => {
    if (sim.over) return;
    sim.clock += dt;
    for (const s of sim.snakes) s.moved = false;
    if (sim.hold > 0) {
      sim.hold -= 1;
      return;
    }
    const swapping = aliveSnakes().filter((s) => s.pendingSwap);
    if (swapping.length) {
      swapping.forEach(reverse);
      sim.hold = Math.ceil(sim.rate() * (solo ? 0.45 : 0.25));
      return;
    }
    sim.tick += 1;
    if (boxCooldown > 0) boxCooldown -= 1;
    if (sim.combo && sim.clock >= sim.comboUntil) sim.combo = 0;
    settlePending();
    shrink();
    respawn();
    moveMovers();
    moveMoles();
    const caught = moveHunter();
    if (caught) {
      kill(caught, 'caught', { x: 0, y: 0 });
      finish('dead');
      return;
    }

    const alive = aliveSnakes();
    for (const s of alive) s.dir = { ...nextDir(s, true) };
    let plans = alive.map((s) => probe(s, s.dir));
    resolve(plans);
    if (!peace) {
      const dead = plans.filter((p) => p.blocked);
      if (dead.length) {
        for (const p of dead) p.s.diedAt = sim.tick;
        crashAll(dead);
        if (sim.over) return;
        plans = plans.filter((p) => !p.blocked);
      }
    }

    const popped = [];
    const moving = [];
    const pushed = [];
    for (const p of plans) {
      const s = p.s;
      s.stopped = Boolean(p.blocked);
      if (p.blocked) {
        s.tail = null;
        continue;
      }
      if (p.box) {
        Object.assign(p.box, { px: p.box.x, py: p.box.y, x: PX(p.boxTo), y: PY(p.boxTo), movedAt: sim.tick });
        pushed.push(p.box);
        emit('push', { x: p.box.x, y: p.box.y });
      }
      s.steps += 1;
      s.cells.unshift({ x: PX(p.k), y: PY(p.k), dx: s.dir.x, dy: s.dir.y, solid: !has('cheese') || s.steps % 2 === 0 });
      if (p.well) emit('portal', { x: PX(p.k), y: PY(p.k), color: p.well.color, snake: s.index });
      if (s.grow > 0 && !p.food) {
        s.grow -= 1;
        s.tail = null;
      } else if (p.food && p.food.kind !== 'honey') {
        // the bite itself already lengthens the snake; eat() books one cell too many
        s.grow -= 1;
        s.tail = null;
      } else {
        s.tail = s.cells.pop();
        popped.push(s.tail);
      }
      s.moved = true;
      moving.push(p);
    }

    for (const p of moving) {
      const s = p.s;
      const head = s.cells[0];
      const at = (c) => c.x === head.x && c.y === head.y;
      const key = sim.keys.find(at);
      if (key) {
        sim.keys.splice(sim.keys.indexOf(key), 1);
        const food = sim.foods.find((f) => f.id === key.lock);
        if (food) food.locked = false;
        for (const o of sim.doors) if (o.color === key.color) o.open = true;
        const spot = food || (sim.doors.find((o) => o.color === key.color) && { x: PX(sim.doors.find((o) => o.color === key.color).k), y: PY(sim.doors.find((o) => o.color === key.color).k) }) || head;
        emit('unlock', { x: spot.x, y: spot.y, kx: head.x, ky: head.y, color: key.color });
      }
      const poison = sim.poisons.findIndex(at);
      if (poison >= 0) {
        // only reachable in peaceful play: the snake shrinks instead
        sim.poisons.splice(poison, 1);
        for (let i = 0; i < 2 && s.cells.length > 3; i++) s.cells.pop();
        s.tail = null;
        s.score = Math.max(0, s.score - 1);
        emit('sick', { x: head.x, y: head.y, snake: s.index });
      }
      if (sim.bonus && s.index === 0 && at(sim.bonus)) {
        sim.bonus = null;
        sim.bonusTaken = true;
        addPoints(s, 50 * level.world, { x: head.x, y: head.y, snake: 0 }, 'bonus');
      }
      if (p.food) eat(p);
      if (p.box && sim.boxes.includes(p.box)) {
        const gi = sim.goals.findIndex((g) => g.x === p.box.x && g.y === p.box.y);
        if (gi >= 0) {
          sim.goals.splice(gi, 1);
          sim.boxes.splice(sim.boxes.indexOf(p.box), 1);
          boxCooldown = 4;
          addPoints(s, diff ? 50 * sim.stage : level ? 20 * level.world : 5, { x: p.box.x, y: p.box.y, snake: s.index }, 'deliver');
          if (level && !sim.goals.length) {
            for (const g of sim.gates) g.open = true;
            if (sim.gates.length) emit('gate', { x: PX(sim.gates[0].k), y: PY(sim.gates[0].k) });
          }
        }
      }
    }
    for (const c of popped) if (c.stone) petrify(c);
    for (const b of pushed) validateBoxes(b);
    moveFoods();
    if (level && checkLevel()) return;
    refill();
    if (cfg.limit && sim.clock >= cfg.limit) finish('round');
  };

  function checkLevel() {
    const [me, rival] = sim.snakes;
    if (rival && rival.apples >= sim.need) {
      finish('rival');
      return true;
    }
    const done = sim.hunter?.max ? sim.hunter.hp <= 0 : me.apples >= sim.need;
    if (!done || sim.goals.length) return false;
    finish('win');
    return true;
  }

  function refill() {
    refillFood();
    placePoisons();
    refillBoxes();
    if (level || sim.foods.length) return;
    // board almost full: sweep the extras away before calling it a win
    sim.poisons = [];
    sim.boxes = [];
    sim.goals = [];
    sim.moles = [];
    sim.movers = [];
    refillFood();
    if (!sim.foods.length && aliveSnakes().length) finish(solo ? 'win' : 'round');
  }

  /* ---------------- input ---------------- */

  /** Queue a turn. Returns true if it was accepted. */
  sim.turn = (i, x, y) => {
    const s = sim.snakes[i];
    if (!s?.alive || sim.over || s.ai) return false;
    if (sliding(s) !== FLOOR) {
      // no grip: only the last wish counts once there is ground again
      s.queue = [{ x, y }];
      return true;
    }
    // A full queue lets the newest input replace the last turn.
    const full = s.queue.length >= 3;
    const ref = full ? s.queue[1] : s.queue[s.queue.length - 1] || s.dir;
    if (x === ref.x && y === ref.y) return false;
    if (x === -ref.x && y === -ref.y && !(peace && s.stopped && !s.queue.length)) return false;
    if (full) s.queue[2] = { x, y };
    else s.queue.push({ x, y });
    return true;
  };

  /** Before the first step any direction is fine, turning back flips the resting snake around. */
  sim.orient = (i, x, y) => {
    const s = sim.snakes[i];
    if (!s || s.ai) return false;
    if (x === -s.dir.x && y === -s.dir.y) {
      const tail = s.cells[s.cells.length - 1];
      let k = K(tail.x, tail.y);
      const d = dirIndex(x, y);
      const stat = staticMap();
      for (let j = 0; j < 3; j++) {
        k = NB[k * 4 + d];
        if (k < 0 || stat[k]) return false;
      }
      reverse(s);
      sim.events = sim.events.filter((e) => e.type !== 'swap');
    }
    const p = probe(s, { x, y });
    if (p.blocked) return false;
    s.dir = { x, y };
    s.queue = [];
    return true;
  };

  /* ---------------- set-up ---------------- */

  function makeSnake(index, hx, hy, d, ai, length = 3) {
    const v = DIRS[d];
    const cells = [];
    for (let i = 0; i < length; i++) cells.push({ x: hx - v.x * i, y: hy - v.y * i, dx: v.x, dy: v.y, solid: !has('cheese') || i % 2 === 0 });
    return { index, cells, dir: { ...v }, queue: [], grow: 0, tail: null, alive: true, score: 0, apples: 0, steps: 0, ai: ai || null, moved: false, stopped: false, crash: null, diedAt: 0, backAt: 0 };
  }

  if (level) {
    for (const k of level.walls) sim.walls.add(k);
    sim.floor.set(level.floor);
    sim.doors = level.doors.map((o) => ({ ...o, open: false }));
    sim.gates = level.gates.map((k) => ({ k, open: false }));
    sim.portals = level.portals.map((o) => ({ ...o }));
    sim.keys = level.keys.map((o) => item(o.k, { color: o.color, lock: 0 }));
    sim.poisons = level.poisons.map((k) => item(k, {}));
    sim.goals = level.goals.map((k) => item(k, {}));
    sim.boxes = level.boxes.map((k) => item(k, { home: k }));
    sim.lostBoxes = [];
    sim.movers = level.movers.map((m) => ({ id: nextId++, i: 0, step: 1, len: 1, loop: false, every: 2, movedAt: 0, ...m, path: m.path.slice() }));
    for (const m of sim.movers) m.from = moverCells(m);
    sim.moles = level.moles.map((m) => ({ ...m, state: 0 }));
    if (level.bonus >= 0) sim.bonus = item(level.bonus, {});
    if (level.hunter) {
      const h = level.hunter;
      sim.hunter = { k: h.k, from: h.k, home: h.k, every: h.pace?.[0] || h.every || 2, stun: h.wait ?? 8, hp: h.hp || 0, max: h.hp || 0, phase: 0, movedAt: 0, until: 0, dir: 0 };
    }
    level.snakes.forEach((o, i) => sim.snakes.push(makeSnake(i, PX(o.k), PY(o.k), o.dir, i ? level.rival || 'normal' : cfg.snakes?.[0]?.ai, o.len || 3)));
  } else {
    const list = cfg.snakes || [{ ai: null }];
    const startX = Math.max(3, Math.floor(cols / 4));
    if (list.length === 1) sim.snakes.push(makeSnake(0, Math.floor(cols / 2) + 1, Math.floor(rows / 2), 0, list[0].ai));
    else {
      // one row each, alternating sides and facing inward, so nobody starts head to head
      list.forEach((o, i) => {
        const y = Math.floor(((i + 0.5) * rows) / list.length);
        sim.snakes.push(makeSnake(i, i % 2 ? cols - 1 - startX : startX, y, i % 2 ? 1 : 0, o.ai));
      });
    }
    if (has('portal')) {
      addPortals();
      if (N > 200) addPortals();
    }
    if (has('moles')) for (let i = 0; i < 3; i++) addMole();
    if (has('igel')) for (let i = 0; i < 2; i++) addMover();
  }
  refill();
  sim.events = [];
  return sim;
}
