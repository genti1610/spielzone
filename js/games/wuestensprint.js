// Sandline: an endless run with one button. Rules: wuestensprint/sim.js, picture: wuestensprint/view.js.
import { DT, FIRST, between, createCourse, createRun, extend, paceAt, sampleOf, step, trim } from './wuestensprint/sim.js';
import { createView } from './wuestensprint/view.js';
import { createTogether } from '../net/ghosts.js';
import { addStrings, locale, onLang, t } from '../i18n.js';

const SAVE = 'spielzone_sandline';
const AGAIN = 0.4; // seconds after a crash before a press starts the next run

addStrings({
  'Los': 'Run',
  'Nochmal': 'Again',
  'Highscore': 'High score',
  'Neuer Highscore': 'New high score',
  'Leertaste oder Klick: springen. Länger halten: höher.': 'Space or click to jump. Hold for a higher jump.',
  'Tippen: springen. Länger halten: höher.': 'Tap to jump. Hold for a higher jump.',
  'Leertaste oder Klick': 'Space or click',
  'Irgendwo tippen': 'Tap anywhere',
});

const CSS = `
.sl{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;color:#fff3e4;font:500 16px/1.4 "Figtree",system-ui,sans-serif;background:#24101d;text-align:left}

.sl{--gst-go:#fff0dc;--gst-ink:#2a0f0d;--gst-panel:#2b1019}
.sl [hidden]{display:none!important}
.sl p,.sl h2{margin:0}
.sl-stage{position:absolute;inset:0}
.sl-num,.sl-title,.sl-go{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:700;font-variant-numeric:tabular-nums}
.sl-hud{position:absolute;top:clamp(10px,2.6cqh,22px);left:max(clamp(14px,2.4cqw,30px),calc(10px + env(safe-area-inset-left,0px)));right:max(clamp(14px,2.4cqw,30px),calc(10px + env(safe-area-inset-right,0px)));display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;text-shadow:0 1px 12px rgba(20,6,10,.6)}
.sl-now{font-size:clamp(38px,min(10cqh,12cqw),68px);line-height:.95;letter-spacing:-.03em}
.sl-now small{font-size:.42em;letter-spacing:0;margin-left:.18em;font-weight:600}
.sl-best{text-align:right;font-weight:600;font-size:15px;line-height:1.25}
.sl-best b{display:block;font-size:clamp(22px,4.4cqh,30px);line-height:1.1}
.sl-best.new{color:#ffd58a}
.sl-panel{position:absolute;left:0;right:0;top:clamp(12px,11cqh,120px);padding:0 20px;display:flex;flex-direction:column;align-items:center;text-align:center}
.sl-veil{position:absolute;inset:0 0 25%;background:linear-gradient(rgba(26,7,13,.78),rgba(26,7,13,.55) 60%,rgba(26,7,13,0));pointer-events:none}
.sl-title{font-size:clamp(58px,min(21cqw,22cqh),168px);line-height:.9;letter-spacing:-.055em;font-weight:800}
.sl-far{font-size:clamp(64px,min(19cqw,23cqh),170px);line-height:.88;letter-spacing:-.05em;font-weight:800}
.sl-far small{font-size:.34em;letter-spacing:0;margin-left:.14em}
.sl-line{font-size:18px;font-weight:600;margin-top:.7em!important}
.sl-line.new{color:#ffd58a}
.sl .sl-go{margin:clamp(12px,3.4cqh,28px) 0 0;min-width:220px;min-height:62px;padding:0 44px;border:0;border-radius:4px;background:#fff0dc;color:#2a0f0d;font-size:25px;cursor:pointer;letter-spacing:-.01em;transition:background .15s,transform .15s}
.sl-go:hover{background:#ffd9a6}.sl-go:active{transform:scale(.97)}
.sl :focus-visible{outline:3px solid #39c6b4;outline-offset:4px}
.sl-tip{font-size:15px;margin-top:14px!important;max-width:30em}
.sl.low .sl-panel{top:6cqh}.sl.low .sl-go{min-height:50px;font-size:21px;margin-top:10px}.sl.low .sl-tip{margin-top:8px!important}.sl.low .sl-line{margin-top:.3em!important;font-size:16px}
.sl.up .sl-panel{top:15cqh}
@media (prefers-reduced-motion:reduce){.sl-go{transition:none}}
`;

export function mountWuestensprint(container, { onScore = () => {}, sound, net } = {}) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const root = document.createElement('div');
  root.className = 'sl';
  root.innerHTML = `<style>${CSS}</style><div class="sl-stage"></div>
    <div class="sl-hud" hidden><div class="sl-num sl-now"><span></span><small>m</small></div><div class="sl-best"><span></span><b class="sl-num"></b></div></div>
    <div class="sl-veil" hidden></div><div class="sl-panel" hidden></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.sl-hud');
  const now = $('.sl-now span');
  const bestBox = $('.sl-best');
  const panel = $('.sl-panel');
  const veil = $('.sl-veil');
  const view = createView($('.sl-stage'), Boolean(net));

  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* private mode or broken entry */ }
  // In a race the best run of this round counts, otherwise the best ever.
  let best = net ? 0 : Math.max(0, Math.floor(Number(stored.best) || 0));
  let mark = 0; // best before this run, it stands in the desert as a line
  let screen = 'start'; // start | run | over, together also: ready | watch
  let seed = (Math.random() * 2 ** 31) | 0;
  let course = createCourse(1);
  course.end = Infinity;
  let run = createRun(course);
  let px = 0;
  let py = 0;
  let acc = 0;
  let still = 0; // time since the crash
  let shown = -1;
  let paused = false;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let slow = 0;
  let party = null; // the common race, only online
  let film = null; // course and runner one watches
  const crowd = new Map(); // id -> runner of a ghost
  const inp = { press: false, held: false };
  const holds = new Set(); // keys and fingers that are down
  const events = [];
  const offs = [];
  const fmt = (n) => Math.floor(n).toLocaleString(locale());
  const metres = () => Math.floor(run.x);

  /* ---- Course of the game ---- */

  function begin(common = null) {
    seed = common ?? (Math.random() * 2 ** 31) | 0;
    course = createCourse(seed);
    run = createRun(course);
    extend(course, 80);
    mark = best;
    acc = 0;
    shown = -1;
    inp.press = false;
    view.reset();
    screen = 'run';
    panel.hidden = veil.hidden = true;
    hud.hidden = false;
    count();
  }

  function count() {
    const m = metres();
    if (m === shown) return;
    if (m > 0 && Math.floor(m / 250) > Math.floor(shown / 250)) {
      sound.tone(660, 0.1, 'sine', 0.05);
      later(() => sound.tone(990, 0.22, 'sine', 0.05), 90);
    }
    const passed = mark > 0 && m > mark && shown <= mark;
    shown = m;
    now.textContent = fmt(m);
    if (passed) [523, 659, 784].forEach((f, i) => later(() => sound.tone(f, 0.2, 'sine', 0.06), i * 80));
    if (m > best) best = m;
    drawBest();
    onScore(m);
  }

  function drawBest() {
    const fresh = mark > 0 && shown > mark;
    bestBox.classList.toggle('new', fresh);
    bestBox.firstChild.textContent = t(fresh ? 'Neuer Highscore' : 'Highscore');
    bestBox.lastChild.textContent = `${fmt(best)} m`;
  }

  function over() {
    party?.finish(metres(), sampleOf(run), run.t);
    screen = 'over';
    still = 0;
    holds.clear();
    inp.held = false;
    if (!net) {
      try { localStorage.setItem(SAVE, JSON.stringify({ best })); } catch { /* lasts for this visit */ }
    }
    sound.noise(0.16, 0.14, 420);
    sound.tone(150, 0.32, 'triangle', 0.13, 48);
    navigator.vibrate?.(35);
  }

  function showPanel() {
    if (party) return;
    hud.hidden = screen !== 'run';
    panel.hidden = screen === 'run';
    veil.hidden = screen !== 'over';
    if (screen === 'start') {
      panel.innerHTML = `<div class="sl-title" role="heading" aria-level="1">Sandline</div>
        ${best ? `<p class="sl-line">${t('Highscore')} <b class="sl-num">${fmt(best)} m</b></p>` : ''}
        <button class="sl-go">${t('Los')}</button>
        <p class="sl-tip">${t(touch ? 'Tippen: springen. Länger halten: höher.' : 'Leertaste oder Klick: springen. Länger halten: höher.')}</p>`;
    } else if (screen === 'over') {
      const fresh = metres() >= best && metres() > mark && mark > 0;
      panel.innerHTML = `<div class="sl-num sl-far" role="status">${fmt(metres())}<small>m</small></div>
        <p class="sl-line${fresh ? ' new' : ''}">${fresh ? t('Neuer Highscore') : `${t('Highscore')} <b class="sl-num">${fmt(best)} m</b>`}</p>
        <button class="sl-go">${t('Nochmal')}</button>
        <p class="sl-tip">${t(touch ? 'Irgendwo tippen' : 'Leertaste oder Klick')}</p>`;
    }
  }

  const timers = new Set();
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms);
    timers.add(id);
  }

  /* ---- Together: everybody on the same course ---- */

  if (net) {
    party = createTogether({
      root, net, sound, first: FIRST, mix: between, unit: (n) => `${fmt(n)} m`,
      onPrepare(round) {
        letGo();
        begin(round.seed);
        crowd.clear();
        film = null;
        screen = 'ready';
      },
      onGo(late) {
        screen = 'run';
        acc = Math.min(late, 0.25);
      },
      onWatch() { screen = 'watch'; },
      onLost() { run.dead = run.dead || {}; screen = 'over'; still = 0; },
    });
  }
  let wasUp = false;
  let wasRising = false;
  function tell() {
    const up = !run.ground && Boolean(run.up);
    const rising = run.vy > 0;
    party.record(run.t, sampleOf(run), metres(), events.length > 0 || up !== wasUp || rising !== wasRising);
    wasUp = up;
    wasRising = rising;
  }
  /**
   * The pace depends on the way only, so all are in the same place at the same time. The others are shown as they were
   * a moment ago, exactly, and so run right behind; each one a little later than the one before.
   */
  function others(x, skip = null) {
    const all = party.ghosts().filter((q) => q.id !== skip);
    const room = Math.max(0, view.behind - 0.9);
    return all.map((q, i) => {
      const late = Math.min(70, Math.max(0, (room / paceAt(x)) * 1000 - 200) / Math.max(1, all.length)) * (i + 1);
      const o = q.dead ? q.s : q.at(Math.max(0, q.time - late));
      let r = crowd.get(q.id);
      if (!r) crowd.set(q.id, (r = {}));
      Object.assign(r, o);
      r.dead = q.dead;
      if (q.dead) slump(r, o.x, o.y, q.gone);
      // side by side at the start
      else r.x -= Math.min(0.85, room / Math.max(1, all.length)) * (i + 1) * Math.max(0, 1 - o.x / 14);
      return { id: q.id, run: r, color: q.color, alpha: q.alpha, dead: q.dead, now: q.s.x + (paceAt(q.s.x) * q.lag) / 1000 };
    });
  }
  /** The body falls to the sand and slides to a halt. */
  function slump(r, x, y, time) {
    r.x = x + (y > 0.9 ? 1.6 : -0.5) * (1 - Math.exp(-time * 5));
    r.y = Math.max(0, y - 31 * time * time);
  }
  function names(list, x) {
    const w = root.clientWidth;
    const h = root.clientHeight;
    party.labels(view.marks.flatMap((m, i) => {
      const { now: real, dead } = list[i];
      const far = `${fmt(Math.abs(real - x))} m`;
      if (m.x < 8 || m.x > w - 8) return dead ? [] : [{ id: m.id, x: m.x < 8 ? 10 : w - 10, y: h * 0.46, edge: m.x < 8 ? -90 : 90, far: Math.abs(real - x), text: far }];
      return [{ ...m, text: !dead && screen !== 'ready' && Math.abs(real - x) > 4 ? far : '' }];
    }));
  }
  function watch(dt) {
    const q = party.watched();
    if (!q) return false;
    if (!film || film.id !== q.id || q.s.x < film.x - 5) {
      if (film && film.id !== q.id) crowd.clear();
      film = { id: q.id, course: createCourse(seed) };
      view.reset();
    }
    Object.assign(film, q.s, { dead: q.dead });
    extend(film.course, q.s.x + 80);
    trim(film.course, q.s.x - 40);
    if (q.dead) slump(film, q.s.x, q.s.y, q.gone);
    const list = others(q.s.x, q.id);
    now.textContent = fmt(q.s.x);
    view.draw(film, film.x, film.y, dt, { ghosts: list, cloth: q.color });
    names(list, q.s.x + (paceAt(q.s.x) * q.lag) / 1000);
    return true;
  }

  /* ---- Loop ---- */

  function frame(stamp) {
    raf = requestAnimationFrame(frame);
    const raw = last ? (stamp - last) / 1000 : 1 / 60;
    last = stamp;
    const dt = Math.min(raw, 0.05);
    slow = raw > 0.027 && raw < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45) { slow = 0; view.lower(); }
    party?.tick();
    if (screen === 'watch' && watch(dt)) return;
    if (screen === 'run') {
      acc += dt;
      let x = run.x;
      let y = run.y;
      while (acc >= DT && !run.dead) {
        acc -= DT;
        x = run.x;
        y = run.y;
        events.length = 0;
        step(run, inp, events);
        if (party && !run.dead) tell();
        for (const e of events) {
          view.event(e, run);
          if (e === 'jump') sound.tone(210, 0.13, 'sine', 0.09, 400);
          else if (e === 'land') sound.noise(0.05, 0.05, 520);
        }
      }
      const k = run.dead ? 1 : acc / DT;
      px = x + (run.x - x) * k;
      py = y + (run.y - y) * k;
      // without a tick in this frame the runner still moves on smoothly
      if (x === run.x && !run.dead) px = run.x + run.v * (acc - DT);
      extend(course, run.x + 80);
      trim(course, run.x - 40);
      count();
      if (run.dead) over();
    } else if (screen === 'over') {
      // the body falls to the sand and slides to a halt
      const before = still;
      still += dt;
      const body = {};
      slump(body, run.x, run.y, still);
      px = body.x;
      py = body.y;
      if (before < AGAIN && still >= AGAIN) showPanel();
    } else {
      px = 0;
      py = 0;
    }
    const list = party && others(run.x);
    view.draw(run, px, py, dt, { idle: screen === 'start' || screen === 'ready', best: mark, label: `${t('Highscore')} ${fmt(mark)} m`, ghosts: list });
    if (party) names(list, run.x);
  }

  /* ---- Input: everything is the same button ---- */

  function press(id) {
    if (paused) return;
    if (screen === 'run') {
      holds.add(id);
      inp.press = true;
      inp.held = true;
      party?.input();
    } else if (party) {
      if (party.phase === 'end') party.next();
      else if (party.phase === 'watch') party.switchTo(1);
    } else if (screen === 'start' || still >= AGAIN) begin();
  }
  function release(id) {
    holds.delete(id);
    inp.held = holds.size > 0;
  }
  const isJump = (e) => e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || (e.key === 'Enter' && screen !== 'run');
  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || paused) return;
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (side && party?.switchTo(side)) { e.preventDefault(); return; }
    if (!isJump(e)) return;
    // a button outside of the game keeps its own Space and Enter
    if (e.target.closest?.('button, input, textarea, a') && !root.contains(e.target)) return;
    e.preventDefault();
    if (!e.repeat) press(e.code);
  }
  const onKeyUp = (e) => release(e.code);
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.gst-end')) return;
    e.preventDefault();
    press(e.pointerId);
  }
  const onUp = (e) => release(e.pointerId);
  const letGo = () => { holds.clear(); inp.held = false; };
  // assistive technology presses the button without a pointer
  const onClick = (e) => { if (e.detail === 0 && e.target.closest('.sl-go')) press('click'); release('click'); };
  const noMenu = (e) => e.preventDefault();

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('click', onClick);
  root.addEventListener('contextmenu', noMenu);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', letGo);
  offs.push(onLang(() => { showPanel(); drawBest(); }));

  const syncSize = () => {
    view.resize();
    root.classList.toggle('up', root.clientHeight > root.clientWidth);
    root.classList.toggle('low', root.clientHeight < 500);
  };
  let rotateRaf = 0;
  const onRotate = () => {
    syncSize();
    cancelAnimationFrame(rotateRaf);
    rotateRaf = requestAnimationFrame(syncSize);
  };
  const observer = new ResizeObserver(syncSize);
  observer.observe(root);
  window.addEventListener('orientationchange', onRotate);
  window.visualViewport?.addEventListener('resize', syncSize);
  showPanel();
  raf = requestAnimationFrame(frame);

  if (party) panel.hidden = true;

  return {
    restart() {
      if (party) party.restart();
      else if (screen !== 'start') begin();
    },
    setPaused(value) {
      if (paused === Boolean(value)) return;
      paused = Boolean(value);
      letGo();
      party?.setPaused(paused);
      cancelAnimationFrame(raf);
      last = 0;
      if (!paused && !destroyed) raf = requestAnimationFrame(frame);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rotateRaf);
      party?.destroy();
      timers.forEach(clearTimeout);
      offs.forEach((off) => off());
      observer.disconnect();
      window.removeEventListener('orientationchange', onRotate);
      window.visualViewport?.removeEventListener('resize', syncSize);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', letGo);
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get run() { return run; }, get screen() { return screen; }, get seed() { return seed; }, get party() { return party; }, get film() { return film; }, inp, begin: () => begin(), jump(x) { run.x = x; course.list.length = 0; course.end = x + 26; } },
  };
}
