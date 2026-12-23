// Stapelwerk picture: a toy shelf full of rounded candy-coloured blocks, one solid shape per piece.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { fitView, toScreen, makeFigure, makeChips, grain, ICONS, calm, clamp } from '../spielzeug/kit.js';
import { COLS, ROWS, HIDDEN_ROWS, VISIBLE_ROWS, PIECES, TYPES, N, E, S, W, STAR, typeOf, jointsOf } from './sim.js';

export const FLOOR = '#1748a8';
export const CANDY = ['', '#45b2f2', '#ffd012', '#1fb97a', '#ff7d1c', '#ea2a1c', '#ff5d9e', '#9a5ff0', '#e9dcc4'];
const X = (c) => c - (COLS - 1) / 2;
const Y = (r) => ROWS - 1 - r;

// A rounded cube whose joined sides run flat into the neighbour, so four cells read as one block.
function blockGeometry(mask) {
  const h = 0.475;
  const r = 0.13;
  const geo = new THREE.RoundedBoxGeometry(h * 2, h * 2, 0.86, 4, r);
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i);
    const ny = n.getY(i);
    const nz = n.getZ(i);
    const joinX = (nx > 1e-3 && mask & E) || (nx < -1e-3 && mask & W);
    const joinY = (ny > 1e-3 && mask & N) || (ny < -1e-3 && mask & S);
    if (!joinX && !joinY) continue;
    v.set(joinX ? 0 : nx, joinY ? 0 : ny, nz);
    const core = [p.getX(i) - r * nx, p.getY(i) - r * ny, p.getZ(i) - r * nz];
    if (v.lengthSq() > 1e-4) {
      v.normalize();
      p.setXYZ(i, joinX ? Math.sign(nx) * 0.5 : core[0] + r * v.x, joinY ? Math.sign(ny) * 0.5 : core[1] + r * v.y, core[2] + r * v.z);
      n.setXYZ(i, v.x, v.y, v.z);
    } else p.setXYZ(i, joinX ? Math.sign(nx) * 0.5 : p.getX(i), joinY ? Math.sign(ny) * 0.5 : p.getY(i), p.getZ(i));
  }
  return geo;
}

export function createView(host) {
  const stage = createStage(host, { background: FLOOR, fov: 24, continuous: true, environment: 0.5 });
  const { scene } = stage;
  stage.renderer.toneMapping = THREE.NeutralToneMapping;
  const { sun } = addLights(scene, { radius: 13, key: 1.9, fill: 0.3, color: 0xfff4e4, fillColor: 0x9fc0ff, position: [-0.5, 0.95, 1.1] });
  sun.position.y += 10;
  sun.target.position.set(0, 10, 0);
  scene.add(sun.target);
  const quiet = calm();

  const wood = (color) => new THREE.MeshPhysicalMaterial({ color, map: grain(256, 256, 0.7, 4, 16), roughness: 0.5, clearcoat: 0.35 });
  const box = (w, h, d, material, x, y, z, r = 0.16) => {
    const m = new THREE.Mesh(new THREE.RoundedBoxGeometry(w, h, d, 4, r), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(COLS, VISIBLE_ROWS), new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: canvasTexture(640, 1280, (g) => {
      g.fillStyle = '#0c2c74';
      g.fillRect(0, 0, 640, 1280);
      for (let r = 0; r < 20; r++) for (let c = 0; c < 10; c++) {
        g.fillStyle = (r + c) % 2 ? '#12388a' : '#103382';
        g.beginPath();
        g.roundRect(c * 64 + 3, r * 64 + 3, 58, 58, 13);
        g.fill();
      }
    }),
  }));
  back.position.set(0, VISIBLE_ROWS / 2 - 0.5, -0.5);
  back.receiveShadow = true;
  scene.add(back);
  const frame = wood('#f0cf98');
  box(0.5, VISIBLE_ROWS + 0.7, 1.3, frame, -5.28, 9.45, -0.1);
  box(0.5, VISIBLE_ROWS + 0.7, 1.3, frame, 5.28, 9.45, -0.1);
  box(17.6, 0.6, 3.4, frame, 0, -0.83, 0.4, 0.2);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ color: '#041a52', opacity: 0.4 }));
  wall.position.set(0, 10, -0.9);
  wall.receiveShadow = true;
  scene.add(wall);

  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const tint = new THREE.Color();
  const white = new THREE.Color('#fff');
  const candy = new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false });
  const pools = new Map();
  function pool(key, geometry, material, max, shadow) {
    let p = pools.get(key);
    if (!p) {
      const mesh = new THREE.InstancedMesh(geometry(), material(), max);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      mesh.frustumCulled = false;
      mesh.setColorAt(0, white);
      scene.add(mesh);
      p = { mesh, n: 0, max };
      pools.set(key, p);
    }
    return p;
  }
  function put(p, x, y, z, scale, color, lighten = 0) {
    if (p.n >= p.max) return;
    m4.compose(v3.set(x, y, z), q0, typeof scale === 'number' ? s3.setScalar(scale) : s3.set(...scale));
    p.mesh.setMatrixAt(p.n, m4);
    p.mesh.setColorAt(p.n, lighten ? tint.set(color).lerp(white, clamp(lighten, 0, 1)) : tint.set(color));
    p.n++;
  }
  const geos = new Map();
  const geo = (mask) => { if (!geos.has(mask)) geos.set(mask, blockGeometry(mask)); return geos.get(mask); };
  const starTex = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(96, 96, (g) => { g.scale(4, 4); g.fillStyle = '#ffb400'; g.strokeStyle = '#8a4a00'; g.lineWidth = 1.6; const p = new Path2D(ICONS.stern); g.stroke(p); g.fill(p); }) });
  function cell(v, x, y, { scale = 1, lighten = 0, z = 0 } = {}) {
    const mask = v & (N | E | S | W);
    put(pool(`b${mask}`, () => geo(mask), () => candy, 240, true), x, y, z, scale, CANDY[typeOf(v)], lighten);
    if (v & STAR) put(pool('star', () => new THREE.PlaneGeometry(0.72, 0.72), starTex, 60, false), x, y, z + 0.45 * scale, scale, '#ffffff');
  }
  function piece(type, rot, x, y, options = {}) {
    const joints = jointsOf(type, rot);
    const t = TYPES.indexOf(type) + 1;
    const k = options.scale ?? 1;
    PIECES[type].states[rot].forEach(([cx, cy], i) => cell(t | joints[i], x + cx * k, y - cy * k, options));
  }
  /** A piece centred on a point, for hold and preview. */
  function shown(type, x, y, scale, options = {}) {
    const cells = PIECES[type].states[0];
    const xs = cells.map(([a]) => a);
    const ys = cells.map(([, b]) => b);
    piece(type, 0, x - ((Math.min(...xs) + Math.max(...xs)) / 2) * scale, y + ((Math.min(...ys) + Math.max(...ys)) / 2) * scale, { scale, ...options });
  }
  const chips = makeChips(scene, new THREE.RoundedBoxGeometry(1, 1, 1, 2, 0.24), new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.5 }), 200);
  const figure = makeFigure({ body: '#f7a015', legs: true });
  scene.add(figure.group);

  let wide = true;
  let side = { x: 6.6, scale: 0.55, step: 2, top: 18.6 };
  /** inset px; wide: figure and columns beside the shelf */
  function setView(isWide, inset, screen) {
    wide = isWide;
    side = isWide ? { x: 7.35, scale: 0.8, step: 2.75, top: 17.6 } : { x: 6.62, scale: 0.5, step: 1.9, top: 17.9 };
    const w = isWide ? 9.2 : 7.75;
    const p = [];
    for (const x of [-w, w]) for (const y of [-1.0, 19.9]) p.push(new THREE.Vector3(x, y, 0.5));
    const g = figure.group;
    if (isWide) { g.position.set(-7.5, -0.5, 1); g.scale.setScalar(screen === 'start' ? 1.75 : 1.5); } else { g.position.set(screen === 'start' ? -6.9 : -6.75, -0.5, 1); g.scale.setScalar(screen === 'start' ? 1.5 : 0.82); }
    g.rotation.y = 0.55;
    figure.look(0.6, -0.15);
    fitView(stage, p, new THREE.Vector3(0, 0.07, 1), inset);
  }

  let fx = null; // cleared rows: { rows, full, shift, t }
  let trails = [];
  let flash = []; // cells of the piece that just locked
  let shake = 0;
  let pos = null; // smoothed place of the falling piece
  let time = 0;

  /** f: field from sim.js, opts: { ghost, dim, preview, tip } */
  function draw(f, dt, { ghost = true, dim = false, preview = 5, tip = null } = {}) {
    time += dt;
    const oy = shake > 0 ? -Math.sin(Math.min(1, shake) * Math.PI) * 0.16 : 0;
    shake = Math.max(0, shake - dt * 7);
    let wait = 0;
    if (fx) {
      fx.t += dt;
      const hold = quiet ? 0.01 : 0.11;
      const fall = quiet ? 0.01 : 0.15;
      wait = fx.t < hold ? 1 : 1 - clamp((fx.t - hold) / fall, 0, 1) ** 2;
      if (fx.t < hold) {
        const k = fx.t / hold;
        for (const r of fx.rows) for (let c = 0; c < COLS; c++) cell(fx.full[r][c] & ~STAR, X(c), Y(r) + oy, { scale: 1 - k * 0.35, lighten: 0.35 + k * 0.6, z: k * 0.4 });
      }
      if (fx.t > hold + fall) fx = null;
    }
    for (let r = 0; r < ROWS; r++) {
      const up = fx && wait ? fx.shift[r] * wait : 0;
      for (let c = 0; c < COLS; c++) {
        const v = f.grid[r][c];
        if (!v) continue;
        const lit = flash.find((o) => o.r === r && o.c === c);
        cell(v, X(c), Y(r) + up + oy, { lighten: lit ? lit.t * 2.4 : dim ? 0.35 : 0 });
      }
    }
    flash = flash.filter((o) => (o.t -= dt) > 0);
    const glow = (type, rot, x, y, color, strength) => {
      const joints = jointsOf(type, rot);
      PIECES[type].states[rot].forEach(([cx, cy], i) => put(pool(`g${joints[i]}`, () => geo(joints[i]), () => glass, 24, false), X(x + cx), Y(y + cy) + oy, -0.02, 0.98, color, strength));
    };
    if (tip) glow(tip.type, tip.rot, tip.x, tip.y, '#ffffff', 0);
    const a = f.active;
    if (a) {
      if (!pos || pos.serial !== f.serial) pos = { serial: f.serial, x: a.x, y: a.y };
      const k = quiet ? 1 : 1 - Math.exp(-dt * 48);
      pos.x += (a.x - pos.x) * k;
      pos.y += (a.y - pos.y) * k;
      if (ghost && !tip) {
        const y = f.ghostY();
        if (y !== a.y) glow(a.type, a.rot, a.x, y, CANDY[TYPES.indexOf(a.type) + 1], 0.35);
      }
      const grounded = f.grounded();
      piece(a.type, a.rot, X(pos.x), Y(pos.y) + oy, { lighten: grounded ? clamp(a.timer * 0.5, 0, 0.3) : 0 });
    }
    for (const t of trails) put(pool('trail', () => new THREE.PlaneGeometry(1, 1), () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false }), 12, false), t.x, t.y, 0.1, [0.9 * Math.min(1, t.t * 7), t.h, 1], t.color, 0.5);
    trails = trails.filter((t) => (t.t -= dt) > 0);

    if (f.hold) shown(f.hold, -side.x, side.top, side.scale, { lighten: f.holdUsed ? 0.55 : 0 });
    f.queue.slice(0, preview).forEach((type, i) => shown(type, side.x, side.top - i * side.step - (i ? 0.35 : 0), side.scale * (i ? 0.88 : 1.08)));
    // Garbage on its way stacks up beside the shelf post.
    const rows = f.pending.reduce((s, e) => s + e.n, 0);
    for (let i = 0; i < Math.min(rows, 20); i++) put(pool('meter', () => new THREE.RoundedBoxGeometry(0.42, 0.84, 0.5, 3, 0.12), () => candy, 20, true), -5.28, i, 0.62 + (quiet ? 0 : Math.max(0, Math.sin(time * 7 - i * 0.5)) * 0.12), 1, '#ea2a1c');

    for (const p of pools.values()) {
      p.mesh.count = p.n;
      p.mesh.instanceMatrix.needsUpdate = true;
      p.mesh.instanceColor.needsUpdate = true;
      p.n = 0;
    }
    chips.update(dt);
    figure.update(dt);
  }

  return {
    stage, figure, setView, draw,
    get wide() { return wide; },
    /** Pixel frame of the shelf opening. */
    frame() {
      const [l, t] = toScreen(stage, new THREE.Vector3(-5, 19.5, 0.4));
      const [r, b] = toScreen(stage, new THREE.Vector3(5, -0.5, 0.4));
      return { l, t, r, b, cell: (r - l) / COLS };
    },
    project: (c, r) => toScreen(stage, new THREE.Vector3(X(c), Y(r), 0.4)),
    cleared(info) {
      const shift = Array(ROWS).fill(0);
      for (let old = 0; old < ROWS; old++) {
        if (info.rows.includes(old)) continue;
        const drop = info.rows.filter((r) => r > old).length;
        shift[old + drop] = drop;
      }
      fx = { rows: info.rows, full: info.full, shift, t: 0 };
      flash = [];
      for (const r of info.rows) for (let c = 0; c < COLS; c++) chips.burst(new THREE.Vector3(X(c), Y(r), 0.6), CANDY[typeOf(info.full[r][c])], info.n > 2 ? 3 : 2, { size: 0.24, speed: 3.5, up: 5, life: 0.75, gravity: 20 });
    },
    locked(p) { flash = PIECES[p.type].states[p.rot].map(([x, y]) => ({ r: p.y + y, c: p.x + x, t: 0.16 })); },
    dropped({ from, to, piece: p }) {
      if (quiet) return;
      shake = 1;
      const cells = PIECES[p.type].states[p.rot];
      for (const x of new Set(cells.map(([a]) => a))) {
        const top = Math.max(HIDDEN_ROWS, from + Math.min(...cells.filter(([a]) => a === x).map(([, b]) => b)));
        const end = to + Math.min(...cells.filter(([a]) => a === x).map(([, b]) => b));
        if (end > top) trails.push({ x: X(p.x + x), y: (Y(top) + Y(end)) / 2, h: end - top, t: 0.16, color: CANDY[TYPES.indexOf(p.type) + 1] });
      }
    },
    garbage() { fx = null; flash = []; if (!quiet) shake = 1.4; },
    party() { for (let i = 0; i < 14; i++) chips.burst(new THREE.Vector3((Math.random() - 0.5) * 10, 8 + Math.random() * 10, 1), CANDY[1 + (i % 7)], 6, { size: 0.32, speed: 5, up: 8, life: 1.6, gravity: 14 }); },
    reset() { fx = null; trails = []; flash = []; pos = null; chips.clear(); shake = 0; },
    destroy() { geos.forEach((g) => g.dispose()); stage.destroy(); },
  };
}
