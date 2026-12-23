// Neon Drift: every model, built from simple bodies and baked into one geometry with vertex colours (few draw calls).
import { THREE } from '../three-kit.js';

const { mergeGeometries, RoundedBoxGeometry } = THREE;
export const C = {
  orange: '#f4772a', sun: '#f7a823', yellow: '#f6b91c', violet: '#4a1d8f', plum: '#2c1157', sand: '#f3c98b', cream: '#fff0d8',
  lime: '#a9cf2c', leaf: '#6fa52a', red: '#e0412a', wood: '#a8622f', dark: '#241133', rose: '#e8607a', sky: '#7fc4c0',
};

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const col = new THREE.Color();

/** p(geometry, colour, [x,y,z], [rx,ry,rz], [sx,sy,sz]) */
export function p(geometry, colour, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.applyMatrix4(m4.compose(v1.set(...at), q.setFromEuler(e.set(...rot)), v2.set(...(typeof scale === 'number' ? [scale, scale, scale] : scale))));
  const n = g.attributes.position.count;
  const colours = new Float32Array(n * 3);
  col.set(colour);
  for (let i = 0; i < n; i++) col.toArray(colours, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.dispose();
  return g;
}
export function bake(parts) {
  const g = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return g;
}

const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const rbox = (x, y, z, r = 0.12, s = 1) => new RoundedBoxGeometry(x, y, z, s, r);
const cyl = (a, b, h, s = 10, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
const ball = (r, s = 12, h = 9) => new THREE.SphereGeometry(r, s, h);
const cone = (r, h, s = 9) => new THREE.ConeGeometry(r, h, s);
const lump = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

/* ---- Racing cars, as on the box lid. Forward is -z. ---- */

export const DRIVERS = [
  { id: 'flitz', name: 'Flitz', body: C.yellow, trim: C.violet, helmet: C.red, top: 'plain', number: 7 },
  { id: 'kiki', name: 'Kiki', body: C.lime, trim: C.red, helmet: C.violet, top: 'ears', number: 3 },
  { id: 'moe', name: 'Moe', body: C.red, trim: C.cream, helmet: C.sun, top: 'propeller', number: 12 },
  { id: 'nora', name: 'Nora', body: '#7a3fc4', trim: C.lime, helmet: C.orange, top: 'brush', number: 5 },
];
export const RIVAL_LOOKS = [
  { body: '#e8607a', trim: C.plum, helmet: C.cream, top: 'ears' },
  { body: '#2f9c8f', trim: C.yellow, helmet: C.red, top: 'plain' },
  { body: C.orange, trim: C.plum, helmet: C.lime, top: 'brush' },
  { body: '#5b7fd1', trim: C.cream, helmet: C.yellow, top: 'propeller' },
  { body: C.cream, trim: C.red, helmet: C.violet, top: 'plain' },
];

function helmetTop(kind, colour) {
  if (kind === 'ears') return [-1, 1].flatMap((s) => [
    p(new THREE.CapsuleGeometry(0.1, 0.42, 3, 8), colour, [s * 0.2, 1.98, 0.42], [-0.28, 0, s * -0.22]),
    p(new THREE.CapsuleGeometry(0.05, 0.34, 2, 6), C.rose, [s * 0.2, 1.98, 0.5], [-0.28, 0, s * -0.22]),
  ]);
  if (kind === 'propeller') return [
    p(cyl(0.035, 0.035, 0.2, 6), C.dark, [0, 1.83, 0.36]),
    p(rbox(0.86, 0.04, 0.14, 0.02), C.red, [0, 1.93, 0.36], [0, 0.6, 0.1]),
    p(ball(0.06, 8, 6), C.cream, [0, 1.96, 0.36]),
  ];
  if (kind === 'brush') return [0, 1, 2, 3, 4].map((i) => {
    const a = -0.9 + i * 0.5;
    return p(rbox(0.1, 0.26, 0.2, 0.03), i % 2 ? C.cream : C.lime, [0, 1.38 + Math.cos(a) * 0.45, 0.36 + Math.sin(a) * 0.45], [a, 0, 0]);
  });
  return [p(rbox(0.09, 0.05, 0.82, 0.02), C.cream, [0, 1.77, 0.36], [0, 0, 0])];
}

/** Body without wheels. */
export function racerBody({ body, trim, helmet, top }) {
  const hull = new THREE.LatheGeometry([[0, -1.95], [0.2, -1.9], [0.34, -1.6], [0.44, -1.0], [0.54, -0.2], [0.6, 0.6], [0.56, 1.15], [0.4, 1.55], [0.18, 1.72], [0, 1.75]].map(([r, z]) => new THREE.Vector2(r, z)), 18);
  return bake([
    p(hull, body, [0, 0.62, 0], [Math.PI / 2, 0, 0], [1.12, 1, 0.82]),
    p(rbox(1.7, 0.1, 0.42, 0.04), trim, [0, 0.36, -1.72]),
    p(rbox(0.09, 0.26, 0.5, 0.03), trim, [-0.86, 0.44, -1.72]),
    p(rbox(0.09, 0.26, 0.5, 0.03), trim, [0.86, 0.44, -1.72]),
    p(rbox(0.3, 0.2, 1.5, 0.07), trim, [-0.66, 0.42, 0.16]),
    p(rbox(0.3, 0.2, 1.5, 0.07), trim, [0.66, 0.42, 0.16]),
    p(rbox(1.8, 0.1, 0.46, 0.04), trim, [0, 1.36, 1.62], [0.16, 0, 0]),
    p(rbox(0.09, 0.42, 0.6, 0.03), trim, [-0.9, 1.34, 1.62]),
    p(rbox(0.09, 0.42, 0.6, 0.03), trim, [0.9, 1.34, 1.62]),
    p(cyl(0.045, 0.045, 0.5, 6), '#cbbfd6', [-0.3, 1.1, 1.52], [0.2, 0, 0]),
    p(cyl(0.045, 0.045, 0.5, 6), '#cbbfd6', [0.3, 1.1, 1.52], [0.2, 0, 0]),
    p(cyl(0.05, 0.05, 1.9, 6), C.dark, [0, 0.45, -1.12], [0, 0, Math.PI / 2]),
    p(cyl(0.05, 0.05, 1.9, 6), C.dark, [0, 0.52, 1.12], [0, 0, Math.PI / 2]),
    p(cyl(0.11, 0.14, 0.4, 10), '#cbbfd6', [-0.24, 0.66, 1.78], [Math.PI / 2, 0, 0]),
    p(cyl(0.11, 0.14, 0.4, 10), '#cbbfd6', [0.24, 0.66, 1.78], [Math.PI / 2, 0, 0]),
    p(new THREE.TorusGeometry(0.36, 0.09, 8, 18), trim, [0, 1.06, 0.36], [Math.PI / 2, 0, 0]),
    p(cyl(0.3, 0.3, 0.03, 18), C.cream, [0, 1.055, -0.62], [-0.13, 0, 0]),
    // Driver
    p(ball(0.38, 18, 14), '#f0a35e', [0, 1.34, 0.36]),
    p(new THREE.SphereGeometry(0.43, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), helmet, [0, 1.38, 0.38], [0.12, 0, 0]),
    p(new THREE.TorusGeometry(0.415, 0.05, 7, 22), C.cream, [0, 1.385, 0.38], [Math.PI / 2 + 0.12, 0, 0]),
    ...[-1, 1].flatMap((s) => [
      p(ball(0.105, 10, 8), '#ffffff', [s * 0.14, 1.36, 0.03]),
      p(ball(0.055, 8, 6), C.dark, [s * 0.13, 1.36, -0.06]),
    ]),
    ...helmetTop(top, helmet),
  ]);
}
/** One wheel around the x axis, centre at the origin. */
function wheelParts(r, w, x = 0, y = 0, z = 0) {
  return [
    p(new THREE.CylinderGeometry(r, r, w * 0.7, 16), C.dark, [x, y, z], [0, 0, Math.PI / 2]),
    p(new THREE.TorusGeometry(r * 0.8, w * 0.36, 7, 16), C.dark, [x, y, z], [0, Math.PI / 2, 0]),
    p(cyl(r * 0.52, r * 0.52, w * 1.06, 12), C.cream, [x, y, z], [0, 0, Math.PI / 2]),
    p(box(w * 1.12, r * 0.7, r * 0.16), '#cdb79a', [x, y, z]),
  ];
}
export const frontWheel = () => bake(wheelParts(0.38, 0.34));
export const rearAxle = () => bake([...wheelParts(0.47, 0.46, -0.86), ...wheelParts(0.47, 0.46, 0.86)]);
export const frontAxle = () => bake([...wheelParts(0.38, 0.34, -0.82), ...wheelParts(0.38, 0.34, 0.82)]);

/* ---- Tin toy traffic (white parts take the instance colour) ---- */

const key = (y, z) => [
  p(cyl(0.05, 0.05, 0.4, 6), '#f6d27a', [0, y, z + 0.15], [Math.PI / 2, 0, 0]),
  p(new THREE.TorusGeometry(0.17, 0.06, 6, 12), '#f6d27a', [-0.17, y, z + 0.38]),
  p(new THREE.TorusGeometry(0.17, 0.06, 6, 12), '#f6d27a', [0.17, y, z + 0.38]),
];
const wheels4 = (x, z1, z2, r = 0.36) => [[-x, z1], [x, z1], [-x, z2], [x, z2]].flatMap(([a, b]) => [
  p(cyl(r, r, 0.26, 12), C.dark, [a, r, b], [0, 0, Math.PI / 2]),
  p(cyl(r * 0.5, r * 0.5, 0.29, 10), C.cream, [a, r, b], [0, 0, Math.PI / 2]),
]);
const lights = (x, y, front, back) => [-1, 1].flatMap((s) => [
  p(ball(0.15, 8, 6), '#fff6c9', [s * x, y, front]),
  p(rbox(0.26, 0.17, 0.08, 0.03), '#ff5a3c', [s * x, y, back]),
]);
export const trafficModels = () => [
  bake([
    p(rbox(1.94, 0.72, 3.5, 0.3, 3), '#ffffff', [0, 0.7, 0]),
    p(rbox(1.6, 0.8, 1.8, 0.34, 3), '#ffffff', [0, 1.26, 0.15]),
    p(rbox(1.64, 0.42, 1.5, 0.12), '#3b2358', [0, 1.3, 0.15]),
    p(rbox(1.3, 0.4, 1.86, 0.12), '#3b2358', [0, 1.3, 0.15]),
    p(rbox(1.98, 0.12, 3.6, 0.05), C.cream, [0, 0.5, 0]),
    ...lights(0.66, 0.78, -1.74, 1.75), ...wheels4(0.84, -1.05, 1.05), ...key(0.95, 1.7),
  ]),
  bake([
    p(rbox(2.16, 1.6, 3.4, 0.16), '#ffffff', [0, 1.42, 0.8]),
    p(rbox(2.2, 0.36, 3.44, 0.06), C.cream, [0, 1.36, 0.8]),
    p(rbox(2.0, 1.2, 1.6, 0.26, 3), '#ffffff', [0, 1.04, -1.7]),
    p(rbox(1.72, 0.5, 1.66, 0.1), '#3b2358', [0, 1.3, -1.72]),
    p(rbox(2.06, 0.2, 5.0, 0.06), C.dark, [0, 0.5, 0]),
    ...lights(0.74, 0.76, -2.5, 2.54), ...wheels4(0.92, -1.6, 1.6, 0.42), ...key(1.5, 2.45),
  ]),
  bake([
    p(rbox(2.4, 2.2, 8.2, 0.36, 3), '#ffffff', [0, 1.6, 0]),
    p(rbox(2.44, 0.66, 7.3, 0.14), '#3b2358', [0, 1.98, 0]),
    p(rbox(1.94, 0.8, 8.26, 0.14), '#3b2358', [0, 1.94, 0]),
    ...[-2.6, -0.9, 0.9, 2.6].map((z) => p(rbox(2.47, 0.7, 0.16, 0.03), '#ffffff', [0, 1.98, z])),
    p(rbox(2.46, 0.2, 8.24, 0.05), C.cream, [0, 1.16, 0]),
    p(rbox(1.7, 0.16, 6, 0.06), C.cream, [0, 2.74, 0]),
    ...lights(0.86, 0.84, -4.08, 4.09), ...wheels4(1.06, -2.7, 2.7, 0.46), ...key(1.1, 4.05),
  ]),
];
export const TRAFFIC_TINTS = ['#e0412a', '#a9cf2c', '#f4a21f', '#8d5bd0', '#fbe3bb', '#3aa79a'];

/* ---- Track furniture ---- */

export function rampModel() {
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(9, 1.7), new THREE.Vector2(9, 0)]);
  const wedge = new THREE.ExtrudeGeometry(shape, { depth: 6.8, bevelEnabled: false });
  // Shape x runs along the road: turn it so that it climbs towards -z
  const slope = Math.atan2(1.7, 9);
  const arrow = (z) => [-1, 1].map((s) => p(box(2.5, 0.05, 0.62), C.lime, [s * 0.95, (-z / 9) * 1.7 + 0.04, z + 0.3], [slope, s * -0.6, 0]));
  return bake([
    p(wedge, C.orange, [-3.4, 0, 0], [0, Math.PI / 2, 0]),
    ...[-1.6, -4, -6.4].flatMap(arrow),
    p(box(0.26, 0.3, 9.2), C.cream, [-3.4, 0.98, -4.5], [slope, 0, 0]),
    p(box(0.26, 0.3, 9.2), C.cream, [3.4, 0.98, -4.5], [slope, 0, 0]),
  ]);
}
export function gateModel() {
  const parts = [p(rbox(27, 2.5, 0.5, 0.16), C.violet, [0, 8.1, 0])];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) parts.push(p(cyl(0.42, 0.42, 1.34, 12), i % 2 ? C.cream : C.red, [s * 12.6, 0.6 + i * 1.33, 0]));
    parts.push(p(cyl(0.9, 1.1, 0.5, 14), C.plum, [s * 12.6, 0.2, 0]), p(ball(0.6, 14, 10), C.sun, [s * 13.6, 9.6, 0]));
  }
  return bake(parts);
}
export const signModel = () => bake([
  p(cyl(0.12, 0.12, 2.6, 8), C.wood, [0, 1.3, 0]),
  p(rbox(2.6, 0.9, 0.16, 0.08), C.lime, [0.2, 2.7, 0]),
  p(cone(0.72, 0.9, 3), C.lime, [1.85, 2.7, 0], [0, 0, -Math.PI / 2], [1, 1, 0.12]),
  p(rbox(1.7, 0.16, 0.2, 0.03), C.plum, [0, 2.7, 0.02]),
  p(cone(0.36, 0.5, 3), C.plum, [1.1, 2.7, 0.02], [0, 0, -Math.PI / 2], [1, 1, 0.3]),
]);
/** Chevron board for sharp bends; points to +x. */
export const chevronModel = () => bake([
  p(cyl(0.08, 0.08, 1.2, 6), C.dark, [-0.7, 0.6, 0]),
  p(cyl(0.08, 0.08, 1.2, 6), C.dark, [0.7, 0.6, 0]),
  p(rbox(2.3, 1.2, 0.14, 0.06), C.red, [0, 1.6, 0]),
  ...[-0.5, 0.4].flatMap((x) => [-1, 1].map((s) => p(box(0.72, 0.24, 0.05), C.cream, [x, 1.6 + s * 0.2, 0.09], [0, 0, s * -0.78]))),
]);
const coneModel = () => bake([p(rbox(0.8, 0.1, 0.8, 0.04), C.red, [0, 0.05, 0]), p(cone(0.32, 1, 12), C.red, [0, 0.58, 0]), p(cyl(0.16, 0.225, 0.26, 12), C.cream, [0, 0.62, 0])]);
export const cutCone = coneModel;

/** 4 m of guard rail per region, along z, towards the road is -x (mirrored on the left). */
export const RAILS = {
  coast: () => bake([
    p(box(0.16, 0.5, 4.06), C.cream, [0, 0.72, 0]), p(box(0.22, 0.53, 1.36), C.red, [0, 0.72, 0]),
    p(cyl(0.1, 0.1, 0.8, 6), C.plum, [0.12, 0.4, 0]),
  ]),
  canyon: () => bake([
    p(cyl(0.17, 0.17, 4.1, 7), C.wood, [0, 0.78, 0], [Math.PI / 2, 0, 0]), p(cyl(0.14, 0.14, 4.1, 7), '#8a4c22', [0, 0.38, 0], [Math.PI / 2, 0, 0]),
    p(cyl(0.2, 0.22, 1.2, 7), '#7a3f1c', [0.1, 0.6, 0]),
  ]),
  town: () => bake([p(box(0.55, 0.7, 4.04), '#b98fb2', [0, 0.35, 0]), p(box(0.75, 0.16, 4.06), C.sand, [0, 0.76, 0])]),
  snow: () => bake([
    p(new THREE.CapsuleGeometry(0.55, 3.4, 3, 9), '#fffaf5', [0.2, 0.3, 0], [Math.PI / 2, 0, 0]),
    p(cyl(0.07, 0.07, 2.2, 6), C.orange, [0.1, 1.1, 0]), p(cyl(0.085, 0.085, 0.4, 6), C.plum, [0.1, 1.9, 0]),
  ]),
  fair: () => bake([
    ...[-1.35, 0, 1.35].map((z, i) => p(new THREE.TorusGeometry(0.42, 0.25, 5, 8), i === 1 ? C.cream : C.dark, [0, 0.28, z], [Math.PI / 2, 0, 0])),
    ...[-0.68, 0.68].map((z, i) => p(new THREE.TorusGeometry(0.42, 0.25, 5, 8), i ? C.red : C.lime, [0, 0.72, z], [Math.PI / 2, 0, 0])),
  ]),
};

/* ---- Scenery. body = lit, glow = unlit (lamps, windows) ---- */

function gable(w, h, d, colour, y) {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return p(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), colour, [0, y, -d / 2]);
}
function townHouse(colour, tiles, w, h) {
  const body = [p(rbox(w, h, 7, 0.12), colour, [0, h / 2, 0]), gable(w + 0.7, 3.4, 7.6, tiles, h + 0.2), p(box(0.7, 1.8, 0.7), '#7a3b52', [w * 0.24, h + 2.1, -1.5])];
  const glow = [];
  const rows = Math.floor((h - 2.6) / 2.4);
  for (let r = 0; r <= rows; r++) for (const x of [-w * 0.27, w * 0.27]) {
    const y = 1.9 + r * 2.4;
    const lit = (r * 7 + Math.round(x * 3) + Math.round(w * 5)) % 3 !== 0;
    body.push(p(box(1.3, 1.6, 0.16), C.cream, [x, y, 3.5]));
    (lit ? glow : body).push(p(box(1, 1.3, 0.18), lit ? '#ffc04d' : '#3a1d5c', [x, y, 3.53]));
    if (r) body.push(p(box(1.4, 0.24, 0.4), r % 2 ? C.lime : C.rose, [x, y - 0.85, 3.6]));
  }
  body.push(p(rbox(1.2, 2.2, 0.2, 0.05), '#6b2d3f', [0, 1.1, 3.5]));
  return { body: bake(body), glow: bake(glow) };
}

export const PROPS = {
  palm: () => ({ body: bake([
    ...[0, 1, 2, 3, 4].map((i) => p(cyl(0.24 - i * 0.02, 0.32 - i * 0.02, 1.5, 7), i % 2 ? '#b8743a' : '#9c5c2c', [i * i * 0.07, 0.7 + i * 1.35, 0], [0, 0, -i * 0.05])),
    ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return p(cone(0.62, 3.6, 4), i % 2 ? C.lime : C.leaf, [1.15 + Math.cos(a) * 1.5, 6.8, Math.sin(a) * 1.5], [Math.sin(a) * 1.95, 0, -Math.cos(a) * 1.95], [1, 1, 1]); }),
    ...[0, 2, 4].map((a) => p(ball(0.24, 7, 6), C.red, [1.15 + Math.cos(a) * 0.35, 6.6, Math.sin(a) * 0.35])),
  ]) }),
  hut: () => ({ body: bake([
    ...[-1.2, -0.6, 0, 0.6, 1.2].map((x, i) => p(box(0.6, 2.4, 2.6), i % 2 ? C.cream : C.red, [x, 1.4, 0])),
    gable(3.6, 1.7, 3.2, C.violet, 2.7), p(rbox(0.9, 1.7, 0.1, 0.03), C.plum, [0, 1.1, 1.32]), p(box(3.4, 0.2, 3), C.wood, [0, 0.15, 0]),
  ]) }),
  parasol: () => ({ body: bake([
    p(cyl(0.06, 0.06, 2.8, 6), C.cream, [0, 1.4, 0]),
    ...Array.from({ length: 8 }, (_, i) => p(new THREE.ConeGeometry(1.8, 0.8, 2, 1, false, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? C.cream : C.orange, [0, 2.8, 0])),
    p(rbox(0.8, 0.14, 1.9, 0.05), C.lime, [1.2, 0.34, 0.2], [0.12, 0, 0]),
  ]) }),
  lighthouse: () => ({ body: bake([
    ...[0, 1, 2, 3, 4, 5].map((i) => p(cyl(1.75 - i * 0.16, 1.9 - i * 0.16, 2.4, 16), i % 2 ? C.cream : C.red, [0, 1.2 + i * 2.4, 0])),
    p(cyl(1.6, 1.6, 0.3, 16), C.plum, [0, 14.5, 0]), p(cone(1.2, 1.4, 14), C.violet, [0, 17, 0]), p(cyl(3, 3.8, 1.6, 12), '#c98a5a', [0, -0.3, 0]),
  ]), glow: bake([p(cyl(0.9, 0.9, 1.7, 12), '#ffe27a', [0, 15.4, 0])]) }),
  boat: () => ({ body: bake([
    p(new THREE.SphereGeometry(1.4, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.red, [0, 0.9, 0], [0, 0, 0], [0.9, 0.8, 2]), p(cyl(0.07, 0.07, 5, 6), C.wood, [0, 3.2, 0]),
    p(new THREE.ConeGeometry(1.7, 4, 3), C.cream, [0, 3.2, 0.9], [0, Math.PI / 2, 0], [1, 1, 0.08]),
  ]) }),
  bush: () => ({ body: bake([p(lump(0.9), C.leaf, [0, 0.5, 0]), p(lump(0.65), C.lime, [0.75, 0.4, 0.3]), p(lump(0.55), '#8cbb2d', [-0.6, 0.35, 0.4])]) }),
  rock: () => ({ body: bake([p(lump(1.3, 0), '#c65a2b', [0, 0.6, 0], [0.3, 0.4, 0], [1.2, 0.9, 1]), p(lump(0.8, 0), '#e58344', [1.2, 0.35, 0.4], [1, 0, 0.5])]) }),
  cactus: () => ({ body: bake([
    p(new THREE.CapsuleGeometry(0.42, 3.2, 4, 10), C.leaf, [0, 2, 0]), p(new THREE.CapsuleGeometry(0.26, 1.1, 3, 8), C.leaf, [1.05, 2.7, 0]), p(new THREE.CapsuleGeometry(0.22, 0.6, 3, 8), C.leaf, [0.6, 2.1, 0], [0, 0, 1.4]),
    p(new THREE.CapsuleGeometry(0.24, 0.8, 3, 8), C.lime, [-0.95, 2.1, 0]), p(new THREE.CapsuleGeometry(0.2, 0.5, 3, 8), C.lime, [-0.55, 1.7, 0], [0, 0, -1.4]), p(ball(0.22, 8, 6), C.rose, [0, 4.1, 0]),
  ]) }),
  mesa: () => ({ body: bake([
    [7, 5.8, 5, '#a63d22'], [5.6, 5, 4, '#d9622b'], [5.1, 4.4, 3.4, '#f0924a'], [4.3, 3.8, 3.4, '#c34d25'], [4, 3.6, 1.4, '#f4b26b'],
  ].reduce((acc, [b, a, h, c]) => { acc.list.push(p(cyl(a, b, h, 9), c, [0, acc.y + h / 2, 0], [0, acc.y, 0])); acc.y += h; return acc; }, { y: -1, list: [] }).list) }),
  arch: () => ({ body: bake([
    p(new THREE.TorusGeometry(19, 4.2, 6, 14, Math.PI), '#cf5a2b', [0, -2, 0], [0, 0, 0], [1, 0.86, 1.2]), p(new THREE.TorusGeometry(19.3, 3.2, 6, 14, Math.PI), '#f0924a', [0, 0, 0], [0, 0, 0], [1, 0.86, 1.1]),
  ]) }),
  skull: () => ({ body: bake([
    p(ball(0.9, 12, 9), C.cream, [0, 0.9, 0], [0, 0, 0], [1, 0.85, 1.1]), p(rbox(0.8, 0.6, 1.1, 0.2), C.cream, [0, 0.5, 1]), ...[-1, 1].flatMap((s) => [p(ball(0.24, 8, 6), C.plum, [s * 0.36, 1, 0.82]), p(cone(0.2, 1.5, 7), C.cream, [s * 1.3, 1.5, 0], [0, 0, s * -0.9])]),
  ]) }),
  houseA: () => townHouse('#e9a35b', '#9c3448', 7.4, 8.2),
  houseB: () => townHouse('#d8718a', '#5b2a7d', 6.4, 10.6),
  houseC: () => townHouse('#f3d6a2', '#b8492e', 8.4, 6.4),
  tower: () => ({ body: bake([
    p(rbox(6, 22, 6, 0.15), '#c98d7e', [0, 11, 0]), p(rbox(6.8, 0.7, 6.8, 0.1), C.sand, [0, 16, 0]), p(rbox(6.8, 0.7, 6.8, 0.1), C.sand, [0, 22, 0]), p(cone(4.6, 9, 4), '#5b2a7d', [0, 26.6, 0], [0, Math.PI / 4, 0]), p(ball(0.5, 8, 6), C.sun, [0, 31.4, 0]),
  ]), glow: bake([p(cyl(1.9, 1.9, 0.3, 20), '#ffe6a3', [0, 18.9, 3.05], [Math.PI / 2, 0, 0]), p(box(1, 2.4, 0.2), '#ffc04d', [-1.3, 12, 3]), p(box(1, 2.4, 0.2), '#ffc04d', [1.3, 12, 3])]) }),
  lantern: () => ({ body: bake([
    p(cyl(0.11, 0.17, 4.6, 8), '#2c1157', [0, 2.3, 0]), p(cyl(0.34, 0.4, 0.4, 8), '#2c1157', [0, 0.2, 0]), p(box(1.2, 0.1, 0.1), '#2c1157', [-0.5, 4.5, 0]), p(cone(0.5, 0.45, 6), '#2c1157', [-1, 4.55, 0]),
  ]), glow: bake([p(cyl(0.36, 0.24, 0.62, 6), '#ffd86b', [-1, 4.05, 0])]), light: lightPool().translate(-2.4, 0.06, 0) }),
  barrel: () => ({ body: bake([p(cyl(0.5, 0.5, 1.2, 12), C.wood, [0, 0.6, 0]), p(cyl(0.53, 0.53, 0.12, 12), C.dark, [0, 0.3, 0]), p(cyl(0.53, 0.53, 0.12, 12), C.dark, [0, 0.9, 0]), p(lump(0.5), C.lime, [0, 1.35, 0]), p(ball(0.16, 6, 5), C.rose, [0.3, 1.6, 0.2])]) }),
  fir: () => ({ body: bake([
    p(cyl(0.22, 0.3, 1.2, 7), '#8a4c22', [0, 0.6, 0]),
    ...[0, 1, 2, 3].flatMap((i) => [p(cone(2.1 - i * 0.44, 2.3, 9), i % 2 ? '#3f7a3a' : '#33682f', [0, 2 + i * 1.35, 0]), p(cone(1.45 - i * 0.34, 1.5, 9), '#fffaf5', [0, 2.46 + i * 1.35, 0])]),
  ]) }),
  cabin: () => ({ body: bake([
    ...[0, 1, 2, 3, 4].map((i) => p(rbox(6, 0.62, 5, 0.2), i % 2 ? '#a8622f' : '#8f4f25', [0, 0.4 + i * 0.6, 0])),
    gable(6.4, 3.2, 6.2, '#fffaf5', 3.2), p(box(0.9, 2, 0.9), '#b8492e', [1.6, 5, 0.6]), p(rbox(1.2, 2, 0.12, 0.04), C.plum, [0, 1.1, 2.5]),
  ]), glow: bake([p(box(1, 1, 0.12), '#ffc04d', [-1.8, 1.7, 2.52]), p(box(1, 1, 0.12), '#ffc04d', [1.8, 1.7, 2.52])]) }),
  snowman: () => ({ body: bake([
    p(ball(1, 12, 9), '#fffaf5', [0, 0.85, 0]), p(ball(0.7, 12, 9), '#fffaf5', [0, 2.1, 0]), p(ball(0.48, 12, 9), '#fffaf5', [0, 3.05, 0]), p(cone(0.12, 0.6, 7), C.orange, [0, 3.05, 0.66], [Math.PI / 2, 0, 0]),
    p(cyl(0.36, 0.36, 0.6, 10), C.violet, [0, 3.66, 0]), p(cyl(0.6, 0.6, 0.08, 12), C.violet, [0, 3.38, 0]), p(new THREE.TorusGeometry(0.45, 0.13, 6, 14), C.lime, [0, 2.66, 0], [Math.PI / 2, 0, 0]),
    ...[-1, 1].map((s) => p(ball(0.07, 6, 5), C.dark, [s * 0.18, 3.18, 0.43])),
  ]) }),
  container: () => ({ body: bake([[0, 0, C.orange], [2.75, 0, C.lime], [1.2, 2.7, C.violet]].flatMap(([x, y, c]) => [
    p(rbox(2.6, 2.6, 7.4, 0.08), c, [x, 1.32 + y, 0]), ...[-2.7, -1.6, -0.5, 0.5, 1.6, 2.7].map((z) => p(box(2.7, 2.2, 0.16), c, [x, 1.32 + y, z])), p(box(2, 2.1, 0.1), C.cream, [x, 1.32 + y, 3.7]),
  ])) }),
  tent: () => ({ body: bake([
    ...Array.from({ length: 12 }, (_, i) => p(new THREE.CylinderGeometry(3.6, 3.8, 3, 1, 1, false, (i / 12) * Math.PI * 2, Math.PI / 6), i % 2 ? C.cream : C.red, [0, 1.5, 0])),
    ...Array.from({ length: 12 }, (_, i) => p(new THREE.ConeGeometry(4.5, 3.4, 1, 1, false, (i / 12) * Math.PI * 2, Math.PI / 6), i % 2 ? C.cream : C.orange, [0, 4.6, 0])),
    p(cyl(0.06, 0.06, 1.6, 5), C.wood, [0, 6.9, 0]), p(cone(0.4, 1.1, 3), C.lime, [0.5, 7.3, 0], [0, 0, -1.57], [1, 1, 0.1]),
  ]) }),
  balloon: () => ({ body: bake([
    ...[[0, 3.6, 0, C.red], [0.7, 3.1, 0.2, C.sun], [-0.6, 3, 0.1, C.lime], [0.1, 2.7, 0.6, '#8d5bd0']].flatMap(([x, y, z, c]) => [p(ball(0.55, 11, 9), c, [x, y, z], [0, 0, 0], [1, 1.2, 1]), p(cyl(0.015, 0.015, y, 4), C.cream, [x / 2, y / 2, z / 2], [z / y, 0, -x / y])]),
    p(rbox(0.7, 0.5, 0.7, 0.08), C.plum, [0, 0.25, 0]),
  ]) }),
  crane: () => ({ body: bake([
    ...[[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].map(([x, z]) => p(box(0.5, 13, 0.5), C.sun, [x, 6.5, z])), p(rbox(6, 0.8, 6, 0.1), C.plum, [0, 13, 0]), p(rbox(2.6, 2.4, 3, 0.2), C.red, [0, 14.6, 0]),
    p(box(1, 1, 22), C.sun, [0, 16.4, -6]), p(box(0.12, 6, 0.12), C.dark, [0, 13, -14]), p(rbox(2.6, 2.4, 5, 0.08), C.lime, [0, 9, -14]),
  ]) }),
  bulbs: () => ({ body: bake([p(cyl(0.12, 0.16, 5.4, 8), C.red, [0, 2.7, 0]), p(cyl(0.13, 0.13, 0.9, 8), C.cream, [0, 1.7, 0]), p(cyl(0.13, 0.13, 0.9, 8), C.cream, [0, 3.5, 0])]),
    glow: bake([p(ball(0.42, 10, 8), '#ffe08a', [0, 5.7, 0]), ...[0, 1, 2, 3, 4].map((i) => p(ball(0.16, 6, 5), ['#ff8a5c', '#d9f56a', '#ffe08a', '#ffb0c0', '#d9f56a'][i], [0, 5.3 - Math.sin((i + 1) / 6 * Math.PI) * 0.9, -1.6 - i * 1.6]))]), light: lightPool(3.6).translate(0, 0.08, 0) }),
};

/** Soft pool of lamp light for the road: bright centre, black rim, drawn additively. */
export function lightPool(radius = 5) {
  const g = new THREE.CircleGeometry(radius, 22).rotateX(-Math.PI / 2);
  const colours = new Float32Array(g.attributes.position.count * 3);
  colours.set([0.12, 0.066, 0.016]);
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}

/** Ferris wheel: static frame and a turning part. */
export function ferrisWheel() {
  const spin = [p(new THREE.TorusGeometry(15, 0.42, 6, 40), C.sun, [0, 0, -1]), p(new THREE.TorusGeometry(15, 0.42, 6, 40), C.sun, [0, 0, 1]), p(cyl(1.2, 1.2, 3.2, 14), C.red, [0, 0, 0], [Math.PI / 2, 0, 0])];
  const glow = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spin.push(p(box(0.26, 15, 0.26), C.cream, [Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0], [0, 0, a - Math.PI / 2]));
    glow.push(p(ball(0.5, 8, 6), i % 2 ? '#ffe08a' : '#d9f56a', [Math.cos(a) * 15, Math.sin(a) * 15, 1.6]));
  }
  const cabins = bake([p(rbox(2.4, 2, 2.6, 0.4, 3), '#ffffff', [0, -1.6, 0]), p(rbox(2.5, 0.8, 2.1, 0.1), '#3b2358', [0, -1.3, 0])]);
  const frame = bake([-1, 1].flatMap((s) => [p(box(0.8, 19, 0.8), C.violet, [s * 4.4, -8.8, 2.6], [0, 0, s * 0.46]), p(box(0.8, 19, 0.8), C.violet, [s * 4.4, -8.8, -2.6], [0, 0, s * 0.46])]));
  return { spin: bake(spin), glow: bake(glow), cabins, frame };
}
