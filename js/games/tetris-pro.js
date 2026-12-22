// Tetris Pro — Modern Guideline Tetris (7-Bag, Full SRS Wall Kicks, Ghost, Hold, DAS/ARR, Lock Delay & T-Spin)
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  drawOverlayCard,
} from './engine.js';

const COLS = 10;
const VISIBLE_ROWS = 20;
const HIDDEN_ROWS = 3;
const ROWS = VISIBLE_ROWS + HIDDEN_ROWS; // 23 total rows; rows 3..22 are visible

const PIECES = {
  I: {
    color: '#22d3ee',
    states: [
      [[0,1],[1,1],[2,1],[3,1]],
      [[2,0],[2,1],[2,2],[2,3]],
      [[0,2],[1,2],[2,2],[3,2]],
      [[1,0],[1,1],[1,2],[1,3]],
    ],
  },
  O: {
    color: '#facc15',
    states: [
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
    ],
  },
  T: {
    color: '#c084fc',
    states: [
      [[1,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,1],[1,2]],
      [[1,0],[0,1],[1,1],[1,2]],
    ],
  },
  S: {
    color: '#4ade80',
    states: [
      [[1,0],[2,0],[0,1],[1,1]],
      [[1,0],[1,1],[2,1],[2,2]],
      [[1,1],[2,1],[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]],
    ],
  },
  Z: {
    color: '#fb7185',
    states: [
      [[0,0],[1,0],[1,1],[2,1]],
      [[2,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[1,2],[2,2]],
      [[1,0],[0,1],[1,1],[0,2]],
    ],
  },
  J: {
    color: '#60a5fa',
    states: [
      [[0,0],[0,1],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[1,2]],
      [[0,1],[1,1],[2,1],[2,2]],
      [[1,0],[1,1],[0,2],[1,2]],
    ],
  },
  L: {
    color: '#fb923c',
    states: [
      [[2,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[1,2],[2,2]],
      [[0,1],[1,1],[2,1],[0,2]],
      [[0,0],[1,0],[1,1],[1,2]],
    ],
  },
};

// Authentic Guideline SRS Wall Kick Tables (converted to screen +y downwards)
const JLSTZ_KICKS = {
  '0>1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
  '1>0': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
  '1>2': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
  '2>1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
  '2>3': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
  '3>2': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
  '3>0': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
  '0>3': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
};

const I_KICKS = {
  '0>1': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
  '1>0': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
  '1>2': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
  '2>1': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
  '2>3': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
  '3>2': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
  '3>0': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
  '0>3': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
};

const BAG_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// Guideline exponential gravity seconds per row across Levels 1..20
function gravityIntervalForLevel(lvl) {
  const clamped = Math.max(1, Math.min(20, lvl));
  if (clamped >= 20) return 0.008;
  return Math.max(0.012, Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1) * 0.85);
}

export function mountTetrisPro(container, { onScore = () => {}, getBest = () => 0, sound }) {
  const W = 680;
  const H = 560;
  const { canvas, ctx } = createHiDPICanvas(container, W, H);
  canvas.style.touchAction = 'none';
  canvas.style.webkitUserSelect = 'none';
  canvas.style.userSelect = 'none';

  const CELL = 25;
  const WELL_W = COLS * CELL; // 250
  const WELL_H = VISIBLE_ROWS * CELL; // 500
  const WELL_X = 215;
  const WELL_Y = 30;

  const DAS_SEC = 0.135;
  const ARR_SEC = 0.028;
  const LOCK_DELAY_SEC = 0.5;
  const MAX_LOCK_RESETS = 15;

  let grid = [];
  let queue = [];
  let active = null; // { type, rot, x, y, lowestY, lockTimer, lockResets, lastWasRot, lastKickIdx }
  let holdType = null;
  let holdUsed = false;

  let score = 0;
  let lines = 0;
  let level = 1;
  let combo = -1;
  let b2b = false;

  let gravAcc = 0;
  let softDropHeld = false;
  let horizDir = 0; // -1, 0, 1
  let leftHeld = false;
  let rightHeld = false;
  let dasTimer = 0;
  let arrTimer = 0;

  let paused = false;
  let gameOver = false;
  let destroyed = false;

  // Juice effects
  let beamFlashes = []; // { x, topY, botY, w, color, life }
  let particles = [];
  let callout = null; // { text, sub, color, life }
  let shakeY = 0;
  let swipeStart = null;
  let hoverPad = null;

  let rafId = 0;
  let lastTime = 0;

  // On-canvas hardware micro-buttons (bottom-right) for touch/mouse play
  const touchPads = [
    { id: 'ccw', label: '↺', x: 486, y: 398, w: 52, h: 38 },
    { id: 'cw', label: '↻', x: 544, y: 398, w: 52, h: 38 },
    { id: 'hold', label: 'HOLD', x: 602, y: 398, w: 54, h: 38 },
    { id: 'left', label: '◀', x: 486, y: 442, w: 52, h: 38 },
    { id: 'down', label: '▼', x: 544, y: 442, w: 52, h: 38 },
    { id: 'right', label: '▶', x: 602, y: 442, w: 54, h: 38 },
    { id: 'drop', label: '⬇ HARD DROP', x: 486, y: 488, w: 170, h: 40 },
  ];

  const holdBoxRect = { x: 30, y: 30, w: 162, h: 122 };

  function refillBag() {
    while (queue.length < 7) {
      const bag = [...BAG_KEYS];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      queue.push(...bag);
    }
  }

  function collides(type, rot, px, py) {
    const cells = PIECES[type].states[rot];
    for (let i = 0; i < 4; i++) {
      const cx = px + cells[i][0];
      const cy = py + cells[i][1];
      if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
      if (cy >= 0 && grid[cy][cx]) return true;
    }
    return false;
  }

  function spawnPiece(fromType = null) {
    refillBag();
    const type = fromType || queue.shift();
    refillBag();
    const spawnX = 3;
    const spawnY = 1; // just above visible row 3
    active = {
      type,
      rot: 0,
      x: spawnX,
      y: spawnY,
      lowestY: spawnY,
      lockTimer: 0,
      lockResets: 0,
      lastWasRot: false,
      lastKickIdx: 0,
    };
    gravAcc = 0;
    if (collides(active.type, active.rot, active.x, active.y)) {
      // Try spawning 1 row higher per Guideline before declaring Block Out
      active.y = 0;
      if (collides(active.type, active.rot, active.x, active.y)) {
        gameOver = true;
        sound.gameover();
      }
    }
  }

  function getGhostY() {
    if (!active) return 0;
    let gy = active.y;
    while (!collides(active.type, active.rot, active.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  function notifyMoveReset() {
    if (!active) return;
    const grounded = collides(active.type, active.rot, active.x, active.y + 1);
    if ((grounded || active.lockTimer > 0) && active.lockResets < MAX_LOCK_RESETS) {
      active.lockTimer = 0;
      active.lockResets++;
    }
  }

  function moveHoriz(dx) {
    if (!active || paused || gameOver) return false;
    if (!collides(active.type, active.rot, active.x + dx, active.y)) {
      active.x += dx;
      active.lastWasRot = false;
      notifyMoveReset();
      sound.tone(520, 0.022, 'triangle', 0.035, 460);
      return true;
    }
    return false;
  }

  function rotate(dir) {
    if (!active || paused || gameOver) return false;
    const oldRot = active.rot;
    const newRot = (oldRot + dir + 4) % 4;
    if (active.type === 'O') {
      active.rot = newRot;
      sound.click();
      return true;
    }
    const key = `${oldRot}>${newRot}`;
    const kicks = active.type === 'I' ? I_KICKS[key] : JLSTZ_KICKS[key];
    for (let i = 0; i < kicks.length; i++) {
      const [kx, ky] = kicks[i];
      if (!collides(active.type, newRot, active.x + kx, active.y + ky)) {
        active.x += kx;
        active.y += ky;
        active.rot = newRot;
        active.lastWasRot = true;
        active.lastKickIdx = i;
        if (active.y > active.lowestY) {
          active.lowestY = active.y;
          active.lockResets = 0;
          active.lockTimer = 0;
        } else {
          notifyMoveReset();
        }
        sound.click();
        return true;
      }
    }
    return false;
  }

  function triggerHold() {
    if (!active || holdUsed || paused || gameOver) return;
    const curr = active.type;
    holdUsed = true;
    sound.card();
    if (holdType === null) {
      holdType = curr;
      spawnPiece();
    } else {
      const prev = holdType;
      holdType = curr;
      spawnPiece(prev);
    }
  }

  function detectTSpin() {
    if (!active || active.type !== 'T' || !active.lastWasRot) return { tspin: false, mini: false };
    // Center of T's 3x3 bounding box is at (active.x + 1, active.y + 1)
    const cx = active.x + 1;
    const cy = active.y + 1;
    const corners = [
      [cx - 1, cy - 1], // TL (0)
      [cx + 1, cy - 1], // TR (1)
      [cx + 1, cy + 1], // BR (2)
      [cx - 1, cy + 1], // BL (3)
    ];
    const filled = corners.map(([x, y]) => x < 0 || x >= COLS || y >= ROWS || (y >= 0 && Boolean(grid[y][x])));
    const count = filled.filter(Boolean).length;
    if (count < 3) return { tspin: false, mini: false };

    // Front 2 corners for rotation states 0(up), 1(right), 2(down), 3(left)
    const frontPairs = [[0, 1], [1, 2], [2, 3], [3, 0]];
    const [fA, fB] = frontPairs[active.rot];
    const fullFront = filled[fA] && filled[fB];
    const isFull = fullFront || active.lastKickIdx === 4;
    return { tspin: isFull, mini: !isFull };
  }

  function spawnRowParticles(rowIdx) {
    const py = WELL_Y + (rowIdx - HIDDEN_ROWS) * CELL + CELL / 2;
    if (py < WELL_Y) return;
    for (let c = 0; c < COLS; c++) {
      const col = grid[rowIdx][c] || '#5eead4';
      const px = WELL_X + c * CELL + CELL / 2;
      for (let k = 0; k < 3; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 160;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 3 + Math.random() * 4,
          color: col,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    }
  }

  function lockActivePiece() {
    if (!active) return;
    const { tspin, mini } = detectTSpin();
    const cells = PIECES[active.type].states[active.rot];
    const color = PIECES[active.type].color;

    let allAboveTop = true;
    for (let i = 0; i < 4; i++) {
      const cx = active.x + cells[i][0];
      const cy = active.y + cells[i][1];
      if (cy >= HIDDEN_ROWS) allAboveTop = false;
      if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) {
        grid[cy][cx] = color;
      }
    }

    if (allAboveTop) {
      gameOver = true;
      sound.gameover();
      return;
    }

    // Check line clears
    const clearedRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (grid[r].every(Boolean)) clearedRows.push(r);
    }

    const n = clearedRows.length;
    let pts = 0;
    let label = '';
    let subLabel = '';
    let difficult = false;

    if (n > 0) {
      for (const r of clearedRows) spawnRowParticles(r);
      // Remove cleared rows
      for (const r of clearedRows) {
        grid.splice(r, 1);
        grid.unshift(Array(COLS).fill(null));
      }

      combo++;
      lines += n;
      level = Math.min(20, Math.floor(lines / 10) + 1);

      if (tspin) {
        const base = [400, 800, 1200, 1600][n] || 1600;
        pts = base * level;
        label = ['', 'T-SPIN SINGLE', 'T-SPIN DOUBLE', 'T-SPIN TRIPLE'][n];
        difficult = true;
      } else if (mini) {
        const base = [100, 200, 400][n] || 400;
        pts = base * level;
        label = n === 2 ? 'T-SPIN MINI DOUBLE' : 'T-SPIN MINI';
        difficult = true;
      } else {
        const base = [0, 100, 300, 500, 800][n] || 800;
        pts = base * level;
        if (n === 4) {
          label = 'TETRIS!';
          difficult = true;
        } else if (n === 3) label = 'TRIPLE!';
        else if (n === 2) label = 'DOUBLE!';
      }

      if (difficult) {
        if (b2b) {
          pts = Math.round(pts * 1.5);
          subLabel = 'BACK-TO-BACK ×1.5';
        }
        b2b = true;
      } else {
        b2b = false;
      }

      if (combo > 0) {
        pts += 50 * combo * level;
        if (!subLabel) subLabel = `COMBO ×${combo}`;
      }

      // Check Perfect Clear
      const emptyBoard = grid.every((row) => row.every((cell) => !cell));
      if (emptyBoard) {
        pts += 1800 * level;
        label = 'PERFECT CLEAR!';
        sound.powerup();
      } else {
        sound.clearLine(Math.max(1, combo + n));
      }
    } else {
      combo = -1;
      if (tspin) {
        pts = 400 * level;
        label = 'T-SPIN';
        sound.score();
      } else if (mini) {
        pts = 100 * level;
        label = 'T-SPIN MINI';
        sound.score();
      } else {
        sound.place();
      }
    }

    if (pts > 0) {
      score += pts;
      onScore(score);
    }
    if (label || subLabel) {
      callout = {
        text: label || subLabel,
        sub: label ? subLabel : '',
        color: difficult ? '#c084fc' : '#5eead4',
        life: 1.35,
      };
    }

    holdUsed = false;
    spawnPiece();
  }

  function hardDrop() {
    if (!active || paused || gameOver) return;
    const gy = getGhostY();
    const dist = Math.max(0, gy - active.y);

    // Light-beam flash over active piece columns
    const cells = PIECES[active.type].states[active.rot];
    let minC = 99;
    let maxC = -99;
    let minR = 99;
    let maxR = -99;
    for (const [cx, cy] of cells) {
      minC = Math.min(minC, active.x + cx);
      maxC = Math.max(maxC, active.x + cx);
      minR = Math.min(minR, active.y + cy);
      maxR = Math.max(maxR, gy + cy);
    }
    const beamTop = Math.max(WELL_Y, WELL_Y + (minR - HIDDEN_ROWS) * CELL);
    const beamBot = Math.min(WELL_Y + WELL_H, WELL_Y + (maxR - HIDDEN_ROWS + 1) * CELL);
    if (beamBot > beamTop) {
      beamFlashes.push({
        x: WELL_X + minC * CELL,
        topY: beamTop,
        botY: beamBot,
        w: (maxC - minC + 1) * CELL,
        color: PIECES[active.type].color,
        life: 0.18,
      });
    }

    active.y = gy;
    if (dist > 0) {
      score += dist * 2;
      onScore(score);
    }
    shakeY = 4.5;
    lockActivePiece();
  }

  function stepDown(isSoft) {
    if (!active) return false;
    if (!collides(active.type, active.rot, active.x, active.y + 1)) {
      active.y++;
      active.lastWasRot = false;
      if (active.y > active.lowestY) {
        active.lowestY = active.y;
        active.lockResets = 0;
        active.lockTimer = 0;
      }
      if (isSoft) {
        score += 1;
        onScore(score);
      }
      return true;
    }
    return false;
  }

  function restart() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    queue = [];
    holdType = null;
    holdUsed = false;
    score = 0;
    lines = 0;
    level = 1;
    combo = -1;
    b2b = false;
    gravAcc = 0;
    softDropHeld = false;
    horizDir = 0;
    leftHeld = false;
    rightHeld = false;
    beamFlashes = [];
    particles = [];
    callout = null;
    shakeY = 0;
    gameOver = false;
    onScore(0);
    spawnPiece();
  }

  function drawMiniPiece(type, boxX, boxY, boxW, boxH, dimmed = false) {
    if (!type) return;
    const cells = PIECES[type].states[0];
    let minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (const [cx, cy] of cells) {
      minX = Math.min(minX, cx);
      maxX = Math.max(maxX, cx);
      minY = Math.min(minY, cy);
      maxY = Math.max(maxY, cy);
    }
    const s = 20;
    const pw = (maxX - minX + 1) * s;
    const ph = (maxY - minY + 1) * s;
    const ox = boxX + (boxW - pw) / 2 - minX * s;
    const oy = boxY + (boxH - ph) / 2 - minY * s;
    const col = dimmed ? '#475569' : PIECES[type].color;
    for (const [cx, cy] of cells) {
      drawBevelBlock(ctx, ox + cx * s + 1, oy + cy * s + 1, s - 2, s - 2, col, 4, 2);
    }
  }

  function draw(nowSec) {
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (shakeY > 0.1) {
      ctx.translate(0, shakeY);
    }

    // LEFT COLUMN: HOLD + STATS
    drawBevelBlock(ctx, holdBoxRect.x, holdBoxRect.y, holdBoxRect.w, holdBoxRect.h, '#141923', 11, 4);
    ctx.fillStyle = '#0d1118';
    ctx.beginPath();
    ctx.roundRect(holdBoxRect.x + 10, holdBoxRect.y + 30, holdBoxRect.w - 20, holdBoxRect.h - 40, 7);
    ctx.fill();
    ctx.fillStyle = '#8b95a7';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('HOLD [C / SHIFT]', holdBoxRect.x + 12, holdBoxRect.y + 21);
    drawMiniPiece(holdType, holdBoxRect.x + 10, holdBoxRect.y + 30, holdBoxRect.w - 20, holdBoxRect.h - 40, holdUsed);

    // Stats Box
    const statsRect = { x: 30, y: 168, w: 162, h: 362 };
    drawBevelBlock(ctx, statsRect.x, statsRect.y, statsRect.w, statsRect.h, '#141923', 11, 4);

    const drawStatItem = (label, value, yOff, accent = '#f1f5f9') => {
      ctx.fillStyle = '#7b869a';
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.fillText(label, statsRect.x + 14, statsRect.y + yOff);
      ctx.fillStyle = accent;
      ctx.font = '700 21px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(value, statsRect.x + 14, statsRect.y + yOff + 24);
    };

    drawStatItem('SCORE', score.toLocaleString('de-DE'), 26, '#f8fafc');
    drawStatItem('BEST', Math.max(score, getBest()).toLocaleString('de-DE'), 86, '#5eead4');
    drawStatItem('LEVEL', String(level), 146, '#fbbf24');

    // Level progress bar
    const lvlProg = (lines % 10) / 10;
    ctx.fillStyle = '#0c1017';
    ctx.beginPath();
    ctx.roundRect(statsRect.x + 14, statsRect.y + 180, statsRect.w - 28, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(statsRect.x + 14, statsRect.y + 180, (statsRect.w - 28) * lvlProg, 6, 3);
    ctx.fill();

    drawStatItem('LINES', String(lines), 210, '#e2e8f0');
    drawStatItem('COMBO', combo > 0 ? `×${combo}` : '—', 270, combo > 0 ? '#38bdf8' : '#4b5563');

    if (b2b) {
      ctx.fillStyle = 'rgba(192, 132, 252, 0.16)';
      ctx.beginPath();
      ctx.roundRect(statsRect.x + 14, statsRect.y + 312, statsRect.w - 28, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#d8b4fe';
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('B2B AKTIV ×1.5', statsRect.x + statsRect.w / 2, statsRect.y + 328);
      ctx.textAlign = 'left';
    }

    // CENTER 10x20 3D RECESSED MATRIX WELL
    drawBevelBlock(ctx, WELL_X - 10, WELL_Y - 10, WELL_W + 20, WELL_H + 20, '#1a2130', 12, 5);
    ctx.fillStyle = '#090c12';
    ctx.fillRect(WELL_X, WELL_Y, WELL_W, WELL_H);

    // Subtle danger glow when stack reaches top 5 visible rows
    const highDanger = grid.slice(HIDDEN_ROWS, HIDDEN_ROWS + 5).some((row) => row.some(Boolean));
    if (highDanger && !gameOver) {
      const pulse = 0.08 + 0.06 * Math.sin(nowSec * 6);
      const dg = ctx.createLinearGradient(0, WELL_Y, 0, WELL_Y + 120);
      dg.addColorStop(0, `rgba(244, 63, 94, ${pulse})`);
      dg.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = dg;
      ctx.fillRect(WELL_X, WELL_Y, WELL_W, 120);
    }

    // Subtle recessed matrix grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.038)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(WELL_X + c * CELL + 0.5, WELL_Y);
      ctx.lineTo(WELL_X + c * CELL + 0.5, WELL_Y + WELL_H);
    }
    for (let r = 1; r < VISIBLE_ROWS; r++) {
      ctx.moveTo(WELL_X, WELL_Y + r * CELL + 0.5);
      ctx.lineTo(WELL_X + WELL_W, WELL_Y + r * CELL + 0.5);
    }
    ctx.stroke();

    // Clip to matrix well (with slight 6px peek above top lip)
    ctx.save();
    ctx.beginPath();
    ctx.rect(WELL_X, WELL_Y - 6, WELL_W, WELL_H + 6);
    ctx.clip();

    // Hard drop vertical light beams
    for (const b of beamFlashes) {
      const alpha = Math.max(0, b.life / 0.18) * 0.35;
      const bg = ctx.createLinearGradient(0, b.topY, 0, b.botY);
      bg.addColorStop(0, 'rgba(255,255,255,0)');
      bg.addColorStop(1, b.color);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = bg;
      ctx.fillRect(b.x, b.topY, b.w, b.botY - b.topY);
      ctx.restore();
    }

    // Locked blocks
    for (let r = HIDDEN_ROWS - 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const col = grid[r][c];
        if (!col) continue;
        const px = WELL_X + c * CELL;
        const py = WELL_Y + (r - HIDDEN_ROWS) * CELL;
        drawBevelBlock(ctx, px + 1, py + 1, CELL - 2, CELL - 2, col, 4, 2.5);
      }
    }

    // Ghost Piece + Active Piece
    if (active && !gameOver) {
      const cells = PIECES[active.type].states[active.rot];
      const pCol = PIECES[active.type].color;
      const gy = getGhostY();

      if (gy > active.y) {
        for (const [cx, cy] of cells) {
          const gr = gy + cy;
          if (gr < HIDDEN_ROWS - 1) continue;
          const px = WELL_X + (active.x + cx) * CELL;
          const py = WELL_Y + (gr - HIDDEN_ROWS) * CELL;
          ctx.save();
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = pCol;
          ctx.beginPath();
          ctx.roundRect(px + 2, py + 2, CELL - 4, CELL - 4, 4);
          ctx.fill();
          ctx.globalAlpha = 0.72;
          ctx.strokeStyle = pCol;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Active Piece (slight lock-delay pulse when grounded)
      const lockDim = active.lockTimer > 0 ? 1 - 0.2 * (active.lockTimer / LOCK_DELAY_SEC) : 1;
      ctx.save();
      ctx.globalAlpha = lockDim;
      for (const [cx, cy] of cells) {
        const ar = active.y + cy;
        if (ar < HIDDEN_ROWS - 1) continue;
        const px = WELL_X + (active.x + cx) * CELL;
        const py = WELL_Y + (ar - HIDDEN_ROWS) * CELL;
        drawBevelBlock(ctx, px + 1, py + 1, CELL - 2, CELL - 2, pCol, 4, 2.5);
      }
      ctx.restore();
    }

    ctx.restore(); // end well clip

    // Particle bursts
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      drawBevelBlock(ctx, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, p.color, 2, 1);
      ctx.restore();
    }

    // Action callout floating banner (T-SPIN, TETRIS, B2B)
    if (callout && callout.life > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, callout.life * 1.4);
      ctx.textAlign = 'center';
      ctx.fillStyle = callout.color;
      ctx.font = '800 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(callout.text, WELL_X + WELL_W / 2, WELL_Y + 130 - (1.35 - callout.life) * 20);
      if (callout.sub) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 12px ui-monospace, monospace';
        ctx.fillText(callout.sub, WELL_X + WELL_W / 2, WELL_Y + 150 - (1.35 - callout.life) * 20);
      }
      ctx.restore();
    }

    // RIGHT COLUMN: NEXT 3 QUEUE + TOUCH MICRO-SWITCHES
    const nextRect = { x: 486, y: 30, w: 170, h: 350 };
    drawBevelBlock(ctx, nextRect.x, nextRect.y, nextRect.w, nextRect.h, '#141923', 11, 4);
    ctx.fillStyle = '#8b95a7';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('NEXT', nextRect.x + 14, nextRect.y + 22);

    for (let i = 0; i < 3; i++) {
      const slotY = nextRect.y + 32 + i * 102;
      ctx.fillStyle = '#0d1118';
      ctx.beginPath();
      ctx.roundRect(nextRect.x + 12, slotY, nextRect.w - 24, 92, 7);
      ctx.fill();
      drawMiniPiece(queue[i], nextRect.x + 12, slotY, nextRect.w - 24, 92, false);
    }

    // Tactile Touch/Mouse Control Buttons
    for (const btn of touchPads) {
      const hov = hoverPad === btn.id;
      const col = btn.id === 'drop' ? (hov ? '#1d4ed8' : '#1e3a8a') : hov ? '#263042' : '#19202e';
      drawBevelBlock(ctx, btn.x, btn.y, btn.w, btn.h, col, 8, 2.5);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = btn.id === 'hold' || btn.id === 'drop' ? '700 11px ui-monospace, monospace' : '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
    }
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    ctx.restore(); // end shake

    if (gameOver) {
      drawOverlayCard(ctx, W, H, {
        title: 'Block Out · Game Over',
        subtitle: `${score.toLocaleString('de-DE')} Punkte · Level ${level}`,
        hint: 'Leertaste oder Klick für Neustart',
        accent: '#22d3ee',
      });
    }
  }

  function update(dt) {
    if (shakeY > 0) {
      shakeY = Math.max(0, shakeY - dt * 36);
    }

    for (let i = beamFlashes.length - 1; i >= 0; i--) {
      beamFlashes[i].life -= dt;
      if (beamFlashes[i].life <= 0) beamFlashes.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (callout) {
      callout.life -= dt;
      if (callout.life <= 0) callout = null;
    }

    if (paused || gameOver || !active) return;

    // DAS / ARR horizontal repeat
    if (horizDir !== 0) {
      dasTimer += dt;
      if (dasTimer >= DAS_SEC) {
        arrTimer += dt;
        while (arrTimer >= ARR_SEC) {
          arrTimer -= ARR_SEC;
          if (!moveHoriz(horizDir)) break;
        }
      }
    }

    // Gravity & Soft Drop
    const baseInterval = gravityIntervalForLevel(level);
    const interval = softDropHeld ? Math.min(baseInterval, 0.036) : baseInterval;
    gravAcc += dt;
    while (gravAcc >= interval) {
      gravAcc -= interval;
      if (!stepDown(softDropHeld)) {
        gravAcc = 0;
        break;
      }
    }

    // Guideline Extended Lock Delay
    const grounded = collides(active.type, active.rot, active.x, active.y + 1);
    if (grounded) {
      active.lockTimer += dt;
      if (active.lockTimer >= LOCK_DELAY_SEC) {
        lockActivePiece();
      }
    } else {
      active.lockTimer = 0;
    }
  }

  function loop(now) {
    if (destroyed) return;
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw(now / 1000);
    rafId = requestAnimationFrame(loop);
  }

  function onKeyDown(e) {
    if (gameOver) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        restart();
      }
      return;
    }
    if (paused) return;

    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      e.preventDefault();
      if (!leftHeld) {
        leftHeld = true;
        horizDir = -1;
        dasTimer = 0;
        arrTimer = 0;
        moveHoriz(-1);
      }
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      e.preventDefault();
      if (!rightHeld) {
        rightHeld = true;
        horizDir = 1;
        dasTimer = 0;
        arrTimer = 0;
        moveHoriz(1);
      }
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      e.preventDefault();
      if (!softDropHeld) {
        softDropHeld = true;
        gravAcc = 0;
        stepDown(true);
      }
    } else if (k === 'ArrowUp' || k === 'x' || k === 'X' || k === 'w' || k === 'W') {
      e.preventDefault();
      if (!e.repeat) rotate(1);
    } else if (k === 'z' || k === 'Z' || k === 'Control') {
      e.preventDefault();
      if (!e.repeat) rotate(-1);
    } else if (k === 'c' || k === 'C' || k === 'Shift') {
      e.preventDefault();
      if (!e.repeat) triggerHold();
    } else if (k === ' ') {
      e.preventDefault();
      if (!e.repeat) hardDrop();
    }
  }

  function onKeyUp(e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      leftHeld = false;
      horizDir = rightHeld ? 1 : 0;
      dasTimer = 0;
      arrTimer = 0;
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      rightHeld = false;
      horizDir = leftHeld ? -1 : 0;
      dasTimer = 0;
      arrTimer = 0;
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      softDropHeld = false;
    }
  }

  function hitRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function onPointerDown(e) {
    if (gameOver) {
      restart();
      return;
    }
    if (paused) return;
    const pt = pointerToCanvas(e, canvas, W, H);

    if (hitRect(pt, holdBoxRect)) {
      triggerHold();
      return;
    }

    for (const btn of touchPads) {
      if (hitRect(pt, btn)) {
        if (btn.id === 'left') {
          horizDir = -1;
          dasTimer = 0;
          arrTimer = 0;
          moveHoriz(-1);
        } else if (btn.id === 'right') {
          horizDir = 1;
          dasTimer = 0;
          arrTimer = 0;
          moveHoriz(1);
        } else if (btn.id === 'down') {
          softDropHeld = true;
          stepDown(true);
        } else if (btn.id === 'cw') rotate(1);
        else if (btn.id === 'ccw') rotate(-1);
        else if (btn.id === 'hold') triggerHold();
        else if (btn.id === 'drop') hardDrop();
        return;
      }
    }

    // Swipe / tap gesture inside matrix well
    if (pt.x >= WELL_X && pt.x <= WELL_X + WELL_W && pt.y >= WELL_Y && pt.y <= WELL_Y + WELL_H) {
      swipeStart = { x: pt.x, y: pt.y, lastStepX: pt.x, moved: false };
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onPointerMove(e) {
    const pt = pointerToCanvas(e, canvas, W, H);
    hoverPad = touchPads.find((b) => hitRect(pt, b))?.id || null;
    canvas.style.cursor = hoverPad || hitRect(pt, holdBoxRect) ? 'pointer' : 'default';

    if (swipeStart && !paused && !gameOver) {
      const dx = pt.x - swipeStart.lastStepX;
      if (Math.abs(dx) >= CELL) {
        const steps = Math.trunc(dx / CELL);
        for (let i = 0; i < Math.abs(steps); i++) moveHoriz(Math.sign(steps));
        swipeStart.lastStepX += steps * CELL;
        swipeStart.moved = true;
      }
    }
  }

  function onPointerUp(e) {
    horizDir = leftHeld ? -1 : rightHeld ? 1 : 0;
    softDropHeld = false;

    if (swipeStart) {
      const pt = pointerToCanvas(e, canvas, W, H);
      const dy = pt.y - swipeStart.y;
      const totalDx = Math.abs(pt.x - swipeStart.x);
      if (dy > 55 && dy > totalDx * 1.3) {
        hardDrop();
      } else if (!swipeStart.moved && Math.hypot(totalDx, dy) < 14) {
        rotate(1);
      }
      swipeStart = null;
      canvas.releasePointerCapture?.(e.pointerId);
    }
  }

  function onPointerCancel() {
    horizDir = 0;
    softDropHeld = false;
    swipeStart = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      paused = Boolean(v);
      if (paused) {
        horizDir = 0;
        leftHeld = false;
        rightHeld = false;
        softDropHeld = false;
      }
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    },
  };
}
