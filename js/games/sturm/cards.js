// Card artwork (one atlas for all cards) and the thick card itself.
import { THREE } from '../three-kit.js';

const TAU = Math.PI * 2;
export const INK = { r: '#d3301f', b: '#2474d6', g: '#137f66', y: '#e39c13', w: '#4a1547', s: '#ec7d14' };
const DEEP = { r: '#9c1a10', b: '#114a96', g: '#07523f', y: '#b06f06', w: '#2b0829', s: '#a84c04' };
const TINT = { r: '#ee6350', b: '#5b9bea', g: '#37a68a', y: '#f8c654', w: '#7a3a76', s: '#ffa748' };
export const CREAM = '#fff3dc';
const STORM = ['gust', 'whirl', 'flash'];

/* The mark of every colour, so nobody has to rely on the hue: kite, drop, leaf, sun. 24 x 24. */
export const MARK = {
  r: 'M12 1 20 10 12 23 4 10Z',
  b: 'M12 1C16 8 20 12 20 16a8 7.4 0 0 1-16 0C4 12 8 8 12 1Z',
  g: 'M3 21C1 9 9 2 22 2 22 15 15 23 6 20.5L13 11Z',
  y: 'M12 0l2.6 4.6L19.6 3 19 8.200 24 10.500 20.300 14.300 22.200 19.200 17 19.300 14.800 24 11 20.500 6.500 23 5.500 17.900.500 16.700 3.500 12.400.500 8 5.600 7 6.600 1.900 11 4.300Z',
};

const COLS = 8, ROWS = 8;
const VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', '+2'];
const keys = ['r', 'b', 'g', 'y'].flatMap((c) => VALUES.map((v) => c + v)).concat(['wwild', 'w+4', 'wgust', 'wwhirl', 'wflash', 'back', 'edge']);
export const cardKey = (card) => card.c + card.v;

function pinwheel(g, r, colors = [INK.r, INK.b, INK.g, INK.y]) {
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i * TAU) / 4);
    g.fillStyle = colors[i];
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-r * 0.08, -r * 0.62, r * 0.12, -r);
    g.quadraticCurveTo(r * 0.86, -r * 0.92, r * 0.72, -r * 0.3);
    g.quadraticCurveTo(r * 0.36, -r * 0.34, 0, 0);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.2)';
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(r * 0.4, -r * 0.42, r * 0.72, -r * 0.3);
    g.quadraticCurveTo(r * 0.36, -r * 0.2, 0, 0);
    g.fill();
    g.restore();
  }
  g.fillStyle = CREAM;
  g.beginPath();
  g.arc(0, 0, r * 0.13, 0, TAU);
  g.fill();
}

function spiral(g, r, turns, width) {
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const k = i / 60, a = k * TAU * turns;
    g.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  g.stroke();
}

function tornado(g, s) {
  g.lineWidth = s * 0.11;
  g.lineCap = 'round';
  [[-0.42, 0.46, 0], [-0.21, 0.36, 0.05], [0, 0.26, -0.02], [0.2, 0.17, 0.05], [0.39, 0.09, 0.01]].forEach(([y, w, x]) => {
    g.beginPath();
    g.ellipse(x * s, y * s, w * s, w * s * 0.25, 0, 0.25, TAU - 0.75);
    g.stroke();
  });
}

/** Symbol of a value, about `s` high, centred, in the current fill colour. */
export function drawValue(g, v, s) {
  g.strokeStyle = g.fillStyle;
  g.lineCap = g.lineJoin = 'round';
  if (v === 'skip') {
    g.lineWidth = s * 0.15;
    g.beginPath();
    g.arc(0, 0, s * 0.4, 0, TAU);
    g.moveTo(-s * 0.27, s * 0.27);
    g.lineTo(s * 0.27, -s * 0.27);
    g.stroke();
  } else if (v === 'rev') {
    g.lineWidth = s * 0.13;
    for (const f of [0, Math.PI]) {
      g.save();
      g.rotate(f);
      g.beginPath();
      g.arc(0, 0, s * 0.36, Math.PI * 1.08, Math.PI * 1.82);
      g.stroke();
      g.beginPath();
      g.moveTo(s * 0.16, -s * 0.2);
      g.lineTo(s * 0.52, -s * 0.36);
      g.lineTo(s * 0.43, s * 0.05);
      g.closePath();
      g.fill();
      g.restore();
    }
  } else if (v === 'wild') pinwheel(g, s * 0.56);
  else if (v === 'gust') {
    g.lineWidth = s * 0.12;
    [[-0.24, 0.24, 0.15], [0, 0.42, 0.15], [0.24, 0.12, 0.12]].forEach(([y, x, r], i) => {
      const up = i === 2 ? 1 : -1;
      g.beginPath();
      g.moveTo(-s * 0.5, y * s);
      g.lineTo(x * s, y * s);
      g.arc(x * s, (y + up * r) * s, r * s, (-up * Math.PI) / 2, up > 0 ? Math.PI * 0.85 : -Math.PI * 0.85, up < 0);
      g.stroke();
    });
  } else if (v === 'whirl') tornado(g, s);
  else if (v === 'flash') {
    g.beginPath();
    [[0.1, -0.56], [-0.34, 0.08], [-0.04, 0.08], [-0.14, 0.56], [0.34, -0.12], [0.03, -0.12]].forEach(([x, y]) => g.lineTo(x * s, y * s));
    g.closePath();
    g.fill();
  } else {
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `800 ${s * (v.length > 1 ? 1.02 : 1.3)}px "Bricolage Grotesque", system-ui, sans-serif`;
    const m = g.measureText(v);
    const up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent;
    g.fillText(v, 0, (up - down) / 2);
  }
}

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

function paint(g, key, w, h) {
  const c = key[0], v = key.slice(1);
  if (key === 'edge') { g.fillStyle = '#f0dcb8'; g.fillRect(0, 0, w, h); return; }
  const back = key === 'back';
  const tone = back ? 'w' : STORM.includes(v) ? 's' : c;
  g.fillStyle = CREAM;
  g.fillRect(0, 0, w, h);
  const m = w * 0.065;
  g.strokeStyle = '#cfae7d';
  g.lineWidth = w * 0.022;
  rr(g, w * 0.005, w * 0.005, w * 0.99, h - w * 0.01, w * 0.1);
  g.stroke();
  g.save();
  rr(g, m, m, w - 2 * m, h - 2 * m, w * 0.085);
  g.clip();
  g.fillStyle = INK[tone];
  g.fillRect(0, 0, w, h);
  // Wind lines that sweep over every card
  g.strokeStyle = TINT[tone];
  g.lineCap = 'round';
  g.lineWidth = w * 0.022;
  for (let i = 0; i < 6; i++) {
    const y = h * (0.1 + i * 0.17);
    g.globalAlpha = 0.5;
    g.beginPath();
    g.moveTo(-w * 0.1, y + h * 0.1);
    g.bezierCurveTo(w * 0.35, y + h * 0.13, w * 0.5, y - h * 0.09, w * (0.8 + (i % 2) * 0.1), y - h * 0.03);
    g.bezierCurveTo(w * 1.02, y + h * 0.01, w * 0.94, y + h * 0.075, w * 0.84, y + h * 0.05);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.restore();
  g.save();
  g.translate(w / 2, h / 2);
  if (back) {
    g.fillStyle = INK.s;
    g.beginPath();
    g.arc(0, 0, w * 0.33, 0, TAU);
    g.fill();
    g.strokeStyle = CREAM;
    tornado(g, w * 0.44);
    g.restore();
    return;
  }
  const big = w * (v === 'wild' ? 0.7 : v === '+4' ? 0.4 : v.length > 1 && v !== '+2' ? 0.52 : 0.58);
  if (v === '+4') { g.save(); g.translate(0, -h * 0.13); pinwheel(g, w * 0.27); g.restore(); g.translate(0, h * 0.16); }
  if (STORM.includes(v)) g.translate(0, -h * 0.05);
  if (v !== 'wild') {
    g.fillStyle = DEEP[tone];
    g.save();
    g.translate(w * 0.022, w * 0.03);
    drawValue(g, v, big);
    g.restore();
  }
  g.fillStyle = CREAM;
  drawValue(g, v, big);
  if (v === '6' || v === '9') { g.fillRect(-w * 0.13, w * 0.42, w * 0.26, w * 0.045); }
  g.restore();
  if (STORM.includes(v)) {
    g.fillStyle = CREAM;
    g.textAlign = 'center';
    g.font = `800 ${w * 0.155}px "Bricolage Grotesque", system-ui, sans-serif`;
    g.fillText({ gust: 'Böe', whirl: 'Wirbel', flash: 'Blitz' }[v], w / 2, h * 0.77);
  }
  for (const f of [0, 1]) {
    g.save();
    if (f) { g.translate(w, h); g.rotate(Math.PI); }
    g.translate(w * 0.2, w * 0.215);
    g.fillStyle = CREAM;
    if (v === 'wild') pinwheel(g, w * 0.1);
    else drawValue(g, v, w * 0.185);
    if (c !== 'w') {
      g.translate(-w * 0.058, w * 0.14);
      g.scale(w * 0.0048, w * 0.0048);
      g.fill(new Path2D(MARK[c]));
    }
    g.restore();
  }
}

/** One picture for HTML, e.g. for the rules. */
export function cardUrl(card, w = 120) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = w * 1.5;
  const g = canvas.getContext('2d');
  rr(g, 0, 0, w, w * 1.5, w * 0.1);
  g.clip();
  paint(g, card === 'back' ? 'back' : cardKey(card), w, w * 1.5);
  return canvas.toDataURL();
}

export const CARD_W = 1, CARD_H = 1.5, CARD_T = 0.035;

/** Shared texture and one small geometry per card face. The card lies flat, face up, top edge towards -z. */
export function createCardKit(small) {
  const cw = small ? 256 : 320, ch = cw * 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = cw * COLS;
  canvas.height = ch * ROWS;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const redraw = () => {
    keys.forEach((key, i) => {
      g.save();
      g.translate((i % COLS) * cw, Math.floor(i / COLS) * ch);
      g.beginPath();
      g.rect(0, 0, cw, ch);
      g.clip();
      paint(g, key, cw, ch);
      g.restore();
    });
    texture.needsUpdate = true;
  };
  redraw();

  const r = 0.1, shape = new THREE.Shape();
  const x = CARD_W / 2, y = CARD_H / 2;
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  const cell = (key, u, v) => {
    const i = keys.indexOf(key);
    const px = 1 / (cw * COLS), py = 1 / (ch * ROWS);
    const cx = i % COLS, cy = Math.floor(i / COLS);
    return [Math.min(Math.max((cx + u) / COLS, cx / COLS + px), (cx + 1) / COLS - px), Math.min(Math.max(1 - (cy + 1 - v) / ROWS, 1 - (cy + 1) / ROWS + py), 1 - cy / ROWS - py)];
  };
  const makeGeometry = (front, backKey = 'back') => {
    const parts = [];
    for (const [key, flip] of [[front, false], [backKey, true]]) {
      const f = new THREE.ShapeGeometry(shape, 5).toNonIndexed();
      const p = f.attributes.position, uv = f.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, ...cell(key, p.getX(i) / CARD_W + 0.5, p.getY(i) / CARD_H + 0.5));
      if (flip) f.rotateY(Math.PI);
      f.translate(0, 0, (flip ? -1 : 1) * CARD_T / 2);
      parts.push(f);
    }
    const line = shape.getPoints(5);
    const pos = [], nor = [], uvs = [];
    const eu = cell('edge', 0.5, 0.5);
    for (let i = 0; i < line.length; i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < 1e-6) continue;
      const n = [(b.y - a.y) / l, -(b.x - a.x) / l, 0];
      const t = CARD_T / 2;
      for (const q of [[a.x, a.y, -t], [b.x, b.y, -t], [b.x, b.y, t], [a.x, a.y, -t], [b.x, b.y, t], [a.x, a.y, t]]) { pos.push(...q); nor.push(...n); uvs.push(...eu); }
    }
    const side = new THREE.BufferGeometry();
    side.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    side.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    side.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    parts.push(side);
    const out = THREE.mergeGeometries(parts).rotateX(-Math.PI / 2);
    parts.forEach((q) => q.dispose());
    return out;
  };
  const cache = new Map();
  const geometry = (key) => {
    if (!cache.has(key)) cache.set(key, makeGeometry(key));
    return cache.get(key);
  };
  const make = (color) => new THREE.MeshPhysicalMaterial({ map: texture, color, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const material = make('#ffffff');
  // The own hand faces the camera: no gloss, clear colours
  const plain = (color) => new THREE.MeshBasicMaterial({ map: texture, color, toneMapped: false });
  const hand = plain('#ffffff'), handDim = plain('#8f7c92');
  return {
    texture, redraw, geometry, material, hand, handDim,
    dispose() {
      for (const q of cache.values()) q.dispose();
      material.dispose();
      hand.dispose();
      handDim.dispose();
      texture.dispose();
    },
  };
}
