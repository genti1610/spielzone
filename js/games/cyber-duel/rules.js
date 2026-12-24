// Cyber Duel rules: the original table with paddles, spin by swing, smash, gates and the computer player.
// The host runs the match; a guest uses the same flight and hit formulas to show the puck without delay.
import { clamp } from '../prism/kit.js';

export const DT = 1 / 120;
const SUB = 4; // 480 Hz puck
export const TW = 900; // goal to goal
export const TH = 540; // across
export const PAD_X = [40, TW - 40];
export const THICK = 15;
export const PAD = 92;
export const WIDE = 142;
export const R = 10;
export const WIN = 7;
const MAGNUS = 0.36;
const TOP = 1450; // no puck is ever faster
const KEYS = 720; // paddle speed with the keyboard
export const GATE = 23;
const HOLD = 0.13; // a remote player's own hit may arrive this much later than the puck

// react: seconds before the computer answers a new shot, err: aiming error, read: how much spin it anticipates,
// aim: how close to the edge it plays, open: how often into the open side, smash: how often it hits hard
export const LEVELS = [
  { name: 'Leicht', speed: 330, react: 0.26, err: 62, read: 0.2, aim: 0.2, open: 0, smash: 0, mult: 1 },
  { name: 'Mittel', speed: 540, react: 0.15, err: 40, read: 0.65, aim: 0.6, open: 0.3, smash: 0.12, mult: 1.5 },
  { name: 'Schwer', speed: 800, react: 0.07, err: 25, read: 0.95, aim: 0.85, open: 0.65, smash: 0.28, mult: 2 },
];

export const face = (side) => (side === 0 ? PAD_X[0] + THICK / 2 : PAD_X[1] - THICK / 2);
const dirOf = (side) => (side === 0 ? 1 : -1); // away from this side

/** Flight of a puck for dt seconds: spin curve and rails. Returns true if it touched a rail. */
export function fly(b, dt) {
  const sp = Math.hypot(b.vx, b.vy);
  b.vy = clamp(b.vy + b.spin * b.vx * MAGNUS * dt, -sp * 0.88, sp * 0.88);
  b.vx = (b.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(120 * 120, sp * sp - b.vy * b.vy));
  b.spin *= Math.pow(0.89, dt);
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); } else if (b.y > TH - R) { b.y = TH - R; b.vy = -Math.abs(b.vy); } else return false;
  b.spin *= 0.74;
  return true;
}

/** Does the paddle at y meet the puck? Only the front half returns: what slipped past stays past. */
export function meets(b, side, y, h, slack = 0) {
  const dir = dirOf(side);
  return b.vx * dir < 0 && (b.x - face(side)) * dir <= R && (b.x - PAD_X[side]) * dir > -6 && Math.abs(b.y - y) <= h / 2 + R + slack;
}

/** The return: angle from the point of contact, spin from the swing. */
export function strike(b, side, y, h, vel, smash) {
  const dir = dirOf(side);
  const hit = clamp((b.y - y) / (h / 2), -1, 1);
  const base = Math.min(1280, Math.max(540, Math.hypot(b.vx, b.vy) / (b.power ? 1.22 : 1)) * 1.075);
  const sp = smash ? Math.min(TOP, base * 1.26) : base;
  const ang = clamp(hit * 0.92 + vel * 0.00045, -1.08, 1.08);
  b.vx = dir * Math.cos(ang) * sp;
  b.vy = Math.sin(ang) * sp;
  b.x = face(side) + dir * (R + 0.1);
  b.spin = clamp(b.spin * 0.25 + dir * (vel / 135 + hit * 1.05), -5.2, 5.2);
  b.last = side;
  b.power = smash;
  b.n += 1;
}

const makePad = () => ({ y: TH / 2, py: TH / 2, vel: 0, h: PAD, wide: 0, armed: false, smash: 0, cool: 0, target: null, neg: false, pos: false, ai: null, remote: false, claim: null, score: 0, seen: TH / 2, look: 0 });

/** on(kind, data): rail, hit, goal, gate, serve, over */
export function createMatch(on) {
  const s = { t: 0, phase: 'idle', pads: [makePad(), makePad()], balls: [], gate: null, gateT: 4.2, wait: 1.2, dir: 1, server: -1, rally: 0, winner: 0 };
  let ids = 0;

  function brief(b) {
    b.wait = [0, 1].map((i) => (s.pads[i].ai === null ? 0 : LEVELS[s.pads[i].ai].react));
    b.err = Math.random() * 2 - 1;
    b.aim = [0, 1].map((i) => {
      const a = Math.random() * 2 - 1;
      // the better ones play into the open side
      const open = Math.sign(s.pads[1 - i].y - TH / 2) || 1;
      return s.pads[i].ai !== null && Math.random() < LEVELS[s.pads[i].ai].open ? Math.abs(a) * open : a;
    });
  }
  /** Remembers the puck after anything a guest cannot calculate, so it can continue exactly from there. */
  function mark(b) { b.mark = [s.t, b.x, b.y, b.vx, b.vy, b.spin, b.power ? 1 : 0, b.n]; }
  function puck(x, y, vx, vy, spin, last, power) {
    const b = { id: ++ids, x, y, px: x, py: y, vx, vy, spin, last, power, n: 0, held: 0, trail: [] };
    brief(b);
    mark(b);
    return b;
  }

  function start({ wait = 1.2, score = [0, 0], dir = Math.random() < 0.5 ? 1 : -1 } = {}) {
    s.pads.forEach((p, i) => Object.assign(p, makePad(), { ai: p.ai, remote: p.remote, score: score[i], y: p.y, py: p.y }));
    Object.assign(s, { phase: 'play', balls: [], gate: null, gateT: 4.2, wait, dir, server: -1, rally: 0 });
  }
  function serve(power) {
    s.rally = 0;
    s.server = -1;
    const a = (Math.random() - 0.5) * 0.7;
    const sp = power ? 680 : 500;
    s.balls = [puck(TW / 2, TH / 2, Math.cos(a) * sp * s.dir, Math.sin(a) * sp, (Math.random() - 0.5) * 0.8, s.dir > 0 ? 0 : 1, power)];
    on('serve', { power });
  }

  /** Tap, click, Space: hard serve while the countdown runs, otherwise a short smash window. */
  function smash(side) {
    if (s.phase !== 'play') return;
    const p = s.pads[side];
    if (!s.balls.length) { if (s.server === side) serve(true); return; }
    if (p.cool > 0) return;
    p.smash = 0.24;
    p.cool = 0.75;
  }

  /* ---- Computer: calculates the flight like everybody else, only late and not quite right ---- */

  function landing(b, side) {
    const lv = LEVELS[s.pads[side].ai];
    const c = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, spin: b.spin * lv.read };
    const dir = dirOf(side);
    for (let i = 0; i < 240 && (c.x - face(side)) * dir > 0; i++) fly(c, 1 / 60);
    // faster shots are harder to read, so every level stays beatable
    const pace = clamp(Math.hypot(b.vx, b.vy) / 680, 0.75, 1.8);
    return c.y + b.err * lv.err * pace + b.aim[side] * lv.aim * s.pads[side].h * 0.4;
  }
  function think(side) {
    const p = s.pads[side];
    const lv = LEVELS[p.ai];
    let threat = null;
    let first = Infinity;
    for (const b of s.balls) {
      if (b.vx * dirOf(side) >= 0) continue;
      if (b.wait[side] > 0) b.wait[side] -= DT;
      const eta = Math.abs(PAD_X[side] - b.x) / Math.max(40, Math.abs(b.vx));
      if (b.wait[side] <= 0 && eta < first) { first = eta; threat = b; }
    }
    p.look -= DT;
    if (p.look <= 0) { p.seen = threat ? landing(threat, side) : TH / 2; p.look = 0.07; }
    const max = lv.speed * (threat ? 1 : 0.45) * DT;
    p.y += clamp((p.seen - p.y) * (7 + p.ai * 1.5) * DT, -max, max);
  }

  function movePads() {
    s.pads.forEach((p, i) => {
      p.smash = Math.max(0, p.smash - DT);
      p.cool = Math.max(0, p.cool - DT);
      p.wide = Math.max(0, p.wide - DT);
      p.h += ((p.wide > 0 ? WIDE : PAD) - p.h) * Math.min(1, DT * 14);
      if (p.ai !== null) think(i);
      else steer(p, DT, p.remote ? 20 : 32);
      p.y = clamp(p.y, p.h / 2, TH - p.h / 2);
      p.vel = p.vel * 0.5 + ((p.y - p.py) / DT) * 0.5;
    });
  }

  function returned(b, side, y, vel) {
    const p = s.pads[side];
    const hard = p.armed || p.smash > 0 || (p.ai !== null && Math.random() < LEVELS[p.ai].smash);
    p.armed = false;
    p.smash = 0;
    p.claim = null;
    s.rally += 1;
    strike(b, side, y, p.h, vel, hard);
    brief(b);
    b.held = 0;
    mark(b);
    on('hit', { side, x: b.x, y: b.y, hard });
  }

  /**
   * A remote player's paddle: the hit they saw counts, if it is plausible. Without a message the last known
   * position decides. The puck waits at the paddle for a moment meanwhile.
   */
  function remoteHit(b, side) {
    const p = s.pads[side];
    const dir = dirOf(side);
    if (b.vx * dir >= 0 || (b.x - face(side)) * dir > R || b.missed) return false;
    const c = p.claim;
    if (c && c.id === b.id) {
      p.claim = null;
      if (c.miss) { b.missed = true; return false; } // they saw it slip past: no return out of nowhere
      if (Math.abs(b.y - c.y) <= p.h / 2 + R + 30) {
        if (c.smash) p.smash = 0.1;
        p.y = clamp(c.y, p.h / 2, TH - p.h / 2);
        returned(b, side, p.y, clamp(c.vel, -2600, 2600));
        return false;
      }
    }
    b.held += DT / SUB;
    if (b.held < HOLD) return true;
    b.held = 0;
    if (Math.abs(b.y - p.y) <= p.h / 2 + R) returned(b, side, p.y, clamp(p.vel, -900, 900));
    else b.missed = true;
    return false;
  }

  function goal(side, b) {
    const p = s.pads[side];
    p.score += 1;
    on('goal', { side, x: side === 0 ? TW - 8 : 8, y: b.y, rally: s.rally });
    if (p.score < WIN) return false;
    s.winner = side;
    s.phase = 'over';
    s.balls = [];
    s.gate = null;
    on('over', { side });
    return true;
  }

  function takeGate(b, fresh) {
    const g = s.gate;
    s.gate = null;
    if (g.kind === 'wide') s.pads[b.last].wide = 9.5;
    else if (g.kind === 'power') {
      s.pads[b.last].armed = true;
      b.power = true;
      const f = Math.min(1.24, TOP / Math.hypot(b.vx, b.vy));
      b.vx *= f;
      b.vy *= f;
    } else if (s.balls.length + fresh.length < 3) {
      const sp = Math.hypot(b.vx, b.vy);
      const a = Math.atan2(-b.vy || 80, b.vx) + (b.vy >= 0 ? -0.28 : 0.28);
      fresh.push(puck(g.x, g.y, Math.cos(a) * sp, Math.sin(a) * sp, -b.spin * 0.85, b.last, false));
    }
    mark(b);
    on('gate', { kind: g.kind, x: g.x, y: g.y });
  }

  function step() {
    s.t += DT;
    for (const p of s.pads) p.py = p.y;
    for (const b of s.balls) { b.px = b.x; b.py = b.y; }
    if (s.phase !== 'play') return;
    movePads();
    if (!s.balls.length) {
      s.wait -= DT;
      if (s.wait <= 0) serve(false);
      return;
    }
    if (!s.gate && (s.gateT -= DT) <= 0) {
      const r = Math.random();
      s.gate = { x: TW / 2 + (Math.random() - 0.5) * 260, y: 80 + Math.random() * (TH - 160), kind: r < 0.35 ? 'wide' : r < 0.68 ? 'multi' : 'power' };
      s.gateT = 8.5;
    }
    const fresh = [];
    for (const b of [...s.balls]) {
      b.trail.push([b.x, b.y, b.spin, b.power]);
      if (b.trail.length > 15) b.trail.shift();
      for (let i = 0; i < SUB; i++) {
        let waits = false;
        for (const side of [0, 1]) {
          const p = s.pads[side];
          if (p.remote && p.ai === null) waits = remoteHit(b, side) || waits;
          else if (meets(b, side, p.y, p.h)) returned(b, side, p.y, p.vel);
        }
        if (waits) continue;
        if (fly(b, DT / SUB)) on('rail', { x: b.x, y: b.y });
        if (s.gate && Math.hypot(b.x - s.gate.x, b.y - s.gate.y) < GATE + R) takeGate(b, fresh);
        const side = b.x < -18 ? 1 : b.x > TW + 18 ? 0 : -1;
        if (side < 0) continue;
        s.balls.splice(s.balls.indexOf(b), 1);
        if (goal(side, b)) return;
        if (!s.balls.length && !fresh.length) {
          s.dir = side === 0 ? -1 : 1;
          s.wait = 1.1;
          s.server = 1 - side; // whoever conceded serves
          if (s.pads[s.server].ai !== null) s.server = -1;
        }
        break;
      }
    }
    s.balls.push(...fresh);
  }

  return { s, start, step, smash };
}

/** Paddle control shared by everybody: keys move at a fixed speed, a target is followed closely. */
export function steer(p, dt, rate = 32) {
  if (p.neg !== p.pos) {
    p.target = null;
    p.y += (p.pos ? KEYS : -KEYS) * dt;
  } else if (p.target !== null) p.y += (p.target - p.y) * Math.min(1, dt * rate);
  p.y = clamp(p.y, p.h / 2, TH - p.h / 2);
}
