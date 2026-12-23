// Mietkönig: Figuren, Häuser, Hotels, Spielersymbole und das Abendlicht, das sich im Metall spiegelt.
// Alles prozedural. Jede Figur ist EINE Geometrie mit Farben je Ecke (ein Draw Call) plus Sockelring.
import { THREE, disposeTree } from '../three-kit.js';
import { COLORS } from './data.js';

export const TOKEN_IDS = ['traktor', 'ente', 'koffer', 'rakete', 'kaktus', 'kessel', 'sofa', 'gitarre'];

const SILVER = '#d3d2cf';
const STEEL = '#8d9095';
const DARK = '#34363b';
const BRASS = '#e0aa45';
const COPPER = '#cf7d52';

/* ---- Geometrie-Baukasten ---- */

const UNIT = new THREE.Vector3(1, 1, 1);

/** Ein Teil: Geometrie, Farbe, Lage. */
function part(geometry, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const scale = Array.isArray(s) ? new THREE.Vector3(...s) : UNIT.clone().multiplyScalar(s);
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    scale,
  );
  return { geometry, color, matrix };
}

/** Fasst Teile zu einer Geometrie mit Eckenfarben zusammen und gibt die Einzelteile frei. */
function bake(parts, transform = null) {
  const position = [];
  const normal = [];
  const color = [];
  const index = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  const nm = new THREE.Matrix3();
  for (const item of parts) {
    const m = transform ? transform.clone().multiply(item.matrix) : item.matrix;
    nm.getNormalMatrix(m);
    c.set(item.color);
    const g = item.geometry;
    const base = position.length / 3;
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      color.push(c.r, c.g, c.b);
    }
    const flip = m.determinant() < 0;
    const count = g.index ? g.index.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => base + (g.index ? g.index.getX(i + k) : i + k));
      if (flip) index.push(a, d, b);
      else index.push(a, b, d);
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  out.setIndex(index);
  out.computeBoundingSphere();
  return out;
}

const box = (w, h, d, r = 0.02, seg = 2) => new THREE.RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const ball = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
const rod = (r1, r2, h, seg = 20) => new THREE.CylinderGeometry(r1, r2, h, seg);
const lathe = (points, seg = 36) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const curve = (...points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));

/** Schlauch entlang einer Kurve; radius(t) frei, `ribs` faltet den Querschnitt (Kaktus). */
function sweep(path, radius, { ribs = 0, depth = 0.16, steps = 28, around = 20 } = {}) {
  const frames = path.computeFrenetFrames(steps, false);
  const position = [];
  const index = [];
  const at = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    path.getPointAt(t, at);
    const r = Math.max(0.0005, radius(t));
    for (let k = 0; k < around; k += 1) {
      const a = (k / around) * Math.PI * 2;
      const rr = ribs ? r * (1 - depth * (0.5 - 0.5 * Math.cos(a * ribs))) : r;
      const cos = Math.cos(a) * rr;
      const sin = Math.sin(a) * rr;
      position.push(
        at.x + cos * frames.normals[i].x + sin * frames.binormals[i].x,
        at.y + cos * frames.normals[i].y + sin * frames.binormals[i].y,
        at.z + cos * frames.normals[i].z + sin * frames.binormals[i].z,
      );
      if (i < steps) {
        const a0 = i * around + k;
        const a1 = i * around + ((k + 1) % around);
        index.push(a0, a1, a0 + around, a1, a1 + around, a0 + around);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const rounded = (r, end = 0.12) => (t) => r * Math.sqrt(Math.max(0, 1 - Math.max(0, (end - t) / end, (t - 1 + end) / end) ** 2));

/* ---- Die acht Figuren: Stand auf y = 0, Radius höchstens ca. 0,5, Fahrtrichtung -x, Schauseite +z ---- */

function wheel(x, y, z, r, w, lugs) {
  const lay = [Math.PI / 2, 0, 0];
  const list = [
    part(rod(r, r, w, 32), DARK, { p: [x, y, z], r: lay }),
    part(rod(r * 0.62, r * 0.62, w * 1.08, 24), BRASS, { p: [x, y, z], r: lay }),
    part(rod(r * 0.2, r * 0.2, w * 1.35, 16), SILVER, { p: [x, y, z], r: lay }),
  ];
  for (let i = 0; i < lugs; i += 1) {
    const a = (i / lugs) * Math.PI * 2;
    list.push(part(box(r * 0.17, r * 0.16, w * 1.02, 0.008, 1), DARK, { p: [x + Math.cos(a) * r, y + Math.sin(a) * r, z], r: [0, 0, a + Math.PI / 2] }));
  }
  return list;
}

const BUILD = {
  traktor() {
    const list = [
      ...wheel(0.2, 0.31, 0.27, 0.29, 0.16, 16), ...wheel(0.2, 0.31, -0.27, 0.29, 0.16, 16),
      ...wheel(-0.36, 0.165, 0.2, 0.15, 0.11, 0), ...wheel(-0.36, 0.165, -0.2, 0.15, 0.11, 0),
      part(box(0.8, 0.13, 0.2), STEEL, { p: [-0.06, 0.3, 0] }),
      part(rod(0.03, 0.03, 0.42, 10), STEEL, { p: [-0.36, 0.165, 0], r: [Math.PI / 2, 0, 0] }),
      part(box(0.52, 0.27, 0.27, 0.07, 3), SILVER, { p: [-0.25, 0.48, 0] }),
      part(box(0.03, 0.2, 0.2, 0.01), DARK, { p: [-0.51, 0.47, 0] }),
      part(box(0.36, 0.2, 0.34, 0.04), SILVER, { p: [0.2, 0.52, 0] }),
      part(box(0.2, 0.06, 0.24, 0.025), DARK, { p: [0.2, 0.65, 0] }),
      part(box(0.05, 0.2, 0.24, 0.02), DARK, { p: [0.31, 0.74, 0] }),
      part(new THREE.TorusGeometry(0.075, 0.014, 8, 20), DARK, { p: [0.0, 0.74, 0], r: [0, Math.PI / 2 - 0.4, 0] }),
      part(rod(0.012, 0.012, 0.16, 8), STEEL, { p: [-0.03, 0.67, 0], r: [0, 0, 0.4] }),
      part(box(0.54, 0.06, 0.5, 0.028, 3), SILVER, { p: [0.17, 1.03, 0] }),
      part(rod(0.03, 0.03, 0.34, 14), BRASS, { p: [-0.3, 0.76, 0.05] }),
      part(rod(0.042, 0.034, 0.05, 14), BRASS, { p: [-0.3, 0.94, 0.05] }),
    ];
    for (const z of [-1, 1]) {
      list.push(part(ball(0.042, 14, 10), BRASS, { p: [-0.5, 0.55, z * 0.08], s: [0.6, 1, 1] }));
      list.push(part(new THREE.TorusGeometry(0.335, 0.04, 8, 24, Math.PI * 0.8), SILVER, { p: [0.2, 0.31, z * 0.27], r: [0, 0, 0.35], s: [1, 1, 2] }));
      for (const x of [-0.05, 0.38]) list.push(part(rod(0.016, 0.016, 0.42, 8), STEEL, { p: [x, 0.81, z * 0.19] }));
    }
    return { parts: list, yaw: 0.5, scale: 0.98 };
  },

  ente() {
    const list = [
      part(ball(0.4, 36, 24), SILVER, { p: [0.05, 0.32, 0], s: [1.08, 0.78, 0.86] }),
      part(ball(0.2, 28, 18), SILVER, { p: [-0.16, 0.46, 0], s: [1, 1.05, 1] }),
      part(ball(0.235, 32, 22), SILVER, { p: [-0.2, 0.79, 0] }),
      part(new THREE.ConeGeometry(0.17, 0.36, 24), SILVER, { p: [0.45, 0.52, 0], r: [0, 0, -0.75], s: [1, 1, 0.8] }),
      part(ball(0.13, 24, 14), BRASS, { p: [-0.45, 0.78, 0], s: [1.05, 0.36, 1.05] }),
      part(ball(0.11, 24, 14), BRASS, { p: [-0.42, 0.725, 0], s: [1, 0.3, 0.95] }),
      part(ball(0.06, 14, 10), SILVER, { p: [-0.14, 1.02, 0], s: [1.5, 0.8, 0.6], r: [0, 0, 0.5] }),
    ];
    for (const z of [-1, 1]) {
      list.push(part(ball(0.036, 14, 10), DARK, { p: [-0.33, 0.86, z * 0.165] }));
      list.push(part(ball(0.23, 24, 14), STEEL, { p: [0.12, 0.4, z * 0.31], r: [z * 0.25, 0, -0.35], s: [1.05, 0.62, 0.32] }));
      list.push(part(ball(0.15, 20, 12), SILVER, { p: [0.18, 0.43, z * 0.36], r: [z * 0.25, 0, -0.45], s: [1.05, 0.5, 0.3] }));
    }
    return { parts: list, yaw: 0.55, scale: 1.0 };
  },

  koffer() {
    const list = [
      part(box(0.96, 0.66, 0.3, 0.07, 4), SILVER, { p: [0, 0.37, 0] }),
      part(box(0.975, 0.025, 0.312, 0.01, 1), DARK, { p: [0, 0.47, 0] }),
      part(sweep(curve([-0.16, 0.68, 0], [-0.15, 0.8, 0], [-0.07, 0.86, 0], [0.07, 0.86, 0], [0.15, 0.8, 0], [0.16, 0.68, 0]), () => 0.032, { around: 12 }), BRASS),
      part(box(0.1, 0.05, 0.09, 0.015), DARK, { p: [-0.16, 0.71, 0] }),
      part(box(0.1, 0.05, 0.09, 0.015), DARK, { p: [0.16, 0.71, 0] }),
      part(rod(0.09, 0.09, 0.015, 24), COPPER, { p: [0.02, 0.24, 0.152], r: [Math.PI / 2, 0, 0] }),
      part(rod(0.055, 0.055, 0.02, 24), SILVER, { p: [0.02, 0.24, 0.153], r: [Math.PI / 2, 0, 0] }),
    ];
    for (const x of [-0.27, 0.27]) {
      list.push(part(box(0.085, 0.685, 0.325, 0.02), STEEL, { p: [x, 0.37, 0] }));
      list.push(part(box(0.12, 0.09, 0.03, 0.01), BRASS, { p: [x, 0.47, 0.165] }));
      for (const y of [0.07, 0.67]) for (const z of [-0.12, 0.12]) list.push(part(ball(0.052, 14, 10), BRASS, { p: [Math.sign(x) * 0.44, y + (y < 0.3 ? 0.02 : -0.02), z] }));
    }
    return { parts: list, yaw: 0.42, scale: 1.0 };
  },

  rakete() {
    const fin = new THREE.Shape();
    fin.moveTo(0, 0.42);
    fin.bezierCurveTo(0.2, 0.36, 0.29, 0.18, 0.28, -0.06);
    fin.bezierCurveTo(0.2, 0.06, 0.1, 0.09, 0, 0.09);
    fin.closePath();
    const list = [
      part(lathe([[0.001, 0.16], [0.13, 0.16], [0.17, 0.24], [0.225, 0.42], [0.24, 0.6], [0.225, 0.78], [0.18, 0.96]]), SILVER),
      part(lathe([[0.183, 0.95], [0.15, 1.05], [0.1, 1.16], [0.045, 1.25], [0.001, 1.29]]), COPPER),
      part(lathe([[0.1, 0.17], [0.11, 0.1], [0.15, 0.03], [0.12, 0.03], [0.001, 0.09]]), DARK),
      part(new THREE.TorusGeometry(0.185, 0.02, 10, 36), BRASS, { p: [0, 0.95, 0], r: [Math.PI / 2, 0, 0] }),
      part(new THREE.TorusGeometry(0.2, 0.016, 10, 36), BRASS, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }),
      part(new THREE.TorusGeometry(0.085, 0.024, 10, 28), BRASS, { p: [0, 0.68, 0.225] }),
      part(ball(0.082, 20, 14), DARK, { p: [0, 0.68, 0.215], s: [1, 1, 0.35] }),
      part(rod(0.012, 0.02, 0.1, 10), BRASS, { p: [0, 1.33, 0] }),
      part(ball(0.026, 12, 8), BRASS, { p: [0, 1.385, 0] }),
    ];
    for (let i = 0; i < 4; i += 1) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const g = new THREE.ExtrudeGeometry(fin, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 });
      g.translate(0.17, 0.06, -0.0175);
      list.push(part(g, COPPER, { r: [0, a, 0] }));
    }
    return { parts: list, yaw: 0.12, scale: 0.96 };
  },

  kaktus() {
    const ribs = { ribs: 9, depth: 0.2, around: 54, steps: 26 };
    const arm = { ribs: 7, depth: 0.2, around: 42, steps: 26 };
    const list = [
      part(lathe([[0.001, 0], [0.2, 0], [0.225, 0.02], [0.27, 0.24], [0.31, 0.24], [0.315, 0.33], [0.27, 0.335], [0.25, 0.29], [0.001, 0.29]]), COPPER),
      part(sweep(curve([0, 0.25, 0], [0, 0.6, 0], [0, 0.9, 0], [0, 1.24, 0]), rounded(0.17, 0.13), ribs), SILVER),
      part(sweep(curve([0.08, 0.56, 0], [0.26, 0.57, 0], [0.37, 0.66, 0], [0.385, 0.84, 0], [0.385, 0.99, 0]), rounded(0.092, 0.14), arm), SILVER),
      part(sweep(curve([-0.08, 0.72, 0], [-0.24, 0.73, 0], [-0.335, 0.81, 0], [-0.35, 0.95, 0], [-0.35, 1.12, 0]), rounded(0.082, 0.14), arm), SILVER),
      part(ball(0.045, 14, 10), BRASS, { p: [0, 1.27, 0] }),
    ];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      list.push(part(ball(0.05, 12, 8), COPPER, { p: [Math.cos(a) * 0.065, 1.25, Math.sin(a) * 0.065], r: [0, -a, 0.5], s: [1.1, 0.45, 0.75] }));
    }
    for (let i = 0; i < 7; i += 1) {
      const a = i * 2.4;
      list.push(part(ball(0.035, 8, 6), DARK, { p: [Math.cos(a) * 0.2, 0.295, Math.sin(a) * 0.2], s: [1, 0.6, 1] }));
    }
    return { parts: list, yaw: 0.2, scale: 0.98 };
  },

  kessel() {
    const list = [
      part(lathe([[0.001, 0.02], [0.27, 0.02], [0.31, 0.05], [0.365, 0.16], [0.385, 0.28], [0.36, 0.42], [0.29, 0.53], [0.19, 0.59], [0.17, 0.6]], 44), COPPER),
      part(new THREE.TorusGeometry(0.31, 0.022, 10, 44), BRASS, { p: [0, 0.045, 0], r: [Math.PI / 2, 0, 0] }),
      part(lathe([[0.2, 0.585], [0.205, 0.61], [0.15, 0.66], [0.07, 0.69], [0.001, 0.695]]), SILVER),
      part(ball(0.05, 18, 12), DARK, { p: [0, 0.74, 0] }),
      part(sweep(curve([-0.28, 0.26, 0], [-0.4, 0.32, 0], [-0.48, 0.45, 0], [-0.52, 0.6, 0], [-0.6, 0.67, 0]), (t) => 0.1 - 0.058 * t, { steps: 24 }), COPPER),
      part(new THREE.TorusGeometry(0.044, 0.014, 8, 20), BRASS, { p: [-0.6, 0.67, 0], r: [0, Math.PI / 2, 0.75] }),
      part(sweep(curve([-0.23, 0.55, 0], [-0.27, 0.78, 0], [-0.17, 0.98, 0], [0.02, 1.05, 0], [0.2, 0.98, 0], [0.29, 0.78, 0], [0.25, 0.55, 0]), () => 0.026, { steps: 40, around: 12 }), SILVER),
      part(sweep(curve([-0.14, 1.0, 0], [0.02, 1.05, 0], [0.17, 1.0, 0]), rounded(0.052, 0.1), { around: 14 }), DARK),
    ];
    return { parts: list, yaw: 0.3, scale: 0.94, shift: [0.06, 0, 0] };
  },

  sofa() {
    const list = [
      part(box(1.02, 0.2, 0.46, 0.05, 3), STEEL, { p: [0, 0.2, 0.0] }),
      part(box(1.0, 0.5, 0.17, 0.075, 4), SILVER, { p: [0, 0.5, -0.19], r: [-0.12, 0, 0] }),
      part(rod(0.075, 0.075, 0.98, 18), SILVER, { p: [0, 0.74, -0.22], r: [0, 0, Math.PI / 2] }),
      part(box(0.37, 0.14, 0.4, 0.05, 3), SILVER, { p: [-0.19, 0.345, 0.05] }),
      part(box(0.37, 0.14, 0.4, 0.05, 3), SILVER, { p: [0.19, 0.345, 0.05] }),
      part(box(0.2, 0.2, 0.09, 0.04, 3), COPPER, { p: [-0.25, 0.51, -0.03], r: [-0.3, 0.25, 0.2] }),
    ];
    for (const x of [-1, 1]) {
      list.push(part(box(0.13, 0.36, 0.46, 0.04, 3), SILVER, { p: [x * 0.45, 0.32, 0.0] }));
      list.push(part(rod(0.095, 0.095, 0.47, 22), SILVER, { p: [x * 0.46, 0.51, 0.0], r: [Math.PI / 2, 0, 0] }));
      list.push(part(rod(0.055, 0.055, 0.485, 18), BRASS, { p: [x * 0.46, 0.51, 0.0], r: [Math.PI / 2, 0, 0] }));
      for (const z of [-0.17, 0.17]) list.push(part(rod(0.045, 0.026, 0.12, 14), BRASS, { p: [x * 0.42, 0.06, z] }));
    }
    for (let i = 0; i < 5; i += 1) list.push(part(ball(0.02, 10, 8), BRASS, { p: [-0.32 + i * 0.16, 0.6, -0.115] }));
    return { parts: list, yaw: 0.36, scale: 0.98 };
  },

  gitarre() {
    const body = new THREE.Shape();
    body.moveTo(0, 0);
    body.bezierCurveTo(0.2, -0.01, 0.31, 0.08, 0.3, 0.22);
    body.bezierCurveTo(0.29, 0.34, 0.17, 0.35, 0.18, 0.44);
    body.bezierCurveTo(0.24, 0.5, 0.22, 0.64, 0.08, 0.65);
    body.lineTo(-0.08, 0.65);
    body.bezierCurveTo(-0.22, 0.64, -0.24, 0.5, -0.18, 0.44);
    body.bezierCurveTo(-0.17, 0.35, -0.29, 0.34, -0.3, 0.22);
    body.bezierCurveTo(-0.31, 0.08, -0.2, -0.01, 0, 0);
    const extrude = (depth) => new THREE.ExtrudeGeometry(body, { depth, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 16 });
    const list = [
      part(extrude(0.13), COPPER, { p: [0, 0.03, -0.09] }),
      part(extrude(0.004), BRASS, { p: [0, 0.045, 0.045], s: [0.93, 0.95, 1] }),
      part(new THREE.TorusGeometry(0.088, 0.014, 8, 30), SILVER, { p: [0, 0.42, 0.072] }),
      part(rod(0.085, 0.085, 0.012, 28), DARK, { p: [0, 0.42, 0.068], r: [Math.PI / 2, 0, 0] }),
      part(box(0.18, 0.035, 0.03, 0.008), DARK, { p: [0, 0.19, 0.078] }),
      part(box(0.085, 0.72, 0.05, 0.015), DARK, { p: [0, 0.87, 0.065] }),
      part(box(0.14, 0.2, 0.045, 0.025), COPPER, { p: [0, 1.31, 0.052], r: [-0.12, 0, 0] }),
    ];
    for (let i = 0; i < 7; i += 1) list.push(part(box(0.09, 0.009, 0.01, 0.002, 1), SILVER, { p: [0, 0.62 + i * 0.09, 0.092] }));
    for (const x of [-0.024, -0.008, 0.008, 0.024]) list.push(part(rod(0.0035, 0.0035, 1.06, 6), SILVER, { p: [x, 0.72, 0.1] }));
    for (const x of [-1, 1]) for (let i = 0; i < 3; i += 1) list.push(part(ball(0.024, 10, 8), SILVER, { p: [x * 0.095, 1.25 + i * 0.06, 0.05], s: [1.3, 0.8, 0.8] }));
    return { parts: list, yaw: 0.34, scale: 0.94, lean: -0.1 };
  },
};

/** Geometrie einer Figur samt Metallteller, Stand auf y = 0, Sockelradius 0,56. */
function tokenGeometry(id) {
  const { parts, yaw = 0, scale = 1, lean = 0, shift = [0, 0, 0] } = (BUILD[id] ?? BUILD.koffer)();
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(shift[0], 0.1, shift[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, yaw, 0, 'YXZ')),
    UNIT.clone().multiplyScalar(scale),
  );
  for (const item of parts) item.matrix.premultiply(place);
  parts.push(part(lathe([[0.001, 0.1], [0.43, 0.1], [0.45, 0.09]], 48), STEEL));
  parts.push(part(lathe([[0.545, 0.0], [0.565, 0.0], [0.565, 0.025], [0.545, 0.035]], 48), BRASS));
  return bake(parts);
}

function ringGeometry() {
  return lathe([[0.44, 0.085], [0.45, 0.115], [0.47, 0.125], [0.52, 0.115], [0.55, 0.085], [0.558, 0.03], [0.55, 0.0]], 56);
}

export function metalMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.27, side: THREE.DoubleSide });
}

/** Figur als Gruppe: userData.ring ist der Ring in Spielerfarbe. `metal` darf geteilt werden. */
export function createToken(id, color, metal = metalMaterial()) {
  const group = new THREE.Group();
  const figure = new THREE.Mesh(tokenGeometry(id), metal);
  const ring = new THREE.Mesh(ringGeometry(), new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide }));
  figure.castShadow = true;
  figure.receiveShadow = true;
  ring.castShadow = true;
  ring.receiveShadow = true;
  group.add(figure, ring);
  group.userData = { figure, ring, id };
  return group;
}

/* ---- Häuser ---- */

export function buildingMaterial() {
  return new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3 });
}

/** Giebelprofil, längs z ausgezogen und mittig. */
function gable(w, wall, ridge, depth) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, wall);
  s.lineTo(0, ridge);
  s.lineTo(-w / 2, wall);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Grünes Haus, 0,2 breit, Stand auf y = 0, Giebel nach +z. */
export function houseGeometry() {
  const wall = '#2bb05c';
  const roof = '#128041';
  const cream = '#fbf0d2';
  const slope = Math.atan2(0.09, 0.1);
  return bake([
    part(box(0.215, 0.014, 0.275, 0.004, 1), cream, { p: [0, 0.007, 0] }),
    part(gable(0.176, 0.13, 0.21, 0.236), wall, { p: [0, 0.012, 0] }),
    part(box(0.142, 0.022, 0.262, 0.007), roof, { p: [-0.051, 0.186, 0], r: [0, 0, slope] }),
    part(box(0.142, 0.022, 0.262, 0.007), roof, { p: [0.051, 0.186, 0], r: [0, 0, -slope] }),
    part(box(0.034, 0.08, 0.04, 0.005, 1), wall, { p: [0.05, 0.225, -0.055] }),
    part(box(0.04, 0.07, 0.01, 0.003, 1), cream, { p: [-0.032, 0.05, 0.119] }),
    part(box(0.042, 0.04, 0.01, 0.003, 1), cream, { p: [0.036, 0.078, 0.119] }),
  ]);
}

/** Rotes Hotel, 0,62 breit, Stand auf y = 0. */
export function hotelGeometry() {
  const wall = '#cf2d33';
  const roof = '#8a141d';
  const cream = '#fbf0d2';
  const list = [
    part(box(0.68, 0.016, 0.3, 0.005, 1), cream, { p: [0, 0.008, 0] }),
    part(box(0.62, 0.25, 0.235, 0.014), wall, { p: [0, 0.135, 0] }),
    part(box(0.655, 0.024, 0.268, 0.009), roof, { p: [0, 0.266, 0] }),
    part(gable(0.24, 0.0, 0.1, 0.6), roof, { p: [0, 0.272, 0], r: [0, Math.PI / 2, 0] }),
    part(box(0.17, 0.32, 0.262, 0.012), wall, { p: [0, 0.17, 0.004] }),
    part(gable(0.21, 0.0, 0.1, 0.29), roof, { p: [0, 0.326, 0.004] }),
    part(box(0.07, 0.1, 0.012, 0.004, 1), cream, { p: [0, 0.066, 0.137] }),
    part(box(0.12, 0.034, 0.05, 0.006, 1), '#e0aa45', { p: [0, 0.138, 0.15] }),
    part(rod(0.007, 0.007, 0.14, 8), '#e0aa45', { p: [0, 0.48, 0.1] }),
    part(box(0.09, 0.05, 0.008, 0.002, 1), cream, { p: [0.048, 0.52, 0.1] }),
    part(box(0.04, 0.06, 0.012, 0.004, 1), cream, { p: [0, 0.245, 0.137] }),
  ];
  for (const x of [-0.245, -0.145, 0.145, 0.245]) {
    for (const y of [0.075, 0.19]) list.push(part(box(0.05, 0.06, 0.012, 0.004, 1), cream, { p: [x, y, 0.118] }));
  }
  return bake(list);
}

/** Krone für den Sieger, Radius 0,3. */
export function crownGeometry() {
  const list = [part(lathe([[0.27, 0], [0.3, 0.01], [0.3, 0.07], [0.27, 0.08]], 40), BRASS), part(new THREE.CylinderGeometry(0.285, 0.275, 0.09, 40, 1, true), BRASS, { p: [0, 0.07, 0] })];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    list.push(part(new THREE.ConeGeometry(0.115, 0.26, 4), BRASS, { p: [Math.cos(a) * 0.27, 0.2, Math.sin(a) * 0.27], r: [0, -a, 0], s: [0.22, 1, 1] }));
    list.push(part(ball(0.04, 14, 10), SILVER, { p: [Math.cos(a) * 0.27, 0.345, Math.sin(a) * 0.27] }));
    list.push(part(ball(0.03, 12, 8), '#b3202f', { p: [Math.cos(a) * 0.298, 0.045, Math.sin(a) * 0.298] }));
  }
  return bake(list);
}

/** Tasse mit Tee und Keksteller, Stand auf y = 0, Lage neben dem Brett (Brettmitte = Ursprung). */
export function tablewareGeometry() {
  const cream = '#efe6d2';
  const green = '#2a5c48';
  const [mx, mz] = [-9.6, -5.6];
  const [px, pz] = [9.9, -4.6];
  const list = [
    part(lathe([[0.001, 0.02], [1.15, 0.02], [1.75, 0.2], [1.8, 0.25], [1.72, 0.25], [1.1, 0.09], [0.001, 0.08]], 56), cream, { p: [mx, 0, mz] }),
    part(lathe([[0.001, 0.1], [0.62, 0.1], [0.66, 0.16], [1.02, 0.7], [1.16, 1.5], [1.18, 1.56], [1.12, 1.56], [1.08, 1.46], [0.94, 0.74], [0.6, 0.24], [0.001, 0.2]], 56), green, { p: [mx, 0, mz] }),
    part(rod(1.075, 1.05, 0.02, 48), '#9a4a17', { p: [mx, 1.34, mz] }),
    part(sweep(curve([1.02, 1.25, 0], [1.42, 1.32, 0], [1.66, 1.0, 0], [1.46, 0.62, 0], [0.98, 0.56, 0]), () => 0.1, { around: 14 }), green, { p: [mx, 0, mz], r: [0, -0.7, 0] }),
    part(new THREE.TorusGeometry(1.15, 0.035, 8, 56), '#d8a648', { p: [mx, 1.56, mz], r: [Math.PI / 2, 0, 0] }),
    part(lathe([[0.001, 0.02], [1.2, 0.02], [2.0, 0.24], [2.05, 0.3], [1.95, 0.3], [1.15, 0.1], [0.001, 0.09]], 56), cream, { p: [px, 0, pz] }),
    part(new THREE.TorusGeometry(2.0, 0.03, 8, 56), '#8a1f30', { p: [px, 0.29, pz], r: [Math.PI / 2, 0, 0] }),
  ];
  [[-0.62, 0.42, 0.18, 0], [0.66, 0.35, 0.18, 0.1], [0.05, -0.62, 0.18, -0.1], [0.08, 0.1, 0.42, 0.14]].forEach(([x, z, y, tilt], n) => {
    list.push(part(rod(0.62, 0.66, 0.2, 28), '#c98f4e', { p: [px + x, y, pz + z], r: [tilt, n, tilt] }));
    for (let i = 0; i < 7; i += 1) {
      const a = i * 2.4 + n;
      const r = 0.14 + (i / 7) * 0.4;
      list.push(part(ball(0.075, 10, 8), '#4a2614', { p: [px + x + Math.cos(a) * r, y + 0.11, pz + z + Math.sin(a) * r], s: [1, 0.6, 1] }));
    }
  });
  return bake(list);
}

/* ---- Spielersymbole: Form zusätzlich zur Farbe ---- */

/** Symbolnummer 0..5 zu einer Spielerfarbe (Reihenfolge von COLORS), sonst `fallback`. */
export function symbolIndex(color, fallback = 0) {
  const i = COLORS.findIndex((c) => c.toLowerCase() === String(color).toLowerCase());
  return (i < 0 ? fallback : i) % 6;
}

/** Hell oder dunkel, je nachdem was auf `color` lesbar ist. */
export function inkOn(color) {
  const c = new THREE.Color(color);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return 1.05 / (lum + 0.05) >= 3.2 ? '#fffaf0' : '#2a1a0c';
}

/** Füllt das Symbol (Kreis, Quadrat, Dreieck, Raute, Stern, Kreuz) mit der aktuellen fillStyle. Nummer oder Spielerfarbe. */
export function drawPlayerSymbol(g, symbol, x, y, r) {
  const n = typeof symbol === 'number' ? symbol % 6 : symbolIndex(symbol);
  const poly = (points) => {
    points.forEach(([px, py], i) => (i ? g.lineTo(x + px * r, y + py * r) : g.moveTo(x + px * r, y + py * r)));
    g.closePath();
  };
  g.beginPath();
  if (n === 0) g.arc(x, y, r * 0.88, 0, Math.PI * 2);
  else if (n === 1) poly([[-0.78, -0.78], [0.78, -0.78], [0.78, 0.78], [-0.78, 0.78]]);
  else if (n === 2) poly([[0, -0.98], [1.02, 0.78], [-1.02, 0.78]]);
  else if (n === 3) poly([[0, -1.1], [0.86, 0], [0, 1.1], [-0.86, 0]]);
  else if (n === 4) poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? 0.5 : 1.12; return [Math.cos(a) * q, Math.sin(a) * q + 0.06]; }));
  else poly([[-0.34, -1], [0.34, -1], [0.34, -0.34], [1, -0.34], [1, 0.34], [0.34, 0.34], [0.34, 1], [-0.34, 1], [-0.34, 0.34], [-1, 0.34], [-1, -0.34], [-0.34, -0.34]]);
  g.fill();
}

/* ---- Umgebungslicht ---- */

/** Küche am Abend als Spiegelbild: Hängelampe, Fenster mit letztem Tageslicht, warme Wände. Gibt ein WebGLRenderTarget zurück. */
export function createEveningEnvironment(renderer) {
  const room = new THREE.Scene();
  const add = (geometry, color, power, x, y, z, rx = 0, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    room.add(mesh);
  };
  add(new THREE.BoxGeometry(20, 12, 20), '#e9dcc8', 0.95, 0, 3, 0);
  add(new THREE.PlaneGeometry(20, 20), '#8a6a4c', 0.8, 0, -2.9, 0, Math.PI / 2);
  add(new THREE.CircleGeometry(2.6, 32), '#ffe2b0', 13, -2, 8.4, 1, Math.PI / 2);
  add(new THREE.PlaneGeometry(5, 4), '#a9c4e8', 3.2, 9.8, 4, -2, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(1.1, 6), '#fff0d2', 6, -9.8, 3.5, 3, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(7, 1.2), '#ffe8c4', 4.5, 1, 4.6, 9.8);
  add(new THREE.PlaneGeometry(3, 7), '#5a463a', 1, -4, 2, -9.8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  disposeTree(room);
  return target;
}

/** Bilder aller Figuren für die Oberfläche: { traktor: dataURL, … } (PNG, durchsichtig, quadratisch). */
export async function tokenPortraits({ size = 160, color = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene();
    const env = createEveningEnvironment(renderer);
    scene.environment = env.texture;
    const light = new THREE.DirectionalLight('#fff0d8', 2.2);
    light.position.set(-2, 4, 3);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    camera.position.set(0, 1.9, 4.05);
    camera.lookAt(0, 0.68, 0);
    const out = {};
    for (const id of TOKEN_IDS) {
      const token = createToken(id, color ?? '#24503f');
      scene.add(token);
      renderer.render(scene, camera);
      out[id] = renderer.domElement.toDataURL('image/png');
      scene.remove(token);
      disposeTree(token);
    }
    env.dispose();
    return out;
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
