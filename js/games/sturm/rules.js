// Rules of the card table, without display or timing. Every action changes the state and returns events to show.
export const COLORS = ['r', 'b', 'g', 'y'];
export const COLOR_NAME = { r: 'Rot', b: 'Blau', g: 'Grün', y: 'Gelb' };
export const VALUE_NAME = { skip: 'Aussetzen', rev: 'Richtungswechsel', '+2': '+2', wild: 'Farbwahl', '+4': '+4', gust: 'Böe', whirl: 'Wirbel', flash: 'Blitz' };
export const cardName = (c) => (c.c === 'w' ? VALUE_NAME[c.v] : `${COLOR_NAME[c.c]} ${VALUE_NAME[c.v] ?? c.v}`);

export const DEFAULT_RULES = {
  cards: 7, // dealt to everyone
  goal: 0, // points for the match, 0 = one round
  stack: 'aus', // 'aus' | 'gleich' | 'alle'
  until: false, // draw until a card fits
  jump: false, // throw in an identical card out of turn
  sevenZero: false,
  challenge: false, // a +4 may be doubted
  storm: false, // Böe, Wirbel, Blitz
};
export const TEMPLATES = {
  klassisch: { ...DEFAULT_RULES },
  haus: { ...DEFAULT_RULES, stack: 'alle', until: true, jump: true, sevenZero: true, challenge: true },
  sturm: { ...DEFAULT_RULES, stack: 'gleich', storm: true, sevenZero: true },
};
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
export function cleanRules(r = {}) {
  const d = DEFAULT_RULES;
  return {
    cards: oneOf(r.cards, [5, 7, 10], d.cards), goal: oneOf(r.goal, [0, 200, 500], d.goal), stack: oneOf(r.stack, ['aus', 'gleich', 'alle'], d.stack),
    until: r.until === true, jump: r.jump === true, sevenZero: r.sevenZero === true, challenge: r.challenge === true, storm: r.storm === true,
  };
}
export const templateOf = (r) => Object.keys(TEMPLATES).find((t) => Object.keys(DEFAULT_RULES).every((k) => k === 'goal' || k === 'cards' || TEMPLATES[t][k] === r[k])) ?? null;

export const points = (card) => (card.c === 'w' ? (['gust', 'whirl', 'flash'].includes(card.v) ? 40 : 50) : /^\d$/.test(card.v) ? Number(card.v) : 20);
export const needsColor = (card) => card.c === 'w' && card.v !== 'flash';
export const needsTarget = (s, card) => s.n > 2 && ((s.rules.sevenZero && card.v === '7') || card.v === 'flash');

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function buildDeck(rules) {
  const deck = [];
  const add = (c, v, times = 1) => { for (let i = 0; i < times; i++) deck.push({ id: deck.length + 1, c, v }); };
  for (const c of COLORS) {
    add(c, '0');
    for (let i = 1; i <= 9; i++) add(c, String(i), 2);
    for (const v of ['skip', 'rev', '+2']) add(c, v, 2);
  }
  add('w', 'wild', 4);
  add('w', '+4', 4);
  if (rules.storm) for (const v of ['gust', 'whirl', 'flash']) add('w', v, 2);
  return deck;
}

export function createMatch(n, rules, random = Math.random) {
  return { n, rules: cleanRules(rules), scores: Array(n).fill(0), round: 0, random, result: null, hands: Array.from({ length: n }, () => []), phase: 'over', turnNo: 0 };
}

export function startRound(s) {
  if (s.result?.match) s.scores.fill(0);
  s.round = s.result?.match ? 1 : s.round + 1;
  const deck = shuffle(buildDeck(s.rules), s.random);
  s.hands = Array.from({ length: s.n }, () => deck.splice(0, s.rules.cards));
  const i = deck.findIndex((c) => /^\d$/.test(c.v) && !(s.rules.sevenZero && (c.v === '7' || c.v === '0')));
  const first = deck.splice(i, 1)[0];
  Object.assign(s, {
    deck, discard: [first], color: first.c, value: first.v, dir: 1, turn: (s.round - 1) % s.n, turnNo: s.turnNo + 1,
    phase: 'play', drawn: null, pending: null, armed: [], call: null, result: null, idle: 0,
    voids: Array.from({ length: s.n }, () => []), // colours someone recently could not serve (public knowledge)
  });
  return [{ t: 'deal', first, starter: s.turn }];
}

export const nextOf = (s, from, steps = 1) => (((from + s.dir * steps) % s.n) + s.n) % s.n;
const top = (s) => s.discard[s.discard.length - 1];

export function canPlay(s, p, card) {
  if (s.phase === 'over') return false;
  if (s.turn !== p) {
    const t = top(s);
    return s.rules.jump && s.phase === 'play' && !s.pending && card.c !== 'w' && card.c === t.c && card.v === t.v;
  }
  if (s.phase === 'drawn' && card.id !== s.drawn) return false;
  if (s.pending) {
    if (s.rules.stack === 'aus') return false;
    if (s.rules.stack === 'gleich') return card.v === s.pending.kind;
    return card.v === '+4' || (card.v === '+2' && (s.value === '+2' || card.c === s.color));
  }
  if (card.c === 'w') return card.v !== '+4' || s.rules.challenge || !s.hands[p].some((c) => c.c === s.color);
  return card.c === s.color || card.v === s.value;
}
export const playable = (s, p) => s.hands[p].filter((c) => canPlay(s, p, c));
export const canCall = (s, p) => s.phase !== 'over' && (s.call?.p === p || (s.turn === p && s.hands[p].length === 2 && !s.armed.includes(p) && playable(s, p).length > 0));
export const canCatch = (s, p) => Boolean(s.call) && s.call.p !== p && s.phase !== 'over';
export const canChallenge = (s, p) => s.phase === 'play' && s.turn === p && Boolean(s.pending) && s.rules.challenge && s.value === '+4';

function take(s, p, count, why, ev) {
  const cards = [];
  for (let i = 0; i < count; i++) {
    if (!s.deck.length) {
      if (s.discard.length < 2) break;
      const last = s.discard.pop();
      s.deck = shuffle(s.discard, s.random);
      s.discard = [last];
      ev.push({ t: 'reshuffle' });
    }
    cards.push(s.deck.pop());
  }
  s.hands[p].push(...cards);
  if (cards.length) ev.push({ t: 'draw', p, cards, why });
  return cards;
}

function goTo(s, p, ev) {
  s.turn = p;
  s.turnNo++;
  s.phase = 'play';
  s.drawn = null;
  ev.push({ t: 'turn', p });
}

function finish(s, winner, ev) {
  const gained = s.hands.reduce((n, h, p) => (p === winner ? n : n + h.reduce((m, c) => m + points(c), 0)), 0);
  s.scores[winner] += gained;
  s.phase = 'over';
  s.pending = s.call = s.drawn = null;
  s.turnNo++;
  s.result = { winner, points: gained, match: !s.rules.goal || s.scores[winner] >= s.rules.goal };
  ev.push({ t: 'round', ...s.result });
}

export function play(s, p, id, { color, target } = {}) {
  const hand = s.hands[p];
  const card = hand?.find((c) => c.id === id);
  if (!card || !canPlay(s, p, card)) return null;
  if (needsColor(card) && !COLORS.includes(color)) return null;
  const rivals = [...Array(s.n).keys()].filter((q) => q !== p);
  const wantsTarget = (s.rules.sevenZero && card.v === '7') || card.v === 'flash';
  if (wantsTarget && s.n === 2) target = rivals[0];
  if (wantsTarget && !rivals.includes(target)) return null;

  const ev = [];
  const jumped = s.turn !== p;
  if (s.call && s.call.p !== p) s.call = null;
  const hadColor = hand.some((c) => c.c === s.color);
  hand.splice(hand.indexOf(card), 1);
  s.voids[p] = [];
  const extra = card.v === 'gust' ? hand.filter((c) => c.c === color) : [];
  for (const c of extra) hand.splice(hand.indexOf(c), 1);
  s.discard.push(...extra, card);
  s.color = card.c === 'w' ? (needsColor(card) ? color : s.color) : card.c;
  s.value = card.v;
  s.turn = p;
  s.idle = 0;
  ev.push({ t: 'play', p, card, extra, color: s.color, wish: needsColor(card), jumped });

  let steps = 1;
  let taken = null;
  if (card.v === 'rev') {
    s.dir = -s.dir;
    ev.push({ t: 'reverse', dir: s.dir });
    if (s.n === 2) steps = 2;
  } else if (card.v === 'skip') {
    ev.push({ t: 'skip', p: nextOf(s, p) });
    steps = 2;
  } else if (card.v === '+2' || card.v === '+4') {
    const n = (s.pending?.n ?? 0) + Number(card.v[1]);
    if (!hand.length || (s.rules.stack === 'aus' && !(card.v === '+4' && s.rules.challenge))) {
      s.pending = null;
      taken = nextOf(s, p);
      take(s, taken, n, 'straf', ev);
      steps = 2;
    } else s.pending = { n, kind: card.v, by: p, hadColor };
  }
  if (!hand.length) {
    finish(s, p, ev);
    return ev;
  }
  if (s.rules.sevenZero && card.v === '7') {
    [s.hands[p], s.hands[target]] = [s.hands[target], s.hands[p]];
    [s.voids[p], s.voids[target]] = [[], []];
    ev.push({ t: 'swap', a: p, b: target });
  } else if (s.rules.sevenZero && card.v === '0') {
    const old = s.hands.slice();
    for (let q = 0; q < s.n; q++) s.hands[nextOf(s, q)] = old[q];
    s.voids = s.voids.map(() => []);
    ev.push({ t: 'rotate', dir: s.dir });
  } else if (card.v === 'whirl') {
    const all = shuffle(s.hands.flat(), s.random);
    s.hands = s.hands.map(() => []);
    for (let i = 0, q = nextOf(s, p); i < all.length; i++, q = nextOf(s, q)) s.hands[q].push(all[i]);
    s.voids = s.voids.map(() => []);
    ev.push({ t: 'whirl' });
  } else if (card.v === 'flash') {
    ev.push({ t: 'flash', p: target });
    take(s, target, 3, 'straf', ev);
  } else if (hand.length === 1) {
    if (s.armed.includes(p)) ev.push({ t: 'call', p });
    else s.call = { p };
  }
  s.armed = s.armed.filter((q) => q !== p);
  goTo(s, nextOf(s, p, steps), ev);
  return ev;
}

export function draw(s, p) {
  if (s.turn !== p || s.phase !== 'play') return null;
  const ev = [];
  if (s.call && s.call.p !== p) s.call = null;
  s.armed = s.armed.filter((q) => q !== p);
  if (s.pending) {
    const { n } = s.pending;
    s.pending = null;
    take(s, p, n, 'straf', ev);
    ev.push({ t: 'skip', p });
    goTo(s, nextOf(s, p), ev);
    return ev;
  }
  if (!s.hands[p].some((c) => c.c === s.color) && !s.voids[p].includes(s.color)) s.voids[p].push(s.color);
  for (;;) {
    const [card] = take(s, p, 1, 'zug', ev);
    if (!card) {
      s.idle++;
      ev.push({ t: 'pass', p });
      if (s.idle >= s.n) { // nobody can draw or play: the lightest hand wins
        const sums = s.hands.map((h) => h.reduce((n, c) => n + points(c), 0));
        finish(s, sums.indexOf(Math.min(...sums)), ev);
      } else goTo(s, nextOf(s, p), ev);
      return ev;
    }
    s.idle = 0;
    s.phase = 'drawn';
    s.drawn = card.id;
    if (canPlay(s, p, card)) return ev;
    s.phase = 'play';
    s.drawn = null;
    if (!s.rules.until) {
      ev.push({ t: 'pass', p });
      goTo(s, nextOf(s, p), ev);
      return ev;
    }
  }
}

export function pass(s, p) {
  if (s.turn !== p || s.phase !== 'drawn') return null;
  const ev = [{ t: 'pass', p }];
  goTo(s, nextOf(s, p), ev);
  return ev;
}

/** The next player doubts that the +4 was honest. */
export function challenge(s, p) {
  if (!canChallenge(s, p)) return null;
  const { n, by, hadColor } = s.pending;
  const ev = [{ t: 'challenge', p, by, right: hadColor }];
  if (s.call && s.call.p !== p) s.call = null;
  s.pending = null;
  if (hadColor) {
    take(s, by, n, 'straf', ev);
    goTo(s, p, ev);
  } else {
    take(s, p, n + 2, 'straf', ev);
    goTo(s, nextOf(s, p), ev);
  }
  return ev;
}

export function callLast(s, p) {
  if (!canCall(s, p)) return null;
  if (s.call?.p === p) {
    s.call = null;
    return [{ t: 'call', p }];
  }
  s.armed.push(p);
  return [{ t: 'armed', p }];
}

export function catchLast(s, p) {
  if (!canCatch(s, p)) return null;
  const q = s.call.p;
  s.call = null;
  const ev = [{ t: 'caught', p: q, by: p }];
  take(s, q, 2, 'straf', ev);
  return ev;
}

/** What seat p (or a spectator, p = -1) may know. */
export function viewOf(s, p) {
  return {
    n: s.n, rules: s.rules, me: p, hand: p >= 0 ? s.hands[p] : [], counts: s.hands.map((h) => h.length), deck: s.deck?.length ?? 0, discard: s.discard?.slice(-6) ?? [],
    color: s.color, value: s.value, dir: s.dir, turn: s.turn, turnNo: s.turnNo, phase: s.phase, drawn: s.turn === p ? s.drawn : null,
    pending: s.pending && { n: s.pending.n, kind: s.pending.kind, by: s.pending.by }, armed: s.armed?.includes(p) ?? false, call: s.call, scores: s.scores, round: s.round, result: s.result,
    open: s.phase === 'over' ? s.hands : null,
  };
}
/** Events as seat p may see them: cards other people draw stay hidden. */
export const eventsFor = (events, p) => events.map((e) => (e.t === 'draw' && e.p !== p ? { ...e, cards: e.cards.map(() => null) } : e));

/** Enough of a table for canPlay & co. on a guest's device. */
export function tableOf(view) {
  return {
    ...view, armed: view.armed ? [view.me] : [], random: Math.random,
    hands: view.counts.map((n, p) => (p === view.me ? view.hand : Array(n).fill({ id: 0, c: '', v: '' }))),
  };
}
