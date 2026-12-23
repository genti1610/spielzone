// Schach: flow of a game against the computer, at one device, online, and the exercises.
// Rules: chess/rules.js + game.js, computer: chess/search.js (in chess/worker.js), 3D board: chess/board3d.js, controls: chess/ui.js.
import * as rules from './chess/rules.js';
import { createGame, replay } from './chess/game.js';
import { createChessBoard } from './chess/board3d.js';
import { createUi, TIMES } from './chess/ui.js';
import { LEVELS } from './chess/levels.js';
import { bookMove, openingName } from './chess/openings.js';
import { PUZZLES, THEMES } from './chess/puzzles.js';

const { MAT_POINTS } = rules;
const STORE = 'spielzone_chess';
const DEMO = 'e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 f3h4 h6g5 h4f5 c7c6 g2g4 h5f6 h1g1 c6b5 h2h4 g5g6 h4h5 g6g5 d1f3 f6g8 c1f4 g5f6 b1c3 f8c5 c3d5 f6b2 f4d6 c5g1 e4e5 b2a1 f1e2 b8a6 f5g7 e8d8 f3f6 g8f6 d6e7'.split(' ');
const DRAWS = {
  stalemate: ['Patt', 'Kein Zug mehr möglich, aber auch kein Schach. Die Partie endet remis.'],
  fifty: ['Remis', '50 Züge lang wurde nicht geschlagen und kein Bauer bewegt.'],
  threefold: ['Remis', 'Dieselbe Stellung stand zum dritten Mal auf dem Brett.'],
  material: ['Remis', 'Mit diesen Figuren kann niemand mehr mattsetzen.'],
  agreed: ['Remis', 'Beide Seiten haben sich geeinigt.'],
  timedraw: ['Remis', 'Die Zeit ist um, aber die andere Seite kann nicht mehr mattsetzen.'],
};
const sideName = (c) => (c === 1 ? 'Weiß' : 'Schwarz');
const parseTime = (t) => {
  const [min, inc = 0] = String(t).split('+').map(Number);
  return min ? { base: min * 60000, inc: inc * 1000 } : null;
};

export const chessInternals = {
  createInitialState: rules.createInitialState,
  generateLegalMoves: rules.generateLegalMoves,
  applyMoveRaw: rules.applyMoveRaw,
  computePosKey: rules.computePosKey,
  getGameStatus: rules.getGameStatus,
  isInsufficientMaterial: rules.isInsufficientMaterial,
};

export function mountChessRoyal(container, { onScore = () => {}, sound, net } = {}) {
  const online = Boolean(net);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;

  /* ---- Stored choices ---- */
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORE)) ?? {};
  } catch {
    // blocked or unreadable: defaults
  }
  const oneOf = (v, list, d) => (list.includes(v) ? v : d);
  const opts = {
    tab: oneOf(stored.tab, ['bot', 'duo', 'task'], 'bot'),
    level: oneOf(stored.level, LEVELS.map((l) => l.id), 2),
    color: oneOf(stored.color, ['w', 'z', 'b'], 'w'),
    time: oneOf(stored.time, TIMES.map((t) => t[0]), '0'),
    turn: stored.turn === true,
    flat: stored.flat === true,
  };
  const won = new Set(Array.isArray(stored.won) ? stored.won : []);
  const solved = new Set(Array.isArray(stored.solved) ? stored.solved : []);
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ ...opts, won: [...won], solved: [...solved] }));
    } catch {
      // private mode: choices last for this visit
    }
  }

  /* ---- State ---- */
  let mode = online ? 'online' : 'start'; // start | bot | duo | task | online
  let game = createGame();
  let me = 1; // colour at the lower edge / of the person in bot games
  let side = 1; // colour shown at the lower edge
  let selected = -1;
  let wasSelected = false;
  let promo = null; // { list, placed }
  let shownPly = null; // looking back at an earlier position
  let result = null; // { type, winner }
  let endOpen = false;
  let menuOpen = false;
  let clock = null; // { w, b, inc, run, at }
  let score = 0;
  let bonus = Infinity;
  let helped = false;
  let paused = false;
  let destroyed = false;
  let task = { i: 0, step: 0, busy: false, missed: false };
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms);
    timers.add(t);
    return t;
  };
  let epoch = 0; // grows with every new game: late animations and answers are dropped

  // Online: the host owns the game, guests send wishes and show the host's state.
  let seats = { w: null, b: null };
  let scores = { w: 0, b: 0 };
  let offer = null; // { kind: 'undo' | 'new' | 'draw', by: 'w' | 'b' }
  let gameNo = 0;
  let roomTime = opts.time;
  let synced = false;
  let sentAt = 0;
  let hostWasHere = true;
  let netTimer = null;
  const goneSince = new Map();
  const unsubscribe = [];
  const keyOf = (c) => (c === 1 ? 'w' : 'b');
  const colorOf = (k) => (k === 'w' ? 1 : -1);
  const myKey = () => (seats.w === net.selfId ? 'w' : seats.b === net.selfId ? 'b' : null);
  const personOf = (id) => net.players().find((p) => p.id === id);
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const hosting = () => !online || net.isHost;

  /* ---- Sounds: wood on wood ---- */
  function clack(force) {
    if (mode === 'start') return;
    sound.noise(0.03 + force * 0.03, 0.05 + force * 0.09, 700 + force * 500);
    sound.tone(210 - force * 80, 0.06 + force * 0.05, 'triangle', 0.05 + force * 0.07, 90);
  }
  const chime = (list, gap = 90) => list.forEach((f, i) => later(() => sound.tone(f, 0.16, 'triangle', 0.08), i * gap));

  const ui = createUi(container, act);
  let board;
  try {
    board = createChessBoard(ui.el.stage, { calm, touch, press, drop, clack });
  } catch (error) {
    ui.destroy();
    throw error;
  }

  /* ---- Who may move ---- */
  function movable() {
    if (result || promo || shownPly !== null || paused) return 0;
    if (mode === 'bot') return game.turn === me ? me : 0;
    if (mode === 'duo') return game.turn;
    if (mode === 'task') return !task.busy && game.turn === me ? me : 0;
    if (mode === 'online') return synced && !sentAt && seats.w && seats.b && myKey() === keyOf(game.turn) ? game.turn : 0;
    return 0;
  }

  function press(manSq, planeSq) {
    const c = movable();
    if (shownPly !== null && mode !== 'start') { backToGame(); return -1; }
    if (!c) return -1;
    const spots = [manSq, planeSq].filter((s) => s >= 0);
    if (selected >= 0) {
      const to = spots.find((s) => game.legal.some((m) => m.from === selected && m.to === s));
      if (to !== undefined) { attempt(selected, to, false); return -1; }
    }
    const own = spots.find((s) => game.state.board[s] * c > 0);
    wasSelected = own !== undefined && own === selected;
    selected = own ?? -1;
    if (own !== undefined && !wasSelected) sound.tone(420, 0.03, 'triangle', 0.04);
    marks();
    return selected;
  }

  function drop(from, to, moved) {
    if (moved && to >= 0 && to !== from && game.legal.some((m) => m.from === from && m.to === to)) return attempt(from, to, true);
    if (!moved && wasSelected) { selected = -1; marks(); }
    return false;
  }

  function attempt(from, to, placed) {
    const list = game.legal.filter((m) => m.from === from && m.to === to);
    if (!list.length) return false;
    if (list.length > 1) {
      promo = { list, placed };
      ui.promo(board.screenOf(to), game.turn, [5, 4, 3, 2]);
      return placed;
    }
    choose(list[0], placed);
    return true;
  }

  function choose(mv, placed) {
    selected = -1;
    if (online && !net.isHost) {
      net.send('chess.move', { uci: rules.uciOf(mv), ply: game.ply, game: gameNo }, hostId());
      sentAt = performance.now();
      marks();
      return;
    }
    if (mode === 'task') taskMove(mv, placed);
    else commit(mv, placed);
  }

  /* ---- Showing ---- */
  function checkSquare(st = game.state) {
    const k = rules.findKing(st.board, st.turn);
    return k >= 0 && rules.isSquareAttacked(st.board, k, -st.turn) ? k : -1;
  }
  function marks() {
    const ply = shownPly ?? game.ply;
    board.mark({ selected, last: game.moves[ply - 1] ?? null, targets: selected >= 0 ? uniqueTargets() : [] });
  }
  function uniqueTargets() {
    const seen = new Map();
    for (const m of game.legal) if (m.from === selected) seen.set(m.to, m);
    return [...seen.values()];
  }
  /** Sets the men without animation. */
  function lay(ply = game.ply) {
    const st = game.states[ply];
    board.setPosition(st.board, game.lost(ply));
    board.setCheck(checkSquare(st));
    board.setArrow(-1);
    marks();
  }
  function backToGame() {
    shownPly = null;
    lay();
    refresh();
  }

  function layout() {
    ui.layout();
    const start = mode === 'start';
    refresh();
    board.setView({ rect: ui.free(start ? 'start' : 'game'), tall: ui.root.classList.contains('is-tall'), side, flat: opts.flat && !start, demo: start });
    const r = ui.free(start ? 'start' : 'game');
    ui.root.style.setProperty('--cx', `${r.x + r.w / 2}px`);
  }

  function names(c) {
    if (mode === 'bot') return c === me ? 'Du' : `${LEVELS[opts.level - 1].name} (${opts.level})`;
    if (mode === 'task') return c === me ? 'Du' : 'Gegner';
    if (mode === 'online') {
      const p = personOf(seats[keyOf(c)]);
      return p ? p.name + (p.id === net.selfId ? ' (Du)' : '') : 'Platz frei';
    }
    return sideName(c);
  }

  function status() {
    if (shownPly !== null) return ['Rückblick', `Zug ${Math.ceil(shownPly / 2)}. Aufs Brett tippen, um zurückzukehren`];
    if (result) return result.winner ? [`${sideName(result.winner)} gewinnt`, endReason()] : ['Remis', ''];
    const check = checkSquare() >= 0;
    if (mode === 'task') {
      const t = PUZZLES[task.i];
      return [`Aufgabe ${task.i + 1}: ${THEMES[t.t][0]}`, `${sideName(me)} ist am Zug. ${THEMES[t.t][1]}`];
    }
    if (online) {
      if (!synced) return ['Verbinde …', 'Der Host schickt gleich den Stand'];
      if (!seats.w || !seats.b) return ['Platz frei', 'Es fehlt eine zweite Person'];
      const p = personOf(seats[keyOf(game.turn)]);
      if (p && !p.connected) return [`${p.name} ist weg`, 'Kann jederzeit zurückkommen'];
    }
    const mine = (mode === 'bot' && game.turn === me) || (online && myKey() === keyOf(game.turn));
    const opening = game.ply && game.ply < 24 ? openingName(game.ucis) : '';
    const who = mine ? 'Du bist am Zug' : mode === 'bot' ? 'Gegner denkt nach' : `${mode === 'online' ? names(game.turn) : sideName(game.turn)} ist am Zug`;
    return [check ? `Schach! ${who}` : who, opening || (game.ply ? `Zug ${game.state.fullmove}` : 'Weiß beginnt')];
  }

  function endReason() {
    return { mate: 'Schachmatt', time: 'Zeit abgelaufen', resign: 'Aufgegeben' }[result.type] ?? '';
  }

  const plusOf = (lost) => {
    const v = (list) => list.reduce((n, t) => n + MAT_POINTS[t], 0);
    return v(lost[-1]) - v(lost[1]); // lead of White
  };

  function refresh() {
    if (destroyed) return;
    if (mode === 'start') {
      const groups = Object.entries(THEMES).map(([t, [name]]) => ({ name, items: PUZZLES.map((p, i) => ({ i, t: p.t, done: solved.has(i) })).filter((x) => x.t === t) })).filter((g) => g.items.length);
      const open = PUZZLES.findIndex((_, i) => !solved.has(i));
      ui.game(null);
      ui.panel('start', { opts, won: [...won], groups, nextTask: Math.max(0, open), canClose: false });
      return;
    }
    const ply = shownPly ?? game.ply;
    const lost = game.lost(ply);
    const lead = plusOf(lost);
    const st = game.states[ply];
    const plate = (c) => ({
      color: c, name: names(c), lost: lost[-c].slice().sort((a, b) => b - a), plus: lead * c,
      turn: !result && game.turn === c, clock: clock ? timeOf(c) : null,
      note: mode === 'duo' ? (c === 1 ? 'Spieler 1' : 'Spieler 2') : online && !personOf(seats[keyOf(c)])?.connected && seats[keyOf(c)] ? 'getrennt' : '',
    });
    const spectator = online && synced && !myKey();
    const flatTool = opts.flat ? { act: 'flat', icon: 'solid', text: '3D', label: 'Räumliche Ansicht' } : { act: 'flat', icon: 'flat', text: '2D', label: 'Flache Draufsicht' };
    const tools = [
      mode === 'task' ? null : { act: 'undo', icon: 'undo', text: 'Zurück', label: 'Zug zurücknehmen', off: !canUndo() },
      online ? null : { act: 'hint', icon: 'hint', text: 'Tipp', label: 'Tipp zeigen', off: !movable() },
      flatTool,
      { act: 'flip', icon: 'flip', text: 'Drehen', label: 'Brett drehen' },
      mode === 'task' ? { act: 'skip', icon: 'next', text: 'Nächste', label: 'Nächste Aufgabe' } : null,
      { act: 'menu', icon: 'menu', text: 'Menü', label: 'Menü' },
    ].filter(Boolean).filter((t) => !spectator || t.act === 'flat' || t.act === 'flip');
    const asks = { undo: 'möchte den letzten Zug zurücknehmen.', new: 'möchte eine neue Partie.', draw: 'bietet Remis an.' };
    const askMe = online && offer && myKey() && offer.by !== myKey();
    const s = status();
    if (online && offer && offer.by === myKey()) s[1] = 'Warte auf die Antwort der anderen Seite';
    ui.game({
      top: plate(-side), bottom: plate(side), status: s, long: mode === 'task' && !result, check: shownPly === null && !result && checkSquare() >= 0,
      sans: game.sans, shown: ply, offset: game.states[0].turn === 1 ? 0 : 1, firstNo: game.states[0].fullmove,
      tools, ask: askMe ? `${names(colorOf(offer.by))} ${asks[offer.kind]}` : '',
    });
    board.setCheck(checkSquare(st));
    if (menuOpen) ui.panel('menu', menuModel());
    else if (endOpen && (result || mode === 'task')) ui.panel('end', endModel());
    else ui.panel(null);
  }

  function menuModel() {
    if (online) {
      return {
        title: 'Partie', time: net.isHost ? roomTime : undefined, timeLocked: game.ply > 0,
        note: net.isHost ? '' : `Bedenkzeit: ${TIMES.find((t) => t[0] === roomTime)?.[1] ?? 'Ohne'}. Der Host kann sie ändern.`,
        buttons: [['draw', 'Remis anbieten', Boolean(result || offer || !game.ply)], ['resign', 'Aufgeben', Boolean(result || !game.ply)], ['new', 'Neue Partie vorschlagen', Boolean(offer)]],
      };
    }
    return { title: 'Pause', note: mode === 'bot' ? `Gegner: ${LEVELS[opts.level - 1].name}, Stufe ${opts.level} von ${LEVELS.length}.` : '', buttons: [['again', mode === 'task' ? 'Aufgabe neu aufstellen' : 'Neu aufstellen'], ...(mode === 'task' ? [] : [['resign', 'Aufgeben', Boolean(result || !game.ply)]]), ['home', 'Zur Auswahl']] };
  }

  function endModel() {
    if (mode === 'task') {
      const left = PUZZLES.length - solved.size;
      return { title: 'Gelöst!', text: left ? `${task.missed ? 'Im zweiten Anlauf.' : 'Auf Anhieb.'} Noch ${left} von ${PUZZLES.length} offen.` : 'Damit hast du alle Aufgaben gelöst.', buttons: [['skip', 'Nächste Aufgabe'], ['home', 'Zur Auswahl']] };
    }
    const moves = Math.ceil(game.ply / 2);
    let title, text;
    if (!result.winner) [title, text] = DRAWS[result.type];
    else {
      title = { mate: 'Schachmatt!', time: 'Zeit um!', resign: 'Aufgegeben' }[result.type];
      const winner = online ? names(result.winner) : mode === 'bot' ? (result.winner === me ? 'Du gewinnst' : `${LEVELS[opts.level - 1].name} gewinnt`) : `${sideName(result.winner)} gewinnt`;
      text = `${winner}${online ? ' gewinnt' : ''} nach ${moves} ${moves === 1 ? 'Zug' : 'Zügen'}.`;
    }
    if (online) return { title, text, buttons: myKey() ? [offer ? (offer.by === myKey() ? ['wait', 'Warte auf Antwort'] : ['yes', 'Neue Partie annehmen']) : ['new', 'Neue Partie'], ['look', 'Brett ansehen']] : [['look', 'Brett ansehen']] };
    const up = mode === 'bot' && result.winner === me && opts.level < LEVELS.length;
    return { title, text, buttons: [...(up ? [['up', `Weiter gegen ${LEVELS[opts.level].name}`]] : []), ['again', 'Nochmal'], ['look', 'Brett ansehen'], ['home', 'Zur Auswahl']] };
  }

  /* ---- Clock ---- */
  // Pause and the open menu stop the clock, except online.
  const held = () => !online && (paused || menuOpen);
  function setMenu(open) {
    settleClock();
    menuOpen = open;
    refresh();
  }
  function timeOf(c) {
    const left = clock[keyOf(c)];
    return clock.run === c && !held() ? left - (performance.now() - clock.at) : left;
  }
  function newClock(t) {
    const p = parseTime(t);
    clock = p && { w: p.base, b: p.base, inc: p.inc, run: 0, at: performance.now() };
  }
  function settleClock() {
    if (!clock) return;
    if (clock.run) clock[keyOf(clock.run)] = Math.max(0, timeOf(clock.run));
    clock.at = performance.now();
  }
  let lastTick = performance.now();
  const ticker = setInterval(() => {
    const now = performance.now();
    // A device that slept or a hidden tab does not lose the time (at one device only).
    if (clock?.run && !online && now - lastTick > 1500) clock.at += now - lastTick - 200;
    lastTick = now;
    if (sentAt && now - sentAt > 4000) { sentAt = 0; net.send('chess.sync', null, hostId()); lay(); refresh(); }
    if (!clock || result || paused || mode === 'start') return;
    for (const c of [1, -1]) ui.clock(c === side ? 'bottom' : 'top', timeOf(c));
    if (clock.run && hosting() && timeOf(clock.run) <= 0) {
      const loser = clock.run;
      settleClock();
      finish(game.canMate(-loser) ? { type: 'time', winner: -loser } : { type: 'timedraw', winner: 0 });
      if (online) publish();
    }
  }, 100);

  /* ---- Moves ---- */
  function commit(mv, placed) {
    const mover = game.turn;
    settleClock();
    const san = game.push(mv);
    if (clock) {
      if (game.ply > 1) clock[keyOf(mover)] += clock.inc;
      clock.run = -mover;
    }
    offer = null;
    shownPly = null;
    const points = (mv.cap ? MAT_POINTS[mv.cap] * 15 : 0) + (mv.promo ? MAT_POINTS[mv.promo] * 10 : 0) + (san.endsWith('+') ? 15 : 0);
    if (online) scores[keyOf(mover)] += points;
    else if (mode === 'duo' || mover === me) score += points;
    tellScore();
    show(mv, placed);
    const end = game.status();
    if (end) finish(end);
    if (online) publish();
    if (!result && mode === 'bot') askComputer();
  }

  /** Animates the move just made. */
  function show(mv, placed) {
    selected = -1;
    board.setArrow(-1);
    board.setCheck(-1);
    if (mode === 'duo' && opts.turn && !result) later(() => { if (mode === 'duo') { side = game.turn; layout(); } }, 650);
    const at = epoch, ply = game.ply;
    board.playMove(mv, placed).then(() => {
      if (destroyed || at !== epoch || ply !== game.ply || shownPly !== null) return;
      if (checkSquare() >= 0 && !result) {
        ui.toast('Schach!');
        chime([392, 330], 110);
      }
      board.setCheck(checkSquare());
    });
    marks();
    refresh();
    board.setCheck(-1);
  }

  function tellScore() {
    onScore(online ? scores[myKey()] || 0 : score);
  }

  function finish(end) {
    if (result) return;
    result = { type: end.type, winner: end.winner };
    menuOpen = false;
    offer = null;
    selected = -1;
    stopComputer();
    if (clock) { settleClock(); clock.run = 0; }
    if (end.winner) {
      if (online) scores[keyOf(end.winner)] += 500;
      else if (mode === 'duo') score += end.type === 'mate' ? 500 : 0;
      else if (end.winner === me) {
        score += Math.min(bonus, LEVELS[opts.level - 1].bonus);
        if (!helped) won.add(opts.level);
        save();
      }
    }
    tellScore();
    celebrate();
  }

  function celebrate() {
    const at = epoch;
    const mate = result.type === 'mate';
    const good = !result.winner ? null : online ? (myKey() ? myKey() === keyOf(result.winner) : true) : mode === 'duo' || result.winner === me;
    later(() => {
      if (at !== epoch || !result) return;
      if (mate) board.finale(result.winner);
      if (good === null) chime([392, 392], 160);
      else if (good) chime([523, 659, 784, 1047], 110);
      else chime([330, 262, 196], 170);
    }, mate ? 650 : 100);
    later(() => {
      if (at !== epoch || !result) return;
      endOpen = true;
      refresh();
    }, mate ? 2300 : 700);
    refresh();
  }

  function canUndo() {
    if (online) return synced && !result && !offer && Boolean(myKey()) && game.ply > 0;
    return game.ply > (mode === 'bot' && me === -1 ? 1 : 0);
  }

  function undo(plies) {
    stopComputer();
    epoch++;
    promo = null;
    ui.promo(null);
    for (let i = 0; i < plies; i++) game.pop();
    result = null;
    endOpen = false;
    shownPly = null;
    selected = -1;
    if (clock) { clock.run = game.ply ? game.turn : 0; clock.at = performance.now(); if (clock.w <= 0 || clock.b <= 0) newClock(online ? roomTime : opts.time); }
    lay();
    refresh();
    sound.tone(300, 0.07, 'triangle', 0.06, 200);
  }

  /* ---- The computer ---- */
  let worker = null;
  let workerBroken = false;
  let askNo = 0;
  let asking = false;
  function stopComputer() {
    askNo++;
    if (asking && worker) { // a running search cannot be interrupted from outside
      worker.terminate();
      worker = null;
    }
    asking = false;
  }
  function think(play) {
    stopComputer();
    const id = askNo;
    asking = true;
    const job = { id, fen: game.startFen, moves: game.ucis.slice(), play };
    return new Promise((resolve) => {
      const answer = (data) => {
        if (destroyed || data.id !== askNo) return;
        asking = false;
        resolve(data.uci);
      };
      const local = async () => {
        workerBroken = true;
        const { createEngine } = await import('./chess/search.js');
        if (destroyed || id !== askNo) return;
        const engine = createEngine({ hashBits: 16 });
        engine.setPosition(job.fen, job.moves);
        answer({ id, uci: engine.play(play.ms ? { ...play, ms: Math.min(play.ms, 350) } : { ...play, depth: Math.min(play.depth, 3) })?.uci });
      };
      if (workerBroken) { local(); return; }
      try {
        worker ??= new Worker(new URL('./chess/worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => answer(data);
        worker.onerror = () => { worker?.terminate(); worker = null; local(); };
        worker.postMessage(job);
      } catch {
        local();
      }
    });
  }
  async function askComputer() {
    if (mode !== 'bot' || result || paused || game.turn === me) return;
    const lv = LEVELS[opts.level - 1];
    const at = epoch, ply = game.ply, start = performance.now();
    let play = lv.play;
    if (clock) play = { ...play, ...(play.ms ? { ms: Math.max(60, Math.min(play.ms, timeOf(game.turn) / 22 + clock.inc * 0.6)) } : {}) };
    const known = ply < lv.book ? bookMove(game.ucis) : null;
    const uci = known ?? await think(play);
    const wait = Math.max(0, 750 + Math.random() * 350 - (performance.now() - start));
    later(() => {
      if (at !== epoch || ply !== game.ply || paused || result || mode !== 'bot') return;
      const mv = game.find(uci);
      if (mv) commit(mv, false);
    }, clock && timeOf(game.turn) < 20000 ? Math.min(wait, 300) : wait);
  }
  async function hint() {
    if (!movable()) return;
    if (mode === 'task') {
      const mv = game.find(PUZZLES[task.i].sol[task.step]);
      task.missed = true;
      if (selected === mv.from) board.setArrow(mv.from, mv.to);
      else { selected = mv.from; marks(); }
      return;
    }
    const at = epoch, ply = game.ply;
    ui.toast('Moment …', 'is-calm', 900);
    const uci = await think({ ms: 1100 });
    if (at !== epoch || ply !== game.ply) return;
    const mv = game.find(uci);
    if (!mv) return;
    helped = true;
    score = Math.max(0, score - 25);
    tellScore();
    selected = mv.from;
    marks();
    board.setArrow(mv.from, mv.to);
  }

  /* ---- Starting ---- */
  function reset(fen = null) {
    stopComputer();
    epoch++;
    game = createGame(fen);
    result = null;
    promo = null;
    ui.promo(null);
    selected = -1;
    shownPly = null;
    endOpen = false;
    menuOpen = false;
    offer = null;
    sentAt = 0;
    score = 0;
    helped = false;
    bonus = Infinity;
    clock = null;
  }
  function startGame() {
    mode = opts.tab === 'duo' ? 'duo' : 'bot';
    reset();
    me = mode === 'duo' || opts.color === 'w' ? 1 : opts.color === 'b' ? -1 : Math.random() < 0.5 ? 1 : -1;
    side = me;
    bonus = LEVELS[opts.level - 1].bonus;
    newClock(opts.time);
    onScore(0);
    lay();
    layout();
    chime([330, 440], 90);
    askComputer();
  }
  function home() {
    mode = 'start';
    reset();
    side = 1;
    lay();
    layout();
    demoStep();
  }
  function demoStep() {
    const at = epoch;
    later(() => {
      if (at !== epoch || mode !== 'start') return;
      if (!paused && !document.hidden) {
        const mv = game.find(DEMO[game.ply]);
        if (!mv) {
          if (game.ply < DEMO.length + 1) { epoch++; board.finale(1); later(() => { if (mode === 'start') { game = createGame(); lay(); demoStep(); } }, 6500); return; }
        } else {
          game.push(mv);
          board.playMove(mv);
          board.mark({ last: mv });
        }
      }
      demoStep();
    }, 1900);
  }

  /* ---- Exercises ---- */
  function openTask(i) {
    mode = 'task';
    const t = PUZZLES[i];
    reset(t.fen);
    task = { i, step: 0, busy: false, missed: false };
    me = game.turn;
    side = me;
    onScore(solved.size);
    lay();
    layout();
  }
  function taskMove(mv, placed) {
    const t = PUZZLES[task.i];
    const right = rules.uciOf(mv) === t.sol[task.step];
    game.push(mv);
    const mate = game.status()?.type === 'mate';
    task.busy = true;
    show(mv, placed);
    const at = epoch;
    if (right || mate) {
      task.step += 2;
      const reply = t.sol[task.step - 1];
      if (mate || !reply) {
        later(() => {
          if (at !== epoch) return;
          solved.add(task.i);
          save();
          onScore(solved.size);
          if (mate) board.finale(me);
          ui.toast('Richtig!', 'is-good');
          chime([523, 659, 784], 90);
          later(() => { if (at === epoch) { endOpen = true; refresh(); } }, mate ? 1500 : 700);
        }, 480);
        return;
      }
      ui.toast('Richtig!', 'is-good', 800);
      later(() => {
        if (at !== epoch) return;
        const r = game.find(reply);
        game.push(r);
        task.busy = false;
        show(r, false);
      }, 850);
      return;
    }
    task.missed = true;
    later(() => {
      if (at !== epoch) return;
      ui.toast('Das reicht nicht', 'is-calm');
      sound.tone(200, 0.16, 'triangle', 0.08, 130);
    }, 420);
    later(() => {
      if (at !== epoch) return;
      game.pop();
      task.busy = false;
      lay();
      refresh();
    }, 1250);
  }
  function nextTask() {
    for (let k = 1; k <= PUZZLES.length; k++) {
      const i = (task.i + k) % PUZZLES.length;
      if (!solved.has(i) || k === PUZZLES.length) { openTask(solved.size === PUZZLES.length ? (task.i + 1) % PUZZLES.length : i); return; }
    }
  }

  /* ---- Buttons ---- */
  function act(name, k, v) {
    if (destroyed) return;
    if (name !== 'promo') sound.tone(360, 0.035, 'triangle', 0.05);
    if (name === 'set') {
      if (online) {
        if (k !== 'time' || !net.isHost) return;
        roomTime = v;
        if (!game.ply && !result) newClock(v);
        publish();
        refresh();
        return;
      }
      opts[k] = k === 'level' ? Number(v) : k === 'turn' ? v === 'true' : v;
      save();
      refresh();
    } else if (name === 'start' || name === 'again') {
      if (mode === 'task' && name === 'again') openTask(task.i);
      else startGame();
    } else if (name === 'up') {
      opts.level = Math.min(LEVELS.length, opts.level + 1);
      save();
      startGame();
    } else if (name === 'task') openTask(Number(v));
    else if (name === 'skip') nextTask();
    else if (name === 'home') home();
    else if (name === 'look') { endOpen = false; refresh(); }
    else if (name === 'close') setMenu(false);
    else if (name === 'menu') setMenu(!menuOpen);
    else if (name === 'hint') hint();
    else if (name === 'flip') { side = -side; layout(); }
    else if (name === 'flat') { opts.flat = !opts.flat; save(); layout(); }
    else if (name === 'ply') {
      const p = Number(v);
      if (mode === 'task' && task.busy) return;
      shownPly = p === game.ply ? null : p;
      selected = -1;
      lay(p);
      refresh();
    } else if (name === 'promo') {
      const mv = promo?.list.find((m) => m.promo === Number(v));
      const placed = promo?.placed;
      promo = null;
      ui.promo(null);
      if (mv) choose(mv, placed);
    } else if (name === 'undo') {
      if (!canUndo()) return;
      if (online) request('undo');
      else undo(mode === 'bot' && game.turn === me && game.ply > 1 ? 2 : 1);
    } else if (name === 'resign') {
      menuOpen = false;
      if (online) {
        if (net.isHost) resign(myKey());
        else net.send('chess.resign', { game: gameNo }, hostId());
      } else finish({ type: 'resign', winner: mode === 'bot' ? -me : -game.turn });
      refresh();
    } else if (name === 'new' || name === 'draw') {
      menuOpen = false;
      request(name);
      refresh();
    } else if (name === 'yes' || name === 'no') {
      if (net.isHost) settleOffer(myKey(), name === 'yes');
      else net.send('chess.answer', { accept: name === 'yes' }, hostId());
    }
  }
  function onKey(e) {
    if (mode === 'start' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const p = Math.max(0, Math.min(game.ply, (shownPly ?? game.ply) + (e.key === 'ArrowLeft' ? -1 : 1)));
    if (mode === 'task' && task.busy) return;
    if (p === (shownPly ?? game.ply)) return;
    e.preventDefault();
    act('ply', '', p);
  }
  addEventListener('keydown', onKey);

  /* ---- Online ---- */
  const storeKey = () => `spielzone_chess_${net.code}`;

  function snapshot() {
    settleClock();
    return { game: gameNo, moves: game.ucis, seats, scores, offer, result, time: roomTime, clock: clock && { w: Math.round(clock.w), b: Math.round(clock.b), inc: clock.inc, run: clock.run } };
  }
  // Host: send the state to everyone (or one person) and keep a copy for a reload of this tab.
  function publish(to) {
    const data = snapshot();
    net.send('chess.state', data, to);
    try {
      sessionStorage.setItem(storeKey(), JSON.stringify(data));
    } catch {
      // storage full or blocked: a reload of the host then starts a new game
    }
  }
  const takeClock = (c) => { clock = c ? { ...c, at: performance.now() } : null; };

  function applySnapshot(data) {
    if (!data || !Array.isArray(data.moves) || !data.seats) return;
    const before = synced ? myKey() : null;
    const fresh = !synced || data.game !== gameNo;
    const oneMore = !fresh && data.moves.length === game.ply + 1 && game.ucis.every((u, i) => u === data.moves[i]);
    const same = !fresh && data.moves.length === game.ply && game.ucis.every((u, i) => u === data.moves[i]);
    const first = !synced;
    const hadResult = Boolean(result);
    ({ seats, scores, offer } = data);
    roomTime = data.time;
    gameNo = data.game;
    synced = true;
    takeClock(data.clock);
    if (!data.result) { result = null; endOpen = false; }
    if (oneMore) {
      const mv = game.find(data.moves[game.ply]);
      if (promo) { promo = null; ui.promo(null); }
      sentAt = 0;
      shownPly = null;
      game.push(mv);
      if (data.result) result = data.result;
      show(mv, false);
    } else if (!same) {
      epoch++;
      game = replay(data.moves);
      promo = null;
      ui.promo(null);
      sentAt = 0;
      selected = -1;
      shownPly = null;
      menuOpen = false;
      lay();
    } else if (sentAt) { // the host did not accept the move
      sentAt = 0;
      lay();
    }
    if (data.result && !hadResult) {
      result = data.result;
      if (first) endOpen = true;
      else celebrate();
    }
    if (first || myKey() !== before || fresh) side = myKey() === 'b' ? -1 : 1;
    tellScore();
    layout();
  }

  // Host: hand out the two colours; spectators move up when a seat stays empty.
  function updateSeats() {
    const list = net.players();
    const now = Date.now();
    for (const p of list) {
      if (p.connected) goneSince.delete(p.id);
      else if (!goneSince.has(p.id)) goneSince.set(p.id, now);
    }
    const before = `${seats.w}|${seats.b}`;
    for (const key of ['w', 'b']) if (seats[key] && !list.some((p) => p.id === seats[key])) seats[key] = null;
    if (myKey() === null) seats[seats.w ? 'b' : 'w'] = net.selfId;
    const other = myKey() === 'w' ? 'b' : 'w';
    const seated = list.find((p) => p.id === seats[other]);
    const waiting = list.find((p) => p.connected && p.id !== seats.w && p.id !== seats.b);
    const abandoned = seated && !seated.connected && (game.ply === 0 || now - goneSince.get(seated.id) > 60000);
    if ((!seated || abandoned) && waiting) seats[other] = waiting.id;
    return before !== `${seats.w}|${seats.b}`;
  }

  function newOnlineGame() {
    if (game.ply >= 2) seats = { w: seats.b, b: seats.w }; // a rematch swaps colours
    gameNo++;
    reset();
    scores = { w: 0, b: 0 };
    updateSeats();
    side = myKey() === 'b' ? -1 : 1;
    newClock(roomTime);
    tellScore();
    lay();
    layout();
    publish();
  }

  const rivalHere = () => Boolean(personOf(seats[myKey() === 'w' ? 'b' : 'w'])?.connected);

  // Undo, draw and a new game need the other side's consent (the portal's restart button stays the host's).
  function request(kind) {
    const mine = myKey();
    if (!mine || offer) return;
    if (!net.isHost) { net.send('chess.offer', { kind }, hostId()); return; }
    makeOffer(kind, mine);
  }
  function makeOffer(kind, by) {
    if (offer || !['undo', 'new', 'draw'].includes(kind)) return;
    if (kind === 'undo' && (!game.ply || result)) return;
    if (kind === 'draw' && (result || !game.ply)) return;
    if (kind === 'new' && (!game.ply || (by === myKey() && !rivalHere()))) { newOnlineGame(); return; }
    offer = { kind, by };
    if (by !== myKey()) chime([440, 550], 110);
    publish();
    refresh();
  }
  function settleOffer(by, accept) {
    if (!offer || offer.by === by) return;
    const { kind, by: asker } = offer;
    offer = null;
    if (accept && kind === 'new') { newOnlineGame(); return; }
    if (accept && kind === 'draw') finish({ type: 'agreed', winner: 0 });
    if (accept && kind === 'undo' && !result) undo(game.turn === colorOf(asker) && game.ply >= 2 ? 2 : 1);
    publish();
    refresh();
  }
  function resign(key) {
    if (!key || result || !game.ply) return;
    finish({ type: 'resign', winner: -colorOf(key) });
    publish();
  }
  const seatOf = (id) => (seats.w === id ? 'w' : seats.b === id ? 'b' : null);

  function hostListeners() {
    unsubscribe.push(
      net.on('chess.sync', (_, from) => {
        updateSeats();
        publish(from);
        refresh();
      }),
      net.on('chess.move', (data, from) => {
        const ok = data && seatOf(from) === keyOf(game.turn) && !result && seats.w && seats.b && data.game === gameNo && data.ply === game.ply;
        const mv = ok && typeof data.uci === 'string' && game.find(data.uci);
        if (mv) commit(mv, false);
        else publish(from); // put the sender's board right
      }),
      net.on('chess.offer', (data, from) => {
        const by = seatOf(from);
        if (by) makeOffer(data?.kind, by);
      }),
      net.on('chess.answer', (data, from) => {
        const by = seatOf(from);
        if (by) settleOffer(by, data?.accept === true);
      }),
      net.on('chess.resign', (data, from) => {
        if (data?.game === gameNo) resign(seatOf(from));
      }),
      net.onPlayers(() => {
        updateSeats();
        publish();
        refresh();
      }),
    );
    // A seat abandoned for a long time passes to a spectator.
    netTimer = setInterval(() => {
      if (updateSeats()) { publish(); refresh(); }
    }, 5000);
  }

  function startOnline() {
    onScore(0);
    if (net.isHost) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storeKey()));
        if (saved) {
          game = replay(saved.moves);
          ({ seats, scores, offer, result } = saved);
          roomTime = saved.time;
          gameNo = saved.game;
          endOpen = Boolean(result);
          takeClock(saved.clock);
        } else newClock(roomTime);
      } catch {
        newClock(roomTime); // unreadable copy: start fresh
      }
      synced = true;
      updateSeats();
      side = myKey() === 'b' ? -1 : 1;
      tellScore();
      hostListeners();
      publish();
    } else {
      const ask = () => net.send('chess.sync', null, hostId());
      unsubscribe.push(
        net.on('chess.state', (data, from) => {
          if (from === hostId()) applySnapshot(data); // only the host speaks for the game
        }),
        net.onPlayers((list) => {
          const here = Boolean(list.find((p) => p.isHost)?.connected);
          if (here && !hostWasHere) ask();
          hostWasHere = here;
          refresh();
        }),
      );
      netTimer = setInterval(() => { if (!synced) ask(); }, 1000);
      ask();
    }
    lay();
    layout();
  }

  /* ---- Portal ---- */
  const observer = new ResizeObserver(() => layout());
  observer.observe(container);
  document.fonts?.ready.then(() => { if (!destroyed) layout(); });
  if (online) startOnline();
  else home();
  board.jumpCamera();

  return {
    restart() {
      if (online) { if (net.isHost) newOnlineGame(); return; }
      if (mode === 'task') openTask(task.i);
      else if (mode !== 'start') startGame();
    },
    setPaused(value) {
      const v = Boolean(value);
      if (v === paused) return;
      if (online) { board.setPaused(v); return; } // the game goes on for the others
      if (v) settleClock();
      paused = v;
      board.setPaused(v);
      if (v) stopComputer();
      else {
        if (clock) clock.at = performance.now();
        refresh();
        askComputer();
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopComputer();
      worker?.terminate();
      clearInterval(ticker);
      clearInterval(netTimer);
      for (const t of timers) clearTimeout(t);
      removeEventListener('keydown', onKey);
      observer.disconnect();
      for (const off of unsubscribe) off();
      board.destroy();
      ui.destroy();
    },
  };
}
