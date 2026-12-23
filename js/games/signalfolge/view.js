// The instrument: a dark metal case with lit pads. Three.js scene, no rules here.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// One light colour per pad. The first four are as far apart as possible.
export const COLORS = ['#ff7238', '#ffdcae', '#9a63ff', '#2cc4bd', '#ff4f86', '#ffb52e', '#e07bff', '#5d9bff', '#a5cf6a'];
const ORDER = { 4: [0, 1, 2, 3], 6: [0, 5, 1, 4, 2, 3], 9: [0, 5, 1, 4, 6, 8, 2, 7, 3] };

export function gridFor(count, w, h) {
  if (count === 4) return [2, 2];
  if (count === 9) return [3, 3];
  return w >= h ? [3, 2] : [2, 3];
}

/** Rounded frame shape, used for the case and the wells. */
function plate(w, h, r) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

export function createView(host) {
  const phone = matchMedia('(pointer: coarse)').matches;
  const stage = createStage(host, { background: '#140a10', fov: 24, environment: 0.16, maxDpr: 2 });
  const { scene, camera, renderer } = stage;
  renderer.toneMappingExposure = 1.05;
  const { sun, back } = addLights(scene, { radius: 7, key: 1.5, fill: 0.8, color: 0xffdccb, fillColor: 0xb0567f, position: [-0.75, 1.5, 0.5], mapSize: phone ? 1024 : 2048 });
  scene.add(sun.target, back.target);

  // Two lamps are enough: one follows the pad that shines, one the pad before it.
  const lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene.add(l); return { light: l, pad: null }; });

  const brushed = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const v = 128 + (Math.random() - 0.5) * 70;
      g.strokeStyle = `rgba(${v},${v},${v},.35)`;
      g.lineWidth = 0.6 + Math.random();
      const y = Math.random() * 512;
      const x = Math.random() * 512 - 128;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60 + Math.random() * 260, y); g.stroke();
    }
  });
  brushed.colorSpace = THREE.NoColorSpace;
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  brushed.repeat.set(0.22, 0.22);
  const glowMap = canvasTexture(256, 256, (g) => {
    const f = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    f.addColorStop(0, 'rgba(255,255,255,.75)');
    f.addColorStop(0.35, 'rgba(255,255,255,.3)');
    f.addColorStop(0.7, 'rgba(255,255,255,.07)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, 256, 256);
  });
  // light inside of a pad: bright in the middle, darker at the rim
  const coreMap = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#4a4a4a';
    g.fillRect(0, 0, 256, 256);
    const f = g.createRadialGradient(128, 128, 8, 128, 128, 178);
    f.addColorStop(0, '#fff');
    f.addColorStop(0.5, '#bdbdbd');
    f.addColorStop(1, '#3c3c3c');
    g.fillStyle = f;
    g.fillRect(0, 0, 256, 256);
  });

  const table = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#3d142b', roughness: 0.7, metalness: 0 }));
  table.position.z = -0.62;
  table.receiveShadow = true;
  scene.add(table);

  let device = null;
  let pads = [];
  let leds = [];
  let count = 0;
  let size = [1, 1];
  let shape = '';

  function build(n, W, H) {
    const [cols, rows] = gridFor(n, W, H);
    // The pads take the shape of the free space, so the case always fills it.
    const strip = 0.34;
    const free = W / H;
    const aspect = clamp((free * rows) / cols * 1.02, 0.64, 1.8);
    const id = `${n}|${cols}|${aspect.toFixed(2)}`;
    if (id === shape) return;
    shape = id;
    count = n;
    if (device) {
      scene.remove(device);
      device.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) { if (m.userData.own) m.map?.dispose(); m.dispose(); }
      });
    }
    device = new THREE.Group();
    scene.add(device);
    const k = 4 / Math.max(cols * aspect, rows);
    const pw = aspect * k;
    const ph = k;
    const gap = 0.17;
    const edge = 0.3;
    const w = cols * pw + (cols - 1) * gap + edge * 2;
    const h = rows * ph + (rows - 1) * gap + edge * 2 + strip;
    size = [w, h];
    const metal = new THREE.MeshPhysicalMaterial({ color: '#3a2430', metalness: 0.7, roughness: 0.46, bumpMap: brushed, bumpScale: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#0b0609', roughness: 0.55, metalness: 0.2 });

    // case with openings
    const top = plate(w, h, 0.26);
    const holes = [];
    const spots = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -w / 2 + edge + pw / 2 + c * (pw + gap);
      const y = h / 2 - strip - edge - ph / 2 - r * (ph + gap);
      spots.push([x, y]);
      const hole = plate(pw + 0.05, ph + 0.05, 0.17);
      holes.push(new THREE.Path(hole.getPoints(8).map((p) => new THREE.Vector2(p.x + x, p.y + y))));
    }
    top.holes = holes;
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(top, { depth: 0.42, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 10 }), metal);
    body.position.z = -0.47;
    body.castShadow = body.receiveShadow = true;
    device.add(body);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.2), dark);
    floor.position.z = -0.4;
    device.add(floor);

    // a row of small lamps for the length of the sequence
    const n0 = 16;
    const ledGeo = new THREE.CapsuleGeometry(0.026, 0.1, 4, 8).rotateZ(Math.PI / 2);
    leds = Array.from({ length: n0 }, (_, i) => {
      const m = new THREE.Mesh(ledGeo, new THREE.MeshStandardMaterial({ color: '#120a0e', emissive: '#ffe3c8', emissiveIntensity: 0, roughness: 0.4 }));
      const room = Math.min(w - edge * 2, 4.2);
      m.position.set((i - (n0 - 1) / 2) * (room / n0), h / 2 - 0.3, 0.005);
      device.add(m);
      return m;
    });

    pads = spots.map(([x, y], i) => {
      const color = new THREE.Color(COLORS[ORDER[n][i]]);
      const geo = new THREE.RoundedBoxGeometry(pw, ph, 0.44, 5, 0.13);
      const mat = new THREE.MeshPhysicalMaterial({ color: color.clone().lerp(new THREE.Color('#12080d'), 0.8), roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.4, emissive: color, emissiveMap: coreMap, emissiveIntensity: 0.07 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, -0.1);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.i = i;
      device.add(mesh);
      // number, engraved
      const label = canvasTexture(64, 64, (g) => { g.font = '600 44px Figtree, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(i + 1), 32, 34); });
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: label, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false }));
      tag.material.userData.own = true;
      tag.position.set(-pw / 2 + 0.24, ph / 2 - 0.24, 0.226);
      mesh.add(tag);
      // light under the rim of the pad
      const rim = new THREE.Mesh(new THREE.ShapeGeometry(plate(pw + 0.05, ph + 0.05, 0.17), 8), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.55), toneMapped: false }));
      rim.position.set(x, y, -0.2);
      device.add(rim);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(pw * 2.3, ph * 2.3), new THREE.MeshBasicMaterial({ map: glowMap, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
      glow.position.set(x, y, 0.3);
      glow.renderOrder = 3;
      device.add(glow);
      // signs for "wrong" and "this one": never by colour alone
      const sign = (draw) => {
        const s = Math.min(pw, ph) * 0.62;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: canvasTexture(256, 256, draw), transparent: true, depthWrite: false, toneMapped: false }));
        m.material.userData.own = true;
        m.position.z = 0.23;
        m.visible = false;
        m.renderOrder = 4;
        mesh.add(m);
        return m;
      };
      const cross = sign((g) => { g.strokeStyle = '#fff'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(66, 66); g.lineTo(190, 190); g.moveTo(190, 66); g.lineTo(66, 190); g.stroke(); });
      const ring = sign((g) => { g.strokeStyle = '#1d0912'; g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 82, 0, 7); g.stroke(); });
      return { mesh, mat, rim, glow, color, cross, ring, x, y, level: 0, hold: 0, down: 0, press: false };
    });
    lamps.forEach((l) => { l.pad = null; l.light.intensity = 0; });
  }

  let inset = { l: 0, r: 0, t: 0, b: 0 };
  /** n pads inside of the free rectangle of the stage. */
  function layout(n, area) {
    inset = area;
    const W = Math.max(1, host.clientWidth);
    const H = Math.max(1, host.clientHeight);
    const fw = Math.max(60, W - inset.l - inset.r);
    const fh = Math.max(60, H - inset.t - inset.b);
    build(n, fw, fh);
    const tilt = 0.24;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    // distance at which the case fits into the rectangle, with some air for the perspective
    const need = Math.max((size[1] * Math.cos(tilt) + 0.42) / fh, (size[0] * 1.035 + 0.1) / fw) * H;
    const dist = need / 2 / tan;
    camera.clearViewOffset();
    camera.aspect = W / H;
    camera.position.set(0, -Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, -0.1);
    camera.setViewOffset(W, H, W / 2 - (inset.l + fw / 2), H / 2 - (inset.t + fh / 2), W, H);
    camera.updateProjectionMatrix();
    stage.invalidate();
  }

  function light(i, seconds, power = 1) {
    const p = pads[i];
    if (!p) return;
    p.level = power;
    p.hold = seconds;
    const lamp = lamps.find((l) => l.pad === p) || lamps.reduce((a, b) => ((a.pad?.level ?? 0) <= (b.pad?.level ?? 0) ? a : b));
    lamp.pad = p;
    lamp.light.color.copy(p.color);
    lamp.light.position.set(p.x, p.y, 0.9);
    stage.invalidate();
  }

  stage.onFrame((dt) => {
    let busy = false;
    for (const p of pads) {
      if (p.hold > 0) { p.hold -= dt; busy = true; } else if (p.level > 0) { p.level = Math.max(0, p.level - dt * 5.5); busy = true; }
      const want = p.press || p.hold > 0 ? 1 : 0;
      const d = p.down + (want - p.down) * Math.min(1, dt * (want ? 38 : 16));
      if (Math.abs(d - p.down) > 0.0005) busy = true;
      p.down = Math.abs(want - d) < 0.002 ? want : d;
      const k = p.level ** 1.4;
      p.mesh.position.z = -0.1 - p.down * 0.07;
      p.mat.emissiveIntensity = 0.07 + k * 1.05;
      p.glow.material.opacity = k * 0.34;
      p.rim.material.color.copy(p.color).multiplyScalar(0.5 + k * 0.9);
    }
    for (const l of lamps) l.light.intensity = l.pad ? l.pad.level ** 1.4 * 5 : 0;
    return busy;
  });

  return {
    stage, layout, light,
    get count() { return count; },
    pick(e) {
      const hit = stage.pick(e, pads.map((p) => p.mesh), false)[0];
      return hit ? hit.object.userData.i : -1;
    },
    /** -1 .. 1, for the sound */
    side: (i) => (pads[i] ? pads[i].x / (size[0] / 2) : 0),
    press(i, on) { if (pads[i]) { pads[i].press = on; stage.invalidate(); } },
    release() { pads.forEach((p) => { p.press = false; }); stage.invalidate(); },
    signs(wrong = -1, right = -1) {
      pads.forEach((p, i) => { p.cross.visible = i === wrong; p.ring.visible = i === right; });
      stage.invalidate();
    },
    /** total steps and how many are done; more than one row counts on from the start. */
    steps(total, done) {
      const n = leds.length;
      const page = Math.floor(Math.max(0, done - 1) / n);
      leds.forEach((m, i) => {
        const at = page * n + i;
        const v = at < done ? 1.5 : at < total ? 0.16 : 0;
        m.material.emissiveIntensity = v;
        m.visible = at < total;
      });
      // the used lamps stay in the middle
      const used = Math.max(1, Math.min(n, total - page * n));
      const gap = Math.min(size[0] - 0.7, 4.2) / n;
      leds.forEach((m, i) => { m.position.x = (i - (used - 1) / 2) * gap; });
      stage.invalidate();
    },
    /** Labels are painted with the web font once it is there. */
    repaint() { shape = ''; },
    destroy() { [brushed, glowMap, coreMap].forEach((t) => t.dispose()); stage.destroy(); },
  };
}
