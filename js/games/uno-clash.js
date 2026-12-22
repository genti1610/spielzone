// UNO Clash — Tactile 3D Card Table, Interactive Fanned Hand, Full UNO Rules, UNO Catch Button & Smart AI
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  drawOverlayCard,
} from './engine.js';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const COLOR_HEX = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
  wild: '#1e293b',
};
const COLOR_DARK = {
  red: '#991b1b',
  blue: '#1e3a8a',
  green: '#14532d',
  yellow: '#854d0e',
  wild: '#0f172a',
};
const COLOR_NAME_DE = {
  red: 'Rot',
  blue: 'Blau',
  green: 'Grün',
  yellow: 'Gelb',
};

function createDeck() {
  const deck = [];
  let uid = 1;
  for (const col of COLORS) {
    deck.push({ id: uid++, color: col, value: '0', points: 0 });
    for (let n = 1; n <= 9; n++) {
      deck.push({ id: uid++, color: col, value: String(n), points: n });
      deck.push({ id: uid++, color: col, value: String(n), points: n });
    }
    for (const act of ['skip', 'reverse', 'draw2']) {
      deck.push({ id: uid++, color: col, value: act, points: 20 });
      deck.push({ id: uid++, color: col, value: act, points: 20 });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: uid++, color: 'wild', value: 'wild', points: 50 });
    deck.push({ id: uid++, color: 'wild', value: 'wild4', points: 50 });
  }
  return shuffle(deck);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Crisp 3D Vector UNO Card Face & Card Back Renderer
function drawUnoCard(ctx, card, cx, cy, w, h, angle = 0, { dimmed = false, glow = null, faceUp = true } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);

  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.max(5, w * 0.12);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.roundRect(-hw + 2, -hh + 4, w, h, rad);
  ctx.fill();

  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14;
  }

  // Crisp outer white/ivory card border
  ctx.fillStyle = faceUp ? '#f8fafc' : '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, w, h, rad);
  ctx.fill();
  ctx.shadowBlur = 0;

  const pad = Math.max(3, w * 0.065);
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const irad = Math.max(3, rad - 2);

  if (!faceUp) {
    // Sleek obsidian UNO card back
    const bg = ctx.createLinearGradient(-hw, -hh, hw, hh);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#090d16');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(-hw + pad, -hh + pad, iw, ih, irad);
    ctx.fill();

    ctx.save();
    ctx.rotate(-0.42);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(0, 0, iw * 0.42, ih * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = `900 ${Math.round(w * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UNO', 0, 1);
    ctx.restore();

    ctx.restore();
    return;
  }

  // Card colored interior with 3D sheen
  const baseCol = COLOR_HEX[card.color] || '#1e293b';
  const darkCol = COLOR_DARK[card.color] || '#0f172a';
  const fg = ctx.createLinearGradient(-hw, -hh, hw, hh);
  fg.addColorStop(0, baseCol);
  fg.addColorStop(1, darkCol);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.roundRect(-hw + pad, -hh + pad, iw, ih, irad);
  ctx.fill();

  // Tilted central oval
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-hw + pad, -hh + pad, iw, ih, irad);
  ctx.clip();

  ctx.rotate(-0.38);
  if (card.color === 'wild') {
    // 4-quadrant vivid color wheel inside oval
    const rx = iw * 0.42;
    const ry = ih * 0.31;
    const quads = [
      ['#ef4444', Math.PI, Math.PI * 1.5],
      ['#3b82f6', Math.PI * 1.5, Math.PI * 2],
      ['#22c55e', 0, Math.PI * 0.5],
      ['#eab308', Math.PI * 0.5, Math.PI],
    ];
    for (const [qc, a0, a1] of quads) {
      ctx.fillStyle = qc;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.ellipse(0, 0, rx, ry, 0, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(0, 0, iw * 0.43, ih * 0.31, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Symbols (Corner Indices + Big Center Glyph)
  const label = symbolForValue(card.value);
  const centerColor = card.color === 'wild' ? '#ffffff' : baseCol;

  // Corner mini labels
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.max(10, Math.round(w * 0.19))}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, -hw + pad + 4, -hh + pad + 3);

  ctx.save();
  ctx.rotate(Math.PI);
  ctx.fillText(label, -hw + pad + 4, -hh + pad + 3);
  ctx.restore();

  // Center artwork
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (card.value === 'wild4') {
    // 4 overlapping mini colored cards + "+4"
    const miniOffsets = [
      [-8, -5, '#ef4444'],
      [-2, -9, '#3b82f6'],
      [4, -3, '#22c55e'],
      [9, 3, '#eab308'],
    ];
    for (const [mx, my, mc] of miniOffsets) {
      ctx.fillStyle = mc;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(mx - 6, my - 8, 12, 17, 2.5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.round(w * 0.25)}px system-ui, sans-serif`;
    ctx.fillText('+4', 1, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('+4', 0, 12);
  } else if (card.value === 'wild') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.font = `900 ${Math.round(w * 0.24)}px system-ui, sans-serif`;
    ctx.fillText('WILD', 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('WILD', 0, 0);
  } else if (card.value === 'skip') {
    // Crisp vector prohibition ring ⊘
    const r = w * 0.21;
    ctx.strokeStyle = centerColor;
    ctx.lineWidth = Math.max(3, w * 0.065);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, r * 0.72);
    ctx.lineTo(r * 0.72, -r * 0.72);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.font = `900 ${Math.round(w * (label.length > 1 ? 0.34 : 0.44))}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(label, 1, 2);
    ctx.fillStyle = centerColor;
    ctx.fillText(label, 0, 1);
  }

  if (dimmed) {
    ctx.fillStyle = 'rgba(8, 11, 18, 0.52)';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, h, rad);
    ctx.fill();
  }

  ctx.restore();
}

function symbolForValue(v) {
  if (v === 'skip') return '⊘';
  if (v === 'reverse') return '⇄';
  if (v === 'draw2') return '+2';
  if (v === 'wild') return 'W';
  if (v === 'wild4') return '+4';
  return v;
}

export function mountUnoClash(container, { onScore = () => {}, getBest = () => 0, sound }) {
  const W = 820;
  const H = 540;
  const { canvas, ctx } = createHiDPICanvas(container, W, H);
  canvas.style.touchAction = 'none';
  canvas.style.webkitUserSelect = 'none';
  canvas.style.userSelect = 'none';

  // Players: 0 = Du (Bottom), 1 = Nova (Left), 2 = Atlas (Top), 3 = Vega (Right)
  const PLAYERS = [
    { id: 0, name: 'Du', isAI: false, anchorX: 410, anchorY: 462 },
    { id: 1, name: 'Nova', isAI: true, anchorX: 74, anchorY: 238 },
    { id: 2, name: 'Atlas', isAI: true, anchorX: 410, anchorY: 62 },
    { id: 3, name: 'Vega', isAI: true, anchorX: 746, anchorY: 238 },
  ];

  const DRAW_POS = { x: 344, y: 236, w: 68, h: 98 };
  const DISCARD_POS = { x: 462, y: 236, w: 68, h: 98 };
  const UNO_BTN = { x: 660, y: 368, w: 112, h: 52 };
  const PASS_BTN = { x: 222, y: 220, w: 76, h: 34 };

  let deck = [];
  let discard = []; // { card, angle }
  let hands = [[], [], [], []];
  let activeColor = 'red';
  let activeValue = '0';
  let turn = 0;
  let dir = 1; // 1 = clockwise (0->1->2->3), -1 = counter-clockwise

  let totalScore = 0;
  let roundNum = 1;

  let hasDrawnThisTurn = false;
  let pendingWildCard = null; // card waiting for 4-color chooser popup
  let unoArmed = false; // Player pressed UNO! before or right after playing down to 1 card
  let unoCatchTimer = 0; // 2.4s window after playing down to 1 card without pre-calling UNO!

  let speechTags = [null, null, null, null]; // { text, color, life }
  let bannerText = '';
  let flyingCards = []; // { card, faceUp, fromX, fromY, toX, toY, t, dur }

  let hoverCardIdx = -1;
  let hoverColorChoice = null;
  let hoverUI = null;

  let roundOver = null; // { playerWon, winnerName, roundPts }
  let paused = false;
  let destroyed = false;

  let aiTimer = null;
  let turnToken = 0;
  let ringPhase = 0;
  let rafId = 0;
  let lastTime = 0;

  function say(pIdx, text, color = '#fbbf24') {
    speechTags[pIdx] = { text, color, life: 1.85 };
  }

  function drawOneFromDeck() {
    if (deck.length === 0) {
      if (discard.length <= 1) return createDeck().pop();
      const topEntry = discard.pop();
      deck = shuffle(discard.map((d) => d.card));
      discard = [topEntry];
    }
    return deck.pop();
  }

  function isPlayable(card) {
    if (!card) return false;
    if (card.color === 'wild') return true;
    return card.color === activeColor || card.value === activeValue;
  }

  function giveCards(targetIdx, count, fromPos = DRAW_POS) {
    const dest = PLAYERS[targetIdx];
    for (let i = 0; i < count; i++) {
      const c = drawOneFromDeck();
      if (!c) continue;
      hands[targetIdx].push(c);
      flyingCards.push({
        card: c,
        faceUp: targetIdx === 0,
        fromX: fromPos.x,
        fromY: fromPos.y,
        toX: dest.anchorX,
        toY: dest.anchorY,
        t: -i * 0.08,
        dur: 0.24,
      });
    }
    if (targetIdx === 0) sortPlayerHand();
    sound.card();
  }

  function sortPlayerHand() {
    const colOrder = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
    hands[0].sort((a, b) => {
      if (colOrder[a.color] !== colOrder[b.color]) return colOrder[a.color] - colOrder[b.color];
      return a.points - b.points || a.value.localeCompare(b.value);
    });
  }

  function nextIdx(from = turn, steps = 1) {
    return (from + dir * steps + 40) % 4;
  }

  function startRound(resetTotalScore = false) {
    turnToken++;
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (resetTotalScore) {
      totalScore = 0;
      roundNum = 1;
      onScore(0);
    }

    deck = createDeck();
    discard = [];
    hands = [[], [], [], []];
    speechTags = [null, null, null, null];
    flyingCards = [];
    pendingWildCard = null;
    hasDrawnThisTurn = false;
    unoArmed = false;
    unoCatchTimer = 0;
    hoverCardIdx = -1;
    roundOver = null;
    dir = 1;
    turn = 0;

    for (let p = 0; p < 4; p++) {
      for (let k = 0; k < 7; k++) {
        hands[p].push(drawOneFromDeck());
      }
    }
    sortPlayerHand();

    // Flip first non-wild4 starter card
    let starter = drawOneFromDeck();
    while (starter.color === 'wild') {
      deck.unshift(starter);
      shuffle(deck);
      starter = drawOneFromDeck();
    }
    discard.push({ card: starter, angle: (Math.random() - 0.5) * 0.18 });
    activeColor = starter.color;
    activeValue = starter.value;
    bannerText = `Runde ${roundNum} · Du beginnst!`;
    sound.card();
  }

  function finishRound(winnerIdx) {
    turnToken++;
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    unoCatchTimer = 0;

    if (winnerIdx === 0) {
      let pts = 50; // Round victory bonus
      for (let p = 1; p < 4; p++) {
        for (const c of hands[p]) pts += c.points;
      }
      totalScore += pts;
      onScore(totalScore);
      sound.powerup();
      roundOver = {
        playerWon: true,
        winnerName: 'Du',
        roundPts: pts,
      };
    } else {
      let oppPts = 0;
      for (let p = 0; p < 4; p++) {
        if (p !== winnerIdx) {
          for (const c of hands[p]) oppPts += c.points;
        }
      }
      sound.gameover();
      roundOver = {
        playerWon: false,
        winnerName: PLAYERS[winnerIdx].name,
        roundPts: oppPts,
      };
    }
  }

  function executePlayedCard(pIdx, card, chosenColor = null) {
    const idx = hands[pIdx].findIndex((c) => c.id === card.id);
    if (idx !== -1) hands[pIdx].splice(idx, 1);

    const angle = ((discard.length * 37) % 29 - 14) * (Math.PI / 180);
    discard.push({ card, angle });

    flyingCards.push({
      card,
      faceUp: true,
      fromX: PLAYERS[pIdx].anchorX,
      fromY: PLAYERS[pIdx].anchorY,
      toX: DISCARD_POS.x,
      toY: DISCARD_POS.y,
      t: 0,
      dur: 0.22,
    });

    sound.card();

    activeColor = card.color === 'wild' ? (chosenColor || 'red') : card.color;
    activeValue = card.value;
    hasDrawnThisTurn = false;

    // Check immediate victory
    if (hands[pIdx].length === 0) {
      finishRound(pIdx);
      return;
    }

    // UNO call & catch logic when playing down to 1 card
    if (hands[pIdx].length === 1) {
      if (pIdx === 0) {
        if (unoArmed) {
          say(0, 'UNO!', '#5eead4');
          sound.powerup();
        } else {
          // Give player 2.4s reaction window to slam the pulsing UNO button!
          unoCatchTimer = 2.4;
        }
      } else {
        say(pIdx, 'UNO!', '#fbbf24');
        sound.tone(660, 0.08, 'triangle', 0.08, 880);
      }
    } else if (pIdx === 0) {
      unoArmed = false;
      unoCatchTimer = 0;
    }

    // Apply Action Card effects
    let step = 1;
    if (card.value === 'reverse') {
      dir = -dir;
      say(pIdx, '⇄ Richtung!', '#38bdf8');
      sound.tone(480, 0.08, 'sine', 0.07, 640);
    } else if (card.value === 'skip') {
      const skipped = nextIdx(pIdx, 1);
      say(skipped, '⊘ Aussetzen', '#fb7185');
      step = 2;
      sound.hitmarker();
    } else if (card.value === 'draw2') {
      const victim = nextIdx(pIdx, 1);
      giveCards(victim, 2, DRAW_POS);
      say(victim, '+2 Karten!', '#fb7185');
      if (victim === 0) {
        unoArmed = false;
        unoCatchTimer = 0;
      }
      step = 2;
      sound.hit();
    } else if (card.value === 'wild4') {
      const victim = nextIdx(pIdx, 1);
      giveCards(victim, 4, DRAW_POS);
      say(victim, `+4 · ${COLOR_NAME_DE[activeColor]}!`, '#fb7185');
      if (victim === 0) {
        unoArmed = false;
        unoCatchTimer = 0;
      }
      step = 2;
      sound.hit();
    } else if (card.value === 'wild') {
      say(pIdx, `Farbe: ${COLOR_NAME_DE[activeColor]}`, COLOR_HEX[activeColor]);
    }

    turn = nextIdx(pIdx, step);
    bannerText = turn === 0 ? 'Du bist am Zug!' : `${PLAYERS[turn].name} überlegt…`;
    scheduleNextTurnIfNeeded();
  }

  function chooseBestAIColor(hand) {
    const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const c of hand) {
      if (counts[c.color] !== undefined) counts[c.color] += 1 + c.points * 0.02;
    }
    let best = 'red';
    let bestScore = -1;
    for (const col of COLORS) {
      if (counts[col] > bestScore) {
        bestScore = counts[col];
        best = col;
      }
    }
    return best;
  }

  function runAITurn() {
    if (destroyed || paused || roundOver || turn === 0) return;
    const pIdx = turn;
    const hand = hands[pIdx];
    const legal = hand.filter(isPlayable);

    if (legal.length === 0) {
      // AI must draw 1 card
      const drawn = drawOneFromDeck();
      if (drawn) {
        hand.push(drawn);
        flyingCards.push({
          card: drawn,
          faceUp: false,
          fromX: DRAW_POS.x,
          fromY: DRAW_POS.y,
          toX: PLAYERS[pIdx].anchorX,
          toY: PLAYERS[pIdx].anchorY,
          t: 0,
          dur: 0.22,
        });
        sound.card();

        if (isPlayable(drawn)) {
          const token = ++turnToken;
          aiTimer = setTimeout(() => {
            if (destroyed || paused || roundOver || token !== turnToken) return;
            const chosenCol = drawn.color === 'wild' ? chooseBestAIColor(hand) : null;
            executePlayedCard(pIdx, drawn, chosenCol);
          }, 460);
          return;
        }
      }
      say(pIdx, 'Gezogen', '#94a3b8');
      turn = nextIdx(pIdx, 1);
      bannerText = turn === 0 ? 'Du bist am Zug!' : `${PLAYERS[turn].name} überlegt…`;
      scheduleNextTurnIfNeeded();
      return;
    }

    // Smart AI Card Scoring
    const nextPlayer = nextIdx(pIdx, 1);
    const nextDanger = hands[nextPlayer].length <= 2;
    const colorCounts = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const c of hand) {
      if (colorCounts[c.color] !== undefined) colorCounts[c.color]++;
    }

    let bestCard = legal[0];
    let bestUtility = -999;

    for (const c of legal) {
      let u = 0;
      if (c.color !== 'wild') {
        // Prefer playing non-wilds and switching to our longest suit
        u += 30 + colorCounts[c.color] * 6 + c.points * 0.6;
        if (nextDanger && (c.value === 'draw2' || c.value === 'skip' || c.value === 'reverse')) {
          u += 85;
        }
      } else {
        // Save Wilds unless next player is close to winning or we have no colored cards
        const hasColored = legal.some((lc) => lc.color !== 'wild');
        u += hasColored ? -25 : 25;
        if (nextDanger && c.value === 'wild4') u += 120;
        else if (nextDanger) u += 50;
      }
      if (u > bestUtility) {
        bestUtility = u;
        bestCard = c;
      }
    }

    const chosenColor = bestCard.color === 'wild'
      ? chooseBestAIColor(hand.filter((c) => c.id !== bestCard.id))
      : null;
    executePlayedCard(pIdx, bestCard, chosenColor);
  }

  function scheduleNextTurnIfNeeded() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (destroyed || paused || roundOver || turn === 0) return;
    // Wait briefly if player's UNO catch countdown is still active so player has fair chance to press UNO!
    const extraWait = unoCatchTimer > 0 ? Math.ceil(unoCatchTimer * 1000) + 120 : 0;
    const delay = Math.max(620, extraWait);
    const token = ++turnToken;
    aiTimer = setTimeout(() => {
      if (destroyed || token !== turnToken || paused || roundOver) return;
      runAITurn();
    }, delay);
  }

  function getPlayerCardTransforms() {
    const hand = hands[0];
    const n = hand.length;
    if (n === 0) return [];
    const cardW = 66;
    const cardH = 96;
    const maxSpan = 520;
    const step = n <= 1 ? 0 : Math.min(52, maxSpan / (n - 1));
    const startX = 410 - ((n - 1) * step) / 2;

    return hand.map((card, i) => {
      const norm = n <= 1 ? 0 : (i / (n - 1)) * 2 - 1; // -1 .. +1
      const playable = turn === 0 && !pendingWildCard && !roundOver && isPlayable(card);
      const hovered = i === hoverCardIdx && turn === 0 && !pendingWildCard && !roundOver;

      const cx = startX + i * step;
      const archY = Math.pow(norm, 2) * 18;
      const lift = hovered ? -28 : playable ? -11 : 0;
      const cy = 466 + archY + lift;
      const angle = hovered ? norm * 0.06 : norm * 0.21;
      const scale = hovered ? 1.09 : 1;

      return { card, idx: i, cx, cy, w: cardW * scale, h: cardH * scale, angle, playable, hovered };
    });
  }

  function hitPlayerCard(pt) {
    const cards = getPlayerCardTransforms();
    // Hit test from top-most (rightmost, or hovered first) backwards
    for (let i = cards.length - 1; i >= 0; i--) {
      const t = cards[i];
      const dx = pt.x - t.cx;
      const dy = pt.y - t.cy;
      const cos = Math.cos(-t.angle);
      const sin = Math.sin(-t.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= t.w / 2 && Math.abs(ly) <= t.h / 2) {
        return i;
      }
    }
    return -1;
  }

  function getWildPopupRects() {
    const bx = W / 2 - 118;
    const by = H / 2 - 86;
    return COLORS.map((col, i) => ({
      color: col,
      label: COLOR_NAME_DE[col],
      x: bx + 14 + (i % 2) * 108,
      y: by + 44 + Math.floor(i / 2) * 58,
      w: 98,
      h: 48,
    }));
  }

  function showUnoButton() {
    if (roundOver) return false;
    // Show UNO button when player has 2 cards on their turn (with a playable move) OR during 1-card grace timer
    if (unoCatchTimer > 0 && !unoArmed) return true;
    if (turn === 0 && hands[0].length === 2 && !unoArmed && hands[0].some(isPlayable)) return true;
    return false;
  }

  function hitRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function onPointerDown(e) {
    if (paused) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = pointerToCanvas(e, canvas, W, H);

    if (roundOver) {
      roundNum++;
      startRound(false);
      return;
    }

    // 1. UNO Call Button (can be pressed anytime it's visible!)
    if (showUnoButton() && hitRect(pt, UNO_BTN)) {
      unoArmed = true;
      unoCatchTimer = 0;
      say(0, 'UNO!', '#5eead4');
      sound.powerup();
      scheduleNextTurnIfNeeded();
      return;
    }

    // 2. Wild 4-Color Chooser Popup
    if (pendingWildCard) {
      const rects = getWildPopupRects();
      const picked = rects.find((r) => hitRect(pt, r));
      if (picked) {
        const card = pendingWildCard;
        pendingWildCard = null;
        sound.click();
        executePlayedCard(0, card, picked.color);
      }
      return;
    }

    if (turn !== 0) return;

    // 3. Pass button (available after drawing 1 card)
    if (hasDrawnThisTurn && hitRect(pt, PASS_BTN)) {
      hasDrawnThisTurn = false;
      sound.click();
      turn = nextIdx(0, 1);
      bannerText = `${PLAYERS[turn].name} überlegt…`;
      scheduleNextTurnIfNeeded();
      return;
    }

    // 4. Clicking a card in Player's fanned hand
    const cIdx = hitPlayerCard(pt);
    if (cIdx !== -1) {
      const card = hands[0][cIdx];
      if (!isPlayable(card)) {
        sound.tone(180, 0.06, 'sawtooth', 0.05, 130);
        return;
      }
      if (card.color === 'wild') {
        pendingWildCard = card;
        sound.click();
      } else {
        executePlayedCard(0, card, null);
      }
      return;
    }

    // 5. Clicking Draw Pile
    const drawRect = {
      x: DRAW_POS.x - DRAW_POS.w / 2 - 6,
      y: DRAW_POS.y - DRAW_POS.h / 2 - 6,
      w: DRAW_POS.w + 12,
      h: DRAW_POS.h + 12,
    };
    if (!hasDrawnThisTurn && hitRect(pt, drawRect)) {
      const drawn = drawOneFromDeck();
      if (!drawn) return;
      hands[0].push(drawn);
      unoArmed = false;
      unoCatchTimer = 0;
      flyingCards.push({
        card: drawn,
        faceUp: true,
        fromX: DRAW_POS.x,
        fromY: DRAW_POS.y,
        toX: 410,
        toY: 455,
        t: 0,
        dur: 0.22,
      });
      sortPlayerHand();
      sound.card();

      if (isPlayable(drawn)) {
        hasDrawnThisTurn = true;
        bannerText = 'Gezogene Karte spielbar — ausspielen oder Passen!';
      } else {
        hasDrawnThisTurn = false;
        bannerText = 'Keine passende Karte — nächster Spieler…';
        turn = nextIdx(0, 1);
        scheduleNextTurnIfNeeded();
      }
    }
  }

  function onPointerMove(e) {
    const pt = pointerToCanvas(e, canvas, W, H);
    hoverUI = null;
    hoverColorChoice = null;

    if (pendingWildCard) {
      const hit = getWildPopupRects().find((r) => hitRect(pt, r));
      hoverColorChoice = hit ? hit.color : null;
      canvas.style.cursor = hoverColorChoice ? 'pointer' : 'default';
      return;
    }

    if (showUnoButton() && hitRect(pt, UNO_BTN)) {
      hoverUI = 'uno';
      canvas.style.cursor = 'pointer';
      return;
    }

    if (turn === 0 && hasDrawnThisTurn && hitRect(pt, PASS_BTN)) {
      hoverUI = 'pass';
      canvas.style.cursor = 'pointer';
      return;
    }

    hoverCardIdx = turn === 0 && !roundOver ? hitPlayerCard(pt) : -1;
    if (hoverCardIdx !== -1 && isPlayable(hands[0][hoverCardIdx])) {
      canvas.style.cursor = 'pointer';
      return;
    }

    const drawRect = {
      x: DRAW_POS.x - DRAW_POS.w / 2 - 6,
      y: DRAW_POS.y - DRAW_POS.h / 2 - 6,
      w: DRAW_POS.w + 12,
      h: DRAW_POS.h + 12,
    };
    if (turn === 0 && !hasDrawnThisTurn && hitRect(pt, drawRect)) {
      hoverUI = 'draw';
      canvas.style.cursor = 'pointer';
      return;
    }

    canvas.style.cursor = 'default';
  }

  function drawOpponentFan(pIdx, nowSec) {
    const p = PLAYERS[pIdx];
    const count = hands[pIdx].length;
    const isTurn = turn === pIdx && !roundOver;

    // Opponent card-back fan
    const shown = Math.min(count, 10);
    for (let i = 0; i < shown; i++) {
      const norm = shown <= 1 ? 0 : (i / (shown - 1)) * 2 - 1;
      let cx = p.anchorX;
      let cy = p.anchorY;
      let ang = 0;
      if (pIdx === 2) {
        // Top opponent (horizontal inverted fan)
        cx += norm * Math.min(95, shown * 11);
        cy += Math.pow(norm, 2) * 8;
        ang = Math.PI - norm * 0.16;
      } else if (pIdx === 1) {
        // Left opponent (vertical fan facing right)
        cx += -Math.pow(norm, 2) * 7;
        cy += norm * Math.min(82, shown * 10);
        ang = Math.PI / 2 + norm * 0.16;
      } else if (pIdx === 3) {
        // Right opponent (vertical fan facing left)
        cx += Math.pow(norm, 2) * 7;
        cy += norm * Math.min(82, shown * 10);
        ang = -Math.PI / 2 - norm * 0.16;
      }
      drawUnoCard(ctx, null, cx, cy, 42, 62, ang, { faceUp: false });
    }

    // Nameplate & Card Count Badge
    const bx = pIdx === 1 ? 14 : pIdx === 3 ? W - 134 : W / 2 - 64;
    const by = pIdx === 2 ? 104 : 118;
    const bw = 120;
    const bh = 34;

    drawBevelBlock(ctx, bx, by, bw, bh, isTurn ? '#1e3a8a' : '#141923', 9, 3);
    if (isTurn) {
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx + 0.5, by + 0.5, bw - 1, bh - 1, 8.5);
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 12.5px system-ui, sans-serif';
    let label = p.name;
    if (isTurn) {
      const dots = '.'.repeat(1 + (Math.floor(nowSec * 3) % 3));
      label += ` ${dots}`;
    }
    ctx.fillText(label, bx + 10, by + bh / 2);

    // Card count pill
    ctx.fillStyle = count === 1 ? '#ef4444' : '#0d1118';
    ctx.beginPath();
    ctx.roundRect(bx + bw - 34, by + 6, 26, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), bx + bw - 21, by + 17.5);
  }

  function drawDirectionalRing() {
    const cx = 404;
    const cy = 238;
    const rx = 148;
    const ry = 94;
    const col = COLOR_HEX[activeColor] || '#38bdf8';

    ctx.save();
    ctx.translate(cx, cy);

    // Soft active-color table glow
    const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, 175);
    glow.addColorStop(0, `${col}22`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 0, 185, 130, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two curved directional arrows orbiting center piles
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 3;
    for (let k = 0; k < 2; k++) {
      const base = ringPhase + k * Math.PI;
      const span = 1.15;
      const aStart = base;
      const aEnd = base + span;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, aStart, aEnd);
      ctx.stroke();

      // Arrowhead at leading end depending on dir (1 = CW, -1 = CCW)
      const tipAng = dir === 1 ? aEnd : aStart;
      const tx = Math.cos(tipAng) * rx;
      const ty = Math.sin(tipAng) * ry;
      const tanX = -Math.sin(tipAng) * rx * dir;
      const tanY = Math.cos(tipAng) * ry * dir;
      const headAng = Math.atan2(tanY, tanX);

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(headAng);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function draw(nowSec) {
    // 3D Dark Slate Card Table Felt & Machined Rim
    const bg = ctx.createRadialGradient(W / 2, H * 0.45, 30, W / 2, H * 0.45, W * 0.65);
    bg.addColorStop(0, '#172030');
    bg.addColorStop(0.7, '#0e131d');
    bg.addColorStop(1, '#080b11');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(10, 10, W - 20, H - 20, 18);
    ctx.stroke();

    // Top-Left & Top-Right HUD Badges
    drawBevelBlock(ctx, 20, 18, 170, 36, '#131823', 9, 3);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8b95a7';
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillText(`RUNDE ${roundNum}`, 32, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5eead4';
    ctx.font = '700 13px ui-monospace, monospace';
    ctx.fillText(`${totalScore} PTS`, 178, 36);

    // Active Color Indicator Badge (Top-Right)
    drawBevelBlock(ctx, W - 188, 18, 168, 36, '#131823', 9, 3);
    ctx.fillStyle = COLOR_HEX[activeColor];
    ctx.beginPath();
    ctx.arc(W - 168, 36, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`Farbe: ${COLOR_NAME_DE[activeColor]}`, W - 152, 36.5);

    // Directional Play-Order Ring
    drawDirectionalRing();

    // Draw Pile (3D stacked deck thickness!)
    const stackLayers = Math.min(6, Math.ceil(deck.length / 15));
    for (let s = stackLayers; s >= 1; s--) {
      drawUnoCard(ctx, null, DRAW_POS.x - s * 1.4, DRAW_POS.y + s * 1.6, DRAW_POS.w, DRAW_POS.h, 0, {
        faceUp: false,
      });
    }
    const mustDraw = turn === 0 && !hasDrawnThisTurn && !pendingWildCard && !roundOver && !hands[0].some(isPlayable);
    drawUnoCard(ctx, null, DRAW_POS.x, DRAW_POS.y, DRAW_POS.w, DRAW_POS.h, 0, {
      faceUp: false,
      glow: mustDraw || hoverUI === 'draw' ? '#38bdf8' : null,
    });
    if (mustDraw) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ZIEHEN', DRAW_POS.x, DRAW_POS.y + DRAW_POS.h / 2 + 16);
    }

    // Pass Button after drawing playable card
    if (turn === 0 && hasDrawnThisTurn && !pendingWildCard && !roundOver) {
      drawBevelBlock(ctx, PASS_BTN.x, PASS_BTN.y, PASS_BTN.w, PASS_BTN.h, hoverUI === 'pass' ? '#2563eb' : '#1e3a8a', 8, 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Passen ➔', PASS_BTN.x + PASS_BTN.w / 2, PASS_BTN.y + PASS_BTN.h / 2);
    }

    // Discard Pile (last 5 played cards slightly rotated!)
    const recentDiscard = discard.slice(-5);
    for (let i = 0; i < recentDiscard.length; i++) {
      const entry = recentDiscard[i];
      const isTop = i === recentDiscard.length - 1;
      drawUnoCard(ctx, entry.card, DISCARD_POS.x, DISCARD_POS.y, DISCARD_POS.w, DISCARD_POS.h, entry.angle, {
        faceUp: true,
        glow: isTop ? COLOR_HEX[activeColor] : null,
      });
    }

    // 3 AI Opponents
    drawOpponentFan(1, nowSec);
    drawOpponentFan(2, nowSec);
    drawOpponentFan(3, nowSec);

    // Status Banner above player hand
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = turn === 0 ? '#f8fafc' : '#94a3b8';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(bannerText, 410, 358);

    // Player's Interactive 3D Fanned Hand (drawn left-to-right, then hovered card re-drawn on top!)
    const playerCards = getPlayerCardTransforms();
    let hoveredTransform = null;
    for (const t of playerCards) {
      if (t.hovered) {
        hoveredTransform = t;
        continue;
      }
      const shouldDim = turn === 0 && !pendingWildCard && !roundOver && !t.playable;
      drawUnoCard(ctx, t.card, t.cx, t.cy, t.w, t.h, t.angle, {
        faceUp: true,
        dimmed: shouldDim,
        glow: t.playable ? 'rgba(94, 234, 212, 0.45)' : null,
      });
    }
    if (hoveredTransform) {
      const t = hoveredTransform;
      drawUnoCard(ctx, t.card, t.cx, t.cy, t.w, t.h, t.angle, {
        faceUp: true,
        dimmed: !t.playable,
        glow: t.playable ? '#5eead4' : null,
      });
    }

    // Flying Card Animations
    for (const fc of flyingCards) {
      if (fc.t < 0) continue;
      const p = Math.min(1, fc.t / fc.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const x = fc.fromX + (fc.toX - fc.fromX) * ease;
      const y = fc.fromY + (fc.toY - fc.fromY) * ease - Math.sin(ease * Math.PI) * 26;
      drawUnoCard(ctx, fc.card, x, y, 56, 82, (1 - ease) * 0.35, { faceUp: fc.faceUp });
    }

    // Pulsing UNO! Call Button
    if (showUnoButton()) {
      const pulse = 1 + 0.05 * Math.sin(nowSec * 12);
      ctx.save();
      ctx.translate(UNO_BTN.x + UNO_BTN.w / 2, UNO_BTN.y + UNO_BTN.h / 2);
      ctx.scale(pulse, pulse);
      drawBevelBlock(
        ctx,
        -UNO_BTN.w / 2,
        -UNO_BTN.h / 2,
        UNO_BTN.w,
        UNO_BTN.h,
        hoverUI === 'uno' ? '#dc2626' : '#ef4444',
        14,
        4
      );
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-UNO_BTN.w / 2 + 1, -UNO_BTN.h / 2 + 1, UNO_BTN.w - 2, UNO_BTN.h - 2, 13);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UNO!', 0, unoCatchTimer > 0 ? -4 : 1);

      if (unoCatchTimer > 0) {
        // Countdown bar inside button so player sees the catch deadline!
        const ratio = Math.max(0, unoCatchTimer / 2.4);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.roundRect(-40, 12, 80, 6, 3);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.roundRect(-40, 12, 80 * ratio, 6, 3);
        ctx.fill();
      }
      ctx.restore();
    }

    // Speech Tags ("UNO!", "+2!", "Erwischt!")
    const tagCoords = [
      [410, 386],
      [142, 238],
      [410, 156],
      [678, 238],
    ];
    for (let p = 0; p < 4; p++) {
      const tag = speechTags[p];
      if (!tag) continue;
      const [tx, ty] = tagCoords[p];
      ctx.save();
      ctx.globalAlpha = Math.min(1, tag.life * 1.6);
      ctx.font = '800 13px system-ui, sans-serif';
      const tw = ctx.measureText(tag.text).width + 24;
      drawBevelBlock(ctx, tx - tw / 2, ty - 15, tw, 30, '#161d2b', 10, 3);
      ctx.strokeStyle = tag.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(tx - tw / 2, ty - 15, tw, 30, 10);
      ctx.stroke();
      ctx.fillStyle = tag.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag.text, tx, ty + 0.5);
      ctx.restore();
    }

    // 4-Color Wild Chooser Popup
    if (pendingWildCard) {
      ctx.fillStyle = 'rgba(7, 10, 16, 0.72)';
      ctx.fillRect(0, 0, W, H);

      const bx = W / 2 - 118;
      const by = H / 2 - 86;
      drawBevelBlock(ctx, bx, by, 236, 172, '#161c28', 14, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Wunschfarbe wählen', W / 2, by + 24);

      for (const r of getWildPopupRects()) {
        const hov = hoverColorChoice === r.color;
        drawBevelBlock(ctx, r.x, r.y, r.w, r.h, COLOR_HEX[r.color], 10, hov ? 4 : 2.5);
        if (hov) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9);
          ctx.stroke();
        }
        ctx.fillStyle = r.color === 'yellow' ? '#1e293b' : '#ffffff';
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.fillText(r.label, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
      }
    }

    // Round Over Summary Modal
    if (roundOver) {
      drawOverlayCard(ctx, W, H, {
        title: roundOver.playerWon ? 'UNO Sieg! Runde gewonnen' : `${roundOver.winnerName} gewinnt die Runde`,
        subtitle: roundOver.playerWon
          ? `+${roundOver.roundPts} Punkte · Gesamt ${totalScore}`
          : `Gesamtpunkte: ${totalScore}`,
        hint: 'Klick oder Leertaste für nächste Runde',
        accent: roundOver.playerWon ? '#5eead4' : '#fb7185',
      });
    }

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  function update(dt) {
    if (paused) return;

    ringPhase += dt * 0.85 * dir;

    for (let i = flyingCards.length - 1; i >= 0; i--) {
      flyingCards[i].t += dt;
      if (flyingCards[i].t >= flyingCards[i].dur) {
        flyingCards.splice(i, 1);
      }
    }

    for (let p = 0; p < 4; p++) {
      if (speechTags[p]) {
        speechTags[p].life -= dt;
        if (speechTags[p].life <= 0) speechTags[p] = null;
      }
    }

    // UNO Catch Penalty when player forgets to hit UNO!
    if (unoCatchTimer > 0 && !unoArmed && !roundOver) {
      unoCatchTimer -= dt;
      if (unoCatchTimer <= 0) {
        unoCatchTimer = 0;
        if (hands[0].length === 1) {
          say(2, 'Erwischt! Kein UNO!', '#fb7185');
          say(0, '+2 Strafe!', '#fb7185');
          giveCards(0, 2, DRAW_POS);
          sound.hit();
          scheduleNextTurnIfNeeded();
        }
      }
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
    if (roundOver && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      roundNum++;
      startRound(false);
    } else if (!paused && (e.key === 'u' || e.key === 'U') && showUnoButton()) {
      unoArmed = true;
      unoCatchTimer = 0;
      say(0, 'UNO!', '#5eead4');
      sound.powerup();
      scheduleNextTurnIfNeeded();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);

  startRound(true);
  rafId = requestAnimationFrame(loop);

  return {
    restart: () => startRound(true),
    setPaused(v) {
      paused = Boolean(v);
      if (paused && aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      } else if (!paused) {
        scheduleNextTurnIfNeeded();
      }
    },
    destroy() {
      destroyed = true;
      turnToken++;
      cancelAnimationFrame(rafId);
      if (aiTimer) clearTimeout(aiTimer);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
