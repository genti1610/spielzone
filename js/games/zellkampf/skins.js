// Skins of Cell Rush: a membrane colour, a second colour and a drawing inside the cell. The formulas exist twice, here
// for the small pictures in the menu and in scene.js for the graphics card.
export const PATTERN = { plain: 0, rings: 1, rays: 2, dots: 3, split: 4, stripes: 5, crescent: 6, cross: 7 };
const s = (name, pattern, a, b) => ({ name, pattern: PATTERN[pattern], a, b });
export const SKINS = [
  s('Koralle', 'plain', '#ee5d4c', '#ee5d4c'),
  s('Orbit', 'rings', '#3f7fe0', '#a9c9ff'),
  s('Iris', 'rays', '#2f9d8a', '#b9f0d9'),
  s('Kern', 'crescent', '#e8a030', '#6b3208'),
  s('Halbton', 'dots', '#d9447f', '#5a1035'),
  s('Teilung', 'split', '#efe7d8', '#c5323a'),
  s('Signal', 'stripes', '#f2c534', '#2a2310'),
  s('Fadenkreuz', 'cross', '#7a5be0', '#e3d8ff'),
  s('Moos', 'dots', '#7fae3c', '#d9ee9a'),
  s('Eclipse', 'crescent', '#4a4f66', '#f08a3e'),
  s('Zielscheibe', 'rings', '#d8402f', '#f6e9dc'),
  s('Marine', 'stripes', '#2b5aa8', '#e9eef7'),
  s('Lagune', 'split', '#1fa3b5', '#0c3b52'),
  s('Karbon', 'rays', '#5b5f6b', '#2b2d36'),
];
export const FOOD = ['#e0745c', '#d8a94e', '#86b678', '#5aa5b4', '#8b86d2', '#c9bccf'];
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** 0..1: how much of the second colour is at x, y inside the unit circle? */
function second(type, x, y) {
  const d = Math.hypot(x, y);
  switch (type) {
    case 1: return (d > 0.3 && d < 0.44) || (d > 0.62 && d < 0.72) ? 1 : 0;
    case 2: return d > 0.24 && Math.cos(Math.atan2(y, x) * 12) > 0.25 ? 1 : 0;
    case 3: return Math.hypot(((x * 3.2 + 40.5) % 1) - 0.5, ((y * 3.2 + 40.5) % 1) - 0.5) < 0.42 - d * 0.32 ? 1 : 0;
    case 4: return x * 0.8 + y * 0.6 > 0.14 * Math.sin((y * 0.8 - x * 0.6) * 5) ? 1 : 0;
    case 5: return Math.abs((((x + y) * 1.9 + 40) % 1) - 0.5) < 0.24 ? 1 : 0;
    case 6: return d < 0.62 && Math.hypot(x - 0.24, y + 0.2) > 0.5 ? 1 : 0;
    case 7: return (Math.abs(d - 0.5) < 0.055 || (Math.min(Math.abs(x), Math.abs(y)) < 0.05 && d > 0.3 && d < 0.74)) ? 1 : 0;
    default: return 0;
  }
}

export function paintSkin(canvas, skin) {
  const c = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = c.createImageData(w, h);
  const A = rgb(skin.a);
  const B = rgb(skin.b);
  const r = h * 0.43;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - w / 2) / r;
      const v = (y + 0.5 - h / 2) / r;
      const d = Math.hypot(u, v);
      const edge = Math.min(1, Math.max(0, (1 - d) * r));
      if (!edge) continue;
      let k = 0;
      for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) k += second(skin.pattern, u + a / r, v + b / r) / 4;
      const rim = d > 0.87 ? 1.12 : 0.74 + 0.1 * d;
      const i = (y * w + x) * 4;
      for (let n = 0; n < 3; n++) img.data[i + n] = Math.min(255, (A[n] + (B[n] - A[n]) * (d > 0.87 ? 0 : k)) * rim);
      img.data[i + 3] = edge * 255;
    }
  }
  c.putImageData(img, 0, 0);
}
