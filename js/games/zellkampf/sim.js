// Rules of Zellkampf without any drawing: jelly blobs that eat, split, melt together and stick on spikes.
// Solo and host decide everything; a guest runs a mirror and moves its own blobs with the same code (net.js).
import { seeded } from '../arena/netz.js';
import { think } from './bots.js';

export const TICK = 1 / 60;
export const START = 24;
export const FOOD_MAX = 900;
export const FLAVOURS = 6;
export const MAX_CELLS = 12;
const TAU = Math.PI * 2;

export const radiusOf = (m) => 0.29 * Math.sqrt(m);
export const speedOf = (m) => Math.max(3.1, 17.5 * Math.pow(m, -0.23));
export const EDGE = 1.18; // this much heavier is enough to swallow

export class Sim {
  constructor(cfg, { mirror = false } = {}) {
    this.cfg = cfg;
    this.mirror = mirror;
    this.rules = cfg.rules || {};
    this.dice = mirror ? Math.random : seeded((cfg.seed || 1) + 31);
    this.t = 0;
    this.hold = cfg.hold ?? 0;
    this.R = cfg.R;
    this.over = null;
    this.events = [];
    this.count = { eaten: 0, collect: 0, zone: 0, flavour: 0, wrong: 0, splits: 0, pieces: 0, ate: 0, popped: 0 };
    this.food = new Array(FOOD_MAX).fill(null);
    this.free = [];
    for (let i = FOOD_MAX - 1; i >= 0; i--) this.free.push(i);
    this.orbCount = 0;
    this.items = [];
    this.itemSeq = 0;
    this.news = { add: [], del: [], ev: [] };
    this.figures = [];
    this.flows = cfg.flows || [];
    this.zone = cfg.zone || null;
    this.spikes = (cfg.spikes || []).map((s, i) => ({ ...s, i, r: s.r || 2.1, gone: 0 }));
    this.wave = 0;
    this.nextWave = cfg.waves ? 35 : Infinity;
    this.nextItem = 9;
    for (const a of cfg.actors) this.addActor(a);
    if (this.me) this.me.spare = cfg.spare || 0;
    if (mirror) return;
    const n = cfg.food ?? Math.round(cfg.R * cfg.R * 0.12);
    for (let i = 0; i < n; i++) this.ambient();
    for (const s of this.figures) this.spawn(s, s.meta.mass || START);
    if (cfg.treasure) for (let i = 0; i < cfg.treasure.live; i++) this.treasure();
  }

  get me() {
    return this.figures[this.meIndex ?? 0];
  }

  addActor(meta) {
    const s = {
      i: this.figures.length, meta, pid: meta.pid || 0, name: meta.name, look: meta.look, team: meta.team || 0,
      bot: !meta.pid && !meta.human, persona: meta.persona || 'fresser', boss: Boolean(meta.boss), hearts: meta.hearts || 0,
      alive: false, life: 0, x: 0, y: 0, a: 0, go: 0, mass: 0, best: 0, r: 1, cells: [], nextId: 0, kills: 0, crown: 0, diedAt: -9, order: 0,
      respawnAt: 0, spare: 0, shield: 0, speed: 0, magnet: 0, glue: 0, splitWait: 0, spitWait: 0, want: 0, spit: false, ai: { next: 0 },
    };
    this.figures.push(s);
    return s;
  }

  /* ---- Places ---- */

  limit(t = this.t) {
    const k = this.rules.shrink;
    if (!k) return this.cfg.R;
    return this.cfg.R + (k.to - this.cfg.R) * Math.max(0, Math.min(1, (t - k.from) / k.time));
  }

  /** Spikes may ride on a carousel, so their place depends on the time. */
  spikeAt(s, t = this.t) {
    if (!s.turn) return [s.x, s.y];
    const a = Math.atan2(s.y, s.x) + s.turn * t;
    const d = Math.hypot(s.x, s.y);
    return [Math.cos(a) * d, Math.sin(a) * d];
  }

  place(margin, gap = 1) {
    for (let i = 0; i < 30; i++) {
      const a = this.dice() * TAU;
      const d = Math.sqrt(this.dice()) * Math.max(3, this.R - margin);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      if (this.rules.hole && d < this.rules.hole + gap + 2) continue;
      if (this.spikes.some((s) => !s.gone && Math.hypot(this.spikeAt(s)[0] - x, this.spikeAt(s)[1] - y) < s.r + gap)) continue;
      return [x, y];
    }
    return [this.R * 0.5, 0];
  }

  safePlace(self) {
    let best = null;
    let most = -1e9;
    for (let k = 0; k < 18; k++) {
      const p = this.place(Math.min(9, this.R * 0.3), 3);
      let room = 40;
      for (const s of this.figures) {
        if (!s.alive || s === self) continue;
        for (const c of s.cells) room = Math.min(room, Math.hypot(c.x - p[0], c.y - p[1]) - c.r);
      }
      if (room > most) {
        most = room;
        best = p;
      }
      if (room > 22) break;
    }
    return best;
  }

  makeCell(s, x, y, m) {
    let id = s.nextId;
    do {
      id = s.nextId;
      s.nextId = (s.nextId + 1) % 90;
    } while (s.cells.some((c) => c.id === id));
    const c = { id, x, y, vx: 0, vy: 0, bx: 0, by: 0, m, r: radiusOf(m), merge: 0, born: this.t, log: [] };
    s.cells.push(c);
    return c;
  }

  spawn(s, mass) {
    const at = s.life === 0 && s.meta.at ? s.meta.at : this.safePlace(s);
    this.setAlive(s, s.life + 1, at[0], at[1], mass);
    s.shield = s.bot ? 1.5 : 3;
    this.emit(['s', s.i, s.life, Math.round(at[0] * 100) / 100, Math.round(at[1] * 100) / 100, Math.round(mass)]);
  }

  setAlive(s, life, x, y, mass) {
    Object.assign(s, { life, alive: true, cells: [], nextId: 0, speed: 0, magnet: 0, glue: 0, splitWait: 0, spitWait: 0, a: Math.atan2(-y, -x), go: 0 });
    this.makeCell(s, x, y, mass);
    this.sum(s);
  }

  sum(s) {
    let m = 0;
    let x = 0;
    let y = 0;
    for (const c of s.cells) {
      c.r = radiusOf(c.m);
      m += c.m;
      x += c.x * c.m;
      y += c.y * c.m;
    }
    if (!m) return;
    s.mass = m;
    s.x = x / m;
    s.y = y / m;
    s.r = 0;
    for (const c of s.cells) s.r = Math.max(s.r, Math.hypot(c.x - s.x, c.y - s.y) + c.r);
  }

  /* ---- Food and items ---- */

  addFood(x, y, v, c, kind = 0, slot, from) {
    if (slot === undefined) {
      if (!this.free.length) return null;
      slot = this.free.pop();
    } else if (this.food[slot]) this.orbCount--;
    const o = { slot, x, y, v, c, kind, r: kind ? radiusOf(v) * 1.05 : 0.27 + 0.1 * Math.sqrt(v), born: this.t, hide: 0, seed: ((slot * 37) % 97) / 97, from };
    this.food[slot] = o;
    this.orbCount++;
    if (!this.mirror) this.news.add.push(o);
    return o;
  }

  dropFood(slot, by = -1) {
    if (!this.food[slot]) return;
    this.food[slot] = null;
    this.orbCount--;
    if (this.mirror) return;
    this.free.unshift(slot);
    this.news.del.push([slot, by]);
  }

  ambient() {
    const [x, y] = this.place(1.2, 0.4);
    this.addFood(x, y, this.dice() < 0.1 ? 4 : 1 + this.dice() * 0.6, Math.floor(this.dice() * FLAVOURS));
  }

  pile(x, y, n, v) {
    for (let i = 0; i < n; i++) this.addFood(x + Math.cos(i * 2.4) * Math.sqrt(i), y + Math.sin(i * 2.4) * Math.sqrt(i), v, i % FLAVOURS);
  }

  addItem(kind, x, y, id) {
    const it = { id: id ?? ++this.itemSeq, kind, x, y, born: this.t };
    this.items.push(it);
    if (!this.mirror) this.emit(['i', it.id, kind, Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    return it;
  }

  treasure() {
    let p = this.place(4, 2.5);
    for (let i = 0; i < 10 && Math.hypot(p[0] - this.me.x, p[1] - this.me.y) < 14; i++) p = this.place(4, 2.5);
    return this.addItem('kirsche', p[0], p[1]);
  }

  emit(e) {
    this.events.push(e);
    if (!this.mirror) this.news.ev.push(e);
  }

  flavourNow(t = this.t) {
    const l = this.rules.flavour;
    return l ? l[Math.floor(t / 11) % l.length] : -1;
  }

  flow(x, y, out, t = this.t) {
    out[0] = out[1] = 0;
    for (const f of this.flows) {
      if (f.type === 'river') {
        const c = Math.cos(f.a);
        const s = Math.sin(f.a);
        const across = -x * s + y * c - f.off - Math.sin((x * c + y * s) * 0.09) * (f.bend || 0);
        const k = Math.max(0, 1 - (across / f.w) ** 2);
        out[0] += c * f.v * k;
        out[1] += s * f.v * k;
      } else if (f.type === 'tilt') {
        // The whole plate tips over, the direction walks around.
        const a = (Math.floor(t / f.every) * f.jump) % TAU;
        const k = Math.min(1, ((t % f.every) / f.every) * 4) * f.v;
        out[0] += Math.cos(a) * k;
        out[1] += Math.sin(a) * k;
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

  /* ---- Movement: bots, host and the guest's prediction share it ---- */

  move(s, dt) {
    const F = [0, 0];
    const reach = s.r + 7;
    const gx = s.x + Math.cos(s.a) * reach;
    const gy = s.y + Math.sin(s.a) * reach;
    const boost = (s.speed > 0 ? 1.45 : 1) * (s.meta.speed || 1);
    for (const c of s.cells) {
      const dx = gx - c.x;
      const dy = gy - c.y;
      const d = Math.hypot(dx, dy) || 1;
      const v = speedOf(c.m) * s.go * boost;
      const grip = Math.min(1, dt * (this.rules.ice ? 1.6 : 7));
      c.vx += ((dx / d) * v - c.vx) * grip;
      c.vy += ((dy / d) * v - c.vy) * grip;
      const fade = Math.exp(-3.4 * dt);
      c.bx *= fade;
      c.by *= fade;
      this.flow(c.x, c.y, F);
      const heavy = Math.min(1, 1.35 - c.r * 0.06);
      c.x += (c.vx + c.bx + F[0] * heavy) * dt;
      c.y += (c.vy + c.by + F[1] * heavy) * dt;
      c.merge = Math.max(0, c.merge - dt * (s.glue > 0 ? 12 : 1));
    }
    // Pieces of one blob push each other away until they may melt together again.
    for (let i = 0; i < s.cells.length; i++) {
      for (let j = i + 1; j < s.cells.length; j++) {
        const a = s.cells[i];
        const b = s.cells[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const free = a.merge <= 0 && b.merge <= 0;
        dx /= d;
        dy /= d;
        if (free) {
          // Ready: they lean towards each other.
          if (d < a.r + b.r + 2.5) {
            const k = 3 * dt;
            a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k;
          }
        } else if (d < (a.r + b.r) * 0.96 && Math.hypot(a.bx, a.by) + Math.hypot(b.bx, b.by) < 9) {
          const push = ((a.r + b.r) * 0.96 - d) * Math.min(1, dt * 9);
          const wa = b.m / (a.m + b.m);
          a.x -= dx * push * wa; a.y -= dy * push * wa;
          b.x += dx * push * (1 - wa); b.y += dy * push * (1 - wa);
        }
      }
    }
    for (const c of s.cells) {
      const d = Math.hypot(c.x, c.y);
      const max = Math.max(0.5, this.R - c.r * 0.8);
      if (d > max) {
        c.x *= max / d;
        c.y *= max / d;
      }
    }
    this.sum(s);
  }

  split(s) {
    if (!s.alive || this.rules.noSplit || s.splitWait > 0) return false;
    let any = false;
    for (const c of [...s.cells].sort((a, b) => b.m - a.m)) {
      if (c.m < 34 || s.cells.length >= MAX_CELLS) continue;
      any = true;
      const m = c.m / 2;
      const dx = Math.cos(s.a);
      const dy = Math.sin(s.a);
      c.m = m;
      c.r = radiusOf(m);
      const n = this.makeCell(s, c.x + dx * c.r * 0.7, c.y + dy * c.r * 0.7, m);
      n.vx = c.vx;
      n.vy = c.vy;
      n.bx = dx * (25 + c.r * 1.6);
      n.by = dy * (25 + c.r * 1.6);
      c.merge = n.merge = this.rules.quick ? 4 : 7 + m * 0.018;
    }
    if (!any) return false;
    s.splitWait = 0.12;
    if (s === this.me) this.count.splits++;
    this.sum(s);
    this.emit(['y', s.i]);
    return true;
  }

  spitOut(s) {
    if (!s.alive || s.spitWait > 0) return;
    s.spitWait = 0.11;
    for (const c of s.cells) {
      if (c.m < 34) continue;
      c.m -= 13;
      const a = s.a + (this.dice() - 0.5) * 0.25;
      const d = c.r + 5.5 + this.dice() * 1.5;
      let x = c.x + Math.cos(a) * d;
      let y = c.y + Math.sin(a) * d;
      const k = Math.hypot(x, y) / (this.R - 1);
      if (k > 1) x /= k, y /= k;
      this.addFood(x, y, 11, s.look % FLAVOURS, 1, undefined, s.i);
    }
    this.emit(['p', s.i]);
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
    for (const s of this.spikes) if (s.gone && this.t > s.gone) s.gone = 0, this.emit(['z', s.i, 0]);
    for (const s of this.figures) {
      if (!s.alive) {
        if (s.respawnAt && this.t >= s.respawnAt && !this.rules.noRespawn) {
          s.respawnAt = 0;
          this.spawn(s, s.keep || START);
        }
        continue;
      }
      for (const k of ['shield', 'speed', 'magnet', 'glue', 'splitWait', 'spitWait']) if (s[k] > 0) s[k] -= dt;
      if (s.bot && !s.remote) think(this, s, dt);
      if (s.remote) s.remote(s, dt);
      while (s.want > 0) {
        s.want--;
        this.split(s);
      }
      if (s.spit && !this.rules.noSpit) this.spitOut(s);
      this.move(s, dt);
      this.upkeep(s, dt);
    }
    this.meals();
    for (const s of this.figures) {
      if (!s.alive) continue;
      this.graze(s, dt);
      this.sum(s);
      s.best = Math.max(s.best, s.mass);
      for (const c of s.cells) {
        c.log.push(this.t, c.x, c.y);
        if (c.log.length > 180) c.log.splice(0, 60);
      }
    }
    this.supply(dt);
    this.judge(dt);
  }

  upkeep(s, dt) {
    const hunger = this.rules.hunger && !s.bot ? this.rules.hunger : 0;
    for (const c of s.cells) {
      if (c.m > 160 && !s.boss) c.m -= c.m * 0.004 * dt * (c.m / 300 + 0.2);
      if (hunger) c.m -= (hunger * dt * (1 + s.mass / 300)) / s.cells.length;
    }
    if (hunger && s.mass < 13) {
      this.finishOff(s, null, 'hunger');
      return;
    }
    // Melt together
    for (let i = 0; i < s.cells.length; i++) {
      for (let j = s.cells.length - 1; j > i; j--) {
        const a = s.cells[i];
        const b = s.cells[j];
        if (a.merge > 0 || b.merge > 0 || Math.hypot(a.x - b.x, a.y - b.y) > Math.max(a.r, b.r) * 0.72) continue;
        const [big, small] = a.m >= b.m ? [a, b] : [b, a];
        big.x += ((small.x - big.x) * small.m) / (big.m + small.m);
        big.y += ((small.y - big.y) * small.m) / (big.m + small.m);
        big.m += small.m;
        big.r = radiusOf(big.m);
        this.emit(['g', s.i, big.id, small.id]);
        s.cells.splice(s.cells.indexOf(small), 1);
        if (i >= s.cells.length) break;
      }
    }
    if (this.rules.hole) for (const c of [...s.cells]) if (Math.hypot(c.x, c.y) < this.rules.hole) this.loseCell(s, c, null, 'abfluss');
    if (!s.alive) return;
    // Spikes burst whoever is thicker than they are; the small ones hide underneath.
    for (const p of this.spikes) {
      if (p.gone) continue;
      const [x, y] = this.spikeAt(p, s.seenT || this.t);
      for (const c of [...s.cells]) {
        if (c.r < p.r * 1.12 || Math.hypot(c.x - x, c.y - y) > c.r + p.r * 0.25) continue;
        if (s.shield > 0 && !s.boss) continue;
        this.burst(s, c, p, x, y);
        break;
      }
    }
  }

  burst(s, c, p, px, py) {
    p.gone = this.t + (this.cfg.spikeBack || 9);
    this.emit(['z', p.i, 1]);
    if (s === this.me) this.count.popped++;
    if (s.boss) {
      if (s.shield > 0) return;
      s.hearts--;
      s.shield = 2.5;
      c.m *= 0.72;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const d = c.r + 1 + this.dice() * 4;
        const x = c.x + Math.cos(a) * d;
        const y = c.y + Math.sin(a) * d;
        if (Math.hypot(x, y) < this.R - 1) this.addFood(x, y, 7, s.look % FLAVOURS, 1, undefined, s.i);
      }
      c.bx = (c.x - px) * 5;
      c.by = (c.y - py) * 5;
      this.emit(['h', s.i, s.hearts]);
      if (s.hearts <= 0) this.finishOff(s, null, 'stachel');
      return;
    }
    const n = Math.min(MAX_CELLS - s.cells.length, Math.max(1, Math.min(7, Math.floor(c.m / 20))));
    const part = c.m / (n + 1);
    c.m = part;
    c.merge = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + this.dice() * 0.6;
      const q = this.makeCell(s, c.x + Math.cos(a), c.y + Math.sin(a), part);
      q.bx = Math.cos(a) * 24;
      q.by = Math.sin(a) * 24;
      q.merge = 8 + part * 0.018;
    }
    this.emit(['q', s.i]);
  }

  /** Where a cell was in the picture that s (a guest) was looking at. */
  seen(c, t) {
    if (!t) return c;
    const l = c.log;
    for (let i = l.length - 3; i >= 0; i -= 3) if (l[i] <= t) return { x: l[i + 1], y: l[i + 2] };
    return c;
  }

  meals() {
    const alive = this.figures.filter((s) => s.alive);
    for (const a of alive) {
      if (!a.alive) continue;
      for (const b of alive) {
        if (b === a || !b.alive || !a.alive || b.shield > 0 || (this.cfg.teams && a.team === b.team)) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 4) continue;
        for (const v of [...b.cells]) {
          for (const c of a.cells) {
            if (c.m < v.m * EDGE) continue;
            // Whoever eats is judged by the own picture; bots are judged by the picture of their victim.
            const q = this.seen(v, a.seenT);
            const e = a.bot ? this.seen(c, b.seenT) : c;
            if (Math.hypot(e.x - q.x, e.y - q.y) > c.r - v.r * 0.3) continue;
            if (b.boss) break;
            c.m += v.m;
            this.emit(['e', a.i, c.id, b.i, v.id, Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100, Math.round(v.m)]);
            if (a === this.me) this.count.cells = (this.count.cells || 0) + 1;
            this.loseCell(b, v, a, 'gefressen');
            break;
          }
          if (!b.alive) break;
        }
      }
    }
  }

  loseCell(s, c, by, why) {
    s.lost = s.mass;
    s.cells.splice(s.cells.indexOf(c), 1);
    if (!s.cells.length) this.finishOff(s, by, why);
  }

  finishOff(s, by, why) {
    if (!s.alive) return;
    if (s.spare > 0 && why !== 'hunger') {
      // Orders of the journey forgive a mistake: smaller, somewhere else, still in the game.
      s.spare--;
      s.shield = 3;
      s.cells = [];
      const [x, y] = this.safePlace(s);
      this.makeCell(s, x, y, Math.max(START, Math.min(400, (s.lost || START) * 0.8)));
      this.sum(s);
      this.emit(['rett', s.i, s.spare]);
      return;
    }
    s.alive = false;
    s.diedAt = this.t;
    s.order = this.deaths = (this.deaths || 0) + 1;
    s.keep = this.cfg.keep ? Math.max(START, s.best * this.cfg.keep) : s.bot ? START + this.dice() * 60 : START;
    s.respawnAt = this.rules.noRespawn || s.boss ? 0 : this.t + (s.bot ? 2 + this.dice() * 3 : 3);
    if (by) {
      by.kills++;
      if (by === this.me) this.count.eaten++;
    }
    if (s.boss) {
      this.count.boss = (this.count.boss || 0) + 1;
      for (let i = 0; i < 40; i++) {
        const d = Math.sqrt(i) * 1.5;
        const x = s.x + Math.cos(i * 2.4) * d;
        const y = s.y + Math.sin(i * 2.4) * d;
        if (Math.hypot(x, y) < this.R - 1) this.addFood(x, y, 9, s.look % FLAVOURS, 1);
      }
    }
    this.emit(['k', s.i, by ? by.i : -1, why, Math.floor(s.lost || s.mass)]);
    s.cells = [];
  }

  graze(s, dt) {
    const want = this.flavourNow();
    const pull = s.magnet > 0 ? 8 : 0.9;
    for (let i = 0; i < FOOD_MAX; i++) {
      const o = this.food[i];
      if (!o || o.hide || Math.abs(o.x - s.x) > s.r + pull || Math.abs(o.y - s.y) > s.r + pull) continue;
      if (o.from === s.i && this.t - o.born < 0.7) continue;
      for (const c of s.cells) {
        const dx = c.x - o.x;
        const dy = c.y - o.y;
        const d = Math.hypot(dx, dy);
        if (d > c.r + pull) continue;
        if (o.kind && c.m < o.v * 1.3) continue;
        const wrong = want >= 0 && !s.bot && o.c !== want && !o.kind;
        if (d < c.r - o.r * 0.2) {
          this.events.push(['ate', s.i, o.v, o.c, o.x, o.y, c.id]);
          if (this.mirror) {
            o.hide = 1.2;
            break;
          }
          if (wrong) {
            c.m = Math.max(12, c.m * 0.97 - 1.5);
            if (s === this.me) this.count.wrong++;
            this.emit(['w', s.i]);
          } else {
            c.m += o.v;
            if (s === this.me) {
              this.count.ate++;
              if (want >= 0 && !o.kind) this.count.flavour++;
            }
          }
          this.dropFood(i, s.i);
          break;
        } else if (!wrong && this.t - o.born > 0.4) {
          const f = Math.min(d, (1 - (d - c.r) / pull) * (s.magnet > 0 ? 16 : 6) * dt);
          o.x += (dx / d) * f;
          o.y += (dy / d) * f;
        }
      }
    }
    if (this.mirror) return;
    for (const it of [...this.items]) for (const c of s.cells) if (Math.hypot(it.x - c.x, it.y - c.y) < c.r + 0.7) {
      this.take(s, it, c);
      break;
    }
  }

  take(s, it, c) {
    if (it.kind === 'kirsche' && s !== this.me && !this.cfg.online) return;
    const i = this.items.indexOf(it);
    if (i < 0) return;
    this.items.splice(i, 1);
    this.applyItem(s, it.kind);
    this.emit(['t', it.id, s.i, it.kind]);
    if (it.kind !== 'kirsche') return;
    c.m += 6;
    if (s === this.me) this.count.collect++;
    const g = this.cfg.goal;
    if (this.cfg.treasure && !(g?.type === 'collect' && this.count.collect + this.items.filter((x) => x.kind === 'kirsche').length >= g.n)) this.treasure();
  }

  applyItem(s, kind) {
    if (kind === 'tempo') s.speed = 6;
    else if (kind === 'schutz') s.shield = Math.max(s.shield, 6);
    else if (kind === 'magnet') s.magnet = 9;
    else if (kind === 'kleber') s.glue = 5;
  }

  supply(dt) {
    const want = this.cfg.food ?? Math.round(this.R * this.R * 0.12);
    for (let k = 0; k < 2; k++) if (this.orbCount < want && this.dice() < 0.5) this.ambient();
    if (this.rules.shrink && this.dice() < 0.3) {
      const o = this.food[Math.floor(this.dice() * FOOD_MAX)];
      if (o && Math.hypot(o.x, o.y) > this.R) this.dropFood(o.slot);
    }
    if (this.flows.length) {
      const F = [0, 0];
      for (const it of this.items) {
        this.flow(it.x, it.y, F);
        it.x += F[0] * 0.55 * dt;
        it.y += F[1] * 0.55 * dt;
        const d = Math.hypot(it.x, it.y);
        if (d > this.R - 1.5) {
          const k = this.flows[0].type === 'river' ? -0.96 : (this.R - 1.5) / d;
          it.x *= k;
          it.y *= k;
        }
        if (this.rules.hole && d < this.rules.hole + 1) [it.x, it.y] = this.place(5, 2);
      }
    }
    if (this.cfg.items && this.t > this.nextItem) {
      this.nextItem = this.t + 8 + this.dice() * 6;
      if (this.items.filter((i) => i.kind !== 'kirsche').length < 4) this.addItem(['tempo', 'schutz', 'magnet', 'kleber'][Math.floor(this.dice() * 4)], ...this.place(6, 2));
    }
    if (this.t > this.nextWave) this.surprise();
  }

  surprise() {
    this.wave++;
    this.nextWave = this.t + Math.max(18, 32 - this.wave);
    const list = ['regen', 'kirschen', 'schwarm', 'grossmaul'];
    const kind = this.cfg.online ? list[Math.floor(this.dice() * 2)] : list[(this.wave - 1) % 4];
    if (kind === 'regen') for (let i = 0; i < 3; i++) this.pile(...this.place(8, 4), 26, 3);
    else if (kind === 'kirschen') for (let i = 0; i < 6; i++) this.addItem('kirsche', ...this.place(7, 2));
    else if (kind === 'schwarm') {
      // A flock of small fry: a gift for the quick, a nuisance for the fat.
      for (let i = 0; i < 5; i++) {
        let q = this.figures.find((s) => s.meta.fry === i);
        if (!q) q = this.addActor({ name: 'Klecks', look: 3 + (i % 3), persona: 'angst', fry: i });
        if (!q.alive) this.spawn(q, 26 + this.dice() * 20);
      }
    } else {
      let q = this.figures.find((s) => s.boss);
      if (!q) q = this.addActor({ name: 'Großmaul', look: 0, persona: 'boss', boss: true, hearts: 3, speed: 1.35 });
      if (!q.alive) {
        q.hearts = 3;
        this.spawn(q, Math.max(500, (this.me?.mass || 0) * 1.7));
      }
    }
    this.cfg.skillUp?.(this.wave);
    this.emit(['v', kind, this.wave]);
  }

  /* ---- Goals ---- */

  judge(dt) {
    const g = this.cfg.goal;
    const me = this.me;
    if (this.zone) {
      const z = this.zone;
      const inZone = this.figures.filter((s) => s.alive && s.cells.some((c) => Math.hypot(c.x - z.x, c.y - z.y) < z.r));
      const top = inZone.sort((a, b) => b.mass - a.mass)[0];
      this.zoneBy = top ? top.i : -1;
      if (top) {
        top.crown += dt;
        if (top === me) this.count.zone += dt;
      }
    }
    if (me?.alive && g?.type === 'pieces' && me.cells.length >= g.parts) this.count.pieces += dt;
    if (!g) return;
    if (g.type === 'match') {
      const alive = this.figures.filter((s) => s.alive);
      const sides = this.cfg.teams ? new Set(alive.map((s) => s.team)).size : alive.length;
      if (this.t >= g.time || (this.rules.noRespawn && sides <= 1)) this.finish(true);
      return;
    }
    if (!me.alive) {
      this.finish(false);
      return;
    }
    if (g.type === 'endless') return;
    if (this.value() >= g.n) this.finish(true);
  }

  value() {
    const g = this.cfg.goal;
    switch (g?.type) {
      case 'mass': return this.me.mass;
      case 'survive': return this.t;
      case 'last': return this.figures.filter((s) => s !== this.me && !s.alive).length;
      case 'boss': return this.count.boss || 0;
      default: return this.count[g?.type] || 0;
    }
  }

  finish(won, why) {
    this.over = { won, why };
    this.emit(['x', won ? 1 : 0]);
  }

  board() {
    const kind = this.cfg.board || 'mass';
    const val = (s) => (kind === 'crown' ? s.crown : kind === 'last' ? (s.alive ? 1e6 + s.mass : s.order) : s.alive ? s.mass : s.keep || 0);
    return this.figures.filter((s) => s.life > 0 || s.pid).map((s) => ({ s, v: val(s) })).sort((a, b) => b.v - a.v);
  }
}
