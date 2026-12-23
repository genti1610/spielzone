// Online part of Schlangenrevier. A body is just the way its head took, so whoever steers draws the exact path at
// once and reports it; the host checks speed and place, decides crashes, meals and rings, and passes heads on.
import { u, pos, spot, ang, ms, Reader, Stream, wrapAngle } from '../arena/netz.js';
import { Sim, TICK, START, lengthOf } from './sim.js';
import { think } from './bots.js';

export const SNAP_MS = 77;
const SAMPLE = 2000 / 60; // every second step
const TOP = 22; // units per second: turbo plus the strongest current

const orbText = (o) => u(o.slot, 2) + spot(o.x) + spot(o.y) + u(o.c * 2 + o.rich) + u(o.v * 5);
const readOrb = (sim, r) => {
  const slot = r.u(2);
  const x = r.spot();
  const y = r.spot();
  const c = r.u();
  sim.addOrb(x, y, r.u() / 5, c >> 1, c & 1, slot);
};

export class Host {
  constructor(sim) {
    this.sim = sim;
    this.drivers = new Map();
    for (const s of sim.snakes) if (s.pid && s !== sim.me) this.attach(s);
  }

  attach(s) {
    const d = { s, stream: new Stream(67), life: -1, budget: 4, dry: 0, fixes: 0 };
    this.drivers.set(s.pid, d);
    s.bot = false;
    s.remote = (snake, dt) => this.drive(d, dt);
    return d;
  }

  /** Somebody (re)joins the running round. */
  join(person, meta) {
    let s = this.sim.snakes.find((o) => o.pid === person.id);
    if (!s) {
      s = this.sim.addActor(meta);
      this.sim.emit(['n', meta, s.i]);
      if (this.sim.rules.noRespawn) s.diedAt = this.sim.t;
      else this.sim.spawn(s, START);
    }
    this.attach(s);
  }

  /** Gone or asleep: the snake goes on by itself until the person is back. */
  leave(pid) {
    const d = this.drivers.get(pid);
    if (!d) return;
    d.s.remote = null;
    d.s.bot = true;
    d.s.persona = 'scheu';
    d.s.seenT = 0;
    this.drivers.delete(pid);
  }

  input(pid, text) {
    const d = this.drivers.get(pid);
    if (!d || typeof text !== 'string' || text.length > 60) return;
    const r = new Reader(text);
    const life = r.u();
    const t = r.u(5);
    const seen = r.u(5);
    const turbo = r.u() === 1;
    if (life !== d.s.life % 90 || !d.s.alive) return;
    if (d.life !== life) {
      d.life = life;
      d.stream.reset();
    }
    const list = [];
    while (r.left >= 8) list.push([r.pos(), r.pos(), r.ang()]);
    if (!list.length || list.some((e) => e.some((v) => !Number.isFinite(v))) || !Number.isFinite(t)) return;
    for (let i = list.length - 1; i >= 0; i--) d.stream.push(t - i * SAMPLE, { x: list[i][0], y: list[i][1], a: list[i][2], turbo, seen }, this.sim.now, i === 0);
  }

  drive(d, dt) {
    const s = d.s;
    const sim = this.sim;
    if (d.life !== s.life % 90) {
      // Freshly hatched and the person has not moved yet.
      d.dry += dt;
      if (d.dry > 2.5) think(sim, s, dt), sim.move(s, dt);
      return;
    }
    const st = d.stream;
    st.step(sim.now, dt);
    if (st.at - st.newest > 1500) {
      think(sim, s, dt);
      sim.move(s, dt);
      return;
    }
    d.dry = 0;
    const p = sampleHead(st, st.at);
    if (!p) return;
    d.budget = Math.min(6, d.budget + TOP * (s.meta.speed || 1) * dt);
    let dx = p.x - s.x;
    let dy = p.y - s.y;
    let go = Math.hypot(dx, dy);
    if (go > d.budget) {
      dx *= d.budget / go;
      dy *= d.budget / go;
      go = d.budget;
      d.fixes++;
    }
    d.budget -= go;
    s.x += dx;
    s.y += dy;
    s.a = p.a;
    s.v = go / dt;
    s.turbo = p.turbo;
    s.boosting = p.turbo && !sim.rules.noTurbo && (s.blitz > 0 || s.mass > 21);
    s.seenT = Math.max(sim.t - 0.7, Math.min(sim.t, p.seen / 1000));
    s.trail.move(s.x, s.y);
    s.odo += go;
  }

  snap() {
    const { sim } = this;
    let text = ms(sim.t * 1000);
    const crown = sim.cfg.board === 'crown';
    for (const s of sim.snakes) {
      if (!s.alive) continue;
      const bits = (s.boosting ? 1 : 0) + (s.shield > 0 ? 2 : 0) + (s.magnet > 0 ? 4 : 0) + (s.blitz > 0 ? 8 : 0) + (s.double > 0 ? 16 : 0) + (s.stunned > 0 ? 32 : 0);
      text += u(s.i) + u(s.life % 90) + pos(s.x) + pos(s.y) + ang(s.a) + u(s.mass * 2, 2) + u(bits) + (crown ? u(s.crown * 10, 2) : '');
    }
    return text;
  }

  /** What must arrive: balls, items, crashes. Null when nothing happened. */
  news() {
    const n = this.sim.news;
    if (!n.add.length && !n.del.length && !n.ev.length) return null;
    const add = n.add.filter((o) => this.sim.orbs[o.slot] === o);
    // A slot can be emptied and filled again between two messages, so removals come first.
    const out = { t: Math.round(this.sim.t * 1000), a: add.map(orbText).join(''), d: n.del.map(([slot, by]) => u(slot, 2) + u(by + 1)).join('') };
    if (n.ev.length) out.e = n.ev;
    this.sim.news = { add: [], del: [], ev: [] };
    return out;
  }

  get urgent() {
    return this.sim.news.ev.some((e) => 'ksbxhc'.includes(e[0]));
  }

  full() {
    const { sim } = this;
    const P = [0, 0];
    return {
      cfg: sim.cfg, t: Math.round(sim.t * 1000), hold: sim.hold, wave: sim.wave,
      s: sim.snakes.map((s) => {
        let way = '';
        if (s.alive) for (let d = 0; d < s.len + 3; d += 1.2) way += (s.trail.at(d, P), spot(P[0]) + spot(P[1]));
        return [s.meta, s.life, s.alive ? 1 : 0, s.x, s.y, s.a, s.mass, s.kills, s.crown, s.order, s.keep || 0, way].map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
      }),
      o: sim.orbs.filter(Boolean).map(orbText).join(''),
      i: sim.items.map((i) => [i.id, i.kind, i.x, i.y]), r: sim.rollers,
    };
  }
}

/** Head of a stream at time t: a smooth curve between samples, a short arc past the end. */
function sampleHead(stream, t) {
  const p = stream.around(t);
  if (!p) return null;
  const [a, b, f] = p;
  if (b) {
    const A = a.data;
    const B = b.data;
    const span = (b.t - a.t) / 1000;
    const len = Math.hypot(B.x - A.x, B.y - A.y);
    const turn = wrapAngle(B.a - A.a);
    // Hermite with the chord length as speed: exact on straight lines, round in bends.
    const k = span < 0.4 && len < 4 && f <= 1 ? len : 0;
    const f2 = f * f;
    const f3 = f2 * f;
    const h1 = f3 - 2 * f2 + f;
    const h2 = f3 - f2;
    const s = 3 * f2 - 2 * f3;
    const w = k ? s : f;
    return { ...B, x: A.x + (B.x - A.x) * w + k * (Math.cos(A.a) * h1 + Math.cos(B.a) * h2), y: A.y + (B.y - A.y) * w + k * (Math.sin(A.a) * h1 + Math.sin(B.a) * h2), a: wrapAngle(A.a + turn * f) };
  }
  const A = a.data;
  const l = stream.list;
  const q = l[l.length - 2];
  if (!q || f <= 0) return A;
  const span = a.t - q.t;
  const v = Math.min(0.022, Math.hypot(A.x - q.data.x, A.y - q.data.y) / span);
  const w = wrapAngle(A.a - q.data.a) / span;
  const go = Math.min(f, 140) + Math.max(0, Math.min(140, f - 140)) * 0.4;
  const mid = A.a + (w * go) / 2;
  return { ...A, x: A.x + Math.cos(mid) * v * go, y: A.y + Math.sin(mid) * v * go, a: A.a + w * go };
}

export class Mirror {
  constructor(full, selfId) {
    this.selfId = selfId;
    this.stream = new Stream(SNAP_MS);
    this.queue = [];
    this.clock = 0;
    this.acc = 0;
    this.samples = [];
    this.load(full);
  }

  load(d) {
    const sim = (this.sim = new Sim({ ...d.cfg, actors: d.s.map((e) => e[0]) }, { mirror: true }));
    sim.t = d.t / 1000;
    sim.hold = d.hold;
    sim.wave = d.wave;
    sim.meIndex = Math.max(0, sim.snakes.findIndex((s) => s.pid === this.selfId));
    d.s.forEach(([, life, alive, x, y, a, mass, kills, crown, order, keep, way], i) => {
      const s = sim.snakes[i];
      Object.assign(s, { life, mass, kills, crown, order, keep });
      if (!alive) return;
      sim.setAlive(s, life, x, y, a, mass);
      const r = new Reader(way);
      const pts = [];
      while (r.left >= 4) pts.push([r.spot(), r.spot()]);
      if (pts.length > 2) {
        s.trail.n = 0;
        const last = pts.pop();
        s.trail.put(...last);
        for (const p of pts.reverse()) s.trail.move(...p);
        s.trail.move(x, y);
      }
      s.hostMass = mass;
      sim.shape(s);
    });
    const r = new Reader(d.o);
    while (r.left >= 8) readOrb(sim, r);
    for (const [id, kind, x, y] of d.i) sim.addItem(kind, x, y, id);
    sim.rollers = d.r;
    sim.events = [];
    this.me = sim.me;
  }

  onSnap(text, now) {
    const r = new Reader(text);
    const t = r.u(5);
    // During the countdown the clock of the round stands still, that would confuse the playback.
    if (!Number.isFinite(t) || this.sim.hold > 0.02) return;
    const crown = this.sim.cfg.board === 'crown';
    const map = new Map();
    while (r.left >= 13) {
      const i = r.u();
      map.set(i, { life: r.u(), x: r.pos(), y: r.pos(), a: r.ang(), mass: r.u(2) / 2, bits: r.u(), crown: crown ? r.u(2) / 10 : 0 });
    }
    this.stream.push(t, map, now);
  }

  onNews(d) {
    if (!d || !Number.isFinite(d.t)) return;
    // The own hatching and crash count at once, everything else when the picture gets there.
    for (const e of d.e || []) {
      if ((e[0] === 's' || e[0] === 'k') && e[1] === this.me.i) {
        this.event(e);
        e.done = true;
      } else if (e[0] === 'c' || e[0] === 'x') {
        this.event(e);
        e.done = true;
      }
    }
    this.queue.push(d);
  }

  event(e) {
    const { sim } = this;
    const s = sim.snakes[e[1]];
    if (e[0] === 's' && s) {
      if (s.alive && s.life === e[2]) return;
      s.hostMass = e[6];
      sim.setAlive(s, e[2], e[3], e[4], e[5], e[6]);
      s.ex = s.ey = 0;
      s.shield = s.bot ? 1.2 : 3;
      if (s === this.me) this.samples.length = 0;
    } else if (e[0] === 'k' && s) {
      s.alive = false;
      s.diedAt = sim.t;
      s.order = sim.deaths = (sim.deaths || 0) + 1;
      s.keep = sim.cfg.keep ? Math.max(START, e[4] * sim.cfg.keep) : START;
      if (sim.snakes[e[2]]) sim.snakes[e[2]].kills++;
    } else if (e[0] === 'b' && s) s.loops++;
    else if (e[0] === 'n') sim.snakes[e[2]] || sim.addActor(e[1]);
    else if (e[0] === 'i') sim.addItem(e[2], e[3], e[4], e[1]);
    else if (e[0] === 't') {
      sim.items = sim.items.filter((i) => i.id !== e[1]);
      if (s) sim.applyItem(s, e[3]);
    } else if (e[0] === 'r') sim.startRoller(e[1], e[1]);
    else if (e[0] === 'c') sim.hold = e[1];
    else if (e[0] === 'x') sim.over = { won: true };
    sim.events.push(e);
  }

  apply(d) {
    const { sim } = this;
    const del = new Reader(d.d || '');
    while (del.left >= 3) {
      const slot = del.u(2);
      const by = del.u() - 1;
      const o = sim.orbs[slot];
      if (o && !o.hide && by >= 0) sim.events.push(['ate', by, o.v, o.c, o.x, o.y]);
      sim.dropOrb(slot);
    }
    const add = new Reader(d.a || '');
    while (add.left >= 8) readOrb(sim, add);
    for (const e of d.e || []) if (!e.done) this.event(e);
  }

  /** One drawn frame. `steer(me)` sets target angle and turbo of the own snake. */
  frame(now, dt, steer, auto) {
    const { sim, stream, me } = this;
    if (sim.hold > 0) sim.hold = Math.max(0.01, sim.hold - dt);
    const from = stream.at;
    if (stream.step(now, dt)) {
      const parts = Math.max(1, Math.min(12, Math.ceil((stream.at - from) / 30)));
      const start = stream.at - from > 600 || !from ? stream.at : from;
      for (let k = 1; k <= parts; k++) this.others(start + ((stream.at - start) * k) / parts, dt / parts);
      sim.t = stream.at / 1000;
      while (this.queue.length && (this.queue[0].t <= stream.at || this.queue.length > 30)) this.apply(this.queue.shift());
    }
    sim.R = sim.limit();
    if (sim.zone) {
      const inZone = sim.snakes.filter((s) => s.alive && Math.hypot(s.x - sim.zone.x, s.y - sim.zone.y) < sim.zone.r);
      sim.zoneBy = inZone.length === 1 ? inZone[0].i : inZone.length ? -2 : -1;
    }
    for (const s of sim.snakes) {
      if (!s.alive) continue;
      s.best = Math.max(s.best, s.mass);
      if (s !== me) sim.shape(s);
      for (const k of ['shield', 'magnet', 'blitz', 'double', 'stunned']) if (s[k] > 0) s[k] -= dt;
    }
    this.acc = Math.min(0.25, this.acc + dt);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.clock += TICK * 1000;
      if (me.alive && !(sim.hold > 0.02) && !sim.over) this.drive(steer, auto);
    }
    for (const o of sim.orbs) if (o && o.hide) o.hide = Math.max(0, o.hide - dt);
    for (const s of sim.snakes) if (s.alive) sim.eat(s, dt);
  }

  drive(steer, auto) {
    const { sim, me } = this;
    if (auto) think(sim, me, TICK);
    else steer(me);
    me.mass += ((me.hostMass ?? me.mass) - me.mass) * 0.08;
    // Bumped into something on this screen: wait a moment for the host instead of sliding through.
    const hit = sim.bodyHit(me, -0.12) || (me.shield <= 0 && Math.hypot(me.x, me.y) + me.r * 0.6 > sim.R + 0.1);
    if (hit && !me.waited) me.waited = 0.01;
    if (me.waited > 0) {
      me.waited += TICK;
      if (me.waited < 0.45) {
        sim.shape(me);
        this.sample(me);
        return;
      }
      if (!hit) me.waited = 0;
    }
    sim.move(me, TICK);
    sim.shape(me);
    this.sample(me);
  }

  sample(me) {
    this.odd = !this.odd;
    if (this.odd) return;
    this.samples.unshift([this.clock, me.x, me.y, me.a]);
    if (this.samples.length > 3) this.samples.length = 3;
  }

  report() {
    const { me, samples } = this;
    if (!me.alive || !samples.length || this.sent === samples[0]) return null;
    this.sent = samples[0];
    return u(me.life % 90) + ms(samples[0][0]) + ms(Math.max(0, this.stream.at)) + u(me.boosting ? 1 : 0) + samples.map((s) => pos(s[1]) + pos(s[2]) + ang(s[3])).join('');
  }

  others(t, dt) {
    const p = this.stream.around(t);
    if (!p) return;
    const [a, b, f] = p;
    const { sim, me } = this;
    for (const s of sim.snakes) {
      const A = a.data.get(s.i);
      const B = b?.data.get(s.i);
      const now = B || A;
      // Normally hatching and bursting arrive as news; if one got lost, the snapshots put it right.
      if (now ? !s.alive || now.life !== s.life % 90 : s.alive && !A) {
        s.odd = (s.odd || 0) + dt;
        if (s.odd > 0.7) {
          s.odd = 0;
          if (now) sim.setAlive(s, now.life, now.x, now.y, now.a, (s.hostMass = now.mass));
          else s.alive = false;
        }
        continue;
      }
      s.odd = 0;
      if (!now || !s.alive) continue;
      const mass = A && B ? A.mass + (B.mass - A.mass) * Math.min(1, f) : now.mass;
      s.crown = now.crown;
      const bits = now.bits;
      s.boostSeen = bits & 1;
      s.shield = bits & 2 ? Math.max(s.shield, 0.12) : Math.min(s.shield, 0.12);
      s.magnet = bits & 4 ? Math.max(s.magnet, 0.12) : 0;
      s.blitz = bits & 8 ? Math.max(s.blitz, 0.12) : 0;
      s.double = bits & 16 ? Math.max(s.double, 0.12) : 0;
      s.stunned = bits & 32 ? 0.12 : 0;
      if (s === me) {
        s.hostMass = now.mass;
        continue;
      }
      s.mass = mass;
      s.boosting = Boolean(bits & 1);
      if (!A) continue;
      const list = (this.view ||= { at: 0, list: [], around: Stream.prototype.around });
      list.list = [];
      const l = this.stream.list;
      const i = l.indexOf(a);
      if (!b && i > 0 && l[i - 1].data.has(s.i)) list.list.push({ t: l[i - 1].t, data: l[i - 1].data.get(s.i) });
      list.list.push({ t: a.t, data: A });
      if (B && B.life === A.life) list.list.push({ t: b.t, data: B });
      const h = sampleHead(list, t);
      // Guessed past the end and a little off: keep the picture, fade the difference out.
      if (s.guess && b) {
        s.ex = s.x - h.x;
        s.ey = s.y - h.y;
        if (Math.hypot(s.ex, s.ey) > 3) s.ex = s.ey = 0;
      }
      s.guess = !b;
      const fade = Math.exp(-11 * dt);
      s.ex = (s.ex || 0) * fade;
      s.ey = (s.ey || 0) * fade;
      const x = h.x + s.ex;
      const y = h.y + s.ey;
      const go = Math.hypot(x - s.x, y - s.y);
      if (go > 6) s.trail.start(x, y, h.a, lengthOf(s.mass) + 4);
      s.v = dt > 0 ? go / dt : s.v;
      s.x = x;
      s.y = y;
      s.a = wrapAngle(h.a);
      s.odo += go;
      s.trail.move(x, y);
    }
  }
}
