// Cyber Duel: the original paddle duel to seven. Rules: cyber-duel/rules.js, picture: view.js, online: net.js.
import { addStrings, t } from '../i18n.js';
import { DISPLAY, calm, clamp, createStage, fmt, isTouch, screenCss } from './prism/kit.js';
import { DT, LEVELS, TH, WIN, createMatch } from './cyber-duel/rules.js';
import { createView } from './cyber-duel/view.js';
import { createGuest, createHost } from './cyber-duel/net.js';

addStrings({
  'Leicht': 'Easy', 'Mittel': 'Medium', 'Schwer': 'Hard', 'KI': 'CPU', 'Spieler {n}': 'Player {n}', 'Du': 'You', 'KI {level}': 'CPU {level}', '{name} (KI hilft)': '{name} (CPU helps)',
  'Zu zweit an diesem Gerät, bis {n} Punkte': 'Two players on this device, first to {n}', 'Rekord: {n}': 'Best: {n}', 'Duell bis {n} Punkte': 'First to {n} points',
  '1 Spieler': '1 player', '2 Spieler': '2 players', 'Spieler': 'Players', 'Stärke der KI': 'CPU level', 'Match starten': 'Start match',
  'Jeder zieht in seiner Hälfte. Tippen ist ein Smash.': 'Each player drags in their own half. Tap to smash.',
  'Links W und S, Smash mit Leertaste. Rechts ↑ und ↓, Smash mit Enter.': 'Left: W and S, Space to smash. Right: ↑ and ↓, Enter to smash.',
  'Ziehen bewegt, Schwung gibt Spin. Tippen ist ein Smash.': 'Drag to move, swing for spin. Tap to smash.',
  'Maus oder W und S, Schwung gibt Spin. Klick oder Leertaste ist ein Smash.': 'Mouse or W and S, swing for spin. Click or Space to smash.',
  'Gewonnen': 'You win', 'Verloren': 'You lose', '{name} gewinnt': '{name} wins', 'Sieg': 'Victory', 'Niederlage': 'Defeat', '{n} Punkte · Rekord {best}': '{n} points · Best {best}',
  'Revanche': 'Rematch', 'Menü': 'Menu', 'Weiter': 'Continue', 'Als Nächstes: {a} gegen {b}': 'Up next: {a} vs {b}', 'Weiter in {n} s': 'Continues in {n} s', 'Gleich geht es weiter': 'Continuing shortly',
  'Warte auf den Host': 'Waiting for the host', 'Gleich geht es los': 'Starting shortly', 'Du schaust zu, danach bist du dran': 'You are watching, your turn is next', 'Beenden?': 'Quit?',
  'Tippen für harten Aufschlag': 'Tap for a power serve', 'Enter für harten Aufschlag': 'Enter for a power serve', 'Leertaste für harten Aufschlag': 'Space for a power serve',
  'Du schaust zu': 'You are watching', 'Ziehen bewegt, Tippen ist ein Smash': 'Drag to move, tap to smash', 'Links: W, S und Leertaste · Rechts: ↑, ↓ und Enter': 'Left: W, S and Space · Right: ↑, ↓ and Enter',
  'Du spielst rechts': 'You play on the right', 'Du spielst links': 'You play on the left', 'Schwung gibt Spin, Klick oder Leertaste ist ein Smash': 'Swing for spin, click or Space to smash',
});
const KEY = 'spielzone_duell_v2';
const CSS = `${screenCss('cd', '#5eead4', '#04211c', '#080a13')}
.cd-menu{position:absolute;left:50%;top:0;transform:translateX(-50%);background:none;padding:0 12px!important;color:#c9d1df;font-weight:600!important;min-height:52px!important}
.cd-menu span{display:block;padding:6px 14px;border-radius:9px;background:#ffffff17;box-shadow:inset 0 0 0 1px #ffffff2b;font-size:15px}
.cd-menu:hover span{background:#ffffff2b;color:#fff}
.cd.up .cd-menu{left:auto;right:14px;top:50%;transform:translateY(-50%)}
.cd-help{position:absolute;left:0;right:0;bottom:13px;pointer-events:none;color:#b3bdce;font-size:15px}
.cd.up .cd-help,.cd.low .cd-help{display:none}
.cd.up .cd-help.watch{display:block;bottom:auto;top:50%;transform:translateY(-50%)}
.cd.up .cd-help.watch span{padding:6px 14px;border-radius:9px;background:#080a13cc}
.cd-score{display:flex;justify-content:center;gap:.35em;font-family:${DISPLAY};font-weight:800;font-size:clamp(50px,12cqmin,88px);line-height:1;font-variant-numeric:tabular-nums}
.cd-score b:first-child{color:#5eead4}.cd-score b:last-child{color:#b7a2ff}
.cd-turned{position:absolute;left:0;right:0;top:15%;transform:rotate(180deg);font-family:${DISPLAY};font-weight:800;font-size:40px;pointer-events:none}
`;
const seg = (name, items, on, label) => `<div class="cd-seg" role="group" aria-label="${label}">${items.map(([id, text]) => `<button type="button" data-${name}="${id}" aria-pressed="${id === on}">${text}</button>`).join('')}</div>`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function mountCyberDuel(container, { onScore, getBest, sound, net }) {
  const touch = isTouch();
  const quiet = calm();
  const hosting = Boolean(net?.isHost);
  let level = 1;
  try { level = clamp(Number(JSON.parse(localStorage.getItem(KEY))?.level ?? 1) | 0, 0, 2); } catch { /* first time */ }
  let two = false;

  const root = document.createElement('div');
  root.className = 'cd';
  root.innerHTML = `<style>${CSS}</style><p class="cd-help"></p><button type="button" class="cd-menu" data-do="quit" hidden><span>${t('Menü')}</span></button><div class="cd-screen" hidden></div>`;
  container.append(root);
  const screen = root.querySelector('.cd-screen');
  const help = root.querySelector('.cd-help');
  const quit = root.querySelector('.cd-menu');

  const match = !net || hosting ? createMatch(onEvent) : null;
  const host = hosting ? createHost(net, match) : null;
  const guest = net && !hosting ? createGuest(net, onEvent) : null;
  const s = (match || guest).s;
  const line = host || guest; // whichever end of the connection this is

  let points = 0;
  let paused = false;
  let shown = ''; // key of the open screen
  let endedAt = 0;
  let leaving = 0;
  let acc = 0;
  let last = 0;
  let raf = 0;
  const pointers = new Map();

  const stage = createStage(root, () => {
    view?.layout();
    root.classList.toggle('up', stage.h > stage.w * 1.15);
    root.classList.toggle('low', stage.h < 430);
  }, () => frame(0));
  const view = createView(stage, quiet);

  /* ---- Who sits where ---- */

  const mySide = () => (net ? line.sideOf : 0);
  const nameOf = (id) => net.players().find((p) => p.id === id)?.name || t('KI');
  function names() {
    if (!net) return two ? [1, 2].map((n) => t('Spieler {n}', { n })) : [t('Du'), t('KI {level}', { level: t(LEVELS[level].name) })];
    return line.h.seats.map((id, i) => (id === net.selfId ? t('Du') : !id ? t('KI') : s.pads[i].ai !== null && s.phase === 'play' ? t('{name} (KI hilft)', { name: nameOf(id) }) : nameOf(id)));
  }

  /* ---- Sound, points ---- */

  function score(n) {
    if (net || two) return; // the record only counts matches against the computer
    points += Math.round(n * LEVELS[level].mult);
    onScore(points);
  }
  function onEvent(kind, d) {
    host?.note(kind, d);
    view.event(kind, d);
    const me = mySide();
    if (kind === 'rail') sound.click();
    else if (kind === 'serve') { if (d.power) sound.shoot(false); }
    else if (kind === 'gate') sound.powerup();
    else if (kind === 'hit') {
      if (d.hard) sound.shoot(false);
      else sound.score();
      if (d.side === 0) score(d.hard ? 8 : 4);
    } else if (kind === 'goal') {
      if (d.side === me || (two && !net) || me < 0) sound.powerup();
      else sound.hit();
      if (d.side === 0) score(30 + d.rally * 3);
    } else if (kind === 'over') {
      if (d.side === 0) score(100);
      if (d.side !== me && me >= 0 && !two) sound.gameover();
    }
  }

  /* ---- Screens ---- */

  function show(key, html = '') {
    if (key === shown) return;
    const had = screen.contains(document.activeElement);
    shown = key;
    screen.hidden = !key;
    screen.innerHTML = html;
    if (key) release();
    if (had) (container.closest('[tabindex]') || container).focus?.({ preventScroll: true });
  }
  function menu() {
    const best = getBest?.() || 0;
    show(`menu ${two} ${level}`, `<div class="cd-box"><h2>Cyber Duel</h2>
      <p class="cd-sub">${two ? t('Zu zweit an diesem Gerät, bis {n} Punkte', { n: WIN }) : best > 0 ? t('Rekord: {n}', { n: fmt(best) }) : t('Duell bis {n} Punkte', { n: WIN })}</p>
      ${seg('two', [['0', t('1 Spieler')], ['1', t('2 Spieler')]], two ? '1' : '0', t('Spieler'))}
      ${two ? '' : seg('level', LEVELS.map((l, i) => [String(i), t(l.name)]), String(level), t('Stärke der KI'))}
      <button type="button" class="cd-go" data-do="start">${t('Match starten')}</button>
      <p class="cd-note">${t(two ? (touch ? 'Jeder zieht in seiner Hälfte. Tippen ist ein Smash.' : 'Links W und S, Smash mit Leertaste. Rechts ↑ und ↓, Smash mit Enter.') : touch ? 'Ziehen bewegt, Schwung gibt Spin. Tippen ist ein Smash.' : 'Maus oder W und S, Schwung gibt Spin. Klick oder Leertaste ist ein Smash.')}</p></div>`);
  }
  const total = () => `<div class="cd-score"><b>${s.pads[0].score}</b><span>:</span><b>${s.pads[1].score}</b></div>`;
  function result() {
    const w = s.winner;
    if (!net) {
      const best = Math.max(points, getBest?.() || 0);
      show('over', `${two && view.v.portrait ? `<p class="cd-turned">${t(w === 1 ? 'Gewonnen' : 'Verloren')}</p>` : ''}<div class="cd-box"><h2>${two ? t('{name} gewinnt', { name: names()[w] }) : t(w === 0 ? 'Sieg' : 'Niederlage')}</h2>${total()}
        ${two ? '' : `<p class="cd-sub">${t('{n} Punkte · Rekord {best}', { n: fmt(points), best: fmt(best) })}</p>`}
        <button type="button" class="cd-go" data-do="again">${t('Revanche')}</button>
        <div class="cd-row"><button type="button" data-do="menu">${t('Menü')}</button></div></div>`);
      return;
    }
    const me = mySide();
    const { next, cd } = line.h;
    const who = (id) => (id === net.selfId ? t('Du') : id ? esc(nameOf(id)) : t('KI'));
    const title = me < 0 ? t('{name} gewinnt', { name: esc(names()[w]) }) : t(w === me ? 'Sieg' : 'Niederlage');
    const mine = me >= 0 || next?.includes(net.selfId);
    const left = Math.max(1, Math.ceil(cd));
    show(`over ${w} ${me} ${next} ${next ? left : ''}`, `<div class="cd-box"><h2>${title}</h2>${total()}
      ${next ? `<p class="cd-sub">${t('Als Nächstes: {a} gegen {b}', { a: who(next[0]), b: who(next[1]) })}</p>` : ''}
      ${mine ? `<button type="button" class="cd-go" data-do="again">${t(next ? 'Weiter' : 'Revanche')}</button>` : ''}
      ${next ? `<p class="cd-note">${t('Weiter in {n} s', { n: left })}</p>` : mine ? '' : `<p class="cd-note">${t('Gleich geht es weiter')}</p>`}</div>`);
  }
  function wait(text) { show(`wait ${text}`, `<div class="cd-box"><h2>Cyber Duel</h2><p class="cd-sub">${esc(t(text))}</p></div>`); }

  function screens() {
    quit.hidden = Boolean(net) || s.phase !== 'play' || Boolean(shown);
    if (net) {
      if (guest?.lost) return wait('Warte auf den Host');
      if (s.phase === 'idle') return wait(mySide() >= 0 ? 'Gleich geht es los' : 'Du schaust zu, danach bist du dran');
      if (s.phase === 'play') return show('');
      endedAt ||= performance.now();
      if (performance.now() - endedAt > 900) result();
      return undefined;
    }
    if (s.phase === 'over' && !shown) {
      endedAt ||= performance.now();
      if (performance.now() - endedAt > 700) result();
    }
    return undefined;
  }

  function start() {
    points = 0;
    onScore(0);
    s.pads[0].ai = null;
    s.pads[1].ai = two ? null : level;
    match.start();
    view.clear();
    endedAt = 0;
    leaving = 0;
    quit.firstChild.textContent = t('Menü');
    acc = 0;
    pointers.clear();
    show('');
    sound.click();
  }
  function toMenu() {
    s.phase = 'idle';
    s.balls = [];
    s.gate = null;
    points = 0;
    onScore(0);
    menu();
  }
  function again() {
    if (net) line.again();
    else start();
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || paused) return;
    const d = b.dataset;
    if (d.do === 'start') return start();
    if (d.do === 'again') return again();
    sound.click();
    if (d.do === 'menu') toMenu();
    else if (d.do === 'quit') {
      // a second press confirms
      if (leaving > 0) toMenu();
      else { leaving = 2.2; quit.firstChild.textContent = t('Beenden?'); }
    } else {
      if (d.two) two = d.two === '1';
      if (d.level) { level = Number(d.level); try { localStorage.setItem(KEY, JSON.stringify({ level })); } catch { /* private mode */ } }
      menu();
      screen.querySelector(d.two ? `[data-two="${d.two}"]` : `[data-level="${d.level}"]`)?.focus({ preventScroll: true });
    }
  });

  /* ---- Time ---- */

  function advance(now) {
    // an online host keeps up with real time even when its tab gets few ticks
    const dt = clamp((now - (last || now)) / 1000, 0, hosting ? 0.5 : 0.05);
    last = now;
    if (paused) return 0;
    if (guest) guest.frame(dt);
    else {
      acc += dt;
      while (acc >= DT) {
        match.step();
        acc -= DT;
      }
      host?.tick(dt);
    }
    if (s.phase === 'play') endedAt = 0;
    if (leaving > 0 && (leaving -= dt) <= 0) quit.firstChild.textContent = t('Menü');
    return dt;
  }
  function frame(dt) {
    screens();
    const me = mySide();
    view.turn(Boolean(net) && me === 1, two && !net);
    const canServe = s.server >= 0 && (net ? s.server === me : true);
    const hint = canServe ? t(touch ? 'Tippen für harten Aufschlag' : two && s.server === 1 ? 'Enter für harten Aufschlag' : 'Leertaste für harten Aufschlag') : '';
    view.draw(s, guest || paused ? 1 : acc / DT, dt, { names: names(), hint, turnHint: two && !net && s.server === 1 && view.v.portrait, quietScores: Boolean(shown) });
    const watching = Boolean(net) && me < 0;
    const text = s.phase !== 'play' ? '' : watching ? t('Du schaust zu') : two && !net ? t(touch ? 'Ziehen bewegt, Tippen ist ein Smash' : 'Links: W, S und Leertaste · Rechts: ↑, ↓ und Enter') : `${net ? `${t(me ? 'Du spielst rechts' : 'Du spielst links')} · ` : ''}${t(touch ? 'Ziehen bewegt, Tippen ist ein Smash' : 'Schwung gibt Spin, Klick oder Leertaste ist ein Smash')}`;
    if (help.dataset.text !== text) {
      help.dataset.text = text;
      help.innerHTML = `<span>${text}</span>`;
      help.classList.toggle('watch', watching);
    }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    frame(advance(now));
  }
  // Background tabs get no frames: a worker keeps a hosted match running for the others
  let ticker = null;
  if (hosting) {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 30)'], { type: 'text/javascript' }));
    ticker = new Worker(url);
    URL.revokeObjectURL(url);
    ticker.onmessage = () => { if (document.hidden) advance(performance.now()); };
  }

  /* ---- Input ---- */

  const active = () => !paused && !shown && s.phase === 'play';
  function smash(side) {
    if (!active() || side < 0) return;
    if (guest) guest.smash();
    else match.smash(side);
  }
  function release() {
    pointers.clear();
    for (const p of s.pads) p.neg = p.pos = false;
  }
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || paused) return;
    const down = e.type === 'keydown';
    const k = e.key.toLowerCase();
    const wasd = { w: 'neg', a: 'neg', s: 'pos', d: 'pos' }[k];
    const arrow = { arrowup: 'neg', arrowleft: 'neg', arrowdown: 'pos', arrowright: 'pos' }[k];
    if (wasd || arrow) {
      if (shown) return;
      const local = two && !net;
      const side = local ? (arrow ? 1 : 0) : mySide();
      if (side < 0) return;
      if (down) e.preventDefault();
      let way = wasd || arrow;
      if (view.v.portrait && view.v.flip) way = way === 'neg' ? 'pos' : 'neg';
      s.pads[side][way] = down;
      return;
    }
    if (!down || (k !== ' ' && k !== 'enter') || e.target.closest?.('button, a, input')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (shown) screen.querySelector('.cd-go')?.click();
    else smash(net ? mySide() : k === 'enter' && two ? 1 : 0);
  };
  const local = (e) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const lim = (side, y) => clamp(y, s.pads[side].h / 2, TH - s.pads[side].h / 2);
  const onDown = (e) => {
    e.preventDefault();
    if (!active() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const [x, y] = local(e);
    const half = view.v.portrait ? (y > stage.h / 2 ? 0 : 1) : x < stage.w / 2 ? 0 : 1;
    const side = net ? mySide() : two ? half : 0;
    if (side < 0) return;
    if (e.pointerType === 'mouse') {
      if (!two || net) s.pads[side].target = lim(side, view.across(x, y));
      smash(side);
      return;
    }
    // a second finger on the same side is an instant smash
    if ([...pointers.values()].some((p) => p.side === side)) { smash(side); return; }
    pointers.set(e.pointerId, { side, x: e.clientX, y: e.clientY, moved: 0, at: performance.now() });
  };
  // The mouse steers directly, fingers relatively, so they never have to sit on the paddle
  const onMove = (e) => {
    if (!active()) return;
    if (e.pointerType === 'mouse') {
      const side = mySide();
      if ((!two || net) && side >= 0) s.pads[side].target = lim(side, view.across(...local(e)));
      return;
    }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const { L, v } = view;
    const d = v.portrait ? ((e.clientX - p.x) / L.v) * (v.flip ? -1 : 1) * 1.3 : ((e.clientY - p.y) / ((L.bottom - L.top) / TH)) * 1.35;
    p.moved += Math.abs(v.portrait ? e.clientX - p.x : e.clientY - p.y);
    p.x = e.clientX;
    p.y = e.clientY;
    const pad = s.pads[p.side];
    pad.target = lim(p.side, (pad.target ?? pad.y) + d);
  };
  const onUp = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (p && e.type === 'pointerup' && p.moved < 10 && performance.now() - p.at < 350) smash(p.side);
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
  onScore(0);
  if (!net) menu();
  raf = requestAnimationFrame(loop);

  return {
    restart() {
      if (host) host.restart();
      else if (!net) { if (s.phase === 'idle') menu(); else start(); }
    },
    setPaused(value) {
      if (net) return; // a shared match cannot be frozen by one side
      paused = Boolean(value);
      last = 0;
      release();
    },
    destroy() {
      cancelAnimationFrame(raf);
      ticker?.terminate();
      line?.destroy();
      stage.destroy();
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', release);
      root.remove();
    },
    debug: { s, line, view, get level() { return level; }, get shown() { return shown; } },
  };
}
