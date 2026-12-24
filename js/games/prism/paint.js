// Prism Breaker: the blocks, drawn the same way alone and together.
import { SANS, bevel } from './kit.js';

/** A block of w x h on its own canvas, two units of room around it and six below. k = pixels per unit. */
export function brickSprite(b, w, h, k) {
  const c = document.createElement('canvas');
  c.width = Math.ceil((w + 4) * k);
  c.height = Math.ceil((h + 8) * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.translate(2, 2);
  bevel(g, 0, 0, w, h, b.color, 4.5, 3.5);
  if (b.type === 'tnt') {
    const inset = w > 48 ? 10 : 3;
    g.fillStyle = 'rgba(10, 12, 18, 0.82)';
    g.beginPath();
    g.roundRect(inset, 4, w - inset * 2, h - 8, 3);
    g.fill();
    g.fillStyle = '#fde047';
    g.font = `800 ${Math.min(h - 10, (w - inset * 2) * 0.5, 14)}px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TNT', w / 2, h / 2 + 0.5);
  } else if (b.type === 'steel') {
    g.fillStyle = 'rgba(255, 255, 255, 0.07)';
    for (let x = 10; x < w - 12; x += 9) { g.beginPath(); g.moveTo(x + 4, 3); g.lineTo(x + 8, 3); g.lineTo(x + 4, h - 3); g.lineTo(x, h - 3); g.fill(); }
    g.fillStyle = '#cbd5e1';
    for (const [x, y] of [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]]) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  }
  return c;
}

export function cracks(ctx, b, x, y, w = b.w, h = b.h) {
  const dmg = b.maxHp - b.hp;
  if (dmg <= 0 || b.type !== 'normal') return;
  const k = Math.min(1, w / 50);
  const cx = x + w * (0.38 + (b.seed % 5) * 0.06);
  const cy = y + h * 0.5;
  const line = (pts) => pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.strokeStyle = 'rgba(9, 13, 20, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  line([[cx - 10 * k, y + 2], [cx - 3 * k, cy - 1], [cx + 4 * k, cy + 3], [cx + 9 * k, y + h - 2]]);
  if (dmg >= 2) {
    line([[cx - 3 * k, cy - 1], [cx - 13 * k, y + h - 3]]);
    line([[cx + 4 * k, cy + 3], [cx + 14 * k, y + 4]]);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  line([[cx - 9 * k, y + 2], [cx - 2 * k, cy - 1], [cx + 5 * k, cy + 3]]);
  ctx.stroke();
}
