// Neon Drift: everything three-dimensional. The road streams past in recycled 40 m chunks, so memory never grows.
import { THREE, createStage, canvasTexture, disposeTree } from '../three-kit.js';
import { DS, ROAD_HALF, BARRIER, CUT_HALF, CUT_BARRIER, rng } from './track.js';
import * as M from './models.js';

const { C } = M;
const CHUNK = 40;
const ROWS = CHUNK / DS + 1;
const TROWS = CHUNK / 4 + 1;
const COLS = [-130, -86, -58, -40, -28, -20, -14.5, -11.5, -8.6, 8.6, 11.5, 14.5, 20, 28, 40, 58, 86, 130];
const ROADX = [-9.3, -9.1, -8.05, 0, 8.05, 9.1, 9.3];
const ROADY = [-0.1, 0.1, 0.02, 0.02, 0.02, 0.1, -0.1];
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const wave = (x, z) => Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.063) * 0.6 + Math.sin(x * 0.023 - z * 0.031) * 0.4;

/* Look of the five regions. ground = [near road, middle, far/high] */
const LOOK = {
  coast: { top: '#ee6a22', mid: '#f88f35', low: '#ffc06a', fog: '#ffbd70', sunColor: '#ffe0a8', sun: 3.0, skyLight: '#ffd9ae', groundLight: '#b5563a', ambient: 1.25, road: '#5a2c9c', ground: ['#f7b65f', '#f0a04a', '#d9722f'], hills: ['#5b2496', '#8a3a93'], disc: '#ffd23f', water: '#7b3aa8', rail: 'coast' },
  canyon: { top: '#f2a01f', mid: '#f9b93f', low: '#ffdc8a', fog: '#ffd384', sunColor: '#fff0c4', sun: 3.3, skyLight: '#ffe7b8', groundLight: '#c2491f', ambient: 1.2, road: '#6a3a8e', ground: ['#ee9a4c', '#df7434', '#b8431f'], hills: ['#a83a24', '#d9622b'], disc: '#fff3b8', water: null, rail: 'canyon' },
  town: { top: '#341468', mid: '#6b2a86', low: '#d65a72', fog: '#a8487f', sunColor: '#ffc9a0', sun: 1.7, skyLight: '#d3a0ff', groundLight: '#8a3a6a', ambient: 1.7, road: '#7a5aa8', ground: ['#a07ab8', '#8a5fa6', '#5d3585'], hills: ['#3c1870', '#7c2f7e'], disc: '#fff0c9', water: null, rail: 'town' },
  snow: { top: '#f39a6b', mid: '#ffc199', low: '#ffe5cb', fog: '#ffe2cc', sunColor: '#fff0dc', sun: 2.5, skyLight: '#fff0ea', groundLight: '#c6a4dc', ambient: 1.35, road: '#8468b8', ground: ['#fff6ee', '#fbeae6', '#e6d2ee'], hills: ['#7a52b0', '#c19ad2'], disc: '#fff7dc', water: null, rail: 'snow' },
  fair: { top: '#d23f6b', mid: '#f2705a', low: '#ffb56b', fog: '#f99a68', sunColor: '#ffdcae', sun: 2.6, skyLight: '#ffcfc4', groundLight: '#8e3a78', ambient: 1.4, road: '#57309a', ground: ['#efb878', '#dd9860', '#b9693f'], hills: ['#4a1d8f', '#a13a80'], disc: '#ffe07a', water: '#5a2f9e', rail: 'fair' },
};

/* Scenery per 40 m chunk: n = how many, d = distance range from the centre line, side -1 left / 1 right / 0 both,
   face = turned to the road, row = evenly spaced instead of scattered, clear = free radius it needs */
const SCENE = {
  coast: [
    { key: 'palm', n: 4, d: [15, 30], side: 0, size: [0.9, 1.35], clear: 3 }, { key: 'bush', n: 6, d: [14.6, 40], side: 0, size: [0.8, 1.7], clear: 2 },
    { key: 'hut', n: 2, d: [17, 21], side: -1, size: [1, 1.2], face: true, row: true, clear: 3 }, { key: 'parasol', n: 3, d: [20, 30], side: -1, size: [1, 1.2], clear: 3 },
    { key: 'lighthouse', n: 1, d: [34, 42], side: 1, size: [1.1, 1.4], chance: 0.13, clear: 8 }, { key: 'boat', n: 2, d: [60, 110], side: -1, size: [1.2, 2], water: true, clear: 20 },
  ],
  canyon: [
    { key: 'cactus', n: 5, d: [14.8, 26], side: 0, size: [0.8, 1.5], clear: 3 }, { key: 'rock', n: 7, d: [14.6, 34], side: 0, size: [0.7, 1.9], clear: 3 },
    { key: 'mesa', n: 1, d: [50, 95], side: 0, size: [0.8, 1.5], chance: 0.8, clear: 26 }, { key: 'arch', n: 1, d: [0, 0], side: 1, size: [1, 1], chance: 0.16, over: true, clear: 0 }, { key: 'skull', n: 1, d: [16, 22], side: 0, size: [1, 1.7], chance: 0.35, face: true, clear: 3 },
  ],
  town: [
    { key: 'houseA', n: 3, d: [20, 20.6], side: 0, size: [1, 1.1], face: true, row: true, clear: 6, mix: ['houseA', 'houseB', 'houseC'] }, { key: 'houseB', n: 3, d: [20, 20.6], side: 0, size: [1, 1.1], face: true, row: true, clear: 6, mixed: 1 }, { key: 'houseC', n: 3, d: [20, 20.6], side: 0, size: [1, 1.1], face: true, row: true, clear: 6, mixed: 2 },
    { key: 'lantern', n: 4, d: [11.6, 11.6], side: 0, size: [1.25, 1.25], face: true, row: true, clear: 0, rail: true }, { key: 'barrel', n: 3, d: [14.2, 15.4], side: 0, size: [0.9, 1.2], clear: 1 }, { key: 'tower', n: 1, d: [42, 60], side: 0, size: [1, 1.3], chance: 0.35, face: true, clear: 12 },
  ],
  snow: [
    { key: 'fir', n: 14, d: [15, 58], side: 0, size: [0.8, 1.8], clear: 3 }, { key: 'cabin', n: 1, d: [22, 30], side: 0, size: [1, 1.2], chance: 0.4, face: true, clear: 7 }, { key: 'snowman', n: 1, d: [15, 17], side: 0, size: [0.9, 1.3], chance: 0.45, face: true, clear: 2 },
  ],
  fair: [
    { key: 'container', n: 2, d: [19, 24], side: -1, size: [1, 1], row: true, clear: 6 }, { key: 'tent', n: 1, d: [20, 26], side: 1, size: [1, 1.4], row: true, chance: 0.85, clear: 7 }, { key: 'balloon', n: 3, d: [14.8, 18], side: 1, size: [0.9, 1.4], clear: 2 },
    { key: 'bulbs', n: 3, d: [13.4, 13.4], side: 0, size: [1, 1], face: true, row: true, along: true, clear: 0, rail: true }, { key: 'crane', n: 1, d: [36, 42], side: -1, size: [1, 1.3], chance: 0.22, face: true, clear: 10 }, { key: 'palm', n: 2, d: [30, 50], side: 1, size: [1, 1.3], clear: 3 },
  ],
};

function grain(size, base, spread, dots) {
  return (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const r = rng(size);
    for (let i = 0; i < dots; i++) {
      const v = 255 - Math.floor(r() * spread);
      g.fillStyle = `rgba(${v},${v},${v},0.55)`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2.2, 1 + r() * 2.2);
    }
  };
}

/** Road surface over 8 m: flocked asphalt (tinted by the material), cream dashes, red and cream kerbs. */
function roadTexture(tint) {
  return canvasTexture(512, 512, (g, w, h) => {
    grain(7, '#ffffff', 70, 9000)(g, w, h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    // Slightly polished wheel tracks
    for (const x of [-6, -2.3, 2.3, 6]) {
      const px = (x / 18.6 + 0.5) * w;
      const shade = g.createLinearGradient(px - 40, 0, px + 40, 0);
      shade.addColorStop(0, 'rgba(255,255,255,0)');
      shade.addColorStop(0.5, 'rgba(255,255,255,0.07)');
      shade.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = shade;
      g.fillRect(px - 40, 0, 80, h);
    }
    const line = (x, wide, from, to) => {
      g.fillStyle = '#fff0d8';
      g.fillRect((x / 18.6 + 0.5) * w - wide / 2, from * h, wide, (to - from) * h);
    };
    line(0, 8, 0, 0.5);
    line(-4.15, 4, 0.1, 0.3);
    line(4.15, 4, 0.1, 0.3);
    const edge = (8.05 / 18.6) * w;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#fff0d8' : '#e0412a';
      g.fillRect(0, (i * h) / 4, w / 2 - edge, h / 4);
      g.fillRect(w / 2 + edge, (i * h) / 4, w / 2 - edge, h / 4);
    }
  });
}

export function createWorld(container, { calm }) {
  const stage = createStage(container, { background: '#ffb964', fov: 62, continuous: true, environment: 0.32, maxDpr: 1.75 });
  const { scene, camera, renderer } = stage;
  renderer.toneMapping = THREE.NeutralToneMapping;
  camera.near = 0.3;
  camera.far = 620;
  scene.fog = new THREE.Fog('#ffbd70', 90, 300);
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const mat = new THREE.Matrix4();
  const colour = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const a = {};
  const b = {};
  const near = { lat: 0, side: 1, y: 0, s: 0, cut: 99 };

  /* ---- Light ---- */
  const sun = new THREE.DirectionalLight('#fff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 190 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 3;
  const sky = new THREE.HemisphereLight('#fff', '#a55', 1);
  scene.add(sun, sun.target, sky);

  /* ---- Sky: dome, paper hills, sun cut into three slices ---- */
  const backdrop = new THREE.Group();
  scene.add(backdrop);
  const domeGeo = new THREE.SphereGeometry(560, 24, 14, 0, TAU, 0, Math.PI * 0.62);
  domeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(domeGeo.attributes.position.count * 3), 3));
  const flat = (opts) => new THREE.MeshBasicMaterial({ fog: false, ...opts });
  const dome = new THREE.Mesh(domeGeo, flat({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  dome.renderOrder = -10;
  backdrop.add(dome);
  const discMat = flat({ color: '#ffd23f' });
  const disc = new THREE.Group();
  const R = 74;
  for (const [y0, y1] of [[0.02, 0.32], [0.37, 0.64], [0.69, 0.95]]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const y = lerp(y0, y1, i / 8); pts.push(new THREE.Vector2(Math.sqrt(1 - y * y) * R, y * R)); }
    for (let i = 8; i >= 0; i--) { const y = lerp(y0, y1, i / 8); pts.push(new THREE.Vector2(-Math.sqrt(1 - y * y) * R, y * R)); }
    disc.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), discMat));
  }
  disc.position.set(60, 16, -520);
  backdrop.add(disc);
  const hillMats = [flat({ color: '#5b2496' }), flat({ color: '#8a3a93' })];
  const hills = hillMats.map((material, layer) => {
    const radius = layer ? 500 : 440;
    const n = 180;
    const pos = [];
    const r = rng(41 + layer);
    const tops = Array.from({ length: 46 }, () => 14 + r() * (layer ? 74 : 44));
    const top = (i) => { const f = ((i / n) * 46) % 46; const j = Math.floor(f); return lerp(tops[j], tops[(j + 1) % 46], f - j); };
    for (let i = 0; i < n; i++) {
      const p0 = (i / n) * TAU;
      const p1 = ((i + 1) / n) * TAU;
      const A0 = [Math.cos(p0) * radius, Math.sin(p0) * radius];
      const A1 = [Math.cos(p1) * radius, Math.sin(p1) * radius];
      pos.push(A0[0], -60, A0[1], A1[0], -60, A1[1], A1[0], top(i + 1), A1[1], A0[0], -60, A0[1], A1[0], top(i + 1), A1[1], A0[0], top(i), A0[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(g, material);
    mesh.renderOrder = -5 - layer;
    backdrop.add(mesh);
    return mesh;
  });
  hills[0].frustumCulled = hills[1].frustumCulled = false;
  const starPos = [];
  const sr = rng(9);
  for (let i = 0; i < 160; i++) { const t = sr() * TAU; const h = 0.22 + sr() * 0.75; const c = Math.sqrt(1 - h * h); starPos.push(Math.cos(t) * c * 540, h * 540, Math.sin(t) * c * 540); }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffe9b8', size: 3.4, sizeAttenuation: false, fog: false, transparent: true }));
  backdrop.add(stars);

  /* ---- Materials ---- */
  const groundTex = canvasTexture(256, 256, grain(3, '#ffffff', 62, 5200));
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTex, roughness: 1, envMapIntensity: 0.4 });
  const roadMats = {};
  for (const key of Object.keys(LOOK)) {
    const t = roadTexture(LOOK[key].road);
    t.wrapT = THREE.RepeatWrapping;
    roadMats[key] = new THREE.MeshStandardMaterial({ map: t, roughness: key === 'snow' ? 0.55 : 0.82 });
  }
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.04, envMapIntensity: 1.2 });
  const lacquer = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.14, envMapIntensity: 1.7 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#7b3aa8', roughness: 0.28, metalness: 0.1, envMapIntensity: 2 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), waterMat);
  water.position.y = -7;
  water.receiveShadow = false;
  scene.add(water);

  /* ---- Chunks ---- */
  let road = null;
  let regionAt = null;
  let slots = [];
  let count = 9;

  /** Closest road (or shortcut) to a world point; the landscape height depends on it, so bends never collide with hills. */
  function nearest(x, z, s) {
    let best = Infinity;
    let at = 0;
    const from = Math.max(0, Math.floor((s - 190) / DS));
    const to = Math.min(road.n - 1, Math.ceil((s + 230) / DS));
    for (let i = from; i <= to; i += 4) {
      const j = i & road.mask;
      const dx = x - road.x[j];
      const dz = z - road.z[j];
      const d = dx * dx + dz * dz;
      if (d < best) { best = d; at = i; }
    }
    const j = at & road.mask;
    const dx = x - road.x[j];
    const dz = z - road.z[j];
    const cos = Math.cos(road.th[j]);
    const sin = Math.sin(road.th[j]);
    const lon = clamp(dx * sin - dz * cos, -6, 6);
    const lat = dx * cos + dz * sin;
    const next = (at + 1) & road.mask;
    near.lat = Math.max(Math.abs(lat), Math.sqrt(Math.max(0, best - lon * lon)) * 0.98);
    near.side = lat < 0 ? -1 : 1;
    near.y = road.y[j] + ((road.y[next] - road.y[j]) / DS) * lon;
    near.s = at * DS;
    near.cut = 99;
    for (const cut of road.cuts) {
      if (s > cut.s1 + 60 || s < cut.s0 - 60) continue;
      for (let i = 0; i < cut.n; i += 3) near.cut = Math.min(near.cut, Math.hypot(x - cut.x[i], z - cut.z[i]));
    }
    return near;
  }

  function shape(region, g, side, y, x, z) {
    // g = metres beyond the verge
    const n = wave(x, z);
    if (region === 'coast') return side < 0 ? lerp(y, -9, smooth(g / 34)) : y + smooth(g / 55) * (17 + n * 9);
    if (region === 'canyon') {
      const h = smooth((g - 5) / 34) * (24 + n * 12);
      return y + lerp(h, Math.round(h / 5) * 5, 0.7);
    }
    if (region === 'town') return y + smooth((g - 30) / 60) * 6;
    if (region === 'snow') return side < 0 ? y + smooth(g / 46) * (24 + n * 9) : y - smooth(g / 40) * (13 + n * 4);
    return side < 0 ? lerp(y, -9, smooth((g - 22) / 4)) : y + smooth((g - 30) / 60) * 5;
  }

  function groundAt(x, z, s) {
    const n = nearest(x, z, s);
    const g = Math.max(0, Math.min(n.lat - 13.2, n.cut - 7));
    const region = regionAt(n.s);
    let y = shape(region, g, n.side, n.y, x, z);
    // Soften the seam between two regions
    const other = regionAt(n.s + 30) !== region ? regionAt(n.s + 30) : regionAt(n.s - 30) !== region ? regionAt(n.s - 30) : null;
    if (other) {
      let edge = 30;
      for (let q = 6; q < 30; q += 6) if (regionAt(n.s + q) !== region || regionAt(n.s - q) !== region) { edge = q; break; }
      y = lerp(shape(other, g, n.side, n.y, x, z), y, 0.5 + edge / 60);
    }
    near.g = g;
    near.region = region;
    return y;
  }

  /** Height of the drawn landscape: straight lines between the mesh columns, so nothing floats on slopes. */
  function landAt(s, d) {
    let c = 0;
    while (c < COLS.length - 2 && COLS[c + 1] < d) c += 1;
    road.at(s, b);
    const cos = Math.cos(b.th);
    const sin = Math.sin(b.th);
    const y0 = groundAt(b.x + cos * COLS[c], b.z + sin * COLS[c], s);
    const y1 = groundAt(b.x + cos * COLS[c + 1], b.z + sin * COLS[c + 1], s);
    return lerp(y0, y1, (d - COLS[c]) / (COLS[c + 1] - COLS[c]));
  }

  const tones = Object.fromEntries(Object.entries(LOOK).map(([k, l]) => [k, l.ground.map((c) => new THREE.Color(c))]));
  const roadIndex = [];
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < ROADX.length - 1; c++) { const i = r * ROADX.length + c; roadIndex.push(i, i + 1, i + ROADX.length, i + 1, i + ROADX.length + 1, i + ROADX.length); }
  const landIndex = [];
  for (let r = 0; r < TROWS - 1; r++) for (let c = 0; c < COLS.length - 1; c++) { const i = r * COLS.length + c; landIndex.push(i, i + 1, i + COLS.length, i + 1, i + COLS.length + 1, i + COLS.length); }

  function makeSlot(index) {
    const make = (n, index2, material, tinted) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      if (tinted) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setIndex(index2);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 150);
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };
    return { index, at: -1, road: make(ROWS * ROADX.length, roadIndex, roadMats.coast, false), land: make(TROWS * COLS.length, landIndex, groundMat, true) };
  }

  /* ---- Instanced scenery: every chunk slot owns a fixed range in each pool ---- */
  const pools = new Map();
  function pool(name, per, build, cast = true) {
    let entry = pools.get(name);
    if (entry) return entry;
    const { body, glow, light } = build();
    const meshes = [[body, paint], [glow, glowMat], [light, lightMat]].filter(([g]) => g).map(([g, material], i) => {
      const mesh = new THREE.InstancedMesh(g, material, per * count);
      mesh.frustumCulled = false;
      mesh.castShadow = cast && !i;
      mesh.receiveShadow = !i;
      if (material === lightMat) mesh.renderOrder = 2;
      for (let k = 0; k < per * count; k++) mesh.setMatrixAt(k, zero);
      scene.add(mesh);
      return mesh;
    });
    entry = { per, meshes, used: new Int16Array(count) };
    pools.set(name, entry);
    return entry;
  }
  function put(entry, slot, i, x, y, z, yaw, sx, sy = sx, sz = sx, pitch = 0) {
    if (i >= entry.per) return;
    mat.compose(v.set(x, y, z), quat.setFromEuler(euler.set(pitch, yaw, 0)), v2.set(sx, sy, sz));
    for (const mesh of entry.meshes) mesh.setMatrixAt(slot * entry.per + i, mat);
  }
  function close(entry, slot, used) {
    for (let i = used; i < Math.max(entry.used[slot], used); i++) if (i < entry.per) for (const mesh of entry.meshes) mesh.setMatrixAt(slot * entry.per + i, zero);
    const changed = used || entry.used[slot];
    entry.used[slot] = Math.min(used, entry.per);
    let any = 0;
    for (const n of entry.used) any += n;
    for (const mesh of entry.meshes) {
      mesh.visible = any > 0;
      if (changed) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function fill(slot, at) {
    slot.at = at;
    const s0 = at * CHUNK;
    const region = regionAt(s0 + CHUNK / 2);
    slot.region = region;
    road.ensure(s0 + CHUNK + 240);
    road.at(s0 + CHUNK / 2, a);
    const ox = a.x;
    const oy = a.y;
    const oz = a.z;

    // Road
    const g = slot.road.geometry;
    let P = g.attributes.position.array;
    let N = g.attributes.normal.array;
    let U = g.attributes.uv.array;
    for (let r = 0; r < ROWS; r++) {
      road.at(s0 + r * DS, a);
      const cos = Math.cos(a.th);
      const sin = Math.sin(a.th);
      const f = 1 / Math.hypot(1, a.slope);
      for (let c = 0; c < ROADX.length; c++) {
        const i = r * ROADX.length + c;
        P[i * 3] = a.x + cos * ROADX[c] - ox;
        P[i * 3 + 1] = a.y + ROADY[c] - oy;
        P[i * 3 + 2] = a.z + sin * ROADX[c] - oz;
        N[i * 3] = -sin * a.slope * f;
        N[i * 3 + 1] = f;
        N[i * 3 + 2] = cos * a.slope * f;
        U[i * 2] = ROADX[c] / 18.6 + 0.5;
        U[i * 2 + 1] = (s0 + r * DS) / 8 - at * 5;
      }
    }
    for (const key of ['position', 'normal', 'uv']) g.attributes[key].needsUpdate = true;
    slot.road.material = roadMats[region];
    slot.road.position.set(ox, oy, oz);

    // Landscape
    const land = slot.land.geometry;
    P = land.attributes.position.array;
    U = land.attributes.uv.array;
    const K = land.attributes.color.array;
    for (let r = 0; r < TROWS; r++) {
      road.at(s0 + r * 4, a);
      const cos = Math.cos(a.th);
      const sin = Math.sin(a.th);
      for (let c = 0; c < COLS.length; c++) {
        let d = COLS[c];
        if (Math.abs(a.k) > 1e-4 && d * a.k > 0.86) d = 0.86 / a.k; // never fold over the centre of a bend
        const x = a.x + cos * d;
        const z = a.z + sin * d;
        let y = Math.abs(d) < 9 ? a.y - 0.16 : groundAt(x, z, s0 + r * 4) - 0.14;
        if (Math.abs(d) < 9) { near.g = 0; near.region = regionAt(s0 + r * 4); near.y = a.y; }
        const i = r * COLS.length + c;
        P[i * 3] = x - ox;
        P[i * 3 + 1] = y - oy;
        P[i * 3 + 2] = z - oz;
        U[i * 2] = x / 7;
        U[i * 2 + 1] = z / 7;
        const tone = tones[near.region];
        const high = clamp(Math.abs(y - near.y) / 18, 0, 1);
        colour.copy(tone[0]).lerp(tone[1], clamp(near.g / 22 + wave(x * 3, z * 3) * 0.3, 0, 1)).lerp(tone[2], high);
        if (near.region === 'canyon' && Math.round((y - near.y) / 5) % 2) colour.multiplyScalar(1.12);
        colour.multiplyScalar(0.94 + hash(Math.round(x), Math.round(z)) * 0.12);
        colour.toArray(K, i * 3);
      }
    }
    // Normals from neighbours; rows share the outer edges closely enough
    N = land.attributes.normal.array;
    const W = COLS.length;
    for (let r = 0; r < TROWS; r++) for (let c = 0; c < W; c++) {
      const i = r * W + c;
      const l = (c ? i - 1 : i) * 3;
      const rr = (c < W - 1 ? i + 1 : i) * 3;
      const u = (r ? i - W : i) * 3;
      const d = (r < TROWS - 1 ? i + W : i) * 3;
      const ax = P[rr] - P[l]; const ay = P[rr + 1] - P[l + 1]; const az = P[rr + 2] - P[l + 2];
      const bx = P[d] - P[u]; const by = P[d + 1] - P[u + 1]; const bz = P[d + 2] - P[u + 2];
      let nx = ay * bz - az * by; let ny = az * bx - ax * bz; let nz = ax * by - ay * bx;
      const len = Math.hypot(nx, ny, nz) || 1;
      if (len < 1e-3 || ny / len < 0.05) { nx = 0; ny = len; nz = 0; }
      N[i * 3] = nx / len; N[i * 3 + 1] = ny / len; N[i * 3 + 2] = nz / len;
    }
    for (const key of ['position', 'normal', 'uv', 'color']) land.attributes[key].needsUpdate = true;
    slot.land.position.set(ox, oy, oz);

    dress(slot, s0, region);
  }

  function dress(slot, s0, region) {
    const rand = rng(slot.at * 7717 + 13);
    // Guard rails
    for (const key of Object.keys(M.RAILS)) {
      const entry = pools.get(`rail-${key}`) ?? (key === LOOK[region].rail ? pool(`rail-${key}`, 20, () => ({ body: M.RAILS[key]() })) : null);
      if (!entry) continue;
      let used = 0;
      if (key === LOOK[region].rail) for (let i = 0; i < 10; i++) {
        const s = s0 + i * 4 + 2;
        road.at(s, a);
        for (const side of [-1, 1]) {
          if (road.barrierOpen(s, side) || road.barrierOpen(s + 2, side)) continue;
          const d = side * (BARRIER + 0.3);
          put(entry, slot.index, used++, a.x + Math.cos(a.th) * d, a.y, a.z + Math.sin(a.th) * d, -a.th + (side < 0 ? Math.PI : 0), 1, 1, 1 - d * a.k + 0.02, side < 0 ? -Math.atan(a.slope) : Math.atan(a.slope));
        }
      }
      close(entry, slot.index, used);
    }
    // Warning boards in sharp bends
    const boards = pool('chevron', 6, () => ({ body: M.chevronModel() }));
    let used = 0;
    for (let i = 0; i < 3; i++) {
      const s = s0 + i * 13 + 5;
      road.at(s, a);
      if (Math.abs(a.k) < 1 / 58) continue;
      const side = a.k > 0 ? -1 : 1;
      const d = side * (BARRIER + 1.5);
      if (road.barrierOpen(s, side)) continue;
      put(boards, slot.index, used++, a.x + Math.cos(a.th) * d, a.y + 0.5, a.z + Math.sin(a.th) * d, -a.th + side * -0.5 + (side < 0 ? 0 : Math.PI) * 0, a.k > 0 ? 1.25 : -1.25, 1.25, 1.25);
    }
    close(boards, slot.index, used);
    // Scenery
    const wanted = SCENE[region];
    for (const [name, entry] of pools) if (name.startsWith('prop-') && !wanted.some((w) => `prop-${w.key}` === name)) close(entry, slot.index, 0);
    const turn = Math.floor(rand() * 3);
    for (const w of wanted) {
      const both = w.side === 0;
      const entry = pool(`prop-${w.key}`, w.n * (both && w.row ? 2 : 1) + 1, M.PROPS[w.key], !w.over);
      let n = 0;
      const group = w.mix || w.mixed;
      const total = w.row && both ? w.n * 2 : w.n;
      for (let i = 0; i < total; i++) {
        const lot = rand();
        if (w.chance && lot > w.chance) continue;
        const side = both ? (w.row ? (i % 2 ? 1 : -1) : rand() < 0.5 ? -1 : 1) : w.side;
        const spot = w.row ? (Math.floor(i / (both ? 2 : 1)) + 0.5) / w.n : rand();
        if (group && (Math.floor(i / 2) + turn + (side > 0 ? 1 : 0)) % 3 !== (w.mixed || 0)) continue;
        const s = s0 + spot * CHUNK;
        road.at(s, a);
        const d = lerp(w.d[0], w.d[1], rand()) * side;
        const size = lerp(w.size[0], w.size[1], rand());
        if (d * a.k > 0.8) continue;
        const x = a.x + Math.cos(a.th) * d;
        const z = a.z + Math.sin(a.th) * d;
        if (w.rail && road.barrierOpen(s, side)) continue;
        let y = landAt(s, d);
        nearest(x, z, s);
        if (!w.over && !w.rail && (near.lat < 13.4 + w.clear * 0.8 && near.lat < Math.abs(d) - 0.8 || near.cut < 6 + w.clear)) continue;
        if (w.over && (Math.abs(a.k) > 0.004 || near.cut < 30)) continue;
        if (w.water) y = -6.9;
        const yaw = w.face ? -a.th + (w.along ? (side < 0 ? 0 : Math.PI) : w.key === 'lantern' ? (side < 0 ? Math.PI : 0) : side < 0 ? Math.PI / 2 : -Math.PI / 2) : w.over || w.row ? -a.th : rand() * TAU;
        put(entry, slot.index, n++, x, y - (w.face || w.over ? 0 : 0.1), z, yaw, size);
      }
      close(entry, slot.index, n);
    }
  }

  /* ---- Shortcuts, ramps, gates ---- */
  const dirtMat = new THREE.MeshStandardMaterial({ map: canvasTexture(128, 256, (g, w, h) => {
    grain(5, '#d98c45', 90, 2600)(g, w, h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#e8a763';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(96,40,40,0.38)';
    g.fillRect(w * 0.26, 0, w * 0.13, h);
    g.fillRect(w * 0.61, 0, w * 0.13, h);
  }), roughness: 1 });
  dirtMat.map.wrapT = THREE.RepeatWrapping;
  const cutViews = [0, 1].map(() => {
    const g = new THREE.BufferGeometry();
    const n = 200;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 4), 2));
    const index = [];
    for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, dirtMat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    const cones = new THREE.InstancedMesh(M.cutCone(), paint, 110);
    cones.frustumCulled = false;
    cones.castShadow = true;
    cones.visible = false;
    const sign = new THREE.Mesh(M.signModel(), paint);
    sign.castShadow = true;
    sign.visible = false;
    scene.add(mesh, cones, sign);
    return { cut: null, mesh, cones, sign };
  });
  function showCut(view, cut) {
    view.cut = cut;
    view.mesh.visible = view.cones.visible = view.sign.visible = Boolean(cut);
    if (!cut) return;
    const g = view.mesh.geometry;
    const P = g.attributes.position.array;
    const N = g.attributes.normal.array;
    const U = g.attributes.uv.array;
    const n = Math.min(200, cut.n);
    for (let i = 0; i < n; i++) for (const side of [0, 1]) {
      const d = side ? CUT_HALF + 0.6 : -CUT_HALF - 0.6;
      const j = (i * 2 + side) * 3;
      P[j] = cut.x[i] + Math.cos(cut.th[i]) * d;
      P[j + 1] = cut.y[i] - 0.05;
      P[j + 2] = cut.z[i] + Math.sin(cut.th[i]) * d;
      N[j] = 0; N[j + 1] = 1; N[j + 2] = 0;
      U[(i * 2 + side) * 2] = side;
      U[(i * 2 + side) * 2 + 1] = (i * DS) / 9;
    }
    g.setDrawRange(0, (n - 1) * 6);
    for (const key of ['position', 'normal', 'uv']) g.attributes[key].needsUpdate = true;
    let used = 0;
    for (let s = 0; s < cut.length && used < 108; s += 4.4) for (const side of [-1, 1]) {
      cut.at(s, a);
      const d = side * (CUT_BARRIER + 0.35);
      const x = a.x + Math.cos(a.th) * d;
      const z = a.z + Math.sin(a.th) * d;
      road.project(x, z, Math.floor(cut.s0 / DS) - 4, Math.floor(cut.s1 / DS) + 4, b);
      if (b.dist < BARRIER + 0.8) continue;
      mat.compose(v.set(x, a.y, z), quat.setFromEuler(euler.set(0, s, 0)), v2.set(1.25, 1.25, 1.25));
      view.cones.setMatrixAt(used++, mat);
    }
    view.cones.count = used;
    view.cones.instanceMatrix.needsUpdate = true;
    road.at(cut.in0 - 10, a);
    const d = cut.side * (BARRIER + 1.6);
    view.sign.position.set(a.x + Math.cos(a.th) * d, a.y, a.z + Math.sin(a.th) * d);
    view.sign.rotation.set(0, -a.th, 0);
    view.sign.scale.set(cut.side * 1.35, 1.35, 1.35);
  }

  const ramps = new THREE.InstancedMesh(M.rampModel(), paint, 6);
  ramps.frustumCulled = false;
  ramps.castShadow = ramps.receiveShadow = true;
  scene.add(ramps);

  const bannerTex = (text, back) => canvasTexture(1024, 96, (g, w, h) => {
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    if (text === 'ZIEL') for (let x = 0; x < 32; x++) for (let y = 0; y < 3; y++) {
      if (x > 10 && x < 21) continue;
      g.fillStyle = (x + y) % 2 ? '#2c1157' : '#fff0d8';
      g.fillRect(x * 32, y * 32, 32, 32);
    }
    g.fillStyle = text === 'ZIEL' ? '#2c1157' : '#fff0d8';
    g.font = '800 82px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 5);
  });
  const gateGeo = M.gateModel();
  const gates = [['Start', C.violet], ['ZIEL', '#fff0d8'], ['Kontrolle', C.red]].map(([text, back]) => {
    const group = new THREE.Group();
    const frame = new THREE.Mesh(gateGeo, paint);
    frame.castShadow = true;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.25), new THREE.MeshBasicMaterial({ map: bannerTex(text, back) }));
    banner.position.set(0, 8.1, 0.28);
    group.add(frame, banner);
    group.visible = false;
    scene.add(group);
    return { group, banner, text, back };
  });
  document.fonts?.ready.then(() => {
    if (dead) return;
    for (const gate of gates) {
      gate.banner.material.map.dispose();
      gate.banner.material.map = bannerTex(gate.text, gate.back);
    }
  });
  function placeGate(gate, s) {
    gate.group.visible = s !== null;
    if (s === null) return;
    road.at(s, a);
    gate.group.position.set(a.x, a.y, a.z);
    gate.group.rotation.y = -a.th;
  }

  /* ---- Ferris wheel in the fair region ---- */
  const wheel = M.ferrisWheel();
  const ferris = new THREE.Group();
  const spin = new THREE.Group();
  spin.add(new THREE.Mesh(wheel.spin, paint), new THREE.Mesh(wheel.glow, glowMat));
  const cabins = new THREE.InstancedMesh(wheel.cabins, paint, 12);
  for (let i = 0; i < 12; i++) cabins.setColorAt(i, colour.set(M.TRAFFIC_TINTS[i % 6]));
  cabins.frustumCulled = false;
  ferris.add(spin, cabins, new THREE.Mesh(wheel.frame, paint));
  ferris.visible = false;
  scene.add(ferris);

  /* ---- Cars ---- */
  const rearGeo = M.rearAxle();
  const frontGeo = M.frontAxle();
  const wheelGeo = M.frontWheel();
  const plate = (n, back, ink) => canvasTexture(128, 64, (g) => {
    g.fillStyle = back;
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = ink;
    g.font = '800 54px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(n, 64, 35);
  });
  function makeCar(look, { own = false, number = 0 } = {}) {
    const root = new THREE.Group(); // position and direction of travel
    const tilt = new THREE.Group(); // slip angle, lean, hop
    root.add(tilt);
    const body = new THREE.Mesh(M.racerBody(look), own ? lacquer : paint);
    body.castShadow = true;
    const rear = new THREE.Mesh(rearGeo, paint);
    rear.position.set(0, 0.47, 1.12);
    rear.castShadow = true;
    tilt.add(body, rear);
    const fronts = [];
    if (own) for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.82, 0.38, -1.12);
      pivot.add(new THREE.Mesh(wheelGeo, paint));
      pivot.children[0].castShadow = true;
      tilt.add(pivot);
      fronts.push(pivot);
    } else {
      const front = new THREE.Mesh(frontGeo, paint);
      front.position.set(0, 0.38, -1.12);
      front.castShadow = true;
      tilt.add(front);
      fronts.push(front);
    }
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.36), new THREE.MeshBasicMaterial({ map: plate(number, C.cream, C.plum) }));
    num.position.set(0, 1.62, 1.72);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.05), new THREE.MeshStandardMaterial({ color: look.trim, roughness: 0.4 }));
    post.position.set(0, 1.62, 1.69);
    tilt.add(post, num);
    scene.add(root);
    return { root, tilt, body, rear, fronts, own, roll: 0 };
  }
  let player = null;
  let flames = null;
  const flameMat = new THREE.MeshBasicMaterial({ color: C.sun, toneMapped: false, transparent: true, opacity: 0.92 });
  const flameCore = new THREE.MeshBasicMaterial({ color: '#fff6d0', toneMapped: false });
  function setDriver(index) {
    if (player) {
      scene.remove(player.root);
      player.body.geometry.dispose();
    }
    const look = M.DRIVERS[index] ?? M.DRIVERS[0];
    player = makeCar(look, { own: true, number: look.number });
    flames = new THREE.Group();
    const outer = new THREE.ConeGeometry(0.24, 1.7, 9).rotateX(Math.PI / 2).translate(0, 0, 0.85);
    const inner = new THREE.ConeGeometry(0.12, 0.95, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    for (const s of [-1, 1]) {
      const f = new THREE.Group();
      f.add(new THREE.Mesh(outer, flameMat), new THREE.Mesh(inner, flameCore));
      f.position.set(s * 0.24, 0.66, 1.95);
      flames.add(f);
    }
    player.tilt.add(flames);
  }
  setDriver(0);
  const MEDAL = ['#f7b512', '#d5d9e4', '#d98a4e', '#fff0d8', '#fff0d8'];
  const rivals = M.RIVAL_LOOKS.map((look, i) => {
    const car = makeCar(look, { number: i + 1 });
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }));
    tag.scale.set(3.7, 0.92, 1);
    tag.position.y = 3.3;
    car.root.add(tag);
    car.root.visible = false;
    return { ...car, tag, name: null, colour: MEDAL[i] };
  });
  function nameRival(car, name) {
    car.name = name;
    car.tag.material.map?.dispose();
    car.tag.material.map = canvasTexture(256, 64, (g) => {
      g.fillStyle = car.colour;
      g.beginPath();
      g.roundRect(6, 4, 244, 56, 18);
      g.fill();
      g.fillStyle = '#2c1157';
      g.font = '800 36px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, 128, 35);
    });
    car.tag.material.needsUpdate = true;
  }

  const traffic = M.trafficModels().map((g) => {
    const mesh = new THREE.InstancedMesh(g, paint, 16);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    for (let i = 0; i < 16; i++) mesh.setColorAt(i, colour.set('#fff'));
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  });
  const tints = M.TRAFFIC_TINTS.map((c) => new THREE.Color(c));

  /* ---- Effects: cotton smoke, sparks, tyre marks ---- */
  const SMOKE = 70;
  const smokeMat = new THREE.MeshStandardMaterial({ color: '#ffe9cf', roughness: 1, envMapIntensity: 0.6 });
  const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 8), smokeMat, SMOKE);
  const puffs = Array.from({ length: SMOKE }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1 }));
  const SPARK = 90;
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ toneMapped: false }), SPARK);
  const bits = Array.from({ length: SPARK }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 18 }));
  for (let i = 0; i < SPARK; i++) sparks.setColorAt(i, colour.set('#fff'));
  const MARKS = 260;
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1d0a3a', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MARKS);
  for (const mesh of [smoke, sparks, marks]) {
    mesh.frustumCulled = false;
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, zero);
    scene.add(mesh);
  }
  smoke.castShadow = true;
  // Turbo: streaks rushing past the edges of the picture
  const STREAKS = calm ? 0 : 18;
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.045, 1), new THREE.MeshBasicMaterial({ color: '#fff3df', transparent: true, opacity: 0.55, depthWrite: false, fog: false }), Math.max(1, STREAKS));
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);
  const streakSeed = Array.from({ length: STREAKS }, (_, i) => ({ a: (i / STREAKS) * TAU + (i % 3) * 0.2, r: 4.2 + (i % 4) * 0.9, z: (i * 7.3) % 40 }));
  let squash = 0;
  let squashV = 0;
  let nextPuff = 0;
  let nextBit = 0;
  let nextMark = 0;
  const lastMark = [null, null];
  function puff(x, y, z, r, vx = 0, vz = 0) {
    const f = puffs[nextPuff++ % SMOKE];
    Object.assign(f, { t: 0, life: 0.4 + Math.random() * 0.3, x, y, z, vx: vx + (Math.random() - 0.5) * 2, vy: 1.4 + Math.random() * 1.6, vz: vz + (Math.random() - 0.5) * 2, r });
  }
  function spark(x, y, z, tint, power, vx = 0, vz = 0) {
    const i = nextBit++ % SPARK;
    Object.assign(bits[i], { t: 0, life: 0.3 + Math.random() * 0.4, x, y, z, vx: vx + (Math.random() - 0.5) * power, vy: 2 + Math.random() * power * 0.7, vz: vz + (Math.random() - 0.5) * power, r: 0.6 + Math.random() * 0.9, g: 20 });
    sparks.setColorAt(i, colour.set(tint));
    sparks.instanceColor.needsUpdate = true;
  }
  function burst(n, tints2, power, up = 0) {
    const o = player.root.position;
    for (let i = 0; i < n; i++) spark(o.x, o.y + 0.8 + up, o.z, tints2[i % tints2.length], power);
  }
  function stepEffects(dt) {
    const list = (mesh, items, grow) => {
      for (let i = 0; i < items.length; i++) {
        const f = items[i];
        if (f.t > f.life) {
          if (f.t < 8) { mesh.setMatrixAt(i, zero); f.t = 9; }
          continue;
        }
        f.t += dt;
        if (f.g) f.vy -= f.g * dt;
        else { f.vx *= 0.96; f.vz *= 0.96; }
        f.x += f.vx * dt; f.y = Math.max(f.y + f.vy * dt, f.g ? -99 : f.y); f.z += f.vz * dt;
        const k = f.t / f.life;
        const size = grow ? f.r * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) * 1.5 : f.r * (1 - k * k);
        // Nothing may blow up right in front of the lens
        const room = clamp((Math.hypot(f.x - camera.position.x, f.y - camera.position.y, f.z - camera.position.z) - 3.4) / 4, 0, 1);
        mat.compose(v.set(f.x, f.y, f.z), quat.setFromEuler(euler.set(i + k * 2, i * 2, k * 3)), v2.setScalar(Math.max(0, size * room)));
        mesh.setMatrixAt(i, mat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    list(smoke, puffs, true);
    list(sparks, bits, false);
  }

  /* ---- Region colours, eased when the endless road enters a new one ---- */
  let mood = null;
  let moodKey = '';
  const target = (key) => {
    const l = LOOK[key];
    const o = {};
    for (const n of ['top', 'mid', 'low', 'fog', 'sunColor', 'skyLight', 'groundLight', 'disc']) o[n] = new THREE.Color(l[n]);
    o.hill0 = new THREE.Color(l.hills[0]);
    o.hill1 = new THREE.Color(l.hills[1]);
    o.water = new THREE.Color(l.water || l.ground[2]);
    o.smoke = new THREE.Color(key === 'snow' ? '#ffffff' : key === 'canyon' ? '#f7b877' : key === 'town' ? '#f3cfe0' : '#ffe6c8');
    o.sun = l.sun;
    o.ambient = l.ambient;
    o.stars = key === 'town' ? 1 : 0;
    return o;
  };
  const moods = Object.fromEntries(Object.keys(LOOK).map((k) => [k, target(k)]));
  let settle = 1;
  function setMood(key, k) {
    if (!mood) mood = target(key);
    if (moodKey !== key) { moodKey = key; settle = 0; }
    if (settle >= 1 && k < 1) return;
    settle = k >= 1 ? 1 : Math.min(1, settle + k * 0.25);
    const to = moods[key];
    for (const n of Object.keys(to)) {
      if (to[n].isColor) mood[n].lerp(to[n], k);
      else mood[n] = lerp(mood[n], to[n], k);
    }
    const pos = domeGeo.attributes.position;
    const cols = domeGeo.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i) / 560;
      if (h < 0.24) colour.copy(mood.low).lerp(mood.mid, clamp(h / 0.24, 0, 1));
      else colour.copy(mood.mid).lerp(mood.top, smooth((h - 0.24) / 0.5));
      colour.toArray(cols.array, i * 3);
    }
    cols.needsUpdate = true;
    scene.fog.color.copy(mood.fog);
    scene.background.copy(mood.low);
    sun.color.copy(mood.sunColor);
    sun.intensity = mood.sun * 1.12;
    sky.color.copy(mood.skyLight);
    sky.groundColor.copy(mood.groundLight);
    sky.intensity = mood.ambient * 0.72;
    discMat.color.copy(mood.disc);
    hillMats[0].color.copy(mood.hill0);
    hillMats[1].color.copy(mood.hill1);
    waterMat.color.copy(mood.water);
    smokeMat.color.copy(mood.smoke);
    stars.material.opacity = mood.stars;
    stars.visible = mood.stars > 0.02;
    water.visible = Boolean(LOOK[key].water);
  }

  /* ---- Frame ---- */
  let sim = null;
  let dead = false;
  let time = 0;
  let shake = 0;
  let camYaw = 0;
  let camSet = false;
  let fov = 62;
  let hop = 0;
  let ferrisAt = -1;
  let portrait = false;
  const cam = { x: 0, y: 0, z: 0, back: 8.2 };
  const past = { x: 0, y: 0, z: 0, yaw: 0 };
  stage.onResize((w, h) => { portrait = h > w; });

  function setSim(next) {
    sim = next;
    road = sim.road;
    regionAt = (s) => sim.regionAt(s);
    if (!slots.length) slots = Array.from({ length: count }, (_, i) => makeSlot(i));
    for (const slot of slots) slot.at = -1;
    for (const view of cutViews) showCut(view, null);
    for (const f of puffs) f.t = f.t < 8 ? 8 - 0.0001 : 9;
    for (let i = 0; i < SMOKE; i++) { puffs[i].t = 9; smoke.setMatrixAt(i, zero); }
    for (let i = 0; i < SPARK; i++) { bits[i].t = 9; sparks.setMatrixAt(i, zero); }
    for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, zero);
    marks.instanceMatrix.needsUpdate = true;
    lastMark[0] = lastMark[1] = null;
    camSet = false;
    shake = 0;
    ferrisAt = -1;
    ferris.visible = false;
    sim.rivals.forEach((r, i) => { if (rivals[i].name !== r.name) nameRival(rivals[i], r.name); });
    settle = 0;
    setMood(sim.regionAt(sim.progress), 1);
    stream(true);
  }

  function stream(all) {
    const first = Math.max(0, Math.floor((sim.progress - 34) / CHUNK));
    let built = 0;
    for (let at = first; at < first + count; at++) {
      const slot = slots[at % count];
      if (slot.at === at) continue;
      fill(slot, at);
      built += 1;
      if (!all && built >= 1) break; // at most one chunk per frame
    }
    // Shortcuts, ramps, gates
    const p0 = sim.progress;
    for (const view of cutViews) if (view.cut && (view.cut.s1 < p0 - 60 || !road.cuts.includes(view.cut))) showCut(view, null);
    for (const cut of road.cuts) {
      if (cut.s0 > p0 + 330 || cut.s1 < p0 - 50 || cutViews.some((w) => w.cut === cut)) continue;
      const free = cutViews.find((w) => !w.cut);
      if (free) showCut(free, cut);
    }
    let n = 0;
    for (const r of road.ramps) {
      if (r.s > p0 + 340 || n >= 6) break;
      road.at(r.s, a);
      mat.compose(v.set(a.x + Math.cos(a.th) * r.d, a.y + 0.02, a.z + Math.sin(a.th) * r.d), quat.setFromEuler(euler.set(Math.atan(a.slope), -a.th, 0)), v2.set(1, 1, 1));
      ramps.setMatrixAt(n++, mat);
    }
    ramps.count = n;
    ramps.instanceMatrix.needsUpdate = true;
    placeGate(gates[0], p0 < 90 ? 36 : null);
    placeGate(gates[1], sim.track && sim.finish < p0 + 340 ? sim.finish : null);
    placeGate(gates[2], !sim.track && sim.checkpoint < p0 + 340 ? sim.checkpoint : null);
    // One big wheel at a time
    const cell = Math.floor((p0 + 150) / 480);
    if (regionAt(cell * 480 + 200) === 'fair' && ferrisAt !== cell && cell * 480 + 200 > p0 + 90) {
      const s = cell * 480 + 200;
      road.at(s, a);
      const x = a.x + Math.cos(a.th) * 52;
      const z = a.z + Math.sin(a.th) * 52;
      const y = groundAt(x, z, s);
      if (near.lat > 34 && near.cut > 30) {
        ferrisAt = cell;
        ferris.visible = true;
        ferris.position.set(x, y + 17.6, z);
        ferris.rotation.y = -a.th - 0.7;
      }
    } else if (ferris.visible && ferris.position.distanceTo(camera.position) > 380) ferris.visible = false;
  }

  function placeCar(car, path, s, d, h, yaw, slip, lean, pitch, spinBy) {
    path.at(s, a);
    car.root.position.set(a.x + Math.cos(a.th) * d, a.y + 0.03 + h, a.z + Math.sin(a.th) * d);
    car.root.rotation.set(Math.atan(a.slope), -(a.th + yaw), 0, 'YXZ');
    car.tilt.rotation.set(pitch, -slip, lean, 'YXZ');
    car.roll -= spinBy;
    car.rear.rotation.x = car.roll / 0.47;
    if (!car.own) car.fronts[0].rotation.x = car.roll / 0.38;
  }

  /** alpha = fraction of a step since the last one; only used to extrapolate, so motion stays smooth at any frame rate. */
  function update(dt, alpha, mode) {
    if (!sim) return;
    time += dt;
    const c = sim.car;
    const lead = sim.phase === 'run' || sim.phase === 'done' ? alpha : 0;
    stream(false);
    setMood(sim.regionAt(sim.progress), Math.min(1, dt * 1.6));

    // Player
    hop = Math.max(0, hop - dt * 5);
    const s = c.s + c.v * Math.cos(c.psi) * lead;
    const d = c.d + c.v * Math.sin(c.psi) * lead;
    const wobble = c.safe > 0 ? Math.sin(c.safe * 22) * c.safe * 0.28 : 0;
    const pitch = c.air ? clamp(c.vh * 0.028, -0.2, 0.26) : c.ramp ? 0.18 : 0;
    placeCar(player, c.path, s, d, c.h + (c.path.isCut ? Math.abs(Math.sin(s * 1.1)) * 0.07 : 0) + Math.sin(hop * Math.PI) * 0.42, c.psi, c.slip + wobble, clamp(-c.om * 0.055, -0.1, 0.1) * (c.drift ? 1.5 : 1), pitch, c.v * dt);
    for (const pivot of player.fronts) {
      pivot.rotation.set(0, -(c.drift ? -c.slip * 0.75 : c.steer * 0.4), 0);
      pivot.children[0].rotation.x = player.roll / 0.38;
    }
    squashV += (-squash * 260 - squashV * 15) * dt;
    squash = clamp(squash + squashV * dt, -0.3, 0.3);
    player.tilt.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.35);
    const me = player.root.position;
    flames.visible = c.boost > 0;
    if (c.boost > 0) flames.scale.set(1, 1, (0.75 + Math.random() * 0.5) * (0.6 + c.boostAdd / 16));

    // Tyre smoke, sparks, marks
    const heading = player.root.rotation.y - c.slip;
    const fx = -Math.sin(heading);
    const fz = -Math.cos(heading);
    const moving = c.v > 8 && !c.air && mode !== 'still';
    for (const side of [-1, 1]) {
      const wx = me.x - fx * 1.15 + -fz * side * 0.86;
      const wz = me.z - fz * 1.15 + fx * side * 0.86;
      if (moving && c.drift) {
        if (Math.random() < dt * 46) puff(wx, me.y + 0.35, wz, 0.5 + Math.random() * 0.55, -fx * 5, -fz * 5);
        if (c.stage && Math.random() < dt * (30 + c.stage * 22)) spark(wx, me.y + 0.2, wz, STAGE_TINT[c.stage], 6, -fx * 8, -fz * 8);
      } else if (moving && (c.off || c.path.isCut) && Math.random() < dt * 20) puff(wx, me.y + 0.3, wz, 0.7 + Math.random() * 0.5);
      const slot = side < 0 ? 0 : 1;
      if (moving && (c.drift || c.armed) && !c.off) {
        const last = lastMark[slot];
        if (last) {
          const len = Math.hypot(wx - last[0], wz - last[1]);
          if (len > 0.9) {
            if (len < 5) {
              mat.compose(v.set((wx + last[0]) / 2, me.y + 0.03, (wz + last[1]) / 2), quat.setFromEuler(euler.set(0, Math.atan2(-(wx - last[0]), -(wz - last[1])), 0)), v2.set(1, 1, len + 0.1));
              marks.setMatrixAt(nextMark++ % MARKS, mat);
              marks.instanceMatrix.needsUpdate = true;
            }
            lastMark[slot] = [wx, wz];
          }
        } else lastMark[slot] = [wx, wz];
      } else lastMark[slot] = null;
    }
    stepEffects(dt);

    // Rivals and traffic
    for (let i = 0; i < rivals.length; i++) {
      const r = sim.rivals[i];
      const car = rivals[i];
      car.root.visible = Boolean(r) && r.s < sim.progress + 330 && r.s > sim.progress - 50 && r.s < road.length - 5;
      if (!car.root.visible) continue;
      placeCar(car, road, r.s + r.v * lead, r.d, 0, 0, r.slip, -r.slip * 0.1, 0, r.v * dt);
      const far = car.root.position.distanceTo(camera.position);
      car.tag.visible = mode !== 'title' && far > 15 && far < 130;
      const size = clamp(far / 26, 0.62, 2.4);
      car.tag.scale.set(3.7 * size, 0.92 * size, 1);
      car.tag.position.y = 2.5 + size * 0.7;
      if (Math.abs(r.slip) > 0.3 && far < 90 && Math.random() < dt * 16) puff(car.root.position.x, car.root.position.y + 0.3, car.root.position.z, 0.4 + Math.random() * 0.4);
    }
    const used = [0, 0, 0];
    for (const t of sim.traffic) {
      if (t.s < 2 || t.s > road.length - 4) continue;
      const mesh = traffic[t.type];
      const i = used[t.type];
      if (i >= 16) continue;
      used[t.type] += 1;
      road.at(t.s + t.v * lead, a);
      mat.compose(v.set(a.x + Math.cos(a.th) * t.d, a.y + 0.02 + t.h, a.z + Math.sin(a.th) * t.d), quat.setFromEuler(euler.set(t.hit * 2, -a.th + (t.v < 0 && !t.hit ? Math.PI : 0) - t.yaw, 0)), v2.set(1, 1, 1));
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, tints[t.tint]);
    }
    traffic.forEach((mesh, i) => {
      mesh.count = used[i];
      mesh.visible = used[i] > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    });
    if (ferris.visible) {
      spin.rotation.z = time * 0.16;
      for (let i = 0; i < 12; i++) {
        const w = spin.rotation.z + (i / 12) * TAU;
        cabins.setMatrixAt(i, mat.makeTranslation(Math.cos(w) * 15, Math.sin(w) * 15, 0));
      }
      cabins.instanceMatrix.needsUpdate = true;
    }

    // Camera: follows the direction of travel, not the nose, and looks into the bend
    shake = Math.max(0, shake - dt * 2.6);
    c.path.at(s, a);
    c.path.at(s + 12 + c.v * 0.28, b);
    let yaw = a.th + c.psi * 0.6;
    yaw += clamp(b.th - a.th, -0.8, 0.8) * 0.42;
    const turbo = c.boost > 0 ? 1 : 0;
    const wantFov = (portrait ? 76 : 60) + clamp(c.v / 60, 0, 1) * (portrait ? 5 : 8) + turbo * 5;
    fov += (wantFov - fov) * Math.min(1, dt * 3.2);
    if (mode === 'title') {
      const o = time * 0.12;
      const wide = portrait ? 1.35 : 1;
      const px = me.x + Math.sin(-a.th + 0.75 + Math.sin(o) * 0.5) * 9.4 * wide;
      const pz = me.z + Math.cos(-a.th + 0.75 + Math.sin(o) * 0.5) * 9.4 * wide;
      if (!camSet) { cam.x = px; cam.z = pz; cam.y = me.y + 3.4; camSet = true; }
      const k = Math.min(1, dt * 5);
      cam.x += (px - cam.x) * k + (me.x - past.x) * (1 - k);
      cam.z += (pz - cam.z) * k + (me.z - past.z) * (1 - k);
      cam.y += (me.y + 3.4 * wide - cam.y) * k;
      camera.position.set(cam.x, cam.y, cam.z);
      camera.fov = portrait ? 62 : 46;
      // Leave room for the panel: car on the free part of the picture
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (portrait) camera.setViewOffset(w, h, 0, h * 0.27, w, h);
      else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
      camera.lookAt(me.x, me.y + 1.2, me.z);
      camYaw = yaw;
    } else {
      if (camera.view?.enabled) camera.clearViewOffset();
      if (!camSet) { camYaw = yaw; cam.y = me.y; cam.back = 8; camSet = true; }
      let diff = yaw - camYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      camYaw += diff * Math.min(1, dt * 4.6);
      cam.y += (me.y - c.h * 0.45 - cam.y) * Math.min(1, dt * 9);
      const back = (portrait ? 9.6 : 8) + turbo * 1.1;
      cam.back += (back - cam.back) * Math.min(1, dt * 3);
      const high = portrait ? 5.6 : 3.95;
      const sx = Math.sin(camYaw);
      const cz = -Math.cos(camYaw);
      const jolt = calm ? 0 : shake * shake * 0.35;
      camera.position.set(me.x - sx * cam.back + (Math.random() - 0.5) * jolt, cam.y + high + (Math.random() - 0.5) * jolt, me.z - cz * cam.back);
      // Never behind a wall: stay near the road
      camera.lookAt(me.x + sx * 9, cam.y + (portrait ? 0.4 : 1.5) + a.slope * 6, me.z + cz * 9);
      camera.fov = calm ? (portrait ? 78 : 64) : fov;
    }
    streaks.visible = STREAKS > 0 && c.boost > 0 && mode === 'drive';
    if (streaks.visible) {
      camera.updateMatrixWorld();
      for (let i = 0; i < STREAKS; i++) {
        const q2 = streakSeed[i];
        q2.z = (q2.z + dt * (70 + c.boostAdd * 3)) % 40;
        v.set(Math.cos(q2.a) * q2.r * 1.5, Math.sin(q2.a) * q2.r * 0.8, q2.z - 44).applyMatrix4(camera.matrixWorld);
        streaks.setMatrixAt(i, mat.compose(v, camera.quaternion, v2.set(1, 1, 3.5)));
      }
      streaks.instanceMatrix.needsUpdate = true;
    }
    past.x = me.x; past.y = me.y; past.z = me.z;
    camera.updateProjectionMatrix();
    backdrop.position.set(camera.position.x, 0, camera.position.z);
    backdrop.rotation.y = 0;
    water.position.x = camera.position.x;
    water.position.z = camera.position.z;
    // Sun follows in whole shadow texels to keep the shadow edges still
    const texel = 88 / 1536;
    v.set(me.x - Math.sin(-a.th) * 18, me.y, me.z - Math.cos(-a.th) * 18);
    sun.target.position.set(Math.round(v.x / texel) * texel, Math.round(v.y / texel) * texel, Math.round(v.z / texel) * texel);
    sun.position.copy(sun.target.position).add(v2.set(38, 62, -46));
  }
  const STAGE_TINT = [null, '#ffb52e', '#c6f135', '#ff5fa8'];

  return {
    stage, setSim, update, setDriver, burst,
    kick(power) { shake = Math.min(1.4, shake + power); },
    hop() { hop = 1; },
    squash(power) { squashV = power * 3.6; },
    flame(stageNo) { flameMat.color.set(STAGE_TINT[stageNo] ?? C.sun); },
    snapCamera() { camSet = false; },
    dust(n = 10) { const o = player.root.position; for (let i = 0; i < n; i++) puff(o.x + (Math.random() - 0.5) * 2.4, o.y + 0.3, o.z + (Math.random() - 0.5) * 2.4, 0.9 + Math.random()); },
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, prog: renderer.info.programs.length }),
    destroy() {
      dead = true;
      for (const slot of slots) disposeTree(slot.road);
      for (const key of Object.keys(roadMats)) { roadMats[key].map.dispose(); roadMats[key].dispose(); }
      stage.destroy();
    },
  };
}
