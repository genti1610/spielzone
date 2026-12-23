// Runs in the page before everything else: a clock the recorder can stop and move by hand, so every frame of a clip
// is exactly 1/30 s apart no matter how long the screenshot takes. Covers rAF, timers, Date, performance.now,
// CSS transitions/animations. Math.random is seeded, so a clip can be repeated.
(() => {
  const raf = window.requestAnimationFrame.bind(window);
  const RealDate = Date, base = RealDate.now();
  let now = 100, live = true, id = 1, last = 0;
  const frames = new Map(), timers = new Map(), anims = new WeakMap();
  let seed = Number(new URLSearchParams(location.search).get('seed')) || 7;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  performance.now = () => now;
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(base + now); } static now() { return Math.round(base + now); } };
  window.requestAnimationFrame = (fn) => { frames.set(++id, fn); return id; };
  window.cancelAnimationFrame = (n) => frames.delete(n);
  const add = (fn, ms, args, every) => { timers.set(++id, { at: now + Math.max(every ? 4 : 0, Number(ms) || 0), fn, args, every: every ? Math.max(4, Number(ms) || 0) : 0 }); return id; };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (n) => timers.delete(n);
  const run = (fn, ...a) => { try { typeof fn === 'function' && fn(...a); } catch (e) { console.error(e?.stack || e); } };
  function tick(ms) {
    const end = now + ms;
    for (let guard = 0; guard < 500; guard++) {
      let next = null, key = 0;
      for (const [k, t] of timers) if (t.at <= end && (!next || t.at < next.at)) { next = t; key = k; }
      if (!next) break;
      now = Math.max(now, next.at);
      if (next.every) next.at = now + next.every; else timers.delete(key);
      run(next.fn, ...next.args);
    }
    now = end;
    const due = [...frames.values()]; frames.clear();
    for (const fn of due) run(fn, now);
  }
  function animate() {
    for (const a of document.getAnimations()) {
      let from = anims.get(a);
      if (from === undefined) { a.pause(); from = now - (Number(a.currentTime) || 0); anims.set(a, from); }
      const stop = a.effect?.getComputedTiming().endTime ?? 0;
      if (now - from >= stop) { try { a.finish(); } catch { a.currentTime = now - from; } } else a.currentTime = now - from;
    }
  }
  const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const loop = (t) => { if (live) tick(Math.min(50, Math.max(1, t - (last || t - 16)))); last = t; raf(loop); };
  raf(loop);
  window.__clock = {
    get now() { return now; }, reseed(n) { seed = n; },
    stop() { live = false; }, start() { live = true; last = 0; },
    async advance(ms, step = 1000 / 60) { for (let left = ms; left > 0.01; left -= step) { tick(Math.min(step, left)); await breathe(); animate(); } },
  };
})();
