// Draws a running sim with Three.js: everything is candy and glass from a few instanced shapes (about 20 draw calls).
import { THREE, createStage } from '../three-kit.js';
import { W, BW, BH } from './sim.js';
import { LOOKS, BALL, rgb } from './look.js';
import { ICONS } from './icons.js';

const TAU = Math.PI * 2;
const WHITE = [1, 1, 1];
const INK = rgb('#2b1016');
const CREAM = rgb('#fff6e4');
const RED = rgb(BALL);
const YELLOW = rgb('#ffcb2e');
const STEEL = rgb('#b9c6cf');
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const CANDY_VERT = `
attribute vec3 aColor; attribute vec4 aInfo;
varying vec3 vN; varying vec3 vP; varying vec3 vC; varying vec4 vI; varying vec3 vL;
void main(){
  vec3 sq = vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
  vN = normalize(mat3(instanceMatrix) * (normal / max(sq, vec3(1e-6))));
  vec4 p = modelMatrix * instanceMatrix * vec4(position,1.0);
  vP = p.xyz; vL = position; vC = aColor; vI = aInfo;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
// aInfo: x flash, y kind (0 candy, 1 glass, 2 metal, 3 matte), z damage 0..1, w seed
const CANDY_FRAG = `
precision highp float;
uniform vec3 uFloor; uniform float uTime;
varying vec3 vN; varying vec3 vP; varying vec3 vC; varying vec4 vI; varying vec3 vL;
float win(vec3 r, vec2 c, vec2 s, float e){ vec2 d = abs(r.xy - c) - s; return (1.0 - smoothstep(-e, e, max(d.x, d.y))) * step(0.0, r.z); }
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vP);
  vec3 r = reflect(-v, n);
  float nl = dot(n, normalize(vec3(-0.45, 0.72, 0.62)));
  float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 c = vC;
  float glass = step(0.5, vI.y) * step(vI.y, 1.5);
  float metal = step(1.5, vI.y) * step(vI.y, 2.5);
  float matte = step(2.5, vI.y);
  vec3 col = c * (0.72 + 0.36 * smoothstep(-0.6, 1.0, nl));
  // light that runs through the glass and leaves at the lower right
  float through = smoothstep(-0.5, 0.75, vL.x * 0.75 - vL.y * 1.5);
  vec3 inner = mix(c * 0.9, min(c * 1.12 + 0.14, vec3(1.0)), through);
  float top = smoothstep(0.75, 0.98, n.z);
  inner = mix(c * c * 0.82, inner, 0.35 + 0.65 * top);
  float cut = vL.x * 1.1 + vL.y * 1.6 + vI.w * 0.6;
  inner += top * 0.13 * (smoothstep(0.0, 0.02, fract(cut)) - smoothstep(0.22, 0.24, fract(cut)));
  col = mix(col, inner * (0.86 + 0.24 * smoothstep(-0.7, 1.0, nl)), glass);
  float band = 0.5 + 0.5 * sin(r.y * 7.0 + r.x * 2.0);
  col = mix(col, c * (0.62 + 0.55 * band), metal);
  col += uFloor * max(-n.y, 0.0) * 0.2;
  float gloss = 1.0 - matte;
  col += (win(r, vec2(-0.36, 0.52), vec2(0.17, 0.12), 0.05) * 0.75 + win(r, vec2(0.42, -0.5), vec2(0.2, 0.05), 0.05) * 0.22) * gloss;
  // a slow gleam over the whole wall
  float g = vP.x * 0.5 + vP.y * 0.8 - uTime * 3.0;
  col += (1.0 - smoothstep(0.0, 0.35, abs(mod(g, 17.0) - 8.0))) * 0.16 * gloss;
  col = mix(col, vec3(1.0), fr * 0.42 * gloss);
  col = mix(col, vec3(1.0, 0.98, 0.9), clamp(vI.x, 0.0, 1.0) * 0.8);
  gl_FragColor = vec4(col, 1.0);
}`;
const QUAD_VERT = `
attribute vec4 aColor; attribute vec4 aInfo;
varying vec2 vU; varying vec4 vC; varying vec4 vI;
void main(){ vU = position.xy * 2.0; vC = aColor; vI = aInfo; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position,1.0); }`;
// aInfo: x shape (0 soft disc, 1 disc, 2 bar, 3 ring, 4 shadow of a stone, 5 light bar, 6 atlas), y/z atlas cell, w parameter
const QUAD_FRAG = `
precision highp float;
uniform sampler2D uAtlas; varying vec2 vU; varying vec4 vC; varying vec4 vI;
void main(){
  float d = length(vU); float a = 0.0; vec3 c = vC.rgb;
  float s = floor(vI.x + 0.5);
  if (s < 0.5) a = pow(max(0.0, 1.0 - d), 1.6);
  else if (s < 1.5) a = 1.0 - smoothstep(0.9, 1.0, d);
  else if (s < 2.5) a = 1.0 - smoothstep(0.7, 1.0, abs(vU.y));
  else if (s < 3.5) a = smoothstep(1.0 - vI.w - 0.06, 1.0 - vI.w, d) * (1.0 - smoothstep(0.94, 1.0, d));
  else if (s < 4.5) { vec2 q = max(abs(vU) - vec2(0.62, 0.42), 0.0) / vec2(0.38, 0.58); a = pow(max(0.0, 1.0 - length(q)), 1.5); }
  else if (s < 5.5) { float y = abs(vU.y); a = 1.0 - smoothstep(0.82, 1.0, y); c = mix(vec3(1.0), c, smoothstep(0.3, 0.55, y)); }
  else { vec4 t = texture2D(uAtlas, vec2((vI.y + vU.x * 0.5 + 0.5) / 7.0, 1.0 - (vI.z + 0.5 - vU.y * 0.5) / 7.0)); a = t.a; c *= t.rgb; }
  a *= vC.a; if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
}`;
const FLOOR_FRAG = `
precision highp float;
uniform vec3 uIn; uniform vec3 uOut; uniform vec3 uLine; uniform float uKind; uniform float uTime; uniform float uH; uniform float uPulse;
varying vec2 vP;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main(){
  vec2 p = vP; float hh = uH * 0.5;
  vec2 q = abs(p) - vec2(6.0, hh);
  float inside = step(max(q.x, q.y), 0.0);
  float m = 0.0;
  if (uKind < 0.5) { vec2 g = vec2(p.x + p.y, p.x - p.y) / 2.4; vec2 f = abs(fract(g) - 0.5); float e = max(f.x, f.y); m = smoothstep(0.475, 0.49, e) * 0.55 + (hash(floor(g)) - 0.5) * 0.22; }
  else if (uKind < 1.5) { float s = fract((p.x + p.y) * 0.32); m = smoothstep(0.48, 0.5, s) * (1.0 - smoothstep(0.98, 1.0, s)) * 0.36; }
  else if (uKind < 2.5) { vec2 k = p - vec2(0.0, hh - 5.0); float d = length(k); float a = atan(k.y, k.x); float t = abs(fract(a / 6.28318 * 60.0) - 0.5); m = (1.0 - smoothstep(0.02, 0.05, abs(fract(d / 1.7) - 0.5))) * 0.5 + smoothstep(0.42, 0.46, t) * step(abs(d - 5.4), 0.28) * 0.7; }
  else if (uKind < 3.5) { vec2 w = p * 0.9; float t = uTime * 0.5; float c = 0.0; for (int i = 0; i < 3; i++) { float f = float(i) + 1.0; w += vec2(sin(w.y * 1.2 + t * f * 0.6), cos(w.x * 1.1 - t * 0.7)) * 0.55; c += abs(sin(w.x + w.y * 0.6)); } m = pow(max(0.0, 1.0 - c / 2.4), 2.2) * 0.75; }
  else { vec2 g = floor(p * 1.1); vec2 f = fract(p * 1.1) - 0.5; float h = hash(g); vec2 o = vec2(hash(g + 3.0), hash(g + 7.0)) * 0.6 - 0.3; vec2 z = abs(f - o); float r = 0.05 + 0.09 * hash(g + 9.0); m = step(0.72, h) * (1.0 - smoothstep(r * 0.8, r, z.x + z.y + sqrt(z.x * z.y) * 2.5)) * (0.55 + 0.35 * sin(uTime * 1.5 + h * 40.0)); }
  vec3 c = mix(uOut, uIn, inside);
  c = mix(c, uLine, m * mix(0.5, 0.62, inside));
  // warm light from the upper left, shadow of the rails
  float light = 1.06 - 0.2 * smoothstep(-6.0, 10.0, p.x * 0.6 - p.y * 0.55);
  c *= light;
  float edge = min(p.x + 6.0, hh - p.y);
  c *= 1.0 - inside * 0.26 * (1.0 - smoothstep(0.0, 0.75, edge));
  float far = max(q.x, q.y);
  c *= 1.0 - (1.0 - inside) * 0.2 * (1.0 - smoothstep(0.2, 1.6, far));
  c = mix(c, vec3(1.0, 0.96, 0.82), uPulse * 0.3 * inside);
  gl_FragColor = vec4(c, 1.0);
}`;

const dummy = new THREE.Object3D();

/** One instanced shape that is refilled every frame. */
class Batch {
  constructor(geometry, material, max, colorSize, order) {
    this.max = max;
    this.size = colorSize;
    const g = geometry;
    this.color = new THREE.InstancedBufferAttribute(new Float32Array(max * colorSize), colorSize).setUsage(THREE.DynamicDrawUsage);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aColor', this.color);
    g.setAttribute('aInfo', this.info);
    this.mesh = new THREE.InstancedMesh(g, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.n = 0;
  }

  begin() { this.n = 0; }

  put(matrix, col, alpha, a, b, c, d) {
    if (this.n >= this.max) return;
    const i = this.n++;
    matrix.toArray(this.mesh.instanceMatrix.array, i * 16);
    const k = i * this.size;
    this.color.array[k] = col[0];
    this.color.array[k + 1] = col[1];
    this.color.array[k + 2] = col[2];
    if (this.size === 4) this.color.array[k + 3] = alpha;
    this.info.array.set([a, b, c, d], i * 4);
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    for (const [attr, size] of [[this.mesh.instanceMatrix, 16], [this.color, this.size], [this.info, 4]]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.n * size);
      attr.needsUpdate = true;
    }
  }
}

function gearShape(teeth = 10) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * TAU;
    const r = i % 4 < 2 ? 1 : 0.8;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(r, 0);
  }
  s.holes.push(new THREE.Path().absarc(0, 0, 0.34, 0, TAU));
  return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, steps: 1 }).translate(0, 0, -0.15);
}

/* ---- Atlas: symbols, mirrors, cracks ---- */

const CELLS = ['bombe', 'prisma', 'haken', 'gelee', 'brause', 'tick', 'tack', 'aufzug', 'fisch', 'nova', 'schatz',
  'dreier', 'breit', 'kanone', 'glut', 'magnet', 'zuender', 'netz', 'riese', 'zeitlupe', 'herz', 'turbo', 'nadel',
  '/', '\\', 'riss1', 'riss2', 'panzer', 'doppelt', 'niete', 'geist'];
const cellOf = Object.fromEntries(CELLS.map((id, i) => [id, [i % 7, Math.floor(i / 7)]]));

function makeAtlas() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S * 7;
  const g = canvas.getContext('2d');
  const line = (w, style, pts) => {
    g.lineWidth = w;
    g.strokeStyle = style;
    g.beginPath();
    pts.forEach(([x, y], i) => (x === null ? 0 : i && pts[i - 1][0] !== null ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  g.lineCap = g.lineJoin = 'round';
  CELLS.forEach((id, i) => {
    g.save();
    g.translate((i % 7) * S, Math.floor(i / 7) * S);
    g.beginPath();
    g.rect(1, 1, S - 2, S - 2);
    g.clip();
    if (ICONS[id]) {
      g.translate(10, 10);
      g.scale(4.5, 4.5);
      g.fillStyle = '#fff';
      g.fill(new Path2D(ICONS[id]), 'evenodd');
    } else if (id === '/' || id === '\\') {
      const pts = id === '/' ? [[16, 112], [112, 16]] : [[16, 16], [112, 112]];
      line(30, '#0b4a55', pts);
      line(20, '#e9fbff', pts);
      line(6, '#9fd9e6', pts);
    } else if (id.startsWith('riss')) {
      line(7, 'rgba(60,20,20,.75)', [[30, 4], [48, 50], [38, 78], [62, 124], [null], [48, 50], [84, 62], [98, 40]]);
      if (id === 'riss2') line(7, 'rgba(60,20,20,.75)', [[84, 62], [92, 96], [120, 112], [null], [38, 78], [8, 92], [null], [98, 40], [92, 4]]);
      g.translate(4, 3);
      line(3, 'rgba(255,255,255,.8)', [[30, 4], [48, 50], [38, 78], [62, 124], [null], [48, 50], [84, 62], [98, 40]]);
    } else if (id === 'panzer') {
      g.lineWidth = 20;
      g.strokeStyle = '#fff';
      g.strokeRect(12, 16, 104, 96);
      g.fillStyle = '#fff';
      for (const x of [44, 64, 84]) { g.beginPath(); g.arc(x, 64, 8, 0, TAU); g.fill(); }
    } else if (id === 'doppelt') {
      g.lineWidth = 9;
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.beginPath();
      g.roundRect(16, 24, 96, 80, 16);
      g.stroke();
    } else if (id === 'niete') {
      g.fillStyle = '#4b6470';
      for (const [x, y] of [[18, 28], [110, 28], [18, 100], [110, 100]]) { g.beginPath(); g.ellipse(x, y, 6, 10, 0, 0, TAU); g.fill(); }
      line(5, 'rgba(75,100,112,.6)', [[36, 90], [70, 38], [null], [58, 90], [92, 38]]);
    } else if (id === 'geist') {
      g.lineWidth = 7;
      g.strokeStyle = '#fff';
      g.setLineDash([16, 14]);
      g.beginPath();
      g.roundRect(8, 12, 112, 104, 22);
      g.stroke();
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(canvas);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

const STONE_ICON = { '*': 'bombe', P: 'prisma', K: 'haken', J: 'gelee', S: 'brause', T: 'tick', t: 'tack', R: 'aufzug', U: 'fisch', N: 'nova', $: 'schatz' };

export function createView(host) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = createStage(host, { background: '#18ab9f', fov: 26, shadows: false, continuous: true, environment: 0 });
  stage.renderer.toneMapping = THREE.NoToneMapping;
  stage.scene.background = null;
  const { scene, camera } = stage;

  const candyU = { uFloor: { value: new THREE.Vector3(0.1, 0.6, 0.6) }, uTime: { value: 0 } };
  const candy = new THREE.ShaderMaterial({ vertexShader: CANDY_VERT, fragmentShader: CANDY_FRAG, uniforms: candyU });
  const atlas = makeAtlas();
  const quadU = { uAtlas: { value: atlas } };
  const quadMat = (over) => new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: QUAD_FRAG, uniforms: quadU, transparent: true, depthWrite: false, depthTest: !over });
  const floorU = { uIn: { value: new THREE.Vector3() }, uOut: { value: new THREE.Vector3() }, uLine: { value: new THREE.Vector3() }, uKind: { value: 0 }, uTime: { value: 0 }, uH: { value: 15 }, uPulse: { value: 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 90), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: FLOOR_FRAG, uniforms: floorU, depthWrite: false,
  }));
  floor.position.z = -0.34;
  floor.renderOrder = -5;
  scene.add(floor);

  const quad = () => new THREE.PlaneGeometry(1, 1);
  const B = {
    under: new Batch(quad(), quadMat(false), 700, 4, -2),
    stone: new Batch(new THREE.RoundedBoxGeometry(BW, BH, 0.42, 3, 0.13), candy, 340, 3, 0),
    ball: new Batch(new THREE.SphereGeometry(1, 28, 20), candy, 420, 3, 1),
    gem: new Batch(new THREE.OctahedronGeometry(1, 0), candy, 120, 3, 0),
    shard: new Batch(new THREE.TetrahedronGeometry(1, 0), candy, 460, 3, 1),
    tube: new Batch(new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2), candy, 120, 3, 0),
    cone: new Batch(new THREE.ConeGeometry(1, 1, 16), candy, 90, 3, 0),
    ring: new Batch(new THREE.TorusGeometry(1, 0.13, 10, 40), candy, 60, 3, 0),
    gear: new Batch(gearShape(), candy, 40, 3, 0),
    box: new Batch(new THREE.RoundedBoxGeometry(1, 1, 1, 3, 0.16), candy, 90, 3, 0),
    decal: new Batch(quad(), quadMat(false), 420, 4, 3),
    over: new Batch(quad(), quadMat(true), 900, 4, 8),
  };
  for (const b of Object.values(B)) scene.add(b.mesh);

  let H = 15;
  let look = LOOKS[0];
  let cols = look.c.map(rgb);
  let world = 0;
  let inset = { l: 0, t: 0, r: 0, b: 0 };
  let time = 0;
  let shake = 0;
  let pulse = 0;
  let props = [];
  let bossSeen = null;
  const shards = [];
  const beams = [];
  const waves = [];
  const trails = new Map();
  const X = (x) => x - W / 2;
  const Y = (y) => H / 2 - y;

  /* ---- Drawing helpers ---- */

  function solid(batch, x, y, z, sx, sy, sz, col, { rx = 0, ry = 0, rz = 0, flash = 0, kind = 0, seed = 0 } = {}) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    batch.put(dummy.matrix, col, 1, flash, kind, 0, seed);
  }

  function flat(batch, shape, x, y, z, w, h, col, alpha, rot = 0, a = 0, b = 0, c = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, rot);
    dummy.scale.set(w, h, 1);
    dummy.updateMatrix();
    batch.put(dummy.matrix, col, alpha, shape, a, b, c);
  }

  const icon = (batch, id, x, y, z, w, h, col, alpha = 1, rot = 0) => {
    const [cx, cy] = cellOf[id];
    flat(batch, 6, x, y, z, w, h, col, alpha, rot, cx, cy);
  };

  function bar(batch, shape, x0, y0, x1, y1, z, w, col, alpha) {
    flat(batch, shape, (x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(x1 - x0, y1 - y0) + w * 0.4, w, col, alpha, Math.atan2(y1 - y0, x1 - x0));
  }

  /** Eyes like on the box: white, dark pupils that look at (tx, ty), brows by mood. */
  function face(x, y, z, r, tx, ty, mood = 0) {
    const d = Math.hypot(tx - x, ty - y) || 1;
    const lx = ((tx - x) / d) * r * 0.1;
    const ly = ((ty - y) / d) * r * 0.1;
    for (const s of [-1, 1]) {
      solid(B.ball, x + s * r * 0.36, y + r * 0.16, z + r * 0.8, r * 0.27, r * 0.33, r * 0.2, WHITE);
      solid(B.ball, x + s * r * 0.36 + lx, y + r * 0.16 + ly, z + r * 0.95, r * 0.14, r * 0.17, r * 0.12, INK);
      if (mood) solid(B.box, x + s * r * 0.4, y + r * 0.6, z + r * 0.86, r * 0.42, r * 0.11, r * 0.12, INK, { rz: s * mood * 0.4 });
    }
  }

  /* ---- Fit: the field exactly fills the free area ---- */

  let size = [1, 1];
  const v3 = new THREE.Vector3();
  function fit() {
    const [w, h] = size;
    const tilt = 0.15;
    const dist = 42;
    camera.near = 5;
    camera.far = 120;
    camera.position.set(0, -Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    let x0 = 9; let x1 = -9; let y0 = 9; let y1 = -9;
    for (const [px, py] of [[-6.34, -H / 2], [6.34, -H / 2], [-6.34, H / 2 + 0.1], [6.34, H / 2 + 0.1]]) {
      v3.set(px, py, 0).project(camera);
      x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y);
    }
    const aw = w - inset.l - inset.r;
    const ah = h - inset.t - inset.b;
    // Never wider than the free area; a few percent of vertical stretch do not show.
    const kx = Math.min(aw / (((x1 - x0) / 2) * w), ah / (((y1 - y0) / 2) * h));
    const ky = clamp(ah / (((y1 - y0) / 2) * h), kx, kx * 1.05);
    const cx = ((inset.l + aw / 2) / w) * 2 - 1;
    const cy = 1 - ((inset.t + ah / 2) / h) * 2;
    const m = new THREE.Matrix4().set(kx, 0, 0, cx - ((x0 + x1) / 2) * kx, 0, ky, 0, cy - ((y0 + y1) / 2) * ky, 0, 0, 1, 0, 0, 0, 0, 1);
    camera.projectionMatrix.premultiply(m);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  /* ---- Scenery left and right of the field ---- */

  function buildProps() {
    let seed = 7 + world;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    props = [];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      props.push({ x: side * (7.6 + rnd() * 9), y: -H / 2 + 0.6 + ((Math.floor(i / 2) + rnd() * 0.7) / 13) * (H + 1), s: 0.55 + rnd() * 0.75, c: Math.floor(rnd() * 5), k: Math.floor(rnd() * 3), p: rnd() * TAU, side });
    }
  }

  function drawProps() {
    if (size[0] < size[1] * 0.8) return;
    for (const p of props) {
      const bob = calm ? 0 : Math.sin(time * 0.8 + p.p) * 0.12;
      const y = p.y + bob;
      const s = p.s;
      const c = cols[p.c];
      const spin = calm ? p.p : time * 0.25 * p.side + p.p;
      flat(B.under, 0, p.x + 0.25, y - 0.35, -0.33, s * 3, s * 2.6, rgb(look.ink), 0.25);
      if (world === 0) {
        if (p.k === 0) solid(B.gem, p.x, y, 0.3, s * 0.75, s * 1.05, s * 0.75, c, { ry: spin, kind: 1 });
        else if (p.k === 1) solid(B.stone, p.x, y, 0, s * 1.5, s * 1.5, s * 1.5, c, { rz: p.p, kind: 1, seed: p.p });
        else { solid(B.shard, p.x, y, 0.3, s, s, s, c, { rx: spin, ry: p.p, kind: 1 }); }
      } else if (world === 1) {
        if (p.k === 0) { // lollipop
          solid(B.box, p.x, y - s * 1.2, 0, s * 0.14, s * 1.6, s * 0.14, WHITE);
          solid(B.ball, p.x, y, 0.1, s * 0.85, s * 0.85, s * 0.3, c);
          for (const q of [0.62, 0.32]) solid(B.ring, p.x, y, 0.1 + s * 0.24, s * q, s * q, s * 0.4, WHITE);
        } else if (p.k === 1) { // wrapped sweet
          solid(B.ball, p.x, y, 0.2, s * 0.62, s * 0.5, s * 0.5, c, { rz: p.p });
          for (const q of [0, Math.PI]) solid(B.cone, p.x + Math.cos(p.p + q) * s * 0.85, y + Math.sin(p.p + q) * s * 0.85, 0.2, s * 0.4, s * 0.5, s * 0.2, c, { rz: p.p + q + Math.PI / 2 });
        } else solid(B.stone, p.x, y, 0, s * 1.3, s * 1.5, s * 1.5, c, { rz: p.p * 0.2 });
      } else if (world === 2) {
        solid(B.gear, p.x, y, 0, s * 1.15, s * 1.15, s * 0.9, c, { rz: spin * 2 });
        solid(B.ball, p.x, y, 0.15, s * 0.3, s * 0.3, s * 0.25, CREAM);
      } else if (world === 3) {
        if (p.k === 0) { // coral
          for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i - 2) * 0.42 + Math.sin(time + p.p) * 0.05; for (let q = 1; q < 5; q++) solid(B.ball, p.x + Math.cos(a) * q * 0.3 * s, y - s * 0.6 + Math.sin(a) * q * 0.34 * s, 0.1, s * (0.26 - q * 0.025), s * (0.26 - q * 0.025), s * 0.24, c); }
        } else if (p.k === 1) { for (let i = 0; i < 3; i++) flat(B.over, 3, p.x + Math.sin(time + i * 2 + p.p) * 0.3, y + i * 0.7 * s, 0.4, s * (0.8 - i * 0.2), s * (0.8 - i * 0.2), WHITE, 0.7, 0, 0, 0, 0.14); }
        else { // little fish
          const dir = -p.side;
          solid(B.ball, p.x, y, 0.2, s * 0.62, s * 0.44, s * 0.3, c);
          solid(B.cone, p.x - dir * s * 0.75, y, 0.2, s * 0.38, s * 0.5, s * 0.14, c, { rz: dir * -Math.PI / 2 + Math.sin(time * 6 + p.p) * 0.2 });
          solid(B.ball, p.x + dir * s * 0.32, y + s * 0.1, 0.2 + s * 0.27, s * 0.13, s * 0.13, s * 0.08, WHITE);
          solid(B.ball, p.x + dir * s * 0.35, y + s * 0.1, 0.2 + s * 0.34, s * 0.07, s * 0.07, s * 0.05, INK);
        }
      } else if (p.k === 0) planet(p.x, y, 0.2, s * 0.75, c, cols[(p.c + 2) % 5]);
      else if (p.k === 1) solid(B.gem, p.x, y, 0.2, s * 0.55, s * 0.55, s * 0.3, YELLOW, { rz: spin });
      else solid(B.ball, p.x, y, 0.1, s * 0.45, s * 0.42, s * 0.4, c, { kind: 3 });
    }
  }

  function planet(x, y, z, r, c, c2) {
    solid(B.ball, x, y, z, r, r, r, c);
    solid(B.ring, x, y, z, r * 1.55, r * 1.55, r * 0.7, c2, { rx: 1.2, ry: 0.35 });
    solid(B.ball, x - r * 0.3, y + r * 0.35, z + r * 0.72, r * 0.2, r * 0.17, r * 0.12, mix(c, INK, 0.18), { kind: 3 });
  }

  /* ---- Effects ---- */

  function splash(x, y, col, n, force = 1, kind = 1) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      if (shards.length > 440) shards.shift();
      const a = Math.random() * TAU;
      const v = (1.5 + Math.random() * 6) * force;
      shards.push({
        x: X(x) + (Math.random() - 0.5) * 0.7, y: Y(y) + (Math.random() - 0.5) * 0.35, z: Math.random() * 0.3,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2.5, vz: 1 + Math.random() * 7 * force, s: 0.07 + Math.random() * 0.15,
        rx: Math.random() * 6, ry: Math.random() * 6, sx: (Math.random() - 0.5) * 18, sy: (Math.random() - 0.5) * 18, t: 1 + Math.random() * 0.7, col, kind,
      });
    }
  }

  const ring = (x, y, r, col, t = 0.35, w = 0.16) => waves.push({ x: X(x), y: Y(y), r, col, t, max: t, w });

  function event(e, sim) {
    if (e.k === 'kill') {
      const c = colorOf(e.b);
      splash(e.b.x, e.b.y, c, e.b.max > 1 ? 11 : 8, e.caught ? 1.4 : 1);
      ring(e.b.x, e.b.y, 0.75, mix(c, WHITE, 0.5), 0.22);
      shake = Math.min(1, shake + 0.045);
    } else if (e.k === 'crack') splash(e.x, e.y, colorOf(e.b), 3, 0.6);
    else if (e.k === 'steel') { splash(e.x, e.y, WHITE, 2, 0.6); }
    else if (e.k === 'boom') {
      ring(e.x, e.y, e.r * 1.25, YELLOW, 0.4, 0.3);
      ring(e.x, e.y, e.r * 0.95, WHITE, 0.28, 0.5);
      splash(e.x, e.y, cols[0], 14, 1.8);
      shake = Math.min(1, shake + 0.35);
    } else if (e.k === 'beam') beams.push({ ...e, t: 0 });
    else if (e.k === 'bolt') beams.push({ kind: 'blitz', pts: zigzag(e), len: 1, t: 0 });
    else if (e.k === 'smash') {
      ring(e.x, e.y, e.perfect ? 2.6 : 1.5, e.perfect ? YELLOW : WHITE, 0.35, 0.22);
      splash(e.x, e.y, e.perfect ? YELLOW : WHITE, e.perfect ? 16 : 7, 1.3, 0);
      shake = Math.min(1, shake + (e.perfect ? 0.5 : 0.22));
    } else if (e.k === 'launch') ring(e.x, e.y, 1.3, WHITE, 0.3);
    else if (e.k === 'pad') ring(e.x, e.y + 0.2, 0.7, WHITE, 0.2);
    else if (e.k === 'hurt') { splash(e.x, sim.padY, CREAM, 18, 1.3, 0); shake = 1; }
    else if (e.k === 'bossHit') { ring(e.x, e.y, 0.9 + e.d * 0.2, WHITE, 0.25); splash(e.x, e.y, cols[3], 5 + e.d * 2, 1.2); shake = Math.min(1, shake + 0.1 * e.d); }
    else if (e.k === 'phase' || e.k === 'bossDead') { for (let i = 1; i < 4; i++) ring(e.x, e.y, i * 1.8, i % 2 ? YELLOW : WHITE, 0.3 + i * 0.15, 0.2); splash(e.x, e.y, YELLOW, e.k === 'bossDead' ? 110 : 30, 2.4); shake = 1; pulse = 1; }
    else if (e.k === 'take') { ring(e.x, e.y, 1.8, YELLOW, 0.4, 0.2); }
    else if (e.k === 'portal') { ring(e.x0, e.y0, 1.2, WHITE, 0.3); ring(e.x1, e.y1, 1.2, WHITE, 0.3); }
    else if (e.k === 'net') ring(e.x, e.y - 0.3, 2.2, WHITE, 0.4);
    else if (e.k === 'return') { ring(e.x, e.y, 1.4, YELLOW, 0.3); shake = Math.min(1, shake + 0.2); }
    else if (e.k === 'pop') splash(e.x, e.y, cols[3], 6);
    else if (e.k === 'clear') { pulse = 1; for (const b of sim.bricks) if (b.alive) splash(b.x, b.y, colorOf(b), 5, 1.2); for (let i = 0; i < 12; i++) splash(1 + i * 0.9, sim.top + 3 + (i % 3), cols[i % 5], 7, 2); }
    else if (e.k === 'avalanche') shake = Math.min(1, shake + 0.05 * e.n);
  }

  function zigzag(e) {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const k = i / 6;
      const j = i && i < 6 ? 0.5 : 0;
      pts.push({ x: e.x0 + (e.x1 - e.x0) * k + (Math.random() - 0.5) * j, y: e.y0 + (e.y1 - e.y0) * k + (Math.random() - 0.5) * j });
    }
    return pts;
  }

  function colorOf(b) {
    if (b.solid) return STEEL;
    if (b.type === '@') return YELLOW;
    return cols[b.color] || cols[0];
  }

  /* ---- Frame ---- */

  const inkOn = (c) => (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 > 0.62 ? INK : WHITE);

  function drawStone(b, sim) {
    const drop = b.enter > 0 ? -7 * Math.min(1, b.enter / 0.75) ** 2 : 0;
    const x = X(b.x);
    const y = Y(b.y + drop);
    const rz = -b.a;
    const c = colorOf(b);
    const sx = b.w / BW;
    const sy = b.h / BH;
    const pop = 1 + b.flash * 0.06;
    if (b.ghost && !(b.enter > 0)) {
      icon(B.decal, 'geist', x, y, 0, b.w, b.h, mix(c, WHITE, 0.4), 0.85, rz);
      icon(B.decal, STONE_ICON[b.type] || 'tick', x, y, 0.01, 0.3, 0.3, WHITE, 0.7);
      return;
    }
    if (b.w > 0.15) flat(B.under, 4, x + 0.12, y - 0.2, -0.32, b.w * 1.5, b.h * 1.75, rgb(look.ink), 0.34, rz);
    const kind = b.solid ? 2 : b.type === 'J' || b.color === 4 || b.color === 1 ? 0 : 1;
    const wob = b.type === 'J' ? 1 + Math.sin(time * 5 + b.id) * 0.04 + b.flash * 0.2 : 1;
    // Coloured light on the floor next to a glass stone
    if (kind === 1 && b.w > 0.3) flat(B.under, 0, x + 0.16, y - 0.36, -0.31, b.w * 1.25, b.h * 1.3, mix(c, WHITE, 0.35), 0.7, rz);
    solid(B.stone, x, y, b.fall ? 0.3 : 0, sx * pop * wob, sy * pop * (2 - wob), 1, c, { rz, flash: b.flash, kind, seed: (b.id * 0.37) % 1 });
    const z = 0.225;
    const ink = inkOn(c);
    if (b.type === '/' || b.type === '\\') icon(B.decal, b.type, x, y, z, b.w * 0.86, b.h * 0.92, WHITE);
    else if (b.type === '#') icon(B.decal, 'niete', x, y, z, b.w * 0.92, b.h * 0.9, WHITE, 1, rz);
    else if (b.type === '@') icon(B.decal, 'panzer', x, y, z, b.w * 0.88, b.h * 0.86, rgb('#a35b00'), 1, rz);
    else if (STONE_ICON[b.type]) icon(B.decal, STONE_ICON[b.type], x, y, z, 0.47 * sy, 0.47 * sy, ink, 1, b.type === 'N' ? time * 2 : 0);
    else if (b.hp > 1 && b.w > 0.4) icon(B.decal, 'doppelt', x, y, z, b.w * 0.9, b.h * 0.92, ink === INK ? mix(c, INK, 0.55) : WHITE, 0.9, rz);
    if (b.hp < b.max && b.w > 0.4) icon(B.decal, b.max - b.hp > 1 ? 'riss2' : 'riss1', x, y, z + 0.01, b.w * 0.95, b.h * 0.95, WHITE, 1, rz + (b.id % 2 ? Math.PI : 0));
  }

  function drawBoss(b, sim) {
    if (b.dead) return;
    const x = X(b.x);
    const y = Y(b.y);
    const r = b.r;
    const f = b.flash * 0.6;
    const target = sim.balls[0] || sim.pad;
    const tx = X(target.x);
    const ty = Y(target.y ?? sim.padY);
    const angry = 0.5 + b.phase * 0.5;
    const puff = b.act ? 1 + Math.sin(time * 40) * 0.025 + 0.06 : 1 + Math.sin(time * 3) * 0.015;
    const R = r * puff;
    flat(B.under, 0, x + 0.4, y - 0.7, -0.33, r * 4, r * 3.6, rgb(look.ink), 0.55);
    const o = { flash: f };
    if (b.kind === 'kristall') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + time * 0.3; solid(B.gem, x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62, -0.1, R * 0.42, R * 0.42, R * 0.4, cols[i % 2 ? 2 : 3], { ...o, kind: 1, rz: a }); }
      solid(B.gem, x, y - R * 0.12, 0, R * 1.3, R * 1.25, R * 0.75, cols[3], { ...o, kind: 1 });
      for (let i = -2; i <= 2; i++) solid(B.cone, x + i * R * 0.2, y + R * (1.08 - Math.abs(i) * 0.14), 0.1, R * 0.15, R * (0.62 - Math.abs(i) * 0.1), R * 0.15, YELLOW, { ...o, rz: -i * 0.18 });
    } else if (b.kind === 'automat') {
      solid(B.box, x, y - R * 0.95, 0, R * 1.5, R * 0.6, R * 0.9, cols[3], o);
      solid(B.ball, x, y, 0, R, R, R * 0.7, mix(cols[4], cols[2], 0.25), o);
      for (let i = 0; i < 14; i++) { const a = i * 2.4 + Math.sin(time * 0.7 + i) * 0.2; const q = Math.sqrt(i / 14) * R * 0.88; solid(B.ball, x + Math.cos(a) * q, y - R * 0.05 + Math.sin(a) * q, R * 0.55 * Math.sqrt(1 - (q / R) ** 2) , R * 0.17, R * 0.17, R * 0.17, cols[i % 4], o); }
      solid(B.box, x, y + R * 0.98, 0, R * 0.9, R * 0.24, R * 0.7, cols[3], o);
      solid(B.box, x, y - R * 0.98, R * 0.45, R * 0.5, R * 0.3, R * 0.14, INK);
    } else if (b.kind === 'uhr') {
      for (const s of [-1, 1]) solid(B.ball, x + s * R * 0.72, y + R * 0.86, 0, R * 0.36, R * 0.3, R * 0.3, YELLOW, o);
      solid(B.ring, x, y, 0.1, R * 0.94, R * 0.94, R, cols[3], o);
      solid(B.ball, x, y, -0.05, R * 0.94, R * 0.94, R * 0.35, CREAM, o);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; solid(B.box, x + Math.cos(a) * R * 0.76, y + Math.sin(a) * R * 0.76, R * 0.28, R * 0.13, R * 0.06, 0.08, INK, { rz: a }); }
    } else if (b.kind === 'krake') {
      solid(B.ball, x, y + R * 0.2, 0, R, R * 0.95, R * 0.75, cols[3], o);
      for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; for (let q = 0; q < 4; q++) solid(B.ball, x + u * R * (0.8 + q * 0.08) + Math.sin(time * 4 + i + q) * 0.08, y - R * (0.55 + q * 0.2), 0, R * (0.24 - q * 0.035), R * 0.2, R * 0.2, cols[3], o); }
      for (const [dx, dy] of [[-0.6, 0.6], [0.5, 0.75], [0.1, 0.92]]) solid(B.ball, x + dx * R, y + dy * R, R * 0.4, R * 0.14, R * 0.12, R * 0.1, mix(cols[3], WHITE, 0.5), o);
    } else {
      for (let i = 0; i < 3; i++) flat(B.under, 3, x, y, -0.2 + i * 0.01, R * (3.6 + i), R * (3.6 + i), i % 2 ? YELLOW : cols[3], 0.75 - i * 0.15, 0, 0, 0, 0.1 + 0.03 * Math.sin(time * 3 + i));
      solid(B.ball, x, y, 0, R * 0.95, R * 0.95, R * 0.7, rgb('#4a1240'), o);
      solid(B.ring, x, y, 0.1, R * 1.25, R * 1.25, R * 0.8, cols[0], { ...o, rx: 1.1, ry: Math.sin(time) * 0.3 });
      solid(B.ball, x, y - R * 0.4, R * 0.6, R * 0.34, R * (0.2 + (b.act ? 0.12 : 0)), R * 0.1, YELLOW);
      solid(B.ball, x, y - R * 0.4, R * 0.65, R * 0.26, R * (0.12 + (b.act ? 0.12 : 0)), R * 0.1, INK);
    }
    face(x, y, b.kind === 'automat' ? R * 0.1 : -R * 0.15, R * 0.92, tx, ty, angry);
    if (b.act) flat(B.over, 3, x, y, 0.6, R * 3 * (0.6 + b.act.t), R * 3 * (0.6 + b.act.t), YELLOW, 0.8, 0, 0, 0, 0.08);
  }

  function drawPad(sim) {
    const p = sim.pad;
    const x = X(p.x);
    const swing = Math.sin(Math.min(1, p.lift) * Math.PI) * 0.3 + p.lift * 0.05;
    const y = Y(sim.padY) + swing;
    const h = 0.2;
    const w = Math.max(0.3, p.w - h * 2);
    const hurt = p.safe > 0 && Math.sin(time * 40) > 0 ? 1 : 0;
    const body = sim.pow.glut > 0 ? YELLOW : CREAM;
    const cap = p.short > 0 ? rgb(look.ink) : rgb('#ff8a35');
    flat(B.under, 4, x + 0.12, Y(sim.padY) - 0.28, -0.32, p.w * 1.2, 0.95, rgb(look.ink), 0.42);
    solid(B.tube, x, y, 0.05, w, h, h, body, { flash: hurt + p.lift * 0.4 });
    for (const s of [-1, 1]) {
      solid(B.ball, x + (s * w) / 2, y, 0.05, h, h, h, cap, { flash: hurt });
      solid(B.tube, x + s * w * 0.3, y, 0.05, w * 0.07, h * 1.04, h * 1.04, cap, { flash: hurt });
      if (sim.pow.kanone > 0) solid(B.cone, x + s * p.w * 0.4, y + 0.3, 0.05, 0.14, 0.4, 0.14, cols[2], { flash: Math.random() < 0.2 ? 0.7 : 0 });
    }
    // The window for the smash shows as a bright arc above the paddle.
    if (sim.t - sim.swingT < sim.diff.win) flat(B.over, 2, x, y + 0.32, 0.4, p.w * 0.95, 0.12, YELLOW, 1);
    // Charge of the aimed shot, right on the paddle
    flat(B.over, 2, x, y, 0.34, w * 0.48, 0.17, rgb('#d9b98a'), 1);
    if (sim.glanz > 0.02) flat(B.over, 2, x - w * 0.22 + w * 0.22 * sim.glanz, y, 0.35, Math.max(0.05, w * 0.44 * sim.glanz), 0.11, sim.glanz >= 1 && Math.sin(time * 18) > 0 ? WHITE : RED, 1);
    if (sim.nets > 0) for (let i = 0; i < sim.nets; i++) bar(B.over, 2, -5.9, Y(sim.H - 0.12 - i * 0.16), 5.9, Y(sim.H - 0.12 - i * 0.16), 0, 0.07, CREAM, 0.95);
  }

  function drawBalls(sim, alpha, dt) {
    const alive = new Set();
    for (const b of sim.balls) {
      const x = X(b.px + (b.x - b.px) * alpha);
      const y = Y(b.py + (b.y - b.py) * alpha);
      const hot = sim.pow.glut > 0;
      const held = sim.aim?.ball === b;
      alive.add(b.id);
      let tr = trails.get(b.id);
      if (!tr) trails.set(b.id, (tr = []));
      tr.push(x, y);
      const len = calm ? 8 : b.smash || hot ? 36 : 20;
      while (tr.length > len) tr.splice(0, 2);
      const tc = hot || b.perfect ? rgb(look.trail || '#ffcb2e') : b.smash ? cols[0] : WHITE;
      for (let i = 0; i + 3 < tr.length; i += 2) {
        const k = (i + 2) / tr.length;
        bar(B.decal, 2, tr[i], tr[i + 1], tr[i + 2], tr[i + 3], 0.28, b.r * 1.7 * k, tc, k * (b.smash || hot ? 0.85 : 0.5));
      }
      flat(B.under, 0, x + 0.12, y - 0.25, -0.31, b.r * 4, b.r * 3.6, rgb(look.ink), 0.6);
      flat(B.decal, 1, x, y, 0.3, b.r * 2.75, b.r * 2.75, WHITE, 1);
      const v = Math.hypot(b.vx, b.vy) || 1;
      const st = held ? 0 : Math.min(0.14, v * 0.006);
      const a = Math.atan2(-b.vy, b.vx);
      solid(B.ball, x, y, 0.45, b.r * (1 + st), b.r * (1 - st), b.r, RED, { rz: held ? 0 : a });
      const lx = held ? Math.cos(sim.aim.a) : b.vx / v;
      const ly = held ? -Math.sin(sim.aim.a) : -b.vy / v;
      face(x, y, 0.45 - b.r * 0.1, b.r * 1.1, x + lx, y + ly, b.r > 0.3 ? 0.4 : 0);
    }
    for (const id of trails.keys()) if (!alive.has(id)) trails.delete(id);
  }

  function drawAim(sim) {
    const h = sim.aim;
    if (!h) return;
    let x = h.ball.x;
    let y = h.ball.y;
    let dx = Math.cos(h.a);
    const dy = Math.sin(h.a);
    const run = (time * 2.2) % 0.5;
    let first = run + 0.45;
    for (let i = 0; i < 40; i++) {
      x += dx * first;
      y += dy * first;
      first = 0.5;
      if (x < 0.2) { x = 0.4 - x; dx *= -1; }
      if (x > W - 0.2) { x = 2 * W - 0.4 - x; dx *= -1; }
      if (y < 0.4) break;
      if (sim.bricks.some((b) => b.alive && !b.ghost && Math.abs(b.x - x) < b.w / 2 + 0.15 && Math.abs(b.y - y) < b.h / 2 + 0.15)) {
        flat(B.over, 3, X(x), Y(y), 0.5, 0.75, 0.75, WHITE, 1, 0, 0, 0, 0.2);
        break;
      }
      const s = 0.25 * (1 - i / 60);
      flat(B.over, 1, X(x), Y(y), 0.4, s * 1.5, s * 1.5, rgb(look.ink), 0.55);
      flat(B.over, 1, X(x), Y(y), 0.4, s, s, h.charged ? YELLOW : WHITE, 1);
    }
  }

  function drawField(sim) {
    const railC = rgb(look.rail);
    for (const s of [-1, 1]) solid(B.tube, s * 6.17, 0, -0.05, H + 0.3, 0.17, 0.17, railC, { rz: Math.PI / 2 });
    solid(B.tube, 0, H / 2 - 0.03, -0.05, 12.4, 0.17, 0.17, railC);
    for (const s of [-1, 1]) solid(B.ball, s * 6.17, H / 2 - 0.03, -0.03, 0.3, 0.3, 0.3, cols[0]);
    // Belts
    const belts = sim.level.belts || {};
    for (const r of Object.keys(belts)) {
      const y = Y(sim.top + r * sim.rh + sim.sinkY);
      if (y < Y(sim.padY - 1.2)) continue;
      bar(B.under, 2, -5.95, y, 5.95, y, -0.335, sim.rh * 1.02, rgb(look.ink), 0.2);
      const step = 0.75;
      const off = (((sim.playT * belts[r]) % step) + step) % step;
      for (let i = 0; i < 16; i++) { const x = -6 + i * step + off; if (x > -5.9 && x < 5.9) for (const q of [-1, 1]) bar(B.under, 2, x, y, x - Math.sign(belts[r]) * 0.16, y + q * 0.17, -0.33, 0.07, WHITE, 0.55); }
    }
    // Currents
    for (const f of sim.flows) {
      if (f.r) {
        flat(B.under, 0, X(f.x), Y(f.y), -0.33, f.r * 2.2, f.r * 2.2, rgb(look.line), 0.35);
        for (let i = 0; i < 26; i++) {
          const k = (i * 0.618 + time * 0.12) % 1;
          const a = i * 2.4 + time * Math.sign(f.s) * (1.4 + (1 - k)) ;
          const q = f.r * (1 - k);
          const x = X(f.x) + Math.cos(a) * q;
          const y = Y(f.y) - Math.sin(a) * q;
          flat(B.under, 2, x, y, -0.32, 0.55 * (1 - k * 0.6), 0.09, WHITE, 0.75 * Math.sin(k * Math.PI), -a + Math.PI / 2);
        }
      } else {
        const n = Math.round(f.w * f.h * 0.7);
        const a = Math.atan2(-f.fy, f.fx);
        for (let i = 0; i < n; i++) {
          const u = (i * 0.5698 + time * f.fx * 0.11 * (12 / f.w)) % 1;
          const v = (i * 0.7549 + time * f.fy * 0.11) % 1;
          const x = f.x + ((u + 1) % 1) * f.w;
          const y = f.y + ((v + 1) % 1) * f.h;
          const fade = Math.sin(((Math.abs(f.fx) > Math.abs(f.fy) ? u + 1 : v + 1) % 1) * Math.PI);
          flat(B.under, 2, X(x), Y(y), -0.32, 0.8, 0.08, WHITE, 0.7 * fade, a);
        }
      }
    }
    for (const p of sim.portals) {
      const c = cols[p.i ? 3 : 2];
      flat(B.under, 1, X(p.x), Y(p.y), -0.3, p.r * 1.9, p.r * 1.9, rgb(look.ink), 0.75);
      for (let i = 0; i < 3; i++) flat(B.under, 3, X(p.x), Y(p.y), -0.29, p.r * 2 * (((time * 0.7 + i / 3) % 1)), p.r * 2 * (((time * 0.7 + i / 3) % 1)), c, 0.8, 0, 0, 0, 0.12);
      solid(B.ring, X(p.x), Y(p.y), 0, p.r, p.r, p.r, c, { rz: time });
      icon(B.decal, p.i ? 'nova' : 'schatz', X(p.x), Y(p.y), 0.1, 0.34, 0.34, WHITE);
    }
    for (const d of sim.discs) {
      const x = X(d.x);
      const y = Y(d.y);
      const R = d.r * (1 + d.hit * 0.08);
      flat(B.under, 0, x + 0.2, y - 0.35, -0.32, R * 3.6, R * 3.4, rgb(look.ink), 0.5);
      if (d.g) for (let i = 0; i < 3; i++) { const k = 1 - ((time * 0.35 + i / 3) % 1); flat(B.under, 3, x, y, -0.325, d.gr * 2 * k, d.gr * 2 * k, WHITE, 0.4 * Math.sin(k * Math.PI), 0, 0, 0, 0.035); }
      if (d.k === 'gear') {
        solid(B.gear, x, y, 0, R * 1.12, R * 1.12, 0.9, cols[2], { rz: -d.a, flash: d.hit * 0.5 });
        solid(B.ball, x, y, 0.1, R * 0.36, R * 0.36, 0.2, CREAM);
      } else if (d.k === 'loch') {
        solid(B.ball, x, y, 0, R, R, R * 0.6, rgb('#3a0b31'));
        solid(B.ring, x, y, 0.1, R * 1.05, R * 1.05, R, YELLOW, { rx: Math.sin(time) * 0.3 });
      } else planet(x, y, 0, R, cols[d.c ? 3 : 0], cols[d.c ? 1 : 2]);
    }
  }

  function drawThings(sim) {
    for (const d of sim.drops) {
      const x = X(d.x);
      const y = Y(d.y);
      const risk = d.k === 'turbo' || d.k === 'nadel';
      const c = risk ? rgb('#9b1f6d') : d.k === 'herz' ? RED : cols[d.k.length % 3 === 0 ? 2 : 0];
      flat(B.decal, 1, x, y, 0.26, 1.2 + Math.sin(time * 9) * 0.08, 1.2 + Math.sin(time * 9) * 0.08, risk ? YELLOW : WHITE, 1);
      if (risk) solid(B.gem, x, y, 0.35, 0.56, 0.56, 0.3, c, { rz: time * 1.5 });
      else solid(B.ball, x, y, 0.3, 0.46, 0.46, 0.25, c);
      icon(B.over, d.k, x, y, 0.8, 0.64, 0.64, WHITE);
    }
    for (const m of sim.bolts) { flat(B.over, 5, X(m.x), Y(m.y), 0.3, 0.75, 0.2, cols[2], 1, Math.PI / 2); }
    for (const m of sim.bits) solid(B.shard, X(m.x), Y(m.y), 0.3, 0.17, 0.17, 0.17, WHITE, { rz: m.t * 30, rx: m.t * 20 });
    for (const m of sim.shots) {
      const x = X(m.x);
      const y = Y(m.y);
      const w = 1 + Math.sin(time * 12) * 0.06;
      flat(B.decal, 1, x, y, 0.25, m.r * 2.9 * w, m.r * 2.9 * w, m.back ? YELLOW : rgb(look.ink), m.back ? 0.95 : 0.8);
      const c = m.back ? YELLOW : m.k === 'tinte' ? rgb('#4b1d6b') : m.k === 'kaugummi' ? cols[3] : m.k === 'meteor' ? cols[0] : m.k === 'zahnrad' ? cols[3] : cols[4];
      if (m.k === 'zahnrad') solid(B.gear, x, y, 0.4, m.r * 1.25, m.r * 1.25, 0.5, c, { rz: time * 6 });
      else if (m.k === 'splitter' || m.k === 'scherbe') solid(B.gem, x, y, 0.4, m.r * 0.8, m.r * 1.5, m.r * 0.7, c, { rz: Math.atan2(m.vx, m.vy), ry: time * 5 });
      else solid(B.ball, x, y, 0.4, m.r, m.r, m.r, c);
    }
    for (const l of sim.lasers) {
      const x = X(l.x);
      const y0 = Y(sim.boss ? sim.boss.y : 0);
      const y1 = Y(sim.H);
      if (l.t < l.warn) {
        const k = l.t / l.warn;
        for (const s of [-1, 1]) bar(B.over, 2, x + s * l.w * 0.5, y0, x + s * l.w * 0.5, y1, 0.1, 0.07, WHITE, 0.4 + 0.6 * k);
        flat(B.over, 2, x, (y0 + y1) / 2, 0.1, l.w, Math.abs(y1 - y0), YELLOW, 0.15 + 0.3 * k * (Math.sin(time * 30) > 0 ? 1 : 0.4));
      } else {
        const k = 1 - (l.t - l.warn) / l.fire;
        bar(B.over, 5, x, y0, x, y1, 0.3, l.w * 1.3 * Math.sqrt(Math.max(0, k)), cols[3], 1);
      }
    }
  }

  function drawEffects(dt, sim) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const p = shards[i];
      p.t -= dt;
      p.vy -= 19 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= 9 * dt;
      if (p.z < -0.2) { p.z = -0.2; p.vz = Math.abs(p.vz) * 0.4; p.vx *= 0.8; }
      if (sim && p.vy < 0 && Math.abs(p.y - Y(sim.padY) - 0.2) < 0.2 && Math.abs(p.x - X(sim.pad.x)) < sim.pad.w / 2) { p.vy = Math.abs(p.vy) * 0.45; p.vx += sim.pad.vx * 0.2; }
      if (p.t <= 0 || p.y < -H / 2 - 2) { shards.splice(i, 1); continue; }
      const s = p.s * Math.min(1, p.t * 3);
      solid(B.shard, p.x, p.y, p.z, s, s, s, p.col, { rx: p.rx + p.t * p.sx, ry: p.ry + p.t * p.sy, kind: p.kind });
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.t -= dt;
      if (w.t <= 0) { waves.splice(i, 1); continue; }
      const k = 1 - w.t / w.max;
      const r = w.r * (1 - (1 - k) ** 3) * 2;
      flat(B.over, 3, w.x, w.y, 0.3, r, r, w.col, 1 - k * k, 0, 0, 0, w.w * (1 - k));
    }
    // Light: a bright head runs along the path, then the whole ray fades.
    const rainbow = [cols[0], YELLOW, cols[3]];
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.t += dt;
      const head = b.kind === 'blitz' ? 99 : b.t * 55;
      const fade = clamp(1 - (b.t - b.len / 55) / 0.28, 0, 1);
      if (fade <= 0) { beams.splice(i, 1); continue; }
      let gone = 0;
      for (let j = 1; j < b.pts.length; j++) {
        const p = b.pts[j - 1];
        const q = b.pts[j];
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        const k = clamp((head - gone) / (d || 1), 0, 1);
        gone += d;
        if (k <= 0) break;
        const x1 = X(p.x + (q.x - p.x) * k);
        const y1 = Y(p.y + (q.y - p.y) * k);
        const x0 = X(p.x);
        const y0 = Y(p.y);
        const L = d || 1;
        const nx = -(y1 - y0) / (L * k || 1);
        const ny = (x1 - x0) / (L * k || 1);
        if (b.kind === 'licht') {
          rainbow.forEach((c, m) => bar(B.over, 2, x0 + nx * (m - 1) * 0.14, y0 + ny * (m - 1) * 0.14, x1 + nx * (m - 1) * 0.14, y1 + ny * (m - 1) * 0.14, 0.3, 0.17 * fade, c, 1));
          bar(B.over, 2, x0, y0, x1, y1, 0.31, 0.13 * fade, WHITE, 1);
        } else if (b.kind === 'sprudel') {
          bar(B.over, 2, x0, y0, x1, y1, 0.3, 0.5 * fade, WHITE, 0.9);
          for (let m = 0; m < 6; m++) flat(B.over, 1, x0 + (x1 - x0) * (m / 6) + Math.sin(m * 9 + time * 20) * 0.3, y0 + (y1 - y0) * ((m + b.t * 3) / 7), 0.3, 0.22 * fade, 0.22 * fade, cols[0], 1);
        } else bar(B.over, 5, x0, y0, x1, y1, 0.3, (b.kind === 'blitz' ? 0.24 : 0.2) * fade, YELLOW, 1);
      }
    }
  }

  const api = {
    stage, canvas: stage.canvas,
    onFit: null,
    /** New level: field height and colours of the world. */
    setLevel(sim) {
      H = sim.H;
      world = sim.level.world;
      look = LOOKS[world];
      cols = look.c.map(rgb);
      floorU.uIn.value.set(...rgb(look.floor));
      floorU.uOut.value.set(...rgb(look.out));
      floorU.uLine.value.set(...rgb(look.line));
      floorU.uKind.value = world;
      floorU.uH.value = H;
      candyU.uFloor.value.set(...rgb(look.floor));
      shards.length = beams.length = waves.length = 0;
      trails.clear();
      buildProps();
      fit();
      api.onFit?.();
    },
    setInset(next) {
      if (next.l === inset.l && next.r === inset.r && next.t === inset.t && next.b === inset.b) return;
      inset = next;
      fit();
      api.onFit?.();
    },
    /** Screen position (px in the container) of a field point. */
    toScreen(x, y) {
      v3.set(X(x), Y(y), 0).project(camera);
      return [((v3.x + 1) / 2) * size[0], ((1 - v3.y) / 2) * size[1]];
    },
    /** Field point under a screen position. */
    toField(px, py) {
      const a = new THREE.Vector3((px / size[0]) * 2 - 1, 1 - (py / size[1]) * 2, -1).applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld);
      const b = new THREE.Vector3((px / size[0]) * 2 - 1, 1 - (py / size[1]) * 2, 1).applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld);
      const k = a.z / (a.z - b.z);
      return [a.x + (b.x - a.x) * k + W / 2, H / 2 - (a.y + (b.y - a.y) * k)];
    },
    event,
    draw(sim, alpha, dt) {
      time += dt;
      candyU.uTime.value = floorU.uTime.value = time;
      shake = Math.max(0, shake - dt * 3.2);
      pulse = Math.max(0, pulse - dt * 1.8);
      floorU.uPulse.value = pulse;
      const amp = calm ? 0 : shake * shake * 0.22;
      scene.position.set((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp, 0);
      for (const b of Object.values(B)) b.begin();
      drawProps();
      drawField(sim);
      for (const b of sim.bricks) if (b.alive) drawStone(b, sim);
      if (sim.boss) drawBoss(sim.boss, sim);
      drawPad(sim);
      drawEffects(dt, sim);
      drawBalls(sim, alpha, dt);
      drawAim(sim);
      drawThings(sim);
      for (const b of Object.values(B)) b.end();
    },
    destroy() {
      atlas.dispose();
      stage.destroy();
    },
  };
  stage.onResize((w, h) => { size = [Math.max(1, w), Math.max(1, h)]; fit(); api.onFit?.(); });
  return api;
}
