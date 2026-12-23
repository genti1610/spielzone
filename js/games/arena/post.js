// The mail between host and guests of the big arenas. The host sends one message every 77 ms to all guests, holding
// only the figures at least one guest can see. A figure that comes into view is introduced once by a card ("h"), from
// then on a short line per message is enough; out of view it is forgotten again ("q"). Distant ones cost nothing.
import { u, ms, Reader, Stream } from './netz.js';

export const SNAP_MS = 77;

/** A game adds: driver(s), drive(d, dt), card(s), line(s), pack(news, d), extras(parts), and maybe pass(event). */
export class Host {
  constructor(sim) {
    this.sim = sim;
    this.drivers = new Map(); // people at other machines: id -> driver
    this.seats = new Map(); // id -> { view }
    this.air = new Map(); // figures the guests know about: index -> { life, seen }
    this.tableAt = 0;
  }

  /** Whom does a person watch who has not started yet? */
  get star() {
    const { sim } = this;
    if (sim.me?.alive) return sim.me;
    return sim.eye.s?.alive ? sim.eye.s : sim.all.find((s) => s.alive && s.hot) || null;
  }

  join(pid, view) {
    this.seats.set(pid, { view: Math.max(30, Math.min(300, Number(view) || 60)) });
    const s = this.sim.all.find((o) => o.pid === pid);
    if (s) this.attach(s);
  }

  attach(s) {
    const d = { s, stream: new Stream(67), life: -1, dry: 0, fixes: 0, ...this.driver(s) };
    this.drivers.set(s.pid, d);
    s.bot = false;
    s.away = 0;
    s.view = this.seats.get(s.pid)?.view || 60;
    s.remote = (figure, dt) => this.drive(d, dt);
  }

  enter(pid, name, skin, view) {
    const { sim } = this;
    const s = sim.all.find((o) => o.pid === pid) || sim.add({ pid });
    if (view > 24) this.seats.set(pid, { view: Math.min(300, view) });
    if (s.alive && this.drivers.has(pid)) {
      this.air.delete(s.i); // asked twice: the answer got lost, so the figure is introduced again
      return;
    }
    this.attach(s);
    sim.enter(s, name, skin);
  }

  /** Gone or asleep: the figure goes on by itself for a minute, then the place is free. */
  leave(pid) {
    const d = this.drivers.get(pid);
    this.seats.delete(pid);
    this.drivers.delete(pid);
    if (!d) return;
    Object.assign(d.s, { remote: null, bot: true, seenT: 0, away: this.sim.t });
    this.sim.persona(d.s);
    d.s.bold = 0;
  }

  /** What the guests can see right now. */
  look() {
    const { sim } = this;
    const list = [];
    for (const [pid, seat] of this.seats) {
      const s = sim.all.find((o) => o.pid === pid && o.life);
      if (s?.alive || (s && sim.t - s.diedAt < 60)) list.push({ x: s.x, y: s.y, view: s.view || seat.view });
      else if (this.star) list.push({ x: this.star.x, y: this.star.y, view: seat.view * 1.8 });
    }
    return list;
  }

  /** The one message of this moment: { d, sure }; sure = it must not get lost. */
  message(now) {
    const { sim, air } = this;
    const { news } = sim;
    sim.news = sim.blank();
    if (!this.seats.size) {
      air.clear();
      return null;
    }
    const ev = [];
    for (const e of news.ev) {
      if (e[0] === 'k') {
        if (!air.has(e[1])) continue;
        ev.push([...e, sim.all[e[2]]?.name || '']);
        air.delete(e[1]);
      } else if (e[0] !== 's' && this.pass?.(e)) ev.push(e);
    }
    const eyes = this.look();
    let text = ms(sim.t * 1000);
    for (const s of sim.all) {
      if (!s.alive) continue;
      let known = air.get(s.i);
      if (known && known.life !== s.life) known = null;
      const near = (room) => eyes.some((w) => sim.touches(s, w.x, w.y, w.view + room));
      if (s.hot && near(known ? 40 : 14)) {
        if (!known) {
          air.set(s.i, (known = { life: s.life, seen: sim.t }));
          ev.push(['h', this.card(s)]);
        }
        known.seen = sim.t;
      } else if (known && sim.t - known.seen > 1) {
        air.delete(s.i);
        ev.push(['q', s.i]);
        continue;
      }
      if (known) text += this.line(s);
    }
    const d = { s: text };
    if (ev.length) d.v = ev;
    this.pack(news, d);
    if (now - this.tableAt > 1000) {
      this.tableAt = now;
      d.b = this.table();
    }
    return Object.keys(d).length > 1 ? { d, sure: true } : { d: text, sure: false };
  }

  table() {
    return { ...this.sim.table(), star: this.star?.i ?? -1 };
  }

  /** Everything for somebody who arrives, in pieces that fit into a message. */
  full() {
    const { sim } = this;
    const parts = [{ cfg: sim.cfg, t: Math.round(sim.t * 1000), R: sim.R, b: this.table(), h: [...this.air.keys()].map((i) => sim.all[i]).filter((s) => s.alive).map((s) => this.card(s)) }];
    let e = '';
    for (const [i, t] of sim.field.eaten) if (t + sim.field.back > sim.t) e += u(i, 3) + u(sim.t - t);
    for (let k = 0; k < e.length; k += 32000) parts.push({ e: e.slice(k, k + 32000) });
    this.extras(parts);
    return parts;
  }

  eatenText(news) {
    let text = '';
    for (let k = 0; k < news.eaten.length; k += 2) text += u(news.eaten[k], 3) + u(news.eaten[k + 1], 2);
    return text;
  }
}

/** A guest's side. A game adds: show(card), read(reader) -> Map of lines, unpack(message), other(event). */
export class Mirror {
  constructor(first, selfId, Sim) {
    this.selfId = selfId;
    this.stream = new Stream(SNAP_MS);
    this.queue = [];
    this.clock = 0;
    this.acc = 0;
    this.samples = [];
    this.sim = new Sim(first.cfg, { mirror: true });
    this.sim.t = first.t / 1000;
    this.sim.R = first.R;
    this.onTable(first.b);
  }

  onTable(b) {
    this.sim.view = b;
    this.sim.goalR = b.R;
  }

  /** Further pieces of the full picture. */
  more(d) {
    if (!d.e) return;
    const { sim } = this;
    const r = new Reader(d.e);
    while (r.left >= 4) {
      const i = r.u(3);
      sim.field.gone[i] = sim.t - r.u() + sim.field.back;
    }
  }

  figure(i) {
    const { sim } = this;
    while (sim.all.length <= i) sim.add({});
    return sim.all[i];
  }

  onMessage(d, now) {
    const text = typeof d === 'string' ? d : d?.s;
    if (typeof text !== 'string') return;
    const r = new Reader(text);
    const t = r.u(5);
    if (!Number.isFinite(t)) return;
    const map = this.read(r);
    // The own start and end count at once, everything else when the picture gets there.
    const later = [];
    for (const e of d.v || []) {
      const { me } = this.sim;
      if (e[0] === 'h' ? e[1][4] === this.selfId : (e[0] === 'k' && e[1] === me?.i) || this.urgent?.(e)) this.event(e);
      else later.push(e);
    }
    if (this.stream.push(t, map, now)) this.arrived?.(map);
    if (typeof d === 'string') return;
    if (d.b) this.onTable(d.b);
    this.queue.push({ ...d, v: later, t });
  }

  event(e) {
    const { sim } = this;
    if (e[0] === 'h') return this.show(e[1]);
    if (e[0] !== 'q' && e[0] !== 'k') return this.other(e);
    const s = sim.all[e[1]];
    if (!s?.alive) return undefined;
    s.alive = false;
    s.diedAt = sim.t;
    if (e[0] === 'q') return undefined;
    s.killer = e[3];
    const by = sim.all[e[2]];
    if (by) by.kills++;
    sim.events.push(e);
    return undefined;
  }

  apply(d) {
    const { sim } = this;
    const { field } = sim;
    for (const e of d.v) this.event(e);
    if (d.e) {
      const r = new Reader(d.e);
      while (r.left >= 5) {
        const i = r.u(3);
        const by = r.u(2);
        const k = Math.floor(i / field.per);
        if (!field.ready[k]) field.fill(k);
        if (field.gone[i] <= sim.t) sim.events.push(['ate', by, field.x[i], field.y[i], 100 + field.c[i], field.v[i]]);
        field.gone[i] = d.t / 1000 + field.back;
      }
    }
    this.unpack?.(d);
  }

  catchUp() {
    const { queue, stream } = this;
    this.sim.t = stream.at / 1000;
    while (queue.length && (queue[0].t <= stream.at || queue.length > 60)) this.apply(queue.shift());
  }

  /** A figure nobody has spoken of for long is gone, even if that news got lost. */
  missing(s, dt) {
    s.odd = (s.odd || 0) + dt;
    if (s.odd > 2.5) s.odd = 0, (s.alive = false);
  }
}
