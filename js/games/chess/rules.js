// Chess rules: legal moves, game end, notation. Squares 0 = a8 … 63 = h1, white pieces positive.
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const MAT_POINTS = [0, 1, 3, 3, 5, 9, 0];
// Deutsche Notation: Springer, Läufer, Turm, Dame, König
export const SAN_LETTER = ['', '', 'S', 'L', 'T', 'D', 'K'];
const FILES = 'abcdefgh';

const KNIGHT_DIRS = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KING_DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const DIAG_DIRS = [[-1,-1],[-1,1],[1,-1],[1,1]];
const ORTHO_DIRS = [[-1,0],[1,0],[0,-1],[0,1]];
const ALL_DIRS = [...DIAG_DIRS, ...ORTHO_DIRS];

export function createInitialState() {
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

export function computePosKey(st) {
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

export function findKing(board, side) {
  const target = side * K;
  for (let i = 0; i < 64; i++) {
    if (board[i] === target) return i;
  }
  return -1;
}

export function isSquareAttacked(board, sq, bySide) {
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

export function applyMoveRaw(st, mv, computeKey = false) {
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

export function generatePseudoMoves(st, capturesOnly = false) {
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

export function generateLegalMoves(st, capturesOnly = false) {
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

export function isInsufficientMaterial(board) {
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
export function getGameStatus(st, legal, posCounts) {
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

export function sqToAlg(sq) {
  return FILES[sq & 7] + (8 - (sq >> 3));
}

export function formatSAN(st, mv, allLegal, nextSt, nextLegal) {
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

export const algToSq = (a) => FILES.indexOf(a[0]) + (8 - Number(a[1])) * 8;
export const uciOf = (m) => sqToAlg(m.from) + sqToAlg(m.to) + (m.promo ? ' nbrq'[m.promo - 1] : '');
export const findUci = (legal, uci) => legal.find((m) => uciOf(m) === uci);

export function parseFen(fen) {
  const [rows, turn, castling = '-', ep = '-', half = 0, full = 1] = fen.split(' ');
  const board = new Int8Array(64);
  let sq = 0;
  for (const c of rows) {
    if (c === '/') continue;
    if (c >= '1' && c <= '8') sq += Number(c);
    else {
      const t = 'pnbrqk'.indexOf(c.toLowerCase()) + 1;
      board[sq++] = c === c.toLowerCase() ? -t : t;
    }
  }
  const st = {
    board, turn: turn === 'w' ? 1 : -1,
    castling: [...'KQkq'].reduce((v, c, i) => v | (castling.includes(c) ? 1 << i : 0), 0),
    ep: ep === '-' ? -1 : algToSq(ep), halfmove: Number(half), fullmove: Number(full), key: '',
  };
  st.key = computePosKey(st);
  return st;
}

export function toFen(st) {
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let gap = 0;
    if (r) rows += '/';
    for (let c = 0; c < 8; c++) {
      const p = st.board[r * 8 + c];
      if (!p) { gap++; continue; }
      if (gap) rows += gap;
      gap = 0;
      rows += p > 0 ? 'PNBRQK'[p - 1] : 'pnbrqk'[-p - 1];
    }
    if (gap) rows += gap;
  }
  const castling = [...'KQkq'].filter((_, i) => st.castling & (1 << i)).join('') || '-';
  return `${rows} ${st.turn === 1 ? 'w' : 'b'} ${castling} ${st.ep < 0 ? '-' : sqToAlg(st.ep)} ${st.halfmove} ${st.fullmove}`;
}
