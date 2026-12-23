// Rasterbau: screens, dragging, sound and progress. Rules in rasterbau/core.js, tasks in rasterbau/levels.js, picture in rasterbau/view.js.
import { SHAPES, DIFFS, parseBoard, place, fits, fitsAnywhere, fullLines, remaining, newTally, deal, botMove, bomb } from './rasterbau/core.js';
import { CHAPTERS, LEVELS, parseQueue, parseSolution } from './rasterbau/levels.js';
import { createView, cellX, cellZ, PAINT } from './rasterbau/view.js';
import { CSS } from './rasterbau/style.js';
import { svg, starRow, loadSave, seeded, fmt, clamp, makePops, menuKey } from './spielzeug/kit.js';

const GOALS = {
  lines: ['reihe', 'Reihen', 'Reihe'], ice: ['eis', 'Eisschichten', 'Eisschicht'], gold: ['truhe', 'Truhen', 'Truhe'], bomb: ['bombe', 'Bomben', 'Bombe'], plan: ['plan', 'freie Felder', 'freies Feld'],
  r: ['', 'rote Klötze', 'roter Klotz'], g: ['', 'grüne Klötze', 'grüner Klotz'], b: ['', 'blaue Klötze', 'blauer Klotz'],
};
// The same marks sit on the cubes, so colours are never the only sign.
const emblem = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="rgba(255,255,255,.85)" d="${{ r: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z', g: 'M12 5 19.500 18H4.500Z', b: 'M6 6h12v12H6Z' }[k]}"/></svg>`;
const TITLE = 'Rasterbau';
const TITLE_COLORS = [['#e8321f', '#fff'], ['#fbe9c8', '#4a2008'], ['#0f7f53', '#fff'], ['#e2a35c', '#3a1f0c'], ['#1d5fc0', '#fff']];
const STREAK_GRACE = 3;

export function mountRasterbau(container, { onScore = () => {}, getBest = () => 0, sound, net }) {
  const { data: save, write } = loadSave('spielzone_rasterbau_v1', { mode: 'weg', diff: 'normal', stars: {}, best: {}, fails: {} });
  if (!DIFFS[save.diff]) save.diff = 'normal';
  const root = document.createElement('div');
  root.className = 'rb';
  root.innerHTML = `<style>${CSS}</style><div class="stage"></div>
    <div class="hud" hidden>
      <div class="left"></div>
      <div class="right"></div>
      <div class="pieces" hidden></div>
      <div class="sign note" hidden aria-live="polite"></div>
    </div><div class="ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.hud');
  const ui = $('.ui');
  const el = { left: $('.left'), right: $('.right'), pieces: $('.pieces'), note: $('.note') };
  const pop = makePops(hud);
  const view = createView($('.stage'));
  const { figure } = view;

  let screen = 'start'; // start | map | play | end
  let paused = false;
  let destroyed = false;
  let mode = net ? 'endlos' : save.mode; // menu choice
  let levelIndex = -1; // -1: endless
  let level = null;
  let board = parseBoard('');
  let tally = newTally();
  let tray = [];
  let queue = [];
  let dealt = 0;
  let used = 0;
  let history = [];
  let undos = 0;
  let score = 0;
  let streak = 0;
  let dry = 0;
  let placedList = []; // plan: { i, r, c }
  let lifts = 0;
  let hintStep = -1; // -1 off, otherwise step of the stored solution that is shown
  let hinted = false;
  let drag = null;
  let selected = -1;
  let cursor = null; // keyboard placement { r, c }
  let gliding = null; // piece flying back to its slot, or demo move
  let endTimer = 0;
  let outcome = null;
  let noteTimer = 0;
  let demoWait = 0.8;
  let seed = (Math.random() * 2 ** 31) | 0;
  let rnd = Math.random;
  const offs = [];

  const plan = () => Boolean(level?.goal.plan);
  const wide = () => root.clientWidth > root.clientHeight * 0.95;

  /* ---- Layout ---- */

  function layout() {
    if (destroyed || !root.clientWidth) return;
    const w = wide();
    const low = w && root.clientHeight < 480;
    root.classList.toggle('wide', w);
    root.classList.toggle('low', low);
    if (screen === 'play') {
      const k = low ? 0.62 : 1;
      view.setView('play', w, tray.length || 3, w ? { l: 22 * k, r: 92 * k, t: low ? 6 : 14, b: low ? 6 : 16 } : { l: 5, r: 5, t: 74, b: 36 });
    } else {
      const panel = ui.querySelector('.panel');
      const h = panel?.offsetHeight || 0;
      const title = ui.querySelector('.title');
      const top = title ? title.offsetTop + title.offsetHeight + 6 : 12;
      const tight = !w && root.clientHeight - h - top < 150;
      view.setView('start', w, 3, w ? { l: 16, r: (panel?.offsetWidth || 0) + 44, t: top, b: 14 } : { l: 10, r: 10, t: tight ? 10 : top, b: tight ? 40 : h + 20 });
    }
  }

  /* ---- Sound: wood on wood, lines climb a five-note scale ---- */

  const note = (n, base = 262) => base * 2 ** (([0, 2, 4, 7, 9][((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
  const knock = (f = 190, v = 0.12) => { sound.tone(f, 0.07, 'triangle', v, f * 0.62); sound.noise(0.03, v * 0.45, 1100); };
  const marimba = (f, v = 0.09) => { sound.tone(f, 0.28, 'sine', v); sound.tone(f * 3.98, 0.05, 'sine', v * 0.4); };
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); if (!destroyed && !paused) fn(); }, ms); timers.add(t); };

  /* ---- Starting ---- */

  function reset() {
    tally = newTally();
    history = [];
    placedList = [];
    drag = null;
    gliding = null;
    selected = -1;
    cursor = null;
    used = 0;
    lifts = 0;
    streak = 0;
    dry = 0;
    score = 0;
    undos = 3;
    outcome = null;
    endTimer = 0;
    view.reset();
    figure.pose('idle');
  }

  function startEndless() {
    levelIndex = -1;
    level = null;
    reset();
    if (!net) seed = (Math.random() * 2 ** 31) | 0;
    rnd = seeded(seed);
    board = parseBoard('');
    hinted = false;
    hintStep = -1;
    tray = deal(board, save.diff, 0, rnd).map((p) => ({ p }));
    onScore(0);
    show('play');
    say('Zieh ein Teil aufs Brett', 3.5);
  }

  function startLevel(i, keepHint = false) {
    levelIndex = i;
    level = LEVELS[i];
    reset();
    board = parseBoard(level.b, level.x);
    queue = parseQueue(level.q);
    hinted = keepHint;
    hintStep = keepHint ? 0 : -1;
    dealt = 0;
    if (plan()) { tray = queue.map((p) => ({ p })); dealt = queue.length; } else refill();
    show('play');
    const tips = { lines: 'Volle Reihen und Spalten verschwinden', plan: 'Füll die ganze Form. Teile lassen sich wieder aufheben', ice: 'Volle Reihen brechen das Eis', gold: 'Erst den Schlüssel abräumen, dann die Truhen', bomb: 'Räum die Bombe ab, bevor der Zähler auf null steht', r: 'Räum die verlangten Farben ab', g: 'Räum die verlangten Farben ab' };
    const key = ['bomb', 'gold', 'ice', 'plan', 'r', 'g', 'lines'].find((k) => level.goal[k]);
    say(`${i + 1}. ${level.n}: ${tips[key]}`, 4.5);
  }

  function refill() {
    tray = queue.slice(dealt, dealt + 3).map((p) => ({ p }));
    dealt += tray.length;
  }

  /* ---- Playing ---- */

  const pieceIndex = (slot) => (plan() ? slot : dealt - tray.length + slot);
  const snapshot = () => ({ board: board.slice(), tally: { ...tally }, tray: tray.map((t) => ({ ...t })), dealt, used, hintStep });

  function commit(slot, r, c, from = 0.9) {
    const t = tray[slot];
    const index = pieceIndex(slot);
    if (level && !plan()) history.push(snapshot());
    const e = place(board, t.p, r, c, tally, plan());
    t.used = true;
    used++;
    selected = -1;
    cursor = null;
    if (plan()) placedList.push({ i: slot, r, c });
    view.landed(e.put, from);
    knock(170 + Math.random() * 40);
    if (hintStep >= 0) {
      const want = parseSolution(level.sol)[hintStep];
      hintStep = want && want[0] === index && want[1] === r && want[2] === c ? hintStep + 1 : -1;
    }

    const shape = SHAPES[t.p.s];
    const mr = r + (shape.h - 1) / 2;
    const mc = c + (shape.w - 1) / 2;
    let gained = e.put.length;
    if (e.n) {
      streak++;
      dry = 0;
      gained += Math.round(e.n * e.n * 10 * (1 + (streak - 1) * 0.5));
      const defused = e.gone.filter(([, v]) => bomb(v)).length;
      gained += defused * 40;
      const empty = board.every((v) => v <= 0);
      if (empty) gained += 500;
      view.clear(e.gone, mr, mc);
      e.cracked.forEach((i) => view.crack(i));
      e.opened.forEach((i) => view.open(i));
      const step = Math.min(12, streak * 2 + e.n);
      for (let k = 0; k <= Math.min(3, e.n); k++) later(k * 75, () => marimba(note(step + k)));
      if (e.cracked.length) later(60, () => { sound.tone(2100, 0.12, 'sine', 0.05, 2900); sound.noise(0.1, 0.06, 5200); });
      if (e.opened.length) later(260, () => { marimba(784); later(90, () => marimba(1175)); });
      const words = empty ? 'Brett leer!' : e.opened.length ? 'Truhen offen!' : defused ? 'Entschärft!' : ['', '', 'Doppelt!', 'Dreifach!', 'Vierfach!'][e.n] ?? 'Riesig!';
      const [px, py] = view.project(cellX(mc), 1.4, cellZ(mr));
      pop(`${words || `+${gained}`}${words || streak > 1 ? `<small>${words ? `+${gained}` : ''}${streak > 1 ? ` Serie ×${streak}` : ''}</small>` : ''}`, px, py, e.n > 1 || empty);
      figure.pose('cheer', 0.7 + e.n * 0.25);
      if (empty) view.party();
    } else if (++dry >= STREAK_GRACE) streak = 0;
    score += gained;
    if (!level) onScore(score);

    if (e.boom.length) {
      e.boom.forEach((i) => view.boom(i));
      sound.tone(120, 0.4, 'sawtooth', 0.12, 34);
      sound.noise(0.35, 0.18, 420);
      figure.pose('shock', 1.6);
      if (level) return finish(false, 'Die Bombe ist hochgegangen');
      // Endless: rubble falls around the crater.
      for (const i of e.boom) {
        const near = [-9, -8, -7, -1, 1, 7, 8, 9].map((d) => i + d).filter((j) => j >= 0 && j < 64 && Math.abs((j & 7) - (i & 7)) <= 1 && board[j] === 0);
        const rubble = near.filter(() => rnd() < 0.6);
        rubble.forEach((j) => { board[j] = 5; });
        view.landed(rubble, 2.5);
        const lines = fullLines(board);
        if (lines.rows.length + lines.cols.length) rubble.slice(0, 2).forEach((j) => { board[j] = 0; });
      }
    }

    if (level && remaining(board, level.goal, tally).every((g) => !g.left)) return finish(true);
    if (tray.every((x) => x.used) && !plan()) {
      if (level) refill();
      else tray = deal(board, save.diff, score, rnd).map((p) => ({ p }));
      if (tray.length) later(120, () => sound.noise(0.05, 0.04, 1800));
    }
    judgeTray();
    drawHud();
  }

  function judgeTray() {
    const open = tray.filter((t) => !t.used);
    if (plan()) return;
    for (const t of tray) t.dull = !t.used && !fitsAnywhere(board, SHAPES[t.p.s]);
    if (!open.length) finish(false, 'Alle Teile sind verbaut');
    else if (open.every((t) => t.dull)) finish(false, 'Kein Teil passt mehr');
    else if (open.some((t) => t.dull) || board.filter((v) => v === 0).length < 14) figure.pose('shock', 1.2);
  }

  function lift(i) {
    // Plan: pick a placed piece up again.
    const at = placedList.findIndex((p) => SHAPES[tray[p.i].p.s].cells.some(([y, x]) => (p.r + y) * 8 + p.c + x === i));
    if (at < 0) return -1;
    const [p] = placedList.splice(at, 1);
    for (const [y, x] of SHAPES[tray[p.i].p.s].cells) board[(p.r + y) * 8 + p.c + x] = 0;
    tray[p.i].used = false;
    tray[p.i].show = 1;
    used--;
    lifts++;
    hintStep = -1;
    sound.click();
    drawHud();
    return p.i;
  }

  function undo() {
    if (screen !== 'play' || drag) return;
    if (plan()) { const last = placedList.at(-1); if (last) lift(last.r * 8 + last.c + SHAPES[tray[last.i].p.s].cells[0][1]); return; }
    if (!history.length || undos <= 0 || !level) return;
    const h = history.pop();
    ({ board, tally, tray, dealt, used, hintStep } = h);
    undos--;
    streak = 0;
    outcome = null;
    endTimer = 0;
    figure.pose('idle');
    sound.card();
    drawHud();
  }

  function hint() {
    if (!level) return;
    startLevel(levelIndex, true);
    say('Folge den weißen Feldern. Mit Tipp gibt es höchstens einen Stern', 5);
    drawHud();
  }

  const starsFor = () => {
    if (hinted) return 1;
    if (plan()) return lifts <= 2 ? 3 : lifts <= 7 ? 2 : 1;
    const slack = queue.length - level.best;
    return used <= level.best + Math.floor(slack / 3) ? 3 : used <= level.best + Math.ceil((slack * 2) / 3) ? 2 : 1;
  };

  function finish(won, why = '') {
    outcome = { won, why };
    endTimer = won ? 1.25 : 1.3;
    drag = null;
    if (won) {
      const n = starsFor();
      outcome.stars = n;
      save.stars[levelIndex] = Math.max(save.stars[levelIndex] || 0, n);
      write();
      figure.pose('cheer');
      view.party();
      [0, 2, 4, 5, 7].forEach((s, i) => later(150 + i * 95, () => marimba(note(s + 3))));
    } else {
      figure.pose(level ? 'sad' : 'shock');
      later(250, () => { knock(150, 0.12); later(170, () => knock(110, 0.13)); });
      if (level) save.fails[levelIndex] = (save.fails[levelIndex] || 0) + 1;
      else {
        outcome.record = score > (save.best[save.diff] || 0);
        if (outcome.record) save.best[save.diff] = score;
      }
      write();
    }
    drawHud();
  }

  /* ---- Screens ---- */

  const titleHtml = () => `<div class="title" aria-label="${TITLE}">${[...TITLE].map((ch, i) => `<i aria-hidden="true" style="--c:${TITLE_COLORS[i % 5][0]};--t:${TITLE_COLORS[i % 5][1]}">${ch}</i>`).join('')}</div>`;
  const starTotal = () => LEVELS.reduce((s, _, i) => s + (save.stars[i] || 0), 0);
  const nextLevel = () => { const i = LEVELS.findIndex((_, k) => !save.stars[k]); return i < 0 ? 0 : i; };
  const isOpen = (i) => i <= nextLevel() + 1 || Boolean(save.stars[i]) || !LEVELS.some((_, k) => !save.stars[k]);

  function show(next) {
    screen = next;
    hud.hidden = next !== 'play';
    if (next === 'start') {
      const at = nextLevel();
      ui.innerHTML = `${titleHtml()}<div class="panel">
        ${net ? '' : `<div class="two">
          <button class="mode" data-mode="weg" aria-pressed="${mode === 'weg'}"><b>Baustellen</b><small>${LEVELS.length} Aufgaben, ${starTotal()} von ${LEVELS.length * 3} Sternen</small></button>
          <button class="mode" data-mode="endlos" aria-pressed="${mode === 'endlos'}"><b>Endlos</b><small>${save.best[save.diff] ? `Rekord ${fmt(save.best[save.diff])}` : 'Bauen, bis nichts mehr passt'}</small></button></div>`}
        ${mode === 'endlos' ? `<div><div class="seg">${Object.entries(DIFFS).map(([k, d]) => `<button data-diff="${k}" aria-pressed="${save.diff === k}">${d.name}</button>`).join('')}</div><p style="margin-top:7px;text-align:center">${DIFFS[save.diff].text}</p></div>
          <button class="main" data-go="endless">Bauen</button>`
          : `<button class="main" data-go="level" data-i="${at}">Aufgabe ${at + 1} spielen</button><button class="quiet" data-go="map" style="flex:none">${svg('karte', 19)}Alle Aufgaben</button>`}
      </div>`;
      startDemo();
    } else if (next === 'map') {
      ui.innerHTML = `<div class="panel map"><header><button class="quiet sq" data-go="start" aria-label="Zurück">${svg('zurueck')}</button><h2>Baustellen</h2><b>${starTotal()}/${LEVELS.length * 3}</b></header>
        <div class="chapters">${CHAPTERS.map((c, k) => `<section class="chapter"><h3>${c.name}</h3><p>${c.text}</p><div class="levels">${c.levels.map((l, j) => {
          const i = k * 6 + j;
          const open = isOpen(i);
          return `<button class="lv" data-go="level" data-i="${i}" ${open ? '' : 'disabled'} aria-label="Aufgabe ${i + 1}, ${l.n}">${open ? i + 1 : svg('schloss', 18)}${open ? starRow(save.stars[i] || 0, 12) : ''}</button>`;
        }).join('')}</div></section>`).join('')}</div></div>`;
      ui.querySelector(`[data-i="${nextLevel()}"]`)?.scrollIntoView({ block: 'center' });
    } else if (next === 'end') {
      const o = outcome;
      const last = levelIndex === LEVELS.length - 1;
      ui.innerHTML = `<div class="panel end">${level
        ? o.won
          ? `<h2>${level.n} fertig</h2>${starRow(o.stars, 50)}<div class="facts"><span>${plan() ? 'Teile wieder aufgehoben' : 'Teile verbaut'}</span><b>${plan() ? lifts : `${used} von ${queue.length}`}</b>${o.stars < 3 && !hinted ? `<span>Drei Sterne ab</span><b>${plan() ? 'höchstens 2' : `${level.best + Math.floor((queue.length - level.best) / 3)} Teilen`}</b>` : ''}</div>
            <button class="main" data-go="${last ? 'map' : 'level'}" data-i="${levelIndex + 1}">${last ? 'Alle Aufgaben' : 'Nächste Aufgabe'}</button>
            <div class="row"><button class="quiet" data-go="again">${svg('nochmal', 19)}Nochmal</button><button class="quiet" data-go="map">${svg('karte', 19)}Übersicht</button></div>`
          : `<h2>${o.why}</h2><p>Offen: ${remaining(board, level.goal, tally).filter((g) => g.left).map((g) => `${g.left} ${GOALS[g.k][g.left === 1 ? 2 : 1]}`).join(', ')}</p>
            <button class="main" data-go="again">Nochmal</button>
            <div class="row">${history.length && undos ? `<button class="quiet" data-go="undo">${svg('undo', 19)}Zug zurück</button>` : ''}<button class="quiet" data-go="hint">${svg('tipp', 19)}Tipp</button><button class="quiet sq" data-go="map" aria-label="Übersicht">${svg('karte', 19)}</button></div>`
        : `<h2>${o.record ? 'Neuer Rekord' : 'Kein Teil passt mehr'}</h2><div class="num total">${fmt(score)}</div><div class="facts"><span>Reihen</span><b>${tally.lines}</b><span>Teile</span><b>${used}</b><span>Rekord ${DIFFS[save.diff].name}</span><b>${fmt(Math.max(save.best[save.diff] || 0, score))}</b></div>
            <button class="main" data-go="again">Nochmal</button>${net ? '' : `<button class="quiet" data-go="start" style="flex:none">Zum Start</button>`}`}</div>`;
    } else {
      ui.innerHTML = '';
      drawHud();
    }
    layout();
  }

  function drawHud() {
    if (screen !== 'play') return;
    if (level) {
      const goals = remaining(board, level.goal, tally);
      el.left.innerHTML = `<div class="sign goals">${goals.map((g) => `<span class="${g.left ? '' : 'done'}" aria-label="${g.left} ${GOALS[g.k][g.left === 1 ? 2 : 1]}">${GOALS[g.k][0] === '' ? `<i class="chip" style="background:${PAINT[g.k]}">${emblem(g.k)}</i>` : svg(GOALS[g.k][0], 24)}${g.left || '<b aria-hidden="true">✓</b>'}</span>`).join('')}</div>`;
      el.right.innerHTML = `<button class="tool" data-go="undo" ${plan() ? (placedList.length ? '' : 'disabled') : history.length && undos ? '' : 'disabled'}>${svg('undo', 22)}${plan() ? 'Zurück' : `Zurück ${undos}`}</button><button class="tool" data-go="again">${svg('nochmal', 22)}Neu</button>`;
      el.pieces.hidden = false;
      const left = queue.length - used;
      el.pieces.textContent = `${levelIndex + 1}. ${level.n} · ${plan() ? `${left} ${left === 1 ? 'Teil' : 'Teile'} übrig` : `noch ${left} ${left === 1 ? 'Teil' : 'Teile'}`}`;
    } else {
      const best = Math.max(save.best[save.diff] || 0, net ? getBest() || 0 : 0);
      el.left.innerHTML = `<div class="sign score"><span class="num">${fmt(score)}</span><small>${streak > 1 ? `Serie ×${streak}` : best ? `Rekord ${fmt(best)}` : `${tally.lines} Reihen`}</small></div>`;
      el.right.innerHTML = '';
      el.pieces.hidden = true;
    }
  }

  function say(text, seconds) {
    el.note.textContent = text;
    el.note.hidden = false;
    noteTimer = seconds;
  }

  /* ---- Demo behind the menu: the crane builds on its own ---- */

  function startDemo() {
    levelIndex = -1;
    level = null;
    reset();
    rnd = Math.random;
    board = parseBoard('gg.....c' + 'ggc....c' + '.cc.nn..' + 'bb..nnr.' + 'bb....rr' + 'c..gg..r' + 'cc.gg.bb' + 'rcnn..bb');
    tray = deal(board, 'normal', 0, rnd).map((p) => ({ p }));
    demoWait = 0.6;
  }
  function demo(dt) {
    if (gliding || (demoWait -= dt) > 0) return;
    const move = botMove(board, tray.map((t) => (t.used ? null : t.p)), 4);
    if (!move) { startDemo(); return; }
    const p = tray[move.i].p;
    const s = SHAPES[p.s];
    gliding = { i: move.i, p, t: 0, time: 1.5, demo: move, from: { x: -7 + Math.random() * 14, y: 5, z: -9 }, to: { x: cellX(move.c + (s.w - 1) / 2), y: 0.1, z: cellZ(move.r + (s.h - 1) / 2) } };
  }
  function demoLand(move) {
    const e = place(board, tray[move.i].p, move.r, move.c, tally);
    tray[move.i].used = true;
    view.landed(e.put, 0.05);
    if (e.n) { view.clear(e.gone, move.r, move.c); figure.pose('cheer', 1.4); }
    if (tray.every((t) => t.used)) tray = deal(board, 'normal', 0, rnd).map((p) => ({ p }));
    demoWait = 0.55;
  }

  /* ---- Dragging ---- */

  const local = (e) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const active = () => screen === 'play' && !paused && !outcome;

  function aimDrag(px, py) {
    const shape = SHAPES[drag.p.s];
    const cell = view.cellPx();
    // The piece hangs above the finger so nothing is hidden; with the mouse it hangs at the pointer.
    const y = drag.touch ? py - 40 - (shape.h / 2) * cell * 0.95 : py;
    const at = view.onPlane(px, y, view.FLOAT);
    drag.tx = at.x;
    drag.tz = at.z;
    const low = view.onPlane(px, y, 0.45);
    const rc = low.x + 3.5 - (shape.w - 1) / 2;
    const rr = low.z + 3.5 - (shape.h - 1) / 2;
    let best = null;
    // Magnet: nearest free place within one cell; the current one wins ties, so the preview does not flicker.
    for (let r = Math.floor(rr) - 1; r <= Math.ceil(rr) + 1; r++) {
      for (let c = Math.floor(rc) - 1; c <= Math.ceil(rc) + 1; c++) {
        const d = Math.hypot(r - rr, c - rc) - (drag.target && drag.target.r === r && drag.target.c === c ? 0.16 : 0);
        if (d < 1.05 && (!best || d < best.d) && fits(board, shape, r, c)) best = { r, c, d };
      }
    }
    if (best && (!drag.target || best.r !== drag.target.r || best.c !== drag.target.c)) sound.tone(900, 0.018, 'triangle', 0.025, 700);
    setTarget(best && { r: best.r, c: best.c });
  }
  function setTarget(t) {
    if (!drag && !cursor) return;
    const holder = drag || cursor;
    holder.target = t;
    holder.would = null;
    if (t && !plan()) {
      const b = board.slice();
      for (const [y, x] of SHAPES[holder.p.s].cells) b[(t.r + y) * 8 + t.c + x] = 1;
      const lines = fullLines(b);
      if (lines.rows.length + lines.cols.length) {
        holder.would = new Set();
        for (const y of lines.rows) for (let x = 0; x < 8; x++) if (board[y * 8 + x] >= 0) holder.would.add(y * 8 + x);
        for (const x of lines.cols) for (let y = 0; y < 8; y++) if (board[y * 8 + x] >= 0) holder.would.add(y * 8 + x);
      }
    }
  }

  function grab(i, e, px, py, from) {
    const slot = view.slots[i];
    drag = { i, p: tray[i].p, id: e.pointerId, touch: e.pointerType !== 'mouse', px0: px, py0: py, moved: Boolean(from), x: from?.x ?? slot.x, y: from ? 0.3 : 0, z: from?.z ?? slot.z, scale: from ? 1 : view.slotScale(i, SHAPES[tray[i].p.s]), sx: 0, sz: 0, target: null };
    aimDrag(px, py);
    if (!from) { drag.tx = slot.x; drag.tz = slot.z; setTarget(null); }
    try { root.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    sound.card();
  }

  function onDown(e) {
    if (e.target.closest('button, .panel') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (!active() || drag) return;
    e.preventDefault();
    gliding = null;
    const [px, py] = local(e);
    const i = view.slotAt(px, py);
    if (i >= 0 && tray[i] && !tray[i].used) { cursor = null; grab(i, e, px, py); return; }
    const p = view.onPlane(px, py, 0.6);
    const c = Math.round(p.x + 3.5);
    const r = Math.round(p.z + 3.5);
    if (r < 0 || c < 0 || r > 7 || c > 7) { selected = -1; cursor = null; return; }
    if (selected >= 0) { cursor = null; grab(selected, e, px, py, { x: p.x, z: p.z }); selected = -1; return; }
    if (plan() && board[r * 8 + c] > 0) {
      const k = lift(r * 8 + c);
      if (k >= 0) grab(k, e, px, py, { x: p.x, z: p.z });
    }
  }
  function onMove(e) {
    if (!drag || drag.id !== e.pointerId) {
      if (e.pointerType === 'mouse' && active()) { const [x, y] = local(e); const i = view.slotAt(x, y); root.style.cursor = i >= 0 && tray[i] && !tray[i].used ? 'grab' : ''; }
      return;
    }
    const [px, py] = local(e);
    if (!drag.moved && Math.hypot(px - drag.px0, py - drag.py0) < 7) return;
    drag.moved = true;
    root.style.cursor = 'grabbing';
    aimDrag(px, py);
  }
  function onUp(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    root.style.cursor = '';
    if (e.type === 'pointercancel') { back(d); return; }
    if (!d.moved) { selected = selected === d.i ? -1 : d.i; if (selected >= 0) sound.click(); return; }
    if (d.target) commit(d.i, d.target.r, d.target.c, Math.max(0.2, d.y));
    else back(d);
  }
  function back(d) {
    const s = view.slots[d.i];
    sound.tone(260, 0.07, 'triangle', 0.05, 200);
    gliding = { i: d.i, p: d.p, t: 0, time: 0.2, from: { x: d.x, y: d.y, z: d.z }, to: { x: s.x, y: 0, z: s.z }, scale0: 1, scale1: view.slotScale(d.i, SHAPES[d.p.s]) };
  }

  /* ---- Keyboard ---- */

  function onKey(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    if (screen !== 'play') { if (performance.now() > armed) menuKey(e, ui); return; }
    if (!active()) return;
    const n = Number(e.key);
    if (n >= 1 && n <= tray.length) {
      if (tray[n - 1].used) return;
      selected = n - 1;
      const p = tray[selected].p;
      cursor = { p, r: Math.min(3, 8 - SHAPES[p.s].h), c: Math.min(3, 8 - SHAPES[p.s].w) };
    } else if (cursor && e.key.startsWith('Arrow')) {
      const s = SHAPES[cursor.p.s];
      cursor.c = clamp(cursor.c + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'), 0, 8 - s.w);
      cursor.r = clamp(cursor.r + (e.key === 'ArrowDown') - (e.key === 'ArrowUp'), 0, 8 - s.h);
    } else if (cursor && (e.key === 'Enter' || e.key === ' ')) {
      if (e.target.closest?.('button')) e.target.blur();
      if (cursor.target) commit(selected, cursor.r, cursor.c);
      else sound.tone(200, 0.08, 'triangle', 0.06, 150);
      e.preventDefault();
      return;
    } else if (e.key === 'Backspace' || (e.key.toLowerCase() === 'u' && !e.shiftKey)) { undo(); e.preventDefault(); return; } else return;
    e.preventDefault();
    setTarget(fits(board, SHAPES[cursor.p.s], cursor.r, cursor.c) ? { r: cursor.r, c: cursor.c } : null);
  }

  /* ---- Buttons ---- */

  let armed = 0;
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    sound.click();
    if (d.mode) { mode = d.mode; save.mode = mode; write(); show('start'); ui.querySelector(`[data-mode="${mode}"]`)?.focus({ preventScroll: true }); return; }
    if (d.diff) { save.diff = d.diff; write(); show('start'); ui.querySelector(`[data-diff="${d.diff}"]`)?.focus({ preventScroll: true }); return; }
    b.blur();
    if (d.go === 'endless') startEndless();
    else if (d.go === 'level') startLevel(Number(d.i));
    else if (d.go === 'again') { if (level) startLevel(levelIndex); else startEndless(); }
    else if (d.go === 'undo') { if (screen === 'end') { outcome = null; screen = 'play'; ui.innerHTML = ''; hud.hidden = false; undo(); layout(); } else undo(); }
    else if (d.go === 'hint') hint();
    else if (d.go === 'map' || d.go === 'start') show(d.go);
  }

  /* ---- Frame ---- */

  function frame(dt) {
    let d = null;
    if (!paused) {
      if (screen === 'start' || screen === 'map') demo(dt);
      if (outcome && endTimer > 0 && (endTimer -= dt) <= 0) { armed = performance.now() + 350; show('end'); }
      if (noteTimer > 0 && (noteTimer -= dt) <= 0) el.note.hidden = true;
    }
    if (drag) {
      const k = 1 - Math.exp(-dt * 34);
      const vx = (drag.tx - drag.x) * k;
      const vz = (drag.tz - drag.z) * k;
      drag.x += vx;
      drag.z += vz;
      const up = drag.moved ? 1 : 0;
      drag.y += ((up ? view.FLOAT : 0.35) - drag.y) * k;
      drag.scale += ((up ? 1 : view.slotScale(drag.i, SHAPES[drag.p.s]) * 1.08) - drag.scale) * k;
      drag.sx += (clamp(-vx * 3, -1, 1) - drag.sx) * 0.12;
      drag.sz += (clamp(-vz * 3, -1, 1) - drag.sz) * 0.12;
      d = drag;
      figure.look((wide() ? 0.7 : -0.2) + drag.x * 0.06, 0.1);
    } else if (gliding) {
      const g = gliding;
      g.t += dt;
      const k = Math.min(1, g.t / g.time);
      if (g.demo) {
        const slide = Math.min(1, k / 0.62);
        const e = slide * slide * (3 - 2 * slide);
        const fall = clamp((k - 0.68) / 0.32, 0, 1);
        d = { i: g.i, p: g.p, x: g.from.x + (g.to.x - g.from.x) * e, z: g.from.z + (g.to.z - g.from.z) * e, y: 2.4 + (g.to.y - 2.4) * fall * fall, sx: Math.sin(k * 9) * 0.25 * (1 - k), sz: 0 };
      } else {
        const e = 1 - (1 - k) ** 3;
        d = { i: g.i, p: g.p, x: g.from.x + (g.to.x - g.from.x) * e, y: g.from.y + (g.to.y - g.from.y) * e, z: g.from.z + (g.to.z - g.from.z) * e, scale: g.scale0 + (g.scale1 - g.scale0) * e };
      }
      if (k >= 1) { gliding = null; if (g.demo) { demoLand(g.demo); d = null; } }
    }
    let target = drag?.target || (gliding?.demo ? { r: gliding.demo.r, c: gliding.demo.c } : null);
    if (cursor && !drag) {
      const s = SHAPES[cursor.p.s];
      d = { i: selected, p: cursor.p, x: cellX(cursor.c + (s.w - 1) / 2), y: view.FLOAT, z: cellZ(cursor.r + (s.h - 1) / 2) };
      target = cursor.target;
    }
    let show1 = null;
    if (hintStep >= 0 && level && !outcome) {
      const step = parseSolution(level.sol)[hintStep];
      if (step) {
        show1 = { p: queue[step[0]], r: step[1], c: step[2] };
        if (!drag && selected < 0) d ??= null;
      }
    }
    const hintSlot = show1 ? parseSolution(level.sol)[hintStep][0] - (plan() ? 0 : dealt - tray.length) : -1;
    view.draw({ board, tray, drag: d, target, selected: selected >= 0 ? selected : hintSlot, wouldClear: (drag || cursor)?.would, emblems: Boolean(level && (level.goal.r || level.goal.g || level.goal.b)), hint: show1 }, dt);
    return true;
  }

  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  const noMenu = (e) => e.preventDefault();
  root.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', onKey);
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  document.fonts?.ready.then(() => { if (!destroyed) { view.repaint(); layout(); } });
  show('start');
  view.stage.onFrame(frame);

  // Online race: everybody gets the host's pieces and starts at once.
  if (net) {
    if (net.isHost) {
      offs.push(net.on('rb-ask', (_, from) => net.send('rb-seed', seed, from)));
      net.send('rb-seed', seed);
      startEndless();
    } else {
      let begun = false;
      const begin = () => { if (!begun && !destroyed) { begun = true; startEndless(); } };
      offs.push(net.on('rb-seed', (value) => { if (Number.isInteger(value) && !begun) { seed = value; begin(); } }));
      net.send('rb-ask', 0);
      const t = setTimeout(begin, 1500);
      offs.push(() => clearTimeout(t));
    }
  }

  return {
    restart() {
      if (screen === 'start' || screen === 'map') return;
      if (level) startLevel(levelIndex);
      else startEndless();
    },
    setPaused(value) {
      paused = Boolean(value);
      if (paused && drag) { const d = drag; drag = null; back(d); }
      view.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      timers.forEach(clearTimeout);
      offs.forEach((off) => off());
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get state() { return { screen, board, tray, score, used, outcome, level, drag }; }, startLevel, startEndless, commit, view, show, botMove: () => botMove(board, tray.map((t) => (t.used ? null : t.p))) },
  };
}
