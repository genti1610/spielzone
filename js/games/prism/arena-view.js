// Prism Breaker together: picture, scoreboard, screens and controls. Rules: arena.js, connection: arena-net.js.
import { addStrings, lang, t } from '../../i18n.js';
import { DISPLAY, SANS, bevel, calm, clamp, createStage, fmt, glow, isTouch, safeInsets, screenCss, sphere } from './kit.js';
import { DT } from './core.js';
import { LEVELS, LEVEL_NAMES_EN } from './levels.js';
import { BR, H, L, PH, PY, RIGHT, T, W, createArena, ranking } from './arena.js';
import { LENGTHS, createGuest, createHost } from './arena-net.js';
import { brickSprite, cracks } from './paint.js';

addStrings({
  'Du': 'You', 'Level {n} von {all}': 'Level {n} of {all}', 'Punkte': 'Points', 'Danach dran': 'Up next', '{n} schauen zu': '{n} watching', 'Du schaust zu': 'You are watching',
  'Ein Feld für alle. Dein Ball, dein Schläger, deine Steine: Die meisten Punkte gewinnen.': 'One field for everybody. Your ball, your paddle, your bricks: most points win.',
  'Wie viele Level?': 'How many levels?', '{n} Level': '{n} levels', 'Spiel starten': 'Start game', 'Startet von allein in {n} s': 'Starts by itself in {n} s',
  'Der Host startet gleich, sonst geht es in {n} s los': 'The host is about to start, otherwise it begins in {n} s', 'Warte auf den Host': 'Waiting for the host',
  'Es spielen immer vier, danach wird gewechselt': 'Four play at a time, then places change', 'Gewonnen': 'You win', '{name} gewinnt': '{name} wins', 'Gleichstand': 'Draw',
  'Nochmal': 'Play again', 'Weiter': 'Continue', 'Weiter in {n} s': 'Continues in {n} s', 'Neu dabei: {names}': 'Joining: {names}', '{n} Steine': '{n} bricks',
  'Geschafft': 'Cleared', 'Breaker': 'Breaker', 'Laser': 'Laser', 'Breit': 'Wide', 'Doppelt': 'Double', 'Klein': 'Small', 'Schnell': 'Fast', 'weg': 'away',
  'Alle anderen: kleiner Schläger': 'Everybody else: small paddle', 'Alle anderen: schneller Ball': 'Everybody else: faster ball', 'Drei Bälle': 'Three balls', 'Doppelte Punkte': 'Double points', 'Breiter Schläger': 'Wide paddle',
  'Ziehen bewegt, Tippen startet deinen Ball': 'Drag to move, tap to launch your ball', 'Maus oder ← → bewegt, Klick oder Leertaste startet deinen Ball': 'Mouse or ← → to move, click or Space to launch your ball',
  'Tippen startet deinen Ball': 'Tap to launch your ball', 'Klick oder Leertaste startet deinen Ball': 'Click or press Space to launch your ball',
});
const COLORS = ['#56c2f0', '#ffa24d', '#7ee787', '#ff86cb'];
const RGBS = ['86, 194, 240', '255, 162, 77', '126, 231, 135', '255, 134, 203'];
const DROPS = { laser: ['#fb7185', 'LSR'], multi: ['#38bdf8', '×3'], wide: ['#5eead4', '↔'], double: ['#fbbf24', '2×'], shrink: ['#c084fc', '→←'], fast: ['#f97316', '»'] };
const FX = { laser: 'Laser', wide: 'Breit', double: 'Doppelt', shrink: 'Klein', fast: 'Schnell' };
const TAKEN = { laser: 'Laser', multi: 'Drei Bälle', wide: 'Breiter Schläger', double: 'Doppelte Punkte', shrink: 'Alle anderen: kleiner Schläger', fast: 'Alle anderen: schneller Ball' };
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const title = (i) => (lang === 'en' && LEVEL_NAMES_EN[i]) || LEVELS[i]?.name || '';
const WALL = '#1b2434';

const CSS = `${screenCss('pa', '#56c2f0', '#07131a', '#080c14')}
.pa-board{position:absolute;pointer-events:none;text-align:left;display:flex;flex-direction:column;gap:10px;font-variant-numeric:tabular-nums}
.pa-board h3{margin:0;font-family:${DISPLAY};font-weight:800;font-size:22px;line-height:1.1;letter-spacing:-.02em}
.pa-board h3 small{display:block;margin-top:3px;font:500 15px ${SANS};letter-spacing:0;color:#b9c2d2}
.pa-board ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.pa-board li{display:grid;grid-template-columns:6px 1fr auto;column-gap:10px;align-items:baseline;padding:8px 10px 8px 0;border-radius:8px;background:#ffffff0d;overflow:hidden}
.pa-board li i{align-self:stretch;margin:-8px 0;background:var(--c)}
.pa-board li.me{background:#ffffff21;box-shadow:inset 0 0 0 1px #ffffff2e}
.pa-board li b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pa-board li strong{font-weight:700;font-size:18px}
.pa-board li em{grid-column:2/-1;font-style:normal;font-size:13px;color:#d3dae6;white-space:nowrap;overflow:hidden}
.pa-board li em:empty{display:none}
.pa-board li.off b,.pa-board li.off strong{color:#99a3b5}
.pa-board p{color:#b9c2d2;font-size:14px}
.pa.up .pa-board{gap:6px}
.pa.up .pa-board h3{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:17px}
.pa.up .pa-board h3 small{margin:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pa.up .pa-board ol{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:5px}
.pa.up .pa-board li{grid-template-columns:4px 1fr;column-gap:7px;padding:5px 4px 5px 0;font-size:14px;line-height:1.2}
.pa.up .pa-board li i{margin:-5px 0;grid-row:1/3}
.pa.up .pa-board li strong{grid-column:2;font-size:16px}
.pa.up .pa-board li em,.pa.up .pa-board>p{display:none}
.pa.low .pa-board{gap:6px}.pa.low .pa-board h3{font-size:18px}.pa.low .pa-board h3 small,.pa.low .pa-board p{font-size:13px}
.pa.low .pa-board li{padding:4px 8px 4px 0;font-size:14px}.pa.low .pa-board li i{margin:-4px 0}.pa.low .pa-board li strong{font-size:15px}.pa.low .pa-board ol{gap:4px}
.pa-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;text-align:left;font-variant-numeric:tabular-nums}
.pa-list li{display:grid;grid-template-columns:22px 12px 1fr auto;gap:10px;align-items:center;padding:9px 14px;border-radius:9px;background:#ffffff12}
.pa-list li.me{background:#ffffff24}
.pa-list i{width:12px;height:12px;border-radius:50%;background:var(--c)}
.pa-list b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pa-list small{font-size:14px;color:#c0c9d8;font-weight:500;margin-left:8px}
.pa-list strong{font-size:19px}
.pa-who{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;font-weight:600}
.pa-who span{display:inline-flex;align-items:center;gap:7px}
.pa-who i{width:11px;height:11px;border-radius:50%;background:var(--c)}
@container (max-height:520px){.pa-list li{padding:4px 12px}.pa-list{display:grid;grid-template-columns:1fr 1fr}.pa-box.wide{width:min(560px,100%)}}
`;

export function mountArena(container, { sound, net }) {
  const touch = isTouch();
  const quiet = calm();
  const root = document.createElement('div');
  root.className = 'pa';
  root.innerHTML = `<style>${CSS}</style><div class="pa-board"></div><div class="pa-screen" hidden></div>`;
  container.append(root);
  const board = root.querySelector('.pa-board');
  const screen = root.querySelector('.pa-screen');

  const arena = net.isHost ? createArena(onEvent) : null;
  const host = arena ? createHost(net, arena) : null;
  const guest = host ? null : createGuest(net, onEvent);
  const line = host || guest;
  const s = (arena || guest).s;
  const { h } = line;

  let shown = '';
  let endedAt = 0;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let drag = null;
  let particles = [];
  let flashes = [];
  let floats = []; // short texts: what a capsule did
  let banner = 0;
  let shake = 0;
  let boardText = '';
  let sprites = new Map();
  let spriteField = null;
  let G = null; // field in CSS pixels
  let floor = null;

  const me = () => line.sideOf;
  const nameOf = (id) => (id === net.selfId ? t('Du') : net.players().find((p) => p.id === id)?.name || '…');
  const left = () => (s.field ? s.field.all.filter((b) => b.hp > 0 && b.type !== 'steel').length : 0);

  /* ---- What happens ---- */

  function burst(x, y, color, n) {
    for (let i = 0; i < (quiet ? n / 3 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 200;
      const life = 0.28 + Math.random() * 0.2;
      particles.push({ x: G.x(x), y: G.y(y), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }
  function onEvent(kind, d) {
    host?.note(kind, d);
    if (!G) return;
    const mine = d.by === me();
    if (kind === 'brick') {
      const color = COLORS[d.by] || '#94a3b8';
      burst(d.x, d.y, color, d.gone ? (mine ? 9 : 5) : 3);
      if (d.gone && flashes.length < 14) flashes.push({ x: d.x, y: d.y, rgb: RGBS[d.by] || '148, 163, 184', life: 0.22, max: 0.22, r: 60 });
      if (mine) { if (d.gone) sound.score(); else sound.click(); }
    } else if (kind === 'boom') {
      burst(d.x, d.y, '#fb923c', 22);
      flashes.push({ x: d.x, y: d.y, rgb: '251, 146, 60', life: 0.35, max: 0.35, r: 150 });
      shake = 5;
      sound.shoot(true);
    } else if (kind === 'pad') { if (mine) sound.click(); } else if (kind === 'wall') { if (mine) sound.click(); } else if (kind === 'launch') { if (mine) sound.shoot(false); } else if (kind === 'take') {
      if (mine) sound.powerup();
      const p = s.players[d.by];
      floats.push({ x: p.x, y: PY - 30, text: t(TAKEN[d.kind]), color: COLORS[d.by], life: 1.5, mine });
    } else if (kind === 'lose') {
      if (!mine) return;
      sound.hit();
      shake = 4;
    } else if (kind === 'clear') sound.powerup();
    else if (kind === 'level') { banner = 2.2; particles = []; } else if (kind === 'over') { if (me() >= 0 && ranking(s.players, h.seats)[0] !== me()) sound.gameover(); else sound.powerup(); }
  }

  /* ---- Place for field and scoreboard ---- */

  const stage = createStage(root, layout, () => frame(0));
  function layout() {
    const { w, h: high } = stage;
    const safe = safeInsets(root);
    const up = high > w * 1.08;
    const low = !up && high < 500;
    root.classList.toggle('up', up);
    root.classList.toggle('low', low);
    let sx;
    let sy;
    let x;
    let y;
    if (up) {
      // scoreboard above, room for the thumb below
      const top = 84;
      const thumb = clamp(high * 0.09, 40, 90) + safe.b;
      sx = w / W;
      sy = Math.min(sx * 1.62, (high - top - thumb) / H);
      if (sx > sy * 1.25) sx = sy * 1.25;
      x = (w - W * sx) / 2;
      y = top + Math.max(0, (high - top - thumb - H * sy) * 0.35);
      Object.assign(board.style, { left: `${Math.max(10, safe.l)}px`, top: '9px', width: `${w - Math.max(10, safe.l) - Math.max(10, safe.r)}px` });
    } else {
      const side = low ? 176 : clamp(w * 0.2, 190, 270);
      const gap = low ? 12 : 22;
      const availW = Math.max(200, w - safe.l - safe.r);
      const availH = Math.max(160, high - safe.b);
      sy = (availH - 4) / H;
      sx = Math.min(sy * 1.42, (availW - side - gap * 2 - 4) / W);
      if (sy > sx * 1.3) sy = sx * 1.3;
      x = safe.l + Math.max(2, (availW - W * sx - side - gap) / 2);
      y = (availH - H * sy) / 2;
      Object.assign(board.style, { left: `${x + W * sx + gap}px`, top: `${y + (low ? 6 : 16)}px`, width: `${side}px` });
    }
    const m = Math.sqrt(sx * sy);
    G = { sx, sy, left: x, top: y, m, x: (v) => x + v * sx, y: (v) => y + v * sy, ball: Math.max(BR * m, 5.5) };
    sprites = new Map();
    floor = null;
  }

  function drawFloor() {
    const { w, h: high, dpr } = stage;
    floor = document.createElement('canvas');
    floor.width = stage.canvas.width;
    floor.height = stage.canvas.height;
    const g = floor.getContext('2d', { alpha: false });
    g.scale(dpr, dpr);
    const bg = g.createRadialGradient(w / 2, 0, 20, w / 2, high * 0.25, Math.max(w, high) * 0.85);
    bg.addColorStop(0, '#111a2b');
    bg.addColorStop(1, '#080c14');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, high);
    const [x0, y0, x1, y1] = [G.x(L), G.y(T), G.x(RIGHT), G.y(H)];
    const lit = g.createRadialGradient((x0 + x1) / 2, y0, 20, (x0 + x1) / 2, y0 + 60, (y1 - y0) * 0.95);
    lit.addColorStop(0, '#131c2c');
    lit.addColorStop(1, '#0a0f19');
    g.fillStyle = lit;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = x0 + 36; x < x1; x += 44) { g.moveTo(x, y0); g.lineTo(x, y1); }
    for (let y = y0 + 36; y < y1; y += 44) { g.moveTo(x0, y); g.lineTo(x1, y); }
    g.stroke();
  }
  function rails(ctx) {
    const [x0, y0, x1, y1] = [G.x(0), G.y(0), G.x(W), G.y(H)];
    bevel(ctx, x0, G.y(T), L * G.sx, y1 - G.y(T), WALL, 0, 0);
    bevel(ctx, G.x(RIGHT), G.y(T), x1 - G.x(RIGHT), y1 - G.y(T), WALL, 0, 0);
    bevel(ctx, x0, y0, x1 - x0, T * G.sy, WALL, 0, 3);
  }

  /* ---- Picture ---- */

  function sprite(b) {
    const key = `${b.color}|${b.type}`;
    if (!sprites.has(key)) sprites.set(key, brickSprite(b, b.w * G.sx, b.h * G.sy, stage.dpr));
    return sprites.get(key);
  }

  function paddle(ctx, p, i, mine, alpha) {
    const cx = G.x(p.px + (p.x - p.px) * alpha);
    const w = p.w * G.sx;
    const high = Math.max(9, PH * G.sy);
    const y = G.y(PY);
    ctx.globalAlpha = mine ? 1 : 0.5;
    if (p.fx.laser > 0) for (const d of [-1, 1]) bevel(ctx, cx + d * w * 0.37 - 4, y - 6, 8, 8, '#e2e8f0', 2, 0);
    bevel(ctx, cx - w / 2, y, w, high, mine ? '#e2e8f0' : COLORS[i], Math.min(7, high / 2), mine ? 4 : 0);
    if (mine) {
      ctx.fillStyle = COLORS[i];
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.32, y + high * 0.28, w * 0.64, high * 0.44, 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = COLORS[i];
      ctx.font = `600 ${touch ? 13 : 14}px ${SANS}`;
      const name = nameOf(h.seats[i]);
      // two rows, so neighbours stay readable
      ctx.fillText(name.length > 12 ? `${name.slice(0, 11)}…` : name, clamp(cx, G.x(L) + 40, G.x(RIGHT) - 40), i % 2 && stage.h < 430 ? y - 10 : y + high + 9 + (i % 2) * 14);
    }
    ctx.globalAlpha = 1;
  }

  function ball(ctx, b, mine, alpha) {
    const x = G.x(b.px + (b.x - b.px) * alpha);
    const y = G.y(b.py + (b.y - b.py) * alpha);
    const r = G.ball;
    ctx.fillStyle = COLORS[b.by];
    b.trail.forEach(([tx, ty], i) => {
      const f = (i + 1) / b.trail.length;
      ctx.globalAlpha = f * (mine ? 0.4 : 0.18);
      ctx.beginPath();
      ctx.arc(G.x(tx), G.y(ty), r * (0.35 + 0.5 * f), 0, 7);
      ctx.fill();
    });
    ctx.globalAlpha = mine ? 1 : 0.8;
    if (mine) {
      sphere(ctx, x, y, r, '#ffffff', 3);
      ctx.strokeStyle = COLORS[b.by];
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 2.2, 0, 7);
      ctx.stroke();
    } else sphere(ctx, x, y, r * 0.92, COLORS[b.by], 2);
    ctx.globalAlpha = 1;
  }

  function draw(alpha, dt) {
    const { ctx, dpr, w, h: high } = stage;
    if (dt > 0) {
      shake = Math.max(0, shake - dt * 22);
      banner = Math.max(0, banner - dt);
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      particles = particles.filter((p) => p.life > 0);
      for (const f of flashes) f.life -= dt;
      flashes = flashes.filter((f) => f.life > 0);
      for (const f of floats) f.life -= dt;
      floats = floats.filter((f) => f.life > 0);
    }
    if (!floor) drawFloor();
    const side = me();
    const sh = quiet ? 0 : shake;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(floor, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, (Math.random() - 0.5) * sh * dpr, (Math.random() - 0.5) * sh * dpr);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.globalCompositeOperation = 'lighter';
    for (const b of s.balls) if (b.by === side) glow(ctx, G.x(b.x), G.y(b.y), 80 * G.m, RGBS[b.by], 0.24);
    for (const f of flashes) glow(ctx, G.x(f.x), G.y(f.y), f.r * G.m, f.rgb, 0.34 * (f.life / f.max));
    ctx.globalCompositeOperation = 'source-over';

    if (s.field) {
      if (s.field !== spriteField) { spriteField = s.field; sprites = new Map(); }
      ctx.save();
      ctx.beginPath();
      ctx.rect(G.x(L), G.y(T), (RIGHT - L) * G.sx, (H - T) * G.sy);
      ctx.clip();
      const bw = s.field.all[0].w * G.sx;
      const bh = s.field.all[0].h * G.sy;
      for (const b of s.field.all) {
        if (b.hp <= 0) continue;
        const x = G.x(b.x);
        const y = G.y(b.y);
        ctx.drawImage(sprite(b), x - 2, y - 2, bw + 4, bh + 8);
        cracks(ctx, b, x, y, bw, bh);
        if (b.type === 'normal' && b.maxHp > 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          for (let i = 0; i < b.hp; i++) { ctx.beginPath(); ctx.arc(x + bw - 6 - i * 6, y + bh - 5, 1.8, 0, 7); ctx.fill(); }
        }
      }
      ctx.restore();
    }
    rails(ctx);

    for (const d of s.drops) {
      const [color, label] = DROPS[d.kind];
      const x = G.x(d.x);
      const y = G.y(d.y);
      bevel(ctx, x - 18, y - 11, 36, 22, color, 6, 3);
      ctx.fillStyle = '#090d14';
      ctx.font = `800 14px ${SANS}`;
      ctx.fillText(label, x, y + 0.5);
    }
    for (const q of s.bolts) {
      ctx.fillStyle = COLORS[q.by];
      ctx.beginPath();
      ctx.roundRect(G.x(q.x) - 2, G.y(q.y) - 8, 4, 16, 2);
      ctx.fill();
    }
    if (s.phase === 'play' || s.phase === 'break') {
      s.players.forEach((p, i) => { if (p.on && i !== side) paddle(ctx, p, i, false, alpha); });
      for (const b of s.balls) if (b.by !== side) ball(ctx, b, false, alpha);
      if (side >= 0 && s.players[side].on) paddle(ctx, s.players[side], side, true, alpha);
      for (const b of s.balls) if (b.by === side) ball(ctx, b, true, alpha);
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 1.6) * (f.mine ? 1 : 0.75);
      ctx.font = `700 ${f.mine ? 17 : 14}px ${SANS}`;
      const half = ctx.measureText(f.text).width / 2 + 8;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, clamp(G.x(f.x), G.x(L) + half, G.x(RIGHT) - half), G.y(f.y) - (1.5 - f.life) * 26);
    }
    ctx.globalAlpha = 1;

    const mid = G.x(W / 2);
    if (!shown && s.phase === 'play' && banner > 0) {
      ctx.globalAlpha = Math.min(1, banner * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `800 ${clamp(high * 0.055, 28, 46)}px ${DISPLAY}`;
      ctx.fillText(t('Level {n} von {all}', { n: s.stage, all: s.total }), mid, G.y(H * 0.63));
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `600 18px ${SANS}`;
      ctx.fillText(title(s.field?.index), mid, G.y(H * 0.63) + clamp(high * 0.05, 26, 38));
      ctx.globalAlpha = 1;
    } else if (!shown && s.phase === 'break') {
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `800 ${clamp(high * 0.06, 30, 50)}px ${DISPLAY}`;
      ctx.fillText(t('Geschafft'), mid, G.y(H * 0.5));
    }
    const mine = s.balls.find((b) => b.by === side && b.stuck);
    if (!shown && mine && banner < 1) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `500 ${touch ? 15 : 17}px ${SANS}`;
      const text = t(touch ? 'Tippen startet deinen Ball' : 'Klick oder Leertaste startet deinen Ball');
      const half = ctx.measureText(text).width / 2 + 10;
      ctx.fillText(text, clamp(G.x(mine.x), G.x(L) + half, G.x(RIGHT) - half), G.y(PY) - 52);
    } else if (side < 0 && !shown && s.phase === 'play') {
      ctx.fillStyle = '#d3dae6';
      ctx.font = `600 15px ${SANS}`;
      ctx.fillText(t('Du schaust zu'), mid, G.y(H * 0.84));
    }
  }

  /* ---- Scoreboard and screens ---- */

  const buffs = (p) => Object.entries(FX).filter(([k]) => p.fx[k] > 0).map(([k, name]) => `${t(name)} ${Math.ceil(p.fx[k])}`).join(' · ');
  function scoreboard() {
    board.hidden = Boolean(shown);
    if (shown) return;
    const order = ranking(s.players, h.seats);
    const html = `<h3>${t('Level {n} von {all}', { n: s.stage, all: s.total })}<small>${esc(title(s.field?.index))} · ${t('{n} Steine', { n: left() })}</small></h3>
      <ol style="--n:${Math.max(2, order.length)}">${order.map((i) => { const p = s.players[i]; const id = h.seats[i]; return `<li class="${id === net.selfId ? 'me' : ''}${p.on ? '' : ' off'}" style="--c:${COLORS[i]}"><i></i><b>${esc(nameOf(id))}</b><strong>${fmt(p.score)}</strong><em>${p.on ? buffs(p) : t('weg')}</em></li>`; }).join('')}</ol>
      ${h.queue.length ? `<p>${t('Danach dran')}: ${h.queue.slice(0, 4).map((id) => esc(nameOf(id))).join(', ')}${h.queue.length > 4 ? ` +${h.queue.length - 4}` : ''}</p>` : ''}`;
    if (html !== boardText) { boardText = html; board.innerHTML = html; }
  }

  function show(key, html = '') {
    if (key === shown) return;
    const had = screen.contains(document.activeElement);
    const kept = had && document.activeElement.dataset.length;
    shown = key;
    screen.hidden = !key;
    screen.innerHTML = html;
    if (key) release();
    if (kept) screen.querySelector(`[data-length="${kept}"]`)?.focus({ preventScroll: true });
    else if (had) (container.closest('[tabindex]') || container).focus?.({ preventScroll: true });
  }
  const lengths = () => `<p class="pa-note">${t('Wie viele Level?')}</p><div class="pa-seg" role="group" aria-label="${t('Wie viele Level?')}">${LENGTHS.map((n) => `<button type="button" data-length="${n}" aria-pressed="${n === h.length}">${n}</button>`).join('')}</div>`;
  const people = () => `<div class="pa-who">${h.seats.map((id, i) => (id ? `<span style="--c:${COLORS[i]}"><i></i>${esc(nameOf(id))}</span>` : '')).join('')}</div>`;

  function screens() {
    if (guest?.lost) { show('lost', `<div class="pa-box"><h2>Prism Breaker</h2><p class="pa-sub">${t('Warte auf den Host')}</p></div>`); return; }
    if (s.phase === 'idle') {
      const n = Math.max(1, Math.ceil(h.cd));
      show(`idle ${n} ${h.length} ${h.seats} ${h.queue}`, `<div class="pa-box"><h2>Prism Breaker</h2><p class="pa-sub">${t('Ein Feld für alle. Dein Ball, dein Schläger, deine Steine: Die meisten Punkte gewinnen.')}</p>${people()}
        ${h.queue.length ? `<p class="pa-note">${t('Danach dran')}: ${h.queue.map((id) => esc(nameOf(id))).join(', ')}. ${t('Es spielen immer vier, danach wird gewechselt')}</p>` : ''}
        ${host ? `${lengths()}<button type="button" class="pa-go" data-do="go">${t('Spiel starten')}</button><p class="pa-note">${t('Startet von allein in {n} s', { n })}</p>` : `<p class="pa-sub">${t('{n} Level', { n: h.length })}</p><p class="pa-note">${t('Der Host startet gleich, sonst geht es in {n} s los', { n })}</p>`}
        <p class="pa-note">${t(touch ? 'Ziehen bewegt, Tippen startet deinen Ball' : 'Maus oder ← → bewegt, Klick oder Leertaste startet deinen Ball')}</p></div>`);
      return;
    }
    if (s.phase !== 'over') { endedAt = 0; show(''); return; }
    endedAt ||= performance.now();
    if (performance.now() - endedAt < 900) return;
    const order = ranking(s.players, h.seats);
    const best = order[0];
    const tie = order.length > 1 && s.players[order[1]].score === s.players[best]?.score;
    const joins = h.next?.queue ?? [];
    const n = Math.max(1, Math.ceil(h.cd));
    const seated = me() >= 0;
    show(`over ${order} ${h.next ? n : ''} ${joins} ${h.length} ${h.seats}`, `<div class="pa-box wide"><h2>${tie ? t('Gleichstand') : best === me() ? t('Gewonnen') : t('{name} gewinnt', { name: esc(nameOf(h.seats[best])) })}</h2>
      <ol class="pa-list">${order.map((i, k) => `<li class="${i === me() ? 'me' : ''}" style="--c:${COLORS[i]}"><span>${k + 1}.</span><i></i><b>${esc(nameOf(h.seats[i]))}<small>${t('{n} Steine', { n: s.players[i].broke })}</small></b><strong>${fmt(s.players[i].score)}</strong></li>`).join('')}</ol>
      ${host ? lengths() : ''}
      ${host || seated ? `<button type="button" class="pa-go" data-do="go">${t(joins.length ? 'Weiter' : 'Nochmal')}</button>` : ''}
      ${joins.length ? `<p class="pa-note">${t('Neu dabei: {names}', { names: joins.map((id) => esc(nameOf(id))).join(', ') })}. ${t('Weiter in {n} s', { n })}</p>` : ''}</div>`);
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sound.click();
    if (b.dataset.do === 'go') line.go();
    else if (b.dataset.length) host?.length(Number(b.dataset.length));
  });

  /* ---- Time ---- */

  function advance(time) {
    const dt = clamp((time - (last || time)) / 1000, 0, host ? 0.5 : 0.05);
    last = time;
    if (guest) guest.frame(dt);
    else {
      acc += dt;
      while (acc >= DT) { arena.step(); acc -= DT; }
      host.tick(dt);
    }
    return dt;
  }
  function frame(dt) {
    screens();
    scoreboard();
    draw(guest ? 1 : acc / DT, dt);
  }
  function loop(time) {
    raf = requestAnimationFrame(loop);
    frame(advance(time));
  }
  // Background tabs get no frames: a worker keeps the shared field running for the others
  let ticker = null;
  if (host) {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 30)'], { type: 'text/javascript' }));
    ticker = new Worker(url);
    URL.revokeObjectURL(url);
    ticker.onmessage = () => { if (document.hidden) advance(performance.now()); };
  }

  /* ---- Controls, the same as alone ---- */

  const myPaddle = () => (!shown && me() >= 0 && s.players[me()].on && (s.phase === 'play' || s.phase === 'break') ? s.players[me()] : null);
  const lim = (p, x) => clamp(x, L + p.w / 2 + 2, RIGHT - p.w / 2 - 2);
  function action() { if (myPaddle()) { if (guest) guest.act(); else arena.act(me()); } }
  function release() {
    for (const p of s.players) p.neg = p.pos = false;
    drag = null;
  }
  const onMove = (e) => {
    const p = myPaddle();
    if (!p) return;
    if (e.pointerType === 'mouse') { p.target = lim(p, (e.clientX - root.getBoundingClientRect().left - G.left) / G.sx); return; }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    p.target = lim(p, (p.target ?? p.x) + (dx / G.sx) * 1.35);
  };
  const onDown = (e) => {
    e.preventDefault();
    const p = myPaddle();
    if (!p) return;
    if (e.pointerType === 'mouse') { if (e.button === 0) { onMove(e); action(); } } else if (drag) action();
    else { drag = { id: e.pointerId, x: e.clientX, moved: 0, at: performance.now() }; p.target = p.x; }
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = e.type === 'pointerup' && drag.moved < 10 && performance.now() - drag.at < 400;
    drag = null;
    if (tap) action();
  };
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    const k = e.key.toLowerCase();
    const dir = k === 'arrowleft' || k === 'a' ? 'neg' : k === 'arrowright' || k === 'd' ? 'pos' : '';
    if (dir) {
      const p = me() >= 0 ? s.players[me()] : null;
      if (!p || (down && !myPaddle())) return;
      if (down) e.preventDefault();
      p[dir] = down;
    } else if (down && (k === ' ' || k === 'enter') && !e.target.closest?.('button, a, input')) {
      e.preventDefault();
      if (e.repeat) return;
      if (shown) screen.querySelector('.pa-go')?.click();
      else if (k === ' ') action();
    }
  };
  stage.canvas.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', release);

  stage.fit();
  stage.ready = true;
  document.fonts?.load(`700 16px ${SANS}`).then(() => { sprites = new Map(); }, () => {});
  raf = requestAnimationFrame(loop);

  return {
    restart() { if (host) host.go(); },
    setPaused() { /* a shared field cannot be frozen by one side */ },
    destroy() {
      cancelAnimationFrame(raf);
      ticker?.terminate();
      line.destroy();
      stage.destroy();
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', release);
      root.remove();
    },
    debug: { s, line, arena, get shown() { return shown; }, get G() { return G; } },
  };
}
