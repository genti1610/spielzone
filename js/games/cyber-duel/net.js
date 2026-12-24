// Cyber Duel online. The host calculates the match and decides everything; two seats play, everybody else watches
// and moves up. A player's own paddle and own hits are shown at once, the puck is calculated ahead to match.
// Traffic: host 14 snapshots a second for all together, a player at most 11 paddle positions plus one message per hit.
import { clamp } from '../prism/kit.js';
import { DT, PAD, PAD_X, R, TH, TW, fly, meets, steer, strike } from './rules.js';

const SNAP = 0.071;
const IDLE = 0.4;
const INPUT = 0.09;
const DELAY = 0.1; // others are shown this much in the past, so there is always a next position to move to
const GRACE = 8; // seconds the computer covers a missing player before somebody who is waiting takes the seat
const SILENT = 2.5; // no word from a player's tab for so long: the computer helps out
export const PAUSE = 8; // seconds until the next duel when others are waiting

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const num = Number.isFinite;

export function createHost(net, match) {
  const { s } = match;
  const key = `spielzone_duell_${net.code ?? 'x'}`;
  const boot = Math.random().toString(36).slice(2);
  const h = { seats: [net.selfId, null], order: [], next: null, cd: 0, wins: 0 };
  const heard = new Map(); // id -> { at, stamp, n }
  const ready = new Set();
  const away = [0, 0];
  let events = [];
  let seq = 0;
  let due = 0;
  let sentPhase = '';
  let waited = 0;
  const now = () => performance.now() / 1000;
  const player = (id) => net.players().find((p) => p.id === id);
  const here = (id) => id === net.selfId || Boolean(player(id)?.connected);
  const plays = (id) => id === net.selfId || (here(id) && ready.has(id) && now() - (heard.get(id)?.at ?? 0) < SILENT);

  const save = () => { try { sessionStorage.setItem(key, JSON.stringify({ seats: h.seats, order: h.order, score: s.pads.map((p) => p.score), phase: s.phase, winner: s.winner })); } catch { /* full or blocked */ } };
  let restored = null;
  try { restored = JSON.parse(sessionStorage.getItem(key)); } catch { /* nothing stored */ }
  if (restored) Object.assign(h, { seats: restored.seats, order: restored.order });

  /** Everybody who is connected and has no seat, longest wait first. */
  function queue() {
    const ids = net.players().map((p) => p.id);
    h.order = [...h.order.filter((id) => ids.includes(id)), ...ids.filter((id) => !h.order.includes(id))];
    return h.order.filter((id) => !h.seats.includes(id) && here(id));
  }
  function seat(i, id) {
    h.seats[i] = id;
    away[i] = 0;
    if (id) h.order = [...h.order.filter((x) => x !== id), id];
    match.s.pads[i].claim = null;
    match.s.pads[i].target = null;
    due = 0;
    save();
  }
  function seats(dt) {
    const waiting = queue();
    h.seats.forEach((id, i) => {
      const p = s.pads[i];
      if (id && here(id)) away[i] = 0;
      else {
        away[i] += dt;
        if (waiting.length && (!id || away[i] > GRACE)) { seat(i, waiting.shift()); id = h.seats[i]; }
      }
      p.remote = Boolean(id) && id !== net.selfId;
      p.ai = id && plays(id) ? null : 1;
      if (p.ai !== null) p.target = null;
    });
  }

  function begin(fromStore) {
    if (fromStore?.phase === 'play') match.start({ wait: 2.5, score: fromStore.score });
    else match.start({ wait: 2.5 });
    h.next = null;
    due = 0;
    save();
  }
  /** The winner stays, the loser goes to the end of the queue. With two people it is simply a rematch. */
  function plan() {
    const waiting = queue();
    if (!waiting.length) return null;
    const next = [...h.seats];
    next[1 - s.winner] = waiting[0];
    return next;
  }
  function again() {
    if (s.phase !== 'over' || h.over < 1) return;
    const next = plan();
    if (next) {
      const out = h.seats[1 - s.winner];
      if (out) h.order = [...h.order.filter((x) => x !== out), out];
      next.forEach((id, i) => { if (id !== h.seats[i]) seat(i, id); });
    }
    seats(0);
    begin();
  }

  function snapshot() {
    const t = now();
    return {
      b: boot, t: Math.round(s.t * 1000) / 1000, ph: s.phase,
      p: s.pads.map((p) => [r1(p.y), r1(p.h), p.armed || p.smash > 0 ? 1 : 0, p.score, p.ai === null ? 0 : 1]),
      k: s.balls.map((b) => [b.id, r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), r2(b.spin), b.power ? 1 : 0, b.last, b.n, b.mark.map(r2)]),
      g: s.gate ? [r1(s.gate.x), r1(s.gate.y), s.gate.kind] : 0,
      w: r2(Math.max(0, s.wait)), d: s.dir, sv: s.server, ra: s.rally, wi: s.winner,
      se: h.seats, nx: h.next, cd: Math.ceil(h.cd),
      // when each player's last message was sent (their clock) and how long it has been here: gives them the round trip
      e: h.seats.map((id) => { const q = heard.get(id); return q ? [q.stamp, Math.round((t - q.at) * 1000)] : 0; }),
      ev: events.map((e) => [e.n, e.kind, e.data]),
    };
  }
  function send(toId, sure) {
    events = events.filter((e) => s.t - e.t < 0.6);
    if (toId) net.send('snap', snapshot(), toId);
    else if (sure || !net.sendVolatile) net.send('snap', snapshot());
    else net.sendVolatile('snap', snapshot());
  }

  const offs = [
    net.on('sync', (_, from) => {
      ready.add(from);
      if (!heard.has(from)) heard.set(from, { at: now(), stamp: 0, n: 0 });
      else heard.get(from).at = now();
      send(from);
    }),
    // Input is only a wish: right sender, finite numbers, clamped to the table
    net.on('in', (d, from) => {
      if (!d || typeof d !== 'object') return;
      const old = heard.get(from);
      ready.add(from);
      heard.set(from, { at: now(), stamp: num(d.t) ? d.t : 0, n: num(d.n) ? d.n : 0 });
      const side = h.seats.indexOf(from);
      if (side < 0 || !s.pads[side].remote) return;
      const p = s.pads[side];
      if (num(d.y)) p.target = clamp(d.y, 0, TH);
      if (old && num(d.n) && d.n > old.n) match.smash(side);
    }),
    net.on('hit', (d, from) => {
      const side = h.seats.indexOf(from);
      if (side < 0 || !d || ![d.id, d.y, d.v].every(num)) return;
      s.pads[side].claim = { id: d.id, y: d.y, vel: d.v, smash: d.s === 1, miss: d.m === 1 };
      s.pads[side].target = clamp(d.y, 0, TH);
    }),
    net.on('again', (_, from) => { if (h.seats.includes(from) || h.next?.includes(from)) again(); }),
    net.onPlayers(() => { due = 0; }),
  ];

  return {
    h, again,
    get sideOf() { return h.seats.indexOf(net.selfId); },
    note(kind, data) {
      if (kind === 'rail') return;
      events.push({ n: ++seq, t: s.t, kind, data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, num(v) ? Math.round(v) : v])) });
      if (events.length > 10) events.shift();
      if (kind === 'goal') save();
      if (kind === 'over') { h.over = 0; h.cd = PAUSE; h.next = null; }
    },
    tick(dt) {
      seats(dt);
      if (s.phase === 'idle') {
        waited += dt;
        const rival = h.seats.find((id) => id && id !== net.selfId);
        if (restored ? waited > 0.5 : rival ? ready.has(rival) || waited > 5 : waited > 3) { begin(restored); restored = null; }
      } else if (s.phase === 'over') {
        h.over += dt;
        h.next = plan();
        if (h.next && (h.cd -= dt) <= 0) again();
      }
      due -= dt;
      const changed = s.phase !== sentPhase;
      if (due > 0 && !changed) return;
      sentPhase = s.phase;
      due = s.phase === 'play' ? SNAP : IDLE;
      send(undefined, changed);
    },
    restart() { if (s.phase !== 'idle') begin(); },
    destroy(final) { offs.forEach((off) => off()); if (final) try { sessionStorage.removeItem(key); } catch { /* blocked */ } },
  };
}

/** Same shape as the match of the rules, so the picture does not care who calculated it. emit(kind, data) as there. */
export function createGuest(net, emit) {
  const pad = () => ({ y: TH / 2, py: TH / 2, vel: 0, h: PAD, armed: false, smash: 0, cool: 0, target: null, neg: false, pos: false, ai: null, score: 0 });
  const s = { t: 0, phase: 'idle', pads: [pad(), pad()], balls: [], gate: null, wait: 0, dir: 1, server: -1, rally: 0, winner: 0 };
  const h = { seats: [null, null], next: null, cd: 0 };
  const snaps = [];
  const views = new Map();
  const trips = [];
  let boot = null;
  let offset = null;
  let rtt = 0.1;
  let seen = -1;
  let arrived = -9;
  let smashes = 0;
  let due = 0;
  let sent = '';
  const now = () => performance.now() / 1000;
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const mine = () => h.seats.indexOf(net.selfId);

  function take(d, from) {
    if (from !== hostId() || !d || !Array.isArray(d.p) || !Array.isArray(d.k)) return;
    const at = now();
    const last = snaps.at(-1);
    if (d.b !== boot) {
      boot = d.b; // the host has reloaded: its clock starts again
      snaps.length = 0;
      views.clear();
      offset = null;
      seen = -1;
    } else if (last && d.t < last.t) return;
    else if (last && d.t === last.t) snaps.pop();
    snaps.push(d);
    if (snaps.length > 12) snaps.shift();
    arrived = at;
    const sample = d.t - at;
    if (offset === null || Math.abs(sample - offset) > 0.5) offset = sample;
    else offset += (sample - offset) * (sample > offset ? 0.3 : 0.04);

    const was = mine();
    const before = s.phase;
    Object.assign(h, { seats: d.se, next: d.nx, cd: d.cd });
    Object.assign(s, { phase: d.ph, dir: d.d, server: d.sv, rally: d.ra, winner: d.wi });
    s.gate = d.g ? { x: d.g[0], y: d.g[1], kind: d.g[2] } : null;
    const side = mine();
    d.p.forEach(([y, height, glow, score, ai], i) => {
      const p = s.pads[i];
      Object.assign(p, { h: height, armed: Boolean(glow), score, ai: ai ? 1 : null });
      if (i === side && (was !== side || (before !== 'play' && d.ph === 'play') || ai)) Object.assign(p, { y, py: y, target: null });
    });
    const trip = side >= 0 && d.e[side];
    if (trip && trip[0]) {
      const v = (performance.now() - trip[0] - trip[1]) / 1000;
      if (v >= 0 && v < 2) { trips.push(v); if (trips.length > 12) trips.shift(); }
      rtt = [...trips].sort((a, b) => a - b)[Math.floor(trips.length / 3)] ?? rtt;
    }
    if (seen < 0) seen = d.ev.at(-1)?.[0] ?? 0;
    for (const [n, kind, data] of d.ev) {
      if (n <= seen) continue;
      seen = n;
      if (kind === 'hit' && data.side === side) continue; // already seen and heard
      emit(kind, data);
    }
  }

  /** Where the host has the puck, or will have it, at host time `at`. min: ignore what was before this many hits. */
  function truth(id, at, min) {
    let base = null;
    const use = (t, q) => { if (q.n < min) return; if (t <= at ? !base || base.t > at || t >= base.t : !base || (base.t > at && t < base.t)) base = { t, q }; };
    for (const d of snaps) {
      const k = d.k.find((x) => x[0] === id);
      if (!k) continue;
      const m = k[9];
      use(m[0], { x: m[1], y: m[2], vx: m[3], vy: m[4], spin: m[5], power: m[6] === 1, n: m[7], last: k[7] });
      use(d.t, { x: k[1], y: k[2], vx: k[3], vy: k[4], spin: k[5], power: k[6] === 1, n: k[8], last: k[7] });
    }
    const b = { ...base.q };
    b.left = clamp(at - base.t, 0, 0.6);
    return b;
  }

  function frame(dt) {
    s.t += dt;
    const latest = snaps.at(-1);
    if (!latest) return;
    const side = mine();
    const view = now() + offset; // host time of the data arriving right now
    s.wait = Math.max(0, latest.w - (view - latest.t));

    // paddles: the others a little in the past, my own at once
    let a = snaps[0];
    let c = latest;
    for (const d of snaps) { if (d.t <= view - DELAY) a = d; else { c = d; break; } }
    const f = c.t > a.t ? clamp((view - DELAY - a.t) / (c.t - a.t), 0, 1) : 1;
    s.pads.forEach((p, i) => {
      p.py = p.y;
      if (i !== side || p.ai !== null) p.y = a.p[i][0] + (c.p[i][0] - a.p[i][0]) * f;
      else {
        p.smash = Math.max(0, p.smash - dt);
        p.cool = Math.max(0, p.cool - dt);
        steer(p, dt);
        p.vel = p.vel * 0.4 + ((p.y - p.py) / Math.max(dt, 1e-3)) * 0.6;
      }
    });
    const own = side >= 0 && s.pads[side].ai === null ? s.pads[side] : null;

    const alive = new Set();
    s.balls = [];
    for (const k of latest.k) {
      const id = k[0];
      alive.add(id);
      let v = views.get(id);
      if (!v) views.set(id, (v = { x: k[1], y: k[2], ex: 0, ey: 0, lead: null, own: null, passed: -1, min: 0, trail: [], vy: 0 }));
      // near my paddle the puck is shown where it will be when my hit reaches the host, on the far side in the past
      const near = own ? (side === 1 ? v.x / TW : 1 - v.x / TW) : 0;
      const goal = own ? -DELAY + (Math.min(0.4, rtt) + 0.02 + DELAY) * clamp(near, 0, 1) : -DELAY;
      v.lead = v.lead === null ? goal : v.lead + clamp(goal - v.lead, -0.45 * dt, 0.45 * dt);
      const at = view + v.lead;

      if (v.own && (k[8] >= v.own.n || at - v.since > rtt + 0.55)) {
        if (k[8] < v.own.n) { v.min = 0; v.passed = k[8]; } // the host did not see it that way
        const q = truth(id, at, v.min);
        run(q, q.left, null);
        v.ex = v.own.x - q.x;
        v.ey = v.own.y - q.y;
        v.own = null;
      }
      let q;
      if (v.own) {
        q = v.own;
        run(q, Math.max(0, at - v.at), null);
      } else {
        q = truth(id, at, v.min);
        const check = own && q.last !== side && v.passed !== q.n ? own : null;
        if (run(q, q.left, check, side)) {
          // my hit: show it now, tell the host
          const hard = own.armed || own.smash > 0;
          strike(q, side, own.y, own.h, own.vel, hard);
          own.smash = 0;
          v.own = q;
          v.since = at;
          v.min = q.n;
          net.send('hit', { id, y: r1(own.y), v: Math.round(own.vel), s: hard ? 1 : 0 }, hostId());
          emit('hit', { side, x: q.x, y: q.y, hard });
        } else if (check && (q.x - PAD_X[side]) * (side === 0 ? 1 : -1) < -6) {
          v.passed = q.n;
          net.send('hit', { id, y: r1(own.y), v: 0, m: 1 }, hostId());
        }
      }
      v.at = at;
      const ease = Math.exp(-dt * 11);
      v.ex *= ease;
      v.ey *= ease;
      if (v.vy * q.vy < 0 && (q.y < R + 12 || q.y > TH - R - 12)) emit('rail', {});
      Object.assign(v, { x: q.x + v.ex, y: clamp(q.y + v.ey, R, TH - R), vy: q.vy });
      v.trail.push([v.x, v.y, q.spin, q.power]);
      if (v.trail.length > 15) v.trail.shift();
      if (v.x > -60 && v.x < TW + 60) s.balls.push({ id, x: v.x, y: v.y, px: v.x, py: v.y, vx: q.vx, spin: q.spin, power: q.power, trail: v.trail });
    }
    for (const id of views.keys()) if (!alive.has(id)) views.delete(id);

    due -= dt;
    if (side < 0 || s.phase !== 'play' || due > 0) return;
    // while the computer still holds the seat this is only a sign of life, which gives the paddle back
    const y = own ? r1(own.target ?? own.y) : null;
    const text = `${y}|${smashes}`;
    if (text === sent && due > -0.5) return;
    sent = text;
    due = INPUT;
    const data = { y, n: smashes, t: Math.round(performance.now()) };
    if (net.sendVolatile) net.sendVolatile('in', data, hostId());
    else net.send('in', data, hostId());
  }

  /** Flies q on; with a paddle it stops at the moment of contact and returns true. */
  function run(q, seconds, paddle, side) {
    for (let left = seconds; left > 1e-6; left -= DT / 2) {
      fly(q, Math.min(DT / 2, left));
      if (paddle && meets(q, side, paddle.y, paddle.h)) return true;
    }
    return false;
  }

  function ask() {
    if (now() - arrived > 1.5 && hostId()) net.send('sync', {}, hostId());
  }
  const offs = [net.on('snap', take)];
  net.send('sync', {}, hostId());
  // the host needs a sign of life from a seated player whose match is not running yet as well
  const beat = setInterval(() => {
    ask();
    if (mine() >= 0 && s.phase !== 'play' && now() - arrived < 1.5) net.send('in', { n: smashes, t: Math.round(performance.now()) }, hostId());
  }, 1000);

  return {
    s, h, frame,
    get sideOf() { return mine(); },
    get lost() { return now() - arrived > 2; },
    get rtt() { return rtt; },
    smash() {
      const p = s.pads[mine()];
      if (!p || s.phase !== 'play' || p.cool > 0) return;
      p.smash = 0.24;
      p.cool = 0.75;
      smashes += 1;
      due = 0;
    },
    again() { net.send('again', {}, hostId()); },
    destroy() { offs.forEach((off) => off()); clearInterval(beat); },
  };
}
