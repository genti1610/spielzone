// Shared drawing helpers for the arena games: soft bump maps, inlays in the floor, instanced meshes that are
// refilled every frame, and a camera rig that keeps the own figure in view beside panels.
import { THREE, createStage, addLights } from '../three-kit.js';

export { THREE };
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();

/** InstancedMesh that is filled from scratch each frame: begin(), put…(), end(). */
export class Pool {
  constructor(geometry, material, max, { cast = true, receive = false, tint = true } = {}) {
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = receive;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.max = max;
    this.n = 0;
    this.m = this.mesh.instanceMatrix.array;
    if (tint) {
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.c = this.mesh.instanceColor.array;
    }
  }
  begin() {
    this.n = 0;
  }
  color(rgb, mix = 0) {
    const o = (this.n - 1) * 3;
    this.c[o] = rgb[0] + (1 - rgb[0]) * mix;
    this.c[o + 1] = rgb[1] + (1 - rgb[1]) * mix;
    this.c[o + 2] = rgb[2] + (1 - rgb[2]) * mix;
  }
  /** Turned around the vertical axis only: the cheap case for balls. */
  ball(x, y, z, sx, sy, sz, turn) {
    if (this.n >= this.max) return false;
    const o = this.n++ * 16;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const m = this.m;
    m[o] = c * sx; m[o + 1] = 0; m[o + 2] = -s * sx; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = s * sz; m[o + 9] = 0; m[o + 10] = c * sz; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    return true;
  }
  place(x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) {
    if (this.n >= this.max) return false;
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)).toArray(this.m, this.n++ * 16);
    return true;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.c) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Lets the browser paint and react between two pieces of work. */
export const breathe = () => new Promise((done) => setTimeout(done));

/** Frees everything below `root` except the textures in `keep`. */
export function dropTree(root, keep) {
  root.traverse((node) => {
    node.geometry?.dispose();
    if (!node.material) return;
    for (const v of Object.values(node.material)) if (v?.isTexture && !keep.has(v)) v.dispose();
    node.material.dispose();
    if (node.isInstancedMesh) node.dispose();
  });
}

export const rgb = (hex) => {
  C.set(hex);
  return [C.r, C.g, C.b];
};

/** Same colour for all vertices, so differently coloured parts can be merged into one mesh. */
export function paint(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const [r, a, b] = rgb(hex);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, a, b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const merge = (list) => THREE.mergeGeometries(list, false);

/** Grey canvas as bump map. */
export function bump(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

const FORMS = {
  stern: (s, r) => {
    for (let i = 0; i <= 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const d = i % 2 ? r * 0.5 : r;
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
  },
  blume: (s, r) => {
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const d = r * (0.72 + 0.28 * Math.cos(a * 5));
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
  },
  herz: (s, r) => {
    s.moveTo(0, r * 0.9);
    s.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.7, -r * 1.1, 0, -r * 0.4);
    s.bezierCurveTo(r * 0.7, -r * 1.1, r * 1.5, -r * 0.1, 0, r * 0.9);
  },
  kreis: (s, r) => s.absarc(0, 0, r * 0.8, 0, Math.PI * 2),
  mond: (s, r) => {
    s.absarc(0, 0, r, 0.6, Math.PI * 2 - 0.6, false);
    s.absarc(r * 0.62, 0, r * 0.62, Math.PI * 2 - 1, 1, true);
  },
  blatt: (s, r) => {
    s.moveTo(-r, 0);
    s.quadraticCurveTo(0, -r * 0.9, r, 0);
    s.quadraticCurveTo(0, r * 0.9, -r, 0);
  },
  klecks: (s, r) => {
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const d = r * (0.82 + 0.12 * Math.sin(a * 3 + r) + 0.08 * Math.sin(a * 5));
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
  },
};
export const FORM_NAMES = Object.keys(FORMS);

/** Flat shape lying on the floor. */
export function inlay(form, r, x, y, turn, hex, height = 0) {
  const shape = new THREE.Shape();
  FORMS[form](shape, r);
  const g = new THREE.ShapeGeometry(shape, 10);
  g.rotateX(Math.PI / 2);
  // rotateX turns the face downwards: flip the triangles so that it looks up.
  const p = paint(g, hex);
  const a = p.attributes.position.array;
  for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
  p.computeVertexNormals();
  p.rotateY(-turn);
  p.translate(x, height, y);
  return p;
}

/**
 * Stage plus camera rig. The sim lies in the x/z plane.
 *   look(x, y, view, dt, snap)   view = half the shorter visible side in units
 */
export async function createArenaStage(host, { background, fov = 36, tilt = 0.98, light, sky = 0.55 }) {
  const stage = createStage(host, { background, fov, continuous: true, environment: 0, maxDpr: matchMedia('(pointer: coarse)').matches ? 1.75 : 2 });
  // Nothing is drawn before warm() is through: shaders would be built one by one in the first picture.
  stage.setPaused(true);
  stage.canvas.style.opacity = 0;
  stage.canvas.style.transition = 'opacity .3s';
  stage.renderer.toneMapping = THREE.NeutralToneMapping;
  await breathe();
  const pmrem = new THREE.PMREMGenerator(stage.renderer);
  const room = new THREE.RoomEnvironment();
  stage.scene.environment = pmrem.fromScene(room, 0.04).texture;
  stage.scene.environmentIntensity = sky;
  room.dispose?.();
  pmrem.dispose();
  const small = Math.min(host.clientWidth, host.clientHeight) < 520;
  const { sun, back } = addLights(stage.scene, { radius: 26, mapSize: small ? 1024 : 2048, position: [-0.55, 1.5, 0.35], ...light });
  stage.scene.add(sun.target);
  const lift = sun.position.clone();
  const cam = { x: 0, y: 0, view: 16, ox: 0, oy: 0, shake: 0 };
  const P = new THREE.Vector3();
  let sized = 0;
  return {
    ...stage, sun, back, cam,
    /** Builds all shaders in the background (where the browser can), then shows the picture. */
    async warm() {
      const wait = new Promise((done) => setTimeout(done, 2500));
      await Promise.race([stage.renderer.compileAsync(stage.scene, stage.camera).catch(() => {}), wait]);
      stage.canvas.style.opacity = 1;
    },
    look(x, y, view, dt, snap, shift = '') {
      const k = snap ? 1 : 1 - Math.exp(-9 * dt);
      cam.x += (x - cam.x) * k;
      cam.y += (y - cam.y) * k;
      cam.view += (view - cam.view) * (snap ? 1 : 1 - Math.exp(-2.4 * dt));
      cam.shake *= Math.exp(-7 * dt);
      const c = stage.camera;
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      const need = Math.max(cam.view * 0.82 / Math.max(0.6, Math.min(1, (w / h) * 1.05)), cam.view * 0.82);
      const d = Math.min(150, need / Math.tan((fov * Math.PI) / 360));
      const q = cam.shake ? Math.sin(performance.now() / 23) * cam.shake : 0;
      c.position.set(cam.x + q, Math.sin(tilt) * d, cam.y + Math.cos(tilt) * d);
      c.lookAt(cam.x + q, 0, cam.y);
      // Panels cover one side: move the picture, not the arena.
      const tx = shift === 'side' ? -w * 0.2 : 0;
      const ty = shift === 'low' ? h * 0.24 : 0;
      cam.ox += (tx - cam.ox) * (snap ? 1 : 1 - Math.exp(-6 * dt));
      cam.oy += (ty - cam.oy) * (snap ? 1 : 1 - Math.exp(-6 * dt));
      if (Math.abs(cam.ox) + Math.abs(cam.oy) > 0.5 || sized) {
        c.setViewOffset(w, h, cam.ox, cam.oy, w, h);
        sized = 1;
      }
      c.updateMatrixWorld();
      const r = Math.min(46, Math.max(16, d * 0.52));
      if (Math.abs(sun.shadow.camera.right - r) > 2) {
        Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
        sun.shadow.camera.updateProjectionMatrix();
      }
      // Whole shadow texels, otherwise edges crawl while the camera glides.
      const grid = (r * 2) / sun.shadow.mapSize.x * 4;
      sun.target.position.set(Math.round(cam.x / grid) * grid, 0, Math.round(cam.y / grid) * grid);
      sun.position.copy(sun.target.position).add(lift);
      cam.reach = d * Math.tan((fov * Math.PI) / 360) * Math.max(1, w / h) * 1.25 + 6;
      cam.reachY = d * Math.tan((fov * Math.PI) / 360) * 1.75 + 5;
    },
    sees: (x, y, r = 0) => Math.abs(x - cam.x) < cam.reach + r && Math.abs(y - cam.y) < cam.reachY + r,
    project(x, y, h = 1) {
      P.set(x, h, y).project(stage.camera);
      return [((P.x + 1) / 2) * host.clientWidth, ((1 - P.y) / 2) * host.clientHeight];
    },
  };
}
