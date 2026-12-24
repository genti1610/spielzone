// Skyline Tycoon: das Brett in 3D. Schnittstelle in docs/mietkoenig.md.
//
// Aufbau: `model` ist der gezeigte Spielstand (Figuren, Besitz, Gebäude, Würfel, Sieger). place…() stellt die Szene
// ausschließlich aus `model` und den flüchtigen Animationswerten `fx` auf. Ein Ereignis animiert über `fx`, danach
// trägt commit() es ins Modell ein. Deshalb entspricht das Bild nach play() immer dem von sync().
//
// Kamera: 'ganz' (ganzes Feld), 'figur' (eigene Figur), 'feld' (ein Grundstück) oder 'frei'. Ziehen dreht und neigt.
// In 'ganz' bleibt das Brett dabei immer vollständig im Bild, jede andere Geste macht die Kamera frei. Das Spiel selbst
// bewegt sie nie.
import { THREE, createStage, canvasTexture, createDie, setDie, rollDice, disposeTree } from '../three-kit.js';
import { SPACES, SIZE, SIDE } from './data.js';
import {
  createToken, metalMaterial, buildingMaterial, levelGeometries, cityGeometry, HEIGHTS, createRoomEnvironment, drawPlayerSymbol, symbolIndex, inkOn,
} from './pieces.js';
import { paintStrip, paintCorner, paintCentre, paintWood, paintLoan, cityPlan, ROOM, PAPER } from './boardart.js';

const CORNER = 1.6; // Feldtiefe und Eckenmaß
const INNER = (SIDE - 1) / 2; // halbe Kantenlänge der Mitte
const HALF = INNER + CORNER;
const RIM = 0.34; // Rand für die Besitzmarken
const EDGE = HALF + RIM;
const LOT = 0.5;
const TOKEN = 0.5;
const DIE = 0.62;
const PLAZA = { x: 0, z: 2.35, r: 1.12 };
const PLAZA_PRINT = [400 + PLAZA.x * 100, 400 + PLAZA.z * 100, PLAZA.r * 100]; // Würfelplatz im Maß der Zeichnung
const JAIL = SPACES.findIndex((s) => s.type === 'jail');
const QUARTER = Math.PI / 2;
const FLAT = QUARTER; // Draufsicht

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
const drop = (k) => (k < 0.62 ? 1 - (k / 0.62) ** 2 : 0.09 * Math.sin(((k - 0.62) / 0.38) * Math.PI) * (1 - k) * 2.6);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

// Der Rundkurs beginnt vorn links und läuft im Uhrzeigersinn: links hoch, oben, rechts runter, unten zurück.
const sideOf = (i) => (Math.floor(i / SIDE) + 1) % 4; // Brettseite: 0 unten, 1 links, 2 oben, 3 rechts
const isCorner = (i) => i % SIDE === 0;
/** Punkt im Seitensystem (x nach rechts, z nach außen) in Weltkoordinaten. */
function toWorld(side, x, z) {
  const a = -side * QUARTER;
  return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
}
const localX = (i) => (isCorner(i) ? HALF - CORNER / 2 : INNER + 0.5 - (i % SIDE));
const spaceCentre = (i) => toWorld(sideOf(i), localX(i), HALF - CORNER / 2);

/** Feldnummer zu einem Punkt auf dem Brett oder null. */
function spaceAt(x, z) {
  for (let side = 0; side < 4; side += 1) {
    const a = -side * QUARTER;
    const lx = x * Math.cos(a) - z * Math.sin(a);
    const lz = x * Math.sin(a) + z * Math.cos(a);
    if (lz < INNER || lz > EDGE || lx < -INNER || lx > EDGE) continue;
    return ((side + 3) % 4) * SIDE + (lx > INNER ? 0 : clamp(Math.floor(INNER - lx) + 1, 1, SIDE - 1));
  }
  return null;
}

/** Standplätze für n Figuren auf Feld i: [{x, z, s}] in Weltkoordinaten. */
function standing(i, n, jailed) {
  if (n < 1) return [];
  const grid = (cols, dx, dz, s) => Array.from({ length: n }, (_, k) => {
    const rows = Math.ceil(n / cols);
    const row = Math.floor(k / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    return { x: ((k % cols) - (inRow - 1) / 2) * dx, z: (row - (rows - 1) / 2) * dz, s };
  });
  if (isCorner(i)) {
    const [cx, cz] = spaceCentre(i);
    const [ix, iz] = [-Math.sign(cx), -Math.sign(cz)];
    if (i === JAIL && !jailed) {
      // Besuch steht auf dem Flur, im Bogen an der Außenseite des runden Platzes
      const out = Math.atan2(-ix, -iz);
      return Array.from({ length: n }, (_, k) => {
        const a = out + (k - (n - 1) / 2) * Math.min(0.72, 4 / n);
        return { x: cx + Math.sin(a) * 0.62, z: cz + Math.cos(a) * 0.62, s: n > 4 ? 0.62 : 0.72 };
      });
    }
    const list = i === JAIL ? grid(n > 4 ? 3 : 2, 0.36, 0.4, n > 2 ? 0.6 : 0.74) : grid(n > 4 ? 3 : 2, 0.5, 0.56, n > 4 ? 0.76 : 0.9);
    return list.map((p) => ({ x: cx + p.x, z: cz + p.z, s: p.s }));
  }
  const s = [0, 1, 0.84, 0.8, 0.76, 0.66, 0.66][n] ?? 0.6;
  const list = n < 3 ? grid(1, 0, 0.52, s) : grid(2, 0.46, n > 4 ? 0.38 : 0.5, s);
  return list.map((p) => {
    const [x, z] = toWorld(sideOf(i), localX(i) + p.x, HALF - (CORNER - LOT) / 2 + p.z);
    return { x, z, s: p.s };
  });
}

/**
 * options: onSpace(index), onDiceClick(), onStep(index, pid, last), onBounce(strength 0..1), onCamera(mode),
 *          onFx(name) mit name 'haus' | 'abriss' | 'marke' | 'gefaengnis' | 'krone'
 */
export function createBoard(container, options = {}) {
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const small = touch && Math.min(window.screen.width, window.screen.height) < 700;
  const stage = createStage(container, { background: ROOM, fov: 28, environment: 0, maxDpr: 2 });
  const { scene, camera, renderer, canvas } = stage;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.autoUpdate = false;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Spielbrett Skyline Tycoon. Alle Felder stehen auch in der Übersicht Grundstücke.');
  canvas.style.cursor = 'grab';
  scene.fog = new THREE.Fog(ROOM, 34, 78);

  let destroyed = false;
  let paused = false;
  let speed = 1;
  const listeners = new AbortController();
  const on = (target, type, fn, extra = {}) => target.addEventListener(type, fn, { signal: listeners.signal, ...extra });

  /* ---- Licht ---- */
  let environment = createRoomEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.66;
  const lamp = new THREE.SpotLight('#fff1de', 1180, 0, 0.62, 1, 2);
  lamp.position.set(-8, 16, 5);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 32;
  lamp.shadow.radius = 4;
  lamp.shadow.bias = -0.0005;
  lamp.shadow.normalBias = 0.02;
  scene.add(lamp, lamp.target);

  /* ---- Texturen ---- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const unit = Math.min(small ? 300 : 400, Math.floor(renderer.capabilities.maxTextureSize / (SIDE - 1))); // Pixel je Feldbreite
  /** Textur w × h Zeicheneinheiten (100 = Feldbreite) mit k Pixeln je Einheit; repaint() zeichnet neu. */
  function print(w, h, k, draw) {
    const paint = (g) => { g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); draw(g); };
    const texture = canvasTexture(Math.round(w * k), Math.round(h * k), paint);
    texture.anisotropy = maxAniso;
    return { texture, repaint: () => { paint(texture.image.getContext('2d')); texture.needsUpdate = true; } };
  }
  function flat(w, h) {
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateX(-QUARTER);
    return g;
  }
  const board = new THREE.Group();
  scene.add(board);

  // Tisch: breite Dielen, nach außen im Halbdunkel der Stube
  const wood = (w, h, options, x = 1, y = 1) => {
    const t = canvasTexture(w, h, (g) => paintWood(g, w, h, options));
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(x, y);
    t.anisotropy = maxAniso;
    return t;
  };
  const table = new THREE.Mesh(flat(110, 110), new THREE.MeshStandardMaterial({ map: wood(1024, 1024, { planks: 5, tones: ['#9c7252', '#6f4a33'], seed: 5 }, 7, 7), roughness: 0.62 }));
  table.position.y = -0.62;
  table.rotation.y = 0.12;
  table.receiveShadow = true;
  scene.add(table);

  // Brett: dunkles Nussholz mit gerundeter Kante, darauf einzeln eingelegte Feldplatten
  const walnut = wood(1024, 1024, { planks: 9, tones: ['#6a4630', '#452c1e'], seed: 12 });
  const slab = new THREE.Mesh(new THREE.RoundedBoxGeometry(EDGE * 2 + 0.12, 0.56, EDGE * 2 + 0.12, 4, 0.13), new THREE.MeshStandardMaterial({ map: walnut, roughness: 0.42 }));
  slab.position.y = -0.33;
  slab.castShadow = true;
  slab.receiveShadow = true;
  board.add(slab);
  const card = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.7 });
  const slabs = new THREE.InstancedMesh(new THREE.RoundedBoxGeometry(0.97, 0.07, CORNER - 0.03, 2, 0.03), card, SIZE - 4);
  const discs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.785, 0.785, 0.07, 56), card, 4);
  const sheet = new THREE.Mesh(new THREE.RoundedBoxGeometry(INNER * 2 - 0.08, 0.07, INNER * 2 - 0.08, 2, 0.03), card);
  sheet.position.y = -0.047;
  for (const [mesh, corner] of [[slabs, false], [discs, true]]) {
    let n = 0;
    for (let i = 0; i < SIZE; i += 1) {
      if (isCorner(i) !== corner) continue;
      const [x, z] = spaceCentre(i);
      mesh.setMatrixAt(n++, new THREE.Matrix4().makeRotationY(-sideOf(i) * QUARTER).setPosition(x, -0.047, z));
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    board.add(mesh);
  }
  sheet.receiveShadow = true;
  board.add(sheet);

  // Felder: vier Seitenstreifen und vier Ecken. Die Schrift dreht sich mit der Kamera, am kleinen Bild stehen Kürzel.
  const look = { quarter: 0, compact: small };
  const tileMaterial = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.74, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const prints = [];
  for (let s = 0; s < 4; s += 1) {
    const p = print((SIDE - 1) * 100, 160, unit / 100, (g) => paintStrip(g, s, look.quarter, look.compact));
    prints.push(p);
    const mesh = new THREE.Mesh(flat(SIDE - 1, CORNER), tileMaterial(p.texture));
    const [x, z] = toWorld(s, 0, HALF - CORNER / 2);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = -s * QUARTER;
    mesh.receiveShadow = true;
    board.add(mesh);
  }
  for (let n = 0; n < 4; n += 1) {
    const p = print(160, 160, Math.min(unit, 340) / 100, (g) => paintCorner(g, n, look.quarter, look.compact));
    prints.push(p);
    const mesh = new THREE.Mesh(flat(CORNER, CORNER), tileMaterial(p.texture));
    const [x, z] = spaceCentre(n * SIDE);
    mesh.position.set(x, 0, z);
    mesh.receiveShadow = true;
    board.add(mesh);
  }
  const middle = print(800, 800, (small ? 1280 : 1800) / 800, (g) => paintCentre(g, { plaza: PLAZA_PRINT }));
  prints.push(middle);
  const centre = new THREE.Mesh(flat(INNER * 2, INNER * 2), tileMaterial(middle.texture));
  centre.receiveShadow = true;
  board.add(centre);

  let repaints = [];
  function setLook(quarter, compact) {
    if (look.quarter === quarter && look.compact === compact) return;
    Object.assign(look, { quarter, compact });
    repaints = prints.slice(0, 8);
    stage.invalidate();
  }

  /* ---- Gebäude, Altstadt, Besitzmarken ---- */
  const plaster = buildingMaterial(canvasTexture);
  const plan = cityPlan(PLAZA_PRINT).map((b) => ({ ...b, x: b.x / 100 - 4, z: b.y / 100 - 4, r0: b.r0 / 100, r1: b.r1 / 100 }));
  const city = new THREE.Mesh(cityGeometry(plan, PLAZA), plaster);
  city.castShadow = true;
  city.receiveShadow = true;
  board.add(city);
  const instanced = (geometry, material, count, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    board.add(mesh);
    return mesh;
  };
  const levels = levelGeometries();
  const towers = levels.map((g) => instanced(g.walls, plaster, 32));
  const roofs = levels.map((g) => instanced(g.roof, plaster, 32));
  for (const mesh of roofs) mesh.setColorAt(0, new THREE.Color('#ffffff'));
  const plateGeometry = new THREE.RoundedBoxGeometry(0.88, 0.06, 0.25, 2, 0.025);
  const plateFace = flat(0.86, 0.23);
  const plates = new Map(); // pid -> { body, top, frame, color }
  const loans = instanced(flat(1, CORNER), new THREE.MeshBasicMaterial({ map: canvasTexture(200, 320, (g) => { g.scale(2, 2); paintLoan(g); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 32, false);

  const overlay = (color, opacity) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    board.add(mesh);
    return mesh;
  };
  const marks = overlay('#c8601c', 1);
  const tint = overlay('#f2a93b', 0.26);
  const hover = overlay('#234a54', 0.9);

  /** Rahmen (w > 0) oder Flächen (w = 0) um Felder. */
  function outline(indices, w, y) {
    const pos = [];
    const quad = (i, x0, z0, x1, z1) => {
      const c = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => toWorld(sideOf(i), x, z));
      for (const k of [0, 1, 2, 0, 2, 3]) pos.push(c[k][0], y, c[k][1]);
    };
    for (const i of indices) {
      if (isCorner(i)) { // runder Platz
        const [cx, cz] = spaceCentre(i);
        const [r1, r0] = [0.775, w ? 0.775 - w : 0];
        for (let n = 0; n < 40; n += 1) {
          const [a, b] = [(n / 40) * Math.PI * 2, ((n + 1) / 40) * Math.PI * 2];
          const p = (r, t) => [cx + Math.sin(t) * r, y, cz + Math.cos(t) * r];
          for (const q of [p(r1, a), p(r1, b), p(r0, b), p(r1, a), p(r0, b), p(r0, a)]) pos.push(...q);
        }
        continue;
      }
      const half = 0.5;
      const [x0, x1, z0, z1] = [localX(i) - half + 0.012, localX(i) + half - 0.012, INNER, HALF];
      if (!w) quad(i, x0, z0, x1, z1);
      else {
        quad(i, x0, z0, x1, z0 + w);
        quad(i, x0, z1 - w, x1, z1);
        quad(i, x0, z0 + w, x0 + w, z1 - w);
        quad(i, x1 - w, z0 + w, x1, z1 - w);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return g;
  }
  function setOutline(mesh, indices, w, y) {
    mesh.geometry.dispose();
    mesh.geometry = outline(indices, w, y);
    mesh.visible = indices.length > 0;
  }

  /* ---- Würfel ---- */
  const dice = [0, 1].map((k) => {
    const die = createDie({ size: DIE, color: '#fbf3df', pip: '#234a54' });
    setDie(die, k ? 5 : 3, k ? -0.35 : 0.3);
    die.position.set(PLAZA.x + (k ? 0.44 : -0.44), DIE / 2 + 0.002, PLAZA.z + (k ? 0.16 : -0.14));
    die.material.forEach((m, f) => {
      const value = [2, 5, 1, 6, 3, 4][f];
      const at = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 3, 6, 2, 5, 8] }[value];
      m.map.dispose();
      m.map = canvasTexture(192, 192, (g) => {
        g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 192, 192);
        g.fillStyle = '#234a54';
        for (const n of at) { g.beginPath(); g.arc(48 + (n % 3) * 48, 48 + Math.floor(n / 3) * 48, value === 1 ? 24 : 17, 0, 7); g.fill(); }
      });
      m.map.anisotropy = maxAniso;
      m.roughness = 0.25;
    });
    board.add(die);
    return die;
  });
  const diceRest = dice.map((d) => d.position.clone());
  const ringMesh = (r0, r1) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), new THREE.MeshBasicMaterial({ color: '#c8601c', transparent: true, opacity: 0.95, depthWrite: false }));
    mesh.rotation.x = -QUARTER;
    mesh.visible = false;
    board.add(mesh);
    return mesh;
  };
  const diceRing = ringMesh(PLAZA.r - 0.05, PLAZA.r + 0.05);
  diceRing.position.set(PLAZA.x, 0.01, PLAZA.z);

  /* ---- Figuren ---- */
  const metal = metalMaterial();
  metal.envMap = environment.texture;
  metal.envMapIntensity = 1.5;
  const tokens = new Map(); // pid -> { group, id, color }
  const activeRing = ringMesh(0.68, 0.84);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 7, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffcf7d', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, alphaMap: canvasTexture(4, 128, (g) => { const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#000'); l.addColorStop(1, '#888'); g.fillStyle = l; g.fillRect(0, 0, 4, 128); }) }),
  );
  beam.visible = false;
  board.add(beam);

  /* ---- Modell ---- */
  let model = { order: [], players: {}, props: {}, dice: null, current: null, winner: null };
  let fx = {};
  const clearFx = () => { fx = { token: {}, plate: {}, tower: {}, beam: 1 }; };
  clearFx();

  function fromState(state) {
    const players = {};
    const order = (state?.order ?? []).filter((pid) => state.players?.[pid]);
    for (const pid of order) {
      const p = state.players[pid];
      players[pid] = { token: p.token, color: p.color, pos: p.pos ?? 0, jail: Boolean(p.jail) && p.pos === JAIL, out: Boolean(p.out) };
    }
    const props = {};
    for (const [i, p] of Object.entries(state?.props ?? {})) if (p?.owner != null) props[i] = { owner: p.owner, houses: p.houses ?? 0, mortgaged: Boolean(p.mortgaged) };
    return { order, players, props, dice: state?.dice ? [...state.dice] : null, current: state?.phase === 'over' ? null : state?.current ?? null, winner: state?.winner ?? null };
  }

  /** Trägt ein Ereignis ohne Animation ins Modell ein. */
  function commit(ev) {
    const p = model.players[ev.pid];
    const prop = model.props[ev.space];
    if (ev.t === 'dice') model.dice = [...ev.dice];
    else if (ev.t === 'move' && p) { p.pos = ev.to; p.jail = false; }
    else if (ev.t === 'jump' && p) { p.pos = ev.to; p.jail = ev.to === JAIL; }
    else if (ev.t === 'jail' && p) p.jail = Boolean(ev.in) && p.pos === JAIL;
    else if (ev.t === 'owner') {
      if (ev.to == null) delete model.props[ev.space];
      else model.props[ev.space] = { owner: ev.to, houses: prop?.houses ?? 0, mortgaged: prop?.mortgaged ?? false };
    } else if ((ev.t === 'build' || ev.t === 'sell') && prop) prop.houses = ev.houses;
    else if (ev.t === 'mortgage' && prop) prop.mortgaged = Boolean(ev.on);
    else if (ev.t === 'bankrupt' && p) p.out = true;
    else if (ev.t === 'turn') model.current = ev.pid;
    else if (ev.t === 'over') { model.winner = ev.winner; model.current = null; }
  }

  /* ---- Szene aus Modell und fx ---- */
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const S = new THREE.Vector3();
  const C = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0);

  /** Ruheplätze aller Figuren: pid -> {x, z, s}. `without` lässt eine Figur aus. */
  function layout(without = null) {
    const spots = new Map();
    const result = {};
    for (const pid of model.order) {
      const p = model.players[pid];
      if (p.out || pid === without) continue;
      const key = `${p.pos}${p.jail ? 'j' : ''}`;
      if (!spots.has(key)) spots.set(key, []);
      spots.get(key).push(pid);
    }
    for (const list of spots.values()) {
      const { pos, jail } = model.players[list[0]];
      standing(pos, list.length, jail).forEach((spot, k) => { result[list[k]] = spot; });
    }
    return result;
  }

  function ensureTokens() {
    for (const pid of model.order) {
      const p = model.players[pid];
      const have = tokens.get(pid);
      if (have && have.id === p.token && have.color === p.color) continue;
      if (have) removeToken(pid);
      const group = createToken(p.token, p.color, metal);
      board.add(group);
      tokens.set(pid, { group, id: p.token, color: p.color });
    }
    for (const pid of [...tokens.keys()]) if (!model.players[pid]) removeToken(pid);
  }
  function removeToken(pid) {
    const { group } = tokens.get(pid);
    board.remove(group);
    group.userData.figure.geometry.dispose();
    group.userData.ring.geometry.dispose();
    group.userData.ring.material.dispose();
    tokens.delete(pid);
  }

  function placeTokens() {
    const rest = layout();
    const size = TOKEN * (look.compact ? 1.24 : 1);
    activeRing.visible = false;
    for (const pid of model.order) {
      const { group } = tokens.get(pid);
      const at = fx.token[pid] ?? rest[pid];
      group.visible = Boolean(at);
      if (!at) continue;
      const s = at.s * size * (at.grow ?? 1);
      group.position.set(at.x, 0.004 + (at.y ?? 0), at.z);
      group.scale.set(s, s * (at.squash ?? 1), s);
      group.rotation.set(0, view.figures, at.tilt ?? 0, 'YXZ');
      if (pid === model.current) {
        activeRing.visible = !at.tilt;
        activeRing.position.set(at.x, 0.022, at.z);
        activeRing.scale.setScalar(s);
      }
    }
    const winner = model.winner && rest[model.winner];
    beam.visible = Boolean(winner);
    if (winner) { beam.position.set(winner.x, 3.5, winner.z); beam.scale.set(1, fx.beam, 1); }
  }

  function plateFor(pid) {
    const color = model.players[pid]?.color ?? '#777777';
    let have = plates.get(pid);
    if (have && have.color === color) return have;
    if (have) dropPlates(pid);
    const symbol = symbolIndex(color, Math.max(0, model.order.indexOf(pid)));
    const map = canvasTexture(256, 72, (g) => {
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 72);
      g.fillStyle = inkOn(color);
      for (const [x, r] of [[128, 26], [44, 14], [212, 14]]) drawPlayerSymbol(g, symbol, x, 36, r);
    });
    map.anisotropy = maxAniso;
    const body = instanced(plateGeometry, new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 }), 32);
    const top = instanced(plateFace, new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.4 }), 32, false);
    have = { body, top, frame: overlay(color, 1), color, key: '', list: [] };
    plates.set(pid, have);
    return have;
  }
  function dropPlates(pid) {
    const { body, top, frame: border } = plates.get(pid);
    for (const mesh of [body, top]) { board.remove(mesh); mesh.material.map?.dispose(); mesh.material.dispose(); mesh.dispose(); }
    board.remove(border);
    border.geometry.dispose();
    border.material.dispose();
    plates.delete(pid);
  }

  function placeProps() {
    for (const p of plates.values()) { p.body.count = 0; p.top.count = 0; p.list = []; }
    for (const mesh of [...towers, ...roofs]) mesh.count = 0;
    loans.count = 0;
    const put = (mesh, side, x, y, z, sx = 1, sy = sx, sz = sx, color = null) => {
      if (mesh.count >= mesh.instanceMatrix.count) return;
      const [wx, wz] = toWorld(side, x, z);
      M.compose(V.set(wx, y, wz), Q.setFromAxisAngle(UP, -side * QUARTER), S.set(sx, sy, sz));
      if (color) mesh.setColorAt(mesh.count, C.set(color));
      mesh.setMatrixAt(mesh.count++, M);
    };
    for (const [key, prop] of Object.entries(model.props)) {
      const i = Number(key);
      const side = sideOf(i);
      const x = localX(i);
      const plate = plateFor(prop.owner);
      const lift = fx.plate[i];
      const py = 0.026 + (lift?.y ?? 0);
      put(plate.body, side, x, py, HALF + RIM / 2 - 0.01, lift?.s ?? 1);
      put(plate.top, side, x, py + 0.0312, HALF + RIM / 2 - 0.01, lift?.s ?? 1);
      if (!lift) plate.list.push(i);
      if (prop.mortgaged) put(loans, side, x, 0.006, HALF - CORNER / 2);
      const t = fx.tower[i] ?? { level: prop.houses, k: 1 };
      if (t.level) {
        const street = SPACES[i].type === 'street';
        const s = street ? 1 : 0.62;
        const at = [side, street ? x : x - 0.24, 0.002, INNER + LOT / 2, s, Math.max(0.001, s * t.k), s];
        put(towers[t.level - 1], ...at);
        put(roofs[t.level - 1], ...at, model.players[prop.owner]?.color ?? '#ffffff');
      }
    }
    for (const p of plates.values()) {
      const list = p.list.join();
      if (list !== p.key) { p.key = list; setOutline(p.frame, p.list, 0.038, 0.012); }
      p.body.instanceMatrix.needsUpdate = true;
      p.top.instanceMatrix.needsUpdate = true;
    }
    for (const mesh of [...towers, ...roofs, loans]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
  }

  function placeDice() {
    dice.forEach((die, k) => {
      const value = model.dice?.[k];
      if (value && die.userData.value !== value) setDie(die, value, k ? -0.35 : 0.3);
      die.position.copy(diceRest[k]);
    });
  }
  function placeAll() {
    ensureTokens();
    placeTokens();
    placeProps();
    placeDice();
    touchScene();
  }
  /** Szene hat sich bewegt: Schatten neu, ein Bild anfordern. */
  function touchScene() {
    renderer.shadowMap.needsUpdate = true;
    stage.invalidate();
  }

  /* ---- Kamera ---- */
  const view = { az: 0, el: 0.95, x: 0, z: 0, dist: 30, ox: 0, oy: 0, figures: 0 };
  const free = { ...view };
  let mode = 'ganz';
  let target = null; // pid bei 'figur', Feld bei 'feld'
  let flatView = false;
  let turn = 0; // Drehung des ganzen Bretts im Bogenmaß
  let tilt = null; // selbst gewählte Neigung, null = passend zum Format
  let spin = null; // Nachlauf nach dem Loslassen: { az, el } je Sekunde
  let attract = false;
  let drift = 0;
  let insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let settled = false;
  let snap = true;
  let quarter = 0; // Leserichtung der Schrift, in Vierteldrehungen
  let dragging = false;
  const TAN = Math.tan((28 * Math.PI) / 360);

  function freeRect() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    // Mindestens ein Viertel der Fläche bleibt fürs Brett, egal was die Oberfläche meldet.
    const squeeze = (a, b, full) => { const k = Math.min(1, (full * 0.75) / Math.max(1, a + b)); return [a * k, b * k]; };
    const [left, right] = squeeze(insets.left, insets.right, w);
    const [top, bottom] = squeeze(insets.top, insets.bottom, h);
    return { w, h, fw: w - left - right, fh: h - top - bottom, ox: (left - right) / 2, oy: (top - bottom) / 2 };
  }

  /** Abstand und Blickpunkt, bei denen das ganze Brett den freien Bereich füllt. */
  function fitBoard(az, el, tx, ty) {
    let d = 30;
    let shift = 0;
    const [sa, ca, se, ce] = [Math.sin(az), Math.cos(az), Math.sin(el), Math.cos(el)];
    const e = EDGE + 0.05;
    for (let n = 0; n < 16; n += 1) {
      let [x1, y0, y1] = [0, Infinity, -Infinity];
      for (const [px, pz, py] of [[-e, -e, 0], [e, -e, 0], [-e, e, 0], [e, e, 0], [-INNER, -INNER, 0.7], [INNER, -INNER, 0.7], [-INNER, INNER, 0.7], [INNER, INNER, 0.7]]) {
        const rx = px + sa * shift;
        const rz = pz + ca * shift;
        const along = rx * sa + rz * ca; // zur Kamera hin
        const depth = d - along * ce - py * se;
        x1 = Math.max(x1, Math.abs(rx * ca - rz * sa) / (depth * tx));
        const y = (py * ce - along * se) / (depth * ty);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      shift += (((y1 + y0) / 2) * ty * d) / Math.max(0.2, se);
      d *= Math.max(x1, (y1 - y0) / 2);
    }
    return { dist: d * 1.012, x: -sa * shift, z: -ca * shift };
  }

  function goal() {
    if (mode === 'frei' && !attract) return free;
    const r = freeRect();
    const tx = (TAN * r.fw) / r.h;
    const ty = (TAN * r.fh) / r.h;
    const tall = clamp((1.35 - r.fw / r.fh) / 0.6, 0, 1); // 0 = breit, 1 = Hochformat
    const g = { az: turn, el: flatView ? FLAT : tilt ?? lerp(0.98, 1.2, tall), ox: r.ox, oy: r.oy };
    if (attract) { g.az = drift; g.el = tilt ?? lerp(0.6, 0.85, tall); }
    let spot = null;
    if (!attract && mode === 'feld') { const [x, z] = spaceCentre(target); spot = { x: x * 0.94, z: z * 0.94 }; }
    else if (!attract && mode === 'figur' && tokens.get(target)?.group.visible) {
      const at = fx.token[target] ?? tokens.get(target).group.position;
      spot = { x: at.x * 0.9, z: at.z * 0.9 };
    }
    if (!spot) return Object.assign(g, fitBoard(g.az, g.el, tx, ty));
    if (!flatView) g.el = lerp(0.88, 1, tall);
    const width = lerp(5.6, 4.2, tall);
    return Object.assign(g, spot, { dist: Math.max(width / 2 / tx, (width * 0.68) / 2 / ty) + 0.6 });
  }

  function moveCamera(dt) {
    const g = goal();
    const calm = calmQuery.matches;
    let moving = false;
    if (spin) {
      orbit(spin.az * dt, spin.el * dt);
      const fade = Math.exp(-dt * 4.5);
      spin.az *= fade;
      spin.el *= fade;
      if (Math.hypot(spin.az, spin.el) < 0.03) spin = null;
      moving = true;
      Object.assign(g, goal());
    }
    const k = snap || calm || dragging || moving ? 1 : 1 - Math.exp(-dt * 6);
    const go = (key, to, eps) => {
      const diff = to - view[key];
      if (Math.abs(diff) < eps || k === 1) view[key] = to;
      else { view[key] += diff * k; moving = true; }
    };
    const wrapped = g.az + wrap(view.az - g.az);
    quarter += Math.round((wrapped - view.az) / QUARTER);
    view.az = wrapped;
    go('az', g.az, 0.0004);
    go('el', g.el, 0.0004);
    go('x', g.x, 0.002);
    go('z', g.z, 0.002);
    go('dist', g.dist, 0.004);
    go('ox', g.ox, 0.3);
    go('oy', g.oy, 0.3);
    // Figuren und Schrift richten sich in Vierteldrehungen zur Kamera aus.
    // Erst deutlich hinter der Diagonale umschlagen, damit nichts flackert.
    if (Math.abs(view.az / QUARTER - quarter) > 0.58) quarter = Math.round(view.az / QUARTER);
    const before = view.figures;
    const facing = quarter * QUARTER;
    view.figures = facing + wrap(view.figures - facing);
    go('figures', facing, 0.002);
    if (view.figures !== before) { placeTokens(); renderer.shadowMap.needsUpdate = true; }
    const pixels = container.clientHeight / (2 * TAN * view.dist); // Bildpunkte je Feldbreite
    const compact = look.compact ? pixels < 58 : pixels < 50;
    if (!(moving && !dragging && !spin && mode !== 'frei' && !attract)) setLook(((quarter % 4) + 4) % 4, compact);
    snap = false;
    const ce = Math.cos(view.el);
    camera.up.set(-Math.sin(view.az), 0, -Math.cos(view.az)).lerp(UP, view.el > 1.5 ? 0 : 1).normalize();
    camera.position.set(view.x + Math.sin(view.az) * ce * view.dist, Math.sin(view.el) * view.dist, view.z + Math.cos(view.az) * ce * view.dist);
    camera.lookAt(view.x, 0, view.z);
    const r = freeRect();
    camera.setViewOffset(r.w, r.h, -view.ox, -view.oy, r.w, r.h);
    scene.fog.near = view.dist * 1.2;
    scene.fog.far = view.dist * 1.2 + 40;
    settled = !moving;
    return moving;
  }

  function setMode(next, to = null) {
    const changed = mode !== next;
    mode = next;
    target = to;
    stage.invalidate();
    if (changed) options.onCamera?.(mode);
  }
  /** Ab jetzt steuert die Hand: aktuelle Ansicht einfrieren. */
  function takeOver() {
    spin = null;
    if (mode === 'frei') return;
    Object.assign(free, view);
    setMode('frei');
  }
  /** Dreht und neigt um das, was gerade in der Bildmitte liegt. Im ganzen Feld bleibt alles im Bild. */
  function orbit(az, el) {
    const lean = (from) => clamp(from + el, 0.42, 1.5);
    if (attract) { drift += az; tilt = lean(tilt ?? view.el); }
    else if (mode === 'ganz') { turn += az; if (!flatView) tilt = lean(tilt ?? view.el); }
    else { free.az += az; if (!flatView) free.el = lean(free.el); }
    stage.invalidate();
  }

  /* ---- Animation ---- */
  const running = new Set();
  const calmness = () => (calmQuery.matches ? 0.3 : 1);
  /** fn(k) von 0 bis 1; k ist linear, fn formt selbst. */
  function anim(seconds, fn) {
    return new Promise((resolve) => {
      running.add({ t: 0, time: Math.max(0.01, (seconds * calmness()) / speed), fn, resolve });
      fn(0);
      stage.invalidate();
    });
  }
  const wait = (seconds) => anim(seconds, () => {});

  // Scharf im Stillstand: hat das Kit die Auflösung für flüssige Bewegung gesenkt, wird das Ruhebild voll gezeichnet.
  let restTimer = 0;
  let lowRatio = 0;
  const fullRatio = () => Math.min(window.devicePixelRatio || 1, 2);
  function setRatio(ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
  }
  stage.onFrame((dt) => {
    if (lowRatio) { setRatio(lowRatio); lowRatio = 0; }
    clearTimeout(restTimer);
    let busy = running.size > 0;
    if (busy) {
      for (const a of [...running]) {
        a.t += dt;
        const k = Math.min(1, a.t / a.time);
        a.fn(k);
        if (k === 1) { running.delete(a); a.resolve(); }
      }
      placeTokens();
      placeProps();
      renderer.shadowMap.needsUpdate = true;
    }
    if (rolling) { busy = true; renderer.shadowMap.needsUpdate = true; }
    if (attract && !dragging && !spin && !calmQuery.matches) { drift += dt * 0.05; busy = true; }
    const moving = moveCamera(dt);
    if (repaints.length) { repaints.shift().repaint(); if (!repaints.length) placeTokens(); busy = true; }
    if (!busy && !moving) {
      restTimer = setTimeout(() => {
        if (destroyed || paused || renderer.getPixelRatio() >= fullRatio()) return;
        lowRatio = renderer.getPixelRatio();
        setRatio(fullRatio());
        renderer.render(scene, camera);
      }, 220);
    }
    return busy || moving;
  });
  stage.onResize(() => { snap = snap || settled; });

  /* ---- Ereignisse abspielen ---- */
  let rolling = null;
  let epoch = 0;
  const fxCall = (name) => options.onFx?.(name);

  const PLAY = {
    async dice(ev, alive) {
      const dir = new THREE.Vector3(Math.sin(view.figures), 0, Math.cos(view.figures));
      const right = new THREE.Vector3(dir.z, 0, -dir.x);
      rolling = rollDice(stage, dice.map((die, k) => ({
        die,
        value: ev.dice[k],
        to: diceRest[k].clone(),
        from: diceRest[k].clone().addScaledVector(dir, 3 + k * 0.5).addScaledVector(right, 2 - k * 1.1).setY(2.4 + k * 0.5),
      })), { duration: (0.85 * calmness()) / speed, onBounce: (s) => { if (alive()) options.onBounce?.(s); } });
      await rolling;
      rolling = null;
    },

    async move(ev, alive) {
      const path = ev.path?.length ? ev.path : [ev.to];
      const start = layout();
      const thin = layout(ev.pid);
      const from = start[ev.pid] ?? standing(ev.from ?? 0, 1, false)[0];
      const saved = { ...model.players[ev.pid] };
      Object.assign(model.players[ev.pid], { pos: ev.to, jail: false });
      const end = layout();
      Object.assign(model.players[ev.pid], saved);
      const taken = new Set(model.order.filter((q) => q !== ev.pid && !model.players[q].out).map((q) => model.players[q].pos));
      const stops = path.map((i, n) => {
        if (n === path.length - 1) return end[ev.pid];
        if (!taken.has(i) || i === JAIL) return standing(i, 1, false)[0];
        const [x, z] = toWorld(sideOf(i), localX(i), HALF + 0.02); // an anderen Figuren außen vorbei
        return { x, z, s: 0.9 };
      });
      const step = path.length > 14 ? 0.08 : path.length > 7 ? 0.12 : 0.15;
      const mixSpot = (a, b, e) => ({ x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), s: lerp(a.s, b.s, e) });
      let at = from;
      for (let n = 0; n < stops.length; n += 1) {
        const to = stops[n];
        const a = at;
        await anim(step, (k) => {
          const e = k * k * (3 - 2 * k);
          fx.token[ev.pid] = { ...mixSpot(a, to, e), y: calmQuery.matches ? 0 : Math.sin(k * Math.PI) * 0.26 };
          for (const q of Object.keys(thin)) {
            const first = n === 0 && start[q];
            const last = n === stops.length - 1;
            fx.token[q] = first ? mixSpot(start[q], last ? end[q] : thin[q], e) : last ? mixSpot(thin[q], end[q], e) : thin[q];
          }
        });
        if (!alive()) return;
        options.onStep?.(path[n], ev.pid, n === stops.length - 1);
        at = to;
      }
    },

    async jump(ev, alive) {
      const a = layout()[ev.pid];
      const saved = { ...model.players[ev.pid] };
      Object.assign(model.players[ev.pid], { pos: ev.to, jail: ev.to === JAIL });
      const b = layout()[ev.pid];
      Object.assign(model.players[ev.pid], saved);
      if (!a || !b) return;
      fxCall('gefaengnis');
      await anim(0.75, (k) => {
        const e = easeInOut(k);
        fx.token[ev.pid] = { x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), s: lerp(a.s, b.s, e), y: Math.sin(e * Math.PI) * 2.2 };
      });
      if (alive()) options.onStep?.(ev.to, ev.pid, true);
    },

    async jail(ev) {
      const p = model.players[ev.pid];
      if (Boolean(ev.in) === p.jail) return;
      const a = layout()[ev.pid];
      p.jail = Boolean(ev.in);
      const b = layout()[ev.pid];
      p.jail = !ev.in;
      await anim(0.28, (k) => { const e = easeInOut(k); fx.token[ev.pid] = { x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), s: lerp(a.s, b.s, e), y: Math.sin(k * Math.PI) * 0.4 }; });
    },

    async owner(ev, alive) {
      const old = model.props[ev.space];
      if ((old?.owner ?? null) === (ev.to ?? null)) return;
      if (old) await anim(0.16, (k) => { fx.plate[ev.space] = { y: easeOut(k) * 0.9, s: 1 - k * 0.98 }; });
      if (!alive()) return;
      commit(ev);
      if (!model.props[ev.space]) return;
      let hit = false;
      await anim(0.34, (k) => {
        fx.plate[ev.space] = { y: drop(k) * 1.8, s: Math.min(1, 0.4 + k * 2) };
        if (k > 0.62 && !hit) { hit = true; fxCall('marke'); }
      });
    },

    // Das neue Gebäude wächst aus der Höhe des alten heraus.
    async build(ev) {
      const before = HEIGHTS[model.props[ev.space]?.houses ?? 0];
      const from = before / HEIGHTS[ev.houses];
      fxCall('haus');
      await anim(ev.houses === 5 ? 0.9 : 0.45, (k) => { fx.tower[ev.space] = { level: ev.houses, k: lerp(from, 1, easeOut(k)) }; });
    },

    async sell(ev) {
      const level = model.props[ev.space]?.houses ?? 0;
      if (!level) return;
      const to = HEIGHTS[ev.houses] / HEIGHTS[level];
      fxCall('abriss');
      await anim(0.3, (k) => { fx.tower[ev.space] = { level, k: lerp(1, to, easeInOut(k)) }; });
    },

    async mortgage() { await wait(0.12); },

    async bankrupt(ev) {
      const at = layout()[ev.pid];
      if (!at) return;
      await anim(0.65, (k) => { fx.token[ev.pid] = { ...at, tilt: -easeInOut(Math.min(1, k * 1.6)) * 1.45, y: 0.1, grow: k > 0.65 ? Math.max(0.01, 1 - (k - 0.65) / 0.35) : 1 }; });
    },

    async over(ev) {
      if (!ev.winner || !model.players[ev.winner]) return;
      model.winner = ev.winner;
      model.current = null;
      fxCall('krone');
      await anim(1.1, (k) => { fx.beam = easeOut(k); });
    },
  };

  const queue = [];
  let active = null;

  /** Bricht die laufende Animation ab, ohne etwas ins Modell zu schreiben. */
  function abort() {
    epoch += 1;
    const list = [...running];
    running.clear();
    for (const a of list) a.resolve();
    if (rolling) { const r = rolling; rolling = null; r.cancel(); }
    clearFx();
  }
  /** Alles Ausstehende sofort: eintragen (skip) oder verwerfen (sync). */
  function flush(apply) {
    const items = active ? [active, ...queue] : [...queue];
    queue.length = 0;
    active = null;
    abort();
    if (apply) for (const item of items) commit(item.ev);
    for (const item of items) { clearTimeout(item.guard); item.resolve(); }
    return items.length;
  }
  const instant = () => destroyed || paused || document.hidden;

  function pump() {
    while (!active && queue.length) {
      const item = queue.shift();
      const handler = PLAY[item.ev.t];
      const p = model.players[item.ev.pid];
      const known = !['move', 'jump', 'jail', 'bankrupt'].includes(item.ev.t) || (p && !p.out);
      if (instant() || !handler || !known) {
        commit(item.ev);
        if (instant() || item.ev.t === 'turn') { clearFx(); placeAll(); }
        item.resolve();
        continue;
      }
      active = item;
      const mine = epoch;
      const alive = () => mine === epoch && !destroyed;
      const done = () => {
        if (!alive()) return;
        clearTimeout(item.guard);
        commit(item.ev);
        clearFx();
        placeAll();
        active = null;
        item.resolve();
        pump();
      };
      // Steht die Bildschleife (verlorener Kontext, gedrosselter Tab), löst die Uhr das Ereignis auf.
      item.guard = setTimeout(() => { if (active === item) skip(); }, 9000 / Math.min(1, speed));
      handler(item.ev, alive).then(done, (error) => { console.error(error); done(); });
      return;
    }
  }

  function play(ev, state) {
    if (destroyed || !ev?.t) return Promise.resolve();
    if (!model.order.length && state) { model = fromState(state); placeAll(); }
    return new Promise((resolve) => {
      queue.push({ ev, resolve, guard: 0 });
      pump();
    });
  }
  function skip() {
    if (destroyed) return;
    if (flush(true)) placeAll();
    stage.invalidate();
  }
  function sync(state) {
    if (destroyed) return;
    const first = !model.order.length;
    if (active || queue.length) flush(false);
    clearFx();
    const next = fromState(state);
    next.dice ??= model.dice;
    model = next;
    for (const pid of [...plates.keys()]) if (!model.players[pid]) dropPlates(pid);
    if (first) snap = true;
    placeAll();
  }

  /* ---- Bedienung: ziehen dreht und neigt, rechte Taste oder Umschalt verschiebt, Rad und zwei Finger zoomen ---- */
  const pointers = new Map();
  let gesture = null;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function castAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray;
  }
  /** 'dice', Feldnummer oder null unter dem Zeiger. */
  function hit(cx, cy) {
    const r = castAt(cx, cy);
    if (dice.some((d) => r.distanceToPoint(d.position) < DIE * (touch ? 1.3 : 0.8))) return 'dice';
    const p = r.intersectPlane(plane, new THREE.Vector3());
    return p ? spaceAt(p.x, p.z) : null;
  }
  function keepNear() {
    free.x = clamp(free.x, -EDGE, EDGE);
    free.z = clamp(free.z, -EDGE, EDGE);
    stage.invalidate();
  }
  function zoomAt(factor, cx, cy) {
    const p = castAt(cx, cy).intersectPlane(plane, new THREE.Vector3());
    const before = free.dist;
    free.dist = clamp(free.dist / factor, 8, 60);
    if (p) {
      const k = 1 - free.dist / before;
      free.x += (p.x - free.x) * k;
      free.z += (p.z - free.z) * k;
    }
    keepNear();
  }
  function pan(dx, dy) {
    const k = (2 * TAN * free.dist) / Math.max(1, container.clientHeight);
    const [s, c] = [Math.sin(free.az), Math.cos(free.az)];
    const up = (dy * k) / Math.max(0.4, Math.sin(free.el));
    free.x += -dx * k * c - up * s;
    free.z += dx * k * s - up * c;
    keepNear();
  }
  const pair = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  on(canvas, 'pointerdown', (e) => {
    if (e.button > 2) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    spin = null;
    if (pointers.size === 1) gesture = { x: e.clientX, y: e.clientY, far: false, shift: e.button !== 0 || e.shiftKey, limit: e.pointerType === 'mouse' ? 6 : 9, az: 0, el: 0, time: performance.now() };
    else if (gesture) { gesture.far = true; gesture.pair = pair(); if (!attract) { takeOver(); dragging = true; } }
    setHover(null);
  });
  on(canvas, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse' && !attract) setHover(hit(e.clientX, e.clientY));
      return;
    }
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    if (!gesture) return;
    if (pointers.size >= 2) {
      if (attract) return;
      const now = pair();
      const old = gesture.pair?.d ? gesture.pair : now;
      gesture.pair = now;
      if (old.d > 10 && now.d > 10) zoomAt(now.d / old.d, now.x, now.y);
      pan(now.x - old.x, now.y - old.y);
      return;
    }
    if (!gesture.far && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) < gesture.limit) return;
    const pans = gesture.shift && !attract;
    if (!gesture.far || !dragging) {
      gesture.far = true;
      if (pans || (mode !== 'ganz' && !attract)) takeOver();
      dragging = true;
      canvas.style.cursor = 'grabbing';
      options.onDrag?.();
    }
    if (pans) { pan(dx, dy); return; }
    const [az, el] = [-dx * 0.0062, dy * 0.0046];
    orbit(az, el);
    // Geschwindigkeit fürs Nachlaufen, geglättet über die letzten Bewegungen
    const now = performance.now();
    const dt = Math.max(0.004, (now - gesture.time) / 1000);
    const mix = Math.min(1, dt * 22);
    gesture.az = lerp(gesture.az, az / dt, mix);
    gesture.el = lerp(gesture.el, el / dt, mix);
    gesture.time = now;
  });
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) { if (gesture) { gesture.pair = pointers.size > 1 ? null : 'war'; gesture.az = 0; gesture.el = 0; } return; }
    const g = gesture;
    gesture = null;
    dragging = false;
    canvas.style.cursor = 'grab';
    if (g?.far && !g.shift && !g.pair && !calmQuery.matches && performance.now() - g.time < 70) {
      spin = { az: clamp(g.az, -4, 4) * 0.8, el: clamp(g.el, -2, 2) * 0.6 };
      stage.invalidate();
    }
    if (!g || g.far || e.type !== 'pointerup' || g.shift || attract) return;
    const what = hit(e.clientX, e.clientY);
    if (what === 'dice') options.onDiceClick?.();
    else if (what !== null) options.onSpace?.(what);
  };
  on(canvas, 'pointerup', release);
  on(canvas, 'pointercancel', release);
  on(canvas, 'lostpointercapture', release);
  on(canvas, 'pointerleave', () => setHover(null));
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(canvas, 'wheel', (e) => {
    e.preventDefault();
    if (attract) return;
    options.onDrag?.();
    takeOver();
    zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? 0.008 : 0.0022)), e.clientX, e.clientY);
    Object.assign(view, free);
  }, { passive: false });

  let hovered = null;
  function setHover(what) {
    if (what === hovered) return;
    hovered = what;
    canvas.style.cursor = what === null ? 'grab' : 'pointer';
    setOutline(hover, typeof what === 'number' ? [what] : [], 0.03, 0.024);
    stage.invalidate();
  }

  on(document, 'visibilitychange', () => { if (document.hidden) { if (flush(true)) placeAll(); } else touchScene(); });
  on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); if (!destroyed && flush(true)) placeAll(); });
  on(canvas, 'webglcontextrestored', () => {
    if (destroyed) return;
    environment = createRoomEnvironment(renderer);
    scene.environment = environment.texture;
    metal.envMap = environment.texture;
    touchScene();
  });

  // Schriften kommen evtl. erst nach dem ersten Druck an.
  const FONTS = ['700 20px "Bricolage Grotesque"', '800 20px "Bricolage Grotesque"'];
  if (!FONTS.every((f) => document.fonts.check(f))) {
    Promise.all(FONTS.map((f) => document.fonts.load(f, 'SkylineÄß'))).then(() => {
      if (destroyed) return;
      repaints = [...prints];
      stage.invalidate();
    }, () => {});
  }

  placeAll();

  return {
    sync,
    play,
    skip,
    /** 'ganz' | 'figur' (mit pid) | 'feld' (mit Feldnummer) */
    setCamera(name, to = null) {
      spin = null;
      if (name === 'ganz') { turn = Math.round((mode === 'frei' ? free.az : turn) / QUARTER) * QUARTER; tilt = null; }
      else if (mode === 'ganz') turn = Math.round(turn / QUARTER) * QUARTER;
      setMode(name, to);
    },
    getCamera: () => mode,
    /** Draufsicht an/aus. Der gewählte Ausschnitt bleibt. */
    setFlat(value) {
      flatView = Boolean(value);
      if (mode === 'frei') free.el = flatView ? FLAT : 0.98;
      stage.invalidate();
    },
    /** Vierteldrehung, auch in der freien Ansicht. */
    rotate(step = 1) {
      spin = null;
      if (mode === 'frei') free.az = (Math.round(free.az / QUARTER) + step) * QUARTER;
      else { turn = (Math.round(turn / QUARTER) + step) * QUARTER; if (mode !== 'ganz') setMode('ganz'); }
      stage.invalidate();
    },
    highlight(indices = []) {
      const list = [...new Set(indices ?? [])].filter((i) => i >= 0 && i < SIZE);
      setOutline(marks, list, 0.06, 0.02);
      setOutline(tint, list, 0, 0.018);
      stage.invalidate();
    },
    setInsets(next = {}) {
      insets = { top: next.top || 0, right: next.right || 0, bottom: next.bottom || 0, left: next.left || 0 };
      stage.invalidate();
    },
    /** Lichtring um den Würfelplatz: „jetzt würfeln“. */
    setDiceReady(value) {
      if (diceRing.visible === Boolean(value)) return;
      diceRing.visible = Boolean(value);
      stage.invalidate();
    },
    /** Startbildschirm: Kamera zieht langsam um das Brett. */
    setAttract(value) {
      if (attract === Boolean(value)) return;
      attract = Boolean(value);
      drift = view.az;
      tilt = null;
      spin = null;
      if (!attract) { mode = 'ganz'; turn = 0; }
      stage.invalidate();
    },
    setSpeed(factor) { speed = clamp(Number(factor) || 1, 0.25, 12); },
    setPaused(value) {
      if (destroyed || paused === Boolean(value)) return;
      if (value) skip();
      paused = Boolean(value);
      stage.setPaused(paused);
      if (!paused) touchScene();
    },
    destroy() {
      if (destroyed) return;
      flush(false);
      destroyed = true;
      clearTimeout(restTimer);
      listeners.abort();
      environment.dispose();
      disposeTree(scene);
      stage.destroy();
    },
    /** Nur für Tests: gezeigter Stand, Kamera und Renderzahlen. */
    inspect: () => ({
      model: JSON.parse(JSON.stringify(model)), view: { ...view }, mode, look: { ...look }, settled, dice: dice.map((d) => d.userData.value),
      info: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, frame: renderer.info.render.frame, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures },
    }),
    /** Bildschirmpunkt eines Feldes (CSS-Pixel im Container). */
    screenPoint(index) {
      const [x, z] = spaceCentre(index);
      V.set(x, 0, z).project(camera);
      return { x: ((V.x + 1) / 2) * container.clientWidth, y: ((1 - V.y) / 2) * container.clientHeight };
    },
  };
}
