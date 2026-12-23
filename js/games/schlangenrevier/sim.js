// Rules of Serpent Ring without any drawing. Everybody runs this class: solo and host decide everything, a guest runs
// a mirror of it (net.js). Who is simulated in full and where bots appear: arena/welt.js.
import { wrapAngle, roughly } from '../arena/netz.js';
import { World } from '../arena/welt.js';
import { Field, Drops, valueCode, valueOf } from '../arena/futter.js';
import { think, roam, persona } from './bots.js';
import { SKINS } from './skins.js';

export const TICK = 1 / 60;
export const START = 10;
export const WORLD = 2250; // radius: fifty screen widths across for a new snake (one screen is about 90 units)
export const WORLD_EMPTY = 620; // without bots the arena closes in, or nobody would ever meet
export const SPEED = 13.5;
export const BOOST = 30;
export const BOTS = 150;
export const BOOST_MIN = 11;
const TAU = Math.PI * 2;
const STEP = 0.5;

export const radiusOf = (m) => Math.min(5.4, (Math.max(m, 4) / 10) ** 0.21);
export const lengthOf = (m) => Math.min(620, 14 * (Math.max(m, 4) / 10) ** 0.53);
/** How much further a longer snake sees. */
export const viewOf = (m) => Math.min(2.35, (Math.max(m, 10) / 10) ** 0.11);
export const turnOf = (r) => SPEED / (2.3 * r + 0.75);

/** The way a head took: points every STEP units, so "x units behind the head" is a simple lookup. */
export class Trail {
  constructor() {
    this.size(64);
    this.n = 0;
    this.i = 0;
    this.hx = 0;
    this.hy = 0;
    this.frac = 0;
  }

  size(cap) {
    const { x, y, n, i, mask } = this;
    this.x = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.mask = cap - 1;
    if (!x) return;
    for (let k = 0; k < n; k++) {
      this.x[n - 1 - k] = x[(i - k) & mask];
      this.y[n - 1 - k] = y[(i - k) & mask];
    }
    this.i = n - 1;
  }

  /** Room for a body of this length. */
  fit(len) {
    if (len / STEP + 24 > this.mask) this.size((this.mask + 1) * 2), this.fit(len);
  }

  put(x, y) {
    this.i = (this.i + 1) & this.mask;
    this.x[this.i] = x;
    this.y[this.i] = y;
    if (this.n <= this.mask) this.n++;
  }

  /** A body that has always been here, laid out in gentle bends behind the head. */
  start(x, y, a, len, bend = 0, phase = 0) {
    this.n = 0;
    this.fit(len);
    const pts = [];
    let px = x;
    let py = y;
    for (let d = 0; d < len + 4; d += STEP) {
      pts.push(px, py);
      const b = a + bend * (Math.sin(d * 0.045 + phase) - Math.sin(phase));
      px -= Math.cos(b) * STEP;
      py -= Math.sin(b) * STEP;
    }
    for (let k = pts.length - 2; k >= 0; k -= 2) this.put(pts[k], pts[k + 1]);
    this.hx = x;
    this.hy = y;
    this.frac = 0;
  }

  move(x, y) {
    let px = this.x[this.i];
    let py = this.y[this.i];
    let d = Math.hypot(x - px, y - py);
    while (d >= STEP) {
      px += ((x - px) / d) * STEP;
      py += ((y - py) / d) * STEP;
      this.put(px, py);
      d = Math.hypot(x - px, y - py);
    }
    this.hx = x;
    this.hy = y;
    this.frac = d;
  }

  /** Point d units behind the head into out[0], out[1]. */
  at(d, out) {
    if (d <= this.frac) {
      const f = this.frac > 0 ? d / this.frac : 0;
      out[0] = this.hx + (this.x[this.i] - this.hx) * f;
      out[1] = this.hy + (this.y[this.i] - this.hy) * f;
      return;
    }
    const k = (d - this.frac) / STEP;
    const a = Math.min(this.n - 1, Math.floor(k));
    const b = Math.min(this.n - 1, a + 1);
    const f = k - Math.floor(k);
    const p = (this.i - a) & this.mask;
    const q = (this.i - b) & this.mask;
    out[0] = this.x[p] + (this.x[q] - this.x[p]) * f;
    out[1] = this.y[p] + (this.y[q] - this.y[p]) * f;
  }
}

/** Half width of the body d units behind the head. */
export const girth = (s, d) => s.r * Math.min(1, 0.28 + ((s.len - d) / (s.r * 9)) * 0.72);

/**
 * Smallest gap between a point and the body of o, capped at `best`. A body is as long as the way it took, so from a
 * point `gap` away one can skip that far along it: a handful of steps instead of a thousand.
 */
export function gapTo(o, x, y, best, from = 0) {
  const t = o.trail;
  for (let d = from; d <= o.len; ) {
    const k = (t.i - Math.min(t.n - 1, Math.max(0, Math.round((d - t.frac) / STEP)))) & t.mask;
    const gap = Math.hypot(t.x[k] - x, t.y[k] - y) - girth(o, d);
    if (gap < best) {
      best = gap;
      if (best <= 0) return best;
    }
    d += Math.max(STEP, gap - best);
  }
  return best;
}

const SPEC = { half: WORLD, empty: WORLD_EMPTY, bots: BOTS, start: START, skins: SKINS.length, crowd: 17, round: true, fate: (i) => Math.round(13000 / (i + 1.4) ** 0.93) };

export class Sim extends World {
  /** cfg: { seed, bots } */
  constructor(cfg, { mirror = false } = {}) {
    super(cfg, mirror, SPEC);
    this.field = new Field({ seed: cfg.seed, half: WORLD, chunk: 30, per: 36, groups: 3, spread: 3.4, back: 40, colours: 6, values: [1, 1, 1, 1, 2, 2, 3], inside: (x, y) => x * x + y * y < (WORLD - 4) ** 2 });
    this.drops = new Drops(50);
    if (!mirror) this.settle();
  }

  get snakes() {
    return this.all;
  }
  blank() {
    return { eaten: [], add: [], del: [], ev: [] };
  }
  persona(s) {
    persona(this, s);
  }
  touches(s, x, y, room) {
    return this.inBox(s, x, y, room);
  }
  gap(s, x, y, best) {
    return gapTo(s, x, y, best);
  }

  add(props) {
    const s = {
      i: this.snakes.length, name: '', skin: 0, pid: null, bot: false, alive: false, life: 0, x: 0, y: 0, a: 0, v: SPEED, mass: START, body: START, r: 1, len: 14, trail: new Trail(), odo: 0,
      kills: 0, best: START, want: null, turn: 0, turbo: false, boosting: false, spent: 0, dropT: 0, shield: 0, hot: false, box: [0, 0, 0, 0], boxT: 0, bornAt: 0, diedAt: 0, ...props,
    };
    this.snakes.push(s);
    return s;
  }

  /* ---- Coming and going ---- */

  setAlive(s, x, y, a, mass, bend = 0) {
    Object.assign(s, { alive: true, x, y, a, mass, body: mass, best: mass, v: SPEED, want: a, turn: 0, turbo: false, boosting: false, spent: 0, odo: 0, kills: 0, bornAt: this.t, boxT: 0, goal: null, prey: null, thinkT: 0 });
    this.shape(s);
    s.trail.start(x, y, a, s.len, bend, this.rand() * 6);
    this.bound(s);
  }

  shape(s) {
    s.r = radiusOf(s.body);
    s.len = lengthOf(s.body);
    s.trail.fit(s.len);
  }

  /** Moves a distant bot: head first towards the person, the body outside of the picture. */
  place(s, x, y, a) {
    Object.assign(s, { x, y, a, want: a });
    s.trail.start(x, y, a, s.len, 0.35, this.rand() * 6);
    this.bound(s);
  }

  kill(s, by) {
    if (!s.alive) return;
    s.alive = false;
    s.diedAt = this.t;
    s.boosting = false;
    s.killer = by ? by.name : '';
    if (by) by.kills++;
    this.emit(['k', s.i, by ? by.i : -1]);
    if (!s.hot) return;
    const n = Math.max(8, Math.min(240, Math.round(s.len / (0.95 + s.r * 0.3))));
    const v = (s.mass * 0.65) / n;
    const p = [0, 0];
    for (let k = 0; k < n; k++) {
      s.trail.at(((k + this.rand()) / n) * s.len, p);
      const a = this.rand() * TAU;
      const d = Math.sqrt(this.rand()) * s.r * 1.15;
      this.drop(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, v * (0.7 + this.rand() * 0.6), s.skin);
    }
  }

  /** Rounded to what fits into a message, so that host and guests hold the same pieces. */
  drop(x, y, v, c) {
    if (Math.hypot(x, y) > this.R - 1) return;
    this.news.add.push(this.drops.put(roughly(x), roughly(y), valueOf(valueCode(v)), c, this.t));
  }

  /* ---- Geometry ---- */

  bound(s) {
    const t = s.trail;
    const b = s.box;
    b[0] = b[2] = s.x;
    b[1] = b[3] = s.y;
    const n = Math.min(t.n, Math.ceil(s.len / STEP));
    const hop = Math.max(1, Math.floor((s.r * 3) / STEP));
    for (let k = 0; k < n; k += hop) {
      const j = (t.i - k) & t.mask;
      if (t.x[j] < b[0]) b[0] = t.x[j];
      if (t.x[j] > b[2]) b[2] = t.x[j];
      if (t.y[j] < b[1]) b[1] = t.y[j];
      if (t.y[j] > b[3]) b[3] = t.y[j];
    }
    const pad = s.r * 4 + 5;
    b[0] -= pad;
    b[1] -= pad;
    b[2] += pad;
    b[3] += pad;
  }

  inBox(s, x, y, room = 0) {
    const b = s.box;
    return x > b[0] - room && x < b[2] + room && y > b[1] - room && y < b[3] + room;
  }

  /** Whose body does the head of s touch? */
  bodyHit(s, slack = 0) {
    const x = s.x + Math.cos(s.a) * s.r * 0.75;
    const y = s.y + Math.sin(s.a) * s.r * 0.75;
    const reach = s.r * 0.42 - slack;
    for (const o of this.snakes) {
      if (o === s || !o.alive || !this.inBox(o, x, y, reach) || o.shield > 0) continue;
      // What the person could not see yet does not count.
      const unseen = s.seenT ? o.v * Math.max(0, this.t - s.seenT) : 0;
      if (gapTo(o, x, y, 99, unseen) < reach) return o;
    }
    return null;
  }

  /* ---- Moving ---- */

  move(s, dt) {
    s.boosting = s.turbo && s.mass > BOOST_MIN;
    const goal = s.boosting ? BOOST : SPEED;
    s.v += (goal - s.v) * Math.min(1, dt * 9);
    const w = turnOf(s.r) * (s.v > SPEED ? 1 + ((s.v - SPEED) / (BOOST - SPEED)) * 0.35 : 1) * dt;
    if (s.turn) s.a = wrapAngle(s.a + s.turn * w);
    else if (s.want !== null) s.a = wrapAngle(s.a + Math.max(-w, Math.min(w, wrapAngle(s.want - s.a))));
    s.x += Math.cos(s.a) * s.v * dt;
    s.y += Math.sin(s.a) * s.v * dt;
    s.odo += s.v * dt;
    s.trail.move(s.x, s.y);
  }

  burn(s, dt) {
    if (!s.boosting) return;
    const cost = Math.min(s.mass - START, (2.4 + s.mass * 0.007) * dt);
    s.mass -= cost;
    s.spent += cost;
    s.dropT += dt;
    if (s.dropT < 0.17 || s.spent < 0.45) return;
    const p = [0, 0];
    s.trail.at(s.len, p);
    this.drop(p[0] + (this.rand() - 0.5) * s.r, p[1] + (this.rand() - 0.5) * s.r, s.spent * 0.85, s.skin);
    s.spent = 0;
    s.dropT = 0;
  }

  reach(s) {
    return s.r * 1.25 + 1.5;
  }

  eat(s) {
    const reach = this.reach(s);
    const x = s.x + Math.cos(s.a) * s.r * 0.7;
    const y = s.y + Math.sin(s.a) * s.r * 0.7;
    const { field, drops } = this;
    field.each(x - reach, y - reach, x + reach, y + reach, this.t, (i) => {
      if ((field.x[i] - x) ** 2 + (field.y[i] - y) ** 2 > reach * reach) return;
      field.eat(i, this.t);
      s.mass += field.v[i] * 0.4;
      this.news.eaten.push(i, s.i);
      this.events.push(['ate', s.i, field.x[i], field.y[i], 100 + field.c[i], field.v[i]]);
    });
    drops.each(x - reach, y - reach, x + reach, y + reach, (i) => {
      if ((drops.x[i] - x) ** 2 + (drops.y[i] - y) ** 2 > reach * reach || drops.t[i] > this.t - 0.25) return;
      s.mass += drops.v[i];
      this.news.del.push(i, s.i);
      this.events.push(['ate', s.i, drops.x[i], drops.y[i], drops.c[i], drops.v[i]]);
      drops.remove(i);
    });
    s.best = Math.max(s.best, s.mass);
  }

  /** The body follows the mass smoothly. */
  grow(s, dt) {
    s.body += (s.mass - s.body) * Math.min(1, dt * 2.5);
    this.shape(s);
  }

  step(dt) {
    this.t += dt;
    this.tick++;
    this.tide(dt);
    this.lookout();
    const { snakes } = this;
    for (const s of snakes) {
      if (!s.alive) continue;
      if (s.shield > 0) s.shield -= dt;
      if (!s.hot) {
        if ((this.tick + s.i) % 6 === 0) roam(this, s, dt * 6);
        continue;
      }
      if (s.remote) s.remote(s, dt);
      else {
        if (s.bot) think(this, s, dt);
        this.move(s, dt);
      }
      this.burn(s, dt);
      this.eat(s);
      this.grow(s, dt);
      if ((s.boxT -= dt) <= 0) {
        s.boxT = 0.13;
        this.bound(s);
      }
    }
    const dead = [];
    for (const s of snakes) {
      if (!s.alive || !s.hot) continue;
      if (Math.hypot(s.x, s.y) + s.r * 0.5 > this.R) dead.push([s, null]);
      else if (!(s.shield > 0)) {
        const o = this.bodyHit(s);
        if (o) dead.push([s, o]);
      }
    }
    for (const [s, o] of dead) this.kill(s, o);
    this.drops.expire(this.t);
    this.crowd(dt);
  }
}
