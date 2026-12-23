// Bots of Serpent Ring: look for food, feel ahead for bodies, cut others off, coil around smaller ones.
import { wrapAngle } from '../arena/netz.js';
import { gapTo, SPEED, BOOST_MIN, turnOf } from './sim.js';

const TAU = Math.PI * 2;
const FAN = [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.55, -1.55, 2.2, -2.2, 2.9, 99, -99]; // 99 = keep turning on the spot

/** Everybody plays a little differently: how bold, how fast to react, how careful. */
export function persona(sim, s) {
  const r = sim.rand;
  s.bold = r() ** 1.5;
  s.slack = 0.06 + r() * r() * 0.2; // seconds between two looks
  s.care = 0.75 + r() * 0.8;
  s.hunger = 0.6 + r() * 0.8;
  s.spin = r() < 0.5 ? -1 : 1;
  s.goalT = 0;
  s.thinkT = r() * 0.2;
  s.preyT = 0;
}

/** Far away from everybody: wander, grow towards the own fate, sometimes die. */
export function roam(sim, s, dt) {
  s.spinV = (s.spinV || 0) * 0.94 + (sim.rand() - 0.5) * 0.12;
  s.a = wrapAngle(s.a + Math.max(-1, Math.min(1, s.spinV)) * turnOf(s.r) * dt);
  const out = Math.hypot(s.x, s.y);
  let to = null;
  if (out > sim.R * 0.86) to = Math.atan2(-s.y, -s.x);
  else if (s.rank <= 10 && sim.watch.length) {
    // The leaders keep an eye on the people, so they are met and not only read about.
    const w = sim.watch[s.i % sim.watch.length];
    if (Math.hypot(w.x - s.x, w.y - s.y) > 260) to = Math.atan2(w.y - s.y, w.x - s.x);
  }
  if (to !== null) s.a = wrapAngle(s.a + Math.max(-1, Math.min(1, wrapAngle(to - s.a))) * turnOf(s.r) * 0.6 * dt);
  s.v = SPEED;
  s.boosting = false;
  s.x += Math.cos(s.a) * s.v * dt;
  s.y += Math.sin(s.a) * s.v * dt;
  s.odo += s.v * dt;
  s.trail.move(s.x, s.y);
  if (s.mass < s.fate) s.mass += (1 + s.mass * (s.mass < s.fate * 0.5 ? 0.012 : 0.004)) * dt;
  s.body = s.mass;
  sim.shape(s);
  if ((s.boxT -= dt) <= 0) {
    s.boxT = 0.8;
    sim.bound(s);
  }
  if (out > sim.R - 2 || (s.mass > 60 && sim.rand() < dt * (s.mass > s.fate * 1.2 ? 0.02 : 0.0018))) sim.kill(s, null);
}

function food(sim, s, near) {
  const { field, drops } = sim;
  const R = 22 + s.r * 5;
  let best = 0;
  let goal = null;
  const heads = near.filter((o) => o.mass > s.mass * 0.4);
  const rate = (x, y, v, near) => {
    const dx = x - s.x;
    const dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > near) return;
    const off = Math.abs(wrapAngle(Math.atan2(dy, dx) - s.a));
    // Right beside the head and out of reach of the turning circle: that only leads to going round in circles.
    if (off > 1.1 && d < s.r * 7 + 3) return;
    let w = v / (d + 5 + off * s.r * 3.5);
    if (w <= best) return;
    // Not where everybody else already is.
    for (const o of heads) if ((o.x - x) ** 2 + (o.y - y) ** 2 < 300) w *= 0.55;
    if (w > best) {
      best = w;
      goal = [x, y, v];
    }
  };
  field.each(s.x - R, s.y - R, s.x + R, s.y + R, sim.t, (i) => rate(field.x[i], field.y[i], field.v[i], R));
  const far = R * 1.9;
  let sum = 0;
  drops.each(s.x - far, s.y - far, s.x + far, s.y + far, (i) => {
    sum += drops.v[i];
    rate(drops.x[i], drops.y[i], drops.v[i] * 2.5 + 2, far);
  });
  s.feast = sum;
  return goal;
}

export function think(sim, s, dt) {
  s.thinkT -= dt;
  s.goalT -= dt;
  s.preyT -= dt;
  if (s.thinkT > 0) return;
  s.thinkT = s.slack ?? 0.15;
  const look = 34 + s.r * 9;
  const near = [];
  for (const o of sim.snakes) if (o !== s && o.alive && sim.inBox(o, s.x, s.y, look)) near.push(o);

  // Somebody to cut off, or to lie around.
  if (s.preyT <= 0) {
    s.preyT = 1.2 + sim.rand();
    s.prey = null;
    if (sim.rand() < (s.bold ?? 0) * 0.16 && s.mass > 30) {
      let gap = 34 + s.r * 8;
      for (const o of near) {
        if (o.shield > 0 || (o.pid && sim.t - o.bornAt < 12) || o.mass > s.mass * 6) continue;
        const d = Math.hypot(o.x - s.x, o.y - s.y);
        if (d < gap) {
          gap = d;
          s.prey = o;
        }
      }
      if (s.prey) s.preyT = 3 + sim.rand() * 5;
    }
  }
  let goal = null;
  let rush = false;
  const p = s.prey;
  if (p && (!p.alive || Math.hypot(p.x - s.x, p.y - s.y) > 60 + s.r * 10)) s.prey = null;
  else if (p) {
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    const ring = s.r * 3 + p.r * 5 + 5;
    if (s.len > ring * TAU * 1.05 && p.mass < s.mass) {
      // Long enough to close a ring: run around the prey, a little tighter every round.
      const at = Math.atan2(s.y - p.y, s.x - p.x) + s.spin * Math.min(1, (s.r * 3 + 7) / Math.max(d, 4));
      const rad = Math.max(ring * 0.75, Math.min(d, ring * 1.7) * 0.97);
      goal = [p.x + Math.cos(at) * rad, p.y + Math.sin(at) * rad];
      rush = d < ring * 2.4 && s.mass > 60;
    } else {
      const lead = 0.35 + d / 34;
      goal = [p.x + Math.cos(p.a) * (p.v * lead + s.r * 3), p.y + Math.sin(p.a) * (p.v * lead + s.r * 3)];
      rush = s.mass > 24 && d < 34 + s.r * 4;
    }
  }
  if (!goal) {
    if (s.goalT <= 0) {
      s.goalT = 0.35;
      s.goal = food(sim, s, near);
    }
    goal = s.goal;
    if (goal && (s.hunger ?? 0) > 1 && s.feast > 18 + s.mass * 0.05 && s.mass > 20 && Math.hypot(goal[0] - s.x, goal[1] - s.y) > 9) rush = true;
  }
  let to = goal ? Math.atan2(goal[1] - s.y, goal[0] - s.x) : s.a + Math.sin(sim.t * 0.5 + s.i) * 0.5;
  if (Math.hypot(s.x, s.y) > sim.R - 30 - s.r * 8) to = Math.atan2(-s.y, -s.x);

  // Feel ahead: every direction costs for turning away and for how soon something is in the way.
  let best = 1e9;
  let pick = to;
  let free = 1;
  const fast = Math.max(s.v, SPEED);
  const bend = 1 / turnOf(s.r); // seconds per radian
  const care = s.care ?? 1;
  const wide = s.r * 0.55 + 0.25;
  let hard = wide;
  const margin = wide + (s.r * 0.5 + 0.9) * care;
  const reachD = s.r * 5 + fast * (0.95 + 0.45 * care);
  // The way the head takes: first round the bend, then straight on.
  for (const f of FAN) {
    const round = Math.abs(f) > 9;
    const off = round ? (Math.sign(f) * reachD) / (bend * fast) : wrapAngle(to + f - s.a);
    const arc = Math.abs(off) * bend * fast * (s.v > SPEED * 1.4 ? 0.75 : 1);
    let clear = reachD;
    let squeeze = 0; // passing close by
    let x = s.x + Math.cos(s.a) * s.r * 0.7;
    let y = s.y + Math.sin(s.a) * s.r * 0.7;
    let a = s.a;
    for (let d = 0; d < reachD; ) {
      let gap = Math.min(5, sim.R - Math.hypot(x, y));
      for (const o of near) {
        if (sim.inBox(o, x, y, 1)) gap = Math.min(gap, gapTo(o, x, y, gap));
        if (o === p && !(o.mass > s.mass * 2)) continue;
        // Where that head will be when we get there.
        const h = Math.min(0.9, d / fast);
        gap = Math.min(gap, Math.hypot(o.x + Math.cos(o.a) * o.v * h - x, o.y + Math.sin(o.a) * o.v * h - y) - o.r - 0.5);
      }
      // Already very close: what counts is whether it gets closer still.
      if (d === 0) hard = Math.min(wide, Math.max(s.r * 0.42, gap * 0.85));
      else if (d < 5) hard = Math.min(wide, hard + 0.12);
      if (gap < hard) {
        clear = d;
        break;
      }
      const go = Math.max(0.6, Math.min(gap - hard, 4));
      if (gap < margin) squeeze += ((margin - gap) / margin) * go * (1.2 - d / reachD);
      a = s.a + off * Math.min(1, arc > 0 ? (d + go / 2) / arc : 1);
      x += Math.cos(a) * go;
      y += Math.sin(a) * go;
      d += go;
    }
    const k = clear / reachD;
    const cost = (round ? 2.4 : Math.abs(f) + Math.abs(off) * 0.2) + (1 - k) ** 1.5 * 13 + Math.min(4, squeeze * 0.3) + Math.min(0.5, Math.abs(wrapAngle(to + f - (s.last ?? to))) * 0.35);
    if (cost < best) {
      best = cost;
      pick = round ? s.a + Math.sign(f) * 2.4 : to + f;
      free = k;
    }
  }
  s.last = pick;
  s.want = wrapAngle(pick);
  s.turn = 0;
  // Boost only where there is room for it.
  s.turbo = rush && free > 0.8;
  if (s.mass < BOOST_MIN + 4) s.turbo = false;
}
