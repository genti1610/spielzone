// Skyline Tycoon: Metallfiguren, wachsende Gebäude, die Altstadt auf dem Stadtplan, Spielersymbole und das Licht dazu.
// Alles prozedural. Jede Figur ist EINE Geometrie mit Farben je Ecke (ein Draw Call) plus Sockelring.
import { THREE, disposeTree } from '../three-kit.js';
import { COLORS } from './data.js';

export const TOKEN_IDS = ['kran', 'heli', 'jet', 'diamant', 'schluessel', 'koffer', 'globus', 'turm', 'kaktus', 'gitarre', 'sofa', 'rakete'];

const SILVER = '#dcdcdc';
const STEEL = '#9aa0a8';
const DARK = '#4a4e57';
const BRASS = '#e2ae55';
const COPPER = '#d08a62';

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

/** Schlauch entlang einer Kurve; radius(t) frei, `ribs` faltet den Querschnitt (Rillen). */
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

/** Flache Facetten statt weicher Kanten. */
function facet(g) {
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

/* ---- Die Figuren: Stand auf y = 0, Radius höchstens ca. 0,5, Schauseite +z ---- */

const lay = [Math.PI / 2, 0, 0];
const BUILD = {
  kran() {
    const list = [
      part(box(0.46, 0.1, 0.46, 0.02), DARK, { p: [0.14, 0.05, 0] }),
      part(box(0.2, 0.1, 0.2, 0.01), STEEL, { p: [0.14, 0.14, 0] }),
      part(box(0.98, 0.05, 0.07, 0.01), BRASS, { p: [-0.12, 1.1, 0] }),
      part(box(0.7, 0.03, 0.03, 0.008), BRASS, { p: [-0.24, 1.2, 0], r: [0, 0, 0.12] }),
      part(box(0.19, 0.2, 0.17, 0.02), DARK, { p: [0.42, 1.04, 0] }),
      part(box(0.17, 0.15, 0.17, 0.03), STEEL, { p: [0.0, 1.0, 0.07] }),
      part(facet(new THREE.ConeGeometry(0.1, 0.32, 4)), BRASS, { p: [0.14, 1.28, 0], r: [0, Math.PI / 4, 0] }),
      part(rod(0.009, 0.009, 0.42, 6), SILVER, { p: [-0.46, 0.88, 0] }),
      part(box(0.2, 0.13, 0.13, 0.015), COPPER, { p: [-0.46, 0.62, 0] }),
    ];
    for (const x of [-1, 1]) for (const z of [-1, 1]) list.push(part(box(0.032, 0.95, 0.032, 0.006, 1), BRASS, { p: [0.14 + x * 0.062, 0.62, z * 0.062] }));
    for (let i = 0; i < 7; i += 1) for (const z of [-1, 1]) list.push(part(box(0.17, 0.02, 0.02, 0.004, 1), BRASS, { p: [0.14, 0.24 + i * 0.12, z * 0.062], r: [0, 0, i % 2 ? 0.75 : -0.75] }));
    return { parts: list, yaw: 0.35, scale: 0.95 };
  },
  heli() {
    const list = [
      part(ball(0.27, 32, 22), STEEL, { p: [-0.12, 0.46, 0], s: [1.35, 0.92, 0.9] }),
      part(ball(0.2, 28, 18), DARK, { p: [-0.3, 0.5, 0], s: [1.12, 0.95, 1.02] }),
      part(sweep(curve([0.08, 0.5, 0], [0.32, 0.56, 0], [0.56, 0.6, 0]), (t) => 0.11 - 0.065 * t, { steps: 14 }), STEEL),
      part(box(0.13, 0.28, 0.028, 0.012), STEEL, { p: [0.57, 0.7, 0], r: [0, 0, -0.3] }),
      part(box(0.1, 0.03, 0.3, 0.012), STEEL, { p: [0.45, 0.6, 0] }),
      part(rod(0.13, 0.13, 0.012, 24), SILVER, { p: [0.58, 0.72, 0.035], r: lay }),
      part(box(0.26, 0.11, 0.17, 0.03), STEEL, { p: [-0.06, 0.73, 0] }),
      part(rod(0.026, 0.026, 0.14, 12), BRASS, { p: [-0.08, 0.83, 0] }),
      part(rod(0.06, 0.06, 0.035, 18), BRASS, { p: [-0.08, 0.9, 0] }),
      part(box(1.14, 0.014, 0.075, 0.006, 1), SILVER, { p: [-0.08, 0.91, 0], r: [0, 0.5, 0] }),
      part(box(1.14, 0.014, 0.075, 0.006, 1), SILVER, { p: [-0.08, 0.91, 0], r: [0, 0.5 + Math.PI / 2, 0] }),
    ];
    for (const z of [-1, 1]) {
      list.push(part(sweep(curve([-0.46, 0.1, z * 0.21], [-0.4, 0.05, z * 0.21], [0.0, 0.05, z * 0.21], [0.24, 0.05, z * 0.21]), () => 0.022, { around: 10 }), BRASS));
      for (const x of [-0.27, 0.06]) list.push(part(rod(0.015, 0.015, 0.26, 8), BRASS, { p: [x, 0.17, z * 0.17], r: [z * -0.35, 0, 0] }));
    }
    return { parts: list, yaw: 0.6, scale: 1.02 };
  },
  jet() {
    const wing = new THREE.Shape([[0.12, 0], [-0.16, 0], [-0.42, 0.56], [-0.29, 0.56]].map((p) => new THREE.Vector2(...p)));
    const tail = new THREE.Shape([[0.1, 0], [-0.1, 0], [-0.22, 0.23], [-0.13, 0.23]].map((p) => new THREE.Vector2(...p)));
    const plate = (shape) => new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    const pitch = new THREE.Matrix4().makeRotationZ(0.42).setPosition(0, 0.72, 0);
    const list = [
      part(lathe([[0.001, -0.62], [0.05, -0.56], [0.1, -0.3], [0.115, 0], [0.11, 0.3], [0.075, 0.5], [0.03, 0.62], [0.001, 0.65]], 28), SILVER, { r: [0, 0, -Math.PI / 2] }),
      part(ball(0.07, 18, 12), DARK, { p: [0.42, 0.05, 0], s: [1.5, 0.75, 0.9] }),
      part(plate(tail), SILVER, { p: [-0.42, 0.06, -0.01] }),
    ];
    for (const z of [-1, 1]) {
      list.push(part(plate(wing), STEEL, { p: [0.04, -0.03, 0], r: [z * Math.PI / 2, 0, 0] }));
      list.push(part(plate(tail), STEEL, { p: [-0.5, 0.27, 0], r: [z * Math.PI / 2, 0, 0], s: 0.8 }));
      list.push(part(rod(0.052, 0.045, 0.24, 18), BRASS, { p: [-0.3, 0.06, z * 0.155], r: [0, 0, Math.PI / 2] }));
    }
    for (const item of list) item.matrix.premultiply(pitch);
    list.push(part(lathe([[0.001, 0], [0.2, 0], [0.2, 0.03], [0.05, 0.07], [0.028, 0.2], [0.024, 0.68], [0.001, 0.7]], 28), DARK));
    return { parts: list, yaw: 0.55, scale: 1.02 };
  },
  diamant() {
    const list = [
      part(facet(new THREE.CylinderGeometry(0.25, 0.45, 0.17, 10, 1)), SILVER, { p: [0, 0.93, 0] }),
      part(facet(new THREE.CylinderGeometry(0.45, 0.012, 0.52, 10, 2)), SILVER, { p: [0, 0.585, 0], r: [0, 0.314, 0] }),
      part(lathe([[0.001, 0], [0.24, 0], [0.25, 0.04], [0.12, 0.07], [0.07, 0.16], [0.001, 0.17]]), BRASS),
    ];
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
      list.push(part(sweep(curve(at(0.06, 0.1), at(0.2, 0.4), at(0.4, 0.74), at(0.455, 0.88)), () => 0.022, { around: 10, steps: 16 }), BRASS));
    }
    return { parts: list, yaw: 0.1, scale: 1 };
  },
  schluessel() {
    const list = [
      part(new THREE.TorusGeometry(0.2, 0.055, 14, 40), BRASS, { p: [0, 1.12, 0] }),
      part(new THREE.TorusGeometry(0.075, 0.03, 10, 28), BRASS, { p: [0, 0.98, 0] }),
      part(rod(0.05, 0.05, 0.82, 20), BRASS, { p: [0, 0.52, 0] }),
      part(rod(0.08, 0.08, 0.05, 24), COPPER, { p: [0, 0.86, 0] }),
      part(rod(0.072, 0.072, 0.03, 24), COPPER, { p: [0, 0.79, 0] }),
      part(box(0.26, 0.085, 0.06, 0.012), BRASS, { p: [0.15, 0.36, 0] }),
      part(box(0.2, 0.085, 0.06, 0.012), BRASS, { p: [0.12, 0.23, 0] }),
      part(box(0.05, 0.2, 0.06, 0.012), BRASS, { p: [0.255, 0.31, 0] }),
      part(lathe([[0.001, 0], [0.24, 0], [0.24, 0.05], [0.1, 0.09], [0.075, 0.14], [0.001, 0.14]]), DARK),
    ];
    return { parts: list, yaw: 0.3, scale: 0.98 };
  },
  koffer() {
    const list = [
      part(box(0.98, 0.64, 0.24, 0.045, 3), DARK, { p: [0, 0.36, 0] }),
      part(box(0.99, 0.03, 0.25, 0.01, 1), SILVER, { p: [0, 0.44, 0] }),
      part(sweep(curve([-0.17, 0.66, 0], [-0.16, 0.8, 0], [-0.08, 0.85, 0], [0.08, 0.85, 0], [0.16, 0.8, 0], [0.17, 0.66, 0]), () => 0.034, { around: 12 }), STEEL),
    ];
    for (const x of [-1, 1]) {
      list.push(part(box(0.11, 0.12, 0.03, 0.01), BRASS, { p: [x * 0.27, 0.44, 0.125] }));
      for (const y of [0.09, 0.63]) list.push(part(box(0.13, 0.13, 0.262, 0.03), SILVER, { p: [x * 0.435, y, 0] }));
    }
    return { parts: list, yaw: 0.42, scale: 1 };
  },
  globus() {
    const tilt = 0.41;
    const list = [
      part(ball(0.34, 40, 28), STEEL, { p: [0, 0.68, 0] }),
      part(new THREE.TorusGeometry(0.41, 0.026, 10, 48, Math.PI * 1.15), BRASS, { p: [0, 0.68, 0], r: [0, 0, -Math.PI * 0.62 - tilt] }),
      part(rod(0.016, 0.016, 0.86, 10), BRASS, { p: [0, 0.68, 0], r: [0, 0, -tilt] }),
      part(lathe([[0.001, 0], [0.3, 0], [0.3, 0.04], [0.12, 0.09], [0.055, 0.17], [0.05, 0.28], [0.001, 0.29]]), BRASS),
    ];
    // Breiten- und Längenkreise
    for (const [y, r] of [[0, 0.342], [0.17, 0.297], [-0.17, 0.297]]) list.push(part(new THREE.TorusGeometry(r, 0.009, 6, 48), SILVER, { p: [y * Math.sin(tilt), 0.68 + y * Math.cos(tilt), 0], r: [Math.PI / 2, tilt, 0] }));
    for (let i = 0; i < 4; i += 1) list.push(part(new THREE.TorusGeometry(0.342, 0.008, 6, 48), SILVER, { p: [0, 0.68, 0], r: [0, (i * Math.PI) / 4, -tilt, 'XYZ'] }));
    return { parts: list, yaw: 0.2, scale: 1.02 };
  },
  turm() {
    const list = [
      part(box(0.62, 0.12, 0.62, 0.015), DARK, { p: [0, 0.06, 0] }),
      part(box(0.46, 0.46, 0.46, 0.012), COPPER, { p: [0, 0.35, 0] }),
      part(box(0.35, 0.36, 0.35, 0.012), COPPER, { p: [0, 0.74, 0] }),
      part(box(0.24, 0.24, 0.24, 0.012), COPPER, { p: [0, 1.02, 0] }),
      part(facet(new THREE.ConeGeometry(0.15, 0.22, 4)), SILVER, { p: [0, 1.25, 0], r: [0, Math.PI / 4, 0] }),
      part(rod(0.008, 0.02, 0.24, 8), SILVER, { p: [0, 1.45, 0] }),
    ];
    for (const [w, y, h] of [[0.46, 0.35, 0.5], [0.35, 0.74, 0.4], [0.24, 1.02, 0.28]]) {
      for (const k of [-1, 0, 1]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const along = k * w * 0.3;
        list.push(part(box(dx ? 0.02 : w * 0.11, h, dz ? 0.02 : w * 0.11, 0.004, 1), SILVER, { p: [dx * (w / 2) + (dz ? along : 0), y, dz * (w / 2) + (dx ? along : 0)] }));
      }
    }
    return { parts: list, yaw: 0.5, scale: 0.95 };
  },
  kaktus() {
    const arm = (side, low, high) => part(sweep(curve([side * 0.1, low, 0], [side * 0.27, low + 0.02, 0], [side * 0.35, low + 0.12, 0], [side * 0.35, high, 0]), rounded(0.095, 0.16), { ribs: 7, depth: 0.2, around: 42 }), STEEL);
    const list = [
      part(sweep(curve([0, 0.26, 0], [0, 0.7, 0], [0, 1.24, 0]), rounded(0.185, 0.14), { ribs: 10, depth: 0.2, around: 60 }), STEEL),
      arm(1, 0.6, 1.0),
      arm(-1, 0.48, 0.8),
      part(lathe([[0.001, 0], [0.22, 0], [0.29, 0.26], [0.33, 0.26], [0.33, 0.35], [0.27, 0.35], [0.26, 0.3], [0.001, 0.3]]), COPPER),
    ];
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2; list.push(part(ball(0.045, 12, 8), BRASS, { p: [Math.cos(a) * 0.06, 1.26, Math.sin(a) * 0.06], s: [1, 0.7, 1] })); }
    return { parts: list, yaw: 0.35, scale: 0.98 };
  },
  gitarre() {
    const body = new THREE.Shape();
    body.moveTo(0, -0.32);
    body.bezierCurveTo(0.3, -0.33, 0.36, -0.06, 0.2, 0.06);
    body.bezierCurveTo(0.15, 0.12, 0.26, 0.2, 0.2, 0.3);
    body.bezierCurveTo(0.14, 0.38, 0.05, 0.36, 0, 0.35);
    body.bezierCurveTo(-0.05, 0.36, -0.14, 0.38, -0.2, 0.3);
    body.bezierCurveTo(-0.26, 0.2, -0.15, 0.12, -0.2, 0.06);
    body.bezierCurveTo(-0.36, -0.06, -0.3, -0.33, 0, -0.32);
    const list = [
      part(new THREE.ExtrudeGeometry(body, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 14 }), COPPER, { p: [0, 0.46, -0.06] }),
      part(rod(0.075, 0.075, 0.012, 28), DARK, { p: [0, 0.6, 0.084], r: lay }),
      part(new THREE.TorusGeometry(0.085, 0.012, 8, 32), BRASS, { p: [0, 0.6, 0.086] }),
      part(box(0.075, 0.62, 0.05, 0.012), DARK, { p: [0, 1.02, 0.07] }),
      part(box(0.13, 0.17, 0.05, 0.02), STEEL, { p: [0, 1.39, 0.06] }),
      part(box(0.18, 0.035, 0.04, 0.01), DARK, { p: [0, 0.31, 0.09] }),
      part(lathe([[0.001, 0], [0.3, 0], [0.3, 0.05], [0.13, 0.09], [0.1, 0.16], [0.001, 0.16]]), DARK),
    ];
    for (const x of [-0.022, 0, 0.022]) list.push(part(rod(0.004, 0.004, 1.06, 5), SILVER, { p: [x, 0.84, 0.112] }));
    for (const x of [-1, 1]) for (const y of [1.34, 1.43]) list.push(part(ball(0.022, 10, 8), BRASS, { p: [x * 0.085, y, 0.06] }));
    return { parts: list, yaw: 0.3, scale: 0.94 };
  },
  sofa() {
    const list = [
      part(box(0.98, 0.2, 0.46, 0.05, 3), COPPER, { p: [0, 0.22, 0.02] }),
      part(box(0.94, 0.46, 0.17, 0.07, 4), COPPER, { p: [0, 0.5, -0.18], r: [-0.13, 0, 0] }),
      part(box(0.2, 0.17, 0.05, 0.02), BRASS, { p: [0.24, 0.5, -0.02], r: [-0.3, 0, 0.5] }),
    ];
    for (const x of [-1, 1]) {
      list.push(part(box(0.38, 0.12, 0.4, 0.045, 4), SILVER, { p: [x * 0.2, 0.37, 0.05] }));
      list.push(part(rod(0.09, 0.09, 0.46, 24), COPPER, { p: [x * 0.47, 0.47, 0.02], r: lay }));
      list.push(part(box(0.14, 0.3, 0.44, 0.03), COPPER, { p: [x * 0.47, 0.31, 0.02] }));
      for (const z of [-0.15, 0.18]) list.push(part(rod(0.03, 0.018, 0.13, 10), BRASS, { p: [x * 0.42, 0.065, z] }));
    }
    return { parts: list, yaw: 0.4, scale: 1.02 };
  },
  rakete() {
    const list = [
      part(lathe([[0.001, 0.3], [0.15, 0.3], [0.17, 0.36], [0.17, 0.98], [0.15, 1.1], [0.1, 1.24], [0.045, 1.35], [0.001, 1.4]]), SILVER),
      part(lathe([[0.001, 0.31], [0.07, 0.3], [0.12, 0.18], [0.1, 0.18], [0.001, 0.26]]), DARK),
      part(rod(0.174, 0.174, 0.05, 32), COPPER, { p: [0, 0.98, 0] }),
      part(rod(0.174, 0.174, 0.03, 32), BRASS, { p: [0, 0.56, 0] }),
      part(lathe([[0.001, 0], [0.42, 0], [0.42, 0.04], [0.36, 0.08], [0.001, 0.08]]), DARK),
    ];
    for (const y of [0.72, 0.86]) list.push(part(ball(0.042, 14, 10), DARK, { p: [0, y, 0.155], s: [1, 1, 0.6] }));
    for (let i = 0; i < 3; i += 1) { // drei Zusatztriebwerke auf der Startplatte
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const [x, z] = [Math.cos(a) * 0.245, Math.sin(a) * 0.245];
      list.push(part(lathe([[0.001, 0.22], [0.075, 0.22], [0.075, 0.6], [0.04, 0.74], [0.001, 0.78]], 24), COPPER, { p: [x, 0, z] }));
      list.push(part(rod(0.035, 0.07, 0.13, 20), STEEL, { p: [x, 0.16, z] }));
      list.push(part(box(0.03, 0.5, 0.03, 0.006, 1), STEEL, { p: [Math.cos(a + 1.05) * 0.33, 0.3, Math.sin(a + 1.05) * 0.33] }));
    }
    return { parts: list, yaw: 0.2, scale: 0.98 };
  },
};

/** Geometrie einer Figur samt Metallteller, Stand auf y = 0, Sockelradius 0,56. */
function tokenGeometry(id) {
  const { parts, yaw = 0, scale = 1 } = (BUILD[id] ?? BUILD.turm)();
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
    UNIT.clone().multiplyScalar(scale),
  );
  for (const item of parts) item.matrix.premultiply(place);
  parts.push(part(lathe([[0.001, 0.12], [0.36, 0.12], [0.38, 0.1]], 48), DARK));
  return bake(parts);
}

// Breiter Emaille-Ring in Spielerfarbe: daran erkennt man die Figur auch auf dem ganzen Brett.
function ringGeometry() {
  return lathe([[0.37, 0.1], [0.38, 0.14], [0.42, 0.155], [0.55, 0.13], [0.6, 0.08], [0.61, 0.02], [0.6, 0]], 56);
}

export function metalMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.24, side: THREE.DoubleSide });
}

/** Figur als Gruppe: userData.ring ist der Ring in Spielerfarbe. `metal` darf geteilt werden. */
export function createToken(id, color, metal = metalMaterial()) {
  const group = new THREE.Group();
  const figure = new THREE.Mesh(tokenGeometry(id), metal);
  const ring = new THREE.Mesh(ringGeometry(), new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide }));
  figure.castShadow = true;
  figure.receiveShadow = true;
  ring.castShadow = true;
  group.add(figure, ring);
  group.userData = { figure, ring, id };
  return group;
}

/* ---- Gebäude: heller Putz, Sprossenfenster, Dächer in der Farbe des Besitzers ---- */

const CELL = 0.078; // Rastermaß eines Fensters
const GRID = 8; // Fenster je Texturkachel
const WALLS = ['#f3e6cd', '#ecd9b8', '#f6eddc', '#e2cda6'];
const STONE = '#b7a589';

function facade(kind) {
  return (g, w, h) => {
    let seed = 77;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const c = w / GRID;
    g.fillStyle = kind === 'glow' ? '#000' : '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < GRID; y += 1) for (let x = 0; x < GRID; x += 1) {
      const lit = rnd() < 0.3;
      const [px, py, pw, ph] = [x * c + c * 0.25, y * c + c * 0.17, c * 0.5, c * 0.62];
      if (kind === 'glow') { if (lit) { g.fillStyle = '#7a5220'; g.fillRect(px, py, pw, ph); } continue; }
      g.fillStyle = '#d9cbb0'; g.fillRect(px - c * 0.07, py - c * 0.06, pw + c * 0.14, ph + c * 0.12); // Laibung
      g.fillStyle = '#a89878'; g.fillRect(px - c * 0.1, py + ph + c * 0.04, pw + c * 0.2, c * 0.05); // Fensterbank
      g.fillStyle = lit ? '#e9bd72' : '#5d7680'; g.fillRect(px, py, pw, ph);
      if (!lit) { g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw, py); g.lineTo(px, py + ph); g.fill(); }
      g.fillStyle = '#fbf4e4'; g.fillRect(px + pw / 2 - c * 0.025, py, c * 0.05, ph); g.fillRect(px, py + ph * 0.36, pw, c * 0.05);
    }
  };
}

export function buildingMaterial(canvasTexture) {
  const make = (kind) => {
    const t = canvasTexture(512, 512, facade(kind));
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  return new THREE.MeshStandardMaterial({ vertexColors: true, map: make('wall'), emissiveMap: make('glow'), emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.72, metalness: 0 });
}

/** Sammelt Flächen mit Fensterraster zu einer Geometrie. a dreht das Teil um die eigene Hochachse. */
function mason() {
  const [position, color, uv, index] = [[], [], [], []];
  const c = new THREE.Color();
  const PLAIN = [0.04 / GRID, 0.5 / GRID]; // Putz neben dem Fenster
  let place = (p) => p;
  const face = (points, tone, coords = null) => {
    const base = position.length / 3;
    c.set(tone);
    points.forEach((p, i) => { position.push(...place(p)); color.push(c.r, c.g, c.b); uv.push(...(coords ? coords[i] : PLAIN)); });
    for (let i = 2; i < points.length; i += 1) index.push(base, base + i - 1, base + i);
  };
  let shift = 0;
  const m = {
    at(x, z, a = 0) { const [s, k] = [Math.sin(a), Math.cos(a)]; place = ([px, py, pz]) => [x + px * k + pz * s, py, z - px * s + pz * k]; return m; },
    /** Quader mit Fenstern (oder glatt), oben offen für ein Dach, wenn top fehlt. */
    block(x, z, w, d, y, h, tone, { plain = false, top = null } = {}) {
      const [x0, x1, z0, z1, y1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
      shift += 3;
      const u0 = (shift % GRID) / GRID;
      const grid = (len) => {
        if (plain) return null;
        const [u, v] = [Math.max(1, Math.round(len / CELL)) / GRID, Math.max(1, Math.round(h / CELL)) / GRID];
        return [[u0, u0], [u0 + u, u0], [u0 + u, u0 + v], [u0, u0 + v]];
      };
      face([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], tone, grid(w));
      face([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], tone, grid(w));
      face([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], tone, grid(d));
      face([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], tone, grid(d));
      if (top) face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], top);
      return m;
    },
    /** Giebelwände unter einem Satteldach, First längs z. */
    ends(x, z, w, d, y, h, tone) {
      for (const s of [1, -1]) face([[x - (s * w) / 2, y, z + (s * d) / 2], [x + (s * w) / 2, y, z + (s * d) / 2], [x, y + h, z + (s * d) / 2]], tone);
      return m;
    },
    /** Satteldach mit Überstand, First längs z. */
    gable(x, z, w, d, y, h, tone, over = 0.022) {
      const [hw, hd, drop, t] = [w / 2 + over, d / 2 + over, (over * 2 * h) / w, 0.018];
      for (const s of [1, -1]) {
        const e = [x + s * hw, y - drop];
        const quad = [[e[0], e[1] + t, z + s * hd], [e[0], e[1] + t, z - s * hd], [x, y + h + t, z - s * hd], [x, y + h + t, z + s * hd]];
        face(quad, tone);
        face([[x + s * hw, y - drop, z + s * hd], [x + s * hw, y - drop, z - s * hd], quad[1], quad[0]], tone);
        for (const q of [1, -1]) { const strip = [[e[0], e[1], z + q * hd], [e[0], e[1] + t, z + q * hd], [x, y + h + t, z + q * hd], [x, y + h, z + q * hd]]; face(s * q > 0 ? strip : strip.reverse(), tone); }
      }
      return m;
    },
    /** Walm- oder Mansarddach: Stumpf mit Verkleinerung k nach oben, mit kleiner Traufe. */
    hip(x, z, w, d, y, h, k, tone, over = 0.02) {
      const ring = (q, yy, o) => [[x - (w / 2) * q - o, yy, z + (d / 2) * q + o], [x + (w / 2) * q + o, yy, z + (d / 2) * q + o], [x + (w / 2) * q + o, yy, z - (d / 2) * q - o], [x - (w / 2) * q - o, yy, z - (d / 2) * q - o]];
      const levels = [ring(1, y, over), ring(1, y + 0.018, over), ring(k, y + h, 0)];
      for (let n = 0; n < 2; n += 1) for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; face([levels[n][i], levels[n][j], levels[n + 1][j], levels[n + 1][i]], tone); }
      face(levels[2], tone);
      return m;
    },
    /** Rundkörper aus einem Profil [[r, y], …]. */
    drum(x, z, profile, tone, seg = 14) {
      for (let n = 0; n < profile.length - 1; n += 1) for (let i = 0; i < seg; i += 1) {
        const [a, b] = [(i / seg) * Math.PI * 2, ((i + 1) / seg) * Math.PI * 2];
        const p = ([r, y], t) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r];
        face([p(profile[n], a), p(profile[n], b), p(profile[n + 1], b), p(profile[n + 1], a)], tone);
      }
      return m;
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    },
  };
  return m;
}

/** Höhe je Ausbaustufe, für das Wachsen beim Bauen. */
export const HEIGHTS = [0, 0.32, 0.42, 0.62, 0.9, 1.62];

/**
 * Fünf Ausbaustufen, Grundfläche höchstens 0,8 × 0,44: Stadthaus, Doppelhaus, Kontorhaus, Eckhaus mit Rundturm,
 * Wolkenkratzer. Je Stufe { walls, roof }; das Dach ist weiß und nimmt die Besitzerfarbe an.
 */
export function levelGeometries() {
  const [A, B, C, D] = WALLS;
  const R = '#ffffff';
  const level = (build) => { const [walls, roof] = [mason(), mason()]; build(walls, roof); return { walls: walls.done(), roof: roof.done() }; };
  const house = (w, r, x, z, wide, deep, h, up, tone) => { w.block(x, z, wide, deep, 0, h, tone).ends(x, z, wide, deep, h, up, tone); r.gable(x, z, wide, deep, h, up, R); };
  return [
    level((w, r) => { house(w, r, 0, 0, 0.32, 0.34, 0.16, 0.13, A); w.block(0.1, 0.02, 0.045, 0.045, 0.2, 0.12, STONE, { plain: true, top: STONE }); }),
    level((w, r) => { house(w, r, -0.18, 0, 0.32, 0.36, 0.24, 0.14, C); house(w, r, 0.17, 0.02, 0.3, 0.32, 0.16, 0.12, B); }),
    level((w, r) => {
      w.block(0, 0, 0.72, 0.38, 0, 0.03, STONE, { plain: true, top: STONE }).block(0, 0, 0.66, 0.34, 0.03, 0.39, B);
      r.hip(0, 0, 0.66, 0.34, 0.42, 0.12, 0.72, R);
      for (const x of [-0.19, 0.19]) { w.block(x, 0.14, 0.13, 0.08, 0.42, 0.07, C, { plain: true }).ends(x, 0.14, 0.13, 0.08, 0.49, 0.05, C); r.gable(x, 0.13, 0.13, 0.1, 0.49, 0.05, R, 0.012); }
    }),
    level((w, r) => {
      w.block(0, 0, 0.8, 0.42, 0, 0.04, STONE, { plain: true, top: STONE }).block(-0.06, 0, 0.6, 0.36, 0.04, 0.47, A).block(-0.06, 0, 0.62, 0.38, 0.35, 0.02, STONE, { plain: true, top: STONE });
      w.drum(0.25, 0.08, [[0.125, 0.04], [0.125, 0.62], [0.14, 0.63]], C).drum(0.25, 0.08, [[0.129, 0.19], [0.129, 0.25]], '#5d7680').drum(0.25, 0.08, [[0.129, 0.33], [0.129, 0.39]], '#5d7680').drum(0.25, 0.08, [[0.129, 0.48], [0.129, 0.54]], '#e9bd72');
      r.hip(-0.06, 0, 0.6, 0.36, 0.51, 0.15, 0.66, R).drum(0.25, 0.08, [[0.155, 0.62], [0.1, 0.72], [0.04, 0.83], [0.001, 0.92]], R);
    }),
    level((w, r) => {
      w.block(0, 0, 0.82, 0.44, 0, 0.05, STONE, { plain: true, top: STONE }).block(0, 0, 0.66, 0.4, 0.05, 0.39, D);
      r.hip(0, 0, 0.66, 0.4, 0.44, 0.05, 0.8, R);
      w.block(0, 0, 0.46, 0.34, 0.46, 0.42, B);
      r.hip(0, 0, 0.46, 0.34, 0.88, 0.05, 0.76, R);
      w.block(0, 0, 0.3, 0.25, 0.9, 0.35, A).drum(0, 0, [[0.09, 1.29], [0.09, 1.4]], '#e9bd72', 8);
      r.hip(0, 0, 0.3, 0.25, 1.25, 0.05, 0.75, R).drum(0, 0, [[0.115, 1.39], [0.11, 1.42], [0.06, 1.49], [0.012, 1.54], [0.012, 1.74]], R, 12);
    }),
  ];
}

/** Die Altstadt auf dem Stadtplan: Häuserzeilen auf den gedruckten Blöcken, Rathaus, Leuchtturm und Bäume. plan in Brettmaß. */
export function cityGeometry(plan, centre) {
  let seed = 4242;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const m = mason();
  const ROOFS = ['#6f8590', '#8b6a4c', '#a98253', '#5d6b70'];
  for (const b of plan) {
    const deep = (b.r1 - b.r0) * 0.6;
    if (b.park) {
      for (let i = 0; i < 2; i += 1) {
        const [x, z, r] = [b.x + (rnd() - 0.5) * 0.26, b.z + (rnd() - 0.5) * 0.2, 0.07 + rnd() * 0.03];
        m.at(0, 0).drum(x, z, [[0.014, 0], [0.014, 0.08]], '#7a5a3a', 6).drum(x, z, [[0.001, 0.06], [r, 0.12], [r * 0.9, 0.2], [r * 0.45, 0.26], [0.001, 0.27]], rnd() < 0.5 ? '#7f9360' : '#93a56c', 9);
      }
      continue;
    }
    // Vor dem Würfelplatz und am Blattrand bleibt der Plan frei, damit nichts verdeckt.
    if ((b.z > centre.z - 0.7 && Math.abs(b.x) < 2.1) || b.z > centre.z + 0.5 || rnd() < 0.07) continue;
    const wide = Math.min(0.62, (b.a1 - b.a0) * ((b.r0 + b.r1) / 2)) * 0.8;
    const parts = wide > 0.42 ? 2 : 1;
    const tall = 0.1 + rnd() * 0.09 + Math.max(0, 1 - Math.hypot(b.x, b.z + 0.7) / 1.8) * 0.16;
    m.at(b.x, b.z, -b.a);
    for (let i = 0; i < parts; i += 1) {
      const w = wide / parts - 0.02;
      const x = parts === 1 ? 0 : (i - 0.5) * (w + 0.02);
      const h = tall * (0.82 + rnd() * 0.36);
      const wall = WALLS[Math.floor(rnd() * 4)];
      const roof = ROOFS[Math.floor(rnd() * 4)];
      if (rnd() < 0.7) m.block(x, 0, w, deep, 0, h, wall).ends(x, 0, w, deep, h, w * 0.42, wall).gable(x, 0, w, deep, h, w * 0.42, roof, 0.014);
      else m.block(x, 0, w, deep, 0, h, wall).hip(x, 0, w, deep, h, 0.08, 0.45, roof, 0.014);
    }
  }
  // Rathaus mit Turm in der Bildmitte, Leuchtturm am Hafenbecken
  m.at(0, -0.35).block(0, 0, 0.74, 0.34, 0, 0.3, '#ecd9b8').hip(0, 0, 0.74, 0.34, 0.3, 0.14, 0.6, '#4f7a80').block(0, 0.12, 0.19, 0.19, 0, 0.66, '#f6eddc').hip(0, 0.12, 0.19, 0.19, 0.66, 0.24, 0.05, '#4f7a80').drum(0, 0.12, [[0.012, 0.88], [0.012, 1], [0.001, 1.02]], '#dba13a', 6);
  m.at(-3.32, 3.32).drum(0, 0, [[0.26, 0], [0.24, 0.05], [0.001, 0.05]], STONE, 16);
  [['#f6eddc', 0.13, 0.05], ['#35606b', 0.118, 0.2], ['#f6eddc', 0.106, 0.35], ['#35606b', 0.094, 0.5]].forEach(([tone, r, y]) => m.drum(0, 0, [[r, y], [r - 0.012, y + 0.15]], tone, 16));
  m.drum(0, 0, [[0.12, 0.65], [0.12, 0.67], [0.001, 0.67]], STONE, 16).drum(0, 0, [[0.055, 0.67], [0.055, 0.76]], '#f0c56a', 12).drum(0, 0, [[0.085, 0.76], [0.04, 0.82], [0.001, 0.86]], '#35606b', 12);
  return m.done();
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

/** Warme Stube als Spiegelbild: helle Decke, breites Tageslicht von links, Pendelleuchte, Holzboden. Gibt ein WebGLRenderTarget zurück. */
export function createRoomEnvironment(renderer) {
  const room = new THREE.Scene();
  const add = (geometry, color, power, x, y, z, rx = 0, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    room.add(mesh);
  };
  add(new THREE.BoxGeometry(20, 12, 20), '#a89684', 0.8, 0, 3, 0);
  add(new THREE.PlaneGeometry(19, 19), '#f2e9dc', 1.15, 0, 8.8, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(19, 19), '#5b3a22', 0.6, 0, -2.8, 0, Math.PI / 2);
  for (const z of [-4.5, 1.5]) add(new THREE.PlaneGeometry(4.4, 5.4), '#fff4e2', 6.5, -9.8, 4, z, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(3.4, 3.4), '#ffe3b0', 9, 2.5, 8.4, -1, Math.PI / 2);
  add(new THREE.PlaneGeometry(1.2, 7), '#ffd9a0', 4.5, 9.8, 3.5, -3, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(9, 1.4), '#ffe9c8', 3, 0, 4.6, 9.8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  disposeTree(room);
  return target;
}

/** Bilder aller Figuren für die Oberfläche: { kran: dataURL, … } (PNG, durchsichtig, quadratisch). */
export async function tokenPortraits({ size = 160, color = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene();
    const env = createRoomEnvironment(renderer);
    scene.environment = env.texture;
    const light = new THREE.DirectionalLight('#fff0d8', 2);
    light.position.set(-2, 4, 3);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    camera.position.set(0, 1.9, 4.05);
    camera.lookAt(0, 0.72, 0);
    const out = {};
    for (const id of TOKEN_IDS) {
      const token = createToken(id, color ?? '#6b4a30');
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
