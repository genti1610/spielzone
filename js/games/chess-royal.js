// Chess Royal — legal move generator, alpha-beta + quiescence AI (module worker) & vector Staunton pieces
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  isPortrait,
  isTouch,
} from './engine.js';

const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const PIECE_VAL = [0, 100, 320, 330, 500, 900, 20000];
const MAT_POINTS = [0, 1, 3, 3, 5, 9, 0];
// Deutsche Notation: Springer, Läufer, Turm, Dame, König
const SAN_LETTER = ['', '', 'S', 'L', 'T', 'D', 'K'];
const FILES = 'abcdefgh';

// Piece-Square Tables from White's perspective (index 0 = a8 .. 63 = h1)
const PST = {
  [P]: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    12, 12, 22, 32, 32, 22, 12, 12,
     6,  6, 12, 26, 26, 12,  6,  6,
     0,  0,  4, 22, 22,  4,  0,  0,
     5, -4, -8,  2,  2, -8, -4,  5,
     6, 10, 10,-20,-20, 10, 10,  6,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  [N]: [
   -50,-40,-30,-30,-30,-30,-40,-50,
   -40,-20,  0,  2,  2,  0,-20,-40,
   -30,  2, 12, 16, 16, 12,  2,-30,
   -30,  6, 16, 22, 22, 16,  6,-30,
   -30,  2, 16, 22, 22, 16,  2,-30,
   -30,  6, 12, 16, 16, 12,  6,-30,
   -40,-20,  0,  5,  5,  0,-20,-40,
   -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  [B]: [
   -20,-10,-10,-10,-10,-10,-10,-20,
   -10,  2,  0,  0,  0,  0,  2,-10,
   -10,  2,  8, 12, 12,  8,  2,-10,
   -10,  6,  6, 12, 12,  6,  6,-10,
   -10,  2, 12, 12, 12, 12,  2,-10,
   -10, 10, 10, 10, 10, 10, 10,-10,
   -10,  6,  0,  0,  0,  0,  6,-10,
   -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  [R]: [
     0,  0,  2,  4,  4,  2,  0,  0,
     6, 12, 12, 12, 12, 12, 12,  6,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
     0,  0,  2,  8,  8,  2,  0,  0,
  ],
  [Q]: [
   -20,-10,-10, -5, -5,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  6,  6,  6,  6,  0,-10,
    -5,  0,  6,  6,  6,  6,  0, -5,
     0,  0,  6,  6,  6,  6,  0, -5,
   -10,  5,  6,  6,  6,  6,  0,-10,
   -10,  0,  5,  0,  0,  0,  0,-10,
   -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  [K]: [
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -20,-30,-30,-40,-40,-30,-30,-20,
   -10,-20,-20,-20,-20,-20,-20,-10,
    20, 20,  0,  0,  0,  0, 20, 20,
    20, 32, 10,  0,  0, 10, 32, 20,
  ],
};

const PST_KING_END = [
 -50,-35,-25,-20,-20,-25,-35,-50,
 -30,-15, -5,  0,  0, -5,-15,-30,
 -25, -5, 15, 22, 22, 15, -5,-25,
 -20,  0, 22, 30, 30, 22,  0,-20,
 -20,  0, 22, 30, 30, 22,  0,-20,
 -25, -5, 15, 22, 22, 15, -5,-25,
 -30,-15, -5,  0,  0, -5,-15,-30,
 -50,-35,-25,-20,-20,-25,-35,-50,
];

const KNIGHT_DIRS = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KING_DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const DIAG_DIRS = [[-1,-1],[-1,1],[1,-1],[1,1]];
const ORTHO_DIRS = [[-1,0],[1,0],[0,-1],[0,1]];
const ALL_DIRS = [...DIAG_DIRS, ...ORTHO_DIRS];

function createInitialState() {
  const board = new Int8Array([
    -R,-N,-B,-Q,-K,-B,-N,-R,
    -P,-P,-P,-P,-P,-P,-P,-P,
     0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0,
     P, P, P, P, P, P, P, P,
     R, N, B, Q, K, B, N, R,
  ]);
  const st = {
    board,
    turn: 1, // 1 = White, -1 = Black
    castling: 15, // 1=WK, 2=WQ, 4=BK, 8=BQ
    ep: -1,
    halfmove: 0,
    fullmove: 1,
    key: '',
  };
  st.key = computePosKey(st);
  return st;
}

function computePosKey(st) {
  let epKey = -1;
  if (st.ep !== -1) {
    const epR = st.ep >> 3;
    const epC = st.ep & 7;
    const pawnRow = st.turn === 1 ? epR + 1 : epR - 1;
    const myPawn = st.turn * P;
    for (const dc of [-1, 1]) {
      if (epC + dc < 0 || epC + dc > 7) continue;
      const from = pawnRow * 8 + epC + dc;
      if (st.board[from] !== myPawn) continue;
      const after = applyMoveRaw(st, { from, to: st.ep, promo: 0, cap: P, flag: 'ep' });
      if (!isSquareAttacked(after.board, findKing(after.board, st.turn), -st.turn)) epKey = st.ep;
    }
  }
  return `${st.board.join(',')}|${st.turn}|${st.castling}|${epKey}`;
}

function findKing(board, side) {
  const target = side * K;
  for (let i = 0; i < 64; i++) {
    if (board[i] === target) return i;
  }
  return -1;
}

function isSquareAttacked(board, sq, bySide) {
  const r = sq >> 3;
  const c = sq & 7;

  // Pawn attacks: if bySide === 1 (White), white pawns attack upwards (from r+1)
  const pawnRow = bySide === 1 ? r + 1 : r - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    const enemyPawn = bySide * P;
    if (c > 0 && board[pawnRow * 8 + c - 1] === enemyPawn) return true;
    if (c < 7 && board[pawnRow * 8 + c + 1] === enemyPawn) return true;
  }

  // Knights
  const enemyKnight = bySide * N;
  for (let i = 0; i < 8; i++) {
    const nr = r + KNIGHT_DIRS[i][0];
    const nc = c + KNIGHT_DIRS[i][1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr * 8 + nc] === enemyKnight) return true;
  }

  // King
  const enemyKing = bySide * K;
  for (let i = 0; i < 8; i++) {
    const nr = r + KING_DIRS[i][0];
    const nc = c + KING_DIRS[i][1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr * 8 + nc] === enemyKing) return true;
  }

  // Diagonal rays (Bishop / Queen)
  const enemyB = bySide * B;
  const enemyQ = bySide * Q;
  for (let i = 0; i < 4; i++) {
    let nr = r + DIAG_DIRS[i][0];
    let nc = c + DIAG_DIRS[i][1];
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p !== 0) {
        if (p === enemyB || p === enemyQ) return true;
        break;
      }
      nr += DIAG_DIRS[i][0];
      nc += DIAG_DIRS[i][1];
    }
  }

  // Orthogonal rays (Rook / Queen)
  const enemyR = bySide * R;
  for (let i = 0; i < 4; i++) {
    let nr = r + ORTHO_DIRS[i][0];
    let nc = c + ORTHO_DIRS[i][1];
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p !== 0) {
        if (p === enemyR || p === enemyQ) return true;
        break;
      }
      nr += ORTHO_DIRS[i][0];
      nc += ORTHO_DIRS[i][1];
    }
  }

  return false;
}

function applyMoveRaw(st, mv, computeKey = false) {
  const nb = new Int8Array(st.board);
  const side = st.turn;
  const moving = nb[mv.from];
  const type = Math.abs(moving);
  let captured = nb[mv.to];

  nb[mv.from] = 0;
  if (mv.flag === 'ep') {
    const capSq = (mv.from >> 3) * 8 + (mv.to & 7);
    captured = nb[capSq];
    nb[capSq] = 0;
  }

  nb[mv.to] = mv.promo ? side * mv.promo : moving;

  if (mv.flag === 'castleK') {
    const row = mv.from >> 3;
    nb[row * 8 + 5] = nb[row * 8 + 7];
    nb[row * 8 + 7] = 0;
  } else if (mv.flag === 'castleQ') {
    const row = mv.from >> 3;
    nb[row * 8 + 3] = nb[row * 8 + 0];
    nb[row * 8 + 0] = 0;
  }

  let castling = st.castling;
  if (mv.from === 60) castling &= ~3;
  if (mv.from === 4) castling &= ~12;
  if (mv.from === 63 || mv.to === 63) castling &= ~1;
  if (mv.from === 56 || mv.to === 56) castling &= ~2;
  if (mv.from === 7 || mv.to === 7) castling &= ~4;
  if (mv.from === 0 || mv.to === 0) castling &= ~8;

  const ep = mv.flag === 'double' ? (mv.from + mv.to) >> 1 : -1;
  const halfmove = type === P || captured !== 0 ? 0 : st.halfmove + 1;
  const fullmove = side === -1 ? st.fullmove + 1 : st.fullmove;

  const next = {
    board: nb,
    turn: -side,
    castling,
    ep,
    halfmove,
    fullmove,
    key: '',
  };
  if (computeKey) next.key = computePosKey(next);
  return next;
}

function generatePseudoMoves(st, capturesOnly = false) {
  const moves = [];
  const board = st.board;
  const side = st.turn;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p === 0 || (side === 1 ? p < 0 : p > 0)) continue;
    const type = Math.abs(p);
    const r = sq >> 3;
    const c = sq & 7;

    if (type === P) {
      const dir = side === 1 ? -1 : 1;
      const startRow = side === 1 ? 6 : 1;
      const promoRow = side === 1 ? 0 : 7;
      const nr = r + dir;

      if (nr >= 0 && nr < 8) {
        // Forward pushes
        const fwd = nr * 8 + c;
        if (board[fwd] === 0) {
          if (nr === promoRow) {
            moves.push({ from: sq, to: fwd, promo: Q, cap: 0, flag: 'promo' });
            if (!capturesOnly) {
              moves.push({ from: sq, to: fwd, promo: R, cap: 0, flag: 'promo' });
              moves.push({ from: sq, to: fwd, promo: B, cap: 0, flag: 'promo' });
              moves.push({ from: sq, to: fwd, promo: N, cap: 0, flag: 'promo' });
            }
          } else if (!capturesOnly) {
            moves.push({ from: sq, to: fwd, promo: 0, cap: 0, flag: '' });
            if (r === startRow) {
              const fwd2 = (r + dir * 2) * 8 + c;
              if (board[fwd2] === 0) {
                moves.push({ from: sq, to: fwd2, promo: 0, cap: 0, flag: 'double' });
              }
            }
          }
        }

        // Captures & En Passant
        for (let dc = -1; dc <= 1; dc += 2) {
          const nc = c + dc;
          if (nc < 0 || nc > 7) continue;
          const targetSq = nr * 8 + nc;
          const targetP = board[targetSq];
          if (targetP !== 0 && (side === 1 ? targetP < 0 : targetP > 0)) {
            const capType = Math.abs(targetP);
            if (nr === promoRow) {
              moves.push({ from: sq, to: targetSq, promo: Q, cap: capType, flag: 'promo' });
              if (!capturesOnly) {
                moves.push({ from: sq, to: targetSq, promo: R, cap: capType, flag: 'promo' });
                moves.push({ from: sq, to: targetSq, promo: B, cap: capType, flag: 'promo' });
                moves.push({ from: sq, to: targetSq, promo: N, cap: capType, flag: 'promo' });
              }
            } else {
              moves.push({ from: sq, to: targetSq, promo: 0, cap: capType, flag: '' });
            }
          } else if (targetSq === st.ep) {
            moves.push({ from: sq, to: targetSq, promo: 0, cap: P, flag: 'ep' });
          }
        }
      }
    } else if (type === N) {
      for (let i = 0; i < 8; i++) {
        const nr = r + KNIGHT_DIRS[i][0];
        const nc = c + KNIGHT_DIRS[i][1];
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const tSq = nr * 8 + nc;
        const tp = board[tSq];
        if (tp === 0) {
          if (!capturesOnly) moves.push({ from: sq, to: tSq, promo: 0, cap: 0, flag: '' });
        } else if (side === 1 ? tp < 0 : tp > 0) {
          moves.push({ from: sq, to: tSq, promo: 0, cap: Math.abs(tp), flag: '' });
        }
      }
    } else if (type === K) {
      for (let i = 0; i < 8; i++) {
        const nr = r + KING_DIRS[i][0];
        const nc = c + KING_DIRS[i][1];
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const tSq = nr * 8 + nc;
        const tp = board[tSq];
        if (tp === 0) {
          if (!capturesOnly) moves.push({ from: sq, to: tSq, promo: 0, cap: 0, flag: '' });
        } else if (side === 1 ? tp < 0 : tp > 0) {
          moves.push({ from: sq, to: tSq, promo: 0, cap: Math.abs(tp), flag: '' });
        }
      }

      // Castling
      if (!capturesOnly) {
        if (side === 1 && sq === 60) {
          if ((st.castling & 1) && board[61] === 0 && board[62] === 0 && board[63] === R) {
            if (!isSquareAttacked(board, 60, -1) && !isSquareAttacked(board, 61, -1) && !isSquareAttacked(board, 62, -1)) {
              moves.push({ from: 60, to: 62, promo: 0, cap: 0, flag: 'castleK' });
            }
          }
          if ((st.castling & 2) && board[59] === 0 && board[58] === 0 && board[57] === 0 && board[56] === R) {
            if (!isSquareAttacked(board, 60, -1) && !isSquareAttacked(board, 59, -1) && !isSquareAttacked(board, 58, -1)) {
              moves.push({ from: 60, to: 58, promo: 0, cap: 0, flag: 'castleQ' });
            }
          }
        } else if (side === -1 && sq === 4) {
          if ((st.castling & 4) && board[5] === 0 && board[6] === 0 && board[7] === -R) {
            if (!isSquareAttacked(board, 4, 1) && !isSquareAttacked(board, 5, 1) && !isSquareAttacked(board, 6, 1)) {
              moves.push({ from: 4, to: 6, promo: 0, cap: 0, flag: 'castleK' });
            }
          }
          if ((st.castling & 8) && board[3] === 0 && board[2] === 0 && board[1] === 0 && board[0] === -R) {
            if (!isSquareAttacked(board, 4, 1) && !isSquareAttacked(board, 3, 1) && !isSquareAttacked(board, 2, 1)) {
              moves.push({ from: 4, to: 2, promo: 0, cap: 0, flag: 'castleQ' });
            }
          }
        }
      }
    } else {
      const dirs = type === B ? DIAG_DIRS : type === R ? ORTHO_DIRS : ALL_DIRS;
      for (let i = 0; i < dirs.length; i++) {
        let nr = r + dirs[i][0];
        let nc = c + dirs[i][1];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const tSq = nr * 8 + nc;
          const tp = board[tSq];
          if (tp === 0) {
            if (!capturesOnly) moves.push({ from: sq, to: tSq, promo: 0, cap: 0, flag: '' });
          } else {
            if (side === 1 ? tp < 0 : tp > 0) {
              moves.push({ from: sq, to: tSq, promo: 0, cap: Math.abs(tp), flag: '' });
            }
            break;
          }
          nr += dirs[i][0];
          nc += dirs[i][1];
        }
      }
    }
  }
  return moves;
}

function generateLegalMoves(st, capturesOnly = false) {
  const pseudo = generatePseudoMoves(st, capturesOnly);
  const legal = [];
  const side = st.turn;
  for (let i = 0; i < pseudo.length; i++) {
    const mv = pseudo[i];
    const next = applyMoveRaw(st, mv, false);
    const kingSq = findKing(next.board, side);
    if (kingSq !== -1 && !isSquareAttacked(next.board, kingSq, -side)) {
      legal.push(mv);
    }
  }
  return legal;
}

function isInsufficientMaterial(board) {
  let knights = 0;
  let bishops = 0;
  const bishopColors = new Set();
  for (let i = 0; i < 64; i++) {
    const t = Math.abs(board[i]);
    if (t === 0 || t === K) continue;
    if (t === P || t === R || t === Q) return false;
    if (t === N) knights++;
    else {
      bishops++;
      bishopColors.add(((i >> 3) + (i & 7)) & 1);
    }
  }
  if (knights + bishops <= 1) return true; // K vs K, K+N vs K, K+B vs K
  return knights === 0 && bishopColors.size === 1; // nur gleichfarbige Läufer
}

// End-of-game state of a position, or null while the game goes on. Mate beats the 50-move rule.
function getGameStatus(st, legal, posCounts) {
  if (legal.length === 0) {
    const kingSq = findKing(st.board, st.turn);
    return isSquareAttacked(st.board, kingSq, -st.turn)
      ? { type: 'mate', winner: -st.turn }
      : { type: 'stalemate', winner: 0 };
  }
  if (st.halfmove >= 100) return { type: 'fifty', winner: 0 };
  if ((posCounts.get(st.key) || 0) >= 3) return { type: 'threefold', winner: 0 };
  if (isInsufficientMaterial(st.board)) return { type: 'material', winner: 0 };
  return null;
}

function sqToAlg(sq) {
  return FILES[sq & 7] + (8 - (sq >> 3));
}

function formatSAN(st, mv, allLegal, nextSt, nextLegal) {
  let san = '';
  if (mv.flag === 'castleK') san = 'O-O';
  else if (mv.flag === 'castleQ') san = 'O-O-O';
  else {
    const moving = st.board[mv.from];
    const type = Math.abs(moving);
    const isCap = mv.cap !== 0 || mv.flag === 'ep';
    if (type === P) {
      if (isCap) san += FILES[mv.from & 7] + 'x';
      san += sqToAlg(mv.to);
      if (mv.promo) san += '=' + SAN_LETTER[mv.promo];
    } else {
      san += SAN_LETTER[type];
      const peers = allLegal.filter(
        (m) => m.from !== mv.from && m.to === mv.to && st.board[m.from] === moving
      );
      if (peers.length > 0) {
        const sameFile = peers.some((m) => (m.from & 7) === (mv.from & 7));
        const sameRank = peers.some((m) => (m.from >> 3) === (mv.from >> 3));
        if (!sameFile) san += FILES[mv.from & 7];
        else if (!sameRank) san += String(8 - (mv.from >> 3));
        else san += sqToAlg(mv.from);
      }
      if (isCap) san += 'x';
      san += sqToAlg(mv.to);
    }
  }

  const enemyKingSq = findKing(nextSt.board, nextSt.turn);
  const givesCheck = enemyKingSq !== -1 && isSquareAttacked(nextSt.board, enemyKingSq, -nextSt.turn);
  if (givesCheck) {
    san += nextLegal.length === 0 ? '#' : '+';
  }
  return san;
}

// Static evaluation from `st.turn` perspective
function evaluate(st) {
  const board = st.board;
  let score = 0;
  let wBishops = 0;
  let bBishops = 0;
  let nonPawnMaterial = 0;
  let wKingSq = 60;
  let bKingSq = 4;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p === 0) continue;
    const type = Math.abs(p);
    if (type !== P && type !== K) nonPawnMaterial += PIECE_VAL[type];
    if (p > 0) {
      if (type === K) {
        wKingSq = sq;
      } else {
        score += PIECE_VAL[type] + PST[type][sq];
        if (type === B) wBishops++;
      }
    } else {
      const mirrorSq = ((7 - (sq >> 3)) << 3) | (sq & 7);
      if (type === K) {
        bKingSq = mirrorSq;
      } else {
        score -= PIECE_VAL[type] + PST[type][mirrorSq];
        if (type === B) bBishops++;
      }
    }
  }

  // Endgame phase blend (0 = opening/midgame, 1 = pure endgame)
  const egPhase = Math.max(0, Math.min(1, 1 - nonPawnMaterial / 5200));
  const wKingScore = (1 - egPhase) * PST[K][wKingSq] + egPhase * PST_KING_END[wKingSq];
  const bKingScore = (1 - egPhase) * PST[K][bKingSq] + egPhase * PST_KING_END[bKingSq];
  score += wKingScore - bKingScore;

  if (wBishops >= 2) score += 32;
  if (bBishops >= 2) score -= 32;

  return st.turn === 1 ? score : -score;
}

function scoreMoveForOrdering(st, mv, killerA, killerB) {
  let s = 0;
  if (mv.promo) s += 8000 + PIECE_VAL[mv.promo];
  if (mv.cap) {
    const attacker = Math.abs(st.board[mv.from]);
    s += 10000 + PIECE_VAL[mv.cap] * 10 - PIECE_VAL[attacker];
  } else {
    const code = (mv.from << 6) | mv.to;
    if (code === killerA) s += 6500;
    else if (code === killerB) s += 6000;
    const moving = st.board[mv.from];
    const type = Math.abs(moving);
    const fromIdx = moving > 0 ? mv.from : (((7 - (mv.from >> 3)) << 3) | (mv.from & 7));
    const toIdx = moving > 0 ? mv.to : (((7 - (mv.to >> 3)) << 3) | (mv.to & 7));
    s += PST[type][toIdx] - PST[type][fromIdx];
  }
  return s;
}

function findBestAIMove(rootState, level, posHistoryCounts, budgetMs = 1600) {
  // Leicht: depth 2, no quiescence; Mittel: depth 3 + q;
  // Stark: iterative deepening, at least depth 4 + q, then deeper while time allows (max 8).
  const minDepth = level === 0 ? 2 : level === 1 ? 3 : 4;
  const maxDepth = level >= 2 ? 8 : minDepth;
  let deadline = Infinity;
  let nodes = 0;
  const TIME_UP = {};
  const hasRepeats = [...posHistoryCounts.values()].some((n) => n >= 2);
  const tick = () => {
    if ((++nodes & 511) === 0 && performance.now() > deadline) throw TIME_UP;
  };
  const useQuiesce = level >= 1;
  const noiseAmp = level === 0 ? 18 : level === 1 ? 5 : 0;
  const killers = Array.from({ length: 16 }, () => [-1, -1]);

  function quiesce(st, alpha, beta, qDepth) {
    tick();
    const standPat = evaluate(st);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qDepth >= 5) return alpha;

    const caps = generateLegalMoves(st, true);
    if (caps.length === 0) return alpha;
    caps.sort((a, b) => scoreMoveForOrdering(st, b, -1, -1) - scoreMoveForOrdering(st, a, -1, -1));

    for (let i = 0; i < caps.length; i++) {
      const next = applyMoveRaw(st, caps[i], false);
      const val = -quiesce(next, -beta, -alpha, qDepth + 1);
      if (val >= beta) return beta;
      if (val > alpha) alpha = val;
    }
    return alpha;
  }

  function negamax(st, depth, alpha, beta, ply) {
    tick();
    if (ply > 0) {
      if (st.halfmove >= 100 || isInsufficientMaterial(st.board)) return 0;
      if (hasRepeats && st.halfmove >= 4 && (posHistoryCounts.get(computePosKey(st)) || 0) >= 2) return 0;
    }

    const kingSq = findKing(st.board, st.turn);
    const inCheck = kingSq !== -1 && isSquareAttacked(st.board, kingSq, -st.turn);
    const legal = generateLegalMoves(st, false);

    if (legal.length === 0) {
      return inCheck ? -19000 + ply : 0;
    }

    if (depth <= 0) {
      return useQuiesce ? quiesce(st, alpha, beta, 0) : evaluate(st);
    }

    const [kA, kB] = killers[ply] || [-1, -1];
    legal.sort((a, b) => scoreMoveForOrdering(st, b, kA, kB) - scoreMoveForOrdering(st, a, kA, kB));

    for (let i = 0; i < legal.length; i++) {
      const mv = legal[i];
      const next = applyMoveRaw(st, mv, false);
      const val = -negamax(next, depth - 1, -beta, -alpha, ply + 1);
      if (val >= beta) {
        if (!mv.cap && !mv.promo && killers[ply]) {
          const code = (mv.from << 6) | mv.to;
          if (killers[ply][0] !== code) {
            killers[ply][1] = killers[ply][0];
            killers[ply][0] = code;
          }
        }
        return beta;
      }
      if (val > alpha) alpha = val;
    }
    return alpha;
  }

  const rootMoves = generateLegalMoves(rootState, false);
  if (rootMoves.length === 0) return null;
  rootMoves.sort((a, b) => scoreMoveForOrdering(rootState, b, -1, -1) - scoreMoveForOrdering(rootState, a, -1, -1));

  // One full root pass. Moves that fail low only return a bound, so with noise the window is
  // widened and only exact values may win; otherwise a blunder could be picked at random.
  function searchRoot(depth) {
    let bestMove = rootMoves[0];
    let bestVal = -Infinity;
    let alpha = -Infinity;
    const margin = noiseAmp > 0 ? noiseAmp * 2 + 1 : 0;
    for (let i = 0; i < rootMoves.length; i++) {
      const mv = rootMoves[i];
      const next = applyMoveRaw(rootState, mv, true);
      const floor = alpha === -Infinity ? -Infinity : alpha - margin;
      let val;
      if ((posHistoryCounts.get(next.key) || 0) >= 2) {
        val = 0;
      } else {
        val = -negamax(next, depth - 1, -Infinity, -floor, 1);
      }
      if (val <= floor) continue;
      if (val > alpha) alpha = val;
      const noisy = noiseAmp > 0 ? val + (Math.random() * 2 - 1) * noiseAmp : val;
      if (noisy > bestVal) {
        bestVal = noisy;
        bestMove = mv;
      }
    }
    return { move: bestMove, value: alpha };
  }

  if (level < 2) return searchRoot(minDepth).move;

  const started = performance.now();
  let best = searchRoot(minDepth);
  deadline = started + budgetMs;
  for (let depth = minDepth + 1; depth <= maxDepth; depth++) {
    if (Math.abs(best.value) > 18000 || performance.now() - started > budgetMs * 0.45) break;
    rootMoves.sort((a, b) => (b === best.move) - (a === best.move));
    try {
      best = searchRoot(depth);
    } catch (e) {
      if (e !== TIME_UP) throw e;
      break;
    }
  }
  return best.move;
}

// The computer player runs in a module worker built from this very file (no build step).
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name === 'chess-ai') {
  self.onmessage = ({ data }) => {
    const move = findBestAIMove(data.state, data.level, new Map(data.history));
    self.postMessage({ id: data.id, move });
  };
}

// Crisp 3D Vector Staunton Chess Piece Renderer
function drawStauntonPiece(ctx, piece, cx, cy, size, lifted = false) {
  const side = Math.sign(piece);
  const type = Math.abs(piece);
  const s = size / 60;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft 3D contact or floating shadow
  ctx.fillStyle = lifted ? 'rgba(0, 0, 0, 0.44)' : 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(
    lifted ? 4 * s : 1.5 * s,
    (lifted ? 25 : 21) * s,
    (lifted ? 19 : 17.5) * s,
    (lifted ? 6.5 : 5.2) * s,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.scale(s, s);

  // 3D cylindrical turned gradient across body
  const bodyGrad = ctx.createLinearGradient(-18, -18, 18, 18);
  if (side > 0) {
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.32, '#f5f2eb');
    bodyGrad.addColorStop(0.72, '#d3dae4');
    bodyGrad.addColorStop(1, '#9ba6b8');
  } else {
    bodyGrad.addColorStop(0, '#56617a');
    bodyGrad.addColorStop(0.28, '#2c3342');
    bodyGrad.addColorStop(0.72, '#1b2029');
    bodyGrad.addColorStop(1, '#10131a');
  }

  const strokeCol = side > 0 ? '#232a36' : '#05070a';
  const collarCol = side > 0 ? 'rgba(55, 65, 81, 0.35)' : 'rgba(226, 232, 240, 0.28)';

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = side > 0 ? 1.65 : 1.35;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Turned base pedestal shared across pieces
  const drawPedestal = (halfW = 16.5) => {
    ctx.beginPath();
    ctx.moveTo(-halfW, 21);
    ctx.quadraticCurveTo(-halfW - 1, 17, -halfW + 3, 15.5);
    ctx.lineTo(halfW - 3, 15.5);
    ctx.quadraticCurveTo(halfW + 1, 17, halfW, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  if (type === P) {
    // Pawn: stem + collar + spherical head
    ctx.beginPath();
    ctx.moveTo(-12.5, 16);
    ctx.bezierCurveTo(-8.5, 9, -6, 3, -5, -3);
    ctx.lineTo(5, -3);
    ctx.bezierCurveTo(6, 3, 8.5, 9, 12.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(14.5);

    // Collar ring
    ctx.beginPath();
    ctx.roundRect(-7.5, -5.5, 15, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();

    // Head sphere
    ctx.beginPath();
    ctx.arc(0, -12, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === R) {
    // Rook: tapered tower + crenellated battlement crown
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.lineTo(-10, -5);
    ctx.lineTo(-13, -8);
    ctx.lineTo(-13, -17);
    ctx.lineTo(-8, -17);
    ctx.lineTo(-8, -13);
    ctx.lineTo(-3, -13);
    ctx.lineTo(-3, -17);
    ctx.lineTo(3, -17);
    ctx.lineTo(3, -13);
    ctx.lineTo(8, -13);
    ctx.lineTo(8, -17);
    ctx.lineTo(13, -17);
    ctx.lineTo(13, -8);
    ctx.lineTo(10, -5);
    ctx.lineTo(13, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(16);

    ctx.strokeStyle = collarCol;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(10, -5);
    ctx.moveTo(-11.5, 10.5);
    ctx.lineTo(11.5, 10.5);
    ctx.stroke();
  } else if (type === N) {
    // Knight: sculpted Staunton horse bust with arched mane & muzzle
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.bezierCurveTo(-13, 7, -8, 2, -5, -2);
    ctx.bezierCurveTo(-10, -1, -14.5, -2, -16, -5.5);
    ctx.bezierCurveTo(-17, -8, -13, -12, -8, -15);
    ctx.lineTo(-6, -21);
    ctx.lineTo(-1.5, -18);
    ctx.bezierCurveTo(6, -19, 13, -13, 13.5, -3);
    ctx.bezierCurveTo(14, 5, 11.5, 11, 13.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(16);

    // Eye & mane contour detail
    ctx.fillStyle = side > 0 ? '#1e293b' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(-6.5, -11.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = collarCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(3, -14);
    ctx.quadraticCurveTo(9.5, -7, 8, 9);
    ctx.stroke();
  } else if (type === B) {
    // Bishop: slender waist + tall pointed miter + finial ball + diagonal cut
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.bezierCurveTo(-8.5, 9, -6.5, 4, -6.5, 0);
    ctx.bezierCurveTo(-11, -5, -10.5, -13, 0, -19.5);
    ctx.bezierCurveTo(10.5, -13, 11, -5, 6.5, 0);
    ctx.bezierCurveTo(6.5, 4, 8.5, 9, 13, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(15.5);

    // Collar band
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = strokeCol;
    ctx.beginPath();
    ctx.roundRect(-8, -1.5, 16, 3.4, 1.7);
    ctx.fill();
    ctx.stroke();

    // Top finial pearl
    ctx.beginPath();
    ctx.arc(0, -21.8, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Miter diagonal slit
    ctx.strokeStyle = side > 0 ? '#334155' : '#cbd5e1';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(1.5, -13.5);
    ctx.lineTo(6, -8.5);
    ctx.stroke();
  } else if (type === Q) {
    // Queen: flared imperial coronet with 5 pearl-tipped spires
    ctx.beginPath();
    ctx.moveTo(-13.5, 16);
    ctx.lineTo(-9, 1);
    ctx.lineTo(-15.5, -14.5);
    ctx.lineTo(-7.5, -7);
    ctx.lineTo(-5, -17.5);
    ctx.lineTo(0, -8.5);
    ctx.lineTo(5, -17.5);
    ctx.lineTo(7.5, -7);
    ctx.lineTo(15.5, -14.5);
    ctx.lineTo(9, 1);
    ctx.lineTo(13.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(16.8);

    // Waist collar
    ctx.beginPath();
    ctx.roundRect(-9.8, 0, 19.6, 3.5, 1.7);
    ctx.fill();
    ctx.stroke();

    // 5 Crown pearls
    const pearls = [[-15.8, -16], [-5.2, -19.2], [0, -20.5], [5.2, -19.2], [15.8, -16]];
    for (const [px, py] of pearls) {
      ctx.beginPath();
      ctx.arc(px, py, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (type === K) {
    // King: broad imperial miter crown + top cross
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.lineTo(-9.5, 1);
    ctx.bezierCurveTo(-15.5, -6, -14.5, -15.5, -4, -15.5);
    ctx.lineTo(0, -12.5);
    ctx.lineTo(4, -15.5);
    ctx.bezierCurveTo(14.5, -15.5, 15.5, -6, 9.5, 1);
    ctx.lineTo(14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(17.2);

    // Royal collar
    ctx.beginPath();
    ctx.roundRect(-10.5, -0.5, 21, 3.8, 1.8);
    ctx.fill();
    ctx.stroke();

    // Sovereign Cross on top
    ctx.beginPath();
    ctx.roundRect(-1.7, -25.5, 3.4, 10.5, 1);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-5, -23, 10, 3.2, 1);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle top-left specular gleam
  ctx.strokeStyle = side > 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, 18.2);
  ctx.lineTo(3, 18.2);
  ctx.stroke();

  ctx.restore();
}

export const chessInternals = {
  createInitialState,
  generateLegalMoves,
  applyMoveRaw,
  computePosKey,
  getGameStatus,
  isInsufficientMaterial,
  findBestAIMove,
};

const UI_FONT = 'system-ui, -apple-system, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const RESULT_TEXT = {
  stalemate: ['Patt · Remis', 'Kein legaler Zug, aber kein Schach'],
  fifty: ['Remis', '50-Züge-Regel erreicht'],
  threefold: ['Remis', 'Dreifache Stellungswiederholung'],
  material: ['Remis', 'Ungenügendes Material'],
};

// All positions on screen derive from this: landscape with side panel, or portrait with panel below.
function buildLayout(container) {
  const MODE_LABELS = ['Leicht', 'Mittel', 'Stark', '2 Spieler'];
  if (!isPortrait(container)) {
    const PX = 556;
    const PY = 18;
    const PW = 206;
    return {
      key: 'land',
      portrait: false,
      W: 780,
      H: 560,
      SQ: 60,
      bx: 40,
      by: 40,
      panel: { x: PX, y: PY, w: PW, h: 524 },
      status: { x: PX + 12, y: PY + 12, w: PW - 24, h: 50 },
      social: { x: PX + 12, y: PY + 72, w: PW - 24, h: 63 },
      modeBtns: MODE_LABELS.map((label, i) => ({
        id: `mode-${i}`,
        modeIdx: i,
        label: i < 3 ? `KI ${label}` : label,
        x: PX + 12 + (i % 2) * 93,
        y: PY + 72 + Math.floor(i / 2) * 34,
        w: 89,
        h: 29,
      })),
      buttons: [
        { id: 'undo', label: '↶ Zurück', x: PX + 12, y: PY + 146, w: 89, h: 30 },
        { id: 'flip', label: '⇅ Drehen', x: PX + 105, y: PY + 146, w: 89, h: 30 },
        { id: 'restart', label: 'Neue Partie', x: PX + 12, y: PY + 486, w: PW - 24, h: 28 },
      ],
      capBox: { x: PX + 12, y: PY + 186, w: PW - 24, h: 98 },
      histBox: { x: PX + 12, y: PY + 294, w: PW - 24, h: 184 },
    };
  }

  const W = 390;
  const H = Math.max(500, Math.min(780, Math.round((W * container.clientHeight) / Math.max(1, container.clientWidth))));
  const compact = H < 620;
  const SQ = compact ? Math.min(48, Math.floor((H - 148) / 8)) : 48;
  const size = SQ * 8;
  const bx = (W - size) / 2;
  const gap = compact ? 0 : Math.floor((H - 630) / 5);
  const status = { x: 3, y: compact ? 4 : 8 + Math.max(0, gap), w: W - 6, h: compact ? 36 : 44 };
  let y = status.y + status.h + (compact ? 4 : 4 + gap);
  let capTop = null;
  let capBottom = null;
  let histBox = null;
  if (!compact) {
    capTop = { x: 3, y, w: W - 6, h: 22 };
    y += 26;
  }
  const by = y;
  y += size + 4;
  if (!compact) {
    capBottom = { x: 3, y, w: W - 6, h: 22 };
    y += 24 + gap;
    histBox = { x: 3, y, w: W - 6, h: 26 };
    y += 26 + 6 + gap;
  } else {
    y += 2;
  }
  const modeY = y;
  const actionY = modeY + 44 + (compact ? 6 : 8 + Math.max(0, gap));
  return {
    key: `port-${H}`,
    portrait: true,
    compact,
    W,
    H,
    SQ,
    bx,
    by,
    status,
    social: { x: 3, y: modeY, w: 384, h: 44 },
    capTop,
    capBottom,
    histBox,
    modeBtns: MODE_LABELS.map((label, i) => ({
      id: `mode-${i}`,
      modeIdx: i,
      label,
      x: 3 + i * 97,
      y: modeY,
      w: 93,
      h: 44,
    })),
    buttons: [
      { id: 'undo', label: '↶ Zurück', x: 3, y: actionY, w: 120, h: 44 },
      { id: 'flip', label: '⇅ Drehen', x: 127, y: actionY, w: 120, h: 44 },
      { id: 'restart', label: 'Neue Partie', x: 251, y: actionY, w: 136, h: 44 },
    ],
  };
}

export function mountChessRoyal(container, { onScore = () => {}, getBest = () => 0, sound, net }) {
  const MODES = [
    { label: 'KI Leicht', ai: true, level: 0, mateBonus: 500 },
    { label: 'KI Mittel', ai: true, level: 1, mateBonus: 1000 },
    { label: 'KI Stark', ai: true, level: 2, mateBonus: 2000 },
    { label: '2 Spieler', ai: false, level: 0, mateBonus: 500 },
  ];

  let L = null;
  let canvas = null;
  let ctx = null;

  let modeIdx = 1; // Default: vs KI Mittel
  let flipped = false;
  let paused = false;
  let destroyed = false;

  let state = createInitialState();
  let legalMoves = [];
  let undoStack = [];
  let posCounts = new Map();
  let sanMoves = []; // ['e4', 'e5', ...]
  let historyScroll = 0;

  let selectedSq = -1;
  let lastMove = null; // { from, to }
  let pendingPromo = null; // { from, to, side, options: [mvQ, mvR, mvB, mvN] }
  let dragInfo = null;
  let slideAnim = null;

  let aiThinking = false;
  let aiTimer = null;
  let worker = null;
  let workerBroken = false;
  let searchId = 0;

  let gameResult = null; // { title, subtitle, winner, age, hidden }
  let score = 0;
  let mateBonus = Infinity; // lowest level used in this game counts
  let hoverBtn = null;
  let rafId = 0;
  let lastTime = 0;

  // Online: the host owns the game, guests send wishes and draw the host's snapshots.
  const online = Boolean(net);
  let seats = { w: null, b: null };
  let scores = { w: 0, b: 0 };
  let offer = null; // { kind: 'undo' | 'new', by: 'w' | 'b' }
  let gameNo = 0;
  let canUndoRemote = false;
  let synced = false;
  let sentAt = 0; // guest: a move is on its way to the host
  let hostWasHere = true;
  let netTimer = null;
  const goneSince = new Map();
  const unsubscribe = [];

  const colorKey = (color) => (color === 1 ? 'w' : 'b');
  const keyColor = (key) => (key === 'w' ? 1 : -1);
  const myKey = () => (seats.w === net.selfId ? 'w' : seats.b === net.selfId ? 'b' : null);
  const playerOf = (id) => net.players().find((p) => p.id === id);
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const nameOf = (color) => playerOf(seats[colorKey(color)])?.name || 'frei';

  function isAITurn() {
    return !online && MODES[modeIdx].ai && state.turn === -1 && !gameResult;
  }

  // May the person at this screen move a piece right now?
  function canMove() {
    if (gameResult) return false;
    if (!online) return !isAITurn();
    return synced && !sentAt && Boolean(seats.w && seats.b) && myKey() === colorKey(state.turn);
  }

  function boardToPixel(sq) {
    const r = sq >> 3;
    const c = sq & 7;
    const dr = flipped ? 7 - r : r;
    const dc = flipped ? 7 - c : c;
    return { x: L.bx + dc * L.SQ, y: L.by + dr * L.SQ };
  }

  function pixelToSquare(px, py) {
    const size = 8 * L.SQ;
    if (px < L.bx || px >= L.bx + size || py < L.by || py >= L.by + size) return -1;
    const dc = Math.floor((px - L.bx) / L.SQ);
    const dr = Math.floor((py - L.by) / L.SQ);
    return ((flipped ? 7 - dr : dr) << 3) | (flipped ? 7 - dc : dc);
  }

  function isInCheck() {
    return isSquareAttacked(state.board, findKing(state.board, state.turn), -state.turn);
  }

  function refreshLegalAndStatus() {
    legalMoves = generateLegalMoves(state, false);
    const status = getGameStatus(state, legalMoves, posCounts);
    if (!status) {
      gameResult = null;
      maybeScheduleAI();
      return;
    }
    cancelAI();
    if (status.type === 'mate' && online) {
      const whiteWon = status.winner === 1;
      const key = colorKey(status.winner);
      scores[key] += 500;
      reportScore();
      playResultSound(status.winner);
      gameResult = {
        title: 'Schachmatt!',
        subtitle: `${nameOf(status.winner)} gewinnt mit ${whiteWon ? 'Weiß' : 'Schwarz'}`,
        winner: status.winner,
        age: 0,
        hidden: false,
      };
    } else if (status.type === 'mate') {
      const whiteWon = status.winner === 1;
      if (whiteWon || !MODES[modeIdx].ai) {
        score += Number.isFinite(mateBonus) ? mateBonus : MODES[modeIdx].mateBonus;
        onScore(score);
        sound.powerup();
      } else {
        sound.gameover();
      }
      gameResult = {
        title: 'Schachmatt!',
        subtitle: whiteWon ? 'Weiß gewinnt die Partie' : 'Schwarz gewinnt die Partie',
        winner: status.winner,
        age: 0,
        hidden: false,
      };
    } else {
      sound.gameover();
      const [title, subtitle] = RESULT_TEXT[status.type];
      gameResult = { title, subtitle, winner: 0, age: 0, hidden: false };
    }
  }

  // ---------- Computer player ----------
  function cancelAI() {
    searchId++;
    if (aiTimer) clearTimeout(aiTimer);
    aiTimer = null;
    // A running search cannot be interrupted from outside: drop the worker.
    if (aiThinking && worker) {
      worker.terminate();
      worker = null;
    }
    aiThinking = false;
  }

  function finishSearch(id, move, startedAt) {
    if (destroyed || id !== searchId || !move) return;
    // Never answer instantly: let the human's piece arrive first.
    const wait = Math.max(0, 450 - (performance.now() - startedAt));
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (destroyed || paused || id !== searchId) return;
      aiThinking = false;
      const legal = legalMoves.find((m) => m.from === move.from && m.to === move.to && m.promo === move.promo);
      if (legal) commitMove(legal, true);
    }, wait);
  }

  function searchLocally(id, startedAt) {
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (destroyed || paused || id !== searchId) return;
      finishSearch(id, findBestAIMove(state, MODES[modeIdx].level, posCounts, 500), startedAt);
    }, 220);
  }

  function getWorker() {
    if (worker || workerBroken) return worker;
    try {
      worker = new Worker(import.meta.url, { type: 'module', name: 'chess-ai' });
    } catch {
      workerBroken = true;
    }
    return worker;
  }

  function maybeScheduleAI() {
    cancelAI();
    if (destroyed || paused || !isAITurn()) return;
    aiThinking = true;
    const id = searchId;
    const startedAt = performance.now();
    const w = getWorker();
    if (!w) {
      searchLocally(id, startedAt);
      return;
    }
    w.onmessage = ({ data }) => finishSearch(data.id, data.move, startedAt);
    w.onerror = () => {
      w.terminate();
      worker = null;
      workerBroken = true;
      if (id === searchId) searchLocally(id, startedAt);
    };
    w.postMessage({ id, state, level: MODES[modeIdx].level, history: [...posCounts] });
  }

  // ---------- Moves ----------
  function commitMove(mv, animateSlide = true) {
    const movingPiece = state.board[mv.from];
    const movingSide = state.turn;
    const nextSt = applyMoveRaw(state, mv, true);
    const nextLegal = generateLegalMoves(nextSt, false);
    const san = formatSAN(state, mv, legalMoves, nextSt, nextLegal);

    undoStack.push({ state, lastMove, score, scores: { ...scores }, mateBonus, sanCount: sanMoves.length });
    offer = null;
    mateBonus = Math.min(mateBonus, MODES[modeIdx].mateBonus);

    // Award player score for material captured & checks
    const points = (mv.cap ? MAT_POINTS[mv.cap] * 15 : 0) + (mv.promo ? MAT_POINTS[mv.promo] * 10 : 0) + (san.endsWith('+') ? 15 : 0);
    if (online) {
      scores[colorKey(movingSide)] += points;
      reportScore();
    } else if (!MODES[modeIdx].ai || movingSide === 1) {
      score += points;
      onScore(score);
    }

    state = nextSt;
    posCounts.set(state.key, (posCounts.get(state.key) || 0) + 1);
    sanMoves.push(san);
    historyScroll = Math.max(0, Math.ceil(sanMoves.length / 2) - 7);

    lastMove = { from: mv.from, to: mv.to };
    selectedSq = -1;
    pendingPromo = null;
    dragInfo = null;

    slideAnim = animateSlide
      ? { piece: mv.promo ? movingSide * mv.promo : movingPiece, fromSq: mv.from, toSq: mv.to, progress: 0, duration: 0.18 }
      : null;

    moveSound(san);
    refreshLegalAndStatus();
    if (online) publish();
  }

  function moveSound(san) {
    if (san.endsWith('+') || san.endsWith('#')) {
      sound.hitmarker();
    } else if (san.includes('x')) {
      sound.place();
      sound.tone(160, 0.05, 'triangle', 0.06, 110);
    } else {
      sound.place();
    }
  }

  // A move chosen on this screen: applied here, or sent to the host for checking.
  function playMove(mv, animateSlide) {
    if (online && !net.isHost) {
      net.send('chess.move', { from: mv.from, to: mv.to, promo: mv.promo, ply: sanMoves.length, game: gameNo }, hostId());
      sentAt = performance.now();
      selectedSq = -1;
      pendingPromo = null;
      dragInfo = null;
      return;
    }
    commitMove(mv, animateSlide);
  }

  function tryAttemptMove(fromSq, toSq, animateSlide = true) {
    const matches = legalMoves.filter((m) => m.from === fromSq && m.to === toSq);
    if (matches.length === 0) return false;
    if (matches.length > 1) {
      // Pawn promotion: let the player choose
      const options = [Q, R, B, N].map((t) => matches.find((m) => m.promo === t)).filter(Boolean);
      pendingPromo = { from: fromSq, to: toSq, side: state.turn, options };
      sound.click();
      return true;
    }
    playMove(matches[0], animateSlide);
    return true;
  }

  function handleUndo(plies) {
    if (undoStack.length === 0) return;
    cancelAI();
    pendingPromo = null;
    selectedSq = -1;
    slideAnim = null;
    dragInfo = null;

    // Against AI: undo back to White's turn (usually 2 plies, or 1 if AI hasn't moved yet)
    const steps = plies || (MODES[modeIdx].ai && state.turn === 1 && undoStack.length >= 2 ? 2 : 1);
    for (let i = 0; i < steps && undoStack.length > 0; i++) {
      const currCount = posCounts.get(state.key) || 1;
      if (currCount <= 1) posCounts.delete(state.key);
      else posCounts.set(state.key, currCount - 1);

      const snap = undoStack.pop();
      state = snap.state;
      lastMove = snap.lastMove;
      score = snap.score;
      scores = { ...snap.scores };
      mateBonus = snap.mateBonus;
      sanMoves.length = snap.sanCount;
    }
    historyScroll = Math.max(0, Math.ceil(sanMoves.length / 2) - 7);
    if (online) reportScore();
    else onScore(score);
    gameResult = null;
    sound.click();
    refreshLegalAndStatus();
  }

  function restart() {
    if (online) {
      if (net.isHost) newOnlineGame();
      return;
    }
    resetGame();
  }

  function resetGame() {
    cancelAI();
    ensureCanvas();
    state = createInitialState();
    undoStack = [];
    posCounts = new Map([[state.key, 1]]);
    sanMoves = [];
    historyScroll = 0;
    selectedSq = -1;
    lastMove = null;
    pendingPromo = null;
    dragInfo = null;
    slideAnim = null;
    gameResult = null;
    score = 0;
    scores = { w: 0, b: 0 };
    offer = null;
    sentAt = 0;
    mateBonus = Infinity;
    onScore(0);
    refreshLegalAndStatus();
  }

  // ---------- Online ----------
  const storeKey = () => `spielzone_chess_${net.code}`;

  function buttonDisabled(id) {
    if (!online) return id === 'undo' && undoStack.length === 0;
    if (id === 'flip') return false;
    if (!synced || !myKey() || offer) return true;
    if (id === 'undo') return !(net.isHost ? undoStack.length : canUndoRemote);
    return false;
  }

  function offerButtons() {
    if (!offer || !synced || !myKey() || offer.by === myKey()) return null;
    const box = L.social;
    const w = (box.w - 6) / 2;
    const y = L.portrait ? box.y : box.y + 27;
    const h = L.portrait ? box.h : 36;
    return { yes: { x: box.x, y, w, h }, no: { x: box.x + w + 6, y, w, h } };
  }

  function reportScore() {
    onScore(scores[myKey()] || 0);
  }

  function playResultSound(winner) {
    if (!winner || !myKey()) sound.click();
    else if (myKey() === colorKey(winner)) sound.powerup();
    else sound.gameover();
  }

  function snapshot() {
    return {
      game: gameNo,
      board: Array.from(state.board),
      turn: state.turn,
      castling: state.castling,
      ep: state.ep,
      halfmove: state.halfmove,
      fullmove: state.fullmove,
      san: sanMoves,
      lastMove,
      seats,
      scores,
      offer,
      canUndo: undoStack.length > 0,
      result: gameResult && { title: gameResult.title, subtitle: gameResult.subtitle, winner: gameResult.winner },
    };
  }

  // Host: send the position to everyone (or one player) and keep a copy for a reload of this tab.
  function publish(to) {
    const data = snapshot();
    net.send('chess.state', data, to);
    try {
      sessionStorage.setItem(storeKey(), JSON.stringify({ ...data, counts: [...posCounts] }));
    } catch {
      // storage full or blocked: a reload of the host then starts a new game
    }
  }

  function loadPosition(data) {
    state = {
      board: Int8Array.from(data.board),
      turn: data.turn,
      castling: data.castling,
      ep: data.ep,
      halfmove: data.halfmove,
      fullmove: data.fullmove,
      key: '',
    };
    state.key = computePosKey(state);
    legalMoves = generateLegalMoves(state, false);
  }

  // Guest: adopt the host's snapshot.
  function applySnapshot(data) {
    if (!data || !Array.isArray(data.board) || data.board.length !== 64 || !Array.isArray(data.san)) return;
    const before = { plies: sanMoves.length, game: gameNo, key: synced ? myKey() : null, over: Boolean(gameResult) };
    const changed = !synced || data.game !== gameNo || data.san.length !== sanMoves.length;
    loadPosition(data);
    sanMoves = data.san.slice();
    lastMove = data.lastMove;
    seats = data.seats;
    scores = data.scores;
    offer = data.offer;
    gameNo = data.game;
    canUndoRemote = data.canUndo;
    historyScroll = Math.max(0, Math.ceil(sanMoves.length / 2) - 7);
    if (changed) {
      sentAt = 0;
      selectedSq = -1;
      pendingPromo = null;
      dragInfo = null;
      slideAnim = null;
      const oneNewPly = synced && gameNo === before.game && sanMoves.length === before.plies + 1;
      if (oneNewPly && lastMove) {
        slideAnim = { piece: state.board[lastMove.to], fromSq: lastMove.from, toSq: lastMove.to, progress: 0, duration: 0.18 };
        moveSound(sanMoves[sanMoves.length - 1]);
      }
    }
    if (!data.result) gameResult = null;
    else if (!before.over) {
      gameResult = { ...data.result, age: synced ? 0 : 1, hidden: false };
      if (synced) playResultSound(data.result.winner);
    }
    const first = !synced;
    synced = true;
    if (first || myKey() !== before.key) flipped = myKey() === 'b';
    reportScore();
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
    const abandoned = seated && !seated.connected && (sanMoves.length === 0 || now - goneSince.get(seated.id) > 60000);
    if ((!seated || abandoned) && waiting) seats[other] = waiting.id;
    return before !== `${seats.w}|${seats.b}`;
  }

  function newOnlineGame() {
    // A rematch swaps colours.
    if (sanMoves.length >= 2) seats = { w: seats.b, b: seats.w };
    gameNo++;
    resetGame();
    updateSeats();
    flipped = myKey() === 'b';
    publish();
  }

  function undoFor(by) {
    handleUndo(state.turn === keyColor(by) && undoStack.length >= 2 ? 2 : 1);
  }

  // Undo and a new game need the other side's consent (the portal's restart button stays the host's).
  function requestAction(kind) {
    const mine = myKey();
    if (!mine || offer) return;
    sound.click();
    if (!net.isHost) {
      net.send('chess.offer', { kind }, hostId());
      return;
    }
    if (kind === 'new' && sanMoves.length === 0) {
      newOnlineGame();
      return;
    }
    offer = { kind, by: mine };
    publish();
  }

  function resolveOffer(by, accept) {
    if (!offer || offer.by === by) return;
    const { kind, by: asker } = offer;
    offer = null;
    if (accept && kind === 'new') {
      newOnlineGame();
      return;
    }
    if (accept) undoFor(asker);
    publish();
  }

  function answerOffer(accept) {
    if (net.isHost) resolveOffer(myKey(), accept);
    else net.send('chess.answer', { accept }, hostId());
  }

  function seatOf(id) {
    return seats.w === id ? 'w' : seats.b === id ? 'b' : null;
  }

  function hostListeners() {
    unsubscribe.push(
      net.on('chess.sync', (_, from) => {
        updateSeats();
        publish(from);
      }),
      net.on('chess.move', (data, from) => {
        const key = seatOf(from);
        const legal =
          data && key === colorKey(state.turn) && !gameResult && seats.w && seats.b &&
          data.game === gameNo && data.ply === sanMoves.length &&
          legalMoves.find((m) => m.from === data.from && m.to === data.to && m.promo === data.promo);
        if (!legal) {
          publish(from); // put the sender's board right
          return;
        }
        pendingPromo = null;
        commitMove(legal, true);
      }),
      net.on('chess.offer', (data, from) => {
        const by = seatOf(from);
        const kind = data?.kind;
        if (!by || offer || (kind !== 'undo' && kind !== 'new')) return;
        if (kind === 'undo' && undoStack.length === 0) return;
        offer = { kind, by };
        sound.click();
        publish();
      }),
      net.on('chess.answer', (data, from) => {
        const by = seatOf(from);
        if (by) resolveOffer(by, data?.accept === true);
      }),
      net.onPlayers(() => {
        updateSeats();
        publish();
      }),
    );
    // A seat abandoned for a long time passes to a spectator.
    netTimer = setInterval(() => {
      if (updateSeats()) publish();
    }, 5000);
  }

  function startOnline() {
    ensureCanvas();
    posCounts = new Map([[state.key, 1]]);
    legalMoves = generateLegalMoves(state, false);
    onScore(0);
    if (net.isHost) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storeKey()));
        if (saved) {
          loadPosition(saved);
          posCounts = new Map(saved.counts);
          sanMoves = saved.san;
          lastMove = saved.lastMove;
          seats = saved.seats;
          scores = saved.scores;
          gameNo = saved.game;
          gameResult = saved.result && { ...saved.result, age: 1, hidden: false };
          historyScroll = Math.max(0, Math.ceil(sanMoves.length / 2) - 7);
        }
      } catch {
        // unreadable copy: start fresh
      }
      synced = true;
      updateSeats();
      flipped = myKey() === 'b';
      reportScore();
      hostListeners();
      publish();
      return;
    }
    const ask = () => net.send('chess.sync', null, hostId());
    unsubscribe.push(
      net.on('chess.state', (data, from) => {
        if (from !== hostId()) return; // only the host speaks for the game
        applySnapshot(data);
      }),
      net.onPlayers((list) => {
        const here = Boolean(list.find((p) => p.isHost)?.connected);
        if (here && !hostWasHere) ask();
        hostWasHere = here;
      }),
    );
    netTimer = setInterval(() => {
      if (!synced) ask();
    }, 1000);
    ask();
  }

  function getCapturedAndMaterial() {
    const startCounts = [0, 8, 2, 2, 2, 1, 1];
    const wCurr = [0, 0, 0, 0, 0, 0, 0];
    const bCurr = [0, 0, 0, 0, 0, 0, 0];
    let diff = 0;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p > 0) {
        wCurr[p]++;
        diff += MAT_POINTS[p];
      } else if (p < 0) {
        bCurr[-p]++;
        diff -= MAT_POINTS[-p];
      }
    }
    // capByWhite = missing black pieces, ordered Q, R, B, N, P
    const capByWhite = [];
    const capByBlack = [];
    for (const t of [Q, R, B, N, P]) {
      for (let k = bCurr[t]; k < startCounts[t]; k++) capByWhite.push(-t);
      for (let k = wCurr[t]; k < startCounts[t]; k++) capByBlack.push(t);
    }
    return { capByWhite, capByBlack, diff };
  }

  // ---------- Overlays on the board ----------
  function getPromoPickerRects() {
    if (!pendingPromo) return [];
    const size = 8 * L.SQ;
    const w = Math.min(84, Math.floor((size - 24) / 4));
    const h = w + 16;
    const x = L.bx + (size - w * 4) / 2;
    const y = L.by + (size - h) / 2 + 12;
    return pendingPromo.options.map((mv, i) => ({ mv, x: x + i * w, y, w, h }));
  }

  function getResultRects() {
    const size = 8 * L.SQ;
    const w = Math.min(320, size - 32);
    const card = { x: L.bx + (size - w) / 2, y: L.by + (size - 190) / 2, w, h: 190 };
    const bw = (w - 36) / 2;
    return {
      card,
      again: { x: card.x + 12, y: card.y + 128, w: bw, h: 46 },
      view: { x: card.x + 24 + bw, y: card.y + 128, w: bw, h: 46 },
    };
  }

  const resultVisible = () => gameResult && !gameResult.hidden && gameResult.age > 0.55;

  function hitRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  // ---------- Input ----------
  function onPointerDown(e) {
    if (paused) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = pointerToCanvas(e, canvas, L.W, L.H);

    // 1. Promotion picker takes priority
    if (pendingPromo) {
      const picked = getPromoPickerRects().find((r) => hitRect(pt, r));
      if (picked) {
        playMove(picked.mv, false);
      } else {
        pendingPromo = null;
        selectedSq = -1;
        sound.click();
      }
      return;
    }

    // 2. Controls
    if (online) {
      const answer = offerButtons();
      if (answer && (hitRect(pt, answer.yes) || hitRect(pt, answer.no))) {
        sound.click();
        answerOffer(hitRect(pt, answer.yes));
        return;
      }
    }
    for (const mb of online ? [] : L.modeBtns) {
      if (hitRect(pt, mb)) {
        if (modeIdx !== mb.modeIdx) {
          cancelAI();
          modeIdx = mb.modeIdx;
          selectedSq = -1;
          dragInfo = null;
          sound.click();
          if (gameResult) restart();
          else maybeScheduleAI();
        }
        return;
      }
    }
    for (const b of L.buttons) {
      if (hitRect(pt, b)) {
        if (b.id === 'flip') {
          flipped = !flipped;
          sound.click();
        } else if (online) {
          if (!buttonDisabled(b.id)) requestAction(b.id === 'undo' ? 'undo' : 'new');
        } else if (b.id === 'undo') handleUndo();
        else {
          sound.click();
          restart();
        }
        return;
      }
    }

    if (gameResult) {
      if (!resultVisible()) return;
      const r = getResultRects();
      if (hitRect(pt, r.again) && (!online || myKey())) {
        sound.click();
        if (!online) restart();
        else if (offer && offer.by !== myKey()) answerOffer(true);
        else requestAction('new');
      } else if (hitRect(pt, r.view)) {
        sound.click();
        gameResult.hidden = true;
      }
      return;
    }

    if (!canMove()) return;

    // 3. Board (tap-to-move and drag-and-drop)
    const sq = pixelToSquare(pt.x, pt.y);
    if (sq === -1) {
      selectedSq = -1;
      return;
    }

    const piece = state.board[sq];
    const isOwnPiece = piece !== 0 && Math.sign(piece) === state.turn;

    if (selectedSq !== -1 && selectedSq !== sq && tryAttemptMove(selectedSq, sq, true)) return;

    if (isOwnPiece) {
      const wasAlreadySelected = selectedSq === sq;
      selectedSq = sq;
      sound.click();
      dragInfo = {
        sq,
        piece,
        startX: pt.x,
        startY: pt.y,
        x: pt.x,
        y: pt.y,
        active: false,
        touch: e.pointerType === 'touch',
        wasAlreadySelected,
        pointerId: e.pointerId,
      };
      canvas.setPointerCapture?.(e.pointerId);
    } else {
      selectedSq = -1;
    }
  }

  function onPointerMove(e) {
    const pt = pointerToCanvas(e, canvas, L.W, L.H);
    if (dragInfo && dragInfo.pointerId === e.pointerId) {
      dragInfo.x = pt.x;
      dragInfo.y = pt.y;
      const threshold = dragInfo.touch ? 12 : 5;
      if (!dragInfo.active && Math.hypot(pt.x - dragInfo.startX, pt.y - dragInfo.startY) > threshold) {
        dragInfo.active = true;
      }
      canvas.style.cursor = dragInfo.active ? 'grabbing' : 'grab';
      return;
    }

    hoverBtn = null;
    for (const b of [...(online ? [] : L.modeBtns), ...L.buttons]) {
      if (hitRect(pt, b)) {
        hoverBtn = b.id;
        break;
      }
    }
    let cursor = 'default';
    if (pendingPromo) {
      if (getPromoPickerRects().some((r) => hitRect(pt, r))) cursor = 'pointer';
    } else if (hoverBtn) {
      cursor = 'pointer';
    } else if (resultVisible()) {
      const r = getResultRects();
      if (hitRect(pt, r.again) || hitRect(pt, r.view)) cursor = 'pointer';
    } else if (canMove()) {
      const sq = pixelToSquare(pt.x, pt.y);
      if (sq !== -1) {
        const p = state.board[sq];
        if (p !== 0 && Math.sign(p) === state.turn) cursor = 'grab';
        else if (selectedSq !== -1 && legalMoves.some((m) => m.from === selectedSq && m.to === sq)) cursor = 'pointer';
      }
    }
    canvas.style.cursor = cursor;
  }

  function onPointerUp(e) {
    if (!dragInfo || dragInfo.pointerId !== e.pointerId) return;
    const pt = pointerToCanvas(e, canvas, L.W, L.H);
    const info = dragInfo;
    dragInfo = null;
    canvas.releasePointerCapture?.(e.pointerId);
    canvas.style.cursor = 'default';
    if (paused) return;

    if (info.active) {
      const targetSq = pixelToSquare(pt.x, pt.y);
      if (targetSq !== -1 && targetSq !== info.sq) tryAttemptMove(info.sq, targetSq, false);
    } else if (info.wasAlreadySelected) {
      selectedSq = -1;
    }
  }

  function onPointerCancel() {
    dragInfo = null;
    canvas.style.cursor = 'default';
  }

  function onWheel(e) {
    if (L.portrait) return;
    const pt = pointerToCanvas(e, canvas, L.W, L.H);
    if (hitRect(pt, L.histBox)) {
      e.preventDefault();
      const maxScroll = Math.max(0, Math.ceil(sanMoves.length / 2) - 7);
      historyScroll = Math.max(0, Math.min(maxScroll, historyScroll + (e.deltaY > 0 ? 1 : -1)));
    }
  }

  // ---------- Canvas / layout ----------
  const listeners = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', onPointerUp],
    ['pointercancel', onPointerCancel],
    ['lostpointercapture', onPointerCancel],
  ];

  function removeCanvas() {
    if (!canvas) return;
    for (const [type, fn] of listeners) canvas.removeEventListener(type, fn);
    canvas.removeEventListener('wheel', onWheel);
    canvas.remove();
    canvas = null;
  }

  // (Re)build the canvas when the stage shape changes, e.g. after rotating the phone.
  function ensureCanvas() {
    if (canvas && (!container.clientWidth || !container.clientHeight)) return;
    const next = buildLayout(container);
    if (canvas && next.key === L.key) return;
    removeCanvas();
    L = next;
    dragInfo = null;
    ({ canvas, ctx } = createHiDPICanvas(container, L.W, L.H));
    canvas.style.touchAction = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.userSelect = 'none';
    for (const [type, fn] of listeners) canvas.addEventListener(type, fn);
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  // ---------- Drawing ----------
  function text(str, x, y, { size = 13, weight = 600, color = '#e2e8f0', align = 'left', mono = false } = {}) {
    ctx.font = `${weight} ${size}px ${mono ? MONO_FONT : UI_FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panelBox(r, fill, radius = 8, stroke = 'rgba(255,255,255,0.07)') {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, radius);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawBoard(nowSec) {
    const { SQ, bx, by, portrait } = L;
    const size = 8 * SQ;
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, L.W, L.H);

    if (!portrait) drawBevelBlock(ctx, 18, 18, 524, 524, '#1b2230', 12, 5);
    ctx.fillStyle = '#0e121a';
    ctx.beginPath();
    ctx.roundRect(bx - 3, by - 3, size + 6, size + 6, 4);
    ctx.fill();

    const inCheck = isInCheck();
    const kingSq = findKing(state.board, state.turn);
    const selTargets = selectedSq !== -1 ? legalMoves.filter((m) => m.from === selectedSq) : [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = (r << 3) | c;
        const { x, y } = boardToPixel(sq);
        const isLight = ((r + c) & 1) === 0;
        const sqGrad = ctx.createLinearGradient(x, y, x + SQ, y + SQ);
        sqGrad.addColorStop(0, isLight ? '#d7dde6' : '#4a5568');
        sqGrad.addColorStop(1, isLight ? '#c4ccd8' : '#3b4454');
        ctx.fillStyle = sqGrad;
        ctx.fillRect(x, y, SQ, SQ);

        if (lastMove && (sq === lastMove.from || sq === lastMove.to)) {
          ctx.fillStyle = isLight ? 'rgba(245, 158, 11, 0.45)' : 'rgba(251, 191, 36, 0.4)';
          ctx.fillRect(x, y, SQ, SQ);
        }
        if (sq === selectedSq) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.fillRect(x, y, SQ, SQ);
          ctx.strokeStyle = '#56c2f0';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 1.25, y + 1.25, SQ - 2.5, SQ - 2.5);
        }
        if (inCheck && sq === kingSq) {
          const pulse = 0.75 + 0.2 * Math.sin(nowSec * 7);
          const cg = ctx.createRadialGradient(x + SQ / 2, y + SQ / 2, 4, x + SQ / 2, y + SQ / 2, SQ * 0.66);
          cg.addColorStop(0, `rgba(220, 38, 38, ${pulse})`);
          cg.addColorStop(1, 'rgba(220, 38, 38, 0.3)');
          ctx.fillStyle = cg;
          ctx.fillRect(x, y, SQ, SQ);
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 1.5, y + 1.5, SQ - 3, SQ - 3);
        }
      }
    }

    // Coordinates: in the bezel on desktop, inside the edge squares on phones
    for (let i = 0; i < 8; i++) {
      const file = FILES[flipped ? 7 - i : i];
      const rank = String(flipped ? i + 1 : 8 - i);
      const mid = i * SQ + SQ / 2;
      if (portrait) {
        const opts = (light) => ({ size: 11, weight: 700, color: light ? '#475569' : '#cbd5e1', mono: true });
        text(rank, bx + 2, by + i * SQ + 8, opts(i % 2 === 0));
        text(file, bx + (i + 1) * SQ - 3, by + size - 7, { ...opts(i % 2 === 1), align: 'right' });
      } else {
        const opts = { size: 11, color: '#7b869a', align: 'center', mono: true };
        text(file, bx + mid, by + size + 12, opts);
        text(file, bx + mid, by - 12, opts);
        text(rank, bx - 12, by + mid, opts);
        text(rank, bx + size + 12, by + mid, opts);
      }
    }

    // Legal move indicators
    for (const mv of selTargets) {
      if (mv.promo && mv.promo !== Q) continue;
      const { x, y } = boardToPixel(mv.to);
      if (mv.cap !== 0 || mv.flag === 'ep') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, SQ * 0.43, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, SQ * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#56c2f0';
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, SQ * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let sq = 0; sq < 64; sq++) {
      const p = state.board[sq];
      if (p === 0) continue;
      if (dragInfo && dragInfo.active && dragInfo.sq === sq) continue;
      if (slideAnim && slideAnim.toSq === sq) continue;
      const { x, y } = boardToPixel(sq);
      drawStauntonPiece(ctx, p, x + SQ / 2, y + SQ / 2, SQ, false);
    }

    if (slideAnim) {
      const t = Math.min(1, slideAnim.progress / slideAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const pFrom = boardToPixel(slideAnim.fromSq);
      const pTo = boardToPixel(slideAnim.toSq);
      const cx = pFrom.x + (pTo.x - pFrom.x) * ease + SQ / 2;
      const cy = pFrom.y + (pTo.y - pFrom.y) * ease + SQ / 2 - Math.sin(ease * Math.PI) * 5;
      drawStauntonPiece(ctx, slideAnim.piece, cx, cy, SQ, true);
    }

    if (dragInfo && dragInfo.active) {
      const hovSq = pixelToSquare(dragInfo.x, dragInfo.y);
      if (hovSq !== -1 && legalMoves.some((m) => m.from === dragInfo.sq && m.to === hovSq)) {
        const { x, y } = boardToPixel(hovSq);
        ctx.strokeStyle = '#56c2f0';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, SQ - 3, SQ - 3);
      }
      // On touch the piece floats above the finger so it stays visible
      const lift = dragInfo.touch ? SQ * 0.8 : 6;
      drawStauntonPiece(ctx, dragInfo.piece, dragInfo.x, dragInfo.y - lift, SQ * (dragInfo.touch ? 1.3 : 1.12), true);
    }

    if (pendingPromo) drawPromoPicker();
    if (resultVisible()) drawResult();
  }

  function drawPromoPicker() {
    const { SQ, bx, by } = L;
    ctx.fillStyle = 'rgba(7, 10, 15, 0.66)';
    ctx.fillRect(bx, by, 8 * SQ, 8 * SQ);
    const rects = getPromoPickerRects();
    const first = rects[0];
    drawBevelBlock(ctx, first.x - 8, first.y - 34, first.w * 4 + 16, first.h + 42, '#1e2533', 12, 5);
    text('Umwandeln in …', bx + 4 * SQ, first.y - 17, { size: 14, align: 'center' });
    const names = { [Q]: 'Dame', [R]: 'Turm', [B]: 'Läufer', [N]: 'Springer' };
    for (const r of rects) {
      panelBox({ x: r.x + 2, y: r.y + 2, w: r.w - 4, h: r.h - 4 }, '#2f3a4f', 8);
      drawStauntonPiece(ctx, pendingPromo.side * r.mv.promo, r.x + r.w / 2, r.y + r.w / 2 - 1, r.w * 0.86, false);
      text(names[r.mv.promo], r.x + r.w / 2, r.y + r.h - 13, { size: 12, align: 'center', color: '#cbd5e1' });
    }
  }

  function drawResult() {
    const { SQ, bx, by } = L;
    const r = getResultRects();
    ctx.save();
    ctx.globalAlpha = Math.min(1, (gameResult.age - 0.55) * 5);
    ctx.fillStyle = 'rgba(10, 11, 14, 0.55)';
    ctx.fillRect(bx, by, 8 * SQ, 8 * SQ);
    panelBox(r.card, '#17191e', 14, 'rgba(255,255,255,0.14)');
    const cx = r.card.x + r.card.w / 2;
    const accent = gameResult.winner === 1 ? '#56c2f0' : gameResult.winner === -1 ? '#fb7185' : '#fbbf24';
    text(gameResult.title, cx, r.card.y + 36, { size: 24, color: '#eef0f5', align: 'center' });
    text(fit(gameResult.subtitle, r.card.w - 24, 14), cx, r.card.y + 68, { size: 14, weight: 500, color: accent, align: 'center' });
    const moves = Math.ceil(sanMoves.length / 2);
    const points = online ? scores[myKey()] || 0 : score;
    text(`${moves} Züge · ${points} Punkte`, cx, r.card.y + 96, { size: 13, weight: 500, color: '#8e929c', align: 'center' });
    let againLabel = 'Neue Partie';
    if (online) {
      againLabel = !myKey() ? 'Du schaust zu' : !offer ? 'Revanche' : offer.by === myKey() ? 'Gefragt …' : 'Annehmen';
    }
    drawBevelBlock(ctx, r.again.x, r.again.y, r.again.w, r.again.h, online && !myKey() ? '#1c2331' : '#56c2f0', 9, 2);
    text(againLabel, r.again.x + r.again.w / 2, r.again.y + r.again.h / 2, { size: 14, color: online && !myKey() ? '#a1a6b3' : '#07131a', align: 'center' });
    drawBevelBlock(ctx, r.view.x, r.view.y, r.view.w, r.view.h, '#283244', 9, 2);
    text('Brett ansehen', r.view.x + r.view.w / 2, r.view.y + r.view.h / 2, { size: 14, align: 'center' });
    ctx.restore();
  }

  function fit(str, maxWidth, size) {
    ctx.font = `600 ${size}px ${UI_FONT}`;
    if (ctx.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
    return `${out}…`;
  }

  function onlineStatus() {
    const inCheck = synced && !gameResult && isInCheck();
    const mine = myKey();
    const side = colorKey(state.turn);
    let title = mine === side ? 'Du bist am Zug' : `${nameOf(state.turn)} ist am Zug`;
    let sub = mine ? `Du spielst ${mine === 'w' ? 'Weiß' : 'Schwarz'}` : 'Du schaust zu';
    let dot = state.turn === 1 ? '#f8fafc' : '#64748b';
    let right = mine ? sub : 'Zuschauer';
    const opponent = mine && playerOf(seats[mine === 'w' ? 'b' : 'w']);
    if (!synced) {
      title = 'Verbinde …';
      sub = 'Warte auf den Host';
      right = '';
    } else if (gameResult) {
      title = gameResult.title;
      sub = gameResult.subtitle;
      right = sub;
      dot = '#56c2f0';
    } else if (!seats.w || !seats.b) {
      title = 'Warte auf Gegner';
    } else if (sentAt) {
      title = 'Sende Zug …';
    }
    if (inCheck) {
      sub = 'SCHACH!';
      right = sub;
      dot = '#ef4444';
    }
    if (opponent && !opponent.connected) {
      sub = `${opponent.name} ist getrennt`;
      right = sub;
    }
    if (offer && mine) {
      const what = offer.kind === 'undo' ? 'Zug zurück?' : 'Neue Partie?';
      sub = offer.by === mine ? `${what} Warte auf Antwort` : `${nameOf(keyColor(offer.by))}: ${what}`;
      right = sub;
    }
    return { title, sub, dot, inCheck, hint: right };
  }

  function statusInfo() {
    if (online) return onlineStatus();
    const inCheck = !gameResult && isInCheck();
    let title = state.turn === 1 ? 'Weiß am Zug' : 'Schwarz am Zug';
    let sub = MODES[modeIdx].label;
    let dot = state.turn === 1 ? '#f8fafc' : '#64748b';
    if (gameResult) {
      title = gameResult.title;
      sub = gameResult.subtitle;
      dot = '#56c2f0';
    } else if (aiThinking) {
      title = `KI denkt${'.'.repeat(1 + (Math.floor(performance.now() / 300) % 3))}`;
      dot = '#56c2f0';
    }
    const hint = !gameResult && sanMoves.length === 0 ? (isTouch() ? 'Figur antippen' : 'Figur anklicken oder ziehen') : '';
    if (hint) sub = `${sub} · ${hint}`;
    if (inCheck) {
      sub = `SCHACH! ${state.turn === 1 ? 'Weiß' : 'Schwarz'} muss reagieren`;
      dot = '#ef4444';
    }
    return { title, sub, dot, inCheck, hint };
  }

  function drawStatus() {
    const box = L.status;
    const { title, sub, dot, inCheck, hint } = statusInfo();
    panelBox(box, inCheck ? '#2a1015' : '#0d1118', 8, inCheck ? '#dc2626' : 'rgba(255,255,255,0.08)');
    const dotY = L.portrait ? box.y + box.h / 2 : box.y + 19;
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(box.x + 15, dotY, L.portrait ? 6 : 5, 0, Math.PI * 2);
    ctx.fill();
    const subColor = inCheck ? '#fda4af' : '#8b95a7';
    const second = online ? sub : inCheck ? 'SCHACH!' : gameResult ? sub : hint || MODES[modeIdx].label;
    if (!L.portrait) {
      text(fit(title, box.w - 34, 13.5), box.x + 27, box.y + 19, { size: 13.5, weight: 700, color: '#f1f5f9' });
      text(fit(second, box.w - 24, 11), box.x + 15, box.y + 37, { size: 11, color: subColor });
    } else if (L.compact) {
      const right = fit(online ? hint : second, box.w / 2, 12);
      text(fit(title, box.w / 2 - 36, 15), box.x + 30, box.y + box.h / 2, { size: 15, weight: 700, color: '#f1f5f9' });
      text(right, box.x + box.w - 10, box.y + box.h / 2, { size: 12, color: subColor, align: 'right' });
    } else {
      text(fit(title, box.w - 40, 16), box.x + 30, box.y + 15, { size: 16, weight: 700, color: '#f1f5f9' });
      text(fit(sub, box.w - 40, 12.5), box.x + 30, box.y + 32, { size: 12.5, color: subColor });
    }
  }

  // Online replacement for the level buttons: who plays, or a question to answer.
  function drawSocial() {
    const box = L.social;
    const answer = offerButtons();
    if (answer) {
      if (!L.portrait) {
        const what = offer.kind === 'undo' ? 'Zug zurücknehmen?' : 'Neue Partie?';
        text(what, box.x + box.w / 2, box.y + 12, { size: 12, align: 'center' });
      }
      for (const [rect, label, fill] of [[answer.yes, 'Annehmen', '#56c2f0'], [answer.no, 'Ablehnen', '#283244']]) {
        drawBevelBlock(ctx, rect.x, rect.y, rect.w, rect.h, fill, 7, 2);
        const what = L.portrait && label === 'Annehmen' ? (offer.kind === 'undo' ? 'Zug zurück: Ja' : 'Neue Partie: Ja') : label;
        text(what, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5, { size: L.portrait ? 14 : 11.5, color: fill === '#56c2f0' ? '#07131a' : '#eef0f5', align: 'center' });
      }
      return;
    }
    const rows = [1, -1].map((color) => ({
      label: color === 1 ? 'Weiß' : 'Schwarz',
      name: synced ? nameOf(color) : '…',
      mine: synced && myKey() === colorKey(color),
      turn: synced && !gameResult && state.turn === color,
    }));
    rows.forEach((row, i) => {
      const r = L.portrait
        ? { x: box.x + i * 194, y: box.y, w: 190, h: box.h }
        : { x: box.x, y: box.y + i * 33, w: box.w, h: 30 };
      panelBox(r, row.turn ? '#17303d' : '#0e121a', 8, row.turn ? '#56c2f0' : 'rgba(255,255,255,0.07)');
      const size = L.portrait ? 13 : 11.5;
      const who = row.mine ? `${row.name} (du)` : row.name;
      if (L.portrait) {
        text(row.label, r.x + 10, r.y + 13, { size: 12, color: '#8b95a7' });
        text(fit(who, r.w - 20, 14), r.x + 10, r.y + 31, { size: 14, color: '#f1f5f9' });
      } else {
        text(row.label, r.x + 8, r.y + r.h / 2, { size: 11, color: '#8b95a7' });
        text(fit(who, r.w - 68, size), r.x + 62, r.y + r.h / 2, { size, color: '#f1f5f9' });
      }
    });
  }

  function drawButtons() {
    const size = L.portrait ? 14 : 11.5;
    if (online) drawSocial();
    for (const mb of online ? [] : L.modeBtns) {
      const active = modeIdx === mb.modeIdx;
      drawBevelBlock(ctx, mb.x, mb.y, mb.w, mb.h, active ? '#17303d' : hoverBtn === mb.id ? '#252e3f' : '#1c2331', 7, 2);
      if (active) {
        ctx.strokeStyle = '#56c2f0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(mb.x + 0.5, mb.y + 0.5, mb.w - 1, mb.h - 1, 6.5);
        ctx.stroke();
      }
      text(mb.label, mb.x + mb.w / 2, mb.y + mb.h / 2 + 0.5, { size, color: active ? '#56c2f0' : '#cbd5e1', align: 'center' });
    }
    for (const b of L.buttons) {
      const disabled = buttonDisabled(b.id);
      const hovered = hoverBtn === b.id && !disabled;
      const fill = hovered ? '#283244' : '#1c2331';
      drawBevelBlock(ctx, b.x, b.y, b.w, b.h, fill, 7, disabled ? 0 : 2);
      text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, { size, color: disabled ? '#4b5563' : '#e2e8f0', align: 'center' });
    }
  }

  function drawCapturedRow(list, x, y, pieceSize, maxWidth) {
    const step = Math.min(pieceSize * 0.7, (maxWidth - pieceSize) / Math.max(1, list.length - 1));
    list.forEach((p, i) => drawStauntonPiece(ctx, p, x + pieceSize / 2 + i * step, y, pieceSize, false));
  }

  function drawPortraitExtras() {
    if (L.compact) return;
    const { capByWhite, capByBlack, diff } = getCapturedAndMaterial();
    const rows = [
      { box: L.capTop, white: flipped },
      { box: L.capBottom, white: !flipped },
    ];
    for (const { box, white } of rows) {
      const list = white ? capByWhite : capByBlack;
      const lead = white ? diff : -diff;
      panelBox(box, '#232b3a', 6);
      text(white ? 'Weiß' : 'Schwarz', box.x + 8, box.y + 11.5, { size: 12, color: '#aab3c2' });
      drawCapturedRow(list, box.x + 64, box.y + 11, 21, box.w - 110);
      if (lead > 0) text(`+${lead}`, box.x + box.w - 8, box.y + 11.5, { size: 13, color: '#56c2f0', align: 'right', mono: true });
    }

    const h = L.histBox;
    panelBox(h, '#0e121a', 6);
    ctx.font = `600 13px ${MONO_FONT}`;
    let line = '';
    for (let i = Math.ceil(sanMoves.length / 2) - 1; i >= 0; i--) {
      const part = `${i + 1}. ${sanMoves[i * 2]} ${sanMoves[i * 2 + 1] || ''}`.trim();
      const candidate = line ? `${part}  ${line}` : part;
      if (ctx.measureText(candidate).width > h.w - 16) break;
      line = candidate;
    }
    text(line || 'Noch keine Züge', h.x + 8, h.y + h.h / 2 + 0.5, { size: 13, color: line ? '#e2e8f0' : '#64748b', mono: true });
  }

  function drawSidePanel() {
    const { panel, capBox, histBox } = L;
    drawBevelBlock(ctx, panel.x, panel.y, panel.w, panel.h, '#141923', 12, 4);

    const { capByWhite, capByBlack, diff } = getCapturedAndMaterial();
    panelBox(capBox, '#0e121a');
    const heads = [
      { label: 'Weiß hat geschlagen', list: capByWhite, lead: diff, y: 14, color: '#56c2f0' },
      { label: 'Schwarz hat geschlagen', list: capByBlack, lead: -diff, y: 60, color: '#fb7185' },
    ];
    for (const row of heads) {
      text(row.label, capBox.x + 8, capBox.y + row.y, { size: 10.5, color: '#8b95a7' });
      if (row.lead > 0) text(`+${row.lead}`, capBox.x + capBox.w - 8, capBox.y + row.y, { size: 11, weight: 700, color: row.color, align: 'right', mono: true });
      if (row.list.length) drawCapturedRow(row.list, capBox.x + 3, capBox.y + row.y + 18, 21, capBox.w - 6);
      else text('—', capBox.x + 10, capBox.y + row.y + 18, { size: 11, color: '#3f4756' });
    }

    panelBox(histBox, '#0e121a');
    text('ZUGVERLAUF', histBox.x + 10, histBox.y + 14, { size: 10.5, color: '#8b95a7' });
    const totalRows = Math.ceil(sanMoves.length / 2);
    text(`${totalRows} Züge`, histBox.x + histBox.w - 10, histBox.y + 14, { size: 10.5, color: '#566175', align: 'right' });
    const visibleRows = 7;
    const startRow = Math.max(0, Math.min(historyScroll, totalRows - visibleRows));
    const mono = { size: 12, weight: 500, mono: true };
    if (totalRows === 0) text('1. …', histBox.x + 10, histBox.y + 38, { ...mono, color: '#475163' });
    for (let r = 0; r < visibleRows && startRow + r < totalRows; r++) {
      const idx = startRow + r;
      const y = histBox.y + 36 + r * 21;
      if (idx === totalRows - 1) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
        ctx.fillRect(histBox.x + 5, y - 9.5, histBox.w - 10, 19);
      }
      text(`${idx + 1}.`, histBox.x + 10, y, { ...mono, color: '#64748b' });
      text(sanMoves[idx * 2] || '', histBox.x + 40, y, mono);
      text(sanMoves[idx * 2 + 1] || '', histBox.x + 112, y, { ...mono, color: '#cbd5e1' });
    }
  }

  function render(nowSec) {
    if (!L.portrait) {
      drawBoard(nowSec);
      drawSidePanel();
    } else {
      drawBoard(nowSec);
      drawPortraitExtras();
    }
    drawStatus();
    drawButtons();
  }

  function loop(now) {
    if (destroyed) return;
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!paused) {
      if (slideAnim) {
        slideAnim.progress += dt;
        if (slideAnim.progress >= slideAnim.duration) slideAnim = null;
      }
      if (gameResult) gameResult.age += dt;
    }

    if (sentAt && now - sentAt > 2000) {
      sentAt = 0; // no answer: ask for the real position
      net.send('chess.sync', null, hostId());
    }

    if (canvas) render(now / 1000);
    rafId = requestAnimationFrame(loop);
  }

  if (online) startOnline();
  else restart();
  const resizeObserver = new ResizeObserver(() => ensureCanvas());
  resizeObserver.observe(container);
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      const next = Boolean(v);
      if (next === paused) return;
      paused = next;
      if (paused) {
        cancelAI();
        dragInfo = null;
      } else {
        maybeScheduleAI();
      }
    },
    destroy() {
      destroyed = true;
      clearInterval(netTimer);
      for (const off of unsubscribe) off();
      cancelAI();
      worker?.terminate();
      worker = null;
      resizeObserver.disconnect();
      cancelAnimationFrame(rafId);
      removeCanvas();
    },
  };
}
