// Online part of Cell Rush. A guest moves its own cells at once with the same code as the host. Every message says up
// to which moment the host has used the guest's steering; the small difference is blended in unseen. How messages are
// put together: arena/post.js.
import { u, pos, ang, ms, Reader, wrapAngle } from '../arena/netz.js';
import { Host as Post, Mirror as Mail } from '../arena/post.js';
import { Sim, TICK } from './sim.js';
import { think } from './bots.js';

const SAMPLE = 2000 / 60;
const massText = (m) => u(Math.sqrt(m) * 50, 2);
const readMass = (r) => (r.u(2) / 50) ** 2;
const cellText = (c) => u(c.id) + pos(c.x) + pos(c.y) + massText(c.m);
const age = (t) => Math.round(t * 100) / 100;

export class Host extends Post {
  driver() {
    return { splits: -1, ack: 0 };
  }

  input(pid, text) {
    const d = this.drivers.get(pid);
    if (!d || typeof text !== 'string' || text.length > 60) return;
    const r = new Reader(text);
    const life = r.u();
    const t = r.u(5);
    const splits = r.u();
    const feed = r.u() === 1;
    const view = r.u() * 3.3;
    const list = [];
    while (r.left >= 3) list.push([r.ang(), r.u() / 91]);
    if (!d.s.alive || life !== d.s.life % 90 || !list.length || !Number.isFinite(t) || list.some((e) => !Number.isFinite(e[0]) || !(e[1] <= 1))) return;
    if (view >= 24) d.s.view = view;
    if (d.life !== life) {
      d.life = life;
      d.splits = splits;
      d.stream.reset();
    }
    for (let i = list.length - 1; i >= 0; i--) d.stream.push(t - i * SAMPLE, { a: list[i][0], go: list[i][1], feed, splits }, this.sim.now, i === 0);
  }

  drive(d, dt) {
    const { s } = d;
    const { sim } = this;
    if (d.life !== s.life % 90) {
      s.go = 0; // just started and nothing heard yet
      return;
    }
    const st = d.stream;
    st.step(sim.now, dt);
    d.ack = st.at;
    if (st.at - st.newest > 1500) {
      think(sim, s, dt);
      return;
    }
    const p = st.around();
    if (!p) return;
    const [a, b, f] = p;
    s.a = b ? wrapAngle(a.data.a + wrapAngle(b.data.a - a.data.a) * f) : a.data.a;
    s.go = a.data.go;
    s.feed = a.data.feed;
    const n = (a.data.splits - d.splits + 90) % 90;
    if (n > 0 && n < 6) s.want += n;
    d.splits = a.data.splits;
  }

  card(s) {
    return [s.i, s.life % 90, s.name, s.skin, s.pid || 0, s.kills, s.shield > 0 ? age(s.shield) : 0, s.cells.map(cellText).join('')];
  }

  line(s) {
    const d = this.drivers.get(s.pid);
    const ack = d && d.life === s.life % 90 && d.ack > 0;
    let text = u(s.i, 2) + u(s.life % 90) + u(s.cells.length + (ack ? 40 : 0)) + u(s.shield > 0 ? 1 : 0) + (ack ? ms(d.ack) : '');
    for (const c of s.cells) text += cellText(c) + (ack ? u(Math.min(91, c.melt * 2)) : '');
    return text;
  }

  /** Which events do the guests need? */
  pass(e) {
    return e[0] !== 'e' || this.air.has(e[1]) || this.air.has(e[3]);
  }

  pack(news, d) {
    if (news.eaten.length) d.e = this.eatenText(news);
  }

  extras(parts) {
    const { sim } = this;
    const { t } = sim;
    parts.push({
      z: sim.spikes.filter((k) => (k.back > t && k.back < 1e8) || k.fed).map((k) => [k.id, k.back > t ? age(k.back) : 0, k.fed]),
      x: [...sim.extra.values()].map((k) => [k.id, k.x, k.y, k.vx, k.vy, age(t - k.t), k.fed]),
      b: [...sim.blobs].map(([slot, b]) => [slot, age(b.x), age(b.y), age(b.vx), age(b.vy), b.c, b.by, age(t - b.t)]),
    });
  }
}

export class Mirror extends Mail {
  constructor(first, selfId) {
    super(first, selfId, Sim);
    this.past = [];
    this.splits = 0;
    this.fixes = 0;
    this.eaten = new Set();
    for (const card of first.h) this.show(card);
    this.sim.events = [];
  }

  more(d) {
    super.more(d);
    const { sim } = this;
    for (const [id, back, fed] of d.z || []) Object.assign(sim.spikes[id], { back, fed });
    for (const [id, x, y, vx, vy, old, fed] of d.x || []) {
      sim.shootSpike(id, x, y, vx, vy, sim.t - old);
      sim.extra.get(id).fed = fed;
    }
    for (const [slot, x, y, vx, vy, c, by, old] of d.b || []) sim.putBlob(slot, { x, y, vx, vy, c, by, t: sim.t - old });
  }

  show([i, life, name, skin, pid, kills, shield, cells]) {
    const { sim } = this;
    const s = this.figure(i);
    const r = new Reader(cells);
    Object.assign(s, { name, skin, pid: pid || null, life });
    sim.setAlive(s, 0, 0, s.a, 10);
    s.cells = [];
    while (r.left >= 9) {
      const id = r.u();
      sim.cell(s, id, r.pos(), r.pos(), readMass(r));
      s.nextId = id;
    }
    Object.assign(s, { hot: true, kills, shield, odd: 0 });
    sim.sum(s);
    s.best = s.mass;
    if (pid !== this.selfId) return;
    sim.me = s;
    this.samples.length = this.past.length = 0;
    this.eaten.clear();
    this.word = null;
    this.massFrom = 0;
    sim.events.push(['s', i]);
  }

  read(r) {
    const map = new Map();
    while (r.left >= 14) {
      const i = r.u(2);
      const life = r.u();
      const n = r.u();
      const ack = n >= 40;
      const e = { life, bits: r.u(), ack: ack ? r.u(5) : 0, cells: new Map() };
      for (let k = n % 40; k > 0; k--) e.cells.set(r.u(), { x: r.pos(), y: r.pos(), m: readMass(r), melt: ack ? r.u() / 2 : 0 });
      map.set(i, e);
    }
    return map;
  }

  arrived(map) {
    const { me } = this.sim;
    const mine = me && map.get(me.i);
    if (mine && me.alive && mine.life === me.life && mine.ack) this.correct(mine);
  }

  /** The host's word on the own cells, compared with what this screen showed at that moment. */
  correct(e) {
    const { sim } = this;
    const { me } = sim;
    this.word = e;
    let then = null;
    for (let i = this.past.length - 1; i >= 0; i--) if (this.past[i].t <= e.ack) {
      then = this.past[i];
      break;
    }
    for (const [id, h] of e.cells) {
      const c = me.cells.find((q) => q.id === id);
      if (!c) {
        // Not guessed here (a burst, for example), or it was already swallowed on this screen.
        if (this.eaten.has(id)) continue;
        const n = sim.cell(me, id, h.x, h.y, h.m);
        n.melt = h.melt;
        const mum = me.cells.filter((q) => q !== n).sort((q, w) => Math.hypot(q.x - h.x, q.y - h.y) - Math.hypot(w.x - h.x, w.y - h.y))[0];
        if (mum) n.sx = mum.x + mum.sx - h.x, n.sy = mum.y + mum.sy - h.y;
        continue;
      }
      c.hostM = h.m;
      if (Math.abs(c.melt - h.melt) > 0.8) c.melt = h.melt;
      const p = then?.at.get(id);
      if (!p) {
        if (!then && Math.hypot(c.x - h.x, c.y - h.y) > 6) c.x = h.x, c.y = h.y;
        continue;
      }
      let dx = h.x - p[0];
      let dy = h.y - p[1];
      const off = Math.hypot(dx, dy);
      if (off < 0.04) continue;
      this.fixes = Math.max(this.fixes, off);
      const k = off > 14 ? 1 : off > 2.5 ? 0.6 : 0.3;
      dx *= k;
      dy *= k;
      c.x += dx;
      c.y += dy;
      // The picture itself follows softly.
      if (off < 14) c.sx -= dx, c.sy -= dy;
      for (const q of this.past) if (q.at.has(id)) q.at.get(id)[0] += dx, q.at.get(id)[1] += dy;
    }
    for (const c of [...me.cells]) {
      if (e.cells.has(c.id) || me.cells.length < 2) continue;
      // Younger than the host's word: a split that is still on its way.
      if (c.bornClock === undefined || c.bornClock < e.ack - 60) me.cells.splice(me.cells.indexOf(c), 1);
    }
    sim.sum(me);
  }

  urgent(e) {
    const me = this.sim.me?.i;
    return me !== undefined && ((e[0] === 'e' && (e[1] === me || e[3] === me)) || (e[0] === 'b' && e[7] === me));
  }

  other(e) {
    const { sim } = this;
    if (e[0] === 'e') {
      const v = sim.all[e[3]];
      if (v && v === sim.me) {
        this.eaten.add(e[4]);
        setTimeout(() => this.eaten.delete(e[4]), 900);
      }
      if (v?.cells.length > 1) v.cells = v.cells.filter((c) => c.id !== e[4]);
      if (v) v.ghost = e[4], v.ghostT = sim.t + 0.5;
      const by = sim.all[e[1]]?.cells.find((c) => c.id === e[2]);
      if (by) by.pulse = 1;
    } else if (e[0] === 'b') sim.putBlob(e[1], { x: e[2], y: e[3], vx: e[4], vy: e[5], c: e[6], by: e[7], t: sim.t });
    else if (e[0] === 'd') sim.blobs.delete(e[1]);
    else if (e[0] === 't') sim.spikeGone(e[1], e[2]);
    else if (e[0] === 'x') sim.shootSpike(e[1], e[2], e[3], e[4], e[5], sim.t);
    else if (e[0] === 'f') {
      const k = sim.spikeOf(e[1]);
      if (k) k.fed = e[2], (k.hit = sim.t);
    }
    sim.events.push(e);
  }

  split() {
    const { sim } = this;
    const { me } = sim;
    const had = new Set(me.cells.map((c) => c.id));
    if (!sim.split(me)) return;
    this.splits = (this.splits + 1) % 90;
    for (const c of me.cells) {
      if (!had.has(c.id)) c.bornClock = this.clock;
      c.hostM = c.m;
    }
    // Masses of older messages do not know about the split yet.
    this.massFrom = this.clock;
  }

  frame(now, dt, steer, auto) {
    const { sim, stream } = this;
    if (stream.step(now, dt)) {
      this.catchUp();
      this.others(dt);
    }
    sim.tide(dt);
    const { me } = sim;
    this.acc = Math.min(0.25, this.acc + dt);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.clock += TICK * 1000;
      if (me?.alive) this.drive(steer, auto);
    }
    if (me?.alive) {
      const fade = Math.exp(-9 * dt);
      for (const c of me.cells) c.sx *= fade, c.sy *= fade, this.taste(me, c);
    }
    for (const s of sim.all) if (s.alive && s.shield > 0) s.shield -= dt;
    for (const [slot, b] of sim.blobs) if (sim.t - b.t > 70) sim.blobs.delete(slot);
    for (const [id, k] of sim.extra) if (sim.t - k.t > 120) sim.extra.delete(id);
  }

  drive(steer, auto) {
    const { sim } = this;
    const { me } = sim;
    if (auto) think(sim, me, TICK), (me.want = 0);
    else steer(me);
    for (const c of me.cells) if (c.hostM && !(this.massFrom && this.word?.ack < this.massFrom)) c.m += (c.hostM - c.m) * 0.12;
    sim.move(me, TICK);
    this.past.push({ t: this.clock, at: new Map(me.cells.map((c) => [c.id, [c.x, c.y]])) });
    if (this.past.length > 90) this.past.shift();
    this.odd = !this.odd;
    if (this.odd) return;
    this.samples.unshift([this.clock, me.a, me.go]);
    if (this.samples.length > 3) this.samples.length = 3;
  }

  /** Food vanishes at once on the own screen; if the host disagrees it is back after a second. */
  taste(me, c) {
    const { sim } = this;
    const { field } = sim;
    const reach = c.r + 0.25;
    field.each(c.x - reach, c.y - reach, c.x + reach, c.y + reach, sim.t, (i) => {
      if ((field.x[i] - c.x) ** 2 + (field.y[i] - c.y) ** 2 > reach * reach) return;
      field.gone[i] = sim.t + 1;
      c.pulse = Math.min(1, c.pulse + 0.25 / c.r);
      sim.events.push(['ate', me.i, field.x[i], field.y[i], 100 + field.c[i], 1]);
    });
  }

  report(view) {
    const { samples } = this;
    const { me } = this.sim;
    if (!me?.alive || !samples.length || this.sent === samples[0]) return null;
    this.sent = samples[0];
    return u(me.life % 90) + ms(samples[0][0]) + u(this.splits) + u(me.feed ? 1 : 0) + u(view / 3.3) + samples.map((s) => ang(s[1]) + u(s[2] * 91)).join('');
  }

  others(dt) {
    const p = this.stream.around();
    if (!p) return;
    const [a, b, f] = p;
    const { sim } = this;
    const l = this.stream.list;
    const prev = b ? null : l[l.length - 2];
    const at = l.indexOf(a);
    const before = l[at - 1];
    const after = l[at + 2];
    for (const s of sim.all) {
      if (!s.alive) continue;
      const A = a.data.get(s.i);
      const B = b?.data.get(s.i);
      const now = B || A;
      if (!now || now.life !== s.life) {
        this.missing(s, dt);
        continue;
      }
      s.odd = 0;
      s.shield = now.bits & 1 ? Math.max(s.shield, 0.12) : Math.min(s.shield, 0.12);
      if (s === sim.me) continue;
      for (const [id, h] of now.cells) {
        let c = s.cells.find((q) => q.id === id);
        const o = A?.cells.get(id);
        if (!c) {
          if (s.ghost === id && sim.t < s.ghostT) continue;
          c = sim.cell(s, id, h.x, h.y, h.m);
          // A fresh half starts inside its mother.
          const mum = !o && A ? s.cells.filter((q) => q !== c).sort((q, w) => Math.hypot(q.x - h.x, q.y - h.y) - Math.hypot(w.x - h.x, w.y - h.y))[0] : null;
          if (mum) c.x = mum.x, c.y = mum.y;
        }
        let { x, y, m } = h;
        if (o && B) {
          // A smooth curve through four messages instead of a zigzag through two.
          const p0 = before?.data.get(s.i)?.cells.get(id) || o;
          const p3 = after?.data.get(s.i)?.cells.get(id) || h;
          const span = b.t - a.t;
          const ka = span / (b.t - (p0 === o ? a.t : before.t));
          const kb = span / ((p3 === h ? b.t : after.t) - a.t);
          const w = f * f * (3 - 2 * f);
          const h1 = f * (1 - f) * (1 - f) * ka;
          const h2 = -f * f * (1 - f) * kb;
          x = o.x + (h.x - o.x) * w + (h.x - p0.x) * h1 + (p3.x - o.x) * h2;
          y = o.y + (h.y - o.y) * w + (h.y - p0.y) * h1 + (p3.y - o.y) * h2;
          m = o.m + (h.m - o.m) * f;
        } else if (!B && prev?.data.get(s.i)?.cells.has(id)) {
          const q = prev.data.get(s.i).cells.get(id);
          const go = (Math.min(f, 130) + Math.max(0, Math.min(130, f - 130)) * 0.4) / (a.t - prev.t);
          x = h.x + (h.x - q.x) * go;
          y = h.y + (h.y - q.y) * go;
        }
        // Differences after guessing (or a fresh half) fade, nothing jumps.
        if ((c.guess && B) || !o) c.sx = c.x + c.sx - x, c.sy = c.y + c.sy - y;
        c.guess = !B;
        if (Math.hypot(c.sx, c.sy) > 16) c.sx = c.sy = 0;
        const fade = Math.exp(-10 * dt);
        c.sx *= fade;
        c.sy *= fade;
        c.x = x;
        c.y = y;
        c.m = m;
      }
      if (s.cells.length > now.cells.size) s.cells = s.cells.filter((c) => now.cells.has(c.id));
      sim.sum(s);
    }
  }
}
