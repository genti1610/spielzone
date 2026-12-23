// Mietkönig: alle gedruckten Flächen des Bretts als Canvas-Zeichnungen (Felder, Ecken, Mitte, Karten, Holz, Leinen).
// Maßeinheit beim Zeichnen: 100 = eine Feldbreite. Der Aufrufer skaliert den Kontext auf die gewünschte Schärfe.
import { SPACES, GROUPS, DECKS } from './data.js';

export const INK = '#17342a';
export const FIR = '#1d4a3a';
export const FIR_DARK = '#143629';
export const CREAM = '#f8eed6';
export const PAPER = '#fdf8ea';
export const GOLD = '#c9983a';
export const WINE = '#8a1f30';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const TEXT = '"Figtree", system-ui, sans-serif';

/** Kurzschreibweise für flache Druckgrafik, Mittelpunkt 0/0, Bildfläche etwa ±40 × ±28. */
function pen(g) {
  const path = (d) => new Path2D(d);
  return {
    f: (color, d) => { g.fillStyle = color; g.fill(path(d)); },
    s: (color, w, d) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(path(d)); },
    c: (color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); },
    e: (color, x, y, rx, ry, a = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); },
    r: (color, x, y, w, h, q = 0) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); },
    t: (color, text, x, y, size, a = 0) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `800 ${size}px ${DISPLAY}`; g.fillText(text, 0, 0); g.restore();
    },
    at: (x, y, a, fn) => { g.save(); g.translate(x, y); g.rotate(a); fn(); g.restore(); },
  };
}

const fir = (p, x, y, h, color) => {
  p.r(INK, x - 1.6, y - 5, 3.2, 6);
  p.f(color, `M${x} ${y - h}L${x + h * 0.24} ${y - h * 0.62}H${x + h * 0.13}L${x + h * 0.33} ${y - h * 0.33}H${x + h * 0.18}L${x + h * 0.42} ${y - 4}H${x - h * 0.42}L${x - h * 0.18} ${y - h * 0.33}H${x - h * 0.33}L${x - h * 0.13} ${y - h * 0.62}H${x - h * 0.24}Z`);
};
const waves = (p, y, color, w = 2.4) => p.s(color, w, `M-38 ${y}q5 -5 10 0t10 0t10 0t10 0t10 0t10 0t10 0t6 -1`);

/* Je Straße ein Bild zum Namen. c = Gruppenfarbe. */
const STREET_ART = {
  1(p, c) { // Hinterhof: Wäscheleine
    p.f(c, 'M-40 27V-20L-31 -27L-22 -20V27ZM22 27V-14L31 -22L40 -14V27Z');
    for (const [x, y] of [[-35, -13], [-29, -13], [-35, 0], [-29, 0], [27, -7], [33, -7], [27, 6], [33, 6]]) p.r(CREAM, x, y, 4, 7, 0.6);
    p.s(INK, 1.4, 'M-22 -13Q0 -5 22 -10');
    p.f(PAPER, 'M-15 -10L-10 -9Q-7 -6 -4 -8L1 -8L5 -1L1 2L-1 0V14H-13V-1L-16 1L-19 -4Z');
    p.s(INK, 1.3, 'M-15 -10L-10 -9Q-7 -6 -4 -8L1 -8L5 -1L1 2L-1 0V14H-13V-1L-16 1L-19 -4Z');
    p.f(WINE, 'M8 -7H14V4L19 7Q20 11 15 10L8 6Z');
    p.s(INK, 1.6, 'M-22 27H22');
  },
  3(p, c) { // Stiege
    p.f(c, 'M-38 27V19H-25V10H-12V1H1V-8H14V-17H38V27Z');
    p.s(INK, 1.8, 'M-38 19H-25V10H-12V1H1V-8H14V-17H38');
    p.s(INK, 2.4, 'M-32 5L20 -27H38');
    for (const [x, a, b] of [[-31, 5, 19], [-18, -4, 10], [-5, -12, 1], [8, -20, -8], [21, -27, -17], [33, -27, -17]]) p.s(INK, 1.5, `M${x} ${a}V${b}`);
    p.s(GOLD, 2, 'M-36 -14l5 4M-28 -20l3 6M-39 -5l6 1');
  },
  6(p, c) { // Möwe
    p.c(GOLD, 24, -14, 8);
    p.f(PAPER, 'M-38 -16Q-18 -24 -4 -2Q6 -24 36 -22Q18 -14 11 3Q8 12 -4 12L-15 17L-12 9Q-14 4 -12 0Q-20 -12 -38 -16Z');
    p.s(INK, 1.8, 'M-38 -16Q-18 -24 -4 -2Q6 -24 36 -22Q18 -14 11 3Q8 12 -4 12L-15 17L-12 9Q-14 4 -12 0Q-20 -12 -38 -16Z');
    p.f(INK, 'M-38 -16Q-31 -19 -25 -17L-29 -12ZM36 -22Q28 -23 23 -20L26 -16Z');
    p.f(GOLD, 'M11 3L20 6L9 8Z'); p.c(INK, 6, 3, 1.5);
    waves(p, 23, c, 3.4);
  },
  8(p, c) { // Hering
    for (const [y, x] of [[-11, -4], [11, 4]]) p.at(x, y, 0, () => {
      p.f(c, 'M-32 0Q-10 -15 16 -2L31 -10Q27 0 31 10L16 2Q-10 15 -32 0Z');
      p.s(INK, 1.8, 'M-32 0Q-10 -15 16 -2L31 -10Q27 0 31 10L16 2Q-10 15 -32 0ZM-18 -6Q-14 0 -18 6M-8 -3q4 3 0 6M0 -3q4 3 0 6M8 -2q3 2 0 4');
      p.c(INK, -24, -1, 1.7);
    });
  },
  9(p, c) { // Leuchtturm
    p.f('#f3d47c', 'M4 -19L40 -28V-7ZM-4 -19L-40 -28V-7Z');
    p.f(PAPER, 'M-6 -13H6L10 22H-10Z');
    p.f(WINE, 'M-6.6 -8H6.6L7.6 1H-7.6ZM-8.4 9H8.4L9.4 17H-9.4Z');
    p.s(INK, 1.7, 'M-6 -13H6L10 22H-10Z');
    p.r(GOLD, -4.5, -22, 9, 9, 1); p.f(INK, 'M-7 -21L0 -29L7 -21ZM-8 -14H8V-11.5H-8Z');
    waves(p, 24, c, 3.6);
  },
  11(p, c) { // Flieder
    p.s('#3f7a4c', 2.6, 'M0 28Q2 12 0 -2M0 20Q-12 18 -20 8M0 20Q12 18 20 8');
    p.f('#3f7a4c', 'M-2 24Q-28 26 -34 8Q-12 6 -2 24ZM2 24Q28 26 34 8Q12 6 2 24Z');
    const rows = [[-26, 1], [-21, 2], [-15.5, 3], [-9.5, 4], [-3.5, 4], [2.5, 3], [8, 2]];
    rows.forEach(([y, n], k) => { for (let i = 0; i < n; i += 1) p.c((i + k) % 2 ? c : '#a867b5', (i - (n - 1) / 2) * 7, y, 4.3); });
    rows.forEach(([y, n]) => { for (let i = 0; i < n; i += 1) p.c(PAPER, (i - (n - 1) / 2) * 7, y, 1.2); });
  },
  13(p, c) { // Konfetti
    p.f(c, 'M-36 27L-20 -3Q-6 4 -4 16Z'); p.s(INK, 1.8, 'M-36 27L-20 -3Q-6 4 -4 16Z');
    p.s(PAPER, 2.6, 'M-27 12L-18 20M-23 4L-11 15'); p.e(INK, -12, 6.5, 4, 12, -0.7);
    p.s(WINE, 2.6, 'M-6 0q8 -4 6 -12t9 -12'); p.s('#2b6ea8', 2.6, 'M0 10q9 3 13 -4t14 -4');
    const bits = [[14, -20, GOLD], [24, -12, c], [32, -22, '#2b6ea8'], [4, -10, '#2f8a56'], [20, 14, WINE], [33, 8, GOLD], [30, 21, c], [10, 22, '#2f8a56'], [-8, -22, GOLD], [-18, -14, '#2b6ea8'], [16, -3, GOLD]];
    bits.forEach(([x, y, col], i) => p.at(x, y, i, () => (i % 3 ? p.r(col, -2.6, -2, 5.2, 4) : p.c(col, 0, 0, 2.6))));
  },
  14(p, c) { // Tanzlinde
    p.f('#6b4326', 'M-4 27Q-2 12 -4 4H4Q2 12 4 27Z');
    for (const [x, y, r] of [[-17, -4, 12], [17, -4, 12], [0, -14, 15], [-10, -13, 11], [10, -13, 11], [0, 0, 11]]) p.c('#3d8450', x, y, r);
    p.s(GOLD, 1.6, 'M-28 0Q-14 11 0 2Q14 11 28 0');
    for (const [x, y] of [[-22, 5], [-12, 7], [-3, 4], [6, 5], [15, 7], [24, 4]]) p.c(c, x, y, 2.8);
    p.s(INK, 2, 'M-34 27H34'); p.r(c, -30, 20, 14, 3, 1); p.s(INK, 1.6, 'M-28 23V27M-18 23V27M18 23V27M28 23V27'); p.r(c, 16, 20, 14, 3, 1);
  },
  16(p, c) { // Brezel
    const d = 'M-9 20Q-6 6 6 -2Q22 -14 30 -4Q36 8 18 20Q0 27 -18 20Q-36 8 -30 -4Q-22 -14 -6 -2Q6 6 9 20';
    p.at(0, -3, 0, () => { p.s('#7a3f17', 11, d); p.s(c, 7.6, d); });
    for (const [x, y] of [[-25, -5], [-28, 5], [-18, 15], [-4, 20], [10, 19], [22, 13], [28, 2], [20, -8], [-14, -7]]) p.at(x, y, x, () => p.r(PAPER, -1.4, -1.4, 2.8, 2.8, 0.4));
  },
  18(p, c) { // Ziegelei
    p.f('#a8452b', 'M14 27L17 -20H27L30 27Z'); p.r(INK, 15, -23, 14, 4, 1);
    p.s('#b9ab92', 4, 'M22 -26q-8 -3 -14 0t-14 -2');
    for (let y = 0; y < 5; y += 1) for (let x = 0; x < 4 - (y > 3 ? 1 : 0); x += 1) p.r((x + y) % 3 ? c : '#b8522f', -38 + x * 12 + (y % 2) * 3, 19 - y * 8, 11, 7, 0.8);
    p.s(PAPER, 1.4, 'M16.5 -8H27.8M15.8 4H28.7M15 16H29.5'); p.s(INK, 2, 'M-40 27.5H38');
  },
  19(p, c) { // Biergarten
    p.s(INK, 5.5, 'M14 -8H22Q28 -8 28 -2V10Q28 16 22 16H14'); p.s(PAPER, 2.2, 'M14 -8H22Q28 -8 28 -2V10Q28 16 22 16H14');
    p.r(c, -18, -13, 33, 40, 4); p.s(INK, 2, 'M-18 -12V23Q-18 27 -14 27H11Q15 27 15 23V-12');
    p.s('#ffd58a', 3.4, 'M-10 -4V20M-1.5 -4V20M7 -4V20');
    for (const [x, y, r] of [[-14, -14, 7], [-5, -18, 8], [5, -17, 8], [12, -13, 6.5], [-1, -12, 7]]) p.c(PAPER, x, y, r);
    p.s(INK, 1.6, 'M-19 -9Q-24 -17 -15 -20Q-10 -28 -2 -25Q8 -29 12 -21Q21 -18 18 -10');
    p.f(PAPER, 'M-17 -10h7v9q-3.500 4 -7 0Z');
  },
  21(p, c) { // Kulisse
    p.r(FIR, -30, -20, 60, 42); p.c('#f3d47c', 8, -8, 7); p.f('#2c6c50', 'M-30 22V8L-14 -6L0 10L10 0L30 14V22Z');
    p.f(c, 'M-38 -24H38V-14Q30 -8 25 -14Q18 -8 12 -14Q6 -8 0 -14Q-6 -8 -12 -14Q-18 -8 -25 -14Q-30 -8 -38 -14Z');
    p.f(c, 'M-38 -20H-22Q-22 6 -32 23H-38ZM38 -20H22Q22 6 32 23H38Z');
    p.s(GOLD, 2, 'M-24 0L-37 5M24 0L37 5'); p.s('#8f1a1c', 1.6, 'M-32 -12Q-31 6 -36 20M32 -12Q31 6 36 20'); p.r('#6b4326', -40, 22, 80, 5, 1);
  },
  23(p, c) { // Pauke
    p.f(c, 'M-26 -4Q-26 20 0 24Q26 20 26 -4Z'); p.e(PAPER, 0, -4, 26, 8); p.s(INK, 1.8, 'M-26 -4Q-26 20 0 24Q26 20 26 -4');
    g0(p); p.s(GOLD, 2.2, 'M-19 3V13M-7 6V19M7 6V19M19 3V13'); p.s(INK, 2.6, 'M-10 22L-17 28M10 22L17 28');
    p.s('#6b4326', 2.8, 'M-34 -26L-8 -8M34 -27L10 -9'); p.c(WINE, -7, -8, 4.4); p.c(WINE, 9, -8.500, 4.4);
  },
  24(p, c) { // Premiere: Eintrittskarte
    p.at(0, 0, -0.18, () => {
      p.f(c, 'M-37 -17H37V-6Q30 0 37 6V17H-37V6Q-30 0 -37 -6Z'); p.s(INK, 1.8, 'M-37 -17H37V-6Q30 0 37 6V17H-37V6Q-30 0 -37 -6Z');
      p.s(PAPER, 1.5, 'M-26 -12H16V12H-26Z'); g1(p, -5, 0.5, 10, GOLD); for (let y = -13; y < 16; y += 6) p.r(PAPER, 23, y, 1.8, 3);
    });
  },
  26(p, c) { // Zitrone
    p.at(-6, 2, -0.35, () => { p.f(c, 'M-29 0Q-24 -17 -2 -17Q16 -17 22 -5Q28 -3 28 0Q28 3 22 5Q16 17 -2 17Q-24 17 -29 0Z'); p.s(INK, 1.8, 'M-29 0Q-24 -17 -2 -17Q16 -17 22 -5Q28 -3 28 0Q28 3 22 5Q16 17 -2 17Q-24 17 -29 0Z'); p.s('#fff3b0', 2.6, 'M-18 -6Q-12 -12 -2 -12'); });
    p.f('#3d8450', 'M16 -10Q18 -28 38 -26Q36 -10 16 -10Z'); p.s(INK, 1.4, 'M17 -11L33 -22');
    p.c(PAPER, 24, 14, 13); p.c(c, 24, 14, 11.500); for (let i = 0; i < 4; i += 1) p.at(24, 14, (i * Math.PI) / 4, () => p.s(PAPER, 1.6, 'M-11 0H11'));
    p.at(24, 14, 0, () => p.s(INK, 1.6, 'M13 0A13 13 0 1 1 12.990 -.1'));
  },
  27(p, c) { // Safrankrokus
    p.s('#3d8450', 2.8, 'M0 28V8M-2 28Q-18 18 -24 -2M2 28Q18 18 24 -2');
    p.f('#8a5fb0', 'M0 12Q-26 6 -22 -20Q-8 -14 0 0Q8 -14 22 -20Q26 6 0 12Z'); p.f('#a57cc7', 'M0 12Q-15 -6 0 -28Q15 -6 0 12Z');
    p.s(INK, 1.5, 'M0 12Q-26 6 -22 -20Q-8 -14 0 0Q8 -14 22 -20Q26 6 0 12Z');
    p.s('#d2491d', 2.6, 'M0 6V-14M0 2L-7 -12M0 2L7 -12'); p.c(c, 0, -15, 2.8); p.c(c, -7.500, -13, 2.6); p.c(c, 7.500, -13, 2.6);
    for (const x of [-33, 32]) p.f(c, `M${x - 6} 27Q${x} 14 ${x + 6} 27Z`);
  },
  29(p, c) { // Honig
    p.r(c, -20, -13, 34, 40, 7); p.s(INK, 1.9, 'M-13 -13H7Q14 -13 14 -6V20Q14 27 7 27H-13Q-20 27 -20 20V-6Q-20 -13 -13 -13Z');
    p.r(WINE, -19, -22, 32, 8, 2); p.r(PAPER, -15, -2, 24, 17, 2);
    p.f(GOLD, 'M-3 0L3 3.500V10L-3 13L-9 10V3.500Z'); p.at(26, -8, 0.4, () => { p.s('#6b4326', 3, 'M0 -18V4'); p.e(GOLD, 0, 9, 6, 8); p.s('#6b4326', 1.4, 'M-6 6H6M-6 10H6M-4 14H4'); });
    p.s(c, 3, 'M22 7V20');
  },
  31(p, c) { fir(p, -25, 25, 36, '#2a7a4b'); fir(p, 25, 25, 40, '#2a7a4b'); fir(p, 0, 27, 53, c); p.s(INK, 2, 'M-40 27.500H40'); },
  32(p, c) { // Golf
    p.f(c, 'M-40 27Q-24 8 6 12Q28 14 40 27Z'); p.e(INK, 8, 18, 6, 2.2); p.s(INK, 2, 'M8 18V-27'); p.f(WINE, 'M8 -27L34 -19L8 -10Z');
    p.c(PAPER, -16, 15, 4.600); p.s(INK, 1.4, 'M-11.400 15A4.600 4.600 0 1 1 -11.410 14.900'); p.s(GOLD, 1.8, 'M-14 5Q-8 -8 2 -2');
  },
  34(p, c) { // Villa
    p.f(c, 'M-40 27Q0 -2 40 27Z'); p.r(PAPER, -19, -10, 38, 22); p.s(INK, 1.700, 'M-19 -10H19V12H-19Z'); p.f(WINE, 'M-24 -9L-13 -21H13L24 -9Z');
    p.r(PAPER, -6, -17, 12, 29); p.f(WINE, 'M-9 -16L0 -27L9 -16Z'); p.r(INK, -2.500, 3, 5, 9, 2);
    for (const x of [-15, -10.500, 8, 12.500]) p.r(INK, x, -5, 3, 7, 0.500); p.r(GOLD, -2.200, -10, 4.400, 6, 1); p.s(PAPER, 3, 'M0 13Q10 19 -4 27'); fir(p, -28, 20, 18, FIR); fir(p, 28, 20, 18, FIR);
  },
  37(p, c) { // Champagner am Ufer
    for (const [x, a] of [[-12, -0.16], [12, 0.16]]) p.at(x, 0, a, () => {
      p.f(PAPER, 'M-7 -25H7L5.500 -3Q4 5 0 5Q-4 5 -5.500 -3Z'); p.f('#f0c65a', 'M-6.400 -15H6.400L5.500 -3Q4 5 0 5Q-4 5 -5.500 -3Z');
      p.s(INK, 1.700, 'M-7 -25H7L5.500 -3Q4 5 0 5Q-4 5 -5.500 -3ZM0 5V17M-6 18H6'); p.c(PAPER, -1, -8, 1.100); p.c(PAPER, 2, -12, 1.100); p.c(PAPER, 0, -2, 1.100);
    });
    p.s(GOLD, 1.900, 'M0 -21V-28M-5 -20L-8 -25M5 -20L8 -25'); waves(p, 25, c, 3.800);
  },
  39(p, c) { // Goldknopf
    p.c(c, 0, 0, 28); p.c('#a87a22', 0, 1, 23.500); p.c('#e8bd55', 0, 0, 23); p.at(0, 0, 0, () => p.s('#a87a22', 1.800, 'M17.500 0A17.500 17.500 0 1 1 17.490 -.1'));
    for (const [x, y] of [[-5.500, -5.500], [5.500, -5.500], [-5.500, 5.500], [5.500, 5.500]]) p.c(INK, x, y, 3); p.s(PAPER, 1.800, 'M-5.500 -5.500L5.500 5.500M5.500 -5.500L-5.500 5.500');
    p.s(PAPER, 2.400, 'M-18 -9Q-13 -18 -4 -20');
  },
};
const g0 = (p) => p.at(0, -4, 0, () => p.s(INK, 1.8, 'M26 0A26 8 0 1 1 25.99 -.1'));
function g1(p, x, y, r, color) {
  const d = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(2)} ${(y + Math.sin(a) * q).toFixed(2)}`; }).join('');
  p.f(color, `${d}Z`);
}

const wheels = (p, list, y, r) => list.forEach((x) => { p.c(INK, x, y, r); p.c(GOLD, x, y, r * 0.4); });
const STATION_ART = {
  5(p) { // Hafenbahn: Dampflok
    p.c('#cfc4aa', -22, -25, 5); p.c('#cfc4aa', -12, -28, 6.500); p.c('#cfc4aa', 1, -27, 4.500);
    p.f(INK, 'M-31 -18H-21L-23 -4H-29Z'); p.r(FIR, -35, -6, 46, 19, 7); p.r(WINE, 8, -20, 26, 33, 2); p.r(INK, 5, -24, 32, 5, 1.500); p.r(CREAM, 14, -14, 13, 11, 1);
    p.f(GOLD, 'M-10 -6Q-10 -14 -4 -14Q2 -14 2 -6Z'); p.s(GOLD, 1.800, 'M-20 -6V13M-4 -6V13'); p.f(INK, 'M-35 13L-41 21H-33V13Z'); p.r(INK, -35, 12, 70, 4); wheels(p, [-26, -10], 19, 7); wheels(p, [16, 29], 20, 6); p.s(INK, 2, 'M-42 27H40');
  },
  15(p) { // Bergbahn: Zahnradwagen am Hang
    p.f('#c8bfa4', 'M-42 27L-18 -22L-4 0L8 -16L42 27Z'); p.f(PAPER, 'M-18 -22L-24 -10L-18 -13L-13 -9L-11 -11ZM8 -16L3 -9L9 -10L14 -8Z');
    p.at(2, 9, -0.300, () => { p.r(WINE, -25, -13, 50, 20, 4); p.r(CREAM, -21, -9, 10, 8, 1); p.r(CREAM, -8, -9, 10, 8, 1); p.r(CREAM, 5, -9, 15, 8, 1); p.r(GOLD, -25, 2, 50, 2.400); wheels(p, [-15, 15], 9, 4.500); p.s(INK, 2.200, 'M-37 14H38'); for (let x = -36; x < 36; x += 5) p.r(INK, x, 14, 2.200, 3); });
  },
  25(p) { // Zoobahn: Straßenbahn mit Giraffe
    p.s('#d99a2b', 6, 'M22 -4V-22'); p.e('#d99a2b', 18, -24, 7, 4, 0.200); p.s('#7a4a16', 1.800, 'M22 -27V-31M25 -26V-30'); p.c(INK, 16, -25, 1.100); p.c('#7a4a16', 22, -16, 1.600); p.c('#7a4a16', 23, -9, 1.600);
    p.r(FIR, -36, -9, 72, 28, 5); p.r(GOLD, -36, 7, 72, 3); for (const x of [-31, -17, -3]) p.r(CREAM, x, -5, 11, 10, 1.200); p.r(INK, 12, -5, 20, 10, 1.200); p.s(INK, 2, 'M-22 -9L-14 -20L-6 -9M-26 -21H-2'); p.c('#f3d47c', -33, 13, 2.200); wheels(p, [-22, -8, 10, 24], 21, 5); p.s(INK, 2, 'M-42 27H42');
  },
  35(p) { // Fernbahn: Schnellzug
    p.f(PAPER, 'M-42 14Q-36 -4 -12 -12Q-4 -15 6 -15H39Q42 -15 42 -12V15Q42 18 39 18H-34Q-42 18 -42 14Z'); p.s(INK, 1.900, 'M39 -15H6Q-4 -15 -12 -12Q-36 -4 -42 14Q-42 18 -34 18H39Q42 18 42 15V-12Q42 -15 39 -15Z'); p.f(INK, 'M-27 -2Q-18 -9 -7 -11V-2Z'); for (const x of [1, 14, 27]) p.r(INK, x, -9, 10, 8, 1.500); p.f(WINE, 'M-40 8H41V12H-41Z'); p.c(GOLD, -35, 5, 2); wheels(p, [-18, -6, 20, 32], 21, 4.600); p.s(INK, 2, 'M-42 26H42'); p.s(GOLD, 2, 'M-24 -20H-4M-36 -14H-24M-10 -25H16');
  },
};
const UTILITY_ART = {
  12(p) {
    p.s(GOLD, 2.800, 'M-29 -4H-37M29 -4H37M-23 -20L-29 -25M23 -20L29 -25M-24 12L-30 16M24 12L30 16'); p.f('#f6cf5e', 'M-10 12Q-10 6 -15 1A20 20 0 1 1 15 1Q10 6 10 12Z'); p.s(INK, 2.200, 'M-10 12Q-10 6 -15 1A20 20 0 1 1 15 1Q10 6 10 12Z');
    p.r(INK, -9, 14, 18, 4, 1.500); p.r(INK, -8, 19.500, 16, 4, 1.500); p.r(INK, -5, 25, 10, 3, 1.500); p.f(WINE, 'M4 -23L-9 -5H-1L-5 9L9 -10H1Z');
  },
  28(p) {
    p.f('#7f8f95', 'M-36 -8H-2V-16H-8V-20H20V-16H14V-8Q30 -8 30 8V10H18V8Q18 4 12 4H-36Z'); p.s(INK, 2, 'M-36 -8H-2V-16H-8V-20H20V-16H14V-8Q30 -8 30 8V10H18V8Q18 4 12 4H-36Z'); p.r(WINE, -12, -26, 36, 6, 3); p.r(INK, -40, -11, 6, 18, 1.500);
    p.f('#3a86b8', 'M24 13Q32 22 24 27Q16 22 24 13Z'); p.f('#3a86b8', 'M4 14Q10 21 4 25Q-2 21 4 14Z'); p.s('#3a86b8', 2.600, 'M-34 20q6 -5 12 0t12 0');
  },
};
const TAX_ART = {
  4(p) { // Bescheid und Münzen
    p.at(-9, -1, -0.120, () => { p.r(PAPER, -20, -27, 38, 52, 1.500); p.s(INK, 1.800, 'M-20 -27H18V25H-20Z'); p.s('#8d8470', 2.200, 'M-14 -5H12M-14 2H12M-14 9H4'); p.t(WINE, '%', -1, -15, 17); });
    for (let i = 0; i < 4; i += 1) { p.e('#8f6a1c', 22, 22 - i * 6, 13, 5); p.e('#e8bd55', 22, 20.500 - i * 6, 13, 5); }
  },
  38(p) { // Ring
    p.s(INK, 9, 'M17 10A17 17 0 1 1 16.990 9.900'); p.s('#e8bd55', 5.600, 'M17 10A17 17 0 1 1 16.990 9.900'); p.f('#bfe3ea', 'M-13 -19L-7 -27H7L13 -19L0 -5Z'); p.s(INK, 1.800, 'M-13 -19L-7 -27H7L13 -19L0 -5ZM-13 -19H13M-5 -19L0 -5L5 -19'); p.s(GOLD, 2.200, 'M-22 -22L-27 -26M22 -22L27 -26M-24 -12H-31M24 -12H31');
  },
};
function deckArt(p, deck, light = false) {
  if (deck === 'chance') {
    p.f(light ? GOLD : WINE, 'M-17 -6Q-17 -27 1 -27Q19 -27 19 -11Q19 -1 10 4Q5 7 5 12H-6Q-6 2 1 -2Q8 -6 8 -11Q8 -17 1 -17Q-6 -17 -6 -6Z');
    p.f(GOLD, 'M-9 27L-10 17L-5 20.500L0 15L5 20.500L9 17L8 27Z');
    p.s(light ? CREAM : INK, 2.200, 'M-27 -18l-6 -4M-29 -6h-7M-26 6l-6 4M28 -18l6 -4M30 -6h7M27 6l6 4');
  } else {
    const body = light ? '#e9b9a6' : '#d98d84';
    const line = light ? FIR_DARK : INK;
    p.r(line, -17, 14, 8, 12, 2); p.r(line, 8, 14, 8, 12, 2); p.e(body, 0, 3, 27, 18); p.f(body, 'M-24 -8L-28 -20L-13 -14Z'); p.e(body, -27, 4, 6, 7); p.s(line, 1.900, 'M-21 -9.500L-28 -20L-13 -13.500M27 0q8 -4 5 -10'); p.c(line, -29, 3, 1.300); p.c(line, -26, 6, 1.300); p.c(line, -17, -3, 2); p.r(line, -5, -14, 13, 2.800, 1.400);
    p.at(2, 3, 0, () => p.s(line, 1.900, 'M27 0A27 18 0 0 0 -20 -12.500M-24 8A27 18 0 0 0 27 0'));
    p.c('#8f6a1c', 2, -21.500, 6.500); p.c('#f0c65a', 1.500, -22, 6);
  }
}

/** Bild eines Feldes in eine Fläche (Mitte x/y, Breite w). Auch für Urkunden der Oberfläche nutzbar. */
export function drawSpacePicture(g, space, x, y, w) {
  g.save();
  g.translate(x, y);
  g.scale(w / 84, w / 84);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const p = pen(g);
  if (space.type === 'street') STREET_ART[space.i]?.(p, GROUPS[space.group].color);
  else if (space.type === 'station') STATION_ART[space.i]?.(p);
  else if (space.type === 'utility') UTILITY_ART[space.i]?.(p);
  else if (space.type === 'tax') TAX_ART[space.i]?.(p);
  else if (space.type === 'chance' || space.type === 'chest') deckArt(p, space.type);
  g.restore();
}

/* ---- Text ---- */

const SPLIT = /^(.+?)(gasse|stiege|stieg|weg|straße|platz|chaussee|ring|hügel|ufer|allee|markt|bahnhof|steuer|kasse|raschung)$/;
export function splitName(name) {
  if (name.includes(' ')) return name.split(' ');
  const m = SPLIT.exec(name);
  return m && m[1].length > 2 ? [`${m[1]}-`, m[2]] : [name];
}
function fitFont(g, lines, max, width, weight = 700, family = DISPLAY) {
  g.font = `${weight} ${max}px ${family}`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  const size = widest > width ? (max * width) / widest : max;
  g.font = `${weight} ${size}px ${family}`;
  return size;
}
function lines(g, list, x, y, gap) {
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  list.forEach((l, i) => g.fillText(l, x, y + i * gap));
}

const money = (n) => `${n} M`;

/* ---- Felder ---- */

/** Ein Feld, 100 × 160, Innenkante oben. */
export function paintSpace(g, space) {
  g.save();
  g.fillStyle = CREAM;
  g.fillRect(0, 0, 100, 160);
  const street = space.type === 'street';
  if (street) {
    g.fillStyle = GROUPS[space.group].color;
    g.fillRect(0, 0, 100, 34);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(0, 0, 100, 3);
    g.fillStyle = INK;
    g.fillRect(0, 34, 100, 1.8);
  }
  g.fillStyle = INK;
  const name = splitName(space.name);
  fitFont(g, name, 17, 91);
  const top = street ? 52 : 21;
  lines(g, name, 50, name.length > 1 ? top : top + 8, 16);
  drawSpacePicture(g, space, 50, street ? 103 : 88, street ? 74 : 84);
  if (space.price || space.amount) {
    const label = space.type === 'tax' ? `Zahle ${money(space.amount)}` : money(space.price);
    fitFont(g, [label], 17, 88, 800);
    g.fillStyle = space.type === 'tax' ? WINE : INK;
    lines(g, [label], 50, 151, 0);
  }
  g.restore();
}

/** Seite s (0 unten, 1 links, 2 oben, 3 rechts): neun Felder nebeneinander, von außen gelesen. 900 × 160. */
export function paintStrip(g, s) {
  for (let k = 0; k < 9; k += 1) {
    g.save();
    g.translate(k * 100, 0);
    g.beginPath();
    g.rect(0, 0, 100, 160);
    g.clip();
    paintSpace(g, SPACES[s * 10 + 9 - k]);
    g.restore();
  }
  g.fillStyle = INK;
  for (let k = 0; k <= 9; k += 1) g.fillRect(k * 100 - 0.9, 0, 1.8, 160);
  g.fillRect(0, 0, 900, 1.2);
  g.fillRect(0, 158.8, 900, 1.2);
}

/** Rückseite eines beliehenen Feldes, 100 × 160. */
export function paintMortgage(g, space) {
  const color = space.group ? GROUPS[space.group].color : '#888';
  g.save();
  g.fillStyle = '#6f675c';
  g.fillRect(0, 0, 100, 160);
  g.beginPath();
  g.rect(0, 0, 100, 160);
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,.07)';
  g.lineWidth = 5;
  for (let x = -160; x < 100; x += 14) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x + 160, 0); g.stroke(); }
  g.fillStyle = color;
  g.fillRect(6, 6, 88, 9);
  g.strokeStyle = 'rgba(255,246,222,.75)';
  g.lineWidth = 1.6;
  g.strokeRect(6, 6, 88, 148);
  g.fillStyle = '#fff6de';
  const name = splitName(space.name);
  fitFont(g, name, 15.5, 82);
  lines(g, name, 50, name.length > 1 ? 34 : 41, 15);
  // Schloss
  g.save();
  g.translate(50, 86);
  g.strokeStyle = '#f0c65a';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, -10, 12, Math.PI, 0);
  g.moveTo(-12, -10); g.lineTo(-12, 0);
  g.moveTo(12, -10); g.lineTo(12, 0);
  g.stroke();
  g.fillStyle = '#f0c65a';
  g.beginPath(); g.roundRect(-20, -2, 40, 28, 4); g.fill();
  g.fillStyle = '#4a4339';
  g.beginPath(); g.arc(0, 9, 4.5, 0, Math.PI * 2); g.fill();
  g.fillRect(-1.8, 10, 3.6, 10);
  g.restore();
  g.fillStyle = '#fff6de';
  fitFont(g, ['Beliehen'], 17, 84, 800);
  lines(g, ['Beliehen'], 50, 132, 0);
  fitFont(g, [money(space.mortgage)], 14, 84, 700);
  lines(g, [money(space.mortgage)], 50, 148, 0);
  g.restore();
}

/* ---- Ecken, 160 × 160, aufrecht für die Leserichtung der unteren bzw. oberen Kante ---- */

export function paintCorner(g, index) {
  const p = pen(g);
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = CREAM;
  g.fillRect(0, 0, 160, 160);
  if (index === 0) {
    g.fillStyle = WINE;
    fitFont(g, ['LOS'], 66, 140, 800);
    lines(g, ['LOS'], 80, 62, 0);
    p.f(GOLD, 'M14 95L46 71V85H146V105H46V119Z');
    p.s(INK, 2.2, 'M14 95L46 71V85H146V105H46V119Z');
    for (const x of [66, 88, 110, 132]) p.f(PAPER, `M${x} 89L${x - 8} 95L${x} 101Z`);
    g.fillStyle = INK;
    fitFont(g, ['Kassiere 200 M'], 17, 140);
    lines(g, ['Kassiere 200 M', 'im Vorbeigehen'], 80, 136, 16);
  } else if (index === 10) {
    // Zelle: innere Ecke (oben rechts), Besucherweg unten und links.
    g.fillStyle = '#e7d3a4';
    g.fillRect(0, 0, 160, 160);
    p.r('#c96f2c', 52, 0, 108, 108);
    g.strokeStyle = 'rgba(94,42,14,.45)';
    g.lineWidth = 1.4;
    for (let y = 0; y <= 108; y += 12) { g.beginPath(); g.moveTo(52, y); g.lineTo(160, y); for (let x = 52 + ((y / 12) % 2) * 12; x < 160 && y < 108; x += 24) { g.moveTo(x, y); g.lineTo(x, y + 12); } g.stroke(); }
    p.r('#2b2723', 70, 26, 72, 58, 4);
    p.f('#f3d47c', 'M118 40a11 11 0 1 0 8 18a14 14 0 0 1 -8 -18Z');
    for (const x of [80, 93, 106, 119, 132]) p.r('#b9b5ab', x - 2.4, 26, 4.8, 58);
    p.s('#efe3c5', 3.4, 'M70 26H142V84H70Z');
    g.fillStyle = '#fff6de';
    fitFont(g, ['Im Gefängnis'], 16, 98, 800);
    lines(g, ['Im Gefängnis'], 106, 18, 0);
    fitFont(g, ['Sitz es aus'], 13, 98, 700);
    lines(g, ['Sitz es aus'], 106, 100, 0);
    p.s(INK, 2.2, 'M52 0V108H160');
    g.fillStyle = INK;
    fitFont(g, ['Nur zu Besuch'], 19, 118, 800);
    lines(g, ['Nur zu Besuch'], 95, 140, 0);
    g.save(); g.translate(33, 62); g.rotate(-Math.PI / 2); fitFont(g, ['zu Besuch'], 19, 100, 800); lines(g, ['zu Besuch'], 0, 0, 0); g.restore();
  } else if (index === 20) {
    g.fillStyle = INK;
    fitFont(g, ['Frei Parken'], 25, 144, 800);
    lines(g, ['Frei Parken'], 80, 29, 0);
    p.r('#7fae7d', 0, 112, 160, 48); p.r('#59594f', 0, 122, 160, 26); for (const x of [6, 46, 86, 126]) p.r(CREAM, x, 134, 24, 2.6);
    p.r(INK, 131, 58, 4, 56); p.r('#2463a8', 118, 42, 30, 30, 4); p.t('#ffffff', 'P', 133, 58, 25);
    p.f(WINE, 'M12 122Q10 104 22 101L34 98Q43 78 58 78H76Q88 78 97 98Q113 99 114 112V122Z'); p.s(INK, 2.2, 'M12 122Q10 104 22 101L34 98Q43 78 58 78H76Q88 78 97 98Q113 99 114 112V122Z');
    p.f('#dcecec', 'M42 98Q48 85 58 85H63V98ZM68 85H75Q83 86 89 98H68Z'); p.c('#f3d47c', 17, 108, 3.4); p.r(GOLD, 70, 104, 10, 2.6, 1);
    for (const x of [35, 92]) { p.c(INK, x, 122, 11); p.c('#d9d3c2', x, 122, 5); }
  } else {
    g.fillStyle = WINE;
    fitFont(g, ['Ab ins', 'Gefängnis'], 25, 144, 800);
    lines(g, ['Ab ins', 'Gefängnis'], 80, 28, 25);
    // Blaulicht und Handschellen
    p.s('#6fa6d8', 4, 'M80 62V68M50 72L55 77M110 72L105 77M38 92H45M122 92H115');
    p.f('#2463a8', 'M58 104V93Q58 74 80 74Q102 74 102 93V104Z'); p.s(INK, 2.2, 'M58 104V93Q58 74 80 74Q102 74 102 93V104Z'); p.f('#a9cbea', 'M65 98V92Q66 82 76 81Q71 88 71 98Z'); p.r(INK, 51, 104, 58, 8, 2);
    for (const x of [54, 106]) p.at(x, 135, 0, () => { p.s(INK, 8, 'M15 0A15 15 0 1 1 14.99 -.1'); p.s('#aeb0ae', 4.4, 'M15 0A15 15 0 1 1 14.99 -.1'); });
    p.s(INK, 6, 'M70 135H90'); p.s(GOLD, 2.6, 'M70 135H90');
  }
  p.s(INK, 1.8, 'M0.9 0.9H159.1V159.1H0.9Z');
  g.restore();
}

/* ---- Mitte: 900 × 900 ---- */

export function paintCentre(g) {
  const p = pen(g);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = FIR;
  g.fillRect(0, 0, 900, 900);
  // Stadtplan, Ton in Ton: Häuserblöcke zwischen schrägen Straßen, Fluss, Parks
  g.save();
  g.translate(450, 450);
  g.rotate(-0.32);
  for (let x = -700; x < 700;) {
    const w = 46 + rnd() * 62;
    for (let y = -700; y < 700;) {
      const h = 36 + rnd() * 66;
      const park = rnd() < 0.1;
      g.fillStyle = park ? '#2a6149' : '#235342';
      g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
      if (park) { g.fillStyle = '#35725a'; for (let k = 0; k < 6; k += 1) { g.beginPath(); g.arc(x + 9 + rnd() * (w - 18), y + 9 + rnd() * (h - 18), 5, 0, 7); g.fill(); } }
      else { g.fillStyle = '#1b4536'; g.fillRect(x + w * 0.28, y + h * 0.3, w * 0.44, h * 0.4); }
      y += h + 9;
    }
    x += w + (rnd() < 0.2 ? 18 : 9);
  }
  p.s(FIR, 58, 'M-740 210C-420 60 -260 330 0 190S420 -60 760 80'); p.s('#2c6a66', 44, 'M-740 210C-420 60 -260 330 0 190S420 -60 760 80');
  p.s('#3a7b75', 2.5, 'M-740 200C-420 50 -260 320 0 180S420 -70 760 70'); p.s('#235342', 12, 'M-250 160L-270 320M190 40L230 200');
  g.restore();
  // Abdunklung hinter Schrift und Spielflächen
  const shade = g.createRadialGradient(450, 400, 80, 450, 400, 520);
  shade.addColorStop(0, 'rgba(18,48,37,.9)'); shade.addColorStop(0.55, 'rgba(18,48,37,.55)'); shade.addColorStop(1, 'rgba(18,48,37,0)');
  g.fillStyle = shade; g.fillRect(0, 0, 900, 900);
  // Zierrahmen
  g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(26, 26, 848, 848); g.lineWidth = 1.4; g.strokeRect(36, 36, 828, 828);
  for (const [x, y] of [[31, 31], [869, 31], [31, 869], [869, 869]]) { p.at(x, y, Math.PI / 4, () => { p.r(FIR, -17, -17, 34, 34); p.s(GOLD, 3, 'M-13 -13H13V13H-13Z'); p.r(WINE, -8, -8, 16, 16); }); }

  // Häuserzeile, in der Mitte das gekrönte Haus
  const house = (x, w, h, wall, roof, kind) => {
    const y = 352;
    const dark = wall === CREAM ? INK : CREAM;
    p.r(wall, x, y - h, w, h);
    if (kind === 0) p.f(roof, `M${x - 4} ${y - h}L${x + w / 2} ${y - h - w * 0.55}L${x + w + 4} ${y - h}Z`);
    else if (kind === 1) p.f(roof, `M${x - 3} ${y - h}L${x + 7} ${y - h - 20}H${x + w - 7}L${x + w + 3} ${y - h}Z`);
    else { let d = `M${x} ${y - h}`; for (let i = 0; i < 3; i += 1) d += `v${-9}h${w / 7}`; d += `h${w / 7}`; for (let i = 0; i < 3; i += 1) d += `h${w / 7}v9`; p.f(roof, `${d}Z`); }
    const cols = w > 62 ? 3 : 2;
    for (let r = y - h + 13; r < y - 34; r += 25) for (let c = 0; c < cols; c += 1) p.r(dark, x + (w / cols) * (c + 0.5) - 5, r, 10, 15, 1.5);
    p.r(dark, x + w / 2 - 6, y - 23, 12, 23, 2);
  };
  const row = [[92, 58, 86, WINE, '#5e1220', 0], [152, 66, 118, CREAM, GOLD, 1], [220, 52, 94, '#d9a441', WINE, 2], [274, 68, 136, '#a63a3f', CREAM, 0], [344, 48, 104, CREAM, WINE, 1], [508, 48, 104, '#d9a441', WINE, 1], [558, 68, 136, CREAM, WINE, 0], [628, 52, 94, WINE, GOLD, 2], [682, 66, 118, '#d9a441', '#5e1220', 1], [750, 58, 86, CREAM, WINE, 0]];
  row.forEach((r) => house(...r));
  p.r(CREAM, 396, 176, 108, 176); p.r(GOLD, 390, 168, 120, 10, 2);
  for (const y of [194, 232]) for (const x of [408, 443, 478]) p.r(INK, x, y, 14, 24, 2);
  for (const x of [408, 478]) p.r(INK, x, 274, 14, 24, 2);
  p.f(WINE, 'M431 352V300Q431 282 450 282Q469 282 469 300V352Z'); p.c(GOLD, 462, 322, 2.6);
  p.f(GOLD, 'M388 166L374 84L416 122L450 62L484 122L526 84L512 166Z'); p.f('#e8bd55', 'M396 152L387 104L419 134L450 82L481 134L513 104L504 152Z'); p.r(WINE, 389, 150, 122, 13, 2);
  for (const [x, y] of [[374, 80], [450, 57], [526, 80]]) { p.c(CREAM, x, y, 9); p.c(WINE, x, y, 5); }
  for (const x of [410, 450, 490]) p.at(x, 156.500, Math.PI / 4, () => p.r('#e8bd55', -4, -4, 8, 8));
  p.r(GOLD, 74, 352, 752, 4);

  // Schriftzug
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `800 158px ${DISPLAY}`;
  const size = Math.min(158, (158 * 752) / g.measureText('Mietkönig').width);
  g.font = `800 ${size}px ${DISPLAY}`;
  g.fillStyle = WINE;
  g.strokeStyle = WINE; g.lineWidth = 15; g.strokeText('Mietkönig', 450, 504); g.fillText('Mietkönig', 450, 511);
  g.lineWidth = 15; g.strokeText('Mietkönig', 450, 510);
  g.fillStyle = CREAM; g.fillText('Mietkönig', 450, 500);

  // Würfelteller und Kartenplätze
  p.c(GOLD, 450, 705, 141); p.c(FIR_DARK, 450, 705, 138); p.c(GOLD, 450, 705, 130); p.c('#1a4335', 450, 705, 128.500);
  for (let i = 0; i < 24; i += 1) p.at(450, 705, (i / 24) * Math.PI * 2, () => p.r(GOLD, -1.200, 133, 2.400, 5));
  for (const [x, deck] of [[155, 'chance'], [745, 'chest']]) {
    g.strokeStyle = GOLD; g.lineWidth = 2.4; g.setLineDash([9, 7]); g.beginPath(); g.roundRect(x - 98, 705 - 68, 196, 136, 10); g.stroke(); g.setLineDash([]);
    g.fillStyle = CREAM; g.font = `700 25px ${DISPLAY}`; g.fillText(DECKS[deck].name, x, 807);
  }
  g.restore();
}

/* ---- Karten: 176 × 116 ---- */

export function paintCardBack(g, deck) {
  const chance = deck === 'chance';
  g.fillStyle = PAPER; g.fillRect(0, 0, 176, 116);
  g.fillStyle = chance ? WINE : '#2a6a5c'; g.beginPath(); g.roundRect(6, 6, 164, 104, 6); g.fill();
  g.save();
  g.beginPath(); g.roundRect(6, 6, 164, 104, 6); g.clip();
  g.strokeStyle = 'rgba(255,240,205,.13)'; g.lineWidth = 2;
  for (let x = -110; x < 176; x += 12) { g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 104, 6); g.moveTo(x + 104, 110); g.lineTo(x, 6); g.stroke(); }
  g.restore();
  g.strokeStyle = GOLD; g.lineWidth = 1.6; g.beginPath(); g.roundRect(11, 11, 154, 94, 4); g.stroke();
  g.fillStyle = chance ? '#6f1626' : '#205448'; g.beginPath(); g.arc(88, 58, 41, 0, 7); g.fill(); g.stroke();
  g.save(); g.translate(88, 58); g.scale(0.98, 0.98); g.lineCap = 'round'; g.lineJoin = 'round'; deckArt(pen(g), deck, true); g.restore();
}

export function paintCardFace(g, deck, text) {
  const color = deck === 'chance' ? WINE : '#2a6a5c';
  g.fillStyle = PAPER; g.fillRect(0, 0, 176, 116);
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); g.roundRect(6, 6, 164, 104, 5); g.stroke();
  g.fillStyle = color; g.fillRect(6, 6, 164, 22);
  g.fillStyle = PAPER; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `800 14px ${DISPLAY}`; g.fillText(DECKS[deck]?.name ?? '', 88, 22);
  let rows = [];
  let size = 12.5;
  for (; size > 6; size -= 0.5) {
    g.font = `600 ${size}px ${TEXT}`;
    rows = [''];
    for (const word of String(text ?? '').replace(/(\d) M\b/g, '$1\u00a0M').split(' ')) {
      const next = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
      if (g.measureText(next).width > 148) rows.push(word); else rows[rows.length - 1] = next;
    }
    if (rows.length * size * 1.28 < 74) break;
  }
  g.fillStyle = '#2b2118';
  rows.forEach((r, i) => g.fillText(r, 88, 69 + size * 0.35 + (i - (rows.length - 1) / 2) * size * 1.28));
}

/* ---- Material ---- */

/** Eichentisch, kachelbar. */
export function paintWood(g, w, h) {
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const planks = 4;
  const ph = h / planks;
  for (let k = 0; k < planks; k += 1) {
    const tone = [[150, 95, 55], [139, 86, 48], [158, 103, 61], [145, 91, 51]][k];
    g.save();
    g.beginPath(); g.rect(0, k * ph, w, ph); g.clip();
    g.fillStyle = `rgb(${tone})`; g.fillRect(0, k * ph, w, ph);
    for (let i = 0; i < 190; i += 1) {
      const y = k * ph + rnd() * ph;
      const amp = 2 + rnd() * 7;
      const phase = rnd() * 6.283;
      const dark = rnd() < 0.62;
      g.strokeStyle = dark ? `rgba(74,38,16,${0.05 + rnd() * 0.16})` : `rgba(226,170,110,${0.04 + rnd() * 0.12})`;
      g.lineWidth = 0.6 + rnd() * 2.6;
      g.beginPath();
      for (let x = 0; x <= w; x += w / 48) { const yy = y + Math.sin((x / w) * Math.PI * 2 + phase) * amp + Math.sin((x / w) * Math.PI * 6 + phase * 2) * amp * 0.25; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
      g.stroke();
    }
    g.fillStyle = 'rgba(40,18,6,.55)'; g.fillRect(0, k * ph, w, 2.5);
    g.fillStyle = 'rgba(255,210,150,.16)'; g.fillRect(0, k * ph + 2.5, w, 2);
    g.restore();
  }
}

/** Normalenkarte für Leinenprägung, kachelbar (n × n). */
export function paintLinen(g, n) {
  const image = g.createImageData(n, n);
  const cells = 16;
  const height = (x, y) => {
    const u = ((x / n) * cells) % 1;
    const v = ((y / n) * cells) % 1;
    const over = (Math.floor((x / n) * cells) + Math.floor((y / n) * cells)) % 2;
    return over ? Math.sin(v * Math.PI) * (0.7 + 0.3 * Math.sin(u * Math.PI)) : Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(v * Math.PI));
  };
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const dx = height((x + 1) % n, y) - height((x + n - 1) % n, y);
    const dy = height(x, (y + 1) % n) - height(x, (y + n - 1) % n);
    const k = (y * n + x) * 4;
    image.data[k] = 128 - dx * 70; image.data[k + 1] = 128 + dy * 70; image.data[k + 2] = 255; image.data[k + 3] = 255;
  }
  g.putImageData(image, 0, 0);
}
