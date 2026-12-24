// Cover scenes: dark, tinted sets with directed light and real materials. No faces, no toys, except Crate Combat: it shows the tin robots of the game.
// Every ground follows the first colour of `tone` in js/games/index.js. The tile fades the lower third of the
// picture into that tone and prints the title below it: the motif sits in the upper two thirds.
import * as K from './kit.js';
const { THREE, M, PI, v3, rng, add, grp, cam, rb, sph, turn, rcyl, ext, poly, rpoly, rrect, sweep, limb, noise, D, clay, lump, die, subdiv, FONT, glyph, field, pencil, onBall } = K;
export const scenes = {};

/* ---- Shared ---- */
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const lac = (color, o) => ({ color, coat: 1, coatRough: 0.08, ...o }); // polished lacquer
const stone = (color, o) => ({ color, kind: 7, bump: 0.5, coat: 0.45, coatRough: 0.35, ...o });
const steel = (color = '#aab0ba', rough = 0.25) => M.metal(color, rough);
const glow = (color, power = 3) => ({ color, glow: color, glowPower: power });
/** Floor and low back wall in one sweep; the rim light comes in over the wall. */
function set(s, color, { back = -7, R = 3, H = 9, y = 0, gloss = 0.7, rough = 0.28, wall } = {}) {
  const make = (prof, mat) => { const pos = [], idx = []; prof.forEach(([z, h]) => pos.push(-40, h, z, 40, h, z)); for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return add(s, g, mat); };
  const cove = Array.from({ length: 31 }, (_, i) => { const a = i / 30 * PI / 2; return [back + R - Math.sin(a) * R, y + R - Math.cos(a) * R]; });
  make([[24, y], cove[0]], { color, coat: gloss, coatRough: rough }); make([...cove, [back, y + H]], { color: wall ?? color, rough: 1 });
}
const light = (o) => ({ key: 1.9, keyDir: [-0.9, 1.25, 0.65], keySize: [0.22, 0.22], keyColor: '#fff1e2', rim: 3.0, rimDir: [0.85, 1.35, -1.0], rimSize: [0.34, 0.2], rimColor: '#dfe8ff', dome: 0.26, domeColor: '#d6d2ee', ...o });
const view = (at, az, el, dist, back, l, o) => cam(at, az, el, dist, { fov: 28, lens: 0.05, vignette: 0.26, exposure: 1.18, back, light: light(l), ...o });
/** Faceless person, about 1.8 high, as one smooth body. J overrides joints. */
function person(parent, mat, J = {}, { p = [0, 0, 0], r = [0, 0, 0], s = 1, extra = [] } = {}) {
  const g = grp(parent, p, r, s);
  const j = { hip: [0, 0.96, 0], chest: [0, 1.32, 0.01], neck: [0, 1.5, 0.01], head: [0, 1.69, 0.03], sl: [-0.19, 1.42, 0], sr: [0.19, 1.42, 0], el: [-0.27, 1.14, 0], er: [0.27, 1.14, 0], hl: [-0.28, 0.88, 0.06], hr: [0.28, 0.88, 0.06], kl: [-0.11, 0.5, 0.02], kr: [0.11, 0.5, 0.02], fl: [-0.12, 0.08, 0], fr: [0.12, 0.08, 0], tl: [-0.13, 0.04, 0.17], tr: [0.13, 0.04, 0.17], ...J };
  const hl = [j.hip[0] - 0.09, j.hip[1] - 0.03, j.hip[2]], hr = [j.hip[0] + 0.09, j.hip[1] - 0.03, j.hip[2]];
  const f = [D.cone(j.hip, j.chest, 0.125, 0.165), D.cone(j.sl, j.sr, 0.075), D.cone(j.chest, j.neck, 0.1, 0.055), D.cone(j.neck, j.head, 0.05), D.ell(...j.head, 0.095, 0.125, 0.108),
    D.cone(j.sl, j.el, 0.066, 0.05), D.cone(j.el, j.hl, 0.05, 0.036), D.cone(j.sr, j.er, 0.066, 0.05), D.cone(j.er, j.hr, 0.05, 0.036), D.ball(...j.hl, 0.05), D.ball(...j.hr, 0.05),
    D.cone(hl, j.kl, 0.092, 0.064), D.cone(j.kl, j.fl, 0.064, 0.042), D.cone(hr, j.kr, 0.092, 0.064), D.cone(j.kr, j.fr, 0.064, 0.042), D.cone(j.fl, j.tl, 0.048, 0.036), D.cone(j.fr, j.tr, 0.048, 0.036), ...extra];
  const all = [...Object.values(j)], lo = [0, 1, 2].map((a) => Math.min(...all.map((q) => q[a])) - 0.24), hi = [0, 1, 2].map((a) => Math.max(...all.map((q) => q[a])) + 0.24);
  add(g, clay(D.blend(0.07, ...f), lo, hi, 0.017), mat); return { g, j };
}

/* ---- Chess: obsidian against alabaster ---- */
const kingProfile = [[0, 0], [0.62, 0, 0.08], [0.62, 0.16, 0.08], [0.5, 0.26, 0.06], [0.5, 0.36, 0.06], [0.3, 0.56, 0.25], [0.2, 1.35, 0.4], [0.27, 1.62, 0.06], [0.36, 1.66, 0.05], [0.36, 1.74, 0.05], [0.24, 1.8, 0.04], [0.42, 2.36, 0.08], [0.36, 2.44, 0.06], [0.12, 2.56, 0.1], [0, 2.58]];
function king(p, pos, rot, s, mat, trim) { const g = grp(p, pos, rot, s); add(g, turn(kingProfile), mat); add(g, rcyl(0.505, 0.06, 0.02), trim, [0, 0.31, 0]); add(g, rb(0.11, 0.44, 0.11, 0.03), trim, [0, 2.78, 0]); add(g, rb(0.32, 0.11, 0.11, 0.03), trim, [0, 2.83, 0]); return g; }
function pawn(p, pos, s, mat) { const g = grp(p, pos, [0, 0, 0], s); add(g, turn([[0, 0], [0.5, 0, 0.07], [0.5, 0.15, 0.07], [0.36, 0.3, 0.12], [0.17, 0.85, 0.35], [0.3, 0.98, 0.05], [0.3, 1.05, 0.05], [0, 1.08]]), mat); add(g, sph(0.33), mat, [0, 1.3, 0]); }
function rook(p, pos, s, mat) { const g = grp(p, pos, [0, 0, 0], s); add(g, turn([[0, 0], [0.56, 0, 0.08], [0.56, 0.17, 0.08], [0.42, 0.34, 0.12], [0.31, 1.15, 0.4], [0.44, 1.32, 0.06], [0.44, 1.5, 0.05], [0, 1.5]]), mat); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; add(g, rb(0.26, 0.28, 0.15, 0.035), mat, [Math.sin(a) * 0.355, 1.6, Math.cos(a) * 0.355], [0, a, 0]); } }
function queen(p, pos, s, mat, trim) { const g = grp(p, pos, [0, 0, 0], s); add(g, turn([[0, 0], [0.6, 0, 0.08], [0.6, 0.16, 0.08], [0.46, 0.32, 0.1], [0.28, 0.55, 0.25], [0.19, 1.3, 0.4], [0.34, 1.55, 0.06], [0.34, 1.62, 0.05], [0.22, 1.7, 0.05], [0.42, 2.14, 0.05], [0.3, 2.14, 0.04], [0.26, 2.05], [0, 2.05]]), mat); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; add(g, sph(0.07, 24, 18), trim, [Math.sin(a) * 0.385, 2.19, Math.cos(a) * 0.385]); } add(g, sph(0.11, 32, 24), trim, [0, 2.16, 0]); }
function knight(p, pos, s, mat, rot) { const g = grp(p, pos, rot, s); add(g, turn([[0, 0], [0.56, 0, 0.08], [0.56, 0.17, 0.08], [0.44, 0.34, 0.1], [0.4, 0.44, 0.05], [0, 0.46]]), mat);
  const sh = new THREE.Shape(); sh.moveTo(-0.36, 0.4); sh.bezierCurveTo(-0.48, 0.85, -0.44, 1.35, -0.12, 1.66); sh.lineTo(-0.06, 1.88); sh.lineTo(0.1, 1.7); sh.bezierCurveTo(0.34, 1.62, 0.44, 1.45, 0.62, 1.24); sh.bezierCurveTo(0.7, 1.12, 0.6, 0.98, 0.48, 1.02); sh.bezierCurveTo(0.34, 1.08, 0.2, 1.1, 0.12, 1.02); sh.bezierCurveTo(0.2, 0.84, 0.38, 0.7, 0.36, 0.4); sh.closePath(); add(g, ext(sh, 0.42, 0.13, { deg: 60 }), mat); }
scenes['chess-royal'] = (s) => {
  set(s, '#3a0f1e'); const white = lac('#efe3d6', { coatRough: 0.14 }), black = lac('#16090d'), brass = steel('#d9a06a', 0.2);
  const b = grp(s, [0, 0.1, 0], [0, 0.5, 0]); add(b, rb(9.9, 0.2, 9.9, 0.05), lac('#1d0a10'), [0, -0.02, 0]);
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) add(b, box(1.19, 0.06, 1.19), (x + z) & 1 ? lac('#2a0c15') : lac('#b98a78', { coatRough: 0.12 }), [(x - 3.5) * 1.2, 0.1, (z - 3.5) * 1.2]);
  const y = 0.13; king(b, [0.6, y, 1.8], [0, 0.2, 0], 1.18, white, brass); knight(b, [-1.8, y, 1.8], 1.22, black, [0, 0.1, 0]); queen(b, [-1.8, y, -0.6], 1.2, black, brass); rook(b, [1.8, y, -1.8], 1.2, black); pawn(b, [-3.0, y, 0.6], 1.15, black); pawn(b, [3.0, y, 0.6], 1.15, white); pawn(b, [0.6, y, -3.0], 1.1, black);
  return view([-0.1, 1.05, 0.6], 4, 15, 12.2, '#3a0f1e', { keyColor: '#ffeee0', rimColor: '#ffd0c8', rim: 4, domeColor: '#e8a8b0' }, { focus: [0.9, 1.6, 1.6], lens: 0.09 });
};

/* ---- Crate Combat: the tin robots of the game in their block castle (sizes in metres, as in kistenkampf/figuren.js) ---- */
const PAINT = { color: '#ff7a14', coat: 1, coatRough: 0.05 };
function tinRobot(p, pos, ry, { big = false, color, arm = 0.35, tilt = 0, step = 0.12 } = {}) { // forward is +z
  const g = grp(p, pos, [0, ry, tilt]), w = big ? 1.05 : 0.6, hh = big ? 1.75 : 1.32, hw = big ? 0.6 : 0.46, body = M.tin(color), tin = M.tin('#b4babd', { coatRough: 0.18 }), dark = lac('#1d1719', { coatRough: 0.2 }), yellow = M.tin('#ffb81c'), bolt = steel('#d8d2c4', 0.25);
  for (const k of [-1, 1]) { const z = k * step; limb(g, [k * w * 0.27, hh * 0.42, 0], [k * w * 0.27, 0.12, z], w * 0.12, M.tin('#8b9194')); add(g, rb(w * 0.34, 0.17, w * 0.6, 0.045), dark, [k * w * 0.27, 0.085, z + 0.05]); }
  add(g, rb(w, hh * 0.56, w * 0.68, 0.045, 6), body, [0, hh * 0.68, 0]); add(g, rb(w * 0.62, hh * 0.25, 0.05, 0.02), M.tin('#f5e2bd'), [0, hh * 0.73, w * 0.345]); add(g, rb(w * 0.44, 0.09, 0.04, 0.012), glow('#5fae35', 0.5), [-w * 0.03, hh * 0.69, w * 0.37]);
  for (const x of [-1, 1]) for (const y of [-1, 1]) add(g, sph(0.018 * (big ? 1.5 : 1), 16, 12), bolt, [x * w * 0.43, hh * (0.68 + y * 0.245), w * 0.34]);
  const key = grp(g, [0, hh * 0.7, -w * 0.34]); add(key, rcyl(0.035, 0.24, 0.01), yellow, [0, 0, -0.1], [PI / 2, 0, 0]); add(key, rb(0.4, 0.15, 0.05, 0.02), yellow, [0, 0, -0.24], [0, 0, 0.5]);
  add(g, rcyl(hw * 0.3, 0.08, 0.01), dark, [0, hh - 0.01, 0]);
  const h = grp(g, [0, hh + hw * 0.52, 0], [0, 0, 0]); add(h, rb(hw, hw * 0.92, hw, 0.05, 6), tin); add(h, rb(hw * 0.82, hw * 0.37, 0.06, 0.025), dark, [0, hw * 0.04, hw * 0.49]);
  for (const k of [-1, 1]) { add(h, sph(1, 32, 24), glow('#ffc21f', 3.4), [k * hw * 0.2, hw * 0.04, hw * 0.545], [0, 0, 0], [hw * 0.115, hw * 0.115, 0.03]); add(h, rcyl(0.075, 0.1, 0.02), body, [k * hw * 0.56, 0, 0], [0, 0, PI / 2]); }
  add(h, rcyl(0.018, 0.24, 0.004), dark, [0, hw * 0.6, 0]); add(h, sph(0.066, 32, 24), lac('#e0301f'), [0, hw * 0.6 + 0.16, 0]);
  if (big) for (const k of [-1, 1]) { const c = grp(g, [k * 0.7, 1.24, 0.05], [PI / 2 - 0.12, 0, 0]); add(c, rcyl(0.155, 0.66, 0.03), tin); add(c, rcyl(0.2, 0.26, 0.03), yellow, [0, 0.42, 0]); add(c, rcyl(0.13, 0.03, 0.005), dark, [0, 0.55, 0]); }
  else { limb(g, [0.33, 1.02, 0], [0.4, 0.8, 0.1], 0.07, tin); limb(g, [-0.33, 1.05, 0], [-0.4, 1.0, 0.24], 0.07, tin); limb(g, [0.4, 0.8, 0.1], [0.38, 0.74, 0.3], 0.06, tin); add(g, sph(0.08, 24, 18), dark, [0.38, 0.73, 0.34]);
    const c = grp(g, [-0.4, 1.02, 0.28], [PI / 2 - arm * 0.2, 0, 0]); add(c, rcyl(0.1, 0.5, 0.02), dark, [0, 0.16, 0]); add(c, rcyl(0.118, 0.07, 0.015), yellow, [0, 0.38, 0]); add(c, rcyl(0.07, 0.03, 0.005), glow('#ffb52a', 4), [0, 0.415, 0]); }
  return { g, h };
}
const hit = (p, R, seed, pos, rot, d = 0.035, n = 9) => { add(p, K.splat(R, seed, { n, depth: d }), PAINT, pos, rot); const q = rng(seed * 3); for (let i = 0; i < 6; i++) { const a = q(0, 6.28), e = R * q(1.05, 1.5); const m = grp(p, pos, rot); add(m, sph(R * q(0.05, 0.12), 20, 14), PAINT, [Math.cos(a) * e, Math.sin(a) * e, 0], [0, 0, 0], [1, 1, 0.35]); } };
scenes.kistenkampf = (s) => {
  const q = rng(8), tile = 1.25; for (let x = -9; x < 9; x++) for (let z = -11; z < 4; z++) add(s, box(tile, 0.1, tile), (x + z) & 1 ? lac('#a87850', { coat: 0.6, coatRough: 0.25 }) : lac('#e2d0b0', { coat: 0.6, coatRough: 0.25 }), [(x + 0.35) * tile, -0.05, z * tile]);
  // castle: cream wall with coloured blocks, tower with a red roof, giant pencils
  const cream = M.satin('#ecd6a8'), C = { r: M.satin('#cf2c1d'), t: M.satin('#0b8a94'), y: M.satin('#f7ae17'), o: M.satin('#ee5a12'), c: cream };
  const W = grp(s, [0, 0, -9.2]); for (let i = 0; i < 14; i++) for (let y = 0; y < 2; y++) add(W, rb(1.66, 0.82, 0.8, 0.05), cream, [(i - 6.5) * 1.7 + (y ? 0.4 : 0), 0.42 + y * 0.84, 0]); [...'r.tyo.rtcy.ort'].forEach((c, i) => { if (c !== '.') add(W, rb(q(0.9, 1.4), q(0.4, 0.75), 0.7, 0.05), C[c], [(i - 6.5) * 1.7, 1.98, 0], [0, q(-0.1, 0.1), 0]); });
  const T = grp(s, [-2.75, 0, -6.4], [0, 0.35, 0]); add(T, rb(1.5, 1.5, 1.5, 0.06), C.y, [0, 0.75, 0]); add(T, rb(1.3, 1.9, 1.3, 0.06), cream, [0, 2.45, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) add(T, rb(0.36, 0.34, 0.36, 0.04), C.t, [x * 0.5, 3.56, z * 0.5]); add(T, turn([[0, 0], [0.95, 0, 0.06], [0, 1.5, 0.05]]), C.r, [0, 3.45, 0]); add(T, rb(0.4, 0.62, 0.06, 0.03), lac('#241a1c'), [0, 2.5, 0.64]);
  for (let i = 0; i < 5; i++) add(s, rb(2.6, 0.34, 0.6, 0.04), i & 1 ? cream : C.y, [4.0, 0.17 + i * 0.34, -5.2 - i * 0.55]);
  const wood = M.wood('#a5683a', '#5f3517'); K.crate(s, [1.72, 0.5, -0.35], [0, -0.35, 0], 1.0, wood); K.crate(s, [2.55, 0.5, -1.15], [0, 0.2, 0], 1.0, wood); K.crate(s, [2.2, 1.41, -0.85], [0, -0.1, 0], 0.82, wood); K.crate(s, [-2.05, 0.45, -1.2], [0, 0.45, 0], 0.9, wood);
  // the robots, one of them freshly hit
  const B = tinRobot(s, [0.85, 0, -0.95], 0.18, { big: true, color: '#4a6aa6', tilt: -0.05 }); hit(B.g, 0.34, 4, [0.2, 1.34, 0.375], [0, 0, 0.4]); hit(B.h, 0.15, 9, [0.17, 0.2, 0.3], [0, 0, 0], 0.03, 7);
  const A = tinRobot(s, [-0.5, 0, 0.75], -0.5, { color: '#c93a25' }); hit(A.h, 0.12, 6, [0.13, 0.17, 0.225], [0, 0, 1], 0.03, 7);
  hit(s, 0.55, 12, [0.75, 0.0, 0.75], [-PI / 2, 0, 0.3], 0.03, 11); hit(s, 0.4, 15, [-2.0, 0.0, 0.5], [-PI / 2, 0, 1.3], 0.03, 10); hit(s, 0.27, 5, [1.6, 0.62, 0.155], [0, -0.35, 0.2], 0.03);
  for (const [x, y, z, r] of [[0.55, 1.75, 0.1, 0.075], [0.32, 1.98, 0.0, 0.045], [0.42, 2.2, -0.2, 0.045], [1.25, 1.85, -0.2, 0.06], [1.42, 2.1, -0.3, 0.035], [0.45, 1.5, 0.3, 0.035], [1.1, 2.28, -0.3, 0.03]]) add(s, sph(r, 32, 24), PAINT, [x, y, z]);
  const sky = M.print((c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a3a86'); g.addColorStop(0.55, '#1f74c8'); g.addColorStop(1, '#8fd0ea'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { coat: 0, kind: 0 }); add(s, new THREE.PlaneGeometry(110, 27), sky, [0, 12, -44]);
  const cloud = { color: '#ffffff', rough: 1, glow: '#cfe2f5', glowPower: 0.45 }; const c1 = grp(s, [0, 0, -22], [0, 0, 0], [1, 1, 0.4]); K.puff(c1, [[5.2, 8.0, 0, 1.0], [6.6, 8.3, 0, 1.4], [8.2, 7.9, 0, 1.1], [3.9, 7.7, 0, 0.6]], cloud, { k: 0.5, bump: 0.3, cell: 0.09 }); K.puff(c1, [[-1.6, 9.6, 0, 0.8], [-0.3, 9.9, 0, 1.1], [1.0, 9.5, 0, 0.7]], cloud, { k: 0.5, bump: 0.3, cell: 0.09 }); K.puff(c1, [[-10, 7.2, 0, 1.0], [-8.7, 7.5, 0, 1.2], [-7.5, 7.0, 0, 0.7]], cloud, { k: 0.5, bump: 0.3, cell: 0.09 });
  return cam([0.18, 0.92, 0], 0, 5, 4.9, { fov: 38, lens: 0.03, vignette: 0.5, exposure: 0.96, back: '#1560b4', light: light({ key: 2.5, keyDir: [-0.95, 0.8, 0.6], keySize: [0.12, 0.12], keyColor: '#ffe8cc', rim: 3.2, rimDir: [0.9, 1.0, -0.8], rimColor: '#ffe0b8', dome: 0.2, domeColor: '#8fb4f0' }), focus: [-0.4, 1.4, 0.8] });
};

/* ---- Block Grid: enamelled steel blocks in a slate tray ---- */
scenes.rasterbau = (s) => {
  set(s, '#122844'); const N = 7, u = 0.62, t = grp(s, [0, 0.16, 0], [0, 0.62, 0]);
  add(t, rb(N * u + 0.36, 0.3, N * u + 0.36, 0.06), lac('#0c1726')); const well = { color: '#1c3352', coat: 0.8, coatRough: 0.2 }, C = { a: lac('#4f8df0'), b: lac('#dfe8f4'), c: lac('#ff7458'), d: lac('#1f4f9c') };
  const map = ['a a . d d d b', 'a a . . d b b', 'c . . . . b .', 'c c . . . . a', 'c b b . . a a', 'd d b b . a c', 'd d d b c c c'].map((l) => l.split(' '));
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { const x = (i - 3) * u, z = (k - 3) * u, c = map[k][i]; add(t, box(u - 0.05, 0.02, u - 0.05), well, [x, 0.155, z]); if (c !== '.') add(t, rb(u - 0.035, 0.5, u - 0.035, 0.06, 4), C[c], [x, 0.4, z]); }
  const h = grp(t, [0, 1.75, 0], [0.06, 0, -0.1]); for (const [x, z] of [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]]) { add(h, rb(u - 0.035, 0.5, u - 0.035, 0.06, 4), C.c, [x * u, 0, z * u]); add(t, box(u - 0.05, 0.012, u - 0.05), glow('#ff7458', 1.1), [x * u, 0.17, z * u]); }
  return view([0, 0.5, 0.1], 0, 34, 11.2, '#122844', { rimColor: '#a9ccff', domeColor: '#9cc0ff', keyDir: [-0.7, 1.5, 0.3] }, { focus: [0, 0.9, 0.6] });
};

/* ---- Word Agents: files on a dark table, one of them under the lens ---- */
scenes['word-agents'] = (s) => {
  set(s, '#451813', { rough: 0.35 });
  const face = (bg, fg, mark) => M.print((c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = fg; c.lineWidth = 14; c.strokeRect(50, 60, w - 100, h - 120); if (mark === 'key') { c.lineWidth = 64; c.beginPath(); c.arc(330, 512, 130, 0, 7); c.stroke(); c.fillRect(455, 480, 360, 64); c.fillRect(640, 512, 60, 150); c.fillRect(750, 512, 60, 120); } else { c.fillRect(150, 560, w - 300, 150); c.globalAlpha = 0.45; c.fillRect(150, 300, 360, 46); c.fillRect(150, 390, 230, 46); } }, { coat: 0.35, coatRough: 0.4 });
  const mats = { p: face('#d8c9b6', '#3a211b'), r: face('#b8352a', '#ffe3d6'), b: face('#26425f', '#dbe8f4'), k: face('#120c0b', '#e9b98f', 'key') };
  const rows = ['pbpr', 'rpkb', 'bppr', 'prbp'], q = rng(5), tb = grp(s, [0, 0, 0], [0, 0.32, 0]);
  rows.forEach((l, z) => [...l].forEach((c, x) => { if (c === 'k') return; const g = K.card2(1.5, 1.0, 0.05, 0.05); add(tb, g, [mats[c], M.card('#cbb9a4')], [(x - 1.6) * 1.68, 0.035, (z - 1.4) * 1.17], [-PI / 2, 0, q(-0.05, 0.05)]); }));
  const L = grp(tb, [0.5, 0.85, -0.1], [-0.9, -0.1, 0.05]); add(L, K.card2(3.0, 2.0, 0.06, 0.08), [mats.k, lac('#2a1815')]);
  // lens in front of the lifted card
  const lens = grp(s, [0.62, 1.75, 1.0], [-0.72, 0.1, -0.7]); add(lens, new THREE.TorusGeometry(0.98, 0.085, 24, 96), steel('#c98f62', 0.18)); add(lens, sph(1, 80, 50), M.glass('#fff4ec', 0.05, { ior: 1.06 }), [0, 0, 0], [0, 0, 0], [0.93, 0.93, 0.1]); const st = grp(lens, [0, -1.02, 0]); add(st, turn([[0, -1.9], [0.12, -1.88, 0.05], [0.13, -0.5, 0.1], [0.08, -0.42, 0.03], [0.08, 0, 0], [0, 0]]), lac('#1b0f0d')); add(st, rcyl(0.11, 0.14, 0.02), steel('#c98f62', 0.18), [0, -0.38, 0]);
  return view([0.15, 0.55, 0.35], -4, 38, 10.6, '#451813', { keyColor: '#ffe2c6', key: 1.9, rimColor: '#ff9d84', domeColor: '#ffab98' }, { focus: [0.8, 1.2, 0.4] });
};

/* ---- Sketch & Guess: a drawing in progress on midnight paper ---- */
scenes.scribble = (s) => {
  set(s, '#171f4c', { rough: 0.5 });
  const sheet = M.print((c, w, h) => { c.fillStyle = '#1a2254'; c.fillRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round'; const X = (x) => x * w, Y = (y) => y * h; const line = (col, lw, pts) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke(); };
    const ring = (x, y, r, a = 0, b = 7) => { c.beginPath(); c.ellipse(X(x), Y(y), w * r, h * r * 1.42, 0, a, b); c.stroke(); }; const ink = '#f2efff'; c.strokeStyle = ink; c.lineWidth = 17;
    ring(0.27, 0.6, 0.155); ring(0.272, 0.602, 0.147); ring(0.27, 0.6, 0.02); c.strokeStyle = '#ff7d63'; c.lineWidth = 19; ring(0.735, 0.6, 0.155, -2.6, 2.3); c.strokeStyle = ink; c.lineWidth = 17;
    line(ink, 17, [[0.27, 0.6], [0.4, 0.33], [0.63, 0.32], [0.49, 0.62], [0.27, 0.6]]); line(ink, 17, [[0.49, 0.62], [0.375, 0.24]]); line(ink, 21, [[0.32, 0.235], [0.43, 0.23]]); line(ink, 17, [[0.735, 0.6], [0.61, 0.23], [0.69, 0.2], [0.715, 0.25]]); ring(0.49, 0.62, 0.03);
  }, { coat: 0.12, coatRough: 0.6, kind: 0 });
  const p = grp(s, [-0.1, 0.05, 0], [0, 0.2, 0]); for (let i = 2; i >= 1; i--) add(p, box(6.7, 0.02, 4.7), { color: i & 1 ? '#c9cbe6' : '#8f95c4', rough: 1 }, [0.05 * i, -0.02 * i, 0.03 * i], [0, 0.05 * i * (i & 1 ? -1 : 1), 0]);
  add(p, K.card2(6.6, 4.64, 0.03, 0.05), [sheet, M.card('#c9cbe6')], [0, 0.015, 0], [-PI / 2, 0, 0]);
  const pc = pencil(p, 4.6, 0.23, { barrel: lac('#ff6b4f', { coatRough: 0.05 }), wood: M.wood('#c99a6a', '#8f6238', { scale: 2 }), lead: lac('#1b1420'), ferrule: steel('#cfd2e8', 0.18), rubber: lac('#141a40') }); pc.position.set(1.0, 0.04, 1.02); pc.rotation.set(-0.42, 0, -0.62);
  return view([0.35, 0.7, 0.15], 0, 40, 10.6, '#171f4c', { keyColor: '#fff0e4', key: 1.7, keyDir: [-1.0, 1.0, 0.1], rimColor: '#aab8ff', domeColor: '#a9b7ff' }, { focus: [0.6, 0.2, 0.6] });
};

/* ---- City Country River: a dark globe with lit cities and one river ---- */
scenes['stadt-land'] = (s) => {
  set(s, '#12312a'); const R = 1.75, g = grp(s, [0, 2.25, 0], [0.18, 0, -0.34]);
  const land = (x, y, z) => noise(x * 1.7 + 3.1, y * 1.7 + 8.3, z * 1.7 + 5.7) * 0.66 + noise(x * 4.1 + 1, y * 4.1, z * 4.1 + 2) * 0.24 + noise(x * 9 + 4, y * 9 + 2, z * 9) * 0.1;
  add(g, sph(R, 160, 110), lac('#0a3a3c', { coatRough: 0.05 })); add(g, lump((x, y, z) => { const h = land(x, y, z) - 0.515; return R * (h > 0 ? 1.012 + Math.min(h, 0.12) * 0.22 : 0.985 + Math.max(h, -0.05) * 0.2); }, 300), { color: '#5f9e6e', kind: 7, coat: 0.5, coatRough: 0.4 });
  const q = rng(21); let n = 0; for (let i = 0; i < 2600 && n < 260; i++) { const a = Math.asin(q(-0.9, 0.95)), o = q(-1.7, 1.7), d = [Math.sin(o) * Math.cos(a), Math.sin(a), Math.cos(o) * Math.cos(a)]; if (land(...d) < 0.545 || noise(d[0] * 5 + 9, d[1] * 5, d[2] * 5) < 0.52) continue; n++; add(g, sph(q(0.012, 0.03), 8, 6), glow('#ffd9a0', 5), d.map((c) => c * R * 1.028)); }
  const brass = steel('#cda06a', 0.18); const ring = new THREE.TorusGeometry(R + 0.2, 0.05, 20, 140, PI * 1.12); add(g, ring, brass, [0, 0, 0], [0, 0, PI / 2 - PI * 0.06]); for (const y of [-1, 1]) limb(g, [0, y * R * 0.98, 0], [0, y * (R + 0.24), 0], 0.05, brass);
  add(s, turn([[0, 0], [0.95, 0, 0.05], [0.95, 0.1, 0.05], [0.3, 0.2, 0.15], [0.1, 0.42, 0.05], [0, 0.42]]), brass, [0.12, 0, 0]);
  // three markers: city, country, river
  for (const [la, lo, c] of [[34, -28, '#ff7a5c'], [8, 32, '#ffd08a'], [52, 26, '#8fdcff']]) { const m = onBall(g, R * 1.01, la, lo); limb(m, [0, 0, 0], [0, 0.42, 0], 0.016, steel('#ddd')); add(m, sph(0.11, 32, 24), lac(c), [0, 0.5, 0]); }
  return view([0, 1.55, 0], 0, 8, 11.6, '#12312a', { keyColor: '#fff0dc', key: 1.9, rimColor: '#9ff0d0', rim: 3, domeColor: '#8fe0c4' }, { focus: [0, 2.3, 1.5] });
};

/* ---- Drop Stack: glass and lacquer blocks, one piece coming down ---- */
scenes.stapelwerk = (s) => {
  set(s, '#241645'); const u = 0.66, g = grp(s, [0, 0.04, 0], [0, -0.42, 0]);
  const C = { v: { ...M.glass('#a98cff', 0.7), glow: '#7a4cff', glowPower: 0.16 }, w: lac('#ece6ff'), k: lac('#ff6d6a'), d: lac('#5a35bd'), i: { ...M.glass('#a5dcff', 0.6), glow: '#4f9cff', glowPower: 0.14 }, p: lac('#a35fe0') };
  const cube = (p, x, y, m, z = 0) => add(p, rb(u - 0.025, u - 0.025, u - 0.025, 0.075, 5), m, [x * u, y * u, z]);
  const rows = ['kkwd.iid', 'kvwd.ppi', 'vvww.ppi', 'v.....dd'];
  rows.forEach((l, y) => [...l].forEach((c, x) => { if (c !== '.') cube(g, x - 3.5, y + 0.5, C[c]); }));
  const f = grp(g, [0, 0, 0]); for (const [x, y] of [[0.5, 4.75], [0.5, 5.75], [0.5, 6.75], [-0.5, 6.75]]) cube(f, x, y - 0.35, { ...C.k, glow: '#ff5a50', glowPower: 0.35 });
  add(g, box(u * 0.9, 0.012, u * 0.9), glow('#ff6d6a', 2.2), [0.5 * u, 0.012, 0]); for (const x of [-0.42, 0.42]) add(g, box(0.012, 2.4, 0.012), glow('#ff8f88', 0.9), [(0.5 + x) * u, 1.55, u * 0.45]);
  return view([0, 1.95, 0], 0, 12, 12.2, '#241645', { keyColor: '#fff0ff', key: 1.8, rimColor: '#c4a8ff', rim: 3, domeColor: '#b79bff', dome: 0.28 }, { lens: 0.03 });
};

/* ---- Snake Fight: two patterned snakes circling in a dark arena ---- */
function serpent(p, pts, r, base, mark, { head = 1 } = {}) {
  const seg = 1100, rad = 72; const g = sweep(pts, (t) => r * (t < 0.42 ? 0.1 + 0.9 * Math.pow(t / 0.42, 0.75) : 1 - 0.32 * Math.max(0, (t - 0.86) / 0.14)), { seg, radial: rad });
  // diamond pattern: every quad picks the ground or the marking
  const idx = Array.from(g.index.array), A = [], B = []; for (let i = 0; i < seg; i++) for (let k = 0; k < rad; k++) { const o = (i * rad + k) * 6, u = ((i / 52) % 1) - 0.5, v = Math.abs((((k + 0.5) / rad * 4) % 1) - 0.5); (Math.abs(u) * 1.1 + v < 0.36 && Math.abs(u) * 1.1 + v > 0.13 ? B : A).push(...idx.slice(o, o + 6)); }
  g.setIndex([...A, ...B]); g.clearGroups(); g.addGroup(0, A.length, 0); g.addGroup(A.length, B.length, 1); add(p, g, [base, mark]);
  const c = g.userData.curve, e = c.getPointAt(1), d = c.getTangentAt(1); const h = grp(p, e.toArray()); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); h.scale.setScalar(r * head);
  add(h, clay(D.blend(0.35, D.ell(0, 0.02, 0.35, 0.95, 0.62, 1.0), D.ell(0, -0.06, 1.35, 0.62, 0.42, 0.85), D.cone([0, 0, -0.7], [0, 0, 0.2], 0.68, 0.74)), [-1.3, -1, -1.6], [1.3, 1, 2.5], 0.045), base);
  add(h, clay(D.blend(0.2, D.cone([0, 0.5, -0.5], [0, 0.44, 0.7], 0.15, 0.12), D.cone([0, 0.44, 0.7], [0, 0.27, 1.6], 0.12, 0.04)), [-0.4, 0, -0.8], [0.4, 0.8, 2], 0.04), mark);
  for (const x of [-1, 1]) { add(h, sph(1, 28, 20), glow('#ffcf7a', 1.6), [x * 0.68, 0.24, 0.92], [0, x * 0.9, x * -0.25], [0.17, 0.13, 0.08]); add(h, sph(1, 20, 14), { color: '#050505', coat: 1, coatRough: 0.03 }, [x * 0.725, 0.25, 0.95], [0, x * 0.9, 0], [0.035, 0.12, 0.05]); }
}
scenes.schlangenrevier = (s) => {
  set(s, '#0b2f2e', { rough: 0.2, gloss: 1 }); for (const [r, w] of [[3.5, 0.03], [1.15, 0.02]]) add(s, new THREE.TorusGeometry(r, w, 10, 160), glow('#4fd8c4', 0.8), [0, 0.015, 0], [PI / 2, 0, 0]);
  const arc = (a0, a1, r0, r1, y = 0.42, lift = 0) => Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t; return [Math.sin(a) * r, y + lift * Math.max(0, t - 0.72) ** 1.3 * 6, Math.cos(a) * r * 0.86]; });
  serpent(s, arc(0.1, 5.15, 3.0, 2.15, 0.42, 0.72), 0.46, lac('#0f6f66', { coatRough: 0.12 }), lac('#c9f5e4', { coatRough: 0.12 }), { head: 1.15 });
  serpent(s, arc(6.0, 1.0, 2.1, 1.75, 0.38, 0.66), 0.4, lac('#3a1e16', { coatRough: 0.1 }), lac('#ff7a4e', { coatRough: 0.12 }), { head: 1.18 });
  const q = rng(4); for (let i = 0; i < 9; i++) { const a = q(0, 6.28), r = q(0.1, 0.9); add(s, sph(q(0.07, 0.13), 24, 18), glow(['#ffd39a', '#8ff5dd', '#ff9a76'][i % 3], 2.4), [Math.sin(a) * r, 0.13, Math.cos(a) * r]); }
  return view([0, 0.0, 0.35], 0, 34, 11.0, '#0b2f2e', { keyColor: '#f2fff8', key: 1.8, rimColor: '#9ffff0', rim: 2.8, domeColor: '#7fdccd' }, { focus: [0, 0.6, 1.4] });
};

/* ---- Snake: a graphic snake on a grid ---- */
scenes.snake = (s) => {
  set(s, '#15291a'); const u = 0.62, b = grp(s, [0, 0.12, 0], [0, 0.5, 0]), W = 9, H = 8; add(b, rb(W * u + 0.4, 0.24, H * u + 0.4, 0.05), lac('#0a140d'));
  for (let x = 0; x < W; x++) for (let z = 0; z < H; z++) add(b, box(u - 0.045, 0.02, u - 0.045), { color: (x + z) & 1 ? '#244030' : '#1d3527', coat: 0.9, coatRough: 0.18 }, [(x - 4) * u, 0.125, (z - 3.5) * u]);
  const path = [[0, 6], [1, 6], [2, 6], [2, 5], [2, 4], [1, 4], [1, 3], [1, 2], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [4, 5], [5, 5], [6, 5], [6, 4], [6, 3]]; const P = ([x, z]) => [(x - 4) * u, 0.4, (z - 3.5) * u];
  path.forEach((c, i) => { const t = i / (path.length - 1), m = lac(new THREE.Color('#256b45').lerp(new THREE.Color('#b4f5c0'), t).getStyle(), { coatRough: 0.1 }); add(b, rb(u - 0.04, 0.5, u - 0.04, 0.1, 5), m, P(c)); if (i) { const a = P(c), d = P(path[i - 1]); add(b, rb(a[0] === d[0] ? u - 0.12 : 0.3, 0.42, a[2] === d[2] ? u - 0.12 : 0.3, 0.04, 3), m, [(a[0] + d[0]) / 2, 0.4, (a[2] + d[2]) / 2]); } });
  const h = P(path.at(-1)); for (const x of [-0.13, 0.13]) add(b, rb(0.09, 0.03, 0.22, 0.014), lac('#0a140d'), [h[0] + x, 0.655, h[2] - 0.1]);
  add(b, rb(u * 0.62, u * 0.62, u * 0.62, 0.08, 6), glow('#ff5a3c', 2.6), [2 * u, 0.42, -2.5 * u], [0, 0.5, 0]); add(b, box(u - 0.05, 0.012, u - 0.05), glow('#ff5a3c', 0.7), [2 * u, 0.137, -2.5 * u]);
  return view([0, 0.1, 0.35], 0, 40, 10.6, '#15291a', { keyColor: '#fbffe8', key: 1.8, rimColor: '#c4ffd6', domeColor: '#a8dcb8' });
};

/* ---- Cell Rush: the patterned cells of the game from above, a big one on the hunt ---- */
const cellSkin = (type, a, b) => M.print((c, w, h) => { // same formulas as js/games/zellkampf/skins.js
  const second = (x, y) => { const d = Math.hypot(x, y); return { plain: false, rings: (d > 0.3 && d < 0.44) || (d > 0.62 && d < 0.72), dots: Math.hypot(((x * 3.2 + 40.5) % 1) - 0.5, ((y * 3.2 + 40.5) % 1) - 0.5) < 0.42 - d * 0.32, split: x * 0.8 + y * 0.6 > 0.14 * Math.sin((y * 0.8 - x * 0.6) * 5), stripes: Math.abs((((x + y) * 1.9 + 40) % 1) - 0.5) < 0.24, cross: Math.abs(d - 0.5) < 0.055 || (Math.min(Math.abs(x), Math.abs(y)) < 0.05 && d > 0.3 && d < 0.74) }[type]; };
  const rgb = (t) => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)), A = rgb(a), B = rgb(b), img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let k = 0; for (const o of [0.25, 0.75]) for (const e of [0.25, 0.75]) k += second(((x + o) / w * 2 - 1), ((y + e) / h * 2 - 1)) ? 0.25 : 0; const d = Math.hypot(x / w * 2 - 1, y / h * 2 - 1), m = 0.56 + 0.26 * d * d, i = (y * w + x) * 4; for (let n = 0; n < 3; n++) img.data[i + n] = (A[n] + (B[n] - A[n]) * k) * m; img.data[i + 3] = 255; }
  c.putImageData(img, 0, 0); }, { coat: 0.7, coatRough: 0.07, bump: 0.1 });
function gameCell(p, [x, z], r, type, a, b, { seed = 1, spin = 0, pull = 0, dir = 0 } = {}) { // pull stretches the membrane towards dir
  const g = grp(p, [x, 0, z], [0, spin, 0]), R = (t) => r * (1 + 0.009 * Math.sin(t * 5 + seed) + 0.006 * Math.sin(t * 9 + seed * 2.3) + pull * Math.exp(-((((t - dir + 3 * PI) % (2 * PI)) - PI) ** 2) / 0.35)), N = 128, L = 14, pos = [0, r * 0.2 + 0.08, 0], uv = [0.5, 0.5], idx = [];
  for (let l = 1; l <= L; l++) for (let i = 0; i < N; i++) { const t = i / N * 2 * PI, k = l / L, q = R(t) * k; pos.push(Math.cos(t) * q, 0.08 + r * 0.2 * Math.sqrt(1 - k * k * 0.96), -Math.sin(t) * q); uv.push(0.5 + Math.cos(t) * k / 2, 0.5 + Math.sin(t) * k / 2); }
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(0, 1 + i, 1 + j); for (let l = 0; l < L - 1; l++) { const o = 1 + l * N, u = o + N; idx.push(o + i, u + i, u + j, o + i, u + j, o + j); } }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(idx); m.computeVertexNormals(); add(g, m, cellSkin(type, a, b));
  const ring = Array.from({ length: 72 }, (_, i) => { const t = i / 72 * 2 * PI; return [Math.cos(t) * R(t), 0.1, -Math.sin(t) * R(t)]; }); add(g, sweep(ring, 0.034 + r * 0.03, { seg: 260, radial: 20, closed: true }), { color: a, coat: 0.7, coatRough: 0.12, glow: a, glowPower: 0.7 }); return g;
}
scenes.zellkampf = (s) => {
  set(s, '#1b0e23', { back: -14, y: -0.12, gloss: 0.6, rough: 0.35 }); const line = { color: '#5a3a68', rough: 1 }; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 2; z++) for (const [w, d] of [[0.26, 0.018], [0.018, 0.26]]) add(s, box(w, 0.004, d), line, [x * 1.9 + 0.5, -0.115, z * 1.9 + 0.3]);
  gameCell(s, [-1.75, -0.75], 1.62, 'dots', '#e0407f', '#5a1035', { seed: 1.4, pull: 0.07, dir: 0.12 });
  gameCell(s, [1.35, -1.0], 0.66, 'stripes', '#f5c12c', '#2a2310', { seed: 2.2 }); gameCell(s, [2.75, -2.0], 0.5, 'split', '#efe7d8', '#c5323a', { seed: 3.1 }); gameCell(s, [2.75, -0.35], 0.42, 'rings', '#3f7fe0', '#a9c9ff', { seed: 4 }); gameCell(s, [0.45, -2.12], 0.34, 'dots', '#7fae3c', '#d9ee9a', { seed: 5 }); gameCell(s, [0.75, 0.45], 0.3, 'cross', '#7a5be0', '#e3d8ff', { seed: 6 }); gameCell(s, [3.6, -1.15], 0.24, 'plain', '#ee5d4c', '#ee5d4c', { seed: 7 });
  // spiked disc
  const v = grp(s, [2.2, 0, 0.85]), n = 22, bone = lac('#f1e8da', { glow: '#f1e8da', glowPower: 0.18 }); add(v, rcyl(0.5, 0.2, 0.06), lac('#2b2030'), [0, 0.08, 0]); add(v, new THREE.TorusGeometry(0.5, 0.045, 18, 90), bone, [0, 0.14, 0], [PI / 2, 0, 0]); add(v, new THREE.TorusGeometry(0.27, 0.018, 12, 70), lac('#8d8093'), [0, 0.185, 0], [PI / 2, 0, 0]); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; const k = grp(v, [0, 0.12, 0], [0, a, 0]); add(k, new THREE.ConeGeometry(0.062, 0.24, 20), bone, [0.63, 0, 0], [0, 0, -PI / 2]); }
  const q = rng(17), F = ['#e0745c', '#d8a94e', '#86b678', '#5aa5b4', '#8b86d2', '#e8dcee'].map((c) => glow(c, 1.1)); for (let i = 0; i < 150; i++) { const x = q(-4.8, 4.8), z = q(-4.2, 3.4); add(s, sph(q(0.022, 0.044), 18, 12), F[i % 6], [x, -0.05, z]); }
  return view([0.05, 0, 0.42], 0, 77, 11.4, '#1d0f26', { key: 2.0, keyDir: [-0.8, 1.2, -0.55], keySize: [0.07, 0.07], keyColor: '#fff2ee', rimColor: '#d9b8ff', rimSize: [0.1, 0.1], rim: 1.2, domeColor: '#c9a8ff', dome: 0.3 }, { lens: 0.02 });
};

/* ---- Card Storm: numbered cards caught in a whirl ---- */
scenes.kartensturm = (s) => {
  set(s, '#3f0f1a', { back: -8 }); const cols = { r: ['#a81f33', '#ffe4dc'], b: ['#1c3f63', '#dcebf7'], g: ['#d79a4e', '#2c1408'], w: ['#e9ddd2', '#5b1020'], k: ['#171014', '#ff8f7f'] };
  const face = (c, t) => { const [bg, fg] = cols[c]; return M.print((x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.globalAlpha = 0.14; x.beginPath(); x.moveTo(0, h); x.lineTo(w, h * 0.42); x.lineTo(w, h); x.fill(); x.globalAlpha = 1; x.save(); x.translate(w / 2, h / 2); x.scale(1.42, 1); x.font = `800 640px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 30); x.restore(); x.save(); x.translate(130, 130); x.scale(1.42, 1); x.font = `800 150px ${FONT}`; x.textAlign = 'center'; x.fillText(t, 0, 40); x.restore(); }, { coat: 0.9, coatRough: 0.14 }); };
  const list = [['r', '7'], ['b', '3'], ['g', '5'], ['k', '9'], ['w', '2'], ['b', '8'], ['r', '4'], ['g', '1'], ['k', '6'], ['w', '0'], ['r', '2'], ['b', '5'], ['g', '8'], ['k', '3'], ['w', '7'], ['r', '9']];
  const put = (p, r, i, k, sc = 1) => { const g = K.bend(subdiv(1.25, 1.78, 0.025, 0.12, 26), k || 0.001); const o = grp(s, p, r, sc); add(o, g, [face(...list[i]), lac('#241318')]); };
  put([-0.15, 2.5, 1.5], [-0.1, 0.12, 0.14], 0, 0.12, 1.28); put([-1.75, 2.0, 0.7], [-0.15, 0.5, 0.42], 1, 0.22, 1.12); put([1.55, 2.25, 0.8], [0.0, -0.45, -0.3], 2, 0.2, 1.14); put([0.75, 3.75, -0.2], [0.25, -0.2, -0.5], 3, 0.25); put([-1.15, 3.7, -0.3], [0.1, 0.35, 0.65], 4, 0.25); put([2.75, 3.3, -0.9], [0.2, -0.8, -0.75], 5, 0.3, 0.95); put([-2.95, 3.1, -0.8], [0, 0.85, 0.9], 6, 0.3, 0.95); put([0.4, 1.05, 0.4], [-0.75, 0.1, -0.2], 8, 0.15); put([-2.6, 0.85, -0.3], [-0.9, 0.3, 0.7], 9, 0.2, 0.9); put([2.65, 1.1, -0.2], [-0.8, -0.3, -0.7], 10, 0.2, 0.9); put([-0.2, 0.05, 2.2], [-PI / 2, 0, 0.5], 11, 0.001); put([1.9, 0.05, 1.7], [-PI / 2, 0, -0.4], 12, 0.001);
  return view([0, 1.75, 0], 0, 8, 12.4, '#3f0f1a', { keyColor: '#fff0e4', key: 1.8, rimColor: '#ff9ba6', rim: 3, domeColor: '#ff9aa4' }, { focus: [0, 2.5, 1.5], lens: 0.1 });
};

/* ---- Skyline Tycoon: a metropolis at night, standing on a board ---- */
scenes.mietkoenig = (s) => {
  set(s, '#14233b'); const b = grp(s, [0, 0.14, 0], [0, 0.72, 0]), S = 5.6; add(b, rb(S, 0.28, S, 0.06), lac('#0c1524')); add(b, box(S - 1.7, 0.02, S - 1.7), { color: '#0a111d', coat: 1, coatRough: 0.1 }, [0, 0.15, 0]);
  const strip = ['#ff7a5c', '#8fb6ff', '#f3c98b', '#c08cf0', '#79d6c0']; for (let side = 0; side < 4; side++) { const g = grp(b, [0, 0.145, 0], [0, side * PI / 2, 0]); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.66; add(g, box(0.62, 0.02, 0.74), lac('#24364f', { coatRough: 0.25 }), [x, 0, S / 2 - 0.43]); if (i % 3 !== 2) add(g, box(0.62, 0.05, 0.16), { color: strip[(side * 2 + (i / 3 | 0)) % 5], coat: 1, coatRough: 0.1 }, [x, 0.012, S / 2 - 0.72]); } }
  const q = rng(17), lit = [glow('#ffd79a', 3.2), glow('#ffbf73', 2.6), glow('#cfe2ff', 2.2)], body = [lac('#1d2c45', { coatRough: 0.14 }), lac('#2a3a55', { coatRough: 0.14 }), lac('#141d2f', { coatRough: 0.1 })];
  const tower = (x, z, w, d, h, m, cap) => { const g = grp(b, [x, 0.15, z]); add(g, rb(w, h, d, 0.02, 2), m, [0, h / 2, 0]); const fl = Math.floor((h - 0.16) / 0.13), nx = Math.max(2, Math.round(w / 0.12)), nz = Math.max(2, Math.round(d / 0.12)); for (let f = 0; f < fl; f++) { for (let i = 0; i < nx; i++) if (q() < 0.5) add(g, box(w / nx * 0.6, 0.062, 0.01), lit[q() * 3 | 0], [(i + 0.5) / nx * (w - 0.05) - (w - 0.05) / 2, 0.13 + f * 0.13, d / 2 + 0.002]); for (let i = 0; i < nz; i++) if (q() < 0.42) add(g, box(0.01, 0.062, d / nz * 0.6), lit[q() * 3 | 0], [-w / 2 - 0.002, 0.13 + f * 0.13, (i + 0.5) / nz * (d - 0.05) - (d - 0.05) / 2]); } cap?.(g, h); };
  const gold = steel('#e6b070', 0.16), spire = (g, h) => { add(g, turn([[0.2, 0], [0.12, 0.3, 0.05], [0.03, 0.5], [0.012, 1.0], [0, 1.0]], 24), gold, [0, h, 0]); }, top = (g, h) => add(g, box(0.3, 0.12, 0.3), gold, [0, h + 0.06, 0]);
  tower(0.1, 0.1, 0.78, 0.78, 3.5, body[0], spire); tower(-0.95, 0.45, 0.66, 0.6, 2.35, body[1], top); tower(0.95, -0.55, 0.64, 0.66, 2.75, body[2], top); tower(0.95, 0.75, 0.6, 0.6, 1.55, body[1]); tower(-0.7, -0.9, 0.7, 0.62, 2.95, body[2], (g, h) => add(g, new THREE.CylinderGeometry(0.2, 0.33, 0.3, 32), gold, [0, h + 0.15, 0])); tower(0.05, -1.35, 0.56, 0.5, 1.9, body[1]); tower(-0.15, 1.3, 0.62, 0.5, 1.15, body[0]); tower(-1.45, -0.35, 0.42, 0.5, 1.4, body[0]); tower(-1.35, 1.3, 0.5, 0.52, 0.8, body[2]); tower(1.5, 0.1, 0.4, 0.5, 1.0, body[0]); tower(1.45, -1.4, 0.5, 0.5, 1.25, body[1]); tower(-1.5, -1.4, 0.5, 0.5, 1.1, body[1]);
  return view([0, 1.6, 0], 0, 21, 12.8, '#14233b', { keyColor: '#ffe3c0', key: 1.6, rimColor: '#8fb4ff', rim: 4.2, domeColor: '#8fb0ff', dome: 0.32 }, { lens: 0.03, exposure: 1.25 });
};

/* ---- Sea Battle: a warship at night, the sea divided into squares ---- */
scenes['schiffe-versenken'] = (s) => {
  const sea = (x, z) => 0.09 * Math.sin(x * 1.3 + z * 0.6) + 0.07 * Math.sin(z * 2.1 - x * 0.7) + 0.05 * (noise(x * 2.2 + 40, 3, z * 2.2 + 40) - 0.5) + 0.03 * (noise(x * 6 + 40, 7, z * 6 + 40) - 0.5);
  set(s, '#0c2a3f', { back: -13, y: -0.6 }); add(s, field(sea, 32, 24, 420, 320), { color: '#0a3048', coat: 0.8, coatRough: 0.42 });
  const line = glow('#5fb4e6', 0.35); for (let i = -7; i <= 7; i++) { add(s, sweep(Array.from({ length: 40 }, (_, k) => { const z = -8 + k * 0.36; return [i * 1.35, sea(i * 1.35, z) + 0.02, z]; }), 0.014, { seg: 120, radial: 6 }), line); } for (let i = -5; i <= 4; i++) add(s, sweep(Array.from({ length: 56 }, (_, k) => { const x = -10 + k * 0.365; return [x, sea(x, i * 1.35) + 0.02, i * 1.35]; }), 0.014, { seg: 160, radial: 6 }), line);
  const g = grp(s, [-0.65, 0.05, 0.1], [0.015, 0.42, 0.02], 1.02), hull = { color: '#8496a6', kind: 7, coat: 0.7, coatRough: 0.3 }, dark = { color: '#26323d', coat: 0.6, coatRough: 0.3 };
  const P = [], I = [], n = 60, sec = 9; for (let i = 0; i <= n; i++) { const t = i / n, x = -2.6 + 5.4 * t, w = 0.52 * Math.pow(Math.sin(PI * Math.min(1, 0.16 + t * 0.84)), 0.55) * (t > 0.6 ? 1 - ((t - 0.6) / 0.4) ** 2.2 : 1), h = 0.5 + 0.26 * Math.max(0, t - 0.55) ** 1.5 * 3; for (let k = 0; k < sec; k++) { const a = k / (sec - 1) * 2 - 1, y = Math.abs(a); P.push(x + (t > 0.7 ? y * (t - 0.7) * 0.9 : 0), -0.25 + (h + 0.25) * y ** 1.4, Math.sign(a) * w * (0.55 + 0.45 * y) * Math.min(1, y * 3)); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < sec - 1; k++) { const a = i * sec + k; I.push(a, a + sec, a + 1, a + 1, a + sec, a + sec + 1); } for (let i = 0; i < n; i++) { const a = i * sec, c = a + sec - 1; I.push(a, c, a + sec, c, c + sec, a + sec); } for (let k = 1; k < sec - 1; k++) I.push(0, k, k + 1); const H = new THREE.BufferGeometry(); H.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); H.setIndex(I); add(g, K.crease(H, 35), hull);
  const slab = (w, h, d, p, m = hull) => add(g, ext(rpoly([[-w / 2, 0], [w / 2, 0], [w / 2 - h * 0.45, h], [-w / 2 + h * 0.25, h]], 0.03), d, 0.02), m, p); slab(2.0, 0.42, 0.7, [-0.2, 0.5, 0]); slab(1.05, 0.42, 0.56, [0.15, 0.9, 0]); slab(0.6, 0.3, 0.42, [0.2, 1.3, 0]); add(g, box(0.62, 0.06, 0.585), glow('#ffd9a0', 3), [0.18, 1.14, 0]); slab(0.5, 0.55, 0.36, [-0.75, 0.9, 0], dark);
  limb(g, [0.1, 1.55, 0], [0.0, 2.55, 0], 0.03, dark, 0.012); limb(g, [-0.02, 2.1, -0.28], [-0.02, 2.1, 0.28], 0.014, dark); add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 32), dark, [0.06, 1.75, 0]); const gun = (x, y, sgn) => { add(g, ext(rpoly([[-0.24, 0], [0.24, 0], [0.12, 0.22], [-0.2, 0.22]], 0.03), 0.38, 0.03), hull, [x, y, 0], [0, sgn > 0 ? 0 : PI, 0]); for (const z of [-0.08, 0.08]) limb(g, [x + sgn * 0.15, y + 0.13, z], [x + sgn * 0.85, y + 0.24, z], 0.026, dark); }; gun(1.35, 0.55, 1); gun(-1.55, 0.5, -1);
  // the near miss
  const q = rng(8), parts = [D.cone([0, -0.2, 0], [0.05, 1.5, 0], 0.42, 0.17), D.cone([0.05, 1.4, 0], [0.12, 2.5, 0], 0.18, 0.05)]; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + q(-0.2, 0.2), r = q(0.5, 1.0), h = q(0.7, 1.9); parts.push(D.cone([Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], [Math.sin(a) * r * 0.7, h, Math.cos(a) * r * 0.7], 0.14, 0.04), D.ball(Math.sin(a) * r * 0.82, h + 0.18, Math.cos(a) * r * 0.82, q(0.04, 0.075))); }
  const w = grp(s, [2.45, 0, -0.65]); add(w, clay(D.blend(0.16, ...parts), [-1.3, -0.3, -1.3], [1.3, 2.7, 1.3], 0.03), { color: '#dcf0fb', trans: 0.72, density: 0.25, ior: 1.33, rough: 0.05, coat: 1, coatRough: 0.08 }); add(w, new THREE.TorusGeometry(1.0, 0.07, 12, 60), { color: '#cfe6f4', coat: 1, coatRough: 0.2 }, [0, 0.06, 0], [PI / 2, 0, 0]);
  return view([0.25, 0.7, 0], 0, 14, 11.6, '#0c2a3f', { keyColor: '#eef6ff', key: 1.7, keyDir: [-1.0, 0.7, 0.9], rimColor: '#a8dcff', rim: 3.4, rimDir: [0.5, 1.1, -1.0], domeColor: '#7fc0ea', dome: 0.24 }, { lens: 0.03 });
};

/* ---- Ludo: enamelled pawns on an inlaid board ---- */
scenes['ludo-club'] = (s) => {
  set(s, '#3c1d13'); const b = grp(s, [0, 0.12, 0], [0, 0.6, 0]), u = 0.62; add(b, rb(u * 11 + 0.4, 0.24, u * 11 + 0.4, 0.05), lac('#1b0d08')); add(b, box(u * 11 + 0.1, 0.02, u * 11 + 0.1), lac('#2e1710', { coatRough: 0.16 }), [0, 0.12, 0]);
  const C = { r: '#d8402c', b: '#3f74d8', g: '#2f9a72', y: '#e6a045' }, brass = steel('#d9a06a', 0.2), dot = (x, z, m, r = 0.24) => { add(b, new THREE.CylinderGeometry(r, r, 0.03, 40), m, [x * u, 0.135, z * u]); add(b, new THREE.TorusGeometry(r, 0.018, 8, 40), brass, [x * u, 0.15, z * u], [PI / 2, 0, 0]); }, pale = lac('#cdb49c', { coatRough: 0.15 });
  for (let i = -5; i <= 5; i++) for (const j of [-1, 1]) { if (Math.abs(i) >= 1) { dot(i, j, pale); dot(j, i, pale); } } for (const k of [-5, 5]) { dot(k, 0, pale); dot(0, k, pale); }
  [['r', 0, 1], ['b', 1, 0], ['g', 0, -1], ['y', -1, 0]].forEach(([c, x, z]) => { for (let i = 1; i < 5; i++) dot(x * i, z * i, lac(C[c])); }); [['r', -1, 1], ['b', 1, 1], ['g', 1, -1], ['y', -1, -1]].forEach(([c, x, z]) => { for (const a of [3.4, 4.6]) for (const e of [3.4, 4.6]) dot(x * a, z * e, lac(C[c]), 0.27); });
  const peg = (x, z, c, k = 1, y = 0) => { const g = grp(b, [x * u, 0.15 + y, z * u], [0, 0, 0], k); add(g, turn([[0, 0], [0.27, 0, 0.04], [0.27, 0.08, 0.04], [0.2, 0.2, 0.08], [0.09, 0.66, 0.2], [0.13, 0.74, 0.03], [0, 0.76]]), lac(C[c], { coatRough: 0.05 })); add(g, sph(0.19, 48, 36), lac(C[c], { coatRough: 0.05 }), [0, 0.88, 0]); add(g, new THREE.TorusGeometry(0.262, 0.02, 10, 48), brass, [0, 0.09, 0], [PI / 2, 0, 0]); };
  peg(0, 2, 'r', 1.75); peg(-1, 4, 'b', 1.45); peg(1, -2, 'y', 1.45); for (const [x, z] of [[3.4, -3.4], [4.6, -3.4], [3.4, -4.6]]) peg(x, z, 'g', 1.35); for (const [x, z] of [[-3.4, -3.4], [-4.6, -3.4], [-4.6, -4.6]]) peg(x, z, 'y', 1.35); for (const [x, z] of [[3.4, 3.4], [4.6, 3.4]]) peg(x, z, 'b', 1.35); for (const [x, z] of [[-3.4, 3.4], [-4.6, 3.4], [-3.4, 4.6]]) peg(x, z, 'r', 1.35);
  die(s, [1.55, 0.62, 1.9], [0, 0.25, 0], 0.76, lac('#efe2d2'), lac('#2a120b'), [6, 5, 3]);
  return view([0.1, 0.35, 0.7], 0, 30, 11.4, '#3c1d13', { keyColor: '#ffe6cc', key: 1.8, rimColor: '#ffc49a', rim: 2.4, domeColor: '#ffb48c' }, { focus: [0.4, 1.0, 1.2], lens: 0.08 });
};

/* ---- Sandline: a runner under a low moon ---- */
scenes.wuestensprint = (s) => {
  add(s, box(60, 40, 0.1), { color: '#2a1710', rough: 1, glow: '#5c2f1b', glowPower: 0.5 }, [0, 0, -24]); add(s, sph(4.3, 90, 60), { color: '#ffd9ae', glow: '#ffc894', glowPower: 1.1 }, [0.9, 5.6, -20]);
  const dune = (a, f, p, y) => (x, z) => y + a * Math.sin(x * f + p + z * 0.25) + a * 0.4 * Math.sin(x * f * 2.3 + p * 2) + 0.012 * Math.sin((z + x * 0.25) * 17 + 2 * noise(x + 40, 1, z + 40));
  const sand = (c, d) => ({ ...M.sand(c, d), coat: 0.25, coatRough: 0.5 }); add(s, field(dune(0.16, 0.5, 0.4, 0), 30, 9, 300, 260), sand('#6e3f28', '#a9683f'), [0, 0, 1.5]); add(s, field(dune(0.55, 0.32, 2.2, 0.35), 40, 7, 260, 120), sand('#56301f', '#7d4a2e'), [0, 0, -6]); add(s, field(dune(0.95, 0.22, 4.6, 0.9), 50, 7, 260, 120), sand('#432519', '#5e3623'), [0, 0, -12]);
  const suit = { color: '#1a1012', coat: 0.8, coatRough: 0.25 }; const q = person(s, suit, { hip: [0, 0.98, 0], chest: [0, 1.32, 0.13], neck: [0, 1.49, 0.19], head: [0, 1.66, 0.27], sl: [-0.19, 1.41, 0.16], sr: [0.19, 1.41, 0.12], el: [-0.27, 1.17, 0.34], hl: [-0.2, 1.3, 0.6], er: [0.28, 1.2, -0.16], hr: [0.24, 0.98, -0.36], kl: [-0.1, 0.72, -0.4], fl: [-0.1, 0.74, -0.86], tl: [-0.1, 0.6, -0.98], kr: [0.1, 0.92, 0.46], fr: [0.1, 0.48, 0.6], tr: [0.1, 0.45, 0.79] }, { p: [-0.35, 0.8, 0.6], r: [0, 1.25, 0], s: [1.95, 1.75, 1.9] });
  add(q.g, sweep([[0, 1.5, 0.1], [0.03, 1.55, -0.2], [-0.04, 1.46, -0.55], [0.05, 1.58, -0.95], [0, 1.5, -1.35]], (t) => 0.1 * (1 - 0.7 * t), { seg: 90, radial: 16, flat: 0.22 }), { color: '#ff6b45', coat: 0.4, coatRough: 0.4, glow: '#ff5a30', glowPower: 0.35 }); add(q.g, rb(0.15, 0.045, 0.05, 0.02), glow('#ffb27a', 4), [0, 1.68, 0.36]);
  const rock = (x, z, h, r, sd) => { const g = grp(s, [x, 0, z]); for (const [dx, k, t] of [[0, 1, 0.1], [0.95, 0.5, -0.16]]) add(g, ext(rpoly([[-r, -0.3], [r * 0.9, -0.3], [r * 0.62, h * k], [-r * 0.35, h * k * 1.18]], 0.04), r * 1.1, 0.04), stone('#3a2118', { bump: 1.4 }), [dx * r * 1.4, 0, dx * 0.2], [0, 0.35 * sd, t]); }; rock(1.55, 0.7, 1.05, 0.34, 1); rock(2.05, 0.5, 0.62, 0.3, 2); rock(-3.3, -1.6, 1.8, 0.5, 3); rock(3.7, -2.4, 2.4, 0.6, 4);
  return view([0, 1.55, 0], 0, 4, 11, '#2a1710', { key: 0.9, keyColor: '#ffd2ae', rim: 6, rimDir: [0.35, 0.95, -1.1], rimColor: '#ffc08a', dome: 0.2, domeColor: '#ff9f74' }, { lens: 0.02, exposure: 1.15 });
};

/* ---- Gravity Flip: walking on the ceiling of a dark hall ---- */
scenes['gravity-flip'] = (s) => {
  const c1 = stone('#332b74', { coat: 0.7, coatRough: 0.22 }), c2 = stone('#231c55', { coat: 0.7, coatRough: 0.22 }); const H = 4.9;
  add(s, box(30, 14, 0.2), { color: '#1d1848', rough: 1 }, [0, 3, -9]); add(s, box(30, 0.4, 20), c2, [0, -0.2, 0]); for (const [x, w] of [[-3.1, 8.0], [5.1, 6.0]]) add(s, rb(w, 0.5, 5.4, 0.03), c1, [x, H + 0.25, -0.6]);
  for (const x of [-4.6, -2.3, 2.3, 4.6]) { add(s, rb(0.62, H, 0.62, 0.03), c1, [x, H / 2, -3.7]); } for (const [x, w] of [[-3.1, 7.9], [5.1, 5.9]]) add(s, box(w, 0.045, 0.045), glow('#a89cff', 3), [x, H - 0.03, 2.05]);
  add(s, new THREE.CylinderGeometry(2.5, 2.5, 0.08, 120), { color: '#d9d2ff', glow: '#b7a8ff', glowPower: 0.75 }, [-0.1, 2.65, -8.2], [PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) add(s, rb(1.0, 0.42 * (i + 1), 1.9, 0.03), i & 1 ? c1 : c2, [2.15 + i * 1.0, 0.21 * (i + 1), 0.4]); for (let i = 0; i < 3; i++) add(s, turn([[0, 0], [0.2, 0, 0.02], [0.0, 0.72], [0, 0.72]], 4), steel('#8f88d8', 0.2), [-3.3 + i * 0.5, 0, 0.7]);
  const suit = { color: '#f2694a', coat: 0.35, coatRough: 0.5 }; const f = grp(s, [-0.2, H, 0.95], [0, 0, PI], [1.95, 1.75, 1.95]); const q = person(f, suit, { hip: [0, 0.95, 0], chest: [0, 1.32, 0.05], head: [0, 1.7, 0.09], neck: [0, 1.5, 0.06], sl: [-0.19, 1.42, 0.05], sr: [0.19, 1.42, 0.03], el: [-0.28, 1.2, 0.24], hl: [-0.24, 1.08, 0.48], er: [0.28, 1.17, -0.14], hr: [0.27, 0.92, -0.24], kl: [-0.1, 0.52, -0.1], fl: [-0.1, 0.14, -0.4], tl: [-0.1, 0.045, -0.28], kr: [0.1, 0.55, 0.3], fr: [0.1, 0.09, 0.36], tr: [0.1, 0.05, 0.54] }, { r: [0, -1.15, 0] });
  add(q.g, rb(0.16, 0.07, 0.05, 0.02), lac('#15103a'), [0, 1.71, 0.19]); add(q.g, rb(0.26, 0.34, 0.13, 0.04), lac('#17123c'), [0, 1.28, -0.16]);
  return view([0, 2.35, 0], 0, -1, 12.0, '#1d1848', { key: 2.6, keyDir: [-0.9, 0.45, 1.0], keyColor: '#fff6ee', rim: 1.4, rimDir: [1, 0.35, 0.3], rimColor: '#9f92ff', dome: 0.3, domeColor: '#a99fff' }, { lens: 0.02 });
};

/* ---- Neon Drift: a glider on three lanes ---- */
scenes['neon-drift'] = (s) => {
  add(s, box(80, 40, 0.1), { color: '#2a0c24', rough: 1, glow: '#4a1440', glowPower: 0.35 }, [0, 10, -46]); add(s, box(9.6, 0.2, 60), { color: '#1c0a19', coat: 1, coatRough: 0.09 }, [0, -0.1, -20]); add(s, box(80, 0.1, 60), { color: '#220a1d', coat: 0.4, coatRough: 0.4 }, [0, -0.6, -20]);
  for (const x of [-4.7, 4.7]) { add(s, box(0.12, 0.34, 60), glow('#ff4fa0', 2.4), [x, 0.1, -20]); add(s, box(0.5, 0.5, 60), lac('#2c1026'), [x * 1.07, 0.05, -20]); } for (const x of [-1.55, 1.55]) for (let i = 0; i < 14; i++) add(s, box(0.09, 0.012, 1.9), glow('#ffc3e2', 1.8), [x, 0.008, 5 - i * 3.2]);
  const gate = (z, c) => { const g = grp(s, [0, 0, z]); for (const x of [-1, 1]) add(g, box(0.16, 5.2, 0.16), lac('#2c1026'), [x * 5.3, 2.5, 0]); add(g, box(10.8, 0.16, 0.16), lac('#2c1026'), [0, 5.1, 0]); add(g, box(10.4, 0.05, 0.05), glow(c, 3), [0, 4.98, 0.06]); }; gate(-9, '#ff5fae'); gate(-17, '#ff8f6a'); gate(-25, '#ff5fae'); gate(-33, '#ff8f6a');
  const bar = (x, z) => { const g = grp(s, [x, 0, z]); add(g, rb(2.3, 0.95, 0.5, 0.08), lac('#3a1130'), [0, 0.5, 0]); for (let i = -2; i <= 2; i++) add(g, box(0.16, 0.7, 0.02), glow('#ff8a5a', 2.4), [i * 0.42, 0.5, 0.26], [0, 0, -0.5]); }; bar(-3.1, -5.5); bar(3.1, -11); bar(0, -19);
  const c = grp(s, [0.55, 0.95, 1.1], [0.1, 0.26, -0.26], 1.3), shell = lac('#ece4f2', { coatRough: 0.05 }), dark = lac('#1c0d1b', { coatRough: 0.05 });
  const wing = (pts, t, m, p) => { const g = ext(rpoly(pts, 0.05), t, t * 0.4); g.rotateX(-PI / 2); add(c, g, m, p); };
  add(c, clay(D.blend(0.18, D.cone([0, 0.06, 1.0], [0, 0.0, -1.9], 0.34, 0.05), D.ell(0, 0.12, 0.55, 0.46, 0.27, 0.95)), [-0.7, -0.5, -2.2], [0.7, 0.7, 1.7], 0.03), shell); add(c, sph(1, 60, 40), dark, [0, 0.3, 0.12], [0.12, 0, 0], [0.24, 0.17, 0.62]);
  for (const x of [-1, 1]) { wing(x > 0 ? [[0.2, -0.9], [1.55, -1.25], [1.7, -0.75], [0.3, 0.75]] : [[-0.2, -0.9], [-0.3, 0.75], [-1.7, -0.75], [-1.55, -1.25]], 0.09, shell, [0, -0.02, 0]); add(c, ext(rpoly([[-0.4, 0], [0.42, 0], [0.55, 0.52], [0.25, 0.52]], 0.04), 0.07, 0.02), dark, [x * 1.6, -0.08, 0.98], [0, -PI / 2, 0]); add(c, box(0.05, 0.03, 1.3), glow('#ff5fae', 3), [x * 0.92, 0.055, 0.45], [0, x * 0.7, 0]); const e = rcyl(0.21, 0.62, 0.04); e.rotateX(PI / 2); add(c, e, dark, [x * 0.45, 0.06, 1.2]); add(c, new THREE.CylinderGeometry(0.155, 0.155, 0.04, 40), glow('#ffb08a', 9), [x * 0.45, 0.06, 1.515], [PI / 2, 0, 0]); add(s, box(0.05, 0.02, 3.2), glow('#ff8f6a', 1.4), [0.95 + x * 0.5, 0.03, 4.4]); }
  return view([0, 0.75, -1], 0, 14, 11, '#2a0c24', { key: 2.2, keyDir: [-0.7, 1.3, 0.5], keyColor: '#ffe9f6', rim: 1.8, rimDir: [1, 0.9, -0.5], rimColor: '#ff9ad2', dome: 0.24, domeColor: '#ff93cf' }, { fov: 34, lens: 0.02 });
};

/* ---- Prism Breaker: ball, paddle, glowing glass bricks ---- */
scenes['prism-break'] = (s) => {
  set(s, '#2b1240', { back: -4, R: 1.5, rough: 0.14, gloss: 1, wall: '#3a1a55' }); const g = grp(s, [0, 0, 0], [-0.1, 0, 0]);
  const C = [['#ff6f8f', '#ff3f6a'], ['#ff9f6a', '#ff7a3c'], ['#c890ff', '#9a4cff'], ['#8fb6ff', '#4f86ff']], w = 1.16, h = 0.44; const q = rng(3);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { if ((r === 3 && (i === 3 || i === 4)) || (r === 2 && i === 4)) continue; const p = [(i - 3) * w, 4.95 - r * h * 1.12, 0]; const [a, b] = C[r]; add(g, rb(w - 0.07, h - 0.04, 0.5, 0.06, 4), M.glass(a, 0.9, { rough: 0.05 }), p); add(g, box(w - 0.34, h - 0.26, 0.12), glow(b, 2.1), p); }
  for (let i = 0; i < 17; i++) { const a = q(0, 6.28), d = q(0.35, 1.25), k = q(0.09, 0.22); add(g, ext(rpoly([[-k, -k * 0.6], [k, -k * 0.4], [0, k]], 0.01), 0.07, 0.01), M.glass(C[i % 4][0], 1.4), [0.6 + Math.cos(a) * d, 3.25 + Math.sin(a) * d * 0.75, q(0, 0.9)], [q(0, 3), q(0, 3), q(0, 3)]); }
  add(g, sph(0.36, 60, 44), { color: '#fff', glow: '#fff1ff', glowPower: 2.6 }, [0.5, 2.95, 0.1]); for (let i = 1; i < 9; i++) add(g, sph(0.27 * (1 - i / 10), 24, 18), { ...glow('#e0a8ff', 0.75 * (1 - i / 10)), }, [0.5 - i * 0.2, 2.95 - i * 0.17, 0.1]);
  add(g, rb(2.9, 0.4, 0.6, 0.19, 8), lac('#eadcf5'), [-1.5, 1.28, 0.1]); add(g, rb(1.9, 0.1, 0.62, 0.03), glow('#ff8f6a', 3), [-1.5, 1.28, 0.11]);
  return view([0, 2.75, 0], -6, 3, 12.4, '#2b1240', { key: 2.0, keyDir: [-0.7, 0.8, 1.1], keyColor: '#fff0ff', rim: 2, rimColor: '#d9a4ff', dome: 0.24, domeColor: '#cf9aff' }, { lens: 0.02 });
};

/* ---- Cyber Duel: two paddles, one ball ---- */
scenes['cyber-duel'] = (s) => {
  set(s, '#0e2440', { rough: 0.2 }); const t = grp(s, [0, 0.2, 0], [0, 0.3, 0], 0.86); add(t, rb(8.4, 0.4, 4.9, 0.08), lac('#0a1626')); add(t, box(8.0, 0.02, 4.5), { color: '#10294a', coat: 1, coatRough: 0.07 }, [0, 0.205, 0]);
  const wh = glow('#bcd6ff', 0.9); for (const z of [-2.16, 2.16]) add(t, box(7.8, 0.02, 0.04), wh, [0, 0.215, z]); for (let i = -6; i <= 6; i++) add(t, box(0.05, 0.02, 0.2), wh, [0, 0.215, i * 0.34]); const pad = (x, z, a, b) => { const g = grp(t, [x, 0.95, z]); add(g, rb(0.5, 1.4, 2.1, 0.22, 8), lac(a, { coatRough: 0.05 })); add(g, rb(0.54, 0.16, 2.13, 0.05), glow(b, 3.2), [0, 0.1, 0]); };
  pad(-2.95, 0.5, '#e9eefc', '#5f9dff'); pad(2.95, -0.45, '#2a3550', '#ff6f4a');
  add(t, sph(0.42, 60, 44), { color: '#fff', glow: '#fff6ee', glowPower: 2.0 }, [0.75, 0.72, 0.15]); const tr = sweep([[-2.3, 0.66, -0.4], [-0.8, 0.7, -0.16], [0.65, 0.72, 0.13]], (u) => 0.02 + 0.27 * u ** 1.5, { seg: 80, radial: 20 }); add(t, tr, { color: '#7fb0ff', glow: '#5f97ff', glowPower: 0.6 });
  return view([0, 0.35, 0.25], 0, 25, 10.6, '#0e2440', { key: 1.6, keyColor: '#eef4ff', rimColor: '#9cc4ff', rim: 2.6, domeColor: '#8fb8ff', dome: 0.24 }, { lens: 0.03 });
};

/* ---- Echo Pads: a console with lit pads ---- */
scenes.signalfolge = (s) => {
  set(s, '#331424'); const g = grp(s, [0, 1.35, -0.1], [0.42, 0.42, 0]); add(g, rb(6.3, 0.5, 4.9, 0.14, 6), lac('#160a10')); add(g, rb(6.0, 0.06, 4.6, 0.03), { color: '#2a1420', kind: 7, metal: 0, coat: 0.7, coatRough: 0.3 }, [0, 0.25, 0]);
  const on = { '0,0': '#ff7a5c', '1,1': '#ff5f94', '2,1': '#c77bff', '3,2': '#ffb06a' }, off = { color: '#4a2738', coat: 0.8, coatRough: 0.25 };
  for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) { const c = on[`${x},${z}`], p = [(x - 1.5) * 1.42, c ? 0.36 : 0.4, (z - 1) * 1.42]; add(g, rb(1.32, 0.12, 1.32, 0.05), lac('#0e0609'), [p[0], 0.27, p[2]]); add(g, rb(1.18, 0.3, 1.18, 0.12, 6), c ? { color: c, glow: c, glowPower: 1.5, coat: 1, coatRough: 0.2 } : off, p); if (c) for (const k of [1.34]) { const r = ext(rrect(k, k, 0.16), 0.02, 0, { holes: [new THREE.Path(rrect(k - 0.05, k - 0.05, 0.14).getPoints(12))] }); r.rotateX(-PI / 2); add(g, r, glow(c, 2.4), [p[0], 0.345, p[2]]); } }
  return view([0, 0.95, 0.25], 0, 30, 12.0, '#331424', { key: 1.2, keyColor: '#ffeef4', rimColor: '#ff9cc0', rim: 2.4, domeColor: '#ff9cc0', dome: 0.24 }, { lens: 0.03 });
};

/* ---- Caption Clash: a framed picture and an empty line for the words ---- */
scenes['meme-runde'] = (s) => {
  set(s, '#33223f', { back: -1.6, R: 0.4, rough: 0.2 });
  const art = (sky, sun, hills) => M.print((c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = sun; c.beginPath(); c.ellipse(w * 0.64, h * 0.4, w * 0.13, h * 0.18, 0, 0, 7); c.fill(); hills.forEach((f, i) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (0.56 + i * 0.13) - 90 * Math.sin(x / (170 - i * 30) + i * 2) - 30 * Math.sin(x / 47 + i)); c.lineTo(w, h); c.fill(); }); }, { coat: 0.6, coatRough: 0.15 });
  const frame = (p, w, h, m, a, r = 0) => { const g = grp(s, p, [0, 0, r]), k = 0.24; for (const y of [-1, 1]) { add(g, rb(w + k * 2, k, 0.3, 0.05), m, [0, y * (h / 2 + k / 2), 0]); add(g, rb(k, h, 0.3, 0.05), m, [y * (w / 2 + k / 2), 0, 0]); } add(g, K.card2(w, h, 0.05, 0.01), [a, lac('#111')], [0, 0, -0.02]); };
  const gold = steel('#e0a676', 0.2), black = lac('#170f1c'); frame([0, 3.05, -1.2], 3.5, 2.35, gold, art(['#3b2a6b', '#ff8d6c'], '#ffe6c4', ['#7a3a6a', '#4a2458', '#1f1230'])); frame([-3.7, 2.95, -1.25], 1.5, 1.95, black, art(['#17395c', '#8fc7dc'], '#fff', ['#2b5f7c', '#163a54', '#0c2236']), 0.05); frame([3.7, 3.0, -1.25], 1.5, 1.95, black, art(['#4b1c2a', '#f0a868'], '#5a1420', ['#a8483c', '#6b2430', '#2e0f1a']), -0.04);
  add(s, rb(3.9, 0.62, 0.16, 0.08), lac('#efe6f4'), [0, 1.1, -1.2]); add(s, box(0.06, 0.4, 0.03), glow('#ff6b4a', 2.4), [-1.68, 1.1, -1.1]); for (const x of [-3.7, 3.7]) add(s, rb(1.6, 0.4, 0.12, 0.06), lac('#5d466c'), [x, 1.2, -1.25]);
  return view([0, 2.1, -1.2], -7, 4, 11.8, '#33223f', { key: 3.6, keyDir: [-0.45, 1.1, 1.2], keySize: [0.13, 0.13], keyColor: '#ffe8d2', rim: 0.6, rimDir: [1, 0.8, 0.5], rimColor: '#d3a9ff', dome: 0.2, domeColor: '#cfa8f0' }, { lens: 0.02 });
};
