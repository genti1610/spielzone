// Memory Pulse — hardware launchpad memory game with growing pad grid (2x2 -> 3x2 -> 3x3 -> 4x3)
import { createHiDPICanvas, pointerToCanvas, drawOverlayCard } from './engine.js';

const PADS = [
  { base: '#143c3b', lit: '#5eead4', f: 261.63 },
  { base: '#16334d', lit: '#56c2f0', f: 293.66 },
  { base: '#33275c', lit: '#a58be8', f: 329.63 },
  { base: '#4a1f2a', lit: '#e5664e', f: 392.0 },
  { base: '#4a3a14', lit: '#e8a33d', f: 440.0 },
  { base: '#17402b', lit: '#4fbf8e', f: 523.25 },
  { base: '#4a2a17', lit: '#f08a4b', f: 587.33 },
  { base: '#4a1f3e', lit: '#e86f9d', f: 659.25 },
  { base: '#2a3f12', lit: '#a3d65a', f: 783.99 },
  { base: '#123f4a', lit: '#4ed0e0', f: 880.0 },
  { base: '#3e2a55', lit: '#c49af0', f: 987.77 },
  { base: '#4a3a2a', lit: '#e0b48a', f: 1046.5 },
];

function gridFor(level) {
  if (level >= 15) return { cols: 4, rows: 3 };
  if (level >= 10) return { cols: 3, rows: 3 };
  if (level >= 5) return { cols: 3, rows: 2 };
  return { cols: 2, rows: 2 };
}

export function mountMemoryPulse(container, { onScore = () => {}, getBest = () => 0, sound }) {
  const W = 640;
  const H = 560;
  const { canvas, ctx } = createHiDPICanvas(container, W, H);

  let level = 1;
  let score = 0;
  let streak = 0;
  let sequence = [];
  let inputIdx = 0;
  let showing = false;
  let pads = [];
  let lit = new Map(); // idx -> remaining seconds
  let pressed = -1;
  let status = '';
  let note = '';
  let gameOver = false;
  let paused = false;
  let timers = [];
  let rafId = 0;
  let lastTime = 0;

  function layout() {
    const { cols, rows } = gridFor(level);
    const chassisX = 40;
    const chassisY = 86;
    const chassisW = W - 80;
    const chassisH = H - 86 - 36;
    const pad = 22;
    const gap = 14;
    const size = Math.min(
      (chassisW - pad * 2 - gap * (cols - 1)) / cols,
      (chassisH - pad * 2 - gap * (rows - 1)) / rows
    );
    const totalW = size * cols + gap * (cols - 1);
    const totalH = size * rows + gap * (rows - 1);
    const sx = chassisX + (chassisW - totalW) / 2;
    const sy = chassisY + (chassisH - totalH) / 2;
    pads = [];
    for (let i = 0; i < cols * rows; i++) {
      pads.push({
        x: sx + (i % cols) * (size + gap),
        y: sy + Math.floor(i / cols) * (size + gap),
        w: size,
        h: size,
        ...PADS[i],
        n: i + 1,
      });
    }
    return { chassisX, chassisY, chassisW, chassisH };
  }
  let chassis = layout();

  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  function flash(i, secs, silent = false) {
    lit.set(i, secs);
    if (!silent) sound.tone(pads[i].f, Math.max(0.12, secs), 'triangle', 0.1);
  }

  function playSequence() {
    showing = true;
    inputIdx = 0;
    status = `Stufe ${level}`;
    note = 'Merken';
    const step = Math.max(190, Math.round(560 * Math.pow(0.93, level - 1)));
    sequence.forEach((p, i) => {
      later(() => { if (!paused && !gameOver) flash(p, step * 0.62 / 1000); }, 520 + i * step);
    });
    later(() => { showing = false; note = 'Du bist dran'; }, 560 + sequence.length * step);
  }

  function nextRound() {
    const prevGrid = gridFor(level);
    level += 1;
    const g = gridFor(level);
    if (g.cols !== prevGrid.cols || g.rows !== prevGrid.rows) {
      chassis = layout();
      sound.powerup();
      note = `${g.cols * g.rows} Pads`;
    }
    sequence.push(Math.floor(Math.random() * pads.length));
    playSequence();
  }

  function press(i) {
    if (gameOver) { restart(); return; }
    if (paused || showing || i < 0) return;
    pressed = i;
    later(() => { if (pressed === i) pressed = -1; }, 140);
    flash(i, 0.22);
    if (i === sequence[inputIdx]) {
      inputIdx += 1;
      if (inputIdx === sequence.length) {
        streak += 1;
        score += level * 12 * Math.min(5, streak);
        onScore(score);
        note = 'Richtig';
        later(nextRound, 600);
      }
    } else {
      gameOver = true;
      sound.gameover();
    }
  }

  function restart() {
    clearTimers();
    level = 1;
    score = 0;
    streak = 0;
    lit.clear();
    pressed = -1;
    gameOver = false;
    chassis = layout();
    sequence = [Math.floor(Math.random() * pads.length)];
    onScore(0);
    playSequence();
  }

  function draw() {
    ctx.fillStyle = '#0f1013';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef0f5';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(status, 40, 44);
    ctx.fillStyle = '#7c8291';
    ctx.font = '500 13px ui-monospace, Menlo, monospace';
    ctx.fillText(note, 40, 66);

    // LED progress strip
    const total = Math.max(sequence.length, 1);
    const stripX = W - 40 - 220;
    for (let i = 0; i < Math.min(total, 22); i++) {
      const w = 220 / Math.min(total, 22) - 3;
      ctx.fillStyle = i < inputIdx && !showing ? '#56c2f0' : '#23262d';
      ctx.beginPath();
      ctx.roundRect(stripX + i * (w + 3), 44, w, 6, 3);
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7c8291';
    ctx.font = '500 12px ui-monospace, Menlo, monospace';
    ctx.fillText(`${sequence.length} Schritte`, W - 40, 70);
    ctx.textAlign = 'left';

    // Chassis
    const c = chassis;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(c.chassisX, c.chassisY + 6, c.chassisW, c.chassisH, 22);
    ctx.fill();
    const g = ctx.createLinearGradient(0, c.chassisY, 0, c.chassisY + c.chassisH);
    g.addColorStop(0, '#2a2d34');
    g.addColorStop(1, '#17191e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(c.chassisX, c.chassisY, c.chassisW, c.chassisH, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.stroke();

    pads.forEach((p, i) => {
      const t = lit.get(i) || 0;
      const on = t > 0;
      const depth = on || pressed === i ? 1 : 5;
      // Well
      ctx.fillStyle = '#0a0b0d';
      ctx.beginPath();
      ctx.roundRect(p.x - 5, p.y - 5, p.w + 10, p.h + 10, 18);
      ctx.fill();
      // Pad body
      const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, on ? p.lit : p.base);
      grad.addColorStop(1, on ? p.lit : '#0e1014');
      ctx.fillStyle = on ? p.lit : p.base;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y + (5 - depth), p.w, p.h - (5 - depth), 14);
      ctx.fill();
      if (!on) {
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.35;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // Specular top edge
      ctx.strokeStyle = on ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(p.x + 1, p.y + (5 - depth) + 1, p.w - 2, p.h - (5 - depth) - 2, 13);
      ctx.stroke();
      // Subsurface glow
      if (on) {
        const rg = ctx.createRadialGradient(p.x + p.w / 2, p.y + p.h / 2, 4, p.x + p.w / 2, p.y + p.h / 2, p.w * 0.7);
        rg.addColorStop(0, 'rgba(255,255,255,0.55)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 14);
        ctx.fill();
      }
      ctx.fillStyle = on ? '#0a0b0d' : 'rgba(238,240,245,0.38)';
      ctx.font = '600 16px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(p.n), p.x + p.w / 2, p.y + p.h / 2 + 6);
      ctx.textAlign = 'left';
    });

    if (gameOver) drawOverlayCard(ctx, W, H, { title: 'Falsches Pad', subtitle: `Stufe ${level} · ${score} Punkte`, hint: 'Klick für neue Runde' });
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      for (const [k, v] of lit) {
        const nv = v - dt;
        if (nv <= 0) lit.delete(k);
        else lit.set(k, nv);
      }
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onDown = (e) => {
    const m = pointerToCanvas(e, canvas, W, H);
    if (gameOver) { restart(); return; }
    const i = pads.findIndex((p) => m.x >= p.x && m.x <= p.x + p.w && m.y >= p.y && m.y <= p.y + p.h);
    if (i >= 0) press(i);
  };
  const onKey = (e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= pads.length) press(n - 1);
    else if (gameOver && (e.key === ' ' || e.key === 'Enter')) restart();
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('keydown', onKey);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; if (!v) lastTime = 0; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      clearTimers();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    },
  };
}
