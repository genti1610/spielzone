// Ludo Club — 15x15 Classic Board, 52-Cell Track, 4 Home Columns, 1–4 Human Players + Bots, Animated 3D Tokens
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  draw3DSphere,
  drawOverlayCard,
} from './engine.js';

const W = 860;
const H = 560;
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

export function mountLudoClub(container, { onScore = () => {}, getBest = () => 0, sound } = {}) {
  const { canvas, ctx } = createHiDPICanvas(container, W, H);

  const CENTER_X = BX + 7.5 * CELL;
  const CENTER_Y = BY + 7.5 * CELL;
  const PANEL = { x: 556, y: BY, w: 284, h: 510 };
  const PANEL_CX = PANEL.x + PANEL.w / 2;
  const DIE = { x: PANEL_CX - 44, y: 338, w: 88, h: 88 };
  const TOGGLE_RECT = { x: PANEL.x + 16, y: 272, w: PANEL.w - 32, h: 34 };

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
  let message = '';
  let humans = 1;
  let tokens = [];
  let winner = -1;
  let capturedCount = 0;
  let particles = [];
  let floaters = [];
  let flashCells = [];
  let shake = 0;
  let timeNow = 0;
  let rafId = 0;
  let lastTime = 0;

  const isHuman = (p) => p < humans;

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
        if (diff >= 1 && diff <= 6) threat += 1;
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
    for (const pos of tokens[0]) {
      if (pos > 0) score += Math.min(pos, 56) * 2;
    }
    score += capturedCount * 40;
    if (winner === 0) score += 500;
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
    message = '';
    winner = -1;
    capturedCount = 0;
    particles = [];
    floaters = [];
    flashCells = [];
    shake = 0;
  }

  function beginTurn(p) {
    current = p;
    phase = 'roll';
    legal = [];
    extraTurn = false;
    sixStreak = 0;
    waitT = isHuman(p) ? 0 : 0.65;
    message = isHuman(p) ? `${PLAYERS[p].name} ist dran – würfeln` : `${PLAYERS[p].name} (Bot) würfelt`;
  }

  function restart() {
    resetBoard();
    state = 'playing';
    onScore(0);
    beginTurn(0);
  }

  function doRoll() {
    if (state !== 'playing' || phase !== 'roll') return;
    sound?.dice?.();
    phase = 'rolling';
    rollSpinT = 0;
    diceShown = 1 + Math.floor(Math.random() * 6);
    message = '';
  }

  function finishRoll() {
    dice = 1 + Math.floor(Math.random() * 6);
    diceShown = dice;
    if (dice === 6) sixStreak++;
    else sixStreak = 0;

    if (sixStreak >= 3) {
      message = 'Dreimal 6 – Zug vorbei';
      extraTurn = false;
      phase = 'resolve';
      waitT = 0.85;
      legal = [];
      sound?.hit?.();
      return;
    }

    legal = getLegalMoves(current, dice);
    if (legal.length === 0) {
      message = 'Keine Züge möglich';
      extraTurn = dice === 6;
      phase = 'resolve';
      waitT = 0.8;
      return;
    }

    phase = 'pick';
    waitT = 0.45;
    message = isHuman(current) ? 'Figur wählen' : '';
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
    anim = { pi, ti, from, steps, idx: 0, t: 0, dur: 0.115, to: mv.to };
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

    if (to <= 50) {
      const loopIdx = (PLAYERS[pi].start + to) % 52;
      if (!SAFE.has(loopIdx)) {
        for (let opp = 0; opp < 4; opp++) {
          if (opp === pi) continue;
          for (let k = 0; k < 4; k++) {
            const pos = tokens[opp][k];
            if (pos >= 0 && pos <= 50 && (PLAYERS[opp].start + pos) % 52 === loopIdx) {
              tokens[opp][k] = -1;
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
        if (pi === 0) capturedCount += captured;
      }
    }

    if (to === 56) {
      extraTurn = true;
      sound?.powerup?.();
      spawnHomeBurst(pi, ti);
      message = `${PLAYERS[pi].name} bringt eine Figur nach Hause!`;
      if (tokens[pi].every((pos) => pos === 56)) {
        winner = pi;
        state = 'over';
        updateScore();
        if (isHuman(pi)) sound?.score?.();
        else sound?.gameover?.();
        return;
      }
    }

    updateScore();
    phase = 'resolve';
    waitT = captured > 0 ? 0.55 : 0.32;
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
  }

  // ---------- Update ----------
  function update(dt) {
    updateEffects(dt);
    if (state !== 'playing') return;

    if (phase === 'roll') {
      if (!isHuman(current)) {
        waitT -= dt;
        if (waitT <= 0) doRoll();
      }
    } else if (phase === 'rolling') {
      rollSpinT += dt;
      diceShown = 1 + (Math.floor(rollSpinT * 16) % 6);
      if (rollSpinT >= 0.52) finishRoll();
    } else if (phase === 'pick') {
      if (!isHuman(current)) {
        waitT -= dt;
        if (waitT <= 0) executeMove(pickBotMove());
      } else if (legal.length === 1) {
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
          if (anim.idx >= anim.steps.length) finishAnim(landed);
        }
      }
    } else if (phase === 'resolve') {
      waitT -= dt;
      if (waitT <= 0) {
        if (state !== 'playing') return;
        if (extraTurn) {
          phase = 'roll';
          legal = [];
          message = isHuman(current)
            ? `${PLAYERS[current].name}: nochmal würfeln`
            : `${PLAYERS[current].name} würfelt nochmal`;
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
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d1016');
    bg.addColorStop(1, '#080a0e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(BX - 3, BY + 3, 516, 516, 16);
    ctx.fill();
    ctx.fillStyle = '#11141b';
    ctx.beginPath();
    ctx.roundRect(BX - 6, BY - 6, 522, 522, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let pi = 0; pi < 4; pi++) drawYard(pi);
    for (let i = 0; i < 52; i++) drawTrackCell(i);
    for (let pi = 0; pi < 4; pi++) drawHomeColumn(pi);
    drawCenter();
  }

  function drawToken(x, y, r, p) {
    draw3DSphere(ctx, x, y, r, p.color, 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawTokens() {
    const movable = new Map();
    if (state === 'playing' && phase === 'pick' && isHuman(current)) {
      for (const mv of legal) movable.set(`${current}:${mv.tokenIdx}`, mv);
    }

    // Destination ghosts for the legal moves of the active player.
    if (state === 'playing' && phase === 'pick' && isHuman(current)) {
      const p = PLAYERS[current];
      const pulse = 0.5 + 0.35 * Math.sin(timeNow * 6);
      for (const mv of legal) {
        if (mv.to <= 55) {
          let c;
          let r;
          if (mv.to <= 50) [c, r] = PATH[(p.start + mv.to) % 52];
          else [c, r] = p.home[mv.to - 51];
          ctx.strokeStyle = hexToRgba(p.light, pulse);
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.roundRect(BX + c * CELL + 3, BY + r * CELL + 3, CELL - 6, CELL - 6, 6);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    for (let pi = 0; pi < 4; pi++) {
      for (let ti = 0; ti < 4; ti++) {
        const pos = tokens[pi][ti];
        if (pos === -2) continue;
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

    if (anim) {
      const prevPos = anim.idx === 0 ? anim.from : anim.steps[anim.idx - 1];
      const nextPos = anim.steps[anim.idx];
      const a = posPoint(anim.pi, anim.ti, prevPos);
      const b = posPoint(anim.pi, anim.ti, nextPos);
      const tt = easeInOut(clamp(anim.t / anim.dur, 0, 1));
      const x = lerp(a.x, b.x, tt);
      const y = lerp(a.y, b.y, tt) - Math.sin(tt * Math.PI) * 5;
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
    ctx.font = '700 14px system-ui, -apple-system, sans-serif';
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

  function drawPanel() {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(PANEL.x, PANEL.y + 4, PANEL.w, PANEL.h, 16);
    ctx.fill();
    ctx.fillStyle = '#11141b';
    ctx.beginPath();
    ctx.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const px = PANEL.x + 16;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0f1f4';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('LUDO', px, PANEL.y + 36);
    ctx.fillStyle = '#8b909c';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('Mensch ärgere dich nicht', px, PANEL.y + 56);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#7f8490';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`Best ${Number(getBest() || 0).toLocaleString('de-DE')}`, PANEL.x + PANEL.w - 16, PANEL.y + 36);
    ctx.textAlign = 'left';

    for (let i = 0; i < 4; i++) {
      const p = PLAYERS[i];
      const ry = 96 + i * 42;
      const active = state === 'playing' && i === current;
      ctx.fillStyle = active ? hexToRgba(p.color, 0.16) : 'rgba(255,255,255,0.03)';
      ctx.beginPath();
      ctx.roundRect(px, ry, PANEL.w - 32, 34, 9);
      ctx.fill();
      ctx.strokeStyle = active ? hexToRgba(p.color, 0.6) : 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();

      draw3DSphere(ctx, px + 18, ry + 17, 8, p.color, 1.5);

      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = active ? '#ffffff' : '#b9bdc7';
      ctx.fillText(p.name, px + 34, ry + 22);

      ctx.font = '500 11px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = isHuman(i) ? '#8fd0ff' : '#70747e';
      ctx.fillText(isHuman(i) ? 'Spieler' : 'Bot', px + 78, ry + 22);

      const homeCount = tokens[i].filter((pos) => pos === 56).length;
      ctx.textAlign = 'right';
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = homeCount === 4 ? '#ffffff' : hexToRgba(p.light, 0.9);
      ctx.fillText(`${homeCount}/4`, px + PANEL.w - 32 - 12, ry + 22);
      ctx.textAlign = 'left';
    }

    // Player-count toggle
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.roundRect(TOGGLE_RECT.x, TOGGLE_RECT.y, TOGGLE_RECT.w, TOGGLE_RECT.h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#c7cbd4';
    ctx.fillText(`Spieler: ${humans}P · klicken zum Umschalten`, TOGGLE_RECT.x + TOGGLE_RECT.w / 2, TOGGLE_RECT.y + 22);
    ctx.textAlign = 'left';

    // Dice
    const rolling = state === 'playing' && phase === 'rolling';
    let dx = DIE.x;
    let dy = DIE.y;
    if (rolling) {
      dx += Math.sin(timeNow * 60) * 3;
      dy += Math.cos(timeNow * 47) * 2;
    }
    if (state === 'playing' && phase === 'roll' && isHuman(current)) {
      const pr = 0.35 + 0.35 * Math.sin(timeNow * 5);
      ctx.strokeStyle = hexToRgba(PLAYERS[current].light, pr);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(dx - 7, dy - 7, DIE.w + 14, DIE.h + 14, 20);
      ctx.stroke();
    }
    drawBevelBlock(ctx, dx, dy, DIE.w, DIE.h, '#f2efe6', 16, 5);
    drawPips(dx + DIE.w / 2, dy + DIE.h / 2, diceShown);

    // Message + hints
    ctx.textAlign = 'center';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    let msg = message;
    let msgColor = '#e8eaef';
    if (state === 'playing') {
      if (!msg) msg = `${PLAYERS[current].name} ist dran`;
      msgColor = hexToRgba(PLAYERS[current].light, 0.96);
    } else if (state === 'over') {
      msg = `${PLAYERS[winner].name} hat gewonnen`;
      msgColor = hexToRgba(PLAYERS[winner].light, 0.96);
    } else {
      msg = 'Bereit? Dann los!';
      msgColor = '#c7cbd4';
    }
    ctx.fillStyle = msgColor;
    ctx.fillText(msg, PANEL_CX, 468);

    ctx.font = '500 11px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#6f7480';
    ctx.fillText('Würfel anklicken oder Leertaste', PANEL_CX, 498);
    ctx.fillText('Leuchtende Figur anklicken', PANEL_CX, 516);
    ctx.textAlign = 'left';
  }

  function drawOverlays() {
    if (state === 'intro') {
      drawOverlayCard(ctx, W, H, {
        title: 'Ludo',
        subtitle: 'Mensch ärgere dich nicht',
        hint: 'Würfel anklicken oder Leertaste zum Starten',
        accent: '#f5c451',
      });
    } else if (state === 'over') {
      const p = PLAYERS[winner];
      drawOverlayCard(ctx, W, H, {
        title: `${p.name} gewinnt!`,
        subtitle: isHuman(winner) ? `Geschafft · ${computeScore()} Punkte` : `${p.name} (Bot) war schneller`,
        hint: 'Klick oder Leertaste für eine neue Runde',
        accent: p.color,
      });
    }
  }

  function render() {
    drawBoard();
    ctx.save();
    if (shake > 0) {
      const mag = shake * 4;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawTokens();
    drawEffects();
    ctx.restore();
    drawPanel();
    drawOverlays();
  }

  // ---------- Input ----------
  function inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function setHumans(n) {
    humans = n;
    sound?.click?.();
    if (state === 'playing') {
      if (phase === 'roll') {
        if (!isHuman(current)) waitT = Math.max(waitT, 0.55);
        else message = `${PLAYERS[current].name} ist dran – würfeln`;
      } else if (phase === 'pick' && !isHuman(current)) {
        waitT = Math.max(waitT, 0.45);
      }
    }
  }

  function onPointerDown(e) {
    if (paused) return;
    const pt = pointerToCanvas(e, canvas, W, H);
    if (state === 'intro' || state === 'over') {
      sound?.click?.();
      restart();
      return;
    }
    if (inRect(pt, TOGGLE_RECT)) {
      setHumans((humans % 4) + 1);
      return;
    }
    if (!isHuman(current)) return;

    if (phase === 'roll') {
      const pad = 8;
      if (inRect(pt, { x: DIE.x - pad, y: DIE.y - pad, w: DIE.w + pad * 2, h: DIE.h + pad * 2 })) {
        doRoll();
      }
    } else if (phase === 'pick' && legal.length > 1) {
      for (const mv of legal) {
        const d = tokenDrawPos(current, mv.tokenIdx);
        const distSq = (pt.x - d.x) ** 2 + (pt.y - d.y) ** 2;
        if (distSq <= 25 * 25) {
          executeMove(mv);
          return;
        }
      }
    }
  }

  function onKeyDown(e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code !== 'Space' && e.key !== 'Enter') return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
      return;
    }
    e.preventDefault();
    if (paused) return;
    if (state === 'intro' || state === 'over') {
      sound?.click?.();
      restart();
      return;
    }
    if (isHuman(current) && phase === 'roll') doRoll();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  // ---------- Loop ----------
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!lastTime) lastTime = ts;
    let dt = (ts - lastTime) / 1000;
    lastTime = ts;
    if (dt > 0.05) dt = 0.05;
    if (!paused) update(dt);
    render();
  }

  resetBoard();
  state = 'intro';
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      paused = Boolean(v);
      if (!paused) lastTime = 0;
    },
    destroy() {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      canvas.remove();
    },
  };
}
