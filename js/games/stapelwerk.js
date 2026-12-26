// Drop Stack: screens, controls, sound, tasks, duels and the online match. Rules: stapelwerk/sim.js, online protocol:
// stapelwerk/versus.js, opponents: stapelwerk/bot.js, tasks: stapelwerk/levels.js, picture and layout: stapelwerk/view.js.
import { createField, decodeGrid, encodeGrid, parseField, seededRandom, whole, BAG, COLS, HIDDEN_ROWS, STAR, PIECES } from './stapelwerk/sim.js';
import { createVersus, validGarbage, VS_COUNT_SEC, VS_LEVEL_SEC } from './stapelwerk/versus.js';
import { choose, playOne, RIVALS } from './stapelwerk/bot.js';
import { CHAPTERS, LEVELS } from './stapelwerk/levels.js';
import { arrange, createView, PIGMENT } from './stapelwerk/view.js';
import { CSS, calm, clamp, esc, fmt, loadSave, marks, menuKey, svg } from './stapelwerk/ui.js';

const STEP = 1 / 120;
const START_LEVELS = [1, 5, 10, 15];
const KEY_ACTIONS = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowDown: 'down', s: 'down',
  ArrowUp: 'cw', x: 'cw', w: 'cw', z: 'ccw', y: 'ccw', Control: 'ccw', c: 'hold', ' ': 'drop',
};
const PADS = [['left', 'left', 'Links'], ['right', 'right', 'Rechts'], ['hold', '', 'Halten'], ['ccw', 'ccw', 'Links herum drehen'], ['cw', 'cw', 'Rechts herum drehen'], ['down', 'down', 'Soft-Drop'], ['drop', 'drop', 'Hard-Drop']];
const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(t < 600 ? 1 : 0).padStart(t < 600 ? 4 : 2, '0').replace('.', ',')}`;

export function mountStapelwerk(container, { onScore = () => {}, sound, net }) {
  const { data: save, write } = loadSave('spielzone_stapelwerk_v1', {
    level: 1, best: 0, sprint: 0, stars: {}, beaten: 0, rival: 0, set: {},
  });
  const set = { das: 135, arr: 28, soft: 36, ghost: true, pads: true, ...save.set };
  save.set = set;
  if (!START_LEVELS.includes(save.level)) save.level = 1;
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  const root = document.createElement('div');
  root.className = 'ds';
  root.innerHTML = `<style>${CSS}</style><div class="ds-stage"></div>
    <div class="ds-hud" hidden>
      <span class="ds-cap hold">Halten</span><span class="ds-cap next">Nächste</span><button class="ds-holdbox" tabindex="-1" aria-label="Stein halten"></button>
      <div class="ds-stats"></div><div class="ds-goal" hidden></div><div class="ds-tools"></div><div class="ds-rivals"></div>
      <div class="ds-say" aria-live="polite"><div></div></div>
      <div class="ds-pads">${PADS.map(([id, icon, label]) => `<button class="ds-pad ${id}" data-pad="${id}" tabindex="-1" aria-label="${label}">${icon ? svg(icon, 28) : label}</button>`).join('')}</div>
    </div><div class="ds-ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.ds-hud');
  const ui = $('.ds-ui');
  const el = { hold: $('.ds-holdbox'), capHold: $('.ds-cap.hold'), capNext: $('.ds-cap.next'), stats: $('.ds-stats'), goal: $('.ds-goal'), tools: $('.ds-tools'), rivals: $('.ds-rivals'), say: $('.ds-say'), message: $('.ds-say>div'), pads: $('.ds-pads') };
  const view = createView($('.ds-stage'));
  let L = null;

  let screen = 'start'; // start | map | settings | play | end
  let mode = net ? 'online' : 'marathon';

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
  let raf = 0;
  let frameAt = 0;

  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms); timers.add(t); };
  const tune = () => ({ das: set.das / 1000, arr: set.arr / 1000, soft: set.soft / 1000 });

  /* ---- Layout ---- */

  const padsOn = () => touch && set.pads;
  const inPlay = () => screen === 'play' || (screen === 'end' && Boolean(vs));
  function layout() {
    if (destroyed || !root.clientWidth) return;
    const w = root.clientWidth;
    const h = root.clientHeight;
    const playing = inPlay();
    root.classList.toggle('wide', w > h * 0.95);
    root.classList.toggle('up', w <= h * 0.95);
    root.classList.toggle('low', w > h * 0.95 && h < 500);
    const panel = ui.querySelector('.ds-panel');
    // Beside the end card the finished field stays where it was, if there is room.
    L = arrange(w, h, playing || (screen === 'end' && w >= 1200 && !rivals.length) ? { pads: padsOn(), rivals: rivalList().length, goal: Boolean(level) } : { menu: { w: panel?.offsetWidth || 0, h: panel?.offsetHeight || 0 } });
    view.setLayout(L);
    el.pads.hidden = !padsOn() || screen !== 'play';
    if (playing) place();
  }
  const at = (node, css) => Object.assign(node.style, Object.fromEntries(Object.entries(css).map(([k, v]) => [k, typeof v === 'number' ? `${v}px` : v])));
  function place() {
    const f = view.frame();
    const { hold, next, stats, wide, low } = L;
    at(el.hold, { left: hold.x, top: hold.y, width: hold.w, height: Math.max(44, hold.h + (wide ? next.head : 0)) });
    if (wide) {
      at(el.capHold, { left: 'auto', right: root.clientWidth - hold.x - hold.w, top: hold.y - 2 });
      at(el.capNext, { left: next.x, top: next.y - 2 });
      at(el.stats, { left: 'auto', right: root.clientWidth - stats.x - stats.w, top: stats.y, width: 'auto', maxWidth: 'none' });
    } else {
      at(el.capHold, { right: 'auto', left: hold.x, top: hold.y - 15 });
      at(el.capNext, { left: next.x + 6, top: next.y - 15 });
      at(el.stats, { right: 'auto', left: stats.x, top: stats.y, width: stats.w, maxWidth: stats.w });
    }
    at(el.say, { left: (f.l + f.r) / 2, top: f.t + (f.b - f.t) * 0.3 });
    if (L.rivals) at(el.rivals, { left: L.rivals.x, top: L.rivals.y, width: wide ? 'auto' : L.rivals.w, height: L.rivals.h });
    if (level) {
      if (wide) {
        at(el.goal, { left: 'auto', right: root.clientWidth - f.l + (low ? 8 : 22), top: 'auto', bottom: root.clientHeight - f.b + (padsOn() && low ? 236 : 0) });
        at(el.tools, { left: next.x - 6, right: 'auto', top: 'auto', bottom: root.clientHeight - f.b - 4 });
        if (low) at(el.goal, { bottom: 'auto', right: 'auto', left: `calc(${padsOn() ? 10 : 8}px + env(safe-area-inset-left, 0px))`, top: 8 });
        if (low) at(el.tools, { left: 'auto', right: 'calc(8px + env(safe-area-inset-right, 0px))', top: 4, bottom: 'auto' });
      } else {
        at(el.goal, { left: 16, right: 'auto', top: 14, bottom: 'auto' });
        at(el.tools, { left: 'auto', right: 8, top: 4, bottom: 'auto' });
      }
    }
  }

  /** Short line about the last clear: beside the field if there is room, else over its upper part. */
  function callout(title, sub) {
    hud.querySelector('.ds-call')?.remove();
    const d = document.createElement('div');
    d.className = 'ds-call';
    d.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
    const f = view.frame();
    if (L.wide && !L.low) at(d, { right: root.clientWidth - L.hold.x - L.hold.w, top: f.t + (f.b - f.t) * 0.62 });
    else { d.classList.add('mid'); at(d, { left: (f.l + f.r) / 2, top: f.t + (f.b - f.t) * 0.16 }); }
    hud.appendChild(d);
    later(1300, () => d.remove());
  }

  /* ---- Sound: dry and low, clears are a short chord that rises with the combo ---- */

  const chord = (root0, list, v, d) => list.forEach((s, i) => { sound.tone(root0 * 2 ** (s / 12), d, 'triangle', v / (1 + i * 0.35)); });
  function hear(kind, data) {
    if (kind === 'move') sound.tone(210, 0.018, 'triangle', 0.045, 170);
    else if (kind === 'turn') sound.tone(300, 0.028, 'triangle', 0.05, 360);
    else if (kind === 'hold') { sound.noise(0.04, 0.04, 1500); sound.tone(260, 0.05, 'triangle', 0.045, 190); }
    else if (kind === 'drop') { sound.tone(105, 0.1, 'sine', 0.2, 46); sound.noise(0.03, 0.06, 480); }
    else if (kind === 'clear') {
      if (!data.n) { sound.tone(140, 0.045, 'triangle', 0.08, 95); if (data.spin) chord(330, [0, 7], 0.05, 0.16); return; }
      const base = 147 * 2 ** (Math.min(12, data.combo) / 12);
      sound.noise(0.16, 0.05, 2600);
      chord(base, [[0, 12], [0, 7, 12], [0, 4, 7, 12], [0, 7, 12, 16, 19]][data.n - 1], 0.09, 0.2 + data.n * 0.07);
      later(170, () => { sound.tone(78, 0.13, 'sine', 0.17, 42); });
      if (data.n === 4 || data.spin || data.empty) later(90, () => chord(base * 2, [0, 7, 12], 0.05, 0.4));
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
    else if (kind === 'garbage') { view.garbage(data); sound.tone(70, 0.2, 'square', 0.06, 48); }
    else if (kind === 'attack') sendAttack(data);
    else if (kind === 'spawn') {
      if (level?.q) history.push(structuredClone(pickState()));
      if (vs) { if (reportNext) vs.report(); else vs.changed(); reportNext = false; }
    } else if (kind === 'empty') { if (!outcome) finish(false, 'Keine Steine mehr'); }
    else if (kind === 'over') onTopOut();
  }

  function onClear(e) {
    if (e.n) view.cleared(e);
    if (vs) reportNext = e.n > 0;
    if (e.spin === 2 && e.n >= (level?.goal.min || 1)) goodSpins++;
    const size = ['', 'Single', 'Double', 'Triple', 'Quad'][e.n];
    const words = [];
    if (e.empty) words.push('Feld leer');
    else if (e.spin) words.push(`${e.spin === 1 ? 'Mini-' : ''}Spin ${size}`.trim());
    else if (e.n > 1) words.push(size);
    const sub = [];
    if (e.b2b) sub.push('Back-to-back');
    if (e.combo > 0) sub.push(`Combo ${e.combo}`);
    if (e.blocked) sub.push(`${e.blocked} geblockt`);
    if (e.levelUp) sub.push(`Level ${field.level}`);
    if (words.length || sub.length) callout(words[0] || sub.shift(), sub.join('<br>'));
    if (mode === 'sprint' && field.lines >= 40) finish(true);
    if (level && goalMet()) finish(true);
  }

  function onTopOut() {
    if (vs) {
      phase = 'over';
      releaseAll();
      sound.gameover();
      vs.report();
      drawHud();
      return;
    }
    finish(false, 'Game over');
  }

  /* ---- Tasks ---- */

  const starsLeft = () => field.grid.reduce((s, row) => s + row.filter((v) => v & STAR).length, 0);
  const cellsLeft = () => field.grid.reduce((s, row) => s + row.filter(Boolean).length, 0);
  function goalInfo() {
    const g = level.goal;
    if (g.star) return [starsLeft(), starsLeft() === 1 ? 'Ziel übrig' : 'Ziele übrig'];
    if (g.empty) return [cellsLeft(), 'Blöcke übrig'];
    if (g.quad) return [Math.max(0, g.quad - field.quads), g.quad - field.quads === 1 ? 'Quad' : 'Quads'];
    if (g.combo) return [`${Math.max(0, field.combo)}/${g.combo}`, 'Combo'];
    if (g.spin) return [Math.max(0, g.spin - goodSpins), 'Spin Double'];
    return [Math.max(0, g.lines - field.lines), 'Reihen'];
  }
  const goalMet = () => {
    const g = level.goal;
    return g.star ? !starsLeft() : g.empty ? !cellsLeft() : g.quad ? field.quads >= g.quad : g.combo ? field.bestCombo >= g.combo : g.spin ? goodSpins >= g.spin : field.lines >= g.lines;
  };
  const taskText = (l) => {
    const g = l.goal;
    if (g.star) return 'Räum alle markierten Blöcke ab';
    if (g.empty) return 'Räum das ganze Feld leer';
    if (g.quad) return g.quad === 1 ? 'Räum vier Reihen auf einmal' : 'Räum zweimal vier Reihen auf einmal';
    if (g.combo) return `Räum mit ${g.combo + 1} Steinen nacheinander Reihen ab`;
    if (g.spin) return 'Dreh das T unter den Überhang und räum zwei Reihen';
    return `Räum ${g.lines} Reihen${l.rise ? ', von unten kommen Müllreihen' : ''}${l.blind ? ', ohne Geistblock' : ''}`;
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
    view.reset();
    sound.card();
    if (screen !== 'play') show('play');
    say('', 0);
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
    hud.querySelector('.ds-call')?.remove();
    el.message.innerHTML = '';
    messageTimer = 0;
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
    shown = {};
    view.reset();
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
      if (!touch) say('<small>Pfeile schieben und drehen<br>Leertaste ist Hard-Drop, C hält</small>', 2.6);
    } else if (next === 'sprint') {
      fresh({});
      begin(1.8);
    } else if (next === 'duell') {
      save.rival = option;
      write();
      fresh({ versus: true, byTime: VS_LEVEL_SEC });
      const r = RIVALS[option];
      const names = r.team || [r.name];
      rivals = names.map((name, i) => ({ name, style: r, alive: true, sent: 0, next: 0.6 + i * 0.3, field: createField({ versus: true, byTime: VS_LEVEL_SEC }) }));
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
    say(`${esc(level.n)}<small>${withTip ? 'Setz die Steine in den hellen Rahmen. Mit Tipp gibt es nur eine Marke' : taskText(level)}</small>`, 2.8);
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
     
      later(220, () => chord(196, [0, 7, 12, 16], 0.08, 0.5));
    } else { sound.gameover(); }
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
        callout(`${esc(r.name)} ist raus`);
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
    d.className = `ds-shot${mine ? ' mine' : ''}`;
    d.textContent = n;
    hud.appendChild(d);
    const mx = (x0 + x1) / 2;
    const my = Math.min(y0, y1) - 40;
    const run = d.animate([
      { transform: `translate(${x0}px,${y0}px) scale(.4)` },
      { transform: `translate(${mx}px,${my}px) scale(${1 + Math.min(1, n * 0.1)})`, offset: 0.5 },
      { transform: `translate(${x1}px,${y1}px) scale(.8)` },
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
      if (match.winner === net.selfId) { sound.powerup(); }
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

  const starTotal = () => LEVELS.reduce((s, _, i) => s + (save.stars[i] || 0), 0);
  const nextLevel = () => { const i = LEVELS.findIndex((_, k) => !save.stars[k]); return i < 0 ? 0 : i; };
  // Every chapter is open from its first task, inside a chapter one step ahead.
  const isOpen = (i) => i % 6 === 0 || Boolean(save.stars[i]) || Boolean(save.stars[i - 1]);

  function startHtml() {
    const next = nextLevel();
    const modes = [
      ['marathon', 'Marathon', save.best ? fmt(save.best) : ''],
      ['sprint', '40 Reihen', save.sprint ? clockText(save.sprint) : ''],
      ['duell', 'Duell', `${Math.min(save.beaten, RIVALS.length)} von ${RIVALS.length} besiegt`],
      ['aufgaben', 'Aufgaben', `${LEVELS.filter((_, i) => save.stars[i]).length} von ${LEVELS.length}`],
    ];
    const extra = {
      marathon: `<div class="ds-seg" role="group" aria-label="Startlevel"><span>Startlevel</span>${START_LEVELS.map((n) => `<button data-level="${n}" aria-pressed="${save.level === n}">${n}</button>`).join('')}</div>`,
      duell: `<div class="ds-foes" role="group" aria-label="Gegner">${RIVALS.map((r, i) => `<button data-rival="${i}" aria-pressed="${save.rival === i}" ${i <= save.beaten ? '' : `disabled aria-label="${r.name}, gesperrt"`}>${i <= save.beaten ? r.name : svg('lock', 18)}</button>`).join('')}</div>`,
      aufgaben: `<button class="ds-quiet" data-go="map">${svg('grid', 19)}Alle Aufgaben</button>`,
    }[mode] || '';
    const label = mode === 'aufgaben' ? `Aufgabe ${next + 1} spielen` : mode === 'duell' ? `Gegen ${RIVALS[save.rival].name}` : 'Spielen';
    return `<div class="ds-panel start"><h1>Drop Stack</h1><button class="ds-main" ${mode === 'aufgaben' ? `data-go="level" data-i="${next}"` : `data-go="${mode}"`}>${label}</button>
      <div class="ds-modes" role="group" aria-label="Modus">${modes.map(([k, n, t]) => `<button data-mode="${k}" aria-pressed="${mode === k}"><b>${n}</b><small>${t}</small></button>`).join('')}</div>
      ${extra}<div class="ds-row"><button class="ds-quiet" data-go="settings">${svg('tune', 19)}Steuerung</button></div></div>`;
  }
  function settingsHtml() {
    const range = (k, label, note, min, max, step) => `<label><span>${label}</span><b data-out="${k}">${set[k]} ms</b><small>${note}</small><input type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${set[k]}" aria-label="${label}"></label>`;
    return `<div class="ds-panel full ds-sets"><header><button class="ds-quiet sq" data-go="start" aria-label="Zurück">${svg('back')}</button><h2>Steuerung</h2></header>
      <div class="ds-scroll">${range('das', 'Verzögerung (DAS)', 'So lange halten, bis der Stein durchläuft', 60, 260, 5)}${range('arr', 'Wiederholrate (ARR)', 'Abstand je Feld, 0 springt sofort an den Rand', 0, 80, 4)}${range('soft', 'Soft-Drop', 'Zeit je Reihe', 8, 80, 4)}
      <div class="ds-row"><button class="ds-quiet" data-flag="ghost" aria-pressed="${set.ghost}">Geistblock ${set.ghost ? 'an' : 'aus'}</button>${touch ? `<button class="ds-quiet" data-flag="pads" aria-pressed="${set.pads}">Tasten ${set.pads ? 'an' : 'aus'}</button>` : ''}</div>
      <p>${touch ? 'Wischen: seitlich schieben, nach unten ziehen für Soft-Drop, schnell nach unten für Hard-Drop, nach oben halten. Tippen dreht.' : 'Pfeile schieben und drehen, Y dreht links herum, Leertaste ist Hard-Drop, C oder Shift hält.'}</p></div>
      <button class="ds-main" data-go="start">Fertig</button></div>`;
  }
  const mapHtml = () => `<div class="ds-panel full"><header><button class="ds-quiet sq" data-go="start" aria-label="Zurück">${svg('back')}</button><h2>Aufgaben</h2><b class="num">${starTotal()}/${LEVELS.length * 3}</b></header>
      <div class="ds-scroll">${CHAPTERS.map((c, k) => `<section class="ds-chapter"><h3>${c.name}</h3><p>${c.text}</p><div class="ds-levels">${c.levels.map((l, j) => { const i = k * 6 + j; const open = isOpen(i); return `<button data-go="level" data-i="${i}" ${open ? '' : 'disabled'} aria-label="Aufgabe ${i + 1}, ${l.n}${open ? '' : ', gesperrt'}">${open ? i + 1 : svg('lock', 18)}${open ? marks(save.stars[i] || 0, 11) : ''}</button>`; }).join('')}</div></section>`).join('')}</div></div>`;

  function show(next) {
    screen = next;
    hud.hidden = !inPlay();
    if (next !== 'play') hud.querySelector('.ds-call')?.remove();
    if (next === 'start') ui.innerHTML = startHtml();
    else if (next === 'settings') ui.innerHTML = settingsHtml();
    else if (next === 'map') ui.innerHTML = mapHtml();
    else if (next === 'end') ui.innerHTML = vs ? '' : endHtml();
    else { ui.innerHTML = ''; drawHud(true); }
    if ((next === 'start' || next === 'map') && phase !== 'menu') startDemo();
    layout();
    if (next === 'play') drawHud(true);
  }

  function endHtml() {
    const o = outcome;
    const facts = (list) => `<div class="ds-facts">${list.map(([n, v]) => `<span>${n}</span><b>${v}</b>`).join('')}</div>`;
    const again = (label = 'Nochmal') => `<button class="ds-main" data-go="again">${label}</button>`;
    const home = '<button class="ds-quiet" data-go="start">Menü</button>';
    const wrap = (html) => `<div class="ds-panel end">${html}</div>`;
    if (level) {
      const last = levelIndex === LEVELS.length - 1;
      if (o.won) {
        return wrap(`<h2>${level.n} geschafft</h2>${marks(o.stars, 34)}${facts([['Steine', field.placed], ['Zeit', clockText(field.time)], ...(o.stars < 3 && !hinted ? [['Volle Wertung', starRule()]] : [])])}
        <button class="ds-main" data-go="${last ? 'map' : 'level'}" data-i="${levelIndex + 1}">${last ? 'Alle Aufgaben' : 'Nächste Aufgabe'}</button><div class="ds-row"><button class="ds-quiet" data-go="again">${svg('again', 19)}Nochmal</button><button class="ds-quiet" data-go="map">${svg('grid', 19)}Übersicht</button></div>`);
      }
      return wrap(`<h2>${o.why}</h2><p>${taskText(level)}.</p>${again()}<div class="ds-row">${level.q && undos && history.length ? `<button class="ds-quiet" data-go="undo">${svg('undo', 19)}Stein zurück</button>` : ''}${level.sol ? `<button class="ds-quiet" data-go="tip">${svg('tip', 19)}Tipp</button>` : ''}<button class="ds-quiet" data-go="map">${svg('grid', 19)}Übersicht</button></div>`);
    }
    if (mode === 'duell') {
      const more = o.won && save.rival < RIVALS.length - 1;
      return wrap(`<h2>${o.won ? `Sieg gegen ${RIVALS[save.rival].name}` : 'Verloren'}</h2>${facts([['Reihen geschickt', field.attackTotal], ['Reihen geräumt', field.lines], ['Zeit', clockText(field.time)]])}
      ${more ? `<button class="ds-main" data-go="next">Gegen ${RIVALS[save.rival + 1].name}</button>` : again('Revanche')}<div class="ds-row">${more ? `<button class="ds-quiet" data-go="again">${svg('again', 19)}Nochmal</button>` : ''}${home}</div>`);
    }
    if (mode === 'sprint') return wrap(`<h2>${o.won ? (o.record ? 'Neue Bestzeit' : '40 Reihen') : 'Game over'}</h2><div class="num ds-total">${o.won ? clockText(field.time) : `${field.lines}/40`}</div>${facts([['Steine', field.placed], ['Steine pro Sekunde', (field.placed / Math.max(1, field.time)).toFixed(2).replace('.', ',')], ...(save.sprint ? [['Bestzeit', clockText(save.sprint)]] : [])])}${again()}<div class="ds-row">${home}</div>`);
    return wrap(`<h2>${o.record ? 'Neuer Highscore' : 'Game over'}</h2><div class="num ds-total">${fmt(field.score)}</div>${facts([['Level', field.level], ['Reihen', field.lines], ['Quads', field.quads], ['Beste Combo', Math.max(0, field.bestCombo)], ['Highscore', fmt(save.best)]])}${again()}<div class="ds-row">${home}</div>`);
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
    const clock = `${Math.floor(field.time / 60)}:${String(Math.floor(field.time % 60)).padStart(2, '0')}`;
    if (level?.q) { const left = field.queue.length + (field.active ? 1 : 0) + (field.hold ? 1 : 0); stats.push([left === 1 ? 'Stein' : 'Steine', left]); }
    else if (level) stats.push(['Zeit', clock], ['Level', field.level]);
    else if (mode === 'sprint') stats.push(['Zeit', clock, 'big'], ['Noch', Math.max(0, 40 - field.lines)]);
    else stats.push(...(mode === 'duell' ? [] : [['Punkte', fmt(field.score), 'big']]), ['Level', field.level], ['Reihen', field.lines]);
    put('stats', stats.map((s) => s.join()).join(';'), () => { el.stats.innerHTML = stats.map(([n, v, c]) => `<div class="${c || ''}"><span>${n}</span><b>${v}</b></div>`).join(''); });
    if (level) {
      const [n, label] = goalInfo();
      put('goal', `${n}|${undos}|${history.length > 1}`, () => {
        el.goal.hidden = false;
        el.goal.innerHTML = `<b class="num">${n}</b>${label}`;
        el.tools.innerHTML = level.q ? `<button data-go="undo" aria-label="Stein zurück, noch ${undos}" ${undos && history.length > 1 ? '' : 'disabled'}>${svg('undo', 22)}</button><button data-go="again" aria-label="Neu starten">${svg('again', 22)}</button>` : '';
      });
    } else put('goal', '', () => { el.goal.hidden = true; el.tools.innerHTML = ''; });
    put('hold', field.holdUsed, (v) => { el.hold.setAttribute('aria-disabled', v); });
    drawRivals();
    if (vs) {
      const m = vs.match;
      let text = '';
      if (!m) text = '<small>Verbinde …</small>';
      else if (m.phase === 'gather') text = '<small>Warte auf alle Mitspieler</small>';
      else if (phase === 'count') text = `<span class="count num">${Math.max(1, Math.ceil(countdown))}</span>`;
      else if (m.phase === 'done') {
        const won = m.winner === net.selfId;
        const list = [...m.players].sort((a, b) => a.place - b.place);
        text = `${won ? 'Sieg' : `${esc(m.players.find((p) => p.id === m.winner)?.name ?? 'Niemand')} gewinnt`}<small>${list.map((p) => `${p.place}. ${esc(p.name)}`).join('<br>')}${resultTime >= 1 ? `<br><br>${net.isHost ? (touch ? 'Tippen für die nächste Runde' : 'Enter für die nächste Runde') : 'Warte auf die nächste Runde'}` : ''}</small>`;
      } else if (!vs.me()) text = '<small>In der nächsten Runde bist du dabei</small>';
      else if (phase === 'over') text = `Raus<small>${vs.me().place ? `Platz ${vs.me().place}. ` : ''}Die anderen spielen noch</small>`;
      put('message', text, (v) => { el.message.innerHTML = v; el.message.style.background = v.includes('count') ? 'none' : ''; });
    } else if (phase === 'count') put('count', Math.ceil(countdown / 0.6), (v) => { if (!level) { el.message.style.background = 'none'; el.message.innerHTML = `<span class="count num">${v}</span>`; } sound.tone(220, 0.07, 'triangle', 0.08); });
    else el.message.style.background = '';
  }

  function drawRivals() {
    const list = rivalList();
    if (!L?.rivals) { if (el.rivals.childElementCount) el.rivals.replaceChildren(); return; }
    const cell = L.mini;
    const key = `${list.map((r) => `${r.id}${r.name}`).join('|')}${cell}${L.wide}`;
    if (shown.rivalKey !== key) {
      shown.rivalKey = key;
      const k = Math.min(3, window.devicePixelRatio || 1);
      el.rivals.innerHTML = list.map((r) => `<div class="ds-rival" data-id="${esc(r.id)}"><canvas width="${Math.round(cell * k) * COLS}" height="${Math.round(cell * k) * 20}" style="width:${cell * COLS}px;height:${cell * 20}px"></canvas><p><span>${esc(r.name.length > 10 ? `${r.name.slice(0, 9)}…` : r.name)}</span><small></small></p></div>`).join('');
      list.forEach((r) => { shown[`r${r.id}`] = null; });
    }
    [...el.rivals.children].forEach((node, i) => {
      const r = list[i];
      const text = vs ? r.board?.grid || '' : encodeGrid(r.field.grid);
      const info = r.alive ? `${vs ? r.board?.lines || 0 : r.field.lines}` : vs && r.place ? `Platz ${r.place}` : 'Raus';
      put(`r${r.id}`, `${text}${info}`, () => {
        node.classList.toggle('out', !r.alive);
        node.querySelector('small').textContent = info;
        const c = node.querySelector('canvas');
        const g = c.getContext('2d');
        const s = c.width / COLS;
        const gap = s > 7 ? 1 : 0;
        g.clearRect(0, 0, c.width, c.height);
        for (let k = HIDDEN_ROWS * COLS; k < text.length; k++) {
          if (text[k] === '.') continue;
          g.fillStyle = PIGMENT['IOTSZJLG'.indexOf(text[k]) + 1];
          g.fillRect((k % COLS) * s, (Math.floor(k / COLS) - HIDDEN_ROWS) * s, s - gap, s - gap);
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
        else if (k === 'clear' && d.n) { view.cleared(d); }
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
        if (!level && !vs) say('', 0);
        sound.tone(440, 0.14, 'triangle', 0.09);
      } else if (vs && Math.ceil(countdown) < before) sound.tone(220, 0.07, 'triangle', 0.08);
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

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (frameAt || now)) / 1000);
    frameAt = now;
    if (vs) advance();
    else if (paused) { view.draw(field, 0, { menu: !inPlay(), ghost: set.ghost && !level?.blind }); return; }
    else if (phase === 'menu') demo(dt);
    else update(dt);
    if (outcome && screen === 'play' && overTime > (outcome.won ? 0.8 : 1)) { armed = performance.now() + 350; show('end'); }
    if (screen === 'play' || vs) drawHud();
    const tip = tips?.[tipStep];
    if (tip && field.active && field.active.type !== tip.type && !field.holdUsed) put('tipHold', field.serial, () => say('<small>Tausch den Stein mit Halten</small>', 1.6));
    view.draw(field, dt, { menu: !inPlay(), ghost: phase !== 'menu' && set.ghost && !level?.blind, dim: (phase === 'over' && field.dead), count: 5, tip: tip && field.active?.type === tip.type ? tip : null });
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
    root.querySelectorAll('.ds-pad.held').forEach((p) => p.classList.remove('held'));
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
    const pad = e.target.closest('.ds-pad');
    if (pad) {
      e.preventDefault();
      pad.classList.add('held');
      const id = pad.dataset.pad;
      try { pad.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (id === 'left' || id === 'right' || id === 'down') press(id, `p:${e.pointerId}`, true);
      else act(id);
      return;
    }
    if (e.target.closest('.ds-holdbox')) { e.preventDefault(); act('hold'); return; }
    if (e.target.closest('button, .ds-panel')) return;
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
    e.target.closest?.('.ds-pad')?.classList.remove('held');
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
    if (!b || b.disabled || b.dataset.pad || b.classList.contains('ds-holdbox')) return;
    const d = b.dataset;
    sound.click();
    const again = (q) => { write(); show(screen); ui.querySelector(q)?.focus({ preventScroll: true }); };
    if (d.mode) { mode = d.mode; again(`[data-mode="${mode}"]`); return; }
    if (d.level) { save.level = Number(d.level); again(`[data-level="${d.level}"]`); return; }
    if (d.rival) { save.rival = Number(d.rival); again(`[data-rival="${d.rival}"]`); return; }
    if (d.flag) { set[d.flag] = !set[d.flag]; again(`[data-flag="${d.flag}"]`); return; }
    b.blur();
    if (d.go === 'level') startLevel(Number(d.i));
    else if (d.go === 'again') { if (level) startLevel(levelIndex); else startMode(mode, save.rival); }
    else if (d.go === 'next') startMode('duell', save.rival + 1);
    else if (d.go === 'undo') undo();
    else if (d.go === 'tip') startLevel(levelIndex, true);
    else if (d.go === 'start' || d.go === 'map' || d.go === 'settings') { if (level) mode = 'aufgaben'; show(d.go); }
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
  raf = requestAnimationFrame(frame);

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
      frameAt = 0;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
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
