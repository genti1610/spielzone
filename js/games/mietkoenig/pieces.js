// Skyline Tycoon: Metallfiguren, wachsende Gebäude, die Stadt in der Mitte, Spielersymbole und das Licht dazu.
// Alles prozedural. Jede Figur ist EINE Geometrie mit Farben je Ecke (ein Draw Call) plus Sockelring.
import { THREE, disposeTree } from '../three-kit.js';
import { COLORS } from './data.js';

export const TOKEN_IDS = ['kran', 'heli', 'jet', 'diamant', 'schluessel', 'koffer', 'globus', 'turm'];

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

/* ---- Die acht Figuren: Stand auf y = 0, Radius höchstens ca. 0,5, Schauseite +z ---- */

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

/* ---- Gebäude: dunkles Glas mit beleuchteten Fenstern ---- */

const CELL = 0.052; // Rastermaß eines Fensters
const GRID = 16; // Fenster je Texturkachel

function facade(kind) {
  return (g, w, h) => {
    let seed = 77;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const c = w / GRID;
    g.fillStyle = kind === 'glow' ? '#000' : '#cfd4de';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < GRID; y += 1) {
      const floor = rnd();
      for (let x = 0; x < GRID; x += 1) {
        const lit = rnd() < 0.22 + floor * 0.38;
        const warm = rnd();
        const strong = x === 0 && y === GRID - 1; // Zelle unten links: Lichtband für Kronen
        if (kind === 'glow') g.fillStyle = strong ? '#ffd79a' : !lit ? '#05070b' : warm > 0.86 ? '#cfdcf2' : warm > 0.4 ? '#f2b765' : '#a8702f';
        else g.fillStyle = '#444c5e';
        if (strong) g.fillRect(0, h - c, c, c);
        else g.fillRect(x * c + c * 0.18, y * c + c * 0.2, c * 0.64, c * 0.6);
      }
    }
  };
}

export function buildingMaterial(canvasTexture) {
  const make = (kind) => {
    const t = canvasTexture(256, 256, facade(kind));
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  return new THREE.MeshStandardMaterial({ vertexColors: true, map: make('wall'), emissiveMap: make('glow'), emissive: '#ffffff', emissiveIntensity: 1.15, roughness: 0.42, metalness: 0.1 });
}

/**
 * Baut Quader zu einer Geometrie mit Fensterraster zusammen. Block: [x, z, w, d, y, h, Farbe, Art]
 * Art: undefined = Fensterfassade, 'glatt' = ohne Fenster, 'licht' = leuchtendes Band. top: Spitze als Pyramide mit Höhe top.
 */
export function towerGeometry(blocks, shift = 0) {
  const [position, normal, color, uv, index] = [[], [], [], [], []];
  const c = new THREE.Color();
  const PLAIN = [3 / GRID, 0.5]; // Wandstreifen zwischen zwei Fenstern
  const LIGHT = [0.5 / GRID, 0.5 / GRID];
  const quad = (points, n, tone, coords) => {
    const base = position.length / 3;
    c.set(tone);
    points.forEach((p, i) => { position.push(...p); normal.push(...n); color.push(c.r, c.g, c.b); uv.push(...coords[i]); });
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  blocks.forEach(([x, z, w, d, y, h, tone = '#8f97a8', kind, tip = 0], k) => {
    const [x0, x1, z0, z1, y1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
    const off = Math.floor((k * 5 + shift * 3) % GRID) / GRID;
    const flat = kind === 'licht' ? LIGHT : PLAIN;
    const face = (len) => {
      if (kind) return [flat, flat, flat, flat];
      const u = Math.max(1, Math.round(len / CELL)) / GRID;
      const v = Math.max(1, Math.round(h / CELL)) / GRID;
      const v0 = 2 / GRID + off;
      return [[off, v0], [off + u, v0], [off + u, v0 + v], [off, v0 + v]];
    };
    quad([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], tone, face(w));
    quad([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], tone, face(w));
    quad([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], tone, face(d));
    quad([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], tone, face(d));
    const roof = kind === 'licht' ? tone : '#e8ebf0';
    if (!tip) {
      quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], roof, Array(4).fill(flat));
      // Dachfläche dunkel abgesetzt, nur die Kante trägt die Besitzerfarbe
      const e = Math.min(w, d) * 0.15;
      if (kind !== 'licht') quad([[x0 + e, y1 + 0.003, z1 - e], [x1 - e, y1 + 0.003, z1 - e], [x1 - e, y1 + 0.003, z0 + e], [x0 + e, y1 + 0.003, z0 + e]], [0, 1, 0], '#6d7686', Array(4).fill(flat));
    }
    else {
      const t = [x, y1 + tip, z];
      for (const [a, b, n] of [[[x0, y1, z1], [x1, y1, z1], [0, 0.5, 0.85]], [[x1, y1, z1], [x1, y1, z0], [0.85, 0.5, 0]], [[x1, y1, z0], [x0, y1, z0], [0, 0.5, -0.85]], [[x0, y1, z0], [x0, y1, z1], [-0.85, 0.5, 0]]]) quad([a, b, t, t], n, roof, Array(4).fill(flat));
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Höhe je Ausbaustufe, für das Wachsen beim Bauen. */
export const HEIGHTS = [0, 0.2, 0.38, 0.6, 0.86, 1.42];

/** Fünf Ausbaustufen, Grundfläche höchstens 0,78 × 0,42. Die Dächer nehmen die Besitzerfarbe an. */
export function levelGeometries() {
  const W = '#aab2c2';
  return [
    towerGeometry([[0, 0, 0.78, 0.4, 0, 0.03, '#59616f', 'glatt'], [-0.13, 0, 0.42, 0.3, 0.03, 0.17, W], [0.2, 0.03, 0.2, 0.24, 0.03, 0.1, W]], 1),
    towerGeometry([[0, 0, 0.78, 0.4, 0, 0.03, '#59616f', 'glatt'], [-0.17, 0, 0.34, 0.32, 0.03, 0.35, W], [0.17, 0.02, 0.28, 0.28, 0.03, 0.2, W]], 2),
    towerGeometry([[0, 0, 0.78, 0.4, 0, 0.03, '#59616f', 'glatt'], [-0.18, 0, 0.32, 0.34, 0.03, 0.57, W], [0.16, 0, 0.3, 0.3, 0.03, 0.38, W], [0.16, 0, 0.16, 0.16, 0.41, 0.06, W, 'glatt']], 3),
    towerGeometry([[0, 0, 0.8, 0.42, 0, 0.05, '#59616f', 'glatt'], [-0.17, 0, 0.34, 0.36, 0.05, 0.6, W], [-0.17, 0, 0.24, 0.26, 0.65, 0.21, W], [0.18, 0, 0.3, 0.32, 0.05, 0.47, W], [0.18, 0, 0.18, 0.2, 0.52, 0.1, W]], 4),
    towerGeometry([[0, 0, 0.82, 0.44, 0, 0.06, '#59616f', 'glatt'], [0, 0, 0.6, 0.4, 0.06, 0.36, W], [0, 0, 0.44, 0.36, 0.42, 0.4, W], [0, 0, 0.45, 0.37, 0.8, 0.014, '#ffffff', 'licht'], [0, 0, 0.32, 0.3, 0.814, 0.28, W], [0, 0, 0.33, 0.31, 1.094, 0.014, '#ffffff', 'licht'], [0, 0, 0.2, 0.2, 1.108, 0.1, W, 'glatt', 0.16], [0, 0, 0.018, 0.018, 1.3, 0.2, '#ffffff', 'licht']], 5),
  ];
}

/** Die Innenstadt in der Brettmitte: flach am Rand, höher zum Zentrum, mit freiem Platz für die Würfel. */
export function cityGeometry(free) {
  let seed = 4242;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const blocks = [];
  for (let gx = -4; gx < 4; gx += 1) for (let gz = -4; gz < 4; gz += 1) {
    // Baublöcke zwischen den gedruckten Straßen (alle 0,98 Einheiten), am Rand bleibt ein Streifen frei
    const [cx, cz] = [-4 + 0.575 + (gx + 4) * 0.98, -4 + 0.575 + (gz + 4) * 0.98];
    if (Math.abs(cx) > 3.5) continue;
    if (free(cx, cz)) continue;
    const core = Math.max(0, 1 - Math.hypot(cx, cz + 1) / 3.4);
    for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
      if (rnd() < 0.05) continue;
      const [w, d] = [0.27 + rnd() * 0.12, 0.27 + rnd() * 0.12];
      const h = 0.07 + rnd() * 0.2 + core * core * (0.3 + rnd() * 1.05);
      const tone = ['#8f98ab', '#a3abbb', '#7f889b', '#aba497'][Math.floor(rnd() * 4)];
      blocks.push([cx + dx, cz + dz, w, d, 0, h, tone]);
      if (h > 0.5) blocks.push([cx + dx, cz + dz, w * 0.6, d * 0.6, h, h * 0.22, tone]);
      if (h > 0.95) blocks.push([cx + dx, cz + dz, w * 0.62, d * 0.62, h * 1.22, 0.02, '#ffffff', 'licht'], [cx + dx, cz + dz, 0.02, 0.02, h * 1.24, 0.22, '#ffffff', 'licht']);
    }
  }
  const g = towerGeometry(blocks, 3);
  // Dächer der Stadt dunkel halten, nur die Gebäude der Spieler tragen Farbe.
  const [n, c] = [g.attributes.normal, g.attributes.color];
  for (let i = 0; i < n.count; i += 1) if (n.getY(i) > 0.9 && c.getX(i) < 0.95) c.setXYZ(i, c.getX(i) * 0.09, c.getY(i) * 0.1, c.getZ(i) * 0.13);
  return g;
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

/** Penthouse bei Nacht als Spiegelbild: große Lichtdecke, warme Streifen, kühle Fensterfront. Gibt ein WebGLRenderTarget zurück. */
export function createNightEnvironment(renderer) {
  const room = new THREE.Scene();
  const add = (geometry, color, power, x, y, z, rx = 0, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    room.add(mesh);
  };
  add(new THREE.BoxGeometry(20, 12, 20), '#39404d', 0.7, 0, 3, 0);
  add(new THREE.PlaneGeometry(8, 3), '#fff1dc', 9, -5.5, 8.6, 5, Math.PI / 2);
  add(new THREE.PlaneGeometry(16, 3.4), '#8ea6cc', 2.6, 0, 3.4, -9.8);
  add(new THREE.PlaneGeometry(1, 8), '#ffd9a0', 9, 9.8, 3.5, 2, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(0.8, 8), '#fff0d2', 7, -9.8, 3.5, -2, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(9, 1), '#ffe8c4', 5, 0, 5, 9.8);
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
    const env = createNightEnvironment(renderer);
    scene.environment = env.texture;
    const light = new THREE.DirectionalLight('#fff0d8', 2);
    light.position.set(-2, 4, 3);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    camera.position.set(0, 1.9, 4.05);
    camera.lookAt(0, 0.72, 0);
    const out = {};
    for (const id of TOKEN_IDS) {
      const token = createToken(id, color ?? '#2a3140');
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
