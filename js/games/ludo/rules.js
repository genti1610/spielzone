// Ludo rules: pure functions on a JSON state. No DOM, no randomness (the caller rolls the die).
//
// Positions are counted per seat: -1 = house, 0 = own start field, 0..lane-1 = shared track,
// lane..end = own goal lane. Seats 0..3 sit clockwise; two players sit on 0 and 2.

export const HOUSE = -1;

function quarterTurns(size, cells) {
  const out = [cells];
  for (let i = 1; i < 4; i++) out.push(out[i - 1].map(([c, r]) => [size - 1 - r, c]));
  return out;
}

function makeBoard({ id, size, quarter, laneCells, end, star, slots }) {
  const track = quarterTurns(size, quarter).flat();
  const step = quarter.length;
  const starts = [0, 1, 2, 3].map((s) => s * step);
  return {
    id, size, track, starts, slots, end,
    lane: end - laneCells.length - (slots ? 0 : 1) + 1, // first position off the shared track
    lanes: quarterTurns(size, laneCells), // [column, row] per seat
    safe: new Set(starts.flatMap((s) => (star === null ? [s] : [s, s + star]))),
  };
}

export const BOARDS = {
  // 40 fields, four goal fields that hold one piece each.
  kreuz: makeBoard({
    id: 'kreuz', size: 11, slots: true, end: 43, star: null,
    quarter: [[4, 10], [4, 9], [4, 8], [4, 7], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 5]],
    laneCells: [[5, 9], [5, 8], [5, 7], [5, 6]],
  }),
  // 52 fields, five lane fields, one shared home in the middle.
  ludo: makeBoard({
    id: 'ludo', size: 15, slots: false, end: 56, star: 8,
    quarter: [[6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6]],
    laneCells: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  }),
};

export const TEMPLATES = {
  klassisch: {
    board: 'kreuz', figures: 4, threeTries: true, sixAgain: true, tripleSix: false, captureAgain: false,
    goalAgain: false, mustLeave: true, forceCapture: false, safe: false, exact: true, stack: 'no',
  },
  international: {
    board: 'ludo', figures: 4, threeTries: true, sixAgain: true, tripleSix: true, captureAgain: true,
    goalAgain: true, mustLeave: false, forceCapture: false, safe: true, exact: true, stack: 'block',
  },
};

/** Fills gaps and drops nonsense (stored settings, network). */
export function cleanRules(input) {
  const base = TEMPLATES.klassisch;
  const out = {};
  for (const [key, value] of Object.entries(base)) {
    out[key] = typeof input?.[key] === typeof value ? input[key] : value;
  }
  if (!BOARDS[out.board]) out.board = base.board;
  if (out.figures !== 2) out.figures = 4;
  if (!['no', 'yes', 'block'].includes(out.stack)) out.stack = base.stack;
  return out;
}

/** Name of the template these rules equal, or null. The number of figures does not matter. */
export function templateOf(rules) {
  return Object.keys(TEMPLATES).find((name) =>
    Object.entries(TEMPLATES[name]).every(([key, value]) => key === 'figures' || rules[key] === value)) ?? null;
}

export function createGame({ active, rules, first = 0 }) {
  const clean = cleanRules(rules);
  const state = {
    rules: clean,
    active: [0, 1, 2, 3].map((s) => Boolean(active[s])),
    tokens: [0, 1, 2, 3].map((s) => (active[s] ? Array(clean.figures).fill(HOUSE) : [])),
    turn: first,
    phase: 'roll', // roll | pick | over
    dice: 0,
    tries: 0, // throws already used of the current grant
    sixes: 0, // sixes in a row this turn
    moves: [], // legal moves while phase is 'pick'
    places: [], // seats in finishing order
    captures: [0, 0, 0, 0],
    seq: 0, // counts every action
  };
  if (!state.active[first]) state.turn = nextSeat(state, first);
  return state;
}

export const boardOf = (state) => BOARDS[state.rules.board];
export const isGoal = (board, pos) => (board.slots ? pos >= board.lane : pos === board.end);
export const cellOf = (board, seat, pos) => (board.starts[seat] + pos) % board.track.length;

/** In the goal with nothing left to do: at the end, or closed up behind others that are. */
export function isSettled(board, own, pos) {
  if (!isGoal(board, pos)) return false;
  for (let p = pos + 1; p <= board.end; p++) if (!own.includes(p)) return false;
  return true;
}

/** How many throws the seat on turn has: three while every piece is at home or settled. */
export function maxTries(state, seat = state.turn) {
  const board = boardOf(state);
  const own = state.tokens[seat];
  const idle = own.every((pos) => pos === HOUSE || isSettled(board, own, pos));
  return state.rules.threeTries && idle ? 3 : 1;
}

function occupants(state, cell) {
  const board = boardOf(state);
  const out = [];
  state.tokens.forEach((own, seat) => own.forEach((pos, token) => {
    if (pos >= 0 && pos < board.lane && cellOf(board, seat, pos) === cell) out.push({ seat, token, from: pos });
  }));
  return out;
}

function isBlocked(state, seat, pos) {
  const board = boardOf(state);
  if (state.rules.stack !== 'block' || pos >= board.lane) return false;
  const count = [0, 0, 0, 0];
  for (const o of occupants(state, cellOf(board, seat, pos))) if (o.seat !== seat) count[o.seat]++;
  return count.some((n) => n >= 2);
}

/** Where one piece would go: { token, from, to, captures } or { token, why }. */
function tryMove(state, seat, token, dice) {
  const board = boardOf(state);
  const { rules } = state;
  const own = state.tokens[seat];
  const from = own[token];
  const no = (why) => ({ token, from, why });
  let to;
  if (from === HOUSE) {
    if (dice !== 6) return no('six');
    to = 0;
    if (isBlocked(state, seat, 0)) return no('block');
  } else {
    if (isSettled(board, own, from)) return no('done');
    to = from + dice;
    if (to > board.end) {
      if (rules.exact) return no('over');
      to = board.end;
      while (board.slots && to > from && own.includes(to)) to--;
      if (to <= from || to < board.lane) return no('over');
    }
    for (let p = from + 1; p <= to; p++) if (isBlocked(state, seat, p)) return no('block');
  }
  const shared = !board.slots && to === board.end;
  const single = (board.slots && to >= board.lane) || rules.stack === 'no';
  if (!shared && single && own.includes(to)) return no('own');

  let captures = [];
  if (to < board.lane) {
    const cell = cellOf(board, seat, to);
    if (!(rules.safe && board.safe.has(cell))) captures = occupants(state, cell).filter((o) => o.seat !== seat);
  }
  return { token, from, to, captures };
}

/** All options for a throw: legal moves, and for every other piece the reason it must stay. */
export function options(state, dice, seat = state.turn) {
  const { rules } = state;
  const own = state.tokens[seat];
  const all = own.map((_, token) => tryMove(state, seat, token, dice));
  let moves = all.filter((m) => !m.why);
  const stuck = all.filter((m) => m.why);
  const keep = (test, why) => {
    for (const m of moves) if (!test(m)) stuck.push({ token: m.token, from: m.from, why });
    moves = moves.filter(test);
  };
  if (rules.mustLeave && own.includes(HOUSE)) {
    const onStart = moves.some((m) => m.from === 0);
    if (moves.some((m) => m.from === HOUSE)) keep((m) => m.from === HOUSE, 'leave');
    else if (onStart && rules.stack === 'no') keep((m) => m.from === 0, 'clear');
  }
  if (rules.forceCapture && moves.some((m) => m.captures.length)) keep((m) => m.captures.length > 0, 'capture');
  return { moves, stuck };
}

function nextSeat(state, seat) {
  for (let i = 1; i <= 4; i++) {
    const s = (seat + i) % 4;
    if (state.active[s] && !state.places.includes(s)) return s;
  }
  return seat;
}

function passTurn(state) {
  state.turn = nextSeat(state, state.turn);
  state.sixes = 0;
  grant(state);
}

function grant(state) {
  state.phase = 'roll';
  state.tries = 0;
  state.moves = [];
}

/**
 * Applies a throw. Changes `state` and returns what happened:
 * { type:'roll', seat, value, attempt, of, outcome, stuck, triesLeft }
 * outcome: 'pick' (state.moves is set) | 'again' (nothing possible but a six) | 'retry' | 'pass' | 'triple'
 */
export function applyRoll(state, value) {
  if (state.phase !== 'roll') throw new Error('not in roll phase');
  const seat = state.turn;
  const of = maxTries(state);
  state.seq++;
  state.dice = value;
  state.tries++;
  state.sixes = value === 6 ? state.sixes + 1 : 0;
  const event = { type: 'roll', seat, value, attempt: state.tries, of, outcome: '', stuck: [], triesLeft: 0 };

  if (state.rules.sixAgain && state.rules.tripleSix && state.sixes >= 3) {
    event.outcome = 'triple';
    passTurn(state);
    return event;
  }
  const { moves, stuck } = options(state, value);
  event.stuck = stuck;
  if (moves.length) {
    event.outcome = 'pick';
    state.moves = moves;
    state.phase = 'pick';
  } else if (value === 6 && state.rules.sixAgain) {
    event.outcome = 'again';
    state.tries--; // an unusable six does not cost a try
  } else if (state.tries < of) {
    event.outcome = 'retry';
    event.triesLeft = of - state.tries;
  } else {
    event.outcome = 'pass';
    passTurn(state);
  }
  return event;
}

/**
 * Moves one piece. Returns
 * { type:'move', seat, token, from, to, path, captures, goal, place, last, again }
 * again: null | 'six' | 'capture' | 'goal';  place: 1..4 when this seat has just finished
 */
export function applyMove(state, token) {
  const move = state.phase === 'pick' && state.moves.find((m) => m.token === token);
  if (!move) throw new Error('illegal move');
  const { rules } = state;
  const board = boardOf(state);
  const seat = state.turn;
  const own = state.tokens[seat];
  const { from, to, captures } = move;
  state.seq++;
  own[token] = to;
  for (const c of captures) state.tokens[c.seat][c.token] = HOUSE;
  state.captures[seat] += captures.length;

  const path = from === HOUSE ? [0] : Array.from({ length: to - from }, (_, i) => from + 1 + i);
  const goal = isGoal(board, to) && !isGoal(board, from);
  let again = null;
  if (rules.sixAgain && state.dice === 6) again = 'six';
  else if (rules.captureAgain && captures.length) again = 'capture';
  else if (rules.goalAgain && goal) again = 'goal';

  const event = { type: 'move', seat, token, from, to, path, captures, goal, place: 0, last: -1, again };
  if (own.every((pos) => isGoal(board, pos))) {
    state.places.push(seat);
    event.place = state.places.length;
    event.again = null;
    const left = [0, 1, 2, 3].filter((s) => state.active[s] && !state.places.includes(s));
    if (left.length <= 1) {
      state.places.push(...left);
      event.last = left[0] ?? -1;
      state.phase = 'over';
      state.moves = [];
      return event;
    }
  }
  if (event.again) grant(state);
  else passTurn(state);
  return event;
}

/** Gives the turn away (missing player). */
export function applySkip(state) {
  const seat = state.turn;
  state.seq++;
  passTurn(state);
  return { type: 'skip', seat };
}

/** Pieces on the same field are one and the same choice. */
export function distinctMoves(moves) {
  return moves.filter((m, i) => moves.findIndex((n) => n.from === m.from) === i);
}

export const cloneState = (state) => ({
  ...state,
  tokens: state.tokens.map((t) => [...t]),
  moves: state.moves.slice(),
  places: state.places.slice(),
  captures: state.captures.slice(),
});
