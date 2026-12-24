// Picture of Gravity Flip: halls of dark stone with lit edges. Upright screens turn the course by 90 degrees.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { moverPos, R } from './sim.js';

// glow: haze behind the arches, deep: where the light ends, stone: blocks, edge: light on every surface to walk on,
// near/far: arches in front of the haze, lift: moving stone
export const LOOKS = [
  { glow: '#625bb4', deep: '#100e2a', stone: '#3a3569', edge: '#c3bcff', near: '#1f1c47', far: '#3a3678', lift: '#7a72bd' },
  { glow: '#33868a', deep: '#06191e', stone: '#1f4d54', edge: '#a4ecdd', near: '#0d3036', far: '#1c565c', lift: '#4c8d8a' },
  { glow: '#99508f', deep: '#1c0a20', stone: '#5a2f5d', edge: '#f6bdf0', near: '#34163a', far: '#65326a', lift: '#9a639b' },
  { glow: '#a8765a', deep: '#1c100f', stone: '#5e443e', edge: '#ffdcb4', near: '#35221f', far: '#6b483c', lift: '#9f7b66' },
];
const DANGER = '#ff4a26';
const DARK = '#2a0c0a';
const IVORY = '#f6eefc';
const GOLD = '#ffc24d';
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

/** Tapered limb that hangs down from its joint. */
const limb = (length, top, end, color) => merge([
  part(new THREE.CylinderGeometry(top, end, length, 14, 1), color, { at: [0, -length / 2, 0] }),
  ball(top, color, {}, 14), ball(end, color, { at: [0, -length, 0] }, 12),
]);

/** The runner: slender, without a face, in a long coat. Every part has its origin at the joint. */
function createFigure(material, { coat = IVORY, legs = '#6d6794', cape = '#8d7dff' } = {}) {
  const root = new THREE.Group();
  const add = (geometry, x, y, z, parent = root) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.userData.home = m.position.clone();
    parent.add(m);
    return m;
  };
  const torso = new THREE.LatheGeometry([[0, -0.12], [0.135, -0.13], [0.128, -0.02], [0.092, 0.12], [0.112, 0.3], [0.122, 0.37], [0.09, 0.42], [0.036, 0.445], [0.034, 0.49], [0, 0.49]].map((p) => new THREE.Vector2(...p)), 26);
  const body = part(torso, coat, { scale: [1.05, 1, 0.78] });
  const belt = part(new THREE.TorusGeometry(0.094, 0.012, 8, 26), legs, { at: [0, 0.12, 0], rot: [Math.PI / 2, 0, 0], scale: [1.05, 0.8, 1] });
  const head = merge([
    part(new THREE.SphereGeometry(0.1, 26, 20), coat, { at: [0, 0.1, 0.012], scale: [0.86, 1.2, 1] }),
    // a dark visor instead of a face
    part(new THREE.SphereGeometry(0.1, 24, 10, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.4, Math.PI * 0.17), '#1a1530', { at: [0, 0.1, 0.016], scale: [0.89, 1.23, 1.04] }),
  ]);
  // cape: a flat open cone that hangs from the shoulders
  const cloth = part(new THREE.CylinderGeometry(0.07, 0.21, 0.6, 24, 8, true), cape, { at: [0, -0.29, -0.03], scale: [0.95, 1, 0.42] });
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.max(0, -pos.getY(i)) / 0.6;
    // the hem swings out and runs into two points
    pos.setZ(i, pos.getZ(i) * (1 - k * 0.35) - k * k * 0.13);
    pos.setY(i, pos.getY(i) - k ** 3 * 0.1 * Math.abs(pos.getX(i)) / 0.2);
  }
  cloth.computeVertexNormals();
  const parts = {};
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const leg = add(limb(0.24, 0.056, 0.04, legs), s * 0.06, 0.47, 0);
    const shin = add(merge([limb(0.2, 0.04, 0.026, legs), part(new THREE.SphereGeometry(0.04, 14, 10), legs, { at: [0, -0.21, 0.035], scale: [0.8, 0.6, 1.9] })]), 0, -0.24, 0, leg);
    const arm = add(limb(0.18, 0.038, 0.028, coat), s * 0.135, 0.87, 0);
    const fore = add(merge([limb(0.15, 0.028, 0.02, coat), ball(0.028, legs, { at: [0, -0.17, 0] }, 12)]), 0, -0.18, 0, arm);
    Object.assign(parts, { [`leg${side}`]: leg, [`arm${side}`]: arm });
    leg.userData.low = shin;
    arm.userData.low = fore;
  }
  parts.torso = add(merge([body, belt]), 0, 0.5, 0);
  parts.head = add(head, 0, 0.965, 0);
  parts.cape = add(cloth, 0, 0.92, -0.02);
  // model looks towards +z, the course runs towards +x
  const pivot = new THREE.Group();
  root.position.y = -R.h / 2 / 1.03;
  const turn = new THREE.Group();
  turn.add(root);
  pivot.scale.setScalar(1.03);
  pivot.add(turn);
  return { pivot, turn, root, parts, spin: 0, run: Math.random() * 6, squash: 0, wind: 0.5, loose: null };
}

const PANEL = {
  hoch: ['#6a5cf0', 'up'], runter: ['#4a3ec2', 'down'], sturz: ['#a24fe0', 'right'], steig: ['#3d78d6', 'left'],
  leicht: ['#3f9dc4', 'both'], schwer: ['#54469a', 'weight'], sperre: ['#d8386c', 'lock'], '>': ['#a24fe0', 'right'], '<': ['#3d78d6', 'left'], '=': ['#7f7aa8', 'bar'],
};
function panelTexture(kind) {
  const [color, sign] = PANEL[kind];
  const t = canvasTexture(192, 192, (g) => {
    g.globalAlpha = 0.42;
    g.fillStyle = color;
    g.fillRect(0, 0, 192, 192);
    g.globalAlpha = 1;
    g.fillStyle = g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 8;
    g.lineCap = g.lineJoin = 'round';
    g.translate(96, 96);
    const turn = { right: 0, down: 1, left: 2, up: 3 }[sign];
    if (turn !== undefined) {
      g.rotate((turn * Math.PI) / 2);
      g.beginPath();
      g.moveTo(-22, -44); g.lineTo(22, 0); g.lineTo(-22, 44);
      g.stroke();
    } else if (sign === 'both') {
      g.beginPath();
      g.moveTo(-34, -14); g.lineTo(0, -48); g.lineTo(34, -14); g.moveTo(-34, 14); g.lineTo(0, 48); g.lineTo(34, 14);
      g.stroke();
    } else if (sign === 'bar') {
      g.beginPath(); g.moveTo(-34, -12); g.lineTo(34, -12); g.moveTo(-34, 12); g.lineTo(34, 12); g.stroke();
    } else if (sign === 'weight') {
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.moveTo(-28, -24); g.lineTo(28, -24); g.lineTo(46, 44); g.lineTo(-46, 44); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 9; g.beginPath(); g.arc(0, -36, 14, 0, TAU); g.stroke();
    } else {
      g.fillStyle = 'rgba(255,255,255,.55)'; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 9;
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
  const stage = createStage(host, { background: '#100e2a', fov: 20, continuous: true, environment: 0.2, maxDpr: phone ? 1.75 : 2 });
  const { scene, camera, renderer } = stage;
  renderer.toneMapping = THREE.NoToneMapping;
  const { sun, back } = addLights(scene, { radius: 13, key: 2.1, fill: 0.55, color: 0xfff0e2, fillColor: 0xa9b4ff, mapSize: phone ? 1024 : 2048 });
  scene.add(sun.target, back.target);

  const stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const lit = (color, strength, roughness = 0.45) => new THREE.MeshStandardMaterial({ roughness, vertexColors: true, emissive: color, emissiveIntensity: strength });
  const goldMat = lit('#ff9a1f', 0.42, 0.32);
  const dangerMat = lit('#ff2a08', 0.4, 0.4);
  const plainMat = lit('#ffffff', 0.06);
  const heroMat = lit('#cfc2ff', 0.09, 0.62);
  heroMat.side = THREE.DoubleSide;
  const shine = new THREE.MeshBasicMaterial();
  const flat = new THREE.MeshBasicMaterial();
  // a warm lamp travels with the runner
  const lamp = new THREE.PointLight(0xfff0dc, 11, 9, 1.7);
  scene.add(lamp);

  /* ---- Backdrop ---- */
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, up: { value: new THREE.Vector2(0, 1) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec2 up; varying vec2 u; void main(){ float h = dot(u, up); float d = length(vec2(dot(u, vec2(up.y, -up.x)) * .55, h + .02)); vec3 c = mix(a, b, smoothstep(.02, .3, d)); gl_FragColor = vec4(c, 1.); \n#include <colorspace_fragment>\n }',
    depthWrite: false,
  }));
  backdrop.renderOrder = -10;
  backdrop.position.z = -24;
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
  const box = (r = 0.03, s = 1) => new THREE.RoundedBoxGeometry(1, 1, 1, s, r);
  const coinGeo = merge([
    part(new THREE.TorusGeometry(0.22, 0.036, 10, 32), GOLD),
    part(new THREE.OctahedronGeometry(0.1), '#ffe2a0', { scale: [0.8, 1.25, 0.8] }),
  ]);
  // rotor: dark core with blades in every direction
  const quirl = [ball(0.3, DARK), part(new THREE.TorusGeometry(0.31, 0.03, 8, 30), DANGER)];
  for (const d of new THREE.IcosahedronGeometry(1, 0).attributes.position.array.reduce((l, _, i, a) => { if (i % 3 === 0) { const p = v3(a[i], a[i + 1], a[i + 2]); if (!l.some((q) => q.distanceTo(p) < 0.1)) l.push(p); } return l; }, [])) {
    const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d));
    quirl.push(part(new THREE.ConeGeometry(0.1, 0.42, 4), DANGER, { at: d.clone().multiplyScalar(0.42).toArray(), rot: [q.x, q.y, q.z] }));
  }
  const blade = (r, h, x, z, turn) => part(new THREE.ConeGeometry(r, h, 4), DANGER, { at: [x, h / 2, z], rot: [0, turn, 0] });
  // one bay of an arcade: wall with a round arch, 6 wide
  const bay = new THREE.Shape();
  bay.moveTo(-3, -9); bay.lineTo(-1.95, -9); bay.lineTo(-1.95, 1.6); bay.absarc(0, 1.6, 1.95, Math.PI, 0, true); bay.lineTo(1.95, -9); bay.lineTo(3, -9); bay.lineTo(3, 14); bay.lineTo(-3, 14);
  const bayGeo = new THREE.ShapeGeometry(bay, 22);
  const reveal = new THREE.Shape();
  reveal.moveTo(1.95, -9); reveal.lineTo(1.95, 1.6); reveal.absarc(0, 1.6, 1.95, 0, Math.PI * 0.62, false);
  reveal.absarc(-0.34, 1.6, 1.95, Math.PI * 0.62, 0, true); reveal.lineTo(1.61, -9);
  const revealGeo = new THREE.ShapeGeometry(reveal, 22);
  const shaftMap = canvasTexture(64, 256, (g) => {
    const across1 = g.createLinearGradient(0, 0, 64, 0);
    across1.addColorStop(0, 'rgba(255,255,255,0)'); across1.addColorStop(0.35, 'rgba(255,255,255,.9)'); across1.addColorStop(0.7, 'rgba(255,255,255,.6)'); across1.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = across1;
    g.fillRect(0, 0, 64, 256);
    const down = g.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, 'rgba(0,0,0,0)'); down.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = down;
    g.fillRect(0, 0, 64, 256);
  });
  const shaftMat = new THREE.MeshBasicMaterial({ map: shaftMap, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
  const B = {
    block: batch(new THREE.BoxGeometry(1, 1, 2.4), stoneMat, 620),
    trim: batch(new THREE.BoxGeometry(1, 1, 1), shine, 900, { cast: false, receive: false }),
    toggle: batch(box(0.05), paint, 90),
    cone: batch(merge([blade(0.24, 0.72, 0, 0.3, Math.PI / 4), blade(0.17, 0.5, -0.24, 0.12, 0.3), blade(0.17, 0.54, 0.25, 0.05, 0.9), blade(0.2, 0.6, 0.02, -0.4, 0.5)]), dangerMat, 130),
    coin: batch(coinGeo, goldMat, 70, { receive: false }),
    star: batch(merge([part(new THREE.OctahedronGeometry(0.34), '#ffd98a', { scale: [0.82, 1.25, 0.82] }), part(new THREE.TorusGeometry(0.46, 0.028, 8, 40), GOLD)]), goldMat, 8, { receive: false }),
    ring: batch(merge([part(new THREE.TorusGeometry(0.52, 0.055, 12, 44), IVORY), part(new THREE.TorusGeometry(0.4, 0.02, 8, 40), '#8d7dff')]), plainMat, 8, { receive: false }),
    knob: batch(part(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 28), '#d9d2ee', { at: [0, 0.05, 0] }), plainMat, 12),
    button: batch(new THREE.CylinderGeometry(0.28, 0.3, 0.42, 28), paint, 12),
    jump: batch(merge([part(new THREE.CylinderGeometry(0.46, 0.46, 0.07, 28), GOLD, { at: [0, 0.27, 0] }), part(new THREE.CylinderGeometry(0.34, 0.4, 0.06, 28), '#d9d2ee', { at: [0, 0.16, 0] }), part(new THREE.CylinderGeometry(0.4, 0.46, 0.06, 28), '#d9d2ee', { at: [0, 0.05, 0] })]), goldMat, 12),
    lift: batch(box(0.03), stoneMat, 24),
    ball: batch(merge([ball(0.47, DARK, {}, 30), ...[-0.24, 0, 0.24].map((z) => part(new THREE.TorusGeometry(Math.sqrt(0.485 ** 2 - z * z), 0.045, 8, 40), DANGER, { at: [0, 0, z] })), part(new THREE.TorusGeometry(0.485, 0.035, 8, 40), DANGER, { rot: [0, Math.PI / 2, 0] })]), dangerMat, 14),
    quirl: batch(merge(quirl), dangerMat, 14),
    rope: batch(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), paint, 60, { cast: false }),
    bay: batch(bayGeo, flat, 40, { cast: false, receive: false }),
    reveal: batch(revealGeo, flat, 40, { cast: false, receive: false }),
    shaft: batch(new THREE.PlaneGeometry(1, 1), shaftMat, 14, { cast: false, receive: false }),
    bit: batch(new THREE.OctahedronGeometry(0.7), shine, 160, { cast: false, receive: false }),
    puff: batch(new THREE.SphereGeometry(1, 10, 8), shine, 90, { cast: false, receive: false }),
  };

  const textures = {};
  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const panels = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  });

  // the goal: a gate of light
  const goal = new THREE.Group();
  const gateMat = new THREE.MeshBasicMaterial({ color: '#ffe9c4' });
  for (const x of [-1.1, 1.1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 6, 0.1), gateMat);
    m.position.set(x, 4, -0.9);
    goal.add(m);
  }
  const veilMap = canvasTexture(64, 8, (g) => {
    const f = g.createLinearGradient(0, 0, 64, 0);
    f.addColorStop(0, 'rgba(255,233,196,.85)'); f.addColorStop(0.5, 'rgba(255,233,196,.28)'); f.addColorStop(1, 'rgba(255,233,196,.85)');
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 8);
  });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6), new THREE.MeshBasicMaterial({ map: veilMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  veil.position.set(0, 4, -0.92);
  goal.add(veil);
  scene.add(goal);

  // checkpoints: a slim post, its lamp rises and lights up
  const flags = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 0.06), new THREE.MeshBasicMaterial({ color: '#8c85b5' }));
    post.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: '#8c85b5' }));
    head.scale.set(0.8, 1.35, 0.8);
    head.position.y = 0.5;
    g.add(post, head);
    g.userData.head = head;
    g.visible = false;
    scene.add(g);
    return g;
  });

  const hero = createFigure(heroMat);
  const twin = createFigure(heroMat, { coat: '#a99cff', legs: '#4d4680', cape: IVORY });
  scene.add(hero.pivot, twin.pivot);
  twin.pivot.visible = false;

  /* ---- The others: the same runner in a colour of its own, half transparent, behind everything one has to see ---- */
  const crowd = new Map(); // id -> { color, figure, twin, material }
  const marks = [];
  function ghostOf(id, color) {
    let c = crowd.get(id);
    if (c?.color === color) return c;
    if (c) forget(id);
    const material = lit(color, 0.3, 0.6);
    material.side = THREE.DoubleSide;
    material.transparent = true;
    const tone = (k) => `#${new THREE.Color(color).lerp(new THREE.Color('#100e2a'), k).getHexString()}`;
    c = { color, material, dead: false, ground: true, g: -1 };
    for (const k of ['figure', 'twin']) {
      c[k] = createFigure(material, { coat: color, legs: tone(0.45), cape: tone(0.2) });
      c[k].pivot.traverse((m) => { m.castShadow = false; });
      scene.add(c[k].pivot);
    }
    crowd.set(id, c);
    return c;
  }
  function forget(id) {
    const c = crowd.get(id);
    for (const f of [c.figure, c.twin]) { scene.remove(f.pivot); f.pivot.traverse((m) => m.geometry?.dispose()); }
    c.material.dispose();
    crowd.delete(id);
  }
  const spot = v3(0, 0, 0);
  function project(x, y) {
    spot.set(x, y, 0).project(camera);
    return [((spot.x + 1) / 2) * host.clientWidth, ((1 - spot.y) / 2) * host.clientHeight];
  }
  /** list: { id, color, alpha, x, a, b, v, dead } */
  function ghosts(list, dt) {
    marks.length = 0;
    camera.updateMatrixWorld();
    for (const id of [...crowd.keys()]) if (!list.some((q) => q.id === id)) forget(id);
    for (const q of list) {
      const c = ghostOf(q.id, q.color);
      const seen = q.alpha > 0 && q.x > camX - along * 0.6 && q.x < camX + along;
      c.figure.pivot.visible = seen;
      c.material.opacity = 0.56 * q.alpha;
      const how = { course: { v: q.v }, speed: 1, tempo: 1, dead: q.dead };
      if (q.dead && !c.dead) { if (seen) { crash(c.figure, q.a, 'wand', q.color); if (q.b && !c.twin.loose) crash(c.twin, q.b, 'wand', q.color); } }
      else if (!q.dead && c.dead) { resetFigure(c.figure); resetFigure(c.twin); }
      else if (!q.dead && q.a.g !== c.g) c.figure.squash = -0.8;
      else if (!q.dead && q.a.ground && !c.ground) c.figure.squash = 0.9;
      Object.assign(c, { dead: q.dead, g: q.a.g, ground: q.a.ground });
      poseFigure(c.figure, q.a, q.x, dt, how);
      c.twin.pivot.visible = seen && Boolean(q.b);
      if (q.b) poseFigure(c.twin, q.b, q.x, dt, how);
      if (!c.figure.loose) c.figure.pivot.position.z = -0.3;
      if (q.b && !c.twin.loose) c.twin.pivot.position.z = -0.3;
      const [x, y] = project(q.x, q.a.y - q.a.g * (upright ? 1.3 : 0.98));
      marks.push({ id: q.id, x, y, alpha: q.alpha });
    }
  }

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
  let waiting = false; // stands at the start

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
    backdrop.material.uniforms.a.value.set(look.glow);
    backdrop.material.uniforms.b.value.set(look.deep);
    scene.background.set(look.deep);
    shaftMat.color.set(look.edge);
    tileKey = '';
  }
  setLook(0);

  function resetFigure(f) {
    f.loose = null;
    f.spin = 0;
    f.squash = 0;
    for (const m of Object.values(f.parts)) { m.position.copy(m.userData.home); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); }
  }

  function setRun(next, { fresh = true } = {}) {
    run = next;
    resetFigure(hero);
    resetFigure(twin);
    hero.spin = next.a.g > 0 ? 1 : 0;
    if (fresh) { tileKey = ''; seenSwitch = {}; bits = []; }
    camX = next.x;
  }

  const layers = ['block', 'trim', 'cone', 'bay', 'reveal', 'shaft'];
  function drawTiles() {
    const { course } = run;
    for (const k of layers) B[k].begin();
    const from = camX - along * 0.5 - 6;
    const to = camX + along + 6;
    const FRONT = 1;
    const tone = new THREE.Color();
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
    /** One block. Those of floor and ceiling reach far out, so the hall is cut out of the rock. */
    const tile = (c, y, open) => {
      const out = y === 0 ? -1 : y === 7 ? 1 : 0;
      const shade = 0.88 + 0.24 * hash(Math.floor((c + y * 3) / 3), y);
      tone.set(look.stone).multiplyScalar(shade * 0.55);
      B.block.put(c + 0.5, y + 0.5 + out * 3, FRONT - 1.2, 1, out ? 7 : 1, 1, tone);
      const [up, down, left, right] = open;
      if (up) B.trim.put(c + 0.5, y + 0.965, FRONT, 1, 0.07, 0.05, look.edge);
      if (down) B.trim.put(c + 0.5, y + 0.035, FRONT, 1, 0.07, 0.05, look.edge);
      const tall = out ? 7 : 1;
      if (left) B.trim.put(c + 0.03, y + 0.5 + out * 3, FRONT, 0.06, tall, 0.05, look.edge);
      if (right) B.trim.put(c + 0.97, y + 0.5 + out * 3, FRONT, 0.06, tall, 0.05, look.edge);
    };
    for (let c = Math.floor(from); c < 0; c++) { tile(c, 0, [true, false, false, false]); tile(c, 7, [false, true, false, false]); }
    course.parts.forEach((p, n) => {
      if (p.x0 + p.w < from || p.x0 > to) return;
      const solid = (r, i) => {
        if (r < 0 || r > 7) return true;
        if (i < 0) { const q = course.parts[n - 1]; return q ? q.rows[r][q.w - 1] === '#' : r === 0 || r === 7; }
        if (i >= p.w) { const q = course.parts[n + 1]; return q ? q.rows[r][0] === '#' : true; }
        return p.rows[r][i] === '#';
      };
      p.rows.forEach((row, r) => {
        for (let i = 0; i < p.w; i++) {
          const ch = row[i];
          const c = p.x0 + i;
          const y = 7 - r;
          if (ch === '#') tile(c, y, [!solid(r - 1, i), !solid(r + 1, i), !solid(r, i - 1), !solid(r, i + 1)]);
          else if (ch === '^') B.cone.put(c + 0.5, y, 0);
          else if (ch === 'v') B.cone.put(c + 0.5, y + 1, 0, 1, 1, 1, null, Math.PI);
        }
      });
    });
    // two rows of arches in the haze, now and then a shaft of light between them
    for (const [z, size, color, light] of [[-19, 1.5, look.far, null], [-8, 1.12, look.near, look.far]]) {
      const w = 6 * size;
      const wide = along * 0.75 + 10;
      for (let i = Math.floor((camX - wide) / w); i <= Math.ceil((camX + along + wide) / w); i++) {
        const h = hash(i, z);
        const y = 3.2 + (z < -10 ? 1.4 : 0) + (h < 0.25 ? 1.1 : 0);
        B.bay.put(i * w, y, z, size, size, 1, color);
        if (light) B.reveal.put(i * w, y, z + 0.02, size, size, 1, light);
        if (light && h > 0.52) B.shaft.put(i * w + 2.2, 4.6, z + 1.2 + h, 3.6 + h * 2, 17, 1, null, 0, 0, -0.42);
      }
    }
    for (const k of layers) B[k].end();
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
      t.offset.set(d === 'right' ? -s : d === 'left' ? s : 0, d === 'up' ? -s : d === 'down' ? s : 0);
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
          B.toggle.put(p.x0 + i + 0.5, 7.5 - r, -0.2, s, s, s * (s > 0.6 ? 1.9 : 1), ch === 'A' ? '#ffb02e' : '#e9e2ff', 0, 0, s < 0.4 ? time : 0);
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
          B.button.put(m.x, edge - m.side * 0.1, 0, 1, gone ? 0.3 : 1, 1, gone ? '#6b648f' : '#ffb02e', m.side > 0 ? Math.PI : 0);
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
          B.rope.put(x, 4, -0.2, 1, 6, 1, look.edge);
        } else if (m.k === 'stampf') {
          B.lift.put(x, y, -0.15, m.w, m.h, 1.7, look.lift);
          const end = -Math.sign(m.amp);
          B.lift.put(x, y + end * (m.h / 2 - 0.16), -0.15, m.w + 0.1, 0.32, 1.84, DANGER);
          B.rope.put(x, y - end * (m.h / 2 + 2), -0.15, 9, 4, 9, look.stone);
        } else {
          B.lift.put(x, y, -0.15, m.w, m.h, 1.6, look.lift);
          B.lift.put(x, y + m.h / 2 - 0.035, -0.12, m.w + 0.02, 0.07, 1.62, IVORY);
          B.lift.put(x, y - m.h / 2 + 0.035, -0.12, m.w + 0.02, 0.07, 1.62, IVORY);
          for (const s of [-1, 1]) B.rope.put(x + s * (m.w / 2 - 0.45), 4, -0.75, 1.3, 6.4, 1.3, look.edge);
        }
      }
    }
    for (let i = np; i < panels.length; i++) panels[i].visible = false;
    for (const k of on) B[k].end();
    goal.visible = course.goal < to + 3;
    goal.position.x = course.goal;
    veil.material.opacity = calm ? 0.8 : 0.75 + Math.sin(time * 3) * 0.2;
    flags.forEach((f, i) => {
      const x = course.flags[i];
      f.visible = x !== undefined && x > from - 2 && x < to + 4;
      if (!f.visible) return;
      f.position.set(x, 1, -0.95);
      const hit = run.x >= x;
      const { head } = f.userData;
      head.position.y += ((hit ? 1.95 : 0.5) - head.position.y) * 0.12;
      head.material.color.set(hit ? '#ffc24d' : '#8c85b5');
      f.children[0].material.color.set(hit ? '#ffc24d' : '#8c85b5');
      head.rotation.y = calm ? 0 : time * 1.6;
    });
  }

  function poseFigure(f, p, x, dt, how = run) {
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
    const speed = how.course.v * how.speed * how.tempo;
    if (!how.dead) f.run += dt * speed * 1.75;
    const s = waiting ? 0 : Math.sin(f.run);
    const lean = Math.max(-0.2, Math.min(0.35, (speed - 7) * 0.04));
    const air = p.ground ? 0 : 1;
    f.root.scale.set(1 + f.squash * 0.35, 1 - f.squash * 0.35, 1 + f.squash * 0.35);
    f.root.rotation.x = lean;
    const c = waiting ? 0 : Math.cos(f.run);
    const leg = (m, sin, cos, fly, bend) => {
      m.rotation.x = air ? fly : sin * 0.82 - 0.12;
      m.userData.low.rotation.x = air ? bend : 0.18 + 1.35 * Math.max(0, -cos);
    };
    leg(parts.legL, s, c, 0.35, 0.95);
    leg(parts.legR, -s, -c, -0.75, 1.25);
    const arm = (m, sin, out, fly) => {
      m.rotation.x = air ? fly : sin * 0.85;
      m.rotation.z = out * (air ? 0.62 : 0.14);
      m.userData.low.rotation.x = air ? -0.35 : -1.25;
    };
    arm(parts.armL, -s, -1, -0.55);
    arm(parts.armR, s, 1, 0.5);
    const hop = air ? 0 : Math.abs(c) * 0.035;
    for (const [k, y] of [['torso', 0.5], ['head', 0.965], ['cape', 0.92]]) parts[k].position.y = y + hop;
    parts.torso.rotation.y = air ? 0 : s * 0.12;
    parts.head.rotation.x = -lean * 0.6;
    // the cape follows late: it lifts in the fall and with the pace
    const want = air ? 1.25 + Math.min(0.5, Math.abs(p.vy) * 0.03) : 0.42 + lean * 0.8;
    f.wind += (want - f.wind) * Math.min(1, dt * 9);
    parts.cape.rotation.x = f.wind + (calm ? 0 : Math.sin(time * 13) * 0.05);
    parts.cape.scale.set(1, 1 + Math.sin(time * 9) * 0.02, 1);
  }

  function crash(f, p, why, ghost = '') {
    f.loose = Object.values(f.parts).map((m) => [m, {
      g: -1, v: v3((Math.random() - 0.5) * 5, 2 + Math.random() * 5, (Math.random() - 0.2) * 5 - (why === 'wand' ? 3 : 0)), w: v3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6),
    }]);
    if (ghost) { burst(f.pivot.position.x, p.y, [ghost], 8, 4); return; }
    shake = calm ? 0 : 1;
    burst(f.pivot.position.x, p.y, [IVORY, '#8d7dff', DANGER], 18, 7);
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
    else if (e.k === 'coin') burst(e.m.x, e.m.y, [GOLD, '#fff0cf'], e.m.k === 'S' ? 22 : 6, e.m.k === 'S' ? 7 : 3.4);
    else if (e.k === 'ring') burst(e.m.x, e.m.y, [IVORY, '#8d7dff'], 12, 5);
    else if (e.k === 'schalter') { shake = Math.max(shake, calm ? 0 : 0.25); burst(e.m.x, e.m.y, ['#ffb02e', IVORY], 8, 4); }
    else if (e.k === 'twin') { resetFigure(twin); twin.spin = run.b.g > 0 ? 1 : 0; burst(x, run.b.y, [IVORY, '#a99cff'], 14, 5); }
    else if (e.k === 'twinOff') burst(x, twin.pivot.position.y, [IVORY, '#a99cff'], 14, 5);
    else if (e.k === 'dead') { if (run.deadB) crash(twin, run.b, e.why); else crash(hero, a, e.why); }
    else if (e.k === 'goal') for (let i = 0; i < 4; i++) burst(run.course.goal + 1, 1.5 + i * 1.7, ['#ffe9c4', GOLD], 9, 5);
  }

  /** others: see ghosts(), tint: colour of the racer one watches. */
  function draw(px, dt, { others = null, tint = '#ffffff' } = {}) {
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
    backdrop.scale.setScalar(Math.max(across, along) * 3.2);
    backdrop.material.uniforms.up.value.set(up.x, up.y).multiplyScalar(1.6);

    const id = `${Math.floor(camX / 5)}|${run.course.parts.length}|${along | 0}`;
    if (id !== tileKey) { tileKey = id; drawTiles(); }
    drawThings(px);
    heroMat.color.set(tint);
    poseFigure(hero, run.a, px, dt);
    if (others) ghosts(others, dt);
    lamp.position.set(px + 0.6, run.a.y, 3.2);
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
      B.puff.put(b.x, b.y, b.z, s * 0.6, s * 0.6, s * 0.6, look.edge);
    }
    B.puff.end();
  }

  return {
    stage, setLook, setRun, event, draw, marks,
    /** Units one sees behind the runner. */
    get behind() { return along * lead; },
    set waiting(on) { waiting = on; },
    get upright() { return upright; },
    set menu(on) { menu = on; },
    destroy() {
      Object.values(textures).forEach((t) => t.dispose());
      [shaftMap, veilMap].forEach((t) => t.dispose());
      stage.destroy();
    },
  };
}
