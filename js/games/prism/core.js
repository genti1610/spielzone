// Prism Breaker rules: 480 Hz circle against rounded blocks, paddle spin, chain reactions, twin lasers.
// No drawing and no DOM, so the levels can be played through by a test as well.
import { clamp, rng } from './kit.js';

export const DT = 1 / 120;
const SUBSTEPS = 4;
const MAGNUS_K = 48; // slightly curved flight after a cut ball
const MIN_VY = 0.22; // share of the speed that always stays vertical (no endless side-to-side loops)
export const PADDLE_H = 14;
export const ROW_COLORS = ['#f43f5e', '#fb923c', '#fbbf24', '#5eead4', '#38bdf8', '#a78bfa'];
const BLAST = 96;

/** How far a level reaches, in rows, moving parts included. */
export function levelRows(level) {
  let rows = level.grid.length;
  for (const g of level.rings || []) rows = Math.max(rows, g.y + g.ry + 0.5);
  for (const m of level.move || []) if (m.k === 'lift') rows = Math.max(rows, (m.to ?? level.grid.length) + m.a);
  return rows;
}

const inside = (m, r, c) => (!m.rows || m.rows.includes(r)) && (!m.cols || m.cols.includes(c));

/** The blocks of a level in grid units, each with its own way of moving. */
export function levelBricks(level, extraHp = 0) {
  const cols = level.cols || 10;
  const list = [];
  const add = (ch, gx, gy, r, c, move) => {
    if (ch === '.' || ch === ' ' || ch === undefined) return;
    const type = ch === 'S' ? 'steel' : ch === 'X' ? 'tnt' : 'normal';
    const hp = type === 'steel' ? 999 : type === 'tnt' ? 1 : Number(ch) + extraHp;
    const mid = (cols - 1) / 2;
    const tone = { row: r, col: c, ring: Math.round(Math.hypot(c - mid, (r - level.grid.length / 2) * 1.1)), diag: r + c, hp: 5 - hp, side: c < cols / 2 ? 3 : 0 }[level.tint || 'row'];
    list.push({
      id: list.length, gx, gy, type, hp, maxHp: hp, move, flash: 0, seed: r * 13 + c * 7,
      color: type === 'steel' ? '#475569' : type === 'tnt' ? '#f97316' : ROW_COLORS[((tone % 6) + 6) % 6],
    });
  };
  level.grid.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const shift = level.bond && r % 2 ? 0.5 : 0;
      add(ch, c + shift, r, r, c, (level.move || []).find((m) => inside(m, r, c)) && { ...level.move.find((m) => inside(m, r, c)), c, r });
    });
  });
  (level.rings || []).forEach((g, n) => {
    for (let i = 0; i < g.n; i++) add(g.t[i % g.t.length], g.x, g.y, n + (g.tone ?? 0), i, { k: 'orbit', ...g, a: (i / g.n) * Math.PI * 2 + (g.p || 0) });
  });
  return { cols, list };
}

/** Grid position of a block at time t. */
export function brickAt(b, t, cols) {
  const m = b.move;
  if (!m) return [b.gx, b.gy];
  if (m.k === 'sway') return [b.gx + m.a * Math.sin(t * m.s + (m.p || 0) + (m.pr || 0) * m.r), b.gy];
  if (m.k === 'lift') return [b.gx, b.gy + m.a * (0.5 - 0.5 * Math.cos(t * m.s + (m.p || 0) + (m.pc || 0) * m.c))];
  if (m.k === 'belt') { const len = cols + 2; return [((((b.gx + m.s * t + 1.5) % len) + len) % len) - 1.5, b.gy]; }
  if (m.k === 'orbit') { const a = m.a + m.s * t; return [m.x - 0.5 + m.rx * Math.cos(a), m.y - 0.5 + m.ry * Math.sin(a)]; }
  return [b.gx, b.gy];
}

/** Closest-point test of a ball against a block with rounded corners. */
export function collide(b, rx, ry, rw, rh, cornerR = 3.5) {
  const cr = Math.min(cornerR, rw * 0.45, rh * 0.45);
  const dx = b.x - clamp(b.x, rx + cr, rx + rw - cr);
  const dy = b.y - clamp(b.y, ry + cr, ry + rh - cr);
  const d2 = dx * dx + dy * dy;
  const sum = b.r + cr;
  if (d2 >= sum * sum) return null;
  const dist = Math.sqrt(d2);
  let nx;
  let ny;
  let pen = sum - dist;
  if (dist > 1e-5) {
    nx = dx / dist;
    ny = dy / dist;
  } else {
    // centre inside the block: leave through the nearest side
    const sides = [[b.x - rx, -1, 0], [rx + rw - b.x, 1, 0], [b.y - ry, 0, -1], [ry + rh - b.y, 0, 1]].map(([d, x, y]) => [Math.abs(d), x, y]);
    const [d, x, y] = sides.sort((p, q) => p[0] - q[0])[0];
    nx = x;
    ny = y;
    pen = b.r + d;
  }
  return { nx, ny, pen, cx: clamp(b.x, rx, rx + rw), cy: clamp(b.y, ry, ry + rh) };
}

/**
 * fx: { sound(name, arg), burst(x, y, color, n), score(), boom(x, y), cleared(), lost(), over() }
 * plan(stage): { level, extraHp, speed (0 = easiest) }
 */
export function createCore({ fx, plan, seed = 1 }) {
  const s = {
    W: 740, H: 480, L: 16, R: 724, T: 40, PY: 444, BR: 7.5, portrait: false, base: 118, wide: 174,
    paddle: { x: 370, px: 370, w: 118, vx: 0, target: null }, keys: { left: false, right: false },
    balls: [], bricks: [], drops: [], lasers: [], waves: [],
    wideT: 0, laserT: 0, laserCool: 0, score: 0, combo: 0, stage: 1, lives: 3, lost: 0, launched: false, over: false, shake: 0, t: 0,
  };
  const paddle = s.paddle;
  let geom = null;
  let current = null;
  let stall = 0;
  const rand = rng(seed ^ 0x5bd1e995);

  function setup(portrait, H) {
    const old = { ...s };
    s.portrait = portrait;
    s.W = portrait ? 420 : 740;
    s.H = portrait ? H : 480;
    s.L = portrait ? 8 : 16;
    s.R = s.W - s.L;
    s.T = portrait ? 44 : 40;
    s.PY = s.H - (portrait ? 92 : 36);
    s.BR = portrait ? 8 : 7.5;
    s.base = portrait ? 92 : 118;
    s.wide = portrait ? 140 : 174;
    // a turned phone keeps the running level: everything moves to the same place of the new field
    const fx1 = (x) => s.L + ((x - old.L) / (old.R - old.L)) * (s.R - s.L);
    const fy1 = (y) => s.T + ((y - old.T) / (old.PY - old.T)) * (s.PY - s.T);
    paddle.x = paddle.px = fx1(paddle.x);
    paddle.target = null;
    paddle.w = s.wideT > 0 ? s.wide : s.base;
    for (const b of s.balls) {
      const sp = Math.hypot(b.vx, b.vy) * (speed() / speed(old.portrait));
      b.x = b.px = fx1(b.x);
      b.y = b.py = fy1(b.y);
      const vx = b.vx * ((s.R - s.L) / (old.R - old.L));
      const vy = b.vy * ((s.PY - s.T) / (old.PY - old.T));
      const n = sp / (Math.hypot(vx, vy) || 1);
      b.vx = vx * n;
      b.vy = vy * n;
      b.r = s.BR;
      b.trail = [];
    }
    for (const p of [...s.drops, ...s.lasers]) { p.x = fx1(p.x); p.y = p.py = fy1(p.y); }
    s.waves = [];
    if (current) { measure(); place(true); }
  }

  function measure() {
    const cols = current.cols;
    const rows = levelRows(current.level);
    const dense = cols > 12;
    const pad = s.portrait ? (dense ? 3 : 4) : dense ? 5 : 7;
    const inset = s.portrait ? 8 : 14;
    const cw = (s.R - s.L - inset * 2 + pad) / cols;
    const ch = Math.min(30, (s.portrait ? Math.min(340, (s.PY - s.T) * 0.55) : 272) / rows);
    geom = { x: s.L + inset, y: s.T + (s.portrait ? 54 : 20), cw, ch, w: cw - pad, h: ch - pad };
  }

  function place(fresh) {
    for (const b of s.bricks) {
      const [gx, gy] = brickAt(b, s.t, current.cols);
      const x = geom.x + gx * geom.cw;
      const y = geom.y + gy * geom.ch;
      // a belt block that wraps round jumps outside the walls and must not drag anything along
      const jump = fresh || Math.abs(x - b.x) > geom.cw;
      b.px = jump ? x : b.x;
      b.py = jump ? y : b.y;
      b.x = x;
      b.y = y;
      b.w = geom.w;
      b.h = geom.h;
      b.vx = (x - b.px) / DT;
      b.vy = (y - b.py) / DT;
    }
  }

  function build() {
    const p = plan(s.stage);
    current = { ...levelBricks(p.level, p.extraHp || 0), level: p.level, pace: p.pace };
    s.bricks = current.list;
    s.level = p.level;
    s.drops = [];
    s.lasers = [];
    s.waves = [];
    s.lost = 0;
    s.t = 0;
    measure();
    place(true);
    resetBall();
  }

  const speed = (portrait = s.portrait) => Math.min(620, (portrait ? 385 : 355) * (current ? current.pace : 1));

  function resetBall() {
    s.launched = false;
    s.combo = 0;
    stall = 0;
    s.drops = [];
    s.lasers = [];
    const sp = speed();
    const ang = -Math.PI * 0.5 + (rand() < 0.5 ? 0.36 : -0.36);
    s.balls = [{ x: paddle.x, y: s.PY - s.BR - 1, px: paddle.x, py: s.PY - s.BR - 1, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, spin: 0, r: s.BR, trail: [] }];
  }

  function points(n) {
    s.score += n;
    fx.score();
  }

  // Every block has its own fixed surprise, so in a race everybody finds the same capsules
  function drop(b, x, y) {
    const r = rng(seed + s.stage * 7919 + b.id * 104729);
    if (r() > 0.25) return;
    const k = r();
    s.drops.push({ x, y, py: y, vy: 155, kind: k < 0.3 ? 'laser' : k < 0.58 ? 'multi' : k < 0.84 ? 'wide' : 'life' });
  }

  function detonate(x0, y0) {
    const queue = [[x0, y0]];
    while (queue.length) {
      const [cx, cy] = queue.shift();
      s.shake = Math.min(14, Math.max(s.shake, 10));
      s.waves.push({ x: cx, y: cy, r: 10, life: 0.28 });
      fx.boom(cx, cy);
      for (let i = s.bricks.length - 1; i >= 0; i--) {
        const b = s.bricks[i];
        const bx = b.x + b.w * 0.5;
        const by = b.y + b.h * 0.5;
        if (Math.hypot(bx - cx, by - cy) >= BLAST) continue;
        if (b.type === 'steel') { b.flash = 1; continue; }
        s.bricks.splice(i, 1);
        points(35 * s.stage);
        fx.burst(bx, by, b.color, 9);
        if (b.type === 'tnt') queue.push([bx, by]);
        else drop(b, bx, by);
      }
    }
  }

  function damage(b, x, y) {
    b.flash = 1;
    if (b.type === 'steel') {
      fx.burst(x, y, '#cbd5e1', 5);
      fx.sound('click');
      return;
    }
    stall = 0;
    b.hp -= 1;
    s.combo += 1;
    s.shake = Math.max(s.shake, 2.8);
    if (b.hp > 0) {
      fx.burst(x, y, b.color, 6);
      fx.sound('hit');
      return;
    }
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    s.bricks.splice(s.bricks.indexOf(b), 1);
    points((20 + Math.min(12, s.combo) * 5) * s.stage);
    if (b.type === 'tnt') return detonate(cx, cy);
    fx.burst(cx, cy, b.color, 12);
    drop(b, cx, cy);
    fx.sound('score');
  }

  function fire() {
    if (s.laserT <= 0 || s.laserCool > 0 || !s.launched) return;
    s.laserCool = 0.27;
    for (const side of [-1, 1]) s.lasers.push({ x: paddle.x + side * paddle.w * 0.37, y: s.PY - 6, py: s.PY - 6, vy: -690 });
    fx.sound('hitmarker');
  }

  /** Click, tap or Space. */
  function action() {
    if (s.over) return;
    if (s.launched) return fire();
    s.launched = true;
    const b = s.balls[0];
    // a moving paddle gives the serve some side; the speed stays the one of the level
    b.vx = clamp(b.vx + paddle.vx * 0.25, -420, 420);
    const n = speed() / Math.hypot(b.vx, b.vy);
    b.vx *= n;
    b.vy *= n;
    b.spin = clamp(paddle.vx * 0.006, -3.5, 3.5);
    fx.sound('click');
  }

  function take(kind) {
    fx.sound('powerup');
    points(40);
    if (kind === 'wide') s.wideT = 11;
    else if (kind === 'laser') { s.laserT = 9.5; s.laserCool = 0.05; }
    else if (kind === 'life') s.lives = Math.min(5, s.lives + 1);
    else {
      const src = s.balls[0];
      const sp = Math.hypot(src.vx, src.vy);
      const a = Math.atan2(src.vy, src.vx);
      for (const da of [-0.36, 0.36]) {
        if (s.balls.length >= 6) break;
        const vx = Math.cos(a + da) * sp;
        const vy = -Math.abs(Math.sin(a + da) * sp) - 60;
        const n = sp / Math.hypot(vx, vy);
        s.balls.push({ x: src.x, y: src.y, px: src.x, py: src.y, vx: vx * n, vy: vy * n, spin: -src.spin * 0.6, r: s.BR, trail: [] });
      }
    }
  }

  function movePaddle(dt) {
    const lo = s.L + paddle.w * 0.5 + 2;
    const hi = s.R - paddle.w * 0.5 - 2;
    if (s.keys.left || s.keys.right) {
      paddle.target = null;
      if (s.keys.left) paddle.x -= dt * 590;
      if (s.keys.right) paddle.x += dt * 590;
    } else if (paddle.target !== null) paddle.x += (clamp(paddle.target, lo, hi) - paddle.x) * Math.min(1, dt * 36);
    paddle.x = clamp(paddle.x, lo, hi);
    paddle.vx = paddle.vx * 0.55 + ((paddle.x - paddle.px) / dt) * 0.45;
  }

  function moveBall(b, dt) {
    const sp = Math.hypot(b.vx, b.vy);
    if (Math.abs(b.spin) > 0.02) {
      const vx = b.vx - (b.vy / sp) * b.spin * MAGNUS_K * dt;
      const vy = b.vy + (b.vx / sp) * b.spin * MAGNUS_K * dt;
      const n = sp / Math.hypot(vx, vy);
      b.vx = vx * n;
      b.vy = vy * n;
      b.spin *= Math.pow(0.84, dt);
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x - b.r < s.L) { b.x = s.L + b.r; b.vx = Math.abs(b.vx); b.spin *= 0.85; fx.sound('click'); }
    else if (b.x + b.r > s.R) { b.x = s.R - b.r; b.vx = -Math.abs(b.vx); b.spin *= 0.85; fx.sound('click'); }
    if (b.y - b.r < s.T) { b.y = s.T + b.r; b.vy = Math.abs(b.vy); fx.sound('click'); }

    const pad = b.vy > 0 && collide(b, paddle.x - paddle.w * 0.5, s.PY, paddle.w, PADDLE_H, 6);
    if (pad) {
      b.x += pad.nx * (pad.pen + 0.1);
      b.y = Math.min(b.y + pad.ny * (pad.pen + 0.1), s.PY - b.r - 0.05);
      const hit = clamp((b.x - paddle.x) / (paddle.w * 0.5), -1, 1);
      const next = Math.min(735, Math.max(speed(), sp * 1.012));
      const ang = clamp(hit * (Math.PI * 0.35) - Math.PI * 0.5 + clamp(paddle.vx * 0.00045, -0.24, 0.24), -Math.PI + 0.34, -0.34);
      b.vx = Math.cos(ang) * next;
      b.vy = Math.sin(ang) * next;
      b.spin = clamp(b.spin * 0.3 + paddle.vx * 0.0075 + hit * 0.95, -4.5, 4.5);
      s.combo = 0;
      stall = 0;
      fx.sound('click');
    }

    // the deepest contact counts, so the seam between two blocks acts like one flat face
    let best = null;
    let brick = null;
    for (const q of s.bricks) {
      if (b.x + b.r < q.x || b.x - b.r > q.x + q.w || b.y + b.r < q.y || b.y - b.r > q.y + q.h) continue;
      const c = collide(b, q.x, q.y, q.w, q.h);
      if (c && (!best || c.pen > best.pen)) { best = c; brick = q; }
    }
    if (best) {
      b.x += best.nx * (best.pen + 0.08);
      b.y += best.ny * (best.pen + 0.08);
      const vn = (b.vx - brick.vx) * best.nx + (b.vy - brick.vy) * best.ny;
      if (vn < 0) {
        const speedBefore = Math.hypot(b.vx, b.vy);
        b.vx -= 2 * vn * best.nx;
        b.vy -= 2 * vn * best.ny;
        const n = speedBefore / (Math.hypot(b.vx, b.vy) || 1); // a moving block turns the ball, it does not speed it up
        b.vx *= n;
        b.vy *= n;
      }
      if (vn < 0 || !brick.move) damage(brick, best.cx, best.cy);
    }

    const now = Math.hypot(b.vx, b.vy);
    if (Math.abs(b.vy) < now * MIN_VY) {
      b.vy = (b.vy >= 0 ? 1 : -1) * now * MIN_VY;
      b.vx = (b.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, now * now - b.vy * b.vy));
      b.spin *= 0.6;
    }
  }

  function step() {
    const dt = DT;
    paddle.px = paddle.x;
    for (const l of [s.balls, s.drops, s.lasers]) for (const p of l) { p.px = p.x; p.py = p.y; }
    s.shake = Math.max(0, s.shake - dt * 28);
    for (const b of s.bricks) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 6);
    for (const w of s.waves) { w.life -= dt; w.r = 10 + (BLAST - 10) * (1 - Math.max(0, w.life / 0.28)); }
    s.waves = s.waves.filter((w) => w.life > 0);
    s.t += dt;
    place(false);
    if (s.over) return;

    if (s.launched) {
      s.wideT = Math.max(0, s.wideT - dt);
      if (s.laserT > 0) {
        s.laserT = Math.max(0, s.laserT - dt);
        s.laserCool = Math.max(0, s.laserCool - dt);
        fire();
      }
    }
    paddle.w += ((s.wideT > 0 ? s.wide : s.base) - paddle.w) * Math.min(1, dt * 14);
    movePaddle(dt);

    if (!s.launched) {
      const b = s.balls[0];
      b.x = b.px = paddle.x;
      b.y = b.py = s.PY - b.r - 1;
      return;
    }

    // Nothing breakable was touched for a while (a loop between steel blocks): bend the flight path
    stall += dt;
    if (stall > 7) {
      stall = 0;
      for (const b of s.balls) {
        const turn = (rand() < 0.5 ? -1 : 1) * (0.25 + rand() * 0.25);
        const [c, n] = [Math.cos(turn), Math.sin(turn)];
        [b.vx, b.vy] = [b.vx * c - b.vy * n, b.vx * n + b.vy * c];
        b.spin = 0;
      }
    }

    s.drops = s.drops.filter((p) => {
      p.y += p.vy * dt;
      if (p.y + 10 >= s.PY && p.y - 10 <= s.PY + PADDLE_H + 6 && Math.abs(p.x - paddle.x) <= paddle.w * 0.5 + 15) {
        take(p.kind);
        return false;
      }
      return p.y <= s.H + 24;
    });

    s.lasers = s.lasers.filter((l) => {
      l.y += l.vy * dt;
      // the lowest block in the way takes the bolt
      let hit = null;
      for (const q of s.bricks) if (l.x >= q.x - 2 && l.x <= q.x + q.w + 2 && l.y <= q.y + q.h && l.py >= q.y && (!hit || q.y > hit.y)) hit = q;
      if (hit) damage(hit, l.x, hit.y + hit.h);
      return !hit && l.y >= s.T;
    });

    for (const b of s.balls) {
      b.trail.push({ x: b.x, y: b.y, spin: b.spin });
      if (b.trail.length > 12) b.trail.shift();
      for (let i = 0; i < SUBSTEPS; i++) moveBall(b, dt / SUBSTEPS);
    }
    s.balls = s.balls.filter((b) => b.y - b.r < s.H + 8);

    // a cleared field wins even if the last ball drops in the same step
    if (!s.bricks.some((b) => b.type !== 'steel')) {
      fx.cleared(s.lost);
      s.stage += 1;
      points(250 * s.stage);
      build();
      fx.next();
      return;
    }
    if (s.balls.length) return;
    s.lives -= 1;
    s.lost += 1;
    s.wideT = s.laserT = 0;
    if (s.lives > 0) {
      fx.sound('hit');
      resetBall();
    } else {
      s.over = true;
      s.lasers = [];
      fx.over();
    }
  }

  return { s, setup, build, step, action, speed };
}
