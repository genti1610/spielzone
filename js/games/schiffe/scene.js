// Schiffe versenken: the 3D table with two tin basins, their ships and all effects.
import { THREE, addLights, canvasTexture, createStage, tween } from '../three-kit.js';
import { MISS, HIT } from './rules.js';
import { createShipyard, PALETTES } from './ships.js';

const PAPER = '#fbf5e4';
const INK = '#14335c';
const DEPTH = 0.5; // water level above the table
const RIM = 0.86;
export const INVALID = 5;
export const VALID = 6;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- Table: a paper sea chart ---- */

function chartTexture() {
  return canvasTexture(1536, 1536, (g, w) => {
    g.fillStyle = '#efe4c8';
    g.fillRect(0, 0, w, w);
    const blob = (cx, cy, r, seed, k) => {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const rr = r * k * (1 + 0.22 * Math.sin(a * 2 + seed) + 0.12 * Math.sin(a * 5 + seed * 2) + 0.05 * Math.sin(a * 9 + seed));
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
    };
    const lands = [[90, 210, 210, 1], [1420, 1330, 270, 4], [1400, 150, 150, 7], [160, 1400, 170, 2.5]];
    for (const [x, y, r, s] of lands) {
      ['#dfe6cb', '#cbdfc9', '#b5d6c6'].forEach((c, i) => { blob(x, y, r, s, 1.75 - i * 0.24); g.fillStyle = c; g.fill(); });
      blob(x, y, r, s, 1);
      g.fillStyle = '#e8cd92';
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#a5803f';
      g.stroke();
    }
    g.strokeStyle = 'rgba(20,51,92,.17)';
    g.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.moveTo(768, 768);
      g.lineTo(768 + Math.cos(a) * 1200, 768 + Math.sin(a) * 1200);
      g.stroke();
    }
    for (let i = 0; i <= 8; i++) {
      g.strokeRect(i * 192, -9, 192, w + 18);
      g.strokeRect(-9, i * 192, w + 18, 192);
    }
  });
}

/* ---- Water ---- */

function waterMaterial(size, cells) {
  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: size },
    uCells: { value: cells },
    uHover: { value: new THREE.Vector3(-1, -1, 0) },
    uGrid: { value: 1 },
    uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 9, 0)) },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCell;\nuniform float uTime;\nuniform float uSize;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCell = position.xz + uSize * .5;
        transformed.y += .022 * sin(vCell.x * 1.7 + uTime * 1.1) + .02 * sin(vCell.y * 2.1 - uTime * .9 + vCell.x * .6);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vCell;
        uniform float uTime; uniform float uSize; uniform float uGrid;
        uniform sampler2D uCells; uniform vec3 uHover; uniform vec4 uRip[8];
        float seaWave(vec2 p) {
          float t = uTime;
          float a = sin(p.x * 1.25 + t * .55 + 1.3 * sin(p.y * .95 + t * .35));
          float b = sin(p.y * 1.55 - t * .45 + 1.5 * sin(p.x * .8 - t * .28));
          float c = sin((p.x + p.y) * 2.3 + t * .8);
          return (a + b) * .4 + c * .14;
        }`)
      .replace('#include <color_fragment>', `
        vec2 p = vCell;
        float v = seaWave(p);
        vec3 paper = vec3(.96, .92, .8);
        vec3 ink = vec3(.012, .05, .13);
        vec3 red = vec3(.68, .025, .012);
        vec3 brass = vec3(.86, .46, .06);
        vec3 col = mix(vec3(.006, .15, .19), vec3(.02, .27, .27), smoothstep(-.7, .1, v));
        col = mix(col, vec3(.07, .43, .37), smoothstep(.12, .2, v) * .6);
        float crest = smoothstep(.07, .0, abs(v - .36));
        col = mix(col, vec3(.4, .8, .68), crest * .42);
        vec2 cell = floor(p);
        vec2 q = fract(p) - .5;
        float r = length(q);
        vec4 info = vec4(0.);
        if (cell.x >= 0. && cell.y >= 0. && cell.x < uSize && cell.y < uSize) info = texture2D(uCells, (cell + .5) / uSize);
        float state = floor(info.r * 255. + .5);
        float aa = max(fwidth(p.x), fwidth(p.y));
        float hatch = smoothstep(.5 - aa * 5., .5 + aa * 5., abs(fract((p.x + p.y) * 2.5) - .5) * 2.);
        float edge = max(abs(q.x), abs(q.y));
        if (info.b > .5) col = mix(col, brass, .34);
        if (uHover.z > .5) {
          if (cell.x == uHover.x || cell.y == uHover.y) col = mix(col, paper, .2);
          if (cell.x == uHover.x && cell.y == uHover.y) col = mix(col, paper, .45);
        }
        if (state == 1.) col = mix(col, ink, .28);
        else if (state == 2.) col = mix(col, red, .82);
        else if (state == 3.) col = mix(col, mix(ink, red, hatch * .75), .86);
        else if (state == 4.) col = mix(mix(col, ink, .16), paper, (1. - smoothstep(.055, .055 + aa * 1.5, r)) * .85);
        else if (state == 5.) col = mix(col, mix(paper, red, hatch), .85);
        else if (state == 6.) { col = mix(col, paper, .34); col = mix(col, paper, smoothstep(.43 - aa, .43, edge) * .7); }
        vec2 g = abs(fract(p - .5) - .5);
        float lines = 1. - smoothstep(.013, .013 + aa * 1.4, min(g.x, g.y));
        col = mix(col, paper, lines * .62 * uGrid);
        if (info.g > .5) {
          col = mix(col, paper, .55);
          float ring = smoothstep(aa * 1.5, 0., abs(r - .33) - .055);
          float cross = smoothstep(aa * 1.5, 0., min(abs(q.x), abs(q.y)) - .03) * step(.2, r) * step(edge, .47);
          float dot = smoothstep(aa * 1.5, 0., r - .075);
          col = mix(col, red, max(max(ring, cross), dot));
        }
        for (int i = 0; i < 8; i++) {
          float age = uRip[i].z;
          if (age > 1.6) continue;
          float d = distance(p, uRip[i].xy);
          float ring = smoothstep(.13, .0, abs(d - age * uRip[i].w)) + .6 * smoothstep(.09, .0, abs(d - age * uRip[i].w * .55));
          col = mix(col, paper, clamp(ring, 0., 1.) * (1. - age / 1.6) * .8);
        }
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float e = .06;
        float n0 = seaWave(vCell * 1.6);
        vec3 bump = vec3(n0 - seaWave((vCell + vec2(e, 0.)) * 1.6), 0., n0 - seaWave((vCell + vec2(0., e)) * 1.6));
        normal = normalize(normal + (viewMatrix * vec4(bump * 1.5, 0.)).xyz);`);
  };
  material.userData.uniforms = uniforms;
  return material;
}

/* ---- Islands ---- */

function islandMesh(cells, size) {
  const parts = [];
  const add = (g, color, x, y, z, ry = 0, rz = 0) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute('uv');
    flat.computeVertexNormals();
    const c = new THREE.Color(color);
    const n = flat.attributes.position.count;
    flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    flat.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz)));
    flat.translate(x, y, z);
    parts.push(flat);
  };
  cells.forEach((c, i) => {
    const x = (c % size) - size / 2 + 0.5;
    const z = Math.floor(c / size) - size / 2 + 0.5;
    const r = (k) => { const s = Math.sin(c * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); };
    add(new THREE.CylinderGeometry(0.44, 0.56, 0.16, 9), 0xecca86, x, 0.05, z, r(1) * 3);
    if (cells.includes(c + 1) && (c + 1) % size) add(new THREE.CylinderGeometry(0.4, 0.5, 0.15, 8), 0xecca86, x + 0.5, 0.045, z, r(5));
    if (cells.includes(c + size)) add(new THREE.CylinderGeometry(0.4, 0.5, 0.15, 8), 0xecca86, x, 0.045, z + 0.5, r(6));
    if (i % 4 === 1) { // lighthouse
      add(new THREE.CylinderGeometry(0.11, 0.16, 0.3, 12), 0xfbf5e4, x, 0.27, z);
      add(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 12), 0xc92a1e, x, 0.5, z);
      add(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 12), 0xfbf5e4, x, 0.65, z);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 8), 0xf0b63c, x, 0.76, z);
      add(new THREE.ConeGeometry(0.11, 0.12, 12), 0xc92a1e, x, 0.86, z);
    } else {
      add(new THREE.IcosahedronGeometry(0.3 + r(2) * 0.08, 1).scale(1, 0.62, 1), 0x4f9a55, x + (r(3) - 0.5) * 0.15, 0.13, z + (r(4) - 0.5) * 0.15);
      if (i % 2 === 0) {
        add(new THREE.CylinderGeometry(0.022, 0.035, 0.42, 6), 0x9a6a35, x + 0.05, 0.45, z, 0, -0.18);
        for (let k = 0; k < 5; k++) add(new THREE.ConeGeometry(0.055, 0.32, 4).rotateZ(-1.9).translate(0.14, 0, 0), 0x2f7d46, x + 0.09, 0.66, z, k * 1.257);
      } else add(new THREE.DodecahedronGeometry(0.13), 0xb9ab93, x - 0.2, 0.17, z + 0.2);
    }
  });
  const geometry = THREE.mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* ---- Basin ---- */

function createBasin(world, cfg, side, palette) {
  const { size } = cfg;
  const { blocked } = cfg.sides[side];
  const group = new THREE.Group();
  const outer = size / 2 + RIM;
  const data = new Uint8Array(size * size * 4);
  const cells = new THREE.DataTexture(data, size, size);
  cells.needsUpdate = true;
  const material = waterMaterial(size, cells);
  const u = material.userData.uniforms;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(size + 0.06, size + 0.06, 40, 40).rotateX(-Math.PI / 2), material);
  water.receiveShadow = true;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(size + 12, size + 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  pad.visible = false;

  const round = (h, r) => {
    const s = new THREE.Shape();
    s.moveTo(-h + r, -h);
    s.lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r);
    s.lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h);
    s.lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r);
    s.lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h);
    return s;
  };
  const shape = round(outer - 0.05, 0.5);
  shape.holes.push(round(size / 2 + 0.05, 0.06));
  const enamel = new THREE.MeshPhysicalMaterial({ color: palette === 'own' ? 0x1b4a86 : 0xbb2519, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.52, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 8 }).rotateX(Math.PI / 2).translate(0, 0.06, 0), enamel);
  frame.castShadow = true;
  frame.receiveShadow = true;
  // Brass studs in the corners
  const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), new THREE.MeshStandardMaterial({ color: 0xe0a83a, metalness: 0.75, roughness: 0.25 }), 4);
  const m4 = new THREE.Matrix4();
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z], i) => studs.setMatrixAt(i, m4.makeTranslation(x * (outer - 0.42), 0.1, z * (outer - 0.42))));

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = labelCanvas.height = 1024;
  const labels = new THREE.CanvasTexture(labelCanvas);
  labels.colorSpace = THREE.SRGBColorSpace;
  labels.anisotropy = 8;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(outer * 2, outer * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: labels, transparent: true, roughness: 0.6, depthWrite: false }));
  plate.position.y = 0.118;
  let title = '';
  function drawLabels() {
    const g = labelCanvas.getContext('2d');
    const k = 1024 / (outer * 2);
    g.clearRect(0, 0, 1024, 1024);
    g.fillStyle = PAPER;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${0.58 * k}px "Bricolage Grotesque", system-ui, sans-serif`;
    // Drawn taller than wide: the table is seen at a slant
    const write = (text, x, y) => {
      g.save();
      g.translate(x, y);
      g.scale(0.9, 1.12);
      g.fillText(text, 0, 0);
      g.restore();
    };
    for (let i = 0; i < size; i++) {
      write(String.fromCharCode(65 + i), (RIM + i + 0.5) * k, 0.47 * k);
      write(String(i + 1), 0.45 * k, (RIM + i + 0.54) * k);
    }
    g.strokeStyle = 'rgba(251,245,228,.75)';
    g.lineWidth = 0.035 * k;
    g.beginPath();
    g.roundRect(0.1 * k, 0.1 * k, 1024 - 0.2 * k, 1024 - 0.2 * k, 0.42 * k);
    g.stroke();
    if (title) {
      g.font = `700 ${0.46 * k}px "Bricolage Grotesque", system-ui, sans-serif`;
      let text = title;
      while (g.measureText(text).width > size * 0.75 * k) text = `${text.slice(0, -2)}…`.replace('……', '…');
      const w = g.measureText(text).width + 0.7 * k;
      const y = 1024 - 0.44 * k;
      g.fillStyle = '#e9b84c';
      g.beginPath();
      g.roundRect(512 - w / 2, y - 0.3 * k, w, 0.6 * k, 0.12 * k);
      g.fill();
      g.fillStyle = INK;
      write(text, 512, y + 0.02 * k);
    }
    labels.needsUpdate = true;
  }
  drawLabels();
  document.fonts?.ready.then(() => !world.dead && drawLabels());

  // Floats for misses and caps for hits
  const n = size * size;
  const floats = new THREE.InstancedMesh(new THREE.TorusGeometry(0.2, 0.07, 8, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.5 }), n);
  const barsA = new THREE.BoxGeometry(0.5, 0.07, 0.12).rotateY(Math.PI / 4);
  const barsB = new THREE.BoxGeometry(0.5, 0.07, 0.12).rotateY(-Math.PI / 4);
  const disc = new THREE.CylinderGeometry(0.33, 0.35, 0.05, 20).translate(0, -0.035, 0);
  const tint = (g, c) => {
    const color = new THREE.Color(c);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [color.r, color.g, color.b][i % 3]), 3));
    return g;
  };
  const caps = new THREE.InstancedMesh(THREE.mergeGeometries([tint(barsA, 0xfffaf0), tint(barsB, 0xfffaf0), tint(disc, 0xd3200f)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), n);
  for (const mesh of [floats, caps]) {
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
  }
  group.add(water, pad, frame, studs, plate, floats, caps);
  if (blocked.length) group.add(islandMesh(blocked, size));

  const local = (c, y = 0) => new THREE.Vector3((c % size) - size / 2 + 0.5, y, Math.floor(c / size) - size / 2 + 0.5);
  const states = new Uint8Array(n);
  const ships = []; // { group, pose, sunk, sinking, lift }
  const scans = new THREE.Group();
  group.add(scans);

  /* Fog */
  const fog = cfg.fog ? new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xb9c6c4, emissiveIntensity: 0.45 }), n * 2) : null;
  const fogNow = new Float32Array(n);
  let fogSet = new Set();
  if (fog) {
    fog.frustumCulled = false;
    group.add(fog);
  }

  function poseOf(s) {
    return { x: s.x + (s.d ? 0.5 : s.len / 2) - size / 2, z: s.y + (s.d ? s.len / 2 : 0.5) - size / 2, turn: s.d ? Math.PI / 2 : 0 };
  }

  const basin = {
    group, side, size, outer, local, ships, water, pad, u,
    setTitle(text) {
      title = text;
      drawLabels();
    },
    cell(c, state) {
      states[c] = state;
      data[c * 4] = state;
      data[c * 4 + 3] = 255;
      cells.needsUpdate = true;
    },
    aims(list) {
      for (let c = 0; c < n; c++) data[c * 4 + 1] = list.includes(c) ? 255 : 0;
      cells.needsUpdate = true;
    },
    hover(c) {
      if (c === null || c < 0) u.uHover.value.z = 0;
      else u.uHover.value.set(c % size, Math.floor(c / size), 1);
    },
    /** Redraws all marks from the public view. */
    marks(view, scanList = []) {
      let f = 0;
      let h = 0;
      for (let c = 0; c < n; c++) {
        basin.cell(c, view[c]);
        const p = local(c);
        if (view[c] === MISS) floats.setMatrixAt(f++, m4.makeTranslation(p.x, 0.06, p.z));
        const ship = view[c] === HIT && ships.find((s) => !s.sunk && s.cells.includes(c));
        if (view[c] === HIT) caps.setMatrixAt(h++, m4.makeTranslation(p.x, ship ? 0.62 : 0.13, p.z));
        data[c * 4 + 2] = 0;
      }
      floats.count = f;
      caps.count = h;
      floats.instanceMatrix.needsUpdate = true;
      caps.instanceMatrix.needsUpdate = true;
      for (const node of [...scans.children]) {
        scans.remove(node);
        node.material.map.dispose();
        node.material.dispose();
        node.geometry.dispose();
      }
      for (const { c, n: count } of scanList) {
        const x = c % size;
        const y = Math.floor(c / size);
        for (let j = Math.max(0, y - 1); j <= Math.min(size - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(size - 1, x + 1); i++) data[(j * size + i) * 4 + 2] = 255;
        const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
          transparent: true, depthTest: false, map: canvasTexture(128, 128, (g) => {
            g.fillStyle = INK;
            g.beginPath();
            g.arc(64, 64, 60, 0, 7);
            g.fill();
            g.fillStyle = '#f2c14e';
            g.beginPath();
            g.arc(64, 64, 51, 0, 7);
            g.fill();
            g.fillStyle = INK;
            g.font = '800 72px "Bricolage Grotesque", system-ui, sans-serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(String(count), 64, 69);
          }),
        }));
        const at = local(Math.max(0, y - 1) * size + Math.min(size - 1, x + 1), 0.3);
        tag.position.set(at.x + 0.42, 0.3, at.z - 0.42);
        tag.renderOrder = 5;
        scans.add(tag);
      }
      cells.needsUpdate = true;
    },
    setFog(list) {
      fogSet = new Set(list);
    },
    addShip(s, { colors = palette, y = 0 } = {}) {
      const node = world.yard.build(s.kind, s.len, colors);
      const pose = poseOf(s);
      node.position.set(pose.x, y, pose.z);
      node.rotation.set(0, pose.turn, 0);
      const ship = { node, pose, kind: s.kind, len: s.len, sunk: false, busy: false, lift: 0, phase: ships.length * 1.7, cells: [], damaged: false };
      basin.pose(ship, s);
      group.add(node);
      ships.push(ship);
      return ship;
    },
    pose(ship, s) {
      ship.pose = poseOf(s);
      ship.cells = Array.from({ length: s.len }, (_, i) => (s.y + (s.d ? i : 0)) * size + s.x + (s.d ? 0 : i));
    },
    clearShips() {
      for (const s of ships) {
        group.remove(s.node);
        s.node.userData.body.material.dispose();
      }
      ships.length = 0;
    },
    /** Rolls a ship over. `at` is the public description, so enemy ships appear only now. */
    sink(s, animated = true) {
      let ship = ships.find((x) => x.cells[0] === s.y * size + s.x && x.len === s.len);
      if (!ship) ship = basin.addShip(s, { y: -0.75 });
      ship.sunk = true;
      ship.busy = true;
      const { node } = ship;
      const { body, crank } = node.userData;
      const dir = (s.x + s.y) % 2 ? 1 : -1;
      const rest = () => {
        node.position.set(ship.pose.x, -0.13, ship.pose.z);
        node.rotation.set(0, ship.pose.turn, 0);
        node.rotateZ(0.05);
        node.rotateX(dir * 0.62);
        body.material.color.set(0x8a8f94);
        body.material.metalness = 0;
        crank.visible = false;
      };
      if (!animated || calm()) return rest();
      const from = node.position.y;
      const white = new THREE.Color(0xffffff);
      const gray = new THREE.Color(0x8a8f94);
      let bubbles = 0;
      return tween(world.stage, 2.1, (k) => {
        const up = Math.min(1, k * 5); // enemy ships burst out of the water first
        const down = Math.max(0, (k - 0.25) / 0.75);
        const roll = down * down * (3 - 2 * down);
        node.position.set(ship.pose.x, from + (0.16 - from) * up - down * 0.29 + Math.sin(k * 26) * 0.02 * (1 - k), ship.pose.z);
        node.rotation.set(0, ship.pose.turn, 0);
        node.rotateZ(Math.sin(down * Math.PI) * 0.2 + 0.05 * down);
        node.rotateX(dir * 0.62 * roll + Math.sin(k * 20) * 0.05 * (1 - k));
        body.material.color.lerpColors(white, gray, roll);
        crank.visible = k < 0.4;
        if (k * 26 > bubbles) {
          bubbles += 1;
          const c = ship.cells[Math.floor(Math.random() * ship.cells.length)];
          world.burst(basin, c, 'bubble');
        }
      }, (k) => k).then(rest);
    },
    frame(dt, time) {
      u.uTime.value = time;
      for (const rip of u.uRip.value) rip.z += dt;
      for (const s of ships) {
        const { node } = s;
        if (s.busy) continue;
        const f = 1 - Math.exp(-dt * 16);
        node.position.x += (s.pose.x - node.position.x) * f;
        node.position.z += (s.pose.z - node.position.z) * f;
        const bob = calm() ? 0 : Math.sin(time * 1.5 + s.phase);
        const y = s.lift + bob * 0.018 - (s.damaged ? 0.04 : 0);
        node.position.y += (y - node.position.y) * f;
        const turn = node.rotation.y + (s.pose.turn - node.rotation.y) * f;
        node.rotation.set(bob * 0.03 + (s.damaged ? 0.1 : 0), turn, Math.sin(time * 1.1 + s.phase) * 0.012, 'YXZ');
        if (!s.damaged && !calm()) node.userData.crank.rotation.y += dt * 1.6;
      }
      if (fog) {
        const p = new THREE.Vector3();
        const q = new THREE.Quaternion();
        for (let c = 0; c < n; c++) {
          fogNow[c] += ((fogSet.has(c) ? 1 : 0) - fogNow[c]) * Math.min(1, dt * 2.5);
          for (let i = 0; i < 2; i++) {
            const at = local(c);
            const w = Math.sin(time * 0.5 + c * 1.3 + i * 2);
            const k = fogNow[c] < 0.02 ? 0 : fogNow[c] * (i ? 0.6 : 0.88);
            p.set(at.x + (i ? 0.2 : -0.07) + w * 0.04, 0.14 + i * 0.06, at.z + (i ? 0.17 : -0.02));
            fog.setMatrixAt(c * 2 + i, m4.compose(p, q, new THREE.Vector3(k, k * 0.62, k)));
          }
        }
        fog.instanceMatrix.needsUpdate = true;
      }
    },
    ripple(c, speed = 1.5, at = null) {
      const slot = u.uRip.value.reduce((a, b) => (b.z > a.z ? b : a));
      const p = at || local(c);
      slot.set(p.x + size / 2, p.z + size / 2, 0, speed);
    },
    dispose() {
      basin.clearShips();
      world.stage.scene.remove(group);
      group.traverse((node) => {
        node.geometry?.dispose();
        if (node.material) {
          node.material.map?.dispose();
          node.material.dispose();
        }
        node.dispose?.();
      });
      cells.dispose();
    },
  };
  group.scale.setScalar(0.001);
  group.visible = false;
  world.stage.scene.add(group);
  return basin;
}

/* ---- World ---- */

const DIST = 42;
const FOV = 24;

export function createWorld(container, sound) {
  const stage = createStage(container, { background: 0xefe4c8, fov: FOV, exposure: 1, continuous: true, environment: 0.28 });
  stage.canvas.style.borderRadius = '0';
  const { scene, camera } = stage;
  const { sun } = addLights(scene, { radius: 14, key: 3.1, fill: 0.35, position: [-0.75, 1.1, 0.2] });
  const world = { stage, yard: createShipyard(), basins: [null, null], dead: false };

  const map = chartTexture();
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.set(3, 3);
  map.offset.set(0, 0);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(84, 84).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
  table.receiveShadow = true;
  scene.add(table);

  /* Particles: solid little puffs, one draw call each for lit and glowing ones */
  const pool = (count, material) => {
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, count);
    mesh.frustumCulled = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, list: [], count };
  };
  const lit = pool(420, new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  const glow = pool(200, new THREE.MeshBasicMaterial({ toneMapped: false }));
  lit.mesh.castShadow = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function emit(set, p) {
    if (set.list.length < set.count) set.list.push({ age: 0, grav: 0, grow: 0, drag: 0, ...p });
  }
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const vec = new THREE.Vector3();
  function runParticles(dt) {
    for (const set of [lit, glow]) {
      let i = 0;
      set.list = set.list.filter((p) => {
        p.age += dt;
        return p.age < p.life && !(p.grav && p.pos.y < p.floor);
      });
      for (const p of set.list) {
        p.vel.y -= p.grav * dt;
        p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
        p.pos.addScaledVector(p.vel, dt);
        const k = p.age / p.life;
        const s = p.size * (p.grow ? Math.min(1, k * 5) * (1 + p.grow * k) * (1 - k ** 3) : 1 - k * k);
        set.mesh.setMatrixAt(i, mat.compose(p.pos, quat, vec.setScalar(Math.max(0.0001, s))));
        set.mesh.setColorAt(i, p.color);
        i += 1;
      }
      set.mesh.count = i;
      set.mesh.instanceMatrix.needsUpdate = true;
      set.mesh.instanceColor.needsUpdate = true;
    }
  }
  const C = Object.fromEntries(Object.entries({ foam: 0xffffff, sea: 0x9fe0cf, soot: 0x5a5f66, smoke: 0xb9b6ad, steam: 0xf3efe2, fire: 0xff7a1a, flame: 0xffc93c, core: 0xfff3b8, tin: 0xd9331f }).map(([k, v]) => [k, new THREE.Color(v)]));

  const spot = (basin, c, y = 0) => basin.group.localToWorld(basin.local(c, y));

  world.burst = (basin, c, kind) => {
    const s = basin.group.scale.x;
    const at = spot(basin, c, 0.05);
    const go = (set, n, make) => {
      for (let i = 0; i < n; i++) emit(set, { floor: at.y - 0.1 * s, ...make(i) });
    };
    const dir = (up, out) => {
      const a = Math.random() * 6.283;
      const r = Math.random() * out;
      return new THREE.Vector3(Math.cos(a) * r * s, up * s, Math.sin(a) * r * s);
    };
    if (kind === 'splash') {
      go(lit, 26, (i) => ({ pos: at.clone(), vel: dir(rnd(2.5, 5.2), 1.3), size: rnd(0.04, 0.11) * s, life: 1.2, grav: 10 * s, color: i % 3 ? C.foam : C.sea }));
    } else if (kind === 'blast') {
      go(glow, 16, (i) => ({ pos: at.clone(), vel: dir(rnd(0.8, 3), 2), size: rnd(0.14, 0.32) * s, life: rnd(0.25, 0.5), drag: 4, color: [C.core, C.flame, C.fire][i % 3] }));
      go(lit, 9, () => ({ pos: at.clone(), vel: dir(rnd(0.6, 1.8), 0.7), size: rnd(0.14, 0.26) * s, life: rnd(0.9, 1.7), drag: 1.2, grow: 1.2, color: Math.random() < 0.5 ? C.soot : C.smoke }));
      go(lit, 9, () => ({ pos: at.clone(), vel: dir(rnd(3, 5.5), 2.2), size: rnd(0.03, 0.07) * s, life: 1.2, grav: 11 * s, color: C.tin }));
    } else if (kind === 'bubble') {
      go(lit, 3, () => ({ pos: at.clone().add(dir(0, 0.45)), vel: dir(rnd(0.7, 1.6), 0.5), size: rnd(0.05, 0.12) * s, life: rnd(0.4, 0.8), grav: 4 * s, color: C.foam }));
    } else if (kind === 'burn') {
      emit(glow, { pos: at.clone().add(dir(0.55, 0.16)), vel: dir(rnd(0.5, 0.95), 0.12), size: rnd(0.07, 0.14) * s, life: rnd(0.35, 0.55), color: Math.random() < 0.5 ? C.fire : C.flame });
    } else if (kind === 'smoke') {
      emit(lit, { pos: at.clone().add(dir(0.7, 0.1)), vel: new THREE.Vector3(0.22 * s, rnd(0.55, 0.85) * s, -0.1 * s), size: rnd(0.07, 0.12) * s, life: rnd(1.1, 1.7), grow: 1.1, color: Math.random() < 0.5 ? C.soot : C.smoke });
    }
  };

  // Water columns
  const columnGeo = new THREE.LatheGeometry([[0.001, 1], [0.1, 0.97], [0.17, 0.85], [0.13, 0.6], [0.15, 0.3], [0.26, 0.08], [0.42, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const columnMat = new THREE.MeshStandardMaterial({ color: 0xf4fffb, roughness: 0.4, side: THREE.DoubleSide });
  const shellGeo = new THREE.CapsuleGeometry(0.075, 0.2, 4, 10);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xe0a83a, metalness: 0.7, roughness: 0.25 });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x062a33, transparent: true, opacity: 0.35, depthWrite: false });
  const shadowGeo = new THREE.CircleGeometry(0.16, 16).rotateX(-Math.PI / 2);
  let planeGeo = null;
  const temp = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const sfx = {
    fire: () => { sound.noise(0.22, 0.13, 320); sound.tone(130, 0.2, 'triangle', 0.13, 42); },
    whistle: (s) => sound.tone(1150, s, 'sine', 0.022, 420),
    splash: () => { sound.noise(0.45, 0.09, 1500); setTimeout(() => sound.noise(0.3, 0.05, 700), 90); },
    blast: () => { sound.noise(0.5, 0.18, 260); sound.tone(95, 0.42, 'sawtooth', 0.1, 32); setTimeout(() => sound.noise(0.3, 0.05, 2600), 70); },
    sink: () => { for (let i = 0; i < 6; i++) setTimeout(() => sound.tone(300 - i * 32, 0.13, 'sine', 0.07, 170 - i * 16), 250 + i * 190); sound.noise(1.1, 0.06, 420); },
    sonar: () => { sound.tone(1080, 0.75, 'sine', 0.09, 1040); setTimeout(() => sound.tone(1080, 0.6, 'sine', 0.03, 1040), 420); },
  };
  world.sfx = sfx;

  world.splash = (basin, c) => {
    sfx.splash();
    basin.ripple(c);
    world.burst(basin, c, 'splash');
    const column = temp(columnGeo, columnMat);
    const s = basin.group.scale.x;
    column.position.copy(spot(basin, c));
    tween(stage, 0.85, (k) => {
      const h = k < 0.3 ? 1 - (1 - k / 0.3) ** 2 : 1 - ((k - 0.3) / 0.7) ** 2;
      column.scale.set(s * (0.75 + k * 0.5), Math.max(0.01, h * 1.75 * s), s * (0.75 + k * 0.5));
    }, (k) => k).then(() => scene.remove(column));
  };
  world.blast = (basin, c) => {
    sfx.blast();
    basin.ripple(c, 1.9);
    world.burst(basin, c, 'blast');
    if (!calm()) shake = Math.max(shake, 0.22);
  };

  /** A shell in a high arc; resolves on impact. `from` is a cell of the other basin or null (off the board). */
  world.shell = (fromBasin, fromCell, basin, c) => {
    const s = basin.group.scale.x;
    const a = fromCell === null ? fromBasin.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)) : spot(fromBasin, fromCell, 0.45);
    const b = spot(basin, c, 0.05);
    const high = 2.2 + a.distanceTo(b) * 0.2;
    const mesh = temp(shellGeo, shellMat);
    const shade = temp(shadowGeo, shadowMat);
    shade.castShadow = false;
    mesh.scale.setScalar(s * 1.25);
    shade.scale.setScalar(s);
    const time = calm() ? 0.25 : 0.62;
    sfx.fire();
    sfx.whistle(time);
    if (fromCell !== null) {
      for (let i = 0; i < 6; i++) emit(lit, { pos: a.clone(), vel: new THREE.Vector3(rnd(-0.6, 0.6), rnd(0.6, 1.6), rnd(-0.6, 0.6)).multiplyScalar(s), size: rnd(0.1, 0.18) * s, life: rnd(0.5, 0.9), drag: 1.5, grow: 0.9, color: C.steam });
      emit(glow, { pos: a.clone(), vel: new THREE.Vector3(0, 0.5, 0), size: 0.3 * s, life: 0.16, color: C.flame });
    }
    const p = new THREE.Vector3();
    const prev = a.clone();
    const up = new THREE.Vector3(0, 1, 0);
    let puff = 0;
    return tween(stage, time, (k) => {
      p.lerpVectors(a, b, k);
      p.y += high * 4 * k * (1 - k);
      mesh.position.copy(p);
      const v = p.clone().sub(prev);
      if (v.lengthSq() > 1e-7) mesh.quaternion.setFromUnitVectors(up, v.normalize());
      prev.copy(p);
      shade.position.lerpVectors(a, b, k).setY(b.y + 0.04 * s);
      if (k > puff) {
        puff += 0.07;
        emit(lit, { pos: p.clone(), vel: new THREE.Vector3(), size: 0.07 * s, life: 0.4, color: C.steam });
      }
    }, (k) => k).then(() => {
      scene.remove(mesh);
      scene.remove(shade);
    });
  };

  world.torpedo = (basin, cells, wide) => {
    const mesh = temp(shellGeo, shellMat);
    const s = basin.group.scale.x;
    mesh.scale.set(s * 1.3, s * 1.9, s * 1.3);
    const a = basin.local(cells[0]);
    const b = basin.local(cells.at(-1));
    const dir = wide ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -1);
    a.addScaledVector(dir, -0.6);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const p = new THREE.Vector3();
    let wake = 0;
    sound.noise(0.6, 0.07, 500);
    return tween(stage, 0.25 + a.distanceTo(b) * 0.13, (k) => {
      p.lerpVectors(a, b, k);
      if (k > wake) {
        wake += 0.12;
        basin.ripple(0, 0.5, p);
        sound.tone(170, 0.06, 'triangle', 0.05, 120);
      }
      mesh.position.copy(basin.group.localToWorld(p.clone().setY(0.1)));
      emit(lit, { pos: mesh.position.clone(), vel: new THREE.Vector3(rnd(-0.3, 0.3), 0.3, rnd(-0.3, 0.3)), size: rnd(0.04, 0.09) * s, life: 0.45, color: C.foam });
    }, (k) => k).then(() => scene.remove(mesh));
  };

  /** An aeroplane crosses the basin; onDrop fires over the target. */
  world.plane = (basin, c, onDrop) => {
    if (!planeGeo) {
      const color = (g, hex) => {
        const flat = g.index ? g.toNonIndexed() : g;
        const col = new THREE.Color(hex);
        flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 3).map((_, i) => [col.r, col.g, col.b][i % 3]), 3));
        return flat;
      };
      planeGeo = THREE.mergeGeometries([
        color(new THREE.CapsuleGeometry(0.16, 0.9, 4, 12).rotateZ(Math.PI / 2), PALETTES.own.hull),
        color(new THREE.BoxGeometry(0.42, 0.05, 1.7).translate(0.15, 0.06, 0), PALETTES.own.accent),
        color(new THREE.BoxGeometry(0.44, 0.06, 0.25).translate(0.15, 0.07, 0.6), PALETTES.own.top),
        color(new THREE.BoxGeometry(0.44, 0.06, 0.25).translate(0.15, 0.07, -0.6), PALETTES.own.top),
        color(new THREE.BoxGeometry(0.24, 0.04, 0.62).translate(-0.52, 0.07, 0), PALETTES.own.accent),
        color(new THREE.BoxGeometry(0.24, 0.28, 0.04).translate(-0.54, 0.2, 0), PALETTES.own.accent),
        color(new THREE.BoxGeometry(0.03, 0.5, 0.07).translate(0.62, 0, 0), PALETTES.own.brass),
      ]);
    }
    const mesh = temp(planeGeo, shipMat);
    const s = basin.group.scale.x;
    mesh.scale.setScalar(s * 1.15);
    const at = spot(basin, c, 1.6);
    let dropped = false;
    sound.tone(95, 1.2, 'sawtooth', 0.045, 130);
    return tween(stage, 1.3, (k) => {
      mesh.position.set(at.x + (k - 0.5) * 22 * s, at.y + Math.abs(k - 0.5) * 2 * s, at.z);
      mesh.rotation.set(Math.sin(k * 9) * 0.08, 0, (k - 0.5) * 0.5);
      if (k > 0.5 && !dropped) {
        dropped = true;
        onDrop();
      }
    }, (k) => k).then(() => scene.remove(mesh));
  };
  const shipMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 });

  world.sonar = (basin, c) => {
    sfx.sonar();
    for (let i = 0; i < 3; i++) setTimeout(() => !world.dead && basin.ripple(c, 1.1), i * 260);
    return tween(stage, 1, () => {});
  };

  /* Fires on hit cells */
  const fires = new Map(); // key -> { basin, c, t }
  world.burn = (basin, cells) => {
    for (const key of [...fires.keys()]) if (key.startsWith(`${basin.side}:`)) fires.delete(key);
    for (const c of cells) fires.set(`${basin.side}:${c}`, { basin, c, a: Math.random() * 0.2, b: Math.random() * 0.5 });
  };

  /* Camera and layout */
  let shake = 0;
  const cam = { pitch: 0.7 };
  function aimCamera(target, pitch) {
    target.position.set(0, Math.sin(pitch) * DIST, Math.cos(pitch) * DIST);
    target.lookAt(0, 0, 0);
    target.updateMatrixWorld();
  }
  const probe = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  /** Position and scale so that the basin fills `rect` (px) as seen with this pitch. */
  function fit(rect, outer, pitch, w, h) {
    probe.aspect = w / h;
    probe.updateProjectionMatrix();
    aimCamera(probe, pitch);
    const onTable = (px, py) => {
      ray.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, 1 - (py / h) * 2), probe);
      return ray.ray.intersectPlane(ground, new THREE.Vector3()) || new THREE.Vector3();
    };
    let cx = rect.x + rect.w / 2;
    let cy = rect.y + rect.h / 2;
    let s = 0.5;
    let pos = onTable(cx, cy);
    const v = new THREE.Vector3();
    for (let i = 0; i < 14; i++) {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, DEPTH + 0.1]) {
        v.set(pos.x + x * outer * s, y * s, pos.z + z * outer * s).project(probe);
        const px = ((v.x + 1) / 2) * w;
        const py = ((1 - v.y) / 2) * h;
        box[0] = Math.min(box[0], px); box[1] = Math.min(box[1], py);
        box[2] = Math.max(box[2], px); box[3] = Math.max(box[3], py);
      }
      s *= Math.min(rect.w / (box[2] - box[0]), rect.h / (box[3] - box[1]));
      cx += rect.x + rect.w / 2 - (box[0] + box[2]) / 2;
      cy += rect.y + rect.h / 2 - (box[1] + box[3]) / 2;
      pos = onTable(cx, cy);
    }
    return { pos: pos.setY(DEPTH * s), s };
  }

  let layoutRun = null;
  /** spots: [rect | null, rect | null] in px; null hides the basin. */
  world.layout = (spots, pitch, animated = true) => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const moves = world.basins.map((basin, i) => {
      if (!basin) return null;
      const g = basin.group;
      const hidden = !g.visible;
      const to = spots[i] ? fit(spots[i], basin.outer, pitch, w, h) : null;
      if (to) g.visible = true;
      if (to && hidden) {
        g.position.copy(to.pos).add(new THREE.Vector3(i ? 22 : -22, 0, 0));
        g.scale.setScalar(to.s);
      }
      const from = { pos: g.position.clone(), s: g.scale.x };
      return { g, from, to: to || { pos: from.pos.clone().add(new THREE.Vector3(i ? 24 : -24, 0, 0)), s: from.s }, hide: !to };
    }).filter(Boolean);
    const start = cam.pitch;
    layoutRun?.stop();
    let live = true;
    const step = (k) => {
      if (!live) return;
      cam.pitch = start + (pitch - start) * k;
      for (const m of moves) {
        m.g.position.lerpVectors(m.from.pos, m.to.pos, k);
        m.g.scale.setScalar(m.from.s + (m.to.s - m.from.s) * k);
        if (k === 1 && m.hide) m.g.visible = false;
      }
    };
    layoutRun = { stop: () => { live = false; } };
    const reach = (Math.tan((FOV * Math.PI) / 360) * DIST * Math.max(1.25, w / h)) * 1.08;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    sun.shadow.camera.updateProjectionMatrix();
    if (!animated || calm()) return step(1);
    tween(stage, 0.75, step, (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
  };

  /** (Re)builds both basins for a config. `palettes` per side. */
  world.setup = (cfg) => {
    world.basins.forEach((b) => b?.dispose());
    fires.clear();
    world.basins = [createBasin(world, cfg, 0, 'own'), createBasin(world, cfg, 1, 'foe')];
  };

  /** Cell under the pointer: { c } inside, { x, y } always (fractional cells, may be outside). */
  world.cellAt = (basin, event) => {
    const [hit] = stage.pick(event, [basin.pad], false);
    if (!hit) return null;
    const p = basin.group.worldToLocal(hit.point.clone());
    const x = p.x + basin.size / 2;
    const y = p.z + basin.size / 2;
    const inside = x >= 0 && y >= 0 && x < basin.size && y < basin.size;
    return { x, y, c: inside ? Math.floor(y) * basin.size + Math.floor(x) : null };
  };

  stage.onFrame((dt, time) => {
    for (const b of world.basins) if (b?.group.visible) b.frame(dt, time);
    for (const f of fires.values()) {
      if (!f.basin.group.visible || calm()) continue;
      f.a -= dt;
      f.b -= dt;
      if (f.a < 0) { f.a = rnd(0.1, 0.22); world.burst(f.basin, f.c, 'burn'); }
      if (f.b < 0) { f.b = rnd(0.35, 0.7); world.burst(f.basin, f.c, 'smoke'); }
    }
    runParticles(dt);
    aimCamera(camera, cam.pitch);
    if (shake > 0.002) {
      camera.position.x += Math.sin(time * 71) * shake * 0.35;
      camera.position.y += Math.sin(time * 83) * shake * 0.25;
      shake *= Math.exp(-dt * 7);
    }
    return true;
  });

  world.destroy = () => {
    world.dead = true;
    world.basins.forEach((b) => b?.dispose());
    for (const x of [columnGeo, columnMat, shellGeo, shellMat, shadowGeo, shadowMat, planeGeo, shipMat]) x?.dispose();
    world.yard.destroy();
    stage.destroy();
  };
  return world;
}

