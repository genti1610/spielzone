// Shared base for the Three.js games: stage (renderer, light, resize, loop, clean-up) and 3D dice.
import * as THREE from '../vendor/three.min.js';

export { THREE };

/**
 * Renderer, scene and camera filling `container`, with soft shadows and image-based light.
 * The loop only draws while something changes: call invalidate() after a change, or return true
 * from an onFrame callback to keep going.
 *
 * options: background (color|null), fov, shadows, exposure, maxDpr, continuous (draw every frame),
 *          environment (0..1 strength of the ambient studio light)
 */
export function createStage(container, {
  background = null, fov = 40, shadows = true, exposure = 1, maxDpr = 2, continuous = false, environment = 0.6,
} = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: background === null, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;aspect-ratio:auto;max-width:none;max-height:none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  if (background !== null) scene.background = new THREE.Color(background);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 500);

  if (environment > 0) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new THREE.RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    scene.environmentIntensity = environment;
    room.dispose?.();
    pmrem.dispose();
  }

  const frameFns = new Set();
  const resizeFns = new Set();
  let raf = 0;
  let last = 0;
  let paused = false;
  let destroyed = false;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  let slow = 0;

  function frame(now) {
    raf = 0;
    if (destroyed || paused) return;
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(raw, 0.05);
    // Weak GPUs: lower the resolution instead of dropping frames.
    slow = raw > 0.03 && raw < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40 && dpr > 1) {
      dpr = Math.max(1, dpr * 0.8);
      slow = 0;
      resize();
    }
    let more = continuous;
    for (const fn of [...frameFns]) if (fn(dt, now / 1000)) more = true;
    if (destroyed) return;
    renderer.render(scene, camera);
    if (more) request();
    else last = 0;
  }

  function request() {
    if (!raf && !paused && !destroyed) raf = requestAnimationFrame(frame);
  }

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const fn of resizeFns) fn(w, h);
    request();
  }
  let rotateRaf = 0;
  const onRotate = () => {
    resize();
    cancelAnimationFrame(rotateRaf);
    rotateRaf = requestAnimationFrame(resize);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  window.addEventListener('orientationchange', onRotate);
  window.visualViewport?.addEventListener('resize', resize);
  resize();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  return {
    THREE, renderer, scene, camera, canvas,
    /** fn(dt, time) before every drawn frame; return true to request another one. Returns an unsubscribe. */
    onFrame(fn) {
      frameFns.add(fn);
      request();
      return () => frameFns.delete(fn);
    },
    onResize(fn) {
      resizeFns.add(fn);
      fn(container.clientWidth, container.clientHeight);
      return () => resizeFns.delete(fn);
    },
    invalidate: request,
    /** Intersections for a pointer event. */
    pick(event, objects, recursive = true) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(objects, recursive);
    },
    setPaused(value) {
      paused = Boolean(value);
      last = 0;
      if (paused) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else request();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rotateRaf);
      observer.disconnect();
      window.removeEventListener('orientationchange', onRotate);
      window.visualViewport?.removeEventListener('resize', resize);
      frameFns.clear();
      resizeFns.clear();
      disposeTree(scene);
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** Key light with a shadow camera that covers `radius` around the origin, plus a cool fill from behind. */
export function addLights(scene, { radius = 10, key = 2.4, fill = 0.5, color = 0xfff1dc, fillColor = 0xbfd4ff, position = [0.55, 1.35, 0.7], mapSize = 2048 } = {}) {
  const sun = new THREE.DirectionalLight(color, key);
  sun.position.set(...position).multiplyScalar(radius * 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 6 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = radius * 0.002;
  const back = new THREE.DirectionalLight(fillColor, fill);
  back.position.set(-radius, radius * 0.8, -radius);
  scene.add(sun, back);
  return { sun, back };
}

/** Frees geometries, materials and textures below `root`. */
export function disposeTree(root) {
  root.traverse((node) => {
    node.geometry?.dispose?.();
    for (const material of [].concat(node.material || [])) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose?.();
    }
    if (node.isLight) node.shadow?.map?.dispose?.();
  });
}

/** A CanvasTexture painted by draw(ctx, w, h). */
export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/* ---- Dice ---- */

const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};
// BoxGeometry face order: +x, -x, +y, -y, +z, -z. Opposite faces add up to 7.
const FACE_VALUES = [2, 5, 1, 6, 3, 4];
const UP = {
  1: [0, 0, 0],
  2: [0, 0, Math.PI / 2],
  3: [-Math.PI / 2, 0, 0],
  4: [Math.PI / 2, 0, 0],
  5: [0, 0, -Math.PI / 2],
  6: [Math.PI, 0, 0],
};

/** A die (Mesh, edge length `size`). Its value shows on top after setDie() or rollDice(). */
export function createDie({ size = 1, color = '#fbf7ec', pip = '#1d1b1a' } = {}) {
  const geometry = new THREE.RoundedBoxGeometry(size, size, size, 5, size * 0.14);
  const materials = FACE_VALUES.map((value) => new THREE.MeshPhysicalMaterial({
    roughness: 0.32,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    map: canvasTexture(256, 256, (g) => {
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 256);
      for (const [x, y] of PIPS[value]) {
        const px = 128 + x * 62;
        const py = 128 + y * 62;
        const r = value === 1 ? 32 : 25;
        const shade = g.createRadialGradient(px, py - r * 0.35, r * 0.1, px, py, r);
        shade.addColorStop(0, '#000');
        shade.addColorStop(1, pip);
        g.fillStyle = shade;
        g.beginPath();
        g.arc(px, py, r, 0, Math.PI * 2);
        g.fill();
      }
    }),
  }));
  const die = new THREE.Mesh(geometry, materials);
  die.castShadow = true;
  die.receiveShadow = true;
  die.userData.size = size;
  setDie(die, 6);
  return die;
}

/** Orientation with `value` on top, turned by `yaw` around the vertical axis. */
export function dieQuaternion(value, yaw = 0) {
  const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  return spin.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...UP[value])));
}

export function setDie(die, value, yaw = 0) {
  die.userData.value = value;
  die.quaternion.copy(dieQuaternion(value, yaw));
}

/**
 * Throws dice so that they land on given values (the result is decided by the game, not by physics).
 *   stage   from createStage
 *   throws  [{ die, value, to: Vector3 (centre at rest), from?: Vector3 }]
 *   onBounce(strength 0..1)   for sounds
 * Resolves when all dice rest. Respects prefers-reduced-motion. cancel() on the promise jumps to the end.
 */
export function rollDice(stage, throws, { duration = 1.05, onBounce } = {}) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const runs = throws.map(({ die, value, to, from }, i) => {
    const size = die.userData.size;
    const start = from?.clone() ?? to.clone().add(new THREE.Vector3(size * (4 + Math.random() * 2), size * 3.5, size * (3 + Math.random() * 2)));
    const travel = to.clone().sub(start).setY(0);
    // Roll around the axis perpendicular to the way it travels.
    const axis = new THREE.Vector3(travel.z, 0, -travel.x).normalize();
    axis.y = (Math.random() - 0.5) * 0.5;
    axis.normalize();
    return {
      die, value, start, to, axis,
      end: dieQuaternion(value, (Math.random() - 0.5) * 1.1),
      turns: Math.PI * 2 * (1.6 + Math.random() * 0.9),
      time: calm ? 0.01 : duration * (0.92 + Math.random() * 0.2) + i * 0.05,
      bounces: 0,
    };
  });
  const q = new THREE.Quaternion();
  let t = 0;
  let off = () => {};
  let finish;
  const promise = new Promise((resolve) => { finish = resolve; });
  // Height: three bounces with shrinking arcs. [start, end, height in die sizes]
  const ARCS = [[0, 0.34, null], [0.34, 0.66, 1.15], [0.66, 0.86, 0.38], [0.86, 1, 0.09]];

  const step = (dt) => {
    t += dt;
    let busy = false;
    for (const r of runs) {
      const k = Math.min(1, t / r.time);
      if (k < 1) busy = true;
      const size = r.die.userData.size;
      const slide = 1 - (1 - k) ** 2.2;
      r.die.position.lerpVectors(r.start, r.to, slide);
      const index = Math.max(0, ARCS.findIndex(([, end]) => k <= end));
      const [a, b, h] = ARCS[index];
      const u = (k - a) / (b - a);
      const lift = h === null ? (r.start.y - r.to.y) * (1 - u * u) : h * size * 4 * u * (1 - u);
      const left = (1 - k) ** 1.7;
      // While an edge points down the centre must sit higher, or the cube would sink into the table.
      const tilt = Math.abs(Math.sin(2 * r.turns * left)) * 0.2 * size;
      r.die.position.y = r.to.y + Math.max(lift, k < 1 ? tilt : 0);
      r.die.quaternion.copy(q.setFromAxisAngle(r.axis, -r.turns * left)).multiply(r.end);
      if (index > r.bounces) {
        r.bounces = index;
        onBounce?.([1, 0.55, 0.22][index - 1]);
      }
      if (k === 1) r.die.userData.value = r.value;
    }
    if (!busy) {
      off();
      finish();
    }
    return busy;
  };
  off = stage.onFrame(step);
  promise.cancel = () => step(1e6);
  return promise;
}

/** Eased tween bound to the stage loop: tween(stage, 0.4, k => ...). Returns a promise with cancel(). */
export function tween(stage, seconds, fn, ease = (k) => 1 - (1 - k) ** 3) {
  let t = 0;
  let off = () => {};
  let done;
  const promise = new Promise((resolve) => { done = resolve; });
  const step = (dt) => {
    t += dt;
    const k = Math.min(1, t / Math.max(0.001, seconds));
    fn(k >= 1 ? 1 : ease(k));
    if (k < 1) return true;
    off();
    done();
    return true;
  };
  off = stage.onFrame(step);
  promise.cancel = () => step(1e6);
  return promise;
}
