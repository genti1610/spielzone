// Catalog cover art: 20 original SVG scenes (400x240), built at load time from one shared kit.
//
// Lighting contract, used by every scene: one key light from the upper left. Top faces are the
// brightest, faces turned left are mid, faces turned right are darkest, shadows fall to the
// lower right. Cards crop the sides down to about x 45..355, so keep the subject inside that.
// Every gradient/pattern id is prefixed per scene, so ids stay unique across inline SVGs.

/* ------------------------------------------------------------------ colour and geometry */

const INK = '#05070a';
const num = (n) => Math.round(n * 10) / 10;
const pts = (list) => list.map(([x, y]) => `${num(x)},${num(y)}`).join(' ');

function mix(a, b, t) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, '0'))
    .join('')}`;
}
const lit = (c, t) => mix(c, '#ffffff', t);
const dim = (c, t) => mix(c, INK, t);

/** Closed polygon path with softened (chamfered) corners. */
function chamfer(list, r) {
  const n = list.length;
  const toward = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const k = Math.min(r, len / 2) / len;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = list[i];
    const a = toward(p, list[(i + n - 1) % n]);
    const b = toward(p, list[(i + 1) % n]);
    d += `${i ? 'L' : 'M'}${pts([a])}Q${pts([p])} ${pts([b])}`;
  }
  return `${d}Z`;
}

const poly = (list, fill, extra = '') => `<polygon points="${pts(list)}" fill="${fill}"${extra}/>`;
const face = (list, fill, r = 1.6, extra = '') => `<path d="${chamfer(list, r)}" fill="${fill}"${extra}/>`;
const edge = (list, opacity = 0.32, width = 1, colour = '#ffffff') =>
  `<polyline points="${pts(list)}" fill="none" stroke="${colour}" stroke-opacity="${opacity}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** 2:1-ish isometric projector. x runs down-right, y runs down-left, z runs up (in px). */
const iso = (ox, oy, ux, uy) => (x, y, z = 0) => [ox + (x - y) * ux, oy + (x + y) * uy - z];

/** One-point perspective projector (camera at x=0, height camH, looking down +z). */
const persp = (cx, horizon, f, camH) => (x, y, z) => [cx + (f * x) / z, horizon + (f * (camH - y)) / z];

/* ------------------------------------------------------------------ scene kit */

function scene(id, { glow = '#2b3649', floorShade = 0.42, zoom = 1 } = {}, draw) {
  const defs = [];
  const cache = new Map();
  const define = (tag, attrs, inner) => {
    const key = tag + attrs + inner;
    if (!cache.has(key)) {
      const gid = `${id}-${cache.size}`;
      defs.push(`<${tag} id="${gid}" ${attrs}>${inner}</${tag}>`);
      cache.set(key, `url(#${gid})`);
    }
    return cache.get(key);
  };
  const stops = (list) =>
    list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');

  const k = {
    lin: (list, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
      define('linearGradient', `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`, stops(list)),
    rad: (list, cx = 0.5, cy = 0.5, r = 0.5) =>
      define('radialGradient', `cx="${cx}" cy="${cy}" r="${r}"`, stops(list)),
    pattern: (w, h, inner) => define('pattern', `width="${w}" height="${h}" patternUnits="userSpaceOnUse"`, inner),

    /** Soft contact shadow. */
    shadow: (cx, cy, rx, ry, a = 0.6) =>
      `<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(ry)}" fill="${k.rad([
        [0, '#000000', a],
        [0.55, '#000000', a * 0.72],
        [1, '#000000', 0],
      ])}"/>`,

    /** Soft coloured light spill from an emissive part. */
    spill: (cx, cy, rx, ry, colour, a = 0.3) =>
      `<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(ry)}" fill="${k.rad([
        [0, colour, a],
        [1, colour, 0],
      ])}"/>`,

    /** Isometric slab/block with chamfered faces and a lit front edge. */
    box(P, x, y, z, w, d, h, c, { r = 2, rim = 0.42, top, left, right } = {}) {
      const T = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
      const L = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)];
      const R = [P(x + w, y + d, z + h), P(x + w, y, z + h), P(x + w, y, z), P(x + w, y + d, z)];
      return (
        face(L, left || k.lin([[0, c], [1, dim(c, 0.22)]]), r) +
        face(R, right || k.lin([[0, dim(c, 0.34)], [1, dim(c, 0.52)]]), r) +
        face(T, top || k.lin([[0, lit(c, 0.34)], [1, lit(c, 0.08)]], 0, 0, 1, 1), r) +
        edge([T[3], T[2], T[1]], rim)
      );
    },

    /** Front-facing block with depth toward the upper right (2.5D). */
    slab(x, y, w, h, depth, c, { r = 3, rim = 0.42 } = {}) {
      const dx = depth;
      const dy = -depth * 0.8;
      return (
        face([[x, y], [x + dx, y + dy], [x + w + dx, y + dy], [x + w, y]], lit(c, 0.3), 1.5) +
        face([[x + w, y], [x + w + dx, y + dy], [x + w + dx, y + h + dy], [x + w, y + h]], dim(c, 0.46), 1.5) +
        `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${r}" fill="${k.lin(
          [[0, lit(c, 0.14)], [0.45, c], [1, dim(c, 0.2)]],
          0, 0, 0.6, 1,
        )}"/>` +
        edge([[x + 1, y + h - r], [x + 1, y + 1], [x + w - r, y + 1]], rim)
      );
    },

    /** Glossy sphere lit from the upper left. */
    ball(cx, cy, r, c, { gloss = 0.6 } = {}) {
      return (
        `<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${k.rad(
          [[0, lit(c, 0.55)], [0.42, c], [1, dim(c, 0.62)]],
          0.36, 0.3, 0.74,
        )}"/>` +
        `<ellipse cx="${num(cx - r * 0.34)}" cy="${num(cy - r * 0.42)}" rx="${num(r * 0.26)}" ry="${num(r * 0.17)}" transform="rotate(-32 ${num(cx - r * 0.34)} ${num(cy - r * 0.42)})" fill="#ffffff" opacity="${gloss}"/>`
      );
    },

    /** Turned (lathe) solid. profile: [r, height] or [r, height, ctrlR, ctrlHeight], bottom first. */
    lathe(cx, baseY, profile, c) {
      const at = (r, h, side) => `${num(cx + r * side)},${num(baseY - h)}`;
      let d = `M${at(profile[0][0], profile[0][1], -1)}`;
      for (let i = 1; i < profile.length; i++) {
        const [r, h, qr, qh] = profile[i];
        d += qr === undefined ? `L${at(r, h, -1)}` : `Q${at(qr, qh, -1)} ${at(r, h, -1)}`;
      }
      const last = profile[profile.length - 1];
      d += `L${at(last[0], last[1], 1)}`;
      for (let i = profile.length - 1; i > 0; i--) {
        const [, , qr, qh] = profile[i];
        const [pr, ph] = profile[i - 1];
        d += qr === undefined ? `L${at(pr, ph, 1)}` : `Q${at(qr, qh, 1)} ${at(pr, ph, 1)}`;
      }
      return `<path d="${d}Z" fill="${k.turned(c)}"/>`;
    },
    turned: (c) =>
      k.lin([[0, c], [0.24, lit(c, 0.46)], [0.55, c], [0.86, dim(c, 0.56)], [1, dim(c, 0.34)]], 0, 0, 1, 0),

    /** Flat turned ring / puck: cylinder side plus top ellipse. */
    disc(cx, cy, rx, ry, h, c, { rim = 0.45 } = {}) {
      return (
        `<path d="M${num(cx - rx)},${num(cy - h)}V${num(cy)}A${rx},${ry} 0 0 0 ${num(cx + rx)},${num(cy)}V${num(cy - h)}Z" fill="${k.turned(dim(c, 0.12))}"/>` +
        `<ellipse cx="${num(cx)}" cy="${num(cy - h)}" rx="${rx}" ry="${ry}" fill="${k.lin(
          [[0, lit(c, 0.34)], [1, dim(c, 0.12)]],
          0, 0, 1, 1,
        )}" stroke="#ffffff" stroke-opacity="${rim}" stroke-width="0.8"/>`
      );
    },
  };

  // zoom < 1 pulls wide subjects inside the crop of the narrow featured cards
  const art = draw(k);
  const body = zoom === 1 ? art : `<g transform="translate(200 128) scale(${zoom}) translate(-200 -128)">${art}</g>`;
  const bg = `<rect width="400" height="240" fill="${k.lin([[0, '#151922'], [0.62, '#10131a'], [1, '#0a0c10']])}"/>` +
    `<rect width="400" height="240" fill="${k.rad([[0, glow, 0.62], [1, glow, 0]], 0.3, 0.12, 0.78)}"/>`;
  const vignette = `<rect width="400" height="240" fill="${k.lin([[0.66, INK, 0], [1, INK, floorShade]])}"/>`;

  return `<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>${defs.join('')}</defs>${bg}${body}${vignette}</svg>`;
}

/* ------------------------------------------------------------------ 1. arena shooter */

export const kistenkampf = scene('kf', { glow: '#33425a', floorShade: 0.34 }, (k) => {
  const P = persp(200, 98, 232, 1.6);
  // Perspective box: only the faces the camera can see.
  const crate = (x0, x1, y0, y1, z0, z1, c) => {
    let s = '';
    if (x0 > 0) s += face([P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)], lit(c, 0.1), 1);
    if (x1 < 0) s += face([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], dim(c, 0.44), 1);
    if (y1 < 1.6) s += face([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], lit(c, 0.3), 1);
    const front = [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)];
    s += face(front, k.lin([[0, c], [1, dim(c, 0.26)]], 0, 0, 0.5, 1), 1.4);
    s += edge([front[3], front[2]], 0.42);
    return s;
  };
  const braced = (x0, x1, y0, y1, z0, z1, c) => {
    const m = 0.14;
    const inner = [P(x0 + m, y0 + m, z0), P(x1 - m, y0 + m, z0), P(x1 - m, y1 - m, z0), P(x0 + m, y1 - m, z0)];
    return (
      crate(x0, x1, y0, y1, z0, z1, c) +
      face(inner, dim(c, 0.2), 2) +
      edge([inner[0], inner[2]], 0.8, 2.6, lit(c, 0.06)) +
      edge([inner[0], inner[1], inner[2]], 0.18)
    );
  };
  const floorShadow = (x0, x1, z0, z1) =>
    poly([P(x0, 0, z0), P(x1 + 0.9, 0, z0 + 0.25), P(x1 + 0.9, 0, z1 + 0.5), P(x0, 0, z1)], INK, ' opacity="0.5"');

  let s = '';
  // Far wall with doorway and catwalk
  s += poly([P(-6, 0, 10), P(6, 0, 10), P(6, 3.9, 10), P(-6, 3.9, 10)], k.lin([[0, '#2b3446'], [1, '#1c2331']]));
  s += edge([P(-6, 3.9, 10), P(6, 3.9, 10)], 0.22);
  s += face([P(-1.3, 0, 10), P(1.3, 0, 10), P(1.3, 1.9, 10), P(-1.3, 1.9, 10)], '#0b0e14', 3);
  s += edge([P(-1.3, 0, 10), P(-1.3, 1.9, 10), P(1.3, 1.9, 10), P(1.3, 0, 10)], 0.45, 1.4, '#56c2f0');
  // Side walls
  s += poly([P(-6, 0, 3), P(-6, 0, 10), P(-6, 3.9, 10), P(-6, 3.9, 3)], '#171d29');
  s += poly([P(6, 0, 10), P(6, 0, 3), P(6, 3.9, 3), P(6, 3.9, 10)], '#313c51');
  // Floor
  s += poly([P(-9, 0, 10), P(9, 0, 10), P(9, 0, 2), P(-9, 0, 2)], k.lin([[0, '#1d232f'], [1, '#2a3140']]));
  for (let x = -5; x <= 5; x += 1.25) s += edge([P(x, 0, 10), P(x, 0, 2)], 0.07);
  for (const z of [2.6, 3.3, 4.2, 5.4, 7]) s += edge([P(-7, 0, z), P(7, 0, z)], 0.07);
  // Catwalk
  s += crate(-6, 6, 2.15, 2.45, 9.1, 10, '#b89770');
  for (const x of [-4.4, -2.2, 1.8, 4]) s += crate(x, x + 1.1, 2.45, 2.95, 9.2, 9.8, '#cfae85');
  // Crates
  s += floorShadow(-4.3, -2.5, 6.2, 7.6) + braced(-4.3, -2.5, 0, 1.7, 6.2, 7.6, '#c19c6d');
  s += braced(-3.9, -2.9, 1.7, 2.6, 6.4, 7.3, '#b08c60');
  s += floorShadow(2.0, 3.5, 5.0, 6.4) + braced(2.0, 3.5, 0, 1.35, 5.0, 6.4, '#b9966a');
  s += crate(2.35, 3.35, 1.35, 2.05, 5.2, 6.1, '#46536b');
  s += edge([P(2.55, 1.72, 5.2), P(3.15, 1.72, 5.2)], 0.95, 2.6, '#e9a83c');

  // Enemy bot
  const red = '#d9525a';
  s += k.shadow(186, 172, 40, 8, 0.75);
  s += crate(-0.62, -0.38, 0, 0.72, 5.1, 5.3, '#3a4356');
  s += crate(-0.2, 0.04, 0, 0.72, 5.1, 5.3, '#3a4356');
  s += crate(-0.72, 0.14, 0.72, 1.46, 5.05, 5.4, red);
  s += crate(-0.94, -0.74, 0.8, 1.42, 5.1, 5.3, '#8f353d');
  s += crate(-0.56, -0.02, 1.5, 1.98, 5.05, 5.35, '#e8ebf2');
  s += face([P(-0.5, 1.66, 5.05), P(-0.08, 1.66, 5.05), P(-0.08, 1.82, 5.05), P(-0.5, 1.82, 5.05)], '#1a1f2b', 2);
  s += edge([P(-0.44, 1.74, 5.05), P(-0.16, 1.74, 5.05)], 1, 2, '#ff6b72');
  s += crate(0.12, 0.42, 1.02, 1.24, 4.8, 5.2, '#262d3b');
  // Health bar
  s += `<rect x="162" y="73" width="42" height="5" rx="2.5" fill="#05070a" opacity="0.8"/><rect x="163" y="74" width="25" height="3" rx="1.5" fill="#ef5a61"/>`;

  // Tracer, crosshair
  s += edge([[266, 176], [190, 126]], 0.55, 1.6, '#ffe2a0');
  const cross = 'M188,114V106M188,134V142M174,124H166M202,124H210';
  s += `<path d="${cross}" stroke="#05070a" stroke-width="4.6" stroke-linecap="round"/><path d="${cross}" stroke="#8fe0ff" stroke-width="2.2" stroke-linecap="round"/><circle cx="188" cy="124" r="1.7" fill="#ffffff"/>`;

  // Viewmodel: muzzle flash, barrel, receiver, sight, magazine, gloves
  s += k.spill(250, 165, 46, 40, '#ffbe55', 0.55);
  s += poly([[250, 165], [232, 150], [244, 165], [226, 169], [244, 171], [236, 186], [252, 172], [262, 184], [258, 168], [272, 158], [256, 160], [252, 144]], '#ffdf8a');
  s += `<circle cx="251" cy="166" r="5" fill="#fff6d6"/>`;
  // barrel
  s += face([[249, 162], [261, 156], [316, 184], [302, 198]], k.lin([[0, '#b6c0d4'], [0.5, '#6f7b93'], [1, '#2c3344']], 0.4, 0, 0.1, 1), 3);
  s += face([[249, 162], [261, 156], [262, 166], [252, 171]], '#1a1f2b', 2);
  // receiver: lit top, dark flank
  s += face([[286, 176], [318, 160], [426, 210], [396, 232]], k.lin([[0, '#8d9ab3'], [1, '#48536a']], 0, 0, 1, 1), 5);
  s += face([[286, 176], [396, 232], [390, 260], [284, 208]], k.lin([[0, '#39435a'], [1, '#151a26']]), 5);
  s += edge([[288, 176], [396, 232]], 0.6, 1.6) + edge([[302, 197], [374, 235]], 0.95, 4, '#56c2f0');
  s += face([[318, 160], [426, 210], [420, 216], [312, 165]], '#2b3346', 2);
  // sight
  s += face([[322, 154], [338, 146], [366, 159], [350, 168]], '#5b677f', 3) + face([[322, 154], [350, 168], [350, 180], [322, 166]], '#232a3a', 3);
  s += `<circle cx="337" cy="151" r="3" fill="#ff6b72"/>`;
  // support glove under the barrel, grip glove at the back
  s += face([[292, 196], [318, 206], [322, 228], [306, 252], [274, 252], [288, 218]], k.lin([[0, '#465066'], [1, '#1b202d']], 0, 0, 1, 1), 12);
  s += edge([[296, 198], [316, 207]], 0.35, 2);
  s += face([[362, 224], [400, 226], [420, 256], [350, 256]], k.lin([[0, '#3d475c'], [1, '#171c28']]), 12);
  return s;
});

/* ------------------------------------------------------------------ 2. chess */

export const chessRoyal = scene('cr', { glow: '#2f3a4f', zoom: 0.91 }, (k) => {
  const P = iso(200, 80, 39, 18.2);
  const at = (i, j) => P(i + 0.5, j + 0.5);
  let s = k.shadow(206, 214, 180, 34, 0.75);
  s += k.box(P, -0.18, -0.18, -13, 4.36, 4.36, 12, '#2a3142', { r: 4, rim: 0.4 });
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const light = (i + j) % 2 === 0;
      const tile = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      s += face(tile, light ? k.lin([[0, '#c3ccdc'], [1, '#8b94a8']], 0, 0, 1, 1) : k.lin([[0, '#343c4f'], [1, '#232938']], 0, 0, 1, 1), 1);
    }
  }
  // Target square
  const t = [P(2, 3), P(3, 3), P(3, 4), P(2, 4)];
  s += face(t, '#2f8fbd', 1, ' opacity="0.9"') + edge([...t, t[0]], 1, 1.6, '#8fe0ff');
  s += `<ellipse cx="${num(at(2, 3)[0])}" cy="${num(at(2, 3)[1])}" rx="9" ry="4.6" fill="#d5f3ff"/>`;

  const white = '#c9d1e0';
  const black = '#3a4357';
  const base = (x, y, r, c) => k.disc(x, y, r, r * 0.46, 6, c) + k.disc(x, y - 6, r * 0.82, r * 0.38, 4, c);
  const cast = (x, y, r) => k.shadow(x + r * 0.8, y + 4, r * 1.9, r * 0.66, 0.62);
  const pawn = (x, y, c) =>
    cast(x, y, 17) + base(x, y, 17, c) +
    k.lathe(x, y - 10, [[11.5, 0], [5.5, 28, 5, 9]], c) +
    k.disc(x, y - 38, 10, 4, 3, c) +
    k.ball(x, y - 50, 11, c, { gloss: c === white ? 0.85 : 0.4 });

  // Back pawn
  s += pawn(...at(1, 0), black);

  // King
  {
    const [x, y] = at(1, 1);
    s += cast(x, y, 24) + base(x, y, 24, black);
    s += k.lathe(x, y - 10, [[18, 0], [9.5, 54, 8, 14]], black);
    s += k.disc(x, y - 64, 16, 6.4, 5, black);
    s += k.disc(x, y - 70, 12, 4.8, 3, black);
    s += k.lathe(x, y - 72, [[9, 0], [17, 27, 9, 17]], black);
    s += k.disc(x, y - 99, 17, 6.6, 3, black, { rim: 0.6 });
    s += `<rect x="${x - 3.4}" y="${y - 126}" width="6.8" height="22" rx="2" fill="${k.turned(black)}" stroke="#aab6d0" stroke-opacity="0.55" stroke-width="0.8"/>`;
    s += `<rect x="${x - 9.5}" y="${y - 120}" width="19" height="6.4" rx="2" fill="${k.turned(black)}" stroke="#aab6d0" stroke-opacity="0.55" stroke-width="0.8"/>`;
  }

  // Knight
  {
    const [x, y] = at(0, 2);
    s += cast(x, y, 22) + base(x, y, 22, white);
    const n = (dx, dy) => `${num(x + dx)},${num(y - dy)}`;
    s += `<path d="M${n(-15, 10)}C${n(-19, 30)} ${n(-22, 62)} ${n(-4, 78)}L${n(-5, 91)}L${n(5, 80)}C${n(13, 79)} ${n(20, 70)} ${n(30, 56)}Q${n(33, 47)} ${n(24, 44)}L${n(8, 52)}Q${n(1, 50)} ${n(2, 44)}C${n(16, 36)} ${n(17, 22)} ${n(14, 10)}Z" fill="${k.lin([[0, '#f6f8fc'], [0.42, '#d3dae8'], [1, '#6f7a90']], 0, 0, 1, 0.3)}"/>`;
    s += `<path d="M${n(-4, 78)}C${n(-20, 62)} ${n(-17, 32)} ${n(-12, 12)}C${n(-8, 36)} ${n(-10, 58)} ${n(2, 72)}Z" fill="#ffffff" opacity="0.55"/>`;
    s += `<path d="M${n(2, 44)}C${n(14, 36)} ${n(15, 24)} ${n(13, 11)}L${n(4, 11)}C${n(8, 24)} ${n(5, 35)} ${n(2, 44)}Z" fill="#525d74" opacity="0.6"/>`;
    s += `<circle cx="${num(x + 7)}" cy="${num(y - 67)}" r="2.6" fill="#1b2130"/>`;
    s += edge([[x + 25, y - 49], [x + 9, y - 55]], 0.9, 1.4, '#525d74');
  }

  s += pawn(...at(3, 1), white);
  return s;
});

/* ------------------------------------------------------------------ 3. block placement puzzle */

export const rasterbau = scene('bb', { glow: '#28405a', zoom: 0.91 }, (k) => {
  const P = iso(200, 54, 26.5, 13.6);
  const C = { cyan: '#3fb4e6', amber: '#e6a532', green: '#38b97f', red: '#de4f58', violet: '#8272e6' };
  const cube = (i, j, c, z = 0) => {
    let s = k.box(P, i + 0.05, j + 0.05, z, 0.9, 0.9, 17, c, { r: 3 });
    const cap = [P(i + 0.26, j + 0.26, z + 17), P(i + 0.74, j + 0.26, z + 17), P(i + 0.74, j + 0.74, z + 17), P(i + 0.26, j + 0.74, z + 17)];
    s += face(cap, lit(c, 0.42), 3, ' opacity="0.75"');
    return s;
  };

  let s = k.shadow(206, 214, 186, 34, 0.75);
  s += k.box(P, -0.22, -0.22, -16, 6.44, 6.44, 15, '#252c3b', { r: 5 });
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      s += face([P(i + 0.06, j + 0.06), P(i + 0.94, j + 0.06), P(i + 0.94, j + 0.94), P(i + 0.06, j + 0.94)], '#111620', 3);
    }
  }
  // Ghost footprint of the piece being placed
  const piece = [[2, 4], [3, 4], [3, 5]];
  for (const [i, j] of piece) {
    const q = [P(i + 0.08, j + 0.08), P(i + 0.92, j + 0.08), P(i + 0.92, j + 0.92), P(i + 0.08, j + 0.92)];
    s += face(q, C.violet, 3, ' opacity="0.28"') + edge([...q, q[0]], 0.95, 1.4, '#b4a9ff');
  }

  const set = [
    [0, 0, C.amber], [1, 0, C.amber], [2, 0, C.amber],
    [4, 0, C.green], [5, 0, C.green],
    [5, 2, C.green], [5, 3, C.green], [4, 3, C.green],
    [0, 2, C.red], [0, 3, C.red], [1, 3, C.red],
    [5, 5, C.cyan], [4, 5, C.cyan], [0, 5, C.amber],
    // full row about to clear
    ...[0, 1, 2, 3, 4, 5].map((i) => [i, 1, '#dff5ff', 5]),
  ];
  set.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  const [ax, ay] = P(3, 1.5, 10);
  s += k.spill(ax, ay, 140, 50, '#7fdcff', 0.34);
  for (const [i, j, c, z] of set) s += cube(i, j, c, z || 0);

  // The piece hovers above its footprint
  s += k.shadow(...P(3.2, 4.9), 46, 22, 0.55);
  for (const [i, j] of piece) s += cube(i, j, C.violet, 36);
  return s;
});

/* ------------------------------------------------------------------ 4. falling blocks */

export const stapelwerk = scene('tp', { glow: '#2c3550', floorShade: 0.2 }, (k) => {
  const S = 20.5;
  const X = 118;
  const Y = 19;
  const C = { I: '#e8705f', O: '#8272e6', T: '#2fb8a6', S: '#e6a532', Z: '#4a86e0', J: '#4cbb77', L: '#d9679a' };
  const cell = (col, row, c, x0 = X, y0 = Y, size = S) =>
    k.slab(x0 + col * size + 1, y0 + row * size + 1, size - 2.4, size - 2.4, 2.6, c, { r: 3 });
  const panel = (x, y, w, h) =>
    face([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], '#232a39', 9) +
    face([[x + 4, y + 4], [x + w - 4, y + 4], [x + w - 4, y + h - 4], [x + 4, y + h - 4]], '#0b0e15', 6) +
    edge([[x + 8, y + 1], [x + w - 8, y + 1]], 0.3);

  let s = k.shadow(208, 226, 150, 18, 0.8);
  // Well
  s += face([[X - 9, Y - 9], [X + 8 * S + 9, Y - 9], [X + 8 * S + 9, Y + 10 * S + 9], [X - 9, Y + 10 * S + 9]], k.lin([[0, '#3a4459'], [1, '#1a202d']], 0, 0, 0.4, 1), 10);
  s += face([[X - 2, Y - 2], [X + 8 * S + 2, Y - 2], [X + 8 * S + 2, Y + 10 * S + 2], [X - 2, Y + 10 * S + 2]], '#0a0d14', 5);
  s += edge([[X - 4, Y - 8.5], [X + 8 * S + 4, Y - 8.5]], 0.45);
  for (let c = 1; c < 8; c++) s += edge([[X + c * S, Y], [X + c * S, Y + 10 * S]], 0.055);
  for (let r = 1; r < 10; r++) s += edge([[X, Y + r * S], [X + 8 * S, Y + r * S]], 0.055);

  // Stack (rows listed top to bottom, '.' is empty)
  const rows = ['O.......', 'OTT..S..', 'JJTTSS.Z', 'LJOOSZ.Z', 'LLOOZZ.I'];
  rows.forEach((line, r) => {
    for (let c = 7; c >= 0; c--) if (line[c] !== '.') s += cell(c, r + 5, C[line[c]]);
  });
  // Ghost and falling I piece in the open column
  for (let r = 7; r < 10; r++) {
    s += `<rect x="${num(X + 6 * S + 2)}" y="${num(Y + r * S + 2)}" width="${S - 4}" height="${S - 4}" rx="3" fill="#e8705f" fill-opacity="0.14" stroke="#ffab9d" stroke-width="1.3" stroke-opacity="0.85"/>`;
  }
  s += `<rect x="${X + 6 * S + 3}" y="${Y}" width="${S - 6}" height="${S * 1.2}" fill="${k.lin([[0, C.I, 0], [1, C.I, 0.35]])}"/>`;
  for (let r = 4; r >= 1; r--) s += cell(6, r, C.I);

  // Hold and next
  s += panel(52, 24, 50, 52);
  for (const [c, r] of [[0, 1], [1, 1], [2, 1], [1, 0]]) s += cell(c, r, C.T, 60.5, 39, 11);
  s += panel(298, 84, 50, 130);
  for (const [c, r] of [[1, 0], [1, 1], [1, 2], [0, 2]]) s += cell(c, r, C.J, 312, 94, 11);
  for (const [c, r] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += cell(c, r, C.O, 312, 136, 11);
  for (const [c, r] of [[0, 0], [1, 0], [1, 1], [2, 1]]) s += cell(c, r, C.Z, 306.5, 174, 11);
  return s;
});

/* ------------------------------------------------------------------ 5. snake arena */

export const schlangenrevier = scene('sa', { glow: '#1f4a4c' }, (k) => {
  const dots = k.pattern(34, 68, '<g fill="#ffffff" fill-opacity="0.11"><rect x="7" y="15.5" width="3" height="3"/><rect x="24" y="49.5" width="3" height="3"/></g>');
  let s = `<rect width="400" height="240" fill="${dots}"/>`;

  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
  };
  const body = (segments, count, r0, r1, colours) => {
    const dense = [];
    for (const seg of segments) for (let i = 0; i <= 80; i++) dense.push(bez(...seg, i / 80));
    const len = [0];
    for (let i = 1; i < dense.length; i++) len.push(len[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    const total = len[len.length - 1];
    let shadows = '';
    let balls = '';
    let j = 0;
    for (let n = 0; n < count; n++) {
      const d = (n / (count - 1)) * total;
      while (j < len.length - 2 && len[j + 1] < d) j++;
      const [x, y] = dense[j];
      const r = r0 + (r1 - r0) * Math.pow(n / (count - 1), 0.6);
      shadows += `<circle cx="${num(x + r * 0.4)}" cy="${num(y + r * 0.75)}" r="${num(r)}"/>`;
      const c = colours[Math.floor(n / 3) % colours.length];
      balls += `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="${k.rad([[0, lit(c, 0.42)], [0.46, c], [1, dim(c, 0.55)]], 0.36, 0.3, 0.72)}"/>`;
    }
    return `<g fill="#000000" opacity="0.34">${shadows}</g>${balls}`;
  };

  // Rival in the background
  s += `<g opacity="0.8">${body([[[372, 196], [330, 232], [252, 222], [226, 184]]], 16, 4, 11, ['#e8745c', '#c4584a'])}</g>`;

  const orb = (x, y, r, c) => k.spill(x, y, r * 3.4, r * 3.4, c, 0.34) + k.ball(x, y, r, c);
  s += orb(118, 70, 8, '#eab238') + orb(162, 44, 4.5, '#56c2f0') + orb(332, 62, 7, '#eab238') + orb(322, 142, 8, '#e4606a') + orb(128, 140, 4.5, '#53cf8f');

  s += body(
    [
      [[64, 58], [30, 150], [70, 214], [142, 200]],
      [[142, 200], [232, 182], [168, 84], [266, 96]],
    ],
    40, 7, 21, ['#35cdb8', '#35cdb8', '#35cdb8', '#178883', '#178883', '#178883'],
  );
  // Head
  s += `<ellipse cx="282" cy="112" rx="28" ry="17" fill="#000000" opacity="0.3"/>`;
  s += k.ball(275, 97, 27, '#35cdb8', { gloss: 0.35 });
  for (const [x, y] of [[288, 84], [291, 108]]) {
    s += `<circle cx="${x}" cy="${y}" r="9.2" fill="#f7fafc"/><circle cx="${x + 3.2}" cy="${y + 0.6}" r="4.8" fill="#0d1420"/><circle cx="${x + 1.6}" cy="${y - 1.6}" r="1.6" fill="#ffffff"/>`;
  }
  s += orb(342, 100, 5.5, '#eab238');
  return s;
});

/* ------------------------------------------------------------------ 6. cell arena */

export const zellkampf = scene('ag', { glow: '#1d4058' }, (k) => {
  const grid = k.pattern(32, 32, '<path d="M32 0H0V32" fill="none" stroke="#8fb4d8" stroke-opacity="0.11"/>');
  let s = `<rect width="400" height="240" fill="${grid}"/>`;
  const cell = (x, y, r, c) => {
    let o = k.shadow(x + r * 0.22, y + r * 0.34, r * 1.14, r * 1.06, 0.6);
    o += `<circle cx="${x}" cy="${y}" r="${r}" fill="${k.rad([[0, lit(c, 0.3)], [0.55, c], [0.9, dim(c, 0.34)], [1, dim(c, 0.18)]], 0.4, 0.34, 0.66)}" stroke="${lit(c, 0.5)}" stroke-width="${num(Math.max(1.4, r * 0.045))}"/>`;
    o += `<circle cx="${x}" cy="${y}" r="${num(r * 0.84)}" fill="none" stroke="#ffffff" stroke-opacity="0.12"/>`;
    o += k.ball(x + r * 0.08, y + r * 0.1, r * 0.3, dim(c, 0.34), { gloss: 0.45 });
    o += `<circle cx="${num(x - r * 0.42)}" cy="${num(y + r * 0.34)}" r="${num(r * 0.09)}" fill="#ffffff" opacity="0.2"/><circle cx="${num(x + r * 0.46)}" cy="${num(y - r * 0.28)}" r="${num(r * 0.13)}" fill="#ffffff" opacity="0.16"/>`;
    o += `<path d="M${num(x - r * 0.74)},${num(y - r * 0.12)}A${num(r * 0.76)},${num(r * 0.76)} 0 0 1 ${num(x - r * 0.08)},${num(y - r * 0.75)}" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="${num(Math.max(1.5, r * 0.07))}" stroke-linecap="round"/>`;
    return o;
  };
  for (const [x, y, r, c] of [[62, 44, 6, '#eab238'], [178, 30, 4.5, '#e4606a'], [232, 34, 6, '#53cf8f'], [70, 190, 5, '#53cf8f'], [200, 212, 6, '#b58cff'], [248, 212, 4.5, '#56c2f0'], [350, 126, 6, '#eab238'], [236, 176, 3.5, '#56c2f0']]) {
    s += `<circle cx="${x + 2}" cy="${y + 3}" r="${r}" fill="#000000" opacity="0.4"/>` + k.ball(x, y, r, c);
  }

  // Hazard cell: eight blunt prongs around a hexagonal core
  const hex = (r, turn, fill) => poly(Array.from({ length: 6 }, (_, i) => {
    const a = turn + (i * Math.PI) / 3;
    return [316 + Math.cos(a) * r, 180 + Math.sin(a) * r];
  }), fill);
  s += k.shadow(324, 192, 46, 42, 0.55);
  for (let i = 0; i < 8; i++) {
    const a = 0.2 + (i * Math.PI) / 4;
    s += `<path d="M${num(316 + Math.cos(a) * 24)},${num(180 + Math.sin(a) * 24)}L${num(316 + Math.cos(a) * 38)},${num(180 + Math.sin(a) * 38)}" stroke="#9d8cf0" stroke-width="7" stroke-linecap="round"/>`;
  }
  s += hex(31, 0.2, k.lin([[0, '#8272e6'], [1, '#493b96']], 0, 0, 0.6, 1));
  s += hex(19, -0.2, k.lin([[0, '#a597f2'], [1, '#6a58c4']], 0, 0, 0.6, 1));
  s += hex(8, 0.2, '#ded8ff');

  // Split in progress
  s += `<path d="M178 84Q222 92 252 78L262 108Q228 108 204 142Z" fill="#2a86b4" opacity="0.38"/>`;
  s += edge([[182, 87], [218, 91], [250, 79]], 0.5, 1.4, '#9fe6ff') + edge([[204, 138], [228, 110], [258, 108]], 0.35, 1.2, '#9fe6ff');
  s += cell(132, 126, 74, '#2f95c6');
  s += cell(276, 90, 40, '#2f95c6');
  s += cell(82, 56, 17, '#d2525c');
  return s;
});

/* ------------------------------------------------------------------ 7. card game */

export const kartensturm = scene('uc', { glow: '#2a3a55' }, (k) => {
  let s = `<ellipse cx="200" cy="168" rx="176" ry="66" fill="${k.rad([[0, '#1f2b40', 0.9], [1, '#141b29', 0.6]], 0.45, 0.35, 0.6)}" stroke="#ffffff" stroke-opacity="0.08" stroke-width="1.5"/>`;
  s += `<ellipse cx="200" cy="168" rx="150" ry="54" fill="none" stroke="#ffffff" stroke-opacity="0.06"/>`;
  s += k.shadow(212, 210, 150, 28, 0.7);

  const W = 98;
  const H = 146;
  const rect = (x, y, w, h, r, fill, extra = '') =>
    `<rect x="${num(x)}" y="${num(y)}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${extra}/>`;
  const label = (x, y, size, text, extra = '') =>
    `<text x="${x}" y="${y}" font-family="system-ui,-apple-system,sans-serif" font-size="${size}" font-weight="800" text-anchor="middle" fill="#ffffff"${extra}>${text}</text>`;
  const card = (angle, c, centre, corner, lift = 0) => {
    const x = 200 - W / 2;
    const y = 46 - lift;
    let o = `<g transform="rotate(${angle} 200 318)">`;
    o += rect(x - 5, y + 5, W, H, 12, '#000000', ' opacity="0.34"');
    o += rect(x, y, W, H, 12, k.lin([[0, '#fbf9f2'], [1, '#d9d4c5']], 0, 0, 0.6, 1));
    o += rect(x + 6, y + 6, W - 12, H - 12, 8, k.lin([[0, lit(c, 0.14)], [0.5, c], [1, dim(c, 0.26)]], 0, 0, 0.7, 1));
    o += rect(200 - 30, y + H / 2 - 37, 60, 74, 16, '#000000', ' opacity="0.2"');
    o += centre(200, y + H / 2);
    o += label(x + 20, y + 28, 18, corner);
    o += `<g transform="rotate(180 ${x + W - 20} ${y + H - 22})">${label(x + W - 20, y + H - 16, 18, corner)}</g>`;
    o += edge([[x + 12, y + 1], [x + W - 12, y + 1]], 0.9);
    return `${o}</g>`;
  };
  const text = (t, size) => (cx, cy) =>
    label(cx + 2, cy + size * 0.36 + 2, size, t, ' opacity="0.35" style="fill:#000"') + label(cx, cy + size * 0.36, size, t);

  const facets = (cx, cy, rx, ry) =>
    [['#d4483f', [[-rx, 0], [0, -ry]]], ['#2f74c8', [[0, -ry], [rx, 0]]], ['#2f9460', [[rx, 0], [0, ry]]], ['#c99212', [[0, ry], [-rx, 0]]]]
      .map(([col, [p1, p2]]) => poly([[cx, cy], [cx + p1[0], cy + p1[1]], [cx + p2[0], cy + p2[1]]], col)).join('');
  s += card(-27, '#d4483f', text('7', 50), '7');
  s += card(-9, '#c99212', (cx, cy) =>
    `<path d="M${cx - 17},${cy + 3}A17,17 0 0 1 ${cx + 9},${cy - 14}M${cx + 17},${cy - 3}A17,17 0 0 1 ${cx - 9},${cy + 14}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M${cx + 5},${cy - 23}l13,11-16,6zM${cx - 5},${cy + 23}l-13-11 16-6z" fill="#fff"/>`, '⇄');
  s += card(9, '#2f9460', text('+2', 36), '+2');
  s += card(27, '#262b35', (cx, cy) => facets(cx, cy - 10, 20, 22) + label(cx, cy + 27, 20, '+4'), '+4', 8);
  return s;
});

/* ------------------------------------------------------------------ 8. race board game */

export const ludoClub = scene('lc', { glow: '#34384c' }, (k) => {
  const P = iso(200, 56, 14.2, 7.5);
  const C = ['#dc4a54', '#3b98e0', '#2fb374', '#e5a52e'];
  let s = k.shadow(208, 206, 186, 36, 0.75);
  s += k.box(P, -0.35, -0.35, -13, 11.7, 11.7, 12, '#2c3346', { r: 5 });
  const quad = (i, j, w, d) => [P(i, j), P(i + w, j), P(i + w, j + d), P(i, j + d)];
  s += face(quad(0, 0, 11, 11), k.lin([[0, '#232a3a'], [1, '#171c28']], 0, 0, 1, 1), 4);
  const hole = (i, j, fill, ring = 0.2) => {
    const [x, y] = P(i + 0.5, j + 0.5);
    return `<ellipse cx="${num(x)}" cy="${num(y)}" rx="8.4" ry="4.4" fill="${fill}" stroke="#ffffff" stroke-opacity="${ring}" stroke-width="0.9"/>`;
  };
  // Corner bases
  [[0, 0, 0], [7, 0, 1], [7, 7, 2], [0, 7, 3]].forEach(([i, j, c]) => {
    s += face(quad(i + 0.25, j + 0.25, 3.5, 3.5), C[c], 8, ' opacity="0.3"');
    s += edge([...quad(i + 0.25, j + 0.25, 3.5, 3.5), P(i + 0.25, j + 0.25)], 0.85, 1.4, C[c]);
    for (const [di, dj] of [[0.9, 0.9], [2.1, 0.9], [0.9, 2.1], [2.1, 2.1]]) s += hole(i + di, j + dj, dim(C[c], 0.25), 0.3);
  });
  // Cross track and home lanes
  const track = [[5, 0], [10, 5], [5, 10], [0, 5]];
  for (let n = 0; n < 11; n++) track.push([4, n], [6, n], [n, 4], [n, 6]);
  const seen = new Set();
  for (const [i, j] of track) {
    const key = `${i},${j}`;
    if (seen.has(key) || key === '5,5') continue;
    seen.add(key);
    s += hole(i, j, '#c9d0de');
  }
  for (let n = 1; n <= 4; n++) s += hole(5, n, C[1], 0.45) + hole(10 - n, 5, C[2], 0.45) + hole(5, 10 - n, C[3], 0.45) + hole(n, 5, C[0], 0.45);
  const centre = P(5.5, 5.5);
  const c5 = quad(5, 5, 1, 1);
  [[0, 1, C[1]], [1, 2, C[2]], [2, 3, C[3]], [3, 0, C[0]]].forEach(([a, b, c]) => { s += poly([centre, c5[a], c5[b]], c); });

  const pawn = (i, j, c, lift = 0) => {
    const [x, y] = P(i + 0.5, j + 0.5);
    return (
      k.shadow(x + 11, y + 2, 24, 9, 0.7) +
      k.disc(x, y - lift, 13, 6, 4, c) +
      k.lathe(x, y - lift - 4, [[10, 0], [4.6, 25, 4, 8]], c) +
      k.disc(x, y - lift - 29, 7.6, 3, 3, c) +
      k.ball(x, y - lift - 40, 9.6, c)
    );
  };
  s += pawn(6, 0, C[1]) + pawn(10, 4, C[2]) + pawn(1, 4, C[0]) + pawn(4, 9, C[3]) + pawn(6, 7, C[2], 13);

  // Die
  const D = iso(318, 154, 26, 13.6);
  s += k.shadow(332, 212, 44, 15, 0.8);
  s += k.box(D, -0.5, -0.5, -4, 1, 1, 30, '#dfe4ee', { r: 6, rim: 0.9, left: k.lin([[0, '#d3d9e6'], [1, '#aab3c6']]), right: k.lin([[0, '#8f99ae'], [1, '#6c768d']]), top: k.lin([[0, '#ffffff'], [1, '#e3e8f2']], 0, 0, 1, 1) });
  const pip = ([x, y], rx = 3.6, ry = 2) => `<ellipse cx="${num(x)}" cy="${num(y)}" rx="${rx}" ry="${ry}" fill="#1a2030"/>`;
  for (const [a, b] of [[-0.26, -0.26], [0.26, -0.26], [0, 0], [-0.26, 0.26], [0.26, 0.26]]) s += pip(D(a, b, 26));
  for (const [a, z] of [[-0.24, 19], [0.24, 5]]) s += pip(D(a, 0.5, z), 2.8, 3.2);
  for (const [b, z] of [[-0.26, 21], [0, 12], [0.26, 3]]) s += pip(D(0.5, b, z), 2.6, 3.2);
  return s;
});

/* ------------------------------------------------------------------ 9. desert runner */

export const wuestensprint = scene('dd', { glow: '#3a3352', floorShade: 0.3 }, (k) => {
  let s = `<rect width="400" height="190" fill="${k.lin([[0, '#141927', 0], [0.55, '#2a2539', 0.75], [1, '#6b4350', 0.8]])}"/>`;
  for (const [x, y, r] of [[306, 34, 1.3], [112, 62, 0.9], [164, 26, 1.1], [248, 52, 0.9], [352, 92, 1.1], [92, 104, 0.8], [216, 20, 1.3]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe6f5" opacity="0.7"/>`;
  s += k.spill(72, 48, 46, 46, '#f3ead6', 0.22);
  s += k.ball(72, 48, 19, '#e9e2d0', { gloss: 0.25 });
  s += `<circle cx="65" cy="54" r="4" fill="#000" opacity="0.1"/><circle cx="79" cy="42" r="2.6" fill="#000" opacity="0.1"/>`;
  // Mesas, two depth layers
  s += poly([[0, 180], [0, 132], [38, 130], [48, 108], [104, 108], [118, 146], [168, 150], [186, 126], [226, 126], [244, 180]], '#4a3347');
  s += poly([[196, 182], [236, 144], [252, 114], [304, 114], [316, 140], [352, 142], [366, 128], [400, 128], [400, 182]], '#62394a');
  s += poly([[0, 190], [0, 168], [70, 160], [128, 176], [220, 166], [290, 180], [352, 164], [400, 170], [400, 190]], '#2d222d');
  s += edge([[252, 114], [304, 114]], 0.28) + edge([[48, 108], [104, 108]], 0.2);
  // Ground
  s += `<rect x="0" y="188" width="400" height="10" fill="${k.lin([[0, '#a8754f'], [1, '#86593d']])}"/>`;
  s += `<rect x="0" y="198" width="400" height="42" fill="${k.lin([[0, '#4a3128'], [1, '#1b1214']])}"/>`;
  s += edge([[0, 188.5], [400, 188.5]], 0.45);
  for (const [x, y, w] of [[52, 209, 12], [116, 224, 7], [190, 206, 16], [262, 218, 9], [330, 208, 14]]) s += `<rect x="${x}" y="${y}" width="${w}" height="3" rx="1.5" fill="#ffffff" opacity="0.1"/>`;

  const soft = (x, y, w, h, r, c, d = 9) =>
    `<rect x="${x + d}" y="${y - d * 0.55}" width="${w}" height="${h}" rx="${r}" fill="${dim(c, 0.45)}"/>` +
    `<rect x="${x + d * 0.5}" y="${y - d * 0.3}" width="${w}" height="${h}" rx="${r}" fill="${dim(c, 0.3)}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${k.lin([[0, lit(c, 0.3)], [0.45, c], [1, dim(c, 0.22)]], 0, 0, 0.5, 1)}"/>` +
    edge([[x + r, y + 1], [x + w - r, y + 1]], 0.7);
  // Dust trail
  for (const [x, y, w, o] of [[100, 180, 9, 0.6], [82, 183, 7, 0.45], [66, 178, 5, 0.3], [92, 169, 4, 0.3]]) s += `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="1.5" fill="#d9a67c" opacity="${o}"/>`;
  // Runner: one-wheeled courier robot mid-jump
  s += k.shadow(168, 190, 44, 7, 0.55);
  s += `<path d="M140 68Q136 46 122 40" fill="none" stroke="#8c9ab8" stroke-width="3"/><path d="M122 40L94 45 122 58Z" fill="#56c2f0"/>`;
  s += soft(107, 94, 26, 40, 7, '#e6a532', 8);
  s += `<rect x="156" y="128" width="17" height="24" fill="#707d98"/>`;
  s += soft(127, 66, 66, 72, 24, '#d3dbe9', 11);
  s += `<rect x="150" y="81" width="47" height="24" rx="12" fill="#101624"/><rect x="178" y="89" width="13" height="8" rx="3" fill="#8fe0ff"/>` + k.spill(184, 93, 26, 18, '#8fe0ff', 0.35);
  s += `<rect x="139" y="118" width="40" height="5" rx="2" fill="#101624" opacity="0.3"/>`;
  s += `<circle cx="165" cy="159" r="24" fill="#141925"/><circle cx="165" cy="159" r="17.5" fill="none" stroke="#7d8aa8" stroke-width="5"/>`;
  s += `<path d="M150 150L180 168M165 142V176M180 150L150 168" stroke="#7d8aa8" stroke-width="3"/><circle cx="165" cy="159" r="5.5" fill="#f4f7fc"/>`;
  // Crystal spires
  const spire = (x, w, h) => {
    const top = 189 - h;
    const mid = x + w * 0.52;
    const sh = top + h * 0.24;
    return face([[x, 189], [x, sh], [mid, top], [mid, 189]], '#e4525f', 1.2) +
      face([[mid, 189], [mid, top], [x + w, sh + 6], [x + w, 189]], '#8f2636', 1.2) +
      face([[x, sh], [mid, top], [x + w, sh + 6], [mid, sh + 9]], '#ff9aa3', 1.2) +
      edge([[x + 0.8, 187], [x + 0.8, sh], [mid, top + 0.8]], 0.5);
  };
  s += k.shadow(282, 190, 36, 6, 0.7);
  s += spire(252, 20, 62) + spire(271, 24, 82) + spire(294, 18, 52);
  // Survey drone
  s += `<rect x="297" y="55" width="5" height="12" fill="#8a5a14"/><rect x="340" y="55" width="5" height="12" fill="#8a5a14"/>`;
  s += `<ellipse cx="299" cy="54" rx="18" ry="3.5" fill="#f7d58c"/><ellipse cx="342" cy="54" rx="18" ry="3.5" fill="#f7d58c"/>`;
  s += soft(288, 66, 66, 24, 11, '#e6a532', 7);
  s += `<circle cx="303" cy="78" r="8" fill="#10141f"/><circle cx="301" cy="75.5" r="2.4" fill="#fff"/><rect x="326" y="90" width="12" height="4" rx="2" fill="#ff6b72"/>`;
  return s;
});

/* ------------------------------------------------------------------ 10. gravity runner */

export const gravityFlip = scene('gf', { glow: '#1f4664', floorShade: 0.2 }, (k) => {
  let s = '';
  for (let i = 0; i < 6; i++) s += `<rect x="${i * 72 + 6}" y="52" width="62" height="136" rx="6" fill="#ffffff" opacity="0.028" stroke="#ffffff" stroke-opacity="0.06"/>`;
  // Ceiling and floor slabs
  s += `<rect x="0" y="0" width="400" height="36" fill="${k.lin([[0, '#1a202d'], [1, '#2d374b']])}"/>`;
  s += poly([[0, 36], [400, 36], [400, 46], [0, 46]], '#151a25');
  s += edge([[0, 37], [400, 37]], 0.95, 2.2, '#56c2f0');
  s += `<rect x="0" y="204" width="400" height="36" fill="${k.lin([[0, '#38445b'], [1, '#171c28']])}"/>`;
  s += poly([[0, 194], [400, 194], [400, 204], [0, 204]], '#4a5874');
  s += edge([[0, 204.5], [400, 204.5]], 0.95, 2.2, '#56c2f0');
  for (let x = 20; x < 400; x += 46) s += edge([[x, 214], [x - 14, 240]], 0.09, 2) + edge([[x, 26], [x + 14, 2]], 0.07, 2);

  const red = '#dc4650';
  s += `<ellipse cx="160" cy="200" rx="40" ry="5" fill="#000" opacity="0.5"/>`;
  s += k.slab(128, 112, 46, 88, 13, red, { r: 4 });
  s += k.slab(238, 46, 42, 78, 13, red, { r: 4 });
  s += k.slab(322, 148, 36, 52, 13, red, { r: 4 });
  for (const [x, y, h] of [[141, 126, 60], [250, 58, 52], [332, 160, 30]]) s += `<rect x="${x}" y="${y}" width="${x === 128 + 13 ? 20 : 18}" height="${h}" rx="3" fill="#000" opacity="0.24"/>`;

  // Flip arc with fading after-images
  s += `<path d="M62 182C96 182 112 70 196 66" fill="none" stroke="#8fe0ff" stroke-width="2.4" stroke-dasharray="2 7" stroke-linecap="round" opacity="0.8"/>`;
  for (const [x, y, a, o] of [[62, 180, 0, 0.16], [88, 148, 32, 0.28], [118, 100, 62, 0.46]]) {
    s += `<rect x="${x - 14}" y="${y - 14}" width="28" height="28" rx="6" transform="rotate(${a} ${x} ${y})" fill="#56c2f0" fill-opacity="${o * 0.5}" stroke="#8fe0ff" stroke-opacity="${o}" stroke-width="1.6"/>`;
  }
  s += k.spill(202, 66, 52, 46, '#56c2f0', 0.34);
  s += `<g transform="rotate(-12 196 68)">${k.slab(178, 50, 36, 36, 9, '#46bdee', { r: 7, rim: 0.8 })}<rect x="186" y="58" width="20" height="20" rx="5" fill="#0b2534"/><rect x="191" y="63" width="10" height="10" rx="2.5" fill="#dff6ff"/></g>`;
  return s;
});

/* ------------------------------------------------------------------ 11. highway */

export const neonDrift = scene('nd', { glow: '#2b3560', floorShade: 0.22 }, (k) => {
  const P = persp(200, 80, 210, 1.55);
  let s = `<rect width="400" height="82" fill="${k.lin([[0.1, '#141828', 0], [0.78, '#3b2b4d', 0.85], [1, '#a9584f', 0.9]])}"/>`;
  s += k.ball(200, 80, 34, '#e59a5c', { gloss: 0 });
  for (const [x, w, h] of [[30, 22, 26], [56, 16, 44], [76, 26, 18], [108, 18, 32], [130, 24, 14], [244, 20, 16], [268, 16, 36], [288, 28, 22], [322, 18, 48], [344, 30, 28]]) {
    s += `<rect x="${x}" y="${80 - h}" width="${w}" height="${h}" fill="#1b1d2e"/><rect x="${x}" y="${80 - h}" width="2" height="${h}" fill="#ffffff" opacity="0.1"/>`;
  }
  s += `<rect y="80" width="400" height="160" fill="#10131c"/>`;
  s += poly([P(-3.1, 0, 40), P(3.1, 0, 40), P(3.1, 0, 1.6), P(-3.1, 0, 1.6)], k.lin([[0, '#1b2030'], [1, '#2b3346']]));
  for (const side of [-1, 1]) {
    s += poly([P(side * 3.1, 0, 40), P(side * 3.34, 0, 40), P(side * 3.34, 0, 1.6), P(side * 3.1, 0, 1.6)], '#56c2f0');
    for (const z of [2.5, 3.6, 5.2, 7.6, 11, 16]) s += edge([P(side * 3.9, 0, z), P(side * 3.9, 0.5, z)], 0.5, Math.min(3, 9 / z), '#8fa2c8');
    for (const [z0, z1] of [[2.2, 2.9], [4, 5.2], [7, 8.8], [12, 15]]) {
      s += poly([P(side * 1.02, 0, z0), P(side * 1.1, 0, z0), P(side * 1.1, 0, z1), P(side * 1.02, 0, z1)], '#dfe6f5', ' opacity="0.55"');
    }
  }
  const barrier = (x, z, c = '#dc4650') => {
    const x0 = x - 0.72;
    const x1 = x + 0.72;
    let o = poly([P(x0, 0, z), P(x1 + 0.3, 0, z), P(x1 + 0.3, 0, z + 0.7), P(x0, 0, z + 0.7)], INK, ' opacity="0.55"');
    if (x0 > 0) o += face([P(x0, 0, z), P(x0, 0, z + 0.5), P(x0, 0.62, z + 0.5), P(x0, 0.62, z)], lit(c, 0.06), 1);
    if (x1 < 0) o += face([P(x1, 0, z), P(x1, 0, z + 0.5), P(x1, 0.62, z + 0.5), P(x1, 0.62, z)], dim(c, 0.45), 1);
    o += face([P(x0, 0.62, z), P(x1, 0.62, z), P(x1, 0.62, z + 0.5), P(x0, 0.62, z + 0.5)], lit(c, 0.34), 1);
    o += face([P(x0, 0, z), P(x1, 0, z), P(x1, 0.62, z), P(x0, 0.62, z)], c, 2.5);
    o += edge([P(x0, 0.62, z), P(x1, 0.62, z)], 0.6);
    o += edge([P(x0 + 0.2, 0.31, z), P(x1 - 0.2, 0.31, z)], 0.85, Math.max(1.4, 14 / z), '#ffd9a0');
    return o;
  };
  s += barrier(0, 9.5) + barrier(-2.08, 4.6) + barrier(2.08, 3.7);

  // Hover racer seen from behind
  s += k.shadow(204, 214, 86, 17, 0.8);
  s += k.spill(200, 206, 64, 18, '#56c2f0', 0.45);
  s += face([[132, 196], [176, 172], [180, 192]], '#8d99b2', 3) + face([[268, 196], [224, 172], [220, 192]], '#4b556c', 3);
  s += face([[132, 196], [180, 192], [178, 202], [134, 204]], '#3a4357', 2) + face([[268, 196], [220, 192], [222, 202], [266, 204]], '#252c3c', 2);
  s += face([[200, 134], [172, 194], [200, 186]], k.lin([[0, '#ffffff'], [1, '#aeb8cc']]), 3);
  s += face([[200, 134], [228, 194], [200, 186]], k.lin([[0, '#aab4c9'], [1, '#57627a']]), 3);
  s += face([[172, 194], [200, 186], [228, 194], [220, 208], [180, 208]], k.lin([[0, '#48536a'], [1, '#1c2230']]), 4);
  s += face([[200, 152], [189, 178], [200, 174]], '#3fb4e6', 2) + face([[200, 152], [211, 178], [200, 174]], '#1d6f96', 2);
  s += edge([[172, 194], [200, 134], [228, 194]], 0.75, 1.1);
  for (const x of [186, 214]) s += `<ellipse cx="${x}" cy="200" rx="9" ry="5.4" fill="#0b0f18"/><ellipse cx="${x}" cy="200" rx="6" ry="3.4" fill="#8fe0ff"/><ellipse cx="${x}" cy="200" rx="2.6" ry="1.6" fill="#ffffff"/>`;
  s += edge([[134, 196], [146, 190]], 1, 3, '#ff6b72') + edge([[266, 196], [254, 190]], 1, 3, '#ff6b72');
  for (const [x0, y0, x1, y1] of [[72, 176, 44, 206], [326, 170, 362, 208], [108, 130, 86, 146], [296, 128, 318, 144]]) s += edge([[x0, y0], [x1, y1]], 0.28, 1.6);
  return s;
});

/* ------------------------------------------------------------------ 12. brick breaker */

export const prismBreak = scene('pb', { glow: '#2a3656' }, (k) => {
  let s = '';
  const C = ['#df4f5a', '#e6a532', '#38b97f', '#3fb4e6'];
  const layout = [
    [3, 1, 0, 0, 1, 3],
    [3, 2, 1, 1, null, 3],
    [null, 3, 2, 2, null, null],
  ];
  layout.forEach((row, r) => {
    for (let c = row.length - 1; c >= 0; c--) {
      if (row[c] === null) continue;
      const x = 49 + c * 51;
      const y = 34 + r * 29;
      s += `<rect x="${x + 5}" y="${y + 6}" width="44" height="20" rx="4" fill="#000" opacity="0.42"/>`;
      s += k.slab(x, y, 44, 20, 6, C[row[c]], { r: 4 });
      s += `<rect x="${x + 6}" y="${y + 4}" width="20" height="3.4" rx="1.7" fill="#ffffff" opacity="0.45"/>`;
    }
  });
  // Shattering brick
  s += k.spill(276, 74, 50, 40, '#ffd27a', 0.42);
  for (const [a, b, c] of [[[254, 66], [272, 62], [262, 78]], [[280, 58], [296, 70], [278, 72]], [[270, 82], [288, 84], [276, 96]], [[298, 82], [306, 92], [292, 92]], [[250, 90], [262, 88], [252, 102]], [[296, 46], [304, 50], [294, 58]]]) {
    s += face([a, b, c], k.lin([[0, '#ffe3a3'], [1, '#c58a1f']], 0, 0, 1, 1), 2);
  }
  // Ball path and ball
  s += `<path d="M176 196 278 92" fill="none" stroke="${k.lin([[0, '#56c2f0', 0], [1, '#bfeaff', 0.9]], 0, 1, 1, 0)}" stroke-width="5" stroke-linecap="round"/>`;
  s += edge([[92, 130], [176, 196]], 0.28, 2, '#8fe0ff');
  s += k.shadow(248, 144, 17, 10, 0.5);
  s += k.spill(234, 137, 30, 30, '#bfeaff', 0.35);
  s += k.ball(234, 137, 13, '#dce6f5', { gloss: 0.95 });
  // Paddle
  s += k.shadow(184, 218, 84, 12, 0.85);
  s += `<rect x="112" y="196" width="128" height="18" rx="9" fill="${k.lin([[0, '#eef2f9'], [0.45, '#97a2b8'], [1, '#414b61']])}"/>`;
  s += `<path d="M121 196h15v18h-15a9 9 0 0 1 0-18Z" fill="${k.lin([[0, '#8fe0ff'], [1, '#1c78a6']])}"/><path d="M231 196h-15v18h15a9 9 0 0 0 0-18Z" fill="${k.lin([[0, '#6fd0f5'], [1, '#14597d']])}"/>`;
  s += edge([[142, 198], [210, 198]], 0.85, 1.4) + edge([[156, 205], [196, 205]], 0.95, 3.4, '#56c2f0');
  // Power-up capsule
  s += `<g transform="rotate(14 320 160)">${k.shadow(326, 172, 18, 8, 0.6)}<rect x="306" y="151" width="28" height="15" rx="7.5" fill="${k.lin([[0, '#7ff0bb'], [1, '#177a4e']])}"/><rect x="314" y="154" width="12" height="3" rx="1.5" fill="#fff" opacity="0.8"/></g>`;
  return s;
});

/* ------------------------------------------------------------------ 13. core defence */

export const orbitGuard = scene('og', { glow: '#27395c' }, (k) => {
  let s = '';
  for (const [x, y, r] of [[58, 112, 1.2], [128, 30, 0.9], [176, 214, 1], [262, 26, 1.3], [356, 160, 1.1], [314, 214, 0.8], [96, 148, 0.8], [232, 52, 0.9], [388, 36, 1]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe6f5" opacity="0.65"/>`;
  const cx = 200;
  const cy = 122;
  const orbit = (a) => [cx + Math.cos(a) * 110, cy + Math.sin(a) * 76];
  s += `<ellipse cx="${cx}" cy="${cy}" rx="110" ry="76" fill="none" stroke="#8fa6d0" stroke-opacity="0.3" stroke-width="1.4" stroke-dasharray="3 6"/>`;
  s += k.spill(cx, cy, 90, 82, '#56c2f0', 0.26);
  s += k.shadow(cx + 12, cy + 56, 58, 14, 0.7);
  s += k.ball(cx, cy, 46, '#8d9bb8', { gloss: 0.7 });
  s += `<path d="M154 126Q200 150 246 126" fill="none" stroke="#56c2f0" stroke-width="5" stroke-linecap="round"/><path d="M154 126Q200 150 246 126" fill="none" stroke="#dff6ff" stroke-width="1.4"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="55" fill="none" stroke="#8fe0ff" stroke-opacity="0.35" stroke-width="1.5"/>`;

  // Shield arc with thickness
  const arc = (dy, stroke, width, extra = '') => {
    const [x0, y0] = orbit(-1.42);
    const [x1, y1] = orbit(-0.16);
    return `<path d="M${num(x0)},${num(y0 + dy)}A110,76 0 0 1 ${num(x1)},${num(y1 + dy)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"${extra}/>`;
  };
  s += arc(9, '#000000', 14, ' opacity="0.45"') + arc(4, '#16658c', 13) + arc(0, '#48bdee', 13) + arc(-3.4, '#d5f3ff', 2.4, ' opacity="0.9"');

  const rock = (x, y, r, c, spin) => {
    const ring = [];
    for (let i = 0; i < 7; i++) {
      const a = spin + (i / 7) * Math.PI * 2;
      const rr = r * [1, 0.82, 1.06, 0.9, 1, 0.78, 0.94][i];
      ring.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    const peak = [x - r * 0.18, y - r * 0.22];
    let o = '';
    for (let i = 0; i < 7; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 7];
      const mx = (a[0] + b[0]) / 2 - x;
      const my = (a[1] + b[1]) / 2 - y;
      const light = (-mx * 0.55 - my * 0.83) / (Math.hypot(mx, my) || 1);
      const tone = light > 0 ? lit(c, light * 0.4) : dim(c, -light * 0.55);
      o += poly([peak, a, b], tone, ` stroke="${tone}" stroke-width="0.8" stroke-linejoin="round"`);
    }
    return o;
  };
  const tail = (x, y, r, c) => {
    const d = Math.hypot(x - cx, y - cy);
    const ux = (x - cx) / d;
    const uy = (y - cy) / d;
    return poly([[x - uy * r * 0.7, y + ux * r * 0.7], [x + ux * r * 3, y + uy * r * 3], [x + uy * r * 0.7, y - ux * r * 0.7]], c, ' opacity="0.26"');
  };
  s += tail(92, 66, 22, '#ff6b72') + rock(92, 66, 23, '#8a5661', 0.4);
  s += tail(100, 188, 15, '#e9a83c') + rock(100, 188, 16, '#6f7890', 1.3);
  // Impact on the shield
  const [hx, hy] = orbit(-0.6);
  s += tail(hx + 34, hy - 20, 16, '#ffbe55') + rock(hx + 30, hy - 18, 18, '#d68a32', 2.1);
  s += k.spill(hx + 8, hy - 5, 28, 28, '#fff1c4', 0.75);
  for (const [dx, dy] of [[0, -20], [-14, -12], [22, 10], [6, 20], [-4, -26]]) s += edge([[hx + 8 + dx * 0.35, hy - 5 + dy * 0.35], [hx + 8 + dx, hy - 5 + dy]], 0.9, 2, '#ffe2a0');
  return s;
});

/* ------------------------------------------------------------------ 14. grid snake */

export const hexSnake = scene('hs', { glow: '#1f4640' }, (k) => {
  const P = iso(200, 52, 19.6, 10.3);
  let s = k.shadow(208, 214, 182, 34, 0.75);
  s += k.box(P, -0.3, -0.3, -14, 8.6, 8.6, 13, '#262f3d', { r: 5 });
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      s += poly([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], (i + j) % 2 ? '#171d28' : '#202836');
    }
  }
  const G = '#35c488';
  const items = [];
  const add = (i, j, svg) => items.push([i + j, svg]);
  const snake = [[1, 6], [1, 5], [1, 4], [1, 3], [2, 3], [3, 3], [4, 3], [4, 4], [4, 5], [5, 5]];
  snake.forEach(([i, j], n) => {
    const c = mix('#1f8a67', G, n / snake.length);
    add(i, j, k.box(P, i + 0.06, j + 0.06, 0, 0.9, 0.9, 16, c, { r: 3 }));
  });
  {
    const [i, j] = [6, 5];
    let head = k.box(P, i + 0.02, j + 0.02, 0, 0.98, 0.98, 20, '#5be0a5', { r: 4, rim: 0.7 });
    for (const t of [0.24, 0.72]) {
      const [x, y] = P(i + 1, j + t, 12);
      head += `<ellipse cx="${num(x)}" cy="${num(y)}" rx="3.6" ry="4.2" fill="#f7fafc"/><circle cx="${num(x + 1)}" cy="${num(y + 0.5)}" r="2" fill="#0d1420"/>`;
    }
    add(i, j, head);
  }
  for (const [i, j] of [[3, 1], [4, 1], [6, 2], [2, 6]]) add(i, j, k.box(P, i + 0.04, j + 0.04, 0, 0.92, 0.92, 24, '#566079', { r: 3 }));
  items.sort((a, b) => a[0] - b[0]);
  s += items.map(([, svg]) => svg).join('');

  const [fx, fy] = P(7.5, 3.6);
  s += k.shadow(fx + 6, fy + 2, 20, 8, 0.75);
  s += k.spill(fx, fy - 12, 30, 28, '#ff6b72', 0.3);
  s += k.ball(fx, fy - 12, 13, '#df4650', { gloss: 0.8 });
  s += edge([[fx + 1, fy - 24], [fx + 5, fy - 32]], 1, 2.4, '#53cf8f');
  return s;
});

/* ------------------------------------------------------------------ 15. duel paddles */

export const cyberDuel = scene('dp', { glow: '#24405c' }, (k) => {
  const P = iso(160, 42, 19.6, 10.2);
  let s = k.shadow(208, 210, 188, 36, 0.75);
  s += k.box(P, -0.3, -0.45, -15, 10.6, 6.9, 14, '#2a3246', { r: 5 });
  const court = [P(0, 0), P(10, 0), P(10, 6), P(0, 6)];
  s += face(court, k.lin([[0, '#1c2638'], [1, '#111724']], 0, 0, 1, 1), 3);
  for (let j = 0.25; j < 6; j += 0.8) s += edge([P(5, j), P(5, j + 0.4)], 0.5, 2.4, '#8fa6d0');
  const [mx, my] = P(5, 3);
  s += `<ellipse cx="${num(mx)}" cy="${num(my)}" rx="34" ry="18" fill="none" stroke="#8fa6d0" stroke-opacity="0.28" stroke-width="1.6"/>`;
  s += k.box(P, -0.1, -0.35, 0, 10.2, 0.35, 13, '#414c66', { r: 2 });
  s += edge([P(0, 0, 1), P(10, 0, 1)], 0.8, 1.6, '#56c2f0');

  const [c1x, c1y] = P(1.2, 2.8);
  const [c2x, c2y] = P(9, 3.4);
  s += k.spill(c1x, c1y, 56, 34, '#56c2f0', 0.34) + k.spill(c2x, c2y, 56, 34, '#ffbe55', 0.3);
  s += k.box(P, 0.7, 1.4, 0, 0.6, 2.4, 22, '#3fb4e6', { r: 4, rim: 0.85 });

  // Ball with spin trail
  const [bx, by] = P(6.4, 2.1, 14);
  s += `<path d="M${pts([P(1.6, 2.6, 12)])}Q${pts([P(3.6, 0.6, 14)])} ${num(bx)},${num(by)}" fill="none" stroke="${k.lin([[0, '#bfeaff', 0], [1, '#ffffff', 0.85]], 0, 0, 1, 0)}" stroke-width="5" stroke-linecap="round"/>`;
  s += k.shadow(bx + 7, by + 16, 17, 8, 0.75);
  s += k.ball(bx, by, 12, '#e8eef8', { gloss: 0.95 });
  s += `<path d="M${num(bx - 18)},${num(by + 4)}A19,13 0 0 0 ${num(bx + 4)},${num(by + 17)}" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>`;

  s += k.box(P, 8.8, 2.4, 0, 0.6, 2.4, 22, '#e6a532', { r: 4, rim: 0.85 });
  s += k.box(P, -0.1, 6, 0, 10.2, 0.35, 9, '#3a445c', { r: 2 });
  return s;
});

/* ------------------------------------------------------------------ 16. sequence pads */

export const signalfolge = scene('mp', { glow: '#2d3654' }, (k) => {
  const P = iso(200, 50, 45, 23);
  let s = k.shadow(208, 216, 176, 30, 0.8);
  s += k.box(P, -0.16, -0.16, -27, 3.32, 3.32, 26, '#2b3244', { r: 9, rim: 0.5 });
  const tones = [
    ['#2c6f58', '#3fb4e6', '#62406e'],
    ['#7a3a46', '#33456e', '#2c6f58'],
    ['#e6a532', '#62406e', '#7a3a46'],
  ];
  for (let sum = 0; sum <= 4; sum++) {
    for (let j = 0; j < 3; j++) {
      const i = sum - j;
      if (i < 0 || i > 2) continue;
      const c = tones[j][i];
      const on = c === '#3fb4e6' || c === '#e6a532';
      s += face([P(i + 0.06, j + 0.06), P(i + 0.94, j + 0.06), P(i + 0.94, j + 0.94), P(i + 0.06, j + 0.94)], '#0d111a', 9);
      if (on) s += k.spill(...P(i + 0.5, j + 0.5, 12), 66, 42, c, 0.5);
      s += k.box(P, i + 0.12, j + 0.12, 0, 0.76, 0.76, on ? 17 : 9, c, {
        r: 7,
        rim: on ? 0.9 : 0.3,
        top: on ? k.rad([[0, '#ffffff'], [0.45, lit(c, 0.45)], [1, c]], 0.45, 0.45, 0.6) : undefined,
      });
    }
  }
  // Status lamps on the front-left flank
  ['#53cf8f', '#eab238', '#56c2f0', '#3a445c', '#3a445c'].forEach((c, n) => {
    const [x, y] = P(0.25 + n * 0.22, 3.16, -13);
    s += `<circle cx="${num(x)}" cy="${num(y)}" r="3.2" fill="${c}" stroke="#05070a" stroke-width="1"/>`;
  });
  s += edge([P(3.16, 2.3, -13), P(3.16, 1.1, -13)], 0.85, 5, '#05070a');
  return s;
});

/* ------------------------------------------------------------------ 17. word grid */

export const wordAgents = scene('wa', { glow: '#2d3a58' }, (k) => {
  const P = iso(196, 42, 21, 11.2);
  const W = 1.86;
  const D = 1.3;
  let s = k.shadow(204, 208, 176, 30, 0.75);
  s += k.box(P, -0.35, -0.35, -13, 8.3, 6.2, 12, '#262f3d', { r: 6 });
  const tint = { '0,1': '#3fb4e6', '1,3': '#de4f58', '2,0': '#de4f58', '3,1': '#2b303c' };
  const picked = [2, 2];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const up = i === picked[0] && j === picked[1];
      const c = up ? '#3fb4e6' : tint[`${i},${j}`] || '#d8cfba';
      const z = up ? 15 : 0;
      const x = i * 2;
      const y = j * 1.42;
      if (up) s += poly([P(x, y, 0.5), P(x + W, y, 0.5), P(x + W, y + D, 0.5), P(x, y + D, 0.5)], '#000000', ' opacity="0.45"');
      s += k.box(P, x, y, z, W, D, 8, c, { r: 3 });
      // A word on each card, drawn as a bar lying on the face
      s += poly([P(x + 0.4, y + 0.5, z + 8), P(x + 1.46, y + 0.5, z + 8), P(x + 1.46, y + 0.8, z + 8), P(x + 0.4, y + 0.8, z + 8)], tint[`${i},${j}`] || up ? '#ffffff' : '#5b5446', ' opacity="0.55"');
    }
  }
  return s;
});

/* ------------------------------------------------------------------ 18. drawing and guessing */

export const scribble = scene('sc', { glow: '#2b3a4f' }, (k) => {
  let s = k.shadow(190, 214, 150, 18, 0.75);
  // Sketch pad with a ring binding
  s += k.slab(62, 40, 222, 162, 10, '#ece7da', { r: 8 });
  for (let x = 84; x <= 264; x += 30) s += `<rect x="${x}" y="30" width="7" height="22" rx="3.5" fill="#8e97ab"/><rect x="${x + 1.5}" y="31" width="2" height="12" rx="1" fill="#ffffff" opacity="0.6"/>`;
  // A half-finished drawing: house and sun
  s += `<g fill="none" stroke="#2b3b66" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"><path d="M96 170V122L134 92 172 122V170Z"/><path d="M122 170V142H146V170"/><path d="M180 170Q204 162 228 171"/></g>`;
  s += `<g fill="none" stroke="#e58a1f" stroke-width="5" stroke-linecap="round"><circle cx="222" cy="96" r="16"/><path d="M222 68V62M249 96H256M241 77L247 71M203 77L197 71"/></g>`;
  // Pencil, tip on the paper
  s += k.shadow(262, 180, 40, 7, 0.35);
  s += face([[244, 160], [308, 70], [326, 83], [262, 173]], '#e6a532', 2);
  s += face([[252, 166], [316, 76], [326, 83], [262, 173]], '#a8741c', 2);
  s += face([[244, 160], [262, 173], [228, 184]], '#e3c79c', 1);
  s += face([[234, 180], [238.5, 183], [228, 184]], '#2b3b66', 0.4);
  s += face([[308, 70], [315, 60], [333, 73], [326, 83]], '#c3cbd9', 2);
  s += face([[315, 60], [321, 52], [339, 65], [333, 73]], '#de4f58', 4);
  s += edge([[245, 160], [308, 71]], 0.55);
  return s;
});

/* ------------------------------------------------------------------ 19. category word race */

export const stadtLand = scene('sl', { glow: '#24405c' }, (k) => {
  let s = k.shadow(204, 214, 168, 20, 0.75);
  // Answer sheet: three columns, rows of filled entries
  s += k.slab(70, 46, 214, 156, 9, '#e9e4d8', { r: 8 });
  for (const [n, c] of ['#8272e6', '#38b97f', '#3fb4e6'].entries()) {
    const x = 82 + n * 66;
    s += face([[x, 58], [x + 58, 58], [x + 58, 76], [x, 76]], c, 4);
    for (let r = 0; r < 4; r++) {
      const y = 96 + r * 27;
      s += `<rect x="${x}" y="${y + 8}" width="58" height="1.5" fill="#3a4560" opacity="0.22"/>`;
      const len = [[44, 30, 38], [26, 46, 34], [40, 22, 48], [34, 0, 0]][r][n];
      if (len) s += `<rect x="${x + 4}" y="${y - 2}" width="${len}" height="6" rx="3" fill="#2b3b66" opacity="0.75"/>`;
    }
  }
  // Drawn letter tile
  s += k.shadow(318, 188, 46, 12, 0.6);
  s += k.slab(284, 116, 62, 68, 10, '#e6a532', { r: 10 });
  s += `<text x="315" y="166" text-anchor="middle" font-family="system-ui, sans-serif" font-size="46" font-weight="800" fill="#2a1c04">A</text>`;
  return s;
});

/* ------------------------------------------------------------------ 20. snake workshop */

export const snakeLab = scene('sn', { glow: '#1f4648' }, (k) => {
  const P = iso(200, 52, 19.6, 10.3);
  let s = k.shadow(208, 214, 182, 34, 0.75);
  s += k.box(P, -0.3, -0.3, -14, 8.6, 8.6, 13, '#262f3d', { r: 5 });
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      s += poly([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], (i + j) % 2 ? '#171d28' : '#202836');
    }
  }
  for (const [i, j] of [[1, 5], [1, 4], [1, 3], [2, 3], [3, 3], [3, 4], [3, 5], [4, 5]]) {
    s += k.box(P, i + 0.06, j + 0.06, 0, 0.9, 0.9, 15, '#35cdb8', { r: 3 });
  }
  s += k.box(P, 5.02, 5.02, 0, 0.98, 0.98, 19, '#7be4d4', { r: 4, rim: 0.7 });
  // Two linked portals, a crate on its target and a wall block: the modes that can be combined
  for (const [i, j, colour] of [[5, 1, '#8272e6'], [1, 7, '#e6a532']]) {
    const [x, y] = P(i + 0.5, j + 0.5, 2);
    s += k.spill(x, y - 6, 34, 26, colour, 0.45);
    s += `<ellipse cx="${num(x)}" cy="${num(y)}" rx="17" ry="9" fill="#0b0f16" stroke="${colour}" stroke-width="4"/>`;
    s += `<ellipse cx="${num(x)}" cy="${num(y + 1)}" rx="8" ry="4" fill="none" stroke="${lit(colour, 0.4)}" stroke-width="1.6"/>`;
  }
  s += k.box(P, 6.05, 4.05, 0, 0.9, 0.9, 20, '#a9824f', { r: 3 });
  s += k.box(P, 2.05, 0.05, 0, 0.9, 0.9, 17, '#566079', { r: 3 });
  const [ax, ay] = P(6.5, 6.5, 11);
  s += k.ball(ax, ay, 10, '#de4f58');
  return s;
});

export const covers = {
  kistenkampf,
  chessRoyal,
  rasterbau,
  stapelwerk,
  schlangenrevier,
  zellkampf,
  kartensturm,
  ludoClub,
  wuestensprint,
  gravityFlip,
  neonDrift,
  prismBreak,
  orbitGuard,
  hexSnake,
  cyberDuel,
  signalfolge,
  wordAgents,
  scribble,
  stadtLand,
  snakeLab,
};

export default covers;
