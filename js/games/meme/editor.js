// Caption Clash: a picture with movable text fields. Used in a round and in the studio.
import { boxOf, clampPos, fieldsOf, paint } from './render.js';
import { H, W } from './draw.js';
import { h } from '../party/kit.js';
import { t } from '../../i18n.js';

/** onMove(i, [x, y]) after dragging or with the arrow keys, onPick(i) when a field is tapped. */
export function createEditor({ photos, width, onMove, onPick }) {
  const canvas = h('canvas', { class: 'mm-pic', role: 'img' });
  const layer = h('div', { class: 'mm-handles' });
  const el = h('div', { class: 'mm-frame' }, canvas, layer);
  let m = null;
  let fields = [];
  let handles = [];
  let locked = false;
  let active = -1;

  function place(i) {
    const f = fields[i];
    const b = boxOf(f, m.pos[i]);
    handles[i].style.cssText = `left:${(b.x / W) * 100}%;top:${(b.y / H) * 100}%;width:${(b.w / W) * 100}%;height:${(b.h / H) * 100}%;transform:rotate(${f.r || 0}rad)`;
  }
  function draw() {
    if (!m) return;
    paint(canvas, m, { width: width(), photos, note: t('Bild wird geladen') });
    handles.forEach((x, i) => { x.classList.toggle('is-empty', !m.tx[i]?.trim()); x.classList.toggle('is-active', i === active); });
  }
  function move(i, x, y) {
    m.pos[i] = clampPos(fields[i], x, y);
    place(i);
    draw();
    onMove(i, m.pos[i]);
  }
  function handle(i) {
    const btn = h('button', { type: 'button', class: 'mm-handle', 'aria-label': t('Textfeld {n}, mit den Pfeiltasten verschieben', { n: i + 1 }) }, h('span', null, fields.length > 1 ? `Text ${i + 1}` : 'Text'));
    let from = null;
    btn.addEventListener('pointerdown', (e) => {
      if (locked || e.button > 0) return;
      e.preventDefault(); // keeps the keyboard open
      const b = boxOf(fields[i], m.pos[i]);
      from = { x: e.clientX, y: e.clientY, bx: b.x, by: b.y, moved: false, k: W / el.clientWidth };
      try { btn.setPointerCapture(e.pointerId); } catch { /* pointer is gone already */ }
    });
    btn.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (!from.moved && Math.hypot(dx, dy) < 6) return;
      from.moved = true;
      btn.classList.add('is-drag');
      move(i, from.bx + dx * from.k, from.by + dy * from.k);
    });
    const up = (e) => {
      if (!from) return;
      const tapped = !from.moved && e.type === 'pointerup';
      from = null;
      btn.classList.remove('is-drag');
      if (tapped) onPick(i);
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i); }
      if (!d || locked) return;
      e.preventDefault();
      const b = boxOf(fields[i], m.pos[i]);
      const step = e.shiftKey ? 2 : 12;
      move(i, b.x + d[0] * step, b.y + d[1] * step);
    });
    return btn;
  }
  return {
    el, canvas, draw,
    fields: () => fields,
    /** meme = { pic, tx, pos, line }, edited in place. */
    set(meme, label = '') {
      m = meme;
      fields = fieldsOf(m.pic, m.line);
      active = -1;
      canvas.setAttribute('aria-label', label);
      handles = fields.map((_, i) => handle(i));
      layer.replaceChildren(...handles);
      fields.forEach((_, i) => place(i));
      draw();
    },
    lock(value) { locked = value; el.classList.toggle('is-locked', value); },
    activate(i) { active = i; handles.forEach((x, k) => x.classList.toggle('is-active', k === i)); },
  };
}
