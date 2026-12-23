// Kartensturm: flow of a game, at one device or online. Rules: sturm/rules.js, bots: sturm/bots.js,
// 3D table: sturm/table3d.js, controls: sturm/ui.js.
//
// The host (or the only device) owns the table in `G`. Every action yields events; each person gets the events and
// the view of the own seat only. present() shows them one after the other, `shown` is the view after the last one.
import * as rules from './sturm/rules.js';
import { BOT, decide } from './sturm/bots.js';
import { createTable } from './sturm/table3d.js';
import { createUi } from './sturm/ui.js';

const STORE = 'spielzone_sturm';
const PACE = { langsam: 1.35, normal: 1, schnell: 0.62 };
const MAX = 6;
const AWAY_GRACE = 6000;
const BOT_NAMES = ['Föhn', 'Mistral', 'Passat', 'Bora', 'Zephir', 'Schirokko']; // winds
const LEVELS = ['leicht', 'mittel', 'schwer'];
const oneOf = (v, list, d) => (list.includes(v) ? v : d);

function cleanConfig(c, online) {
  return {
    seats: Array.from({ length: MAX }, (_, i) => {
      const s = c?.seats?.[i] ?? {};
      return {
        kind: oneOf(s.kind, ['human', 'bot', 'none'], online ? 'none' : i === 0 ? 'human' : i < 4 ? 'bot' : 'none'),
        name: typeof s.name === 'string' ? s.name.slice(0, 14) : '',
        level: oneOf(s.level, LEVELS, 'mittel'),
        id: typeof s.id === 'string' ? s.id : null,
      };
    }),
    rules: rules.cleanRules(c?.rules),
    options: {
      pace: oneOf(c?.options?.pace, Object.keys(PACE), 'normal'),
      think: oneOf(c?.options?.think, [0, 20, 45], 45),
      away: oneOf(c?.options?.away, ['skip', 'bot'], 'skip'),
    },
  };
}

/** How long an event is on show, in ms at normal pace. */
function lengthOf(e, v) {
  switch (e.t) {
    case 'deal': return 1000 + v.n * v.rules.cards * 35;
    case 'play': return 480 + e.extra.length * 90;
    case 'draw': return 300 + e.cards.length * 130;
    case 'whirl': return 3100;
    case 'swap': case 'rotate': return 1100;
    case 'challenge': return 1100;
    case 'caught': return 600;
    case 'reverse': case 'skip': case 'call': case 'flash': return 380;
    case 'pass': return 260;
    default: return 0;
  }
}

// A timer that keeps its pace in a background tab, so the table does not stall when the host looks away.
function startTicker(fn) {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = fn;
    return () => worker.terminate();
  } catch {
    const id = setInterval(fn, 50);
    return () => clearInterval(id);
  }
}

export function mountKartensturm(container, { onScore = () => {}, sound, net } = {}) {
  const online = Boolean(net);
  const guest = online && !net.isHost;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;

  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORE));
  } catch {
    // blocked or unreadable: defaults
  }
  let cfg = cleanConfig(online && stored ? { rules: stored.rules, options: stored.options } : stored, online);
  function save() {
    if (online && !net.isHost) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(online ? { ...(stored ?? {}), rules: cfg.rules, options: cfg.options } : cfg));
    } catch {
      // private mode: choices last for this visit
    }
  }

  /* ---- State ---- */
  let phase = 'setup'; // setup | play
  let G = null; // the true table, only on the host or the only device
  let P = []; // who sits at the table: { kind, id, name, level, look, away, lost }
  let me = -1; // seat shown at the lower edge
  let shown = null;
  let laid = '';
  let tab = 'seats';
  let choice = null; // { card, color, target, ask }
  let text = '';
  let endOpen = false;
  let menuOpen = false;
  let cover = -1; // seat the device has to be handed to
  let paused = false;
  let destroyed = false;
  let synced = !guest;
  let planNo = 0;
  let turnSeen = -1;
  let turnAge = 0; // ms the current turn has lasted
  const seen = new Set(); // people who were offered a seat once
  const unsubscribe = [];

  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const pace = () => PACE[cfg.options.pace];
  const humansHere = () => (online ? 1 : P.filter((s) => s.kind === 'human').length);
  const nameOf = (p) => P[p]?.name ?? '';

  /* ---- Clock: tasks run on game time and freeze with the pause ---- */
  let tasks = [];
  let last = performance.now();
  const later = (ms, fn) => tasks.push({ ms, fn });
  function tick() {
    const now = performance.now();
    const dt = online ? now - last : Math.min(now - last, 250);
    last = now;
    if (paused || destroyed) return;
    for (const t of tasks) t.ms -= dt;
    for (;;) {
      const i = tasks.findIndex((t) => t.ms <= 0);
      if (i < 0) break;
      const [t] = tasks.splice(i, 1);
      t.fn();
      if (destroyed) return;
    }
    if (phase !== 'play') return;
    turnAge += dt;
    if (online && shown && shown.phase !== 'over' && cfg.options.think) {
      const left = Math.max(0, Math.ceil((cfg.options.think * 1000 - turnAge) / 1000));
      ui.time(left <= 15 && P[shown.turn]?.kind === 'human' ? left : null);
    } else ui.time(null);
    if (guest || !G || G.phase === 'over') return;
    const s = P[G.turn];
    if (online && s.kind === 'human' && cfg.options.think && turnAge > cfg.options.think * 1000) { turnAge = 0; autoAct(G.turn); }
  }

  /* ---- Sounds ---- */
  function whoosh(kind, force = 1) {
    if (kind === 'land') { sound.noise(0.05, 0.05 + force * 0.05, 900); sound.tone(150, 0.06, 'triangle', 0.05, 90); }
    else if (kind === 'fly') sound.noise(0.09, 0.05 * force, 2600);
    else if (kind === 'storm') for (let i = 0; i < 8; i++) later(i * 230, () => sound.noise(0.3, 0.07, 500 + Math.sin(i) * 350 + i * 90));
    else if (kind === 'bad') { sound.tone(230, 0.16, 'sawtooth', 0.04, 120); sound.noise(0.12, 0.08, 500); }
  }
  const chime = (list, gap = 100) => list.forEach((f, i) => later(i * gap, () => sound.tone(f, 0.17, 'triangle', 0.08)));

  const ui = createUi(container, act);
  let table;
  try {
    table = createTable(ui.el.stage, { calm, touch, onCard, onPile, onSeat, whoosh });
  } catch (error) {
    ui.destroy();
    throw error;
  }

  /* ---- What I may do ---- */
  const T = () => rules.tableOf(shown);
  const canAct = () => phase === 'play' && shown && me >= 0 && shown.phase !== 'over' && cover < 0 && !paused;
  function onCard(id) {
    if (!canAct() || choice) return;
    const card = shown.hand.find((c) => c.id === id);
    if (!card) return;
    if (!rules.canPlay(T(), me, card)) {
      whoosh('bad');
      ui.say(table.cardPoint(id), shown.turn === me ? 'Passt nicht' : 'Du bist nicht dran', 'is-bad', 900);
      return;
    }
    sound.click();
    choice = { card, color: undefined, target: undefined };
    askNext();
  }
  function askNext() {
    const c = choice.card;
    if (rules.needsColor(c) && !choice.color) {
      ui.pick({ title: c.v === 'gust' ? 'Welche Farbe wirfst du ganz ab?' : 'Welche Farbe gilt jetzt?', colors: true });
      return;
    }
    if (rules.needsTarget(shown, c) && choice.target === undefined && shown.hand.length > 1) {
      ui.pick({ title: c.v === '7' ? 'Mit wem tauschst du die Hand?' : 'Wer zieht 3 Karten?', players: order().map((p) => ({ p, name: nameOf(p), count: shown.counts[p] })) });
      return;
    }
    const target = choice.target ?? order()[0];
    const { color } = choice;
    closeChoice();
    send({ a: 'play', id: c.id, color, target });
  }
  function closeChoice() {
    choice = null;
    ui.pick(null);
  }
  function onPile() {
    if (!canAct() || shown.turn !== me || choice) return;
    if (shown.phase === 'drawn') send({ a: 'pass' });
    else send({ a: 'draw' });
  }
  function onSeat(p) {
    if (choice && !(rules.needsColor(choice.card) && !choice.color) && p !== me) { choice.target = p; askNext(); }
  }
  let sentKey = '', sentAt = 0;
  function send(a) {
    if (!guest) { perform(me, a); return; }
    const key = JSON.stringify([a, shown.turnNo]);
    if (key === sentKey && performance.now() - sentAt < 700) return; // a double tap is one move
    sentKey = key;
    sentAt = performance.now();
    net.send('act', { ...a, turnNo: shown.turnNo }, hostId());
  }

  /* ---- The table itself (host or only device) ---- */
  function perform(p, a) {
    if (!G || p < 0 || p >= G.n) return false;
    let ev = null;
    if (a.a === 'play') ev = rules.play(G, p, a.id, { color: a.color, target: a.target });
    else if (a.a === 'draw') ev = rules.draw(G, p);
    else if (a.a === 'pass') ev = rules.pass(G, p);
    else if (a.a === 'challenge') ev = rules.challenge(G, p);
    else if (a.a === 'call') ev = rules.callLast(G, p);
    else if (a.a === 'catch') ev = rules.catchLast(G, p);
    if (!ev) return false;
    broadcast(ev);
    plan(ev);
    return true;
  }
  function autoAct(p) {
    if (cfg.options.away === 'bot' && P[p].away) botAct(p, 'mittel');
    else perform(p, { a: G.phase === 'drawn' ? 'pass' : 'draw' });
  }
  function botAct(p, level) {
    perform(p, decide(G, p, level)) || perform(p, { a: G.phase === 'drawn' ? 'pass' : 'draw' });
  }

  /** Decides who acts next without being asked: bots, missing people, calls. */
  function plan(ev = []) {
    if (guest || !G || G.phase === 'over') return;
    const no = ++planNo;
    const wait = ev.reduce((n, e) => n + lengthOf(e, G), 0) * pace();
    if (G.turnNo !== turnSeen) { turnSeen = G.turnNo; turnAge = -wait; }
    const soon = (ms, fn) => later(wait + ms, () => { if (no === planNo && G && G.phase !== 'over' && cover < 0) fn(); });
    const r = Math.random;
    const isBot = (p) => P[p].kind === 'bot';
    if (G.call) {
      const q = G.call.p;
      if (isBot(q) && r() > BOT[P[q].level].forget) soon(250 + r() * 600, () => perform(q, { a: 'call' }));
      else P.forEach((s, b) => { if (b !== q && isBot(b) && r() < BOT[s.level].spot) soon((isBot(q) ? 1500 : 2300) + r() * 1300, () => perform(b, { a: 'catch' })); });
    }
    if (G.rules.jump) {
      for (let b = 0; b < G.n; b++) {
        if (!isBot(b) || b === G.turn) continue;
        const c = G.hands[b].find((x) => rules.canPlay(G, b, x));
        if (!c || r() > BOT[P[b].level].jump) continue;
        const least = [...Array(G.n).keys()].filter((q) => q !== b).reduce((x, q) => (G.hands[q].length < G.hands[x].length ? q : x));
        soon(450 + r() * 600, () => perform(b, { a: 'play', id: c.id, target: least }));
        break;
      }
    }
    const p = G.turn, s = P[p];
    const slow = G.call ? 3200 : 0;
    if (isBot(p)) soon(Math.max(slow, (620 + r() * 620) * BOT[s.level].think * pace()), () => botAct(p, s.level));
    else if (s.away) soon(Math.max(slow, 900), () => autoAct(p));
  }

  /* ---- Showing ---- */
  function order() {
    const n = P.length;
    if (me < 0) return [...Array(n).keys()];
    return Array.from({ length: n - 1 }, (_, i) => (me + 1 + i) % n);
  }
  const looks = () => P.map((s) => s.look);
  let queue = [];
  let presenting = false;
  let showNo = 0;
  function enqueue(v, e) {
    queue.push({ v, e });
    if (!presenting) pump();
  }
  function pump() {
    if (!queue.length || destroyed) return;
    presenting = true;
    const no = showNo;
    const { v, e } = queue.shift();
    const fast = document.hidden || queue.length > 2;
    const steps = e.slice();
    const step = () => {
      if (no !== showNo) return;
      const ev = steps.shift();
      if (!ev) {
        presenting = false;
        shown = v;
        const key = `${v.me}|${v.round}|${v.n}|${v.phase === 'over' ? '' : ''}`;
        if (key !== laid) { laid = key; table.lay(v, order(), looks()); } else table.settle(v);
        refresh();
        afterShow(v, e);
        pump();
        return;
      }
      if (fast) { step(); return; }
      display(ev, v);
      const ms = lengthOf(ev, v) * pace();
      if (ms) later(ms, step);
      else step();
    };
    step();
  }
  const headOf = (p) => (p === me ? { x: container.clientWidth / 2, y: table.handTop() - (ui.root.classList.contains('is-tall') ? 96 : 34) } : table.seatPoint(p)?.head);
  const who = (p, you, other) => (p === me ? you : `${nameOf(p)} ${other}`);

  function display(ev, v) {
    const s = shown ?? v;
    switch (ev.t) {
      case 'deal': {
        laid = `${v.me}|${v.round}|${v.n}|`;
        shown = { ...v, phase: 'deal' };
        endOpen = false;
        table.dealRound(v, order(), looks());
        layout();
        for (let i = 0; i < Math.min(24, v.n * v.rules.cards); i++) later(i * 50, () => sound.noise(0.03, 0.035, 2200));
        text = who(ev.starter, 'Du beginnst', 'beginnt');
        ui.message(text, msgY());
        break;
      }
      case 'play': {
        whoosh('fly', 1.4);
        table.setPlayable([]);
        ev.extra.forEach((c, i) => table.throwCard(ev.p, c, i * 0.09, 0.6));
        const strong = ['+2', '+4', 'whirl', 'flash', 'gust'].includes(ev.card.v);
        table.throwCard(ev.p, ev.card, ev.extra.length * 0.09, strong ? 1.6 : 1);
        table.setTone(ev.color, 0);
        table.mood(ev.p, 'joy');
        if (strong) table.gust(ev.card.v === 'gust' ? 1.6 : 0.8);
        s.counts = s.counts.map((n, p) => (p === ev.p ? n - 1 - ev.extra.length : n));
        text = `${who(ev.p, 'Du legst', 'legt')} ${rules.cardName(ev.card)}`;
        if (ev.jumped) ui.say(headOf(ev.p), 'Zwischenwurf!', 'is-good');
        else if (ev.extra.length) ui.say(headOf(ev.p), `${ev.extra.length + 1} Karten auf einmal`, 'is-good');
        else if (ev.wish) ui.say(headOf(ev.p), `${rules.COLOR_NAME[ev.color]}!`);
        s.color = ev.color;
        overlay(s);
        break;
      }
      case 'draw':
        table.drawCards(ev.p, ev.cards.map((c) => c ?? null));
        for (let i = 0; i < ev.cards.length; i++) later(i * 130 * pace(), () => whoosh('fly', 0.8));
        if (ev.why === 'straf') {
          table.mood(ev.p, 'shock');
          table.gust(0.7);
          ui.say(headOf(ev.p), `+${ev.cards.length}`, 'is-bad');
          whoosh('bad');
        }
        s.counts = s.counts.map((n, p) => (p === ev.p ? n + ev.cards.length : n));
        text = `${who(ev.p, 'Du ziehst', 'zieht')} ${ev.cards.length === 1 ? 'eine Karte' : `${ev.cards.length} Karten`}`;
        overlay(s);
        break;
      case 'reverse':
        table.setTone(null, ev.dir);
        table.gust(1.3);
        sound.tone(480, 0.12, 'sine', 0.07, 760);
        text = 'Der Wind dreht: andere Richtung';
        break;
      case 'skip':
        ui.say(headOf(ev.p), 'Setzt aus', 'is-bad');
        break;
      case 'pass':
        if (ev.p !== me) ui.say(headOf(ev.p), 'Passt', '', 800);
        break;
      case 'swap':
        text = ev.a === me || ev.b === me ? `Du tauschst die Hand mit ${nameOf(ev.a === me ? ev.b : ev.a)}` : `${nameOf(ev.a)} tauscht mit ${nameOf(ev.b)}`;
        table.moveHands([[ev.a, ev.b], [ev.b, ev.a]], v.hand);
        table.gust(1);
        whoosh('fly', 2);
        break;
      case 'rotate':
        text = 'Alle Hände wandern weiter';
        table.moveHands(P.map((_, p) => [p, (((p + ev.dir) % v.n) + v.n) % v.n]), v.hand);
        table.gust(1.4);
        whoosh('fly', 2);
        break;
      case 'whirl':
        text = 'Wirbel! Alle Hände werden neu gemischt';
        ui.el.over.style.opacity = '0';
        later(2300 * pace(), () => { ui.el.over.style.opacity = ''; });
        table.whirl(v.hand, v.counts);
        whoosh('storm');
        break;
      case 'flash':
        ui.say(headOf(ev.p), 'Blitz!', 'is-bad');
        sound.tone(900, 0.2, 'sawtooth', 0.05, 90);
        break;
      case 'call':
        ui.say(headOf(ev.p), 'Letzte!', 'is-good', 1700);
        chime([660, 880], 90);
        break;
      case 'caught':
        text = `${who(ev.by, 'Du erwischst', 'erwischt')} ${ev.p === me ? 'dich' : nameOf(ev.p)}`;
        ui.say(headOf(ev.p), 'Nicht gerufen!', 'is-bad', 1700);
        table.mood(ev.p, 'shock');
        break;
      case 'challenge':
        text = ev.right ? `Erwischt! ${who(ev.by, 'Du hattest', 'hatte')} die Farbe noch` : `Die +4 war erlaubt. ${who(ev.p, 'Du ziehst', 'zieht')} 2 mehr`;
        ui.say(headOf(ev.p), 'Das glaub ich nicht!', '', 1100);
        break;
      case 'reshuffle':
        text = 'Die Ablage wird neu gemischt';
        break;
      case 'round':
        table.gust(1.6);
        table.mood(ev.winner, 'win');
        P.forEach((_, p) => { if (p !== ev.winner) table.mood(p, 'shock'); });
        text = who(ev.winner, 'Du hast gewonnen!', 'gewinnt');
        if (ev.winner === me || me < 0) chime([523, 659, 784, 1047]);
        else chime([392, 330, 262], 150);
        break;
      default:
    }
    ui.message(text, msgY());
  }

  function afterShow(v, e) {
    if (e.some((x) => x.t === 'round') || (v.phase === 'over' && !endOpen)) {
      const round = v.round;
      later(1300, () => { if (phase === 'play' && shown?.round === round && shown.phase === 'over') { endOpen = true; refresh(); } });
      tellScore(v);
    }
    // Several people at one device: hide the hand and hand the device over.
    if (!online && G && G.phase !== 'over' && humansHere() > 1 && !queue.length && P[G.turn].kind === 'human' && G.turn !== me) {
      const turnNo = G.turnNo;
      later(me >= 0 && G.call?.p === me ? 2200 : 700, () => {
        if (!G || G.turnNo !== turnNo || G.phase === 'over' || phase !== 'play' || presenting) return;
        cover = G.turn;
        closeChoice();
        me = -1;
        shown = rules.viewOf(G, -1);
        laid = '';
        table.lay(shown, order(), looks());
        layout();
      });
    }
  }
  function uncover() {
    me = cover;
    cover = -1;
    shown = rules.viewOf(G, me);
    laid = `${me}|${shown.round}|${shown.n}|`;
    table.lay(shown, order(), looks());
    layout();
    plan();
  }
  function tellScore(v) {
    if (online || humansHere() === 1) { if (me >= 0) onScore(v.scores[me]); } else onScore(Math.max(...v.scores.filter((_, p) => P[p].kind === 'human')));
  }

  let actsY = null;
  const msgY = () => {
    const tall = ui.root.classList.contains('is-tall');
    return tall ? table.handTop() - 100 : table.handTop() - 40;
  };
  function overlay(v) {
    const tall = ui.root.classList.contains('is-tall');
    const goal = v.rules.goal;
    const note = (p) => [P[p].away ? 'fehlt' : '', goal ? `${v.scores[p]} P` : ''].filter(Boolean).join(' · ');
    const list = order().map((p) => {
      const at = table.seatPoint(p)?.foot ?? { x: 0, y: 0 };
      const half = 28 + nameOf(p).length * 4.6 + (note(p) ? 22 : 0);
      return { p, name: nameOf(p), count: v.counts[p], note: note(p), turn: v.turn === p && v.phase !== 'over', away: P[p].away, x: Math.max(half, Math.min(container.clientWidth - half, at.x)), y: at.y };
    });
    if (me >= 0) list.push({ me: true, name: humansHere() > 1 || online ? `${nameOf(me)}${online ? ' (Du)' : ''}` : 'Du', count: v.counts[me], note: note(me), turn: v.turn === me && v.phase !== 'over' });
    ui.plates(list);
    const a = table.pilePoint('deck'), b = table.pilePoint('discard');
    ui.tags({ text: `${v.deck} im Stapel`, ...a }, { c: v.color, ...b });
  }

  function refresh() {
    if (destroyed) return;
    if (phase === 'setup') {
      const people = online ? net.players().filter((p) => p.connected || p.id === net.selfId) : [];
      const sitting = cfg.seats.filter((s) => s.kind !== 'none');
      const names = cfg.seats.map((s, i) => seatName(s, i));
      const canEdit = !guest;
      ui.playing(false);
      ui.pick(null);
      ui.panel('start', {
        tab, seats: cfg.seats, names, rules: cfg.rules, options: cfg.options, online, people, selfId: online ? net.selfId : null, canEdit,
        watchers: people.filter((p) => !cfg.seats.some((s) => s.id === p.id)).map((p) => p.name),
        ready: sitting.length >= 2,
        info: !synced ? 'Verbinde …' : canEdit ? (sitting.length < 2 ? 'Es fehlt noch jemand am Tisch.' : `${sitting.length} spielen mit`) : 'Der Host teilt gleich aus.',
      });
      return;
    }
    if (!shown) return;
    ui.playing(true);
    const v = shown;
    const t = T();
    const mine = canAct() && v.turn === me;
    const legal = canAct() ? v.hand.filter((c) => rules.canPlay(t, me, c)) : [];
    table.setPlayable(mine || legal.length ? legal.map((c) => c.id) : []);
    if (mine && !legal.length && v.hand.length) table.setPlayable([-5]); // all dimmed: nothing fits
    table.setActive(v.phase === 'over' ? -1 : v.turn);
    if (choice && !legal.some((c) => c.id === choice.card.id)) closeChoice();

    let msg = text;
    if (cover >= 0) msg = '';
    else if (mine) {
      const top = v.pending;
      if (top) msg = rules.canChallenge(t, me) ? `${nameOf(top.by)} legt +4: ziehen${legal.length ? ', stapeln' : ''} oder anzweifeln?` : legal.length ? `Zieh ${top.n} oder leg etwas darauf` : `Du musst ${top.n} ziehen`;
      else if (v.phase === 'drawn') msg = 'Die gezogene Karte passt';
      else msg = legal.length ? 'Du bist dran' : 'Nichts passt: zieh eine Karte';
    } else if (legal.length) msg = 'Du kannst dazwischenwerfen!';
    ui.message(msg, msgY());

    const acts = [];
    if (canAct()) {
      if (mine) acts.push(v.phase === 'drawn' ? { act: 'pass', text: 'Behalten' } : { act: 'draw', text: v.pending ? `${v.pending.n} ziehen` : 'Ziehen', kind: legal.length ? '' : 'is-hot' });
      if (rules.canChallenge(t, me)) acts.push({ act: 'challenge', text: 'Anzweifeln', kind: 'is-hot' });
      if (rules.canCatch(t, me)) acts.push({ act: 'catch', text: 'Erwischt!', kind: 'is-red is-now' });
      else if (rules.canCall(t, me)) acts.push({ act: 'call', text: 'Letzte!', kind: `is-red ${v.call ? 'is-now' : ''}` });
    }
    const tall = ui.root.classList.contains('is-tall');
    actsY = tall ? table.handTop() - 62 : null;
    ui.acts(acts, actsY);
    overlay(v);

    if (cover >= 0) ui.panel('pass', { title: `${nameOf(cover)} ist dran`, text: 'Gib das Gerät weiter. Erst dann aufdecken.', buttons: [['uncover', 'Karten aufdecken']] });
    else if (menuOpen) ui.panel('menu', { title: 'Pause', text: guest ? 'Der Host kann die Partie neu starten oder die Regeln ändern.' : '', buttons: guest ? [['close', 'Weiterspielen']] : [['close', 'Weiterspielen'], ['again', 'Neu austeilen'], ['home', 'Zur Auswahl']] });
    else if (endOpen && v.phase === 'over') ui.panel('end', endModel(v));
    else ui.panel(null);
  }

  function endModel(v) {
    const { winner, points: got, match } = v.result;
    const goal = v.rules.goal;
    const left = (p) => (v.open?.[p] ?? []).reduce((n, c) => n + rules.points(c), 0);
    const list = P.map((s, p) => ({ p, name: p === me && !online && humansHere() === 1 ? 'Du' : s.name, points: goal ? v.scores[p] : left(p), rest: v.counts[p] }));
    list.sort((a, b) => (goal ? b.points - a.points : (b.p === winner) - (a.p === winner) || a.points - b.points));
    const title = `${winner === me && (online || humansHere() === 1) ? 'Du gewinnst' : `${nameOf(winner)} gewinnt`}${goal ? (match ? ' die Partie' : ' die Runde') : ''}`;
    return {
      title,
      rank: list.map((r, i) => ({ place: i + 1, name: r.name, note: r.p === winner ? `+${got} Punkte` : `${r.rest} ${r.rest === 1 ? 'Karte' : 'Karten'} übrig`, points: goal || r.p !== winner ? r.points : '' })),
      text: guest ? 'Der Host teilt neu aus.' : '',
      buttons: guest ? [] : [match ? ['again', 'Nochmal'] : ['next', 'Nächste Runde'], ['home', 'Zur Auswahl']],
    };
  }

  function layout() {
    if (destroyed) return;
    const { w, h, tall, short } = ui.layout();
    if (phase === 'setup') {
      refresh();
      const p = ui.el.panel;
      table.setView({ tall, room: null, rect: tall ? { x: 0, y: 0, w, h: Math.max(90, p.offsetTop) } : { x: p.offsetLeft + p.offsetWidth, y: 0, w: w - p.offsetLeft - p.offsetWidth, h } });
      return;
    }
    const room = tall ? w - 16 : w - 2 * (short ? 136 : 190);
    const card = tall ? Math.max(74, Math.min(118, w * 0.235)) : Math.max(62, Math.min(112, h * 0.155));
    const top = tall ? 72 : short ? 2 : 14;
    table.setView({ tall, room, rect: { x: 0, y: top, w, h: h - top - card * 1.6 - (tall ? 122 : short ? 38 : 76) } });
    refresh();
  }

  /* ---- Setting up ---- */
  function seatName(s, i) {
    if (s.kind === 'bot') return BOT_NAMES[i];
    if (online) return net.players().find((p) => p.id === s.id)?.name ?? 'Jemand';
    if (s.name) return s.name;
    return cfg.seats.filter((x) => x.kind === 'human').length === 1 ? 'Du' : `Spieler ${i + 1}`;
  }
  /** Online: everyone new gets the next free seat once; who has left frees it. */
  function fillSeats() {
    const list = net.players().filter((p) => p.connected || p.id === net.selfId);
    for (const s of cfg.seats) if (s.kind === 'human' && !list.some((p) => p.id === s.id)) { seen.delete(s.id); Object.assign(s, { kind: 'none', id: null }); }
    for (const p of list) {
      if (seen.has(p.id)) continue;
      const free = cfg.seats.find((s) => s.kind === 'none');
      if (!free) break;
      seen.add(p.id);
      Object.assign(free, { kind: 'human', id: p.id });
    }
  }
  function stopTable() {
    planNo++;
    showNo++;
    tasks = [];
    queue = [];
    presenting = false;
    ui.el.over.style.opacity = '';
    choice = null;
    ui.pick(null);
    cover = -1;
    endOpen = false;
    menuOpen = false;
  }
  function startMatch() {
    if (guest) return;
    if (online) fillSeats();
    const list = cfg.seats.map((s, i) => ({ kind: s.kind, id: s.id, level: s.level, look: i, name: seatName(s, i), away: false, lost: null })).filter((s) => s.kind !== 'none');
    if (list.length < 2) { home(); return; }
    P = list;
    G = rules.createMatch(P.length, cfg.rules);
    phase = 'play';
    me = online ? P.findIndex((s) => s.id === net.selfId) : P.findIndex((s) => s.kind === 'human');
    onScore(0);
    nextRound();
  }
  function nextRound() {
    stopTable();
    laid = '';
    shown = null;
    if (!online && humansHere() > 1) me = P.findIndex((s) => s.kind === 'human');
    const ev = rules.startRound(G);
    if (!online && humansHere() > 1 && P[G.turn].kind === 'human') me = G.turn;
    broadcast(ev);
    plan(ev);
  }
  function home() {
    stopTable();
    phase = 'setup';
    G = null;
    shown = null;
    laid = '';
    ui.playing(false);
    table.setStart(true);
    layout();
    if (online && !guest) sendSetup();
  }

  /* ---- Buttons and keys ---- */
  function act(name, k, v, value) {
    if (destroyed) return;
    if (!['name', 'kind'].includes(name)) sound.click();
    if (name === 'tab') { tab = v; refresh(); return; }
    if (name === 'close') { menuOpen = false; refresh(); return; }
    if (name === 'menu') { menuOpen = !menuOpen; refresh(); return; }
    if (name === 'uncover') { uncover(); return; }
    if (name === 'color' && choice) { choice.color = v; askNext(); return; }
    if (name === 'target' && choice) { choice.target = Number(v); askNext(); return; }
    if (name === 'cancel') { closeChoice(); return; }
    if (['draw', 'pass', 'challenge', 'call', 'catch'].includes(name)) { if (canAct()) { closeChoice(); send({ a: name }); } return; }
    if (guest) return;
    if (name === 'start' || name === 'again') { startMatch(); return; }
    if (name === 'next') { if (G?.phase === 'over') nextRound(); return; }
    if (name === 'home') { home(); return; }
    if (name === 'template') cfg.rules = { ...rules.TEMPLATES[v], goal: cfg.rules.goal, cards: cfg.rules.cards };
    else if (name === 'opt') {
      const val = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
      if (k in cfg.options) cfg.options[k] = val;
      else cfg.rules = rules.cleanRules({ ...cfg.rules, [k]: val });
    } else if (name === 'name') { // no redraw: the focus is on its way to the next field
      cfg.seats[v].name = String(value).trim().slice(0, 14);
      save();
      return;
    }
    else if (name === 'kind') {
      const s = cfg.seats[v];
      const [kind, rest] = String(value).split(':');
      if (kind === 'id') {
        for (const o of cfg.seats) if (o !== s && o.id === rest) Object.assign(o, { kind: 'none', id: null });
        Object.assign(s, { kind: 'human', id: rest });
      } else Object.assign(s, { kind, id: null, level: kind === 'bot' ? rest : s.level });
    } else return;
    save();
    refresh();
    if (online) sendSetup();
  }
  let keyCard = -1;
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) || !canAct() || choice) return;
    const key = e.key.toLowerCase();
    if (key === 'l') act(rules.canCatch(T(), me) ? 'catch' : 'call');
    else if (key === 'z') onPile();
    else if (key === 'arrowleft' || key === 'arrowright') {
      const ids = table.handIds();
      if (!ids.length) return;
      const i = ids.indexOf(keyCard);
      keyCard = ids[(i + (key === 'arrowright' ? 1 : i < 0 ? 0 : -1) + ids.length) % ids.length];
      table.lift(keyCard);
    } else if (key === 'enter' && table.handIds().includes(keyCard)) onCard(keyCard);
    else return;
    e.preventDefault();
  }
  addEventListener('keydown', onKey);

  /* ---- Online ---- */
  const storeKey = () => `kartensturm_table_${net.code}`;
  const seatOf = (id) => P.findIndex((s) => s.kind === 'human' && s.id === id);
  const peopleAt = () => P.map((s) => ({ kind: s.kind, id: s.id, name: s.name, look: s.look, away: s.away }));
  function packet(seat, ev) {
    return { phase: 'play', cfg, seats: peopleAt(), age: Math.round(turnAge), v: rules.viewOf(G, seat), e: rules.eventsFor(ev, seat) };
  }
  function broadcast(ev) {
    if (online) {
      for (const p of net.players()) if (p.id !== net.selfId && p.connected) net.send('table', packet(seatOf(p.id), ev), p.id);
      keep();
    }
    // copies: the picture may lag behind the true table
    enqueue(structuredClone(rules.viewOf(G, me)), structuredClone(rules.eventsFor(ev, me)));
  }
  function sendSetup(to) {
    net.send('table', { phase: 'setup', cfg }, to);
    if (!to) keep();
  }
  function keep() {
    try {
      sessionStorage.setItem(storeKey(), JSON.stringify({ phase, cfg, P, G, seen: [...seen] }));
    } catch {
      // without storage a reload of the host starts over
    }
  }
  function restore() {
    let d = null;
    try {
      d = JSON.parse(sessionStorage.getItem(storeKey()));
    } catch {
      return false;
    }
    if (!d) return false;
    cfg = cleanConfig(d.cfg, true);
    for (const id of d.seen ?? []) seen.add(id);
    if (d.phase !== 'play' || !d.G || !d.P?.some((s) => s.id === net.selfId)) return false;
    P = d.P;
    G = { ...d.G, random: Math.random };
    phase = 'play';
    me = seatOf(net.selfId);
    checkPeople();
    broadcast([]);
    plan();
    return true;
  }
  function checkPeople() {
    const list = net.players();
    let changed = false;
    P.forEach((s, i) => {
      if (s.kind !== 'human') return;
      const p = list.find((x) => x.id === s.id);
      if (p?.connected) {
        if (s.away) { changed = true; ui.say(headOf(i), 'Wieder da', 'is-good'); }
        s.away = false;
        s.lost = null;
      } else if (!s.away && !s.lost) {
        const mark = {};
        s.lost = mark;
        later(AWAY_GRACE, () => {
          if (s.lost !== mark) return;
          s.away = true;
          refresh();
          broadcast([]);
          plan();
        });
      }
    });
    return changed;
  }
  function playersChanged() {
    if (phase === 'setup') { fillSeats(); sendSetup(); refresh(); return; }
    const back = checkPeople();
    broadcast([]); // also gives people who came back their view again
    if (back) plan();
  }
  function applyTable(d) {
    if (!d || !d.cfg) return;
    const first = !synced;
    synced = true;
    cfg = cleanConfig(d.cfg, true);
    if (d.phase === 'setup') {
      if (phase !== 'setup' || first) home();
      else refresh();
      return;
    }
    if (!d.v || !Array.isArray(d.v.counts) || !Array.isArray(d.e)) return;
    if (phase !== 'play') { stopTable(); phase = 'play'; laid = ''; shown = null; }
    if (d.e[0]?.t === 'deal') { stopTable(); laid = ''; shown = null; onScore(d.v.scores[d.v.me] ?? 0); }
    P = d.seats;
    me = d.v.me;
    turnAge = d.age;
    const was = shown === null;
    enqueue(d.v, d.e);
    if (was) layout();
  }

  /* ---- Portal ---- */
  const stopTicker = startTicker(tick);
  const observer = new ResizeObserver(() => layout());
  observer.observe(container);
  table.setStart(true);
  if (guest) {
    const ask = () => net.send('sync', null, hostId());
    let hostHere = true;
    unsubscribe.push(
      net.on('table', (d, from) => { if (from === hostId()) applyTable(d); }),
      net.onPlayers((list) => {
        const here = Boolean(list.find((p) => p.isHost)?.connected);
        if (here && !hostHere) ask();
        hostHere = here;
        if (phase === 'setup') refresh();
      }),
    );
    const again = setInterval(() => { if (!synced) ask(); }, 1000);
    unsubscribe.push(() => clearInterval(again));
    ask();
  } else if (online) {
    unsubscribe.push(
      net.on('sync', (_, from) => {
        if (phase === 'setup') { fillSeats(); sendSetup(from); refresh(); } else net.send('table', packet(seatOf(from), []), from);
      }),
      net.on('act', (d, from) => {
        const p = seatOf(from);
        if (phase !== 'play' || p < 0 || !d) return;
        // Everything but calls and throwing in belongs to the turn the person saw.
        const free = d.a === 'call' || d.a === 'catch' || (d.a === 'play' && G.turn !== p);
        if (!free && d.turnNo !== G.turnNo) return;
        if (!perform(p, d)) net.send('table', packet(p, []), from);
      }),
      net.onPlayers(playersChanged),
    );
    if (!restore()) { fillSeats(); sendSetup(); }
  }
  layout();

  return {
    restart() {
      if (!guest && phase === 'play') startMatch();
    },
    setPaused(value) {
      const v = Boolean(value);
      table.setPaused(v);
      if (!online) paused = v;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopTicker();
      tasks = [];
      observer.disconnect();
      removeEventListener('keydown', onKey);
      for (const off of unsubscribe) off();
      table.destroy();
      ui.destroy();
    },
  };
}
