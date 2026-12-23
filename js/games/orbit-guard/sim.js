// Rules of Orbit Guard. Flat world around the moon at (0,0); no DOM.
import { KINDS, NIGHTS, UPS } from './nights.js';

export const DT = 1 / 120;
export const MOON = 1.35;
export const RAIL = 2.62; // where the shield meets things
const TAU = Math.PI * 2;
export const wrap = (a) => a - TAU * Math.round(a / TAU);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A night of the endless game: harder scripts from the same words. */
export function endlessNight(n, rand) {
  if (n % 5 === 0) {
    const boss = ['hahn', 'uhr', 'drache', 'sonne'][(n / 5 - 1) % 4];
    return { n: `Nacht ${n}`, gap: Math.max(0.6, 1.1 - n * 0.02), s: `b${3 + (n >> 2)}( f3 l1 _ !${boss}`, boss: 1, power: 1 + Math.floor((n - 1) / 20) * 0.6 + n * 0.01 };
  }
  const known = ['b', 'b', 's', 'f', ...(n > 3 ? ['d', 'm', 'z'] : []), ...(n > 6 ? ['p', 'w', 'm'] : []), ...(n > 9 ? ['k', 'p', 'd'] : [])];
  const parts = [];
  for (let wave = 0; wave < 3; wave++) {
    for (let i = 0; i < 2 + (n > 8 ? 1 : 0); i++) {
      const k = known[Math.floor(rand() * known.length)];
      const many = 'bfs'.includes(k);
      const c = Math.round((many ? 3 + rand() * 2 : 1 + rand() * 1.4) * (1 + n * 0.035));
      parts.push(`${k}${c}${many ? ['', '(', '|', '<', ''][Math.floor(rand() * 5)] : ''}`);
    }
    if (rand() < 0.4) parts.push('l1');
    if (wave < 2) parts.push('_');
  }
  return { n: `Nacht ${n}`, gap: Math.max(0.52, 1.2 - n * 0.035), s: parts.join(' ') };
}

export function offer(ups, rand, count = 3) {
  const pool = Object.keys(UPS).filter((id) => (ups[id] || 0) < UPS[id].max);
  const out = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

export function createSim({ night, diff: base, ups = {}, seed = 1, tall = false, hp = null, lv = 0 }) {
  const rand = rng(seed);
  // every night a little faster and fuller
  const diff = { ...base, v: base.v * (1 + Math.min(0.45, lv * 0.02)), turn: base.turn * (1 + Math.min(0.5, lv * 0.025)) };
  const more = night.boss ? 1 : 1 + Math.min(0.5, lv * 0.03);
  const up = (id) => ups[id] || 0;
  const maxHp = diff.hp + up('kakao');
  const s = {
    night, diff, ups, tall, t: 0, state: 'play', stateT: 0,
    angle: Math.PI / 2, omega: 0, want: null, keys: 0,
    half: 0.42 * 1.18 ** up('breit'),
    hp: hp === null ? maxHp : Math.min(maxHp, hp), maxHp, blanket: up('decke'),
    energy: 40, combo: 0, comboT: 0, best: 0, score: 0, lost: 0, blocks: 0, perfect: 0,
    foes: [], shots: [], wave: null, boss: null, beam: null, ev: [], left: 0, total: 0, starT: 3, slow: 0,
    brother: up('bruder') ? { half: up('bruder') > 1 ? 0.34 : 0.22 } : null,
  };
  s.core = Math.min(0.9, 0.24 * 1.5 ** up('mitte'));
  const emit = (k, p) => s.ev.push({ k, ...p });
  let id = 0;

  /* ---- Script ---- */
  const queue = [];
  {
    let words = night.s.split(' ');
    if (up('hirte')) words = ['l1', ...words.slice(0, 2), 'l1', ...words.slice(2)];
    let last = rand() * TAU;
    const any = () => {
      // more from where there is more to see
      let a;
      do {
        a = rand() * TAU;
        const along = tall ? Math.abs(Math.sin(a)) : Math.abs(Math.cos(a));
        if (rand() < 0.3 + 0.7 * along ** 1.5) break;
      } while (true); // eslint-disable-line no-constant-condition
      return a;
    };
    for (const w of words) {
      if (w === '_') { queue.push({ k: '_' }); continue; }
      if (w[0] === '!') { queue.push({ k: '_' }, { k: '!', boss: w.slice(1) }); continue; }
      const [, k, n, p] = w.match(/^(\w)(\d+)(.?)$/);
      let a = any();
      const dir = rand() < 0.5 ? 1 : -1;
      const count = k === 'l' ? Number(n) : Math.round(Number(n) * more);
      for (let i = 0; i < count; i++) {
        if (p === '(') a = i ? a + dir * 0.55 : a;
        else if (p === '|') a = i ? a + Math.PI + (rand() - 0.5) * 0.7 : a;
        else if (p === '<') a = i ? a + (rand() - 0.5) * 0.75 : a;
        else { a = any(); if (Math.abs(wrap(a - last)) < 0.4) a += dir * 0.6; }
        last = a;
        queue.push({ k, a, gap: night.gap * (p === '(' ? 0.42 : p === '<' ? 0.5 : p === '|' ? 0.85 : 1) * (0.85 + rand() * 0.3) });
        s.total += 1;
      }
    }
    s.left = s.total;
  }
  let wait = 1.4;
  let lastHit = { t: 0, a: Math.PI / 2 };

  const far = 9.6;
  function add(k, a, o = {}) {
    const d = KINDS[k];
    const e = { id: ++id, k, a, d: far, x: 0, y: 0, r: d.r, v: d.v * diff.v * (0.94 + rand() * 0.12), hp: d.hp, w: (d.w || 0) * (rand() < 0.5 ? -1 : 1), t: 0, seed: rand(), push: 0, ...o };
    e.x = Math.cos(a) * e.d;
    e.y = Math.sin(a) * e.d;
    s.foes.push(e);
    emit('spawn', { e });
    return e;
  }

  /** Everything can be reached: two arrivals never need a faster turn than the difficulty allows. */
  function fair(q) {
    const d = KINDS[q.k];
    if ('mpkl'.includes(q.k)) return 0;
    const t = s.t + (far - RAIL) / (d.v * diff.v);
    const a = q.a + (d.w ? 0 : 0);
    const need = lastHit.t + Math.abs(wrap(a - lastHit.a)) / diff.turn + 0.14 - t;
    if (need > 0) return need;
    lastHit = { t, a };
    return 0;
  }

  function script(dt) {
    if (wait > 0) { wait -= dt; return; }
    const q = queue[0];
    if (!q) return;
    if (q.k === '_') {
      if (s.foes.some((e) => e.k !== 'l' && e.k !== 'k') || s.boss) return;
      queue.shift();
      wait = 0.9;
      emit('lull', {});
      return;
    }
    if (q.k === '!') { queue.shift(); startBoss(q.boss); return; }
    const late = fair(q);
    if (late > 0) { wait = Math.min(late, 0.4); return; }
    queue.shift();
    s.left -= 1;
    if (q.k === 'p') add('p', q.a, { d: 7.5, arc: rand() < 0.5 ? 1 : -1, drop: 0.7 });
    else if (q.k === 'k') add('k', q.a, { d: 5.6, arc: rand() < 0.5 ? 1 : -1 });
    // the bow of a Schnuppe ends where it was aimed at
    else if (q.k === 's') { const e = add('s', q.a); e.a = q.a - e.w * (far - RAIL) / e.v; }
    else add(q.k, q.a);
    wait = q.gap;
  }

  /* ---- Bosses ---- */
  const bossHp = { hahn: 16, uhr: 26, drache: 14, sonne: 100 };
  const bossName = { hahn: 'Hahn Kikerich', uhr: 'Die Kuckucksuhr', drache: 'Der Papierdrachen', sonne: 'Frau Sonne' };
  function startBoss(k) {
    const max = Math.round(bossHp[k] * (night.power || 1) * (diff.hp > 5 ? 0.8 : diff.hp < 5 ? 1.2 : 1));
    s.boss = { k, name: bossName[k], hp: max, max, t: 0, a: Math.PI / 2, x: 0, y: 12, r: k === 'sonne' ? 1.35 : k === 'drache' ? 0.62 : 1, mood: 0, next: 2.6, step: 0, open: 1, hurt: 0, segs: k === 'drache' ? Array.from({ length: 7 }, (_, i) => ({ hp: 3, x: 0, y: 14 + i, r: 0.42, hurt: 0 })) : null, trail: [] };
    emit('boss', { b: s.boss });
  }
  const aimed = (b) => Math.atan2(b.y, b.x);
  function throwFoe(b, k, off = 0, o = {}) {
    const a = aimed(b) + off;
    const d = Math.hypot(b.x, b.y) - 0.3;
    return add(k, a, { d, ...o });
  }
  function bossStep(dt) {
    const b = s.boss;
    b.t += dt;
    b.hurt = Math.max(0, b.hurt - dt * 5);
    if (s.slow > 0) dt *= 0.3;
    const rage = 1 - b.hp / b.max;
    const rx = tall ? 3.2 : 5.4;
    const ry = tall ? 5.7 : 3.7;
    let tx = 0;
    let ty = ry;
    if (b.k === 'hahn') { b.a += dt * (0.32 + rage * 0.3) * b.dirOr; tx = Math.cos(b.a) * rx; ty = Math.sin(b.a) * ry; }
    else if (b.k === 'uhr') { tx = tall ? Math.sin(b.t * 0.5) * 0.8 : -5.3 * b.dirOr; ty = tall ? 5.3 : 0.5 + Math.sin(b.t * 0.5) * 1.1; }
    else if (b.k === 'sonne') { b.a += dt * 0.16 * b.dirOr; tx = Math.cos(b.a) * (rx + 0.2); ty = Math.sin(b.a) * (ry + 0.2); }
    else {
      b.a += dt * (0.8 + rage * 0.4) * b.dirOr;
      const wob = 1 + Math.sin(b.t * 0.9) * 0.22;
      tx = Math.cos(b.a) * (rx * 0.92) * wob;
      ty = Math.sin(b.a) * (ry * 0.92) * wob;
    }
    const k = Math.min(1, dt * (b.t < 2 ? 2.4 : 5));
    b.x += (tx - b.x) * k;
    b.y += (ty - b.y) * k;
    if (b.segs) {
      b.trail.unshift([b.x, b.y]);
      if (b.trail.length > 260) b.trail.pop();
      b.segs.forEach((g, i) => { const p = b.trail[Math.min(b.trail.length - 1, 24 + i * 22)]; g.x = p[0]; g.y = p[1]; g.hurt = Math.max(0, g.hurt - dt * 5); });
    }
    b.next -= dt;
    b.mood = clamp(b.mood + dt * 3 * (b.next < 0.5 ? 1 : -1), 0, 1);
    if (b.next > 0) return;
    b.step += 1;
    const go = (n) => { b.next = n * (1 - rage * 0.35) / diff.v; };
    if (b.k === 'hahn') {
      if (b.burst > 0) { b.burst -= 1; throwFoe(b, 'b', (b.burst - 2) * 0.24 * b.dirOr); b.next = 0.3; if (b.burst === 0) go(2); }
      else if (b.step % 7 === 0) { b.dirOr *= -1; throwFoe(b, 'l', 0.5); go(1.2); }
      else if (b.step % 2) { b.burst = 3 + Math.round(rage * 2); b.next = 0.25; emit('crow', { b }); }
      else { throwFoe(b, 'f'); go(1.2); }
    } else if (b.k === 'uhr') {
      b.open = b.step % 4 === 0 ? 0 : 1;
      if (b.open) {
        emit('cuckoo', { b });
        throwFoe(b, 'c', (rand() - 0.5) * 1.1);
        if (rage > 0.4) throwFoe(b, 'c', (rand() - 0.5) * 1.6, { d: Math.hypot(b.x, b.y) + 1.8 });
        if (b.step % 7 === 0) throwFoe(b, 'w', 0.8);
        go(1.05);
      } else { if (b.step % 8 === 0) add('l', rand() * TAU, { d: 7 }); go(1.7); }
    } else if (b.k === 'drache') {
      const from = [b, ...b.segs.filter((g) => g.hp > 0)][Math.floor(rand() * (1 + b.segs.filter((g) => g.hp > 0).length))];
      const n = add(b.step % 3 ? 'i' : 'b', Math.atan2(from.y, from.x), { d: Math.hypot(from.x, from.y) });
      n.v *= 1.1;
      if (b.step % 9 === 0) b.dirOr *= -1;
      if (b.step % 12 === 0) add('l', rand() * TAU, { d: 7 });
      go(1.1);
    } else {
      const c = b.step % 6;
      if (c === 1 || c === 4) { s.beam = { a: aimed(b), w: (rand() < 0.5 ? -1 : 1) * (0.3 + rage * 0.35), t: 0, warn: 0.9, len: 1.5 + rage, hit: 0 }; emit('beamWarn', {}); go(2.7 + rage); }
      else if (c === 2) { b.burst = 0; for (let i = -1; i <= 1; i++) throwFoe(b, 's', 0, { w: i * 0.45, d: Math.hypot(b.x, b.y) + (i + 1) * 1.1 }); go(1.8); }
      else if (c === 3) { for (let i = 0; i < 3 + Math.round(rage * 2); i++) throwFoe(b, 'f', (rand() - 0.5) * 0.7, { d: Math.hypot(b.x, b.y) + i * 1.9 }); go(1.8); }
      else if (c === 5) { throwFoe(b, 'd', 0.15); if (rage > 0.5) add('m', b.a + 2); go(1.7); }
      else { add('l', rand() * TAU, { d: 7 }); b.dirOr *= -1; go(1.4); }
    }
  }

  function hurtBoss(shot) {
    const b = s.boss;
    if (b.k === 'uhr' && !b.open) { shot.vx *= -1; shot.vy *= -1; emit('clank', { x: shot.x, y: shot.y }); return false; }
    if (b.segs && b.segs.some((g) => g.hp > 0)) {
      emit('clank', { x: shot.x, y: shot.y });
      return true;
    }
    b.hp -= shot.dmg;
    b.hurt = 1;
    points(25, shot.x, shot.y);
    emit('bossHit', { x: shot.x, y: shot.y, b });
    if (b.hp <= 0) {
      emit('bossDead', { b, x: b.x, y: b.y });
      points(500, b.x, b.y);
      s.boss = null;
      s.beam = null;
      for (const e of s.foes) if (e.k !== 'l') { e.dead = true; emit('kill', { e, got: 0 }); }
    }
    return true;
  }

  /* ---- Shield ---- */
  function points(n, x, y, why = '') {
    const got = Math.round(n * (1 + Math.min(4, Math.floor(s.combo / 5) * 0.5)));
    s.score += got;
    emit('points', { got, x, y, why });
  }
  function shoot(x, y, dir, o) { s.shots.push({ id: ++id, x, y, vx: Math.cos(dir) * o.v, vy: Math.sin(dir) * o.v, t: 0, hits: new Set(), pierce: 0, dmg: 1 + up('wucht'), ...o }); }

  function block(e, off, half, helper) {
    const a = Math.atan2(e.y, e.x);
    if (e.k === 'l') { e.dead = true; s.combo = 0; emit('lambLost', { e }); return; }
    const perfect = !helper && Math.abs(off) < half * s.core;
    s.blocks += 1;
    s.combo += 1;
    s.comboT = 4;
    s.best = Math.max(s.best, s.combo);
    if (perfect) s.perfect += 1;
    charge(perfect ? 13 : 7);
    e.hp -= (perfect ? 2 : 1) + up('pfanne');
    points((perfect ? 2 : 1) * KINDS[e.k].pts, e.x, e.y, perfect ? 'Perfekt' : '');
    emit('block', { e, perfect, x: e.x, y: e.y, a });
    const dir = a - (off / half) * 0.95 + clamp(s.omega * 0.03, -0.35, 0.35);
    if (e.hp > 0) { e.push = 5.2; e.a = a - off * 0.4; e.hop = 0; return; }
    e.dead = true;
    if (e.k === 'z') for (const q of [-1, 1]) add('y', a + q * 0.25, { d: RAIL + 0.5, push: 5.6, w: q * 0.55 });
    const base = { v: perfect ? 9.5 : 6.6, r: Math.max(0.24, e.r * 0.8), k: e.k, seed: e.seed, perfect, pierce: perfect ? 2 : 0 };
    shoot(e.x, e.y, dir, base);
    if (perfect && up('drei')) for (const q of [-0.4, 0.4]) shoot(e.x, e.y, dir + q, { ...base, r: 0.2 });
  }
  function charge(n) {
    const was = s.energy;
    s.energy = Math.min(100, s.energy + n * 1.35 ** up('traum'));
    if (was < 100 && s.energy >= 100) emit('ready', {});
  }
  function hurt(n, a, e) {
    s.combo = 0;
    if (s.blanket > 0) { s.blanket -= 1; emit('blanket', { a }); return; }
    s.hp = Math.max(0, s.hp - n);
    s.lost += n;
    emit('hurt', { a, n, e });
    if (s.hp <= 0) { s.state = 'lost'; emit('lost', {}); }
  }

  function kill(e, shot) {
    e.dead = true;
    s.combo += 1;
    s.comboT = 4;
    s.best = Math.max(s.best, s.combo);
    points(KINDS[e.k].pts * 2, e.x, e.y, 'Abpraller');
    charge(5);
    emit('kill', { e, shot });
  }

  s.dream = () => {
    if (s.energy < 100 || s.state !== 'play') return false;
    s.energy = 0;
    s.wave = { r: MOON };
    s.slow = 2.5;
    if (up('welle')) s.hp = Math.min(s.maxHp, s.hp + 1);
    emit('dream', {});
    return true;
  };

  /* ---- Step ---- */
  function foeStep(e, dt0) {
    e.t += dt0;
    let dt = dt0 * (s.slow > 0 && e.k !== 'l' ? 0.45 : 1);
    if (up('honig') && e.d < 4.4 && e.k !== 'l') dt *= 1 - 0.17 * up('honig');
    const before = e.d;
    if (e.push > 0) {
      e.d += e.push * dt;
      e.push -= 9 * dt;
      if (e.w) e.a += e.w * dt * 1.8;
    } else if (e.k === 'm') {
      if (e.d > 3.75 && !e.dive) e.d -= e.v * dt;
      else if (!e.dive) {
        e.a += (e.w ||= rand() < 0.5 ? 1.15 : -1.15) * dt;
        e.d = 3.75 + Math.sin(e.t * 4) * 0.14;
        e.circle = (e.circle || 0) + dt;
        // looks for a gap: dives when the shield is far away, but not sooner than it can be reached
        if (e.circle > 1.3 && (Math.abs(wrap(e.a - s.angle)) > 1.3 || e.circle > 4)) { e.dive = 0.45; emit('dive', { e }); }
      } else if (e.dive > 0.001) { e.dive -= dt; if (e.dive <= 0.001) e.dive = 0.001; } else e.d -= 2.7 * diff.v * dt;
    } else if (e.k === 'p' || e.k === 'k') {
      // crosses the sky on a wide bow
      const rx = tall ? 3.6 : 6;
      const goal = e.k === 'k' ? 3.4 : clamp(rx, 3.6, 4.4);
      e.d += (goal - e.d) * dt * 0.9;
      e.a += (e.arc * e.v / e.d) * dt * (e.k === 'k' ? 0.7 : 0.8);
      if (e.k === 'p') {
        e.drop -= dt;
        if (e.drop <= 0 && e.t < 7) { e.drop = 1.5 / diff.v; add('i', e.a, { d: e.d - 0.4 }); }
      }
      if (e.t > (e.k === 'k' ? 11 : 8)) { e.out = true; e.d += dt * 5 * (e.t - 7); if (e.d > 11) e.dead = true; }
    } else if (e.k === 'w') {
      e.hop = (e.hop || 0) + dt;
      const f = e.hop % 0.9;
      if (f > 0.45) e.d -= e.v * 2 * dt;
    } else {
      e.a += e.w * dt;
      e.d -= e.v * dt;
    }
    e.x = Math.cos(e.a) * e.d;
    e.y = Math.sin(e.a) * e.d;
    // meets the shield from outside
    const edge = RAIL + e.r * 0.75;
    if (e.push <= 0 && !e.out && e.k !== 'k' && before > edge - 0.12 && e.d <= edge) {
      const off = wrap(e.a - s.angle);
      const tol = (e.r * 0.55) / RAIL;
      if (Math.abs(off) <= s.half + tol) { block(e, clamp(off, -s.half, s.half), s.half, false); return; }
      if (s.brother) {
        const o2 = wrap(e.a - s.angle - Math.PI);
        if (Math.abs(o2) <= s.brother.half + tol && e.k !== 'l') { block(e, clamp(o2, -s.brother.half, s.brother.half), s.brother.half, true); return; }
      }
    }
    if (e.d < MOON + e.r * 0.6) {
      e.dead = true;
      if (e.k === 'l') { s.hp = Math.min(s.maxHp, s.hp + 1); points(50, e.x, e.y, 'Lämmchen'); emit('lamb', { e }); } else hurt(KINDS[e.k].dmg || 1, e.a, e);
    }
  }

  s.step = () => {
    const dt = DT;
    s.t += dt;
    if (s.state !== 'play') { s.stateT += dt; }
    // the guard runs towards the wanted angle
    const max = 13;
    const was = s.angle;
    if (s.keys) { s.want = null; s.kv = clamp((s.kv || 0) + s.keys * 60 * dt, -6.4, 6.4); s.angle += s.kv * dt; } else {
      s.kv = 0;
      if (s.want !== null) s.angle += clamp(wrap(s.want - s.angle) * 26, -max, max) * dt;
    }
    s.angle = wrap(s.angle);
    s.omega += (wrap(s.angle - was) / dt - s.omega) * 0.2;
    s.slow = Math.max(0, s.slow - dt);
    if (s.comboT > 0 && (s.comboT -= dt) <= 0) s.combo = 0;
    if (s.state === 'play') { script(dt); if (s.boss) { s.boss.dirOr ||= rand() < 0.5 ? 1 : -1; bossStep(dt); } }

    if (s.wave) {
      s.wave.r += dt * 9;
      for (const e of s.foes) if (e.k !== 'l' && !e.dead && e.d < s.wave.r && e.d > MOON) {
        if (e.hp > 2) { e.hp -= 2; e.push = 5; } else { points(KINDS[e.k].pts, e.x, e.y); e.dead = true; emit('kill', { e }); }
      }
      if (s.wave.r > 7) s.wave = null;
    }
    if (s.beam && s.state === 'play') {
      const b = s.beam;
      b.t += dt;
      if (s.boss) b.a = b.t < b.warn ? aimed(s.boss) : b.a + b.w * dt * 0;
      if (b.t >= b.warn) {
        b.on = true;
        if (!b.was) { b.was = true; emit('beam', {}); }
        if (s.boss) b.a = aimed(s.boss);
        b.held = Math.abs(wrap(b.a - s.angle)) < s.half;
        if (b.held) { charge(dt * 9); b.back = (b.back || 0) + dt; if (b.back > 0.6) { b.back = 0; shoot(Math.cos(b.a) * RAIL, Math.sin(b.a) * RAIL, b.a, { v: 9, r: 0.22, k: 'i', seed: 0, perfect: true }); } } else {
          b.hit += dt;
          if (b.hit > 0.45) { b.hit = -0.5; hurt(1, b.a); }
        }
        if (b.t > b.warn + b.len) s.beam = null;
      }
    }

    for (const e of [...s.foes]) if (!e.dead && s.state === 'play') foeStep(e, dt);

    // the star on its thread helps
    if (up('stern') && s.state === 'play') {
      s.starT -= dt;
      const prey = s.foes.filter((e) => !e.dead && e.k !== 'l' && e.d < 7.5).sort((a, b) => a.d - b.d)[0] || s.boss;
      if (s.starT <= 0 && prey) {
        s.starT = 5 / up('stern');
        const a = Math.atan2(prey.y, prey.x);
        const x = Math.cos(a + 0.5) * 1.8;
        const y = Math.sin(a + 0.5) * 1.8;
        shoot(x, y, Math.atan2(prey.y - y, prey.x - x), { v: 9, r: 0.24, k: '*', seed: 0 });
        emit('star', { x, y });
      }
    }

    for (const h of s.shots) {
      h.t += dt;
      if (up('sucher') || h.perfect) {
        const prey = [...s.foes.filter((e) => !e.dead && e.k !== 'l' && !h.hits.has(e.id)), ...(s.boss ? [s.boss] : [])].map((e) => [Math.hypot(e.x - h.x, e.y - h.y), e]).filter(([d, e]) => d < 4.5 && (e.x - h.x) * h.vx + (e.y - h.y) * h.vy > 0).sort((a, b) => a[0] - b[0])[0];
        if (prey) {
          const v = Math.hypot(h.vx, h.vy);
          const a = Math.atan2(h.vy, h.vx);
          const t = Math.atan2(prey[1].y - h.y, prey[1].x - h.x);
          const n = a + clamp(wrap(t - a), -1, 1) * dt * (up('sucher') ? 5 : 2);
          h.vx = Math.cos(n) * v;
          h.vy = Math.sin(n) * v;
        }
      }
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (Math.abs(h.x) > 11 || Math.abs(h.y) > 12 || h.t > 4) h.dead = true;
      if (s.state === 'lost') continue;
      for (const e of s.foes) {
        if (e.dead || e.k === 'l' || h.hits.has(e.id) || h.dead) continue;
        if (Math.hypot(e.x - h.x, e.y - h.y) > e.r + h.r + 0.08) continue;
        h.hits.add(e.id);
        e.hp -= h.dmg;
        if (e.hp <= 0) kill(e, h); else { e.push = 3; emit('clank', { x: h.x, y: h.y }); }
        if (h.pierce-- <= 0) h.dead = true;
      }
      const b = s.boss;
      if (b && !h.dead) {
        for (const g of b.segs || []) if (g.hp > 0 && !h.dead && Math.hypot(g.x - h.x, g.y - h.y) < g.r + h.r + 0.1) { g.hp -= h.dmg; g.hurt = 1; h.dead = true; points(25, g.x, g.y); emit(g.hp > 0 ? 'bossHit' : 'segment', { x: g.x, y: g.y, b }); }
        if (!h.dead && !h.hits.has(-1) && Math.hypot(b.x - h.x, b.y - h.y) < b.r + h.r) { h.hits.add(-1); if (hurtBoss(h)) h.dead = true; }
      }
    }
    s.foes = s.foes.filter((e) => !e.dead);
    s.shots = s.shots.filter((h) => !h.dead);
    if (s.state === 'play' && !queue.length && !s.boss && !s.foes.some((e) => e.k !== 'l' && !e.out)) {
      s.state = 'won';
      points(100 + s.hp * 20, 0, 1.8);
      emit('won', {});
    }
  };
  return s;
}

/** Plays like an attentive person: goes for the next arrival. speed in rad/s, delay in s. */
export function createBot(s, { speed = 7, miss = 0.1, lead = 1, react = 0.05 } = {}) {
  let want = s.angle;
  let t = 0;
  const err = new Map();
  return () => {
    t -= DT;
    if (t <= 0) {
      t = react;
      const list = s.foes.filter((e) => e.k !== 'l' && e.k !== 'k' && e.k !== 'p' && !e.out && (e.d > RAIL - 0.1)).map((e) => {
        const v = e.k === 'm' ? (e.dive ? 2.7 : 0.4) : e.v;
        const eta = Math.max(0, e.d - RAIL - e.r * 0.75 + (e.push > 0 ? 1.5 : 0)) / v;
        return [eta, e.a + (e.k === 'm' && !e.dive ? 0 : e.w * eta), e];
      }).sort((a, b) => a[0] - b[0]);
      if (s.beam && s.beam.t > s.beam.warn - 0.5 && !(list[0] && list[0][0] < 0.25)) want = s.beam.a;
      else if (list.length) {
        const [, a, e] = list[0];
        if (!err.has(e.id)) err.set(e.id, (Math.random() - 0.5) * 2 * miss * (e.r > 0 ? 1 : 1));
        want = a + err.get(e.id) * lead;
      }
      if (s.energy >= 100 && (list.filter((x) => x[0] < 1.2).length >= 3 || s.hp <= 2)) s.dream();
    }
    const d = wrap(want - s.angle);
    s.want = wrap(s.angle + clamp(d, -speed / 26, speed / 26));
  };
}
export { NIGHTS };
