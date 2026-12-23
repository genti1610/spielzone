// Draws a running snake game as a wooden toy garden: Three.js, slightly tilted camera, one instanced
// draw call per kind of toy. Reads the state of sim.js (or a snapshot of it) and never changes it.
import { THREE, createStage, canvasTexture } from '../three-kit.js';
import { DIRS, ICE, BELT } from './sim.js';
import { MODELS, WALLS, THEMES } from './models.js';

export const TINTS = ['#d8291f', '#f6b81c', '#2f5fae', '#8b2f8f', '#e8711c', '#2f7a3d'];
export const THEME_IDS = Object.keys(THEMES);
/** Snake paints: [band, stripe]. The first eight double as the seat colours online. */
export const PAINTS = [
  { id: 'blau', name: 'Kornblume', a: '#2c5cb8', b: '#fff3d9' },
  { id: 'rot', name: 'Kirsche', a: '#c22d20', b: '#ffd9b0' },
  { id: 'gelb', name: 'Sonne', a: '#f2ac17', b: '#8c3f24' },
  { id: 'gruen', name: 'Tanne', a: '#17703a', b: '#f3c98f' },
  { id: 'pflaume', name: 'Pflaume', a: '#7c2a78', b: '#f7c5d8' },
  { id: 'orange', name: 'Möhre', a: '#e5611a', b: '#ffe9b8' },
  { id: 'rahm', name: 'Rahm', a: '#fff3d9', b: '#c22d20' },
  { id: 'holz', name: 'Nussbaum', a: '#5f321c', b: '#e9b36c' },
  { id: 'bunt', name: 'Regenbogen', a: null, b: null },
];
const RAINBOW = ['#c22d20', '#e5711a', '#f2b717', '#3f8f3a', '#2c5cb8', '#7c2a78'];

const FOV = 24;
const TILT = 0.52; // radians away from straight down
const TAU = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => x * x * (3 - 2 * x);

export function createScene(container) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const stage = createStage(container, { background: '#8fc247', fov: FOV, continuous: true, environment: 0.22, maxDpr: coarse ? 1.75 : 2 });
  const { scene, camera, renderer } = stage;
  renderer.toneMapping = THREE.NoToneMapping;
  stage.canvas.style.borderRadius = '0';

  const hemi = new THREE.HemisphereLight('#ffffff', '#b9c98a', 1.12);
  const sun = new THREE.DirectionalLight('#fff0cf', 1.95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  const lamps = [0, 1].map(() => {
    const l = new THREE.PointLight('#ffd48a', 0, 7.5, 1.1);
    scene.add(l);
    return l;
  });
  scene.add(hemi, sun, sun.target);

  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  // a hint of wood grain under the paint, from the model's own coordinates
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWood;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWood;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat wood = sin(vWood.y * 46.0 + sin(vWood.x * 7.0 + vWood.z * 5.0) * 2.2) * 0.5 + sin(vWood.y * 19.0 + vWood.x * 3.0) * 0.5;\ndiffuseColor.rgb *= 1.0 + wood * 0.05;');
  };
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const color = new THREE.Color();

  /** An instanced toy: begin(), put(...), end() every frame. Grows when it runs out of room. */
  function pool(build, size, { cast = true, receive = false, material = paint } = {}) {
    const geometry = build();
    let mesh;
    const make = (n, old) => {
      mesh = new THREE.InstancedMesh(geometry, material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.frustumCulled = false;
      if (old) {
        mesh.instanceMatrix.array.set(old.instanceMatrix.array);
        mesh.instanceColor.array.set(old.instanceColor.array);
        scene.remove(old);
        old.dispose();
      }
      scene.add(mesh);
    };
    make(size);
    const p = {
      count: 0,
      begin() { p.count = 0; },
      put(x, y, z, s = 1, tint = null, ry = 0, rx = 0, rz = 0) {
        if (p.count >= mesh.instanceMatrix.count) make(p.count * 2, mesh);
        if (Array.isArray(s)) scl.set(s[0], s[1], s[2]);
        else scl.setScalar(s);
        matrix.compose(pos.set(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ')), scl).toArray(mesh.instanceMatrix.array, p.count * 16);
        if (tint) color.set(tint).toArray(mesh.instanceColor.array, p.count * 3);
        else mesh.instanceColor.array.fill(1, p.count * 3, p.count * 3 + 3);
        p.count++;
      },
      end() {
        mesh.count = p.count;
        mesh.visible = p.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      },
      dispose() {
        scene.remove(mesh);
        geometry.dispose();
        mesh.dispose();
      },
    };
    return p;
  }

  const big = { bead: 500, thread: 40, eye: 16, pupil: 16, lid: 16, apple: 24, chip: 220, chevron: 60, leafmark: 60, star: 16, stone: 20 };
  const flat = new Set(['chevron', 'leafmark']);
  // Pools are created on first use, so a level only pays for the toys it shows.
  const pools = {};
  const P = (name) => (pools[name] ||= pool(MODELS[name], big[name] || 8, { cast: !flat.has(name) }));

  let sim = null;
  let theme = null;
  let themeId = '';
  let cols = 1;
  let rows = 1;
  let wallPool = null;
  let wallVersion = -1;
  const statics = []; // ground, rail, scenery
  let time = 0;
  let dark = 0;
  let shakeK = 0;
  let insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let opts = { paints: [PAINTS[0]], me: 0 };
  let rise = new Map(); // wall cell -> age
  let chips = [];
  let bulges = []; // per snake: list of distances behind the head
  let headings = [];
  let crashAge = [];
  let floorCells = [];
  const X = (x) => x - (cols - 1) / 2;
  const Z = (y) => y - (rows - 1) / 2;

  const drop = (o) => {
    scene.remove(o);
    o.geometry?.dispose();
    if (o.material && o.material !== paint) {
      o.material.map?.dispose();
      o.material.dispose();
    }
    o.dispose?.();
  };

  function groundTexture() {
    const S = cols > 26 ? 48 : 72;
    return canvasTexture(cols * S, rows * S, (g, w, h) => {
      const rnd = (n) => Math.random() * n;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const f = sim.floor?.[y * cols + x] || 0;
          g.fillStyle = f === ICE ? ((x + y) % 2 ? '#b9dde3' : '#a8d3dc') : f >= BELT ? '#5b3a26' : (x + y) % 2 ? theme.b : theme.a;
          g.fillRect(x * S, y * S, S, S);
        }
      }
      // brush strokes: everything here is painted by hand
      for (let i = 0; i < cols * rows * 5; i++) {
        const x = rnd(w);
        const y = rnd(h);
        if ((sim.floor?.[Math.floor(y / S) * cols + Math.floor(x / S)] || 0) !== 0) continue;
        g.strokeStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(70,40,10,.045)';
        g.lineWidth = 1 + rnd(3);
        g.beginPath();
        g.moveTo(x, y);
        if (themeId === 'werkstatt') g.lineTo(x + S * (0.4 + rnd(0.8)), y + rnd(3));
        else g.quadraticCurveTo(x + rnd(5), y - S * 0.12, x + rnd(12) - 6, y - S * (0.1 + rnd(0.18)));
        g.stroke();
      }
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const f = sim.floor?.[y * cols + x] || 0;
          if (f === ICE) {
            g.strokeStyle = 'rgba(255,255,255,.75)';
            g.lineWidth = S * 0.05;
            g.lineCap = 'round';
            g.beginPath();
            const o = ((x * 7 + y * 13) % 5) * S * 0.07;
            g.moveTo(x * S + S * 0.2 + o, y * S + S * 0.62);
            g.lineTo(x * S + S * 0.48 + o, y * S + S * 0.3);
            g.stroke();
          } else if (f >= BELT) {
            const across = f - BELT > 1;
            g.fillStyle = '#c23a24';
            if (across) {
              g.fillRect(x * S, y * S, S * 0.1, S);
              g.fillRect(x * S + S * 0.9, y * S, S * 0.1, S);
            } else {
              g.fillRect(x * S, y * S, S, S * 0.1);
              g.fillRect(x * S, y * S + S * 0.9, S, S * 0.1);
            }
          }
        }
      }
    });
  }

  function buildStatics() {
    statics.splice(0).forEach(drop);
    wallPool?.dispose();
    theme = THEMES[themeId];
    wallPool = pool(WALLS[themeId], 40, { receive: true });
    wallVersion = -1;
    scene.background.set(theme.ground);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(cols, rows), new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.8 }));
    board.rotation.x = -Math.PI / 2;
    board.position.y = 0.004;
    board.receiveShadow = true;
    const around = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 0.95 }));
    around.rotation.x = -Math.PI / 2;
    around.position.y = -0.03;
    around.receiveShadow = true;
    scene.add(board, around);
    statics.push(board, around);

    const w = cols / 2;
    const h = rows / 2;
    const add = (build, list, receive = true) => {
      const mesh = new THREE.InstancedMesh(build(), paint, list.length);
      list.forEach(([x, y, z, s, ry, tint], i) => {
        matrix.compose(pos.set(x, y, z), quat.setFromEuler(euler.set(0, ry || 0, 0)), Array.isArray(s) ? scl.set(...s) : scl.setScalar(s || 1));
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.set(tint || '#ffffff'));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = receive;
      mesh.frustumCulled = false;
      scene.add(mesh);
      statics.push(mesh);
    };
    if (sim.wrap) {
      // open edges: single posts with gaps you can slip through
      const posts = [];
      for (let x = 0; x <= cols; x += 1) if (x % 2 === 0 || x === cols) posts.push([x - w, 0.12, -h - 0.12], [x - w, 0.12, h + 0.12]);
      for (let y = 1; y < rows; y += 1) if (y % 2 === 0) posts.push([-w - 0.12, 0.12, y - h], [w + 0.12, 0.12, y - h]);
      add(MODELS.post, posts.map((p) => [...p, 1, 0, theme.rail]));
    } else {
      add(MODELS.rail, [
        [0, 0.12, -h - 0.22, [cols + 0.88, 1, 1], 0, theme.rail], [0, 0.12, h + 0.22, [cols + 0.88, 1, 1], 0, theme.rail],
        [-w - 0.22, 0.12, 0, [rows, 1, 1], Math.PI / 2, theme.rail], [w + 0.22, 0.12, 0, [rows, 1, 1], Math.PI / 2, theme.rail],
      ]);
      add(MODELS.knob, [[-w - 0.22, 0.38, -h - 0.22], [w + 0.22, 0.38, -h - 0.22], [-w - 0.22, 0.38, h + 0.22], [w + 0.22, 0.38, h + 0.22]].map((p) => [...p, 1, 0, '#f6b81c']));
    }
    // scenery: seeded per theme and size, never in front of the board
    let seed = cols * 31 + rows * 7 + themeId.length * 101;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [build, n] of theme.props) {
      const list = [];
      for (let i = 0; i < n * 6 && list.length < n * 1.6; i++) {
        const x = (rnd() - 0.5) * (cols + 26);
        const z = (rnd() - 0.5) * (rows + 18);
        const clearFront = z > 0 ? 2.1 : 1.5;
        if (Math.abs(x) < w + 1.3 && Math.abs(z) < h + clearFront) continue;
        if (list.some((o) => Math.hypot(o[0] - x, o[2] - z) < 1.6)) continue;
        list.push([x, -0.03, z, 0.75 + rnd() * 0.5, rnd() * TAU]);
      }
      add(build, list);
    }
    floorCells = [];
    sim.floor?.forEach((f, k) => f >= BELT && floorCells.push([k % cols, Math.floor(k / cols), DIRS[f - BELT]]));
    const reach = Math.hypot(w, h) + 3;
    sun.position.set(-reach * 0.55, reach * 1.5, -reach * 0.35);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: reach * 4 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.color.set(theme.sun);
  }

  /* ---------------- camera ---------------- */

  const base = { x: 0, z: 0, d: 20 };
  const view = { x: 0, z: 0, d: 20, tilt: TILT };
  let want = TILT;
  const probe = new THREE.Vector3();

  function place(c) {
    camera.position.set(c.x, Math.cos(c.tilt) * c.d, c.z + Math.sin(c.tilt) * c.d);
    camera.up.set(0, 1, 0);
    camera.lookAt(c.x, 0, c.z);
    camera.updateMatrixWorld();
  }

  /** Distance and centre so that the whole board fits between the insets. */
  function fit(jump) {
    const W = container.clientWidth || 1;
    const H = container.clientHeight || 1;
    const c = { x: 0, z: 0, d: Math.max(cols, rows) * 2.4, tilt: want };
    const left = (insets.left / W) * 2 - 1;
    const right = 1 - (insets.right / W) * 2;
    const top = 1 - (insets.top / H) * 2;
    const bottom = (insets.bottom / H) * 2 - 1;
    const w = cols / 2 + 0.5;
    const h = rows / 2 + 0.5;
    const corners = [[-w, 0, h], [w, 0, h], [-w, 0.5, -h], [w, 0.5, -h], [-w, 0.5, h], [w, 0.5, h]];
    for (let i = 0; i < 14; i++) {
      place(c);
      const b = [9, -9, 9, -9];
      for (const p of corners) {
        probe.set(...p).project(camera);
        b[0] = Math.min(b[0], probe.x);
        b[1] = Math.max(b[1], probe.x);
        b[2] = Math.min(b[2], probe.y);
        b[3] = Math.max(b[3], probe.y);
      }
      const k = Math.max((b[1] - b[0]) / Math.max(0.2, right - left), (b[3] - b[2]) / Math.max(0.2, top - bottom));
      const tan = Math.tan((FOV * Math.PI) / 360);
      c.x += ((b[0] + b[1]) / 2 - (left + right) / 2) * c.d * tan * camera.aspect;
      c.z -= (((b[2] + b[3]) / 2 - (top + bottom) / 2) * c.d * tan) / Math.cos(c.tilt);
      c.d *= k;
    }
    Object.assign(base, c);
    if (jump) Object.assign(view, c);
  }
  const offResize = stage.onResize(() => sim && fit(true));

  /* ---------------- snakes ---------------- */

  const pt = { x: 0, z: 0, y: 0, dx: 1, dz: 0, s: 1 };

  /** Point `p` cells behind cells[0]; `sharp` 1 = exact grid path (near the head), 0 = rounded corners. */
  function pathPoint(s, p, sharp) {
    const cells = s.cells;
    const at = (i) => cells[i] || s.tail || cells[cells.length - 1];
    const i = Math.max(0, Math.floor(p));
    const f = p - i;
    const b = at(i);
    const a = at(i + 1);
    const straight = Math.abs(a.x + b.dx - b.x) + Math.abs(a.y + b.dy - b.y) === 0 || a === b;
    pt.y = 0;
    pt.s = 1;
    if (!straight) {
      // a well or an open edge: down on one side, up on the other
      const well = sim.portals?.some((w) => w.k === b.y * cols + b.x);
      if (f > 0.5) {
        const u = (1 - f) * 2; // leaving a
        pt.x = X(a.x) + b.dx * u * (well ? 0.95 : 0.8);
        pt.z = Z(a.y) + b.dy * u * (well ? 0.95 : 0.8);
        pt.y = -0.9 * smooth(clamp(u * 1.6 - 0.6));
      } else {
        const u = f * 2; // arriving at b
        pt.x = X(b.x) - b.dx * u * (well ? 0.12 : 0.8);
        pt.z = Z(b.y) - b.dy * u * (well ? 0.12 : 0.8);
        pt.y = -0.9 * smooth(clamp(u * 1.6 - (well ? 0.2 : 0.6)));
      }
      pt.dx = b.dx;
      pt.dz = b.dy;
      return pt;
    }
    pt.x = X(b.x) - b.dx * f;
    pt.z = Z(b.y) - b.dy * f;
    pt.dx = b.dx;
    pt.dz = b.dy;
    if (sharp >= 1) return pt;
    // round the corner next to this point
    const near = f < 0.5 ? i : i + 1;
    const c = at(near);
    const front = at(near - 1);
    if (near > 0 && near < cells.length && (front.dx !== c.dx || front.dy !== c.dy) && Math.abs(c.x + front.dx - front.x) + Math.abs(c.y + front.dy - front.y) === 0) {
      const u = (p - near + 0.5); // 0 = half a cell ahead of the corner, 1 = half a cell behind
      const ax = X(c.x) + front.dx * 0.5;
      const az = Z(c.y) + front.dy * 0.5;
      const bx = X(c.x) - c.dx * 0.5;
      const bz = Z(c.y) - c.dy * 0.5;
      const q0 = (1 - u) ** 2;
      const q1 = 2 * u * (1 - u);
      const q2 = u * u;
      const k = 1 - sharp;
      pt.x = mix(pt.x, q0 * ax + q1 * X(c.x) + q2 * bx, k);
      pt.z = mix(pt.z, q0 * az + q1 * Z(c.y) + q2 * bz, k);
      const tx = front.dx * (1 - u) + c.dx * u;
      const tz = front.dy * (1 - u) + c.dy * u;
      const l = Math.hypot(tx, tz) || 1;
      pt.dx = tx / l;
      pt.dz = tz / l;
    }
    return pt;
  }

  const blockedAt = (x, y) => {
    if (sim.wrap) {
      x = (x + cols) % cols;
      y = (y + rows) % rows;
    } else if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
    const k = y * cols + x;
    if (sim.portals?.some((p) => p.k === k)) return false;
    return sim.walls.has(k) || sim.stones.has(k) || sim.doors?.some((d) => d.k === k && !d.open) || sim.gates?.some((d) => d.k === k && !d.open)
      || sim.poisons.some((p) => p.x === x && p.y === y) || sim.moles?.some((m) => m.k === k && m.state === 2)
      || sim.snakes.some((s) => s.cells.some((c, i) => i < s.cells.length - 1 && c.x === x && c.y === y));
  };

  function drawSnake(s, t, dt) {
    const i = s.index;
    if (!s.cells.length) {
      bulges[i] = [];
      return null;
    }
    const n = s.cells.length;
    const paintJob = opts.paints[i] || PAINTS[i % 8];
    const p0 = s.moved ? 1 - t : 0;
    const pEnd = s.tail ? n - 1 + p0 : n - 1;
    if (s.crash) crashAge[i] = (crashAge[i] || 0) + dt;
    else crashAge[i] = 0;
    const hurt = crashAge[i];
    const list = (bulges[i] ||= []);
    for (let j = list.length - 1; j >= 0; j--) {
      list[j] += dt * 9;
      if (list[j] > pEnd + 1) list.splice(j, 1);
    }
    const beads = P('bead');
    const gap = 0.4;
    const total = Math.floor((pEnd - p0) / gap);
    for (let j = total; j >= 1; j--) {
      const p = p0 + j * gap;
      const cell = Math.round(p);
      const c = s.cells[Math.min(cell, n - 1)];
      pathPoint(s, p, clamp(1 - (p - p0 - 0.3) / 0.9));
      const back = j / Math.max(10, total);
      let size = 1.02 - 0.42 * back ** 1.7;
      let lift = 0;
      for (const b of list) size += 0.42 * Math.max(0, 1 - Math.abs(p - p0 - b) / 0.75);
      if (hurt) lift = Math.max(0, Math.sin(clamp((hurt - j * 0.018) / 0.4) * Math.PI)) * 0.45;
      const hollow = c && !c.solid && sim.flags.has('cheese');
      if (hollow) {
        P('thread').put(pt.x, pt.y + 0.3, pt.z, 1, '#f7d98b');
        continue;
      }
      const band = Math.floor(j / 2) % 3 === 2;
      const tint = c?.stone ? (band ? '#a29c90' : '#c4beb2') : paintJob.a ? (band ? paintJob.b : paintJob.a) : RAINBOW[Math.floor(j / 2) % 6];
      const wiggle = calm ? 0 : Math.sin(time * 5 - j * 0.7) * 0.02;
      beads.put(pt.x - pt.dz * wiggle, pt.y + 0.34 * size + lift, pt.z + pt.dx * wiggle, size * (s.stopped ? 0.96 : 1), tint, -Math.atan2(pt.dz, pt.dx));
    }

    // head
    pathPoint(s, p0, 1);
    let hx = pt.x;
    let hz = pt.z;
    let hy = pt.y;
    const look = s.queue?.length ? s.queue[0] : s.dir;
    const target = -Math.atan2(look.y, look.x);
    let a = headings[i] ?? target;
    let diff = ((target - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    a += diff * (1 - Math.exp(-dt * 26));
    headings[i] = a;
    const fx = Math.cos(a);
    const fz = -Math.sin(a);
    let squash = 1;
    if (hurt) {
      const k = clamp(hurt / 0.45);
      const bump = hurt < 0.09 ? hurt / 0.09 : 1 - k;
      hx += s.crash.x * 0.3 * bump - s.crash.x * 0.22 * smooth(k);
      hz += s.crash.y * 0.3 * bump - s.crash.y * 0.22 * smooth(k);
      squash = 1 - 0.3 * Math.sin(clamp(hurt / 0.3) * Math.PI);
      hy += 0.3 * Math.sin(clamp((hurt - 0.06) / 0.4) * Math.PI);
    }
    const swallow = list.length && list[0] >= 0 ? Math.max(0, ...list.map((b) => 1 - b / 1.2)) : 0;
    const wide = 1 + 0.12 * clamp(swallow);
    // danger one or two cells ahead
    let fear = 0;
    if (!hurt && s.moved !== undefined) {
      const c = s.cells[0];
      if (blockedAt(c.x + look.x, c.y + look.y)) fear = 1;
      else if (blockedAt(c.x + look.x * 2, c.y + look.y * 2)) fear = 0.45;
    }
    s.fear = mix(s.fear || 0, fear, 1 - Math.exp(-dt * 14));
    fear = s.fear;
    const shiver = calm ? 0 : fear > 0.7 ? Math.sin(time * 60) * 0.018 : 0;
    P('head').put(hx - fz * shiver, hy + 0.42, hz + fx * shiver, [squash * wide, wide * (2 - squash), wide], paintJob.a || RAINBOW[0], a);
    // eyes follow the nearest fruit
    let gx = fx;
    let gz = fz;
    let best = 1e9;
    for (const f of sim.foods) {
      const dx = X(f.x) - hx;
      const dz = Z(f.y) - hz;
      const d = dx * dx + dz * dz;
      if (d < best && d > 0.05) {
        best = d;
        gx = dx / Math.sqrt(d);
        gz = dz / Math.sqrt(d);
      }
    }
    if (fear > 0.5) {
      gx = fx;
      gz = fz;
    }
    const blink = !hurt && (time * 0.45 + i * 0.37) % 1 > 0.965;
    for (const side of [-1, 1]) {
      const r = 0.15 + 0.035 * fear;
      const ex = hx + fx * 0.17 - fz * 0.23 * side;
      const ez = hz + fz * 0.17 + fx * 0.23 * side;
      const ey = hy + 0.77 * (squash < 1 ? 1.05 : 1) + 0.03 * fear;
      P('eye').put(ex, ey, ez, blink ? [r, 0.03, r] : r);
      if (hurt) {
        const w = time * 9 + side;
        P('pupil').put(ex + Math.cos(w) * 0.07, ey + 0.1, ez + Math.sin(w) * 0.07 + 0.05, 0.06);
      } else if (!blink) {
        // the camera looks from above, so the pupil sits on the upper half of the eyeball
        P('pupil').put(ex + gx * r * 0.52, ey + r * 0.62, ez + gz * r * 0.52 + 0.03, 0.095 - 0.03 * fear);
      }
      if (!hurt) P('lid').put(ex, ey + 0.02 + 0.05 * fear, ez, [r * 1.12, r * (0.55 - 0.3 * fear), r * 1.12], paintJob.a || RAINBOW[0], a, 0, 0.75 + 0.35 * fear);
    }
    if (!hurt && fear < 0.4 && (time * 0.8 + i * 0.4) % 1.7 < 0.28) {
      const out = Math.sin((((time * 0.8 + i * 0.4) % 1.7) / 0.28) * Math.PI);
      P('tongue').put(hx + fx * 0.45, hy + 0.32, hz + fz * 0.45, [out, 1, 1], null, a);
    }
    if (hurt > 0.12) {
      for (let j = 0; j < 5; j++) {
        const w = time * 4 + (j * TAU) / 5;
        P('star').put(hx + Math.cos(w) * 0.55, hy + 1.15 + Math.sin(w * 2) * 0.06, hz + Math.sin(w) * 0.45, 0.13 * clamp((hurt - 0.12) * 5), null, w, -0.7);
      }
    }
    return { x: hx, y: hy + 0.9, z: hz };
  }

  /* ---------------- everything else ---------------- */

  const glide = (o, t) => (o.movedAt === sim.tick && !sim.hold && Math.abs(o.x - o.px) <= 1 && Math.abs(o.y - o.py) <= 1 ? t : 1);

  /** Colour is never the only sign: one, two or three studs mark what belongs together. */
  const studs = (x, y, z, n) => {
    for (let i = 0; i <= n; i++) P('stud').put(x + (i - n / 2) * 0.2, y, z);
  };

  function drawThings(t) {
    const bob = (o) => (calm ? 0 : Math.sin(time * 3.4 + o.id * 1.7) * 0.05);
    const ping = dark > 0.5 ? Math.max(0, Math.sin(((time % 2.4) / 0.9) * Math.PI)) * (time % 2.4 < 0.9 ? 1 : 0) : 0;
    for (const f of sim.foods) {
      const k = glide(f, t);
      const x = X(mix(f.px, f.x, k));
      const z = Z(mix(f.py, f.y, k));
      if (f.age === undefined) f.age = 0;
      const age = (f.born ??= time);
      const pop = clamp((time - age) / 0.3);
      const s = (0.4 + 0.75 * smooth(pop)) * (f.until && f.until - sim.clock < 2 ? 0.85 + 0.15 * Math.sin(time * 16) : 1);
      P(f.kind || 'apple').put(x, 0.42 + bob(f) + ping * 0.2, z, s * (1 + ping * 0.25), null, Math.sin(time * 1.3 + f.id) * 0.4);
      if (f.locked) P('cage').put(x, 0.36, z, 1, TINTS[f.color]);
    }
    for (const k of sim.keys) P('key').put(X(k.x), 0.48 + bob(k), Z(k.y), 1.35, TINTS[k.color], time * 1.6, -0.5);
    if (sim.level) for (const k of sim.keys) studs(X(k.x), 0.2, Z(k.y) + 0.36, k.color);
    for (const p of sim.poisons) P('poison').put(X(p.x), 0.32, Z(p.y), 1, null, p.id);
    for (const g of sim.goals) P('plate').put(X(g.x), 0.04, Z(g.y));
    for (const b of sim.boxes) {
      const k = glide(b, t);
      P('crate').put(X(mix(b.px ?? b.x, b.x, k)), 0.41, Z(mix(b.py ?? b.y, b.y, k)));
    }
    if (sim.bonus) P('acorn').put(X(sim.bonus.x), 0.46 + bob(sim.bonus), Z(sim.bonus.y), 1.4 + ping * 0.25, null, Math.sin(time * 1.4) * 0.5, -1.0, 0.25);
    for (const w of sim.portals || []) P('well').put(X(w.k % cols), 0.02, Z(Math.floor(w.k / cols)), 1 + (calm ? 0 : Math.sin(time * 3 + w.color) * 0.03), TINTS[w.color], w.color);
    for (const w of sim.portals || []) studs(X(w.k % cols), 0.2, Z(Math.floor(w.k / cols)) + 0.4, w.color);
    for (const d of sim.doors || []) {
      d.shown = mix(d.shown ?? 1, d.open ? 0 : 1, 0.16);
      if (d.shown < 0.04) continue;
      const turn = d.turn ?? (d.turn = blockedAt(d.k % cols, Math.floor(d.k / cols) - 1) && blockedAt(d.k % cols, Math.floor(d.k / cols) + 1) ? Math.PI / 2 : 0);
      P('door').put(X(d.k % cols), 0.46 * d.shown - 0.5 * (1 - d.shown), Z(Math.floor(d.k / cols)), 1, TINTS[d.color], turn);
      studs(X(d.k % cols), 0.92 * d.shown, Z(Math.floor(d.k / cols)) + 0.05, d.color);
    }
    for (const g of sim.gates || []) {
      g.shown = mix(g.shown ?? 1, g.open ? 0 : 1, 0.16);
      if (g.shown < 0.04) continue;
      const turn = g.turn ?? (g.turn = blockedAt(g.k % cols, Math.floor(g.k / cols) - 1) ? Math.PI / 2 : 0);
      P('gate').put(X(g.k % cols), 0.43 * g.shown - 0.5 * (1 - g.shown), Z(Math.floor(g.k / cols)), 1, null, turn);
    }
    for (const m of sim.moles || []) {
      const x = X(m.k % cols);
      const z = Z(Math.floor(m.k / cols));
      const up = (m.shown = mix(m.shown || 0, m.state === 2 ? 1 : 0, 0.28));
      const shake = m.state === 1 ? Math.sin(time * 42) * 0.05 : 0;
      P('hill').put(x + shake, 0.02, z, m.state === 1 ? 1.12 : 1);
      if (up > 0.03) P('mole').put(x, -0.75 + up * 0.95, z, 1, null, Math.sin(time * 3 + m.k) * 0.3);
    }
    for (const m of sim.movers || []) {
      const cells = sim.moverCells(m);
      const k = clamp((sim.tick - m.movedAt + t) / m.every);
      cells.forEach((c, j) => {
        const from = m.from?.[j] ?? c;
        let ax = from % cols;
        let ay = Math.floor(from / cols);
        const bx = c % cols;
        const by = Math.floor(c / cols);
        if (Math.abs(ax - bx) + Math.abs(ay - by) > 1) [ax, ay] = [bx, by];
        const x = X(mix(ax, bx, k));
        const z = Z(mix(ay, by, k));
        const face = (m.face ||= []);
        if (ax !== bx || ay !== by) face[j] = -Math.atan2(by - ay, bx - ax);
        const kind = m.kind === 'zug' && j ? 'wagon' : m.kind;
        const hop = calm ? 0 : kind === 'igel' ? Math.abs(Math.sin(time * 9 + m.id)) * 0.05 : kind === 'ente' ? Math.sin(time * 4 + j) * 0.04 : 0;
        const s = kind === 'ente' && j ? 0.78 : 1;
        P(kind).put(x, (kind === 'ball' ? 0.42 : 0.38 * s) + hop, z, s, kind === 'wagon' ? ['#2f5fae', '#2f7a3d', '#f6b81c'][j % 3] : null, face[j] || 0, 0, kind === 'ball' ? -time * 7 : 0);
      });
    }
    const h = sim.hunter;
    if (h) {
      const k = clamp((sim.tick - h.movedAt + t) / h.every);
      const x = X(mix(h.from % cols, h.k % cols, k));
      const z = Z(mix(Math.floor(h.from / cols), Math.floor(h.k / cols), k));
      const s0 = sim.snakes[0]?.cells[0];
      const aim = s0 ? -Math.atan2(Z(s0.y) - z, X(s0.x) - x) : 0;
      h.face = (h.face ?? aim) + (((aim - (h.face ?? aim) + Math.PI) % TAU + TAU) % TAU - Math.PI) * 0.12;
      const kind = themeId === 'winter' ? 'fuchs' : themeId === 'werkstatt' ? 'blech' : 'dachs';
      const out = h.stun > 0 && sim.tick > 1;
      P(kind).put(x, 0.44 + (out || calm ? 0 : Math.abs(Math.sin(time * 8)) * 0.08), z, 1.12, out ? '#ffd9c2' : null, h.face, out ? Math.sin(time * 14) * 0.12 : 0);
      if (out) for (let j = 0; j < 3; j++) P('star').put(x + Math.cos(time * 5 + j * 2.1) * 0.5, 1.25, z + Math.sin(time * 5 + j * 2.1) * 0.4, 0.13, null, time * 5, -0.7);
    }
    for (const p of sim.pending || []) P('leafmark').put(X(p.k % cols), 0.06, Z(Math.floor(p.k / cols)), 0.75 + 0.25 * Math.sin(time * 9), null);
    for (const [x, y, d] of floorCells) P('chevron').put(X(x) + d.x * (((time * 1.6) % 1) - 0.5) * 0.7, 0.03, Z(y) + d.y * (((time * 1.6) % 1) - 0.5) * 0.7, 0.85, null, -Math.atan2(d.y, d.x));
    for (const k of sim.stones) P('stone').put(X(k % cols), 0.33, Z(Math.floor(k / cols)));
  }

  function drawWalls(dt) {
    let growing = false;
    for (const [k, v] of rise) {
      if (v > 0.45) rise.delete(k);
      else rise.set(k, v + dt);
      growing = true;
    }
    if (wallVersion === sim.wallVersion && !growing) return;
    wallVersion = sim.wallVersion;
    wallPool.begin();
    for (const k of sim.walls) {
      const age = rise.get(k);
      const g = age === undefined ? 1 : clamp(age / 0.3);
      const pop = age === undefined ? 1 : g * (1 + 0.25 * Math.sin(g * Math.PI));
      wallPool.put(X(k % cols), 0.32 * pop, Z(Math.floor(k / cols)), [1, pop, 1], theme.tint ? theme.tint[(k * 7 + (k >> 3)) % theme.tint.length] : null);
    }
    wallPool.end();
  }

  let heads = [];
  /** t: progress of the current step, 0..1 */
  function draw(dt, t) {
    if (!sim) return;
    time += dt;
    for (const p of Object.values(pools)) p.begin();
    drawWalls(dt);
    drawThings(t);
    heads = sim.snakes.map((s) => drawSnake(s, t, dt));
    chips = chips.filter((c) => {
      c.life -= dt;
      c.vy -= 13 * dt;
      c.x += c.vx * dt;
      c.y = Math.max(0.05, c.y + c.vy * dt);
      c.z += c.vz * dt;
      if (c.y <= 0.05) {
        c.vx *= 0.8;
        c.vz *= 0.8;
      }
      return c.life > 0;
    });
    for (const c of chips) P('chip').put(c.x, c.y, c.z, c.s * clamp(c.life * 3), c.color, c.r + time * 6, c.r * 2 + time * 5);
    for (const p of Object.values(pools)) p.end();

    // night: the garden dims, a lantern hangs over the own head
    const mine = heads[opts.me] ? [heads[opts.me]] : [];
    const lights = opts.lantern === 'all' ? heads.filter(Boolean).slice(0, 2) : mine;
    const wantDark = opts.dark && lights.length ? 1 : 0;
    dark = mix(dark, wantDark, 1 - Math.exp(-dt * 3.5));
    hemi.intensity = mix(1.12, 0.07, dark);
    sun.intensity = mix(1.95, 0.05, dark);
    scene.environmentIntensity = mix(0.22, 0.015, dark);
    scene.background.set(theme.ground).lerp(color.set('#16301f'), dark * 0.95);
    lamps.forEach((l, i) => {
      const h = lights[i];
      l.intensity = h ? dark * 26 : 0;
      if (h) l.position.set(h.x, 2.3, h.z);
    });

    const k = 1 - Math.exp(-dt * 5);
    for (const key of ['x', 'z', 'd', 'tilt']) view[key] = mix(view[key], base[key], k);
    shakeK = Math.max(0, shakeK - dt * 2.6);
    place(view);
    if (shakeK > 0 && !calm) {
      camera.position.x += (Math.random() - 0.5) * shakeK * 0.5;
      camera.position.z += (Math.random() - 0.5) * shakeK * 0.5;
    }
  }

  return {
    stage,
    canvas: stage.canvas,
    draw,
    heads: () => heads,
    /** options: { theme, paints: [paint per snake], me, dark, lantern } */
    show(next, options) {
      const sameBoard = sim && next.cols === cols && next.rows === rows && next.floor === sim.floor && options.theme === themeId && next.wrap === sim.wrap;
      sim = next;
      opts = { me: 0, ...options };
      cols = sim.cols;
      rows = sim.rows;
      themeId = options.theme;
      if (!sameBoard) buildStatics();
      wallVersion = -1;
      rise = new Map();
      chips = [];
      bulges = [];
      headings = [];
      crashAge = [];
      fit(!view.ready);
      view.ready = true;
    },
    /** Online: the next snapshot of the same round. */
    update(next) {
      const old = sim;
      sim = next;
      const keep = (list, prev, fields) => list?.forEach((o) => {
        const p = prev?.find((q2) => (o.id !== undefined ? q2.id === o.id : q2.k === o.k));
        if (p) for (const f of fields) o[f] = p[f];
      });
      keep(sim.foods, old?.foods, ['born']);
      keep(sim.moles, old?.moles, ['shown']);
      keep(sim.movers, old?.movers, ['face']);
      sim.snakes.forEach((s, i) => (s.fear = old?.snakes[i]?.fear));
    },
    options: (patch) => Object.assign(opts, patch),
    /** Endless: the garden changes with the stages. */
    setTheme(id) {
      if (id === themeId) return;
      themeId = id;
      buildStatics();
    },
    setInsets(next, tilt = TILT) {
      insets = { top: 0, right: 0, bottom: 0, left: 0, ...next };
      want = tilt;
      if (sim) fit(false);
    },
    jump: () => fit(true),
    wallRise: (x, y) => rise.set(y * cols + x, 0),
    gulp: (i) => (bulges[i] ||= []).push(0),
    shake: (k = 1) => (shakeK = k),
    burst(x, y, tint, n = 12, power = 1) {
      if (calm) n = Math.ceil(n / 3);
      for (let i = 0; i < n && chips.length < 220; i++) {
        const a = Math.random() * TAU;
        const v = (1 + Math.random() * 2.4) * power;
        chips.push({ x: X(x), y: 0.5, z: Z(y), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2.5 + Math.random() * 3.5 * power, r: Math.random() * 6, s: 0.08 + Math.random() * 0.09, color: Array.isArray(tint) ? tint[i % tint.length] : tint, life: 0.6 + Math.random() * 0.5 });
      }
    },
    /** Screen position (CSS pixels inside the container) of a point above cell x, y. */
    project(x, y, h = 0.8) {
      probe.set(X(x), h, Z(y)).project(camera);
      return { x: ((probe.x + 1) / 2) * container.clientWidth, y: ((1 - probe.y) / 2) * container.clientHeight };
    },
    projectPoint(p) {
      probe.set(p.x, p.y + 0.35, p.z).project(camera);
      return { x: ((probe.x + 1) / 2) * container.clientWidth, y: ((1 - probe.y) / 2) * container.clientHeight };
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, view: { ...view }, dark }),
    destroy() {
      offResize();
      for (const p of Object.values(pools)) p.dispose();
      wallPool?.dispose();
      stage.destroy();
    },
  };
}
