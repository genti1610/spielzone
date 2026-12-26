// Prism Breaker: the original brick breaker with 48 levels. Rules: prism/core.js, level maps: prism/levels.js.
// Online: prism/arena.js (rules), arena-net.js (connection), arena-view.js (picture and controls).
import { addStrings, lang, t } from '../i18n.js';
import { DISPLAY, SANS, bevel, calm, clamp, createStage, fmt, glow, isTouch, rng, safeInsets, screenCss, sphere } from './prism/kit.js';
import { DT, PADDLE_H, brickAt, createCore, levelBricks, levelRows } from './prism/core.js';
import { LEVELS, LEVEL_NAMES_EN, campaignPace, endlessLevel } from './prism/levels.js';
import { brickSprite, cracks } from './prism/paint.js';
import { mountArena } from './prism/arena-view.js';

addStrings({
  'Rekord: {n}': 'Best: {n}', 'Triff alle Steine, halte den Ball im Spiel': 'Hit every brick, keep the ball in play', 'Level {n} spielen': 'Play level {n}',
  'Level wählen': 'Choose level', 'Endlos': 'Endless', 'Ziehen bewegt, Tippen startet den Ball': 'Drag to move, tap to launch the ball',
  'Maus oder ← → bewegt, Klick oder Leertaste startet': 'Mouse or ← → to move, click or Space to launch', '{n} von {all} Sternen': '{n} of {all} stars',
  'Weiterspielen': 'Resume', 'Zurück': 'Back', 'gesperrt': 'locked', 'noch gesperrt': 'still locked',
  'Drei Sterne gibt es, wenn du keinen Ball verlierst, zwei bei einem verlorenen Ball.': 'Three stars if you lose no ball, two if you lose one.',
  'Stufe {n}': 'Stage {n}', 'Neuer Rekord': 'New best', 'Runde vorbei': 'Game over', 'Rekord {n}': 'Best {n}', 'Level {n} nochmal': 'Retry level {n}', 'Nochmal': 'Play again', 'Menü': 'Menu',
  'Laser': 'Laser', 'Breit': 'Wide', 'Ziehen bewegt, Tippen startet': 'Drag to move, tap to launch', 'Klick oder Leertaste startet den Ball': 'Click or press Space to launch the ball',
});
const KEY = 'spielzone_prism_v2';
const AHEAD = 3; // this many levels beyond the last cleared one are open, so nobody gets stuck
const DROPS = { laser: ['#f43f5e', 'LSR'], multi: ['#38bdf8', '×3'], wide: ['#56c2f0', '↔'], life: ['#4ade80', '+1'] };
const STAR = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z';
const nameOf = (lv) => (lang === 'en' && LEVEL_NAMES_EN[LEVELS.indexOf(lv)]) || lv.name;
const stars = (n) => `<svg viewBox="0 0 72 24" aria-hidden="true">${[0, 1, 2].map((i) => `<path transform="translate(${i * 24} 0)" d="${STAR}" ${i < n ? 'fill="#fbbf24"' : 'fill="none" stroke="#8792a6" stroke-width="1.6"'}/>`).join('')}</svg>`;

const CSS = `${screenCss('pb', '#56c2f0', '#07131a', '#080c14')}
.pb-menu{position:absolute;padding:0 14px!important;min-height:44px!important;background:none;color:#c3cbd9;font-weight:600!important}
.pb-menu span{display:block;padding:5px 12px;border-radius:8px;background:#ffffff14;box-shadow:inset 0 0 0 1px #ffffff24;font-size:14px}
.pb-menu:hover span{background:#ffffff26;color:#fff}
.pb-list{width:min(980px,100%);margin:0 auto;display:flex;flex-direction:column;gap:14px}
.pb-head{display:flex;align-items:center;gap:14px;text-align:left}
.pb-head h2{font-family:${DISPLAY};font-weight:800;font-size:30px;letter-spacing:-.02em;flex:1}
.pb-head p{color:#b9c2d2}
.pb-head button{background:#ffffff14;font-weight:600;box-shadow:inset 0 0 0 1px #ffffff29}
.pb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:10px;padding-bottom:12px}
.pb .pb-lv{padding:8px 8px 9px;background:#111826;box-shadow:inset 0 0 0 1px #ffffff1c;display:flex;flex-direction:column;align-items:stretch;gap:5px;text-align:left;font-size:14px;line-height:1.2;min-height:118px}
.pb .pb-lv:not(:disabled):hover{background:#1a2436;box-shadow:inset 0 0 0 1px #56c2f0}
.pb .pb-lv.is-next{box-shadow:inset 0 0 0 2px #56c2f0}
.pb .pb-lv:disabled{cursor:default;color:#8f99aa}
.pb-lv:disabled canvas{opacity:.3}
.pb-lv canvas{position:static!important;width:100%!important;height:54px!important;max-width:none!important}
.pb-lv b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb-lv span{display:flex;justify-content:space-between;align-items:center;min-height:16px}
.pb-lv svg{width:48px;height:16px}
.pb-won svg{width:132px;height:44px;margin:0 auto;display:block}
@container (max-width:430px){.pb-grid{grid-template-columns:repeat(3,1fr);gap:8px}.pb .pb-lv{padding:6px 6px 8px;font-size:13px}.pb-lv svg{width:42px}}
`;

function readSave() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    return { stars: d && typeof d.stars === 'object' && d.stars ? d.stars : {} };
  } catch {
    return { stars: {} };
  }
}

export function mountPrismBreak(container, { onScore, getBest, sound, net }) {
  if (net) return mountArena(container, { sound, net }); // online everybody shares one field
  const save = readSave();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
  const cleared = () => LEVELS.reduce((top, _, i) => (save.stars[i] ? i + 1 : top), 0);
  const nextOpen = () => { const i = LEVELS.findIndex((_, k) => !save.stars[k]); return i < 0 ? 0 : i; };
  const touch = isTouch();
  const quiet = calm();

  const root = document.createElement('div');
  root.className = 'pb';
  root.innerHTML = `<style>${CSS}</style><button type="button" class="pb-menu" data-do="levels" hidden><span>Levels</span></button><div class="pb-screen" hidden></div>`;
  container.append(root);
  const menuBtn = root.querySelector('.pb-menu');
  const screen = root.querySelector('.pb-screen');

  let mode = 'levels'; // levels: the 48 in order · endless: shuffled
  let first = nextOpen(); // campaign: where this run began
  let core = null;
  let view = ''; // which screen is open: start, list, over or none
  let paused = false;
  let overAt = 0;
  let bestBefore = 0;
  let particles = [];
  let flashes = [];
  let banner = null;
  let earned = 0;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let drag = null;
  let scale = 1;
  let ox = 0;
  let oy = 0;
  let u = 1; // logical units per CSS pixel for text
  const sprites = new Map();

  const indexOf = (stage) => (first + stage - 1) % LEVELS.length;
  const order = new Map();
  function planFor(seed) {
    const rand = rng(seed);
    order.clear();
    return (stage) => {
      if (mode === 'levels') {
        const n = first + stage - 1;
        return { level: LEVELS[n % LEVELS.length], extraHp: Math.floor(n / LEVELS.length), pace: campaignPace(n + 1) };
      }
      // never the same map twice within ten stages
      if (!order.has(stage)) {
        let pick = endlessLevel(stage, rand());
        for (let i = 0; i < 12 && [...order].some(([k, p]) => stage - k < 10 && p.index === pick.index); i++) pick = endlessLevel(stage, rand());
        order.set(stage, pick);
      }
      const p = order.get(stage);
      return { level: LEVELS[p.index], extraHp: p.extraHp, pace: p.pace };
    };
  }

  const fx = {
    sound: (name) => sound[name](),
    score: () => onScore(core.s.score),
    burst(x, y, color, n) {
      if (quiet) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 65 + Math.random() * 225;
        const life = 0.32 + Math.random() * 0.18;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color });
      }
      if (n > 6 && flashes.length < 12) flashes.push({ x, y, color, life: 0.22 });
    },
    boom(x, y) {
      fx.burst(x, y, '#fb923c', 24);
      sound.shoot(true);
    },
    cleared(lost) {
      sound.powerup();
      earned = 0;
      if (mode !== 'levels') return;
      earned = Math.max(1, 3 - lost);
      const i = indexOf(core.s.stage);
      if (earned > (save.stars[i] || 0)) { save.stars[i] = earned; persist(); }
    },
    next: () => { particles = []; banner = { t: 2.1, stars: earned }; },
    over() {
      sound.gameover();
      overAt = performance.now();
      setTimeout(() => { if (core?.s.over && !view && root.isConnected) showOver(); }, 550);
    },
  };

  /* ---- Runs ---- */

  function begin(level) {
    if (level !== undefined) first = level;
    const seed = (Math.random() * 2 ** 31) | 0;
    core = createCore({ fx, seed, plan: planFor(seed) });
    layout();
    core.build();
    bestBefore = getBest?.() || 0;
    particles = [];
    flashes = [];
    banner = null;
    drag = null;
    acc = 0;
    onScore(0);
    show('');
  }

  function restart() {
    if (!view || view === 'over') begin();
    else { begin(); showStart(); }
  }

  /* ---- Screens ---- */

  function show(name, html = '', list = false) {
    view = name;
    const had = screen.contains(document.activeElement);
    screen.hidden = !name;
    screen.innerHTML = html;
    screen.scrollTop = 0;
    screen.style.background = list ? '#0a0f19' : '';
    menuBtn.hidden = Boolean(name);
    if (name) release();
    else if (had) (container.closest('[tabindex]') || container).focus?.({ preventScroll: true });
  }

  function showStart() {
    const best = getBest?.() || 0;
    const n = nextOpen();
    show('start', `<div class="pb-box"><h2>Prism Breaker</h2>
      <p class="pb-sub">${best > 0 ? t('Rekord: {n}', { n: fmt(best) }) : t('Triff alle Steine, halte den Ball im Spiel')}</p>
      <button type="button" class="pb-go" data-do="play">${t('Level {n} spielen', { n: n + 1 })}</button>
      <div class="pb-row"><button type="button" data-do="levels">${t('Level wählen')}</button><button type="button" data-do="endless">${t('Endlos')}</button></div>
      <p class="pb-note">${t(touch ? 'Ziehen bewegt, Tippen startet den Ball' : 'Maus oder ← → bewegt, Klick oder Leertaste startet')}</p></div>`);
  }

  function showLevels(back) {
    const open = cleared() + AHEAD;
    const sum = LEVELS.reduce((a, _, i) => a + (save.stars[i] || 0), 0);
    const running = back === 'run';
    show('list', `<div class="pb-list"><div class="pb-head"><h2>Levels</h2><p>${t('{n} von {all} Sternen', { n: sum, all: LEVELS.length * 3 })}</p><button type="button" data-do="${running ? 'resume' : 'start'}">${t(running ? 'Weiterspielen' : 'Zurück')}</button></div>
      <div class="pb-grid">${LEVELS.map((lv, i) => {
        const n = save.stars[i] || 0;
        const locked = i >= open;
        return `<button type="button" class="pb-lv${i === nextOpen() ? ' is-next' : ''}" data-level="${i}" ${locked ? 'disabled' : ''} aria-label="Level ${i + 1}, ${nameOf(lv)}, ${locked ? t('noch gesperrt') : t('{n} von {all} Sternen', { n, all: 3 })}"><canvas width="224" height="108"></canvas><b>${nameOf(lv)}</b><span>${i + 1}${locked ? '<em style="font-style:normal">' + t('gesperrt') + '</em>' : stars(n)}</span></button>`;
      }).join('')}</div><p class="pb-note">${t('Drei Sterne gibt es, wenn du keinen Ball verlierst, zwei bei einem verlorenen Ball.')}</p></div>`, true);
    screen.querySelectorAll('.pb-lv canvas').forEach((c, i) => thumbnail(c, LEVELS[i]));
    screen.querySelector('.is-next')?.scrollIntoView({ block: 'center' });
  }

  function thumbnail(canvas, level) {
    const g = canvas.getContext('2d');
    const { cols, list } = levelBricks(level);
    const cw = canvas.width / cols;
    const ch = Math.min(15, canvas.height / levelRows(level));
    for (const b of list) {
      const [x, y] = brickAt(b, 0.6, cols);
      g.fillStyle = b.color;
      g.fillRect(x * cw + 1, y * ch + 1, cw - 2.5, ch - 2.5);
    }
  }

  function showOver() {
    const { score, stage } = core.s;
    const record = score > bestBefore && bestBefore > 0;
    const at = mode === 'levels' ? `Level ${indexOf(stage) + 1} · ${nameOf(LEVELS[indexOf(stage)])}` : `${t('Stufe {n}', { n: stage })} · ${nameOf(core.s.level)}`;
    show('over', `<div class="pb-box"><p class="pb-sub">${t(record ? 'Neuer Rekord' : 'Runde vorbei')}</p><div class="pb-num">${fmt(score)}</div>
      <p class="pb-sub">${at}${record || !bestBefore ? '' : ` · ${t('Rekord {n}', { n: fmt(bestBefore) })}`}</p>
      <button type="button" class="pb-go" data-do="again">${mode === 'levels' ? t('Level {n} nochmal', { n: indexOf(stage) + 1 }) : t('Nochmal')}</button>
      <div class="pb-row"><button type="button" data-do="levels">${t('Level wählen')}</button><button type="button" data-do="start">${t('Menü')}</button></div></div>`);
  }

  // After a lost run the next try starts where it ended; the points start again.
  function again() {
    if (performance.now() - overAt < 700) return;
    sound.click();
    begin(mode === 'levels' ? indexOf(core.s.stage) : undefined);
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || paused) return;
    if (b.dataset.level) { mode = 'levels'; sound.click(); return begin(Number(b.dataset.level)); }
    const act = b.dataset.do;
    if (act === 'again') return again();
    sound.click();
    if (act === 'play') { mode = 'levels'; begin(nextOpen()); }
    else if (act === 'endless') { mode = 'endless'; begin(); }
    else if (act === 'levels') showLevels(b === menuBtn && !core.s.over ? 'run' : 'menu');
    else if (act === 'resume') show('');
    else if (act === 'start') { mode = 'levels'; begin(nextOpen()); showStart(); }
  });

  /* ---- Layout: the original field, as large as the stage allows ---- */

  const stage = createStage(root, layout, () => draw(1));
  function layout() {
    if (!core) return;
    const { w, h } = stage;
    const safe = safeInsets(root);
    const portrait = h > w * 1.15;
    const H = portrait ? Math.round(clamp((420 * h) / w, 560, 880)) : 480;
    if (portrait !== core.s.portrait || H !== core.s.H || !stage.ready) core.setup(portrait, H);
    const s = core.s;
    const padX = Math.max(safe.l, safe.r);
    const availW = Math.max(120, w - padX * 2);
    const availH = Math.max(120, h - safe.b);
    scale = Math.min(availW / s.W, availH / s.H);
    ox = (w - s.W * scale) / 2;
    oy = (availH - s.H * scale) / 2;
    u = clamp(1 / scale, 0.72, 1.9);
    sprites.clear();
    // the "Levels" button sits in the top rail
    menuBtn.style.left = `${ox + s.W * scale * (portrait ? 0.62 : 0.5)}px`;
    menuBtn.style.top = `${oy + (s.T * scale) / 2}px`;
    menuBtn.style.transform = 'translate(-50%,-50%)';
  }

  /* ---- Picture ---- */

  /** Blocks are drawn once in full sharpness and then only copied. */
  function sprite(b) {
    const key = `${b.color}|${b.type}|${b.w.toFixed(1)}|${b.h.toFixed(1)}`;
    if (!sprites.has(key)) sprites.set(key, brickSprite(b, b.w, b.h, scale * stage.dpr));
    return sprites.get(key);
  }

  const RGB = (hex) => `${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}`;

  function draw(alpha) {
    if (!core) return;
    const { ctx, dpr, w, h } = stage;
    const s = core.s;
    const { paddle } = s;
    const mix = (p, k) => p[`p${k}`] + (p[k] - p[`p${k}`]) * alpha;
    const k = scale * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(w / 2, 0, 20, w / 2, h * 0.25, Math.max(w, h) * 0.85);
    bg.addColorStop(0, '#111a2b');
    bg.addColorStop(1, '#080c14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const sh = s.shake > 0 && !paused && !quiet ? s.shake : 0;
    ctx.setTransform(k, 0, 0, k, (ox + (Math.random() - 0.5) * sh * scale) * dpr, (oy + (Math.random() - 0.5) * sh * scale) * dpr);

    // Floor with a soft light from above
    const lit = ctx.createRadialGradient(s.W / 2, s.T, 20, s.W / 2, s.T + 60, s.H * 0.95);
    lit.addColorStop(0, '#131c2c');
    lit.addColorStop(1, '#080c14');
    ctx.fillStyle = lit;
    ctx.fillRect(s.L, s.T, s.R - s.L, s.H - s.T);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = s.L + 36; x < s.R; x += 44) { ctx.moveTo(x, s.T); ctx.lineTo(x, s.H); }
    for (let y = s.T + 36; y < s.H; y += 44) { ctx.moveTo(s.L, y); ctx.lineTo(s.R, y); }
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    for (const b of s.balls) glow(ctx, mix(b, 'x'), mix(b, 'y'), 70, '86, 194, 240', 0.13);
    for (const f of flashes) glow(ctx, f.x, f.y, 85, RGB(f.color), 0.3 * (f.life / 0.22));
    ctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.beginPath();
    ctx.rect(s.L, s.T, s.R - s.L, s.H - s.T);
    ctx.clip();
    for (const b of s.bricks) {
      const x = mix(b, 'x');
      const y = mix(b, 'y');
      ctx.drawImage(sprite(b), x - 2, y - 2, b.w + 4, b.h + 8);
      if (b.flash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(b.flash * 0.45).toFixed(3)})`;
        ctx.beginPath();
        ctx.roundRect(x, y, b.w, b.h, 4.5);
        ctx.fill();
      }
      cracks(ctx, b, x, y);
      if (b.type === 'normal' && b.maxHp > 1) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        for (let i = 0; i < b.hp; i++) { ctx.beginPath(); ctx.arc(x + b.w - 7 - i * 6, y + b.h - 6, 1.8, 0, 7); ctx.fill(); }
      }
    }
    ctx.restore();

    // Frame rails over the field, so blocks on a belt disappear into the wall
    bevel(ctx, 0, s.T, s.L, s.H - s.T, '#1b2434', 0, 0);
    bevel(ctx, s.R, s.T, s.W - s.R, s.H - s.T, '#1b2434', 0, 0);
    bevel(ctx, 0, 0, s.W, s.T, '#1b2434', 0, 3);

    for (const f of s.waves) {
      ctx.globalAlpha = Math.max(0, f.life / 0.28);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of s.drops) {
      const y = mix(p, 'y');
      bevel(ctx, p.x - 19, y - 11, 38, 22, DROPS[p.kind][0], 6, 3);
      ctx.fillStyle = '#090d14';
      ctx.font = `800 14px ${SANS}`;
      ctx.fillText(DROPS[p.kind][1], p.x, y + 0.5);
    }
    for (const l of s.lasers) {
      const y = mix(l, 'y');
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.roundRect(l.x - 2, y - 8, 4, 16, 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(l.x - 0.8, y - 6, 1.6, 11);
    }

    const px = mix(paddle, 'x');
    if (s.laserT > 0) for (const side of [-1, 1]) bevel(ctx, px + side * paddle.w * 0.37 - 4, s.PY - 6, 8, 8, '#94a3b8', 2, 0);
    bevel(ctx, px - paddle.w / 2, s.PY, paddle.w, PADDLE_H, s.laserT > 0 ? '#f43f5e' : s.wideT > 0 ? '#56c2f0' : '#cbd5e1', 7, 4);
    ctx.fillStyle = s.laserT > 0 ? '#fecdd3' : s.wideT > 0 ? '#e0f4fe' : '#56c2f0';
    ctx.beginPath();
    ctx.roundRect(px - paddle.w * 0.24, s.PY + 4.5, paddle.w * 0.48, 3.5, 2);
    ctx.fill();

    for (const b of s.balls) {
      const spin = Math.min(1, Math.abs(b.spin) / 2.6);
      ctx.fillStyle = spin > 0.35 ? '#a78bfa' : '#56c2f0';
      b.trail.forEach((p, i) => {
        ctx.globalAlpha = ((i + 1) / b.trail.length) * 0.28;
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.r * (0.4 + 0.45 * (i / b.trail.length)), 0, 7);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      sphere(ctx, mix(b, 'x'), mix(b, 'y'), b.r, spin > 0.45 ? '#e0e7ff' : '#f8fafc', 3);
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    hud(ctx, s);
  }

  function hud(ctx, s) {
    const y = s.T / 2 + 1;
    const size = Math.min(16 * u, s.T * 0.56);
    const n = mode === 'levels' ? indexOf(s.stage) + 1 : s.stage;
    ctx.textAlign = 'left';
    ctx.font = `700 ${size}px ${SANS}`;
    ctx.fillStyle = '#eef1f7';
    const head = mode === 'levels' ? `Level ${n}` : t('Stufe {n}', { n });
    ctx.fillText(head, s.L + 6, y);
    const x = s.L + 6 + ctx.measureText(head).width + 9;
    ctx.fillStyle = '#b9c2d2';
    ctx.font = `500 ${size}px ${SANS}`;
    ctx.fillText(nameOf(s.level), x, y, s.W * (s.portrait ? 0.51 : 0.45) - x);
    for (let i = 0; i < s.lives; i++) sphere(ctx, s.W - 24 - i * 18, s.T / 2, 6.5, '#f43f5e', 1.5);

    ctx.textAlign = 'center';
    const buffs = [s.laserT > 0 && [t('Laser'), s.laserT, '#fda4af'], s.wideT > 0 && [t('Breit'), s.wideT, '#7dd3fc']].filter(Boolean);
    buffs.forEach(([name, left, color], i) => {
      ctx.fillStyle = color;
      ctx.font = `700 ${15 * u}px ${SANS}`;
      const at = (i - (buffs.length - 1) / 2) * 90 * u;
      if (s.portrait) ctx.fillText(`${name} ${Math.ceil(left)}`, s.W / 2 + at, s.PY + 50);
      else ctx.fillText(`${name} ${Math.ceil(left)}`, s.W * 0.74 + at, y);
    });

    if (banner && !s.over) {
      ctx.globalAlpha = Math.min(1, banner.t * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `800 ${34 * Math.min(u, 1.3)}px ${DISPLAY}`;
      ctx.fillText(head, s.W / 2, s.H * 0.6);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `600 ${18 * Math.min(u, 1.3)}px ${SANS}`;
      ctx.fillText(nameOf(s.level), s.W / 2, s.H * 0.6 + 32);
      if (banner.stars) {
        const star = new Path2D(STAR);
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.translate(s.W / 2 - 54 + i * 38, s.H * 0.6 - 64);
          ctx.scale(1.35, 1.35);
          if (i < banner.stars) { ctx.fillStyle = '#fbbf24'; ctx.fill(star); } else { ctx.strokeStyle = '#8792a6'; ctx.lineWidth = 1.4; ctx.stroke(star); }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    } else if (!s.launched && !s.over && !view) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.font = `500 ${16 * u}px ${SANS}`;
      ctx.fillText(t(touch ? 'Ziehen bewegt, Tippen startet' : 'Klick oder Leertaste startet den Ball'), s.W / 2, s.PY - 44);
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!paused && (!view || view === 'over')) {
      acc += dt;
      while (acc >= DT) {
        core.step();
        acc -= DT;
      }
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      particles = particles.filter((p) => p.life > 0);
      for (const f of flashes) f.life -= dt;
      flashes = flashes.filter((f) => f.life > 0);
      if (banner && (banner.t -= dt) <= 0) banner = null;
    }
    draw(paused || view === 'start' || view === 'list' ? 1 : acc / DT);
  }

  /* ---- Input ---- */

  const playing = () => !paused && !view && !core.s.over;
  function action() {
    if (playing()) core.action();
  }
  function release() {
    if (core) core.s.keys.left = core.s.keys.right = false;
    drag = null;
  }

  // Mouse: the paddle follows the cursor, also beside the field. Finger: relative, so the thumb never covers it.
  const onMove = (e) => {
    if (!playing()) return;
    const { paddle, L, R } = core.s;
    const lim = (x) => clamp(x, L + paddle.w / 2 + 2, R - paddle.w / 2 - 2);
    if (e.pointerType === 'mouse') {
      paddle.target = lim((e.clientX - root.getBoundingClientRect().left - ox) / scale);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    paddle.target = lim((paddle.target ?? paddle.x) + (dx / scale) * 1.35);
  };
  const onDown = (e) => {
    e.preventDefault();
    if (!playing()) return;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      onMove(e);
      action();
    } else if (drag) action(); // a second finger fires straight away
    else {
      drag = { id: e.pointerId, x: e.clientX, moved: 0, at: performance.now() };
      core.s.paddle.target = core.s.paddle.x;
    }
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = e.type === 'pointerup' && drag.moved < 10 && performance.now() - drag.at < 400;
    drag = null;
    if (tap) action();
  };
  const onKey = (e) => {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    const k = e.key.toLowerCase();
    const dir = k === 'arrowleft' || k === 'a' ? 'left' : k === 'arrowright' || k === 'd' ? 'right' : '';
    if (dir) {
      if (down && view) return;
      if (down) e.preventDefault();
      core.s.keys[dir] = down;
    } else if (down && (k === ' ' || k === 'enter') && !e.target.closest?.('button, a, input')) {
      e.preventDefault();
      if (e.repeat) return;
      if (view === 'start' || view === 'over') screen.querySelector('.pb-go').click();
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
  begin();
  stage.ready = true;
  showStart();
  document.fonts?.load(`700 16px ${SANS}`).then(() => sprites.clear(), () => {});
  raf = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(value) {
      paused = Boolean(value);
      last = 0;
      if (paused) release();
    },
    destroy() {
      cancelAnimationFrame(raf);
      stage.destroy();
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', release);
      root.remove();
      core = null;
    },
    debug: { get core() { return core; }, get view() { return view; }, begin(i) { mode = 'levels'; begin(i); }, endless() { mode = 'endless'; begin(); }, plan: (n) => core.s.level.name },
  };
}
