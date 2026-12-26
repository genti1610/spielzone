// Neon Drift: the original three-lane glider. Rules and course: neon-drift/rules.js, picture: neon-drift/view.js.
import { addStrings, t } from '../i18n.js';
import { createTogether } from '../net/ghosts.js';
import { DISPLAY, calm, createStage, fmt, isTouch, screenCss } from './prism/kit.js';
import { DT, FIRST, between, createRun, onward, posAt, sampleOf } from './neon-drift/rules.js';
import { createView } from './neon-drift/view.js';

const CSS = `${screenCss('nd', '#5eead4', '#04211c', '#060d18')}
.nd{--gst-go:#5eead4;--gst-ink:#04211c;--gst-panel:#0b1626}
.nd-keys{position:absolute;inset:auto 0 0;display:flex;gap:10px;padding:10px max(12px,calc(10px + env(safe-area-inset-right,0px))) max(12px,env(safe-area-inset-bottom,0px)) max(12px,calc(10px + env(safe-area-inset-left,0px)));pointer-events:none}
.nd .nd-key{pointer-events:auto;flex:1;min-height:92px;border-radius:14px;padding:0;background:#0b1220b8;box-shadow:inset 0 0 0 1.5px #ffffff3d;touch-action:none;font-family:${DISPLAY};font-weight:700;font-size:19px;position:relative;overflow:hidden}
.nd-key svg{width:34px;height:34px;display:block;margin:auto}
.nd .nd-key.on{background:#5eead44d;box-shadow:inset 0 0 0 2px #5eead4}
.nd-key i{position:absolute;left:0;bottom:0;height:5px;width:100%;background:#5eead4;transform-origin:0 0}
.nd.wide .nd-keys{justify-content:space-between;align-items:flex-end}
.nd.wide .nd-key{flex:0 0 92px;min-height:76px}
.nd.wide .nd-key.dash{flex-basis:128px;order:3;margin-left:auto}
.nd-facts{display:flex;justify-content:center;gap:26px;color:#b9c2d2}
.nd-facts b{display:block;font-family:${DISPLAY};font-size:22px;color:#fff;font-weight:700}
`;
const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
addStrings({
  'Rekord: {n}': 'Best: {n}', 'Weiche den Blöcken aus, sammle Münzen': 'Dodge the blocks, collect coins', 'Starten': 'Start',
  'Wischen oder Tasten wechseln die Spur. Dash rammt Blöcke weg.': 'Swipe or use the buttons to change lanes. Dash smashes blocks.',
  '← → wechselt die Spur, Leertaste ist der Dash. Er rammt Blöcke weg.': '← → changes lanes, Space is the dash. It smashes blocks.',
  'Neuer Rekord': 'New best', 'Crash': 'Crash', 'Zone': 'Zone', 'Münzen': 'Coins', 'Rekord': 'Best', 'Nochmal': 'Play again', 'Spur links': 'Lane left', 'Spur rechts': 'Lane right',
  'Dash bereit': 'Dash ready', 'Dash lädt': 'Dash charging', 'Schild': 'Shield', 'Boost': 'Boost', 'Zone {n}, mehr Tempo': 'Zone {n}, more speed',
});
const LOCK = 650; // ms after a crash before a key or tap starts the next run

export function mountNeonDrift(container, { onScore, getBest, sound, net }) {
  const touch = isTouch();
  const quiet = calm();
  const root = document.createElement('div');
  root.className = 'nd';
  root.innerHTML = `<style>${CSS}</style>
    <div class="nd-keys" ${touch ? '' : 'hidden'}><button type="button" class="nd-key" data-key="left" aria-label="${t('Spur links')}">${ARROW(-1)}</button><button type="button" class="nd-key dash" data-key="dash">Dash<i></i></button><button type="button" class="nd-key" data-key="right" aria-label="${t('Spur rechts')}">${ARROW(1)}</button></div>
    <div class="nd-screen" hidden></div>`;
  container.append(root);
  const screen = root.querySelector('.nd-screen');
  const keys = Object.fromEntries([...root.querySelectorAll('.nd-key')].map((b) => [b.dataset.key, b]));
  const bar = keys.dash.querySelector('i');

  let run = null;
  let started = false;
  let paused = false;
  let banner = 0;
  let bestBefore = 0;
  let crashed = 0;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let ready = -1;
  let shown = -1;
  const pointers = new Map();
  let party = null; // the common race, only online
  let cam = null; // road of the racer one watches
  let camId = null;
  let clock = 0; // seconds since the start of the run
  let was = [];
  const seen = new Map(); // ghost -> what is shown, eases towards what is known

  const stage = createStage(root, () => { view?.layout(); root.classList.toggle('wide', stage.w * 1.15 >= stage.h); }, () => frame(0));
  const view = createView(stage, quiet);

  const HEAR = {
    zone() { banner = 1.9; view.newZone(); sound.powerup(); },
    dash() { view.burst(run.s, '#5eead4', 18); sound.powerup(); },
    coin(n) { view.burst(run.s, '#fbbf24', 4, 8); sound.tone(700 + n * 70, 0.05, 'triangle', 0.05, 900 + n * 70); },
    line() { view.burst(run.s, '#fde68a', 14, 8); sound.score(); },
    shield() { view.burst(run.s, '#38bdf8', 18, 8); sound.powerup(); },
    pad() { view.shake(4); view.burst(run.s, '#5eead4', 16, -4); sound.powerup(); },
    smash() { view.shake(7); view.burst(run.s, '#f43f5e', 22, 10); sound.hit(); },
    save() { view.shake(9); view.burst(run.s, '#38bdf8', 26, 10); sound.hit(); },
    scrape() { view.shake(4); view.burst(run.s, '#fde68a', 10); sound.noise(0.09, 0.07, 2600); },
    crash() {
      view.shake(14);
      view.burst(run.s, '#f43f5e', 34, 10);
      view.burst(run.s, '#5eead4', 22, 10);
      sound.gameover();
      crashed = performance.now();
      if (party) party.finish(run.s.score, sampleOf(run.s), clock);
      else setTimeout(() => { if (run?.s.dead && screen.hidden && root.isConnected) showEnd(); }, 480);
    },
  };

  function fresh(seed = (Math.random() * 2 ** 31) | 0) {
    run = createRun({ seed, on: (e, d) => HEAR[e]?.(d) });
    view.reset();
    acc = 0;
    banner = 0;
    shown = -1;
    pointers.clear();
    bestBefore = getBest?.() || 0;
    onScore(0);
    run.step();
  }
  function begin() {
    if (!run || run.s.dead || run.s.tau > 0.1) fresh();
    started = true;
    show('');
    banner = 1.6;
    sound.click();
  }
  function restart() {
    if (party) { party.restart(); return; }
    fresh();
    if (started) begin();
    else showStart();
  }

  function show(html) {
    const had = screen.contains(document.activeElement);
    screen.hidden = !html;
    screen.innerHTML = html;
    root.querySelector('.nd-keys').hidden = !touch || Boolean(html);
    if (!html && had) (container.closest('[tabindex]') || container).focus?.({ preventScroll: true });
  }
  function showStart() {
    const best = getBest?.() || 0;
    show(`<div class="nd-box"><h2>Neon Drift</h2><p class="nd-sub">${best > 0 ? t('Rekord: {n}', { n: fmt(best) }) : t('Weiche den Blöcken aus, sammle Münzen')}</p>
      <button type="button" class="nd-go">${t('Starten')}</button>
      <p class="nd-note">${t(touch ? 'Wischen oder Tasten wechseln die Spur. Dash rammt Blöcke weg.' : '← → wechselt die Spur, Leertaste ist der Dash. Er rammt Blöcke weg.')}</p></div>`);
  }
  function showEnd() {
    const { score, zone, coins } = run.s;
    const record = score > bestBefore && bestBefore > 0;
    show(`<div class="nd-box"><p class="nd-sub">${t(record ? 'Neuer Rekord' : 'Crash')}</p><div class="nd-num">${fmt(score)}</div>
      <div class="nd-facts"><span><b>${zone}</b>${t('Zone')}</span><span><b>${coins}</b>${t('Münzen')}</span><span><b>${fmt(Math.max(score, bestBefore))}</b>${t('Rekord')}</span></div>
      <button type="button" class="nd-go">${t('Nochmal')}</button></div>`);
  }
  screen.addEventListener('click', (e) => { if (e.target.closest('.nd-go')) go(); });
  function go() {
    if (paused || (run.s.dead && performance.now() - crashed < LOCK)) return;
    begin();
  }

  /* ---- Together: the others on the same road ---- */

  if (net) {
    let road = 0;
    party = createTogether({
      root, net, sound, first: FIRST, mix: between, ahead: onward, unit: (n) => fmt(n),
      onPrepare({ seed }) {
        road = seed;
        started = false;
        cam = null;
        camId = null;
        clock = 0;
        was = [];
        seen.clear();
        fresh(seed);
        show('');
        root.querySelector('.nd-keys').hidden = !touch;
      },
      onGo(late) {
        started = true;
        acc = Math.min(late, 0.25);
        banner = 1.6;
      },
      onWatch() { root.querySelector('.nd-keys').hidden = true; },
      onLost() { run.s.dead = true; },
    });
    party.road = () => createRun({ seed: road, on: (e) => { if (e === 'zone') view.newZone(); else if (e === 'smash') { view.shake(4); view.burst(cam.s, '#f43f5e', 16, 10); } } });
  }
  /** Tells the others about this tick. Everything that changes the way is sent exactly. */
  function tell() {
    const { s } = run;
    clock += DT;
    const now = [s.lane, s.dash > 0, s.boost > 0, s.shield, Math.sign(s.boost - (was[5] ?? 0)) > 0];
    const key = now.some((v, i) => v !== was[i]);
    was = [...now, s.boost];
    party.record(clock, sampleOf(s), s.score, key);
  }
  function others(dt, live, skip = null) {
    return party.ghosts(live).filter((g) => g.id !== skip).map((g) => {
      const side = (((g.slot * 5) % 7) - 3) * 8; // side by side while they are in the same place
      const old = seen.get(g.id);
      const know = { tau: g.s.tau, x: g.s.x, bank: g.s.bank };
      const o = old && live && !g.dead && Math.abs(old.tau - know.tau) < 1.5 ? old : know;
      if (o !== know) {
        // news about the others arrive late: run on and make up the difference softly
        o.tau += dt * (g.s.dash > 0 || g.s.boost > 0 ? 1.4 : 1);
        o.tau += (know.tau - o.tau) * Math.min(1, dt * 7);
        o.x += (know.x - o.x) * Math.min(1, dt * 24);
        o.bank += (know.bank - o.bank) * Math.min(1, dt * 14);
      }
      seen.set(g.id, o);
      return { id: g.id, pos: posAt(Math.max(0, o.tau)), x: o.x + side, bank: o.bank, color: g.color, alpha: g.alpha, fast: g.s.dash > 0 || g.s.boost > 0, shield: g.s.shield, dead: g.dead, gone: g.gone };
    });
  }
  function names(list) {
    const { w, h } = stage;
    const far = (d) => `${fmt(Math.abs(d) * 0.078)} m`;
    party.labels(list.map((m) => {
      if (m.out === 'behind') return { id: m.id, x: m.x, y: h - (touch && party.phase !== 'watch' ? 124 : party.phase === 'watch' ? 92 : 20), edge: 180, far: -m.d, text: far(m.d) };
      if (m.out === 'ahead') return { id: m.id, x: w / 2, y: m.y - 16, edge: 0, far: m.d, text: far(m.d) };
      return { id: m.id, x: m.x, y: m.d > 800 ? Math.min(m.y, view.v.sky - 12) : m.y, alpha: m.alpha, text: Math.abs(m.d) > 260 ? far(m.d) : '' };
    }));
  }
  /** Watching: the camera sits behind the craft of somebody who is still in. */
  function watch(dt) {
    const g = party.watched();
    if (!g) return false;
    if (!cam || camId !== g.id || posAt(g.s.tau) < cam.s.pos - 60) {
      cam = party.road();
      camId = g.id;
      view.reset();
    }
    cam.follow(g.s);
    cam.s.dead = g.dead;
    view.draw(cam.s, 1, paused ? 0 : dt, { running: !g.dead && !paused, banner: 0, hud: true, watch: g.color, others: others(dt, false, g.id) });
    names(view.v.marks);
    return true;
  }

  function frame(dt) {
    const s = run?.s;
    if (!s) return;
    const phase = party?.tick();
    if ((phase === 'watch' || (phase === 'end' && cam)) && watch(dt)) return;
    if (started && !paused) {
      acc += dt;
      while (acc >= DT) {
        run.step();
        if (party && !s.dead) tell();
        acc -= DT;
      }
      banner = Math.max(0, banner - dt);
      const score = Math.floor(s.score);
      if (score !== shown) onScore((shown = score));
    }
    const live = started && !paused;
    view.draw(s, live ? acc / DT : 1, paused ? 0 : dt, { running: live && !s.dead, banner, hud: started, others: party && others(paused ? 0 : dt, true) });
    if (party) names(view.v.marks);
    const charge = Math.round((1 - s.cool / 1.85) * 40) / 40;
    if (touch && charge !== ready) { ready = charge; bar.style.transform = `scaleX(${Math.max(0, charge)})`; }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    frame(dt);
  }

  /* ---- Input: keys and buttons act at once, a swipe acts while the finger is still moving ---- */

  const live = () => started && !paused && !run.s.dead;
  function shift(dir) {
    if (party && !live() && party.switchTo(dir)) { sound.click(); return; }
    if (live() && run.shift(dir)) { sound.click(); party?.input(); }
  }
  function dash() {
    if (live() && run.dash()) party?.input();
  }
  const onKey = (e) => {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const act = k === 'arrowleft' || k === 'a' ? 'left' : k === 'arrowright' || k === 'd' ? 'right' : k === ' ' || k === 'arrowup' || k === 'w' ? 'dash' : k === 'enter' ? 'enter' : '';
    if (!act) return;
    if ((k === ' ' || k === 'enter') && e.target.closest?.('button, a, input')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (party?.phase === 'end') { if (act === 'dash' || act === 'enter') party.next(); return; }
    if (!screen.hidden) { if (k === ' ' || k === 'enter') go(); return; }
    if (act === 'left') shift(-1);
    else if (act === 'right') shift(1);
    else if (act === 'dash') dash();
  };
  const onDown = (e) => {
    e.preventDefault();
    if (party?.phase === 'watch') { party.switchTo(1); return; }
    if (!live() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, at: performance.now(), swiped: false });
  };
  const onMove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p || !live()) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) > (p.swiped ? 62 : 24) && Math.abs(dx) > Math.abs(dy)) shift(Math.sign(dx));
    else if (!p.swiped && dy < -36 && -dy > Math.abs(dx)) dash();
    else return;
    Object.assign(p, { x: e.clientX, y: e.clientY, swiped: true });
  };
  const onUp = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p || p.swiped || e.type !== 'pointerup' || performance.now() - p.at > 350) return;
    // a plain tap on the road: left half, right half
    const r = root.getBoundingClientRect();
    shift(e.clientX < r.left + r.width / 2 ? -1 : 1);
  };
  const onPress = (e) => {
    const b = e.target.closest('.nd-key');
    if (!b) return;
    e.preventDefault();
    b.classList.add('on');
    setTimeout(() => b.classList.remove('on'), 120);
    if (b.dataset.key === 'dash') dash();
    else shift(b.dataset.key === 'left' ? -1 : 1);
  };
  const release = () => pointers.clear();

  stage.canvas.addEventListener('pointerdown', onDown);
  root.querySelector('.nd-keys').addEventListener('pointerdown', onPress);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('keydown', onKey);
  addEventListener('blur', release);

  stage.fit();
  fresh();
  stage.ready = true;
  if (!net) showStart();
  raf = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(value) {
      paused = Boolean(value);
      last = 0;
      party?.setPaused(paused);
      release();
    },
    destroy() {
      cancelAnimationFrame(raf);
      party?.destroy();
      stage.destroy();
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey);
      removeEventListener('blur', release);
      root.remove();
      run = null;
    },
    debug: { get run() { return run; }, view, get party() { return party; }, get cam() { return cam; } },
  };
}
