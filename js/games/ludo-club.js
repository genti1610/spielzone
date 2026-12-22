// Ludo Club — 15x15 Classic Board, 52-Cell Track, 4 Home Columns, 1–4 Human Players + Bots, Animated 3D Tokens
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  draw3DSphere,
  isPortrait,
  isTouch,
} from './engine.js';

// Board coordinates (desktop logical units); on phones the board is drawn scaled.
const CELL = 34;
const BX = 28;
const BY = 25;

// 52-cell loop as [col, row] — play order runs clockwise around the cross.
const PATH = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0],
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7],
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14],
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7],
  [0, 6],
];

// Safe squares: all four start squares + the four star squares (8 steps after each start).
const SAFE = new Set([0, 13, 26, 39, 8, 21, 34, 47]);
const START_OWNER = new Map([[0, 0], [13, 1], [26, 2], [39, 3]]);

const PLAYERS = [
  {
    name: 'Rot',
    color: '#e5484d',
    light: '#ffb3b6',
    start: 0,
    yard: [0, 0],
    side: 'left',
    home: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  },
  {
    name: 'Grün',
    color: '#30a46c',
    light: '#8ee5bd',
    start: 13,
    yard: [9, 0],
    side: 'top',
    home: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  },
  {
    name: 'Gelb',
    color: '#f5c451',
    light: '#ffe6a3',
    start: 26,
    yard: [9, 9],
    side: 'right',
    home: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  },
  {
    name: 'Blau',
    color: '#3e8ef7',
    light: '#a8d1ff',
    start: 39,
    yard: [0, 9],
    side: 'bottom',
    home: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  },
];

const YARD_SLOTS = [[1.5, 1.5], [4.5, 1.5], [1.5, 4.5], [4.5, 4.5]];

const FINISH_OFFSETS = {
  left: [[-38, -11], [-19, -9], [-38, 11], [-19, 9]],
  top: [[-11, -38], [-9, -19], [11, -38], [9, -19]],
  right: [[38, -11], [19, -9], [38, 11], [19, 9]],
  bottom: [[-11, 38], [-9, 19], [11, 38], [9, 19]],
};

const PIP_LAYOUT = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Screen layout: landscape with side panel, or portrait with the controls below the board.
function buildLayout(container) {
  if (!isPortrait(container)) {
    const px = 556;
    const pw = 284;
    return {
      key: 'land',
      portrait: false,
      W: 860,
      H: 560,
      k: 1,
      ox: BX,
      oy: BY,
      panel: { x: px, y: BY, w: pw, h: 510 },
      menu: { x: px + 16, y: 272, w: pw - 32, h: 34 },
      die: { x: px + pw / 2 - 44, y: 338, w: 88, h: 88 },
      roll: { x: px + pw / 2 - 52, y: 330, w: 104, h: 104 },
    };
  }
  const W = 390;
  const H = Math.max(500, Math.min(780, Math.round((W * container.clientHeight) / Math.max(1, container.clientWidth))));
  const compact = H < 600;
  const bannerH = compact ? 40 : 48;
  const chipH = compact ? 36 : 48;
  const dieS = compact ? 70 : 88;
  const size = Math.min(384, H - bannerH - chipH - dieS - 24);
  const gap = Math.max(4, Math.min(22, Math.floor((H - bannerH - chipH - dieS - size) / 5)));
  const banner = { x: 3, y: Math.max(4, Math.floor((H - bannerH - chipH - dieS - size - gap * 3) / 2)), w: W - 6, h: bannerH };
  const oy = banner.y + bannerH + gap;
  const chipsY = oy + size + gap;
  const rowY = chipsY + chipH + gap;
  return {
    key: `port-${H}`,
    portrait: true,
    compact,
    W,
    H,
    k: size / (15 * CELL),
    ox: (W - size) / 2,
    oy,
    banner,
    chips: [0, 1, 2, 3].map((i) => ({ x: 3 + i * 97, y: chipsY, w: 93, h: chipH })),
    die: { x: 8, y: rowY, w: dieS, h: dieS },
    roll: { x: dieS + 20, y: rowY, w: W - dieS - 20 - 85, h: dieS },
    menu: { x: W - 77, y: rowY, w: 74, h: dieS },
  };
}

// Intro (player count) and winner dialogs, centred on the whole canvas.
function setupRects(L) {
  const w = Math.min(360, L.W - 24);
  const h = 318;
  const card = { x: (L.W - w) / 2, y: (L.H - h) / 2, w, h };
  const bw = (w - 32 - 24) / 4;
  return {
    card,
    counts: [1, 2, 3, 4].map((n) => ({ n, x: card.x + 16 + (n - 1) * (bw + 8), y: card.y + 108, w: bw, h: 62 })),
    start: { x: card.x + 16, y: card.y + 250, w: w - 32, h: 52 },
  };
}

function winRects(L) {
  const w = Math.min(360, L.W - 24);
  const h = 340;
  const card = { x: (L.W - w) / 2, y: (L.H - h) / 2, w, h };
  const bw = (w - 40) / 2;
  return {
    card,
    again: { x: card.x + 16, y: card.y + h - 64, w: bw, h: 48 },
    menu: { x: card.x + 24 + bw, y: card.y + h - 64, w: bw, h: 48 },
  };
}

export function mountLudoClub(container, { onScore = () => {}, getBest = () => 0, sound, net } = {}) {
  let L = null;
  let canvas = null;
  let ctx = null;

  const CENTER_X = BX + 7.5 * CELL;
  const CENTER_Y = BY + 7.5 * CELL;

  // ---------- State ----------
  let state = 'intro'; // intro | playing | over
  let paused = false;
  let current = 0;
  let phase = 'roll'; // roll | rolling | pick | moving | resolve
  let dice = 1;
  let diceShown = 1;
  let sixStreak = 0;
  let rollSpinT = 0;
  let waitT = 0;
  let extraTurn = false;
  let legal = [];
  let anim = null;
  let returns = []; // captured tokens flying back to their yard
  let message = '';
  let humans = 1;
  let tokens = [];
  let winner = -1;
  let overT = 0;
  let capturesBy = [0, 0, 0, 0]; // opponents sent home, per colour
  let particles = [];
  let floaters = [];
  let flashCells = [];
  let shake = 0;
  let timeNow = 0;
  let rafId = 0;
  let lastTime = 0;

  // Online: the host owns the game (dice, rules, bots); guests send wishes and replay its snapshots.
  const online = Boolean(net);
  const isGuest = () => online && !net.isHost;
  let seats = [null, null, null, null]; // player id per colour, null = bot
  let round = 0;
  let rollNo = 0;
  let synced = !online;
  let awaiting = 0; // guest: a wish is on its way to the host
  let sentSignature = '';
  let queue = []; // guest: snapshots not yet shown
  let hostWasHere = true;
  let confirmUntil = 0; // host: second tap needed to drop a running round
  let ticker = null;
  let netTimer = null;
  const goneSince = new Map();
  const unsubscribe = [];

  const playerOf = (id) => net.players().find((p) => p.id === id);
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const mySeat = () => (online ? seats.indexOf(net.selfId) : 0);

  // Does a person (not the bot) play this colour right now? A dropped player gets 10 s to come back.
  function isHuman(p) {
    if (!online) return p < humans;
    const player = seats[p] && playerOf(seats[p]);
    if (!player) return false;
    if (player.connected) return true;
    return net.isHost && Date.now() - (goneSince.get(player.id) ?? Date.now()) < 10000;
  }

  // Is this colour played at this screen?
  const mine = (p) => (online ? seats[p] === net.selfId : p < humans);
  const ownerName = (p) => (seats[p] && playerOf(seats[p])?.name) || PLAYERS[p].name;

  // ---------- Geometry helpers ----------
  function cellCenter(c, r) {
    return { x: BX + (c + 0.5) * CELL, y: BY + (r + 0.5) * CELL };
  }

  function yardPoint(pi, ti) {
    const p = PLAYERS[pi];
    const [sx, sy] = YARD_SLOTS[ti];
    return {
      x: BX + (p.yard[0] + sx) * CELL,
      y: BY + (p.yard[1] + sy) * CELL,
    };
  }

  function finishedPoint(pi, ti) {
    const [dx, dy] = FINISH_OFFSETS[PLAYERS[pi].side][ti];
    return { x: CENTER_X + dx, y: CENTER_Y + dy };
  }

  function posPoint(pi, ti, pos) {
    if (pos === -1) return yardPoint(pi, ti);
    if (pos >= 0 && pos <= 50) {
      const [c, r] = PATH[(PLAYERS[pi].start + pos) % 52];
      return cellCenter(c, r);
    }
    if (pos >= 51 && pos <= 55) {
      const [c, r] = PLAYERS[pi].home[pos - 51];
      return cellCenter(c, r);
    }
    if (pos === 56) return finishedPoint(pi, ti);
    return { x: CENTER_X, y: CENTER_Y };
  }

  function trackOccupants(loopIdx) {
    const list = [];
    for (let p = 0; p < 4; p++) {
      for (let k = 0; k < 4; k++) {
        const pos = tokens[p][k];
        if (pos >= 0 && pos <= 50 && (PLAYERS[p].start + pos) % 52 === loopIdx) {
          list.push([p, k]);
        }
      }
    }
    return list;
  }

  function tokenDrawPos(pi, ti) {
    const pos = tokens[pi][ti];
    if (pos === -1) {
      const pt = yardPoint(pi, ti);
      return { x: pt.x, y: pt.y, r: 13 };
    }
    if (pos >= 0 && pos <= 50) {
      const loop = (PLAYERS[pi].start + pos) % 52;
      const [c, r] = PATH[loop];
      const base = cellCenter(c, r);
      const occ = trackOccupants(loop);
      if (occ.length <= 1) return { x: base.x, y: base.y, r: 11.8 };
      const idx = Math.max(0, occ.findIndex(([p, k]) => p === pi && k === ti));
      const ang = (idx / occ.length) * Math.PI * 2 - Math.PI / 2;
      const rad = 7;
      return { x: base.x + Math.cos(ang) * rad, y: base.y + Math.sin(ang) * rad, r: 9.4 };
    }
    if (pos >= 51 && pos <= 55) {
      const [c, r] = PLAYERS[pi].home[pos - 51];
      const pt = cellCenter(c, r);
      return { x: pt.x, y: pt.y, r: 10.5 };
    }
    if (pos === 56) {
      const pt = finishedPoint(pi, ti);
      return { x: pt.x, y: pt.y, r: 8.8 };
    }
    return { x: 0, y: 0, r: 0 };
  }

  // ---------- Game rules ----------
  function getLegalMoves(pi, d) {
    const out = [];
    tokens[pi].forEach((pos, ti) => {
      if (pos === -2) return;
      if (pos === -1) {
        if (d === 6) out.push({ tokenIdx: ti, from: -1, to: 0 });
      } else if (pos >= 0 && pos < 56) {
        const to = pos + d;
        if (to <= 56) out.push({ tokenIdx: ti, from: pos, to });
      }
    });
    return out;
  }

  function captureTargetsAt(pi, loopIdx) {
    const list = [];
    for (let opp = 0; opp < 4; opp++) {
      if (opp === pi) continue;
      for (let k = 0; k < 4; k++) {
        const pos = tokens[opp][k];
        if (pos >= 0 && pos <= 50 && (PLAYERS[opp].start + pos) % 52 === loopIdx) {
          list.push({ opp, k, pos });
        }
      }
    }
    return list;
  }

  function threatLevel(pi, loopIdx) {
    if (SAFE.has(loopIdx)) return 0;
    let threat = 0;
    for (let opp = 0; opp < 4; opp++) {
      if (opp === pi) continue;
      for (let k = 0; k < 4; k++) {
        const pos = tokens[opp][k];
        if (pos < 0 || pos > 50) continue;
        const oppLoop = (PLAYERS[opp].start + pos) % 52;
        const diff = (loopIdx - oppLoop + 52) % 52;
        if (diff >= 1 && diff <= 6 && pos + diff <= 50) threat += 1;
      }
    }
    return threat;
  }

  function pickBotMove() {
    const pi = current;
    let best = legal[0];
    let bestScore = -Infinity;
    for (const mv of legal) {
      let sc = 0;
      if (mv.from === -1) {
        const yardCount = tokens[pi].filter((pos) => pos === -1).length;
        sc += 58 + (yardCount >= 3 ? 12 : 0);
      }
      if (mv.to === 56) {
        sc += 130;
      } else if (mv.to >= 51) {
        sc += 48 + mv.to * 0.25;
      } else {
        sc += mv.to * 0.28;
        const loop = (PLAYERS[pi].start + mv.to) % 52;
        if (SAFE.has(loop)) sc += 26;
        const caps = captureTargetsAt(pi, loop);
        for (const cap of caps) sc += 95 + cap.pos * 0.7;
        if (!SAFE.has(loop)) sc -= threatLevel(pi, loop) * 24;
        if (mv.from >= 0 && mv.from <= 50) {
          const fromLoop = (PLAYERS[pi].start + mv.from) % 52;
          if (!SAFE.has(fromLoop)) sc += threatLevel(pi, fromLoop) * 16;
        }
      }
      if (mv.from >= 51 && mv.from < 56) sc += 8;
      sc += Math.random() * 2;
      if (sc > bestScore) {
        bestScore = sc;
        best = mv;
      }
    }
    return best;
  }

  function computeScore() {
    let score = 0;
    const me = mySeat();
    if (me < 0) return 0;
    for (const pos of tokens[me]) {
      if (pos > 0) score += Math.min(pos, 56) * 2;
    }
    score += capturesBy[me] * 40;
    if (winner === me) score += 500;
    return score;
  }

  function updateScore() {
    onScore(computeScore());
  }

  function resetBoard() {
    tokens = PLAYERS.map(() => [-1, -1, -1, -1]);
    current = 0;
    phase = 'roll';
    dice = 1;
    diceShown = 1;
    sixStreak = 0;
    rollSpinT = 0;
    waitT = 0;
    extraTurn = false;
    legal = [];
    anim = null;
    returns = [];
    message = '';
    winner = -1;
    overT = 0;
    capturesBy = [0, 0, 0, 0];
    particles = [];
    floaters = [];
    flashCells = [];
    shake = 0;
  }

  const turnName = () => {
    if (online) return mine(current) ? 'Du' : isHuman(current) ? ownerName(current) : PLAYERS[current].name;
    return humans === 1 && current === 0 ? 'Du' : PLAYERS[current].name;
  };

  function rollPrompt() {
    if (!isHuman(current)) return 'Bot würfelt …';
    return isTouch() ? 'Tippe auf den Würfel' : 'Würfel anklicken oder Leertaste';
  }

  function beginTurn(p) {
    current = p;
    phase = 'roll';
    legal = [];
    extraTurn = false;
    sixStreak = 0;
    waitT = isHuman(p) ? 0 : 0.55;
    message = rollPrompt();
  }

  function openSetup() {
    resetBoard();
    state = 'intro';
    onScore(0);
  }

  function restart() {
    if (online) {
      if (net.isHost) newOnlineRound();
      return;
    }
    newRound();
  }

  function newRound() {
    resetBoard();
    state = 'playing';
    onScore(0);
    beginTurn(0);
  }

  function doRoll() {
    if (state !== 'playing' || phase !== 'roll') return;
    sound?.dice?.();
    rollNo++;
    phase = 'rolling';
    rollSpinT = 0;
    diceShown = 1 + Math.floor(Math.random() * 6);
    message = 'Würfel rollt …';
  }

  function finishRoll() {
    dice = 1 + Math.floor(Math.random() * 6);
    diceShown = dice;
    if (dice === 6) sixStreak++;
    else sixStreak = 0;

    if (sixStreak >= 3) {
      message = 'Dreimal die 6: Zug verfällt';
      extraTurn = false;
      phase = 'resolve';
      waitT = 0.85;
      legal = [];
      sound?.hit?.();
      return;
    }

    legal = getLegalMoves(current, dice);
    if (legal.length === 0) {
      const waiting = tokens[current].every((pos) => pos === -1 || pos === 56);
      message = waiting ? `${dice} gewürfelt – raus nur mit einer 6` : `${dice} gewürfelt – kein Zug möglich`;
      extraTurn = dice === 6;
      phase = 'resolve';
      waitT = 1.1;
      return;
    }

    phase = 'pick';
    waitT = 0.45;
    if (!isHuman(current)) message = `${dice} gewürfelt`;
    else message = isSingleChoice() ? `${dice} gewürfelt` : `${dice} gewürfelt – Figur wählen`;
  }

  // Several tokens on the same field (or all in the yard) are one and the same choice.
  function isSingleChoice() {
    return legal.every((mv) => mv.from === legal[0].from);
  }

  function executeMove(mv) {
    if (!mv || state !== 'playing') return;
    phase = 'moving';
    sound?.click?.();
    const pi = current;
    const ti = mv.tokenIdx;
    const from = tokens[pi][ti];
    const steps = [];
    if (from === -1) steps.push(0);
    else {
      for (let p = from + 1; p <= mv.to; p++) steps.push(p);
    }
    tokens[pi][ti] = -2;
    anim = { pi, ti, from, steps, idx: 0, t: 0, dur: 0.14, to: mv.to };
    message = isHuman(pi) ? 'Figur zieht …' : 'Bot zieht …';
  }

  function nextTurn() {
    const next = (current + 1) % 4;
    beginTurn(next);
  }

  function finishAnim(landed) {
    const { pi, ti, to } = anim;
    anim = null;
    tokens[pi][ti] = landed;
    extraTurn = dice === 6;
    let captured = 0;

    message = '';
    if (to <= 50) {
      const loopIdx = (PLAYERS[pi].start + to) % 52;
      if (!SAFE.has(loopIdx)) {
        for (let opp = 0; opp < 4; opp++) {
          if (opp === pi) continue;
          for (let k = 0; k < 4; k++) {
            const pos = tokens[opp][k];
            if (pos >= 0 && pos <= 50 && (PLAYERS[opp].start + pos) % 52 === loopIdx) {
              const at = tokenDrawPos(opp, k);
              tokens[opp][k] = -1;
              returns.push({ pi: opp, ti: k, x: at.x, y: at.y, t: 0, dur: 0.55 });
              captured++;
              spawnCapture(opp, loopIdx);
            }
          }
        }
      }
      if (captured > 0) {
        extraTurn = true;
        shake = 1;
        sound?.hit?.();
        message = 'Geschlagen!';
        capturesBy[pi] += captured;
      }
    }

    if (to === 56) {
      extraTurn = true;
      sound?.powerup?.();
      spawnHomeBurst(pi, ti);
      message = 'Im Ziel!';
      if (tokens[pi].every((pos) => pos === 56)) {
        winner = pi;
        state = 'over';
        overT = 0;
        updateScore();
        if (online ? mine(pi) : isHuman(pi)) sound?.score?.();
        else sound?.gameover?.();
        return;
      }
    }

    updateScore();
    if (extraTurn && !message.includes('!')) message = 'Eine 6 – nochmal würfeln';
    else if (extraTurn) message += ' Nochmal würfeln.';
    phase = 'resolve';
    waitT = captured > 0 ? 0.75 : 0.4;
  }

  // ---------- Effects ----------
  function spawnParticles(x, y, color, count = 16, speed = 160) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      const life = 0.45 + Math.random() * 0.35;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life,
        max: life,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnFloater(x, y, text, color) {
    floaters.push({ x, y, text, color, life: 1, max: 1 });
  }

  function spawnCapture(opp, loopIdx) {
    const [c, r] = PATH[loopIdx];
    const pt = cellCenter(c, r);
    const p = PLAYERS[opp];
    spawnParticles(pt.x, pt.y, p.color, 18, 180);
    flashCells.push({ x: pt.x, y: pt.y, color: p.color, life: 0.5, max: 0.5 });
    spawnFloater(pt.x, pt.y - 14, 'Geschlagen!', '#ffd9d9');
  }

  function spawnConfetti() {
    const x = BX + Math.random() * 15 * CELL;
    spawnParticles(x, BY + Math.random() * 5 * CELL, PLAYERS[Math.floor(Math.random() * 4)].color, 10, 130);
  }

  function spawnHomeBurst(pi, ti) {
    const pt = finishedPoint(pi, ti);
    spawnParticles(pt.x, pt.y, PLAYERS[pi].color, 22, 170);
    spawnFloater(CENTER_X, BY + 6 * CELL + 14, 'ZU HAUSE!', '#ffffff');
  }

  function updateEffects(dt) {
    timeNow += dt;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        floaters.splice(i, 1);
        continue;
      }
      f.y -= 34 * dt;
    }
    for (let i = flashCells.length - 1; i >= 0; i--) {
      flashCells[i].life -= dt;
      if (flashCells[i].life <= 0) flashCells.splice(i, 1);
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 3.5);
    for (let i = returns.length - 1; i >= 0; i--) {
      returns[i].t += dt;
      if (returns[i].t >= returns[i].dur) returns.splice(i, 1);
    }
  }

  // ---------- Update ----------
  function update(dt) {
    updateEffects(dt);
    if (state === 'over') {
      const before = Math.floor(overT / 0.25);
      overT += dt;
      if (overT < 4 && Math.floor(overT / 0.25) !== before) spawnConfetti();
    }
    if (isGuest()) drainQueue();
    if (state !== 'playing') return;

    if (phase === 'roll') {
      if (!isGuest() && !isHuman(current)) {
        waitT -= dt;
        if (waitT <= 0) doRoll();
      }
    } else if (phase === 'rolling') {
      rollSpinT += dt;
      diceShown = 1 + (Math.floor(rollSpinT * 16) % 6);
      if (rollSpinT >= 0.52 && !isGuest()) finishRoll();
    } else if (phase === 'pick' && !isGuest()) {
      if (!isHuman(current)) {
        waitT -= dt;
        if (waitT <= 0) executeMove(pickBotMove());
      } else if (isSingleChoice()) {
        waitT -= dt;
        if (waitT <= 0) executeMove(legal[0]);
      }
    } else if (phase === 'moving') {
      if (anim) {
        anim.t += dt;
        if (anim.t >= anim.dur) {
          anim.t -= anim.dur;
          const landed = anim.steps[anim.idx];
          anim.idx++;
          sound?.tone?.(430 + anim.idx * 22, 0.03, 'triangle', 0.05);
          if (anim.idx >= anim.steps.length) finishAnim(landed);
        }
      }
    } else if (phase === 'resolve' && !isGuest()) {
      waitT -= dt;
      if (waitT <= 0) {
        if (state !== 'playing') return;
        if (extraTurn) {
          phase = 'roll';
          legal = [];
          if (!message.includes('!')) message = isHuman(current) ? 'Nochmal würfeln' : 'Bot würfelt nochmal …';
          waitT = isHuman(current) ? 0 : 0.55;
        } else {
          nextTurn();
        }
      }
    }
  }

  // ---------- Drawing ----------
  function drawStar(cx, cy, outer, inner, points, color) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawYard(pi) {
    const p = PLAYERS[pi];
    const x = BX + p.yard[0] * CELL;
    const y = BY + p.yard[1] * CELL;
    const size = 6 * CELL;

    ctx.fillStyle = hexToRgba(p.color, 0.13);
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 12);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(p.color, 0.45);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const ix = x + CELL;
    const iy = y + CELL;
    const is = 4 * CELL;
    ctx.fillStyle = hexToRgba(p.color, 0.16);
    ctx.beginPath();
    ctx.roundRect(ix, iy, is, is, 10);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(p.color, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const [sx, sy] of YARD_SLOTS) {
      const cx = x + sx * CELL;
      const cy = y + sy * CELL;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.arc(cx, cy, CELL * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(p.color, 0.55);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, CELL * 0.52 - 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawTrackCell(i) {
    const [c, r] = PATH[i];
    const x = BX + c * CELL + 2;
    const y = BY + r * CELL + 2;
    const s = CELL - 4;
    const owner = START_OWNER.get(i);
    const cx = BX + (c + 0.5) * CELL;
    const cy = BY + (r + 0.5) * CELL;

    if (owner !== undefined) {
      const p = PLAYERS[owner];
      const g = ctx.createLinearGradient(x, y, x, y + s);
      g.addColorStop(0, hexToRgba(p.color, 0.92));
      g.addColorStop(1, hexToRgba(p.color, 0.55));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, 7);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(p.light, 0.7);
      ctx.lineWidth = 1;
      ctx.stroke();

      const [nc, nr] = PATH[(i + 1) % 52];
      const dx = nc - c;
      const dy = nr - r;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -5.5);
      ctx.lineTo(-5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (SAFE.has(i)) {
      ctx.fillStyle = '#232a37';
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawStar(cx, cy, 8.5, 3.8, 5, '#d8b45a');
    } else {
      ctx.fillStyle = '#1a1f28';
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawHomeColumn(pi) {
    const p = PLAYERS[pi];
    for (let j = 0; j < 5; j++) {
      const [c, r] = p.home[j];
      const x = BX + c * CELL + 2;
      const y = BY + r * CELL + 2;
      const s = CELL - 4;
      const a = 0.34 + j * 0.09;
      const g = ctx.createLinearGradient(x, y, x + s, y + s);
      g.addColorStop(0, hexToRgba(p.color, a));
      g.addColorStop(1, hexToRgba(p.color, Math.min(1, a + 0.16)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, 7);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(p.light, 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawCenter() {
    const x0 = BX + 6 * CELL;
    const y0 = BY + 6 * CELL;
    const x1 = BX + 9 * CELL;
    const y1 = BY + 9 * CELL;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, y0, 3 * CELL, 3 * CELL, 10);
    ctx.clip();

    const tris = [
      { pts: [[x0, y0], [x0, y1], [CENTER_X, CENTER_Y]], color: PLAYERS[0].color },
      { pts: [[x0, y0], [x1, y0], [CENTER_X, CENTER_Y]], color: PLAYERS[1].color },
      { pts: [[x1, y0], [x1, y1], [CENTER_X, CENTER_Y]], color: PLAYERS[2].color },
      { pts: [[x0, y1], [x1, y1], [CENTER_X, CENTER_Y]], color: PLAYERS[3].color },
    ];
    for (const tri of tris) {
      const g = ctx.createLinearGradient(CENTER_X, CENTER_Y, tri.pts[0][0], tri.pts[0][1]);
      g.addColorStop(0, hexToRgba(tri.color, 0.72));
      g.addColorStop(1, hexToRgba(tri.color, 0.28));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(tri.pts[0][0], tri.pts[0][1]);
      ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
      ctx.lineTo(tri.pts[2][0], tri.pts[2][1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x0, y0, 3 * CELL, 3 * CELL, 10);
    ctx.stroke();
  }

  function drawBoard() {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(BX - 3, BY + 3, 516, 516, 16);
    ctx.fill();
    ctx.fillStyle = '#11141b';
    ctx.beginPath();
    ctx.roundRect(BX - 3, BY - 3, 516, 516, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let pi = 0; pi < 4; pi++) drawYard(pi);
    for (let i = 0; i < 52; i++) drawTrackCell(i);
    for (let pi = 0; pi < 4; pi++) drawHomeColumn(pi);
    drawCenter();

    // The yard of the player on turn pulses
    if (state === 'playing') {
      const p = PLAYERS[current];
      ctx.strokeStyle = hexToRgba(p.light, 0.65 + 0.35 * Math.sin(timeNow * 5));
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(BX + p.yard[0] * CELL + 2, BY + p.yard[1] * CELL + 2, 6 * CELL - 4, 6 * CELL - 4, 11);
      ctx.stroke();
    }
  }

  function drawToken(x, y, radius, p) {
    const r = L.portrait ? radius * 1.14 : radius;
    draw3DSphere(ctx, x, y, r, p.color, 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawTokens() {
    const movable = new Map();
    if (state === 'playing' && phase === 'pick' && mine(current)) {
      for (const mv of legal) movable.set(`${current}:${mv.tokenIdx}`, mv);
    }

    // Destination ghosts for the legal moves of the active player.
    if (state === 'playing' && phase === 'pick' && mine(current)) {
      const p = PLAYERS[current];
      const pulse = 0.5 + 0.35 * Math.sin(timeNow * 6);
      for (const mv of legal) {
        const pt = posPoint(current, mv.tokenIdx, mv.to);
        ctx.strokeStyle = hexToRgba(p.light, pulse);
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(pt.x - CELL / 2 + 3, pt.y - CELL / 2 + 3, CELL - 6, CELL - 6, 6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (let pi = 0; pi < 4; pi++) {
      for (let ti = 0; ti < 4; ti++) {
        const pos = tokens[pi][ti];
        if (pos === -2) continue;
        if (returns.some((f) => f.pi === pi && f.ti === ti)) continue;
        const d = tokenDrawPos(pi, ti);
        const p = PLAYERS[pi];
        if (movable.has(`${pi}:${ti}`)) {
          const pulse = 6 + Math.sin(timeNow * 7) * 2;
          ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.3 * Math.sin(timeNow * 7)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r + pulse, 0, Math.PI * 2);
          ctx.stroke();
          const bob = Math.sin(timeNow * 7) * 2;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - d.r - pulse - 9 + bob);
          ctx.lineTo(d.x - 5, d.y - d.r - pulse - 16 + bob);
          ctx.lineTo(d.x + 5, d.y - d.r - pulse - 16 + bob);
          ctx.closePath();
          ctx.fill();
        }
        drawToken(d.x, d.y, d.r, p);
      }
    }

    for (const f of returns) {
      const t = easeInOut(clamp(f.t / f.dur, 0, 1));
      const home = yardPoint(f.pi, f.ti);
      drawToken(lerp(f.x, home.x, t), lerp(f.y, home.y, t) - Math.sin(t * Math.PI) * 46, 11.8, PLAYERS[f.pi]);
    }

    if (anim) {
      const prevPos = anim.idx === 0 ? anim.from : anim.steps[anim.idx - 1];
      const nextPos = anim.steps[anim.idx];
      const a = posPoint(anim.pi, anim.ti, prevPos);
      const b = posPoint(anim.pi, anim.ti, nextPos);
      const tt = easeInOut(clamp(anim.t / anim.dur, 0, 1));
      const x = lerp(a.x, b.x, tt);
      const y = lerp(a.y, b.y, tt) - Math.sin(tt * Math.PI) * 13;
      const p = PLAYERS[anim.pi];
      ctx.fillStyle = hexToRgba(p.light, 0.16);
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, Math.PI * 2);
      ctx.fill();
      drawToken(x, y, 12.2, p);
    }
  }

  function drawEffects() {
    for (const fc of flashCells) {
      const k = fc.life / fc.max;
      ctx.strokeStyle = hexToRgba(fc.color, k * 0.9);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fc.x, fc.y, CELL * 0.32 + (1 - k) * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = hexToRgba(p.color, a);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(14 / L.k)}px system-ui, -apple-system, sans-serif`;
    for (const f of floaters) {
      const a = clamp(f.life / f.max, 0, 1);
      ctx.fillStyle = `rgba(0,0,0,${0.55 * a})`;
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = hexToRgbaForText(f.color, a);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.textAlign = 'left';
  }

  function hexToRgbaForText(color, alpha) {
    if (color.startsWith('#')) return hexToRgba(color, alpha);
    return color;
  }

  function drawPips(cx, cy, value) {
    const gap = 20;
    const r = 7;
    const layout = PIP_LAYOUT[value] || PIP_LAYOUT[1];
    ctx.fillStyle = '#1c1e24';
    for (const [ox, oy] of layout) {
      ctx.beginPath();
      ctx.arc(cx + ox * gap, cy + oy * gap, value === 1 ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function text(str, x, y, { size = 13, weight = 600, color = '#e8eaef', align = 'left', mono = false } = {}) {
    ctx.font = `${weight} ${size}px ${mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : 'system-ui, -apple-system, sans-serif'}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function box(r, fill, stroke = 'rgba(255,255,255,0.07)', radius = 10) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, radius);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const homeCount = (pi) => tokens[pi].filter((pos) => pos === 56).length;

  const canRoll = () => state === 'playing' && phase === 'roll' && mine(current) && synced && !awaiting;

  function headline() {
    if (online && !synced) return 'Verbinde …';
    if (state === 'over') return `${online && seats[winner] ? ownerName(winner) : PLAYERS[winner].name} hat gewonnen`;
    if (state !== 'playing') return 'Bereit?';
    return turnName() === 'Du' ? `Du bist dran (${PLAYERS[current].name})` : `${PLAYERS[current].name} ist dran`;
  }

  // The host's message is written from its own chair: word turn prompts for this screen.
  function viewMessage() {
    if (!online) return message;
    if (!synced) return 'Warte auf den Host';
    if (phase === 'roll' && !message.includes('!')) {
      if (mine(current)) return rollPrompt();
      return isHuman(current) ? 'würfelt …' : 'Bot würfelt …';
    }
    if (phase === 'pick') {
      return mine(current) && !isSingleChoice() ? `${dice} gewürfelt – Figur wählen` : `${dice} gewürfelt`;
    }
    if (phase === 'moving') return 'Figur zieht …';
    return message;
  }

  // What stands next to a colour.
  function seatLabel(i) {
    if (mine(i) && (online || humans === 1)) return 'Du';
    if (!isHuman(i)) return 'Bot';
    return online ? ownerName(i) : 'Mensch';
  }

  function fit(str, maxWidth, size) {
    ctx.font = `600 ${size}px system-ui, -apple-system, sans-serif`;
    if (ctx.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
    return `${out}…`;
  }

  function menuLabel() {
    if (!online) return ['Neue', 'Runde'];
    if (!net.isHost) return ['Du:', mySeat() < 0 ? 'schaust zu' : PLAYERS[mySeat()].name];
    return timeNow < confirmUntil ? ['Wirklich?', 'Tippen'] : ['Neue', 'Runde'];
  }

  function drawDie() {
    let { x, y } = L.die;
    const { w } = L.die;
    if (state === 'playing' && phase === 'rolling' && !paused) {
      x += Math.sin(timeNow * 60) * 3;
      y += Math.cos(timeNow * 47) * 2;
    }
    if (state === 'playing') {
      ctx.strokeStyle = hexToRgba(PLAYERS[current].light, canRoll() ? 0.6 + 0.4 * Math.sin(timeNow * 5) : 0.45);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - 5, y - 5, w + 10, w + 10, 19);
      ctx.stroke();
    }
    drawBevelBlock(ctx, x, y, w, w, '#f2efe6', 16, 4);
    ctx.fillStyle = '#1c1e24';
    for (const [ox, oy] of PIP_LAYOUT[diceShown] || PIP_LAYOUT[1]) {
      ctx.beginPath();
      ctx.arc(x + w / 2 + ox * w * 0.25, y + w / 2 + oy * w * 0.25, w * (diceShown === 1 ? 0.105 : 0.085), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPanel() {
    const { panel, menu } = L;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(panel.x, panel.y + 4, panel.w, panel.h, 16);
    ctx.fill();
    box(panel, '#11141b', 'rgba(255,255,255,0.07)', 16);

    const px = panel.x + 16;
    text('SPIELER', px, panel.y + 34, { size: 11, weight: 700, color: '#858b9a' });
    text('Würfeln, schlagen, ins Ziel', px, panel.y + 56, { size: 12, weight: 500, color: '#a1a6b3' });

    for (let i = 0; i < 4; i++) {
      const p = PLAYERS[i];
      const ry = 96 + i * 42;
      const active = state === 'playing' && i === current;
      box({ x: px, y: ry, w: panel.w - 32, h: 34 }, active ? hexToRgba(p.color, 0.22) : 'rgba(255,255,255,0.03)', active ? p.color : 'rgba(255,255,255,0.05)', 9);
      draw3DSphere(ctx, px + 18, ry + 17, 8, p.color, 1.5);
      text(p.name, px + 34, ry + 17.5, { color: active ? '#ffffff' : '#b9bdc7' });
      text(online ? fit(seatLabel(i), 84, 11) : isHuman(i) ? 'Spieler' : 'Bot', px + 78, ry + 17.5, { size: 11, weight: 500, color: isHuman(i) ? '#8fd0ff' : '#70747e' });
      text(`${homeCount(i)}/4 im Ziel`, px + panel.w - 44, ry + 17.5, { size: 11, color: hexToRgba(p.light, 0.9), align: 'right', mono: true });
    }

    box(menu, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.1)', 9);
    const menuText = !online ? 'Neue Runde · Spielerzahl' : net.isHost ? menuLabel().join(' ').replace('Wirklich? Tippen', 'Wirklich? Nochmal klicken') : menuLabel().join(' ');
    text(menuText, menu.x + menu.w / 2, menu.y + menu.h / 2 + 0.5, { size: 12, color: '#c7cbd4', align: 'center' });

    drawDie();

    const color = state === 'playing' ? hexToRgba(PLAYERS[current].light, 0.96) : '#c7cbd4';
    const cx = panel.x + panel.w / 2;
    text(fit(headline(), panel.w - 24, 15), cx, 464, { size: 15, color, align: 'center' });
    text(state === 'playing' ? fit(viewMessage(), panel.w - 24, 12) : '', cx, 492, { size: 12, weight: 500, color: '#aab0bc', align: 'center' });
    text('6 zum Start · genau ins Ziel', cx, 518, { size: 11, weight: 500, color: '#6f7480', align: 'center' });
  }

  function drawPortraitControls() {
    const { banner, chips, roll, menu, compact } = L;
    const p = PLAYERS[current];
    const playing = state === 'playing';

    box(banner, playing ? hexToRgba(p.color, 0.2) : '#11141b', playing ? p.color : 'rgba(255,255,255,0.08)');
    draw3DSphere(ctx, banner.x + 22, banner.y + banner.h / 2, 10, playing ? p.color : '#525866', 1.5);
    text(fit(headline(), banner.w - 52, compact ? 15 : 17), banner.x + 42, banner.y + (compact ? 12 : 16), { size: compact ? 15 : 17, weight: 700, color: '#ffffff' });
    text(playing ? fit(viewMessage(), banner.w - 52, compact ? 12 : 13) : '', banner.x + 42, banner.y + banner.h - (compact ? 10 : 13), { size: compact ? 12 : 13, weight: 500, color: '#d3d7df' });

    chips.forEach((r, i) => {
      const q = PLAYERS[i];
      const active = playing && i === current;
      box(r, active ? hexToRgba(q.color, 0.26) : '#11141b', active ? q.color : 'rgba(255,255,255,0.07)', 9);
      const chipText = online ? fit(seatLabel(i), r.w - 10, 12) : `${q.name} · ${isHuman(i) ? (humans === 1 ? 'Du' : 'Mensch') : 'Bot'}`;
      text(chipText, r.x + r.w / 2, r.y + r.h * 0.33, { size: 12, color: active ? '#ffffff' : '#b9bdc7', align: 'center' });
      const done = homeCount(i);
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(r.x + r.w / 2 - 21 + k * 14, r.y + r.h * 0.72, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = k < done ? q.color : 'rgba(255,255,255,0.1)';
        ctx.fill();
      }
    });

    drawDie();

    const ready = canRoll();
    const choosing = playing && phase === 'pick' && mine(current) && !isSingleChoice();
    drawBevelBlock(ctx, roll.x, roll.y, roll.w, roll.h, ready ? '#56c2f0' : '#1a1f29', 12, ready ? 4 : 1);
    const label = ready ? 'Würfeln' : choosing ? 'Figur antippen' : playing && !mine(current) ? (isHuman(current) ? 'Bitte warten' : 'Bot ist dran') : '…';
    text(label, roll.x + roll.w / 2, roll.y + roll.h / 2, { size: ready ? 22 : 15, weight: 700, color: ready ? '#07131a' : '#8b909c', align: 'center' });

    drawBevelBlock(ctx, menu.x, menu.y, menu.w, menu.h, '#1c2331', 12, 2);
    menuLabel().forEach((line, i) => {
      text(fit(line, menu.w - 6, 13), menu.x + menu.w / 2, menu.y + menu.h / 2 - 9 + i * 18, { size: 13, align: 'center', color: '#c7cbd4' });
    });
  }

  function drawSetup() {
    const { card, counts, start } = setupRects(L);
    ctx.fillStyle = 'rgba(10, 11, 14, 0.78)';
    ctx.fillRect(0, 0, L.W, L.H);
    box(card, '#17191e', 'rgba(255,255,255,0.12)', 14);
    const cx = card.x + card.w / 2;
    text('Ludo', cx, card.y + 36, { size: 28, weight: 700, align: 'center' });
    text('Wie viele spielen mit?', cx, card.y + 76, { size: 14, weight: 500, color: '#aab0bc', align: 'center' });
    for (const r of counts) {
      const on = humans === r.n;
      drawBevelBlock(ctx, r.x, r.y, r.w, r.h, on ? '#17303d' : '#262d3b', 10, 3);
      if (on) {
        ctx.strokeStyle = '#56c2f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5, 9);
        ctx.stroke();
      }
      text(String(r.n), r.x + r.w / 2, r.y + 23, { size: 24, weight: 700, color: on ? '#56c2f0' : '#eef0f5', align: 'center' });
      const bots = 4 - r.n;
      text(bots ? `+ ${bots} Bot${bots > 1 ? 's' : ''}` : 'ohne Bot', r.x + r.w / 2, r.y + 47, { size: 12, weight: 500, color: on ? '#eef0f5' : '#9aa1ae', align: 'center' });
    }
    text(humans === 1 ? 'Du spielst Rot.' : `Reihum an einem Gerät: ${PLAYERS.slice(0, humans).map((p) => p.name).join(', ')}`, cx, card.y + 192, { size: 12.5, weight: 500, color: '#c7cbd4', align: 'center' });
    text('Raus mit einer 6 · Schlagen bringt einen Extrawurf', cx, card.y + 218, { size: 12, weight: 500, color: '#8e929c', align: 'center' });
    drawBevelBlock(ctx, start.x, start.y, start.w, start.h, '#56c2f0', 12, 3);
    text('Spiel starten', cx, start.y + start.h / 2, { size: 17, weight: 700, color: '#07131a', align: 'center' });
  }

  function drawWinner() {
    const { card, again, menu } = winRects(L);
    const p = PLAYERS[winner];
    ctx.save();
    ctx.globalAlpha = clamp((overT - 0.35) * 3, 0, 1);
    ctx.fillStyle = 'rgba(10, 11, 14, 0.72)';
    ctx.fillRect(0, 0, L.W, L.H);
    box(card, '#17191e', p.color, 14);
    const cx = card.x + card.w / 2;
    draw3DSphere(ctx, cx, card.y + 36, 17, p.color, 2.5);
    const won = online ? mine(winner) : humans === 1 && winner === 0;
    const title = won ? 'Du gewinnst!' : `${online && seats[winner] ? ownerName(winner) : p.name} gewinnt!`;
    text(fit(title, card.w - 24, 26), cx, card.y + 76, { size: 26, weight: 700, color: '#ffffff', align: 'center' });
    text(winner === mySeat() ? `${computeScore()} Punkte` : isHuman(winner) ? 'Alle vier Figuren im Ziel' : 'Der Bot war schneller', cx, card.y + 103, { size: 13, weight: 500, color: p.light, align: 'center' });

    // Standings by distance travelled
    const distance = (i) => tokens[i].reduce((sum, pos) => sum + Math.max(0, pos), 0);
    const order = [0, 1, 2, 3].sort((a, b) => (b === winner) - (a === winner) || homeCount(b) - homeCount(a) || distance(b) - distance(a));
    order.forEach((pi, rank) => {
      const y = card.y + 138 + rank * 30;
      text(`${rank + 1}.`, card.x + 28, y, { size: 13, color: '#8e929c', mono: true });
      draw3DSphere(ctx, card.x + 64, y, 7, PLAYERS[pi].color, 1);
      text(online && seats[pi] ? fit(`${PLAYERS[pi].name} · ${ownerName(pi)}`, card.w - 180, 14) : PLAYERS[pi].name, card.x + 80, y, { size: 14 });
      text(`${homeCount(pi)}/4 im Ziel`, card.x + card.w - 28, y, { size: 13, weight: 500, color: '#aab0bc', align: 'right' });
    });

    if (!online) {
      drawBevelBlock(ctx, again.x, again.y, again.w, again.h, '#56c2f0', 10, 3);
      text('Nochmal', again.x + again.w / 2, again.y + again.h / 2, { size: 15, color: '#07131a', align: 'center' });
      drawBevelBlock(ctx, menu.x, menu.y, menu.w, menu.h, '#283244', 10, 3);
      text('Spielerzahl', menu.x + menu.w / 2, menu.y + menu.h / 2, { size: 15, align: 'center' });
    } else if (net.isHost) {
      drawBevelBlock(ctx, again.x, again.y, menu.x + menu.w - again.x, again.h, '#56c2f0', 10, 3);
      text('Neue Runde', cx, again.y + again.h / 2, { size: 15, color: '#07131a', align: 'center' });
    } else {
      text('Der Host startet die nächste Runde', cx, again.y + again.h / 2, { size: 13, weight: 500, color: '#aab0bc', align: 'center' });
    }
    ctx.restore();
  }

  function render() {
    ctx.fillStyle = '#0a0c11';
    ctx.fillRect(0, 0, L.W, L.H);
    ctx.save();
    ctx.translate(L.ox - BX * L.k, L.oy - BY * L.k);
    ctx.scale(L.k, L.k);
    if (shake > 0 && !paused) {
      const mag = shake * 4;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawBoard();
    drawTokens();
    drawEffects();
    ctx.restore();
    if (L.portrait) drawPortraitControls();
    else drawPanel();
    if (state === 'intro') drawSetup();
    else if (state === 'over') drawWinner();
    else if (!synced) {
      ctx.fillStyle = 'rgba(10, 11, 14, 0.7)';
      ctx.fillRect(0, 0, L.W, L.H);
      text('Verbinde mit dem Host …', L.W / 2, L.H / 2, { size: 16, align: 'center' });
    }
  }

  // ---------- Input ----------
  function inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  // Nearest movable token (or its destination field) under the pointer; fingers get a wide radius.
  function pickAt(pt) {
    const x = (pt.x - L.ox) / L.k + BX;
    const y = (pt.y - L.oy) / L.k + BY;
    let best = null;
    let bestDist = Math.max(26, 28 / L.k);
    for (const mv of legal) {
      for (const d of [tokenDrawPos(current, mv.tokenIdx), posPoint(current, mv.tokenIdx, mv.to)]) {
        const dist = Math.hypot(x - d.x, y - d.y);
        if (dist < bestDist) {
          best = mv;
          bestDist = dist;
        }
      }
    }
    return best;
  }

  function startRound() {
    sound?.click?.();
    restart();
  }

  function userRoll() {
    if (!canRoll()) return;
    if (isGuest()) {
      net.send('ludo.roll', { round, rollNo }, hostId());
      awaiting = performance.now();
      return;
    }
    doRoll();
    syncOut();
  }

  function userMove(mv) {
    if (isGuest()) {
      if (awaiting) return;
      net.send('ludo.pick', { round, rollNo, tokenIdx: mv.tokenIdx }, hostId());
      awaiting = performance.now();
      return;
    }
    executeMove(mv);
    syncOut();
  }

  function onPointerDown(e) {
    if (paused) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const pt = pointerToCanvas(e, canvas, L.W, L.H);

    if (state === 'intro') {
      const { counts, start } = setupRects(L);
      const count = counts.find((r) => inRect(pt, r));
      if (count) {
        humans = count.n;
        sound?.click?.();
      } else if (inRect(pt, start)) {
        startRound();
      }
      return;
    }
    if (state === 'over') {
      if (overT < 0.7) return;
      const { again, menu } = winRects(L);
      if (online) {
        if (net.isHost && (inRect(pt, again) || inRect(pt, menu))) startRound();
        return;
      }
      if (inRect(pt, again)) startRound();
      else if (inRect(pt, menu)) {
        sound?.click?.();
        openSetup();
      }
      return;
    }
    if (inRect(pt, L.menu)) {
      if (!online) {
        sound?.click?.();
        openSetup();
      } else if (net.isHost) {
        sound?.click?.();
        if (timeNow < confirmUntil) {
          confirmUntil = 0;
          restart();
        } else confirmUntil = timeNow + 2.5;
      }
      return;
    }
    if (!synced || !mine(current)) return;

    if (phase === 'roll') {
      if (inRect(pt, L.roll) || inRect(pt, L.die)) userRoll();
    } else if (phase === 'pick') {
      const mv = pickAt(pt);
      if (mv) userMove(mv);
    }
  }

  function onKeyDown(e) {
    if (paused || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
      return;
    }
    const digit = ['1', '2', '3', '4'].indexOf(e.key);
    if (digit >= 0) {
      if (state === 'intro') {
        humans = digit + 1;
        sound?.click?.();
      } else if (state === 'playing' && phase === 'pick' && mine(current) && synced) {
        const mv = legal.find((m) => m.tokenIdx === digit);
        if (mv) userMove(mv);
      }
      return;
    }
    if (e.code !== 'Space' && e.key !== 'Enter') return;
    // Enter on a focused portal button must still press that button
    if (e.key === 'Enter' && target?.tagName === 'BUTTON') return;
    if (online && target?.tagName === 'BUTTON') return;
    e.preventDefault();
    if (state === 'intro') startRound();
    else if (state === 'over') {
      if (overT >= 0.7) startRound();
    } else userRoll();
  }

  // ---------- Online ----------
  const storeKey = () => `spielzone_ludo_${net.code}`;

  function snapshot() {
    const moving = phase === 'moving' && anim;
    const board = tokens.map((t) => [...t]);
    if (moving) board[anim.pi][anim.ti] = anim.from;
    return {
      round,
      rollNo,
      state,
      phase,
      current,
      dice,
      diceShown,
      sixStreak,
      extraTurn,
      message,
      winner,
      seats,
      capturesBy,
      legal,
      tokens: board,
      move: moving ? { tokenIdx: anim.ti, to: anim.to } : null,
    };
  }

  // Host: send the state whenever something visible has changed.
  function syncOut(force = false) {
    if (!online || !net.isHost) return;
    const signature = [round, rollNo, state, phase, current, seats.join(), message].join('|');
    if (!force && signature === sentSignature) return;
    sentSignature = signature;
    const data = snapshot();
    net.send('ludo.state', data);
    if (phase === 'roll' || state === 'over') {
      try {
        sessionStorage.setItem(storeKey(), JSON.stringify(data));
      } catch {
        // blocked storage: a reload of the host then starts a new round
      }
    }
  }

  function adopt(data) {
    round = data.round;
    rollNo = data.rollNo;
    current = data.current;
    dice = data.dice;
    diceShown = data.diceShown;
    sixStreak = data.sixStreak;
    extraTurn = data.extraTurn;
    message = data.message;
    winner = data.winner;
    seats = data.seats;
    capturesBy = data.capturesBy;
    legal = data.legal;
    tokens = data.tokens.map((t) => [...t]);
  }

  // Guest: show one snapshot; a move is replayed with the same animation the host plays.
  function applySnapshot(data, animate) {
    const before = { state, phase, round, rollNo, synced };
    if (data.round !== round) resetBoard();
    anim = null;
    adopt(data);
    synced = true;
    awaiting = 0;
    if (data.state === 'over' && before.state !== 'over') overT = 0;
    state = data.state;
    if (data.phase === 'rolling') {
      if (before.phase !== 'rolling' || before.rollNo !== data.rollNo) {
        rollSpinT = 0;
        sound?.dice?.();
      }
      phase = 'rolling';
    } else if (data.phase === 'moving' && data.move && animate) {
      phase = 'pick';
      executeMove(data.move);
    } else {
      phase = data.phase;
    }
    updateScore();
  }

  function drainQueue() {
    // Far behind (hidden tab, slow phone): jump to the newest state.
    if (queue.length > 4) {
      const latest = queue[queue.length - 1];
      queue = [];
      applySnapshot(latest, false);
      return;
    }
    while (queue.length && !anim) applySnapshot(queue.shift(), true);
  }

  // Seats are dealt in join order when a round starts; who leaves is replaced by the bot.
  function updateSeats() {
    const list = net.players();
    for (const p of list) {
      if (p.connected) goneSince.delete(p.id);
      else if (!goneSince.has(p.id)) goneSince.set(p.id, Date.now());
    }
    seats = seats.map((id) => (id && list.some((p) => p.id === id) ? id : null));
    // Until the first roll, people who turn up late still get a colour.
    if (rollNo === 0) {
      for (const p of list) {
        const free = seats.indexOf(null);
        if (p.connected && free >= 0 && !seats.includes(p.id)) seats[free] = p.id;
      }
    }
  }

  function newOnlineRound() {
    round++;
    rollNo = 0;
    const list = net.players();
    const order = [...list.filter((p) => p.connected), ...list.filter((p) => !p.connected)];
    seats = [0, 1, 2, 3].map((i) => order[i]?.id ?? null);
    updateSeats();
    newRound();
    syncOut(true);
  }

  function hostListeners() {
    // A wish is only honoured from the player whose turn it is, for the current throw.
    const allowed = (data, from) =>
      data && data.round === round && data.rollNo === rollNo && state === 'playing' && seats[current] === from;
    unsubscribe.push(
      net.on('ludo.sync', (_, from) => net.send('ludo.state', snapshot(), from)),
      net.on('ludo.roll', (data, from) => {
        if (!allowed(data, from) || phase !== 'roll') return;
        doRoll();
        syncOut();
      }),
      net.on('ludo.pick', (data, from) => {
        if (!allowed(data, from) || phase !== 'pick') return;
        const mv = legal.find((m) => m.tokenIdx === data.tokenIdx);
        if (!mv) return;
        executeMove(mv);
        syncOut();
      }),
      net.onPlayers(() => {
        updateSeats();
        syncOut(true);
      }),
    );
  }

  function startOnline() {
    state = 'playing';
    onScore(0);
    if (net.isHost) {
      synced = true;
      let saved = null;
      try {
        saved = JSON.parse(sessionStorage.getItem(storeKey()));
      } catch {
        saved = null;
      }
      hostListeners();
      if (saved) {
        adopt(saved);
        state = saved.state;
        phase = 'roll';
        legal = [];
        waitT = 0.8;
        updateSeats();
        updateScore();
        syncOut(true);
      } else {
        newOnlineRound();
      }
      // Phones hide the tab to share the link: rAF stops there, a worker's clock does not.
      try {
        const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100);'], { type: 'text/javascript' }));
        ticker = new Worker(url);
        URL.revokeObjectURL(url);
        ticker.onmessage = () => {
          if (document.hidden) advance(performance.now());
        };
      } catch {
        ticker = null;
      }
      return;
    }
    const ask = () => net.send('ludo.sync', null, hostId());
    unsubscribe.push(
      net.on('ludo.state', (data, from) => {
        if (from !== hostId() || !Array.isArray(data?.tokens)) return; // only the host speaks for the game
        queue.push(data);
        if (document.hidden || !synced) {
          const latest = queue[queue.length - 1];
          queue = [];
          applySnapshot(latest, false);
        }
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

  // ---------- Canvas / layout ----------
  function removeCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onPointerDown);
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
    ({ canvas, ctx } = createHiDPICanvas(container, L.W, L.H));
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.addEventListener('pointerdown', onPointerDown);
  }

  // ---------- Loop ----------
  // Offline a frame is capped at 50 ms. Online the host must catch up after a background tab.
  function advance(ts) {
    if (!lastTime) lastTime = ts;
    let rest = Math.min(online ? 1 : 0.05, Math.max(0, (ts - lastTime) / 1000));
    lastTime = ts;
    if (awaiting && ts - awaiting > 1500) awaiting = 0;
    if (paused) return;
    do {
      const dt = Math.min(0.05, rest);
      update(dt);
      rest -= dt;
      if (online) syncOut();
    } while (rest > 0.001);
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    advance(ts);
    render();
  }

  resetBoard();
  state = 'intro';
  ensureCanvas();
  if (online) startOnline();
  window.addEventListener('keydown', onKeyDown);
  const resizeObserver = new ResizeObserver(() => ensureCanvas());
  resizeObserver.observe(container);
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      paused = Boolean(v);
      if (!paused) lastTime = 0;
    },
    destroy() {
      cancelAnimationFrame(rafId);
      ticker?.terminate();
      clearInterval(netTimer);
      for (const off of unsubscribe) off();
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      removeCanvas();
    },
  };
}
