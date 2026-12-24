// Picture of Sandline on a 2D canvas: dunes in cut paper planes, black rock against the glow, one runner with a blue cloth.
import { KINDS, placeOf, RUN } from './sim.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const noise = (i, n) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };

// Times of day. sky from top to horizon, dunes from far to near as [light side, shadow side], ink: rock and runner.
const TIMES = [
  { name: 'dusk', sky: ['#24101d', '#6f2526', '#e9793c'], haze: '#f0914c', far: ['#a8492f', '#7c3029'], mid: ['#7d3027', '#541f22'], near: ['#57211f', '#391519'], sand: ['#8d3c27', '#210c10'], line: '#f5a765', ink: '#17080c', face: '#5c2320', rim: '#ffb56e', disc: '#ffd9a0', sun: 0.2, moon: -0.5, stars: 0.12 },
  { name: 'night', sky: ['#0a0813', '#221a33', '#6d4860'], haze: '#8a5f70', far: ['#4f3549', '#38263a'], mid: ['#3a2738', '#281a2b'], near: ['#2a1b2b', '#1b111e'], sand: ['#4b3240', '#0d0810'], line: '#b48b95', ink: '#08050b', face: '#38263a', rim: '#e3c3bd', disc: '#f6e6d2', sun: -0.6, moon: 0.72, stars: 1 },
  { name: 'dawn', sky: ['#2c1c33', '#83404a', '#f2a06f'], haze: '#f3ab80', far: ['#ae6456', '#81464a'], mid: ['#85444a', '#5b2d38'], near: ['#5f2e36', '#401e29'], sand: ['#96523f', '#28121a'], line: '#ffc79a', ink: '#1b0c13', face: '#6b3437', rim: '#ffd0a4', disc: '#ffe6c0', sun: 0.24, moon: -0.3, stars: 0.2 },
  { name: 'day', sky: ['#4a1f1c', '#a9502a', '#f0ab5c'], haze: '#f2b469', far: ['#c97a42', '#9d5433'], mid: ['#a15731', '#743726'], near: ['#74371f', '#50231a'], sand: ['#b1642f', '#33150f'], line: '#ffd491', ink: '#1f0d0a', face: '#743a22', rim: '#ffdc9c', disc: '#fff0c8', sun: 0.72, moon: -0.6, stars: 0 },
].map((t) => {
  const deep = (v) => (Array.isArray(v) ? v.map((c) => rgb(c)) : typeof v === 'string' && v[0] === '#' ? rgb(v) : v);
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, deep(v)]));
});
const LEG = 620; // metres per time of day
const mixed = {};
function mixTimes(x) {
  const p = (Math.max(0, x) / LEG) % 4;
  const i = Math.floor(p);
  // half of the way it stays, then it changes
  const f = clamp((p - i - 0.45) / 0.55, 0, 1);
  const k = f * f * (3 - 2 * f);
  const a = TIMES[i];
  const b = TIMES[(i + 1) % 4];
  const mix = (u, v) => (Array.isArray(u) ? u.map((c, n) => mix(c, v[n])) : typeof u === 'number' ? lerp(u, v, k) : u);
  for (const key of Object.keys(a)) mixed[key] = mix(a[key], b[key]);
  return mixed;
}

/* ---- Rock and thorns, drawn in metres with y up: dark body, lit side, bright edge ---- */
const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); p.closePath(); return p; };
const line = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); return p; };
const spire = (x, w, h) => ({
  body: [[x, -0.06], [x + w * 0.1, h * 0.34], [x + w * 0.25, h * 0.62], [x + w * 0.36, h * 0.97], [x + w * 0.46, h], [x + w * 0.62, h * 0.86], [x + w * 0.7, h * 0.52], [x + w * 0.88, h * 0.26], [x + w, -0.06]],
  face: [[x + w * 0.46, h], [x + w * 0.62, h * 0.86], [x + w * 0.7, h * 0.52], [x + w * 0.88, h * 0.26], [x + w, -0.06], [x + w * 0.64, -0.06], [x + w * 0.52, h * 0.4], [x + w * 0.5, h * 0.7]],
  rim: [[x + w * 0.36, h * 0.97], [x + w * 0.46, h], [x + w * 0.62, h * 0.86], [x + w * 0.7, h * 0.52], [x + w * 0.88, h * 0.26], [x + w, -0.02]],
});
function thorns() {
  const body = [];
  const rim = [];
  const list = [[-1.2, 0.62], [-0.86, 0.8], [-0.52, 0.72], [-0.2, 0.92], [0.12, 0.8], [0.44, 0.9], [0.76, 0.72], [1.08, 0.74], [1.36, 0.5]];
  for (const [a, l] of list) {
    const x = 0.6 + a * 0.12;
    const tx = 0.6 + Math.sin(a) * l * 0.68;
    const ty = Math.cos(a * 0.92) * l;
    const mx = (x + tx) / 2 - Math.cos(a) * 0.02 + Math.sin(a) * 0.08;
    const my = ty * 0.42;
    body.push([[x - 0.09, -0.05], [mx - 0.05, my + 0.04], [tx, ty], [mx + 0.06, my - 0.03], [x + 0.09, -0.05]]);
    if (a > -0.4) rim.push([[tx, ty], [mx + 0.06, my - 0.03], [x + 0.09, 0]]);
  }
  return { body, face: [], rim };
}
const SHAPES = (() => {
  const wrap = (parts) => ({
    body: parts.flatMap((p) => (Array.isArray(p.body[0][0]) ? p.body : [p.body])).map(poly),
    face: parts.flatMap((p) => (p.face.length && Array.isArray(p.face[0][0]) ? p.face : p.face.length ? [p.face] : [])).map(poly),
    rim: parts.flatMap((p) => (Array.isArray(p.rim[0][0]) ? p.rim : [p.rim])).map(line),
  });
  const wall = {
    body: [[[0, -0.06], [0.05, 0.86], [0.62, 0.9], [0.64, 1.0], [1.32, 0.98], [1.36, 0.86], [2.02, 0.9], [2.05, 1.02], [2.5, 0.99], [2.54, 0.88], [2.84, 0.86], [2.9, -0.06]]],
    face: [[[2.54, 0.88], [2.84, 0.86], [2.9, -0.06], [2.52, -0.06]], [[0.66, 0.96], [1.3, 0.94], [1.3, 0.72], [0.66, 0.74]], [[2.07, 0.98], [2.46, 0.95], [2.46, 0.7], [2.07, 0.7]], [[0.1, 0.4], [0.86, 0.4], [0.86, 0.62], [0.1, 0.62]], [[1.4, 0.34], [2.1, 0.34], [2.1, 0.58], [1.4, 0.58]]],
    rim: [[[0.05, 0.86], [0.62, 0.9], [0.64, 1.0], [1.32, 0.98], [1.36, 0.86], [2.02, 0.9], [2.05, 1.02], [2.5, 0.99], [2.54, 0.88], [2.84, 0.86], [2.9, 0]]],
  };
  const boulder = {
    body: [[0.02, -0.06], [0.1, 0.42], [0.36, 0.74], [0.56, 1.06], [0.98, 1.1], [1.26, 0.8], [1.46, 0.62], [1.6, -0.06]],
    face: [[0.98, 1.1], [1.26, 0.8], [1.46, 0.62], [1.6, -0.06], [1.06, -0.06], [0.92, 0.5]],
    rim: [[0.56, 1.06], [0.98, 1.1], [1.26, 0.8], [1.46, 0.62], [1.59, 0]],
  };
  return {
    dorn: wrap([thorns()]),
    block: wrap([boulder]),
    nadel: wrap([spire(0, 0.95, 1.95)]),
    paar: wrap([spire(0.06, 0.8, 1.45), spire(0.92, 1.0, 1.98)]),
    mauer: wrap([wall]),
    kamm: wrap([spire(0.04, 1.0, 0.92), spire(1.72, 0.86, 0.86), spire(0.78, 1.05, 1.62)]),
  };
})();

const CLOTH = '#39c6b4';

/* ---- The runner ---- */
// One turn of a leg: [share of the turn, foot x, foot y, angle of the foot], foot relative to the hip on the ground
const GAIT = [[0, 0.4, 0.02, 0.3], [0.17, -0.02, 0, 0], [0.34, -0.46, 0.05, -0.65], [0.48, -0.66, 0.42, -1.5], [0.62, -0.32, 0.6, -1.25], [0.78, 0.26, 0.46, -0.3], [0.91, 0.5, 0.2, 0.35]];
function gait(u) {
  const n = GAIT.length;
  let i = n - 1;
  while (i > 0 && GAIT[i][0] > u) i--;
  const at = (k) => GAIT[(k + n) % n];
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const span = (p2[0] - p1[0] + 1) % 1 || 1;
  const k = (u - p1[0]) / span;
  return [1, 2, 3].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * k + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * k * k + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * k ** 3));
}
/** Middle joint between a and b. side 1: bends forward. */
function joint(ax, ay, bx, by, l1, l2, side) {
  let dx = bx - ax;
  let dy = by - ay;
  let d = Math.hypot(dx, dy) || 1e-4;
  const max = (l1 + l2) * 0.998;
  if (d > max) { bx = ax + (dx / d) * max; by = ay + (dy / d) * max; dx = bx - ax; dy = by - ay; d = max; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * side;
  return [ax + (dx / d) * a - (dy / d) * h, ay + (dy / d) * a + (dx / d) * h, bx, by];
}
/** Hull of two circles. */
function bone(g, x0, y0, r0, x1, y1, r1) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const b = Math.acos(clamp((r0 - r1) / (Math.hypot(x1 - x0, y1 - y0) || 1), -1, 1));
  g.beginPath();
  g.arc(x0, y0, r0, a + b, a - b + TAU);
  g.arc(x1, y1, r1, a - b, a + b);
  g.closePath();
  g.fill();
}

/** together: others run along, so the runner stands further to the right and leaves them room behind. */
export function createView(host, together = false) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none;max-height:none;border-radius:0;touch-action:none';
  host.appendChild(canvas);
  const screen = canvas.getContext('2d', { alpha: false });
  let g = screen; // a ghost is drawn on a sheet of its own first
  let sheet = null;
  let left = 0;
  let top = 0;
  let scarf = CLOTH;
  const crowd = new Map(); // id -> how the ghost moves
  const marks = [];
  let W = 1;
  let H = 1;
  let dpr = 1;
  let quality = 1;
  let s = 40; // pixels per metre
  let base = 24; // metres across
  let at = 0.17; // where the runner stands
  let gy = 1; // the ground on the screen
  let hz = 1; // where ground and sky meet
  let u = 60; // size of the scenery
  let time = 0;
  let phase = 0.1;
  let bits = [];
  let shake = 0;
  let cloth = [];
  let clothOf = null;
  let fall = 0;
  let squash = 0;
  let stepSide = 0;

  function resize() {
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    base = clamp(W / H, 0, 2.2) * 6.4 + 12.2;
    const upright = W < H;
    at = together ? (upright ? 0.25 : 0.3) : upright ? 0.13 : 0.17;
    gy = H * (upright ? 0.73 : H < 480 ? 0.8 : 0.79);
    u = Math.max(H * (upright ? 0.075 : 0.1), 34);
  }
  resize();

  const sx = (x, cam) => (x - cam) * s;

  /* ---- Scenery ---- */

  function dune(cx, h, wl, wr, light, dark) {
    const top = hz - h;
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(cx - wl, hz + 2);
    g.bezierCurveTo(cx - wl * 0.55, hz - h * 0.06, cx - wl * 0.24, top + h * 0.2, cx, top);
    g.bezierCurveTo(cx + wr * 0.2, top + h * 0.26, cx + wr * 0.52, hz - h * 0.1, cx + wr, hz + 2);
    g.closePath();
    g.fill();
    g.fillStyle = light;
    g.beginPath();
    g.moveTo(cx, top);
    g.bezierCurveTo(cx + wr * 0.2, top + h * 0.26, cx + wr * 0.52, hz - h * 0.1, cx + wr, hz + 2);
    g.lineTo(cx - wl * 0.12, hz + 2);
    g.bezierCurveTo(cx + wr * 0.24, hz - h * 0.24, cx - wl * 0.26, hz - h * 0.46, cx, top);
    g.closePath();
    g.fill();
  }

  function dunes(cam, par, gap, low, high, tone, salt) {
    const step = gap * u;
    const off = cam * s0() * par;
    const from = Math.floor(off / step) - 2;
    const to = Math.ceil((off + W) / step) + 2;
    for (let i = from; i <= to; i++) {
      const h = lerp(low, high, noise(i, salt)) * u;
      const cx = (i + noise(i, salt + 1) * 0.6) * step - off;
      dune(cx, h, h * lerp(2.2, 3.4, noise(i, salt + 2)) + step * 0.35, h * lerp(1.5, 2.4, noise(i, salt + 3)) + step * 0.35, css(tone[0]), css(tone[1]));
    }
  }
  // scenery moves with a fixed scale, so that a change of zoom does not shift the mountains
  const s0 = () => W / base;

  function rocks(cam, t) {
    const step = 9.5 * u;
    const off = cam * s0() * 0.045;
    for (let i = Math.floor(off / step) - 1; i <= (off + W) / step + 1; i++) {
      const x = (i + 0.2 + noise(i, 40) * 0.5) * step - off;
      const h = u * lerp(1.7, 2.9, noise(i, 41));
      const w = h * lerp(0.5, 1.1, noise(i, 42));
      const arch = noise(i, 43) < 0.42;
      g.fillStyle = css(t.far[1]);
      g.beginPath();
      if (arch) {
        const a = w * 1.7;
        g.moveTo(x - a * 0.6, hz); g.lineTo(x - a * 0.5, hz - h * 0.5); g.lineTo(x - a * 0.46, hz - h * 0.86); g.lineTo(x - a * 0.3, hz - h * 0.98); g.lineTo(x + a * 0.06, hz - h * 0.93); g.lineTo(x + a * 0.34, hz - h * 0.8); g.lineTo(x + a * 0.5, hz - h * 0.52); g.lineTo(x + a * 0.52, hz - h * 0.26); g.lineTo(x + a * 0.6, hz);
        g.lineTo(x + a * 0.3, hz);
        g.bezierCurveTo(x + a * 0.32, hz - h * 0.5, x + a * 0.2, hz - h * 0.68, x, hz - h * 0.66);
        g.bezierCurveTo(x - a * 0.22, hz - h * 0.64, x - a * 0.24, hz - h * 0.36, x - a * 0.2, hz);
      } else {
        g.moveTo(x - w * 0.62, hz); g.lineTo(x - w * 0.48, hz - h * 0.5); g.lineTo(x - w * 0.42, hz - h * 0.96); g.lineTo(x + w * 0.12, hz - h); g.lineTo(x + w * 0.18, hz - h * 0.8); g.lineTo(x + w * 0.42, hz - h * 0.78); g.lineTo(x + w * 0.5, hz - h * 0.36); g.lineTo(x + w * 0.7, hz);
      }
      g.closePath();
      g.fill();
      if (!arch) {
        g.fillStyle = css(t.far[0]);
        g.beginPath();
        g.moveTo(x + w * 0.12, hz - h); g.lineTo(x + w * 0.18, hz - h * 0.8); g.lineTo(x + w * 0.42, hz - h * 0.78); g.lineTo(x + w * 0.5, hz - h * 0.36); g.lineTo(x + w * 0.7, hz); g.lineTo(x + w * 0.26, hz); g.lineTo(x + w * 0.04, hz - h * 0.5);
        g.closePath();
        g.fill();
      }
    }
  }

  function sky(cam, t) {
    const fill = g.createLinearGradient(0, 0, 0, hz);
    fill.addColorStop(0, css(t.sky[0]));
    fill.addColorStop(0.55, css(t.sky[1]));
    fill.addColorStop(1, css(t.sky[2]));
    g.fillStyle = fill;
    g.fillRect(0, 0, W, hz + 2);
    if (t.stars > 0.02) {
      g.fillStyle = '#fff1e2';
      for (let i = 0; i < 90; i++) {
        const x = (((noise(i, 70) * W * 1.2 - cam * 0.12) % (W * 1.2)) + W * 1.2) % (W * 1.2);
        const y = noise(i, 71) ** 1.3 * hz * 0.8;
        const r = 0.6 + noise(i, 72) ** 4 * 1.5;
        g.globalAlpha = t.stars * (0.3 + 0.6 * noise(i, 73)) * (1 - y / hz) * (calm ? 1 : 0.8 + 0.2 * Math.sin(time * 2 + i));
        g.fillRect(x - r / 2, y - r / 2, r, r);
      }
      g.globalAlpha = 1;
    }
    const size = Math.min(W * 0.34, H * 0.3);
    const disc = (x, high, r, moon) => {
      const y = hz - high * hz * 0.86;
      if (y - r > hz) return;
      const glow = g.createRadialGradient(x, y, r * 0.8, x, y, r * 4.2);
      glow.addColorStop(0, css(t.disc, moon ? 0.2 : 0.42));
      glow.addColorStop(0.4, css(t.haze, moon ? 0.07 : 0.16));
      glow.addColorStop(1, css(t.haze, 0));
      g.fillStyle = glow;
      g.fillRect(0, 0, W, hz + 2);
      g.fillStyle = css(t.disc);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      if (!moon) return;
      g.fillStyle = css(t.haze, 0.3);
      for (const [mx, my, mr] of [[-0.3, -0.25, 0.26], [0.28, 0.2, 0.36], [-0.2, 0.42, 0.16], [0.38, -0.42, 0.12]]) { g.beginPath(); g.arc(x + mx * r, y + my * r, mr * r, 0, TAU); g.fill(); }
    };
    disc(W * 0.7, t.sun, size * lerp(0.5, 0.26, clamp((t.sun - 0.2) / 0.5, 0, 1)), false);
    disc(W * 0.8, t.moon, size * 0.2, true);
  }

  function ground(cam, t) {
    const fill = g.createLinearGradient(0, hz, 0, H);
    fill.addColorStop(0, css(t.sand[0]));
    fill.addColorStop(1, css(t.sand[1]));
    g.fillStyle = fill;
    g.fillRect(0, hz, W, H - hz);
    g.fillStyle = css(t.line, 0.85);
    g.fillRect(0, hz - 1, W, 2);
    // low drifts of sand, lit on top and dark on the lee side; larger and faster towards the viewer
    const depth = H - hz;
    for (let r = 0; r < 5; r++) {
      const k = ((r + 1) / 5.3) ** 1.5;
      const y = hz + depth * k + 4;
      const step = (5 + k * 9) * s0();
      const off = cam * s * (1 + k * 0.9);
      for (let i = Math.floor(off / step) - 1; i <= (off + W) / step + 1; i++) {
        const x = (i + noise(i, 80 + r) * 0.8) * step - off;
        const l = step * lerp(0.35, 0.95, noise(i, 90 + r));
        const h = (3 + k * 17) * lerp(0.5, 1, noise(i, 95 + r));
        const top = l * lerp(0.5, 0.7, noise(i, 99 + r));
        g.fillStyle = css(t.line, 0.17 - k * 0.07);
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + top * 0.6, y - h * 0.25, x + top, y - h);
        g.quadraticCurveTo(x + l * 0.86, y - h * 0.5, x + l, y);
        g.quadraticCurveTo(x + l * 0.5, y + h * 0.16, x, y);
        g.fill();
        g.fillStyle = css(t.ink, 0.3);
        g.beginPath();
        g.moveTo(x + top, y - h);
        g.quadraticCurveTo(x + top * 0.86, y - h * 0.3, x + top * 1.04, y + h * 0.1);
        g.quadraticCurveTo(x + l * 0.9, y + h * 0.1, x + l, y);
        g.quadraticCurveTo(x + l * 0.86, y - h * 0.5, x + top, y - h);
        g.fill();
      }
    }
  }

  function front(cam, t) {
    if (H - gy < 110) return;
    const step = u * 7;
    const off = cam * s * 1.7;
    const room = H - gy;
    g.fillStyle = css(t.ink, 0.92);
    for (let i = Math.floor(off / step) - 1; i <= (off + W) / step + 1; i++) {
      const x = (i + noise(i, 60) * 0.6) * step - off;
      const h = room * lerp(0.14, 0.34, noise(i, 61));
      const w = step * lerp(0.7, 1.1, noise(i, 62));
      g.beginPath();
      g.moveTo(x - w, H + 2);
      g.bezierCurveTo(x - w * 0.5, H - h * 0.1, x - w * 0.2, H - h, x, H - h);
      g.bezierCurveTo(x + w * 0.16, H - h * 0.7, x + w * 0.4, H - h * 0.1, x + w, H + 2);
      g.fill();
    }
  }

  /* ---- Things on the way ---- */

  function shadow(x, w, a, t) {
    g.fillStyle = css(t.ink, a);
    g.beginPath();
    g.ellipse(x, gy + s * 0.05, w * s, s * 0.11, 0, 0, TAU);
    g.fill();
  }

  function rock(o, cam, t) {
    const shape = SHAPES[o.k];
    const x = sx(o.x, cam);
    shadow(x + (KINDS[o.k].w / 2 - 0.35) * s, KINDS[o.k].w * 0.72, 0.42, t);
    g.save();
    g.translate(x, gy);
    g.scale(s, -s);
    g.fillStyle = css(t.ink);
    for (const p of shape.body) g.fill(p);
    g.fillStyle = css(t.face);
    for (const p of shape.face) g.fill(p);
    g.strokeStyle = css(t.rim);
    g.lineWidth = Math.max(0.035, 1.5 / s);
    g.lineJoin = g.lineCap = 'round';
    for (const p of shape.rim) g.stroke(p);
    g.restore();
  }

  function glider(o, px, cam, t) {
    const [x0, x1, y0, y1] = KINDS[o.k].hit[0];
    const x = sx(placeOf(o, px) + (x0 + x1) / 2, cam);
    if (x < -s * 3 || x > W + s * 3) return;
    const y = gy - ((y0 + y1) / 2) * s;
    const beat = Math.sin(time * 9 + o.id * 2);
    shadow(x, 0.62, o.k === 'tief' ? 0.4 : 0.2, t);
    g.save();
    g.translate(x, y);
    g.scale(-s, -s); // it looks to the left
    // tail
    g.strokeStyle = css(t.ink);
    g.lineWidth = 0.045;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-0.5, 0);
    g.bezierCurveTo(-0.8, 0.05 * beat, -1.05, -0.12 * beat, -1.35, 0.06 * beat);
    g.stroke();
    // far wing, body, near wing
    const wing = (lift, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0.34, 0.05);
      g.bezierCurveTo(0.2, 0.05 + lift * 0.5, -0.02, lift * 0.95, -0.5, lift);
      g.bezierCurveTo(-0.24, lift * 0.62, -0.2, lift * 0.3, -0.4, 0.02);
      g.closePath();
      g.fill();
    };
    wing(0.2 + beat * 0.42, css(t.face));
    g.fillStyle = css(t.ink);
    g.beginPath();
    g.moveTo(0.62, 0.02);
    g.bezierCurveTo(0.42, 0.16, -0.1, 0.15, -0.6, 0);
    g.bezierCurveTo(-0.1, -0.12, 0.36, -0.13, 0.62, 0.02);
    g.fill();
    wing(0.12 + beat * 0.52, css(t.ink));
    g.strokeStyle = css(t.rim);
    g.lineWidth = Math.max(0.035, 1.5 / s);
    g.beginPath();
    g.moveTo(0.62, 0.02);
    g.bezierCurveTo(0.42, 0.16, -0.1, 0.15, -0.6, 0);
    g.stroke();
    g.fillStyle = '#ff5238';
    g.beginPath();
    g.arc(0.42, 0.03, 0.055, 0, TAU);
    g.fill();
    g.globalAlpha = 0.28;
    g.beginPath();
    g.arc(0.42, 0.03, 0.15 + 0.03 * beat, 0, TAU);
    g.fill();
    g.restore();
  }

  function mark(best, cam, t, label) {
    const x = sx(best, cam);
    if (x < -90 || x > W + 90) return;
    g.strokeStyle = css(t.rim, 0.9);
    g.lineWidth = 2;
    g.setLineDash([5, 6]);
    g.beginPath();
    g.moveTo(x, gy);
    g.lineTo(x, gy - 4.6 * s);
    g.stroke();
    g.setLineDash([]);
    g.font = '700 14px Figtree, system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#fff3e4';
    g.fillText(label, x, gy - 4.6 * s - 9);
  }

  /* ---- Runner ---- */

  function pose(run, idle, dt) {
    const v = run.v;
    if (!idle && !run.dead && run.ground) phase = (phase + (v * dt) / (3 + v * 0.1)) % 1;
    const air = !run.ground;
    const breath = Math.sin(time * 1.9) * 0.012;
    const lean = idle ? 0.03 : air ? 0.2 - clamp(run.vy, -14, 14) * 0.008 : 0.2 + (v - 11) * 0.008;
    const hip = [0, idle ? 0.955 + breath * 0.3 : air ? 0.9 : 0.835 + Math.abs(Math.sin(phase * TAU + 0.5)) * 0.06 - squash * 0.16];
    const neck = [hip[0] + Math.sin(lean) * 0.54, hip[1] + Math.cos(lean) * 0.54 + breath];
    const leg = (o) => {
      let fx;
      let fy;
      let a;
      if (idle) [fx, fy, a] = o ? [0.13, 0.03, 0] : [-0.12, 0.03, 0];
      else if (air) {
        const up = clamp(run.vy / RUN.jump, -1, 1);
        [fx, fy, a] = o ? [0.34 + 0.12 * (1 - up) * 0.5, 0.5 - 0.22 * (1 - up) * 0.7, 0.1] : [-0.46 + 0.14 * (1 - up) * 0.5, 0.34 - 0.06 * up, -1.0];
      } else [fx, fy, a] = gait((phase + o * 0.5) % 1);
      const [kx, ky, ex, ey] = joint(hip[0], hip[1], hip[0] + fx, Math.max(0.05, fy + 0.05), 0.45, 0.45, 1);
      return { kx, ky, ex, ey, a };
    };
    const arm = (o) => {
      const w = idle ? (o ? 0.1 : -0.06) : air ? (o ? 1.25 : -1.0) : Math.sin((phase + o * 0.5) * TAU + 0.35) * 0.95;
      const bend = idle ? 0.25 : air ? 0.8 : 1.5 - w * 0.25;
      const a = w - 0.02;
      const ex = neck[0] - 0.02 + Math.sin(a) * 0.29;
      const ey = neck[1] - 0.05 - Math.cos(a) * 0.29;
      return { ex, ey, hx: ex + Math.sin(a + bend) * 0.27, hy: ey - Math.cos(a + bend) * 0.27 };
    };
    return { hip, neck, lean, legs: [leg(0), leg(1)], arms: [arm(0), arm(1)] };
  }

  function runner(run, px, py, cam, t, idle, dt) {
    const x = sx(px, cam);
    const y = gy - py * s;
    const p = pose(run, idle, dt);
    const k = clamp(1 - py / 5, 0.3, 1);
    shadow(x - 0.12 * s, 0.52 * k, 0.5 * k, t);
    if (run.dead) fall = Math.min(1, fall + dt * 3.4);
    const f = fall * fall * (3 - 2 * fall);
    g.save();
    g.translate(x, y);
    g.scale(s, -s);
    const turn = f * (run.y > 0.9 ? -1.45 : 1.5);
    g.translate(0, 0.16 * f);
    g.rotate(turn);
    const ink = css(t.ink);
    const back = css(t.face);
    const limb = (l, color) => {
      g.fillStyle = color;
      bone(g, p.hip[0], p.hip[1], 0.1, l.kx, l.ky, 0.07);
      bone(g, l.kx, l.ky, 0.066, l.ex, l.ey, 0.042);
      bone(g, l.ex - 0.03 * Math.cos(l.a), l.ey - 0.01 - 0.03 * Math.sin(l.a), 0.044, l.ex + 0.15 * Math.cos(l.a), l.ey - 0.012 + 0.15 * Math.sin(l.a), 0.03);
    };
    const reach = (a, color) => {
      g.fillStyle = color;
      bone(g, p.neck[0] - 0.02, p.neck[1] - 0.05, 0.062, a.ex, a.ey, 0.046);
      bone(g, a.ex, a.ey, 0.045, a.hx, a.hy, 0.034);
    };
    reach(p.arms[1], back);
    limb(p.legs[1], back);
    ribbon(run, p, px, py, cam, idle, dt, f, turn);
    limb(p.legs[0], ink);
    // body with the skirt of the coat, blown back by the pace
    const blow = idle ? 0.03 + Math.sin(time * 1.3) * 0.02 : 0.2 + Math.sin(phase * TAU * 2) * 0.05 - clamp(run.vy, -10, 10) * 0.006;
    const [hx, hy] = p.hip;
    const [nx, ny] = p.neck;
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(nx - 0.12, ny - 0.02);
    g.quadraticCurveTo(nx + 0.02, ny + 0.06, nx + 0.12, ny - 0.05);
    g.bezierCurveTo(nx + 0.17, ny - 0.22, hx + 0.13, hy + 0.12, hx + 0.13, hy - 0.02);
    g.lineTo(hx + 0.14 - blow * 0.2, hy - 0.24);
    g.quadraticCurveTo(hx - 0.06, hy - 0.2, hx - 0.17 - blow, hy - 0.2 + blow * 0.35);
    g.bezierCurveTo(hx - 0.16, hy + 0.06, nx - 0.22, ny - 0.28, nx - 0.12, ny - 0.02);
    g.fill();
    // belt and light on the chest
    g.strokeStyle = css(t.rim);
    g.lineWidth = Math.max(0.03, 1.4 / s);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(nx + 0.12, ny - 0.06);
    g.bezierCurveTo(nx + 0.165, ny - 0.22, hx + 0.125, hy + 0.12, hx + 0.125, hy + 0.0);
    g.stroke();
    // head in the wrapped cloth
    const cx = nx + Math.sin(p.lean) * 0.2 + 0.015;
    const cy = ny + 0.2;
    g.fillStyle = ink;
    bone(g, nx, ny - 0.02, 0.06, cx, cy, 0.09);
    g.beginPath();
    g.ellipse(cx + 0.012, cy, 0.112, 0.135, -0.15, 0, TAU);
    g.fill();
    g.fillStyle = scarf;
    g.beginPath();
    g.moveTo(cx + 0.13, cy + 0.045);
    g.bezierCurveTo(cx + 0.11, cy + 0.19, cx - 0.12, cy + 0.2, cx - 0.145, cy + 0.03);
    g.bezierCurveTo(cx - 0.15, cy - 0.06, cx - 0.12, cy - 0.12, cx - 0.09, cy - 0.15);
    g.bezierCurveTo(cx - 0.05, cy - 0.04, cx + 0.03, cy + 0.03, cx + 0.13, cy + 0.045);
    g.fill();
    g.beginPath();
    g.moveTo(nx - 0.13, ny + 0.0);
    g.quadraticCurveTo(nx + 0.01, ny - 0.06, nx + 0.13, ny - 0.02);
    g.quadraticCurveTo(nx + 0.12, ny + 0.09, nx + 0.06, ny + 0.1);
    g.quadraticCurveTo(nx - 0.04, ny + 0.05, nx - 0.12, ny + 0.09);
    g.closePath();
    g.fill();
    reach(p.arms[0], ink);
    g.restore();
  }

  /** The loose end of the cloth: a chain in world metres that follows the neck. */
  function ribbon(run, p, px, py, cam, idle, dt, f, turn) {
    const n = 9;
    const l = 0.15;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const ax = p.neck[0] - 0.1;
    const ay = p.neck[1] + 0.05;
    const x0 = px + ax * cos - ay * sin;
    const y0 = py + 0.16 * f + ax * sin + ay * cos;
    if (clothOf !== run || cloth.length !== n) {
      clothOf = run;
      cloth = Array.from({ length: n }, (_, i) => ({ x: x0 - i * l * 0.7, y: y0 - i * l * 0.5, ox: x0 - i * l * 0.7, oy: y0 - i * l * 0.5 }));
    }
    const h = Math.min(dt, 0.033);
    for (let i = 1; i < n; i++) {
      const c = cloth[i];
      const vx = (c.x - c.ox) * 0.9;
      const vy = (c.y - c.oy) * 0.9;
      c.ox = c.x;
      c.oy = c.y;
      const wave = Math.sin(time * (idle ? 3.4 : 15) - i * 0.95) * (idle ? 4 : 17);
      c.x += vx + (idle || run.dead ? -7 : 0) * h * h * 1.2;
      c.y += vy + (wave - (idle ? 5 : 7)) * h * h;
      c.y = Math.max(c.y, 0.05);
    }
    cloth[0].x = x0;
    cloth[0].y = y0;
    for (let k = 0; k < 5; k++) {
      for (let i = 1; i < n; i++) {
        const a = cloth[i - 1];
        const b = cloth[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const e = (d - l) / d;
        const w = i === 1 ? 0 : 0.45;
        a.x += dx * e * w;
        a.y += dy * e * w;
        b.x -= dx * e * (1 - w);
        b.y -= dy * e * (1 - w);
      }
    }
    g.save();
    g.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
    const pts = cloth.map((c) => [sx(c.x, cam), gy - c.y * s]);
    const width = (i) => s * lerp(0.075, 0.03, i / (n - 1)) * (i === 0 ? 0.7 : 1);
    const side = (i, dir) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [pts[i][0] - ((b[1] - a[1]) / d) * width(i) * dir, pts[i][1] + ((b[0] - a[0]) / d) * width(i) * dir];
    };
    g.fillStyle = scarf;
    g.beginPath();
    const path = [...pts.map((_, i) => side(i, 1)), ...pts.map((_, i) => side(n - 1 - i, -1))];
    g.moveTo(...path[0]);
    for (let i = 1; i < path.length - 1; i++) g.quadraticCurveTo(...path[i], (path[i][0] + path[i + 1][0]) / 2, (path[i][1] + path[i + 1][1]) / 2);
    g.closePath();
    g.fill();
    g.restore();
  }

  /**
   * The runner of somebody else: { id, run, color, alpha }. Own steps, own cloth. First on a sheet, then as a whole
   * half transparent on the picture, before the rocks, so that it never hides one.
   */
  function ghost(q, cam, t, idle, dt) {
    const { run } = q;
    const x = sx(run.x, cam);
    if (x < -2 * s || x > W + 2 * s || q.alpha <= 0) return;
    let c = crowd.get(q.id);
    if (!c) crowd.set(q.id, (c = { phase: Math.random(), cloth: [], clothOf: null, fall: 0, squash: 0, ground: true }));
    if (!sheet) sheet = document.createElement('canvas').getContext('2d');
    const w = Math.ceil(4.4 * s * dpr);
    const h = Math.ceil(3.4 * s * dpr);
    if (sheet.canvas.width < w || sheet.canvas.height < h) { sheet.canvas.width = w; sheet.canvas.height = h; }
    const own = { phase, cloth, clothOf, fall, squash };
    if (run.ground && !c.ground) c.squash = 1;
    c.ground = run.ground;
    ({ phase, cloth, clothOf, fall, squash } = c);
    squash = Math.max(0, squash - dt * 6);
    if (!run.dead) fall = 0;
    g = sheet;
    scarf = q.color;
    left = Math.floor(x - 2.6 * s);
    top = Math.floor(gy - run.y * s - 2.7 * s);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, sheet.canvas.width, sheet.canvas.height);
    g.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
    const color = rgb(q.color);
    const tone = (k) => color.map((v, i) => lerp(t.ink[i], v, k));
    runner(run, run.x, run.y, cam, { ink: tone(0.86), face: tone(0.58), rim: [255, 255, 255] }, idle, dt);
    Object.assign(c, { phase, cloth, clothOf, fall, squash });
    ({ phase, cloth, clothOf, fall, squash } = own);
    g = screen;
    g.globalAlpha = 0.68 * q.alpha;
    g.drawImage(sheet.canvas, 0, 0, w, h, left, top, w / dpr, h / dpr);
    g.globalAlpha = 1;
    left = top = 0;
    scarf = CLOTH;
  }

  /* ---- Dust and wind ---- */

  function dust(x, y, n, power) {
    for (let i = 0; i < n && bits.length < 90; i++) bits.push({ x: x + (Math.random() - 0.6) * 0.3, y: y + 0.05, vx: -1 - Math.random() * power, vy: Math.random() * power * 0.7, r: 0.05 + Math.random() * 0.09, t: 0.45 + Math.random() * 0.35, l: 0.8 });
  }

  function event(name, run) {
    if (name === 'jump') dust(run.x, 0, 6, 2.6);
    else if (name === 'land') { squash = 1; dust(run.x, 0, 8, 3); }
    else if (name === 'dead') { shake = calm ? 0 : 1; dust(run.x, run.y + 0.4, 18, 5); }
  }

  /** px, py: smooth place of the runner. */
  function draw(run, px, py, dt, { idle = false, best = 0, label = '', ghosts = null, cloth: color = CLOTH } = {}) {
    time += dt;
    squash = Math.max(0, squash - dt * 6);
    shake = Math.max(0, shake - dt * 3.2);
    if (!run.dead) fall = 0;
    const t = mixTimes(px);
    // the faster, the further one sees
    const wide = Math.max(base, (run.v * 0.86) / (1 - at));
    s = W / wide;
    hz = gy - 0.34 * s;
    const j = shake * shake * 7;
    const cam = px - at * wide;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (j > 0.1) g.translate((Math.random() - 0.5) * j, (Math.random() - 0.5) * j);
    sky(cam, t);
    rocks(cam, t);
    dunes(cam, 0.09, 3.1, 0.7, 1.5, t.far, 10);
    dunes(cam, 0.18, 3.6, 0.5, 1.25, t.mid, 20);
    dunes(cam, 0.34, 4.4, 0.25, 0.72, t.near, 30);
    // haze above the ground: dark things stand out against it at every hour
    const high = 3.4 * s;
    const haze = g.createLinearGradient(0, hz - high, 0, hz);
    haze.addColorStop(0, css(t.haze, 0));
    haze.addColorStop(1, css(t.haze, 0.66));
    g.fillStyle = haze;
    g.fillRect(0, hz - high, W, high);
    ground(cam, t);
    if (!calm && !idle) {
      g.strokeStyle = css(t.rim, 0.2);
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const w = W * 1.5;
        const x = w - ((((time * (520 + i * 90) + noise(i, 7) * w) % w) + w) % w) - W * 0.2;
        const y = hz - (0.5 + noise(i, 8) * 5) * s;
        g.moveTo(x, y);
        g.lineTo(x + (0.7 + noise(i, 9)) * s * 1.6, y);
      }
      g.stroke();
    }
    if (best > 20) mark(best, cam, t, label);
    marks.length = 0;
    for (const q of ghosts || []) {
      ghost(q, cam, t, idle, dt);
      marks.push({ id: q.id, x: sx(q.run.x, cam), y: gy - (q.run.y + 1.95) * s, alpha: q.alpha });
    }
    for (const o of run.course.list) {
      if (o.x > cam + wide * 1.5) break;
      if (KINDS[o.k].fly) glider(o, px, cam, t);
      else if (o.x > cam - 4 && o.x < cam + wide + 1) rock(o, cam, t);
    }
    scarf = color;
    runner(run, px, py, cam, t, idle, dt);
    scarf = CLOTH;
    if (!idle && run.ground && !run.dead) {
      const side = Math.floor(phase * 2);
      if (side !== stepSide) { stepSide = side; dust(px, 0, 2, 1.6); }
    }
    bits = bits.filter((b) => (b.t -= dt) > 0);
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y = Math.max(0.02, b.y + b.vy * dt);
      b.vy -= 5 * dt;
      g.fillStyle = css(t.line, 0.55 * Math.min(1, b.t / b.l * 1.6));
      g.beginPath();
      g.arc(sx(b.x, cam), gy - b.y * s, b.r * s * (1.6 - b.t / b.l), 0, TAU);
      g.fill();
    }
    front(cam, t);
  }

  return {
    canvas, draw, event, resize, marks,
    /** Metres one sees behind the runner. */
    get behind() { return (W / s) * at; },
    /** Weak devices draw fewer pixels. */
    lower() { if (quality > 0.6) { quality *= 0.8; resize(); } },
    reset() { bits = []; clothOf = null; fall = 0; shake = 0; crowd.clear(); },
  };
}
