// Online part of Zellkampf. A guest moves its own blobs at once with the same code as the host. Every snapshot
// says up to which moment the host has used the guest's steering; the small difference is blended in unseen.
import { u, pos, spot, ang, ms, Reader, Stream, wrapAngle } from '../arena/netz.js';
import { Sim, TICK, START, radiusOf } from './sim.js';
import { think } from './bots.js';

export const SNAP_MS = 77;
const SAMPLE = 2000 / 60;

const foodText = (o) => u(o.slot, 2) + spot(o.x) + spot(o.y) + u(o.c * 2 + o.kind) + u(o.v * 5) + u((o.from ?? -1) + 1);
const FOOD_LEN = 9;
const readFood = (sim, r) => {
  const slot = r.u(2);
  const x = r.spot();
  const y = r.spot();
  const c = r.u();
  const v = r.u() / 5;
  sim.addFood(x, y, v, c >> 1, c & 1, slot, r.u() - 1);
};
const massText = (m) => u(Math.sqrt(m) * 100, 2);
const readMass = (r) => (r.u(2) / 100) ** 2;

export class Host {
  constructor(sim) {
    this.sim = sim;
    this.drivers = new Map();
    for (const s of sim.figures) if (s.pid && s !== sim.me) this.attach(s);
  }

  attach(s) {
    const d = { s, stream: new Stream(67), life: -1, splits: -1, fixes: 0 };
    this.drivers.set(s.pid, d);
    s.bot = false;
    s.remote = (fig, dt) => this.drive(d, dt);
    return d;
  }

  join(person, meta) {
    let s = this.sim.figures.find((o) => o.pid === person.id);
    if (!s) {
      s = this.sim.addActor(meta);
      this.sim.emit(['n', meta, s.i]);
      if (!this.sim.rules.noRespawn) this.sim.spawn(s, START);
    }
    this.attach(s);
  }

  leave(pid) {
    const d = this.drivers.get(pid);
    if (!d) return;
    Object.assign(d.s, { remote: null, bot: true, persona: 'angst', seenT: 0 });
    this.drivers.delete(pid);
  }

  input(pid, text) {
    const d = this.drivers.get(pid);
    if (!d || typeof text !== 'string' || text.length > 60) return;
    const r = new Reader(text);
    const life = r.u();
    const t = r.u(5);
    const seen = r.u(5);
    const splits = r.u();
    const spit = r.u() === 1;
    const list = [];
    while (r.left >= 3) list.push([r.ang(), r.u() / 91]);
    if (!d.s.alive || life !== d.s.life % 90 || !list.length || !Number.isFinite(t) || !Number.isFinite(seen) || list.some((e) => !Number.isFinite(e[0]) || !(e[1] <= 1))) return;
    if (d.life !== life) {
      d.life = life;
      d.splits = splits;
      d.stream.reset();
    }
    for (let i = list.length - 1; i >= 0; i--) d.stream.push(t - i * SAMPLE, { a: list[i][0], go: list[i][1], spit, seen, splits }, this.sim.now, i === 0);
  }

  drive(d, dt) {
    const s = d.s;
    const sim = this.sim;
    if (d.life !== s.life % 90) return;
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
    s.spit = a.data.spit;
    s.seenT = Math.max(sim.t - 0.7, Math.min(sim.t, a.data.seen / 1000));
    const n = (a.data.splits - d.splits + 90) % 90;
    if (n > 0 && n < 6) s.want += n;
    d.splits = a.data.splits;
  }

  snap() {
    const { sim } = this;
    let text = ms(sim.t * 1000);
    const crown = sim.cfg.board === 'crown';
    for (const s of sim.figures) {
      if (!s.alive) continue;
      const d = this.drivers.get(s.pid);
      const ack = d && d.life === s.life % 90 && d.ack > 0 ? 40 : 0;
      const bits = (s.shield > 0 ? 1 : 0) + (s.speed > 0 ? 2 : 0) + (s.magnet > 0 ? 4 : 0) + (s.glue > 0 ? 8 : 0);
      text += u(s.i) + u(s.life % 90) + u(s.cells.length + ack) + u(bits) + (ack ? ms(d.ack) : '') + (crown ? u(s.crown * 10, 2) : '');
      for (const c of s.cells) text += u(c.id) + pos(c.x) + pos(c.y) + massText(c.m) + (ack ? u(Math.min(90, c.merge * 3)) : '');
    }
    return text;
  }

  news() {
    const n = this.sim.news;
    if (!n.add.length && !n.del.length && !n.ev.length) return null;
    const out = { t: Math.round(this.sim.t * 1000), a: n.add.filter((o) => this.sim.food[o.slot] === o).map(foodText).join(''), d: n.del.map(([slot, by]) => u(slot, 2) + u(by + 1)).join('') };
    if (n.ev.length) out.e = n.ev;
    this.sim.news = { add: [], del: [], ev: [] };
    return out;
  }

  get urgent() {
    return this.sim.news.ev.some((e) => 'ksehqycxz'.includes(e[0])) || this.sim.news.add.some((o) => o.kind);
  }

  full() {
    const { sim } = this;
    return {
      cfg: sim.cfg, t: Math.round(sim.t * 1000), hold: sim.hold, wave: sim.wave,
      s: sim.figures.map((s) => [s.meta, s.life, s.alive ? 1 : 0, s.kills, Math.round(s.crown * 10) / 10, s.order, Math.round(s.keep || 0), s.hearts, s.cells.map((c) => [c.id, Math.round(c.x * 100) / 100, Math.round(c.y * 100) / 100, Math.round(c.m)])]),
      o: sim.food.filter(Boolean).map(foodText).join(''), i: sim.items.map((i) => [i.id, i.kind, i.x, i.y]), z: sim.spikes.map((s) => (s.gone ? 1 : 0)),
    };
  }
}

export class Mirror {
  constructor(full, selfId) {
    this.selfId = selfId;
    this.stream = new Stream(SNAP_MS);
    this.queue = [];
    this.clock = 0;
    this.acc = 0;
    this.samples = [];
    this.past = [];
    this.splits = 0;
    this.fixes = 0;
    this.load(full);
  }

  load(d) {
    const sim = (this.sim = new Sim({ ...d.cfg, actors: d.s.map((e) => e[0]) }, { mirror: true }));
    sim.t = d.t / 1000;
    sim.hold = d.hold;
    sim.wave = d.wave;
    sim.meIndex = Math.max(0, sim.figures.findIndex((s) => s.pid === this.selfId));
    d.s.forEach(([, life, alive, kills, crown, order, keep, hearts, cells], i) => {
      const s = sim.figures[i];
      Object.assign(s, { life, kills, crown, order, keep, hearts });
      if (!alive || !cells.length) return;
      sim.setAlive(s, life, cells[0][1], cells[0][2], cells[0][3]);
      s.cells = [];
      for (const [id, x, y, m] of cells) this.cell(s, id, x, y, m);
      s.nextId = (cells[cells.length - 1][0] + 1) % 90;
      sim.sum(s);
    });
    const r = new Reader(d.o);
    while (r.left >= FOOD_LEN) readFood(sim, r);
    for (const [id, kind, x, y] of d.i) sim.addItem(kind, x, y, id);
    d.z.forEach((g, i) => { if (sim.spikes[i]) sim.spikes[i].gone = g ? 1e9 : 0; });
    sim.events = [];
    this.me = sim.me;
  }

  cell(s, id, x, y, m) {
    const c = { id, x, y, vx: 0, vy: 0, bx: 0, by: 0, m, r: radiusOf(m), merge: 0, born: this.sim.t, log: [], sx: 0, sy: 0 };
    s.cells.push(c);
    return c;
  }

  onSnap(text, now) {
    const r = new Reader(text);
    const t = r.u(5);
    if (!Number.isFinite(t) || this.sim.hold > 0.02) return;
    const crown = this.sim.cfg.board === 'crown';
    const map = new Map();
    while (r.left >= 13) {
      const i = r.u();
      const life = r.u();
      const n = r.u();
      const e = { life, bits: r.u(), ack: n >= 40 ? r.u(5) : 0, crown: crown ? r.u(2) / 10 : 0, cells: new Map() };
      for (let k = n % 40; k > 0; k--) e.cells.set(r.u(), { x: r.pos(), y: r.pos(), m: readMass(r), merge: n >= 40 ? r.u() / 3 : 0 });
      map.set(i, e);
    }
    if (!this.stream.push(t, map, now)) return;
    const mine = map.get(this.me.i);
    if (mine && this.me.alive && mine.life === this.me.life % 90) this.correct(mine);
  }

  /** The host's word on the own blobs, compared with what this screen showed at that moment. */
  correct(e) {
    const { me, sim } = this;
    this.word = e;
    let then = null;
    for (let i = this.past.length - 1; i >= 0; i--) if (this.past[i].t <= e.ack) {
      then = this.past[i];
      break;
    }
    for (const [id, h] of e.cells) {
      const c = me.cells.find((q) => q.id === id);
      if (!c) {
        // Not guessed here (spikes, for example), or it was already swallowed on this screen.
        if (this.eaten?.has(id)) continue;
        const n = this.cell(me, id, h.x, h.y, h.m);
        n.merge = h.merge;
        continue;
      }
      c.hostM = h.m;
      if (Math.abs(c.merge - h.merge) > 0.8) c.merge = h.merge;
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
      const k = off > 12 ? 1 : off > 2.5 ? 0.6 : 0.3;
      dx *= k;
      dy *= k;
      c.x += dx;
      c.y += dy;
      // The picture itself follows softly.
      if (off < 12) c.sx -= dx, c.sy -= dy;
      for (const q of this.past) if (q.at.has(id)) q.at.get(id)[0] += dx, q.at.get(id)[1] += dy;
    }
    for (const c of [...me.cells]) {
      if (e.cells.has(c.id) || me.cells.length < 2) continue;
      // Younger than the host's word: a split that is still on its way.
      if (c.bornClock === undefined || c.bornClock < e.ack - 60) {
        me.cells.splice(me.cells.indexOf(c), 1);
      }
    }
    sim.sum(me);
  }

  onNews(d) {
    if (!d || !Number.isFinite(d.t)) return;
    const me = this.me.i;
    for (const e of d.e || []) {
      if (((e[0] === 's' || e[0] === 'k') && e[1] === me) || (e[0] === 'e' && (e[1] === me || e[3] === me)) || e[0] === 'c' || e[0] === 'x' || (e[0] === 'g' && e[1] === me)) {
        this.event(e);
        e.done = true;
      }
    }
    this.queue.push(d);
  }

  event(e) {
    const { sim } = this;
    const s = sim.figures[e[1]];
    if (e[0] === 's' && s) {
      if (s.alive && s.life === e[2]) return;
      sim.setAlive(s, e[2], e[3], e[4], e[5]);
      s.shield = s.bot ? 1.5 : 3;
      for (const c of s.cells) c.sx = c.sy = 0;
      if (s === this.me) {
        this.samples.length = this.past.length = 0;
        this.eaten = new Set();
      }
    } else if (e[0] === 'k' && s) {
      s.alive = false;
      s.diedAt = sim.t;
      s.order = sim.deaths = (sim.deaths || 0) + 1;
      s.keep = sim.cfg.keep ? Math.max(START, s.best * sim.cfg.keep) : START;
      if (sim.figures[e[2]]) sim.figures[e[2]].kills++;
    } else if (e[0] === 'e') {
      const v = sim.figures[e[3]];
      if (v === this.me) (this.eaten ||= new Set()).add(e[4]), setTimeout(() => this.eaten.delete(e[4]), 900);
      if (v && v.cells.length > 1) v.cells = v.cells.filter((c) => c.id !== e[4]);
      if (v) v.ghost = e[4], v.ghostT = sim.t + 0.5;
    } else if (e[0] === 'y' && s === this.me) return;
    else if (e[0] === 'n') sim.figures[e[2]] || sim.addActor(e[1]);
    else if (e[0] === 'i') sim.addItem(e[2], e[3], e[4], e[1]);
    else if (e[0] === 't') {
      sim.items = sim.items.filter((i) => i.id !== e[1]);
      if (sim.figures[e[2]]) sim.applyItem(sim.figures[e[2]], e[3]);
    } else if (e[0] === 'z') {
      if (sim.spikes[e[1]]) sim.spikes[e[1]].gone = e[2] ? 1e9 : 0;
    } else if (e[0] === 'c') sim.hold = e[1];
    else if (e[0] === 'x') sim.over = { won: true };
    sim.events.push(e);
  }

  apply(d) {
    const { sim } = this;
    const del = new Reader(d.d || '');
    while (del.left >= 3) {
      const slot = del.u(2);
      const by = del.u() - 1;
      const o = sim.food[slot];
      if (o && !o.hide && by >= 0) sim.events.push(['ate', by, o.v, o.c, o.x, o.y, -1]);
      sim.dropFood(slot);
    }
    const add = new Reader(d.a || '');
    while (add.left >= FOOD_LEN) readFood(sim, add);
    for (const e of d.e || []) if (!e.done) this.event(e);
  }

  split() {
    const { sim, me } = this;
    if (sim.hold > 0.02 || sim.over) return;
    const had = new Set(me.cells.map((c) => c.id));
    if (!sim.split(me)) return;
    this.splits = (this.splits + 1) % 90;
    for (const c of me.cells) if (!had.has(c.id)) Object.assign(c, { sx: 0, sy: 0, bornClock: this.clock, hostM: c.m });
      else c.hostM = c.m;
    // Masses of older snapshots do not know about the split yet.
    this.massFrom = this.clock;
  }

  frame(now, dt, steer, auto) {
    const { sim, stream, me } = this;
    if (sim.hold > 0) sim.hold = Math.max(0.01, sim.hold - dt);
    if (stream.step(now, dt)) {
      sim.t = stream.at / 1000;
      while (this.queue.length && (this.queue[0].t <= stream.at || this.queue.length > 30)) this.apply(this.queue.shift());
      this.others(dt);
    }
    sim.R = sim.limit();
    if (sim.zone) {
      const top = sim.figures.filter((s) => s.alive && s.cells.some((c) => Math.hypot(c.x - sim.zone.x, c.y - sim.zone.y) < sim.zone.r)).sort((a, b) => b.mass - a.mass)[0];
      sim.zoneBy = top ? top.i : -1;
    }
    this.acc = Math.min(0.25, this.acc + dt);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.clock += TICK * 1000;
      if (me.alive && !(sim.hold > 0.02) && !sim.over) this.drive(steer, auto);
    }
    const fade = Math.exp(-9 * dt);
    for (const c of me.cells) c.sx *= fade, c.sy *= fade;
    for (const o of sim.food) if (o && o.hide) o.hide = Math.max(0, o.hide - dt);
    for (const s of sim.figures) {
      if (!s.alive) continue;
      s.best = Math.max(s.best, s.mass);
      for (const k of ['shield', 'speed', 'magnet', 'glue', 'splitWait']) if (s[k] > 0) s[k] -= dt;
      sim.graze(s, dt);
    }
  }

  drive(steer, auto) {
    const { sim, me } = this;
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

  report() {
    const { me, samples } = this;
    if (!me.alive || !samples.length || this.sent === samples[0]) return null;
    this.sent = samples[0];
    return u(me.life % 90) + ms(samples[0][0]) + ms(Math.max(0, this.stream.at)) + u(this.splits) + u(me.spit ? 1 : 0) + samples.map((s) => ang(s[1]) + u(s[2] * 91)).join('');
  }

  others(dt) {
    const p = this.stream.around();
    if (!p) return;
    const [a, b, f] = p;
    const { sim, me } = this;
    const l = this.stream.list;
    const prev = b ? null : l[l.length - 2];
    const at = l.indexOf(a);
    const before = l[at - 1];
    const after = l[at + 2];
    for (const s of sim.figures) {
      const A = a.data.get(s.i);
      const B = b?.data.get(s.i);
      const now = B || A;
      if (now ? !s.alive || now.life !== s.life % 90 : s.alive && !A) {
        s.odd = (s.odd || 0) + dt;
        if (s.odd > 0.7) {
          s.odd = 0;
          if (now) {
            const [q] = now.cells.values();
            sim.setAlive(s, now.life, q.x, q.y, q.m);
            for (const c of s.cells) c.sx = c.sy = 0;
          } else s.alive = false;
        }
        continue;
      }
      s.odd = 0;
      if (!now || !s.alive) continue;
      s.crown = now.crown;
      for (const [bit, k] of [[1, 'shield'], [2, 'speed'], [4, 'magnet'], [8, 'glue']]) s[k] = now.bits & bit ? Math.max(s[k], 0.12) : Math.min(s[k], 0.12);
      if (s === me) continue;
      const view = B || A;
      for (const [id, h] of view.cells) {
        let c = s.cells.find((q) => q.id === id);
        const o = A?.cells.get(id);
        if (!c) {
          if (s.ghost === id && sim.t < s.ghostT) continue;
          c = this.cell(s, id, h.x, h.y, h.m);
          // A fresh half starts inside its mother.
          const mum = !o && A ? [...s.cells].filter((q) => q !== c).sort((q, w) => Math.hypot(q.x - h.x, q.y - h.y) - Math.hypot(w.x - h.x, w.y - h.y))[0] : null;
          if (mum) c.x = mum.x, c.y = mum.y;
        }
        let x = h.x;
        let y = h.y;
        let m = h.m;
        if (o && B) {
          // A smooth curve through four snapshots instead of a zigzag through two.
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
        if (Math.hypot(c.sx, c.sy) > 14) c.sx = c.sy = 0;
        const fade = Math.exp(-10 * dt);
        c.sx *= fade;
        c.sy *= fade;
        c.vx += ((x - c.x) / Math.max(dt, 0.004) - c.vx) * 0.25;
        c.vy += ((y - c.y) / Math.max(dt, 0.004) - c.vy) * 0.25;
        c.x = x;
        c.y = y;
        c.m = m;
      }
      if (s.cells.length > view.cells.size) s.cells = s.cells.filter((c) => view.cells.has(c.id));
      s.a = Math.atan2(s.cells[0]?.vy || 0, s.cells[0]?.vx || 0);
      sim.sum(s);
    }
  }
}
