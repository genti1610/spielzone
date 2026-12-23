// Skins of Serpent Ring. The patterns come from real snakes: bands, zigzag, saddles, diamonds. The same formulas exist
// twice, here for the small pictures in the menu and in scene.js for the graphics card.
export const PATTERN = { stripe: 0, band: 1, zigzag: 2, diamond: 3, saddle: 4, chevron: 5, lines: 6, weave: 7, fade: 8, spots: 9 };
const s = (name, pattern, a, b, c, glow) => ({ name, pattern: PATTERN[pattern], a, b, c, glow });
export const SKINS = [
  s('Königsnatter', 'band', '#c23a2c', '#17130f', '#eadfc6', '#ff7a5c'),
  s('Smaragd', 'stripe', '#2a9a63', '#0f4a35', '#d3e8a8', '#62e29a'),
  s('Kreuzotter', 'zigzag', '#b7a585', '#2f241b', '#e6d8b8', '#e8d3a0'),
  s('Magma', 'zigzag', '#2b1715', '#f2602c', '#ffb257', '#ff8a4a'),
  s('Diamant', 'diamond', '#c79440', '#43270f', '#f0dba6', '#f5c062'),
  s('Nachtviper', 'diamond', '#4b3d8f', '#17112f', '#b6a4f0', '#a48cff'),
  s('Boa', 'saddle', '#c29a7c', '#5b2620', '#ecd7b4', '#e8a888'),
  s('Riff', 'band', '#2088a6', '#0c2430', '#ecefe2', '#5cc8e6'),
  s('Kobalt', 'chevron', '#3462cf', '#101f4f', '#d5e0fb', '#7ba0ff'),
  s('Strumpfband', 'lines', '#23241f', '#dcb13c', '#6f7a3a', '#f0cf60'),
  s('Carbon', 'weave', '#565b63', '#2a2d33', '#ff7142', '#c3cad4'),
  s('Leopard', 'spots', '#d3ac58', '#2d1c0e', '#9a6829', '#f2c667'),
  s('Dämmerung', 'fade', '#f0803f', '#7d2c74', '#ffd59a', '#ff9a72'),
  s('Albino', 'saddle', '#f0e6d2', '#e39a3b', '#fffaf0', '#ffe6b8'),
];
/** Colours of the food on the ground. */
export const FOOD = ['#f0b04a', '#e2694c', '#a9cf5a', '#5fb9c4', '#a98be0', '#e8dcc0'];
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const fract = (x) => x - Math.floor(x);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
/** 0, 1 or 2: which colour of the skin is at u (-1..1 across) and q (body radii behind the head)? */
function pick(type, u, q) {
  const w = Math.asin(Math.max(-1, Math.min(1, u)));
  const m = Math.abs(u);
  switch (type) {
    case 0: return m < 0.15 ? 2 : m > 0.72 ? 1 : 0;
    case 1: { const x = fract(q / 7) * 7; return x < 3 ? 0 : x < 3.9 ? 1 : x < 5.6 ? 2 : x < 6.5 ? 1 : 0; }
    case 2: { const z = (Math.abs(fract(q / 3.4) * 2 - 1) - 0.5) * 1.15; return Math.abs(w - z) < 0.4 ? 1 : m > 0.86 ? 2 : 0; }
    case 3: { const d = Math.abs(w) / 1.05 + Math.abs(fract(q / 4.4) * 4.4 - 2.2) / 2; return d < 0.45 ? 0 : d < 0.86 ? 1 : d < 1.04 ? 2 : 0; }
    case 4: { const d = Math.abs(fract(q / 5.4) * 5.4 - 2.7) - (0.85 + 0.6 * w * w); return d < 0 ? 1 : d < 0.28 ? 2 : 0; }
    case 5: { const x = fract((q + Math.abs(w) * 1.5) / 3.2); return x < 0.42 ? 1 : x < 0.54 ? 2 : 0; }
    case 6: return m < 0.16 ? 1 : m > 0.5 && m < 0.74 ? 1 : m > 0.86 ? 2 : 0;
    case 7: return m < 0.12 && fract(q / 9) < 0.62 ? 2 : (Math.floor(q * 1.5 + w * 1.9) + Math.floor(q * 1.5 - w * 1.9)) & 1 ? 1 : 0;
    case 9: {
      const gx = q / 1.5;
      const gy = w * 1.35 + 0.5;
      const cx = Math.floor(gx);
      const cy = Math.floor(gy);
      const d = Math.hypot(gx - cx - 0.5 + (hash(cx, cy) - 0.5) * 0.3, gy - cy - 0.5 + (hash(cy, cx) - 0.5) * 0.3);
      return d < 0.2 ? 2 : d < 0.4 ? 1 : 0;
    }
    default: return 0;
  }
}

/** A short piece of body for the menu. */
export function paintSkin(canvas, skin) {
  const c = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = c.createImageData(w, h);
  const col = [rgb(skin.a), rgb(skin.b), rgb(skin.c)];
  const r = h * 0.27;
  for (let x = 0; x < w; x++) {
    const mid = h / 2 + Math.sin((x / w) * 6.28 + 0.6) * h * 0.1;
    for (let y = 0; y < h; y++) {
      const u = (y - mid) / r;
      const edge = Math.min(1, Math.max(0, (1 - Math.abs(u)) * r));
      if (!edge) continue;
      const q = (x + 4) / r;
      let p = col[pick(skin.pattern, u, q)];
      if (skin.pattern === 8) p = p.map((v, k) => v + (col[1][k] - v) * (0.5 - 0.5 * Math.cos(q * 0.8)));
      const z = Math.sqrt(Math.max(0, 1 - u * u));
      const light = 0.34 + 0.8 * Math.max(0, z * 0.8 - u * 0.55);
      const i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) img.data[i + k] = Math.min(255, p[k] * light);
      img.data[i + 3] = edge * 255;
    }
  }
  c.putImageData(img, 0, 0);
}
