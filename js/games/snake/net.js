// Snapshots of a round for the guests, and a clock that keeps running in a background tab.
import { DIRS, dirIndex } from './sim.js';

/** Everything a guest needs to draw a round. Walls only travel when they changed (or `full`). */
export function packSim(sim, full, lastWalls) {
  const K = (o) => o.y * sim.cols + o.x;
  const cell = (c) => K(c) * 4 + dirIndex(c.dx, c.dy);
  const out = {
    t: sim.tick, c: Math.round(sim.clock * 100) / 100,
    s: sim.snakes.map((s) => [s.cells.map(cell), s.tail ? cell(s.tail) : -1, dirIndex(s.dir.x, s.dir.y), (s.alive ? 1 : 0) + (s.moved ? 2 : 0), s.apples]),
    f: sim.foods.map((f) => [f.id, K(f)]),
    v: sim.wallVersion,
  };
  if (sim.portals.length) out.o = sim.portals.map((p) => [p.k, p.to, p.color]);
  if (sim.pending.length) out.n = sim.pending.map((p) => p.k);
  if (full || lastWalls !== sim.wallVersion) out.w = [...sim.walls];
  return out;
}

/** `flip` mirrors the board along its diagonal: a phone held upright sees a wide board upright. */
export function unpackSim(d, cfg, old, flip = false) {
  const cols = flip ? cfg.rows : cfg.cols;
  const rows = flip ? cfg.cols : cfg.rows;
  const T = (k) => (flip ? (k % cfg.cols) * cfg.rows + Math.floor(k / cfg.cols) : k);
  const D = (i) => DIRS[flip ? i ^ 2 : i];
  const XY = (k) => ({ x: T(k) % cols, y: Math.floor(T(k) / cols) });
  const cell = (v) => ({ ...XY(Math.floor(v / 4)), dx: D(v & 3).x, dy: D(v & 3).y });
  const flags = new Set(cfg.flags);
  return {
    cols, rows, flags, wrap: flags.has('wrap'), rules: cfg.rules, tick: d.t, clock: d.c,
    snakes: d.s.map(([cells, tail, dir, bits, apples], index) => ({
      index, cells: cells.map(cell), tail: tail < 0 ? null : cell(tail), dir: { ...D(dir) }, queue: [], alive: Boolean(bits & 1), moved: Boolean(bits & 2), apples, crash: null,
    })),
    foods: d.f.map(([id, k]) => ({ id, ...XY(k) })),
    portals: (d.o || []).map(([k, to, color]) => ({ k: T(k), to: T(to), color })),
    pending: (d.n || []).map((k) => ({ k: T(k) })),
    walls: d.w ? new Set(d.w.map(T)) : old?.walls || new Set(),
    keys: [], doors: [], boxes: [], goals: [], gates: [], mines: [], movers: [], pistons: [], hunter: null, bonus: null, wallVersion: d.v, events: [],
  };
}

/** Events of a step in the same mirrored view. */
export const flipEvents = (list, flip) => (flip ? list.map((e) => ({ ...e, x: e.y, y: e.x, dx: e.dy, dy: e.dx })) : list);

/** Calls fn about 50 times a second, also while the tab is hidden (a worker keeps the beat). */
export function backgroundClock(fn) {
  let worker = null;
  let url = '';
  let timer = 0;
  try {
    url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),20)'], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = fn;
  } catch {
    timer = setInterval(fn, 20);
  }
  return () => {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    clearInterval(timer);
  };
}
