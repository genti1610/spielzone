// Picture of Gravity Flip: painted wooden toys in front of a lime backdrop. Upright screens turn the course by 90 degrees.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { moverPos, R } from './sim.js';

export const LOOKS = [
  { bg: '#b9cf3a', bg2: '#94ad22', toy: '#a5bd2c', dark: '#4d1f9e', light: '#ab8bea' },
  { bg: '#e0d63c', bg2: '#b7a81f', toy: '#cfc22c', dark: '#5a2193', light: '#c58ae6' },
  { bg: '#9fd46b', bg2: '#6fae40', toy: '#86c052', dark: '#3f259c', light: '#9a93f0' },
  { bg: '#8a5fdc', bg2: '#5b33ab', toy: '#7549c8', dark: '#7f9f16', light: '#cfe545' },
];
const SKIN = '#ecc695';
const INK = '#20140f';
const TAU = Math.PI * 2;

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** One geometry with a colour, moved into place. Parts of a toy are merged so each toy is one draw call. */
function part(geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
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
const merge = (list) => THREE.mergeGeometries(list);
const ball = (r, c, o, seg = 18) => part(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), c, o);
const rod = (r, l, c, o) => part(new THREE.CapsuleGeometry(r, l, 4, 12), c, o);

function eyes(z, y, gap, r, look = 0.25) {
  const out = [];
  for (const s of [-1, 1]) {
    out.push(ball(r, '#fffdf6', { at: [s * gap, y, z] }));
    out.push(ball(r * 0.52, INK, { at: [s * gap + r * look, y, z + r * 0.66] }, 12));
  }
  return out;
}

/** The runner. Every part has its origin at the joint, so arms and legs can swing and everything can fall apart. */
function createFigure(material, { suit = '#ff6d1c', hair = '#6b2a12', cap = '#ffb21c' } = {}) {
  const root = new THREE.Group();
  const add = (geometry, x, y, z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.userData.home = m.position.clone();
    root.add(m);
    return m;
  };
  const torso = new THREE.LatheGeometry([[0, 0], [0.13, 0.01], [0.17, 0.06], [0.2, 0.3], [0.21, 0.38], [0.16, 0.42], [0, 0.43]].map((p) => new THREE.Vector2(...p)), 20);
  const spikes = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.62 + (i / 8) * 1.76);
    spikes.push(part(new THREE.ConeGeometry(0.085, 0.24, 8), hair, { at: [Math.sin(a) * 0.17, 0.27 + (i % 2) * 0.03, Math.cos(a) * 0.17], rot: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9] }));
  }
  const head = merge([
    ball(0.235, SKIN, { at: [0, 0.2, 0] }, 24),
    part(new THREE.SphereGeometry(0.245, 22, 10, 0, TAU, 0, Math.PI * 0.42), hair, { at: [0, 0.21, -0.025] }),
    ...spikes, ...eyes(0.18, 0.22, 0.088, 0.078),
    part(new THREE.TorusGeometry(0.06, 0.013, 6, 14, Math.PI), INK, { at: [0.01, 0.115, 0.212], rot: [0.35, 0, Math.PI] }),
  ]);
  const hat = merge([
    part(new THREE.SphereGeometry(0.255, 22, 10, 0, TAU, 0, Math.PI * 0.46), cap, { at: [0, 0, 0], scale: [1, 0.92, 1] }),
    part(new THREE.SphereGeometry(0.2, 18, 8), cap, { at: [0, 0.03, 0.22], scale: [0.95, 0.13, 1] }),
    ball(0.045, '#fff6e4', { at: [0, 0.245, 0] }, 10),
  ]);
  const arm = () => merge([rod(0.055, 0.17, suit, { at: [0, -0.1, 0] }), ball(0.075, SKIN, { at: [0, -0.25, 0] }, 12)]);
  const leg = () => merge([rod(0.066, 0.13, suit, { at: [0, -0.09, 0] }), part(new THREE.SphereGeometry(0.1, 14, 10), INK, { at: [0, -0.2, 0.035], scale: [0.85, 0.62, 1.35] })]);
  const parts = {
    legL: add(leg(), -0.09, 0.27, 0), legR: add(leg(), 0.09, 0.27, 0),
    torso: add(part(torso, suit), 0, 0.23, 0),
    armL: add(arm(), -0.21, 0.58, 0), armR: add(arm(), 0.21, 0.58, 0),
    head: add(head, 0, 0.62, 0), hat: add(hat, 0, 0.92, 0),
  };
  // model looks towards +z, the course runs towards +x
  const pivot = new THREE.Group();
  root.position.y = -R.h / 2 / 1.14;
  const turn = new THREE.Group();
  turn.add(root);
  pivot.scale.setScalar(1.14);
  pivot.add(turn);
  return { pivot, turn, root, parts, spin: 0, run: Math.random() * 6, squash: 0, hatV: 0, loose: null, blink: 2 };
}

const PANEL = {
  hoch: ['#8f63e6', 'up'], runter: ['#6a3cc4', 'down'], sturz: ['#7c4ad8', 'right'], steig: ['#5f6fdc', 'left'],
  leicht: ['#b9a2f2', 'dot'], schwer: ['#4a2a86', 'weight'], sperre: ['#c94f86', 'lock'], '>': ['#5a2bb0', 'right'], '<': ['#5f6fdc', 'left'], '=': ['#b9a2f2', 'dot'],
};
function panelTexture(kind) {
  const [color, sign] = PANEL[kind];
  const t = canvasTexture(192, 192, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 192, 192);
    g.fillStyle = g.strokeStyle = 'rgba(255,255,255,.72)';
    g.lineWidth = 22;
    g.lineCap = g.lineJoin = 'round';
    g.translate(96, 96);
    const turn = { right: 0, down: 1, left: 2, up: 3 }[sign];
    if (turn !== undefined) {
      g.rotate((turn * Math.PI) / 2);
      g.beginPath();
      g.moveTo(-22, -44); g.lineTo(22, 0); g.lineTo(-22, 44);
      g.stroke();
    } else if (sign === 'dot') {
      for (const [x, y, r] of [[-40, -30, 22], [40, 34, 28], [34, -48, 12], [-44, 50, 13]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
    } else if (sign === 'weight') {
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.beginPath(); g.moveTo(-28, -24); g.lineTo(28, -24); g.lineTo(46, 44); g.lineTo(-46, 44); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 12; g.beginPath(); g.arc(0, -36, 14, 0, TAU); g.stroke();
    } else {
      g.fillStyle = 'rgba(255,255,255,.75)'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 13;
      g.beginPath(); g.roundRect(-36, -8, 72, 56, 10); g.fill();
      g.beginPath(); g.arc(0, -10, 23, Math.PI, 0); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createView(host) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches;
  const stage = createStage(host, { background: '#b9cf3a', fov: 20, continuous: true, environment: 0.42, maxDpr: phone ? 1.75 : 2 });
  const { scene, camera, renderer } = stage;
  renderer.toneMapping = THREE.NoToneMapping;
  const { sun, back } = addLights(scene, { radius: 13, key: 1.75, fill: 0.25, color: 0xfff3e0, fillColor: 0xffffff, mapSize: phone ? 1024 : 2048 });
  scene.add(sun.target, back.target);

  const paint = new THREE.MeshStandardMaterial({ roughness: 0.42 });
  const toyMat = new THREE.MeshStandardMaterial({ roughness: 0.42, vertexColors: true });
  const flat = new THREE.MeshLambertMaterial();

  /* ---- Backdrop ---- */
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, up: { value: new THREE.Vector2(0, 1) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec2 up; varying vec2 u; void main(){ float h = dot(u, up); vec3 c = mix(a, b, smoothstep(.1, -.5, h) * .8 + smoothstep(.2, .6, h) * .25); gl_FragColor = vec4(c, 1.); \n#include <colorspace_fragment>\n }',
    depthWrite: false,
  }));
  backdrop.renderOrder = -10;
  backdrop.position.z = -16;
  scene.add(backdrop);

  /* ---- Instanced things ---- */
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const P = v3(0, 0, 0);
  const S = v3(1, 1, 1);
  const COL = new THREE.Color();
  function batch(geometry, material, max, { cast = true, receive = true } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material, max);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    let n = 0;
    return {
      mesh,
      begin() { n = 0; },
      put(x, y, z, sx = 1, sy = 1, sz = 1, color = null, rx = 0, ry = 0, rz = 0) {
        if (n >= max) return;
        M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
        mesh.setMatrixAt(n, M);
        if (color !== null) mesh.setColorAt(n, COL.set(color));
        n += 1;
      },
      end() {
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
    };
  }
  const box = (r = 0.12, s = 2) => new THREE.RoundedBoxGeometry(1, 1, 1, s, r);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? 0.2 : 0.42;
    starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const coinGeo = merge([
    part(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 26), '#ffc021', { rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.TorusGeometry(0.25, 0.045, 8, 28), '#ffab0a'),
    part(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 20), '#ffd75c', { rot: [Math.PI / 2, 0, 0] }),
  ]);
  const quirl = [ball(0.4, '#e2311c')];
  for (const d of new THREE.IcosahedronGeometry(1, 0).attributes.position.array.reduce((l, _, i, a) => { if (i % 3 === 0) { const p = v3(a[i], a[i + 1], a[i + 2]); if (!l.some((q) => q.distanceTo(p) < 0.1)) l.push(p); } return l; }, [])) {
    const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d));
    quirl.push(part(new THREE.ConeGeometry(0.13, 0.28, 10), '#b51d12', { at: d.clone().multiplyScalar(0.46).toArray(), rot: [q.x, q.y, q.z] }));
  }
  const pegGeo = merge([
    part(new THREE.LatheGeometry([[0, 0], [0.32, 0], [0.33, 0.1], [0.24, 0.5], [0.17, 0.78], [0, 0.82]].map((p) => new THREE.Vector2(...p)), 18), '#fff'),
    ball(0.3, SKIN, { at: [0, 0.98, 0] }), ...eyes(0.24, 1.04, 0.11, 0.095, 0),
    ball(0.045, '#5c1a10', { at: [0, 0.86, 0.28] }, 10),
  ]);
  const B = {
    block: batch(box(0.1).scale(0.975, 0.975, 1.9), paint, 520),
    toggle: batch(box(0.12), paint, 90),
    cone: batch(merge([part(new THREE.ConeGeometry(0.27, 0.7, 18), '#ea3a20', { at: [0, 0.35, 0.28] }), part(new THREE.ConeGeometry(0.25, 0.62, 18), '#d12c16', { at: [0.12, 0.31, -0.34] })]), toyMat, 130),
    coin: batch(coinGeo, toyMat, 70, { receive: false }),
    star: batch(part(new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0, -0.06), '#ffcf30'), toyMat, 8, { receive: false }),
    ring: batch(merge([part(new THREE.TorusGeometry(0.5, 0.1, 12, 32), '#fff3d8'), part(new THREE.TorusGeometry(0.5, 0.06, 8, 32), '#ff7a1c', { at: [0, 0, 0.08] })]), toyMat, 8, { receive: false }),
    knob: batch(merge([part(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 24), '#fff3d8', { at: [0, 0.06, 0] })]), toyMat, 12),
    button: batch(new THREE.SphereGeometry(0.32, 22, 10, 0, TAU, 0, Math.PI / 2), paint, 12),
    jump: batch(merge([part(new THREE.CylinderGeometry(0.44, 0.44, 0.09, 24), '#ff7a1c', { at: [0, 0.28, 0] }), part(new THREE.TorusGeometry(0.44, 0.05, 8, 28), '#fff3d8', { at: [0, 0.28, 0], rot: [Math.PI / 2, 0, 0] }), ...[0.08, 0.18].map((y) => part(new THREE.TorusGeometry(0.28, 0.035, 6, 20), '#53443c', { at: [0, y, 0], rot: [Math.PI / 2 + 0.15, 0, 0] }))]), toyMat, 12),
    lift: batch(box(0.16), paint, 24),
    ball: batch(merge([ball(0.5, '#e2311c', {}, 26), part(new THREE.TorusGeometry(0.485, 0.05, 8, 36), '#fff3d8')]), toyMat, 14),
    quirl: batch(merge(quirl), toyMat, 14),
    rope: batch(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), paint, 60, { cast: false }),
    peg: batch(pegGeo, toyMat, 24, { cast: false }),
    shelf: batch(box(0.1), flat, 60, { cast: false, receive: false }),
    toyBall: batch(new THREE.SphereGeometry(1, 24, 16), flat, 40, { cast: false, receive: false }),
    toyCone: batch(new THREE.ConeGeometry(1, 2, 28), flat, 30, { cast: false, receive: false }),
    bit: batch(new THREE.BoxGeometry(1, 1, 1), paint, 160, { receive: false }),
    puff: batch(new THREE.SphereGeometry(1, 10, 8), flat, 90, { cast: false, receive: false }),
  };

  const textures = {};
  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const panels = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(panelGeo, new THREE.MeshLambertMaterial());
    m.receiveShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });

  const checker = canvasTexture(256, 32, (g) => { for (let i = 0; i < 32; i++) { g.fillStyle = (i + (i >> 4)) % 2 ? '#fff6e4' : '#20140f'; g.fillRect((i % 16) * 16, (i >> 4) * 16, 16, 16); } });
  const goal = new THREE.Group();
  for (const y of [1, 7]) {
    const m = new THREE.Mesh(new THREE.RoundedBoxGeometry(0.35, 1.5, 0.35, 3, 0.1), new THREE.MeshStandardMaterial({ color: '#ff6d1c', roughness: 0.4 }));
    m.position.set(0, y === 1 ? 1.75 : 6.25, -0.9);
    goal.add(m);
  }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.9, 20, 1), new THREE.MeshStandardMaterial({ map: checker, side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.rotation.z = Math.PI / 2;
  cloth.position.set(0, 4, -0.9);
  goal.add(cloth);
  scene.add(goal);

  const flagGeo = merge([part(new THREE.CylinderGeometry(0.045, 0.045, 1.7, 10), '#fff3d8', { at: [0, 0.85, 0] }), ball(0.09, '#fff3d8', { at: [0, 1.72, 0] }, 10)]);
  const clothGeo = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.85, 0.28), new THREE.Vector2(0, 0.56)]), { depth: 0.05, bevelEnabled: false });
  const flags = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    const cloth2 = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ color: '#fff3d8', roughness: 0.6 }));
    cloth2.position.y = 0.2;
    g.add(new THREE.Mesh(flagGeo, toyMat), cloth2);
    g.children.forEach((c) => { c.castShadow = true; });
    g.userData.cloth = cloth2;
    g.visible = false;
    scene.add(g);
    return g;
  });

  const hero = createFigure(toyMat);
  const twin = createFigure(toyMat, { suit: '#fff3d8', hair: '#7b45c9', cap: '#7b45c9' });
  scene.add(hero.pivot, twin.pivot);
  twin.pivot.visible = false;

  /* ---- State of the picture ---- */
  let look = LOOKS[0];
  let run = null;
  let tileKey = '';
  let time = 0;
  let camX = 0;
  let roll = 0;
  let shake = 0;
  let upright = false;
  let across = 9.6;
  let along = 16;
  let lead = 0.24;
  let bits = [];
  let puffs = [];
  let seenSwitch = {};
  let menu = false;
  let leadNow = 0.4;

  stage.onResize((w, h) => {
    upright = h > w * 1.05;
    const a = upright ? h / w : w / h;
    across = upright ? 8.5 : Math.max(9.4, 17.6 / a);
    along = across * a;
    lead = upright ? 0.27 : 0.23;
    const vertical = upright ? along : across;
    camera.userData.dist = vertical / 2 / Math.tan((camera.fov * Math.PI) / 360);
  });

  function setLook(i) {
    look = LOOKS[i];
    backdrop.material.uniforms.a.value.set(look.bg);
    backdrop.material.uniforms.b.value.set(look.bg2);
    scene.background.set(look.bg);
    tileKey = '';
  }
  setLook(0);

  function resetFigure(f) {
    f.loose = null;
    f.spin = 0;
    f.squash = 0;
    for (const m of Object.values(f.parts)) { m.position.copy(m.userData.home); m.rotation.set(0, 0, 0); }
  }

  function setRun(next, { fresh = true } = {}) {
    run = next;
    resetFigure(hero);
    resetFigure(twin);
    hero.spin = next.a.g > 0 ? 1 : 0;
    if (fresh) { tileKey = ''; seenSwitch = {}; bits = []; }
    camX = next.x;
  }

  function drawTiles() {
    const { course } = run;
    for (const k of ['block', 'cone', 'shelf', 'toyBall', 'toyCone', 'peg']) B[k].begin();
    const from = camX - along * 0.5 - 6;
    const to = camX + along + 6;
    const tile = (c, y) => B.block.put(c + 0.5, y + 0.5, -0.2, 1, 1, 1, (c + y) % 2 ? look.dark : look.light);
    for (let c = Math.floor(from); c < 0; c++) { tile(c, 0); tile(c, 7); }
    for (const p of course.parts) {
      if (p.x0 + p.w < from || p.x0 > to) continue;
      p.rows.forEach((row, r) => {
        for (let i = 0; i < p.w; i++) {
          const ch = row[i];
          const c = p.x0 + i;
          const y = 7 - r;
          if (ch === '#') tile(c, y);
          else if (ch === '^') B.cone.put(c + 0.5, y, 0);
          else if (ch === 'v') B.cone.put(c + 0.5, y + 1, 0, 1, 1, 1, null, Math.PI);
        }
      });
    }
    // backdrop toys: trees, balls and shelves with spectators; the same place always looks the same
    const lo = Math.floor((from - 10) / 5);
    const hi = Math.ceil((to + 10) / 5);
    for (let i = lo; i <= hi; i++) {
      const h = (n) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return s - Math.floor(s); };
      const x = i * 5 + h(1) * 2.5;
      const z = -9 - h(2) * 3;
      const size = 0.9 + h(3) * 1.1;
      if (h(4) < 0.45) {
        B.toyCone.put(x, -0.2 + size, z, size, size * 1.1, size, look.toy);
        B.toyCone.put(x, 0.9 + size * 1.7, z, size * 0.72, size * 0.85, size * 0.72, look.toy);
      } else if (h(4) < 0.75) {
        B.shelf.put(x, 0.4, z, 0.5, 3.6 + size, 0.5, look.toy);
        B.toyBall.put(x, 2.6 + size, z, size, size, size, look.toy);
      }
      if (h(5) < 0.5) for (const s of [-0.9, 0, 0.8]) B.toyBall.put(x + 2 + s * 1.3, 5.6 + h(6) * 2.4 + (s ? 0 : 0.35), z - 1, s ? 0.8 : 1.1, s ? 0.6 : 0.95, 0.6, look.toy);
      if (h(7) < 0.42) {
        const top = h(8) < 0.35;
        const y = top ? 5.6 : 1.5 + h(9) * 0.8;
        for (let k = 0; k < 3; k++) B.shelf.put(x + k, y, -4.4, 0.96, 0.96, 1.4, (k + i) % 2 ? look.toy : look.bg2);
        const n = 1 + Math.floor(h(10) * 2.6);
        for (let k = 0; k < n; k++) B.peg.put(x + 0.1 + k * 0.95, top ? y - 0.5 : y + 0.5, -4.3, 0.95, 0.95, 0.95, ['#fff3d8', '#ffd9a0', '#ffb98a'][(k + i + 90) % 3], top ? Math.PI : 0, top ? Math.PI + 0.3 : -0.4, 0);
      }
    }
    for (const k of ['block', 'cone', 'shelf', 'toyBall', 'toyCone', 'peg']) B[k].end();
  }

  function drawThings(px) {
    const { course } = run;
    const from = camX - along * 0.5;
    const to = camX + along;
    const on = ['toggle', 'coin', 'star', 'ring', 'knob', 'button', 'jump', 'lift', 'ball', 'quirl', 'rope'];
    for (const k of on) B[k].begin();
    let np = 0;
    const panel = (kind, x0, x1) => {
      const m = panels[np++];
      if (!m) return;
      const w = x1 - x0;
      m.visible = true;
      m.position.set((x0 + x1) / 2, 4, -1.32);
      m.scale.set(w, 6.05, 1);
      const t = (textures[kind] ||= panelTexture(kind));
      if (m.material.map !== t) { m.material.map = t; m.material.needsUpdate = true; }
      t.repeat.set(Math.max(1, Math.round(w / 2)), 3);
      const d = PANEL[kind][1];
      const s = calm ? 0 : time * 0.7;
      t.offset.set(d === 'right' ? -s : d === 'left' ? s : 0, d === 'up' ? -s : d === 'down' ? s : d === 'dot' ? -s * 0.2 : 0);
    };
    for (const p of course.parts) {
      if (p.x0 + p.w < from - 2 || p.x0 > to + 4) continue;
      const state = run.swPart === p.i ? run.sw % 2 : 0;
      const k = (seenSwitch[p.i] = (seenSwitch[p.i] ?? 0) + ((state - (seenSwitch[p.i] ?? 0)) * 0.25));
      p.rows.forEach((row, r) => {
        for (let i = 0; i < p.w; i++) {
          const ch = row[i];
          if (ch !== 'A' && ch !== 'B') continue;
          const s = 0.24 + 0.73 * (ch === 'A' ? 1 - k : k);
          B.toggle.put(p.x0 + i + 0.5, 7.5 - r, -0.2, s, s, s * (s > 0.6 ? 1.9 : 1), ch === 'A' ? '#ffa51f' : '#fff3d8', 0, 0, s < 0.4 ? time : 0);
        }
      });
      for (const [a, b, kind] of p.z) panel(kind, p.x0 + a, p.x0 + b);
      for (const m of p.marks) {
        const gone = run.used.has(m.id);
        const edge = m.y + m.side * 0.5;
        const bob = Math.sin(time * 2.4 + m.x) * 0.06;
        if (m.k === 'o') { if (!gone) B.coin.put(m.x, m.y + bob, 0.1, 1, 1, 1, null, 0, time * 2.2 + m.x * 0.5); }
        else if (m.k === 'S') { if (!gone) B.star.put(m.x, m.y + bob, 0.15, 1.15, 1.15, 1.15, null, 0, Math.sin(time * 1.7) * 0.7, upright ? -Math.PI / 2 : 0); }
        else if (m.k === 'O') { if (!gone) B.ring.put(m.x, m.y, 0.1, 1, 1, 1, null, Math.sin(time * 2) * 0.25, Math.cos(time * 2) * 0.35); }
        else if (m.k === 's') {
          B.knob.put(m.x, edge, 0, 1, 1, 1, null, m.side > 0 ? Math.PI : 0);
          B.button.put(m.x, edge - m.side * 0.1, 0, 1, gone ? 0.3 : 1, 1, gone ? '#8bbf2b' : '#ff7a1c', m.side > 0 ? Math.PI : 0);
        } else if (m.k === 'j') {
          const near = Math.max(0, 1 - Math.abs(px - m.x) * 0.9);
          B.jump.put(m.x, edge, 0, 1, gone ? 1 + near * 0.9 : 1, 1, null, m.side > 0 ? Math.PI : 0);
        } else panel(m.k, m.x - 0.5, m.x + 1.5);
      }
      for (const m of p.movers) {
        if (m.x < from - 14 || m.x > to + 16) continue;
        const [x, y] = moverPos(m, px);
        if (m.k === 'kugel') { if (Math.abs(x - px) < along) B.ball.put(x, y, 0, 1, 1, 1, null, 0, 0.35, (x - m.x) * -2); }
        else if (m.k === 'quirl') {
          B.quirl.put(x, y, 0, 1, 1, 1, null, time * 2, time * 1.4);
          B.rope.put(x, 4, -0.2, 1, 6, 1, '#fff3d8');
        } else if (m.k === 'stampf') {
          B.lift.put(x, y, -0.15, m.w, m.h, 1.7, '#f2b768');
          const end = -Math.sign(m.amp);
          B.lift.put(x, y + end * (m.h / 2 - 0.16), -0.15, m.w + 0.14, 0.34, 1.84, '#e2311c');
          B.rope.put(x, y - end * (m.h / 2 + 2), -0.15, 5, 4, 5, '#d79648');
        } else {
          B.lift.put(x, y, -0.15, m.w, m.h, 1.6, '#f2b768');
          for (const s of [-1, 1]) B.rope.put(x + s * (m.w / 2 - 0.45), 4, -0.75, 1.3, 6.4, 1.3, '#fff3d8');
          for (const s of [-1, 1]) B.button.put(x + s * (m.w / 2 - 0.45), y, 0.62, 0.45, 0.45, 0.45, '#c97f2c', Math.PI / 2);
        }
      }
    }
    for (let i = np; i < panels.length; i++) panels[i].visible = false;
    for (const k of on) B[k].end();
    goal.visible = course.goal < to + 3;
    goal.position.x = course.goal;
    cloth.rotation.x = calm ? 0 : Math.sin(time * 2) * 0.12;
    flags.forEach((f, i) => {
      const x = course.flags[i];
      f.visible = x !== undefined && x > from - 2 && x < to + 4;
      if (!f.visible) return;
      f.position.set(x, 1, -0.95);
      const hit = run.x >= x;
      const { cloth: c } = f.userData;
      c.position.y += ((hit ? 1.1 : 0.15) - c.position.y) * 0.12;
      c.material.color.set(hit ? '#ff6d1c' : '#fff3d8');
      c.rotation.y = calm ? 0 : Math.sin(time * 3) * 0.25;
    });
  }

  function poseFigure(f, p, x, dt) {
    const { parts } = f;
    if (f.loose) {
      for (const [m, s] of f.loose) {
        s.v.y += s.g * 24 * dt;
        m.position.addScaledVector(s.v, dt);
        m.rotation.x += s.w.x * dt; m.rotation.y += s.w.y * dt; m.rotation.z += s.w.z * dt;
      }
      return;
    }
    f.pivot.position.set(x, p.y, 0.1);
    const target = p.g > 0 ? 1 : 0;
    f.spin += (target - f.spin) * Math.min(1, dt * 13);
    if (Math.abs(target - f.spin) < 0.004) f.spin = target;
    f.squash += (0 - f.squash) * Math.min(1, dt * 11);
    const a = f.spin * Math.PI;
    f.pivot.rotation.set(0, 0, a);
    f.turn.rotation.y = a + Math.PI / 2;
    const speed = run.course.v * run.speed * run.tempo;
    if (!run.dead) f.run += dt * speed * 1.75;
    const s = Math.sin(f.run);
    const lean = Math.max(-0.2, Math.min(0.35, (speed - 7) * 0.04));
    const air = p.ground ? 0 : 1;
    f.root.scale.set(1 + f.squash * 0.35, 1 - f.squash * 0.35, 1 + f.squash * 0.35);
    const side = 1 - f.spin * 2;
    f.root.rotation.x = lean;
    parts.legL.rotation.x = air ? 0.7 : s * 1.05;
    parts.legR.rotation.x = air ? -0.5 : -s * 1.05;
    parts.armL.rotation.x = air ? -2.3 : -s * 1.15;
    parts.armR.rotation.x = air ? -1.6 : s * 1.15;
    parts.armL.rotation.z = -0.35 - air * 0.6;
    parts.armR.rotation.z = 0.35 + air * 0.6;
    const hop = air ? 0 : Math.abs(Math.cos(f.run)) * 0.045;
    parts.torso.position.y = 0.23 + hop;
    parts.head.position.y = 0.62 + hop;
    parts.head.rotation.y = -side * 0.95;
    parts.head.rotation.z = Math.sin(f.run) * 0.05;
    // the cap stays behind when the figure turns over
    const want = p.ground ? 0 : Math.min(0.34, Math.abs(p.vy) * 0.022);
    f.hatV += ((want - (parts.hat.position.y - 0.96 - hop)) * 190 - f.hatV * 15) * dt;
    parts.hat.position.y = Math.max(0.95 + hop, parts.hat.position.y + f.hatV * dt);
    parts.hat.rotation.y = parts.head.rotation.y;
    parts.hat.rotation.x = -0.12 - (parts.hat.position.y - 0.96) * 0.9;
  }

  function crash(f, p, why) {
    f.loose = Object.values(f.parts).map((m) => [m, {
      g: -1, v: v3((Math.random() - 0.5) * 5, 2 + Math.random() * 5, (Math.random() - 0.2) * 5 - (why === 'wand' ? 3 : 0)), w: v3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6),
    }]);
    shake = calm ? 0 : 1;
    burst(f.pivot.position.x, p.y, ['#ff6d1c', '#ecc695', '#ffb21c'], 16, 7);
  }

  function burst(x, y, colors, n, power) {
    for (let i = 0; i < n && bits.length < 150; i++) {
      const a = Math.random() * TAU;
      const s = power * (0.35 + Math.random() * 0.65);
      bits.push({ x, y, z: 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: Math.random() * 3, t: 0.7 + Math.random() * 0.5, r: Math.random() * 6, s: 0.08 + Math.random() * 0.1, c: colors[i % colors.length] });
    }
  }
  function dust(x, y, g, n = 7) {
    for (let i = 0; i < n && puffs.length < 85; i++) puffs.push({ x: x + (Math.random() - 0.5) * 0.4, y: y + g * R.h * 0.48, z: 0.2 + Math.random() * 0.5, vx: (Math.random() - 0.7) * 3, vy: -g * Math.random() * 1.4, t: 0.4, s: 0.08 + Math.random() * 0.1 });
  }

  function event(e) {
    if (!run) return;
    const { x, a } = run;
    if (e.k === 'flip') { hero.squash = -0.8; dust(x, a.y, -a.g, 6); }
    else if (e.k === 'land') { hero.squash = 0.9; dust(x, a.y, a.g, 8); }
    else if (e.k === 'coin') burst(e.m.x, e.m.y, ['#ffcf30', '#fff3d8'], e.m.k === 'S' ? 22 : 6, e.m.k === 'S' ? 7 : 3.4);
    else if (e.k === 'ring') burst(e.m.x, e.m.y, ['#fff3d8', '#ff7a1c'], 12, 5);
    else if (e.k === 'schalter') { shake = Math.max(shake, calm ? 0 : 0.25); burst(e.m.x, e.m.y, ['#ffa51f', '#fff3d8'], 8, 4); }
    else if (e.k === 'twin') { resetFigure(twin); twin.spin = run.b.g > 0 ? 1 : 0; burst(x, run.b.y, ['#fff3d8', '#7b45c9'], 14, 5); }
    else if (e.k === 'twinOff') burst(x, twin.pivot.position.y, ['#fff3d8', '#7b45c9'], 14, 5);
    else if (e.k === 'dead') { if (run.deadB) crash(twin, run.b, e.why); else crash(hero, a, e.why); }
    else if (e.k === 'goal') for (let i = 0; i < 4; i++) burst(run.course.goal + 1, 1.5 + i * 1.7, ['#ff6d1c', '#ffcf30', '#fff3d8', '#7b45c9', '#e2311c'], 26, 8);
  }

  function draw(px, dt) {
    if (!run) return;
    time += dt;
    leadNow += ((menu ? (upright ? 0.56 : 0.27) : lead) - leadNow) * Math.min(1, dt * 4);
    const ahead = along * (0.5 - leadNow);
    const target = Math.min(px, run.course.goal + 1.5);
    camX += (target - camX) * Math.min(1, dt * 14);
    if (Math.abs(target - camX) > 6) camX = target;
    const cx = camX + ahead;
    const zone = run.zone;
    const want = calm ? 0 : zone === 'sturz' ? -0.2 : zone === 'steig' ? 0.2 : 0;
    roll += (want - roll) * Math.min(1, dt * 3.5);
    shake = Math.max(0, shake - dt * 3);
    const j = shake * shake * 0.25;
    const base = upright ? -Math.PI / 2 : 0;
    const up = v3(-Math.sin(base + roll), Math.cos(base + roll), 0);
    camera.position.set(cx + (Math.random() - 0.5) * j, 4 + (Math.random() - 0.5) * j, camera.userData.dist * (1 + Math.abs(roll) * 0.35));
    camera.up.copy(up);
    camera.lookAt(camera.position.x, camera.position.y, 0);
    const right = v3(up.y, -up.x, 0);
    sun.target.position.set(cx, 4, 0);
    sun.position.copy(sun.target.position).addScaledVector(right, -7).addScaledVector(up, 12).add(v3(0, 0, 16));
    back.target.position.copy(sun.target.position);
    back.position.copy(sun.target.position).addScaledVector(right, 9).addScaledVector(up, -6).add(v3(0, 0, 10));
    backdrop.position.x = cx;
    backdrop.position.y = 4;
    backdrop.scale.setScalar(Math.max(across, along) * 2.6);
    backdrop.material.uniforms.up.value.set(up.x, up.y).multiplyScalar(1.6);

    const id = `${Math.floor(camX / 5)}|${run.course.parts.length}|${along | 0}`;
    if (id !== tileKey) { tileKey = id; drawTiles(); }
    drawThings(px);
    poseFigure(hero, run.a, px, dt);
    twin.pivot.visible = Boolean(run.b) || Boolean(twin.loose && run.dead);
    if (run.b || twin.loose) poseFigure(twin, run.b || run.a, px, dt);

    B.bit.begin();
    bits = bits.filter((b) => (b.t -= dt) > 0);
    for (const b of bits) {
      b.vy -= 13 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += dt * 9;
      const s = b.s * Math.min(1, b.t * 4);
      B.bit.put(b.x, b.y, b.z, s, s, s * 0.5, b.c, b.r, b.r * 0.7);
    }
    B.bit.end();
    B.puff.begin();
    puffs = puffs.filter((b) => (b.t -= dt) > 0);
    for (const b of puffs) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      const s = b.s * Math.min(1, b.t * 5);
      B.puff.put(b.x, b.y, b.z, s, s, s, '#fff6e4');
    }
    B.puff.end();
  }

  return {
    stage, setLook, setRun, event, draw,
    get upright() { return upright; },
    set menu(on) { menu = on; },
    destroy() {
      Object.values(textures).forEach((t) => t.dispose());
      stage.destroy();
    },
  };
}
