// Snake Lab — grid snake with combinable modes, adjustable board/speed/food, bot and 2-player.
// Part 1 is a DOM-free rule engine (createSim), part 2 the renderer, menu and input.
// Online (net given): the host runs the engine for 2-8 snakes and sends a snapshot per step,
// guests only send direction intents and draw what they receive.
import { createHiDPICanvas, isPortrait, isTouch, pointerToCanvas, drawBevelBlock, draw3DSphere } from './engine.js';

const SETTINGS_KEY = 'spielzone_snakelab_settings';
const BEST_KEY = 'spielzone_snakelab_best';

export const MODES = [
  { id: 'classic', name: 'Klassisch', desc: 'Fressen, wachsen, ausweichen.' },
  { id: 'walls', name: 'Wände', desc: 'Jede zweite Frucht setzt einen Block.' },
  { id: 'portal', name: 'Portale', desc: 'Rein in eine Frucht, raus aus der anderen.' },
  { id: 'wrap', name: 'Randlos', desc: 'Am Rand kommst du gegenüber heraus.' },
  { id: 'cheese', name: 'Käse', desc: 'Dein Körper hat Löcher zum Durchschlüpfen.' },
  { id: 'twin', name: 'Zwilling', desc: 'Nach dem Fressen tauschen Kopf und Schwanz.' },
  { id: 'fly', name: 'Fliegende Äpfel', desc: 'Die Früchte bleiben nicht sitzen.' },
  { id: 'keys', name: 'Schlüssel & Schloss', desc: 'Erst den Schlüssel holen, dann fressen.' },
  { id: 'boxes', name: 'Kisten', desc: 'Schiebe Kisten auf die Zielfelder (+5).' },
  { id: 'poison', name: 'Gift', desc: 'Lila Stachelfrüchte nicht anrühren.' },
  { id: 'statues', name: 'Statuen', desc: 'Teile deines Körpers erstarren zu Stein.' },
  { id: 'light', name: 'Blind/Licht', desc: 'Du siehst nur einen Lichtkreis.' },
  { id: 'peace', name: 'Friedlich', desc: 'Kein Tod: vor Hindernissen wird gewartet.' },
  { id: 'mix', name: 'Mix', desc: 'Mehrere Modi gleichzeitig spielen.' },
];

const CONFLICTS = [
  ['portal', 'fly'],
  ['portal', 'keys'],
  ['portal', 'twin'],
  ['peace', 'cheese'],
];

export const modesConflict = (a, b) =>
  CONFLICTS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export const SIZES = [
  { id: 's', name: 'Klein', land: [13, 9], port: [9, 13] },
  { id: 'm', name: 'Mittel', land: [19, 13], port: [13, 19] },
  { id: 'l', name: 'Groß', land: [27, 18], port: [17, 25] },
  { id: 'xl', name: 'Riesig', land: [39, 26], port: [23, 34] },
];

export const SPEEDS = [
  { id: 'slow', name: 'Gemächlich', rate: 5 },
  { id: 'normal', name: 'Normal', rate: 7.5 },
  { id: 'fast', name: 'Schnell', rate: 10.5 },
  { id: 'turbo', name: 'Turbo', rate: 14.5 },
];

const FOOD_COUNTS = [
  { id: 1, name: '1' },
  { id: 3, name: '3' },
  { id: 5, name: '5' },
  { id: 'rnd', name: 'Zufall' },
];

const COLORS = [
  { id: 'jade', name: 'Jade', a: '#35c694', b: '#27a57a' },
  { id: 'kobalt', name: 'Kobalt', a: '#5591ff', b: '#3f74da' },
  { id: 'amber', name: 'Bernstein', a: '#f2ac40', b: '#d38c25' },
  { id: 'coral', name: 'Koralle', a: '#f2707a', b: '#d44f60' },
  { id: 'violet', name: 'Amethyst', a: '#a983f2', b: '#8a63d6' },
  { id: 'snow', name: 'Schnee', a: '#dfe4ee', b: '#b5bccb' },
  { id: 'rainbow', name: 'Regenbogen', a: null, b: null },
];

const FRUITS = [
  { id: 'berry', name: 'Beeren', color: '#e8456b' },
  { id: 'citrus', name: 'Zitrus', color: '#f59a23' },
  { id: 'gem', name: 'Kristall', color: '#45d3e8' },
  { id: 'star', name: 'Sternfrucht', color: '#f4d03f' },
  { id: 'donut', name: 'Kringel', color: '#ec8fc0' },
  { id: 'shroom', name: 'Pilz', color: '#d9603f' },
];

const PAIR_COLORS = ['#56c2f0', '#f2a93b', '#b58cf5', '#6ddc8b', '#f27f9a', '#e6e06a'];

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export const MAX_ONLINE = 8;
const NET_COLORS = ['#35c694', '#5591ff', '#f2ac40', '#f2707a', '#a983f2', '#dfe4ee', '#39d4e6', '#b5d94a'];
const NET_DARK = ['#2a9e76', '#4474cc', '#c18933', '#c15a62', '#8768c2', '#b2b7be', '#2ea9b8', '#91ae3b'];
const COUNTDOWN = 3;

/* ------------------------------------------------------------------ rule engine */

export function createSim(cfg, rng = Math.random) {
  const cols = cfg.cols;
  const rows = cfg.rows;
  const N = cols * rows;
  const flags = new Set(cfg.flags.filter((f) => f !== 'classic' && f !== 'mix'));
  const has = (f) => flags.has(f);
  const wrap = has('wrap');
  const peace = has('peace');
  const rate = cfg.rate || 7.5;
  const players = cfg.players || 'solo';
  const online = typeof players === 'number'; // number of snakes in a room

  // neighbour table: -1 = beyond the border
  const NB = new Int16Array(N * 4);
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
    cols,
    rows,
    flags,
    wrap,
    peace,
    players,
    snakes: [],
    foods: [],
    keys: [],
    poisons: [],
    walls: new Set(),
    stones: new Set(),
    boxes: [],
    goals: [],
    events: [],
    tick: 0,
    hold: 0,
    eaten: 0,
    over: false,
    result: null, // 'dead' | 'win' | 'p1' | 'p2' | 'draw' | 'net'
    winner: -1, // online: index of the winning snake, -1 = draw
  };

  let nextId = 1;
  let rndTarget = 1 + rand(5);
  let boxCooldown = 0;
  const boxTarget = has('boxes') ? (N < 200 ? 1 : 2) : 0;
  const flyEvery = Math.max(2, Math.round(rate / 3));
  const wallCap = Math.floor(N * 0.14);
  const stoneCap = Math.max(5, Math.floor(N * 0.1));
  const emit = (type, data = {}) => sim.events.push({ type, ...data });
  const aliveSnakes = () => sim.snakes.filter((s) => s.alive);

  /* ---------------- occupancy helpers ---------------- */

  function staticMap() {
    const m = new Uint8Array(N);
    for (const k of sim.walls) m[k] = 1;
    for (const k of sim.stones) m[k] = 1;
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
    for (const s of sim.snakes) for (const c of s.cells) m[K(c.x, c.y)] = 1;
    return m;
  }

  /** Flood fill from the given cells through every cell not set in `blocked`. */
  function flood(starts, blocked) {
    const seen = new Uint8Array(N);
    const queue = [];
    for (const k of starts) {
      seen[k] = 1;
      queue.push(k);
    }
    for (let i = 0; i < queue.length; i++) {
      for (let d = 0; d < 4; d++) {
        const n = NB[queue[i] * 4 + d];
        if (n >= 0 && !seen[n] && !blocked[n]) {
          seen[n] = 1;
          queue.push(n);
        }
      }
    }
    return seen;
  }

  const headKeys = () => aliveSnakes().map((s) => K(s.cells[0].x, s.cells[0].y));

  function openNeighbours(k, blocked) {
    let n = 0;
    for (let d = 0; d < 4; d++) {
      const j = NB[k * 4 + d];
      if (j >= 0 && !blocked[j]) n++;
    }
    return n;
  }

  /**
   * May a new obstacle stand on k? It must not create a dead end (a cell with fewer than two
   * ways out is certain death without reversing), must not split the free area, and must keep
   * portal mouths clear. `removable` obstacles (cage, poison, box) are checked as future floor.
   */
  function canBlock(k, removable) {
    const blocked = staticMap();
    if (blocked[k]) return false;
    blocked[k] = 1;
    const ringNb = [];
    for (let d = 0; d < 4; d++) {
      const n = NB[k * 4 + d];
      if (n < 0) continue;
      if (sim.foods.some((f) => f.pair && K(f.x, f.y) === n)) return false;
      const permanent = sim.walls.has(n) || sim.stones.has(n);
      if (!permanent && openNeighbours(n, blocked) < 2) return false;
      if (!blocked[n]) ringNb.push(n);
    }
    if (removable && openNeighbours(k, blocked) < 2) return false;
    if (ringNb.length > 1) {
      const seen = flood([ringNb[0]], blocked);
      if (ringNb.some((n) => !seen[n])) return false;
    }
    return true;
  }

  function headDistance(k) {
    let best = Infinity;
    for (const s of aliveSnakes()) {
      // before the first move the snake may still be turned around, so both ends count
      for (const c of sim.tick ? [s.cells[0]] : [s.cells[0], s.cells[s.cells.length - 1]]) {
        let dx = Math.abs(PX(k) - c.x);
        let dy = Math.abs(PY(k) - c.y);
        if (wrap) {
          dx = Math.min(dx, cols - dx);
          dy = Math.min(dy, rows - dy);
        }
        best = Math.min(best, dx + dy);
      }
    }
    return best;
  }

  /** True if k lies in the straight line in front of a head (obstacles never appear there). */
  function inPath(k, reach) {
    for (const s of aliveSnakes()) {
      let c = K(s.cells[0].x, s.cells[0].y);
      const d = DIRS.findIndex((v) => v.x === s.dir.x && v.y === s.dir.y);
      for (let i = 0; i < reach; i++) {
        c = NB[c * 4 + d];
        if (c < 0) break;
        if (c === k) return true;
      }
    }
    return false;
  }

  /** Random cell satisfying `ok`, or -1. */
  function pick(free, ok) {
    const list = [];
    for (let k = 0; k < N; k++) if (!free[k]) list.push(k);
    while (list.length) {
      const i = rand(list.length);
      const k = list[i];
      if (ok(k)) return k;
      list[i] = list[list.length - 1];
      list.pop();
    }
    return -1;
  }

  /* ---------------- spawning ---------------- */

  const item = (k, extra) => ({ id: nextId++, x: PX(k), y: PY(k), px: PX(k), py: PY(k), born: sim.tick, ...extra });

  function portalSafe(k, blocked) {
    for (let d = 0; d < 4; d++) {
      const n = NB[k * 4 + d];
      if (n < 0 || blocked[n]) return false;
      if (sim.foods.some((f) => K(f.x, f.y) === n)) return false;
    }
    return true;
  }

  function freeColorIndex(used) {
    for (let i = 0; i < PAIR_COLORS.length; i++) if (!used.has(i)) return i;
    return rand(PAIR_COLORS.length);
  }

  function spawnFood() {
    const occ = occupiedMap();
    const stat = staticMap();
    const heads = headKeys();
    const reach = flood(heads, stat);
    const body = stat.slice();
    for (const s of sim.snakes) for (const c of s.cells) body[K(c.x, c.y)] = 1;
    const clear = flood(heads, body);
    const tiers = [
      (k) => reach[k] && clear[k] && headDistance(k) >= 3,
      (k) => reach[k] && headDistance(k) >= 2,
      (k) => reach[k],
      () => true,
    ];

    if (has('portal')) {
      const safe = (k) => reach[k] && portalSafe(k, stat) && headDistance(k) >= 3;
      const a = pick(occ, safe);
      if (a >= 0) {
        occ[a] = 1;
        const apart = (k) => Math.abs(PX(k) - PX(a)) + Math.abs(PY(k) - PY(a));
        let b = pick(occ, (k) => safe(k) && apart(k) >= 5);
        if (b < 0) b = pick(occ, (k) => safe(k) && apart(k) >= 2);
        if (b >= 0) {
          const pair = nextId++;
          const color = freeColorIndex(new Set(sim.foods.map((f) => f.color)));
          sim.foods.push(item(a, { pair, color }), item(b, { pair, color }));
          return true;
        }
        occ[a] = 0;
      }
    }

    let k = -1;
    for (const ok of tiers) {
      k = pick(occ, ok);
      if (k >= 0) break;
    }
    if (k < 0) return false;
    const food = item(k, { pair: 0, color: 0, locked: false, vx: rng() < 0.5 ? -1 : 1, vy: rng() < 0.5 ? -1 : 1 });

    if (has('keys')) {
      let cage = -1;
      for (const ok of tiers.slice(0, 2)) {
        cage = pick(occ, (c) => ok(c) && headDistance(c) >= 4 && !inPath(c, 6) && canBlock(c, true));
        if (cage >= 0) break;
      }
      if (cage >= 0) {
        const locked = { ...food, x: PX(cage), y: PY(cage), px: PX(cage), py: PY(cage), locked: true };
        locked.color = freeColorIndex(new Set(sim.foods.filter((f) => f.locked).map((f) => f.color)));
        sim.foods.push(locked);
        const occ2 = occupiedMap();
        const reach2 = flood(heads, staticMap());
        let key = pick(occ2, (c) => reach2[c] && Math.abs(PX(c) - locked.x) + Math.abs(PY(c) - locked.y) >= 4);
        if (key < 0) key = pick(occ2, (c) => reach2[c]);
        if (key >= 0) sim.keys.push(item(key, { color: locked.color, lock: locked.id }));
        else locked.locked = false;
        return true;
      }
    }
    sim.foods.push(food);
    return true;
  }

  function foodGroups() {
    return new Set(sim.foods.map((f) => f.pair || -f.id)).size;
  }

  function foodTarget() {
    return cfg.foods === 'rnd' ? rndTarget : cfg.foods || 1;
  }

  function refillFood() {
    const target = foodTarget();
    let guard = 12;
    while (foodGroups() < target && guard-- > 0) if (!spawnFood()) break;
  }

  function addWall() {
    if (sim.walls.size >= wallCap) return;
    const k = pick(occupiedMap(), (c) => {
      if (headDistance(c) < 5 || inPath(c, 8)) return false;
      const x = PX(c);
      const y = PY(c);
      for (const w of sim.walls) if (Math.abs(PX(w) - x) <= 1 && Math.abs(PY(w) - y) <= 1) return false;
      return canBlock(c, false);
    });
    if (k < 0) return;
    sim.walls.add(k);
    emit('wall', { x: PX(k), y: PY(k) });
    validateBoxes();
  }

  function poisonTarget() {
    return Math.min(2 + Math.floor(sim.eaten / 3), Math.floor(N * 0.035) + 2);
  }

  function placePoisons() {
    if (!has('poison')) return;
    let guard = 4;
    while (sim.poisons.length < poisonTarget() && guard-- > 0) {
      const k = pick(occupiedMap(), (c) => headDistance(c) >= 4 && !inPath(c, 7) && canBlock(c, true));
      if (k < 0) break;
      sim.poisons.push(item(k, {}));
    }
  }

  /* ---------------- boxes ---------------- */

  const permanent = (k) => k < 0 || sim.walls.has(k) || sim.stones.has(k);

  /** Cells from which a lone box can still be pushed onto `goal` (walls and stones considered). */
  function aliveCells(goal) {
    const seen = new Uint8Array(N);
    const queue = [K(goal.x, goal.y)];
    seen[queue[0]] = 1;
    for (let i = 0; i < queue.length; i++) {
      const b = queue[i];
      for (let d = 0; d < 4; d++) {
        const back = d ^ 1;
        const from = NB[b * 4 + back]; // box stood here and was pushed in direction d
        if (from < 0 || seen[from] || permanent(from)) continue;
        if (permanent(NB[from * 4 + back])) continue; // no room for the pushing head
        seen[from] = 1;
        queue.push(from);
      }
    }
    return seen;
  }

  /** Boxes that can no longer be moved on either axis. */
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

  /** Is the current layout still playable: every fruit and key reachable, no death-trap fruit? */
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
    emit('crumble', { x: box.x, y: box.y });
  }

  function validateBoxes(pushed) {
    if (!sim.boxes.length) return;
    const goalSets = sim.goals.map(aliveCells);
    for (const b of sim.boxes.slice()) {
      if (!goalSets.some((s) => s[K(b.x, b.y)])) crumble(b);
    }
    for (const b of frozenBoxes()) crumble(b);
    // A push may wall a fruit in: take away the pushed box first, then others if still needed.
    if (pushed && sim.boxes.includes(pushed) && !itemsReachable()) crumble(pushed);
    for (const b of sim.boxes.slice()) {
      if (itemsReachable()) break;
      crumble(b);
    }
  }

  function interior(k) {
    for (let d = 0; d < 4; d++) if (NB[k * 4 + d] < 0 || permanent(NB[k * 4 + d])) return false;
    return true;
  }

  function refillBoxes() {
    if (!boxTarget || boxCooldown > 0 || sim.boxes.length >= boxTarget) return;
    const heads = headKeys();
    // goals without a box are reused, so a crumbled box comes back for the same goal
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
      // no legal box cell for these goals (walls moved in): give up one unused goal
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
    } else {
      emit('box', { x: box.x, y: box.y });
    }
  }

  /* ---------------- movement ---------------- */

  /** What would happen if snake s moved in `dir` now (without doing it). */
  function probe(s, dir) {
    const head = s.cells[0];
    const d = DIRS.findIndex((v) => v.x === dir.x && v.y === dir.y);
    const plan = { s, dir, k: NB[K(head.x, head.y) * 4 + d], food: null, box: null, boxTo: -1, blocked: null };
    if (plan.k < 0) {
      plan.blocked = 'border';
      return plan;
    }
    const k = plan.k;
    const x = PX(k);
    const y = PY(k);
    plan.entry = { x, y };
    if (sim.walls.has(k) || sim.stones.has(k)) {
      plan.blocked = 'wall';
      return plan;
    }
    const food = sim.foods.find((f) => f.x === x && f.y === y);
    if (food) {
      if (food.locked) {
        plan.blocked = 'cage';
        return plan;
      }
      plan.food = food;
      if (food.pair) {
        const other = sim.foods.find((f) => f.pair === food.pair && f !== food);
        if (other) {
          plan.partner = other;
          plan.k = K(other.x, other.y);
        }
      }
    }
    const box = sim.boxes.find((b) => b.x === x && b.y === y);
    if (box) {
      const to = NB[k * 4 + d];
      const taken =
        to < 0 ||
        sim.walls.has(to) ||
        sim.stones.has(to) ||
        sim.boxes.some((b) => K(b.x, b.y) === to) ||
        sim.foods.some((f) => K(f.x, f.y) === to) ||
        sim.keys.some((p) => K(p.x, p.y) === to) ||
        sim.poisons.some((p) => K(p.x, p.y) === to);
      if (taken) {
        plan.blocked = 'box';
        return plan;
      }
      plan.box = box;
      plan.boxTo = to;
    }
    if (!peace && sim.poisons.some((p) => p.x === x && p.y === y)) plan.blocked = 'poison';
    return plan;
  }

  function hitsBody(k, vacating) {
    for (const o of aliveSnakes()) {
      for (const c of o.cells) {
        if (c.x === PX(k) && c.y === PY(k) && !vacating.has(c) && c.solid) return o;
      }
    }
    return null;
  }

  function vacatingTails(plans) {
    const set = new Set();
    for (const p of plans) {
      if (!p.blocked && !p.food && p.s.grow <= 0) set.add(p.s.cells[p.s.cells.length - 1]);
    }
    return set;
  }

  function resolve(plans) {
    const vac = vacatingTails(plans);
    for (const p of plans) {
      if (p.blocked) continue;
      if (p.box && sim.snakes.some((o) => o.cells.some((c) => !vac.has(c) && K(c.x, c.y) === p.boxTo))) {
        p.blocked = 'box';
        continue;
      }
      if (!peace) {
        const hit = hitsBody(p.k, vac);
        if (hit) p.blocked = hit === p.s ? 'self' : 'other';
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

  /** Would the next step kill this snake? Used to grant a few milliseconds of grace. */
  sim.wouldCrash = (i) => {
    const s = sim.snakes[i];
    if (!s?.alive || sim.over || sim.hold > 0 || peace || s.pendingSwap) return false;
    const p = probe(s, s.queue[0] || s.dir);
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
      const side = [
        { x: s.dir.y, y: s.dir.x },
        { x: -s.dir.y, y: -s.dir.x },
      ];
      s.dir = side.find(free) || s.dir;
    }
    emit('swap', { x: cells[0].x, y: cells[0].y, snake: s.index });
  }

  function markStones(s) {
    const n = s.cells.length;
    const from = Math.max(2, n - Math.min(6, Math.ceil(n * 0.55)));
    for (let i = from; i < n; i++) s.cells[i].stone = true;
    emit('mark', { x: s.cells[n - 1].x, y: s.cells[n - 1].y });
  }

  function petrify(c) {
    const k = K(c.x, c.y);
    if (occupiedMap()[k] || headDistance(k) < 3 || !canBlock(k, false)) return;
    sim.stones.add(k);
    if (sim.stones.size > stoneCap) {
      // the oldest stone crumbles, but only one whose cell would not become a dead end
      const old = [...sim.stones].find((o) => o !== k && openNeighbours(o, staticMap()) >= 2);
      if (old === undefined) sim.stones.delete(k);
      else sim.stones.delete(old);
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
    if (!has('fly') || sim.tick % flyEvery !== 0) return;
    const reach = flood(headKeys(), staticMap());
    for (const f of sim.foods) {
      if (f.locked || f.pair) continue;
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

  function botDirection(s) {
    const blocked = staticMap();
    for (const o of aliveSnakes()) {
      o.cells.forEach((c, i) => {
        if (i < o.cells.length - 1 && c.solid) blocked[K(c.x, c.y)] = 1;
      });
    }
    const targets = new Set([...sim.foods.filter((f) => !f.locked), ...sim.keys].map((f) => K(f.x, f.y)));
    const rivals = aliveSnakes().filter((o) => o !== s);
    const options = [];
    for (const dir of DIRS) {
      if (dir.x === -s.dir.x && dir.y === -s.dir.y) continue;
      const p = probe(s, dir);
      resolve([p]);
      if (p.blocked || p.box) continue;
      // breadth-first: room available and distance to the nearest target
      const seen = new Int16Array(N).fill(-1);
      seen[p.k] = 0;
      const queue = [p.k];
      let dist = targets.has(p.k) || p.food ? 0 : 9999;
      for (let i = 0; i < queue.length; i++) {
        for (let d = 0; d < 4; d++) {
          const n = NB[queue[i] * 4 + d];
          if (n < 0 || seen[n] >= 0 || blocked[n]) continue;
          seen[n] = seen[queue[i]] + 1;
          if (targets.has(n) && seen[n] < dist) dist = seen[n];
          queue.push(n);
        }
      }
      let risk = 0;
      for (const o of rivals) {
        const dx = Math.abs(o.cells[0].x - PX(p.k));
        const dy = Math.abs(o.cells[0].y - PY(p.k));
        if ((wrap ? Math.min(dx, cols - dx) + Math.min(dy, rows - dy) : dx + dy) === 1) risk = 1;
      }
      options.push({ dir, room: queue.length, dist, risk });
    }
    if (!options.length) return s.dir;
    const need = Math.min(s.cells.length + 3, Math.max(...options.map((o) => o.room)));
    const safe = options.filter((o) => o.room >= need);
    // an occasional lapse keeps the bot beatable
    if (rng() < 0.07) return safe[rand(safe.length)].dir;
    safe.sort((a, b) => a.risk - b.risk || a.dist - b.dist || b.room - a.room);
    return safe[0].dir;
  }

  /* ---------------- step ---------------- */

  function kill(p) {
    p.s.alive = false;
    p.s.crash = { reason: p.blocked, x: p.dir.x, y: p.dir.y };
    emit('crash', { x: p.s.cells[0].x, y: p.s.cells[0].y, reason: p.blocked, snake: p.s.index });
  }

  /** Online: the best of the given snakes by score, or -1 on a tie. */
  function leader(list) {
    const top = Math.max(...list.map((s) => s.score));
    const best = list.filter((s) => s.score === top);
    return best.length === 1 ? best[0].index : -1;
  }

  function endRoom(contenders) {
    sim.over = true;
    sim.result = 'net';
    sim.winner = contenders.length === 1 ? contenders[0].index : leader(contenders);
  }

  /** Online: crashed snakes leave the board, the round goes on while at least two are alive. */
  function eliminate(dead) {
    for (const p of dead) {
      kill(p);
      p.s.cells = [];
      p.s.tail = null;
    }
    const left = aliveSnakes();
    if (left.length <= 1) endRoom(left.length ? left : dead.map((p) => p.s));
  }

  function finishDead(dead) {
    sim.over = true;
    dead.forEach(kill);
    if (players === 'solo') sim.result = 'dead';
    else {
      const [a, b] = sim.snakes;
      if (a.alive) sim.result = 'p1';
      else if (b.alive) sim.result = 'p2';
      else sim.result = a.score > b.score ? 'p1' : b.score > a.score ? 'p2' : 'draw';
    }
  }

  function eat(p) {
    const s = p.s;
    sim.foods = sim.foods.filter((f) => f !== p.food && (!p.food.pair || f.pair !== p.food.pair));
    s.score += 1;
    sim.eaten += 1;
    emit('eat', { x: p.entry.x, y: p.entry.y, snake: s.index });
    if (p.partner) emit('portal', { x: p.partner.x, y: p.partner.y, color: PAIR_COLORS[p.partner.color] });
    if (cfg.foods === 'rnd') rndTarget = 1 + rand(6);
    if (has('walls') && sim.eaten % 2 === 0) addWall();
    if (has('statues') && sim.eaten % 3 === 0) markStones(s);
    if (has('poison')) {
      sim.poisons.splice(0, Math.ceil(sim.poisons.length / 2));
    }
    if (has('twin')) s.pendingSwap = true;
  }

  sim.step = () => {
    if (sim.over) return;
    for (const s of sim.snakes) s.moved = false;
    if (sim.hold > 0) {
      sim.hold -= 1;
      return;
    }
    const swapping = aliveSnakes().filter((s) => s.pendingSwap);
    if (swapping.length) {
      swapping.forEach(reverse);
      sim.hold = Math.ceil(rate * (online ? 0.25 : 0.5)); // a room full of snakes should not stall
      return;
    }
    sim.tick += 1;
    if (boxCooldown > 0) boxCooldown -= 1;
    const alive = aliveSnakes();
    for (const s of alive) {
      if (s.ai) s.dir = botDirection(s);
      else if (s.queue.length) s.dir = s.queue.shift();
    }
    let plans = alive.map((s) => probe(s, s.dir));
    resolve(plans);

    if (!peace) {
      const dead = plans.filter((p) => p.blocked);
      if (dead.length) {
        if (!online) {
          finishDead(dead);
          return;
        }
        eliminate(dead);
        if (sim.over) return;
        plans = plans.filter((p) => !p.blocked);
      }
    }

    let pushedBox = null;
    let popped = [];
    const moving = [];
    for (const p of plans) {
      const s = p.s;
      s.stopped = Boolean(p.blocked);
      if (p.blocked) {
        s.tail = null;
        continue;
      }
      if (p.box) {
        pushedBox = p.box;
        p.box.px = p.box.x;
        p.box.py = p.box.y;
        p.box.x = PX(p.boxTo);
        p.box.y = PY(p.boxTo);
        p.box.movedAt = sim.tick;
        emit('push', { x: p.box.x, y: p.box.y });
      }
      s.steps += 1;
      s.cells.unshift({ x: PX(p.k), y: PY(p.k), dx: s.dir.x, dy: s.dir.y, solid: !has('cheese') || s.steps % 2 === 0 });
      if (p.food) s.grow += 1;
      if (s.grow > 0) {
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
      const key = sim.keys.find((c) => c.x === head.x && c.y === head.y);
      if (key) {
        sim.keys.splice(sim.keys.indexOf(key), 1);
        const locked = sim.foods.find((f) => f.id === key.lock);
        if (locked) {
          locked.locked = false;
          emit('unlock', { x: locked.x, y: locked.y, color: PAIR_COLORS[key.color] });
        }
      }
      const poison = sim.poisons.findIndex((c) => c.x === head.x && c.y === head.y);
      if (poison >= 0) {
        // only reachable in peaceful play: the snake shrinks instead of dying
        sim.poisons.splice(poison, 1);
        for (let i = 0; i < 2 && s.cells.length > 3; i++) s.cells.pop();
        s.tail = null;
        s.score = Math.max(0, s.score - 1);
        emit('sick', { x: head.x, y: head.y, snake: s.index });
      }
      if (p.food) eat(p);
      if (pushedBox && p.box === pushedBox && sim.boxes.includes(pushedBox)) {
        const gi = sim.goals.findIndex((g) => g.x === pushedBox.x && g.y === pushedBox.y);
        if (gi >= 0) {
          sim.goals.splice(gi, 1);
          sim.boxes.splice(sim.boxes.indexOf(pushedBox), 1);
          boxCooldown = 4;
          s.score += 5;
          emit('deliver', { x: pushedBox.x, y: pushedBox.y, snake: s.index });
        }
      }
    }
    for (const c of popped) if (c.stone) petrify(c);
    if (pushedBox) validateBoxes(pushedBox);
    moveFoods();
    refill();
  };

  function refill() {
    refillFood();
    placePoisons();
    refillBoxes();
    if (sim.foods.length === 0) {
      // board almost full: sweep the extras away before declaring victory
      if (sim.poisons.length || sim.boxes.length) {
        sim.poisons = [];
        sim.boxes = [];
        sim.goals = [];
        refillFood();
      } else if (sim.goals.length) {
        sim.goals = [];
        refillFood();
      }
      if (sim.foods.length === 0) {
        sim.over = true;
        const [a, b] = sim.snakes;
        if (online) endRoom(aliveSnakes());
        else sim.result = players === 'solo' ? 'win' : a.score > b.score ? 'p1' : b.score > a.score ? 'p2' : 'draw';
        emit('win');
      }
    }
  }

  /** Queue a turn. Returns true if it was accepted. */
  sim.turn = (i, x, y) => {
    const s = sim.snakes[i];
    if (!s?.alive || sim.over || s.ai) return false;
    const ref = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
    if (x === ref.x && y === ref.y) return false;
    // never reverse into the own neck (allowed only while a peaceful snake is waiting)
    if (x === -ref.x && y === -ref.y && !(peace && s.stopped && !s.queue.length)) return false;
    if (s.queue.length >= 3) return false;
    s.queue.push({ x, y });
    return true;
  };

  /**
   * Before the first step any direction is fine: turning back flips the snake around, unless the
   * new head would start right in front of the border.
   */
  sim.orient = (i, x, y) => {
    const s = sim.snakes[i];
    if (!s || s.ai) return false;
    if (x === -s.dir.x && y === -s.dir.y) {
      const tail = s.cells[s.cells.length - 1];
      if (!wrap && (x < 0 ? tail.x : cols - 1 - tail.x) < 3) return false;
      reverse(s);
      sim.events = sim.events.filter((e) => e.type !== 'swap');
    }
    s.dir = { x, y };
    s.queue = [];
    return true;
  };

  function makeSnake(index, hx, hy, dx, ai) {
    const cells = [];
    for (let i = 0; i < 3; i++) cells.push({ x: hx - dx * i, y: hy, dx, dy: 0, solid: !has('cheese') || i % 2 === 0 });
    return { index, cells, dir: { x: dx, y: 0 }, queue: [], grow: 0, tail: null, alive: true, score: 0, steps: 0, ai, moved: false, stopped: false };
  }

  const startX = Math.max(2, Math.floor(cols / 4));
  if (online) {
    // one row each, alternating sides and facing inward, so nobody starts head to head
    const n = Math.min(players, rows);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(((i + 0.5) * rows) / n);
      sim.snakes.push(makeSnake(i, i % 2 ? cols - 1 - startX : startX, y, i % 2 ? -1 : 1, false));
    }
  } else if (players === 'solo') {
    // centred, so there is room to run whichever way the player sets off
    sim.snakes.push(makeSnake(0, Math.floor(cols / 2) + 1, Math.floor(rows / 2), 1, false));
  } else {
    sim.snakes.push(makeSnake(0, startX, Math.floor(rows * 0.3), 1, false));
    sim.snakes.push(makeSnake(1, cols - 1 - startX, Math.ceil(rows * 0.7) - 1, -1, players === 'bot'));
  }
  refill();
  sim.events = [];
  return sim;
}

/* ------------------------------------------------------------------ snapshots (online) */

const dirIndex = (x, y) => DIRS.findIndex((d) => d.x === x && d.y === y);

/** Everything a guest needs to draw the current state, as compact JSON. */
export function packSim(sim) {
  const K = (x, y) => y * sim.cols + x;
  const cell = (c) => K(c.x, c.y) * 16 + dirIndex(c.dx, c.dy) + (c.solid ? 4 : 0) + (c.stone ? 8 : 0);
  return {
    t: sim.tick,
    h: sim.hold,
    s: sim.snakes.map((s) => [
      s.cells.map(cell),
      s.tail ? cell(s.tail) : -1,
      dirIndex(s.dir.x, s.dir.y),
      (s.alive ? 1 : 0) + (s.moved ? 2 : 0) + (s.stopped ? 4 : 0),
      s.score,
    ]),
    f: sim.foods.map((f) => [f.id, f.x, f.y, f.pair, f.color, f.locked ? 1 : 0, f.px, f.py, f.movedAt === sim.tick ? 1 : 0]),
    k: sim.keys.map((k) => [k.id, k.x, k.y, k.color]),
    p: sim.poisons.map((p) => [p.id, p.x, p.y]),
    b: sim.boxes.map((b) => [b.x, b.y, b.px, b.py, b.movedAt === sim.tick ? 1 : 0]),
    g: sim.goals.map((g) => [g.x, g.y]),
    w: [...sim.walls],
    n: [...sim.stones],
    o: sim.over ? 1 : 0,
    v: sim.winner,
  };
}

/** Rebuilds a drawable view of the host's state. */
export function unpackSim(data, cfg) {
  const { cols, rows } = cfg;
  const cell = (v) => {
    const k = Math.floor(v / 16);
    const d = DIRS[v & 3];
    return { x: k % cols, y: Math.floor(k / cols), dx: d.x, dy: d.y, solid: Boolean(v & 4), stone: Boolean(v & 8) };
  };
  const flags = new Set(cfg.flags);
  return {
    cols,
    rows,
    flags,
    wrap: flags.has('wrap'),
    peace: false,
    tick: data.t,
    hold: data.h,
    snakes: data.s.map(([cells, tail, dir, bits, score], index) => ({
      index,
      cells: cells.map(cell),
      tail: tail < 0 ? null : cell(tail),
      dir: { ...DIRS[dir] },
      queue: [],
      alive: Boolean(bits & 1),
      moved: Boolean(bits & 2),
      stopped: Boolean(bits & 4),
      score,
    })),
    foods: data.f.map(([id, x, y, pair, color, locked, px, py, moved]) => ({ id, x, y, pair, color, locked: Boolean(locked), px, py, movedAt: moved ? data.t : -1 })),
    keys: data.k.map(([id, x, y, color]) => ({ id, x, y, color })),
    poisons: data.p.map(([id, x, y]) => ({ id, x, y })),
    boxes: data.b.map(([x, y, px, py, moved]) => ({ x, y, px, py, movedAt: moved ? data.t : -1 })),
    goals: data.g.map(([x, y]) => ({ x, y })),
    walls: new Set(data.w),
    stones: new Set(data.n),
    over: Boolean(data.o),
    winner: data.v,
    events: [],
  };
}

/* ------------------------------------------------------------------ settings */

const DEFAULTS = { mode: 'classic', mix: ['walls', 'wrap'], size: 'm', speed: 'normal', foods: 1, color: 'jade', fruit: 'berry', players: 'solo', dpad: false };

function readJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v && typeof v === 'object' ? v : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: settings simply do not persist */
  }
}

export function cleanSettings(raw) {
  const s = { ...DEFAULTS, ...(raw || {}) };
  const valid = (list, v, d) => (list.some((e) => e.id === v) ? v : d);
  s.mode = valid(MODES, s.mode, DEFAULTS.mode);
  s.size = valid(SIZES, s.size, DEFAULTS.size);
  s.speed = valid(SPEEDS, s.speed, DEFAULTS.speed);
  s.foods = valid(FOOD_COUNTS, s.foods, DEFAULTS.foods);
  s.color = valid(COLORS, s.color, DEFAULTS.color);
  s.fruit = valid(FRUITS, s.fruit, DEFAULTS.fruit);
  if (!['solo', 'bot', 'duo'].includes(s.players)) s.players = 'solo';
  const mix = [];
  for (const id of Array.isArray(s.mix) ? s.mix : []) {
    if (!MODES.some((m) => m.id === id) || id === 'mix' || id === 'classic' || mix.includes(id)) continue;
    if (!mix.some((o) => modesConflict(o, id))) mix.push(id);
  }
  s.mix = mix;
  s.dpad = Boolean(s.dpad);
  return s;
}

/** Active rule flags for the chosen settings. Friedlich has no winner, so it is solo only. */
export function flagsFor(s) {
  if (s.mode === 'mix') return s.mix.slice();
  return s.mode === 'classic' ? [] : [s.mode];
}

const playersFor = (s) => (flagsFor(s).includes('peace') ? 'solo' : s.players);

function bestKey(s) {
  const flags = flagsFor(s).slice().sort();
  const players = playersFor(s);
  return `${flags.join('+') || 'classic'}|${s.size}|${s.speed}${players === 'bot' ? '|bot' : ''}`;
}

function modeLabel(s) {
  if (s.mode !== 'mix') return MODES.find((m) => m.id === s.mode).name;
  const names = s.mix.map((id) => MODES.find((m) => m.id === id).name);
  return names.length ? names.join(' + ') : 'Klassisch';
}

/* ------------------------------------------------------------------ drawing of icons, fruit, items */

function drawFruit(ctx, type, x, y, r) {
  const color = (FRUITS.find((f) => f.id === type) || FRUITS[0]).color;
  if (type === 'berry') {
    draw3DSphere(ctx, x - r * 0.42, y + r * 0.22, r * 0.58, '#c72f58', 1.5);
    draw3DSphere(ctx, x + r * 0.44, y + r * 0.26, r * 0.55, '#d93a62', 1.5);
    draw3DSphere(ctx, x, y - r * 0.3, r * 0.62, color, 1.5);
    ctx.strokeStyle = '#5cc98a';
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.78);
    ctx.quadraticCurveTo(x + r * 0.2, y - r * 1.15, x + r * 0.6, y - r);
    ctx.stroke();
  } else if (type === 'citrus') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe2a8';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8ad3c';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a + 0.45) * r * 0.14, y + Math.sin(a + 0.45) * r * 0.14);
      ctx.arc(x, y, r * 0.66, a + 0.1, a + 0.8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'gem') {
    const pts = [[0, -1.05], [0.9, -0.3], [0.55, 0.85], [-0.55, 0.85], [-0.9, -0.3]];
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + px * r, y + py * r));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.05);
    ctx.lineTo(x - r * 0.9, y - r * 0.3);
    ctx.lineTo(x, y - r * 0.05);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,30,60,0.28)';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.05);
    ctx.lineTo(x + r * 0.9, y - r * 0.3);
    ctx.lineTo(x + r * 0.55, y + r * 0.85);
    ctx.fill();
  } else if (type === 'star') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#b8901c';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r * 0.52 : r * 1.08;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(x - r * 0.15, y - r * 0.2, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'donut') {
    ctx.strokeStyle = '#d9a766';
    ctx.lineWidth = r * 0.66;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.46;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.06, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ['#fff', '#56c2f0', '#f4d03f', '#fff', '#6ddc8b'].forEach((c, i) => {
      const a = i * 1.27 + 0.4;
      ctx.fillStyle = c;
      ctx.fillRect(x + Math.cos(a) * r * 0.62 - 1, y - r * 0.06 + Math.sin(a) * r * 0.62 - 1, Math.max(2, r * 0.17), Math.max(1.5, r * 0.11));
    });
  } else {
    ctx.fillStyle = '#ecdcc0';
    ctx.beginPath();
    ctx.roundRect(x - r * 0.33, y - r * 0.1, r * 0.66, r * 1.05, r * 0.25);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.02, r * 0.95, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbeee0';
    for (const [px, py, q] of [[-0.45, -0.32, 0.17], [0.12, -0.58, 0.2], [0.52, -0.25, 0.13]]) {
      ctx.beginPath();
      ctx.arc(x + px * r, y + py * r, q * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPoison(ctx, x, y, r, time) {
  ctx.fillStyle = '#7b3fc4';
  ctx.strokeStyle = '#c9a2ff';
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + Math.sin(time * 1.4) * 0.15;
    const q = i % 2 ? r * 0.7 : r * 1.12;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#d9ff6a';
  ctx.lineWidth = Math.max(1.4, r * 0.2);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.32, y - r * 0.32);
  ctx.lineTo(x + r * 0.32, y + r * 0.32);
  ctx.moveTo(x + r * 0.32, y - r * 0.32);
  ctx.lineTo(x - r * 0.32, y + r * 0.32);
  ctx.stroke();
}

function drawKey(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.8, r * 0.28);
  ctx.beginPath();
  ctx.arc(x - r * 0.45, y - r * 0.2, r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, y + r * 0.05);
  ctx.lineTo(x + r * 0.85, y + r * 0.65);
  ctx.moveTo(x + r * 0.45, y + r * 0.4);
  ctx.lineTo(x + r * 0.2, y + r * 0.8);
  ctx.moveTo(x + r * 0.78, y + r * 0.6);
  ctx.lineTo(x + r * 0.55, y + r * 0.95);
  ctx.stroke();
}

function drawCage(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, s * 0.055);
  ctx.beginPath();
  ctx.roundRect(x - s / 2 + 1.5, y - s / 2 + 1.5, s - 3, s - 3, s * 0.14);
  for (const f of [-0.17, 0.17]) {
    ctx.moveTo(x + f * s, y - s / 2 + 2);
    ctx.lineTo(x + f * s, y + s / 2 - 2);
  }
  ctx.stroke();
  // padlock in the corner, so the fruit behind the bars stays visible
  const lx = x + s * 0.24;
  const ly = y + s * 0.24;
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  ctx.beginPath();
  ctx.arc(lx, ly - s * 0.08, s * 0.09, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(lx - s * 0.15, ly - s * 0.08, s * 0.3, s * 0.24, s * 0.05);
  ctx.fill();
  ctx.fillStyle = '#10161b';
  ctx.fillRect(lx - s * 0.025, ly - s * 0.01, Math.max(1, s * 0.05), s * 0.1);
}

function drawCrate(ctx, x, y, s) {
  drawBevelBlock(ctx, x - s * 0.43, y - s * 0.46, s * 0.86, s * 0.86, '#a9743f', s * 0.12, Math.max(2, s * 0.08));
  ctx.strokeStyle = '#6e4722';
  ctx.lineWidth = Math.max(1.4, s * 0.08);
  ctx.beginPath();
  ctx.rect(x - s * 0.27, y - s * 0.3, s * 0.54, s * 0.54);
  ctx.moveTo(x - s * 0.27, y + s * 0.24);
  ctx.lineTo(x + s * 0.27, y - s * 0.3);
  ctx.stroke();
}

function drawGoal(ctx, x, y, s, time) {
  ctx.strokeStyle = '#f4c15d';
  ctx.lineWidth = Math.max(1.5, s * 0.08);
  ctx.setLineDash([s * 0.18, s * 0.12]);
  ctx.lineDashOffset = -time * 8;
  ctx.strokeRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(244,193,93,0.35)';
  ctx.beginPath();
  ctx.arc(x, y, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function drawModeIcon(ctx, id, s) {
  const c = s / 2;
  const u = s / 32;
  const line = (pts, color, w = 4) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * u;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * u, y * u));
    ctx.stroke();
  };
  const dot = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x * u, y * u, r * u, 0, Math.PI * 2);
    ctx.fill();
  };
  const G = '#35c694';
  const R = '#e8456b';
  if (id === 'classic') {
    line([[5, 23], [14, 23], [14, 11], [22, 11]], G, 5);
    dot(27, 23, 3.5, R);
  } else if (id === 'walls') {
    for (const [x, y] of [[5, 6], [19, 6], [12, 18]]) drawBevelBlock(ctx, x * u, y * u, 9 * u, 9 * u, '#64748b', 2 * u, 2 * u);
  } else if (id === 'portal') {
    for (const [x, y, col] of [[9, 22, '#56c2f0'], [23, 10, '#56c2f0']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.arc(x * u, y * u, 6 * u, 0, Math.PI * 2);
      ctx.stroke();
      dot(x, y, 2, R);
    }
    line([[12, 17], [20, 15]], '#94a3b8', 1.5);
  } else if (id === 'wrap') {
    line([[2, 16], [9, 16]], G, 5);
    line([[20, 16], [30, 16]], G, 5);
    line([[14, 6], [6, 6], [6, 10]], '#94a3b8', 2);
    line([[18, 26], [26, 26], [26, 22]], '#94a3b8', 2);
  } else if (id === 'cheese') {
    drawBevelBlock(ctx, 2 * u, 12 * u, 8 * u, 8 * u, G, 2 * u, 0);
    drawBevelBlock(ctx, 22 * u, 12 * u, 8 * u, 8 * u, G, 2 * u, 0);
    line([[10, 16], [22, 16]], G, 2);
    line([[16, 4], [16, 28]], '#f4c15d', 3);
  } else if (id === 'twin') {
    line([[8, 16], [24, 16]], G, 5);
    dot(8, 16, 5, G);
    dot(24, 16, 5, G);
    dot(8, 15, 1.6, '#0b0c0e');
    dot(24, 15, 1.6, '#0b0c0e');
    line([[10, 7], [22, 7], [19, 4]], '#94a3b8', 2);
    line([[22, 25], [10, 25], [13, 28]], '#94a3b8', 2);
  } else if (id === 'fly') {
    dot(18, 17, 7, R);
    line([[11, 13], [3, 9]], '#dfe4ee', 3);
    line([[11, 18], [3, 18]], '#dfe4ee', 3);
    line([[25, 11], [29, 6]], '#dfe4ee', 3);
  } else if (id === 'keys') {
    drawKey(ctx, c, c, 11 * u, '#f4c15d');
  } else if (id === 'boxes') {
    drawCrate(ctx, c, c, 26 * u);
  } else if (id === 'poison') {
    drawPoison(ctx, c, c, 11 * u, 0);
  } else if (id === 'statues') {
    for (const [x, y] of [[4, 18], [12, 18]]) drawBevelBlock(ctx, x * u, y * u, 8 * u, 8 * u, '#8b919e', 2 * u, 1);
    line([[24, 22], [24, 8]], G, 6);
  } else if (id === 'light') {
    const g = ctx.createRadialGradient(c, c, 2 * u, c, c, 14 * u);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(1, 'rgba(255,243,196,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    dot(16, 16, 4, G);
  } else if (id === 'peace') {
    ctx.strokeStyle = '#8ecbf0';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(c, c, 12 * u, 0, Math.PI * 2);
    ctx.stroke();
    line([[10, 19], [14, 13], [18, 19], [22, 13]], G, 3);
  } else {
    drawBevelBlock(ctx, 4 * u, 4 * u, 11 * u, 11 * u, '#56c2f0', 3 * u, 1);
    drawBevelBlock(ctx, 17 * u, 4 * u, 11 * u, 11 * u, '#f2a93b', 3 * u, 1);
    drawBevelBlock(ctx, 4 * u, 17 * u, 11 * u, 11 * u, '#e8456b', 3 * u, 1);
    drawBevelBlock(ctx, 17 * u, 17 * u, 11 * u, 11 * u, G, 3 * u, 1);
  }
}

/* ------------------------------------------------------------------ styles */

const CSS = `
.sl-root{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;outline:none}
.sl-layer{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;font-family:var(--font,system-ui);color:#eef0f5;text-align:left}
.sl-layer[hidden]{display:none}
.sl-menu{background:#0b0c0e;border-radius:12px}
.sl-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:12px 14px}
.sl-inner{max-width:920px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
.sl-h{margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#8b91a0;display:flex;justify-content:space-between;gap:8px}
.sl-h span:last-child{letter-spacing:0;text-transform:none;font-weight:400;text-align:right}
.sl-modes{display:grid;grid-template-columns:repeat(auto-fill,minmax(164px,1fr));gap:6px}
.sl-root button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.sl-opt{background:#17191e;border:1px solid rgba(238,240,245,.09);border-radius:8px;min-height:40px}
@media (hover:hover){.sl-opt:not(:disabled):hover{background:#20232a}}
.sl-root button:focus-visible{outline:2px solid #56c2f0;outline-offset:1px}
.sl-opt[aria-pressed="true"]{border-color:#56c2f0;background:#162530;box-shadow:inset 0 0 0 1px #56c2f0}
.sl-opt:disabled{opacity:.38;cursor:default}
.sl-mode{display:flex;align-items:center;gap:8px;padding:7px 8px;text-align:left;min-height:56px}
.sl-root canvas.sl-ico{flex:none;width:30px;height:30px;border:0;border-radius:0;background:none;box-shadow:none;max-width:none;max-height:none}
.sl-mode b{display:block;font-size:13px;line-height:16px;font-weight:600}
.sl-mode small{display:block;font-size:11px;line-height:14px;color:#a1a6b3}
.sl-rows{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
.sl-seg{display:flex;flex-wrap:wrap;gap:6px}
.sl-seg .sl-opt{flex:1 1 auto;padding:0 8px;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px}
.sl-seg .sl-sw{flex:0 0 40px;width:40px;height:40px;padding:0}
.sl-swatch{width:22px;height:22px;border-radius:50%;box-shadow:inset 0 -3px 5px rgba(0,0,0,.35)}
.sl-foot{flex:none;border-top:1px solid rgba(238,240,245,.09);padding:8px 14px;background:#111215;border-radius:0 0 8px 8px}
.sl-foot div{max-width:920px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px}
.sl-summary{font-size:12px;line-height:16px;color:#a1a6b3;min-width:0}
.sl-summary b{display:block;color:#eef0f5;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sl-go{flex:none;min-height:44px;min-width:132px;padding:0 20px;border-radius:8px;border:1px solid #56c2f0;background:#56c2f0;font-weight:600;font-size:14px}
.sl-root button.sl-go{color:#07131a}
.sl-end{align-items:center;justify-content:center;background:rgba(9,10,13,.66)}
.sl-card{width:min(340px,calc(100% - 28px));background:#17191e;border:1px solid rgba(238,240,245,.15);border-radius:14px;padding:18px;text-align:center;box-shadow:0 16px 40px -12px rgba(0,0,0,.85)}
.sl-card h2{margin:0 0 4px;font-size:22px;font-weight:600}
.sl-card p{margin:0;font-size:13px;line-height:19px;color:#a1a6b3}
.sl-card .sl-big{font-family:var(--mono,monospace);font-size:30px;line-height:40px;color:#eef0f5;margin:8px 0 2px}
.sl-btns{display:flex;gap:8px;margin-top:14px}
.sl-btns button{flex:1;min-height:44px}
.sl-ranks{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;text-align:left;font-size:13px}
.sl-ranks li{display:flex;align-items:center;gap:8px;padding:4px 8px;border-radius:6px;background:#111215}
.sl-ranks li.is-me{box-shadow:inset 0 0 0 1px #56c2f0}
.sl-ranks i{width:10px;height:10px;border-radius:50%;flex:none}
.sl-ranks span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sl-ranks small{color:#8b91a0;font-size:11px;width:48px;text-align:right}
.sl-end{overflow:auto;touch-action:pan-y}
@container (max-width:430px){.sl-modes{grid-template-columns:1fr 1fr}.sl-scroll{padding:10px 8px}.sl-mode{gap:6px;padding:6px}.sl-mode b{font-size:12px}.sl-rows{grid-template-columns:1fr}.sl-foot{padding:8px}}
`;

/* ------------------------------------------------------------------ mount */

export function mountSnakeLab(container, { onScore, getBest, sound, net }) {
  const isHost = !net || net.isHost;
  const root = document.createElement('div');
  root.className = 'sl-root';
  root.tabIndex = -1;
  const style = document.createElement('style');
  style.textContent = CSS;
  root.appendChild(style);
  container.appendChild(root);

  const view = createHiDPICanvas(root, Math.max(200, root.clientWidth - 2), Math.max(200, root.clientHeight - 2));
  const canvas = view.canvas;
  const ctx = view.ctx;
  const shade = document.createElement('canvas');

  const menu = document.createElement('div');
  menu.className = 'sl-layer sl-menu';
  const end = document.createElement('div');
  end.className = 'sl-layer sl-end';
  end.hidden = true;
  root.append(menu, end);

  let settings = cleanSettings(readJson(SETTINGS_KEY, DEFAULTS));
  if (isTouch() && settings.players === 'duo') settings.players = 'solo';
  if (net) {
    // Friedlich has no loser, so a room could never finish a round
    settings.players = 'solo';
    settings.mix = settings.mix.filter((id) => id !== 'peace');
    if (settings.mode === 'peace') settings.mode = 'classic';
  }
  let bests = readJson(BEST_KEY, {});

  let screen = net && !net.isHost ? 'wait' : 'menu'; // menu | wait | ready | count | play | over
  let sim = null;
  let cfg = null;
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime = 0;
  let time = 0;
  let acc = 0;
  let grace = 0;
  let interval = 1 / 7.5;
  let ready = [false, false];
  let roundBest = 0;
  let overAt = 0;
  let endShown = false;
  let flash = 0;
  let shake = 0;
  let particles = [];
  let popups = [];
  let risers = new Map(); // wall/stone keys -> age, for the appear animation
  let timers = [];
  let lay = { W: view.width, H: view.height, cell: 20, ox: 0, oy: 0, hud: 44, pad: [], menuBtn: null };
  let swipe = null;

  const later = (delay, fn) => timers.push({ t: delay, fn });
  const tone = (...a) => sound?.tone?.(...a);
  const noise = (...a) => sound?.noise?.(...a);

  const cues = {
    start: () => tone(420, 0.05, 'sine', 0.05, 630),
    eat: (n) => {
      const f = 480 * Math.pow(2, (n % 8) / 12);
      tone(f, 0.05, 'triangle', 0.075, f * 1.5);
      later(0.05, () => tone(f * 2, 0.05, 'sine', 0.035));
    },
    portal: () => tone(260, 0.18, 'sine', 0.07, 1300),
    swap: () => {
      tone(700, 0.08, 'square', 0.028, 330);
      later(0.09, () => tone(330, 0.1, 'square', 0.028, 700));
    },
    unlock: () => {
      noise(0.03, 0.05, 3200);
      tone(880, 0.08, 'triangle', 0.06, 1320);
    },
    push: () => noise(0.05, 0.05, 450),
    deliver: () => [392, 523, 659].forEach((f, i) => later(i * 0.07, () => tone(f, 0.1, 'triangle', 0.08))),
    crumble: () => noise(0.2, 0.07, 600),
    wall: () => tone(130, 0.08, 'triangle', 0.07, 85),
    stone: () => noise(0.07, 0.035, 800),
    sick: () => tone(300, 0.2, 'sawtooth', 0.05, 110),
    crash: () => {
      noise(0.22, 0.09, 320);
      tone(196, 0.28, 'sawtooth', 0.07, 55);
    },
    win: () => [523, 659, 784, 1047].forEach((f, i) => later(i * 0.1, () => tone(f, 0.16, 'triangle', 0.08))),
  };

  /* ---------------- layout ---------------- */

  function relayout() {
    const W = Math.max(200, root.clientWidth - 2);
    const H = Math.max(200, root.clientHeight - 2);
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.aspectRatio = `${W} / ${H}`;
    canvas.style.setProperty('--ratio', String(W / H));
    canvas.dataset.logicalW = String(W);
    canvas.dataset.logicalH = String(H);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lay.W = W;
    lay.H = H;
    lay.dpr = dpr;
    if (!sim) return;

    const hud = 44;
    const portrait = H > W * 1.05;
    const usePad = settings.dpad;
    let areaW = W - 8;
    let areaH = H - hud - 6;
    const btn = Math.max(46, Math.min(58, Math.floor(Math.min(W, H) / 7)));
    if (usePad) {
      if (portrait) areaH -= btn * 3 + 14;
      else areaW -= btn * 3 + 18;
    }
    const cell = Math.max(4, Math.min(areaW / sim.cols, areaH / sim.rows));
    lay.cell = cell;
    lay.hud = hud;
    lay.ox = 4 + (areaW - cell * sim.cols) / 2;
    lay.oy = hud + 2 + (areaH - cell * sim.rows) / 2;
    lay.pad = [];
    if (usePad) {
      const cx = portrait ? W / 2 : W - (btn * 3) / 2 - 8;
      const cy = portrait ? H - (btn * 3) / 2 - 6 : H - (btn * 3) / 2 - 12;
      for (const d of DIRS) {
        lay.pad.push({ x: cx + d.x * btn - btn / 2 + 2, y: cy + d.y * btn - btn / 2 + 2, w: btn - 4, h: btn - 4, d });
      }
    }
    lay.menuBtn = isHost ? { x: W - 74, y: 2, w: 70, h: 40 } : { x: -99, y: -99, w: 0, h: 0 };
    const dw = Math.round(cell * sim.cols * dpr);
    const dh = Math.round(cell * sim.rows * dpr);
    if (shade.width !== dw || shade.height !== dh) {
      shade.width = Math.max(1, dw);
      shade.height = Math.max(1, dh);
    }
  }

  /* ---------------- round flow ---------------- */

  function newRound() {
    if (net) {
      hostRound();
      return;
    }
    const size = SIZES.find((s) => s.id === settings.size);
    const portrait = isPortrait(container);
    const [cols, rows] = portrait ? size.port : size.land;
    const rate = SPEEDS.find((s) => s.id === settings.speed).rate;
    cfg = { cols, rows, flags: flagsFor(settings), foods: settings.foods, rate, players: playersFor(settings), key: bestKey(settings), label: modeLabel(settings) };
    sim = createSim(cfg);
    interval = 1 / rate;
    acc = 0;
    grace = 0;
    ready = [false, cfg.players !== 'duo'];
    roundBest = Number(bests[cfg.key]) || 0;
    particles = [];
    popups = [];
    risers = new Map();
    timers = [];
    flash = 0;
    shake = 0;
    endShown = false;
    swipe = null;
    screen = 'ready';
    menu.hidden = true;
    end.hidden = true;
    canvas.style.visibility = '';
    relayout();
    onScore(0);
    root.focus({ preventScroll: true });
  }

  function showMenu() {
    if (net) {
      if (!isHost) return;
      round += 1;
      roster = [];
    }
    screen = 'menu';
    sim = null;
    timers = [];
    end.hidden = true;
    menu.hidden = false;
    canvas.style.visibility = 'hidden';
    syncMenu();
    onScore(0);
    ui.go.focus({ preventScroll: true });
    if (net) net.send('sl-full', fullState());
  }

  function direction(player, x, y) {
    if (paused || !sim) return;
    if (net) {
      netDirection(x, y);
      return;
    }
    if (screen === 'ready') {
      if (cfg.players === 'duo') {
        if (!sim.orient(player, x, y)) return;
        ready[player] = true;
        if (!(ready[0] && ready[1])) {
          cues.start();
          return;
        }
      } else {
        if (player !== 0 || !sim.orient(0, x, y)) return;
      }
      screen = 'play';
      acc = interval * 0.6;
      flash = 1.4; // in the dark mode the light goes out gradually
      cues.start();
    } else if (screen === 'play') {
      if (sim.turn(player, x, y)) grace = 0;
    }
  }

  function recordScore() {
    if (net) {
      if (me >= 0 && sim.snakes[me]) onScore(sim.snakes[me].score);
      return;
    }
    const score = sim.snakes[0].score;
    onScore(score);
    if (cfg.players !== 'duo' && score > (Number(bests[cfg.key]) || 0)) {
      bests[cfg.key] = score;
      writeJson(BEST_KEY, bests);
    }
  }

  const centre = (x, y) => [lay.ox + (x + 0.5) * lay.cell, lay.oy + (y + 0.5) * lay.cell];

  function burst(x, y, color, count) {
    const [cx, cy] = centre(x, y);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const v = (1.5 + Math.random() * 3.5) * lay.cell;
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: lay.cell * (0.07 + Math.random() * 0.09), color, life: 0.5 });
    }
  }

  function popup(x, y, text, color) {
    const [cx, cy] = centre(x, y);
    popups.push({ x: cx, y: cy, text, color, life: 0.9 });
  }

  function handleEvents() {
    for (const e of sim.events) {
      const fruit = FRUITS.find((f) => f.id === settings.fruit).color;
      if (e.type === 'eat') {
        burst(e.x, e.y, fruit, 12);
        popup(e.x, e.y, '+1', net ? NET_COLORS[e.snake] : '#eef0f5');
        if (!net || e.snake === me) {
          cues.eat(sim.snakes[e.snake].score);
          flash = 1.1;
        }
        recordScore();
      } else if (e.type === 'portal') {
        burst(e.x, e.y, e.color, 14);
        cues.portal();
      } else if (e.type === 'swap') {
        burst(e.x, e.y, '#eef0f5', 10);
        popup(e.x, e.y, 'Tausch!', '#eef0f5');
        cues.swap();
      } else if (e.type === 'unlock') {
        burst(e.x, e.y, e.color, 14);
        cues.unlock();
      } else if (e.type === 'push') {
        cues.push();
      } else if (e.type === 'deliver') {
        burst(e.x, e.y, '#f4c15d', 20);
        popup(e.x, e.y, '+5', '#f4c15d');
        cues.deliver();
        recordScore();
      } else if (e.type === 'crumble') {
        burst(e.x, e.y, '#a9743f', 14);
        popup(e.x, e.y, 'Verklemmt', '#f4c15d');
        cues.crumble();
      } else if (e.type === 'wall') {
        risers.set(e.y * sim.cols + e.x, 0);
        cues.wall();
      } else if (e.type === 'stone') {
        risers.set(e.y * sim.cols + e.x, 0);
        cues.stone();
      } else if (e.type === 'sick') {
        burst(e.x, e.y, '#a983f2', 12);
        popup(e.x, e.y, '−1', '#c9a2ff');
        cues.sick();
        recordScore();
      } else if (e.type === 'crash') {
        burst(e.x, e.y, '#f87171', 18);
        shake = 8;
        cues.crash();
      } else if (e.type === 'win') {
        cues.win();
      }
    }
    sim.events.length = 0;
  }

  function finishRound() {
    screen = 'over';
    overAt = 0;
    endShown = false;
  }

  function showEnd() {
    endShown = true;
    if (net) {
      showNetEnd();
      return;
    }
    const [a, b] = sim.snakes;
    const won = sim.result === 'win';
    const duo = cfg.players === 'duo';
    const bot = cfg.players === 'bot';
    let title = won ? 'Gewonnen!' : 'Runde vorbei';
    if (duo || bot) {
      const names = duo ? ['Spieler 1 gewinnt', 'Spieler 2 gewinnt'] : ['Du gewinnst', 'Der Bot gewinnt'];
      title = sim.result === 'p1' ? names[0] : sim.result === 'p2' ? names[1] : 'Unentschieden';
    }
    const reasons = { border: 'Rand getroffen', wall: 'Hindernis getroffen', self: 'In den eigenen Körper', other: 'In die andere Schlange', head: 'Frontalzusammenstoß', poison: 'Vergiftet', cage: 'Gegen den Käfig', box: 'Kiste ließ sich nicht schieben' };
    const dead = sim.snakes.find((s) => !s.alive);
    const why = won ? 'Das Feld ist voll.' : dead ? reasons[dead.crash.reason] : 'Das Feld ist voll.';
    const isNew = !duo && a.score > roundBest;
    const big = duo || bot ? `${a.score} : ${b.score}` : String(a.score);
    const bestLine = duo ? '' : `<p>${isNew ? 'Neuer Rekord!' : `Rekord ${Number(bests[cfg.key]) || 0}`}</p>`;
    end.innerHTML = `<div class="sl-card" role="alertdialog" aria-label="${title}"><h2>${title}</h2><p>${why}</p><p class="sl-big">${big}</p>${bestLine}<div class="sl-btns"><button type="button" class="sl-go" data-act="again">Nochmal</button><button type="button" class="sl-opt" data-act="menu">Einstellungen</button></div></div>`;
    end.hidden = false;
    end.querySelector('[data-act="again"]').focus({ preventScroll: true });
  }

  /* ---------------- update ---------------- */

  function update(dt) {
    time += dt;
    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) timers.splice(i, 1)[0].fn();
    }
    flash = Math.max(0, flash - dt);
    shake = Math.max(0, shake - dt * 30);
    for (const [k, v] of risers) {
      if (v > 0.4) risers.delete(k);
      else risers.set(k, v + dt);
    }
    particles = particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-5 * dt);
      p.vy *= Math.exp(-5 * dt);
      p.life -= dt;
      return p.life > 0;
    });
    popups = popups.filter((p) => {
      p.y -= 26 * dt;
      p.life -= dt;
      return p.life > 0;
    });

    if (screen === 'over') {
      overAt += dt;
      if (!endShown && overAt > 0.7) showEnd();
      return;
    }
    if (screen === 'count' && !isHost) count = Math.max(0.01, count - dt);
    if (screen !== 'play' || net) return; // online the host ticker and the snapshots move the game

    acc += dt;
    let guard = 5;
    while (acc >= interval && guard-- > 0) {
      // late-turn grace: hold a fatal step for a moment so a last-instant input still counts
      if (cfg.players === 'solo' && !sim.snakes[0].queue.length && sim.wouldCrash(0) && grace < Math.min(0.07, interval * 0.45)) {
        grace += dt;
        acc = interval;
        return;
      }
      grace = 0;
      acc -= interval;
      sim.step();
      handleEvents();
      if (sim.over) {
        acc = 0;
        finishRound();
        break;
      }
    }
  }

  /* ---------------- rendering ---------------- */

  function snakeColor(s, i) {
    if (net) return (Math.floor(i / 2) % 2 ? NET_DARK : NET_COLORS)[s.index];
    if (s.index === 1) {
      const alt = settings.color === 'coral' || settings.color === 'amber' ? COLORS[1] : COLORS[3];
      return Math.floor(i / 2) % 2 ? alt.b : alt.a;
    }
    const c = COLORS.find((e) => e.id === settings.color);
    if (c.id === 'rainbow') return `hsl(${(i * 17 + 140) % 360} 72% ${i % 2 ? 56 : 62}%)`;
    return Math.floor(i / 2) % 2 ? c.b : c.a;
  }

  /**
   * Straight pieces of the path between two neighbouring cells for progress t0..t1. Wrap and
   * portal links are not adjacent: they leave half a cell at the source and enter half a cell
   * before the destination.
   */
  function linkPieces(a, b, dx, dy, t0, t1, out) {
    if (a.x + dx === b.x && a.y + dy === b.y) {
      out.push([a.x + dx * t0, a.y + dy * t0, a.x + dx * t1, a.y + dy * t1]);
      return;
    }
    if (t0 < 0.5) {
      const hi = Math.min(t1, 0.5);
      out.push([a.x + dx * t0, a.y + dy * t0, a.x + dx * hi, a.y + dy * hi]);
    }
    if (t1 > 0.5) {
      const lo = Math.max(t0, 0.5);
      out.push([b.x - dx * (1 - lo), b.y - dy * (1 - lo), b.x - dx * (1 - t1), b.y - dy * (1 - t1)]);
    }
  }

  function drawSnake(s, t) {
    if (!s.cells.length) return null; // eliminated online
    const C = lay.cell;
    const cells = s.cells;
    const n = cells.length;
    const moving = s.moved ? t : 1;
    const X = (v) => lay.ox + (v + 0.5) * C;
    const Y = (v) => lay.oy + (v + 0.5) * C;

    // half links, each owned by one cell so holes and colours stay with their cell
    const parts = [];
    const push = (owner, a, b, t0, t1) => {
      if (t1 - t0 < 0.001) return;
      const list = [];
      linkPieces(a, b, b.dx, b.dy, t0, t1, list);
      for (const p of list) parts.push({ owner, p });
    };
    const tail = cells[n - 1];
    if (s.tail) {
      if (moving < 0.5) push(n - 1, s.tail, tail, moving, 0.5);
      push(n - 1, s.tail, tail, Math.max(moving, 0.5), 1);
    }
    for (let i = n - 2; i >= 0; i--) {
      const a = cells[i + 1];
      const b = cells[i];
      const upto = i === 0 ? moving : 1;
      push(i + 1, a, b, 0, Math.min(upto, 0.5));
      if (upto > 0.5) push(i, a, b, 0.5, upto);
    }

    let head;
    if (n > 1) {
      const list = [];
      linkPieces(cells[1], cells[0], cells[0].dx, cells[0].dy, 0, Math.max(0.0001, moving), list);
      const last = list[list.length - 1];
      head = { x: last[2], y: last[3] };
    } else head = { x: cells[0].x, y: cells[0].y };
    if (s.crash) {
      const bump = Math.sin(Math.min(1, overAt / 0.35) * Math.PI) * 0.22;
      head = { x: cells[0].x + s.crash.x * bump, y: cells[0].y + s.crash.y * bump };
    }

    const cheese = sim.flags.has('cheese');
    const width = (i) => C * (0.74 - 0.24 * (i / Math.max(8, n)));
    const stroke = (p, w, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(X(p[0]), Y(p[1]));
      ctx.lineTo(X(p[2]), Y(p[3]));
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    ctx.globalAlpha = s.stopped ? 0.85 : 1;
    for (const q of parts) {
      const solid = !cheese || cells[q.owner].solid || q.owner === 0;
      stroke(q.p, (solid ? width(q.owner) : C * 0.16) + Math.max(2, C * 0.1), '#05070a');
    }
    for (const q of parts) {
      const solid = !cheese || cells[q.owner].solid || q.owner === 0;
      const color = cells[q.owner].stone ? (q.owner % 2 ? '#8b919e' : '#a3a9b5') : snakeColor(s, q.owner);
      stroke(q.p, solid ? width(q.owner) : C * 0.16, color);
    }
    // one single path for the sheen, so overlapping ends do not add up to bright dots
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = C * 0.14;
    ctx.beginPath();
    for (const q of parts) {
      if (cheese && !cells[q.owner].solid && q.owner !== 0) continue;
      ctx.moveTo(X(q.p[0]) - C * 0.06, Y(q.p[1]) - C * 0.08);
      ctx.lineTo(X(q.p[2]) - C * 0.06, Y(q.p[3]) - C * 0.08);
    }
    ctx.stroke();
    if (cheese) {
      for (let i = 1; i < n; i++) {
        if (cells[i].solid) continue;
        ctx.strokeStyle = snakeColor(s, i);
        ctx.lineWidth = Math.max(1, C * 0.07);
        ctx.setLineDash([C * 0.14, C * 0.12]);
        ctx.beginPath();
        ctx.arc(X(cells[i].x), Y(cells[i].y), C * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;

    // mark the two mouths of a portal jump so the split body reads as one snake
    if (sim.flags.has('portal')) {
      ctx.strokeStyle = 'rgba(223,228,238,0.7)';
      ctx.lineWidth = Math.max(1, C * 0.06);
      const mouth = (x, y, dx, dy) => {
        ctx.beginPath();
        ctx.ellipse(X(x), Y(y), C * (dx ? 0.11 : 0.42), C * (dy ? 0.11 : 0.42), 0, 0, Math.PI * 2);
        ctx.stroke();
      };
      for (let i = 0; i < n - 1; i++) {
        const a = cells[i + 1];
        const b = cells[i];
        const jump = Math.abs(a.x + b.dx - b.x) + Math.abs(a.y + b.dy - b.y);
        const wrapped = sim.wrap && (a.x + b.dx - b.x) % sim.cols === 0 && (a.y + b.dy - b.y) % sim.rows === 0;
        if (!jump || wrapped) continue;
        mouth(a.x + b.dx * 0.5, a.y + b.dy * 0.5, b.dx, b.dy);
        mouth(b.x - b.dx * 0.5, b.y - b.dy * 0.5, b.dx, b.dy);
      }
    }

    // head
    const dir = s.queue.length && screen === 'play' ? s.queue[0] : s.dir;
    const hx = X(head.x);
    const hy = Y(head.y);
    const fx = dir.x;
    const fy = dir.y;
    if (!s.crash && (time * 1.3 + s.index * 0.5) % 2 < 0.22) {
      ctx.strokeStyle = '#f2707a';
      ctx.lineWidth = Math.max(1, C * 0.07);
      ctx.beginPath();
      ctx.moveTo(hx + fx * C * 0.4, hy + fy * C * 0.4);
      ctx.lineTo(hx + fx * C * 0.62, hy + fy * C * 0.62);
      ctx.lineTo(hx + fx * C * 0.76 - fy * C * 0.1, hy + fy * C * 0.76 + fx * C * 0.1);
      ctx.moveTo(hx + fx * C * 0.62, hy + fy * C * 0.62);
      ctx.lineTo(hx + fx * C * 0.76 + fy * C * 0.1, hy + fy * C * 0.76 - fx * C * 0.1);
      ctx.stroke();
    }
    draw3DSphere(ctx, hx, hy, C * 0.45, s.crash ? '#f87171' : snakeColor(s, 0), Math.max(1.5, C * 0.08));
    for (const side of [-1, 1]) {
      const ex = hx + fx * C * 0.12 - fy * C * 0.2 * side;
      const ey = hy + fy * C * 0.12 + fx * C * 0.2 * side;
      if (s.crash) {
        ctx.strokeStyle = '#14060a';
        ctx.lineWidth = Math.max(1.2, C * 0.07);
        const q = C * 0.09;
        ctx.beginPath();
        ctx.moveTo(ex - q, ey - q);
        ctx.lineTo(ex + q, ey + q);
        ctx.moveTo(ex + q, ey - q);
        ctx.lineTo(ex - q, ey + q);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ex, ey, C * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0b0f14';
        ctx.beginPath();
        ctx.arc(ex + fx * C * 0.05, ey + fy * C * 0.05, C * 0.075, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return head;
  }

  function drawBoard(t) {
    const C = lay.cell;
    const { cols, rows } = sim;
    const bw = C * cols;
    const bh = C * rows;
    ctx.fillStyle = '#10161b';
    ctx.fillRect(lay.ox, lay.oy, bw, bh);
    ctx.fillStyle = '#141c22';
    for (let y = 0; y < rows; y++) {
      for (let x = y % 2; x < cols; x += 2) ctx.fillRect(lay.ox + x * C, lay.oy + y * C, C, C);
    }

    for (const g of sim.goals) drawGoal(ctx, ...centre(g.x, g.y), C, time);

    const block = (k, color) => {
      const age = risers.get(k);
      const scale = age === undefined ? 1 : Math.min(1, 0.3 + (age / 0.3) * 0.7);
      const [cx, cy] = centre(k % cols, Math.floor(k / cols));
      const s = (C - Math.max(1.5, C * 0.08)) * scale;
      drawBevelBlock(ctx, cx - s / 2, cy - s / 2, s, s, color, C * 0.14, Math.max(1.5, C * 0.08));
    };
    for (const k of sim.walls) block(k, '#475569');
    for (const k of sim.stones) {
      block(k, '#7d8390');
      const [cx, cy] = centre(k % cols, Math.floor(k / cols));
      ctx.strokeStyle = '#4b505c';
      ctx.lineWidth = Math.max(1, C * 0.05);
      ctx.beginPath();
      ctx.moveTo(cx - C * 0.22, cy - C * 0.12);
      ctx.lineTo(cx, cy + C * 0.03);
      ctx.lineTo(cx - C * 0.04, cy + C * 0.24);
      ctx.moveTo(cx, cy + C * 0.03);
      ctx.lineTo(cx + C * 0.2, cy - C * 0.14);
      ctx.stroke();
    }

    for (const f of sim.foods) {
      let px = f.x;
      let py = f.y;
      // moving fruit glides for one tick after each hop (not across a wrapped edge)
      if (f.movedAt === sim.tick && !sim.hold && Math.abs(f.x - f.px) <= 1 && Math.abs(f.y - f.py) <= 1) {
        px = f.px + (f.x - f.px) * t;
        py = f.py + (f.y - f.py) * t;
      }
      const [cx, cy] = centre(px, py);
      const bob = Math.sin(time * 4 + f.id) * C * 0.03;
      if (f.pair) {
        ctx.strokeStyle = PAIR_COLORS[f.color];
        ctx.lineWidth = Math.max(1.5, C * 0.09);
        ctx.beginPath();
        ctx.arc(cx, cy, C * 0.46, time * 2.4 + f.id, time * 2.4 + f.id + Math.PI * 1.5);
        ctx.stroke();
      }
      if (sim.flags.has('fly')) {
        ctx.fillStyle = 'rgba(223,228,238,0.75)';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx + side * C * 0.4, cy - C * 0.14, C * 0.17, C * 0.08, side * (-0.5 + Math.sin(time * 18) * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawFruit(ctx, settings.fruit, cx, cy + bob, C * (f.pair ? 0.3 : 0.36));
      if (f.locked) drawCage(ctx, cx, cy, C, PAIR_COLORS[f.color]);
    }
    for (const k of sim.keys) {
      const [cx, cy] = centre(k.x, k.y);
      drawKey(ctx, cx, cy + Math.sin(time * 3 + k.id) * C * 0.05, C * 0.38, PAIR_COLORS[k.color]);
    }
    for (const p of sim.poisons) drawPoison(ctx, ...centre(p.x, p.y), C * 0.36, time + p.id);
    for (const b of sim.boxes) {
      let px = b.x;
      let py = b.y;
      if (b.movedAt === sim.tick && !sim.hold && Math.abs(b.x - b.px) <= 1 && Math.abs(b.y - b.py) <= 1) {
        px = b.px + (b.x - b.px) * t;
        py = b.py + (b.y - b.py) * t;
      }
      drawCrate(ctx, ...centre(px, py), C);
    }
  }

  function drawDarkness(heads) {
    const C = lay.cell;
    const g = shade.getContext('2d');
    const k = lay.dpr || 1;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalCompositeOperation = 'source-over';
    const bw = C * sim.cols;
    const bh = C * sim.rows;
    g.clearRect(0, 0, bw, bh);
    g.fillStyle = '#04060a';
    g.fillRect(0, 0, bw, bh);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => {
      const grad = g.createRadialGradient(x, y, r * 0.35, x, y, r);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    const radius = C * 4.6;
    for (const h of heads) {
      const offsets = sim.wrap ? [-1, 0, 1] : [0];
      for (const ix of offsets) for (const iy of offsets) hole((h.x + 0.5) * C + ix * bw, (h.y + 0.5) * C + iy * bh, radius, 1);
    }
    // short sonar ping shows where the fruit and keys are
    const ping = (time % 2.6) / 0.7;
    if (ping < 1) {
      for (const f of [...sim.foods, ...sim.keys]) hole((f.x + 0.5) * C, (f.y + 0.5) * C, C * 1.1, 0.8 * Math.sin(ping * Math.PI));
    }
    ctx.globalAlpha = 1 - Math.min(1, flash) * 0.55;
    ctx.drawImage(shade, lay.ox, lay.oy, bw, bh);
    ctx.globalAlpha = 1;
  }

  function fitText(text, max) {
    if (ctx.measureText(text).width <= max) return text;
    let s = text;
    while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
    return `${s}…`;
  }

  function drawHud() {
    const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    const sans = 'system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let x = 8;
    if (net) {
      const mine = sim.snakes[me];
      const living = sim.snakes.filter((s) => s.alive).length;
      ctx.fillStyle = mine ? NET_COLORS[me] : '#8b91a0';
      ctx.beginPath();
      ctx.arc(x + 6, 23, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eef0f5';
      ctx.font = `700 15px ${mono}`;
      const label = mine ? String(mine.score) : 'Zuschauer';
      ctx.fillText(label, x + 18, 23);
      x += 28 + ctx.measureText(label).width;
      ctx.font = `500 12px ${mono}`;
      ctx.fillStyle = '#8b91a0';
      const alive = `${living}/${sim.snakes.length} leben`;
      ctx.fillText(alive, x, 23);
      x += ctx.measureText(alive).width + 12;
    } else if (cfg.players === 'solo') {
      drawFruit(ctx, settings.fruit, x + 10, 23, 9);
      ctx.fillStyle = '#eef0f5';
      ctx.font = `700 18px ${mono}`;
      const score = String(sim.snakes[0].score);
      ctx.fillText(score, x + 26, 23);
      x += 34 + ctx.measureText(score).width;
      ctx.font = `500 12px ${mono}`;
      ctx.fillStyle = '#8b91a0';
      const best = `Rekord ${Math.max(Number(bests[cfg.key]) || 0, sim.snakes[0].score)}`;
      ctx.fillText(best, x, 23);
      x += ctx.measureText(best).width + 12;
    } else {
      const names = cfg.players === 'duo' ? ['P1', 'P2'] : ['Du', 'Bot'];
      sim.snakes.forEach((s, i) => {
        ctx.fillStyle = snakeColor(s, 0);
        ctx.beginPath();
        ctx.arc(x + 6, 23, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#eef0f5';
        ctx.font = `700 15px ${mono}`;
        const label = `${names[i]} ${s.score}`;
        ctx.fillText(label, x + 17, 23);
        x += 30 + ctx.measureText(label).width;
      });
    }
    ctx.font = `600 12px ${sans}`;
    ctx.fillStyle = '#a1a6b3';
    const edge = isHost ? lay.W - 82 : lay.W - 8;
    if (edge - x > 40) {
      ctx.textAlign = 'right';
      ctx.fillText(fitText(cfg.label, edge - x), edge, 23);
    }
    if (!isHost) {
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      return;
    }
    const m = lay.menuBtn;
    ctx.fillStyle = '#20232a';
    ctx.beginPath();
    ctx.roundRect(m.x, m.y + 4, m.w, m.h - 8, 7);
    ctx.fill();
    ctx.fillStyle = '#eef0f5';
    ctx.textAlign = 'center';
    ctx.fillText('Menü', m.x + m.w / 2, m.y + m.h / 2 + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  function drawReady() {
    const touch = isTouch();
    const lines = [];
    if (cfg.players === 'duo') {
      lines.push(['Beide drücken eine Richtung', '#eef0f5']);
      lines.push([`P1 (WASD) ${ready[0] ? 'bereit' : '…'}   P2 (Pfeile) ${ready[1] ? 'bereit' : '…'}`, '#a1a6b3']);
    } else {
      const hint = touch ? (settings.dpad ? 'Wischen oder Steuerkreuz tippen' : 'Zum Start in eine Richtung wischen') : 'Zum Start Pfeiltaste oder WASD';
      lines.push([hint, '#eef0f5']);
      const mode = settings.mode === 'mix' ? cfg.label : MODES.find((m) => m.id === settings.mode).desc;
      lines.push([mode, '#a1a6b3']);
    }
    const w = Math.min(lay.W - 16, 380);
    const bx = (lay.W - w) / 2;
    const bottom = lay.oy + lay.cell * sim.rows;
    const by = bottom - 74;
    ctx.fillStyle = 'rgba(13,14,17,0.9)';
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 62, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    lines.forEach(([text, color], i) => {
      ctx.fillStyle = color;
      ctx.font = `${i ? 500 : 600} ${i ? 12 : 14}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(fitText(text, w - 20), lay.W / 2, by + 25 + i * 22);
    });
    // who is who
    if (cfg.players !== 'solo') {
      sim.snakes.forEach((s, i) => {
        const [cx, cy] = centre(s.cells[0].x, s.cells[0].y);
        ctx.fillStyle = '#eef0f5';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.fillText(cfg.players === 'duo' ? `P${i + 1}` : i ? 'Bot' : 'Du', cx, cy - lay.cell * 0.65);
      });
    }
    ctx.textAlign = 'left';
  }

  function drawPad() {
    for (const b of lay.pad) {
      ctx.fillStyle = '#1b1e24';
      ctx.strokeStyle = 'rgba(238,240,245,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.stroke();
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const q = b.w * 0.2;
      ctx.fillStyle = '#cfd4df';
      ctx.beginPath();
      ctx.moveTo(cx + b.d.x * q, cy + b.d.y * q);
      ctx.lineTo(cx - b.d.x * q * 0.6 - b.d.y * q, cy - b.d.y * q * 0.6 - b.d.x * q);
      ctx.lineTo(cx - b.d.x * q * 0.6 + b.d.y * q, cy - b.d.y * q * 0.6 + b.d.x * q);
      ctx.fill();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, lay.W, lay.H);
    ctx.fillStyle = '#0b0c0e';
    ctx.fillRect(0, 0, lay.W, lay.H);
    if (!sim) return;
    const C = lay.cell;
    const elapsed = net ? (performance.now() - stepAt) / 1000 : acc;
    const t = screen === 'play' ? Math.max(0, Math.min(1, elapsed / interval)) : 1;
    const bw = C * sim.cols;
    const bh = C * sim.rows;

    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    ctx.save();
    ctx.beginPath();
    ctx.rect(lay.ox, lay.oy, bw, bh);
    ctx.clip();
    drawBoard(t);
    const heads = sim.snakes.map((s) => drawSnake(s, t));
    // online each player sees only around the own head; spectators and the eliminated see all
    const lights = net ? (heads[me] ? [heads[me]] : []) : heads;
    if (sim.flags.has('light') && screen === 'play' && lights.length) drawDarkness(lights);
    if (net) drawNames(heads);
    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // border: solid wall, or dashed when the edges are open
    ctx.strokeStyle = sim.wrap ? 'rgba(86,194,240,0.7)' : '#4a5262';
    ctx.lineWidth = sim.wrap ? 1.5 : 3;
    if (sim.wrap) ctx.setLineDash([6, 6]);
    ctx.strokeRect(lay.ox - 1.5, lay.oy - 1.5, bw + 3, bh + 3);
    ctx.setLineDash([]);

    ctx.textAlign = 'center';
    ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (const p of popups) {
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.restore();

    drawHud();
    drawPad();
    if (screen === 'ready') drawReady();
    if (screen === 'count') drawCount();
  }

  function frame(now) {
    if (destroyed) return;
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (!paused && screen !== 'menu' && screen !== 'wait') {
      update(dt);
      draw();
    }
    rafId = requestAnimationFrame(frame);
  }

  /* ---------------- menu ---------------- */

  const el = (tag, cls, html) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html !== undefined) node.innerHTML = html;
    return node;
  };

  function iconCanvas(paint) {
    const c = el('canvas', 'sl-ico');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.scale(2, 2);
    paint(g, 32);
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  const ui = { syncs: [] };

  function buildMenu() {
    const scroll = el('div', 'sl-scroll');
    const inner = el('div', 'sl-inner');
    scroll.appendChild(inner);

    const section = (title, parent = inner) => {
      const s = el('section');
      const h = el('h3', 'sl-h', `<span>${title}</span><span></span>`);
      s.appendChild(h);
      parent.appendChild(s);
      return { s, note: h.lastChild };
    };

    const modes = section('Modus');
    const grid = el('div', 'sl-modes');
    modes.s.appendChild(grid);
    const modeButtons = MODES.map((m) => {
      const b = el('button', 'sl-opt sl-mode');
      b.type = 'button';
      b.dataset.mode = m.id;
      b.appendChild(iconCanvas((g, s) => drawModeIcon(g, m.id, s)));
      b.appendChild(el('span', '', `<b>${m.name}</b><small>${m.desc}</small>`));
      b.addEventListener('click', () => chooseMode(m.id));
      grid.appendChild(b);
      return b;
    });
    ui.syncs.push(() => {
      const mixing = settings.mode === 'mix';
      modes.note.textContent = mixing ? 'Mix: tippe die Modi an, die zusammen gelten' : '';
      modeButtons.forEach((b) => {
        const id = b.dataset.mode;
        let on = settings.mode === id;
        let off = false;
        let why = '';
        if (mixing && id !== 'mix') {
          on = settings.mix.includes(id);
          const clash = settings.mix.find((o) => modesConflict(o, id));
          if (id === 'classic') off = true;
          else if (!on && clash) {
            off = true;
            why = `Passt nicht zu ${MODES.find((m) => m.id === clash).name}`;
          }
        }
        if (net && id === 'peace') {
          off = true;
          why = 'Online nicht möglich';
        }
        b.disabled = off;
        b.setAttribute('aria-pressed', String(on));
        b.querySelector('small').textContent = why || MODES.find((m) => m.id === id).desc;
      });
    });

    const rowsWrap = el('div', 'sl-rows');
    inner.appendChild(rowsWrap);

    const segment = (title, key, options, { swatch, icon } = {}) => {
      const sec = section(title, rowsWrap);
      const row = el('div', 'sl-seg');
      sec.s.appendChild(row);
      const buttons = options.map((o) => {
        const b = el('button', `sl-opt${swatch || icon ? ' sl-sw' : ''}`);
        b.type = 'button';
        b.dataset.key = key;
        b.dataset.value = String(o.id);
        if (swatch) {
          const dot = el('span', 'sl-swatch');
          dot.style.background = o.a || 'conic-gradient(#f2707a,#f2ac40,#8fd65a,#35c6c0,#5591ff,#a983f2,#f2707a)';
          b.appendChild(dot);
        } else if (icon) {
          b.appendChild(iconCanvas((g) => drawFruit(g, o.id, 16, 17, 11)));
        } else b.textContent = o.name;
        if (swatch || icon) {
          b.setAttribute('aria-label', o.name);
          b.title = o.name;
        }
        b.addEventListener('click', () => {
          settings[key] = o.id;
          save();
        });
        row.appendChild(b);
        return { b, o };
      });
      ui.syncs.push(() => {
        const shown = key === 'players' ? playersFor(settings) : settings[key];
        buttons.forEach(({ b, o }) => {
          b.setAttribute('aria-pressed', String(shown === o.id));
          if (key === 'players') b.disabled = (o.id !== 'solo' && flagsFor(settings).includes('peace')) || (o.id === 'duo' && isTouch());
        });
        if (swatch || icon) sec.note.textContent = options.find((o) => o.id === settings[key]).name;
        if (key === 'players') {
          sec.note.textContent = flagsFor(settings).includes('peace') ? 'Friedlich: nur Solo' : isTouch() ? '2 Spieler braucht eine Tastatur' : settings.players === 'duo' ? 'WASD gegen Pfeiltasten' : '';
        }
      });
      return sec;
    };

    segment('Brett', 'size', SIZES);
    segment('Tempo', 'speed', SPEEDS);
    segment('Früchte gleichzeitig', 'foods', FOOD_COUNTS);
    if (!net) {
      segment('Spieler', 'players', [
        { id: 'solo', name: 'Solo' },
        { id: 'bot', name: 'Gegen Bot' },
        { id: 'duo', name: '2 Spieler' },
      ]);
      segment('Schlangenfarbe', 'color', COLORS, { swatch: true });
    }
    segment('Futter', 'fruit', FRUITS, { icon: true });
    segment('Steuerkreuz', 'dpad', [
      { id: false, name: 'Aus' },
      { id: true, name: 'An' },
    ]);

    const foot = el('div', 'sl-foot');
    const bar = el('div');
    const summary = el('p', 'sl-summary');
    summary.style.margin = '0';
    const go = el('button', 'sl-go', net ? 'Runde starten' : 'Start');
    go.type = 'button';
    go.addEventListener('click', () => {
      sound?.click?.();
      newRound();
    });
    bar.append(summary, go);
    foot.appendChild(bar);
    ui.go = go;
    ui.syncs.push(() => {
      const best = playersFor(settings) === 'duo' ? 'Duell ohne Rekord' : `Rekord ${Number(bests[bestKey(settings)]) || 0}`;
      const size = SIZES.find((s) => s.id === settings.size).name;
      const speed = SPEEDS.find((s) => s.id === settings.speed).name;
      summary.innerHTML = '';
      const info = net ? `${Math.min(MAX_ONLINE, present().length)} Spieler · letzte Schlange gewinnt` : best;
      summary.append(el('b', '', ''), document.createTextNode(`${size} · ${speed} · ${info}`));
      summary.firstChild.textContent = modeLabel(settings);
    });

    menu.append(scroll, foot);
  }

  function syncMenu() {
    ui.syncs.forEach((f) => f());
  }

  function save() {
    writeJson(SETTINGS_KEY, settings);
    sound?.click?.();
    syncMenu();
    if (net && screen === 'menu') net.send('sl-full', fullState());
  }

  function chooseMode(id) {
    if (settings.mode === 'mix' && id !== 'mix') {
      const i = settings.mix.indexOf(id);
      if (i >= 0) settings.mix.splice(i, 1);
      else if (!settings.mix.some((o) => modesConflict(o, id))) settings.mix.push(id);
    } else if (settings.mode === 'mix' && id === 'mix') {
      settings.mode = 'classic';
    } else settings.mode = id;
    save();
  }

  /** Arrow keys move the focus to the nearest button in that direction. */
  function moveFocus(layer, dx, dy) {
    const buttons = [...layer.querySelectorAll('button:not(:disabled)')];
    const current = buttons.includes(document.activeElement) ? document.activeElement : null;
    if (!current) {
      (layer.querySelector('[aria-pressed="true"]') || buttons[0])?.focus();
      return;
    }
    const mid = (n) => {
      const r = n.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const from = mid(current);
    let best = null;
    let bestCost = Infinity;
    for (const b of buttons) {
      if (b === current) continue;
      const p = mid(b);
      const along = (p.x - from.x) * dx + (p.y - from.y) * dy;
      if (along < 4) continue;
      const across = Math.abs((p.x - from.x) * dy) + Math.abs((p.y - from.y) * dx);
      const cost = along + across * 2.5;
      if (cost < bestCost) {
        best = b;
        bestCost = cost;
      }
    }
    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  }

  /* ---------------- input ---------------- */

  const KEYMAP = {
    ArrowRight: ['arrows', 1, 0],
    ArrowLeft: ['arrows', -1, 0],
    ArrowDown: ['arrows', 0, 1],
    ArrowUp: ['arrows', 0, -1],
    KeyD: ['wasd', 1, 0],
    KeyA: ['wasd', -1, 0],
    KeyS: ['wasd', 0, 1],
    KeyW: ['wasd', 0, -1],
  };

  const onKeyDown = (e) => {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const map = KEYMAP[e.code] || KEYMAP[e.key];
    const confirm = e.key === 'Enter' || e.key === ' ';
    const onButton = e.target instanceof Node && root.contains(e.target) && e.target.tagName === 'BUTTON';

    if (screen === 'menu' || screen === 'wait' || (screen === 'over' && endShown)) {
      const layer = screen === 'menu' ? menu : end;
      if (map) {
        e.preventDefault();
        moveFocus(layer, map[1], map[2]);
      } else if (confirm && !onButton) {
        e.preventDefault();
        if (!e.repeat && isHost) newRound();
      } else if (screen === 'over' && e.code === 'KeyR' && !e.shiftKey && isHost) {
        newRound();
      } else if (screen === 'over' && e.code === 'KeyM') {
        showMenu();
      } else if (confirm && e.repeat) e.preventDefault();
      return;
    }
    if (map) {
      e.preventDefault();
      const player = cfg?.players === 'duo' && map[0] === 'arrows' ? 1 : 0;
      direction(player, map[1], map[2]);
    } else if (screen === 'ready' && e.code === 'KeyM') {
      showMenu();
    } else if (confirm) e.preventDefault();
  };

  const onPointerDown = (e) => {
    if (paused || !sim) return;
    e.preventDefault();
    root.focus({ preventScroll: true });
    const p = pointerToCanvas(e, canvas, lay.W, lay.H);
    const inside = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (inside(lay.menuBtn) && screen !== 'over') {
      sound?.click?.();
      showMenu();
      return;
    }
    const pad = lay.pad.find(inside);
    if (pad) {
      direction(0, pad.d.x, pad.d.y);
      return;
    }
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers cannot be captured */
    }
  };

  const onPointerMove = (e) => {
    if (!swipe || e.pointerId !== swipe.id || paused) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    // re-anchor after every turn so several turns can be drawn without lifting the finger
    swipe.x = e.clientX;
    swipe.y = e.clientY;
    if (Math.abs(dx) > Math.abs(dy)) direction(0, Math.sign(dx), 0);
    else direction(0, 0, Math.sign(dy));
  };

  const onPointerEnd = (e) => {
    if (swipe && e.pointerId === swipe.id) swipe = null;
  };

  const onEndClick = (e) => {
    const act = e.target.closest?.('[data-act]')?.dataset.act;
    if (!act || paused) return;
    sound?.click?.();
    if (act === 'pad') {
      settings.dpad = !settings.dpad;
      writeJson(SETTINGS_KEY, { ...cleanSettings(readJson(SETTINGS_KEY, DEFAULTS)), dpad: settings.dpad });
      e.target.textContent = `Steuerkreuz: ${settings.dpad ? 'an' : 'aus'}`;
    } else if (act === 'again') newRound();
    else showMenu();
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  end.addEventListener('click', onEndClick);

  const observer = new ResizeObserver(() => {
    if (destroyed) return;
    const W = Math.max(200, root.clientWidth - 2);
    const H = Math.max(200, root.clientHeight - 2);
    if (W === lay.W && H === lay.H) return;
    particles = [];
    popups = [];
    // before the first move the board may still turn with the device
    if (screen === 'ready' && sim && isPortrait(container) !== sim.rows > sim.cols) newRound();
    else relayout();
    if (screen !== 'menu' && screen !== 'wait') draw();
  });
  observer.observe(root);

  /* ---------------- online ---------------- */

  let round = 0; // raised by the host for every new round and every return to the menu
  let roster = []; // [{ id, name }] in snake order
  let tally = {}; // wins per player id, kept by the host
  let me = -1; // own snake index, -1 = spectator
  let count = 0;
  let stepAt = 0;
  let seq = 0;
  let worker = null;
  let workerUrl = '';
  let fallbackTimer = 0;
  let syncTimer = 0;
  let lastTick = 0;
  let sentDir = '';
  let waitLabel = '';
  const portraits = new Map(); // player id -> holds the phone upright
  const offs = [];

  const present = () => net.players().filter((p) => p.connected);
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const nameOf = (i) => {
    const entry = roster[i];
    if (!entry) return `Spieler ${i + 1}`;
    return String(net.players().find((p) => p.id === entry.id)?.name || entry.name).slice(0, 16);
  };

  function fullState() {
    const phase = screen === 'menu' ? 'menu' : screen;
    const state = { phase, round, label: `${modeLabel(settings)} · ${SIZES.find((s) => s.id === settings.size).name} · ${SPEEDS.find((s) => s.id === settings.speed).name}` };
    if (phase !== 'menu') Object.assign(state, { cfg, roster, tally, count, snap: packSim(sim) });
    return state;
  }

  function resetRoundView() {
    particles = [];
    popups = [];
    risers = new Map();
    timers = [];
    flash = 0;
    shake = 0;
    overAt = 0;
    endShown = false;
    swipe = null;
    sentDir = '';
    menu.hidden = true;
    end.hidden = true;
    canvas.style.visibility = '';
  }

  function hostRound() {
    const list = present().slice(0, MAX_ONLINE);
    roster = list.map((p) => ({ id: p.id, name: p.name }));
    if (roster.length < 2) roster.push({ id: 'bot', name: 'Bot' });
    const size = SIZES.find((s) => s.id === settings.size);
    // upright grid only when most players hold their screen upright
    const upright = list.filter((p) => (p.id === net.selfId ? isPortrait(container) : portraits.get(p.id))).length;
    const [cols, rows] = upright * 2 > list.length ? size.port : size.land;
    const rate = SPEEDS.find((s) => s.id === settings.speed).rate;
    cfg = { cols, rows, flags: flagsFor(settings), foods: settings.foods, rate, players: roster.length, label: modeLabel(settings) };
    sim = createSim(cfg);
    sim.snakes.forEach((s, i) => (s.ai = roster[i].id === 'bot'));
    round += 1;
    me = roster.findIndex((r) => r.id === net.selfId);
    interval = 1 / rate;
    acc = 0;
    count = COUNTDOWN;
    screen = 'count';
    resetRoundView();
    relayout();
    onScore(0);
    root.focus({ preventScroll: true });
    cues.start();
    net.send('sl-full', fullState());
  }

  /** Host: bots drive for players who are gone, and hand back the wheel when they return. */
  function seats() {
    if (!sim || screen === 'menu') return;
    const online = new Set(present().map((p) => p.id));
    sim.snakes.forEach((s, i) => {
      const ai = !online.has(roster[i]?.id);
      if (s.ai !== ai) {
        s.ai = ai;
        s.queue = [];
      }
    });
  }

  function steer(i, x, y) {
    const s = sim.snakes[i];
    if (!s?.alive || s.ai) return;
    if (screen === 'play') {
      sim.turn(i, x, y);
    } else if (screen === 'count' && !(x === -s.dir.x && y === -s.dir.y)) {
      // during the countdown the last choice counts
      s.queue = x === s.dir.x && y === s.dir.y ? [] : [{ x, y }];
      net.send('sl-snap', { r: round, q: ++seq, snap: packSim(sim), ev: [], count });
    }
  }

  function netDirection(x, y) {
    if ((screen !== 'play' && screen !== 'count') || me < 0 || !sim.snakes[me]?.alive) return;
    if (isHost) {
      steer(me, x, y);
      return;
    }
    const key = `${round}:${x},${y}:${sim.tick}`;
    if (key === sentDir) return;
    sentDir = key;
    net.send('sl-dir', { r: round, x, y }, hostId());
    // immediate feedback: the eyes turn before the host answers
    const s = sim.snakes[me];
    if (!(x === -s.dir.x && y === -s.dir.y)) s.queue = [{ x, y }];
  }

  function broadcastStep() {
    net.send('sl-snap', { r: round, q: ++seq, snap: packSim(sim), ev: sim.events, count: 0 });
    handleEvents();
  }

  function hostTick() {
    const now = performance.now();
    const dt = Math.min(0.25, Math.max(0, (now - (lastTick || now)) / 1000));
    lastTick = now;
    if (destroyed || !sim) return;
    if (screen === 'count') {
      count -= dt;
      if (count > 0) return;
      screen = 'play';
      acc = interval;
      flash = 1.4;
    }
    if (screen !== 'play') return;
    acc += dt;
    let guard = 3;
    while (acc >= interval && guard-- > 0 && !sim.over) {
      acc -= interval;
      sim.step();
      stepAt = now - acc * 1000;
      const over = sim.over;
      broadcastStep();
      if (over) {
        const champion = roster[sim.winner];
        if (champion) tally[champion.id] = (tally[champion.id] || 0) + 1;
        finishRound();
        net.send('sl-full', fullState());
      }
    }
    if (guard <= 0) acc = 0; // never replay a long stall
  }

  function applySnapshot(snap, events) {
    const queue = me >= 0 && sim ? sim.snakes[me]?.queue : null;
    const previous = sim;
    sim = unpackSim(snap, cfg);
    // eyes keep looking the chosen way until the turn has happened
    const s = sim.snakes[me];
    if (s && queue?.length && previous && (queue[0].x !== s.dir.x || queue[0].y !== s.dir.y) && !(queue[0].x === -s.dir.x && queue[0].y === -s.dir.y)) s.queue = queue;
    for (const [i, snake] of sim.snakes.entries()) {
      if (!snake.alive) snake.crash = previous?.snakes[i]?.crash || null;
    }
    sim.events = events || [];
    stepAt = performance.now();
    handleEvents();
    recordScore();
  }

  function guestState(data) {
    if (!data || typeof data.round !== 'number') return;
    clearInterval(syncTimer);
    waitLabel = String(data.label || '');
    if (data.phase === 'menu') {
      round = data.round;
      sim = null;
      roster = [];
      showWait();
      return;
    }
    const fresh = data.round !== round || !sim;
    round = data.round;
    cfg = data.cfg;
    roster = data.roster || [];
    tally = data.tally || {};
    me = roster.findIndex((r) => r.id === net.selfId);
    interval = 1 / cfg.rate;
    if (fresh) {
      sim = null;
      resetRoundView();
      onScore(0);
      if (data.phase === 'count') cues.start();
    }
    const wasOver = screen === 'over';
    if (data.phase !== 'over') screen = data.phase;
    applySnapshot(data.snap, []);
    count = data.count;
    if (fresh) {
      relayout();
      root.focus({ preventScroll: true });
    }
    if (data.phase === 'over' && !wasOver) finishRound();
  }

  function showWait() {
    screen = 'wait';
    canvas.style.visibility = 'hidden';
    menu.hidden = true;
    end.hidden = false;
    end.innerHTML = `<div class="sl-card"><h2>Gleich geht es los</h2><p>Warte, bis der Host die Runde startet.</p><p class="sl-wait"></p><div class="sl-btns"><button type="button" class="sl-opt" data-act="pad"></button></div></div>`;
    end.querySelector('.sl-wait').textContent = waitLabel;
    end.querySelector('[data-act="pad"]').textContent = `Steuerkreuz: ${settings.dpad ? 'an' : 'aus'}`;
    onScore(0);
  }

  function showNetEnd() {
    const winner = sim.winner;
    const card = el('div', 'sl-card');
    card.setAttribute('role', 'alertdialog');
    const title = el('h2');
    title.textContent = winner < 0 ? 'Unentschieden' : winner === me ? 'Du gewinnst!' : `${nameOf(winner)} gewinnt`;
    const list = el('ol', 'sl-ranks');
    const order = sim.snakes.map((s, i) => i).sort((a, b) => Number(b === winner) - Number(a === winner) || Number(sim.snakes[b].alive) - Number(sim.snakes[a].alive) || sim.snakes[b].score - sim.snakes[a].score);
    for (const i of order) {
      const row = el('li', i === me ? 'is-me' : '');
      const dot = el('i');
      dot.style.background = NET_COLORS[i];
      const name = el('span');
      name.textContent = nameOf(i);
      const points = el('b');
      points.textContent = String(sim.snakes[i].score);
      const wins = el('small');
      const won = tally[roster[i]?.id] || 0;
      wins.textContent = `${won} ${won === 1 ? 'Sieg' : 'Siege'}`;
      row.append(dot, name, points, wins);
      list.appendChild(row);
    }
    card.append(title, list);
    if (isHost) {
      card.insertAdjacentHTML('beforeend', '<div class="sl-btns"><button type="button" class="sl-go" data-act="again">Revanche</button><button type="button" class="sl-opt" data-act="menu">Einstellungen</button></div>');
    } else {
      const hint = el('p');
      hint.textContent = 'Der Host startet die nächste Runde.';
      card.appendChild(hint);
    }
    end.replaceChildren(card);
    end.hidden = false;
    end.querySelector('[data-act="again"]')?.focus({ preventScroll: true });
  }

  function drawNames(heads) {
    const dark = sim.flags.has('light') && screen === 'play';
    ctx.textAlign = 'center';
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    heads.forEach((h, i) => {
      if (!h || (dark && i !== me && sim.snakes[me]?.alive)) return;
      const [cx, cy] = centre(h.x, h.y);
      const label = i === me ? 'Du' : nameOf(i).slice(0, 10);
      const y = cy - lay.cell * 0.55 - 4;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(5,7,10,0.85)';
      ctx.strokeText(label, cx, Math.max(lay.oy + 10, y));
      ctx.fillStyle = NET_COLORS[i];
      ctx.fillText(label, cx, Math.max(lay.oy + 10, y));
    });
    ctx.textAlign = 'left';
  }

  function drawCount() {
    const cx = lay.ox + (lay.cell * sim.cols) / 2;
    const cy = lay.oy + (lay.cell * sim.rows) / 2;
    ctx.fillStyle = 'rgba(13,14,17,0.86)';
    ctx.beginPath();
    ctx.roundRect(cx - 120, cy - 46, 240, 92, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef0f5';
    ctx.font = '700 36px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(String(Math.max(1, Math.ceil(count))), cx, cy + 2);
    ctx.fillStyle = '#a1a6b3';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(me < 0 ? 'Du schaust diese Runde zu' : isTouch() ? 'Richtung schon jetzt wischen' : 'Richtung schon jetzt wählen', cx, cy + 28);
    ctx.textAlign = 'left';
  }

  function startOnline() {
    if (isHost) {
      offs.push(
        net.on('sl-sync', (data, from) => {
          portraits.set(from, Boolean(data?.portrait));
          net.send('sl-full', fullState(), from);
        }),
        net.on('sl-dir', (data, from) => {
          const i = roster.findIndex((r) => r.id === from);
          const x = data?.x;
          const y = data?.y;
          if (i < 0 || data?.r !== round || !sim || dirIndex(x, y) < 0) return;
          steer(i, x, y);
        }),
        net.onPlayers(() => {
          if (screen === 'menu') syncMenu();
          else seats();
        }),
      );
      // a background tab gets no frames and slow timers: the clock comes from a worker
      try {
        workerUrl = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),20)'], { type: 'text/javascript' }));
        worker = new Worker(workerUrl);
        worker.onmessage = hostTick;
      } catch {
        fallbackTimer = setInterval(hostTick, 20);
      }
      showMenu();
    } else {
      offs.push(
        net.on('sl-full', (data, from) => {
          if (from === hostId()) guestState(data);
        }),
        net.on('sl-snap', (data, from) => {
          if (from !== hostId() || !sim || data?.r !== round) return;
          count = data.count;
          if (data.count <= 0 && screen === 'count') {
            screen = 'play';
            flash = 1.4;
          }
          applySnapshot(data.snap, data.ev);
        }),
      );
      showWait();
      const ask = () => net.send('sl-sync', { portrait: isPortrait(container) }, hostId());
      ask();
      syncTimer = setInterval(ask, 1000);
    }
  }

  buildMenu();
  if (net) startOnline();
  else showMenu();
  rafId = requestAnimationFrame(frame);
  void getBest; // the portal shows its own overall best; per-mode bests live in BEST_KEY

  return {
    restart() {
      if (net) {
        if (isHost && screen !== 'menu') hostRound();
        return;
      }
      paused = false;
      lastTime = 0;
      bests = readJson(BEST_KEY, {});
      if (screen === 'menu') showMenu();
      else newRound();
    },
    setPaused(v) {
      if (net) return; // the others keep playing
      paused = Boolean(v);
      swipe = null;
      lastTime = 0;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      observer.disconnect();
      timers = [];
      offs.forEach((off) => off());
      worker?.terminate();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      clearInterval(fallbackTimer);
      clearInterval(syncTimer);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
      end.removeEventListener('click', onEndClick);
      root.remove();
    },
    /** Read-only view for automated tests. */
    inspect: () => ({ screen, paused, sim, cfg, settings, lay, me, roster, round, tally }),
  };
}
