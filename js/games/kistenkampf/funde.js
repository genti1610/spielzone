// Things to pick up: life, shield, power-ups, paint bombs and supply crates. Rules, wire format and models.
// The host (or the solo game) owns every item. A guest shows its own pick at once and takes it back if the
// host gave the item to somebody else.
import { C } from './karten.js';
import { u, xyz } from './netz.js';

export const SMALL = 0, BIG = 1, SHIELD = 2, SPEED = 3, POWER = 4, RAPID = 5, JUMP = 6, SIGHT = 7, BOMB = 8, CRATE = 9;
export const FINDS = [
  { name: '+25 Leben', col: [0.93, 0.13, 0.16] },
  { name: 'Volles Leben', col: [1.0, 0.24, 0.4] },
  { name: 'Schild +50', col: [0.17, 0.42, 0.96] },
  { name: 'Tempo', col: [1.0, 0.76, 0.05], time: 10 },
  { name: 'Doppelschaden', col: [0.6, 0.22, 0.88], time: 8 },
  { name: 'Schnellfeuer', col: [1.0, 0.42, 0.04], time: 8 },
  { name: 'Sprungkraft', col: [0.26, 0.7, 0.16], time: 12 },
  { name: 'Röntgenblick', col: [0.04, 0.68, 0.8], time: 10 },
  { name: 'Farbbombe', col: [0.92, 0.16, 0.58] },
  { name: 'Fundkiste', col: [1.0, 0.9, 0.62] },
];
export const FULL_SHIELD = 50;
export const MAX_BOMBS = 2;
const MAX_FX = 2;
const EFFECTS = [SPEED, POWER, RAPID, JUMP, SIGHT];
const isFx = (k) => k >= SPEED && k <= SIGHT;

// Places of a map: h small life, H full life, s shield, p power-up (another one each time), b bomb, k crate.
const HOLDS = { h: SMALL, H: BIG, s: SHIELD, b: BOMB, k: CRATE };
const RESPAWN = { h: 15, H: 45, s: 30, p: 25, b: 35, k: 30 };
const FIRST = { h: 0, H: 20, s: 5, p: 6, b: 10, k: 0 };
const PACE = [1, 1.7, 1, 0.6]; // by setting: off, few, normal, many
const LOOT = [[SMALL, 34], [BIG, 7], [SHIELD, 16], [BOMB, 13], [-1, 30]];
const POWERS = [[SPEED, 24], [POWER, 16], [RAPID, 20], [JUMP, 20], [SIGHT, 20]];
const LOOSE = 20; // numbers below are places of the map
const LOOSE_MAX = 12;
const LOOSE_TIME = 20;
const ENEMY = 90; // "slot" of a tin toy
const REACH = 1.15;

function draw(bag, not) {
  const list = bag.filter((b) => b[0] !== not);
  let r = Math.random() * list.reduce((s, b) => s + b[1], 0);
  for (const [k, w] of list) if ((r -= w) <= 0) return k;
  return list[0][0];
}
export const anyPower = (not) => draw(POWERS, not);
const anyLoot = () => { const k = draw(LOOT); return k < 0 ? anyPower() : k; };

// ---- what a figure carries ----
export const carries = () => ({ shield: 0, bombs: 0, fx: [], mask: 0, ended: {} });
export const has = (e, k) => { for (const f of e.fx) if (f.k === k) return true; return false; };
/** Also true shortly after the end: a guest's clock runs a little behind. */
export const had = (e, k, now) => has(e, k) || now - (e.ended[k] ?? -1e9) < 0.6;
export function giveFx(e, k) {
  const old = e.fx.find((f) => f.k === k);
  if (old) { old.t = FINDS[k].time; return; }
  if (e.fx.length >= MAX_FX) e.fx.splice(e.fx[0].t <= e.fx[1].t ? 0 : 1, 1);
  e.fx.push({ k, t: FINDS[k].time });
}
export function tickFx(e, dt, now) {
  for (let i = e.fx.length - 1; i >= 0; i--) {
    if ((e.fx[i].t -= dt) > 0) continue;
    e.ended[e.fx[i].k] = now;
    e.fx.splice(i, 1);
  }
}
export function wants(e, k) {
  if (e.bid) return k === SMALL && (e.ci === 0 || e.ci === 2) && e.hp < e.maxHp * 0.6;
  if (k <= BIG) return e.hp < e.maxHp - 0.5;
  if (k === SHIELD) return e.shield < FULL_SHIELD;
  if (k === BOMB) return e.bombs < MAX_BOMBS;
  return true;
}
function grant(e, k) {
  if (e.bid) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.5);
  else if (k === SMALL) e.hp = Math.min(e.maxHp, e.hp + 25);
  else if (k === BIG) e.hp = e.maxHp;
  else if (k === SHIELD) e.shield = FULL_SHIELD;
  else if (k === BOMB) e.bombs = Math.min(MAX_BOMBS, e.bombs + 1);
  else if (isFx(k)) giveFx(e, k);
}

/**
 * G: map(), rate() 0..3, owner() decides here?, me(), all() figures, bySlot(n), emit(text), nowMs(), patience() ms,
 *    onTake(kind, item, figure or null, mine), onLate(kind, figure)
 */
export function createFinds(G) {
  let spots = [];
  let loose = [];
  let pend = []; // own picks the host has not confirmed yet
  let seq = 0;

  const wait = (type) => RESPAWN[type] * PACE[G.rate()];
  const find = (ref) => (ref < LOOSE ? spots[ref] : loose.find((o) => o.ref === ref));
  const ready = (o) => o.kind >= 0 && o.pop >= 1 && !o.claim;

  function reset() {
    pend = [];
    loose = [];
    spots = G.rate() ? G.map().finds.map(([type, x, z, y = 0, roof = 7], ref) => ({ ref, type, x, y, z, roof, kind: -1, last: -1, t: FIRST[type], full: Math.max(1, FIRST[type]), pop: 0, claim: 0 })) : [];
  }
  function fill(o, kind) {
    o.kind = o.last = kind;
    o.pop = 0;
    o.claim = 0;
  }
  function gone(o) {
    if (o.ref >= LOOSE) loose = loose.filter((q) => q !== o);
    else {
      o.kind = -1;
      o.claim = 0;
      o.t = o.full = wait(o.type);
    }
  }
  function lay(ref, kind, x, y, z, t = LOOSE_TIME) {
    if (loose.length >= LOOSE_MAX) loose.shift();
    loose.push({ ref, type: '', kind, x, y, z, roof: 3.2, t, full: LOOSE_TIME, pop: 0, claim: 0 });
  }
  /** Host: something falls to the ground. */
  function drop(kind, x, y, z) {
    if (!G.rate()) return;
    seq = (seq + 1) % 72;
    G.emit('l' + u(LOOSE + seq, 1) + u(kind, 1) + xyz(x, y, z));
    lay(LOOSE + seq, kind, x, y, z);
  }
  function take(o, e) {
    const { kind } = o;
    if (kind !== CRATE) grant(e, kind);
    G.emit('p' + u(o.ref, 1) + u(e.bid ? ENEMY : e.slot, 1));
    gone(o);
    G.onTake(kind, o, e, e === G.me());
    if (kind === CRATE) drop(anyLoot(), o.x, o.y, o.z);
  }
  // Distance of an item to the way a figure went since the last look.
  function gap(o, e, from) {
    if (Math.abs(e.y - o.y) > 1.5) return 9;
    if (!from) return Math.hypot(e.x - o.x, e.z - o.z);
    const dx = e.x - from.x, dz = e.z - from.z;
    const l2 = dx * dx + dz * dz;
    const k = l2 > 0 && l2 < 6.3 ? Math.max(0, Math.min(1, ((o.x - from.x) * dx + (o.z - from.z) * dz) / l2)) : 1;
    return Math.hypot(from.x + dx * k - o.x, from.z + dz * k - o.z);
  }
  const each = (fn) => { for (const o of spots) fn(o); for (const o of [...loose]) fn(o); };

  /** Host: a guest reported that it went from one place to another. */
  function reach(e, at, from) {
    each((o) => { if (ready(o) && wants(e, o.kind) && gap(o, at, from) < REACH + 0.3) take(o, e); });
  }

  function undo(p) {
    const me = G.me();
    if (isFx(p.kind) && !p.before) me.fx = me.fx.filter((f) => f.k !== p.kind);
    const o = find(p.ref);
    if (o) { o.claim = 0; o.pop = 0; }
  }

  /** Once per frame. takers: figures whose position is certain here. */
  function tick(dt, takers) {
    const owner = G.owner();
    for (const o of spots) {
      if (o.kind >= 0) { o.pop = Math.min(1, o.pop + dt * 2.8); continue; }
      o.t = Math.max(0, o.t - dt);
      if (owner && o.t <= 0) {
        fill(o, HOLDS[o.type] ?? anyPower(o.last));
        G.emit('i' + u(o.ref, 1) + u(o.kind, 1));
      }
    }
    for (const o of loose) { o.t -= dt; o.pop = Math.min(1, o.pop + dt * 2.8); }
    if (loose.some((o) => o.t <= 0)) loose = loose.filter((o) => o.t > 0);

    if (!owner) {
      const me = G.me();
      for (const p of pend) if (G.nowMs() - p.at > G.patience()) { undo(p); p.off = true; }
      pend = pend.filter((p) => !p.off);
      if (takers.length) each((o) => {
        if (!ready(o) || !wants(me, o.kind) || pend.some((p) => p.kind === o.kind && !isFx(p.kind)) || gap(o, me) >= REACH) return;
        o.claim = 1;
        pend.push({ ref: o.ref, kind: o.kind, at: G.nowMs(), before: has(me, o.kind) });
        if (isFx(o.kind)) giveFx(me, o.kind);
        G.onTake(o.kind, o, me, true);
      });
      return;
    }
    // Whoever stands closest gets it, not whoever comes first in the list.
    each((o) => {
      if (!ready(o)) return;
      let best = REACH;
      let who = null;
      for (const e of takers) {
        const d = gap(o, e);
        if (d < best && wants(e, o.kind)) { best = d; who = e; }
      }
      if (who) take(o, who);
    });
  }

  /** Paint hits a crate. ray(x1, y1, z1, x2, y2, z2) tells whether a pellet went through. */
  function shoot(e, ray) {
    each((o) => {
      if (o.kind !== CRATE || !ready(o) || !ray(o.x - 0.45, o.y, o.z - 0.45, o.x + 0.45, o.y + 1.1, o.z + 0.45)) return;
      if (G.owner()) take(o, e);
      else {
        o.claim = 1;
        pend.push({ ref: o.ref, kind: CRATE, at: G.nowMs(), before: true });
        G.onTake(CRATE, o, e, true);
      }
    });
  }

  // ---- wire ----
  function pack() {
    let s = 'I' + u(spots.length, 1);
    for (const o of spots) s += u(o.kind >= 0 ? o.kind : 20 + Math.ceil(o.t), 1);
    s += u(loose.length, 1);
    for (const o of loose) s += u(o.ref, 1) + u(o.kind, 1) + xyz(o.x, o.y, o.z) + u(o.t, 1);
    let n = 0;
    let part = '';
    for (const e of G.all()) for (const f of e.fx) { part += u(e.slot, 1) + u(f.k, 1) + u(f.t * 5, 1); n++; }
    return s + u(n, 1) + part;
  }
  /** The whole picture: late joiners, reloads, and every key snapshot. */
  function unpack(r) {
    const n = r.u(1);
    for (let i = 0; i < n; i++) {
      const v = r.u(1);
      const o = spots[i];
      if (!o || !(v >= 0)) continue;
      if (v >= 20) {
        if (o.kind >= 0) gone(o);
        if (Math.abs(o.t - (v - 20)) > 1.2) o.t = v - 20;
        o.full = Math.max(o.t, o.full);
      } else if (o.kind !== v) fill(o, v);
    }
    const old = loose;
    loose = [];
    for (let k = r.u(1); k > 0; k--) {
      const ref = r.u(1), kind = r.u(1), x = r.pos(), y = r.pos(), z = r.pos(), t = r.u(1);
      const known = old.find((o) => o.ref === ref && o.kind === kind);
      if (known) loose.push(known);
      else if (FINDS[kind]) lay(ref, kind, x, y, z, t);
      if (G.owner()) seq = ref - LOOSE;
    }
    for (let k = r.u(1); k > 0; k--) {
      const e = G.bySlot(r.u(1));
      const kind = r.u(1), t = r.u(1) / 5;
      if (!e || !isFx(kind) || G.owner() || (e === G.me() && pend.some((p) => p.kind === kind))) continue;
      const f = e.fx.find((q) => q.k === kind);
      if (!f) { if (t > 0.6) { giveFx(e, kind); e.fx.at(-1).t = t; } } else if (Math.abs(f.t - t) > 0.6) f.t = t;
    }
  }
  /** Events 'i' (appears), 'l' (falls), 'p' (picked up), 'I' (everything). Returns false if it is none of them. */
  function read(type, r) {
    if (type === 'i') {
      const o = spots[r.u(1)];
      const kind = r.u(1);
      if (o && FINDS[kind] && o.kind !== kind) fill(o, kind);
    } else if (type === 'l') {
      const ref = r.u(1), kind = r.u(1), x = r.pos(), y = r.pos(), z = r.pos();
      if (FINDS[kind] && !loose.some((o) => o.ref === ref)) lay(ref, kind, x, y, z);
    } else if (type === 'p') {
      const ref = r.u(1), slot = r.u(1);
      const e = slot === ENEMY ? null : G.bySlot(slot);
      const mine = e === G.me();
      const p = pend.find((q) => q.ref === ref);
      const o = find(ref);
      const kind = o && o.kind >= 0 ? o.kind : p ? p.kind : -1;
      pend = pend.filter((q) => q !== p);
      if (p && !mine) {
        undo(p);
        if (kind !== CRATE) G.onLate(kind, e);
      }
      if (o && o.kind >= 0) gone(o);
      if (kind < 0) return true;
      if (e && isFx(kind) && !(mine && p)) giveFx(e, kind);
      if (o && !(mine && p)) G.onTake(kind, o, e, mine);
    } else if (type === 'I') unpack(r);
    else return false;
    return true;
  }

  const maskOf = (e) => EFFECTS.reduce((m, k, i) => m | (has(e, k) ? 1 << i : 0), 0);
  /** Three characters in the status line of a figure. */
  const status = (e) => u(e.shield, 1) + u(e.bombs, 1) + u(maskOf(e), 1);
  function setMask(e, mask) {
    EFFECTS.forEach((k, i) => {
      const bit = 1 << i;
      if (mask & bit) { if (!(e.mask & bit) && !has(e, k)) giveFx(e, k); } else if (has(e, k) && !(e === G.me() && pend.some((p) => p.kind === k))) e.fx = e.fx.filter((f) => f.k !== k);
    });
    e.mask = mask;
  }

  return {
    reset, tick, reach, drop, shoot, pack, read, status, setMask,
    forget: () => { pend = []; }, // out: nothing is under way any more
    get spots() { return spots; },
    get loose() { return loose; },
    each,
    /** Own picks under way, for the display: [life, shield, bombs]. */
    soon() {
      const s = [0, 0, 0];
      for (const p of pend) {
        if (p.kind === SMALL) s[0] += 25;
        else if (p.kind === BIG) s[0] += 100;
        else if (p.kind === SHIELD) s[1] = FULL_SHIELD;
        else if (p.kind === BOMB) s[2]++;
      }
      return s;
    },
    /** Best thing for a bot: need against distance. */
    goal(e, far) {
      let best = 0;
      let pick = null;
      each((o) => {
        if (o.kind < 0 || !wants(e, o.kind) || Math.abs(o.y - e.y) > 4) return;
        const d = Math.hypot(o.x - e.x, o.z - e.z);
        if (d > far) return;
        const hurt = 1 - (e.hp / e.maxHp);
        const need = o.kind === SMALL ? hurt * 1.5 : o.kind === BIG ? hurt * 2.4 : o.kind === SHIELD ? 0.75 : o.kind === CRATE ? 0.5 : isFx(o.kind) ? (e.fx.length < MAX_FX && !has(e, o.kind) ? 0.8 : 0.1) : 0.45;
        const v = need * (1.15 - d / far);
        if (v > best) { best = v; pick = o; }
      });
      return best > 0.22 ? pick : null;
    },
  };
}

// ---- models: about 0.7 m, drawn into the current frame ----
const GOLD = [1, 0.78, 0.2];
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function heart(P, s, c) {
  for (const k of [-1, 1]) P('ball', k * 0.155 * s, 0.1 * s, 0, 0.37 * s, 0.37 * s, 0.25 * s, c);
  P('box', 0, -0.045 * s, 0, 0.36 * s, 0.36 * s, 0.2 * s, c, 0, 0, 0, Math.PI / 4);
  P('ball', -0.2 * s, 0.17 * s, -0.09 * s, 0.09 * s, 0.09 * s, 0.05 * s, C.white, 4); P('ball', -0.2 * s, 0.17 * s, 0.09 * s, 0.09 * s, 0.09 * s, 0.05 * s, C.white, 4);
}
const drop3 = (P, x, y, s, c) => { P('ball', x, y - 0.06 * s, 0, 0.32 * s, 0.32 * s, 0.26 * s, c); P('cone', x, y + 0.15 * s, 0, 0.27 * s, 0.32 * s, 0.22 * s, c); };
const MODELS = [
  (P, c) => heart(P, 1, c),
  (P, c, t) => {
    heart(P, 1.35, c);
    for (let i = 0; i < 8; i++) { const a = t * 1.6 + (i / 8) * Math.PI * 2; P('ball', Math.cos(a) * 0.46, Math.sin(t * 2 + i) * 0.03, Math.sin(a) * 0.46, 0.09, 0.09, 0.09, GOLD); }
  },
  (P, c) => { // painted shield with a cream cross
    P('box', 0, 0.1, 0, 0.56, 0.4, 0.12, c); P('cone', 0, -0.26, 0, 0.56, 0.36, 0.12, c, 0, Math.PI);
    P('box', 0, 0.0, 0, 0.1, 0.56, 0.17, C.cream); P('box', 0, 0.1, 0, 0.5, 0.1, 0.17, C.cream); P('box', 0, 0.31, 0, 0.62, 0.08, 0.17, GOLD);
  },
  (P, c) => { // bolt
    P('box', 0.09, 0.19, 0, 0.17, 0.42, 0.14, c, 0, 0, 0, -0.42); P('box', 0, 0.0, 0, 0.42, 0.12, 0.14, c, 0, 0, 0, 0.12); P('box', -0.08, -0.2, 0, 0.15, 0.44, 0.14, c, 0, 0, 0, -0.42);
    P('cone', -0.19, -0.42, 0, 0.13, 0.16, 0.12, c, 0, 0, 0, Math.PI - 0.42);
  },
  (P, c) => { drop3(P, -0.17, 0.04, 1.15, c); drop3(P, 0.2, -0.07, 0.95, dim(c, 1.35)); }, // two drops
  (P, c) => { for (let i = 0; i < 3; i++) { P('cone', -0.27 + i * 0.27, 0, 0, 0.36, 0.25, 0.3, i === 1 ? C.cream : c, 0, 0, 0, -Math.PI / 2); } }, // three tips in a row
  (P, c, t) => { // spring with a ball on top
    const k = 1 + Math.sin(t * 5) * 0.14;
    P('cyl', 0, -0.36, 0, 0.44, 0.08, 0.44, C.dark);
    for (let i = 0; i < 4; i++) P('cyl', 0, -0.27 + i * 0.12 * k, 0, 0.34, 0.055, 0.34, i % 2 ? C.cream : c, 0, i % 2 ? 0.2 : -0.2);
    P('ball', 0, -0.27 + 0.62 * k, 0, 0.32, 0.32, 0.32, c);
  },
  (P, c) => { // magnifying glass
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; P('ball', Math.cos(a) * 0.23, 0.12 + Math.sin(a) * 0.23, 0, 0.13, 0.13, 0.13, c); }
    P('ball', 0, 0.12, 0, 0.36, 0.36, 0.06, [0.8, 0.97, 1], 4); P('ball', 0, 0.12, 0, 0.14, 0.14, 0.1, C.ink); P('cyl', 0.24, -0.23, 0, 0.12, 0.36, 0.12, C.wood, 1, 0, 0, Math.PI / 4);
  },
  (P, c, t) => { // paint bomb
    P('ball', 0, -0.04, 0, 0.54, 0.54, 0.54, c); P('cyl', 0, -0.04, 0, 0.56, 0.09, 0.56, C.cream); P('cyl', 0, 0.25, 0, 0.2, 0.12, 0.2, C.ink); P('cyl', 0.04, 0.36, 0, 0.05, 0.16, 0.05, C.cream, 0, 0, 0, -0.4);
    const s = 0.1 + Math.abs(Math.sin(t * 17)) * 0.05; P('ball', 0.08, 0.45, 0, s, s, s, C.yellow, 4);
  },
  (P, c, t) => { // supply crate, hopping a little: something is inside
    const j = Math.max(0, Math.sin(t * 2.3)) ** 8 * 0.08;
    P('box', 0, -0.42 + j, 0, 0.74, 0.62, 0.74, C.wood, 1); P('box', 0, -0.07 + j * 2, 0, 0.82, 0.12, 0.82, C.dark, 1);
    P('box', 0, -0.4 + j, 0, 0.18, 0.66, 0.79, C.teal); P('box', 0, -0.4 + j, 0, 0.79, 0.66, 0.18, C.teal); P('ball', 0, 0.06 + j * 2, 0, 0.24, 0.2, 0.24, GOLD);
  },
];
/** Item at its place: model, glow, light column, ring on the ground (which doubles as a clock). */
export function drawFind(V, o, t) {
  const f = o.type === 'p' && o.kind < 0 ? { col: [0.98, 0.95, 0.86] } : FINDS[o.kind >= 0 ? o.kind : HOLDS[o.type]];
  if (o.kind < 0 || o.claim) {
    V.ring(o.x, o.y + 0.012, o.z, 0.74, f.col, o.claim ? 0 : 1 - o.t / o.full, 0.85);
    return;
  }
  const c = f.col;
  const ending = !o.type && o.t < 5;
  if (ending && Math.sin(o.t * (o.t < 2 ? 26 : 13)) < -0.35) return;
  const pop = o.pop < 1 ? Math.sin(o.pop * 2.2) * 1.12 : 1;
  const box = o.kind === CRATE;
  const bob = box ? 0 : Math.sin(t * 2.4 + o.x) * 0.09;
  const y = o.y + (box ? 0.8 : 1.0 + bob);
  V.frame(o.x, y, o.z, box ? o.x : t * 1.7 + o.z, 0, 0, Math.max(0.01, pop) * (box ? 1.1 : 1.3));
  MODELS[o.kind](V.part, c, t);
  V.round(o.x, o.y, o.z, 0.42, 0.3);
  V.ring(o.x, o.y + 0.012, o.z, 0.74, c, 1, 0.65 + Math.sin(t * 3) * 0.2);
  const strong = o.kind === BIG || o.kind >= SPEED;
  V.glow(0, o.x, o.y, o.z, box ? 0.34 : 0.5, Math.min(o.roof, strong ? 7 : 5) * pop, c, box ? 0.5 : 0.85);
  if (!box) V.glow(1, o.x, y, o.z, 1, 1, c, 0.6);
}
export function drawBomb(V, x, y, z, t) {
  V.frame(x, y, z, t * 7, t * 9, 0, 0.72);
  MODELS[BOMB](V.part, FINDS[BOMB].col, t);
}
/** Glow around a figure that carries something. */
export function drawAura(V, e, t) {
  const y = e.y + (e.crouching ? 0.65 : 0.95);
  const last = e.fx.length - 1;
  e.fx.forEach((f, i) => {
    const c = FINDS[f.k].col;
    if (f.t < 2 && Math.sin(f.t * 20) < -0.2) return;
    const s = 1 + Math.sin(t * 5 + i * 3) * 0.06;
    V.glow(1, e.x, y, e.z, (1.15 + (last - i) * 0.35) * s, (1.45 + (last - i) * 0.35) * s, c, 0.8);
    for (let k = 0; k < 4; k++) {
      const a = t * 3.4 * (i ? -1 : 1) + (k / 4) * Math.PI * 2;
      V.frame(e.x + Math.cos(a) * 0.62, e.y + 0.35 + ((t * 0.8 + k * 0.25 + i * 0.12) % 1) * 1.5, e.z + Math.sin(a) * 0.62);
      V.part('ball', 0, 0, 0, 0.12, 0.12, 0.12, c, 4);
    }
    V.ring(e.x, e.groundY + 0.014, e.z, 0.72 + i * 0.22, c, 1, 0.9);
  });
  if (e.shield > 0) V.glow(2, e.x, y, e.z, 0.95, 1.2, FINDS[SHIELD].col, 0.25 + (e.shield / FULL_SHIELD) * 0.3);
}

// ---- symbols for the display, same shapes as the models ----
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const H = 'M12 21C5 15 2 12 2 8a5 5 0 0 1 10-1.600A5 5 0 0 1 22 8c0 4-3 7-10 13z';
export const ICONS = [
  svg(H), svg(`${H}M10.500 8.500v2.500H8v2.500h2.500V16h3v-2.500H16V11h-2.500V8.500z`),
  svg('M12 2l8.500 3v6c0 5.500-3.500 9-8.500 11-5-2-8.500-5.500-8.500-11V5zM10.700 6v4H7v2.600h3.700V18h2.600v-5.400H17V10h-3.700V6z'),
  svg('M14 1.500L4 13.500h6.200L8.500 22.500 20 9.800h-6.600z'),
  svg('M8.500 3c3.500 4.600 5.500 7.500 5.500 10.500a5.500 5.500 0 0 1-11 0C3 10.500 5 7.600 8.500 3zM17.500 8c2.800 3.700 4.300 6 4.300 8.500a4.300 4.300 0 0 1-6.600 3.600 8 8 0 0 0 .8-8.700z'),
  svg('M2 5l6 7-6 7zM9 5l6 7-6 7zM16 5l6 7-6 7z'),
  svg('M12 1.500l6.500 7H14v3h-4v-3H5.500zM6 13h12v2.300H6zM6 16.600h12v2.300H6zM6 20.200h12v2.300H6z'),
  svg('M12 5c5 0 8.500 3.700 10.500 7-2 3.300-5.500 7-10.500 7S3.500 15.300 1.500 12C3.500 8.700 7 5 12 5zm0 2.800a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400zm0 2.200a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'),
  svg('M10 8a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM13.500 4.500l3.200 2.300-1.700 2.400-3.200-2.300zM17 5c1-2.500 3-3 5-2.500l-.4 1.700c-1.500-.3-2.500 0-3.100 1.500z'),
  '',
];
