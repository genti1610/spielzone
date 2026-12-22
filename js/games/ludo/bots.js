// Three bots that really play differently:
//   leicht  moves whatever comes to hand and often overlooks captures
//   mittel  takes the obvious (capture, goal, leave the house, run with the leader), blind to danger, slips at times
//   schwer  weighs every position: danger behind it, prey ahead of it, who is winning
import { HOUSE, applyMove, boardOf, cellOf, cloneState, distinctMoves, isGoal } from './rules.js';

const sample = (list, random) => list[Math.floor(random() * list.length)];

function best(moves, value) {
  let top = moves[0];
  let topValue = -Infinity;
  for (const m of moves) {
    const v = value(m);
    if (v > topValue) [top, topValue] = [m, v];
  }
  return top;
}

function easy(state, moves, random) {
  if (random() < 0.7) return sample(moves, random);
  return best(moves, (m) => (m.captures.length ? 30 : 0) + (m.from === HOUSE ? 20 : 0) + random() * 25);
}

function medium(state, moves, random) {
  if (random() < 0.18) return sample(moves, random); // now and then not paying attention
  const board = boardOf(state);
  return best(moves, (m) => {
    let v = m.to * 0.5 + random();
    if (m.captures.length) v += 100;
    if (isGoal(board, m.to) && !isGoal(board, m.from)) v += 70;
    if (m.from === HOUSE) v += 60;
    if (isGoal(board, m.from)) v -= 40;
    return v;
  });
}

/** Chance that a piece on `cell` is captured before its owner moves again. */
function danger(state, seat, cell) {
  const { rules } = state;
  const board = boardOf(state);
  if (rules.safe && board.safe.has(cell)) return 0;
  if (rules.stack === 'block') {
    const friends = state.tokens[seat].filter((p) => p >= 0 && p < board.lane && cellOf(board, seat, p) === cell);
    if (friends.length > 1) return 0;
  }
  let survive = 1;
  for (let opp = 0; opp < 4; opp++) {
    if (opp === seat || !state.active[opp] || state.places.includes(opp)) continue;
    const eyes = new Set();
    let later = 0;
    for (const pos of state.tokens[opp]) {
      if (pos === HOUSE) {
        if (cellOf(board, opp, 0) === cell) eyes.add(6);
        continue;
      }
      if (pos >= board.lane) continue;
      const gap = (cell - cellOf(board, opp, pos) + board.track.length) % board.track.length;
      if (!gap || pos + gap >= board.lane) continue;
      if (gap <= 6) eyes.add(gap);
      else if (gap <= 12 && rules.sixAgain) later++;
    }
    const tries = eyes.has(6) && state.tokens[opp].every((p) => p === HOUSE) && rules.threeTries ? 3 : 1;
    survive *= (1 - eyes.size / 6) ** tries * (1 - Math.min(later, 3) / 36);
  }
  return 1 - survive;
}

function worth(board, pos) {
  if (pos === HOUSE) return 0;
  if (isGoal(board, pos)) return board.lane + 34;
  if (pos >= board.lane) return board.lane + 24;
  return 21 + pos;
}

function hard(state, moves, random) {
  const board = boardOf(state);
  const seat = state.turn;
  const { rules } = state;
  return best(moves, (m) => {
    const after = cloneState(state);
    const event = applyMove(after, m.token);
    let v = random() * 0.01;
    if (event.place) return 1000;
    if (event.again) v += 7;
    after.tokens[seat].forEach((pos) => {
      v += worth(board, pos);
      if (pos < 0 || pos >= board.lane) return;
      const cell = cellOf(board, seat, pos);
      // After an extra throw there is a chance to run away first.
      v -= danger(after, seat, cell) * worth(board, pos) * (event.again ? 0.9 : 1);
      if (pos === 0 && rules.stack === 'no' && after.tokens[seat].includes(HOUSE)) v -= 4;
      // Prey within reach.
      for (let opp = 0; opp < 4; opp++) {
        if (opp === seat) continue;
        for (const p of after.tokens[opp]) {
          if (p < 0 || p >= board.lane) continue;
          const c = cellOf(board, opp, p);
          if (rules.safe && board.safe.has(c)) continue;
          const gap = (c - cell + board.track.length) % board.track.length;
          if (gap >= 1 && gap <= 6 && pos + gap < board.lane) v += (4 + p * 0.16);
        }
      }
    });
    // Hurt whoever is ahead a little more.
    const lead = after.tokens.map((own, s) => (s === seat ? -1 : own.reduce((sum, p) => sum + worth(board, p), 0)));
    const top = Math.max(...lead);
    lead.forEach((sum, s) => { if (s !== seat && after.active[s]) v -= sum * (sum === top ? 0.75 : 0.55); });
    return v;
  });
}

/** Index of the piece the bot moves. */
export function chooseMove(state, level, random = Math.random) {
  const moves = distinctMoves(state.moves);
  if (moves.length === 1) return moves[0].token;
  const pick = { leicht: easy, mittel: medium, schwer: hard }[level] ?? medium;
  return pick(state, moves, random).token;
}
