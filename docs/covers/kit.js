// Shared building blocks for the cover dioramas: materials, rounded shapes, clay (smooth SDF blends), figures, props.
import { THREE, canvasTexture } from '/js/games/three-kit.js';
export { THREE };
const V = THREE.Vector3;
export const v3 = (a) => (a.isVector3 ? a : new V(...a));
export const PI = Math.PI;

/* ---- Materials (plain objects read by tracer.js) ---- */
export const M = {
  matte: (color, o) => ({ color, rough: 1, ...o }),
  paint: (color, o) => ({ color, coat: 1, coatRough: 0.16, kind: 5, axis: 1, ...o }), // lacquered wood
  satin: (color, o) => ({ color, coat: 0.7, coatRough: 0.42, kind: 5, axis: 1, bump: 0.6, ...o }),
  wood: (color = '#d9a566', color2 = '#a8682f', o) => ({ color, color2, kind: 1, coat: 0.6, coatRough: 0.34, axis: 1, ...o }),
  birch: (o) => M.wood('#edc996', '#cf9a5c', o),
  walnut: (o) => M.wood('#8a5633', '#54301a', o),
  clay: (color, o) => ({ color, kind: 2, coat: 0.55, coatRough: 0.45, ...o }),
  felt: (color, o) => ({ color, kind: 3, ...o }),
  card: (color, color2 = '#ffffff', o) => ({ color, color2, kind: 4, coat: 0.18, coatRough: 0.6, ...o }),
  sand: (color, color2, o) => ({ color, color2, kind: 6, ...o }),
  gloss: (color, o) => ({ color, coat: 1, coatRough: 0.06, ...o }),
  metal: (color = '#d9dde2', rough = 0.22, o) => ({ color, rough, metal: 1, ...o }),
  tin: (color, o) => ({ color, coat: 1, coatRough: 0.1, kind: 7, bump: 0.5, ...o }), // enamelled sheet metal
  glass: (color, density = 0.6, o) => ({ color, density, trans: 1, rough: 0, ior: 1.45, ...o }),
  jelly: (color, density = 0.6, trans = 0.72, o) => ({ color, density, trans, ior: 1.33, rough: 0.05, coat: 1, coatRough: 0.05, ...o }),
  glow: (color, power = 2, o) => ({ color, glow: color, glowPower: power, coat: 1, coatRough: 0.15, ...o }),
  print: (draw, o) => ({ map: canvasTexture(1024, 1024, draw).image, color: '#ffffff', coat: 0.5, coatRough: 0.35, kind: 7, bump: 0.08, ...o }),
};
export const BLACK = { color: '#17120f', coat: 1, coatRough: 0.05 };
export const WHITE = { color: '#fbf6ea', coat: 1, coatRough: 0.1 };

/* ---- Scene helpers ---- */
let seeds = 1;
export const resetSeeds = () => { seeds = 1; };
export function rng(seed) { let s = seed * 7919 + 13; return (a = 0, b = 1) => { s = (s * 1664525 + 1013904223) >>> 0; return a + (b - a) * (((s >>> 8) & 0xffff) / 65536); }; }
export function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...(p.isVector3 ? p.toArray() : p)); m.rotation.set(...r);
  if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(...s);
  m.userData.seed = seeds++; parent.add(m); return m;
}
export function grp(parent, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); if (typeof s === 'number') g.scale.setScalar(s); else g.scale.set(...s); parent.add(g); return g;
}
/** Camera on a sphere around `at`: az 0 = front, positive = from the right; el = degrees above the horizon. */
export const cam = (at, az, el, dist, o = {}) => { const a = az * PI / 180, e = el * PI / 180; return { at, eye: [at[0] + Math.sin(a) * Math.cos(e) * dist, at[1] + Math.sin(e) * dist, at[2] + Math.cos(a) * Math.cos(e) * dist], ...o }; };

/* ---- Rounded geometry ---- */
export const rb = (w, h, d, r = 0.08, seg = 5) => new THREE.RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
export const sph = (r = 1, a = 64, b = 48) => new THREE.SphereGeometry(r, a, b);
/** Lathe through [radius, y] points; corners listed as [r, y, bevel] are rounded. */
export function turn(profile, seg = 96) {
  const pts = [];
  profile.forEach((p, i) => {
    const bev = p[2] || 0;
    if (!bev || i === 0 || i === profile.length - 1) { pts.push(new THREE.Vector2(p[0], p[1])); return; }
    const a = profile[i - 1], b = profile[i + 1];
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ka = Math.min(bev, da * 0.499) / da, kb = Math.min(bev, db * 0.499) / db;
    const A = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], B = [p[0] + (b[0] - p[0]) * kb, p[1] + (b[1] - p[1]) * kb];
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; pts.push(new THREE.Vector2(u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1])); }
  });
  return new THREE.LatheGeometry(pts, seg);
}
export const rcyl = (r, h, bev = 0.05, r2 = r) => turn([[0, -h / 2], [r, -h / 2, bev], [r2, h / 2, bev], [0, h / 2]]);
/** Normals smoothed across edges flatter than `deg`. */
export function crease(geo, deg = 38) {
  const g = geo.index ? geo.toNonIndexed() : geo; const P = g.attributes.position, n = P.count, fn = [], map = new Map();
  const a = new V(), b = new V(), c = new V();
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); fn.push(b.clone().cross(c)); }
  const key = (i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`;
  for (let i = 0; i < n; i++) { const k = key(i); if (!map.has(k)) map.set(k, []); map.get(k).push((i / 3) | 0); }
  const N = new Float32Array(n * 3), lim = Math.cos(deg * PI / 180);
  for (let i = 0; i < n; i++) { const f = fn[(i / 3) | 0], fl = f.length() || 1; a.set(0, 0, 0); for (const j of map.get(key(i))) { const l = fn[j].length(); if (l && fn[j].dot(f) / (l * fl) > lim) a.add(fn[j]); } a.normalize(); N.set([a.x, a.y, a.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
export function ext(shape, depth, bevel = 0.05, { seg = 24, deg = 38, holes } = {}) {
  if (holes) shape.holes.push(...holes);
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-3, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: seg });
  g.translate(0, 0, -(depth - 2 * bevel) / 2); return crease(g, deg);
}
export const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
/** Polygon with rounded corners. */
export function rpoly(pts, r) {
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], rr = Array.isArray(r) ? r[i] : r;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ka = Math.min(rr, la / 2) / la, kb = Math.min(rr, lb / 2) / lb;
    const A = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], B = [p[0] + (b[0] - p[0]) * kb, p[1] + (b[1] - p[1]) * kb];
    if (i) s.lineTo(...A); else s.moveTo(...A); s.quadraticCurveTo(p[0], p[1], ...B); });
  s.closePath(); return s;
}
export const rrect = (w, h, r) => rpoly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r);
export const star = (R, r, n = 5, round = 0.08) => rpoly(Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + i * PI / n, q = i & 1 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; }), round);
/** Tube along points with radius function rad(t). */
export function sweep(points, rad, { seg = 200, radial = 28, closed = false, flat = 1, tension = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(v3), closed, 'catmullrom', tension); const f = curve.computeFrenetFrames(seg, closed);
  const R = typeof rad === 'function' ? rad : () => rad; const pos = [], uv = [], idx = []; const p = new V();
  for (let i = 0; i <= seg; i++) { const t = i / seg; curve.getPointAt(t, p); const r = R(t);
    for (let k = 0; k <= radial; k++) { const a = k / radial * 2 * PI, c = Math.cos(a) * r, s = Math.sin(a) * r * flat; const N = f.normals[i], B = f.binormals[i]; pos.push(p.x + N.x * c + B.x * s, p.y + N.y * c + B.y * s, p.z + N.z * c + B.z * s); uv.push(t, k / radial); } }
  const w = radial + 1; for (let i = 0; i < seg; i++) for (let k = 0; k < radial; k++) { const a = i * w + k; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a = i * w, b = a + radial; for (let c = 0; c < 3; c++) { const m = N.array[a * 3 + c] + N.array[b * 3 + c]; N.array[a * 3 + c] = N.array[b * 3 + c] = m; } }
  g.userData.curve = curve; return g;
}
export function limb(parent, a, b, r, mat, r2 = r) {
  const A = v3(a), B = v3(b), d = B.clone().sub(A), L = d.length();
  const prof = [[0, -r]]; for (let i = 1; i <= 10; i++) { const t = i / 10 * PI / 2; prof.push([Math.sin(t) * r, -Math.cos(t) * r]); } for (let i = 0; i <= 10; i++) { const t = i / 10 * PI / 2; prof.push([Math.max(0, Math.cos(t)) * r2, L + Math.sin(t) * r2]); }
  const m = add(parent, turn(prof, 40), mat, A); m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); return m;
}

/* ---- Noise + clay ---- */
const hash = (x, y, z) => { let n = Math.imul(x | 0, 1597334673) ^ Math.imul(y | 0, 3812015801) ^ Math.imul(z | 0, 2798796415); n = Math.imul(n ^ (n >>> 15), 2246822519); n ^= n >>> 13; return (n >>> 8) / 16777216; };
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); }
export const D = {
  ball: (x, y, z, r) => (a, b, c) => Math.hypot(a - x, b - y, c - z) - r,
  ell: (x, y, z, p, q, s) => (a, b, c) => { const k0 = Math.hypot((a - x) / p, (b - y) / q, (c - z) / s), k1 = Math.hypot((a - x) / (p * p), (b - y) / (q * q), (c - z) / (s * s)); return k1 < 1e-9 ? -Math.min(p, q, s) : k0 * (k0 - 1) / k1; },
  cone: (A, B, ra, rb = ra) => { const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (a, b, c) => { const t = Math.max(0, Math.min(1, ((a - A[0]) * d[0] + (b - A[1]) * d[1] + (c - A[2]) * d[2]) / L)); return Math.hypot(a - A[0] - d[0] * t, b - A[1] - d[1] * t, c - A[2] - d[2] * t) - (ra + (rb - ra) * t); }; },
  box: (x, y, z, w, h, d, r) => (a, b, c) => { const p = Math.abs(a - x) - w + r, q = Math.abs(b - y) - h + r, s = Math.abs(c - z) - d + r; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r; },
  blend: (k, ...f) => (a, b, c) => { let d = f[0](a, b, c); for (let i = 1; i < f.length; i++) { const e = f[i](a, b, c), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * h * k / 6; } return d; },
  cut: (k, f, g) => (a, b, c) => { const d = -f(a, b, c), e = g(a, b, c), h = Math.max(k - Math.abs(d - e), 0) / k; return -(Math.min(d, e) - h * h * h * k / 6); },
  bumpy: (f, amp, freq, s = 0) => (a, b, c) => f(a, b, c) + (noise(a * freq + s + 50, b * freq + s + 50, c * freq + 50) - 0.5) * amp,
};
/** Mesh of an implicit surface (surface nets, vertices pulled onto the surface). */
export function clay(f, lo, hi, cell = 0.03) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const pos = [], nor = [], idx = [], e = cell * 0.2;
  const grad = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    const edge = (a, b, c, d, g, h) => { const p = val[at(i + a, j + b, k + c)], q = val[at(i + d, j + g, k + h)]; if ((p < 0) !== (q < 0)) { const t = p / (p - q); sx += a + (d - a) * t; sy += b + (g - b) * t; sz += c + (h - c) * t; n++; } };
    for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) { edge(0, u, w, 1, u, w); edge(u, 0, w, u, 1, w); edge(u, w, 0, u, w, 1); }
    if (!n) continue;
    let x = lo[0] + (i + sx / n) * cell, y = lo[1] + (j + sy / n) * cell, z = lo[2] + (k + sz / n) * cell, g;
    for (let r = 0; r < 2; r++) { g = grad(x, y, z); const d = Math.max(-cell, Math.min(cell, f(x, y, z) / Math.max(g[3], 0.3))); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    g = grad(x, y, z); id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(g[0], g[1], g[2]);
  }
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
    if (s !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)]);
    if (s !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** Star-shaped lump around the origin, radius r(dirX, dirY, dirZ). */
export function lump(r, seg = 128) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), P = g.attributes.position, N = g.attributes.normal; const a = new V(), p = new V(), q = new V(), s = new V(), t1 = new V(), t2 = new V(), e = 0.004;
  const at = (d, out) => out.copy(d).normalize().multiplyScalar(r(out.x, out.y, out.z));
  for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).normalize(); t1.set(Math.abs(a.y) > 0.9 ? 1 : 0, Math.abs(a.y) > 0.9 ? 0 : 1, 0).cross(a).normalize(); t2.copy(a).cross(t1);
    at(a, p); at(q.copy(a).addScaledVector(t1, e), q); at(s.copy(a).addScaledVector(t2, e), s); P.setXYZ(i, p.x, p.y, p.z); q.sub(p); s.sub(p); q.cross(s).normalize(); N.setXYZ(i, q.x, q.y, q.z); }
  return g;
}

/* ---- Set pieces ---- */
/** Seamless paper backdrop: floor, cove, wall. */
export function cyc(scene, color, { back = -5, R = 3.2, y = 0, color2, wall } = {}) {
  const prof = [[26, y]]; for (let i = 0; i <= 40; i++) { const a = i / 40 * PI / 2; prof.push([back + R - Math.sin(a) * R, y + R - Math.cos(a) * R]); } prof.push([back, y + 30]);
  const pos = [], idx = []; prof.forEach(([z, h]) => pos.push(-45, h, z, 45, h, z)); for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return add(scene, g, { ...M.card(color, color2 ?? color), coat: 0, bump: 0.8, ...wall });
}
export function eyes(parent, { x = 0.13, y = 0, z = 0.4, r = 0.055, big = false, look = [0, 0], tall = 1.25, lid } = {}) {
  for (const s of [-1, 1]) {
    if (big) { add(parent, sph(1, 40, 30), WHITE, [s * x, y, z], [0, s * 0.18, 0], [r * 1.9, r * 1.9 * tall, r * 1.1]); add(parent, sph(1, 32, 24), BLACK, [s * x + look[0] * r, y + look[1] * r, z + r * 0.72], [0, s * 0.18, 0], [r * 0.95, r * 0.95 * tall, r * 0.55]); add(parent, sph(1, 16, 12), WHITE, [s * x + look[0] * r - r * 0.3, y + look[1] * r + r * 0.42, z + r * 1.2], [0, 0, 0], r * 0.24); } else add(parent, sph(1, 32, 24), BLACK, [s * x, y, z], [0, s * 0.2, 0], [r, r * tall, r * 0.6]);
    if (lid) add(parent, rb(r * 3, r * 0.8, r, r * 0.35), lid.mat, [s * x, y + r * (lid.h ?? 2.6), z + r * 0.6], [0, s * 0.2, s * (lid.tilt ?? 0.3)]);
  }
}
/** The recurring toy person: turned wooden body, ball head. Returns {root, head, body}. Height about 1.55. */
export function figure(parent, { p = [0, 0, 0], r = [0, 0, 0], s = 1, body = M.paint('#d33'), skin = M.wood('#efcf9f', '#d7a568'), legs, arms, eye = {}, mouth = 'o', foot, hand, headTilt = [0, 0, 0] } = {}) {
  const root = grp(parent, p, r, s); const lift = legs ? 0.42 : 0; const b = grp(root, [0, lift, 0]);
  add(b, turn([[0, 0], [0.36, 0, 0.1], [0.37, 0.28, 0.2], [0.2, 0.86, 0.12], [0, 0.88]]), body);
  const head = grp(b, [0, 1.12, 0], headTilt); add(head, sph(0.37), skin, [0, 0, 0], [0, 0, 0], [1, 0.97, 1]);
  eyes(head, { y: 0.04, z: 0.345, x: 0.125, r: 0.05, ...eye });
  if (mouth === 'o') add(head, sph(1, 24, 16), { color: '#5b1f1a', coat: 0.4, coatRough: 0.3 }, [0, -0.13, 0.342], [0.25, 0, 0], [0.05, 0.065, 0.025]);
  if (mouth === 'smile') add(head, new THREE.TorusGeometry(0.085, 0.016, 12, 32, PI), BLACK, [0, -0.09, 0.352], [0.2, 0, PI]);
  if (mouth === 'flat') add(head, rb(0.13, 0.026, 0.03, 0.012), BLACK, [0, -0.12, 0.352], [0.3, 0, 0]);
  const h = hand ?? skin;
  if (arms) arms.forEach((q, i) => { if (!q) return; const sx = i ? 1 : -1; const A = [sx * 0.25, 0.68, 0]; const mid = q.length > 1 ? q[0] : null, end = q[q.length - 1]; if (mid) { limb(b, A, mid, 0.085, body); limb(b, mid, end, 0.085, body); } else limb(b, A, end, 0.085, body); add(b, sph(0.115, 32, 24), h, end); });
  if (legs) legs.forEach((q, i) => { const sx = i ? 1 : -1; const A = [sx * 0.16, 0.08, 0]; const mid = q.length > 1 ? q[0] : null, end = q[q.length - 1]; if (mid) { limb(b, A, mid, 0.1, foot ?? body); limb(b, mid, end, 0.1, foot ?? body); } else limb(b, A, end, 0.1, foot ?? body); add(b, sph(1, 32, 24), BLACK, [end[0], end[1] - 0.03, end[2] + 0.05], [0, 0, 0], [0.12, 0.09, 0.17]); });
  return { root, head, body: b };
}
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
/** Die with real sunk pips. faces: values for +y, +z, +x. */
export function die(parent, p, r, size, mat = WHITE, pip = BLACK, faces = [6, 5, 3]) {
  const g = grp(parent, p, r, size); add(g, rb(1, 1, 1, 0.17, 8), mat);
  const dirs = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
  for (const sgn of [1, -1]) dirs.forEach((d, i) => { const val = sgn > 0 ? faces[i] : 7 - faces[i]; for (const [a, b] of PIPS[val]) { const q = [d[0] * 0.5 * sgn, d[1] * 0.5 * sgn, d[2] * 0.5 * sgn]; const ax = d.indexOf(1), o = [(ax + 1) % 3, (ax + 2) % 3]; q[o[0]] += a * 0.25; q[o[1]] += b * 0.25; const sc = [0.098, 0.098, 0.098]; sc[d.indexOf(1)] = 0.014; add(g, sph(1, 28, 20), pip, q, [0, 0, 0], sc); } });
  return g;
}
export function crate(parent, p, r, s = 1, mat = M.wood('#dfa765', '#b0702f')) {
  const g = grp(parent, p, r, s), k = 0.13; const m2 = { ...mat, axis: 0 }, m3 = { ...mat, axis: 2 };
  for (const y of [-1, 0, 1]) { for (const z of [-1, 1]) add(g, rb(0.92, 0.29, 0.06, 0.02), m2, [0, y * 0.303, z * 0.43]); for (const x of [-1, 1]) add(g, rb(0.06, 0.29, 0.92, 0.02), m3, [x * 0.43, y * 0.303, 0]); for (const yy of [-1, 1]) add(g, rb(0.29, 0.06, 0.92, 0.02), m3, [y * 0.303, yy * 0.43, 0]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(g, rb(k, 1, k, 0.025), mat, [a * 0.44, 0, b * 0.44]); add(g, rb(0.76, k, 0.07, 0.02), m2, [0, a * 0.44, b * 0.475]); add(g, rb(0.07, k, 0.76, 0.02), m3, [b * 0.475, a * 0.44, 0]); add(g, rb(0.76, 0.07, k, 0.02), m2, [0, b * 0.475, a * 0.44]); }
  for (const z of [-1, 1]) add(g, rb(1.05, 0.12, 0.06, 0.02), m2, [0, 0, z * 0.475], [0, 0, PI / 4 * z]);
  for (const x of [-1, 1]) add(g, rb(0.06, 0.12, 1.05, 0.02), m3, [x * 0.475, 0, 0], [PI / 4 * x, 0, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const z of [-1, 1]) add(g, sph(0.022, 16, 12), M.metal('#c9b28a', 0.3), [a * 0.44, b * 0.44, z * 0.508]);
  return g;
}
/** Paint splat lying in the xy plane. */
export function splat(R, seed, { n = 9, depth = 0.09 } = {}) {
  const q = rng(seed), arms = Array.from({ length: n }, (_, i) => ({ a: (i + q(-0.3, 0.3)) / n * 2 * PI, l: q(0.25, 0.75), w: q(0.09, 0.18) })); const pts = [];
  for (let i = 0; i < 220; i++) { const a = i / 220 * 2 * PI; let r = 0.55; for (const m of arms) { let d = Math.abs(((a - m.a + 3 * PI) % (2 * PI)) - PI); r += m.l * 0.62 * Math.exp(-((d / m.w) ** 2)); } pts.push([Math.cos(a) * r * R, Math.sin(a) * r * R]); }
  return ext(poly(pts), depth, depth * 0.45, { deg: 80 });
}
export const card2 = (w, h, t = 0.03, r = 0.08) => { // thin printed card: groups 0 = faces, 1 = rim; uv 0..1
  const g = new THREE.ExtrudeGeometry(rrect(w, h, r), { depth: t, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -t / 2); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h + 0.5); return g; };
/** Bend a geometry around the y axis (x -> arc). */
export function bend(g, k, axis = 'x') { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = axis === 'x' ? P.getX(i) : P.getY(i), z = P.getZ(i), a = x * k, R = 1 / k - z; const nx = Math.sin(a) * R, nz = 1 / k - Math.cos(a) * R; if (axis === 'x') P.setX(i, nx); else P.setY(i, nx); P.setZ(i, nz); } g.deleteAttribute('normal'); g.computeVertexNormals(); return crease(g, 40); }
export function subdiv(w, h, t, r, nx = 24) { // bendable rounded card: strips along x
  const pos = [], uv = [], idx = [], top = (x) => { const d = Math.abs(x) - (w / 2 - r); return h / 2 - (d > 0 ? r - Math.sqrt(Math.max(0, r * r - d * d)) : 0); };
  const xs = []; for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1; xs.push(Math.sin(u * PI / 2) * w / 2 * 0.35 + u * w / 2 * 0.65); }
  for (const z of [t / 2, -t / 2]) for (const x of xs) { const y = top(x); for (const s of [-1, 1]) { pos.push(x, y * s, z); uv.push(x / w + 0.5, y * s / h + 0.5); } }
  const n = xs.length; for (let f = 0; f < 2; f++) for (let i = 0; i < nx; i++) { const a = (f * n + i) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const faces = idx.length; for (let i = 0; i < nx; i++) for (const s of [0, 1]) { const a = i * 2 + s, b = (n + i) * 2 + s; idx.push(a, a + 2, b, b, a + 2, b + 2); } for (const i of [0, nx]) { const a = i * 2, b = (n + i) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const q = g.toNonIndexed(); q.addGroup(0, faces, 0); q.addGroup(faces, idx.length - faces, 1); return q; }
export const FONT = '"Bricolage Grotesque"';
export function glyph(c, w, h, bg, fg, text, size = 640, y = 0) { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + size * 0.04 + y); }
/* ---- More shared props ---- */
export function field(fn, w, d, nx = 160, nz = 120) { // height field around the origin
  const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, fn(P.getX(i), P.getZ(i))); g.computeVertexNormals(); return g; }
export function puff(parent, balls, mat, { k = 0.22, bump = 0.14, cell = 0.035 } = {}) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [x, y, z, r] of balls) [x, y, z].forEach((c, i) => { lo[i] = Math.min(lo[i], c - r - 0.15); hi[i] = Math.max(hi[i], c + r + 0.15); });
  return add(parent, clay(D.bumpy(D.blend(k, ...balls.map((b) => D.ball(...b))), bump, 3.2), lo, hi, cell), mat); }
export function helmet(head, mat, { brim = true, y = 0.05, r = 0.4 } = {}) { const g = grp(head, [0, y, -0.01], [-0.12, 0, 0]); add(g, turn([[r - 0.03, 0], [r, 0, 0.01], ...Array.from({ length: 24 }, (_, i) => { const a = i / 23 * PI / 2; return [Math.max(0, Math.cos(a) * r), 0.02 + Math.sin(a) * r * 0.95]; })]), mat); if (brim) add(g, turn([[r - 0.05, -0.02], [r + 0.07, -0.02, 0.018], [r + 0.07, 0.03, 0.018], [r - 0.02, 0.04]]), mat); return g; }
export function house(parent, p, r, s, wall, roof, { door = true, w = 0.8, h = 0.62, d = 0.95 } = {}) { const g = grp(parent, p, r, s); add(g, rb(w, h, d, 0.05), wall, [0, h / 2, 0]); add(g, ext(rpoly([[-w / 2 - 0.12, 0], [w / 2 + 0.12, 0], [0, 0.46]], 0.07), d + 0.16, 0.05), roof, [0, h - 0.03, 0]); add(g, rb(0.13, 0.3, 0.13, 0.03), wall, [w * 0.24, h + 0.3, -d * 0.2]);
  if (door) { add(g, rb(0.2, 0.32, 0.04, 0.03), roof, [0, 0.17, d / 2 + 0.005]); for (const x of [-0.26, 0.26]) add(g, rb(0.14, 0.14, 0.03, 0.02), M.gloss('#fff3c4'), [x * w / 0.8, 0.38, d / 2 + 0.003]); } return g; }
export function pencil(parent, L, R, { barrel, wood = M.wood('#eccb98', '#cf9f66', { scale: 2 }), lead, ferrule = M.metal('#d9c27a', 0.28), rubber = M.clay('#f08a94'), tipLen = 0.95 }) { // tip at the origin, axis +y
  const g = grp(parent); const hex = Array.from({ length: 6 }, (_, i) => [Math.cos(i * PI / 3) * R, Math.sin(i * PI / 3) * R]);
  const b = ext(rpoly(hex, R * 0.16), L - tipLen, 0.012, { deg: 25 }); b.rotateX(-PI / 2); add(g, b, barrel, [0, tipLen + (L - tipLen) / 2, 0]);
  add(g, turn([[R * 0.2, tipLen * 0.2], [R * 0.93, tipLen], [0, tipLen]]), wood); add(g, turn([[0, 0], [R * 0.05, 0.01], [R * 0.24, tipLen * 0.23], [0, tipLen * 0.24]]), lead);
  // scalloped paint edge
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) * PI / 3; add(g, sph(1, 24, 16), barrel, [Math.sin(a) * R * 0.79, tipLen, Math.cos(a) * R * 0.79], [0, a, 0], [R * 0.44, R * 0.62, R * 0.1]); }
  if (rubber) { add(g, turn([[0, L], [R * 0.95, L, 0.02], [R * 0.95, L + 0.12, 0.03], [R * 1.02, L + 0.15, 0.02], [R * 0.95, L + 0.19, 0.03], [R * 0.95, L + 0.36, 0.02], [0, L + 0.36]]), ferrule); add(g, turn([[0, L + 0.34], [R * 0.88, L + 0.34], [R * 0.9, L + 0.72, 0.14], [0, L + 0.74]]), rubber); }
  return g; }
export function bands(geo, seg, radial, widths, mats) { // colour rings along a sweep
  geo.clearGroups(); let i = 0, n = 0; while (i < seg) { const w = Math.min(widths[n % widths.length], seg - i); geo.addGroup(i * radial * 6, w * radial * 6, n % mats.length); i += w; n++; } return mats; }
export const coin = (r = 0.42, h = 0.11) => turn([[0, -h / 2], [r, -h / 2, 0.025], [r, h / 2, 0.025], [r * 0.84, h / 2, 0.01], [r * 0.8, h / 2 - 0.02, 0.01], [0, h / 2 - 0.02]]);
export function coins(parent, p, n, r, mat, seed = 1) { const q = rng(seed); const g = grp(parent, p); for (let i = 0; i < n; i++) add(g, coin(r), mat, [q(-0.03, 0.03), 0.055 + i * 0.112, q(-0.03, 0.03)], [q(-0.01, 0.01), q(0, 6), q(-0.01, 0.01)]); return g; }
export function wheel(parent, p, r, w, tyre, rim, rot = [0, 0, 0]) { const g = grp(parent, p, rot); const t = turn([[r * 0.5, -w / 2], [r * 0.9, -w / 2, 0.06], [r, -w * 0.3, 0.05], [r, w * 0.3, 0.05], [r * 0.9, w / 2, 0.06], [r * 0.5, w / 2]]); t.rotateZ(PI / 2); add(g, t, tyre); const d = turn([[0, -w * 0.45], [r * 0.58, -w * 0.45, 0.03], [r * 0.58, w * 0.4, 0.03], [r * 0.46, w * 0.42, 0.02], [r * 0.4, w * 0.3, 0.02], [r * 0.16, w * 0.3], [r * 0.14, w * 0.5, 0.03], [0, w * 0.5]]); d.rotateZ(-PI / 2); add(g, d, rim); return g; }
/** Group on a sphere surface: +y points outwards. */
export function onBall(parent, R, lat, lon, spin = 0) { const a = lat * PI / 180, o = lon * PI / 180; const n = new V(Math.sin(o) * Math.cos(a), Math.sin(a), Math.cos(o) * Math.cos(a)); const g = new THREE.Group(); g.position.copy(n).multiplyScalar(R); g.quaternion.setFromUnitVectors(new V(0, 1, 0), n); parent.add(g); const h = grp(g, [0, 0, 0], [0, spin, 0]); return h; }
export const ribbon = (pts, w, t, seg = 120) => { // flat strip with width along the binormal-ish up vector
  const c = new THREE.CatmullRomCurve3(pts.map((p) => v3(p.slice(0, 3)))); const pos = [], idx = []; const T = new V(), W = new V(), N = new V(), p = new V(); const tw = pts.map((q) => q[3] ?? 0);
  for (let i = 0; i <= seg; i++) { const u = i / seg; c.getPoint(u, p); c.getTangent(u, T); const f = u * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)); const a = tw[k] + (tw[k + 1] - tw[k]) * (f - k); W.set(0, Math.sin(a), Math.cos(a)); W.addScaledVector(T, -W.dot(T)).normalize(); N.copy(T).cross(W); const ww = typeof w === 'function' ? w(u) : w;
    for (const [s, h] of [[-1, 0.5], [-0.96, 1], [0, 1], [0.96, 1], [1, 0.5], [1, -0.5], [0.96, -1], [0, -1], [-0.96, -1], [-1, -0.5]]) pos.push(p.x + W.x * s * ww / 2 + N.x * h * t / 2, p.y + W.y * s * ww / 2 + N.y * h * t / 2, p.z + W.z * s * ww / 2 + N.z * h * t / 2); }
  for (let i = 0; i < seg; i++) for (let k = 0; k < 10; k++) { const a = i * 10 + k, b = i * 10 + (k + 1) % 10; idx.push(a, a + 10, b, b, a + 10, b + 10); } for (const o of [0, seg * 10]) for (let k = 1; k < 9; k++) idx.push(o, o + k, o + k + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return crease(g, 50); };
