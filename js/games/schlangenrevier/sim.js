// Rules of Schlangenrevier without any drawing: clay snakes, balls, rings ("Kringel"), hazards, bots, goals.
// Everybody runs this class. Solo and host decide everything; a guest runs a mirror of it (netz-seite in net.js).
import { seeded, wrapAngle } from '../arena/netz.js';
import { think } from './bots.js';

export const TICK = 1 / 60;
export const START = 30;
export const ORB_MAX = 1100;
export const PIECES = 6; // colours of the balls
const TAU = Math.PI * 2;
const STEP = 0.25;
const CAP = 640;

export const radiusOf = (m) => Math.min(2.05, 0.5 + 0.082 * Math.pow(m, 0.41));
export const lengthOf = (m) => Math.min(130, 3 + 0.76 * Math.pow(m, 0.7));
export const gapOf = (r) => r * 0.5;

/** The way a head took: points every STEP units, so "x units behind the head" is a simple lookup. */
export class Trail {
  constructor() {
    this.x = new Float32Array(CAP);
    this.y = new Float32Array(CAP);
    this.cut = new Uint8Array(CAP);
    this.n = 0;
    this.i = 0;
    this.hx = 0;
    this.hy = 0;
    this.frac = 0;
  }
  put(x, y, cut = 0) {
    this.i = (this.i + 1) % CAP;
    this.x[this.i] = x;
    this.y[this.i] = y;
    this.cut[this.i] = cut;
    if (this.n < CAP) this.n++;
  }
  start(x, y, a, len) {
    this.n = 0;
    for (let d = len + 2; d >= 0; d -= STEP) this.put(x - Math.cos(a) * d, y - Math.sin(a) * d);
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
  jump(x, y) {
    this.put(this.hx, this.hy);
    this.put(x, y, 1);
    this.hx = x;
    this.hy = y;
    this.frac = 0;
  }
  /** Point d units behind the head into out[0], out[1]; false inside a portal jump. */
  at(d, out) {
    if (d <= this.frac) {
      const f = this.frac ? d / this.frac : 0;
      out[0] = this.hx + (this.x[this.i] - this.hx) * f;
      out[1] = this.hy + (this.y[this.i] - this.hy) * f;
      return true;
    }
    const k = (d - this.frac) / STEP;
    let a = Math.floor(k);
    if (a > this.n - 2) a = this.n - 2;
    const f = Math.min(1, k - a);
    const p = (this.i - a + CAP) % CAP;
    const q = (p - 1 + CAP) % CAP;
    out[0] = this.x[p] + (this.x[q] - this.x[p]) * f;
    out[1] = this.y[p] + (this.y[q] - this.y[p]) * f;
    return !this.cut[p];
  }
}

const P2 = [0, 0];

export class Sim {
  constructor(cfg, { mirror = false } = {}) {
    this.cfg = cfg;
    this.mirror = mirror;
    this.rules = cfg.rules || {};
    this.rnd = seeded(cfg.seed || 1);
    this.dice = mirror ? Math.random : seeded((cfg.seed || 1) + 77);
    this.t = 0;
    this.hold = cfg.hold ?? 0;
    this.R = cfg.R;
    this.over = null;
    this.events = [];
    this.count = { loops: 0, kills: 0, collect: 0, zone: 0, colour: 0, gates: 0, wrong: 0, turbo: 0, ate: 0, crown: 0 };
    this.orbs = new Array(ORB_MAX).fill(null);
    this.free = [];
    for (let i = ORB_MAX - 1; i >= 0; i--) this.free.push(i);
    this.orbCount = 0;
    this.items = [];
    this.itemSeq = 0;
    this.rollers = [];
    this.news = { add: [], del: [], ev: [] };
    this.snakes = [];
    this.pins = cfg.pins || [];
    this.portals = cfg.portals || [];
    this.gates = cfg.gates || [];
    this.zone = cfg.zone || null;
    this.flows = cfg.flows || [];
    this.wave = 0;
    this.nextWave = cfg.waves ? 35 : Infinity;
    this.nextItem = 9;
    for (const a of cfg.actors) this.addActor(a);
    if (this.me) this.me.spare = cfg.spare || 0;
    if (mirror) return;
    for (let i = 0; i < (cfg.orbs ?? Math.round(cfg.R * cfg.R * 0.095)); i++) this.ambient();
    for (const [x, y, n, v] of cfg.piles || []) this.pile(x, y, n, v);
    for (const s of this.snakes) this.spawn(s, s.meta.mass || START);
    if (cfg.treasure) for (let i = 0; i < cfg.treasure.live; i++) this.treasure();
    if (this.rules.roller) this.nextRoller = this.rules.roller.first ?? 5;
  }

  get me() {
    return this.snakes[this.meIndex ?? 0];
  }

  get figures() {
    return this.snakes;
  }

  addActor(meta) {
    const s = {
      i: this.snakes.length, meta, pid: meta.pid || 0, name: meta.name, look: meta.look, team: meta.team || 0,
      bot: !meta.pid && !meta.human, persona: meta.persona || 'sammler', boss: Boolean(meta.boss),
      hearts: meta.hearts || 0, alive: false, life: 0, x: 0, y: 0, a: 0, ta: 0, turbo: false, mass: START, r: 0.7, len: 8,
      trail: new Trail(), n: 0, sx: new Float32Array(280), sy: new Float32Array(280), sc: new Uint8Array(280),
      bx: 0, by: 0, br: 0, kills: 0, loops: 0, crown: 0, best: 0, diedAt: -9, order: 0, respawnAt: 0, shield: 0, magnet: 0, blitz: 0, double: 0,
      spare: 0, safe: 0, touching: false, loopAt: -9, drop: 0, gulps: [], ai: { next: 0 }, odo: 0, odoLog: [], v: 0, stunned: 0,
    };
    this.snakes.push(s);
    return s;
  }

  /* ---- Places ---- */

  limit(t = this.t) {
    const k = this.rules.shrink;
    if (!k) return this.cfg.R;
    const f = Math.max(0, Math.min(1, (t - k.from) / k.time));
    return this.cfg.R + (k.to - this.cfg.R) * f;
  }

  spotFree(x, y, gap) {
    if (Math.hypot(x, y) > this.R - gap) return false;
    for (const p of this.pins) if (Math.hypot(p.x - x, p.y - y) < p.r + gap) return false;
    if (this.rules.hole && Math.hypot(x, y) < this.rules.hole + gap + 3) return false;
    return true;
  }

  place(margin, gap = 1) {
    for (let i = 0; i < 30; i++) {
      const a = this.dice() * TAU;
      const d = Math.sqrt(this.dice()) * Math.max(3, this.R - margin);
      if (this.spotFree(Math.cos(a) * d, Math.sin(a) * d, gap)) return [Math.cos(a) * d, Math.sin(a) * d];
    }
    return [this.R * 0.5, 0];
  }

  /** Place with the most room around it. */
  safePlace(self) {
    let best = null;
    let most = -1;
    for (let k = 0; k < 18; k++) {
      const p = this.place(Math.min(12, this.R * 0.3), 4);
      let room = 40;
      for (const s of this.snakes) {
        if (!s.alive || s === self) continue;
        if (Math.hypot(s.bx - p[0], s.by - p[1]) > s.br + 40) continue;
        for (let j = 0; j < s.n; j += 3) room = Math.min(room, Math.hypot(s.sx[j] - p[0], s.sy[j] - p[1]));
      }
      if (room > most) {
        most = room;
        best = p;
      }
      if (room > 26) break;
    }
    return best;
  }

  spawn(s, mass) {
    const at = s.life === 0 && s.meta.at ? s.meta.at : this.safePlace(s);
    const a = s.life === 0 && s.meta.a !== undefined ? s.meta.a : Math.atan2(-at[1], -at[0]);
    this.setAlive(s, s.life + 1, at[0], at[1], a, mass);
    s.shield = s.bot ? 1.2 : 3;
    this.emit(['s', s.i, s.life, Math.round(at[0] * 100) / 100, Math.round(at[1] * 100) / 100, Math.round(a * 1000) / 1000, Math.round(mass)]);
  }

  setAlive(s, life, x, y, a, mass) {
    Object.assign(s, { life, alive: true, x, y, a, ta: a, mass, turbo: false, touching: false, stunned: 0, gulps: [], odo: 0, odoLog: [], magnet: 0, blitz: 0, double: 0 });
    s.trail.start(x, y, a, lengthOf(mass) + 4);
    this.shape(s);
  }

  /** Radius, length and the circles of the body. */
  shape(s) {
    s.r = radiusOf(s.mass);
    s.len = lengthOf(s.mass);
    const gap = gapOf(s.r) * 1.3;
    const n = Math.min(279, Math.floor(s.len / gap) + 1);
    let x0 = 1e9;
    let x1 = -1e9;
    let y0 = 1e9;
    let y1 = -1e9;
    for (let i = 0; i < n; i++) {
      s.sc[i] = s.trail.at(i * gap, P2) ? 0 : 1;
      const x = P2[0];
      const y = P2[1];
      s.sx[i] = x;
      s.sy[i] = y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    s.n = n;
    s.gap = gap;
    s.bx = (x0 + x1) / 2;
    s.by = (y0 + y1) / 2;
    s.br = Math.hypot(x1 - x0, y1 - y0) / 2 + s.r;
  }

  /* ---- Balls, items ---- */

  addOrb(x, y, v, c, rich = 0, slot) {
    if (slot === undefined) {
      if (!this.free.length) return null;
      slot = this.free.pop();
    } else if (this.orbs[slot]) this.orbCount--;
    const o = { slot, x, y, v, c, rich, r: 0.3 + 0.13 * Math.sqrt(v), born: this.t, hide: 0, seed: (slot * 37) % 97 / 97 };
    this.orbs[slot] = o;
    this.orbCount++;
    if (!this.mirror) this.news.add.push(o);
    return o;
  }

  dropOrb(slot, by = -1) {
    if (!this.orbs[slot]) return;
    this.orbs[slot] = null;
    this.orbCount--;
    if (this.mirror) return;
    this.free.unshift(slot);
    this.news.del.push([slot, by]);
  }

  ambient() {
    const [x, y] = this.place(1.5, 0.6);
    const big = this.dice() < 0.12;
    this.addOrb(x, y, big ? 4 : 1 + this.dice(), Math.floor(this.dice() * PIECES), 0);
  }

  pile(x, y, n, v = 2) {
    const c = Math.floor(this.dice() * PIECES);
    for (let i = 0; i < n; i++) {
      const d = 0.8 * Math.sqrt(i);
      this.addOrb(x + Math.cos(i * 2.4) * d, y + Math.sin(i * 2.4) * d, v, (c + (i % 2)) % PIECES, 1);
    }
  }

  addItem(kind, x, y, id) {
    const it = { id: id ?? ++this.itemSeq, kind, x, y, born: this.t };
    this.items.push(it);
    if (!this.mirror) this.emit(['i', it.id, kind, Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    return it;
  }

  treasure() {
    const tr = this.cfg.treasure;
    if (tr.at) {
      const p = tr.at[(this.treasureNo = (this.treasureNo ?? -1) + 1) % tr.at.length];
      return this.addItem('gold', p[0], p[1]);
    }
    let p = this.place(5, 1.5);
    for (let i = 0; i < 10 && Math.hypot(p[0] - this.me.x, p[1] - this.me.y) < 16; i++) p = this.place(5, 1.5);
    return this.addItem('gold', p[0], p[1]);
  }

  emit(e) {
    this.events.push(e);
    if (!this.mirror) this.news.ev.push(e);
  }

  /* ---- Hazards: all of them depend only on time ---- */

  flow(x, y, out) {
    out[0] = out[1] = 0;
    for (const f of this.flows) {
      if (f.type === 'river') {
        // A band across the arena, strongest in the middle; `a` is the direction it runs in.
        const c = Math.cos(f.a);
        const s = Math.sin(f.a);
        const across = -x * s + y * c - f.off - Math.sin((x * c + y * s) * 0.09) * (f.bend || 0);
        const k = Math.max(0, 1 - (across / f.w) ** 2);
        out[0] += c * f.v * k;
        out[1] += s * f.v * k;
      } else {
        const dx = x - f.x;
        const dy = y - f.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > f.r) continue;
        const k = 1 - d / f.r;
        out[0] += (-dy / d) * f.v * k - (dx / d) * f.pull * k;
        out[1] += (dx / d) * f.v * k - (dy / d) * f.pull * k;
      }
    }
    return out;
  }

  /** Position of a rolling pin at time t: across = signed distance from the axis line. */
  rollerAt(r, t) {
    const d = -this.cfg.R - 8 + (t - r.t0 - 2.4) * r.v;
    return { x: r.cx + Math.cos(r.a) * d, y: r.cy + Math.sin(r.a) * d, d, on: t > r.t0 + 2.4 && d < this.cfg.R + 10 };
  }

  underRoller(x, y, pad, t = this.t) {
    for (const r of this.rollers) {
      const p = this.rollerAt(r, t);
      if (!p.on) continue;
      const dx = x - p.x;
      const dy = y - p.y;
      if (Math.abs(dx * Math.cos(r.a) + dy * Math.sin(r.a)) < 1.5 + pad && Math.abs(-dx * Math.sin(r.a) + dy * Math.cos(r.a)) < r.w + pad) return true;
    }
    return false;
  }

  startRoller(conf, given) {
    const aim = this.me?.alive ? this.me : { x: 0, y: 0 };
    const a = Math.floor(this.dice() * 8) * TAU / 8;
    // It crosses close to where the player is, but never fills the whole width.
    const off = (-aim.x * Math.sin(a) + aim.y * Math.cos(a)) * 0.8 + (this.dice() - 0.5) * 10;
    const r = given || { t0: this.t, a, cx: -Math.sin(a) * off, cy: Math.cos(a) * off, v: conf.v || 9, w: conf.w || 12 };
    this.rollers.push(r);
    if (!given) this.emit(['r', r]);
  }

  colourNow(t = this.t) {
    const list = this.rules.colour;
    return list ? list[Math.floor(t / 11) % list.length] : -1;
  }

  /* ---- One step of a snake: the same code moves bots, the host and the guest's own prediction ---- */

  move(s, dt) {
    const icy = this.rules.ice ? 0.42 : 1;
    const turn = Math.max(2.1, 4.5 - s.r * 1.15) * icy * (s.boss ? 0.8 : 1);
    s.a = wrapAngle(s.a + Math.max(-turn * dt, Math.min(turn * dt, wrapAngle(s.ta - s.a))));
    const free = s.blitz > 0;
    const turbo = s.turbo && !this.rules.noTurbo && (free || s.mass > 21);
    s.boosting = turbo;
    let speed = (turbo ? 14.6 : 8.3) * (s.meta.speed || 1);
    if (s.stunned > 0) speed *= 0.35;
    s.v += (speed - s.v) * Math.min(1, dt * 9);
    this.flow(s.x, s.y, P2);
    const dx = Math.cos(s.a) * s.v + P2[0];
    const dy = Math.sin(s.a) * s.v + P2[1];
    s.x += dx * dt;
    s.y += dy * dt;
    if (this.cfg.soft && !s.boss) this.bounce(s);
    s.trail.move(s.x, s.y);
    s.odo += Math.hypot(dx, dy) * dt;
    for (const p of this.portals) {
      if (s.portT > this.t) break;
      for (const [ax, ay, bx, by] of [p, [p[2], p[3], p[0], p[1]]]) {
        if (Math.hypot(s.x - ax, s.y - ay) > 1.5) continue;
        s.x = bx + Math.cos(s.a) * 1.7;
        s.y = by + Math.sin(s.a) * 1.7;
        s.trail.jump(s.x, s.y);
        s.portT = this.t + 0.6;
        this.emit(['port', s.i, ax, ay, bx, by]);
        break;
      }
    }
  }

  /** Gentle difficulty: walls push back instead of ending the round. */
  bounce(s) {
    const d = Math.hypot(s.x, s.y);
    const max = this.R - s.r * 0.75;
    if (d > max) {
      const nx = s.x / d;
      const ny = s.y / d;
      s.x = nx * max;
      s.y = ny * max;
      const side = Math.sign(-Math.sin(s.a) * nx + Math.cos(s.a) * ny) || 1;
      s.a = wrapAngle(Math.atan2(ny, nx) - side * 1.75);
      s.ta = s.a;
      this.events.push(['bump', s.i]);
    }
  }

  /* ---- The clock ---- */

  step(dt = TICK) {
    if (this.over && !this.cfg.demo) return;
    if (this.hold > 0) {
      const before = Math.ceil(this.hold);
      this.hold -= dt;
      if (Math.ceil(this.hold) !== before) this.emit(['c', Math.max(0, Math.ceil(this.hold))]);
      return;
    }
    this.t += dt;
    this.R = this.limit();
    for (const s of this.snakes) {
      if (!s.alive) {
        if (s.respawnAt && this.t >= s.respawnAt && !this.rules.noRespawn) {
          s.respawnAt = 0;
          this.spawn(s, s.keep || START);
        }
        continue;
      }
      for (const k of ['shield', 'magnet', 'blitz', 'double', 'stunned', 'safe']) if (s[k] > 0) s[k] -= dt;
      if (s.bot && !s.remote) think(this, s, dt);
      if (s.remote) s.remote(s, dt);
      else this.move(s, dt);
      this.upkeep(s, dt);
      this.shape(s);
      s.odoLog.push(this.t, s.odo);
      if (s.odoLog.length > 160) s.odoLog.splice(0, 40);
    }
    this.crashes();
    for (const s of this.snakes) {
      if (!s.alive) continue;
      this.ring(s);
      this.eat(s, dt);
      s.best = Math.max(s.best, s.mass);
    }
    this.supply(dt);
    this.judge(dt);
  }

  upkeep(s, dt) {
    if (s.boosting && s.blitz <= 0) {
      const loss = 7.5 * dt;
      s.mass -= loss;
      s.drop += loss;
      if (s === this.me) this.count.turbo += dt;
      if (s.drop > 2.4) {
        s.drop = 0;
        s.trail.at(s.len, P2);
        if (Math.hypot(P2[0], P2[1]) < this.R - 0.5) this.addOrb(P2[0], P2[1], 1.7, s.look % PIECES, 0);
      }
    } else if (s.boosting && s === this.me) this.count.turbo += dt;
    if (this.rules.hunger && !s.bot) {
      s.mass -= this.rules.hunger * dt * (1 + s.mass / 260);
      if (s.mass < 14) this.kill(s, null, 'hunger');
    }
  }

  /** How far the body of b has moved since the picture that a (a guest) was looking at. */
  unseen(a, b) {
    if (!a.seenT) return 0;
    const log = b.odoLog;
    for (let i = log.length - 2; i >= 0; i -= 2) if (log[i] <= a.seenT) return Math.min(6, b.odo - log[i + 1]);
    return 0;
  }

  crashes() {
    const dead = [];
    for (const a of this.snakes) {
      if (!a.alive) continue;
      const at = a.seenT || this.t;
      if (Math.hypot(a.x, a.y) + a.r * 0.6 > this.R && !(this.cfg.soft && !a.boss)) dead.push([a, null, 'rand']);
      else if (this.pins.some((p) => Math.hypot(p.x - a.x, p.y - a.y) < p.r + a.r * 0.72)) dead.push([a, null, 'kegel']);
      else if (this.rules.hole && Math.hypot(a.x, a.y) < this.rules.hole) dead.push([a, null, 'strudel']);
      else if (this.underRoller(a.x, a.y, a.r * 0.35, at)) dead.push([a, null, 'rolle']);
      else {
        const hit = this.bodyHit(a);
        if (hit) dead.push([a, hit, 'schlange']);
      }
    }
    for (const [a, by, why] of dead) this.kill(a, by, why);
  }

  bodyHit(a, pad = 0) {
    if (a.shield > 0) return null;
    for (const b of this.snakes) {
      if (b === a || !b.alive || b.shield > 0 || (this.cfg.teams && a.team === b.team)) continue;
      // People get a little mercy when they brush past somebody.
      const reach = (a.r + b.r) * (a.pid || a.meta.human ? 0.66 : 0.74) + pad;
      if (Math.hypot(a.x - b.bx, a.y - b.by) > b.br + reach) continue;
      const skip = this.unseen(a, b);
      for (let k = Math.ceil(skip / b.gap); k < b.n; k++) {
        const dx = a.x - b.sx[k];
        const dy = a.y - b.sy[k];
        if (dx * dx + dy * dy > reach * reach || b.sc[k]) continue;
        // Nose to nose: the clearly longer one stays whole.
        if (k * b.gap < b.r * 1.1 && (dx * Math.cos(a.a) + dy * Math.sin(a.a)) > 0) continue;
        if (k * b.gap < b.r * 1.1 && a.mass > b.mass * 1.15) continue;
        return b;
      }
    }
    return null;
  }

  kill(s, by, why) {
    if (!s.alive || s.safe > 0) return;
    if (s.shield > 0 && why !== 'hunger' && why !== 'kringel') {
      if (why === 'schlange') return;
    }
    if (s.boss && !(by && (by.pid || by.meta.human))) {
      // Only people take crowns, everything else just makes it turn around.
      s.shield = 1.2;
      s.ta = s.a = wrapAngle(Math.atan2(-s.y, -s.x) + 0.4);
      return;
    }
    if (s.boss && s.hearts > 1) {
      // A boss swallows the bump: one heart less, a shower of balls, a moment of confusion.
      s.hearts--;
      s.shield = 2.6;
      s.stunned = 1.6;
      s.ta = s.a = wrapAngle(Math.atan2(-s.y, -s.x) + 0.4);
      this.scatter(s, 10, 6);
      this.emit(['h', s.i, s.hearts, by ? by.i : -1]);
      return;
    }
    if (s.spare > 0 && why !== 'hunger') {
      this.rescue(s, why);
      return;
    }
    s.alive = false;
    s.diedAt = this.t;
    s.order = this.deaths = (this.deaths || 0) + 1;
    s.keep = this.cfg.keep ? Math.max(START, s.mass * this.cfg.keep) : s.bot ? START + this.dice() * 50 : START;
    s.respawnAt = this.rules.noRespawn || s.boss ? 0 : this.t + (s.bot ? 2.5 + this.dice() * 3 : 3);
    if (by) {
      by.kills++;
      if (by === this.me) this.count.kills++;
    }
    if (s.boss && this.me) this.count.boss = (this.count.boss || 0) + 1;
    this.scatter(s, Math.min(34, 6 + Math.floor(s.len / 1.7)), 0);
    this.emit(['k', s.i, by ? by.i : -1, why, Math.floor(s.mass)]);
  }

  /** Orders of the journey forgive a crash or two: shorter, but still in the arena. */
  rescue(s, why) {
    s.spare--;
    s.safe = 1.6;
    s.shield = Math.max(s.shield, 3);
    this.scatter(s, 8, (s.mass * 0.2) / 8);
    s.mass = Math.max(24, s.mass * 0.75);
    if (why === 'strudel') {
      [s.x, s.y] = this.safePlace(s);
      s.trail.jump(s.x, s.y);
    } else if (why === 'rand') {
      const k = (this.R - s.r - 0.6) / Math.hypot(s.x, s.y);
      s.x *= k;
      s.y *= k;
    }
    if (why === 'rand' || why === 'strudel') s.a = s.ta = Math.atan2(-s.y, -s.x) + (why === 'rand' ? 0.5 : 1.5);
    this.emit(['rett', s.i, s.spare, why]);
  }

  scatter(s, count, value) {
    const v = value || Math.max(1.6, Math.min(16, (s.mass * 0.66) / count));
    const len = s.len;
    for (let k = 0; k < count; k++) {
      s.trail.at((k / count) * len, P2);
      const a = this.dice() * TAU;
      const d = this.dice() * s.r;
      const x = P2[0] + Math.cos(a) * d;
      const y = P2[1] + Math.sin(a) * d;
      if (Math.hypot(x, y) < this.R - 0.6) this.addOrb(x, y, v, (s.look + (k % 2 ? 1 : 0)) % PIECES, 1);
    }
  }

  /** The special move: a head that touches its own body closes a ring around everything inside. */
  ring(s) {
    if (s.len < 13 || s.boss) return;
    const reach = s.r * 1.75;
    let k = -1;
    for (let i = Math.ceil(Math.max(10, s.r * 9) / s.gap); i < s.n; i++) {
      if (Math.abs(s.sx[i] - s.x) < reach && Math.hypot(s.sx[i] - s.x, s.sy[i] - s.y) < reach) {
        k = i;
        break;
      }
    }
    const was = s.touching;
    s.touching = k >= 0;
    if (k < 0 || was || this.t - s.loopAt < 0.8) return;
    let area = 0;
    for (let i = 0; i < k; i++) {
      if (s.sc[i]) return;
      area += s.sx[i] * s.sy[i + 1] - s.sx[i + 1] * s.sy[i];
    }
    area = Math.abs(area + s.sx[k] * s.sy[0] - s.sx[0] * s.sy[k]) / 2;
    if (area < 7) return;
    s.loopAt = this.t;
    s.loops++;
    let gain = 0;
    let caught = 0;
    const times = s.double > 0 ? 2 : 1;
    for (const o of this.orbs) {
      if (!o || Math.hypot(o.x - s.bx, o.y - s.by) > s.br || !this.inside(s, k, o.x, o.y)) continue;
      const wrong = this.rules.colour && o.c !== this.colourNow();
      if (wrong) continue;
      gain += o.v * 1.4 * times;
      caught++;
      if (this.rules.colour && s === this.me) this.count.colour++;
      this.dropOrb(o.slot, s.i);
    }
    s.mass += gain;
    for (const it of [...this.items]) if (this.inside(s, k, it.x, it.y)) this.take(s, it);
    for (const o of this.snakes) {
      if (o === s || !o.alive || (o.shield > 0 && !o.boss) || (this.cfg.teams && o.team === s.team) || !this.inside(s, k, o.x, o.y)) continue;
      if (o.boss || o.mass <= s.mass * 1.3) {
        if (o.boss && o.shield > 0) continue;
        this.kill(o, s, 'kringel');
      } else {
        // Too long to be caught: it is squeezed and loses a quarter.
        this.scatter(o, 9, (o.mass * 0.2) / 9);
        o.mass *= 0.78;
        o.stunned = 0.7;
      }
    }
    if (s === this.me) {
      this.count.loops++;
      if (caught >= 4) this.count.fullLoops = (this.count.fullLoops || 0) + 1;
    }
    this.emit(['b', s.i, Math.round(k * s.gap * 10) / 10, Math.round(gain), caught]);
  }

  inside(s, k, x, y) {
    let hit = false;
    for (let i = 0, j = k; i <= k; j = i++) {
      const yi = s.sy[i];
      const yj = s.sy[j];
      if (yi > y !== yj > y && x < ((s.sx[j] - s.sx[i]) * (y - yi)) / (yj - yi) + s.sx[i]) hit = !hit;
    }
    return hit;
  }

  eat(s, dt) {
    const pull = s.magnet > 0 ? 9 + s.r : 0.9 + s.r * 0.9;
    const mouth = s.r + 0.35;
    const mx = s.x + Math.cos(s.a) * s.r * 0.5;
    const my = s.y + Math.sin(s.a) * s.r * 0.5;
    const want = this.colourNow();
    for (let i = 0; i < ORB_MAX; i++) {
      const o = this.orbs[i];
      if (!o || o.hide) continue;
      const dx = mx - o.x;
      const dy = my - o.y;
      if (dx > pull || dx < -pull || dy > pull || dy < -pull) continue;
      const d = Math.hypot(dx, dy);
      const wrong = want >= 0 && !s.bot && o.c !== want;
      if (d < mouth + o.r * 0.5) {
        if (this.mirror) {
          // Guess of the own meal; the host confirms it or the ball comes back.
          o.hide = 1.2;
          this.events.push(['ate', s.i, o.v, o.c, o.x, o.y]);
          continue;
        }
        if (wrong) {
          s.mass = Math.max(12, s.mass - 2.5);
          if (s === this.me) this.count.wrong++;
          this.emit(['w', s.i]);
        } else {
          s.mass += o.v * (s.double > 0 ? 2 : 1);
          if (s === this.me) {
            this.count.ate++;
            if (want >= 0) this.count.colour++;
          }
          this.events.push(['ate', s.i, o.v, o.c, o.x, o.y]);
        }
        this.dropOrb(i, s.i);
      } else if (d < pull && !wrong && this.t - o.born > 0.25) {
        const f = Math.min(d, (1 - d / pull) * (s.magnet > 0 ? 22 : 15) * dt);
        o.x += (dx / d) * f;
        o.y += (dy / d) * f;
      }
    }
    if (this.mirror) return;
    for (const it of [...this.items]) if (Math.hypot(it.x - mx, it.y - my) < s.r + 1.15) this.take(s, it);
    const g = this.gates[this.count.gates];
    if (g && s === this.me && Math.hypot(g[0] - s.x, g[1] - s.y) < 2.6) {
      this.count.gates++;
      this.emit(['gate', this.count.gates]);
    }
  }

  take(s, it) {
    if (it.kind === 'gold' && s !== this.me && !this.cfg.online) return;
    const i = this.items.indexOf(it);
    if (i < 0) return;
    this.items.splice(i, 1);
    this.applyItem(s, it.kind);
    this.emit(['t', it.id, s.i, it.kind]);
    if (it.kind === 'gold') {
      s.mass += 5;
      if (s === this.me) this.count.collect++;
      const g = this.cfg.goal;
      if (this.cfg.treasure && !(g?.type === 'collect' && this.count.collect + this.items.filter((x) => x.kind === 'gold').length >= g.n)) this.treasure();
    }
  }

  applyItem(s, kind) {
    if (kind === 'magnet') s.magnet = 9;
    else if (kind === 'schild') s.shield = Math.max(s.shield, 6);
    else if (kind === 'blitz') s.blitz = 6;
    else if (kind === 'doppel') s.double = 10;
  }

  supply(dt) {
    const want = this.cfg.orbs ?? Math.round(this.R * this.R * 0.095);
    if (this.orbCount < want && this.dice() < 0.5) this.ambient();
    if (this.rules.shrink && this.dice() < 0.3) {
      const o = this.orbs[Math.floor(this.dice() * ORB_MAX)];
      if (o && Math.hypot(o.x, o.y) > this.R) this.dropOrb(o.slot);
    }
    if (this.flows.length) {
      for (const it of this.items) {
        this.flow(it.x, it.y, P2);
        it.x += P2[0] * 0.6 * dt;
        it.y += P2[1] * 0.6 * dt;
        if (Math.hypot(it.x, it.y) > this.R - 1.5) {
          it.x *= -0.96;
          it.y *= -0.96;
        }
        const h = this.rules.hole;
        if (h && Math.hypot(it.x, it.y) < h + 1.2) [it.x, it.y] = this.place(6, 2);
      }
    }
    if (this.cfg.items && this.t > this.nextItem) {
      this.nextItem = this.t + 8 + this.dice() * 6;
      if (this.items.filter((i) => i.kind !== 'gold').length < 4) {
        const [x, y] = this.place(6, 2);
        this.addItem(['magnet', 'schild', 'blitz', 'doppel'][Math.floor(this.dice() * 4)], x, y);
      }
    }
    if (this.rules.roller && this.t > this.nextRoller) {
      this.nextRoller = this.t + this.rules.roller.every;
      this.startRoller(this.rules.roller);
      if (this.rules.roller.twin) this.startRoller(this.rules.roller);
    }
    if (this.rollers.length && !this.rollerAt(this.rollers[0], this.t).on && this.t > this.rollers[0].t0 + 3) this.rollers.shift();
    if (this.t > this.nextWave) this.surprise();
  }

  /** Endless: something happens every half minute, and the bots get better. */
  surprise() {
    this.wave++;
    this.nextWave = this.t + Math.max(18, 32 - this.wave);
    const list = ['regen', 'rolle', 'gold', 'koenigin'];
    const kind = this.cfg.online ? list[Math.floor(this.dice() * 3)] : list[(this.wave - 1) % 4];
    if (kind === 'regen') for (let i = 0; i < 3; i++) this.pile(...this.place(8, 4), 22, 3);
    else if (kind === 'rolle') {
      const c = { v: 8 + this.wave * 0.3, w: 12 + this.wave };
      this.startRoller(c);
      if (this.wave > 5) this.startRoller(c);
    } else if (kind === 'gold') for (let i = 0; i < 5; i++) this.addItem('gold', ...this.place(8, 2));
    else {
      let q = this.snakes.find((s) => s.boss);
      if (!q) q = this.addActor({ name: 'Königin Beere', look: 1, persona: 'boss', boss: true, hearts: 2, speed: 0.92 });
      if (!q.alive) {
        q.hearts = 2;
        this.spawn(q, 420 + this.wave * 60);
      }
    }
    if (this.cfg.skillUp) this.cfg.skillUp(this.wave);
    this.emit(['v', kind, this.wave]);
  }

  /* ---- Goals ---- */

  judge(dt) {
    const g = this.cfg.goal;
    const me = this.me;
    if (this.zone) {
      const inZone = this.snakes.filter((s) => s.alive && Math.hypot(s.x - this.zone.x, s.y - this.zone.y) < this.zone.r);
      this.zoneBy = inZone.length === 1 ? inZone[0].i : inZone.length ? -2 : -1;
      if (inZone.length === 1) {
        inZone[0].crown += dt;
        if (inZone[0] === me) this.count.zone += dt;
      }
    }
    if (!g) return;
    if (g.type === 'match') {
      const alive = this.snakes.filter((s) => s.alive);
      const sides = this.cfg.teams ? new Set(alive.map((s) => s.team)).size : alive.length;
      if (this.t >= g.time || (this.rules.noRespawn && sides <= 1)) this.finish(true);
      return;
    }
    if (g.type === 'endless') {
      if (!me.alive) this.finish(false);
      return;
    }
    if (!me.alive) {
      this.finish(false);
      return;
    }
    if (this.value() >= g.n) this.finish(true);
    else if (g.limit && this.t >= g.limit) this.finish(false, 'zeit');
  }

  value() {
    const g = this.cfg.goal;
    const c = this.count;
    switch (g?.type) {
      case 'mass': return this.me.mass;
      case 'survive': return this.t;
      case 'last': return this.snakes.filter((s) => s !== this.me && !s.alive).length;
      case 'boss': return c.boss || 0;
      case 'loops': return c.fullLoops || 0;
      default: return c[g?.type] || 0;
    }
  }

  finish(won, why) {
    this.over = { won, why };
    this.emit(['x', won ? 1 : 0]);
  }

  /** Sorted list for the board; `value` depends on the mode. */
  board() {
    const kind = this.cfg.board || 'mass';
    const val = (s) => (kind === 'crown' ? s.crown : kind === 'last' ? (s.alive ? 1e6 + s.mass : s.order) : s.alive ? s.mass : s.respawnAt || this.cfg.keep ? s.keep || 0 : 0);
    return this.snakes.filter((s) => s.life > 0 || s.pid).map((s) => ({ s, v: val(s) })).sort((a, b) => b.v - a.v);
  }
}
