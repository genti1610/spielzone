// Netcode building blocks shared by the two arena games: a compact text codec (the relay carries JSON strings),
// a jitter buffer with one playback clock per sender, and a clock that also beats in a background tab.

// 92 printable characters that JSON does not escape: one character is one byte on the wire.
const CODES = [33];
for (let c = 35; c < 127; c++) if (c !== 92) CODES.push(c);
const BASE = CODES.length;
const CHARS = CODES.map((c) => String.fromCharCode(c));
const VALUE = new Uint8Array(128);
CODES.forEach((c, i) => (VALUE[c] = i));
const LIMIT = [1, BASE, BASE ** 2, BASE ** 3, BASE ** 4, BASE ** 5];
const TAU = Math.PI * 2;

/** Unsigned integer with n characters, clamped. */
export function u(v, n = 1) {
  let left = Math.max(0, Math.min(LIMIT[n] - 1, Math.round(v) || 0));
  let s = '';
  for (let i = 0; i < n; i++) {
    s = CHARS[left % BASE] + s;
    left = Math.floor(left / BASE);
  }
  return s;
}
const HALF = LIMIT[3] >> 1;
/** Position: 3 characters, steps of 0.006, +-2330 units. */
export const pos = (v) => u(v / 0.006 + HALF, 3);
/** Rough position: 2 characters, steps of 0.55, +-2320 units. */
export const spot = (v) => u(v / 0.55 + 4232, 2);
export const roughly = (v) => Math.round(v / 0.55) * 0.55;
export const ang = (a) => u((((a % TAU) + TAU) % TAU) / TAU * LIMIT[2], 2);
/** Milliseconds, five characters. */
export const ms = (t) => u(t, 5);

export class Reader {
  constructor(text) {
    this.s = String(text);
    this.i = 0;
  }
  get left() {
    return this.s.length - this.i;
  }
  /** NaN past the end, so broken messages are easy to refuse. */
  u(n = 1) {
    let v = 0;
    for (let k = 0; k < n; k++) v = v * BASE + VALUE[this.s.charCodeAt(this.i++)];
    return v;
  }
  pos() {
    return (this.u(3) - HALF) * 0.006;
  }
  spot() {
    return (this.u(2) - 4232) * 0.55;
  }
  ang() {
    const a = (this.u(2) / LIMIT[2]) * TAU;
    return a > Math.PI ? a - TAU : a;
  }
}

export const wrapAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

/**
 * Samples of one sender on the sender's own clock.
 *   push(t, data, now)   a sample arrived (t in the sender's milliseconds)
 *   step(now, dt)        moves the playback time `at`; the delay follows the measured jitter
 *   around(t)            [older, newer, f]; f > 1 means the data has run dry for f - 1 steps
 */
export class Stream {
  constructor(step) {
    this.nominal = step;
    this.reset();
  }

  reset() {
    this.list = [];
    this.late = [];
    this.delay = this.nominal + 20;
    this.base = 0;
    this.at = 0;
    this.synced = false;
  }

  get newest() {
    return this.list.length ? this.list[this.list.length - 1].t : -Infinity;
  }

  push(t, data, now, fresh = true) {
    if (!Number.isFinite(t) || t <= this.newest + 5) return false;
    this.list.push({ t, data });
    if (this.list.length > 60) this.list.shift();
    if (fresh) this.arrived(t - now, now);
    return true;
  }

  arrived(offset, now) {
    this.late.push([offset, now]);
    while (this.late.length > 60 || now - this.late[0][1] > 4000) this.late.shift();
    const sorted = this.late.map((e) => e[0]).sort((a, b) => a - b);
    this.base = sorted[sorted.length - 1];
    const spread = this.base - sorted[Math.floor((sorted.length - 1) * 0.1)];
    const want = Math.max(this.nominal + 14, Math.min(230, this.nominal + 10 + spread));
    this.delay += (want - this.delay) * (want > this.delay ? 0.25 : 0.03);
  }

  step(now, dt) {
    if (!this.list.length) return false;
    const target = now + this.base - this.delay;
    const d = dt * 1000;
    if (!this.synced || Math.abs(target - this.at) > 500) {
      this.at = target;
      this.synced = true;
    } else {
      const drift = target - (this.at + d);
      this.at += d + Math.max(-0.12 * d, Math.min(0.1 * d, drift * 0.1));
    }
    while (this.list.length > 3 && this.list[1].t < this.at - 400) this.list.shift();
    return true;
  }

  around(t = this.at) {
    const l = this.list;
    let i = l.length - 1;
    if (i < 0) return null;
    while (i > 0 && l[i].t > t) i--;
    const a = l[i];
    const b = l[i + 1];
    if (b) return [a, b, Math.max(0, (t - a.t) / (b.t - a.t))];
    return [a, null, t - a.t];
  }
}

/** Calls fn about 50 times a second, also while the tab is hidden (a worker keeps the beat). */
export function backgroundClock(fn) {
  let worker = null;
  let url = '';
  let timer = 0;
  try {
    url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),20)'], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = fn;
  } catch {
    timer = setInterval(fn, 20);
  }
  return () => {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    clearInterval(timer);
  };
}

/** Small seeded generator: host and guests build the same arena from one number. */
export function seeded(seed) {
  let a = (seed * 7919 + 104729) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
