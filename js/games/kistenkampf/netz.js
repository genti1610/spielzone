// Netcode building blocks for Kistenkampf: a compact text codec (the relay only carries JSON strings)
// and one jitter buffer per remote figure. No game rules in here.

// 92 printable characters that JSON does not escape, so one character is one byte on the wire.
const CODES = [33];
for (let c = 35; c < 127; c++) if (c !== 92) CODES.push(c);
const BASE = CODES.length;
const CHARS = CODES.map((c) => String.fromCharCode(c));
const VALUE = new Uint8Array(128);
CODES.forEach((c, i) => (VALUE[c] = i));
const LIMIT = [1, BASE, BASE ** 2, BASE ** 3, BASE ** 4];
const TAU = Math.PI * 2;

export const TIME_WRAP = LIMIT[4];

/** Unsigned integer with a fixed number of characters; out-of-range values are clamped. */
export function u(v, n) {
  let left = Math.max(0, Math.min(LIMIT[n] - 1, Math.round(v) || 0));
  let s = '';
  for (let i = 0; i < n; i++) {
    s = CHARS[left % BASE] + s;
    left = Math.floor(left / BASE);
  }
  return s;
}
/** Metres, one centimetre steps, about +-42 m. */
export const pos = (v) => u(v * 100 + 4232, 2);
export const xyz = (x, y, z) => pos(x) + pos(y) + pos(z);
/** Angle in n characters (2: 0.04 degrees, 3: exact enough for shots). */
export const ang = (a, n = 2) => u((((a % TAU) + TAU) % TAU) / TAU * LIMIT[n], n);

/** Sequential reader. Reading past the end yields NaN, so broken messages are easy to refuse. */
export class Reader {
  constructor(text) {
    this.s = text;
    this.i = 0;
  }
  get left() {
    return this.s.length - this.i;
  }
  u(n) {
    let v = 0;
    for (let k = 0; k < n; k++) v = v * BASE + VALUE[this.s.charCodeAt(this.i++)];
    return v;
  }
  pos() {
    return (this.u(2) - 4232) / 100;
  }
  ang(n = 2) {
    const a = (this.u(n) / LIMIT[n]) * TAU;
    return a > Math.PI ? a - TAU : a;
  }
}

/** Deterministic pellet spread: shooter, host and spectators compute the same rays from one seed. */
export function seeded(seed) {
  let a = (seed * 7919 + 104729) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SIZE = 48;
const F = 6; // t, x, y, z, yaw, pitch
const STEP = 67; // nominal distance between two samples (ms)
const EXTRAPOLATE = 130; // full speed that long, then slowing down for as long again
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Position history of one remote figure, on the clock of whoever simulates it.
 *   push(t, ...)    a sample arrived
 *   step(now, dt)   advances the playback clock and updates x, y, z, yaw, pitch and viewT
 *   at(t, out)      where the figure was at time t (lag compensation on the host)
 * The playback delay follows the measured jitter: short on a calm line, longer on a bad one.
 */
export class Track {
  constructor() {
    this.buf = new Float64Array(SIZE * F);
    this.late = new Float32Array(48); // arrival offsets, for the jitter estimate
    this.lateAt = new Float64Array(48);
    this.sorted = new Float32Array(48);
    this.reset();
  }

  /** New clock or first contact. */
  reset() {
    this.arrivals = 0;
    this.base = 0;
    this.origin = 0;
    this.delay = 90;
    this.synced = false;
    this.viewT = 0;
    this.cut();
  }

  /** Respawn or correction: forget the path, keep the clock. */
  cut() {
    this.n = 0;
    this.head = -1;
    this.ex = this.ey = this.ez = 0;
    this.fresh = true;
    this.x = this.y = this.z = this.yaw = this.pitch = 0;
  }

  get newest() {
    return this.n ? this.buf[this.head * F] : -Infinity;
  }

  write(t, x, y, z, yaw, pitch) {
    this.head = (this.head + 1) % SIZE;
    this.n = Math.min(SIZE, this.n + 1);
    const b = this.buf;
    const o = this.head * F;
    b[o] = t; b[o + 1] = x; b[o + 2] = y; b[o + 3] = z; b[o + 4] = yaw; b[o + 5] = pitch;
  }

  /** Without `now` the sample is history only (the host records what it sends). */
  push(t, x, y, z, yaw, pitch, now) {
    if (this.n && t <= this.newest) return;
    if (now !== undefined) this.arrived(t - now, now);
    // Resting figures are sent rarely: they stood still until shortly before this sample.
    if (this.n && t - this.newest > STEP * 2.2) {
      const o = this.head * F;
      const b = this.buf;
      if (t - this.newest > 1000 || Math.hypot(b[o + 1] - x, b[o + 3] - z) < 1.2) {
        this.write(t - STEP, b[o + 1], b[o + 2], b[o + 3], b[o + 4], b[o + 5]);
      }
    }
    const guessing = !this.fresh && this.n && this.viewT > this.newest;
    const bx = this.x;
    const by = this.y;
    const bz = this.z;
    this.write(t, x, y, z, yaw, pitch);
    if (guessing) {
      // The extrapolated picture was a little off: keep it and fade the difference out.
      this.at(this.viewT, this);
      const dx = bx - this.x;
      const dy = by - this.y;
      const dz = bz - this.z;
      if (Math.hypot(dx, dy, dz) < 4) {
        this.ex = dx; this.ey = dy; this.ez = dz;
      } else this.ex = this.ey = this.ez = 0;
      this.x = bx; this.y = by; this.z = bz;
    }
  }

  arrived(offset, now) {
    if (!this.arrivals) this.origin = offset;
    const slot = this.arrivals++ % 48;
    this.late[slot] = offset - this.origin; // relative, so 32 bits are exact enough
    this.lateAt[slot] = now;
    let base = -1e9;
    let count = 0;
    for (let i = 0; i < Math.min(48, this.arrivals); i++) {
      if (now - this.lateAt[i] > 4000) continue;
      if (this.late[i] > base) base = this.late[i];
      this.sorted[count++] = this.late[i];
    }
    const part = this.sorted.subarray(0, count).sort();
    const late = base - part[Math.floor((count - 1) * 0.12)];
    this.base = this.origin + base;
    const want = Math.max(STEP + 12, Math.min(190, STEP + 8 + late));
    // Grow quickly, shrink slowly.
    this.delay += (want - this.delay) * (want > this.delay ? 0.25 : 0.03);
  }

  step(now, dt) {
    if (!this.n) return false;
    const target = now + this.base - this.delay;
    if (!this.synced || Math.abs(target - this.viewT) > 450) {
      this.viewT = target;
      this.synced = true;
    } else {
      const ms = dt * 1000;
      const drift = target - (this.viewT + ms);
      this.viewT += ms + Math.max(-0.12 * ms, Math.min(0.1 * ms, drift * 0.12));
    }
    this.at(this.viewT, this);
    const fade = Math.exp(-13 * dt);
    this.ex *= fade; this.ey *= fade; this.ez *= fade;
    this.x += this.ex; this.y += this.ey; this.z += this.ez;
    this.fresh = false;
    return true;
  }

  at(t, out) {
    const b = this.buf;
    let i = this.head;
    let k = this.n;
    if (!k) return null;
    let o = i * F;
    if (t >= b[o]) {
      const p = ((i - 1 + SIZE) % SIZE) * F;
      const span = b[o] - b[p];
      let vx = 0;
      let vy = 0;
      let vz = 0;
      if (k > 1 && span > 0) {
        const ahead = Math.min(t - b[o], EXTRAPOLATE * 3);
        const over = Math.max(0, ahead - EXTRAPOLATE);
        const f = (ahead - (over * over) / (EXTRAPOLATE * 4)) / span;
        vx = (b[o + 1] - b[p + 1]) * f;
        vy = (b[o + 2] - b[p + 2]) * f * 0.5;
        vz = (b[o + 3] - b[p + 3]) * f;
      }
      out.x = b[o + 1] + vx; out.y = b[o + 2] + vy; out.z = b[o + 3] + vz;
      out.yaw = b[o + 4]; out.pitch = b[o + 5];
      return out;
    }
    while (k > 1) {
      const p = ((i - 1 + SIZE) % SIZE) * F;
      if (b[p] <= t) {
        const f = (t - b[p]) / (b[o] - b[p] || 1);
        out.x = b[p + 1] + (b[o + 1] - b[p + 1]) * f;
        out.y = b[p + 2] + (b[o + 2] - b[p + 2]) * f;
        out.z = b[p + 3] + (b[o + 3] - b[p + 3]) * f;
        out.yaw = b[p + 4] + angleDiff(b[p + 4], b[o + 4]) * f;
        out.pitch = b[p + 5] + (b[o + 5] - b[p + 5]) * f;
        return out;
      }
      i = (i - 1 + SIZE) % SIZE;
      o = i * F;
      k--;
    }
    out.x = b[o + 1]; out.y = b[o + 2]; out.z = b[o + 3];
    out.yaw = b[o + 4]; out.pitch = b[o + 5];
    return out;
  }
}
