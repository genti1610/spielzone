// Snake rules without any picture: the classic run, the levels and every round with several snakes.
// A step moves each snake by one cell; `dt` is the real time that step stands for.

/** Order matters: d ^ 1 is the opposite direction, d ^ 2 the one mirrored along the diagonal. */
export const DIRS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
export const dirIndex = (x, y) => DIRS.findIndex((d) => d.x === x && d.y === y);

export const FLOOR = 0;
export const ICE = 1;
export const BELT = 2; // BELT + direction index

export const FOODS_PER_LEVEL = 5;
/** Classic speeds: cells per second at the start and at most, points per food. */
export const SPEEDS = {
  slow: { name: 'Langsam', base: 5.5, max: 10, points: 5 },
  normal: { name: 'Normal', base: 7.5, max: 13.5, points: 10 },
  fast: { name: 'Schnell', base: 10.5, max: 18, points: 15 },
};
const BONUS_TIME = 7;

/**
 * cfg: { cols, rows, flags: ['wrap' | 'light' | 'twin'], foods, rate,
 *        snakes: [{ ai: null | 'easy' | 'normal' | 'hard' }],
 *        rules: 'solo' | 'last' | 'harvest',
 *        classic?: key of SPEEDS, level?: see levels.js,
 *        arena?: 'blocks' | 'portals', turn?: shifts the start rows, 
 *        shrinkAt?: seconds until the walls close in ('last'), limit?: seconds ('harvest') }
 */
export function createSim(cfg, rng = Math.random) {
  const { cols, rows } = cfg;
  const N = cols * rows;
  const level = cfg.level || null;
  const classic = cfg.classic ? SPEEDS[cfg.classic] : null;
  const flags = new Set(cfg.flags || []);
  const wrap = flags.has('wrap');
  const twin = flags.has('twin');
  const baseRate = cfg.rate || classic?.base || 7;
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
    cols, rows, flags, wrap, level,
    rules: cfg.rules || 'solo',
    snakes: [],
    foods: [], // { id, x, y }
    bonus: null, // { x, y, until, total }
    walls: new Set(),
    pending: [], // announced walls { k, at }
    keys: [],
    doors: [], // { k, color, open }
    boxes: [],
    goals: [],
    gates: [], // { k, open }
    lostBoxes: [],
    mines: [],
    portals: [], // { k, to, color }
    movers: [], // { id, path, i, step, loop, len, every, movedAt }
    pistons: [], // { k, period, up, phase, state: 0 down, 1 warning, 2 up }
    hunter: null,
    floor: new Uint8Array(N),
    events: [],
    tick: 0,
    clock: 0,
    hold: 0,
    eaten: 0,
    speed: 1, // classic: speed level
    wallVersion: 0,
    bonusTaken: false,
    over: false,
    result: null, // 'dead' | 'win' | 'rival' | 'round'
    winner: -1,
    need: level?.need || 0,
  };

  let nextId = 1;
  let boxCooldown = 0;
  let orderAt = 0;
  let ring = 0;
  let nextRing = cfg.shrinkAt || 0;
  const emit = (type, data = {}) => sim.events.push({ type, ...data });
  const aliveSnakes = () => sim.snakes.filter((s) => s.alive);
  const headOf = (s) => K(s.cells[0].x, s.cells[0].y);

  /** Cells per second right now. */
  sim.rate = () => (classic ? Math.min(classic.max, classic.base * 1.065 ** (sim.speed - 1)) : baseRate);

  /* ---------------- occupancy ---------------- */

  const portalAt = (k) => sim.portals.find((p) => p.k === k);
  /** Cell reached by leaving k in direction d (through a portal if there is one), or -1. */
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
    for (const d of sim.doors) if (!d.open) m[d.k] = 1;
    for (const g of sim.gates) if (!g.open) m[g.k] = 1;
    for (const p of sim.mines) m[K(p.x, p.y)] = 1;
    for (const b of sim.boxes) m[K(b.x, b.y)] = 1;
    return m;
  }

  function occupiedMap() {
    const m = staticMap();
    for (const list of [sim.foods, sim.keys, sim.goals]) for (const o of list) m[K(o.x, o.y)] = 1;
    for (const list of [sim.portals, sim.pistons, sim.pending]) for (const o of list) m[o.k] = 1;
    for (const o of sim.movers) for (const k of moverCells(o)) m[k] = 1;
    if (sim.hunter) m[sim.hunter.k] = 1;
    if (sim.bonus) m[K(sim.bonus.x, sim.bonus.y)] = 1;
    for (const s of sim.snakes) for (const c of s.cells) m[K(c.x, c.y)] = 1;
    return m;
  }

  function flood(starts, blocked) {
    const seen = new Uint8Array(N);
    const queue = [...starts];
    for (const k of starts) seen[k] = 1;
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

  /** May a wall stand on k? It must not create a dead end, split the free area or crowd a portal. */
  function canBlock(k, extra = []) {
    const blocked = staticMap();
    for (const e of extra) blocked[e] = 1;
    if (blocked[k] && !extra.includes(k)) return false;
    blocked[k] = 1;
    const around = [];
    for (let d = 0; d < 4; d++) {
      const n = NB[k * 4 + d];
      if (n < 0) continue;
      if (portalAt(n)) return false;
      if (blocked[n]) continue;
      if (openNeighbours(n, blocked) < 2) return false;
      around.push(n);
    }
    if (around.length < 2) return true;
    const seen = flood([around[0]], blocked);
    return around.every((n) => seen[n]);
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

  const headDistance = (k) => Math.min(Infinity, ...aliveSnakes().map((s) => apart(PX(k), PY(k), s.cells[0].x, s.cells[0].y)));

  /** True if k lies straight ahead of a head: walls never appear there. */
  function inPath(k, reach) {
    return aliveSnakes().some((s) => {
      let c = headOf(s);
      const d = dirIndex(s.dir.x, s.dir.y);
      for (let i = 0; i < reach; i++) {
        c = NB[c * 4 + d];
        if (c < 0) return false;
        if (c === k) return true;
      }
      return false;
    });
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

  /* ---------------- food ---------------- */

  const item = (k, extra) => ({ id: nextId++, x: PX(k), y: PY(k), ...extra });

  /** A free cell the head can get to, not right in front of it. -1 if the board is full. */
  function freeSpot(distance) {
    const occ = occupiedMap();
    const heads = headKeys();
    const reach = flood(heads, staticMap());
    const body = staticMap();
    for (const s of sim.snakes) for (const c of s.cells) body[K(c.x, c.y)] = 1;
    const clear = flood(heads, body);
    for (const ok of [
      (k) => clear[k] && headDistance(k) >= distance,
      (k) => reach[k] && headDistance(k) >= 2,
      (k) => reach[k],
      () => !heads.length,
    ]) {
      const k = pick(occ, ok);
      if (k >= 0) return k;
    }
    return -1;
  }

  /** Levels: food comes up in the order the map names it, on the first spot that is free. */
  function refillLevelFood() {
    let want = (level.atOnce || 1) - sim.foods.length;
    if (sim.snakes.length === 1) want = Math.min(want, sim.need - sim.eaten - sim.foods.length);
    const order = level.apples;
    while (want > 0) {
      const occ = occupiedMap();
      let found = -1;
      for (let j = 0; j < order.length && found < 0; j++) if (!occ[order[(orderAt + j) % order.length]]) found = (orderAt + j) % order.length;
      if (found < 0) return;
      sim.foods.push(item(order[found]));
      orderAt = found + 1;
      want -= 1;
    }
  }

  function refill() {
    if (level) {
      refillLevelFood();
      refillBoxes();
      return;
    }
    while (sim.foods.length < (cfg.foods || 1)) {
      const k = freeSpot(3);
      if (k < 0) break;
      sim.foods.push(item(k));
    }
    if (!sim.foods.length && aliveSnakes().length) finish(solo ? 'win' : 'round');
  }

  /* ---------------- walls and portals ---------------- */

  /** Short walls, spread out so that every one keeps a free lane around it. */
  function addBlocks() {
    const shapes = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]]];
    const goal = Math.round(N / 26);
    let placed = 0;
    for (let tries = 0; tries < 300 && placed < goal; tries++) {
      const shape = shapes[rand(shapes.length)];
      const ox = 2 + rand(cols - 4);
      const oy = 2 + rand(rows - 4);
      if (shape.some(([x, y]) => ox + x > cols - 3 || oy + y > rows - 3)) continue;
      const cells = shape.map(([x, y]) => K(ox + x, oy + y));
      const occ = occupiedMap();
      const near = (k) => [...sim.walls].some((w) => Math.abs(PX(w) - PX(k)) <= 1 && Math.abs(PY(w) - PY(k)) <= 1);
      if (cells.some((k) => occ[k] || headDistance(k) < 4 || inPath(k, 9) || near(k)) || !cells.every((k) => canBlock(k, cells))) continue;
      for (const k of cells) sim.walls.add(k);
      placed++;
    }
  }

  function addPortals(color) {
    const safe = (k) => {
      if (headDistance(k) < 4 || inPath(k, 7)) return false;
      for (let d = 0; d < 4; d++) {
        const n = NB[k * 4 + d];
        if (n < 0 || sim.walls.has(n) || portalAt(n)) return false;
      }
      return true;
    };
    const a = pick(occupiedMap(), safe);
    const b = a < 0 ? -1 : pick(occupiedMap(), (k) => safe(k) && apart(PX(k), PY(k), PX(a), PY(a)) >= 6);
    if (b >= 0) sim.portals.push({ k: a, to: b, color }, { k: b, to: a, color });
  }

  function settlePending() {
    if (!sim.pending.length) return;
    const keep = [];
    for (const p of sim.pending) {
      if (sim.clock < p.at || sim.snakes.some((s) => s.cells.some((c) => K(c.x, c.y) === p.k))) {
        keep.push(p);
        continue;
      }
      sim.foods = sim.foods.filter((f) => K(f.x, f.y) !== p.k);
      const gate = portalAt(p.k);
      if (gate) sim.portals = sim.portals.filter((o) => o !== gate && o.k !== gate.to);
      sim.walls.add(p.k);
      sim.wallVersion++;
      emit('wall', { x: PX(p.k), y: PY(p.k) });
    }
    sim.pending = keep;
  }

  /** 'last': after a while the border closes in ring by ring, so no round lasts forever. */
  function shrink() {
    if (!cfg.shrinkAt || sim.clock < nextRing || ring * 2 >= Math.min(cols, rows) - 1) return;
    for (let y = ring; y < rows - ring; y++) {
      for (let x = ring; x < cols - ring; x++) {
        const edge = x === ring || y === ring || x === cols - 1 - ring || y === rows - 1 - ring;
        if (edge && !sim.walls.has(K(x, y))) sim.pending.push({ k: K(x, y), at: sim.clock + 2.6 });
      }
    }
    emit('shrink');
    ring += 1;
    nextRing = sim.clock + 7;
  }

  /* ---------------- boxes (levels) ---------------- */

  const permanent = (k) => k < 0 || sim.walls.has(k);

  /** Cells from which a lone box can still be pushed onto `goal`. */
  function aliveCells(goal) {
    const seen = new Uint8Array(N);
    const queue = [K(goal.x, goal.y)];
    seen[queue[0]] = 1;
    const bad = (k) => permanent(k) || Boolean(portalAt(k)) || sim.floor[k] >= BELT;
    for (let i = 0; i < queue.length; i++) {
      for (let d = 0; d < 4; d++) {
        const from = NB[queue[i] * 4 + (d ^ 1)];
        if (from < 0 || seen[from] || bad(from)) continue;
        if (permanent(NB[from * 4 + (d ^ 1)])) continue; // no room for the pushing head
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

  /** A wedged box is taken off the board and comes back where it stood at first. */
  function takeBack(box) {
    const i = sim.boxes.indexOf(box);
    if (i < 0) return;
    sim.boxes.splice(i, 1);
    boxCooldown = 6;
    sim.lostBoxes.push(box.home);
    emit('stuck', { x: box.x, y: box.y });
  }
  function validateBoxes() {
    if (!sim.boxes.length) return;
    const sets = sim.goals.map(aliveCells);
    for (const b of sim.boxes.slice()) if (!sets.some((s) => s[K(b.x, b.y)])) takeBack(b);
    for (const b of frozenBoxes()) takeBack(b);
  }
  function refillBoxes() {
    if (boxCooldown > 0 || !sim.lostBoxes.length) return;
    const home = sim.lostBoxes[0];
    if (occupiedMap()[home] || headDistance(home) < 3 || inPath(home, 4)) return;
    sim.lostBoxes.shift();
    sim.boxes.push(item(home, { home }));
  }

  /* ---------------- things that move by themselves (levels) ---------------- */

  const bodyAt = (k) => sim.snakes.some((s) => s.cells.some((c) => K(c.x, c.y) === k));
  const boxAt = (k) => sim.boxes.some((b) => K(b.x, b.y) === k);
  /** The cell a head is about to enter: obstacles give way there. */
  const headNext = (k) => aliveSnakes().some((s) => {
    const turn = s.queue.find((q) => q.x !== s.dir.x && q.x !== -s.dir.x) || s.dir;
    return NB[headOf(s) * 4 + dirIndex(turn.x, turn.y)] === k || NB[headOf(s) * 4 + dirIndex(s.dir.x, s.dir.y)] === k;
  });

  function moveMovers() {
    for (const m of sim.movers) {
      if (sim.tick % m.every !== 0) continue;
      const n = m.path.length;
      let { step } = m;
      let i = m.i + step;
      if (m.loop) i = (i + n) % n;
      else if (i < 0 || i >= n) {
        step = -step;
        i = m.i + step;
      }
      const k = m.path[i];
      m.from = moverCells(m);
      if (bodyAt(k) || headNext(k) || boxAt(k) || sim.hunter?.k === k) {
        if (!m.loop) m.step = -m.step; // blocked: turn back
        continue;
      }
      m.step = step;
      m.i = i;
      m.movedAt = sim.tick;
    }
  }

  function movePistons() {
    const warn = Math.max(4, Math.round(sim.rate() * 0.9));
    for (const m of sim.pistons) {
      const c = (sim.tick + m.phase) % m.period;
      const upAt = m.period - m.up;
      if (c === upAt) {
        m.state = bodyAt(m.k) || headNext(m.k) || boxAt(m.k) ? 0 : 2;
        if (m.state) emit('piston', { x: PX(m.k), y: PY(m.k) });
      } else if (c < upAt) m.state = c >= upAt - warn ? 1 : 0;
    }
  }

  function moveHunter() {
    const h = sim.hunter;
    if (!h) return null;
    if (h.stun > 0) {
      h.stun -= 1;
      return null;
    }
    const s = aliveSnakes()[0];
    if (!s || sim.tick % h.every !== 0) return null;
    // Distance field from the head; bodies and obstacles are walls for the hunter.
    const blocked = staticMap();
    for (const o of aliveSnakes()) o.cells.forEach((c, i) => i && (blocked[K(c.x, c.y)] = 1));
    for (const o of sim.movers) for (const k of moverCells(o)) blocked[k] = 1;
    for (const o of sim.pistons) if (o.state === 2) blocked[o.k] = 1;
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
    if (best < 0) return null;
    h.k = NB[h.k * 4 + best];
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
    const on = (o) => o.x === x && o.y === y;
    if (sim.walls.has(k)) return stop('wall');
    if (sim.doors.some((o) => o.k === k && !o.open)) return stop('door');
    if (sim.gates.some((o) => o.k === k && !o.open)) return stop('gate');
    if (sim.floor[k] >= BELT && sim.floor[k] - BELT === (d ^ 1)) return stop('belt');
    if (sim.movers.some((m) => moverCells(m).includes(k))) return stop('mover');
    if (sim.pistons.some((m) => m.k === k && m.state === 2)) return stop('piston');
    if (sim.hunter?.k === k) return stop('caught');
    if (sim.mines.some(on)) return stop('mine');
    const portal = portalAt(k);
    if (portal) {
      plan.k = portal.to;
      plan.portal = portal;
      return plan;
    }
    plan.food = sim.foods.find(on) || null;
    const box = sim.boxes.find(on);
    if (box) {
      const to = NB[k * 4 + d];
      const at = (p) => K(p.x, p.y) === to;
      const taken = permanent(to) || [sim.boxes, sim.foods, sim.keys, sim.mines].some((l) => l.some(at)) || portalAt(to) || sim.floor[to] >= BELT
        || (sim.bonus && at(sim.bonus)) || sim.doors.some((o) => o.k === to && !o.open) || sim.gates.some((o) => o.k === to && !o.open)
        || sim.movers.some((m) => moverCells(m).includes(to)) || sim.pistons.some((m) => m.k === to && m.state) || sim.hunter?.k === to;
      if (taken) return stop('box');
      plan.box = box;
      plan.boxTo = to;
    }
    return plan;
  }

  /** Bodies and heads: a tail that moves away this step is no obstacle. */
  function resolve(plans) {
    const vac = new Set();
    for (const p of plans) if (!p.blocked && !p.food && p.s.grow <= 0) vac.add(p.s.cells[p.s.cells.length - 1]);
    for (const p of plans) {
      if (p.blocked) continue;
      if (p.box && sim.snakes.some((o) => o.cells.some((c) => !vac.has(c) && K(c.x, c.y) === p.boxTo))) {
        p.blocked = 'box';
        continue;
      }
      const hit = aliveSnakes().find((o) => o.cells.some((c) => !vac.has(c) && K(c.x, c.y) === p.k));
      if (hit) p.blocked = hit === p.s ? 'self' : 'other';
    }
    for (const a of plans) {
      for (const b of plans) {
        if (a === b || a.blocked === 'border') continue;
        if (a.k === b.k) a.blocked = 'head';
        else if (b.box && b.boxTo === a.k && !a.blocked) a.blocked = 'box';
      }
    }
  }

  const ground = (s) => sim.floor[headOf(s)];

  /** Direction of the next step: belts and ice overrule the player, turns wait until solid ground. */
  function nextDir(s, consume) {
    const f = ground(s);
    if (f >= BELT) return DIRS[f - BELT];
    if (f === ICE) return s.dir;
    if (s.ai) return botDirection(s);
    const queue = consume ? s.queue : s.queue.slice();
    while (queue.length) {
      const q = queue.shift();
      if (q.x * s.dir.x + q.y * s.dir.y === 0) return q;
    }
    return s.dir;
  }

  /** Would the next step end the run? Grants a few milliseconds of grace. */
  sim.wouldCrash = (i) => {
    const s = sim.snakes[i];
    if (!s?.alive || sim.over || sim.hold > 0 || s.pendingSwap || s.ai) return false;
    const p = probe(s, nextDir(s, false));
    resolve([p]);
    return Boolean(p.blocked);
  };

  /** Head and tail change places (level 29, and turning round before the first step). */
  function reverse(s) {
    const old = s.cells;
    const n = old.length;
    s.cells = old.map((_, j) => {
      const link = j < n - 1 ? old[n - 2 - j] : old[0];
      return { x: old[n - 1 - j].x, y: old[n - 1 - j].y, dx: -link.dx, dy: -link.dy };
    });
    s.tail = null;
    s.queue = [];
    s.dir = { x: s.cells[0].dx, y: s.cells[0].dy };
    s.pendingSwap = false;
    const free = (dir) => {
      const p = probe(s, dir);
      resolve([p]);
      return !p.blocked;
    };
    if (!free(s.dir)) s.dir = [{ x: s.dir.y, y: s.dir.x }, { x: -s.dir.y, y: -s.dir.x }].find(free) || s.dir;
  }

  /* ---------------- bots ---------------- */

  const LAPSE = { easy: 0.12, normal: 0.05, hard: 0 };

  function botDirection(s) {
    const blocked = staticMap();
    for (const p of sim.pending) if (p.at - sim.clock < 1.2) blocked[p.k] = 1;
    for (const m of sim.movers) for (const k of moverCells(m)) blocked[k] = 1;
    for (const m of sim.pistons) if (m.state) blocked[m.k] = 1;
    for (const o of aliveSnakes()) o.cells.forEach((c, i) => i < o.cells.length - 1 && (blocked[K(c.x, c.y)] = 1));
    const targets = new Set([...sim.foods, ...sim.keys].map((f) => K(f.x, f.y)));
    const rivals = aliveSnakes().filter((o) => o !== s);
    const tail = s.cells[s.cells.length - 1];
    const options = [];
    for (const dir of DIRS) {
      if (dir.x === -s.dir.x && dir.y === -s.dir.y) continue;
      const p = probe(s, dir);
      resolve([p]);
      if (p.blocked || p.box || sim.pending.some((q) => q.k === p.k && q.at - sim.clock < 0.5)) continue;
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
    s.diedAt = sim.tick;
    s.crash = { reason, x: dir.x, y: dir.y };
    emit('crash', { x: s.cells[0].x, y: s.cells[0].y, reason, snake: s.index, dx: dir.x, dy: dir.y });
  }

  /** Every third segment of a crashed snake stays behind as food. */
  function dropFood(s) {
    const { cells } = s;
    s.cells = [];
    s.tail = null;
    const occ = occupiedMap();
    cells.forEach((c, i) => {
      if (i % 3 === 1 && !occ[K(c.x, c.y)] && sim.foods.length < 24) sim.foods.push(item(K(c.x, c.y)));
    });
  }

  function crashAll(dead) {
    for (const p of dead) kill(p.s, p.blocked, p.dir);
    if (solo) {
      if (sim.snakes[0].alive) dead.forEach((p) => dropFood(p.s)); // only the rival of a level is out
      else finish('dead');
      return;
    }
    for (const { s } of dead) {
      dropFood(s);
      if (sim.rules === 'harvest') {
        s.apples = Math.max(0, s.apples - 2);
        s.backAt = sim.clock + 1.6;
      }
    }
    if (sim.rules === 'last' && aliveSnakes().length <= 1) finish('round');
  }

  function finish(result) {
    sim.over = true;
    sim.result = result;
    if (result === 'win') emit('win');
  }

  /** Places of the round, ties share a place: [{ index, place, apples }]. */
  sim.ranking = () => {
    const key = (s) => (sim.rules === 'harvest' ? s.apples : (s.alive ? 1e6 : s.diedAt * 1000) + s.apples);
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
        cells: cells.map((k) => ({ x: PX(k), y: PY(k), dx: DIRS[d].x, dy: DIRS[d].y })),
      });
    }
  }

  /* ---------------- eating ---------------- */

  function gain(s, points, at, type) {
    s.score += points;
    emit(type, { ...at, points, snake: s.index });
  }

  function eat(s, food) {
    sim.foods = sim.foods.filter((f) => f !== food);
    s.grow += level?.grow || 1;
    s.apples += 1;
    if (s.index === 0 || !level) sim.eaten += 1;
    const at = { x: food.x, y: food.y };
    gain(s, classic ? classic.points : level ? 10 * level.world : 1, at, 'eat');
    if (level) hitHunter();
    if (twin && sim.eaten < sim.need) s.pendingSwap = true;
    if (!classic || sim.eaten % FOODS_PER_LEVEL) return;
    sim.speed += 1;
    emit('faster', at);
    const k = sim.bonus ? -1 : freeSpot(5);
    if (k >= 0) sim.bonus = item(k, { until: sim.clock + BONUS_TIME, total: BONUS_TIME });
  }

  function takeBonus(s) {
    const { x, y, until } = sim.bonus;
    // Classic: worth more the sooner it is taken, five foods at most.
    const points = classic ? classic.points * Math.max(1, Math.ceil(((until - sim.clock) / BONUS_TIME) * 5)) : 50 * level.world;
    sim.bonus = null;
    sim.bonusTaken = true;
    gain(s, points, { x, y }, 'bonus');
  }

  function hitHunter() {
    const h = sim.hunter;
    if (!h) return;
    h.hp -= 1;
    h.stun = level.hunter.stun ?? 10;
    const phase = Math.floor((h.max - h.hp) / Math.ceil(h.max / 3));
    if (phase !== h.phase) {
      h.phase = phase;
      h.every = Math.max(1, level.hunter.pace?.[Math.min(phase, level.hunter.pace.length - 1)] ?? h.every);
      if (h.hp > 0) emit('angry', { phase });
    }
    emit('hit', { x: PX(h.k), y: PY(h.k) });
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
      for (const s of swapping) {
        reverse(s);
        emit('swap', { x: s.cells[0].x, y: s.cells[0].y, snake: s.index });
      }
      sim.hold = Math.ceil(sim.rate() * 0.45);
      return;
    }
    sim.tick += 1;
    if (boxCooldown > 0) boxCooldown -= 1;
    if (sim.bonus?.until && sim.clock >= sim.bonus.until) sim.bonus = null;
    settlePending();
    shrink();
    respawn();
    moveMovers();
    movePistons();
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
    const dead = plans.filter((p) => p.blocked);
    if (dead.length) {
      crashAll(dead);
      if (sim.over) return;
      plans = plans.filter((p) => !p.blocked);
    }

    for (const p of plans) {
      const { s } = p;
      if (p.box) {
        Object.assign(p.box, { px: p.box.x, py: p.box.y, x: PX(p.boxTo), y: PY(p.boxTo), movedAt: sim.tick });
        emit('push', { x: p.box.x, y: p.box.y });
      }
      s.cells.unshift({ x: PX(p.k), y: PY(p.k), dx: s.dir.x, dy: s.dir.y });
      if (p.portal) emit('portal', { x: PX(p.k), y: PY(p.k), snake: s.index });
      if (p.food || s.grow > 0) {
        // The bite itself already lengthens the snake; eat() books one cell too many.
        s.grow -= 1;
        s.tail = null;
      } else s.tail = s.cells.pop();
      s.moved = true;
    }

    for (const p of plans) {
      const { s } = p;
      const head = s.cells[0];
      const at = (c) => c.x === head.x && c.y === head.y;
      const key = sim.keys.find(at);
      if (key) {
        sim.keys.splice(sim.keys.indexOf(key), 1);
        for (const o of sim.doors) if (o.color === key.color) o.open = true;
        emit('unlock', { x: head.x, y: head.y, color: key.color });
      }
      if (sim.bonus && s.index === 0 && at(sim.bonus)) takeBonus(s);
      if (p.food) eat(s, p.food);
      const goal = p.box ? sim.goals.findIndex((g) => g.x === p.box.x && g.y === p.box.y) : -1;
      if (goal >= 0) {
        sim.goals.splice(goal, 1);
        sim.boxes.splice(sim.boxes.indexOf(p.box), 1);
        boxCooldown = 4;
        gain(s, 20 * level.world, { x: p.box.x, y: p.box.y }, 'deliver');
        if (!sim.goals.length) {
          for (const g of sim.gates) g.open = true;
          emit('gate');
        }
      }
    }
    if (plans.some((p) => p.box)) validateBoxes();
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
    const done = sim.hunter ? sim.hunter.hp <= 0 : me.apples >= sim.need;
    if (!done || sim.goals.length) return false;
    finish('win');
    return true;
  }

  /* ---------------- input ---------------- */

  /** Queue a turn, two at most. Returns true if it was accepted. */
  sim.turn = (i, x, y) => {
    const s = sim.snakes[i];
    if (!s?.alive || sim.over || s.ai) return false;
    if (ground(s) !== FLOOR) {
      // no grip: only the last wish counts once there is ground again
      s.queue = [{ x, y }];
      return true;
    }
    // A full buffer lets the newest input replace the second turn.
    const full = s.queue.length >= 2;
    const ref = full ? s.queue[0] : s.queue[s.queue.length - 1] || s.dir;
    if (x * ref.x + y * ref.y !== 0) return false;
    s.queue[full ? 1 : s.queue.length] = { x, y };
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
    }
    if (probe(s, { x, y }).blocked) return false;
    s.dir = { x, y };
    s.queue = [];
    return true;
  };

  /* ---------------- set-up ---------------- */

  function makeSnake(index, hx, hy, d, ai, length = 3) {
    const v = DIRS[d];
    const cells = Array.from({ length }, (_, i) => ({ x: hx - v.x * i, y: hy - v.y * i, dx: v.x, dy: v.y }));
    return { index, cells, dir: { ...v }, queue: [], grow: 0, tail: null, alive: true, score: 0, apples: 0, ai: ai || null, moved: false, crash: null, diedAt: 0, backAt: 0 };
  }

  if (level) {
    for (const k of level.walls) sim.walls.add(k);
    sim.floor.set(level.floor);
    sim.doors = level.doors.map((o) => ({ ...o, open: false }));
    sim.gates = level.gates.map((k) => ({ k, open: false }));
    sim.portals = level.portals.map((o) => ({ ...o }));
    sim.keys = level.keys.map((o) => item(o.k, { color: o.color }));
    sim.mines = level.mines.map((k) => item(k));
    sim.goals = level.goals.map((k) => item(k));
    sim.boxes = level.boxes.map((k) => item(k, { home: k }));
    sim.movers = level.movers.map((m) => ({ id: nextId++, step: 1, movedAt: 0, ...m, path: m.path.slice() }));
    for (const m of sim.movers) m.from = moverCells(m);
    sim.pistons = level.pistons.map((m) => ({ ...m, state: 0 }));
    if (level.bonus >= 0) sim.bonus = item(level.bonus);
    if (level.hunter) {
      const h = level.hunter;
      sim.hunter = { k: h.k, from: h.k, every: h.pace?.[0] || 2, stun: h.wait ?? 8, hp: h.hp, max: h.hp, phase: 0, movedAt: 0 };
    }
    level.snakes.forEach((o, i) => sim.snakes.push(makeSnake(i, PX(o.k), PY(o.k), o.dir, i ? level.rival || 'normal' : cfg.snakes?.[0]?.ai)));
  } else {
    const list = cfg.snakes || [{ ai: null }];
    if (list.length === 1) sim.snakes.push(cols >= rows ? makeSnake(0, Math.floor(cols / 4) + 1, Math.floor(rows / 2), 0, list[0].ai) : makeSnake(0, Math.floor(cols / 2), rows - 1 - Math.floor(rows / 4), 3, list[0].ai));
    else {
      // one row each, alternating sides and facing inward, so nobody starts head to head
      const startX = Math.max(3, Math.floor(cols / 4));
      list.forEach((o, i) => {
        const j = (i + (cfg.turn || 0)) % list.length;
        const y = Math.floor(((j + 0.5) * rows) / list.length);
        sim.snakes.push(makeSnake(i, j % 2 ? cols - 1 - startX : startX, y, j % 2 ? 1 : 0, o.ai));
      });
    }
    if (cfg.arena === 'blocks') addBlocks();
    if (cfg.arena === 'portals') for (let i = 0; i < (N > 200 ? 2 : 1); i++) addPortals(i);
  }
  refill();
  sim.events = [];
  return sim;
}
