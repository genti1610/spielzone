// Ludo: flow of a game, at one device or online. Rules: ludo/rules.js, bots: ludo/bots.js,
// 3D table: ludo/board3d.js, controls: ludo/ui.js.
//
// The host (or the only device) keeps the true state in `game` and changes it at once; every change yields an event.
// Everyone plays the events in order with present(); `shown` is the state after the last event played.
import { applyMove, applyRoll, applySkip, BOARDS, cleanRules, createGame, distinctMoves, isGoal, maxTries, TEMPLATES } from './ludo/rules.js';
import { chooseMove } from './ludo/bots.js';
import { createBoard } from './ludo/board3d.js';
import { createUi } from './ludo/ui.js';
import { COLORS } from './ludo/look.js';

const STORE = 'spielzone_ludo';
const PACE = { langsam: 1.35, normal: 1, schnell: 0.6 };
const AUTO = { aus: 0, kurz: 1, lang: 3 };
const LEVEL_POINTS = { leicht: 50, mittel: 100, schwer: 200 };
const GRACE = 12; // seconds a missing player gets at first

const pickOne = (value, list, fallback) => (list.includes(value) ? value : fallback);

function rollValue() {
  const box = new Uint8Array(1);
  do crypto.getRandomValues(box); while (box[0] >= 252);
  return 1 + (box[0] % 6);
}

function cleanConfig(c) {
  const seats = [0, 1, 2, 3].map((i) => {
    const s = c?.seats?.[i] ?? {};
    return {
      kind: pickOne(s.kind, ['human', 'bot', 'none'], i % 2 ? 'none' : 'human'),
      name: typeof s.name === 'string' ? s.name.slice(0, 16) : '',
      level: pickOne(s.level, ['leicht', 'mittel', 'schwer'], 'mittel'),
      color: s.color,
      id: typeof s.id === 'string' ? s.id : null,
    };
  });
  if (new Set(seats.map((s) => s.color)).size !== 4 || seats.some((s) => !COLORS[s.color])) seats.forEach((s, i) => { s.color = i; });
  const o = c?.options ?? {};
  return {
    seats,
    rules: cleanRules(c?.rules ?? TEMPLATES.klassisch),
    options: {
      pace: pickOne(o.pace, Object.keys(PACE), 'normal'),
      auto: pickOne(o.auto, Object.keys(AUTO), 'kurz'),
      think: pickOne(o.think, [0, 30, 60], 60),
      away: pickOne(o.away, ['skip', 'bot'], 'skip'),
    },
  };
}

export function mountLudoClub(container, { onScore = () => {}, sound, net } = {}) {
  const online = Boolean(net);
  const hosting = () => !online || net.isHost;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;

  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORE)) ?? {};
  } catch {
    // private mode or damaged entry: defaults
  }
  const config = cleanConfig(stored.config);
  if (online) config.seats.forEach((s) => Object.assign(s, { kind: 'none', id: null, name: '' }));
  let topView = Boolean(stored.topView);
  let motion = stored.motion !== false;

  let screen = 'setup'; // setup | game | result
  let gameNo = 0;
  let game = null; // truth (host only)
  let shown = null; // what is on the table
  let run = 0; // cancels the loop of an earlier game
  let dead = false;
  let paused = false;
  let menuOpen = false;
  let sureUntil = 0;
  let rush = false;
  let handArranged = false; // host has dealt the seats by hand
  let synced = hosting();
  let queue = [];
  let playing = false; // guest: an event is being shown
  let sent = 0; // guest: seq of the last wish, to block double taps
  let ask = null; // host: { seat, phase, done, since }
  let early = null; // a wish that arrived while the host was still showing the last event
  let line = { title: '', text: '' };
  let scored = -1;
  let turnSince = 0;
  const goneSince = new Map();
  const missed = [0, 0, 0, 0];

  const ui = createUi(container, onAction);
  const board = createBoard(ui.stage, { calm, touch });

  // ---------- Clock: runs without animation frames, so a hidden host keeps the game going ----------
  let clock = 0;
  let lastTick = performance.now();
  let timers = [];
  function pump() {
    const now = performance.now();
    const dt = Math.min(2, (now - lastTick) / 1000);
    lastTick = now;
    if (paused || dead) return;
    clock += dt;
    const due = timers.filter((t) => t.at <= clock);
    if (due.length) {
      timers = timers.filter((t) => t.at > clock);
      for (const t of due) t.done();
    }
    if (ask && online) checkDeadline();
    if (online && screen === 'game') countdown();
  }
  const delay = (seconds) => (seconds <= 0 ? Promise.resolve() : new Promise((done) => timers.push({ at: clock + seconds, done })));
  const pumpTimer = setInterval(pump, 50);
  let worker = null;
  if (online) {
    try {
      const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 200)'], { type: 'text/javascript' }));
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = () => { if (document.hidden) pump(); };
    } catch {
      worker = null; // browser timers alone are slower in the background, but still run
    }
  }
  const pace = () => PACE[config.options.pace] * (onlyBotsLeft() ? 0.55 : 1);

  // ---------- Who is who ----------
  const people = () => (online ? net.players() : []);
  const personOf = (seat) => people().find((p) => p.id === config.seats[seat].id);
  const humans = () => config.seats.filter((s) => s.kind === 'human').length;
  const isMe = (seat) => (online ? config.seats[seat].kind === 'human' && config.seats[seat].id === net.selfId
    : config.seats[seat].kind === 'human' && humans() === 1);
  const playsHere = (seat) => (online ? isMe(seat) : config.seats[seat].kind === 'human');
  const mySeat = () => [0, 1, 2, 3].findIndex(isMe);
  const isHere = (seat) => config.seats[seat].kind !== 'human' || !online || Boolean(personOf(seat)?.connected);

  function nameOf(seat) {
    const s = config.seats[seat];
    const color = COLORS[s.color].name;
    if (s.kind === 'bot') return online ? color : s.name.trim() || color;
    if (online) return personOf(seat)?.name ?? (s.name || color);
    return s.name.trim() || color;
  }
  const say = (seat) => (isMe(seat) ? 'Du' : nameOf(seat));

  function onlyBotsLeft() {
    if (!shown || shown.phase === 'over') return false;
    return !shown.active.some((a, s) => a && !shown.places.includes(s) && config.seats[s].kind === 'human');
  }

  // ---------- Table ----------
  function syncLook() {
    const mine = mySeat();
    const changed = board.setLook({
      board: config.rules.board,
      figures: config.rules.figures,
      safe: config.rules.safe,
      colors: config.seats.map((s) => s.color),
      active: config.seats.map((s, i) => (screen === 'setup' ? s.kind !== 'none' : Boolean(shown?.active[i]))),
      names: [0, 1, 2, 3].map(nameOf),
      view: Math.max(0, mine),
    });
    if (changed) board.place(screen === 'setup' || !shown ? config.seats.map(() => Array(config.rules.figures).fill(-1)) : shown.tokens);
    return changed;
  }

  function layout() {
    const shape = ui.shape();
    const w = container.clientWidth;
    const h = container.clientHeight;
    const game = screen === 'game';
    let insets;
    if (game) {
      insets = shape === 'tall' ? { left: 5, right: 5, top: 156, bottom: 8 }
        : shape === 'short' ? { left: 146, right: 12, top: 6, bottom: 4 }
          : { left: 224, right: 18, top: 12, bottom: 12 };
    } else if (shape === 'tall') insets = { left: 6, right: 6, top: 6, bottom: (screen === 'result' ? 0.5 : 0.64) * h + 12 };
    else insets = { left: (shape === 'short' ? w * 0.56 : Math.min(470, w * 0.46)) + 34, right: 20, top: 14, bottom: 14 };
    board.setFrame({ insets, tray: shape === 'tall' ? 'below' : 'right', withTray: game });
  }

  // ---------- Controls ----------
  let lookTimer = 0;
  function refresh() {
    if (dead) return;
    if (screen === 'setup') {
      ui.showSetup(setupModel());
      clearTimeout(lookTimer);
      lookTimer = setTimeout(syncLook, 120);
    } else if (screen === 'result') ui.showResult(resultModel());
    else {
      ui.showHud();
      if (menuOpen) ui.showMenu(menuModel());
      else ui.hidePanel();
      syncLook();
      hud();
    }
  }

  function setupModel() {
    const seated = new Set(config.seats.filter((s) => s.kind === 'human').map((s) => s.id));
    const here = people().filter((p) => p.connected);
    const kinds = config.seats.map((s) => s.kind);
    const same = (list) => kinds.every((k, i) => k === list[i]);
    return {
      online, canEdit: hosting() && synced, selfId: net?.selfId,
      seats: config.seats, names: [0, 1, 2, 3].map(nameOf), rules: config.rules, options: config.options, motion,
      people: here, watchers: here.filter((p) => !seated.has(p.id)).map((p) => p.name),
      quick: same(['human', 'none', 'human', 'none']) ? '2' : same(['human', 'human', 'human', 'none']) ? '3'
        : same(['human', 'human', 'human', 'human']) ? '4' : same(['human', 'bot', 'bot', 'bot']) ? 'solo' : '',
    };
  }

  function menuModel() {
    const r = config.rules;
    const list = [
      `${BOARDS[r.board].track.length} Felder, ${r.figures} Figuren je Farbe`,
      r.threeTries ? 'Bis zu 3 Würfe für die 6, solange keine Figur ziehen kann' : 'Immer nur ein Wurf',
      r.sixAgain ? `Nach einer 6 nochmal würfeln${r.tripleSix ? ', die dritte 6 in Folge verfällt' : ''}` : 'Kein Extrawurf nach einer 6',
      r.captureAgain && 'Extrawurf nach Schlagen',
      r.goalAgain && 'Extrawurf im Ziel',
      r.forceCapture ? 'Schlagzwang' : 'Kein Schlagzwang',
      r.mustLeave && 'Bei 6 muss eine Figur raus, danach das Startfeld räumen',
      r.safe ? `Kein Schlagen auf ${r.board === 'ludo' ? 'Start und Stern' : 'Startfeldern'}` : 'Geschlagen wird überall auf der Strecke',
      r.exact ? 'Genau ins Ziel' : 'Zu viel gewürfelt zählt trotzdem ins Ziel',
      { no: 'Nur eine eigene Figur je Feld', yes: 'Zwei eigene Figuren dürfen auf ein Feld', block: 'Zwei eigene Figuren bilden eine Blockade' }[r.stack],
    ].filter(Boolean);
    return { canEdit: hosting(), sure: clock < sureUntil, motion, options: config.options, rules: r, list };
  }

  const doneCount = (seat) => shown.tokens[seat].filter((p) => isGoal(BOARDS[config.rules.board], p)).length;

  function houseText(seat) {
    const home = shown.tokens[seat].filter((p) => p === -1).length;
    return home ? `${home} im Haus` : 'alle draußen';
  }

  function hud() {
    if (!shown || screen !== 'game') return;
    const mine = mySeat();
    const order = [0, 1, 2, 3].map((i) => (Math.max(0, mine) + i) % 4).filter((s) => shown.active[s]);
    const canClaim = online && mine < 0;
    ui.players(order.map((s) => {
      const c = config.seats[s];
      const place = shown.places.indexOf(s) + 1;
      return {
        seat: s, color: c.color, bot: c.kind === 'bot', name: say(s), place, done: doneCount(s), total: config.rules.figures, turn: shown.phase !== 'over' && shown.turn === s && !place,
        text: !isHere(s) ? (config.options.away === 'bot' ? 'weg, Bot springt ein' : 'getrennt') : c.kind === 'bot' ? `Bot, ${c.level}` : houseText(s),
        claim: canClaim && c.kind === 'human' && !personOf(s),
      };
    }));
    const seat = shown.turn;
    const rolling = shown.phase === 'roll' && !busy;
    const of = shown.phase === 'roll' ? maxTries(shown) : 1;
    ui.status({
      ...line, color: config.seats[line.seat ?? seat].color,
      tries: of > 1 ? { now: Math.min(of, shown.tries + 1), of, used: shown.tries } : null,
    });
    const here = playsHere(seat) && !waitingForHost();
    let label = '…';
    let enabled = false;
    if (onlyBotsLeft() && hosting()) {
      label = 'Ergebnis zeigen';
      enabled = !rush;
    } else if (!synced) label = 'Verbinde …';
    else if (rolling && here) {
      label = shown.tries || shown.sixes ? 'Nochmal würfeln' : 'Würfeln';
      enabled = true;
    } else if (shown.phase === 'pick' && !busy && here) label = choiceCount() > 1 ? 'Figur wählen' : autoSeconds() ? 'Zieht von selbst' : 'Figur antippen';
    else if (busy && playsHere(line.seat ?? seat)) label = '…';
    else label = `${say(seat)} ${isMe(seat) ? 'bist' : 'ist'} dran`;
    ui.button({ label, enabled, run: shown.phase === 'pick' && !busy && here && choiceCount() === 1 ? autoSeconds() : 0 });
    board.setDieReady(enabled && rolling && here);
  }
  const choiceCount = () => distinctMoves(shown.moves).length;
  const autoSeconds = () => AUTO[config.options.auto];
  let warned = -1;
  function countdown() {
    const { think } = config.options;
    if (!shown || !think || busy || !playsHere(shown.turn) || shown.phase === 'over') return;
    const left = Math.ceil(turnSince + think - clock);
    if (left <= 15 && left >= 0 && left !== warned) {
      warned = left;
      line = { ...line, text: `Noch ${left} Sekunden, dann geht es ohne dich weiter.` };
      hud();
    }
  }

  // ---------- Showing events ----------
  let busy = false;
  let lastStuck = []; // why the other pieces stay, for taps on them
  const sfx = {
    step: (i) => { sound?.tone?.(250 + i * 26, 0.05, 'triangle', 0.09, 170 + i * 18); sound?.noise?.(0.02, 0.05, 1500); },
    slam: () => { sound?.tone?.(120, 0.2, 'triangle', 0.2, 48); sound?.noise?.(0.13, 0.16, 520); },
    home: () => sound?.place?.(),
    goal: () => [523, 659, 784].forEach((f, i) => delay(i * 0.09).then(() => !dead && sound?.tone?.(f, 0.16, 'triangle', 0.1))),
    bounce: (k) => { sound?.noise?.(0.035, 0.14 * k, 1100); sound?.tone?.(190, 0.05, 'triangle', 0.12 * k, 120); },
  };

  const WHY = {
    over: 'zu weit, ins Ziel geht es nur genau', own: 'eigene Figur im Weg', block: 'eine Blockade ist im Weg', six: 'aus dem Haus nur mit einer 6',
    leave: 'zuerst muss eine Figur raus', clear: 'zuerst das Startfeld räumen', capture: 'es gilt Schlagzwang', done: 'ist schon fertig im Ziel',
  };

  function rollText(event, after) {
    const { value, outcome, stuck } = event;
    const title = `${say(event.seat)}: ${value} gewürfelt`;
    if (outcome === 'triple') return { title: 'Dritte 6 in Folge', text: `Der Zug verfällt. Weiter mit ${say(after.turn)}.` };
    if (outcome === 'retry') return { title, text: `Keine 6. Noch ${event.triesLeft === 1 ? 'ein Versuch' : `${event.triesLeft} Versuche`}.` };
    if (outcome === 'pick') {
      if (!playsHere(event.seat)) return { title, text: 'überlegt …' };
      const n = distinctMoves(after.moves).length;
      const forced = stuck.find((s) => ['leave', 'clear', 'capture'].includes(s.why));
      const extra = forced ? ` ${WHY[forced.why][0].toUpperCase()}${WHY[forced.why].slice(1)}.` : '';
      return { title, text: `${n > 1 ? 'Welche Figur soll ziehen?' : 'Nur ein Zug möglich.'}${extra}` };
    }
    const reasons = [...new Set(stuck.map((s) => s.why))].filter((w) => w !== 'done');
    if (outcome === 'pass' && reasons.length === 1 && reasons[0] === 'six') {
      return { title, text: event.of > 1 ? 'Dreimal keine 6, der Nächste ist dran.' : 'Keine 6, also kommt niemand raus.' };
    }
    const why = reasons.map((w) => WHY[w]).join('; ');
    return { title, text: `Kein Zug möglich: ${why}.${outcome === 'again' ? ' Wegen der 6 nochmal.' : ''}` };
  }

  function turnLine(state) {
    const seat = state.turn;
    if (state.phase === 'pick') return { seat, title: `${say(seat)}: ${state.dice} gewürfelt`, text: playsHere(seat) ? 'Welche Figur soll ziehen?' : 'überlegt …' };
    return {
      seat,
      title: isMe(seat) ? 'Du bist dran' : `${nameOf(seat)} ist dran`,
      text: playsHere(seat) ? (touch ? 'Tippe auf den Würfel.' : 'Würfel anklicken oder Leertaste.') : !isHere(seat) ? 'Verbindung weg, kurze Wartezeit.' : 'würfelt gleich …',
    };
  }

  async function present(event, after) {
    const token = run;
    const quiet = () => dead || token !== run;
    busy = true;
    board.setChoices(null);
    board.setDieReady(false);
    const p = pace() * (config.seats[event.seat].kind === 'bot' ? 0.8 : 1);
    if (event.type === 'roll') {
      lastStuck = event.stuck;
      line = { seat: event.seat, title: `${say(event.seat)} ${isMe(event.seat) ? 'würfelst' : 'würfelt'} …`, text: '' };
      hud();
      await board.roll(event.value, p, sfx.bounce);
      if (quiet()) return;
      line = { seat: event.seat, ...rollText(event, after) };
      if (event.outcome === 'retry' || event.outcome === 'pick') shown = { ...after };
      hud();
      if (['pass', 'triple'].includes(event.outcome)) sound?.tone?.(230, 0.16, 'triangle', 0.07, 150);
      await delay({ retry: 0.45, pick: playsHere(event.seat) ? 0 : 0.35, again: 1.3, pass: event.of > 1 ? 1.1 : 1.6, triple: 1.8 }[event.outcome] * p);
    } else if (event.type === 'move') {
      line = { seat: event.seat, title: line.title, text: event.captures.length ? 'Achtung …' : '' };
      hud();
      const flight = board.move(event, after.tokens, p, sfx);
      await flight;
      if (quiet()) return;
      const hit = event.captures.map((c) => say(c.seat));
      if (event.place) line = { seat: event.seat, title: `${say(event.seat)} ${isMe(event.seat) ? 'bist' : 'ist'} ${event.place}.`, text: 'Alle Figuren im Ziel!' };
      else if (hit.length) line = { seat: event.seat, title: `${say(event.seat)} ${isMe(event.seat) ? 'schlägst' : 'schlägt'} ${[...new Set(hit)].map((n) => (n === 'Du' ? 'dich' : n)).join(' und ')}!`, text: event.again ? 'Dafür gibt es noch einen Wurf.' : 'Die Figur muss zurück ins Haus.' };
      else if (event.goal) line = { seat: event.seat, title: 'Im Ziel!', text: event.again ? 'Nochmal würfeln.' : '' };
      shown = after;
      hud();
      await delay((event.place ? 1.4 : hit.length ? 0.9 : event.goal ? 0.5 : 0.12) * p);
    } else if (event.type === 'skip') {
      line = { seat: event.seat, title: `${nameOf(event.seat)} setzt aus`, text: 'Keine Antwort, der Zug wird übersprungen.' };
      hud();
      await delay(1.2);
    }
    if (quiet()) return;
    settle(after, event);
  }

  /** Puts everything into the resting state after an event. */
  function settle(state, event) {
    const turnBefore = shown?.turn;
    const moved = JSON.stringify(shown?.tokens) !== JSON.stringify(state.tokens);
    shown = state;
    busy = false;
    warned = -1;
    turnSince = clock;
    if (state.phase === 'over') return finish();
    if (moved) board.place(state.tokens);
    if (event?.outcome !== 'pick' && event?.outcome !== 'retry') {
      const again = event && event.seat === state.turn;
      line = turnLine(state);
      if (again && state.phase === 'roll') line.text = event.again === 'capture' ? 'Extrawurf fürs Schlagen!' : event.again === 'goal' ? 'Extrawurf fürs Ziel!' : 'Die 6 bringt noch einen Wurf.';
    }
    if (turnBefore !== state.turn || !event) board.setTurn(state.turn);
    if (state.phase === 'pick' && playsHere(state.turn)) {
      board.setChoices({ seat: state.turn, moves: distinctMoves(state.moves) });
    }
    hud();
  }

  // ---------- Host: the game itself ----------
  function broadcast(type, data) {
    if (online && net.isHost) net.send(type, data);
  }

  const fullState = () => ({ screen, gameNo, config, game });

  function publish(event) {
    broadcast('ludo.ev', { n: gameNo, event, state: game });
    remember();
  }

  const roomKey = () => `${STORE}_${net.code ?? 'room'}_${net.selfId}`;
  function remember() {
    if (!online || !net.isHost) return;
    try {
      sessionStorage.setItem(roomKey(), JSON.stringify({ ...fullState(), handArranged }));
    } catch {
      // without storage a reload of the host starts over on the settings screen
    }
  }

  function startGame() {
    const active = config.seats.map((s) => s.kind !== 'none');
    if (active.filter(Boolean).length < 2) return;
    run++;
    gameNo++;
    ask = null;
    early = null;
    rush = false;
    menuOpen = false;
    missed.fill(0);
    const list = active.flatMap((a, i) => (a ? [i] : []));
    game = createGame({ active, rules: config.rules, first: list[Math.floor(Math.random() * list.length)] });
    openGame(structuredClone(game), true);
    broadcast('ludo.full', fullState());
    remember();
    loop(run);
  }

  function openGame(state, fresh) {
    screen = 'game';
    shown = state;
    busy = false;
    scored = fresh ? -1 : scored;
    turnSince = clock;
    if (fresh) onScore(0);
    board.setIdle(false);
    board.celebrate(-1);
    layout();
    ui.view(topView);
    line = turnLine(state);
    if (fresh) line.text = `Ausgelost: ${isMe(state.turn) ? 'du fängst' : `${nameOf(state.turn)} fängt`} an.`;
    syncLook();
    board.place(state.tokens);
    board.showDie(state.dice);
    refresh();
    settle(state, { outcome: 'retry' });
    board.setTurn(state.turn);
  }

  async function loop(token) {
    const alive = () => !dead && token === run;
    let opening = 0.9;
    while (alive() && game.phase !== 'over') {
      const seat = game.turn;
      let event;
      if (rush) {
        while (game.phase !== 'over') event = game.phase === 'roll' ? applyRoll(game, rollValue()) : applyMove(game, chooseMove(game, config.seats[game.turn].level));
        publish(event);
        settle(structuredClone(game));
        return;
      }
      if (config.seats[seat].kind === 'bot') {
        await delay(((game.phase === 'roll' ? (game.tries ? 0.1 : 0.25) : 0.35) + opening) * pace());
        if (!alive()) return;
        event = act(game.phase === 'roll' ? {} : { token: chooseMove(game, config.seats[seat].level) });
      } else {
        const wish = await waitForPerson(seat, alive);
        if (!alive()) return;
        event = wish === 'skip' ? applySkip(game) : act(wish);
      }
      opening = 0;
      publish(event);
      await present(event, structuredClone(game));
    }
  }

  const act = (wish) => (game.phase === 'roll' ? applyRoll(game, rollValue()) : applyMove(game, wish.token));

  function waitForPerson(seat) {
    return new Promise((done) => {
      ask = { seat, phase: game.phase, since: clock, done: (wish) => { ask = null; done(wish); } };
      if (early && early.seq === game.seq && accept(early)) return;
      early = null;
      if (game.phase === 'pick' && autoSeconds() && distinctMoves(game.moves).length === 1) {
        const mine = ask;
        delay(autoSeconds()).then(() => { if (ask === mine) mine.done({ token: game.moves[0].token }); });
      }
    });
  }

  /** A wish from this screen or from the network, for exactly the current state. */
  function accept({ token }) {
    if (!ask) return false;
    if (ask.phase === 'pick' && !game.moves.some((m) => m.token === token)) return false;
    missed[ask.seat] = 0;
    early = null;
    ask.done({ token });
    return true;
  }

  function checkDeadline() {
    const { seat, since, phase } = ask;
    const { think, away } = config.options;
    const here = isHere(seat);
    const waited = clock - Math.max(since, here ? 0 : goneSince.get(config.seats[seat].id) ?? since);
    const limit = here ? (think ? (missed[seat] > 1 ? Math.min(think, 12) : think) : Infinity) : missed[seat] ? 1.5 : GRACE;
    if (waited < limit) return;
    missed[seat]++;
    if (away === 'bot') ask.done(phase === 'roll' ? {} : { token: chooseMove(game, 'mittel') });
    else ask.done('skip');
  }

  // ---------- End ----------
  function resultModel() {
    const { places, captures } = shown;
    const mine = mySeat();
    const place = places.indexOf(mine) + 1;
    const points = scoreFor(mine);
    return {
      canEdit: hosting(),
      title: mine >= 0 && place ? (place === 1 ? 'Du gewinnst!' : `Du wirst ${place}.`) : `${nameOf(places[0])} gewinnt!`,
      rows: places.map((s, i) => ({
        place: i + 1, color: config.seats[s].color, name: isMe(s) && !online ? 'Du' : nameOf(s),
        text: `${config.seats[s].kind === 'bot' ? `Bot, ${config.seats[s].level} · ` : ''}${doneCount(s)}/${config.rules.figures} im Ziel · ${captures[s]} geschlagen`,
      })),
      note: points ? `${points} Punkte für besiegte Gegner` : '',
    };
  }

  // Points only for beaten opponents, and only if this screen belongs to one player.
  function scoreFor(seat) {
    if (seat < 0) return 0;
    const behind = shown.places.slice(shown.places.indexOf(seat) + 1);
    return behind.reduce((sum, s) => sum + (config.seats[s].kind === 'bot' ? LEVEL_POINTS[config.seats[s].level] : 100), 0);
  }

  function finish() {
    screen = 'result';
    menuOpen = false;
    board.setChoices(null);
    board.setTurn(-1);
    layout();
    syncLook();
    board.place(shown.tokens);
    board.celebrate(shown.places[0]);
    if (scored !== gameNo) {
      scored = gameNo;
      const mine = mySeat();
      if (mine >= 0) onScore(scoreFor(mine));
      if (mine < 0 || shown.places[0] === mine) [523, 659, 784, 1047].forEach((f, i) => delay(i * 0.13).then(() => !dead && sound?.tone?.(f, 0.24, 'triangle', 0.11)));
      else sound?.tone?.(330, 0.3, 'triangle', 0.09, 220);
    }
    remember();
    refresh();
  }

  function openSetup() {
    run++;
    ask = null;
    game = null;
    shown = null;
    screen = 'setup';
    menuOpen = false;
    busy = false;
    board.celebrate(-1);
    board.setChoices(null);
    board.setDieReady(false);
    board.setTurn(-1);
    board.setIdle(true);
    if (online && hosting()) seatPeople();
    layout();
    refresh();
    broadcast('ludo.full', fullState());
    remember();
  }

  // ---------- Settings ----------
  function save() {
    try {
      const seats = online ? cleanConfig(stored.config).seats : config.seats;
      stored = { config: { seats, rules: config.rules, options: config.options }, topView, motion };
      localStorage.setItem(STORE, JSON.stringify(stored));
    } catch {
      // not remembered, nothing else lost
    }
  }

  function changed() {
    save();
    refresh();
    if (online && net.isHost) {
      broadcast('ludo.full', fullState());
      remember();
    }
  }

  function swapColor(seat, onlyFree) {
    const { seats } = config;
    for (let i = 1; i < 4; i++) {
      const color = (seats[seat].color + i) % 4;
      const other = seats.find((s) => s.color === color);
      if (onlyFree && other.kind !== 'none') continue;
      other.color = seats[seat].color;
      seats[seat].color = color;
      return true;
    }
    return false;
  }

  /** Host, settings screen: seats everyone who is here. Two people sit opposite each other. */
  function seatPeople() {
    const here = people().filter((p) => p.connected);
    const { seats } = config;
    if (!handArranged) {
      const list = here.slice(0, 4);
      const at = list.length === 2 ? [0, 2] : [0, 1, 2, 3];
      seats.forEach((s) => Object.assign(s, { kind: 'none', id: null, name: '' }));
      list.forEach((p, i) => Object.assign(seats[at[i]], { kind: 'human', id: p.id, name: p.name }));
      return;
    }
    for (const s of seats) if (s.kind === 'human' && !here.some((p) => p.id === s.id)) Object.assign(s, { kind: 'none', id: null });
    for (const p of here) {
      if (seats.some((s) => s.id === p.id && s.kind === 'human')) continue;
      const free = seats[2].kind === 'none' && seats[0].kind !== 'none' ? seats[2] : seats.find((s) => s.kind === 'none');
      if (free) Object.assign(free, { kind: 'human', id: p.id, name: p.name });
    }
  }

  function setKind(i, value) {
    const seat = config.seats[i];
    const [kind, arg] = value.split(':');
    if (kind === 'id') {
      const other = config.seats.find((s) => s !== seat && s.kind === 'human' && s.id === arg);
      if (other) Object.assign(other, { kind: seat.kind, id: seat.id, level: seat.level, name: seat.name });
      Object.assign(seat, { kind: 'human', id: arg, name: people().find((p) => p.id === arg)?.name ?? '' });
    } else {
      if (kind !== seat.kind && kind === 'bot') seat.name = '';
      Object.assign(seat, { kind, id: null, level: arg ?? seat.level });
    }
    handArranged = true;
  }

  function onAction(act, v, k) {
    if (dead) return;
    const click = () => sound?.click?.();
    const edit = hosting() && screen === 'setup';
    if (act === 'click') return click();
    if (act === 'name') {
      if (!edit || online) return;
      config.seats[v].name = k;
      save();
      clearTimeout(lookTimer);
      lookTimer = setTimeout(syncLook, 350);
      return;
    }
    if (act === 'view') {
      topView = !topView;
      board.setTopView(topView);
      ui.view(topView);
      save();
      return click();
    }
    if (act === 'menu' || act === 'close') {
      menuOpen = act === 'menu' && !menuOpen;
      sureUntil = 0;
      refresh();
      return click();
    }
    if (act === 'opt' && k === 'motion') {
      motion = v === 'true';
      board.setMotion(motion);
      save();
      refresh();
      return click();
    }
    if (act === 'opt' && k === 'pace' && hosting()) config.options.pace = v;
    else if (act === 'opt' && edit) {
      if (k in config.options) config.options[k] = k === 'think' ? Number(v) : v;
      else config.rules = cleanRules({ ...config.rules, [k]: v === 'true' ? true : v === 'false' ? false : k === 'figures' ? Number(v) : v });
    } else if (act === 'template' && edit) config.rules = { ...TEMPLATES[v], figures: config.rules.figures };
    else if (act === 'quick' && edit) {
      const kinds = { 2: ['human', 'none', 'human', 'none'], 3: ['human', 'human', 'human', 'none'], 4: ['human', 'human', 'human', 'human'], solo: ['human', 'bot', 'bot', 'bot'] }[v];
      config.seats.forEach((s, i) => { s.kind = kinds[i]; });
    } else if (act === 'kind' && edit) setKind(Number(v), k);
    else if (act === 'color') {
      if (edit) swapColor(Number(v), false);
      else if (online) net.send('ludo.color', null, hostId());
    } else if (act === 'start' && edit) {
      click();
      return startGame();
    } else if (act === 'again' && hosting()) {
      click();
      return again();
    } else if (act === 'settings' && hosting()) {
      click();
      if (screen === 'game' && clock >= sureUntil) {
        sureUntil = clock + 4;
        delay(4.1).then(() => menuOpen && refresh());
        return refresh();
      }
      return openSetup();
    } else if (act === 'roll') return userRoll();
    else if (act === 'claim') return net.send('ludo.claim', { seat: Number(v) }, hostId());
    else return;
    click();
    changed();
  }

  function again() {
    // Whoever has left for good makes room; then the host looks at the seats first.
    if (online && config.seats.some((s) => s.kind === 'human' && !people().some((p) => p.id === s.id))) return openSetup();
    startGame();
  }

  // ---------- Playing input ----------
  const waitingForHost = () => !hosting() && (!synced || sent === shown?.seq + 1 || queue.length > 0);

  function wish(data) {
    if (hosting()) return accept(data);
    sent = shown.seq + 1;
    delay(2.5).then(() => { if (sent) { sent = 0; hud(); } }); // lost on the way: allow another try
    net.send('ludo.act', { n: gameNo, seq: shown.seq, ...data }, hostId());
    hud();
    return true;
  }

  const myMove = (phase) => screen === 'game' && shown && !busy && !paused && shown.phase === phase && playsHere(shown.turn) && !waitingForHost();

  function userRoll() {
    if (screen !== 'game') return;
    if (onlyBotsLeft() && hosting()) {
      rush = true;
      hud();
      return;
    }
    if (myMove('roll')) wish({});
  }

  function userPick(token) {
    if (!myMove('pick')) return;
    if (!shown.moves.some((m) => m.token === token)) return;
    board.setChoices(null);
    wish({ token });
  }

  board.onTap((hit) => {
    if (paused || screen !== 'game' || menuOpen) return;
    if (hit.kind === 'die') {
      if (myMove('pick')) ui.toast('Erst eine Figur ziehen.');
      else userRoll();
    } else if (hit.kind === 'move') userPick(distinctMoves(shown.moves)[hit.index].token);
    else if (hit.kind === 'pawn' && hit.seat === shown.turn && playsHere(hit.seat)) {
      if (myMove('roll')) ui.toast('Erst würfeln.');
      else if (myMove('pick')) {
        const why = lastStuck.find((s) => s.token === hit.token)?.why;
        if (shown.moves.some((m) => m.token === hit.token)) userPick(hit.token);
        else if (why) ui.toast(`Diese Figur bleibt stehen: ${WHY[why]}.`);
      }
    }
  });

  function onKey(e) {
    if (paused || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || screen !== 'game' || menuOpen) return;
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(e.target?.tagName)) {
      if (!/^[1-4]$/.test(e.key) || e.target.tagName !== 'BUTTON') return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (myMove('pick')) {
        const moves = distinctMoves(shown.moves);
        if (moves.length === 1) userPick(moves[0].token);
      } else userRoll();
    } else if (/^[1-4]$/.test(e.key)) {
      if (!myMove('pick')) return;
      const token = Number(e.key) - 1;
      const from = shown.tokens[shown.turn][token];
      userPick(shown.moves.some((m) => m.token === token) ? token : shown.moves.find((m) => m.from === from)?.token);
    }
  }

  // ---------- Online ----------
  const hostId = () => people().find((p) => p.isHost)?.id;
  const offs = [];

  function trackPeople() {
    for (const p of people()) {
      if (p.connected) goneSince.delete(p.id);
      else if (!goneSince.has(p.id)) goneSince.set(p.id, clock);
    }
  }

  function startHost() {
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(roomKey()));
    } catch {
      saved = null;
    }
    offs.push(
      net.on('ludo.sync', (_, from) => net.send('ludo.full', fullState(), from)),
      net.on('ludo.act', (data, from) => {
        if (!game || screen !== 'game' || data?.n !== gameNo || data.seq !== game.seq || config.seats[game.turn].id !== from) return;
        if (!accept(data)) early = { seq: data.seq, token: data.token };
      }),
      net.on('ludo.color', (_, from) => {
        const seat = config.seats.findIndex((s) => s.kind === 'human' && s.id === from);
        if (screen === 'setup' && seat >= 0 && swapColor(seat, true)) changed();
      }),
      net.on('ludo.claim', (data, from) => {
        const seat = config.seats[data?.seat];
        const person = people().find((p) => p.id === from);
        if (screen !== 'game' || seat?.kind !== 'human' || !person || config.seats.some((s) => s.id === from)) return;
        if (people().some((p) => p.id === seat.id)) return;
        Object.assign(seat, { id: from, name: person.name });
        missed[data.seat] = 0;
        changed();
      }),
      net.onPlayers(() => {
        trackPeople();
        if (screen === 'setup') {
          seatPeople();
          changed();
        } else refresh();
      }),
    );
    trackPeople();
    if (saved?.screen && saved.config) {
      Object.assign(config, cleanConfig(saved.config));
      gameNo = saved.gameNo;
      handArranged = Boolean(saved.handArranged);
      if (saved.game && saved.screen !== 'setup') {
        game = saved.game;
        scored = game.phase === 'over' ? gameNo : -1;
        openGame(structuredClone(game), false);
        broadcast('ludo.full', fullState());
        if (game.phase !== 'over') loop(++run);
        return;
      }
    }
    openSetup();
  }

  function takeFull(data) {
    if (!data?.config || (data.screen !== 'setup' && !Array.isArray(data.game?.tokens))) return;
    const newGame = data.gameNo !== gameNo || screen === 'setup';
    const next = cleanConfig(data.config);
    Object.assign(config, next);
    synced = true;
    if (data.screen === 'setup' || !data.game) {
      gameNo = data.gameNo;
      queue = [];
      if (screen !== 'setup' || shown) {
        run++;
        playing = false;
        openSetup();
      } else refresh();
      return;
    }
    gameNo = data.gameNo;
    // Same game and nothing missed: only seats or options have changed.
    const known = queue.length ? queue[queue.length - 1].state.seq : shown?.seq ?? -1;
    if (!newGame && (playing || queue.length || known === data.game.seq)) return refresh();
    run++;
    queue = [];
    playing = false;
    sent = 0;
    openGame(data.game, newGame && data.game.seq === 0);
  }

  async function drain() {
    if (playing) return;
    playing = true;
    const token = run;
    while (queue.length && !dead && token === run) {
      // Far behind (slow phone, hidden tab): jump to the newest state.
      if (queue.length > 3 || document.hidden) {
        const newest = queue[queue.length - 1];
        queue = [];
        sent = 0;
        if (newest.event.type === 'roll') lastStuck = newest.event.stuck;
        board.setChoices(null);
        board.showDie(newest.state.dice);
        settle(newest.state);
      } else {
        const { event, state } = queue.shift();
        sent = 0;
        await present(event, state);
      }
    }
    if (token === run) {
      playing = false;
      if (screen === 'game') hud();
    }
  }

  function startGuest() {
    const sync = () => net.send('ludo.sync', null, hostId());
    let hostHere = true;
    offs.push(
      net.on('ludo.full', (data, from) => { if (from === hostId()) takeFull(data); }),
      net.on('ludo.ev', (data, from) => {
        if (from !== hostId() || !data?.state) return;
        if (!synced || data.n !== gameNo || screen === 'setup') return sync();
        queue.push(data);
        drain();
      }),
      net.onPlayers(() => {
        trackPeople();
        const here = Boolean(people().find((p) => p.isHost)?.connected);
        const me = Boolean(people().find((p) => p.id === net.selfId)?.connected);
        if (here && (!hostHere || !me)) sync();
        if (here && !hostHere) ui.toast('Der Host ist wieder da.');
        if (!here && hostHere) ui.toast('Verbindung zum Host unterbrochen. Bitte warten.');
        hostHere = here;
        refresh();
      }),
    );
    // Ask until answered, then check now and then that nothing was lost on a bad line.
    const again = () => {
      if (dead) return;
      sync();
      delay(synced ? 8 : 1).then(again);
    };
    again();
  }

  function onVisibility() {
    if (!online) return;
    board.setInstant(document.hidden);
    if (!document.hidden && !hosting()) net.send('ludo.sync', null, hostId());
  }

  // ---------- Start ----------
  board.setMotion(motion);
  if (topView) board.setTopView(true);
  const observer = new ResizeObserver(() => layout());
  observer.observe(container);
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  syncLook();
  board.setIdle(true);
  layout();
  if (!online) refresh();
  else if (net.isHost) startHost();
  else {
    refresh();
    startGuest();
  }
  document.fonts?.ready.then(() => {
    if (dead) return;
    board.refreshLook();
    board.place(shown && screen !== 'setup' ? shown.tokens : config.seats.map(() => Array(config.rules.figures).fill(-1)));
    if (screen === 'game' && shown.phase === 'pick' && !busy && playsHere(shown.turn)) board.setChoices({ seat: shown.turn, moves: distinctMoves(shown.moves) });
  });

  return {
    restart() {
      if (hosting() && screen !== 'setup') again();
    },
    setPaused(value) {
      if (online) return;
      paused = Boolean(value);
      board.setPaused(paused);
    },
    destroy() {
      if (dead) return;
      dead = true;
      run++;
      clearInterval(pumpTimer);
      clearTimeout(lookTimer);
      worker?.terminate();
      timers = [];
      offs.forEach((off) => off());
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      if (online && net.isHost) {
        try {
          sessionStorage.removeItem(roomKey()); // a reload keeps it, leaving does not
        } catch {
          // nothing stored
        }
      }
      board.destroy();
      ui.destroy();
    },
    /** For automated tests only. */
    debug(patch) {
      if (patch && hosting() && game) {
        Object.assign(game, patch);
        openGame(structuredClone(game), false);
        broadcast('ludo.full', { ...fullState(), gameNo: ++gameNo });
        loop(++run);
      }
      return { screen, gameNo, config, game, shown, busy, line, board, waiting: Boolean(ask) };
    },
  };
}
