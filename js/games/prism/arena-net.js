// Prism Breaker together, online part. The host calculates the field and decides everything. Up to four people play,
// everybody else watches and moves up. A player's own paddle, serve, returns and own ball are shown at once: the own
// ball runs ahead by the round trip, so that a return reaches the host exactly when the host's ball is at the paddle.
// Traffic: host 14 snapshots a second for all together, a player at most 11 paddle positions plus one message per return.
import { clamp, hashText } from './kit.js';
import { DT } from './core.js';
import { BR, H, KINDS, L, PH, PY, RIGHT, SEATS, atPaddle, bounce, buildField, flyBall, launch, makePlayer, onPaddle, pace, placeBricks, ranking, steer } from './arena.js';

const SNAP = 0.071;
const IDLE = 0.4;
const INPUT = 0.09;
const DELAY = 0.1; // the others are shown this much in the past, so there is always a next position to move to
const GRACE = 8; // seconds a missing player keeps the seat while somebody is waiting for it
const SILENT = 2.5;
export const LENGTHS = [3, 5, 8];
export const SETUP = 25; // seconds until a match starts by itself
export const PAUSE = 12; // the same after a match when others are waiting
const FX = ['laser', 'wide', 'double', 'shrink', 'fast'];
const SUB = 4;

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const num = Number.isFinite;
const now = () => performance.now() / 1000;

export function createHost(net, arena) {
  const { s } = arena;
  const key = `spielzone_prisma_${net.code ?? 'x'}`;
  const boot = Math.random().toString(36).slice(2);
  const h = { seats: [net.selfId, null, null, null], order: [], queue: [], next: null, cd: SETUP, over: 0, length: 5 };
  const heard = new Map(); // id -> { at, stamp }
  const ready = new Set();
  const away = [0, 0, 0, 0];
  let rounds = 0;
  let events = [];
  let seq = 0;
  let due = 0;
  let sentPhase = '';
  const player = (id) => net.players().find((p) => p.id === id);
  const here = (id) => id === net.selfId || Boolean(player(id)?.connected);
  const plays = (id) => id === net.selfId || (here(id) && ready.has(id) && now() - (heard.get(id)?.at ?? 0) < SILENT);

  const save = () => { try { sessionStorage.setItem(key, JSON.stringify({ seats: h.seats, order: h.order, length: h.length, rounds, phase: s.phase, stage: s.stage, total: s.total, seed: arena.seed, score: s.players.map((p) => p.score), broke: s.players.map((p) => p.broke) })); } catch { /* full or blocked */ } };
  let restored = null;
  try { restored = JSON.parse(sessionStorage.getItem(key)); } catch { /* nothing stored */ }
  if (restored) {
    Object.assign(h, { seats: restored.seats, order: restored.order, length: restored.length });
    rounds = restored.rounds;
    if (restored.phase !== 'play' && restored.phase !== 'break') restored = null;
  }

  function waiting() {
    const ids = net.players().map((p) => p.id);
    h.order = [...h.order.filter((id) => ids.includes(id)), ...ids.filter((id) => !h.order.includes(id))];
    return h.order.filter((id) => !h.seats.includes(id) && here(id));
  }
  function seat(i, id) {
    h.seats[i] = id;
    away[i] = 0;
    if (id) h.order = [...h.order.filter((x) => x !== id), id];
    Object.assign(s.players[i], makePlayer(i), { wait: 0.8 });
    s.balls = s.balls.filter((b) => b.by !== i);
    due = 0;
  }
  function seats(dt) {
    const queue = waiting();
    h.seats.forEach((id, i) => {
      if (id && here(id)) away[i] = 0;
      else {
        away[i] += dt;
        const free = !id || away[i] > GRACE || s.phase === 'idle';
        if (free && queue.length && s.phase !== 'over') seat(i, queue.shift());
        else if (id && s.phase === 'idle') seat(i, null);
      }
      const p = s.players[i];
      const who = h.seats[i];
      p.remote = Boolean(who) && who !== net.selfId;
      p.on = Boolean(who) && plays(who);
    });
    h.queue = queue;
  }

  function begin() {
    rounds += 1;
    h.next = null;
    arena.start(h.length, hashText(`${net.code ?? ''} ${rounds}`));
    due = 0;
  }
  /** After a match with people waiting the last ones make room. The winner always stays. */
  function plan() {
    const queue = waiting();
    const free = h.seats.filter((id) => !id || !here(id)).length;
    if (!queue.length) return null;
    const order = ranking(s.players, h.seats).filter((i) => here(h.seats[i]));
    const out = order.slice(Math.max(1, order.length - Math.max(0, queue.length - free)));
    return { out, queue: queue.slice(0, free + out.length) };
  }
  function again() {
    if (s.phase !== 'over' || h.over < 1) return;
    const next = plan();
    const gone = next ? next.out.map((i) => h.seats[i]) : [];
    h.order = [...h.order.filter((x) => !gone.includes(x)), ...gone];
    h.seats.forEach((id, i) => { if (id && (gone.includes(id) || !here(id))) seat(i, null); });
    for (const id of next?.queue ?? []) { const i = h.seats.indexOf(null); if (i >= 0) seat(i, id); }
    seats(0);
    begin();
  }
  function go() {
    if (s.phase === 'idle') { if (!restored) begin(); } else again();
  }

  function snapshot() {
    const t = now();
    const f = s.field;
    return {
      b: boot, t: Math.round(s.t * 1000) / 1000, ph: s.phase, st: s.stage, to: s.total, m: f ? f.index : -1, si: r2(s.since),
      hp: f ? f.all.map((b) => Math.max(0, Math.min(9, b.hp))).join('') : '',
      p: s.players.map((p) => [r1(p.x), r1(p.w), p.score, p.on ? 1 : 0, FX.map((k) => r1(p.fx[k])), p.broke]),
      k: s.balls.map((b) => [b.id, b.by, r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), r2(b.spin), b.n, b.stuck ? 1 : 0, b.mark.map(r2)]),
      d: s.drops.map((d) => [d.id, r1(d.x), r1(d.from), r2(d.at), KINDS.indexOf(d.kind)]),
      l: s.bolts.map((q) => [q.by, Math.round(q.x), Math.round(q.y)]),
      se: h.seats, q: h.queue.slice(0, 8), nx: h.next ? [h.next.out.map((i) => h.seats[i]), h.next.queue] : 0, cd: Math.ceil(h.cd), le: h.length,
      // when each player's last message was sent (their clock) and how long it has been here: gives them the round trip
      e: h.seats.map((id) => { const q = heard.get(id); return q ? [q.stamp, Math.round((t - q.at) * 1000)] : 0; }),
      ev: events.map((e) => [e.n, r2(e.t), e.kind, e.data]),
    };
  }
  function send(toId, sure) {
    events = events.filter((e) => s.t - e.t < 0.5 || s.phase === 'over').slice(-24);
    if (toId) net.send('snap', snapshot(), toId);
    else if (sure || !net.sendVolatile) net.send('snap', snapshot());
    else net.sendVolatile('snap', snapshot());
  }

  const word = (from) => { ready.add(from); if (!heard.has(from)) heard.set(from, { at: now(), stamp: 0 }); return heard.get(from); };
  const offs = [
    net.on('sync', (_, from) => { word(from).at = now(); send(from); }),
    // Input is only a wish: right sender, finite numbers, clamped to the field
    net.on('in', (d, from) => {
      if (!d || typeof d !== 'object') return;
      Object.assign(word(from), { at: now(), stamp: num(d.t) ? d.t : 0 });
      const p = s.players[h.seats.indexOf(from)];
      if (p?.remote && num(d.x)) p.target = clamp(d.x, L, RIGHT);
    }),
    net.on('hit', (d, from) => {
      const p = s.players[h.seats.indexOf(from)];
      if (!p?.remote || !d || ![d.id, d.n, d.x, d.v].every(num)) return;
      p.claims.push({ id: d.id, n: d.n, x: d.x, vel: d.v, miss: d.m === 1 });
      if (p.claims.length > 6) p.claims.shift();
      p.target = clamp(d.x, L, RIGHT);
    }),
    net.on('serve', (d, from) => {
      const i = h.seats.indexOf(from);
      if (i >= 0 && s.players[i].remote && d && num(d.x) && num(d.v)) arena.act(i, clamp(d.x, L, RIGHT), d.v);
    }),
    net.on('go', (_, from) => { if (s.phase === 'over' && h.seats.includes(from)) again(); }),
    net.onPlayers(() => { due = 0; }),
  ];
  let waited = 0;

  return {
    h, go,
    get sideOf() { return h.seats.indexOf(net.selfId); },
    length(n) { h.length = n; due = 0; save(); },
    note(kind, d) {
      if (kind === 'level' || kind === 'over') save();
      if (kind === 'over') { h.over = 0; h.cd = PAUSE; }
      if (kind === 'wall' || kind === 'pad' || kind === 'bolt') return;
      events.push({ n: ++seq, t: s.t, kind, data: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, num(v) ? Math.round(v) : v])) });
    },
    tick(dt) {
      seats(dt);
      if (s.phase === 'idle') {
        waited += dt;
        if (restored) { if (waited > 0.6) { const r = restored; restored = null; arena.resume(r); } } else if ((h.cd -= dt) <= 0) begin();
      } else if (s.phase === 'over') {
        h.over += dt;
        h.next = plan();
        if (h.next && (h.cd -= dt) <= 0) again();
      }
      due -= dt;
      const changed = s.phase !== sentPhase;
      if (due > 0 && !changed) return;
      sentPhase = s.phase;
      due = s.phase === 'play' ? SNAP : s.phase === 'break' ? 0.12 : IDLE;
      send(undefined, changed);
    },
    destroy() { offs.forEach((off) => off()); },
  };
}

/** Same shape as the arena, so the picture does not care who calculated it. emit(kind, data) as there. */
export function createGuest(net, emit) {
  const s = { t: 0, phase: 'idle', stage: 0, total: 5, field: null, since: 0, players: Array.from({ length: SEATS }, (_, i) => makePlayer(i)), balls: [], drops: [], bolts: [] };
  const h = { seats: [null, null, null, null], queue: [], next: null, cd: 0, length: 5 };
  const snaps = [];
  const trips = [];
  const own = new Map(); // my balls, calculated here: id -> ball with its time t
  const others = new Map(); // id -> trail and last position
  const shownFx = new Map(); // what I have already seen and heard breaking
  let guess = []; // blocks my balls have hit and the host has not told yet: { t, id, ball }
  let waitingEvents = [];
  let solid = null; // the blocks as my balls feel them; s.field is what is drawn
  let boot = null;
  let offset = null;
  let rtt = 0.1;
  let seen = -1;
  let arrived = -9;
  let due = 0;
  let sent = '';
  const hidden = new Map(); // capsules my paddle has just touched
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const mine = () => h.seats.indexOf(net.selfId);
  const lead = () => Math.min(0.4, rtt) + 0.03;

  function take(d, from) {
    if (from !== hostId() || !d || !Array.isArray(d.p) || !Array.isArray(d.k)) return;
    const at = now();
    const last = snaps.at(-1);
    if (d.b !== boot) {
      boot = d.b; // the host has reloaded: its clock starts again
      snaps.length = 0;
      own.clear();
      others.clear();
      waitingEvents = [];
      s.field = null;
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
    Object.assign(h, { seats: d.se, queue: d.q, next: d.nx ? { out: d.nx[0], queue: d.nx[1] } : null, cd: d.cd, length: d.le });
    if (d.m >= 0 && (!s.field || s.stage !== d.st || s.field.index !== d.m || s.since !== d.si)) {
      s.field = buildField(d.m);
      solid = buildField(d.m);
      own.clear();
      guess = [];
      shownFx.clear();
    } else if (d.m < 0) s.field = null;
    Object.assign(s, { phase: d.ph, stage: d.st, total: d.to, since: d.si });
    const side = mine();
    d.p.forEach(([x, w, score, on, fx, broke], i) => {
      const p = s.players[i];
      Object.assign(p, { w, score, on: Boolean(on), broke });
      FX.forEach((k, j) => { p.fx[k] = fx[j]; });
      if (i === side && (was !== side || !on)) Object.assign(p, { x, px: x, target: null });
    });
    const trip = side >= 0 && d.e[side];
    if (trip && trip[0]) {
      const v = (performance.now() - trip[0] - trip[1]) / 1000;
      if (v >= 0 && v < 2) { trips.push(v); if (trips.length > 12) trips.shift(); }
      rtt = [...trips].sort((a, b) => a - b)[Math.floor(trips.length / 3)] ?? rtt;
    }
    if (seen < 0) seen = d.ev.at(-1)?.[0] ?? 0;
    for (const [n, t, kind, data] of d.ev) {
      if (n <= seen) continue;
      seen = n;
      waitingEvents.push({ t, kind, data });
    }
    if (side >= 0 && solid) correct(d, side);
  }

  /** What a block does to the picture when my own ball hits it. */
  function broke(q, b, c) {
    guess.push({ t: b.t, id: q.id, ball: b.id });
    const steel = q.type === 'steel';
    if (!steel) q.hp -= 1;
    const key = `${q.id}:${steel ? 's' : q.hp}`;
    const at = now();
    if (at - (shownFx.get(key) ?? -9) < (steel ? 0.2 : 1.5)) return;
    shownFx.set(key, at);
    const gone = !steel && q.hp <= 0;
    emit('brick', { by: mine(), id: q.id, x: gone ? q.x + q.w / 2 : c.cx, y: gone ? q.y + q.h / 2 : c.cy, gone: gone ? 1 : 0 });
  }
  /** Flies one of my balls to host time `at`, through walls, blocks and my paddle. */
  function run(b, at, p) {
    let guard = 90;
    while (b.t + DT <= at && guard-- > 0) {
      b.t += DT;
      placeBricks(solid, b.t - s.since, DT);
      for (let i = 0; i < SUB; i++) {
        if (atPaddle(b) && !b.missed) {
          const vel = clamp(p.vel, -2600, 2600);
          const data = { id: b.id, n: b.n, x: r1(p.x), v: Math.round(vel) };
          if (onPaddle(b, p.x, p.w)) {
            bounce(b, p.x, p.w, vel, pace(s.stage) * (p.fx.fast > 0 ? 1.28 : 1));
            b.since = b.t;
            net.send('hit', data, hostId());
            emit('pad', { by: mine(), x: b.x });
          } else {
            b.missed = true;
            net.send('hit', { ...data, m: 1 }, hostId());
          }
        }
        if (flyBall(b, DT / SUB, solid.list, (q, c) => broke(q, b, c)) && b.t > (b.quiet ?? 0)) { b.quiet = b.t; emit('wall', { by: mine() }); }
      }
    }
  }
  /** A new picture of the host: my balls start again from there and catch up. The difference fades out. */
  function correct(d, side) {
    const p = s.players[side];
    const at = now() + offset + lead();
    if (p.on && s.phase === 'play') for (const b of own.values()) if (!b.stuck) run(b, at, p);
    const alive = new Set();
    for (const k of d.k) if (k[1] === side) alive.add(k[0]);
    for (const [id, b] of own) if (!alive.has(id) && b.t > b.born + 0.2) own.delete(id);
    // my serve or return has not reached the host yet: until then my own calculation counts
    const ahead = (id, n) => { const b = own.get(id); return b && b.n > n && b.t - b.since < rtt + 0.55; };
    const keep = new Set(d.k.filter((k) => ahead(k[0], k[7])).map((k) => k[0]));
    guess = guess.filter((g) => g.t > d.t && keep.has(g.ball));
    solid.all.forEach((q, i) => { q.hp = Number(d.hp[i]); });
    for (const g of guess) { const q = solid.all[g.id]; if (q.type !== 'steel') q.hp -= 1; }
    if (!p.on || s.phase !== 'play') { own.clear(); return; }
    for (const [id, by, x, y, vx, vy, spin, n, stuck] of d.k) {
      if (by !== side || keep.has(id)) continue;
      const old = own.get(id);
      const b = { id, by, x, y, vx, vy, spin, n, stuck: Boolean(stuck), t: d.t, born: old?.born ?? d.t, since: d.t, ex: 0, ey: 0, trail: old?.trail ?? [], missed: Boolean(old?.missed) && old.n === n, quiet: old?.t };
      if (!b.stuck) {
        run(b, at, p);
        if (old && !old.stuck) {
          b.ex = old.x + old.vx * (at - old.t) + old.ex - b.x - b.vx * (at - b.t);
          b.ey = old.y + old.vy * (at - old.t) + old.ey - b.y - b.vy * (at - b.t);
          if (Math.hypot(b.ex, b.ey) > 300) b.ex = b.ey = 0;
        }
      }
      own.set(id, b);
    }
  }

  /** Where the host had somebody else's ball at host time `at`. */
  function truth(id, at) {
    let base = null;
    const use = (t, q) => { if (t <= at ? !base || base.t > at || t >= base.t : !base || (base.t > at && t < base.t)) base = { t, q }; };
    for (const d of snaps) {
      const k = d.k.find((x) => x[0] === id);
      if (!k) continue;
      const m = k[9];
      if (!k[8]) use(m[0], [m[1], m[2], m[3], m[4], m[5], 0]);
      use(d.t, [k[2], k[3], k[4], k[5], k[6], k[8]]);
    }
    const [x, y, vx, vy, spin, stuck] = base.q;
    const b = { x, y, vx, vy, spin, stuck: Boolean(stuck) };
    if (!stuck) for (let left = clamp(at - base.t, 0, 0.5); left > 1e-6; left -= DT / 2) flyBall(b, Math.min(DT / 2, left), [], () => {});
    return b;
  }

  function frame(dt) {
    s.t += dt;
    const latest = snaps.at(-1);
    if (!latest) return;
    const side = mine();
    const view = now() + offset; // host time of the data arriving right now
    const past = view - DELAY;
    const p = side >= 0 && s.players[side].on ? s.players[side] : null;
    const ahead = p ? view + lead() : past;

    let a = snaps[0];
    let c = latest;
    for (const d of snaps) { if (d.t <= past) a = d; else { c = d; break; } }
    const f = c.t > a.t ? clamp((past - a.t) / (c.t - a.t), 0, 1) : 1;
    s.players.forEach((q, i) => {
      q.px = q.x;
      if (q !== p) q.x = a.p[i][0] + (c.p[i][0] - a.p[i][0]) * f;
      else {
        steer(q, dt);
        q.vel = q.vel * 0.45 + ((q.x - q.px) / Math.max(dt, 1e-3)) * 0.55;
      }
    });

    s.balls = [];
    if (s.field && s.phase === 'play') {
      if (p) for (const b of own.values()) {
        if (b.stuck) { b.x = p.x; b.y = PY - BR - 1; b.t = ahead; } else run(b, ahead, p);
        const ease = Math.exp(-dt * 12);
        b.ex *= ease;
        b.ey *= ease;
        if (b.y > H + 30) continue;
        const rest = b.stuck ? 0 : clamp(ahead - b.t, 0, DT);
        const x = b.x + b.vx * rest + b.ex;
        const y = b.y + b.vy * rest + b.ey;
        if (!b.stuck) { b.trail.push([x, y]); if (b.trail.length > 12) b.trail.shift(); }
        s.balls.push({ id: b.id, by: side, x, y, px: x, py: y, spin: b.spin, stuck: b.stuck, trail: b.trail });
      }
      const ids = new Set();
      for (const k of latest.k) {
        if (k[1] === side && p) continue;
        ids.add(k[0]);
        const q = truth(k[0], past);
        if (q.stuck) { q.x = s.players[k[1]].x; q.y = PY - BR - 1; }
        const o = others.get(k[0]) ?? { trail: [], ex: 0, ey: 0, was: null };
        others.set(k[0], o);
        // late news about a bounce: slide there instead of jumping
        const fade = Math.exp(-dt * 13);
        o.ex *= fade;
        o.ey *= fade;
        if (o.was && !q.stuck) {
          const dx = o.was.x + o.was.vx * dt - q.x;
          const dy = o.was.y + o.was.vy * dt - q.y;
          const far = Math.hypot(dx, dy);
          if (far > 16 && far < 320) { o.ex += dx; o.ey += dy; }
        }
        o.was = q.stuck ? null : { x: q.x, y: q.y, vx: q.vx, vy: q.vy };
        q.x = clamp(q.x + o.ex, L + BR, RIGHT - BR);
        q.y += o.ey;
        if (!q.stuck) { o.trail.push([q.x, q.y]); if (o.trail.length > 12) o.trail.shift(); }
        s.balls.push({ id: k[0], by: k[1], x: q.x, y: q.y, px: q.x, py: q.y, spin: q.spin, stuck: q.stuck, trail: o.trail });
      }
      for (const id of others.keys()) if (!ids.has(id)) others.delete(id);
    }

    if (s.field) {
      placeBricks(s.field, ahead - s.since);
      s.field.all.forEach((q, i) => { q.hp = Number((a.st === s.stage && a.hp[i]) ?? latest.hp[i]); });
      for (const g of guess) if (g.t > a.t) { const q = s.field.all[g.id]; if (q.type !== 'steel') q.hp -= 1; }
      // told by the host, but not yet visible in the delayed picture
      for (const q of s.field.all) if (latest.hp[q.id] === '0' && shownFx.has(`${q.id}:0`)) q.hp = 0;
    }
    s.drops = latest.d.map(([id, x, from, at, kind]) => ({ id, x, y: from + Math.max(0, ahead - at) * 175, kind: KINDS[kind] })).filter((d) => {
      if (p && d.y + 10 >= PY && d.y - 10 <= PY + PH + 6 && Math.abs(d.x - p.x) <= p.w / 2 + 15) hidden.set(d.id, view);
      return d.y < H + 20 && view - (hidden.get(d.id) ?? -9) > rtt + 0.4;
    });
    if (hidden.size > 40) hidden.clear();
    s.bolts = latest.l.map(([by, x, y]) => ({ by, x, y: y - 720 * Math.max(0, view - latest.t) })).filter((q) => q.y > 20);

    waitingEvents = waitingEvents.filter((e) => {
      const me = e.data.by === side;
      if (e.t > past && !me && e.kind !== 'over' && e.kind !== 'level') return true;
      if (e.kind === 'brick' && me && now() - Math.max(-9, ...[0, 1, 2, 3, 's'].map((n) => shownFx.get(`${e.data.id}:${n}`) ?? -9)) < 1.5) return false;
      if (e.kind === 'launch' && me) return false;
      emit(e.kind, e.data);
      return false;
    });

    due -= dt;
    if (side < 0 || due > 0) return;
    const x = p ? r1(p.target ?? p.x) : null;
    const text = String(x);
    if (text === sent && due > -0.5) return;
    sent = text;
    due = INPUT;
    const data = { x, t: Math.round(performance.now()) };
    if (net.sendVolatile) net.sendVolatile('in', data, hostId());
    else net.send('in', data, hostId());
  }

  function ask() { if (now() - arrived > 1.5 && hostId()) net.send('sync', {}, hostId()); }
  const offs = [net.on('snap', take)];
  net.send('sync', {}, hostId());
  const beat = setInterval(ask, 1000);

  return {
    s, h, frame,
    get sideOf() { return mine(); },
    get lost() { return now() - arrived > 2; },
    get rtt() { return rtt; },
    act() {
      const p = s.players[mine()];
      if (!p?.on || s.phase !== 'play') return;
      const b = [...own.values()].find((q) => q.stuck);
      if (!b) return;
      const vel = clamp(p.vel, -2600, 2600);
      b.t = now() + offset + lead();
      launch(b, p.x, vel, pace(s.stage) * (p.fx.fast > 0 ? 1.28 : 1));
      b.since = b.t;
      net.send('serve', { x: r1(p.x), v: Math.round(vel) }, hostId());
      emit('launch', { by: mine(), id: b.id });
    },
    go() { net.send('go', {}, hostId()); },
    destroy() { offs.forEach((off) => off()); clearInterval(beat); },
  };
}
