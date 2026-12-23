// Signalfolge: rounds, lives, sound and screens. Stages and melodies in signalfolge/levels.js, picture in signalfolge/view.js.
import { CHAPTERS, LEVELS, MODS, SCALES, TUNES, extend, freq, judgeBeat } from './signalfolge/levels.js';
import { createView, PADS } from './signalfolge/view.js';
import { CSS } from './signalfolge/style.js';
import { svg, starRow, loadSave, seeded, fmt, clamp, makePops, menuKey } from './spielzeug/kit.js';

const TITLE = 'Signalfolge';
const HEARTS = 3;
const REPLAYS = 2;
// The first four stay the same when buttons are added, so a growing sequence keeps its melody.
const ENDLESS_SCALE = ['C4', 'E4', 'G4', 'C5', 'D4', 'A4', 'D5', 'E5'];
const FLOWS = { klassisch: { name: 'Klassisch', text: 'Die Folge wächst um einen Ton je Runde' }, gemischt: { name: 'Gemischt', text: 'Jede dritte Runde kommt eine Sonderregel' } };

export function mountSignalfolge(container, { onScore = () => {}, getBest = () => 0, sound, net }) {
  const { data: save, write } = loadSave('spielzone_signalfolge_v1', { mode: 'stufen', flow: 'gemischt', stars: {}, best: {}, pitch: false });
  if (!FLOWS[save.flow]) save.flow = 'gemischt';
  const touch = matchMedia('(pointer: coarse)').matches;
  const root = document.createElement('div');
  root.className = 'sf';
  root.innerHTML = `<style>${CSS}</style><div class="stage"></div>
    <div class="hud" hidden><div class="lives"></div><div class="score"></div><div class="say" aria-live="polite"></div><div class="track" aria-hidden="true"></div>
      <div class="foot"></div><div class="card" hidden></div></div><div class="ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.hud');
  const ui = $('.ui');
  const el = { lives: $('.lives'), score: $('.score'), say: $('.say'), track: $('.track'), foot: $('.foot'), card: $('.card') };
  const pop = makePops(hud, 4);
  const view = createView($('.stage'), !touch);
  const { figure } = view;

  let screen = 'start'; // start | map | play | end
  let mode = net ? 'endlos' : save.mode;
  let phase = 'demo'; // demo | card | watch | swap | input | good | bad | finale | over
  let clock = 0;
  let level = null;
  let levelIndex = -1;
  let tune = null;
  let round = 0; // counted from 0
  let rounds = 0; // 0: endless
  let pads = 4;
  let scale = SCALES[4];
  let seq = [];
  let base = []; // growing sequence behind special rounds
  let mods = [];
  let beat = 0.5;
  let order = []; // indices of seq in the order they must be played
  let at = 0;
  let need = new Set(); // buttons still missing in the current step
  let times = [];
  let shownStep = -1;
  let nextAt = 0;
  let swaps = 0;
  let hearts = HEARTS;
  let mistakes = 0;
  let replays = REPLAYS;
  let score = 0;
  let outcome = null;
  let bad = null; // { i, offBeats }
  let introduced = new Set();
  let paused = false;
  let destroyed = false;
  let armed = 0;
  let seed = (Math.random() * 2 ** 31) | 0;
  let rnd = Math.random;
  const offs = [];

  const has = (m) => mods.includes(m);
  const showPitch = () => has('dark') && (save.pitch || sound.muted);

  /* ---- Sound: a warm key instrument out of three soft partials ---- */

  function ring(f, secs, v = 0.1) {
    sound.tone(f, Math.max(0.34, secs * 1.25), 'sine', v);
    sound.tone(f * 2, Math.max(0.2, secs * 0.6), 'sine', v * 0.34);
    sound.tone(f * 4, 0.07, 'sine', v * 0.22);
    sound.tone(f / 2, Math.max(0.3, secs), 'triangle', v * 0.22);
  }
  const padNote = (i, secs, v) => ring(freq(scale[i]), secs, v);
  const thud = () => { sound.tone(120, 0.05, 'triangle', 0.08, 80); };

  /* ---- Layout ---- */

  function layout() {
    if (destroyed || !root.clientWidth) return;
    const w = root.clientWidth > root.clientHeight * 0.95;
    const low = w && root.clientHeight < 480;
    root.classList.toggle('wide', w);
    root.classList.toggle('low', low);
    if (screen === 'play') view.setView('play', pads, w, low ? { l: 200, r: 14, t: 8, b: 8 } : { l: 14, r: 14, t: has('dark') ? 156 : w ? 146 : 128, b: 66 });
    else {
      const panel = ui.querySelector('.panel');
      const title = ui.querySelector('.title');
      const top = title ? title.offsetTop + title.offsetHeight + 8 : 12;
      const h = panel?.offsetHeight || 0;
      const room = root.clientHeight - h - top - 20;
      view.setView('start', pads, w, w ? { l: 14, r: (panel?.offsetWidth || 0) + 46, t: top, b: 14 } : { l: 10, r: 10, t: room > 150 ? top : 8, b: room > 150 ? h + 24 : 40 });
    }
  }

  /* ---- Rounds ---- */

  function setPhase(p) { phase = p; clock = 0; }

  function start(index) {
    levelIndex = index;
    level = index >= 0 ? LEVELS[index] : null;
    tune = level?.tune ? TUNES[level.tune] : null;
    round = 0;
    hearts = HEARTS;
    mistakes = 0;
    replays = REPLAYS;
    score = 0;
    seq = [];
    base = [];
    outcome = null;
    introduced = new Set();
    if (!net) seed = (Math.random() * 2 ** 31) | 0;
    rnd = seeded(seed);
    pads = tune?.pads ?? level?.pads ?? 4;
    scale = tune?.scale ?? (level ? SCALES[pads] : ENDLESS_SCALE);
    rounds = tune ? tune.text.length : level ? level.to - level.from + 1 : 0;
    figure.pose('idle');
    view.unmark();
    screen = 'play';
    ui.innerHTML = '';
    hud.hidden = false;
    if (!level) onScore(0);
    beginRound();
    view.home();
  }

  function beginRound() {
    const before = pads;
    if (tune) {
      seq = tune.text[round];
      mods = tune.judged ? ['beat'] : [];
      beat = tune.beat;
    } else if (level) {
      mods = level.mods || [];
      if (level.wild) {
        const pool = [['back'], ['pair'], ['swap'], ['mute'], ['beat'], ['swap', 'back'], ['pair', 'mute']];
        mods = pool[Math.floor(rnd() * pool.length)];
      }
      seq = extend(level.fresh ? [] : seq, level.from + round, { ...level, mods }, rnd);
      beat = level.beat;
    } else {
      // Endless: more buttons after a while, quicker, and in the mixed flow a special rule every third round.
      pads = round >= 11 ? 8 : round >= 5 ? 6 : 4;
      beat = Math.max(0.24, 0.58 * 0.94 ** round);
      const special = (net || save.flow === 'gemischt') && round > 1 && round % 3 === 2;
      if (special) {
        const pool = ['back', 'pair', 'swap', 'mute', 'beat', 'dark'];
        const m = pool[Math.floor(rnd() * pool.length)];
        mods = m === 'swap' && round > 8 ? ['swap', 'back'] : [m];
        seq = extend([], clamp(3 + Math.floor(round / 3), 3, 9), { pads: m === 'dark' ? 4 : pads, mods }, rnd);
        if (m === 'beat' || m === 'pair' || m === 'dark') beat = Math.max(beat, 0.4);
      } else {
        mods = [];
        base = extend(base, base.length ? base.length + 1 : 3, { pads }, rnd);
        seq = base;
      }
    }
    if (pads !== before || view.count !== pads) { layout(); view.home(); if (!level && round) { pop(`${pads} Knöpfe!`, root.clientWidth / 2, root.clientHeight * 0.45, true); sound.powerup(); } } else layout();
    const fresh = level?.wild || !level ? mods : mods.filter((m) => !introduced.has(m));
    mods.forEach((m) => introduced.add(m));
    if (fresh.length || (tune && round === 0)) {
      el.card.innerHTML = tune && round === 0 && !fresh.length
        ? `<h2>${tune.name}</h2><p>Spiel das Lied Stück für Stück nach</p>`
        : `<span>${fresh.map((m) => svg(MODS[m].icon, 38)).join('')}</span><h2>${tune ? tune.name : fresh.map((m) => MODS[m].name).join(' + ')}</h2>${fresh.map((m) => `<p>${MODS[m].text}</p>`).join('')}`;
      el.card.hidden = false;
      setPhase('card');
      drawHud();
    } else watch();
  }

  function watch() {
    el.card.hidden = true;
    view.unmark();
    shownStep = -1;
    nextAt = 0.55;
    setPhase('watch');
    drawHud();
  }

  function toInput() {
    order = seq.map((_, i) => i);
    if (has('back')) order.reverse();
    at = 0;
    times = [];
    need = new Set(seq[order[0]].p);
    setPhase('input');
    sound.click();
    figure.pose('idle');
    drawHud();
  }

  function press(i, stamp) {
    if (paused || screen !== 'play') return;
    if (phase === 'finale') { win(); return; }
    if (phase !== 'input' || i < 0 || i >= pads) return;
    view.press(i, true);
    if (!need.has(i)) {
      if (seq[order[at]].p.includes(i)) return; // second touch of a button that already counts
      fail(i);
      return;
    }
    if (has('mute')) thud();
    else padNote(i, 0.3);
    view.light(i, 0.18, { dark: false });
    figure.beat(0.5);
    if (need.size === seq[order[at]].p.length) times.push(stamp / 1000);
    need.delete(i);
    if (need.size) return;
    at++;
    if (at < seq.length) { need = new Set(seq[order[at]].p); drawHud(); return; }
    if (has('beat')) {
      const gaps = order.map((k, n) => (has('back') ? seq[order[Math.min(n + 1, order.length - 1)]].d : seq[k].d));
      const off = judgeBeat(times, gaps);
      if (off.length) { fail(-1, off); return; }
    }
    good();
  }

  function good() {
    const n = seq.length;
    if (!level) {
      const plus = n * 12 * Math.min(5, round + 1) + mods.length * 100;
      score += plus;
      onScore(score);
      pop(`+${fmt(plus)}`, root.clientWidth / 2, root.clientHeight * 0.5, mods.length > 0);
    }
    setPhase('good');
    figure.pose('cheer', 0.9);
    drawHud();
  }

  function fail(i, offBeats = null) {
    hearts--;
    mistakes++;
    setPhase('bad');
    bad = { i, offBeats };
    if (i >= 0) view.wrong(i);
    if (!offBeats) seq[order[at]].p.forEach((p) => view.right(p));
    sound.tone(196, 0.3, 'triangle', 0.1, 150);
    sound.tone(147, 0.4, 'triangle', 0.09, 110);
    figure.pose('shock', 1.2);
    drawHud();
  }
  function win() {
    outcome = { won: true, stars: mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1 };
    save.stars[levelIndex] = Math.max(save.stars[levelIndex] || 0, outcome.stars);
    write();
    figure.pose('dance');
    view.confetti();
    show('end');
  }
  function lose() {
    outcome = { won: false };
    if (!level) {
      const key = net ? 'gemischt' : save.flow;
      outcome.record = score > (save.best[key] || 0);
      if (outcome.record) save.best[key] = score;
      write();
    }
    figure.pose('sad');
    show('end');
  }

  function replay() {
    if (phase !== 'input' || replays <= 0) return;
    replays--;
    watch();
  }

  /* ---- Frame ---- */

  function playStep(i, dark, silent, secs) {
    for (const p of seq[i].p) {
      view.light(p, secs, { dark });
      if (!silent) padNote(p, secs, seq[i].p.length > 1 ? 0.08 : 0.1);
    }
    figure.beat(0.7);
  }

  function frame(dt) {
    if (paused) return false;
    clock += dt;
    if (phase === 'demo') demo(dt);
    else if (phase === 'card') { if (clock > 2.3) watch(); } else if (phase === 'watch') {
      if (clock >= nextAt) {
        shownStep++;
        if (shownStep < seq.length) {
          const secs = beat * seq[shownStep].d;
          // Without a rhythm rule melodies still sound with their real lengths.
          playStep(shownStep, has('dark'), has('mute'), Math.max(0.13, has('beat') ? beat * 0.6 : secs * 0.62));
          nextAt += secs;
        } else {
          swaps = has('swap') ? (round > 1 && level ? 2 : 1) : 0;
          if (swaps) setPhase('swap');
          else toInput();
        }
        drawHud();
      }
    } else if (phase === 'swap') {
      if (clock === dt || clock > 1.15) {
        if (swaps-- > 0) { view.swap(rnd, 0.95); sound.card(); clock = dt * 1.001; } else toInput();
      }
    } else if (phase === 'good') {
      if (clock > 0.85) {
        round++;
        if (rounds && round >= rounds) {
          if (tune) { finale(); } else win();
        } else beginRound();
      }
    } else if (phase === 'bad') {
      if (clock > 1.5) {
        if (hearts <= 0) lose();
        else { view.release(); figure.pose('idle'); watch(); }
      }
    } else if (phase === 'finale') {
      if (clock >= nextAt) {
        shownStep++;
        if (shownStep < seq.length) {
          const secs = beat * seq[shownStep].d;
          playStep(shownStep, false, false, Math.max(0.12, secs * 0.7));
          if (shownStep % 2 === 0) sound.tone(freq(scale[seq[shownStep].p[0]]) / 4, secs * 1.6, 'triangle', 0.07);
          nextAt += secs;
          drawHud();
        } else if (clock > nextAt + 0.4) win();
      }
    }
    return true;
  }

  function finale() {
    seq = tune.text.flat();
    mods = [];
    beat = tune.beat * 0.8;
    shownStep = -1;
    nextAt = 0.5;
    setPhase('finale');
    figure.pose('dance');
    drawHud();
  }

  /* Silent show behind the menu */
  let demoStep = 0;
  const demoTune = TUNES.freude.text.flat();
  function demo() {
    if (clock < 0.42 * demoTune[demoStep].d) return;
    clock = 0;
    demoStep = (demoStep + 1) % demoTune.length;
    const p = demoTune[demoStep].p[0] % view.count;
    view.light(p, 0.24);
    view.lamps(8, (demoStep % 8) + 1);
    figure.beat(0.8);
  }

  /* ---- HUD ---- */

  const LONG = { back: 'Rückwärts', pair: 'zwei zugleich', beat: 'im Takt', mute: 'nur Licht', dark: 'nur Ton', swap: 'Plätze getauscht' };
  function drawHud() {
    if (screen !== 'play') return;
    el.lives.innerHTML = Array.from({ length: HEARTS }, (_, i) => `<i class="${i < hearts ? '' : 'off'}">${svg('herz', 24)}</i>`).join('');
    el.lives.setAttribute('role', 'img');
    el.lives.setAttribute('aria-label', `${hearts} von ${HEARTS} Leben`);
    el.score.innerHTML = level ? `<b class="num">${Math.min(round + 1, rounds)}/${rounds}</b>${tune ? 'Teil' : 'Runde'}` : `<b class="num">${fmt(score)}</b>Runde ${round + 1}`;
    const rule = mods.map((m) => LONG[m]).join(', ');
    const left = seq.length - at;
    const text = {
      card: [level?.n ?? 'Sonderrunde', rule], watch: [has('dark') ? 'Hör genau hin' : has('mute') ? 'Schau zu' : 'Hör zu', rule || (level ? level.n : `${seq.length} Töne`)],
      swap: ['Achtung', 'Die Knöpfe tauschen'], input: ['Du bist dran', rule || (left === 1 ? 'Noch ein Ton' : `Noch ${left} Töne`)], good: ['Richtig!', ''],
      bad: bad?.offBeats ? ['Aus dem Takt', 'Rot war zu früh oder zu spät'] : ['Daneben', hearts > 0 ? 'Der Kreis zeigt den richtigen' : 'Keine Leben mehr'], finale: [tune?.name ?? '', 'Und jetzt alles am Stück'],
    }[phase] || ['', ''];
    el.say.className = `say${phase === 'input' || phase === 'good' ? ' you' : phase === 'bad' ? ' bad' : ''}`;
    el.say.innerHTML = `<b>${text[0]}</b>${text[1] ? `<small>${text[1]}</small>` : ''}`;
    // One pill per step; as wide as the note is long. With the pitch aid only the sounding one jumps to its height.
    const n = seq.length;
    const done = phase === 'watch' || phase === 'finale' ? shownStep + 1 : phase === 'input' || phase === 'bad' ? at : phase === 'good' || phase === 'swap' ? n : 0;
    const back = has('back') && phase !== 'watch' && phase !== 'swap' && phase !== 'card';
    const pitch = showPitch();
    const fs = scale.map(freq);
    const lo = Math.min(...fs);
    const hi = Math.max(...fs);
    el.track.className = `track${pitch ? ' pitch' : ''}`;
    el.track.hidden = phase === 'card' || n > 26;
    el.track.innerHTML = seq.map((s, k) => {
      const pos = back ? n - 1 - k : k;
      const off = phase === 'bad' && (bad.offBeats ? bad.offBeats.includes(pos) : pos === at);
      const on = phase === 'watch' && pitch ? k === shownStep : pos < done;
      const width = has('beat') || tune ? s.d * 1.1 : 1.1;
      return `<i class="${off ? 'bad' : on ? 'on' : ''}${s.p.length > 1 ? ' two' : ''}" style="--d:${width};--h:${pitch && phase === 'watch' && k === shownStep ? (Math.log(fs[s.p[0]] / lo) / Math.log(hi / lo)).toFixed(2) : 0}"></i>`;
    }).join('');
    view.lamps(n, done, phase === 'bad' ? at : -1);
    el.foot.innerHTML = `<button data-go="replay" ${phase === 'input' && replays ? '' : 'disabled'}>${svg('nochmal', 19)}Nochmal hören (${replays})</button>${has('dark') ? `<button data-go="pitch" aria-pressed="${showPitch()}">${svg('auge', 19)}Tonhöhe</button>` : ''}`;
  }

  /* ---- Screens ---- */

  const starTotal = () => LEVELS.reduce((s, _, i) => s + (save.stars[i] || 0), 0);
  const nextLevel = () => { const i = LEVELS.findIndex((_, k) => !save.stars[k]); return i < 0 ? 0 : i; };
  const isOpen = (i) => i % 6 === 0 || Boolean(save.stars[i]) || Boolean(save.stars[i - 1]);

  function show(next) {
    screen = next;
    hud.hidden = next !== 'play';
    if (next === 'start' || next === 'map') {
      if (phase !== 'demo') { setPhase('demo'); view.unmark(); view.release(); }
      if (pads !== 4) pads = 4;
      figure.pose('dance');
    }
    if (next === 'start') {
      const i = nextLevel();
      ui.innerHTML = `<div class="title" aria-label="${TITLE}">${[...TITLE].map((ch, k) => `<i aria-hidden="true" style="--k:${k}">${ch}</i>`).join('')}</div><div class="panel">
        <div class="two"><button class="mode" data-mode="stufen" aria-pressed="${mode === 'stufen'}"><b>Stufen</b><small>${starTotal()} von ${LEVELS.length * 3} Sternen</small></button><button class="mode" data-mode="endlos" aria-pressed="${mode === 'endlos'}"><b>Endlos</b><small>${save.best[save.flow] ? `Rekord ${fmt(save.best[save.flow])}` : 'So weit du kommst'}</small></button></div>
        ${mode === 'endlos' ? `<div><div class="seg">${Object.entries(FLOWS).map(([k, f]) => `<button data-flow="${k}" aria-pressed="${save.flow === k}">${f.name}</button>`).join('')}</div><p style="text-align:center;margin-top:7px">${FLOWS[save.flow].text}</p></div><button class="main" data-go="endless">Spielen</button>`
          : `<button class="main" data-go="level" data-i="${i}">Stufe ${i + 1} spielen</button><button class="quiet" data-go="map" style="flex:none">${svg('karte', 19)}Alle Stufen</button>`}</div>`;
    } else if (next === 'map') {
      ui.innerHTML = `<div class="panel map"><header><button class="quiet sq" data-go="start" aria-label="Zurück">${svg('zurueck')}</button><h2>Stufen</h2><b>${starTotal()}/${LEVELS.length * 3}</b></header><div class="chapters">${CHAPTERS.map((c, k) => `<section class="chapter"><h3>${c.name}</h3><p>${c.text}</p><div class="levels">${c.levels.map((l, j) => { const i = k * 6 + j; const open = isOpen(i); return `<button class="lv${l.tune ? ' tune' : ''}" data-go="level" data-i="${i}" ${open ? '' : 'disabled'} aria-label="Stufe ${i + 1}, ${l.n}">${open ? i + 1 : svg('schloss', 18)}${open ? starRow(save.stars[i] || 0, 12) : ''}</button>`; }).join('')}</div></section>`).join('')}</div></div>`;
    } else if (next === 'end') {
      setPhase('over');
      view.release();
      armed = performance.now() + 350;
      const last = levelIndex === LEVELS.length - 1;
      ui.innerHTML = `<div class="panel end">${level ? outcome.won
        ? `<h2>${level.n} geschafft</h2>${starRow(outcome.stars, 50)}<p style="text-align:center">${mistakes ? `${mistakes} Fehler, ohne Fehler gibt es drei Sterne` : 'Ohne einen Fehler'}</p><button class="main" data-go="${last ? 'map' : 'level'}" data-i="${levelIndex + 1}">${last ? 'Alle Stufen' : 'Nächste Stufe'}</button><div class="row"><button class="quiet" data-go="again">${svg('nochmal', 19)}Nochmal</button><button class="quiet" data-go="map">${svg('karte', 19)}Übersicht</button></div>`
        : `<h2>Keine Leben mehr</h2><p>Du warst in ${tune ? 'Teil' : 'Runde'} ${round + 1} von ${rounds}.</p><button class="main" data-go="again">Nochmal</button><button class="quiet" data-go="map" style="flex:none">${svg('karte', 19)}Übersicht</button>`
        : `<h2>${outcome.record ? 'Neuer Rekord' : 'Ausgespielt'}</h2><div class="num total">${fmt(score)}</div><div class="facts"><span>Runden geschafft</span><b>${round}</b><span>Längste Folge</span><b>${Math.max(0, base.length - (mods.length ? 0 : 1))}</b><span>Rekord</span><b>${fmt(Math.max(save.best[net ? 'gemischt' : save.flow] || 0, net ? getBest() || 0 : 0))}</b></div><button class="main" data-go="again">Nochmal</button>${net ? '' : '<button class="quiet" data-go="start" style="flex:none">Zum Start</button>'}`}</div>`;
    }
    layout();
    if (next === 'map') ui.querySelector(`[data-i="${nextLevel()}"]`)?.scrollIntoView({ block: 'center' });
  }

  /* ---- Input ---- */

  function onDown(e) {
    if (paused || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('button, .panel')) return;
    if (screen !== 'play') return;
    e.preventDefault();
    if (phase === 'card' && clock > 0.3) { watch(); return; }
    const i = view.pick(e);
    if (i >= 0 || phase === 'finale') press(i, e.timeStamp);
  }
  const onUp = () => view.release();
  function onMove(e) {
    if (e.pointerType === 'mouse' && screen === 'play') root.style.cursor = phase === 'input' && view.pick(e) >= 0 ? 'pointer' : '';
  }
  function onKey(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    if (screen !== 'play') { if (performance.now() > armed) menuKey(e, ui); return; }
    if (e.repeat || e.shiftKey) return;
    const m = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
    if (m) { e.preventDefault(); press(Number(m[1]) - 1, e.timeStamp); } else if (e.key === ' ' || e.key === 'Enter') {
      if (e.target.closest?.('button')) return;
      e.preventDefault();
      if (phase === 'card') watch();
      else if (phase === 'finale') win();
    } else if (e.key.toLowerCase() === 'h') replay();
  }
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.go === 'replay') { b.blur(); replay(); return; }
    sound.click();
    if (d.go === 'pitch') { save.pitch = !showPitch(); write(); drawHud(); return; }
    if (d.mode) { mode = save.mode = d.mode; write(); show('start'); ui.querySelector(`[data-mode="${mode}"]`)?.focus({ preventScroll: true }); return; }
    if (d.flow) { save.flow = d.flow; write(); show('start'); ui.querySelector(`[data-flow="${d.flow}"]`)?.focus({ preventScroll: true }); return; }
    b.blur();
    if (d.go === 'endless') start(-1);
    else if (d.go === 'level') start(Number(d.i));
    else if (d.go === 'again') start(levelIndex);
    else show(d.go);
  }
  const noMenu = (e) => e.preventDefault();

  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('contextmenu', noMenu);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', onUp);
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  show('start');
  document.fonts?.ready.then(() => { if (!destroyed) { view.repaint(); layout(); } });
  view.stage.onFrame(frame);

  // Online race: the same sequences for everybody, and it starts at once.
  if (net) {
    if (net.isHost) {
      offs.push(net.on('sf-ask', (_, from) => net.send('sf-seed', seed, from)));
      net.send('sf-seed', seed);
      start(-1);
    } else {
      let begun = false;
      const begin = () => { if (!begun && !destroyed) { begun = true; start(-1); } };
      offs.push(net.on('sf-seed', (value) => { if (Number.isInteger(value) && !begun) { seed = value; begin(); } }));
      net.send('sf-ask', 0);
      const t = setTimeout(begin, 1500);
      offs.push(() => clearTimeout(t));
    }
  }

  return {
    restart() { if (screen === 'play' || screen === 'end') start(levelIndex); },
    setPaused(value) {
      paused = Boolean(value);
      view.release();
      // An interrupted playback starts over, so nothing is missed.
      if (!paused && screen === 'play' && phase === 'watch') watch();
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
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get s() { return { screen, phase, seq, order, at, mods, beat, round, rounds, hearts, score, outcome, pads, colors: PADS.map((p) => p.name) }; }, start, show, view, press },
  };
}
