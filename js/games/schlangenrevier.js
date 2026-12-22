// Schlangenrevier: circular 3600er world, arc-length spine snakes, bot personalities, rising difficulty.
import { createHiDPICanvas, pointerToCanvas, draw3DSphere, isPortrait, isTouch, drawKey } from './engine.js';

export function mountSchlangenrevier(container, { onScore, getBest, sound, net }) {
  // Online: the host simulates the arena, guests send steering input and render its snapshots.
  const online = Boolean(net);
  const isGuest = online && !net.isHost;
  // Logical canvas size: 860x540 on desktop, CSS pixels of the stage on phones.
  let W = 860;
  let H = 540;
  let canvas = null;
  let ctx = null;
  let compact = false;
  let viewScale = 1;
  let touchUI = isTouch();
  const WORLD_SIZE = 3600;
  const WORLD_R = WORLD_SIZE / 2; // 1800 circular boundary radius
  const AI_COUNT = 22;
  const AMBIENT_ORBS = 430;
  const MAX_STEP = 1 / 60 + 0.001;
  const SPAWN_SHIELD = 3;
  const RETRY_LOCK = 0.5;
  const SNAP_EVERY = 1 / 12;
  const INTERP_DELAY = 0.14;

  // caution: look-ahead factor, hunt: cut-off urge, forage: food search radius, flee: shy of bigger heads
  const PERSONAS = {
    sammler: { caution: 1.0, hunt: 0, forage: 440, flee: 0 },
    jaeger: { caution: 1.15, hunt: 1, forage: 360, flee: 0 },
    aasgeier: { caution: 0.95, hunt: 0.15, forage: 820, flee: 0 },
    scheu: { caution: 1.35, hunt: 0, forage: 420, flee: 1 },
  };

  const SKINS = [
    { name: 'Cyber Mint', cols: ['#5eead4', '#2dd4bf', '#14b8a6', '#99f6e4'], glow: '#5eead4' },
    { name: 'Crimson Viper', cols: ['#fb7185', '#f43f5e', '#e11d48', '#fda4af'], glow: '#f43f5e' },
    { name: 'Solar Flare', cols: ['#fde047', '#fbbf24', '#f59e0b', '#fef08a'], glow: '#fbbf24' },
    { name: 'Electric Violet', cols: ['#c084fc', '#a855f7', '#7e22ce', '#e9d5ff'], glow: '#c084fc' },
    { name: 'Cobalt Pulse', cols: ['#38bdf8', '#0284c7', '#0369a1', '#bae6fd'], glow: '#38bdf8' },
    { name: 'Emerald Prism', cols: ['#4ade80', '#22c55e', '#15803d', '#bbf7d0'], glow: '#4ade80' },
    { name: 'Magma Band', cols: ['#fb923c', '#ea580c', '#f43f5e', '#fed7aa'], glow: '#fb923c' },
    { name: 'Arctic Stripe', cols: ['#f8fafc', '#38bdf8', '#f8fafc', '#0ea5e9'], glow: '#7dd3fc' },
    { name: 'Synthwave', cols: ['#f472b6', '#ec4899', '#38bdf8', '#a855f7'], glow: '#f472b6' },
  ];

  const AI_NAMES = [
    'ViperX', 'NeonByte', 'Kobra_99', 'Hydra', 'ShadowFang', 'PrismTail',
    'ApexCoil', 'NovaWorm', 'TurboScale', 'Zephyr', 'Ouroboros', 'VoltPython',
    'Basilisk', 'Draco', 'RiftSerpent', 'Mamba_7', 'Sidewinder', 'GlitchBoa',
    'Aether', 'Titan', 'Slyther', 'Quasar', 'Venom', 'Pulse',
  ];

  const ORB_COLORS = ['#5eead4', '#38bdf8', '#fbbf24', '#fb7185', '#a78bfa', '#4ade80', '#fb923c'];

  let player = null;
  let snakes = [];
  let orbs = [];
  let particles = [];
  let popups = [];
  let cam = { x: 0, y: 0, zoom: 0.95 };
  let pointerPos = { x: 530, y: 270 };
  let usePointerSteer = false;
  let keys = { left: false, right: false, boost: false };
  let mouseBoost = false;
  let peakMass = 35;
  let kills = 0;
  let paused = false;
  let gameOver = false;
  let time = 0;
  let lastEatSound = 0;
  let nextId = 1;
  let rafId = 0;
  let lastTime = 0;
  let started = false;
  let shield = 0;
  let deadTimer = 0;
  let playTime = 0;
  let level = 1;
  let diff = 0;
  let bannerT = 0;
  let lastScore = -1;
  let bestAtStart = 0;
  let result = null;
  let keySteering = false;
  let touchAngle = null;
  let boostPointer = null;
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const sprites = new Map();
  // online state (host and guest)
  const offs = [];
  const humans = new Map(); // host: player id -> snake
  const pendingSync = new Set();
  const netOrbs = new Map(); // host: orbs already sent; guest: orbs known
  const netSnakes = new Set();
  const meta = new Map(); // guest: snake id -> name, skin, player id
  let ticker = null;
  let worldT = 0;
  let epoch = 0;
  let seq = 0;
  let orbSeq = 0;
  let synced = false;
  let buffer = [];
  let renderT = 0;
  let syncWait = 0;
  let joinWait = 0;
  let inputWait = 0;
  let idle = 0;
  let sentInput = '';
  let missing = 0;
  let heardKills = 0;
  let heardMass = 0;

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function snakeMetrics(mass) {
    const r = Math.min(34, 9.2 + Math.pow(Math.max(10, mass), 0.36) * 1.48);
    const spacing = r * 0.62;
    const count = Math.min(175, Math.max(10, Math.floor(8 + Math.pow(Math.max(10, mass), 0.67) * 1.32)));
    return { r, spacing, count };
  }

  function buildInitialSpine(x, y, angle, count, spacing) {
    const path = [];
    const step = 3.5;
    const totalLen = count * spacing + 40;
    const samples = Math.ceil(totalLen / step);
    const dx = -Math.cos(angle) * step;
    const dy = -Math.sin(angle) * step;
    for (let i = 0; i <= samples; i++) {
      path.push({ x: x + dx * i, y: y + dy * i });
    }
    return path;
  }

  function sampleSegments(snake) {
    const { r, spacing, count } = snakeMetrics(snake.mass);
    snake.radius = r;
    snake.spacing = spacing;
    const segs = [{ x: snake.x, y: snake.y }];
    const path = snake.path;
    let pathIdx = 0;
    let accDist = 0;
    let targetDist = spacing;

    while (segs.length < count && pathIdx < path.length - 1) {
      const a = path[pathIdx];
      const b = path[pathIdx + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 0.0001) {
        pathIdx++;
        continue;
      }
      while (segs.length < count && accDist + segLen >= targetDist) {
        const frac = (targetDist - accDist) / segLen;
        segs.push({
          x: a.x + (b.x - a.x) * frac,
          y: a.y + (b.y - a.y) * frac,
        });
        targetDist += spacing;
      }
      accDist += segLen;
      pathIdx++;
    }

    const last = segs[segs.length - 1];
    while (segs.length < count) {
      segs.push({ x: last.x, y: last.y });
    }
    // Trim unused tail history
    if (pathIdx + 12 < path.length) {
      path.length = pathIdx + 12;
    }
    snake.segments = segs;
  }

  function pickPersona() {
    const roll = Math.random();
    const hunters = 0.12 + 0.45 * diff;
    if (roll < hunters) return 'jaeger';
    if (roll < hunters + 0.18) return 'aasgeier';
    if (roll < hunters + 0.38) return 'scheu';
    return 'sammler';
  }

  function createSnake({ x, y, mass, name, skin, isPlayer = false }) {
    const angle = Math.random() * Math.PI * 2 - Math.PI;
    const m = snakeMetrics(mass);
    const s = {
      id: nextId++,
      isPlayer,
      name,
      skin,
      x,
      y,
      angle,
      targetAngle: angle,
      mass,
      radius: m.r,
      spacing: m.spacing,
      boosting: false,
      boostDropAcc: 0,
      alive: true,
      respawnTimer: 0,
      aiDecisionTimer: Math.random() * 0.25,
      aiBoostTimer: 0,
      aiWanderOffset: 0,
      aiReflexTimer: Math.random() * 0.2,
      evading: false,
      turnBias: Math.random() < 0.5 ? -1 : 1,
      persona: pickPersona(),
      path: buildInitialSpine(x, y, angle, m.count, m.spacing),
      segments: [],
    };
    sampleSegments(s);
    return s;
  }

  function randomArenaPoint(margin = 260, avoidPlayer = false) {
    for (let tries = 0; tries < 40; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * (WORLD_R - margin);
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (!avoidPlayer || !player || Math.hypot(x - player.x, y - player.y) > 460) {
        return { x, y };
      }
    }
    return { x: (Math.random() - 0.5) * 900, y: (Math.random() - 0.5) * 900 };
  }

  function spawnAmbientOrb(nearCenter = false) {
    const pt = randomArenaPoint(90, false);
    if (nearCenter) {
      pt.x *= 0.65;
      pt.y *= 0.65;
    }
    const big = Math.random() < 0.14;
    const val = big ? 2.4 + Math.random() * 1.8 : 1.0 + Math.random() * 0.9;
    orbs.push({
      x: pt.x,
      y: pt.y,
      vx: 0,
      vy: 0,
      val,
      r: big ? 6.2 : 4.2,
      color: ORB_COLORS[Math.floor(Math.random() * ORB_COLORS.length)],
      phase: Math.random() * Math.PI * 2,
      rich: big,
    });
  }

  function burstSnakeIntoOrbs(snake) {
    const segs = snake.segments;
    const totalReward = Math.max(16, snake.mass * 0.72);
    const step = Math.max(1, Math.floor(segs.length / 28));
    const dropCount = Math.max(6, Math.ceil(segs.length / step));
    const perOrb = totalReward / dropCount;

    for (let i = 0; i < segs.length; i += step) {
      const seg = segs[i];
      const jitterAng = Math.random() * Math.PI * 2;
      const jitterR = Math.random() * snake.radius * 0.75;
      const col = snake.skin.cols[i % snake.skin.cols.length];
      orbs.push({
        x: seg.x + Math.cos(jitterAng) * jitterR,
        y: seg.y + Math.sin(jitterAng) * jitterR,
        vx: Math.cos(jitterAng) * (30 + Math.random() * 50),
        vy: Math.sin(jitterAng) * (30 + Math.random() * 50),
        val: Math.min(18, Math.max(2.5, perOrb)),
        r: Math.min(11.5, 5.8 + Math.sqrt(perOrb) * 1.25),
        color: col,
        phase: Math.random() * Math.PI * 2,
        rich: true,
      });
    }

    burstParticles(snake);
  }

  function burstParticles(snake) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 160;
      particles.push({
        x: snake.x,
        y: snake.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5,
        color: snake.skin.glow,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
      });
    }
  }

  function restart() {
    if (isGuest) {
      resync();
      return;
    }
    setupCanvas();
    snakes = [];
    orbs = [];
    particles = [];
    popups = [];
    nextId = 1;
    kills = 0;
    peakMass = 35;
    gameOver = false;
    started = false;
    shield = 0;
    deadTimer = 0;
    playTime = 0;
    level = 1;
    diff = 0;
    bannerT = 0;
    time = 0;
    lastEatSound = 0;
    lastScore = -1;
    result = null;
    usePointerSteer = false;
    bestAtStart = Number(getBest?.() || 0);
    clearInput();

    player = createSnake({
      x: 0,
      y: 0,
      mass: 35,
      name: 'DU',
      skin: SKINS[0],
      isPlayer: true,
    });
    // Online the arena runs from the start; the host's snake enters on the first input.
    if (online) player.alive = false;
    else snakes.push(player);
    worldT = 0;
    humans.clear();
    epoch++;
    netOrbs.clear();
    netSnakes.clear();

    for (let i = 0; i < AI_COUNT; i++) {
      const startMass =
        i < 3
          ? 150 + Math.random() * 210
          : i < 9
          ? 65 + Math.random() * 85
          : 26 + Math.random() * 42;
      snakes.push(spawnBot(startMass, AI_NAMES[i % AI_NAMES.length], SKINS[(i + 1) % SKINS.length]));
    }

    for (let i = 0; i < AMBIENT_ORBS; i++) {
      spawnAmbientOrb(i < 70);
    }

    cam.x = player.x;
    cam.y = player.y;
    cam.zoom = 0.96 * viewScale;
    reportScore(online ? 0 : Math.floor(player.mass));
    // A new round online: everybody already connected gets the fresh arena.
    if (online) for (const p of net.players()) if (!p.isHost && p.connected) pendingSync.add(p.id);
  }

  function reportScore(v) {
    if (v === lastScore) return;
    lastScore = v;
    onScore(v);
  }

  // No part of a fresh bot (head or trailing body) may sit on top of the player.
  function spawnBot(mass, name, skin) {
    let bot = null;
    for (let tries = 0; tries < 12; tries++) {
      const pt = randomArenaPoint(280, true);
      bot = createSnake({ x: pt.x, y: pt.y, mass, name, skin });
      if (humanHeads().every((h) => bot.segments.every((g) => Math.hypot(g.x - h.x, g.y - h.y) > 420))) break;
    }
    return bot;
  }

  // Positions a fresh bot must stay clear of.
  function humanHeads() {
    if (!online) return player ? [player] : [];
    return snakes.filter((o) => o.alive && (o.isPlayer || o.remote));
  }

  // A spot with no other snake nearby, for a human joining a running arena.
  function safePoint() {
    let best = { x: 0, y: 0 };
    let bestGap = -1;
    for (let tries = 0; tries < 24; tries++) {
      const pt = randomArenaPoint(420);
      let gap = Infinity;
      for (const o of snakes) {
        if (!o.alive) continue;
        for (let k = 0; k < o.segments.length; k += 3) {
          gap = Math.min(gap, Math.hypot(o.segments[k].x - pt.x, o.segments[k].y - pt.y));
        }
      }
      if (gap > bestGap) {
        best = pt;
        bestGap = gap;
      }
      if (gap > 450) break;
    }
    return best;
  }

  // Newcomers start heading for the middle, never straight into the wall.
  function faceCentre(snake) {
    snake.angle = snake.targetAngle = Math.atan2(-snake.y, -snake.x);
    snake.path = buildInitialSpine(snake.x, snake.y, snake.angle, snakeMetrics(snake.mass).count, snake.spacing);
    sampleSegments(snake);
  }

  function spawnLocalOnline() {
    const pt = safePoint();
    player = createSnake({ ...pt, mass: 35, name: 'DU', skin: SKINS[0], isPlayer: true });
    player.netName = net.players().find((p) => p.id === net.selfId)?.name || 'Host';
    player.pid = net.selfId;
    player.born = worldT;
    faceCentre(player);
    snakes.push(player);
    cam.x = player.x;
    cam.y = player.y;
  }

  function begin() {
    if (started || gameOver) return;
    started = true;
    shield = SPAWN_SHIELD;
    sound.click?.();
    if (isGuest) requestJoin();
    else if (online) spawnLocalOnline();
  }

  function whiskerDanger(snake, testAngle, dist) {
    const wx = snake.x + Math.cos(testAngle) * dist;
    const wy = snake.y + Math.sin(testAngle) * dist;
    const mx = snake.x + Math.cos(testAngle) * (dist * 0.55);
    const my = snake.y + Math.sin(testAngle) * (dist * 0.55);

    // Check circular arena wall
    if (Math.hypot(wx, wy) > WORLD_R - 75) return 3.0;

    let danger = 0;
    for (let i = 0; i < snakes.length; i++) {
      const other = snakes[i];
      if (!other.alive || other.id === snake.id) continue;
      // Fast coarse bounding check
      if (Math.hypot(other.x - snake.x, other.y - snake.y) > dist + other.segments.length * other.spacing + 60) {
        continue;
      }
      const segs = other.segments;
      const pad = snake.radius + other.radius + 26;
      const padSq = pad * pad;

      // Smarter bots also respect where an oncoming head is about to be.
      if (diff > 0) {
        const hx = other.x + Math.cos(other.angle) * 110 * diff;
        const hy = other.y + Math.sin(other.angle) * 110 * diff;
        if ((hx - wx) * (hx - wx) + (hy - wy) * (hy - wy) < padSq || (hx - mx) * (hx - mx) + (hy - my) * (hy - my) < padSq) {
          danger = Math.max(danger, 2);
        }
      }
      for (let j = 0; j < segs.length; j += 2) {
        const s = segs[j];
        const d1 = (s.x - wx) * (s.x - wx) + (s.y - wy) * (s.y - wy);
        const d2 = (s.x - mx) * (s.x - mx) + (s.y - my) * (s.y - my);
        if (d1 < padSq || d2 < padSq) {
          danger = Math.max(danger, d2 < padSq ? 2.5 : 1.6);
          break;
        }
      }
    }
    return danger;
  }

  function updateAI(snake, dt) {
    const persona = PERSONAS[snake.persona];
    snake.aiDecisionTimer -= dt;
    snake.aiReflexTimer -= dt;
    if (snake.aiBoostTimer > 0) snake.aiBoostTimer -= dt;

    // Obstacle reflex: slow and short-sighted at first, sharp at higher levels.
    if (snake.aiReflexTimer <= 0) {
      snake.aiReflexTimer = (0.2 - 0.17 * diff) * (0.7 + Math.random() * 0.6);
      const lookDist = (100 + 60 * diff + snake.radius * 2.6) * persona.caution * (snake.boosting ? 1.4 : 1);
      const dCenter = whiskerDanger(snake, snake.angle, lookDist);
      const dLeft = whiskerDanger(snake, snake.angle - 0.62, lookDist * 0.85);
      const dRight = whiskerDanger(snake, snake.angle + 0.62, lookDist * 0.85);
      snake.evading = dCenter > 0 || dLeft > 0 || dRight > 0;
      if (snake.evading) {
        if (dLeft < dRight) snake.targetAngle = normAngle(snake.angle - 1.35);
        else if (dRight < dLeft) snake.targetAngle = normAngle(snake.angle + 1.35);
        else if (dLeft === 0) snake.targetAngle = normAngle(snake.angle + snake.turnBias * 1.35);
        else snake.targetAngle = Math.atan2(-snake.y, -snake.x);
        snake.aiBoostTimer = 0;
      }
    }

    if (snake.evading) {
      snake.boosting = false;
      return;
    }

    if (snake.aiDecisionTimer <= 0) {
      snake.aiDecisionTimer = 0.34 - 0.2 * diff + Math.random() * 0.12;
      snake.aiWanderOffset = (Math.random() - 0.5) * 0.35;

      // Scan for richest nearby food cluster
      let bestScore = -1;
      let bestAng = snake.angle + snake.aiWanderOffset;
      let richFound = false;
      const reach = persona.forage;

      for (let i = 0; i < orbs.length; i += 2) {
        const o = orbs[i];
        const dx = o.x - snake.x;
        const dy = o.y - snake.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > reach * reach) continue;
        const d = Math.sqrt(dSq) + 28;
        const weight = (o.rich ? o.val * 3.4 : o.val) / d;
        if (weight > bestScore) {
          bestScore = weight;
          bestAng = Math.atan2(dy, dx);
          if (o.rich && d < 260) richFound = true;
        }
      }

      let dash = richFound && (snake.persona === 'aasgeier' || Math.random() < 0.2 + 0.4 * diff);

      // Hunters cut across a rival's projected nose; at higher levels they prefer the player.
      if (persona.hunt > 0 && snake.mass > 48 && Math.random() < persona.hunt) {
        const range = 230 + 260 * diff;
        let target = null;
        let targetScore = Infinity;
        for (let i = 0; i < snakes.length; i++) {
          const rival = snakes[i];
          if (!rival.alive || rival.id === snake.id || rival.mass > snake.mass * 2.5) continue;
          if (shieldOf(rival) > 0) continue;
          const dist = Math.hypot(rival.x - snake.x, rival.y - snake.y);
          if (dist > range || dist < 65) continue;
          const score = dist * (rival.isPlayer || rival.remote ? 1 - 0.55 * diff : 1);
          if (score < targetScore) {
            target = rival;
            targetScore = score;
          }
        }
        if (target) {
          const lead = 70 + 90 * diff;
          const aheadX = target.x + Math.cos(target.angle) * lead;
          const aheadY = target.y + Math.sin(target.angle) * lead;
          bestAng = Math.atan2(aheadY - snake.y, aheadX - snake.x);
          dash = Math.random() < 0.3 + 0.5 * diff;
        }
      }

      // Shy snakes turn away from bigger heads before the whiskers fire.
      if (persona.flee > 0) {
        for (let i = 0; i < snakes.length; i++) {
          const rival = snakes[i];
          if (!rival.alive || rival.id === snake.id || rival.mass < snake.mass * 1.2) continue;
          if (Math.hypot(rival.x - snake.x, rival.y - snake.y) > 220 + 120 * diff) continue;
          bestAng = Math.atan2(snake.y - rival.y, snake.x - rival.x);
          dash = diff > 0.25;
          break;
        }
      }

      // Gently pull back if drifting too close to arena perimeter
      if (Math.hypot(snake.x, snake.y) > WORLD_R - 260) {
        bestAng = Math.atan2(-snake.y, -snake.x) + snake.aiWanderOffset;
      }

      snake.targetAngle = bestAng;
      if (dash && snake.mass > 38) {
        snake.aiBoostTimer = 0.35 + Math.random() * 0.35;
      }
    }

    snake.boosting = snake.aiBoostTimer > 0 && snake.mass > 26;
  }

  function advanceSnake(snake, dt) {
    const turnRate = Math.max(2.3, 4.4 - snake.radius * 0.055);
    const diff = normAngle(snake.targetAngle - snake.angle);
    const maxTurn = turnRate * dt;
    if (Math.abs(diff) <= maxTurn) snake.angle = snake.targetAngle;
    else snake.angle = normAngle(snake.angle + Math.sign(diff) * maxTurn);

    const canBoost = snake.boosting && snake.mass > 18;
    snake.boosting = canBoost;
    const speed = canBoost ? 305 : 176;

    if (canBoost) {
      const loss = 7.6 * dt;
      snake.mass = Math.max(16, snake.mass - loss);
      snake.boostDropAcc += loss;
      if (snake.boostDropAcc >= 2.1) {
        snake.boostDropAcc -= 2.1;
        const tail = snake.segments[snake.segments.length - 1] || snake;
        orbs.push({
          x: tail.x + (Math.random() - 0.5) * 10,
          y: tail.y + (Math.random() - 0.5) * 10,
          vx: 0,
          vy: 0,
          val: 1.65,
          r: 4.9,
          color: snake.skin.glow,
          phase: Math.random() * Math.PI * 2,
          rich: false,
        });
      }
    }

    const moveDist = speed * dt;
    const subSteps = Math.max(1, Math.ceil(moveDist / 3.2));
    const subDist = moveDist / subSteps;
    const cos = Math.cos(snake.angle);
    const sin = Math.sin(snake.angle);

    for (let i = 0; i < subSteps; i++) {
      snake.x += cos * subDist;
      snake.y += sin * subDist;
      const prev = snake.path[1];
      if (prev && Math.hypot(snake.x - prev.x, snake.y - prev.y) < 3) {
        snake.path[0].x = snake.x;
        snake.path[0].y = snake.y;
      } else {
        snake.path.unshift({ x: snake.x, y: snake.y });
      }
    }

    sampleSegments(snake);
  }

  function killSnake(victim, killer) {
    if (!victim.alive) return;
    if (victim.isPlayer) {
      const rank = 1 + snakes.filter((o) => o.alive && o.mass > victim.mass).length;
      result = {
        mass: Math.floor(victim.mass),
        rank,
        by: killer ? killer.name : null,
        seconds: Math.floor(online ? worldT - player.born : playTime),
        record: peakMass > bestAtStart && bestAtStart > 0,
      };
    }
    if (victim.remote) {
      net.send('ar:dead', {
        mass: Math.floor(victim.mass),
        rank: 1 + snakes.filter((o) => o.alive && o.mass > victim.mass).length,
        by: killer ? killer.netName || killer.name : null,
        seconds: Math.floor(worldT - victim.born),
        kills: victim.kills,
      }, victim.remote.pid);
      victim.diedAt = worldT;
    }
    if (killer && killer.remote) killer.kills++;
    victim.alive = false;
    burstSnakeIntoOrbs(victim);

    if (victim.isPlayer) {
      gameOver = true;
      deadTimer = 0;
      clearInput();
      sound.gameover?.();
      return;
    }

    victim.respawnTimer = 2.0 + Math.random() * 2.2;
    if (killer && killer.isPlayer) {
      kills++;
      popups.push({
        x: victim.x,
        y: victim.y - 12,
        text: `${victim.name} erledigt`,
        color: '#fbbf24',
        life: 1.35,
        maxLife: 1.35,
      });
      sound.powerup?.();
    }
  }

  // Does the head of `a` touch the body (not the head) of `b`? Own body is never checked.
  function headHitsBody(a, b) {
    const maxReach = b.segments.length * b.spacing + a.radius + b.radius + 30;
    if (Math.hypot(a.x - b.x, a.y - b.y) > maxReach) return false;
    const hitR = a.radius * 0.68 + b.radius * 0.78;
    const segs = b.segments;
    for (let k = 1; k < segs.length; k++) {
      const dx = a.x - segs[k].x;
      const dy = a.y - segs[k].y;
      if (dx * dx + dy * dy < hitR * hitR) return true;
    }
    return false;
  }

  function resolveCollisions() {
    const dead = new Map();
    for (let i = 0; i < snakes.length; i++) {
      const a = snakes[i];
      if (!a.alive) continue;
      if (Math.hypot(a.x, a.y) + a.radius * 0.7 > WORLD_R) {
        dead.set(a, null);
        continue;
      }
      for (let j = i + 1; j < snakes.length; j++) {
        const b = snakes[j];
        if (!b.alive) continue;
        if (shieldOf(a) > 0 || shieldOf(b) > 0) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < (a.radius + b.radius) * 0.7) {
          const aRams = (Math.cos(a.angle) * dx + Math.sin(a.angle) * dy) / d > 0.5;
          const bRams = -(Math.cos(b.angle) * dx + Math.sin(b.angle) * dy) / d > 0.5;
          if (aRams && bRams) {
            // Head-on: the clearly bigger snake survives, near-equals both burst.
            if (!(a.mass > b.mass * 1.12)) dead.set(a, b);
            if (!(b.mass > a.mass * 1.12)) dead.set(b, a);
            continue;
          }
          if (aRams || bRams) {
            if (aRams) dead.set(a, b);
            else dead.set(b, a);
            continue;
          }
        }
        if (headHitsBody(a, b)) dead.set(a, b);
        if (headHitsBody(b, a)) dead.set(b, a);
      }
    }
    for (const [victim, killer] of dead) killSnake(victim, killer);
  }

  function decayEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.8 * dt);
      p.vy *= Math.exp(-3.8 * dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y -= 26 * dt;
      p.life -= dt;
      if (p.life <= 0) popups.splice(i, 1);
    }
  }

  function shieldOf(snake) {
    return snake.isPlayer ? shield : snake.shield || 0;
  }

  function updateDifficulty(dt) {
    if (online) worldT += dt;
    else if (!player.alive) return;
    else playTime += dt;
    const next = online
      ? 1 + Math.floor(worldT / 60)
      : 1 + Math.floor(playTime / 40) + Math.max(0, Math.floor(Math.log2(peakMass / 60)));
    if (next > level) {
      level = next;
      diff = 1 - Math.pow(0.82, level - 1);
      bannerT = 2;
      sound.clearLine?.(level);
    }
  }

  function update(dt) {
    if (gameOver) deadTimer += dt;
    // Ready state: offline the arena stands still until the first input.
    if (!started && !online) {
      time += dt;
      return;
    }
    decayEffects(dt);
    updateDifficulty(dt);
    if (bannerT > 0) bannerT -= dt;

    // Player steering & boost controls
    if (player && player.alive) {
      if (keys.left || keys.right) {
        usePointerSteer = false;
        keySteering = true;
        const steerDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        player.targetAngle = normAngle(player.angle + steerDir * 1.4);
      } else if (keySteering) {
        keySteering = false;
        player.targetAngle = player.angle;
      } else if (stick.id !== null) {
        if (touchAngle !== null) player.targetAngle = touchAngle;
      } else if (usePointerSteer) {
        const dx = pointerPos.x - W * 0.5;
        const dy = pointerPos.y - H * 0.5;
        if (dx * dx + dy * dy > 16) {
          player.targetAngle = Math.atan2(dy, dx);
        }
      }
      player.boosting = keys.boost || mouseBoost || boostPointer !== null;

      if (shield > 0) {
        shield -= dt;
        // Never drop the shield while the head is still inside another body.
        if (shield <= 0 && snakes.some((o) => o !== player && o.alive && headHitsBody(player, o))) shield = 0.2;
      }
    }

    // Update all snakes & AI respawn
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) {
        if (!s.isPlayer && !s.remote && !s.orphan) {
          s.respawnTimer -= dt;
          if (s.respawnTimer <= 0) {
            const boost = Math.min(2.6, Math.pow(1.11, level - 1));
            const newMass = (Math.random() < 0.2 + 0.25 * diff ? 85 + Math.random() * 90 : 28 + Math.random() * 36) * boost;
            snakes[i] = spawnBot(
              newMass,
              AI_NAMES[Math.floor(Math.random() * AI_NAMES.length)],
              SKINS[1 + Math.floor(Math.random() * (SKINS.length - 1))]
            );
          }
        }
        continue;
      }

      if (s.remote && !s.away) steerRemote(s, dt);
      else if (!s.isPlayer) updateAI(s, dt);
      advanceSnake(s, dt);
    }

    // Magnetic orb suction & consumption
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      if (o.vx || o.vy) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vx *= Math.exp(-4.5 * dt);
        o.vy *= Math.exp(-4.5 * dt);
      }

      let eaten = false;
      for (let j = 0; j < snakes.length; j++) {
        const s = snakes[j];
        if (!s.alive) continue;
        const dx = s.x - o.x;
        const dy = s.y - o.y;
        const pullR = s.radius + 54;
        const dSq = dx * dx + dy * dy;
        if (dSq > pullR * pullR) continue;

        const d = Math.sqrt(dSq) || 0.001;
        if (d < s.radius + o.r * 0.75) {
          s.mass += o.val;
          if (s.isPlayer) {
            if (o.rich && time - lastEatSound > 0.07) {
              lastEatSound = time;
              sound.score?.();
            }
          }
          orbs.splice(i, 1);
          eaten = true;
          break;
        } else {
          // Magnetic pull into snake mouth
          const pull = (1 - d / pullR) * 420 * dt;
          o.x += (dx / d) * pull;
          o.y += (dy / d) * pull;
        }
      }
      if (eaten) continue;
    }

    // Replenish ambient orbs
    while (orbs.length < AMBIENT_ORBS) {
      spawnAmbientOrb(false);
    }
    if (orbs.length > 980) {
      orbs.splice(0, orbs.length - 980);
    }

    resolveCollisions();
    // Fallen humans leave the arena until they join again.
    if (online) snakes = snakes.filter((o) => o.alive || !(o.remote || o.orphan || o.isPlayer));

    // Update score & smooth camera zoom
    if (player && player.alive) {
      const curMass = Math.floor(player.mass);
      if (curMass > peakMass) peakMass = curMass;
      reportScore(curMass);

      const targetZoom = viewScale * Math.max(0.48, Math.min(1.0, 1.08 / (1 + Math.pow(player.mass / 260, 0.38) * 0.42)));
      const lerp = 1 - Math.exp(-6.5 * dt);
      cam.x += (player.x - cam.x) * lerp;
      cam.y += (player.y - cam.y) * lerp;
      cam.zoom += (targetZoom - cam.zoom) * (1 - Math.exp(-3.2 * dt));
    } else if (online && !gameOver) {
      followLeader(dt);
    }
  }

  function drawFloor(viewLeft, viewTop, viewRight, viewBottom) {
    // Offset dot grid, only over the visible viewport
    const step = 46;
    const colStart = Math.floor(viewLeft / step) - 1;
    const colEnd = Math.ceil(viewRight / step) + 1;
    const rowStart = Math.floor(viewTop / step) - 1;
    const rowEnd = Math.ceil(viewBottom / step) + 1;

    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    for (let row = rowStart; row <= rowEnd; row++) {
      const cy = row * step;
      const shift = (row & 1) !== 0 ? step * 0.5 : 0;
      for (let col = colStart; col <= colEnd; col++) {
        const cx = col * step + shift;
        if (cx * cx + cy * cy > (WORLD_R + 120) * (WORLD_R + 120)) continue;
        ctx.rect(cx - 1.5, cy - 1.5, 3, 3);
      }
    }
    ctx.fill();
  }

  // Pre-rendered shaded spheres: one gradient per colour instead of one per segment per frame.
  function drawSphere(x, y, r, color) {
    let sprite = sprites.get(color);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = 80;
      sprite.height = 80;
      draw3DSphere(sprite.getContext('2d'), 37, 35, 32, color, 7);
      sprites.set(color, sprite);
    }
    const k = r / 32;
    ctx.drawImage(sprite, x - 37 * k, y - 35 * k, 80 * k, 80 * k);
  }

  function drawSnake(snake, viewLeft, viewTop, viewRight, viewBottom) {
    const segs = snake.segments;
    if (!segs.length) return;

    // Coarse frustum test
    const reach = segs.length * snake.spacing + snake.radius + 50;
    if (
      snake.x + reach < viewLeft ||
      snake.x - reach > viewRight ||
      snake.y + reach < viewTop ||
      snake.y - reach > viewBottom
    ) {
      return;
    }

    const r = snake.radius;

    // Boost neon aura
    if (snake.boosting) {
      const pulse = 0.22 + 0.08 * Math.sin(time * 14);
      ctx.strokeStyle = snake.skin.glow;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = r * 2.55;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 2) {
        const s = segs[i];
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Back-to-front 3D spheres with tapered tail & specular scale sheen
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      if (
        s.x + r + 12 < viewLeft ||
        s.x - r - 12 > viewRight ||
        s.y + r + 12 < viewTop ||
        s.y - r - 12 > viewBottom
      ) {
        continue;
      }
      const tailTaper = i > segs.length - 7 ? 0.58 + 0.42 * ((segs.length - i) / 7) : 1;
      const segR = r * tailTaper;
      const col = snake.skin.cols[i % snake.skin.cols.length];
      drawSphere(s.x, s.y, segR, col);

      // Subtle iridescent dorsal scale band every 3rd segment
      if (i > 0 && i % 3 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(s.x - segR * 0.16, s.y - segR * 0.18, segR * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Expressive eyes looking toward targetAngle
    const head = segs[0];
    const cos = Math.cos(snake.angle);
    const sin = Math.sin(snake.angle);
    const px = -sin;
    const py = cos;
    const lookCos = Math.cos(snake.targetAngle);
    const lookSin = Math.sin(snake.targetAngle);

    const eyeFwd = r * 0.36;
    const eyeSide = r * 0.46;
    const eyeR = Math.max(2.6, r * 0.27);
    const pupilR = eyeR * 0.56;

    for (const side of [-1, 1]) {
      const ex = head.x + cos * eyeFwd + px * eyeSide * side;
      const ey = head.y + sin * eyeFwd + py * eyeSide * side;

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      const pupX = ex + lookCos * (eyeR * 0.34);
      const pupY = ey + lookSin * (eyeR * 0.34);
      ctx.fillStyle = '#070b12';
      ctx.beginPath();
      ctx.arc(pupX, pupY, pupilR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pupX - pupilR * 0.3, pupY - pupilR * 0.3, pupilR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spawn shield ring (blinks during the last second)
    if (snake.isPlayer && shield > 0 && (shield > 1 || Math.sin(time * 18) > 0)) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.lineWidth = 2 / cam.zoom;
      ctx.beginPath();
      ctx.arc(head.x, head.y, r * 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Name tag (never below ~11 px on screen)
    ctx.textAlign = 'center';
    ctx.font = `${snake.isPlayer ? '700' : '600'} ${Math.round(Math.max(12, 11 / cam.zoom))}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillText(snake.name, head.x + 1, head.y - r - 9);
    ctx.fillStyle = snake.isPlayer ? '#56c2f0' : 'rgba(241, 245, 249, 0.88)';
    ctx.fillText(snake.name, head.x, head.y - r - 10);
    ctx.textAlign = 'left';
  }

  function drawHUD() {
    const aliveList = snakes
      .filter((s) => s.alive)
      .sort((a, b) => b.mass - a.mass);
    const playerRank = player && player.alive ? aliveList.findIndex((s) => s.isPlayer) + 1 : 0;

    const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    const panel = (x, y, w, h) => {
      ctx.fillStyle = 'rgba(13, 18, 26, 0.82)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    // Top-left: length, rank, level, takedowns
    const pad = compact ? 8 : 14;
    const cardW = compact ? 132 : 186;
    const cardH = compact ? 62 : 80;
    panel(pad, pad, cardW, cardH);
    const curMass = Math.floor(player?.alive ? player.mass : result?.mass || 0);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 11px ${mono}`;
    ctx.fillText(`LÄNGE${playerRank > 0 ? ` · #${playerRank}/${aliveList.length}` : ''}`, pad + 10, pad + 17);
    ctx.fillStyle = '#56c2f0';
    ctx.font = `700 ${compact ? 20 : 22}px ${mono}`;
    ctx.fillText(curMass.toLocaleString('de-DE'), pad + 10, pad + (compact ? 39 : 45));
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 11px ${mono}`;
    ctx.fillText(`STUFE ${level}${kills > 0 ? ` · ${kills} K.` : ''}`, pad + 10, pad + (compact ? 54 : 68));

    // Top-right: live top 5
    const lbW = compact ? Math.min(170, W - cardW - pad * 3) : 192;
    const rowH = compact ? 17 : 21;
    const lbH = 34 + rowH * 5;
    const lbX = W - lbW - pad;
    const lbY = pad;
    panel(lbX, lbY, lbW, lbH);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 11px ${mono}`;
    ctx.fillText('BESTENLISTE', lbX + 10, lbY + 18);

    for (let i = 0; i < Math.min(5, aliveList.length); i++) {
      const s = aliveList[i];
      const ry = lbY + (compact ? 36 : 42) + i * rowH;
      if (s.isPlayer) {
        ctx.fillStyle = 'rgba(86, 194, 240, 0.15)';
        ctx.beginPath();
        ctx.roundRect(lbX + 5, ry - 12, lbW - 10, 16, 5);
        ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#fbbf24' : s.isPlayer ? '#56c2f0' : '#e2e8f0';
      ctx.font = `${s.isPlayer ? '700' : '500'} 12px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${i + 1}. ${s.name}`, lbX + 10, ry);
      ctx.textAlign = 'right';
      ctx.font = `600 12px ${mono}`;
      ctx.fillText(String(Math.floor(s.mass)), lbX + lbW - 10, ry);
      ctx.textAlign = 'left';
    }

    // Minimap: bottom-right with a mouse, under the stats card when thumbs need the bottom
    const mapR = compact ? 38 : 54;
    const atTop = compact || touchUI;
    const mapCx = atTop ? pad + mapR : W - mapR - 16;
    const mapCy = atTop ? pad + cardH + 8 + mapR : H - mapR - 16;

    ctx.fillStyle = 'rgba(11, 15, 23, 0.84)';
    ctx.beginPath();
    ctx.arc(mapCx, mapCy, mapR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crosshairs on minimap
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mapCx - mapR + 6, mapCy);
    ctx.lineTo(mapCx + mapR - 6, mapCy);
    ctx.moveTo(mapCx, mapCy - mapR + 6);
    ctx.lineTo(mapCx, mapCy + mapR - 6);
    ctx.stroke();

    const scale = (mapR - 6) / WORLD_R;
    // Rich orb hotspots on minimap
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    for (let i = 0; i < orbs.length; i += 4) {
      const o = orbs[i];
      if (!o.rich) continue;
      ctx.fillRect(mapCx + o.x * scale - 0.8, mapCy + o.y * scale - 0.8, 1.6, 1.6);
    }

    // AI & Player dots on minimap
    const leaderId = aliveList[0]?.id;
    for (let i = 0; i < aliveList.length; i++) {
      const s = aliveList[i];
      const mx = mapCx + s.x * scale;
      const my = mapCy + s.y * scale;
      if (s.isPlayer) continue;
      ctx.fillStyle = s.id === leaderId ? '#fbbf24' : 'rgba(248, 113, 113, 0.78)';
      ctx.beginPath();
      ctx.arc(mx, my, s.id === leaderId ? 3.0 : 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (player && player.alive) {
      const px = mapCx + player.x * scale;
      const py = mapCy + player.y * scale;
      ctx.fillStyle = '#56c2f0';
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(86, 194, 240, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, 6.8 + Math.sin(time * 6) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function draw() {
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, W, H);

    const halfW = (W * 0.5) / cam.zoom;
    const halfH = (H * 0.5) / cam.zoom;
    const viewLeft = cam.x - halfW;
    const viewRight = cam.x + halfW;
    const viewTop = cam.y - halfH;
    const viewBottom = cam.y + halfH;

    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // Arena floor tint inside circular wall
    ctx.fillStyle = '#0b111c';
    ctx.beginPath();
    ctx.arc(0, 0, WORLD_R, 0, Math.PI * 2);
    ctx.fill();

    drawFloor(viewLeft, viewTop, viewRight, viewBottom);

    // Glowing Circular Boundary Wall
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.24)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(0, 0, WORLD_R + 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, WORLD_R, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing Mass Orbs (frustum culled)
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (o.x + 24 < viewLeft || o.x - 24 > viewRight || o.y + 24 < viewTop || o.y - 24 > viewBottom) {
        continue;
      }
      const pulse = 1 + Math.sin(time * 4.5 + o.phase) * 0.16;
      const rad = o.r * pulse;

      ctx.globalAlpha = o.rich ? 0.34 : 0.22;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(o.x, o.y, rad * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      if (o.rich) {
        drawSphere(o.x, o.y, rad, o.color);
      } else {
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.arc(o.x, o.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(o.x - rad * 0.28, o.y - rad * 0.28, rad * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw snakes sorted so player head stays crisp on top when overlapping orbs
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (s.alive && !s.isPlayer) {
        drawSnake(s, viewLeft, viewTop, viewRight, viewBottom);
      }
    }
    if (player && player.alive) {
      drawSnake(player, viewLeft, viewTop, viewRight, viewBottom);
    }

    // Burst particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // World popups
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(Math.max(14, 12 / cam.zoom))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    for (let i = 0; i < popups.length; i++) {
      const p = popups[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.restore();

    drawHUD();
    drawControls();
    if (bannerT > 0 && !gameOver) {
      ctx.globalAlpha = Math.min(1, bannerT);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef0f5';
      ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`STUFE ${level}`, W / 2, H * 0.3);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
    if (!started) drawReady();
    if (gameOver) drawDeath();
  }

  function cssScale() {
    return canvas.clientWidth / W || 1;
  }

  function boostButton() {
    const r = Math.max(38, 30 / cssScale());
    return { x: W - r - 16, y: H - r - 22, r };
  }

  function drawControls() {
    if (!touchUI || gameOver) return;
    const b = boostButton();
    const active = boostPointer !== null;
    const usable = Boolean(player?.alive) && player.mass > 18;
    drawKey(ctx, b, 'BOOST', { active, enabled: usable, size: 12 });

    if (stick.id !== null) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(stick.ox, stick.oy, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(stick.x, stick.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function fitText(text, x, y, size, weight, maxW) {
    let px = size;
    ctx.font = `${weight} ${px}px system-ui, -apple-system, sans-serif`;
    while (px > 11 && ctx.measureText(text).width > maxW) {
      px -= 1;
      ctx.font = `${weight} ${px}px system-ui, -apple-system, sans-serif`;
    }
    ctx.fillText(text, x, y);
  }

  function card(x, y, w, h) {
    ctx.fillStyle = 'rgba(24, 25, 28, 0.96)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawReady() {
    const w = Math.min(380, W - 24);
    const x = (W - w) / 2;
    const y = Math.min(H - 190, H * 0.62);
    card(x, y, w, 74);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef0f5';
    fitText('Bereit?', W / 2, y + 30, 20, 600, w - 24);
    ctx.fillStyle = '#a1a6b0';
    fitText(
      touchUI ? 'Ziehen zum Lenken · BOOST halten' : 'Klick oder Pfeiltaste startet · Leertaste Boost',
      W / 2, y + 56, 13, 400, w - 24
    );
    ctx.textAlign = 'left';
  }

  function drawDeath() {
    if (!result) return;
    ctx.fillStyle = 'rgba(10, 11, 14, 0.66)';
    ctx.fillRect(0, 0, W, H);
    const w = Math.min(340, W - 28);
    const h = Math.min(230, H - 12);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    card(x, y, w, h);
    const mid = W / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef0f5';
    fitText(result.by ? `Erwischt von ${result.by}` : 'Gegen den Rand gefahren', mid, y + 34, 19, 600, w - 24);
    ctx.fillStyle = '#56c2f0';
    ctx.font = '700 40px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(result.mass.toLocaleString('de-DE'), mid, y + 82);
    ctx.fillStyle = '#a1a6b0';
    fitText(result.record ? 'Endlänge · neuer Rekord' : 'Endlänge', mid, y + 102, 12, 500, w - 24);
    const best = Math.max(peakMass, Number(getBest?.() || 0));
    ctx.fillStyle = '#cbd5e1';
    const time_ = `${Math.floor(result.seconds / 60)}:${String(result.seconds % 60).padStart(2, '0')}`;
    fitText(`Rang #${result.rank} · Stufe ${level} · ${kills} ${kills === 1 ? 'Kill' : 'Kills'} · ${time_} min`, mid, y + 128, 13, 500, w - 20);
    fitText(`Maximum ${peakMass.toLocaleString('de-DE')} · Rekord ${best.toLocaleString('de-DE')}`, mid, y + 148, 13, 500, w - 20);

    ctx.globalAlpha = deadTimer < RETRY_LOCK ? 0.45 : 1;
    ctx.fillStyle = '#56c2f0';
    ctx.beginPath();
    ctx.roundRect(x + 20, y + h - 66, w - 40, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#06231f';
    fitText(touchUI ? 'Nochmal' : 'Nochmal (Leertaste)', mid, y + h - 38, 15, 700, w - 60);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    if (!lastTime) lastTime = now;
    const passed = (now - lastTime) / 1000;
    let rest = Math.min(0.1, passed);
    lastTime = now;
    if (isGuest) guestUpdate(Math.min(0.5, passed));
    // Sub-step long frames so 30, 60 and 120 Hz play the same. An online host is driven by the ticker.
    else if (!online) advance(rest);
    draw();
  }

  function advance(rest) {
    while (!paused && rest > 1e-4) {
      const step = Math.min(MAX_STEP, rest);
      update(step);
      rest -= step;
    }
  }

  /* ---------- online ---------- */

  const round2 = (v) => Math.round(v * 100) / 100;
  const round1 = (v) => Math.round(v * 10) / 10;
  const palette = [...new Set([...ORB_COLORS, ...SKINS.flatMap((k) => [...k.cols, k.glow])])];

  function followLeader(dt) {
    let leader = null;
    for (const o of snakes) if (o.alive && (!leader || o.mass > leader.mass)) leader = o;
    if (!leader) return;
    const lerp = 1 - Math.exp(-2.5 * dt);
    cam.x += (leader.x - cam.x) * lerp;
    cam.y += (leader.y - cam.y) * lerp;
    cam.zoom += (0.7 * viewScale - cam.zoom) * lerp;
  }

  // Host: input of one guest, applied like the local keys and pointer.
  function steerRemote(s, dt) {
    const input = s.remote.input;
    if (input.k) s.targetAngle = normAngle(s.angle + input.k * 1.4);
    else if (s.prevK) s.targetAngle = s.angle;
    else if (input.a !== null) s.targetAngle = input.a;
    s.prevK = input.k;
    s.boosting = input.b;
    if (s.shield > 0) {
      s.shield -= dt;
      if (s.shield <= 0 && snakes.some((o) => o !== s && o.alive && headHitsBody(s, o))) s.shield = 0.2;
    }
  }

  function onJoin(_, from) {
    const info = net.players().find((p) => p.id === from);
    if (!info || info.isHost) return;
    const old = humans.get(from);
    if (old && (old.alive || worldT - old.diedAt < 0.3)) return;
    const order = net.players().findIndex((p) => p.id === from);
    const snake = createSnake({ ...safePoint(), mass: 35, name: info.name, skin: SKINS[order % SKINS.length] });
    snake.remote = { pid: from, input: { a: null, k: 0, b: false } };
    snake.pid = from;
    snake.shield = SPAWN_SHIELD;
    snake.kills = 0;
    snake.born = worldT;
    faceCentre(snake);
    humans.set(from, snake);
    snakes.push(snake);
  }

  // Never trust a guest: only finite, bounded values get into the simulation.
  function onInput(data, from) {
    const input = humans.get(from)?.remote?.input;
    if (!input || !data) return;
    input.k = data.k === 1 || data.k === -1 ? data.k : 0;
    input.a = Number.isFinite(data.a) && Math.abs(data.a) <= 7 ? normAngle(data.a) : null;
    input.b = data.b === 1;
  }

  function onSync(_, from) {
    if (net.players().some((p) => p.id === from)) pendingSync.add(from);
  }

  // Disconnected guests are steered by a bot; guests who left stay a bot until it dies.
  function onRoster(list) {
    for (const [pid, snake] of humans) {
      const info = list.find((p) => p.id === pid);
      if (info) {
        snake.away = !info.connected;
        if (snake.away) snake.boosting = false;
      } else {
        snake.remote = null;
        snake.orphan = true;
        humans.delete(pid);
      }
    }
  }

  const snakeState = (o) => [
    o.id,
    round1(o.x),
    round1(o.y),
    round2(o.angle),
    round1(o.mass),
    (o.boosting ? 1 : 0) | (shieldOf(o) > 0 ? 2 : 0),
    o.kills || 0,
  ];
  const snakeMeta = (o) => [o.id, o.netName || o.name, SKINS.indexOf(o.skin), o.pid || 0];
  const orbState = (o) => [
    o.nid,
    round1(o.x),
    round1(o.y),
    palette.indexOf(o.color),
    round1(o.r),
    o.rich ? 1 : 0,
    Math.round(o.vx),
    Math.round(o.vy),
  ];

  function sendSnapshot() {
    const connected = net.players().filter((p) => !p.isHost && p.connected);
    if (!connected.length) {
      pendingSync.clear();
      return;
    }
    // Orbs and names travel as differences to what was sent before.
    seq++;
    const added = [];
    const removed = [];
    for (const o of orbs) {
      if (!o.nid || !netOrbs.has(o.nid)) {
        o.nid = o.nid || ++orbSeq;
        netOrbs.set(o.nid, o);
        added.push(orbState(o));
      }
      o.mark = seq;
    }
    for (const [id, o] of netOrbs) {
      if (o.mark !== seq) {
        netOrbs.delete(id);
        removed.push(id);
      }
    }
    const alive = snakes.filter((o) => o.alive);
    const fresh = [];
    for (const o of alive) {
      if (!netSnakes.has(o.id)) {
        netSnakes.add(o.id);
        fresh.push(snakeMeta(o));
      }
    }
    const base = { q: seq, e: epoch, t: round2(worldT), lv: level, s: alive.map(snakeState) };
    net.send('ar:s', { ...base, n: fresh, oa: added, or: removed });

    if (!pendingSync.size) return;
    const full = {
      ...base,
      n: alive.map(snakeMeta),
      // Body shape: every third segment is enough to rebuild the spine.
      sp: alive.map((o) => {
        const flat = [];
        for (let k = 0; k < o.segments.length; k += 3) flat.push(Math.round(o.segments[k].x), Math.round(o.segments[k].y));
        return flat;
      }),
      oa: Array.from(netOrbs.values(), orbState),
    };
    for (const pid of pendingSync) net.send('ar:full', full, pid);
    pendingSync.clear();
  }

  function startHost() {
    offs.push(net.on('ar:join', onJoin), net.on('ar:in', onInput), net.on('ar:sync', onSync), net.onPlayers(onRoster));
    // Timers in a worker keep running when the host tab is in the background.
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16);'], { type: 'text/javascript' }));
    ticker = new Worker(url);
    URL.revokeObjectURL(url);
    let last = performance.now();
    let acc = 0;
    ticker.onmessage = () => {
      const now = performance.now();
      const passed = Math.min(0.25, (now - last) / 1000);
      last = now;
      advance(passed);
      acc += passed;
      if (acc >= SNAP_EVERY) {
        acc = Math.min(acc - SNAP_EVERY, SNAP_EVERY);
        sendSnapshot();
      }
    };
  }

  /* guest */

  function resync() {
    synced = false;
    buffer = [];
    net.send('ar:sync', 1, hostId());
    syncWait = 1;
  }

  const hostId = () => net.players().find((p) => p.isHost)?.id;

  function requestJoin() {
    joinWait = 1.5;
    net.send('ar:join', 1, hostId());
  }

  function guestSnake([id, name, skin, pid]) {
    meta.set(id, { name, skin: SKINS[skin] || SKINS[1], pid });
  }

  function guestOrb([nid, x, y, color, r, rich, vx, vy]) {
    netOrbs.set(nid, { x, y, vx, vy, r, rich: rich === 1, color: palette[color] || palette[0], phase: nid % 6 });
  }

  function makeGuestSnake(state, spine) {
    const [id, x, y, angle, mass] = state;
    const info = meta.get(id) || { name: '?', skin: SKINS[1], pid: 0 };
    const mine = info.pid === net.selfId;
    const size = snakeMetrics(mass);
    let path = buildInitialSpine(x, y, angle, size.count, size.spacing);
    if (spine && spine.length >= 4) {
      path = [];
      for (let k = 0; k < spine.length; k += 2) path.push({ x: spine[k], y: spine[k + 1] });
    }
    const snake = {
      id, x, y, angle, mass, path, targetAngle: angle, segments: [], alive: true, boosting: false,
      isPlayer: mine, name: mine ? 'DU' : info.name, skin: info.skin, radius: size.r, spacing: size.spacing,
    };
    sampleSegments(snake);
    return snake;
  }

  function onFull(data, from) {
    if (from !== hostId() || !data) return;
    meta.clear();
    netOrbs.clear();
    data.n.forEach(guestSnake);
    data.oa.forEach(guestOrb);
    const newRound = epoch !== 0 && data.e !== epoch;
    epoch = data.e;
    seq = data.q;
    level = data.lv;
    snakes = data.s.map((state, i) => makeGuestSnake(state, data.sp[i]));
    orbs = Array.from(netOrbs.values());
    buffer = [data];
    renderT = data.t;
    synced = true;
    if (newRound) {
      started = false;
      gameOver = false;
      result = null;
      kills = 0;
      peakMass = 35;
    }
  }

  function onSnapshot(data, from) {
    if (from !== hostId() || !synced || !data) return;
    if (data.e === epoch && data.q <= seq) return;
    if (data.e !== epoch || data.q !== seq + 1) {
      resync();
      return;
    }
    seq = data.q;
    buffer.push(data);
  }

  function onDead(data, from) {
    if (from !== hostId() || !data || gameOver) return;
    guestDied(data);
  }

  function guestDied(data) {
    result = {
      mass: Math.floor(Number(data.mass) || 0),
      rank: Math.floor(Number(data.rank) || 1),
      by: data.by ? String(data.by).slice(0, 24) : null,
      seconds: Math.floor(Number(data.seconds) || 0),
      record: peakMass > bestAtStart && bestAtStart > 0,
    };
    kills = Math.floor(Number(data.kills) || 0);
    gameOver = true;
    deadTimer = 0;
    joinWait = 0;
    clearInput();
    sound.gameover?.();
  }

  // Takes the changes of a snapshot over once the render clock has reached it.
  function applySnapshot(data) {
    data.n.forEach(guestSnake);
    data.oa.forEach(guestOrb);
    for (const id of data.or) netOrbs.delete(id);
    level = data.lv;
    const present = new Set(data.s.map((st) => st[0]));
    for (const o of snakes) {
      if (!present.has(o.id)) burstParticles(o);
    }
    const known = new Map(snakes.map((o) => [o.id, o]));
    snakes = data.s.map((st) => known.get(st[0]) || makeGuestSnake(st));
    orbs = Array.from(netOrbs.values());
  }

  function guestUpdate(dt) {
    time += dt;
    if (gameOver) deadTimer += dt;
    if (bannerT > 0) bannerT -= dt;
    decayEffects(dt);
    if (!synced) {
      syncWait -= dt;
      if (syncWait <= 0) resync();
      return;
    }

    // The render clock trails the newest snapshot so there is always something to blend towards.
    const newest = buffer[buffer.length - 1];
    if (!newest) return;
    const goal = newest.t - INTERP_DELAY;
    renderT += dt;
    renderT += (goal - renderT) * (1 - Math.exp(-4 * dt));
    if (Math.abs(goal - renderT) > 0.6) renderT = goal;
    const before = level;
    while (buffer.length > 1 && (buffer[1].t <= renderT || buffer.length > 20)) {
      buffer.shift();
      applySnapshot(buffer[0]);
    }
    if (level > before) {
      bannerT = 2;
      sound.clearLine?.(level);
    }

    const from = buffer[0];
    const to = buffer[1] || from;
    const blend = to === from ? 0 : Math.max(0, Math.min(1, (renderT - from.t) / (to.t - from.t || 1)));
    const next = new Map(to.s.map((st) => [st[0], st]));
    const prev = new Map(from.s.map((st) => [st[0], st]));

    let mine = null;
    for (const o of snakes) {
      const a = prev.get(o.id);
      if (!a) continue;
      const b = next.get(o.id) || a;
      const x = a[1] + (b[1] - a[1]) * blend;
      const y = a[2] + (b[2] - a[2]) * blend;
      o.angle = normAngle(a[3] + normAngle(b[3] - a[3]) * blend);
      o.targetAngle = o.angle;
      o.mass = a[4] + (b[4] - a[4]) * blend;
      o.boosting = (a[5] & 1) === 1;
      o.shield = a[5] & 2 ? 2 : 0;
      o.kills = a[6];
      if (Math.hypot(x - o.x, y - o.y) > 220) {
        const size = snakeMetrics(o.mass);
        o.path = buildInitialSpine(x, y, o.angle, size.count, size.spacing);
      } else {
        extendPath(o, x, y);
      }
      o.x = x;
      o.y = y;
      sampleSegments(o);
      if (o.isPlayer) mine = o;
    }

    guestOrbs(dt);

    if (mine && !gameOver) {
      if (!player || player.id !== mine.id) {
        cam.x = mine.x;
        cam.y = mine.y;
        joinWait = 0;
        heardKills = mine.kills;
        heardMass = mine.mass;
      }
      player = mine;
      shield = mine.shield;
      started = true;
      missing = 0;
      if (mine.kills > heardKills) {
        popups.push({ x: mine.x, y: mine.y - 30, text: 'Gegner erledigt', color: '#fbbf24', life: 1.35, maxLife: 1.35 });
        sound.powerup?.();
      }
      heardKills = mine.kills;
      kills = mine.kills;
      if (mine.mass - heardMass > 2 && time - lastEatSound > 0.12) {
        lastEatSound = time;
        sound.score?.();
      }
      heardMass = mine.mass;
      const curMass = Math.floor(mine.mass);
      if (curMass > peakMass) peakMass = curMass;
      reportScore(curMass);
      const targetZoom = viewScale * Math.max(0.48, Math.min(1.0, 1.08 / (1 + Math.pow(mine.mass / 260, 0.38) * 0.42)));
      cam.x += (mine.x - cam.x) * (1 - Math.exp(-6.5 * dt));
      cam.y += (mine.y - cam.y) * (1 - Math.exp(-6.5 * dt));
      cam.zoom += (targetZoom - cam.zoom) * (1 - Math.exp(-3.2 * dt));
    } else {
      // Gone from the arena but the death message never came.
      if (player?.alive && !gameOver) {
        missing += dt;
        if (missing > 1.5) {
          guestDied({ mass: player.mass, rank: snakes.length + 1, by: null, kills });
          player = null;
        }
      }
      if (gameOver) player = null;
      else followLeader(dt);
    }

    if (joinWait > 0 && !mine) {
      joinWait -= dt;
      if (joinWait <= 0) requestJoin();
    }
    sendInput(dt);
  }

  function extendPath(snake, x, y) {
    const head = snake.path[1];
    if (head && Math.hypot(x - head.x, y - head.y) < 3) {
      snake.path[0].x = x;
      snake.path[0].y = y;
    } else {
      snake.path.unshift({ x, y });
    }
  }

  // Burst drift and mouth magnet are only cosmetic here: the host decides what gets eaten.
  function guestOrbs(dt) {
    for (const o of orbs) {
      if (o.vx || o.vy) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vx *= Math.exp(-4.5 * dt);
        o.vy *= Math.exp(-4.5 * dt);
        if (Math.abs(o.vx) + Math.abs(o.vy) < 1) o.vx = o.vy = 0;
      }
      for (const s of snakes) {
        const dx = s.x - o.x;
        const dy = s.y - o.y;
        const pullR = s.radius + 54;
        const dSq = dx * dx + dy * dy;
        if (dSq > pullR * pullR || dSq < s.radius * s.radius) continue;
        const d = Math.sqrt(dSq);
        const pull = (1 - d / pullR) * 420 * dt;
        o.x += (dx / d) * pull;
        o.y += (dy / d) * pull;
      }
    }
  }

  function sendInput(dt) {
    inputWait -= dt;
    if (inputWait > 0 || !player?.alive || gameOver) return;
    const k = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let a = null;
    if (!k && stick.id !== null) a = touchAngle;
    else if (!k && usePointerSteer) {
      const dx = pointerPos.x - W * 0.5;
      const dy = pointerPos.y - H * 0.5;
      if (dx * dx + dy * dy > 16) a = Math.atan2(dy, dx);
    }
    if (k) usePointerSteer = false;
    const msg = { k, a: a === null ? null : round2(a), b: keys.boost || mouseBoost || boostPointer !== null ? 1 : 0 };
    const text = `${msg.k},${msg.a},${msg.b}`;
    idle += 0.07 - inputWait;
    if (text === sentInput && idle < 0.6) {
      inputWait = 0.02;
      return;
    }
    sentInput = text;
    idle = 0;
    inputWait = 0.07;
    net.send('ar:in', msg, hostId());
  }

  function startGuest() {
    offs.push(net.on('ar:full', onFull), net.on('ar:s', onSnapshot), net.on('ar:dead', onDead));
    setupCanvas();
    bestAtStart = Number(getBest?.() || 0);
    player = null;
    cam.x = 0;
    cam.y = 0;
    cam.zoom = 0.7 * viewScale;
    resync();
  }

  function clearInput() {
    keys.left = false;
    keys.right = false;
    keys.boost = false;
    mouseBoost = false;
    boostPointer = null;
    stick.id = null;
    touchAngle = null;
  }

  // Instant retry: the input that asks for it also starts the new round.
  function retry() {
    if (deadTimer < RETRY_LOCK) return false;
    if (!online) {
      restart();
      begin();
      return true;
    }
    // Online only this player comes back; the arena carries on.
    gameOver = false;
    started = false;
    result = null;
    kills = 0;
    peakMass = 35;
    lastScore = -1;
    bestAtStart = Number(getBest?.() || 0);
    usePointerSteer = false;
    clearInput();
    begin();
    return true;
  }

  const onPointerMove = (e) => {
    if (paused) return;
    const p = pointerToCanvas(e, canvas, W, H);
    if (e.pointerType === 'mouse') {
      pointerPos = p;
      usePointerSteer = true;
      return;
    }
    if (e.pointerId !== stick.id) return;
    const dx = p.x - stick.ox;
    const dy = p.y - stick.oy;
    const d = Math.hypot(dx, dy);
    stick.x = p.x;
    stick.y = p.y;
    if (d > 44) {
      // The base follows the thumb so reversing stays quick.
      stick.ox = p.x - (dx / d) * 44;
      stick.oy = p.y - (dy / d) * 44;
    }
    if (d > 7) touchAngle = Math.atan2(dy, dx);
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    if (paused) return;
    const touch = e.pointerType !== 'mouse';
    if (touch) touchUI = true;
    let fresh = false;
    if (gameOver) {
      if (!retry()) return;
      fresh = true;
    } else if (!started) {
      begin();
      fresh = true;
    }
    const p = pointerToCanvas(e, canvas, W, H);
    if (!touch) {
      pointerPos = p;
      usePointerSteer = true;
      if (!fresh) mouseBoost = true;
      return;
    }
    usePointerSteer = false;
    const b = boostButton();
    if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 12) {
      boostPointer = e.pointerId;
    } else if (stick.id === null) {
      stick.id = e.pointerId;
      stick.ox = stick.x = p.x;
      stick.oy = stick.y = p.y;
      touchAngle = null;
    }
  };

  const onPointerUp = (e) => {
    if (e.pointerType === 'mouse') mouseBoost = false;
    if (e.pointerId === boostPointer) boostPointer = null;
    if (e.pointerId === stick.id) {
      stick.id = null;
      touchAngle = null;
    }
  };

  const onKeyDown = (e) => {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (gameOver) {
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        if (!e.repeat) retry();
      }
      return;
    }
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    else if (k === 'arrowright' || k === 'd') keys.right = true;
    else if (k === ' ' || k === 'arrowup' || k === 'w') keys.boost = true;
    else if (k === 'shift') {
      // Boost only: Shift is also the portal's modifier and must not start a round.
      keys.boost = true;
      return;
    } else if (!(k === 'enter' && !started)) return;
    e.preventDefault();
    begin();
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    else if (k === 'arrowright' || k === 'd') keys.right = false;
    else if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'shift') keys.boost = false;
  };

  const onContextMenu = (e) => e.preventDefault();

  function layoutSize() {
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const portrait = cw > 0 && isPortrait(container);
    if (!portrait && !(cw > 0 && isTouch() && ch < 460)) return { w: 860, h: 540, small: false };
    const k = portrait ? Math.min(600, Math.max(340, cw)) / cw : 1;
    return { w: Math.round(cw * k), h: Math.round(ch * k), small: true };
  }

  function removeCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.remove();
    canvas = null;
  }

  function setupCanvas() {
    const size = layoutSize();
    if (canvas && size.w === W && size.h === H) return;
    removeCanvas();
    W = size.w;
    H = size.h;
    compact = size.small;
    viewScale = compact ? Math.min(1, Math.max(0.68, Math.sqrt((W * H) / (860 * 540)))) : 1;
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
  }

  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInput);

  if (isGuest) startGuest();
  else {
    restart();
    if (online) startHost();
  }
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      // An online arena cannot be paused; only let go of the controls.
      paused = !online && Boolean(v);
      clearInput();
      lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      ticker?.terminate();
      offs.forEach((off) => off());
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInput);
      removeCanvas();
    },
  };
}
