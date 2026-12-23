// The dessert table in 3D: glossy jelly blobs with faces on pudding, whipped cream around the edge.
// The jelly is one instanced mesh; its vertex shader wobbles, flattens at contacts and reaches out while melting.
import { seeded } from '../arena/netz.js';
import { THREE, Pool, rgb, paint, merge, inlay, FORM_NAMES, createArenaStage } from '../arena/knete.js';
import { disposeTree } from '../three-kit.js';
import { EDGE, FOOD_MAX, radiusOf } from './sim.js';

export const LOOKS = [
  { name: 'Petrol', a: '#0b7f9c' }, { name: 'Mango', a: '#ff9d0a' }, { name: 'Kirsche', a: '#ee2f2f' }, { name: 'Zitrone', a: '#ffd91a' }, { name: 'Traube', a: '#7b3fc4' },
  { name: 'Limette', a: '#4fae2b' }, { name: 'Blaubeere', a: '#2c55d4' }, { name: 'Pfirsich', a: '#ffa98c' }, { name: 'Minze', a: '#25c7a0' }, { name: 'Brombeere', a: '#96154f' },
].map((l) => ({ ...l, b: l.a }));
export const DROPS = ['#e4155f', '#ffc61a', '#0b7f9c', '#ff7a1a', '#ffffff', '#7b3fc4'];
export const DROP_NAMES = ['Himbeerkugeln', 'gelbe Würfel', 'blaue Kissen', 'orange Kegel', 'weiße Ringe', 'lila Stangen'];

export const THEMES = {
  erdbeer: { floor: '#ff8ba5', mark: '#fb7794', light: '#ffa3b8', pop: '#ffe3ea', out: '#0f8093', prop: ['#ffc61a', '#e4155f', '#ffffff'], cream: '#fff4ea' },
  vanille: { floor: '#ffe3a1', mark: '#fbd685', light: '#ffecbc', pop: '#ff9fb4', out: '#d85a78', prop: ['#0b7f9c', '#ee2f2f', '#ffffff'], cream: '#ffffff' },
  minze: { floor: '#a9ecd3', mark: '#93e2c5', light: '#c2f4e1', pop: '#ffffff', out: '#e06a86', prop: ['#e4155f', '#ffc61a', '#ffffff'], cream: '#fff4ea' },
  flieder: { floor: '#dcc6f7', mark: '#cfb4f1', light: '#e8d8fb', pop: '#ffe08a', out: '#8a5bc0', prop: ['#ffc61a', '#0b7f9c', '#ff7a1a'], cream: '#ffffff' },
  pfirsich: { floor: '#ffc7a6', mark: '#ffb88f', light: '#ffd7bf', pop: '#ffffff', out: '#2a93a3', prop: ['#e4155f', '#7b3fc4', '#ffffff'], cream: '#fff4ea' },
};
const TAU = Math.PI * 2;
const TILT = 0.98;

function icing(theme) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = theme.floor;
  g.fillRect(0, 0, 1024, 1024);
  const rnd = seeded(21);
  g.lineCap = 'round';
  // Spoon marks in the pudding
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 1024;
    const r = 60 + rnd() * 150;
    const a = rnd() * TAU;
    for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) {
      g.globalAlpha = 0.45;
      g.strokeStyle = i % 2 ? theme.mark : theme.light;
      g.lineWidth = 16 + (i % 5) * 9;
      g.beginPath();
      g.arc(x + ox, y + oy, r, a, a + 1.3);
      g.stroke();
    }
  }
  // Sugar sprinkles
  g.globalAlpha = 0.8;
  for (let i = 0; i < 70; i++) {
    const x = 20 + rnd() * 984;
    const y = 20 + rnd() * 984;
    const a = rnd() * TAU;
    g.strokeStyle = i % 3 ? theme.light : theme.pop;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function syrup() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c9365f';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ffd3de';
  g.lineCap = 'round';
  g.lineWidth = 9;
  for (const [x, y] of [[50, 60], [180, 130], [70, 200]]) {
    g.beginPath();
    g.moveTo(x - 16, y - 22);
    g.lineTo(x + 10, y);
    g.lineTo(x - 16, y + 22);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const JELLY_MAX = 110;
function jelly() {
  const geo = new THREE.SphereGeometry(1, 36, 24);
  const attr = (n) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(JELLY_MAX * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(n, a);
    return a;
  };
  const attrs = [attr('aWob'), attr('aP1'), attr('aP2'), attr('aP3')];
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.07, transparent: true });
  const time = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = `attribute vec4 aWob, aP1, aP2, aP3; uniform float uT;
      vec3 press(vec3 q, vec4 p) {
        float t = dot(q.xz, p.xy);
        vec2 side = q.xz - p.xy * t;
        if (p.z > 0.0) { float o = max(0.0, t - (1.0 - p.z)); q.xz -= p.xy * o * 0.9; q.xz += side * o * 0.35; }
        else if (p.z < 0.0) { float k = smoothstep(0.15, 1.0, t); q.xz += p.xy * k * -p.z; q.xz -= side * k * min(0.42, -p.z * 0.5); q.y *= 1.0 - 0.3 * k * min(1.0, -p.z); }
        return q;
      }
      ${s.vertexShader}`.replace('#include <begin_vertex>', `
        vec3 q = position;
        float th = atan(q.z, q.x);
        float rim = length(q.xz);
        float w = sin(th * 3.0 + uT * 2.3 + aWob.x) * 0.5 + sin(th * 2.0 - uT * 1.9 + aWob.x * 1.7) * 0.5 + sin(th * 5.0 + uT * 3.7 + aWob.x) * 0.3;
        q.xz *= 1.0 + w * aWob.y * rim;
        q.y *= 1.0 + sin(uT * 2.7 + aWob.x + q.x * 2.0) * aWob.y * 0.8;
        q = press(q, aP1); q = press(q, aP2); q = press(q, aP3);
        vec3 transformed = q;`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
        float fr = 1.0 - abs(dot(normalize(vViewPosition), normal));
        totalEmissiveRadiance += diffuseColor.rgb * (0.1 + 0.42 * smoothstep(0.35, 0.95, fr));
        diffuseColor.a = mix(0.74, 0.98, smoothstep(0.15, 0.75, fr));`);
  };
  const pool = new Pool(geo, mat, JELLY_MAX, {});
  pool.mesh.renderOrder = 6;
  return { pool, attrs, time };
}

export function createScene(host, { calm }) {
  const view = createArenaStage(host, { background: THEMES.erdbeer.out, tilt: TILT, light: { key: 2.9, fill: 0.4, color: 0xfff1e4, fillColor: 0xffffff }, sky: 0.5 });
  const { scene } = view;
  const gloss = (extra) => new THREE.MeshStandardMaterial({ roughness: 0.28, ...extra });
  const blob = jelly();
  const ballGeo = new THREE.SphereGeometry(1, 14, 10);
  const inner = new Pool(new THREE.SphereGeometry(1, 18, 12), gloss({ roughness: 0.2 }), 24, { cast: false });
  const spikeGeo = (() => {
    const p = [paint(new THREE.SphereGeometry(0.8, 20, 14), '#6cbf2a')];
    const n = 34;
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.55;
      const a = i * 2.39996;
      const q = Math.sqrt(1 - y * y);
      const dir = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
      const m = new THREE.Matrix4().compose(dir.clone().multiplyScalar(0.92), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), new THREE.Vector3(1, 1, 1));
      p.push(paint(new THREE.ConeGeometry(0.15, 0.52, 7).applyMatrix4(m), i % 3 ? '#3f8f14' : '#e4ff9c'));
    }
    return merge(p);
  })();
  const pools = {
    eye: new Pool(ballGeo, gloss({ roughness: 0.15 }), 220, { cast: false, tint: false }),
    pupil: new Pool(ballGeo, gloss({ color: '#22080f', roughness: 0.1 }), 220, { cast: false, tint: false }),
    glint: new Pool(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff' }), 220, { cast: false, tint: false }),
    mouth: new Pool(new THREE.SphereGeometry(1, 18, 12), gloss({ color: '#4a0a22', roughness: 0.5 }), 110, { cast: false, tint: false }),
    tongue: new Pool(ballGeo, gloss({ color: '#ff6f88' }), 110, { cast: false, tint: false }),
    tooth: new Pool(new THREE.ConeGeometry(1, 1.6, 8).rotateX(Math.PI), gloss({ color: '#fffdf2' }), 110, { cast: false, tint: false }),
    brow: new Pool(new THREE.CapsuleGeometry(0.22, 1, 4, 8).rotateZ(Math.PI / 2), gloss({ color: '#22080f' }), 220, { cast: false, tint: false }),
    tint: new Pool(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }), 110, { cast: false }),
    drop: new Pool(ballGeo, gloss({ roughness: 0.22 }), FOOD_MAX),
    spit: new Pool(ballGeo, gloss({ roughness: 0.2 }), 140),
    spike: new Pool(spikeGeo, gloss({ vertexColors: true, roughness: 0.4 }), 40, { tint: false }),
    ghostSpike: new Pool(new THREE.TorusGeometry(1, 0.08, 6, 30).rotateX(Math.PI / 2), gloss({ color: '#3f8f14' }), 40, { cast: false, tint: false }),
    bubble: new Pool(new THREE.SphereGeometry(1, 22, 16), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false }), 60, { cast: false, tint: false }),
    crown: null,
    bit: new Pool(ballGeo, gloss({ roughness: 0.15 }), 220),
    cherry: new Pool(merge([paint(new THREE.SphereGeometry(0.62, 18, 12), '#e0102f'), paint(new THREE.CylinderGeometry(0.06, 0.05, 1, 6).rotateZ(-0.35).translate(0.17, 0.95, 0), '#3f8f14'), paint(new THREE.SphereGeometry(0.26, 10, 6).scale(1.3, 0.3, 0.7).translate(0.6, 1.4, 0), '#4fae2b')]), gloss({ vertexColors: true, roughness: 0.15 }), 26, { tint: false }),
    dish: new Pool(new THREE.CylinderGeometry(1, 0.7, 0.35, 24), gloss({}), 8, { tint: false }),
  };
  {
    const p = [new THREE.CylinderGeometry(0.62, 0.55, 0.34, 20, 1, true)];
    for (let i = 0; i < 5; i++) p.push(new THREE.ConeGeometry(0.2, 0.55, 8).translate(Math.cos((i / 5) * TAU) * 0.55, 0.38, Math.sin((i / 5) * TAU) * 0.55));
    pools.crown = new Pool(merge(p.map((g) => g.toNonIndexed())), gloss({ color: '#ffc21f', metalness: 0.25, side: THREE.DoubleSide }), 4, { tint: false });
  }
  for (const k of ['eye', 'pupil', 'glint', 'mouth', 'tongue', 'tooth', 'brow', 'crown']) pools[k].mesh.renderOrder = 7;
  pools.bubble.mesh.renderOrder = 8;
  pools.tint.mesh.renderOrder = 3;
  const forms = [ballGeo, new THREE.BoxGeometry(1.5, 1.5, 1.5), new THREE.OctahedronGeometry(1.25), new THREE.ConeGeometry(1, 1.8, 14), new THREE.TorusGeometry(0.72, 0.36, 8, 18).rotateX(Math.PI / 2), new THREE.CylinderGeometry(0.5, 0.5, 2.1, 12).rotateZ(Math.PI / 2)]
    .map((g, i) => new Pool(g, gloss({ color: DROPS[i] }), 260, { tint: false }));
  const itemPools = {};
  {
    const bolt = new THREE.Shape();
    [[0.15, 0.85], [-0.5, -0.1], [-0.05, -0.1], [-0.2, -0.85], [0.5, 0.2], [0.05, 0.2]].forEach(([x, y], i) => bolt[i ? 'lineTo' : 'moveTo'](x, y));
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.75); sh.lineTo(0.62, 0.5); sh.quadraticCurveTo(0.66, -0.4, 0, -0.8); sh.quadraticCurveTo(-0.66, -0.4, -0.62, 0.5);
    const flat = (s, hex) => paint(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelSize: 0.08, bevelThickness: 0.08 }), hex);
    const list = {
      tempo: flat(bolt, '#ffc61a'), schutz: flat(sh, '#2c55d4'),
      magnet: merge([paint(new THREE.TorusGeometry(0.5, 0.2, 10, 16, Math.PI), '#ee2f2f'), ...[-1, 1].map((s) => paint(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 12).translate(s * 0.5, -0.3, 0), '#ffffff'))]),
      kleber: merge([paint(new THREE.SphereGeometry(0.42, 14, 10).translate(-0.36, 0, 0), '#25c7a0'), paint(new THREE.SphereGeometry(0.42, 14, 10).translate(0.36, 0, 0), '#25c7a0'), paint(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 10).rotateZ(Math.PI / 2), '#25c7a0')]),
    };
    for (const [k, g] of Object.entries(list)) itemPools[k] = new Pool(g, gloss({ vertexColors: true }), 5, { tint: false });
  }
  const all = [inner, blob.pool, ...Object.values(pools), ...forms, ...Object.values(itemPools)];
  for (const p of all) scene.add(p.mesh);

  const looks = LOOKS.map((l) => rgb(l.a));
  const dropRgb = DROPS.map(rgb);
  let arena = new THREE.Group();
  scene.add(arena);
  let edge = null;
  let moving = [];
  let zoneDisc = null;
  let theme = THEMES.erdbeer;
  let time = 0;
  let fresh = true;
  let demoAt = null;
  const bits = [];
  const swallowed = [];
  const popped = new Map();

  function load(sim, mode) {
    api.mode = mode;
    api.watch = null;
    fresh = true;
    demoAt = null;
    bits.length = swallowed.length = 0;
    popped.clear();
    scene.remove(arena);
    disposeTree(arena);
    arena = new THREE.Group();
    scene.add(arena);
    moving = [];
    theme = THEMES[sim.cfg.theme] || THEMES.erdbeer;
    scene.background.set(theme.out);
    const R = sim.cfg.R;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(R + 1.5, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: icing(theme), roughness: 0.55 }));
    const uv = ground.geometry.attributes.uv;
    const p = ground.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 24, p.getZ(i) / 24);
    ground.receiveShadow = true;
    arena.add(ground);
    const rnd = seeded((sim.cfg.seed || 1) + 5);
    const parts = [];
    const count = Math.round(R * R * 0.014);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + 1;
      const d = Math.sqrt((i + 0.5) / count) * (R - 3);
      const big = i % 6 === 2;
      parts.push(inlay(FORM_NAMES[Math.floor(rnd() * FORM_NAMES.length)], big ? 4 + rnd() * 3 : 1.2 + rnd() * 1.8, Math.cos(a) * d + rnd() * 2, Math.sin(a) * d + rnd() * 2, rnd() * TAU, i % 8 === 4 ? theme.pop : big || i % 2 ? theme.light : theme.mark));
    }
    const marks = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    marks.position.y = 0.02;
    marks.renderOrder = 1;
    marks.receiveShadow = true;
    arena.add(marks);

    for (const f of sim.flows) {
      if (f.type === 'tilt') {
        // The plate leans: big arrows show where everything slides.
        const map = syrup();
        const m = new THREE.Mesh(new THREE.CircleGeometry(R, 70).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.16, depthWrite: false }));
        const q = m.geometry.attributes.uv;
        const v = m.geometry.attributes.position;
        for (let i = 0; i < q.count; i++) q.setXY(i, v.getX(i) / 9, -v.getZ(i) / 9);
        m.position.y = 0.04;
        m.renderOrder = 2;
        moving.push((t) => {
          m.rotation.y = -((Math.floor(t / f.every) * f.jump) % TAU);
          map.offset.x = -t * 0.5;
        });
        arena.add(m);
      } else if (f.type === 'river') {
        const map = syrup();
        const pos = [];
        const uvs = [];
        const idx = [];
        const n = 60;
        for (let i = 0; i <= n; i++) {
          const along = -R - 1 + ((R + 1) * 2 * i) / n;
          const mid = f.off + Math.sin(along * 0.09) * (f.bend || 0);
          for (const s of [-1, 1]) {
            let x = along;
            let y = mid + s * f.w;
            const over = Math.hypot(x, y) / (R + 0.5);
            if (over > 1) x /= over, y /= over;
            pos.push(x * Math.cos(f.a) - y * Math.sin(f.a), 0, x * Math.sin(f.a) + y * Math.cos(f.a));
            uvs.push(along / 9, (s * f.w) / 9);
          }
          if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.12, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false }));
        m.position.y = 0.035;
        m.renderOrder = 2;
        m.receiveShadow = true;
        moving.push((t) => (map.offset.x = (-t * f.v * 0.9) / 9));
        arena.add(m);
      } else {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d');
        g.translate(256, 256);
        const s = g.createRadialGradient(0, 0, 20, 0, 0, 256);
        s.addColorStop(0, '#5b2412'); s.addColorStop(0.75, '#a4532a'); s.addColorStop(1, '#a4532a00');
        g.fillStyle = s;
        g.fillRect(-256, -256, 512, 512);
        g.lineCap = 'round';
        g.lineWidth = 10;
        g.strokeStyle = 'rgba(255,236,214,.85)';
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          for (let i = 0; i < 60; i++) g.lineTo(Math.cos((k / 4) * TAU + i * 0.075) * (232 - i * 3.5), Math.sin((k / 4) * TAU + i * 0.075) * (232 - i * 3.5));
          g.stroke();
        }
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.CircleGeometry(f.r, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.15, depthWrite: false }));
        m.position.set(f.x, 0.035, f.y);
        m.renderOrder = 2;
        m.receiveShadow = true;
        moving.push((time) => (m.rotation.y = -time * 0.45 * Math.sign(f.v)));
        arena.add(m);
      }
    }
    if (sim.rules.hole) {
      const h = new THREE.Mesh(new THREE.CircleGeometry(sim.rules.hole, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a1408', roughness: 0.8 }));
      h.position.y = 0.05;
      h.renderOrder = 3;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(sim.rules.hole, 0.32, 12, 50).rotateX(Math.PI / 2), gloss({ color: '#fff4ea' }));
      lip.castShadow = true;
      arena.add(h, lip);
    }
    zoneDisc = null;
    if (sim.zone) {
      const z = sim.zone;
      zoneDisc = new THREE.Mesh(new THREE.CircleGeometry(z.r, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffd23c', roughness: 0.4, transparent: true, opacity: 0.8, depthWrite: false }));
      zoneDisc.position.set(z.x, 0.04, z.y);
      zoneDisc.renderOrder = 2;
      zoneDisc.receiveShadow = true;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(z.r, 0.28, 10, 70).rotateX(Math.PI / 2), gloss({ color: '#ffffff' }));
      lip.position.set(z.x, 0.1, z.y);
      arena.add(zoneDisc, lip);
    }

    // Edge: dollops of cream, they come closer when the arena shrinks.
    edge = new THREE.Group();
    const n = Math.round((TAU * R) / 2.1);
    const cream = new THREE.LatheGeometry([[0.02, 1.75], [0.16, 1.5], [0.42, 1.25], [0.5, 1.02], [0.78, 0.82], [0.82, 0.55], [1.12, 0.32], [1.1, 0.05], [0.9, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    const ring = new THREE.InstancedMesh(cream, gloss({ color: theme.cream, roughness: 0.5, side: THREE.DoubleSide }), n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const s = (1.05 + (i % 2) * 0.12) / R;
      m.makeScale(s, s, s).setPosition(Math.cos(a) * (1 + 0.7 / R), 0, Math.sin(a) * (1 + 0.7 / R));
      ring.setMatrixAt(i, m);
    }
    ring.castShadow = ring.receiveShadow = true;
    ring.frustumCulled = false;
    const outside = new THREE.Mesh(new THREE.RingGeometry(1, 5, 90, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: theme.out, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 }));
    outside.position.y = 0.06 / R;
    outside.renderOrder = 4;
    outside.receiveShadow = true;
    edge.add(ring, outside);
    arena.add(edge);
    const deco = [];
    const k = Math.round(R * 0.95);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * TAU + rnd() * 0.08;
      const d = R + 5 + rnd() * 12;
      const s = 0.9 + rnd() * 1.1;
      const c = theme.prop[i % 3];
      const kind = Math.floor(rnd() * 4);
      const g = [];
      if (kind === 0) g.push(paint(new THREE.SphereGeometry(1.2, 18, 12).translate(0, 1.1, 0), '#e0102f'), paint(new THREE.CylinderGeometry(0.08, 0.07, 1.8, 6).rotateZ(-0.3).translate(0.3, 2.9, 0), '#3f8f14'));
      else if (kind === 1) g.push(paint(new THREE.CylinderGeometry(0.75, 1.2, 1.7, 18).translate(0, 0.85, 0), c), paint(new THREE.SphereGeometry(0.76, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 1.7, 0), c));
      else if (kind === 2) for (let q = 0; q < 5; q++) g.push(paint(new THREE.CylinderGeometry(0.42, 0.42, 0.62, 12).translate(0, q * 0.62 + 0.3, 0), q % 2 ? '#b8743a' : '#f3cf98'));
      else g.push(paint(new THREE.CapsuleGeometry(0.9, 0.6, 6, 16).translate(0, 1.2, 0), '#ffffff'), paint(new THREE.TorusGeometry(0.92, 0.12, 8, 24).rotateX(Math.PI / 2).translate(0, 1.2, 0), c));
      deco.push(merge(g).scale(s, s, s).rotateX(kind === 2 ? 0.25 : 0).translate(Math.cos(a) * d, 0, Math.sin(a) * d));
    }
    const props = new THREE.Mesh(merge(deco), gloss({ vertexColors: true }));
    props.castShadow = true;
    arena.add(props);
  }

  function splash(x, y, h, n, color, power = 1) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n && bits.length < 210; i++) {
      const a = Math.random() * TAU;
      const v = (2 + Math.random() * 7) * power;
      bits.push({ x, y, h, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 3 + Math.random() * 6 * power, r: (0.12 + Math.random() * 0.22) * (0.7 + power * 0.4), c: color, life: 0.5 + Math.random() * 0.5 });
    }
  }
  const kick = (c, v) => { c.sqv = (c.sqv || 0) + v; };

  function event(e, sim) {
    const s = sim.figures[e[1]];
    if (e[0] === 'ate' && s) {
      const c = s.cells.find((q) => q.id === e[6]) || s.cells[0];
      if (c && !((c.kickAt || 0) > time)) kick(c, 1.6), (c.kickAt = time + 0.12);
    } else if (e[0] === 'e') {
      const v = sim.figures[e[3]];
      const c = s?.cells.find((q) => q.id === e[2]) || s?.cells[0];
      if (!c || !v || !view.sees(e[5], e[6], 5)) return;
      kick(c, 6);
      c.gulp = time + 0.35;
      swallowed.push({ look: v.look, x: e[5], y: e[6], r: radiusOf(e[7]), s, id: c.id, t: 0, turn: Math.random() * 6 });
      if (swallowed.length > 20) swallowed.shift();
      splash(e[5], e[6], 1, 6, looks[v.look], 0.7);
      if (v === sim.me) view.cam.shake = calm ? 0 : 0.35;
    } else if (e[0] === 'y' && s) for (const c of s.cells) kick(c, -5);
    else if (e[0] === 'g' && s) {
      const c = s.cells.find((q) => q.id === e[2]);
      if (c) kick(c, 7);
    } else if (e[0] === 'q' && s) {
      splash(s.x, s.y, 1.5, 26, looks[s.look], 1.4);
      for (const c of s.cells) kick(c, 8);
      if (s === sim.me) view.cam.shake = calm ? 0 : 0.5;
    } else if (e[0] === 'h' && s) {
      splash(s.x, s.y, 3, 40, looks[s.look], 1.8);
      for (const c of s.cells) kick(c, 12);
      view.cam.shake = calm ? 0 : 0.6;
    } else if (e[0] === 'k' && s) {
      if (view.sees(s.x, s.y)) splash(s.x, s.y, 1, 16, looks[s.look], 1);
    } else if (e[0] === 't') {
      const f = sim.figures[e[2]];
      if (f) splash(f.x, f.y, 2, 12, [1, 1, 1], 1);
    } else if (e[0] === 'z' && e[2]) popped.set(e[1], time);
  }

  const cells = [];
  const press = [0, 0, 0].map(() => [0, 0, 0]);
  const Y = Math.sin(TILT);
  const Z = Math.cos(TILT);

  function drawCell(q, sim, dt, me) {
    const { c, s, x, y } = q;
    const r = (c.rs = c.rs === undefined ? c.r : c.rs + (c.r - c.rs) * Math.min(1, dt * 9));
    // A spring: every meal, split or bump makes the jelly dip and bounce.
    c.sqv = (c.sqv || 0) + (-(c.sq || 0) * 190 - (c.sqv || 0) * 7) * dt;
    c.sq = Math.max(-0.45, Math.min(0.45, (c.sq || 0) + c.sqv * dt));
    const vx = c.vx + c.bx;
    const vy = c.vy + c.by;
    const speed = Math.hypot(vx, vy);
    const dir = speed > 0.4 ? Math.atan2(vy, vx) : c.dir ?? 0;
    c.dir = c.dir === undefined ? dir : c.dir + Math.atan2(Math.sin(dir - c.dir), Math.cos(dir - c.dir)) * Math.min(1, dt * 8);
    const st = Math.min(0.3, speed / 70);
    const sq = calm ? 0 : c.sq;
    const flat = 0.84 * (1 - sq * 0.8);
    if (!blob.pool.ball(x, r * flat * 0.86, y, r * (1 + st + sq * 0.35), r * flat, r * (1 - st * 0.55 + sq * 0.35), -c.dir)) return;
    const k = blob.pool.n - 1;
    blob.pool.color(looks[s.look]);
    // Contacts: flat where jelly meets jelly, a tongue of jelly where it wants to melt or eat.
    press.forEach((p) => (p[2] = 0));
    let used = 0;
    const add = (dx, dy, depth) => {
      if (used < 3) press[used++] = [dx, dy, depth];
      else {
        const w = press.reduce((a, p, i) => (Math.abs(p[2]) < Math.abs(press[a][2]) ? i : a), 0);
        if (Math.abs(depth) > Math.abs(press[w][2])) press[w] = [dx, dy, depth];
      }
    };
    let near = null;
    let fear = 0;
    for (const o of cells) {
      if (o === q) continue;
      const dx = o.x - x;
      const dy = o.y - y;
      const d = Math.hypot(dx, dy) || 0.01;
      const gap = d - r - o.c.r;
      if (gap > 5) continue;
      const same = o.s === s;
      if (same) {
        const young = sim.t - Math.max(c.born, o.c.born) < 0.35;
        if ((c.merge <= 0.5 && o.c.merge <= 0.5) || young) {
          if (gap < 2) add(dx / d, dy / d, -Math.min(0.75, Math.max(0, (2 - gap) / 3.2) * Math.min(1, (o.c.r / r) * 1.3)));
        } else if (gap < 0) add(dx / d, dy / d, Math.min(0.5, 1 - (d * d + r * r - o.c.r ** 2) / (2 * d * r)));
        continue;
      }
      const eats = c.m > o.c.m * EDGE && o.s.shield <= 0;
      const flees = o.c.m > c.m * EDGE && s.shield <= 0;
      if (eats && gap < 3.5) {
        near = !near || gap < near.gap ? { gap, o } : near;
        if (gap < 1.4) add(dx / d, dy / d, -Math.min(0.42, ((1.4 - gap) / 3.4) * Math.min(1, (o.c.r / r) * 1.6)));
      } else if (flees && gap < 5) {
        fear = Math.max(fear, 1 - gap / 5);
        near ||= { gap, o };
      } else if (!eats && !flees && gap < 0) add(dx / d, dy / d, Math.min(0.5, 1 - (d * d + r * r - o.c.r ** 2) / (2 * d * r)));
    }
    const far = Math.hypot(x, y);
    if (far + r > sim.R) add(x / far, y / far, Math.min(0.45, (far + r - sim.R) / r));
    const ca = Math.cos(c.dir);
    const sa = Math.sin(c.dir);
    blob.attrs[0].array.set([(c.id * 1.7 + s.i * 2.3) % TAU, (calm ? 0.006 : 0.022) + Math.min(0.07, Math.abs(c.sqv) * 0.012), 0, 0], k * 4);
    for (let i = 0; i < 3; i++) blob.attrs[i + 1].array.set([press[i][0] * ca + press[i][1] * sa, -press[i][0] * sa + press[i][1] * ca, press[i][2], 0], k * 4);
    pools.tint.ball(x + r * 0.42, 0.06, y - r * 0.24, r * 1.02, 1, r * 0.98, 0);
    pools.tint.color(looks[s.look], 0.1);

    // Face: looks into the camera, turns with the way it goes.
    const look = near ? Math.atan2(near.o.y - y, near.o.x - x) : c.dir;
    c.face = c.face === undefined ? look : c.face + Math.atan2(Math.sin(look - c.face), Math.cos(look - c.face)) * Math.min(1, dt * 7);
    const turn = 0.42;
    let nx = Math.cos(c.face) * turn;
    let nz = Z + Math.sin(c.face) * turn * 0.7;
    let ny = Y * 0.95;
    const l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    // Axes on the skin: "right" and "down" as seen from the camera
    const rx = Math.sqrt(1 - nx * nx);
    const right = [rx, (-nx * ny) / rx, (-nx * nz) / rx];
    const down = [0, (-nz) / rx, ny / rx];
    const mid = r * flat * 0.86;
    const fcos = Math.cos(c.dir);
    const fsin = Math.sin(c.dir);
    const grow = 1.02 + st + sq * 0.35;
    const thin = 1.02 - st * 0.55 + sq * 0.35;
    const at = (a, b, out) => {
      const px = nx + right[0] * a + down[0] * b;
      const py = ny + right[1] * a + down[1] * b;
      const pz = nz + right[2] * a + down[2] * b;
      const q = Math.hypot(px, py, pz);
      // Follow the same stretch as the jelly underneath.
      const along = (px * fcos + pz * fsin) / q * grow;
      const across = (pz * fcos - px * fsin) / q * thin;
      return [x + (along * fcos - across * fsin) * r * out, mid + (py / q) * r * flat * out, y + (along * fsin + across * fcos) * r * out];
    };
    const hungry = near && !fear;
    const big = me && s !== me && me.alive && c.m > (me.cells[0]?.m || 0) * EDGE && !(sim.cfg.teams && s.team === me.team);
    const er = r * (fear ? 0.3 : 0.25);
    const blink = (time * 0.31 + s.i * 0.29 + c.id * 0.13) % 1 > 0.968 ? 0.12 : 1;
    const gx = Math.cos(c.face) * 0.42;
    const gz = Math.sin(c.face) * 0.42;
    for (const side of [-1, 1]) {
      const [ex, ey, ez] = at(side * 0.36, -0.2, 0.98);
      pools.eye.ball(ex, ey, ez, er, er * blink, er, 0);
      const px = ex + (nx * 0.72 + gx) * er * 0.72;
      const py = ey + ny * er * 0.66 * blink;
      const pz = ez + (nz * 0.72 + gz) * er * 0.72;
      const pr = er * (fear ? 0.38 : 0.52);
      pools.pupil.ball(px, py, pz, pr, pr * blink, pr, 0);
      if (blink === 1) pools.glint.ball(px + nx * pr * 0.75 - pr * 0.25, py + ny * pr * 0.85, pz + nz * pr * 0.75 - pr * 0.2, pr * 0.32, pr * 0.32, pr * 0.32, 0);
      if (big || s.boss) {
        const b = at(side * 0.36, -0.52, 1.06);
        pools.brow.place(b[0], b[1], b[2], 0, 0, side * -0.38, r * 0.17, r * 0.2, r * 0.2);
      }
    }
    const open = time < (c.gulp || 0) ? 1 : hungry ? 0.75 : fear ? 0.35 : big || s.boss ? 0.5 : 0.22;
    c.open = (c.open ?? 0.2) + (open - (c.open ?? 0.2)) * Math.min(1, dt * 12);
    const mo = at(0, 0.3, 0.95);
    const mw = r * (fear ? 0.13 : 0.13 + c.open * 0.27);
    const mh = r * (fear ? 0.17 : 0.05 + c.open * 0.24);
    // Lies on the skin: turned so that it faces the camera
    const tx = Math.PI / 2 - Math.asin(Math.min(1, ny)) ;
    pools.mouth.place(mo[0], mo[1], mo[2], tx - Math.PI / 2, Math.atan2(nx, nz), 0, mw, mh, r * 0.09);
    if (c.open > 0.4 && !fear) {
      const to = at(0, 0.3 + c.open * 0.13, 0.99);
      pools.tongue.place(to[0], to[1], to[2], tx - Math.PI / 2, Math.atan2(nx, nz), 0, mw * 0.62, mh * 0.42, r * 0.07);
    }
    if ((big || s.boss) && c.open > 0.35) for (const side of [-1, 1]) {
      const to = at(side * 0.13, 0.3 - c.open * 0.17, 1.04);
      pools.tooth.place(to[0], to[1], to[2], tx - Math.PI / 2, 0, 0, r * 0.045, r * 0.06, r * 0.045);
    }
    if (s.shield > 0.3 || (s.shield > 0 && !s.bot)) pools.bubble.ball(x, mid, y, r * 1.22, r * 1.1, r * 1.22, 0);
    if ((s.boss || s.i === leader) && c === q.first) pools.crown.place(x, mid + r * flat * 0.98, y - r * 0.12, -0.15, 0, 0, Math.max(0.7, r * 0.5));
  }

  let leader = -1;
  function draw(sim, dt, alpha, info) {
    time += dt;
    blob.time.value = calm ? time * 0.3 : time;
    const me = sim.me;
    const demo = api.mode !== 'play';
    const lag = info.moving ? (1 - Math.min(1, alpha)) / 60 : 0;
    let t = me;
    let fx = 0;
    let fy = 0;
    let v = 13;
    if (demo) {
      t = api.mode === 'show' ? me : sim.figures[0];
      if (!t.alive) t = sim.figures.find((s) => s.alive) || t;
      demoAt ||= [t.x, t.y];
      const k = 1 - Math.exp(-1.2 * dt);
      demoAt[0] += (t.x - demoAt[0]) * k;
      demoAt[1] += (t.y - demoAt[1]) * k;
      [fx, fy] = demoAt;
      v = api.mode === 'show' ? 20 : 9 + t.r * 1.05;
    } else {
      if (!me.alive) t = (api.watch?.alive ? api.watch : (api.watch = sim.t - me.diedAt > 2 ? sim.board().find((b) => b.s.alive)?.s : null)) || me;
      else api.watch = null;
      fx = t.x;
      fy = t.y;
      v = 12.5 + t.r * 1.15 + Math.sqrt(t.mass) * 0.16;
    }
    view.look(fx, fy, v, dt, fresh, info.panel);
    fresh = false;
    for (const p of all) p.begin();
    edge.scale.setScalar(sim.R);
    for (const f of moving) f(sim.t);
    if (zoneDisc) zoneDisc.material.opacity = 0.6 + (sim.zoneBy >= 0 ? 0.2 * Math.sin(time * 6) : 0);

    leader = -1;
    if (!demo && sim.figures.length > 2) {
      let top = 0;
      for (const s of sim.figures) if (s.alive && s.mass > top) top = s.mass, leader = s.i;
    }
    cells.length = 0;
    for (const s of sim.figures) {
      if (!s.alive) continue;
      let first = s.cells[0];
      for (const c of s.cells) if (c.m > first.m) first = c;
      for (const c of s.cells) {
        const back = info.mirror && s !== me ? 0 : lag;
        const x = (c.px = c.x + (c.sx || 0) - (c.vx + c.bx) * back);
        const y = (c.py = c.y + (c.sy || 0) - (c.vy + c.by) * back);
        if (view.sees(x, y, c.r)) cells.push({ c, s, x, y, first });
      }
    }
    // Small ones first: they shine through the big ones that lie over them.
    cells.sort((a, b) => a.c.r - b.c.r);
    const step = info.moving || demo ? dt : 0;
    for (const q of cells) drawCell(q, sim, Math.min(step, 0.034), demo ? null : me);

    for (let i = swallowed.length - 1; i >= 0; i--) {
      const w = swallowed[i];
      w.t += step;
      const c = w.s.alive && (w.s.cells.find((q) => q.id === w.id) || w.s.cells[0]);
      if (w.t > 1.3 || !c) {
        swallowed.splice(i, 1);
        continue;
      }
      const k = Math.min(1, w.t / 0.32);
      const e = k * k * (3 - 2 * k);
      const cx = c.px ?? c.x;
      const cy = c.py ?? c.y;
      const drift = c.r * 0.35;
      const x = w.x + (cx + Math.cos(w.turn + w.t * 2) * drift - w.x) * e;
      const y = w.y + (cy + Math.sin(w.turn + w.t * 2) * drift - w.y) * e;
      const r = Math.min(w.r, c.r * 0.5) * (1 - 0.35 * e) * Math.min(1, (1.3 - w.t) * 2.2);
      const h = Math.max(r * 0.8, c.r * 0.95 * e);
      inner.ball(x, h, y, r, r, r, 0);
      inner.color(looks[w.look]);
      for (const side of [-1, 1]) {
        pools.eye.ball(x + side * r * 0.36, h + r * 0.62, y + r * 0.62, r * 0.27, r * 0.27, r * 0.27, 0);
        pools.pupil.ball(x + side * r * 0.36, h + r * 0.8, y + r * 0.78, r * 0.13, r * 0.13, r * 0.13, 0);
      }
    }

    const want = sim.flavourNow();
    for (const o of sim.food) {
      if (!o || o.hide || !view.sees(o.x, o.y)) continue;
      const age = Math.min(1, (sim.t - o.born) * 4 + 0.05);
      if (o.kind) {
        // Spat out: flies in an arc from its owner
        const f = o.from >= 0 && sim.figures[o.from]?.alive ? sim.figures[o.from] : null;
        const k = f && age < 1 ? age : 1;
        const x = f ? f.x + (o.x - f.x) * k : o.x;
        const y = f ? f.y + (o.y - f.y) * k : o.y;
        pools.spit.ball(x, o.r * 0.8 + Math.sin(k * Math.PI) * 1.5, y, o.r * 1.06, o.r * 0.86, o.r * 1.06, 0);
        pools.spit.color(looks[f ? f.look : (sim.figures[o.from]?.look ?? 0)]);
        continue;
      }
      const r = o.r * age;
      if (want >= 0) forms[o.c].place(o.x, r * (o.c === want ? 1.1 + 0.3 * Math.abs(Math.sin(time * 4 + o.seed * 6)) : 0.8), o.y, 0, o.seed * 6, 0, o.c === want ? r * 1.2 : r * 0.85);
      else {
        pools.drop.ball(o.x, r * 0.95, o.y, r, r, r, 0);
        pools.drop.color(dropRgb[o.c]);
      }
    }
    for (const it of sim.items) {
      if (!view.sees(it.x, it.y, 2)) continue;
      const up = Math.sin(time * 2.6 + it.id) * 0.14;
      if (it.kind === 'kirsche') pools.cherry.place(it.x, 1 + up, it.y, 0, time * 0.8 + it.id, 0, 1.15);
      else {
        itemPools[it.kind].place(it.x, 1.6 + up, it.y, -0.45, Math.sin(time * 1.5 + it.id) * 0.5, 0, 1.25);
        pools.dish.ball(it.x, 0.2, it.y, 1.25, 1, 1.25, 0);
      }
    }
    for (const q of sim.spikes) {
      const [x, y] = sim.spikeAt(q);
      if (!view.sees(x, y, 3)) continue;
      if (q.gone) {
        pools.ghostSpike.ball(x, 0.1, y, q.r * 0.8, 1, q.r * 0.8, 0);
        continue;
      }
      const b = q.r * (1 + Math.sin(time * 2 + q.i) * 0.03);
      pools.spike.ball(x, b * 0.75, y, b, b, b, time * 0.3 + q.i);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const c = bits[i];
      c.life -= step;
      if (c.life <= 0) {
        bits.splice(i, 1);
        continue;
      }
      c.vh -= 24 * step;
      c.h += c.vh * step;
      if (c.h < c.r) c.h = c.r, c.vh *= -0.45, c.vx *= 0.6, c.vy *= 0.6;
      c.x += c.vx * step;
      c.y += c.vy * step;
      const q = c.r * Math.min(1, c.life * 4);
      pools.bit.ball(c.x, c.h, c.y, q, q, q, 0);
      pools.bit.color(c.c);
    }
    for (const p of all) p.end();
    for (const a of blob.attrs) a.needsUpdate = true;
  }

  const api = {
    mode: 'demo', load, draw, event, project: view.project, setPaused: view.setPaused,
    start: (fn) => view.onFrame((dt) => {
      fn(dt);
      return true;
    }),
    info: view.renderer.info,
    destroy: view.destroy,
  };
  return api;
}
