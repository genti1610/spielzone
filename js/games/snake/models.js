// Painted wooden toys for the snake garden. Every model is one merged geometry with vertex colours,
// so each kind of thing costs a single instanced draw call.
import { THREE } from '../three-kit.js';

const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const m = new THREE.Matrix4();

function part(geometry, color, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.deleteAttribute('uv');
  m.compose(v.set(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.dispose();
  return g;
}
const join = (...parts) => {
  const list = parts.flat();
  const out = THREE.mergeGeometries(list);
  list.forEach((g) => g.dispose());
  return out;
};

const ball = (w = 16, h = 12) => new THREE.SphereGeometry(1, w, h);
const box = (x, y, z, r = 0.06) => new THREE.RoundedBoxGeometry(x, y, z, 2, r);
const rod = (r1, r2, h, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n);
const ring = (r, t, n = 24) => new THREE.TorusGeometry(r, t, 8, n);

const CREAM = '#fff3d9';
const CHERRY = '#8c3f24';
const DARK = '#2b1710';

function star() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 ? 0.45 : 1;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
}

function chevron() {
  const s = new THREE.Shape();
  [[-0.24, -0.3], [0.02, -0.3], [0.26, 0], [0.02, 0.3], [-0.24, 0.3], [0, 0]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
}

export const MODELS = {
  bead: () => part(ball(16, 12), '#ffffff', [0, 0, 0], [0.3, 0.36, 0.38]),
  thread: () => part(ball(8, 6), '#ffffff', [0, 0, 0], 0.1),
  // looks along +x
  head: () => join(
    part(ball(24, 18), '#ffffff', [0.02, 0.03, 0], [0.5, 0.42, 0.47]),
    part(ball(18, 12), '#ffffff', [0.3, -0.05, 0], [0.3, 0.27, 0.35]),
    part(ball(8, 6), '#4a2a20', [0.57, 0.04, 0.11], 0.035),
    part(ball(8, 6), '#4a2a20', [0.57, 0.04, -0.11], 0.035),
    part(ball(10, 8), '#ff9d8a', [0.22, -0.03, 0.36], [0.09, 0.07, 0.05]),
    part(ball(10, 8), '#ff9d8a', [0.22, -0.03, -0.36], [0.09, 0.07, 0.05]),
  ),
  eye: () => part(ball(16, 12), '#fffdf6', [0, 0, 0], 1),
  pupil: () => part(ball(12, 10), '#1d1210', [0, 0, 0], 1),
  lid: () => part(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff'),
  tongue: () => join(
    part(box(0.34, 0.03, 0.07, 0.012), '#d8352a', [0.17, 0, 0]),
    part(box(0.16, 0.03, 0.05, 0.012), '#d8352a', [0.38, 0, 0.05], 1, [0, -0.6, 0]),
    part(box(0.16, 0.03, 0.05, 0.012), '#d8352a', [0.38, 0, -0.05], 1, [0, 0.6, 0]),
  ),
  apple: () => {
    const pts = [[0, -0.3], [0.13, -0.33], [0.28, -0.22], [0.36, -0.02], [0.36, 0.13], [0.28, 0.27], [0.14, 0.31], [0.04, 0.25], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y));
    return join(
      part(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(16), 20), '#d8291f'),
      part(rod(0.025, 0.035, 0.22, 6), '#6b3a1e', [0.02, 0.33, 0], 1, [0, 0, -0.2]),
      part(ball(10, 6), '#5da32c', [0.16, 0.4, 0], [0.16, 0.03, 0.08], [0, 0, 0.35]),
      part(ball(8, 6), '#ffb0a0', [-0.16, 0.16, 0.24], [0.07, 0.08, 0.03], [-0.4, -0.5, 0]),
    );
  },
  gold: () => join(
    part(ball(18, 14), '#f6b81c', [0, 0, 0], [0.32, 0.32, 0.32]),
    part(rod(0.025, 0.035, 0.2, 6), '#6b3a1e', [0, 0.36, 0]),
    part(star(), '#fff3c4', [0, 0.02, 0.27], [0.13, 0.13, 0.13], [-0.1, 0, 0]),
    part(ball(8, 6), '#5da32c', [0.13, 0.38, 0], [0.14, 0.03, 0.07]),
  ),
  honey: () => join(
    part(rod(0.27, 0.23, 0.42, 16), '#eb9c14', [0, -0.05, 0]),
    part(rod(0.31, 0.31, 0.12, 16), CREAM, [0, 0.2, 0]),
    part(rod(0.05, 0.05, 0.4, 8), CHERRY, [0.08, 0.38, 0], 1, [0, 0, -0.4]),
    part(box(0.32, 0.18, 0.02, 0.008), CREAM, [0, -0.06, 0.25]),
  ),
  acorn: () => join(
    part(ball(16, 12), '#f5b21a', [0, -0.06, 0], [0.25, 0.33, 0.25]),
    part(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#b06a1e', [0, 0.04, 0], [0.29, 0.2, 0.29]),
    part(rod(0.03, 0.04, 0.16, 6), '#6b3a1e', [0, 0.34, 0]),
  ),
  poison: () => join(
    part(rod(0.11, 0.16, 0.36, 12), CREAM, [0, -0.12, 0]),
    part(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), '#8b2f8f', [0, 0.02, 0], [0.4, 0.34, 0.4]),
    ...[[0, 0.36, 0.02, 0.08], [0.22, 0.25, 0.12, 0.06], [-0.2, 0.26, 0.14, 0.07], [0.05, 0.22, 0.29, 0.06], [-0.05, 0.27, -0.22, 0.06], [0.27, 0.18, -0.15, 0.05]].map(([x, y, z, s]) => part(ball(8, 6), '#e9f28a', [x, y, z], s)),
  ),
  key: () => join(
    part(ring(0.15, 0.055), '#ffffff', [-0.2, 0, 0]),
    part(rod(0.05, 0.05, 0.42, 8), '#ffffff', [0.14, 0, 0], 1, [0, 0, Math.PI / 2]),
    part(box(0.07, 0.16, 0.08, 0.02), '#ffffff', [0.3, -0.1, 0]),
    part(box(0.07, 0.12, 0.08, 0.02), '#ffffff', [0.17, -0.09, 0]),
  ),
  cage: () => join(
    part(rod(0.44, 0.44, 0.07, 18), '#ffffff', [0, -0.3, 0]),
    part(rod(0.44, 0.44, 0.07, 18), '#ffffff', [0, 0.46, 0]),
    part(ball(8, 6), '#ffffff', [0, 0.54, 0], 0.09),
    ...Array.from({ length: 8 }, (_, i) => part(rod(0.03, 0.03, 0.76, 6), '#ffffff', [Math.cos((i * Math.PI) / 4) * 0.41, 0.08, Math.sin((i * Math.PI) / 4) * 0.41])),
  ),
  crate: () => join(
    part(box(0.84, 0.78, 0.84, 0.05), '#d59a4f', [0, 0, 0]),
    ...[-0.36, 0.36].flatMap((o) => [
      part(box(0.9, 0.13, 0.13, 0.03), '#a4602b', [0, 0.35, o]), part(box(0.13, 0.13, 0.9, 0.03), '#a4602b', [o, 0.35, 0]),
      part(box(0.13, 0.8, 0.9, 0.03), '#a4602b', [o, -0.02, 0], [1, 1, 0.1], [0, 0, 0]),
    ]),
    part(box(1, 0.1, 0.14, 0.03), '#a4602b', [0, 0.37, 0], 1, [0, Math.PI / 4, 0]),
    part(box(0.94, 0.11, 0.1, 0.02), '#a4602b', [0, -0.02, 0.41], 1, [0, 0, 0.7]),
  ),
  plate: () => join(
    part(box(0.86, 0.06, 0.86, 0.025), '#f7d98b', [0, 0, 0]),
    part(box(0.66, 0.08, 0.66, 0.025), '#c23a24', [0, 0.01, 0]),
    part(box(0.44, 0.1, 0.44, 0.025), '#f7d98b', [0, 0.01, 0]),
  ),
  gate: () => join(
    ...[-0.36, -0.12, 0.12, 0.36].map((x) => part(box(0.2, 0.86, 0.16, 0.04), CREAM, [x, 0, 0])),
    part(box(1, 0.13, 0.22, 0.03), '#c23a24', [0, 0.18, 0]),
    part(box(1, 0.13, 0.22, 0.03), '#c23a24', [0, -0.18, 0]),
  ),
  door: () => join(
    part(box(0.96, 0.92, 0.3, 0.06), '#ffffff', [0, 0, 0]),
    part(box(0.7, 0.66, 0.34, 0.04), '#e8dcc6', [0, 0, 0]),
    part(rod(0.11, 0.11, 0.38, 14), DARK, [0, 0.05, 0], 1, [Math.PI / 2, 0, 0]),
    part(box(0.08, 0.2, 0.38, 0.02), DARK, [0, -0.09, 0]),
  ),
  well: () => join(
    part(ring(0.4, 0.12, 20), '#ffffff', [0, 0.05, 0], 1, [Math.PI / 2, 0, 0]),
    part(rod(0.36, 0.36, 0.02, 20), '#1c2f3a', [0, 0.02, 0]),
  ),
  hill: () => join(
    part(ball(14, 8), '#8a5a35', [0, -0.05, 0], [0.42, 0.16, 0.42]),
    part(rod(0.24, 0.24, 0.03, 14), '#4a2c19', [0, 0.1, 0]),
  ),
  mole: () => join(
    part(new THREE.CapsuleGeometry(0.27, 0.32, 6, 16), '#5b4a52', [0, 0.1, 0]),
    part(ball(12, 8), '#f0b7a4', [0, 0.22, 0.28], [0.13, 0.1, 0.1]),
    part(ball(8, 6), '#d8352a', [0, 0.25, 0.38], 0.06),
    part(ball(8, 6), '#1d1210', [0.11, 0.37, 0.22], 0.035),
    part(ball(8, 6), '#1d1210', [-0.11, 0.37, 0.22], 0.035),
    part(ball(8, 6), '#f0b7a4', [0.25, 0.05, 0.18], [0.1, 0.06, 0.1]),
    part(ball(8, 6), '#f0b7a4', [-0.25, 0.05, 0.18], [0.1, 0.06, 0.1]),
    part(rod(0.29, 0.29, 0.09, 16), '#f6b81c', [0, 0.47, 0]),
    part(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#f6b81c', [0, 0.49, 0], [0.24, 0.2, 0.24]),
  ),
  // movers look along +x
  igel: () => join(
    part(ball(16, 12), '#7a4a2c', [-0.06, 0, 0], [0.38, 0.32, 0.34]),
    ...Array.from({ length: 34 }, (_, i) => {
      const a = i * 2.4;
      const h = 0.95 - (i / 34) * 0.95;
      const r = Math.sqrt(1 - h * h);
      const d = [Math.cos(a) * r, h, Math.sin(a) * r];
      return part(new THREE.ConeGeometry(0.055, 0.2, 5), i % 2 ? '#c98a55' : '#5a3320', [-0.1 + d[0] * 0.38, d[1] * 0.34, d[2] * 0.36], 1, [Math.atan2(d[2], d[1] + 0.001), 0, -Math.asin(d[0]) - 0.25]);
    }).filter(Boolean),
    part(new THREE.ConeGeometry(0.2, 0.34, 14), '#f3cfa4', [0.36, -0.04, 0], 1, [0, 0, -Math.PI / 2]),
    part(ball(8, 6), '#1d1210', [0.54, -0.03, 0], 0.06),
    part(ball(8, 6), '#1d1210', [0.34, 0.12, 0.13], 0.04),
    part(ball(8, 6), '#1d1210', [0.34, 0.12, -0.13], 0.04),
  ),
  ente: () => join(
    part(ball(16, 12), '#f7c62f', [-0.04, -0.08, 0], [0.38, 0.24, 0.28]),
    part(ball(14, 10), '#f7c62f', [0.2, 0.22, 0], 0.2),
    part(box(0.18, 0.06, 0.16, 0.02), '#e8611c', [0.41, 0.19, 0]),
    part(new THREE.ConeGeometry(0.12, 0.24, 8), '#e3ab16', [-0.42, 0.02, 0], 1, [0, 0, 0.9]),
    part(ball(8, 6), '#1d1210', [0.3, 0.28, 0.13], 0.035),
    part(ball(8, 6), '#1d1210', [0.3, 0.28, -0.13], 0.035),
    part(ball(10, 6), '#e3ab16', [-0.08, -0.03, 0.25], [0.2, 0.12, 0.06]),
    part(ball(10, 6), '#e3ab16', [-0.08, -0.03, -0.25], [0.2, 0.12, 0.06]),
    part(rod(0.42, 0.44, 0.07, 18), '#5da34a', [0, -0.33, 0]),
  ),
  ball: () => join(
    part(new THREE.IcosahedronGeometry(1, 2), '#ffffff', [0, 0, 0], 0.42),
    part(ball(8, 6), '#cfdde0', [0.25, 0.2, 0.2], 0.13),
    part(ball(8, 6), '#cfdde0', [-0.25, -0.15, 0.24], 0.12),
    part(ball(8, 6), '#cfdde0', [0, 0.1, -0.33], 0.13),
    part(ball(8, 6), '#cfdde0', [0.05, -0.33, 0], 0.13),
  ),
  zug: () => join(
    part(box(0.9, 0.26, 0.6, 0.06), '#c23a24', [0, -0.14, 0]),
    part(rod(0.22, 0.22, 0.52, 16), '#2f7a3d', [0.16, 0.14, 0], 1, [0, 0, Math.PI / 2]),
    part(box(0.34, 0.46, 0.54, 0.05), '#f6b81c', [-0.26, 0.2, 0]),
    part(box(0.44, 0.08, 0.64, 0.03), '#c23a24', [-0.26, 0.46, 0]),
    part(rod(0.1, 0.06, 0.2, 12), DARK, [0.28, 0.43, 0]),
    ...[-0.26, 0.26].flatMap((x) => [0.3, -0.3].map((z) => part(rod(0.15, 0.15, 0.08, 14), DARK, [x, -0.25, z], 1, [Math.PI / 2, 0, 0]))),
  ),
  wagon: () => join(
    part(box(0.8, 0.36, 0.56, 0.05), '#ffffff', [0, -0.06, 0]),
    part(box(0.66, 0.1, 0.42, 0.03), '#6b3a1e', [0, 0.12, 0]),
    ...[[-0.18, 0.08], [0.02, -0.08], [0.2, 0.07]].map(([x, z]) => part(ball(10, 8), '#d8291f', [x, 0.2, z], 0.13)),
    ...[-0.24, 0.24].flatMap((x) => [0.28, -0.28].map((z) => part(rod(0.13, 0.13, 0.07, 14), DARK, [x, -0.26, z], 1, [Math.PI / 2, 0, 0]))),
  ),
  fuchs: () => animal('#e3701f', '#e8792a', '#fff3d9', false),
  dachs: () => animal('#6f6a68', '#fffaf0', '#26211f', false),
  blech: () => animal('#8fa3a5', '#f3e7c8', '#c23a24', true),
  stud: () => part(ball(8, 6), '#fff3d9', [0, 0, 0], 0.075),
  star: () => part(star(), '#ffd23c', [0, 0, 0], 1),
  chip: () => part(box(1, 0.5, 0.7, 0.12), '#ffffff'),
  leafmark: () => join(
    part(ring(0.34, 0.06, 18), '#fff3d9', [0, 0, 0], 1, [Math.PI / 2, 0, 0]),
    part(ball(8, 6), '#2f7a3d', [0, 0.05, 0], [0.16, 0.1, 0.16]),
  ),
  chevron: () => part(chevron(), '#f7d98b', [0, 0, 0], 1, [-Math.PI / 2, 0, 0]),
  rail: () => part(box(1, 0.42, 0.44, 0.04), '#ffffff'),
  knob: () => join(part(box(0.56, 0.56, 0.56, 0.08), '#8c3f24', [0, -0.2, 0]), part(ball(14, 10), '#ffffff', [0, 0.16, 0], 0.23)),
  post: () => join(part(rod(0.09, 0.11, 0.5, 10), '#ffffff', [0, 0, 0]), part(ball(10, 8), '#fff3d9', [0, 0.28, 0], 0.12)),
  stone: () => join(part(box(0.86, 0.66, 0.86, 0.12), '#b9b3a6', [0, 0, 0]), part(box(0.5, 0.12, 0.5, 0.05), '#cfcabd', [0, 0.33, 0])),
};

function animal(coat, face, stripe, tin) {
  return join(
    part(ball(18, 12), coat, [-0.2, 0, 0], [0.46, 0.34, 0.36]),
    part(ball(18, 12), face, [0.26, 0.12, 0], [0.32, 0.28, 0.3]),
    part(new THREE.ConeGeometry(0.17, 0.32, 12), '#fff3d9', [0.55, 0.04, 0], 1, [0, 0, -Math.PI / 2]),
    part(ball(8, 6), '#1d1210', [0.72, 0.05, 0], 0.075),
    ...[0.15, -0.15].flatMap((z) => [
      part(box(0.42, 0.06, 0.1, 0.02), stripe, [0.3, 0.33, z], 1, [0, 0, -0.35]),
      part(new THREE.ConeGeometry(0.1, 0.2, 4), stripe === face ? coat : stripe, [0.12, 0.42, z * 1.35]),
      part(ball(8, 6), '#fffdf6', [0.47, 0.22, z], 0.07),
      part(ball(8, 6), '#1d1210', [0.52, 0.23, z], 0.045),
    ]),
    part(new THREE.ConeGeometry(0.16, 0.5, 10), coat, [-0.75, 0.12, 0], 1, [0, 0, 1.25]),
    part(ball(8, 6), face, [-0.95, 0.2, 0], 0.12),
    ...[-0.4, 0.1].flatMap((x) => [0.2, -0.2].map((z) => part(rod(0.09, 0.09, 0.3, 8), stripe === face ? '#4a2a20' : stripe, [x, -0.28, z]))),
    ...(tin ? [part(ring(0.15, 0.045, 14), '#f6b81c', [-0.3, 0.62, 0.0]), part(rod(0.04, 0.04, 0.25, 8), '#f6b81c', [-0.3, 0.4, 0])] : []),
  );
}

/** Wall block per world, one cell wide. */
export const WALLS = {
  wiese: () => join(
    part(box(0.94, 0.62, 0.94, 0.16), '#3c8232', [0, 0, 0]),
    ...[[-0.22, -0.2], [0.24, -0.16], [-0.18, 0.24], [0.22, 0.22]].map(([x, z], i) => part(ball(10, 8), i % 2 ? '#4c9a3b' : '#458f37', [x, 0.28, z], [0.26, 0.16, 0.26])),
    ...[[-0.3, 0.3, 0.05], [0.12, 0.4, 0.3], [0.32, 0.36, -0.2]].map(([x, y, z]) => part(ball(6, 5), '#ffe9f0', [x, y + 0.03, z], 0.06)),
  ),
  beet: () => join(
    part(box(0.96, 0.5, 0.96, 0.05), '#9a4f28', [0, -0.06, 0]),
    part(box(0.76, 0.1, 0.76, 0.03), '#4d2c18', [0, 0.18, 0]),
    ...[0, 1, 2, 3, 4].map((i) => part(ball(9, 7), i % 2 ? '#8ccb4e' : '#6fb23a', [Math.cos(i * 1.26) * 0.17, 0.3, Math.sin(i * 1.26) * 0.17], [0.2, 0.14, 0.2], [0.3 * Math.sin(i), 0, -0.3 * Math.cos(i)])),
    part(ball(10, 8), '#c9e88b', [0, 0.36, 0], 0.17),
  ),
  teich: () => join(
    part(ball(12, 8), '#8f8f86', [-0.05, -0.05, 0.02], [0.46, 0.4, 0.45]),
    part(ball(10, 7), '#a5a59a', [0.24, -0.12, 0.2], [0.28, 0.26, 0.27]),
    part(ball(10, 7), '#7c7d75', [0.2, -0.1, -0.24], [0.28, 0.28, 0.25]),
    part(ball(10, 6), '#5da34a', [-0.08, 0.27, 0.02], [0.3, 0.1, 0.28]),
    part(ball(8, 6), '#f7b6c8', [0.0, 0.37, 0.08], [0.11, 0.08, 0.11]),
  ),
  winter: () => join(
    part(box(0.94, 0.56, 0.94, 0.14), '#2f6b48', [0, -0.04, 0]),
    part(box(0.96, 0.24, 0.96, 0.11), '#ffffff', [0, 0.26, 0]),
    part(ball(6, 5), '#d8352a', [0.2, 0.06, 0.46], 0.07),
    part(ball(6, 5), '#d8352a', [-0.18, -0.06, 0.46], 0.07),
  ),
  werkstatt: () => join(
    part(box(0.92, 0.72, 0.92, 0.07), '#ffffff', [0, 0, 0]),
    part(box(0.66, 0.04, 0.66, 0.015), '#fff3d9', [0, 0.36, 0]),
    part(box(0.66, 0.44, 0.04, 0.015), '#fff3d9', [0, 0, 0.455]),
  ),
  nacht: () => join(
    part(rod(0.42, 0.47, 0.62, 14), '#7d5232', [0, 0, 0]),
    part(rod(0.36, 0.36, 0.04, 14), '#d9a86c', [0, 0.32, 0]),
    part(ring(0.2, 0.02, 16), '#a87443', [0, 0.34, 0], 1, [Math.PI / 2, 0, 0]),
    part(ball(8, 6), '#6fa04a', [0.3, 0.2, 0.3], [0.16, 0.12, 0.16]),
  ),
};

/** Scenery around the board: [geometry builders, how many]. */
const tree = (leaf, trunk = '#8c4f2a') => () => join(
  part(rod(0.16, 0.2, 0.7), trunk, [0, 0.35, 0]),
  part(new THREE.ConeGeometry(0.85, 1.2, 14), leaf, [0, 1.15, 0]), part(new THREE.ConeGeometry(0.62, 0.95, 14), leaf, [0, 1.75, 0]),
);
const round = (leaf, fruit) => () => join(
  part(rod(0.15, 0.2, 0.9), '#8c4f2a', [0, 0.45, 0]),
  part(ball(16, 12), leaf, [0, 1.45, 0], [0.85, 0.8, 0.85]),
  ...(fruit ? [[0.5, 1.6, 0.55], [-0.35, 1.3, 0.72], [0.1, 1.95, 0.5], [-0.6, 1.75, 0.3]].map((p) => part(ball(8, 6), fruit, p, 0.13)) : []),
);
const flower = (petal) => () => join(
  part(rod(0.03, 0.03, 0.4, 6), '#4c8a34', [0, 0.2, 0]),
  ...Array.from({ length: 6 }, (_, i) => part(ball(7, 5), petal, [Math.cos(i * 1.05) * 0.14, 0.42, Math.sin(i * 1.05) * 0.14], [0.1, 0.05, 0.1])),
  part(ball(8, 6), '#f6b81c', [0, 0.44, 0], 0.09),
);
const cabbage = () => join(part(ball(12, 8), '#8ccb4e', [0, 0.16, 0], [0.34, 0.24, 0.34]), part(ball(10, 8), '#c9e88b', [0, 0.28, 0], 0.2));
const pumpkin = () => join(...[0, 1, 2, 3, 4, 5].map((i) => part(ball(9, 8), i % 2 ? '#ea7c1c' : '#f08d2c', [Math.cos(i * 1.047) * 0.17, 0.26, Math.sin(i * 1.047) * 0.17], [0.24, 0.28, 0.24])), part(rod(0.05, 0.07, 0.2, 6), '#4c8a34', [0, 0.58, 0]));
const lily = () => join(part(rod(0.5, 0.5, 0.05, 18), '#5da34a', [0, 0.03, 0]), ...Array.from({ length: 7 }, (_, i) => part(ball(7, 5), '#fbd0dc', [Math.cos(i * 0.9) * 0.14, 0.14, Math.sin(i * 0.9) * 0.14], [0.11, 0.09, 0.07], [0, -i * 0.9, 0.5])), part(ball(7, 5), '#f6b81c', [0, 0.16, 0], 0.08));
const reed = () => join(...[[-0.1, 1.1], [0.08, 1.4], [0.2, 0.95]].flatMap(([x, h]) => [part(rod(0.025, 0.03, h, 5), '#6fa04a', [x, h / 2, 0]), part(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), '#7a4526', [x, h, 0])]));
const snowman = () => join(part(ball(14, 10), '#ffffff', [0, 0.38, 0], 0.44), part(ball(14, 10), '#ffffff', [0, 0.98, 0], 0.3), part(new THREE.ConeGeometry(0.06, 0.3, 8), '#ea7c1c', [0, 1, 0.38], 1, [Math.PI / 2, 0, 0]), part(rod(0.2, 0.2, 0.28, 12), '#8c3f24', [0, 1.38, 0]), part(rod(0.32, 0.32, 0.05, 12), '#8c3f24', [0, 1.24, 0]), part(ball(6, 5), '#1d1210', [0.1, 1.06, 0.27], 0.035), part(ball(6, 5), '#1d1210', [-0.1, 1.06, 0.27], 0.035));
const blocks = () => join(part(box(0.7, 0.7, 0.7), '#c23a24', [0, 0.35, 0], 1, [0, 0.3, 0]), part(box(0.6, 0.6, 0.6), '#f6b81c', [0.7, 0.3, 0.2], 1, [0, -0.4, 0]), part(box(0.55, 0.55, 0.55), '#2f7a3d', [0.3, 0.97, 0.1], 1, [0, 0.8, 0]));
const cone = () => join(part(rod(0.45, 0.45, 0.14, 18), '#c23a24', [0, 0.07, 0]), part(rod(0.38, 0.38, 0.14, 18), '#f6b81c', [0, 0.21, 0]), part(rod(0.31, 0.31, 0.14, 18), '#2f7a3d', [0, 0.35, 0]), part(rod(0.24, 0.24, 0.14, 18), '#fff3d9', [0, 0.49, 0]), part(ball(12, 8), '#c23a24', [0, 0.68, 0], 0.17));
const pencil = () => join(part(rod(0.13, 0.13, 2, 6), '#f6b81c', [0, 0.13, 0], 1, [0, 0, Math.PI / 2]), part(new THREE.ConeGeometry(0.13, 0.35, 6), '#f3cfa4', [1.17, 0.13, 0], 1, [0, 0, -Math.PI / 2]), part(rod(0.14, 0.14, 0.2, 8), '#d8352a', [-1.08, 0.13, 0], 1, [0, 0, Math.PI / 2]));
const shroom = () => join(part(rod(0.12, 0.17, 0.5), '#fff3d9', [0, 0.25, 0]), part(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#c23a24', [0, 0.42, 0], [0.42, 0.34, 0.42]), ...[[0, 0.75, 0], [0.24, 0.62, 0.16], [-0.2, 0.64, 0.2], [0.02, 0.6, -0.3]].map((p) => part(ball(6, 5), '#fff3d9', p, 0.07)));

export const THEMES = {
  wiese: { a: '#b3da66', b: '#a5cf55', ground: '#8fc247', rail: '#8c3f24', sun: '#fff0cf', sky: '#eaf6d8', props: [[round('#4c9a3b', '#d8291f'), 9], [tree('#3c8232'), 7], [flower('#ffffff'), 22], [flower('#f28ba8'), 14]] },
  beet: { a: '#cf9860', b: '#c48b53', ground: '#8dba48', rail: '#6e3a1f', sun: '#fff0cf', sky: '#f3ecd4', props: [[cabbage, 26], [pumpkin, 16], [round('#5da32c', '#f6b81c'), 8], [flower('#f6b81c'), 14]] },
  teich: { a: '#a9d9a4', b: '#9ccf98', ground: '#4d9c8f', rail: '#7b4a2a', sun: '#fff4dc', sky: '#dff1e4', props: [[lily, 26], [reed, 24]] },
  winter: { a: '#dfe9e6', b: '#cddbd8', ground: '#d5e1de', rail: '#a5452c', sun: '#fff4e2', sky: '#eef3f0', ice: '#a8d3dc', props: [[tree('#2f6b48'), 16], [snowman, 5], [tree('#e9efe6'), 9]] },
  werkstatt: { a: '#e8c388', b: '#dfb677', ground: '#c08a4e', rail: '#8c3f24', sun: '#fff0cf', sky: '#f6e6c6', props: [[blocks, 8], [cone, 9], [pencil, 9]], tint: ['#c23a24', '#2f7a3d', '#e9a915', '#2f5fae'] },
  nacht: { a: '#6d9a55', b: '#628e4c', ground: '#4f7a40', rail: '#6e3a1f', sun: '#ffe2b0', sky: '#cfdcb4', props: [[shroom, 22], [tree('#2f5c33'), 16]] },
};
