// Kartensturm — card table with landscape and portrait layouts, full rules, match play to 500.
// Online: the host's browser owns the table; guests send intents and receive their own view of it.
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  isPortrait,
  isTouch,
} from './engine.js';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const COLOR_HEX = { red: '#d4483f', blue: '#2f74c8', green: '#2f9460', yellow: '#c99212', wild: '#262b35' };
const COLOR_NAME_DE = { red: 'Rot', blue: 'Blau', green: 'Grün', yellow: 'Gelb' };
const BOT_NAMES = ['Du', 'Nova', 'Atlas', 'Vega'];
const TARGET_SCORE = 500;
const CALL_WINDOW = 2.6; // seconds to call "Letzte!" after playing down to one card
const CATCH_WINDOW = 1.8; // seconds to catch a bot that forgot
const ONLINE_EXTRA = 0.8; // online windows are longer to make up for latency
const CATCH_GRACE = 1.1; // other people may only catch after the owner had this long
const AWAY_GRACE = 4; // seconds a disconnected player keeps the seat before a bot plays it
const TURN_LIMIT = 40; // online only: after this a bot makes the move
const INK = '#f4f1e8';

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createDeck() {
  const deck = [];
  let uid = 1;
  const add = (color, value, points) => deck.push({ id: uid++, color, value, points });
  for (const col of COLORS) {
    add(col, '0', 0);
    for (let n = 1; n <= 9; n++) {
      add(col, String(n), n);
      add(col, String(n), n);
    }
    for (const act of ['skip', 'reverse', 'draw2']) {
      add(col, act, 20);
      add(col, act, 20);
    }
  }
  for (let i = 0; i < 4; i++) {
    add('wild', 'wild', 50);
    add('wild', 'wild4', 50);
  }
  return shuffle(deck);
}

const VALUE_NAME_DE = { skip: 'Aussetzen', reverse: 'Richtungswechsel', draw2: '+2', wild: 'Farbwahl', wild4: '+4' };
function cardName(card) {
  const v = VALUE_NAME_DE[card.value] || card.value;
  return card.color === 'wild' ? v : `${COLOR_NAME_DE[card.color]} ${v}`;
}

// ---------------------------------------------------------------- Card artwork

function facetDiamond(ctx, rx, ry) {
  const quads = [
    [COLOR_HEX.red, -rx, 0, 0, -ry],
    [COLOR_HEX.blue, 0, -ry, rx, 0],
    [COLOR_HEX.green, rx, 0, 0, ry],
    [COLOR_HEX.yellow, 0, ry, -rx, 0],
  ];
  for (const [col, ax, ay, bx, by] of quads) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }
}

// Vector glyph for a card value, centred on (0,0), roughly `s` high.
function drawGlyph(ctx, value, s, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (value === 'skip') {
    const r = s * 0.42;
    ctx.lineWidth = Math.max(1.8, s * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.moveTo(-r * 0.7, r * 0.7);
    ctx.lineTo(r * 0.7, -r * 0.7);
    ctx.stroke();
  } else if (value === 'reverse') {
    ctx.lineWidth = Math.max(1.6, s * 0.12);
    for (const dir of [1, -1]) {
      const y = -dir * s * 0.2;
      ctx.beginPath();
      ctx.moveTo(-dir * s * 0.4, y);
      ctx.lineTo(dir * s * 0.2, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.46, y);
      ctx.lineTo(dir * s * 0.14, y - s * 0.2);
      ctx.lineTo(dir * s * 0.14, y + s * 0.2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (value === 'wild') {
    facetDiamond(ctx, s * 0.36, s * 0.5);
  } else {
    const text = value === 'draw2' ? '+2' : value === 'wild4' ? '+4' : value;
    ctx.font = `800 ${Math.round(s * (text.length > 1 ? 0.92 : 1.18))}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(text, 0, s * 0.05);
    if (text === '6' || text === '9') ctx.fillRect(-s * 0.26, s * 0.52, s * 0.52, Math.max(1.5, s * 0.09));
  }
}

function drawCard(ctx, card, cx, cy, w, h, angle = 0, { faceUp = true, dimmed = false, outline = null } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.max(3, w * 0.12);
  const pad = Math.max(2, w * 0.06);
  const box = (x, y, bw, bh, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, r);
  };

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  box(-hw + 1, -hh + 3, w, h, rad);
  ctx.fill();
  ctx.fillStyle = faceUp ? INK : '#8b93a3';
  box(-hw, -hh, w, h, rad);
  ctx.fill();

  if (!faceUp) {
    // Original back: graphite field, hairline frame, four-facet diamond
    ctx.fillStyle = '#191d25';
    box(-hw + pad * 0.7, -hh + pad * 0.7, w - pad * 1.4, h - pad * 1.4, rad * 0.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244,241,232,0.2)';
    ctx.lineWidth = 1;
    box(-hw + pad * 2, -hh + pad * 2, w - pad * 4, h - pad * 4, rad * 0.5);
    ctx.stroke();
    facetDiamond(ctx, w * 0.22, h * 0.21);
    ctx.fillStyle = '#191d25';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.2, w * 0.06), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.fillStyle = COLOR_HEX[card.color];
  box(-hw + pad, -hh + pad, w - pad * 2, h - pad * 2, rad * 0.75);
  ctx.fill();

  // Raised centre medallion
  const wild = card.color === 'wild';
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  box(-w * 0.3, -h * 0.25, w * 0.6, h * 0.5, w * 0.16);
  ctx.fill();

  if (card.value === 'wild4') {
    ctx.save();
    ctx.translate(0, -h * 0.07);
    facetDiamond(ctx, w * 0.2, h * 0.14);
    ctx.restore();
    ctx.save();
    ctx.translate(0, h * 0.15);
    drawGlyph(ctx, 'wild4', w * 0.27, INK);
    ctx.restore();
  } else {
    drawGlyph(ctx, card.value, w * (card.value === 'wild' ? 0.62 : 0.46), INK);
  }

  // Corner indices
  const off = Math.max(7, w * 0.19);
  for (const flip of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(flip);
    ctx.translate(-hw + off, -hh + off + 1);
    if (wild && card.value === 'wild') facetDiamond(ctx, w * 0.08, w * 0.11);
    else drawGlyph(ctx, card.value, w * 0.2, INK);
    ctx.restore();
  }

  if (dimmed) {
    ctx.fillStyle = 'rgba(17,18,21,0.42)';
    box(-hw, -hh, w, h, rad);
    ctx.fill();
  }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    box(-hw - 1.5, -hh - 1.5, w + 3, h + 3, rad + 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Layouts

function landscapeLayout(W, H) {
  return {
    portrait: false,
    W,
    H,
    draw: { x: 344, y: 236, w: 68, h: 98 },
    discard: { x: 462, y: 236, w: 68, h: 98 },
    ring: { cx: 403, cy: 236, rx: 150, ry: 80 },
    pillY: 310,
    msgY: 348,
    meTagY: 320,
    call: { x: 668, y: 368, w: 128, h: 50 },
    pass: { x: 668, y: 428, w: 128, h: 46 },
    seats: [
      null,
      { x: 74, y: 266, plate: { x: 12, y: 112, w: 140, h: 48 } },
      { x: 410, y: 56, plate: { x: 340, y: 94, w: 140, h: 48 } },
      { x: 746, y: 266, plate: { x: 668, y: 112, w: 140, h: 48 } },
    ],
    hand: { cx: 408, w: 500, bottom: 524, cardW: 68, cardH: 98, perRow: 13, maxStep: 52 },
  };
}

function portraitLayout(W, H) {
  const roomy = H >= 700;
  const handTop = H - (roomy ? 232 : 200);
  const btnY = handTop - 50;
  const msgY = btnY - 17;
  const zoneTop = 188;
  const zoneBottom = msgY - 16;
  const ph = Math.max(80, Math.min(roomy ? 134 : 116, zoneBottom - zoneTop - 52));
  const pw = Math.round(ph * 0.69);
  const py = Math.round((zoneTop + zoneBottom) / 2 - 16);
  return {
    portrait: true,
    W,
    H,
    draw: { x: W / 2 - 58, y: py, w: pw, h: ph },
    discard: { x: W / 2 + 58, y: py, w: pw, h: ph },
    ring: { cx: W / 2, cy: py, rx: 148, ry: Math.min(78, ph * 0.7) },
    pillY: py + ph / 2 + 22,
    msgY,
    meTagY: msgY - 28,
    call: { x: W - 176, y: btnY, w: 168, h: 46 },
    pass: { x: 8, y: btnY, w: 156, h: 46 },
    seats: [
      null,
      { x: 66, y: 148, plate: { x: 6, y: 86, w: 120, h: 94 } },
      { x: 195, y: 112, plate: { x: 135, y: 50, w: 120, h: 94 } },
      { x: 324, y: 148, plate: { x: 264, y: 86, w: 120, h: 94 } },
    ],
    hand: {
      cx: W / 2,
      w: 374,
      bottom: H - 10,
      cardW: roomy ? 74 : 64,
      cardH: roomy ? 110 : 94,
      perRow: 8,
      maxStep: 76,
    },
  };
}

// ---------------------------------------------------------------- Game

const botSeat = (i) => ({ bot: true, id: null, name: BOT_NAMES[i], away: false, lost: null });
const humanSeat = (id, name) => ({ bot: false, id, name, away: false, lost: null });

// A timer that keeps running in a background tab, so the table does not stall when the host looks away
function startTicker(fn) {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = fn;
    return () => worker.terminate();
  } catch {
    const id = setInterval(fn, 100);
    return () => clearInterval(id);
  }
}

export function mountKartensturm(container, { onScore = () => {}, sound, net }) {
  const online = Boolean(net);
  const guest = online && !net.isHost;
  const storeKey = online ? `kartensturm_table_${net.code}` : '';
  let canvas = null;
  let ctx = null;
  let L = null;

  // Table state. Seat 0 is the viewer: the host owns the real table, a guest holds a rotated copy.
  let seats = [humanSeat(null, 'Du'), botSeat(1), botSeat(2), botSeat(3)];
  let deck = [];
  let discard = []; // { card, angle }
  let hands = [[], [], [], []];
  let scores = [0, 0, 0, 0];
  let activeColor = 'red';
  let activeValue = '0';
  let turn = 0;
  let turnNo = 0;
  let turnAge = 0;
  let dir = 1; // 1 = clockwise on screen (0 -> 1 -> 2 -> 3)
  let roundNum = 1;
  let phase = 'play'; // 'play' | 'wait' (input locked) | 'over'
  let drawnId = null; // card drawn this turn: the only one that may still be played
  let armed = -1; // seat that called "Letzte!" before playing its second to last card
  let call = null; // { p, t, dur, bot } open window after someone reached one card
  let result = null;
  let idlePasses = 0;

  // Local presentation
  let spectator = false;
  let synced = !guest;
  let pendingWild = null;
  let selectedId = null;
  let hoverId = null;
  let message = '';
  let messageFor = () => ''; // host only: the message as each seat should read it
  let note = ''; // private feedback that covers the message until the table moves on
  let tags = [null, null, null, null];
  let flights = [];
  let overAge = 0;
  let ringPhase = 0;

  // Host plumbing
  let tasks = []; // game-clock scheduler, frozen while paused
  let events = []; // animations and sounds still to be sent to guests
  let dirty = false;

  // Guest plumbing
  let hiddenId = 0;
  let askedAt = 0;
  let heardAt = 0;
  let sentAt = 0;
  let sentKey = '';

  let paused = false;
  let rafId = 0;
  let stopTicker = null;
  let lastTime = 0;
  let unsubscribe = [];

  const later = (secs, fn) => tasks.push({ t: secs, fn });
  const nextSeat = (from, steps = 1) => (((from + dir * steps) % 4) + 4) % 4;
  const nameOf = (p) => seats[p].name;
  const isAuto = (p) => seats[p].bot || seats[p].away;
  const hostId = () => net.players().find((p) => p.isHost)?.id;

  function setMessage(fn) {
    messageFor = fn;
    message = fn(0);
    note = '';
    dirty = true;
  }

  // ---------------------------------------------- Effects (played here, forwarded to guests)

  function playSound([name, ...args]) {
    if (['card', 'click', 'hit', 'hitmarker', 'powerup', 'gameover', 'tone'].includes(name)) sound[name](...args);
  }

  function show(e) {
    if (e.k === 'say') {
      tags[e.p] = { text: e.text, color: e.color, life: 1.9 };
    } else if (e.k === 'sound') {
      playSound(e.s);
    } else if (e.k === 'fly' && !document.hidden) {
      // A card leaving my own hand starts where it sits right now
      const own = e.from === 0 && !spectator ? handTransforms().find((t) => t.card.id === e.card.id) : null;
      flights.push({ card: e.card, from: own ? { ...own } : e.from, to: e.to, faceUp: e.faceUp, t: -(e.delay || 0), dur: e.dur || 0.38 });
    }
  }

  function emit(e) {
    dirty = true;
    if (online) events.push(e);
    if (e.k === 'sound') playSound(e.s(0));
    else if (e.k === 'fly') show({ ...e, faceUp: e.to === 'discard' || e.to === 0 });
    else show(e);
  }

  const say = (p, text, color = '#e8a33d') => emit({ k: 'say', p, text, color });
  const cue = (...s) => emit({ k: 'sound', s: () => s });
  const fly = (card, from, to, opts = {}) => emit({ k: 'fly', card, from, to, ...opts });

  // ---------------------------------------------- Rules

  function canPlay(card, hand) {
    if (card.color === 'wild') {
      // +4 is only legal without a card of the active colour
      return card.value === 'wild' || !hand.some((c) => c.color === activeColor);
    }
    return card.color === activeColor || card.value === activeValue;
  }

  const playableBy = (p, card) =>
    turn === p && phase === 'play' && canPlay(card, hands[p]) && (drawnId === null || card.id === drawnId);

  const playerCanPlay = (card) => !spectator && playableBy(0, card);

  // Which button seat p gets: call for itself, or catch somebody who forgot
  function buttonFor(p) {
    if (phase === 'over' || p < 0) return null;
    if (call) {
      if (call.p === p) return call.bot ? null : 'call';
      if (call.bot || call.dur - call.t >= CATCH_GRACE) return 'catch';
    }
    if (turn === p && phase === 'play' && armed !== p && hands[p].length === 2 && hands[p].some((c) => playableBy(p, c))) {
      return 'call';
    }
    return null;
  }

  const myButton = () => (spectator ? null : buttonFor(0));

  function sortHand(p) {
    const order = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
    hands[p].sort((a, b) => order[a.color] - order[b.color] || a.points - b.points || a.value.localeCompare(b.value));
  }

  function drawFromDeck() {
    if (deck.length === 0 && discard.length > 1) {
      const top = discard.pop();
      deck = shuffle(discard.map((d) => d.card));
      discard = [top];
      setMessage(() => 'Ablage wurde neu gemischt');
    }
    return deck.pop() || null;
  }

  // ---------------------------------------------- Geometry

  function handTransforms() {
    const hand = hands[0];
    const n = hand.length;
    const H = L.hand;
    let { cardW, cardH } = H;
    if (L.portrait && n <= 5) {
      cardW *= 1.08;
      cardH *= 1.08;
    }
    const rows = n <= H.perRow ? 1 : n <= H.perRow * 2 + 2 ? 2 : 3;
    const per = Math.max(1, Math.ceil(n / rows));
    const step = per > 1 ? Math.min(H.maxStep, (H.w - cardW) / (per - 1)) : 0;
    const rowGap = L.portrait ? cardH * (rows === 2 ? 0.94 : 0.5) : rows === 2 ? 46 : 34;
    const fan = !L.portrait && rows === 1;
    const baseY = H.bottom - cardH / 2 - (fan ? 16 : 0);

    return hand.map((card, i) => {
      const r = Math.floor(i / per);
      const c = i - r * per;
      const count = Math.min(per, n - r * per);
      const norm = count <= 1 ? 0 : (c / (count - 1)) * 2 - 1;
      const playable = !card.hidden && playerCanPlay(card) && !pendingWild;
      const raised = card.id === selectedId || (card.id === hoverId && playable);
      return {
        card,
        x: H.cx - ((count - 1) * step) / 2 + c * step,
        y: baseY - (rows - 1 - r) * rowGap + (fan ? norm * norm * 14 : 0) + (raised ? -16 : playable ? -8 : 0),
        w: cardW,
        h: cardH,
        a: fan ? norm * 0.14 : 0,
        step,
        playable,
        raised,
      };
    });
  }

  function hitHand(pt) {
    const list = handTransforms();
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i];
      const dx = pt.x - t.x;
      const dy = pt.y - t.y;
      const cos = Math.cos(-t.a);
      const sin = Math.sin(-t.a);
      if (Math.abs(dx * cos - dy * sin) <= t.w / 2 && Math.abs(dx * sin + dy * cos) <= t.h / 2) return t;
    }
    return null;
  }

  function seatSpot(p) {
    const s = L.seats[p];
    return { x: s.x, y: s.y, w: L.portrait ? 30 : 42, h: L.portrait ? 44 : 62, a: 0 };
  }

  // Turns a flight end ('draw', 'discard' or a seat) into coordinates on this screen
  function spot(where, id) {
    if (typeof where === 'object') return where;
    if (where === 'draw') return { x: L.draw.x, y: L.draw.y, w: L.draw.w, h: L.draw.h, a: 0 };
    if (where === 'discard') {
      const a = discard.find((d) => d.card.id === id)?.angle || 0;
      return { x: L.discard.x, y: L.discard.y, w: L.discard.w, h: L.discard.h, a };
    }
    if (where !== 0) return seatSpot(where);
    return handTransforms().find((t) => t.card.id === id) || { x: L.hand.cx, y: L.hand.bottom - 50, w: 64, h: 94, a: 0 };
  }

  const inFlight = (id) => flights.some((f) => f.card.id === id);

  function deal(p, count, delay = 0) {
    const got = [];
    for (let i = 0; i < count; i++) {
      const c = drawFromDeck();
      if (!c) break;
      hands[p].push(c);
      got.push(c);
      fly(c, 'draw', p, { delay: delay + i * 0.12 });
    }
    sortHand(p);
    if (got.length) cue('card');
    return got;
  }

  // ---------------------------------------------- Flow (runs on the host, or offline)

  // Humans keep their seat, newcomers replace bots between rounds
  function assignSeats() {
    const list = net.players().filter((p) => p.connected || p.id === net.selfId);
    const here = (id) => list.some((p) => p.id === id);
    seats[0] = humanSeat(net.selfId, list.find((p) => p.id === net.selfId)?.name || 'Host');
    for (let i = 1; i < 4; i++) {
      if (!seats[i].bot && !here(seats[i].id)) {
        seats[i] = botSeat(i);
        scores[i] = 0;
      }
    }
    const waiting = list.filter((p) => !seats.some((s) => s.id === p.id));
    for (let i = 1; i < 4 && waiting.length; i++) {
      if (!seats[i].bot) continue;
      const player = waiting.shift();
      seats[i] = humanSeat(player.id, player.name);
      scores[i] = 0;
    }
  }

  function startRound(newMatch) {
    if (newMatch) {
      scores = [0, 0, 0, 0];
      roundNum = 1;
      onScore(0);
    }
    if (online) assignSeats();
    deck = createDeck();
    hands = [[], [], [], []];
    discard = [];
    flights = [];
    tasks = [];
    events = [];
    tags = [null, null, null, null];
    pendingWild = null;
    selectedId = null;
    hoverId = null;
    drawnId = null;
    armed = -1;
    call = null;
    result = null;
    idlePasses = 0;
    dir = 1;

    for (let p = 0; p < 4; p++) {
      for (let k = 0; k < 7; k++) hands[p].push(deck.pop());
      sortHand(p);
    }

    // The starter is always a number card, so nobody is hit before playing
    const starterIdx = deck.findIndex((c) => c.color !== 'wild' && c.value.length === 1);
    const starter = deck.splice(starterIdx, 1)[0];
    discard.push({ card: starter, angle: (Math.random() - 0.5) * 0.18 });
    activeColor = starter.color;
    activeValue = starter.value;

    const first = (roundNum - 1) % 4;
    const round = roundNum;
    beginTurn(first, 0.8);
    setMessage((v) => {
      if (v !== first) return `Runde ${round}: ${nameOf(first)} beginnt`;
      if (online && v !== 0) return 'Du beginnst: spiele eine helle Karte';
      return isTouch() ? 'Du beginnst: tippe auf eine helle Karte' : 'Du beginnst: klicke auf eine helle Karte';
    });
    cue('card');
  }

  function beginTurn(p, extraDelay = 0) {
    turn = p;
    turnNo++;
    turnAge = 0;
    phase = 'play';
    drawnId = null;
    selectedId = null;
    pendingWild = null;
    dirty = true;
    if (isAuto(p)) later(0.95 + extraDelay, () => botTurn(p));
  }

  function passTurn(p, couldDraw) {
    idlePasses = couldDraw ? 0 : idlePasses + 1;
    if (idlePasses >= 4) {
      // Nothing left to draw and nobody can play: fewest points wins the round
      const points = hands.map((h) => h.reduce((s, c) => s + c.points, 0));
      finishRound(points.indexOf(Math.min(...points)));
      return;
    }
    beginTurn(nextSeat(p));
    const next = turn;
    setMessage((v) => {
      const what = v === p ? 'Du passt' : `${nameOf(p)} passt`;
      return next === v ? `${what} · Du bist dran` : what;
    });
  }

  function playCard(p, card, chosen = null) {
    hands[p].splice(hands[p].findIndex((c) => c.id === card.id), 1);

    const angle = ((discard.length * 37) % 29 - 14) * (Math.PI / 180);
    discard.push({ card, angle });
    fly(card, p, 'discard', { dur: 0.42 });
    cue('card');

    activeColor = card.color === 'wild' ? chosen || 'red' : card.color;
    activeValue = card.value;
    drawnId = null;
    selectedId = null;
    idlePasses = 0;
    call = null;

    const color = activeColor;
    const left = hands[p].length;
    if (card.color === 'wild') say(p, `Wunsch: ${COLOR_NAME_DE[color]}`, COLOR_HEX[color]);

    // Action effects (also applied when it was the last card, so the points count)
    let step = 1;
    let extra = 0;
    let drawCount = 0;
    const victim = nextSeat(p);
    if (card.value === 'reverse') {
      dir = -dir;
      say(p, 'Richtungswechsel', '#56c2f0');
      cue('tone', 480, 0.08, 'sine', 0.07, 640);
    } else if (card.value === 'skip') {
      step = 2;
      say(victim, 'Setzt aus', '#e5664e');
      cue('hitmarker');
    } else if (card.value === 'draw2' || card.value === 'wild4') {
      step = 2;
      drawCount = card.value === 'draw2' ? 2 : 4;
      deal(victim, drawCount, 0.35);
      say(victim, `+${drawCount} und aussetzen`, '#e5664e');
      extra = 0.45;
      cue('hit');
    }

    let forgot = false;
    if (left === 1) {
      if (!isAuto(p)) {
        if (armed === p) callFeedback(p);
        else {
          const dur = CALL_WINDOW + (online ? ONLINE_EXTRA : 0);
          call = { p, t: dur, dur, bot: false };
        }
      } else if (Math.random() < 0.18) {
        const dur = CATCH_WINDOW + (online ? ONLINE_EXTRA : 0);
        call = { p, t: dur, dur, bot: true };
        forgot = true;
      } else {
        say(p, 'Letzte!');
        cue('tone', 660, 0.08, 'triangle', 0.08, 880);
      }
    }
    if (armed === p) armed = -1;

    if (left === 0) {
      phase = 'wait';
      later(1.1 + extra, () => finishRound(p));
    } else {
      beginTurn(nextSeat(p, step), extra);
    }

    const next = left === 0 ? -1 : turn;
    setMessage((v) => {
      if (forgot) return `${nameOf(p)} hat nur noch 1 Karte und nichts gerufen!`;
      let text = v === p ? `Du legst ${cardName(card)}` : `${nameOf(p)} legt ${cardName(card)}`;
      if (card.color === 'wild') text += ` · ${COLOR_NAME_DE[color]}`;
      if (drawCount) text += v === victim ? `. Du ziehst ${drawCount}` : `. ${nameOf(victim)} zieht ${drawCount}`;
      if (next === v) text += ' · Du bist dran';
      return text;
    });
  }

  function chooseColor(hand) {
    const weight = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const c of hand) if (c.color !== 'wild') weight[c.color] += 1 + c.points * 0.02;
    return COLORS.reduce((best, col) => (weight[col] > weight[best] ? col : best), 'red');
  }

  function botPlay(p, card) {
    playCard(p, card, card.color === 'wild' ? chooseColor(hands[p].filter((c) => c.id !== card.id)) : null);
  }

  // Also used (forced) when a person ran out of time
  function botTurn(p, forced = false) {
    if (phase !== 'play' || turn !== p || !(forced || isAuto(p))) return;
    const hand = hands[p];

    if (drawnId !== null) {
      // Took over after the draw
      const card = hand.find((c) => c.id === drawnId);
      if (card && canPlay(card, hand)) botPlay(p, card);
      else passTurn(p, true);
      return;
    }

    const legal = hand.filter((c) => canPlay(c, hand));
    if (legal.length === 0) {
      const [drawn] = deal(p, 1);
      say(p, 'Zieht eine Karte', '#8b93a3');
      if (!drawn) {
        passTurn(p, false);
        return;
      }
      drawnId = drawn.id;
      const no = turnNo;
      setMessage((v) => (v === p ? `Du ziehst ${cardName(drawn)}` : `${nameOf(p)} zieht eine Karte`));
      later(0.75, () => {
        if (no !== turnNo || phase !== 'play') return;
        if (!canPlay(drawn, hand)) passTurn(p, true);
        else if (forced || isAuto(p)) botPlay(p, drawn);
        // otherwise the player is back and decides about the drawn card
      });
      return;
    }

    const next = nextSeat(p);
    const danger = hands[next].length <= 2;
    const count = { red: 0, blue: 0, green: 0, yellow: 0, wild: 0 };
    for (const c of hand) count[c.color]++;
    const hasColored = legal.some((c) => c.color !== 'wild');
    const utility = (c) => {
      if (c.color === 'wild') {
        return (hasColored ? -25 : 25) + (danger ? (c.value === 'wild4' ? 120 : 50) : 0);
      }
      const attack = c.value === 'draw2' || c.value === 'skip' || c.value === 'reverse';
      return 30 + count[c.color] * 6 + c.points * 0.6 + (danger && attack ? 85 : 0);
    };
    botPlay(p, legal.reduce((best, c) => (utility(c) > utility(best) ? c : best), legal[0]));
  }

  function drawFor(p) {
    if (turn !== p || phase !== 'play' || drawnId !== null) return;
    if (armed === p) armed = -1;
    if (call && call.p !== p) call = null; // the next player moved: too late to catch
    if (p === 0) selectedId = null;
    const [drawn] = deal(p, 1);
    if (!drawn) {
      if (!hands[p].some((c) => canPlay(c, hands[p]))) passTurn(p, false);
      return;
    }
    const other = () => `${nameOf(p)} zieht eine Karte`;
    if (canPlay(drawn, hands[p])) {
      drawnId = drawn.id;
      setMessage((v) => (v === p ? `${cardName(drawn)} passt: ausspielen oder passen` : other()));
    } else {
      phase = 'wait';
      setMessage((v) => (v === p ? `${cardName(drawn)} passt nicht` : other()));
      later(0.9, () => passTurn(p, true));
    }
  }

  function passFor(p) {
    if (turn !== p || phase !== 'play' || drawnId === null) return;
    cue('click');
    passTurn(p, true);
  }

  function finishRound(winner) {
    tasks = [];
    call = null;
    armed = -1;
    pendingWild = null;
    phase = 'over';
    overAge = 0;
    const points = hands.reduce((sum, h, p) => (p === winner ? sum : sum + h.reduce((s, c) => s + c.points, 0)), 0);
    scores[winner] += points;
    result = { winner, points, match: scores[winner] >= TARGET_SCORE };
    if (winner === 0) onScore(scores[0]);
    emit({ k: 'sound', s: (v) => [v === winner ? 'powerup' : 'gameover'] });
  }

  function nextRound() {
    if (guest || !result || overAge < 0.6) return;
    const fresh = result.match;
    if (!fresh) roundNum++;
    startRound(fresh);
    flush();
  }

  // ---------------------------------------------- "Letzte!" calls

  function callFeedback(p) {
    say(p, 'Letzte!', '#4fbf8e');
    cue('powerup');
  }

  function penalty(p, tag, text) {
    deal(p, 2);
    say(p, tag, '#e5664e');
    setMessage(text);
    cue('hit');
  }

  function pressFor(p, kind) {
    if (buttonFor(p) !== kind) return;
    dirty = true;
    if (kind === 'catch') {
      const q = call.p;
      call = null;
      penalty(q, 'Erwischt! +2', (v) => {
        if (v === q) return `${nameOf(p)} hat dich erwischt: 2 Strafkarten`;
        return v === p ? `${nameOf(q)} zieht 2 Strafkarten` : `${nameOf(p)} erwischt ${nameOf(q)}: 2 Strafkarten`;
      });
    } else {
      if (call && call.p === p) call = null;
      else armed = p;
      callFeedback(p);
    }
  }

  // Every move, local or remote, goes through the same checks
  function applyIntent(p, intent) {
    if (phase === 'over') return;
    if (intent.type === 'play') {
      if (turn !== p || phase !== 'play') return;
      const card = hands[p].find((c) => c.id === intent.id);
      if (!card || !playableBy(p, card)) return;
      if (card.color === 'wild' && !COLORS.includes(intent.color)) return;
      playCard(p, card, intent.color);
    } else if (intent.type === 'draw') drawFor(p);
    else if (intent.type === 'pass') passFor(p);
    else if (intent.type === 'call' || intent.type === 'catch') pressFor(p, intent.type);
  }

  // A move made on this device
  function act(intent) {
    if (!guest) {
      applyIntent(0, intent);
      flush();
      return;
    }
    const data = { ...intent, n: turnNo };
    const key = JSON.stringify(data);
    const now = performance.now();
    if (key === sentKey && now - sentAt < 600) return; // a double tap is one move
    sentKey = key;
    sentAt = now;
    net.send('act', data, hostId());
  }

  // ---------------------------------------------- Network: host side

  function viewFor(seat, list) {
    const base = Math.max(0, seat);
    const rel = (p) => (p - base + 4) % 4;
    const order = [0, 1, 2, 3].map((r) => (base + r) % 4);
    return {
      spectator: seat < 0,
      names: order.map((p) => (seats[p].away ? `${seats[p].name} (Bot)` : seats[p].name)),
      bots: order.map((p) => seats[p].bot),
      hand: seat < 0 ? null : hands[seat],
      counts: order.map((p) => hands[p].length),
      deckN: deck.length,
      discard: discard.slice(-5),
      activeColor,
      activeValue,
      turn: rel(turn),
      turnNo,
      turnLeft: TURN_LIMIT - turnAge,
      dir,
      roundNum,
      phase,
      drawnId: turn === seat ? drawnId : null,
      armed: armed === seat,
      call: call && { p: rel(call.p), t: call.t, dur: call.dur, bot: call.bot },
      scores: order.map((p) => scores[p]),
      result: result && { winner: rel(result.winner), points: result.points, match: result.match },
      message: messageFor(seat),
      events: list.map((e) => {
        if (e.k === 'sound') return { k: 'sound', s: e.s(seat) };
        if (e.k === 'say') return { ...e, p: rel(e.p) };
        const mine = e.to === seat;
        const open = mine || e.to === 'discard';
        const end = (x) => (typeof x === 'number' ? rel(x) : x);
        // Cards other people draw stay face down and anonymous
        return { ...e, from: end(e.from), to: end(e.to), faceUp: open, card: open ? e.card : { hidden: true } };
      }),
    };
  }

  const seatOf = (id) => seats.findIndex((s) => !s.bot && s.id === id);

  function sendView(id, list = []) {
    net.send('view', viewFor(seatOf(id), list), id);
  }

  function save() {
    try {
      sessionStorage.setItem(storeKey, JSON.stringify({
        seats, deck, discard, hands, scores, activeColor, activeValue, turn, turnNo, dir,
        roundNum, phase, drawnId, armed, call, result, idlePasses,
      }));
    } catch {
      // without storage a reload of the host starts a new match
    }
  }

  // A reloaded host picks the table up where it was
  function restore() {
    let data = null;
    try {
      data = JSON.parse(sessionStorage.getItem(storeKey));
    } catch {
      return false;
    }
    if (data?.hands?.length !== 4 || data.seats?.[0]?.id !== net.selfId) return false;
    ({
      seats, deck, discard, hands, scores, activeColor, activeValue, turn, turnNo, dir,
      roundNum, phase, drawnId, armed, call, result, idlePasses,
    } = data);
    onScore(scores[0]);
    overAge = 1;
    const current = turn;
    setMessage((v) => (v === current ? 'Weiter geht’s · Du bist dran' : 'Weiter geht’s'));
    const empty = hands.findIndex((h) => h.length === 0);
    if (phase === 'wait') {
      if (empty >= 0) finishRound(empty);
      else passTurn(turn, true);
    } else if (phase === 'play' && isAuto(turn)) {
      later(1.2, () => botTurn(current));
    }
    return true;
  }

  function flush() {
    if (!dirty) return;
    dirty = false;
    if (!online || guest) return;
    const list = events;
    events = [];
    for (const player of net.players()) {
      if (player.id !== net.selfId && player.connected) sendView(player.id, list);
    }
    save();
  }

  function playersChanged(list) {
    for (let p = 1; p < 4; p++) {
      const s = seats[p];
      if (s.bot) continue;
      const player = list.find((x) => x.id === s.id);
      if (player?.connected) {
        if (s.away) say(p, 'Wieder da', '#4fbf8e');
        s.away = false;
        s.lost = null;
        s.name = player.name;
      } else if (!s.away && s.lost === null) {
        s.lost = player ? AWAY_GRACE : 0.5;
      }
    }
    dirty = true; // also gives reconnected players their view again
    flush();
  }

  // ---------------------------------------------- Network: guest side

  function applyView(v) {
    if (!v || !Array.isArray(v.counts) || !Array.isArray(v.events)) return;
    const first = !synced;
    synced = true;
    heardAt = performance.now();
    spectator = v.spectator;
    // Animations first: they start from where the cards were before this update
    if (!first) {
      for (const e of v.events) show(e.k === 'fly' && e.card.hidden ? { ...e, card: { id: --hiddenId, hidden: true } } : e);
    }
    const blank = (n) => Array.from({ length: n }, () => ({ id: --hiddenId, hidden: true }));
    hands = v.counts.map((n, p) => (p === 0 && v.hand ? v.hand : blank(n)));
    seats = v.names.map((name, p) => ({ ...humanSeat(null, name), bot: v.bots[p] }));
    deck = new Array(v.deckN);
    discard = v.discard;
    if (v.turnNo !== turnNo) {
      selectedId = null;
      pendingWild = null;
    }
    if (v.phase === 'over' && phase !== 'over') overAge = 0;
    const before = scores[0];
    ({ activeColor, activeValue, turn, turnNo, dir, roundNum, phase, drawnId, call, result, scores } = v);
    armed = v.armed ? 0 : -1;
    turnAge = TURN_LIMIT - v.turnLeft;
    if (!spectator && (first || scores[0] !== before)) onScore(scores[0]);
    if (v.message !== message) {
      message = v.message;
      note = '';
    }
    if (phase === 'over') pendingWild = null;
  }

  function askForView() {
    const now = performance.now();
    if (now - askedAt < 1000 || (synced && now - heardAt < 6000)) return;
    askedAt = now;
    net.send('sync', null, hostId());
  }

  // ---------------------------------------------- Input

  const hitRect = (pt, r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  const hitPile = (pt, p) => Math.abs(pt.x - p.x) <= p.w / 2 + 10 && Math.abs(pt.y - p.y) <= p.h / 2 + 10;

  function wildRects() {
    const bw = 140;
    const bh = 74;
    const gap = 12;
    const x0 = L.W / 2 - bw - gap / 2;
    const y0 = L.H / 2 - bh - gap / 2;
    const rects = COLORS.map((color, i) => ({
      color,
      x: x0 + (i % 2) * (bw + gap),
      y: y0 + Math.floor(i / 2) * (bh + gap),
      w: bw,
      h: bh,
    }));
    rects.push({ color: null, x: L.W / 2 - 80, y: y0 + bh * 2 + gap + 22, w: 160, h: 46 });
    return rects;
  }

  function onPointerDown(e) {
    if (paused || !synced || e.isPrimary === false) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const pt = pointerToCanvas(e, canvas, L.W, L.H);

    if (phase === 'over') {
      nextRound();
      return;
    }

    if (pendingWild) {
      const hit = wildRects().find((r) => hitRect(pt, r));
      const card = pendingWild;
      // "Abbrechen" or a tap outside closes the chooser
      pendingWild = null;
      if (hit && hit.color) {
        sound.click();
        act({ type: 'play', id: card.id, color: hit.color });
      }
      return;
    }

    if (myButton() && hitRect(pt, L.call)) {
      act({ type: myButton() });
      return;
    }
    if (spectator || turn !== 0 || phase !== 'play') return;
    if (drawnId !== null && hitRect(pt, L.pass)) {
      act({ type: 'pass' });
      return;
    }

    const t = hitHand(pt);
    if (t) {
      if (!t.playable) {
        selectedId = null;
        const { card } = t;
        if (drawnId !== null && card.id !== drawnId) note = 'Nur die gezogene Karte darf jetzt raus';
        else if (card.value === 'wild4') note = `+4 nur, wenn du kein ${COLOR_NAME_DE[activeColor]} hast`;
        else note = `Passt nicht: ${COLOR_NAME_DE[activeColor]} oder ${VALUE_NAME_DE[activeValue] || activeValue}`;
        sound.tone(180, 0.06, 'sawtooth', 0.05, 130);
        return;
      }
      // Tightly packed hands on touch: first tap lifts, second tap plays
      if (e.pointerType === 'touch' && t.step > 0 && t.step < 38 && selectedId !== t.card.id) {
        selectedId = t.card.id;
        note = `${cardName(t.card)}: nochmal tippen`;
        sound.click();
        return;
      }
      if (t.card.color === 'wild') {
        pendingWild = t.card;
        sound.click();
      } else {
        act({ type: 'play', id: t.card.id });
      }
      return;
    }

    if (drawnId === null && hitPile(pt, L.draw)) act({ type: 'draw' });
  }

  function onPointerMove(e) {
    if (e.pointerType !== 'mouse' || !synced) return;
    const pt = pointerToCanvas(e, canvas, L.W, L.H);
    let pointer = false;
    hoverId = null;
    if (phase === 'over') pointer = !guest;
    else if (pendingWild) pointer = wildRects().some((r) => hitRect(pt, r));
    else if (myButton() && hitRect(pt, L.call)) pointer = true;
    else if (!spectator && turn === 0 && phase === 'play') {
      if (drawnId !== null && hitRect(pt, L.pass)) pointer = true;
      else {
        const t = hitHand(pt);
        if (t) {
          hoverId = t.card.id;
          pointer = t.playable;
        } else pointer = drawnId === null && hitPile(pt, L.draw);
      }
    }
    canvas.style.cursor = pointer ? 'pointer' : 'default';
  }

  function onKeyDown(e) {
    if (paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase === 'over' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      nextRound();
    } else if (['l', 'u'].includes(e.key.toLowerCase()) && synced && myButton()) {
      act({ type: myButton() });
    }
  }

  // ---------------------------------------------- Rendering

  function text(str, x, y, { size = 13, weight = 600, color = '#eef0f5', align = 'center', max, mono = false } = {}) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${mono ? 'ui-monospace, Menlo, monospace' : 'system-ui, -apple-system, sans-serif'}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y, max);
  }

  function button(r, label, fill, ink = '#ffffff') {
    drawBevelBlock(ctx, r.x, r.y, r.w, r.h, fill, 11, 3);
    text(label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 16, weight: 800, color: ink });
  }

  function drawRing() {
    const { cx, cy, rx, ry } = L.ring;
    const col = COLOR_HEX[activeColor];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.6;
    for (let k = 0; k < 4; k++) {
      const a0 = ringPhase + (k * Math.PI) / 2;
      const a1 = a0 + 0.75;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, a0, a1);
      ctx.stroke();
      const tip = dir === 1 ? a1 : a0;
      ctx.save();
      ctx.translate(Math.cos(tip) * rx, Math.sin(tip) * ry);
      ctx.rotate(Math.atan2(Math.cos(tip) * ry * dir, -Math.sin(tip) * rx * dir));
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -6);
      ctx.lineTo(-4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawOpponent(p, now) {
    const s = L.seats[p];
    const r = s.plate;
    const hand = hands[p];
    const visible = Math.max(0, hand.length - flights.filter((f) => f.to === p).length);
    const active = turn === p && phase !== 'over';

    if (!L.portrait) {
      const shown = Math.min(visible, 10);
      for (let i = 0; i < shown; i++) {
        const norm = shown <= 1 ? 0 : (i / (shown - 1)) * 2 - 1;
        let x = s.x;
        let y = s.y;
        let a = 0;
        if (p === 2) {
          x += norm * Math.min(95, shown * 11);
          y += norm * norm * 6;
          a = Math.PI - norm * 0.14;
        } else {
          const side = p === 1 ? 1 : -1;
          x -= side * norm * norm * 7;
          y += norm * Math.min(84, shown * 10);
          a = side * (Math.PI / 2 + norm * 0.14);
        }
        drawCard(ctx, null, x, y, 42, 62, a, { faceUp: false });
      }
    }

    drawBevelBlock(ctx, r.x, r.y, r.w, r.h, active ? '#22303f' : '#181b22', 10, 3);
    if (active) {
      ctx.strokeStyle = '#4fbf8e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9);
      ctx.stroke();
    }
    text(nameOf(p), r.x + 10, r.y + 16, { size: 14, weight: 700, align: 'left', max: r.w - 52 });
    const kindLabel = online && seats[p].bot ? ' · Bot' : '';
    text(`${scores[p]} P${kindLabel}`, r.x + 10, r.y + 34, { size: 12, color: '#8b93a3', align: 'left', mono: true });

    const bx = r.x + r.w - 36;
    ctx.fillStyle = visible === 1 ? '#d4483f' : '#0b0d11';
    ctx.beginPath();
    ctx.roundRect(bx, r.y + 7, 28, 24, 6);
    ctx.fill();
    text(String(visible), bx + 14, r.y + 20, { size: 14, weight: 800, mono: true });

    if (L.portrait) {
      const shown = Math.min(visible, 9);
      const step = shown > 1 ? Math.min(14, (r.w - 40) / (shown - 1)) : 0;
      for (let i = 0; i < shown; i++) {
        drawCard(ctx, null, r.x + r.w / 2 - ((shown - 1) * step) / 2 + i * step, r.y + 66, 24, 36, 0, { faceUp: false });
      }
    }
    if (active) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = Math.floor(now * 4) % 3 === i ? '#4fbf8e' : '#3a414e';
        ctx.beginPath();
        ctx.arc(r.x + r.w - 33 + i * 11, r.y + 39, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPiles() {
    const { draw: d, discard: s } = L;
    const layers = Math.min(5, Math.ceil(deck.length / 18));
    for (let i = layers; i >= 1; i--) {
      drawCard(ctx, null, d.x - i * 1.5, d.y + i * 1.5, d.w, d.h, 0, { faceUp: false });
    }
    const mustDraw = !spectator && turn === 0 && phase === 'play' && drawnId === null && !hands[0].some(playerCanPlay);
    drawCard(ctx, null, d.x, d.y, d.w, d.h, 0, { faceUp: false, outline: mustDraw ? '#56c2f0' : null });
    if (mustDraw) {
      drawBevelBlock(ctx, d.x - 38, d.y + d.h / 2 - 15, 76, 26, '#1f5f86', 8, 2);
      text('Ziehen', d.x, d.y + d.h / 2 - 2, { size: 13, weight: 800 });
    }

    const settled = discard.filter((e) => !inFlight(e.card.id)).slice(-4);
    settled.forEach((e) => drawCard(ctx, e.card, s.x, s.y, s.w, s.h, e.angle));

    // Active colour (essential after a wild card)
    const w = 120;
    ctx.fillStyle = COLOR_HEX[activeColor];
    ctx.beginPath();
    ctx.roundRect(L.ring.cx - w / 2, L.pillY - 14, w, 28, 14);
    ctx.fill();
    text(`Farbe: ${COLOR_NAME_DE[activeColor]}`, L.ring.cx, L.pillY + 1, { size: 13, weight: 800, color: '#ffffff' });
  }

  function draw(now) {
    const { W, H } = L;
    ctx.fillStyle = '#0f1116';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(4, 4, W - 8, H - 8, 16);
    ctx.stroke();

    if (!synced) {
      text('Verbinde mit dem Tisch …', W / 2, H / 2, { size: 16 });
      return;
    }

    // HUD
    const hudW = L.portrait ? W - 16 : 232;
    const hx = L.portrait ? 8 : 16;
    drawBevelBlock(ctx, hx, 10, hudW, 30, '#17191e', 8, 2);
    text(`Runde ${roundNum}`, hx + 12, 26, { size: 13, color: '#8b93a3', align: 'left' });
    const mine = spectator ? 'Du schaust zu' : `Du ${scores[0]} / ${TARGET_SCORE} Punkte`;
    text(mine, hx + hudW - 12, 26, { size: 13, weight: 700, color: '#4fbf8e', align: 'right', mono: true });

    drawRing();
    drawPiles();
    for (let p = 1; p < 4; p++) drawOpponent(p, now);

    // Turn marker on the ring, pointing at the bot that plays
    if (phase !== 'over' && turn !== 0) {
      const a = [0, Math.PI, Math.PI * 1.5, 0][turn];
      ctx.fillStyle = '#4fbf8e';
      ctx.beginPath();
      ctx.arc(L.ring.cx + Math.cos(a) * L.ring.rx, L.ring.cy + Math.sin(a) * L.ring.ry, 6 + Math.sin(now * 5) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const line = note || message;
    text(line, L.ring.cx, L.msgY, { size: 14, color: turn === 0 ? '#eef0f5' : '#aab1c0', max: L.portrait ? W - 20 : 500 });
    const mineNow = !spectator && turn === 0 && phase === 'play';
    if (online && mineNow && TURN_LIMIT - turnAge <= 10) {
      text(`Noch ${Math.max(0, Math.ceil(TURN_LIMIT - turnAge))} s`, L.ring.cx, L.meTagY, { size: 14, weight: 800, color: '#e8a33d' });
    }
    if (spectator) text(`Unten: ${nameOf(0)}`, L.ring.cx, L.msgY + 24, { size: 12, color: '#8b93a3' });

    if (mineNow) {
      ctx.fillStyle = '#4fbf8e';
      ctx.beginPath();
      ctx.roundRect(L.hand.cx - 70, H - 5, 140, 3, 2);
      ctx.fill();
    }

    for (const t of handTransforms()) {
      if (inFlight(t.card.id)) continue;
      drawCard(ctx, t.card, t.x, t.y, t.w, t.h, t.a, {
        faceUp: !t.card.hidden,
        dimmed: mineNow && !pendingWild && !t.playable,
        outline: t.card.id === selectedId || t.card.id === drawnId ? '#56c2f0' : null,
      });
    }

    for (const f of flights) {
      if (f.t < 0) continue;
      const p = Math.min(1, f.t / f.dur);
      const e = 1 - Math.pow(1 - p, 3);
      const from = spot(f.from, f.card.id);
      const to = spot(f.to, f.card.id);
      const mix = (k) => from[k] + (to[k] - from[k]) * e;
      drawCard(ctx, f.card, mix('x'), mix('y') - Math.sin(e * Math.PI) * 24, mix('w'), mix('h'), mix('a'), { faceUp: f.faceUp });
    }

    const kind = myButton();
    if (kind) {
      button(L.call, kind === 'call' ? 'Letzte!' : 'Erwischt!', kind === 'call' ? '#c2392f' : '#b45a16');
      if (call && (kind === 'catch' || call.p === 0)) {
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(L.call.x + 12, L.call.y + L.call.h - 7, (L.call.w - 24) * Math.max(0, call.t / call.dur), 3);
      }
    }
    if (mineNow && drawnId !== null && !pendingWild) button(L.pass, 'Passen', '#2b3a55');

    for (let p = 0; p < 4; p++) {
      const tag = tags[p];
      if (!tag) continue;
      const plate = p === 0 ? null : L.seats[p].plate;
      const x = plate ? plate.x + plate.w / 2 : L.ring.cx;
      const y = plate ? plate.y + plate.h + 12 : L.meTagY;
      ctx.save();
      ctx.globalAlpha = Math.min(1, tag.life * 2);
      ctx.font = '800 13px system-ui, sans-serif';
      const tw = ctx.measureText(tag.text).width + 22;
      const tx = Math.max(6 + tw / 2, Math.min(W - 6 - tw / 2, x));
      ctx.fillStyle = '#0b0d11';
      ctx.beginPath();
      ctx.roundRect(tx - tw / 2, y - 13, tw, 26, 8);
      ctx.fill();
      ctx.strokeStyle = tag.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(tag.text, tx, y + 1, { size: 13, weight: 800 });
      ctx.restore();
    }

    if (pendingWild) drawChooser();
    if (phase === 'over') drawResult();
  }

  function drawChooser() {
    ctx.fillStyle = 'rgba(7,9,13,0.82)';
    ctx.fillRect(0, 0, L.W, L.H);
    const rects = wildRects();
    text('Wunschfarbe wählen', L.W / 2, rects[0].y - 26, { size: 18, weight: 700 });
    for (const r of rects) {
      if (r.color) button(r, COLOR_NAME_DE[r.color], COLOR_HEX[r.color]);
      else button(r, 'Abbrechen', '#2a2f39');
    }
  }

  function drawResult() {
    const { W, H } = L;
    ctx.fillStyle = 'rgba(7,9,13,0.82)';
    ctx.fillRect(0, 0, W, H);
    const cw = Math.min(360, W - 32);
    const ch = 286;
    const x = (W - cw) / 2;
    const y = (H - ch) / 2;
    drawBevelBlock(ctx, x, y, cw, ch, '#181b22', 14, 5);
    const won = !spectator && result.winner === 0;
    const label = (p) => (p === 0 && !spectator ? 'Du' : nameOf(p));
    const title = result.match
      ? won ? 'Match gewonnen' : `${label(result.winner)} gewinnt das Match`
      : won ? 'Runde gewonnen' : `${label(result.winner)} gewinnt die Runde`;
    text(title, W / 2, y + 34, { size: 20, weight: 700, max: cw - 24 });
    text(`+${result.points} Punkte für ${won ? 'dich' : label(result.winner)}`, W / 2, y + 62, {
      size: 14,
      color: won ? '#4fbf8e' : '#e5664e',
    });
    for (let p = 0; p < 4; p++) {
      const ry = y + 100 + p * 32;
      if (p === result.winner) {
        ctx.fillStyle = '#232936';
        ctx.beginPath();
        ctx.roundRect(x + 16, ry - 14, cw - 32, 28, 7);
        ctx.fill();
      }
      text(label(p), x + 28, ry, { size: 14, align: 'left', max: cw / 2 - 60 });
      text(`${hands[p].length} ${hands[p].length === 1 ? 'Karte' : 'Karten'}`, W / 2 + 10, ry, { size: 12, color: '#8b93a3' });
      text(`${scores[p]} P`, x + cw - 28, ry, { size: 14, weight: 700, align: 'right', mono: true });
    }
    text(`Wer zuerst ${TARGET_SCORE} Punkte hat, gewinnt`, W / 2, y + 236, { size: 12, color: '#8b93a3' });
    const action = result.match ? 'ein neues Match' : 'die nächste Runde';
    let next = isTouch() ? `Tippen für ${action}` : `Klick oder Leertaste für ${action}`;
    if (guest) next = `Der Host startet ${action}`;
    text(next, W / 2, y + 262, { size: 13, weight: 700, max: cw - 24 });
  }

  // ---------------------------------------------- Loop

  // Cosmetic time: runs for everyone
  function animate(dt) {
    ringPhase += dt * 0.7 * dir;
    if (phase === 'over') overAge += dt;
    for (let i = flights.length - 1; i >= 0; i--) {
      flights[i].t += dt;
      if (flights[i].t >= flights[i].dur) flights.splice(i, 1);
    }
    for (let p = 0; p < 4; p++) {
      if (tags[p] && (tags[p].life -= dt) <= 0) tags[p] = null;
    }
    if (guest) {
      // Only for the countdowns on screen; the host decides what happens
      if (call) call.t = Math.max(0, call.t - dt);
      if (phase === 'play') turnAge += dt;
    }
  }

  // Game time: only where the table lives
  function simulate(dt) {
    if (online) {
      for (let p = 1; p < 4; p++) {
        const s = seats[p];
        if (s.lost === null || (s.lost -= dt) > 0) continue;
        s.lost = null;
        s.away = true;
        say(p, 'Bot übernimmt', '#8b93a3');
        if (turn === p && phase === 'play') later(0.8, () => botTurn(p));
      }
      if (phase === 'play' && !isAuto(turn) && !call) {
        turnAge += dt;
        if (turnAge >= TURN_LIMIT) {
          turnAge = 0;
          if (turn === 0) pendingWild = null;
          say(turn, 'Zeit abgelaufen', '#8b93a3');
          botTurn(turn, true);
        }
      }
    }

    // Open call windows hold the bots back so the reaction time is fair
    const holding = call !== null;
    if (call && (call.t -= dt) <= 0) {
      const { p, bot } = call;
      call = null;
      dirty = true;
      // Bots at the table notice a missing call; a table of people has to catch it themselves
      if (!bot && seats.some((_, i) => i !== p && isAuto(i))) {
        penalty(p, 'Letzte vergessen! +2', (v) =>
          v === p ? 'Du hast „Letzte!“ nicht gerufen: 2 Strafkarten' : `${nameOf(p)} hat „Letzte!“ vergessen: 2 Strafkarten`,
        );
      }
    }
    if (holding && isAuto(turn)) return;

    for (const task of tasks.slice()) {
      if (!tasks.includes(task)) continue;
      task.t -= dt;
      if (task.t <= 0) {
        tasks.splice(tasks.indexOf(task), 1);
        task.fn();
      }
    }
  }

  function step() {
    const now = performance.now();
    // An online host must keep pace even when the browser throttles the tab
    const dt = lastTime ? Math.min(online ? 0.25 : 0.05, (now - lastTime) / 1000) : 0;
    lastTime = now;
    if (paused) return;
    animate(dt);
    if (guest) askForView();
    else {
      simulate(dt);
      flush();
    }
  }

  function loop() {
    step();
    draw(performance.now() / 1000);
    rafId = requestAnimationFrame(loop);
  }

  // Pick portrait or landscape; rebuilt on restart if the stage changed shape
  function buildStage() {
    const portrait = isPortrait(container);
    const W = portrait ? 390 : 820;
    const ratio = container.clientHeight / Math.max(1, container.clientWidth);
    const H = portrait ? Math.round(Math.max(600, Math.min(780, W * ratio))) : 540;
    if (L && L.W === W && L.H === H) return;
    removeStage();
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.webkitTapHighlightColor = 'transparent';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    L = portrait ? portraitLayout(W, H) : landscapeLayout(W, H);
  }

  function removeStage() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.remove();
    canvas = null;
  }

  buildStage();
  window.addEventListener('keydown', onKeyDown);
  if (guest) {
    unsubscribe.push(net.on('view', (view, from) => {
      if (from === hostId()) applyView(view);
    }));
  } else if (online) {
    unsubscribe.push(
      net.on('sync', (_, from) => {
        if (net.players().some((p) => p.id === from)) sendView(from);
      }),
      net.on('act', (intent, from) => {
        const seat = seatOf(from);
        if (seat < 1 || typeof intent?.type !== 'string') return;
        const isMove = ['play', 'draw', 'pass'].includes(intent.type);
        if (!isMove || intent.n === turnNo) applyIntent(seat, intent);
        dirty = true; // a rejected move gets the current table back
        flush();
      }),
      net.onPlayers(playersChanged),
    );
    if (restore()) playersChanged(net.players());
    else startRound(true);
    flush();
    stopTicker = startTicker(step);
  } else {
    startRound(true);
  }
  if (guest) askForView();
  rafId = requestAnimationFrame(loop);

  return {
    restart() {
      if (guest) return;
      buildStage();
      startRound(true);
      flush();
    },
    setPaused(v) {
      if (!online) paused = Boolean(v);
    },
    destroy() {
      cancelAnimationFrame(rafId);
      stopTicker?.();
      tasks = [];
      for (const off of unsubscribe) off();
      unsubscribe = [];
      if (online && !guest) {
        try {
          sessionStorage.removeItem(storeKey);
        } catch {
          // nothing stored
        }
      }
      window.removeEventListener('keydown', onKeyDown);
      removeStage();
    },
  };
}
