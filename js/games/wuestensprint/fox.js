// Wüstensprint: the fennec. Sculpted body on a skeleton that is posed by numbers, not by clips:
// every state (run, jump, glide, slide, sit ...) gives a pose, poses melt into each other, and ears,
// tail and scarf follow with their own inertia. One unit is one metre in the game (10 rule units).
import { THREE } from '../three-kit.js';
import { clay, sculpt, paint, merge, warp } from './clay.js';

const FUR = '#f8c57c';
const FUR_DARK = '#e39a48';
const CREAM = '#fff1da';
const PAW = '#6b3322';
const PINK = '#ef8782';
const RED = '#d9282f';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Lengths of the leg bones
const FL = [0.92, 0.88];
const HL = [0.98, 0.94];
const TAIL = [1.0, 1.05, 1.0];

/*
 Pose: hip, chest and head as points in the side view, four paws (front near/far, hind near/far),
 ears (back = tilt backwards, wide = spread sideways, bend = droop of the tips), tail (direction, curl),
 head (tilt, yaw towards the viewer), eyes (lid 0 open .. 1 closed, joy = closed smiling), mouth.
*/
const STAND = {
  hipX: -1.2, hipY: 2.05, chX: 0.8, chY: 2.3, hdX: 1.55, hdY: 3.75, tilt: 0, yaw: -0.62,
  fnX: 0.95, fnY: 0.2, ffX: 0.75, ffY: 0.2, hnX: -1.15, hnY: 0.2, hfX: -1.4, hfY: 0.2,
  back: 0.22, wide: 0.16, bend: 0.1, tail: 2.75, curl: -0.25, lid: 0, joy: 0, mouth: 0.1, wideEye: 0,
  roll: 0, lift: 0, sq: 1,
};
const KEYS = Object.keys(STAND);
const pose = (o) => ({ ...STAND, ...o });

const SIT = pose({
  hipX: -0.75, hipY: 0.95, chX: 0.3, chY: 2.25, hdX: 0.62, hdY: 3.72, fnX: 0.75, fnY: 0.2, ffX: 0.55, ffY: 0.2,
  hnX: 0.12, hnY: 0.2, hfX: -0.15, hfY: 0.2, tail: 3.25, curl: -0.35, back: 0.12, bend: 0.06,
});

/** Angles of a two-bone leg from root to foot; bow: side the knee points to. */
function leg(rx, ry, fx, fy, [l1, l2], bow) {
  const dx = fx - rx;
  const dy = fy - ry;
  const d = clamp(Math.hypot(dx, dy), 0.25, l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const upper = base + a * bow;
  const kx = rx + Math.cos(upper) * l1;
  const ky = ry + Math.sin(upper) * l1;
  const lower = Math.atan2(ry + Math.sin(base) * d - ky, rx + Math.cos(base) * d - kx);
  return [upper, kx, ky, lower, kx + Math.cos(lower) * l2, ky + Math.sin(lower) * l2];
}

// Bones: 0 hips, 1 chest, then per leg upper/lower/paw (front near, front far, hind near, hind far), 14..16 tail
function joints(p, tail) {
  const out = [];
  const spine = Math.atan2(p.chY - p.hipY, p.chX - p.hipX);
  out.push([p.hipX, p.hipY, 0, spine], [p.chX, p.chY, 0, spine]);
  const c = Math.cos(spine);
  const s = Math.sin(spine);
  const legs = [
    [p.chX, p.chY, 0.05, -0.32, 0.4, p.fnX, p.fnY, FL, -1], [p.chX, p.chY, 0.05, -0.32, -0.4, p.ffX, p.ffY, FL, -1],
    [p.hipX, p.hipY, -0.1, -0.2, 0.44, p.hnX, p.hnY, HL, 1], [p.hipX, p.hipY, -0.1, -0.2, -0.44, p.hfX, p.hfY, HL, 1],
  ];
  for (const [ox, oy, lx, ly, z, fx, fy, len, bow] of legs) {
    const rx = ox + lx * c - ly * s;
    const ry = oy + lx * s + ly * c;
    const [u, kx, ky, l, ex, ey] = leg(rx, ry, fx, fy + 0.12, len, bow);
    const off = clamp(fy - 0.2, 0, 1); // paws hang when lifted, lie flat on the ground
    out.push([rx, ry, z, u], [kx, ky, z, l], [ex, ey, z, lerp(0, clamp(l + 1.2, -1.3, 0.6), clamp(off * 2.5, 0, 1))]);
  }
  let x = p.hipX - 0.5 * c - 0.18 * s;
  let y = p.hipY - 0.5 * s + 0.18 * c;
  for (let i = 0; i < 3; i++) {
    out.push([x, y, 0, tail[i]]);
    x += Math.cos(tail[i]) * TAIL[i];
    y += Math.sin(tail[i]) * TAIL[i];
  }
  return out;
}

function sculptBody() {
  const t = [2.75, 2.65, 2.55];
  const j = joints(STAND, t);
  const P = (i, dx = 0, dy = 0, dz = 0) => [j[i][0] + dx, j[i][1] + dy, j[i][2] + dz];
  const prims = [
    { a: P(0, -0.12, 0), b: P(0, 0.85, 0.08), ra: 0.72, rb: 0.68, color: FUR, bone: 0 },
    { a: P(1, -0.8, 0), b: P(1, 0, 0.02), ra: 0.68, rb: 0.76, color: FUR, bone: 1 },
    { a: P(1, 0.1, 0.25), b: P(1, 0.5, 0.85), ra: 0.6, rb: 0.5, color: FUR, bone: 1 },
  ];
  [2, 5].forEach((b) => prims.push(
    { chain: b, a: P(b), b: P(b + 1), ra: 0.42, rb: 0.27, color: FUR, bone: b },
    { chain: b, a: P(b + 1), b: P(b + 2), ra: 0.27, rb: 0.24, color: FUR, bone: b + 1 },
    { a: P(b + 2, 0, -0.02), b: P(b + 2, 0.3, -0.06), ra: 0.27, rb: 0.24, color: PAW, bone: b + 2 },
  ));
  [8, 11].forEach((b) => prims.push(
    { chain: b, a: P(b), b: P(b + 1), ra: 0.58, rb: 0.33, color: FUR, bone: b },
    { chain: b, a: P(b + 1), b: P(b + 2), ra: 0.32, rb: 0.24, color: FUR, bone: b + 1 },
    { a: P(b + 2, 0, -0.02), b: P(b + 2, 0.36, -0.06), ra: 0.27, rb: 0.24, color: PAW, bone: b + 2 },
  ));
  const e = [j[16][0] + Math.cos(t[2]) * TAIL[2], j[16][1] + Math.sin(t[2]) * TAIL[2], 0];
  const mid = [lerp(j[16][0], e[0], 0.45), lerp(j[16][1], e[1], 0.45), 0];
  prims.push(
    { chain: 't', a: P(14), b: P(15), ra: 0.32, rb: 0.52, color: FUR, bone: 14 },
    { chain: 't', a: P(15), b: P(16), ra: 0.52, rb: 0.68, color: FUR, bone: 15 },
    { chain: 't', a: P(16), b: mid, ra: 0.68, rb: 0.56, color: FUR, bone: 16 },
    { chain: 't', a: mid, b: e, ra: 0.56, rb: 0.1, color: FUR, bone: 16 },
  );
  const paints = [
    { a: P(1, 0.72, -0.1), b: P(1, 0.75, 0.7), ra: 0.52, color: CREAM },
    { a: P(0, 0, -0.95), b: P(1, 0, -0.95), ra: 0.42, color: CREAM },
    { a: [lerp(j[16][0], e[0], 0.75), lerp(j[16][1], e[1], 0.75), 0], b: [e[0] - 0.6, e[1] + 0.35, 0], ra: 0.62, color: PAW },
    ...[4, 7, 10, 13].map((b) => ({ a: P(b, 0.1, -0.05), ra: 0.46, color: PAW })),
  ];
  const geometry = sculpt(prims, paints, { cell: 0.095, melt: 9 });
  return { geometry, bind: j };
}

function sculptHead() {
  const prims = [
    { a: [0, 0.08, 0], ra: 1.02, s: [1, 1.04, 0.98], color: FUR },
    { a: [0.28, -0.36, 0.5], ra: 0.52, color: FUR },
    { a: [0.28, -0.36, -0.5], ra: 0.52, color: FUR },
    { a: [0.6, -0.28, 0], b: [1.32, -0.34, 0], ra: 0.5, rb: 0.24, color: FUR },
    { a: [-0.15, 0.75, 0.55], ra: 0.4, color: FUR },
    { a: [-0.15, 0.75, -0.55], ra: 0.4, color: FUR },
  ];
  const paints = [
    { a: [0.46, -0.46, 0.66], ra: 0.5, color: CREAM },
    { a: [0.46, -0.46, -0.66], ra: 0.5, color: CREAM },
    { a: [0.8, -0.68, 0], b: [1.5, -0.62, 0], ra: 0.44, rb: 0.34, color: CREAM },
  ];
  return sculpt(prims, paints, { cell: 0.09, melt: 10 });
}

/* Ears: a cupped leaf whose centre line is bent every frame. */
const EAR = { rows: 15, sides: 18, length: 2.9 };
function earGeometry() {
  const { rows, sides } = EAR;
  const base = new Float32Array((rows + 1) * sides * 3); // u, across, depth
  const color = new Float32Array((rows + 1) * sides * 3);
  const fur = new THREE.Color(FUR);
  const pink = new THREE.Color(PINK);
  const dark = new THREE.Color(FUR_DARK);
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const u = 1 - (1 - i / rows) ** 1.7;
    // Narrow foot, widest at 45 %, rounded tip
    const w = i === rows ? 0.02 : 0.9 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.84) ** 0.92) ** 0.55;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      const across = Math.cos(a) * w;
      const front = Math.sin(a) > 0;
      const k = Math.min(1, Math.abs(across) / Math.max(0.01, w));
      const depth = front ? Math.sin(a) * 0.15 - (1 - k * k) * w * 0.2 : Math.sin(a) * (0.12 + w * 0.2);
      const n = (i * sides + j) * 3;
      base[n] = u;
      base[n + 1] = across;
      base[n + 2] = depth;
      const inner = front ? clamp((0.83 - k) * 9, 0, 1) * clamp((u - 0.05) * 9, 0, 1) * clamp((0.93 - u) * 11, 0, 1) : 0;
      c.copy(fur).lerp(dark, front ? 0 : clamp(u * 1.3 - 0.6, 0, 0.5)).lerp(pink, inner);
      c.toArray(color, n);
    }
  }
  const index = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j;
    const b = i * sides + ((j + 1) % sides);
    index.push(a, b, a + sides, b, b + sides, a + sides);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base.length), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(base.length), 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(index);
  g.userData.base = base;
  return g;
}

/** Bends an ear: `bend` in radians from foot to tip, forwards positive. */
function shapeEar(g, bend, widen) {
  const { rows, sides, length } = EAR;
  const base = g.userData.base;
  const p = g.attributes.position.array;
  let x = 0;
  let y = 0;
  let last = 0;
  for (let i = 0; i <= rows; i++) {
    const u = base[i * sides * 3];
    const a = bend * u ** 1.4;
    const ds = (u - last) * length;
    last = u;
    if (i) {
      x += Math.sin(a) * ds;
      y += Math.cos(a) * ds;
    }
    for (let j = 0; j < sides; j++) {
      const n = (i * sides + j) * 3;
      const d = base[n + 2];
      p[n] = x + Math.cos(a) * d;
      p[n + 1] = y - Math.sin(a) * d;
      p[n + 2] = base[n + 1] * widen;
    }
  }
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
}

/* Scarf: two ribbons of points that hang on the neck and are dragged through the air. */
class Ribbon {
  constructor(count, step, width, material) {
    this.count = count;
    this.step = step;
    this.width = width;
    this.pts = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
    this.angle = new Float32Array(count).fill(Math.PI + 0.7);
    this.lastX = null;
    this.lastY = this.vx = this.vy = this.time = 0;
    const g = (this.geometry = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const color = new Float32Array(count * 12);
    const red = new THREE.Color(RED);
    const cream = new THREE.Color('#ffe2b8');
    for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) ([2, 3, 6].includes(count - i) ? cream : red).toArray(color, (i * 4 + k) * 3);
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const index = [];
    for (let i = 0; i < count - 1; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k;
      const b = i * 4 + ((k + 1) % 4);
      index.push(a, a + 4, b, b, a + 4, b + 4);
    }
    const e = (count - 1) * 4;
    index.push(e, e + 1, e + 2, e, e + 2, e + 3);
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.length = 1;
  }

  reset() {
    this.angle.fill(Math.PI + 0.7);
    this.lastX = null;
  }

  /** World space side view. wind: velocity of the air. floor(x) => y. The pull runs down the cloth link by link. */
  update(dt, x, y, windX, windY, time, floor, z) {
    const { pts, count: n, angle } = this;
    const h = Math.max(dt, 1e-3);
    if (this.lastX === null || Math.abs(x - this.lastX) > 6) {
      this.lastX = x;
      this.lastY = y;
    }
    this.vx = lerp(this.vx, clamp((x - this.lastX) / h, -90, 90), ease(16, dt));
    this.vy = lerp(this.vy, clamp((y - this.lastY) / h, -70, 70), ease(16, dt));
    this.lastX = x;
    this.lastY = y;
    const ax = windX - this.vx;
    const ay = (windY - this.vy) * 0.8 - 6.5; // weight of the cloth
    const speed = Math.hypot(ax, ay);
    const pull = Math.atan2(ay, ax);
    const wave = clamp(5 / (speed + 4), 0.08, 0.3) + 0.2;
    this.time += dt * (5 + Math.min(16, speed * 0.32));
    pts[0].x = x;
    pts[0].y = y;
    const step = this.step * this.length;
    let before = pull;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const want = pull + Math.atan2(Math.sin(before - pull), Math.cos(before - pull)) * 0.35 + Math.sin(this.time - i * 0.42) * wave * Math.min(1, u * 2.2);
      const off = Math.atan2(Math.sin(want - angle[i]), Math.cos(want - angle[i]));
      angle[i] += off * ease(20 - u * 13, dt);
      before = angle[i] - Math.sin(this.time - i * 0.42) * wave * Math.min(1, u * 2.2);
      const p = pts[i];
      p.x = pts[i - 1].x + Math.cos(angle[i]) * step;
      p.y = Math.max(floor(p.x) + 0.12, pts[i - 1].y + Math.sin(angle[i]) * step);
    }
    // Skin: a flat band that is turned a little towards the viewer so that it never vanishes edge-on
    const pos = this.geometry.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const turn = 0.95 + 0.35 * Math.sin(time * 6 - i * 0.45);
      const w = this.width * (0.72 + 0.4 * (i / n)) * (this.length > 0.1 ? 1 : 0.001);
      const wx = (-dy / d) * w * Math.sin(turn);
      const wy = (dx / d) * w * Math.sin(turn);
      const wz = w * Math.cos(turn);
      const tx = (-dy / d) * -0.05 * Math.cos(turn);
      const ty = (dx / d) * -0.05 * Math.cos(turn);
      const tz = 0.05 * Math.sin(turn);
      const zz = z - 0.25 + Math.sin(time * 5 - i * 0.4) * 0.16 * (i / n);
      const set = (k, sw, st) => {
        const o = (i * 4 + k) * 3;
        pos[o] = pts[i].x + wx * sw + tx * st;
        pos[o + 1] = pts[i].y + wy * sw + ty * st;
        pos[o + 2] = zz + wz * sw + tz * st;
      };
      set(0, 1, 1);
      set(1, -1, 1);
      set(2, -1, -1);
      set(3, 1, -1);
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

export class Fox {
  constructor(scene) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    scene.add(this.group);
    this.own = [];
    const matte = clay({ local: true, rim: 0.55, scale: 0.55, speckle: 0.1 });
    const cloth = clay({ local: true, rim: 0.3, scale: 0.8, speckle: 0.12, side: THREE.DoubleSide });
    this.materials = [matte, cloth];

    // Body
    const { geometry, bind } = sculptBody();
    this.bones = bind.map(([x, y, z, a]) => {
      const bone = new THREE.Bone();
      bone.position.set(x, y, z);
      bone.rotation.z = a;
      bone.updateMatrixWorld(true);
      return bone;
    });
    this.skin = new THREE.SkinnedMesh(geometry, matte);
    this.skin.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    for (const bone of this.bones) this.skin.add(bone);
    this.skin.castShadow = this.skin.receiveShadow = true;
    this.skin.frustumCulled = false;
    this.body.add(this.skin);

    // Head with goggles
    this.head = new THREE.Group();
    this.body.add(this.head);
    const skull = new THREE.Mesh(sculptHead(), matte);
    skull.castShadow = skull.receiveShadow = true;
    this.head.add(skull);
    this.head.add(new THREE.Mesh(this.goggles(), matte));
    const shine = (this.shine = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x8a8a8a }));
    this.materials.push(shine);

    const nose = paint(warp(new THREE.SphereGeometry(0.2, 14, 10), (v) => { v.y *= 0.8; v.x *= 0.85; }), '#2a1512');
    nose.translate(1.55, -0.2, 0);
    const lenses = [1, -1].map((s) => this.lens(s));
    this.head.add(new THREE.Mesh(merge([nose, ...lenses]), shine));

    // Eyes: white with a large pupil; closed they become an arc, up for laughing, down for sleeping
    const eyeWhite = paint(warp(new THREE.SphereGeometry(0.31, 18, 14), (v) => { v.x *= 0.55; v.y *= 1.3; }), '#fffdf6');
    const pupil = merge([
      paint(warp(new THREE.SphereGeometry(0.2, 16, 12), (v) => { v.x *= 0.5; v.y *= 1.32; }), '#23120f'),
      paint(new THREE.SphereGeometry(0.066, 8, 6).translate(0.085, 0.1, 0.06), '#ffffff'),
    ]);
    const arc = paint(new THREE.TorusGeometry(0.24, 0.055, 6, 14, Math.PI).rotateY(Math.PI / 2), '#4a2118');
    this.eyes = [1, -1].map((side) => {
      const eye = new THREE.Group();
      eye.position.set(0.8, 0.16, 0.45 * side);
      eye.rotation.set(0, -0.62 * side, 0.08, 'YZX');
      const ball = new THREE.Group();
      const black = new THREE.Mesh(pupil, shine);
      black.position.x = 0.13;
      ball.add(new THREE.Mesh(eyeWhite, matte), black);
      const smile = new THREE.Mesh(arc, matte);
      smile.position.set(0.16, -0.08, 0);
      eye.add(ball, smile);
      this.head.add(eye);
      return { ball, black, smile };
    });

    // Mouth: smile line and an opening
    const line = merge([1, -1].map((s) => paint(new THREE.TorusGeometry(0.2, 0.035, 5, 10, 2.1).rotateZ(-2.6).rotateY(-0.5 * s).translate(1.2, -0.42, 0.2 * s), '#5a2a20')));
    this.smile = new THREE.Mesh(line, matte);
    this.mouth = new THREE.Mesh(merge([
      paint(warp(new THREE.SphereGeometry(0.24, 14, 10), (v) => { v.x *= 1.1; }), '#7c1f26'),
      paint(new THREE.SphereGeometry(0.14, 10, 8).translate(0.08, -0.12, 0), '#ef7f7a'),
    ]), matte);
    this.mouth.position.set(1.08, -0.6, 0);
    this.head.add(this.smile, this.mouth);

    // Ears
    this.ears = [1, -1].map((side) => {
      const g = earGeometry();
      shapeEar(g, 0, 1);
      const mesh = new THREE.Mesh(g, matte);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(-0.12, 0.8, 0.66 * side);
      mesh.rotation.order = 'XZY';
      this.head.add(mesh);
      return { mesh, side, back: 0.2, vBack: 0, bend: 0, vBend: 0, wide: 0.2, vWide: 0, twitch: 0 };
    });

    // Scarf
    this.collar = new THREE.Mesh(paint(warp(new THREE.TorusGeometry(0.62, 0.27, 10, 26).rotateX(Math.PI / 2), (v) => {
      v.y += Math.sin(Math.atan2(v.z, v.x) * 5) * 0.045;
    }), (x, y, z) => (Math.sin(Math.atan2(z, x) * 5 + y * 6) > 0.86 ? '#b81c26' : RED)), cloth);
    this.collar.castShadow = true;
    this.body.add(this.collar);
    this.ribbons = [new Ribbon(24, 0.25, 0.36, cloth), new Ribbon(15, 0.24, 0.3, cloth)];
    for (const r of this.ribbons) scene.add(r.mesh);

    this.cur = { ...SIT };
    this.tail = [2.6, 2.6, 2.6];
    this.tailV = [0, 0, 0];
    this.phase = 0;
    this.time = 0;
    this.squash = 1;
    this.squashV = 0;
    this.blink = 2;
    this.idle = 0;
    this.act = 'sit';
    this.actT = 0;
    this.scarf = 1;
    this.lastY = 0;
    this.vyLag = 0;
    this.spin = 0;
    this.scare = 0;
    this.apply(0.016, 0, 0, () => 0);
  }

  goggles() {
    const strap = warp(new THREE.TorusGeometry(0.9, 0.1, 8, 40).rotateX(Math.PI / 2), (v) => {
      const a = Math.atan2(v.z, v.x);
      const r = Math.hypot(v.x, v.z);
      v.x = Math.cos(a) * (0.985 + (r - 0.9) * 0.55);
      v.z = Math.sin(a) * (1.0 + (r - 0.9) * 0.55);
      v.y = v.y * 1.6 + 0.5 + Math.cos(a) * 0.12;
    });
    const parts = [paint(strap, '#5b2e1f')];
    for (const s of [1, -1]) {
      parts.push(paint(new THREE.TorusGeometry(0.29, 0.085, 10, 26), '#d99a2b').applyMatrix4(this.lensMatrix(s)));
      parts.push(paint(new THREE.CylinderGeometry(0.3, 0.32, 0.16, 22).rotateX(Math.PI / 2).translate(0, 0, -0.07), '#8a4a1f').applyMatrix4(this.lensMatrix(s)));
    }
    parts.push(paint(new THREE.CapsuleGeometry(0.05, 0.2, 3, 8).rotateX(Math.PI / 2).translate(0.98, 0.72, 0), '#d99a2b'));
    return merge(parts);
  }

  lensMatrix(s) {
    const n = new THREE.Vector3(1, 0.62, 0.62 * s).normalize();
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-n.z, 0, n.x).normalize().negate(), new THREE.Vector3().crossVectors(n, new THREE.Vector3(-n.z, 0, n.x).normalize().negate()), n);
    return m.setPosition(0.84, 0.72, 0.36 * s);
  }

  lens(s) {
    const g = new THREE.SphereGeometry(0.34, 18, 8, 0, TAU, 0, 0.95).rotateX(Math.PI / 2).translate(0, 0, -0.17);
    return paint(g, (x, y) => (y + x * 0.5 > 0.1 ? '#a8f0e6' : '#2fb3ae')).applyMatrix4(this.lensMatrix(s));
  }

  /* ---- Reactions from the game ---- */
  jump() { this.squashV += 6.5; }
  flap() { this.flapT = 0; for (const e of this.ears) e.vWide -= 14; }
  land(impact) { this.squashV -= clamp(impact / 90, 1.5, 8.5); for (const e of this.ears) e.vBend += clamp(impact / 90, 1, 8); }
  bump() { this.scare = 0.7; this.squashV -= 5; }
  /** state: 'sit' 'stand' 'run' 'air' 'glide' 'slide' 'tumble' 'fall' 'splash' 'dizzy' 'cheer' */
  set(state) {
    if (state === this.act) return;
    this.act = state;
    this.actT = 0;
    this.idle = 0;
  }

  reset(state) {
    this.act = state;
    this.actT = 0;
    this.idle = 0;
    this.spin = 0;
    this.scare = 0;
    this.squash = 1;
    this.squashV = 0;
    Object.assign(this.cur, this.target(0, 0, 0, 0));
    for (const r of this.ribbons) r.reset();
  }

  target(dt, v, vy, slope) {
    const t = this.time;
    const a = this.actT;
    switch (this.act) {
      case 'run': return this.run(dt, v);
      case 'air': {
        const up = clamp(vy / 60, -1, 1);
        const k = (up + 1) / 2; // 1 rising: stretched, 0 falling: legs reach for the ground
        const kick = Math.sin(t * 9) * 0.06;
        return pose({
          hipX: -1.35, hipY: lerp(2.45, 1.95, k), chX: 0.95, chY: lerp(2.15, 2.65, k), hdX: lerp(1.75, 1.85, k), hdY: lerp(3.6, 4.05, k),
          tilt: lerp(-0.12, 0.16, k),
          fnX: lerp(1.75, 2.35, k), fnY: lerp(0.62, 1.95, k) + kick, ffX: lerp(1.35, 2.05, k), ffY: lerp(0.5, 1.55, k) - kick,
          hnX: lerp(-1.0, -2.75, k), hnY: lerp(0.75, 0.75, k) + kick, hfX: lerp(-1.5, -2.95, k), hfY: lerp(0.95, 1.15, k) - kick,
          back: lerp(-0.12, 0.75, k), wide: lerp(0.45, 0.1, k), bend: lerp(0.35, -0.35, k),
          tail: lerp(2.25, 3.3, k), curl: lerp(-0.25, 0.12, k), mouth: 0.35, wideEye: 0.25,
        });
      }
      case 'glide': {
        const f = Math.sin(t * 17);
        return pose({
          hipX: -1.25, hipY: 2.05, chX: 0.75, chY: 2.55 + f * 0.05, hdX: 1.4, hdY: 3.95 + f * 0.09, tilt: 0.06, yaw: -1.12,
          fnX: 1.75, fnY: 1.35 + f * 0.1, ffX: 1.35, ffY: 1.15 - f * 0.1, hnX: -2.1, hnY: 0.85 - f * 0.1, hfX: -2.4, hfY: 1.1 + f * 0.1,
          back: 0.05, wide: 1.18 + f * 0.24, bend: 0.2, tail: 3.0 + Math.sin(t * 8) * 0.2, curl: 0.1, mouth: 0.75, wideEye: 0.3,
        });
      }
      case 'slide': {
        const j = Math.sin(t * 38) * 0.03;
        return pose({
          hipX: -0.05, hipY: 0.72 + j, chX: -1.3, chY: 1.0, hdX: -1.35, hdY: 1.72 + j, tilt: 0.12, yaw: -0.7,
          fnX: 0.1, fnY: 1.3, ffX: -2.1, ffY: 0.25, hnX: 1.8, hnY: 0.5 + j, hfX: 1.5, hfY: 0.85,
          back: 1.42, wide: 0.12, bend: -0.25, tail: 3.0, curl: 0.05, mouth: 0.55, wideEye: 0.1, lid: 0.12,
        });
      }
      case 'tumble': {
        // Rolls over, then lies there with stars before the eyes
        const k = clamp(a / 0.55, 0, 1);
        const p = k < 1
          ? pose({ hipX: -0.75, hipY: 1.35, chX: 0.7, chY: 1.5, hdX: 1.2, hdY: 2.1, fnX: 1.2, fnY: 0.9, ffX: 0.9, ffY: 0.7, hnX: 0.1, hnY: 0.6, hfX: -0.2, hfY: 0.5, back: 0.9, tail: 3.7, curl: 0.5, mouth: 0.9, wideEye: 1 })
          : this.dizzy(t);
        p.roll = -TAU * (1 - (1 - k) ** 2);
        p.lift = Math.sin(k * Math.PI) * 1.6;
        return p;
      }
      case 'dizzy': return this.dizzy(t);
      case 'fall': {
        const f = Math.sin(t * 26);
        return pose({
          hipY: 2.1, chY: 2.5, hdY: 4.0, fnX: 1.6 + f * 0.4, fnY: 1.6 - f * 0.4, ffX: 1.3 - f * 0.4, ffY: 1.5 + f * 0.4,
          hnX: -1.7 + f * 0.4, hnY: 0.8 + f * 0.3, hfX: -1.7 - f * 0.4, hfY: 0.9 - f * 0.3, back: -0.1, wide: 0.7 + f * 0.5, bend: -0.3,
          tail: 2.0, curl: -0.2, mouth: 1, wideEye: 1, yaw: -1, roll: a * -0.5,
        });
      }
      case 'splash': return pose({ hipY: 1.4, chY: 2.2, hdX: 0.9, hdY: 3.3, back: 0.1, wide: 0.3 + Math.sin(t * 3) * 0.1, bend: 0.5, lid: 0.5, mouth: 0.2, yaw: -1 });
      case 'cheer': {
        // Hops on the hind legs, front paws in the air
        const h = Math.abs(Math.sin(a * 6.2));
        const w = Math.sin(a * 12.4);
        return pose({
          hipX: -0.35, hipY: 1.75, chX: 0.15, chY: 3.15, hdX: 0.12, hdY: 4.7, tilt: w * 0.1, yaw: -1.3,
          fnX: -1.3, fnY: 3.9 + w * 0.35, ffX: 1.7, ffY: 4.4 - w * 0.35, hnX: -0.1, hnY: 0.2 + (h > 0.35 ? 0.2 : 0), hfX: -0.45, hfY: 0.2 + (h > 0.35 ? 0.2 : 0),
          back: 0.05, wide: 0.35 + w * 0.12, bend: 0.1, tail: 2.6 + w * 0.5, curl: -0.4, joy: 1, mouth: 0.95, lift: h * 1.3,
        });
      }
      case 'stand': return pose({ hdY: 3.75 + Math.sin(t * 2.4) * 0.05, tail: 2.6 + Math.sin(t * 5) * 0.25 });
      default: return this.sit(dt);
    }
  }

  dizzy(t) {
    return pose({
      hipX: -0.7, hipY: 0.9, chX: 0.45, chY: 1.75, hdX: 0.95 + Math.sin(t * 3.2) * 0.14, hdY: 3.0 + Math.cos(t * 3.2) * 0.07, tilt: Math.sin(t * 3.2) * 0.14 - 0.1, yaw: -1,
      fnX: 1.25, fnY: 0.2, ffX: 0.95, ffY: 0.2, hnX: 0.35, hnY: 0.2, hfX: 0.05, hfY: 0.2,
      back: 0.2, wide: 0.85, bend: 1.25, tail: 3.35, curl: -0.1, lid: 0.45, mouth: 0.15,
    });
  }

  run(dt, v) {
    // Gallop: hind legs push off as a pair, front legs reach out as a pair, spine folds and stretches
    const hz = clamp(v / 9.4, 2.4, 5.2);
    this.phase = (this.phase + dt * hz) % 1;
    const ph = this.phase;
    const reach = clamp(0.95 + v * 0.012, 1, 1.75);
    const foot = (off, x, lift) => {
      const p = (((ph + off) % 1) + 1) % 1;
      if (p < 0.36) return [x + reach * (0.72 - (p / 0.36) * 1.5), 0.2];
      const s = (p - 0.36) / 0.64;
      const e = s * s * (3 - 2 * s);
      return [x + reach * (-0.78 + e * 1.5), 0.2 + Math.sin(s * Math.PI) ** 0.8 * lift];
    };
    const fold = Math.sin((ph + 0.16) * TAU); // 1: gathered, -1: stretched
    const hn = foot(0, -1.0, 0.72);
    const hf = foot(-0.11, -1.0, 0.72);
    const fn = foot(-0.5, 0.95, 0.85);
    const ff = foot(-0.61, 0.95, 0.85);
    const rock = Math.sin((ph + 0.42) * TAU);
    const bob = Math.sin((ph + 0.3) * TAU * 2) * 0.05;
    const fast = clamp((v - 30) / 40, 0, 1);
    return pose({
      hipX: -1.25 + fold * 0.24, hipY: 1.98 + rock * 0.24 + bob, chX: 0.85 - fold * 0.14, chY: 2.24 - rock * 0.24 + bob,
      hdX: 1.75 + fast * 0.15 - fold * 0.06, hdY: 3.62 - fast * 0.18 - rock * 0.1 + bob, tilt: -0.05 + rock * 0.05 - fast * 0.03, yaw: -0.58,
      fnX: fn[0], fnY: fn[1], ffX: ff[0], ffY: ff[1], hnX: hn[0], hnY: hn[1], hfX: hf[0], hfY: hf[1],
      back: 0.42 + fast * 0.32 + rock * 0.12, wide: 0.14, bend: -0.22 - fast * 0.15 - rock * 0.16,
      tail: 2.95 + rock * 0.22, curl: rock * -0.2, mouth: 0.25 + fast * 0.2,
    });
  }

  /** Waiting on the start screen: looks about, scratches, yawns, dozes off. */
  sit(dt) {
    this.idle += dt;
    const t = this.time;
    const p = { ...SIT };
    p.chY += Math.sin(t * 2.2) * 0.035;
    p.hdY += Math.sin(t * 2.2 - 0.4) * 0.05;
    p.tail = 3.3 + Math.sin(t * 2.1) * 0.22;
    p.curl = -0.4 + Math.sin(t * 2.1 - 0.9) * 0.18;
    const i = this.idle;
    const loop = i % 26;
    const within = (a, b) => clamp(Math.min(loop - a, b - loop) * 4, 0, 1);
    if (i > 52) { // asleep: curled up, wakes with the start
      p.hipX = -0.55; p.hipY = 0.78; p.chX = 0.62; p.chY = 0.92; p.hdX = 1.25; p.hdY = 1.2 + Math.sin(t * 1.5) * 0.04;
      p.fnX = 1.75; p.ffX = 1.5; p.hnX = 0.35; p.hfX = 0.1; p.back = 0.75; p.wide = 0.4; p.bend = 0.5; p.lid = 1; p.tilt = -0.12; p.yaw = -0.85;
      p.tail = 3.16; p.curl = -0.1; p.mouth = 0;
      this.asleep = true;
      return p;
    }
    this.asleep = false;
    let k = within(3, 5.4); // looks back over the shoulder
    p.yaw = lerp(p.yaw, -1.5, k);
    p.tilt += k * 0.07;
    k = within(7, 9.6); // sees something above
    p.tilt += k * 0.3;
    p.back -= k * 0.05;
    p.wideEye = k * 0.6;
    k = within(12, 14.6); // scratches behind the ear
    if (k > 0) {
      const s = Math.sin(t * 34);
      p.hnX = lerp(p.hnX, 0.85 + s * 0.12, k);
      p.hnY = lerp(p.hnY, 2.75 + s * 0.22, k);
      p.tilt -= k * (0.3 + s * 0.02);
      p.hdX += k * 0.12;
      p.yaw = lerp(p.yaw, -0.95, k);
      p.joy = k > 0.5 ? 1 : 0;
      p.wide = lerp(p.wide, 0.55 + s * 0.06, k);
      p.hipX -= k * 0.12;
    }
    k = within(18, 20.6); // yawns
    p.mouth = lerp(p.mouth, 1.25, k);
    p.tilt += k * 0.26;
    p.back += k * 0.55;
    p.lid = Math.max(p.lid, k * 0.98);
    k = within(22, 24.5); // tail chase with the eyes
    p.yaw = lerp(p.yaw, -0.2, k);
    p.tail += k * Math.sin(t * 9) * 0.4;
    return p;
  }

  /** dt, world position of the feet, speed and climb in m/s, slope angle, floor height for the scarf. */
  update(dt, x, y, { v = 0, vy = 0, slope = 0, floor = () => 0, wind = 0, alpha = 1 } = {}) {
    this.time += dt;
    this.actT += dt;
    const goal = this.target(dt, v, vy, slope);
    const cur = this.cur;
    const snap = { run: 24, air: 15, glide: 14, slide: 20, tumble: 26, cheer: 12, fall: 14 }[this.act] ?? 7;
    // Paws in the gallop follow at once, the rest melts
    const quick = this.act === 'run' && this.actT > 0.12 ? 90 : snap;
    for (const key of KEYS) {
      const foot = key.length === 3 && /^[fh][nf][XY]$/.test(key);
      if (key === 'roll') cur.roll = this.act === 'tumble' ? goal.roll : this.act === 'fall' ? goal.roll : lerp(Math.abs(cur.roll) > 6 ? 0 : cur.roll, 0, ease(10, dt));
      else if (key === 'lift') cur.lift = lerp(cur.lift, goal.lift, ease(40, dt));
      else cur[key] = lerp(cur[key], goal[key], ease(foot ? quick : key === 'yaw' || key === 'tilt' ? Math.min(snap, 11) : snap, dt));
    }

    // Squash and stretch as a spring
    const h = Math.min(dt, 1 / 40);
    for (let i = 0; i < 2; i++) {
      this.squashV += ((1 - this.squash) * 420 - this.squashV * 21) * h * 0.5;
      this.squash += this.squashV * h * 0.5;
    }
    this.squash = clamp(this.squash, 0.62, 1.32);
    this.scare = Math.max(0, this.scare - dt);

    // Tail: three segments, each chasing the one before it
    const drag = clamp(vy * 0.012, -0.5, 0.5);
    let base = cur.tail - drag + slope;
    for (let i = 0; i < 3; i++) {
      const stiff = [190, 120, 85][i];
      for (let s = 0; s < 2; s++) {
        this.tailV[i] += ((base - this.tail[i]) * stiff - this.tailV[i] * 13) * h * 0.5;
        this.tail[i] += this.tailV[i] * h * 0.5;
      }
      base = this.tail[i] + cur.curl;
    }

    // Ears: springs, so that every bounce runs through them
    this.vyLag = lerp(this.vyLag, vy, ease(9, dt));
    const jerk = clamp((vy - this.vyLag) * 0.012, -0.5, 0.5);
    this.earTimer = (this.earTimer ?? 2) - dt;
    if (this.earTimer < 0) {
      this.earTimer = 1.2 + Math.random() * 3;
      if (this.act === 'sit' || this.act === 'stand') this.ears[Math.random() > 0.5 ? 0 : 1].vBack += 7;
    }
    for (const e of this.ears) {
      const lag = e.side > 0 ? 1 : 0.86;
      const scared = this.scare > 0 ? 1 : 0;
      const spring = (at, vel, goalValue, k, d) => {
        e[vel] += ((goalValue - e[at]) * k - e[vel] * d) * h;
        e[at] += e[vel] * h;
      };
      spring('back', 'vBack', scared ? -0.1 : cur.back + jerk, 260 * lag, 17);
      spring('bend', 'vBend', scared ? 0 : cur.bend - jerk * 1.4, 170 * lag, 12);
      spring('wide', 'vWide', scared ? 0.45 : cur.wide, 300 * lag, 20);
    }

    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.2;
    this.apply(dt, x, y, floor, v, vy, slope, wind, alpha);
  }

  apply(dt, x, y, floor, v = 0, vy = 0, slope = 0, wind = 0) {
    const c = this.cur;
    const j = joints(c, this.tail);
    j.forEach(([jx, jy, jz, a], i) => {
      const bone = this.bones[i];
      bone.position.set(jx, jy, jz);
      bone.rotation.z = a;
    });
    this.head.position.set(c.hdX, c.hdY, 0);
    this.head.rotation.set(0, c.yaw, c.tilt, 'ZYX');

    const nx = lerp(c.chX, c.hdX, 0.52);
    const ny = lerp(c.chY, c.hdY, 0.5);
    this.collar.position.set(nx, ny, 0);
    this.collar.rotation.set(0, 0, Math.atan2(c.hdY - c.chY, c.hdX - c.chX) - Math.PI / 2 + 0.12);

    for (const e of this.ears) {
      e.mesh.rotation.set((e.wide + 0.1) * e.side, -0.34 * e.side - 0.16, e.back, 'XZY');
      shapeEar(e.mesh.geometry, e.bend + (e.side > 0 ? 0 : 0.05), 1);
    }

    const blinking = this.blink < 0 ? 1 : 0;
    const shock = Math.max(c.wideEye, this.scare > 0 ? 1.1 : 0);
    const lid = this.scare > 0 ? 0 : Math.max(c.lid, blinking);
    for (const { ball, black, smile } of this.eyes) {
      const joy = c.joy > 0.5;
      const shut = joy || lid > 0.8;
      ball.visible = !shut;
      smile.visible = shut;
      smile.rotation.x = joy ? 0 : Math.PI;
      smile.position.y = joy ? -0.08 : 0.02;
      ball.scale.set(1 + shock * 0.2, (1 + shock * 0.2) * (1 - lid * 0.55), 1 + shock * 0.2);
      black.scale.setScalar(1 - shock * 0.16);
      if (this.act === 'dizzy' || (this.act === 'tumble' && this.actT > 0.6)) {
        black.position.set(0.13, Math.sin(this.time * 9) * 0.1, Math.cos(this.time * 9) * 0.09);
      } else black.position.set(0.13, 0, 0);
    }
    this.mouth.scale.set(1, clamp(c.mouth, 0.02, 1.4) * 1.05, clamp(0.5 + c.mouth * 0.5, 0.1, 1.1));
    this.mouth.position.y = -0.52 - c.mouth * 0.1;
    this.mouth.visible = c.mouth > 0.3;

    this.group.position.set(x, y + c.lift, 0);
    const pivot = Math.abs(c.roll) > 0.001 ? 1.7 : 0;
    const wide = 1 / Math.sqrt(this.squash);
    this.body.scale.set(wide, this.squash, wide);
    this.body.rotation.z = c.roll + (this.act === 'run' || this.act === 'slide' ? slope : 0);
    this.body.position.set(Math.sin(this.body.rotation.z) * pivot, pivot - Math.cos(this.body.rotation.z) * pivot, 0);

    // Scarf in world space
    this.group.updateMatrixWorld(true);
    const at = this.body.localToWorld(new THREE.Vector3(nx - 0.55, ny + 0.02, 0));
    const calm = this.act === 'sit' || this.act === 'dizzy' || this.act === 'stand' || this.act === 'cheer';
    const gust = calm ? -7 - Math.sin(this.time * 0.9) * 4 : 0;
    this.ribbons[0].length = lerp(this.ribbons[0].length, 0.28 + this.scarf * 0.72, ease(5, dt));
    this.ribbons[1].length = lerp(this.ribbons[1].length, this.scarf > 0.4 ? 0.2 + this.scarf * 0.8 : 0.12, ease(5, dt));
    this.ribbons[0].update(dt, at.x, at.y, gust + wind, calm ? 3 : 1.5 + v * 0.2, this.time, floor, 0.1);
    this.ribbons[1].update(dt, at.x + 0.1, at.y - 0.12, gust * 0.9 + wind, calm ? 1 : -2 + v * 0.06, this.time + 0.7, floor, 0.35);
  }

  set visible(on) {
    this.group.visible = on;
    for (const r of this.ribbons) r.mesh.visible = on;
  }

  destroy() {
    this.skin.skeleton.dispose();
    for (const r of this.ribbons) r.geometry.dispose();
    for (const m of this.materials) m.dispose();
  }
}
