// Tin toy ships, built from code. Each ship is one merged mesh with vertex colours plus a wind-up key.
// A ship of length n lies along x, centred on the origin, waterline at y = 0, one cell = one unit.
import { THREE } from '../three-kit.js';

export const PALETTES = {
  own: { hull: 0x1d4f8c, dark: 0x12335f, bottom: 0xc92a1e, deck: 0xe3c58f, top: 0xfbf5e4, accent: 0xd9331f, brass: 0xe0a83a, plate: 0x86a6b5 },
  foe: { hull: 0xc42c1f, dark: 0x7d170f, bottom: 0x1c2f4d, deck: 0xe8cf9e, top: 0xf6ecd6, accent: 0x1d4f8c, brass: 0xe0a83a, plate: 0xb39a8c },
};

function paint(geometry, color) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}

/** Collects painted parts and merges them. */
function kit() {
  const parts = [];
  const add = (geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const g = paint(geometry, color);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    parts.push(g);
  };
  return {
    add,
    box: (color, w, h, d, x, y, z = 0, ry = 0, r = 0.025) => add(new THREE.RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), color, x, y, z, 0, ry),
    tube: (color, r1, r2, h, x, y, z = 0, rx = 0, rz = 0, seg = 14) => add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, rx, 0, rz),
    ball: (color, r, x, y, z = 0) => add(new THREE.SphereGeometry(r, 8, 5), color, x, y, z),
    merge() {
      const merged = THREE.mergeGeometries(parts);
      for (const p of parts) p.dispose();
      return merged;
    },
  };
}

/** Lofted hull with a red bottom, a white waterline and a deck. Returns half the beam at x. */
function hull(k, p, len, beam, { height = 0.2, bow = 0.42, stern = 0.2, sheer = 0.08, rake = 0.12, flare = 0.72, deck = p.deck, side = p.hull } = {}) {
  const N = 22;
  const L = len;
  const half = (t) => {
    const s = Math.min(1, t / (stern / L));
    const b = Math.max(0, (t - (1 - (bow * 2.6) / L)) / ((bow * 2.6) / L));
    return (beam / 2) * Math.sqrt(Math.max(0, 1 - (1 - s) ** 2 * 0.62)) * (1 - b ** 2.1);
  };
  const lift = (t) => sheer * Math.max(0, (t - 0.55) / 0.45) ** 2 + sheer * 0.3 * Math.max(0, (0.2 - t) / 0.2) ** 2;
  const point = (t, v, sign) => {
    // v 0 = keel level, 1 = deck
    const y = -0.16 + v * (height + 0.16 + lift(t));
    const w = half(t) * (flare + (1 - flare) * v ** 0.8);
    const x = (t - 0.5) * L - rake * (1 - v) * t ** 5;
    return [x, y, sign * w];
  };
  const waterline = 0.19 / (height + 0.16);
  const bands = [[0, waterline, p.bottom], [waterline, waterline + 0.09, p.top], [waterline + 0.09, 0.86, side], [0.86, 1, side]];
  const ring = [];
  for (let i = 0; i <= N; i++) ring.push([(i / N) ** 0.9, 1]);
  for (let i = N; i >= 0; i--) ring.push([(i / N) ** 0.9, -1]);
  ring.push([0, 1]);
  for (const [a, b, color] of bands) {
    const pos = [];
    const index = [];
    ring.forEach(([t, s], i) => {
      pos.push(...point(t, a, s), ...point(t, b, s));
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    k.add(g, color);
  }
  // Rim in the colour of the hull, planks inside
  for (const [width, up, color] of [[1, 0, side], [0.8, 0.012, deck]]) {
    const pos = [];
    const index = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) ** 0.9;
      const [x0, y, w] = point(t, 1, 1);
      const x = x0 * (width === 1 ? 1 : 0.955);
      pos.push(x, y + up, w * width, x, y + up, -w * width);
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    k.add(g, color);
  }
  // Rivets in brass: the toy maker's signature
  for (let x = -L / 2 + 0.35; x < L / 2 - 0.5; x += 0.34) {
    const w = half(x / L + 0.5) * 0.985;
    for (const s of [1, -1]) k.ball(p.brass, 0.018, x, height * 0.62, s * w);
  }
  return half;
}

function turret(k, p, x, y, scale = 1, back = false, barrels = 2) {
  const s = scale;
  const dir = back ? -1 : 1;
  k.tube(p.dark, 0.13 * s, 0.14 * s, 0.05 * s, x, y + 0.02 * s);
  k.box(p.top, 0.26 * s, 0.11 * s, 0.24 * s, x - dir * 0.02 * s, y + 0.09 * s, 0, 0, 0.04);
  for (let i = 0; i < barrels; i++) {
    const z = (i - (barrels - 1) / 2) * 0.09 * s;
    k.tube(p.brass, 0.02 * s, 0.024 * s, 0.32 * s, x + dir * 0.24 * s, y + 0.1 * s, z, 0, Math.PI / 2, 8);
  }
}

function funnel(k, p, x, y, r, h, tilt = 0) {
  k.tube(p.accent, r, r * 1.08, h, x, y + h / 2, 0, 0, tilt);
  k.tube(p.top, r * 1.06, r * 1.06, h * 0.18, x - Math.sin(tilt) * h * 0.18, y + h * 0.66, 0, 0, tilt);
  k.tube(p.dark, r * 1.05, r * 1.05, h * 0.16, x - Math.sin(tilt) * h * 0.45, y + h * 0.95, 0, 0, tilt);
}

function mast(k, p, x, y, h, flag = true) {
  k.tube(p.brass, 0.012, 0.018, h, x, y + h / 2, 0, 0, 0, 6);
  k.tube(p.brass, 0.01, 0.01, 0.2, x, y + h * 0.72, 0, Math.PI / 2, 0, 6);
  if (flag) k.box(p.accent, 0.17, 0.1, 0.012, x - 0.09, y + h - 0.06, 0, 0, 0.004);
}

const BUILD = {
  carrier(k, p, len) {
    hull(k, p, len, 0.62, { height: 0.2, sheer: 0.03, bow: 0.34 });
    const L = len;
    const shape = new THREE.Shape();
    [[-L / 2 + 0.02, -0.3], [L / 2 - 0.42, -0.36], [L / 2 - 0.04, -0.16], [L / 2 - 0.04, 0.2], [L / 2 - 1.2, 0.24], [L / 2 - 1.7, 0.4], [-L / 2 + 0.7, 0.4], [-L / 2 + 0.02, 0.28]]
      .forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
    k.add(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 2 }), p.plate, 0, 0.33, 0, Math.PI / 2);
    const y = 0.355;
    for (let x = -L / 2 + 0.3; x < L / 2 - 0.3; x += 0.42) k.box(p.top, 0.24, 0.012, 0.035, x, y, 0.06, 0.03, 0.004);
    for (const z of [-0.12, 0.25]) k.box(p.top, L - 1.1, 0.012, 0.018, -0.2, y, z, 0.03, 0.004);
    k.box(p.accent, 0.05, 0.012, 0.44, -L / 2 + 0.32, y, 0.04, 0, 0.004);
    // Island on the starboard side
    k.box(p.top, 0.78, 0.2, 0.16, 0.42, y + 0.1, -0.25);
    k.box(p.accent, 0.8, 0.035, 0.17, 0.42, y + 0.15, -0.25);
    k.box(p.top, 0.34, 0.16, 0.14, 0.52, y + 0.26, -0.25);
    k.box(p.dark, 0.36, 0.04, 0.15, 0.52, y + 0.29, -0.25);
    funnel(k, p, 0.2, y + 0.18, 0.055, 0.17);
    mast(k, p, 0.5, y + 0.32, 0.3);
    // Little aeroplanes
    const planes = [[-L / 2 + 0.72, 0.13, 0.25], [-L / 2 + 1.25, 0.1, 0.1], [-0.35, 0.2, 0.0], [L / 2 - 0.75, 0.02, 0]];
    planes.forEach(([x, z, turn], i) => {
      const color = i % 2 ? p.brass : p.accent;
      k.add(new THREE.CapsuleGeometry(0.035, 0.2, 3, 8), color, x, y + 0.055, z, 0, turn, Math.PI / 2);
      k.box(color, 0.09, 0.016, 0.34, x + 0.03, y + 0.065, z, turn, 0.006);
      k.box(color, 0.05, 0.014, 0.13, x - 0.12, y + 0.07, z + Math.sin(turn) * 0.12, turn, 0.005);
      k.ball(p.top, 0.022, x + 0.14, y + 0.055, z - Math.sin(turn) * 0.14);
    });
    return { key: [-L / 2 + 0.2, y + 0.02, -0.16] };
  },
  battleship(k, p, len) {
    hull(k, p, len, 0.68, { height: 0.21, sheer: 0.09, bow: 0.5 });
    const y = 0.2;
    k.box(p.top, len * 0.42, 0.12, 0.42, -0.05, y + 0.06, 0, 0, 0.05);
    k.box(p.hull, len * 0.43, 0.025, 0.43, -0.05, y + 0.045, 0, 0, 0.01);
    turret(k, p, len / 2 - 0.98, y, 1.12, false, 3);
    if (len > 4) turret(k, p, len / 2 - 1.5, y + 0.12, 1.02, false, 3);
    turret(k, p, -len / 2 + 0.72, y, 1.12, true, 3);
    // Bridge tower
    const bx = len * 0.13;
    k.box(p.top, 0.36, 0.2, 0.32, bx, y + 0.22);
    k.box(p.top, 0.24, 0.18, 0.24, bx, y + 0.4);
    k.box(p.dark, 0.26, 0.05, 0.26, bx, y + 0.43, 0, 0, 0.01);
    k.box(p.brass, 0.1, 0.05, 0.36, bx, y + 0.52, 0, 0, 0.015);
    mast(k, p, bx - 0.05, y + 0.5, 0.3);
    funnel(k, p, -0.12, y + 0.1, 0.12, 0.36, 0.08);
    if (len > 4) funnel(k, p, -0.55, y + 0.1, 0.12, 0.34, 0.08);
    for (const s of [1, -1]) for (const x of [-0.55, -0.1, 0.35]) k.tube(p.brass, 0.016, 0.018, 0.14, x, y + 0.13, s * 0.25, s * Math.PI / 2.4, 0, 6);
    return { key: [-len / 2 + 0.24, y + 0.02, 0] };
  },
  cruiser(k, p, len) {
    hull(k, p, len, 0.56, { height: 0.2, sheer: 0.08, bow: 0.52 });
    const y = 0.19;
    k.box(p.top, len * 0.5, 0.13, 0.32, -0.12, y + 0.06, 0, 0, 0.05);
    // Portholes
    for (let x = -len * 0.25; x < len * 0.2; x += 0.2) for (const s of [1, -1]) k.ball(p.brass, 0.022, x - 0.05, y + 0.07, s * 0.16);
    k.box(p.top, 0.34, 0.16, 0.3, len * 0.13, y + 0.2);
    k.box(p.dark, 0.36, 0.05, 0.31, len * 0.13, y + 0.23, 0, 0, 0.01);
    turret(k, p, len / 2 - 0.85, y, 0.86);
    turret(k, p, -len / 2 + 0.56, y, 0.8, true);
    for (const x of len > 3 ? [0.12, -0.28, -0.68] : [0.02, -0.38]) funnel(k, p, x, y + 0.1, 0.082, 0.36, 0.2);
    // Lifeboats
    for (const s of [1, -1]) for (const x of [-0.25, 0.1]) k.add(new THREE.CapsuleGeometry(0.04, 0.14, 3, 8), p.accent, x - 0.15, y + 0.16, s * 0.2, 0, 0, Math.PI / 2);
    mast(k, p, len * 0.13 - 0.05, y + 0.27, 0.36);
    return { key: [-len / 2 + 0.2, y + 0.02, 0] };
  },
  destroyer(k, p, len) {
    hull(k, p, len, 0.44, { height: 0.17, sheer: 0.13, bow: 0.5, rake: 0.16, side: p.hull });
    const y = 0.16;
    k.box(p.top, 0.34, 0.14, 0.26, len * 0.1, y + 0.07, 0, 0, 0.04);
    k.box(p.dark, 0.2, 0.09, 0.22, len * 0.1 + 0.02, y + 0.18, 0, 0, 0.02);
    k.box(p.top, 0.24, 0.03, 0.26, len * 0.1 + 0.02, y + 0.24, 0, 0, 0.01);
    funnel(k, p, len * 0.1 - 0.34, y, 0.09, 0.32, 0.16);
    if (len > 2) {
      funnel(k, p, len * 0.1 - 0.7, y, 0.09, 0.3, 0.16);
      turret(k, p, -len / 2 + 0.6, y, 0.66, true, 1);
    }
    turret(k, p, len / 2 - 0.62, y + 0.02, 0.7, false, 1);
    // Depth charges at the stern
    for (const s of [1, -1]) for (const i of [0, 1]) k.tube(p.brass, 0.034, 0.034, 0.07, -len / 2 + 0.2 + i * 0.09, y + 0.04, s * 0.11, Math.PI / 2, 0, 10);
    mast(k, p, len * 0.1 - 0.12, y + 0.2, 0.32);
    return { key: [-len / 2 + 0.36, y + 0.02, 0] };
  },
  submarine(k, p, len) {
    const L = len - 0.06;
    const body = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const r = 0.225 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** (t > 0.5 ? 3.2 : 2.2)));
      body.push(new THREE.Vector2(Math.max(0.001, r), (t - 0.5) * L));
    }
    k.add(new THREE.LatheGeometry(body, 20), p.hull, 0, 0.02, 0, 0, 0, -Math.PI / 2);
    // White belt and brass hoops of the tin body
    for (const x of [-L * 0.3, L * 0.3]) k.add(new THREE.TorusGeometry(0.212, 0.016, 6, 20), p.brass, x, 0.02, 0, 0, Math.PI / 2);
    k.box(p.deck, L * 0.72, 0.03, 0.17, 0, 0.235, 0, 0, 0.01);
    k.tube(p.top, 0.12, 0.14, 0.2, 0.06, 0.34);
    k.tube(p.top, 0.1, 0.12, 0.2, -0.07, 0.34);
    k.tube(p.accent, 0.127, 0.13, 0.04, 0.06, 0.38);
    k.tube(p.brass, 0.014, 0.014, 0.24, 0.05, 0.53, 0, 0, 0, 8);
    k.tube(p.brass, 0.018, 0.018, 0.08, 0.08, 0.64, 0, 0, Math.PI / 2, 8);
    k.tube(p.brass, 0.01, 0.01, 0.18, -0.05, 0.5, 0.03, 0, 0, 6);
    k.tube(p.brass, 0.016, 0.02, 0.22, 0.42, 0.3, 0, 0, Math.PI / 2 - 0.12, 8);
    k.box(p.accent, 0.16, 0.02, 0.5, -L / 2 + 0.2, 0.03, 0, 0, 0.008);
    k.box(p.accent, 0.16, 0.36, 0.02, -L / 2 + 0.18, 0.06, 0, 0, 0.008);
    for (let i = 0; i < 3; i++) k.box(p.brass, 0.02, 0.2, 0.05, -L / 2 + 0.0, 0.02, 0, 0, 0.008);
    return { key: [-L * 0.27, 0.26, 0] };
  },
};

function keyGeometry() {
  const k = kit();
  k.tube(0xe0a83a, 0.024, 0.024, 0.16, 0, 0.08, 0, 0, 0, 8);
  for (const s of [1, -1]) k.add(new THREE.TorusGeometry(0.075, 0.024, 8, 16), 0xe0a83a, s * 0.095, 0.17, 0, Math.PI / 2);
  return k.merge();
}

/** Shares geometries between all ships of a game. */
export function createShipyard() {
  const cache = new Map();
  let key = null;
  const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.28, side: THREE.DoubleSide });
  const brass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.75 });
  return {
    /** Group with userData { key, body, kind, len } */
    build(kind, len, palette = 'own') {
      const id = `${kind}${len}${palette}`;
      if (!cache.has(id)) {
        const k = kit();
        const extra = BUILD[kind](k, PALETTES[palette], len - 0.14);
        // A little broader than life, so that every ship reads well from above
        cache.set(id, { geometry: k.merge().scale(1, 1.15, 1.24), key: [extra.key[0], extra.key[1] * 1.15, extra.key[2] * 1.24] });
      }
      key ??= keyGeometry();
      const plan = cache.get(id);
      const body = new THREE.Mesh(plan.geometry, material());
      body.castShadow = true;
      body.receiveShadow = true;
      const crank = new THREE.Mesh(key, brass);
      crank.position.set(...plan.key);
      const group = new THREE.Group();
      group.add(body, crank);
      group.userData = { body, crank, kind, len };
      return group;
    },
    destroy() {
      for (const { geometry } of cache.values()) geometry.dispose();
      key?.dispose();
      brass.dispose();
    },
  };
}

/** Side view for lists and buttons, drawn with the same proportions as the models. */
export function silhouette(kind, len) {
  const w = len * 20;
  const m = w / 2;
  const hullPath = `M2 15H${w - 1}l-7 8H6z`;
  const parts = {
    carrier: `M1 13H${w - 1}l-8 10H7zM${m + 4} 13V7h6V3h8v10z`,
    battleship: `${hullPath}M${m - 14} 15v-4h34v4zM${m + 4} 11V3h8v8zM${m - 9} 11V5h7v6zM${w - 20} 15v-4h7l9-2v2l-6 2v2zM18 15v-4h-7L4 9v2l5 2v2z`,
    cruiser: `${hullPath}M${m - 14} 15v-4h26v4zM${m + 3} 11V6h8v5zM${m - 11} 11l-1-7h5l1 7zM${m - 3} 11l-1-7h5l1 7zM${w - 17} 15v-3h5l7-2v2l-6 1v2z`,
    destroyer: `M2 16H${w - 8}L${w - 1} 12l-6 11H6zM${m} 16v-7h8v7zM${m - 9} 16l-1-9h5l1 9z`,
    submarine: `M2 18q2-5 12-5H${w - 14}q10 0 12 5-2 5-12 5H14Q4 23 2 18zM${m - 4} 13V6h3V2h2v4h5v7z`,
  };
  return `<svg viewBox="0 0 ${w} 25" width="${w}" height="25" aria-hidden="true"><path fill="currentColor" d="${parts[kind]}"/></svg>`;
}
