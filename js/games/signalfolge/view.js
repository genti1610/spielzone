// Signalfolge picture: a wooden music box with big push buttons, lamps on the front and a dancing listener.
import { THREE, createStage, addLights, canvasTexture } from '../three-kit.js';
import { fitView, toScreen, makeFigure, grain, calm, clamp } from '../spielzeug/kit.js';

export const FLOOR = '#9a6ddb';
export const PADS = [
  { name: 'Rot', color: '#e8291f', sign: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z' },
  { name: 'Gelb', color: '#ffc814', sign: 'M12 2 15 8.800 22.500 9.500 16.800 14.500 18.500 22 12 18 5.500 22 7.200 14.500 1.500 9.500 9 8.800Z' },
  { name: 'Grün', color: '#12a883', sign: 'M12 3 22 20.500H2Z' },
  { name: 'Blau', color: '#2a6fe8', sign: 'M4 4h16v16H4Z' },
  { name: 'Rosa', color: '#ff7eb3', sign: 'M12 21.500C4 15.500 1.500 11.500 1.500 7.800 1.500 4.600 3.900 2.500 6.700 2.500c2.200 0 4.200 1.200 5.300 3.300 1.100-2.100 3.100-3.300 5.300-3.300 2.800 0 5.200 2.100 5.200 5.300 0 3.700-2.500 7.700-10.500 13.700Z' },
  { name: 'Weiß', color: '#f7ecd9', sign: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z' },
  { name: 'Orange', color: '#ff7a1a', sign: 'M14 2a10 10 0 1 0 8 15A8.500 8.500 0 0 1 14 2Z' },
  { name: 'Violett', color: '#5b2bb5', sign: 'M12 1.500 22 12 12 22.500 2 12Z' },
];
const GAP = 3.05;
const R = 1.16;
const LIGHT_SIGN = new Set([0, 2, 3, 7]);

export function createView(host, keys) {
  const stage = createStage(host, { background: FLOOR, fov: 30, continuous: true, environment: 0.5 });
  const { scene } = stage;
  stage.renderer.toneMapping = THREE.NeutralToneMapping;
  addLights(scene, { radius: 11, key: 1.8, fill: 0.35, position: [-0.6, 1.5, 0.45], color: 0xfff0e0, fillColor: 0xd8c0ff });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.ShadowMaterial({ color: '#2f0f66', opacity: 0.36 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.25;
  floor.receiveShadow = true;
  scene.add(floor);
  const quiet = calm();

  const woodMat = new THREE.MeshPhysicalMaterial({ color: '#eebf82', map: grain(512, 256, 0.8, 11, 26), roughness: 0.45, clearcoat: 0.35 });
  const walnut = new THREE.MeshPhysicalMaterial({ color: '#7d4729', map: grain(256, 256, 0.9, 17, 18), roughness: 0.45, clearcoat: 0.4 });
  const plateMat = new THREE.MeshPhysicalMaterial({ color: '#ff9c80', roughness: 0.6, clearcoat: 0.15 });

  const machine = new THREE.Group();
  scene.add(machine);
  let body = null;
  let plate = null;
  let lamps = [];
  let knob = null;
  let pads = []; // { i, group, dome, ring, hit, lit, press, shake, mark, home, from, to }
  let size = { w: 7, d: 7 };
  let cols = 2;
  let rows = 2;

  // Dome with its sign painted on top (texture seen from above).
  const domeGeo = new THREE.SphereGeometry(R, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  domeGeo.scale(1, 0.56, 1);
  {
    const p = domeGeo.attributes.position;
    const uv = domeGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / R / 2 + 0.5, 0.5 - p.getZ(i) / R / 2);
  }
  const ringGeo = new THREE.LatheGeometry([[1.52, 0.02], [1.48, 0.22], [1.34, 0.3], [1.22, 0.22], [1.17, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const poolGeo = new THREE.CircleGeometry(2.3, 40).rotateX(-Math.PI / 2);
  const poolTex = canvasTexture(128, 128, (g) => { const a = g.createRadialGradient(64, 64, 26, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,.95)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
  const markTex = {};
  const mark = (kind) => (markTex[kind] ??= canvasTexture(128, 128, (g) => {
    g.lineCap = 'round';
    g.lineWidth = 30; g.strokeStyle = '#2e1457';
    const draw = () => { g.beginPath(); if (kind === 'x') { g.moveTo(34, 34); g.lineTo(94, 94); g.moveTo(94, 34); g.lineTo(34, 94); } else g.arc(64, 64, 42, 0, 7); g.stroke(); };
    draw(); g.lineWidth = 16; g.strokeStyle = '#fff'; draw();
  }));

  function paintDome(i) {
    return canvasTexture(256, 256, (g) => {
      g.fillStyle = PADS[i].color;
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = LIGHT_SIGN.has(i) ? 'rgba(255,255,255,.9)' : 'rgba(96,30,10,.62)';
      g.save();
      g.translate(128, 120);
      g.scale(4.1, 4.1);
      g.translate(-12, -12);
      g.fill(new Path2D(PADS[i].sign));
      g.restore();
      if (keys) {
        g.font = '800 30px "Bricolage Grotesque", system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(String(i + 1), 128, 212);
      }
    });
  }

  const spot = (k) => new THREE.Vector3((k % cols - (cols - 1) / 2) * GAP, 0, (Math.floor(k / cols) - (rows - 1) / 2) * GAP);

  function build(n, wide) {
    const c = n === 4 ? 2 : wide ? n / 2 : 2;
    if (pads.length === n && c === cols) return;
    const order = pads.length === n ? pads.map((p) => p.slot) : null;
    cols = c;
    rows = n / c;
    clear();
    size = { w: cols * GAP + 1, d: rows * GAP + 1 };
    body = new THREE.Mesh(new THREE.RoundedBoxGeometry(size.w, 1.25, size.d, 5, 0.42), woodMat);
    body.position.y = -0.63;
    plate = new THREE.Mesh(new THREE.RoundedBoxGeometry(size.w - 0.5, 0.2, size.d - 0.5, 4, 0.1), plateMat);
    plate.position.y = -0.04;
    for (const m of [body, plate]) { m.castShadow = true; m.receiveShadow = true; machine.add(m); }
    const lampN = Math.floor((size.w - 2.6) / 0.62);
    lamps = Array.from({ length: lampN }, (_, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#5c4a4a', roughness: 0.3, clearcoat: 0.6 }));
      m.position.set(-size.w / 2 + 0.95 + i * 0.62, -0.62, size.d / 2 + 0.02);
      machine.add(m);
      return m;
    });
    knob = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.34, 28), new THREE.MeshPhysicalMaterial({ color: '#5b2bb5', roughness: 0.35, clearcoat: 0.5 }));
    cap.rotation.x = Math.PI / 2;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.04), new THREE.MeshBasicMaterial({ color: '#fff' }));
    line.position.set(0, 0.16, 0.19);
    knob.add(cap, line);
    knob.position.set(size.w / 2 - 0.95, -0.6, size.d / 2 + 0.14);
    cap.castShadow = true;
    machine.add(knob);

    pads = Array.from({ length: n }, (_, i) => {
      const slot = order?.[i] ?? i;
      const group = new THREE.Group();
      const map = paintDome(i);
      const dome = new THREE.Mesh(domeGeo, new THREE.MeshPhysicalMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.12 }));
      dome.castShadow = true;
      dome.receiveShadow = true;
      const ring = new THREE.Mesh(ringGeo, walnut);
      ring.castShadow = true;
      ring.receiveShadow = true;
      const light = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, color: PADS[i].color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      light.position.y = 0.075;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false }));
      flag.position.y = 1.0;
      flag.visible = false;
      flag.renderOrder = 5;
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.5, 20), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = 0.3;
      hit.userData.pad = i;
      group.add(dome, ring, light, flag, hit);
      group.position.copy(spot(slot));
      machine.add(group);
      return { i, slot, group, dome, light, flag, hit, lit: 0, glow: 0, press: 0, held: false, shake: 0 };
    });
  }
  function clear() {
    for (const o of [...machine.children]) {
      o.traverse((m) => {
        if (!m.isMesh) return;
        if (![domeGeo, ringGeo, poolGeo].includes(m.geometry)) m.geometry.dispose();
        if (![woodMat, walnut, plateMat].includes(m.material)) { if (m.material.map && m.material.map !== poolTex && !Object.values(markTex).includes(m.material.map)) m.material.map.dispose(); m.material.dispose(); }
      });
      machine.remove(o);
    }
    pads = [];
  }

  const figure = makeFigure({ body: '#5b2bb5', extra: 'phones', extraColor: '#ff5a35' });
  scene.add(figure.group);

  /* Notes that jump out of the buttons */
  const noteMat = PADS.map((p) => new THREE.MeshPhysicalMaterial({ color: p.color, roughness: 0.35, clearcoat: 0.5 }));
  const headGeo = new THREE.SphereGeometry(0.26, 16, 12).scale(1.2, 0.85, 0.7).rotateZ(0.35);
  const stemGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8).translate(0.26, 0.55, 0);
  const flagGeo = new THREE.CapsuleGeometry(0.07, 0.34, 4, 8).rotateZ(0.75).translate(0.42, 0.93, 0);
  const notes = Array.from({ length: 14 }, () => {
    const g = new THREE.Group();
    for (const geo of [headGeo, stemGeo, flagGeo]) { const m = new THREE.Mesh(geo, noteMat[0]); m.castShadow = true; g.add(m); }
    g.visible = false;
    scene.add(g);
    return { g, t: 9, v: new THREE.Vector3() };
  });
  let noteIndex = 0;
  function fly(i, big = 1) {
    if (quiet) return;
    const o = notes[noteIndex++ % notes.length];
    o.g.children.forEach((m) => { m.material = noteMat[i]; });
    pads[i].group.getWorldPosition(o.g.position);
    o.g.position.y = 0.8;
    o.v.set((Math.random() - 0.5) * 2.2, 4.2, -0.6 - Math.random());
    o.t = 0;
    o.big = big;
    o.g.visible = true;
  }

  let swapT = 1;
  let swapTime = 1;
  let lampState = { n: 0, on: 0, bad: -1 };
  let time = 0;

  function setView(screen, n, wide, inset) {
    build(n, wide);
    const w = size.w / 2 + 0.1;
    const d = size.d / 2 + 0.1;
    const p = [];
    for (const x of [-w, w]) for (const z of [-d, d]) p.push(new THREE.Vector3(x, 0.4, z), new THREE.Vector3(x, -1.25, z));
    const g = figure.group;
    const s = wide ? 1.05 : 0.95;
    g.scale.setScalar(s);
    g.position.set(wide ? size.w * 0.3 : size.w * 0.24, -1.25, -d - 1.0);
    p.push(new THREE.Vector3(g.position.x - 1.4, 2.7 * s - 0.6, g.position.z), new THREE.Vector3(g.position.x + 1.4, 2.7 * s - 0.6, g.position.z));
    g.rotation.x = -0.28;
    machine.rotation.y = 0;
    const dir = screen === 'start' ? new THREE.Vector3(wide ? 0.42 : 0.25, 1, 1.1) : new THREE.Vector3(0, 1, wide ? 0.72 : 0.6);
    fitView(stage, p, dir, inset);
    figure.look(0, 0.25);
  }

  stage.onFrame((dt) => {
    time += dt;
    if (swapT < 1) {
      swapT = Math.min(1, swapT + dt / swapTime);
      const k = swapT * swapT * (3 - 2 * swapT);
      pads.forEach((p, i) => {
        if (!p.from) return;
        p.group.position.lerpVectors(p.from, p.to, k);
        const far = p.from.distanceTo(p.to);
        p.group.position.y = far > 0.1 ? Math.sin(k * Math.PI) * (0.7 + (i % 2) * 0.9) : 0;
        if (swapT === 1) p.from = null;
      });
    }
    for (const p of pads) {
      p.lit = Math.max(0, p.lit - dt);
      p.glow += ((p.lit > 0 ? 1 : 0) - p.glow) * (1 - Math.exp(-dt * (p.lit > 0 ? 45 : 16)));
      p.press = Math.max(0, p.press - dt);
      const down = p.held || p.press > 0 || p.lit > 0;
      p.dome.position.y += ((down ? -0.2 : 0.1) - p.dome.position.y) * (1 - Math.exp(-dt * (down ? 40 : 14)));
      p.dome.material.emissiveIntensity = p.glow * 0.95 + (p.hint ? 0.35 + Math.sin(time * 10) * 0.2 : 0);
      p.light.material.opacity = p.glow * 0.85;
      p.shake = Math.max(0, p.shake - dt);
      p.dome.position.x = p.shake > 0 && !quiet ? Math.sin(time * 55) * 0.09 : 0;
      if (p.flag.visible) p.flag.quaternion.copy(stage.camera.quaternion);
    }
    lamps.forEach((l, i) => {
      const { n, on, bad } = lampState;
      const from = n > lamps.length ? Math.floor((i * n) / lamps.length) : i;
      const live = from < n;
      const lit = live && from < on;
      l.visible = true;
      l.material.color.set(!live ? '#8a6a55' : from === bad ? '#e8291f' : lit ? '#ffd23a' : '#4c3a44');
      l.material.emissive.set(lit ? '#ffb400' : '#000');
      l.material.emissiveIntensity = lit ? 0.6 : 0;
    });
    for (const o of notes) {
      if (!o.g.visible) continue;
      o.t += dt;
      if (o.t > 1.15) { o.g.visible = false; continue; }
      o.v.y -= 2.6 * dt;
      o.g.position.addScaledVector(o.v, dt);
      o.g.rotation.set(0, Math.sin(o.t * 4) * 0.4, Math.sin(o.t * 6) * 0.25);
      o.g.scale.setScalar(o.big * clamp(Math.min(o.t * 9, (1.15 - o.t) * 4), 0.01, 1));
    }
    figure.update(dt);
    return true;
  });

  return {
    stage, figure, setView,
    get count() { return pads.length; },
    light(i, secs, { dark = false } = {}) {
      if (dark) return;
      pads[i].lit = secs;
      fly(i);
    },
    press(i, held) { pads[i].press = 0.12; pads[i].held = held; },
    release() { pads.forEach((p) => { p.held = false; }); },
    wrong(i) { pads[i].shake = 0.45; pads[i].flag.material.map = mark('x'); pads[i].flag.material.needsUpdate = true; pads[i].flag.visible = true; },
    right(i) { pads[i].flag.material.map = mark('o'); pads[i].flag.material.needsUpdate = true; pads[i].flag.visible = true; pads[i].hint = true; },
    unmark() { pads.forEach((p) => { p.flag.visible = false; p.hint = false; }); },
    lamps(n, on, bad = -1) { lampState = { n, on, bad }; },
    knobTurn(k) { if (knob) knob.rotation.z = -k; },
    /** Buttons change places; every one of them moves. */
    swap(rnd, secs) {
      const slots = pads.map((p) => p.slot);
      let next;
      let guard = 60;
      do {
        next = [...slots];
        for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
      } while (guard-- && next.some((s, i) => s === slots[i]));
      pads.forEach((p, i) => { p.from = p.group.position.clone().setY(0); p.slot = next[i]; p.to = spot(p.slot); });
      swapT = 0;
      swapTime = quiet ? 0.25 : secs;
    },
    home() { pads.forEach((p, i) => { p.slot = i; p.from = null; p.group.position.copy(spot(i)); }); swapT = 1; },
    pick(e) { return stage.pick(e, pads.map((p) => p.hit), false)[0]?.object.userData.pad ?? -1; },
    at(i) { return toScreen(stage, pads[i].group.position.clone().setY(0.6)); },
    confetti() { pads.forEach((_, i) => { for (let k = 0; k < 2; k++) setTimeout(() => pads[i] && fly(i, 1.3), k * 260 + i * 60); }); },
    repaint() { pads.forEach((p) => { const old = p.dome.material.map; const map = paintDome(p.i); p.dome.material.map = map; p.dome.material.emissiveMap = map; p.dome.material.needsUpdate = true; old.dispose(); }); },
    destroy() {
      clear();
      [domeGeo, ringGeo, poolGeo, poolTex, woodMat, walnut, plateMat, headGeo, stemGeo, flagGeo, ...noteMat, ...Object.values(markTex)].forEach((o) => o.dispose());
      stage.destroy();
    },
  };
}
