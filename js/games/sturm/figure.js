// The wooden players from the box: round head, big eyes, pullover, scarf in the wind.
import { THREE, canvasTexture } from '../three-kit.js';

const PULL = ['#f08c1c', '#f1dfbb', '#e2648a', '#8fb7d9', '#a7c957', '#c9a4e6'];
const SCARF = ['#fff3dc', '#d3301f', '#fff3dc', '#eaa51d', '#4a1547', '#137f66'];

export function createFigureKit() {
  const wood = new THREE.MeshPhysicalMaterial({
    roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35,
    map: canvasTexture(256, 256, (g) => {
      g.fillStyle = '#e9bd84';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#b9814a';
      for (let i = 0; i < 26; i++) {
        g.globalAlpha = 0.12 + ((i * 7) % 5) * 0.05;
        g.lineWidth = 1 + (i % 3);
        g.beginPath();
        for (let x = 0; x <= 256; x += 16) g.lineTo(x, i * 10 + Math.sin(x / 41 + i) * 4);
        g.stroke();
      }
    }),
  });
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 1 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#170612', roughness: 0.2, clearcoat: 1 });
  const cloth = PULL.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  const scarfs = SCARF.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }));
  const geo = {
    head: new THREE.SphereGeometry(0.34, 28, 20),
    body: new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.45, 0.05], [0.44, 0.16], [0.36, 0.45], [0.25, 0.72], [0.17, 0.8], [0, 0.82]].map((p) => new THREE.Vector2(...p)), 28),
    eye: new THREE.SphereGeometry(0.105, 18, 14),
    pupil: new THREE.SphereGeometry(0.052, 12, 10),
    mouth: new THREE.SphereGeometry(1, 14, 10),
    arm: new THREE.CapsuleGeometry(0.085, 0.36, 5, 12).translate(0, -0.22, 0),
    hand: new THREE.SphereGeometry(0.105, 14, 10),
    collar: new THREE.TorusGeometry(0.2, 0.075, 10, 24).rotateX(Math.PI / 2),
    tail: new THREE.PlaneGeometry(0.62, 0.17, 10, 1).translate(0.31, 0, 0),
    leg: new THREE.CapsuleGeometry(0.095, 0.3, 5, 12).translate(0, -0.2, 0),
    shoe: new THREE.SphereGeometry(0.12, 14, 10).scale(1, 0.75, 1.4),
  };

  function create(index, { legs = false } = {}) {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    root.add(tilt);
    const mesh = (parent, g, m, x = 0, y = 0, z = 0, shadow = true) => {
      const q = new THREE.Mesh(g, m);
      q.position.set(x, y, z);
      q.castShadow = shadow;
      parent.add(q);
      return q;
    };
    const pull = cloth[index % cloth.length];
    mesh(tilt, geo.body, pull);
    const head = new THREE.Group();
    head.position.y = 1.08;
    tilt.add(head);
    mesh(head, geo.head, wood);
    const pupils = [];
    for (const s of [-1, 1]) {
      mesh(head, geo.eye, white, s * 0.115, 0.06, 0.27, false);
      pupils.push(mesh(head, geo.pupil, black, s * 0.108, 0.06, 0.355, false));
    }
    const mouth = mesh(head, geo.mouth, black, 0, -0.13, 0.3, false);
    mesh(tilt, geo.collar, scarfs[index % scarfs.length], 0, 0.79, 0);
    const tailGeo = geo.tail.clone();
    const tail = new THREE.Mesh(tailGeo, scarfs[index % scarfs.length]);
    tail.position.set(0.12, 0.76, -0.12);
    tilt.add(tail);
    const arms = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 0.27, 0.66, 0.02);
      mesh(a, geo.arm, pull);
      mesh(a, geo.hand, wood, 0, -0.5, 0);
      tilt.add(a);
      return a;
    });
    const feet = !legs ? [] : [-1, 1].map((s) => {
      const l = new THREE.Group();
      l.position.set(s * 0.18, 0.06, 0);
      mesh(l, geo.leg, pull);
      mesh(l, geo.shoe, black, 0, -0.45, 0.05);
      tilt.add(l);
      return l;
    });
    const rest = tailGeo.attributes.position.array.slice();
    let mood = 'calm', moodAge = 9, look = 0;
    const f = {
      root, head, arms, feet,
      setMood(m) { mood = m; moodAge = 0; },
      lookAt(angle) { look = angle; },
      /** wind 0..1 */
      update(time, dt, wind = 0.25, phase = index) {
        moodAge += dt;
        const p = tailGeo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = rest[i * 3], y = rest[i * 3 + 1];
          p.setY(i, y - x * x * (0.9 - wind * 0.8) + Math.sin(time * (4 + wind * 9) - x * 9 + phase) * x * (0.08 + wind * 0.3));
          p.setZ(i, Math.sin(time * (3 + wind * 8) - x * 7 + phase * 2) * x * 0.3);
        }
        p.needsUpdate = true;
        const k = Math.min(1, moodAge / 0.25), out = Math.max(0, 1 - moodAge / (mood === 'win' ? 60 : 1.5));
        const shock = mood === 'shock' ? k * out : 0, joy = mood === 'joy' || mood === 'win' ? k * out : 0;
        const blink = (time * 0.7 + phase * 1.7) % 3.1 < 0.09 ? 0.1 : 1;
        for (const [i, q] of pupils.entries()) {
          q.position.x = (i ? 1 : -1) * 0.108 + Math.sin(look) * 0.045;
          q.scale.set(1 - shock * 0.35, blink * (1 - shock * 0.35), 1);
        }
        head.rotation.y = look * 0.6;
        head.rotation.x = shock * -0.25 + Math.sin(time * 1.3 + phase) * 0.03;
        mouth.scale.set(0.035 + joy * 0.045 + shock * 0.02, 0.02 + shock * 0.06 + joy * 0.025, 0.03);
        tilt.rotation.x = -shock * 0.4;
        tilt.position.y = joy * Math.abs(Math.sin(moodAge * 7)) * 0.3;
        tilt.rotation.z = Math.sin(time * 1.1 + phase) * 0.02;
        return shock + joy > 0.01;
      },
      dispose: () => tailGeo.dispose(),
    };
    return f;
  }
  return {
    create,
    dispose() {
      for (const g of Object.values(geo)) g.dispose();
      wood.map.dispose();
      for (const m of [wood, white, black, ...cloth, ...scarfs]) m.dispose();
    },
  };
}
