// Rules of Gravity Flip: course, runner, solver. No DOM, used by the game, the demo in the menu and the tests.
import { CHUNKS, LEVELS, chunk } from './chunks.js';

export const DT = 1 / 120;
export const R = { hw: 0.27, h: 1.2, G: 38, V0: 4, VMAX: 17, coyote: 0.08, buffer: 0.12 };
export const DIFFS = {
  leicht: { name: 'Leicht', speed: 0.88, lives: 99, flags: true, text: 'Etwas langsamer, beliebig viele Versuche' },
  normal: { name: 'Normal', speed: 1, lives: 5, flags: true, text: 'Fünf Versuche je Level' },
  schwer: { name: 'Schwer', speed: 1.14, lives: 3, flags: false, text: 'Schneller, drei Versuche, keine Checkpoints' },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- Course ---- */

export function createCourse(v) {
  return { v, parts: [], w: 0, flags: [], goal: Infinity };
}

export function addChunk(course, c) {
  const part = { ...c, x0: course.w, i: course.parts.length, marks: [], movers: [] };
  c.rows.forEach((row, r) => [...row].forEach((ch, x) => {
    if ('oSOsj><='.includes(ch)) {
      // switches and trampolines sit on whatever block is next to them
      const down = r < 7 && '#AB'.includes(c.rows[r + 1][x]);
      part.marks.push({ k: ch, x: part.x0 + x + 0.5, y: 7.5 - r, side: down ? -1 : 1, id: part.i * 1000 + part.marks.length });
    }
  }));
  for (const [k, x, y, ...p] of c.m) {
    if (k === 'kugel') part.movers.push({ k, x: part.x0 + x, y, r: 0.5, sp: p[0] });
    else if (k === 'quirl') part.movers.push({ k, x: part.x0 + x, y, r: 0.55, amp: p[0], per: p[1], ph: p[2] });
    else part.movers.push({ k, x: part.x0 + x, y, w: p[0], h: p[1], amp: p[2], per: p[3], ph: p[4] });
  }
  course.parts.push(part);
  course.w += c.w;
  return part;
}

export function buildLevel(index) {
  const level = LEVELS[index];
  const course = createCourse(level.v);
  for (const word of level.c.split(' ')) {
    if (word === '|') course.flags.push(course.w + 0.5);
    else addChunk(course, chunk(word));
  }
  course.goal = course.w + 3;
  addChunk(course, chunk('start'));
  course.parts.at(-1).marks.length = 0;
  addChunk(course, { ...chunk('start') });
  course.parts.at(-1).marks.length = 0;
  course.stars = course.parts.reduce((n, p) => n + p.marks.filter((m) => m.k === 'S').length, 0);
  course.coins = course.parts.reduce((n, p) => n + p.marks.filter((m) => m.k === 'o').length, 0);
  return course;
}

/** Endless course: pieces get harder; every piece is proven for every pace up to ENDLESS_MAX by the test. */
export const ENDLESS_MAX = 11.5;
export const endlessPool = (d) => Object.values(CHUNKS).filter((c) => c.d > 0 && c.d <= d);
export function extendEndless(course, rand) {
  const n = course.parts.length;
  if (n === 0) return addChunk(course, chunk('start'));
  const top = Math.min(5, 1 + n / 5);
  const low = Math.min(3, Math.floor(n / 14));
  const last = course.parts.slice(-4).map((p) => p.id.replace('!', ''));
  const pool = endlessPool(top).filter((c) => c.d >= low && !last.includes(c.id));
  const c = pool[Math.floor(rand() * pool.length)];
  const next = rand() < 0.5 ? chunk(`!${c.id}`) : c;
  // three plain blocks to land and look ahead, so any piece can follow any other
  return addChunk(course, { ...next, w: next.w + 3, rows: next.rows.map((r, i) => r + (i % 7 ? '...' : '###')) });
}

const partAt = (course, x) => {
  let lo = 0;
  let hi = course.parts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (course.parts[mid].x0 <= x) lo = mid;
    else hi = mid - 1;
  }
  return course.parts[lo];
};
export { partAt };

/** Where a moving thing is while the runner is at px. */
export function moverPos(m, px) {
  if (m.k === 'kugel') return [m.x + (m.x - px) * m.sp, m.y];
  const p = (px - m.x) / m.per + m.ph;
  if (m.k === 'stampf') {
    const f = p - Math.floor(p);
    // waits, trembles, slams, goes back slowly
    const k = f < 0.5 ? 0 : f < 0.58 ? ((f - 0.5) / 0.08) ** 2 : f < 0.72 ? 1 : 1 - (f - 0.72) / 0.28;
    return [m.x, m.y - m.amp * k];
  }
  return [m.x, m.y + m.amp * Math.sin(p * Math.PI * 2)];
}

/* ---- Runner ---- */

const body = (g) => ({ y: g < 0 ? 1 + R.h / 2 : 7 - R.h / 2, vy: 0, g, ground: true, coy: 0 });

export function createRun(course, { x = 1.5, g = -1, speed = 1 } = {}) {
  return { course, x, tempo: 1, gate: 1, speed, a: body(g), b: null, buf: 0, air: 0, sw: 0, swPart: -1, used: new Set(), dead: null, t: 0, ev: null, noTwin: false };
}

/** Copy for the solver: shares the course, drops the events. */
export function clone(s) {
  return { ...s, a: { ...s.a }, b: s.b && { ...s.b }, used: s.used, ev: null };
}

const emit = (s, k, p) => { if (s.ev) s.ev.push({ k, ...p }); };

export function tap(s) { s.buf = R.buffer; }

function hitsPart(s, part, p, x) {
  // returns 'solid' handling through resolve
  const l = x - R.hw;
  const r = x + R.hw;
  const swOn = s.swPart === part.i && s.sw % 2 === 1;
  const c0 = Math.max(0, Math.floor(l - part.x0));
  const c1 = Math.min(part.w - 1, Math.floor(r - part.x0));
  for (let c = c0; c <= c1; c++) {
    for (let row = 0; row < 8; row++) {
      const ch = part.rows[row][c];
      if (ch === '.') continue;
      const y0 = 7 - row;
      if (ch === '#' || (ch === 'A' && !swOn) || (ch === 'B' && swOn)) {
        const why = solid(p, y0, y0 + 1);
        if (why) return why;
      } else if (ch === '^' || ch === 'v') {
        const cx = part.x0 + c + 0.5;
        const s0 = ch === '^' ? y0 : y0 + 0.42;
        if (Math.abs(x - cx) < R.hw + 0.13 && p.y - R.h / 2 < s0 + 0.58 && p.y + R.h / 2 > s0) return 'stachel';
      }
    }
  }
  for (const m of part.movers) {
    if (Math.abs(m.x - x) > 9) continue;
    const [mx, my] = moverPos(m, x);
    if (m.w) {
      if (r > mx - m.w / 2 && l < mx + m.w / 2) {
        const why = solid(p, my - m.h / 2, my + m.h / 2);
        if (why) return why;
      }
    } else {
      const dx = Math.max(Math.abs(mx - x) - R.hw * 0.8, 0);
      const dy = Math.max(Math.abs(my - p.y) - R.h * 0.42, 0);
      if (dx * dx + dy * dy < (m.r * 0.86) ** 2) return 'kugel';
    }
  }
  return null;
}

/** Contact with a block between y0 and y1: stand on it, be pushed by it, or crash into it. */
function solid(p, y0, y1) {
  const lo = p.y - R.h / 2;
  const hi = p.y + R.h / 2;
  if (hi <= y0 || lo >= y1) return null;
  const reach = 0.3 + Math.abs(p.vy) * DT;
  const up = y1 - lo; // how deep the lower end is in the block
  const down = hi - y0;
  if (p.g < 0 && up <= reach) { p.y = y1 + R.h / 2; if (p.vy <= 0) { p.vy = 0; p.land = true; } return null; }
  if (p.g > 0 && down <= reach) { p.y = y0 - R.h / 2; if (p.vy >= 0) { p.vy = 0; p.land = true; } return null; }
  if (p.g < 0 && down <= 0.2) { p.y = y0 - R.h / 2; p.squash = true; return p.land ? 'klemme' : null; }
  if (p.g > 0 && up <= 0.2) { p.y = y1 + R.h / 2; p.squash = true; return p.land ? 'klemme' : null; }
  return 'wand';
}

function flip(s, p, how) {
  p.g = -p.g;
  p.vy = p.g * R.V0;
  p.ground = false;
  p.coy = 0;
  if (p === s.a) emit(s, 'flip', { how, y: p.y, g: p.g });
}

export function step(s) {
  if (s.dead) return;
  s.t += DT;
  const { course } = s;
  if (course.endless) course.v = Math.min(ENDLESS_MAX / s.speed, 7.2 + s.x * 0.0045);
  const v = course.v * s.speed * s.tempo;
  const dx = v * DT;
  s.x += dx;
  const x = s.x;
  const part = partAt(course, x);
  if (s.swPart !== part.i) { s.swPart = part.i; s.sw = 0; }

  // zones
  let zone = null;
  for (const [a, b, k] of part.z) if (x >= part.x0 + a && x < part.x0 + b) zone = k;
  if (zone !== s.zone) { s.zone = zone; if (zone) emit(s, 'zone', { zone }); }
  if (zone === 'sturz') s.tempo = Math.min(1.5, s.tempo + dx * 0.03);
  else if (zone === 'steig') s.tempo = Math.max(0.68, s.tempo - dx * 0.025);
  else s.tempo += Math.sign(s.gate - s.tempo) * Math.min(Math.abs(s.gate - s.tempo), dx * 0.12);

  // the twin comes and goes with its piece
  if (part.t && !s.b && x - part.x0 < 1.5) { s.b = body(-s.a.g); emit(s, 'twin', {}); }
  if (!part.t && s.b) { s.b = null; emit(s, 'twinOff', {}); }

  s.buf = Math.max(0, s.buf - DT);
  const wish = s.buf > 0 && zone !== 'sperre';
  let used = false;
  for (const p of s.b ? [s.a, s.b] : [s.a]) {
    if (p.ground) p.coy = R.coyote;
    else p.coy = Math.max(0, p.coy - DT);
    if (wish) {
      if (p.coy > 0) { flip(s, p, 'boden'); used = true; }
      else if (zone === 'leicht' && Math.abs(p.vy) > 1.5) { flip(s, p, 'luft'); used = true; }
      else if (p === s.a && s.air > 0) { s.air -= 1; flip(s, p, 'ring'); used = true; }
      else if (s.b && used) flip(s, p, 'boden');
    }
    if ((zone === 'hoch' && p.g < 0) || (zone === 'runter' && p.g > 0)) flip(s, p, 'zone');
    const k = zone === 'leicht' ? 0.3 : zone === 'schwer' ? 2 : 1;
    p.vy += p.g * R.G * k * DT;
    const cap = zone === 'leicht' ? 6.5 : R.VMAX * (zone === 'schwer' ? 1.3 : 1);
    p.vy = Math.max(-cap, Math.min(cap, p.vy));
    p.y += p.vy * DT;
    const was = p.ground;
    p.land = false;
    let why = hitsPart(s, part, p, x);
    if (!why && x - R.hw < part.x0 && part.i > 0) why = hitsPart(s, course.parts[part.i - 1], p, x);
    else if (!why && x + R.hw >= part.x0 + part.w && course.parts[part.i + 1]) why = hitsPart(s, course.parts[part.i + 1], p, x);
    if (why) { s.dead = why; s.deadB = p !== s.a; emit(s, 'dead', { why }); return; }
    p.ground = p.land;
    if (p.ground && !was) { if (p === s.a) { s.air = 0; emit(s, 'land', { y: p.y, g: p.g }); } }
    if (p.y < -1.6 || p.y > 9.6) { s.dead = 'sturz'; s.deadB = p !== s.a; emit(s, 'dead', { why: 'sturz' }); return; }
  }
  if (used) s.buf = 0;

  // things to touch
  for (const m of part.marks) {
    const ddx = m.x - x;
    if (ddx > 1 || ddx < -1) continue;
    if (m.k === '>' || m.k === '<' || m.k === '=') {
      const g = m.k === '>' ? 1.35 : m.k === '<' ? 0.75 : 1;
      if (ddx <= 0 && s.gate !== g) { s.gate = g; emit(s, 'tempo', { g }); }
      continue;
    }
    if (s.used.has(m.id)) continue;
    for (const p of s.b ? [s.a, s.b] : [s.a]) {
      const dy = Math.abs(m.y - p.y);
      const adx = Math.abs(ddx);
      let hit = false;
      if (m.k === 'o' || m.k === 'S') hit = adx < 0.62 && dy < 1.05;
      else if (m.k === 'O') hit = adx < 0.8 && dy < 1.25;
      else hit = adx < 0.5 && dy < 0.62 && p.ground;
      if (!hit) continue;
      s.used = new Set(s.used).add(m.id);
      if (m.k === 's') { s.sw += 1; emit(s, 'schalter', { m }); }
      else if (m.k === 'j') { flip(s, p, 'trampolin'); p.vy = p.g * 9; if (p === s.a) emit(s, 'trampolin', { m }); }
      else if (m.k === 'O') { s.air = 1; emit(s, 'ring', { m }); }
      else emit(s, 'coin', { m });
      break;
    }
  }
  if (x >= course.goal) { s.dead = 'ziel'; emit(s, 'goal', {}); }
}

/* ---- The runners of the others: [time in ms, x, then y, vy, g, ground, acceleration of the runner and of the twin] ---- */

const NOBODY = [0, 0, 0, 0, 0];
const round = (v, n) => Math.round(v * n) / n;
const pull = (s, p) => {
  const k = s.zone === 'leicht' ? 0.3 : s.zone === 'schwer' ? 2 : 1;
  const cap = s.zone === 'leicht' ? 6.5 : R.VMAX * (s.zone === 'schwer' ? 1.3 : 1);
  return p.ground || Math.abs(p.vy) >= cap ? 0 : round(p.g * R.G * k, 10);
};
export const sampleOf = (s) => [round(s.x, 100), ...[s.a, s.b].flatMap((p) => (p ? [round(p.y, 1000), round(p.vy, 100), p.g, p.ground ? 1 : 0, pull(s, p)] : NOBODY))];
export const FIRST = [1.5, 1 + R.h / 2, 0, -1, 1, 0, ...NOBODY];
function bodyBetween(a, b, k, s) {
  const [y, vy, g, ground, acc] = a;
  if (!g) return null;
  const o = { y, vy, g, ground: Boolean(ground) };
  if (o.ground) {
    // a moving floor carries; a turn starts from the floor
    if (b[3] && Math.abs(b[0] - y) < 2) o.y += (b[0] - y) * k;
    return o;
  }
  o.y += vy * s + (acc / 2) * s * s;
  o.vy += acc * s;
  if (b[3] && b[2] === g) o.y = g < 0 ? Math.max(o.y, b[0]) : Math.min(o.y, b[0]);
  return o;
}
/** State between two samples. Every turn, landing and change of the fall is a sample, so the way between them is a plain parabola. */
export function between(p, q, k, ms) {
  const s = (k * ms) / 1000;
  return { x: p[1] + (q[1] - p[1]) * k, a: bodyBetween(p.slice(2, 7), q.slice(2, 7), k, s), b: bodyBetween(p.slice(7), q.slice(7), k, s) };
}
/** Pace of the endless course at a place, without zones. */
export const paceAt = (x) => Math.min(ENDLESS_MAX, 7.2 + x * 0.0045);

/** Shows somebody else's run on this course, for watching. Only ever forwards. */
export function follow(s, o) {
  const { course } = s;
  const before = s.a;
  const twin = s.b;
  Object.assign(s, { x: o.x, a: { ...o.a }, b: o.b && { ...o.b } });
  course.v = paceAt(s.x);
  const part = partAt(course, s.x);
  if (s.swPart !== part.i) { s.swPart = part.i; s.sw = 0; }
  s.zone = null;
  for (const [a, b, k] of part.z) if (s.x >= part.x0 + a && s.x < part.x0 + b) s.zone = k;
  if (before.g !== s.a.g) emit(s, 'flip', { how: 'boden', y: s.a.y, g: s.a.g });
  else if (s.a.ground && !before.ground) emit(s, 'land', { y: s.a.y, g: s.a.g });
  if (s.b && !twin) emit(s, 'twin', {});
  if (!s.b && twin) emit(s, 'twinOff', {});
  for (const m of part.marks) {
    if (Math.abs(m.x - s.x) > 0.62 || s.used.has(m.id) || !'oSOs'.includes(m.k)) continue;
    const hit = (p) => p && (m.k === 's' ? p.ground && Math.abs(m.x - s.x) < 0.5 && Math.abs(m.y - p.y) < 0.62 : Math.abs(m.y - p.y) < 1.05);
    if (!hit(s.a) && !hit(s.b)) continue;
    s.used = new Set(s.used).add(m.id);
    if (m.k === 's') s.sw += 1;
    emit(s, m.k === 's' ? 'schalter' : m.k === 'O' ? 'ring' : 'coin', { m });
  }
}

/* ---- Solver: is there a way through, and how exactly must one tap? ----
   Breadth first over the time. A tap may come up to `slack` ticks late; the plan only counts when every
   delay survives. Returns { ok, x, taps } with the tick of each tap. */

const key = (s) => `${Math.round(s.a.y * 24)},${Math.round(s.a.vy * 2)},${s.a.g},${s.air},${s.sw},${s.pend | 0},${Math.round(s.buf * 60)}${s.b ? `|${Math.round(s.b.y * 24)},${Math.round(s.b.vy * 2)},${s.b.g}` : ''}`;

export function solve(start, { slack = 6, until = start.course.goal, every = 4, width = 900, must = null } = {}) {
  let layer = [{ all: [clone(start)], taps: null, need: must ? 0 : 1 }];
  let best = start.x;
  for (let tick = 0; tick < 40000; tick += every) {
    const next = new Map();
    for (const node of layer) {
      const busy = node.all.some((s) => s.pend > 0);
      for (const press of busy ? [false] : [false, true]) {
        let list = node.all.map(clone);
        if (press) {
          // tapping without effect only blows up the tree
          if (!list.some((s) => s.a.ground || s.a.coy > 0 || s.air > 0 || s.zone === 'leicht' || (s.b && s.b.ground))) continue;
          const late = slack > 0 ? [0, slack / 2, slack] : [0];
          list = list.flatMap((s) => late.map((d) => { const c = clone(s); c.pend = d + 1; return c; }));
        }
        let ok = true;
        let done = 0;
        for (const s of list) {
          for (let i = 0; i < every && !s.dead; i++) {
            if (s.pend > 0) { s.pend -= 1; if (s.pend === 0) tap(s); }
            step(s);
            if (!s.dead && s.x >= until) s.dead = 'ziel';
          }
          if (s.dead && s.dead !== 'ziel') { ok = false; break; }
          if (s.dead) done += 1;
        }
        if (!ok) continue;
        const uniq = new Map(list.map((s) => [key(s) + Math.round(s.x * 8), s]));
        if (uniq.size > 12) continue;
        const all = [...uniq.values()];
        best = Math.max(best, all[0].x);
        const got = must && (node.need || all.every((s) => s.used.has(must))) ? 1 : 0;
        const need = must ? got : 1;
        const n = { all, taps: press ? { t: tick, prev: node.taps } : node.taps, need };
        if (done === list.length) {
          if (!need) continue;
          const taps = [];
          for (let p = n.taps; p; p = p.prev) taps.unshift(p.t);
          return { ok: true, taps, x: best };
        }
        const id = `${need}${[...uniq.keys()].join(';')}`;
        if (!next.has(id)) next.set(id, n);
      }
    }
    if (!next.size) return { ok: false, x: best };
    layer = [...next.values()];
    if (layer.length > width) layer = layer.filter((_, i) => i % Math.ceil(layer.length / width) === 0);
  }
  return { ok: false, x: best };
}
