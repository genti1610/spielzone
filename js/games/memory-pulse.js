// Memory Pulse — Dynamic grid expansion (2×2 → 2×3 at Lvl 5 → 3×3 at Lvl 10) + exponential speed
export function mountMemoryPulse(container, { onScore, sound }) {
  const W = 520;
  const H = 520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const PALETTE = [
    { base: '#0f4c49', lit: '#5eead4', freq: 261.6 },
    { base: '#123e5e', lit: '#38bdf8', freq: 293.7 },
    { base: '#3d2170', lit: '#a78bfa', freq: 329.6 },
    { base: '#5f152a', lit: '#fb7185', freq: 392.0 },
    { base: '#5c3c09', lit: '#fbbf24', freq: 440.0 },
    { base: '#14532d', lit: '#4ade80', freq: 523.3 },
    { base: '#5e2c11', lit: '#fb923c', freq: 587.3 },
    { base: '#5a1e5e', lit: '#e879f9', freq: 659.3 },
    { base: '#114e4a', lit: '#2dd4bf', freq: 784.0 },
  ];

  let sequence = [];
  let level = 1;
  let score = 0;
  let inputIdx = 0;
  let activePad = -1;
  let flashTimer = 0;
  let showing = false;
  let status = '';
  let banner = '';
  let paused = false;
  let gameOver = false;
  let timers = [];
  let padRects = [];
  let ripples = [];
  let rafId = 0;
  let lastTime = 0;

  function gridForLevel(lvl) {
    if (lvl >= 10) return { cols: 3, rows: 3 };
    if (lvl >= 5) return { cols: 3, rows: 2 };
    return { cols: 2, rows: 2 };
  }

  function computePads() {
    const { cols, rows } = gridForLevel(level);
    const padAreaTop = 82;
    const padAreaH = H - padAreaTop - 28;
    const padAreaW = W - 56;
    const gap = 14;
    const cellW = (padAreaW - gap * (cols - 1)) / cols;
    const cellH = (padAreaH - gap * (rows - 1)) / rows;
    const size = Math.min(cellW, cellH);
    const totalW = size * cols + gap * (cols - 1);
    const totalH = size * rows + gap * (rows - 1);
    const startX = (W - totalW) / 2;
    const startY = padAreaTop + (padAreaH - totalH) / 2;

    padRects = [];
    for (let i = 0; i < cols * rows; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      padRects.push({
        x: startX + c * (size + gap),
        y: startY + r * (size + gap),
        w: size,
        h: size,
        ...PALETTE[i],
        label: String(i + 1),
      });
    }
  }

  function clearTimers() {
    for (const t of timers) clearTimeout(t);
    timers = [];
  }

  function schedule(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }

  function triggerPad(idx, dur = 300) {
    const p = padRects[idx];
    if (!p) return;
    activePad = idx;
    flashTimer = dur / 1000;
    sound.tone(p.freq, dur / 1000, 'triangle', 0.12);
    ripples.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, r: p.w * 0.25, maxR: p.w * 0.72, life: 0.35, color: p.lit });
  }

  function playSequence() {
    showing = true;
    inputIdx = 0;
    status = `Level ${level} · Merke dir ${sequence.length} Felder`;
    // Exponential tempo ramp per level
    const stepMs = Math.max(195, Math.round(540 * Math.pow(0.91, level - 1)));
    const flashMs = Math.max(115, Math.round(stepMs * 0.62));

    sequence.forEach((padIdx, i) => {
      schedule(() => {
        if (paused || gameOver) return;
        triggerPad(padIdx, flashMs);
      }, 420 + i * stepMs);
    });

    schedule(() => {
      showing = false;
      banner = '';
      status = `Du bist dran (${sequence.length})`;
    }, 450 + sequence.length * stepMs);
  }

  function nextRound() {
    const prevGrid = gridForLevel(level);
    level += 1;
    const newGrid = gridForLevel(level);

    if (newGrid.cols !== prevGrid.cols || newGrid.rows !== prevGrid.rows) {
      computePads();
      banner = `${newGrid.cols * newGrid.rows} Felder freigeschaltet!`;
      sound.powerup();
      // Keep sequence valid on expanded grid and add a fresh pad from the new tier
      sequence.push(Math.floor(Math.random() * padRects.length));
    } else {
      sequence.push(Math.floor(Math.random() * padRects.length));
    }
    playSequence();
  }

  function handlePad(idx) {
    if (gameOver) {
      restart();
      return;
    }
    if (paused || showing) return;
    triggerPad(idx, 180);

    if (idx === sequence[inputIdx]) {
      inputIdx += 1;
      if (inputIdx === sequence.length) {
        score += level * 15 + (padRects.length - 4) * 10;
        onScore(score);
        status = 'Richtig!';
        schedule(nextRound, 520);
      } else {
        status = `Weiter… (${inputIdx}/${sequence.length})`;
      }
    } else {
      gameOver = true;
      sound.gameover();
      status = 'Daneben! Klick oder Taste für Neustart';
    }
  }

  function restart() {
    clearTimers();
    level = 1;
    score = 0;
    inputIdx = 0;
    activePad = -1;
    ripples = [];
    banner = '';
    gameOver = false;
    computePads();
    sequence = [Math.floor(Math.random() * padRects.length)];
    onScore(0);
    playSequence();
  }

  function draw() {
    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(0, 0, W, H);

    // Header info
    ctx.textAlign = 'center';
    ctx.fillStyle = gameOver ? '#fb7185' : '#f1f5f9';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(status, W / 2, 34);

    // Progress bar for current input
    const barW = 240;
    const barX = (W - barW) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(barX, 48, barW, 6, 3);
    ctx.fill();
    if (!showing && !gameOver && sequence.length > 0) {
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.roundRect(barX, 48, barW * (inputIdx / sequence.length), 6, 3);
      ctx.fill();
    }

    if (banner) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(banner, W / 2, 72);
    }

    // Pads
    padRects.forEach((p, i) => {
      const lit = activePad === i;
      ctx.fillStyle = lit ? p.lit : p.base;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 14);
      ctx.fill();

      ctx.strokeStyle = lit ? '#ffffff' : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = lit ? 2.5 : 1;
      ctx.stroke();

      ctx.fillStyle = lit ? '#090b10' : 'rgba(241,245,249,0.55)';
      ctx.font = `700 ${padRects.length >= 9 ? 20 : 26}px system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2);
      ctx.textBaseline = 'alphabetic';
    });

    // Ripples
    for (const r of ripples) {
      const a = Math.max(0, r.life / 0.35);
      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) activePad = -1;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.life -= dt;
        r.r += (r.maxR - r.r) * Math.min(1, dt * 10);
        if (r.life <= 0) ripples.splice(i, 1);
      }
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const idx = padRects.findIndex((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
    if (idx !== -1) handlePad(idx);
  };

  const onKeyDown = (e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= padRects.length) handlePad(n - 1);
    else if (gameOver && (e.key === ' ' || e.key === 'Enter')) restart();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      clearTimers();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
