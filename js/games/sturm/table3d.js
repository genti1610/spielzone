// The plum-coloured table: piles, players, the own hand in front of the camera, storms. It shows what it is told
// and reports touched cards; whose turn it is and what is allowed comes from the game.
import { THREE, addLights, canvasTexture, createStage } from '../three-kit.js';
import { CARD_T, CREAM, INK, cardKey, createCardKit } from './cards.js';
import { createFigureKit } from './figure.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const ORDER = { r: 0, b: 1, g: 2, y: 3, w: 4 };
export const sortCards = (list) => list.slice().sort((a, b) => ORDER[a.c] - ORDER[b.c] || a.v.length - b.v.length || (a.v < b.v ? -1 : a.v > b.v ? 1 : a.id - b.id));

export function createTable(container, { calm = false, touch = false, onCard, onPile, onSeat, whoosh = () => {} }) {
  const stage = createStage(container, { background: '#4f1349', fov: 30, environment: 0.55, maxDpr: touch ? 1.75 : 2 });
  const { scene, camera, canvas } = stage;
  stage.renderer.toneMapping = THREE.NeutralToneMapping;
  canvas.style.borderRadius = '0';
  const { sun } = addLights(scene, { radius: 6.5, key: 2.2, fill: 0.5, color: 0xfff0dc, fillColor: 0xffc4f0, position: [-0.55, 1.35, 0.75], mapSize: touch ? 1024 : 2048 });
  sun.shadow.radius = 6;
  const kit = createCardKit(touch);
  const people = createFigureKit();
  document.fonts?.load('800 40px "Bricolage Grotesque"').then(() => { kit.redraw(); stage.invalidate(); }, () => {});

  /* ---- Table ---- */
  const cloth = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    roughness: 1, envMapIntensity: 0.25,
    map: canvasTexture(1024, 1024, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.3);
      r.addColorStop(0, '#69205f');
      r.addColorStop(0.5, '#54154d');
      r.addColorStop(1, '#3a0a35');
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    }),
  }));
  cloth.receiveShadow = true;
  scene.add(cloth);
  // Embroidered wind around the piles: shows the direction of play
  const windTexture = canvasTexture(1024, 1024, (g, w) => {
    g.translate(w / 2, w / 2);
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate((i / 3) * TAU);
      for (const [r, from, to, a, lw] of [[0.44, 0, 1.55, 0.85, 0.02], [0.405, 0.3, 1.25, 0.5, 0.013], [0.475, 0.45, 1.3, 0.4, 0.011]]) {
        g.globalAlpha = a;
        g.strokeStyle = '#e7a6df';
        g.lineWidth = w * lw;
        g.beginPath();
        g.arc(0, 0, w * r, from, to);
        g.stroke();
      }
      g.globalAlpha = 0.85;
      g.fillStyle = '#e7a6df';
      g.rotate(1.6);
      g.beginPath();
      g.moveTo(w * 0.395, 0);
      g.lineTo(w * 0.485, 0);
      g.lineTo(w * 0.437, w * 0.075);
      g.fill();
      g.restore();
    }
  });
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: windTexture, transparent: true, depthWrite: false, opacity: 0.5 }));
  wind.position.y = 0.006;
  scene.add(wind);
  let windSpeed = 0.12, windBoost = 0;

  /* ---- Pinwheel: shows the active colour and turns with the direction of play ---- */
  const wheel = new THREE.Group();
  const wheelMat = new THREE.MeshPhysicalMaterial({ color: INK.r, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide });
  const stickMat = new THREE.MeshPhysicalMaterial({ color: '#e9bd84', roughness: 0.5, clearcoat: 0.3 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.25, 12).translate(0, 0.62, 0), stickMat);
  const base = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.32, 0.04], [0.3, 0.1], [0.1, 0.17], [0, 0.18]].map((p) => new THREE.Vector2(...p)), 28), stickMat);
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.24, 0.1);
  const blades = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.PlaneGeometry(1, 1, 8, 8);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j) + 0.5, v = p.getY(j) + 0.5; // a folded paper corner
      const r = v * 0.62, a = u * 1.05 * (0.35 + 0.65 * v);
      p.setXYZ(j, Math.sin(a) * r, Math.cos(a) * r, Math.sin(u * Math.PI * 0.85) * v * 0.2);
    }
    g.rotateZ((-i * TAU) / 4);
    blades.push(g);
  }
  const paper = new THREE.Mesh(THREE.mergeGeometries(blades), wheelMat);
  blades.forEach((b) => b.dispose());
  paper.geometry.computeVertexNormals();
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12).translate(0, 0, 0.06), new THREE.MeshPhysicalMaterial({ color: CREAM, roughness: 0.3, clearcoat: 1 }));
  rotor.add(paper, knob);
  wheel.add(stick, base, rotor);
  for (const m of [stick, base, paper]) m.castShadow = true;
  scene.add(wheel);
  let dir = 1;

  /* ---- Cards ---- */
  const cards = new Set();
  let own = []; // my hand, sorted
  let seats = []; // opponents: { p, fig, cards: [], pos, face }
  let pile = [];
  let me = 0;
  const deckMesh = new THREE.InstancedMesh(kit.geometry('back'), kit.material, 30);
  deckMesh.castShadow = deckMesh.receiveShadow = true;
  scene.add(deckMesh);
  const DECK = V(-0.78, 0, 0.12), DISCARD = V(0.72, 0, 0.12);
  let deckN = 0;
  function setDeck(n) {
    deckN = n;
    const show = Math.min(24, Math.ceil(n / 4.5));
    deckMesh.count = show;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), flip = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI);
    for (let i = 0; i < show; i++) {
      q.setFromAxisAngle(Y, Math.sin(i * 12.9) * 0.05).multiply(flip);
      m.compose(V(DECK.x + Math.sin(i * 7) * 0.02, CARD_T * (i + 0.5), DECK.z + Math.cos(i * 5) * 0.02), q, V(1, 1, 1));
      deckMesh.setMatrixAt(i, m);
    }
    deckMesh.instanceMatrix.needsUpdate = true;
    deckMesh.computeBoundingSphere();
  }
  const deckTop = () => ({ pos: V(DECK.x, CARD_T * (deckMesh.count + 0.5), DECK.z), quat: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI), scale: 1 });

  function makeCard(info, at) {
    const mesh = new THREE.Mesh(kit.geometry(info ? cardKey(info) : 'back'), kit.material);
    mesh.castShadow = mesh.receiveShadow = true;
    const c = { mesh, info, to: { pos: at.pos.clone(), quat: at.quat.clone(), scale: at.scale }, anim: null, speed: 13 };
    mesh.position.copy(at.pos);
    mesh.quaternion.copy(at.quat);
    mesh.scale.setScalar(at.scale);
    mesh.userData.card = c;
    scene.add(mesh);
    cards.add(c);
    return c;
  }
  function tellCard(c, info) {
    c.info = info;
    c.mesh.geometry = kit.geometry(info ? cardKey(info) : 'back');
  }
  function drop(c) {
    cards.delete(c);
    scene.remove(c.mesh);
  }
  /** Sends a card to its place with momentum. */
  function fly(c, { dur = 0.45, delay = 0, arc = 0.9, spin = 0, bow = 0, done } = {}) {
    if (calm) { dur = 0.01; delay = Math.min(delay, 0.05); }
    c.anim = { t: -delay, dur, arc, spin, bow, done, pos: c.mesh.position.clone(), quat: c.mesh.quaternion.clone(), scale: c.mesh.scale.x };
    stage.invalidate();
  }

  /* ---- Places ---- */
  const view = { rect: null, tall: false, handH: 170, start: true };
  let W = 1, H = 1;
  function discardPlace(i, n, card) {
    const seed = Math.sin((card.info?.id ?? i) * 78.2) * 43758.5;
    const f = seed - Math.floor(seed);
    return {
      pos: V(DISCARD.x + (f - 0.5) * 0.14, CARD_T * (Math.max(0, 7 - n) * 0 + i + 0.6), DISCARD.z + (((f * 7) % 1) - 0.5) * 0.12),
      quat: new THREE.Quaternion().setFromAxisAngle(Y, (f - 0.5) * 0.75), scale: 1,
    };
  }
  const ray = new THREE.Raycaster();
  const fwd = V(0, 0, 0);
  const DEPTH = 7;
  function inFront(px, py, depth = DEPTH) {
    const v = V((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    camera.getWorldDirection(fwd);
    return camera.position.clone().addScaledVector(v, depth / v.dot(fwd));
  }
  let handInfo = { step: 0, rows: 1, w: 0 };
  let playable = new Set();
  let lifted = -1; // id of the card under the finger or chosen
  let pulled = null; // { id, dx, dy } while dragging
  const flatUp = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2); // lying card -> facing +z
  function placeHand() {
    const n = own.length;
    if (!n) return;
    const unit = (2 * DEPTH * Math.tan((camera.fov * Math.PI) / 360)) / H; // world units per pixel there
    const room = view.room ?? Math.min(W - 20, 800);
    let cw = view.tall ? clamp(W * 0.235, 74, 118) : clamp(H * 0.155, 62, 112);
    let rows = n > 1 && (room - cw) / (n - 1) < (touch ? 30 : 24) ? 2 : 1;
    if (rows === 2) cw *= 0.86;
    const per = Math.ceil(n / rows);
    const step = per > 1 ? Math.min(cw * 0.8, (room - cw) / (per - 1)) : 0;
    handInfo = { step, rows, w: cw };
    const cx = view.handX ?? W / 2;
    own.forEach((c, i) => {
      const row = Math.floor(i / per), col = i - row * per;
      const count = Math.min(per, n - row * per);
      const k = count > 1 ? (col / (count - 1)) * 2 - 1 : 0;
      const bend = Math.min(1, count / 7);
      const can = playable.has(c.info?.id);
      const up = c.info?.id === lifted;
      let x = cx + (col - (count - 1) / 2) * step;
      let y = H - cw * 0.75 - 14 - (rows - 1 - row) * cw * 0.62 + k * k * 9 * bend + (can || !playable.size ? 0 : 12) - (up ? cw * 0.2 : 0);
      let scale = cw * unit * (up ? 1.1 : 1);
      if (pulled?.id === c.info?.id) { x += pulled.dx; y += Math.min(20, pulled.dy); scale *= 1.05; }
      const near = 0.055 * (row * per + col) * (cw * unit) + (up ? 0.5 : 0);
      c.to.pos.copy(inFront(x, y, DEPTH - near));
      const s = scale * ((DEPTH - near) / DEPTH);
      c.to.quat.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), up ? 0 : -k * 0.1 * bend)).multiply(flatUp);
      c.to.scale = s;
      c.mesh.material = playable.size && !can ? kit.handDim : kit.hand;
      c.mesh.castShadow = false;
    });
  }
  function placeSeats() {
    const k = seats.length;
    const spread = k <= 1 ? 0 : view.tall ? [0, 0, 0.72, 1.12, 1.25, 1.32, 1.36][k] : [0, 0, 0.72, 1.18, 1.25, 1.32, 1.36][k];
    const rx = view.tall ? 1.95 : 4.5, rz = view.tall ? 3 : 2.75;
    const size = view.tall ? (k > 3 ? 0.74 : 0.92) : 1.05;
    seats.forEach((s, i) => {
      const a = k <= 1 ? 0 : -spread + (2 * spread * i) / (k - 1);
      s.pos = V(rx * Math.sin(a), 0, -rz * Math.cos(a) - 0.35);
      s.face = Math.atan2(-s.pos.x * (view.tall ? 0.45 : 0.8), 3.2 - s.pos.z * 0.5);
      s.size = size;
      s.fig.root.position.copy(s.pos);
      s.fig.root.rotation.y = s.face;
      s.fig.root.scale.setScalar(size);
      for (const [j, arm] of s.fig.arms.entries()) arm.rotation.set(-1.15, 0, (j ? 1 : -1) * -0.22);
    });
    seats.forEach(placeSeatCards);
    wheel.position.copy(view.tall ? V(-1.85, 0, 1.25) : V(2.75, 0, 0.35));
    wheel.scale.setScalar(view.tall ? 0.72 : 1);
  }
  function placeSeatCards(s) {
    const n = s.cards.length;
    const q0 = new THREE.Quaternion().setFromAxisAngle(Y, s.face);
    const span = Math.min(1.15, 0.13 * (n - 1));
    s.cards.forEach((c, i) => {
      const k = n > 1 ? i / (n - 1) - 0.5 : 0;
      const a = -k * span;
      const local = V(Math.sin(-a) * 0.62, 0.1 + Math.cos(a) * 0.5, 0.66 - i * 0.012);
      c.to.pos.copy(local.multiplyScalar(s.size).applyQuaternion(q0).add(s.pos));
      // backs towards us: the face looks at its owner
      c.to.quat.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.18)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI)).multiply(flatUp);
      c.to.scale = 0.58 * s.size;
      c.mesh.material = kit.material;
      c.mesh.castShadow = true;
    });
  }
  function placePile() {
    pile.forEach((c, i) => {
      Object.assign(c.to, discardPlace(i, pile.length, c));
      c.mesh.material = kit.material;
      c.mesh.castShadow = true;
    });
  }
  const placeAll = () => { placeHand(); placeSeats(); placePile(); stage.invalidate(); };

  /* ---- Camera ---- */
  const probe = V(0, 0, 0);
  function aim() {
    W = Math.max(1, container.clientWidth);
    H = Math.max(1, container.clientHeight);
    const rect = view.rect ?? { x: 0, y: 0, w: W, h: H };
    camera.clearViewOffset();
    camera.aspect = W / H;
    const pitch = view.start ? 0.36 : view.tall ? 0.98 : 0.8;
    const look = view.start ? V(0, 1.75, 0) : V(0, 0, -0.8);
    const pts = view.start ? [[-2.5, 0, 0.6], [2.9, 0, 0.6], [-2.5, 4.2, 0], [2.9, 4.2, 0]]
      : view.tall ? [[-2.35, 0, 0], [2.35, 0, 0], [0, 1.5, -3.4], [-1.6, 0, 1.35], [1.6, 0, 1.35]]
        : [[-5, 0, -0.6], [5, 0, -0.6], [0, 1.55, -3.2], [-1.5, 0, 1.3], [1.5, 0, 1.3], [-4, 1.5, -1.6], [4, 1.5, -1.6]];
    const box = [0, 0, 0, 0];
    const measure = (d) => {
      camera.position.set(look.x, look.y + Math.sin(pitch) * d, look.z + Math.cos(pitch) * d);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      box[0] = box[1] = 1e9;
      box[2] = box[3] = -1e9;
      for (const p of pts) {
        probe.set(...p).project(camera);
        const x = ((probe.x + 1) / 2) * W, y = ((1 - probe.y) / 2) * H;
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      }
      return Math.max((box[2] - box[0]) / rect.w, (box[3] - box[1]) / rect.h);
    };
    let lo = 6, hi = 70;
    for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (measure(mid) > 1) lo = mid; else hi = mid; }
    measure(hi);
    camera.setViewOffset(W, H, (box[0] + box[2]) / 2 - (rect.x + rect.w / 2), (box[1] + box[3]) / 2 - (rect.y + rect.h / 2), W, H);
    camera.updateMatrixWorld();
    placeAll();
  }
  const offResize = stage.onResize(() => aim());

  /* ---- Start picture and storms: cards in a whirlwind ---- */
  let storm = null; // { t, dur, list }
  const startCards = [];
  let clinger = null;
  function funnel(i, n, time, spin = 1) {
    const k = i / Math.max(1, n - 1);
    const r = 0.22 + k ** 1.6 * 1.75;
    const a = i * 2.4 + time * spin * (2.6 - k * 1.3);
    return { pos: V(Math.cos(a) * r + Math.sin(time * 0.9 + k * 3) * 0.16, 0.3 + k * 3.35 + Math.sin(time * 2 + i) * 0.06, Math.sin(a) * r * 0.8), a, k };
  }
  const e1 = new THREE.Euler();
  function funnelPose(c, i, n, time, spin) {
    const f = funnel(i, n, time, spin);
    c.mesh.position.copy(f.pos);
    e1.set(1.25 + Math.sin(i * 5.1 + time * 1.7) * 0.5, -f.a + Math.PI / 2, Math.sin(i * 3.3 + time * 2.2) * 0.5, 'YXZ');
    c.mesh.quaternion.setFromEuler(e1);
    c.mesh.scale.setScalar(0.62 + f.k * 0.2);
  }
  function setStart(on) {
    view.start = on;
    for (const c of startCards.splice(0)) drop(c);
    if (clinger) { scene.remove(clinger.root); clinger.dispose(); clinger = null; }
    wheel.visible = deckMesh.visible = wind.visible = !on;
    if (on) {
      clear();
      const vs = ['5', '7', 'skip', '2', '9', 'rev', '3', '+2', '8', '0', '6', '4', '1'];
      for (let i = 0; i < 40; i++) {
        const w = i % 9 === 4;
        startCards.push(makeCard({ id: 900 + i, c: w ? 'w' : 'rbgy'[(i * 3) % 4], v: w ? ['wild', 'whirl', '+4', 'flash', 'gust'][Math.floor(i / 9) % 5] : vs[(i * 5) % 13] }, deckTop()));
      }
      // a few have already landed
      startCards.slice(0, 7).forEach((c, i) => {
        c.mesh.position.set([-2.1, 1.9, -1.4, 0.15, -0.1, 0.1, 1.2][i], i > 2 && i < 6 ? CARD_T * (i - 2) : CARD_T, [1, 1.2, -1, 0, 0.05, 0, -1.1][i]);
        c.mesh.quaternion.setFromAxisAngle(Y, i * 1.9);
        c.mesh.scale.setScalar(0.8);
        c.still = true;
      });
      clinger = people.create(0, { legs: true });
      scene.add(clinger.root);
    }
    aim();
  }

  /* ---- Loop ---- */
  const q1 = new THREE.Quaternion(), p1 = V(0, 0, 0);
  let clock = 0;
  let active = -1;
  let anyFigure = false;
  stage.onFrame((dt) => {
    clock += dt;
    let busy = !calm; // the table lives: scarves, pinwheel
    for (const c of cards) {
      if (c.anim) {
        const a = c.anim;
        a.t += dt;
        busy = true;
        if (a.t < 0) continue;
        const k = clamp(a.t / a.dur, 0, 1), e = 1 - (1 - k) ** 2.4;
        p1.lerpVectors(a.pos, c.to.pos, e);
        p1.y += a.arc * 4 * k * (1 - k);
        p1.x += a.bow * Math.sin(k * Math.PI);
        c.mesh.position.copy(p1);
        q1.copy(a.quat).slerp(c.to.quat, smooth(Math.min(1, k * 1.08)));
        if (a.spin) q1.premultiply(new THREE.Quaternion().setFromAxisAngle(Y, a.spin * (1 - e)));
        c.mesh.quaternion.copy(q1);
        c.mesh.scale.setScalar(lerp(a.scale, c.to.scale, e));
        if (k >= 1) { c.anim = null; a.done?.(); }
      } else if (!c.still && !storm && !view.start) {
        const f = calm ? 1 : 1 - Math.exp(-dt * c.speed);
        if (c.mesh.position.distanceToSquared(c.to.pos) > 1e-7 || Math.abs(c.mesh.scale.x - c.to.scale) > 1e-4 || c.mesh.quaternion.angleTo(c.to.quat) > 1e-3) busy = true;
        c.mesh.position.lerp(c.to.pos, f);
        c.mesh.quaternion.slerp(c.to.quat, f);
        c.mesh.scale.setScalar(lerp(c.mesh.scale.x, c.to.scale, f));
      }
    }
    if (view.start) {
      const moving = startCards.filter((c) => !c.still);
      moving.forEach((c, i) => funnelPose(c, i, moving.length, calm ? 1 : clock, 1));
      if (clinger) {
        const f = funnel(24, 33, 0.35, 1);
        const t = calm ? 1 : clock;
        clinger.root.position.set(1.05 + Math.sin(t * 1.4) * 0.12, 1.35 + Math.sin(t * 2.1) * 0.12, 1.1);
        clinger.root.rotation.set(0.15, -0.35, -0.85 + Math.sin(t * 2.6) * 0.1);
        clinger.arms[0].rotation.set(0, 0, -2.75 + Math.sin(t * 5) * 0.08);
        clinger.arms[1].rotation.set(0, 0, 2.6 + Math.sin(t * 4) * 0.12);
        clinger.feet.forEach((l, i) => l.rotation.set(Math.sin(t * 6 + i * 2) * 0.5, 0, (i ? 1 : -1) * 0.3));
        clinger.setMood('shock');
        clinger.update(t, dt, 1);
        clinger.head.rotation.x = 0;
        void f;
      }
    }
    if (storm) {
      busy = true;
      storm.t += dt;
      const k = clamp(storm.t / storm.dur, 0, 1);
      const inK = smooth(clamp(storm.t / 0.45, 0, 1));
      storm.list.forEach((c, i) => {
        const from = storm.from[i];
        funnelPose(c, i + 6, storm.list.length + 6, storm.t * 1.7 + 2, 1.2);
        c.mesh.position.lerpVectors(from.pos, p1.copy(c.mesh.position), inK);
        q1.copy(from.quat).slerp(c.mesh.quaternion, inK);
        c.mesh.quaternion.copy(q1);
        c.mesh.scale.setScalar(lerp(from.scale, 0.75, inK));
      });
      if (k >= 1) { const s = storm; storm = null; s.done(); }
    }
    windBoost = Math.max(0, windBoost - dt * 1.4);
    const speed = dir * (windSpeed + windBoost * 2.4);
    if (!calm) { wind.rotation.y -= speed * dt * 2; rotor.rotation.z -= dir * dt * (1.6 + windBoost * 14); }
    wind.material.opacity = 0.5 + windBoost * 0.5;
    for (const s of seats) {
      const target = seats.find((q) => q.p === active);
      const to = active === me ? 0 : target && target !== s ? clamp(Math.atan2(target.pos.x - s.pos.x, 3) - s.face, -1.2, 1.2) : 0;
      s.look = lerp(s.look ?? 0, to, 1 - Math.exp(-dt * 6));
      s.fig.lookAt(s.look);
      s.fig.update(clock, dt, s.p === active ? 0.75 : 0.25 + windBoost);
      s.fig.root.scale.setScalar(s.size * (1 + (s.p === active && !calm ? Math.sin(clock * 4) * 0.012 + 0.03 : 0)));
      anyFigure = true;
    }
    return busy || anyFigure && !calm;
  });

  /* ---- Pointer ---- */
  let hold = null;
  function under(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 }, camera);
    const hand = ray.intersectObjects(own.map((c) => c.mesh), false)[0];
    if (hand) return { card: hand.object.userData.card.info.id };
    // the strip below and between the cards still counts as the nearest card
    const y = e.clientY - r.top, x = e.clientX - r.left;
    if (own.length && hold && y > H - handInfo.w * (1.75 + (handInfo.rows - 1) * 0.62)) {
      let best = null, bd = 1e9;
      for (const c of own) { probe.copy(c.to.pos).project(camera); const d = Math.abs(((probe.x + 1) / 2) * W - x); if (d < bd) { bd = d; best = c; } }
      if (bd < handInfo.w) return { card: best.info.id };
    }
    const seat = seats.find((s) => ray.intersectObject(s.fig.root, true).length || ray.intersectObjects(s.cards.map((c) => c.mesh), false).length);
    if (seat) return { seat: seat.p };
    if (ray.intersectObject(deckMesh).length) return { pile: true };
    return {};
  }
  function down(e) {
    if (hold || e.button > 0 || view.start) return;
    const hit = under(e);
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, hit, first: hit.card, was: lifted, moved: false, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    if (hit.card !== undefined) lift(hit.card);
  }
  function lift(id) {
    if (lifted === id) return;
    lifted = id;
    placeHand();
    stage.invalidate();
  }
  function move(e) {
    if (!hold) {
      if (e.pointerType === 'mouse' && !view.start) {
        const hit = under(e);
        lift(hit.card ?? -1);
        canvas.style.cursor = hit.card !== undefined || hit.pile || hit.seat !== undefined ? 'pointer' : '';
      }
      return;
    }
    if (e.pointerId !== hold.id) return;
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
    if (Math.hypot(dx, dy) > 8) hold.moved = true;
    if (hold.first === undefined || !hold.moved) return;
    if (dy < -26 && playable.has(lifted)) { // pull it out of the hand
      pulled = { id: lifted, dx: hold.px === undefined ? 0 : e.clientX - hold.px, dy: dy + 26 };
      hold.px ??= e.clientX;
      placeHand();
      stage.invalidate();
    } else if (!pulled) {
      const hit = under(e);
      if (hit.card !== undefined) lift(hit.card);
    } else { pulled = null; hold.px = undefined; placeHand(); stage.invalidate(); }
  }
  function up(e) {
    if (!hold || e.pointerId !== hold.id) return;
    const h = hold;
    hold = null;
    const thrown = pulled && pulled.dy < -handInfo.w * 0.35;
    const id = lifted;
    pulled = null;
    if (e.type === 'pointercancel') { lift(-1); placeHand(); return; }
    if (h.first !== undefined) {
      const mouse = e.pointerType === 'mouse';
      // Narrow fans need a second tap, so the thumb never plays the neighbour by mistake.
      const sure = thrown || (!h.moved && id === h.first && (mouse || handInfo.step >= 36 || h.was === id || own.length === 1));
      if (sure) onCard(id);
      placeHand();
      stage.invalidate();
      return;
    }
    if (h.moved) return;
    if (h.hit.pile) onPile();
    else if (h.hit.seat !== undefined) onSeat(h.hit.seat);
    else lift(-1);
  }
  function leave() { if (!hold) lift(-1); }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', leave);

  /* ---- What the game calls ---- */
  function clear() {
    storm = null;
    for (const c of [...cards]) drop(c);
    own = [];
    pile = [];
    startCards.length = 0;
    for (const s of seats) { scene.remove(s.fig.root); s.fig.dispose(); }
    seats = [];
    lifted = -1;
    pulled = null;
  }
  const seatFor = (p) => seats.find((s) => s.p === p);
  const handOf = (p) => (p === me ? own : seatFor(p)?.cards ?? []);

  /** Lays the whole table for a view, without animation. order: opponents from left to right. */
  function lay(v, order, looks) {
    if (view.start) setStart(false);
    clear();
    me = v.me >= 0 ? v.me : -1;
    seats = order.map((p) => {
      const fig = people.create(looks?.[p] ?? p);
      scene.add(fig.root);
      return { p, fig, cards: [], pos: V(0, 0, 0), face: 0, size: 1 };
    });
    setDeck(v.deck);
    own = sortCards(v.hand).map((c) => makeCard(c, deckTop()));
    for (const s of seats) s.cards = Array.from({ length: v.counts[s.p] }, () => makeCard(null, deckTop()));
    pile = v.discard.map((c) => makeCard(c, deckTop()));
    setTone(v.color, v.dir, true);
    active = v.turn;
    aim();
    for (const c of cards) {
      c.mesh.position.copy(c.to.pos);
      c.mesh.quaternion.copy(c.to.quat);
      c.mesh.scale.setScalar(c.to.scale);
    }
    stage.invalidate();
  }
  /** Quietly corrects whatever differs from the view after the animations. */
  function settle(v) {
    if (storm) return;
    const want = new Map(v.hand.map((c) => [c.id, c]));
    for (const c of [...own]) if (!c.info || !want.has(c.info.id)) { own.splice(own.indexOf(c), 1); drop(c); }
    const have = new Set(own.map((c) => c.info.id));
    for (const c of v.hand) if (!have.has(c.id)) own.push(makeCard(c, deckTop()));
    resort();
    for (const s of seats) {
      while (s.cards.length > v.counts[s.p]) drop(s.cards.pop());
      while (s.cards.length < v.counts[s.p]) s.cards.push(makeCard(null, deckTop()));
    }
    const top = v.discard[v.discard.length - 1];
    if (top && pile[pile.length - 1]?.info?.id !== top.id) {
      for (const c of pile) drop(c);
      pile = v.discard.map((c) => makeCard(c, { pos: DISCARD.clone(), quat: new THREE.Quaternion(), scale: 1 }));
    }
    setDeck(v.deck);
    setTone(v.color, v.dir);
    active = v.turn;
    placeAll();
  }
  function resort() {
    const order = new Map(sortCards(own.map((c) => c.info)).map((c, i) => [c.id, i]));
    own.sort((a, b) => order.get(a.info.id) - order.get(b.info.id));
  }
  function setTone(color, d, quiet = false) {
    if (color) wheelMat.color.set(INK[color]);
    if (d && d !== dir) { dir = d; wind.scale.z = dir; if (!quiet) windBoost = 1; }
    wind.scale.z = dir;
  }

  function throwCard(p, info, delay = 0, force = 1) {
    const from = handOf(p);
    let c = p === me ? from.find((x) => x.info?.id === info.id) : from[Math.floor(from.length / 2)];
    if (c) from.splice(from.indexOf(c), 1);
    else c = makeCard(info, seatFor(p) ? { pos: seatFor(p).pos.clone().setY(0.8), quat: new THREE.Quaternion(), scale: 0.5 } : deckTop());
    if (c.info?.id !== info.id) tellCard(c, info);
    pile.push(c);
    while (pile.length > 9) drop(pile.shift());
    placePile();
    const side = c.mesh.position.x < 0 ? 1 : -1;
    fly(c, { dur: 0.46, delay, arc: 0.7 * force, spin: side * (2.2 + force * 2), bow: side * -0.4, done: () => whoosh('land', force) });
    placeHand();
    if (seatFor(p)) placeSeatCards(seatFor(p));
  }
  function drawCards(p, infos, gap = 0.13) {
    const s = seatFor(p);
    infos.forEach((info, i) => {
      const c = makeCard(p === me ? info : null, deckTop());
      setDeck(Math.max(0, deckN - 1));
      if (p === me) own.push(c);
      else s?.cards.push(c);
      fly(c, { dur: 0.5, delay: i * gap, arc: 0.8, bow: (i % 2 ? 1 : -1) * 0.25, spin: 1.2 });
      if (!s && p !== me) drop(c);
    });
    if (p === me) { resort(); placeHand(); } else if (s) placeSeatCards(s);
  }
  /** Dealing: everybody's cards come from the pile one after the other. */
  function dealRound(v, order, looks) {
    lay(v, order, looks);
    let i = 0;
    const lists = [own, ...seats.map((s) => s.cards)];
    const most = Math.max(...lists.map((l) => l.length));
    for (let k = 0; k < most; k++) for (const l of lists) {
      const c = l[k];
      if (!c) continue;
      const d = deckTop();
      c.mesh.position.copy(d.pos);
      c.mesh.quaternion.copy(d.quat);
      c.mesh.scale.setScalar(1);
      fly(c, { dur: 0.42, delay: i++ * 0.035, arc: 0.7, spin: 1.5 });
    }
    for (const c of pile) {
      const d = deckTop();
      c.mesh.position.copy(d.pos);
      c.mesh.quaternion.copy(d.quat);
      fly(c, { dur: 0.45, delay: i * 0.035 + 0.1, arc: 0.6, done: () => whoosh('land', 1) });
    }
    return i * 0.035 + 0.55;
  }
  /** Hands change places. `moves`: [[from seat, to seat], …]; `hand`: my new cards. */
  function moveHands(moves, hand) {
    const taken = new Map(moves.map(([a]) => [a, handOf(a).slice()]));
    for (const [a, b] of moves) {
      const list = taken.get(a);
      if (b === me) {
        own = list;
        const cs = sortCards(hand);
        while (own.length > cs.length) drop(own.pop());
        while (own.length < cs.length) own.push(makeCard(null, deckTop()));
        own.forEach((c, i) => tellCard(c, cs[i]));
      } else if (seatFor(b)) {
        seatFor(b).cards = list;
        list.forEach((c) => tellCard(c, null));
      }
    }
    placeAll();
    for (const [, b] of moves) handOf(b).forEach((c, i) => fly(c, { dur: 0.75, delay: i * 0.03, arc: 1.1, bow: b === me ? 0 : 0.5, spin: 2 }));
  }
  /** The whirl: all hands rise into a storm and come down newly mixed. */
  function whirl(hand, counts) {
    const list = [own, ...seats.map((s) => s.cards)].flat();
    windBoost = 1.6;
    const deal = () => {
      const pool = list.slice();
      own = [];
      for (const s of seats) s.cards = [];
      const cs = sortCards(hand);
      for (const info of cs) { const c = pool.pop() ?? makeCard(info, deckTop()); tellCard(c, info); own.push(c); }
      for (const s of seats) while (s.cards.length < counts[s.p]) { const c = pool.pop() ?? makeCard(null, deckTop()); tellCard(c, null); s.cards.push(c); }
      pool.forEach(drop);
      placeAll();
      [own, ...seats.map((s) => s.cards)].forEach((l) => l.forEach((c, i) => fly(c, { dur: 0.6, delay: i * 0.04, arc: 0.6, spin: 3 })));
    };
    if (calm || !list.length) { deal(); return; }
    for (const s of seats) s.fig.setMood('shock');
    storm = { t: 0, dur: 1.9, list, from: list.map((c) => ({ pos: c.mesh.position.clone(), quat: c.mesh.quaternion.clone(), scale: c.mesh.scale.x })), done: deal };
    for (const c of list) { c.anim = null; c.mesh.material = kit.material; }
    stage.invalidate();
  }

  return {
    stage, setStart, lay, settle, throwCard, drawCards, dealRound, moveHands, whirl, setTone,
    gust(k = 1) { windBoost = Math.max(windBoost, k); stage.invalidate(); },
    setActive(p) { active = p; stage.invalidate(); },
    mood(p, m) { seatFor(p)?.fig.setMood(m); stage.invalidate(); },
    setPlayable(ids) { playable = new Set(ids); placeHand(); stage.invalidate(); },
    setView(v) { Object.assign(view, v); aim(); },
    lift,
    get busy() { return Boolean(storm) || [...cards].some((c) => c.anim); },
    /** Screen position under a player's cards, for the name plate. */
    seatPoint(p) {
      const s = seatFor(p);
      if (!s) return null;
      const at = (y, z) => { probe.set(0, y, z).multiplyScalar(s.size).applyAxisAngle(Y, s.face).add(s.pos).project(camera); return { x: ((probe.x + 1) / 2) * W, y: ((1 - probe.y) / 2) * H }; };
      return { foot: at(0, 0.75), head: at(1.5, 0) };
    },
    pilePoint(which) {
      probe.copy(which === 'deck' ? DECK : DISCARD);
      probe.z += 0.95;
      probe.project(camera);
      return { x: ((probe.x + 1) / 2) * W, y: ((1 - probe.y) / 2) * H };
    },
    handIds: () => own.map((c) => c.info?.id),
    handTop: () => H - handInfo.w * (1.6 + (handInfo.rows - 1) * 0.62) - 16,
    cardPoint(id) {
      const c = own.find((x) => x.info?.id === id);
      if (!c) return null;
      probe.copy(c.to.pos).project(camera);
      return { x: ((probe.x + 1) / 2) * W, y: ((1 - probe.y) / 2) * H };
    },
    setPaused: (v) => stage.setPaused(v),
    destroy() {
      offResize();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('pointerleave', leave);
      if (clinger) clinger.dispose();
      clear();
      kit.dispose();
      people.dispose();
      stage.destroy();
    },
  };
}
