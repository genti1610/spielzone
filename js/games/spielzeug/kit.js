// Shared toy-box parts for Rasterbau, Stapelwerk and Signalfolge: wooden figure, wood grain, camera fit, chips, save, symbols.
import { THREE, canvasTexture } from '../three-kit.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const fmt = (n) => Math.round(n).toLocaleString('de-DE');
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loadSave(key, empty) {
  let data = { ...empty };
  try {
    data = { ...empty, ...JSON.parse(localStorage.getItem(key) || '{}') };
  } catch { /* broken or blocked storage: start fresh */ }
  return {
    data,
    write() {
      try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* private mode */ }
    },
  };
}

/** Light wood grain, meant to be multiplied with a colour. strength 0..1 */
export function grain(w, h, strength = 0.5, seed = 7, lines = 26) {
  return canvasTexture(w, h, (g) => {
    const rnd = seeded(seed);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < lines; i++) {
      const y = rnd() * h;
      const amp = 2 + rnd() * h * 0.03;
      const f = (0.6 + rnd() * 1.4) * Math.PI * 2 / w;
      const ph = rnd() * 6;
      g.strokeStyle = `rgba(110,62,20,${(0.05 + rnd() * 0.22) * strength})`;
      g.lineWidth = 0.8 + rnd() * h * 0.022;
      g.beginPath();
      for (let x = -4; x <= w + 4; x += 6) g.lineTo(x, y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph * 2) * amp * 0.3);
      g.stroke();
    }
  });
}

/** Moves the camera along `dir` until `points` fit into the pixel rectangle (insets l, r, t, b) and centres them there. */
export function fitView(stage, points, dir, inset = {}) {
  const { camera, canvas } = stage;
  const box = canvas.parentElement;
  const W = Math.max(1, box.clientWidth);
  const H = Math.max(1, box.clientHeight);
  const { l = 0, r = 0, t = 0, b = 0 } = inset;
  const fw = Math.max(40, W - l - r);
  const fh = Math.max(40, H - t - b);
  const centre = points.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(points.length);
  const d = dir.clone().normalize();
  const v = new THREE.Vector3();
  camera.clearViewOffset();
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  const measure = (dist) => {
    camera.position.copy(centre).addScaledVector(d, dist);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of points) {
      v.copy(p).project(camera);
      if (v.z > 1) return null;
      const x = (v.x * 0.5 + 0.5) * W;
      const y = (0.5 - v.y * 0.5) * H;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0, x1, y0, y1 };
  };
  let lo = 1;
  let hi = 400;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    const m = measure(mid);
    if (m && m.x1 - m.x0 <= fw && m.y1 - m.y0 <= fh) hi = mid;
    else lo = mid;
  }
  const m = measure(hi);
  camera.setViewOffset(W, H, (m.x0 + m.x1) / 2 - (l + fw / 2), (m.y0 + m.y1) / 2 - (t + fh / 2), W, H);
  camera.updateMatrixWorld();
  stage.invalidate();
}

/** World position to pixels inside the stage. */
export function toScreen(stage, p) {
  const v = p.clone().project(stage.camera);
  const box = stage.canvas.parentElement;
  return [(v.x * 0.5 + 0.5) * box.clientWidth, (0.5 - v.y * 0.5) * box.clientHeight];
}

/* ---- The wooden figure from the boxes ---- */

/**
 * Peg doll, about 3 units tall, feet at y = 0, looking towards +z.
 * extra: 'helm' | 'phones' | null, legs: bool
 * pose(name) with idle, cheer, shock, point, push, dance, sad; update(dt) every frame; look(x, y) turns head and eyes.
 */
export function makeFigure({ body = '#2a62b8', skin = '#eec48e', extra = null, extraColor = '#ee4a30', legs = true } = {}) {
  const group = new THREE.Group();
  const mat = (color, rough = 0.45, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.35, clearcoatRoughness: 0.4, ...more });
  const paint = mat(body);
  const wood = mat(skin, 0.55, { map: grain(128, 128, 0.8, 5, 14) });
  const black = mat('#17130f', 0.25);
  const white = mat('#ffffff', 0.25);
  const add = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const lift = legs ? 0.42 : 0;
  const trunk = new THREE.Group();
  trunk.position.y = lift;
  group.add(trunk);
  const profile = [[0, 0], [0.5, 0.0], [0.66, 0.1], [0.7, 0.32], [0.62, 0.75], [0.47, 1.2], [0.36, 1.5], [0.2, 1.6], [0, 1.62]].map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve ? new THREE.SplineCurve(profile).getPoints(26) : profile;
  curve.forEach((p) => { p.x = Math.max(0, p.x); });
  const torso = add(new THREE.LatheGeometry(curve, 28), paint, trunk);
  torso.receiveShadow = true;

  const head = new THREE.Group();
  head.position.y = 2.06;
  trunk.add(head);
  add(new THREE.SphereGeometry(0.58, 28, 20), wood, head);
  const eyes = [-1, 1].map((s) => {
    const eye = add(new THREE.SphereGeometry(0.17, 18, 14), white, head, s * 0.2, 0.08, 0.46);
    eye.scale.z = 0.7;
    const pupil = add(new THREE.SphereGeometry(0.082, 14, 10), black, eye, 0, 0, 0.125);
    pupil.scale.z = 0.8;
    pupil.castShadow = false;
    return { eye, pupil };
  });
  const smile = add(new THREE.TorusGeometry(0.13, 0.026, 8, 18, Math.PI), black, head, 0, -0.16, 0.535);
  smile.rotation.z = Math.PI;
  smile.rotation.x = 0.25;
  const frown = add(new THREE.TorusGeometry(0.1, 0.026, 8, 18, Math.PI), black, head, 0, -0.29, 0.5);
  frown.rotation.x = 0.4;
  const gasp = add(new THREE.SphereGeometry(0.1, 14, 12), mat('#5d1410', 0.5), head, 0, -0.2, 0.53);
  gasp.scale.set(0.85, 1.15, 0.5);

  if (extra === 'helm') {
    const paintHat = mat(extraColor, 0.3);
    const cap = add(new THREE.SphereGeometry(0.64, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.47), paintHat, head, 0, 0.17, -0.02);
    cap.rotation.x = -0.1;
    const brim = add(new THREE.CylinderGeometry(0.7, 0.72, 0.07, 28), paintHat, head, 0, 0.21, 0.05);
    brim.rotation.x = -0.05;
    const ridge = add(new THREE.TorusGeometry(0.62, 0.06, 8, 20, Math.PI), paintHat, head, 0, 0.19, -0.02);
    ridge.rotation.y = Math.PI / 2;
  } else if (extra === 'phones') {
    const paintHat = mat(extraColor, 0.35);
    add(new THREE.TorusGeometry(0.64, 0.06, 10, 26, Math.PI), paintHat, head, 0, 0.05, 0);
    for (const s of [-1, 1]) {
      const cup = add(new THREE.CylinderGeometry(0.2, 0.2, 0.17, 18), paintHat, head, s * 0.61, 0, 0);
      cup.rotation.z = Math.PI / 2;
    }
  }

  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.36, 1.38, 0);
    trunk.add(pivot);
    const sleeve = add(new THREE.CapsuleGeometry(0.11, 0.62, 5, 12), paint, pivot, 0, -0.4, 0);
    sleeve.scale.set(1, 1, 1);
    add(new THREE.SphereGeometry(0.15, 14, 12), wood, pivot, 0, -0.86, 0);
    return pivot;
  });
  const feet = legs ? [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.26, lift + 0.12, 0);
    group.add(pivot);
    add(new THREE.CapsuleGeometry(0.13, 0.26, 4, 10), paint, pivot, 0, -0.22, 0);
    const shoe = add(new THREE.SphereGeometry(0.17, 14, 10), black, pivot, 0, -0.45, 0.07);
    shoe.scale.set(0.95, 0.62, 1.4);
    return pivot;
  }) : [];

  // [left arm z, right arm z, arm x, mouth]
  const POSES = {
    idle: [-0.35, 0.35, 0, 'smile'],
    cheer: [-2.65, 2.65, 0, 'smile'],
    shock: [-2.35, 2.35, -0.5, 'gasp'],
    point: [-0.4, 1.75, -0.2, 'smile'],
    push: [-0.12, 0.12, -1.45, 'gasp'],
    dance: [-1.9, 1.9, 0, 'smile'],
    sad: [-0.12, 0.12, 0, 'frown'],
  };
  let name = 'idle';
  let until = 0;
  let t = Math.random() * 10;
  let hop = 0;
  let blink = 2;
  const now = { l: -0.35, r: 0.35, x: 0, yaw: 0, pitch: 0 };
  const aim = { yaw: 0, pitch: 0 };
  function mouth() {
    const m = POSES[name][3];
    smile.visible = m === 'smile';
    gasp.visible = m === 'gasp';
    frown.visible = m === 'frown';
  }
  mouth();
  const quiet = calm();
  return {
    group,
    base: 'idle',
    pose(next, seconds = 0) {
      name = next;
      until = seconds ? t + seconds : 0;
      if (!seconds) this.base = next;
      if ((next === 'cheer' || next === 'dance') && !quiet) hop = 1;
      mouth();
    },
    look(yaw, pitch = 0) {
      aim.yaw = clamp(yaw, -1.1, 1.1);
      aim.pitch = clamp(pitch, -0.5, 0.7);
    },
    beat(strength = 1) { if (!quiet) hop = strength; },
    update(dt) {
      t += dt;
      if (until && t > until) { until = 0; name = this.base; mouth(); }
      const p = POSES[name];
      const k = 1 - Math.exp(-dt * 13);
      const wave = quiet ? 0 : name === 'cheer' ? Math.sin(t * 13) * 0.22 : name === 'dance' ? Math.sin(t * 6) * 0.5 : Math.sin(t * 2) * 0.05;
      now.l += (p[0] + wave - now.l) * k;
      now.r += (p[1] + (name === 'dance' ? wave : -wave) - now.r) * k;
      now.x += (p[2] - now.x) * k;
      now.yaw += (aim.yaw - now.yaw) * k * 0.6;
      now.pitch += (aim.pitch - now.pitch) * k * 0.6;
      arms[0].rotation.set(now.x, 0, now.l);
      arms[1].rotation.set(now.x, 0, now.r);
      head.rotation.set(now.pitch * 0.7, now.yaw * 0.7, quiet ? 0 : Math.sin(t * 1.3) * 0.04);
      hop = Math.max(0, hop - dt * 2.6);
      const jump = Math.abs(Math.sin(hop * Math.PI)) * 0.42;
      trunk.position.y = lift + jump;
      const breathe = quiet ? 0 : Math.sin(t * 2.4) * 0.012;
      torso.scale.set(1 - breathe, 1 + breathe + jump * 0.08, 1 - breathe);
      feet.forEach((f, i) => { f.position.y = lift + 0.12 + jump; f.rotation.x = jump * (i ? 0.7 : -0.7); });
      blink -= dt;
      if (blink < -0.12) blink = 1.8 + Math.random() * 3.5;
      for (const { eye, pupil } of eyes) {
        eye.scale.y = blink < 0 ? 0.12 : name === 'shock' ? 1.18 : 1;
        pupil.position.x = now.yaw * 0.06;
        pupil.position.y = -now.pitch * 0.08;
      }
    },
  };
}

/** A pool of little solids that fly off and vanish. */
export function makeChips(scene, geometry, material, max = 160) {
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  scene.add(mesh);
  const live = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  mesh.setColorAt(0, c);
  return {
    burst(pos, color, n = 4, { speed = 5, up = 5, size = 0.2, life = 0.8, gravity = 16, floor = -Infinity } = {}) {
      if (calm()) return;
      for (let i = 0; i < n && live.length < max; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        live.push({
          p: pos.clone(), v: new THREE.Vector3(Math.cos(a) * v, up * (0.5 + Math.random()), Math.sin(a) * v), g: gravity, floor,
          r: Math.random() * 6, w: (Math.random() - 0.5) * 16, s: size * (0.6 + Math.random() * 0.8), t: life * (0.7 + Math.random() * 0.6), life, color,
        });
      }
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const o = live[i];
        o.t -= dt;
        if (o.t <= 0) { live.splice(i, 1); continue; }
        o.v.y -= o.g * dt;
        o.p.addScaledVector(o.v, dt);
        if (o.p.y < o.floor) { o.p.y = o.floor; o.v.y *= -0.4; o.v.x *= 0.7; o.v.z *= 0.7; }
        o.r += o.w * dt;
      }
      mesh.count = live.length;
      live.forEach((o, i) => {
        q.setFromEuler(e.set(o.r, o.r * 0.7, o.r * 0.4));
        m.compose(o.p, q, s.setScalar(o.s * Math.min(1, o.t * 5)));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c.set(o.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      return live.length > 0;
    },
    clear() { live.length = 0; },
  };
}

/* ---- Symbols, 24 x 24, even-odd ---- */

export const ICONS = {
  stern: 'M12 1.800 15.200 8.400 22.400 9.400 17.200 14.500 18.400 21.700 12 18.300 5.600 21.700 6.800 14.500 1.600 9.400 8.800 8.400Z',
  zurueck: 'M14.500 3.500 17.500 6.500 12 12l5.500 5.500-3 3L6 12Z',
  weiter: 'M9.500 3.500 6.500 6.500 12 12l-5.500 5.500 3 3L18 12Z',
  nochmal: 'M12 3.500a8.500 8.500 0 0 1 6.700 3.300L21.500 4v8h-8l3-3A5.500 5.500 0 1 0 17.300 13.500h3A8.500 8.500 0 1 1 12 3.500Z',
  karte: 'M3 4h5v5H3ZM9.500 4h5v5h-5ZM16 4h5v5h-5ZM3 10.500h5v5H3ZM9.500 10.500h5v5h-5ZM16 10.500h5v5h-5ZM3 17h5v4H3ZM9.500 17h5v4h-5ZM16 17h5v4h-5Z',
  undo: 'M9 3v5h5a6.500 6.500 0 0 1 0 13H7v-3.500h7a3 3 0 0 0 0-6H9v5L1.500 10Z',
  tipp: 'M12 1.500a7 7 0 0 1 4 12.700V17H8v-2.800A7 7 0 0 1 12 1.500ZM8.500 18.500h7V20c0 1.500-1.500 2.500-3.500 2.500S8.500 21.500 8.500 20Z',
  schloss: 'M12 1.500a5.500 5.500 0 0 1 5.500 5.500v3H20v12H4V10h2.500V7A5.500 5.500 0 0 1 12 1.500ZM12 4.500A2.500 2.500 0 0 0 9.500 7v3h5V7A2.500 2.500 0 0 0 12 4.500ZM12 13.500a1.800 1.800 0 0 0-1 3.300V19h2v-2.200a1.800 1.800 0 0 0-1-3.300Z',
  schluessel: 'M7.500 2.500a5.500 5.500 0 0 1 5 7.800l9 9V22h-4v-2.500H15V17h-2.500l-2.200-2.200A5.500 5.500 0 1 1 7.500 2.500ZM6.500 5.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  bombe: 'M11 7.200a7.400 7.400 0 1 0 5.400 2.200l1.500-1.500-2-2-1.500 1.500A7.400 7.400 0 0 0 11 7.200ZM17.600 4.600 20 2.200l1.600 1.600-2.400 2.400Z',
  eis: 'M10.700 1h2.600v4l2.500-1.800 1.300 2L13.300 8v1.800l1.600-.9.300-4.500 2.400.2-.1 3 3.500-2 1.300 2.300-3.500 2 2.700 1.400-1.100 2.100-4-2L14.800 12l1.600.9 4-2 1.100 2.100-2.700 1.400 3.500 2-1.300 2.300-3.500-2 .1 3-2.400.2-.3-4.500-1.600-.9V16l3.800 2.800-1.300 2L13.300 19v4h-2.600v-4l-2.500 1.800-1.300-2L10.700 16v-1.500l-1.600.9-.3 4.500-2.400-.2.1-3-3.500 2-1.300-2.300 3.500-2-2.700-1.400L3.600 11l4 2 1.600-1-1.600-1-4 2-1.100-2.100 2.700-1.400-3.500-2L3 5.200l3.500 2-.1-3 2.400-.2.3 4.500 1.600.9V8L6.900 5.200l1.300-2L10.700 5Z',
  truhe: 'M5 4h14a3 3 0 0 1 3 3v4h-7V9.500H9V11H2V7a3 3 0 0 1 3-3ZM2 12.500h7V14h6v-1.500h7V20H2ZM10.800 10.800h2.400V13h-2.400Z',
  reihe: 'M1 8h6.500v8H1ZM8.700 8h6.500v8H8.700ZM16.500 8H23v8h-6.500Z',
  zahnrad: 'M10 1.500h4l.6 3 2.200 1 2.600-1.700 2.800 2.800-1.700 2.600 1 2.200v1.200l-1 2.200 1.700 2.600-2.800 2.800-2.600-1.700-2.200 1-.6 3h-4l-.6-3-2.200-1-2.600 1.700-2.800-2.800 1.700-2.600-1-2.200v-1.200l1-2.200-1.700-2.600 2.800-2.800 2.600 1.700 2.200-1ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  plan: 'M3 3h18v18H3ZM6 6v5h5V6ZM13 6v5h5V6ZM6 13v5h12v-5Z',
  hand: 'M9 2.500a1.800 1.800 0 0 1 3.500 0V10l6 1.300c1.300.300 2 1.300 1.900 2.600l-.9 5.600A3 3 0 0 1 16.500 22H11a3 3 0 0 1-2.500-1.300L3.500 14c-.8-1.200.7-3 2.200-2l3.300 2.500Z',
  uhr: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM10.700 6h2.600v5.200l4 3.300-1.700 2-4.900-4Z',
  herz: 'M12 21.500C4 15.500 1.500 11.500 1.500 7.800 1.500 4.600 3.900 2.500 6.700 2.500c2.200 0 4.200 1.200 5.300 3.300 1.100-2.100 3.100-3.300 5.300-3.300 2.800 0 5.200 2.100 5.200 5.300 0 3.700-2.500 7.700-10.500 13.700Z',
  ohr: 'M12 1.500a7 7 0 0 1 7 7c0 3-1.500 4.500-2.700 6-1 1.200-1.300 2-1.300 3.500a4.500 4.500 0 0 1-8.500 2l2.700-1.300A1.500 1.500 0 0 0 12 18c0-2.500 1-4 2-5.300 1.100-1.300 2-2.300 2-4.200a4 4 0 0 0-8 0H5a7 7 0 0 1 7-7ZM12 6a2.500 2.500 0 0 1 2.500 2.500c0 2-1.500 2.200-1.500 4h-2.500c0-2.500 1.200-3 1.200-4H9.500A2.500 2.500 0 0 1 12 6Z',
  auge: 'M12 4.500c5 0 9 3.500 11 7.500-2 4-6 7.500-11 7.500S3 16 1 12c2-4 6-7.500 11-7.500ZM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  links: 'M11 4v5h10v6H11v5L2 12Z',
  rechts: 'M13 4v5H3v6h10v5l9-8Z',
  runter: 'M4 11h5V2h6v9h5l-8 9Z',
  fallen: 'M5 8h4.500V1h5v7H19l-7 8ZM3 18.500h18V22H3Z',
  drehR: 'M12 3.500a8.500 8.500 0 0 1 6.700 3.300L21.500 4v8h-8l3-3A5.500 5.500 0 1 0 17.300 13.500h3A8.500 8.500 0 1 1 12 3.500Z',
  drehL: 'M12 3.500a8.500 8.500 0 0 0-6.700 3.300L2.500 4v8h8l-3-3A5.500 5.500 0 1 1 6.700 13.500h-3A8.500 8.500 0 1 0 12 3.500Z',
  tausch: 'M7 3v4h13v3.500H7v4L1 9ZM17 21v-4H4v-3.500h13v-4L23 15Z',
  blitz: 'M14 1 4 13.500h6L8.500 23 20 9.500h-7Z',
};
export const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${ICONS[name]}"/></svg>`;
export const starRow = (n, size) => `<span class="stars" role="img" aria-label="${n} von 3 Sternen">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${svg('stern', size)}</i>`).join('')}</span>`;

/* ---- Base styles; every game colours and shapes them through variables and its own rules. ---- */

export const baseCss = (p) => `
.${p}{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);background:var(--floor);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;text-align:left;touch-action:none}
.${p} *{box-sizing:border-box}
.${p} [hidden]{display:none!important}
.${p} p,.${p} h2,.${p} h3{margin:0}
.${p} i{font-style:normal}
.${p} svg{display:block;flex:none}
.${p} button{font:inherit;color:inherit;margin:0;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;letter-spacing:normal;background:none}
.${p} button:disabled{cursor:default}
.${p} :focus-visible{outline:3px solid var(--focus,#0b2f78);outline-offset:2px}
.${p} .stage{position:absolute;inset:0}
.${p} h2,.${p} h3,.${p} .main,.${p} .num,.${p} .title,.${p} .mode b,.${p} .lv{font-family:"Bricolage Grotesque",system-ui,sans-serif}
.${p} .hud{position:absolute;inset:0;pointer-events:none}
.${p} .hud>*{position:absolute}
.${p} .hud button{pointer-events:auto}
.${p} .num{font-weight:800;font-variant-numeric:tabular-nums;line-height:1}
.${p} .ui{position:absolute;inset:0;pointer-events:none}
.${p} .title{position:absolute;left:0;right:0;top:clamp(8px,3.5cqh,34px);display:flex;justify-content:center;gap:4px;pointer-events:none}
.${p} .panel{position:absolute;pointer-events:auto;left:calc(10px + env(safe-area-inset-left,0px));right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));max-height:calc(100% - 20px - env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:11px;background:var(--panel);border-radius:22px;padding:15px 15px 19px}
.${p}.wide .panel{left:auto;right:calc(26px + env(safe-area-inset-right,0px));bottom:auto;top:50%;transform:translateY(-50%);width:372px;padding:20px 20px 24px}
.${p}.wide .title{right:calc(424px + env(safe-area-inset-right,0px))}
.${p}.low .panel{right:calc(10px + env(safe-area-inset-right,0px));width:340px;padding:11px 12px 14px;gap:8px;border-radius:16px}
.${p}.low .title{right:calc(360px + env(safe-area-inset-right,0px));top:8px}
.${p} .panel h2{font-size:26px;font-weight:800;line-height:1.08;letter-spacing:-.01em}
.${p}.low .panel h2{font-size:20px}
.${p} .two{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.${p} .mode{text-align:left!important;border-radius:14px;padding:10px 12px 13px!important;min-height:70px;background:var(--key)!important;box-shadow:inset 0 0 0 2px var(--edge),inset 0 -5px 0 var(--edge)}
.${p} .mode b{display:block;font-size:18px;font-weight:800;line-height:1.15}
.${p} .mode small{display:block;font-size:14px;line-height:1.25;color:var(--soft)}
.${p} .mode[aria-pressed=true]{background:var(--on)!important;color:var(--on-ink);box-shadow:inset 0 0 0 3px var(--ink),inset 0 -6px 0 var(--on-edge)}
.${p} .mode[aria-pressed=true] small{color:inherit}
.${p}.low .mode{min-height:52px;padding:6px 10px 9px!important}
.${p} .seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:7px}
.${p} .seg button{border-radius:12px;min-height:46px;padding:0 4px 4px;font-weight:700;background:var(--key);box-shadow:inset 0 0 0 2px var(--edge),inset 0 -4px 0 var(--edge)}
.${p} .seg button[aria-pressed=true]{background:var(--pick);color:var(--pick-ink);box-shadow:inset 0 -5px 0 var(--pick-edge)}
.${p} .main{width:100%;min-height:56px;border-radius:15px;font-weight:800;font-size:21px;padding:0 16px 5px;background:var(--go);color:var(--go-ink);box-shadow:inset 0 -6px 0 var(--go-edge),inset 0 2px 0 rgba(255,255,255,.35)}
.${p}.low .main{min-height:46px;font-size:18px}
.${p} .main:hover{filter:brightness(1.06)}.${p} .main:active{transform:translateY(3px);box-shadow:inset 0 -3px 0 var(--go-edge)}
.${p} .row{display:flex;gap:9px}
.${p} .quiet{flex:1;min-height:46px;border-radius:12px;padding:0 12px 4px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:7px;background:var(--key);box-shadow:inset 0 0 0 2px var(--edge),inset 0 -4px 0 var(--edge)}
.${p} .quiet.sq{flex:none;width:48px;padding:0 0 4px}
.${p} header{display:flex;align-items:center;gap:10px}
.${p} header h2{flex:1}
.${p} .chapters{overflow:auto;touch-action:pan-y;display:flex;flex-direction:column;gap:11px;min-height:0;padding:2px 2px 6px}
.${p} .chapter{border-radius:16px;padding:11px 12px 13px;background:var(--cb);color:var(--ci)}
.${p} .chapter h3{font-size:18px;font-weight:800;line-height:1.2}
.${p} .chapter p{font-size:14px;font-weight:600;margin-bottom:8px}
.${p} .levels{display:grid;grid-template-columns:repeat(6,1fr);gap:7px}
.${p} .lv{min-height:52px;border-radius:11px;background:var(--panel)!important;color:var(--ink)!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-weight:800!important;font-size:18px!important;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18);padding:0 0 5px!important}
.${p} .lv:disabled{opacity:.6}
.${p} .stars{display:flex;gap:1px;color:var(--star-off);justify-content:center}
.${p} .stars .on{color:var(--star)}
.${p} .end .stars{gap:8px}
.${p} .end .stars .on{animation:${p}-star .5s cubic-bezier(.3,1.8,.5,1) backwards}
.${p} .end .stars .on:nth-child(2){animation-delay:.15s}.${p} .end .stars .on:nth-child(3){animation-delay:.3s}
@keyframes ${p}-star{from{transform:scale(0) rotate(-60deg)}}
.${p} .facts{display:grid;grid-template-columns:1fr auto;gap:4px 12px;font-weight:600}
.${p} .facts b{text-align:right;font-variant-numeric:tabular-nums}
.${p} .total{font-size:42px;text-align:center}
.${p} .pop{left:0;top:0;pointer-events:none;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:22px;color:#fff;white-space:nowrap;-webkit-text-stroke:6px var(--deep);paint-order:stroke fill;opacity:0;text-align:center;line-height:1.05}
.${p} .pop small{display:block;font-size:.62em;-webkit-text-stroke-width:5px}
.${p} .pop.go{animation:${p}-pop 1.1s ease-out}
.${p} .pop.big{font-size:32px}
@keyframes ${p}-pop{0%{opacity:0;transform:translate(-50%,-20%) scale(.5)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}72%{opacity:1;transform:translate(-50%,-85%) scale(1)}100%{opacity:0;transform:translate(-50%,-130%) scale(1)}}
@media (prefers-reduced-motion:reduce){.${p} .pop.go{animation-timing-function:step-end}.${p} .end .stars .on{animation:none}}
`;

/** Pool of floating texts inside `hud`. pop(html, x, y, big) */
export function makePops(hud, n = 8) {
  const list = Array.from({ length: n }, () => {
    const d = document.createElement('div');
    d.className = 'pop';
    hud.appendChild(d);
    return d;
  });
  let i = 0;
  return (html, x, y, big = false) => {
    const d = list[i++ % n];
    d.innerHTML = html;
    d.className = `pop${big ? ' big' : ''}`;
    const half = d.offsetWidth / 2 + 6;
    d.style.left = `${clamp(x, half, Math.max(half, hud.clientWidth - half))}px`;
    d.style.top = `${clamp(y, 50, hud.clientHeight - 20)}px`;
    d.classList.add('go');
  };
}

/** Arrow keys walk through the buttons of a screen, Space and Enter press the main one. Returns true if the key was used. */
export function menuKey(e, ui) {
  const keys = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  if (keys[e.key]) {
    const list = [...ui.querySelectorAll('button:not(:disabled)')];
    if (!list.length) return false;
    const at = list.indexOf(document.activeElement);
    list[(at + keys[e.key] + list.length) % list.length].focus();
    e.preventDefault();
    return true;
  }
  if ((e.key === ' ' || e.key === 'Enter') && !document.activeElement?.closest?.('button')) {
    e.preventDefault();
    if (!e.repeat) ui.querySelector('.main')?.click();
    return true;
  }
  return false;
}
