// The board on its wine-red cloth: turned men, captured rows, camera, dragging. It knows no rules:
// the game says what stands where and which move to play; it reports which square was touched.
import { THREE, addLights, canvasTexture, createStage } from '../three-kit.js';
import { buildPieces, faceParts } from './pieces.js';
import { drawSymbol } from './symbols.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const out3 = (k) => 1 - (1 - k) ** 3;
const xOf = (sq) => (sq & 7) - 3.5;
const zOf = (sq) => (sq >> 3) - 3.5;

function grain(g, w, h, base, dark, light, lines, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++) {
    const y = rnd() * h, amp = 2 + rnd() * h * 0.014, f = 0.6 + rnd() * 1.6, p = rnd() * TAU;
    g.strokeStyle = rnd() < 0.66 ? dark : light;
    g.globalAlpha = 0.06 + rnd() * 0.2;
    g.lineWidth = 0.7 + rnd() * h * 0.005;
    g.beginPath();
    for (let x = 0; x <= w; x += w / 24) g.lineTo(x, y + Math.sin((x / w) * TAU * f + p) * amp);
    g.stroke();
  }
  g.globalAlpha = 1;
}

export function createChessBoard(container, { calm = false, touch = false, press, drop, clack = () => {} }) {
  const stage = createStage(container, { background: '#5c0b23', fov: 28, environment: 0.5, maxDpr: touch ? 1.75 : 2 });
  const { scene, camera, canvas } = stage;
  stage.renderer.toneMapping = THREE.NeutralToneMapping;
  canvas.style.borderRadius = '0';
  const { sun } = addLights(scene, { radius: 7.5, key: 2.5, fill: 0.55, color: 0xfff0d8, fillColor: 0xffc9d2, position: [-0.7, 1.25, 0.55], mapSize: touch ? 1024 : 2048 });
  sun.shadow.radius = 5;

  /* ---- Cloth, frame, squares ---- */
  const cloth = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({
    roughness: 0.95,
    map: canvasTexture(1024, 1024, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.36);
      r.addColorStop(0, '#7d1231');
      r.addColorStop(0.45, '#650c26');
      r.addColorStop(1, '#470619');
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    }),
  }));
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.y = -0.42;
  cloth.receiveShadow = true;
  scene.add(cloth);

  const wood = (base, dark, light, lines, seed) => {
    const t = canvasTexture(1024, 1024, (g, w, h) => grain(g, w, h, base, dark, light, lines, seed));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const lacquer = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, ...o });
  const HALF = 4.62;
  const frame = new THREE.Mesh(new THREE.RoundedBoxGeometry(HALF * 2, 0.4, HALF * 2, 4, 0.1), lacquer({ map: wood('#8a5226', '#4a250c', '#c08549', 260, 5) }));
  frame.position.y = -0.225;
  frame.castShadow = frame.receiveShadow = true;
  scene.add(frame);
  // Brass inlay and coordinates, readable from both sides
  const inlay = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshStandardMaterial({
    transparent: true, metalness: 0.55, roughness: 0.38, depthWrite: false,
    map: canvasTexture(1848, 1848, (g, w) => {
      const u = w / (HALF * 2), mid = w / 2;
      g.strokeStyle = '#e9b758';
      g.lineWidth = u * 0.035;
      g.strokeRect(mid - 4.07 * u, mid - 4.07 * u, 8.14 * u, 8.14 * u);
      g.fillStyle = '#ffdf9c';
      g.font = `700 ${u * 0.27}px "Bricolage Grotesque", system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) {
        const c = (i - 3.5) * u;
        for (const turnBy of [0, Math.PI]) {
          const v = turnBy ? 7 - i : i;
          g.save();
          g.translate(mid, mid);
          g.rotate(turnBy);
          g.fillText('abcdefgh'[v], c, 4.34 * u);
          g.fillText(String(8 - v), -4.34 * u, c);
          g.restore();
        }
      }
    }),
  }));
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = -0.0235;
  scene.add(inlay);

  for (const [shade, map] of [[0, wood('#f2d9ab', '#c99a5e', '#fff2d2', 200, 11)], [1, wood('#93222f', '#560c1b', '#b84450', 240, 23)]]) {
    const parts = [];
    for (let sq = 0; sq < 64; sq++) {
      if ((((sq >> 3) + (sq & 7)) & 1) !== shade) continue;
      const g = new THREE.RoundedBoxGeometry(0.985, 0.12, 0.985, 2, 0.022);
      const p = g.attributes.position, uv = g.attributes.uv;
      const ox = ((sq * 37) % 64) / 64, oy = ((sq * 23) % 64) / 64;
      for (let i = 0; i < p.count; i++) uv.setXY(i, ox + p.getX(i) * 0.3, oy + p.getZ(i) * 0.24);
      parts.push(g.translate(xOf(sq), -0.06, zOf(sq)));
    }
    const mesh = new THREE.Mesh(THREE.mergeGeometries(parts), lacquer({ map, roughness: 0.5, clearcoat: 0.35 }));
    parts.forEach((g) => g.dispose());
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  /* ---- Markers ---- */
  const flat = (w, draw, y, opacity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(w, w, draw), transparent: true, depthWrite: false, opacity, toneMapped: false }));
    m.position.y = y;
    m.visible = false;
    m.renderOrder = 1;
    scene.add(m);
    return m;
  };
  const paintLast = (g, w) => {
    g.fillStyle = 'rgba(247,181,45,.5)';
    g.fillRect(w * 0.01, w * 0.01, w * 0.98, w * 0.98);
    g.strokeStyle = '#ffd877';
    g.lineWidth = w * 0.045;
    g.strokeRect(w * 0.035, w * 0.035, w * 0.93, w * 0.93);
  };
  const lastA = flat(128, paintLast, 0.004), lastB = flat(128, paintLast, 0.004);
  const chosen = flat(256, (g, w) => {
    g.fillStyle = 'rgba(255,240,200,.55)';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#fff6df';
    g.lineWidth = w * 0.07;
    g.strokeRect(w * 0.035, w * 0.035, w * 0.93, w * 0.93);
  }, 0.006);
  const under = flat(256, (g, w) => {
    g.strokeStyle = '#fff6df';
    g.lineWidth = w * 0.08;
    g.strokeRect(w * 0.04, w * 0.04, w * 0.92, w * 0.92);
  }, 0.01);
  const alarm = flat(256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.5);
    r.addColorStop(0, 'rgba(255,236,190,.95)');
    r.addColorStop(0.55, 'rgba(255,120,30,.9)');
    r.addColorStop(1, 'rgba(230,30,20,0)');
    g.fillStyle = r;
    g.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, d = w * (i % 2 ? 0.34 : 0.5);
      g.lineTo(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d);
    }
    g.fill();
  }, 0.008);
  const dotGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.05, 28), hitGeo = new THREE.TorusGeometry(0.43, 0.035, 10, 44).rotateX(Math.PI / 2);
  const brass = new THREE.MeshPhysicalMaterial({ color: '#f0b445', metalness: 0.75, roughness: 0.3, emissive: '#7a4a08', emissiveIntensity: 0.5 });
  const dots = Array.from({ length: 28 }, () => {
    const m = new THREE.Mesh(dotGeo, brass);
    m.visible = false;
    scene.add(m);
    return m;
  });
  const arrow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffc23d', transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false }));
  arrow.visible = false;
  scene.add(arrow);

  /* ---- Men ---- */
  const shapes = buildPieces();
  const mats = {
    1: new THREE.MeshPhysicalMaterial({ color: '#f7e8c6', roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.2 }),
    [-1]: new THREE.MeshPhysicalMaterial({ color: '#5a0c26', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
    gold: new THREE.MeshStandardMaterial({ color: '#eab04a', metalness: 1, roughness: 0.24 }),
    dark: new THREE.MeshPhysicalMaterial({ color: '#160609', roughness: 0.2, clearcoat: 1 }),
    white: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 1 }),
  };
  const symbolMats = new Map();
  const symbolMat = (piece) => {
    if (!symbolMats.has(piece)) symbolMats.set(piece, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(256, 256, (g) => drawSymbol(g, piece, 128, 134, 262)) }));
    return symbolMats.get(piece);
  };
  const face = faceParts();
  const symbolGeo = new THREE.PlaneGeometry(0.98, 0.98).rotateX(-Math.PI / 2);
  let men = new Map(); // square -> man
  let trays = { 1: [], [-1]: [] }; // captured men by colour
  let isFlat = false;

  function makeMan(piece) {
    const side = Math.sign(piece), shape = shapes[Math.abs(piece)];
    const root = new THREE.Group();
    const solid = new THREE.Group();
    const add = (geo, mat, shadow = true) => {
      if (!geo) return;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow;
      m.receiveShadow = true;
      solid.add(m);
    };
    add(shape.body, mats[side]);
    add(shape.gold, mats.gold, Math.abs(piece) !== 4);
    add(shape.dark, mats.dark, false);
    if (side < 0 && Math.abs(piece) === 2) solid.rotation.y = Math.PI;
    const symbol = new THREE.Mesh(symbolGeo, symbolMat(piece));
    symbol.position.y = 0.03;
    symbol.renderOrder = 3;
    root.add(solid, symbol);
    const man = { piece, side, root, solid, symbol, face: null };
    if (Math.abs(piece) === 6) {
      man.face = new THREE.Group();
      man.face.add(new THREE.Mesh(face.white, mats.white), new THREE.Mesh(face.black, mats.dark));
      man.face.visible = false;
      solid.add(man.face);
    }
    root.userData.man = man;
    dress(man);
    scene.add(root);
    return man;
  }
  function dress(man) {
    man.solid.visible = !isFlat;
    man.symbol.visible = isFlat;
  }
  const place = (man, sq) => {
    man.root.position.set(xOf(sq), 0, zOf(sq));
    man.root.rotation.set(0, 0, 0);
    man.root.scale.setScalar(1);
  };
  const remove = (man) => scene.remove(man.root);

  function traySpot(side, i) {
    // White men lost stand at Black's right hand and the other way round.
    const s = side === -1 ? 1 : -1;
    if (view.tall) return { x: s * (-3.7 + (i % 15) * 0.53), y: -0.42, z: s * 5.12, k: 0.62 };
    const row = i % 8, col = Math.floor(i / 8);
    return { x: s * (5.12 + col * 0.7), y: -0.42, z: s * (3.6 - row * 0.78), k: 0.74 };
  }
  function settleTrays() {
    for (const side of [1, -1]) {
      trays[side].forEach((man, i) => {
        const p = traySpot(side, i);
        man.root.position.set(p.x, p.y, p.z);
        man.root.scale.setScalar(p.k);
        man.root.rotation.set(0, 0, 0);
      });
    }
  }

  /* ---- Animations: a list of running steps, all can be finished at once ---- */
  let runs = [];
  function run(seconds, fn, { delay = 0, done } = {}) {
    return new Promise((resolve) => {
      runs.push({ t: -delay, seconds: calm ? 0.01 : seconds, fn, end: () => { done?.(); resolve(); } });
      stage.invalidate();
    });
  }
  function finishAll() {
    while (runs.length) {
      const list = runs;
      runs = [];
      for (const r of list) { r.fn(1); r.end(); }
    }
  }

  let shake = 0;
  let checkSq = -1;
  let checkAge = 9;
  let demo = false;

  /* ---- Camera: always fits the board into the free part of the screen ---- */
  const view = { rect: null, tall: false, side: 1, flat: false, az: 0, pitch: 0.92, orbitAz: 0, orbitPitch: 0 };
  let sway = 0;
  const probe = new THREE.Vector3();
  function goal() {
    const pitch = view.flat ? 1.5698 : demo ? 0.44 : view.tall ? 1.06 : 0.9;
    return { az: view.side === 1 ? 0 : Math.PI, pitch };
  }
  function aim(az, pitch) {
    const W = Math.max(1, container.clientWidth), H = Math.max(1, container.clientHeight);
    const rect = view.rect ?? { x: 0, y: 0, w: W, h: H };
    const pts = [];
    const spread = demo ? 4.2 : HALF;
    for (const x of [-spread, spread]) for (const z of [-spread, spread]) pts.push([x, 0, z]);
    if (!view.flat) for (const x of [-3.5, 3.5]) for (const z of [-3.5, 3.5]) pts.push([x, 1.5, z]);
    if (!demo) {
      if (view.tall) for (const z of [-5.4, 5.4]) pts.push([0, 0, z]);
      else for (const x of [-5.4, 5.4]) pts.push([x, 0, 3.8], [x, 0, -3.8]);
    }
    camera.clearViewOffset();
    camera.aspect = W / H;
    const box = [0, 0, 0, 0];
    const measure = (d) => {
      camera.position.set(Math.sin(az) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(az) * Math.cos(pitch) * d);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, demo ? 0.5 : 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      box[0] = box[1] = 1e9;
      box[2] = box[3] = -1e9;
      for (const p of pts) {
        probe.set(...p).project(camera);
        const x = (probe.x + 1) / 2 * W, y = (1 - probe.y) / 2 * H;
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      }
      return Math.max((box[2] - box[0]) / rect.w, (box[3] - box[1]) / rect.h);
    };
    let lo = 11, hi = 90;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (measure(mid) > (demo ? 1.12 : 1)) lo = mid;
      else hi = mid;
    }
    measure(hi);
    const ox = (box[0] + box[2]) / 2 - (rect.x + rect.w / 2), oy = (box[1] + box[3]) / 2 - (rect.y + rect.h / 2);
    camera.setViewOffset(W, H, ox, oy, W, H);
    if (shake > 0) camera.position.y += Math.sin(shake * 60) * 0.05 * shake;
  }

  let aimed = '';
  const cam = { az: 0, pitch: 0.44, blend: 0 };
  stage.onFrame((dt, time) => {
    let busy = false;
    for (const r of [...runs]) {
      if (!runs.includes(r)) continue;
      r.t += dt;
      if (r.t < 0) { busy = true; continue; }
      const k = clamp(r.t / r.seconds, 0, 1);
      r.fn(k);
      busy = true;
      if (k >= 1) {
        runs.splice(runs.indexOf(r), 1);
        r.end();
      }
    }
    const g = goal();
    let toAz = g.az + view.orbitAz;
    if (demo && !calm) { sway += dt; toAz += 0.45 + Math.sin(sway * 0.16) * 0.35; busy = true; } else if (demo) toAz += 0.45;
    const toPitch = clamp(g.pitch + view.orbitPitch, 0.35, 1.5698);
    const f = calm ? 1 : 1 - Math.exp(-dt * 5.5);
    cam.az = lerp(cam.az, toAz, f);
    cam.pitch = lerp(cam.pitch, toPitch, f);
    if (Math.abs(cam.az - toAz) + Math.abs(cam.pitch - toPitch) > 0.001) busy = true;
    else { cam.az = toAz; cam.pitch = toPitch; }
    // Symbols take over while the camera is nearly overhead.
    const nowFlat = view.flat && cam.pitch > 1.38;
    if (nowFlat !== isFlat) {
      isFlat = nowFlat;
      for (const man of allMen()) dress(man);
    }
    if (isFlat) for (const man of allMen()) man.symbol.rotation.y = cam.az;
    shake = Math.max(0, shake - dt * 3);
    if (shake > 0) busy = true;
    if (checkSq >= 0) {
      checkAge += dt;
      const s = 1.15 + (calm ? 0 : Math.sin(checkAge * 5) * 0.12);
      alarm.scale.set(s, 1, s);
      const king = men.get(checkSq);
      if (king?.face) king.face.rotation.y = cam.az;
      if (king && checkAge < 0.7 && !calm) king.solid.rotation.z = Math.sin(checkAge * 34) * 0.12 * (1 - checkAge / 0.7);
      else if (king && !king.fallen) king.solid.rotation.z = 0;
      busy ||= !calm;
    }
    if (arrow.visible && !calm) { arrow.material.opacity = 0.75 + Math.sin(time * 5) * 0.2; busy = true; }
    const key = `${cam.az.toFixed(4)}|${cam.pitch.toFixed(4)}|${shake.toFixed(2)}|${JSON.stringify(view.rect)}|${view.flat}${demo}|${container.clientWidth}x${container.clientHeight}`;
    if (key !== aimed) { aimed = key; aim(cam.az, cam.pitch); }
    return busy;
  });
  stage.onResize(() => { aimed = ''; });

  const allMen = () => [...men.values(), ...trays[1], ...trays[-1]];

  /* ---- Pointer ---- */
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster();
  function hits(e, height = 0) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
    plane.constant = -height;
    const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
    const sq = p && Math.abs(p.x) < 4 && Math.abs(p.z) < 4 ? Math.floor(p.z + 4) * 8 + Math.floor(p.x + 4) : -1;
    return { p, sq };
  }
  let hold = null;
  function down(e) {
    if (hold || e.button > 0) return;
    const { sq } = hits(e);
    let manSq = -1;
    if (!isFlat) {
      const roots = [...men.values()].map((m) => m.root);
      const hit = ray.intersectObjects(roots, true)[0];
      if (hit) for (const [s, m] of men) if (hit.object.parent.parent === m.root || hit.object.parent.parent?.parent === m.root) manSq = s;
    }
    const grabbed = press(manSq, sq);
    canvas.setPointerCapture(e.pointerId);
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, sq: grabbed, moved: false, orbit: grabbed < 0 && sq < 0 && manSq < 0 && !demo, az: view.orbitAz, pitch: view.orbitPitch };
  }
  function move(e) {
    if (!hold || e.pointerId !== hold.id) return;
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
    if (!hold.moved && Math.hypot(dx, dy) < 9) return;
    hold.moved = true;
    if (hold.orbit && !view.flat) {
      view.orbitAz = clamp(hold.az - dx * 0.005, -0.9, 0.9);
      view.orbitPitch = clamp(hold.pitch + dy * 0.004, -0.45, 0.5);
      stage.invalidate();
    }
    const man = hold.sq >= 0 && men.get(hold.sq);
    if (!man) return;
    const { p, sq } = hits(e, isFlat ? 0 : 0.3);
    if (p) man.root.position.set(clamp(p.x, -4.6, 4.6), 0.38, clamp(p.z, -4.6, 4.6));
    under.visible = sq >= 0;
    if (sq >= 0) under.position.set(xOf(sq), 0.01, zOf(sq));
    stage.invalidate();
  }
  function up(e) {
    if (!hold || e.pointerId !== hold.id) return;
    const h = hold;
    hold = null;
    under.visible = false;
    stage.invalidate();
    if (h.sq < 0) return;
    const man = men.get(h.sq);
    const target = h.moved && e.type !== 'pointercancel' ? hits(e, isFlat ? 0 : 0.3).sq : -1;
    const taken = drop(h.sq, target, h.moved);
    if (!taken && h.moved && man && men.get(h.sq) === man) {
      const from = man.root.position.clone();
      run(0.18, (k) => man.root.position.set(lerp(from.x, xOf(h.sq), out3(k)), lerp(from.y, 0, k), lerp(from.z, zOf(h.sq), out3(k))));
    }
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  /* ---- What the game calls ---- */
  function setMark(mesh, sq) {
    mesh.visible = sq >= 0;
    if (sq >= 0) { mesh.position.x = xOf(sq); mesh.position.z = zOf(sq); }
  }

  /** Puts everything where it belongs, without animation. lost = { 1: [types], -1: [types] } */
  function setPosition(board, lost = { 1: [], [-1]: [] }) {
    finishAll();
    hold = null;
    under.visible = false;
    for (const man of allMen()) remove(man);
    men = new Map();
    board.forEach((p, sq) => {
      if (!p) return;
      const man = makeMan(p);
      place(man, sq);
      men.set(sq, man);
    });
    trays = { 1: [], [-1]: [] };
    for (const side of [1, -1]) trays[side] = lost[side].map((t) => makeMan(side * t));
    settleTrays();
    setCheck(-1);
    stage.invalidate();
  }

  function setCheck(sq) {
    const old = men.get(checkSq);
    if (old?.face && !old.fallen) { old.face.visible = false; old.solid.rotation.z = 0; }
    if (sq !== checkSq) checkAge = 0;
    checkSq = sq;
    setMark(alarm, sq);
    const king = men.get(sq);
    if (king?.face) king.face.visible = true;
    stage.invalidate();
  }

  /** Plays one move. mv = { from, to, cap, promo, flag }. `placed`: the man was dropped by hand. */
  function playMove(mv, placed = false) {
    finishAll();
    const man = men.get(mv.from);
    if (!man) return Promise.resolve();
    const capSq = mv.flag === 'ep' ? (mv.from >> 3) * 8 + (mv.to & 7) : mv.to;
    const victim = mv.cap ? men.get(capSq) : null;
    men.delete(mv.from);
    if (victim) men.delete(capSq);
    men.set(mv.to, man);
    const all = [];
    const a = man.root.position.clone();
    const bx = xOf(mv.to), bz = zOf(mv.to);
    const dist = Math.hypot(bx - a.x, bz - a.z);
    const knight = Math.abs(man.piece) === 2;
    const time = placed ? 0.12 : 0.26 + dist * 0.045 + (victim ? 0.08 : 0);
    const lift = isFlat ? 0.05 : placed ? a.y : victim ? 0.75 + dist * 0.05 : knight ? 0.95 : 0.16 + dist * 0.02;
    const lean = isFlat || placed ? 0 : 0.2;
    const ang = Math.atan2(bx - a.x, bz - a.z);
    all.push(run(time, (k) => {
      const e = victim && !placed ? k * k * (2.2 - 1.2 * k) : smooth(k);
      // a capture hangs in the air for a moment and then comes down hard
      const y = placed ? lift * (1 - k) : victim ? lift * Math.sin(Math.min(1, k * 1.12) ** 1.5 * Math.PI) : lift * 4 * k * (1 - k);
      man.root.position.set(lerp(a.x, bx, e), Math.max(0, y), lerp(a.z, bz, e));
      man.root.rotation.set(Math.cos(ang) * lean * Math.sin(k * Math.PI), 0, -Math.sin(ang) * lean * Math.sin(k * Math.PI));
    }, {
      done: () => {
        place(man, mv.to);
        clack(victim ? 1 : 0.4);
        if (victim && !calm) shake = 0.55;
        if (mv.promo) {
          const queen = makeMan(man.side * mv.promo);
          place(queen, mv.to);
          remove(man);
          men.set(mv.to, queen);
          run(0.4, (k) => queen.root.scale.setScalar(0.4 + 0.6 * out3(k) + Math.sin(k * Math.PI) * 0.22));
        }
      },
    }));
    if (victim) {
      const spot = traySpot(victim.side, trays[victim.side].length);
      trays[victim.side].push(victim);
      const v = victim.root.position.clone();
      const spin = isFlat ? 0 : TAU * (dist > 0 ? 1 : 0);
      const axis = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
      all.push(run(0.62, (k) => {
        const e = smooth(k);
        victim.root.position.set(lerp(v.x, spot.x, e), lerp(v.y, spot.y, k) + (isFlat ? 0.3 : 2.1) * 4 * k * (1 - k), lerp(v.z, spot.z, e));
        victim.root.setRotationFromAxisAngle(axis, spin * out3(k));
        victim.root.scale.setScalar(lerp(1, spot.k, e));
      }, { delay: calm ? 0 : time * 0.86, done: () => { victim.root.rotation.set(0, 0, 0); clack(0.2); } }));
    }
    if (mv.flag === 'castleK' || mv.flag === 'castleQ') {
      const row = (mv.from >> 3) * 8, k0 = mv.flag === 'castleK';
      const rf = row + (k0 ? 7 : 0), rt = row + (k0 ? 5 : 3);
      const rook = men.get(rf);
      men.delete(rf);
      men.set(rt, rook);
      all.push(run(0.34, (k) => rook.root.position.set(lerp(xOf(rf), xOf(rt), smooth(k)), isFlat ? 0 : 1.7 * 4 * k * (1 - k) * 0.6, zOf(rf)), { delay: calm ? 0 : 0.2, done: () => clack(0.5) }));
    }
    return Promise.all(all);
  }

  /** Game over by mate: the losing king tips over, the winners hop. */
  function finale(winner) {
    const lost = [...men.values()].find((m) => m.piece === -winner * 6);
    if (!lost || isFlat) return;
    lost.fallen = true;
    if (lost.face) { lost.face.visible = true; lost.face.rotation.y = cam.az; }
    run(0.9, (k) => {
      const e = k < 0.62 ? (k / 0.62) ** 2.4 : 1 - Math.sin(((k - 0.62) / 0.38) * Math.PI) * 0.07;
      lost.solid.rotation.z = -e * 1.4;
      lost.solid.position.set(e * -0.3, e * 0.33, 0);
    }, { delay: 0.25, done: () => { clack(1); shake = 0.7; } });
    if (calm) return;
    [...men.values()].filter((m) => m.side === winner).forEach((m, i) => {
      run(0.42, (k) => { m.root.position.y = Math.sin(k * Math.PI) * 0.45; }, { delay: 1.1 + i * 0.07 });
    });
  }

  function setArrow(from, to) {
    arrow.visible = from >= 0;
    if (from < 0) return stage.invalidate();
    const s = new THREE.Shape();
    const dx = xOf(to) - xOf(from), dz = zOf(to) - zOf(from), len = Math.hypot(dx, dz);
    s.moveTo(0.3, -0.08);
    for (const p of [[len - 0.42, -0.08], [len - 0.42, -0.24], [len - 0.05, 0], [len - 0.42, 0.24], [len - 0.42, 0.08], [0.3, 0.08]]) s.lineTo(...p);
    arrow.geometry.dispose();
    arrow.geometry = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
    arrow.rotation.y = -Math.atan2(dz, dx);
    arrow.position.set(xOf(from), 0.03, zOf(from));
    arrow.renderOrder = 2;
    return stage.invalidate();
  }

  return {
    stage, setPosition, playMove, setCheck, finale, setArrow,
    finish: finishAll,
    get moving() { return runs.length > 0; },
    mark({ selected = -1, last = null, targets = [] }) {
      setMark(chosen, selected);
      setMark(lastA, last ? last.from : -1);
      setMark(lastB, last ? last.to : -1);
      dots.forEach((d, i) => {
        const t = targets[i];
        d.visible = Boolean(t);
        if (!t) return;
        d.geometry = t.cap ? hitGeo : dotGeo;
        d.position.set(xOf(t.to), t.cap ? 0.04 : 0.025, zOf(t.to));
      });
      stage.invalidate();
    },
    setView(v) {
      const tall = view.tall;
      Object.assign(view, v);
      if ('demo' in v) demo = v.demo;
      if ('side' in v || 'flat' in v) { view.orbitAz = 0; view.orbitPitch = 0; }
      if (tall !== view.tall && !runs.length) settleTrays();
      aimed = '';
      stage.invalidate();
    },
    jumpCamera() { const g = goal(); cam.az = g.az; cam.pitch = g.pitch; aimed = ''; stage.invalidate(); },
    /** Middle of a square in screen pixels, for the promotion picker. */
    screenOf(sq) {
      probe.set(xOf(sq), 0.4, zOf(sq)).project(camera);
      return { x: (probe.x + 1) / 2 * container.clientWidth, y: (1 - probe.y) / 2 * container.clientHeight };
    },
    setPaused: (v) => stage.setPaused(v),
    destroy() {
      runs = [];
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      // parts that may not hang in the scene right now
      for (const s of shapes) for (const k of ['body', 'gold', 'dark']) s?.[k]?.dispose();
      for (const g of [face.white, face.black, dotGeo, hitGeo, symbolGeo]) g.dispose();
      for (const m of [...Object.values(mats), brass]) m.dispose();
      for (const m of symbolMats.values()) { m.map.dispose(); m.dispose(); }
      stage.destroy();
    },
  };
}
