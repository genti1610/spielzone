// What both big arenas have in common: a huge world with far more inhabitants than a machine could simulate in full.
// Only those near a person ("hot") get the real rules; the rest roam, grow and die in coarse steps. Distant bots are
// brought into the neighbourhood of people, always outside of what they can see, so there is company everywhere.
import { seeded } from './netz.js';
import { namePool } from './namen.js';

const TAU = Math.PI * 2;

export class World {
  /**
   * spec: { half, empty: size without bots, bots: how many, fate(i): mass a bot grows to, start, skins: how many,
   *         crowd: how many near a person, round }
   * A game adds: add(props), setAlive(s, x, y, a, mass, bend), kill(s, by), touches(s, x, y, room) -> maybe near,
   * gap(s, x, y, best) -> distance to the outline capped at best, persona(s), place(s, x, y, a)
   */
  constructor(cfg, mirror, spec) {
    Object.assign(this, { cfg, mirror, spec, t: 0, now: 0, tick: 0, crowdT: 0, me: null, all: [], events: [] });
    this.rand = seeded(cfg.seed);
    this.name = namePool(this.rand);
    this.bots = cfg.bots !== 0;
    this.R = this.goalR = this.bots ? spec.half : spec.empty;
    this.watch = []; // where people look: { x, y, view, s }
    this.eye = { x: 0, y: 0, view: 60, s: null }; // the camera while nobody plays on this machine
    this.news = this.blank();
  }

  /** The bots of the first minute, some of them grown up already. */
  settle() {
    for (let i = 0; i < this.spec.bots; i++) {
      const s = this.add({ bot: true, fate: this.spec.fate(i) });
      if (this.bots) this.hatchBot(s, i < 30 ? s.fate * (0.75 + this.rand() * 0.25) : Math.min(s.fate, this.spec.start + this.rand() ** 2 * 400));
    }
  }

  emit(e) {
    this.events.push(e);
    this.news.ev.push(e);
  }

  inside(x, y, margin = 0) {
    return (this.spec.round ? Math.hypot(x, y) : Math.max(Math.abs(x), Math.abs(y))) < this.R - margin;
  }

  /* ---- Coming and going ---- */

  /** A person starts, or starts again. */
  enter(s, name, skin) {
    s.name = name;
    s.skin = skin;
    const p = this.birthplace(s);
    s.life++;
    this.setAlive(s, p.x, p.y, this.rand() * TAU, this.spec.start);
    s.shield = 3.5;
    this.emit(['s', s.i]);
  }

  /** Small and new, but not alone: near the others, with a big one about a screen away. */
  birthplace(me) {
    const people = this.all.filter((s) => s.pid && s !== me && s.alive);
    let hub = people.length ? people[Math.floor(this.rand() * people.length)] : null;
    if (!hub && this.bots) hub = this.eye;
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = this.rand() * TAU;
      const d = hub ? 50 + this.rand() * 90 : Math.sqrt(this.rand()) * this.goalR * 0.6;
      const x = (hub ? hub.x : 0) + Math.cos(a) * d;
      const y = (hub ? hub.y : 0) + Math.sin(a) * d;
      if (!this.inside(x, y, 60 + this.R - Math.min(this.R, this.goalR))) continue;
      let room = 40;
      for (const o of this.all) if (o.alive && this.touches(o, x, y, room)) room = this.gap(o, x, y, room);
      if (!best || room > best.room) best = { x, y, room };
      if (room >= 40) break;
    }
    return best || { x: 0, y: 0 };
  }

  hatchBot(s, mass) {
    const w = this.rand() * TAU;
    const d = Math.sqrt(this.rand()) * (this.R - 160);
    s.life++;
    s.name = this.name((n) => this.all.some((o) => o !== s && o.alive && o.name === n));
    s.skin = Math.floor(this.rand() * this.spec.skins);
    this.setAlive(s, Math.cos(w) * d, Math.sin(w) * d, this.rand() * TAU, mass, 0.7);
    s.kills = Math.floor((mass / 260) * this.rand());
    this.persona(s);
    s.hot = false;
  }

  setBots(on) {
    this.bots = on;
    this.goalR = on ? this.spec.half : this.spec.empty;
    for (const s of this.all) {
      if (!s.bot || s.pid) continue;
      if (!on) this.kill(s, null);
      else if (!s.alive) this.hatchBot(s, Math.min(s.fate, 20 + this.rand() * 500));
    }
  }

  /** The border moves when the bots come or go. */
  tide(dt) {
    if (this.R !== this.goalR) this.R += Math.max(-26 * dt, Math.min(60 * dt, this.goalR - this.R));
  }

  /** Who is near enough to a person to be simulated in full? */
  lookout() {
    if (this.tick % 10 !== 1) return;
    this.watch = [];
    for (const s of this.all) if (s.pid && s.life && (s.alive || this.t - s.diedAt < 60)) this.watch.push({ x: s.x, y: s.y, view: s.view || 60, s });
    if (!this.me?.alive) this.watch.push(this.eye);
    for (const s of this.all) if (s.alive) s.hot = Boolean(s.pid) || this.watch.some((w) => this.touches(s, w.x, w.y, w.view + 60));
  }

  crowd(dt) {
    if ((this.crowdT -= dt) > 0) return;
    this.crowdT = 0.4;
    const { all, rand, spec } = this;
    if (this.bots) {
      for (const s of all) if (s.bot && !s.pid && !s.alive && this.t - s.diedAt > 1.5 + (s.i % 5)) this.hatchBot(s, Math.min(s.fate, spec.start + rand() ** 2 * 260));
    }
    for (const s of all) {
      if (!s.away || this.t - s.away < 60) continue;
      // Nobody came back: the figure becomes one of the bots, or goes with them.
      Object.assign(s, { away: 0, pid: null, fate: s.mass });
      if (!this.bots) this.kill(s, null);
    }
    const order = this.board();
    order.forEach((s, i) => (s.rank = i + 1));
    if (!this.bots) return;
    const spare = order.filter((s) => s.bot && !s.pid && !s.hot && s.rank > 10);
    for (const w of this.watch) {
      const range = w.view * 1.5 + 95;
      const mass = w.s?.alive ? w.s.mass : 200;
      const isBig = (s) => s.mass > mass * 3 + 150;
      let small = 0;
      let big = 0;
      for (const s of order) {
        if (s === w.s || Math.hypot(s.x - w.x, s.y - w.y) > range) continue;
        if (isBig(s)) big++;
        else small++;
      }
      const wantBig = big < 4;
      if (small + big >= spec.crowd && big >= 3) continue;
      const list = spare.filter((s) => isBig(s) === wantBig);
      const s = (list.length ? list : spare)[Math.floor(rand() * (list.length || spare.length))];
      if (!s) continue;
      const a = rand() * TAU;
      const d = w.view * 1.15 + 14 + rand() * 45;
      const x = w.x + Math.cos(a) * d;
      const y = w.y + Math.sin(a) * d;
      if (!this.inside(x, y, 50) || this.watch.some((o) => Math.hypot(o.x - x, o.y - y) < o.view * 1.1 + 8 + (s.r || 0))) continue;
      const room = 12 + (s.r || 0);
      if (all.some((o) => o !== s && o.alive && this.touches(o, x, y, room) && this.gap(o, x, y, room) < room)) continue;
      s.life++;
      this.place(s, x, y, a + Math.PI + (rand() - 0.5) * 1.6);
      spare.splice(spare.indexOf(s), 1);
    }
  }

  /** Everybody alive, the biggest first. */
  board() {
    return this.all.filter((s) => s.alive).sort((a, b) => b.mass - a.mass);
  }

  /**
   * For ranking and minimap, everybody gets the same: n = alive, R = size of the world, r = first ten [name, mass, id],
   * p = people [id, rank, mass, kills, x, y], g = the giants [x, y].
   */
  table() {
    if (this.mirror) return this.view;
    const order = this.board();
    order.forEach((s, i) => (s.rank = i + 1));
    return {
      n: order.length, R: this.goalR,
      r: order.slice(0, 10).map((s) => [s.name, Math.floor(s.mass), s.pid || 0]),
      p: order.filter((s) => s.pid).map((s) => [s.pid, s.rank, Math.floor(s.mass), s.kills, Math.round(s.x), Math.round(s.y)]),
      g: order.slice(0, 10).map((s) => [Math.round(s.x), Math.round(s.y)]),
    };
  }
}

/** Whom does the camera follow while nobody plays on this machine? */
export function star(sim) {
  if (sim.mirror) return sim.all[sim.view.star]?.alive ? sim.all[sim.view.star] : sim.all.find((s) => s.alive) || null;
  const { eye } = sim;
  if (!eye.s?.alive && !(eye.s && sim.t - eye.s.diedAt < 1.5)) {
    const list = sim.board();
    eye.s = list.slice(2, 30).find((s) => Math.hypot(s.x, s.y) < sim.R * 0.6) || list[0] || null;
  }
  return eye.s;
}
