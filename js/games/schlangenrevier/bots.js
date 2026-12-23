// The bots of Schlangenrevier. Skill decides how fast and how far they look, the persona decides what they want.
import { wrapAngle } from '../arena/netz.js';

export const SKILLS = {
  easy: { name: 'Gemütlich', hz: 5, look: 6, err: 0.3, turbo: 0.08, aggro: 0.1, wary: 0.5 },
  normal: { name: 'Munter', hz: 8, look: 9, err: 0.15, turbo: 0.35, aggro: 0.4, wary: 0.6 },
  hard: { name: 'Fies', hz: 12, look: 12, err: 0.06, turbo: 0.7, aggro: 0.75, wary: 0.75 },
  brutal: { name: 'Gnadenlos', hz: 18, look: 15, err: 0.01, turbo: 1, aggro: 1, wary: 0.85 },
};

/** Every persona keeps name and colours, so you learn whom to stay away from. */
export const CAST = [
  { name: 'Lotte', persona: 'sammler', look: 2, about: 'sammelt in Ruhe' },
  { name: 'Karl Kringel', persona: 'kringler', look: 3, about: 'zieht Kreise um dich' },
  { name: 'Rempel-Rudi', persona: 'jaeger', look: 4, about: 'schneidet dir den Weg ab' },
  { name: 'Geier-Gerda', persona: 'geier', look: 5, about: 'kommt, wenn es etwas zu holen gibt' },
  { name: 'Fips', persona: 'scheu', look: 6, about: 'haut immer ab' },
  { name: 'Hektik-Heike', persona: 'raser', look: 7, about: 'hat den Turbo dauernd an' },
  { name: 'Onkel Otto', persona: 'sammler', look: 8, about: 'groß und gemütlich' },
  { name: 'Mausi', persona: 'jaeger', look: 9, about: 'klein und gemein' },
];

/** More animals of the same kind, so no name appears twice. */
export const cousin = (i) => (i < 8 ? CAST[i % 8] : { ...CAST[i % 8], name: ['Lutz', 'Kalle', 'Ramona', 'Gisela', 'Flori', 'Hugo', 'Otti', 'Minka'][i % 8] });

const FAN = [0, 0.3, -0.3, 0.62, -0.62, 1, -1, 1.45, -1.45, 2, -2, 2.6, -2.6];
const TAU = Math.PI * 2;
const near = new Float32Array(3 * 900);

/** Everything solid close to the snake as circles. */
function gather(sim, s, look) {
  let n = 0;
  const reach = look + s.r + 3;
  for (const b of sim.snakes) {
    if (b === s || !b.alive || b.shield > 1.5 || (sim.cfg.teams && b.team === s.team)) continue;
    if (Math.hypot(b.bx - s.x, b.by - s.y) > b.br + reach) continue;
    // Where the other head is about to be counts as body.
    if (n < 890) {
      near[n * 3] = b.x + Math.cos(b.a) * b.r * 2.4;
      near[n * 3 + 1] = b.y + Math.sin(b.a) * b.r * 2.4;
      near[n++ * 3 + 2] = b.r * 1.1;
    }
    for (let k = 0; k < b.n && n < 890; k += 2) {
      if (Math.abs(b.sx[k] - s.x) > reach || Math.abs(b.sy[k] - s.y) > reach) continue;
      near[n * 3] = b.sx[k];
      near[n * 3 + 1] = b.sy[k];
      near[n++ * 3 + 2] = b.r;
    }
  }
  for (const p of sim.pins) {
    if (Math.hypot(p.x - s.x, p.y - s.y) > reach + p.r || n > 890) continue;
    near[n * 3] = p.x;
    near[n * 3 + 1] = p.y;
    near[n++ * 3 + 2] = p.r + 0.3;
  }
  if (sim.rules.hole) {
    near[n * 3] = near[n * 3 + 1] = 0;
    near[n++ * 3 + 2] = sim.rules.hole + 3.5;
  }
  return n;
}

/** Drives ahead in thought: how far does the snake get if it now turns towards angle `a`? */
function clearance(sim, s, a, look, n) {
  const speed = s.boosting ? 14.6 : 8.3;
  const turn = (Math.max(2.1, 4.5 - s.r * 1.15) * (sim.rules.ice ? 0.42 : 1)) / speed;
  const stride = Math.max(0.7, s.r * 0.8);
  const edge = sim.R - s.r * 0.8 - 0.3;
  let x = s.x;
  let y = s.y;
  let h = s.a;
  for (let d = stride; d <= look; d += stride) {
    h += Math.max(-turn * stride, Math.min(turn * stride, wrapAngle(a - h)));
    x += Math.cos(h) * stride;
    y += Math.sin(h) * stride;
    if (x * x + y * y > edge * edge) return d - stride;
    for (let i = 0; i < n; i++) {
      const dx = near[i * 3] - x;
      const dy = near[i * 3 + 1] - y;
      const pad = near[i * 3 + 2] * 0.78 + s.r * 0.78 + 0.18;
      if (dx * dx + dy * dy < pad * pad) return d - stride;
    }
    if (sim.rollers.length && sim.underRoller(x, y, 1.4, sim.t + d / speed)) return d - stride;
  }
  return look;
}

function bestFood(sim, s, reach, rich) {
  let best = 0;
  let pick = null;
  const want = sim.colourNow();
  const step = 1 + Math.floor(sim.dice() * 2);
  for (let i = Math.floor(sim.dice() * step); i < sim.orbs.length; i += step) {
    const o = sim.orbs[i];
    if (!o) continue;
    const dx = o.x - s.x;
    const dy = o.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > reach || Math.hypot(o.x, o.y) > sim.R - 2) continue;
    const turn = Math.abs(wrapAngle(Math.atan2(dy, dx) - s.a));
    if (d < 4 && turn > 1.3) continue; // inside the turning circle
    let w = (o.rich ? o.v * rich : o.v) / (d + 2 + turn * 2.5);
    if (want >= 0 && o.c !== want) w *= 0.2;
    if (w > best) {
      best = w;
      pick = o;
    }
  }
  return pick;
}

const ahead = (o, d) => [o.x + Math.cos(o.a) * d, o.y + Math.sin(o.a) * d];

function prey(sim, s, range, k) {
  let best = null;
  let score = 1e9;
  for (const o of sim.snakes) {
    if (o === s || !o.alive || o.shield > 0 || (sim.cfg.teams && o.team === s.team)) continue;
    let d = Math.hypot(o.x - s.x, o.y - s.y);
    if (d > range) continue;
    if (!o.bot) d *= 1 - 0.6 * k.aggro;
    if (d < score) {
      score = d;
      best = o;
    }
  }
  return best;
}

export function think(sim, s, dt) {
  const k = SKILLS[s.meta.skill || sim.cfg.skill || 'normal'];
  const ai = s.ai;
  ai.next -= dt;
  ai.dash = Math.max(0, (ai.dash || 0) - dt);
  if (ai.next > 0) {
    if (ai.orbit) orbit(sim, s, ai, dt);
    return;
  }
  ai.next = (0.7 + sim.dice() * 0.6) / k.hz;
  if (sim.dice() < 0.02) ai.whim = (sim.dice() - 0.5) * 1.2;
  const p = s.persona;
  const human = sim.snakes.find((o) => o.alive && !o.bot);
  let goal = null;
  let turbo = false;

  if (p === 'boss') {
    // Slow, heavy, and always somewhere between you and the food.
    const t = human && Math.hypot(human.x - s.x, human.y - s.y) < 34 ? ahead(human, 7) : null;
    goal = t || (ai.way && Math.hypot(ai.way[0] - s.x, ai.way[1] - s.y) > 6 ? ai.way : (ai.way = sim.place(9, 4)));
    turbo = Boolean(t) && sim.dice() < 0.25 * k.turbo + (s.hearts === 1 ? 0.2 : 0);
  } else if (p === 'jaeger' || (p === 'raser' && sim.dice() < k.aggro * 0.4) || (p === 'kringler' && s.len < 20 && sim.dice() < k.aggro * 0.3)) {
    const t = sim.dice() < 0.35 + k.aggro ? prey(sim, s, 16 + 16 * k.aggro, k) : null;
    if (t) {
      const d = Math.hypot(t.x - s.x, t.y - s.y);
      goal = ahead(t, 3 + d * (0.35 + 0.35 * k.aggro));
      turbo = d < 15 && s.mass > 40 && sim.dice() < k.turbo;
    }
  }
  if (p === 'kringler' && s.len > 16 && !ai.orbit && sim.t > (ai.calm || 0)) {
    const t = sim.dice() < k.aggro ? prey(sim, s, 14, k) : null;
    const rho = (s.len / TAU) * 0.86;
    const o = t && t.mass < s.mass * 1.3 && t.r * 3 < rho ? t : bestFood(sim, s, 9, 3);
    if (o && Math.hypot(o.x, o.y) < sim.R - rho - 4) {
      const side = Math.sign(wrapAngle(Math.atan2(o.y - s.y, o.x - s.x) - s.a)) || 1;
      ai.orbit = { o, x: o.x, y: o.y, rho, side, until: sim.t + (TAU * rho) / 8.3 + 2.5, loops: s.loops };
    }
  }
  if (p === 'scheu' || s.mass < 45) {
    let flee = null;
    let close = p === 'scheu' ? 11 : 6;
    for (const o of sim.snakes) {
      if (o === s || !o.alive || o.mass < s.mass * 1.15) continue;
      const d = Math.hypot(o.x - s.x, o.y - s.y);
      if (d < close) {
        close = d;
        flee = o;
      }
    }
    if (flee) {
      goal = [s.x * 2 - flee.x, s.y * 2 - flee.y];
      turbo = close < 5 && sim.dice() < k.turbo;
    }
  }
  if (s.lure) goal = s.lure;
  if (!goal) {
    const o = bestFood(sim, s, p === 'geier' ? 40 : 15 + 6 * k.aggro, p === 'geier' ? 5 : 1.6);
    if (o) {
      goal = [o.x, o.y];
      turbo = o.rich && Math.hypot(o.x - s.x, o.y - s.y) > 5 && s.mass > 40 && sim.dice() < k.turbo * (p === 'geier' ? 0.8 : 0.3);
    } else goal = [s.x * 0.4 + Math.cos(s.a) * 9, s.y * 0.4 + Math.sin(s.a) * 9];
  }
  if (p === 'raser' && s.mass > 50 && sim.dice() < 0.5) turbo = true;

  let want = Math.atan2(goal[1] - s.y, goal[0] - s.x) + (sim.dice() - 0.5) * 2 * k.err + (ai.whim || 0) * k.err;
  if (ai.orbit) {
    orbit(sim, s, ai, 0);
    if (ai.orbit) want = s.ta;
  }
  const look = (k.look + s.r * 2) * (s.boosting ? 1.35 : 1);
  const n = gather(sim, s, look);
  let best = -1e9;
  let pick = want;
  for (const base of [want, s.a]) {
    for (const f of FAN) {
      const a = base + f;
      const turn = Math.abs(wrapAngle(a - s.a));
      const free = clearance(sim, s, a, look, n);
      const need = look * (p === 'boss' ? 0.42 : k.wary);
      const v = -Math.abs(wrapAngle(a - want)) * 1.1 - (free < need ? (need - free) * 1.6 + 3 : 0) + (free / look) * 1.6 - turn * 0.12;
      if (v > best) {
        best = v;
        pick = a;
      }
    }
  }
  if (Math.abs(wrapAngle(pick - want)) > 0.9 && ai.orbit) {
    ai.orbit = null;
    ai.calm = sim.t + 2;
  }
  s.ta = wrapAngle(pick);
  const front = clearance(sim, s, s.a, look, n);
  if (turbo && front > 6) ai.dash = 0.3 + sim.dice() * 0.5;
  if (front < 3.5 && ai.dash > 0) ai.dash = 0;
  s.turbo = ai.dash > 0 && s.mass > 26;
}

/** Drive a circle around a point until the ring is closed. */
function orbit(sim, s, ai, dt) {
  const o = ai.orbit;
  if (sim.t > o.until || s.loops > o.loops || (o.o.alive === false)) {
    ai.orbit = null;
    ai.calm = sim.t + 1.5 + sim.dice() * 3;
    return;
  }
  if (o.o.alive) {
    o.x += (o.o.x - o.x) * Math.min(1, dt * 2);
    o.y += (o.o.y - o.y) * Math.min(1, dt * 2);
  }
  const dx = s.x - o.x;
  const dy = s.y - o.y;
  const d = Math.hypot(dx, dy) || 1;
  const pull = Math.max(-1.1, Math.min(1.1, (d - o.rho) * 0.55));
  s.ta = wrapAngle(Math.atan2(dy, dx) + o.side * (Math.PI / 2 + pull));
}
