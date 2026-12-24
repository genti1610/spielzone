// Skyline Tycoon: gedruckte Flächen als Canvas-Zeichnungen (Feldplatten, runde Eckplätze, Stadtplan der Mitte, Holz).
// Maßeinheit beim Zeichnen: 100 = eine Feldbreite. Schrift und Motive stehen immer lesbar zur Kamera: k zählt
// Vierteldrehungen. Jede Feldplatte trägt innen den Bauplatz mit Motiv, darunter ein Straßenschild in Viertelfarbe.
import { SPACES, GROUPS, SIDE } from './data.js';

export const ROOM = '#4a2f1c'; // Raum hinter dem Tisch
export const PAPER = '#fcf5e6';
export const INK = '#2f2620';
const NIGHTBLUE = '#234a54';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const LOT = 50; // Tiefe des Bauplatzes an der Innenkante

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, other, k) => {
  const [a, b] = [rgb(hex), rgb(other)];
  return `#${a.map((n, i) => Math.round(n + (b[i] - n) * k).toString(16).padStart(2, '0')).join('')}`;
};
const light = (hex) => rgb(hex).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const inkFor = (hex) => (1.05 / (light(hex) + 0.05) >= 4.5 ? '#ffffff' : '#2a1d12');
function random(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/* ---- Zeichen für die Oberfläche, Mittelpunkt 0/0, Fläche etwa ±20 ---- */
const ICONS = {
  4: 'M0 -9V17M-8 -3H8M-16 5Q-14 17 0 17T16 5M0 -17a4 4 0 1 0 .01 0', // Anker
  21: 'M0 1Q11 4 9 12Q5 17 0 14Q-5 17 -9 12Q-11 4 0 1ZM-12 -6a3 4 0 1 0 .01 0M-5 -14a3 4 0 1 0 .01 0M5 -14a3 4 0 1 0 .01 0M12 -6a3 4 0 1 0 .01 0', // Pfote
  32: 'M-19 14L-5 -12L3 3L8 -5L19 14ZM-9 -4L-5 -1L-1 -4', // Berg
  12: 'M4 -18L-10 3H0L-4 18L11 -4H1Z', // Funke
  30: 'M0 -15a15 15 0 1 0 .01 0M0 -4a4 4 0 1 0 .01 0M0 -15V-4M0 4V15M-15 0H-4M4 0H15', // Ventilrad
  chance: 'M-16 -13H11V13H-13Q-16 13 -16 10ZM11 -6H17V10Q17 13 14 13H11M-10 -7H5V1H-10ZM-10 7H5', // Zeitung
  chest: 'M-18 -14H-6V2H-18ZM6 -4H18V12H6ZM-12 2Q-10 16 -2 8T6 4', // Dosentelefon
  tax: 'M12 -14L-12 14M-9 -14a5 5 0 1 0 .01 0M9 4a5 5 0 1 0 .01 0',
};
export const iconPath = (space) => ICONS[space.i] ?? ICONS[space.type] ?? '';

/* ---- Motive, Mittelpunkt 0/0, Fläche etwa ±32 × ±21. t Viertelfarbe, d dunkel, l hell ---- */
function pen(g, tone) {
  const p = {
    t: tone, d: mix(tone, INK, 0.5), l: mix(tone, PAPER, 0.6), i: INK, w: '#fffaf0', gold: '#dba13a', leaf: '#7f9360',
    f(color, path) { g.fillStyle = color; g.fill(typeof path === 'string' ? new Path2D(path) : path, 'evenodd'); return p; },
    s(color, width, path) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(path)); return p; },
    c(color, x, y, r, ry = r, a = 0) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, ry, a, 0, Math.PI * 2); g.fill(); return p; },
    r(color, x, y, w, h, q = 0) { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); return p; },
    at(x, y, a, s, fn) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); fn(); g.restore(); return p; },
  };
  return p;
}
const train = (p) => p.r(p.t, -31, -8, 24, 17, 3).r(p.w, -28, -4, 7, 6, 1).r(p.w, -18, -4, 7, 6, 1).r(p.d, -5, -13, 16, 22, 2).r(p.w, -2, -9, 9, 7, 1)
  .r(p.d, 10, -4, 20, 13, 4).r(p.d, 21, -13, 5, 10, 1).c(p.l, 24, -17, 4.5, 3).c(p.l, 16, -20, 3, 2)
  .c(p.i, -25, 11, 4).c(p.i, -13, 11, 4).c(p.i, 3, 10, 5.5).c(p.i, 16, 11, 4).c(p.i, 26, 11, 4).s(p.i, 1.6, 'M-33 16H33');
const MOTIF = {
  1(p) { // zwei Heringe
    for (const [y, s, a] of [[-8, 1, -0.08], [9, -1, 0.08]]) p.at(0, y, a, 1, () => {
      const x = (n) => n * s;
      p.f(p.t, `M${x(-27)} 0Q${x(-8)} -11 ${x(16)} -2L${x(29)} -9L${x(25)} 0L${x(29)} 9L${x(16)} 2Q${x(-8)} 11 ${x(-27)} 0Z`);
      p.f(p.l, `M${x(-24)} 1.5Q${x(-8)} 8.5 ${x(14)} 1.5Q${x(-6)} 3 ${x(-24)} 1.5Z`).c(p.w, x(-20), -1.2, 1.9).c(p.i, x(-20), -1.2, 0.9).s(p.d, 1.3, `M${x(-14)} -4.5Q${x(-11)} 0 ${x(-14)} 4.5`);
    });
  },
  3(p) { // Möwe über Wasser
    p.f(p.w, 'M-30 -9Q-14 -21 -2 -4Q8 -23 30 -17Q14 -11 6 3Q0 8 -7 3Q-14 -8 -30 -9Z').s(p.d, 1.8, 'M-30 -9Q-14 -21 -2 -4Q8 -23 30 -17Q14 -11 6 3Q0 8 -7 3Q-14 -8 -30 -9Z').f(p.d, 'M30 -17L20 -16L22 -13ZM-30 -9L-20 -11L-20 -8Z').f(p.gold, 'M-6 3L-13 6L-5 6Z');
    p.s(p.t, 2.6, 'M-28 14Q-21 9 -14 14T0 14T14 14T28 14').s(p.t, 2, 'M-18 20Q-12 16 -6 20T6 20T18 20');
  },
  5(p) { // Stiege mit Laterne
    p.f(p.l, 'M-30 20H28V-14H18V-7H6V0H-6V7H-18V14H-30Z').f(p.t, 'M-30 14H-18V17H-30ZM-18 7H-6V10H-18ZM-6 0H6V3H-6ZM6 -7H18V-4H6ZM18 -14H28V-11H18Z').s(p.d, 2, 'M-24 14V2L22 -26V-14M-12 7V-5M0 0V-12M11 -7V-19');
  },
  6(p) { // Fliederzweig
    p.s(p.leaf, 2.4, 'M-24 19Q-6 14 6 -2').f(p.leaf, 'M-14 14Q-30 10 -30 -4Q-15 -1 -14 14ZM-6 12Q0 22 14 20Q10 9 -6 12Z');
    const r = random(5); for (let n = 0; n < 34; n += 1) { const t = r(); const a = r() * 6.3; const q = (1 - t * 0.75) * 9.5 * r(); p.c(['#9a78b8', '#b79bd0', '#7f5ea2'][n % 3], 1 + t * 20 + Math.cos(a) * q, 0 - t * 17 + Math.sin(a) * q, 3); }
  },
  8(p) { // Tanzlinde mit Podest und Lampions
    p.r(p.d, -2.5, 0, 5, 18).c(p.leaf, 0, -8, 19, 13).c(p.t, -7, -11, 10, 8).c(p.t, 8, -6, 9, 6).f(p.d, 'M-25 14H25L22 19H-22Z').s(p.d, 1.3, 'M-27 14V-2Q0 13 27 -2V14');
    for (const [x, y] of [[-17, 3], [-8, 5.5], [8, 5.5], [17, 3]]) p.c(p.gold, x, y, 2.6);
  },
  10(p) { // Bühne mit Vorhang
    p.r(p.d, -29, -20, 58, 36, 2).r('#f0d9a4', -20, -14, 40, 27).c(p.w, 0, 2, 10).f(p.t, 'M-29 -20H-8Q-9 0 -23 16H-29ZM29 -20H8Q9 0 23 16H29Z').s(p.d, 1.2, 'M-22 -14Q-21 2 -27 14M-15 -14Q-16 0 -24 12M22 -14Q21 2 27 14M15 -14Q16 0 24 12').f(p.gold, 'M-31 -21H31V-15Q24 -11 18 -15Q12 -11 6 -15Q0 -11 -6 -15Q-12 -11 -18 -15Q-24 -11 -31 -15Z').r(p.i, -31, 16, 62, 3.5, 1);
  },
  11(p) { // Pauke
    p.f(p.t, 'M-21 -6H21Q20 14 0 16Q-20 14 -21 -6Z').f(p.d, 'M4 15.5Q19 12 21 -6H13Q13 10 4 15.5Z').c(p.w, 0, -6, 22, 6).s(p.gold, 2.2, 'M-22 -6A22 6 0 1 0 22 -6A22 6 0 1 0 -22 -6').s(p.d, 2, 'M-12 14L-16 21M12 14L16 21M0 16V21').s(p.i, 2, 'M-30 -19L-8 -8M30 -20L9 -8').c(p.i, -8, -8, 3.2).c(p.i, 9, -8, 3.2);
  },
  13(p) { // Eintrittskarte
    p.at(0, 0, -0.16, 1, () => { p.f(p.t, 'M-29 -13H29V-5A5 5 0 0 0 29 5V13H-29V5A5 5 0 0 0 -29 -5Z').s(p.w, 1.3, 'M14 -10V-6M14 -2V2M14 6V10M-24 -9H9M-24 9H9').f(p.gold, 'M-8 -8L-5.6 -2.8L0 -2L-4 2L-3 7.6L-8 5L-13 7.6L-12 2L-16 -2L-10.4 -2.8Z').c(p.w, 21, 0, 2.2); });
  },
  15(p) { // Zitronen
    p.f('#f2c12e', 'M-29 4Q-24 -11 -9 -11Q3 -12 7 -4Q11 -3 10 1Q3 14 -11 13Q-22 14 -29 4Z').f('#f8d968', 'M-22 0Q-18 -7 -9 -7Q-14 -3 -17 4Z').f(p.leaf, 'M-5 -11Q1 -23 16 -19Q10 -8 -5 -11Z').c('#f2c12e', 17, 7, 13).c('#fff4c4', 17, 7, 10.5);
    for (let n = 0; n < 7; n += 1) p.at(17, 7, (n / 7) * 6.283, 1, () => p.f('#f5cd4a', 'M0 -1.5L3.2 -8.5Q0 -10.5 -3.2 -8.5Z'));
  },
  17(p) { // Safrankrokus
    p.s(p.leaf, 2.2, 'M0 20V2M-3 20Q-9 8 -19 6M3 20Q9 8 19 6').f('#8d6bb0', 'M0 6Q-17 -1 -14 -19Q-4 -15 0 6ZM0 6Q17 -1 14 -19Q4 -15 0 6Z').f('#a98aca', 'M0 7Q-10 -8 0 -22Q10 -8 0 7Z').s('#d9601f', 2.2, 'M0 2V-11M0 -2L-5 -12M0 -2L5 -12');
  },
  19(p) { // Honigtopf mit Löffel
    p.f(p.t, 'M-19 -9H11Q17 -2 15 9Q14 18 6 19H-14Q-22 18 -23 9Q-25 -2 -19 -9Z').r(p.d, -21, -14, 34, 6, 2).r(p.w, -16, -1, 24, 12, 2).f(p.gold, 'M-4 0.5L1.5 3.5V8L-4 11L-9.5 8V3.5Z').s('#8a5a2a', 2.4, 'M28 -20L20 -4').c('#8a5a2a', 19, -1, 5, 6, 0.4).s(p.gold, 1.5, 'M14 -4L23 0M13 0L22 4').f(p.gold, 'M17 5Q15 14 18 17Q21 14 20 5Z');
  },
  20(p) { // Muschel mit Perle
    p.f(p.t, 'M-24 3Q-26 -13 -13 -14Q-9 -21 0 -19Q9 -21 13 -14Q26 -13 24 3Q12 9 0 9Q-12 9 -24 3Z').s(p.l, 1.5, 'M0 7V-14M-5 7L-11 -11M5 7L11 -11M-10 6L-19 -5M10 6L19 -5').f(p.d, 'M-23 6Q0 15 23 6Q18 19 0 20Q-18 19 -23 6Z').c('#fffdf6', 0, 8, 6.5).c('#ffffff', -2, 6, 2);
  },
  22(p) { // zwei Gläser
    for (const s of [-1, 1]) p.at(s * 11, 0, s * 0.2, 1, () => { p.f(p.w, 'M-7 -20H7L5.5 -2Q3 4 0 4Q-3 4 -5.5 -2Z').f(p.gold, 'M-6.3 -12H6.3L5.3 -2Q3 3 0 3Q-3 3 -5.3 -2Z').s(p.d, 1.6, 'M-7 -20H7L5.5 -2Q3 4 0 4Q-3 4 -5.5 -2ZM0 4V17M-6 18H6').c(p.w, -1, -6, 1).c(p.w, 2, -9, 1.1); });
    p.s(p.t, 2, 'M0 -21V-16M-6 -20L-3 -16M6 -20L3 -16');
  },
  23(p) { // Goldknopf mit Faden
    p.c('#b57f24', 1, 2, 19).c(p.gold, 0, 0, 19).c('#efc46d', 0, 0, 14.5).c(p.gold, 0, 0, 12.5);
    for (const [x, y] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) p.c('#6a4513', x, y, 2.1);
    p.s(p.t, 2, 'M-4 -4L4 4M4 -4L-4 4M4 4Q18 18 30 8Q36 2 28 -3');
  },
  25(p) { // Brezel
    const b = 'M-7 18Q8 6 13 -4Q17 -16 7 -17Q0 -17 0 -8Q0 -17 -7 -17Q-17 -16 -13 -4Q-8 6 7 18';
    p.s('#7a4319', 8, b).s('#b86f2c', 5.2, b).s('#d79a55', 1.2, b);
    for (const [x, y] of [[-12, -9], [11, -12], [6, -16], [-6, -15], [4, 8], [-4, 9]]) p.r('#fffaf0', x, y, 2, 2);
  },
  26(p) { // Ziegel und Ofen
    p.f(p.d, 'M12 -21H20L22 0H10Z').c(p.l, 20, -24, 5, 3).f(p.t, 'M4 20V6Q4 -3 16 -3T28 6V20Z').f(p.i, 'M11 20V12Q11 7 16 7T21 12V20Z').f(p.gold, 'M13 20Q13 14 16 11Q19 14 19 20Z');
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 3 - (y > 2 ? 1 : 0); x += 1) p.r(y % 2 ? p.t : mix(p.t, PAPER, 0.25), -31 + x * 11 + (y % 2) * 3, 14 - y * 7, 10, 6, 1);
  },
  28(p) { // Hopfendolde
    p.s(p.leaf, 2.2, 'M-26 -16Q-8 -24 6 -14').f(p.leaf, 'M-12 -18Q-28 -8 -24 8Q-18 3 -16 5Q-10 -2 -9 -6Q-7 -12 -12 -18Z');
    for (let y = 0; y < 5; y += 1) for (const x of [-1, 1, 0]) p.c([ '#a9b566', '#93a253', '#bccb7e'][x + 1], 10 + x * (7.5 - Math.abs(y - 1.5) * 1.3), -10 + y * 6.5, 6.2 - Math.abs(y - 1.5) * 0.7, 5.5);
  },
  29(p) { // Krug unter Kastanien
    p.f(p.leaf, 'M-31 -20H31Q28 -10 20 -14Q14 -6 6 -13Q0 -7 -6 -13Q-14 -6 -20 -14Q-28 -10 -31 -20Z').r(p.t, -13, -3, 22, 23, 3).s(p.d, 3.6, 'M9 2H16Q19 2 19 6V11Q19 15 15 15H9').s(p.l, 2, 'M-8 3V15M-2 3V15M4 3V15').c('#fffaf0', -9, -4, 5).c('#fffaf0', -2, -6, 6).c('#fffaf0', 6, -4, 5);
  },
  31(p) { // Leuchtturm
    p.f('#f7dfa0', 'M2 -13L-32 -21V-6ZM6 -13L32 -21V-6Z').f(p.w, 'M-3 -9H11L15 17H-7Z').f(p.t, 'M-3.8 -4H11.8L13 4H-5ZM-6 11H14L15 17H-7Z').r(p.d, -4, -17, 16, 8, 1).r(p.gold, 1, -16, 6, 6).f(p.d, 'M-5 -17H13L4 -23Z').f(p.d, 'M-26 20Q-10 13 4 16Q18 13 28 20Z');
  },
  33(p) { // Fahne am Grün
    p.c('#a9b981', 0, 13, 31, 8).c('#c3cf9c', 4, 12, 17, 4.5).c(p.i, 5, 12, 3.6, 1.5).s(p.i, 1.8, 'M5 12V-21').f(p.t, 'M5 -21L-17 -14L5 -7Z').c(p.w, -14, 12, 3).c(p.leaf, 24, 1, 6, 8);
  },
  35(p) { // Villa am Hang
    p.f('#a9b981', 'M-32 20Q-12 5 8 7Q24 8 32 20Z').r(p.w, -14, -7, 28, 16).r(p.t, 0, -14, 14, 9).f(p.d, 'M-17 -7H17L14 -11H-14ZM-2 -14H17L15 -18H0Z').r(p.d, -10, -3, 6, 6).r(p.d, -1, -3, 6, 12).r(p.d, 8, -3, 4, 6).f('#6b7f52', 'M-24 14Q-29 1 -24 -14Q-19 1 -24 14ZM24 14Q19 3 24 -10Q29 3 24 14Z');
  },
  4(p) { train(p); p.at(-22, -16, 0, 0.36, () => p.s(p.d, 5, ICONS[4])); },
  21(p) { train(p); p.at(-22, -16, 0, 0.36, () => p.s(p.d, 5, ICONS[21])); },
  32(p) { p.f(p.l, 'M-34 12L-12 -22L4 -2L12 -12L34 12Z').f(p.w, 'M-12 -22L-18 -12L-13 -14L-9 -11L-6 -14Z'); train(p); },
  12(p) { // Kraftwerk
    p.f(p.t, 'M-29 20V-2L-17 -9V-2L-5 -9V-2L7 -9V20Z').r(p.d, 11, -14, 6, 34).r(p.d, 20, -9, 6, 29).r(p.w, -23, 6, 7, 6).r(p.w, -11, 6, 7, 6).f(p.gold, 'M0 -24L-9 -10H-3L-6 1L7 -14H0L4 -24Z').s(p.gold, 2, 'M14 -18V-22M10 -17L7 -20M18 -17L21 -20');
  },
  30(p) { // Ventilrad am Rohr
    p.r(p.d, -32, 9, 64, 9, 2).r(p.t, -12, 6, 24, 15, 3).r(p.d, -3, -2, 6, 10).c(p.t, 0, -9, 14, 11).c(PAPER, 0, -9, 10, 7.5).s(p.t, 3, 'M-11 -9H11M0 -18V0').c(p.gold, 0, -9, 3.4).c('#5b9bb5', 26, 23, 2).f('#5b9bb5', 'M23 -2Q28 5 23 7Q18 5 23 -2Z');
  },
  chance(p) { // Zeitung
    p.at(0, 0, -0.1, 1, () => { p.r(mix('#5a6b74', PAPER, 0.5), -22, -17, 48, 38, 2).r(p.w, -26, -20, 48, 38, 2).r(p.i, -21, -15, 38, 6).r('#8fa7ad', -21, -5, 17, 17).f(p.t, 'M-21 12V6L-15 0L-10 5L-7 2L-4 5V12Z').s('#8d8272', 1.6, 'M1 -3H17M1 2H17M1 7H17M1 12H12'); });
  },
  chest(p) { // Dosentelefon
    p.s(p.i, 1.5, 'M-14 4Q-6 22 3 12T17 -3');
    for (const [x, y, a] of [[-20, -4, -0.5], [21, -2, 0.5]]) p.at(x, y, a, 1, () => { p.r(p.t, -8, -11, 16, 21, 2).s(p.d, 1.5, 'M-8 -5H8M-8 0H8M-8 5H8').c(p.l, 0, -11, 8, 3).c(p.d, 0, -11, 5.5, 1.8); });
    p.s(p.t, 2, 'M-5 -15Q0 -11 -3 -6M1 -18Q8 -11 3 -3');
  },
  14(p) { // Pflastersteine
    const r = random(11); for (let y = 0; y < 4; y += 1) for (let x = 0; x < 5; x += 1) p.at(-24 + x * 12.5 + (y % 2) * 5, -15 + y * 10, (r() - 0.5) * 0.2, 1, () => p.r(['#a99f8f', '#8f8474', '#bdb3a2'][Math.floor(r() * 3)], -5.5, -4.3, 11, 8.6, 2.5));
  },
  34(p) { // Straßenlaternen
    for (const [x, s] of [[-14, 0.85], [12, 1]]) p.at(x, 20, 0, s, () => { p.c('#f9e2a4', 0, -30, 13).s(p.i, 2.6, 'M0 0V-22M-5 0H5').f(p.gold, 'M-5 -36H5L3.5 -23H-3.5Z').s(p.i, 1.6, 'M-5 -36H5L3.5 -23H-3.5Z').f(p.i, 'M-7 -36H7L0 -42Z'); });
  },
};
const SPECIAL = { chance: '#5f8791', chest: '#a8713c', tax: '#8a7a62' };
function motif(g, space, x, y, scale) {
  const tone = space.group ? GROUPS[space.group].color : SPECIAL[space.type];
  g.save(); g.translate(x, y); g.scale(scale, scale);
  (MOTIF[space.i] ?? MOTIF[space.type])?.(pen(g, tone));
  g.restore();
}

function fit(g, rows, max, width, weight = 700) {
  g.font = `${weight} ${max}px ${DISPLAY}`;
  const widest = Math.max(...rows.map((l) => g.measureText(l).width));
  const size = widest > width ? (max * width) / widest : max;
  g.font = `${weight} ${size}px ${DISPLAY}`;
  return size;
}

/** Eine Feldplatte, 100 × 160, Innenkante oben, rundherum durchsichtig. compact: Kürzel statt Name, fürs ganze Brett am Handy. */
function paintTile(g, space, k, compact) {
  const tone = space.group ? GROUPS[space.group].color : SPECIAL[space.type];
  const paper = mix(PAPER, tone, space.type === 'street' ? 0.1 : 0.05);
  g.save();
  g.beginPath(); g.roundRect(1.5, 1.5, 97, 157, 7); g.clip();
  g.fillStyle = paper; g.fillRect(0, 0, 100, 160);
  // Bauplatz: getöntes Pflaster mit gestrichelter Parzellengrenze
  g.fillStyle = mix(PAPER, tone, 0.3); g.fillRect(0, 0, 100, LOT + 2);
  g.strokeStyle = mix(PAPER, tone, 0.62); g.lineWidth = 1.2; g.setLineDash([5, 3.5]);
  g.beginPath(); g.roundRect(5.5, 5.5, 89, LOT - 7, 4); g.stroke(); g.setLineDash([]);
  g.restore();

  // Ab hier aus Sicht der Kamera: Ursprung Feldmitte, Schrift aufrecht
  g.save();
  g.translate(50, 80);
  g.rotate((-k * Math.PI) / 2);
  const flat = k % 2 === 1;
  const [w, h] = flat ? [160 - LOT, 100] : [100, 160 - LOT];
  const x = [0, -LOT / 2, 0, LOT / 2][k];
  const y = [LOT / 2, 0, -LOT / 2, 0][k];
  const lot = [[0, -80 + LOT / 2], [80 - LOT / 2, 0], [0, 80 - LOT / 2], [-80 + LOT / 2, 0]][k];
  motif(g, space, lot[0], lot[1], flat ? 0.72 : 1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const top = y - h / 2;
  const cost = space.price ? String(space.price) : space.amount ? `−${space.amount}` : space.each ? `−${space.each}/Feld` : '';
  const rows = compact ? [space.code] : space.lines;
  const size = fit(g, rows, compact ? 41 : 22, w - (compact ? 12 : 17), compact ? 800 : 700);
  const tall = rows.length * size * 1.04 + (compact ? 6 : 13);
  const mid = cost ? top + (h - 26) * (flat ? 0.42 : 0.46) : y;
  if (space.group) { // Straßenschild
    g.fillStyle = tone; g.beginPath(); g.roundRect(x - w / 2 + 4, mid - tall / 2, w - 8, tall, 6); g.fill();
    g.strokeStyle = 'rgba(255,250,240,.75)'; g.lineWidth = 1.1; g.beginPath(); g.roundRect(x - w / 2 + 6.4, mid - tall / 2 + 2.4, w - 12.8, tall - 4.8, 4); g.stroke();
  }
  g.fillStyle = space.group ? inkFor(tone) : INK;
  rows.forEach((l, i) => g.fillText(l, x, mid + (i - (rows.length - 1) / 2) * size * 1.04 + size * 0.04));
  if (cost && !(compact && space.each)) {
    g.fillStyle = INK;
    fit(g, [cost], compact ? 35 : 25, w - 14, 700);
    g.fillText(cost, x, top + h - (compact ? 21 : 18));
  }
  g.restore();
}

/** Brettseite s (0 unten, 1 links, 2 oben, 3 rechts) mit acht Feldplatten, von außen gesehen. 800 × 160. */
export function paintStrip(g, s, quarter, compact) {
  const first = ((s + 3) % 4) * SIDE;
  for (let n = 0; n < SIDE - 1; n += 1) {
    g.save();
    g.translate(n * 100, 0);
    paintTile(g, SPACES[first + SIDE - 1 - n], (s + quarter) % 4, compact);
    g.restore();
  }
}

/** Eckplatz n (Feld n · SIDE), 160 × 160, rund mit Radius 78, außerhalb durchsichtig. */
export function paintCorner(g, n, quarter, compact) {
  const space = SPACES[n * SIDE];
  const disc = (color, r) => { g.fillStyle = color; g.beginPath(); g.arc(80, 80, r, 0, 7); g.fill(); };
  const ring = (color, w, r) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(80, 80, r, 0, 7); g.stroke(); };
  const spokes = (count, r0, r1, w, color) => { for (let i = 0; i < count; i += 1) { g.save(); g.translate(80, 80); g.rotate((i / count) * Math.PI * 2); g.fillStyle = color; g.fillRect(-w / 2, r0, w, r1 - r0); g.restore(); } };
  const looks = { go: ['#f1cf86', '#c98f2c'], jail: ['#d9cdb8', '#6d5a48'], parking: ['#cfd6ac', '#6f8350'], gotojail: ['#dfc3b4', '#8a4a34'] };
  const [soft, tone] = looks[space.type];
  g.save();
  g.beginPath(); g.arc(80, 80, 78, 0, 7); g.clip();
  disc(soft, 80);
  if (space.type === 'jail') { // außen der Flur für Besuch, innen die Stube
    spokes(28, 53, 78, 1.2, '#bfae94'); ring('#bfae94', 1.2, 65);
    disc('#f4ead6', 51); ring(tone, 3, 51);
  } else {
    spokes(space.type === 'parking' ? 0 : 32, 62, 78, space.type === 'go' ? 5 : 2, mix(soft, tone, 0.45));
    if (space.type === 'parking') { g.fillStyle = '#c69a66'; g.fillRect(0, 0, 160, 160); g.fillStyle = '#b3854f'; for (let y = 4; y < 160; y += 11) g.fillRect(0, y, 160, 1.6); const r = random(21); for (let i = 0; i < 46; i += 1) { const a = (i / 46) * 6.283; g.fillStyle = ['#7f9360', '#97aa70', '#66794b', '#d8a24a'][Math.floor(r() * 3.3)]; g.beginPath(); g.arc(80 + Math.cos(a) * (70 + r() * 6), 80 + Math.sin(a) * (70 + r() * 6), 5 + r() * 4, 0, 7); g.fill(); } }
    disc(mix(soft, PAPER, 0.72), 60); ring(tone, 2, 60);
  }
  g.translate(80, 80);
  g.rotate((-quarter * Math.PI) / 2);
  const p = pen(g, tone);
  const draw = { // Motiv in der oberen Hälfte des Platzes
    go: () => p.f(p.t, 'M-34 10V-22H-20V-14H20V-22H34V10H12V0A12 12 0 0 0 -12 0V10Z').f(p.d, 'M-37 -22L-27 -36L-17 -22ZM37 -22L27 -36L17 -22Z').r(p.d, -20, -17, 40, 4).r(p.w, -30, -12, 6, 8, 3).r(p.w, 24, -12, 6, 8, 3).s(p.i, 1.6, 'M0 -17V-33').f('#5f8791', 'M0 -33L13 -29L0 -25Z'),
    jail: () => p.r(p.t, -26, 2, 52, 5, 1).r(p.d, -13, -4, 26, 6, 2).f(p.t, 'M-5 -4Q-4 -12 -7 -17Q-7 -25 0 -25Q7 -25 7 -17Q4 -12 5 -4Z').r(p.gold, 15, -5, 10, 7, 1),
    parking: () => p.s(p.i, 2, 'M0 10V-32').f('#c9793a', 'M-30 -14Q-22 -34 0 -36Q22 -34 30 -14Q22 -18 15 -14Q8 -18 0 -14Q-8 -18 -15 -14Q-22 -18 -30 -14Z').f('#f4e4c2', 'M-15 -14Q-11 -30 0 -36Q11 -30 15 -14Q8 -18 0 -14Q-8 -18 -15 -14Z').s(p.d, 2.6, 'M-30 -4L-22 8H-8M-22 8L-26 14M8 6H26M17 6V14'),
    gotojail: () => p.r(p.w, -28, -30, 56, 36, 3).s(p.d, 2, 'M-28 -28L0 -8L28 -28M-28 5L-8 -14M28 5L8 -14M-28 -30H28V6H-28Z').c(p.t, 0, -8, 9).s(p.w, 2, 'M-4 -8L-1 -5L5 -11'),
  }[space.type];
  g.save();
  g.translate(0, compact ? -8 : -2);
  const small = compact ? 0.72 : space.type === 'jail' ? 0.86 : 0.92;
  g.scale(small, small);
  draw();
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = INK;
  const under = space.type === 'go' ? `+${space.amount}` : '';
  const label = compact ? space.code : space.name;
  fit(g, [label], compact ? 33 : 21, space.type === 'jail' ? 84 : 96, 800);
  g.fillText(label, 0, under ? 20 : compact ? 22 : 24);
  if (under) { g.fillStyle = '#6f4a10'; fit(g, [under], compact ? 27 : 20, 70, 700); g.fillText(under, 0, compact ? 46 : 41); }
  g.restore();
}

/* ---- Mitte: gezeichneter Stadtplan. Ringe und Strahlenstraßen gehen vom Würfelplatz aus. ---- */

const RINGS = [152, 208, 264, 326, 392, 462, 536, 614, 696];
const RIVER = 'M830 120C660 170 640 300 470 318S250 330 176 470S60 620 -30 640';
const riverPoint = (() => { // dieselbe Kurve als Punkte, für die Abstände
  const B = [[830, 120, 660, 170, 640, 300, 470, 318], [470, 318, 300, 336, 250, 330, 176, 470], [176, 470, 102, 610, 60, 620, -30, 640]];
  const list = [];
  for (const [a, b, c, d, e, f, q, h] of B) for (let i = 0; i <= 24; i += 1) { const t = i / 24; const u = 1 - t; list.push([u * u * u * a + 3 * u * u * t * c + 3 * u * t * t * e + t * t * t * q, u * u * u * b + 3 * u * u * t * d + 3 * u * t * t * f + t * t * t * h]); }
  return list;
})();
const TINTS = ['docks', 'docks', 'campus', 'campus', 'ufer', 'ufer', 'markt', 'markt', 'zentrum', 'zentrum', 'atelier', 'atelier'];

/** Häuserblocks des Plans in Zeichenmaß (800 × 800): { r0, r1, a0, a1, x, y, a, group, park }. Winkel 0 zeigt nach oben. */
export function cityPlan(plaza) {
  const [px, py] = plaza;
  const rnd = random(1207);
  const at = (r, a) => [px + Math.sin(a) * r, py - Math.cos(a) * r];
  const list = [];
  RINGS.slice(0, -1).forEach((inner, ringNo) => {
    const n = ringNo < 2 ? 14 : ringNo < 5 ? 28 : 56;
    for (let i = 0; i < n; i += 1) {
      const gap = 5;
      const [r0, r1] = [inner + gap, RINGS[ringNo + 1] - gap];
      const [a0, a1] = [(i / n) * Math.PI * 2 + gap / r0, ((i + 1) / n) * Math.PI * 2 - gap / r0];
      const a = (a0 + a1) / 2;
      const chance = rnd();
      const corners = [at(r0, a0), at(r0, a1), at(r1, a0), at(r1, a1), at((r0 + r1) / 2, a), at(r1, a)];
      if (corners.some(([x, y]) => x < 14 || x > 786 || y < 14 || y > 786)) continue;
      if (corners.some(([x, y]) => riverPoint.some(([qx, qy]) => Math.hypot(x - qx, y - qy) < 34) || Math.hypot(x, y - 800) < 190 || Math.hypot(x - 82, y - 88) < 58)) continue;
      const [x, y] = at((r0 + r1) / 2, a);
      const turn = ((a / (Math.PI * 2)) * 12 + 9 + 12) % 12;
      list.push({ r0, r1, a0, a1, x, y, a, group: Math.hypot(x - 400, y - 800) < 330 && y > 600 ? 'hoehe' : TINTS[Math.floor(turn)], park: chance < 0.13 });
    }
  });
  return list;
}

export function paintCentre(g, { plaza }) {
  const [px, py, r] = plaza;
  const rnd = random(88);
  g.save();
  g.beginPath(); g.roundRect(4, 4, 792, 792, 16); g.clip();
  g.fillStyle = '#efe3c8'; g.fillRect(0, 0, 800, 800);
  // Wiesen am Rand
  for (let i = 0; i < 26; i += 1) { g.fillStyle = 'rgba(178,190,138,.28)'; g.beginPath(); g.ellipse(rnd() * 800, rnd() * 800, 40 + rnd() * 70, 26 + rnd() * 40, rnd() * 3, 0, 7); g.fill(); }
  // Strahlen- und Ringstraßen
  g.strokeStyle = '#fdf8ec';
  g.lineWidth = 9;
  for (let i = 0; i < 28; i += 1) { const a = (i / 28) * Math.PI * 2; g.beginPath(); g.moveTo(px + Math.sin(a) * (i % 2 ? RINGS[2] : r), py - Math.cos(a) * (i % 2 ? RINGS[2] : r)); g.lineTo(px + Math.sin(a) * 900, py - Math.cos(a) * 900); g.stroke(); }
  for (const q of RINGS) { g.beginPath(); g.arc(px, py, q, 0, 7); g.stroke(); }
  const river = new Path2D(RIVER);
  const water = (extra, color) => { g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = 46 + extra * 2; g.stroke(river); g.beginPath(); g.arc(0, 800, 178 + extra, 0, 7); g.fill(); };
  water(5, '#cdb98f'); water(0, '#8fb8bd');
  g.save(); g.beginPath(); g.arc(0, 800, 178, 0, 7); g.clip(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
  for (let y = 650; y < 800; y += 19) { g.beginPath(); g.moveTo(-10, y); for (let x = -10; x < 190; x += 18) g.quadraticCurveTo(x + 4.5, y - 5, x + 9, y), g.quadraticCurveTo(x + 13.5, y + 5, x + 18, y); g.stroke(); }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; g.setLineDash([26, 20]); g.stroke(river); g.setLineDash([]);
  // Brücken auf jeder zweiten Strahlenstraße
  for (let i = 0; i < 28; i += 2) {
    const a = (i / 28) * Math.PI * 2;
    for (let q = r; q < 620; q += 4) {
      const [x, y] = [px + Math.sin(a) * q, py - Math.cos(a) * q];
      if (!riverPoint.some(([qx, qy]) => Math.hypot(x - qx, y - qy) < 9)) continue;
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#a58455'; g.fillRect(-8, -34, 16, 68); g.fillStyle = '#fdf8ec'; g.fillRect(-5.5, -36, 11, 72); g.restore();
      break;
    }
  }
  for (const b of cityPlan(plaza)) {
    const shape = new Path2D();
    shape.arc(px, py, b.r0, b.a0 - Math.PI / 2, b.a1 - Math.PI / 2);
    shape.arc(px, py, b.r1, b.a1 - Math.PI / 2, b.a0 - Math.PI / 2, true);
    shape.closePath();
    const tone = GROUPS[b.group].color;
    g.fillStyle = b.park ? '#bcc894' : mix('#f1e8d2', tone, 0.24); g.fill(shape);
    g.strokeStyle = b.park ? '#93a56c' : mix('#cdbd9b', tone, 0.42); g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(shape);
    if (b.park) for (let i = 0; i < 9; i += 1) { const [q, a] = [b.r0 + 7 + rnd() * (b.r1 - b.r0 - 14), b.a0 + (b.a1 - b.a0) * (0.12 + rnd() * 0.76)]; g.fillStyle = rnd() < 0.5 ? '#7f9360' : '#94a872'; g.beginPath(); g.arc(px + Math.sin(a) * q, py - Math.cos(a) * q, 5 + rnd() * 3, 0, 7); g.fill(); }
  }
  // Windrose
  g.save(); g.translate(82, 88); g.fillStyle = 'rgba(253,248,236,.92)'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.strokeStyle = '#8a6a3c'; g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke();
  for (let i = 0; i < 8; i += 1) { g.save(); g.rotate((i * Math.PI) / 4); const q = i % 2 ? 24 : 40; g.fillStyle = i % 2 ? '#c9a96a' : NIGHTBLUE; g.beginPath(); g.moveTo(0, -q); g.lineTo(6, -6); g.lineTo(0, 0); g.fill(); g.fillStyle = i % 2 ? '#e6d2a4' : '#5f8791'; g.beginPath(); g.moveTo(0, -q); g.lineTo(-6, -6); g.lineTo(0, 0); g.fill(); g.restore(); }
  g.restore();
  // Würfelplatz mit umlaufendem Schriftzug, von jeder Seite lesbar
  g.fillStyle = NIGHTBLUE; g.beginPath(); g.arc(px, py, r + 32, 0, 7); g.fill();
  g.strokeStyle = '#dba13a'; g.lineWidth = 2; for (const q of [r + 28, r + 3]) { g.beginPath(); g.arc(px, py, q, 0, 7); g.stroke(); }
  g.fillStyle = '#e9d6ae'; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
  for (let q = 10; q < r; q += 10.2) { const n = Math.round((q * 6.283) / 13); for (let i = 0; i < n; i += 1) { g.fillStyle = ['#dfc99b', '#e6d3a8', '#d7be8c'][Math.floor(rnd() * 3)]; const a = ((i + (q % 20 > 10 ? 0.5 : 0)) / n) * 6.283; g.save(); g.translate(px + Math.cos(a) * q, py + Math.sin(a) * q); g.rotate(a); g.beginPath(); g.roundRect(-4.2, -5.4, 8.4, 10.8, 2); g.fill(); g.restore(); } }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 23px ${DISPLAY}`;
  const word = [...'SKYLINE TYCOON'];
  for (let k = 0; k < 4; k += 1) {
    word.forEach((c, i) => { g.save(); g.translate(px, py); g.rotate((k * Math.PI) / 2 + (i - (word.length - 1) / 2) * 0.098); g.fillStyle = i < 7 ? '#fdf6e4' : '#f0bd58'; g.fillText(c, 0, -r - 15); g.restore(); });
  }
  g.restore();
}

/** Holz mit Dielen, w × h. tones: hell und dunkel. Kachelbar in Faserrichtung (x). */
export function paintWood(g, w, h, { planks = 6, tones = ['#b98252', '#8d5a33'], seed = 3 } = {}) {
  const rnd = random(seed);
  const high = h / planks;
  for (let n = 0; n < planks; n += 1) {
    const y0 = n * high;
    const base = mix(tones[0], tones[1], 0.15 + rnd() * 0.5);
    g.save(); g.beginPath(); g.rect(0, y0, w, high); g.clip();
    g.fillStyle = base; g.fillRect(0, y0, w, high);
    const [p1, p2] = [rnd() * 7, rnd() * 7];
    for (let i = 0; i < high / 2.2; i += 1) {
      const y = y0 + rnd() * high;
      g.strokeStyle = rnd() < 0.6 ? tones[1] : tones[0];
      g.globalAlpha = 0.08 + rnd() * 0.2;
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      for (let x = 0; x <= w; x += w / 32) { const t = (x / w) * Math.PI * 2; g.lineTo(x, y + Math.sin(t + p1) * high * 0.05 + Math.sin(t * 2 + p2 + y * 0.02) * high * 0.03); }
      g.stroke();
    }
    g.globalAlpha = 1;
    g.restore();
    g.fillStyle = 'rgba(40,20,8,.5)'; g.fillRect(0, y0, w, 1.6);
    g.fillRect(rnd() * w, y0, 1.6, high);
  }
}

/** Schraffur für beliehene Felder, 100 × 160, mit Schloss. */
export function paintLoan(g) {
  g.beginPath(); g.roundRect(1.5, 1.5, 97, 157, 7); g.clip();
  g.fillStyle = 'rgba(236,226,206,.78)'; g.fillRect(0, 0, 100, 160);
  g.strokeStyle = 'rgba(122,60,40,.38)'; g.lineWidth = 4;
  for (let x = -160; x < 100; x += 20) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x + 160, 0); g.stroke(); }
  g.fillStyle = '#7a3420'; g.beginPath(); g.arc(50, 104, 27, 0, 7); g.fill();
  g.strokeStyle = PAPER; g.lineWidth = 2.4; g.beginPath(); g.arc(50, 104, 23.5, 0, 7); g.stroke();
  g.fillStyle = PAPER; g.beginPath(); g.roundRect(38, 101, 24, 18, 3); g.fill();
  g.strokeStyle = PAPER; g.lineWidth = 4; g.beginPath(); g.arc(50, 100, 8, Math.PI, 0); g.stroke();
}
