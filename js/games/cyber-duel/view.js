// Picture of Cyber Duel: a lacquered wooden table hockey game on a tomato-red floor, two pawns with headbands.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { B, HX, HY, L, MR, PR, TABLES, barAt, goalShift } from './rules.js';

const TAU = Math.PI * 2;
const NAVY = '#16336e';
const CREAM = '#fff3e0';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, ...o });

function tint(geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(v3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), v3(...scale)));
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (l) => THREE.mergeGeometries(l);
const ball = (r, c, o, n = 16) => tint(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), c, o);
const box = (w, h, d, c, o, r = 0.08) => tint(new THREE.RoundedBoxGeometry(w, h, d, 2, r), c, o);

/** Pawn with a headband; looks along +z. The face moves with the mood: 0 calm, 1 angry, 2 happy, 3 shocked. */
const LOOK = {
  blatt: (c) => [0, 1, 2, 3, 4].map((i) => tint(new THREE.ConeGeometry(0.1, 0.42, 5), '#2f8f55', { at: [Math.sin((i / 5) * TAU) * 0.16, 1.93, Math.cos((i / 5) * TAU) * 0.16], rot: [Math.cos((i / 5) * TAU) * 1.1, 0, -Math.sin((i / 5) * TAU) * 1.1] })),
  zopf: () => [-1, 1].flatMap((s) => [ball(0.17, '#1f7d5c', { at: [s * 0.52, 1.62, -0.05] }), ball(0.13, '#1f7d5c', { at: [s * 0.64, 1.42, -0.05] }), ball(0.09, '#1f7d5c', { at: [s * 0.7, 1.24, -0.05] })]),
  bart: () => [-0.2, 0, 0.2].map((x) => ball(0.17, '#4a2b1a', { at: [x, 1.12 - Math.abs(x) * -0.3, 0.36] })),
  locke: () => [-0.28, -0.1, 0.1, 0.28].map((x, i) => tint(new THREE.TorusGeometry(0.13, 0.06, 8, 14), '#8a2458', { at: [x, 1.95 + (i % 2) * 0.05, 0.1], rot: [0, i, 0] })),
  blitz: () => [box(0.14, 0.4, 0.08, '#ffd84d', { at: [-0.05, 2.02, 0], rot: [0, 0, -0.5] }, 0.02), box(0.14, 0.36, 0.08, '#ffd84d', { at: [0.05, 2.24, 0], rot: [0, 0, -0.5] }, 0.02)],
  brille: () => [-1, 1].map((s) => tint(new THREE.TorusGeometry(0.18, 0.035, 8, 22), '#16336e', { at: [s * 0.2, 1.42, 0.5] })),
  maske: () => [tint(new THREE.SphereGeometry(0.462, 24, 8, 0, TAU, 1.72, 0.55), '#1a2033', { at: [0, 1.4, 0] })],
  krone: () => [tint(new THREE.CylinderGeometry(0.3, 0.26, 0.14, 18), '#ffc02e', { at: [0, 1.88, 0] }), ...[0, 1, 2, 3, 4].map((i) => tint(new THREE.ConeGeometry(0.09, 0.24, 6), '#ffc02e', { at: [Math.sin((i / 5) * TAU) * 0.24, 2.05, Math.cos((i / 5) * TAU) * 0.24] }))],
};
function createPawn(paint) {
  const g = new THREE.Group();
  const lean = new THREE.Group();
  g.add(lean);
  const body = new THREE.Mesh(new THREE.BufferGeometry(), paint);
  const face = new THREE.Mesh(new THREE.BufferGeometry(), paint);
  const eyes = [-1, 1].map((s) => { const m = new THREE.Mesh(merge([ball(0.155, '#fffdf6', {}, 16), ball(0.082, '#14100e', { at: [0, 0, 0.1] }, 12)]), paint); m.position.set(s * 0.19, 1.42, 0.37); lean.add(m); return m; });
  const brow = [-1, 1].map((s) => { const m = new THREE.Mesh(tint(new THREE.CapsuleGeometry(0.035, 0.19, 3, 8), NAVY, { rot: [0, 0, Math.PI / 2] }), paint); m.position.set(s * 0.19, 1.63, 0.43); lean.add(m); return m; });
  const smile = new THREE.Mesh(tint(new THREE.TorusGeometry(0.11, 0.028, 7, 16, Math.PI), '#14100e', { rot: [0, 0, Math.PI] }), paint);
  const oh = new THREE.Mesh(ball(0.1, '#5c1010', { scale: [0.85, 1, 0.5] }), paint);
  smile.position.set(0, 1.24, 0.43);
  oh.position.set(0, 1.18, 0.43);
  lean.add(body, face, smile, oh);
  body.castShadow = true;
  const api = {
    g, lean, mood: 0, moodT: 0, hop: 0, squash: 0,
    dress(col, band, look) {
      body.geometry.dispose();
      const p = [[0, 0.02], [0.7, 0.02], [0.74, 0.08], [0.74, 0.14]].map((q) => new THREE.Vector2(...q));
      const q = [[0.74, 0.14], [0.72, 0.24], [0.55, 0.42], [0.34, 0.66], [0.27, 0.86], [0.3, 0.98], [0, 1]].map((k) => new THREE.Vector2(...k));
      body.geometry = merge([tint(new THREE.LatheGeometry(p, 36), CREAM), tint(new THREE.LatheGeometry(new THREE.SplineCurve(q.slice(0, -1)).getPoints(22), 36), col), ball(0.45, col, { at: [0, 1.4, 0] }, 28), tint(new THREE.CylinderGeometry(0.445, 0.455, 0.15, 30, 1, true), band, { at: [0, 1.7 - 0.06, 0], scale: [0.93, 1, 0.93] }), tint(new THREE.TorusGeometry(0.4, 0.035, 8, 30), band, { at: [0, 1.71, 0], rot: [Math.PI / 2, 0, 0] }), tint(new THREE.TorusGeometry(0.42, 0.035, 8, 30), band, { at: [0, 1.57, 0], rot: [Math.PI / 2, 0, 0] }), ...(LOOK[look]?.(col) || [])]);
    },
    feel(mood, time) { api.mood = mood; api.moodT = time; },
    pose(dt, px, py, side, m) {
      // eyes follow the puck, the body leans into the movement
      const a = Math.atan2(px - m.x, -(py - m.y) * -1);
      let turn = a - g.rotation.y;
      turn -= TAU * Math.round(turn / TAU);
      g.rotation.y += turn * Math.min(1, dt * 9);
      if (api.moodT > 0) api.moodT -= dt; else api.mood = m.smash > 0 ? 1 : 0;
      api.hop = Math.max(0, api.hop - dt);
      api.squash += (0 - api.squash) * Math.min(1, dt * 9);
      const c = Math.cos(g.rotation.y);
      const s = Math.sin(g.rotation.y);
      const fx = m.vx * s + m.vy * c;
      const fz = m.vx * c - m.vy * s;
      lean.rotation.x += (Math.max(-0.32, Math.min(0.32, fx * 0.022)) - lean.rotation.x) * Math.min(1, dt * 12);
      lean.rotation.z += (Math.max(-0.32, Math.min(0.32, -fz * 0.022)) - lean.rotation.z) * Math.min(1, dt * 12);
      const y = api.mood === 2 ? Math.abs(Math.sin(api.moodT * 9)) * 0.5 : 0;
      lean.position.y = y;
      lean.scale.set(1 + api.squash * 0.2, 1 - api.squash * 0.24, 1 + api.squash * 0.2);
      const angry = api.mood === 1 ? 0.45 : api.mood === 3 ? -0.35 : api.mood === 2 ? -0.1 : 0.16;
      brow.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * angry; b.position.y = 1.62 + (api.mood === 3 ? 0.08 : 0); });
      oh.visible = api.mood === 3 || api.mood === 1;
      smile.visible = !oh.visible;
      smile.scale.set(api.mood === 2 ? 1.5 : 1, api.mood === 2 ? 1.6 : 1, 1);
      eyes.forEach((e) => { e.scale.setScalar(api.mood === 3 ? 1.2 : 1); });
    },
  };
  return api;
}

const starGeo = (r, d, n = 5, k = 0.45) => {
  const s = new THREE.Shape(Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU + Math.PI / 2; const q = i % 2 ? r * k : r; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); }));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
};

export function createView(host) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches;
  const stage = createStage(host, { background: '#ee4128', fov: 26, continuous: true, environment: 0.45, maxDpr: phone ? 1.75 : 2 });
  const { scene, camera, renderer } = stage;
  renderer.toneMapping = THREE.NoToneMapping;
  const { sun } = addLights(scene, { radius: 13, key: 1.75, fill: 0.25, color: 0xfff1dd, fillColor: 0xffe0d0, position: [-0.35, 1.3, 0.5], mapSize: phone ? 1024 : 2048 });
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.32, vertexColors: true });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat('#ee4128', { roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.75;
  floor.receiveShadow = true;
  scene.add(floor);

  // y of the field maps to -z, so the camera at +z sees x to the right and y upwards
  let table = null;
  let T = TABLES[0];
  let parts = {};
  const wood = canvasTexture(512, 64, (g) => {
    g.fillStyle = '#dfa264'; g.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 46; i++) { g.strokeStyle = i % 3 ? 'rgba(150,84,34,.24)' : 'rgba(255,220,170,.3)'; g.lineWidth = 0.7 + Math.random() * 1.8; const y = Math.random() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(150, y + Math.random() * 12 - 6, 350, y + Math.random() * 12 - 6, 512, y); g.stroke(); }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5 });
  const creamMat = mat(CREAM);
  const plainWood = mat('#dba163', { roughness: 0.5 });
  const goalMat = mat(NAVY, { roughness: 0.8 });

  function setTable(index) {
    if (table) { scene.remove(table); table.traverse((n) => { n.geometry?.dispose(); if (n.material?.map && n.material.map !== wood) n.material.map.dispose(); }); }
    T = TABLES[index];
    table = new THREE.Group();
    parts = { posts: [], bump: [], disc: [], bars: [] };
    floor.material.color.set(T.room).multiplyScalar(0.84);
    scene.background.set(T.room);
    const add = (geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; table.add(o); return o; };
    const top = add(new THREE.PlaneGeometry(L + 0.4, B + 0.4), new THREE.MeshStandardMaterial({ roughness: T.bounce ? 0.12 : 0.34, map: canvasTexture(1024, 580, (g, w, h) => {
      g.fillStyle = T.field; g.fillRect(0, 0, w, h);
      const u = w / (L + 0.4);
      const c = [w / 2, h / 2];
      if (T.bounce) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { g.beginPath(); const x = Math.random() * w; const y = Math.random() * h; g.arc(x, y, 60 + Math.random() * 120, Math.random() * 6, Math.random() * 6 + 1); g.stroke(); } }
      if (T.tilt) { g.fillStyle = 'rgba(255,255,255,.22)'; for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 128, h); g.lineTo(i * 128 + 64, h); g.lineTo(i * 128 + 128, 0); g.lineTo(i * 128 + 64, 0); g.fill(); } }
      if (index === 1 || index === 7) { g.fillStyle = 'rgba(255,255,255,.2)'; for (let x = 0; x < 16; x++) for (let y = 0; y < 9; y++) if ((x + y) % 2) g.fillRect(x * 64, y * 64.5, 64, 64.5); }
      g.strokeStyle = T.line; g.lineWidth = 9;
      g.beginPath(); g.moveTo(c[0], 0); g.lineTo(c[0], h); g.stroke();
      g.beginPath(); g.arc(...c, 1.9 * u, 0, TAU); g.stroke();
      for (const s of [0, w]) { g.beginPath(); g.arc(s, c[1], 2.7 * u, 0, TAU); g.stroke(); }
      g.fillStyle = T.line; g.beginPath(); g.arc(...c, 11, 0, TAU); g.fill();
    }) }), 0, 0, 0, false);
    top.rotation.x = -Math.PI / 2;
    add(new THREE.BoxGeometry(L + 0.8, 0.5, B + 0.8), woodMat, 0, -0.27, 0);
    for (const s of [-1, 1]) add(new THREE.RoundedBoxGeometry(L + 2, 0.95, 0.72, 3, 0.18), woodMat, 0, 0.02, s * (HY + 0.36));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.42, 0.3, 1.4, 18), woodMat, sx * (HX - 0.6), -1.1, sz * (HY - 0.5));
    for (const side of [0, 1]) {
      const d = side ? 1 : -1;
      add(new THREE.BoxGeometry(0.95, 0.06, B), goalMat, d * (HX + 0.66), -0.005, 0, false);
      const posts = [-1, 1].map(() => add(new THREE.RoundedBoxGeometry(0.72, 0.95, 1, 3, 0.16), plainWood, d * (HX + 0.36), 0.02, 0));
      const caps = [-1, 1].map(() => add(new THREE.CylinderGeometry(0.22, 0.22, 1.02, 18), creamMat, d * (HX + 0.16), 0.04, 0));
      const back = add(new THREE.RoundedBoxGeometry(0.3, 0.8, B, 2, 0.12), plainWood, d * (HX + 1.18), -0.02, 0);
      parts.posts.push({ d, posts, caps, back });
    }
    for (const [x, y, r] of T.bump || []) {
      const o = add(merge([tint(new THREE.CylinderGeometry(r, r * 1.05, 0.62, 26), '#e8412a', { at: [0, 0.31, 0] }), tint(new THREE.TorusGeometry(r * 0.96, 0.08, 8, 28), CREAM, { at: [0, 0.38, 0], rot: [Math.PI / 2, 0, 0] }), tint(new THREE.CylinderGeometry(r * 0.62, r * 0.72, 0.14, 24), '#ffc02e', { at: [0, 0.68, 0] })]), paint, x, 0, -y);
      parts.bump.push({ o, x, y, k: 0 });
    }
    for (const [x, y, r, w] of T.disc || []) {
      const o = add(merge([tint(new THREE.CylinderGeometry(r, r, 0.05, 48), '#ffc02e'), ...Array.from({ length: 3 }, (_, i) => { const s = new THREE.Shape(); s.absarc(0, 0, r * 0.86, 0, 0.9, false); s.absarc(0, 0, r * 0.4, 0.9, 0, true); return tint(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), '#e8412a', { rot: [-Math.PI / 2, 0, (i / 3) * TAU], at: [0, 0.026, 0] }); }), tint(new THREE.CylinderGeometry(r * 0.24, r * 0.24, 0.07, 24), CREAM)]), paint, x, 0.006, -y, false);
      parts.disc.push({ o, w });
    }
    for (const b of T.bars || []) parts.bars.push({ b, o: add(new THREE.RoundedBoxGeometry(b[2] * 2, 0.7, b[3] * 2, 3, 0.14), mat('#ffc02e'), b[0], 0.35, 0) });
    scene.add(table);
  }

  /* ---- Pawns, pucks, ribbons ---- */
  const pawns = [createPawn(paint), createPawn(paint)];
  pawns.forEach((p, i) => { scene.add(p.g); p.g.rotation.y = i ? -Math.PI / 2 : Math.PI / 2; });
  const puckGeo = merge([tint(new THREE.CylinderGeometry(PR, PR, 0.13, 34), NAVY, { at: [0, 0.075, 0] }), tint(new THREE.CylinderGeometry(PR * 0.98, PR, 0.13, 34), CREAM, { at: [0, 0.2, 0] }), tint(new THREE.TorusGeometry(PR * 0.82, 0.028, 6, 34), '#efd9b8', { at: [0, 0.265, 0], rot: [Math.PI / 2, 0, 0] }), tint(starGeo(PR * 0.55, 0.02), NAVY, { at: [0, 0.262, 0], rot: [-Math.PI / 2, 0, 0] })]);
  const RIBBON = 22;
  const RIB = ['#ffb321', CREAM, '#1f9a78'].map((c) => new THREE.Color(c));
  const HOT = ['#ffb321', '#ffd45c', '#ff7a1c'].map((c) => new THREE.Color(c));
  const pucks = Array.from({ length: 4 }, () => {
    const g = new THREE.Mesh(puckGeo, paint);
    g.castShadow = true;
    g.visible = false;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RIBBON * 3 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(RIBBON * 3 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < RIBBON - 1; i++) { const a = (r * RIBBON + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(index);
    const ribbon = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    ribbon.frustumCulled = false;
    ribbon.visible = false;
    scene.add(g, ribbon);
    return { g, ribbon, id: 0, trail: [], spin: 0 };
  });
  const itemMesh = {
    gross: merge([tint(new THREE.TorusGeometry(0.42, 0.1, 10, 28), '#ffb321', { rot: [Math.PI / 2, 0, 0], at: [0, 0.2, 0] }), box(0.5, 0.12, 0.14, NAVY, { at: [0, 0.2, 0] }), box(0.14, 0.12, 0.5, NAVY, { at: [0, 0.2, 0] })]),
    puck: merge([tint(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 24), CREAM, { at: [-0.18, 0.12, 0] }), tint(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 24), NAVY, { at: [0.2, 0.26, 0] })]),
    turbo: merge([0, 0.32].map((x) => tint(new THREE.ConeGeometry(0.3, 0.5, 3), '#e8412a', { at: [x - 0.15, 0.2, 0], rot: [Math.PI / 2, 0, -Math.PI / 2], scale: [1, 1, 0.4] }))),
  };
  const itemDisc = new THREE.Mesh(tint(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 32), CREAM, { at: [0, 0.03, 0] }), paint);
  const items = Object.fromEntries(Object.entries(itemMesh).map(([k, g]) => { const m = new THREE.Mesh(g, paint); m.castShadow = true; m.visible = false; scene.add(m); return [k, m]; }));
  itemDisc.receiveShadow = true;
  scene.add(itemDisc);

  // felt stars where something hits
  const stars = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(merge([tint(starGeo(0.62, 0.1, 9, 0.55), CREAM), tint(starGeo(0.4, 0.14, 7, 0.55), '#ffb321')]), paint); m.visible = false; scene.add(m); return { m, t: 0, s: 1 }; });
  let starI = 0;
  const conf = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.15, 0.6), mat('#ffffff', { roughness: 0.8 }), 220);
  conf.frustumCulled = false;
  conf.setColorAt(0, new THREE.Color());
  scene.add(conf);
  let bits = [];
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const P = v3();
  const S = v3();

  /* ---- Camera ---- */
  let mode = { inset: { l: 0, r: 0, t: 0, b: 0 }, pitch: 0.9, yaw: 0, zoom: 1 };
  const cam = { pos: v3(0, 20, 14), look: v3(0, 0, 0), up: v3(0, 1, 0), dist: 26 };
  const goalCam = { pos: v3(), look: v3(), up: v3() };
  let snap = true;
  let shake = 0;
  let time = 0;
  let upright = false;
  /** Moves the camera so that the whole table lies in the free part of the screen. yaw: 0 long side, PI/2 behind the own goal. */
  function fit() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    const { l, r, t, b } = mode.inset;
    const { pitch, yaw } = mode;
    const dir = v3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const up = pitch > 1.4 ? v3(-Math.sin(yaw), 0, -Math.cos(yaw)) : v3(0, 1, 0);
    const probe = camera.clone();
    probe.aspect = w / h;
    probe.updateProjectionMatrix();
    const pts = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-0.4, 0.5]) pts.push(v3(x * (HX + 1.15), y, z * (HY + 0.62)));
    pts.push(v3(-HX + 1.4, 2, 0), v3(HX - 1.4, 2, 0));
    const look = v3();
    const box2 = [-1 + (2 * l) / w, 1 - (2 * r) / w, -1 + (2 * b) / h, 1 - (2 * t) / h];
    let lo = 12;
    let hi = 120;
    const measure = (d) => {
      let q;
      for (let k = 0; k < 7; k++) {
        probe.position.copy(look).addScaledVector(dir, d);
        probe.up.copy(up);
        probe.lookAt(look);
        probe.updateMatrixWorld();
        q = [9, -9, 9, -9];
        for (const p of pts) { P.copy(p).project(probe); q = [Math.min(q[0], P.x), Math.max(q[1], P.x), Math.min(q[2], P.y), Math.max(q[3], P.y)]; }
        const right = v3().setFromMatrixColumn(probe.matrixWorld, 0);
        const upv = v3().setFromMatrixColumn(probe.matrixWorld, 1);
        const hh = Math.tan((probe.fov * Math.PI) / 360) * d;
        look.addScaledVector(right, ((q[0] + q[1]) / 2 - (box2[0] + box2[1]) / 2) * hh * probe.aspect).addScaledVector(upv, ((q[2] + q[3]) / 2 - (box2[2] + box2[3]) / 2) * hh);
      }
      return q[1] - q[0] <= box2[1] - box2[0] && q[3] - q[2] <= box2[3] - box2[2];
    };
    for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; look.set(0, 0, 0); if (measure(mid)) hi = mid; else lo = mid; }
    look.set(0, 0, 0);
    measure(hi);
    goalCam.look.copy(look);
    goalCam.pos.copy(look).addScaledVector(dir, hi / mode.zoom);
    goalCam.up.copy(up);
  }
  stage.onResize((w, h) => { upright = h > w * 1.05; fit(); snap = true; });

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(v3(0, 1, 0), -0.2);
  const ndc = new THREE.Vector2();

  function star(x, y, size, h = 0.7) { const s = stars[starI++ % stars.length]; s.t = 0.32; s.s = size; s.m.position.set(x, h, -y); s.m.rotation.z = Math.random() * 6; }
  function confetti(x, y, colors, n) {
    for (let i = 0; i < n && bits.length < 215; i++) { const a = Math.random() * TAU; const v = 2 + Math.random() * 6; bits.push({ x, y: 0.6, z: -y, vx: Math.cos(a) * v, vy: 5 + Math.random() * 8, vz: Math.sin(a) * v, t: 1.6 + Math.random(), r: Math.random() * 6, c: new THREE.Color(colors[i % colors.length]), s: 0.16 + Math.random() * 0.16 }); }
  }
  let dressed = [['#ffab1f', CREAM], ['#1f56c4', '#ffb321']];

  function event(e) {
    if (e.k === 'hit') { star(e.x, e.y, 0.45 + e.v * 0.035 + (e.hard ? 0.5 : 0)); pawns[e.side].squash = Math.min(1, 0.3 + e.v * 0.04); if (e.hard) { shake = calm ? 0 : 0.7; pawns[e.side].feel(1, 0.4); } }
    else if (e.k === 'bump') { star(e.x, e.y, 0.9); for (const b of parts.bump) if (b.x === e.x && b.y === e.y) b.k = 1; }
    else if (e.k === 'take') confetti(e.x, e.y, ['#ffb321', CREAM, NAVY], 14);
    else if (e.k === 'goal') { shake = calm ? 0 : 1; confetti(e.side ? -HX : HX, e.y, [dressed[e.side][0], CREAM, '#ffb321', '#1f9a78'], 60); pawns[e.side].feel(2, 1.5); pawns[1 - e.side].feel(3, 1.5); }
    else if (e.k === 'over') { pawns[e.side].feel(2, 60); pawns[1 - e.side].feel(3, 60); for (let i = 0; i < 3; i++) confetti((e.side ? 1 : -1) * 4, i * 3 - 3, [dressed[e.side][0], CREAM, '#ffb321', '#1f9a78'], 40); }
  }

  function draw(s, dt) {
    time += dt;
    shake = Math.max(0, shake - dt * 3.2);
    const k = snap ? 1 : Math.min(1, dt * 5);
    snap = false;
    cam.pos.lerp(goalCam.pos, k);
    cam.look.lerp(goalCam.look, k);
    cam.up.lerp(goalCam.up, k).normalize();
    const j = shake * shake * 0.25;
    camera.position.copy(cam.pos).add(P.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j));
    camera.up.copy(cam.up);
    camera.lookAt(cam.look);
    if (table) table.rotation.x = T.tilt && !calm ? Math.sin(s.t * 0.9) * -0.045 : 0;

    parts.posts.forEach((g, side) => {
      const shift = goalShift(T, side, s.t);
      [-1, 1].forEach((q, i) => {
        const edge = shift + q * s.T.goal;
        const end = q * (HY + 0.05);
        const len = Math.max(0.1, Math.abs(end - edge));
        g.posts[i].scale.z = len;
        g.posts[i].position.z = -(edge + end) / 2;
        g.caps[i].position.z = -edge - q * -0.02;
      });
      g.back.scale.z = 1;
    });
    for (const b of parts.bump) { b.k = Math.max(0, b.k - dt * 5); b.o.scale.set(1 + b.k * 0.2, 1 - b.k * 0.15, 1 + b.k * 0.2); }
    for (const d of parts.disc) d.o.rotation.y = s.t * d.w * 0.9;
    for (const b of parts.bars) { const [x, y] = barAt(b.b, s.t); b.o.position.set(x, 0.35, -y); }

    const main = s.pucks[0] || { x: 0, y: 0 };
    s.m.forEach((m, i) => {
      const p = pawns[i];
      p.g.position.set(m.x, 0, -m.y);
      p.g.scale.setScalar((m.r / MR) * (1 + (m.smash > 0 ? 0.06 : 0)));
      let near = main;
      for (const q of s.pucks) if (Math.abs(q.x - m.x) < Math.abs(near.x - m.x)) near = q;
      if (s.winner >= 0) near = { x: m.x + goalCam.pos.x * 2 - m.x, y: -goalCam.pos.z * 2 };
      p.pose(dt, near.x, near.y, i, m);
    });

    for (const slot of pucks) if (slot.id && !s.pucks.some((p) => p.id === slot.id)) { slot.id = 0; slot.g.visible = slot.ribbon.visible = false; }
    for (const p of s.pucks) {
      let slot = pucks.find((q) => q.id === p.id);
      if (!slot) { slot = pucks.find((q) => !q.id); if (!slot) continue; slot.id = p.id; slot.trail = []; }
      slot.g.visible = true;
      slot.spin += (p.spin * 6 + 1) * dt;
      const drop = Math.abs(p.x) > HX + 0.3 ? -0.2 : 0;
      slot.g.position.set(p.x, 0.02 + drop, -p.y);
      slot.g.rotation.y = slot.spin;
      const v = Math.hypot(p.vx, p.vy);
      const last = slot.trail[0];
      if (!last || Math.hypot(last[0] - p.x, last[1] - p.y) > 0.16) { slot.trail.unshift([p.x, p.y]); if (slot.trail.length > RIBBON) slot.trail.pop(); } else if (slot.trail.length > 2 && v < 6) slot.trail.pop();
      const show = v > 6 && slot.trail.length > 3;
      slot.ribbon.visible = show;
      if (show) {
        const pos = slot.ribbon.geometry.attributes.position;
        const col = slot.ribbon.geometry.attributes.color;
        const n = slot.trail.length;
        for (let r = 0; r < 3; r++) for (let i = 0; i < RIBBON; i++) {
          const a = slot.trail[Math.min(i, n - 1)];
          const b = slot.trail[Math.min(i + 1, n - 1)];
          const c = i === 0 ? [p.x, p.y] : a;
          let dx = c[0] - b[0];
          let dy = c[1] - b[1];
          const l = Math.hypot(dx, dy) || 1;
          dx /= l; dy /= l;
          const f = 1 - Math.min(i, n - 1) / (n - 1);
          const off = (r - 1) * 0.25 * (0.55 + f * 0.45);
          const wide = 0.085 * f + 0.004;
          const hgt = 0.14 + Math.sin(i * 0.5 + r * 2 + time * 9) * 0.05;
          const o = (r * RIBBON + i) * 2;
          pos.setXYZ(o, c[0] - dy * (off + wide), hgt, -(c[1] + dx * (off + wide)));
          pos.setXYZ(o + 1, c[0] - dy * (off - wide), hgt, -(c[1] + dx * (off - wide)));
          const q = (p.hot > 0 ? HOT : RIB)[r];
          col.setXYZ(o, q.r, q.g, q.b);
          col.setXYZ(o + 1, q.r, q.g, q.b);
        }
        pos.needsUpdate = col.needsUpdate = true;
      }
    }
    for (const [kind, m] of Object.entries(items)) { m.visible = s.item?.kind === kind; if (m.visible) { m.position.set(s.item.x, 0.12 + Math.sin(time * 3) * 0.06, -s.item.y); m.rotation.y = time * 1.4; } }
    itemDisc.visible = Boolean(s.item);
    if (s.item) itemDisc.position.set(s.item.x, 0, -s.item.y);

    for (const q of stars) { q.t -= dt; q.m.visible = q.t > 0; if (q.m.visible) { const f = 1 - q.t / 0.32; q.m.scale.setScalar(q.s * (f < 0.3 ? f / 0.3 : 1 - (f - 0.3) * 0.9)); q.m.quaternion.copy(camera.quaternion); q.m.rotateZ(q.s * 7); } }
    bits = bits.filter((b) => (b.t -= dt) > 0);
    bits.forEach((b, i) => {
      b.vy -= 15 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < 0.06 && Math.abs(b.x) < HX && Math.abs(b.z) < HY) { b.y = 0.06; b.vy = 0; b.vx *= 0.8; b.vz *= 0.8; } else if (b.y < -1.7) { b.y = -1.7; b.vx = b.vz = 0; }
      const z = b.s * Math.min(1, b.t * 3);
      const spin = b.vy ? b.t * 9 : 0;
      conf.setMatrixAt(i, M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(spin, b.r, spin * 0.6)), S.set(z, z, z)));
      conf.setColorAt(i, b.c);
    });
    conf.count = bits.length;
    conf.visible = bits.length > 0;
    conf.instanceMatrix.needsUpdate = true;
    conf.instanceColor.needsUpdate = true;
  }

  setTable(0);
  sun.shadow.bias = -0.0006;
  return {
    stage, event, draw, setTable,
    dress(i, col, band, look) { dressed = dressed.map((d, k) => (k === i ? [col, band] : d)); pawns[i].dress(col, band, look); },
    calm() { for (const p of pawns) p.feel(0, 0); },
    setMode(next) { mode = { ...mode, zoom: 1, ...next }; fit(); },
    snap() { snap = true; },
    get upright() { return upright; },
    toField(cx, cy) {
      const r = stage.canvas.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2);
      ray.setFromCamera(ndc, camera);
      const hit = ray.ray.intersectPlane(plane, P);
      return hit ? [hit.x, -hit.z] : null;
    },
    toScreen(x, y, h = 0) { P.set(x, h, -y).project(camera); return [((P.x + 1) / 2) * host.clientWidth, ((1 - P.y) / 2) * host.clientHeight]; },
    destroy() { stage.destroy(); },
  };
}
