// Prism Breaker together: one field for everybody, each person with an own paddle and own balls in an own colour.
// Rule: a ball belongs to one person. Only their paddle returns it, it flies through all others; what it breaks counts for them.
// The host runs createArena(); guests use the same flight formulas to show their own balls without delay.
import { clamp, rng } from './kit.js';
import { DT, brickAt, collide, levelBricks, levelRows } from './core.js';
import { LEVELS, endlessLevel } from './levels.js';

export const W = 800;
export const H = 760;
export const L = 16;
export const RIGHT = W - 16;
export const T = 16;
export const PY = 714;
export const BR = 8.5;
export const PH = 14;
export const SEATS = 4;
export const PAD = { base: 116, wide: 172, small: 76 };
const SUB = 4;
const MAGNUS = 48;
const MIN_VY = 0.22;
const BLAST = 104;
const HOLD = 0.14; // a remote player's own hit may arrive this much later than the ball
const MAX_BALLS = 3;
export const KINDS = ['laser', 'multi', 'wide', 'double', 'shrink', 'fast'];
export const HOSTILE = new Set(['shrink', 'fast']);
export const TIMES = { laser: 8, wide: 11, double: 10, shrink: 8, fast: 8 };

/** Speed of the balls of a stage. The field is higher than the one for a single player. */
export const pace = (stage) => Math.min(690, 455 * 1.06 ** (stage - 1));
/** What everything is worth in this stage. */
export const worth = (stage) => 1 + (stage - 1) * 0.5;

/** The maps of a match: the same list for everybody who knows the seed. */
export function planLevels(seed, total) {
  const rand = rng(seed);
  const used = new Set();
  return Array.from({ length: total }, (_, i) => {
    let pick;
    do pick = endlessLevel(1 + Math.round((i * 11) / Math.max(4, total - 1)), rand()).index; while (used.has(pick));
    used.add(pick);
    return pick;
  });
}

export function buildField(index) {
  const level = LEVELS[index];
  const { cols, list } = levelBricks(level);
  const pad = cols > 12 ? 5 : 7;
  const cw = (RIGHT - L - 28 + pad) / cols;
  const ch = Math.min(35, 320 / levelRows(level));
  for (const b of list) { b.w = cw - pad; b.h = ch - pad; b.vx = b.vy = 0; }
  const f = { level, index, cols, list, all: [...list], cw, ch, moving: list.filter((b) => b.move) };
  for (const b of list) [b.x, b.y] = spot(f, b, 0);
  return f;
}
function spot(f, b, t) {
  const [gx, gy] = brickAt(b, t, f.cols);
  return [L + 14 + gx * f.cw, T + 34 + gy * f.ch];
}
/** Puts the moving blocks where they are at level time t. dt gives them a speed for the bounce. */
export function placeBricks(f, t, dt = 0) {
  for (const b of f.moving) {
    const [x, y] = spot(f, b, t);
    if (dt) {
      const [px, py] = spot(f, b, t - dt);
      const jump = Math.abs(x - px) > f.cw;
      b.vx = jump ? 0 : (x - px) / dt;
      b.vy = jump ? 0 : (y - py) / dt;
    }
    b.x = x;
    b.y = y;
  }
}

/** Flight for dt seconds: spin, walls, blocks. hit(block, contact) is told about every block. Returns 1 for a wall. */
export function flyBall(b, dt, bricks, hit) {
  const sp = Math.hypot(b.vx, b.vy) || 1;
  b.r = BR;
  if (Math.abs(b.spin) > 0.02) {
    const vx = b.vx - (b.vy / sp) * b.spin * MAGNUS * dt;
    const vy = b.vy + (b.vx / sp) * b.spin * MAGNUS * dt;
    const n = sp / Math.hypot(vx, vy);
    b.vx = vx * n;
    b.vy = vy * n;
    b.spin *= Math.pow(0.84, dt);
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  let wall = 0;
  if (b.x < L + BR) { b.x = L + BR; b.vx = Math.abs(b.vx); b.spin *= 0.85; wall = 1; } else if (b.x > RIGHT - BR) { b.x = RIGHT - BR; b.vx = -Math.abs(b.vx); b.spin *= 0.85; wall = 1; }
  if (b.y < T + BR) { b.y = T + BR; b.vy = Math.abs(b.vy); wall = 1; }
  let best = null;
  let brick = null;
  for (const q of bricks) {
    if (b.x + BR < q.x || b.x - BR > q.x + q.w || b.y + BR < q.y || b.y - BR > q.y + q.h || q.hp <= 0) continue;
    const c = collide(b, q.x, q.y, q.w, q.h);
    if (c && (!best || c.pen > best.pen)) { best = c; brick = q; }
  }
  if (best) {
    b.x += best.nx * (best.pen + 0.08);
    b.y += best.ny * (best.pen + 0.08);
    const vn = (b.vx - brick.vx) * best.nx + (b.vy - brick.vy) * best.ny;
    if (vn < 0) {
      b.vx -= 2 * vn * best.nx;
      b.vy -= 2 * vn * best.ny;
      const n = sp / (Math.hypot(b.vx, b.vy) || 1);
      b.vx *= n;
      b.vy *= n;
      hit(brick, best);
    }
  }
  if (Math.abs(b.vy) < sp * MIN_VY) {
    b.vy = (b.vy >= 0 ? 1 : -1) * sp * MIN_VY;
    b.vx = (b.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, sp * sp - b.vy * b.vy));
    b.spin *= 0.6;
  }
  return wall;
}

export const atPaddle = (b) => b.vy > 0 && b.y + BR >= PY && b.y < PY + PH;
export const onPaddle = (b, x, w, slack = 0) => Math.abs(b.x - x) <= w / 2 + BR * 0.8 + slack;

/** The return of the original game: angle by the point of contact, spin by the swing. */
export function bounce(b, x, w, vel, floor) {
  const hit = clamp((b.x - x) / (w / 2), -1, 1);
  const sp = Math.min(floor * 1.35, Math.max(floor, Math.hypot(b.vx, b.vy) * 1.012));
  const ang = clamp(hit * (Math.PI * 0.35) - Math.PI * 0.5 + clamp(vel * 0.00045, -0.24, 0.24), -Math.PI + 0.34, -0.34);
  b.vx = Math.cos(ang) * sp;
  b.vy = Math.sin(ang) * sp;
  b.y = PY - BR - 0.05;
  b.spin = clamp(b.spin * 0.3 + vel * 0.0075 + hit * 0.95, -4.5, 4.5);
  b.n += 1;
  b.stuck = false;
}
/** The serve. The side alternates, so a guest can show it before the host answers. */
export function launch(b, x, vel, sp) {
  const ang = -Math.PI / 2 + (b.n % 2 ? -0.36 : 0.36);
  const vx = clamp(Math.cos(ang) * sp + vel * 0.25, -sp * 0.8, sp * 0.8);
  Object.assign(b, { x, y: PY - BR - 1, vx, vy: -Math.sqrt(sp * sp - vx * vx), spin: clamp(vel * 0.006, -3.5, 3.5), stuck: false, n: b.n + 1 });
}

/** Paddle control shared by everybody. */
export function steer(p, dt, rate = 36) {
  if (p.neg !== p.pos) {
    p.target = null;
    p.x += (p.pos ? 640 : -640) * dt;
  } else if (p.target !== null) p.x += (p.target - p.x) * Math.min(1, dt * rate);
  p.x = clamp(p.x, L + p.w / 2 + 2, RIGHT - p.w / 2 - 2);
}

export const makePlayer = (i) => ({ x: L + ((RIGHT - L) * (i + 0.5)) / SEATS, px: 0, vel: 0, w: PAD.base, target: null, neg: false, pos: false, on: false, remote: false, score: 0, combo: 0, broke: 0, wait: 0, idle: 0, fx: { laser: 0, wide: 0, double: 0, shrink: 0, fast: 0 }, cool: 0, claims: [], serves: 0 });

/** on(kind, data): level, clear, launch, pad, wall, brick, boom, take, lose, over */
export function createArena(on) {
  const s = { t: 0, phase: 'idle', stage: 0, total: 5, maps: [], field: null, since: 0, pause: 0, players: Array.from({ length: SEATS }, (_, i) => makePlayer(i)), balls: [], drops: [], bolts: [], waves: [] };
  let ids = 0;
  let seed = 1;
  let stall = 0;

  const alive = () => s.field.list;
  const mark = (b) => { b.mark = [s.t, b.x, b.y, b.vx, b.vy, b.spin, b.n]; };
  const floor = (p) => pace(s.stage) * (p.fx.fast > 0 ? 1.28 : 1);

  function start(total, matchSeed) {
    seed = matchSeed;
    Object.assign(s, { phase: 'play', stage: 0, total, maps: planLevels(seed, total), drops: [], bolts: [], balls: [] });
    s.players.forEach((p) => Object.assign(p, { score: 0, broke: 0, serves: 0 }));
    next();
  }
  function next() {
    s.stage += 1;
    s.field = buildField(s.maps[s.stage - 1]);
    s.since = s.t;
    s.drops = [];
    s.bolts = [];
    s.balls = [];
    s.phase = 'play';
    stall = 0;
    s.players.forEach((p) => { p.wait = 0.9; p.combo = 0; p.idle = 0; p.claims = []; for (const k in p.fx) p.fx[k] = 0; });
    on('level', { stage: s.stage });
  }

  function gain(p, n) { p.score = Math.max(0, p.score + Math.round(n * worth(s.stage) * (n > 0 && p.fx.double > 0 ? 2 : 1))); }

  function drop(b, x, y) {
    const r = rng(seed + s.stage * 7919 + b.id * 104729);
    if (r() > 0.26) return;
    const k = r();
    s.drops.push({ id: ++ids, x, y, from: y, at: s.t, kind: k < 0.2 ? 'laser' : k < 0.42 ? 'multi' : k < 0.6 ? 'wide' : k < 0.74 ? 'double' : k < 0.88 ? 'shrink' : 'fast' });
  }
  function remove(b) { const list = alive(); const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); b.hp = 0; if (b.move) s.field.moving = s.field.moving.filter((q) => q !== b); }

  function detonate(by, x0, y0) {
    const p = s.players[by];
    const queue = [[x0, y0]];
    while (queue.length) {
      const [cx, cy] = queue.shift();
      on('boom', { by, x: cx, y: cy });
      for (const b of [...alive()]) {
        const x = b.x + b.w / 2;
        const y = b.y + b.h / 2;
        if (b.type === 'steel' || Math.hypot(x - cx, y - cy) >= BLAST) continue;
        remove(b);
        p.broke += 1;
        gain(p, 35);
        on('brick', { by, id: b.id, x, y, gone: 1 });
        if (b.type === 'tnt') queue.push([x, y]);
        else drop(b, x, y);
      }
    }
  }
  function damage(b, by, x, y) {
    const p = s.players[by];
    if (b.type === 'steel') { on('brick', { by, id: b.id, x, y, gone: 0 }); return; }
    stall = 0;
    b.hp -= 1;
    p.combo += 1;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (b.hp > 0) { on('brick', { by, id: b.id, x, y, gone: 0 }); return; }
    remove(b);
    p.broke += 1;
    gain(p, 20 + Math.min(12, p.combo) * 5);
    on('brick', { by, id: b.id, x: cx, y: cy, gone: 1 });
    if (b.type === 'tnt') detonate(by, cx, cy);
    else drop(b, cx, cy);
    if (!alive().some((q) => q.type !== 'steel')) gain(p, 150);
  }

  function take(by, kind) {
    const p = s.players[by];
    gain(p, 40);
    if (kind === 'multi') {
      const src = s.balls.find((b) => b.by === by && !b.stuck);
      if (src) {
        const sp = Math.hypot(src.vx, src.vy);
        const a = Math.atan2(src.vy, src.vx);
        for (const da of [-0.36, 0.36]) {
          if (s.balls.filter((b) => b.by === by).length >= MAX_BALLS) break;
          const b = { id: ++ids, by, x: src.x, y: src.y, px: src.x, py: src.y, vx: Math.cos(a + da) * sp, vy: -Math.abs(Math.sin(a + da) * sp), spin: -src.spin * 0.6, n: 0, stuck: false, held: 0, trail: [] };
          mark(b);
          s.balls.push(b);
        }
      } else gain(p, 60);
    } else if (HOSTILE.has(kind)) {
      s.players.forEach((q, i) => {
        if (i === by || !q.on) return;
        q.fx[kind] = TIMES[kind];
        if (kind === 'fast') for (const b of s.balls) if (b.by === i && !b.stuck) { b.vx *= 1.2; b.vy *= 1.2; mark(b); }
      });
    } else p.fx[kind] = TIMES[kind];
    on('take', { by, kind });
  }

  /** Click, tap or Space of a seat. x, vel: where a guest did it. */
  function act(i, x, vel) {
    const p = s.players[i];
    if (s.phase !== 'play' || !p.on) return;
    const b = s.balls.find((q) => q.by === i && q.stuck);
    if (!b) return;
    if (x !== undefined) p.x = clamp(x, L + p.w / 2, RIGHT - p.w / 2);
    launch(b, p.x, clamp(vel ?? p.vel, -2600, 2600), floor(p));
    p.idle = 0;
    mark(b);
    on('launch', { by: i, id: b.id });
  }

  /** Returns true while the ball waits for the word of a remote player. */
  function paddle(b) {
    const p = s.players[b.by];
    if (!atPaddle(b) || b.missed) return false;
    let x = p.x;
    let vel = clamp(p.vel, -900, 900);
    if (p.remote) {
      const at = p.claims.findIndex((c) => c.id === b.id && c.n === b.n);
      const c = at >= 0 ? p.claims.splice(at, 1)[0] : null;
      if (c?.miss) { b.missed = true; return false; } // they saw it fall
      if (c && onPaddle(b, c.x, p.w, 26)) { p.x = x = clamp(c.x, L + p.w / 2, RIGHT - p.w / 2); vel = clamp(c.vel, -2600, 2600); } else {
        b.held += DT / SUB;
        if (b.held < HOLD) return true;
      }
    }
    b.held = 0;
    if (onPaddle(b, x, p.w)) {
      bounce(b, x, p.w, vel, floor(p));
      p.combo = 0;
      mark(b);
      on('pad', { by: b.by, x: b.x });
    } else b.missed = true;
    return false;
  }

  function step() {
    s.t += DT;
    for (const p of s.players) p.px = p.x;
    if (s.phase === 'break') {
      s.pause -= DT;
      for (const p of s.players) if (p.on) steer(p, DT, p.remote ? 20 : 36);
      if (s.pause <= 0) next();
      return;
    }
    if (s.phase !== 'play') return;
    placeBricks(s.field, s.t - s.since, DT);

    s.players.forEach((p, i) => {
      for (const k in p.fx) p.fx[k] = Math.max(0, p.fx[k] - DT);
      const want = p.fx.wide > 0 ? PAD.wide : p.fx.shrink > 0 ? PAD.small : PAD.base;
      p.w += (want - p.w) * Math.min(1, DT * 14);
      if (!p.on) { s.balls = s.balls.filter((b) => b.by !== i); p.wait = 0.6; return; }
      steer(p, DT, p.remote ? 20 : 36);
      p.vel = p.vel * 0.55 + ((p.x - p.px) / DT) * 0.45;
      const mine = s.balls.filter((b) => b.by === i);
      if (!mine.length) {
        p.wait -= DT;
        if (p.wait <= 0) { p.serves += 1; s.balls.push({ id: ++ids, by: i, x: p.x, y: PY - BR - 1, px: p.x, py: PY - BR - 1, vx: 0, vy: 0, spin: 0, n: p.serves % 2, stuck: true, held: 0, trail: [], mark: [s.t, p.x, PY - BR - 1, 0, 0, 0, p.serves % 2] }); p.idle = 0; }
      } else if (mine[0].stuck && (p.idle += DT) > 4) act(i); // nobody holds up the others
      if (p.fx.laser > 0 && mine.some((b) => !b.stuck) && (p.cool -= DT) <= 0) {
        p.cool = 0.3;
        for (const d of [-1, 1]) s.bolts.push({ by: i, x: p.x + d * p.w * 0.37, y: PY - 6 });
        on('bolt', { by: i });
      }
    });

    s.drops = s.drops.filter((d) => {
      d.y = d.from + (s.t - d.at) * 175;
      if (d.y > H + 20) return false;
      if (d.y + 10 < PY || d.y - 10 > PY + PH + 6) return true;
      // the paddle closest to the capsule gets it
      let best = -1;
      s.players.forEach((p, i) => { if (p.on && Math.abs(d.x - p.x) <= p.w / 2 + 15 && (best < 0 || Math.abs(d.x - p.x) < Math.abs(d.x - s.players[best].x))) best = i; });
      if (best < 0) return true;
      take(best, d.kind);
      return false;
    });
    s.bolts = s.bolts.filter((q) => {
      const was = q.y;
      q.y -= 720 * DT;
      let hit = null;
      for (const b of alive()) if (q.x >= b.x - 2 && q.x <= b.x + b.w + 2 && q.y <= b.y + b.h && was >= b.y && (!hit || b.y > hit.y)) hit = b;
      if (hit) damage(hit, q.by, q.x, hit.y + hit.h);
      return !hit && q.y > T;
    });

    if (s.balls.some((b) => !b.stuck)) stall += DT;
    if (stall > 8) {
      // a loop between steel blocks: bend every flight path a little
      stall = 0;
      for (const b of s.balls) if (!b.stuck) { const a = Math.atan2(b.vy, b.vx) + (Math.random() < 0.5 ? -0.35 : 0.35); const sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.spin = 0; mark(b); }
    }
    for (const b of [...s.balls]) {
      const p = s.players[b.by];
      b.px = b.x;
      b.py = b.y;
      if (b.stuck) { b.x = p.x; b.y = PY - BR - 1; continue; }
      b.trail.push([b.x, b.y]);
      if (b.trail.length > 12) b.trail.shift();
      for (let i = 0; i < SUB; i++) {
        if (paddle(b)) continue;
        const list = alive();
        const wall = flyBall(b, DT / SUB, list, (q, c) => { damage(q, b.by, c.cx, c.cy); b.touch = true; });
        if (wall) on('wall', { by: b.by });
        if (b.touch) { b.touch = false; mark(b); }
      }
      if (b.y - BR > H + 8) {
        s.balls.splice(s.balls.indexOf(b), 1);
        if (!s.balls.some((q) => q.by === b.by)) {
          gain(p, -60);
          p.wait = 1.4;
          p.combo = 0;
          for (const k of ['laser', 'wide', 'double']) p.fx[k] = 0;
          on('lose', { by: b.by });
        }
      }
    }

    const left = alive().filter((b) => b.type !== 'steel');
    // the last few blocks of a map must not take forever
    if (left.length && s.t - s.since > (left.length <= 3 ? 75 : 170)) for (const b of left) { remove(b); on('brick', { by: -1, id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2, gone: 1 }); }
    if (left.length && alive().some((b) => b.type !== 'steel')) return;
    s.balls = [];
    s.drops = [];
    s.bolts = [];
    if (s.stage >= s.total) { s.phase = 'over'; on('over', {}); } else { s.phase = 'break'; s.pause = 1.9; on('clear', { stage: s.stage }); }
  }

  /** After a reload of the host: the match goes on at the start of the same map. */
  function resume(d) {
    start(d.total, d.seed);
    s.stage = d.stage - 1;
    d.score.forEach((n, i) => { s.players[i].score = n; s.players[i].broke = d.broke[i]; });
    next();
  }

  return { s, start, step, act, resume, get seed() { return seed; } };
}

/** Best first: seat numbers of everybody who played. */
export const ranking = (players, seats) => seats.map((id, i) => (id ? i : -1)).filter((i) => i >= 0).sort((a, b) => players[b].score - players[a].score || a - b);
