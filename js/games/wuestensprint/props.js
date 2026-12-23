// Wüstensprint: every model of the world, built once and drawn as instances.
// Models stand on y = 0 around x = 0 unless noted. White surfaces take the instance colour.
import { THREE } from '../three-kit.js';
import { paint, merge, warp, tube, sculpt, clay } from './clay.js';

const TAU = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const lerpHex = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const noise = (x, y, z) => Math.sin(x * 1.7 + 1.3) * Math.sin(y * 2.1 + 0.4) * Math.sin(z * 1.9 + 2.2);

const ball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 12) => paint(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)).scale(sx, sy, sz).translate(x, y, z), color);
const box = (w, h, d, x, y, z, color, r = 0.12) => paint(new THREE.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)).translate(x, y, z), color);
const rod = (a, b, r, color, r2 = r) => {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), 8, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  return paint(g, color);
};
const cord = (points, radii, color, o) => paint(tube(points, radii, o), color);

function ridged(r, h, ribs, color, dark, x = 0, y = 0, z = 0, squash = 1) {
  // Cactus body: a sphere or pill with ribs
  const g = h > r * 2 ? new THREE.CapsuleGeometry(r, h - r * 2, 7, 32, 4) : new THREE.SphereGeometry(r, 32, 14);
  g.translate(0, h / 2, 0);
  warp(g, (v) => {
    const a = Math.atan2(v.z, v.x);
    const k = 1 + 0.09 * Math.cos(a * ribs);
    v.x *= k;
    v.z *= k * squash;
  });
  return paint(g, (px, py, pz) => lerpHex(dark, color, 0.5 + 0.5 * Math.cos(Math.atan2(pz, px) * ribs))).translate(x, y, z);
}

function spikes(list, color = '#fff3d6') {
  // [x, y, z, nx, ny, nz, length]
  return list.map(([x, y, z, nx, ny, nz, l = 0.4]) => {
    const g = new THREE.ConeGeometry(0.055, l, 4).translate(0, l / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz).normalize()));
    return paint(g.translate(x, y, z), color);
  });
}
function spikesOn(r, h, cx, cy, cz, rings, around) {
  const out = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
    const a = ((j + (i % 2) / 2) / around) * TAU;
    const y = mix(0.2, 0.92, i / Math.max(1, rings - 1)) * h;
    const cap = Math.max(0, y - (h - r)) / r;
    const k = Math.sqrt(Math.max(0, 1 - cap * cap));
    out.push([cx + Math.cos(a) * r * k * 1.05, cy + y, cz + Math.sin(a) * r * k * 1.05, Math.cos(a) * (k + 0.05), 0.25 + cap, Math.sin(a) * (k + 0.05), 0.42]);
  }
  return spikes(out);
}
function blossom(x, y, z, s, color = '#f2557a') {
  const parts = [];
  for (let i = 0; i < 6; i++) parts.push(ball(0.22 * s, x + Math.cos((i / 6) * TAU) * 0.24 * s, y, z + Math.sin((i / 6) * TAU) * 0.24 * s, color, 1, 0.6, 1, 8));
  parts.push(ball(0.15 * s, x, y + 0.1 * s, z, '#ffd95e', 1, 1, 1, 8));
  return parts;
}

const G1 = '#2f9e5b';
const G2 = '#15683f';

function cactusBall(r, h, x, z) {
  return [ridged(r, h, 9, G1, G2, x, 0, z), ...spikesOn(r, h, x, 0, z, 4, 9)];
}

function leaf(length, width, droop, lift, color, dark, folds = 7) {
  // Palm frond or agave leaf along +x, bending down
  const g = new THREE.PlaneGeometry(length, 1, 10, 2).rotateX(-Math.PI / 2).translate(length / 2, 0, 0);
  warp(g, (v) => {
    const u = v.x / length;
    const w = width * Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.95)) ** 0.7;
    const side = Math.sign(v.z) * (Math.abs(v.z) > 0.01 ? 1 : 0);
    v.y = lift * u - droop * u * u - (side ? 0.22 * w : 0) + (side ? Math.sin(u * folds * TAU) * 0.05 : 0);
    v.z = side * w * 0.5 * (side ? 1 + 0.15 * Math.sin(u * folds * TAU) : 1);
    v.x = u * length * (1 - 0.18 * droop * u / Math.max(1, length * 0.5));
  });
  const under = g.clone();
  const idx = under.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  under.computeVertexNormals();
  under.translate(0, -0.04, 0);
  return [paint(g, (x, y, z) => (Math.abs(z) < 0.03 ? lerpHex(color, '#fff3c4', 0.35) : lerpHex(dark, color, 0.35 + 0.65 * (x / length)))), paint(under, dark)];
}

function palm(h, lean, seed) {
  const top = [lean, h, 0];
  const parts = [cord([[0, 0, 0], [lean * 0.12, h * 0.35, 0], [lean * 0.45, h * 0.72, 0], top], [0.62, 0.42, 0.36, 0.34], (x, y) => (Math.floor(y * 1.6) % 2 ? '#a5623a' : '#8a4b30'), { steps: 22, sides: 8 })];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + seed;
    for (const g of leaf(5.2 + (i % 3) * 0.6, 1.5, 3.6 + (i % 2) * 0.9, 1.7 - (i % 3) * 0.5, '#3aa06a', '#1d6b50')) parts.push(g.rotateY(a).translate(...top));
  }
  for (let i = 0; i < 6; i++) parts.push(ball(0.3, top[0] + Math.cos(i * 1.05) * 0.6, h - 0.5 - (i % 2) * 0.35, Math.sin(i * 1.05) * 0.6, '#c9502f', 1, 1.2, 1, 7));
  return merge(parts);
}

function rockGeometry(seed, detail = 3, flat = 0.8) {
  return warp(new THREE.IcosahedronGeometry(1, detail), (v) => {
    const k = 1 + 0.22 * noise(v.x * 1.4 + seed, v.y * 1.6, v.z * 1.4 - seed) + 0.1 * noise(v.x * 3.1, v.y * 3.7 + seed, v.z * 3.3);
    v.multiplyScalar(k);
    v.y *= flat;
    if (v.y < -0.35) v.y = -0.35;
  });
}

function shaft(ribs = 14) {
  // Column lying along +x from 0 to 1, radius 1
  const g = new THREE.CylinderGeometry(1, 1, 1, 42, 6, false).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  warp(g, (v) => {
    const a = Math.atan2(v.z, v.y);
    const r = Math.hypot(v.y, v.z);
    if (r > 0.5) {
      const k = 1 - 0.07 * (0.5 + 0.5 * Math.cos(a * ribs));
      v.y *= k;
      v.z *= k;
    }
  });
  return paint(g, (x, y, z) => lerpHex('#d9a877', '#ffe3bb', 0.5 - 0.5 * Math.cos(Math.atan2(z, y) * ribs)));
}

function columnUp(h, broken) {
  const parts = [box(3.4, 0.8, 3.4, 0, 0.4, 0, '#e3b586'), box(2.9, 0.5, 2.9, 0, 1.05, 0, '#f3cfa0')];
  const g = new THREE.CylinderGeometry(1.05, 1.2, h, 28, 5).translate(0, h / 2 + 1.2, 0);
  warp(g, (v) => {
    const a = Math.atan2(v.z, v.x);
    const k = 1 - 0.07 * (0.5 + 0.5 * Math.cos(a * 10));
    v.x *= k;
    v.z *= k;
    if (broken && v.y > h + 0.6) v.y += Math.sin(a * 2 + 1) * 0.8 + Math.sin(a * 5) * 0.25;
  });
  parts.push(paint(g, (x, y, z) => lerpHex('#d2a071', '#fbdcb0', 0.5 - 0.5 * Math.cos(Math.atan2(z, x) * 10))));
  if (!broken) parts.push(box(3, 0.7, 3, 0, h + 1.5, 0, '#f3cfa0'), box(3.7, 0.8, 3.7, 0, h + 2.2, 0, '#e3b586'));
  return merge(parts);
}

function statue() {
  // The giant stone fennec that sits in the ruins
  const S = '#e8b98a';
  const D = '#c98f66';
  const prims = [
    { a: [-0.8, 1, 0], ra: 1.05, color: S }, { a: [-0.6, 1.2, 0], b: [0.3, 2.5, 0], ra: 0.95, rb: 0.7, color: S },
    { a: [0.45, 2.2, 0.4], b: [0.75, 0.3, 0.42], ra: 0.36, rb: 0.32, color: S }, { a: [0.45, 2.2, -0.4], b: [0.75, 0.3, -0.42], ra: 0.36, rb: 0.32, color: S },
    { a: [-0.4, 0.4, 0.8], b: [0.6, 0.3, 0.8], ra: 0.42, rb: 0.32, color: S }, { a: [-0.4, 0.4, -0.8], b: [0.6, 0.3, -0.8], ra: 0.42, rb: 0.32, color: S },
    { a: [0.55, 3.85, 0], ra: 0.98, color: S }, { a: [1.1, 3.55, 0], b: [1.8, 3.45, 0], ra: 0.46, rb: 0.24, color: S },
    { a: [0.35, 4.5, 0.5], b: [0.1, 6.3, 0.95], ra: 0.42, rb: 0.2, s: [1.4, 1, 1], color: S }, { a: [0.35, 4.5, -0.5], b: [0.1, 6.3, -0.95], ra: 0.42, rb: 0.2, s: [1.4, 1, 1], color: S },
    { a: [-1.4, 0.5, 0.2], b: [-1.6, 0.45, 1.3], ra: 0.42, rb: 0.3, color: S },
  ];
  const paints = [{ a: [0.62, 4.9, 0.68], b: [0.42, 6.0, 0.98], ra: 0.24, color: D }, { a: [0.62, 4.9, -0.68], b: [0.42, 6.0, -0.98], ra: 0.24, color: D }, { a: [1.36, 4.05, 0.45], ra: 0.2, color: D }];
  const fox = sculpt(prims, paints, { cell: 0.17, melt: 8 }).toNonIndexed();
  return merge([fox, box(5, 1.1, 3.6, -0.1, -0.5, 0, '#d9a877'), box(6, 0.9, 4.6, -0.1, -1.4, 0, '#c98f66')].map((g) => g.translate(0, 1.85, 0)));
}

function stall(w, h, colors, windows) {
  const parts = [box(w, h, 6, 0, h / 2, 0, colors[0], 0.5), box(w + 0.8, 0.8, 6.8, 0, h, 0, colors[1], 0.3)];
  if (windows) for (const [x, y] of windows) parts.push(box(1.5, 2.1, 0.3, x, y, 3, colors[1], 0.4));
  return merge(parts);
}

function awning(w, d, a, b, n) {
  // Striped cloth, w wide, sagging towards the front; top at y = 0
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.BoxGeometry(w / n, 0.28, d, 1, 1, 6).translate(-w / 2 + (w / n) * (i + 0.5), -0.14, 0);
    warp(g, (v) => { v.y -= 0.9 * ((v.z + d / 2) / d) ** 2; });
    parts.push(paint(g, i % 2 ? a : b));
    const flap = new THREE.CylinderGeometry(w / n / 2, w / n / 2, 0.24, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(-w / 2 + (w / n) * (i + 0.5), -1.02, d / 2);
    parts.push(paint(flap, i % 2 ? a : b));
  }
  return merge(parts);
}

const lanternBody = (color) => paint(warp(new THREE.SphereGeometry(0.62, 12, 9), (v) => { v.y *= 1.15; }), (x, y) => (Math.abs(y) > 0.55 ? '#7a2f2a' : lerpHex('#fff2b0', color, Math.min(1, Math.abs(y) * 1.5))));

/** name: { build, mat: 'matte' | 'own' | 'glow', cap, shadow, front (receives shadow) } */
const MODELS = {
  /* landscape */
  hill: { cap: 90, build: () => paint(warp(new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI / 2), (v) => {
    const r = Math.hypot(v.x, v.z);
    v.y = (Math.cos(Math.min(1, r) * Math.PI) * 0.5 + 0.5) * (1 + 0.1 * Math.sin(v.x * 4 + 1));
    v.x += v.y * 0.16;
  }), '#ffffff') },
  dune: { cap: 60, build: () => paint(warp(new THREE.PlaneGeometry(2, 2, 34, 18).rotateX(-Math.PI / 2), (v) => {
    // Sharp S-shaped crest with a wind side and a slip side
    const r = Math.min(1, Math.hypot(v.x, v.z));
    const crest = v.z - 0.24 * Math.sin(v.x * 2.4 + 0.5) - 0.1;
    const env = Math.cos(r * Math.PI) * 0.5 + 0.5;
    v.y = env * (1 - Math.min(1, crest > 0 ? crest * 1.5 : -crest * 0.75)) * 1.15;
    if (r >= 1) v.y = -0.05;
  }), (x, y, z, nx, ny, nz) => (nz > 0.25 && z > 0.24 * Math.sin(x * 2.4 + 0.5) + 0.1 ? '#e6cfcf' : '#ffffff')) },
  mesa: { cap: 60, build: () => {
    const g = new THREE.CylinderGeometry(0.72, 1, 1, 34, 14).translate(0, 0.5, 0);
    warp(g, (v) => {
      const a = Math.atan2(v.z, v.x);
      const r = Math.hypot(v.x, v.z);
      const step = 1 - 0.16 * Math.floor(v.y * 3.2) / 3.2 + 0.035 * Math.sin(v.y * 40);
      const k = r > 0.3 ? step * (1 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7)) : 1;
      v.x *= k;
      v.z *= k;
      if (v.y > 0.97) v.y += 0.02 * Math.sin(v.x * 9);
    });
    return paint(g, (x, y) => ['#ffffff', '#e9c9bd', '#fff2df', '#d9b0ac', '#ffffff'][Math.floor(y * 9.5 + 0.35 * Math.sin(x * 5)) % 5 | 0] || '#ffffff');
  } },
  needle: { cap: 40, build: () => paint(warp(new THREE.CylinderGeometry(0.42, 0.8, 1, 22, 14).translate(0, 0.5, 0), (v) => {
    const a = Math.atan2(v.z, v.x);
    const k = 1 + 0.2 * Math.sin(v.y * 17) * 0.6 + 0.1 * Math.sin(a * 3 + v.y * 4) + (v.y > 0.8 ? 0.28 : 0);
    v.x = v.x * k + 0.12 * Math.sin(v.y * 3);
    v.z *= k;
  }), (x, y) => (Math.floor(y * 11) % 2 ? '#ffffff' : '#e3bfb4')) },
  rock: { cap: 90, shadow: true, build: () => paint(rockGeometry(1), '#ffffff') },
  arch: { cap: 12, build: () => paint(warp(new THREE.TorusGeometry(1, 0.3, 14, 30, Math.PI), (v) => {
    v.multiplyScalar(1 + 0.16 * noise(v.x * 2.2, v.y * 2.2, v.z * 3));
    v.y = Math.max(v.y * 1.05, -0.05);
  }), (x, y) => (Math.floor(y * 7 + x) % 2 ? '#ffffff' : '#e6c3b6')) },
  palm: { cap: 60, shadow: true, build: () => palm(12, 2.6, 0.2) },
  palm2: { cap: 60, shadow: true, build: () => palm(9, -2.2, 0.7) },
  bush: { cap: 90, build: () => merge([[0, 0.7, 0, 1.1], [-1, 0.5, 0.2, 0.8], [1, 0.5, -0.1, 0.85], [0.4, 0.45, 0.7, 0.7], [-0.4, 1.2, -0.3, 0.75]].map(([x, y, z, r], i) => ball(r, x, y, z, ['#ffffff', '#dfeccc', '#ffffff', '#cfe0bd', '#ffffff'][i], 1, 0.9, 1, 12))) },
  grass: { cap: 120, build: () => merge([-0.6, -0.35, -0.1, 0.15, 0.4, 0.65].map((x, i) => cord([[x * 0.4, 0, 0], [x * 0.7, 0.8 + (i % 3) * 0.3, 0], [x * 1.4, 1.5 + (i % 3) * 0.45, 0]], [0.09, 0.07, 0.015], i % 2 ? '#ffffff' : '#d7e6b8', { sides: 5, steps: 5 }))) },
  reed: { cap: 90, build: () => merge([-0.7, -0.2, 0.3, 0.8].flatMap((x, i) => [cord([[x * 0.5, 0, 0], [x * 0.8, 2 + (i % 2), 0], [x, 3.4 + (i % 2) * 1.2, 0]], [0.09, 0.07, 0.05], '#4f9a58', { sides: 5, steps: 5 }), ball(0.2, x, 3.6 + (i % 2) * 1.2, 0, '#8a4b30', 1, 2.6, 1, 8)])) },
  agave: { cap: 60, shadow: true, build: () => merge(Array.from({ length: 11 }, (_, i) => leaf(2.1, 0.55, 0.7, 1.9 - (i % 3) * 0.55, '#ffffff', '#b9cfc0').map((g) => g.rotateY((i / 11) * TAU))).flat()) },
  wild: { cap: 40, shadow: true, build: () => merge([ridged(0.75, 5.4, 9, G1, G2), cord([[0.5, 2, 0], [1.6, 2, 0], [2, 2.5, 0], [2, 4, 0]], [0.45, 0.48, 0.48, 0.42], G1), cord([[-0.5, 2.7, 0], [-1.5, 2.7, 0], [-1.8, 3.2, 0], [-1.8, 4.4, 0]], [0.42, 0.44, 0.44, 0.38], G2), ...blossom(0, 5.45, 0, 1.3)]) },
  cloud: { cap: 40, glow: false, build: () => merge([[0, 0, 1.3], [-1.6, -0.25, 0.95], [1.6, -0.2, 1.05], [0.75, 0.45, 1], [-0.8, 0.4, 0.9], [2.7, -0.45, 0.6], [-2.6, -0.45, 0.6]].map(([x, y, r]) => ball(r, x, y, 0, '#ffffff', 1.15, 0.8, 0.7, 14))) },
  column: { cap: 40, shadow: true, build: () => columnUp(11, false) },
  stump: { cap: 40, shadow: true, build: () => columnUp(4.5, true) },
  ruin: { cap: 24, build: () => {
    const parts = [];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) {
      const hole = (i === 2 || i === 4) && j > 0 && j < 4;
      if (hole || j > 5 - Math.abs(Math.sin(i * 2.3)) * 3.4) continue;
      parts.push(box(1.94, 1.24, 1.8, i * 2 - 6 + (j % 2) * 0.35, j * 1.3 + 0.62, 0, ['#ffffff', '#ecd2bd', '#f8e6d2'][(i * 3 + j) % 3], 0.16));
    }
    return merge(parts);
  } },
  gate: { cap: 12, build: () => merge([box(2.6, 11, 3, -4.2, 5.5, 0, '#ffffff', 0.3), box(2.6, 11, 3, 4.2, 5.5, 0, '#f3dcc6', 0.3), box(12.4, 2, 3.8, 0, 12, 0, '#ffffff', 0.4), box(10, 1.3, 3.2, 0, 13.6, 0, '#ecd2bd', 0.3)]) },
  statue: { cap: 6, build: statue },
  house: { cap: 40, build: () => stall(9, 11, ['#ffffff', '#f0d3c4'], [[-2.4, 7], [2.4, 7]]) },
  tower: { cap: 30, build: () => merge([box(5.4, 19, 5.4, 0, 9.5, 0, '#ffffff', 0.5), box(6.4, 1, 6.4, 0, 16, 0, '#f0d3c4', 0.3), box(6.6, 1.1, 6.6, 0, 19, 0, '#f0d3c4', 0.3), ...[-2, 0, 2].map((x) => box(1.1, 1.3, 6.6, x, 20, 0, '#ffffff', 0.2))]) },
  booth: { cap: 40, build: () => merge([awning(9, 5, '#ffffff', '#fff0d6', 6).translate(0, 6.4, 1), ...[-4.2, 4.2].map((x) => rod([x, 0, 2.6], [x, 5.4, 2.6], 0.17, '#7a4632')), ...[-4.2, 4.2].map((x) => rod([x, 0, -1.4], [x, 6.3, -1.4], 0.17, '#7a4632')), box(8, 2.6, 2.6, 0, 1.3, 0.4, '#a5623a', 0.2), ...Array.from({ length: 9 }, (_, i) => ball(0.52, -3.4 + i * 0.85, 2.95 + (i % 2) * 0.12, 0.9 + (i % 3) * 0.25, ['#e8542f', '#f7b83a', '#7fae3c', '#d4405f'][i % 4], 1, 0.95, 1, 9))]) },
  window: { cap: 120, mat: 'glow', build: () => paint(new THREE.CapsuleGeometry(0.55, 0.75, 4, 12).scale(1, 1, 0.3), (x, y) => lerpHex('#ffb347', '#ffe9a6', 0.5 + y * 0.6)) },
  lamp: { cap: 160, mat: 'glow', build: () => lanternBody('#ff9a3c') },
  cordline: { cap: 60, build: () => paint(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).rotateZ(Math.PI / 2).translate(0.5, 0, 0), '#5b2a3a') },
  star: { cap: 90, mat: 'glow', build: () => paint(new THREE.OctahedronGeometry(1, 0), '#fff4d0') },

  /* obstacles and helpers. "own": the speckle sticks to the model because it moves */
  dorn: { cap: 24, shadow: true, build: () => merge([...cactusBall(1.18, 2.2, 0, 0), ...blossom(0, 2.2, 0, 1.15)]) },
  kerze: { cap: 24, shadow: true, build: () => merge([ridged(0.92, 5, 9, G1, G2), ...spikesOn(0.92, 5, 0, 0, 0, 8, 8), cord([[0.6, 1.5, 0], [1.45, 1.5, 0], [1.8, 1.95, 0], [1.8, 3.1, 0]], [0.42, 0.46, 0.46, 0.42], G1), cord([[-0.6, 2.2, 0], [-1.4, 2.2, 0], [-1.72, 2.6, 0], [-1.72, 3.6, 0]], [0.38, 0.42, 0.42, 0.38], G2), ...blossom(0, 4.98, 0, 1.4)]) },
  busch: { cap: 16, shadow: true, build: () => merge([...cactusBall(1.25, 2.5, -1.9, 0), ...cactusBall(1.4, 2.75, 0.4, -0.3), ...cactusBall(1.05, 2, 2.3, 0.3), ...blossom(0.4, 2.7, -0.3, 1.2), ...blossom(-1.9, 2.45, 0, 0.9)]) },
  topf: { cap: 24, shadow: true, build: () => merge([paint(new THREE.CylinderGeometry(1.05, 0.75, 1.1, 20).translate(0, 0.55, 0), '#c9502f'), paint(new THREE.TorusGeometry(1.05, 0.15, 8, 22).rotateX(Math.PI / 2).translate(0, 1.1, 0), '#e87a4a'), ridged(0.85, 1.6, 9, G1, G2, 0, 0.9, 0), ...spikesOn(0.85, 1.6, 0, 0.9, 0, 3, 8), ...blossom(0, 2.45, 0, 0.9)]) },
  crag: { cap: 40, shadow: true, build: () => paint(warp(new THREE.BoxGeometry(1, 1, 1, 12, 14, 8).translate(0, 0.5, 0), (v) => {
    // Overhang: flat below, rugged on top. Unit box, scaled by the caller.
    const k = 1 + 0.16 * noise(v.x * 5, v.y * 6, v.z * 5) + 0.05 * Math.sin(v.y * 26);
    const round = 1 - 0.5 * Math.max(0, v.y - 0.72) ** 1.2 * 2.4;
    v.x *= v.y < 0.02 ? 0.97 : k * round;
    v.z *= v.y < 0.02 ? 0.97 : k * round;
    if (v.y > 0.05) v.y += 0.05 * Math.sin(v.x * 7 + v.z * 5);
  }), (x, y) => (Math.floor(y * 9 + x * 0.6) % 2 ? '#ffffff' : '#e3bfb0')) },
  canopy: { cap: 20, shadow: true, build: () => {
    const parts = [];
    const r = (i, k) => { const v = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 20; i++) {
      const size = 0.13 + r(i, 1) * 0.11;
      parts.push(ball(size, (r(i, 2) - 0.5) * (1 - size * 1.7), 0.03 + size * 0.8 + r(i, 3) * (0.94 - size * 1.7), (r(i, 4) - 0.5) * 0.6, ['#3aa06a', '#2a8a5c', '#57b56f', '#46a85c'][i % 4], 1.15, 0.9, 1.3, 11));
    }
    for (let i = 0; i < 7; i++) parts.push(ball(0.05, -0.42 + i * 0.14, 0.07 + (i % 2) * 0.04, 0.12 - (i % 3) * 0.1, '#1d6b50', 1, 1.5, 1, 7));
    for (let i = 0; i < 5; i++) parts.push(ball(0.035, -0.36 + i * 0.18, 0.35 + (i % 3) * 0.2, 0.36, '#f2557a', 1, 1, 1, 7));
    return merge(parts);
  } },
  crate: { cap: 40, shadow: true, build: () => merge([box(0.96, 0.96, 0.96, 0, 0.5, 0, '#c07a3e', 0.03), ...[0.1, 0.5, 0.9].map((y) => box(1, 0.13, 1.02, 0, y, 0, '#e0a05c', 0.03)), ...[-0.44, 0.44].map((x) => box(0.12, 1, 1.03, x, 0.5, 0, '#e0a05c', 0.03))]) },
  block: { cap: 60, shadow: true, build: () => paint(warp(new THREE.RoundedBoxGeometry(1, 1, 1, 3, 0.07).translate(0, 0.5, 0), (v) => { v.x *= 1 + 0.02 * Math.sin(v.y * 9); }), (x, y, z) => (y > 0.93 ? '#ffe3bb' : Math.abs(Math.abs(x) - 0.28) < 0.05 || Math.abs(y - 0.5) < 0.05 ? '#c08a62' : '#dcaa7c')) },
  shaft: { cap: 24, shadow: true, build: () => shaft() },
  plank: { cap: 160, shadow: true, build: () => paint(new THREE.RoundedBoxGeometry(1, 0.3, 4.6, 2, 0.1).translate(0, -0.15, 0), (x, y, z) => (Math.abs(z) > 1.9 ? '#8a4b30' : '#c98548')) },
  post: { cap: 60, shadow: true, build: () => merge([rod([0, -1, 0], [0, 3.4, 0], 0.24, '#8a4b30', 0.18), ball(0.3, 0, 3.5, 0, '#e0a05c', 1, 1, 1, 9)]) },
  slab: { cap: 40, shadow: true, build: () => paint(warp(new THREE.BoxGeometry(1, 1, 1, 8, 5, 5).translate(0, -0.5, 0), (v) => {
    const k = v.y > -0.05 ? 1 : 1 - (-v.y) ** 1.5 * 0.55 + 0.12 * noise(v.x * 9, v.y * 7, v.z * 8);
    v.x *= k;
    v.z *= k;
  }), (x, y) => (y > -0.12 ? '#ffffff' : Math.floor(y * 6) % 2 ? '#dcb5a6' : '#c99a8e')) },
  roof: { cap: 24, shadow: true, build: () => awning(1, 1, '#d9405a', '#fff0d6', 6).scale(1, 1, 1) },
  springroof: { cap: 24, shadow: true, build: () => awning(1, 1, '#1fa59b', '#fff0d6', 6) },
  pad: { cap: 40, shadow: true, build: () => {
    const g = new THREE.CylinderGeometry(1, 0.86, 0.35, 30, 1, false, 0.25, TAU - 0.5).translate(0, -0.17, 0);
    return merge([paint(g, (x, y) => (y > -0.05 ? (Math.hypot(x) > 2 ? '#fff' : '#4cb56c') : '#1d6b50')), ...blossom(0, 0.1, -1.6, 0.9, '#ffd0dc').map((b) => b.scale(0.5, 0.5, 0.5))]);
  } },
  jar: { cap: 24, shadow: true, build: () => paint(new THREE.LatheGeometry([[0.01, 0], [0.7, 0], [1.15, 0.7], [1.25, 1.45], [0.95, 2.15], [0.55, 2.5], [0.55, 2.75], [0.8, 3.05], [0.68, 3.1], [0.4, 2.7]].map(([x, y]) => new THREE.Vector2(x, y)), 24), (x, y) => (y > 1.25 && y < 1.75 ? '#fff0d6' : y > 2.95 ? '#e87a4a' : '#c9502f')) },
  shard: { cap: 60, own: true, build: () => paint(new THREE.TetrahedronGeometry(0.5, 0).scale(1, 0.5, 1), '#ffffff') },
  scorpion: { cap: 10, shadow: true, own: true, build: () => {
    const A = '#8e2757';
    const B = '#5d1a45';
    const prims = [
      { a: [-0.9, 0.85, 0], b: [0.9, 0.85, 0], ra: 0.62, rb: 0.5, s: [1, 1.15, 0.8], color: A },
      { a: [1.1, 0.9, 0], b: [1.9, 1.4, 0], ra: 0.42, rb: 0.36, color: B }, { a: [1.9, 1.4, 0], b: [1.9, 2.3, 0], ra: 0.36, rb: 0.32, color: A },
      { a: [1.9, 2.3, 0], b: [1.2, 2.8, 0], ra: 0.32, rb: 0.3, color: B }, { a: [1.2, 2.8, 0], b: [0.6, 2.65, 0], ra: 0.3, rb: 0.1, color: '#ff7a4d' },
      { a: [-1.1, 0.7, 0.7], b: [-1.9, 0.75, 1.1], ra: 0.2, rb: 0.24, color: B }, { a: [-1.1, 0.7, -0.7], b: [-1.9, 0.75, -1.1], ra: 0.2, rb: 0.24, color: B },
      { a: [-2.1, 0.8, 1.1], b: [-2.75, 1.1, 1.05], ra: 0.4, rb: 0.14, color: '#ff7a4d' }, { a: [-2.1, 0.8, -1.1], b: [-2.75, 1.1, -1.05], ra: 0.4, rb: 0.14, color: '#ff7a4d' },
    ];
    const legs = [];
    for (const z of [1, -1]) for (let i = 0; i < 3; i++) legs.push(cord([[-0.5 + i * 0.5, 0.7, 0.5 * z], [-0.6 + i * 0.6, 0.95, 1.1 * z], [-0.7 + i * 0.7, 0, 1.4 * z]], [0.13, 0.12, 0.06], B, { sides: 5, steps: 6 }));
    const eyes = [1, -1].flatMap((z) => [ball(0.24, -1.12, 1.35, 0.3 * z, '#fffdf6', 1, 1.1, 1, 10), ball(0.13, -1.3, 1.36, 0.32 * z, '#23120f', 1, 1.1, 1, 8)]);
    return merge([sculpt(prims, [], { cell: 0.13, melt: 11 }).toNonIndexed(), ...legs, ...eyes]);
  } },
  vulture: { cap: 10, shadow: true, own: true, build: () => {
    const prims = [
      { a: [0.9, 0, 0], b: [-0.4, 0.1, 0], ra: 0.55, rb: 0.75, color: '#6a2a52' }, { a: [-0.6, 0.3, 0], ra: 0.6, color: '#f4d9c2' },
      { a: [-0.9, 0.4, 0], b: [-1.5, 0.75, 0], ra: 0.3, rb: 0.25, color: '#ef8782' }, { a: [-1.65, 0.85, 0], ra: 0.45, color: '#ef8782' },
      { a: [-1.95, 0.8, 0], b: [-2.45, 0.5, 0], ra: 0.22, rb: 0.08, color: '#ffb347' }, { a: [1.2, 0.05, 0], b: [2.2, 0.15, 0], ra: 0.4, rb: 0.3, s: [1, 1.8, 0.8], color: '#4a1b40' },
    ];
    const eyes = [1, -1].flatMap((z) => [ball(0.19, -1.78, 1, 0.32 * z, '#fffdf6', 1, 1, 0.7, 10), ball(0.11, -1.86, 1, 0.42 * z, '#23120f', 1, 1, 0.7, 8), rod([-2.02, 1.3, 0.3 * z], [-1.55, 1.18, 0.42 * z], 0.06, '#4a1b40')]);
    return merge([sculpt(prims, [], { cell: 0.13, melt: 11 }).toNonIndexed(), ...eyes]);
  } },
  wing: { cap: 20, shadow: true, own: true, build: () => merge([0, 1, 2, 3, 4].map((i) => paint(new THREE.CapsuleGeometry(0.3, 1.9 + i * 0.25, 3, 8).scale(1, 1, 0.35).rotateX(Math.PI / 2).rotateY(-0.5 + i * 0.2).translate(-0.55 + i * 0.36, 0, 1.5 + (i > 2 ? -0.1 : 0.1)), i % 2 ? '#6a2a52' : '#8a3a66'))) },
  dragonfly: { cap: 10, shadow: true, own: true, build: () => merge([
    ...Array.from({ length: 6 }, (_, i) => ball(0.42 - i * 0.045, -0.4 + i * 0.52, Math.sin(i * 0.5) * 0.12, 0, i % 2 ? '#ffd35c' : '#d4405f', 1.1, 1, 1, 10)),
    ball(0.55, -1.05, 0.08, 0, '#d4405f', 1, 1, 1, 12), ...[1, -1].flatMap((z) => [ball(0.34, -1.32, 0.3, 0.34 * z, '#fffdf6', 1, 1, 1, 10), ball(0.18, -1.55, 0.34, 0.42 * z, '#23120f', 1, 1, 1, 8)]),
  ]) },
  gauze: { cap: 40, own: true, build: () => paint(new THREE.CapsuleGeometry(0.36, 1.7, 4, 10).scale(1, 1, 0.16).rotateX(Math.PI / 2).translate(0, 0, 1.2), (x, y, z) => (z > 1.7 ? '#fff6e0' : '#ffd9c0')) },
  tumble: { cap: 12, shadow: true, own: true, build: () => {
    const parts = [ball(0.95, 0, 0, 0, '#8a4b30', 1, 1, 1, 10)];
    for (let i = 0; i < 11; i++) parts.push(paint(new THREE.TorusGeometry(1.42 + (i % 3) * 0.12, 0.12, 5, 18).rotateX(i * 0.9).rotateY(i * 1.7), i % 2 ? '#d99a55' : '#a5623a'));
    return merge(parts);
  } },
  boulder: { cap: 10, shadow: true, own: true, build: () => paint(warp(new THREE.IcosahedronGeometry(2, 4), (v) => { v.multiplyScalar(1 + 0.1 * noise(v.x * 1.6, v.y * 1.6, v.z * 1.6) + 0.03 * Math.sin(v.x * 6)); }), (x, y, z) => (Math.abs(noise(x * 1.3, y * 1.4, z * 1.2)) < 0.07 ? '#6b3040' : noise(x, y, z) > 0 ? '#b5574a' : '#9c4546')) },
  melon: { cap: 12, shadow: true, own: true, build: () => paint(new THREE.SphereGeometry(1.6, 30, 18).rotateX(Math.PI / 2), (x, y, z) => (Math.sin(Math.atan2(y, x) * 9 + Math.sin(z * 4) * 0.8) > 0.25 ? '#1c6b3c' : '#7cc257')) },
  spring: { cap: 16, shadow: true, build: () => merge([
    paint(warp(new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, Math.PI / 2), (v) => { v.x *= 2.5; v.z *= 2.3; v.y *= 1.15; }).translate(0, 0.95, 0), '#1fa59b'),
    paint(new THREE.CylinderGeometry(2.45, 1.4, 0.35, 28).scale(1, 1, 0.92).translate(0, 0.8, 0), '#bfeee2'), cord([[0, 0, 0], [0, 0.9, 0]], [0.95, 0.75], '#fff0d6'),
    ...[[0, 2.02, 0.3, 0.42], [1.35, 1.72, 0.6, 0.32], [-1.4, 1.7, 0.5, 0.34], [0.5, 1.7, 1.55, 0.3], [-0.75, 1.62, 1.5, 0.26]].map(([x, y, z, r]) => ball(r, x, y, z, '#fff6e0', 1, 0.45, 1, 10)),
  ]) },
  swirl: { cap: 40, own: true, build: () => paint(new THREE.TorusGeometry(1, 0.17, 6, 26, 5.2).rotateX(Math.PI / 2), (x, y, z) => lerpHex('#f7cf8e', '#fff3d6', 0.5 + 0.5 * x)) },
  breeze: { cap: 40, mat: 'glow', build: () => paint(new THREE.TorusGeometry(1, 0.11, 6, 26, 5.2).rotateX(Math.PI / 2), (x) => lerpHex('#7fe0d2', '#fffbe8', 0.5 + 0.5 * x)) },
  streak: { cap: 90, build: () => paint(new THREE.CapsuleGeometry(0.09, 1, 3, 6).rotateZ(Math.PI / 2), '#fff3d6') },
  puff: { cap: 160, build: () => paint(new THREE.IcosahedronGeometry(1, 2), '#ffffff') },
  chip: { cap: 160, own: true, build: () => paint(new THREE.BoxGeometry(0.5, 0.06, 0.34), '#ffffff') },
  drop: { cap: 60, mat: 'glow', build: () => paint(new THREE.SphereGeometry(0.3, 8, 6), '#9fe6d8') },
  bang: { cap: 12, mat: 'glow', build: () => paint(new THREE.OctahedronGeometry(0.42, 0).scale(1, 1.3, 0.5), '#ffe27a') },
  date: { cap: 90, mat: 'glow', build: () => merge([paint(new THREE.CapsuleGeometry(0.46, 0.62, 5, 12), (x, y, z, nx, ny) => lerpHex('#e8741f', '#ffd84f', 0.5 + ny * 0.5)), paint(new THREE.CapsuleGeometry(0.1, 0.5, 3, 6).translate(-0.18, 0.12, 0.42), '#fff7d0'), paint(new THREE.ConeGeometry(0.3, 0.3, 6).translate(0, 0.86, 0), '#1c7a55')]) },
  rose: { cap: 10, mat: 'glow', build: () => {
    const parts = [];
    for (let i = 0; i < 13; i++) {
      const g = new THREE.SphereGeometry(1.1, 12, 8).scale(1, 0.78, 0.2).translate(0, 0.55, 0);
      const q = new THREE.Euler(i * 1.9, i * 2.4, i * 1.1);
      parts.push(paint(g, (x, y, z) => lerpHex(['#d4376a', '#f2648a', '#ff9aa8'][i % 3], '#ffe9da', Math.max(0, Math.min(1, (Math.hypot(x, y) - 0.75) * 1.3)))).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(q)));
    }
    return merge(parts);
  } },
  halo: { cap: 10, mat: 'glow', build: () => paint(new THREE.TorusGeometry(2.05, 0.13, 6, 40), '#2fd0c2') },
  flag: { cap: 40, own: true, build: () => paint(warp(new THREE.PlaneGeometry(2.4, 1.5, 8, 2).translate(1.2, 0, 0), (v) => { v.y *= 1 - v.x / 3.4; v.z = Math.sin(v.x * 2.4) * 0.22; }), '#d9282f') },
  ammonite: { cap: 24, build: () => {
    const parts = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 0.42;
      const r = 0.25 + i * 0.06;
      parts.push(ball(0.16 + i * 0.022, Math.cos(a) * r, Math.sin(a) * r, 0, i % 2 ? '#ffffff' : '#e6cdb8', 1, 1, 0.5, 8));
    }
    return merge(parts);
  } },
  bone: { cap: 24, build: () => merge([rod([-1.2, 0, 0], [1.2, 0, 0], 0.22, '#ffffff'), ...[[-1.3, 0.22], [-1.3, -0.22], [1.3, 0.22], [1.3, -0.22]].map(([x, y]) => ball(0.32, x, y, 0, '#ffffff', 1, 1, 0.8, 9))]) },
};

export class Props {
  constructor(scene) {
    this.scene = scene;
    this.mats = {
      matte: clay({}),
      own: clay({ local: true, scale: 0.45, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
    this.pools = new Map();
    this.names = Object.keys(MODELS);
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.c = new THREE.Color();
    this.tints = new Map();
  }

  /** Builds the models step by step; call until it returns false. */
  prepare(ms = 8) {
    const until = performance.now() + ms;
    while (this.names.length && performance.now() < until) this.pool(this.names[0]);
    return this.names.length > 0;
  }

  pool(name) {
    let pool = this.pools.get(name);
    if (pool) return pool;
    const model = MODELS[name];
    this.names = this.names.filter((n) => n !== name);
    const mesh = new THREE.InstancedMesh(model.build(), this.mats[model.mat || (model.own ? 'own' : 'matte')], model.cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, this.c.set('#ffffff'));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = Boolean(model.shadow);
    mesh.receiveShadow = model.mat !== 'glow';
    this.scene.add(mesh);
    pool = { mesh, n: 0, cap: model.cap };
    this.pools.set(name, pool);
    return pool;
  }

  begin() {
    for (const p of this.pools.values()) p.n = 0;
  }

  /** Draws one instance this frame. s: number or [x, y, z]; tint: hex or THREE.Color */
  put(name, x, y, z, s = 1, rz = 0, ry = 0, rx = 0, tint = null) {
    const p = this.pools.get(name) || this.pool(name);
    if (p.n >= p.cap) return;
    const o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    if (typeof s === 'number') o.scale.setScalar(s);
    else o.scale.set(s[0], s[1], s[2]);
    o.updateMatrix();
    p.mesh.setMatrixAt(p.n, o.matrix);
    let c = this.c.setRGB(1, 1, 1);
    if (tint) {
      if (typeof tint !== 'string') c = tint;
      else {
        c = this.tints.get(tint);
        if (!c) this.tints.set(tint, (c = new THREE.Color(tint)));
      }
    }
    p.mesh.setColorAt(p.n, c);
    p.n += 1;
  }

  end() {
    for (const p of this.pools.values()) {
      p.mesh.count = p.n;
      p.mesh.visible = p.n > 0;
      if (!p.n) continue;
      p.mesh.instanceMatrix.needsUpdate = true;
      p.mesh.instanceColor.needsUpdate = true;
    }
  }

  destroy() {
    for (const p of this.pools.values()) p.mesh.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
