// Snake: the classic run, 30 levels and rounds for several snakes on one device or online.
// Rules: snake/sim.js, levels: snake/levels.js, picture: snake/view.js, markup: snake/ui.js, messages: snake/net.js.
// This file is the flow: screens, input, clock, scores, online rounds.
import { createSim, dirIndex, SPEEDS } from './snake/sim.js';
import { LEVELS, transpose, levelConfig } from './snake/levels.js';
import { createView, FOOD, PAINTS } from './snake/view.js';
import { packSim, unpackSim, flipEvents, backgroundClock } from './snake/net.js';
import * as ui from './snake/ui.js';

const KEY = { settings: 'spielzone_snake_settings', journey: 'spielzone_snake_reise', best: 'spielzone_snake_rekorde' };
const CHOICES = {
  size: Object.keys(ui.SIZES), speed: Object.keys(SPEEDS), wrap: [false, true], paint: PAINTS.map((p) => p.id), dpad: [false, true],
  who: ['1', '3', '5', 'duo'], skill: ['easy', 'normal', 'hard'], fill: [0, 4, 6, 8], kind: ['last', 'harvest'], rounds: [1, 3, 5],
  arena: Object.keys(ui.ARENAS), open: [false, true], vsize: Object.keys(ui.SIZES), vspeed: Object.keys(SPEEDS),
};
const DEFAULTS = {
  size: 'm', speed: 'normal', wrap: false, paint: 'lime', dpad: false,
  who: '3', skill: 'normal', fill: 0, kind: 'last', rounds: 3, arena: 'empty', open: false, vsize: 'l', vspeed: 'normal',
};
const SHARED = ['kind', 'rounds', 'arena', 'open', 'vsize', 'vspeed', 'fill', 'skill'];
const BOTS = ['Mika', 'Juno', 'Tess', 'Ravi', 'Nora', 'Levi', 'Iris'];
const SOLO = ['classic', 'level'];

const read = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* private mode: nothing persists */ }
};
const clean = (raw) => Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, CHOICES[k].includes(raw[k]) ? raw[k] : DEFAULTS[k]]));

export function mountSnake(container, { onScore = () => {}, sound, net } = {}) {
  const isHost = !net || net.isHost;
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const root = document.createElement('div');
  root.className = 'snk';
  root.tabIndex = -1;
  root.innerHTML = `<style>${ui.CSS}</style>`;
  container.appendChild(root);
  const el = (cls, parent = root) => {
    const node = document.createElement('div');
    node.className = cls;
    parent.appendChild(node);
    return node;
  };
  const view = createView(root);
  const labels = el('snk-labels');
  const hud = el('snk-hud');
  const pad = el('snk-pad');
  const banner = el('snk-say');
  const countBox = el('snk-count');
  const panel = el('snk-panel');
  pad.innerHTML = [[58, 0, 0], [58, 116, 180], [0, 58, -90], [116, 58, 90]].map(([x, y, r]) => `<i style="left:${x}px;top:${y}px"><span style="transform:rotate(${r}deg)">${ui.svg('up', 28)}</span></i>`).join('');
  banner.setAttribute('aria-live', 'polite');

  let settings = clean(read(KEY.settings));
  const journey = read(KEY.journey);
  const bests = read(KEY.best);

  let screen = 'home'; // home | options | levels | together | wait | ready | count | play | over | between | final
  let mode = 'demo'; // demo | classic | level | match
  let sim = null;
  let cfg = null;
  let levelAt = 0;
  let tries = 0;
  let phase = 0; // progress of the current step, 0..1
  let lead = 0; // short stillness before the classic run starts
  let grace = 0;
  let paused = false;
  let destroyed = false;
  let overAt = 0;
  let shownEnd = false;
  let armedAt = 0;
  let startBest = 0;
  let timers = [];
  let raf = 0;
  let frameAt = 0;
  const offs = [];

  const later = (t, fn) => timers.push({ t, fn });
  const tone = (...a) => sound?.tone?.(...a);
  const noise = (...a) => sound?.noise?.(...a);
  const chord = (f, list, v, d) => list.forEach((s, i) => tone(f * 2 ** (s / 12), d, 'triangle', v / (1 + i * 0.35)));

  const portrait = () => root.clientHeight > root.clientWidth * 1.05;
  const paintOf = (id) => PAINTS.find((p) => p.id === id) || PAINTS[0];
  const inPlay = () => ['ready', 'count', 'play', 'over', 'between', 'final'].includes(screen);

  /* ---------------- layout ---------------- */

  const safe = () => {
    const cs = getComputedStyle(root, '::after');
    return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  };

  function layout() {
    const W = root.clientWidth;
    const H = root.clientHeight;
    if (!W || destroyed) return;
    const s = safe();
    const up = portrait();
    const low = !up && H < 520;
    root.classList.toggle('up', up);
    root.classList.toggle('wide', !up);
    root.classList.toggle('low', low);
    const playing = inPlay();
    pad.hidden = !(settings.dpad && playing && !cfg?.duo);
    let box;
    if (playing) {
      const m = up ? 9 : 16;
      if (low) {
        const side = s.l + (pad.hidden ? 150 : 200);
        box = { x: side, y: 9, w: W - side - s.r - 12, h: H - 18 - s.b };
      } else box = { x: m + s.l, y: 60, w: W - m * 2 - s.l - s.r, h: H - 60 - m - s.b - (pad.hidden ? 0 : up ? 190 : 0) };
      if (!low && !up && !pad.hidden) { box.x += 190; box.w -= 380; }
      // Upright: numbers and board move together, a little above the middle.
      if (up && sim) {
        const h = Math.min(box.h, (box.w / sim.cols) * sim.rows);
        if (pad.hidden) box.y += (box.h - h) * 0.4;
        box.h = h;
      }
    } else if (up) {
      const r = panel.offsetHeight;
      box = { x: 12 + s.l, y: 12, w: W - 24 - s.l - s.r, h: Math.max(H * 0.34, H - r + 50) };
    } else {
      const left = panel.offsetLeft + panel.offsetWidth + 30;
      box = { x: left, y: 16, w: W - left - 16 - s.r, h: H - 32 - s.b };
    }
    view.setBox(box);
    if (!playing) return;
    const f = view.frame();
    if (low) Object.assign(hud.style, { left: `${16 + s.l}px`, top: '10px', width: `${box.x - s.l - 24}px` });
    else Object.assign(hud.style, { left: `${f.l}px`, top: `${Math.max(4, f.t - 54)}px`, width: `${f.r - f.l}px` });
    if (!pad.hidden) Object.assign(pad.style, up ? { left: `${(W + s.l - s.r - 176) / 2}px`, top: `${Math.min(H - s.b - 184, f.b + 14)}px` } : { left: `${10 + s.l}px`, top: `${H - s.b - 186}px` });
    Object.assign(banner.style, { left: `${(f.l + f.r) / 2}px`, top: `${f.t + (f.b - f.t) * 0.08}px` });
    Object.assign(countBox.style, { left: `${(f.l + f.r) / 2}px`, top: `${(f.t + f.b) / 2}px` });
    labels.style.setProperty('--o', `${f.cell * 0.55}px`);
  }

  function openPanel(html, cls = '') {
    const top = panel.querySelector('.snk-scroll')?.scrollTop || 0;
    const same = panel.dataset.kind === screen;
    panel.className = `snk-panel ${cls}`;
    panel.innerHTML = html;
    panel.dataset.kind = screen;
    panel.hidden = false;
    const scroll = panel.querySelector('.snk-scroll');
    if (scroll && same) scroll.scrollTop = top;
    armedAt = performance.now() + (cls === 'over' ? 300 : 0);
  }
  function hidePlayUi() {
    hud.hidden = banner.hidden = countBox.hidden = true;
    labels.replaceChildren();
    tags = [];
  }
  /** Enter and Space press the main button anyway, so no focus frame is needed until someone uses the arrow keys. */
  const focusMain = () => root.focus({ preventScroll: true });

  /* ---------------- screens ---------------- */

  const doneCount = () => LEVELS.filter((_, i) => (journey[i + 1]?.s || 0) & 1).length;
  const passed = (i) => Boolean((journey[i + 1]?.s || 0) & 1 || journey[i + 1]?.skip);
  const nextLevel = () => { const i = LEVELS.findIndex((_, k) => !passed(k)); return i < 0 ? 0 : i; };
  const bestKey = () => `klassisch:${settings.size}|${settings.speed}|${settings.wrap ? 'offen' : 'fest'}`;
  const bestNow = () => Number(bests[bestKey()]) || 0;

  function gridFor(size) {
    const [, a, b] = ui.SIZES[size];
    return portrait() ? { cols: b, rows: a } : { cols: a, rows: b };
  }

  /** A bot plays behind the menus, with the settings that are selected right now. */
  function demo() {
    mode = 'demo';
    phase = 0;
    timers = [];
    const rounds = screen === 'together' || screen === 'wait';
    if (rounds) {
      const s = isHost ? settings : { ...settings, ...shared };
      const n = net ? Math.max(2, lineup().length) : settings.who === 'duo' ? 2 : Number(settings.who) + 1;
      cfg = { ...gridFor(s.vsize), flags: s.open ? ['wrap'] : [], arena: s.arena, foods: Math.max(2, n), rate: ui.RATES[s.vspeed], snakes: Array.from({ length: n }, () => ({ ai: 'normal' })), rules: 'harvest' };
    } else cfg = { ...gridFor(settings.size), flags: settings.wrap ? ['wrap'] : [], classic: settings.speed, snakes: [{ ai: 'hard' }] };
    sim = createSim(cfg);
    view.show(sim, { paints: rounds ? seatPaints(cfg.snakes.length) : [paintOf(settings.paint)], me: 0, dark: false, all: false });
  }

  function goHome() {
    screen = 'home';
    hidePlayUi();
    demo();
    openPanel(ui.homeHtml({ s: settings, best: bestNow(), done: doneCount() }));
    layout();
    onScore(0);
    focusMain();
  }
  function goOptions(rebuild = true) {
    screen = 'options';
    hidePlayUi();
    if (rebuild) demo();
    openPanel(ui.optionsHtml({ s: settings, touch, best: bestNow() }), 'full');
    layout();
  }
  function goLevels() {
    screen = 'levels';
    hidePlayUi();
    if (mode !== 'demo') demo();
    let open = 0;
    LEVELS.forEach((_, i) => passed(i) && (open = Math.min(LEVELS.length - 1, i + 1)));
    openPanel(ui.levelsHtml({ journey, next: nextLevel(), open }), 'full');
    layout();
    onScore(0);
    focusMain();
    panel.querySelector('[data-main]')?.scrollIntoView({ block: 'center' });
  }
  function goTogether(rebuild = true) {
    screen = net && !isHost ? 'wait' : 'together';
    match = null;
    hidePlayUi();
    if (rebuild) demo();
    const people = net ? lineup().map((p, i) => ({ name: p.name, paint: PAINTS[i], me: p.id === net.selfId })) : [];
    openPanel(ui.togetherHtml({ s: isHost ? settings : { ...settings, ...shared }, online: Boolean(net), isHost, people, touch, canOnline: Boolean(onlineButton()) }), 'full');
    layout();
    onScore(0);
  }
  // The portal's own button opens the online room for this game.
  const onlineButton = () => (net ? null : document.querySelector('#player-online-btn:not(.hidden)'));

  /* ---------------- solo runs ---------------- */

  function beginRun() {
    phase = 0;
    grace = 0;
    timers = [];
    overAt = 0;
    shownEnd = false;
    swipes.clear();
    panel.hidden = true;
    hidePlayUi();
    hud.hidden = false;
    hud.dataset.sig = '';
    onScore(0);
    root.focus({ preventScroll: true });
  }

  function startClassic() {
    mode = 'classic';
    screen = 'play';
    lead = 0.55;
    cfg = { ...gridFor(settings.size), flags: settings.wrap ? ['wrap'] : [], classic: settings.speed, snakes: [{ ai: null }] };
    sim = createSim(cfg);
    startBest = bestNow();
    view.show(sim, { paints: [paintOf(settings.paint)], me: 0, dark: false, all: false });
    beginRun();
    if (!startBest) {
      say('', '', !touch ? 'Pfeiltasten oder WASD' : settings.dpad ? 'Die Tasten lenken' : 'Wischen lenkt');
      later(2, () => { if (screen === 'play') banner.hidden = true; });
    }
    layout();
    tone(196, 0.09, 'triangle', 0.08, 294);
  }

  function startLevel(i) {
    if (levelAt !== i || mode !== 'level') tries = 0;
    levelAt = i;
    mode = 'level';
    screen = 'ready';
    const level = portrait() ? transpose(LEVELS[i]) : LEVELS[i];
    cfg = levelConfig(level);
    sim = createSim(cfg);
    view.show(sim, { paints: [paintOf(settings.paint), PAINTS.find((p) => p.id === (settings.paint === 'violet' ? 'sky' : 'violet'))], me: 0, dark: false, all: false });
    beginRun();
    say(`${i + 1}. ${level.name}`, level.hint, touch ? 'Wischen zum Start' : 'Pfeiltaste zum Start');
    layout();
  }

  function say(title, text, hint) {
    banner.innerHTML = '';
    for (const [tag, value] of [['b', title], ['span', text], ['em', hint]]) if (value) banner.appendChild(document.createElement(tag)).textContent = value;
    banner.hidden = false;
  }
  function toast(text) {
    say(text);
    later(1.6, () => { if (screen === 'play') banner.hidden = true; });
  }

  function again() {
    if (mode === 'level') startLevel(levelAt);
    else if (mode === 'classic') startClassic();
    else if (mode === 'match' && isHost) startMatch();
  }

  function report() {
    if (mode === 'match') {
      if (match && match.me >= 0) onScore(match.apples[match.me] + (screen === 'between' || screen === 'final' ? 0 : sim.snakes[match.me]?.apples || 0));
      return;
    }
    if (mode === 'demo') return;
    const { score } = sim.snakes[0];
    onScore(score);
    if (mode === 'classic' && score > bestNow()) {
      bests[bestKey()] = score;
      write(KEY.best, bests);
    }
  }

  function showEnd() {
    shownEnd = true;
    banner.hidden = true;
    const s = sim.snakes[0];
    const won = sim.result === 'win';
    if (mode === 'classic') {
      openPanel(ui.classicEndHtml({ won, reason: s.crash?.reason, score: s.score, level: sim.speed, length: s.cells.length, best: Math.max(startBest, s.score), isNew: s.score > startBest }), 'over');
      focusMain();
      return;
    }
    const level = LEVELS[levelAt];
    const last = levelAt === LEVELS.length - 1;
    if (won) {
      const time = sim.clock;
      const bits = 1 | (time <= level.par ? 2 : 0) | (sim.bonusTaken ? 4 : 0);
      s.score += 50 * level.world + Math.max(0, Math.ceil(level.par - time)) * 5 * level.world;
      report();
      const old = journey[levelAt + 1] || {};
      journey[levelAt + 1] = { s: (old.s || 0) | bits, t: Math.min(old.t || 9999, Math.round(time * 10) / 10), p: Math.max(old.p || 0, s.score) };
      write(KEY.journey, journey);
      tries = 0;
      openPanel(ui.levelEndHtml({ level, won, bits, time, last }), 'over');
    } else {
      tries += 1;
      openPanel(ui.levelEndHtml({ level, won, reason: sim.result === 'rival' ? 'rival' : s.crash?.reason, last, tries }), 'over');
    }
    focusMain();
  }

  /* ---------------- rounds with several snakes ---------------- */

  // { id, roster: [{ id, name, ai }], round, rounds, kind, points, apples, gains, winner, options, duo, me }
  // `id` is random per match: guests tell a rematch from the match before by it, never by the round number.
  let match = null;
  let shared = {}; // guests: the host's settings
  let count = 0;
  let wait = 0;
  let clockAt = 0;
  let stepAt = 0;
  let wallsSent = -1;
  let queue = []; // guests: snapshots waiting for the running step to finish
  let syncTimer = 0;
  let flip = false; // guests: board mirrored to match the way this screen is held
  let lastDemo = '';
  let heardAt = 0;

  const present = () => net.players().filter((p) => p.connected);
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const roundKey = (m) => (m ? `${m.id}.${m.round}` : '');
  function lineup() {
    const list = present().slice(0, 8).map((p) => ({ id: p.id, name: String(p.name).slice(0, 16), ai: null }));
    const s = isHost ? settings : { ...settings, ...shared };
    const want = Math.max(s.fill, list.length < 2 ? 2 : 0);
    for (let i = 0; list.length < want && i < BOTS.length; i++) list.push({ id: `bot${i}`, name: BOTS[i], ai: s.skill });
    return list;
  }
  /** Local rounds keep the own colour, the others take what is left. */
  function seatPaints(n) {
    if (net) return PAINTS.slice(0, n);
    const own = paintOf(settings.paint);
    return [own, ...PAINTS.filter((p) => p !== own)].slice(0, n);
  }

  function startMatch() {
    const duo = !net && settings.who === 'duo';
    const sides = touch ? (portrait() ? ['Oben', 'Unten'] : ['Links', 'Rechts']) : ['WASD', 'Pfeile'];
    const roster = net ? lineup() : duo ? sides.map((name, i) => ({ id: `p${i}`, name, ai: null }))
      : [{ id: 'p0', name: 'Du', ai: null }, ...BOTS.slice(0, Number(settings.who)).map((name, i) => ({ id: `bot${i}`, name, ai: settings.skill }))];
    const { kind, rounds, vspeed, vsize, arena, open } = settings;
    match = {
      id: crypto.getRandomValues(new Uint32Array(1))[0], roster, duo, round: 0, rounds, kind, points: roster.map(() => 0), apples: roster.map(() => 0), gains: [], winner: -1,
      me: net ? roster.findIndex((r) => r.id === net.selfId) : 0, options: { vspeed, vsize, arena, open },
    };
    startRound();
  }

  function startRound() {
    match.round += 1;
    const n = match.roster.length;
    const o = match.options;
    cfg = {
      ...gridFor(o.vsize), flags: o.open ? ['wrap'] : [], arena: o.arena, foods: Math.max(2, Math.ceil(n * 0.8)), rate: ui.RATES[o.vspeed], rules: match.kind, duo: match.duo,
      snakes: match.roster.map((r) => ({ ai: r.ai })), turn: match.round - 1, // the start rows rotate, nobody keeps the same corner
      shrinkAt: match.kind === 'last' ? 45 : 0, limit: match.kind === 'harvest' ? 75 : 0,
    };
    sim = createSim(cfg);
    seats();
    screen = 'count';
    count = 3;
    clockAt = 0;
    openRound();
    sendFull();
  }

  function openRound() {
    mode = 'match';
    view.show(sim, { paints: seatPaints(match.roster.length), me: match.me, dark: false, all: match.duo });
    beginRun();
    say(match.rounds > 1 ? `Runde ${match.round} von ${match.rounds}` : '', match.kind === 'last' ? 'Die letzte Schlange gewinnt' : 'Das meiste Futter gewinnt', match.me < 0 ? 'Diese Runde schaust du zu' : '');
    layout();
  }

  /** Bots drive for people who are gone and hand over when they return. */
  function seats() {
    if (!net || !sim || !match || !isHost) return;
    const here = new Set(present().map((p) => p.id));
    sim.snakes.forEach((s, i) => {
      const r = match.roster[i];
      const ai = r.ai || (here.has(r.id) ? null : 'normal');
      if (s.ai !== ai) {
        s.ai = ai;
        s.queue = [];
      }
    });
  }

  function endRound() {
    const rank = sim.ranking();
    match.gains = [];
    for (const r of rank) {
      const gain = match.kind === 'last' ? rank.filter((o) => o.place > r.place).length : r.apples;
      match.gains[r.index] = gain;
      match.points[r.index] += gain;
      match.apples[r.index] += r.apples;
    }
    match.winner = rank.length > 1 && rank[0].place === rank[1].place ? -1 : rank[0].index;
    screen = match.round >= match.rounds ? 'final' : 'between';
    wait = 5;
    overAt = 0;
    shownEnd = false;
    sendFull();
  }

  function showRanking() {
    shownEnd = true;
    banner.hidden = true;
    report();
    const final = screen === 'final';
    const order = match.roster.map((r, i) => i).sort((a, b) => match.points[b] - match.points[a] || match.apples[b] - match.apples[a]);
    const tie = (a, b) => match.points[a] === match.points[b] && match.apples[a] === match.apples[b];
    const paints = seatPaints(order.length);
    let place = 1;
    const rows = order.map((i, at) => {
      if (at && !tie(i, order[at - 1])) place = at + 1;
      return { place, name: match.roster[i].name, me: i === match.me && !match.duo, points: match.points[i], gain: match.rounds > 1 ? match.gains[i] : 0, paint: paints[i] };
    });
    const who = final ? (rows[1]?.place === 1 ? -1 : order[0]) : match.winner;
    const mine = !match.duo && who === match.me;
    const title = who < 0 ? 'Unentschieden' : final ? (mine ? 'Du gewinnst' : `${match.roster[who].name} gewinnt`) : mine ? 'Runde für dich' : `Runde für ${match.roster[who].name}`;
    openPanel(ui.rankingHtml({ title, text: match.rounds === 1 ? '' : final ? `Nach ${match.rounds} Runden` : `Runde ${match.round} von ${match.rounds}`, rows, final, isHost, online: Boolean(net) }), 'over');
    panel.querySelector('h2').textContent = title;
    focusMain();
    if (mine || match.duo) chord(196, [0, 7, 12, 16], 0.08, 0.5);
    else chord(165, [0, 3], 0.07, 0.35);
  }

  /** One beat of a match: countdown, steps, pause between rounds. Runs on the host (or locally). */
  function matchTick(dt) {
    if (screen === 'count') {
      count -= dt;
      if (count > 0) return;
      screen = 'play';
      phase = 1;
      banner.hidden = true;
    }
    if (screen === 'between') {
      wait -= dt;
      if (wait <= 0) startRound();
      return;
    }
    if (screen !== 'play') return;
    const interval = 1 / sim.rate();
    phase += dt / interval;
    let guard = 3;
    while (phase >= 1 && guard-- > 0 && screen === 'play') {
      phase -= 1;
      stepAt = performance.now() - phase * interval * 1000;
      sim.step(interval);
      if (net) {
        const snap = packSim(sim, false, wallsSent);
        wallsSent = sim.wallVersion;
        net.send('sk-step', { r: roundKey(match), s: snap, e: sim.events });
      }
      handleEvents();
      if (sim.over) endRound();
    }
    if (guard <= 0) phase = 0;
  }

  function fullState() {
    const shares = Object.fromEntries(SHARED.map((k) => [k, settings[k]]));
    if (screen === 'together' || !match) return { phase: 'setup', settings: shares };
    return { phase: screen, settings: shares, match: { ...match, me: undefined }, cfg: { ...cfg, snakes: undefined }, count, snap: packSim(sim, true) };
  }
  function sendFull(to) {
    if (net && isHost) net.send('sk-full', fullState(), to);
  }

  function guestFull(d) {
    if (!d || typeof d.phase !== 'string') return;
    clearInterval(syncTimer);
    shared = d.settings || {};
    if (d.phase === 'setup') {
      queue = [];
      const look = JSON.stringify([shared.vsize, shared.arena, shared.open, lineup().length]);
      goTogether(screen !== 'wait' || look !== lastDemo);
      lastDemo = look;
      return;
    }
    const turned = d.cfg.cols !== d.cfg.rows && portrait() !== d.cfg.rows > d.cfg.cols;
    const fresh = roundKey(match) !== roundKey(d.match) || turned !== flip;
    // Nothing new: only the answer to a routine question while the ranking is up.
    if (!fresh && screen === d.phase && (screen === 'final' || screen === 'between')) return;
    queue = [];
    flip = turned;
    match = { ...d.match, me: d.match.roster.findIndex((r) => r.id === net.selfId) };
    cfg = d.cfg;
    count = d.count;
    const before = screen;
    screen = d.phase;
    if (fresh) {
      sim = unpackSim(d.snap, cfg, null, flip);
      openRound();
    } else {
      takeSnapshot(d.snap, []);
      if (before !== screen) {
        overAt = 0;
        shownEnd = false;
      }
    }
    if (screen !== 'count') banner.hidden = true;
    layout();
  }

  function takeSnapshot(snap, events) {
    const mine = sim?.snakes[match.me];
    sim = unpackSim(snap, cfg, sim, flip);
    const s = sim.snakes[match.me];
    // the head keeps looking where I steered until the turn has happened
    const want = mine?.queue[0];
    if (s && want && want.x * s.dir.x + want.y * s.dir.y === 0) s.queue = mine.queue;
    sim.events = flipEvents(events || [], flip);
    stepAt = performance.now();
    view.update(sim);
    handleEvents();
  }

  function guestFrame() {
    const t = ((performance.now() - stepAt) * cfg.rate) / 1000;
    if (queue.length && (t >= 0.8 || queue.length > 2 || screen === 'count')) {
      const next = queue.shift();
      if (screen === 'count') {
        screen = 'play';
        banner.hidden = true;
      }
      takeSnapshot(next.s, next.e);
    }
    return Math.min(1, ((performance.now() - stepAt) * cfg.rate) / 1000);
  }

  function startOnline() {
    if (isHost) {
      offs.push(
        net.on('sk-hello', (d, from) => sendFull(from)),
        net.on('sk-dir', (d, from) => {
          const i = match?.roster.findIndex((r) => r.id === from) ?? -1;
          if (i < 0 || d?.r !== roundKey(match) || dirIndex(d.x, d.y) < 0) return;
          steer(i, d.x, d.y);
        }),
        net.onPlayers(() => {
          seats();
          if (screen === 'together') {
            goTogether(cfg.snakes.length !== Math.max(2, lineup().length));
            sendFull();
          }
        }),
        backgroundClock(() => {
          const now = performance.now();
          const dt = Math.min(0.25, Math.max(0, (now - (clockAt || now)) / 1000));
          clockAt = now;
          if (!destroyed && mode === 'match') matchTick(dt);
        }),
      );
      goTogether();
      sendFull();
      return;
    }
    const ask = () => net.send('sk-hello', {}, hostId());
    offs.push(
      net.on('sk-full', (d, from) => {
        if (from !== hostId()) return;
        heardAt = performance.now();
        guestFull(d);
      }),
      net.on('sk-step', (d, from) => {
        if (from !== hostId()) return;
        if (!match || d?.r !== roundKey(match)) {
          // Steps of a round I know nothing about: its opening message got lost.
          if (heardAt && performance.now() - heardAt > 400) { heardAt = performance.now(); ask(); }
          return;
        }
        heardAt = performance.now();
        queue.push(d);
        if (document.hidden && queue.length > 3) {
          screen = 'play';
          banner.hidden = true;
          // Skipped steps may carry walls, so the newest picture gets the last known ones.
          const walls = queue.findLast((q) => q.s.w)?.s.w;
          const last = queue.at(-1);
          queue = [];
          takeSnapshot(walls ? { ...last.s, w: last.s.w || walls } : last.s, []);
        }
      }),
    );
    goTogether();
    ask();
    syncTimer = setInterval(ask, 1000);
    // Whatever gets lost, in any phase: after some silence ask for the full state again.
    const watch = setInterval(() => {
      if (!heardAt || performance.now() - heardAt < (screen === 'play' ? 1500 : 4000)) return;
      heardAt = performance.now();
      ask();
    }, 500);
    offs.push(() => clearInterval(watch));
  }

  /* ---------------- steering ---------------- */

  function steer(i, x, y) {
    const s = sim?.snakes[i];
    if (!s || s.ai) return;
    if (screen === 'count') {
      // during the countdown the last choice counts
      s.queue = x === s.dir.x && y === s.dir.y ? [] : x === -s.dir.x && y === -s.dir.y ? s.queue : [{ x, y }];
      return;
    }
    if (screen === 'play' && sim.turn(i, x, y)) {
      grace = 0;
      if (SOLO.includes(mode)) tone(150, 0.014, 'triangle', 0.03, 120);
    }
  }

  function direction(player, x, y) {
    if (paused || !sim || mode === 'demo') return;
    if (mode === 'match') {
      const i = match.duo ? player : match.me;
      if (i < 0) return;
      if (isHost) steer(i, x, y);
      else if (screen === 'play' || screen === 'count') {
        net.send('sk-dir', { r: roundKey(match), x: flip ? y : x, y: flip ? x : y }, hostId());
        const s = sim.snakes[i];
        if (s && x * s.dir.x + y * s.dir.y === 0) s.queue = [{ x, y }];
      }
      return;
    }
    if (screen === 'ready' || (screen === 'play' && lead > 0)) {
      if (!sim.orient(0, x, y)) return;
      screen = 'play';
      lead = 0;
      phase = 0.7;
      banner.hidden = true;
      if (mode === 'level') tone(196, 0.09, 'triangle', 0.08, 294);
    } else steer(0, x, y);
  }

  const KEYS = { ArrowRight: [1, 1, 0], ArrowLeft: [1, -1, 0], ArrowDown: [1, 0, 1], ArrowUp: [1, 0, -1], KeyD: [0, 1, 0], KeyA: [0, -1, 0], KeyS: [0, 0, 1], KeyW: [0, 0, -1] };

  function onKeyDown(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const map = KEYS[e.code] || KEYS[e.key];
    const confirm = e.key === 'Enter' || e.key === ' ';
    if (!panel.hidden) {
      if (map) {
        e.preventDefault();
        // Whoever is still steering when the run ends must not jump around in the card.
        if (performance.now() > armedAt && !e.repeat) moveFocus(map[1], map[2]);
      } else if (confirm) {
        const own = e.target instanceof Element && e.target.tagName === 'BUTTON' && panel.contains(e.target);
        if (own && !e.repeat && performance.now() > armedAt) return;
        e.preventDefault();
        if (!own && !e.repeat && performance.now() > armedAt) panel.querySelector('[data-main]')?.click();
      } else if (e.key === 'Backspace') panel.querySelector('[data-act="home"]')?.click();
      return;
    }
    if (map) {
      e.preventDefault();
      if (!e.repeat) direction(map[0], map[1], map[2]);
    } else if (e.code === 'KeyM' && !e.shiftKey) act('menu');
    else if (confirm) e.preventDefault();
  }

  /** Arrow keys move the focus to the nearest button in that direction. */
  function moveFocus(dx, dy) {
    const buttons = [...panel.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent);
    const current = buttons.includes(document.activeElement) ? document.activeElement : null;
    if (!current) {
      (panel.querySelector('[data-main]') || buttons[0])?.focus();
      return;
    }
    const mid = (n) => {
      const r = n.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const from = mid(current);
    let best = null;
    let cost = Infinity;
    for (const b of buttons) {
      const p = mid(b);
      const along = (p.x - from.x) * dx + (p.y - from.y) * dy;
      if (b === current || along < 4) continue;
      const v = along + (Math.abs((p.x - from.x) * dy) + Math.abs((p.y - from.y) * dx)) * 2.5;
      if (v < cost) {
        best = b;
        cost = v;
      }
    }
    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  }

  const swipes = new Map(); // pointer id -> { x, y, player }

  function padDirection(e) {
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2;
    const dy = e.clientY - r.top - r.height / 2;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : dy > 0 ? 1 : 0;
    if (pad.dataset.d === String(d)) return;
    pad.dataset.d = d;
    [...pad.children].forEach((n, i) => n.classList.toggle('on', i === d));
    direction(0, ...[[0, -1], [0, 1], [-1, 0], [1, 0]][d]);
  }

  function onPointerDown(e) {
    if (paused || !inPlay() || e.target.closest?.('.snk-panel,.snk-menu')) return;
    e.preventDefault();
    root.focus({ preventScroll: true });
    if (!pad.hidden && e.target.closest?.('.snk-pad')) {
      swipes.set(e.pointerId, { pad: true });
      padDirection(e);
      return;
    }
    const r = root.getBoundingClientRect();
    const second = portrait() ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
    swipes.set(e.pointerId, { x: e.clientX, y: e.clientY, player: second ? 1 : 0 });
  }
  function onPointerMove(e) {
    const s = swipes.get(e.pointerId);
    if (!s || paused) return;
    if (s.pad) {
      padDirection(e);
      return;
    }
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    // turns while the finger is still moving; diagonal wobble waits until one axis clearly leads
    if (Math.max(ax, ay) < 14 || Math.max(ax, ay) < Math.min(ax, ay) * 1.3) return;
    s.x = e.clientX;
    s.y = e.clientY;
    const go = ax > ay ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    if (s.last && s.last[0] === go[0] && s.last[1] === go[1]) return;
    s.last = go;
    direction(s.player, ...go);
  }
  function onPointerEnd(e) {
    const s = swipes.get(e.pointerId);
    swipes.delete(e.pointerId);
    if (!s?.pad) return;
    pad.dataset.d = '';
    for (const n of pad.children) n.classList.remove('on');
  }

  /* ---------------- buttons ---------------- */

  function act(name, data = {}) {
    if (name === 'home') return goHome();
    if (name === 'classic') return startClassic();
    if (name === 'options') return goOptions();
    if (name === 'levels') return goLevels();
    if (name === 'level') return startLevel(Number(data.v));
    if (name === 'next') return startLevel(Math.min(LEVELS.length - 1, levelAt + 1));
    if (name === 'skip') {
      journey[levelAt + 1] = { ...journey[levelAt + 1], skip: true };
      write(KEY.journey, journey);
      return startLevel(levelAt + 1);
    }
    if (name === 'together' || name === 'setup') {
      goTogether();
      return sendFull();
    }
    if (name === 'online') return onlineButton()?.click();
    if (name === 'match') return startMatch();
    if (name === 'again') return again();
    if (name === 'menu') {
      if (net) return isHost && inPlay() ? act('setup') : undefined;
      return mode === 'level' ? goLevels() : mode === 'match' ? goTogether() : goHome();
    }
    if (name !== 'set') return undefined;
    const { k, v } = data;
    settings = clean({ ...settings, [k]: CHOICES[k].find((o) => String(o) === v) });
    write(KEY.settings, settings);
    if (screen === 'options') {
      goOptions(!['dpad', 'paint'].includes(k));
      if (k === 'paint') view.options({ paints: [paintOf(settings.paint)] });
    } else goTogether(['who', 'vsize', 'vspeed', 'fill', 'arena', 'open'].includes(k));
    if (net && isHost) sendFull();
    if (!touch) panel.querySelector(`[data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true });
    return undefined;
  }

  function onClick(e) {
    const b = e.target.closest?.('button[data-act]');
    if (!b || paused || !root.contains(b)) return;
    sound?.click?.();
    act(b.dataset.act, b.dataset);
  }

  /* ---------------- events, popups, HUD ---------------- */

  function pop(x, y, text) {
    if (labels.childElementCount > 24) return;
    const [px, py] = view.point(x, y);
    const node = el('snk-pop', labels);
    node.style.transform = `translate(${px}px,${py}px)`;
    node.innerHTML = '<i></i>';
    node.firstChild.textContent = text;
    later(0.8, () => node.remove());
  }

  function handleEvents() {
    const loud = mode !== 'demo';
    for (const e of sim.events) {
      const mine = loud && (mode !== 'match' || match.duo || e.snake === match.me);
      if (e.type === 'eat') {
        view.gulp(e.snake);
        view.ring(e.x, e.y, FOOD);
        if (mine) {
          const f = 262 * 2 ** (((sim.snakes[e.snake]?.apples || 0) % 5) / 12);
          tone(f, 0.05, 'triangle', 0.1, f * 1.5);
          noise(0.02, 0.05, 1100);
        }
      } else if (e.type === 'bonus') {
        view.ring(e.x, e.y, '#fff0c9', 1.3, 0.5);
        pop(e.x, e.y, `+${e.points}`);
        if (mine) chord(330, [0, 7, 12], 0.08, 0.22);
      } else if (e.type === 'faster') {
        if (mine) later(0.08, () => tone(392, 0.09, 'triangle', 0.06, 523));
      } else if (e.type === 'crash') {
        view.ring(e.x, e.y, '#ffffff', 1.2, 0.4);
        if (mine) {
          view.shake(1);
          noise(0.14, 0.13, 300);
          tone(120, 0.28, 'triangle', 0.16, 42);
        } else if (loud) noise(0.08, 0.05, 400);
      } else if (e.type === 'portal') {
        view.ring(e.x, e.y, '#e8ece4', 0.6);
        if (mine) tone(220, 0.14, 'sine', 0.08, 480);
      } else if (e.type === 'unlock') {
        view.ring(e.x, e.y, '#e8ece4', 1);
        if (loud) chord(294, [0, 7], 0.07, 0.16);
      } else if (e.type === 'push') {
        if (loud) noise(0.05, 0.06, 320);
      } else if (e.type === 'deliver') {
        view.ring(e.x, e.y, '#e6d9a8', 1);
        if (loud) chord(262, [0, 4, 7], 0.07, 0.16);
      } else if (e.type === 'gate') {
        if (loud) toast('Das Tor ist offen');
      } else if (e.type === 'stuck') {
        if (loud) pop(e.x, e.y, 'Verkeilt');
      } else if (e.type === 'hit') {
        view.ring(e.x, e.y, '#ff8a6e', 1);
      } else if (e.type === 'angry') {
        if (loud) toast('Der Jäger wird schneller');
      } else if (e.type === 'swap') {
        view.ring(e.x, e.y, '#e8ece4', 0.8);
        if (loud) tone(440, 0.09, 'triangle', 0.06, 220);
      } else if (e.type === 'shrink') {
        if (loud) toast('Der Rand rückt näher');
      } else if (e.type === 'win' && loud) chord(196, [0, 7, 12, 16], 0.09, 0.5);
    }
    if (sim.events.length && loud) report();
    sim.events = [];
  }

  function drawHud() {
    if (hud.hidden || !sim) return;
    const s = sim.snakes[0];
    const it = (label, value, cls = '') => `<div class="it ${cls}"><span>${label}</span><b>${value}</b></div>`;
    let html = net && !isHost ? '' : `<button type="button" class="snk-menu" data-act="menu" aria-label="Menü">${ui.svg('menu', 24)}</button>`;
    if (mode === 'level') {
      const level = LEVELS[levelAt];
      const rival = sim.snakes[1];
      html += it('Futter', `${s.apples}/${sim.need}`, 'big') + (rival ? it('Gegner', rival.apples) : '')
        + it('Zeit', `${Math.floor(sim.clock)}/${level.par}`, sim.clock > level.par ? 'late' : '') + it('Bonus', sim.bonusTaken ? 'geholt' : 'offen', 'end');
    } else if (mode === 'match') {
      const paints = seatPaints(match.roster.length);
      html += `${cfg.limit ? it('Zeit', Math.max(0, Math.ceil(cfg.limit - sim.clock))) : ''}<div class="snk-names">${match.roster.map((r, i) => `<span class="${sim.snakes[i]?.alive ? '' : 'out'} ${i === match.me && !match.duo ? 'me' : ''}" title="${ui.esc(r.name)}"><i style="background:${paints[i].c}"></i>${sim.snakes[i]?.apples ?? 0}</span>`).join('')}</div>`;
    } else html += it('Punkte', s.score.toLocaleString('de-DE'), 'big') + it('Level', sim.speed) + it('Highscore', Math.max(startBest, s.score).toLocaleString('de-DE'), 'end');
    if (html === hud.dataset.sig) return;
    hud.dataset.sig = html;
    // The menu button stays in place, or a tap could hit a node that was just replaced.
    const old = hud.querySelector('.snk-menu');
    const fresh = document.createElement('div');
    fresh.innerHTML = html;
    const button = fresh.querySelector('.snk-menu');
    if (old && button) {
      button.remove();
      while (hud.childNodes.length > 1) hud.lastChild.remove();
    } else hud.replaceChildren();
    hud.append(...fresh.childNodes);
  }

  let tags = [];
  function drawTags(t) {
    if (mode !== 'match' || !match) return;
    match.roster.forEach((r, i) => {
      if (!tags[i]) {
        tags[i] = el('snk-tag', labels);
        tags[i].style.color = seatPaints(match.roster.length)[i].c;
        tags[i].innerHTML = '<span></span>';
        tags[i].firstChild.textContent = i === match.me && !match.duo ? 'Du' : r.name;
      }
      const h = view.head(i, t);
      tags[i].hidden = !h;
      if (!h) return;
      const [x, y] = view.point(...h);
      tags[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    });
  }

  /* ---------------- clock ---------------- */

  function soloTick(dt) {
    if (lead > 0 && mode === 'classic') {
      lead -= dt;
      phase = 0.7;
      return;
    }
    phase += dt * sim.rate();
    let guard = 4;
    while (phase >= 1 && guard-- > 0) {
      const interval = 1 / sim.rate();
      // late-turn grace: hold a fatal step for a moment so a last-instant turn still counts
      if (mode !== 'demo' && sim.wouldCrash(0) && !sim.snakes[0].queue.length && grace < Math.min(0.09, interval * 0.5)) {
        grace += dt;
        phase = 1;
        return;
      }
      grace = 0;
      phase -= 1;
      sim.step(interval);
      handleEvents();
      if (!sim.over) continue;
      phase = 0;
      if (mode === 'demo') later(1.6, () => mode === 'demo' && demo());
      else {
        screen = 'over';
        overAt = 0;
      }
      return;
    }
    if (guard < 0) phase = 0;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = paused ? 0 : Math.min(0.1, (now - (frameAt || now)) / 1000);
    frameAt = now;
    if (!sim) return;
    for (const timer of timers.slice()) {
      timer.t -= dt;
      if (timer.t <= 0 && timers.includes(timer)) {
        timers.splice(timers.indexOf(timer), 1);
        timer.fn();
      }
    }
    let t = 1;
    if (mode === 'demo') {
      if (!sim.over) soloTick(dt);
      t = sim.over ? 1 : Math.min(1, phase);
    } else if (mode === 'match') {
      if (!net) {
        matchTick(dt);
        t = screen === 'play' ? Math.min(1, phase) : 1;
      } else if (isHost) t = screen === 'play' ? Math.min(1, ((performance.now() - stepAt) * sim.rate()) / 1000) : 1;
      else {
        if (screen === 'count') count -= dt;
        t = guestFrame();
      }
      countBox.hidden = screen !== 'count';
      const n = String(Math.max(1, Math.ceil(count)));
      if (screen === 'count' && countBox.textContent !== n) {
        countBox.textContent = n;
        tone(220, 0.07, 'triangle', 0.08);
      }
      if ((screen === 'between' || screen === 'final') && !shownEnd && !queue.length) {
        overAt += dt;
        if (overAt > 0.9) showRanking();
      }
    } else if (screen === 'play') {
      soloTick(dt);
      t = screen === 'play' ? Math.min(1, phase) : 1;
    } else if (screen === 'over' && !shownEnd) {
      overAt += dt;
      if (overAt > 0.75) showEnd();
    }
    view.options({ dark: sim.flags.has('light') && screen === 'play' });
    view.draw(dt, t);
    drawHud();
    drawTags(t);
  }

  /* ---------------- start, clean-up ---------------- */

  let size = '';
  const onResize = () => {
    const now = `${root.clientWidth}x${root.clientHeight}`;
    if (destroyed || now === size) return;
    const first = !size;
    size = now;
    if (first) return;
    // before the first move the board may still turn with the device
    const turned = sim && sim.cols !== sim.rows && portrait() !== sim.rows > sim.cols;
    if (turned && screen === 'ready') again();
    else if (turned && mode === 'demo') demo();
    layout();
    if (net && !isHost) net.send('sk-hello', {}, hostId());
  };
  const onViewport = () => {
    if (destroyed) return;
    onResize();
    layout();
  };
  const observer = new ResizeObserver(onResize);
  observer.observe(root);
  const clearSwipes = () => {
    swipes.clear();
    pad.dataset.d = '';
    for (const n of pad.children) n.classList.remove('on');
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', clearSwipes);
  window.addEventListener('orientationchange', onViewport);
  window.visualViewport?.addEventListener('resize', onViewport);
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', onPointerEnd);
  root.addEventListener('pointercancel', onPointerEnd);

  if (net) startOnline();
  else goHome();
  document.fonts?.ready.then(() => !destroyed && layout());
  raf = requestAnimationFrame(frame);

  return {
    restart() {
      if (net) {
        if (isHost && match) startMatch();
        return;
      }
      if (mode === 'demo') goHome();
      else again();
    },
    setPaused(v) {
      if (net) return; // the others keep playing
      paused = Boolean(v);
      clearSwipes();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      clearInterval(syncTimer);
      timers = [];
      offs.forEach((off) => off());
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', clearSwipes);
      window.removeEventListener('orientationchange', onViewport);
      window.visualViewport?.removeEventListener('resize', onViewport);
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    inspect: () => ({ screen, mode, sim, cfg, match, settings, phase, paused, queue: queue.length }),
    act,
  };
}
