// Everything with a face: wooden dolls (players), tin toys (enemies) and the toy guns.
// Local axes inside a frame: -z is forward, +x is right, y is up. Sizes in metres.
import { C } from './karten.js';

export const PLAYER_COLORS = [C.orange, C.teal, C.yellow, C.red, C.leaf, [0.35, 0.47, 0.86], [0.93, 0.47, 0.62], [0.55, 0.36, 0.24]];
export const TEAM_COLORS = [C.orange, C.teal];
export const ENEMY_COLOR = [[0.74, 0.27, 0.2], [0.95, 0.66, 0.12], [0.36, 0.45, 0.62], [0.45, 0.33, 0.55], [0.86, 0.36, 0.42], [0.8, 0.16, 0.14]];
const TIN = [0.72, 0.74, 0.74];
const WHITE = [1, 1, 1];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Every seat has its own hat, so nobody has to tell players apart by colour alone.
const HATS = [
  (P, c) => { // paper boat
    P('cone', 0, 2.0, 0, 0.62, 0.42, 0.3, C.white); P('box', 0, 1.86, 0, 0.66, 0.12, 0.36, C.white); P('box', 0, 1.86, -0.19, 0.2, 0.09, 0.02, c);
  },
  (P, c) => { // bucket
    P('cyl', 0, 1.94, 0, 0.5, 0.34, 0.5, shade(c, 0.95)); P('cyl', 0, 1.8, 0, 0.6, 0.07, 0.6, C.cream); P('cyl', 0, 2.12, 0, 0.42, 0.04, 0.42, shade(c, 0.8));
  },
  (P) => { // crown
    P('cyl', 0, 1.88, 0, 0.5, 0.16, 0.5, C.yellow);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; P('cone', Math.cos(a) * 0.2, 2.03, Math.sin(a) * 0.2, 0.13, 0.2, 0.13, C.yellow); }
    P('ball', 0, 1.89, -0.25, 0.09, 0.09, 0.05, C.red);
  },
  (P, c, t) => { // propeller cap
    P('ball', 0, 1.8, 0, 0.53, 0.36, 0.53, c); P('box', 0, 1.79, -0.3, 0.36, 0.04, 0.24, C.yellow);
    P('cyl', 0, 2.04, 0, 0.05, 0.16, 0.05, C.ink); P('box', 0, 2.12, 0, 0.62, 0.03, 0.1, C.teal, 0, 0, t * 9);
  },
  (P) => { // pirate
    P('box', 0, 1.86, 0, 0.78, 0.1, 0.42, C.ink); P('ball', 0, 1.92, 0.03, 0.56, 0.44, 0.34, C.ink); P('ball', 0, 1.97, -0.15, 0.13, 0.13, 0.05, C.white);
  },
  (P, c) => { // cooking pot
    P('cyl', 0, 1.93, 0, 0.54, 0.3, 0.54, TIN); P('cyl', 0, 1.79, 0, 0.58, 0.05, 0.58, shade(TIN, 0.8)); P('box', 0.44, 1.85, 0, 0.42, 0.06, 0.08, C.ink); P('cyl', 0, 1.95, 0, 0.55, 0.08, 0.55, c);
  },
  (P, c) => { // party hat
    P('cone', 0, 2.08, 0, 0.42, 0.58, 0.42, C.cream); P('cone', 0, 1.94, 0, 0.46, 0.32, 0.46, c); P('ball', 0, 2.38, 0, 0.14, 0.14, 0.14, C.yellow);
  },
  (P, c) => { // bobble hat
    P('ball', 0, 1.8, 0, 0.55, 0.52, 0.55, c); P('cyl', 0, 1.8, 0, 0.58, 0.12, 0.58, C.cream); P('ball', 0, 2.12, 0, 0.2, 0.2, 0.2, C.cream);
  },
];

function blaster(P, w, x, y, z, c, k = 1) {
  const q = (kind, a, b, d, sx, sy, sz, col, mat = 0) => P(kind, x + a * k, y + b * k, z + d * k, sx * k, sy * k, sz * k, col, mat);
  if (w === 0) {
    q('box', 0, 0, 0, 0.12, 0.17, 0.5, c); q('box', 0, 0.0, -0.36, 0.08, 0.09, 0.3, C.cream); q('ball', 0, 0.16, 0.02, 0.17, 0.17, 0.24, C.teal);
  } else if (w === 1) {
    q('box', 0, 0, 0.05, 0.1, 0.15, 0.5, C.teal); q('box', 0, 0.01, -0.5, 0.055, 0.055, 0.72, C.wood); q('box', 0, 0.15, 0, 0.08, 0.08, 0.34, C.yellow);
  } else {
    q('box', 0, 0, 0.04, 0.16, 0.18, 0.44, C.red); q('cone', 0, 0, -0.34, 0.3, 0.3, 0.3, C.yellow);
  }
}

/** Wooden doll: painted body, round head, hat by seat. */
export function drawDoll(V, e, t, opts = {}) {
  const c = e.hitFlash > 0 ? WHITE : e.color;
  const low = e.crouching ? 1 : 0;
  const lean = opts.lean || 0;
  V.frame(e.x, e.y - (opts.sink || 0), e.z, -e.yaw + (opts.spin || 0), lean, 0, opts.size || 1);
  const P = V.part;
  const s = Math.sin(e.walkPhase);
  const air = e.grounded === false;
  const swing = air ? 0.5 : s * 0.62;
  const hop = air ? 0 : Math.abs(Math.cos(e.walkPhase)) * 0.045;
  const y = hop - low * 0.5;
  const pants = shade(c, 0.62);
  for (const k of [-1, 1]) {
    const a = swing * k;
    P('cyl', k * 0.15, 0.34 - low * 0.14, -Math.sin(a) * 0.2, 0.2, 0.5 - low * 0.24, 0.2, pants, 0, a);
    P('box', k * 0.15, 0.08 + Math.max(0, -a * k) * 0.03, -Math.sin(a) * 0.38 - 0.04, 0.23, 0.16, 0.34, C.dark, 1);
  }
  P('cyl', 0, 0.92 + y, 0, 0.62, 0.66, 0.48, c);
  P('cyl', 0, 0.7 + y, 0, 0.64, 0.1, 0.5, C.cream);
  P('box', 0, 0.7 + y, -0.25, 0.14, 0.12, 0.04, C.yellow);
  P('ball', 0, 1.2 + y, 0, 0.6, 0.22, 0.46, c);
  if (opts.back) P('box', 0, 0.95 + y, 0.27, 0.36, 0.4, 0.16, opts.back);
  // Head follows the view a little
  const nod = Math.max(-0.5, Math.min(0.5, (e.pitch || 0) * 0.6));
  P('ball', 0, 1.56 + y, 0, 0.52, 0.54, 0.52, C.cream, 0, nod);
  const face = (kind, x, fy, z, w, h, d, col) => {
    const cy = Math.cos(nod), sy = Math.sin(nod);
    const dy = fy - 1.56;
    P(kind, x, 1.56 + y + dy * cy - z * sy, dy * sy + z * cy, w, h, d, col, 0, nod);
  };
  for (const k of [-1, 1]) {
    face('ball', k * 0.105, 1.6, -0.235, 0.085, 0.13, 0.06, C.ink);
    face('ball', k * 0.17, 1.49, -0.205, 0.1, 0.07, 0.05, C.pink);
  }
  face('ball', 0, 1.54, -0.265, 0.09, 0.08, 0.09, C.wood);
  const hat = HATS[(e.slot || 0) % HATS.length];
  hat((kind, x, hy, z, w, h, d, col, rx = 0, ry = 0, spin = 0) => P(kind, x, hy + y, z, w, h, d, col, 0, rx, ry || spin, 0), c, t);
  // Arms and toy gun, raised to where the doll aims
  const kick = (e.kick || 0) * 0.12;
  const up = Math.max(-0.7, Math.min(0.7, e.pitch || 0));
  const gy = 1.08 + y + up * 0.34;
  P('cyl', 0.3, 1.08 + y, -0.14 + kick, 0.15, 0.4, 0.15, c, 0, 1.15 + up);
  P('cyl', -0.26, 1.04 + y, -0.2 + kick, 0.15, 0.46, 0.15, c, 0, 1.2 + up, -0.5);
  P('ball', 0.27, gy, -0.36 + kick, 0.16, 0.16, 0.16, C.cream);
  P('ball', 0.05, gy, -0.5 + kick, 0.16, 0.16, 0.16, C.cream);
  blaster(P, e.weapon || 0, 0.2, gy + 0.05, -0.5 + kick, shade(c, 0.85));
}

/** Tin toys. b.ci is the kind, see GEGNER in kistenkampf.js. */
export function drawEnemy(V, b, t, sink = 0, spin = 0) {
  const flash = b.hitFlash > 0;
  const c = flash ? WHITE : ENEMY_COLOR[b.ci] || ENEMY_COLOR[0];
  const tin = flash ? WHITE : TIN;
  const P = V.part;
  const walk = b.walkPhase;
  const swing = Math.sin(walk) * 0.5;
  const glow = b.charge > 0 ? [1, 0.45 + b.charge * 0.45, 0.15] : C.yellow;
  const key = (y, z, k = 1) => { // the wind-up key turns while the toy runs
    P('cyl', 0, y, z + 0.08 * k, 0.06 * k, 0.06 * k, 0.2 * k, C.yellow);
    P('box', 0, y, z + 0.2 * k, 0.36 * k, 0.13 * k, 0.05 * k, C.yellow, 0, 0, 0, t * 3 + walk);
  };
  V.frame(b.x, b.y - sink, b.z, -b.yaw + spin, sink ? sink * 0.5 : 0, Math.sin(walk) * 0.04, 1);
  if (b.ci === 1) { // Flitzer: wind-up mouse
    const y = Math.abs(Math.sin(walk * 2)) * 0.05;
    P('ball', 0, 0.36 + y, 0.05, 0.62, 0.58, 0.95, c); P('ball', 0, 0.36 + y, -0.45, 0.34, 0.32, 0.4, c); P('ball', 0, 0.36 + y, -0.66, 0.11, 0.11, 0.11, C.ink);
    for (const k of [-1, 1]) {
      P('cyl', k * 0.24, 0.68 + y, -0.2, 0.32, 0.07, 0.32, c, 0, Math.PI / 2); P('cyl', k * 0.24, 0.68 + y, -0.235, 0.21, 0.04, 0.21, C.pink, 0, Math.PI / 2);
      P('ball', k * 0.12, 0.48 + y, -0.52, 0.09, 0.13, 0.08, C.ink);
      P('cyl', k * 0.3, 0.14, 0.24, 0.28, 0.09, 0.28, C.ink, 0, walk, 0, Math.PI / 2); P('cyl', k * 0.26, 0.14, -0.22, 0.28, 0.09, 0.28, C.ink, 0, walk, 0, Math.PI / 2);
    }
    key(0.66 + y, 0.28); return;
  }
  if (b.ci === 4) { // Brummer: balloon with a bomb
    const y = Math.sin(t * 2.4 + b.bid) * 0.12;
    P('ball', 0, 0.85 + y, 0, 1.0, 1.1, 1.0, c); P('ball', 0, 0.85 + y, 0, 1.03, 0.22, 1.03, C.cream); P('cone', 0, 0.3 + y, 0, 0.16, 0.14, 0.16, c);
    for (const k of [-1, 1]) { P('ball', k * 0.17, 0.98 + y, -0.44, 0.13, 0.19, 0.1, C.ink); P('box', k * 0.6, 1.05 + y, 0.1, 0.5, 0.03, 0.26, C.white, 0, 0, 0, k * (0.3 + Math.sin(t * 40) * 0.4)); }
    P('box', 0, 0.12 + y, 0, 0.03, 0.34, 0.03, C.ink); P('ball', 0, -0.12 + y, 0, 0.3 + b.charge * 0.12, 0.3 + b.charge * 0.12, 0.3 + b.charge * 0.12, b.charge > 0 ? glow : C.ink); return;
  }
  if (b.ci === 3) { // Zielauge: telescope on a tripod
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; P('cyl', Math.sin(a) * 0.24, 0.5, Math.cos(a) * 0.24, 0.08, 1.08, 0.08, C.dark, 1, Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42); }
    P('cyl', 0, 1.1, 0, 0.42, 0.26, 0.42, c); P('box', 0, 1.5, 0.02, 0.36, 0.36, 0.7, c); P('cyl', 0, 1.5, -0.55, 0.3, 0.52, 0.3, C.wood, 1, Math.PI / 2);
    P('cyl', 0, 1.5, -0.82, 0.38, 0.12, 0.38, C.yellow, 0, Math.PI / 2); P('ball', 0, 1.5, -0.86, 0.28, 0.28, 0.12, b.charge > 0 ? glow : C.sky, b.charge > 0 ? 4 : 0);
    key(1.5, 0.36, 0.8); return;
  }
  const big = b.ci === 2;
  const boss = b.ci === 5;
  if (boss) { // Nussknacker
    V.frame(b.x, b.y - sink, b.z, -b.yaw + spin, 0, Math.sin(walk) * 0.05, 1.62);
    for (const k of [-1, 1]) { P('cyl', k * 0.18, 0.36, -Math.sin(swing * k) * 0.2, 0.24, 0.66, 0.24, C.cream, 0, swing * k); P('box', k * 0.18, 0.09, -Math.sin(swing * k) * 0.36 - 0.05, 0.27, 0.18, 0.4, C.ink); P('cyl', k * 0.43, 0.98, 0, 0.18, 0.62, 0.18, c, 0, k * swing * 0.7); P('ball', k * 0.43, 1.28, 0, 0.32, 0.16, 0.32, C.yellow); }
    P('cyl', 0, 0.98, 0, 0.72, 0.7, 0.54, c); P('box', 0, 0.72, 0, 0.74, 0.1, 0.56, C.yellow); for (const yy of [0.88, 1.04, 1.2]) P('ball', 0, yy, -0.28, 0.08, 0.08, 0.05, C.yellow);
    const jaw = b.charge * 0.13; P('box', 0, 1.6, 0, 0.5, 0.4, 0.46, C.cream); P('box', 0, 1.42 - jaw, -0.12, 0.42, 0.16, 0.3, C.white);
    for (const k of [-1, 1]) { P('ball', k * 0.12, 1.66, -0.24, 0.12, 0.14, 0.06, b.charge > 0 ? glow : C.ink, b.charge > 0 ? 4 : 0); P('box', k * 0.12, 1.76, -0.25, 0.16, 0.04, 0.04, C.ink, 0, 0, 0, k * 0.3); }
    P('box', 0, 1.53, -0.25, 0.32, 0.06, 0.06, C.ink); P('cyl', 0, 2.02, 0, 0.5, 0.46, 0.5, C.ink); P('cyl', 0, 1.84, 0, 0.56, 0.08, 0.56, C.yellow); P('ball', 0, 2.32, 0, 0.2, 0.26, 0.2, C.red);
    return;
  }
  const w = big ? 1.05 : 0.6;
  const hh = big ? 1.75 : 1.32;
  for (const k of [-1, 1]) {
    const a = swing * k;
    P('box', k * w * 0.27, hh * 0.22, -Math.sin(a) * 0.18, w * 0.26, hh * 0.42, w * 0.3, shade(tin, 0.75), 0, a); P('box', k * w * 0.27, 0.08, -Math.sin(a) * 0.34 - 0.05, w * 0.34, 0.16, w * 0.6, C.ink);
  }
  P('box', 0, hh * 0.68, 0, w, hh * 0.56, w * 0.68, c); P('box', 0, hh * 0.72, -w * 0.35, w * 0.6, hh * 0.24, 0.04, C.cream);
  P('box', 0, hh * 0.68, -w * 0.375, w * (0.12 + 0.42 * Math.max(0, b.hp / b.maxHp)), 0.09, 0.03, C.leaf); // spring gauge: how much is left
  key(hh * 0.7, w * 0.34, big ? 1.5 : 1);
  const hw = big ? 0.6 : 0.46;
  P('box', 0, hh + hw * 0.52, 0, hw, hw * 0.92, hw, tin); P('box', 0, hh + hw * 0.56, -hw * 0.5, hw * 0.8, hw * 0.34, 0.05, C.ink);
  for (const k of [-1, 1]) { P('ball', k * hw * 0.2, hh + hw * 0.56, -hw * 0.54, hw * 0.2, hw * 0.2, 0.06, glow, 4); P('cyl', k * hw * 0.56, hh + hw * 0.5, 0, 0.14, 0.1, 0.14, c, 0, 0, 0, Math.PI / 2); }
  P('cyl', 0, hh + hw * 1.12, 0, 0.04, 0.22, 0.04, C.ink); P('ball', 0, hh + hw * 1.4, 0, 0.12, 0.12, 0.12, C.red);
  if (big) {
    for (const k of [-1, 1]) { P('cyl', k * 0.68, 1.2, -0.12, 0.3, 0.62, 0.3, tin, 0, Math.PI / 2 - 0.3); P('cyl', k * 0.68, 1.12, -0.52, 0.4, 0.26, 0.4, C.yellow, 0, Math.PI / 2 - 0.3); P('ball', k * 0.68, 1.08, -0.66, 0.24, 0.24, 0.12, b.charge > 0 ? glow : C.ink, b.charge > 0 ? 4 : 0); }
  } else {
    P('cyl', 0.36, 0.98, -0.16, 0.15, 0.42, 0.15, tin, 0, 1.2); P('cyl', -0.36, 0.92, 0, 0.15, 0.44, 0.15, tin, 0, -swing * 0.7);
    P('cyl', 0.36, 1.04, -0.46, 0.17, 0.44, 0.17, C.ink, 0, Math.PI / 2); P('ball', 0.36, 1.04, -0.68, 0.13 + b.charge * 0.16, 0.13 + b.charge * 0.16, 0.13 + b.charge * 0.16, glow, 4);
  }
}

/** The gun in the hand. s: { weapon, ads, kick, bobX, bobY, reload (0..1), fill (0..1), flash, side, roll, color } */
export function drawHand(V, s) {
  const r = s.reload;
  const x = 0.2 * s.side * (1 - s.ads) + s.bobX;
  const y = -0.19 + 0.06 * s.ads + s.bobY - r * 0.13;
  const z = -0.54 + 0.05 * s.ads + s.kick * 0.9;
  V.frame(x, y, z, 0.05 * (1 - s.ads) + r * 0.35, s.kick * 1.25 - r * 0.7, r * 0.45 - s.roll * 1.8 + (1 - s.ads) * 0.03, 0.7);
  const P = V.part;
  const c = s.color;
  const glove = C.cream;
  // Sleeve, right hand, left hand
  P('cyl', 0.05, -0.15, 0.32, 0.12, 0.34, 0.12, c, 0, 1.2, 0, 0.15);
  P('ball', 0.01, -0.09, 0.13, 0.1, 0.11, 0.12, glove);
  if (s.weapon === 0) {
    P('box', 0, 0, 0.03, 0.082, 0.1, 0.36, C.orange); P('box', 0, -0.055, -0.03, 0.05, 0.06, 0.3, C.cream); P('box', 0, -0.075, 0.13, 0.05, 0.12, 0.07, C.dark, 1, -0.25);
    P('cyl', 0, 0.008, -0.27, 0.052, 0.26, 0.052, C.cream, 0, Math.PI / 2); P('cyl', 0, 0.008, -0.395, 0.075, 0.05, 0.075, C.teal, 0, Math.PI / 2);
    // Paint tank on top: it empties with every shot
    P('cyl', 0, 0.105, 0.06, 0.1, 0.19, 0.1, C.white, 0, Math.PI / 2);
    P('cyl', 0, 0.105, 0.06 + 0.088 * (1 - s.fill), 0.106, 0.176 * s.fill + 0.004, 0.106, c, 0, Math.PI / 2);
    P('cyl', 0, 0.105, 0.165, 0.112, 0.03, 0.112, C.yellow, 0, Math.PI / 2);
    P('box', 0, 0.075, -0.13, 0.016, 0.05, 0.016, C.yellow); P('ball', 0, -0.085, -0.17 , 0.1, 0.1, 0.12, glove);
  } else if (s.weapon === 1) {
    P('box', 0, 0, 0.05, 0.07, 0.09, 0.4, C.teal); P('box', 0, -0.03, 0.2, 0.065, 0.12, 0.16, C.wood, 1); P('cyl', 0, 0.01, -0.4, 0.034, 0.56, 0.034, C.wood, 1, Math.PI / 2);
    P('cyl', 0, 0.01, -0.68, 0.056, 0.06, 0.056, C.orange, 0, Math.PI / 2); P('cyl', 0, 0.095, 0.02, 0.066, 0.24, 0.066, C.yellow, 0, Math.PI / 2); P('cyl', 0, 0.095, -0.11, 0.08, 0.05, 0.08, C.cream, 0, Math.PI / 2);
    P('cyl', 0, 0.095, 0.142, 0.05, 0.012, 0.05, C.sky, 0, Math.PI / 2); P('box', 0.055, 0.02, 0.06 + s.kick * 0.5, 0.05, 0.018, 0.018, C.cream); P('ball', 0.085, 0.02, 0.06 + s.kick * 0.5, 0.034, 0.034, 0.034, C.red);
    P('ball', 0, -0.07, -0.18, 0.1, 0.1, 0.12, glove); P('box', 0.0, -0.075, 0.0, 0.05, 0.08 * s.fill + 0.02, 0.09, c);
  } else {
    P('box', 0, 0, 0.06, 0.095, 0.1, 0.34, C.red); P('box', 0, -0.03, 0.22, 0.07, 0.12, 0.14, C.wood, 1);
    P('cyl', 0, 0.018, -0.22, 0.072, 0.28, 0.072, C.cream, 0, Math.PI / 2); P('cone', 0, 0.018, -0.38, 0.17, 0.12, 0.17, C.yellow, 0, Math.PI / 2 + Math.PI);
    P('cyl', 0, -0.045, -0.2, 0.05, 0.26, 0.05, C.wood, 1, Math.PI / 2); P('box', 0, -0.048, -0.2 + Math.min(0.1, s.kick * 0.7), 0.085, 0.07, 0.13, C.orange); P('ball', 0, -0.09, -0.2 + Math.min(0.1, s.kick * 0.7), 0.1, 0.09, 0.12, glove);
    for (let i = 0; i < Math.round(s.fill * 6); i++) P('ball', 0.055, 0.02, -0.04 + i * 0.045, 0.034, 0.05, 0.034, c);
  }
  if (s.flash > 0) {
    const fz = s.weapon === 1 ? -0.76 : -0.48;
    const k = s.flash * 1.4;
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + s.flash * 9; P('ball', Math.cos(a) * 0.05 * k, 0.012 + Math.sin(a) * 0.05 * k, fz - i * 0.008, 0.07 * k, 0.07 * k, 0.05, i % 2 ? C.white : c, 4); }
  }
}
