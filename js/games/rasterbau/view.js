// Rasterbau picture: walnut board, painted wooden cubes, a crane rope and the little builder.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { fitView, toScreen, makeFigure, makeChips, grain, ICONS, calm, clamp } from '../spielzeug/kit.js';
import { SHAPES, HOLE, COLORS, col, ice, bomb, LOCK, KEY, GOLD } from './core.js';

export const FLOOR = '#f2a01c';
export const PAINT = { r: '#e8321f', g: '#0f7f53', b: '#1d5fc0', c: '#fbe9c8', n: '#e2a35c', gold: '#ffc93a', bomb: '#3b2a26', key: '#fff3d6' };
const SIZE = 0.93;
const TALL = 0.8;
const TOP = TALL + 0.02;
const FLOAT = 1.15;
export const cellX = (c) => c - 3.5;
export const cellZ = (r) => r - 3.5;

const EMBLEM = { r: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', g: 'M12 4 21 19.500H3Z', b: 'M5 5h14v14H5Z' };

function decalTexture(key) {
  return canvasTexture(128, 128, (g) => {
    g.translate(64, 64);
    const path = (d, color, size) => {
      g.save();
      g.scale(size / 24, size / 24);
      g.translate(-12, -12);
      g.fillStyle = color;
      g.fill(new Path2D(d), 'evenodd');
      g.restore();
    };
    if (key.startsWith('bomb')) {
      const n = Number(key.slice(4));
      g.fillStyle = n <= 3 ? '#ff4a2b' : '#ffc93a';
      g.beginPath();
      g.arc(0, 0, 50, 0, 7);
      g.fill();
      g.fillStyle = '#2a1510';
      g.font = '800 74px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillText(String(n), 0, 26);
    } else if (key === 'lock') path(ICONS.schloss, '#4a2708', 88);
    else if (key === 'gold') path(ICONS.truhe, '#7a4300', 88);
    else if (key === 'key') path(ICONS.schluessel, '#c2261a', 92);
    else if (key === 'ice1') path(ICONS.eis, 'rgba(255,255,255,.95)', 82);
    else if (key === 'ice2') {
      path(ICONS.eis, '#ffffff', 108);
      g.fillStyle = '#0f5c96';
      g.beginPath();
      g.arc(0, 0, 25, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '800 40px "Bricolage Grotesque", system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('2', 0, 14);
    } else path(EMBLEM[key[1]], 'rgba(20,0,0,.42)', 82);
  });
}

export function createView(host) {
  const stage = createStage(host, { background: FLOOR, fov: 30, exposure: 1, continuous: true, environment: 0.55 });
  const { scene } = stage;
  stage.renderer.toneMapping = THREE.NeutralToneMapping;
  const lights = addLights(scene, { radius: 10, key: 1.95, fill: 0.3, position: [-0.55, 1.5, 0.35], color: 0xfff0d8, fillColor: 0xffd9a0 });
  lights.sun.shadow.radius = 4;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: '#7a3d00', opacity: 0.34 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.72;
  floor.receiveShadow = true;
  scene.add(floor);

  const woodMap = grain(512, 512, 0.55, 3, 40);
  const cubeMap = grain(256, 256, 0.6, 9, 11);
  const paintMap = grain(128, 128, 0.28, 21, 9);
  const wood = (color, map = woodMap) => new THREE.MeshPhysicalMaterial({ color, map, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.45 });

  const boardMesh = new THREE.Mesh(new THREE.RoundedBoxGeometry(9.1, 0.72, 9.1, 5, 0.26), wood('#7d4526'));
  boardMesh.position.y = -0.36;
  boardMesh.receiveShadow = true;
  boardMesh.castShadow = true;
  scene.add(boardMesh);

  const quiet = calm();
  const q0 = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const tint = new THREE.Color();
  const white = new THREE.Color('#ffffff');
  const euler = new THREE.Euler();

  function pool(geometry, material, max, shadow = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, max);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.setColorAt(0, white);
    mesh.count = 0;
    scene.add(mesh);
    return {
      mesh, n: 0,
      add(x, y, z, scale, color, lighten = 0, q = q0) {
        if (this.n >= max) return;
        m4.compose(v3.set(x, y, z), q, typeof scale === 'number' ? s3.setScalar(scale) : s3.set(...scale));
        mesh.setMatrixAt(this.n, m4);
        mesh.setColorAt(this.n, lighten ? tint.set(color).lerp(white, lighten) : tint.set(color));
        this.n++;
      },
      end() {
        mesh.count = this.n;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        this.n = 0;
      },
    };
  }
  const cubeGeo = new THREE.RoundedBoxGeometry(SIZE, TALL, SIZE, 4, 0.13);
  const tiles = pool(new THREE.RoundedBoxGeometry(0.94, 0.1, 0.94, 2, 0.045), wood('#ffffff', cubeMap), 64, false);
  const painted = pool(cubeGeo, new THREE.MeshPhysicalMaterial({ map: paintMap, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 }), 330);
  const natural = pool(cubeGeo, new THREE.MeshPhysicalMaterial({ map: cubeMap, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.35 }), 330);
  const frost = pool(new THREE.RoundedBoxGeometry(1.0, 0.94, 1.0, 3, 0.1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.62, depthWrite: false }), 70, false);
  const ghost = pool(new THREE.RoundedBoxGeometry(0.9, 0.12, 0.9, 2, 0.05), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false }), 40, false);
  const decalGeo = new THREE.PlaneGeometry(0.8, 0.8);
  decalGeo.rotateX(-Math.PI / 2);
  const decals = new Map();
  function decal(key, x, y, z, scale = 1, q = q0) {
    let d = decals.get(key);
    if (!d) {
      d = pool(decalGeo, new THREE.MeshBasicMaterial({ map: decalTexture(key), transparent: true, depthWrite: false, toneMapped: false }), 90, false);
      d.mesh.receiveShadow = false;
      d.mesh.renderOrder = 3;
      decals.set(key, d);
    }
    d.add(x, y, z, scale, '#ffffff', 0, q);
  }
  const chips = makeChips(scene, new THREE.RoundedBoxGeometry(1, 1, 1, 2, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 170);

  /* The crane: main rope, ring and four strands */
  const rope = new THREE.Group();
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#f3dfb8', roughness: 0.8 });
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 30, 8), ropeMat);
  main.position.y = 15.1;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 10, 22), new THREE.MeshStandardMaterial({ color: '#d8dbe0', metalness: 0.9, roughness: 0.25 }));
  const strands = Array.from({ length: 4 }, () => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 6), ropeMat);
    s.castShadow = true;
    rope.add(s);
    return s;
  });
  rope.add(main, ring);
  rope.visible = false;
  scene.add(rope);
  const UP = new THREE.Vector3(0, 1, 0);
  const ropeDir = new THREE.Vector3(0, 1, 0);

  const figure = makeFigure({ body: '#1f5cb8', extra: 'helm', extraColor: '#ee3d24', legs: false });
  scene.add(figure.group);

  /* Tray */
  const trayMesh = new THREE.Mesh(new THREE.RoundedBoxGeometry(1, 0.3, 1, 4, 0.12), wood('#9a5a30'));
  trayMesh.receiveShadow = true;
  trayMesh.castShadow = true;
  scene.add(trayMesh);
  let slots = [];
  let trayBox = null;
  let wide = true;

  function layoutTray(n) {
    let cols;
    let w;
    let h;
    let x0;
    let z0;
    if (wide) {
      cols = n <= 3 ? 1 : n <= 10 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      w = cols === 1 ? 3.6 : cols * 2.5;
      h = 9.1;
      x0 = 5.0;
      z0 = -4.55;
      slots = Array.from({ length: n }, (_, i) => ({ x: x0 + 0.2 + (i % cols + 0.5) * ((w - 0.4) / cols), z: z0 + (Math.floor(i / cols) + 0.5) * (h / rows), w: (w - 0.4) / cols, h: h / rows }));
    } else {
      cols = n <= 3 ? 3 : n <= 8 ? 4 : 5;
      const rows = Math.ceil(n / cols);
      w = 9.1;
      h = rows === 1 ? 3.3 : rows * 2.15;
      x0 = -4.55;
      z0 = 4.95;
      slots = Array.from({ length: n }, (_, i) => ({ x: x0 + 0.2 + (i % cols + 0.5) * ((w - 0.4) / cols), z: z0 + (Math.floor(i / cols) + 0.5) * (h / rows), w: (w - 0.4) / cols, h: h / rows }));
    }
    trayBox = { x0, z0, w, h };
    trayMesh.scale.set(w, 1, h);
    trayMesh.position.set(x0 + w / 2, -0.52, z0 + h / 2);
  }
  const slotScale = (i, shape) => Math.min(0.64, (slots[i].w - 0.4) / shape.w, (slots[i].h - 0.35) / shape.h);

  /** screen: 'start' (board and builder) or 'play' (with tray). inset in px. */
  function setView(screen, isWide, trayCount, inset) {
    wide = isWide;
    layoutTray(trayCount);
    trayMesh.visible = screen === 'play';
    const p = [];
    const box = (x0, x1, z0, z1, y = 0.6) => p.push(new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y, z0), new THREE.Vector3(x0, -0.7, z1), new THREE.Vector3(x1, -0.7, z1), new THREE.Vector3(x0, y, z1), new THREE.Vector3(x1, y, z1));
    box(-4.6, 4.6, -4.6, 4.6);
    let dir;
    const g = figure.group;
    if (screen === 'start') {
      dir = new THREE.Vector3(isWide ? 0.32 : 0.2, 1, isWide ? 0.95 : 0.85);
      g.position.set(isWide ? -6.4 : 3.5, -0.72, isWide ? 1.8 : -6);
      g.scale.setScalar(isWide ? 1.2 : 1.05);
      if (isWide) p.push(new THREE.Vector3(-7.4, 0, 2), new THREE.Vector3(-6.4, 3.2, 1.8));
      else p.push(new THREE.Vector3(3.5, 2.6, -6));
    } else {
      dir = new THREE.Vector3(0, 1, isWide ? 0.42 : 0.36);
      box(trayBox.x0, trayBox.x0 + trayBox.w, trayBox.z0, trayBox.z0 + trayBox.h, 0.3);
      g.position.set(isWide ? -6 : 3.1, -0.4, isWide ? 3.2 : -5.5);
      g.scale.setScalar(isWide ? 1.1 : 0.85);
      if (isWide) p.push(new THREE.Vector3(-6.8, 0, 3));
      else p.push(new THREE.Vector3(3, 1.8, -6.2));
    }
    // Seen from above he leans back a little, so his face shows.
    figure.look(isWide ? 0.5 : -0.35, 0);
    g.rotation.set(screen === 'start' ? -0.35 : -0.95, isWide ? 0.3 : -0.2, 0);
    ropeDir.set(0, 1, screen === 'start' ? -0.25 : -2.6).normalize();
    main.quaternion.setFromUnitVectors(UP, ropeDir);
    fitView(stage, p, dir, inset);
  }

  /* Pointer: where does the finger point to on a horizontal plane? */
  const plane = new THREE.Plane(UP.clone(), 0);
  const ray = new THREE.Raycaster();
  function onPlane(px, py, y) {
    const w = host.clientWidth;
    const h = host.clientHeight;
    ray.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, 1 - (py / h) * 2), stage.camera);
    plane.constant = -y;
    return ray.ray.intersectPlane(plane, new THREE.Vector3()) || new THREE.Vector3(99, 0, 99);
  }
  const project = (x, y, z) => toScreen(stage, new THREE.Vector3(x, y, z));
  const cellPx = () => Math.abs(project(0.5, TALL, 0)[0] - project(-0.5, TALL, 0)[0]);

  function slotAt(px, py) {
    const p = onPlane(px, py, 0);
    let best = -1;
    slots.forEach((s, i) => { if (Math.abs(p.x - s.x) <= s.w / 2 + 0.1 && Math.abs(p.z - s.z) <= s.h / 2 + 0.35) best = i; });
    return best;
  }

  /* ---- Animations of cells ---- */
  const settle = new Map(); // cell -> { t, from }
  const flying = []; // cleared cubes
  let shake = 0;
  let time = 0;

  const paintOf = (v) => (v & GOLD ? PAINT.gold : v & KEY ? PAINT.key : bomb(v) ? PAINT.bomb : PAINT[COLORS[col(v)]]);
  const isWood = (v) => !(v & (GOLD | KEY)) && !bomb(v) && col(v) >= 4;

  function cube(v, x, y, z, scale, { q = q0, lighten = 0, emblems = false } = {}) {
    (isWood(v) ? natural : painted).add(x, y + (TALL / 2) * scale, z, scale, paintOf(v), lighten, q);
    const key = v & LOCK ? 'lock' : v & GOLD ? 'gold' : v & KEY ? 'key' : bomb(v) ? `bomb${bomb(v)}` : emblems && col(v) <= 3 && !ice(v) ? `e${COLORS[col(v)]}` : '';
    if (key) decal(key, x, y + TOP * scale, z, scale, q);
    if (ice(v)) {
      frost.add(x, y + 0.44 * scale, z, ice(v) === 2 ? scale * 1.02 : scale * 0.98, ice(v) === 2 ? '#a9dcff' : '#d8f0ff');
      decal(ice(v) === 2 ? 'ice2' : 'ice1', x, y + 0.95 * scale, z, scale, q);
    }
  }

  /**
   * One picture. model: { board, tray: [{ p, used }], drag, target, selected, wouldClear:Set, emblems, hint, plan }
   * drag: { i, p, x, y, z, tilt } in world units, target: { r, c }, hint: { p, r, c }
   */
  function draw(model, dt) {
    time += dt;
    const { board } = model;
    for (let i = 0; i < 64; i++) {
      const v = board[i];
      if (v === HOLE) continue;
      const r = i >> 3;
      const c = i & 7;
      const lit = model.wouldClear?.has(i);
      tiles.add(cellX(c), 0.0, cellZ(r), 1, lit ? '#ffe9a8' : (r + c) % 2 ? '#e0a868' : '#d79a57');
      if (v > 0) {
        let y = 0.05;
        const s = settle.get(i);
        if (s) {
          s.t += dt;
          const k = clamp(s.t / 0.16, 0, 1);
          y += k < 1 ? s.from * (1 - k * k) : quiet ? 0 : Math.max(0, Math.sin((s.t - 0.16) * 24) * 0.09 * Math.exp(-(s.t - 0.16) * 12));
          if (s.t > 0.5) settle.delete(i);
        }
        if (lit) y += quiet ? 0.1 : 0.1 + Math.sin(time * 9 + r + c) * 0.04;
        if (bomb(v) && bomb(v) <= 3 && !quiet) y += Math.max(0, Math.sin(time * 14)) * 0.07;
        cube(v, cellX(c), y, cellZ(r), 1, { lighten: lit ? 0.25 : 0, emblems: model.emblems });
      }
    }
    for (let k = flying.length - 1; k >= 0; k--) {
      const f = flying[k];
      f.t += dt;
      if (f.t < 0) { cube(f.v, f.x, 0.05, f.z, 1, { emblems: model.emblems, lighten: 0.4 }); continue; }
      const life = 0.42;
      if (f.t > life) { flying.splice(k, 1); continue; }
      if (!f.done) { f.done = true; chips.burst(new THREE.Vector3(f.x, 0.6, f.z), paintOf(f.v), 3, { size: 0.17, floor: -0.6 }); }
      const u = f.t / life;
      q.setFromEuler(euler.set(u * 3 * f.spin, u * 2, 0));
      cube(f.v, f.x, 0.05 + Math.sin(u * Math.PI * 0.75) * 1.5, f.z, 1 - u * u, { q, lighten: 0.3 * (1 - u) });
    }
    const pieceCells = (p, x, y, z, scale, options) => {
      const shape = SHAPES[p.s];
      shape.cells.forEach(([r, c], k) => {
        const v = p.c | (k === 0 && p.b ? p.b << 8 : 0);
        cube(v, x + (c - (shape.w - 1) / 2) * scale, y, z + (r - (shape.h - 1) / 2) * scale, scale, options);
      });
    };
    if (trayMesh.visible) model.tray.forEach((t, i) => {
      if (!t || t.used || model.drag?.i === i || !slots[i]) return;
      const chosen = model.selected === i;
      t.show = Math.min(1, (t.show ?? 0) + dt * 5);
      const scale = slotScale(i, SHAPES[t.p.s]) * (chosen ? 1.1 : 1) * (1 - (1 - t.show) ** 3);
      pieceCells(t.p, slots[i].x, -0.36 + (chosen ? 0.35 + (quiet ? 0 : Math.sin(time * 6) * 0.05) : 0), slots[i].z, Math.max(0.01, scale), { emblems: model.emblems, lighten: t.dull ? 0.45 : 0 });
    });
    const showGhost = (p, r, c, y, color) => {
      for (const [dr, dc] of SHAPES[p.s].cells) ghost.add(cellX(c + dc), y, cellZ(r + dr), 1, color ?? PAINT[COLORS[p.c]], color ? 0 : 0.15);
    };
    if (model.hint) showGhost(model.hint.p, model.hint.r, model.hint.c, 0.14 + (quiet ? 0 : Math.sin(time * 5) * 0.03), '#ffffff');
    const d = model.drag;
    rope.visible = Boolean(d);
    if (d) {
      if (model.target) showGhost(d.p, model.target.r, model.target.c, 0.12);
      const shape = SHAPES[d.p.s];
      const scale = d.scale ?? 1;
      pieceCells(d.p, d.x, d.y, d.z, scale, { emblems: model.emblems });
      ring.position.set(d.x + (d.sx || 0), d.y + 2.5, d.z + (d.sz || 0));
      // Leans away from the camera, so it runs straight up the screen.
      main.position.copy(ring.position).addScaledVector(ropeDir, 15.15);
      const hw = (shape.w / 2 - 0.3) * scale;
      const hh = (shape.h / 2 - 0.3) * scale;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], k) => {
        const from = v3.set(d.x + a * hw, d.y + TALL * scale, d.z + b * hh).clone();
        const to = ring.position;
        const len = from.distanceTo(to);
        strands[k].position.copy(from).lerp(to, 0.5);
        strands[k].scale.set(1, len, 1);
        strands[k].quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
      });
    }
    [tiles, painted, natural, frost, ghost, ...decals.values()].forEach((p) => p.end());
    chips.update(dt);
    figure.update(dt);
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 1.6);
      boardMesh.position.x = Math.sin(time * 60) * shake * 0.12;
    } else boardMesh.position.x = 0;
  }
  const q = new THREE.Quaternion();

  return {
    stage, figure, FLOAT, setView, onPlane, project, slotAt, cellPx, draw,
    get slots() { return slots; },
    slotScale,
    landed(cells, from) { cells.forEach((i) => settle.set(i, { t: 0, from })); },
    clear(gone, r, c) {
      for (const [i, v] of gone) flying.push({ v, x: cellX(i & 7), z: cellZ(i >> 3), t: quiet ? 0 : -(Math.abs((i >> 3) - r) + Math.abs((i & 7) - c)) * 0.028, spin: Math.random() < 0.5 ? -1 : 1 });
    },
    crack(i) { chips.burst(new THREE.Vector3(cellX(i & 7), 0.9, cellZ(i >> 3)), '#dff3ff', 8, { size: 0.16, floor: -0.6 }); },
    open(i) { chips.burst(new THREE.Vector3(cellX(i & 7), 0.9, cellZ(i >> 3)), '#ffd75a', 6, { size: 0.13, floor: -0.6 }); },
    boom(i) { chips.burst(new THREE.Vector3(cellX(i & 7), 0.8, cellZ(i >> 3)), '#3b2a26', 26, { size: 0.26, speed: 8, up: 9, life: 1.2, floor: -0.6 }); if (!quiet) shake = 1; },
    party() { for (let k = 0; k < 16; k++) chips.burst(new THREE.Vector3((Math.random() - 0.5) * 8, 1, (Math.random() - 0.5) * 8), Object.values(PAINT)[k % 5], 6, { size: 0.24, speed: 5, up: 10, life: 1.5, floor: -0.6 }); },
    reset() { settle.clear(); flying.length = 0; chips.clear(); shake = 0; },
    repaint() { for (const [key, d] of decals) if (key.startsWith('bomb') || key === 'ice2') { d.mesh.material.map.dispose(); d.mesh.material.map = decalTexture(key); d.mesh.material.needsUpdate = true; } },
    destroy() { stage.destroy(); },
  };
}
