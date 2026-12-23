// Caption Clash: the drawing kit behind all picture templates. One look for everything: heavy ink contour, flat muted
// colour, one hard shadow side, halftone and paper grain. People are jointed figures (two-bone limbs), so a scene only
// says where hands and feet go. Every scene is drawn in 800 x 600 units.
export const W = 800;
export const H = 600;
export const INK = '#1b1420';
export const C = {
  ink: INK, dark: '#2d2433', night: '#262c47', plum: '#4b2c50', mauve: '#8d5f84', brick: '#8b3429', rust: '#c5482f', coral: '#e2725a',
  rose: '#d9a093', mustard: '#dda230', ochre: '#b5772a', wood: '#93603a', sand: '#d8bd92', cream: '#ecdcbf', paper: '#f6ecda',
  olive: '#8a8c49', moss: '#59683a', pine: '#2f4a3e', petrol: '#1f5560', teal: '#3f8783', sky: '#a3c0bf', steel: '#5b7590', grey: '#8f8890', stone: '#bdb2a8',
};
export const SKIN = ['#eebf98', '#d59a6c', '#a8683f', '#6e4430', '#f3d3b8'];

const TAU = Math.PI * 2;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixed = new Map();
/** Mix of two hex colours. */
export function mix(a, b, k) {
  const key = a + b + k;
  if (!mixed.has(key)) {
    const [x, y] = [rgb(a), rgb(b)];
    mixed.set(key, `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`);
  }
  return mixed.get(key);
}
const shadeOf = (c) => mix(c, '#23102f', 0.3);

let grainTile = null;
let dotTile = null;
function tiles() {
  if (grainTile) return;
  grainTile = document.createElement('canvas');
  grainTile.width = grainTile.height = 220;
  const g = grainTile.getContext('2d');
  const img = g.createImageData(220, 220);
  let s = 7;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = s % 100;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v < 50 ? 20 : 255;
    img.data[i + 3] = v % 50 < 12 ? 26 : 7;
  }
  g.putImageData(img, 0, 0);
  dotTile = document.createElement('canvas');
  dotTile.width = dotTile.height = 28;
  const d = dotTile.getContext('2d');
  d.fillStyle = INK;
  for (const [x, y] of [[7, 7], [21, 21]]) { d.beginPath(); d.arc(x, y, 5.2, 0, TAU); d.fill(); }
}

/** Elbow or knee between a and b; limbs stretch rather than come off. */
function joint(a, b, l1, l2, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const D = Math.hypot(dx, dy) || 1;
  const k = Math.max(1, D / ((l1 + l2) * 0.99));
  const p = l1 * k;
  const q = l2 * k;
  const A = Math.acos(Math.max(-1, Math.min(1, (p * p + D * D - q * q) / (2 * p * D))));
  const t = Math.atan2(dy, dx) + bend * A;
  return [a[0] + Math.cos(t) * p, a[1] + Math.sin(t) * p];
}

function capsule(path, [ax, ay], r1, [bx, by], r2) {
  const t = Math.atan2(by - ay, bx - ax);
  path.moveTo(ax + Math.cos(t + Math.PI / 2) * r1, ay + Math.sin(t + Math.PI / 2) * r1);
  path.arc(ax, ay, r1, t + Math.PI / 2, t - Math.PI / 2, false);
  path.arc(bx, by, r2, t - Math.PI / 2, t + Math.PI / 2, false);
  path.closePath();
}

const HEADS = {
  long: 'M-35,-20C-38,-68 38,-68 35,-20C37,12 33,32 23,48C14,62 -14,62 -23,48C-33,32 -37,12 -35,-20Z',
  square: 'M-37,-20C-40,-62 40,-62 37,-20L37,24C36,46 24,56 0,56C-24,56 -36,46 -37,24Z',
  round: 'M-42,-4C-44,-62 44,-62 42,-4C42,36 26,54 0,54C-26,54 -42,36 -42,-4Z',
  thin: 'M-31,-22C-34,-66 34,-66 31,-22C32,14 24,40 11,58C6,64 -6,64 -11,58C-24,40 -32,14 -31,-22Z',
  pear: 'M-29,-26C-31,-62 31,-62 29,-26C32,-6 47,8 45,28C42,52 24,58 0,58C-24,58 -42,52 -45,28C-47,8 -32,-6 -29,-26Z',
};

export function createKit(g) {
  tiles();
  let zoom = 1;
  const lw = (n) => n / zoom ** 0.55;
  const P = (p) => (p instanceof Path2D ? p : new Path2D(p));

  /* ---------- basics */

  /** Filled shape with contour and a hard shadow on its right/lower side. */
  function shape(p, color, { line = 5, shade = true, dx = -9, dy = -6, ink = INK } = {}) {
    const path = P(p);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (line) { g.strokeStyle = ink; g.lineWidth = lw(line) * 2; g.stroke(path); }
    if (!shade) { g.fillStyle = color; g.fill(path); return path; }
    g.fillStyle = shadeOf(color);
    g.fill(path);
    g.save();
    g.clip(path);
    g.translate(dx, dy);
    g.fillStyle = color;
    g.fill(path);
    g.restore();
    return path;
  }
  function line(p, width = 5, color = INK) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = color;
    g.lineWidth = lw(width);
    g.stroke(P(p));
  }
  function dots(p, alpha = 0.3, size = 1) {
    g.save();
    if (p) g.clip(P(p));
    g.globalAlpha *= alpha;
    g.scale(size, size);
    g.fillStyle = g.createPattern(dotTile, 'repeat');
    g.fillRect(-1200 / size, -1200 / size, 3200 / size, 3200 / size);
    g.restore();
  }
  function rect(x, y, w, h, color, o = {}) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, o.r ?? 3);
    return shape(p, color, o);
  }
  function ell(cx, cy, rx, ry, color, o = {}) {
    const p = new Path2D();
    p.ellipse(cx, cy, rx, ry, o.rot || 0, 0, TAU);
    return shape(p, color, o);
  }
  const poly = (pts, color, o) => shape(`M${pts.map((q) => q.join(',')).join('L')}Z`, color, o);
  function flat(p, color, alpha = 1) { g.save(); g.globalAlpha *= alpha; g.fillStyle = color; g.fill(P(p)); g.restore(); }
  function at(x, y, s, rot, fn, flip = false) {
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.scale(flip ? -s : s, s);
    const old = zoom;
    zoom *= s;
    fn();
    zoom = old;
    g.restore();
  }
  function clipped(p, fn) { g.save(); g.clip(P(p)); fn(); g.restore(); }

  /* ---------- rooms */

  /** Wall and floor with a pool of light and halftone falling off to the sides. */
  function room(wall, floor, y = 430, o = {}) {
    g.fillStyle = wall;
    g.fillRect(-50, -50, 900, 700);
    const lx = o.light ?? 330;
    flat(`M${lx - 330},-50L${lx + 330},-50L${lx + 480},${y}L${lx - 480},${y}Z`, mix(wall, C.paper, 0.13));
    if (floor) {
      g.fillStyle = floor;
      g.fillRect(-50, y, 900, 700 - y);
      flat(`M${lx - 480},${y}L${lx + 480},${y}L${lx + 560},650L${lx - 560},650Z`, mix(floor, C.paper, 0.1));
      line(`M-50,${y}H850`, 5);
    }
    g.save();
    const fade = (x0, x1) => {
      for (let i = 0; i < 5; i++) dots(`M${x0},-50H${x0 + ((x1 - x0) * (5 - i)) / 5}V650H${x0}Z`, 0.07);
    };
    fade(850, 560);
    fade(-50, 130);
    g.restore();
  }
  function sky(color, ground, y = 440) {
    g.fillStyle = color;
    g.fillRect(-50, -50, 900, 700);
    flat(`M-50,${y - 150}H850V${y}H-50Z`, mix(color, C.paper, 0.16));
    flat(`M-50,${y - 70}H850V${y}H-50Z`, mix(color, C.paper, 0.3));
    for (let i = 0; i < 4; i++) dots(`M-50,-50H850V${60 + i * 45}H-50Z`, 0.07);
    if (ground) {
      g.fillStyle = ground;
      g.fillRect(-50, y, 900, 700 - y);
      line(`M-50,${y}H850`, 5);
    }
  }
  /** Paper grain and a dark edge over the finished scene. */
  function finish() {
    g.save();
    g.fillStyle = g.createPattern(grainTile, 'repeat');
    g.fillRect(-50, -50, 900, 700);
    const v = g.createRadialGradient(W / 2, H * 0.46, 260, W / 2, H * 0.5, 560);
    v.addColorStop(0, 'rgba(27,16,34,0)');
    v.addColorStop(1, 'rgba(27,16,34,.42)');
    g.fillStyle = v;
    g.fillRect(-50, -50, 900, 700);
    g.restore();
  }

  /* ---------- faces */

  /** One eye. kind: open wide half dead shut happy squint; look in -1..1. */
  function eye(x, y, kind, { px = 0, py = 0, s = 1, skin = SKIN[0], white = C.paper } = {}) {
    at(x, y, s, 0, () => {
      if (kind === 'shut') return line('M-11,1Q0,8 11,1', 5);
      if (kind === 'happy') return line('M-11,4Q0,-8 11,4', 5.5);
      if (kind === 'squint') { line('M-12,-2Q0,-6 12,-1', 5); line('M-9,5Q0,7 9,4', 3); g.fillStyle = INK; g.beginPath(); g.ellipse(px * 5, 0, 4.4, 3.4, 0, 0, TAU); g.fill(); return undefined; }
      const wide = kind === 'wide';
      const rx = wide ? 13.5 : 12;
      const ry = wide ? 14.5 : 9.5;
      const e = new Path2D();
      e.ellipse(0, 0, rx, ry, 0, 0, TAU);
      g.fillStyle = white;
      g.fill(e);
      g.strokeStyle = INK;
      g.lineWidth = lw(3.4);
      g.stroke(e);
      const lid = { half: 0.42, dead: 0.56 }[kind] || 0;
      clipped(e, () => {
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(px * (rx - 4), py * (ry - 4) + lid * 6, wide ? 3.6 : 5.2, wide ? 3.6 : 5.6, 0, 0, TAU);
        g.fill();
        if (lid) {
          g.fillStyle = shadeOf(skin);
          g.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * 2 * lid + 2);
          line(`M${-rx - 2},${-ry + ry * 2 * lid}H${rx + 2}`, 5);
        }
      });
      if (lid) line(e, 3.4);
      else line(`M${-rx},-2Q0,${-ry * 1.9} ${rx},-2`, wide ? 3.4 : 5.4);
      return undefined;
    });
  }

  const MOUTHS = {
    flat: () => line('M-14,0H14', 5),
    frown: () => line('M-14,5Q0,-7 14,5', 5),
    smile: () => line('M-15,-3Q0,10 15,-3', 5),
    smirk: () => line('M-12,3Q4,6 16,-6', 5),
    wavy: () => line('M-16,1Q-11,-6 -6,1T4,1T16,0', 5),
    pout: () => { line('M-7,-2Q0,-6 7,-2', 5); line('M-5,6H5', 3.5); },
    o: () => shape('M0,-8C9,-8 9,12 0,12C-9,12 -9,-8 0,-8Z', '#5c1a22', { line: 3, shade: false }),
    talk: () => shape('M-14,-5Q0,-9 14,-5Q12,13 0,13Q-12,13 -14,-5Z', '#5c1a22', { line: 3, shade: false }),
    grin: () => { const p = shape('M-19,-7Q0,-1 19,-7Q16,14 0,14Q-16,14 -19,-7Z', C.paper, { line: 3.2, shade: false }); clipped(p, () => line('M-20,3Q0,8 20,3', 2.2)); },
    teeth: () => { const p = shape('M-18,-7H18Q21,0 18,9H-18Q-21,0 -18,-7Z', C.paper, { line: 3.2, shade: false }); clipped(p, () => line('M-20,1H20M-9,-8V10M0,-8V10M9,-8V10', 2.2)); },
    scream: () => { const p = shape('M-15,-10Q0,-18 15,-10Q21,26 0,28Q-21,26 -15,-10Z', '#4d141d', { line: 3.4, shade: false }); clipped(p, () => { flat('M-22,-20H22V-6H-22Z', C.paper); flat('M-14,30Q0,8 14,30Z', C.coral); }); },
    sneer: () => { line('M-15,4Q-2,-3 14,-7', 5); line('M15,-12Q19,-7 16,-1', 3); },
  };

  const HAIR = {
    bald: { front: (c) => { shape('M-37,-16C-45,-16 -44,12 -36,10C-33,2 -34,-8 -37,-16Z', c, { line: 3.5 }); shape('M37,-16C45,-16 44,12 36,10C33,2 34,-8 37,-16Z', c, { line: 3.5 }); } },
    none: {},
    short: { front: (c) => shape('M-39,-10C-46,-54 -24,-74 4,-72C34,-72 46,-46 39,-10L33,-18C34,-34 28,-42 14,-42C-4,-40 -20,-44 -28,-36C-33,-30 -33,-20 -34,-12Z', c) },
    side: { front: (c) => shape('M-39,-8C-46,-40 -36,-66 -14,-70C-4,-82 34,-78 41,-50C44,-34 42,-20 38,-8L33,-18C34,-34 30,-42 20,-44C2,-38 -14,-42 -20,-54C-22,-40 -32,-34 -34,-12Z', c) },
    quiff: { front: (c) => shape('M-38,-10C-44,-40 -40,-58 -28,-64C-30,-86 6,-98 32,-82C50,-72 44,-34 38,-10L33,-20C34,-36 28,-46 12,-46C-8,-46 -24,-44 -29,-36C-33,-28 -33,-20 -34,-12Z', c) },
    spiky: { front: (c) => shape('M-39,-8L-48,-34L-38,-38L-42,-62L-24,-58L-18,-82L-2,-64L14,-86L20,-64L42,-70L36,-46L50,-36L39,-8L33,-20C32,-36 20,-44 0,-43C-20,-44 -32,-34 -34,-14Z', c) },
    bob: { back: (c) => shape('M-46,34C-58,-20 -50,-74 0,-76C50,-74 58,-20 46,34C40,44 26,40 20,30L-20,30C-26,40 -40,44 -46,34Z', c), front: (c) => shape('M-41,8C-50,-44 -28,-76 2,-74C34,-74 48,-40 41,8L32,-6C35,-22 32,-30 26,-34C4,-28 -14,-32 -24,-40C-32,-30 -34,-18 -33,-4Z', c) },
    long: { back: (c) => shape('M-44,92C-62,20 -58,-74 0,-76C58,-74 62,20 44,92C30,98 18,90 14,60L-14,60C-18,90 -30,98 -44,92Z', c), front: (c) => shape('M-40,12C-50,-44 -30,-76 2,-74C34,-74 48,-40 40,12L33,-4C35,-26 22,-46 0,-52C-20,-46 -34,-26 -33,-4Z', c) },
    bun: { back: (c) => shape('M-20,-74C-28,-108 28,-108 20,-74Z', c), front: (c) => shape('M-39,-6C-46,-50 -26,-76 0,-76C26,-76 46,-50 39,-6L34,-16C34,-36 18,-52 0,-54C-18,-52 -34,-36 -34,-16Z', c) },
    pony: { back: (c) => shape('M10,-70C52,-92 74,-50 62,-8C58,14 66,24 72,34C48,38 38,18 40,-6C42,-32 36,-48 10,-52Z', c), front: (c) => shape('M-39,-6C-46,-50 -26,-76 0,-76C26,-76 46,-50 39,-6L34,-16C34,-36 24,-48 8,-50C-10,-48 -34,-36 -34,-14Z', c) },
    curls: { back: (c) => { const p = new Path2D(); for (const [x, y, r] of [[-40, -4, 20], [-44, -32, 22], [-28, -58, 23], [0, -68, 24], [28, -58, 23], [44, -32, 22], [40, -4, 20], [-42, 20, 17], [42, 20, 17]]) { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } shape(p, c); }, front: (c) => { const p = new Path2D(); for (const [x, y, r] of [[-30, -38, 14], [-12, -48, 15], [10, -48, 15], [29, -38, 14]]) { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } shape(p, c, { line: 3.4 }); } },
    afro: { back: (c) => shape('M0,-98C52,-98 78,-58 66,-14C60,14 -60,14 -66,-14C-78,-58 -52,-98 0,-98Z', c), front: (c) => shape('M-36,-22C-42,-56 -22,-66 0,-66C22,-66 42,-56 36,-22C28,-40 14,-44 0,-44C-14,-44 -28,-40 -36,-22Z', c, { line: 0, shade: false }) },
    beanie: { front: (c) => { shape('M-41,-28C-48,-92 48,-92 41,-28Z', c); rectR(-45, -40, 90, 20, 9, mix(c, C.paper, 0.18)); } },
    cap: { front: (c) => { shape('M-40,-24C-46,-82 46,-82 40,-24Z', c); shape('M-42,-30C-10,-42 30,-40 74,-22C70,-12 34,-18 -40,-18Z', mix(c, INK, 0.25)); } },
    hood: { back: (c) => shape('M-60,60C-74,-30 -52,-92 0,-94C52,-92 74,-30 60,60Z', c), front: (c) => { const p = new Path2D('M-54,62C-66,-30 -48,-86 0,-88C48,-86 66,-30 54,62L30,58C44,10 40,-48 0,-52C-40,-48 -44,10 -30,58Z'); shape(p, c); } },
  };
  function rectR(x, y, w, h, r, color, o = {}) { return rect(x, y, w, h, color, { ...o, r }); }

  /**
   * A head at 0,0 (about 115 units high). look -1..1 turns it, tilt leans it.
   * eyes, brow (-1 angry … 1 worried), raise, mouth, plus extras: bags sweat tear blush stubble beard tash glasses shades …
   */
  function head(o = {}) {
    const { form = 'long', skin = SKIN[0], hair = 'short', hairC = C.dark, look = 0, down = 0, eyes = 'open', brow = 0, raise = 0, mouth = 'flat', px = look * 0.6, py = 0, nose = 'long', tilt = 0 } = o;
    at(o.x || 0, o.y || 0, o.s || 1, tilt, () => {
      const sx = look * 13;
      const sy = down * 10;
      const wide = { round: 40, square: 36, pear: 32, thin: 30, long: 34 }[form];
      HAIR[hair].back?.(hairC);
      for (const side of [-1, 1]) if (side * look < 0.75) ell(side * (wide + 2) - sx * 0.35, 2 + sy * 0.4, 9, 14, skin, { line: 4 });
      const skull = shape(HEADS[form], skin, { line: 5, dx: -10, dy: -5 });
      clipped(skull, () => {
        if (o.stubble) dots('M-50,20Q0,2 50,20V70H-50Z', 0.5, 0.34);
        if (o.blush) { dots(`M${-34 + sx},8h22v18h-22Z`, 0.45, 0.4); dots(`M${12 + sx},8h22v18h-22Z`, 0.45, 0.4); }
        if (o.green) { g.fillStyle = 'rgba(110,130,40,.35)'; g.fillRect(-60, -70, 120, 140); }
        if (o.mask) shape('M-60,14Q0,-6 60,14V80H-60Z', C.sky, { line: 4 });
      });
      at(sx, sy, 1, 0, () => {
        const [el, er] = Array.isArray(eyes) ? eyes : [eyes, eyes];
        const gap = form === 'thin' ? 15 : 17;
        const ey = -8;
        if (o.shades) {
          shape('M-36,-19H-3V-6C-4,8 -30,8 -34,-6ZM3,-19H36L34,-6C30,8 4,8 3,-6Z', INK, { line: 3, shade: false });
          line('M-40,-17H40', 5);
          line('M-26,-13L-18,-3M12,-13L20,-3', 3, C.grey);
        } else if (o.cucumber) {
          for (const s of [-1, 1]) { ell(s * gap, ey, 14, 13, C.olive, { line: 4 }); ell(s * gap, ey, 10, 9, '#d5dca0', { line: 0, shade: false }); }
        } else {
          eye(-gap, ey, el, { px, py, skin });
          eye(gap, ey, er, { px, py, skin });
          if (o.bags) { line(`M${-gap - 10},${ey + 14}Q${-gap},${ey + 20} ${-gap + 9},${ey + 14}`, 3); line(`M${gap - 9},${ey + 14}Q${gap},${ey + 20} ${gap + 10},${ey + 14}`, 3); }
        }
        if (o.glasses) { g.save(); g.fillStyle = 'rgba(246,236,218,.18)'; for (const s of [-1, 1]) { const p = new Path2D(); p.roundRect(s * gap - 16, ey - 13, 32, 27, 8); g.fill(p); line(p, 4.2); } line(`M${-gap + 16},${ey - 1}H${gap - 16}M${gap + 16},${ey - 3}L${wide + 2 - sx},${ey - 6}M${-gap - 16},${ey - 3}L${-wide - 2 - sx},${ey - 6}`, 4); g.restore(); }
        if (!o.nobrow && !o.shades && !o.cucumber) {
          const by = ey - 18 - raise * 7;
          const b = brow * 7;
          const [r1, r2] = o.arch ? [-o.arch * 6, o.arch * 6] : [0, 0];
          const bc = hair === 'bald' || hair === 'none' ? INK : mix(hairC, INK, 0.45);
          line(`M${-gap - 13},${by + b + r1}Q${-gap - 2},${by - 5 + r1} ${-gap + 11},${by - b + r1}`, 7, bc);
          line(`M${gap - 11},${by - b + r2}Q${gap + 2},${by - 5 + r2} ${gap + 13},${by + b + r2}`, 7, bc);
        }
        const d = look < 0 ? -1 : 1;
        if (nose === 'long') line(`M${d * 2},-10C${d * 5},4 ${d * 15},14 ${d * 11},19Q${d * 4},24 ${-d * 5},19`, 4.4);
        else if (nose === 'round') { shape(`M${-d * 6},14C${-d * 10},2 ${d * 2},2 ${d * 3},-4C${d * 16},4 ${d * 18},22 ${d * 4},22C${-d * 3},23 ${-d * 8},20 ${-d * 6},14Z`, mix(skin, C.rust, 0.2), { line: 3.6, dx: -4, dy: -3 }); }
        else if (nose === 'hook') shape(`M${-d * 3},-10C${d * 12},-8 ${d * 24},12 ${d * 18},24C${d * 10},22 ${-d * 2},24 ${-d * 7},18`, skin, { line: 3.6, dx: -5, dy: -3 });
        else line(`M${d * 4},8Q${d * 10},16 0,17`, 4);
        if (!o.mask) at(o.mx || 0, 34 + (o.my || 0), o.ms || 1, 0, () => MOUTHS[mouth]());
        if (o.tash) shape('M-22,31C-20,20 -6,20 0,24C6,20 20,20 22,31C12,33 6,31 0,29C-6,31 -12,33 -22,31Z', hairC, { line: 3 });
      });
      if (o.beard) {
        const p = new Path2D('M-38,-6C-42,40 -30,74 0,78C30,74 42,40 38,-6C34,10 24,20 14,20C4,15 -4,15 -14,20C-24,20 -34,10 -38,-6Z');
        shape(p, hairC, { line: 4 });
        at(sx, sy + 34, 0.8, 0, () => { if (mouth === 'flat' || mouth === 'frown' || mouth === 'smile') line(mouth === 'smile' ? 'M-13,-2Q0,8 13,-2' : 'M-13,1H13', 4.5, C.paper); else MOUTHS[mouth](); });
      }
      HAIR[hair].front?.(hairC);
      if (o.sweat) for (const [x, y, s] of [[-46, -34, 1], [48, -20, 1.25], [44, -52, 0.8]].slice(0, o.sweat === true ? 3 : o.sweat)) drop(x, y, s);
      if (o.tear) { drop(sx - 18, 14, 0.9); drop(sx + 20, 22, 0.8); }
      if (o.vein) at(28, -52, 1, 0.3, () => line('M-8,-3Q-2,-2 -3,-9M8,-3Q2,-2 3,-9M-8,3Q-2,2 -3,9M8,3Q2,2 3,9', 4, C.rust));
      if (o.hat === 'party') { shape('M-26,-62L4,-128L26,-60Q0,-72 -26,-62Z', C.rust); line('M-16,-80L14,-92M-8,-98L20,-78', 5, C.mustard); ell(4, -128, 9, 9, C.mustard, { line: 4 }); }
      if (o.hat === 'crown') shape('M-34,-56L-40,-98L-18,-78L0,-106L18,-78L40,-98L34,-56Q0,-68 -34,-56Z', C.mustard);
      if (o.hat === 'nightcap') { shape('M-40,-34C-40,-92 40,-96 58,-20C44,-40 20,-44 -40,-34Z', C.steel); ell(60, -12, 11, 11, C.paper, { line: 4 }); }
      if (o.hat === 'helmet') { shape('M-44,-22C-52,-92 52,-92 44,-22Q0,-36 -44,-22Z', o.hatC || C.mustard); line('M-20,-72Q-26,-50 -24,-32M20,-72Q26,-50 24,-32', 4); }
      if (o.hat === 'chef') { shape('M-34,-50V-78C-62,-84 -48,-122 -22,-112C-12,-132 20,-130 24,-112C52,-118 60,-84 34,-78V-50Q0,-60 -34,-50Z', C.paper); }
      if (o.hat === 'band') shape('M-39,-30Q0,-46 39,-30V-44Q0,-60 -39,-44Z', o.hatC || C.rust, { line: 4 });
      if (o.hat === 'flat') { shape('M-42,-30C-50,-74 20,-86 40,-52C62,-48 66,-34 60,-26Z', o.hatC || C.steel); }
      if (o.headset) { line('M-42,-8C-52,-88 52,-88 42,-8', 9, INK); ell(-42, 2, 10, 16, C.steel, { line: 4 }); line('M-42,16Q-36,42 -12,44', 5); ell(-10, 44, 6, 5, INK, { line: 2 }); }
      o.extra?.();
    });
  }

  function drop(x, y, s = 1) { at(x, y, s, 0, () => shape('M0,-11C5,-3 8,1 8,6A8,8 0 0 1 -8,6C-8,1 -5,-3 0,-11Z', C.sky, { line: 3, shade: false })); }

  /* ---------- people */

  function hand([x, y], ang, kind, skin) {
    if (kind === 'none') return;
    at(x, y, 1, ang, () => {
      const p = new Path2D();
      p.arc(5, 0, 13, 0, TAU);
      const finger = (a, b, r = 5) => capsule(p, a, r, b, r);
      if (kind === 'open') { finger([10, -9], [29, -17]); finger([12, -3], [35, -6]); finger([12, 4], [34, 6]); finger([10, 9], [28, 16]); finger([2, -9], [6, -25]); } else if (kind === 'point') { finger([12, -5], [38, -7], 5.4); finger([2, 7], [14, 13], 4.6); } else if (kind === 'flat') { capsule(p, [6, -2], 10, [30, -1], 6); finger([2, -8], [16, -17]); } else if (kind === 'grip') { finger([10, -8], [16, 6], 5.5); }
      shape(p, skin, { line: 4.4, dx: -4, dy: -4 });
      if (kind === 'fist' || kind === 'grip') line('M9,-7Q16,-6 15,0M9,1Q16,2 14,7', 2.6);
    });
    if (kind === 'thumb') { const p = new Path2D(); capsule(p, [x, y - 4], 6, [x + 1, y - 30], 5.4); shape(p, skin, { line: 4.4, dx: -4, dy: -4 }); line(`M${x + 2},${y - 2}q12,2 10,8m-10,2q10,1 8,7`, 2.6); }
  }

  function limb(a, b, l1, l2, bend, radii, colors) {
    const j = joint(a, b, l1, l2, bend);
    const up = new Path2D();
    capsule(up, a, radii[0], j, radii[1]);
    const lo = new Path2D();
    capsule(lo, j, radii[1], b, radii[2]);
    if (colors[0] === colors[1]) { up.addPath(lo); shape(up, colors[0], { line: 5, dx: -6, dy: -5 }); } else { shape(lo, colors[1], { line: 5, dx: -6, dy: -5 }); shape(up, colors[0], { line: 5, dx: -6, dy: -5 }); }
    return { j, ang: Math.atan2(b[1] - j[1], b[0] - j[0]) };
  }

  /**
   * A person. Origin is the hip, a standing figure reaches from about -255 to +190.
   * armL/armR: [x, y, bend] hand target (left and right as seen), handL/handR kind; legL/legR: [x, y, bend] or legs:false.
   * back: 'L' | 'R' | 'LR' puts arms behind the body. wear: tee shirt suit hoodie robe tank dress stripe vest none
   */
  function person(o) {
    const { wear = 'tee', top = C.petrol, pants = C.dark, skin = SKIN[0], lean = 0, shoe = INK, back = '', belly = 0, face = {} } = o;
    const T = o.torso ?? 128;
    const Wd = o.wide ?? 40;
    at(o.x || 0, o.y || 0, o.s || 1, o.rot || 0, () => {
      const [c, s] = [Math.cos(lean), Math.sin(lean)];
      const tr = (x, y) => [x * c - y * s, x * s + y * c];
      const shL = tr(-Wd + 6, -T + 14);
      const shR = tr(Wd - 6, -T + 14);
      const long = !['tee', 'tank', 'none'].includes(wear);
      const sleeve = wear === 'tank' || wear === 'none' ? [skin, skin] : [top, long ? top : skin];
      const fat = o.muscle ? [25, 20, 14] : [17, 14, 11];
      const arm = (side) => {
        const def = side === 'L' ? [-58, 24] : [58, 24];
        const tg = o[`arm${side}`] === undefined ? def : o[`arm${side}`];
        if (!tg) return;
        const from = side === 'L' ? shL : shR;
        // Without a wish the elbow points down and outwards.
        const pull = (b) => { const q = joint(from, tg, 74, 72, b); return q[1] * 0.7 + (side === 'L' ? -q[0] : q[0]); };
        const { ang } = limb(from, tg, 74, 72, tg[2] ?? (pull(1) > pull(-1) ? 1 : -1), fat, sleeve);
        const kind = o[`hand${side}`] || 'fist';
        o[`hold${side}`]?.(tg[0], tg[1], ang);
        hand([tg[0], tg[1]], o[`ang${side}`] ?? ang, kind, skin);
        o[`over${side}`]?.(tg[0], tg[1], ang);
      };
      if (back.includes('L')) arm('L');
      if (back.includes('R')) arm('R');
      if (o.legs !== false) {
        for (const side of ['L', 'R']) {
          const sg = side === 'L' ? -1 : 1;
          const tg = o[`leg${side}`] || [sg * 25, 180, -sg];
          const shorts = o.shorts ? [pants, skin] : [pants, pants];
          limb([sg * 17, -4], tg, 94, 92, tg[2] ?? -sg, [22, 17, 13], shorts);
          const fa = tg[3] ?? 0;
          at(tg[0], tg[1], 1, fa, () => {
            const d = tg[4] ?? sg;
            if (o.barefoot) shape(`M${-d * 13},-8C${-d * 16},14 ${-d * 10},17 0,17H${d * 30}C${d * 40},14 ${d * 26},2 ${d * 12},-6Z`, skin, { line: 4.6, dx: -4 });
            else shape(`M${-d * 14},-9C${-d * 18},12 ${-d * 14},17 ${-d * 4},17H${d * 34}C${d * 42},8 ${d * 24},0 ${d * 13},-8Z`, shoe, { line: 4.6, dx: -4 });
          });
        }
      }
      at(0, 0, 1, lean, () => {
        const b = belly;
        const w = Wd;
        const body = wear === 'dress' || wear === 'robe'
          ? `M${-w},${-T + 16}Q${-w + 4},${-T - 4} -14,${-T - 6}H14Q${w - 4},${-T - 4} ${w},${-T + 16}L${36 + b},0L${52 + b},${o.hem ?? 84}H${-52 - b}L${-36 - b},0Z`
          : `M${-w},${-T + 16}Q${-w + 4},${-T - 4} -14,${-T - 6}H14Q${w - 4},${-T - 4} ${w},${-T + 16}C${w + b * 0.5},${-T + 50} ${36 + b * 1.5},-50 ${35 + b},10Q0,20 ${-35 - b},10C${-36 - b * 1.5},-50 ${-w - b * 0.5},${-T + 50} ${-w},${-T + 16}Z`;
        // neck
        shape(`M-13,${-T - 34}H13V${-T + 4}Q0,${-T + 14} -13,${-T + 4}Z`, skin, { line: 4.6 });
        const p = shape(body, wear === 'none' ? skin : top, { line: 5, dx: -13, dy: -3 });
        clipped(p, () => {
          if (wear === 'stripe') for (let y = -T; y < 20; y += 26) line(`M-80,${y + 12}Q0,${y + 20} 80,${y + 12}`, 9, o.accent || C.paper);
          if (wear === 'dress' && o.accent) for (let y = -T; y < 90; y += 30) for (let x = -60; x < 70; x += 30) { g.fillStyle = o.accent; g.beginPath(); g.arc(x + (y % 60 ? 15 : 0), y, 5, 0, TAU); g.fill(); }
          if (wear === 'hawaii') for (const [x, y, r] of [[-26, -100, 10], [20, -84, 12], [-10, -56, 11], [28, -34, 10], [-30, -20, 12], [6, -4, 10]]) { for (let i = 0; i < 5; i++) { g.fillStyle = o.accent || C.mustard; g.beginPath(); g.arc(x + Math.cos(i * 1.257) * r * 0.7, y + Math.sin(i * 1.257) * r * 0.7, r * 0.5, 0, TAU); g.fill(); } }
        });
        if (wear === 'tee' || wear === 'stripe') line(`M-15,${-T - 4}Q0,${-T + 14} 15,${-T - 4}`, 4.4);
        if (wear === 'tank') clipped(p, () => { flat(`M${-w - 6},${-T - 10}H-24V${-T + 24}Q${-w + 6},${-T + 34} ${-w - 6},${-T + 50}Z`, skin); flat(`M${w + 6},${-T - 10}H24V${-T + 24}Q${w - 6},${-T + 34} ${w + 6},${-T + 50}Z`, skin); line(`M-24,${-T - 2}V${-T + 18}Q${-w + 8},${-T + 34} ${-w + 1},${-T + 46}M24,${-T - 2}V${-T + 18}Q${w - 8},${-T + 34} ${w - 1},${-T + 46}M-22,${-T}Q0,${-T + 34} 22,${-T}`, 4); });
        if (wear === 'none') line(`M-22,${-T + 40}q10,7 20,0m6,0q10,7 20,0M0,-26v5`, 3.4);
        if (['shirt', 'suit', 'vest'].includes(wear)) {
          if (wear !== 'shirt') { shape(`M-15,${-T - 6}H15L4,${-46}H-4Z`, C.paper, { line: 3.4, shade: false }); }
          if (o.tie !== false) shape(`M-6,${-T + 2}H6L4,${-T + 14}L10,${wear === 'shirt' ? -34 : -58}L0,${wear === 'shirt' ? -22 : -46}L-10,${wear === 'shirt' ? -34 : -58}L-4,${-T + 14}Z`, o.tieC || C.rust, { line: 3.2, dx: -4, dy: -2 });
          else line(`M0,${-T + 8}V4`, 3);
          if (wear === 'suit') { shape(`M-15,${-T - 7}L-30,${-T + 4}L-22,${-T + 32}L-28,${-T + 38}L-3,-42V-52Z`, top, { line: 3.4, dx: -4 }); shape(`M15,${-T - 7}L30,${-T + 4}L22,${-T + 32}L28,${-T + 38}L3,-42V-52Z`, top, { line: 3.4, dx: -4 }); line('M0,-42V12', 3.4); g.fillStyle = INK; for (const y of [-28, -8]) { g.beginPath(); g.arc(-7, y, 3, 0, TAU); g.fill(); } } else { shape(`M-15,${-T - 8}L-24,${-T + 8}L-5,${-T + 14}L0,${-T + 2}Z`, wear === 'shirt' ? top : C.paper, { line: 3.2, shade: false }); shape(`M15,${-T - 8}L24,${-T + 8}L5,${-T + 14}L0,${-T + 2}Z`, wear === 'shirt' ? top : C.paper, { line: 3.2, shade: false }); }
        }
        if (wear === 'hoodie') { shape(`M-30,${-T + 2}Q0,${-T + 28} 30,${-T + 2}Q24,${-T - 14} 0,${-T - 10}Q-24,${-T - 14} -30,${-T + 2}Z`, mix(top, INK, 0.2), { line: 4 }); line(`M-9,${-T + 16}v26M9,${-T + 16}v22`, 3.6, C.paper); line('M-24,-8L-16,-42H16L24,-8', 3.6); }
        if (wear === 'robe') { shape(`M-14,${-T - 8}L-28,${-T + 2}L-4,-30L8,-30Z`, mix(top, C.paper, 0.3), { line: 3.6 }); shape(`M14,${-T - 8}L28,${-T + 2}L6,-22L-6,-34Z`, mix(top, C.paper, 0.3), { line: 3.6 }); shape(`M${-38 - b},-26H${38 + b}V-12H${-38 - b}Z`, mix(top, INK, 0.35), { line: 3.6 }); line(`M4,-12L12,30M2,-12L-6,24`, 6, mix(top, INK, 0.35)); }
        o.torsoExtra?.();
      });
      if (!o.headBack) { const [hx, hy] = tr(o.hx || 0, -T - 72 + (o.hy || 0)); head({ skin, ...face, x: hx, y: hy, tilt: (face.tilt || 0) + lean * 0.5 }); }
      if (!back.includes('L')) arm('L');
      if (!back.includes('R')) arm('R');
      o.after?.();
    }, o.flip);
  }

  return { g, shape, line, dots, rect, ell, poly, flat, at, clipped, room, sky, finish, eye, head, person, hand, drop, limb, mouth: (n, x, y, s = 1, r = 0) => at(x, y, s, r, () => MOUTHS[n]()) };
}
