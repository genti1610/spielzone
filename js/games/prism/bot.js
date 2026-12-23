// Plays the game by itself: behind the start screen and in the level test.
import { W, DT } from './sim.js';

/** skill 0..1. Call the returned function once per step, before sim.step(). */
export function createBot(sim, skill = 1, rand = Math.random) {
  const maxV = 14 + 18 * skill;
  let err = 0;
  let last = null;
  let wait = 0;
  return () => {
    if (sim.state !== 'play') return;
    const pad = sim.pad;
    if (sim.aim) {
      wait += DT;
      const goal = sim.bricks.find((b) => b.alive && !b.solid && !b.ghost && (b.type === 'P' || b.type === '*' || b.type === 'N')) || sim.boss || sim.bricks.find((b) => b.alive && !b.solid);
      if (goal && wait > 0.2) sim.aimAt(goal.x, goal.y);
      if (wait > 0.55) { wait = 0; sim.press(); }
      return;
    }
    let eta = Infinity;
    let x = pad.x;
    let ball = null;
    for (const b of sim.balls) {
      if (b.vy <= 0) continue;
      const t = (sim.padY - 0.17 - b.r - b.y) / b.vy;
      if (t < 0 || t > eta) continue;
      eta = t;
      ball = b;
      // Fold the straight path at the side walls.
      const span = W - 2 * b.r;
      let u = (b.x - b.r + b.vx * t) % (2 * span);
      if (u < 0) u += 2 * span;
      x = (u > span ? 2 * span - u : u) + b.r;
    }
    if (ball && ball.id + ':' + Math.sign(ball.vy) !== last && eta < 0.8) {
      last = ball.id + ':' + Math.sign(ball.vy);
      err = (rand() - 0.5) * pad.w * (0.95 + (1 - skill) * 0.9);
    }
    if (!ball) {
      last = null;
      const d = sim.drops[0];
      if (d) x = d.x;
      else if (sim.balls[0]) x = sim.balls[0].x;
    } else {
      x += err;
      const d = sim.drops.find((q) => q.y > sim.padY - 4);
      if (d && eta > 0.55) x = d.x;
    }
    // Step out of a warning beam when there is time.
    const beam = sim.lasers.find((l) => Math.abs(l.x - x) < pad.w / 2 + 0.6);
    if (beam && eta > 0.3) x = beam.x + (beam.x > W / 2 ? -1 : 1) * (pad.w / 2 + 0.9);
    const dx = Math.max(-maxV * DT, Math.min(maxV * DT, x - pad.x));
    sim.setPad(pad.x + dx);
    const shot = sim.shots.some((m) => !m.back && m.vy > 0 && (sim.padY - m.y) / m.vy < 0.09 && Math.abs(m.x - pad.x) < pad.w / 2);
    if ((ball && eta < 0.05 + (1 - skill) * 0.12 && rand() < 0.35 + 0.4 * skill) || shot) sim.press();
  };
}
