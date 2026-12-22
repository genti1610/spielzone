// Shared High-DPI Canvas, 3D Shading Primitives, Fixed-Timestep Loop & Juice Utilities

/**
 * Creates a crisp Retina / High-DPI scaled 2D canvas inside `container`.
 * Logical coordinates stay `width` x `height`, while backing pixels scale by DPR.
 */
export function createHiDPICanvas(container, width, height) {
  // Backing resolution follows the on-screen size, so upscaled canvases stay crisp.
  const fit = Math.min(container.clientWidth / width, container.clientHeight / height) || 1;
  const dpr = Math.min(Math.max((window.devicePixelRatio || 1) * fit, 1), 2.5);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.aspectRatio = `${width} / ${height}`;
  canvas.style.setProperty('--ratio', String(width / height));
  canvas.dataset.logicalW = String(width);
  canvas.dataset.logicalH = String(height);
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { canvas, ctx, width, height, dpr };
}

/** True when the play area is clearly taller than wide (phone held upright). */
export function isPortrait(container) {
  return container.clientHeight > container.clientWidth * 1.15;
}

/** True on devices whose primary pointer is a finger. */
export function isTouch() {
  return window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Converts a pointer/mouse event into logical canvas coordinates (0..width, 0..height).
 */
export function pointerToCanvas(e, canvas, logicalW, logicalH) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / Math.max(1, r.width)) * logicalW,
    y: ((e.clientY - r.top) / Math.max(1, r.height)) * logicalH,
  };
}

/**
 * Draws a tactile 3D beveled block (great for falling pieces, block puzzles, Bricks, Tiles, Walls).
 */
export function drawBevelBlock(ctx, x, y, w, h, color, radius = 5, elevation = 3) {
  // Contact drop shadow
  if (elevation > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.roundRect(x, y + elevation, w, h, radius);
    ctx.fill();
  }

  // Main body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();

  // Top-left specular highlight bevel
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.04)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();

  // Crisp inner rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1), Math.max(1, radius - 0.5));
  ctx.stroke();
}

/**
 * Draws a studio-lit 3D shaded sphere (great for cells, snake segments, Balls, Tokens).
 */
export function draw3DSphere(ctx, x, y, r, baseColor, shadowOffset = 3) {
  if (r <= 0.5) return;
  if (shadowOffset > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.arc(x + shadowOffset * 0.4, y + shadowOffset, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  const hl = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.05, x, y, r);
  hl.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  hl.addColorStop(0.35, 'rgba(255, 255, 255, 0.12)');
  hl.addColorStop(0.78, 'rgba(0, 0, 0, 0.05)');
  hl.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  ctx.fillStyle = hl;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Shared canvas UI tokens (the same values as styles.css).
export const UI = {
  well: '#0b0c0e',
  surface: '#17191e',
  raised: '#20232a',
  text: '#eef0f5',
  text2: '#a1a6b3',
  text3: '#858b9a',
  line: 'rgba(238, 240, 245, 0.08)',
  lineStrong: 'rgba(238, 240, 245, 0.15)',
  accent: '#56c2f0',
  accentInk: '#07131a',
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

/** Logical canvas units per CSS pixel, so text and radii keep their size on screen. */
export function uiScale(ctx) {
  const c = ctx.canvas;
  const logical = Number(c.dataset?.logicalW);
  if (!logical || !c.clientWidth) return 1;
  return Math.min(2.4, Math.max(0.75, logical / c.clientWidth));
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  // A line never ends on the separator dot.
  return lines.map((l) => l.replace(/^· | ·$/g, ''));
}

/**
 * The one overlay sheet for start and round-over screens: scrim, sheet, title, line, hint.
 * The accent colour is reserved for a new record.
 */
export function drawOverlayCard(ctx, W, H, { title, subtitle, hint }) {
  const u = uiScale(ctx);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 9, 12, 0.72)';
  ctx.fillRect(0, 0, W, H);

  const cardW = Math.min(340 * u, W - 32 * u);
  const textW = cardW - 40 * u;
  const blocks = [
    { text: title, size: 20, weight: 600, lh: 26, color: UI.text, gap: 0 },
    { text: subtitle, size: 14, weight: 400, lh: 20, color: title === 'Neuer Rekord' ? UI.accent : UI.text2, gap: 8 },
    { text: hint, size: 12, weight: 400, lh: 16, color: UI.text3, gap: 16 },
  ].filter((b) => b.text);

  let height = 48 * u;
  for (const b of blocks) {
    ctx.font = `${b.weight} ${b.size * u}px ${UI.sans}`;
    b.lines = wrapLines(ctx, b.text, textW);
    height += (b.gap + b.lines.length * b.lh) * u;
  }
  const x = (W - cardW) / 2;
  const y = Math.max(8 * u, (H - height) / 2);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = UI.surface;
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, height, 16 * u);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = UI.lineStrong;
  ctx.lineWidth = u;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cursor = y + 24 * u;
  for (const b of blocks) {
    cursor += b.gap * u;
    ctx.font = `${b.weight} ${b.size * u}px ${UI.sans}`;
    ctx.fillStyle = b.color;
    for (const line of b.lines) {
      ctx.fillText(line, W / 2, cursor + (b.lh * u) / 2, textW);
      cursor += b.lh * u;
    }
  }
  ctx.restore();
}

/**
 * The one in-canvas touch key. Give a rect {x, y, w, h} or a circle {x, y, r}.
 * `active` = held or selected, `enabled: false` greys the label.
 */
export function drawKey(ctx, b, label, { active = false, enabled = true, size } = {}) {
  const u = uiScale(ctx);
  const round = b.r !== undefined;
  const cx = round ? b.x : b.x + b.w / 2;
  const cy = round ? b.y : b.y + b.h / 2;
  const radius = Math.min(12 * u, round ? b.r : b.h / 2);
  const press = active && !round ? 2 * u : 0;
  const path = (dy) => {
    ctx.beginPath();
    if (round) ctx.arc(b.x, b.y + dy, b.r, 0, Math.PI * 2);
    else ctx.roundRect(b.x, b.y + dy, b.w, b.h, radius);
  };
  ctx.save();
  if (!round) {
    path(2 * u);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();
  }
  path(press);
  ctx.fillStyle = 'rgba(23, 25, 30, 0.86)';
  ctx.fill();
  if (active) {
    ctx.fillStyle = 'rgba(86, 194, 240, 0.24)';
    ctx.fill();
  }
  ctx.strokeStyle = active ? UI.accent : UI.lineStrong;
  ctx.lineWidth = u;
  ctx.stroke();
  ctx.fillStyle = !enabled ? UI.text3 : active ? UI.accent : UI.text;
  ctx.font = `700 ${(size || 13) * u}px ${UI.sans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + press, (round ? b.r * 2 : b.w) - 8 * u);
  ctx.restore();
}
