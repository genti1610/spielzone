// The bots of Zellkampf: they weigh danger, food and prey as pulls and pushes. Skill sets sight, care and nerve.
import { EDGE, radiusOf } from './sim.js';

export const SKILLS = {
  easy: { name: 'Gemütlich', hz: 4, look: 9, care: 0.55, nerve: 0.05, err: 0.5 },
  normal: { name: 'Munter', hz: 7, look: 13, care: 0.8, nerve: 0.3, err: 0.25 },
  hard: { name: 'Fies', hz: 11, look: 18, care: 1, nerve: 0.65, err: 0.1 },
  brutal: { name: 'Gnadenlos', hz: 16, look: 24, care: 1.15, nerve: 1, err: 0.02 },
};

/** Name, taste and colours always belong together. */
export const CAST = [
  { name: 'Mampfi', persona: 'fresser', look: 2 },
  { name: 'Teiler-Theo', persona: 'teiler', look: 3 },
  { name: 'Zitter-Zoe', persona: 'angst', look: 4 },
  { name: 'Klette', persona: 'klette', look: 5 },
  { name: 'Lauer-Lutz', persona: 'lauer', look: 6 },
  { name: 'Schlürf', persona: 'fresser', look: 7 },
  { name: 'Raffi', persona: 'teiler', look: 8 },
  { name: 'Wabbel', persona: 'angst', look: 9 },
];
const MORE = ['Knolle', 'Hacki', 'Bibber', 'Pappe', 'Spitz', 'Schmatz', 'Fritte', 'Schwabbel'];
export const cousin = (i) => (i < 8 ? CAST[i % 8] : { ...CAST[i % 8], name: MORE[i % 8] });

export function think(sim, s, dt) {
  const k = SKILLS[s.meta.skill || sim.cfg.skill || 'normal'];
  const ai = s.ai;
  ai.next -= dt;
  s.spit = false;
  if (ai.next > 0) return;
  ai.next = (0.7 + sim.dice() * 0.6) / k.hz;
  const p = s.persona;
  let big = s.cells[0];
  let tiny = s.cells[0];
  for (const c of s.cells) {
    if (c.m > big.m) big = c;
    if (c.m < tiny.m) tiny = c;
  }
  let fx = 0;
  let fy = 0;
  let danger = 0;
  let prey = null;
  let preyScore = 0;
  const look = k.look + s.r * 1.4;
  for (const o of sim.figures) {
    if (o === s || !o.alive || (sim.cfg.teams && o.team === s.team)) continue;
    if (Math.hypot(o.x - s.x, o.y - s.y) > look + o.r + s.r) continue;
    for (const c of o.cells) {
      const from = c.m > big.m * EDGE ? big : tiny;
      const dx = c.x - from.x;
      const dy = c.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      const gap = d - c.r - from.r * 0.4;
      if (c.m > from.m * EDGE && s.shield <= 0) {
        // Something that can swallow a piece of us. Halves can still jump far.
        const reach = c.m / 2 > from.m * EDGE ? 11 : 6;
        const w = k.care * Math.max(0, 1 - gap / (reach + (p === 'angst' ? 7 : 2))) * 9;
        if (gap < look * 0.7) {
          fx -= (dx / d) * w;
          fy -= (dy / d) * w;
          danger = Math.max(danger, w);
        }
      } else if (big.m > c.m * EDGE && o.shield <= 0 && !o.boss) {
        const e = Math.hypot(c.x - big.x, c.y - big.y) || 1;
        const taste = p === 'teiler' ? 1.6 : p === 'angst' ? 0.4 : p === 'boss' ? 2 : 1;
        const v = ((c.m * taste * (o.bot ? 1 : 0.7 + 0.8 * k.nerve)) / (e + 4)) * (e < look ? 1 : 0);
        if (v > preyScore) {
          preyScore = v;
          prey = { o, c, d: e };
        }
      }
    }
  }
  if (prey && danger < 3 && sim.dice() < 0.4 + k.nerve) {
    // Aim where the prey is going.
    const lead = Math.min(0.9, prey.d / 14) * k.nerve;
    const dx = prey.c.x + (prey.c.vx || 0) * lead - big.x;
    const dy = prey.c.y + (prey.c.vy || 0) * lead - big.y;
    const d = Math.hypot(dx, dy) || 1;
    fx += (dx / d) * 5;
    fy += (dy / d) * 5;
    const half = big.m / 2;
    const jump = radiusOf(half) + 8.5;
    const max = p === 'teiler' ? 5 : 3;
    if (p !== 'boss' && half > prey.c.m * EDGE * 1.05 && prey.d < jump && prey.d > big.r && s.cells.length < max && danger < 1 && sim.dice() < k.nerve * (p === 'teiler' ? 0.5 : 0.18)) {
      s.a = Math.atan2(dy, dx);
      s.go = 1;
      s.want = 1;
      return;
    }
  } else if (danger < 5) {
    // Food, best cluster first
    let best = 0;
    let bx = 0;
    let by = 0;
    const want = sim.flavourNow();
    const from = Math.floor(sim.dice() * 3);
    for (let i = from; i < sim.food.length; i += 3) {
      const o = sim.food[i];
      if (!o || (o.kind && big.m < o.v * 1.3)) continue;
      const dx = o.x - big.x;
      const dy = o.y - big.y;
      const d = Math.hypot(dx, dy);
      if (d > look) continue;
      let v = o.v / (d + 3) ** 1.3;
      if (want >= 0 && o.c !== want) v *= 0.3;
      if (v > best) {
        best = v;
        bx = dx / (d || 1);
        by = dy / (d || 1);
      }
    }
    if (p === 'klette' && !danger) {
      const top = sim.figures.reduce((a, b) => (b !== s && b.alive && (!a || b.mass > a.mass) ? b : a), null);
      if (top) {
        const d = Math.hypot(top.x - s.x, top.y - s.y) || 1;
        const w = d > top.r + 14 ? 0.8 : -0.5;
        bx = bx * 0.7 + ((top.x - s.x) / d) * w;
        by = by * 0.7 + ((top.y - s.y) / d) * w;
      }
    }
    if (p === 'boss') {
      const h = sim.figures.find((o) => !o.bot && o.alive);
      if (h) {
        const d = Math.hypot(h.x - s.x, h.y - s.y) || 1;
        bx = (h.x - s.x) / d;
        by = (h.y - s.y) / d;
      }
    }
    fx += bx * 3;
    fy += by * 3;
    if (!bx && !by) {
      ai.way = ai.way && Math.hypot(ai.way[0] - s.x, ai.way[1] - s.y) > 4 ? ai.way : sim.place(6, 2);
      fx += (ai.way[0] - s.x) * 0.1;
      fy += (ai.way[1] - s.y) * 0.1;
    }
  }
  if (s.lure) {
    fx += Math.sign(s.lure[0] - s.x) * 4 * Math.min(1, Math.abs(s.lure[0] - s.x) / 4);
    fy += Math.sign(s.lure[1] - s.y) * 4 * Math.min(1, Math.abs(s.lure[1] - s.y) / 4);
  }
  // Spikes: thick ones keep away (a boss forgets that), thin ones hide there.
  for (const q of sim.spikes) {
    if (q.gone || p === 'boss') continue;
    const [x, y] = sim.spikeAt(q);
    for (const c of s.cells) {
      if (c.r < q.r * 1.02) continue;
      const d = Math.hypot(c.x - x, c.y - y) || 1;
      const w = Math.max(0, 1 - (d - c.r - q.r) / 4) * 7 * k.care;
      fx += ((c.x - x) / d) * w;
      fy += ((c.y - y) / d) * w;
    }
    if ((danger > 2 || p === 'lauer') && big.r < q.r) {
      const d = Math.hypot(x - s.x, y - s.y) || 1;
      if (d < look) {
        const w = d < 1.5 ? 0 : (danger > 2 ? 3 : 1);
        fx += ((x - s.x) / d) * w;
        fy += ((y - s.y) / d) * w;
      }
    }
  }
  // Edge and drain
  const far = Math.hypot(s.x, s.y);
  const room = sim.R - far - s.r;
  if (room < 5) {
    const w = (5 - room) * (danger > 1 ? 1.1 : 0.7);
    // Slide along the edge instead of standing in the corner.
    const side = Math.sign(fx * -s.y + fy * s.x) || 1;
    fx += (-s.x / far) * w + (danger > 1 ? (-s.y / far) * side * w * 1.4 : 0);
    fy += (-s.y / far) * w + (danger > 1 ? (s.x / far) * side * w * 1.4 : 0);
  }
  if (sim.rules.hole) {
    const w = Math.max(0, sim.rules.hole + s.r + 9 - far) * 1.6;
    fx += (s.x / (far || 1)) * w;
    fy += (s.y / (far || 1)) * w;
  }
  s.a = Math.atan2(fy, fx) + (sim.dice() - 0.5) * k.err;
  s.go = Math.min(1, Math.hypot(fx, fy));
}
