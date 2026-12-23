import * as K from './kit.js';
const { THREE, M, BLACK, WHITE, PI, v3, rng, add, grp, cam, rb, sph, turn, rcyl, crease, ext, poly, rpoly, rrect, star, sweep, limb, noise, D, clay, lump, cyc, eyes, figure, die, crate, splat, bend, subdiv, FONT, glyph, field, puff, helmet, house, pencil, bands, coin, coins, wheel, onBall, ribbon } = K;
export const scenes = {};

/* Chess pieces, shared profile language */
const kingProfile = [[0, 0], [0.62, 0, 0.08], [0.62, 0.16, 0.08], [0.5, 0.26, 0.06], [0.5, 0.36, 0.06], [0.3, 0.56, 0.25], [0.2, 1.35, 0.4], [0.27, 1.62, 0.06], [0.36, 1.66, 0.05], [0.36, 1.74, 0.05], [0.24, 1.8, 0.04], [0.42, 2.36, 0.08], [0.36, 2.44, 0.06], [0.12, 2.56, 0.1], [0, 2.58]];
function king(p, pos, rot, s, mat, gold) {
  const g = grp(p, pos, rot, s); add(g, turn(kingProfile), mat);
  add(g, rcyl(0.505, 0.07, 0.03), gold, [0, 0.31, 0]);
  add(g, rb(0.12, 0.44, 0.12, 0.04), gold, [0, 2.8, 0]); add(g, rb(0.34, 0.12, 0.12, 0.04), gold, [0, 2.84, 0]);
  return g;
}
function pawn(p, pos, s, mat, rot = [0, 0, 0]) { const g = grp(p, pos, rot, s); add(g, turn([[0, 0], [0.5, 0, 0.07], [0.5, 0.15, 0.07], [0.36, 0.3, 0.12], [0.17, 0.85, 0.35], [0.3, 0.98, 0.05], [0.3, 1.05, 0.05], [0, 1.08]]), mat); add(g, sph(0.33), mat, [0, 1.3, 0]); return g; }
function rook(p, pos, s, mat, rot = [0, 0, 0]) { const g = grp(p, pos, rot, s); add(g, turn([[0, 0], [0.56, 0, 0.08], [0.56, 0.17, 0.08], [0.42, 0.34, 0.12], [0.31, 1.15, 0.4], [0.44, 1.32, 0.06], [0.44, 1.5, 0.05], [0, 1.5]]), mat); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; add(g, rb(0.26, 0.28, 0.15, 0.035), mat, [Math.sin(a) * 0.355, 1.6, Math.cos(a) * 0.355], [0, a, 0]); } return g; }
function queen(p, pos, s, mat, gold, rot = [0, 0, 0]) { const g = grp(p, pos, rot, s); add(g, turn([[0, 0], [0.6, 0, 0.08], [0.6, 0.16, 0.08], [0.46, 0.32, 0.1], [0.28, 0.55, 0.25], [0.19, 1.3, 0.4], [0.34, 1.55, 0.06], [0.34, 1.62, 0.05], [0.22, 1.7, 0.05], [0.42, 2.14, 0.05], [0.3, 2.14, 0.04], [0.26, 2.05], [0, 2.05]]), mat); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; add(g, sph(0.075, 24, 18), gold, [Math.sin(a) * 0.385, 2.19, Math.cos(a) * 0.385]); } add(g, sph(0.12, 32, 24), gold, [0, 2.16, 0]); return g; }
function knight(p, pos, s, mat, rot = [0, 0, 0]) {
  const g = grp(p, pos, rot, s); add(g, turn([[0, 0], [0.56, 0, 0.08], [0.56, 0.17, 0.08], [0.44, 0.34, 0.1], [0.4, 0.44, 0.05], [0, 0.46]]), mat);
  const sh = new THREE.Shape(); sh.moveTo(-0.36, 0.4); sh.bezierCurveTo(-0.48, 0.85, -0.44, 1.35, -0.12, 1.66); sh.lineTo(-0.06, 1.88); sh.lineTo(0.1, 1.7); sh.bezierCurveTo(0.34, 1.62, 0.44, 1.45, 0.62, 1.24); sh.bezierCurveTo(0.7, 1.12, 0.6, 0.98, 0.48, 1.02); sh.bezierCurveTo(0.34, 1.08, 0.2, 1.1, 0.12, 1.02); sh.bezierCurveTo(0.2, 0.84, 0.38, 0.7, 0.36, 0.4); sh.closePath();
  add(g, ext(sh, 0.42, 0.13, { deg: 60 }), mat); for (const z of [-1, 1]) add(g, sph(0.05, 20, 16), BLACK, [0.2, 1.42, z * 0.205]); return g; // faces +x
}

scenes['chess-royal'] = (s) => {
  cyc(s, '#8a2c42', { back: -6 });
  const iv = M.paint('#f6ead0', { coatRough: 0.12 }), wine = M.paint('#5e0f24', { coatRough: 0.1 }), gold = M.metal('#e8b04a', 0.24);
  const b = grp(s, [0, 0.2, 0], [0, 0.42, 0]);
  add(b, rb(6.7, 0.36, 6.7, 0.12), M.walnut({ axis: 0 }), [0, -0.02, 0]);
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) add(b, rb(1.2, 0.1, 1.2, 0.025), (x + z) & 1 ? M.wood('#9a3a3f', '#6b1f2b', { axis: 0 }) : M.wood('#f0d9b0', '#d9b07c', { axis: 2 }), [(x - 2) * 1.21, 0.2, (z - 2) * 1.21]);
  const y = 0.25;
  const k = king(b, [0.35, y + 0.06, 0.75], [0.12, 0, -0.27], 1.12, iv, gold);
  const f = grp(k, [0, 2.08, 0], [0, -0.42, 0]); eyes(f, { x: 0.13, z: 0.3, r: 0.058, big: true, look: [-0.55, 0.1] }); add(f, sph(1, 24, 16), { color: '#5b1f1a', coat: 0.5 }, [0, -0.2, 0.27], [0.2, 0, 0], [0.05, 0.075, 0.03]);
  add(k, sph(1, 24, 20), M.gloss('#9fd8f2'), [0.36, 2.36, 0.16], [0, 0, 0.2], [0.05, 0.085, 0.05]);
  knight(b, [-1.35, y, 1.1], 1.12, wine, [0, 0.15, 0]); queen(b, [-1.15, y, -0.95], 1.15, wine, gold, [0, 0, -0.06]); rook(b, [1.15, y, -1.35], 1.15, wine); pawn(b, [-2.35, y, -0.2], 1.05, wine);
  return cam([0.05, 1.55, 0], 6, 17, 12.4, { fov: 28, focus: [0.6, 1.8, 0.8], lens: 0.09 });
};

/* Toy paint blaster, muzzle towards +z */
function blaster(p, pos, rot, s, main, tank, dark) {
  const g = grp(p, pos, rot, s); const t = (geo) => { geo.rotateX(PI / 2); return geo; };
  add(g, rb(0.26, 0.3, 0.8, 0.1), main); add(g, t(turn([[0, 0], [0.13, 0, 0.03], [0.13, 0.42, 0.03], [0.19, 0.46, 0.03], [0.19, 0.6, 0.04], [0.1, 0.6], [0.1, 0.5], [0, 0.5]])), dark, [0, 0.03, 0.36]);
  add(g, sph(0.23), tank, [0, 0.3, -0.05], [0, 0, 0], [0.85, 0.85, 1.25]); add(g, rb(0.15, 0.4, 0.2, 0.06), dark, [0, -0.26, -0.18], [0.25, 0, 0]); return g;
}

scenes.kistenkampf = (s) => {
  cyc(s, '#ee8238', { back: -5.5 });
  const teal = M.paint('#12a5a8'), cream = M.paint('#fff0cf'), goo = M.gloss('#10b3b6', { coatRough: 0.03 }), wood = M.wood('#e3b173', '#b5783a');
  // shooter mid-jump
  const f = figure(s, { p: [-1.65, 0.95, 0.75], r: [0.1, 0.78, 0.14], s: 1.15, body: teal, mouth: 'smile', eye: { big: true, r: 0.048, look: [0.45, -0.15] },
    arms: [[[-0.42, 0.4, 0.32], [-0.1, 0.36, 0.6]], [[0.42, 0.42, 0.4], [0.15, 0.36, 0.84]]], legs: [[[-0.24, -0.12, 0.42], [-0.22, -0.5, 0.25]], [[0.2, -0.3, -0.25], [0.2, -0.38, -0.68]]] });
  helmet(f.head, M.paint('#0c6f78')); blaster(f.body, [0.03, 0.5, 0.72], [0, 0.2, 0], 0.9, M.paint('#ffc93c'), M.glass('#19c4c4', 1.2), M.paint('#26323f'));
  // crates
  crate(s, [1.45, 0.62, 0.85], [0, -0.32, 0], 1.24, wood); crate(s, [2.75, 0.7, -0.7], [0, 0.2, 0], 1.4, wood); crate(s, [2.55, 1.95, -0.75], [0, -0.25, 0], 1.1, M.wood('#d99a56', '#9c5f28'));
  crate(s, [-3.2, 0.7, -1.7], [0, 0.35, 0], 1.4, M.wood('#d99a56', '#9c5f28')); crate(s, [-0.6, 0.5, -2.2], [0, -0.5, 0], 1.0, wood);
  // the one in cover
  const d = figure(s, { p: [1.42, 0.22, -0.4], r: [0, -0.62, 0.05], s: 1.12, body: cream, eye: { big: true, r: 0.062, look: [-0.35, 0.05] }, arms: [[[-0.5, 0.75, 0.3], [-0.32, 0.93, 0.5]], [[0.5, 0.75, 0.3], [0.34, 0.95, 0.5]]] }); helmet(d.head, M.paint('#e8402c'), { y: 0.13 });
  // paint: stream, impact and older splats
  const A = [-0.72, 1.55, 1.75], B = [0.86, 1.18, 1.02]; const L = (t, u = 0) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + 0.16 * Math.sin(t * PI) + u, A[2] + (B[2] - A[2]) * t];
  const e = [B[0] - 0.02, B[1] - 0.06, B[2]]; const spikes = [[-0.55, 0.42, 0.25], [-0.28, 0.72, 0.1], [0.12, 0.7, 0.22], [-0.62, 0.02, 0.35], [-0.3, 0.35, 0.6], [0.4, 0.42, 0.3], [-0.45, -0.32, 0.42]];
  const parts = [D.ell(...e, 0.34, 0.3, 0.34), D.cone(L(0.02), L(0.2), 0.07, 0.13), D.ball(...L(0.34), 0.15), D.ball(...L(0.52, 0.02), 0.11), D.cone(L(0.62), L(0.76), 0.08, 0.14)];
  for (const k of spikes) { parts.push(D.cone(e, [e[0] + k[0] * 0.8, e[1] + k[1] * 0.8, e[2] + k[2] * 0.8], 0.15, 0.045)); parts.push(D.ball(e[0] + k[0] * 1.12, e[1] + k[1] * 1.12, e[2] + k[2] * 1.12, 0.07)); }
  add(s, clay(D.blend(0.16, ...parts), [-0.9, 0.6, 0.6], [1.7, 2.3, 2.1], 0.022), goo);
  for (const [x, y, z, r, k] of [[1.18, 0.62, 1.495, 0.34, 3], [1.75, 0.32, 1.7, 0.2, 5]]) add(s, splat(r, k), k === 5 ? M.gloss('#fff0cf') : goo, [x, y, z], [0, -0.32, k]);
  add(s, splat(0.62, 8), goo, [-0.25, 0.02, 1.7], [-PI / 2, 0, 0]); add(s, splat(0.4, 11), M.gloss('#fff0cf'), [-2.2, 0.02, 1.9], [-PI / 2, 0, 1]); add(s, splat(0.3, 4), goo, [2.1, 0.02, 1.95], [-PI / 2, 0, 2]); add(s, splat(0.34, 9), M.gloss('#fff0cf'), [-2.86, 0.8, -0.9], [0, 0.35, 0]);
  return cam([0, 1.18, 0.2], 3, 10, 11.6, { fov: 28, focus: [0.3, 1.3, 0.9] });
};

scenes.rasterbau = (s) => {
  cyc(s, '#e6a512', { back: -7 });
  const t = grp(s, [0, 0.55, 0], [0.2, -0.3, 0]); const u = 0.56, N = 7, X = (i) => (i - 3) * u;
  add(t, rb(N * u + 0.5, 0.36, N * u + 0.5, 0.14), M.walnut({ axis: 0 }), [0, 0, 0]);
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) add(t, rb(u - 0.05, 0.06, u - 0.05, 0.02), M.wood('#c98f55', '#9a6231', { axis: 0 }), [X(x), 0.175, X(z)]);
  const col = { r: M.paint('#d8432b'), c: M.paint('#fff0cd'), g: M.paint('#1f7a63'), b: M.paint('#2a6fa8'), w: M.wood('#efc98f', '#cf9a5c', { axis: 0 }) };
  ['.....gg', 'cc...gg', 'cc.rrrb', 'www..bb', 'ggc..cb', 'gccwwcr', 'ggcwrrr'].forEach((row, z) => [...row].forEach((k, x) => { if (k !== '.') add(t, rb(u - 0.03, 0.46, u - 0.03, 0.075), col[k], [X(x), 0.41, X(z)]); }));
  // the missing square, hanging from the crane
  const h = grp(t, [X(3) + u / 2, 1.75, X(3) + u / 2], [0.06, 0.2, -0.09]);
  for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) add(h, rb(u - 0.02, 0.48, u - 0.02, 0.075), M.paint('#f0602f'), [a * u, 0, b * u]);
  const rope = M.felt('#f6e7c6'); for (const a of [-1, 1]) for (const b of [-1, 1]) { limb(h, [a * 0.42, 0.22, b * 0.42], [0, 0.95, 0], 0.022, rope); add(h, sph(0.05, 20, 16), M.metal('#e6e8ea'), [a * 0.42, 0.25, b * 0.42]); }
  add(h, new THREE.TorusGeometry(0.13, 0.04, 16, 40), M.metal('#e6e8ea'), [0, 1.03, 0]); limb(h, [0, 1.16, 0], [0.1, 5, 0], 0.03, rope);
  // foreman
  const f = figure(s, { p: [2.35, 0.0, 1.75], r: [0, -0.75, 0], s: 1.0, body: M.paint('#2a6fa8'), eye: { big: true, r: 0.05, look: [-0.3, 0.45] }, headTilt: [-0.25, 0, 0], arms: [[[-0.55, 0.95, 0.15], [-0.45, 1.42, 0.15]], [[0.55, 0.95, 0.15], [0.45, 1.42, 0.15]]], hand: M.paint('#fff0cd') }); helmet(f.head, M.paint('#f0602f'), { y: 0.1 });
  add(s, rb(0.54, 0.5, 0.54, 0.075), col.g, [-2.75, 0.25, 1.5], [0, 0.5, 0]);
  return cam([0.1, 1.05, 0.1], 0, 33, 13, { fov: 27, focus: [0, 1.2, 0.8] });
};

const symbols = { // simple pictograms for the word cards
  key: (c) => { c.lineWidth = 60; c.beginPath(); c.arc(340, 512, 120, 0, 7); c.stroke(); c.beginPath(); c.moveTo(460, 512); c.lineTo(790, 512); c.moveTo(780, 512); c.lineTo(780, 630); c.moveTo(670, 512); c.lineTo(670, 600); c.stroke(); },
  moon: (c) => { c.beginPath(); c.arc(512, 512, 250, 0.9, 5.1); c.arc(630, 450, 210, 4.6, 1.35, true); c.fill(); },
  drop: (c) => { c.beginPath(); c.moveTo(512, 230); c.bezierCurveTo(640, 430, 740, 520, 740, 620); c.arc(512, 620, 228, 0, PI); c.bezierCurveTo(284, 520, 390, 420, 512, 230); c.fill(); },
};
scenes['word-agents'] = (s) => {
  cyc(s, '#b5523d', { back: -5.5 });
  const blue = '#7f9cc0', cream = '#fbeed6', ink = '#4a1a16';
  const face = (bg, fg, t) => M.print((c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = fg; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 0.55; c.lineWidth = 14; c.beginPath(); c.roundRect(70, 90, w - 140, h - 180, 60); c.stroke(); c.globalAlpha = 1; if (symbols[t]) symbols[t](c); else glyph.call(null, { set fillStyle(v) { c.fillStyle = v; }, fillRect() {}, set font(v) { c.font = v; }, set textAlign(v) { c.textAlign = v; }, set textBaseline(v) { c.textBaseline = v; }, fillText: (a, x, y) => c.fillText(a, x, y) }, w, h, bg, fg, t); });
  const rim = M.card('#e9d7b4'); const card = (p, r, m, k = 1) => { const g = subdiv(1.5 * k, 1.1 * k, 0.07, 0.12); g.computeVertexNormals(); return add(s, crease(g, 40), [m, rim], p, r); };
  const f = figure(s, { p: [0.05, 0, -0.15], r: [0, 0.1, 0], s: 1.78, body: M.felt(blue), eye: { r: 0.05, big: true, look: [0.1, -0.05] }, mouth: 'flat', headTilt: [0.05, 0.05, -0.06], arms: [[[-0.5, 0.45, 0.3], [-0.42, 0.75, 0.5]], [[0.52, 0.4, 0.3], [0.46, 0.68, 0.62]]] });
  // coat: collar, belt, buttons
  const b = f.body; const coat = M.felt('#6d8bb1'); for (const x of [-1, 1]) add(b, ext(rpoly([[0, 0], [0.3, 0.06], [0.24, 0.34], [0.02, 0.2]], 0.05), 0.07, 0.03), coat, [x * 0.02, 0.62, 0.24], [-0.25, x < 0 ? PI + 0.3 : -0.3, 0]);
  add(b, turn([[0.34, 0.34], [0.385, 0.34, 0.02], [0.37, 0.44, 0.02], [0.32, 0.44]]), M.card('#5a3a2a')); add(b, rb(0.16, 0.13, 0.04, 0.03), M.metal('#e2b04e'), [0, 0.39, 0.38], [-0.15, 0, 0]);
  // hat
  const h = grp(f.head, [0, 0.17, -0.02], [-0.1, 0.1, 0.08]); const hatM = M.felt('#48638a'); const brim = turn([[0.28, 0.02], [0.6, 0, 0.02], [0.62, 0.035, 0.015], [0.3, 0.06]]); { const P = brim.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, P.getY(i) + 0.16 * x * x / 0.36 - 0.1 * Math.max(0, z) ** 2 / 0.36); } brim.computeVertexNormals(); } add(h, brim, hatM);
  add(h, clay(D.cut(0.12, D.blend(0.1, D.ell(0, 0.12, 0, 0.36, 0.34, 0.4), D.ell(0, 0.0, 0, 0.36, 0.2, 0.4)), D.ell(0, 0.52, 0.05, 0.1, 0.17, 0.42)), [-0.5, -0.02, -0.5], [0.5, 0.6, 0.5], 0.022), hatM); add(h, turn([[0.34, 0.05], [0.385, 0.05, 0.02], [0.375, 0.17, 0.02], [0.33, 0.17]]), M.felt('#c8402c'), [0, 0, 0], [0, 0, 0], [0.96, 1, 1.06]);
  // magnifier with the giant eye
  const m = grp(s, [0.62, 1.98, 1.18], [0.02, 0.12, -0.3]); add(m, new THREE.TorusGeometry(0.62, 0.075, 28, 90), M.metal('#e8b654', 0.18)); add(m, sph(1), M.glass('#eefaff', 0.05, { ior: 1.12 }), [0, 0, 0], [0, 0, 0], [0.6, 0.6, 0.09]);
  add(m, turn([[0, -1.75], [0.1, -1.72, 0.06], [0.14, -1.2, 0.2], [0.08, -0.8, 0.05], [0.11, -0.72, 0.03], [0.11, -0.62, 0.03], [0, -0.62]]), M.walnut());
  const e = grp(m, [0, 0, -0.24]); add(e, sph(1), WHITE, [0, 0, 0], [0, 0, 0], [0.53, 0.5, 0.16]); add(e, sph(1), M.gloss('#3f7f8c'), [0.0, 0.0, 0.1], [0, 0, 0], [0.27, 0.27, 0.09]); add(e, sph(1), BLACK, [0.0, 0.0, 0.155], [0, 0, 0], [0.15, 0.15, 0.06]); add(e, sph(0.05), WHITE, [-0.08, 0.09, 0.22]);
  // cards
  const stand = (x, z, r, m2) => { card([x, 0.72, z], [-0.1, r, 0], m2, 1.05); add(s, rb(1.0, 0.2, 0.34, 0.07), M.birch({ axis: 0 }), [x, 0.1, z], [0, r, 0]); };
  stand(-2.05, 0.35, 0.45, face(cream, ink, 'key')); stand(2.3, 0.15, -0.42, face(cream, ink, 'moon')); stand(-1.75, -1.6, 0.2, face('#c8402c', cream, 'B')); stand(2.0, -1.7, -0.2, face(blue, cream, 'K'));
  card([-1.05, 0.04, 1.75], [-PI / 2, 0, 0.35], face(blue, '#26374f', '?'), 0.95); card([1.75, 0.04, 1.75], [-PI / 2, 0, -0.25], face(cream, ink, 'drop'), 0.95);
  return cam([0.1, 1.42, 0.1], 0, 11, 11.8, { fov: 28, focus: [0.5, 1.9, 0.9] });
};

scenes.scribble = (s) => {
  cyc(s, '#6bb5de', { back: -6 });
  const sheet = field((x, z) => 0.03 + 0.16 * Math.max(0, (Math.abs(x) - 2.4)) ** 2 * (z < 0 ? 1 : 0.5) + 0.09 * Math.max(0, -z - 1) ** 2, 6.6, 4.8); add(s, sheet, M.card('#fffaf0', '#e8dcc2', { side: 2 }), [0.1, 0, 0.2], [0, -0.12, 0]);
  const wax = M.clay('#e8412f', { bump: 1.4, coat: 0.7 });
  // one single line: loops on the paper, then stands up as a cat
  const cat = [[1.06, 0.1], [0.98, 0.5], [0.72, 1.12], [0.84, 1.42], [0.9, 1.85], [0.86, 2.5], [0.42, 2.2], [0, 2.24], [-0.42, 2.2], [-0.86, 2.5], [-0.9, 1.85], [-0.84, 1.42], [-0.72, 1.12], [-0.98, 0.5], [-1.0, 0.12], [-0.55, 0.08], [-0.42, 0.5], [-0.3, 0.1], [0.3, 0.1], [0.42, 0.52], [0.58, 0.12]];
  const g = grp(s, [-0.95, 0.02, 0.1], [0, 0.2, 0]); add(g, sweep(cat.map(([x, y]) => [x, y, 0.02 * Math.sin(x * 9)]), (t) => 0.068 + 0.008 * Math.sin(t * 90), { seg: 420, radial: 20, tension: 0.6 }), wax);
  const tail = [[0.1, 0.1, 0.12], [0.8, 0.08, 0.6], [1.35, 0.08, 1.0], [1.8, 0.09, 0.55], [1.35, 0.1, 0.2], [1.0, 0.08, 0.75], [1.55, 0.08, 1.35], [2.3, 0.08, 1.2], [2.55, 0.1, 0.75]].map(([x, y, z]) => [x, y, z]); add(s, sweep(tail, (t) => 0.066 + 0.008 * Math.sin(t * 70), { seg: 300, radial: 20 }), wax); add(s, sph(0.07), wax, tail[0]);
  add(g, sph(0.068), wax, [0.58, 0.12, 0]); add(g, sph(0.068), wax, [1.06, 0.1, 0]);
  eyes(g, { x: 0.36, y: 1.78, z: 0.02, r: 0.12, big: true, look: [0.42, 0.1] }); add(g, sph(1), M.clay('#ff9aa8'), [0, 1.5, 0.03], [0, 0, 0], [0.12, 0.08, 0.07]);
  add(g, sweep([[-0.22, 1.36, 0.02], [-0.11, 1.28, 0.03], [0, 1.42, 0.03], [0.11, 1.28, 0.03], [0.22, 1.36, 0.02]], 0.036, { seg: 60, radial: 14 }), wax); for (const x of [-1, 1]) for (const k of [0, 1]) limb(g, [x * 0.55, 1.52 - k * 0.14, 0.03], [x * 1.22, 1.62 - k * 0.3, 0.1], 0.024, wax);
  // giant pencil
  const p = pencil(s, 3.5, 0.42, { barrel: M.paint('#ffc62e', { coatRough: 0.1 }), lead: wax, tipLen: 1.15 }); p.position.set(2.55, 0.1, 0.75); p.rotation.set(-0.5, 0.3, -0.2);
  // crayons and a shaving
  const cr = (x, z, a, c) => { const q = grp(s, [x, 0.2, z], [0, a, PI / 2]); add(q, rcyl(0.17, 1.35, 0.03), M.card(c, '#ffffff')); add(q, turn([[0, 0.66], [0.15, 0.66], [0.13, 0.86, 0.03], [0.07, 1.05, 0.04], [0, 1.06]]), M.clay(c)); };
  cr(-2.5, 1.45, 0.5, '#2f9e6a'); cr(-2.95, -0.7, -0.6, '#7a4bb0');
  return cam([0.55, 1.5, 0.2], -4, 17, 13, { fov: 28, focus: [0, 1.4, 0.4] });
};

scenes['stadt-land'] = (s) => {
  cyc(s, '#86bf62', { back: -6 });
  const g = grp(s, [-0.25, 2.12, 0], [0.12, 0, -0.16]); const R = 1.42;
  add(g, sph(R, 160, 110), M.gloss('#2b86d6', { kind: 2, bump: 0.6 }));
  const H = (x, y, z) => { const n = noise(x * 1.75 + 3.2, y * 1.75 + 8.1, z * 1.75 + 1.4) * 0.72 + noise(x * 4 + 9, y * 4, z * 4 + 3) * 0.28 + 0.2 * Math.max(0, y * 0.75 + z * 0.35) - 0.05; return R * (0.94 + 0.13 * Math.min(1, Math.max(0, (n - 0.4) / 0.1))); };
  add(g, lump(H, 260), M.clay('#d8e36a'));
  const at = (lat, lon, spin = 0) => { const o = onBall(g, 1, lat, lon, spin); const n = o.parent.position.clone().normalize(); const r = Math.max(R, H(n.x, n.y, n.z)); o.parent.position.copy(n.multiplyScalar(r - 0.02)); return o; };
  const red = M.paint('#e4472e'), cream = M.paint('#fff1d3'), blue = M.paint('#2c5fa8');
  house(at(62, -45, 0.4), [0, 0, 0], [0, 0, 0], 0.62, cream, red); house(at(52, 8, -0.3), [0, 0, 0], [0, 0, 0], 0.5, cream, blue); house(at(66, 95, 0.2), [0, 0, 0], [0, -0.6, 0], 0.55, M.paint('#ffcb45'), red); house(at(28, -52, -0.2), [0, 0, 0], [0, 0.6, 0], 0.42, cream, red);
  const tower = at(78, 20, 0.3); add(tower, rb(0.34, 1.0, 0.34, 0.04), M.paint('#f08a3c'), [0, 0.5, 0]); for (let y = 0; y < 4; y++) for (const x of [-0.08, 0.08]) add(tower, rb(0.08, 0.12, 0.03, 0.012), M.gloss('#fff3c4'), [x, 0.22 + y * 0.2, 0.17]);
  const tree = (lat, lon, k = 1) => { const t = at(lat, lon); add(t, rcyl(0.035, 0.2, 0.01), M.walnut(), [0, 0.08, 0]); add(t, turn([[0, 0], [0.17, 0, 0.05], [0.02, 0.42, 0.02], [0, 0.43]]), M.felt('#1f7a45'), [0, 0.13, 0], [0, 0, 0], k); };
  [[38, -20, 1], [32, -10, 0.8], [40, 40, 1.1], [30, 48, 0.9], [12, -45, 0.9], [8, -34, 0.7], [44, -70, 1], [20, 62, 0.9]].forEach((q) => tree(...q));
  for (const [la, lo, k] of [[14, 32, 1], [9, 42, 0.75]]) { const m = at(la, lo); add(m, lump((x, y, z) => 0.27 * k * (1 + 0.25 * noise(x * 3 + 5, y * 3, z * 3)), 60), M.clay('#8f7a68'), [0, 0, 0], [0, 0, 0], [1, 1.5, 1]); add(m, sph(0.13 * k), WHITE, [0, 0.31 * k, 0], [0, 0, 0], [1, 0.8, 1]); }
  // river running over the land and dripping off the planet
  const rv = [[56, -16], [44, -6], [34, 10], [22, 6], [12, 14], [0, 8], [-14, 14]].map(([la, lo]) => { const a = la * PI / 180, o = lo * PI / 180; const n = [Math.sin(o) * Math.cos(a), Math.sin(a), Math.cos(o) * Math.cos(a)]; const r = Math.max(R, H(...n)) + 0.0; return n.map((v) => v * r); }); add(g, sweep(rv.map((q) => q.map((v) => v * 0.955)), (t) => 0.13 + 0.05 * t, { seg: 160 }), M.gloss('#5cc4f5'));
  // stand
  const br = M.metal('#e6b24c', 0.2); add(g, new THREE.TorusGeometry(1.66, 0.05, 20, 120, PI * 1.12), br, [0, 0, -0.02], [0, 0.0, PI * 0.96]); limb(g, [0, -1.72, 0], [0, -1.3, 0], 0.06, br);
  add(s, turn([[0, 0], [0.95, 0, 0.08], [0.95, 0.16, 0.08], [0.4, 0.28, 0.12], [0.14, 0.5, 0.05], [0, 0.5]]), M.birch(), [-0.02, 0, 0]);
  // pencil planted like a flag pole
  const p = pencil(g, 2.0, 0.17, { barrel: M.paint('#ffc62e'), lead: BLACK, tipLen: 0.5 }); const n = v3([0.86, 0.72, 0.42]).normalize(); p.position.copy(n.clone().multiplyScalar(R - 0.16)); p.quaternion.setFromUnitVectors(v3([0, 1, 0]), v3([0.62, 0.85, 0.12]).normalize());
  // clouds on wires and a tiny plane circling
  const cl = M.felt('#ffffff'); puff(s, [[-2.35, 2.55, 0.35, 0.26], [-2.05, 2.7, 0.35, 0.34], [-1.72, 2.55, 0.38, 0.23]], cl); puff(s, [[1.65, 1.25, 0.8, 0.2], [1.93, 1.35, 0.8, 0.27], [2.2, 1.24, 0.78, 0.18]], cl);
  return cam([0.1, 2.12, 0], 0, 10, 13.2, { fov: 28, focus: [0, 2.4, 1.2] });
};

scenes.stapelwerk = (s) => {
  cyc(s, '#33539f', { back: -6 });
  const u = 0.56; const pal = { p: '#ff6fa3', y: '#ffd22e', m: '#3fd0a4', o: '#ff8a2a', l: '#a981f0', r: '#f0402f', s: '#5cc3ff', w: '#fff3dd' };
  const piece = (parent, cells, c, d = 0.6) => { const mat = M.gloss(pal[c], { coatRough: 0.08 }); const f = D.blend(0.001, ...cells.map(([x, y]) => D.box(x * u, y * u, 0, u / 2 - 0.012, u / 2 - 0.012, d / 2, 0.11))); const link = []; cells.forEach(([x, y]) => cells.forEach(([a, b]) => { if ((a === x + 1 && b === y) || (b === y + 1 && a === x)) link.push(D.box((x + a) / 2 * u, (y + b) / 2 * u, 0, u / 2 - 0.012, u / 2 - 0.012, d / 2, 0.11)); })); if (cells.length === 4 && cells[3][1] === 1 && cells[1][1] === 0 && cells[2][0] === cells[0][0]) link.push(D.box((cells[0][0] + 0.5) * u, 0.5 * u, 0, u / 2 - 0.012, u / 2 - 0.012, d / 2, 0.11)); const all = D.blend(0.001, f, ...link); const xs = cells.map((q) => q[0] * u), ys = cells.map((q) => q[1] * u), e = u / 2 + 0.06; return add(parent, clay(all, [Math.min(...xs) - e, Math.min(...ys) - e, -d / 2 - 0.06], [Math.max(...xs) + e, Math.max(...ys) + e, d / 2 + 0.06], 0.028), mat); };
  const t = [[[[-0.5, 0], [0.5, 0], [1.5, 0], [-1.5, 0]], 0, 0, 's'], [[[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]], -0.95, 1, 'y'], [[[0, 0], [1, 0], [0, 1], [0, 2]], 0.6, 1, 'p'], [[[-1, 0], [0, 0], [1, 0], [0, 1]], -1.4, 3, 'm'], [[[0, 0], [1, 0], [1, 1], [2, 1]], 0.65, 4, 'o'], [[[0, 0], [1, 0], [0, 1], [0, 2]], -1.4, 5, 'l'], [[[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]], 0.6, 6, 'w']];
  // lean: every row sits on a curved spine
  const spine = (row) => { let x = 0, y = 0, a = 0; for (let i = 0; i < row * 20; i++) { a = 0.01 + 0.036 * i / 20; x -= Math.sin(a) * u / 20; y += Math.cos(a) * u / 20; } return [x, y, a]; };
  const base = grp(s, [0.45, 0, 0], [0, -0.28, 0]); t.forEach(([cells, x, row, c], i) => { const [sx, sy, a] = spine(row); const g = grp(base, [sx, sy + u / 2, 0], [0, 0, a]); const h = grp(g, [x * u, 0, (i % 3 - 1) * 0.05], [0, (i % 2 ? 1 : -1) * 0.05, 0]); piece(h, cells, c); });
  const [tx, ty, ta] = spine(8); const top = grp(base, [tx - 0.15, ty + 0.62, 0.05], [0.1, 0.25, ta + 0.4]); piece(top, [[-1, 0], [0, 0], [1, 0], [1, 1]], 'r');
  // someone has to hold it
  figure(s, { p: [-1.75, 0.02, 0.45], r: [0.12, 1.2, 0], s: 1.3, body: M.paint('#ffb02e'), headTilt: [-0.35, -0.55, 0], eye: { big: true, r: 0.055, look: [0.3, 0.55] }, arms: [[[-0.35, 0.85, 0.35], [-0.24, 1.1, 0.72]], [[0.35, 0.85, 0.35], [0.24, 1.02, 0.74]]], legs: [[[-0.18, -0.12, 0.2], [-0.18, -0.36, 0.05]], [[0.18, -0.14, -0.2], [0.18, -0.34, -0.5]]] });
  add(s, rcyl(0.16, 0.12, 0.05), M.gloss(pal.p), [1.9, 0.06, 1.4]); const lo = grp(s, [2.35, 0.3, 0.55], [0, -0.4, 0]); piece(lo, [[0, 0]], 'y');
  return cam([-0.4, 2.72, 0], 0, 7, 16.8, { fov: 28, focus: [-0.3, 2.4, 0.4] });
};

function snakeHead(p, pos, rot, k, mat, { tongue = '#ff5d7a', brow } = {}) { // looks along +z
  const h = grp(p, pos, rot, k); add(h, clay(D.cut(0.05, D.blend(0.25, D.ell(0, 0.02, 0.28, 0.5, 0.36, 0.56), D.ell(0, 0.05, -0.12, 0.46, 0.4, 0.46), D.ball(-0.23, 0.32, 0.2, 0.19), D.ball(0.23, 0.32, 0.2, 0.19)), D.box(0, -0.12, 0.72, 0.34, 0.025, 0.36, 0.024)), [-0.7, -0.5, -0.7], [0.7, 0.7, 1], 0.028), mat);
  for (const x of [-1, 1]) { add(h, sph(1), WHITE, [x * 0.23, 0.39, 0.3], [0, 0, 0], [0.155, 0.17, 0.13]); add(h, sph(1), BLACK, [x * 0.21, 0.39, 0.4], [0, 0, 0], [0.085, 0.1, 0.06]); add(h, sph(0.024), WHITE, [x * 0.21 - 0.03, 0.44, 0.455]); add(h, sph(0.022), BLACK, [x * 0.09, 0.1, 0.835]); if (brow) add(h, rb(0.3, 0.075, 0.1, 0.035), mat, [x * 0.22, 0.58, 0.34], [0, 0, x * 0.42]); }
  const tg = M.clay(tongue); limb(h, [0, -0.13, 0.7], [0, -0.16, 0.95], 0.04, tg); limb(h, [0, -0.16, 0.95], [0.09, -0.1, 1.08], 0.032, tg); limb(h, [0, -0.16, 0.95], [-0.09, -0.1, 1.08], 0.032, tg); return h;
}
scenes.schlangenrevier = (s) => {
  cyc(s, '#8fdcc0', { back: -7 });
  const snake = (off, c1, c2, w) => { const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = off + t * PI * 1.28, r = 2.3 - 0.75 * t * t + 0.1 * Math.sin(t * 17); pts.push([Math.cos(a) * r * 1.08, 0.36 + 0, Math.sin(a) * r * 0.92]); }
    { const L = pts[26], S = Math.sign(L[0]); pts.push([L[0] * 0.98, 0.62, L[2] + 0.42 * S], [L[0] * 0.84, 1.1, L[2] * 0.6 + 0.45]); } const rad = (t) => 0.4 * Math.min(1, 0.12 + Math.pow(t * 3.2, 0.6)) + 0.012 * Math.sin(t * 160); const geo = sweep(pts, rad, { seg: 360, radial: 32 }); add(s, geo, bands(geo, 360, 32, w, [c1, c2])); return { e: pts[28] }; };
  const berry = M.clay('#b3165a', { coat: 0.8, coatRough: 0.25 }), rose = M.clay('#ff8fb0', { coat: 0.8, coatRough: 0.25 }), sun = M.clay('#ffbe2e', { coat: 0.8, coatRough: 0.25 }), green = M.clay('#0e7a6c', { coat: 0.8, coatRough: 0.25 });
  const a = snake(PI * 0.7, berry, rose, [26, 12]), b = snake(-PI * 0.3, green, sun, [14, 14, 30, 14]);
  snakeHead(s, [a.e[0], a.e[1] + 0.12, a.e[2]], [0.12, -1.0, 0], 1.3, berry); snakeHead(s, [b.e[0], b.e[1] + 0.12, b.e[2]], [0.12, 1.0, 0], 1.3, green, { tongue: '#ff5d4a' });
  const q = rng(5); const cols = ['#ff7a3c', '#ffd22e', '#ff5d8f', '#ffffff']; for (let i = 0; i < 15; i++) { const an = i * 2.4, r = i < 6 ? 0.2 + i * 0.11 : q(2.7, 3.6); add(s, sph(1), M.jelly(cols[i % 4], 1.2, 0.5), [Math.cos(an) * r, 0.15, Math.sin(an) * r * 0.8], [0, 0, 0], q(0.12, 0.19)); }
  return cam([0, 0.55, 0], 0, 32, 12, { fov: 27, focus: [0, 0.8, 0.8] });
};

scenes.snake = (s) => {
  cyc(s, '#bfd98a', { back: -6 });
  const pts = [[-3.0, 0, -1.5], [-2.2, 0, -1.9], [-1.0, 0, -1.55], [-0.6, 0, -0.75], [-1.3, 0, -0.1], [-2.3, 0, 0.35], [-2.2, 0, 1.2], [-1.2, 0, 1.45], [-0.3, 0, 1.0]]; const c = new THREE.CatmullRomCurve3(pts.map(v3)); const N = 15; const wood = M.birch({ axis: 1 }), green = M.paint('#2f8f3e'), dk = M.paint('#1d6a35');
  for (let i = 0; i < N; i++) { const t = i / (N - 0.2), p = c.getPointAt(t), d = c.getTangentAt(t), r = 0.2 + 0.2 * Math.min(1, i / 5); const g = grp(s, [p.x, 0.43, p.z], [0, Math.atan2(d.x, d.z), 0]); const o = turn([[0, -0.2], [r * 0.86, -0.2, 0.05], [r, 0, 0.16], [r * 0.86, 0.2, 0.05], [0, 0.2]]); o.rotateX(PI / 2); add(g, o, i % 3 === 0 ? dk : i % 3 === 1 ? green : wood); }
  const cord = Array.from({ length: 40 }, (_, i) => { const p = c.getPointAt(i / 39); return [p.x, 0.43, p.z]; }); add(s, sweep(cord, 0.07, { seg: 200, radial: 14 }), M.felt('#f3e3bd'));
  // head with open wooden jaws
  const h = grp(s, [0.12, 0.62, 0.86], [0, 1.32, 0], 1.2); const jaw = (up) => { const g = grp(h, [0, up ? 0.06 : -0.04, -0.2], [up ? -0.42 : 0.2, 0, 0]); add(g, rb(0.86, up ? 0.42 : 0.24, 1.1, 0.12), green, [0, up ? 0.2 : -0.12, 0.45]); add(g, rb(0.7, 0.05, 0.92, 0.02), M.paint('#e8402c'), [0, up ? 0.0 : 0.0, 0.47]); if (up) for (const x of [-0.24, 0.24]) add(g, turn([[0, -0.2], [0.03, -0.17, 0.02], [0.065, 0], [0, 0]]), WHITE, [x, 0, 0.88]); return g; };
  const up = jaw(true); jaw(false); eyes(up, { x: 0.23, y: 0.5, z: 0.3, r: 0.1, big: true, look: [0.25, 0] }); for (const x of [-1, 1]) { const w = rcyl(0.13, 0.1, 0.03); w.rotateZ(PI / 2); add(h, w, wood, [x * 0.46, 0.0, -0.18]); } add(h, sweep([[0, -0.03, 0.2], [0, 0.03, 0.7], [0.08, 0.12, 1.05]], 0.05, { seg: 40, radial: 14 }), M.felt('#ff6a7c'));
  // apple with a very surprised tenant
  const a = grp(s, [2.02, 0, 0.66], [0.05, -0.2, -0.08], 1.18); add(a, turn([[0.0, 0.1], [0.12, 0.06], [0.3, 0.0, 0.12], [0.62, 0.2, 0.3], [0.8, 0.75, 0.42], [0.62, 1.24, 0.3], [0.28, 1.3, 0.2], [0.05, 1.06, 0.05], [0, 1.05]]), M.gloss('#dd1f26', { kind: 2, bump: 0.3 }), [0, 0, 0], [0, 0, 0], [1, 1, 1]);
  add(a, sweep([[0, 1.02, 0], [0.03, 1.3, 0], [0.12, 1.55, 0.02]], (t) => 0.045 + 0.02 * t, { seg: 30, radial: 14 }), M.walnut()); add(a, sph(1), M.felt('#2f8f3e'), [0.36, 1.5, 0.02], [0.3, 0.3, 0.35], [0.3, 0.035, 0.15]);
  add(a, sph(1), { color: '#5a1010' }, [-0.33, 0.82, 0.685], [0.05, -0.45, 0], [0.18, 0.18, 0.05]); const w = M.clay('#ffd98a'); add(a, sweep([[-0.28, 0.78, 0.55], [-0.36, 0.84, 0.86], [-0.42, 1.04, 1.0], [-0.44, 1.2, 1.02]], (t) => 0.115 + 0.01 * Math.sin(t * 40), { seg: 80 }), w); const wh = grp(a, [-0.44, 1.24, 1.02], [0, -0.55, 0]); add(wh, sph(0.165), w); eyes(wh, { x: 0.075, y: 0.05, z: 0.12, r: 0.042, big: true, look: [-0.35, 0] }); add(wh, sph(1), { color: '#5b1f1a' }, [0, -0.06, 0.15], [0, 0, 0], [0.035, 0.05, 0.02]);
  return cam([0.05, 0.75, 0.2], 6, 20, 11, { fov: 28, focus: [0.8, 0.9, 1.0] });
};

scenes.zellkampf = (s) => {
  cyc(s, '#f7839f', { back: -6 });
  const blob = (p, r, mat, bump = 0.16, sq = 0.93) => { const g = grp(s, p); add(g, lump((x, y, z) => r * (1 + bump * (noise(x * 1.6 + p[0] * 3 + 9, y * 1.6 + 4, z * 1.6) - 0.5)) * (y < 0 ? 1 - 0.1 * y * y : 1), 150), mat, [0, 0, 0], [0, 0, 0], [1, sq, 1]); return g; };
  // the big one, mouth wide open; lunch is still visible
  const R = 1.72, big = grp(s, [-0.95, 1.55, -0.1], [0, 0.52, 0]); const j = M.jelly('#2bbcc6', 0.4, 0.97, { rough: 0 });
  add(big, clay(D.cut(0.16, D.bumpy(D.ell(0, 0, 0, R, R * 0.93, R), 0.26, 1.1, 3), D.ell(0, -0.3, 1.5, 0.92, 0.6, 1.0)), [-2, -1.9, -2], [2, 1.9, 2], 0.045), j); eyes(big, { x: 0.52, y: 0.68, z: 1.36, r: 0.17, big: true, look: [0.35, -0.35] });
  { const body = D.ell(0, 0, 0, R * 0.965, R * 0.89, R * 0.965), out = D.ell(0, -0.3, 1.5, 1.0, 0.68, 1.08), cav = D.ell(0, -0.3, 1.5, 0.93, 0.61, 1.01); add(big, clay((a, b, c) => Math.max(body(a, b, c), out(a, b, c), -cav(a, b, c)), [-1.2, -1.2, 0.2], [1.2, 0.6, 1.8], 0.025), M.clay('#0a4a5c')); add(big, sph(1), M.clay('#ff6f86'), [0, -0.78, 1.05], [0.25, 0, 0], [0.42, 0.13, 0.45]); }
  const eaten = grp(big, [-1.12, 0.12, 0.5], [0, -0.45, 0.4]); add(eaten, sph(0.36), M.clay('#ffd23f')); eyes(eaten, { x: 0.12, y: 0.05, z: 0.31, r: 0.052, big: true }); add(eaten, sph(1), { color: '#5b1f1a' }, [0, -0.13, 0.33], [0, 0, 0], [0.05, 0.05, 0.02]);
  add(big, sph(0.42), M.clay('#0a5b73'), [0.5, -0.65, -0.35]); add(big, sph(0.13), M.clay('#ff8fb0'), [0.95, 0.1, 0.45]);
  // the ones trying to get away
  const run = (p, r, c, ry, look) => { const b = blob([p[0], r * 0.92, p[2]], r, M.jelly(c, 0.9, 0.62)); b.rotation.y = ry; add(b, sph(r * 0.34), M.clay(c), [0, -r * 0.1, -r * 0.2]); eyes(b, { x: r * 0.32, y: r * 0.26, z: r * 0.9, r: r * 0.15, big: true, look }); add(b, sph(1), { color: '#6b1030' }, [0, -r * 0.18, r * 0.95], [0.1, 0, 0], [r * 0.13, r * 0.18, r * 0.06]); };
  run([1.75, 0, 1.25], 0.72, '#ffd23f', -0.35, [-0.5, 0.35]); run([2.55, 0, -0.2], 0.52, '#fff1e0', -0.3, [-0.5, 0.2]); run([0.72, 0, 2.05], 0.34, '#ff5a3c', -0.3, [-0.4, 0.5]);
  const q = rng(9); for (let i = 0; i < 13; i++) { const x = q(-3.6, 3.6), z = q(-2.4, 2.8); if (Math.hypot(x + 0.95, z + 0.1) < 2 || Math.hypot(x - 1.75, z - 1.2) < 1.1) continue; const r = q(0.09, 0.17); add(s, sph(r), M.jelly(['#0c8f9c', '#ffd23f', '#fff1e0', '#b3165a'][i % 4], 1.5, 0.5), [x, r, z]); }
  return cam([0.1, 1.38, 0.2], 0, 13, 12.6, { fov: 28, focus: [0.3, 1.4, 1.3] });
};

scenes.kartensturm = (s) => {
  cyc(s, '#7a3a72', { back: -6.5 });
  const C = { r: '#e8432f', y: '#ffc52b', t: '#1fa596', b: '#3d7fd6' }, cream = '#fff4dc';
  const face = (bg, t) => M.print((c, w, h) => { c.fillStyle = cream; c.fillRect(0, 0, w, h); c.fillStyle = bg; c.beginPath(); c.roundRect(80, 58, w - 160, h - 116, 90); c.fill(); c.save(); c.translate(w / 2, h / 2); c.scale(1, 0.66); c.fillStyle = cream; c.strokeStyle = cream; c.lineJoin = c.lineCap = 'round';
    if (t === 'bolt') { c.beginPath(); [[70, -400], [-240, 60], [-30, 60], [-90, 400], [240, -90], [40, -90]].forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); c.fill(); }
    else if (t === 'swirl') { c.lineWidth = 80; c.beginPath(); for (let i = 0; i < 90; i++) { const a = i / 90 * 5.2 * PI, r = 20 + i * 3.4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); }
    else if (t === 'star') { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i & 1 ? 140 : 330; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); }
    else { c.font = `800 760px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 50); } c.restore(); }, { coat: 0.8, coatRough: 0.22 });
  const mats = [['r', '7'], ['y', 'bolt'], ['t', '3'], ['b', 'swirl'], ['y', '5'], ['r', 'star'], ['b', '9'], ['t', 'bolt'], ['r', '2'], ['y', 'swirl'], ['t', 'star'], ['b', '4']].map(([c, t]) => face(C[c], t)); const rim = M.card(cream);
  const q = rng(21); const card = (p, r, m, k, sc = 1) => add(s, bend(subdiv(0.92, 1.38, 0.028, 0.12, 28), k), [m, rim], p, r, sc);
  // funnel of cards
  const N = 31; for (let i = 0; i < N; i++) { const t = i / (N - 1), a = i * 1.22 + 0.5, r = 0.35 + 2.15 * t ** 1.1, y = 0.62 + 3.75 * t; const p = [Math.sin(a) * r, y + q(-0.1, 0.1), Math.cos(a) * r * 0.8]; card(p, [q(-0.45, 0.25), a + (Math.cos(a) < 0 ? PI : 0) + q(-0.3, 0.3), q(-0.55, 0.55) + 0.25], mats[(i * 5) % 12], (Math.cos(a) < 0 ? 1 : -1) * (0.45 + 0.3 * q()), 0.72 + 0.38 * t); }
  // whoever wanted to draw just one card
  figure(s, { p: [2.05, 1.35, 1.75], r: [0.1, -0.35, 0.72], s: 1.12, body: M.paint('#ffb02e'), headTilt: [0, 0.1, -0.5], eye: { big: true, r: 0.062, look: [-0.2, 0.3] }, arms: [[[-0.5, 1.0, 0.05], [-0.46, 1.62, 0.1]], [[0.52, 0.85, 0.1], [0.78, 1.15, 0.2]]], legs: [[[-0.3, -0.25, 0.15], [-0.42, -0.45, -0.15]], [[0.28, -0.22, 0.1], [0.46, -0.5, 0.2]]] });
  // pile the storm rises from
  for (let i = 0; i < 9; i++) add(s, subdiv(0.95, 1.42, 0.035, 0.12, 12), [mats[(i * 7 + 3) % 12], rim], [q(-0.06, 0.06), 0.03 + i * 0.038, 0.3 + q(-0.06, 0.06)], [-PI / 2, 0, q(-0.25, 0.25)]);
  card([-2.0, 0.03, 1.5], [-PI / 2, 0, 0.5], mats[4], -0.05); card([2.35, 0.03, 0.9], [-PI / 2, 0, -0.7], mats[2], -0.05);
  return cam([0.25, 2.5, 0], 0, 9, 15.2, { fov: 28, focus: [0.3, 2.4, 1.4], lens: 0.1 });
};

scenes.mietkoenig = (s) => {
  cyc(s, '#7b5cb0', { back: -6 });
  const gold = M.metal('#f0b840', 0.2), green = M.paint('#1f8a5b'), dk = M.paint('#12603f'), red = M.paint('#e0402c'), cream = M.paint('#fff1d3');
  // corner of the board: a street of coloured lots
  const cols = ['#ff8a3a', '#ff8a3a', '#e0402c', '#e0402c', '#ffc52b', '#ffc52b', '#3fa7dd']; for (let i = 0; i < 7; i++) { const x = (i - 3) * 1.06; add(s, rb(1.02, 0.14, 1.75, 0.05), M.card('#fdf0d2'), [x, 0.07, 1.35]); add(s, rb(0.98, 0.05, 0.42, 0.02), M.paint(cols[i]), [x, 0.15, 0.72]); }
  // throne of coins
  const st = [[0, 0, 11, 0.62], [-0.78, 0.18, 7, 0.5], [0.8, 0.14, 8, 0.5], [0.35, 0.78, 4, 0.46], [-0.42, 0.78, 5, 0.46]]; st.forEach(([x, z, n, r], i) => coins(s, [x, 0, z - 0.65], n, r, gold, i + 2));
  // the duck
  const d = grp(s, [0, 1.24, -0.6], [0, -0.42, 0], 1.12); const y = M.gloss('#ffd01f', { coatRough: 0.12 });
  add(d, clay(D.blend(0.28, D.ell(0, 0.42, 0, 0.66, 0.46, 0.8), D.cone([0, 0.62, -0.55], [0, 0.98, -0.98], 0.24, 0.06), D.ball(0, 1.22, 0.36, 0.44), D.cone([0, 0.7, 0.25], [0, 1.0, 0.33], 0.36, 0.3)), [-0.9, -0.15, -1.2], [0.9, 1.8, 1], 0.03), y);
  for (const x of [-1, 1]) add(d, clay(D.blend(0.12, D.ell(x * 0.62, 0.5, -0.06, 0.13, 0.27, 0.44), D.cone([x * 0.66, 0.55, -0.35], [x * 0.72, 0.74, -0.62], 0.12, 0.05)), [x > 0 ? 0.3 : -1, 0.1, -0.9], [x > 0 ? 1 : -0.3, 1, 0.6], 0.025), y);
  const beak = M.gloss('#ff7a1f'); add(d, clay(D.blend(0.05, D.ell(0, 1.17, 0.84, 0.23, 0.065, 0.24), D.ell(0, 1.06, 0.79, 0.16, 0.05, 0.17)), [-0.4, 0.9, 0.4], [0.4, 1.4, 1.2], 0.02), beak); eyes(d, { x: 0.2, y: 1.36, z: 0.72, r: 0.065, lid: { mat: y, h: 1.3, tilt: -0.12 } });
  const cr = grp(d, [0, 1.58, 0.3], [-0.1, 0, 0.12], 1.25); add(cr, turn([[0.27, 0], [0.31, 0, 0.02], [0.31, 0.14, 0.02], [0.27, 0.14]]), gold); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; add(cr, turn([[0, 0], [0.1, 0], [0.015, 0.26, 0.01], [0, 0.26]], 24), gold, [Math.sin(a) * 0.285, 0.1, Math.cos(a) * 0.285], [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15]); add(cr, sph(0.05), i % 2 ? M.gloss('#e0402c') : M.gloss('#3fa7dd'), [Math.sin(a) * 0.33, 0.38, Math.cos(a) * 0.33]); } add(cr, sph(1), M.felt('#c22a4a'), [0, 0.12, 0], [0, 0, 0], [0.25, 0.17, 0.25]);
  // property
  house(s, [-2.05, 0, -0.75], [0, 0.35, 0], 1.75, red, M.paint('#a8231c'), { h: 1.0 }); house(s, [2.05, 0, -0.65], [0, -0.35, 0], 1.3, green, dk); house(s, [3.05, 0, -1.6], [0, -0.3, 0], 1.3, green, dk); house(s, [-3.3, 0, -1.7], [0, 0.4, 0], 1.3, green, dk); house(s, [2.12, 0.14, 0.95], [0, -0.2, 0], 0.72, green, dk);
  die(s, [-1.35, 0.43, 1.35], [0, 0.5, 0], 0.58, WHITE, BLACK, [6, 5, 3]); die(s, [-0.45, 0.40, 1.85], [0, -0.3, 0], 0.52, M.paint('#e0402c'), WHITE, [5, 4, 6]);
  coins(s, [1.05, 0.14, 1.65], 3, 0.36, gold, 9); add(s, coin(0.36), gold, [0.42, 0.42, 1.32], [1.25, 0.2, 0.35]); add(s, coin(0.3), gold, [1.25, 2.65, 0.1], [1.0, 0.3, 0.6]); add(s, coin(0.3), gold, [-1.2, 3.1, -0.2], [0.8, 0, -0.7]);
  return cam([0, 1.55, 0], 3, 13, 12.9, { fov: 28, focus: [0, 2.0, 0] });
};

/* Tin ship along +x */
function ship(p, pos, rot, k, { low, side, deck, tower, funnel, band, gun = true } = {}) {
  const g = grp(p, pos, rot, k); const L = 3.4, W = 0.56, w = (t) => W * Math.min(1, (1 - Math.abs(2 * t - 1) ** (t > 0.5 ? 2.1 : 4.5))) ** 0.75, sheer = (t) => 0.5 + 0.42 * Math.max(0, t - 0.55) ** 1.5 * 2 + 0.1 * Math.max(0, 0.3 - t);
  const shell = (v0, v1, out) => { const pos2 = [], idx = [], nx = 90, nv = 14; for (let i = 0; i <= nx; i++) { const t = i / nx, ww = w(t); for (let j = 0; j <= nv; j++) { const v = v0 + (v1 - v0) * j / nv; const y = -0.42 + (sheer(t) + 0.42) * v; const fl = (0.55 + 0.45 * Math.min(1, v * 1.6) ** 0.7) * Math.min(1, (v * 5) ** 0.5); pos2.push((t - 0.5) * L * (0.86 + 0.14 * v) + (t > 0.5 ? 0.12 * v * (t - 0.5) : 0), y, ww * fl + out); } }
    const n = nv + 1; for (let i = 0; i < nx; i++) for (let j = 0; j < nv; j++) { const a = i * n + j; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3)); q.setIndex(idx); q.computeVertexNormals(); return q; };
  const both = (geo, m) => { add(g, geo, m); add(g, geo, m, [0, 0, 0], [0, 0, 0], [1, 1, -1]); }; both(shell(0, 0.42, 0), low); both(shell(0.42, 1, 0), side); both(shell(0.42, 0.47, 0.012), band);
  const sh = new THREE.Shape(); const pt = []; for (let i = 0; i <= 60; i++) { const t = i / 60; pt.push([(t - 0.5) * L + (t > 0.5 ? 0.12 * (t - 0.5) : 0), w(t) * 1.0]); } const dk = []; const id = []; pt.forEach(([x, z], i) => { const y = sheer(i / 60) - 0.07; dk.push(x, y, z, x, y, -z); if (i) { const a = (i - 1) * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dk, 3)); dg.setIndex(id); dg.computeVertexNormals(); add(g, dg, deck);
  for (const z of [1, -1]) add(g, sweep(pt.map(([x, q2], i) => [x, sheer(i / 60), q2 * z]), 0.028, { seg: 160, radial: 12 }), band);
  add(g, rb(1.3, 0.34, 0.66, 0.07), tower, [-0.1, 0.62, 0]); add(g, rb(0.72, 0.34, 0.56, 0.07), tower, [0.12, 0.92, 0]); add(g, rb(0.8, 0.06, 0.64, 0.03), band, [0.12, 1.1, 0]);
  for (let i = 0; i < 4; i++) for (const z of [1, -1]) { const o = turn([[0.05, 0], [0.085, 0, 0.01], [0.085, 0.03, 0.01], [0.05, 0.03]], 30); o.rotateX(PI / 2); add(g, o, M.metal('#e6c36a'), [-0.55 + i * 0.3, 0.64, z * 0.32], [0, z < 0 ? PI : 0, 0]); add(g, sph(1, 24, 16), M.gloss('#23405f'), [-0.55 + i * 0.3, 0.64, z * 0.325], [0, 0, 0], [0.055, 0.055, 0.015]); }
  for (const [x, h] of [[-0.35, 0.62], [-0.78, 0.5]]) { const f = grp(g, [x, 0.78, 0], [0, 0, 0.1]); add(f, rcyl(0.17, h, 0.03, 0.16), funnel); add(f, rcyl(0.178, 0.12, 0.02), band, [0, h * 0.25, 0]); add(f, rcyl(0.13, 0.02, 0.005), BLACK, [0, h / 2 + 0.002, 0]); }
  if (gun) { add(g, rcyl(0.24, 0.2, 0.06, 0.2), tower, [0.98, 0.66, 0]); for (const z of [-0.08, 0.08]) limb(g, [1.08, 0.72, z], [1.5, 0.84, z], 0.04, M.metal('#8c98a5')); }
  limb(g, [0.12, 1.1, 0], [0.05, 1.75, 0], 0.022, M.metal('#d8dde2')); return g;
}
scenes['schiffe-versenken'] = (s) => {
  cyc(s, '#3a5c94', { back: -6.5, y: -1 });
  const wave = (x, z) => 0.13 * Math.sin(x * 1.5 + z * 0.8) + 0.09 * Math.sin(z * 2.1 - x * 0.7 + 1) + 0.05 * Math.sin(x * 3.3 + z * 2.4); const sea = grp(s, [0, 0, 0]); const e = 3.7; add(sea, field((x, z) => { const d = Math.max(Math.abs(x) / 1.18, Math.abs(z)) - e + 0.45; return wave(x, z) - (d > 0 ? d * d * 4 : 0); }, e * 2.36, e * 2, 260, 220), M.gloss('#1b6fb5', { kind: 2, bump: 1.2, coatRough: 0.1 })); add(sea, rb(e * 2.34, 1, e * 1.98, 0.1), M.gloss('#1b6fb5'), [0, -1.0, 0]);
  const cream = M.tin('#fff3dc'), red = M.tin('#e5352b'), navy = M.tin('#1d3557');
  const sh = ship(s, [-0.55, 0.32, 0.75], [-0.12, 0.32, 0.2], 1.16, { low: red, side: cream, deck: M.birch({ axis: 0 }), tower: cream, funnel: red, band: M.tin('#ffc22e') });
  // clockwork key
  const key = grp(sh, [-1.25, 0.78, 0], [0, 0.4, 0]); const br = M.metal('#e8b84e', 0.2); limb(key, [0, -0.4, 0], [0, 0.18, 0], 0.045, br); for (const x of [-0.16, 0.16]) add(key, new THREE.TorusGeometry(0.13, 0.045, 16, 40), br, [x, 0.3, 0]);
  // captain
  const cp = grp(sh, [0.5, 1.06, 0.12], [0.1, 0.7, -0.25], 1.0); add(cp, sph(0.27), M.wood('#efcf9f', '#d7a568'), [0, 0.26, 0]); eyes(cp, { x: 0.09, y: 0.3, z: 0.24, r: 0.045, big: true, look: [0.5, 0.2] }); add(cp, sph(1), { color: '#5b1f1a' }, [0, 0.14, 0.25], [0.2, 0, 0], [0.05, 0.06, 0.02]); add(cp, rcyl(0.21, 0.14, 0.05, 0.27), cream, [0, 0.52, 0], [-0.15, 0, 0.1]); add(cp, rcyl(0.22, 0.05, 0.02), navy, [0, 0.45, 0], [-0.15, 0, 0.1]);
  // near miss
  const F = [1.95, 0, 0.35], w = M.gloss('#eaf8ff', { coatRough: 0.05 }); const q = rng(14), parts = [D.cone([F[0], 0, F[2]], [F[0], 1.5, F[2]], 0.52, 0.26), D.cone([F[0], 1.3, F[2]], [F[0] + 0.05, 2.6, F[2]], 0.27, 0.13), D.ball(F[0] + 0.08, 3.1, F[2], 0.13)]; for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI + q(-0.15, 0.15), r = q(0.55, 1.1), h = q(1.3, 2.6), b = [F[0] + Math.cos(a) * r, h, F[2] + Math.sin(a) * r * 0.9]; const m = [F[0] + Math.cos(a) * r * 0.55, h * 0.62, F[2] + Math.sin(a) * r * 0.5]; parts.push(D.cone([F[0], 0.35, F[2]], m, 0.2, 0.13), D.cone(m, b, 0.13, 0.07), D.ball(b[0] + Math.cos(a) * 0.16, h + 0.22, b[2] + Math.sin(a) * 0.12, q(0.06, 0.11))); } for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, r = 0.82; parts.push(D.ball(F[0] + Math.cos(a) * r, 0.08, F[2] + Math.sin(a) * r * 0.9, q(0.2, 0.3))); }
  add(s, clay(D.blend(0.2, ...parts), [0.4, -0.3, -1.2], [3.5, 3.5, 1.9], 0.034), w);
  // foam at the bow, target pegs, a small ship sneaking off
  { const L = Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [-2.55 + t * 3.0, 0.02 + 0.03 * Math.sin(i * 2), 1.42 + 0.42 * Math.sin(t * PI) - t * 0.25, 0.13 + 0.05 * Math.sin(i * 1.7) ** 2]; }); puff(s, L, w, { k: 0.3, cell: 0.03, bump: 0.08 }); }
  ship(s, [-1.9, 0.28, -2.1], [0.05, 2.9, -0.06], 0.66, { low: navy, side: M.tin('#7fa3c7'), deck: M.birch({ axis: 0 }), tower: M.tin('#b9cfe2'), funnel: navy, band: red, gun: true });
  for (const [x, z, m] of [[2.9, 2.0, red], [-3.2, 2.35, cream]]) { const pg = grp(s, [x, 0.12, z], [0.1, 0, 0.1]); add(pg, rcyl(0.1, 0.5, 0.03), m); add(pg, sph(0.2), m, [0, 0.35, 0]); }
  return cam([0.35, 1.3, 0], 0, 15, 13.3, { fov: 28, focus: [-0.2, 1.2, 0.9] });
};

scenes['ludo-club'] = (s) => {
  cyc(s, '#ecd3a4', { back: -7 });
  const P = { r: '#dd3427', y: '#ffbf1f', g: '#249a55', b: '#2368c4' }, pm = Object.fromEntries(Object.entries(P).map(([k, c]) => [k, M.paint(c)])); const cream = M.paint('#fffaf0');
  const b = grp(s, [0, 0.2, 0], [0, 0.6, 0]); const u = 0.62; add(b, rb(11 * u + 0.5, 0.4, 11 * u + 0.5, 0.16), M.birch({ axis: 0, scale: 0.8 })); add(b, rb(11 * u + 0.86, 0.34, 11 * u + 0.86, 0.16), pm.r, [0, -0.07, 0]);
  const disc = turn([[0, 0], [0.245, 0], [0.245, 0.05, 0.02], [0, 0.05]], 48); const path = []; const X = (i) => (i - 5) * u;
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const arm = (i >= 4 && i <= 6) || (j >= 4 && j <= 6); if (!arm) continue; if (i === 5 && j === 5) { add(b, rb(0.5, 0.08, 0.5, 0.03), M.walnut(), [0, 0.21, 0]); continue; } let c = null; if (i === 5 && j > 0 && j < 5) c = 'g'; else if (i === 5 && j > 5 && j < 10) c = 'r'; else if (j === 5 && i > 0 && i < 5) c = 'y'; else if (j === 5 && i > 5 && i < 10) c = 'b'; if (i === 6 && j === 0) c = 'g'; if (i === 4 && j === 10) c = 'r'; if (i === 0 && j === 4) c = 'y'; if (i === 10 && j === 6) c = 'b'; if (i === 5 && (j === 4 || j === 6) || j === 5 && (i === 4 || i === 6)) { /* home row */ } add(b, disc, c ? pm[c] : cream, [X(i), 0.19, X(j)]); }
  const kegel = (p, r, c, k = 1, face) => { const g = grp(b, p, r, k); add(g, turn([[0, 0], [0.27, 0, 0.05], [0.27, 0.09, 0.05], [0.12, 0.6, 0.2], [0.09, 0.68], [0, 0.7]]), pm[c]); add(g, sph(0.215), pm[c], [0, 0.82, 0]); if (face) { const f = grp(g, [0, 0.84, 0], [0, face, 0]); eyes(f, { x: 0.08, y: 0.02, z: 0.185, r: 0.038, big: true, look: [0.1, 0] }); add(f, sph(1), { color: '#4a1512' }, [0, -0.09, 0.2], [0.2, 0, 0], [0.035, 0.045, 0.015]); } return g; };
  for (const [i, j, c] of [[1.4, 1.4, 'y'], [8.6, 1.4, 'g'], [1.4, 8.6, 'r'], [8.6, 8.6, 'b']]) for (const [a, d] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) { add(b, turn([[0, 0], [0.32, 0], [0.32, 0.05, 0.02], [0, 0.05]], 56), pm[c], [X(i + a), 0.19, X(j + d)]); if (!(c === 'r' && a > 0 && d > 0) && !(c === 'b' && a < 0)) kegel([X(i + a), 0.24, X(j + d)], [0, 0, 0], c, 1.05); }
  // red kicks blue off its field
  kegel([X(4.5), 0.52, X(8)], [0, 0, -0.42], 'r', 1.75, -0.2); kegel([X(6.75), 1.45, X(7.0)], [0.35, 0, -1.0], 'b', 1.75, -0.75);
  for (const [x, y, z, r] of [[5.3, 0.35, 8.5, 0.12], [5.75, 0.33, 8.75, 0.09], [5.0, 0.32, 8.95, 0.08]]) add(b, sph(r), M.felt('#fffaf0'), [X(x), y, X(z)]);
  die(s, [1.75, 0.78, 2.6], [0, 0.35, 0], 0.72, WHITE, M.gloss('#dd3427'), [6, 5, 3]);
  return cam([0.6, 0.95, 0.85], 0, 31, 12.4, { fov: 28, focus: [0, 1, 2.2] });
};

scenes.wuestensprint = (s) => {
  cyc(s, '#ee9384', { back: -9, R: 5 });
  const sand = M.sand('#e8a83e', '#ffd98a'), sand2 = M.sand('#dc8f45', '#f7bf78');
  add(s, field((x, z) => 0.12 * Math.sin(x * 0.9 + z * 0.5) + 0.1 * Math.sin(z * 1.3 + x * 0.3) + 0.012 * Math.sin((x * 0.4 + z) * 16 + Math.sin(x * 2)), 22, 9, 420, 300), sand, [0, 0.26, 1.2]);
  const dune = (z, h, w, c, m) => add(s, field((x, q) => h * Math.exp(-(((x - c) / w) ** 2)) * Math.max(0, 1 - (q / 1.6) ** 2) + 0.02 * Math.sin(x * 9 + q * 5), 22, 3.4, 200, 60), m, [0, -0.15, z]); dune(-3.6, 1.5, 3.2, -3.4, sand2); dune(-3.0, 1.0, 2.4, 3.8, sand); dune(-5.2, 2.0, 4, 2.6, M.sand('#cf7550', '#eda37a'));
  const sun = rcyl(1.55, 0.14, 0.05); sun.rotateX(PI / 2); add(s, sun, M.card('#ffe08a'), [1.5, 3.3, -6.4]);
  // cactus
  const cg = M.clay('#2f9a62'), cx = grp(s, [0.35, 0.2, 0.35]); const ribs = (r0, h) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([0, t * h, 0]); } const g = turn([[0, 0], [r0 * 0.9, 0], [r0, h * 0.4, 0.2], [r0 * 0.95, h - r0 * 0.9], ...Array.from({ length: 9 }, (_, i) => [Math.max(0, Math.cos((i + 1) / 9 * PI / 2) * r0 * 0.95), h - r0 * 0.9 + Math.sin((i + 1) / 9 * PI / 2) * r0 * 0.9])], 160); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 - 0.09 * Math.abs(Math.sin(a * 5)) ** 0.7; P.setX(i, x * k); P.setZ(i, z * k); } g.computeVertexNormals(); return g; };
  add(cx, ribs(0.36, 1.55), cg); for (const [sx, y, h] of [[-1, 0.62, 0.62], [1, 0.45, 0.7]]) { add(cx, sweep([[0, y, 0], [sx * 0.42, y, 0], [sx * 0.62, y + 0.12, 0], [sx * 0.64, y + 0.35, 0]], 0.17, { seg: 60 }), cg); add(cx, ribs(0.19, h), cg, [sx * 0.64, y + 0.25, 0]); }
  const q = rng(3); for (let i = 0; i < 46; i++) { const a = q(-0.4, PI + 0.4), y = q(0.2, 1.4); limb(cx, [Math.cos(a) * 0.32, y, Math.sin(a) * 0.32], [Math.cos(a) * 0.45, y + 0.02, Math.sin(a) * 0.45], 0.011, WHITE); } for (let i = 0; i < 6; i++) { const a = i * PI / 3; add(cx, sph(1), M.clay('#ff5f7e'), [Math.cos(a) * 0.1 + 0.04, 1.58, Math.sin(a) * 0.1 + 0.05], [0, -a, 0.5], [0.13, 0.05, 0.08]); }
  // fennec, mid-leap, running towards +x
  const f = grp(s, [0.05, 2.5, 0.45], [0, -0.3, 0.2], 1.08), fur = M.clay('#f6c583'), pale = M.clay('#fff0d6'), dark = M.clay('#7a4028'), z2 = 0.17;
  const legs = [[[0.55, -0.12, z2], [0.98, -0.2, z2], [1.38, 0.02, z2]], [[0.5, -0.12, -z2], [0.88, -0.3, -z2], [1.24, -0.22, -z2]], [[-0.55, -0.1, z2], [-0.95, -0.36, z2], [-1.42, -0.42, z2]], [[-0.55, -0.1, -z2], [-1.0, -0.22, -z2], [-1.42, -0.18, -z2]]];
  const body = [D.ell(0, 0, 0, 0.72, 0.34, 0.31), D.ball(0.42, 0.06, 0, 0.34), D.ball(-0.46, -0.02, 0, 0.32), D.cone([0.5, 0.12, 0], [0.78, 0.5, 0], 0.26, 0.24)]; for (const l of legs) body.push(D.cone(l[0], l[1], 0.16, 0.1), D.cone(l[1], l[2], 0.1, 0.085));
  body.push(D.cone([-0.7, 0.05, 0], [-1.05, 0.3, 0], 0.12, 0.2), D.cone([-1.05, 0.3, 0], [-1.5, 0.52, 0], 0.22, 0.19)); add(f, clay(D.blend(0.14, ...body), [-2, -0.7, -0.6], [1.7, 0.95, 0.6], 0.026), fur);
  for (const l of legs) add(f, sph(1), dark, l[2], [0, 0, 0], [0.13, 0.095, 0.1]); add(f, clay(D.cone([-1.52, 0.53, 0], [-1.86, 0.68, 0], 0.2, 0.07), [-2.1, 0.2, -0.3], [-1.2, 1, 0.3], 0.025), dark); add(f, sph(1), pale, [0.62, -0.02, 0], [0, 0, 0.6], [0.24, 0.36, 0.27]);
  const h = grp(f, [0.92, 0.72, 0], [0, 0.95, -0.12], 1.12); // head looks along +z before the turn
  add(h, clay(D.blend(0.16, D.ell(0, 0, 0, 0.42, 0.36, 0.37), D.cone([0, -0.1, 0.25], [0, -0.13, 0.55], 0.19, 0.075)), [-0.55, -0.5, -0.5], [0.55, 0.5, 0.75], 0.024), fur); for (const x of [-1, 1]) { add(h, sph(1), pale, [x * 0.2, -0.12, 0.2], [0, x * 0.5, 0], [0.19, 0.17, 0.2]); const e = grp(h, [x * 0.29, 0.26, -0.03], [-0.12, x * 0.15, -x * 0.42]); add(e, clay(D.cut(0.05, D.ell(0, 0.42, 0, 0.25, 0.52, 0.12), D.ell(0, 0.4, 0.13, 0.16, 0.38, 0.1)), [-0.35, -0.2, -0.2], [0.35, 1.05, 0.25], 0.022), fur); add(e, sph(1), M.clay('#ff9d8a'), [0, 0.4, 0.045], [0, 0, 0], [0.155, 0.37, 0.03]); }
  add(h, sph(1), BLACK, [0, -0.09, 0.625], [0, 0, 0], [0.065, 0.05, 0.05]); eyes(h, { x: 0.17, y: 0.05, z: 0.33, r: 0.062, big: true, look: [0.25, -0.35] }); add(h, sweep([[-0.12, -0.2, 0.47], [0, -0.235, 0.54], [0.12, -0.2, 0.47]], 0.014, { seg: 20, radial: 10 }), dark);
  // goggles and scarf
  const br = M.metal('#e6b24c', 0.22); add(h, turn([[0.375, -0.05], [0.4, -0.05, 0.02], [0.4, 0.05, 0.02], [0.375, 0.05]]), M.card('#6b3a22'), [0, 0.18, -0.02], [-0.25, 0, 0], [1, 1, 0.95]); for (const x of [-1, 1]) { const g = grp(h, [x * 0.14, 0.27, 0.3], [-0.55, x * 0.25, 0]); add(g, new THREE.TorusGeometry(0.105, 0.032, 16, 48), br); add(g, sph(1), M.gloss('#7fd0e0'), [0, 0, 0], [0, 0, 0], [0.1, 0.1, 0.045]); }
  const red = M.felt('#e0342c'); add(f, new THREE.TorusGeometry(0.29, 0.1, 20, 60), red, [0.72, 0.36, 0], [PI / 2, -0.7, 0]); for (const [o, k] of [[0.12, 1], [-0.12, 0.82]]) add(f, ribbon([[0.55, 0.42, o * 1.5, 1.2], [0.1, 0.72, o * 2, 1.0], [-0.4, 0.78, o * 1.6, 1.4], [-0.95 * k, 1.12, o * 2.6, 0.9], [-1.5 * k, 1.02, o * 2, 1.3], [-2.0 * k, 1.36, o * 3, 0.9]], (u) => 0.24 + 0.08 * u, 0.05), red);
  puff(s, [[-2.0, 0.22, 0.9, 0.2], [-1.75, 0.3, 0.85, 0.26], [-1.45, 0.2, 0.9, 0.17]], M.sand('#f3c573', '#ffe7b0')); add(s, sph(0.09), sand, [-1.4, 0.75, 0.9]); add(s, sph(0.06), sand, [-1.7, 0.95, 0.9]);
  return cam([0.05, 2.2, 0], 0, 5, 14.2, { fov: 28, focus: [0.4, 2.2, 0.7] });
};

scenes['gravity-flip'] = (s) => {
  cyc(s, '#bccb62', { back: -4.5, y: -3 });
  const vio = M.paint('#5a34a8', { axis: 0 }), lil = M.paint('#a583e8', { axis: 0 }), sun = M.paint('#ffb52e'), cream = M.paint('#fff4dc');
  // floor and ceiling tracks of toy blocks
  for (let i = -5; i <= 5; i++) { const hole = i === 1 || i === 2; add(s, rb(1.0, 0.62, 2.0, 0.1), i & 1 ? vio : lil, [i * 1.03, 4.65 + (i === 3 ? -0.3 : 0), 0]); if (!hole) add(s, rb(1.0, 0.62, 2.0, 0.1), i & 1 ? lil : vio, [i * 1.03, -0.31, 0]); }
  const spike = (x, z, up, k = 1) => { const c = turn([[0, 0], [0.3, 0, 0.05], [0.025, 0.72, 0.03], [0, 0.73]]); add(s, c, M.gloss('#f04a38'), [x, up ? 0 : 4.34, z], [up ? 0 : PI, 0, 0], k); }; for (const x of [-1.35, -0.72, -0.1]) for (const z of [-0.35, 0.35]) spike(x, z, true); for (const z of [-0.35, 0.35]) spike(-3.1, z, false);
  // runner on the ceiling
  const r = grp(s, [-0.35, 4.36, 0.25], [0, 0, PI], 1.5); const f = figure(r, { p: [0, 0.12, 0], r: [0.12, -0.6, 0], body: M.paint('#ff7a2e'), mouth: 'smile', eye: { big: true, r: 0.058, look: [0.1, 0.35] }, arms: [[[-0.5, 0.5, 0.2], [-0.42, 0.72, 0.55]], [[0.5, 0.45, -0.15], [0.48, 0.2, -0.45]]], legs: [[[-0.18, -0.12, -0.3], [-0.18, 0.05, -0.62]], [[0.18, -0.15, 0.3], [0.18, -0.4, 0.42]]] });
  // hair and tie have not noticed yet
  const hair = M.clay('#7a2f1c'); const H = f.head; const tufts = [D.ell(0, 0.17, -0.06, 0.375, 0.26, 0.36)]; for (const [x, z, l] of [[-0.2, 0.05, 0.4], [-0.05, 0.12, 0.5], [0.12, 0.05, 0.46], [0.24, -0.08, 0.36], [0.02, -0.18, 0.48], [-0.18, -0.2, 0.38]]) tufts.push(D.cone([x, 0.26, z], [x * 1.5, 0.3 + l, z * 1.4], 0.12, 0.025)); add(H, clay(D.blend(0.1, ...tufts), [-0.6, -0.15, -0.6], [0.6, 1.0, 0.5], 0.024), hair);
  // cap and coins falling for real
  const cp = grp(s, [0.75, 1.35, 0.85], [0.5, 0.4, -0.45], 1.25); helmet(cp, sun, { y: 0, brim: false }); add(cp, clay(D.ell(0, 0.0, 0.42, 0.33, 0.045, 0.32), [-0.5, -0.2, -0.1], [0.5, 0.2, 0.9], 0.02), sun); add(cp, sph(0.05), cream, [0, 0.42, -0.05]);
  const gold = M.metal('#f0b840', 0.2); for (const [x, y, a] of [[1.85, 2.3, 0.4], [2.35, 1.6, 1.0], [1.7, 0.55, 0.2]]) add(s, coin(0.3), gold, [x, y, 0.5], [1.2, a, a]);
  // friend below, baffled
  figure(s, { p: [-2.6, 0, 0.35], r: [0, 0.6, 0], s: 1.0, body: cream, eye: { big: true, r: 0.06, look: [0.35, 0.5] }, headTilt: [-0.4, 0, 0] });
  return cam([-0.1, 2.12, 0], 0, 1, 13.6, { fov: 28, focus: [-0.2, 3, 0.7] });
};

scenes['neon-drift'] = (s) => {
  cyc(s, '#f58a4b', { back: -8, R: 4 });
  const violet = M.felt('#46246e'), white = M.paint('#fff3dc'), org = M.paint('#ff5a2a'), pur = M.paint('#5d2f92');
  // curved track with kerbs
  const C = [3.2, -7.2], arc = (r0, r1, a0, a1, h, m, n = 60) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, sx = Math.sin(a), cz = Math.cos(a); for (const [r, y] of [[r0, 0], [r0, h - 0.02], [r0 + 0.02, h], [r1 - 0.02, h], [r1, h - 0.02], [r1, 0]]) pos.push(C[0] + sx * r, y, C[1] + cz * r); } for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const a = i * 6 + k; idx.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); } for (const o of [0, n * 6]) for (let k = 1; k < 5; k++) idx.push(o, o + k, o + k + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(s, crease(g, 40), m); };
  arc(5.4, 10.2, -1.5, 1.3, 0.08, violet, 160); for (let i = -14; i < 12; i++) { arc(5.15, 5.45, i * 0.1, i * 0.1 + 0.096, 0.15, i & 1 ? white : org, 8); arc(10.15, 10.5, i * 0.06, i * 0.06 + 0.057, 0.15, i & 1 ? white : org, 6); } for (let i = -5; i < 5; i++) arc(7.75, 7.88, i * 0.24, i * 0.24 + 0.13, 0.095, white, 10);
  // the car, tail out
  const c = grp(s, [0.0, 0.1, 0.15], [0.035, -0.62, 0.05], 1.28); const red = M.gloss('#ffc328', { coatRough: 0.05 }); // nose towards +x
  add(c, clay(D.cut(0.06, D.blend(0.2, D.box(-0.15, 0.42, 0, 0.95, 0.2, 0.36, 0.17), D.cone([0.6, 0.38, 0], [1.45, 0.29, 0], 0.27, 0.15), D.ell(-0.75, 0.55, 0, 0.55, 0.3, 0.3), D.box(-0.2, 0.36, 0, 0.55, 0.14, 0.56, 0.13)), D.ell(0.02, 0.74, 0, 0.34, 0.26, 0.26)), [-1.5, 0, -0.75], [1.75, 1.05, 0.75], 0.026), red);
  add(c, ext(rrect(2.0, 0.13, 0.05), 0.02, 0.008), pur, [0.0, 0.3, 0.575], [0, 0, 0], [0.5, 1, 1]); add(c, rb(0.34, 0.07, 1.25, 0.03), pur, [1.35, 0.19, 0]); add(c, rb(0.42, 0.07, 1.25, 0.03), pur, [-1.32, 0.92, 0], [0, 0, 0.12]); for (const z of [-0.6, 0.6]) add(c, rb(0.5, 0.28, 0.06, 0.03), pur, [-1.32, 0.9, z]); for (const z of [-0.25, 0.25]) limb(c, [-1.2, 0.55, z], [-1.32, 0.9, z], 0.035, M.metal());
  const seven = grp(c, [0.72, 0.625, 0], [0, 0, -0.17]); const d0 = turn([[0, 0], [0.21, 0], [0.21, 0.02], [0, 0.02]], 60); add(seven, d0, white); const nm = (() => { const sh = rpoly([[-0.09, 0.13], [0.1, 0.13], [0.1, 0.08], [0.0, -0.14], [-0.06, -0.14], [0.03, 0.075], [-0.09, 0.075]], 0.008); const g = ext(sh, 0.02, 0.004); g.rotateX(-PI / 2); return g; })(); add(seven, nm, M.paint('#46246e'), [0, 0.025, 0], [0, 0.3, 0], 1.25);
  const tyre = { color: '#2a2030', rough: 0.9, coat: 0.3, coatRough: 0.5 }, rim = M.paint('#fff3dc'); for (const [x, z, r, w, st] of [[0.92, 0.6, 0.3, 0.26, 0.5], [0.92, -0.6, 0.3, 0.26, 0.5], [-0.85, 0.64, 0.38, 0.36, 0], [-0.85, -0.64, 0.38, 0.36, 0]]) wheel(c, [x, r, z], r, w, tyre, rim, [0, (z > 0 ? -PI / 2 : PI / 2) + st, 0]);
  const dv = grp(c, [-0.02, 0.86, 0], [0, 1.0, 0.1]); add(dv, sph(0.27), M.wood('#efcf9f', '#d7a568')); helmet(dv, M.gloss('#e8402c'), { y: 0.02, r: 0.3, brim: false }); add(dv, turn([[0.29, -0.03], [0.315, -0.03, 0.01], [0.315, 0.02, 0.01], [0.29, 0.02]]), white, [0, 0.03, 0]); eyes(dv, { x: 0.09, y: -0.03, z: 0.255, r: 0.04, big: true, look: [0.2, 0] }); add(dv, new THREE.TorusGeometry(0.06, 0.012, 12, 24, PI), BLACK, [0, -0.13, 0.245], [0.2, 0, PI]); limb(c, [-0.3, 0.62, 0], [-0.3, 0.75, 0], 0.2, pur);
  // dust from the back wheels
  const dust = M.felt('#ffe3c0'); puff(s, [[-1.85, 0.42, 0.75, 0.38], [-2.3, 0.6, 0.55, 0.5], [-2.85, 0.5, 0.35, 0.44], [-2.55, 1.05, 0.3, 0.36], [-3.3, 0.8, 0.0, 0.32], [-1.6, 0.25, 1.1, 0.2], [-2.0, 0.25, 1.15, 0.27], [-2.6, 0.28, 0.95, 0.3]], dust, { k: 0.18, bump: 0.2 }); for (const [x, y, z, r] of [[-3.35, 1.35, 0.1, 0.13], [-2.9, 1.6, 0.2, 0.1], [-1.5, 0.75, 1.1, 0.09]]) add(s, sph(r), dust, [x, y, z]);
  // sun, hills, a cone that lost
  const sg = grp(s, [0.4, 1.35, -7.2]); for (let i = 0; i < 6; i++) { const y0 = -1.6 + i * 0.62 + (i ? 0.0 : 0), y1 = y0 + 0.36 + i * 0.045; const pts = []; const R = 2.35; for (let k = 0; k <= 14; k++) { const y = y0 + (y1 - y0) * k / 14; pts.push([Math.sqrt(Math.max(0, R * R - y * y)), y]); } for (let k = 14; k >= 0; k--) { const y = y0 + (y1 - y0) * k / 14; pts.push([-Math.sqrt(Math.max(0, R * R - y * y)), y]); } add(sg, ext(poly(pts), 0.14, 0.03), M.card('#ffd25a')); }
  add(s, ext(rpoly([[-5, 0], [-3.6, 1.7], [-2.6, 0.9], [-1.4, 2.0], [0.2, 0]], 0.12), 0.2, 0.05), M.card('#7d3f9c'), [-1.6, 0, -6.4]); add(s, ext(rpoly([[-2.2, 0], [-0.8, 1.5], [0.2, 0.8], [1.5, 1.9], [3.6, 0]], 0.12), 0.2, 0.05), M.card('#693089'), [3.4, 0, -6.2]);
  const cone = (p, r) => { const g = grp(s, p, r, 0.85); add(g, rb(0.6, 0.08, 0.6, 0.03), org, [0, 0.04, 0]); add(g, turn([[0.23, 0.06], [0.15, 0.36], [0, 0.36]]), org); add(g, turn([[0.158, 0.34], [0.108, 0.54], [0, 0.54]]), white); add(g, turn([[0.11, 0.53], [0.05, 0.75, 0.02], [0, 0.76]]), org); }; cone([1.55, 1.0, 1.75], [0.5, 0.3, -0.9]); cone([2.75, 0.1, 0.9], [0, 0.3, 0]);
  return cam([-0.25, 1.12, 0], 0, 13, 12.2, { fov: 28, focus: [0.2, 0.9, 1.1], lens: 0.09 });
};

scenes['prism-break'] = (s) => {
  cyc(s, '#2fb3b3', { back: -5.5 });
  const cols = ['#ff5f52', '#ffc53a', '#fff1dc', '#ff8fb0', '#ff8a3a'];
  // wall of candy and glass bricks with a hole where the ball comes through
  const w = 1.02, h = 0.5, q = rng(12), H = [0.35, 2.05], rows = 7; for (let y = 0; y < rows; y++) for (let x = -3; x <= 3; x++) { const X = x * (w + 0.03) + (y & 1 ? 0.26 : -0.26), Y = h / 2 + y * (h + 0.03); const d = Math.hypot((X - H[0]) * 0.85, Y - H[1]); if (d < 0.78 || (y === rows - 1 && Math.abs(x) > 1) || (y === rows - 2 && x === -3)) continue; const c = cols[(x * 2 + y * 3 + 30) % 5]; const m = (x + y * 2 + 20) % 3 ? M.gloss(c) : M.glass('#ffe3ea', 0.25, { ior: 1.3, rough: 0 }); const near = d < 1.35 ? 1 : 0; add(s, rb(w, h, 0.55, 0.11, 6), m, [X, Y, near * q(0.05, 0.35)], [near * q(-0.2, 0.2), near * q(-0.3, 0.3), near * q(-0.16, 0.16)]); }
  // splinters thrown at the viewer
  const shard = (r) => { const p = []; for (let i = 0; i < 4; i++) { const a = i / 3 * 2 * PI + q(-0.4, 0.4); p.push(i < 3 ? [Math.cos(a) * r, q(-0.15, 0.15) * r, Math.sin(a) * r * q(0.5, 1)] : [q(-0.2, 0.2) * r, r * q(0.7, 1.3), 0]); } const g = new THREE.BufferGeometry(); const f = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]]; g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((t) => t.flatMap((k) => p[k])), 3)); g.computeVertexNormals(); return g; };
  for (let i = 0; i < 46; i++) { const a = i * 2.399, k = q(0.55, 1.0), z = q(0.5, 2.3), R = 0.55 + k * (0.55 + z * 0.62); const c = cols[i % 5]; add(s, i % 4 ? shard(q(0.12, 0.3)) : rb(q(0.16, 0.34), 0.2, 0.2, 0.05), i % 3 === 0 ? M.glass(c, 0.8, { ior: 1.3 }) : M.gloss(c), [H[0] + Math.cos(a) * R, Math.max(0.15, H[1] + Math.sin(a) * R * 0.82), z], [q(0, 6), q(0, 6), q(0, 6)]); }
  // the ball enjoys it
  const b = grp(s, [H[0], H[1], 1.35], [-0.05, -0.12, 0.12], 1.0); add(b, sph(0.72, 96, 72), M.gloss('#ff4b38', { coatRough: 0.04 })); eyes(b, { x: 0.23, y: 0.13, z: 0.62, r: 0.1, big: true, look: [0, -0.1], lid: { mat: M.gloss('#d9321f'), h: 2.35, tilt: -0.32 } });
  const mouth = new THREE.Shape(); mouth.moveTo(-0.27, 0.06); mouth.quadraticCurveTo(0, 0.0, 0.27, 0.06); mouth.quadraticCurveTo(0.2, -0.24, 0, -0.25); mouth.quadraticCurveTo(-0.2, -0.24, -0.27, 0.06); add(b, ext(mouth, 0.08, 0.02), { color: '#5b1010', coat: 0.5 }, [0, -0.2, 0.665], [0.3, 0, 0]); add(b, rb(0.4, 0.075, 0.05, 0.02), WHITE, [0, -0.165, 0.705], [0.25, 0, 0]);
  return cam([0.1, 1.85, 0.2], 5, 8, 12.2, { fov: 28, focus: [0.35, 2.05, 1.7], lens: 0.09 });
};

scenes['orbit-guard'] = (s) => {
  cyc(s, '#33437f', { back: -5.5, y: -2.6 });
  const yel = M.card('#ffd93b', '#fff3b0'), rope = M.felt('#fff3d6'), silver = M.metal('#e9d18a', 0.2);
  // moon of folded paper
  const facet = (r, amp, sd, det = 2) => { const g = new THREE.IcosahedronGeometry(1, det), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = r * (1 + amp * (noise(x * 2.3 + sd + 9, y * 2.3 + 5, z * 2.3 + 7) - 0.5)); P.setXYZ(i, x * k, y * k, z * k); } g.deleteAttribute('normal'); g.computeVertexNormals(); return g; };
  const m = grp(s, [-0.15, 1.75, 0], [0, 0.14, -0.1]); add(m, facet(1.22, 0.1, 3, 3), M.card('#ffe04a', '#fff3b0')); limb(m, [0, 1.15, 0], [0.45, 5, 0], 0.018, rope);
  for (const [x, y, z, r] of [[-0.72, 0.72, 0.72, 0.16], [0.82, -0.58, 0.72, 0.2], [-0.92, -0.4, 0.72, 0.13], [0.62, 0.92, 0.58, 0.1]]) { const c = grp(m, [x, y, z]); c.lookAt(v3([x, y, z]).multiplyScalar(4).applyMatrix4(m.matrixWorld)); add(c, new THREE.TorusGeometry(r, 0.035, 14, 40), yel); add(c, sph(1), M.card('#f0b92a'), [0, 0, -0.03], [0, 0, 0], [r, r, 0.03]); }
  // asleep, naturally
  const lash = M.paint('#33437f'); for (const x of [-1, 1]) { add(m, sweep([[x * 0.4 - 0.2, 0.2, 1.2], [x * 0.4, 0.08, 1.26], [x * 0.4 + 0.2, 0.2, 1.2]], 0.036, { seg: 40, radial: 14 }), lash); add(m, sph(1), M.felt('#ff8f8a'), [x * 0.68, -0.14, 1.06], [0, x * 0.5, 0], [0.17, 0.12, 0.05]); } add(m, sph(1), { color: '#7a2030', coat: 0.4 }, [0, -0.25, 1.235], [0.1, 0, 0], [0.09, 0.11, 0.04]);
  const cap = M.felt('#8f63dd'); add(m, clay(D.blend(0.12, D.cone([-0.1, 1.02, 0], [-0.55, 1.75, 0.05], 0.55, 0.26), D.cone([-0.55, 1.75, 0.05], [-1.2, 1.7, 0.3], 0.25, 0.09)), [-1.5, 0.4, -0.8], [0.7, 2.2, 0.8], 0.032), cap); add(m, new THREE.TorusGeometry(0.62, 0.14, 24, 70), M.felt('#fff6e4'), [0.02, 0.92, 0], [PI / 2 - 0.02, -0.5, 0]); add(m, sph(0.19), M.felt('#fff6e4'), [-1.27, 1.62, 0.34]);
  // orbit ring with the guard and the shield
  const o = grp(s, [-0.15, 1.75, 0], [0.24, 0, 0.2]); add(o, new THREE.TorusGeometry(2.3, 0.032, 16, 200), silver, [0, 0, 0], [PI / 2, 0, 0]);
  const a0 = 0.62, G = [Math.cos(a0) * 2.3, 0, Math.sin(a0) * 2.3]; const g = grp(o, G, [0, PI / 2 - a0, 0]); figure(g, { p: [0, 0.0, -0.05], r: [0, 0, -0.1], s: 0.82, body: M.paint('#e8463a'), eye: { big: true, r: 0.058, look: [0.2, 0.35] }, headTilt: [-0.15, 0, 0], arms: [[[-0.45, 0.6, 0.25], [-0.3, 0.72, 0.52]], [[0.48, 0.7, 0.25], [0.3, 0.88, 0.52]]] });
  const sh = new THREE.SphereGeometry(1.35, 64, 40, 0, 2 * PI, 0, 0.62); const shg = grp(g, [0.06, 0.8, -0.55], [PI / 2 - 0.12, 0, 0], 1); add(shg, sh, M.glass('#ffe04a', 0.0, { trans: 0.75, rough: 0.0, ior: 1.02, coat: 1, coatRough: 0.05 })); add(shg, new THREE.TorusGeometry(1.35 * Math.sin(0.62), 0.05, 18, 90), M.gloss('#ffd22e'), [0, 1.35 * Math.cos(0.62), 0], [PI / 2, 0, 0]);
  // crumpled paper meteors with felt tails
  const met = (p, r, sd, dir, c) => { const k = grp(s, p); add(k, facet(r, 0.75, sd, 3), M.card(c)); const n = v3(dir).normalize(); for (const [off, l, cc] of [[0, 1.7, '#ff7a2e'], [0.13, 1.25, '#ffc12e'], [-0.13, 1.15, '#e8463a']]) add(k, sweep([[n.x * r * 0.5, n.y * r * 0.5 + off, n.z * r * 0.5], [n.x * l * 0.6, n.y * l * 0.6 + off * 1.6, n.z * l * 0.6], [n.x * l, n.y * l + off * 0.8, n.z * l]], (t) => Math.max(0.004, r * 0.55 * (1 - t) ** 0.8), { seg: 60, flat: 1 }), M.felt(cc)); }; met([2.72, 2.35, 1.6], 0.34, 2, [1, 0.95, -0.5], '#b98a6a'); met([-2.65, 3.3, -0.9], 0.24, 7, [-1, 0.7, -0.3], '#b98a6a');
  // stars on strings
  for (const [x, y, z, r, a] of [[-2.75, 1.3, 0.2, 0.3, 0.2], [2.45, 0.1, -0.8, 0.24, -0.3], [1.45, 3.75, -1.2, 0.26, 0.15], [-1.9, 0.0, 0.9, 0.2, -0.1], [-3.6, 2.5, -1.5, 0.22, 0.3], [3.6, 3.6, -1.6, 0.25, 0]]) { add(s, ext(star(r, r * 0.52, 5, 0.03), 0.09, 0.03), M.paint('#fff3d6'), [x, y, z], [0, a, a]); limb(s, [x, y + r * 0.9, z], [x, 8, z], 0.01, rope); }
  return cam([0.05, 1.75, 0], 0, 6, 12.8, { fov: 28, focus: [0.4, 1.8, 1.5] });
};

scenes['cyber-duel'] = (s) => {
  cyc(s, '#e4553f', { back: -6 });
  const mint = M.paint('#86dcb9', { coatRough: 0.1 }), white = M.paint('#fffaf0'), frame = M.birch({ axis: 0 }), navy = M.paint('#24405e'), sun = M.paint('#ffc22e');
  const t = grp(s, [0, 0.75, 0], [0, 0.16, 0]); add(t, rb(6.4, 0.3, 3.3, 0.12), mint, [0, 0, 0]);
  for (const z of [-1, 1]) add(t, rb(6.9, 0.46, 0.26, 0.11), frame, [0, 0.1, z * 1.72]); for (const x of [-1, 1]) for (const z of [-1, 1]) add(t, rb(0.26, 0.46, 1.05, 0.11), { ...frame, axis: 2 }, [x * 3.32, 0.1, z * 1.2]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(t, turn([[0, -0.9], [0.13, -0.9, 0.04], [0.2, 0], [0, 0]]), frame, [x * 2.9, 0.1, z * 1.35]);
  add(t, rb(0.07, 0.02, 3.1, 0.008), white, [0, 0.152, 0]); const ring = turn([[0.68, 0], [0.68, 0.012], [0.75, 0.012], [0.75, 0]], 90); add(t, ring, white, [0, 0.15, 0]);
  // the two rivals are the strikers themselves
  const striker = (p, r, c, look, brow) => { const g = grp(t, p, r, 1.12); const m = M.paint(c, { coatRough: 0.08 }); add(g, turn([[0, 0], [0.62, 0, 0.08], [0.66, 0.24, 0.1], [0.42, 0.32, 0.08], [0.26, 0.5, 0.12], [0.24, 0.72], [0, 0.74]]), m); add(g, turn([[0.6, 0.05], [0.668, 0.05, 0.02], [0.675, 0.13, 0.02], [0.6, 0.13]]), white); const h = grp(g, [0, 1.02, 0]); add(h, sph(0.42), m); eyes(h, { x: 0.15, y: 0.06, z: 0.375, r: 0.062, big: true, look, lid: { mat: navy, h: 3.0, tilt: brow } }); return h; };
  const l = striker([-2.25, 0.16, 0.2], [0.05, 0.95, -0.2], '#ffc22e', [0.35, 0.3], -0.35); add(l, new THREE.TorusGeometry(0.1, 0.022, 14, 30, PI), BLACK, [0, -0.13, 0.4], [0.2, 0, PI]); const r = striker([2.3, 0.16, -0.1], [0, -0.85, -0.06], '#3a6ea8', [-0.3, 0.35], 0.35); add(r, sph(1), { color: '#4a1512' }, [0, -0.17, 0.375], [0.2, 0, 0], [0.08, 0.1, 0.03]);
  // sweat band
  for (const [h, c] of [[l, white], [r, sun]]) add(h, turn([[0.39, 0.2], [0.405, 0.2, 0.02], [0.375, 0.32, 0.02], [0.35, 0.32]]), { ...M.felt(c.color) });
  // puck leaves the table, with felt speed lines
  const P = [0.75, 2.35, 1.05], pg = grp(s, P, [0.75, 0, -0.45], 1.1); add(pg, turn([[0, -0.13], [0.5, -0.13, 0.05], [0.5, 0.13, 0.05], [0.34, 0.13, 0.02], [0.32, 0.1, 0.02], [0, 0.1]]), M.gloss('#fff3dc')); add(pg, turn([[0.48, -0.05], [0.512, -0.05, 0.015], [0.512, 0.05, 0.015], [0.48, 0.05]]), M.gloss('#24405e')); const st = ext(star(0.25, 0.12, 5, 0.03), 0.05, 0.02); st.rotateX(-PI / 2); add(pg, st, M.gloss('#24405e'), [0, 0.11, 0]);
  for (const [o, z, c, w] of [[0.24, 0.0, '#ffc22e', 0.1], [0, 0.14, '#fff3dc', 0.12], [-0.24, 0.02, '#86dcb9', 0.1]]) add(s, sweep([[-1.45, 1.5 + o * 0.5, 0.42], [-0.85, 1.9 + o * 0.8, 0.6 + z], [-0.2, 2.2 + o, 0.8 + z], [0.35, 2.32 + o, 0.95 + z]], (u) => 0.012 + w * u ** 1.3 * 0.8, { seg: 80 }), M.felt(c));
  const burst = grp(t, [-1.5, 0.75, 0.45], [0, 0.3, 0.2]); add(burst, ext(star(0.42, 0.19, 8, 0.02), 0.08, 0.03), M.card('#fff3dc'), [0, 0, 0]); add(burst, ext(star(0.27, 0.12, 8, 0.02), 0.08, 0.03), M.card('#ffc22e'), [0, 0, 0.06]);
  return cam([0.02, 1.4, 0], 0, 20, 12.3, { fov: 28, focus: [0, 1.6, 0.7] });
};

scenes.signalfolge = (s) => {
  cyc(s, '#a48ad4', { back: -6 });
  const g = grp(s, [0, 0.62, 0], [0.3, -0.2, 0]); const wd = M.birch({ axis: 0, scale: 0.8 });
  add(g, rb(4.7, 0.75, 3.7, 0.32, 8), wd); add(g, rb(4.3, 0.1, 3.3, 0.05), M.paint('#ffb48f', { axis: 0 }), [0, 0.36, 0]);
  const dark = M.walnut(); const cols = [['#ff5a4a', -1, -1], ['#ffc42e', 1, -1], ['#2fb59a', -1, 1], ['#4b8df0', 1, 1]]; const lit = 1; // yellow is on
  cols.forEach(([c, x, z], i) => { const p = [x * 1.02 - 0.0, 0.4, z * 0.78]; add(g, turn([[0.56, 0], [0.74, 0, 0.03], [0.72, 0.1, 0.04], [0.6, 0.1, 0.03], [0.58, 0]], 90), dark, p, [0, 0, 0], [1.12, 1, 0.94]); const on = i === lit; const h = on ? 0.14 : 0.36; const dome = turn([[0, 0], [0.58, 0], [0.58, h * 0.6, 0.12], [0.42, h, 0.2], [0, h + 0.05]], 90); add(g, dome, on ? M.glow('#ffd23a', 1.9, { glowCast: 1.6 }) : M.gloss(c, { coatRough: 0.1 }), [p[0], p[1], p[2]], [0, 0, 0], [1.12, 1, 0.94]); });
  // small order lights along the front edge
  for (let i = 0; i < 5; i++) { const o = i < 3; add(g, sph(0.095), o ? M.glow(['#ffd23a', '#ff6a55', '#ffd23a'][i], 1.8) : M.gloss('#8a7a70'), [-0.72 + i * 0.36, 0.11, 1.83]); } const kn = rcyl(0.17, 0.16, 0.05); kn.rotateX(PI / 2); add(g, kn, M.paint('#7a55b8'), [1.6, 0.1, 1.88]); add(g, rb(0.045, 0.16, 0.05, 0.015), WHITE, [1.6, 0.16, 1.95]);
  // stomper with a plan: one after the other
  const f = figure(g, { p: [1.05, 0.62, -0.72], r: [-0.3, -0.15, 0.1], s: 1.02, body: M.paint('#7a4fc0'), mouth: 'smile', eye: { big: true, r: 0.055, look: [-0.45, -0.3] }, arms: [[[-0.5, 0.8, 0.0], [-0.78, 1.05, 0.1]], [[0.5, 0.78, 0], [0.8, 0.98, 0.05]]], legs: [[[-0.32, -0.02, 0.32], [-0.36, -0.12, 0.62]], [[0.17, -0.18, 0.05], [0.16, -0.36, 0.0]]] });
  add(f.head, new THREE.TorusGeometry(0.4, 0.04, 16, 50, PI), M.paint('#ff7a5a'), [0, 0.02, 0]); for (const x of [-1, 1]) { const e = rcyl(0.15, 0.13, 0.04); e.rotateZ(PI / 2); add(f.head, e, M.felt('#ff7a5a'), [x * 0.4, 0, 0]); }
  // notes hop out of the machine
  const note = (p, r, c, k = 1, two = false) => { const n = grp(s, p, r, k); const m = M.gloss(c); add(n, sph(1), m, [0, 0, 0], [0, 0, 0.35], [0.19, 0.14, 0.12]); limb(n, [0.16, 0.03, 0], [0.16, 0.75, 0], 0.035, m); if (two) { add(n, sph(1), m, [0.55, 0.08, 0], [0, 0, 0.35], [0.19, 0.14, 0.12]); limb(n, [0.71, 0.1, 0], [0.71, 0.83, 0], 0.035, m); limb(n, [0.16, 0.73, 0], [0.71, 0.81, 0], 0.075, m); } else add(n, sweep([[0.16, 0.74, 0], [0.3, 0.6, 0], [0.4, 0.42, 0]], (t) => 0.075 * (1 - t * 0.7), { seg: 30 }), m); }; note([-1.55, 2.2, -0.2], [0, 0.2, 0.15], '#fff1dc', 1.15, true); note([-0.35, 2.95, -0.5], [0, -0.1, -0.2], '#ff7a5a', 1.0); note([2.35, 2.75, -0.4], [0, -0.2, 0.2], '#ffd23a', 0.9);
  return cam([-0.12, 1.3, 0], 0, 22, 12.6, { fov: 28, focus: [0.3, 1.4, 0.6] });
};
