// The table: varnished board, turned pieces, die tray, camera. Knows nothing about whose move it is;
// the game tells it what to show and gets taps back.
import { THREE, addLights, canvasTexture, createDie, createStage, rollDice, setDie, tween } from '../three-kit.js';
import { BOARDS, HOUSE } from './rules.js';
import { COLORS, STAR } from './look.js';

const TAU = Math.PI * 2;
const TRAY = 4.3;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);

function grain(g, w, h, base, dark, light, lines, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++) {
    const y = rnd() * h;
    const amp = 2 + rnd() * h * 0.012;
    const f = 1 + rnd() * 2;
    const p = rnd() * TAU;
    g.strokeStyle = rnd() < 0.62 ? dark : light;
    g.globalAlpha = 0.05 + rnd() * 0.16;
    g.lineWidth = 0.6 + rnd() * h * 0.004;
    g.beginPath();
    for (let x = 0; x <= w; x += w / 24) g.lineTo(x, y + Math.sin((x / w) * TAU * f + p) * amp);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Flat body lying on y = 0 with a soft edge. */
function slab(shape, height, bevel = 0.04, segments = 2) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function ringShape(outer, inner, r) {
  const s = roundedRect(outer, outer, r);
  s.holes.push(roundedRect(inner, inner, Math.max(0.05, r - (outer - inner) / 2)));
  return s;
}

function pawnGeometry() {
  const p = [[0, 0], [0.35, 0], [0.375, 0.03], [0.375, 0.09], [0.34, 0.14], [0.3, 0.17], [0.31, 0.2], [0.29, 0.24], [0.225, 0.3], [0.175, 0.42], [0.145, 0.56], [0.13, 0.68], [0.15, 0.71], [0.225, 0.735], [0.235, 0.765], [0.21, 0.795], [0.13, 0.82]];
  for (let i = 0; i <= 14; i++) {
    const a = -1.02 + (i / 14) * (Math.PI / 2 + 1.02);
    p.push([Math.max(0, Math.cos(a) * 0.235), 1.02 + Math.sin(a) * 0.235]);
  }
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 28);
}

function capGeometry() {
  const geo = new THREE.SphereGeometry(0.2385, 18, 8, 0, TAU, 0, 0.82);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 0.36, 0.5 - pos.getZ(i) / 0.36);
  geo.rotateX(0.62); // face the player
  geo.translate(0, 1.02, 0);
  return geo;
}

export function createBoard(container, { calm = false, touch = false } = {}) {
  const stage = createStage(container, { background: '#d9b07c', fov: 30, environment: 0.42, maxDpr: touch ? 1.75 : 2 });
  const { scene, camera, canvas } = stage;
  if (THREE.NeutralToneMapping !== undefined) stage.renderer.toneMapping = THREE.NeutralToneMapping;
  canvas.style.borderRadius = '0';
  const { sun } = addLights(scene, { radius: 13, key: 2.05, fill: 0.3, color: 0xffecc8, fillColor: 0xdfe8ff, position: [-0.75, 1.3, -0.35], mapSize: touch ? 1024 : 2048 });
  sun.shadow.radius = 6;

  // ---- Things that stay: table, tray, die, shared textures ----
  const shared = new Set();
  const keep = (texture) => { shared.add(texture); return texture; };
  const birch = keep(canvasTexture(1024, 1024, (g, w, h) => grain(g, w, h, '#e9c48d', '#a8713a', '#fff0cf', 420, 11)));
  const cherry = keep(canvasTexture(512, 512, (g, w, h) => grain(g, w, h, '#a65a30', '#5e2a12', '#d98d58', 200, 23)));
  cherry.wrapS = cherry.wrapT = birch.wrapS = birch.wrapT = THREE.RepeatWrapping;
  cherry.repeat.set(0.12, 0.12);
  const oak = canvasTexture(1024, 1024, (g, w, h) => {
    const rows = 4;
    for (let i = 0; i < rows; i++) {
      g.save();
      g.beginPath();
      g.rect(0, (i * h) / rows, w, h / rows);
      g.clip();
      g.translate(0, (i * h) / rows);
      grain(g, w, h / rows, ['#a9703f', '#a16838', '#b07846', '#a56d3d'][i], '#5a3114', '#cf9a63', 130, 31 + i * 17);
      g.fillStyle = 'rgba(80,42,14,.45)';
      g.fillRect(0, 0, w, 3);
      g.restore();
    }
  });
  oak.wrapS = oak.wrapT = THREE.RepeatWrapping;
  oak.repeat.set(6, 6);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: oak, roughness: 0.62 }));
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.8;
  table.receiveShadow = true;
  scene.add(table);

  // Daylight through a window.
  const windowLight = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      map: canvasTexture(512, 512, (g) => {
        g.filter = 'blur(7px)';
        g.fillStyle = 'rgba(255,214,150,.2)';
        g.transform(1, 0.18, -0.35, 1, 90, -30);
        for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) g.fillRect(40 + x * 150, 20 + y * 165, 128, 142);
      }),
    }),
  );
  windowLight.rotation.x = -Math.PI / 2;
  windowLight.position.y = -0.78;
  scene.add(windowLight);

  const lacquer = (opts) => new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18, ...opts });

  const tray = new THREE.Group();
  const trayRim = new THREE.Mesh(slab(ringShape(TRAY + 0.7, TRAY, 0.75), 0.62, 0.09, 3), lacquer({ map: cherry }));
  trayRim.castShadow = trayRim.receiveShadow = true;
  const felt = new THREE.Mesh(slab(roundedRect(TRAY + 0.3, TRAY + 0.3, 0.6), 0.12, 0.02), new THREE.MeshStandardMaterial({
    roughness: 1,
    color: '#2c7d53',
    map: canvasTexture(256, 256, (g) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.2)';
        g.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
      }
    }),
  }));
  felt.receiveShadow = true;
  const die = createDie({ size: 1.3, color: '#fff9ea', pip: '#3a1c10' });
  const dieRest = new THREE.Vector3(0, 0.12 + 0.65, 0);
  die.position.copy(dieRest);
  setDie(die, 6, 0.35);
  const dieGlow = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.32, 48), new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0 }));
  dieGlow.rotation.x = -Math.PI / 2;
  dieGlow.position.y = 0.14;
  tray.add(trayRim, felt, die, dieGlow);
  tray.position.y = -0.8;
  scene.add(tray);

  // ---- The board, rebuilt when its make-up changes ----
  const pawnGeo = pawnGeometry();
  const capGeo = capGeometry();
  const symbolTex = COLORS.map((c) => keep(canvasTexture(128, 128, (g) => {
    g.fillStyle = c.hex;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = c.ink === '#ffffff' ? '#fff7e6' : c.ink;
    g.translate(18, 18);
    g.scale(92 / 24, 92 / 24);
    g.fill(new Path2D(c.path));
  })));
  const pawnMat = COLORS.map((c) => lacquer({ color: c.hex, roughness: 0.34 }));
  const capMat = symbolTex.map((map) => lacquer({ map, roughness: 0.34 }));

  let root = null;
  let look = null; // { board, colors, names, active, figures, safe, view }
  let lookKey = '';
  let board = BOARDS.kreuz;
  let u = 1;
  let pawns = [[], [], [], []];
  let shown = [[], [], [], []];
  let turnFrame = null;
  let turnSeat = -1;

  const cellPoint = ([c, r]) => ({ x: (c - (board.size - 1) / 2) * u, z: (r - (board.size - 1) / 2) * u });
  const spin = ({ x, z }, times) => {
    for (let i = 0; i < ((times % 4) + 4) % 4; i++) [x, z] = [-z, x];
    return { x, z };
  };
  // A vector as the player sees it (x right, z towards them), in board coordinates.
  const fromView = (x, z) => spin({ x, z }, look.view);
  const yard = () => (board.id === 'ludo' ? { at: 4.5, size: 5.55 } : { at: 4.78, size: 4.85 });

  function yardCentre(seat) {
    const { at } = yard();
    return spin({ x: -at, z: at }, seat);
  }

  function houseSpot(seat, i) {
    const c = yardCentre(seat);
    const d = yard().size * 0.2;
    const two = look.figures === 2;
    const o = fromView((i % 2 ? 1 : -1) * d, (two ? 0 : i < 2 ? -1 : 1) * d - yard().size * 0.09);
    return { x: c.x + o.x, y: 0.16, z: c.z + o.z, s: 1 };
  }

  function spot(seat, token, pos, tokens) {
    if (pos === HOUSE) return houseSpot(seat, token);
    if (!board.slots && pos === board.end) {
      const p = spin([{ x: -0.78, z: 1.16 }, { x: 0.78, z: 1.16 }, { x: 0, z: 1.16 }, { x: 0, z: 0.58 }][token], seat);
      return { ...p, y: 0.2, s: 0.74 };
    }
    if (pos >= board.lane) {
      const mates = tokens[seat].map((p, i) => (p === pos ? i : -1)).filter((i) => i >= 0);
      return spread(cellPoint(board.lanes[seat][pos - board.lane]), mates.indexOf(token), mates.length);
    }
    const cell = (board.starts[seat] + pos) % board.track.length;
    const here = [];
    tokens.forEach((own, s) => own.forEach((p, i) => {
      if (p >= 0 && p < board.lane && (board.starts[s] + p) % board.track.length === cell) here.push(s * 4 + i);
    }));
    return spread(cellPoint(board.track[cell]), Math.max(0, here.indexOf(seat * 4 + token)), here.length);
  }

  function spread(p, i, n) {
    if (n <= 1) return { ...p, y: 0.12, s: 1 };
    const o = n === 2 ? fromView((i - 0.5) * 0.44 * u, (i - 0.5) * 0.12 * u) : fromView((i % 2 - 0.5) * 0.42 * u, (Math.floor(i / 2) % 2 - 0.5) * 0.42 * u);
    return { x: p.x + o.x, z: p.z + o.z, y: 0.12, s: n === 2 ? 0.8 : 0.68 };
  }

  function clearRoot() {
    if (!root) return;
    scene.remove(root);
    root.remove(marks);
    root.traverse((node) => {
      if (node.geometry && node.geometry !== pawnGeo && node.geometry !== capGeo) node.geometry.dispose();
      for (const m of [].concat(node.material || [])) {
        if (pawnMat.includes(m) || capMat.includes(m)) continue;
        if (m.map && !shared.has(m.map)) m.map.dispose();
        m.dispose();
      }
      if (node.isInstancedMesh) node.dispose();
    });
  }

  const m4 = new THREE.Matrix4();
  function decals(list, path, size, color) {
    if (!list.length) return;
    const geo = new THREE.PlaneGeometry(size, size);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({
      transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2,
      map: canvasTexture(128, 128, (g) => {
        g.scale(128 / 24, 128 / 24);
        g.fillStyle = color;
        g.fill(new Path2D(path));
      }),
    }), list.length);
    list.forEach(({ x, z, a }, i) => mesh.setMatrixAt(i, m4.makeRotationY(a).setPosition(x, 0.124, z)));
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  function build() {
    clearRoot();
    root = new THREE.Group();
    scene.add(root);
    board = BOARDS[look.board];
    u = 15 / board.size;
    // Seat `view` sits at the lower left of the screen.
    root.rotation.y = (look.view * Math.PI) / 2;

    const body = new THREE.Mesh(slab(roundedRect(16.8, 16.8, 1), 0.8, 0.12, 3), lacquer({ map: birch, roughness: 0.5 }));
    birch.repeat.set(1 / 17, 1 / 17);
    birch.offset.set(0.5, 0.5);
    body.position.y = -0.8;
    body.castShadow = body.receiveShadow = true;
    const rim = new THREE.Mesh(slab(ringShape(16.9, 15.75, 1.05), 0.34, 0.09, 3), lacquer({ map: cherry }));
    rim.position.y = -0.02;
    rim.castShadow = rim.receiveShadow = true;
    root.add(body, rim);

    const color = (seat) => COLORS[look.colors[seat]];
    // Fields
    const fields = board.track.map((cell) => ({ ...cellPoint(cell), color: '#fff2d6' }));
    board.starts.forEach((i, seat) => { fields[i].color = color(seat).hex; });
    board.lanes.forEach((lane, seat) => lane.forEach((cell) => fields.push({ ...cellPoint(cell), color: color(seat).hex })));
    const geo = board.slots
      ? new THREE.LatheGeometry([[0, 0.12], [0.35, 0.12], [0.385, 0.105], [0.41, 0.07], [0.42, 0]].map(([x, y]) => new THREE.Vector2(x * u, y)).reverse(), 36)
      : slab(roundedRect(0.9, 0.9, 0.16), 0.12, 0.04);
    const tiles = new THREE.InstancedMesh(geo, lacquer({ clearcoat: 0.5 }), fields.length);
    const tint = new THREE.Color();
    fields.forEach((f, i) => {
      tiles.setMatrixAt(i, m4.makeTranslation(f.x, 0, f.z));
      tiles.setColorAt(i, tint.set(f.color));
    });
    tiles.receiveShadow = true;
    root.add(tiles);

    if (board.slots) {
      // The painted line that joins the fields.
      const line = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.13), new THREE.MeshStandardMaterial({ color: '#8a4a22', roughness: 0.6 }), board.track.length);
      board.track.forEach((cell, i) => {
        const a = cellPoint(cell);
        const b = cellPoint(board.track[(i + 1) % board.track.length]);
        m4.makeRotationY(-Math.atan2(b.z - a.z, b.x - a.x));
        m4.scale(new THREE.Vector3(Math.hypot(b.x - a.x, b.z - a.z), 1, 1)).setPosition((a.x + b.x) / 2, 0.012, (a.z + b.z) / 2);
        line.setMatrixAt(i, m4);
      });
      line.receiveShadow = true;
      root.add(line);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.14, 40), lacquer({ map: cherry }));
      hub.position.y = 0.07;
      hub.receiveShadow = true;
      root.add(hub);
    } else {
      for (let seat = 0; seat < 4; seat++) {
        const tri = new THREE.Shape([[-1.42, -1.46], [1.42, -1.46], [0, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)));
        const mesh = new THREE.Mesh(slab(tri, 0.2, 0.05), lacquer({ color: color(seat).hex }));
        mesh.rotation.y = (-seat * Math.PI) / 2;
        mesh.receiveShadow = true;
        root.add(mesh);
      }
    }

    const ARROW = 'M12 3 20.5 13H15V21H9V13H3.5Z';
    for (const ink of ['#ffffff', '#33200b']) {
      decals(board.starts.map((i, seat) => ({ ...cellPoint(board.track[i]), a: (-seat * Math.PI) / 2, seat })).filter((d) => color(d.seat).ink === ink), ARROW, 0.62 * u, ink);
    }
    if (look.safe) {
      decals([...board.safe].filter((i) => !board.starts.includes(i)).map((i) => ({ ...cellPoint(board.track[i]), a: root.rotation.y * -1 })), STAR, 0.66 * u, '#b9781b');
    }

    // Yards
    const { size } = yard();
    pawns = [[], [], [], []];
    for (let seat = 0; seat < 4; seat++) {
      const c = color(seat);
      const at = yardCentre(seat);
      const plate = new THREE.Mesh(slab(roundedRect(size, size, 0.7), 0.13, 0.05), lacquer({ color: c.hex }));
      plate.position.set(at.x, 0, at.z);
      plate.castShadow = plate.receiveShadow = true;
      root.add(plate);
      const cupGeo = new THREE.LatheGeometry([[0.5, 0], [0.5, 0.07], [0.46, 0.1], [0.42, 0.07], [0.4, 0.025], [0, 0.025]].map(([x, y]) => new THREE.Vector2(x * u, y)), 32);
      const cups = new THREE.InstancedMesh(cupGeo, lacquer({ color: '#fff2d6' }), look.figures);
      for (let i = 0; i < look.figures; i++) {
        const p = houseSpot(seat, i);
        cups.setMatrixAt(i, m4.makeTranslation(p.x, 0.13, p.z));
      }
      cups.receiveShadow = true;
      root.add(cups);
      if (look.active[seat]) {
        const w = size * 0.86;
        const label = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 6), new THREE.MeshStandardMaterial({
          transparent: true, roughness: 0.5,
          map: canvasTexture(768, 128, (g) => {
            g.fillStyle = c.ink;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            let px = 92;
            do g.font = `700 ${px}px "Bricolage Grotesque", system-ui, sans-serif`; while (g.measureText(look.names[seat]).width > 740 && (px -= 4) > 40);
            g.fillText(look.names[seat], 384, 68);
          }),
        }));
        const o = fromView(0, size * 0.385);
        label.rotation.set(-Math.PI / 2, 0, -root.rotation.y);
        label.position.set(at.x + o.x, 0.142, at.z + o.z);
        label.receiveShadow = true;
        root.add(label);
        for (let i = 0; i < look.figures; i++) {
          const pawn = new THREE.Group();
          const lean = new THREE.Group();
          const bodyMesh = new THREE.Mesh(pawnGeo, pawnMat[look.colors[seat]]);
          bodyMesh.castShadow = true;
          lean.add(bodyMesh, new THREE.Mesh(capGeo, capMat[look.colors[seat]]));
          lean.scale.setScalar(u * 1.06);
          pawn.add(lean);
          pawn.rotation.y = -root.rotation.y;
          pawn.userData.lean = lean;
          root.add(pawn);
          pawns[seat].push(pawn);
        }
      }
    }
    turnFrame = new THREE.Mesh(slab(ringShape(size + 0.42, size + 0.06, 0.85), 0.2, 0.05), new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe9b8', emissiveIntensity: 0.45, roughness: 0.4 }));
    turnFrame.visible = false;
    root.add(turnFrame);
    root.add(marks);
    if (turnSeat >= 0) setTurn(turnSeat, true);
  }

  // ---- Marks: movable pieces, target fields, path ----
  const marks = new THREE.Group();
  const flat = (geo, material) => {
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.visible = false;
    marks.add(mesh);
    return mesh;
  };
  const markMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const numberTex = [1, 2, 3, 4].map((n) => canvasTexture(128, 160, (g) => {
    g.fillStyle = '#fffaf0';
    g.strokeStyle = '#33200b';
    g.lineWidth = 8;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(24, 10); g.lineTo(104, 10); g.lineTo(116, 22); g.lineTo(116, 92); g.lineTo(64, 148); g.lineTo(12, 92); g.lineTo(12, 22);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#33200b';
    g.font = '800 78px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (!touch) g.fillText(n, 64, 62);
    else { g.beginPath(); g.moveTo(40, 44); g.lineTo(88, 44); g.lineTo(64, 92); g.fill(); }
  }));
  const signs = numberTex.map((map) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
    s.visible = false;
    s.renderOrder = 9;
    marks.add(s);
    return s;
  });
  const halos = [0, 1, 2, 3].map(() => flat(new THREE.RingGeometry(0.4, 0.53, 40), markMat('#fffaf0')));
  const goals = [0, 1, 2, 3].map(() => {
    const m = flat(new THREE.RingGeometry(0.27, 0.41, 40), markMat('#fff'));
    const dark = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 40).rotateX(-Math.PI / 2), markMat('#33200b'));
    m.add(dark);
    return m;
  });
  const dots = Array.from({ length: 6 }, () => flat(new THREE.CircleGeometry(0.12, 20), markMat('#33200b', 0.75)));
  const ghost = new THREE.Mesh(pawnGeo, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5, roughness: 0.4 }));
  ghost.visible = false;
  marks.add(ghost);

  let choices = null; // { seat, moves }
  let hover = -1;
  let dieReady = false;

  function clearMarks() {
    for (const o of marks.children) o.visible = false;
  }

  /** Shows what may move and where it would land. null hides everything. */
  function setChoices(next) {
    choices = next;
    hover = -1;
    clearMarks();
    if (choices) {
      choices.moves.forEach((m, i) => {
        const from = spot(choices.seat, m.token, m.from, shown);
        const to = targetSpot(m);
        halos[i].visible = goals[i].visible = signs[i].visible = true;
        halos[i].position.set(from.x, from.y + 0.02, from.z);
        halos[i].scale.setScalar(u * from.s);
        goals[i].position.set(to.x, to.y + 0.03, to.z);
        goals[i].material.color.set(m.captures.length ? '#ffffff' : COLORS[look.colors[choices.seat]].hex);
        signs[i].material.map = numberTex[m.token];
        signs[i].userData.at = from;
      });
      if (choices.moves.length === 1) setHover(0);
    }
    stage.invalidate();
  }

  const targetSpot = (m) => {
    const after = shown.map((own) => own.slice());
    after[choices.seat][m.token] = m.to;
    for (const c of m.captures) after[c.seat][c.token] = HOUSE;
    return spot(choices.seat, m.token, m.to, after);
  };

  function setHover(i) {
    if (i === hover) return;
    hover = i;
    ghost.visible = i >= 0;
    dots.forEach((d) => { d.visible = false; });
    if (i >= 0) {
      const { seat, moves } = choices;
      const m = moves[i];
      const to = targetSpot(m);
      ghost.position.set(to.x, to.y, to.z);
      ghost.scale.setScalar(u * 1.06 * to.s);
      ghost.material.color.set(COLORS[look.colors[seat]].hex);
      for (let p = Math.max(0, m.from + 1), k = 0; p < m.to && k < 6; p++, k++) {
        const s = p >= board.lane ? cellPoint(board.lanes[seat][p - board.lane]) : cellPoint(board.track[(board.starts[seat] + p) % board.track.length]);
        dots[k].visible = true;
        dots[k].position.set(s.x, 0.15, s.z);
        dots[k].scale.setScalar(u);
      }
    }
    stage.invalidate();
  }

  // ---- Placing and moving ----
  function put(pawn, s) {
    pawn.position.set(s.x, s.y, s.z);
    pawn.scale.setScalar(s.s);
    pawn.userData.lean.rotation.set(0, 0, 0);
    pawn.userData.lean.position.y = 0;
  }

  function place(tokens) {
    shown = tokens.map((own) => own.slice());
    pawns.forEach((list, seat) => list.forEach((pawn, i) => put(pawn, spot(seat, i, shown[seat][i], shown))));
    stage.invalidate();
  }

  const running = new Set();
  let instant = false;
  function track(promise) {
    running.add(promise);
    promise.then(() => running.delete(promise));
    if (instant) promise.cancel();
    return promise;
  }
  const run = (seconds, fn, ease) => track(tween(stage, instant ? 0 : seconds, fn, ease));

  /** Ends every animation at once and keeps skipping while `on`. */
  function setInstant(on) {
    instant = on;
    if (on) for (const p of [...running]) p.cancel();
  }

  function hop(pawn, a, b, seconds, height, { lean = 0 } = {}) {
    const body = pawn.userData.lean;
    return run(seconds, (k) => {
      pawn.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + height * 4 * k * (1 - k), lerp(a.z, b.z, k));
      pawn.scale.setScalar(lerp(a.s, b.s, k));
      body.rotation.x = lean * Math.sin(k * Math.PI);
    }, (k) => k);
  }

  function squash(pawn, amount = 0.16) {
    const body = pawn.userData.lean;
    const s = u * 1.06;
    return run(0.16, (k) => {
      const q = Math.sin(k * Math.PI) * amount;
      body.scale.set(s * (1 + q * 0.6), s * (1 - q), s * (1 + q * 0.6));
    }, (k) => k);
  }

  function sendHome(seat, token, delay = 0) {
    const pawn = pawns[seat][token];
    const a = { x: pawn.position.x, y: pawn.position.y, z: pawn.position.z, s: pawn.scale.x };
    const b = houseSpot(seat, token);
    const body = pawn.userData.lean;
    return run(0.85 + delay, (k) => {
      const t = Math.max(0, (k * (0.85 + delay) - delay) / 0.85);
      const e = smooth(t);
      pawn.position.set(lerp(a.x, b.x, e), lerp(a.y, b.y, e) + 4.6 * 4 * t * (1 - t) * 0.8, lerp(a.z, b.z, e));
      pawn.scale.setScalar(lerp(a.s, 1, e));
      const w = Math.sin(t * Math.PI) * 0.55 * u;
      body.rotation.x = -e * TAU * 2;
      body.position.y = w * (1 - Math.cos(body.rotation.x));
    }, (k) => k).then(() => {
      put(pawn, b);
      squash(pawn);
    });
  }

  /** Plays one move event. `sounds`: step(i), slam(), home(), goal(). */
  async function move(event, tokensAfter, pace, sounds) {
    const { seat, token, path, captures } = event;
    const pawn = pawns[seat][token];
    const after = tokensAfter.map((own) => own.slice());
    if (!pawn) return place(after);
    clearMarks();
    choices = null;
    follow(spot(seat, token, event.to, after));
    let at = { x: pawn.position.x, y: pawn.position.y, z: pawn.position.z, s: pawn.scale.x };
    for (let i = 0; i < path.length; i++) {
      const last = i === path.length - 1;
      const strike = last && captures.length > 0;
      const solo = shown.map((own, s) => own.map((p, t) => (s === seat && t === token ? path[i] : HOUSE)));
      const next = last ? spot(seat, token, path[i], after) : spot(seat, token, path[i], solo);
      const far = event.from === HOUSE;
      await hop(pawn, at, next, (strike ? 0.42 : far ? 0.5 : 0.2) * pace, (strike ? 2.4 : far ? 1.9 : 0.62) * (strike || far ? 1 : u), { lean: strike ? 0.5 : 0.12 });
      at = next;
      if (strike) {
        sounds.slam();
        shake = calm ? 0 : 0.34;
        burst(next, captures.map((c) => COLORS[look.colors[c.seat]].hex).concat('#fff2d6', '#c98d4e'), 26, 5);
        squash(pawn, 0.3);
      } else sounds.step(i);
      if (last && !strike) squash(pawn, 0.12);
    }
    shown = after;
    const work = captures.map((c, i) => sendHome(c.seat, c.token, i * 0.08).then(() => sounds.home()));
    // Neighbours make room or close up.
    pawns.forEach((list, s) => list.forEach((p, i) => {
      if (captures.some((c) => c.seat === s && c.token === i)) return;
      const t = spot(s, i, shown[s][i], shown);
      if (Math.hypot(p.position.x - t.x, p.position.z - t.z) + Math.abs(p.scale.x - t.s) < 0.02) return;
      work.push(hop(p, { x: p.position.x, y: p.position.y, z: p.position.z, s: p.scale.x }, t, 0.2, 0));
    }));
    if (event.goal) {
      sounds.goal();
      burst(at, [COLORS[look.colors[seat]].hex, '#fff2d6', '#f7b512'], 46, 7.5);
      work.push((async () => {
        for (const h of [1.1, 0.5]) await hop(pawn, at, at, 0.34, h);
      })());
    }
    await Promise.all(work);
    follow(null);
  }

  async function roll(value, pace, onBounce) {
    dieReady = false;
    const jitter = () => (Math.random() - 0.5) * 1.1;
    const to = dieRest.clone().add(new THREE.Vector3(jitter(), 0, jitter()));
    const promise = track(rollDice(stage, [{ die, value, to }], { duration: 0.95 * pace, onBounce }));
    await promise;
  }

  function showDie(value) {
    die.position.copy(dieRest);
    setDie(die, value || 6, 0.35);
    stage.invalidate();
  }

  // ---- Confetti and splinters ----
  const MAX_BITS = 170;
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 0.16), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }), MAX_BITS);
  bits.frustumCulled = false;
  bits.count = 0;
  scene.add(bits);
  let live = [];
  const e3 = new THREE.Euler();
  const q4 = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();

  function addBit(x, y, z, vx, vy, vz, color, life) {
    if (live.length >= MAX_BITS) live.shift();
    live.push({ x, y, z, vx, vy, vz, color: new THREE.Color(color), life, max: life, r: Math.random() * 6, w: 4 + Math.random() * 8 });
  }

  function burst(at, colors, n, power) {
    if (calm || instant) return;
    const p = v3.set(at.x, at.y, at.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, root.rotation.y);
    const { x, y, z } = p;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const f = power * (0.25 + Math.random() * 0.5);
      addBit(x, y + 0.4, z, Math.cos(a) * f * 0.6, f * 1.5, Math.sin(a) * f * 0.6, colors[i % colors.length], 0.8 + Math.random() * 0.6);
    }
  }

  let rain = 0;
  let rainColors = [];
  let party = -1;
  /** Confetti and dancing pieces for the winner; -1 stops it. */
  function celebrate(seat) {
    party = seat;
    rain = seat >= 0 && !calm ? 4.5 : 0;
    if (seat >= 0) rainColors = [COLORS[look.colors[seat]].hex, '#fff2d6', '#f7b512', COLORS[look.colors[seat]].hex];
    stage.invalidate();
  }

  // ---- Camera ----
  const cam = { x: 0, z: 0, d: 42, el: 0.9, az: 0 };
  const want = { ...cam };
  let frameSet = { insets: { left: 0, right: 0, top: 0, bottom: 0 }, tray: 'right', withTray: true };
  let topView = false;
  let motion = !calm;
  let focus = null;
  let shake = 0;
  let idle = false;
  let first = true;
  const probe = new THREE.PerspectiveCamera();

  function aim(c, s) {
    // `az` turns the whole view around the middle of the board.
    const sin = Math.sin(s.az);
    const cos = Math.cos(s.az);
    const z = s.z + Math.cos(s.el) * s.d;
    c.position.set(s.x * cos + z * sin, Math.sin(s.el) * s.d, z * cos - s.x * sin);
    c.lookAt(s.x * cos + s.z * sin, 0, s.z * cos - s.x * sin);
  }

  function fit() {
    const w = canvas.clientWidth || container.clientWidth;
    const h = canvas.clientHeight || container.clientHeight;
    if (!w || !h) return;
    const { insets, withTray } = frameSet;
    const below = frameSet.tray === 'below';
    tray.position.set(below ? -5.3 : 11.9, -0.8, below ? 11.9 : 2.2);
    tray.visible = withTray;
    want.el = topView ? 1.5 : below ? 1.08 : withTray ? 1 : 0.9;
    want.az = 0;
    const pts = [];
    for (const x of [-8.5, 8.5]) for (const z of [-8.5, 8.5]) pts.push(new THREE.Vector3(x, 0.3, z));
    for (const x of [-6, 6]) pts.push(new THREE.Vector3(x, 1.5, -6));
    if (withTray) for (const x of [-1, 1]) for (const z of [-1, 1]) pts.push(new THREE.Vector3(tray.position.x + x * 2.6, 0, tray.position.z + z * 2.6));
    probe.fov = camera.fov;
    probe.aspect = w / h;
    probe.near = 0.1;
    probe.far = 500;
    probe.updateProjectionMatrix();
    const t = { x: 0, z: 0, d: 40, el: want.el, az: 0 };
    const aw = Math.max(60, w - insets.left - insets.right);
    const ah = Math.max(60, h - insets.top - insets.bottom);
    for (let i = 0; i < 14; i++) {
      aim(probe, t);
      probe.updateMatrixWorld();
      let x0 = 1e9; let x1 = -1e9; let y0 = 1e9; let y1 = -1e9;
      for (const p of pts) {
        v3.copy(p).project(probe);
        const px = ((v3.x + 1) / 2) * w;
        const py = ((1 - v3.y) / 2) * h;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      const unit = (2 * t.d * Math.tan((camera.fov * Math.PI) / 360)) / h;
      t.x += ((x0 + x1) / 2 - (insets.left + aw / 2)) * unit;
      t.z += (((y0 + y1) / 2 - (insets.top + ah / 2)) * unit) / Math.sin(t.el);
      t.d *= Math.max((x1 - x0) / aw, (y1 - y0) / ah);
      t.d = Math.min(220, Math.max(8, t.d));
    }
    Object.assign(want, t);
    // Shadows only as far as needed; the camera never sees past the far plane.
    if (first || !motion) Object.assign(cam, want);
    first = false;
    stage.invalidate();
  }

  /** Screen areas covered by controls, where the tray lies, and whether it is shown at all. */
  function setFrame(next) {
    frameSet = { ...frameSet, ...next };
    fit();
  }

  function follow(p) {
    focus = p && motion && !topView ? v3.set(p.x, 0, p.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, root.rotation.y).clone() : null;
    stage.invalidate();
  }

  function setTurn(seat, snap = false) {
    turnSeat = seat;
    if (!turnFrame) return;
    turnFrame.visible = seat >= 0;
    if (seat < 0) return;
    const at = yardCentre(seat);
    const from = turnFrame.position.clone();
    if (snap || instant) turnFrame.position.set(at.x, 0, at.z);
    else run(0.35, (k) => turnFrame.position.set(lerp(from.x, at.x, k), Math.sin(k * Math.PI) * 0.8, lerp(from.z, at.z, k)), smooth);
  }

  const off = [];
  let nextIdle = 1.5;
  off.push(stage.onFrame((dt, time) => {
    let busy = false;
    // Camera
    const k = 1 - Math.exp(-dt * (motion ? 3.6 : 60));
    const near = frameSet.tray === 'below' ? 0.03 : 0.15; // upright phones have no room to move
    const gx = focus ? lerp(want.x, focus.x, near) : want.x;
    const gz = focus ? lerp(want.z, focus.z, near) : want.z;
    const gd = focus ? want.d * (1 - near * 0.45) : want.d;
    const gaz = idle && motion ? Math.sin(time * 0.35) * 0.09 : want.az;
    cam.x += (gx - cam.x) * k;
    cam.z += (gz - cam.z) * k;
    cam.d += (gd - cam.d) * k;
    cam.el += (want.el - cam.el) * k;
    cam.az += (gaz - cam.az) * k;
    if (Math.abs(gx - cam.x) + Math.abs(gz - cam.z) + Math.abs(gd - cam.d) + Math.abs(want.el - cam.el) * 10 + Math.abs(gaz - cam.az) * 10 > 0.004) busy = true;
    aim(camera, cam);
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 1.1);
      camera.position.x += Math.sin(time * 71) * shake * 0.5;
      camera.position.y += Math.sin(time * 93) * shake * 0.4;
      busy = true;
    }
    // Marks breathe
    if (choices) {
      busy = !calm;
      const beat = calm ? 0.5 : Math.sin(time * 6) * 0.5 + 0.5;
      choices.moves.forEach((m, i) => {
        const pawn = pawns[choices.seat][m.token];
        const at = signs[i].userData.at;
        halos[i].material.opacity = 0.65 + beat * 0.35;
        goals[i].scale.setScalar(u * (0.95 + beat * 0.14));
        const size = Math.min(1.5, (touch ? 0.95 : 0.88) * u);
        signs[i].scale.set(size * 0.8, size, 1);
        signs[i].position.set(at.x, at.y + 1.62 * u * at.s + size * 0.35 + beat * 0.18, at.z);
        if (pawn) pawn.userData.lean.position.y = calm ? 0 : beat * 0.1;
      });
    }
    dieGlow.material.opacity = dieReady ? (calm ? 0.8 : 0.45 + Math.sin(time * 5) * 0.35) : 0;
    if (dieReady && !calm) busy = true;
    if (turnFrame?.visible && !calm && (dieReady || choices)) {
      turnFrame.material.emissiveIntensity = 0.45 + Math.sin(time * 4) * 0.25;
    }
    // Small life on the start screen
    if (idle && !calm) {
      busy = true;
      nextIdle -= dt;
      if (nextIdle <= 0) {
        nextIdle = 0.7 + Math.random() * 1.1;
        const all = pawns.flat();
        const p = all[Math.floor(Math.random() * all.length)];
        if (p && !p.userData.busy) {
          p.userData.busy = true;
          const at = { x: p.position.x, y: p.position.y, z: p.position.z, s: p.scale.x };
          hop(p, at, at, 0.42, 1.1).then(() => squash(p)).then(() => { p.userData.busy = false; });
        }
      }
    }
    if (party >= 0 && !calm) {
      busy = true;
      pawns[party].forEach((p, i) => { p.userData.lean.position.y = Math.abs(Math.sin(time * 5 + i * 0.7)) * 0.7; });
    }
    if (rain > 0) {
      rain -= dt;
      if (Math.random() < dt * 45) addBit((Math.random() - 0.5) * 18, 9, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 2, -1, (Math.random() - 0.5) * 2, rainColors[Math.floor(Math.random() * 4)], 3);
    }
    if (live.length || bits.count) {
      busy = true;
      live = live.filter((b) => (b.life -= dt) > 0);
      live.forEach((b, i) => {
        b.vy -= 11 * dt;
        b.vy = Math.max(b.vy, -3.4);
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y = Math.max(0.15, b.y + b.vy * dt);
        const s = Math.min(1, b.life * 3);
        e3.set(b.r + b.life * b.w, b.r, b.life * b.w * 0.6);
        bits.setMatrixAt(i, m4.compose(s3.set(b.x, b.y, b.z), q4.setFromEuler(e3), v3.set(s, s, s)));
        bits.setColorAt(i, b.color);
      });
      bits.count = live.length;
      bits.instanceMatrix.needsUpdate = true;
      if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
    }
    return busy;
  }));
  off.push(stage.onResize(() => { if (look) fit(); }));

  // ---- Pointer ----
  let onTap = () => {};
  const toScreen = (p, local = true) => {
    s3.set(p.x, p.y, p.z);
    if (local) s3.applyAxisAngle(THREE.Object3D.DEFAULT_UP, root.rotation.y);
    s3.project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((s3.x + 1) / 2) * r.width, y: r.top + ((1 - s3.y) / 2) * r.height };
  };

  function nearest(e, reach) {
    let hit = null;
    let dist = reach;
    const test = (p, what) => {
      const s = toScreen(p);
      const d = Math.hypot(e.clientX - s.x, e.clientY - s.y);
      if (d < dist) [dist, hit] = [d, what];
    };
    if (choices) {
      choices.moves.forEach((m, index) => {
        test(targetSpot(m), { kind: 'move', index });
        const at = spot(choices.seat, m.token, m.from, shown);
        test({ ...at, y: at.y + 0.6 * u }, { kind: 'move', index });
        test({ ...at, y: at.y + 1.8 * u }, { kind: 'move', index });
      });
    }
    if (!hit || !choices) {
      shown.forEach((own, seat) => own.forEach((pos, token) => {
        const at = spot(seat, token, pos, shown);
        test({ ...at, y: at.y + 0.6 * u }, { kind: 'pawn', seat, token });
      }));
    }
    return hit;
  }

  const overDie = (e) => tray.visible && stage.pick(e, [felt, die, trayRim], false).length > 0;

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (overDie(e)) onTap({ kind: 'die' });
    else {
      const hit = nearest(e, e.pointerType === 'mouse' ? 26 : 34);
      if (hit) onTap(hit);
    }
  }
  function onMove(e) {
    if (e.pointerType !== 'mouse') return;
    let cursor = 'default';
    if (choices) {
      const hit = nearest(e, 26);
      if (hit?.kind === 'move') {
        setHover(hit.index);
        cursor = 'pointer';
      } else if (choices.moves.length > 1) setHover(-1);
    } else if (dieReady && overDie(e)) cursor = 'pointer';
    canvas.style.cursor = cursor;
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);

  return {
    /** next: { board, colors[4], names[4], active[4], figures, safe, view } */
    setLook(next) {
      const key = JSON.stringify(next);
      if (key === lookKey) return false;
      lookKey = key;
      look = structuredClone(next);
      choices = null;
      clearMarks();
      build();
      if (first) fit();
      return true;
    },
    /** Repaints the names once the fonts are there. */
    refreshLook() { if (look) build(); },
    place, move, roll, showDie, setTurn, setChoices, setHover, setFrame, celebrate, setInstant,
    setDieReady(on) { dieReady = on; stage.invalidate(); },
    setIdle(on) { idle = on; stage.invalidate(); },
    setTopView(on) { topView = on; focus = null; fit(); },
    setMotion(on) { motion = on && !calm; if (!motion) focus = null; fit(); },
    onTap(fn) { onTap = fn; },
    /** Where a piece is on the page (for tests and hints). */
    where: (seat, token) => toScreen({ ...spot(seat, token, shown[seat][token], shown), y: 0.6 }),
    setPaused: (on) => stage.setPaused(on),
    info: () => stage.renderer.info.render,
    destroy() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      off.forEach((fn) => fn());
      clearRoot();
      pawnGeo.dispose();
      capGeo.dispose();
      [...pawnMat, ...capMat].forEach((m) => m.dispose());
      shared.forEach((t) => t.dispose());
      numberTex.forEach((t) => t.dispose());
      stage.destroy();
    },
  };
}
