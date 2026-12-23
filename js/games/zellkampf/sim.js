// Rules of Cell Rush without any drawing: cells, food, thrown mass, spikes. Solo and host decide everything, a guest
// runs a mirror (net.js). Who is simulated in full and where bots appear: arena/welt.js.
import { World } from '../arena/welt.js';
import { Field } from '../arena/futter.js';
import { seeded } from '../arena/netz.js';
import { think, roam, persona } from './bots.js';
import { SKINS } from './skins.js';

export const TICK = 1 / 60;
export const START = 10;
export const HALF = 1750; // the world is fifty screen widths across for a new cell (one screen is about 70 units)
export const HALF_EMPTY = 420;
export const PIECES = 16;
export const SPLIT_FROM = 36;
export const EAT = 1.25; // so much heavier must the eater be
const FEED = 16; // mass a cell gives away
export const BLOB = 13; // mass that arrives
const SPIKE = 100;
const SPIKE_CELL = 62;
const SPIKE_BACK = 35;
const FEEDS = 7; // so many throws make a spike shoot a new one
const HUGE = 20000;
const EXTRA = 5000; // ids of spikes that were shot

export const radiusOf = (m) => 0.316 * Math.sqrt(m);
export const speedOf = (r) => 16 * Math.max(1, r) ** -0.44;
/** How much further one sees, from the sum of all radii. */
export const viewOf = (sum) => Math.min(3.4, Math.max(1, sum) ** 0.36);
const meltTime = (m) => Math.min(40, 14 + m * 0.02);

const SPEC = { half: HALF, empty: HALF_EMPTY, bots: 130, start: START, skins: SKINS.length, crowd: 17, round: false, fate: (i) => Math.round(9000 / (i + 1.4) ** 0.9) };

/** Thrown things slide and slow down: where are they after `age` seconds? A pure function, so nothing must be sent. */
export function slide(o, age, out) {
  const k = (1 - Math.exp(-3.2 * Math.max(0, age))) / 3.2;
  out[0] = o.x + o.vx * k;
  out[1] = o.y + o.vy * k;
  return out;
}

export class Sim extends World {
  constructor(cfg, { mirror = false } = {}) {
    super(cfg, mirror, SPEC);
    this.field = new Field({ seed: cfg.seed, half: HALF, chunk: 20, per: 17, groups: 1, spread: 3, back: 30, colours: 6 });
    this.blobs = new Map(); // thrown mass: slot -> { x, y, vx, vy, t, c, by }
    this.blobSlot = 0;
    // Spikes stand in a loose grid that follows from the seed; only what happens to them is remembered.
    const rand = seeded(cfg.seed + 77);
    const n = (this.sn = Math.ceil((HALF * 2) / SPIKE_CELL));
    this.spikes = Array.from({ length: n * n }, (_, i) => {
      const x = ((i % n) + 0.15 + rand() * 0.7) * SPIKE_CELL - HALF;
      const y = (Math.floor(i / n) + 0.15 + rand() * 0.7) * SPIKE_CELL - HALF;
      return { id: i, x, y, vx: 0, vy: 0, t: 0, fed: 0, back: rand() < 0.72 && Math.max(Math.abs(x), Math.abs(y)) < HALF - 8 ? 0 : 1e9, hit: 0 };
    });
    this.extra = new Map();
    this.extraId = 0;
    if (!mirror) this.settle();
  }

  blank() {
    return { eaten: [], ev: [] };
  }
  persona(s) {
    persona(this, s);
  }
  touches(s, x, y, room) {
    return Math.hypot(s.x - x, s.y - y) < s.span + room;
  }
  gap(s, x, y, best) {
    for (const c of s.cells) best = Math.min(best, Math.hypot(c.x - x, c.y - y) - c.r);
    return best;
  }

  add(props) {
    const s = {
      i: this.all.length, name: '', skin: 0, pid: null, bot: false, alive: false, life: 0, x: 0, y: 0, a: 0, go: 1, v: 0, mass: START, best: START, kills: 0, cells: [], r: 1, sum: 1, span: 1, nextId: 0,
      want: 0, feed: false, feedT: 0, shield: 0, hot: false, bornAt: 0, diedAt: 0, ...props,
    };
    this.all.push(s);
    return s;
  }

  cell(s, id, x, y, m) {
    // bx, by: the push of a split; sx, sy: what the picture still has to catch up; shown: drawn radius
    const c = { id, x, y, vx: 0, vy: 0, bx: 0, by: 0, m, r: radiusOf(m), melt: 0, sx: 0, sy: 0, shown: radiusOf(m), pulse: 0, seed: Math.random() * 50, s };
    s.cells.push(c);
    return c;
  }

  newId(s) {
    do s.nextId = (s.nextId + 1) % 90;
    while (s.cells.some((c) => c.id === s.nextId));
    return s.nextId;
  }

  setAlive(s, x, y, a, mass) {
    Object.assign(s, { alive: true, x, y, a, go: 1, cells: [], nextId: 0, best: mass, kills: 0, want: 0, feed: false, bornAt: this.t, prey: null, thinkT: 0 });
    this.cell(s, 0, x, y, mass);
    this.sum(s);
  }

  place(s, x, y, a) {
    for (const c of s.cells) c.x += x - s.x, c.y += y - s.y;
    s.a = a;
    this.sum(s);
  }

  sum(s) {
    let m = 0;
    let x = 0;
    let y = 0;
    s.r = s.sum = 0;
    for (const c of s.cells) {
      c.r = radiusOf(c.m);
      m += c.m;
      x += c.x * c.m;
      y += c.y * c.m;
      s.sum += c.r;
      if (c.r > s.r) s.r = c.r;
    }
    if (!m) return;
    s.mass = m;
    s.x = x / m;
    s.y = y / m;
    s.span = 0;
    for (const c of s.cells) s.span = Math.max(s.span, Math.hypot(c.x - s.x, c.y - s.y) + c.r);
    if (m > s.best) s.best = m;
  }

  kill(s, by) {
    if (!s.alive) return;
    s.alive = false;
    s.diedAt = this.t;
    s.killer = by ? by.name : '';
    if (by) by.kills++;
    this.emit(['k', s.i, by ? by.i : -1]);
  }

  /* ---- What a player does ---- */

  /** Every cell that is big enough throws half of itself forward. */
  split(s) {
    let done = false;
    for (const c of [...s.cells].sort((a, b) => b.m - a.m)) {
      if (s.cells.length >= PIECES || c.m < SPLIT_FROM) break;
      this.halve(s, c, c.m / 2, s.a, 62 + c.r * 3.2);
      done = true;
    }
    if (done) this.sum(s);
    return done;
  }

  halve(s, c, m, a, push) {
    c.m -= m;
    const n = this.cell(s, this.newId(s), c.x, c.y, m);
    c.r = radiusOf(c.m);
    Object.assign(n, { bx: Math.cos(a) * push, by: Math.sin(a) * push, vx: c.vx, vy: c.vy });
    c.melt = Math.max(c.melt, meltTime(c.m));
    n.melt = meltTime(c.m);
    c.pulse = n.pulse = 1;
    return n;
  }

  throwMass(s) {
    if (s.feedT > 0) return;
    s.feedT = 0.09;
    for (const c of s.cells) {
      if (c.m < SPLIT_FROM) continue;
      c.m -= FEED;
      const a = s.a + (this.rand() - 0.5) * 0.12;
      const b = { x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r, vx: Math.cos(a) * 66, vy: Math.sin(a) * 66, t: this.t, c: s.skin, by: s.i };
      this.blobSlot = (this.blobSlot + 1) % 1200;
      this.putBlob(this.blobSlot, b);
      this.emit(['b', this.blobSlot, ...[b.x, b.y, b.vx, b.vy].map((v) => Math.round(v * 10) / 10), b.c, b.by]);
    }
  }

  putBlob(slot, b) {
    this.blobs.set(slot, b);
  }

  /** Moves the cells of one player. Host and guest run exactly this, so a guest can move at once. */
  move(s, dt) {
    const reach = 7 + s.span * 1.7;
    const gx = s.x + Math.cos(s.a) * reach * s.go;
    const gy = s.y + Math.sin(s.a) * reach * s.go;
    const grip = Math.min(1, dt * 8);
    const fade = Math.exp(-3.2 * dt);
    const edge = this.R;
    for (const c of s.cells) {
      const dx = gx - c.x;
      const dy = gy - c.y;
      const d = Math.hypot(dx, dy) || 1;
      const v = speedOf(c.r) * Math.min(1, d / (c.r * 0.6 + 1.5));
      c.vx += ((dx / d) * v - c.vx) * grip;
      c.vy += ((dy / d) * v - c.vy) * grip;
      c.bx *= fade;
      c.by *= fade;
      const w = edge - c.r * 0.5;
      c.x = Math.max(-w, Math.min(w, c.x + (c.vx + c.bx) * dt));
      c.y = Math.max(-w, Math.min(w, c.y + (c.vy + c.by) * dt));
      if (c.melt > 0) c.melt = Math.max(0, c.melt - dt);
    }
    // Pieces of one player keep apart until they may melt together again.
    const l = s.cells;
    for (let i = 0; i < l.length; i++) {
      for (let j = i + 1; j < l.length; j++) {
        const a = l[i];
        const b = l[j];
        if (a.melt <= 0 && b.melt <= 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const deep = a.r + b.r - d;
        if (deep <= 0) continue;
        const flying = Math.hypot(a.bx, a.by) + Math.hypot(b.bx, b.by) > 26;
        const k = (deep / d) * (flying ? 0.05 : 0.32);
        const share = b.m / (a.m + b.m);
        a.x -= dx * k * share;
        a.y -= dy * k * share;
        b.x += dx * k * (1 - share);
        b.y += dy * k * (1 - share);
      }
    }
    this.sum(s);
  }

  /** Ready pieces that overlap become one; giants slowly lose mass and cannot grow without end. */
  settleCells(s, dt) {
    const l = s.cells;
    for (let i = 0; i < l.length; i++) {
      for (let j = l.length - 1; j > i; j--) {
        const a = l[i];
        const b = l[j];
        if (a.melt > 0 || b.melt > 0) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > Math.max(a.r, b.r) - Math.min(a.r, b.r) * 0.3) continue;
        const [big, small] = a.m >= b.m ? [a, b] : [b, a];
        big.m += small.m;
        big.pulse = 1;
        l.splice(l.indexOf(small), 1);
        if (small === a) {
          i--;
          break;
        }
      }
    }
    for (const c of [...l]) {
      if (c.m > 60) c.m -= c.m * 0.0019 * dt;
      if (c.m > HUGE && l.length < PIECES) this.halve(s, c, c.m / 2, this.rand() * 6.28, 50);
    }
    this.sum(s);
  }

  /* ---- Spikes ---- */

  /** Calls fn(spike, x, y, r) for the spikes around a point. */
  eachSpike(x0, y0, x1, y1, fn) {
    const { sn, t } = this;
    const at = (v) => Math.max(0, Math.min(sn - 1, Math.floor((v + HALF) / SPIKE_CELL)));
    for (let cy = at(y0 - 6); cy <= at(y1 + 6); cy++) {
      for (let cx = at(x0 - 6); cx <= at(x1 + 6); cx++) {
        const s = this.spikes[cy * sn + cx];
        if (s.back <= t) fn(s, s.x, s.y, radiusOf(SPIKE) * (1 + s.fed * 0.045));
      }
    }
    const p = [0, 0];
    for (const s of this.extra.values()) {
      slide(s, t - s.t, p);
      if (p[0] > x0 - 6 && p[0] < x1 + 6 && p[1] > y0 - 6 && p[1] < y1 + 6) fn(s, p[0], p[1], radiusOf(SPIKE) * (1 + s.fed * 0.045));
    }
  }

  spikeOf(id) {
    return id >= EXTRA ? this.extra.get(id) : this.spikes[id];
  }

  /** The spike is used up; one from the grid grows back later. */
  spikeGone(id, back) {
    if (id >= EXTRA) this.extra.delete(id);
    else Object.assign(this.spikes[id], { back, fed: 0 });
  }

  shootSpike(id, x, y, vx, vy, t) {
    this.extra.set(id, { id, x, y, vx, vy, t, fed: 0, back: 0, hit: 0 });
  }

  burst(s, c, spike) {
    c.m += SPIKE;
    const back = this.t + SPIKE_BACK;
    this.spikeGone(spike.id, back);
    this.emit(['t', spike.id, Math.round(back * 10) / 10, s.i, Math.round(c.x), Math.round(c.y)]);
    const n = PIECES - s.cells.length;
    // One big rest and a ring of small ones, the way a drop bursts.
    const a0 = this.rand() * 6.28;
    const small = Math.max(18, Math.min(c.m / (n + 1), c.m * 0.055));
    for (let k = 0; k < n && c.m > small + 18; k++) this.halve(s, c, small * (k < 2 ? 1.7 : 1), a0 + (k / n) * 6.28, 34 + c.r * 2.2 + this.rand() * 14);
  }

  /* ---- Meals ---- */

  graze(s, c) {
    const { field, t } = this;
    const reach = c.r + 0.25;
    field.each(c.x - reach, c.y - reach, c.x + reach, c.y + reach, t, (i) => {
      if ((field.x[i] - c.x) ** 2 + (field.y[i] - c.y) ** 2 > reach * reach) return;
      field.eat(i, t);
      c.m += 1;
      c.pulse = Math.min(1, c.pulse + 0.25 / c.r);
      this.news.eaten.push(i, s.i);
      this.events.push(['ate', s.i, field.x[i], field.y[i], 100 + field.c[i], 1]);
    });
  }

  meals() {
    const P = [0, 0];
    const list = [];
    for (const s of this.all) {
      if (!s.alive || !s.hot) continue;
      for (const c of [...s.cells]) {
        if ((this.tick + c.id) % 2) this.graze(s, c);
        list.push(c);
        if (c.m < SPIKE * 1.33) continue;
        this.eachSpike(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r, (k, x, y, r) => {
          if (Math.hypot(x - c.x, y - c.y) < c.r - r * 0.35 && c.m > SPIKE * 1.33 && !(s.shield > 0) && this.spikeOf(k.id) === k && k.back <= this.t) this.burst(s, c, k);
        });
      }
    }
    // Thrown mass: into a cell, or into a spike.
    for (const [slot, b] of this.blobs) {
      const age = this.t - b.t;
      if (age > 70) {
        this.blobs.delete(slot);
        continue;
      }
      slide(b, age, P);
      let to = null;
      for (const c of list) {
        if (c.m < BLOB * EAT || (c.s.i === b.by && age < 0.35) || Math.abs(c.x - P[0]) > c.r || Math.abs(c.y - P[1]) > c.r) continue;
        if (Math.hypot(c.x - P[0], c.y - P[1]) < c.r - 0.3) to = c;
      }
      if (to) {
        to.m += BLOB;
        to.pulse = 1;
        this.blobs.delete(slot);
        this.emit(['d', slot, to.s.i]);
        continue;
      }
      if (age > 1.6) continue;
      let hit = null;
      this.eachSpike(P[0], P[1], P[0], P[1], (k, x, y, r) => {
        if (Math.hypot(x - P[0], y - P[1]) < r + 0.6) hit = [k, x, y];
      });
      if (!hit) continue;
      this.blobs.delete(slot);
      this.emit(['d', slot, -1]);
      const [k, x, y] = hit;
      k.fed++;
      k.hit = this.t;
      if (k.fed >= FEEDS && this.extra.size < 40) {
        k.fed = 0;
        const l = Math.hypot(b.vx, b.vy) || 1;
        const id = EXTRA + (this.extraId = (this.extraId + 1) % 3000);
        const e = [id, x, y, (b.vx / l) * 105, (b.vy / l) * 105].map((v) => Math.round(v * 10) / 10);
        this.shootSpike(...e, this.t);
        this.emit(['x', ...e]);
      }
      this.emit(['f', k.id, k.fed]);
    }
    for (const [id, k] of this.extra) if (this.t - k.t > 120) this.extra.delete(id);

    // Cell against cell, sorted by their left edge.
    list.sort((a, b) => a.x - a.r - (b.x - b.r));
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.gone) continue;
      const right = a.x + a.r;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.x - b.r > right) break;
        if (b.gone || a.gone || a.s === b.s) continue;
        const [big, small] = a.m > b.m ? [a, b] : [b, a];
        if (big.m < small.m * EAT || small.s.shield > 0 || Math.hypot(a.x - b.x, a.y - b.y) > big.r - small.r * 0.35) continue;
        this.swallow(big, small);
      }
    }
  }

  swallow(big, small) {
    const s = small.s;
    big.m += small.m;
    big.pulse = 1;
    small.gone = true;
    s.cells.splice(s.cells.indexOf(small), 1);
    this.emit(['e', big.s.i, big.id, s.i, small.id, Math.round(small.x * 10) / 10, Math.round(small.y * 10) / 10, Math.round(small.m)]);
    if (s.cells.length) this.sum(s);
    else this.kill(s, big.s);
  }

  step(dt) {
    this.t += dt;
    this.tick++;
    this.tide(dt);
    this.lookout();
    for (const s of this.all) {
      if (!s.alive) continue;
      if (s.shield > 0) s.shield -= dt;
      if (s.feedT > 0) s.feedT -= dt;
      if (!s.hot) {
        if ((this.tick + s.i) % 6 === 0) roam(this, s, dt * 6);
        continue;
      }
      if (s.remote) s.remote(s, dt);
      else if (s.bot) think(this, s, dt);
      for (; s.want > 0; s.want--) this.split(s);
      if (s.feed) this.throwMass(s);
      this.move(s, dt);
      this.settleCells(s, dt);
    }
    this.meals();
    this.crowd(dt);
  }
}
