// Wüstensprint: the diorama. Ground strips cut like a slice of cake, landscape from tables, light by daytime.
// Rule units are divided by ten here: x runs right, y up, the path lies on z = 0, the viewer sits at +z.
import { THREE } from '../three-kit.js';
import { clay, rgb } from './clay.js';
import { levelAt, spanY, topAt, foePos } from './sim.js';

const S = 0.1;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const hash = (a, b = 0) => {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

/* ---- Light by daytime ---- */

const TIMES = {
  morgen: { top: '#7cc7bd', low: '#ffd3a0', disc: '#fff3c9', size: 0.085, at: [0.72, 0.6], sky: '#ffe7d2', ground: '#d99772', amb: 1.75, sun: '#ffe2b0', key: 2.2, dir: [-0.65, 0.75, 0.75], stars: 0, cloud: '#ffe9dc' },
  tag: { top: '#35a79c', low: '#ffe2a6', disc: '#fffbe2', size: 0.07, at: [0.64, 0.8], sky: '#fff4e2', ground: '#dfa371', amb: 1.85, sun: '#fff3d6', key: 2.35, dir: [-0.35, 1, 0.7], stars: 0, cloud: '#fffaf0' },
  abend: { top: '#d5506a', low: '#ffb070', disc: '#ffe48c', size: 0.15, at: [0.66, 0.46], sky: '#ffd0c0', ground: '#c77a6a', amb: 1.6, sun: '#ffc98a', key: 2.2, dir: [-0.85, 0.62, 0.6], stars: 0, cloud: '#ffb9a4' },
  nacht: { top: '#2b1739', low: '#93415f', disc: '#fff0cf', size: 0.08, at: [0.7, 0.74], sky: '#c5a3cf', ground: '#7d4468', amb: 1.45, sun: '#ffd9c2', key: 1.35, dir: [-0.4, 0.95, 0.7], stars: 1, cloud: '#6f3d62' },
};
const DUST = new THREE.Color('#e58f6a');

/* ---- Regions: ground colours (top, then layers downwards) and what stands where ----
   row: [model, step m, chance, [z near, z far], [scale min, max] | [[x..],[y..],[z..]], tints, sink] */

const REGION = {
  duenen: {
    ground: ['#f2a93b', '#e58a33', '#d06a3a', '#aa4b40', '#7d3147', '#55213c'], floor: '#de7e4c', depth: -5,
    rows: [
      ['dune', 34, 1, [-34, -46], [[30, 44], [9, 17], [14, 18]], ['#e0784a', '#d96f48']],
      ['dune', 52, 1, [-80, -105], [[48, 74], [20, 36], [22, 30]], ['#d9625a', '#df6a58']],
      ['dune', 80, 0.9, [-150, -190], [[80, 120], [40, 66], [30, 40]], ['#e58a78', '#e0806f']],
      ['mesa', 170, 0.7, [-215, -235], [[30, 52], [58, 88], [26, 30]], ['#dd8a86']],
      ['wild', 47, 0.55, [-15, -26], [1.1, 1.9], null, 1.5],
      ['rock', 23, 0.6, [-9, -14], [0.7, 1.9], ['#d9784a', '#c9603f'], 0.3],
      ['grass', 13, 0.5, [-4.5, -9], [0.9, 1.6], ['#b8a13c', '#93983a']],
    ],
  },
  schlucht: {
    ground: ['#e27d46', '#cf5f3c', '#ecaa6a', '#b1453f', '#cf7549', '#6c2741'], floor: '#8c3a4c', depth: -48,
    rows: [
      ['mesa', 44, 1, [-46, -62], [[15, 24], [46, 74], [14, 18]], ['#dd6f45', '#d5633f'], 48],
      ['needle', 37, 0.8, [-34, -42], [[6, 9], [44, 70], [6, 9]], ['#e8874f', '#df7647'], 48],
      ['mesa', 74, 1, [-110, -135], [[28, 44], [80, 120], [24, 30]], ['#c4536a', '#cb5b58'], 50],
      ['mesa', 105, 0.95, [-190, -225], [[44, 70], [120, 165], [30, 40]], ['#b04a6d'], 55],
      ['arch', 190, 0.8, [-78, -88], [[34, 42], [40, 50], [26, 30]], ['#d9694a'], 26],
      ['rock', 21, 0.6, [-9, -13], [0.8, 2.2], ['#cf6440', '#b9503d'], 0.3],
      ['grass', 17, 0.45, [-4.5, -9], [0.8, 1.3], ['#a68a3a']],
    ],
  },
  oase: {
    ground: ['#9cb648', '#c9963e', '#b06f3b', '#87503c', '#64363f', '#472338'], floor: '#4fae8d', depth: -3.4,
    rows: [
      ['palm', 25, 0.85, [-13, -24], [1.15, 1.75], null, 1],
      ['palm2', 31, 0.8, [-11, -30], [1.1, 1.8], null, 1],
      ['bush', 14, 0.8, [-10, -17], [1.5, 3], ['#4fae5e', '#3a9a62', '#79bb52'], 0.8],
      ['reed', 12, 0.6, [-5.5, -9], [0.8, 1.2]],
      ['agave', 29, 0.5, [-5, -8], [0.9, 1.3], ['#5fb88f', '#6fc27f']],
      ['hill', 40, 1, [-68, -86], [[30, 44], [12, 20], [14, 18]], ['#3f9f72', '#56a865']],
      ['palm', 19, 0.7, [-34, -44], [1.9, 2.6], ['#cfe9d2'], 0],
      ['dune', 70, 1, [-120, -150], [[60, 90], [32, 52], [26, 34]], ['#efa95c', '#f0b566']],
      ['dune', 95, 0.9, [-195, -220], [[90, 130], [52, 74], [30, 40]], ['#e98a62']],
    ],
  },
  ruinen: {
    ground: ['#dfa970', '#c98455', '#e2b07c', '#a86350', '#7d4050', '#522841'], floor: '#d9925f', depth: -4,
    rows: [
      ['column', 21, 0.65, [-12, -20], [1.1, 1.7], null, 1],
      ['stump', 27, 0.6, [-9, -16], [0.8, 1.4], null, 0.4],
      ['ruin', 46, 0.75, [-24, -32], [1.5, 2.3], ['#dba274', '#cf9068'], 1],
      ['gate', 83, 0.8, [-42, -52], [1.9, 2.6], ['#d58c66'], 2],
      ['statue', 176, 1, [-58, -62], [6.2, 7], ['#efbd90'], 5],
      ['dune', 60, 1, [-78, -100], [[46, 70], [12, 20], [20, 26]], ['#dd8658', '#d67c56']],
      ['mesa', 120, 0.8, [-150, -190], [[40, 60], [50, 78], [30, 36]], ['#c05c64', '#b9566a']],
      ['rock', 16, 0.65, [-7, -12], [0.6, 1.4], ['#cf9468', '#b97a58'], 0.2],
      ['bush', 31, 0.45, [-9, -13], [0.8, 1.3], ['#8fa04a'], 0.4],
    ],
  },
  sturm: {
    ground: ['#efa95a', '#cf7440', '#b5563f', '#8f3d40', '#6b2a42', '#491c39'], floor: '#c9684c', depth: -5, storm: 1,
    rows: [
      ['dune', 38, 1, [-34, -46], [[34, 48], [11, 20], [14, 18]], ['#c9624c', '#bf5a4c']],
      ['dune', 62, 1, [-85, -110], [[56, 80], [26, 44], [24, 30]], ['#b8505a']],
      ['needle', 58, 0.7, [-60, -72], [[7, 11], [30, 52], [7, 11]], ['#a8445a'], 3],
      ['rock', 18, 0.7, [-8, -14], [0.8, 2.1], ['#b9643c', '#a4543a'], 0.3],
      ['grass', 15, 0.5, [-4.5, -9], [0.9, 1.5], ['#a88a3a']],
    ],
  },
  markt: {
    ground: ['#c4705a', '#8f3f55', '#74304f', '#5a2447', '#44193c', '#321232'], floor: '#7a3450', depth: -3.4, market: 1,
    rows: [
      ['booth', 17, 0.85, [-11, -13], [0.95, 1.15], ['#e0566a', '#3fb5a6', '#f0a63c', '#c85a8f'], 0.5],
      ['house', 23, 0.95, [-27, -34], [1.4, 1.9], ['#d9785a', '#c4607a', '#e09a5a', '#a8506e'], 1],
      ['tower', 47, 0.85, [-44, -54], [1.8, 2.5], ['#b04f68', '#c06a5c'], 2],
      ['house', 34, 1, [-70, -82], [2.6, 3.8], ['#8f3f60', '#9c4a5c'], 2],
      ['tower', 60, 0.9, [-110, -135], [3.6, 5.2], ['#7a3458'], 4],
      ['palm2', 53, 0.6, [-18, -22], [1.3, 1.8], null, 1],
      ['dune', 100, 1, [-190, -215], [[100, 130], [34, 50], [30, 40]], ['#6b2f55']],
    ],
  },
};
const FAR = 235;

export class World {
  constructor(stage, props) {
    this.stage = stage;
    this.props = props;
    const { scene } = stage;
    this.scene = scene;
    this.fog = new THREE.Fog('#ffd3a0', 80, 300);
    scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight('#ffffff', '#d99772', 1.7);
    this.sun = new THREE.DirectionalLight('#ffe2b0', 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.09;
    this.sun.shadow.radius = 3;
    scene.add(this.hemi, this.sun, this.sun.target);
    this.light = {
      top: new THREE.Color(), low: new THREE.Color(), disc: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(),
      sun: new THREE.Color(), cloud: new THREE.Color(), size: 0.1, amb: 1, key: 1, stars: 0, storm: 0, night: 0, at: [0.7, 0.6], dir: [0, 1, 0], ready: false,
    };
    this.floorColor = new THREE.Color();
    this.depth = -5;

    // Sky: drawn first, over the full view
    this.skyMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, fog: false,
      uniforms: {
        top: { value: this.light.top }, low: { value: this.light.low }, disc: { value: this.light.disc },
        at: { value: new THREE.Vector2(0.7, 0.6) }, size: { value: 0.1 }, aspect: { value: 1 }, horizon: { value: 0.4 }, dim: { value: 1 },
      },
      vertexShader: 'varying vec2 p; void main(){ p = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: `varying vec2 p; uniform vec3 top, low, disc; uniform vec2 at; uniform float size, aspect, horizon, dim;
        float rnd(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          float k = clamp((p.y - horizon) / (1.0 - horizon), 0.0, 1.0);
          vec3 c = mix(low, top, smoothstep(0.0, 1.0, pow(k, 0.8)));
          vec2 d = (p - at) * vec2(aspect, 1.0); float m = min(aspect, 1.0); float r = length(d) / m;
          float edge = size + 0.0025 * sin(atan(d.y, d.x) * 9.0);
          c = mix(c, mix(low, disc, 0.55), 0.30 * dim * (1.0 - smoothstep(edge * 1.55, edge * 1.57, r)));
          c = mix(c, disc, dim * (1.0 - smoothstep(edge - 0.0015, edge + 0.0015, r)));
          c += (rnd(floor(gl_FragCoord.xy * 0.5)) - 0.5) * 0.022;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    this.groundMat = clay({ scale: 0.09, speckle: 0.2, rim: 0.06 });
    this.floorMat = clay({ vertexColors: false, scale: 0.05, speckle: 0.12, rim: 0 });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 420).rotateX(-Math.PI / 2).translate(0, 0, -222), this.floorMat);
    this.floor.frustumCulled = false;
    scene.add(this.floor);
    this.waterMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x9adfd0, shininess: 60, emissive: '#0b4f52', emissiveIntensity: 0.2 });
    this.strips = new Map(); // key -> mesh
    this.bits = [];
    this.nextBit = 0;
    this.course = null;
  }

  /** A new course: forgets all strips. */
  load(course) {
    for (const mesh of this.strips.values()) this.drop(mesh);
    this.strips.clear();
    this.course = course;
    this.light.ready = false;
    this.bits.length = 0;
  }

  drop(mesh) {
    this.scene.remove(mesh);
    mesh.geometry.dispose();
  }

  sceneAt(x) {
    const s = this.course.scenes;
    let i = s.length - 1;
    while (i > 0 && s[i].x > x) i -= 1;
    return s[i];
  }

  /* ---- Ground ---- */

  /** Piece of ground from a to b (metres). Cross-section: back slope, path, rounded edge, layered front face. */
  strip(a, b, capL, capR) {
    const course = this.course;
    const pos = [];
    const col = [];
    const index = [];
    const n = Math.max(1, Math.ceil((b - a) / 1.3));
    const waves = (x) => Math.sin(x * 0.31) * 0.5 + Math.sin(x * 0.83 + 2) * 0.3;
    const RINGS = [
      [-15, -5.2, 0], [-11, -1.2, 0], [-7.5, 0.28, 0], [-4, 0.16, 0], [-1.8, 0.02, 0], [1.6, 0, 0], [3, -0.06, 0], [3.75, -0.35, 0], [4.05, -0.95, 0],
      [4.08, -2.6, 0], [4.12, -2.6, 1], [4.12, -6.4, 1], [4.15, -6.4, 2], [4.15, -10, 2], [4.18, -10, 3], [4.18, -17, 3], [4.2, -17, 4], [4.2, -27, 4], [4.22, -27, 5], [4.22, -85, 5],
    ];
    const rows = RINGS.length;
    const color = new THREE.Color();
    const other = new THREE.Color();
    const scenes = course.scenes;
    for (let i = 0; i <= n; i++) {
      const x = lerp(a, b, i / n);
      const g = levelAt(course, x / S) * S;
      // Colours change over 14 m around a border between regions
      let from = 0;
      while (from < scenes.length - 1 && scenes[from + 1].x * S <= x) from += 1;
      const cur = REGION[scenes[from].region].ground;
      let next = null;
      let k = 0;
      if (from < scenes.length - 1) {
        const d = scenes[from + 1].x * S - x;
        if (d < 14) {
          next = REGION[scenes[from + 1].region].ground;
          k = smooth(1 - d / 14);
        }
      }
      for (let r = 0; r < rows; r++) {
        const [z, y, c] = RINGS[r];
        const layer = Math.floor((r - 9) / 2); // both rings of a border share one wave
        const w = r > 8 && r < rows - 1 ? waves(x + layer * 17) * (0.45 + layer * 0.3) : 0;
        const bump = r > 0 && r < 4 ? Math.sin(x * 0.45 + r * 2) * 0.28 + Math.sin(x * 1.3 + r) * 0.1 : 0;
        const inset = r > 6 && r < 9 ? Math.sin(x * 0.9) * 0.07 : 0;
        pos.push(x, g + y + w + bump * (r === 3 ? 0.3 : 1), z + inset);
        color.fromArray(rgb(cur[c]));
        if (next) color.lerp(other.fromArray(rgb(next[c])), k);
        const shade = r < 2 ? 0.93 : r === 4 || r === 5 ? 1.03 : 1;
        col.push(color.r * shade, color.g * shade, color.b * shade);
      }
      if (i < n) for (let r = 0; r < rows - 1; r++) {
        const o = i * rows + r;
        index.push(o, o + 1, o + rows, o + 1, o + rows + 1, o + rows);
      }
    }
    const cap = (i, flip) => {
      const base = pos.length / 3;
      for (let r = 0; r < rows; r++) {
        const o = (i * rows + r) * 3;
        const y = pos[o + 1];
        const deep = pos[(i * rows + 12) * 3 + 1];
        pos.push(pos[o], y, pos[o + 2]);
        if (r < 8) pos.push(pos[o], Math.min(y, deep), pos[o + 2]);
        else pos.push(pos[o], y, r < 12 ? 3.7 : -15);
        for (let q = 0; q < 2; q++) col.push(col[o] * 0.68, col[o + 1] * 0.62, col[o + 2] * 0.7);
      }
      for (let r = 0; r < rows - 1; r++) {
        const o = base + r * 2;
        if (flip) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
        else index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
      }
    };
    if (capL) cap(0, false);
    if (capR) cap(n, true);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, this.groundMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** Back wall of a gap in regions without a canyon behind the path. */
  shade(a, b, region) {
    const g = new THREE.BufferGeometry();
    const top = levelAt(this.course, a / S) * S;
    const pos = [];
    const col = [];
    const tones = REGION[region].ground;
    const rows = [[-1.6, 3], [-7, 4], [-16, 5], [-85, 5]];
    for (const [y, c] of rows) for (const x of [a - 1, b + 1]) {
      pos.push(x, top + y, -11);
      col.push(...rgb(tones[c]).map((v) => v * 0.75));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(rows.flatMap(() => [0, 0.4, 0.9, 0, 0.4, 0.9]), 3));
    g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7]);
    const mesh = new THREE.Mesh(g, this.groundMat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  water(a, b) {
    const n = Math.max(2, Math.ceil((b - a) / 1.2));
    const g = new THREE.BoxGeometry(b - a + 0.1, 40, 18.9, n, 8, 6).translate((a + b) / 2, -20, -5.6);
    const depth = g.attributes.position;
    const shade = new Float32Array(depth.count * 3);
    const top = new THREE.Color('#34c4b0');
    const deep = new THREE.Color('#0a3b4c');
    const c = new THREE.Color();
    for (let i = 0; i < depth.count; i++) c.copy(top).lerp(deep, Math.min(1, -depth.getY(i) / 30) ** 0.7).toArray(shade, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    const mesh = new THREE.Mesh(g, this.waterMat);
    mesh.position.y = levelAt(this.course, a / S) * S - 1.15;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.rest = Float32Array.from(g.attributes.position.array);
    this.scene.add(mesh);
    return mesh;
  }

  /** Keeps strips for the visible part of the course. x0, x1 in metres. */
  ground(x0, x1, time) {
    const spans = this.course.spans;
    const wanted = new Set();
    let made = 0;
    let i = 0;
    while (i < spans.length && spans[i].b * S < x0) i += 1;
    for (; i < spans.length && spans[i].a * S < x1; i++) {
      const s = spans[i];
      if (s.k === 'g') {
        // Long spans are cut into pieces of 40 m, borders are the same every time
        const first = Math.floor((s.a * S) / 40);
        const last = Math.floor((s.b * S - 1e-6) / 40);
        for (let c = first; c <= last; c++) {
          const a = Math.max(s.a * S, c * 40);
          const b = Math.min(s.b * S, (c + 1) * 40);
          if (b < x0 || a > x1) continue;
          const key = `g${a.toFixed(3)}`;
          wanted.add(key);
          if (!this.strips.has(key)) {
            const gapL = c === first && i > 0 && spans[i - 1].k !== 'g';
            const gapR = c === last && spans[i + 1] && spans[i + 1].k !== 'g';
            this.strips.set(key, this.strip(a, b, gapL, gapR));
            made += 1;
          }
        }
      } else if (s.k === 'gap') {
        const region = this.sceneAt(s.a).region;
        if (region === 'schlucht') continue;
        const key = `p${s.a.toFixed(2)}`;
        wanted.add(key);
        if (!this.strips.has(key)) this.strips.set(key, this.shade(s.a * S, s.b * S, region));
      } else if (s.k === 'water') {
        const key = `w${s.a.toFixed(2)}`;
        wanted.add(key);
        if (!this.strips.has(key)) this.strips.set(key, this.water(s.a * S, s.b * S));
        const mesh = this.strips.get(key);
        const p = mesh.geometry.attributes.position;
        const rest = mesh.userData.rest;
        for (let v = 0; v < p.count; v++) {
          if (rest[v * 3 + 1] < -1) continue;
          p.array[v * 3 + 1] = Math.sin(rest[v * 3] * 0.8 + time * 2.1 + rest[v * 3 + 2]) * 0.14 + Math.sin(rest[v * 3] * 1.7 - time * 1.4) * 0.07;
        }
        p.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
        for (let k = 0, m = Math.ceil((s.b - s.a) * S / 5); k < m; k++) {
          const glint = Math.sin(time * 1.3 + k * 2.1 + s.a);
          if (glint > 0) this.props.put('streak', lerp(s.a, s.b, (k + 0.3 + hash(k, 3) * 0.5) / m) * S, mesh.position.y + 0.2, 2.6 - hash(k, 4) * 9, [2.6 * glint, 0.6, 1.2], 0, 0, 0, '#a8ece0');
        }
      }
    }
    for (const [key, mesh] of this.strips) if (!wanted.has(key)) {
      this.drop(mesh);
      this.strips.delete(key);
    }
    return made;
  }

  /* ---- Light ---- */

  daylight(dt, x) {
    const sc = this.sceneAt(x);
    const t = TIMES[sc.time];
    const region = REGION[sc.region];
    const l = this.light;
    const k = l.ready ? 1 - Math.exp(-dt * 0.9) : 1;
    const storm = region.storm || 0;
    l.storm = lerp(l.storm, storm, k);
    l.night = lerp(l.night, sc.time === 'nacht' ? 1 : 0, k);
    const c = new THREE.Color();
    for (const key of ['top', 'low', 'disc', 'sky', 'ground', 'sun', 'cloud']) {
      c.set(t[key]);
      if (storm && key !== 'disc') c.lerp(DUST, { top: 0.72, low: 0.62, sky: 0.3, ground: 0.2, sun: 0.25, cloud: 0.7 }[key] * (sc.time === 'nacht' ? 0.45 : 1));
      l[key].lerp(c, k);
    }
    for (const key of ['size', 'amb', 'key', 'stars']) l[key] = lerp(l[key], t[key], k);
    for (let i = 0; i < 2; i++) l.at[i] = lerp(l.at[i], t.at[i], k);
    for (let i = 0; i < 3; i++) l.dir[i] = lerp(l.dir[i], t.dir[i], k);
    this.floorColor.lerp(c.set(region.floor), k);
    this.depth = lerp(this.depth, region.depth, l.ready ? 1 - Math.exp(-dt * 1.6) : 1);
    l.ready = true;
    this.region = sc.region;
    this.time = sc.time;
  }

  /* ---- Every frame ---- */

  /**
   * view: { x, w, h (metres at z = 0), dist, level (ground), horizon (0 bottom .. 1 top), yAt(uv, z) }, px: runner in rule units
   */
  update(dt, time, view, px) {
    const x0 = view.x - view.w / 2;
    const x1 = view.x + view.w / 2;
    this.daylight(dt, px + 60);
    const l = this.light;
    this.fog.color.copy(l.low);
    this.fog.near = view.dist + lerp(28, 2, l.storm);
    this.fog.far = view.dist + lerp(330, 150, l.storm);
    this.hemi.color.copy(l.sky);
    this.hemi.groundColor.copy(l.ground);
    this.hemi.intensity = l.amb;
    this.sun.color.copy(l.sun);
    this.sun.intensity = l.key;
    const R = view.w * 0.62 + 8;
    this.sun.target.position.set(Math.round(view.x * 2) / 2, view.level, -2);
    this.sun.position.set(l.dir[0], l.dir[1], l.dir[2]).normalize().multiplyScalar(110).add(this.sun.target.position);
    const cam = this.sun.shadow.camera;
    if (Math.abs(cam.right - R) > 3) {
      Object.assign(cam, { left: -R, right: R, top: 44, bottom: -26, near: 10, far: 230 });
      cam.updateProjectionMatrix();
    }
    const u = this.skyMat.uniforms;
    u.aspect.value = view.w / view.h;
    u.horizon.value = view.horizon - 0.02;
    u.at.value.set(l.at[0], lerp(view.horizon, 1, l.at[1]));
    u.size.value = l.size;
    u.dim.value = 1 - l.storm * 0.55;
    this.floor.position.set(view.x, view.level * 0.5 + this.depth, 0);
    this.floorMat.color.copy(this.floorColor);

    this.ground(x0 - 12, x1 + 26, time);
    this.landscape(view, time);
    this.objects(view, px, time);
    this.particles(dt);
  }

  /** Models from the region tables: positions follow from the index alone, nothing is stored. */
  landscape(view, time) {
    const { props } = this;
    const l = this.light;
    const spread = (z) => ((view.dist - z) / view.dist) * view.w * 0.5;
    const seen = new Set();
    const reach = spread(-FAR) + 90;
    for (const s of this.course.scenes) {
      if (s.x * S > view.x + reach) break;
      seen.add(s.region);
    }
    for (const name of seen) {
      const region = REGION[name];
      region.rows.forEach(([model, step, chance, [zn, zf], size, tints, sink = 0], r) => {
        const half = spread(zf) + (typeof size[0] === 'number' ? 14 : size[0][1]);
        const i0 = Math.floor((view.x - half) / step);
        const i1 = Math.ceil((view.x + half) / step);
        const id = r * 131 + name.length * 17 + name.charCodeAt(0);
        for (let i = i0; i <= i1; i++) {
          if (hash(i, id) > chance) continue;
          const x = (i + hash(i, id + 1) * 0.7) * step;
          if (this.sceneAt(x / S).region !== name) continue;
          const q = hash(i, id + 2);
          const z = lerp(zn, zf, hash(i, id + 3));
          const near = z > -30;
          let y = -sink;
          if (near) {
            const level = levelAt(this.course, x / S);
            // Nothing floats above a gap
            const at = this.course.spans;
            if (z > -15 && this.overGap(x, 3)) continue;
            y += level * S + (z < -15 ? Math.max(this.depth, -5) : z < -7.5 ? lerp(0.2, -5, (-7.5 - z) / 7.5) : 0.1);
          } else y += view.level * 0.5 + this.depth;
          const tint = tints ? tints[Math.floor(hash(i, id + 4) * tints.length)] : null;
          const s = typeof size[0] === 'number' ? lerp(size[0], size[1], q) : [lerp(...size[0], q), lerp(...size[1], hash(i, id + 5)), lerp(...size[2], q)];
          const sway = model === 'palm' || model === 'palm2' || model === 'reed' || model === 'grass' ? Math.sin(time * (1.1 + l.storm * 3) + i * 2) * (0.02 + l.storm * 0.09) : 0;
          const ry = model === 'house' || model === 'booth' || model === 'ruin' || model === 'gate' ? 0 : model === 'statue' ? -0.5 : model === 'dune' ? (q - 0.5) * 0.4 : model === 'grass' || model === 'reed' ? (q - 0.5) * 0.9 : hash(i, id + 6) * TAU;
          props.put(model, x, y, z, s, sway - l.storm * (model === 'palm' ? 0.1 : 0), ry, 0, tint);
          if (region.market && z > -90) this.lights(model, x, y, z, s, i, id);
        }
      });
    }

    // Lines with lanterns above the market lane
    if (seen.has('markt')) {
      for (let i = Math.floor((x0of(view) - 30) / 16); i * 16 < x0of(view) + view.w + 30; i++) {
        const x = i * 16;
        if (this.sceneAt(x / S).region !== 'markt' || this.sceneAt((x + 16) / S).region !== 'markt') continue;
        for (let k = 0; k < 6; k++) {
          const p = (u) => [x + u * 16, 21 + Math.sin(i * 1.7) * 1.5 - 12 * u * (1 - u), -7 - (i % 2) * 2];
          const [ax, ay, az] = p(k / 6);
          const [bx, by] = p((k + 1) / 6);
          props.put('cordline', ax, ay, az, [Math.hypot(bx - ax, by - ay), 1, 1], Math.atan2(by - ay, bx - ax));
          if (k) props.put('lamp', ax, ay - 0.9 + Math.sin(time * 1.4 + ax) * 0.06, az, 0.8, Math.sin(time * 1.2 + ax) * 0.1, 0, 0, ['#ffffff', '#ffd6c0', '#c8fff2'][(i + k + 30) % 3]);
        }
      }
    }

    // Clouds drift with the camera's far plane
    const drift = time * 0.8;
    const cw = spread(-245) * 2 + 80;
    for (let i = 0; i < 6; i++) {
      const wx = i * (cw / 6) + drift * (0.7 + hash(i, 5) * 0.6) - view.x * 0.12;
      const x = view.x - cw / 2 + (((wx % cw) + cw) % cw);
      const y = view.yAt(lerp(view.horizon + 0.2, 0.97, hash(i, 6)), -240);
      const s = 4 + hash(i, 7) * 5;
      props.put('cloud', x, y, -240 - i * 3, [s, s * 0.8, s * 0.7], 0, 0, 0, l.cloud);
    }
    if (l.stars > 0.05) {
      const w = spread(-225) * 2;
      for (let i = 0; i < 60; i++) {
        const tw = 0.6 + 0.4 * Math.sin(time * (1 + hash(i, 1) * 2) + i);
        props.put('star', view.x + (hash(i, 2) - 0.5) * w, view.yAt(lerp(view.horizon + 0.05, 1, hash(i, 3)), -228), -228, (0.35 + hash(i, 4) * 0.75) * tw * l.stars, 0.4);
      }
    }
    // Sandstorm: rolling walls behind the path and quick veils of dust in front of the feet
    if (l.storm > 0.03) {
      const w = spread(-60) * 2 + 60;
      for (let i = 0; i < 14; i++) {
        const back = i < 9;
        const v = back ? 14 + (i % 3) * 6 : 46 + i * 2;
        const span = back ? w : view.w + 60;
        const x = view.x + span / 2 - (((time * v + hash(i, 8) * span + view.x * (back ? 0.6 : 1)) % span) + span) % span;
        const s = (back ? 6 + hash(i, 9) * 7 : 1.5 + hash(i, 9) * 0.9) * l.storm;
        const y = back ? view.level + hash(i, 10) * 16 : view.level - 3.2;
        props.put('cloud', x, y, back ? -44 - hash(i, 11) * 30 : 9 + (i % 3) * 2, [s * 1.6, s, s], Math.sin(time * 2 + i) * 0.08, 0, 0, back ? (i % 2 ? '#cf6f55' : '#d98260') : '#f0a968');
      }
      for (let i = 0; i < 34; i++) {
        const span = view.w + 40;
        const x = view.x + span / 2 - (((time * (70 + hash(i, 12) * 40) + hash(i, 13) * span) % span) + span) % span;
        props.put('streak', x, view.level + hash(i, 14) * 34 + Math.sin(time * 3 + i) * 0.8, -6 + hash(i, 15) * 3 - 3, [5 + hash(i, 16) * 5, 0.8 * l.storm, 0.8], 0.06);
      }
    }

    // Finds in the front face
    const x0 = x0of(view) - 4;
    for (let i = Math.floor(x0 / 9); i * 9 < x0 + view.w + 14; i++) {
      const kind = hash(i, 91);
      if (kind > 0.62) continue;
      const x = i * 9 + hash(i, 92) * 6;
      if (this.overGap(x, 4)) continue;
      const y = levelAt(this.course, x / S) * S - 4.6 - hash(i, 93) * Math.min(34, view.h * 0.4);
      const tone = l.night > 0.5 ? '#c98f8f' : '#f3cfa0';
      props.put(kind < 0.2 ? 'ammonite' : kind < 0.38 ? 'bone' : 'rock', x, y, 4.1, kind < 0.2 ? 0.7 : kind < 0.38 ? 0.8 : [0.5 + kind * 1.6, 0.5 + kind, 0.35], hash(i, 94) * TAU, 0, 0, kind < 0.38 ? tone : '#b96a55');
    }
  }

  overGap(x, r) {
    const { spans } = this.course;
    const a = (x - r) / S;
    const b = (x + r) / S;
    let lo = 0;
    let hi = spans.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (spans[mid].a <= a) lo = mid;
      else hi = mid - 1;
    }
    for (; lo < spans.length && spans[lo].a < b; lo++) if (spans[lo].k !== 'g') return true;
    return false;
  }

  lights(model, x, y, z, s, i, id) {
    const { props } = this;
    const on = hash(i, id + 9);
    if (model === 'house') {
      for (const wx of [-2.4, 2.4]) if (on > 0.25 || wx > 0) props.put('window', x + wx * s, y + 7 * s, z + 3.12 * s, s);
      if (on > 0.5) props.put('window', x, y + 3 * s, z + 3.05 * s, s * 1.1);
    } else if (model === 'tower') props.put('window', x, y + 13 * s, z + 2.8 * s, s * 0.85);
    else if (model === 'booth') for (const wx of [-2.6, 0, 2.6]) props.put('lamp', x + wx * s, y + 4.5 * s, z + 2.8 * s, 0.62 * s);
  }

  /* ---- Course objects ---- */

  objects(view, px, time) {
    const ents = this.course.ents;
    const lo = (view.x - view.w / 2) / S - 700;
    const hi = (view.x + view.w / 2) / S + 420;
    let i = this.first || 0;
    if (i > ents.length || (i > 0 && ents[i - 1]?.x > lo)) i = 0;
    while (i < ents.length && ents[i].x < lo) i += 1;
    this.first = i;
    for (; i < ents.length && ents[i].x < hi; i++) this.draw(ents[i], px, time);
  }

  /** 0 upright .. 1 lying, finished well before the fox arrives. */
  fallen(e, px) {
    const d = e.x - px;
    const k = clamp((620 - d) / 330, 0, 1);
    if (k >= 1) return 1;
    return k < 0.35 ? 0 : (1 - Math.cos(((k - 0.35) / 0.65) ** 1.6 * Math.PI * 0.5));
  }

  draw(e, px, time) {
    const { props } = this;
    const x = e.x * S;
    const y = e.y * S;
    const w = (e.w || 0) * S;
    const h = (e.h || 0) * S;
    const mid = x + w / 2;
    const base = (e.base ?? 0) * S;
    const region = this.sceneAt(e.x).region;
    const night = region === 'markt';
    switch (e.k) {
      case 'dorn': props.put(night ? 'topf' : 'dorn', mid, y, 0, 1, 0, e.seed); break;
      case 'kerze': props.put('kerze', mid, y, 0, 1, 0, e.seed % 2 ? 0 : Math.PI); break;
      case 'busch': props.put('busch', mid, y, 0, 1); break;
      case 'bogen': {
        const tint = region === 'schlucht' ? '#d5633f' : region === 'sturm' ? '#b8643f' : '#df7a43';
        props.put('crag', mid, y, -1.5, [w * 0.95, 13.5 + (e.seed % 3), 6.6], 0, 0, 0, tint);
        props.put('crag', x + w * 0.86, base - 3, -9.5, [Math.max(3.4, w * 0.34), 15, 6], 0, 0.3, 0, tint);
        break;
      }
      case 'ast': {
        props.put('canopy', mid, y - 0.15, 0, [w * 1.12, 9.5, 6.5]);
        props.put('palm', x - 1, base - 1, -5, 1.35, 0, 0.4);
        props.put('bush', mid + w * 0.3, base - 0.5, -6.5, 3, 0, 0, 0, '#3a9a62');
        break;
      }
      case 'laternen': {
        const n = Math.max(3, Math.round(w / 2));
        props.put('roof', mid, y + 9.6, -1, [w * 1.12, 1.6, 7.5]);
        for (const u of [0, 1]) props.put('post', x + w * u, base, -4.3, [1.3, (y - base + 9) / 3.4, 1.3]);
        for (let k = 0; k < n; k++) for (let r = 0; r < 3; r++) {
          const lx = x + (w * (k + 0.5)) / n;
          const off = (k + r) % 2;
          const ly = y + 0.95 + r * 2.5 + off * 0.5;
          const sw = Math.sin(time * 1.8 + lx + r) * 0.09;
          if (r === 0) props.put('cordline', lx, y + 9, -0.4, [8, 1, 1], -Math.PI / 2);
          props.put('lamp', lx + sw, ly, off * 0.5 - 0.2, 1.22, sw, 0, 0, ['#ffffff', '#ffd0b8', '#c8fff2'][(k + r) % 3]);
        }
        break;
      }
      case 'saeule': case 'balken': {
        const k = this.fallen(e, px);
        const r = 1.75;
        const shake = k === 0 && e.x - px < 640 ? Math.sin(time * 46) * 0.05 : 0;
        // Pivot at the right end for a barrier, at the left end for a bridge
        if (e.k === 'saeule') props.put('shaft', x + w, y - r, 0, [w, r, r], Math.PI - (1 - k) * Math.PI * 0.5 + shake);
        else props.put('shaft', x, y - r, 0, [w + 1.5, r, r], (1 - k) * Math.PI * 0.5 + shake);
        if (k < 1) props.put('stump', e.k === 'saeule' ? x + w + 1 : x - 1, base - 2.6, -5, 0.8);
        break;
      }
      case 'lehne': {
        const k = this.fallen(e, px);
        const shake = k === 0 && e.x - px < 640 ? Math.sin(time * 46) * 0.04 : 0;
        for (const u of [0, 1]) props.put('block', x + w * u, base - 0.2, -4.4, [2.8, y - base + 0.4, 3.2]);
        props.put('shaft', x - 1, y + 1.65, -0.8, [w + 2, 1.65, 2.2], (1 - k) * Math.PI * 0.5 + shake);
        props.put('block', mid, y + 3.2, -1.6, [w * 0.86, 2.4, 4], 0.03);
        props.put('block', mid - w * 0.12, y + 5.5, -1.8, [w * 0.5, 2.1, 3.6], -0.05);
        break;
      }
      case 'kiste': {
        const n = Math.max(1, Math.round(w / (y - base)));
        for (let k = 0; k < n; k++) props.put('crate', x + (w * (k + 0.5)) / n, base, 0, [w / n, y - base, 4.6]);
        break;
      }
      case 'mauer': {
        const H = y - base;
        const rows = Math.max(1, Math.round(H / 2.6));
        for (let r = 0; r < rows; r++) {
          const n = Math.max(1, Math.round(w / 4) + (r % 2));
          for (let k = 0; k < n; k++) props.put('block', x + (w * (k + 0.5)) / n, base + (H * r) / rows, (hash(e.seed + k, r) - 0.5) * 0.5, [w / n, H / rows, 5]);
        }
        break;
      }
      case 'steg': {
        const n = Math.max(3, Math.round(w / 1.15));
        const bx = px * S;
        const load = bx > x && bx < x + w ? 1 : 0;
        let last = null;
        for (let k = 0; k < n; k++) {
          const cx = x + (w * (k + 0.5)) / n;
          const press = load * Math.max(0, 1 - Math.abs(cx - bx) / 6) * 0.35;
          const py = topAt(e, cx / S) * S - press + Math.sin(time * 2 + k * 0.6) * 0.05;
          props.put('plank', cx, py, 0, [(w / n) * 0.8, 1, 1], Math.sin(time * 2.4 + k) * 0.03);
          for (const z of [-2.4, 2.35]) if (last) props.put('cordline', last[0], last[1] + 2.4, z, [Math.hypot(cx - last[0], py - last[1]), 1.6, 1.6], Math.atan2(py - last[1], cx - last[0]));
          if (k % 3 === 1) for (const z of [-2.4, 2.35]) props.put('cordline', cx, py - 0.2, z, [2.6, 1, 1], Math.PI / 2);
          last = [cx, py];
        }
        for (const u of [-0.4, w + 0.4]) for (const z of [-2.4, 2.35]) props.put('post', x + u, base, z, 0.85);
        break;
      }
      case 'bruch': {
        // Lets go behind the fox
        const d = Math.max(0, px - (e.x + e.w * 0.55));
        const drop = (d / 90) ** 2 * 2;
        if (drop > 60) break;
        const near = px > e.x - 30 && d < 10 ? Math.sin(time * 40) * 0.06 : 0;
        const tint = region === 'markt' ? '#c98548' : region === 'ruinen' ? '#e8bd90' : '#e08a55';
        props.put('slab', mid, y - drop + near, 0, [w * 1.04, 2.6, 5.4], near - d * 0.002, 0, 0, tint);
        break;
      }
      case 'dach': case 'brett': {
        if (e.k === 'dach') props.put('roof', mid, y + 0.1, 0, [w * 1.03, 1.2, 5.4]);
        else for (let k = 0, n = Math.max(2, Math.round(w / 1.3)); k < n; k++) props.put('plank', x + (w * (k + 0.5)) / n, y, 0, [(w / n) * 0.92, 1.2, 1]);
        const over = this.overGap(mid, w / 2);
        for (const u of [0.05, 0.95]) for (const z of [-2.2, 2]) props.put('post', x + w * u, over ? y - 26 : base, z, [1, over ? 7.4 : Math.max(0.2, (y - base) / 3.5), 1]);
        break;
      }
      case 'markise': {
        const hit = e.done ? Math.max(0, 1 - (px - e.x) / 160) : 0;
        const press = Math.sin(hit * 14) * hit * 0.8;
        props.put('springroof', mid, y + 0.35 - press, 0, [w * 1.05, 1.5, 5.6]);
        for (const u of [0.05, 0.95]) for (const z of [-2.2, 2]) props.put('post', x + w * u, base, z, [1, (y - base) / 3.6, 1]);
        break;
      }
      case 'feder': {
        const hit = e.done ? Math.max(0, 1 - (px - e.x) / 200) : 0;
        const press = Math.sin(hit * 16) * hit * 0.35;
        props.put('spring', mid, base, 0, [1 + press * 0.5, 1 - press, 1 + press * 0.5]);
        break;
      }
      case 'blatt': {
        const d = clamp((px - e.x) / 60, 0, 1);
        const sink = d * 0.5 * clamp(1.6 - (px - e.x - e.w) / 200, 0, 1);
        props.put('pad', mid, y + 0.1 - sink + Math.sin(time * 1.7 + x) * 0.05, 0, [w * 0.54, 1.3, 2.7], Math.sin(time * 1.3 + x) * 0.02, 0);
        break;
      }
      case 'krug': if (!e.done) props.put('jar', mid, y, 0, [1, 1, 1], 0, e.seed); break;
      case 'teufel': {
        for (let k = 0; k < 7; k++) {
          const u = ((time * 0.9 + k / 7) % 1);
          props.put('swirl', mid + Math.sin(time * 5 + k) * 0.25 * (1 + u * 2), base + 0.3 + u * 8.5, 0, [0.7 + u * 2.3, 1.6, 0.7 + u * 2.3], 0, -time * 11 + k * 2);
        }
        break;
      }
      case 'skorpion': case 'geier': case 'libelle': case 'roller': case 'stein': case 'melone': {
        if (e.done) break;
        const [fx, fy] = foePos(e, px);
        const X = fx * S;
        const Y = fy * S;
        if (e.k === 'skorpion') props.put('scorpion', X, Y + Math.abs(Math.sin(time * 9 + x)) * 0.12, 0, 0.9, Math.sin(time * 9 + x) * 0.05);
        else if (e.k === 'geier') {
          const f = Math.sin(time * 9 + x);
          props.put('vulture', X, Y + 1.2 - f * 0.18, 0, 1, 0.12);
          for (const z of [1, -1]) props.put('wing', X + 0.1, Y + 1.5 - f * 0.18, z * 0.4, [1.05, 1.05, z * 1.05], 0.12, 0, -z * (0.35 + f * 0.75));
        } else if (e.k === 'libelle') {
          props.put('dragonfly', X, Y + 1.1, 0, 0.95, 0.1);
          for (const z of [1, -1]) for (const o of [0, 0.75]) props.put('gauze', X - 0.2 + o, Y + 1.45, z * 0.2, [1, 1, z], 0, z * (o ? -0.25 : 0.25), -z * (0.35 + Math.sin(time * 40 + o * 3) * 0.55));
        } else if (e.k === 'roller') props.put('tumble', X, Y + 1.6, 0, 1.06, -(fx / 16));
        else if (e.k === 'stein') props.put('boulder', X, Y + 1.95, 0, 1, -(fx / 20));
        else props.put('melon', X, Y + 1.5, 0, 0.96, -(fx / 15));
        break;
      }
      case 'auf': {
        const H = h - 24;
        for (let k = 0, n = Math.round(w / 2.4); k < n; k++) {
          const u = (time * (0.32 + hash(e.seed, k) * 0.25) + hash(k, 3)) % 1;
          const s = Math.sin(u * Math.PI);
          props.put('breeze', x + w * hash(k, e.id), y + 24 - 14 + u * (H + 14), -2.4 + hash(k, 7) * 3.4, [0.9 * s, 1 * s, 0.9 * s], 0, time * 6 + k);
        }
        break;
      }
      case 'wind': {
        const dir = e.f < 1 ? -1 : 1;
        for (let k = 0, n = Math.round(w / 3.4); k < n; k++) {
          const u = (time * (0.5 + hash(k, 5) * 0.5) * (30 / w) * 3 + hash(k, 6)) % 1;
          const s = Math.sin(u * Math.PI);
          props.put('streak', x + w * (dir > 0 ? u : 1 - u), y + 0.8 + hash(k, 8) * 15, 1.5 - hash(k, 9) * 4, [4 * s + 0.1, 1.8 * s, 1.8 * s], 0, 0, 0, dir > 0 ? '#d8fff2' : '#ffd2b0');
        }
        break;
      }
      case 'dattel': if (!e.done) props.put('date', x, y + Math.sin(time * 3 + x * 0.7) * 0.12, 0, 0.95, 0.35, time * 2.2 + x * 0.3); break;
      case 'rose': if (!e.done) {
        const b = Math.sin(time * 2.2 + x) * 0.25;
        props.put('rose', x, y + b, 0, 1.02, 0.2, time * 1.1);
        props.put('halo', x, y + b, -0.2, 1 + Math.sin(time * 3) * 0.04, time * 0.5, 0.2);
      } break;
      default:
    }
  }

  /** Finish line or resting place. */
  marker(x, final, time, reached) {
    const { props } = this;
    const X = x * S;
    const y = levelAt(this.course, x) * S;
    if (!final) {
      props.put('post', X, y, -3.2, [1.2, 2.1, 1.2]);
      props.put('flag', X, y + (reached ? 6.3 : 2.4), -3.2, 1, Math.sin(time * 5) * 0.06, 0, 0, reached ? '#ffffff' : '#c9a58f');
      return;
    }
    for (const z of [-3.6, 3]) props.put('post', X, y, z, [1.6, 3.6, 1.6]);
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6;
      props.put('flag', X, y + 12 - 5 * u * (1 - u), lerp(-3.6, 3, u), [0.8, 0.9, 1], Math.sin(time * 6 + i) * 0.1, 0, 0, i % 2 ? '#ffffff' : '#ffcf5c');
    }
    props.put('booth', X + 16, y - 0.2, -9.5, 1.15, 0, 0, 0, '#e0566a');
    props.put('statue', X + 34, y - 1, -13, 1.7, 0, -0.4, 0, '#efbd90');
    for (let i = 0; i < 5; i++) props.put('lamp', X + 11.5 + i * 2.2, y + 5.6, -6, 0.75);
  }

  /* ---- Particles: soft puffs, chips of paper-thin clay, sparks ---- */

  emit(kind, x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = (o.angle ?? Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? 1.6);
      const v = (o.speed ?? 8) * (0.5 + Math.random() * 0.8);
      const bit = {
        kind, x: x + (Math.random() - 0.5) * (o.wide ?? 1), y: y + Math.random() * (o.tall ?? 0.3), z: (Math.random() - 0.5) * (o.depth ?? 2.4),
        vx: Math.cos(a) * v + (o.vx ?? 0), vy: Math.sin(a) * v, vz: (Math.random() - 0.5) * v * 0.5,
        t: 0, life: (o.life ?? 0.6) * (0.7 + Math.random() * 0.6), s: (o.size ?? 0.6) * (0.6 + Math.random() * 0.7),
        g: o.g ?? 6, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, tint: Array.isArray(o.tint) ? o.tint[i % o.tint.length] : o.tint ?? null,
      };
      if (this.bits.length < 180) this.bits.push(bit);
      else this.bits[(this.nextBit = (this.nextBit + 1) % 180)] = bit;
    }
  }

  particles(dt) {
    const { props } = this;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.t += dt;
      if (b.t >= b.life) {
        this.bits[i] = this.bits[this.bits.length - 1];
        this.bits.pop();
        continue;
      }
      b.vy -= b.g * dt;
      const drag = Math.exp(-dt * (b.kind === 'puff' ? 3.5 : 1.2));
      b.vx *= drag;
      b.vy *= b.kind === 'puff' ? drag : 1;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.r += b.vr * dt;
      const u = b.t / b.life;
      const s = b.kind === 'puff' ? b.s * Math.sin(Math.min(1, u * 1.6 + 0.35) * Math.PI) * 1.2 : b.s * (1 - u * u);
      if (s > 0.01) props.put(b.kind, b.x, b.y, b.z, s, b.kind === 'puff' ? 0 : b.r, b.r * 0.7, 0, b.tint);
    }
  }

  dustColor(x) {
    const region = this.sceneAt(x).region;
    return { duenen: '#f7c877', schlucht: '#f0a274', oase: '#d9d08a', ruinen: '#eecba0', sturm: '#eeb568', markt: '#d99a86' }[region];
  }

  destroy() {
    for (const mesh of this.strips.values()) this.drop(mesh);
    this.strips.clear();
    for (const m of [this.groundMat, this.floorMat, this.waterMat, this.skyMat]) m.dispose();
    this.sun.shadow.map?.dispose();
  }
}

const x0of = (view) => view.x - view.w / 2;
export { S, REGION, spanY };
