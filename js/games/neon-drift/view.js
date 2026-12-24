// Neon Drift picture: the original 3D road projection on a canvas that fills the stage, eight zones with their own
// light and roadside, gentle bends. Everything here is display only, the rules never read it.
import { t } from '../../i18n.js';
import { DISPLAY, SANS, clamp, fmt, sphere } from '../prism/kit.js';
import { FAR, LANE, PZ, ZONE, laneAt, posAt } from './rules.js';

const ROAD = 216; // half road width
const NEAR = 74; // nothing is drawn closer to the camera than this
const GAP = 260; // distance between roadside objects

// sky top, sky at the horizon, sun top and bottom, road, shoulder, ground, accent, block front top side, mover front top side
const Z = (name, scene, ...c) => ({ name, scene, c });
export const ZONES = [
  Z('Cyber', 'pylon', '#060f1c', '#14385a', '#5eead4', '#0284c7', '#0e1828', '#182840', '#070d18', '#5eead4', '#f43f5e', '#fda4af', '#9f1239', '#a78bfa', '#ddd6fe', '#5b21b6'),
  Z('Sunset', 'tower', '#1a0924', '#6b1f45', '#fde047', '#f43f5e', '#1a1126', '#2b1a3d', '#10071a', '#f472b6', '#fb923c', '#fed7aa', '#9a3412', '#38bdf8', '#bae6fd', '#0369a1'),
  Z('Volt', 'arch', '#111508', '#4a3d10', '#fef08a', '#eab308', '#18180f', '#29281a', '#0c0d06', '#fbbf24', '#f43f5e', '#fda4af', '#881337', '#2dd4bf', '#99f6e4', '#115e59'),
  Z('Redline', 'tower', '#1a0609', '#5a1220', '#fb7185', '#991b1b', '#1b0d12', '#30151d', '#0f0507', '#38bdf8', '#facc15', '#fef08a', '#a16207', '#c084fc', '#e9d5ff', '#6b21a8'),
  Z('Abyss', 'crystal', '#02131a', '#06494f', '#a7f3d0', '#0e7490', '#08191d', '#0f2c31', '#031014', '#34d399', '#fb7185', '#fecdd3', '#9f1239', '#fbbf24', '#fde68a', '#92400e'),
  Z('Polar', 'crystal', '#0a1330', '#3a5a94', '#f0f9ff', '#7dd3fc', '#131d33', '#22304f', '#0a1122', '#bae6fd', '#f97316', '#fdba74', '#9a3412', '#818cf8', '#c7d2fe', '#3730a3'),
  Z('Ultra', 'hoop', '#0f0526', '#41167a', '#f0abfc', '#7c3aed', '#150d28', '#251642', '#0b0618', '#c084fc', '#34d399', '#a7f3d0', '#065f46', '#fbbf24', '#fef3c7', '#92400e'),
  Z('Nova', 'arch', '#1c0d04', '#7a3510', '#fff7ed', '#f97316', '#1c130d', '#33211a', '#120a05', '#fdba74', '#22d3ee', '#a5f3fc', '#155e75', '#f472b6', '#fbcfe8', '#9d174d'),
];
const KEYS = ['skyTop', 'skyBot', 'sunTop', 'sunBot', 'road', 'shoulder', 'ground', 'accent', 'wall', 'wallTop', 'wallSide', 'mover', 'moverTop', 'moverSide'];
const RGB = ZONES.map((z) => z.c.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
const css = ([r, g, b], a) => (a === undefined ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`);
const mixRgb = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** The colours of the running zone, blended while a new one begins. */
function palette(zone, t) {
  const to = RGB[(zone - 1) % ZONES.length];
  const from = RGB[Math.max(0, zone - 2) % ZONES.length];
  const out = {};
  KEYS.forEach((k, i) => { out[k] = t < 1 ? mixRgb(from[i], to[i], t) : to[i]; });
  return out;
}
const noise = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export function createView(stage, quiet) {
  const { ctx } = stage;
  const v = { W: 740, H: 460, portrait: false, k: 1, u: 1 };
  let F = 305;
  let CAM = 138;
  let HY = 136;
  let follow = 0.35;
  let camX = 0;
  let zoom = 0; // eased wide angle while boosting
  let bend = 0;
  let turn = 0; // how far the horizon has moved with the bends
  let stars = [];
  let particles = [];
  let shake = 0;
  let time = 0;
  let zoneT = 1;

  function layout() {
    const { w, h } = stage;
    v.portrait = h > w * 1.15;
    v.W = v.portrait ? 400 : (460 * w) / h;
    v.H = v.portrait ? (400 * h) / w : 460;
    v.k = w / v.W;
    v.u = clamp(1 / v.k, 0.6, 1.5);
    HY = v.portrait ? Math.round(v.H * 0.3) : 142;
    F = v.portrait ? 200 : 305;
    CAM = v.portrait ? 250 : 138;
    follow = v.portrait ? 0.06 : 0.35;
    stars = Array.from({ length: 70 }, (_, i) => ({ x: noise(i + 1), y: noise(i + 99) ** 1.2, r: 0.7 + noise(i + 7) * 1.4, a: 0.2 + noise(i + 3) * 0.65 }));
  }

  /** Road coordinates (x across, y up, z away from the camera) to the canvas. */
  function P(x, y, z) {
    const d = Math.max(NEAR, z);
    const s = F * (1 + zoom) / d;
    return { x: v.W / 2 + (x - camX + bend * d * d) * s, y: HY + (CAM - y) * s, s };
  }
  function poly(points, fill, stroke, width = 1) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  /** A block with front, top and the side that can be seen. Long ones follow the bend in slices. */
  function box(x0, x1, y0, y1, z0, depth, front, top, side, edge) {
    const zEnd = z0 + depth;
    const slices = Math.max(1, Math.round(depth / 240));
    for (let i = slices - 1; i >= 0; i--) {
      const a = Math.max(NEAR, z0 + (depth * i) / slices);
      const b = z0 + (depth * (i + 1)) / slices;
      if (b <= NEAR) continue;
      const [fbl, fbr, ftr, ftl] = [P(x0, y0, a), P(x1, y0, a), P(x1, y1, a), P(x0, y1, a)];
      const [bbl, bbr, btr, btl] = [P(x0, y0, b), P(x1, y0, b), P(x1, y1, b), P(x0, y1, b)];
      if (ftr.x < bbr.x) poly([fbr, bbr, btr, ftr], css(side));
      if (ftl.x > bbl.x) poly([bbl, fbl, ftl, btl], css(side));
      if (y1 < CAM) poly([btl, btr, ftr, ftl], css(slices > 1 && i % 2 ? mixRgb(top, side, 0.3) : top));
      if (i || z0 < NEAR) continue;
      const g = ctx.createLinearGradient(0, ftl.y, 0, fbl.y);
      g.addColorStop(0, css(front));
      g.addColorStop(1, css(mixRgb(front, side, 0.85)));
      poly([fbl, fbr, ftr, ftl], g);
    }
    if (edge && z0 >= NEAR && zEnd > NEAR) {
      const l = P(x0, y1, z0);
      const r = P(x1, y1, z0);
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(0.8, 2.6 * l.s);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
    }
  }

  function light(x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(color, a));
    g.addColorStop(0.35, css(color, a * 0.4));
    g.addColorStop(1, css(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function sky(p) {
    const { W } = v;
    const g = ctx.createLinearGradient(0, -20, 0, HY + 4);
    g.addColorStop(0, css(p.skyTop));
    g.addColorStop(0.65, css(mixRgb(p.skyTop, p.skyBot, 0.6)));
    g.addColorStop(1, css(p.skyBot));
    ctx.fillStyle = g;
    ctx.fillRect(-60, -60, W + 120, HY + 64);
    ctx.fillStyle = '#f8fafc';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillRect((((s.x * W + turn * 0.5 - camX * 0.08) % W) + W) % W, s.y * (HY - 6), s.r, s.r);
    }
    ctx.globalAlpha = 1;
    const sx = W / 2 + turn - camX * 0.12;
    const R = v.portrait ? 58 : 66;
    light(sx, HY - 8, R * 3.6, p.sunBot, 0.55);
    const sg = ctx.createLinearGradient(0, HY - R, 0, HY);
    sg.addColorStop(0, css(p.sunTop));
    sg.addColorStop(1, css(p.sunBot));
    ctx.fillStyle = sg;
    // slices of the setting sun get thicker towards the horizon
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const y0 = i ? -R * (0.46 - i * 0.083) + i * 0.8 : -R;
      const y1 = i < 5 ? -R * (0.46 - (i + 1) * 0.083) : 0;
      const a0 = Math.asin(clamp(y0 / R, -1, 1));
      const a1 = Math.asin(clamp(y1 / R, -1, 1));
      ctx.moveTo(sx + Math.cos(a0) * R, HY + y0);
      ctx.arc(sx, HY, R, a0, a1);
      ctx.arc(sx, HY, R, Math.PI - a1, Math.PI - a0);
      ctx.closePath();
    }
    ctx.fill();
    for (const [n, amp, shade, drift] of [[3, 40, 0.42, 0.7], [9, 24, 0.12, 0.85]]) {
      ctx.fillStyle = css(mixRgb(p.ground, p.skyBot, shade));
      ctx.beginPath();
      ctx.moveTo(-60, HY + 3);
      for (let i = -2; i < 22; i++) {
        const x = i * 62 + (turn * drift) % 62;
        const at = i - Math.floor((turn * drift) / 62);
        ctx.lineTo(x, HY + 2 - amp * noise(at * n) - (at % 2 ? 7 : 0));
      }
      ctx.lineTo(W + 80, HY + 3);
      ctx.fill();
    }
  }

  const DEPTHS = Array.from({ length: 26 }, (_, i) => NEAR * (FAR / NEAR) ** (i / 25));
  function strip(x0, x1, y, fill) {
    ctx.beginPath();
    DEPTHS.forEach((z, i) => { const q = P(x0, y, z); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    for (let i = DEPTHS.length - 1; i >= 0; i--) { const q = P(x1, y, DEPTHS[i]); ctx.lineTo(q.x, q.y); }
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function road(p, pos) {
    const { W, H } = v;
    const g = ctx.createLinearGradient(0, HY, 0, H);
    g.addColorStop(0, css(mixRgb(p.ground, p.skyBot, 0.55)));
    g.addColorStop(0.22, css(p.ground));
    g.addColorStop(1, css(mixRgb(p.ground, [0, 0, 0], 0.35)));
    ctx.fillStyle = g;
    ctx.fillRect(-60, HY, W + 120, H - HY + 60);
    // grid on the ground beside the road
    ctx.strokeStyle = css(p.accent, 0.1);
    ctx.lineWidth = 1;
    ctx.beginPath();
    const offset = pos % 180;
    for (let z = 180 - offset + PZ - 180; z < FAR; z += 180) {
      if (z < NEAR) continue;
      const a = P(-1600, 0, z);
      const b = P(1600, 0, z);
      ctx.moveTo(Math.max(-60, a.x), a.y);
      ctx.lineTo(Math.min(W + 60, b.x), b.y);
    }
    ctx.stroke();

    strip(-ROAD - 26, ROAD + 26, 0, css(p.shoulder));
    const rg = ctx.createLinearGradient(0, HY, 0, H);
    rg.addColorStop(0, css(mixRgb(p.road, p.skyBot, 0.6)));
    rg.addColorStop(0.3, css(mixRgb(p.road, p.skyBot, 0.1)));
    rg.addColorStop(1, css(p.road));
    strip(-ROAD, ROAD, 0, rg);
    // the low sun mirrored on the wet surface
    ctx.globalCompositeOperation = 'lighter';
    const mirror = ctx.createLinearGradient(0, HY, 0, HY + (H - HY) * 0.75);
    mirror.addColorStop(0, css(p.sunBot, 0.4));
    mirror.addColorStop(0.35, css(p.sunBot, 0.09));
    mirror.addColorStop(1, css(p.sunBot, 0));
    strip(-70, 70, 0, mirror);
    ctx.globalCompositeOperation = 'source-over';

    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let z = PZ - offset; z < FAR; z += 180) {
      if (z < NEAR) continue;
      const a = P(-ROAD, 0, z);
      const b = P(ROAD, 0, z);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    for (let z = PZ - offset; z < FAR * 0.8; z += 180) {
      const z0 = Math.max(NEAR, z);
      const z1 = z + 84;
      if (z1 <= z0) continue;
      for (const x of [-LANE / 2, LANE / 2]) {
        const [a, b, c, d] = [P(x - 2, 0, z0), P(x + 2, 0, z0), P(x + 2, 0, z1), P(x - 2, 0, z1)];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
      }
    }
    ctx.fill();

    for (const side of [-1, 1]) {
      const e = side * ROAD;
      ctx.globalCompositeOperation = 'lighter';
      strip(e - side * 34, e, 0, css(p.accent, 0.13));
      strip(e, e + side * 20, 0, css(p.accent, 0.2));
      ctx.globalCompositeOperation = 'source-over';
      strip(e, e + side * 7, 9, css(p.accent));
      strip(e + side * 2, e + side * 4.5, 10, 'rgba(255,255,255,0.75)');
    }
  }

  /* ---- Roadside ---- */

  const zoneAt = (s) => { let n = 1; while (posAt(n * ZONE) <= s) n += 1; return n; };
  const known = new Map(); // object number -> zone, looked up once
  function sceneryAt(n) {
    if (!known.has(n)) {
      if (known.size > 200) known.clear();
      known.set(n, zoneAt(n * GAP));
    }
    return known.get(n);
  }
  function scenery(n, z, p) {
    const { scene } = ZONES[(sceneryAt(n) - 1) % ZONES.length];
    const seen = clamp((FAR - z) / 900, 0, 1);
    ctx.globalAlpha = seen;
    const dark = mixRgb(p.shoulder, p.ground, 0.4);
    if ((scene === 'arch' && n % 4 === 0) || (scene === 'hoop' && n % 5 === 0)) {
      const wide = ROAD + 46;
      const high = 250;
      if (z < NEAR + 6) return;
      const pts = scene === 'arch'
        ? [[-wide, 0], [-wide, high * 0.72], [-wide * 0.72, high], [wide * 0.72, high], [wide, high * 0.72], [wide, 0]]
        : Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1 - i / 16); return [Math.cos(a) * wide * 1.08, Math.sin(a) * high * 1.1]; });
      const path = pts.map(([x, y]) => P(x, y, z));
      const draw = (color, w) => {
        ctx.beginPath();
        path.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.8, w * path[0].s);
        ctx.stroke();
      };
      ctx.lineJoin = 'round';
      draw(css(dark), 30);
      draw(css(p.accent, 0.25), 20);
      draw(css(p.accent), 6);
      return;
    }
    for (const side of [-1, 1]) {
      const r = noise(n * 2 + side);
      const r2 = noise(n * 5 + side * 3);
      if (scene === 'tower') {
        const x = side * (ROAD + 110 + r * 330);
        const half = 34 + r2 * 34;
        const high = 90 + r * r2 * 460 + r2 * 60;
        box(x - half, x + half, 0, high, z, 90, mixRgb(dark, p.skyBot, 0.25), mixRgb(dark, p.skyBot, 0.4), mixRgb(dark, [0, 0, 0], 0.3));
        if (z < NEAR + 30 || z > 2500) continue;
        ctx.fillStyle = css(p.accent, 0.55);
        for (let y = 24; y < high - 14; y += 26) for (let i = 0; i < 4; i++) {
          if (noise(n * 31 + y + i * 7 + side) < 0.55) continue;
          const a = P(x - half + 8 + (i * (half * 2 - 16)) / 4, y + 9, z);
          ctx.fillRect(a.x, a.y, ((half * 2 - 16) / 4 - 5) * a.s, 8 * a.s);
        }
      } else if (scene === 'crystal') {
        for (let i = 0; i < 3; i++) {
          const q = noise(n * 11 + i * 5 + side);
          const x = side * (ROAD + 74 + r * 190 + i * 38);
          const high = 60 + q * 200;
          const w = 14 + q * 16;
          const lean = (q - 0.5) * 50;
          const [a, b, c, top] = [P(x - w, 0, z), P(x + w * 0.3, 0, z - 4), P(x + w, 0, z), P(x + lean, high, z)];
          poly([a, b, top], css(mixRgb(dark, p.accent, 0.55)));
          poly([b, c, top], css(mixRgb(dark, p.accent, 0.2)));
        }
      } else {
        const x = side * (ROAD + 50);
        const high = scene === 'pylon' ? 96 : 60;
        const a = P(x, 0, z);
        const b = P(x, high, z);
        if (z < NEAR + 4) continue;
        ctx.lineCap = 'round';
        ctx.strokeStyle = css(p.accent, 0.22);
        ctx.lineWidth = 15 * a.s;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = css(mixRgb(p.accent, [255, 255, 255], 0.25));
        ctx.lineWidth = Math.max(0.8, 4.4 * a.s);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }
  }

  /* ---- Things on the road ---- */

  function pad(x, z0, depth, p) {
    const w = LANE * 0.37;
    const a = Math.max(NEAR, z0);
    const b = z0 + depth;
    if (b <= a) return;
    const q = (dx, z) => P(x + dx, 0.5, z);
    poly([q(-w, a), q(w, a), q(w, b), q(-w, b)], 'rgba(34, 197, 246, 0.26)', css(p.accent), 1.4);
    ctx.fillStyle = '#d5f7ff';
    for (let i = 0; i < 3; i++) {
      const f = (i / 3 + time * 2.2) % 1;
      const z = z0 + depth * f * 0.8;
      if (z < NEAR) continue;
      const t = depth * 0.1;
      ctx.globalAlpha = 0.35 + f * 0.65;
      poly([q(-w * 0.7, z), q(0, z + t * 1.7), q(w * 0.7, z), q(w * 0.7, z + t), q(0, z + t * 2.7), q(-w * 0.7, z + t)], '#d5f7ff');
    }
    ctx.globalAlpha = 1;
  }

  function pickup(it, x, z) {
    if (z < NEAR) return;
    const q = P(x, 24 + Math.sin(time * 6 + it.s * 0.01) * 4, z);
    const f = P(x, 0, z);
    const shield = it.kind === 'shield';
    const r = Math.max(2, (shield ? 17 : 12.5) * q.s);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, r, r * 0.35, 0, 0, 7);
    ctx.fill();
    if (shield) {
      light(q.x, q.y, r * 2.6, [56, 189, 248], 0.5);
      sphere(ctx, q.x, q.y, r, '#38bdf8', 0);
      ctx.strokeStyle = '#e0f4fe';
      ctx.lineWidth = Math.max(1, 2 * q.s);
      ctx.beginPath();
      ctx.arc(q.x, q.y, r * 1.38, 0, 7);
      ctx.stroke();
      return;
    }
    // a turning coin
    const w = Math.abs(Math.cos(time * 4 + it.s * 0.004)) * 0.85 + 0.15;
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(q.x + r * 0.14, q.y, r * w, r, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, r * w, r, 0, 0, 7);
    ctx.fill();
    if (r > 4) {
      ctx.strokeStyle = '#fff1b8';
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, r * w * 0.66, r * 0.66, 0, 0, 7);
      ctx.stroke();
    }
  }

  function block(it, z, ahead, p) {
    const mover = it.kind === 'mover';
    const lane = laneAt(it, ahead);
    const x = lane * LANE;
    const half = mover ? 45 : 50;
    const [front, top, side] = mover ? [p.mover, p.moverTop, p.moverSide] : [p.wall, p.wallTop, p.wallSide];
    const sh = [P(x - half - 8, 0, z - 6), P(x + half + 8, 0, z - 6), P(x + half + 8, 0, z + it.depth + 8), P(x - half - 8, 0, z + it.depth + 8)];
    if (it.depth < 200) poly(sh, 'rgba(0,0,0,0.45)');
    const dir = Math.sign(it.lane - it.from);
    if (mover && Math.abs(lane - it.lane) > 0.02 && z > NEAR) {
      // where it is going: a marked place and arrows on the road
      const tx = it.lane * LANE;
      const f = [P(tx - half, 0.4, z), P(tx + half, 0.4, z), P(tx + half, 0.4, z + it.depth), P(tx - half, 0.4, z + it.depth)];
      poly(f, css(front, 0.28), css(top), 1.5);
    }
    const long = it.depth > 200;
    box(x - half, x + half, 0, it.h, z, it.depth, front, long ? mixRgb(front, side, 0.35) : top, side, css(mixRgb(top, [255, 255, 255], 0.5)));
    if (long) {
      // light strip along the inner edges of a long wall
      for (const e of [x - half, x + half - 6]) {
        ctx.fillStyle = css(top);
        ctx.beginPath();
        const n = Math.max(2, Math.ceil(it.depth / 160));
        const zs = Array.from({ length: n + 1 }, (_, i) => Math.max(NEAR, z + (it.depth * i) / n));
        zs.forEach((q, i) => { const c = P(e, it.h + 1, q); if (i) ctx.lineTo(c.x, c.y); else ctx.moveTo(c.x, c.y); });
        for (let i = n; i >= 0; i--) { const c = P(e + 6, it.h + 1, zs[i]); ctx.lineTo(c.x, c.y); }
        ctx.fill();
      }
    }
    if (z < NEAR) return;
    const a = P(x - half, it.h, z);
    const b = P(x + half, 0, z);
    const w = b.x - a.x;
    const h = b.y - a.y;
    if (w < 12) return;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    if (mover) {
      // arrows show the direction, also after the block has settled
      for (let i = 0; i < 3; i++) {
        const cx = a.x + w * (0.25 + i * 0.25);
        const cy = a.y + h * 0.5;
        const s = h * 0.2 * dir;
        ctx.beginPath();
        ctx.moveTo(cx - s, cy - h * 0.24);
        ctx.lineTo(cx, cy - h * 0.24);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy + h * 0.24);
        ctx.lineTo(cx - s, cy + h * 0.24);
        ctx.lineTo(cx, cy);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(12, 10, 20, 0.5)';
      ctx.fillRect(a.x + w * 0.1, a.y + h * 0.36, w * 0.8, h * 0.28);
      ctx.fillStyle = css(top, 0.95);
      for (let i = 0; i < 4; i++) {
        const sx = a.x + w * (0.13 + i * 0.2);
        ctx.beginPath();
        ctx.moveTo(sx, a.y + h * 0.64);
        ctx.lineTo(sx + w * 0.07, a.y + h * 0.36);
        ctx.lineTo(sx + w * 0.15, a.y + h * 0.36);
        ctx.lineTo(sx + w * 0.08, a.y + h * 0.64);
        ctx.fill();
      }
    }
  }

  /* ---- The craft: the original interceptor with a few more faces ---- */

  let tint = null;
  function craft(s, x, bank, p) {
    const cos = Math.cos(bank);
    const sin = Math.sin(bank);
    const fast = s.boost > 0 || s.dash > 0;
    const hover = 14 + Math.sin(time * 7.5) * 2.2 + (fast ? 4 : 0);
    const V = (lx, ly, lz) => P(x + lx * cos - ly * sin, hover + lx * sin + ly * cos, PZ + lz);
    ctx.globalCompositeOperation = 'lighter';
    const under = P(x, 0, PZ - 10);
    light(under.x, under.y, 92, fast ? [96, 165, 250] : p.accent, fast ? 0.42 : 0.24);
    ctx.globalCompositeOperation = 'source-over';
    poly([P(x, 0.3, PZ + 52), P(x + 36 * cos, 0.3, PZ - 18), P(x, 0.3, PZ - 8), P(x - 36 * cos, 0.3, PZ - 18)], 'rgba(0,0,0,0.5)');

    for (const side of [-1, 1]) {
      const n = V(side * 6.5, 2.5, -21);
      const t = V(side * 6.5, 2, fast ? -56 - Math.random() * 8 : -36 - Math.random() * 4);
      const g = ctx.createLinearGradient(n.x, n.y, t.x, t.y);
      g.addColorStop(0, fast ? 'rgba(186,230,253,0.95)' : css(p.accent, 0.9));
      g.addColorStop(1, fast ? 'rgba(56,189,248,0)' : css(p.accent, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = fast ? 10 : 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    const hull = tint || (fast ? [186, 170, 255] : [122, 240, 222]);
    const shade = (f) => css(mixRgb(f > 1 ? hull : [10, 18, 32], f > 1 ? [255, 255, 255] : hull, f > 1 ? f - 1 : f));
    const nose = V(0, 1, 56);
    const wing = (d) => {
      const lit = clamp(0.8 - d * bank * 0.75, 0.35, 1.2);
      const root = V(d * 10, 4, 18);
      const tip = V(d * 39, -2, -22);
      const rear = V(d * 14, 1, -18);
      const mid = V(d * 17, 5, -10);
      poly([nose, root, tip, rear], shade(lit * 0.82));
      poly([root, tip, mid], shade(lit));
      poly([nose, V(d * 9, 5, 6), V(d * 9, 9, -20), root], shade(lit * 1.1));
      poly([tip, V(d * 39, 9, -26), V(d * 31, -1, -12)], shade(lit * 0.65)); // fin
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(nose.x, nose.y);
      ctx.lineTo(root.x, root.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    };
    poly([nose, V(10, 4, 18), V(15, 1, -18), V(9, 9, -20), V(-9, 9, -20), V(-15, 1, -18), V(-10, 4, 18)], shade(0.62));
    if (bank >= 0) { wing(1); wing(-1); } else { wing(-1); wing(1); }
    poly([V(0, 7, 32), V(9, 6, 6), V(0, 14, -6), V(-9, 6, 6)], '#0b1424', css(p.accent), 1.2);
    poly([V(-1, 8, 24), V(1.5, 8, 24), V(1, 13, 0), V(-2, 13, 0)], 'rgba(255,255,255,0.35)');
    poly([V(-11, -3, -20), V(11, -3, -20), V(9, 9, -20), V(-9, 9, -20)], '#1e293b', 'rgba(255,255,255,0.25)');
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) { const n = V(side * 6.5, 2.5, -21); light(n.x, n.y, fast ? 17 : 12, fast ? [125, 211, 252] : p.accent, 0.9); sphere(ctx, n.x, n.y, 3.4, '#ffffff', 0); }
    ctx.globalCompositeOperation = 'source-over';

    const c = V(0, 4, 6);
    if (s.ram > 0 && !s.dead) {
      // dashed ring as long as blocks can be rammed, blinking when it is about to end
      const ending = s.boost <= 0.3 && s.dash <= 0;
      if (!ending || Math.sin(time * 34) > -0.2) {
        ctx.strokeStyle = 'rgba(241,245,249,0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([9, 7]);
        ctx.lineDashOffset = -time * 60;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, v.portrait ? 54 : 68, v.portrait ? 32 : 37, 0, 0, 7);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (s.shield) {
      ctx.strokeStyle = 'rgba(125,211,252,0.95)';
      ctx.fillStyle = 'rgba(56,189,248,0.13)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, v.portrait ? 48 : 60, v.portrait ? 27 : 32, bank * 0.4, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
  }

  /**
   * The others: a coloured outline of the same craft, drawn before everything on the road so that it never hides a block.
   * g: { id, pos, x, bank, color, alpha, fast, dead, gone }. Leaves the places for the names in v.marks.
   */
  function ghosts(list, pos) {
    v.marks = [];
    const M = ctx.getTransform();
    const css1 = (q) => [(M.a * q.x + M.c * q.y + M.e) / stage.dpr, (M.b * q.x + M.d * q.y + M.f) / stage.dpr];
    v.sky = css1({ x: v.W / 2, y: HY })[1]; // the horizon, names of distant ones stay above it and never cover a block
    for (const g of [...list].sort((a, b) => b.pos - a.pos)) {
      const d = g.pos - pos;
      const z = PZ + d;
      const mark = (q, more) => { const [x, y] = css1(q); v.marks.push({ id: g.id, x, y, d, alpha: g.alpha, ...more }); };
      if (z < NEAR + 24) { if (!g.dead) mark({ x: v.W / 2 + (g.x - camX) * 0.9, y: v.H }, { out: 'behind' }); continue; }
      if (z > FAR * 0.86) { if (!g.dead) mark({ x: v.W / 2, y: HY }, { out: 'ahead' }); continue; }
      if (g.alpha <= 0) continue;
      const rgb = [1, 3, 5].map((i) => parseInt(g.color.slice(i, i + 2), 16));
      if (g.dead) {
        // a ring that runs out where it crashed
        const q = P(g.x, 18, z);
        ctx.globalAlpha = g.alpha;
        ctx.strokeStyle = g.color;
        ctx.lineWidth = Math.max(1, 5 * q.s);
        ctx.beginPath();
        ctx.arc(q.x, q.y, (18 + g.gone * 70) * q.s, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
        mark(P(g.x, 74, z));
        continue;
      }
      const cos = Math.cos(g.bank);
      const sin = Math.sin(g.bank);
      const hover = 14 + Math.sin(time * 7.5 + g.x) * 2.2;
      const V = (lx, ly, lz) => P(g.x + lx * cos - ly * sin, hover + lx * sin + ly * cos, z + lz);
      const c = V(0, 4, 0);
      ctx.globalAlpha = g.alpha;
      ctx.globalCompositeOperation = 'lighter';
      const under = P(g.x, 0, z - 8);
      light(under.x, under.y, Math.max(7, 74 * under.s), rgb, g.fast ? 0.5 : 0.32);
      ctx.globalCompositeOperation = 'source-over';
      for (const side of [-1, 1]) {
        const n = V(side * 6.5, 2.5, -21);
        const e = V(side * 6.5, 2, g.fast ? -58 : -36);
        ctx.strokeStyle = css(rgb, 0.75);
        ctx.lineWidth = Math.max(1, (g.fast ? 9 : 6) * n.s);
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
      }
      const hull = [V(0, 1, 56), V(10, 4, 18), V(39, -2, -22), V(17, 5, -10), V(12, 7, -20), V(-12, 7, -20), V(-17, 5, -10), V(-39, -2, -22), V(-10, 4, 18)];
      ctx.lineJoin = 'round';
      poly(hull, css(rgb, 0.34), css(rgb, 0.95), Math.max(1, 1.9 * Math.min(1, c.s * 1.2)));
      poly([V(0, 7, 32), V(9, 6, 6), V(0, 14, -6), V(-9, 6, 6)], css(rgb, 0.45));
      if (g.shield) { ctx.strokeStyle = css(rgb, 0.8); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(c.x, c.y, 50 * c.s, 28 * c.s, 0, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
      const top = V(0, 0, 0);
      mark({ x: top.x, y: top.y - Math.max(9, 36 * top.s) }, {});
    }
  }

  /* ---- Frame ---- */

  /** watch: colour of the racer whose run is shown, '' for the own one. */
  function draw(s, alpha, dt, { running, banner, hud, others = null, watch = '' }) {
    tint = watch ? [1, 3, 5].map((i) => parseInt(watch.slice(i, i + 2), 16)) : null;
    const { W, H } = v;
    if (dt > 0) {
      time += dt;
      shake = Math.max(0, shake - dt * 28);
      zoneT = Math.min(1, zoneT + dt / 1.6);
      const target = s.boost > 0 || s.dash > 0 ? -0.09 : 0;
      zoom += (target - zoom) * Math.min(1, dt * 9);
      // bends are a pure picture effect: slow waves along the road
      const want = Math.sin(s.pos / 5200) * 0.75 + Math.sin(s.pos / 2900 + 1.7) * 0.45;
      const strength = clamp((s.pos - 1500) / 4000, 0, 1) * 1.15e-4;
      bend = want * strength;
      if (running) turn -= bend * s.speed * dt * 60;
      for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
      particles = particles.filter((q) => q.life > 0);
    }
    const p = palette(s.zone, zoneT);
    const x = s.px + (s.x - s.px) * alpha;
    const bank = s.pbank + (s.bank - s.pbank) * alpha;
    const pos = s.ppos === undefined ? s.pos : s.ppos + (s.pos - s.ppos) * alpha;
    camX = x * follow;
    const k = v.k * stage.dpr;
    const sh = quiet ? 0 : shake;
    ctx.setTransform(k, 0, 0, k, (Math.random() - 0.5) * sh * k, (Math.random() - 0.5) * sh * k);
    ctx.save();
    ctx.translate(W / 2, HY);
    ctx.rotate(quiet ? 0 : -bank * 0.05);
    ctx.translate(-W / 2, -HY);
    sky(p);
    road(p, pos);
    if (others) ghosts(others, pos);

    // far to near: roadside, blocks, pickups and the craft in between
    const queue = [];
    for (const it of s.items) {
      if (it.gone) continue;
      const ahead = it.s - pos;
      if (ahead > FAR - PZ) break;
      const z = ahead + PZ;
      if (z + it.depth > NEAR) queue.push({ z: it.kind === 'pad' ? z + 400 : z, at: z, it, ahead });
    }
    for (let n = Math.ceil((pos - PZ + NEAR) / GAP); (n * GAP - pos) + PZ < FAR; n++) if (n > 0) queue.push({ z: n * GAP - pos + PZ, n });
    queue.push({ z: PZ, me: true });
    queue.sort((a, b) => b.z - a.z);
    for (const q of queue) {
      if (q.me) { if (!s.dead) craft(s, x, bank, p); continue; }
      if (q.n) { scenery(q.n, q.z, p); ctx.globalAlpha = 1; continue; }
      // far things come out of the haze; a block that has been passed fades before it fills the screen
      ctx.globalAlpha = clamp((FAR - q.at) / 600, 0, 1) * (q.it.depth < 200 && q.it.kind !== 'pad' ? clamp((q.at - 15) / 110, 0, 1) : 1);
      if (ctx.globalAlpha <= 0) continue;
      if (q.it.kind === 'pad') pad(q.it.lane * LANE, q.at, q.it.depth, p);
      else if (q.it.kind === 'wall' || q.it.kind === 'mover') block(q.it, q.at, q.ahead, p);
      else pickup(q.it, q.it.lane * LANE, q.at);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if ((s.boost > 0 || s.dash > 0) && !quiet && !s.dead) {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = noise(i * 3 + Math.floor(time * 24)) * Math.PI * 2;
        const r = W * (0.33 + noise(i + time) * 0.25);
        ctx.moveTo(W / 2 + Math.cos(a) * r, HY + 60 + Math.sin(a) * r * 0.7);
        ctx.lineTo(W / 2 + Math.cos(a) * r * 1.25, HY + 60 + Math.sin(a) * r * 0.88);
      }
      ctx.stroke();
    }
    for (const q of particles) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - 2, q.y - 2, 4.2, 4.2);
    }
    ctx.globalAlpha = 1;
    // darker top edge so the readings stay legible over any sky
    const shadeTop = ctx.createLinearGradient(0, 0, 0, 74);
    shadeTop.addColorStop(0, 'rgba(4,6,12,0.5)');
    shadeTop.addColorStop(1, 'rgba(4,6,12,0)');
    ctx.fillStyle = shadeTop;
    ctx.fillRect(-20, -20, W + 40, 94);
    if (hud) readings(s, p, banner, watch);
  }

  function dashBar(s, p, m, y) {
    const { u } = v;
    const ready = 1 - Math.min(1, s.cool / 1.85);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.roundRect(m, y + 15 * u, 118 * u, 6 * u, 3 * u);
    ctx.fill();
    ctx.fillStyle = ready >= 1 ? css(p.accent) : '#94a3b8';
    ctx.beginPath();
    ctx.roundRect(m, y + 15 * u, Math.max(6 * u, 118 * u * ready), 6 * u, 3 * u);
    ctx.fill();
    ctx.fillStyle = '#e6eaf2';
    ctx.font = `600 ${14 * u}px ${SANS}`;
    ctx.fillText(t(ready >= 1 ? 'Dash bereit' : 'Dash lädt'), m + 126 * u, y + 18.5 * u);
  }

  function readings(s, p, banner, watch) {
    const { W, u } = v;
    const y = 24 * u;
    const m = 16 * u;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f6fb';
    ctx.font = `700 ${17 * u}px ${SANS}`;
    const head = `Zone ${s.zone}`;
    ctx.fillText(head, m, y);
    const x = m + ctx.measureText(head).width + 8 * u;
    ctx.fillStyle = '#cbd3e1';
    ctx.font = `500 ${17 * u}px ${SANS}`;
    const name = ZONES[(s.zone - 1) % ZONES.length].name;
    ctx.fillText(name, x, y);
    if (s.combo > 1) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = `800 ${19 * u}px ${DISPLAY}`;
      ctx.fillText(`×${s.combo}`, x + (ctx.measureText(name).width) + 6 * u, y);
    }
    if (!watch) dashBar(s, p, m, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4f6fb';
    ctx.font = `700 ${19 * u}px ${DISPLAY}`;
    ctx.fillText(`${fmt(s.speed * 0.28)} km/h`, W - m, y);
    const extra = [s.shield && t('Schild'), s.boost > 0 && t('Boost')].filter(Boolean).join(' · ');
    if (extra) {
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `600 ${15 * u}px ${SANS}`;
      ctx.fillText(extra, W - m, y + 20 * u);
    }
    if (banner > 0 && !s.dead) {
      ctx.globalAlpha = Math.min(1, banner * 2.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${(v.portrait ? 38 : 44) * Math.min(1.2, u)}px ${DISPLAY}`;
      ctx.fillText(name, W / 2, HY * (v.portrait ? 0.5 : 0.25));
      ctx.fillStyle = css(mixRgb(p.accent, [255, 255, 255], 0.3));
      ctx.font = `600 ${16 * u}px ${SANS}`;
      ctx.fillText(s.zone === 1 ? 'Zone 1' : t('Zone {n}, mehr Tempo', { n: s.zone }), W / 2, HY * (v.portrait ? 0.5 : 0.25) + 28 * Math.min(1.2, u));
      ctx.globalAlpha = 1;
    }
  }

  return {
    v, layout, draw,
    shake(n) { shake = Math.max(shake, n); },
    newZone() { zoneT = 0; },
    reset() { particles = []; shake = 0; zoneT = 1; turn = 0; bend = 0; zoom = 0; known.clear(); },
    burst(s, color, n, up = 0) {
      const q = P(s.x, 20, PZ);
      for (let i = 0; i < (quiet ? n / 3 : n); i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 250;
        const life = 0.36 + Math.random() * 0.15;
        particles.push({ x: q.x, y: q.y - up, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color });
      }
    },
  };
}
