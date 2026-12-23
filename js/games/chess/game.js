// One game of chess: positions, moves, notation, result. Used by every mode.
import {
  applyMoveRaw, createInitialState, findUci, formatSAN, generateLegalMoves, getGameStatus, isInsufficientMaterial, parseFen, toFen, uciOf,
} from './rules.js';

export function createGame(fen = null) {
  const first = fen ? parseFen(fen) : createInitialState();
  const g = {
    startFen: toFen(first),
    states: [first],
    moves: [],
    sans: [],
    ucis: [],
    counts: new Map([[first.key, 1]]),
    legal: generateLegalMoves(first),
    get state() { return g.states[g.states.length - 1]; },
    get turn() { return g.state.turn; },
    get ply() { return g.moves.length; },
    status: () => getGameStatus(g.state, g.legal, g.counts),
    find: (uci) => findUci(g.legal, uci),
    push(mv) {
      const st = g.state;
      const next = applyMoveRaw(st, mv, true);
      const nextLegal = generateLegalMoves(next);
      g.sans.push(formatSAN(st, mv, g.legal, next, nextLegal));
      g.states.push(next);
      g.moves.push(mv);
      g.ucis.push(uciOf(mv));
      g.counts.set(next.key, (g.counts.get(next.key) || 0) + 1);
      g.legal = nextLegal;
      return g.sans[g.sans.length - 1];
    },
    pop() {
      if (!g.moves.length) return;
      const st = g.states.pop();
      const n = (g.counts.get(st.key) || 1) - 1;
      if (n) g.counts.set(st.key, n);
      else g.counts.delete(st.key);
      g.moves.pop();
      g.sans.pop();
      g.ucis.pop();
      g.legal = generateLegalMoves(g.state);
    },
    /** Lost men by colour after `ply` moves, in the order they fell. */
    lost(ply = g.moves.length) {
      const out = { 1: [], [-1]: [] };
      for (let i = 0; i < ply; i++) if (g.moves[i].cap) out[-g.states[i].turn].push(g.moves[i].cap);
      return out;
    },
    /** Can `side` still win at all (for a lost clock)? */
    canMate(side) {
      const board = g.state.board.map((p) => (p * side > 0 || Math.abs(p) === 6 ? p : 0));
      return !isInsufficientMaterial(board);
    },
  };
  return g;
}

/** The same game from a list of UCI moves; stops at the first move that is not legal. */
export function replay(ucis) {
  const g = createGame();
  for (const u of ucis) {
    const mv = g.find(u);
    if (!mv) break;
    g.push(mv);
  }
  return g;
}
