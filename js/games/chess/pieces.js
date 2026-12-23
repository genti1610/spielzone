// Turned chessmen: geometry only. Board squares are 1 unit wide; the men stand on y = 0 and face -z.
import { THREE } from '../three-kit.js';

const TAU = Math.PI * 2;

/** Lathe profile with rounded corners: [x, y, radius?] */
function turn(points, seg = 40) {
  const out = [];
  points.forEach(([x, y, r = 0], i) => {
    const a = points[i - 1], b = points[i + 1];
    if (!r || !a || !b) { out.push([x, y]); return; }
    const la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y);
    const ra = Math.min(r, la * 0.5), rb = Math.min(r, lb * 0.5);
    const p0 = [x + ((a[0] - x) / la) * ra, y + ((a[1] - y) / la) * ra];
    const p1 = [x + ((b[0] - x) / lb) * rb, y + ((b[1] - y) / lb) * rb];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * x + t * t * p1[0], u * u * p0[1] + 2 * u * t * y + t * t * p1[1]]);
    }
  });
  return new THREE.LatheGeometry(out.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), seg);
}

/** Averages normals of touching faces unless the edge is sharper than `limit` (cosine). */
function soften(source, limit = 0.45) {
  const geo = source.index ? source.toNonIndexed() : source;
  geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const map = new Map();
  const key = (i) => `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push([nor.getX(i), nor.getY(i), nor.getZ(i)]);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const n = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    let x = 0, y = 0, z = 0;
    for (const m of map.get(key(i))) if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > limit) { x += m[0]; y += m[1]; z += m[2]; }
    const l = Math.hypot(x, y, z) || 1;
    out.set([x / l, y / l, z / l], i * 3);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return geo;
}

const plain = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(name)) n.deleteAttribute(name);
  return n;
};
const merge = (list) => THREE.mergeGeometries(list.map(plain));
const at = (g, x, y, z) => g.translate(x, y, z);
const ball = (r, x, y, z, seg = 18) => at(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), x, y, z);
const ring = (r, y, w = 0.016) => at(new THREE.TorusGeometry(r, w, 8, 40).rotateX(Math.PI / 2), 0, y, 0);

const foot = (r, h) => [[0, 0], [r, 0, 0.05], [r, h, 0.06], [r * 0.8, h * 1.75, 0.06]];

function pawn() {
  const body = turn([...foot(0.29, 0.1), [0.15, 0.36, 0.14], [0.115, 0.5], [0.2, 0.53, 0.025], [0.2, 0.58, 0.025], [0.1, 0.61], [0, 0.61]], 32);
  return { body: merge([body, ball(0.185, 0, 0.75, 0, 28)]), height: 0.94 };
}

function rook() {
  const parts = [turn([...foot(0.35, 0.12), [0.225, 0.42, 0.14], [0.205, 0.7, 0.05], [0.29, 0.78, 0.04], [0.29, 0.92, 0.015], [0.2, 0.92, 0.01], [0.2, 0.84], [0, 0.84]])];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, w = (TAU / n) * 0.31;
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.283, a - w, a + w, false);
    s.absarc(0, 0, 0.2, a + w, a - w, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelOffset: -0.004, bevelSegments: 2, curveSegments: 6 });
    parts.push(soften(g.rotateX(-Math.PI / 2).translate(0, 0.905, 0), 0.7));
  }
  return { body: merge(parts), gold: ring(0.292, 0.2), height: 1.03 };
}

function bishop() {
  const body = turn([...foot(0.335, 0.11), [0.165, 0.42, 0.16], [0.125, 0.74, 0.1], [0.235, 0.78, 0.025], [0.235, 0.83, 0.025], [0.13, 0.86, 0.02], [0.13, 0.9], [0, 0.9]]);
  const curve = new THREE.CatmullRomCurve3([[0.12, 0.885], [0.185, 0.955], [0.208, 1.04], [0.175, 1.15], [0.1, 1.25], [0.035, 1.31], [0, 1.315]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const mitre = new THREE.LatheGeometry(curve.getPoints(64).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 72);
  // The slit
  const p = mitre.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const front = 0.87 * x - 0.5 * z;
    const d = Math.abs(y - 1.06 - front * 0.8);
    const k = 1 - 0.55 * THREE.MathUtils.smoothstep(front, 0.035, 0.06) * (1 - THREE.MathUtils.smoothstep(d, 0.016, 0.03));
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  mitre.computeVertexNormals();
  return { body: merge([body, mitre]), gold: merge([ball(0.055, 0, 1.345, 0), ring(0.268, 0.185)]), height: 1.4 };
}

function queen() {
  const body = turn([...foot(0.37, 0.12), [0.18, 0.46, 0.18], [0.135, 0.9, 0.16], [0.235, 0.97, 0.03], [0.235, 1.025, 0.03], [0.15, 1.06, 0.03], [0.285, 1.38, 0.03], [0.21, 1.375, 0.02], [0.17, 1.32], [0, 1.31]]);
  const gold = [ring(0.305, 0.2), ball(0.07, 0, 1.39, 0)];
  for (let i = 0; i < 9; i++) gold.push(ball(0.05, Math.sin((i / 9) * TAU) * 0.262, 1.41, Math.cos((i / 9) * TAU) * 0.262, 14));
  return { body, gold: merge(gold), height: 1.46 };
}

function king() {
  const body = turn([...foot(0.38, 0.125), [0.195, 0.48, 0.2], [0.155, 0.98, 0.16], [0.265, 1.04, 0.03], [0.265, 1.1, 0.03], [0.185, 1.14, 0.03], [0.265, 1.46, 0.05], [0.2, 1.54, 0.05], [0.06, 1.57], [0, 1.57]]);
  const bar = (w, h, y) => at(new THREE.RoundedBoxGeometry(w, h, 0.055, 2, 0.02), 0, y, 0);
  return { body, gold: merge([bar(0.06, 0.26, 1.68), bar(0.18, 0.06, 1.71), ring(0.318, 0.21)]), height: 1.8 };
}

function knight() {
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0.2);
  s.bezierCurveTo(-0.31, 0.48, -0.3, 0.82, -0.09, 1.02);
  s.bezierCurveTo(-0.05, 1.06, -0.01, 1.08, 0.04, 1.07);
  s.bezierCurveTo(0.17, 1.02, 0.29, 0.92, 0.38, 0.8);
  s.bezierCurveTo(0.44, 0.7, 0.37, 0.6, 0.28, 0.63);
  s.bezierCurveTo(0.21, 0.67, 0.13, 0.68, 0.07, 0.63);
  s.bezierCurveTo(0.11, 0.51, 0.25, 0.42, 0.22, 0.2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.065, bevelThickness: 0.1, bevelOffset: -0.045, bevelSegments: 6, curveSegments: 14 });
  g.translate(0, 0, -0.065);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    let k = 1.12;
    if (y > 0.55) k *= 1 - 0.36 * THREE.MathUtils.smoothstep(x, 0.05, 0.34); // muzzle
    if (y < 0.5) k *= 1 + (0.5 - y) * 0.75; // chest
    k *= 1 - 0.3 * THREE.MathUtils.smoothstep(-x, 0.12, 0.3); // mane
    p.setZ(i, p.getZ(i) * k);
  }
  const parts = [soften(g), turn([...foot(0.35, 0.12), [0.25, 0.27, 0.04], [0, 0.28]])];
  // Mane: a row of soft locks along the neck
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const lock = new THREE.SphereGeometry(0.062, 12, 9).scale(1.25, 0.95, 1);
    parts.push(lock.rotateZ(0.5 - t).translate(-0.275 + t * t * 0.2, 0.46 + t * 0.55, 0));
  }
  for (const z of [-1, 1]) {
    parts.push(new THREE.ConeGeometry(0.052, 0.17, 12).rotateZ(0.16).rotateX(z * 0.16).translate(-0.01, 1.13, z * 0.06));
    parts.push(ball(0.032, 0.355, 0.76, z * 0.075, 10));
  }
  const dark = merge([-1, 1].flatMap((z) => [ball(0.032, 0.14, 0.88, z * 0.132, 12)]));
  const yaw = Math.PI * 0.13; // half turned, so the profile stays readable
  const all = { body: merge(parts), gold: ring(0.292, 0.2), dark, height: 1.2 };
  for (const k of ['body', 'gold', 'dark']) all[k].rotateY(yaw);
  return all;
}

/** Scared face for a king in check, looking towards +z. */
export function faceParts() {
  const white = [], black = [];
  for (const s of [-1, 1]) {
    white.push(ball(0.082, s * 0.09, 1.34, 0.21, 20));
    black.push(ball(0.036, s * 0.082, 1.345, 0.281, 14));
  }
  black.push(new THREE.SphereGeometry(1, 16, 12).scale(0.04, 0.055, 0.02).translate(0, 1.205, 0.222));
  return { white: merge(white), black: merge(black) };
}

export const buildPieces = () => [null, pawn(), knight(), bishop(), rook(), queen(), king()];
