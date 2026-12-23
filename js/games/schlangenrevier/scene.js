// The clay arena in 3D: thick striped snakes, balls, rolling pin, brook, whirl. Reads the sim, never changes it.
import { seeded } from '../arena/netz.js';
import { THREE, Pool, rgb, paint, merge, bump, inlay, FORM_NAMES, createArenaStage } from '../arena/knete.js';
import { disposeTree } from '../three-kit.js';
import { gapOf, ORB_MAX } from './sim.js';

export const LOOKS = [
  { name: 'Petrol und Senf', a: '#0c8577', b: '#ffb81f' },
  { name: 'Himbeere und Rosa', a: '#c4105f', b: '#ff93bd' },
  { name: 'Orange und Creme', a: '#ff7a1a', b: '#fff0d2' },
  { name: 'Lila und Flieder', a: '#6c3fb4', b: '#cda6ff' },
  { name: 'Rot und Gelb', a: '#e02a2a', b: '#ffd23c' },
  { name: 'Blau und Himmel', a: '#1f5fc9', b: '#8fd0ff' },
  { name: 'Flieder und Weiß', a: '#b57ae8', b: '#ffffff' },
  { name: 'Pink und Petrol', a: '#ff4a86', b: '#0f6d66' },
  { name: 'Schoko und Minze', a: '#7a4326', b: '#b8f5cf' },
  { name: 'Weiß und Rot', a: '#fdf6ea', b: '#e8264f' },
];
export const BALLS = ['#e0226d', '#ffb81f', '#ffffff', '#ff7a1a', '#0c8577', '#8e59d6'];
export const BALL_NAMES = ['rote Bälle', 'gelbe Würfel', 'weiße Ringe', 'orange Kegel', 'grüne Achtecke', 'lila Walzen'];

export const THEMES = {
  minze: { floor: '#8fe9c0', mark: '#7cdcb0', light: '#a9f3d2', pop: '#ffd05a', out: '#42b894', rim: ['#c4105f', '#ff93bd'], prop: ['#c4105f', '#ffb81f', '#0c8577'] },
  beere: { floor: '#ffb3cf', mark: '#ff9fc1', light: '#ffc9de', pop: '#fff0d2', out: '#d84a86', rim: ['#0c8577', '#ffb81f'], prop: ['#0c8577', '#ff7a1a', '#ffffff'] },
  senf: { floor: '#ffdc7c', mark: '#fbcf60', light: '#ffe79f', pop: '#ff9f6b', out: '#f0a02a', rim: ['#6c3fb4', '#cda6ff'], prop: ['#6c3fb4', '#c4105f', '#0c8577'] },
  himmel: { floor: '#aee0f7', mark: '#99d4f0', light: '#c6ecfb', pop: '#ffffff', out: '#4f9fce', rim: ['#ff7a1a', '#fff0d2'], prop: ['#ff7a1a', '#c4105f', '#ffd23c'] },
  pfirsich: { floor: '#ffc9a3', mark: '#ffbb8d', light: '#ffd9bd', pop: '#8fe9c0', out: '#e97e4c', rim: ['#1f5fc9', '#8fd0ff'], prop: ['#1f5fc9', '#ffd23c', '#c4105f'] },
};

const TAU = Math.PI * 2;
const ITEM_TINT = { magnet: '#e02a2a', schild: '#1f5fc9', blitz: '#ffd23c', doppel: '#6c3fb4' };

function prints(g, size) {
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  const rnd = seeded(4);
  for (let k = 0; k < 14; k++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const turn = rnd() * TAU;
    for (let i = 1; i < 9; i++) {
      g.strokeStyle = i % 2 ? 'rgba(40,40,40,.32)' : 'rgba(215,215,215,.3)';
      g.lineWidth = size / 110;
      g.beginPath();
      g.ellipse(x, y, i * size * 0.013, i * size * 0.019, turn, 0.4, 5.4);
      g.stroke();
    }
  }
}

function floorPaint(theme) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = theme.floor;
  g.fillRect(0, 0, 1024, 1024);
  const rnd = seeded(9);
  const blot = (x, y, r, col, al) => {
    for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) {
      const s = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      s.addColorStop(0, col);
      s.addColorStop(1, col + '00');
      g.globalAlpha = al;
      g.fillStyle = s;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 34; i++) blot(rnd() * 1024, rnd() * 1024, 60 + rnd() * 150, i % 2 ? theme.mark : theme.light, 0.5);
  // Thumb prints pressed into the clay
  for (let k = 0; k < 26; k++) {
    const x = 60 + rnd() * 900;
    const y = 60 + rnd() * 900;
    const turn = rnd() * TAU;
    g.globalAlpha = 0.5;
    g.strokeStyle = theme.mark;
    g.lineWidth = 2.5;
    for (let i = 1; i < 7; i++) {
      g.beginPath();
      g.ellipse(x, y, i * 5, i * 7.5, turn, 0.3, 5.6);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function stripes(a, b, n) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const g = c.getContext('2d');
  g.fillStyle = a;
  g.fillRect(0, 0, 64, 8);
  g.fillStyle = b;
  g.fillRect(38, 0, 26, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(n, 1);
  t.anisotropy = 8;
  return t;
}

function waves(color, light) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = light;
  g.lineCap = 'round';
  g.lineWidth = 9;
  // Arrow heads: the direction of the current is readable without colour.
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

export function createScene(host, { calm }) {
  const view = createArenaStage(host, { background: THEMES.minze.out, light: { key: 3.1, fill: 0.35, color: 0xfff3e2, fillColor: 0xffffff }, sky: 0.4 });
  const { scene } = view;
  const print = bump(512, prints);
  const clay = (extra) => new THREE.MeshStandardMaterial({ roughness: 0.5, bumpMap: print, bumpScale: 1.4, ...extra });
  const smooth = (extra) => new THREE.MeshStandardMaterial({ roughness: 0.35, ...extra });

  const bodyGeo = new THREE.SphereGeometry(1, 15, 7, 0, TAU, 0, Math.PI * 0.62);
  const headGeo = (() => {
    const skull = new THREE.SphereGeometry(1, 24, 16).scale(1.12, 0.98, 1.2).translate(-0.1, 0.05, 0);
    const snout = new THREE.SphereGeometry(0.86, 20, 14).scale(1.15, 0.78, 1.08).translate(0.85, -0.12, 0);
    const parts = [paint(skull, '#ffffff'), paint(snout, '#ffffff')];
    for (const z of [-1, 1]) {
      parts.push(paint(new THREE.SphereGeometry(0.5, 14, 10).translate(0.12, 0.72, z * 0.52), '#ffffff'));
      parts.push(paint(new THREE.SphereGeometry(0.075, 8, 6).translate(1.62, 0.26, z * 0.3), '#1d1216'));
    }
    return merge(parts);
  })();
  const tongueGeo = (() => {
    const p = [new THREE.CapsuleGeometry(0.09, 0.7, 3, 6).rotateZ(Math.PI / 2).translate(0.35, 0, 0)];
    for (const z of [-1, 1]) p.push(new THREE.CapsuleGeometry(0.075, 0.28, 3, 6).rotateZ(Math.PI / 2).rotateY(z * 0.6).translate(0.84, 0, -z * 0.09));
    return merge(p.map((g) => g.toNonIndexed()));
  })();
  const ballGeo = new THREE.SphereGeometry(1, 14, 10);
  const starShape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) starShape[i ? 'lineTo' : 'moveTo'](Math.cos((i * Math.PI) / 5 + Math.PI / 2) * (i % 2 ? 0.52 : 1.05), Math.sin((i * Math.PI) / 5 + Math.PI / 2) * (i % 2 ? 0.52 : 1.05));
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.13, bevelSegments: 3 }).translate(0, 0, -0.15);
  const crownGeo = (() => {
    const p = [new THREE.CylinderGeometry(0.62, 0.56, 0.32, 20, 1, true)];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      p.push(new THREE.ConeGeometry(0.2, 0.55, 8).translate(Math.cos(a) * 0.56, 0.38, Math.sin(a) * 0.56), new THREE.SphereGeometry(0.1, 8, 6).translate(Math.cos(a) * 0.56, 0.7, Math.sin(a) * 0.56));
    }
    return merge(p.map((g) => g.toNonIndexed()));
  })();

  const pools = {
    body: new Pool(bodyGeo, clay({ roughness: 0.44 }), 1700, { receive: true }),
    head: new Pool(headGeo, clay({ vertexColors: true, roughness: 0.4 }), 26),
    eye: new Pool(ballGeo, smooth({ roughness: 0.2 }), 52, { cast: false }),
    pupil: new Pool(ballGeo, smooth({ color: '#1a1014', roughness: 0.15 }), 52, { cast: false, tint: false }),
    glint: new Pool(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 52, { cast: false, tint: false }),
    tongue: new Pool(tongueGeo, smooth({ color: '#ff4b4b' }), 26, { tint: false }),
    ball: new Pool(ballGeo, clay({ roughness: 0.38, bumpScale: 0.7 }), ORB_MAX),
    crown: new Pool(crownGeo, smooth({ color: '#ffc21f', metalness: 0.25, side: THREE.DoubleSide }), 4, { tint: false }),
    bubble: new Pool(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.28, roughness: 0.05, clearcoat: 1, depthWrite: false }), 26, { cast: false }),
    star: new Pool(starGeo, smooth({ color: '#ffc21f', metalness: 0.2 }), 24, { tint: false }),
    chip: new Pool(new THREE.CylinderGeometry(1, 1, 0.4, 24), clay({}), 10),
    crumb: new Pool(new THREE.IcosahedronGeometry(1, 0), clay({}), 260),
    pin: new Pool(new THREE.LatheGeometry([[0, 0], [0.98, 0], [1, 0.15], [0.86, 0.9], [0.62, 1.8], [0.5, 2.3], [0.62, 2.7], [0.55, 3.1], [0.3, 3.36], [0, 3.42]].map(([x, y]) => new THREE.Vector2(x, y)), 22), clay({}), 60, { receive: true }),
    band: new Pool(new THREE.TorusGeometry(1, 0.17, 10, 26).rotateX(Math.PI / 2), clay({}), 130),
  };
  // Balls get a shape of their own when the colour matters.
  const forms = [ballGeo, new THREE.BoxGeometry(1.5, 1.5, 1.5), new THREE.TorusGeometry(0.72, 0.36, 8, 18).rotateX(Math.PI / 2), new THREE.ConeGeometry(1, 1.8, 14), new THREE.OctahedronGeometry(1.25), new THREE.CylinderGeometry(0.62, 0.62, 1.9, 14).rotateZ(Math.PI / 2)]
    .map((g, i) => new Pool(g, clay({ color: BALLS[i] }), 200, { tint: false }));
  for (const p of [...Object.values(pools), ...forms]) scene.add(p.mesh);

  const items = {};
  {
    const wrap = (g, hex) => paint(g, hex);
    items.magnet = merge([wrap(new THREE.TorusGeometry(0.5, 0.2, 10, 16, Math.PI), '#e02a2a'), ...[-1, 1].flatMap((s) => [wrap(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 12).translate(s * 0.5, -0.2, 0), '#e02a2a'), wrap(new THREE.CylinderGeometry(0.205, 0.205, 0.24, 12).translate(s * 0.5, -0.5, 0), '#ffffff')])]);
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.75); sh.lineTo(0.62, 0.5); sh.quadraticCurveTo(0.66, -0.4, 0, -0.8); sh.quadraticCurveTo(-0.66, -0.4, -0.62, 0.5);
    items.schild = merge([wrap(new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelSize: 0.08, bevelThickness: 0.08 }), '#1f5fc9'), wrap(new THREE.SphereGeometry(0.2, 12, 8).translate(0, 0, 0.3), '#8fd0ff')]);
    const bl = new THREE.Shape();
    [[0.15, 0.85], [-0.5, -0.1], [-0.05, -0.1], [-0.2, -0.85], [0.5, 0.2], [0.05, 0.2]].forEach(([x, y], i) => bl[i ? 'lineTo' : 'moveTo'](x, y));
    items.blitz = wrap(new THREE.ExtrudeGeometry(bl, { depth: 0.2, bevelSize: 0.08, bevelThickness: 0.08 }), '#ffd23c');
    items.doppel = merge([wrap(new THREE.SphereGeometry(0.42, 14, 10).translate(-0.34, 0, 0), '#6c3fb4'), wrap(new THREE.SphereGeometry(0.42, 14, 10).translate(0.34, 0, 0.1), '#cda6ff')]);
  }
  const itemPools = Object.fromEntries(Object.entries(items).map(([k, g]) => [k, new Pool(g, smooth({ vertexColors: true }), 5, { tint: false })]));
  for (const p of Object.values(itemPools)) scene.add(p.mesh);

  const rollers = [0, 1, 2].map(() => {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#d99a55', roughness: 0.55, bumpMap: print });
    const grip = new THREE.MeshStandardMaterial({ color: '#c4105f', roughness: 0.4 });
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2, 28), wood);
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.52, 0.05, 28), grip);
    const mark2 = mark.clone();
    mark.position.y = 0.72;
    mark2.position.y = -0.72;
    roll.add(mark, mark2);
    const ends = [-1, 1].map((s) => {
      const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.8, 6, 14), grip);
      e.userData.s = s;
      return e;
    });
    g.add(roll, ...ends);
    g.traverse((m) => { m.castShadow = m.receiveShadow = true; });
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: waves('#ffffff', '#e0226d'), transparent: true, opacity: 0.6, depthWrite: false }));
    lane.renderOrder = 3;
    g.visible = lane.visible = false;
    scene.add(g, lane);
    return { g, roll, ends, lane };
  });

  let arena = new THREE.Group();
  scene.add(arena);
  let edge = null;
  let water = [];
  let zoneRing = null;
  let theme = THEMES.minze;
  let looks = LOOKS.map((l) => [rgb(l.a), rgb(l.b)]);
  const ballRgb = BALLS.map(rgb);
  const crumbs = [];
  const flashes = [];
  let demoAt = null;
  let time = 0;
  let fresh = true;

  function load(sim, mode) {
    api.mode = mode;
    fresh = true;
    demoAt = null;
    crumbs.length = 0;
    for (const f of flashes.splice(0)) scene.remove(f.mesh), disposeTree(f.mesh);
    scene.remove(arena);
    disposeTree(arena);
    arena = new THREE.Group();
    scene.add(arena);
    water = [];
    theme = THEMES[sim.cfg.theme] || THEMES.minze;
    scene.background.set(theme.out);
    const R = sim.cfg.R;
    const tex = floorPaint(theme);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(R + 2, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    const uv = ground.geometry.attributes.uv;
    const p = ground.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 26, p.getZ(i) / 26);
    ground.receiveShadow = true;
    arena.add(ground);
    // Shapes pressed into the floor: every corner of the arena looks different.
    const rnd = seeded((sim.cfg.seed || 1) + 5);
    const parts = [];
    const count = Math.round(R * R * 0.018);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const d = Math.sqrt((i + 0.5) / count) * (R - 3);
      const big = i % 7 === 3;
      const r = big ? 4 + rnd() * 2.4 : 1.1 + rnd() * 1.9;
      parts.push(inlay(FORM_NAMES[Math.floor(rnd() * FORM_NAMES.length)], r, Math.cos(a) * d + rnd() * 2, Math.sin(a) * d + rnd() * 2, rnd() * TAU, i % 9 === 4 ? theme.pop : big || i % 2 ? theme.light : theme.mark, 0));
    }
    const marks = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    marks.position.y = 0.02;
    marks.renderOrder = 1;
    marks.receiveShadow = true;
    arena.add(marks);

    for (const f of sim.flows) {
      const map = waves('#4fb6d8', '#d8f4ff');
      if (f.type === 'river') {
        const pos = [];
        const uvs = [];
        const idx = [];
        const n = 60;
        for (let i = 0; i <= n; i++) {
          const along = -R - 2 + ((R + 2) * 2 * i) / n;
          const mid = f.off + Math.sin(along * 0.09) * (f.bend || 0);
          for (const s of [-1, 1]) {
            let x = along;
            let y = mid + s * f.w;
            const over = Math.hypot(x, y) / (R + 0.6);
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
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.18, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
        m.position.y = 0.035;
        m.renderOrder = 2;
        m.receiveShadow = true;
        water.push((t) => (map.offset.x = (-t * f.v) / 9 * 0.9));
        arena.add(m);
      } else {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d');
        g.translate(256, 256);
        const s = g.createRadialGradient(0, 0, 20, 0, 0, 256);
        s.addColorStop(0, '#2f8fbd'); s.addColorStop(0.8, '#6cc6e2'); s.addColorStop(1, '#6cc6e200');
        g.fillStyle = s;
        g.fillRect(-256, -256, 512, 512);
        g.lineCap = 'round';
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          for (let i = 0; i < 60; i++) {
            const a = (k / 5) * TAU + (i / 60) * 4.2;
            const d = 236 - i * 3.6;
            g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          }
          g.strokeStyle = 'rgba(224,246,255,.8)';
          g.lineWidth = 9;
          g.stroke();
        }
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.CircleGeometry(f.r, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.2, depthWrite: false }));
        m.position.set(f.x, 0.035, f.y);
        m.renderOrder = 2;
        m.receiveShadow = true;
        water.push((time) => (m.rotation.y = -time * 0.45 * Math.sign(f.v)));
        arena.add(m);
      }
    }
    if (sim.rules.hole) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(sim.rules.hole, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#16465f', roughness: 0.9 }));
      hole.position.y = 0.05;
      hole.renderOrder = 3;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(sim.rules.hole, 0.35, 12, 50).rotateX(Math.PI / 2), clay({ color: '#ffffff' }));
      lip.castShadow = true;
      arena.add(hole, lip);
    }
    zoneRing = null;
    if (sim.zone) {
      const z = sim.zone;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(z.r, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffd23c', roughness: 0.7, transparent: true, opacity: 0.75, depthWrite: false }));
      disc.position.set(z.x, 0.04, z.y);
      disc.renderOrder = 2;
      disc.receiveShadow = true;
      const lip = new THREE.Mesh(new THREE.TorusGeometry(z.r, 0.3, 10, 70).rotateX(Math.PI / 2), clay({ map: stripes('#ffffff', '#e0226d', 18) }));
      lip.position.set(z.x, 0.1, z.y);
      arena.add(disc, lip);
      zoneRing = disc;
    }
    for (const q of sim.portals) {
      [[q[0], q[1]], [q[2], q[3]]].forEach(([x, y]) => {
        const lip = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.42, 12, 40).rotateX(Math.PI / 2), clay({ color: q[4] || '#6c3fb4' }));
        lip.position.set(x, 0.25, y);
        lip.castShadow = true;
        const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2c1748', roughness: 0.6 }));
        disc.position.set(x, 0.05, y);
        disc.renderOrder = 3;
        arena.add(lip, disc);
      });
    }

    // The edge moves with the arena: a striped clay roll and everything outside of it.
    edge = new THREE.Group();
    const roll = new THREE.Mesh(new THREE.TorusGeometry(1, 0.95 / R, 14, 160).rotateX(Math.PI / 2), clay({ map: stripes(theme.rim[0], theme.rim[1], Math.round(R * 0.9)), bumpScale: 0.3 }));
    roll.castShadow = roll.receiveShadow = true;
    roll.position.y = 0.4 / R;
    const outside = new THREE.Mesh(new THREE.RingGeometry(1, 5, 90, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: theme.out, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }));
    outside.position.y = 0.06 / R;
    outside.renderOrder = 4;
    outside.receiveShadow = true;
    edge.add(roll, outside);
    arena.add(edge);
    const deco = [];
    const n = Math.round(R * 1.1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.08;
      const d = R + 4.5 + rnd() * 13;
      const s = 0.8 + rnd() * 1.1;
      const c = theme.prop[i % 3];
      const g = [];
      const kind = Math.floor(rnd() * 4);
      if (kind === 0) g.push(paint(new THREE.CylinderGeometry(0.4, 0.5, 1.6, 12).translate(0, 0.8, 0), '#fff0d2'), paint(new THREE.SphereGeometry(1.35, 18, 9, 0, TAU, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 1.4, 0), c));
      else if (kind === 1) for (let k = 0; k < 3; k++) g.push(paint(new THREE.SphereGeometry(1.2 - k * 0.3, 16, 10).scale(1, 0.72, 1).translate(0, 0.7 + k * 1.05, 0), k % 2 ? '#ffffff' : c));
      else if (kind === 2) g.push(paint(new THREE.TorusGeometry(1.1, 0.42, 10, 24).translate(0, 1.3, 0).rotateY(rnd() * 3), c));
      else g.push(paint(new THREE.ConeGeometry(1.1, 2.8, 16).translate(0, 1.4, 0), c), paint(new THREE.SphereGeometry(0.4, 12, 8).translate(0, 2.9, 0), '#ffffff'));
      deco.push(merge(g.map((x) => (x.index ? x.toNonIndexed() : x))).scale(s, s, s).translate(Math.cos(a) * d, 0, Math.sin(a) * d));
    }
    const props = new THREE.Mesh(merge(deco), clay({ vertexColors: true, bumpMap: null }));
    props.castShadow = true;
    arena.add(props);
  }

  function crumble(x, y, n, colors, power = 1) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n && crumbs.length < 250; i++) {
      const a = Math.random() * TAU;
      const v = (2 + Math.random() * 6) * power;
      crumbs.push({ x, y, h: 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 3 + Math.random() * 6 * power, r: 0.1 + Math.random() * 0.2, c: colors[i % colors.length], life: 0.6 + Math.random() * 0.5, turn: Math.random() * 6 });
    }
  }

  function event(e, sim) {
    const s = sim.snakes[e[1]];
    if (e[0] === 'ate' && s) {
      if (s.gulps.length < 6 && (!s.gulps.length || s.gulps[s.gulps.length - 1] > s.r * 1.5)) s.gulps.push(0);
      if (view.sees(e[4], e[5])) crumble(e[4], e[5], 2, [ballRgb[e[3]]], 0.35);
    } else if (e[0] === 'k' && s) {
      for (let d = 0; d < s.n; d += 3) if (view.sees(s.sx[d], s.sy[d])) crumble(s.sx[d], s.sy[d], 4, looks[s.look], 0.7);
      if (s === sim.me) view.cam.shake = calm ? 0 : 0.5;
    } else if (e[0] === 'h' && s) {
      crumble(s.x, s.y, 40, looks[s.look], 1.3);
      view.cam.shake = calm ? 0 : 0.35;
    } else if (e[0] === 'b' && s && view.sees(s.x, s.y, 12)) {
      // The closed ring lights up as a flat piece of clay and shrinks away.
      const k = Math.min(s.n - 1, Math.round(e[2] / s.gap));
      if (k < 4) return;
      const shape = new THREE.Shape();
      let cx = 0;
      let cy = 0;
      for (let i = 0; i <= k; i++) cx += s.sx[i], cy += s.sy[i];
      cx /= k + 1;
      cy /= k + 1;
      for (let i = 0; i <= k; i++) shape[i ? 'lineTo' : 'moveTo'](s.sx[i] - cx, s.sy[i] - cy);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOKS[s.look].b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      mesh.position.set(cx, 0.09, cy);
      mesh.renderOrder = 5;
      scene.add(mesh);
      flashes.push({ mesh, t: 0 });
      crumble(cx, cy, 10 + e[4], [ballRgb[1], looks[s.look][1]], 1);
    } else if (e[0] === 't') crumble(s.x, s.y, 14, [ballRgb[1], [1, 1, 1]], 0.9);
    else if (e[0] === 'port') crumble(e[4], e[5], 16, [rgb('#cda6ff')], 0.9);
  }

  const P2 = [0, 0];
  function drawSnake(s, sim, back, dt) {
    const { body, head, eye, pupil, glint, tongue, bubble, crown } = pools;
    const look = looks[s.look] || looks[0];
    for (let i = s.gulps.length - 1; i >= 0; i--) {
      s.gulps[i] += dt * 17;
      if (s.gulps[i] > s.len) s.gulps.splice(i, 1);
    }
    const r = s.r;
    // Length and thickness glide, a big meal does not jerk the tail.
    s.lenSeen = s.lenSeen === undefined || s.lifeSeen !== s.life ? s.len : s.lenSeen + (s.len - s.lenSeen) * Math.min(1, dt * 5);
    s.lifeSeen = s.life;
    const gap = gapOf(r);
    const n = Math.floor(s.lenSeen / gap);
    const blink = s.shield > 0 ? 0.12 + 0.12 * Math.sin(time * 12) : 0;
    if (view.sees(s.bx, s.by, s.br)) {
      for (let i = n; i >= 1; i--) {
        const d = i * gap;
        if (!s.trail.at(d + back, P2) || !view.sees(P2[0], P2[1])) continue;
        const left = s.lenSeen - d;
        let q = r * Math.min(1, 0.32 + left / (r * 5.5)) * (d < r * 2 ? 0.93 : 1);
        for (const g of s.gulps) q *= 1 + 0.3 * Math.exp(-(((d - g) / r) ** 2));
        const band = (i / 3) | 0;
        const second = s.boss ? i % 6 < 2 : band % 3 === 2;
        if (!body.ball(P2[0], q * 0.84, P2[1], q, q, q, i * 2.1)) break;
        body.color(look[second ? 1 : 0], blink);
      }
    }
    s.trail.at(back, P2);
    const x = (s.px = P2[0]);
    const y = (s.py = P2[1]);
    if (!view.sees(x, y, 4)) return;
    const eat = Math.min(0.16, s.gulps.reduce((m, g) => m + Math.max(0, 0.16 - g * 0.05), 0));
    const h = r * (1.13 + eat);
    head.place(x, h * 0.95, y, 0, -s.a, 0, h * (1 + (s.boosting ? 0.1 : 0)), h * (1 - eat * 0.5), h);
    head.color(look[0], blink);
    const cos = Math.cos(s.a);
    const sin = Math.sin(s.a);
    s.gaze = (s.gaze ?? 0) + (Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(s.ta - s.a), Math.cos(s.ta - s.a)))) - (s.gaze ?? 0)) * Math.min(1, dt * 8);
    const ga = s.a + (s.bot && !sim.mirror ? s.gaze : s === sim.me ? s.gaze : 0);
    const shut = (time * 0.35 + s.i * 0.37) % 1 > 0.965 ? 0.15 : s.stunned > 0 ? 0.45 : 1;
    for (const z of [-1, 1]) {
      const ex = x + (cos * 0.3 - sin * z * 0.55) * h;
      const ey = y + (sin * 0.3 + cos * z * 0.55) * h;
      const eh = h * 1.98;
      const er = h * 0.44;
      eye.ball(ex, eh, ey, er, er * shut, er, 0);
      eye.color([1, 1, 1]);
      const dx = Math.cos(ga) * 0.62;
      const dz = Math.sin(ga) * 0.62 + 0.18;
      const l = Math.hypot(dx, 0.72, dz);
      pupil.ball(ex + (dx / l) * er * 0.62, eh + (0.72 / l) * er * 0.62 * shut, ey + (dz / l) * er * 0.62, er * 0.52, er * 0.52 * shut, er * 0.52, 0);
      if (shut === 1) glint.ball(ex + (dx / l) * er * 1 - er * 0.12, eh + er * 0.98, ey + (dz / l) * er - er * 0.05, er * 0.15, er * 0.15, er * 0.15, 0);
    }
    const lick = Math.max(0, Math.sin(time * 1.7 + s.i * 1.3) - 0.72) * 3.4;
    if (lick > 0.05) tongue.place(x + cos * h * 1.65, h * 0.72, y + sin * h * 1.65, 0, -s.a + Math.sin(time * 30) * 0.14, 0, h * lick, h, h);
    if (s.shield > 0.3 || (s.shield > 0 && s.boss)) {
      bubble.ball(x, h, y, h * 2.1, h * 2.1, h * 2.1, 0);
      bubble.color([1, 1, 1]);
    }
    if (s.boss || s.i === leader) crown.place(x - cos * h * 0.35, h * (s.boss ? 2.05 : 2), y - sin * h * 0.35, 0, -s.a, 0.12, h * (s.boss ? 1 : 0.72));
  }

  let leader = -1;
  let glowAt = 0;
  function draw(sim, dt, alpha, info) {
    time += dt;
    const me = sim.me;
    const demo = api.mode === 'demo' || api.mode === 'show';
    // Camera
    let fx = 0;
    let fy = 0;
    let v = 20;
    if (demo) {
      const s = api.mode === 'show' ? me : sim.snakes[(sim.cfg.star ?? 0) % sim.snakes.length];
      const t = s?.alive ? s : sim.snakes.find((o) => o.alive);
      demoAt ||= [t?.x || 0, t?.y || 0];
      const k = 1 - Math.exp(-0.9 * dt);
      if (t) demoAt[0] += (t.x - demoAt[0]) * k, demoAt[1] += (t.y - demoAt[1]) * k;
      [fx, fy] = demoAt;
      v = api.mode === 'show' ? 21 : 13.5;
    } else {
      const t = me.alive ? me : (api.watch?.alive ? api.watch : (api.watch = sim.t - me.diedAt > 2.2 ? sim.board().find((b) => b.s.alive)?.s : null)) || me;
      if (me.alive) api.watch = null;
      t.trail.at(me === t || !info.mirror ? backOf(t, alpha, info) : 0, P2);
      fx = P2[0] + Math.cos(t.a) * 1.8;
      fy = P2[1] + Math.sin(t.a) * 1.8;
      v = 14.5 + t.r * 5.5;
    }
    const lead = api.lead || (api.lead = [fx, fy]);
    if (fresh) lead[0] = fx, lead[1] = fy;
    view.look(fx, fy, v, dt, fresh, info.panel);
    fresh = false;

    for (const p of Object.values(pools)) p.begin();
    for (const p of forms) p.begin();
    for (const p of Object.values(itemPools)) p.begin();
    edge.scale.setScalar(sim.R);
    for (const w of water) w(sim.t);
    if (zoneRing) zoneRing.material.opacity = 0.55 + (sim.zoneBy >= 0 ? 0.25 * Math.sin(time * 6) + 0.1 : 0);

    leader = -1;
    if (!demo && sim.snakes.length > 2) {
      let top = 0;
      for (const s of sim.snakes) if (s.alive && s.mass > top) top = s.mass, leader = s.i;
    }
    for (const s of sim.snakes) if (s.alive) drawSnake(s, sim, s === me || !info.mirror ? backOf(s, alpha, info) : 0, info.moving ? dt : 0);

    const want = sim.colourNow();
    for (const o of sim.orbs) {
      if (!o || o.hide || !view.sees(o.x, o.y)) continue;
      const age = Math.min(1, (sim.t - o.born) * 5 + 0.05);
      const q = o.r * age * (o.rich ? 1 + 0.08 * Math.sin(time * 5 + o.seed * 9) : 1);
      if (want >= 0) {
        forms[o.c].place(o.x, q * (o.c === want ? 1.1 + 0.25 * Math.abs(Math.sin(time * 4 + o.seed * 6)) : 0.8), o.y, 0, o.seed * 6, 0, o.c === want ? q * 1.15 : q * 0.8);
      } else {
        pools.ball.ball(o.x, q * 0.9, o.y, q, q, q, o.seed * 9);
        pools.ball.color(ballRgb[o.c]);
      }
    }
    for (const it of sim.items) {
      if (!view.sees(it.x, it.y, 2)) continue;
      const up = 1.35 + Math.sin(time * 2.6 + it.id) * 0.16;
      if (it.kind === 'gold') pools.star.place(it.x, up + 0.1, it.y, -0.45, Math.sin(time * 1.3 + it.id) * 0.6, 0, 1.05);
      else {
        itemPools[it.kind].place(it.x, up + 0.35, it.y, -0.45, Math.sin(time * 1.5 + it.id) * 0.5, 0, 1.25);
        pools.chip.ball(it.x, 0.2, it.y, 1.15, 1, 1.15, 0);
        pools.chip.color(rgb('#ffffff'));
      }
    }
    for (const p of sim.pins) {
      if (!view.sees(p.x, p.y, 4)) continue;
      pools.pin.ball(p.x, 0, p.y, p.r, p.r * 0.95, p.r, 0);
      pools.pin.color(rgb('#fff6e6'));
      for (const [h, q] of [[0.5, 0.92], [1.95, 0.6]]) {
        pools.band.ball(p.x, h * p.r * 0.95, p.y, p.r * q, p.r, p.r * q, 0);
        pools.band.color(rgb(theme.rim[0]));
      }
    }
    sim.gates.forEach((g, i) => {
      const done = i < sim.count.gates;
      const next = i === sim.count.gates;
      if (done || i > sim.count.gates + 1 || !view.sees(g[0], g[1], 3)) return;
      const q = next ? 2.5 + Math.sin(time * 5) * 0.15 : 1.7;
      pools.band.ball(g[0], 0.4, g[1], q, 1.6, q, time);
      pools.band.color(next ? rgb('#e0226d') : [1, 1, 1]);
      if (next) pools.star.place(g[0], 1.8 + Math.sin(time * 4) * 0.3, g[1], -0.45, time * 2, 0, 0.7);
    });

    rollers.forEach((o, i) => {
      const r = sim.rollers[i];
      o.g.visible = o.lane.visible = Boolean(r);
      if (!r) return;
      const p = sim.rollerAt(r, sim.t);
      o.g.position.set(p.x, 1.5, p.y);
      o.g.rotation.set(0, -r.a, 0);
      o.roll.rotation.set(Math.PI / 2, 0, 0);
      o.roll.scale.y = r.w;
      o.roll.rotation.y = 0;
      o.roll.rotateY(-p.d / 1.5);
      for (const e of o.ends) {
        e.rotation.x = Math.PI / 2;
        e.position.z = e.userData.s * (r.w + 1.4);
      }
      const len = sim.cfg.R * 2 + 6;
      o.lane.position.set(r.cx, 0.07, r.cy);
      o.lane.rotation.y = -r.a;
      o.lane.scale.set(len, 1, r.w * 2);
      o.lane.material.map.repeat.set(len / 8, r.w / 4);
      o.lane.material.map.offset.x = -time * 0.9;
      o.lane.material.opacity = p.on ? 0.22 : 0.35 + 0.25 * Math.sin(time * 9);
    });

    const step = info.moving || demo ? dt : 0;
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const c = crumbs[i];
      c.life -= step;
      if (c.life <= 0) {
        crumbs.splice(i, 1);
        continue;
      }
      c.vh -= 22 * step;
      c.h += c.vh * step;
      if (c.h < c.r) c.h = c.r, c.vh *= -0.35, c.vx *= 0.6, c.vy *= 0.6;
      c.x += c.vx * step;
      c.y += c.vy * step;
      const q = c.r * Math.min(1, c.life * 4);
      pools.crumb.place(c.x, c.h, c.y, c.turn + c.life * 7, c.turn, 0, q);
      pools.crumb.color(c.c);
    }
    glowAt += step;
    if (glowAt > 0.05) {
      glowAt = 0;
      for (const s of sim.snakes) if (s.alive && s.boosting && s.trail.at(s.len * 0.9, P2) && view.sees(P2[0], P2[1])) crumble(P2[0], P2[1], 1, [looks[s.look][1]], 0.4);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.t += dt;
      const k = Math.min(1, f.t / 0.75);
      f.mesh.material.opacity = 0.9 * (1 - k) ** 1.4;
      f.mesh.scale.setScalar(1 - 0.75 * k * k);
      if (k === 1) {
        scene.remove(f.mesh);
        disposeTree(f.mesh);
        flashes.splice(i, 1);
      }
    }
    for (const p of Object.values(pools)) p.end();
    for (const p of forms) p.end();
    for (const p of Object.values(itemPools)) p.end();
  }
  const backOf = (s, alpha, info) => (info.moving ? (1 - Math.min(1, alpha)) * s.v / 60 : 0);

  const api = {
    mode: 'demo', load, draw, event,
    project: view.project,
    setPaused: view.setPaused,
    start: (fn) => view.onFrame((dt) => {
      fn(dt);
      return true;
    }),
    info: view.renderer.info,
    destroy: view.destroy,
  };
  return api;
}
