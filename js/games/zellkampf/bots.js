// Bots of Cell Rush: graze, flee from bigger ones, hunt smaller ones, split onto prey, keep away from spikes.
import { wrapAngle } from '../arena/netz.js';
import { speedOf, SPLIT_FROM, slide } from './sim.js';

const TAU = Math.PI * 2;
const WAYS = 16;

export function persona(sim, s) {
  const r = sim.rand;
  s.bold = r();
  s.slack = 0.12 + r() * 0.24;
  s.care = 0.6 + r() * 0.6;
  s.thinkT = r() * 0.2;
  s.splitT = 2 + r() * 6;
}

/** Far away from everybody: one round cell that wanders, grows towards its fate and is sometimes eaten. */
export function roam(sim, s, dt) {
  const c = s.cells[0];
  if (s.cells.length > 1) {
    c.m = s.mass;
    s.cells.length = 1;
  }
  s.a = wrapAngle(s.a + (sim.rand() - 0.5) * 0.5);
  if (!sim.inside(c.x, c.y, 120)) s.a = Math.atan2(-c.y, -c.x);
  else if (s.rank <= 10 && sim.watch.length) {
    // The leaders keep an eye on the people, so they are met and not only read about.
    const w = sim.watch[s.i % sim.watch.length];
    if (Math.hypot(w.x - c.x, w.y - c.y) > 240) s.a = Math.atan2(w.y - c.y, w.x - c.x);
  }
  const v = speedOf(c.r) * dt;
  c.x += Math.cos(s.a) * v;
  c.y += Math.sin(s.a) * v;
  c.bx = c.by = 0;
  c.shown = c.r;
  if (c.m < s.fate) c.m += (1 + c.m * (c.m < s.fate * 0.5 ? 0.012 : 0.004)) * dt;
  sim.sum(s);
  if (s.mass > 40 && sim.rand() < dt * (s.mass > s.fate * 1.3 ? 0.03 : 0.0018)) sim.kill(s, null);
}

const score = new Float32Array(WAYS);
/** Spreads a wish or a fear over the directions around it. */
function lean(a, w, wide = 1) {
  for (let k = 0; k < WAYS; k++) {
    const off = Math.abs(wrapAngle((k / WAYS) * TAU - a));
    const c = Math.cos(Math.min(Math.PI, off / wide));
    if (c > 0) score[k] += w * c;
  }
}

export function think(sim, s, dt) {
  s.splitT -= dt;
  s.thinkT -= dt;
  if (s.thinkT > 0) return;
  s.thinkT = s.slack ?? 0.15;
  s.go = 1;
  s.feed = false;
  score.fill(0);
  let big = s.cells[0];
  let small = s.cells[0];
  for (const c of s.cells) {
    if (c.m > big.m) big = c;
    if (c.m < small.m) small = c;
  }
  const care = s.care ?? 1;
  const range = 34 + s.span * 1.8;
  let fear = 0;
  let prey = null;
  let worth = 0;
  for (const o of sim.all) {
    if (o === s || !o.alive || !o.hot || !sim.touches(o, s.x, s.y, range)) continue;
    for (const c of o.cells) {
      if (c.m > small.m * 1.2) {
        // Measured from the piece that is in the greatest danger.
        let gap = 1e9;
        let from = null;
        for (const q of s.cells) {
          if (c.m < q.m * 1.2) continue;
          const d = Math.hypot(c.x - q.x, c.y - q.y) - c.r;
          if (d < gap) gap = d, from = q;
        }
        // Half of it could still jump and eat: then it is dangerous from further away.
        const jump = c.m > from.m * 2.4 && o.cells.length < 9;
        const near = (jump ? 25 + c.r * 0.9 : 13 + c.r * 0.35) * care;
        if (gap < near) {
          const w = ((near - gap) / near) ** 1.3 * (from.m / s.mass > 0.3 ? 9 : 3.5);
          lean(Math.atan2(c.y - from.y, c.x - from.x), -w, 1.25);
          fear += w;
        }
      }
      if (big.m > c.m * 1.3 && !(o.shield > 0) && !(o.pid && c.m < 40 && sim.t - o.bornAt < 15)) {
        const gap = Math.max(0, Math.hypot(c.x - big.x, c.y - big.y) - big.r);
        const w = (c.m + 6) / (gap + 6 + big.r * 0.4) / (3 + s.mass * 0.02);
        if (w > worth) {
          worth = w;
          prey = { c, o, gap, a: Math.atan2(c.y - big.y, c.x - big.x) };
        }
      }
    }
  }
  if (prey) lean(prey.a, Math.min(4.5, 1.4 + worth * 9) * (0.6 + (s.bold ?? 0.5) * 0.7), 0.7);
  if (s.mass > 125) {
    sim.eachSpike(s.x - range, s.y - range, s.x + range, s.y + range, (k, x, y) => {
      for (const c of s.cells) {
        if (c.m < 125) continue;
        const gap = Math.hypot(x - c.x, y - c.y) - c.r;
        if (gap < 7) lean(Math.atan2(y - c.y, x - c.x), -(s.cells.length > 13 ? 0.5 : 6) * (1 - gap / 9), 0.75);
      }
    });
  }
  const wall = sim.R - s.r - 14;
  if (Math.abs(s.x) > wall) lean(s.x > 0 ? 0 : Math.PI, -6);
  if (Math.abs(s.y) > wall) lean(s.y > 0 ? Math.PI / 2 : -Math.PI / 2, -6);

  const { field } = sim;
  const R = Math.min(46, 17 + big.r * 1.7);
  let sum = 0;
  const wish = new Float32Array(WAYS);
  const taste = (x, y, v) => {
    const dx = x - big.x;
    const dy = y - big.y;
    const d = Math.max(0, Math.hypot(dx, dy) - big.r);
    if (d > R) return;
    const w = v / (d + 3);
    wish[Math.round((Math.atan2(dy, dx) / TAU + 1) * WAYS) % WAYS] += w;
    sum += w;
  };
  field.each(big.x - R, big.y - R, big.x + R, big.y + R, sim.t, (i) => taste(field.x[i], field.y[i], 1));
  const P = [0, 0];
  if (big.m > 20) for (const b of sim.blobs.values()) taste(...slide(b, sim.t - b.t, P), 13);
  if (sum) for (let k = 0; k < WAYS; k++) score[k] += (wish[k] + (wish[(k + 1) % WAYS] + wish[(k + WAYS - 1) % WAYS]) * 0.5) / sum * 5;
  lean(s.a, 0.7, 1); // rather straight on than to and fro

  let pick = 0;
  for (let k = 1; k < WAYS; k++) if (score[k] > score[pick]) pick = k;
  s.a = wrapAngle((pick / WAYS) * TAU);

  // The jump: half of the biggest cell must still be heavy enough, and nobody dangerous may be around.
  if (prey && s.splitT <= 0 && fear < 0.8 && s.cells.length <= 4 && big.m > SPLIT_FROM * 1.5 && big.m / 2 > prey.c.m * 1.4 && prey.c.m > big.m * 0.05 && prey.gap < 13 + big.r * 0.8 && prey.gap > 1 && (s.bold ?? 0) > 0.2) {
    s.a = prey.a;
    s.want = 1;
    s.splitT = 3 + sim.rand() * 7;
  }
}
