// Three kinds of bots. They only use their own hand and what everybody at the table can see.
import { canChallenge, canPlay, COLORS, needsColor, nextOf, points } from './rules.js';

export const BOT = {
  leicht: { forget: 0.45, spot: 0.15, jump: 0.15, think: 1.25 },
  mittel: { forget: 0.18, spot: 0.5, jump: 0.6, think: 1 },
  schwer: { forget: 0.03, spot: 0.92, jump: 1, think: 0.85 },
};

const count = (hand, c) => hand.reduce((n, x) => n + (x.c === c ? 1 : 0), 0);
const pick = (list, r) => list[Math.floor(r() * list.length)];

function bestColor(s, p, hand, level, r) {
  if (level === 'leicht') { const own = COLORS.filter((c) => count(hand, c)); return pick(own.length ? own : COLORS, r); }
  const next = nextOf(s, p);
  const worth = (c) => {
    let v = count(hand, c) * 10 + hand.reduce((n, x) => n + (x.c === c ? points(x) * 0.12 : 0), 0) + r();
    if (level === 'schwer') {
      if (s.voids[next].includes(c)) v += s.hands[next].length < 4 ? 14 : 6;
      for (let q = 0; q < s.n; q++) if (q !== p && s.hands[q].length <= 2 && s.voids[q].includes(c)) v += 7;
    }
    return v;
  };
  return COLORS.reduce((a, c) => (worth(c) > worth(a) ? c : a));
}

function bestTarget(s, p, card) {
  const rivals = [...Array(s.n).keys()].filter((q) => q !== p);
  return rivals.reduce((a, q) => (s.hands[q].length < s.hands[a].length ? q : a));
}

/** The action a bot takes when it is its turn: { a: 'play' | 'draw' | 'pass' | 'challenge', … } */
export function decide(s, p, level, r = Math.random) {
  const hand = s.hands[p];
  const legal = hand.filter((c) => canPlay(s, p, c));
  const next = nextOf(s, p), after = nextOf(s, p, 2);

  if (canChallenge(s, p)) {
    if (level === 'leicht') { if (r() < 0.2) return { a: 'challenge' }; } else {
      // The more cards, the likelier the colour was there after all.
      const held = s.hands[s.pending.by].length;
      const chance = 1 - 0.8 ** held;
      if (!legal.length && r() < (level === 'schwer' ? (chance > 0.72 ? 0.85 : 0.05) : chance * 0.4)) return { a: 'challenge' };
    }
  }
  if (!legal.length) return { a: s.phase === 'drawn' ? 'pass' : 'draw' };

  const finishPlay = (card) => {
    const rest = hand.filter((c) => c !== card);
    let color = needsColor(card) ? bestColor(s, p, rest, level, r) : undefined;
    if (card.v === 'gust') color = COLORS.reduce((a, c) => (count(rest, c) > count(rest, a) ? c : a));
    return { a: 'play', id: card.id, color, target: level === 'leicht' ? pick([...Array(s.n).keys()].filter((q) => q !== p), r) : bestTarget(s, p, card) };
  };
  if (level === 'leicht') return finishPlay(pick(legal, r));

  const danger = s.hands[next].length <= 2;
  const least = Math.min(...s.hands.filter((_, q) => q !== p).map((h) => h.length));
  const value = (card) => {
    const rest = hand.filter((c) => c !== card);
    if (!rest.length) return 1e4;
    let v = r() * 3;
    const hit = card.v === '+2' || card.v === '+4' || card.v === 'skip' || (card.v === 'rev' && s.n === 2);
    if (card.c === 'w') v += danger ? 40 : -30;
    else v += 25 + count(rest, card.c) * 5 + points(card) * 0.5;
    if (hit && danger) v += 75;
    if (s.pending) v += 30;
    if (level === 'mittel') return v;

    // schwer
    if (card.v === 'rev' && s.n > 2) v += s.hands[nextOf(s, p, -1)].length > s.hands[next].length ? 25 : -20;
    if (hit && s.n > 2 && !danger && s.hands[after].length <= 2) v -= 35; // would hand the turn to someone nearly done
    if (card.c === 'w') {
      v += least <= 3 ? 25 : 0;
      if (rest.length <= 2) v += 20; // two wild cards are a sure finish
      if (card.v === 'gust') v += Math.max(...COLORS.map((c) => count(rest, c))) * 14;
      if (card.v === 'whirl') v += (rest.length - least) * 16 - 20;
      if (card.v === 'flash') v += least <= 3 ? 45 : 10;
      if (card.v === '+4' && s.rules.challenge && hand.some((c) => c.c === s.color)) v -= 45;
    } else {
      if (s.voids[next].includes(card.c)) v += 16;
      // stay able to answer: does the rest still serve this colour?
      if (!rest.some((c) => c.c === card.c || c.c === 'w')) v -= 14;
      if (rest.length === 1 && canFollow(rest[0], card)) v += 60;
    }
    if (s.rules.sevenZero && card.v === '7') v += (rest.length - least) * 22 - 10;
    if (s.rules.sevenZero && card.v === '0') v += (rest.length - s.hands[nextOf(s, p, -1)].length) * 18 - 8;
    return v;
  };
  let best = legal[0], bv = -Infinity;
  for (const c of legal) { const v = value(c); if (v > bv) { bv = v; best = c; } }
  // Better keep a costly wild card and draw? Only while nobody is close to the end.
  if (level === 'schwer' && s.phase === 'play' && !s.pending && !s.rules.until && best.c === 'w' && least > 4 && hand.length < 7 && r() < 0.35) return { a: 'draw' };
  return finishPlay(best);
}
const canFollow = (card, last) => card.c === 'w' || card.c === last.c || card.v === last.v;
