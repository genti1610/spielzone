// Skyline Tycoon: gedruckte Flächen als Canvas-Zeichnungen (Felder, Ecken, Boden der Mitte, Stadt bei Nacht).
// Maßeinheit beim Zeichnen: 100 = eine Feldbreite. Schrift steht immer lesbar zur Kamera: k zählt Vierteldrehungen.
import { SPACES, GROUPS, SIDE } from './data.js';

export const NIGHT = '#0c1018';
export const TILE = '#1b222f';
export const LINE = '#3a4557';
export const IVORY = '#f1ece1';
export const AMBER = '#eebb62';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const LOT = 50; // Tiefe des Bauplatzes an der Innenkante

const mix = (hex, other, k) => {
  const v = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [v(hex), v(other)];
  return `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * k)).join(',')})`;
};

/* ---- Piktogramme, Mittelpunkt 0/0, Fläche etwa ±20 ---- */
const ICONS = {
  4: 'M-17 13V-13L0 6L17 -13V13', // Metro
  21: 'M-19 4H19L13 15H-13ZM-11 4V-5H9V4M-2 -5V-15H5V-5', // Fähre
  32: 'M-19 6L-14 3L0 7L15 -12Q19 -16 17 -10L7 9L10 17L6 17L-1 11L-13 11ZM-7 5L-13 -7L-9 -7L4 2', // Flugzeug
  12: 'M4 -18L-10 3H0L-4 18L11 -4H1Z', // Strom
  30: 'M0 -14L13 9H-13ZM0 -18a4 4 0 1 0 .01 0M13 5a4 4 0 1 0 .01 0M-13 5a4 4 0 1 0 .01 0', // Netz
  chance: 'M-16 -13H11V13H-13Q-16 13 -16 10ZM11 -6H17V10Q17 13 14 13H11M-10 -7H5V1H-10ZM-10 7H5', // Zeitung
  chest: 'M-19 0Q-10 -13 0 -13T19 0Q10 13 0 13T-19 0ZM0 -6a6 6 0 1 0 .01 0', // Auge
  tax: 'M12 -14L-12 14M-9 -14a5 5 0 1 0 .01 0M9 4a5 5 0 1 0 .01 0', // Prozent
};
export const iconPath = (space) => ICONS[space.i] ?? ICONS[space.type] ?? '';
function icon(g, space, x, y, scale, color) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.strokeStyle = color;
  g.lineWidth = 3.4;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke(new Path2D(iconPath(space)));
  g.restore();
}

function fit(g, rows, max, width, weight = 700) {
  g.font = `${weight} ${max}px ${DISPLAY}`;
  const widest = Math.max(...rows.map((l) => g.measureText(l).width));
  const size = widest > width ? (max * width) / widest : max;
  g.font = `${weight} ${size}px ${DISPLAY}`;
  return size;
}

/** Ein Feld, 100 × 160, Innenkante oben (im System des Streifens). compact: Kürzel statt Name, fürs ganze Brett am Handy. */
function paintTile(g, space, k, compact) {
  const street = space.type === 'street';
  const tone = street ? GROUPS[space.group].color : null;
  g.fillStyle = TILE;
  g.fillRect(0, 0, 100, 160);
  const sheen = g.createLinearGradient(0, LOT, 0, 160);
  sheen.addColorStop(0, tone ? mix(TILE, tone, 0.26) : '#222b3a');
  sheen.addColorStop(1, tone ? mix(TILE, tone, 0.07) : TILE);
  g.fillStyle = sheen;
  g.fillRect(0, LOT, 100, 160 - LOT);
  if (tone) {
    g.fillStyle = tone;
    g.fillRect(0, 0, 100, LOT);
    g.fillStyle = mix(tone, '#10151f', 0.42); // Fundament
    g.fillRect(9, 5, 82, LOT - 12);
  } else {
    g.fillStyle = '#12171f';
    g.fillRect(0, 0, 100, LOT);
  }
  g.fillStyle = tone ? mix(tone, '#ffffff', 0.35) : LINE;
  g.fillRect(0, LOT - 1.4, 100, 1.6);

  // Ab hier aus Sicht der Kamera: Ursprung Feldmitte, Schrift aufrecht
  g.save();
  g.translate(50, 80);
  g.rotate((-k * Math.PI) / 2);
  const flat = k % 2 === 1;
  const [w, h] = flat ? [160 - LOT, 100] : [100, 160 - LOT];
  const x = [0, -LOT / 2, 0, LOT / 2][k];
  const y = [LOT / 2, 0, -LOT / 2, 0][k];
  const lot = [[0, -80 + LOT / 2], [80 - LOT / 2, 0], [0, 80 - LOT / 2], [-80 + LOT / 2, 0]][k];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (!street) icon(g, space, lot[0], lot[1], 0.98, space.price ? '#c9d2e0' : AMBER);
  const top = y - h / 2;
  const cost = space.price ? String(space.price) : space.amount ? `−${space.amount}` : space.each ? `−${space.each}/Feld` : '';
  g.fillStyle = IVORY;
  if (compact) {
    fit(g, [space.code], 43, w - 8, 800);
    g.fillText(space.code, x, cost ? top + h * 0.33 : y);
    if (cost && !space.each) { g.fillStyle = AMBER; fit(g, [cost], 38, w - 12, 700); g.fillText(cost, x, top + h * 0.74); }
  } else {
    const size = fit(g, space.lines, 23, w - 13, 700);
    const gap = size * 1.05;
    const mid = cost ? top + h * 0.34 : y;
    space.lines.forEach((l, i) => g.fillText(l, x, mid + (i - (space.lines.length - 1) / 2) * gap));
    if (cost) { g.fillStyle = AMBER; fit(g, [cost], 25, w - 12, 700); g.fillText(cost, x, top + h * 0.82); }
  }
  g.restore();
}

/** Brettseite s (0 unten, 1 links, 2 oben, 3 rechts) mit acht Feldern, von außen gesehen. 800 × 160. */
export function paintStrip(g, s, quarter, compact) {
  const first = ((s + 3) % 4) * SIDE;
  for (let n = 0; n < SIDE - 1; n += 1) {
    g.save();
    g.translate(n * 100, 0);
    paintTile(g, SPACES[first + SIDE - 1 - n], (s + quarter) % 4, compact);
    g.restore();
  }
  g.fillStyle = '#0a0d13';
  for (let n = 0; n < SIDE; n += 1) g.fillRect(n * 100 - 1.2, 0, 2.4, 160);
}

/** Ecke n (Feld n · SIDE), 160 × 160, Norden oben. */
export function paintCorner(g, n, quarter, compact) {
  const space = SPACES[n * SIDE];
  g.fillStyle = TILE;
  g.fillRect(0, 0, 160, 160);
  const ring = (r, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(80, 80, r, 0, Math.PI * 2); g.stroke(); };
  if (space.type === 'go') {
    const glow = g.createRadialGradient(80, 80, 6, 80, 80, 104);
    glow.addColorStop(0, '#6b4c1c'); glow.addColorStop(1, '#1d212a');
    g.fillStyle = glow; g.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 40; i += 1) { g.save(); g.translate(80, 80); g.rotate((i / 40) * Math.PI * 2); g.fillStyle = i % 5 ? 'rgba(238,187,98,.35)' : AMBER; g.fillRect(-0.9, 58, 1.8, i % 5 ? 7 : 12); g.restore(); }
    ring(54, 1.6, AMBER);
  } else if (space.type === 'jail') {
    // Oben und links läuft der Gehweg für Besuch, innen liegt das Amt.
    g.fillStyle = '#262e3c'; g.fillRect(0, 0, 160, 160);
    g.fillStyle = '#39445a'; for (let i = 0; i < 160; i += 20) { g.fillRect(i + 4, 22, 11, 2); g.fillRect(22, i + 4, 2, 11); }
    g.fillStyle = '#10141c'; g.fillRect(48, 48, 112, 112);
    g.strokeStyle = '#8e9aaf'; g.lineWidth = 2.4; g.strokeRect(50, 50, 108, 108);
    g.save(); g.beginPath(); g.rect(50, 50, 108, 9); g.rect(50, 149, 108, 9); g.clip();
    for (let i = 30; i < 180; i += 16) { g.fillStyle = AMBER; g.beginPath(); g.moveTo(i, 160); g.lineTo(i + 8, 160); g.lineTo(i + 118, 50); g.lineTo(i + 110, 50); g.fill(); }
    g.restore();
  } else if (space.type === 'parking') {
    const deck = g.createLinearGradient(0, 0, 160, 160);
    deck.addColorStop(0, '#23404a'); deck.addColorStop(1, '#1a2230');
    g.fillStyle = deck; g.fillRect(0, 0, 160, 160);
    g.fillStyle = '#2f6f78'; g.beginPath(); g.roundRect(16, 112, 128, 30, 12); g.fill();
    g.strokeStyle = 'rgba(200,235,235,.35)'; g.lineWidth = 1.6; for (const y of [121, 129]) { g.beginPath(); g.moveTo(26, y); for (let x = 26; x < 130; x += 16) g.quadraticCurveTo(x + 4, y - 4, x + 8, y), g.quadraticCurveTo(x + 12, y + 4, x + 16, y); g.stroke(); }
    for (let i = 0; i < 9; i += 1) { g.fillStyle = i % 2 ? '#ffe2ad' : AMBER; g.beginPath(); g.arc(16 + i * 16, 20 + Math.sin((i / 8) * Math.PI) * 10, 2.6, 0, 7); g.fill(); }
  } else {
    g.fillStyle = '#3a1a22'; g.fillRect(0, 0, 160, 160);
    g.fillStyle = '#4c222c'; for (let i = -160; i < 160; i += 32) { g.beginPath(); g.moveTo(i, 160); g.lineTo(i + 16, 160); g.lineTo(i + 176, 0); g.lineTo(i + 160, 0); g.fill(); }
    ring(57, 5, '#e0616f');
  }
  g.save();
  g.translate(space.type === 'jail' ? 104 : 80, space.type === 'jail' ? 104 : 80);
  g.rotate((-quarter * Math.PI) / 2);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = IVORY;
  const width = space.type === 'jail' ? 94 : 100;
  const rows = compact ? [space.code] : space.type === 'go' ? space.lines : [space.name];
  const size = fit(g, rows, compact ? 36 : 25, width, 800);
  const under = { go: `+${space.amount}`, parking: compact ? '' : 'Pause', gotojail: compact ? '' : 'ins Prüfamt', jail: '' }[space.type];
  rows.forEach((l, i) => g.fillText(l, 0, (i - (rows.length - 1) / 2) * size - (under ? size * 0.42 : 0)));
  if (under) { g.fillStyle = AMBER; fit(g, [under], compact ? 34 : 22, width, 700); g.fillText(under, 0, rows.length * size * 0.55 + 6); }
  g.restore();
  g.strokeStyle = '#0a0d13'; g.lineWidth = 2.4; g.strokeRect(0, 0, 160, 160);
}

/** Boden der Mitte, 800 × 800: Straßenraster der Innenstadt, Fluss, Platz für die Würfel, Schriftzug. */
export function paintCentre(g, { plaza }) {
  g.fillStyle = '#10151e'; g.fillRect(0, 0, 800, 800);
  g.fillStyle = '#1a212d';
  for (let i = 0; i < 9; i += 1) { g.fillRect(i * 98 + 2, 0, 13, 800); g.fillRect(0, i * 98 + 2, 800, 13); }
  for (let i = 0; i < 9; i += 1) for (let n = 0; n < 34; n += 1) {
    g.fillStyle = (i + n) % 3 ? 'rgba(246,190,104,.62)' : 'rgba(255,226,180,.85)';
    g.fillRect(i * 98 + 7.6, n * 24.5 + 6, 1.8, 3.4); g.fillRect(n * 24.5 + 6, i * 98 + 7.6, 3.4, 1.8);
  }
  const [px, py, r] = plaza;
  g.fillStyle = '#10151e'; g.beginPath(); g.roundRect(24, py - r - 14, 752, 800 - (py - r - 14) - 24, 18); g.fill();
  g.strokeStyle = '#3b4658'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#19202c'; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
  g.strokeStyle = AMBER; g.lineWidth = 2.6; g.stroke();
  g.strokeStyle = 'rgba(238,187,98,.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(px, py, r - 9, 0, 7); g.stroke();
  g.textBaseline = 'middle';
  g.fillStyle = IVORY; g.textAlign = 'center';
  fit(g, ['SKYLINE'], 62, 218, 800); g.fillText('SKYLINE', px - r - 128, py);
  g.fillStyle = AMBER; fit(g, ['TYCOON'], 62, 218, 800); g.fillText('TYCOON', px + r + 128, py);
}

/** Stadt bei Nacht von oben, kachelbar: Umgebung des Bretts. */
export function paintCity(g, w) {
  let seed = 9;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = '#10141b'; g.fillRect(0, 0, w, w);
  const n = 8; const c = w / n;
  for (let x = 0; x < n; x += 1) for (let y = 0; y < n; y += 1) {
    const park = rnd() < 0.09;
    const parts = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < parts; i += 1) for (let j = 0; j < parts; j += 1) {
      const s = (c - 16) / parts;
      const v = 21 + rnd() * 13;
      g.fillStyle = park ? '#0f1a18' : `rgb(${v | 0},${(v * 1.14) | 0},${(v * 1.42) | 0})`;
      g.fillRect(x * c + 9 + i * s, y * c + 9 + j * s, s - 3, s - 3);
      if (!park) for (let q = 0; q < 7; q += 1) if (rnd() < 0.5) { g.fillStyle = `rgba(255,${190 + rnd() * 40 | 0},${110 + rnd() * 70 | 0},${0.12 + rnd() * 0.4})`; g.fillRect(x * c + 12 + i * s + rnd() * (s - 10), y * c + 12 + j * s + rnd() * (s - 10), 2, 2); }
    }
  }
  for (let i = 0; i < n; i += 1) for (let k = 0; k < 64; k += 1) {
    const strong = i % 4 === 0;
    const at = ((k + 0.5) / 64) * w;
    for (const [x, y] of [[i * c + 3, at], [at, i * c + 3]]) {
      const glow = g.createRadialGradient(x, y, 0, x, y, strong ? 6 : 3.6);
      glow.addColorStop(0, strong ? 'rgba(255,206,130,.75)' : 'rgba(240,170,90,.42)'); glow.addColorStop(1, 'rgba(240,160,80,0)');
      g.fillStyle = glow; g.fillRect(x - 9, y - 9, 18, 18);
    }
  }
}

/** Schraffur für beliehene Felder, 100 × 160, mit Schloss. */
export function paintLoan(g) {
  g.fillStyle = 'rgba(9,12,18,.72)'; g.fillRect(0, 0, 100, 160);
  g.save(); g.beginPath(); g.rect(0, 0, 100, 160); g.clip();
  g.strokeStyle = 'rgba(224,97,111,.55)'; g.lineWidth = 4;
  for (let x = -160; x < 100; x += 22) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x + 160, 0); g.stroke(); }
  g.restore();
  g.fillStyle = '#0c1018'; g.beginPath(); g.arc(50, 104, 27, 0, 7); g.fill();
  g.strokeStyle = '#f08a96'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#f7d5d8'; g.beginPath(); g.roundRect(38, 101, 24, 18, 3); g.fill();
  g.strokeStyle = '#f7d5d8'; g.lineWidth = 4; g.beginPath(); g.arc(50, 100, 8, Math.PI, 0); g.stroke();
}

