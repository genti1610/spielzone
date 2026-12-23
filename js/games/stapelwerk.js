// Stapelwerk: screens, controls, sound, tasks, duels and the online match. Rules in stapelwerk/sim.js, online protocol in stapelwerk/versus.js,
// rivals in stapelwerk/bot.js, tasks in stapelwerk/levels.js, picture in stapelwerk/view.js.
import { createField, decodeGrid, encodeGrid, parseField, seededRandom, whole, BAG, COLS, ROWS, HIDDEN_ROWS, STAR, PIECES } from './stapelwerk/sim.js';
import { createVersus, validGarbage, VS_COUNT_SEC, VS_LEVEL_SEC } from './stapelwerk/versus.js';
import { choose, playOne, RIVALS } from './stapelwerk/bot.js';
import { CHAPTERS, LEVELS } from './stapelwerk/levels.js';
import { createView, CANDY } from './stapelwerk/view.js';
import { CSS } from './stapelwerk/style.js';
import { svg, starRow, loadSave, fmt, esc, clamp, makePops, menuKey, calm } from './spielzeug/kit.js';

const TITLE = 'Stapelwerk';
const STEP = 1 / 120;
const START_LEVELS = [1, 4, 8, 12];
const KEY_ACTIONS = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowDown: 'down', s: 'down',
  ArrowUp: 'cw', x: 'cw', w: 'cw', z: 'ccw', y: 'ccw', Control: 'ccw', c: 'hold', ' ': 'drop',
};
const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(t < 600 ? 1 : 0).padStart(t < 600 ? 4 : 2, '0').replace('.', ',')}`;

export function mountStapelwerk(container, { onScore = () => {}, sound, net }) {
  const { data: save, write } = loadSave('spielzone_stapelwerk_v1', {
    mode: 'marathon', level: 1, best: 0, sprint: 0, stars: {}, beaten: 0, rival: 0, set: {},
  });
  const set = { das: 135, arr: 28, soft: 36, ghost: true, pads: true, ...save.set };
  save.set = set;
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  const root = document.createElement('div');
  root.className = 'sw';
  root.innerHTML = `<style>${CSS}</style><div class="stage"></div>
    <div class="hud" hidden>
      <button class="holdbox" aria-label="Stein halten"></button><span class="cap hold">Halten</span><span class="cap next">Gleich</span>
      <div class="stats"></div><div class="goalbar" hidden></div><div class="tools"></div><div class="rivals"></div>
      <div class="warn" hidden></div><div class="message" aria-live="polite"></div>
      <div class="pads">${[['left', 'links', '#45b2f2', '#04264a', 'Links'], ['right', 'rechts', '#45b2f2', '#04264a', 'Rechts'], ['ccw', 'drehL', '#ff5d9e', '#4a0424', 'Links herum drehen'], ['cw', 'drehR', '#ff5d9e', '#4a0424', 'Rechts herum drehen'], ['down', 'runter', '#1fb97a', '#04301c', 'Schneller'], ['drop', 'fallen', '#ffc71f', '#3b2500', 'Fallen lassen']].map(([id, icon, p, q, label]) => `<button class="pad ${id}" data-pad="${id}" tabindex="-1" aria-label="${label}" style="--p:${p};--q:${q}">${svg(icon, 26)}${id === 'drop' ? 'Fallen' : id === 'down' ? 'Runter' : ''}</button>`).join('')}</div>
    </div><div class="ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.hud');
  const ui = $('.ui');
  const el = { hold: $('.holdbox'), capHold: $('.cap.hold'), capNext: $('.cap.next'), stats: $('.stats'), goal: $('.goalbar'), tools: $('.tools'), rivals: $('.rivals'), warn: $('.warn'), message: $('.message'), pads: $('.pads') };
  const pop = makePops(hud);
  const view = createView($('.stage'));
  const { figure } = view;

  let screen = 'start'; // start | map | settings | play | end
  let mode = net ? 'online' : save.mode;
  let phase = 'menu'; // menu | wait | count | playing | over
  let field = null;
  let level = null;
  let levelIndex = -1;
  let rivals = []; // duel: { name, color, field, style, next, sent }
  let turn = 0;
  let countdown = 0;
  let overTime = 0;
  let outcome = null;
  let riseTimer = 0;
  let history = [];
  let undos = 3;
  let tips = null; // targets of the stored solution
  let tipStep = 0;
  let hinted = false;
  let goodSpins = 0;
  let paused = false;
  let destroyed = false;
  let acc = 0;
  let lastTime = 0;
  let shown = {};
  let messageTimer = 0;
  let armed = 0;
  let mood = '';
  let demoNext = 0;
  let demoGoal = null;
  let demoEvents = null;

  // Online
  let vs = null;
  let resultShown = false;
  let resultTime = 0;
  let reportNext = false;
  let ticker = null;
  let tickTimer = 0;
  let tickUrl = '';

  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms); timers.add(t); };
  const tune = () => ({ das: set.das / 1000, arr: set.arr / 1000, soft: set.soft / 1000 });

  /* ---- Layout ---- */

  const padsOn = () => touch && set.pads;
  function layout() {
    if (destroyed || !root.clientWidth) return;
    const w = root.clientWidth > root.clientHeight * 0.95;
    const low = w && root.clientHeight < 480;
    root.classList.toggle('wide', w);
    root.classList.toggle('low', low);
    const playing = screen === 'play' || (screen === 'end' && Boolean(vs));
    const rivalN = rivalList().length;
    if (playing) {
      const pads = padsOn();
      el.pads.style.display = pads ? '' : 'none';
      const top = rivalN ? 84 : level ? 60 : 12;
      const sideR = rivalN ? (rivalN > 3 && !low ? 230 : 124) : 0;
      view.setView(w, w ? { l: Math.max(low && pads ? 168 : 16, sideR && !low ? 16 : 0), r: Math.max(low && pads ? 168 : 16, low ? 0 : sideR + 10), t: level ? (low ? 8 : 14) : 8, b: 8 } : { l: 3, r: 3, t: top, b: pads ? 130 : 14 }, 'play');
    } else {
      const panel = ui.querySelector('.panel');
      const title = ui.querySelector('.title');
      const top = title ? title.offsetTop + title.offsetHeight + 8 : 12;
      const h = panel?.offsetHeight || 0;
      const room = root.clientHeight - h - top - 14;
      view.setView(w, w ? { l: 10, r: (panel?.offsetWidth || 0) + 40, t: top, b: 10 } : { l: 6, r: 6, t: room > 160 ? top : 8, b: room > 160 ? h + 22 : 40 }, 'start');
    }
    place();
  }
  function place() {
    const f = view.frame();
    const k = view.wide ? { x: 7.35, top: 17.6, cap: 19.35 } : { x: 6.62, top: 17.9, cap: 19.25 };
    const at = (x, y) => view.project(x + 4.5, ROWS - 1 - y);
    const [hx, hy] = at(-k.x, k.top);
    const [, cy] = at(-k.x, k.cap);
    const [nx] = at(k.x, k.top);
    const half = Math.min(f.cell * (view.wide ? 1.75 : 1.3), 70);
    Object.assign(el.capHold.style, { left: `${hx}px`, top: `${cy - 10}px` });
    Object.assign(el.capNext.style, { left: `${nx}px`, top: `${cy - 10}px` });
    Object.assign(el.hold.style, { left: `${hx}px`, top: `${hy - Math.max(24, half * 0.75)}px`, width: `${Math.max(48, half * 2)}px`, height: `${Math.max(48, half * 1.5)}px` });
    Object.assign(el.stats.style, { left: `${hx}px`, top: `${hy + Math.max(24, half * 0.75) + 12}px` });
    Object.assign(el.message.style, { left: `${(f.l + f.r) / 2}px`, top: `${f.t + (f.b - f.t) * 0.36}px` });
    Object.assign(el.warn.style, { left: `${(f.l + f.r) / 2}px`, top: `${f.b - f.cell * 1.7}px` });
    const wide = view.wide;
    const low = root.classList.contains('low');
    if (wide) {
      Object.assign(el.rivals.style, { left: 'auto', right: low ? '8px' : '10px', top: low ? '4px' : '12px' });
      Object.assign(el.goal.style, { left: `${low ? 84 : Math.max(120, (f.l - 5 * f.cell) / 2)}px`, top: low ? '6px' : '14px' });
      Object.assign(el.tools.style, { left: 'auto', right: '8px', top: '8px' });
    } else {
      Object.assign(el.rivals.style, { left: '4px', right: '4px', top: '4px' });
      Object.assign(el.goal.style, { left: level && !level.rise && !level.level ? 'calc(50% - 78px)' : '50%', top: '7px' });
      Object.assign(el.tools.style, { left: 'auto', right: '6px', top: '6px' });
    }
  }

  /* ---- Sound: soft plastic clicks, rows climb the scale ---- */

  const note = (n) => 294 * 2 ** (([0, 2, 4, 7, 9][n % 5] + 12 * Math.floor(n / 5)) / 12);
  const bell = (f, v = 0.07, d = 0.22) => { sound.tone(f, d, 'triangle', v); sound.tone(f * 2, d * 0.5, 'sine', v * 0.5); };

  function hear(kind, data) {
    if (kind === 'move') sound.tone(480, 0.022, 'triangle', 0.035, 420);
    else if (kind === 'turn') sound.tone(620, 0.035, 'triangle', 0.05, 780);
    else if (kind === 'hold') sound.card();
    else if (kind === 'drop') { sound.tone(150, 0.08, 'triangle', 0.13, 80); sound.noise(0.035, 0.05, 700); }
    else if (kind === 'clear') {
      if (!data.n) { sound.tone(230, 0.045, 'triangle', 0.07, 170); if (data.spin) bell(660); return; }
      const base = Math.min(14, data.combo * 2 + data.n);
      for (let i = 0; i <= data.n; i++) later(i * 55, () => bell(note(base + i), 0.06));
      if (data.n === 4 || data.spin || data.empty) later(260, () => { bell(note(base + 7), 0.08, 0.4); sound.noise(0.2, 0.06, 4800); });
    }
  }

  /* ---- Field events ---- */

  function onField(kind, data) {
    if (screen !== 'play' || !field) return;
    hear(kind, data);
    if (kind === 'score' && (mode === 'marathon' || vs)) onScore(field.score);
    else if (kind === 'drop') view.dropped(data);
    else if (kind === 'lock') { view.locked(data); followTip(data); }
    else if (kind === 'clear') onClear(data);
    else if (kind === 'garbage') { view.garbage(); sound.tone(95, 0.2, 'square', 0.07, 60); figure.pose('shock', 0.9); }
    else if (kind === 'attack') sendAttack(data);
    else if (kind === 'spawn') {
      if (level?.q) history.push(structuredClone(pickState()));
      if (vs) { if (reportNext) vs.report(); else vs.changed(); reportNext = false; }
    } else if (kind === 'empty') { if (!outcome) finish(false, 'Alle Steine sind verbaut'); }
    else if (kind === 'over') onTopOut();
  }

  function onClear(e) {
    if (e.n) view.cleared(e);
    if (vs) reportNext = e.n > 0;
    if (e.spin === 2 && e.n >= (level?.goal.min || 1)) goodSpins++;
    const words = [];
    if (e.empty) words.push('Alles leer!');
    else if (e.spin) words.push(`${e.spin === 1 ? 'Kleiner ' : ''}T-Dreher${['', '', ' doppelt', ' dreifach'][e.n]}!`);
    else if (e.n > 1) words.push(['', '', 'Doppelt!', 'Dreifach!', 'Vierfach!'][e.n]);
    const sub = [];
    if (e.combo > 0) sub.push(`Serie ×${e.combo}`);
    if (e.b2b) sub.push('Hintereinander');
    if (e.blocked) sub.push(`${e.blocked} abgewehrt`);
    if (e.levelUp) sub.push(`Stufe ${field.level}`);
    if (words.length || sub.length) {
      const [x, y] = view.project(4.5, clamp((e.rows[0] ?? e.piece.y) - 1, HIDDEN_ROWS + 3, ROWS - 3));
      pop(`${words[0] || sub.shift()}${sub.length ? `<small>${sub.join(', ')}</small>` : ''}`, x, y, e.n > 2 || e.spin || e.empty);
    }
    if (e.n) figure.pose('cheer', 0.5 + e.n * 0.25);
    if (e.empty) view.party();
    if (mode === 'sprint' && field.lines >= 40) finish(true);
    if (level && goalMet()) finish(true);
  }

  function onTopOut() {
    if (vs) {
      phase = 'over';
      releaseAll();
      sound.gameover();
      figure.pose('sad');
      vs.report();
      drawHud();
      return;
    }
    finish(false, 'Oben angestoßen');
  }

  /* ---- Tasks ---- */

  const starsLeft = () => field.grid.reduce((s, row) => s + row.filter((v) => v & STAR).length, 0);
  const cellsLeft = () => field.grid.reduce((s, row) => s + row.filter(Boolean).length, 0);
  function goalInfo() {
    const g = level.goal;
    if (g.star) return ['stern', `${starsLeft()}`, 'Sternsteine'];
    if (g.empty) return ['plan', `${cellsLeft()}`, 'Felder'];
    if (g.quad) return ['reihe', `${Math.max(0, g.quad - field.quads)}`, g.quad - field.quads === 1 ? 'Vierfach' : 'mal vierfach'];
    if (g.combo) return ['blitz', `${Math.max(0, field.combo)}/${g.combo}`, 'Serie'];
    if (g.spin) return ['drehR', `${Math.max(0, g.spin - goodSpins)}`, 'T-Dreher doppelt'];
    return ['reihe', `${Math.max(0, g.lines - field.lines)}`, 'Reihen'];
  }
  const goalMet = () => {
    const g = level.goal;
    return g.star ? !starsLeft() : g.empty ? !cellsLeft() : g.quad ? field.quads >= g.quad : g.combo ? field.bestCombo >= g.combo : g.spin ? goodSpins >= g.spin : field.lines >= g.lines;
  };
  const taskText = (l) => {
    const g = l.goal;
    if (g.star) return 'Räum alle Steine mit Stern ab';
    if (g.empty) return 'Räum das ganze Feld leer';
    if (g.quad) return g.quad === 1 ? 'Räum vier Reihen auf einmal' : 'Räum zweimal vier Reihen auf einmal';
    if (g.combo) return `Räum mit ${g.combo + 1} Steinen nacheinander Reihen ab`;
    if (g.spin) return 'Dreh das T unter den Überhang und räum zwei Reihen';
    return `Räum ${g.lines} Reihen${l.rise ? ', von unten wächst Müll nach' : ''}${l.blind ? ' ohne Schatten' : ''}`;
  };
  const STATE = ['grid', 'queue', 'active', 'hold', 'holdUsed', 'drawn', 'placed', 'score', 'lines', 'combo', 'b2b', 'stars', 'spins', 'quads', 'bestCombo'];
  const pickState = () => ({ ...Object.fromEntries(STATE.map((k) => [k, field[k]])), goodSpins, tipStep });

  function undo() {
    if (!level?.q || undos <= 0) return;
    // The last snapshot belongs to the piece in play, unless the pieces ran out.
    if (field.active && history.length < 2) return;
    if (field.active) history.pop();
    const h = structuredClone(history.at(-1));
    if (!h) return;
    goodSpins = h.goodSpins;
    tipStep = h.tipStep;
    delete h.goodSpins;
    delete h.tipStep;
    Object.assign(field, h, { done: false, dead: false, serial: field.serial + 1 });
    undos--;
    outcome = null;
    phase = 'playing';
    figure.pose('idle');
    view.reset();
    sound.card();
    if (screen !== 'play') show('play');
    drawHud(true);
  }

  // The stored solution as landing places, played on a hidden field.
  function readSolution(l) {
    const out = [];
    let landed = null;
    const f = createField({ queue: [...l.q] }, (k, d) => { if (k === 'lock') landed = d; });
    f.grid = parseField(l.f);
    f.spawn();
    for (const word of l.sol.split(' ')) {
      for (const ch of word) ({ l: () => f.shift(-1), r: () => f.shift(1), c: () => f.turn(1), z: () => f.turn(-1), d: () => f.step1(), h: () => f.swap(), D: () => f.drop() })[ch]();
      out.push(landed);
    }
    return out;
  }
  const spotKey = (p) => PIECES[p.type].states[p.rot].map(([x, y]) => (p.y + y) * COLS + p.x + x).sort((a, b) => a - b).join();
  function followTip(p) {
    if (!tips) return;
    if (tips[tipStep] && tips[tipStep].type === p.type && spotKey(tips[tipStep]) === spotKey(p)) tipStep++;
    else tips = null;
  }

  /* ---- Starting and ending ---- */

  function fresh(options) {
    releaseAll();
    outcome = null;
    overTime = 0;
    acc = 0;
    goodSpins = 0;
    history = [];
    undos = 3;
    tips = null;
    tipStep = 0;
    hinted = false;
    rivals = [];
    riseTimer = 0;
    mood = '';
    shown = {};
    view.reset();
    figure.pose('idle');
    field = createField({ tune: tune(), ...options }, onField);
  }

  function begin(wait = 0) {
    show('play');
    field.spawn();
    phase = wait ? 'count' : 'playing';
    countdown = wait;
    if (!wait) say('', 0);
  }

  function startMode(next, option) {
    level = null;
    levelIndex = -1;
    mode = next;
    if (next === 'marathon') {
      fresh({ startLevel: save.level });
      onScore(0);
      begin();
      if (!touch) say(`<small>Pfeile schieben und drehen<br>Leertaste fällt, C hält</small>`, 3);
    } else if (next === 'sprint') {
      fresh({});
      begin(1.8);
    } else if (next === 'duell') {
      save.rival = option;
      write();
      fresh({ versus: true, byTime: VS_LEVEL_SEC });
      const r = RIVALS[option];
      const names = r.third ? ['Eins', 'Zwei', 'Drei'] : r.twin ? ['Kante', 'Ecke'] : [r.name];
      rivals = names.map((name, i) => ({ name, style: r, color: r.color, alive: true, sent: 0, next: 0.6 + i * 0.3, field: createField({ versus: true, byTime: VS_LEVEL_SEC }) }));
      rivals.forEach((x) => x.field.spawn());
      begin(1.8);
    } else if (next === 'aufgaben') {
      startLevel(option);
    }
  }

  function startLevel(i, withTip = false) {
    mode = 'aufgaben';
    levelIndex = i;
    level = LEVELS[i];
    fresh({ queue: level.q ? [...level.q] : null, startLevel: level.level || 1, versus: Boolean(level.rise) });
    if (level.f) field.grid = parseField(level.f);
    if (withTip) { tips = readSolution(level); hinted = true; }
    riseTimer = level.rise || 0;
    begin(level.q ? 0 : 1.8);
    say(`${esc(level.n)}<small>${withTip ? 'Setz die Steine auf die weißen Felder. Das gibt höchstens einen Stern' : taskText(level)}</small>`, 2.8);
  }

  const starsFor = () => {
    if (hinted) return 1;
    if (!level.q) return field.placed <= level.goal.lines * 2.7 ? 3 : field.placed <= level.goal.lines * 3.4 ? 2 : 1;
    if (level.q.length === level.best) return undos === 3 && field.time < level.best * 9 ? 3 : undos >= 2 || field.time < level.best * 20 ? 2 : 1;
    return field.placed <= level.best ? 3 : field.placed <= level.best + 1 ? 2 : 1;
  };
  const starRule = () => (!level.q ? `höchstens ${Math.floor(level.goal.lines * 2.7)} Steine` : level.q.length === level.best ? `unter ${level.best * 9} Sekunden, ohne Zurück` : `höchstens ${level.best} Steine`);

  function finish(won, why = '') {
    if (outcome) return;
    outcome = { won, why };
    phase = 'over';
    overTime = 0;
    field.done = true;
    releaseAll();
    if (won) {
      figure.pose('cheer');
      view.party();
      [0, 2, 4, 5, 7, 9].forEach((s, i) => later(250 + i * 90, () => bell(note(s + 3), 0.07)));
    } else { figure.pose('sad'); sound.gameover(); }
    if (mode === 'marathon') {
      outcome.record = field.score > save.best;
      save.best = Math.max(save.best, field.score);
    } else if (mode === 'sprint' && won) {
      outcome.record = !save.sprint || field.time < save.sprint;
      if (outcome.record) save.sprint = field.time;
    } else if (mode === 'duell' && won) save.beaten = Math.max(save.beaten, save.rival + 1);
    else if (level && won) {
      outcome.stars = starsFor();
      save.stars[levelIndex] = Math.max(save.stars[levelIndex] || 0, outcome.stars);
    }
    write();
    drawHud(true);
  }

  /* ---- Duel against the machine ---- */

  function sendAttack(n) {
    if (vs) {
      const alive = rivalList().filter((r) => r.alive);
      shot(null, alive.length === 1 ? alive[0].id : 'all', n, true);
      return;
    }
    if (!rivals.length) return;
    const list = rivals.filter((r) => r.alive);
    if (!list.length) return;
    const t = list[turn++ % list.length];
    t.field.pending.push({ n, hole: Math.floor(Math.random() * COLS) });
    shot(null, rivals.indexOf(t), n, true);
  }
  function stepRivals(dt) {
    rivals.forEach((r, i) => {
      if (!r.alive || r.field.done) return;
      r.field.time += dt;
      r.next -= dt;
      if (r.next > 0) return;
      r.next += (1 / r.style.pace) * (0.75 + Math.random() * 0.5);
      playOne(r.field, r.style);
      if (r.field.attackTotal > r.sent) {
        const n = r.field.attackTotal - r.sent;
        r.sent = r.field.attackTotal;
        const targets = [field, ...rivals.filter((o) => o !== r && o.alive).map((o) => o.field)];
        const target = targets[turn++ % targets.length];
        target.pending.push({ n, hole: Math.floor(Math.random() * COLS) });
        if (target === field) { shot(i, null, n, false); sound.tone(220, 0.16, 'square', 0.05, 150); } else shot(i, rivals.findIndex((o) => o.field === target), n, false);
      }
      if (r.field.done) {
        r.alive = false;
        sound.powerup();
        pop(`${esc(r.name)} ist raus!`, ...view.project(4.5, 9), true);
        if (rivals.every((o) => !o.alive)) finish(true);
      }
      drawRivals();
    });
  }

  const quoted = (v) => String(v).replace(/["\\]/g, '\\$&');
  /** A block with a number flies from one field to the other, so everybody sees who hit whom. null is the own field. */
  function shot(from, to, n, mine) {
    const own = () => { const f = view.frame(); return [(f.l + f.r) / 2, f.b - (f.b - f.t) * 0.3]; };
    const box = root.getBoundingClientRect();
    const spot = (id) => {
      const node = id === 'all' ? el.rivals : el.rivals.querySelector(`[data-id="${quoted(id)}"]`);
      if (id === null || !node) return own();
      const r = node.getBoundingClientRect();
      return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
    };
    const [x0, y0] = spot(from);
    const [x1, y1] = spot(to);
    const arrive = () => { const node = to !== null && el.rivals.querySelector(`[data-id="${quoted(to)}"]`); if (node) { node.classList.remove('hit'); void node.offsetWidth; node.classList.add('hit'); } };
    if (calm()) { arrive(); return; }
    const d = document.createElement('div');
    d.className = `shot${mine ? ' mine' : ''}`;
    d.textContent = n;
    hud.appendChild(d);
    const mx = (x0 + x1) / 2;
    const my = Math.min(y0, y1) - 60;
    const run = d.animate([
      { transform: `translate(${x0}px,${y0}px) scale(.4)` },
      { transform: `translate(${mx}px,${my}px) scale(${1 + Math.min(1, n * 0.1)}) rotate(160deg)`, offset: 0.5 },
      { transform: `translate(${x1}px,${y1}px) scale(.8) rotate(360deg)` },
    ], { duration: 520, easing: 'ease-in-out' });
    run.onfinish = run.oncancel = () => { d.remove(); if (!destroyed) arrive(); };
  }

  /* ---- Online ---- */

  const rivalList = () => (vs
    ? (vs.match?.players || []).filter((p) => p.id !== net.selfId).map((p) => ({ id: p.id, name: p.name, alive: p.alive, place: p.place, board: vs.boards.get(p.id) }))
    : rivals.map((r, i) => ({ id: i, name: r.name, alive: r.alive, field: r.field })));

  function onMatch(saved) {
    fresh({ random: seededRandom(vs.match.seed), versus: true, byTime: VS_LEVEL_SEC });
    resultShown = false;
    resultTime = 0;
    reportNext = false;
    onScore(0);
    show('play');
    if (!vs.me()) {
      phase = 'over'; // spectator until the next match
      onPhase();
      return;
    }
    phase = 'wait';
    const grid = saved && decodeGrid(saved.grid);
    if (grid) {
      // Reload in mid-match: put the board back and fast-forward the piece sequence.
      field.grid = grid;
      const skip = whole(saved.n, 100000);
      for (let i = 0; i < skip; i++) field.take();
      field.hold = BAG.includes(saved.hold) ? saved.hold : null;
      field.score = whole(saved.score, 1e9);
      field.lines = whole(saved.lines, 99999);
      field.attackTotal = whole(saved.atk, 100000);
      field.garbageSeq = whole(saved.gseq, 1e9);
      field.pending = (Array.isArray(saved.pend) ? saved.pend : []).filter((e) => Array.isArray(e) && validGarbage(e[0], e[1])).map(([n, hole]) => ({ n, hole }));
      field.level = field.levelNow();
      onScore(field.score);
      if (saved.dead) { field.dead = field.done = true; phase = 'over'; }
    }
    if (phase !== 'over') field.spawn();
    onPhase();
  }

  // Brings the local board in line with the match the host announced.
  function onPhase() {
    const match = vs.match;
    const self = vs.me();
    if (self && !self.alive && phase !== 'over') {
      phase = 'over';
      field.dead = field.done = true;
      releaseAll();
      sound.gameover();
    }
    if (self?.alive && match.phase === 'count' && phase === 'wait') {
      phase = 'count';
      countdown = VS_COUNT_SEC;
      sound.tone(440, 0.09, 'sine', 0.07);
    }
    if (self?.alive && match.phase === 'playing' && (phase === 'wait' || phase === 'count')) phase = 'playing';
    if (match.phase === 'done' && !resultShown) {
      resultShown = true;
      resultTime = 0;
      phase = 'over';
      releaseAll();
      if (match.winner === net.selfId) { sound.powerup(); figure.pose('cheer'); view.party(); }
    }
    drawHud(true);
    layout();
  }

  function onGarbage(entry) {
    // Strictly in order: after a gap the host sends the missing ones again.
    if (!field || !validGarbage(entry.n, entry.hole) || entry.seq !== field.garbageSeq + 1 || field.dead) return;
    field.garbageSeq = entry.seq;
    field.pending.push({ n: entry.n, hole: entry.hole });
    sound.tone(220, 0.16, 'square', 0.05, 150);
    if (entry.from) shot(entry.from, null, entry.n, false);
  }

  const snapshot = () => ({
    grid: encodeGrid(field.grid), n: field.drawn - (field.active ? 1 : 0), hold: field.hold, score: field.score, lines: field.lines,
    atk: field.attackTotal, gseq: field.garbageSeq, pend: field.pending.map((e) => [e.n, e.hole]), dead: field.dead,
  });
  const canRematch = () => net.isHost && vs.match?.phase === 'done' && resultTime >= 1;

  /* ---- Screens ---- */

  const titleHtml = () => `<div class="title" aria-label="${TITLE}">${[...TITLE].map((ch, i) => `<i aria-hidden="true" style="--c:${CANDY[[5, 2, 3, 1, 4, 6, 7, 2, 3, 5][i]]}">${ch}</i>`).join('')}</div>`;
  const starTotal = () => LEVELS.reduce((s, _, i) => s + (save.stars[i] || 0), 0);
  const nextLevel = () => { const i = LEVELS.findIndex((_, k) => !save.stars[k]); return i < 0 ? 0 : i; };
  // Every chapter is open from its first task, inside a chapter one step ahead.
  const isOpen = (i) => i % 6 === 0 || Boolean(save.stars[i]) || Boolean(save.stars[i - 1]);

  function show(next) {
    screen = next;
    const inPlay = next === 'play' || (next === 'end' && Boolean(vs));
    hud.hidden = !inPlay;
    el.pads.hidden = next !== 'play';
    if (next === 'start') {
      const at = nextLevel();
      const modes = [['marathon', 'Marathon', save.best ? `Rekord ${fmt(save.best)}` : 'Immer schneller'], ['sprint', '40 Reihen', save.sprint ? `Bestzeit ${clockText(save.sprint)}` : 'Auf Zeit'], ['aufgaben', 'Aufgaben', `${starTotal()} von ${LEVELS.length * 3} Sternen`], ['duell', 'Duell', `${Math.min(save.beaten, RIVALS.length)} von ${RIVALS.length} besiegt`]];
      ui.innerHTML = `${titleHtml()}<div class="panel"><div class="two">${modes.map(([k, n, t]) => `<button class="mode" data-mode="${k}" aria-pressed="${mode === k}"><b>${n}</b><small>${t}</small></button>`).join('')}</div>
        ${mode === 'marathon' ? `<div class="seg" role="group" aria-label="Startstufe">${START_LEVELS.map((n) => `<button data-level="${n}" aria-pressed="${save.level === n}">Stufe ${n}</button>`).join('')}</div>` : ''}
        ${mode === 'duell' ? `<div class="vsrow">${RIVALS.map((r, i) => `<button data-rival="${i}" style="--c:${r.color === '#ffffff' ? '#8fa3cf' : r.color}" aria-pressed="${save.rival === i}" ${i <= save.beaten ? '' : 'disabled'}>${i <= save.beaten ? r.name.split(' ').slice(-1)[0] === 'Ecke' ? 'Kante, Ecke' : r.name.replace(/^(Die|Meister) /, '').split(' ')[0] : svg('schloss', 18).replace('<svg', '<svg style="margin:0 auto 3px"') + (i + 1)}</button>`).join('')}</div>` : ''}
        ${mode === 'aufgaben' ? `<button class="main" data-go="level" data-i="${at}">Aufgabe ${at + 1} spielen</button>` : `<button class="main" data-go="${mode}">${mode === 'duell' ? `Gegen ${RIVALS[save.rival].name}` : 'Los'}</button>`}
        <div class="row">${mode === 'aufgaben' ? `<button class="quiet" data-go="map">${svg('karte', 19)}Alle Aufgaben</button>` : ''}<button class="quiet" data-go="settings">${svg('zahnrad', 19)}Steuerung</button></div></div>`;
      if (phase !== 'menu') startDemo();
    } else if (next === 'settings') {
      const range = (k, label, min, max, step, unit) => `<label><span>${label}</span><b data-out="${k}">${set[k]} ms</b><input type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${set[k]}" aria-label="${label}"></label>`;
      ui.innerHTML = `<div class="panel sets"><header><button class="quiet sq" data-go="start" aria-label="Zurück">${svg('zurueck')}</button><h2>Steuerung</h2></header>
        <div class="chapters">${range('das', 'Warten bis zum Durchlaufen', 60, 260, 5)}${range('arr', 'Abstand beim Durchlaufen', 0, 80, 4)}${range('soft', 'Schnelles Sinken je Reihe', 8, 80, 4)}
        <div class="seg"><button data-flag="ghost" aria-pressed="${set.ghost}">Schatten ${set.ghost ? 'an' : 'aus'}</button><button data-flag="pads" aria-pressed="${set.pads}">Tasten ${set.pads ? 'an' : 'aus'}</button></div>
        <p>${touch ? 'Ohne Tasten: ziehen schiebt, tippen dreht, schnell nach unten wischen lässt fallen, nach oben wischen hält.' : 'Pfeile schieben und drehen, Y dreht links herum, Leertaste lässt fallen, C hält.'}</p></div>
        <button class="main" data-go="start">Fertig</button></div>`;
    } else if (next === 'map') {
      ui.innerHTML = `<div class="panel map"><header><button class="quiet sq" data-go="start" aria-label="Zurück">${svg('zurueck')}</button><h2>Aufgaben</h2><b>${starTotal()}/${LEVELS.length * 3}</b></header>
        <div class="chapters">${CHAPTERS.map((c, k) => `<section class="chapter"><h3>${c.name}</h3><p>${c.text}</p><div class="levels">${c.levels.map((l, j) => { const i = k * 6 + j; const open = isOpen(i); return `<button class="lv" data-go="level" data-i="${i}" ${open ? '' : 'disabled'} aria-label="Aufgabe ${i + 1}, ${l.n}">${open ? i + 1 : svg('schloss', 18)}${open ? starRow(save.stars[i] || 0, 12) : ''}</button>`; }).join('')}</div></section>`).join('')}</div></div>`;
      if (phase !== 'menu') startDemo();
    } else if (next === 'end') ui.innerHTML = vs ? '' : endHtml();
    else { ui.innerHTML = ''; drawHud(true); }
    layout();
  }

  function endHtml() {
    const o = outcome;
    const again = (label = 'Nochmal') => `<button class="main" data-go="again">${label}</button>`;
    const home = `<button class="quiet" data-go="start">Zum Start</button>`;
    if (level) {
      const last = levelIndex === LEVELS.length - 1;
      return `<div class="panel end">${o.won ? `<h2>${level.n} geschafft</h2>${starRow(o.stars, 50)}<div class="facts"><span>Steine</span><b>${field.placed}</b><span>Zeit</span><b>${clockText(field.time)}</b>${o.stars < 3 && !hinted ? `<span>Drei Sterne</span><b>${starRule()}</b>` : ''}</div>
        <button class="main" data-go="${last ? 'map' : 'level'}" data-i="${levelIndex + 1}">${last ? 'Alle Aufgaben' : 'Nächste Aufgabe'}</button><div class="row"><button class="quiet" data-go="again">${svg('nochmal', 19)}Nochmal</button><button class="quiet" data-go="map">${svg('karte', 19)}Übersicht</button></div>`
        : `<h2>${o.why}</h2><p>${taskText(level)}.</p>${again()}<div class="row">${level.q && undos && history.length ? `<button class="quiet" data-go="undo">${svg('undo', 19)}Stein zurück</button>` : ''}${level.sol ? `<button class="quiet" data-go="tip">${svg('tipp', 19)}Tipp</button>` : ''}<button class="quiet sq" data-go="map" aria-label="Übersicht">${svg('karte', 19)}</button></div>`}</div>`;
    }
    if (mode === 'duell') return `<div class="panel end"><h2>${o.won ? `${RIVALS[save.rival].name} besiegt` : 'Diesmal verloren'}</h2><div class="facts"><span>Reihen geschickt</span><b>${field.attackTotal}</b><span>Reihen geräumt</span><b>${field.lines}</b><span>Zeit</span><b>${clockText(field.time)}</b></div>
      ${o.won && save.rival < RIVALS.length - 1 ? `<button class="main" data-go="next">Gegen ${RIVALS[save.rival + 1].name}</button>` : again('Revanche')}<div class="row">${o.won ? `<button class="quiet" data-go="again">${svg('nochmal', 19)}Nochmal</button>` : ''}${home}</div></div>`;
    if (mode === 'sprint') return `<div class="panel end"><h2>${o.won ? (o.record ? 'Neue Bestzeit' : '40 Reihen geschafft') : 'Oben angestoßen'}</h2><div class="num total">${o.won ? clockText(field.time) : `${field.lines} von 40`}</div><div class="facts"><span>Steine</span><b>${field.placed}</b><span>Steine je Sekunde</span><b>${(field.placed / Math.max(1, field.time)).toFixed(2).replace('.', ',')}</b>${save.sprint ? `<span>Bestzeit</span><b>${clockText(save.sprint)}</b>` : ''}</div>${again()}<div class="row">${home}</div></div>`;
    return `<div class="panel end"><h2>${o.record ? 'Neuer Rekord' : 'Der Turm ist voll'}</h2><div class="num total">${fmt(field.score)}</div><div class="facts"><span>Stufe</span><b>${field.level}</b><span>Reihen</span><b>${field.lines}</b><span>Rekord</span><b>${fmt(save.best)}</b></div>${again()}<div class="row">${home}</div></div>`;
  }

  function say(html, seconds) {
    el.message.innerHTML = html;
    messageTimer = seconds;
  }

  const put = (key, value, fn) => { if (shown[key] !== value) { shown[key] = value; fn(value); } };
  function drawHud(force = false) {
    if (hud.hidden || !field) return;
    if (force) shown = {};
    const stats = [];
    if (mode === 'marathon' || vs) stats.push(['Punkte', fmt(field.score), 'bigger']);
    if (mode === 'sprint' || (level && !level.q)) stats.push(['Zeit', `${Math.floor(field.time / 60)}:${String(Math.floor(field.time % 60)).padStart(2, '0')}`]);
    if (mode === 'sprint') stats.push(['Noch', Math.max(0, 40 - field.lines)]);
    else if (mode === 'marathon' || vs || mode === 'duell') stats.push(['Reihen', field.lines], ['Stufe', field.level]);
    if (level && !level.q) stats.push(['Stufe', field.level]);
    put('stats', stats.map((s) => s.join()).join(';'), () => { el.stats.innerHTML = stats.map(([n, v, c]) => `<div class="${c || ''}"><span>${n}</span><b>${v}</b></div>`).join(''); });
    if (level) {
      const [icon, n, label] = goalInfo();
      const left = level.q ? field.queue.length + (field.active ? 1 : 0) + (field.hold ? 1 : 0) : 0;
      put('goal', `${n}|${left}|${undos}|${history.length > 1}`, () => {
        el.goal.hidden = false;
        el.goal.innerHTML = `${svg(icon, 20)}<em>${n}</em>${label}`;
        el.tools.innerHTML = level.q ? `<button class="tool" data-go="undo" aria-label="Stein zurück" ${undos && history.length > 1 ? '' : 'disabled'}>${svg('undo', 21)}</button><button class="tool" data-go="again" aria-label="Neu anfangen">${svg('nochmal', 21)}</button>` : '';
      });
      if (level.q) put('left', left, () => { el.stats.innerHTML = `<div><span>${left === 1 ? 'Stein' : 'Steine'}</span><b>${left}</b></div>`; });
    } else put('goal', '', () => { el.goal.hidden = true; el.tools.innerHTML = ''; });
    put('hold', field.holdUsed, (v) => { el.hold.setAttribute('aria-disabled', v); });
    const rows = field.pending.reduce((s, e) => s + e.n, 0);
    put('warn', phase === 'playing' ? rows : 0, (v) => { el.warn.hidden = !v; el.warn.innerHTML = `${svg('blitz', 17)}${v} ${v === 1 ? 'Reihe kommt' : 'Reihen kommen'}`; });
    drawRivals();
    // Big words over the field
    if (vs) {
      const m = vs.match;
      let text = '';
      if (!m) text = 'Verbinde …';
      else if (m.phase === 'gather') text = 'Gleich geht es los<small>Warte auf alle Mitspieler</small>';
      else if (phase === 'count') text = String(Math.max(1, Math.ceil(countdown)));
      else if (m.phase === 'done') {
        const won = m.winner === net.selfId;
        const list = [...m.players].sort((a, b) => a.place - b.place);
        text = `${won ? 'Gewonnen!' : `${esc(m.players.find((p) => p.id === m.winner)?.name ?? 'Niemand')} gewinnt`}<small>${list.map((p) => `${p.place}. ${esc(p.name)}`).join('<br>')}${resultTime >= 1 ? `<br>${net.isHost ? (touch ? 'Tippen für eine neue Runde' : 'Klick oder Enter für eine neue Runde') : 'Warte auf eine neue Runde'}` : ''}</small>`;
      } else if (!vs.me()) text = '<small>Du bist in der nächsten Runde dabei</small>';
      else if (phase === 'over') text = `Raus<small>Platz ${vs.me().place || ''}. Schau den anderen zu</small>`;
      put('message', text, (v) => { el.message.innerHTML = v; });
    } else if (phase === 'count') put('count', Math.ceil(countdown / 0.6), (v) => { if (!level || v < 2) { if (!level) el.message.textContent = v; } sound.tone(440, 0.07, 'sine', 0.06); });
  }

  function drawRivals() {
    const list = rivalList();
    const key = list.map((r) => `${r.id}${r.name}`).join('|') + root.className;
    if (shown.rivalKey !== key) {
      shown.rivalKey = key;
      const wide = view.wide;
      const low = root.classList.contains('low');
      const cell = wide && !low ? clamp(Math.floor(((root.clientHeight - 24) / Math.min(3, list.length) - 66) / 20), 4, list.length === 1 ? 11 : 9) : low ? 4 : 3.4;
      el.rivals.style.flexWrap = list.length > 3 && wide ? 'wrap' : '';
      el.rivals.style.maxHeight = wide ? `${root.clientHeight - 24}px` : '';
      el.rivals.innerHTML = list.map((r) => `<div class="rival" data-id="${esc(r.id)}"><canvas width="${cell * COLS * 2}" height="${cell * 20 * 2}" style="width:${cell * COLS}px;height:${cell * 20}px"></canvas><span>${esc(r.name.length > 12 ? `${r.name.slice(0, 11)}…` : r.name)}<small></small></span></div>`).join('');
      list.forEach((r) => { shown[`r${r.id}`] = null; });
    }
    [...el.rivals.children].forEach((node, i) => {
      const r = list[i];
      const text = vs ? r.board?.grid || '' : encodeGrid(r.field.grid);
      const info = r.alive ? `${vs ? r.board?.lines || 0 : r.field.lines} Reihen` : vs && r.place ? `Platz ${r.place}` : 'Raus';
      put(`r${r.id}`, text + info, () => {
        node.classList.toggle('out', !r.alive);
        node.querySelector('small').textContent = info;
        const c = node.querySelector('canvas');
        const g = c.getContext('2d');
        const s = c.width / COLS;
        g.clearRect(0, 0, c.width, c.height);
        for (let k = HIDDEN_ROWS * COLS; k < text.length; k++) {
          if (text[k] === '.') continue;
          g.fillStyle = CANDY['IOTSZJLG'.indexOf(text[k]) + 1];
          g.beginPath();
          g.roundRect((k % COLS) * s + s * 0.05, (Math.floor(k / COLS) - HIDDEN_ROWS) * s + s * 0.05, s * 0.9, s * 0.9, s * 0.22);
          g.fill();
        }
      });
    });
  }

  /* ---- Demo behind the menu ---- */

  function startDemo() {
    phase = 'menu';
    level = null;
    rivals = [];
    field = createField({}, (k, d) => demoEvents?.push([k, d]));
    field.spawn();
    for (let i = 0; i < 9; i++) playOne(field, { noise: 10 });
    view.reset();
    figure.pose('push');
    demoNext = 0.5;
  }
  function demo(dt) {
    if (field.done || field.grid[HIDDEN_ROWS + 6].some(Boolean)) { startDemo(); return; }
    demoNext -= dt;
    if (demoNext > 0) return;
    demoNext = 0.13;
    const a = field.active;
    if (!demoGoal || demoGoal.serial !== field.serial) {
      const m = choose({ grid: field.grid, active: a, hold: null, queue: [], holdUsed: true });
      if (!m) { startDemo(); return; }
      demoGoal = { ...m, serial: field.serial };
    }
    if (a.rot !== demoGoal.rot) field.turn(1);
    else if (a.x !== demoGoal.x && field.shift(Math.sign(demoGoal.x - a.x), true)) { /* one step closer */ }
    else {
      demoEvents = [];
      field.drop();
      for (const [k, d] of demoEvents) {
        if (k === 'drop') view.dropped(d);
        else if (k === 'lock') view.locked(d);
        else if (k === 'clear' && d.n) { view.cleared(d); figure.pose('cheer', 1); }
      }
      demoEvents = null;
      demoNext = 0.45;
    }
  }

  /* ---- Loop ---- */

  function update(dt) {
    if (messageTimer > 0 && (messageTimer -= dt) <= 0 && !vs) el.message.innerHTML = '';
    if (phase === 'over') overTime += dt;
    if (vs) {
      vs.step(dt);
      if (vs.match?.phase === 'done') resultTime += dt;
    }
    if (phase === 'count') {
      const before = Math.ceil(countdown);
      countdown -= dt;
      if (countdown <= 0) {
        phase = 'playing';
        if (!level && !vs) say('Los!', 0.6);
        sound.tone(880, 0.14, 'sine', 0.08);
      } else if (vs && Math.ceil(countdown) < before) sound.tone(440, 0.09, 'sine', 0.07);
    }
    if (phase !== 'playing' || !field) return;
    if (level?.rise && (riseTimer -= dt) <= 0) {
      riseTimer += level.rise;
      field.pending.push({ n: 1, hole: Math.floor(Math.random() * COLS) });
    }
    acc += dt;
    while (acc >= STEP && phase === 'playing') { acc -= STEP; field.step(STEP); }
    if (rivals.length && phase === 'playing') stepRivals(dt);
  }

  // Online the game must keep running in a background tab, so it follows the clock.
  function advance() {
    if (destroyed) return;
    const now = performance.now();
    let dt = lastTime ? Math.min(0.5, (now - lastTime) / 1000) : 0;
    lastTime = now;
    for (; dt > 0; dt -= 0.05) update(Math.min(0.05, dt));
  }
  function startTicker() {
    try {
      tickUrl = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
      ticker = new Worker(tickUrl);
      ticker.onmessage = advance;
    } catch {
      tickTimer = setInterval(advance, 50);
    }
  }

  function frame(dt) {
    if (vs) advance();
    else if (!paused) {
      if (phase === 'menu') demo(dt);
      else update(dt);
    }
    if (outcome && screen === 'play' && overTime > (outcome.won ? 1.3 : 1.1)) { armed = performance.now() + 350; show('end'); }
    if (screen === 'play' || vs) {
      drawHud();
      if (phase === 'playing') {
        const top = field.grid.findIndex((r) => r.some(Boolean));
        const next = top >= 0 && top < HIDDEN_ROWS + 6 ? 'shock' : 'idle';
        if (next !== mood) { mood = next; figure.pose(next); }
        if (field.active) figure.look(0.35 + field.active.x * 0.05, 0.25 - (ROWS - field.active.y) * 0.035);
      }
    }
    if (field) view.draw(field, dt, { ghost: phase !== 'menu' && set.ghost && !level?.blind, dim: phase === 'over' && !outcome?.won && field.dead, preview: phase === 'menu' ? 3 : 5, tip: tips?.[tipStep] && field.active?.type === tips[tipStep].type ? tips[tipStep] : null });
    if (tips?.[tipStep] && field.active && field.active.type !== tips[tipStep].type && !field.holdUsed) put('tipHold', field.serial, () => say('<small>Tausch den Stein mit Halten</small>', 1.6));
    return true;
  }

  /* ---- Controls. Held inputs are kept per source, so one release never cancels another. ---- */

  const held = { left: new Set(), right: new Set(), down: new Set() };
  let shiftSolo = false;
  let gesture = null;
  const active = () => screen === 'play' && phase === 'playing' && !paused;

  function press(dir, source, fromTouch = false) {
    if (held[dir].has(source)) return;
    held[dir].add(source);
    if (dir === 'down') {
      field.soft = true;
      if (active()) field.softPress();
      return;
    }
    if (active()) field.press(dir === 'left' ? -1 : 1, fromTouch);
    else field.dir = dir === 'left' ? -1 : 1; // charged before the start
  }
  function release(source) {
    for (const k of ['left', 'right', 'down']) held[k].delete(source);
    if (!field) return;
    field.soft = held.down.size > 0;
    const still = (field.dir === -1 && held.left.size) || (field.dir === 1 && held.right.size);
    if (!still) field.turnDir(held.left.size ? -1 : held.right.size ? 1 : 0);
  }
  function releaseAll() {
    for (const k of ['left', 'right', 'down']) held[k].clear();
    if (field) { field.dir = 0; field.soft = false; }
    shiftSolo = false;
    gesture = null;
    root.querySelectorAll('.pad.held').forEach((p) => p.classList.remove('held'));
  }
  function act(action) {
    if (!active()) return;
    if (action === 'cw') field.turn(1);
    else if (action === 'ccw') field.turn(-1);
    else if (action === 'hold') field.swap();
    else if (action === 'drop') field.drop();
  }

  function onKeyDown(e) {
    if (e.metaKey || e.altKey || (e.ctrlKey && e.key !== 'Control') || paused) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (screen !== 'play') {
      if (vs) { if ((k === ' ' || k === 'Enter') && !e.repeat && canRematch()) vs.newMatch(); return; }
      if (e.target.matches?.('input')) return;
      if (performance.now() > armed) menuKey(e, ui);
      return;
    }
    // Shift holds the piece only when tapped alone, so portal shortcuts (Shift+F, Shift+M) do not.
    if (k === 'Shift') { if (!e.repeat) shiftSolo = true; return; }
    shiftSolo = false;
    if (e.shiftKey && (k === 'r' || k === 'f' || k === 'm')) return;
    if (vs && phase === 'over') { if ((k === ' ' || k === 'Enter') && !e.repeat && canRematch()) { e.preventDefault(); vs.newMatch(); } return; }
    if (k === 'Backspace') { e.preventDefault(); if (!e.repeat) undo(); return; }
    const action = KEY_ACTIONS[k];
    if (!action) return;
    e.preventDefault();
    if (action === 'left' || action === 'right' || action === 'down') press(action, `k:${e.code}`);
    else if (!e.repeat) act(action);
  }
  function onKeyUp(e) {
    if (e.key === 'Shift' && shiftSolo) act('hold');
    shiftSolo = false;
    release(`k:${e.code}`);
  }

  const local = (e) => { const r = root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function onPointerDown(e) {
    if (e.button > 0 || paused) return;
    const pad = e.target.closest('.pad');
    if (pad) {
      e.preventDefault();
      pad.classList.add('held');
      const id = pad.dataset.pad;
      try { pad.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (id === 'left' || id === 'right' || id === 'down') press(id, `p:${e.pointerId}`, true);
      else act(id);
      return;
    }
    if (e.target.closest('.holdbox')) { e.preventDefault(); act('hold'); return; }
    if (e.target.closest('button, .panel')) return;
    if (vs && canRematch()) { vs.newMatch(); return; }
    if (!active() || gesture) return;
    e.preventDefault();
    const pt = local(e);
    gesture = { id: e.pointerId, serial: field.serial, x0: pt.x, y0: pt.y, ax: pt.x, ay: pt.y, axis: null, t0: e.timeStamp, trail: [{ ...pt, t: e.timeStamp }] };
    try { root.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  }
  // Drag: sideways shifts column by column, downwards sinks row by row.
  function trackGesture(e) {
    const pt = local(e);
    const g = gesture;
    g.trail.push({ ...pt, t: e.timeStamp });
    // Keep the last sample from before the 100 ms window, so sparse events still give a velocity.
    while (g.trail.length > 2 && e.timeStamp - g.trail[1].t > 100) g.trail.shift();
    if (g.serial !== field.serial || !active()) return;
    const step = Math.max(view.frame().cell, 22);
    const dx = pt.x - g.ax;
    const dy = pt.y - g.ay;
    if (!g.axis) {
      if (Math.hypot(dx, dy) < 12) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    } else if (g.axis === 'x' && Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx) * 1.5) g.axis = 'y';
    else if (g.axis === 'y' && Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.5) g.axis = 'x';
    if (g.axis === 'x') {
      const n = Math.trunc(dx / step);
      if (n) {
        for (let i = 0; i < Math.abs(n); i++) field.shift(Math.sign(n));
        g.ax += n * step;
        g.ay = pt.y;
      }
    } else {
      const n = Math.trunc(dy / step);
      if (n > 0) {
        for (let i = 0; i < n; i++) field.step1(true);
        g.ay += n * step;
        g.ax = pt.x;
      }
    }
  }
  function onPointerMove(e) { if (gesture && e.pointerId === gesture.id) trackGesture(e); }
  function onPointerUp(e) {
    e.target.closest?.('.pad')?.classList.remove('held');
    release(`p:${e.pointerId}`);
    if (!gesture || e.pointerId !== gesture.id) return;
    if (e.type === 'pointercancel') { gesture = null; return; }
    trackGesture(e);
    const g = gesture;
    gesture = null;
    if (g.serial !== field.serial) return;
    const pt = local(e);
    const first = g.trail[0];
    const fdx = pt.x - first.x;
    const fdy = pt.y - first.y;
    const speed = Math.abs(fdy) / Math.max(16, e.timeStamp - first.t); // px per ms
    const flick = speed > 0.6 && Math.abs(fdy) > 30 && Math.abs(fdy) > Math.abs(fdx) * 1.4;
    if (flick && fdy > 0) act('drop');
    else if (flick && pt.y - g.y0 < -40) act('hold');
    else if (!g.axis && e.timeStamp - g.t0 < 400) act('cw');
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled || b.dataset.pad || b.classList.contains('holdbox')) return;
    const d = b.dataset;
    sound.click();
    const again = (q) => { write(); show(screen); ui.querySelector(q)?.focus({ preventScroll: true }); };
    if (d.mode) { mode = save.mode = d.mode; again(`[data-mode="${mode}"]`); return; }
    if (d.level) { save.level = Number(d.level); again(`[data-level="${d.level}"]`); return; }
    if (d.rival) { save.rival = Number(d.rival); again(`[data-rival="${d.rival}"]`); return; }
    if (d.flag) { set[d.flag] = !set[d.flag]; again(`[data-flag="${d.flag}"]`); return; }
    b.blur();
    if (d.go === 'level') startLevel(Number(d.i));
    else if (d.go === 'again') { if (level) startLevel(levelIndex); else startMode(mode, save.rival); }
    else if (d.go === 'next') startMode('duell', save.rival + 1);
    else if (d.go === 'undo') undo();
    else if (d.go === 'tip') startLevel(levelIndex, true);
    else if (d.go === 'start' || d.go === 'map' || d.go === 'settings') { if (level) mode = save.mode = 'aufgaben'; show(d.go); }
    else if (d.go) startMode(d.go, save.rival);
  }
  function onInput(e) {
    const k = e.target.dataset.set;
    if (!k) return;
    set[k] = Number(e.target.value);
    ui.querySelector(`[data-out="${k}"]`).textContent = `${set[k]} ms`;
    write();
  }
  const noMenu = (e) => e.preventDefault();
  const onVisibility = () => { if (document.hidden) releaseAll(); };

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', onPointerUp);
  root.addEventListener('pointercancel', onPointerUp);
  root.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', onVisibility);
  const observer = new ResizeObserver(layout);
  observer.observe(root);

  if (net) {
    fresh({ versus: true, byTime: VS_LEVEL_SEC });
    phase = 'wait';
    vs = createVersus(net, { onMatch, onPhase, onGarbage, snapshot });
    if (screen !== 'play') show('play');
    vs.newMatch();
    startTicker();
  } else show('start');
  if (!net) startDemo();
  view.stage.onFrame(frame);

  return {
    restart() {
      if (vs) { vs.newMatch(); return; } // only does something for the host
      if (screen !== 'play' && screen !== 'end') return;
      if (level) startLevel(levelIndex);
      else startMode(mode, save.rival);
    },
    setPaused(v) {
      if (vs) return; // a match cannot be paused
      paused = Boolean(v);
      releaseAll();
      view.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      timers.forEach(clearTimeout);
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      ticker?.terminate();
      clearInterval(tickTimer);
      if (tickUrl) URL.revokeObjectURL(tickUrl);
      vs?.destroy();
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get s() { return { screen, phase, mode, field, level, outcome, rivals, tips, tipStep, vs, undos }; }, startMode, startLevel, show, undo, playOne: (style = {}) => playOne(field, style), view, save },
  };
}
