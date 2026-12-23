// The computer player: 0x88 board, hash table, principal variation search. Runs in worker.js, never on the page thread.
// Pieces: 1..6 white (pawn … king), 9..14 black. Square = row * 16 + column, row 0 = 8th rank.

/* Values and square tables: the public "PeSTO" set, a8 first, seen by White. */
const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
const MG = [null,
  [0,0,0,0,0,0,0,0,98,134,61,95,68,126,34,-11,-6,7,26,31,65,56,25,-20,-14,13,6,21,23,12,17,-23,-27,-2,-5,12,17,6,10,-25,-26,-4,-4,-10,3,3,33,-12,-35,-1,-20,-23,-15,24,38,-22,0,0,0,0,0,0,0,0],
  [-167,-89,-34,-49,61,-97,-15,-107,-73,-41,72,36,23,62,7,-17,-47,60,37,65,84,129,73,44,-9,17,19,53,37,69,18,22,-13,4,16,13,28,19,21,-8,-23,-9,12,10,19,17,25,-16,-29,-53,-12,-3,-1,18,-14,-19,-105,-21,-58,-33,-17,-28,-19,-23],
  [-29,4,-82,-37,-25,-42,7,-8,-26,16,-18,-13,30,59,18,-47,-16,37,43,40,35,50,37,-2,-4,5,19,50,37,37,7,-2,-6,13,13,26,34,12,10,4,0,15,15,15,14,27,18,10,4,15,16,0,7,21,33,1,-33,-3,-14,-21,-13,-12,-39,-21],
  [32,42,32,51,63,9,31,43,27,32,58,62,80,67,26,44,-5,19,26,36,17,45,61,16,-24,-11,7,26,24,35,-8,-20,-36,-26,-12,-1,9,-7,6,-23,-45,-25,-16,-17,3,0,-5,-33,-44,-16,-20,-9,-1,11,-6,-71,-19,-13,1,17,16,7,-37,-26],
  [-28,0,29,12,59,44,43,45,-24,-39,-5,1,-16,57,28,54,-13,-17,7,8,29,56,47,57,-27,-27,-16,-16,-1,17,-2,1,-9,-26,-9,-10,-2,-4,3,-3,-14,2,-11,-2,-5,2,14,5,-35,-8,11,2,8,15,-3,1,-1,-18,-9,10,-15,-25,-31,-50],
  [-65,23,16,-15,-56,-34,2,13,29,-1,-20,-7,-8,-4,-38,-29,-9,24,2,-16,-20,6,22,-22,-17,-20,-12,-27,-30,-25,-14,-36,-49,-1,-27,-39,-46,-44,-33,-51,-14,-14,-22,-46,-44,-30,-15,-27,1,7,-8,-64,-43,-16,9,8,-15,36,12,-54,8,-28,24,14]];
const EG = [null,
  [0,0,0,0,0,0,0,0,178,173,158,134,147,132,165,187,94,100,85,67,56,53,82,84,32,24,13,5,-2,4,17,17,13,9,-3,-7,-7,-8,3,-1,4,7,-6,1,0,-5,-1,-8,13,8,8,10,13,0,2,-7,0,0,0,0,0,0,0,0],
  [-58,-38,-13,-28,-31,-27,-63,-99,-25,-8,-25,-2,-9,-25,-24,-52,-24,-20,10,9,-1,-9,-19,-41,-17,3,22,22,22,11,8,-18,-18,-6,16,25,16,17,4,-18,-23,-3,-1,15,10,-3,-20,-22,-42,-20,-10,-5,-2,-20,-23,-44,-29,-51,-23,-15,-22,-18,-50,-64],
  [-14,-21,-11,-8,-7,-9,-17,-24,-8,-4,7,-12,-3,-13,-4,-14,2,-8,0,-1,-2,6,0,4,-3,9,12,9,14,10,3,2,-6,3,13,19,7,10,-3,-9,-12,-3,8,10,13,3,-7,-15,-14,-18,-7,-1,4,-9,-15,-27,-23,-9,-23,-5,-9,-16,-5,-17],
  [13,10,18,15,12,12,8,5,11,13,13,11,-3,3,8,3,7,7,7,5,4,-3,-5,-3,4,3,13,1,2,1,-1,2,3,5,8,4,-5,-6,-8,-11,-4,0,-5,-1,-7,-12,-8,-16,-6,-6,0,2,-9,-9,-11,-3,-9,2,3,-1,-5,-13,4,-20],
  [-9,22,22,27,27,19,10,20,-17,20,32,41,58,25,30,0,-20,6,9,49,47,35,19,9,3,22,24,45,57,40,57,36,-18,28,19,47,31,34,39,23,-16,-27,15,6,9,17,10,5,-22,-23,-30,-16,-16,-23,-36,-32,-33,-28,-22,-43,-5,-32,-20,-41],
  [-74,-35,-18,-18,-11,15,4,-17,-12,17,14,17,17,38,23,11,10,17,23,15,20,45,44,13,-8,22,24,27,26,33,26,3,-18,-4,21,24,27,23,9,-11,-19,-3,11,21,23,16,7,-9,-27,-11,4,13,14,4,-5,-17,-53,-34,-21,-11,-28,-14,-24,-43]];
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const SEE_VAL = [0, 100, 320, 330, 500, 950, 20000];
const PASSED = [0, 120, 78, 46, 24, 10, 6, 0]; // by row for White, endgame

const DIRS = [null, null, [-33, -31, -18, -14, 14, 18, 31, 33], [-17, -15, 15, 17], [-16, -1, 1, 16], [-17, -16, -15, -1, 1, 15, 16, 17], [-17, -16, -15, -1, 1, 15, 16, 17]];
const EP = 1, CASTLE = 2, DOUBLE = 3;
export const MATE = 30000;

// mg/eg piece-square values, index piece * 128 + square
const mgT = new Int16Array(15 * 128);
const egT = new Int16Array(15 * 128);
const zobA = new Int32Array(15 * 128);
const zobB = new Int32Array(15 * 128);
const zobCastle = [];
let seed = 20261223;
const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
for (let p = 1; p <= 14; p++) {
  const t = p & 7;
  if (!t || t > 6) continue;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) continue;
    const row = p < 8 ? s >> 4 : 7 - (s >> 4);
    const i = row * 8 + (s & 7);
    mgT[p * 128 + s] = MG_VAL[t] + MG[t][i];
    egT[p * 128 + s] = EG_VAL[t] + EG[t][i];
    zobA[p * 128 + s] = rnd32();
    zobB[p * 128 + s] = rnd32();
  }
}
for (let i = 0; i < 16; i++) zobCastle.push([rnd32(), rnd32()]);
const zobSide = [rnd32(), rnd32()];
const zobEp = Array.from({ length: 128 }, () => [rnd32(), rnd32()]);

const castleMask = new Uint8Array(128).fill(15);
castleMask[0x74] = 12; castleMask[0x77] = 14; castleMask[0x70] = 13;
castleMask[0x04] = 3; castleMask[0x07] = 11; castleMask[0x00] = 7;

const sq88 = (a) => (8 - Number(a[1])) * 16 + 'abcdefgh'.indexOf(a[0]);
const alg = (s) => 'abcdefgh'[s & 7] + (8 - (s >> 4));
export const moveUci = (m) => alg(m & 127) + alg((m >> 7) & 127) + ' nbrq'[Math.max(0, ((m >> 18) & 7) - 1)].trim();

export function createEngine({ hashBits = 19 } = {}) {
  const board = new Uint8Array(128);
  const list = [new Uint8Array(16), new Uint8Array(16)]; // squares per side, king first
  const count = [0, 0];
  const index = new Uint8Array(128);
  let side = 0, castling = 0, ep = 0, half = 0, hA = 0, hB = 0, mg = 0, eg = 0, phase = 0;

  // Undo stack
  const MAXPLY = 1200;
  const uCastle = new Uint8Array(MAXPLY), uEp = new Uint8Array(MAXPLY), uHalf = new Uint16Array(MAXPLY);
  const uA = new Int32Array(MAXPLY), uB = new Int32Array(MAXPLY), uCapIdx = new Uint8Array(MAXPLY);
  let sp = 0;

  const SIZE = 1 << hashBits;
  const ttKey = new Int32Array(SIZE), ttLock = new Int32Array(SIZE), ttMove = new Int32Array(SIZE);
  const ttScore = new Int16Array(SIZE), ttInfo = new Uint16Array(SIZE); // depth << 2 | bound (1 exact, 2 lower, 3 upper)
  const PSIZE = 1 << 14;
  const pLock = new Int32Array(PSIZE), pMg = new Int16Array(PSIZE), pEg = new Int16Array(PSIZE), pSet = new Uint8Array(PSIZE);

  const history = [new Int32Array(128 * 128), new Int32Array(128 * 128)];
  const killers = new Int32Array(256);
  const buf = new Int32Array(128 * 256);
  const score = new Int32Array(128 * 256);

  function put(p, s) {
    const c = p >> 3;
    board[s] = p;
    index[s] = count[c];
    list[c][count[c]++] = s;
    hA ^= zobA[p * 128 + s]; hB ^= zobB[p * 128 + s];
    const sg = c ? -1 : 1;
    mg += sg * mgT[p * 128 + s]; eg += sg * egT[p * 128 + s];
    phase += PHASE[p & 7];
  }

  function setPosition(fen, moves = []) {
    board.fill(0); count[0] = count[1] = 0; hA = hB = mg = eg = phase = sp = 0;
    const [rows, turn, cast = '-', epS = '-', h = '0'] = fen.split(' ');
    const all = [];
    let r = 0, c = 0;
    for (const ch of rows) {
      if (ch === '/') { r++; c = 0; } else if (ch >= '1' && ch <= '8') c += Number(ch);
      else {
        const t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1;
        all.push([ch === ch.toLowerCase() ? t + 8 : t, r * 16 + c]);
        c++;
      }
    }
    all.sort((a, b) => (b[0] & 7) - (a[0] & 7)); // kings first
    for (const [p, s] of all) put(p, s);
    side = turn === 'w' ? 0 : 1;
    castling = [...'KQkq'].reduce((v, k, i) => v | (cast.includes(k) ? 1 << i : 0), 0);
    ep = epS === '-' ? 0 : sq88(epS);
    half = Number(h) || 0;
    hA ^= zobCastle[castling][0]; hB ^= zobCastle[castling][1];
    if (ep) { hA ^= zobEp[ep][0]; hB ^= zobEp[ep][1]; }
    if (side) { hA ^= zobSide[0]; hB ^= zobSide[1]; }
    for (const u of moves) {
      const m = legalMoves().find((x) => moveUci(x) === u);
      if (!m) throw new Error(`illegal ${u}`);
      make(m);
    }
  }

  function attacked(s, by) {
    // pawns
    const d = by ? -16 : 16; // a white pawn attacks from the row below
    const pawn = by ? 9 : 1;
    let a = s + d - 1;
    if (!(a & 0x88) && board[a] === pawn) return true;
    a = s + d + 1;
    if (!(a & 0x88) && board[a] === pawn) return true;
    const k = by << 3;
    for (let i = 0; i < 8; i++) {
      a = s + DIRS[2][i];
      if (!(a & 0x88) && board[a] === k + 2) return true;
      const step = DIRS[5][i];
      a = s + step;
      if (a & 0x88) continue;
      if (board[a] === k + 6) return true;
      const straight = step === 1 || step === -1 || step === 16 || step === -16;
      while (!(a & 0x88)) {
        const p = board[a];
        if (p) {
          if (p === k + 5 || p === k + (straight ? 4 : 3)) return true;
          break;
        }
        a += step;
      }
    }
    return false;
  }

  const inCheck = () => attacked(list[side][0], side ^ 1);

  function make(m) {
    const from = m & 127, to = (m >> 7) & 127, cap = (m >> 14) & 15, promo = (m >> 18) & 7, flag = (m >> 21) & 3;
    const c = side, sg = c ? -1 : 1, p = board[from];
    uCastle[sp] = castling; uEp[sp] = ep; uHalf[sp] = half; uA[sp] = hA; uB[sp] = hB;
    if (ep) { hA ^= zobEp[ep][0]; hB ^= zobEp[ep][1]; ep = 0; }
    half++;
    if (cap) {
      const cs = flag === EP ? to + (c ? -16 : 16) : to;
      const o = c ^ 1, i = index[cs], last = list[o][--count[o]];
      uCapIdx[sp] = i;
      list[o][i] = last; index[last] = i;
      board[cs] = 0;
      const k = cap * 128 + cs;
      hA ^= zobA[k]; hB ^= zobB[k];
      mg += sg * mgT[k]; eg += sg * egT[k];
      phase -= PHASE[cap & 7];
      half = 0;
    }
    const np = promo ? (c << 3) + promo : p;
    board[from] = 0; board[to] = np;
    const i = index[from];
    list[c][i] = to; index[to] = i;
    const a = p * 128 + from, b = np * 128 + to;
    hA ^= zobA[a] ^ zobA[b]; hB ^= zobB[a] ^ zobB[b];
    mg += sg * (mgT[b] - mgT[a]); eg += sg * (egT[b] - egT[a]);
    if (promo) phase += PHASE[promo];
    if ((p & 7) === 1) half = 0;
    if (flag === DOUBLE) {
      const e = (from + to) >> 1, enemy = c ? 1 : 9;
      // only when it can really be taken, so that repetitions are recognised
      if ((!((to - 1) & 0x88) && board[to - 1] === enemy) || (!((to + 1) & 0x88) && board[to + 1] === enemy)) {
        ep = e; hA ^= zobEp[e][0]; hB ^= zobEp[e][1];
      }
    } else if (flag === CASTLE) {
      const rf = to > from ? to + 1 : to - 2, rt = to > from ? to - 1 : to + 1;
      const rook = board[rf];
      board[rf] = 0; board[rt] = rook;
      const ri = index[rf];
      list[c][ri] = rt; index[rt] = ri;
      const x = rook * 128 + rf, y = rook * 128 + rt;
      hA ^= zobA[x] ^ zobA[y]; hB ^= zobB[x] ^ zobB[y];
      mg += sg * (mgT[y] - mgT[x]); eg += sg * (egT[y] - egT[x]);
    }
    const nc = castling & castleMask[from] & castleMask[to];
    if (nc !== castling) {
      hA ^= zobCastle[castling][0] ^ zobCastle[nc][0]; hB ^= zobCastle[castling][1] ^ zobCastle[nc][1];
      castling = nc;
    }
    side ^= 1;
    hA ^= zobSide[0]; hB ^= zobSide[1];
    sp++;
  }

  function unmake(m) {
    const from = m & 127, to = (m >> 7) & 127, cap = (m >> 14) & 15, promo = (m >> 18) & 7, flag = (m >> 21) & 3;
    sp--;
    side ^= 1;
    const c = side, sg = c ? -1 : 1, np = board[to];
    const p = promo ? (c << 3) + 1 : np;
    board[to] = 0; board[from] = p;
    const i = index[to];
    list[c][i] = from; index[from] = i;
    const a = p * 128 + from, b = np * 128 + to;
    mg -= sg * (mgT[b] - mgT[a]); eg -= sg * (egT[b] - egT[a]);
    if (promo) phase -= PHASE[promo];
    if (flag === CASTLE) {
      const rf = to > from ? to + 1 : to - 2, rt = to > from ? to - 1 : to + 1;
      const rook = board[rt];
      board[rt] = 0; board[rf] = rook;
      const ri = index[rt];
      list[c][ri] = rf; index[rf] = ri;
      const x = rook * 128 + rf, y = rook * 128 + rt;
      mg -= sg * (mgT[y] - mgT[x]); eg -= sg * (egT[y] - egT[x]);
    }
    if (cap) {
      const cs = flag === EP ? to + (c ? -16 : 16) : to;
      const o = c ^ 1, ci = uCapIdx[sp], n = count[o]++;
      // the last piece moved into the gap: move it back
      const moved = list[o][ci];
      if (ci !== n) { list[o][n] = moved; index[moved] = n; }
      list[o][ci] = cs; index[cs] = ci;
      board[cs] = cap;
      const k = cap * 128 + cs;
      mg -= sg * mgT[k]; eg -= sg * egT[k];
      phase += PHASE[cap & 7];
    }
    castling = uCastle[sp]; ep = uEp[sp]; half = uHalf[sp]; hA = uA[sp]; hB = uB[sp];
  }

  /** Pseudo-legal moves into buf from `at`; returns the end. */
  function gen(at, capsOnly) {
    const c = side, own = list[c], n = count[c], up = c ? 16 : -16, startRow = c ? 1 : 6, lastRow = c ? 7 : 0;
    let e = at;
    for (let i = 0; i < n; i++) {
      const from = own[i], t = board[from] & 7;
      if (t === 1) {
        const to = from + up;
        const promoting = to >> 4 === lastRow;
        if (!board[to]) {
          if (promoting) {
            buf[e++] = from | (to << 7) | (5 << 18);
            if (!capsOnly) for (let q = 4; q >= 2; q--) buf[e++] = from | (to << 7) | (q << 18);
          } else if (!capsOnly) {
            buf[e++] = from | (to << 7);
            if (from >> 4 === startRow && !board[to + up]) buf[e++] = from | ((to + up) << 7) | (DOUBLE << 21);
          }
        }
        for (let d = -1; d <= 1; d += 2) {
          const x = to + d;
          if (x & 0x88) continue;
          const v = board[x];
          if (v && v >> 3 !== c) {
            if (promoting) {
              for (let q = 5; q >= (capsOnly ? 5 : 2); q--) buf[e++] = from | (x << 7) | (v << 14) | (q << 18);
            } else buf[e++] = from | (x << 7) | (v << 14);
          } else if (ep && x === ep) buf[e++] = from | (x << 7) | ((c ? 1 : 9) << 14) | (EP << 21);
        }
        continue;
      }
      const dirs = DIRS[t], slide = t >= 3 && t <= 5;
      for (let k = 0; k < dirs.length; k++) {
        const d = dirs[k];
        let x = from + d;
        while (!(x & 0x88)) {
          const v = board[x];
          if (!v) { if (!capsOnly) buf[e++] = from | (x << 7); } else {
            if (v >> 3 !== c) buf[e++] = from | (x << 7) | (v << 14);
            break;
          }
          if (!slide) break;
          x += d;
        }
      }
      if (t === 6 && !capsOnly && castling & (c ? 12 : 3)) {
        const o = c ^ 1;
        if (castling & (c ? 4 : 1) && !board[from + 1] && !board[from + 2] && !attacked(from, o) && !attacked(from + 1, o) && !attacked(from + 2, o)) buf[e++] = from | ((from + 2) << 7) | (CASTLE << 21);
        if (castling & (c ? 8 : 2) && !board[from - 1] && !board[from - 2] && !board[from - 3] && !attacked(from, o) && !attacked(from - 1, o) && !attacked(from - 2, o)) buf[e++] = from | ((from - 2) << 7) | (CASTLE << 21);
      }
    }
    return e;
  }

  function legalMoves() {
    const out = [];
    const base = 127 * 256;
    const e = gen(base, false);
    for (let i = base; i < e; i++) {
      const m = buf[i];
      make(m);
      if (!attacked(list[side ^ 1][0], side)) out.push(m);
      unmake(m);
    }
    return out;
  }

  /** Static exchange: what does capturing on `to` win in the end? */
  function see(m) {
    const from = m & 127, to = (m >> 7) & 127;
    const gain = [SEE_VAL[(m >> 14) & 7]];
    const gone = new Set([from]);
    let next = SEE_VAL[board[from] & 7], c = side ^ 1, d = 0;
    for (;;) {
      let best = 0, bestSq = -1;
      for (let i = count[c] - 1; i >= 0; i--) {
        const s = list[c][i];
        if (gone.has(s) || s === to) continue;
        const t = board[s] & 7;
        if (bestSq >= 0 && SEE_VAL[t] >= best) continue;
        if (reaches(s, to, t, c, gone)) { best = SEE_VAL[t]; bestSq = s; }
      }
      if (bestSq < 0) break;
      d++;
      gain[d] = next - gain[d - 1];
      next = best;
      gone.add(bestSq);
      c ^= 1;
    }
    while (d > 0) { gain[d - 1] = -Math.max(-gain[d - 1], gain[d]); d--; }
    return gain[0];
  }
  function reaches(s, to, t, c, gone) {
    const diff = to - s;
    if (t === 1) return diff === (c ? 15 : -15) || diff === (c ? 17 : -17);
    if (t === 2) return DIRS[2].includes(diff);
    const dr = (to >> 4) - (s >> 4), df = (to & 7) - (s & 7);
    if (t === 6) return Math.abs(dr) <= 1 && Math.abs(df) <= 1;
    const straight = !dr || !df;
    if (!straight && Math.abs(dr) !== Math.abs(df)) return false;
    if (t === 3 && straight) return false;
    if (t === 4 && !straight) return false;
    const step = Math.sign(dr) * 16 + Math.sign(df);
    for (let x = s + step; x !== to; x += step) if (board[x] && !gone.has(x)) return false;
    return true;
  }

  /* ---- Evaluation, seen by the side to move ---- */
  const files = [new Uint8Array(10), new Uint8Array(10)];
  const most = [new Uint8Array(10), new Uint8Array(10)]; // white: lowest row number (front), black: highest
  const rear = [new Uint8Array(10), new Uint8Array(10)];
  function evaluate() {
    let m = mg, e = eg;
    files[0].fill(0); files[1].fill(0);
    rear[0].fill(0); rear[1].fill(7);
    for (let c = 0; c < 2; c++) for (let i = 1; i < count[c]; i++) {
      const s = list[c][i];
      if ((board[s] & 7) !== 1) continue;
      const f = (s & 7) + 1, r = s >> 4;
      files[c][f]++;
      if (c ? r < rear[1][f] : r > rear[0][f]) rear[c][f] = r;
    }
    for (let c = 0; c < 2; c++) {
      const sg = c ? -1 : 1, o = c ^ 1, k = c << 3;
      const ok = list[o][0], okr = ok >> 4, okf = ok & 7;
      let bishops = 0, danger = 0, attackers = 0, a = 0, b = 0;
      for (let i = 1; i < count[c]; i++) {
        const s = list[c][i], t = board[s] & 7, f = (s & 7) + 1, r = s >> 4;
        if (t === 1) {
          if (!files[c][f - 1] && !files[c][f + 1]) { a -= 12; b -= 12; }
          if (files[c][f] > 1) { a -= 6; b -= 12; }
          // passed: no enemy pawn in front on the three files
          let passed = true;
          for (let g = f - 1; g <= f + 1; g++) if (g > 0 && g < 9 && files[o][g] && (c ? rear[0][g] > r : rear[1][g] < r)) { passed = false; break; }
          if (passed) {
            const row = c ? 7 - r : r;
            b += PASSED[row]; a += PASSED[row] >> 2;
            const stop = s + (c ? 16 : -16);
            if (board[stop]) b -= PASSED[row] >> 1;
            const kd = Math.max(Math.abs(okr - r + (c ? -1 : 1)), Math.abs(okf - f + 1));
            b += kd * (7 - row) >> 1;
          }
          continue;
        }
        if (t === 6) continue;
        let mob = 0, near = 0;
        const dirs = DIRS[t], slide = t !== 2;
        for (let j = 0; j < dirs.length; j++) {
          const d = dirs[j];
          let x = s + d;
          while (!(x & 0x88)) {
            const v = board[x];
            if (Math.abs((x >> 4) - okr) <= 1 && Math.abs((x & 7) - okf) <= 1) near++;
            if (!v || v >> 3 !== c) mob++;
            if (v || !slide) break;
            x += d;
          }
        }
        if (near) { attackers++; danger += near * (t === 5 ? 9 : t === 4 ? 7 : 5); }
        if (t === 2) { a += (mob - 4) * 4; b += (mob - 4) * 4; }
        else if (t === 3) { bishops++; a += (mob - 6) * 4; b += (mob - 6) * 5; }
        else if (t === 4) {
          a += (mob - 6) * 2; b += (mob - 6) * 4;
          if (!files[c][f]) a += files[o][f] ? 12 : 26;
        } else { a += (mob - 12); b += (mob - 12) * 2; }
      }
      if (bishops > 1) { a += 24; b += 42; }
      if (attackers > 1) a += Math.min(260, danger * attackers >> 1);
      // pawns in front of the own king
      const ks = list[c][0], up = c ? 16 : -16;
      if (c ? ks >> 4 < 2 : ks >> 4 > 5) {
        for (let d = -1; d <= 1; d++) {
          const x = ks + up + d;
          if (x & 0x88) continue;
          if (board[x] === k + 1) a += 11;
          else if (!((x + up) & 0x88) && board[x + up] === k + 1) a += 6;
          else if (!files[c][(x & 7) + 1]) a -= 14;
        }
      }
      m += sg * a; e += sg * b;
    }
    const ph = Math.min(24, phase);
    let v = ((m * ph + e * (24 - ph)) / 24) | 0;
    // Mop up: drive a bare king to the edge.
    if (phase <= 12) {
      const strong = v > 0 ? 0 : 1, weak = strong ^ 1;
      if (count[weak] === 1 && Math.abs(v) > 300) {
        const w = list[weak][0], s = list[strong][0];
        const edge = Math.max(Math.abs((w >> 4) * 2 - 7), Math.abs((w & 7) * 2 - 7)) + Math.min(Math.abs((w >> 4) * 2 - 7), Math.abs((w & 7) * 2 - 7));
        const dist = Math.abs((w >> 4) - (s >> 4)) + Math.abs((w & 7) - (s & 7));
        v += (strong ? -1 : 1) * (edge * 8 + (14 - dist) * 6);
      }
    }
    return (side ? -v : v) + 10;
  }

  function drawn() {
    if (half >= 100) return true;
    for (let i = sp - 2, stop = Math.max(0, sp - half); i >= stop; i -= 2) if (uA[i] === hA && uB[i] === hB) return true;
    if (phase <= 1 && count[0] + count[1] <= 3) {
      if (count[0] + count[1] === 2) return true;
      return phase === 1; // king + minor piece against king
    }
    return false;
  }

  /* ---- Search ---- */
  let nodes = 0, deadline = Infinity, nodeCap = Infinity, stopped = false, quiet = true;
  const now = () => performance.now();
  const checkStop = () => { if ((nodes & 1023) === 0 && (nodes >= nodeCap || now() > deadline)) stopped = true; };

  function order(from, to, hashMove, ply, inQ) {
    const h = history[side], k1 = killers[ply * 2], k2 = killers[ply * 2 + 1];
    for (let i = from; i < to; i++) {
      const m = buf[i], cap = (m >> 14) & 7, promo = (m >> 18) & 7;
      let s;
      if (m === hashMove) s = 1e9;
      else if (cap) {
        const at = board[m & 127] & 7;
        s = 1e7 + cap * 1000 - at * 10 + promo * 500;
        if (!inQ && SEE_VAL[at] > SEE_VAL[cap] + 50 && see(m) < 0) s = -1e6 + cap * 1000;
      } else if (promo) s = promo === 5 ? 9e6 : -2e6;
      else if (m === k1) s = 8e6;
      else if (m === k2) s = 7.9e6;
      else s = h[((m & 127) << 7) | ((m >> 7) & 127)];
      score[i] = s;
    }
  }
  function pickNext(i, end) {
    let b = i;
    for (let j = i + 1; j < end; j++) if (score[j] > score[b]) b = j;
    if (b !== i) {
      const m = buf[i], s = score[i];
      buf[i] = buf[b]; score[i] = score[b]; buf[b] = m; score[b] = s;
    }
    return buf[i];
  }

  function qsearch(alpha, beta, ply) {
    nodes++;
    checkStop();
    if (stopped) return 0;
    const check = ply < 100 && inCheck();
    let best = -MATE + ply;
    if (!check) {
      best = evaluate();
      if (best >= beta || ply > 110) return best;
      if (best > alpha) alpha = best;
    }
    const at = ply * 256, end = gen(at, !check);
    order(at, end, 0, ply, true);
    const base = best;
    for (let i = at; i < end; i++) {
      const m = pickNext(i, end);
      if (!check) {
        const cap = (m >> 14) & 7;
        if (!((m >> 18) & 7)) {
          if (base + SEE_VAL[cap] + 160 < alpha) continue;
          if (SEE_VAL[board[m & 127] & 7] > SEE_VAL[cap] && see(m) < 0) continue;
        }
      }
      make(m);
      if (attacked(list[side ^ 1][0], side)) { unmake(m); continue; }
      const v = -qsearch(-beta, -alpha, ply + 1);
      unmake(m);
      if (stopped) return 0;
      if (v > best) {
        best = v;
        if (v > alpha) alpha = v;
        if (v >= beta) return v;
      }
    }
    return best;
  }

  function search(depth, alpha, beta, ply, allowNull) {
    if (ply && drawn()) return 0;
    const check = inCheck();
    if (check && ply < 60) depth++;
    if (depth <= 0) return quiet ? qsearch(alpha, beta, ply) : (nodes++, legalMovesExist(ply) ? evaluate() : check ? -MATE + ply : 0);
    nodes++;
    checkStop();
    if (stopped) return 0;
    if (ply > 100) return evaluate();
    alpha = Math.max(alpha, -MATE + ply);
    beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;

    const pv = beta - alpha > 1;
    const slot = hA & (SIZE - 1);
    let hashMove = 0;
    if (ttKey[slot] === hA && ttLock[slot] === hB && ttInfo[slot]) {
      hashMove = ttMove[slot];
      const d = ttInfo[slot] >> 2, bound = ttInfo[slot] & 3;
      if (d >= depth && !pv && ply) {
        let v = ttScore[slot];
        if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply;
        if (bound === 1 || (bound === 2 && v >= beta) || (bound === 3 && v <= alpha)) return v;
      }
    }
    const still = check ? 0 : evaluate();
    if (!pv && !check && Math.abs(beta) < MATE - 200) {
      if (depth <= 5 && still - 85 * depth >= beta) return still;
      const pieces = phase > 0 && count[side] > 1;
      if (allowNull && depth >= 3 && still >= beta && pieces && hasPiece(side)) {
        uCastle[sp] = castling; uEp[sp] = ep; uHalf[sp] = half; uA[sp] = hA; uB[sp] = hB;
        if (ep) { hA ^= zobEp[ep][0]; hB ^= zobEp[ep][1]; ep = 0; }
        side ^= 1; hA ^= zobSide[0]; hB ^= zobSide[1]; half = 0; sp++;
        const v = -search(depth - 3 - (depth >> 2), -beta, -beta + 1, ply + 1, false);
        sp--; side ^= 1;
        ep = uEp[sp]; half = uHalf[sp]; hA = uA[sp]; hB = uB[sp];
        if (stopped) return 0;
        if (v >= beta) return v > MATE - 200 ? beta : v;
      }
    }
    if (pv && !hashMove && depth >= 5) {
      search(depth - 2, alpha, beta, ply, false);
      if (stopped) return 0;
      if (ttKey[slot] === hA && ttLock[slot] === hB) hashMove = ttMove[slot];
    }

    const at = ply * 256, end = gen(at, false);
    order(at, end, hashMove, ply, false);
    const alpha0 = alpha;
    let best = -MATE + ply, bestMove = 0, tried = 0;
    for (let i = at; i < end; i++) {
      const m = pickNext(i, end);
      const calm = !((m >> 14) & 15) && !((m >> 18) & 7);
      if (calm && !pv && !check && tried > 0 && depth <= 4 && best > -MATE + 200) {
        if (still + 90 + 80 * depth <= alpha) continue; // hopeless quiet move
        if (tried > 6 + depth * depth * 2) continue;
      }
      make(m);
      if (attacked(list[side ^ 1][0], side)) { unmake(m); continue; }
      tried++;
      let v;
      if (tried === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let cut = 0;
        if (depth >= 3 && tried > 3 && calm && !check) {
          cut = 1 + (tried > 8 ? 1 : 0) + (tried > 20 ? 1 : 0) + (depth > 7 ? 1 : 0) - (pv ? 1 : 0);
          if (score[i] >= 7.9e6) cut--;
          cut = Math.max(0, Math.min(cut, depth - 2));
        }
        v = -search(depth - 1 - cut, -alpha - 1, -alpha, ply + 1, true);
        if (cut && v > alpha) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      unmake(m);
      if (stopped) return 0;
      if (v > best) {
        best = v; bestMove = m;
        if (v > alpha) alpha = v;
        if (v >= beta) {
          if (calm) {
            if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
            const h = history[side], k = ((m & 127) << 7) | ((m >> 7) & 127);
            h[k] += depth * depth;
            if (h[k] > 5e6) for (let j = 0; j < h.length; j++) h[j] >>= 1;
          }
          break;
        }
      }
    }
    if (!tried) return check ? -MATE + ply : 0;
    let v = best;
    if (v > MATE - 200) v += ply; else if (v < -MATE + 200) v -= ply;
    ttKey[slot] = hA; ttLock[slot] = hB; ttMove[slot] = bestMove; ttScore[slot] = v;
    ttInfo[slot] = (Math.max(0, depth) << 2) | (best >= beta ? 2 : best > alpha0 ? 1 : 3);
    return best;
  }
  function hasPiece(c) {
    for (let i = 1; i < count[c]; i++) if ((board[list[c][i]] & 7) !== 1) return true;
    return false;
  }
  function legalMovesExist(ply) {
    const at = ply * 256, end = gen(at, false);
    for (let i = at; i < end; i++) {
      const m = buf[i];
      make(m);
      const bad = attacked(list[side ^ 1][0], side);
      unmake(m);
      if (!bad) return true;
    }
    return false;
  }

  function begin(ms, cap, withQ) {
    nodes = 0; stopped = false; quiet = withQ;
    deadline = now() + ms; nodeCap = cap;
    killers.fill(0);
    for (const h of history) for (let j = 0; j < h.length; j++) h[j] >>= 3;
  }

  /** Best move by iterative deepening. */
  function think({ ms = 1000, nodes: cap = Infinity, depth = 40 } = {}) {
    const moves = legalMoves();
    if (!moves.length) return null;
    begin(ms, cap, true);
    const start = now();
    let best = moves[0], value = 0, reached = 0;
    for (let d = 1; d <= depth; d++) {
      let lo = d > 4 ? value - 35 : -MATE, hi = d > 4 ? value + 35 : MATE;
      let v;
      for (;;) {
        v = search(d, lo, hi, 0, false);
        if (stopped) break;
        if (v <= lo) lo = Math.max(-MATE, lo - 200 < -2000 ? -MATE : lo - 200);
        else if (v >= hi) hi = Math.min(MATE, hi + 200 > 2000 ? MATE : hi + 200);
        else break;
      }
      const slot = hA & (SIZE - 1);
      if (ttKey[slot] === hA && ttLock[slot] === hB && moves.includes(ttMove[slot]) && (!stopped || (ttInfo[slot] >> 2) >= d)) best = ttMove[slot];
      if (stopped) break;
      value = v; reached = d;
      if (moves.length === 1 || Math.abs(v) > MATE - 200 && d >= MATE - Math.abs(v)) break;
      if (now() - start > ms * 0.55) break;
    }
    return { move: best, uci: moveUci(best), value, depth: reached, nodes };
  }

  /** Exact values of all root moves within `margin` of the best. */
  function scoreAll(depth, { margin = Infinity, withQ = true, ms = Infinity } = {}) {
    begin(ms, Infinity, withQ);
    let top = -MATE;
    const out = legalMoves().map((m) => ({ m, uci: moveUci(m), v: 0 }));
    // promising moves first, so the window closes early
    for (const x of out) { make(x.m); x.v = -qsearch(-MATE, MATE, 1); unmake(x.m); }
    out.sort((a, b) => b.v - a.v);
    const floorOf = () => (margin === Infinity ? -MATE : Math.max(-MATE, top - margin));
    for (const x of out) {
      make(x.m);
      const floor = floorOf();
      x.v = -search(depth - 1, -MATE, -floor, 1, true);
      x.exact = x.v > floor;
      unmake(x.m);
      if (x.v > top) top = x.v;
    }
    return out.sort((a, b) => b.v - a.v);
  }

  /** A deliberately limited opponent: shallow view, shaky judgement, sometimes simply careless. */
  function play({ depth, noise = 0, careless = 0, withQ = true, ms, nodes: cap }, random = Math.random) {
    if (!depth) return think({ ms, nodes: cap });
    ttInfo.fill(0);
    if (careless && random() < careless) {
      const all = legalMoves();
      return all.length ? { uci: moveUci(all[Math.floor(random() * all.length)]) } : null;
    }
    const all = scoreAll(depth, { margin: noise * 5 + 1, withQ });
    let best = null, bv = -Infinity;
    for (const x of all) {
      if (!x.exact && best) continue;
      const v = x.v + (Math.abs(x.v) > MATE - 200 ? 0 : (random() + random() + random() - 1.5) * 1.6 * noise);
      if (v > bv) { bv = v; best = x; }
    }
    return best && { uci: best.uci, value: best.v };
  }

  function perft(d) {
    if (!d) return 1;
    let n = 0;
    for (const m of legalMoves()) { make(m); n += perft(d - 1); unmake(m); }
    return n;
  }
  const clear = () => { ttInfo.fill(0); ttKey.fill(0); for (const h of history) h.fill(0); };

  return { setPosition, think, scoreAll, play, perft, clear, legal: () => legalMoves().map(moveUci), inCheck, evaluate, push: (uci) => make(legalMoves().find((m) => moveUci(m) === uci)) };
}
