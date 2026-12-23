// The drawing pad: an op log plus a canvas that renders it. The log is always complete at once; what is painted may run
// a moment behind, so strokes arriving in bundles still flow, and a finished picture can be played back.
export const LW = 800;
export const LH = 600;
const RES = 1.5; // the backing store is identical on every device so fills match
export const PAPER = 1;
export const COLORS = [
  ['#23242b', 'Schwarz'], ['#ffffff', 'Weiß'], ['#8b9099', 'Grau'], ['#86572f', 'Braun'],
  ['#e0301e', 'Rot'], ['#f0852d', 'Orange'], ['#f8c91c', 'Gelb'], ['#8fc93a', 'Hellgrün'],
  ['#24834a', 'Grün'], ['#27a59b', 'Türkis'], ['#62c0ef', 'Hellblau'], ['#2f5bd0', 'Blau'],
  ['#7a45c4', 'Violett'], ['#ec6aa8', 'Rosa'], ['#f3c9a4', 'Pfirsich'], ['#c98f4c', 'Ocker'],
];
const MAX_POINTS = 24000;
const MAX_OPS = 1500;
const MAX_FILLS = 80;
const DRAIN_MS = 90;

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const isColor = (v) => Number.isInteger(v) && v >= 0 && v < COLORS.length;

/** Validates events: ['b',color,width,x,y] ['p',x,y,...] ['e'] ['f',color,x,y] ['c'] ['u'] */
export function createLog() {
  let ops = [];
  let points = 0;
  let fills = 0;
  const recount = () => {
    points = ops.reduce((n, op) => n + (op.t === 's' ? op.p.length / 2 : 0), 0);
    fills = ops.filter((op) => op.t === 'f').length;
  };
  return {
    get ops() { return ops; },
    apply(ev) {
      if (!Array.isArray(ev)) return false;
      const last = ops[ops.length - 1];
      const full = ops.length >= MAX_OPS;
      switch (ev[0]) {
        case 'b':
          if (!isColor(ev[1]) || full || points >= MAX_POINTS) return false;
          if (last?.t === 's') last.d = 1;
          ops.push({ t: 's', c: ev[1], w: clampInt(ev[2], 1, 80), p: [clampInt(ev[3], 0, LW), clampInt(ev[4], 0, LH)] });
          points++;
          return true;
        case 'p':
          if (last?.t !== 's' || last.d || ev.length < 3 || ev.length > 801 || ev.length % 2 !== 1) return false;
          for (let i = 1; i < ev.length && points < MAX_POINTS; i += 2) {
            last.p.push(clampInt(ev[i], 0, LW), clampInt(ev[i + 1], 0, LH));
            points++;
          }
          return true;
        case 'e':
          if (last?.t !== 's' || last.d) return false;
          last.d = 1;
          return true;
        case 'f':
          if (!isColor(ev[1]) || full || fills >= MAX_FILLS) return false;
          if (last?.t === 's') last.d = 1;
          ops.push({ t: 'f', c: ev[1], x: clampInt(ev[2], 0, LW - 1), y: clampInt(ev[3], 0, LH - 1) });
          fills++;
          return true;
        case 'c':
          if (!last || last.t === 'c' || full) return false;
          if (last.t === 's') last.d = 1;
          ops.push({ t: 'c' });
          return true;
        case 'u':
          if (!last) return false;
          ops.pop();
          recount();
          return true;
        default:
          return false;
      }
    },
    load(list) {
      ops = [];
      for (const op of Array.isArray(list) ? list.slice(0, MAX_OPS) : []) {
        if (op?.t === 'c') ops.push({ t: 'c' });
        else if (op?.t === 'f' && isColor(op.c)) ops.push({ t: 'f', c: op.c, x: clampInt(op.x, 0, LW - 1), y: clampInt(op.y, 0, LH - 1) });
        else if (op?.t === 's' && isColor(op.c) && Array.isArray(op.p) && op.p.length >= 2) {
          const p = op.p.slice(0, op.p.length - (op.p.length % 2)).map((v, i) => clampInt(v, 0, i % 2 ? LH : LW));
          const s = { t: 's', c: op.c, w: clampInt(op.w, 1, 80), p };
          if (op.d) s.d = 1;
          ops.push(s);
        }
      }
      recount();
    },
    reset() { ops = []; points = 0; fills = 0; },
    /** Cheap fingerprint used to notice lost messages. */
    weight: () => ops.length + points,
    isBlank: () => !ops.length || ops[ops.length - 1].t === 'c',
  };
}

export function createBoard(canvas) {
  canvas.width = LW * RES;
  canvas.height = LH * RES;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const log = createLog();
  let at = 0; // op being painted
  let sub = 0; // points of it already painted
  let raf = 0;
  let lastFrame = 0;
  let speed = 0; // points per ms while playing a finished picture, 0 = just keep up

  function wipe() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS[PAPER][0];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Curves run from midpoint to midpoint with the real points as handles, so corners between samples disappear.
  function step(op, i) {
    const p = op.p;
    const n = p.length / 2;
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.strokeStyle = ctx.fillStyle = COLORS[op.c][0];
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = op.w;
    ctx.beginPath();
    if (i === 0) {
      ctx.arc(p[0], p[1], op.w / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const k = Math.min(i, n - 1) * 2;
    const mx = (p[k - 2] + p[k]) / 2;
    const my = (p[k - 1] + p[k + 1]) / 2;
    if (i === n) { // the end of a finished stroke
      ctx.moveTo(mx, my);
      ctx.lineTo(p[k], p[k + 1]);
    } else if (i === 1) {
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(mx, my);
    } else {
      ctx.moveTo((p[k - 4] + p[k - 2]) / 2, (p[k - 3] + p[k - 1]) / 2);
      ctx.quadraticCurveTo(p[k - 2], p[k - 1], mx, my);
    }
    ctx.stroke();
  }

  function flood(op) {
    const W = canvas.width;
    const H = canvas.height;
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const sx = Math.min(W - 1, Math.floor(op.x * RES));
    const sy = Math.min(H - 1, Math.floor(op.y * RES));
    const hex = COLORS[op.c][0];
    const [fr, fg, fb] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const s = (sy * W + sx) * 4;
    const [tr, tg, tb] = [d[s], d[s + 1], d[s + 2]];
    if (Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 6) return;
    const mark = new Uint8Array(W * H);
    const match = (p) => {
      const i = p * 4;
      return Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) <= 96;
    };
    const paint = (p) => {
      const i = p * 4;
      d[i] = fr;
      d[i + 1] = fg;
      d[i + 2] = fb;
      d[i + 3] = 255;
    };
    const stack = [sy * W + sx];
    const edge = [];
    while (stack.length) {
      let p = stack.pop();
      if (mark[p]) continue;
      const row = p - (p % W);
      while (p > row && !mark[p - 1] && match(p - 1)) p--;
      if (p > row) edge.push(p - 1);
      let up = false;
      let down = false;
      for (; p < row + W && !mark[p] && match(p); p++) {
        mark[p] = 1;
        paint(p);
        if (p >= W) {
          const q = p - W;
          const ok = !mark[q] && match(q);
          if (ok && !up) stack.push(q);
          else if (!ok && !mark[q]) edge.push(q);
          up = ok;
        }
        if (p < W * (H - 1)) {
          const q = p + W;
          const ok = !mark[q] && match(q);
          if (ok && !down) stack.push(q);
          else if (!ok && !mark[q]) edge.push(q);
          down = ok;
        }
      }
      if (p < row + W && !mark[p]) edge.push(p);
    }
    // Grow by one pixel to swallow the anti-aliased rim around lines.
    for (const p of edge) if (!mark[p]) paint(p);
    ctx.putImageData(img, 0, 0);
  }

  const units = (op) => (op.t === 's' ? op.p.length / 2 + (op.d ? (op.p.length > 2 ? 1 : 0) : 0) : 1);
  const backlog = () => {
    let n = -sub;
    for (let i = at; i < log.ops.length; i++) n += units(log.ops[i]);
    return n;
  };

  function advance(n) {
    while (n > 0 && at < log.ops.length) {
      const op = log.ops[at];
      if (sub >= units(op)) {
        if (at === log.ops.length - 1 && op.t === 's' && !op.d) return; // may still grow
        at++;
        sub = 0;
        continue;
      }
      if (op.t === 's') step(op, sub);
      else if (op.t === 'f') flood(op);
      else wipe();
      sub++;
      n--;
    }
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(120, t - lastFrame || 16);
    lastFrame = t;
    const todo = backlog();
    if (todo <= 0) { speed = 0; return; }
    advance(speed ? Math.max(1, Math.ceil(speed * dt)) : Math.max(1, Math.ceil((todo * dt) / DRAIN_MS)));
    raf = requestAnimationFrame(frame);
  }
  const wake = () => {
    if (raf) return;
    lastFrame = performance.now() - 16;
    raf = requestAnimationFrame(frame);
  };

  function repaint() {
    wipe();
    // Nothing before the latest clear can be visible.
    at = Math.max(0, log.ops.map((o) => o.t).lastIndexOf('c'));
    sub = 0;
    speed = 0;
    advance(Infinity);
  }

  wipe();
  return {
    /** `now`: paint at once (the person drawing), otherwise let it flow. */
    apply(ev, now = true) {
      if (!log.apply(ev)) return false;
      if (ev[0] === 'u') repaint();
      else if (now) advance(Infinity);
      else wake();
      return true;
    },
    load(list) { log.load(list); repaint(); },
    /** Draws a finished picture stroke by stroke. */
    play(list, ms) {
      log.load(list);
      wipe();
      at = Math.max(0, log.ops.map((o) => o.t).lastIndexOf('c'));
      sub = 0;
      speed = Math.max(0.05, backlog() / ms);
      wake();
    },
    reset() { log.reset(); at = sub = 0; speed = 0; wipe(); },
    ops: () => log.ops,
    weight: log.weight,
    isBlank: log.isBlank,
    destroy() { cancelAnimationFrame(raf); },
  };
}
