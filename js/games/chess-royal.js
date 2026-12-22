// Chess Royal — 100% Legal Chess Engine, Alpha-Beta + Quiescence AI & 3D Vector Staunton Pieces
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  drawOverlayCard,
} from './engine.js';

const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const PIECE_VAL = [0, 100, 320, 330, 500, 900, 20000];
const MAT_POINTS = [0, 1, 3, 3, 5, 9, 0];
const SAN_LETTER = ['', '', 'N', 'B', 'R', 'Q', 'K'];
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
    if (
      (epC > 0 && st.board[pawnRow * 8 + epC - 1] === myPawn) ||
      (epC < 7 && st.board[pawnRow * 8 + epC + 1] === myPawn)
    ) {
      epKey = st.ep;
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
  const minors = [];
  for (let i = 0; i < 64; i++) {
    const t = Math.abs(board[i]);
    if (t === 0 || t === K) continue;
    if (t === P || t === R || t === Q) return false;
    minors.push({ piece: board[i], type: t, sq: i });
  }
  if (minors.length <= 1) return true; // K vs K, K+N vs K, K+B vs K
  if (minors.length === 2) {
    const [a, b] = minors;
    // K+B vs K+B with bishops on same square color
    if (a.type === B && b.type === B && Math.sign(a.piece) !== Math.sign(b.piece)) {
      const colorA = ((a.sq >> 3) + (a.sq & 7)) & 1;
      const colorB = ((b.sq >> 3) + (b.sq & 7)) & 1;
      if (colorA === colorB) return true;
    }
  }
  return false;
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

function findBestAIMove(rootState, level, posHistoryCounts) {
  // Leicht: depth 2, no quiescence; Mittel: depth 3 + q; Stark: depth 4 + q
  const maxDepth = level === 0 ? 2 : level === 1 ? 3 : 4;
  const useQuiesce = level >= 1;
  const noiseAmp = level === 0 ? 18 : level === 1 ? 5 : 0;
  const killers = Array.from({ length: 16 }, () => [-1, -1]);

  function quiesce(st, alpha, beta, qDepth) {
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
    if (ply > 0) {
      if (st.halfmove >= 100 || isInsufficientMaterial(st.board)) return 0;
      const key = computePosKey(st);
      if ((posHistoryCounts.get(key) || 0) >= 2) return 0;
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

  let bestMove = rootMoves[0];
  let bestVal = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (let i = 0; i < rootMoves.length; i++) {
    const mv = rootMoves[i];
    const next = applyMoveRaw(rootState, mv, true);
    let val;
    if ((posHistoryCounts.get(next.key) || 0) >= 2) {
      val = 0;
    } else {
      val = -negamax(next, maxDepth - 1, -beta, -Math.max(-18000, alpha - noiseAmp), 1);
    }
    if (noiseAmp > 0) val += (Math.random() * 2 - 1) * noiseAmp;
    if (val > bestVal) {
      bestVal = val;
      bestMove = mv;
    }
    if (val > alpha) alpha = val;
  }
  return bestMove;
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
    bodyGrad.addColorStop(0, '#5a687d');
    bodyGrad.addColorStop(0.28, '#2d3748');
    bodyGrad.addColorStop(0.72, '#151b26');
    bodyGrad.addColorStop(1, '#090c12');
  }

  const strokeCol = side > 0 ? '#232a36' : '#8b9bb4';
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

export function mountChessRoyal(container, { onScore = () => {}, getBest = () => 0, sound }) {
  const W = 780;
  const H = 560;
  const { canvas, ctx } = createHiDPICanvas(container, W, H);
  canvas.style.touchAction = 'none';
  canvas.style.webkitUserSelect = 'none';
  canvas.style.userSelect = 'none';

  const SQ = 60;
  const BOARD_X = 40;
  const BOARD_Y = 40;
  const PANEL_X = 556;
  const PANEL_Y = 18;
  const PANEL_W = 206;
  const PANEL_H = 524;

  const MODES = [
    { id: 0, label: 'KI Leicht', ai: true, level: 0, mateBonus: 500 },
    { id: 1, label: 'KI Mittel', ai: true, level: 1, mateBonus: 1000 },
    { id: 2, label: 'KI Stark', ai: true, level: 2, mateBonus: 2000 },
    { id: 3, label: '2 Spieler', ai: false, level: 0, mateBonus: 500 },
  ];

  let modeIdx = 1; // Default: vs KI Mittel
  let flipped = false;
  let paused = false;
  let destroyed = false;

  let state = createInitialState();
  let legalMoves = [];
  let undoStack = [];
  let posCounts = new Map();
  let sanMoves = []; // array of strings ['e4', 'e5', ...]
  let historyScroll = 0;

  let selectedSq = -1;
  let lastMove = null; // { from, to }
  let pendingPromo = null; // { from, to, options: [mvQ, mvR, mvB, mvN] }
  let dragInfo = null; // { sq, piece, startX, startY, x, y, active, pointerId }
  let slideAnim = null; // { piece, fromSq, toSq, progress, duration }

  let aiThinking = false;
  let aiTimer = null;
  let searchToken = 0;

  let gameResult = null; // { over: true, title, subtitle, winner }
  let score = 0;
  let hoverBtn = null;
  let rafId = 0;
  let lastTime = 0;

  // UI Rects in side panel
  const modeBtns = MODES.map((m, i) => ({
    id: `mode-${i}`,
    modeIdx: i,
    label: m.label,
    x: PANEL_X + 12 + (i % 2) * 93,
    y: PANEL_Y + 72 + Math.floor(i / 2) * 34,
    w: 89,
    h: 29,
  }));

  const actionBtns = [
    { id: 'undo', label: '↶ Zurück', x: PANEL_X + 12, y: PANEL_Y + 146, w: 89, h: 30 },
    { id: 'flip', label: '⇅ Drehen', x: PANEL_X + 105, y: PANEL_Y + 146, w: 89, h: 30 },
  ];

  const histBox = {
    x: PANEL_X + 12,
    y: PANEL_Y + 294,
    w: PANEL_W - 24,
    h: 184,
  };

  const newGameBtn = {
    id: 'restart',
    label: 'Neue Partie',
    x: PANEL_X + 12,
    y: PANEL_Y + 486,
    w: PANEL_W - 24,
    h: 28,
  };

  function isAITurn() {
    return MODES[modeIdx].ai && state.turn === -1 && !gameResult;
  }

  function boardToPixel(sq) {
    const r = sq >> 3;
    const c = sq & 7;
    const dr = flipped ? 7 - r : r;
    const dc = flipped ? 7 - c : c;
    return { x: BOARD_X + dc * SQ, y: BOARD_Y + dr * SQ };
  }

  function pixelToSquare(px, py) {
    if (px < BOARD_X || px >= BOARD_X + 8 * SQ || py < BOARD_Y || py >= BOARD_Y + 8 * SQ) {
      return -1;
    }
    const dc = Math.floor((px - BOARD_X) / SQ);
    const dr = Math.floor((py - BOARD_Y) / SQ);
    const r = flipped ? 7 - dr : dr;
    const c = flipped ? 7 - dc : dc;
    return (r << 3) | c;
  }

  function refreshLegalAndStatus() {
    legalMoves = generateLegalMoves(state, false);
    const kingSq = findKing(state.board, state.turn);
    const inCheck = kingSq !== -1 && isSquareAttacked(state.board, kingSq, -state.turn);

    if (legalMoves.length === 0) {
      if (inCheck) {
        const whiteWon = state.turn === -1;
        if (whiteWon || !MODES[modeIdx].ai) {
          score += MODES[modeIdx].mateBonus;
          onScore(score);
          sound.powerup();
        } else {
          sound.gameover();
        }
        gameResult = {
          title: 'Schachmatt!',
          subtitle: whiteWon ? 'Weiß gewinnt die Partie' : 'Schwarz gewinnt die Partie',
          winner: whiteWon ? 1 : -1,
        };
      } else {
        sound.gameover();
        gameResult = {
          title: 'Patt · Remis',
          subtitle: 'Keine legalen Züge verfügbar',
          winner: 0,
        };
      }
      return;
    }

    if (state.halfmove >= 100) {
      gameResult = { title: 'Remis', subtitle: '50-Züge-Regel erreicht', winner: 0 };
      return;
    }
    if ((posCounts.get(state.key) || 0) >= 3) {
      gameResult = { title: 'Remis', subtitle: 'Dreifache Stellungswiederholung', winner: 0 };
      return;
    }
    if (isInsufficientMaterial(state.board)) {
      gameResult = { title: 'Remis', subtitle: 'Ungenügendes Material', winner: 0 };
      return;
    }

    gameResult = null;
    maybeScheduleAI();
  }

  function maybeScheduleAI() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (destroyed || paused || !isAITurn() || pendingPromo) {
      aiThinking = false;
      return;
    }
    aiThinking = true;
    const token = ++searchToken;
    const delay = slideAnim ? 210 : 55;
    aiTimer = setTimeout(() => {
      if (destroyed || token !== searchToken) return;
      if (paused) {
        aiThinking = false;
        return;
      }
      const mv = findBestAIMove(state, MODES[modeIdx].level, posCounts);
      aiThinking = false;
      if (mv && !destroyed && token === searchToken) {
        commitMove(mv, true);
      }
    }, delay);
  }

  function commitMove(mv, animateSlide = true) {
    const movingPiece = state.board[mv.from];
    const movingSide = state.turn;
    const nextSt = applyMoveRaw(state, mv, true);
    const nextLegal = generateLegalMoves(nextSt, false);
    const san = formatSAN(state, mv, legalMoves, nextSt, nextLegal);

    undoStack.push({
      state,
      lastMove,
      score,
      sanCount: sanMoves.length,
    });

    // Award player score for material captured & checks
    const isHumanMove = !MODES[modeIdx].ai || movingSide === 1;
    if (isHumanMove) {
      if (mv.cap) {
        score += MAT_POINTS[mv.cap] * 15;
      }
      if (mv.promo) {
        score += MAT_POINTS[mv.promo] * 10;
      }
      if (san.endsWith('+')) {
        score += 15;
      }
      onScore(score);
    }

    state = nextSt;
    posCounts.set(state.key, (posCounts.get(state.key) || 0) + 1);
    sanMoves.push(san);
    const totalRows = Math.ceil(sanMoves.length / 2);
    historyScroll = Math.max(0, totalRows - 7);

    lastMove = { from: mv.from, to: mv.to };
    selectedSq = -1;
    pendingPromo = null;

    if (animateSlide) {
      slideAnim = {
        piece: mv.promo ? movingSide * mv.promo : movingPiece,
        fromSq: mv.from,
        toSq: mv.to,
        progress: 0,
        duration: 0.16,
      };
    } else {
      slideAnim = null;
    }

    if (san.endsWith('+') || san.endsWith('#')) {
      sound.hitmarker();
    } else if (mv.cap || mv.flag === 'ep') {
      sound.place();
      sound.tone(160, 0.05, 'triangle', 0.06, 110);
    } else {
      sound.place();
    }

    refreshLegalAndStatus();
  }

  function tryAttemptMove(fromSq, toSq, animateSlide = true) {
    const matches = legalMoves.filter((m) => m.from === fromSq && m.to === toSq);
    if (matches.length === 0) return false;
    if (matches.length > 1) {
      // Pawn promotion! Open inline piece picker
      const order = [Q, R, B, N];
      const options = order.map((t) => matches.find((m) => m.promo === t)).filter(Boolean);
      pendingPromo = { from: fromSq, to: toSq, side: state.turn, options };
      sound.click();
      return true;
    }
    commitMove(matches[0], animateSlide);
    return true;
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    searchToken++;
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    aiThinking = false;
    pendingPromo = null;
    selectedSq = -1;
    slideAnim = null;

    // Against AI: undo back to White's turn (usually 2 plies, or 1 if AI hasn't moved yet)
    const steps = MODES[modeIdx].ai && state.turn === 1 && undoStack.length >= 2 ? 2 : 1;
    for (let i = 0; i < steps && undoStack.length > 0; i++) {
      const currCount = posCounts.get(state.key) || 1;
      if (currCount <= 1) posCounts.delete(state.key);
      else posCounts.set(state.key, currCount - 1);

      const snap = undoStack.pop();
      state = snap.state;
      lastMove = snap.lastMove;
      score = snap.score;
      sanMoves.length = snap.sanCount;
    }
    onScore(score);
    gameResult = null;
    sound.click();
    refreshLegalAndStatus();
  }

  function restart() {
    searchToken++;
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    aiThinking = false;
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
    onScore(0);
    refreshLegalAndStatus();
  }

  function getCapturedAndMaterial() {
    const startCounts = [0, 8, 2, 2, 2, 1, 1];
    const wCurr = [0, 0, 0, 0, 0, 0, 0];
    const bCurr = [0, 0, 0, 0, 0, 0, 0];
    let wMat = 0;
    let bMat = 0;

    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p > 0) {
        wCurr[p]++;
        wMat += MAT_POINTS[p];
      } else if (p < 0) {
        bCurr[-p]++;
        bMat += MAT_POINTS[-p];
      }
    }

    // Captured by White (missing Black pieces), ordered Q, R, B, N, P
    const capByWhite = [];
    const capByBlack = [];
    for (const t of [Q, R, B, N, P]) {
      const missB = Math.max(0, startCounts[t] - bCurr[t]);
      for (let k = 0; k < missB; k++) capByWhite.push(-t);
      const missW = Math.max(0, startCounts[t] - wCurr[t]);
      for (let k = 0; k < missW; k++) capByBlack.push(t);
    }
    return { capByWhite, capByBlack, diff: wMat - bMat };
  }

  function getPromoPickerRects() {
    if (!pendingPromo) return [];
    const anchor = boardToPixel(pendingPromo.to);
    const cardW = 58;
    const cardH = 236;
    let px = anchor.x + (SQ - cardW) / 2;
    const goingDown = anchor.y > BOARD_Y + 4 * SQ;
    let py = goingDown ? anchor.y + SQ - cardH : anchor.y;
    px = Math.max(BOARD_X, Math.min(BOARD_X + 8 * SQ - cardW, px));
    py = Math.max(BOARD_Y, Math.min(BOARD_Y + 8 * SQ - cardH, py));

    const opts = goingDown ? [...pendingPromo.options].reverse() : pendingPromo.options;
    return opts.map((mv, idx) => ({
      mv,
      x: px,
      y: py + idx * 59,
      w: cardW,
      h: 59,
    }));
  }

  function hitRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function onPointerDown(e) {
    if (paused) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = pointerToCanvas(e, canvas, W, H);

    // 1. Promotion Picker modal takes priority
    if (pendingPromo) {
      const rects = getPromoPickerRects();
      const picked = rects.find((r) => hitRect(pt, r));
      if (picked) {
        commitMove(picked.mv, false);
      } else {
        pendingPromo = null;
        sound.click();
      }
      return;
    }

    // 2. Side Panel controls
    for (const mb of modeBtns) {
      if (hitRect(pt, mb)) {
        if (modeIdx !== mb.modeIdx) {
          modeIdx = mb.modeIdx;
          sound.click();
          if (gameResult) restart();
          else maybeScheduleAI();
        }
        return;
      }
    }
    for (const ab of actionBtns) {
      if (hitRect(pt, ab)) {
        if (ab.id === 'undo') handleUndo();
        else if (ab.id === 'flip') {
          flipped = !flipped;
          sound.click();
        }
        return;
      }
    }
    if (hitRect(pt, newGameBtn)) {
      sound.click();
      restart();
      return;
    }

    // If game over overlay on board is clicked, restart
    if (gameResult && pt.x < BOARD_X + 8 * SQ + 16) {
      sound.click();
      restart();
      return;
    }

    if (isAITurn() || gameResult) return;

    // 3. Board interaction (Click-to-Move + Drag-and-Drop)
    const sq = pixelToSquare(pt.x, pt.y);
    if (sq === -1) {
      selectedSq = -1;
      return;
    }

    const piece = state.board[sq];
    const isOwnPiece = piece !== 0 && Math.sign(piece) === state.turn;

    // If we already selected a piece and clicked a legal target square for it, move!
    if (selectedSq !== -1 && selectedSq !== sq) {
      const canMoveThere = legalMoves.some((m) => m.from === selectedSq && m.to === sq);
      if (canMoveThere) {
        tryAttemptMove(selectedSq, sq, true);
        return;
      }
    }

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
        wasAlreadySelected,
        pointerId: e.pointerId,
      };
      canvas.setPointerCapture?.(e.pointerId);
    } else {
      selectedSq = -1;
    }
  }

  function onPointerMove(e) {
    const pt = pointerToCanvas(e, canvas, W, H);
    if (dragInfo && dragInfo.pointerId === e.pointerId) {
      dragInfo.x = pt.x;
      dragInfo.y = pt.y;
      if (!dragInfo.active && Math.hypot(pt.x - dragInfo.startX, pt.y - dragInfo.startY) > 5) {
        dragInfo.active = true;
      }
      canvas.style.cursor = dragInfo.active ? 'grabbing' : 'grab';
      return;
    }

    // Hover cursor feedback
    hoverBtn = null;
    for (const b of [...modeBtns, ...actionBtns, newGameBtn]) {
      if (hitRect(pt, b)) {
        hoverBtn = b.id;
        break;
      }
    }
    if (pendingPromo) {
      const onPromo = getPromoPickerRects().some((r) => hitRect(pt, r));
      canvas.style.cursor = onPromo ? 'pointer' : 'default';
      return;
    }
    if (hoverBtn) {
      canvas.style.cursor = 'pointer';
      return;
    }
    const sq = pixelToSquare(pt.x, pt.y);
    if (sq !== -1 && !isAITurn() && !gameResult) {
      const p = state.board[sq];
      const own = p !== 0 && Math.sign(p) === state.turn;
      const target = selectedSq !== -1 && legalMoves.some((m) => m.from === selectedSq && m.to === sq);
      canvas.style.cursor = own ? 'grab' : target ? 'pointer' : 'default';
    } else {
      canvas.style.cursor = 'default';
    }
  }

  function onPointerUp(e) {
    if (!dragInfo || dragInfo.pointerId !== e.pointerId) return;
    const pt = pointerToCanvas(e, canvas, W, H);
    const info = dragInfo;
    dragInfo = null;
    canvas.releasePointerCapture?.(e.pointerId);
    canvas.style.cursor = 'default';

    if (info.active) {
      const targetSq = pixelToSquare(pt.x, pt.y);
      if (targetSq !== -1 && targetSq !== info.sq) {
        tryAttemptMove(info.sq, targetSq, false);
      }
    } else if (info.wasAlreadySelected) {
      // Clicking an already-selected piece toggles selection off cleanly
      selectedSq = -1;
    }
  }

  function onPointerCancel() {
    dragInfo = null;
    canvas.style.cursor = 'default';
  }

  function onWheel(e) {
    const pt = pointerToCanvas(e, canvas, W, H);
    if (hitRect(pt, histBox)) {
      e.preventDefault();
      const maxScroll = Math.max(0, Math.ceil(sanMoves.length / 2) - 7);
      historyScroll = Math.max(0, Math.min(maxScroll, historyScroll + (e.deltaY > 0 ? 1 : -1)));
    }
  }

  function drawBoard(nowSec) {
    // Ambient background
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, W, H);

    // 3D Outer Machined Slate Frame
    drawBevelBlock(ctx, 18, 18, 524, 524, '#1b2230', 12, 5);

    // Inner recessed lip around 8x8 squares
    ctx.fillStyle = '#0e121a';
    ctx.beginPath();
    ctx.roundRect(BOARD_X - 3, BOARD_Y - 3, 8 * SQ + 6, 8 * SQ + 6, 4);
    ctx.fill();

    // Coordinates engraved in bezel
    ctx.fillStyle = '#7b869a';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const fileIdx = flipped ? 7 - i : i;
      const rankNum = flipped ? i + 1 : 8 - i;
      const fx = BOARD_X + i * SQ + SQ / 2;
      const ry = BOARD_Y + i * SQ + SQ / 2;
      ctx.fillText(FILES[fileIdx], fx, BOARD_Y + 8 * SQ + 12);
      ctx.fillText(FILES[fileIdx], fx, BOARD_Y - 12);
      ctx.fillText(String(rankNum), BOARD_X - 12, ry);
      ctx.fillText(String(rankNum), BOARD_X + 8 * SQ + 12, ry);
    }

    const kingSq = findKing(state.board, state.turn);
    const inCheck = kingSq !== -1 && isSquareAttacked(state.board, kingSq, -state.turn);
    const selTargets = selectedSq !== -1 ? legalMoves.filter((m) => m.from === selectedSq) : [];

    // 8x8 Squares
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = (r << 3) | c;
        const { x, y } = boardToPixel(sq);
        const isLight = ((r + c) & 1) === 0;

        // Warm-ash light & slate-charcoal dark squares with subtle depth gradient
        const sqGrad = ctx.createLinearGradient(x, y, x + SQ, y + SQ);
        if (isLight) {
          sqGrad.addColorStop(0, '#d7dde6');
          sqGrad.addColorStop(1, '#c4ccd8');
        } else {
          sqGrad.addColorStop(0, '#4a5568');
          sqGrad.addColorStop(1, '#3b4454');
        }
        ctx.fillStyle = sqGrad;
        ctx.fillRect(x, y, SQ, SQ);

        // Last move highlight
        if (lastMove && (sq === lastMove.from || sq === lastMove.to)) {
          ctx.fillStyle = isLight ? 'rgba(245, 158, 11, 0.36)' : 'rgba(251, 191, 36, 0.32)';
          ctx.fillRect(x, y, SQ, SQ);
        }

        // Selected square highlight
        if (sq === selectedSq) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
          ctx.fillRect(x, y, SQ, SQ);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, SQ - 2, SQ - 2);
        }

        // King in check pulsing crimson glow
        if (inCheck && sq === kingSq) {
          const pulse = 0.55 + 0.2 * Math.sin(nowSec * 7);
          const cg = ctx.createRadialGradient(x + SQ / 2, y + SQ / 2, 4, x + SQ / 2, y + SQ / 2, SQ * 0.58);
          cg.addColorStop(0, `rgba(239, 68, 68, ${pulse})`);
          cg.addColorStop(1, 'rgba(239, 68, 68, 0.05)');
          ctx.fillStyle = cg;
          ctx.fillRect(x, y, SQ, SQ);
        }
      }
    }

    // Legal move indicators
    for (let i = 0; i < selTargets.length; i++) {
      const mv = selTargets[i];
      // Avoid drawing 4 duplicate dots on promotion squares
      if (mv.promo && mv.promo !== Q) continue;
      const { x, y } = boardToPixel(mv.to);
      const isCap = mv.cap !== 0 || mv.flag === 'ep';
      if (isCap) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, SQ * 0.41, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Static Pieces
    for (let sq = 0; sq < 64; sq++) {
      const p = state.board[sq];
      if (p === 0) continue;
      if (dragInfo && dragInfo.active && dragInfo.sq === sq) continue;
      if (slideAnim && slideAnim.toSq === sq) continue;
      const { x, y } = boardToPixel(sq);
      drawStauntonPiece(ctx, p, x + SQ / 2, y + SQ / 2, SQ, false);
    }

    // Smooth sliding piece animation
    if (slideAnim) {
      const t = Math.min(1, slideAnim.progress / slideAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const pFrom = boardToPixel(slideAnim.fromSq);
      const pTo = boardToPixel(slideAnim.toSq);
      const cx = pFrom.x + (pTo.x - pFrom.x) * ease + SQ / 2;
      const cy = pFrom.y + (pTo.y - pFrom.y) * ease + SQ / 2 - Math.sin(ease * Math.PI) * 5;
      drawStauntonPiece(ctx, slideAnim.piece, cx, cy, SQ, true);
    }

    // Lifted Dragged Piece
    if (dragInfo && dragInfo.active) {
      // Highlight hovered drop target square
      const hovSq = pixelToSquare(dragInfo.x, dragInfo.y);
      if (hovSq !== -1 && legalMoves.some((m) => m.from === dragInfo.sq && m.to === hovSq)) {
        const { x, y } = boardToPixel(hovSq);
        ctx.strokeStyle = '#5eead4';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 2, y + 2, SQ - 4, SQ - 4);
      }
      drawStauntonPiece(ctx, dragInfo.piece, dragInfo.x, dragInfo.y - 6, SQ * 1.12, true);
    }

    // Inline Pawn Promotion Picker Popup
    if (pendingPromo) {
      ctx.fillStyle = 'rgba(7, 10, 15, 0.55)';
      ctx.fillRect(BOARD_X, BOARD_Y, 8 * SQ, 8 * SQ);
      const rects = getPromoPickerRects();
      const topR = rects[0];
      drawBevelBlock(ctx, topR.x - 3, topR.y - 3, topR.w + 6, rects.length * 59 + 6, '#1e2533', 10, 5);
      for (const r of rects) {
        ctx.fillStyle = '#283244';
        ctx.beginPath();
        ctx.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 7);
        ctx.fill();
        drawStauntonPiece(ctx, pendingPromo.side * r.mv.promo, r.x + r.w / 2, r.y + r.h / 2 - 2, 50, false);
      }
    }

    // End-of-Game Overlay Card centered over the board
    if (gameResult) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(18, 18, 524, 524, 12);
      ctx.clip();
      ctx.translate(18, 18);
      drawOverlayCard(ctx, 524, 524, {
        title: gameResult.title,
        subtitle: gameResult.subtitle,
        hint: 'Klick auf das Brett oder „Neue Partie“',
        accent: gameResult.winner === 1 ? '#5eead4' : gameResult.winner === -1 ? '#fb7185' : '#fbbf24',
      });
      ctx.restore();
    }
  }

  function drawSidePanel() {
    drawBevelBlock(ctx, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, '#141923', 12, 4);

    // Status Header Pill
    const statusBox = { x: PANEL_X + 12, y: PANEL_Y + 12, w: PANEL_W - 24, h: 50 };
    ctx.fillStyle = '#0d1118';
    ctx.beginPath();
    ctx.roundRect(statusBox.x, statusBox.y, statusBox.w, statusBox.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const kingSq = findKing(state.board, state.turn);
    const inCheck = !gameResult && kingSq !== -1 && isSquareAttacked(state.board, kingSq, -state.turn);

    let titleTxt = state.turn === 1 ? 'Weiß am Zug' : 'Schwarz am Zug';
    let subTxt = MODES[modeIdx].label;
    let dotCol = state.turn === 1 ? '#f8fafc' : '#64748b';

    if (gameResult) {
      titleTxt = gameResult.title;
      subTxt = gameResult.subtitle;
      dotCol = '#5eead4';
    } else if (aiThinking) {
      titleTxt = 'KI denkt…';
      subTxt = inCheck ? 'Schach!' : MODES[modeIdx].label;
      dotCol = '#38bdf8';
    } else if (inCheck) {
      subTxt = 'SCHACH!';
      dotCol = '#ef4444';
    }

    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(statusBox.x + 15, statusBox.y + 19, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 13.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(titleTxt, statusBox.x + 27, statusBox.y + 23);

    ctx.fillStyle = inCheck ? '#fb7185' : '#8b95a7';
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(subTxt, statusBox.x + 15, statusBox.y + 41);

    // Mode Selector Buttons
    for (const mb of modeBtns) {
      const active = modeIdx === mb.modeIdx;
      const hovered = hoverBtn === mb.id;
      drawBevelBlock(
        ctx,
        mb.x,
        mb.y,
        mb.w,
        mb.h,
        active ? '#1d4ed8' : hovered ? '#252e3f' : '#1c2331',
        7,
        2
      );
      if (active) {
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(mb.x + 0.5, mb.y + 0.5, mb.w - 1, mb.h - 1, 6.5);
        ctx.stroke();
      }
      ctx.fillStyle = active ? '#ffffff' : '#cbd5e1';
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mb.label, mb.x + mb.w / 2, mb.y + mb.h / 2 + 0.5);
    }

    // Undo & Flip Buttons
    for (const ab of actionBtns) {
      const disabled = ab.id === 'undo' && undoStack.length === 0;
      const hovered = hoverBtn === ab.id && !disabled;
      drawBevelBlock(
        ctx,
        ab.x,
        ab.y,
        ab.w,
        ab.h,
        hovered ? '#283244' : '#1c2331',
        7,
        disabled ? 0 : 2
      );
      ctx.fillStyle = disabled ? '#4b5563' : '#e2e8f0';
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ab.label, ab.x + ab.w / 2, ab.y + ab.h / 2 + 0.5);
    }

    // Captured Pieces & Material Diff Box
    const capBox = { x: PANEL_X + 12, y: PANEL_Y + 186, w: PANEL_W - 24, h: 98 };
    ctx.fillStyle = '#0e121a';
    ctx.beginPath();
    ctx.roundRect(capBox.x, capBox.y, capBox.w, capBox.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.stroke();

    const { capByWhite, capByBlack, diff } = getCapturedAndMaterial();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#8b95a7';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText('WEISS GESCHLAGEN', capBox.x + 8, capBox.y + 16);
    if (diff > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#5eead4';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText(`+${diff}`, capBox.x + capBox.w - 8, capBox.y + 16);
    }

    const drawMiniRow = (list, rowY) => {
      const maxIcons = Math.min(list.length, 13);
      const step = maxIcons > 9 ? 12.2 : 14.5;
      for (let i = 0; i < maxIcons; i++) {
        drawStauntonPiece(ctx, list[i], capBox.x + 14 + i * step, rowY, 21, false);
      }
      if (list.length === 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#3f4756';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillText('—', capBox.x + 10, rowY + 4);
      }
    };

    drawMiniRow(capByWhite, capBox.y + 32);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b95a7';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText('SCHWARZ GESCHLAGEN', capBox.x + 8, capBox.y + 62);
    if (diff < 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fb7185';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText(`+${-diff}`, capBox.x + capBox.w - 8, capBox.y + 62);
    }
    drawMiniRow(capByBlack, capBox.y + 78);

    // Move History Box
    ctx.fillStyle = '#0e121a';
    ctx.beginPath();
    ctx.roundRect(histBox.x, histBox.y, histBox.w, histBox.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b95a7';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText('ZUGVERLAUF', histBox.x + 10, histBox.y + 17);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#566175';
    ctx.fillText(`${Math.ceil(sanMoves.length / 2)} Züge`, histBox.x + histBox.w - 10, histBox.y + 17);

    ctx.save();
    ctx.beginPath();
    ctx.rect(histBox.x + 4, histBox.y + 24, histBox.w - 8, histBox.h - 28);
    ctx.clip();

    const totalRows = Math.ceil(sanMoves.length / 2);
    const visibleRows = 7;
    const startRow = Math.max(0, Math.min(historyScroll, Math.max(0, totalRows - visibleRows)));

    ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    if (totalRows === 0) {
      ctx.fillStyle = '#475163';
      ctx.fillText('1. …', histBox.x + 10, histBox.y + 42);
    } else {
      for (let r = 0; r < visibleRows; r++) {
        const idx = startRow + r;
        if (idx >= totalRows) break;
        const y = histBox.y + 40 + r * 21;
        if (idx === totalRows - 1) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
          ctx.fillRect(histBox.x + 5, y - 13, histBox.w - 10, 19);
        }
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${idx + 1}.`, histBox.x + 10, y);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(sanMoves[idx * 2] || '', histBox.x + 40, y);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(sanMoves[idx * 2 + 1] || '', histBox.x + 112, y);
      }
    }
    ctx.restore();

    // New Game Button
    drawBevelBlock(
      ctx,
      newGameBtn.x,
      newGameBtn.y,
      newGameBtn.w,
      newGameBtn.h,
      hoverBtn === 'restart' ? '#2563eb' : '#1e3a8a',
      7,
      2
    );
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(newGameBtn.label, newGameBtn.x + newGameBtn.w / 2, newGameBtn.y + newGameBtn.h / 2 + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  function loop(now) {
    if (destroyed) return;
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!paused && slideAnim) {
      slideAnim.progress += dt;
      if (slideAnim.progress >= slideAnim.duration) {
        slideAnim = null;
      }
    }

    drawBoard(now / 1000);
    drawSidePanel();
    rafId = requestAnimationFrame(loop);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      paused = Boolean(v);
      if (paused && aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
        aiThinking = false;
      } else if (!paused) {
        maybeScheduleAI();
      }
    },
    destroy() {
      destroyed = true;
      searchToken++;
      cancelAnimationFrame(rafId);
      if (aiTimer) clearTimeout(aiTimer);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('lostpointercapture', onPointerCancel);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}
