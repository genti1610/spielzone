// Picture of Orbit Guard: a paper theatre. Folded paper, cardboard, felt and threads in front of night-blue card.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { MOON, RAIL } from './sim.js';

const TAU = Math.PI * 2;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SKIN = '#e8bd8a';
const INK = '#10194a';
const YELLOW = '#ffd91f';
const CREAM = '#fff4dc';
// sky top, sky bottom, hills from back to front: evening, midnight, deep night, dawn
export const SKIES = [
  ['#1c3aa0', '#3a3fae', ['#2b3fa6', '#22318c', '#182470']],
  ['#13297f', '#1f3b9c', ['#20398f', '#182c77', '#10205c']],
  ['#1a2175', '#2c2b8c', ['#29297f', '#1f1f69', '#151553']],
  ['#24459f', '#c8658c', ['#5a4a9c', '#3b3a8a', '#232a6c']],
];

function tint(geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], rough = 0, seed = 1 } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  if (rough) {
    // crumpled: points that belong together move together
    for (let i = 0; i < p.count; i++) {
      const k = Math.sin(Math.round(p.getX(i) * 50) * 12.9 + Math.round(p.getY(i) * 50) * 78.2 + Math.round(p.getZ(i) * 50) * 37.7 + seed) * 43758.5;
      const f = 1 + ((k - Math.floor(k)) - 0.5) * rough;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
  }
  g.applyMatrix4(new THREE.Matrix4().compose(v3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), v3(...scale)));
  g.computeVertexNormals();
  const c = new THREE.Color(color);
  const n = p.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (l) => THREE.mergeGeometries(l);
const ico = (r, c, o, d = 1) => tint(new THREE.IcosahedronGeometry(r, d), c, o);
const cone = (r, h, c, o, n = 7) => tint(new THREE.ConeGeometry(r, h, n), c, o);
const ball = (r, c, o, n = 14) => tint(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), c, o);
const eyes = (y, z, gap, r) => [-1, 1].flatMap((s) => [ball(r, '#fffdf4', { at: [s * gap, y, z] }), ball(r * 0.5, INK, { at: [s * gap, y, z + r * 0.68] }, 10)]);
function card(points, depth, color, o = {}) {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
  return tint(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), color, o);
}
const starPts = (r, n = 5, k = 0.48) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU + Math.PI / 2; const q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

/** Every kind looks along +x: that is the way it flies. */
const MAKE = {
  b: () => merge([ico(0.36, '#a5633d', { rough: 0.3 }), ...[['#ff9d1c', 0.17, 0.12, 0.95], ['#ffcf24', -0.02, -0.05, 1.15], ['#e8391d', -0.17, 0.04, 0.85]].map(([c, y, z, l]) => cone(0.15, l, c, { at: [-0.28 - l / 2, y * 1.1, z], rot: [0, 0, Math.PI / 2 + y * 0.7] }, 5))]),
  f: () => merge([ico(0.24, '#ffcf24', { rough: 0.2 }, 0), ...[0.1, 0, -0.1].map((y, i) => cone(0.09, 1.3 - i * 0.12, ['#ff9d1c', CREAM, '#ff9d1c'][i], { at: [-0.8, y, 0], rot: [0, 0, Math.PI / 2] }, 4))]),
  d: () => merge([ico(0.62, '#8a5236', { rough: 0.24 }), ...eyes(0.12, 0.5, 0.2, 0.15), tint(new THREE.TorusGeometry(0.13, 0.035, 6, 12, Math.PI), INK, { at: [0, -0.25, 0.56] }), ...[0.26, 0, -0.26].map((y, i) => cone(0.2, 0.8, ['#e8391d', '#ff9d1c', '#e8391d'][i], { at: [-0.85, y, 0], rot: [0, 0, Math.PI / 2] }, 5))]),
  s: () => merge([card(starPts(0.4), 0.2, YELLOW), ...[['#ff9d1c', 0.1], [CREAM, -0.1]].map(([c, y]) => card([[-0.2, y - 0.09], [-1.05, y + 0.12], [-0.92, y], [-1.05, y - 0.12], [-0.2, y + 0.07]], 0.05, c))]),
  m: () => merge([tint(new THREE.CapsuleGeometry(0.11, 0.24, 3, 8), '#6b4a8c', { rot: [0, 0, Math.PI / 2] }), ball(0.055, '#fffdf4', { at: [0.23, 0.08, 0.08] }, 8), ball(0.055, '#fffdf4', { at: [0.23, -0.08, 0.08] }, 8), ...[-1, 1].map((q) => cone(0.02, 0.2, '#6b4a8c', { at: [0.32, q * 0.12, 0], rot: [0, 0, -Math.PI / 2 + q * 0.6] }, 4))]),
  wing: () => merge([card([[0.12, 0], [0.2, 0.42], [-0.12, 0.5], [-0.12, 0]], 0.03, '#c79be8'), card([[-0.08, 0], [-0.12, 0.38], [-0.38, 0.32], [-0.2, 0]], 0.03, '#9f6fd0'), tint(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), CREAM, { at: [0.03, 0.28, 0], rot: [Math.PI / 2, 0, 0] })]),
  z: () => merge([ico(0.29, '#d9502f', { at: [0, 0.2, 0], rough: 0.25 }), ico(0.29, '#ff9d1c', { at: [0, -0.2, 0], rough: 0.25, seed: 3 }), tint(new THREE.TorusGeometry(0.2, 0.035, 6, 16), CREAM, { rot: [Math.PI / 2, 0, 0] }), cone(0.13, 0.7, '#ffcf24', { at: [-0.55, 0.18, 0], rot: [0, 0, Math.PI / 2] }, 5), cone(0.13, 0.7, '#e8391d', { at: [-0.55, -0.18, 0], rot: [0, 0, Math.PI / 2] }, 5)]),
  y: () => merge([ico(0.25, '#ef7424', { rough: 0.25 }), cone(0.12, 0.6, '#ffcf24', { at: [-0.45, 0, 0], rot: [0, 0, Math.PI / 2] }, 5)]),
  p: () => merge([card([[0.62, 0], [-0.45, 0.42], [-0.28, 0]], 0.03, '#ffffff'), card([[0.62, 0], [-0.28, 0], [-0.45, -0.42]], 0.03, '#d7e3ff'), card([[0.62, 0], [-0.4, 0], [-0.4, -0.2]], 0.03, '#a9bff0', { rot: [Math.PI / 2, 0, 0] })]),
  i: () => merge([ball(0.2, '#7a2fb5', {}, 10), cone(0.17, 0.42, '#7a2fb5', { at: [-0.22, 0, 0], rot: [0, 0, Math.PI / 2] }, 9), ball(0.05, '#e4c8ff', { at: [0.06, 0.08, 0.16] }, 8)]),
  w: () => merge([tint(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 22), '#e8391d', { rot: [Math.PI / 2, 0, 0] }), tint(new THREE.CylinderGeometry(0.31, 0.31, 0.3, 22), CREAM, { rot: [Math.PI / 2, 0, 0] }), card([[-0.03, 0], [-0.03, 0.24], [0.03, 0.24], [0.03, 0]], 0.34, INK), card([[0, -0.03], [0.17, -0.03], [0.17, 0.03], [0, 0.03]], 0.34, INK), ball(0.16, '#ffcf24', { at: [-0.24, 0.4, 0] }, 10), ball(0.16, '#ffcf24', { at: [0.24, 0.4, 0] }, 10), ball(0.07, INK, { at: [-0.22, -0.42, 0] }, 8), ball(0.07, INK, { at: [0.22, -0.42, 0] }, 8)]),
  k: () => merge([[0, 0, 0.62], [0.62, -0.12, 0.46], [-0.62, -0.12, 0.48], [0.25, 0.28, 0.42], [-0.28, 0.3, 0.4]].map(([x, y, r], i) => ico(r, i % 2 ? '#cfd8f5' : '#e6ecff', { at: [x, y, i * 0.04], scale: [1, 0.86, 0.5], rough: 0.08, seed: i }, 2))),
  l: () => merge([...[[0, 0, 0.28], [0.18, 0.08, 0.19], [-0.2, 0.06, 0.2], [0.05, 0.19, 0.18], [-0.08, -0.12, 0.2], [0.16, -0.12, 0.17]].map(([x, y, r], i) => ico(r, CREAM, { at: [x, y, 0], rough: 0.1, seed: i }, 1)), ico(0.17, '#3b2f56', { at: [0.4, 0.1, 0.08], scale: [1, 0.85, 0.8] }, 1), ball(0.05, '#fffdf4', { at: [0.44, 0.15, 0.2] }, 8), ball(0.025, INK, { at: [0.45, 0.15, 0.245] }, 6), ...[-0.18, -0.06, 0.08, 0.18].map((x) => tint(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), '#3b2f56', { at: [x, -0.34, 0] }))]),
  c: () => merge([ball(0.24, '#35a7e0', { scale: [1.15, 0.9, 0.9] }, 12), cone(0.1, 0.24, '#ff9d1c', { at: [0.36, 0, 0], rot: [0, 0, -Math.PI / 2] }, 5), ball(0.07, '#fffdf4', { at: [0.13, 0.1, 0.18] }, 8), ball(0.035, INK, { at: [0.16, 0.1, 0.24] }, 6), card([[-0.1, 0], [-0.4, 0.34], [0.1, 0.12]], 0.05, '#1f7fb8'), card([[-0.2, 0.05], [-0.6, 0.1], [-0.55, -0.1], [-0.2, -0.05]], 0.05, '#1f7fb8')]),
  '*': () => card(starPts(0.3), 0.14, CREAM),
};
const UPRIGHT = 'wdlkmc'; // these do not turn their belly up

function makeBoss(k, mat) {
  const g = new THREE.Group();
  const add = (geo, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const u = g.userData;
  if (k === 'hahn') {
    add(merge([ico(0.75, '#e8391d', { scale: [1, 1, 0.7], rough: 0.08 }, 2), ...['#ff9d1c', '#ffcf24', CREAM, '#35a7e0', '#ff9d1c'].map((c, i) => card([[0, 0], [0.16, 1.15], [0, 1.4], [-0.16, 1.15]], 0.05, c, { at: [0, 0.1, -0.35 - i * 0.02], rot: [0, 0, (i - 2) * 0.42] })), ...[0, 1, 2].map((i) => card([[-0.5 + i * 0.3, 0.1], [-0.3 + i * 0.3, -0.35], [-0.1 + i * 0.3, 0.1]], 0.04, i % 2 ? '#ffcf24' : '#ff9d1c', { at: [0, -0.1, 0.55] })), ...[-0.22, 0.22].map((x) => tint(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), '#ff9d1c', { at: [x, -0.9, 0] }))]));
    u.head = add(merge([ico(0.42, CREAM, { rough: 0.05 }, 2), ...eyes(0.08, 0.34, 0.17, 0.13), cone(0.13, 0.36, '#ff9d1c', { at: [0, -0.08, 0.52], rot: [Math.PI / 2, 0, 0] }, 5), ...[-0.18, 0, 0.18].map((x) => ico(0.15, '#e8391d', { at: [x, 0.42, 0] }, 1)), ico(0.13, '#e8391d', { at: [0, -0.33, 0.38] }, 1)]), 0, 0.75, 0.3);
  } else if (k === 'uhr') {
    add(merge([card([[-0.85, -0.8], [0.85, -0.8], [0.85, 0.45], [0, 1.15], [-0.85, 0.45]], 0.6, '#9a5b34'), card([[-1.1, 0.32], [0, 1.25], [1.1, 0.32], [1.1, 0.55], [0, 1.5], [-1.1, 0.55]], 0.8, '#5c3170'), tint(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24), CREAM, { at: [0, -0.2, 0.33], rot: [Math.PI / 2, 0, 0] }), ...Array.from({ length: 12 }, (_, i) => ball(0.045, INK, { at: [Math.sin((i / 12) * TAU) * 0.4, -0.2 + Math.cos((i / 12) * TAU) * 0.4, 0.39] }, 6)), card([[-0.22, 0.42], [0.22, 0.42], [0.22, 0.86], [-0.22, 0.86]], 0.64, INK), ...[-1, 1].map((q) => card(starPts(0.2), 0.1, YELLOW, { at: [q * 0.68, -0.62, 0.34] }))]));
    u.door = add(merge([card([[-0.24, 0], [0.24, 0], [0.24, 0.46], [-0.24, 0.46]], 0.06, '#e8391d')]), 0, 0.4, 0.36);
    u.hand = add(card([[-0.04, -0.05], [0.04, -0.05], [0.03, 0.36], [-0.03, 0.36]], 0.04, INK), 0, -0.2, 0.42);
    u.pend = add(merge([card([[-0.03, 0], [0.03, 0], [0.03, -0.9], [-0.03, -0.9]], 0.04, CREAM), tint(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18), YELLOW, { at: [0, -0.95, 0], rot: [Math.PI / 2, 0, 0] })]), 0, -0.75, -0.1);
  } else if (k === 'drache') {
    add(merge([card([[0, 0.85], [0.7, 0.1], [0, -0.75], [-0.7, 0.1]], 0.08, '#e8391d'), card([[0, 0.85], [0.7, 0.1], [0, 0.1]], 0.1, '#ff9d1c'), card([[0, -0.75], [-0.7, 0.1], [0, 0.1]], 0.1, '#ffcf24'), ...eyes(0.12, 0.12, 0.23, 0.17), tint(new THREE.TorusGeometry(0.2, 0.04, 6, 14, Math.PI), INK, { at: [0, -0.2, 0.1], rot: [0, 0, Math.PI] })]));
  } else {
    u.rays = add(merge(Array.from({ length: 14 }, (_, i) => card([[-0.24, 1.15], [0.24, 1.15], [0, 1.75 + (i % 2) * 0.3]], 0.08, i % 2 ? '#ff9d1c' : '#ffcf24', { rot: [0, 0, (i / 14) * TAU], at: [0, 0, -0.1] }))));
    add(merge([ico(1.2, '#ffb81c', { scale: [1, 1, 0.55], rough: 0.05 }, 2), ...eyes(0.2, 0.6, 0.36, 0.22), ico(0.17, '#e8391d', { at: [-0.62, -0.15, 0.5], scale: [1, 0.7, 0.4] }), ico(0.17, '#e8391d', { at: [0.62, -0.15, 0.5], scale: [1, 0.7, 0.4] })]));
    u.mouth = add(tint(new THREE.TorusGeometry(0.3, 0.06, 8, 18, Math.PI), INK, { rot: [0, 0, Math.PI] }), 0, -0.3, 0.64);
  }
  return g;
}

export function createView(host) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches;
  const stage = createStage(host, { background: '#1c3aa0', fov: 24, continuous: true, environment: 0.38, maxDpr: phone ? 1.75 : 2 });
  const { scene, camera, renderer } = stage;
  renderer.toneMapping = THREE.NoToneMapping;
  const { sun } = addLights(scene, { radius: 10, key: 2.1, fill: 0.35, color: 0xfff0d2, fillColor: 0x9fb4ff, position: [-0.45, 0.75, 1.15], mapSize: phone ? 1024 : 2048 });
  sun.shadow.radius = 7;
  const paper = new THREE.MeshStandardMaterial({ roughness: 0.94, vertexColors: true, flatShading: true });
  const soft = new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true });

  /* ---- Theatre: sky, hills, hanging stars ---- */
  let sky = null;
  let hills = [];
  const back = new THREE.Group();
  scene.add(back);
  let W = 8;
  let H = 5;
  let oy = 0;
  let chapter = 0;
  const strings = [];
  const threadMat = new THREE.MeshStandardMaterial({ color: '#dfe5ff', roughness: 1 });
  const hangGeo = card(starPts(0.36), 0.12, CREAM);
  const hang = new THREE.InstancedMesh(hangGeo, soft, 26);
  const threads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), threadMat, 90);
  hang.castShadow = true;
  hang.frustumCulled = threads.frustumCulled = false;
  scene.add(hang, threads);

  function buildSky() {
    for (const m of [sky, ...hills]) if (m) { back.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
    const [top, bottom, tones] = SKIES[chapter];
    const w = W * 2.9 + 6;
    const h = H * 2.9 + 6;
    sky = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: canvasTexture(512, 512, (g) => {
      const f = g.createLinearGradient(0, 40, 0, 470);
      f.addColorStop(0, top); f.addColorStop(0.55, top); f.addColorStop(1, bottom);
      g.fillStyle = f; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,30,.04)'; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 9, 1); }
    }) }));
    sky.position.set(ox, oy, -5);
    sky.receiveShadow = true;
    back.add(sky);
    hills = tones.map((c, i) => {
      const z = -3.6 + i * 0.8;
      const bw = W * 1.35 + 2;
      const pts = [[-bw, -6], [-bw, 0]];
      for (let k = 0; k <= 40; k++) { const x = -bw + (k / 40) * bw * 2; pts.push([x, Math.sin(x * 0.55 + i * 2.1) * 0.55 + Math.sin(x * 1.3 + i * 4) * 0.22 + (i === 1 && k % 3 === 0 ? 0.3 : 0)]); }
      pts.push([bw, -6]);
      const m = new THREE.Mesh(card(pts, 0.12, c), new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.position.set(ox, oy - H * 1.02 + 1.5 - i * 0.62, z);
      m.castShadow = m.receiveShadow = true;
      back.add(m);
      return m;
    });
    strings.length = 0;
    for (let i = 0; i < 26; i++) {
      const h1 = Math.abs(Math.sin(i * 91.7) * 9973) % 1;
      const h2 = Math.abs(Math.sin(i * 37.3) * 7919) % 1;
      const x = ox - W * 1.12 + ((i + 0.2 + h1 * 0.6) / 26) * W * 2.24;
      const y = oy + H * (0.95 - h2 * 1.45);
      strings.push({ x, y, z: -2.2 - h1 * 1.4, s: 0.55 + h2 * 0.6, p: h1 * 6 });
    }
  }

  /* ---- Moon ---- */
  const moon = new THREE.Group();
  const face = merge([ico(MOON, YELLOW, { rough: 0.035 }, 3), ...[[-0.72, 0.62, 0.8, 0.2], [0.95, 0.42, 0.75, 0.15], [0.7, -0.78, 0.72, 0.21], [-0.98, -0.42, 0.7, 0.15]].map(([x, y, z, r]) => tint(new THREE.TorusGeometry(r, 0.065, 7, 18), '#f3b90c', { at: [x, y, z + 0.12], rot: [-y * 0.7, x * 0.7, 0] })), ico(0.2, '#ff8a9a', { at: [-0.66, -0.2, 1.13], scale: [1, 0.72, 0.4] }), ico(0.2, '#ff8a9a', { at: [0.66, -0.2, 1.13], scale: [1, 0.72, 0.4] })]);
  const moonBody = new THREE.Mesh(face, paper);
  moonBody.castShadow = moonBody.receiveShadow = true;
  const cap = new THREE.Mesh(merge([cone(0.86, 1.15, '#7a3fd0', { at: [0.1, 1.42, 0], rot: [0, 0, -0.3], rough: 0.05 }, 14), cone(0.42, 0.85, '#8b52df', { at: [0.62, 1.88, 0], rot: [0, 0, -1.75] }, 10), tint(new THREE.TorusGeometry(0.8, 0.19, 9, 24), CREAM, { at: [-0.05, 0.98, 0], rot: [Math.PI / 2, 0.24, 0] }), ico(0.23, CREAM, { at: [1.1, 1.72, 0.1], rough: 0.15 })]), soft);
  cap.castShadow = true;
  const lid = (x) => tint(new THREE.TorusGeometry(0.2, 0.048, 7, 14, Math.PI), '#17307f', { at: [x, 0.16, 1.27], rot: [0, 0, Math.PI] });
  const asleep = new THREE.Mesh(merge([lid(-0.42), lid(0.42), ico(0.11, '#b3123a', { at: [0, -0.36, 1.3], scale: [1, 1.15, 0.5] })]), soft);
  const awake = new THREE.Mesh(merge([...eyes(0.16, 1.2, 0.42, 0.24), ico(0.24, '#8e0f31', { at: [0, -0.42, 1.24], scale: [1, 1.15, 0.5] }, 2)]), soft);
  moon.add(moonBody, cap, asleep, awake);
  scene.add(moon);
  const blanket = new THREE.Mesh(merge([tint(new THREE.SphereGeometry(MOON * 1.06, 24, 12, 0, TAU, Math.PI * 0.62, Math.PI * 0.38), '#e8391d'), ...Array.from({ length: 9 }, (_, i) => ball(0.12, CREAM, { at: [Math.sin((i / 9) * TAU) * 1.2, -0.75, Math.cos((i / 9) * TAU) * 1.2] }, 8))]), soft);
  moon.add(blanket);

  /* ---- Wire, guard, shield ---- */
  const wire = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.035, 8, 90), new THREE.MeshStandardMaterial({ color: '#d9b45c', roughness: 0.35, metalness: 0.3 }));
  wire.castShadow = true;
  scene.add(wire);
  function makeGuard(scale, suit) {
    const g = new THREE.Group(); // stands on the wire, looks along +x (outwards)
    const body = new THREE.Mesh(merge([tint(new THREE.LatheGeometry([[0, 0], [0.24, 0.01], [0.25, 0.1], [0.17, 0.38], [0, 0.42]].map((p) => new THREE.Vector2(...p)), 14), suit, { rot: [0, 0, -Math.PI / 2] }), ball(0.17, SKIN, { at: [0.53, 0, 0] }), ...[-1, 1].flatMap((s) => [ball(0.065, '#fffdf4', { at: [0.62, s * 0.075, 0.12] }, 9), ball(0.034, INK, { at: [0.655, s * 0.075, 0.165] }, 7)]), tint(new THREE.SphereGeometry(0.18, 14, 7, 0, TAU, 0, 1.5), '#6b2a12', { at: [0.51, 0, -0.02], rot: [-0.5, 0, 0] })]), soft);
    body.castShadow = true;
    const armGeo = () => merge([tint(new THREE.CapsuleGeometry(0.045, 0.24, 3, 8), suit, { at: [0.12, 0, 0], rot: [0, 0, Math.PI / 2] }), ball(0.07, SKIN, { at: [0.29, 0, 0] }, 9)]);
    const arms = [-1, 1].map((s) => { const m = new THREE.Mesh(armGeo(), soft); m.position.set(0.3, s * 0.2, 0.04); m.castShadow = true; g.add(m); return m; });
    g.add(body);
    g.scale.setScalar(scale);
    scene.add(g);
    return { g, body, arms };
  }
  const guard = makeGuard(1.15, '#e8391d');
  const helper = makeGuard(0.8, '#35a7e0');
  let shield = null;
  let shield2 = null;
  function shieldMesh(half, core) {
    const r0 = RAIL - 0.02;
    const arc = (a0, a1, r1, r2, z, color) => {
      const s = new THREE.Shape();
      s.absarc(0, 0, r2, a0, a1, false);
      s.absarc(0, 0, r1, a1, a0, true);
      return tint(new THREE.ExtrudeGeometry(s, { depth: z, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -z / 2), color);
    };
    const list = [arc(-half, half, r0, r0 + 0.13, 0.75, '#ffc414'), arc(-half - 0.03, -half + 0.03, r0 - 0.07, r0 + 0.2, 0.9, CREAM), arc(half - 0.03, half + 0.03, r0 - 0.07, r0 + 0.2, 0.9, CREAM)];
    if (core) list.push(arc(-half * core, half * core, r0 + 0.02, r0 + 0.21, 0.84, '#e8391d'), arc(-half * core * 0.45, half * core * 0.45, r0 + 0.02, r0 + 0.235, 0.86, CREAM));
    const m = new THREE.Mesh(merge(list), soft);
    m.castShadow = true;
    const g = new THREE.Group();
    g.add(m);
    scene.add(g);
    return g;
  }

  /* ---- Things that fly ---- */
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const P = v3();
  const S = v3();
  const FAR = new THREE.Color('#ffffff');
  const kinds = {};
  for (const [k, make] of Object.entries(MAKE)) {
    const m = new THREE.InstancedMesh(make(), 'dkl'.includes(k) || k === 'b' ? paper : soft, k === 'wing' ? 48 : k === 'k' ? 8 : 36);
    m.castShadow = true;
    m.frustumCulled = false;
    m.setColorAt(0, FAR);
    m.count = 0;
    scene.add(m);
    kinds[k] = m;
  }
  const put = (m, x, y, z, rx, ry, rz, s, c) => {
    if (m.count >= m.instanceMatrix.count) return;
    if (typeof s === 'number') S.setScalar(s); else S.set(...s);
    m.setMatrixAt(m.count, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S));
    m.setColorAt(m.count, c || FAR);
    m.count += 1;
  };
  const scraps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), 260);
  scraps.frustumCulled = false;
  scraps.setColorAt(0, FAR);
  scene.add(scraps);
  let bits = [];
  const RED = new THREE.Color('#ff9a8a');
  const GOLD = new THREE.Color('#fff2a0');

  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 60), new THREE.MeshStandardMaterial({ color: '#c9a2ff', roughness: 0.9 }));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 60), new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.9 }));
  scene.add(ringMesh, ring2);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: canvasTexture(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffcf24' : '#ff9d1c'; g.beginPath(); g.moveTo(i * 32 - 64, 0); g.lineTo(i * 32 - 32, 0); g.lineTo(i * 32, 64); g.lineTo(i * 32 - 32, 64); g.fill(); } }), side: THREE.DoubleSide }));
  beam.material.map.wrapS = THREE.RepeatWrapping;
  scene.add(beam);
  let boss = null;
  let bossKind = '';
  const segGeo = merge([card([[0, 0.44], [0.4, 0], [0, -0.44], [-0.4, 0]], 0.08, '#ffcf24'), card([[0, 0.44], [0.4, 0], [0, 0]], 0.1, '#e8391d'), card([[0, -0.44], [-0.4, 0], [0, 0]], 0.1, '#35a7e0')]);
  const segs = new THREE.InstancedMesh(segGeo, soft, 8);
  segs.castShadow = true;
  segs.frustumCulled = false;
  segs.setColorAt(0, FAR);
  scene.add(segs);

  /* ---- Camera ---- */
  let inset = { top: 0, bottom: 0, left: 0, right: 0 };
  let ox = 0;
  let need = 4.75;
  let aspect = 1;
  let shake = 0;
  let time = 0;
  let wake = 0;
  let kick = 0;
  function fit() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    aspect = w / h;
    const free = 1 - (inset.top + inset.bottom) / h;
    const wide = 1 - (inset.left + inset.right) / w;
    H = Math.max(need / Math.max(0.3, free), (need * 0.965) / aspect / Math.max(0.3, wide));
    W = H * aspect;
    ox = ((inset.right - inset.left) / w) * W;
    oy = ((inset.top - inset.bottom) / h) * H;
    camera.userData.d = H / Math.tan((camera.fov * Math.PI) / 360);
    buildSky();
  }
  stage.onResize(fit);

  function burst(x, y, colors, n = 10, v = 4) {
    for (let i = 0; i < n && bits.length < 250; i++) {
      const a = Math.random() * TAU;
      const s = v * (0.3 + Math.random() * 0.8);
      bits.push({ x, y, z: 0.4, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: Math.random() * 2, t: 1 + Math.random() * 0.7, r: Math.random() * 6, w: 4 + Math.random() * 8, s: 0.1 + Math.random() * 0.13, c: new THREE.Color(colors[i % colors.length]) });
    }
  }
  const SCRAP = { b: ['#a5633d', '#ff9d1c', '#e8391d'], f: ['#ffcf24', CREAM], d: ['#8a5236', '#e8391d'], s: [YELLOW, CREAM], m: ['#c79be8', '#9f6fd0'], z: ['#d9502f', '#ff9d1c'], y: ['#ef7424', '#ffcf24'], p: ['#ffffff', '#d7e3ff'], i: ['#7a2fb5', '#e4c8ff'], w: ['#e8391d', CREAM, '#ffcf24'], k: ['#e6ecff', '#cfd8f5'], l: [CREAM], c: ['#35a7e0', '#1f7fb8'] };

  function event(e) {
    if (e.k === 'block') { kick = e.perfect ? 1 : 0.6; burst(e.x, e.y, e.perfect ? [YELLOW, CREAM, '#e8391d'] : SCRAP[e.e.k], e.perfect ? 14 : 6, e.perfect ? 5.5 : 3.5); }
    else if (e.k === 'kill') burst(e.e.x, e.e.y, SCRAP[e.e.k], 14, 4.5);
    else if (e.k === 'hurt') { wake = 1.3; shake = calm ? 0 : 1; burst(Math.cos(e.a) * MOON, Math.sin(e.a) * MOON, [YELLOW, '#f3b90c'], 16, 4); }
    else if (e.k === 'blanket') burst(Math.cos(e.a) * MOON, Math.sin(e.a) * MOON, ['#e8391d', CREAM], 16, 4);
    else if (e.k === 'lamb') burst(e.e.x, e.e.y, [CREAM, '#ff8a9a'], 12, 3);
    else if (e.k === 'lambLost') burst(e.e.x, e.e.y, [CREAM], 16, 4);
    else if (e.k === 'bossHit' || e.k === 'clank') burst(e.x, e.y, [CREAM, '#ffcf24'], 7, 4);
    else if (e.k === 'segment') burst(e.x, e.y, ['#ffcf24', '#e8391d', '#35a7e0'], 18, 5);
    else if (e.k === 'bossDead') { shake = calm ? 0 : 1; for (let i = 0; i < 4; i++) burst(e.x + Math.random() - 0.5, e.y + Math.random() - 0.5, ['#e8391d', '#ff9d1c', '#ffcf24', CREAM, '#35a7e0'], 26, 7); }
    else if (e.k === 'won') { for (let i = 0; i < 3; i++) burst(0, 1.6, [YELLOW, CREAM, '#c9a2ff'], 26, 7); }
    else if (e.k === 'lost') wake = 99;
    else if (e.k === 'dream') shake = calm ? 0 : 0.4;
  }

  function setSim(s) {
    for (const g of [shield, shield2]) if (g) { scene.remove(g); g.children[0].geometry.dispose(); }
    shield = shieldMesh(s.half, s.core);
    shield2 = s.brother ? shieldMesh(s.brother.half, 0) : null;
    helper.g.visible = Boolean(s.brother);
    bits = [];
    wake = 0;
  }

  function draw(s, dt) {
    time += dt;
    shake = Math.max(0, shake - dt * 2.8);
    kick = Math.max(0, kick - dt * 6);
    wake = Math.max(0, wake - dt);
    const j = shake * shake * 0.16;
    camera.position.set(ox + (Math.random() - 0.5) * j, oy + (Math.random() - 0.5) * j, camera.userData.d);
    camera.lookAt(camera.position.x, oy, 0);

    const breath = calm ? 0 : Math.sin(time * 1.5) * 0.018;
    moonBody.scale.set(1 + breath, 1 - breath * 0.5, 1);
    moon.rotation.z = calm ? 0 : Math.sin(time * 0.75) * 0.035 + (wake > 0 && wake < 2 ? Math.sin(time * 34) * 0.05 * Math.min(1, wake) : 0);
    cap.rotation.z = calm ? 0 : Math.sin(time * 1.5) * 0.03;
    awake.visible = wake > 0;
    asleep.visible = !awake.visible;
    blanket.visible = s.blanket > 0;

    const a = s.angle;
    const stand = 1.92 - kick * 0.16;
    guard.g.position.set(Math.cos(a) * stand, Math.sin(a) * stand, 0.15);
    guard.g.rotation.z = a;
    guard.body.rotation.z = Math.max(-0.35, Math.min(0.35, -s.omega * 0.035));
    guard.arms.forEach((m, i) => { m.rotation.z = (i ? 1 : -1) * 0.25 - s.omega * 0.02; });
    shield.position.set(Math.cos(a) * -kick * 0.14, Math.sin(a) * -kick * 0.14, 0.1);
    shield.rotation.z = a;
    if (shield2) {
      const b = a + Math.PI;
      helper.g.position.set(Math.cos(b) * 1.92, Math.sin(b) * 1.92, 0.15);
      helper.g.rotation.z = b;
      shield2.rotation.z = b;
      shield2.position.z = 0.1;
    }

    // stars on their threads, a thread to everything that hangs
    const top = oy + H + 3;
    let nt = 0;
    const thread = (x, y, z) => { if (nt < 90) { const l = Math.max(0.01, top - y); threads.setMatrixAt(nt++, M.compose(P.set(x, y + l / 2, z), Q.identity(), S.set(1, l, 1))); } };
    strings.forEach((q, i) => {
      const sway = calm ? 0 : Math.sin(time * 0.7 + q.p) * 0.12;
      hang.setMatrixAt(i, M.compose(P.set(q.x + sway, q.y, q.z), Q.setFromEuler(E.set(0, Math.sin(time * 0.6 + q.p) * 0.9, sway * 0.5)), S.setScalar(q.s)));
      thread(q.x + sway * 0.5, q.y + q.s * 0.3, q.z);
    });
    hang.count = strings.length;
    hang.instanceMatrix.needsUpdate = true;
    thread(0.1, 2, -0.1);

    for (const m of Object.values(kinds)) m.count = 0;
    for (const e of s.foes) {
      const fly = e.push > 0 ? e.a : e.a + Math.PI + (e.w && 'sy'.includes(e.k) ? -Math.atan((e.w * e.d) / e.v) : 0) + ((e.k === 'p' || e.k === 'k') ? 0 : 0);
      let rz = fly;
      let ry = 0;
      if (e.k === 'p') rz = e.a + (e.arc > 0 ? Math.PI / 2 : -Math.PI / 2);
      else if (UPRIGHT.includes(e.k)) { rz = e.k === 'w' ? Math.sin(e.t * 26) * ((e.hop || 0) % 0.9 < 0.45 ? 0.22 : 0.05) : Math.sin(e.t * 2 + e.seed * 6) * 0.12; if ('mlc'.includes(e.k) && e.x > 0) ry = Math.PI; }
      const show = Math.min(1, e.t * 5);
      const z = e.k === 'k' ? 1.35 : 0.1;
      const tone = e.k === 'm' && e.dive ? RED : e.hp > 1 && e.k === 'd' ? FAR : FAR;
      const grow = e.k === 'd' ? 0.72 + e.hp * 0.095 : 1;
      put(kinds[e.k], e.x, e.y, z, e.k === 'b' || e.k === 'y' ? time * 0 : 0, ry, rz, show * grow * (e.k === 'm' ? 1.25 : 1.08), tone);
      if (e.k === 'm') { const f = Math.sin(time * 30 + e.seed * 9) * 0.9; for (const q of [-1, 1]) put(kinds.wing, e.x, e.y, z, q * (0.55 + f * 0.6), ry, rz, [1.25 * show, q * 1.25 * show, 1.25 * show], tone); }
      if ('lkwc'.includes(e.k)) thread(e.x, e.y + e.r * 0.6, z);
    }
    for (const h of s.shots) {
      const m = kinds[h.k] || kinds['*'];
      put(m, h.x, h.y, 0.15, 0, 0, h.k === '*' || h.k === 'w' || h.k === 'd' ? h.t * 12 : Math.atan2(h.vy, h.vx), h.k === 'd' ? 0.8 : 0.95, h.perfect ? GOLD : FAR);
    }
    for (const m of Object.values(kinds)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

    // boss
    const b = s.boss;
    if ((b?.k || '') !== bossKind) {
      if (boss) { scene.remove(boss); boss.traverse((n) => n.geometry?.dispose()); }
      bossKind = b?.k || '';
      boss = b ? makeBoss(b.k, bossKind === 'drache' ? soft : paper) : null;
      if (boss) scene.add(boss);
    }
    segs.count = 0;
    if (b) {
      const u = boss.userData;
      boss.position.set(b.x, b.y, 0);
      boss.scale.setScalar((b.k === 'drache' ? 1.05 : 0.95) * (1 + b.hurt * 0.12));
      boss.rotation.z = (calm ? 0 : Math.sin(b.t * 1.7) * 0.07) + (b.hurt > 0 ? Math.sin(time * 40) * 0.08 * b.hurt : 0);
      if (u.head) { u.head.rotation.x = -b.mood * 0.5; u.head.position.y = 0.75 + b.mood * 0.14; boss.rotation.y = b.x > 0 ? -0.35 : 0.35; }
      if (u.door) { u.door.position.y += ((b.open ? 0.93 : 0.4) - u.door.position.y) * 0.2; u.hand.rotation.z = -b.t * 1.5; u.pend.rotation.z = Math.sin(b.t * 3) * 0.4; }
      if (u.rays) { u.rays.rotation.z = b.t * 0.4; u.rays.scale.setScalar(1 + b.mood * 0.14); u.mouth.scale.y = s.beam ? -1 : 1; u.mouth.position.y = s.beam ? -0.45 : -0.3; }
      for (const g of b.segs || []) if (g.hp > 0) { segs.setMatrixAt(segs.count, M.compose(P.set(g.x, g.y, -0.05), Q.setFromEuler(E.set(0, 0, Math.sin(b.t * 3 + segs.count) * 0.4)), S.setScalar(0.7 + g.hp * 0.1 + g.hurt * 0.2))); segs.setColorAt(segs.count, FAR); segs.count += 1; }
      segs.instanceMatrix.needsUpdate = true;
      for (const x of b.k === 'uhr' ? [-0.6, 0.6] : [0]) thread(b.x + x, b.y + 0.8, -0.15);
    }
    segs.visible = segs.count > 0;

    beam.visible = Boolean(s.beam);
    if (s.beam && b) {
      const w = s.beam;
      const on = w.t >= w.warn;
      const from = Math.hypot(b.x, b.y) - 1;
      const to = w.held ? RAIL + 0.15 : MOON;
      const l = Math.max(0.1, from - to);
      const mid = (from + to) / 2;
      beam.position.set(Math.cos(w.a) * mid, Math.sin(w.a) * mid, -0.02);
      beam.rotation.z = w.a;
      beam.scale.set(l, on ? 0.62 + Math.sin(time * 40) * 0.05 : 0.07, 1);
      beam.material.map.offset.x = time * 2;
      beam.material.map.repeat.x = l / 2;
    }
    ringMesh.visible = ring2.visible = Boolean(s.wave);
    if (s.wave) { ringMesh.scale.setScalar(s.wave.r); ring2.scale.setScalar(Math.max(0.1, s.wave.r - 0.35)); ringMesh.position.z = ring2.position.z = 0.3; }
    threads.count = nt;
    threads.instanceMatrix.needsUpdate = true;

    bits = bits.filter((q) => (q.t -= dt) > 0);
    bits.forEach((q, i) => {
      q.vx *= 1 - dt * 1.8; q.vy = q.vy * (1 - dt * 1.8) - 3.2 * dt;
      q.x += (q.vx + Math.sin(q.t * 7 + q.r) * 0.5) * dt; q.y += q.vy * dt; q.z += q.vz * dt * 0.3;
      const k = q.s * Math.min(1, q.t * 3);
      scraps.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.t * q.w, q.t * q.w * 0.7, q.r)), S.set(k, k * 0.7, k)));
      scraps.setColorAt(i, q.c);
    });
    scraps.count = bits.length;
    scraps.visible = bits.length > 0;
    scraps.instanceMatrix.needsUpdate = true;
    scraps.instanceColor.needsUpdate = true;
  }

  const pr = v3();
  return {
    stage, setSim, draw, event,
    setChapter(i) { if (i !== chapter) { chapter = i; buildSky(); } },
    setInset(next, half = 4.75) { inset = { top: 0, bottom: 0, left: 0, right: 0, ...next }; need = half; fit(); },
    get tall() { return aspect < 0.95; },
    get size() { return [W, H, oy]; },
    toScreen(x, y) { pr.set(x, y, 0.1).project(camera); return [((pr.x + 1) / 2) * host.clientWidth, ((1 - pr.y) / 2) * host.clientHeight]; },
    destroy() { stage.destroy(); },
  };
}
