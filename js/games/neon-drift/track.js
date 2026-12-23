// Neon Drift: road geometry. Pure maths, no Three.js, so the headless bots drive exactly what the player drives.
//
// A road is a centre line sampled every DS metres: curvature k (> 0 turns right), heading th, position x/z, height y.
// Everything on the road is addressed by (s, d): metres along the line and metres to the right of it.

export const DS = 2;
export const ROAD_HALF = 8;
export const BARRIER = 12.5; // guard rail, metres from the centre line
export const CUT_HALF = 4; // dirt shortcut: half width
export const CUT_BARRIER = 5.6;

const CAP = 2048; // samples kept (4 km): memory stays constant however long the drive is
const MASK = CAP - 1;
const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const smooth = (t) => t * t * (3 - 2 * t);
export const wrapAngle = (a) => {
  a %= TAU;
  return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
};

/** Shared sampling for the main road (ring buffer) and shortcuts (plain arrays). */
class Line {
  constructor(cap, mask) {
    this.mask = mask;
    for (const key of ['k', 'th', 'x', 'z', 'y']) this[key] = new Float64Array(cap);
    this.n = 0;
  }

  at(s, out) {
    const f = Math.max(0, Math.min(this.n - 1.001, s / DS));
    const i = Math.floor(f);
    const a = i & this.mask;
    const b = (i + 1) & this.mask;
    const t = f - i;
    out.k = this.k[a] + (this.k[b] - this.k[a]) * t;
    out.th = this.th[a] + (this.th[b] - this.th[a]) * t;
    out.x = this.x[a] + (this.x[b] - this.x[a]) * t;
    out.z = this.z[a] + (this.z[b] - this.z[a]) * t;
    out.y = this.y[a] + (this.y[b] - this.y[a]) * t;
    out.slope = (this.y[b] - this.y[a]) / DS;
    return out;
  }

  curve(s) {
    const i = Math.max(0, Math.min(this.n - 1, Math.floor(s / DS)));
    return this.k[i & this.mask];
  }

  /** (s, d) of a world point, searching samples from..to. */
  project(x, z, from, to, out) {
    let best = Infinity;
    let at = from;
    for (let i = Math.max(0, from); i <= Math.min(this.n - 1, to); i++) {
      const dx = x - this.x[i & this.mask];
      const dz = z - this.z[i & this.mask];
      const q = dx * dx + dz * dz;
      if (q < best) {
        best = q;
        at = i;
      }
    }
    const j = at & this.mask;
    const th = this.th[j];
    const dx = x - this.x[j];
    const dz = z - this.z[j];
    out.s = at * DS + dx * Math.sin(th) - dz * Math.cos(th);
    out.d = dx * Math.cos(th) + dz * Math.sin(th);
    out.dist = Math.sqrt(best);
    return out;
  }
}

const A = {};
const B = {};

/** A dirt track that skips a detour of the main road: from main metre s0 to s1, on side -1 (left) or 1 (right). */
class Cut extends Line {
  constructor(road, s0, s1, side) {
    super(512, 511);
    this.isCut = true;
    this.s0 = s0;
    this.s1 = s1;
    this.side = side;
    road.at(s0, A);
    road.at(s1, B);
    const off = side * 6;
    const p0 = [A.x + Math.cos(A.th) * off, A.z + Math.sin(A.th) * off];
    const p1 = [B.x + Math.cos(B.th) * off, B.z + Math.sin(B.th) * off];
    const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const m = span * 0.9;
    const m0 = [Math.sin(A.th) * m, -Math.cos(A.th) * m];
    const m1 = [Math.sin(B.th) * m, -Math.cos(B.th) * m];
    const point = (t) => {
      const t2 = t * t;
      const t3 = t2 * t;
      return [0, 1].map((c) => (2 * t3 - 3 * t2 + 1) * p0[c] + (t3 - 2 * t2 + t) * m0[c] + (3 * t2 - 2 * t3) * p1[c] + (t3 - t2) * m1[c]);
    };
    // Even spacing along the curve
    const fine = 800;
    let last = p0;
    let walked = 0;
    let next = 0;
    for (let i = 0; i <= fine && this.n < 512; i++) {
      const p = point(i / fine);
      const step = Math.hypot(p[0] - last[0], p[1] - last[1]);
      while (walked + step >= next && this.n < 512) {
        const f = step ? (next - walked) / step : 0;
        this.x[this.n] = last[0] + (p[0] - last[0]) * f;
        this.z[this.n] = last[1] + (p[1] - last[1]) * f;
        this.n += 1;
        next += DS;
      }
      walked += step;
      last = p;
    }
    this.length = (this.n - 1) * DS;
    for (let i = 0; i < this.n; i++) {
      const j = Math.min(i, this.n - 2);
      const raw = Math.atan2(this.x[j + 1] - this.x[j], -(this.z[j + 1] - this.z[j]));
      this.th[i] = i ? this.th[i - 1] + wrapAngle(raw - this.th[i - 1]) : A.th + wrapAngle(raw - A.th);
      this.y[i] = A.y + (B.y - A.y) * smooth(i / (this.n - 1));
    }
    for (let i = 0; i < this.n; i++) this.k[i] = (this.th[Math.min(this.n - 1, i + 1)] - this.th[Math.max(0, i - 1)]) / (2 * DS);
    // Where the main guard rail has to open for the mouths
    const open = (s) => {
      road.at(s, A);
      this.project(A.x + Math.cos(A.th) * side * BARRIER, A.z + Math.sin(A.th) * side * BARRIER, 0, this.n - 1, B);
      return Math.abs(B.d) < CUT_BARRIER && B.dist < CUT_BARRIER + 1;
    };
    const mid = (s0 + s1) / 2;
    this.in0 = this.in1 = s0;
    this.out0 = this.out1 = s1;
    let seen = false;
    for (let s = s0; s < mid; s += DS) {
      if (open(s)) {
        if (!seen) this.in0 = s;
        seen = true;
        this.in1 = s + DS;
      } else if (seen) break;
    }
    seen = false;
    for (let s = s1; s > mid; s -= DS) {
      if (open(s)) {
        if (!seen) this.out1 = s;
        seen = true;
        this.out0 = s - DS;
      } else if (seen) break;
    }
  }

  isOpen(s, side) {
    return side === this.side && ((s >= this.in0 && s <= this.in1) || (s >= this.out0 && s <= this.out1));
  }

  /** Main road metre that corresponds to a metre on the shortcut. */
  mainS(s) {
    return this.s0 + (Math.max(0, Math.min(this.length, s)) / this.length) * (this.s1 - this.s0);
  }
}

export class Road extends Line {
  /** more(road) appends the next stretch; called whenever the road ahead gets short. */
  constructor(more) {
    super(CAP, MASK);
    this.more = more;
    this.end = { x: 0, z: 0, y: 0, th: 0 };
    this.ramps = []; // { s, d, half, len, rise }
    this.cuts = [];
    this.group = null;
    this.level = 0;
  }

  get length() {
    return (this.n - 1) * DS;
  }

  push(k, y) {
    const e = this.end;
    const j = this.n & this.mask;
    this.k[j] = k;
    this.th[j] = e.th;
    this.x[j] = e.x;
    this.z[j] = e.z;
    this.y[j] = y;
    const mid = e.th + (k * DS) / 2;
    e.x += Math.sin(mid) * DS;
    e.z -= Math.cos(mid) * DS;
    e.th += k * DS;
    e.y = y;
    this.n += 1;
  }

  /** Straight (deg = 0) or bend with eased entry and exit; dy = climb over the whole piece. */
  add({ deg = 0, radius = 50, len = 60, dy = 0, ramp = false }) {
    const angle = (deg * Math.PI) / 180;
    const arc = Math.abs(angle) * radius;
    const ease = Math.min(18, arc * 0.6);
    const count = Math.max(2, Math.round((deg ? arc + ease : len) / DS));
    const weight = (i) => (deg ? Math.min(1, ((i + 0.5) * DS) / ease, ((count - i - 0.5) * DS) / ease) : 0);
    let sum = 0;
    for (let i = 0; i < count; i++) sum += weight(i);
    const start = this.n * DS;
    const y0 = this.end.y;
    for (let i = 0; i < count; i++) this.push(deg ? (angle * weight(i)) / (sum * DS) : 0, y0 + dy * smooth((i + 1) / count));
    if (ramp) this.ramps.push({ s: start + count * DS * 0.35, d: ramp === true ? 0 : ramp, half: 3.4, len: 9, rise: 1.7 });
    return count * DS;
  }

  beginDetour() {
    this.group = { s: this.n * DS, th: this.end.th };
  }

  /** Closes a detour; the shortcut runs on the inside of its widest bend. Needs 20 m of road before and after. */
  endDetour(side) {
    this.pendingCut = { s0: this.group.s - 14, s1: this.n * DS + 14, side };
    this.group = null;
  }

  settle() {
    if (this.pendingCut && this.n * DS > this.pendingCut.s1 + 6) {
      const { s0, s1, side } = this.pendingCut;
      this.pendingCut = null;
      this.cuts.push(new Cut(this, s0, s1, side));
    }
  }

  ensure(s) {
    while (this.n * DS < s && this.more) {
      this.more(this);
      this.settle();
    }
  }

  prune(s) {
    while (this.ramps.length && this.ramps[0].s < s) this.ramps.shift();
    while (this.cuts.length && this.cuts[0].s1 < s) this.cuts.shift();
  }

  barrierOpen(s, side) {
    for (const cut of this.cuts) if (cut.isOpen(s, side)) return cut;
    return null;
  }
}

/* ---- Hand-built tracks ----
 * S80        80 m straight          R60:45     60 degrees right, radius 45 m      L…  left
 * !          ramp in this piece     +6 / -6    climb / drop (after the !)
 * [ … ]>     detour with a dirt shortcut on the right (<: on the left)
 */
export function parseTrack(text) {
  return text.trim().split(/\s+/).flatMap((token) => {
    const out = [];
    let t = token;
    if (t.startsWith('[')) {
      out.push({ open: true });
      t = t.slice(1);
    }
    const close = /\]([<>])$/.exec(t);
    if (close) t = t.slice(0, -2);
    const m = /^([SRL])(\d+)(?::(\d+))?(!)?([+-]\d+)?$/.exec(t);
    if (!m) throw new Error(`Streckenteil "${token}"`);
    const [, kind, a, r, ramp, dy] = m;
    out.push(kind === 'S'
      ? { len: Number(a), dy: Number(dy || 0), ramp: Boolean(ramp) }
      : { deg: Number(a) * (kind === 'R' ? 1 : -1), radius: Number(r), dy: Number(dy || 0), ramp: Boolean(ramp) });
    if (close) out.push({ close: close[1] === '>' ? 1 : -1 });
    return out;
  });
}

export function trackRoad(text) {
  const parts = parseTrack(text);
  let index = 0;
  const road = new Road(null);
  let finish = 0;
  road.more = (r) => {
    const part = parts[index++];
    if (part) {
      if (part.open) r.beginDetour();
      else if (part.close) r.endDetour(part.close);
      else r.add(part);
      finish = r.n * DS;
    } else r.add({ len: 80 }); // run-out behind the finish line
  };
  while (index < parts.length) road.ensure(road.n * DS + 1);
  road.ensure(finish + 420);
  road.finish = finish;
  road.settle();
  return road;
}

/** Endless road: gets twistier with every section. The heading stays within a half circle, so it never crosses itself. */
export function endlessRoad(seed) {
  const rand = rng(seed);
  const pick = (a, b) => a + (b - a) * rand();
  let count = 0;
  const road = new Road((r) => {
    count += 1;
    if (count === 1) return void r.add({ len: 130 });
    const hard = Math.min(1, (r.n * DS) / 7000);
    const rmin = 62 - 28 * hard;
    const heading = r.end.th;
    // Turn back towards "north" when the road has swung far to one side.
    const lean = Math.max(-1, Math.min(1, heading / 1.2));
    const dir = rand() < 0.5 - lean * 0.5 ? 1 : -1;
    const limit = ((1.45 - heading * dir) * 180) / Math.PI;
    const climb = () => (rand() < 0.55 ? Math.round(pick(-7, 7)) : 0);
    const roll = rand();
    if (roll < 0.1 && Math.abs(heading) < 0.5 && r.n * DS > 500) {
      const R = Math.round(pick(36, 42));
      r.add({ len: 40 });
      r.beginDetour();
      r.add({ deg: -dir * 85, radius: R });
      r.add({ deg: dir * 170, radius: R });
      r.add({ deg: -dir * 85, radius: R });
      r.endDetour(dir);
      r.add({ len: 50 });
    } else if (roll < 0.24) {
      r.add({ len: pick(80, 120), ramp: true });
    } else if (roll < 0.42 && limit > 50) {
      // S-bend
      const deg = Math.min(limit, pick(40, 70));
      r.add({ deg: dir * deg, radius: pick(rmin, rmin + 22), dy: climb() });
      r.add({ deg: -dir * deg * pick(0.8, 1.2), radius: pick(rmin, rmin + 22) });
    } else {
      r.add({ deg: dir * Math.max(18, Math.min(limit, pick(30, 75 + 45 * hard))), radius: pick(rmin, rmin + 45), dy: climb() });
      if (rand() < 0.7 - 0.4 * hard) r.add({ len: pick(30, 90), dy: climb() });
    }
  });
  road.ensure(700);
  return road;
}
