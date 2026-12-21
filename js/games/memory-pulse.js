// Memory Pulse — Light & sound sequence game
export function mountMemoryPulse(container, { onScore, sound }) {
  const W = 460;
  const H = 460;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const pads = [
    { x: 34, y: 54, w: 184, h: 174, base: '#0f766e', lit: '#5eead4', freq: 330, label: '1' },
    { x: 242, y: 54, w: 184, h: 174, base: '#5b21b6', lit: '#a78bfa', freq: 440, label: '2' },
    { x: 34, y: 248, w: 184, h: 174, base: '#be123c', lit: '#fb7185', freq: 523, label: '3' },
    { x: 242, y: 248, w: 184, h: 174, base: '#b45309', lit: '#fbbf24', freq: 659, label: '4' },
  ];

  let sequence = [];
  let inputIdx = 0;
  let activePad = -1;
  let showing = false;
  let score = 0;
  let status = 'Merke dir die Reihenfolge';
  let paused = false;
  let gameOver = false;
  let timers = [];

  function clearTimers() {
    for (const t of timers) clearTimeout(t);
    timers = [];
  }

  function schedule(fn, ms) {
    const id = setTimeout(fn, ms);
    timers.push(id);
  }

  function flash(padIdx, dur = 320) {
    activePad = padIdx;
    sound.tone(pads[padIdx].freq, dur / 1000, 'triangle', 0.12);
    draw();
    schedule(() => {
      if (activePad === padIdx) activePad = -1;
      draw();
    }, dur);
  }

  function playSequence() {
    showing = true;
    inputIdx = 0;
    status = `Runde ${sequence.length} — Beobachten…`;
    draw();
    const stepMs = Math.max(300, 560 - sequence.length * 18);
    sequence.forEach((padIdx, i) => {
      schedule(() => {
        if (paused || gameOver) return;
        flash(padIdx, Math.floor(stepMs * 0.65));
      }, 360 + i * stepMs);
    });
    schedule(() => {
      showing = false;
      status = 'Du bist dran!';
      draw();
    }, 380 + sequence.length * stepMs);
  }

  function nextRound() {
    sequence.push(Math.floor(Math.random() * 4));
    playSequence();
  }

  function handlePad(idx) {
    if (gameOver) { restart(); return; }
    if (paused || showing) return;
    flash(idx, 200);
    if (idx === sequence[inputIdx]) {
      inputIdx += 1;
      if (inputIdx === sequence.length) {
        score = sequence.length;
        onScore(score * 10);
        status = 'Stark! Nächste Runde…';
        draw();
        schedule(nextRound, 650);
      }
    } else {
      gameOver = true;
      sound.gameover();
      status = 'Falsches Pad! Klicke für Neustart';
      draw();
    }
  }

  function restart() {
    clearTimers();
    sequence = [];
    inputIdx = 0;
    activePad = -1;
    score = 0;
    gameOver = false;
    onScore(0);
    nextRound();
  }

  function draw() {
    ctx.fillStyle = '#090d19';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = gameOver ? '#fb7185' : '#eef2ff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(status, W / 2, 32);

    pads.forEach((p, i) => {
      const isLit = activePad === i;
      ctx.fillStyle = isLit ? p.lit : p.base;
      ctx.shadowColor = isLit ? p.lit : 'transparent';
      ctx.shadowBlur = isLit ? 28 : 0;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 22);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = isLit ? '#0b0d14' : 'rgba(238,242,255,0.75)';
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2);
      ctx.textBaseline = 'alphabetic';
    });
  }

  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const idx = pads.findIndex((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
    if (idx !== -1) handlePad(idx);
  };

  const onKeyDown = (e) => {
    if (['1', '2', '3', '4'].includes(e.key)) handlePad(Number(e.key) - 1);
    else if (gameOver && (e.key === ' ' || e.key === 'Enter')) restart();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  restart();

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      clearTimers();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
