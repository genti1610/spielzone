// Snake: the journey (30 levels), the endless garden with turbo and combos, and rounds for several
// snakes on one device or online. Rules: snake/sim.js, levels: snake/levels.js, drawing: snake/scene.js,
// markup: snake/ui.js. This file is the flow: screens, input, clock, scores, online rounds.
import { isTouch } from './engine.js';
import { createSim, dirIndex, RULES, DIFFICULTIES, rulesConflict, COMBO_TIME } from './snake/sim.js';
import { LEVELS, transpose, levelConfig } from './snake/levels.js';
import { createScene, PAINTS, THEME_IDS, TINTS } from './snake/scene.js';
import { packSim, unpackSim, flipEvents, backgroundClock } from './snake/net.js';
import * as ui from './snake/ui.js';

const KEY = { settings: 'spielzone_snake_settings', journey: 'spielzone_snake_reise', best: 'spielzone_snake_rekorde' };
const TURBO = 1.6;
const DEFAULTS = {
  difficulty: 'normal', paint: 'blau', dpad: false, rules: [], size: 'm', speed: 'normal', foods: 1,
  who: 'bots', bots: 2, skill: 'normal', fill: 0, kind: 'last', rounds: 3, vspeed: 'normal', vsize: 'l', extras: [],
};
const BOTS = ['Lotte', 'Bruno', 'Mina', 'Oskar', 'Frieda', 'Anton', 'Pauli'];
const STAGE_NEWS = { hedge: 'Neue Hecken', rain: 'Apfelregen!', igel: 'Ein Igel zieht los', mole: 'Maulwürfe!', dusk: 'Es wird dunkel', portal: 'Neue Brunnen', poison: 'Giftpilze!', badger: 'Der Dachs kommt!' };

const read = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: nothing persists */
  }
};

function cleanSettings(raw) {
  const s = { ...DEFAULTS, ...raw };
  const one = (key, list) => list.includes(s[key]) || (s[key] = DEFAULTS[key]);
  one('difficulty', Object.keys(DIFFICULTIES));
  one('paint', PAINTS.map((p) => p.id));
  one('size', Object.keys(ui.SIZES));
  one('vsize', Object.keys(ui.SIZES));
  one('speed', Object.keys(ui.SPEEDS));
  one('vspeed', Object.keys(ui.SPEEDS));
  one('foods', [1, 3, 5, 'rnd']);
  one('who', ['bots', 'duo']);
  one('bots', [1, 2, 3, 5]);
  one('fill', [0, 4, 6, 8]);
  one('skill', ['easy', 'normal', 'hard']);
  one('kind', ['last', 'harvest']);
  one('rounds', [1, 3, 5, 7]);
  s.dpad = Boolean(s.dpad);
  const ids = RULES.map((r) => r.id);
  s.rules = [...new Set(Array.isArray(s.rules) ? s.rules : [])].filter((id) => ids.includes(id));
  s.rules = s.rules.filter((id, i) => !s.rules.slice(0, i).some((o) => rulesConflict(o, id)));
  s.extras = [...new Set(Array.isArray(s.extras) ? s.extras : [])].filter((id) => ui.EXTRAS.includes(id));
  return s;
}

export function mountSnake(container, { onScore = () => {}, sound, net } = {}) {
  const isHost = !net || net.isHost;
  const touch = isTouch();
  const root = document.createElement('div');
  root.className = 'snk';
  root.tabIndex = -1;
  root.innerHTML = `<style>${ui.CSS}</style>`;
  container.appendChild(root);
  const scene = createScene(root);
  const el = (cls, parent = root) => {
    const node = document.createElement('div');
    node.className = cls;
    parent.appendChild(node);
    return node;
  };
  const labels = el('snk-labels');
  const hud = el('snk-hud');
  const banner = el('snk-banner');
  const countBox = el('snk-count');
  const pad = el('snk-pad');
  const turboBtn = document.createElement('button');
  turboBtn.type = 'button';
  turboBtn.className = 'snk-turbo';
  turboBtn.innerHTML = `${ui.ICONS.bolt}Turbo`;
  root.appendChild(turboBtn);
  const panel = el('snk-panel');
  const card = el('snk-card');
  pad.innerHTML = [[51, 0, 90], [51, 102, -90], [0, 51, 0], [102, 51, 180]].map(([x, y, r]) => `<i style="left:${x}px;top:${y}px"><span style="transform:rotate(${r}deg)">${ui.ICONS.back}</span></i>`).join('');

  let settings = cleanSettings(read(KEY.settings, {}));
  let journey = read(KEY.journey, {});
  let bests = read(KEY.best, {});

  let screen = 'home'; // home | map | custom | together | ready | count | play | over | between | final | wait
  let mode = 'demo'; // demo | journey | endless | custom | match
  let sim = null;
  let cfg = null;
  let levelAt = 0;
  let tries = 0;
  let phase = 0; // progress of the current step, 0..1
  let grace = 0;
  let turbo = false;
  let turboKey = false;
  let turboPointer = null;
  let paused = false;
  let destroyed = false;
  let overAt = 0;
  let shownEnd = false;
  let ready = [false, false];
  let timers = [];
  let startBest = 0;
  const offs = [];

  const later = (t, fn) => timers.push({ t, fn });
  const tone = (...a) => sound?.tone?.(...a);
  const noise = (...a) => sound?.noise?.(...a);
  const click = () => sound?.click?.();
  const melody = (list, gap, type = 'triangle', vol = 0.075) => list.forEach((f, i) => later(i * gap, () => tone(f, gap * 1.6, type, vol)));
  // Wooden toys: short knocks and a xylophone
  const cues = {
    go: () => tone(420, 0.05, 'triangle', 0.06, 630),
    eat: (n) => {
      const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, n)] / 12);
      noise(0.03, 0.05, 2600);
      tone(f, 0.09, 'triangle', 0.085);
      later(0.06, () => tone(f * 1.5, 0.08, 'sine', 0.045));
    },
    crash: () => {
      noise(0.12, 0.11, 420);
      tone(170, 0.2, 'triangle', 0.12, 60);
      later(0.12, () => tone(920, 0.07, 'sine', 0.04, 700));
      later(0.24, () => tone(760, 0.09, 'sine', 0.035, 560));
    },
  };

  const saveSettings = () => write(KEY.settings, settings);
  const portrait = () => root.clientHeight > root.clientWidth * 1.08;
  const paintOf = (id) => PAINTS.find((p) => p.id === id) || PAINTS[0];

  /* ---------------- layout ---------------- */

  const inPlay = () => ['ready', 'count', 'play', 'over', 'between', 'final'].includes(screen);

  function layout() {
    const W = root.clientWidth;
    const H = root.clientHeight;
    const side = W > H * 1.08;
    root.classList.toggle('is-side', side);
    root.classList.toggle('is-low', !side);
    const playing = inPlay();
    const solo = playing && ['journey', 'endless', 'custom'].includes(mode);
    turboBtn.hidden = !(touch && solo);
    pad.hidden = !(settings.dpad && playing && !(mode === 'match' && cfg?.duo));
    pad.style.bottom = side ? `${Math.max(8, (H - 56 - 156) / 3)}px` : '12px';
    let box;
    if (playing) {
      box = { top: 62, bottom: 8, left: 8, right: 8 };
      if (side) {
        if (!pad.hidden) box.left = 176;
        if (!turboBtn.hidden) box.right = 104;
      } else if (!pad.hidden) box.bottom = 180;
      else if (!turboBtn.hidden) box.bottom = 100;
      if (!turboBtn.hidden) turboBtn.style.bottom = side ? `${Math.round(H * 0.18)}px` : pad.hidden ? '14px' : '48px';
      // the intro sign gets its own strip, so it never covers the board or the controls
      if (!banner.hidden && H > 430) {
        if (side) box.bottom = banner.offsetHeight + 26;
        else box.top += banner.offsetHeight + 8;
      }
    } else if (panel.hidden) box = { top: 12, bottom: 12, left: 12, right: 12 };
    else {
      const r = panel.getBoundingClientRect();
      const o = root.getBoundingClientRect();
      box = side ? { left: r.right - o.left + 14, right: 14, top: 14, bottom: 14 } : { left: 10, right: 10, top: 12, bottom: o.bottom - r.top + 12 };
    }
    scene.setInsets(box, playing ? undefined : 0.72);
  }

  function openPanel(html, cls) {
    const top = panel.querySelector('.snk-scroll')?.scrollTop || 0;
    const same = panel.dataset.kind === screen;
    panel.className = `snk-panel ${cls}`;
    panel.innerHTML = html;
    panel.dataset.kind = screen;
    panel.hidden = false;
    card.hidden = true;
    const scroll = panel.querySelector('.snk-scroll');
    if (scroll && same) scroll.scrollTop = top;
  }

  const dropToast = () => root.querySelector('.snk-toast')?.remove();

  function hidePlayUi() {
    dropToast();
    hud.hidden = true;
    banner.hidden = true;
    countBox.hidden = true;
    labels.replaceChildren();
    tags = [];
  }

  /* ---------------- screens ---------------- */

  const nextLevel = () => {
    for (let i = 0; i < LEVELS.length; i++) if (!((journey[i + 1]?.s || 0) & 1) && !journey[i + 1]?.skip) return i;
    return Math.min(LEVELS.length - 1, Number(journey.last) || 0);
  };
  const totalStars = () => LEVELS.reduce((n, l, i) => n + [1, 2, 4].filter((b) => (journey[i + 1]?.s || 0) & b).length, 0);
  const customKey = () => `regeln:${settings.rules.slice().sort().join('+') || 'pur'}|${settings.size}|${settings.speed}|${settings.foods}`;
  const customLabel = () => (settings.rules.length ? settings.rules.map((id) => RULES.find((r) => r.id === id).name).join(', ') : 'Snake pur');

  function gridFor(size) {
    const [, a, b] = ui.SIZES[size];
    return portrait() ? { cols: b, rows: a } : { cols: a, rows: b };
  }

  /** The living backdrop: a bot plays the rules that are selected right now. */
  function demo(kind) {
    mode = 'demo';
    phase = 0;
    timers = [];
    if (kind === 'together') {
      const n = net ? Math.max(2, lineup().length) : settings.who === 'duo' ? 2 : settings.bots + 1;
      cfg = { ...gridFor(settings.vsize), flags: settings.extras, foods: n + 1, rate: ui.SPEEDS[settings.vspeed][1], snakes: Array.from({ length: n }, () => ({ ai: 'normal' })), rules: 'harvest' };
    } else if (kind === 'custom') cfg = { ...gridFor(settings.size), flags: settings.rules, foods: settings.foods, rate: ui.SPEEDS[settings.speed][1], snakes: [{ ai: 'hard' }] };
    else cfg = { ...gridFor('s'), flags: [], foods: 2, rate: 5, snakes: [{ ai: 'hard' }] };
    sim = createSim(cfg);
    scene.show(sim, { theme: 'wiese', paints: kind === 'together' ? seatPaints(cfg.snakes.length) : [paintOf(settings.paint)], me: 0, dark: false, lantern: 'mine' });
  }

  function goHome() {
    screen = 'home';
    hidePlayUi();
    demo('home');
    openPanel(ui.homeHtml({ next: nextLevel(), total: totalStars(), difficulty: settings.difficulty, best: Number(bests[settings.difficulty]) || 0 }), 'is-home');
    layout();
    onScore(0);
    focusMain(panel);
  }

  function goMap() {
    const fresh = screen !== 'map';
    screen = 'map';
    hidePlayUi();
    if (fresh) demo('home');
    let open = 0;
    LEVELS.forEach((l, i) => ((journey[i + 1]?.s || 0) & 1 || journey[i + 1]?.skip) && (open = Math.max(open, i + 1)));
    openPanel(ui.mapHtml({ done: journey, open: Math.min(open + 1, LEVELS.length - 1) === 1 && !open ? 0 : Math.min(open, LEVELS.length - 1) }), 'is-paper');
    layout();
    focusMain(panel);
    panel.querySelector('[data-main]')?.scrollIntoView({ block: 'center' });
  }

  function goCustom(rebuild = true) {
    screen = 'custom';
    hidePlayUi();
    if (rebuild) demo('custom');
    const conflict = (id) => settings.rules.some((o) => o !== id && rulesConflict(o, id));
    const best = settings.rules.includes('peace') ? 'Friedlich zählt nicht als Rekord' : `Rekord ${Number(bests[customKey()]) || 0}`;
    openPanel(ui.customHtml({ s: settings, conflict, label: customLabel(), best }), 'is-paper');
    layout();
  }

  function goTogether(rebuild = true) {
    screen = net && !isHost ? 'wait' : 'together';
    match = null;
    hidePlayUi();
    if (rebuild) demo('together');
    const people = net ? lineup().map((p, i) => ({ name: p.name, paint: PAINTS[i], me: p.id === net.selfId })) : [];
    const canOnline = Boolean(onlineButton());
    openPanel(ui.togetherHtml({ s: net && !isHost ? { ...settings, ...shared, dpad: settings.dpad } : settings, online: Boolean(net), isHost, people, touch, canOnline }), 'is-paper');
    layout();
    onScore(0);
  }

  // The portal's own button opens the online room for this game.
  const onlineButton = () => (net ? null : document.querySelector('#player-online-btn:not(.hidden)'));

  function focusMain(node) {
    if (touch) root.focus({ preventScroll: true });
    else node.querySelector('[data-main]')?.focus({ preventScroll: true });
  }

  /* ---------------- solo runs ---------------- */

  function beginRun() {
    phase = 0;
    grace = 0;
    timers = [];
    overAt = 0;
    shownEnd = false;
    ready = [false, false];
    swipes.clear();
    setTurbo(false);
    dropToast();
    panel.hidden = true;
    card.hidden = true;
    countBox.hidden = true;
    labels.replaceChildren();
    tags = [];
    hud.hidden = false;
    hud.dataset.sig = '';
    onScore(0);
    root.focus({ preventScroll: true });
  }

  function startLevel(i) {
    if (levelAt !== i || mode !== 'journey') tries = 0;
    levelAt = i;
    journey.last = i;
    write(KEY.journey, journey);
    mode = 'journey';
    screen = 'ready';
    const level = portrait() ? transpose(LEVELS[i]) : LEVELS[i];
    cfg = levelConfig(level);
    sim = createSim(cfg);
    scene.show(sim, { theme: THEME_IDS[level.world - 1], paints: [paintOf(settings.paint), PAINTS[3]], me: 0, dark: false, lantern: 'mine' });
    beginRun();
    say(`Stufe ${i + 1}: ${level.name}`, level.hint);
    layout();
  }

  function startEndless() {
    mode = 'endless';
    screen = 'ready';
    cfg = { ...gridFor('m'), endless: settings.difficulty, foods: settings.difficulty === 'soft' ? 2 : 1, snakes: [{ ai: null }] };
    sim = createSim(cfg);
    startBest = Number(bests[settings.difficulty]) || 0;
    scene.show(sim, { theme: 'wiese', paints: [paintOf(settings.paint)], me: 0, dark: false, lantern: 'mine' });
    beginRun();
    say(`Endlos, ${DIFFICULTIES[settings.difficulty].name}`, 'Schnell hintereinander fressen gibt bis zu sechsfache Punkte.');
    layout();
  }

  function startCustom() {
    mode = 'custom';
    screen = 'ready';
    cfg = { ...gridFor(settings.size), flags: settings.rules, foods: settings.foods, rate: ui.SPEEDS[settings.speed][1], snakes: [{ ai: null }] };
    sim = createSim(cfg);
    startBest = Number(bests[customKey()]) || 0;
    scene.show(sim, { theme: 'wiese', paints: [paintOf(settings.paint)], me: 0, dark: false, lantern: 'mine' });
    beginRun();
    say(customLabel(), settings.rules.length === 1 ? RULES.find((r) => r.id === settings.rules[0]).desc : '');
    layout();
  }

  function say(title, text) {
    const start = cfg.duo ? (touch ? 'Beide wischen zum Start' : 'Beide drücken eine Richtung') : touch ? 'Wisch in eine Richtung' : 'Drück eine Pfeiltaste. Shift ist Turbo.';
    banner.innerHTML = `<b></b><span></span><em>${start}</em>`;
    banner.firstChild.textContent = title;
    banner.children[1].textContent = text || '';
    banner.hidden = false;
  }

  function toast(text) {
    dropToast();
    const node = el('snk-toast');
    node.textContent = text;
    later(2.2, () => node.remove());
  }

  function again() {
    if (mode === 'journey') startLevel(levelAt);
    else if (mode === 'endless') startEndless();
    else if (mode === 'custom') startCustom();
    else if (mode === 'match' && isHost) startMatch();
  }

  /** Reports the running score; friendly runs cannot end and would make any record meaningless. */
  function report() {
    if (mode === 'match') {
      if (match && match.me >= 0) onScore(match.apples[match.me] + (screen === 'between' || screen === 'final' ? 0 : sim.snakes[match.me]?.apples || 0));
      return;
    }
    if (sim.peace || mode === 'demo') return;
    const { score } = sim.snakes[0];
    onScore(score);
    const key = mode === 'endless' ? settings.difficulty : mode === 'custom' ? customKey() : null;
    if (key && score > (Number(bests[key]) || 0)) {
      bests[key] = score;
      write(KEY.best, bests);
    }
  }

  function finishLevel() {
    const level = LEVELS[levelAt];
    const s = sim.snakes[0];
    const won = sim.result === 'win';
    if (!won) {
      tries += 1;
      showCard(ui.levelEndHtml({ level, won, reason: sim.result === 'rival' ? 'rival' : s.crash?.reason, last: levelAt === LEVELS.length - 1, tries }));
      return;
    }
    const time = sim.clock;
    const bits = 1 | (time <= level.par ? 2 : 0) | (sim.bonusTaken ? 4 : 0);
    s.score += 50 * level.world + Math.max(0, Math.ceil(level.par - time)) * 5 * level.world;
    report();
    const old = journey[levelAt + 1] || {};
    const all = (old.s || 0) | bits;
    journey[levelAt + 1] = { s: all, t: Math.min(old.t || 9999, Math.round(time * 10) / 10), p: Math.max(old.p || 0, s.score) };
    write(KEY.journey, journey);
    tries = 0;
    showCard(ui.levelEndHtml({ level, won, bits: all, fresh: bits & ~(old.s || 0), time, points: s.score, last: levelAt === LEVELS.length - 1 }));
    [1, 2, 4].filter((b) => all & b).forEach((b, i) => later(0.25 + i * 0.22, () => tone([523, 659, 880][i], 0.16, 'triangle', 0.09)));
  }

  function showCard(html) {
    card.innerHTML = html;
    card.hidden = false;
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    focusMain(card);
  }

  function showEnd() {
    shownEnd = true;
    if (mode === 'journey') return finishLevel();
    const s = sim.snakes[0];
    const won = sim.result === 'win';
    showCard(ui.endlessEndHtml({
      title: won ? 'Alles voll!' : 'Runde vorbei', reason: won ? 'Mehr Schlange passt nicht in den Garten.' : ui.reasonText(s.crash?.reason), points: s.score, stage: mode === 'endless' ? sim.stage : 0, apples: s.apples,
      best: sim.peace ? null : Math.max(startBest, s.score), isNew: !sim.peace && s.score > startBest && s.score > 0,
    }));
  }

  /* ---------------- rounds with several snakes ---------------- */

  let match = null; // { roster: [{ id, name, ai }], round, points, apples, gains, me, options }
  let shared = {}; // guests: the host's settings
  let count = 0;
  let wait = 0;
  let clockAt = 0;
  let stepAt = 0;
  let wallsSent = -1;
  let queue = []; // guests: snapshots waiting for the running step to finish
  let syncTimer = 0;
  let flip = false; // guests: board mirrored to match the way this screen is held

  const present = () => net.players().filter((p) => p.connected);
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  function lineup() {
    const list = present().slice(0, 8).map((p) => ({ id: p.id, name: String(p.name).slice(0, 16), ai: null }));
    const s = isHost ? settings : { ...settings, ...shared };
    const want = Math.max(s.fill, list.length < 2 ? 2 : 0);
    for (let i = 0; list.length < want && i < BOTS.length; i++) list.push({ id: `bot${i}`, name: BOTS[i], ai: s.skill });
    return list;
  }
  /** Local rounds keep the own paint; the others take what is left. */
  function seatPaints(n) {
    if (net) return PAINTS.slice(0, n);
    const own = paintOf(settings.paint);
    return [own, ...PAINTS.filter((p) => p.a && p !== own)].slice(0, n);
  }

  function startMatch() {
    const duo = !net && settings.who === 'duo';
    const roster = net ? lineup() : duo ? [{ id: 'p1', name: 'Links', ai: null }, { id: 'p2', name: 'Rechts', ai: null }]
      : [{ id: 'p1', name: 'Du', ai: null }, ...BOTS.slice(0, settings.bots).map((name, i) => ({ id: `bot${i}`, name, ai: settings.skill }))];
    if (duo && !touch) [roster[0].name, roster[1].name] = ['WASD', 'Pfeile'];
    if (duo && touch && portrait()) [roster[0].name, roster[1].name] = ['Oben', 'Unten'];
    const { kind, rounds, vspeed, vsize, extras } = settings;
    match = { roster, duo, round: 0, rounds, points: roster.map(() => 0), apples: roster.map(() => 0), gains: [], me: net ? roster.findIndex((r) => r.id === net.selfId) : 0, kind, options: { vspeed, vsize, extras } };
    startRound();
  }

  function startRound() {
    match.round += 1;
    match.serial = (match.serial || 0) + 1;
    const n = match.roster.length;
    const o = match.options;
    const up = portrait();
    const [, a, b] = ui.SIZES[o.vsize];
    cfg = {
      cols: up ? b : a, rows: up ? a : b, flags: o.extras, foods: Math.max(2, Math.ceil(n * 0.8)), rate: ui.SPEEDS[o.vspeed][1], rules: match.kind, duo: match.duo,
      snakes: match.roster.map((r) => ({ ai: r.ai })), shrinkAt: match.kind === 'last' ? 45 : 0, limit: match.kind === 'harvest' ? 75 : 0,
    };
    // the start rows rotate, so nobody keeps the same corner
    sim = createSim(cfg);
    seats();
    openRound();
    count = 3.2;
    screen = 'count';
    clockAt = 0;
    layout();
    cues.go();
    sendFull();
  }

  function openRound() {
    mode = 'match';
    scene.show(sim, { theme: THEME_IDS[(match.round - 1) % (match.options.extras.includes('light') ? 1 : 3)], paints: seatPaints(match.roster.length), me: match.me, dark: false, lantern: match.duo ? 'all' : 'mine' });
    beginRun();
    banner.hidden = false;
    banner.innerHTML = `<b>Runde ${match.round} von ${match.rounds}</b><span>${match.kind === 'last' ? 'Letzte Schlange gewinnt' : 'Meiste Äpfel gewinnt'}</span><em>${match.me < 0 ? 'Du schaust diese Runde zu' : 'Richtung schon jetzt wählen'}</em>`;
  }

  /** Bots drive for people who are gone and hand the wheel back when they return. */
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
    const n = rank.length;
    match.gains = [];
    for (const r of rank) {
      const gain = match.kind === 'last' ? rank.filter((o) => o.place > r.place).length : r.apples;
      match.gains[r.index] = gain;
      match.points[r.index] += gain;
      match.apples[r.index] += r.apples;
    }
    match.winner = n > 1 && rank[0].place === rank[1].place ? -1 : rank[0].index;
    screen = match.round >= match.rounds ? 'final' : 'between';
    wait = screen === 'final' ? 0 : 5;
    overAt = 0;
    shownEnd = false;
    sendFull();
  }

  function showRanking() {
    shownEnd = true;
    report();
    const final = screen === 'final';
    const order = match.roster.map((r, i) => i).sort((a, b) => match.points[b] - match.points[a] || match.apples[b] - match.apples[a]);
    const tie = (a, b) => match.points[a] === match.points[b] && match.apples[a] === match.apples[b];
    let place = 1;
    const paints = seatPaints(order.length);
    const rows = order.map((i, at) => {
      if (at && !tie(i, order[at - 1])) place = at + 1;
      return { place, name: match.roster[i].name, me: i === match.me && !match.duo, apples: match.apples[i], points: match.points[i], gain: match.gains[i] || 0, paint: paints[i] };
    });
    const who = final ? (rows[1]?.place === 1 ? -1 : order[0]) : match.winner;
    const title = who < 0 ? 'Unentschieden' : !match.duo && who === match.me ? (final ? 'Du gewinnst!' : 'Runde für dich!') : final ? `${match.roster[who].name} gewinnt` : `Runde für ${match.roster[who].name}`;
    showCard(ui.rankingHtml({ title, text: final ? `Nach ${match.rounds} ${match.rounds === 1 ? 'Runde' : 'Runden'}` : `Runde ${match.round} von ${match.rounds}, gleich geht es weiter`, rows, final, isHost, online: Boolean(net) }));
    if (who === match.me || match.duo) melody([523, 659, 784, 1047], 0.09);
    else melody([523, 440, 392], 0.12);
  }

  /** One beat of a match: countdown, steps, pause between rounds. Runs on the host (or locally). */
  function matchTick(dt) {
    if (screen === 'count') {
      count -= dt;
      if (count > 0) return;
      screen = 'play';
      phase = 1;
      banner.hidden = true;
      layout();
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
        net.send('sk-step', { r: match.serial, s: snap, e: sim.events });
      }
      handleEvents();
      if (sim.over) endRound();
    }
    if (guard <= 0) phase = 0;
  }

  const publicSettings = () => ({ kind: settings.kind, rounds: settings.rounds, vspeed: settings.vspeed, vsize: settings.vsize, extras: settings.extras, fill: settings.fill, skill: settings.skill });

  function fullState() {
    if (screen === 'together' || !match) return { phase: 'setup', settings: publicSettings() };
    return { phase: screen, settings: publicSettings(), match: { ...match, me: undefined }, cfg: { ...cfg, snakes: undefined }, count, snap: packSim(sim, true) };
  }
  function sendFull(to) {
    if (net && isHost) net.send('sk-full', fullState(), to);
  }

  function guestFull(d) {
    if (!d || typeof d.phase !== 'string') return;
    clearInterval(syncTimer);
    shared = d.settings || {};
    queue = [];
    if (d.phase === 'setup') {
      const fresh = screen !== 'wait';
      goTogether(fresh || JSON.stringify([shared.vsize, shared.extras, lineup().length]) !== lastDemo);
      lastDemo = JSON.stringify([shared.vsize, shared.extras, lineup().length]);
      return;
    }
    const turned = d.cfg.cols !== d.cfg.rows && portrait() !== d.cfg.rows > d.cfg.cols;
    const fresh = !match || match.serial !== d.match.serial || match.round !== d.match.round || turned !== flip;
    flip = turned;
    match = { ...d.match, me: d.match.roster.findIndex((r) => r.id === net.selfId) };
    cfg = d.cfg;
    const next = unpackSim(d.snap, cfg, sim, flip);
    count = d.count;
    if (fresh) {
      sim = next;
      openRound();
      if (d.phase === 'count') cues.go();
    } else takeSnapshot(d.snap, []);
    if (screen !== d.phase) {
      screen = d.phase;
      overAt = 0;
      shownEnd = false;
    }
    banner.hidden = screen !== 'count';
    layout();
  }
  let lastDemo = '';
  let heardAt = 0;

  function takeSnapshot(snap, events) {
    const old = sim;
    const mine = old?.snakes[match.me];
    sim = unpackSim(snap, cfg, old, flip);
    const s = sim.snakes[match.me];
    // the eyes keep looking where I steered until the turn has happened
    if (s && mine?.queue.length && (mine.queue[0].x !== s.dir.x || mine.queue[0].y !== s.dir.y) && mine.queue[0].x * s.dir.x + mine.queue[0].y * s.dir.y === 0) s.queue = mine.queue;
    sim.events = flipEvents(events || [], flip);
    stepAt = performance.now();
    scene.update(sim);
    handleEvents();
  }

  function guestFrame() {
    const t = (performance.now() - stepAt) * cfg.rate / 1000;
    if (queue.length && (t >= 0.8 || queue.length > 2 || screen === 'count')) {
      const next = queue.shift();
      if (screen === 'count') {
        screen = 'play';
        banner.hidden = true;
        layout();
      }
      takeSnapshot(next.s, next.e);
    }
    return Math.min(1, (performance.now() - stepAt) * cfg.rate / 1000);
  }

  function startOnline() {
    if (isHost) {
      offs.push(
        net.on('sk-hello', (d, from) => sendFull(from)),
        net.on('sk-dir', (d, from) => {
          const i = match?.roster.findIndex((r) => r.id === from) ?? -1;
          if (i < 0 || d?.r !== match.serial || dirIndex(d.x, d.y) < 0) return;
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
    } else {
      offs.push(
        net.on('sk-full', (d, from) => {
          if (from !== hostId()) return;
          heardAt = performance.now();
          guestFull(d);
        }),
        net.on('sk-step', (d, from) => {
          if (from !== hostId() || !match || d?.r !== match.serial) return;
          heardAt = performance.now();
          queue.push(d);
          if (document.hidden && queue.length > 3) takeSnapshot((queue = queue.slice(-1))[0].s, []);
        }),
      );
      goTogether();
      const ask = () => net.send('sk-hello', {}, hostId());
      ask();
      syncTimer = setInterval(ask, 1000);
      // after a dropped connection steps are missing: ask for the full state again
      const watch = setInterval(() => {
        const quiet = performance.now() - heardAt;
        if (heardAt && screen !== 'wait' && screen !== 'final' && quiet > (screen === 'play' ? 1500 : 7000)) {
          heardAt = performance.now();
          ask();
        }
      }, 500);
      offs.push(() => clearInterval(watch));
    }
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
    if (screen === 'play' && sim.turn(i, x, y)) grace = 0;
  }

  function direction(player, x, y) {
    if (paused || !sim || mode === 'demo') return;
    if (mode === 'match') {
      const i = match.duo ? player : match.me;
      if (i < 0) return;
      if (isHost) steer(i, x, y);
      else if (screen === 'play' || screen === 'count') {
        net.send('sk-dir', { r: match.serial, x: flip ? y : x, y: flip ? x : y }, hostId());
        const s = sim.snakes[i];
        if (s && x * s.dir.x + y * s.dir.y === 0) s.queue = [{ x, y }];
      }
      return;
    }
    if (screen === 'ready') {
      if (!sim.orient(0, x, y)) return;
      screen = 'play';
      phase = 0.7;
      banner.hidden = true;
      cues.go();
      layout();
    } else steer(0, x, y);
  }

  function setTurbo(on) {
    turbo = on;
    turboBtn.classList.toggle('on', on);
  }

  const KEYS = { ArrowRight: [1, 1, 0], ArrowLeft: [1, -1, 0], ArrowDown: [1, 0, 1], ArrowUp: [1, 0, -1], KeyD: [0, 1, 0], KeyA: [0, -1, 0], KeyS: [0, 0, 1], KeyW: [0, 0, -1] };

  function onKeyDown(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const map = KEYS[e.code] || KEYS[e.key];
    const confirm = e.key === 'Enter' || e.key === ' ';
    const layer = !card.hidden ? card : !panel.hidden ? panel : null;
    if (layer) {
      if (map) {
        e.preventDefault();
        moveFocus(layer, map[1], map[2]);
      } else if (confirm && !(e.target instanceof Element && layer.contains(e.target) && e.target.tagName === 'BUTTON')) {
        e.preventDefault();
        if (!e.repeat) layer.querySelector('[data-main]')?.click();
      } else if (confirm && e.repeat) e.preventDefault();
      else if (e.key === 'Backspace') layer.querySelector('[data-act="home"]')?.click();
      return;
    }
    if (map) {
      e.preventDefault();
      if (!e.repeat) direction(map[0], map[1], map[2]);
    } else if (e.key === 'Shift' || e.key === ' ') {
      e.preventDefault();
      turboKey = true;
      setTurbo(true);
    } else if (e.code === 'KeyM' && !e.shiftKey) act('menu');
    else if (confirm) e.preventDefault();
  }
  function onKeyUp(e) {
    if (e.key !== 'Shift' && e.key !== ' ') return;
    turboKey = false;
    setTurbo(turboPointer !== null);
  }

  /** Arrow keys move the focus to the nearest button in that direction. */
  function moveFocus(layer, dx, dy) {
    const buttons = [...layer.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent);
    const current = buttons.includes(document.activeElement) ? document.activeElement : null;
    if (!current) {
      (layer.querySelector('[data-main]') || buttons[0])?.focus();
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
      const c = along + (Math.abs((p.x - from.x) * dy) + Math.abs((p.y - from.y) * dx)) * 2.5;
      if (c < cost) {
        best = b;
        cost = c;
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
    if (Number(pad.dataset.d) === d) return;
    pad.dataset.d = d;
    [...pad.children].forEach((n, i) => n.classList.toggle('on', i === d));
    direction(0, ...[[0, -1], [0, 1], [-1, 0], [1, 0]][d]);
  }

  function onPointerDown(e) {
    if (paused || e.target.closest?.('.snk-panel,.snk-card,.snk-menu')) return;
    if (e.target.closest?.('.snk-turbo')) {
      e.preventDefault();
      turboPointer = e.pointerId;
      setTurbo(true);
      return;
    }
    if (!inPlay()) return;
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
    swipes.delete(e.pointerId);
    pad.dataset.d = '';
    for (const n of pad.children) n.classList.remove('on');
    if (e.pointerId === turboPointer) {
      turboPointer = null;
      setTurbo(turboKey);
    }
  }
  function onBlur() {
    turboKey = false;
    turboPointer = null;
    swipes.clear();
    setTurbo(false);
  }

  /* ---------------- buttons ---------------- */

  function act(name, data = {}) {
    if (name === 'home') return goHome();
    if (name === 'map') return goMap();
    if (name === 'journey') return startLevel(nextLevel());
    if (name === 'level') return startLevel(Number(data.v));
    if (name === 'next') return startLevel(Math.min(LEVELS.length - 1, levelAt + 1));
    if (name === 'skip') {
      journey[levelAt + 1] = { ...journey[levelAt + 1], skip: true };
      return startLevel(levelAt + 1);
    }
    if (name === 'endless') return startEndless();
    if (name === 'custom') return goCustom();
    if (name === 'custom-go') return startCustom();
    if (name === 'together' || name === 'setup') {
      goTogether();
      return sendFull();
    }
    if (name === 'online') return onlineButton()?.click();
    if (name === 'match') return startMatch();
    if (name === 'again') return again();
    if (name === 'menu') {
      if (net) return isHost && inPlay() ? act('setup') : undefined;
      return mode === 'journey' ? goMap() : mode === 'custom' ? goCustom() : mode === 'match' ? goTogether() : goHome();
    }
    if (name === 'diff') {
      settings.difficulty = data.v;
      saveSettings();
      return startEndless();
    }
    if (name === 'rule') {
      settings.rules = settings.rules.includes(data.v) ? settings.rules.filter((r) => r !== data.v) : [...settings.rules, data.v];
    } else if (name === 'extra') {
      settings.extras = settings.extras.includes(data.v) ? settings.extras.filter((r) => r !== data.v) : [...settings.extras, data.v];
    } else if (name === 'set') {
      const raw = data.v;
      settings[data.k] = raw === 'true' ? true : raw === 'false' ? false : /^\d+$/.test(raw) ? Number(raw) : raw;
    } else return undefined;
    settings = cleanSettings(settings);
    saveSettings();
    const again2 = `[data-act="${name}"][data-v="${data.v}"]${data.k ? `[data-k="${data.k}"]` : ''}`;
    if (screen === 'custom') goCustom(!['dpad', 'paint'].includes(data.k));
    else goTogether(['who', 'bots', 'vsize', 'vspeed', 'fill'].includes(data.k) || name === 'extra');
    if (data.k === 'paint') scene.options({ paints: [paintOf(settings.paint)] });
    if (net && isHost) sendFull();
    if (!touch) panel.querySelector(again2)?.focus({ preventScroll: true });
    return undefined;
  }

  function onClick(e) {
    const b = e.target.closest?.('button[data-act]');
    if (!b || paused || !root.contains(b)) return;
    click();
    act(b.dataset.act, b.dataset);
  }

  /* ---------------- events, popups, HUD ---------------- */

  function pop(x, y, text) {
    if (labels.childElementCount > 24) return;
    const p = scene.project(x, y);
    const node = el('snk-pop', labels);
    node.style.transform = `translate(${p.x}px,${p.y}px)`;
    node.innerHTML = '<i></i>';
    node.firstChild.textContent = text;
    later(0.95, () => node.remove());
  }

  function handleEvents() {
    const own = (e) => mode !== 'demo' && (mode !== 'match' || match.duo || e.snake === match.me);
    const loud = mode !== 'demo';
    for (const e of sim.events) {
      const mine = own(e);
      if (e.type === 'eat' || e.type === 'gold' || e.type === 'honey') {
        scene.gulp(e.snake);
        scene.burst(e.x, e.y, e.type === 'eat' ? ['#d8291f', '#fff3d9', '#5da32c'] : ['#f6b81c', '#fff3d9'], e.type === 'eat' ? 10 : 18);
        if (mine) {
          if (e.type === 'eat') cues.eat(sim.combo ? sim.combo - 1 : sim.snakes[e.snake].apples % 6);
          else melody([659, 880, 1175], 0.06);
          pop(e.x, e.y, `+${e.points}${e.combo > 1 && mode === 'endless' ? ` ×${e.combo}` : ''}`);
        }
      } else if (e.type === 'bonus') {
        scene.burst(e.x, e.y, ['#f6b81c', '#8a4a22', '#fff3d9'], 26, 1.3);
        pop(e.x, e.y, 'Eichel!');
        melody([784, 988, 1175, 1568], 0.07);
      } else if (e.type === 'crash') {
        scene.burst(e.x, e.y, ['#ffd23c', '#fff3d9', '#c22d20'], 16, 1.2);
        if (mine) {
          scene.shake(1);
          cues.crash();
        } else if (loud) noise(0.08, 0.05, 500);
      } else if (e.type === 'wall') {
        scene.wallRise(e.x, e.y);
        if (loud) tone(150, 0.05, 'triangle', 0.035, 110);
      } else if (e.type === 'portal') {
        scene.burst(e.x, e.y, TINTS[e.color], 10);
        if (mine) tone(300, 0.16, 'sine', 0.07, 900);
      } else if (e.type === 'unlock') {
        scene.burst(e.x, e.y, TINTS[e.color], 18);
        if (loud) melody([660, 990], 0.07);
      } else if (e.type === 'push') {
        if (loud) noise(0.06, 0.06, 380);
      } else if (e.type === 'deliver') {
        scene.burst(e.x, e.y, ['#d59a4f', '#f6b81c'], 20);
        if (loud) {
          pop(e.x, e.y, `+${e.points}`);
          melody([392, 523, 659], 0.07);
        }
      } else if (e.type === 'gate') {
        if (loud) {
          toast('Das Tor ist offen');
          noise(0.18, 0.07, 700);
        }
      } else if (e.type === 'crumble') {
        scene.burst(e.x, e.y, ['#d59a4f', '#a4602b'], 18);
        if (loud) {
          pop(e.x, e.y, 'Verkeilt');
          noise(0.2, 0.07, 600);
        }
      } else if (e.type === 'mole') {
        scene.burst(e.x, e.y, '#8a5a35', 7, 0.7);
      } else if (e.type === 'hit') {
        scene.burst(e.x, e.y, ['#d8291f', '#ffd23c'], 14);
        if (loud) tone(240, 0.12, 'square', 0.03, 120);
      } else if (e.type === 'angry') {
        if (loud) {
          toast(e.phase > 1 ? 'Jetzt ist er richtig wütend' : 'Er wird schneller');
          scene.shake(0.6);
        }
      } else if (e.type === 'swap') {
        scene.burst(e.x, e.y, '#fff3d9', 8);
        if (loud) tone(700, 0.08, 'triangle', 0.05, 330);
      } else if (e.type === 'stone') {
        scene.burst(e.x, e.y, '#b9b3a6', 8);
      } else if (e.type === 'stage') {
        toast(STAGE_NEWS[e.what]);
        melody([523, 784], 0.08);
        scene.setTheme(THEME_IDS[Math.floor((e.stage - 1) / 4) % THEME_IDS.length]);
      } else if (e.type === 'shrink') {
        if (loud) toast('Die Hecke rückt näher');
      } else if (e.type === 'win' && loud) {
        melody([523, 659, 784, 1047], 0.1);
        const s = sim.snakes[0].cells;
        s.forEach((c, i) => i % 3 === 0 && scene.burst(c.x, c.y, ['#f6b81c', '#d8291f', '#5da32c', '#fff3d9'], 5, 1.4));
      }
    }
    if (sim.events.length && mode !== 'demo') report();
    sim.events = [];
  }

  function drawHud() {
    if (hud.hidden || !sim) return;
    const s = sim.snakes[0];
    let html = `<button type="button" class="snk-menu" data-act="menu" aria-label="Menü" ${net && !isHost ? 'hidden' : ''}>${ui.ICONS.home}</button>`;
    if (mode === 'journey') {
      const level = LEVELS[levelAt];
      const time = Math.floor(sim.clock);
      const rival = sim.snakes[1];
      html += `<div>${ui.ICONS.apple}${s.apples}/${sim.need}</div>${rival ? `<div class="snk-names"><span><i class="dot" style="--a:${PAINTS[3].a};--b:${PAINTS[3].b}"></i>${rival.apples}</span></div>` : ''}
        <div class="${sim.clock > level.par ? 'is-late' : ''}">${ui.ICONS.clock}${time}<small>Stern bis ${level.par} s</small></div><div class="${sim.bonusTaken ? '' : 'is-off'}">${ui.ICONS.acorn}</div>`;
    } else if (mode === 'match') {
      const paints = seatPaints(match.roster.length);
      const left = cfg.limit ? Math.max(0, Math.ceil(cfg.limit - sim.clock)) : 0;
      html += `${cfg.limit ? `<div>${ui.ICONS.clock}${left}</div>` : ''}<div class="snk-names">${match.roster.map((r, i) => `<span class="${sim.snakes[i]?.alive ? '' : 'out'}" title="${ui.esc(r.name)}"><i class="dot" style="--a:${paints[i].a || '#c22d20'};--b:${paints[i].b || '#fff'}"></i>${sim.snakes[i]?.apples ?? 0}</span>`).join('')}</div>`;
    } else {
      html += `<div>${s.score.toLocaleString('de-DE')}</div>`;
      if (mode === 'endless') {
        const k = sim.combo ? Math.max(0, (sim.comboUntil - sim.clock) / COMBO_TIME) : 0;
        html += `<div class="snk-combo ${sim.combo > 1 ? '' : 'is-off'}" style="--k:${k.toFixed(2)}">×${Math.max(1, sim.combo)}</div><div><small>Abschnitt</small>${sim.stage}</div>`;
      } else html += `<div>${ui.ICONS.apple}${s.apples}</div>`;
    }
    if (html === hud.dataset.sig) return;
    // the menu button stays in place, or a tap could hit a node that was just replaced
    hud.dataset.sig = html;
    if (hud.dataset.mode === mode && hud.firstChild) {
      const fresh = document.createElement('div');
      fresh.innerHTML = html;
      fresh.firstChild.remove();
      while (hud.childNodes.length > 1) hud.lastChild.remove();
      hud.append(...fresh.childNodes);
    } else hud.innerHTML = html;
    hud.dataset.mode = mode;
  }

  let tags = [];
  function drawTags() {
    if (mode !== 'match' || !match) return;
    const heads = scene.heads();
    const dark = sim.flags.has('light') && screen === 'play';
    match.roster.forEach((r, i) => {
      if (!tags[i]) {
        tags[i] = el('snk-tag', labels);
        tags[i].style.setProperty('--a', seatPaints(match.roster.length)[i].a || '#c22d20');
        tags[i].innerHTML = '<span></span>';
        tags[i].firstChild.textContent = i === match.me && !match.duo ? 'Du' : r.name;
      }
      const h = heads[i];
      const show = h && !(dark && i !== match.me && !match.duo && heads[match.me]);
      tags[i].hidden = !show;
      if (!show) return;
      const p = scene.projectPoint(h);
      tags[i].style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
    });
  }

  /* ---------------- clock ---------------- */

  function soloTick(dt) {
    const interval = 1 / (sim.rate() * (turbo ? TURBO : 1));
    phase += dt / interval;
    let guard = 4;
    while (phase >= 1 && guard-- > 0) {
      // late-turn grace: hold a fatal step for a moment so a last-instant turn still counts
      if (mode !== 'demo' && sim.wouldCrash(0) && !sim.snakes[0].queue.length && grace < Math.min(0.09, interval * 0.5)) {
        grace += dt;
        phase = 1;
        return;
      }
      grace = 0;
      phase -= 1;
      sim.step(interval);
      const stage = sim.stage;
      handleEvents();
      if (stage === sim.stage && sim.over) {
        phase = 0;
        if (mode === 'demo') later(1.4, () => mode === 'demo' && demo(screen === 'custom' ? 'custom' : screen === 'together' || screen === 'wait' ? 'together' : 'home'));
        else {
          screen = 'over';
          overAt = 0;
          setTurbo(false);
        }
        return;
      }
    }
  }

  const stopFrame = scene.stage.onFrame((dt) => {
    if (destroyed || paused || !sim) return true;
    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) timers.splice(i, 1)[0]?.fn();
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
      const n = String(Math.max(1, Math.ceil(count - 0.2)));
      if (screen === 'count' && countBox.textContent !== n) {
        countBox.textContent = n;
        tone(440, 0.06, 'triangle', 0.05);
      }
      if ((screen === 'between' || screen === 'final') && !shownEnd && !queue.length) {
        overAt += dt;
        if (overAt > 1) showRanking();
      }
    } else if (screen === 'play') {
      soloTick(dt);
      t = screen === 'play' ? Math.min(1, phase) : 1;
    } else if (screen === 'over' && !shownEnd) {
      overAt += dt;
      if (overAt > (sim.result === 'win' ? 0.9 : 0.75)) showEnd();
    }
    const live = screen === 'play';
    scene.options({ dark: live && (sim.isDark ? sim.isDark() : sim.flags.has('light')) });
    scene.draw(dt, t);
    drawHud();
    drawTags();
    return true;
  });

  /* ---------------- start, clean-up ---------------- */

  let size = '';
  const observer = new ResizeObserver(() => {
    if (destroyed) return;
    const now = `${root.clientWidth}x${root.clientHeight}`;
    if (now === size) return;
    const first = !size;
    size = now;
    if (first) return;
    // before the first move the board may still turn with the device
    const turned = sim && sim.cols !== sim.rows && portrait() !== sim.rows > sim.cols;
    if (turned && screen === 'ready') again();
    else if (turned && mode === 'demo') demo(screen === 'custom' ? 'custom' : screen === 'together' || screen === 'wait' ? 'together' : 'home');
    layout();
    if (net && !isHost) net.send('sk-hello', {}, hostId());
  });
  observer.observe(root);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', onPointerEnd);
  root.addEventListener('pointercancel', onPointerEnd);

  if (net) startOnline();
  else goHome();
  document.fonts?.ready.then(() => !destroyed && layout());

  return {
    restart() {
      if (net) {
        if (isHost && match) startMatch();
        return;
      }
      paused = false;
      scene.stage.setPaused(false);
      if (mode === 'demo') goHome();
      else again();
    },
    setPaused(v) {
      if (net) return; // the others keep playing
      paused = Boolean(v);
      onBlur();
      scene.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopFrame();
      observer.disconnect();
      clearInterval(syncTimer);
      timers = [];
      offs.forEach((off) => off());
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      scene.destroy();
      root.remove();
    },
    /** Read-only view for automated tests. */
    inspect: () => ({ screen, mode, sim, cfg, match, settings, phase, paused, scene: scene.info() }),
    act,
  };
}
