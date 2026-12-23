// Mietkönig: das Spielbrett in 3D. Schnittstelle in docs/mietkoenig.md.
//
// Aufbau: `model` ist der gezeigte Spielstand (Figuren, Besitz, Häuser, Würfel, Sieger). place() stellt die ganze
// Szene ausschließlich aus `model` und den flüchtigen Animationswerten `fx` auf. Ein Ereignis animiert über `fx`,
// danach trägt commit() es ins Modell ein. Deshalb entspricht das Bild nach play() immer dem von sync().
import { THREE, createStage, canvasTexture, createDie, setDie, rollDice, disposeTree } from '../three-kit.js';
import { SPACES } from './data.js';
import {
  createToken, metalMaterial, houseGeometry, hotelGeometry, buildingMaterial, crownGeometry, tablewareGeometry,
  createEveningEnvironment, drawPlayerSymbol, symbolIndex, inkOn,
} from './pieces.js';
import {
  paintStrip, paintCorner, paintCentre, paintMortgage, paintCardBack, paintCardFace, paintWood, paintLinen, FIR_DARK, PAPER,
} from './boardart.js';

const CORNER = 1.6;
const HALF = 4.5 + CORNER; // Außenkante der Felder
const RIM = 0.46; // Rand für die Besitzmarken
const EDGE = HALF + RIM;
const BAR = 0.34;
const TOKEN = 0.52;
const DIE = 0.74;
const TRAY = new THREE.Vector3(0, 0, 2.55);
const DECK = { chance: new THREE.Vector3(-2.95, 0, 2.55), chest: new THREE.Vector3(2.95, 0, 2.55) };
const DECK_H = 0.24;
const JAIL = 10;
const SLOTS = [-0.345, -0.115, 0.115, 0.345];
const GOLD = '#e3b04b';
const GOLD_FLAT = '#ffd977';
const MODES = ['uebersicht', 'folgen', 'oben'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
/** Fällt mit kleinem Nachfedern auf 0. */
const drop = (k) => (k < 0.62 ? 1 - (k / 0.62) ** 2 : 0.09 * Math.sin(((k - 0.62) / 0.38) * Math.PI) * (1 - k) * 2.6);

const sideOf = (i) => Math.floor(i / 10) % 4;
const isCorner = (i) => i % 10 === 0;
/** Drehung der Seite (Leserichtung von außen); Ecken stehen wie die untere bzw. obere Kante. */
const yawOf = (i) => (isCorner(i) ? (i >= 20 ? -Math.PI : 0) : (-sideOf(i) * Math.PI) / 2);
/** Punkt im Seitensystem (x nach rechts, z nach außen) in Weltkoordinaten. */
function toWorld(side, x, z) {
  const a = (-side * Math.PI) / 2;
  return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
}
const localX = (i) => (isCorner(i) ? HALF - CORNER / 2 : 5 - (i % 10));
function spaceCentre(i) {
  return toWorld(sideOf(i), localX(i), HALF - CORNER / 2);
}
/** Feldnummer zu einem Punkt auf dem Brett oder null. */
function spaceAt(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z));
  if (m > EDGE || m < HALF - CORNER) return null;
  const cx = Math.abs(x) > 4.5;
  const cz = Math.abs(z) > 4.5;
  if (cx && cz) return x > 0 ? (z > 0 ? 0 : 30) : (z > 0 ? 10 : 20);
  const along = (v) => clamp(Math.floor(v + 4.5), 0, 8);
  if (cz) return z > 0 ? 9 - along(x) : 21 + along(x);
  return x < 0 ? 19 - along(z) : 31 + along(z);
}

/** Standplätze für n Figuren auf Feld i: [{x, z, s}] in Weltkoordinaten. */
function standing(i, n, jailed) {
  if (n < 1) return [];
  if (i === JAIL && !jailed) {
    // Besucherweg: unten entlang, dann links hoch
    const run = 1.08;
    const gap = Math.min(0.54, (2 * run) / Math.max(1, n - 1));
    const s = n > 5 ? 0.74 : 0.9;
    const start = n === 1 ? 0.54 : n < 4 ? 0.27 : 0;
    return Array.from({ length: n }, (_, k) => {
      const t = start + gap * k;
      return t <= run ? { x: -HALF + 0.26 + run - t, z: HALF - 0.26, s } : { x: -HALF + 0.26, z: HALF - 0.26 - (t - run), s };
    });
  }
  const grid = (list, s) => list.map(([x, z]) => ({ x, z, s }));
  if (i === JAIL) {
    const at = { x: -HALF + 1.06, z: HALF - 1.06 };
    const list = n === 1 ? grid([[0, 0]], 0.95) : n === 2 ? grid([[-0.26, 0], [0.26, 0]], 0.9)
      : n <= 4 ? grid([[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]], 0.84)
        : grid([[-0.35, -0.22], [0, -0.22], [0.35, -0.22], [-0.35, 0.22], [0, 0.22], [0.35, 0.22]], 0.58);
    return list.slice(0, n).map((p) => ({ x: at.x + p.x, z: at.z + p.z, s: p.s }));
  }
  if (isCorner(i)) {
    const [cx, cz] = spaceCentre(i);
    const list = n === 1 ? grid([[0, 0]], 1.08) : n === 2 ? grid([[-0.36, 0], [0.36, 0]], 1.05)
      : n <= 4 ? grid([[-0.36, -0.34], [0.36, -0.34], [-0.36, 0.34], [0.36, 0.34]], 1)
        : grid([[-0.5, -0.32], [0, -0.32], [0.5, -0.32], [-0.5, 0.32], [0, 0.32], [0.5, 0.32]], 0.92);
    return list.slice(0, n).map((p) => ({ x: cx + p.x, z: cz + p.z, s: p.s }));
  }
  const list = n === 1 ? grid([[0, 0]], 1) : n === 2 ? grid([[-0.2, -0.28], [0.2, 0.28]], 0.96)
    : n === 3 ? grid([[-0.21, -0.32], [0.22, 0], [-0.21, 0.32]], 0.88)
      : n === 4 ? grid([[-0.24, -0.27], [0.24, -0.27], [-0.24, 0.27], [0.24, 0.27]], 0.82)
        : grid([[-0.24, -0.41], [0.24, -0.41], [-0.24, 0], [0.24, 0], [-0.24, 0.41], [0.24, 0.41]], 0.69);
  return list.slice(0, n).map((p) => {
    const [x, z] = toWorld(sideOf(i), localX(i) + p.x, HALF - (CORNER - BAR) / 2 + p.z);
    return { x, z, s: p.s };
  });
}

const PASSING = new Set(['money', 'rent', 'tax', 'bid', 'pass', 'trade', 'auctionStart', 'auctionEnd', 'buy', 'jail', 'turn']);

/**
 * options: onSpace(index), onDiceClick(), onStep(index, pid, last), onBounce(strength 0..1),
 *          onFx(name) mit name 'haus' | 'abriss' | 'marke' | 'karte' | 'umdrehen' | 'gefaengnis' | 'krone'
 */
export function createBoard(container, options = {}) {
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const small = touch && Math.min(window.screen.width, window.screen.height) < 700;
  const stage = createStage(container, { background: '#5b3519', fov: 30, environment: 0, maxDpr: 2 });
  const { scene, camera, renderer, canvas } = stage;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.autoUpdate = false;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Spielbrett Mietkönig');
  canvas.style.cursor = 'grab';
  scene.fog = new THREE.Fog('#5b3519', 34, 78);

  let destroyed = false;
  let paused = false;
  let speed = 1;
  const listeners = new AbortController();
  const on = (target, type, fn, extra = {}) => target.addEventListener(type, fn, { signal: listeners.signal, ...extra });

  /* ---- Licht ---- */
  let environment = createEveningEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.5;
  const lamp = new THREE.SpotLight('#ffeed6', 860, 0, 0.62, 1, 2);
  lamp.position.set(-5.2, 17, 5.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 32;
  lamp.shadow.radius = 4;
  lamp.shadow.bias = -0.0005;
  lamp.shadow.normalBias = 0.02;
  scene.add(lamp, lamp.target);

  /* ---- Gedruckte Texturen ---- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const unit = Math.min(small ? 300 : 440, Math.floor(renderer.capabilities.maxTextureSize / 9)); // Pixel je Feldbreite
  const prints = [];
  /** Textur w × h Zeicheneinheiten (100 = Feldbreite) mit k Pixeln je Einheit; repaint() nach Schrift- oder Kontextwechsel. */
  function print(w, h, k, draw) {
    const paint = (g) => {
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, w, h);
      draw(g);
    };
    const texture = canvasTexture(Math.round(w * k), Math.round(h * k), paint);
    texture.anisotropy = maxAniso;
    prints.push({ texture, repaint: () => { paint(texture.image.getContext('2d')); texture.needsUpdate = true; } });
    return texture;
  }
  const linen = canvasTexture(128, 128, paintLinen);
  linen.colorSpace = THREE.NoColorSpace;
  linen.wrapS = THREE.RepeatWrapping;
  linen.wrapT = THREE.RepeatWrapping;
  linen.anisotropy = maxAniso;
  const linenFor = (w, h) => {
    const t = linen.clone();
    t.repeat.set(w * 3.2, h * 3.2);
    return t;
  };
  const paper = (map, w, h, extra = {}) => new THREE.MeshStandardMaterial({
    map, roughness: 0.78, metalness: 0, normalMap: linenFor(w, h), normalScale: new THREE.Vector2(0.22, 0.22), ...extra,
  });

  function flat(w, h) {
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateX(-Math.PI / 2);
    return g;
  }
  const board = new THREE.Group();
  scene.add(board);

  // Tisch
  const wood = canvasTexture(1024, 1024, paintWood);
  wood.wrapS = THREE.RepeatWrapping;
  wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(11, 11);
  wood.anisotropy = maxAniso;
  const table = new THREE.Mesh(flat(130, 130), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62, color: '#d8d3d0' }));
  table.position.y = -0.3;
  table.receiveShadow = true;
  scene.add(table);

  // Teetasse und Kekse neben dem Brett
  const tableware = new THREE.Mesh(tablewareGeometry(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }));
  tableware.position.y = -0.3;
  tableware.castShadow = true;
  tableware.receiveShadow = true;
  scene.add(tableware);

  // Karton mit Rand
  const slab = new THREE.Mesh(
    new THREE.RoundedBoxGeometry(EDGE * 2, 0.29, EDGE * 2, 3, 0.05),
    new THREE.MeshStandardMaterial({ color: FIR_DARK, roughness: 0.7, normalMap: linenFor(EDGE * 2, EDGE * 2), normalScale: new THREE.Vector2(0.3, 0.3) }),
  );
  slab.position.y = -0.153;
  slab.castShadow = true;
  slab.receiveShadow = true;
  board.add(slab);

  // Felder: vier Seitenstreifen, ein Eckenblatt, die Mitte
  const stripMaterials = [];
  for (let s = 0; s < 4; s += 1) {
    const material = paper(print(900, 160, unit / 100, (g) => paintStrip(g, s)), 9, CORNER);
    stripMaterials.push(material);
    const mesh = new THREE.Mesh(flat(9, CORNER), material);
    const [x, z] = toWorld(s, 0, HALF - CORNER / 2);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = (-s * Math.PI) / 2;
    mesh.receiveShadow = true;
    board.add(mesh);
  }
  const cornerMaterial = paper(print(320, 320, Math.min(unit, 400) / 100, (g) => {
    [0, 10, 20, 30].forEach((i, k) => {
      g.save();
      g.translate((k % 2) * 160, Math.floor(k / 2) * 160);
      paintCorner(g, i);
      g.restore();
    });
  }), CORNER * 2, CORNER * 2);
  [0, 10, 20, 30].forEach((i, k) => {
    const g = flat(CORNER, CORNER);
    const uv = g.attributes.uv;
    for (let n = 0; n < uv.count; n += 1) uv.setXY(n, (uv.getX(n) + (k % 2)) / 2, (uv.getY(n) + 1 - Math.floor(k / 2)) / 2);
    const mesh = new THREE.Mesh(g, cornerMaterial);
    const [x, z] = spaceCentre(i);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yawOf(i);
    mesh.receiveShadow = true;
    board.add(mesh);
  });
  const centreSize = small ? 1536 : 2048;
  const centre = new THREE.Mesh(flat(9, 9), paper(print(900, 900, centreSize / 900, paintCentre), 9, 9));
  centre.receiveShadow = true;
  board.add(centre);

  // Goldleisten um Felder und Mitte
  const foil = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3 });
  const frame = (half, w) => {
    const s = new THREE.Shape([[-half - w, -half - w], [half + w, -half - w], [half + w, half + w], [-half - w, half + w]].map((p) => new THREE.Vector2(...p)));
    s.holes.push(new THREE.Path([[-half, -half], [-half, half], [half, half], [half, -half]].map((p) => new THREE.Vector2(...p))));
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), foil);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    return mesh;
  };
  board.add(frame(HALF, 0.035), frame(4.485, 0.03));

  /* ---- Kartenstapel ---- */
  const cards = {};
  const edge = new THREE.MeshStandardMaterial({ color: '#e9dfc6', roughness: 0.85 });
  const cardGeometry = new THREE.BoxGeometry(1.76, 0.016, 1.16);
  for (const deck of ['chance', 'chest']) {
    const back = new THREE.MeshStandardMaterial({ map: print(176, 116, 3, (g) => paintCardBack(g, deck)), roughness: 0.6 });
    const pile = new THREE.Mesh(new THREE.BoxGeometry(1.76, DECK_H, 1.16), [edge, edge, back, edge, edge, edge]);
    pile.position.copy(DECK[deck]).setY(DECK_H / 2 + 0.002);
    pile.rotation.y = deck === 'chance' ? 0.045 : -0.035;
    pile.castShadow = true;
    pile.receiveShadow = true;
    const face = new THREE.MeshBasicMaterial({ map: null, color: PAPER, fog: false });
    const card = new THREE.Mesh(cardGeometry, [edge, edge, back, face, edge, edge]);
    card.castShadow = true;
    card.visible = false;
    board.add(pile, card);
    cards[deck] = { pile, card, face };
  }

  /* ---- Würfel ---- */
  const dice = [0, 1].map((k) => {
    const die = createDie({ size: DIE, color: '#fbf4e2', pip: '#8a1f30' });
    setDie(die, k ? 5 : 3, k ? -0.35 : 0.3);
    die.position.copy(TRAY).add(new THREE.Vector3(k ? 0.52 : -0.52, DIE / 2 + 0.002, k ? 0.2 : -0.16));
    for (const m of die.material) m.map.anisotropy = maxAniso;
    board.add(die);
    return die;
  });
  const diceRest = dice.map((d) => d.position.clone());
  const diceRing = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.42, 64), new THREE.MeshBasicMaterial({ color: GOLD_FLAT, transparent: true, opacity: 0.95, depthWrite: false }));
  diceRing.rotation.x = -Math.PI / 2;
  diceRing.position.copy(TRAY).setY(0.006);
  diceRing.visible = false;
  board.add(diceRing);

  /* ---- Häuser, Marken, Hypotheken, Rahmen ---- */
  const buildings = buildingMaterial();
  const instanced = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    board.add(mesh);
    return mesh;
  };
  const houses = instanced(houseGeometry(), buildings, 128);
  const hotels = instanced(hotelGeometry(), buildings, 40);
  const plateGeometry = new THREE.RoundedBoxGeometry(0.84, 0.07, 0.34, 2, 0.03);
  const plateFace = flat(0.8, 0.3);
  const plates = new Map(); // pid -> { body, top, color, symbol }
  const tiles = new Map(); // Feld -> { group } Hypothek-Rückseite
  let mortgageMaterial = null;
  const BUYABLE = SPACES.filter((s) => s.price).map((s) => s.i);
  const tileGeometry = (index, columns, rows, column, row) => {
    const g = flat(1, CORNER);
    const uv = g.attributes.uv;
    for (let n = 0; n < uv.count; n += 1) uv.setXY(n, (uv.getX(n) + column) / columns, (uv.getY(n) + rows - 1 - row) / rows);
    return g;
  };
  const outlineMaterial = new THREE.MeshBasicMaterial({ color: GOLD_FLAT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const tintMaterial = new THREE.MeshBasicMaterial({ color: GOLD_FLAT, transparent: true, opacity: 0.24, depthWrite: false });
  const marks = new THREE.Mesh(new THREE.BufferGeometry(), outlineMaterial);
  const tint = new THREE.Mesh(new THREE.BufferGeometry(), tintMaterial);
  const hover = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.9, depthWrite: false }));
  for (const m of [marks, tint, hover]) { m.frustumCulled = false; m.visible = false; board.add(m); }

  /** Rahmen (w > 0) oder Flächen (w = 0) um Felder. */
  function outline(indices, w, y) {
    const pos = [];
    const quad = (i, x0, z0, x1, z1) => {
      const c = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => toWorld(sideOf(i), x, z));
      for (const k of [0, 1, 2, 0, 2, 3]) pos.push(c[k][0], y, c[k][1]);
    };
    for (const i of indices) {
      const half = isCorner(i) ? CORNER / 2 : 0.5;
      const [x0, x1, z0, z1] = [localX(i) - half, localX(i) + half, HALF - CORNER, HALF];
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

  /* ---- Figuren ---- */
  const metal = metalMaterial();
  const tokens = new Map(); // pid -> { group, id, color }
  const activeRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 48), new THREE.MeshBasicMaterial({ color: GOLD_FLAT, transparent: true, opacity: 0.95, depthWrite: false }));
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.visible = false;
  board.add(activeRing);
  let crown = null;
  let confetti = null;

  /* ---- Modell ---- */
  let model = { order: [], players: {}, props: {}, dice: null, current: null, winner: null };
  let fx = {};
  const clearFx = () => { fx = { token: {}, plate: {}, house: {}, tile: {}, card: null, crown: 0 }; };
  clearFx();

  function fromState(state) {
    const players = {};
    const order = (state?.order ?? Object.keys(state?.players ?? {})).filter((pid) => state.players?.[pid]);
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
      if (ev.to == null || ev.to === 'bank') delete model.props[ev.space];
      else model.props[ev.space] = { owner: ev.to, houses: prop?.houses ?? 0, mortgaged: prop?.mortgaged ?? false };
    } else if ((ev.t === 'build' || ev.t === 'sell') && (prop || ev.pid)) {
      model.props[ev.space] = { owner: prop?.owner ?? ev.pid, houses: ev.houses, mortgaged: false };
    } else if (ev.t === 'mortgage' && (prop || ev.pid)) {
      model.props[ev.space] = { owner: prop?.owner ?? ev.pid, houses: prop?.houses ?? 0, mortgaged: Boolean(ev.on) };
    } else if (ev.t === 'bankrupt' && p) p.out = true;
    else if (ev.t === 'turn') model.current = ev.pid;
    else if (ev.t === 'over') { model.winner = ev.winner; model.current = null; }
  }

  /* ---- Szene aus Modell und fx ---- */
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const S = new THREE.Vector3();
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
      if (have && have.id === p.token) {
        have.group.userData.ring.material.color.set(p.color);
        have.color = p.color;
        continue;
      }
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
    activeRing.visible = false;
    for (const pid of model.order) {
      const { group } = tokens.get(pid);
      const at = fx.token[pid] ?? rest[pid];
      group.visible = Boolean(at);
      if (!at) continue;
      const s = at.s * TOKEN * (at.grow ?? 1);
      group.position.set(at.x, 0.003 + (at.y ?? 0), at.z);
      group.scale.set(s, s * (at.squash ?? 1), s);
      group.rotation.set(0, view.figures, at.tilt ?? 0, 'YXZ');
      if (pid === model.current) {
        activeRing.visible = !at.tilt;
        activeRing.position.set(at.x, 0.022, at.z);
        activeRing.scale.setScalar(s * (1 + (at.y ?? 0) * 0.35));
      }
    }
    // Krone
    const winner = model.winner && rest[model.winner];
    if (winner && !crown) {
      crown = new THREE.Mesh(crownGeometry(), metal);
      crown.castShadow = true;
      board.add(crown);
    }
    if (crown) {
      crown.visible = Boolean(winner);
      if (winner) {
        const tall = { rakete: 1.42, gitarre: 1.5, kaktus: 1.4, traktor: 1.14, kessel: 1.1, ente: 1.1, koffer: 0.95, sofa: 0.86 }[model.players[model.winner].token] ?? 1.1;
        const at = fx.token[model.winner] ?? winner;
        crown.position.set(at.x, tall * TOKEN * winner.s + (at.y ?? 0) + (fx.crown ?? 0) + 0.1, at.z);
        crown.scale.setScalar(0.62);
        crown.rotation.y = view.figures + (fx.crown ?? 0);
      }
    }
  }

  function plateFor(pid) {
    const color = model.players[pid]?.color ?? '#777777';
    const symbol = symbolIndex(color, Math.max(0, model.order.indexOf(pid)));
    let have = plates.get(pid);
    if (have && have.color === color && have.symbol === symbol) return have;
    if (have) dropPlates(pid);
    const map = canvasTexture(256, 96, (g) => {
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 96);
      const ink = inkOn(color);
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(9, 9, 238, 78, 12);
      g.stroke();
      g.fillStyle = ink;
      drawPlayerSymbol(g, symbol, 128, 48, 28);
      g.globalAlpha = 0.9;
      drawPlayerSymbol(g, symbol, 52, 48, 11);
      drawPlayerSymbol(g, symbol, 204, 48, 11);
    });
    map.anisotropy = maxAniso;
    const body = instanced(plateGeometry, new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }), 40);
    const top = instanced(plateFace, new THREE.MeshStandardMaterial({ map, roughness: 0.4 }), 40);
    top.castShadow = false;
    have = { body, top, color, symbol };
    plates.set(pid, have);
    return have;
  }
  function dropPlates(pid) {
    const { body, top } = plates.get(pid);
    for (const mesh of [body, top]) {
      board.remove(mesh);
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    plates.delete(pid);
  }

  function placeProps() {
    for (const { body, top } of plates.values()) { body.count = 0; top.count = 0; }
    houses.count = 0;
    hotels.count = 0;
    const put = (mesh, side, x, y, z, sx = 1, sy = sx, sz = sx) => {
      const [wx, wz] = toWorld(side, x, z);
      M.compose(V.set(wx, y, wz), Q.setFromAxisAngle(UP, (-side * Math.PI) / 2), S.set(sx, sy, sz));
      if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, M);
    };
    for (const [key, prop] of Object.entries(model.props)) {
      const i = Number(key);
      const side = sideOf(i);
      const x = localX(i);
      const plate = plateFor(prop.owner);
      const lift = fx.plate[i];
      const py = 0.032 + (lift?.y ?? 0);
      put(plate.body, side, x, py, HALF + RIM / 2 + 0.02, lift?.s ?? 1);
      put(plate.top, side, x, py + 0.0362, HALF + RIM / 2 + 0.02, lift?.s ?? 1);
      const h = fx.house[i];
      const z = HALF - CORNER + BAR / 2 + 0.005;
      const list = h?.list ?? (prop.houses >= 5 ? [{ hotel: true }] : SLOTS.slice(0, prop.houses).map((_, k) => ({ x: SLOTS[k] })));
      for (const b of list) put(b.hotel ? hotels : houses, side, x + (b.x ?? 0), 0.002 + (b.y ?? 0), z, b.s ?? 1);
    }
    for (const mesh of [houses, hotels, ...[...plates.values()].flatMap((p) => [p.body, p.top])]) mesh.instanceMatrix.needsUpdate = true;

    // Beliehen: Feld liegt mit der Rückseite nach oben
    for (const i of BUYABLE) {
      const turn = fx.tile[i] ?? (model.props[i]?.mortgaged ? 1 : 0);
      let tile = tiles.get(i);
      if (!turn && !tile) continue;
      if (!tile) {
        tile = makeTile(i);
        tiles.set(i, tile);
      }
      tile.visible = turn > 0;
      tile.position.y = 0.008 + Math.sin(turn * Math.PI) * 0.75;
      tile.rotation.set(0, (-sideOf(i) * Math.PI) / 2, Math.PI * (1 - turn), 'YXZ');
    }
  }
  function makeTile(i) {
    if (!mortgageMaterial) {
      const k = small ? 2 : 2.9;
      mortgageMaterial = paper(print(700, 640, k, (g) => {
        BUYABLE.forEach((n, c) => { g.save(); g.translate((c % 7) * 100, Math.floor(c / 7) * 160); paintMortgage(g, SPACES[n]); g.restore(); });
      }), 7, 6.4);
    }
    const group = new THREE.Group();
    const c = BUYABLE.indexOf(i);
    const back = new THREE.Mesh(tileGeometry(i, 7, 4, c % 7, Math.floor(c / 7)), mortgageMaterial);
    const front = new THREE.Mesh(tileGeometry(i, 9, 1, 9 - (i % 10), 0), stripMaterials[sideOf(i)]);
    front.rotation.z = Math.PI;
    back.position.y = 0.003;
    front.position.y = -0.003;
    back.receiveShadow = true;
    back.castShadow = true;
    group.add(back, front);
    const [x, z] = spaceCentre(i);
    group.position.set(x, 0, z);
    board.add(group);
    return group;
  }

  function placeDice() {
    const [a, b] = model.dice ?? [];
    dice.forEach((die, k) => {
      const value = k ? b : a;
      if (value && die.userData.value !== value) setDie(die, value, k ? -0.35 : 0.3);
      die.position.copy(diceRest[k]);
    });
  }

  function placeAll() {
    ensureTokens();
    placeTokens();
    placeProps();
    placeDice();
    for (const { card } of Object.values(cards)) card.visible = false;
    touchScene();
  }
  /** Szene hat sich bewegt: Schatten neu, ein Bild anfordern. */
  function touchScene() {
    renderer.shadowMap.needsUpdate = true;
    stage.invalidate();
  }

  /* ---- Kamera ---- */
  const view = { az: 0, el: 0.9, x: 0, z: 0, dist: 30, ox: 0, oy: 0, figures: 0 };
  const user = { yaw: 0, pitch: 0, zoom: 1, px: 0, pz: 0 };
  let mode = 'uebersicht';
  let focused = null;
  let watching = null; // 'dice' während des Wurfs beim Folgen
  let attract = false;
  let drift = 0;
  let insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let settled = false;
  let snap = true;
  const TAN = Math.tan((30 * Math.PI) / 360);

  function freeRect() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    // Mindestens ein Drittel der Fläche bleibt fürs Brett, egal was die Oberfläche meldet.
    const squeeze = (a, b, full) => { const k = Math.min(1, (full * 0.67) / Math.max(1, a + b)); return [a * k, b * k]; };
    const [left, right] = squeeze(insets.left, insets.right, w);
    const [top, bottom] = squeeze(insets.top, insets.bottom, h);
    return { w, h, fw: w - left - right, fh: h - top - bottom, ox: (left - right) / 2, oy: (top - bottom) / 2 };
  }

  /** Abstand und Blickpunkt, bei denen das ganze Brett den freien Bereich füllt. */
  function fitBoard(az, el, tx, ty) {
    let d = 30;
    let shift = 0;
    const [sa, ca, se, ce] = [Math.sin(az), Math.cos(az), Math.sin(el), Math.cos(el)];
    const e = EDGE + 0.08;
    for (let n = 0; n < 16; n += 1) {
      let [x1, y0, y1] = [0, Infinity, -Infinity];
      for (const [px, pz, py] of [[-e, -e, 0], [e, -e, 0], [-e, e, 0], [e, e, 0], [-HALF, -HALF, 0.5], [HALF, -HALF, 0.5], [-HALF, HALF, 0.5], [HALF, HALF, 0.5]]) {
        const rx = px - sa * -shift;
        const rz = pz - ca * -shift;
        const along = rx * sa + rz * ca; // zur Kamera hin
        const depth = d - along * ce - py * se;
        const x = Math.abs(rx * ca - rz * sa) / (depth * tx);
        const y = (py * ce - along * se) / (depth * ty);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      shift += (((y1 + y0) / 2) * ty * d) / Math.max(0.2, se);
      d *= Math.max(x1, (y1 - y0) / 2);
    }
    return { d: d * 1.012, x: -sa * shift, z: -ca * shift };
  }

  function goal() {
    const r = freeRect();
    const tx = (TAN * r.fw) / r.h;
    const ty = (TAN * r.fh) / r.h;
    const tall = clamp((1.35 - r.fw / r.fh) / 0.6, 0, 1); // 0 = breit, 1 = Hochformat
    let subject = null;
    if (focused !== null) subject = 'space';
    else if (mode === 'folgen' && !attract) subject = watching ?? 'token';
    const base = { az: 0, el: lerp(0.95, 1.22, tall) };
    let spot = null;
    let width = lerp(6.4, 3.8, tall);
    if (subject === 'space') {
      const [x, z] = spaceCentre(focused);
      base.az = yawOf(focused);
      spot = { x: x * 0.93, z: z * 0.93 };
      width = lerp(5.6, 3.6, tall);
    } else if (subject) {
      const p = model.players[model.current ?? model.winner];
      const t = p && !p.out ? tokens.get(model.current ?? model.winner) : null;
      const pos = follow.pos ?? p?.pos ?? 0;
      base.az = p ? yawOf(pos) : 0;
      if (subject === 'dice') { spot = { x: TRAY.x, z: TRAY.z - 0.1 }; width = 5; }
      else if (t) {
        const at = fx.token[model.current ?? model.winner] ?? t.group.position;
        spot = { x: at.x * 0.8, z: at.z * 0.8 };
      }
    }
    if (mode === 'oben' && !spot) base.el = 1.5706;
    if (attract) { base.az = drift; base.el = lerp(0.62, 0.95, tall); }
    if (spot) base.el = lerp(0.82, 0.94, tall);
    const az = base.az + user.yaw;
    const el = clamp(base.el + user.pitch, 0.42, 1.5706);
    let d;
    let x;
    let z;
    if (spot) {
      d = Math.max(width / 2 / tx, (width * 0.62) / 2 / ty) + 0.6;
      ({ x, z } = spot);
    } else {
      const f = fitBoard(az, el, tx, ty);
      ({ d, x, z } = f);
      const k = 1 / user.zoom;
      x *= k; z *= k; // beim Hineinzoomen zählt der gewählte Punkt, nicht die Mitte des Trapezes
    }
    const reach = spot ? 5 : EDGE * (1 - 1 / user.zoom);
    user.px = clamp(user.px, -reach, reach);
    user.pz = clamp(user.pz, -reach, reach);
    return { az, el, x: x + user.px, z: z + user.pz, dist: d / user.zoom, ox: r.ox, oy: r.oy, figures: base.az };
  }
  const follow = { pos: null };

  const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
  function moveCamera(dt) {
    const g = goal();
    const calm = calmQuery.matches;
    const fast = dragging ? 24 : 5.2;
    const k = snap || calm ? 1 : 1 - Math.exp(-dt * fast);
    const slowK = snap || calm ? 1 : 1 - Math.exp(-dt * 5.2);
    let moving = false;
    const go = (key, target, eps, rate) => {
      const diff = target - view[key];
      if (Math.abs(diff) < eps || rate === 1) view[key] = target;
      else { view[key] += diff * rate; moving = true; }
    };
    view.az = g.az + wrap(view.az - g.az);
    go('az', g.az, 0.0004, k);
    go('el', g.el, 0.0004, k);
    go('x', g.x, 0.002, k);
    go('z', g.z, 0.002, k);
    go('dist', g.dist, 0.004, k);
    go('ox', g.ox, 0.3, slowK);
    go('oy', g.oy, 0.3, slowK);
    const before = view.figures;
    view.figures = g.figures + wrap(view.figures - g.figures);
    go('figures', g.figures, 0.002, slowK);
    if (view.figures !== before) { placeTokens(); renderer.shadowMap.needsUpdate = true; }
    snap = false;
    const ce = Math.cos(view.el);
    camera.up.set(-Math.sin(view.az), 0, -Math.cos(view.az)).lerp(UP, view.el > 1.5 ? 0 : 1).normalize();
    camera.position.set(view.x + Math.sin(view.az) * ce * view.dist, Math.sin(view.el) * view.dist, view.z + Math.cos(view.az) * ce * view.dist);
    camera.lookAt(view.x, 0, view.z);
    const r = freeRect();
    camera.setViewOffset(r.w, r.h, -view.ox, -view.oy, r.w, r.h);
    scene.fog.near = view.dist * 1.25;
    scene.fog.far = view.dist * 1.25 + 46;
    settled = !moving;
    return moving;
  }

  /* ---- Animation ---- */
  const running = new Set();
  const calmness = () => (calmQuery.matches ? 0.3 : 1);
  /** fn(k) von 0 bis 1; k ist linear, fn formt selbst. */
  function anim(seconds, fn) {
    return new Promise((resolve) => {
      const a = { t: 0, time: Math.max(0.01, (seconds * calmness()) / speed), fn, resolve };
      running.add(a);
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
    if (confetti) busy = stepConfetti(dt) || busy;
    if (attract && !calmQuery.matches) { drift += dt * 0.055; busy = true; }
    const moving = moveCamera(dt);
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
      if (mode === 'folgen') watching = 'dice';
      const dir = new THREE.Vector3(Math.sin(view.figures), 0, Math.cos(view.figures));
      const right = new THREE.Vector3(dir.z, 0, -dir.x);
      rolling = rollDice(stage, dice.map((die, k) => ({
        die,
        value: ev.dice[k],
        to: diceRest[k].clone(),
        from: diceRest[k].clone().addScaledVector(dir, 3.4 + k * 0.5).addScaledVector(right, 2.2 - k * 1.1).setY(2.8 + k * 0.5),
      })), { duration: (1.05 * calmness()) / speed, onBounce: (s) => { if (alive()) options.onBounce?.(s); } });
      await rolling;
      rolling = null;
      if (alive()) await wait(mode === 'folgen' ? 0.4 : 0.12);
      watching = null;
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
        const [spot] = standing(i, 1, false);
        if (!taken.has(i) || i === JAIL) return spot;
        const [x, z] = toWorld(sideOf(i), localX(i), HALF + 0.02); // an anderen Figuren außen vorbei
        return { x, z, s: 0.92 };
      });
      const step = path.length > 14 ? 0.13 : path.length > 7 ? 0.17 : 0.21;
      let at = from;
      for (let n = 0; n < stops.length; n += 1) {
        const to = stops[n];
        const a = at;
        follow.pos = path[n];
        await anim(step, (k) => {
          const e = k < 1 ? k * k * (3 - 2 * k) : 1;
          const hop = Math.sin(k * Math.PI);
          fx.token[ev.pid] = { x: lerp(a.x, to.x, e), z: lerp(a.z, to.z, e), s: lerp(a.s, to.s, e), y: calmQuery.matches ? 0 : hop * 0.42, squash: 1 + hop * 0.07 };
          for (const q of Object.keys(thin)) {
            if (n === 0 && start[q]) fx.token[q] = { x: lerp(start[q].x, thin[q].x, e), z: lerp(start[q].z, thin[q].z, e), s: lerp(start[q].s, thin[q].s, e) };
            else if (n === stops.length - 1) fx.token[q] = { x: lerp(thin[q].x, end[q].x, e), z: lerp(thin[q].z, end[q].z, e), s: lerp(thin[q].s, end[q].s, e) };
            else fx.token[q] = thin[q];
            if (stops.length === 1 && start[q]) fx.token[q] = { x: lerp(start[q].x, end[q].x, e), z: lerp(start[q].z, end[q].z, e), s: lerp(start[q].s, end[q].s, e) };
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
      follow.pos = ev.to;
      await anim(0.95, (k) => {
        const e = easeInOut(k);
        fx.token[ev.pid] = { x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), s: lerp(a.s, b.s, e), y: Math.sin(e * Math.PI) * 3, tilt: Math.sin(e * Math.PI) * 0.5 };
      });
      if (!alive()) return;
      options.onStep?.(ev.to, ev.pid, true);
      await anim(0.16, (k) => { fx.token[ev.pid] = { ...b, squash: 1 - Math.sin(k * Math.PI) * 0.16 }; });
    },

    async jail(ev) {
      const p = model.players[ev.pid];
      if (Boolean(ev.in) === p.jail) return;
      const a = layout()[ev.pid];
      p.jail = Boolean(ev.in);
      const b = layout()[ev.pid];
      p.jail = !ev.in;
      await anim(0.34, (k) => { const e = easeInOut(k); fx.token[ev.pid] = { x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), s: lerp(a.s, b.s, e), y: Math.sin(k * Math.PI) * 0.5 }; });
      options.onStep?.(JAIL, ev.pid, true);
    },

    async owner(ev, alive) {
      const old = model.props[ev.space];
      if ((old?.owner ?? null) === (ev.to === 'bank' ? null : ev.to ?? null)) return;
      if (old) await anim(0.2, (k) => { fx.plate[ev.space] = { y: easeOut(k) * 0.9, s: 1 - k * 0.98 }; });
      if (!alive()) return;
      commit(ev);
      if (!model.props[ev.space]) return;
      let hit = false;
      await anim(0.42, (k) => {
        fx.plate[ev.space] = { y: drop(k) * 2.2, s: Math.min(1, 0.4 + k * 2) };
        if (k > 0.62 && !hit) { hit = true; fxCall('marke'); }
      });
    },

    async build(ev, alive) {
      const n = model.props[ev.space]?.houses ?? 0;
      let hit = false;
      const land = (k) => { if (k > 0.62 && !hit) { hit = true; fxCall('haus'); } };
      if (ev.houses >= 5) {
        await anim(0.24, (k) => { fx.house[ev.space] = { list: SLOTS.slice(0, n).map((x) => ({ x: x * (1 - k * 0.7), s: 1 - k * 0.95, y: k * 0.25 })) }; });
        if (!alive()) return;
        await anim(0.55, (k) => { land(k); fx.house[ev.space] = { list: [{ hotel: true, y: drop(k) * 2.6 }] }; });
      } else {
        await anim(0.46, (k) => { land(k); fx.house[ev.space] = { list: SLOTS.slice(0, ev.houses).map((x, j) => ({ x, y: j >= n ? drop(k) * 2.4 : 0 })) }; });
      }
    },

    async sell(ev, alive) {
      const n = model.props[ev.space]?.houses ?? 0;
      fxCall('abriss');
      if (n >= 5) {
        await anim(0.32, (k) => { fx.house[ev.space] = { list: [{ hotel: true, y: easeOut(k) * 1.1, s: 1 - k * 0.97 }] }; });
        if (!alive() || !ev.houses) return;
        await anim(0.4, (k) => { fx.house[ev.space] = { list: SLOTS.slice(0, ev.houses).map((x) => ({ x, y: drop(k) * 1.4 })) }; });
      } else {
        await anim(0.32, (k) => { fx.house[ev.space] = { list: SLOTS.slice(0, n).map((x, j) => (j >= ev.houses ? { x, y: easeOut(k) * 1.1, s: 1 - k * 0.97 } : { x })) }; });
      }
    },

    async mortgage(ev) {
      if ((model.props[ev.space]?.mortgaged ?? false) === Boolean(ev.on)) return;
      fxCall('umdrehen');
      await anim(0.6, (k) => { const e = easeInOut(k); fx.tile[ev.space] = clamp(ev.on ? e : 1 - e, 0.0001, 1); });
    },

    async card(ev, alive) {
      const set = cards[ev.deck];
      if (!set) return;
      const { card, face, pile } = set;
      face.map?.dispose();
      face.map = canvasTexture(704, 464, (g) => { g.scale(4, 4); paintCardFace(g, ev.deck, ev.text); });
      face.map.anisotropy = maxAniso;
      // Unterseite der Karte: in der BoxGeometry läuft sie nach dem Umdrehen um x richtig herum.
      face.color.set('#f4efe4');
      face.needsUpdate = true;
      const start = pile.position.clone().setY(DECK_H + 0.02);
      const lay = pile.quaternion.clone();
      const forward = new THREE.Vector3();
      const show = new THREE.Vector3();
      const turned = new THREE.Quaternion();
      const flip = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      const aim = () => {
        const r = freeRect();
        const across = Math.min(TAN * 2 * (r.fw / r.h) * 0.62, TAN * 2 * (r.fh / r.h) * 0.62 * 1.52);
        const dist = Math.max(1.4, 1.76 / across);
        camera.getWorldDirection(forward);
        V.set(((view.ox * 2) / r.h) * TAN * dist, ((-view.oy * 2) / r.h) * TAN * dist, -dist).applyQuaternion(camera.quaternion);
        show.copy(camera.position).add(V);
        turned.copy(camera.quaternion).multiply(flip);
      };
      card.visible = true;
      fxCall('karte');
      const fly = (e) => {
        aim();
        card.position.lerpVectors(start, show, e);
        card.position.y += Math.sin(e * Math.PI) * 0.5;
        card.quaternion.slerpQuaternions(lay, turned, clamp(e * 1.15, 0, 1));
      };
      await anim(0.55, (k) => fly(easeInOut(k)));
      if (!alive()) return;
      await anim(0.75, () => fly(1));
      if (!alive()) return;
      await anim(0.38, (k) => fly(1 - easeInOut(k)));
      card.visible = false;
    },

    async turn(ev) {
      follow.pos = null;
      if (mode === 'folgen' && model.current !== ev.pid) {
        model.current = ev.pid;
        user.px = 0;
        user.pz = 0;
        await wait(0.3);
      }
    },

    async bankrupt(ev) {
      const at = layout()[ev.pid];
      if (!at) return;
      await anim(0.75, (k) => {
        const fall = Math.min(1, k * 1.7);
        fx.token[ev.pid] = { ...at, tilt: -fall * fall * 1.45, y: 0.12 * Math.sin(fall * Math.PI), grow: k > 0.65 ? Math.max(0.01, 1 - (k - 0.65) / 0.35) : 1 };
      });
    },

    async over(ev, alive) {
      if (!ev.winner || !model.players[ev.winner]) return;
      model.winner = ev.winner;
      model.current = null;
      const at = layout()[ev.winner];
      if (!at) return;
      burst(at);
      let hit = false;
      await anim(0.9, (k) => { fx.crown = drop(k) * 3.4; if (k > 0.62 && !hit) { hit = true; fxCall('krone'); } });
      for (let n = 0; n < 2 && alive(); n += 1) await anim(0.3, (k) => { fx.token[ev.winner] = { ...at, y: Math.sin(k * Math.PI) * 0.35 }; });
    },
  };

  // Konfetti: einmaliger Stoß, danach aus der Szene
  function burst(at) {
    if (calmQuery.matches) return;
    endConfetti();
    const n = 150;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n);
    mesh.frustumCulled = false;
    const palette = ['#e3b04b', '#8a1f30', '#2f8a56', '#fbf4e2', '#e0742a'].map((c) => new THREE.Color(c));
    const bits = Array.from({ length: n }, (_, i) => {
      mesh.setColorAt(i, palette[i % palette.length]);
      const a = Math.random() * 6.283;
      const v = 1 + Math.random() * 2.6;
      return { p: new THREE.Vector3(at.x, 0.8, at.z), v: new THREE.Vector3(Math.cos(a) * v, 5 + Math.random() * 4, Math.sin(a) * v), r: Math.random() * 6, w: 4 + Math.random() * 8 };
    });
    board.add(mesh);
    confetti = { mesh, bits, t: 0 };
  }
  function endConfetti() {
    if (!confetti) return;
    board.remove(confetti.mesh);
    confetti.mesh.geometry.dispose();
    confetti.mesh.material.dispose();
    confetti.mesh.dispose();
    confetti = null;
  }
  function stepConfetti(dt) {
    confetti.t += dt;
    if (confetti.t > 3.2) { endConfetti(); return true; }
    const e = new THREE.Euler();
    confetti.bits.forEach((b, i) => {
      b.v.y -= 9 * dt;
      b.v.multiplyScalar(1 - dt * 1.1);
      if (b.p.y > 0.03) { b.p.addScaledVector(b.v, dt); b.r += b.w * dt; }
      M.compose(b.p, Q.setFromEuler(e.set(b.r, b.r * 0.7, 0)), S.setScalar(clamp((3.2 - confetti.t) * 2, 0.001, 1)));
      confetti.mesh.setMatrixAt(i, M);
    });
    confetti.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  const queue = [];
  let active = null;

  /** Bricht die laufende Animation ab, ohne etwas ins Modell zu schreiben. */
  function abort() {
    epoch += 1;
    const list = [...running];
    running.clear();
    for (const a of list) a.resolve();
    if (rolling) { const r = rolling; rolling = null; r.cancel(); }
    watching = null;
    clearFx();
  }
  function finish(item) {
    clearTimeout(item.guard);
    if (active === item) active = null;
    item.resolve();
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
        clearFx();
        if (!PASSING.has(item.ev.t) || item.ev.t === 'turn' || item.ev.t === 'jail') placeAll();
        item.resolve();
        continue;
      }
      active = item;
      const mine = epoch;
      const alive = () => mine === epoch && !destroyed;
      // Steht die Bildschleife (verlorener Kontext, gedrosselter Tab), löst die Uhr das Ereignis auf.
      item.guard = setTimeout(() => { if (active === item) skip(); }, 12000 / Math.min(1, speed));
      const done = () => {
        if (!alive()) return;
        commit(item.ev);
        clearFx();
        placeAll();
        finish(item);
        pump();
      };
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
    endConfetti();
    snap = true;
    stage.invalidate();
  }
  function sync(state) {
    if (destroyed) return;
    const first = !model.order.length;
    if (active || queue.length) flush(false);
    follow.pos = null;
    clearFx();
    const next = fromState(state);
    next.dice ??= model.dice;
    model = next;
    for (const pid of [...plates.keys()]) if (!model.players[pid]) dropPlates(pid);
    if (first) snap = true;
    placeAll();
  }

  /* ---- Bedienung ---- */
  let dragging = false;
  const pointers = new Map();
  let gesture = null;
  let lastTap = { time: 0, x: 0, y: 0 };
  let tapTimer = 0;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function castAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray;
  }
  const ground = (cx, cy) => castAt(cx, cy).ray.intersectPlane(plane, new THREE.Vector3());
  /** 'dice', Feldnummer oder null unter dem Zeiger. */
  function hit(cx, cy) {
    const r = castAt(cx, cy).ray;
    const reach = DIE * (touch ? 1.05 : 0.78);
    if (dice.some((d) => r.distanceToPoint(d.position) < reach)) return 'dice';
    const p = r.intersectPlane(plane, new THREE.Vector3());
    return p ? spaceAt(p.x, p.z) : null;
  }
  const moved = () => user.yaw || user.pitch || user.zoom !== 1 || user.px || user.pz;
  function resetView() {
    Object.assign(user, { yaw: 0, pitch: 0, zoom: 1, px: 0, pz: 0 });
    view.az = wrap(view.az);
    stage.invalidate();
  }
  function zoomAt(factor, cx, cy) {
    const before = user.zoom;
    const at = ground(cx, cy);
    user.zoom = clamp(user.zoom * factor, 1, 5);
    if (at && user.zoom !== before) {
      const k = 1 - before / user.zoom;
      user.px += (at.x - view.x) * k;
      user.pz += (at.z - view.z) * k;
    }
    if (user.zoom === 1) { user.px = 0; user.pz = 0; }
    stage.invalidate();
  }
  /** Verschiebt den Blick um Bildschirmpixel. */
  function pan(dx, dy) {
    const k = (2 * TAN * view.dist) / Math.max(1, container.clientHeight);
    const [s, c] = [Math.sin(view.az), Math.cos(view.az)];
    const up = (dy * k) / Math.max(0.35, Math.sin(view.el));
    user.px += -dx * k * c - up * s;
    user.pz += dx * k * s - up * c;
    stage.invalidate();
  }
  const pair = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  on(canvas, 'pointerdown', (e) => {
    if (e.button > 2) return;
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) gesture = { x: e.clientX, y: e.clientY, far: false, pan: e.button !== 0 || e.shiftKey, limit: e.pointerType === 'mouse' ? 5 : 11 };
    else if (gesture) { gesture.far = true; gesture.pair = pair(); }
    setHover(null);
  });
  on(canvas, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse') setHover(hit(e.clientX, e.clientY));
      return;
    }
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    if (!gesture) return;
    if (pointers.size >= 2) {
      const now = pair();
      const old = gesture.pair ?? now;
      gesture.pair = now;
      dragging = true;
      if (old.d > 10 && now.d > 10) zoomAt(now.d / old.d, now.x, now.y);
      pan(now.x - old.x, now.y - old.y);
      if (Math.abs(wrap(now.a - old.a)) < 0.5) user.yaw += wrap(now.a - old.a);
      return;
    }
    if (!gesture.far && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) < gesture.limit) return;
    if (!gesture.far) { gesture.far = true; canvas.style.cursor = 'grabbing'; }
    dragging = true;
    if (gesture.pan || (mode === 'oben' && user.zoom > 1.02)) pan(dx, dy);
    else {
      user.yaw = wrap(user.yaw - dx * 0.0062);
      if (mode !== 'oben') user.pitch = clamp(user.pitch + dy * 0.0048, -0.75, 0.75);
    }
    stage.invalidate();
  });
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size === 1 && gesture) { gesture.pair = null; return; }
    if (pointers.size) return;
    const g = gesture;
    gesture = null;
    dragging = false;
    canvas.style.cursor = 'grab';
    if (!g || g.far || e.type !== 'pointerup' || g.pan) return;
    const now = performance.now();
    const double = now - lastTap.time < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 34;
    lastTap = { time: double ? 0 : now, x: e.clientX, y: e.clientY };
    if (double && moved()) {
      clearTimeout(tapTimer);
      resetView();
      return;
    }
    const target = hit(e.clientX, e.clientY);
    const fire = () => {
      if (destroyed) return;
      if (target === 'dice') options.onDiceClick?.();
      else if (target !== null) options.onSpace?.(target);
    };
    clearTimeout(tapTimer);
    // Nur bei verstellter Ansicht kann ein zweiter Tipp folgen, der zurücksetzt.
    if (moved() && target !== 'dice') tapTimer = setTimeout(fire, 260);
    else fire();
  };
  on(canvas, 'pointerup', release);
  on(canvas, 'pointercancel', release);
  on(canvas, 'lostpointercapture', release);
  on(canvas, 'pointerleave', () => setHover(null));
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(canvas, 'wheel', (e) => {
    e.preventDefault();
    zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? 0.008 : 0.0022)), e.clientX, e.clientY);
  }, { passive: false });

  let hovered = null;
  function setHover(target) {
    if (target === hovered) return;
    hovered = target;
    canvas.style.cursor = target === null ? 'grab' : 'pointer';
    const index = typeof target === 'number' ? target : null;
    setOutline(hover, index === null ? [] : [index], 0.035, 0.021);
    stage.invalidate();
  }

  on(document, 'visibilitychange', () => {
    if (document.hidden) { if (flush(true)) placeAll(); } else touchScene();
  });
  on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); if (!destroyed && flush(true)) placeAll(); });
  on(canvas, 'webglcontextrestored', () => {
    if (destroyed) return;
    environment = createEveningEnvironment(renderer);
    scene.environment = environment.texture;
    touchScene();
  });

  // Schriften kommen evtl. erst nach dem ersten Druck an.
  const FONTS = ['700 20px "Bricolage Grotesque"', '800 20px "Bricolage Grotesque"', '600 20px "Figtree"'];
  if (!FONTS.every((f) => document.fonts.check(f))) {
    Promise.all(FONTS.map((f) => document.fonts.load(f, 'Mietkönigß'))).then(() => {
      if (destroyed) return;
      for (const p of prints) p.repaint();
      stage.invalidate();
    }, () => {});
  }

  placeAll();

  return {
    sync,
    play,
    skip,
    focus(index) {
      const next = Number.isInteger(index) && index >= 0 && index < 40 ? index : null;
      if (next === focused) return;
      focused = next;
      Object.assign(user, { yaw: 0, pitch: 0, zoom: 1, px: 0, pz: 0 });
      stage.invalidate();
    },
    setCamera(name) {
      if (!MODES.includes(name)) return;
      if (name !== mode) resetView();
      mode = name;
      stage.invalidate();
    },
    getCamera: () => mode,
    resetView,
    highlight(indices = []) {
      const list = [...new Set(indices ?? [])].filter((i) => i >= 0 && i < 40);
      setOutline(marks, list, 0.055, 0.0195);
      setOutline(tint, list, 0, 0.0185);
      stage.invalidate();
    },
    setInsets(next = {}) {
      insets = { top: next.top || 0, right: next.right || 0, bottom: next.bottom || 0, left: next.left || 0 };
      stage.invalidate();
    },
    /** Goldener Ring um den Würfelteller: „jetzt würfeln“. */
    setDiceReady(value) {
      if (diceRing.visible === Boolean(value)) return;
      diceRing.visible = Boolean(value);
      stage.invalidate();
    },
    /** Startbildschirm: Kamera zieht langsam um das Brett. */
    setAttract(value) {
      attract = Boolean(value);
      drift = view.az;
      stage.invalidate();
    },
    setSpeed(factor) {
      speed = clamp(Number(factor) || 1, 0.25, 8);
    },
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
      clearTimeout(tapTimer);
      listeners.abort();
      endConfetti();
      environment.dispose();
      linen.dispose();
      for (const p of prints) { p.texture.dispose(); p.texture.image.width = 0; }
      mortgageMaterial?.dispose();
      disposeTree(scene);
      stage.destroy();
    },
    /** Nur für Tests: gezeigter Stand und Lage aller beweglichen Teile. */
    inspect() {
      const r = (v) => Math.round(v * 1e4) / 1e4;
      const matrices = (mesh) => Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16), r).join();
      return {
        model: JSON.parse(JSON.stringify(model)),
        tokens: Object.fromEntries([...tokens].map(([pid, t]) => [pid, t.group.visible ? [...t.group.position.toArray(), ...t.group.scale.toArray(), t.group.rotation.z].map(r) : null])),
        houses: matrices(houses),
        hotels: matrices(hotels),
        plates: Object.fromEntries([...plates].filter(([, p]) => p.body.count).map(([pid, p]) => [pid, matrices(p.body)])),
        tiles: [...tiles].filter(([, t]) => t.visible).map(([i, t]) => [i, r(t.rotation.z), r(t.position.y)]).sort((a, b) => a[0] - b[0]),
        dice: dice.map((d) => d.userData.value),
        crown: crown?.visible ? crown.position.toArray().map(r) : null,
        info: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, frame: renderer.info.render.frame, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures },
        view: { ...view }, settled,
      };
    },
    /** Bildschirmpunkt eines Feldes (CSS-Pixel im Container), z. B. für fliegende Geldbeträge. */
    screenPoint(index) {
      const [x, z] = spaceCentre(index);
      V.set(x, 0, z).project(camera);
      return { x: ((V.x + 1) / 2) * container.clientWidth, y: ((1 - V.y) / 2) * container.clientHeight };
    },
  };
}
