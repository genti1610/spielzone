// Online part of Serpent Ring. A body is just the way its head took, so whoever steers draws the exact path at once and
// reports it; the host checks speed and place and decides crashes and meals. A snake that comes into view arrives once
// with its whole trail, from then on its head is enough. How messages are put together: arena/post.js.
import { u, pos, spot, ang, ms, Reader, Stream, wrapAngle } from '../arena/netz.js';
import { Host as Post, Mirror as Mail } from '../arena/post.js';
import { valueCode, valueOf } from '../arena/futter.js';
import { Sim, TICK, BOOST, BOOST_MIN } from './sim.js';
import { think } from './bots.js';

const SAMPLE = 2000 / 60; // every second step
const TOP = BOOST + 3;
const FINE = 0.055;
const HOP = 2.3;

const dropText = (d, i) => u(i, 2) + spot(d.x[i]) + spot(d.y[i]) + u(d.c[i]) + u(valueCode(d.v[i]));

/** A trail as a start and small differences, two characters for every 2.3 units. */
function wayText(s) {
  const P = [0, 0];
  let x = s.x;
  let y = s.y;
  let text = pos(x) + pos(y);
  for (let d = HOP; d < s.len + HOP; d += HOP) {
    s.trail.at(d, P);
    const a = Math.max(0, Math.min(91, Math.round((P[0] - x) / FINE + 45)));
    const b = Math.max(0, Math.min(91, Math.round((P[1] - y) / FINE + 45)));
    x += (a - 45) * FINE;
    y += (b - 45) * FINE;
    text += u(a) + u(b);
  }
  return text;
}

export class Host extends Post {
  driver() {
    return { budget: 4 };
  }

  input(pid, text) {
    const d = this.drivers.get(pid);
    if (!d || typeof text !== 'string' || text.length > 60) return;
    const r = new Reader(text);
    const life = r.u();
    const t = r.u(5);
    const seen = r.u(5);
    const turbo = r.u() === 1;
    const view = r.u() * 3;
    if (life !== d.s.life % 90 || !d.s.alive) return;
    if (d.life !== life) {
      d.life = life;
      d.stream.reset();
    }
    const list = [];
    while (r.left >= 8) list.push([r.pos(), r.pos(), r.ang()]);
    if (!list.length || list.some((e) => e.some((v) => !Number.isFinite(v))) || !Number.isFinite(t) || !Number.isFinite(seen)) return;
    if (view >= 24) d.s.view = Math.min(260, view);
    for (let i = list.length - 1; i >= 0; i--) d.stream.push(t - i * SAMPLE, { x: list[i][0], y: list[i][1], a: list[i][2], turbo, seen }, this.sim.now, i === 0);
  }

  drive(d, dt) {
    const s = d.s;
    const sim = this.sim;
    if (d.life !== s.life % 90) {
      d.dry += dt; // just started and nothing heard yet
      if (d.dry > 3) think(sim, s, dt), sim.move(s, dt);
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
    d.budget = Math.min(8, d.budget + TOP * dt);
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
    s.boosting = p.turbo && s.mass > BOOST_MIN;
    s.seenT = Math.max(sim.t - 0.7, Math.min(sim.t, p.seen / 1000));
    s.trail.move(s.x, s.y);
    s.odo += go;
  }

  card(s) {
    return [s.i, s.life % 90, s.name, s.skin, s.pid || 0, Math.round(s.mass * 10) / 10, s.kills, Math.round(s.a * 1000) / 1000, s.shield > 0 ? Math.round(s.shield * 10) / 10 : 0, wayText(s)];
  }

  line(s) {
    return u(s.i, 2) + u(s.life % 90) + pos(s.x) + pos(s.y) + ang(s.a) + u(s.mass * 4, 3) + u((s.boosting ? 1 : 0) + (s.shield > 0 ? 2 : 0));
  }

  pack(news, d) {
    const { drops } = this.sim;
    if (news.eaten.length) d.e = this.eatenText(news);
    let del = '';
    for (let k = 0; k < news.del.length; k += 2) del += u(news.del[k], 2) + u(news.del[k + 1], 2);
    const add = news.add.filter((i) => drops.v[i]).map((i) => dropText(drops, i)).join('');
    if (del) d.d = del;
    if (add) d.a = add;
  }

  extras(parts) {
    const { drops, t } = this.sim;
    let a = '';
    for (let i = 0; i < drops.v.length; i++) if (drops.v[i]) a += dropText(drops, i) + u(t - drops.t[i]);
    for (let k = 0; k < a.length; k += 31500) parts.push({ a: a.slice(k, k + 31500) });
  }
}

/** Head of a stream at time t: a smooth curve between samples, a short arc past the end. */
export function sampleHead(stream, t) {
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
    const k = span < 0.4 && len < 13 && f <= 1 ? len : 0;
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
  const v = Math.min(TOP / 1000, Math.hypot(A.x - q.data.x, A.y - q.data.y) / span);
  const w = wrapAngle(A.a - q.data.a) / span;
  const go = Math.min(f, 140) + Math.max(0, Math.min(140, f - 140)) * 0.4;
  const mid = A.a + (w * go) / 2;
  return { ...A, x: A.x + Math.cos(mid) * v * go, y: A.y + Math.sin(mid) * v * go, a: A.a + w * go };
}

export class Mirror extends Mail {
  constructor(first, selfId) {
    super(first, selfId, Sim);
    for (const card of first.h) this.show(card);
    this.sim.events = [];
  }

  more(d) {
    super.more(d);
    if (d.a) this.addDrops(d.a, true);
  }

  addDrops(text, aged) {
    const { drops, t } = this.sim;
    const r = new Reader(text);
    while (r.left >= (aged ? 9 : 8)) {
      const i = r.u(2);
      const x = r.spot();
      const y = r.spot();
      const c = r.u();
      const v = valueOf(r.u());
      drops.put(x, y, v, c, t - (aged ? r.u() : 0), i);
    }
  }

  show([i, life, name, skin, pid, mass, kills, a, shield, way]) {
    const { sim } = this;
    const s = this.figure(i);
    const r = new Reader(way);
    let x = r.pos();
    let y = r.pos();
    const pts = [[x, y]];
    while (r.left >= 2) pts.push([(x += (r.u() - 45) * FINE), (y += (r.u() - 45) * FINE)]);
    Object.assign(s, { name, skin, pid: pid || null, life });
    sim.setAlive(s, pts[0][0], pts[0][1], a, mass);
    Object.assign(s, { hot: true, kills, shield, hostMass: mass, smooth: pid !== this.selfId, ex: 0, ey: 0, waited: 0, guess: false });
    s.trail.n = 0;
    s.trail.put(...pts.pop());
    for (const p of pts.reverse()) s.trail.move(...p);
    sim.bound(s);
    if (pid === this.selfId) {
      sim.me = s;
      this.samples.length = 0;
      sim.events.push(['s', i]);
    }
  }

  read(r) {
    const map = new Map();
    while (r.left >= 15) map.set(r.u(2), { life: r.u(), x: r.pos(), y: r.pos(), a: r.ang(), mass: r.u(3) / 4, bits: r.u() });
    return map;
  }

  unpack(d) {
    const { sim } = this;
    const { drops } = sim;
    if (d.a) this.addDrops(d.a, false);
    if (!d.d) return;
    const r = new Reader(d.d);
    while (r.left >= 4) {
      const i = r.u(2);
      const by = r.u(2);
      if (drops.v[i] && drops.hide[i] <= sim.t) sim.events.push(['ate', by, drops.x[i], drops.y[i], drops.c[i], drops.v[i]]);
      drops.remove(i);
    }
  }

  /** One drawn frame. `steer(me)` sets the wanted direction and the boost of the own snake. */
  frame(now, dt, steer, auto) {
    const { sim, stream } = this;
    const from = stream.at;
    if (stream.step(now, dt)) {
      const parts = Math.max(1, Math.min(12, Math.ceil((stream.at - from) / 30)));
      const start = stream.at - from > 600 || !from ? stream.at : from;
      for (let k = 1; k <= parts; k++) this.others(start + ((stream.at - start) * k) / parts, dt / parts);
      this.catchUp();
    }
    sim.tide(dt);
    sim.drops.expire(sim.t);
    const { me } = sim;
    for (const s of sim.snakes) {
      if (!s.alive) continue;
      s.best = Math.max(s.best, s.mass);
      if (s !== me) sim.grow(s, dt);
      if ((s.boxT -= dt) <= 0) {
        s.boxT = 0.13;
        sim.bound(s);
      }
      if (s.shield > 0) s.shield -= dt;
    }
    this.acc = Math.min(0.25, this.acc + dt);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.clock += TICK * 1000;
      if (me?.alive) this.drive(steer, auto);
    }
  }

  drive(steer, auto) {
    const { sim } = this;
    const { me } = sim;
    if (auto) think(sim, me, TICK);
    else steer(me);
    me.mass += ((me.hostMass ?? me.mass) - me.mass) * 0.15;
    // Bumped into something on this screen: wait a moment for the host instead of sliding through.
    const hit = me.shield <= 0 && (sim.bodyHit(me, 0.1) || Math.hypot(me.x, me.y) + me.r * 0.5 > sim.R + 0.1);
    if (hit && !me.waited) me.waited = 0.01;
    if (me.waited > 0) {
      me.waited += TICK;
      if (me.waited < 0.45) {
        this.sample(me);
        return;
      }
      if (!hit) me.waited = 0;
    }
    sim.move(me, TICK);
    sim.grow(me, TICK);
    this.taste(me);
    this.sample(me);
  }

  /** Food vanishes at once on the own screen; if the host disagrees it is back after a second. */
  taste(me) {
    const { sim } = this;
    const { field, drops } = sim;
    const reach = sim.reach(me);
    const x = me.x + Math.cos(me.a) * me.r * 0.7;
    const y = me.y + Math.sin(me.a) * me.r * 0.7;
    field.each(x - reach, y - reach, x + reach, y + reach, sim.t, (i) => {
      if ((field.x[i] - x) ** 2 + (field.y[i] - y) ** 2 > reach * reach) return;
      field.gone[i] = sim.t + 1;
      sim.events.push(['ate', me.i, field.x[i], field.y[i], 100 + field.c[i], field.v[i]]);
    });
    drops.each(x - reach, y - reach, x + reach, y + reach, (i) => {
      if ((drops.x[i] - x) ** 2 + (drops.y[i] - y) ** 2 > reach * reach || drops.t[i] > sim.t - 0.25 || drops.hide[i] > sim.t) return;
      drops.hide[i] = sim.t + 1;
      sim.events.push(['ate', me.i, drops.x[i], drops.y[i], drops.c[i], drops.v[i]]);
    });
  }

  sample(me) {
    this.odd = !this.odd;
    if (this.odd) return;
    this.samples.unshift([this.clock, me.x, me.y, me.a]);
    if (this.samples.length > 3) this.samples.length = 3;
  }

  report(view) {
    const { samples } = this;
    const { me } = this.sim;
    if (!me?.alive || !samples.length || this.sent === samples[0]) return null;
    this.sent = samples[0];
    return u(me.life % 90) + ms(samples[0][0]) + ms(Math.max(0, this.stream.at)) + u(me.boosting ? 1 : 0) + u(view / 3) + samples.map((s) => pos(s[1]) + pos(s[2]) + ang(s[3])).join('');
  }

  others(t, dt) {
    const p = this.stream.around(t);
    if (!p) return;
    const [a, b, f] = p;
    const { sim } = this;
    const { me } = sim;
    for (const s of sim.snakes) {
      if (!s.alive) continue;
      const A = a.data.get(s.i);
      const B = b?.data.get(s.i);
      const now = B || A;
      if (!now || now.life !== s.life % 90) {
        this.missing(s, dt);
        continue;
      }
      s.odd = 0;
      s.shield = now.bits & 2 ? Math.max(s.shield, 0.12) : Math.min(s.shield, 0.12);
      if (s === me) {
        s.hostMass = now.mass;
        continue;
      }
      s.mass = A && B ? A.mass + (B.mass - A.mass) * Math.min(1, f) : now.mass;
      s.boosting = Boolean(now.bits & 1);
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
        if (Math.hypot(s.ex, s.ey) > 5) s.ex = s.ey = 0;
      }
      s.guess = !b;
      const fade = Math.exp(-11 * dt);
      s.ex *= fade;
      s.ey *= fade;
      const x = h.x + s.ex;
      const y = h.y + s.ey;
      const go = Math.hypot(x - s.x, y - s.y);
      s.v = dt > 0 ? go / dt : s.v;
      s.x = x;
      s.y = y;
      s.a = wrapAngle(h.a);
      s.odo += go;
      s.trail.move(x, y);
    }
  }
}
