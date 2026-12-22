// Signalfolge — launchpad memory game with growing pad grid (4 -> 6 -> 9 -> 12 pads)
import { createHiDPICanvas, pointerToCanvas, drawOverlayCard, isPortrait, isTouch } from './engine.js';

// One tone per pad; the first four are far apart so the opening levels are easy to hear
const PADS = [
  { base: '#143c3b', lit: '#5eead4', f: 261.63 },
  { base: '#16334d', lit: '#56c2f0', f: 329.63 },
  { base: '#33275c', lit: '#a58be8', f: 392.0 },
  { base: '#4a1f2a', lit: '#e5664e', f: 523.25 },
  { base: '#4a3a14', lit: '#e8a33d', f: 440.0 },
  { base: '#17402b', lit: '#4fbf8e', f: 293.66 },
  { base: '#4a2a17', lit: '#f08a4b', f: 587.33 },
  { base: '#4a1f3e', lit: '#e86f9d', f: 659.25 },
  { base: '#2a3f12', lit: '#a3d65a', f: 783.99 },
  { base: '#123f4a', lit: '#4ed0e0', f: 880.0 },
  { base: '#3e2a55', lit: '#c49af0', f: 987.77 },
  { base: '#4a3a2a', lit: '#e0b48a', f: 1046.5 },
];

// Physical key positions, so German (ß ´) and US (- =) layouts both work
const KEY_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const KEY_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'ß', '´'];

function padCount(level) {
  if (level >= 13) return 12;
  if (level >= 9) return 9;
  if (level >= 5) return 6;
  return 4;
}

function gridFor(count, portrait) {
  if (count === 4) return { cols: 2, rows: 2 };
  if (count === 6) return portrait ? { cols: 2, rows: 3 } : { cols: 3, rows: 2 };
  if (count === 9) return { cols: 3, rows: 3 };
  return portrait ? { cols: 3, rows: 4 } : { cols: 4, rows: 3 };
}

// Time per step shrinks exponentially with the level
const stepTime = (level) => Math.max(0.23, 0.62 * Math.pow(0.92, level - 1));

export function mountSignalfolge(container, { onScore = () => {}, sound }) {
  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let portrait = false;
  let chassis = null;
  let pads = [];

  let phase = 'ready'; // 'ready' | 'watch' | 'input' | 'success' | 'over'
  let level = 1;
  let score = 0;
  let sequence = [];
  let inputIdx = 0;
  let shownIdx = 0; // steps already played back
  let clock = 0; // seconds spent in the current phase
  let wrong = -1;
  let notice = '';
  let lit = new Map(); // pad index -> remaining seconds
  let paused = false;
  let rafId = 0;
  let lastTime = 0;

  function layout() {
    const count = padCount(level);
    const { cols, rows } = gridFor(count, portrait);
    const top = portrait ? 146 : 128;
    const side = portrait ? 8 : 40;
    chassis = { x: side, y: top, w: W - side * 2, h: H - top - (portrait ? 10 : 18) };
    const inset = portrait ? 14 : 20;
    const gap = 14;
    let w = (chassis.w - inset * 2 - gap * (cols - 1)) / cols;
    let h = (chassis.h - inset * 2 - gap * (rows - 1)) / rows;
    // Keep pads close to square
    w = Math.min(w, h * 1.25);
    h = Math.min(h, w * 1.3);
    const sx = chassis.x + (chassis.w - w * cols - gap * (cols - 1)) / 2;
    const sy = chassis.y + (chassis.h - h * rows - gap * (rows - 1)) / 2;
    pads = [];
    for (let i = 0; i < count; i++) {
      pads.push({ x: sx + (i % cols) * (w + gap), y: sy + Math.floor(i / cols) * (h + gap), w, h, ...PADS[i] });
    }
  }

  function flash(i, secs) {
    lit.set(i, secs);
    sound.tone(pads[i].f, Math.max(0.14, secs), 'triangle', 0.1);
  }

  function setPhase(next) {
    phase = next;
    clock = 0;
  }

  function startWatch() {
    inputIdx = 0;
    shownIdx = 0;
    lit.clear();
    setPhase('watch');
  }

  function newGame(autoStart) {
    level = 1;
    score = 0;
    wrong = -1;
    notice = '';
    lit.clear();
    sequence = [Math.floor(Math.random() * 4)];
    inputIdx = 0;
    layout();
    onScore(0);
    if (autoStart) startWatch();
    else setPhase('ready');
  }

  function nextLevel() {
    const before = pads.length;
    level += 1;
    notice = '';
    if (padCount(level) !== before) {
      layout();
      sound.powerup();
      notice = `Jetzt ${pads.length} Pads`;
    }
    // Prefer showing off a fresh pad right after the grid grows
    sequence.push(notice ? before + Math.floor(Math.random() * (pads.length - before)) : Math.floor(Math.random() * pads.length));
    startWatch();
  }

  function press(i) {
    if (paused || phase !== 'input') return;
    if (i === sequence[inputIdx]) {
      flash(i, 0.24);
      inputIdx += 1;
      if (inputIdx === sequence.length) {
        score += level * 12 * Math.min(5, level);
        onScore(score);
        setPhase('success');
      }
    } else {
      lit.clear();
      wrong = i;
      setPhase('over');
      sound.gameover();
    }
  }

  // A tap or key that is not aimed at a pad: start or restart
  function advance() {
    if (paused) return;
    if (phase === 'ready') startWatch();
    else if (phase === 'over' && clock > 0.8) newGame(true);
  }

  const onDown = (e) => {
    if (paused || e.isPrimary === false) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (phase === 'ready' || phase === 'over') {
      advance();
      return;
    }
    const m = pointerToCanvas(e, canvas, W, H);
    const i = pads.findIndex((p) => m.x >= p.x - 6 && m.x <= p.x + p.w + 6 && m.y >= p.y - 6 && m.y <= p.y + p.h + 6);
    if (i >= 0) press(i);
  };

  const onKey = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      advance();
      return;
    }
    let i = KEY_CODES.indexOf(e.code);
    if (i < 0 && e.code.startsWith('Numpad')) i = Number(e.code.slice(6)) - 1;
    if (i >= 0 && i < pads.length) press(i);
  };

  function update(dt) {
    clock += dt;
    for (const [k, v] of lit) {
      if (v - dt <= 0) lit.delete(k);
      else lit.set(k, v - dt);
    }
    if (phase === 'watch') {
      const step = stepTime(level);
      const lead = notice ? 1.3 : 0.8;
      while (shownIdx < sequence.length && clock >= lead + shownIdx * step) {
        flash(sequence[shownIdx], step * 0.62);
        shownIdx += 1;
      }
      if (shownIdx === sequence.length && clock >= lead + sequence.length * step) {
        notice = '';
        setPhase('input');
        sound.click();
      }
    } else if (phase === 'success' && clock >= 0.9) {
      nextLevel();
    }
  }

  function text(str, x, y, { size = 13, weight = 600, color = '#eef0f5', align = 'center', mono = false, max } = {}) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${mono ? 'ui-monospace, Menlo, monospace' : 'system-ui, -apple-system, sans-serif'}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y, max);
  }

  function banner() {
    if (phase === 'watch') return { label: notice || 'Zuschauen', sub: isTouch() ? 'Pads noch nicht antippen' : 'Noch nicht klicken', color: '#e8a33d' };
    if (phase === 'input') return { label: 'Du bist dran', sub: `${inputIdx} von ${sequence.length}`, color: '#56c2f0' };
    if (phase === 'success') return { label: 'Richtig', sub: 'Die Folge wird länger', color: '#4fbf8e' };
    if (phase === 'over') return { label: 'Falsches Pad', sub: 'Gestrichelt markiert: das richtige', color: '#e5664e' };
    return { label: 'Bereit', sub: 'Merke dir die Folge und spiele sie nach', color: '#8b93a3' };
  }

  function draw() {
    ctx.fillStyle = '#0f1013';
    ctx.fillRect(0, 0, W, H);
    const side = chassis.x;

    text(`Stufe ${level}`, side + 4, 22, { size: 18, align: 'left' });
    text(`Folge ${sequence.length}`, W - side - 4, 22, { size: 13, color: '#8b93a3', align: 'right', mono: true });

    const b = banner();
    const by = 40;
    const bh = portrait ? 66 : 58;
    ctx.fillStyle = '#181b21';
    ctx.beginPath();
    ctx.roundRect(side, by, W - side * 2, bh, 12);
    ctx.fill();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(b.label, W / 2, by + bh * 0.36, { size: 22, weight: 800, color: b.color });
    text(b.sub, W / 2, by + bh * 0.74, { size: 13, color: '#aab1c0', max: W - side * 2 - 20 });

    // Progress: playback position while watching, entered steps while playing
    const n = sequence.length;
    const done = phase === 'watch' ? shownIdx : inputIdx;
    const dotGap = Math.min(18, (W - side * 2 - 16) / n);
    const dotY = by + bh + 14;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < done ? b.color : '#2c3039';
      ctx.beginPath();
      ctx.arc(W / 2 - ((n - 1) * dotGap) / 2 + i * dotGap, dotY, Math.min(5, dotGap * 0.34), 0, Math.PI * 2);
      ctx.fill();
    }

    const c = chassis;
    ctx.fillStyle = '#1d2027';
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 20);
    ctx.fill();
    ctx.strokeStyle = phase === 'input' ? 'rgba(86,194,240,0.55)' : 'rgba(255,255,255,0.09)';
    ctx.lineWidth = phase === 'input' ? 2 : 1;
    ctx.stroke();

    pads.forEach((p, i) => {
      const on = lit.has(i);
      const sink = on ? 4 : 0;
      ctx.fillStyle = '#0a0b0d';
      ctx.beginPath();
      ctx.roundRect(p.x - 4, p.y - 4, p.w + 8, p.h + 10, 18);
      ctx.fill();
      ctx.fillStyle = on ? p.lit : p.base;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y + sink, p.w, p.h - sink, 14);
      ctx.fill();
      // Coloured cap stripe so pads stay identifiable while dark
      ctx.fillStyle = on ? 'rgba(255,255,255,0.75)' : p.lit;
      ctx.beginPath();
      ctx.roundRect(p.x + p.w * 0.3, p.y + 9 + sink, p.w * 0.4, 4, 2);
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.13)';
      ctx.lineWidth = on ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(p.x + 1, p.y + 1 + sink, p.w - 2, p.h - 2 - sink, 13);
      ctx.stroke();
      if (!isTouch()) {
        text(KEY_LABELS[i], p.x + p.w / 2, p.y + p.h / 2 + sink, {
          size: 17,
          color: on ? '#0a0b0d' : 'rgba(238,240,245,0.45)',
          mono: true,
        });
      }
      if (phase === 'over') {
        if (i === sequence[inputIdx]) {
          ctx.setLineDash([9, 7]);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(p.x + 7, p.y + 7, p.w - 14, p.h - 14, 9);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (i === wrong) {
          ctx.strokeStyle = '#e5664e';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 14);
          ctx.stroke();
        }
      }
    });

    if (phase === 'ready') {
      drawOverlayCard(ctx, W, H, {
        title: 'Signalfolge',
        subtitle: 'Folge merken, nachspielen',
        hint: isTouch() ? 'Tippen zum Starten' : 'Klick oder Leertaste zum Starten',
      });
    } else if (phase === 'over' && clock > 1.6) {
      // Delayed so the correct pad can be seen first
      drawOverlayCard(ctx, W, H, {
        title: 'Falsches Pad',
        subtitle: `Stufe ${level} · ${score} Punkte`,
        hint: isTouch() ? 'Tippen für eine neue Runde' : 'Klick oder Leertaste für neue Runde',
        accent: '#e5664e',
      });
    }
    ctx.textBaseline = 'alphabetic';
  }

  function loop(now) {
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
    lastTime = now;
    if (!paused) update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  // Pick portrait or landscape; rebuilt on restart if the stage changed shape
  function buildStage() {
    const tall = isPortrait(container);
    const ratio = container.clientHeight / Math.max(1, container.clientWidth);
    const w = tall ? 390 : 640;
    const h = tall ? Math.round(Math.max(560, Math.min(760, w * ratio))) : 560;
    if (canvas && w === W && h === H) return;
    removeStage();
    portrait = tall;
    W = w;
    H = h;
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.webkitTapHighlightColor = 'transparent';
    canvas.addEventListener('pointerdown', onDown);
  }

  function removeStage() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onDown);
    canvas.remove();
    canvas = null;
  }

  buildStage();
  window.addEventListener('keydown', onKey);
  newGame(false);
  rafId = requestAnimationFrame(loop);

  return {
    restart() {
      buildStage();
      newGame(false);
    },
    setPaused(v) {
      paused = Boolean(v);
      // An interrupted playback starts over, so nothing is missed
      if (!paused && phase === 'watch') startWatch();
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
      removeStage();
    },
  };
}
