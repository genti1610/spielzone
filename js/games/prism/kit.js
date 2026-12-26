// Shared by Prism Breaker, Cyber Duel and Neon Drift: the original block and ball look, a canvas that fills
// the whole stage, seeded random numbers and the styles of the start and result screens.
import { locale } from '../../i18n.js';

export const SANS = '"Figtree", system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY = '"Bricolage Grotesque", "Figtree", system-ui, sans-serif';

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const fmt = (n) => Math.floor(n).toLocaleString(locale());
export const isTouch = () => matchMedia('(pointer: coarse)').matches;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function safeInsets(el) {
  const s = el ? getComputedStyle(el) : null;
  return {
    l: parseFloat(s?.getPropertyValue('--sal')) || 0,
    r: parseFloat(s?.getPropertyValue('--sar')) || 0,
    b: parseFloat(s?.getPropertyValue('--sab')) || 0,
  };
}

/** Small seeded generator: the same seed gives the same numbers on every device. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A room (and every round of a group) has its own code, so everybody gets the same seed without waiting. */
export function hashText(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

/** Tactile bevelled block. */
export function bevel(ctx, x, y, w, h, color, radius = 5, elevation = 3) {
  const path = (px, py, pw, ph, r) => { ctx.beginPath(); ctx.roundRect(px, py, pw, ph, r); };
  if (elevation > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    path(x, y + elevation, w, h, radius);
    ctx.fill();
  }
  ctx.fillStyle = color;
  path(x, y, w, h, radius);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.04)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  path(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1), Math.max(1, radius - 0.5));
  ctx.stroke();
}

/** Studio-lit ball. */
export function sphere(ctx, x, y, r, color, shadow = 3) {
  if (r <= 0.5) return;
  if (shadow > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.arc(x + shadow * 0.4, y + shadow, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  const hl = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.05, x, y, r);
  hl.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  hl.addColorStop(0.35, 'rgba(255, 255, 255, 0.12)');
  hl.addColorStop(0.78, 'rgba(0, 0, 0, 0.05)');
  hl.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  ctx.fillStyle = hl;
  ctx.fill();
}

/** Soft light, meant for globalCompositeOperation 'lighter'. */
export function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(0.4, `rgba(${rgb}, ${alpha * 0.35})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/**
 * A canvas over the whole root element that follows its size and orientation.
 * onSize(w, h) gets CSS pixels, before the next frame is drawn.
 */
export function createStage(root, onSize, onDraw) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;border-radius:0';
  root.prepend(canvas);
  const ctx = canvas.getContext('2d', { alpha: false });
  const stage = { canvas, ctx, w: 0, h: 0, dpr: 1, destroy };
  function fit() {
    const w = Math.max(1, root.clientWidth);
    const h = Math.max(1, root.clientHeight);
    // sharp, but never more than about three million pixels to fill
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5, Math.max(1, Math.sqrt(3e6 / (w * h))));
    if (w === stage.w && h === stage.h && dpr === stage.dpr) return;
    Object.assign(stage, { w, h, dpr });
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    onSize(w, h);
    if (stage.ready) onDraw();
  }
  let rotateRaf = 0;
  const onRotate = () => {
    fit();
    cancelAnimationFrame(rotateRaf);
    rotateRaf = requestAnimationFrame(fit);
  };
  const observer = new ResizeObserver(fit);
  observer.observe(root);
  window.addEventListener('orientationchange', onRotate);
  window.visualViewport?.addEventListener('resize', fit);
  function destroy() {
    cancelAnimationFrame(rotateRaf);
    observer.disconnect();
    window.removeEventListener('orientationchange', onRotate);
    window.visualViewport?.removeEventListener('resize', fit);
    canvas.remove();
  }
  stage.fit = fit;
  return stage;
}

/** Screens on top of the running picture. p = class prefix of the game, a = accent, ink = text on the accent. */
export const screenCss = (p, a, ink, bg) => `
.${p}{position:absolute;inset:0;overflow:hidden;background:${bg};color:#eef1f7;font-family:${SANS};font-size:16px;line-height:1.4;text-align:center;-webkit-user-select:none;user-select:none;touch-action:none;container-type:size;--sal:env(safe-area-inset-left,0px);--sar:env(safe-area-inset-right,0px);--sab:env(safe-area-inset-bottom,0px)}
.${p} *{box-sizing:border-box}
.${p} [hidden]{display:none!important}
.${p} p{margin:0}
.${p}-head h2{margin:0}
.${p} button{font:inherit;color:inherit;margin:0;border:0;padding:0 16px;min-height:48px;border-radius:10px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.${p} button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.${p}-screen{position:absolute;inset:0;display:flex;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:20px max(20px,calc(12px + var(--sar))) max(20px,calc(12px + var(--sab))) max(20px,calc(12px + var(--sal)));background:radial-gradient(120% 90% at 50% 50%,${bg}e6 0%,${bg}b8 42%,${bg}66 100%)}
.${p}-box{width:min(400px,100%);margin:auto;display:flex;flex-direction:column;gap:14px}
.${p}-box h2{font-family:${DISPLAY};font-weight:800;font-size:clamp(40px,8.5cqmin,68px);line-height:.95;letter-spacing:-.035em;margin:0 -40px;overflow-wrap:break-word}
.${p}-sub{color:#d3dae6;font-size:16px;text-wrap:balance}
.${p}-num{font-family:${DISPLAY};font-weight:800;font-size:clamp(46px,11cqmin,84px);line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.${p} .${p}-go{background:${a};color:${ink};font-family:${DISPLAY};font-weight:700;font-size:22px;min-height:64px;border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 rgba(0,0,0,.22),0 14px 34px -14px ${a};transition:filter .15s,transform .1s}
.${p} .${p}-go:hover{filter:brightness(1.08)}
.${p} .${p}-go:active{transform:translateY(2px)}
.${p}-row{display:flex;gap:10px}
.${p}-row button{flex:1;background:#ffffff14;font-weight:600;box-shadow:inset 0 0 0 1px #ffffff29}
.${p}-row button:hover{background:#ffffff24}
.${p}-seg{display:flex;gap:4px;padding:4px;border-radius:12px;background:#0000004d;box-shadow:inset 0 0 0 1px #ffffff1f}
.${p}-seg button{flex:1;padding:0 6px;min-height:44px;background:none;font-weight:600;color:#c3cbd9;border-radius:9px}
.${p}-seg button:hover{color:#fff}
.${p}-seg button[aria-pressed=true]{background:#ffffff24;color:#fff;box-shadow:inset 0 0 0 1.5px ${a}}
.${p}-note{color:#c0c9d8;font-size:14px;text-wrap:balance}
@container (max-height:520px){.${p}-screen{padding:12px max(12px,calc(10px + var(--sar))) max(12px,calc(8px + var(--sab))) max(12px,calc(10px + var(--sal)))}.${p}-box{gap:9px}.${p}-box h2{font-size:34px}.${p}-num{font-size:44px}.${p} .${p}-go{min-height:52px;font-size:19px}.${p} button{min-height:44px}}
`;
