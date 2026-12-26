// Cyber Duel picture: the original table in perspective, upright from above on phones held upright.
// The table itself is drawn once per size and copied; only paddles, puck, light and numbers are drawn per frame.
import { DISPLAY, SANS, bevel, clamp, glow, safeInsets, sphere } from '../prism/kit.js';
import { GATE, PAD_X, R, TH, THICK, TW, WIN } from './rules.js';

const TEAL = '94, 234, 212';
const VIOLET = '167, 139, 250';
const RGB = [TEAL, VIOLET];
const FAR = 0.93; // width of the far edge, the near one is 1: a steep camera leaves the whole height to the table
const RAIL = 8; // frame in front of and beside the table in pixels
const GATES = { wide: ['#5eead4', '↔', '94, 234, 212'], multi: ['#fbbf24', '×2', '251, 191, 36'], power: ['#fb923c', '⚡', '251, 146, 60'] };

export function createView(stage, quiet) {
  const { ctx } = stage;
  const v = { portrait: false, flip: false, both: false, k: 1 };
  const table = document.createElement('canvas');
  let stale = true;
  let L = null; // layout in CSS pixels
  let particles = [];
  let flashes = [];
  let shake = 0;
  let time = 0;

  function layout() {
    const { w, h } = stage;
    const safe = safeInsets(stage.canvas.parentElement);
    v.portrait = h > w * 1.15;
    if (v.portrait) {
      const m = 14;
      const mb = Math.max(m, safe.b + 6);
      const ml = Math.max(m, safe.l);
      const mr = Math.max(m, safe.r);
      const availW = Math.max(120, w - ml - mr);
      const availH = Math.max(160, h - m - mb);
      L = { x: ml, y: m, w: availW, h: availH, u: availH / TW, v: availW / TH };
    } else {
      // The table takes the whole area and stretches with it. Only extreme shapes keep a margin.
      const lip = h < 430 ? 6 : 12;
      const wall = 14 * Math.min(1.3, h / 560);
      const padX = Math.max(4, safe.l, safe.r);
      const padB = Math.max(4, safe.b);
      let top = wall + 8;
      let bottom = h - lip - RAIL - padB;
      let u = (w - (RAIL + padX) * 2) / TW;
      let q = (bottom - top) / TH;
      if (u > q * 1.75) u = q * 1.75;
      if (q > u * 1.3) { const free = bottom - top - u * 1.3 * TH; top += free / 2; bottom -= free / 2; q = u * 1.3; }
      L = { cx: w / 2, top, bottom, lip, wall, u, v: q };
    }
    L.s = Math.sqrt(L.u * L.v);
    v.k = L.s;
    stale = true;
  }

  /** Table (x to the right goal, y across, z up) to the screen. */
  function P(x, y, z = 0) {
    if (v.portrait) {
      const sy = L.y + (v.flip ? x : TW - x) * L.u;
      return { x: L.x + (v.flip ? TH - y : y) * L.v, y: sy - z * 0.45 * L.s, s: L.s };
    }
    const t = y / TH;
    const p = (t * FAR) / (1 - (1 - FAR) * t);
    const k = FAR + (1 - FAR) * p;
    return { x: L.cx + (x - TW / 2) * L.u * k, y: L.top + (L.bottom - L.top) * p - z * L.s * k, s: L.s * k };
  }
  /** Screen point to the position across the table. */
  function across(px, py) {
    if (v.portrait) {
      const y = clamp((px - L.x) / L.v, 0, TH);
      return v.flip ? TH - y : y;
    }
    const p = clamp((py - L.top) / (L.bottom - L.top), 0, 1);
    return clamp((p / (FAR + (1 - FAR) * p)) * TH, 0, TH);
  }

  function quad(g, points, fill, stroke) {
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
  }

  function drawTable() {
    stale = false;
    const { w, h, dpr } = stage;
    table.width = w * dpr;
    table.height = h * dpr;
    const g = table.getContext('2d', { alpha: false });
    g.scale(dpr, dpr);
    g.fillStyle = '#080a13';
    g.fillRect(0, 0, w, h);
    // the room takes a little of both colours
    const far = v.flip ? TEAL : VIOLET;
    const near = v.flip ? VIOLET : TEAL;
    if (v.portrait) { glow(g, w / 2, 0, h * 0.5, far, 0.16); glow(g, w / 2, h, h * 0.5, near, 0.16); } else { glow(g, 0, h * 0.5, w * 0.5, TEAL, 0.13); glow(g, w, h * 0.5, w * 0.5, VIOLET, 0.15); }

    const floor = (x0, y0, x1, y1) => { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, v.portrait && !v.flip ? '#191833' : '#0f2230'); f.addColorStop(0.5, '#10172a'); f.addColorStop(1, v.portrait && !v.flip ? '#0f2230' : '#191833'); return f; };
    if (v.portrait) {
      g.fillStyle = '#232c40';
      g.beginPath();
      g.roundRect(L.x - RAIL, L.y - RAIL, L.w + RAIL * 2, L.h + RAIL * 2, 13);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.16)';
      g.stroke();
      g.fillStyle = floor(0, L.y, 0, L.y + L.h);
      g.fillRect(L.x, L.y, L.w, L.h);
    } else {
      const [fa, fb, fc, fd] = [P(0, 0), P(TW, 0), P(TW, TH), P(0, TH)];
      const up = (q, dx = 0, dy = 0) => ({ x: q.x + dx, y: q.y - L.wall + dy });
      const [ra, rb] = [up(fa), up(fb)];
      const [a, b, c, d] = [up(fa, -RAIL, -4), up(fb, RAIL, -4), { x: fc.x + RAIL, y: fc.y + RAIL }, { x: fd.x - RAIL, y: fd.y + RAIL }];
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.8)';
      g.shadowBlur = 30;
      g.shadowOffsetY = 10;
      quad(g, [a, b, { x: c.x, y: c.y + L.lip }, { x: d.x, y: d.y + L.lip }], '#0a0f1a');
      g.restore();
      const lip = g.createLinearGradient(0, d.y, 0, d.y + L.lip);
      lip.addColorStop(0, '#26324a');
      lip.addColorStop(0.45, '#131b2c');
      lip.addColorStop(1, '#080c15');
      quad(g, [d, c, { x: c.x, y: c.y + L.lip }, { x: d.x, y: d.y + L.lip }], lip);
      for (const [x0, x1, rgb] of [[d.x + 18, w / 2 - 8, TEAL], [w / 2 + 8, c.x - 18, VIOLET]]) {
        const y = d.y + L.lip * 0.5;
        g.fillStyle = `rgba(${rgb}, 0.16)`;
        g.fillRect(x0, y - 3, x1 - x0, 6);
        g.fillStyle = `rgba(${rgb}, 0.85)`;
        g.fillRect(x0, y - 1, x1 - x0, 2);
      }
      const deck = g.createLinearGradient(0, a.y, 0, d.y);
      deck.addColorStop(0, '#1b2435');
      deck.addColorStop(1, '#2c384f');
      quad(g, [a, b, c, d], deck, 'rgba(255,255,255,0.2)');
      quad(g, [fa, fb, fc, fd], floor(fd.x, 0, fc.x, 0));
      quad(g, [ra, rb, fb, fa], '#1a2438', 'rgba(255,255,255,0.1)');
      g.save();
      g.beginPath();
      for (const [i, p] of [fa, fb, fc, fd].entries()) if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
      g.clip();
      glow(g, w / 2, (fa.y + fd.y) / 2 - 20, w * 0.36, '148, 170, 220', 0.09);
      glow(g, fa.x, (fa.y + fd.y) / 2, w * 0.2, TEAL, 0.2);
      glow(g, fb.x, (fa.y + fd.y) / 2, w * 0.2, VIOLET, 0.22);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.3)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(fd.x, fd.y);
      g.lineTo(fc.x, fc.y);
      g.stroke();
    }
    const line = (x0, y0, x1, y1) => { const a = P(x0, y0); const b = P(x1, y1); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); };
    g.strokeStyle = 'rgba(255,255,255,0.045)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < 10; i++) line((TW * i) / 10, 0, (TW * i) / 10, TH);
    for (let i = 1; i < 6; i++) line(0, (TH * i) / 6, TW, (TH * i) / 6);
    g.stroke();
    for (const [x, rgb] of [[0, TEAL], [TW, VIOLET]]) {
      g.strokeStyle = `rgba(${rgb}, 0.22)`;
      g.lineWidth = 9;
      g.beginPath();
      line(x, 0, x, TH);
      g.stroke();
      g.strokeStyle = `rgba(${rgb}, 0.95)`;
      g.lineWidth = 2.4;
      g.stroke();
    }
    g.strokeStyle = 'rgba(226,232,240,0.24)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; const p = P(TW / 2 + Math.cos(a) * 78, TH / 2 + Math.sin(a) * 78); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
    g.stroke();
    g.setLineDash([9, 9]);
    g.beginPath();
    line(TW / 2, 6, TW / 2, TH / 2 - 82);
    line(TW / 2, TH / 2 + 82, TW / 2, TH - 6);
    g.stroke();
  }

  function text(str, x, y, font, color, turned) {
    ctx.save();
    ctx.translate(x, y);
    if (turned) ctx.rotate(Math.PI);
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  /** Points, name and the way to seven lie on the table itself, so nothing takes room away from it. */
  function scores(s, names) {
    const colors = ['#5eead4', '#b7a2ff'];
    const big = v.portrait ? 112 : clamp(stage.h * 0.25, 76, 190);
    const small = v.portrait || stage.h < 430 ? 16 : 19;
    for (const side of [0, 1]) {
      const p = s.pads[side];
      const at = P(TW * (side ? 0.755 : 0.245), TH / 2);
      const turned = side === 1 && v.both && v.portrait;
      const d = turned ? -1 : 1;
      text(String(p.score), at.x, at.y - d * small, `800 ${Math.round(big)}px ${DISPLAY}`, `rgba(${RGB[side]}, 0.3)`, turned);
      const name = names[side].length > 18 ? `${names[side].slice(0, 17)}…` : names[side];
      const y = at.y + d * big * 0.42;
      text(name, at.x, y, `600 ${small}px ${SANS}`, colors[side], turned);
      ctx.fillStyle = colors[side];
      for (let i = 0; i < WIN; i++) {
        ctx.globalAlpha = i < p.score ? 0.9 : 0.2;
        ctx.beginPath();
        ctx.roundRect(at.x + d * (i - (WIN - 1) / 2) * 17 - 6.5, y + d * (small + 5) - 3, 13, 6, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function paddle(s, side, y) {
    const p = s.pads[side];
    const armed = p.armed || p.smash > 0;
    const x = PAD_X[side];
    if (v.portrait) {
      const c = P(x, y);
      const len = p.h * L.v;
      const th = THICK * L.s;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.x, c.y, len * 0.85, armed ? '251, 191, 36' : RGB[side], 0.26);
      ctx.globalCompositeOperation = 'source-over';
      bevel(ctx, c.x - len / 2, c.y - th / 2 - 2, len, th, armed ? '#fbbf24' : side ? '#8b5cf6' : '#2dd4bf', th * 0.42, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.roundRect(c.x - len * 0.24, c.y - 3.5, len * 0.48, 3, 1.5);
      ctx.fill();
      return;
    }
    const [x0, x1, y0, y1] = [x - THICK / 2, x + THICK / 2, y - p.h / 2, y + p.h / 2];
    const [top, side0, front] = armed ? ['#fde047', '#fb923c', '#c2570c'] : side ? ['#b9a4ff', '#7c3aed', '#4c1d95'] : ['#74f0dc', '#0d9488', '#115e59'];
    const m = P(x, y);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.x, m.y, p.h * 0.95 * L.v, armed ? '251, 146, 60' : RGB[side], 0.24);
    ctx.globalCompositeOperation = 'source-over';
    quad(ctx, [P(x0 + 3, y0 + 3), P(x1 + 6, y0 + 3), P(x1 + 6, y1 + 5), P(x0 + 3, y1 + 5)], 'rgba(0,0,0,0.5)');
    const Z0 = 1;
    const Z1 = 19;
    if (side === 0) quad(ctx, [P(x1, y0, Z0), P(x1, y1, Z0), P(x1, y1, Z1), P(x1, y0, Z1)], side0);
    else quad(ctx, [P(x0, y1, Z0), P(x0, y0, Z0), P(x0, y0, Z1), P(x0, y1, Z1)], side0);
    quad(ctx, [P(x0, y1, Z0), P(x1, y1, Z0), P(x1, y1, Z1), P(x0, y1, Z1)], front);
    quad(ctx, [P(x0, y0, Z1), P(x1, y0, Z1), P(x1, y1, Z1), P(x0, y1, Z1)], top, 'rgba(255,255,255,0.7)');
    const a = P(x, y - p.h * 0.28, Z1);
    const b = P(x, y + p.h * 0.28, Z1);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2.6 * L.s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function gate(g) {
    const [color, label, rgb] = GATES[g.kind];
    const f = P(g.x, g.y);
    const m = P(g.x, g.y, 13 + Math.sin(time * 4) * 2.5);
    const r = GATE * m.s;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, r * 0.9, r * 0.42, 0, 0, 7);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.x, m.y, r * 2.4, rgb, 0.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(8,11,20,0.72)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.4 * m.s;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, r, r * (v.portrait ? 1 : 0.84), 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    text(label, m.x, m.y + 1, `800 ${19 * m.s}px ${SANS}`, '#f8fafc');
  }

  function puck(b, alpha) {
    const x = b.px + (b.x - b.px) * alpha;
    const y = b.py + (b.y - b.py) * alpha;
    const z = b.power ? 10.5 : 7;
    b.trail.forEach(([tx, ty, spin, power], i) => {
      const f = (i + 1) / b.trail.length;
      const p = P(tx, ty, z * 0.85);
      ctx.globalAlpha = f * 0.36;
      ctx.fillStyle = power ? '#fb923c' : Math.abs(spin) > 1.2 ? (spin > 0 ? '#38bdf8' : '#f472b6') : '#94a3b8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, R * p.s * (0.35 + 0.55 * f), 0, 7);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    const f = P(x + (v.portrait ? 0 : 4), y + 4);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, f.x, f.y, 52 * f.s, b.power ? '251, 146, 60' : '200, 220, 255', b.power ? 0.42 : 0.2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, R * f.s * 1.05, R * f.s * 0.62, 0, 0, 7);
    ctx.fill();
    const p = P(x, y, z);
    const r = R * p.s;
    sphere(ctx, p.x, p.y, r, b.power ? '#fde047' : '#f8fafc', 0);
    if (Math.abs(b.spin) > 0.65) {
      const a = time * b.spin * 5.5;
      ctx.strokeStyle = b.spin > 0 ? 'rgba(56,189,248,0.85)' : 'rgba(244,114,182,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.26, a, a + Math.PI * 0.85);
      ctx.stroke();
    }
  }

  function draw(s, alpha, dt, { names, hint, turnHint, quietScores, tip, tipFade }) {
    if (dt > 0) {
      time += dt;
      shake = Math.max(0, shake - dt * 28);
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      particles = particles.filter((p) => p.life > 0);
      for (const f of flashes) f.life -= dt;
      flashes = flashes.filter((f) => f.life > 0);
    }
    if (stale) drawTable();
    const { dpr } = stage;
    const sh = quiet ? 0 : shake * L.s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#080a13';
    if (sh) ctx.fillRect(0, 0, stage.canvas.width, stage.canvas.height);
    const jx = (Math.random() - 0.5) * sh;
    const jy = (Math.random() - 0.5) * sh;
    ctx.drawImage(table, jx * dpr, jy * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, jx * dpr, jy * dpr);

    if (s.phase !== 'idle' && !quietScores) scores(s, names);
    if (tip && tipFade > 0 && !quietScores) {
      const c = P(TW / 2, v.portrait ? TH / 2 : TH * 0.92);
      ctx.globalAlpha = tipFade;
      text(tip, c.x, c.y + (v.portrait ? 92 * L.u + 42 : 0), `500 ${v.portrait || stage.h < 430 ? 15 : 17}px ${SANS}`, '#c6d0e0');
      ctx.globalAlpha = 1;
    }
    for (const f of flashes) {
      ctx.globalCompositeOperation = 'lighter';
      const p = P(f.x, f.y);
      glow(ctx, p.x, p.y, f.r * L.s, f.rgb, 0.5 * (f.life / f.max));
      ctx.globalCompositeOperation = 'source-over';
    }
    if (s.gate) gate(s.gate);
    for (const side of [0, 1]) { const p = s.pads[side]; paddle(s, side, p.py + (p.y - p.py) * alpha); }
    for (const b of s.balls) puck(b, alpha);

    if (s.phase === 'play' && !s.balls.length) {
      const c = P(TW / 2, TH / 2);
      ctx.strokeStyle = s.dir > 0 ? '#a78bfa' : '#5eead4';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 40 * L.s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(s.wait / 1.2, 0, 1));
      ctx.stroke();
      ctx.lineCap = 'butt';
      if (hint) text(hint, c.x, c.y + (turnHint ? -1 : 1) * 104 * L.s, `600 16px ${SANS}`, '#e2e8f0', turnHint);
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4.4, 4.4);
    }
    ctx.globalAlpha = 1;
  }

  function burst(x, y, color, n) {
    const p = P(x, y, 8);
    for (let i = 0; i < (quiet ? n / 3 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (70 + Math.random() * 230) * L.s;
      const life = 0.28 + Math.random() * 0.16;
      particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color });
    }
  }
  const colors = ['#5eead4', '#a78bfa'];

  return {
    v, layout, across, draw,
    get L() { return L; },
    turn(flip, both) { if (v.flip !== flip) stale = true; v.flip = flip; v.both = both; },
    clear() { particles = []; flashes = []; shake = 0; },
    event(kind, d) {
      if (kind === 'hit') {
        shake = Math.max(shake, d.hard ? 6 : 2.5);
        burst(d.x, d.y, d.hard ? '#fb923c' : colors[d.side], d.hard ? 18 : 9);
        flashes.push({ x: d.x, y: d.y, r: d.hard ? 200 : 115, rgb: d.hard ? '251, 146, 60' : RGB[d.side], life: 0.22, max: 0.22 });
      } else if (kind === 'goal') {
        shake = 8;
        burst(d.x, d.y, colors[d.side], 26);
        flashes.push({ x: d.side === 0 ? TW : 0, y: d.y, r: 430, rgb: RGB[d.side], life: 0.6, max: 0.6 });
      } else if (kind === 'gate') {
        if (d.kind === 'power') shake = Math.max(shake, 5);
        burst(d.x, d.y, GATES[d.kind][0], 18);
      }
    },
  };
}
