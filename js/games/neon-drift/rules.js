// Neon Drift rules: a glider on three lanes. No drawing and no DOM, so a test can drive the course as well.
// The course depends only on the seed and on the distance, never on time or on what the player does:
// everybody in a race meets the same rows, at any frame rate.
import { clamp, rng } from '../prism/kit.js';

export const DT = 1 / 120;
export const LANE = 134; // lane width in road units
export const PZ = 185; // distance from the camera to the craft
export const FAR = 3500;
const RATE = 16; // how fast the craft slides into its lane
export const ZONE = 15; // seconds of normal driving per zone
const RAMP = 3; // a new zone speeds up within this time
export const BOOST = 1.45;
export const DASH = 0.38;
const FAST = { dash: 1.48, boost: 1.38 };
export const COOL = 1.85;
const GRACE = 0.3; // blocks stay harmless this long after a boost or dash
const NOSE = 40;
const TAIL = 26;
const HIT = LANE * 0.47; // half widths of craft and block together, close to what is drawn
const LANES = [-1, 0, 1];

export const zoneSpeed = (n) => 2600 - 1550 * Math.exp(-(n - 1) / 4.2);
export const zoneOf = (tau) => 1 + Math.floor(tau / ZONE);
export function speedAt(tau) {
  const n = zoneOf(tau);
  const v = zoneSpeed(n);
  const from = n === 1 ? v * 0.86 : zoneSpeed(n - 1);
  return from + (v - from) * Math.min(1, (tau - (n - 1) * ZONE) / RAMP);
}
const starts = [0, 0];
/** Road position after tau seconds of driving without any boost. */
export function posAt(tau) {
  const n = zoneOf(tau);
  for (let i = starts.length; i <= n; i++) {
    const v = zoneSpeed(i - 1);
    const from = i === 2 ? v * 0.86 : zoneSpeed(i - 2);
    starts[i] = starts[i - 1] + (RAMP * (from + v)) / 2 + (ZONE - RAMP) * v;
  }
  const t = tau - (n - 1) * ZONE;
  const v = zoneSpeed(n);
  const from = n === 1 ? v * 0.86 : zoneSpeed(n - 1);
  return starts[n] + (t < RAMP ? from * t + ((v - from) * t * t) / (2 * RAMP) : (RAMP * (from + v)) / 2 + (t - RAMP) * v);
}

/** Seconds between two rows. */
export const interval = (zone) => Math.max(0.5, 0.96 * 0.925 ** (zone - 1));

/* ---- Course ---- */

export function createCourse(seed) {
  const rand = rng(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  let tau = 1.6;
  let open = LANES; // lanes a surviving craft can be in
  let end = 0; // where the last row ends
  let group = 0;
  let lastPad = 0;
  let nextShield = 9;
  let previous = '';
  let out = [];

  function coins(from, to, lane, always = false) {
    const room = to - from;
    if (tau > nextShield && room > 300) {
      nextShield = tau + 15 + rand() * 8;
      out.push({ kind: 'shield', lane, s: from + room / 2, h: 34, depth: 36 });
      return;
    }
    const n = Math.min(6, Math.floor((room - 330) / 120) + 1);
    if (n < 3 || (!always && rand() > 0.42)) return;
    group += 1;
    const first = from + (room - (n - 1) * 120) / 2 + 30;
    for (let i = 0; i < n; i++) out.push({ kind: 'coin', lane, s: first + i * 120, h: 34, depth: 30, group, of: n });
  }

  /**
   * One row. k: distance to the row before, in normal gaps.
   * blocks: lanes, or { lane, from } for a block that changes lane on its way, or { lane, depth } for a long wall.
   */
  function row(k, blocks, { pad = null, treat = null, tall = rand() < 0.35 } = {}) {
    const zone = zoneOf(tau);
    const list = blocks.map((b) => (typeof b === 'number' ? { lane: b } : b));
    const free = LANES.filter((l) => !list.some((b) => b.lane === l));
    // whoever got through the last row must be able to reach a free lane of this one
    const hops = Math.max(...open.map((a) => Math.min(...free.map((b) => Math.abs(a - b)))));
    tau += Math.max(interval(zone) * k, 0.4 + 0.2 * Math.max(0, hops - 1));
    const s = posAt(tau);
    const near = free.filter((l) => open.some((a) => Math.abs(a - l) <= 1));
    coins(end, s, treat ?? pick(near.length ? near : free), treat !== null);
    let deepest = 0;
    for (const b of list) {
      const mover = b.from !== undefined;
      const depth = b.depth || (mover ? 74 : 92);
      deepest = Math.max(deepest, depth);
      out.push({ kind: mover ? 'mover' : 'wall', lane: b.lane, from: b.from ?? b.lane, s, h: b.h || (mover ? 50 : b.depth ? 40 : tall ? 86 : 62), depth, v: speedAt(tau) });
    }
    if (pad === null && free.length && tau - lastPad > 5 && rand() < 0.26) pad = pick(free);
    if (pad !== null) {
      lastPad = tau;
      out.push({ kind: 'pad', lane: pad, s: s + (list.length ? 60 : 0), h: 2, depth: 155 });
    }
    if (deepest > 200) tau += deepest / speedAt(tau);
    end = s + deepest;
    open = free;
    return s;
  }

  const others = (l) => LANES.filter((x) => x !== l);
  const PATTERNS = {
    single: [1, 5, () => { for (let i = 0; i < 2; i++) row(1, [pick(LANES)]); }],
    pair: [1, 4, () => { row(1, others(pick(LANES))); }],
    stairs: [1, 3, () => { const d = rand() < 0.5 ? 1 : -1; for (const l of [-d, 0, d]) row(0.72, [l]); }],
    free: [1, 1, () => { const l = pick(LANES); row(0.9, [], { treat: l }); row(0.7, [], { treat: clamp(l + (l > 0 ? -1 : 1), -1, 1) }); }],
    slalom: [2, 3, () => { let l = pick([-1, 1]); const d = -l; for (let i = 0; i < 3; i++, l += d) row(i ? 0.86 : 1.1, others(l), { treat: l }); }],
    checker: [2, 3, () => { row(1, [0]); row(0.9, [-1, 1]); row(0.9, [0]); }],
    mover: [2, 4, () => { const from = pick(LANES); const to = from === 0 ? pick([-1, 1]) : 0; row(1.05, [{ lane: to, from }]); }],
    tunnel: [2, 2, () => { const l = pick(LANES); const depth = 700 + rand() * 700; const s = row(1.15, others(l).map((lane) => ({ lane, depth }))); coins(s + 60, s + depth, l, true); }],
    split: [3, 2, () => { const depth = 600 + rand() * 500; const s = row(1.1, [{ lane: 0, depth }]); coins(s, s + depth, pick([-1, 1]), true); row(1, [pick([-1, 1])]); }],
    ram: [2, 2, () => { const l = pick(LANES); row(1, others(l).slice(0, 1), { pad: l }); for (let i = 0; i < 2; i++) row(0.62, [l]); }],
    swap: [4, 3, () => { const to = pick([-1, 1]); row(1.15, [-to, { lane: to, from: 0 }]); }], // the gap closes on one side and opens in the middle
    zigzag: [4, 3, () => { let l = pick([-1, 1]); for (let i = 0; i < 4; i++, l = -l) row(0.7, [l]); }],
    cross: [5, 3, () => { row(1.15, [{ lane: -1, from: 0 }]); row(0.8, [{ lane: 1, from: 0 }]); }],
    pincer: [6, 2, () => { row(1.2, [{ lane: -1, from: 0 }, 1]); row(1.05, others(pick([-1, 1]))); }],
    lane: [5, 2, () => { let l = pick(LANES); for (let i = 0; i < 3; i++) { const depth = 260; row(i ? 0.85 : 1.1, others(l).map((lane) => ({ lane, depth })), { treat: l }); l = l === 0 ? pick([-1, 1]) : 0; } }],
  };
  // every zone likes some patterns more than others
  const TASTE = [['stairs', 'free'], ['slalom', 'mover'], ['tunnel', 'ram'], ['swap', 'split'], ['cross', 'zigzag'], ['lane', 'slalom'], ['pincer', 'checker'], ['zigzag', 'swap']];

  return {
    /** Items up to road position s, in the order of the road. */
    until(s) {
      out = [];
      while (posAt(tau) < s) {
        const zone = zoneOf(tau);
        const likes = TASTE[(zone - 1) % TASTE.length];
        const pool = Object.entries(PATTERNS).filter(([name, [from]]) => from <= zone && name !== previous && !(name === 'pair' && tau < 8));
        const weight = ([name, [, w]]) => w * (likes.includes(name) ? 2.6 : 1);
        let r = rand() * pool.reduce((a, p) => a + weight(p), 0);
        const chosen = pool.find((p) => (r -= weight(p)) <= 0) || pool[0];
        [previous] = chosen;
        chosen[1][2]();
      }
      return out;
    },
  };
}

/** Lane of an item seen from `ahead` units before the craft. Moving blocks have settled well before they arrive. */
export function laneAt(it, ahead) {
  if (it.kind !== 'mover') return it.lane;
  const f = clamp((it.v * 1.15 - ahead) / (it.v * 0.72), 0, 1);
  return it.from + (it.lane - it.from) * f * f * (3 - 2 * f);
}

/* ---- Run ---- */

/** on(event, data): zone, dash, coin, line, shield, pad, smash, save, scrape, crash */
export function createRun({ seed, on = () => {} }) {
  const course = createCourse(seed);
  const s = {
    tau: 0, pos: 0, speed: speedAt(0), mult: 1, zone: 1, lane: 0, x: 0, px: 0, bank: 0, pbank: 0,
    score: 0, combo: 1, shield: false, dash: 0, cool: 0, boost: 0, ram: 0, items: [], dead: false, coins: 0,
  };
  const lines = new Map(); // coin line -> how many were taken
  let laid = 0;

  function points(n) { s.score += n; }

  function shift(dir) {
    if (s.dead) return false;
    const next = clamp(s.lane + dir, -1, 1);
    if (next === s.lane) return false;
    s.lane = next;
    return true;
  }
  function dash() {
    if (s.dead || s.cool > 0) return false;
    s.dash = DASH;
    s.cool = COOL;
    on('dash');
    return true;
  }

  function touch(it, wasBeside) {
    if (it.kind === 'coin') {
      it.gone = true;
      s.coins += 1;
      points(6 * s.combo);
      const got = (lines.get(it.group) || 0) + 1;
      lines.set(it.group, got);
      on('coin', got);
      if (got === it.of) {
        s.combo = Math.min(8, s.combo + 1);
        points(45 * s.combo);
        on('line', s.combo);
      }
    } else if (it.kind === 'shield') {
      it.gone = true;
      s.shield = true;
      points(100);
      on('shield');
    } else if (it.kind === 'pad') {
      if (it.used) return;
      it.used = true;
      s.boost = BOOST;
      points(110 * s.combo);
      on('pad');
    } else if (s.ram > 0) {
      it.gone = true;
      points(140 * s.combo);
      on('smash', it);
    } else if (wasBeside) {
      // Steered into the side of a block: bounce back into the own lane instead of a crash out of nowhere
      const side = Math.sign(s.px - it.lane * LANE) || 1;
      s.lane = clamp(it.lane + side, -1, 1);
      s.x = it.lane * LANE + side * HIT;
      on('scrape', { side });
    } else if (s.shield) {
      it.gone = true;
      s.shield = false;
      s.combo = Math.max(1, s.combo - 1);
      s.ram = GRACE;
      on('save', it);
    } else {
      s.dead = true;
      on('crash', it);
    }
  }

  function step() {
    s.px = s.x;
    s.pbank = s.bank;
    s.ppos = s.pos;
    if (s.dead) return;
    s.dash = Math.max(0, s.dash - DT);
    s.cool = Math.max(0, s.cool - DT);
    s.boost = Math.max(0, s.boost - DT);
    s.ram = s.dash > 0 || s.boost > 0 ? GRACE : Math.max(0, s.ram - DT);
    s.mult = (s.dash > 0 ? FAST.dash : 1) * (s.boost > 0 ? FAST.boost : 1);
    s.tau += DT * s.mult;
    s.pos = posAt(s.tau);
    s.speed = speedAt(s.tau) * s.mult;
    const zone = zoneOf(s.tau);
    if (zone !== s.zone) { s.zone = zone; on('zone', zone); }
    points(DT * 44 * s.combo * s.mult);

    const want = s.lane * LANE - s.x;
    s.x += want * Math.min(1, DT * RATE);
    s.bank += (clamp((want / LANE) * 0.52, -0.44, 0.44) - s.bank) * Math.min(1, DT * 15);

    lay();
    for (const it of s.items) {
      const ahead = it.s - s.pos;
      if (ahead > NOSE) { if (ahead > 2000) break; continue; }
      if (it.gone) continue;
      const now = ahead + it.depth >= -TAIL;
      if (!now) continue;
      const lane = it.lane * LANE;
      const reach = it.kind === 'wall' || it.kind === 'mover' ? HIT : LANE * 0.5;
      if (Math.abs(lane - s.x) >= reach) continue;
      touch(it, it.s - s.ppos <= NOSE && Math.abs(lane - s.px) >= reach);
      if (s.dead) break;
    }
  }

  /** Lays the road ahead and forgets what is behind. */
  function lay() {
    if (laid < s.pos + FAR) {
      laid = s.pos + FAR + 1500;
      s.items.push(...course.until(laid).sort((a, b) => a.s - b.s));
    }
    if (s.items.length && s.items[0].s + s.items[0].depth < s.pos - 200) s.items = s.items.filter((it) => it.s + it.depth > s.pos - 160);
  }

  /** Shows somebody else's glider on this road, for watching: o from between() or onward(). Only ever forwards. */
  function follow(o) {
    s.tau = o.tau;
    s.pos = s.ppos = posAt(o.tau);
    s.x = s.px = o.x;
    s.bank = s.pbank = o.bank;
    s.lane = o.lane;
    s.dash = o.dash;
    s.boost = o.boost;
    s.shield = o.shield;
    s.ram = o.dash > 0 || o.boost > 0 ? GRACE : 0;
    s.speed = speedAt(o.tau) * (o.dash > 0 ? FAST.dash : 1) * (o.boost > 0 ? FAST.boost : 1);
    const zone = zoneOf(o.tau);
    if (zone !== s.zone) { s.zone = zone; on('zone', zone); }
    lay();
    for (const it of s.items) {
      const ahead = it.s - s.pos;
      if (ahead > NOSE) break;
      if (it.gone || it.kind === 'pad' || ahead + it.depth < -TAIL || Math.abs(it.lane * LANE - s.x) >= HIT) continue;
      // what the glider took or rammed is gone; walls only disappear while it can ram
      if (it.kind === 'coin' || it.kind === 'shield') it.gone = true;
      else if (s.ram > 0) { it.gone = true; on('smash', it); }
    }
  }

  return { s, step, shift, dash, follow };
}

/* ---- The gliders of the others: [time, tau, x, lane, dash, boost, shield] ---- */

export const FIRST = [0, 0, 0, 0, 0, 0];
export const sampleOf = (s) => [Math.round(s.tau * 1000) / 1000, Math.round(s.x), s.lane, Math.round(s.dash * 1000), Math.round(s.boost * 1000), s.shield ? 1 : 0];
/** State some ms after a sample if nobody touches the controls. */
export function onward(a, ms) {
  const [, tau, x, lane, dash, boost, shield] = a;
  const d = Math.min(ms, dash);
  const b = Math.min(ms, boost);
  const both = Math.min(d, b);
  const extra = (d - both) * (FAST.dash - 1) + (b - both) * (FAST.boost - 1) + both * (FAST.dash * FAST.boost - 1);
  const want = (lane * LANE - x) * (1 - DT * RATE) ** (ms / 1000 / DT);
  return { tau: tau + (ms + extra) / 1000, x: lane * LANE - want, lane, bank: clamp((want / LANE) * 0.42, -0.4, 0.4), dash: (dash - d) / 1000, boost: (boost - b) / 1000, shield: Boolean(shield) };
}
/** State between two samples. */
export function between(a, b, k, ms) {
  const o = onward(a, k * ms);
  o.tau = a[1] + (b[1] - a[1]) * k;
  return o;
}
