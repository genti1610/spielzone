// Shared High-DPI Canvas, 3D Shading Primitives, Fixed-Timestep Loop & Juice Utilities

/**
 * Creates a crisp Retina / High-DPI scaled 2D canvas inside `container`.
 * Logical coordinates stay `width` x `height`, while backing pixels scale by DPR.
 */
export function createHiDPICanvas(container, width, height) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.aspectRatio = `${width} / ${height}`;
  canvas.dataset.logicalW = String(width);
  canvas.dataset.logicalH = String(height);
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { canvas, ctx, width, height, dpr };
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
 * Draws a tactile 3D beveled block (great for Tetris, Block Blast, Bricks, Tiles, Walls).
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
 * Draws a studio-lit 3D shaded sphere (great for Agar, Slither segments, Balls, Tokens).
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

/**
 * Draws a clean, machined dark overlay for Start / Game Over screens (no slop).
 */
export function drawOverlayCard(ctx, W, H, { title, subtitle, hint, accent = '#56c2f0' }) {
  ctx.fillStyle = 'rgba(10, 11, 14, 0.76)';
  ctx.fillRect(0, 0, W, H);

  const cardW = Math.min(360, W - 48);
  const cardH = subtitle ? 164 : 136;
  const cx = (W - cardW) / 2;
  const cy = (H - cardH) / 2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.roundRect(cx, cy + 6, cardW, cardH, 14);
  ctx.fill();

  ctx.fillStyle = '#18191c';
  ctx.beginPath();
  ctx.roundRect(cx, cy, cardW, cardH, 14);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ededef';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, W / 2, cy + 46);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '500 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(subtitle, W / 2, cy + 80);
  }

  if (hint) {
    ctx.fillStyle = '#8e929c';
    ctx.font = '400 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(hint, W / 2, cy + (subtitle ? 120 : 94));
  }
  ctx.textAlign = 'left';
}
