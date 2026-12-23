// What a guest or spectator sees: the host's snapshots, made smooth, with the own mallet and its hits shown at once.
import { DT, TABLES, hitMallet, moveMallet, stepPuck } from './rules.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const DELAY = 0.09; // others are shown this much in the past, so there is always a next snapshot to go to

export function createGuest() {
  const snaps = [];
  const views = new Map();
  let boot = null;
  let offset = null;
  let acc = 0;
  let table = -1;
  let rtt = 0.08;
  const samples = [];
  const mallet = () => ({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: 0.74, base: 0.74, big: 0, smash: 0, cool: 0, cap: 34, score: 0 });
  const s = { t: 0, state: 'wait', T: { ...TABLES[0] }, table: 0, m: [mallet(), mallet()], pucks: [], item: null, serve: 0, to: 0, winner: -1, rally: 0, goals: 5, ev: [] };

  function push(d, now) {
    const last = snaps.at(-1);
    let fresh = false;
    if (d.b !== boot || (last && d.t < last.t - 0.5)) { boot = d.b; snaps.length = 0; views.clear(); offset = null; fresh = true; } else if (last && d.t <= last.t) {
      if (d.t < last.t) return false; // overtaken by a newer one
      snaps.pop();
    }
    snaps.push(d);
    if (snaps.length > 14) snaps.shift();
    const sample = d.t - now;
    if (offset === null || Math.abs(sample - offset) > 0.5) offset = sample;
    else offset += (sample - offset) * (sample > offset ? 0.3 : 0.05);
    if (table !== d.tb) { table = d.tb; s.table = d.tb; s.T = { ...TABLES[d.tb] }; }
    s.T.goal = d.g;
    s.goals = d.ga;
    s.state = d.ph;
    s.serve = d.sv;
    s.to = d.to;
    s.winner = d.w;
    s.rally = d.ra;
    s.item = d.it ? { kind: d.it[0], x: d.it[1], y: d.it[2] } : null;
    d.m.forEach((q, i) => { s.m[i].score = q[6]; s.m[i].base = s.m[i].r = q[4]; if (fresh) { [s.m[i].x, s.m[i].y] = q; s.m[i].tx = q[0]; s.m[i].ty = q[1]; } });
    return true;
  }

  function between(at) {
    let a = snaps[0];
    let b = snaps.at(-1);
    for (const q of snaps) { if (q.t <= at) a = q; else { b = q; break; } }
    return [a, b, b.t > a.t ? clamp((at - a.t) / (b.t - a.t), 0, 1) : 1];
  }

  /** The puck where the host has it (or will have it) at host time `at`. */
  function truth(id, at) {
    const last = snaps.at(-1);
    if (at <= last.t) {
      const [a, b, f] = between(at);
      const p = a.k.find((q) => q[0] === id);
      const q = b.k.find((x) => x[0] === id) || p;
      if (!q) return null;
      const o = p || q;
      return { x: o[1] + (q[1] - o[1]) * f, y: o[2] + (q[2] - o[2]) * f, vx: q[3], vy: q[4], spin: q[5], hot: q[6] };
    }
    const q = last.k.find((x) => x[0] === id);
    if (!q) return null;
    const p = { x: q[1], y: q[2], vx: q[3], vy: q[4], spin: q[5], hot: q[6] };
    for (let left = Math.min(at - last.t, 0.4), t = last.t; left > 0; left -= DT, t += DT) stepPuck(p, s.T, t, Math.min(DT, left));
    return p;
  }

  /** side: 1 for the guest who plays, null for spectators. */
  function frame(dt, now, side) {
    const last = snaps.at(-1);
    if (!last) return s;
    const view = now + offset;
    s.t = view;
    s.ev = [];
    const [a, b, f] = between(view - DELAY);
    s.m.forEach((m, i) => {
      if (i === side) return;
      const p = a.m[i];
      const q = b.m[i];
      m.x = p[0] + (q[0] - p[0]) * f;
      m.y = p[1] + (q[1] - p[1]) * f;
      m.vx = q[2];
      m.vy = q[3];
      m.smash = q[5] ? 0.1 : 0;
    });
    const own = side === null ? null : s.m[side];

    // which pucks there are and where they should be
    const seen = new Set();
    for (const k of last.k) {
      const id = k[0];
      seen.add(id);
      let v = views.get(id);
      const near = own && (k[1] > -1 || k[3] > 1);
      const lead = near ? Math.min(0.35, rtt + 0.04) : -DELAY;
      if (!v) views.set(id, (v = { p: null, lead, free: 0 }));
      v.lead += clamp(lead - v.lead, -0.6 * dt, 1.6 * dt);
      v.goal = truth(id, view + v.lead);
      if (!v.p && v.goal) v.p = { id, ...v.goal, last: k[7] };
    }
    for (const id of views.keys()) if (!seen.has(id)) views.delete(id);

    acc = Math.min(0.1, acc + dt);
    while (acc >= DT) {
      acc -= DT;
      if (own && s.state === 'play') moveMallet(own, side, DT);
      for (const v of views.values()) {
        if (!v.p) continue;
        const n = Math.max(1, Math.ceil(Math.hypot(v.p.vx, v.p.vy) * DT / 0.09));
        for (let i = 0; i < n; i++) {
          stepPuck(v.p, s.T, view, DT / n);
          if (own && hitMallet(v.p, own, side, { rally: 0, emit: (k, o) => s.ev.push({ k, ...o }) })) v.free = view + v.lead + 0.06;
        }
      }
    }
    s.pucks = [];
    for (const v of views.values()) {
      if (!v.p || !v.goal) continue;
      const { p, goal } = v;
      const waiting = v.free > last.t && v.free - last.t < 0.7; // the host has not seen my hit yet
      if (!waiting) {
        const ex = goal.x - p.x;
        const ey = goal.y - p.y;
        const k = Math.hypot(ex, ey) > 9 ? 1 : 1 - Math.exp(-dt * 13);
        p.x += ex * k;
        p.y += ey * k;
        const kv = Math.min(1, k * 1.6);
        p.vx += (goal.vx - p.vx) * kv;
        p.vy += (goal.vy - p.vy) * kv;
        p.spin += (goal.spin - p.spin) * kv;
        p.hot = goal.hot;
      }
      s.pucks.push(p);
    }
    return s;
  }

  return {
    state: s, push, frame,
    get ready() { return snaps.length > 0; },
    get last() { return snaps.at(-1); },
    ping(seconds) { if (!(seconds >= 0 && seconds < 3)) return; samples.push(seconds); if (samples.length > 6) samples.shift(); rtt = Math.min(...samples); },
    get rtt() { return rtt; },
  };
}

const r2 = (n) => Math.round(n * 100) / 100;
export function snapshot(s, extra) {
  return {
    t: r2(s.t * 10) / 10, ph: s.state, tb: s.table, g: r2(s.T.goal), ga: s.goals,
    m: s.m.map((m) => [r2(m.x), r2(m.y), r2(m.vx), r2(m.vy), r2(m.r), m.smash > 0 ? 1 : 0, m.score]),
    k: s.pucks.map((p) => [p.id, r2(p.x), r2(p.y), r2(p.vx), r2(p.vy), r2(p.spin), r2(p.hot || 0), p.last]),
    it: s.item ? [s.item.kind, r2(s.item.x), r2(s.item.y)] : null, sv: r2(Math.max(0, s.serve)), to: s.to, w: s.winner, ra: s.rally, ...extra,
  };
}
