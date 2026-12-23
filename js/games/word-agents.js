// Wortagenten: a table of cardboard word cards and one clue giver per team who sees the secret key.
// Online the host owns the whole state and sends each player only what that player may see.
// Offline it is pass-and-play on one device; a closed folder covers the table while the phone changes hands.
import { CSS, ICON, KIND_ICON } from './wortagenten/style.js';
import { LEVELS, THEMES, poolOf, packName } from './wortagenten/words.js';
import {
  AGENT, DUO_MINUTES, DUO_PENALTY, NEUTRAL, SIDE_NAMES, SIZES, TEAM_NAMES, TIMERS, TRAP, TRAPS, UNLIMITED,
  canReveal, cleanSettings, clueError, duoLeft, endTurn, giveClue, guesserOf, keyOf, newGame, other, remainingOf, reveal, timeUp,
} from './wortagenten/rules.js';
import {
  calm, clock, confetti, controls, grain, h, hostTable, inGroup, keyboard, roomCode, sections, setText, settingsStore, shuffle, svg, ticker,
} from './party/kit.js';

const ABSENT_MS = 20000;
const FLUSH_MS = 320; // 11 guests * 3 flushes per second stays under the relay limit
const COVER_ART = 'assets/covers/word-agents.webp';
const numText = (n) => (n === UNLIMITED ? '∞' : String(n));

export function mountWordAgents(container, { onScore, getBest, sound, net } = {}) {
  const online = Boolean(net);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const store = settingsStore('spielzone_wortagenten');
  const table = hostTable(net, 'wortagenten');
  const offs = [];
  const timeouts = new Set();
  const used = new Set();
  let dead = false;
  let paused = false;

  // Authority (offline and host)
  let settings = cleanSettings(store.load());
  let game = null;
  let seats = new Map(); // id -> { team, role: 'chief' | 'guess' }
  let sawKey = new Set();
  let marks = new Map(); // id -> card index
  let left = 0; // ms left: per turn, in duo for the whole round
  let absentLeft = ABSENT_MS;
  let offlineScreen = 'setup'; // setup | cover | game | result
  let tally = [0, 0]; // teams: rounds won; duo: solved, played
  let arranged = false; // somebody picked seats by hand
  let known = new Set(); // people who have been seated once
  let lastFlush = 0;
  let flushTimer = 0;
  const lastSync = new Map();

  // This screen
  let view = null;
  let selected = -1;
  let selectedAt = 0;
  let pendingUntil = 0;
  let clueNum = 2;
  let deadline = 0;
  let syncWait = 0;
  let seen = { step: 0, open: 0, round: null, tried: 0 };
  let lastScore = -1;
  let tab = 'spiel';
  let keyOpen = false; // the clue giver turns the key card over on purpose
  let logUp = false;
  let formStep = '';
  let error = '';
  let armed = false; // "Runde abbrechen" asks twice

  const later = (fn, ms) => {
    const id = setTimeout(() => { timeouts.delete(id); if (!dead) fn(); }, ms);
    timeouts.add(id);
    return id;
  };

  // ---------------------------------------------------------------- skeleton
  const ui = controls('wa', sound);
  const { btn } = ui;
  const sym = (kind, cls = '') => {
    const el = h('span', { class: `wa-sym wa-t${kind} ${cls}`.trim() });
    el.append(svg(ICON[KIND_ICON[kind]]));
    return el;
  };
  const symIn = (kind) => { const el = h('span', { class: 'wa-sym' }); el.append(svg(ICON[KIND_ICON[kind]])); return el; };

  const root = h('div', { class: 'wa', lang: 'de' });
  root.style.setProperty('--korn', grain(170, 17, 130));
  const iris = h('i');
  const hero = h('div', { class: 'wa-hero', 'aria-hidden': 'true' }, h('img', { src: COVER_ART, alt: '' }), h('div', { class: 'wa-iris' }, iris));
  const headRow = h('header');
  const tabRow = h('div');
  const scroll = h('div', { class: 'wa-scroll' });
  const foot = h('div', { class: 'wa-foot' });
  const setup = h('div', { class: 'wa-setup' }, hero, h('div', { class: 'wa-panel' }, headRow, tabRow, scroll, foot));
  const head = h('div', { class: 'wa-head' });
  const slip = h('div', { class: 'wa-slip', 'aria-live': 'polite' });
  const timeEl = h('span', { class: 'wa-time' });
  const board = h('div', { class: 'wa-board' });
  const mapTab = h('span', { class: 'wa-tab' });
  const map = h('div', { class: 'wa-map' }, mapTab, board);
  const actions = h('div', { class: 'wa-act' });
  const logBox = h('div', { class: 'wa-log' });
  const play = h('div', { class: 'wa-play' }, head, slip, map, actions, logBox);
  const cover = h('div', { class: 'wa-cover' });
  const gone = h('div', { class: 'wa-gone', hidden: true }, 'Der Gastgeber ist kurz weg. Euer Stand bleibt erhalten.');
  root.append(h('style', null, CSS), setup, play, cover, gone);
  container.appendChild(root);

  const input = h('input', {
    type: 'text', maxlength: 24, placeholder: 'Dein Hinweis', 'aria-label': 'Hinweiswort', autocomplete: 'off',
    autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'send', 'data-k': 'clue',
  });
  const numOut = h('output', null, '2');
  const stepNum = (d) => {
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, UNLIMITED];
    clueNum = order[(order.indexOf(clueNum) + d + order.length) % order.length];
    setText(numOut, numText(clueNum));
    sound?.click?.();
  };
  const keep = { onpointerdown: (e) => e.preventDefault() }; // a tap must not close the keyboard first
  const form = h('form', { class: 'wa-form', novalidate: true, onsubmit: submitClue },
    input,
    h('div', { class: 'wa-num' },
      h('button', { type: 'button', 'aria-label': 'Zahl verringern', onclick: () => stepNum(-1), ...keep }, '−'), numOut,
      h('button', { type: 'button', 'aria-label': 'Zahl erhöhen', onclick: () => stepNum(1), ...keep }, '+')),
    h('button', { type: 'submit', class: 'wa-btn is-main', style: 'grid-column:1/-1', ...keep }, 'Hinweis geben'));
  const formBox = h('div', null, form);

  function submitClue(e) {
    e.preventDefault();
    if (!view?.canClue) return;
    const word = input.value.trim();
    error = clueError(word, view.g.words, view.g.shown) || '';
    if (error) {
      sound?.hit?.();
      renderActions(view);
      return;
    }
    input.blur();
    act('wa:clue', { word, num: clueNum, step: view.g.step });
  }

  // The detective follows the pointer; without one he looks around by himself.
  let lookTimer = 0;
  const look = (x, y) => {
    iris.style.setProperty('--ex', `${Math.max(-1, Math.min(1, x)) * 17}%`);
    iris.style.setProperty('--ey', `${Math.max(-1, Math.min(1, y)) * 14}%`);
  };
  setup.addEventListener('pointermove', (e) => {
    const r = iris.getBoundingClientRect();
    look((e.clientX - r.left) / 260, (e.clientY - r.top) / 260);
  });
  const glance = () => {
    if (!setup.hidden && touch && !calm()) look(Math.random() * 2 - 1, Math.random() * 1.4 - 0.4);
    lookTimer = later(glance, 1500 + Math.random() * 1800);
  };
  glance();

  // ---------------------------------------------------------------- authority
  const roster = () => (online ? net.players() : []);
  const isPresent = (p) => Boolean(p) && p.connected !== false;
  const nameOf = (id) => String(roster().find((p) => p.id === id)?.name ?? '').slice(0, 24);
  const duo = () => (game ? game.mode : settings.mode) === 'duo';
  const members = (team, role) => roster().filter((p) => {
    const s = seats.get(p.id);
    return s && s.team === team && (!role || s.role === role) && isPresent(p);
  });

  function changeSettings(patch) {
    const mode = settings.mode;
    settings = cleanSettings({ ...settings, ...patch });
    store.save(settings);
    if (settings.mode !== mode && online) { arranged = false; tally = [0, 0]; autoSeats(); }
    publish();
  }

  function startCheck() {
    if (settings.mode === 'duo') return { ok: members(0).length > 0 && members(1).length > 0, coop: false, start: null };
    const ready = [0, 1].map((t) => members(t, 'chief').length > 0 && members(t, 'guess').length > 0);
    const empty = [0, 1].map((t) => members(t).length === 0);
    if (ready[0] && ready[1]) return { ok: true, coop: false, start: null };
    for (const t of [0, 1]) if (ready[t] && empty[other(t)]) return { ok: true, coop: true, start: t };
    return { ok: false, coop: false, start: null };
  }

  /** Everybody has a useful seat from the start; nobody has to click before the round can begin. */
  function autoSeats(ids = roster().filter(isPresent).map((p) => p.id)) {
    seats = new Map();
    // With two or three people everyone plays on one team against the automatic opponent.
    const sides = settings.mode === 'duo' || ids.length >= 4 ? 2 : 1;
    ids.forEach((id, i) => {
      seats.set(id, { team: i % sides, role: settings.mode !== 'duo' && i < sides ? 'chief' : 'guess' });
      known.add(id);
    });
  }

  function seatNewcomers() {
    const fresh = roster().filter((p) => isPresent(p) && !known.has(p.id));
    if (!fresh.length) return;
    if (!arranged) return autoSeats(roster().filter(isPresent).map((p) => p.id));
    for (const p of fresh) {
      known.add(p.id);
      const team = members(0).length <= members(1).length ? 0 : 1;
      seats.set(p.id, { team, role: settings.mode !== 'duo' && !members(team, 'chief').length ? 'chief' : 'guess' });
    }
  }

  function mixTeams() {
    arranged = true;
    autoSeats(shuffle(roster().filter(isPresent).map((p) => p.id)));
    sound?.dice?.();
    publish();
  }

  function rotateChiefs() {
    for (const t of [0, 1]) {
      const team = roster().filter((p) => isPresent(p) && seats.get(p.id)?.team === t);
      const at = team.findIndex((p) => seats.get(p.id).role === 'chief');
      if (team.length < 2 || at < 0) continue;
      seats.get(team[at].id).role = 'guess';
      seats.get(team[(at + 1) % team.length].id).role = 'chief';
    }
  }

  function newRound(rotate = false) {
    let coop = false;
    let start = Math.random() < 0.5 ? 0 : 1;
    if (online) {
      if (rotate && settings.rotate && settings.mode === 'teams') rotateChiefs();
      const check = startCheck();
      if (!check.ok) return toLobby();
      coop = check.coop;
      if (coop) start = check.start;
    }
    game = newGame(settings, start, coop, used);
    game.round = Math.random().toString(36).slice(2, 8);
    marks = new Map();
    sawKey = new Set();
    offlineScreen = 'cover';
    left = settings.minutes * 60000;
    startPhaseClock();
    noteKeyHolders();
    publish();
  }

  function toLobby() {
    game = null;
    marks = new Map();
    offlineScreen = 'setup';
    if (online) seatNewcomers();
    publish();
  }

  function startPhaseClock() {
    if (!duo()) left = settings.timer * 1000;
    absentLeft = ABSENT_MS;
  }

  function noteKeyHolders() {
    for (const [id, s] of seats) if (s.role === 'chief' || duo()) sawKey.add(id);
    if (settings.watchKey) for (const p of roster()) if (!seats.has(p.id)) sawKey.add(p.id);
  }

  function afterMove(stepBefore) {
    if (game.step === stepBefore) return;
    marks = new Map();
    startPhaseClock();
    if (game.phase === 'over') {
      if (duo()) tally = [tally[0] + (game.won ? 1 : 0), tally[1] + 1];
      else tally[game.winner]++;
    }
  }

  function takeSeat(id, team, wanted) {
    if (team === null) {
      if (!game) seats.delete(id);
      arranged = true;
      return;
    }
    const role = duo() ? 'guess' : wanted;
    if (role !== 'chief' && role !== 'guess') return;
    const current = seats.get(id);
    const holder = [...seats].find(([o, s]) => o !== id && s.team === team && s.role === 'chief');
    const running = game && game.phase !== 'over';
    if (running) {
      // Mid-round: only fill a vacant clue giver seat, or let a newcomer in who never saw a key.
      if (game.coop && team !== game.home) return;
      if (role === 'guess' && (current || sawKey.has(id) || !settings.joinIn)) return;
      if (role === 'chief' && current && current.team !== team) return;
    }
    if (role === 'chief' && holder) {
      if (isPresent(roster().find((p) => p.id === holder[0]))) {
        if (running) return;
        seats.get(holder[0]).role = 'guess'; // before the round the two simply swap
      } else seats.delete(holder[0]);
    }
    seats.set(id, { team, role });
    known.add(id);
    arranged = true;
    if (game) {
      noteKeyHolders();
      marks.delete(id);
      absentLeft = ABSENT_MS;
    }
  }

  function seatOf(id) {
    if (online) return seats.get(id) || { team: null, role: 'watch' };
    if (!game || offlineScreen !== 'game') return { team: null, role: 'watch' };
    return game.phase === 'clue' ? { team: game.team, role: 'chief' } : { team: guesserOf(game), role: 'guess' };
  }
  const mayClue = (seat) => game.phase === 'clue' && seat.team === game.team && (seat.role === 'chief' || duo());
  const mayGuess = (seat) => game.phase === 'guess' && seat.team === guesserOf(game) && (seat.role === 'guess');

  /** Every intent, local or remote, is validated here. */
  function handle(fromId, type, data) {
    const d = data && typeof data === 'object' ? data : {};
    if (online && !roster().some((p) => p.id === fromId)) return;
    if (type === 'wa:seat') {
      takeSeat(fromId, d.team === 0 || d.team === 1 ? d.team : null, d.role);
      publish();
      return;
    }
    if (!game || game.phase === 'over' || d.step !== game.step) return;
    const seat = seatOf(fromId);
    const before = game.step;

    if (type === 'wa:clue' && mayClue(seat)) {
      const word = String(d.word ?? '').trim();
      const num = Number.isInteger(d.num) && d.num >= UNLIMITED && d.num <= 9 ? d.num : null;
      const problem = num === null ? 'Ungültige Zahl' : clueError(word, game.words, game.shown);
      if (problem) {
        if (online && fromId !== net.selfId) net.send('wa:err', { msg: problem }, fromId);
        else { error = problem; publish(); }
        return;
      }
      giveClue(game, word, num);
      afterMove(before);
      if (!online) offlineScreen = 'cover';
    } else if (type === 'wa:tap' && mayGuess(seat)) {
      if (!canReveal(game, d.i)) return;
      const kind = reveal(game, d.i, online ? nameOf(fromId) : '');
      if (duo() && kind === NEUTRAL) left = Math.max(1, left - DUO_PENALTY);
      marks = new Map();
      afterMove(before);
      if (!online && game.step !== before) offlineScreen = game.phase === 'over' ? 'game' : 'result';
    } else if (type === 'wa:pass' && mayGuess(seat) && game.guessed > 0) {
      endTurn(game, online ? `${nameOf(fromId)} beendet den Zug` : 'Zug beendet');
      afterMove(before);
      if (!online) offlineScreen = game.phase === 'over' ? 'game' : 'cover';
    } else if (type === 'wa:mark' && online && mayGuess(seat)) {
      if (canReveal(game, d.i)) marks.set(fromId, d.i);
      else marks.delete(fromId);
    } else return;
    publish();
  }

  function skipTurn(note) {
    const before = game.step;
    endTurn(game, note);
    afterMove(before);
    if (!online) offlineScreen = game.phase === 'over' ? 'game' : 'result';
    publish();
  }

  // ---------------------------------------------------------------- views
  function publicGame(withKey, side) {
    if (!game) return null;
    const over = game.phase === 'over';
    const isDuo = duo();
    const key = game.words.map((_, i) => {
      if (isDuo) {
        const pair = [game.keys[0][i], game.keys[1][i]];
        if (over || game.shown[i]) return pair.includes(AGENT) && !(game.shown[i] && game.last?.i === i && game.last.k === TRAP) ? AGENT : pair.includes(TRAP) ? TRAP : NEUTRAL;
        return withKey ? game.keys[side][i] : null;
      }
      return withKey || over || game.shown[i] ? game.key[i] : null;
    });
    return {
      mode: game.mode, round: game.round, cols: game.cols, rows: game.rows, words: game.words, shown: game.shown.slice(), key,
      tried: game.tried, phase: game.phase, team: game.team, step: game.step, clue: game.clue, guessed: game.guessed,
      allowed: game.allowed, log: game.log.slice(-40), winner: game.winner, won: game.won, reason: game.reason, coop: game.coop,
      home: game.home, note: game.note, last: game.last, rest: [remainingOf(game, 0), remainingOf(game, 1)],
      open: isDuo ? duoLeft(game) : 0,
    };
  }

  function duoStands() {
    return online && duo() && game && game.phase !== 'over' && !members(game.phase === 'clue' ? game.team : other(game.team)).length;
  }

  function viewFor(id) {
    const seat = seatOf(id);
    const playing = Boolean(game) && game.phase !== 'over';
    const isDuo = duo();
    let withKey = false;
    if (playing) {
      if (!online) withKey = offlineScreen === 'game' && game.phase === 'clue';
      else if (isDuo) withKey = seat.team !== null;
      else withKey = seat.role === 'chief' || (seat.role === 'watch' && settings.watchKey);
    }
    const timed = playing && (isDuo || settings.timer > 0) && (online || offlineScreen === 'game');
    const v = {
      screen: online ? (game ? 'game' : 'lobby') : !game ? 'setup' : offlineScreen === 'cover' ? 'cover' : 'game',
      result: !online && offlineScreen === 'result' && playing,
      settings, tally, you: seat, host: !online || id === net.selfId, hasKey: withKey,
      g: publicGame(withKey, seat.team ?? 0),
      canClue: playing && mayClue(seat), canGuess: playing && mayGuess(seat),
      remaining: timed ? Math.max(0, left) : null,
      stands: Boolean(duoStands()),
      pins: [], vacant: [false, false], canJoin: false,
    };
    if (!online) return v;
    v.players = roster().slice(0, 12).map((p) => ({
      id: p.id, name: String(p.name ?? '').slice(0, 24), host: Boolean(p.isHost), connected: isPresent(p),
      team: seats.get(p.id)?.team ?? null, role: seats.get(p.id)?.role ?? 'watch',
    }));
    v.check = startCheck();
    if (playing) {
      v.vacant = [0, 1].map((t) => !isDuo && !members(t, 'chief').length && !(game.coop && t !== game.home));
      v.canJoin = !seats.has(id) && !sawKey.has(id) && settings.joinIn;
      if (seat.team === guesserOf(game)) {
        v.pins = [...marks].filter(([who]) => who !== id).map(([who, i]) => ({ i, letter: nameOf(who).slice(0, 1).toUpperCase() || '?' }));
      }
    }
    return v;
  }

  function flush() {
    flushTimer = 0;
    lastFlush = Date.now();
    for (const p of roster()) if (p.id !== net.selfId && isPresent(p)) net.send('wa:view', viewFor(p.id), p.id);
  }

  /** Called after every authoritative change. */
  function publish() {
    if (dead || (online && !net.isHost)) return;
    show(viewFor(online ? net.selfId : 'local'));
    saveTable();
    if (!online || flushTimer) return;
    const wait = FLUSH_MS - (Date.now() - lastFlush);
    if (wait <= 0) flush();
    else flushTimer = later(flush, wait);
  }

  const saveTable = () => table.save({
    settings, game, seats: [...seats], sawKey: [...sawKey], left, tally, arranged, known: [...known], used: [...used].slice(-600),
  });
  function restoreTable() {
    const t = table.load();
    if (!t) return;
    settings = cleanSettings(t.settings);
    game = t.game;
    seats = new Map(t.seats);
    sawKey = new Set(t.sawKey);
    known = new Set(t.known);
    ({ left, tally, arranged } = t);
    t.used.forEach((w) => used.add(w));
  }

  function act(type, data) {
    if (dead || paused) return;
    if (!online) handle('local', type, data);
    else if (net.isHost) handle(net.selfId, type, data);
    else {
      const host = roster().find((p) => p.isHost)?.id;
      if (host) net.send(type, data, host);
    }
  }

  // ---------------------------------------------------------------- rendering
  function show(next) {
    if (dead) return;
    const before = view;
    const newRoundHere = before?.g?.round !== next.g?.round;
    const fresh = !before || before.screen !== next.screen || newRoundHere || before.g?.step !== next.g?.step;
    if (before?.g?.shown.filter(Boolean).length !== next.g?.shown.filter(Boolean).length) pendingUntil = 0;
    view = next;
    deadline = next.remaining === null ? 0 : Date.now() + next.remaining;
    if (newRoundHere) { keyOpen = !online; logUp = false; }
    if (!online && next.g?.phase === 'clue') keyOpen = true;
    if (fresh) {
      selected = -1;
      pendingUntil = 0;
      error = '';
      armed = false;
    } else if (selected >= 0 && !cardFree(next, selected)) selected = -1;

    const inSetup = next.screen === 'setup' || next.screen === 'lobby';
    setup.hidden = !inSetup;
    play.hidden = next.screen !== 'game';
    cover.hidden = next.screen !== 'cover';
    if (inSetup) renderSetup(next);
    if (!cover.hidden) renderCover(next);
    else cover.replaceChildren();
    if (!play.hidden) renderGame(next);
    else if (!inSetup) board.replaceChildren();
    playEvents(next, before);
    reportScore(next);
  }

  const cardFree = (v, i) => !v.g.shown[i] && !(v.g.tried && v.g.tried[v.g.team][i]);

  /** Sounds and short scenes for what changed since the last view. */
  function playEvents(v, before) {
    const g = v.g;
    if (!g) {
      seen = { step: 0, open: 0, round: null, tried: 0 };
      return;
    }
    const open = g.shown.filter(Boolean).length;
    const tried = g.tried ? g.tried.flat().filter(Boolean).length : 0;
    if (seen.round === g.round) {
      const turned = open > seen.open || tried > seen.tried;
      if (turned && g.last) {
        sound?.card?.();
        later(() => {
          if (g.last.hit) sound?.score?.();
          else if (g.last.k === TRAP) { sound?.gameover?.(); replay(map, 'is-shake'); }
          else sound?.hit?.();
        }, 380);
        if (tried > seen.tried) {
          const badge = h('div', { class: 'wa-zeit', 'aria-hidden': 'true' }, `−${DUO_PENALTY / 1000} s`);
          root.append(badge);
          later(() => badge.remove(), 1400);
        }
      }
      if (seen.step !== g.step) {
        if (g.phase === 'over') later(() => celebrate(v), turned ? 950 : 100);
        else if (g.phase === 'guess') sound?.place?.();
        else if (online && before?.g?.phase !== 'clue') later(() => callOut(v), turned ? 850 : 100);
      }
    } else if (g.phase === 'clue' && g.step === 1 && !play.hidden) {
      sound?.dice?.();
      callOut(v);
    }
    seen = { step: g.step, open, round: g.round, tried };
  }

  const replay = (el, cls) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };

  function callOut(v) {
    const g = v.g;
    if (view !== v && view?.g?.step !== g.step) return;
    root.querySelector('.wa-ruf')?.remove();
    const mine = v.canClue ? 'Du gibst den Hinweis' : '';
    const el = h('div', { class: `wa-ruf wa-t${g.team}`, 'aria-hidden': 'true' }, symIn(g.team),
      h('span', null, g.mode === 'duo' ? `${SIDE_NAMES[g.team]} gibt` : `${TEAM_NAMES[g.team]} ist dran`, mine ? h('small', null, mine) : null));
    root.append(el);
    later(() => el.remove(), 1500);
  }

  const wonHere = (v) => (v.g.mode === 'duo' ? v.g.won : v.g.coop ? v.g.winner === v.g.home : !online || v.you.team === null || v.you.team === v.g.winner);

  function celebrate(v) {
    if (view?.g?.round !== v.g.round || view.g.phase !== 'over') return;
    if (!wonHere(v)) { if (v.g.reason !== 'trap') sound?.gameover?.(); return; }
    sound?.powerup?.();
    confetti(root, ['#f7ecd7', '#3d679c', '#ffcf70', '#7fa3cf', '#e06a45'], 'wa-konf');
  }

  function reportScore(v) {
    const g = v.g;
    let score = 0;
    if (g) {
      g.words.forEach((_, i) => {
        if (!g.shown[i]) return;
        const k = g.key[i];
        if (g.mode === 'duo' ? k === AGENT : online ? k === v.you.team : k === 0 || k === 1) score++;
      });
    }
    if (score !== lastScore) onScore?.((lastScore = score));
  }

  // ---------- preparation
  const redraw = () => view && renderSetup(view);

  function whoChip(p) {
    const self = p.id === net.selfId;
    return h('div', { class: `wa-who${self ? ' is-self' : ''}${p.connected ? '' : ' is-off'}` }, h('span', null, self ? `${p.name} (Du)` : p.name));
  }

  function teamsSection(v) {
    const isDuo = v.settings.mode === 'duo';
    const box = (t) => {
      const chief = v.players.find((p) => p.team === t && p.role === 'chief');
      const guessers = v.players.filter((p) => p.team === t && p.role === 'guess');
      const self = v.players.find((p) => p.id === net.selfId);
      const el = h('div', { class: `wa-team wa-t${t}` },
        h('h3', null, symIn(t), isDuo ? SIDE_NAMES[t] : `Team ${TEAM_NAMES[t]}`));
      if (!isDuo) {
        el.append(h('small', null, 'Hinweisgeber'));
        if (chief) el.append(whoChip(chief));
        if (chief?.id !== net.selfId) {
          el.append(btn(chief ? 'Ich gebe Hinweise' : 'Übernehmen', () => act('wa:seat', { team: t, role: 'chief' }), '', { 'data-k': `chief${t}` }));
        }
        el.append(h('small', null, 'Rät'));
      }
      guessers.forEach((p) => el.append(whoChip(p)));
      if (!(self?.team === t && self.role === 'guess')) {
        el.append(btn(isDuo ? 'Hierher' : 'Ich rate mit', () => act('wa:seat', { team: t, role: 'guess' }), '', { 'data-k': `guess${t}` }));
      }
      return el;
    };
    const idle = v.players.filter((p) => p.team === null).map((p) => (p.id === net.selfId ? 'Du' : p.name));
    const seated = v.players.some((p) => p.id === net.selfId && p.team !== null);
    return ui.block(isDuo ? 'Zwei Seiten' : 'Teams', '',
      h('div', { class: 'wa-teams' }, box(0), box(1)),
      idle.length ? h('p', { class: 'wa-line' }, `Schauen zu: ${idle.join(', ')}`) : null,
      h('div', { class: 'wa-chips', style: 'margin-top:10px' },
        v.host ? h('button', { type: 'button', onclick: mixTeams, 'data-k': 'mix' }, 'Neu mischen') : null,
        seated ? h('button', { type: 'button', onclick: () => act('wa:seat', { team: null }), 'data-k': 'watch' }, 'Nur zuschauen') : null));
  }

  function modeSection(s) {
    const card = (mode, title, text) => h('button', {
      type: 'button', class: 'wa-pick', 'aria-pressed': String(s.mode === mode), 'data-k': `mode${mode}`,
      onclick: () => { sound?.click?.(); changeSettings({ mode }); },
    }, h('b', null, title), h('span', null, text));
    return ui.block('Spielart', '', h('div', { class: 'wa-modes' },
      card('teams', 'Rot gegen Blau', online ? 'Zwei Teams. Zu zweit oder dritt gegen die Automatik.' : 'Zwei Teams an einem Gerät'),
      card('duo', 'Gemeinsam', 'Zu zweit gegen die Uhr. Jede Seite kennt andere Wörter.')));
  }

  function wordsSection(s) {
    const flip = (id) => {
      sound?.click?.();
      const next = s.packs.includes(id) ? s.packs.filter((p) => p !== id) : [...s.packs, id];
      if (next.length) changeSettings({ packs: next });
    };
    const mark = (id) => (s.packs.includes(id) ? svg(ICON.check) : null);
    return h('div', null,
      ui.block('Schwierigkeit', `${poolOf(s.packs).length} Wörter im Stapel`, h('div', { class: 'wa-modes', style: 'grid-template-columns:1fr' },
        LEVELS.map(([id, name, text]) => h('button', {
          type: 'button', class: 'wa-pick', style: 'min-height:56px', 'aria-pressed': String(s.packs.includes(id)), 'data-k': `p${id}`, onclick: () => flip(id),
        }, h('b', null, name), h('span', null, text))))),
      ui.block('Themen dazu', '', h('div', { class: 'wa-chips' }, THEMES.map(([id, name]) =>
        h('button', { type: 'button', 'aria-pressed': String(s.packs.includes(id)), 'data-k': `p${id}`, onclick: () => flip(id) }, mark(id), name)))));
  }

  function flowSection(s) {
    const isDuo = s.mode === 'duo';
    return ui.block('', '',
      ui.row('Karten', '', ui.seg('size', 'Karten', Object.entries(SIZES).map(([n]) => [Number(n), n]), s.size, (size) => changeSettings({ size }))),
      ui.row('Fallen', isDuo ? 'auf jeder Seite' : 'Wer sie aufdeckt, verliert', ui.seg('traps', 'Fallen', TRAPS.map((n) => [n, String(n)]), s.traps, (traps) => changeSettings({ traps }))),
      isDuo
        ? ui.row('Gesamtzeit', 'Ein Passant kostet 20 Sekunden', ui.seg('min', 'Gesamtzeit', DUO_MINUTES.map((n) => [n, `${n} min`]), s.minutes, (minutes) => changeSettings({ minutes })))
        : ui.row('Zeit je Zug', 'für Hinweis und fürs Raten', ui.seg('timer', 'Zeit je Zug', TIMERS.map((t) => [t, t ? `${t} s` : 'Ohne']), s.timer, (timer) => changeSettings({ timer }))),
      online && !isDuo ? ui.toggle('rotate', 'Hinweisgeber wechseln', 'Nach jeder Runde ist jemand anderes dran', s.rotate, (rotate) => changeSettings({ rotate })) : null,
      online ? ui.toggle('join', 'Zuschauer dürfen einsteigen', 'Auch mitten in der Runde, wenn sie keinen Schlüssel kennen', s.joinIn, (joinIn) => changeSettings({ joinIn })) : null,
      online && !isDuo ? ui.toggle('watchKey', 'Zuschauer sehen den Schlüssel', 'Dann dürfen sie nicht mehr mitraten', s.watchKey, (watchKey) => changeSettings({ watchKey })) : null);
  }

  function rulesSection(s) {
    const isDuo = s.mode === 'duo';
    const rules = isDuo
      ? ['Beide Seiten haben eine eigene Schlüsselkarte. Die Agenten der einen kennt nur sie.',
        'Reihum gibt eine Seite einen Hinweis aus einem Wort und einer Zahl. Die andere rät.',
        'Treffer bleiben offen. Ein Passant beendet den Zug und kostet 20 Sekunden.',
        'Findet alle Agenten, bevor die Zeit um ist. Eine Falle beendet die Runde.']
      : ['Nur die Hinweisgeber sehen, welche Karte zu wem gehört.',
        'Ein Hinweis besteht aus einem Wort und einer Zahl. Die Zahl sagt, wie viele Karten gemeint sind.',
        'Das Team darf eine Karte mehr aufdecken, als die Zahl sagt. Bei 0 und ∞ beliebig viele.',
        'Eigene Karte: weiterraten. Passant oder Gegner: Zug vorbei. Falle: sofort verloren.'];
    const legend = isDuo ? [[AGENT, 'Agent, den ihr finden müsst'], [NEUTRAL, 'Passant'], [TRAP, 'Falle']]
      : [[0, 'Agent von Rot'], [1, 'Agent von Blau'], [NEUTRAL, 'Passant'], [TRAP, 'Falle']];
    return ui.block('So geht es', '', h('ol', { class: 'wa-rules' }, rules.map((r) => h('li', null, r))),
      h('div', { class: 'wa-legend' }, legend.flatMap(([k, t]) => [sym(k), h('span', null, t)])));
  }

  const summary = (s) => [
    s.mode === 'duo' ? 'Gemeinsam' : 'Rot gegen Blau', `${s.size} Karten`, s.packs.map(packName).join(', '),
    s.mode === 'duo' ? `${s.minutes} Minuten` : s.timer ? `${s.timer} s je Zug` : 'ohne Uhr',
  ].join(' · ');

  function renderSetup(v) {
    const s = v.settings;
    const lobby = v.screen === 'lobby';
    sections(headRow, [
      { k: 't', build: () => h('h2', null, 'Wortagenten') },
      ...(lobby ? [{
        k: 'r', sig: roomCode(net), build: () => h('div', { class: 'wa-room' }, inGroup(net) ? 'Eure Gruppe' : 'Raum', h('b', null, roomCode(net))),
      }] : []),
    ]);
    const tabList = v.host
      ? [['spiel', lobby ? 'Teams' : 'Spiel'], ['woerter', 'Wörter'], ['ablauf', 'Ablauf'], ['regeln', 'Regeln']]
      : [['spiel', 'Teams'], ['regeln', 'Regeln']];
    if (!tabList.some(([id]) => id === tab)) tab = 'spiel';
    sections(tabRow, [{ k: 'tabs', sig: [tab, tabList], build: () => ui.tabs(tabList, tab, (id) => { tab = id; scroll.scrollTop = 0; redraw(); }) }]);

    const list = [];
    if (tab === 'spiel') {
      if (v.host) list.push({ k: 'mode', sig: s.mode, build: () => modeSection(s) });
      if (lobby) list.push({ k: 'teams', sig: [v.players, s.mode, v.host], build: () => teamsSection(v) });
      else {
        list.push({ k: 'level', sig: s.packs, build: () => ui.block('Wörter', '', ui.seg('lvl', 'Wörter', LEVELS.map(([id, n]) => [id, n]), s.packs.length === 1 ? s.packs[0] : '', (id) => changeSettings({ packs: [id] })), h('p', { class: 'wa-line' }, `Im Stapel: ${s.packs.map(packName).join(', ')}`)) });
        list.push({ k: 'kurz', sig: s.mode, build: () => ui.block('An einem Gerät', '', h('p', null, s.mode === 'duo' ? 'Ihr sitzt euch gegenüber und gebt das Gerät nach jedem Hinweis weiter. Die Uhr läuft nur, wenn die Karten zu sehen sind.' : 'Ihr gebt das Gerät reihum weiter. Eine geschlossene Akte verdeckt den Schlüssel, bis die richtige Person bereit ist.')) });
      }
    } else if (tab === 'woerter') list.push({ k: 'words', sig: s.packs, build: () => wordsSection(s) });
    else if (tab === 'ablauf') list.push({ k: 'flow', sig: s, build: () => flowSection(s) });
    else list.push({ k: 'rules', sig: s.mode, build: () => rulesSection(s) });
    sections(scroll, list);

    const check = v.check;
    const invite = lobby && !inGroup(net) && v.players.length < 12;
    sections(foot, [
      { k: 'info', sig: [s, check, v.players?.length], build: () => h('p', null,
        lobby && v.host && !check.ok ? (v.players.length < 2 ? 'Es fehlt noch jemand. Teile den Raum mit deinen Leuten.'
          : s.mode === 'duo' ? 'Auf jeder Seite muss jemand sitzen.' : 'Jedes Team braucht einen Hinweisgeber und jemanden, der rät.')
          : lobby && check.coop ? `${summary(s)} · gegen die Automatik` : summary(s)) },
      ...(v.host ? [{ k: 'go', sig: [lobby && !check.ok, s.mode], build: () => btn('Akte öffnen', () => { sound?.click?.(); newRound(); }, 'is-main', { disabled: lobby && !check.ok, 'data-k': 'start' }) }]
        : [{ k: 'wait', build: () => h('div', { class: 'wa-msg', style: 'background:#ffe3b0' }, 'Der Gastgeber startet die Runde.') }]),
      ...(invite ? [{ k: 'inv', build: () => btn('Leute einladen', () => root.dispatchEvent(new CustomEvent('spielzone:invite', { bubbles: true })), '', { 'data-k': 'invite' }) }] : []),
    ]);
  }

  // ---------- handing over
  function renderCover(v) {
    const g = v.g;
    const chief = g.phase === 'clue';
    const isDuo = g.mode === 'duo';
    const team = chief ? g.team : guesserOf(game);
    const who = isDuo ? SIDE_NAMES[team] : `Team ${TEAM_NAMES[team]}`;
    cover.replaceChildren(h('div', { class: `wa-t${team}` },
      chief ? h('div', { class: 'wa-stamp' }, 'Streng geheim') : null, symIn(team),
      h('h2', null, chief ? `${who}: Hinweis geben` : `${who}: raten`),
      chief ? h('p', null, isDuo ? 'Gib das Gerät weiter. Die andere Seite schaut weg.' : 'Der Hinweisgeber nimmt das Gerät. Alle anderen schauen weg.')
        : h('div', { class: 'hint' }, `${g.clue.word} · ${numText(g.clue.num)}`),
      g.note ? h('p', null, g.note) : null,
      btn(chief ? 'Akte öffnen' : 'Karten ansehen', () => { sound?.card?.(); offlineScreen = 'game'; publish(); }, 'is-main'),
      btn(armed ? 'Wirklich beenden?' : 'Runde beenden', () => { if (armed) { armed = false; toLobby(); } else { armed = true; renderCover(v); } }, 'is-quiet')));
  }

  // ---------- table
  function renderGame(v) {
    renderHead(v);
    renderSlip(v);
    renderBoard(v);
    renderActions(v);
    renderLog(v.g);
    requestAnimationFrame(fitWords);
  }

  function renderHead(v) {
    const g = v.g;
    const sign = (t) => {
      const isDuo = g.mode === 'duo';
      const auto = g.coop && t !== g.home;
      const mine = online && v.you.team === t;
      const name = isDuo ? SIDE_NAMES[t] : auto ? 'Automatik' : TEAM_NAMES[t];
      const sub = mine ? (isDuo ? 'Deine Seite' : v.you.role === 'chief' ? 'Du: Hinweise' : 'Du rätst') : isDuo ? 'offene Agenten' : tally[0] + tally[1] || v.tally[0] + v.tally[1] ? `${v.tally[t]} gewonnen` : 'noch offen';
      return h('div', { class: `wa-sign wa-t${t}${g.phase !== 'over' ? (g.team === t ? ' is-turn' : ' is-wait') : ''}`, title: `${name}: noch ${g.rest[t]} Wörter` },
        symIn(t), h('span', null, name, h('small', null, sub)), h('b', null, String(g.rest[t])));
    };
    sections(head, [{ k: 'a', sig: [g.rest[0], g.team, g.phase, v.you, v.tally, g.mode], build: () => sign(0) }, { k: 'b', sig: [g.rest[1], g.team, g.phase, v.you, v.tally, g.mode], build: () => sign(1) }]);
  }

  function renderSlip(v) {
    const g = v.g;
    const isDuo = g.mode === 'duo';
    const name = isDuo ? SIDE_NAMES[g.team] : TEAM_NAMES[g.team];
    const guesser = isDuo ? SIDE_NAMES[other(g.team)] : TEAM_NAMES[g.team];
    slip.className = `wa-slip wa-t${g.phase === 'over' ? NEUTRAL : g.team}`;
    let line;
    if (g.phase === 'over') line = isDuo ? `${v.tally[0]} von ${v.tally[1]} Akten gelöst` : `Stand ${TEAM_NAMES[0]} ${v.tally[0]} : ${v.tally[1]} ${TEAM_NAMES[1]}`;
    else if (v.stands) line = 'Es fehlt jemand. Die Uhr steht.';
    else if (g.phase === 'clue') line = v.canClue ? (isDuo ? 'Die andere Seite wartet auf dich' : 'Dein Team wartet auf dich') : `${name} überlegt einen Hinweis`;
    else {
      const n = g.allowed - g.guessed;
      line = isDuo ? `${guesser} rät · noch ${g.open} Agenten` : `${guesser} rät · ${g.allowed >= 99 ? 'beliebig viele Karten' : `noch ${n} ${n === 1 ? 'Karte' : 'Karten'}`}`;
    }
    const word = g.phase === 'over' ? 'Akte geschlossen' : g.clue ? g.clue.word : v.canClue ? 'Dein Hinweis?' : 'Moment …';
    sections(slip, [
      { k: 'p', sig: line, build: () => h('p', null, h('span', null, line), timeEl) },
      { k: 'w', sig: [word, g.clue, g.phase], build: () => h('div', { class: `wa-word${g.clue ? ' is-new' : ''}` }, h('span', null, word), g.clue && g.phase !== 'over' ? h('i', null, numText(g.clue.num)) : null) },
      ...(g.note ? [{ k: 'n', sig: g.note, build: () => h('span', { class: 'wa-note' }, g.note) }] : []),
      { k: 'l', build: () => h('button', { type: 'button', class: 'wa-logbtn', 'aria-label': 'Bisherige Hinweise', onclick: () => { logUp = !logUp; sound?.click?.(); logBox.classList.toggle('is-up', logUp); } }, svg(ICON.list)) },
    ]);
    updateTime();
  }

  function updateTime() {
    if (!deadline || !view?.g || view.g.phase === 'over') return setText(timeEl, '');
    const ms = paused || view.stands ? view.remaining : deadline - Date.now();
    setText(timeEl, clock(ms));
    const low = ms < 11000;
    if (low && !timeEl.classList.contains('is-low')) sound?.tone?.(880, 0.06, 'triangle', 0.05);
    timeEl.classList.toggle('is-low', low);
  }

  function renderBoard(v) {
    const g = v.g;
    const over = g.phase === 'over';
    const secret = v.hasKey && !over && keyOpen;
    board.style.setProperty('--cols', g.cols);
    board.style.setProperty('--rows', g.rows);
    map.classList.toggle('is-secret', secret);
    setText(mapTab, over ? 'Akte geschlossen' : secret ? 'Geheim, nur für dich' : g.mode === 'duo' ? 'Gemeinsame Akte' : 'Akte Wortagenten');
    const newBoard = board.dataset.round !== g.round || board.children.length !== g.words.length;
    if (newBoard) {
      board.dataset.round = g.round;
      board.replaceChildren(...g.words.map((word, i) => h('button', { type: 'button', class: 'wa-card', style: `--tilt:${((i * 37) % 17 - 8) / 11}deg`, onclick: () => tapCard(i) },
        h('span', { class: 'wa-flip' }, h('span', { class: 'wa-face wa-front' }, h('span', { class: 'wa-txt' }, word)),
          h('span', { class: 'wa-face wa-back' })))));
    }
    g.words.forEach((word, i) => {
      const card = board.children[i];
      const k = g.key[i];
      const open = g.shown[i];
      const keyed = !open && k !== null && (over || secret);
      const live = v.canGuess && cardFree(v, i);
      const cls = ['wa-card'];
      if (open || keyed) cls.push(`wa-t${k}`);
      if (open) cls.push('is-open', 'is-done');
      else if (keyed) cls.push('is-key');
      if (live) cls.push('is-live');
      if (live && i === selected) cls.push('is-sel');
      if (g.tried && !open && g.tried[g.team][i] && !over) cls.push('is-nope');
      const wasOpen = card.classList.contains('is-open');
      const back = card.firstChild.lastChild;
      if (open && back.dataset.k !== String(k)) {
        back.dataset.k = k;
        back.className = `wa-face wa-back wa-t${k}`;
        back.replaceChildren(symIn(k), h('span', { class: 'wa-txt' }, word));
      }
      if (open && !wasOpen && !newBoard) { cls.push('is-turning'); later(() => card.classList.remove('is-turning'), 760); } else if (card.classList.contains('is-turning')) cls.push('is-turning');
      const name = cls.join(' ');
      if (card.className !== name) card.className = name;
      card.disabled = !live;
      const front = card.firstChild.firstChild;
      const sig = [keyed ? k : '', g.tried && !open ? [g.tried[0][i], g.tried[1][i]] : ''].join('|');
      if (front.dataset.sig !== sig) {
        front.dataset.sig = sig;
        front.querySelector('.wa-sym')?.remove();
        front.querySelector('.wa-tried')?.remove();
        if (keyed) front.append(symIn(k));
        const sides = g.tried && !open ? [0, 1].filter((t) => g.tried[t][i]) : [];
        if (sides.length) front.append(h('span', { class: 'wa-tried', title: 'Schon probiert' }, sides.map((t) => h('i', null, 'AB'[t]))));
      }
      const pins = open ? [] : v.pins.filter((p) => p.i === i);
      const pinSig = pins.map((p) => p.letter).join('');
      if ((card.dataset.pins || '') !== pinSig) {
        card.dataset.pins = pinSig;
        card.querySelector('.wa-pins')?.remove();
        if (pins.length) card.append(h('span', { class: 'wa-pins' }, pins.slice(0, 4).map((p) => h('i', null, p.letter))));
      }
      const owner = !(open || keyed) ? 'verdeckt' : ['Rot', 'Blau', 'Passant', 'Falle', 'Agent'][k];
      card.setAttribute('aria-label', `${word}, ${owner}${open ? ', aufgedeckt' : ''}`);
    });
  }

  function tapCard(i) {
    if (!view?.canGuess || !cardFree(view, i) || paused) return;
    if (selected === i) {
      if (Date.now() - selectedAt > 250) confirmTap();
      return;
    }
    selected = i;
    selectedAt = Date.now();
    sound?.click?.();
    renderBoard(view);
    renderActions(view);
    if (online) act('wa:mark', { i, step: view.g.step });
  }

  function confirmTap() {
    if (selected < 0 || !view?.canGuess || Date.now() < pendingUntil) return;
    pendingUntil = Date.now() + 1200;
    const i = selected;
    selected = -1;
    act('wa:tap', { i, step: view.g.step });
  }

  function keyCard(v) {
    const g = v.g;
    return h('button', {
      type: 'button', class: 'wa-keycard', 'aria-pressed': String(keyOpen), 'data-k': 'key',
      onclick: () => { keyOpen = !keyOpen; sound?.card?.(); renderGame(view); },
    },
    h('span', { class: 'wa-kflip', style: `--cols:${g.cols}` }, h('i', null, h('span', { class: 'k' }, svg(ICON.key)),
      h('span', { class: 'g' }, g.key.map((k, i) => h('u', { class: `wa-t${k ?? NEUTRAL}${g.shown[i] ? ' off' : ''}` }))))),
    h('span', null, h('b', null, keyOpen ? 'Schlüssel verdecken' : 'Schlüsselkarte umdrehen'),
      h('small', null, keyOpen ? 'Niemand darf mitlesen' : 'Achte darauf, dass niemand zuschaut')));
  }

  function resultCard(v) {
    const g = v.g;
    let title;
    let kind = g.mode === 'duo' ? (g.won ? AGENT : TRAP) : g.winner;
    if (g.mode === 'duo') title = g.won ? 'Fall gelöst' : 'Fall verloren';
    else if (g.coop) title = g.winner === g.home ? 'Gewonnen' : 'Automatik gewinnt';
    else title = `${TEAM_NAMES[g.winner]} gewinnt`;
    const why = g.mode === 'duo'
      ? { all: `Alle Agenten gefunden, ${clock(left && v.host ? left : 0)} übrig.`, trap: `„${g.words[g.last.i]}“ war eine Falle.`, time: `Die Zeit ist um. Es fehlten noch ${g.open}.` }[g.reason]
      : g.reason === 'trap' ? `${g.coop && g.winner === g.home ? 'Die Automatik' : TEAM_NAMES[other(g.winner)]} ist in die Falle getappt.` : `${g.coop && g.winner !== g.home ? 'Sie' : 'Das Team'} hat alle Wörter gefunden.`;
    const hits = (e) => e.picks.filter((p) => p.k === (g.mode === 'duo' ? AGENT : e.team)).length;
    const best = g.log.filter((e) => !e.auto).sort((a, b) => hits(b) - hits(a))[0];
    return h('div', { class: `wa-res wa-t${kind}` }, h('h2', null, sym(kind), title),
      h('p', null, g.mode === 'duo' && g.won && !v.host ? 'Alle Agenten gefunden.' : why),
      best && hits(best) > 1 ? h('p', null, 'Bester Hinweis: ', h('b', null, best.word), ` mit ${hits(best)} Treffern`) : null,
      v.host ? h('div', { class: 'wa-pair' }, btn('Umbauen', toLobby), btn('Nächste Akte', () => { sound?.click?.(); newRound(true); }, 'is-main'))
        : h('p', { style: 'font-weight:650' }, 'Der Gastgeber öffnet gleich die nächste Akte.'));
  }

  function renderActions(v) {
    const g = v.g;
    const list = [];
    const msg = (text) => list.push({ k: 'msg', sig: text, build: () => h('div', { class: 'wa-msg' }, text) });
    if (v.canClue && formStep !== `${g.round}:${g.step}`) {
      formStep = `${g.round}:${g.step}`;
      input.value = '';
      clueNum = 2;
      setText(numOut, '2');
    }
    if (error) list.push({ k: 'err', sig: error, build: () => h('div', { class: 'wa-err', role: 'alert' }, error) });
    if (g.phase === 'over') list.push({ k: 'res', sig: [g.round, v.host], build: () => resultCard(v) });
    else if (v.result) {
      list.push({ k: 'pass', build: () => btn('Gerät weitergeben', () => { offlineScreen = 'cover'; publish(); }, 'is-main') });
    } else {
      if (v.canClue && (keyOpen || !v.hasKey)) list.push({ k: 'form', build: () => formBox });
      if (v.hasKey && online) list.push({ k: 'key', sig: [keyOpen, g.shown, g.round], build: () => keyCard(v) });
      if (!online && v.canClue) list.push({ k: 'hide', build: () => btn('Schnell verdecken', () => { offlineScreen = 'cover'; publish(); }, '', { 'data-k': 'hide' }) });
      if (v.canGuess) {
        list.push({ k: 'guess', sig: [selected, g.guessed > 0], build: () => h('div', { class: 'wa-pair' },
          btn('Fertig', () => act('wa:pass', { step: view.g.step }), '', { disabled: g.guessed < 1, 'data-k': 'pass' }),
          btn(selected >= 0 ? `„${g.words[selected]}“ umdrehen` : 'Tippe auf eine Karte', confirmTap, 'is-main', { disabled: selected < 0, 'data-k': 'turn' })) });
      } else if (online && !v.canClue) {
        const need = g.phase === 'clue' ? 'chief' : 'guess';
        const there = v.players.some((p) => p.connected && p.team === (g.mode === 'duo' && need === 'guess' ? other(g.team) : g.team) && (g.mode === 'duo' || p.role === need));
        if (!there) msg(g.mode === 'duo' ? 'Die andere Seite ist gerade weg. Die Uhr wartet.' : need === 'chief' ? 'Der Hinweisgeber fehlt. Ohne Ersatz verfällt der Zug.' : 'Es fehlt jemand zum Raten. Ohne Ersatz verfällt der Zug.');
        else if (g.phase === 'guess' && v.you.team === g.team) msg('Jetzt nichts verraten, auch nicht mit dem Gesicht.');
        else if (v.you.team === null) msg('Du schaust zu.');
      }
    }
    if (online && g.phase !== 'over') {
      const extra = [];
      for (const t of [0, 1]) {
        if (v.vacant[t] && (v.you.team === null || v.you.team === t)) extra.push([`Hinweise für ${TEAM_NAMES[t]} übernehmen`, t, 'chief']);
        if (v.canJoin && !(g.coop && t !== g.home)) extra.push([g.mode === 'duo' ? `Bei ${SIDE_NAMES[t]} mitspielen` : `Bei ${TEAM_NAMES[t]} mitraten`, t, 'guess']);
      }
      if (extra.length) list.push({ k: 'join', sig: extra, build: () => h('div', null, extra.map(([label, team, role]) => btn(label, () => act('wa:seat', { team, role })))) });
    }
    sections(actions, list);
  }

  function renderLog(g) {
    logBox.classList.toggle('is-up', logUp);
    const cancel = online && view.host && g.phase !== 'over';
    sections(logBox, [
      { k: 'h', build: () => h('h3', null, 'Bisherige Hinweise', h('button', { type: 'button', class: 'wa-btn is-quiet x', onclick: () => { logUp = false; renderLog(view.g); } }, 'Schließen')) },
      { k: 'l', sig: [g.round, g.log], build: () => h('ol', null, g.log.length ? g.log.slice().reverse().map((e) => h('li', { class: `wa-t${e.team}` }, symIn(e.team),
        h('b', null, e.auto ? 'Automatik' : `${e.word} ${numText(e.num)}`), e.picks.map((p) => h('span', { class: `p wa-t${p.k}` }, p.w)))) : h('li', null, 'Noch keine')) },
      ...(cancel ? [{ k: 'c', sig: armed, build: () => btn(armed ? 'Wirklich abbrechen?' : 'Runde abbrechen', () => { if (armed) toLobby(); else { armed = true; renderLog(g); } }, 'is-quiet') }] : []),
    ]);
  }

  /** Splits a long word near its middle, between syllables as far as a simple rule can tell. */
  function halves(word) {
    let best = Math.ceil(word.length / 2);
    let gap = 99;
    for (let i = 3; i <= word.length - 3; i++) {
      const fits = /[aeiouyäöü]/i.test(word[i + 1] ?? '') && /[^aeiouyäöü]/i.test(word[i]) && !/^(ch|ck|ph|th|qu)$/i.test(word.slice(i - 1, i + 1)) && word.slice(i - 2, i + 1) !== 'sch';
      if (fits && Math.abs(i - word.length / 2) < gap) { gap = Math.abs(i - word.length / 2); best = i; }
    }
    return `${word.slice(0, best)}-\n${word.slice(best)}`;
  }

  // One line per card. Measured in the DOM: system fonts track differently per size, so canvas metrics run short.
  function fitWords() {
    if (dead || play.hidden || !board.children.length) return;
    const width = board.children[0].clientWidth - (root.classList.contains('is-tall') ? 5 : 14);
    const height = board.children[0].clientHeight;
    if (width <= 0) return;
    const max = Math.min(27, Math.max(13, width / 6), height * 0.42);
    const sig = `${width}|${Math.round(max)}`;
    for (const span of board.querySelectorAll('.wa-txt')) {
      if (span.dataset.fit === sig) continue;
      span.dataset.fit = sig;
      const back = span.parentNode.classList.contains('wa-back');
      let size = back ? Math.min(max * 0.8, 17) : max;
      span.textContent = span.dataset.word ||= span.textContent;
      span.style.whiteSpace = '';
      span.style.fontSize = `${size}px`;
      while (size > 11 && span.scrollWidth > width) span.style.fontSize = `${(size = Math.max(11, size - 0.5))}px`;
      if (span.scrollWidth > width) {
        span.textContent = halves(span.dataset.word);
        span.style.whiteSpace = 'pre-line';
        while (size > 9.5 && span.scrollWidth > width) span.style.fontSize = `${(size -= 0.5)}px`;
      }
    }
  }

  // ---------------------------------------------------------------- layout, keyboard, clock
  const kb = keyboard(container, root, () => { layout(); requestAnimationFrame(fitWords); });
  function layout() {
    const w = container.clientWidth;
    const hgt = container.clientHeight;
    if (kb.isOpen() || !w) return;
    const flat = hgt < 520 && w >= 600;
    root.classList.toggle('is-tall', w < 700 && !flat);
    root.classList.toggle('is-flat', flat);
    fitWords();
  }
  const resizer = new ResizeObserver(() => { layout(); kb.fit(); });
  resizer.observe(container);
  offs.push(() => resizer.disconnect(), kb.destroy);
  document.fonts?.ready.then(() => { if (!dead) { board.querySelectorAll('.wa-txt').forEach((s) => delete s.dataset.fit); fitWords(); } });

  function tick(dt) {
    updateTime();
    if (online) gone.hidden = net.isHost || roster().find((p) => p.isHost)?.connected !== false;
    if (online && !net.isHost) {
      syncWait -= dt;
      if (!view && syncWait <= 0) {
        syncWait = 1000;
        net.send('sync', {});
      }
      return;
    }
    if (paused || !game || game.phase === 'over') return;
    if (online && duo()) {
      const stands = duoStands();
      if (stands !== view?.stands) publish();
      if (stands) return;
    }
    if ((duo() || settings.timer) && (online || offlineScreen === 'game')) {
      left -= dt;
      if (left <= 0) {
        if (!duo()) return skipTurn('Die Zeit ist abgelaufen');
        const before = game.step;
        timeUp(game);
        afterMove(before);
        return publish();
      }
    }
    if (online && !duo()) {
      if (members(game.team, game.phase === 'clue' ? 'chief' : 'guess').length) absentLeft = ABSENT_MS;
      else {
        absentLeft -= dt;
        if (absentLeft <= 0) skipTurn(`${TEAM_NAMES[game.team]} war nicht da`);
      }
    }
  }
  offs.push(ticker(tick, 250));

  // Leaving the app must not leave the key on screen.
  function hideKey() {
    if (!game && !view?.g) return;
    if (!online && game?.phase === 'clue' && offlineScreen === 'game') {
      offlineScreen = 'cover';
      publish();
    } else if (online && keyOpen && view?.hasKey && view.g.phase !== 'over') {
      keyOpen = false;
      renderGame(view);
    }
  }
  const onVisibility = () => {
    if (document.hidden) hideKey();
    else if (online && !net.isHost) net.send('sync', {});
  };
  document.addEventListener('visibilitychange', onVisibility);
  const onLeave = () => { if (online && net.isHost) saveTable(); };
  window.addEventListener('pagehide', onLeave);
  offs.push(() => document.removeEventListener('visibilitychange', onVisibility), () => window.removeEventListener('pagehide', onLeave));

  // ---------------------------------------------------------------- network
  if (online) {
    const fromHost = (from) => roster().some((p) => p.id === from && p.isHost);
    offs.push(net.on('sync', (_data, from) => {
      if (!net.isHost || Date.now() - (lastSync.get(from) || 0) < 400) return;
      if (!roster().some((p) => p.id === from)) return;
      lastSync.set(from, Date.now());
      net.send('wa:view', viewFor(from), from);
    }));
    for (const type of ['wa:seat', 'wa:clue', 'wa:tap', 'wa:pass', 'wa:mark']) {
      offs.push(net.on(type, (data, from) => { if (net.isHost) handle(from, type, data); }));
    }
    offs.push(net.on('wa:view', (data, from) => {
      if (!net.isHost && fromHost(from) && data && typeof data === 'object') show(data);
    }));
    offs.push(net.on('wa:err', (data, from) => {
      if (!fromHost(from) || !view?.g) return;
      error = String(data?.msg ?? '');
      renderActions(view);
    }));
    offs.push(net.onPlayers((players) => {
      if (!net.isHost) return;
      if (!game) {
        for (const id of [...seats.keys()]) if (!players.some((p) => p.id === id)) { seats.delete(id); known.delete(id); }
        seatNewcomers();
      }
      publish();
    }));
  }

  // ---------------------------------------------------------------- start
  layout();
  if (!online) publish();
  else if (net.isHost) {
    restoreTable();
    if (!game) seatNewcomers();
    publish();
  } else {
    play.hidden = true;
    cover.hidden = true;
    sections(headRow, [{ k: 't', build: () => h('h2', null, 'Wortagenten') }]);
    sections(scroll, [{ k: 'w', build: () => h('p', null, 'Der Tisch wird gedeckt …') }]);
    syncWait = 1000;
    net.send('sync', {});
  }

  return {
    restart() {
      if (dead || (online && !net.isHost)) return;
      paused = false;
      if (game) newRound();
      else publish();
    },
    setPaused(value) {
      const next = Boolean(value);
      if (dead || online || paused === next) return;
      if (next) hideKey();
      paused = next;
      if (view) view.remaining = view.remaining === null ? null : Math.max(0, left);
      if (!next) publish();
    },
    destroy() {
      if (dead) return;
      dead = true;
      table.clear();
      offs.forEach((off) => off?.());
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      clearTimeout(lookTimer);
      root.remove();
    },
    debug: () => ({ game, settings, seats, view, left, tally, offlineScreen }),
  };
}
