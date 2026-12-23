// Caption Clash: turns { pic, tx, pos, line } into a finished meme on a canvas, on screen and as PNG.
// Everything is painted with canvas text, so what players write is never parsed as markup.
import { C, H, INK, W, createKit } from './draw.js';
import { BOTTOM, TOP } from './fields.js';
import { createProps } from './props.js';
import { scenesA } from './scenes-a.js';
import { scenesB } from './scenes-b.js';

const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
const meta = (make) => make({}, {}).map(([id, de, en, side, fields], i) => ({ id, de, en, side, fields, make, i }));
export const TEMPLATES = [...meta(scenesA), ...meta(scenesB)];
const byId = new Map(TEMPLATES.map((x) => [x.id, x]));
export const isTemplate = (id) => byId.has(id);
export const isOwn = (id) => typeof id === 'string' && /^u[a-z0-9]{8}$/.test(id);
export const GONE = 'gone'; // a picture that was taken out
export const nameOfPic = (id, lang) => { const x = byId.get(id); return x ? (lang === 'en' ? x.en : x.de) : ''; };

/** The text fields of a picture; `line` = one free caption instead of the picture's own fields. */
export function fieldsOf(pic, line) {
  const x = byId.get(pic);
  if (line) return [x?.side === 'b' ? BOTTOM : TOP];
  return x ? x.fields : [TOP, BOTTOM];
}

/* ---------------------------------------------------------------- own photos (memory only) */

export const MAX_PHOTO = 40 * 1024;
const PHOTO = /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
export const validPhoto = (d) => typeof d === 'string' && d.length <= Math.ceil(MAX_PHOTO / 3) * 4 + 30 && PHOTO.test(d);

/** Shrinks a photo until it fits. Painting it anew also drops EXIF data such as the location. */
export async function shrinkPhoto(file) {
  if (!file?.type?.startsWith('image/') || file.size > 40e6) throw new Error('type');
  let img;
  let url = '';
  try {
    img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    url = URL.createObjectURL(file);
    img = new Image();
    img.src = url;
    await img.decode();
  }
  try {
    const w = img.width;
    const h = img.height;
    if (!w || !h) throw new Error('empty');
    const c = document.createElement('canvas');
    for (const side of [800, 680, 560, 440, 320]) {
      const k = Math.min(1, side / Math.max(w, h));
      c.width = Math.max(1, Math.round(w * k));
      c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.76, 0.62, 0.48, 0.36]) {
        for (const type of ['image/webp', 'image/jpeg']) {
          const data = c.toDataURL(type, q);
          if (!data.startsWith(`data:${type}`)) continue; // no WebP encoder: JPEG
          if (validPhoto(data)) return data;
          break;
        }
      }
    }
    throw new Error('size');
  } finally {
    img.close?.();
    if (url) URL.revokeObjectURL(url);
  }
}

/** Decoded photos of this round. Nothing is written to any storage. */
export function createPhotos(onReady, onBroken) {
  const map = new Map(); // id -> { data, img, ok }
  return {
    has: (id) => map.has(id),
    data: (id) => map.get(id)?.data,
    img: (id) => { const p = map.get(id); return p?.ok ? p.img : null; },
    add(id, data) {
      if (!isOwn(id) || !validPhoto(data) || map.has(id)) return false;
      const img = new Image();
      const p = { data, img, ok: false };
      map.set(id, p);
      img.onload = () => { if (img.naturalWidth <= 1600 && img.naturalHeight <= 1600) { p.ok = true; onReady(id); } else onBroken?.(id); };
      img.onerror = () => onBroken?.(id);
      img.src = data;
      return true;
    },
    keepOnly(ids) { for (const id of map.keys()) if (!ids.has(id)) map.delete(id); },
    clear: () => map.clear(),
  };
}

/* ---------------------------------------------------------------- pictures */

const cache = new Map();
/** A template as canvas, `width` pixels wide. The most recent ones are kept. */
export function art(id, width) {
  const key = `${id}:${width}`;
  let c = cache.get(key);
  if (c) { cache.delete(key); cache.set(key, c); return c; }
  c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round(width * (H / W));
  const g = c.getContext('2d');
  const k = width / W;
  g.scale(k, k);
  const kit = createKit(g);
  const x = byId.get(id);
  x.make(kit, createProps(kit))[x.i][5]();
  kit.finish();
  cache.set(key, c);
  let room = 26e6; // pixels, about 100 MB
  for (const [old, canvas] of [...cache].reverse()) { room -= canvas.width * canvas.height; if (room < 0) cache.delete(old); }
  return c;
}
export const freeArt = () => cache.clear();

function photoOn(g, img) {
  g.fillStyle = INK;
  g.fillRect(0, 0, W, H);
  // Blurred by scaling up a tiny copy; works in every browser.
  const t = document.createElement('canvas');
  t.width = 24;
  t.height = 18;
  const cover = Math.max(24 / img.width, 18 / img.height);
  t.getContext('2d').drawImage(img, 12 - (img.width * cover) / 2, 9 - (img.height * cover) / 2, img.width * cover, img.height * cover);
  g.save();
  g.globalAlpha = 0.5;
  g.imageSmoothingQuality = 'high';
  g.drawImage(t, 0, 0, W, H);
  g.restore();
  // Near 4:3 fills the frame, anything else is shown whole.
  const ratio = img.width / img.height;
  const k = ratio > 1.15 && ratio < 1.6 ? Math.max(W / img.width, H / img.height) : Math.min(W / img.width, H / img.height);
  g.drawImage(img, W / 2 - (img.width * k) / 2, H / 2 - (img.height * k) / 2, img.width * k, img.height * k);
}

/* ---------------------------------------------------------------- text */

function wrap(g, text, size, max, force) {
  g.font = `800 ${size}px ${FONT}`;
  const lines = [];
  let line = '';
  for (let word of text.split(' ')) {
    if (g.measureText(word).width > max) {
      if (!force) return null;
      // A very long word: break it where the line ends.
      if (line) { lines.push(line); line = ''; }
      while (g.measureText(word).width > max) {
        let n = word.length - 1;
        while (n > 1 && g.measureText(`${word.slice(0, n)}-`).width > max) n--;
        lines.push(`${word.slice(0, n)}-`);
        word = word.slice(n);
      }
    }
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= max) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest size at which the text fits the box. */
function fit(g, text, w, h, max, min) {
  for (let size = max; size >= min; size -= 2) {
    const lines = wrap(g, text, size, w, false);
    if (lines && lines.length * size * 1.04 <= h) return { size, lines };
  }
  for (let size = min; size > 11; size -= 1) {
    const lines = wrap(g, text, size, w, true);
    if (lines.length * size * 1.04 <= h) return { size, lines };
  }
  return { size: 11, lines: wrap(g, text, 11, w, true) };
}

export const boxOf = (f, p) => ({ x: Array.isArray(p) ? p[0] : f.x, y: Array.isArray(p) ? p[1] : f.y, w: f.w, h: f.h });
/** Keeps at least the middle of a field on the picture. */
export const clampPos = (f, x, y) => [Math.round(Math.max(-f.w * 0.4, Math.min(W - f.w * 0.6, x))), Math.round(Math.max(-f.h * 0.3, Math.min(H - f.h * 0.7, y)))];

function drawText(g, f, raw, p) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return;
  const { x, y, w, h } = boxOf(f, p);
  let cx = x + w / 2;
  let cy = y + h / 2;
  // However far a box has been dragged: what is written on the picture never leaves it.
  const inside = (tw, th) => {
    cx = Math.max(tw / 2 + 10, Math.min(W - tw / 2 - 10, cx));
    cy = Math.max(th / 2 + 8, Math.min(H - th / 2 - 8, cy));
  };
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  const rows = (t, put) => t.lines.forEach((l, i) => put(l, (i - (t.lines.length - 1) / 2) * t.size * 1.04 + t.size * 0.35));
  if (f.s === 'cap') {
    const t = fit(g, text, w - 12, h, 62, 26);
    g.font = `800 ${t.size}px ${FONT}`;
    g.strokeStyle = INK;
    g.fillStyle = '#fffaf0';
    g.lineWidth = Math.max(6, t.size * 0.22);
    inside(Math.max(...t.lines.map((l) => g.measureText(l).width)) + g.lineWidth, t.lines.length * t.size * 1.04 + g.lineWidth);
    rows(t, (l, dy) => g.strokeText(l, cx, cy + dy));
    rows(t, (l, dy) => g.fillText(l, cx, cy + dy));
  } else {
    const say = f.s === 'say';
    const padX = say ? 24 : 18;
    const t = fit(g, text, w - padX * 2, h - (say ? 26 : 16), say ? 42 : 40, 18);
    g.font = `800 ${t.size}px ${FONT}`;
    const bw = Math.max(80, Math.max(...t.lines.map((l) => g.measureText(l).width)) + padX * 2);
    const bh = t.lines.length * t.size * 1.04 + (say ? 30 : 20);
    inside(bw, bh);
    g.translate(cx, cy);
    const b = new Path2D();
    b.roundRect(-bw / 2, -bh / 2, bw, bh, say ? Math.min(30, bh / 2) : 4);
    if (say) {
      const [tx, ty] = [f.tx - cx, f.ty - cy];
      const a = Math.atan2(ty, tx);
      // From inside the bubble to the speaker, not longer than needed.
      const reach = Math.min(Math.hypot(tx, ty), Math.hypot(bw / 2, bh / 2) + 90);
      const n = Math.min(22, bh / 3);
      const ox = Math.max(-bw / 2 + 34, Math.min(bw / 2 - 34, Math.cos(a) * bw * 0.32));
      b.moveTo(ox - Math.sin(a) * n, Math.cos(a) * n);
      b.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
      b.lineTo(ox + Math.sin(a) * n, -Math.cos(a) * n);
      b.closePath();
    } else {
      g.rotate(f.r || 0);
      g.save();
      g.translate(6, 8);
      g.fillStyle = 'rgba(27,20,32,.45)';
      g.fill(b);
      g.restore();
    }
    g.strokeStyle = INK;
    g.lineWidth = 10;
    g.stroke(b);
    g.fillStyle = say ? '#fffaf0' : C.mustard;
    if (!say) g.fillStyle = '#ffd98a';
    g.fill(b, 'nonzero');
    if (say) { const inner = new Path2D(); inner.roundRect(-bw / 2, -bh / 2, bw, bh, Math.min(30, bh / 2)); g.fill(inner); }
    g.fillStyle = INK;
    rows(t, (l, dy) => g.fillText(l, 0, dy));
  }
  g.restore();
}

/**
 * Paints a meme. width: pixels of the canvas. photos: see createPhotos. note: text while a photo is missing.
 * Returns false while the photo has not arrived yet.
 */
export function paint(canvas, m, { width = 800, photos, note = '' } = {}) {
  const height = Math.round(width * (H / W));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, width, height);
  let ready = true;
  if (byId.has(m.pic)) g.drawImage(art(m.pic, width), 0, 0);
  g.scale(width / W, width / W);
  if (!byId.has(m.pic)) {
    const img = photos?.img(m.pic);
    if (img) photoOn(g, img);
    else {
      ready = m.pic === GONE;
      g.fillStyle = C.dark;
      g.fillRect(0, 0, W, H);
      g.fillStyle = C.stone;
      g.font = `700 30px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(note, W / 2, H / 2);
    }
  }
  if (m.tx) fieldsOf(m.pic, m.line).forEach((f, i) => drawText(g, f, m.tx[i], m.pos?.[i]));
  return ready;
}

export const loadFont = () => document.fonts?.load(`800 40px ${FONT}`, 'Aäß').catch(() => {});

/** Finished meme as PNG file. */
export async function toPng(m, photos) {
  await loadFont();
  const c = document.createElement('canvas');
  paint(c, m, { width: 1600, photos });
  const blob = await new Promise((done) => c.toBlob(done, 'image/png'));
  return new File([blob], `caption-clash-${Date.now().toString(36)}.png`, { type: 'image/png' });
}

/* ---------------------------------------------------------------- small faces for the interface */

const faceUrls = new Map();
/** A head from the drawing kit as data URL. */
export function face(key, o, bg) {
  if (!faceUrls.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = 132;
    const g = c.getContext('2d');
    const k = createKit(g);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 132, 132); }
    k.head({ x: 66, y: 74, s: 0.98, ...o });
    faceUrls.set(key, c.toDataURL());
  }
  return faceUrls.get(key);
}
