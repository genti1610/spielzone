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
 * Draws a lacquered wooden block: solid lower edge, flat face, one crisp light strip on top.
 */
export function drawBevelBlock(ctx, x, y, w, h, color, radius = 5, elevation = 3) {
  const rounded = (rx, ry, rw, rh, r) => {
    ctx.beginPath();
    ctx.roundRect(rx, ry, Math.max(0.5, rw), Math.max(0.5, rh), Math.max(0, r));
    ctx.fill();
  };

  // Contact shadow
  if (elevation > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    rounded(x, y + elevation, w, h, radius);
  }

  // Body with a darker lower edge
  ctx.fillStyle = color;
  rounded(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  rounded(x, y, w, h, radius);

  // Face
  const edge = Math.min(5, h * 0.14);
  ctx.fillStyle = color;
  rounded(x, y, w, h - edge, radius);

  // Light strip along the top; panels and wide bars only get a hairline
  const piece = h < 90 && w < h * 2.6;
  const inset = Math.min(radius * 0.75 + 0.5, w * 0.25);
  const strip = piece ? Math.min(3, h * 0.09) : 1;
  ctx.fillStyle = piece ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.16)';
  rounded(x + inset, y + strip * 0.7, w - inset * 2, strip, strip / 2);
}

/**
 * Draws a matte wooden bead with one clear highlight (cells, snake segments, balls, tokens).
 */
export function draw3DSphere(ctx, x, y, r, baseColor, shadowOffset = 3) {
  if (r <= 0.5) return;
  if (shadowOffset > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.arc(x + shadowOffset * 0.4, y + shadowOffset, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Light from the upper left, soft shade on the lower right
  const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x - r * 0.15, y - r * 0.18, r * 1.2);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  shade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(0.72, 'rgba(0, 0, 0, 0.02)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
  ctx.fillStyle = shade;
  ctx.fill();

  if (r > 4) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - r * 0.46, r * 0.2, r * 0.12, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Shared canvas UI tokens (the same values as styles.css). Text colours are for the dark green surfaces.
export const UI = {
  well: '#07402f',
  surface: '#0f6049',
  raised: '#14705a',
  text: '#fff6df',
  text2: '#d3e6d5',
  text3: '#b4d3c0',
  line: 'rgba(255, 246, 223, 0.16)',
  lineStrong: 'rgba(255, 246, 223, 0.32)',
  accent: '#ffc02e',
  accentInk: '#2a1c00',
  sans: '"Figtree", system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"Figtree", system-ui, -apple-system, "Segoe UI", sans-serif',
};

// Paper side of the same system: cards, signs and keys drawn on top of a play field.
const PAPER = {
  face: '#fff6df',
  edge: '#d9c493',
  ink: '#16281f',
  ink2: '#42554a',
  coral: '#ff7558',
  coralEdge: '#c4452b',
  display: '"Bricolage Grotesque", "Figtree", system-ui, sans-serif',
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
 * The one overlay sign for start and round-over screens: a thick paper card on the bright, unveiled
 * play field. The hint sits on a coloured foot; a new record turns the foot coral.
 */
export function drawOverlayCard(ctx, W, H, { title, subtitle, hint }) {
  const u = uiScale(ctx);
  const record = title === 'Neuer Rekord';
  const cardW = Math.min(348 * u, W - 28 * u);
  const textW = cardW - 40 * u;
  const thick = 7 * u;
  const radius = 10 * u;

  ctx.save();
  const measure = (text, weight, size, lh, family, color) => {
    if (!text) return null;
    const font = `${weight} ${size * u}px ${family}`;
    ctx.font = font;
    const lines = wrapLines(ctx, text, textW);
    return { font, lines, lh: lh * u, color, height: lines.length * lh * u };
  };
  const head = measure(title, 800, 30, 32, PAPER.display, PAPER.ink);
  const body = measure(subtitle, 500, 15, 21, UI.sans, PAPER.ink2);
  const foot = measure(hint, 600, 13.5, 19, UI.sans, record ? '#2f0a02' : UI.accentInk);

  const footH = foot ? foot.height + 22 * u : 0;
  let height = 22 * u + footH + (foot ? 20 : 24) * u;
  if (head) height += head.height;
  if (body) height += body.height + (head ? 8 * u : 0);

  const x = (W - cardW) / 2;
  const y = Math.max(8 * u, (H - height - thick) / 2);

  // Card thickness with a soft contact shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
  ctx.shadowBlur = 22 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = foot ? (record ? PAPER.coralEdge : '#c98a0a') : PAPER.edge;
  ctx.beginPath();
  ctx.roundRect(x, y + thick, cardW, height, radius);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.fillStyle = PAPER.face;
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, height, radius);
  ctx.fill();
  if (foot) {
    ctx.fillStyle = record ? PAPER.coral : UI.accent;
    ctx.beginPath();
    ctx.roundRect(x, y + height - footH, cardW, footH, [0, 0, radius, radius]);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const write = (block, top) => {
    ctx.font = block.font;
    ctx.fillStyle = block.color;
    block.lines.forEach((line, i) => ctx.fillText(line, W / 2, top + block.lh * (i + 0.5), textW));
    return top + block.height;
  };
  let cursor = y + 22 * u;
  if (head) cursor = write(head, cursor) + 8 * u;
  if (body) write(body, cursor);
  if (foot) write(foot, y + height - footH + 11 * u);
  ctx.restore();
}

/**
 * The one in-canvas touch key: a paper-white button with a visible edge that sinks when held.
 * Give a rect {x, y, w, h} or a circle {x, y, r}. `active` = held or selected, `enabled: false` greys it.
 */
export function drawKey(ctx, b, label, { active = false, enabled = true, size } = {}) {
  const u = uiScale(ctx);
  const round = b.r !== undefined;
  const cx = round ? b.x : b.x + b.w / 2;
  const cy = round ? b.y : b.y + b.h / 2;
  const radius = Math.min(10 * u, round ? b.r : b.h / 2);
  const lip = 3 * u;
  const press = active ? lip * 0.7 : 0;
  const path = (dy) => {
    ctx.beginPath();
    if (round) ctx.arc(b.x, b.y + dy, b.r, 0, Math.PI * 2);
    else ctx.roundRect(b.x, b.y + dy, b.w, b.h, radius);
  };
  ctx.save();
  if (!enabled) ctx.globalAlpha *= 0.55;
  path(lip);
  ctx.fillStyle = active ? '#c98a0a' : PAPER.edge;
  ctx.fill();
  path(press);
  ctx.fillStyle = active ? UI.accent : PAPER.face;
  ctx.fill();
  ctx.fillStyle = active ? UI.accentInk : PAPER.ink;
  ctx.font = `700 ${(size || 13) * u}px ${UI.sans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + press, (round ? b.r * 2 : b.w) - 8 * u);
  ctx.restore();
}
