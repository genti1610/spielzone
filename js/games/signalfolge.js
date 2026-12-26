// Echo Pads: listen, remember, repeat. Sound: signalfolge/audio.js, picture: signalfolge/view.js.
import { TUNING, createVoice } from './signalfolge/audio.js';
import { createView } from './signalfolge/view.js';
import { addStrings, locale, onLang, t } from '../i18n.js';

const SAVE = 'spielzone_echopads';
const POINTS = 10; // for every correct tone
// step: seconds from one tone to the next in round 1, quick: factor per round, limit: seconds to answer a tone
const MODES = {
  classic: { name: 'Klassisch', text: 'Vier Pads, jede Runde ein Ton mehr', pads: 4, step: 0.62, quick: 0.955 },
  six: { name: '6 Pads', text: 'Sechs Pads, jede Runde ein Ton mehr', pads: 6, step: 0.62, quick: 0.96 },
  nine: { name: '9 Pads', text: 'Neun Pads, jede Runde ein Ton mehr', pads: 9, step: 0.64, quick: 0.965 },
  back: { name: 'Rückwärts', text: 'Spiel die Folge vom letzten zum ersten Ton', pads: 4, step: 0.62, quick: 0.965, back: true },
  tempo: { name: 'Tempo', text: 'Von Anfang an schnell, 1,5 Sekunden je Ton', pads: 4, step: 0.34, quick: 0.965, limit: 1.5 },
};
const FASTEST = 0.19;

addStrings({
  'Klassisch': 'Classic', '6 Pads': '6 pads', '9 Pads': '9 pads', 'Rückwärts': 'Reverse', 'Tempo': 'Speed',
  'Vier Pads, jede Runde ein Ton mehr': 'Four pads, one more tone every round',
  'Sechs Pads, jede Runde ein Ton mehr': 'Six pads, one more tone every round',
  'Neun Pads, jede Runde ein Ton mehr': 'Nine pads, one more tone every round',
  'Spiel die Folge vom letzten zum ersten Ton': 'Play the sequence from the last tone to the first',
  'Von Anfang an schnell, 1,5 Sekunden je Ton': 'Fast from the start, 1.5 seconds per tone',
  'Start': 'Start', 'Nochmal': 'Again', 'Modus': 'Mode', 'Modus wählen': 'Change mode', 'Runde': 'Round', 'Punkte': 'Score', 'Highscore': 'High score', 'Neuer Highscore': 'New high score',
  'Zuhören': 'Listen', 'Du bist dran': 'Your turn', 'Du bist dran: rückwärts': 'Your turn: reverse', 'Richtig': 'Correct', 'Falscher Ton': 'Wrong tone', 'Zu langsam': 'Too slow',
  'Runde {n}': 'Round {n}',
});

const CSS = `
.ep{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:#140a10;color:#fbeef0;font:500 16px/1.35 "Figtree",system-ui,sans-serif;text-align:left}
.ep *{box-sizing:border-box}
.ep [hidden]{display:none!important}
.ep p{margin:0}
.ep button{font:inherit;color:inherit;border:0;margin:0;cursor:pointer;touch-action:manipulation}
.ep-stage{position:absolute;inset:0}
.ep-title,.ep-num,.ep-say,.ep-go{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-variant-numeric:tabular-nums}
.ep-hud{position:absolute;left:0;right:0;top:0;height:86px;padding:0 max(26px,calc(12px + env(safe-area-inset-right,0px))) 0 max(26px,calc(12px + env(safe-area-inset-left,0px)));display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;pointer-events:none}
.ep-hud small{display:block;font-size:14px;font-weight:600;color:#d9b9c4}
.ep-round .ep-num{font-size:40px;font-weight:800;line-height:1}
.ep-best{text-align:right}
.ep-best p{font-size:15px;font-weight:600;color:#d9b9c4;display:flex;gap:9px;align-items:baseline;justify-content:flex-end}
.ep-best .ep-num{font-size:25px;font-weight:700;line-height:1.16;color:#fbeef0}
.ep-best.new p+p,.ep-best.new p+p .ep-num{color:#ffc88a}
.ep-say{text-align:center;font-size:30px;font-weight:700;letter-spacing:-.02em;line-height:1.05}
.ep-say::after{content:"";display:block;height:4px;border-radius:2px;margin:9px auto 0;width:44px;background:#5c3a48}
.ep-say.you::after{background:#ffa3c0;width:100%}
.ep-say.bad::after{background:#ff4f45;width:100%}
.ep-time{position:absolute;left:max(26px,calc(12px + env(safe-area-inset-left,0px)));right:max(26px,calc(12px + env(safe-area-inset-right,0px)));top:84px;height:4px;border-radius:2px;background:#3b222d;overflow:hidden}
.ep-time i{display:block;height:100%;background:#ffa3c0;transform-origin:left}
.ep-ui{position:absolute;inset:0;width:47%;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:18px 0 max(18px,calc(10px + env(safe-area-inset-bottom,0px))) max(5%,calc(14px + env(safe-area-inset-left,0px)))}
.ep-title{font-size:clamp(54px,min(8.6cqw,19cqh),128px);font-weight:800;line-height:.9;letter-spacing:-.05em}
.ep-total{font-size:clamp(54px,min(8.6cqw,20cqh),128px);font-weight:800;line-height:.9;letter-spacing:-.04em}
.ep-line{font-size:18px;font-weight:600;margin-top:12px!important}
.ep-line.new{color:#ffc88a}
.ep .ep-go{min-width:240px;min-height:64px;padding:0 48px;margin-top:clamp(16px,4cqh,34px);border-radius:14px;background:#ffc4d5;color:#35101f;font-size:26px;font-weight:700;letter-spacing:-.01em;transition:background .15s,transform .1s}
.ep-go:hover{background:#ffdbe5}.ep-go:active{transform:translateY(2px)}
.ep-modes{display:flex;flex-wrap:wrap;gap:4px;margin-top:clamp(16px,4.4cqh,36px);margin-left:-3px}
.ep .ep-modes button{min-height:46px;padding:0 13px;border-radius:10px;background:none;font-weight:600;color:#e6cbd4}
.ep-modes button:hover{background:rgba(255,196,213,.12)}
.ep .ep-modes button[aria-pressed=true]{background:rgba(255,196,213,.2);color:#fff;box-shadow:inset 0 -3px 0 #ffa3c0}
.ep-text{margin-top:9px!important;font-size:15px;color:#e6cbd4;min-height:1.35em}
.ep .ep-quiet{min-height:46px;margin:8px 0 0 -14px;padding:0 14px;background:none;border-radius:10px;font-weight:600;color:#e6cbd4}
.ep-quiet:hover{background:rgba(255,196,213,.12)}
.ep :focus-visible{outline:3px solid #fff;outline-offset:3px}
.ep-foot{display:flex;flex-direction:column;align-items:flex-start}
.ep.up .ep-ui{width:100%;padding:5cqh max(14px,env(safe-area-inset-right,0px)) max(3cqh,calc(12px + env(safe-area-inset-bottom,0px))) max(14px,env(safe-area-inset-left,0px));justify-content:space-between;align-items:center;text-align:center}
.ep.up .ep-foot{align-items:center}.ep.up .ep-quiet{margin-left:0}.ep.up .ep-modes{justify-content:center;margin-top:14px}.ep.up .ep-go{margin-top:0}
.ep.up .ep-title,.ep.up .ep-total{font-size:min(18.5cqw,11cqh)}
.ep.up .ep-hud{height:132px;padding:12px max(18px,env(safe-area-inset-right,0px)) 0 max(18px,env(safe-area-inset-left,0px));grid-template-columns:1fr 1fr;grid-template-rows:auto 1fr;gap:0}
.ep.up .ep-say{grid-column:1/3;grid-row:2;font-size:27px}
.ep.up .ep-round .ep-num{font-size:32px}.ep.up .ep-best .ep-num{font-size:21px}
.ep.up .ep-time{top:134px;left:max(18px,env(safe-area-inset-left,0px));right:max(18px,env(safe-area-inset-right,0px))}
.ep.low .ep-hud{right:auto;width:calc(206px + env(safe-area-inset-left,0px));height:100%;padding:16px 0 max(16px,calc(10px + env(safe-area-inset-bottom,0px))) calc(20px + env(safe-area-inset-left,0px));display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between}
.ep.low .ep-say,.ep.low .ep-best{text-align:left}.ep.low .ep-best p{justify-content:flex-start}.ep.low .ep-say{font-size:25px}.ep.low .ep-say::after{margin-left:0}
.ep.low .ep-time{left:calc(20px + env(safe-area-inset-left,0px));right:auto;width:166px;top:auto;bottom:calc(96px + env(safe-area-inset-bottom,0px))}
.ep.low .ep-go{min-height:52px;margin-top:12px}.ep.low .ep-modes{margin-top:12px}.ep.low .ep-title,.ep.low .ep-total{font-size:58px}.ep.low .ep-line{margin-top:6px!important}.ep.low .ep-text{margin-top:4px!important}.ep.low .ep-ui{padding:8px 0 max(8px,calc(6px + env(safe-area-inset-bottom,0px))) max(26px,calc(14px + env(safe-area-inset-left,0px)));width:50%}.ep.low .ep-modes{gap:0}.ep.low .ep-modes button{padding:0 9px;font-size:15px}
`;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/** The next tone. The same pad at most twice in a row. */
export function nextTone(seq, pads, rnd) {
  let p;
  do p = Math.floor(rnd() * pads); while (seq.length > 1 && seq.at(-1) === p && seq.at(-2) === p);
  return p;
}
export const stepTime = (mode, round) => Math.max(FASTEST, mode.step * mode.quick ** (round - 1));

export function mountSignalfolge(container, { onScore = () => {}, sound, net } = {}) {
  let best = {};
  try { best = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* private mode or broken entry */ }
  if (net) best = {}; // in a race the best of this round counts
  const root = document.createElement('div');
  root.className = 'ep';
  root.innerHTML = `<style>${CSS}</style><div class="ep-stage"></div>
    <div class="ep-hud" hidden><div class="ep-round"><small></small><span class="ep-num"></span></div><div class="ep-say" aria-live="polite"></div><div class="ep-best"><p></p><p></p></div></div>
    <div class="ep-time" hidden><i></i></div><div class="ep-ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.ep-hud');
  const ui = $('.ep-ui');
  const say = $('.ep-say');
  const bar = $('.ep-time');
  const view = createView($('.ep-stage'));
  const voice = createVoice(sound);

  let id = 'classic';
  let mode = MODES.classic;
  let screen = 'start'; // start | play | end
  let phase = 'rest'; // rest | watch | input | good | bad
  let clock = 0;
  let seq = [];
  let shown = 0; // tones played to the listener
  let at = 0; // tones repeated
  let score = 0;
  let record = false;
  let why = '';
  let seed = (Math.random() * 2 ** 31) | 0;
  let tries = 0;
  let rnd = Math.random;
  let paused = false;
  let destroyed = false;
  let armed = 0;
  const offs = [];
  const fmt = (n) => n.toLocaleString(locale());
  const target = (k) => (mode.back ? seq[seq.length - 1 - k] : seq[k]);

  function layout() {
    if (destroyed || !root.clientWidth) return;
    const W = root.clientWidth;
    const H = root.clientHeight;
    const up = H > W;
    const low = !up && H < 480;
    root.classList.toggle('up', up);
    root.classList.toggle('low', low);
    if (screen !== 'play') {
      // the instrument stands next to the text, on upright screens between title and buttons
      const head = ui.querySelector('.ep-head');
      const foot = ui.querySelector('.ep-foot');
      view.layout(mode.pads, up ? { l: 14, r: 14, t: head.offsetTop + head.offsetHeight + 12, b: H - foot.offsetTop + 14 } : { l: W * (low ? 0.52 : 0.47), r: W * 0.02, t: 14, b: 14 });
    } else view.layout(mode.pads, low ? { l: 216, r: 14, t: 6, b: 6 } : { l: 10, r: 10, t: up ? 144 : 92, b: up ? 16 : 10 });
    view.steps(seq.length, phase === 'watch' ? shown : at);
  }

  /* ---- Rounds ---- */

  function begin() {
    mode = MODES[id];
    if (!net) seed = (Math.random() * 2 ** 31) | 0;
    // In a race the first try is the same for everybody, the second try too, and so on.
    rnd = seeded((seed + tries * 7919) | 0);
    tries += 1;
    seq = [];
    score = 0;
    record = false;
    screen = 'play';
    ui.hidden = true;
    hud.hidden = false;
    view.signs();
    onScore(0);
    grow();
    layout();
  }

  function grow() {
    seq.push(nextTone(seq, mode.pads, rnd));
    listen();
  }

  function listen() {
    phase = 'watch';
    clock = seq.length === 1 ? -0.55 : -0.35;
    shown = 0;
    at = 0;
    bar.hidden = true;
    view.steps(seq.length, 0);
    draw();
  }

  const tone = (i, seconds, volume) => voice.note(TUNING[mode.pads][i], seconds, volume, view.side(i));

  function press(i) {
    if (paused || screen !== 'play' || phase !== 'input' || i < 0 || i >= mode.pads) return;
    view.press(i, true);
    if (i !== target(at)) { fail(i); return; }
    view.light(i, 0.14);
    tone(i, 0.32, 0.32);
    at += 1;
    clock = 0;
    score += POINTS;
    onScore(score);
    view.steps(seq.length, at);
    if (at === seq.length) {
      phase = 'good';
      bar.hidden = true;
      voice.done(TUNING[mode.pads][i]);
    }
    draw();
  }

  function fail(i) {
    phase = 'bad';
    clock = 0;
    why = i < 0 ? 'Zu langsam' : 'Falscher Ton';
    bar.hidden = true;
    view.signs(i, target(at));
    if (i >= 0) view.light(i, 0.2, 0.55);
    view.light(target(at), 1.1);
    voice.wrong();
    navigator.vibrate?.(40);
    record = score > (best[id] || 0);
    if (record) {
      best[id] = score;
      if (!net) { try { localStorage.setItem(SAVE, JSON.stringify(best)); } catch { /* lasts for this visit */ } }
    }
    draw();
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  view.stage.onFrame((dt) => {
    if (paused) return false;
    if (screen === 'start' && !calm && !net) {
      // the pads glow softly while nobody plays
      clock += dt;
      if (clock > 0.62) { clock = 0; view.light(Math.floor(Math.random() * mode.pads), 0.3, 0.85); }
      return true;
    }
    if (screen !== 'play') return false;
    clock += dt;
    if (phase === 'watch') {
      const step = stepTime(mode, seq.length);
      if (shown < seq.length && clock >= shown * step) {
        const p = seq[shown];
        const secs = step * 0.62;
        view.light(p, secs);
        tone(p, secs, 0.3);
        shown += 1;
        view.steps(seq.length, shown);
      } else if (shown === seq.length && clock >= shown * step - step * 0.1) {
        phase = 'input';
        clock = 0;
        view.steps(seq.length, 0);
        bar.hidden = !mode.limit;
        draw();
      }
    } else if (phase === 'input' && mode.limit) {
      bar.firstChild.style.transform = `scaleX(${Math.max(0, 1 - clock / mode.limit)})`;
      if (clock > mode.limit) fail(-1);
    } else if (phase === 'good') {
      if (clock > 0.75) grow();
    } else if (phase === 'bad' && clock > 1.25) end();
    return true;
  });

  /* ---- Texts and screens ---- */

  function draw() {
    if (screen !== 'play') return;
    const round = hud.querySelector('.ep-round');
    round.firstChild.textContent = t('Runde');
    round.lastChild.textContent = seq.length;
    const box = hud.querySelector('.ep-best');
    const old = best[id] || 0;
    box.classList.toggle('new', old > 0 && score > old);
    box.firstChild.innerHTML = `${t('Punkte')} <span class="ep-num">${fmt(score)}</span>`;
    box.lastChild.innerHTML = `${t('Highscore')} <span class="ep-num">${fmt(Math.max(old, score))}</span>`;
    const text = { watch: 'Zuhören', input: mode.back ? 'Du bist dran: rückwärts' : 'Du bist dran', good: 'Richtig', bad: why }[phase] || '';
    say.textContent = t(text);
    say.className = `ep-say${phase === 'input' || phase === 'good' ? ' you' : phase === 'bad' ? ' bad' : ''}`;
  }

  function start() {
    screen = 'start';
    phase = 'rest';
    seq = [];
    at = shown = 0;
    mode = MODES[id];
    hud.hidden = bar.hidden = true;
    ui.hidden = false;
    view.signs();
    view.release();
    ui.innerHTML = `<div class="ep-head"><div class="ep-title" role="heading" aria-level="1">Echo Pads</div>
      ${best[id] ? `<p class="ep-line">${t('Highscore')} ${fmt(best[id])}</p>` : ''}</div>
      <div class="ep-foot"><button class="ep-go" data-go="play">${t('Start')}</button>
      <div class="ep-modes" role="group" aria-label="${t('Modus')}">${Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}" aria-pressed="${k === id}">${t(m.name)}</button>`).join('')}</div>
      <p class="ep-text">${t(mode.text)}</p></div>`;
    layout();
  }

  function end() {
    screen = 'end';
    armed = performance.now() + 250;
    hud.hidden = true;
    ui.hidden = false;
    view.signs();
    view.release();
    drawEnd();
  }
  function drawEnd() {
    const old = best[id] || 0;
    ui.innerHTML = `<div class="ep-head"><div class="ep-total ep-num" role="status">${t('Runde {n}', { n: seq.length })}</div>
      <p class="ep-line">${t('Punkte')} ${fmt(score)}</p>
      <p class="ep-line${record ? ' new' : ''}" style="margin-top:2px!important">${record ? t('Neuer Highscore') : `${t('Highscore')} ${fmt(old)}`}</p></div>
      <div class="ep-foot"><button class="ep-go" data-go="play">${t('Nochmal')}</button>
      ${net ? '' : `<button class="ep-quiet" data-go="menu">${t('Modus wählen')}</button>`}</div>`;
    layout();
  }

  /* ---- Input ---- */

  function onDown(e) {
    if (paused || screen !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    press(view.pick(e));
  }
  const onUp = () => view.release();
  function onMove(e) {
    if (e.pointerType === 'mouse') root.style.cursor = screen === 'play' && phase === 'input' && view.pick(e) >= 0 ? 'pointer' : '';
  }
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || paused || performance.now() < armed) return;
    if (b.dataset.mode) {
      id = b.dataset.mode;
      start();
      ui.querySelector(`[data-mode="${id}"]`).focus({ preventScroll: true });
      const n = TUNING[mode.pads];
      voice.note(n[Math.floor(n.length / 2)], 0.2, 0.16);
    } else if (b.dataset.go === 'menu') start();
    else begin();
  }
  function onKey(e) {
    if (paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (screen === 'play') {
      if (digit) { e.preventDefault(); press(Number(digit[1]) - 1); } else if (e.key === ' ') e.preventDefault();
      return;
    }
    if (net && screen === 'start') return; // the common seed is on its way
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button') && performance.now() >= armed) { e.preventDefault(); begin(); }
  }
  const noMenu = (e) => e.preventDefault();
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('click', onClick);
  root.addEventListener('contextmenu', noMenu);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', onUp);
  offs.push(onLang(() => { if (screen === 'start') start(); else if (screen === 'end') drawEnd(); else draw(); }));
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  start();
  document.fonts?.ready.then(() => { if (!destroyed) { view.repaint(); layout(); } });

  // Race: the seed comes from the host and everybody starts at once, always in the classic mode.
  if (net) {
    ui.hidden = true;
    if (net.isHost) {
      offs.push(net.on('ep-ask', (_, from) => net.send('ep-seed', seed, from)));
      net.send('ep-seed', seed);
      begin();
    } else {
      const go = () => { if (screen === 'start' && !destroyed) begin(); };
      offs.push(net.on('ep-seed', (value) => { if (Number.isInteger(value) && screen === 'start') { seed = value; go(); } }));
      net.send('ep-ask', 0);
      const again = setTimeout(() => { if (screen === 'start') net.send('ep-ask', 0); }, 900);
      const alone = setTimeout(go, 2500); // the host is gone: play anyway
      offs.push(() => { clearTimeout(again); clearTimeout(alone); });
    }
  }

  return {
    restart() { if (screen !== 'start') begin(); },
    setPaused(value) {
      if (paused === Boolean(value)) return;
      paused = Boolean(value);
      view.release();
      // an interrupted sequence starts over, so nothing is missed
      if (!paused && screen === 'play' && phase === 'watch') listen();
      view.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      offs.forEach((off) => off());
      observer.disconnect();
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onUp);
      voice.close();
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get s() { return { screen, phase, seq, at, score, mode: id, round: seq.length, best }; }, view, press, target: () => target(at), begin(m = 'classic') { id = m; begin(); } },
  };
}
