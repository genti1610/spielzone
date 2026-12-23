// Food of the big arenas. The ground food is computed from a seed, chunk by chunk, so a world of fifty screens costs
// neither start-up time nor network: only "eaten" is ever remembered or sent. Dropped mass lives in a ring of slots.

const mix = (a) => {
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
  return (a ^ (a >>> 16)) >>> 0;
};

export class Field {
  /**
   * half    half the world's width
   * chunk   width of a chunk, `per` pellets in each, `groups` of them in little heaps
   * back    seconds until an eaten pellet is there again
   */
  constructor({ seed, half, chunk, per, groups = 0, spread = 3, back = 40, colours = 6, values = [1], inside = null }) {
    Object.assign(this, { seed, half, chunk, per, groups, spread, back, colours, values, inside });
    this.n = Math.ceil((half * 2) / chunk);
    const all = this.n * this.n * per;
    this.x = new Float32Array(all);
    this.y = new Float32Array(all);
    this.v = new Uint8Array(all);
    this.c = new Uint8Array(all);
    this.gone = new Float32Array(all);
    this.ready = new Uint8Array(this.n * this.n);
    this.eaten = []; // [index, time], oldest first
  }

  fill(k) {
    this.ready[k] = 1;
    const { chunk, per, groups, half } = this;
    const x0 = (k % this.n) * chunk - half;
    const y0 = Math.floor(k / this.n) * chunk - half;
    let h = mix(this.seed * 31 + k * 977 + 7);
    const rnd = () => (h = mix(h + 0x9e3779b9)) / 4294967296;
    let gx = 0;
    let gy = 0;
    let gc = 0;
    for (let j = 0; j < per; j++) {
      const i = k * per + j;
      const heap = j < groups * 6;
      if (heap && j % 6 === 0) {
        gx = rnd() * chunk;
        gy = rnd() * chunk;
        gc = Math.floor(rnd() * this.colours);
      }
      const x = x0 + (heap ? Math.min(chunk, Math.max(0, gx + (rnd() + rnd() - 1) * this.spread)) : rnd() * chunk);
      const y = y0 + (heap ? Math.min(chunk, Math.max(0, gy + (rnd() + rnd() - 1) * this.spread)) : rnd() * chunk);
      this.x[i] = x;
      this.y[i] = y;
      this.c[i] = heap ? gc : Math.floor(rnd() * this.colours);
      this.v[i] = this.inside && !this.inside(x, y) ? 0 : this.values[Math.floor(rnd() * this.values.length)];
    }
  }

  /** Calls fn(index) for every pellet that is there inside the rectangle's chunks. */
  each(x0, y0, x1, y1, t, fn) {
    const { chunk, half, n, per } = this;
    const a = Math.max(0, Math.floor((x0 + half) / chunk));
    const b = Math.min(n - 1, Math.floor((x1 + half) / chunk));
    const c = Math.max(0, Math.floor((y0 + half) / chunk));
    const d = Math.min(n - 1, Math.floor((y1 + half) / chunk));
    for (let cy = c; cy <= d; cy++) {
      for (let cx = a; cx <= b; cx++) {
        const k = cy * n + cx;
        if (!this.ready[k]) this.fill(k);
        for (let i = k * per, e = i + per; i < e; i++) if (this.v[i] && this.gone[i] <= t) fn(i);
      }
    }
  }

  eat(i, t, back = this.back) {
    this.gone[i] = t + back;
    if (back !== this.back) return;
    this.eaten.push([i, t]);
    if (this.eaten.length > 400 && this.eaten[0][1] < t - this.back) {
      let k = 0;
      while (k < this.eaten.length && this.eaten[k][1] < t - this.back) k++;
      this.eaten.splice(0, k);
    }
  }
}

const SLOTS = 8192;
const CELL = 14;
export const valueCode = (v) => Math.max(0, Math.min(91, Math.round(Math.log(v / 0.4) / Math.log(1.08))));
export const valueOf = (c) => 0.4 * 1.08 ** c;

/** Mass lying around: remains, boost trails. Every piece disappears by itself after `life` seconds. */
export class Drops {
  constructor(life) {
    this.life = life;
    this.x = new Float32Array(SLOTS);
    this.y = new Float32Array(SLOTS);
    this.v = new Float32Array(SLOTS); // 0 = empty
    this.c = new Uint8Array(SLOTS);
    this.t = new Float32Array(SLOTS);
    this.hide = new Float32Array(SLOTS); // a guest ate it on its own screen, the host has not said so yet
    this.key = new Int32Array(SLOTS);
    this.grid = new Map();
    this.next = 0;
    this.old = 0;
  }

  static key(x, y) {
    return (Math.floor(y / CELL) + 500) * 1000 + Math.floor(x / CELL) + 500;
  }

  put(x, y, v, c, t, slot = this.next) {
    if (this.v[slot]) this.remove(slot);
    this.x[slot] = x;
    this.y[slot] = y;
    this.v[slot] = v;
    this.c[slot] = c;
    this.t[slot] = t;
    this.hide[slot] = 0;
    const k = (this.key[slot] = Drops.key(x, y));
    const list = this.grid.get(k);
    if (list) list.push(slot);
    else this.grid.set(k, [slot]);
    this.next = (slot + 1) % SLOTS;
    return slot;
  }

  remove(slot) {
    if (!this.v[slot]) return;
    this.v[slot] = 0;
    const list = this.grid.get(this.key[slot]);
    list.splice(list.indexOf(slot), 1);
    if (!list.length) this.grid.delete(this.key[slot]);
  }

  each(x0, y0, x1, y1, fn) {
    for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
        const list = this.grid.get((cy + 500) * 1000 + cx + 500);
        if (list) for (let i = list.length - 1; i >= 0; i--) fn(list[i]);
      }
    }
  }

  expire(t) {
    // Slots are handed out in order and all live equally long, so the oldest is always next in line.
    for (let n = 0; n < 40 && this.old !== this.next; n++) {
      if (this.v[this.old] && this.t[this.old] > t - this.life) return;
      this.remove(this.old);
      this.old = (this.old + 1) % SLOTS;
    }
  }
}
