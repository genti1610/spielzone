// Slither.io Arena — 3600x3600 hex arena, arc-length spine 3D snakes, 22 smart AI snakes, boost, magnetic orbs, leaderboard & minimap
import {
  createHiDPICanvas,
  pointerToCanvas,
  draw3DSphere,
  drawOverlayCard,
} from './engine.js';

export function mountSlitherArena(container, { onScore, getBest, sound }) {
  const W = 860;
  const H = 540;
  const WORLD_SIZE = 3600;
  const WORLD_R = WORLD_SIZE / 2; // 1800 circular boundary radius
  const AI_COUNT = 22;
  const AMBIENT_ORBS = 430;

  const { canvas, ctx } = createHiDPICanvas(container, W, H);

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
  let pointerPos = { x: W * 0.5 + 100, y: H * 0.5 };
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
    snakes = [];
    orbs = [];
    particles = [];
    popups = [];
    nextId = 1;
    kills = 0;
    peakMass = 35;
    gameOver = false;

    player = createSnake({
      x: 0,
      y: 0,
      mass: 35,
      name: 'DU',
      skin: SKINS[0],
      isPlayer: true,
    });
    snakes.push(player);

    for (let i = 0; i < AI_COUNT; i++) {
      const pt = randomArenaPoint(280, true);
      const startMass =
        i < 3
          ? 150 + Math.random() * 210
          : i < 9
          ? 65 + Math.random() * 85
          : 26 + Math.random() * 42;
      snakes.push(
        createSnake({
          x: pt.x,
          y: pt.y,
          mass: startMass,
          name: AI_NAMES[i % AI_NAMES.length],
          skin: SKINS[(i + 1) % SKINS.length],
          isPlayer: false,
        })
      );
    }

    for (let i = 0; i < AMBIENT_ORBS; i++) {
      spawnAmbientOrb(i < 70);
    }

    cam.x = player.x;
    cam.y = player.y;
    cam.zoom = 0.96;
    onScore(Math.floor(player.mass));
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
    snake.aiDecisionTimer -= dt;
    if (snake.aiBoostTimer > 0) snake.aiBoostTimer -= dt;

    const lookDist = 145 + snake.radius * 2.6;
    const dCenter = whiskerDanger(snake, snake.angle, lookDist);
    const dLeft = whiskerDanger(snake, snake.angle - 0.62, lookDist * 0.85);
    const dRight = whiskerDanger(snake, snake.angle + 0.62, lookDist * 0.85);

    if (dCenter > 0 || dLeft > 0 || dRight > 0) {
      if (dLeft < dRight) {
        snake.targetAngle = snake.angle - 1.35;
      } else if (dRight < dLeft) {
        snake.targetAngle = snake.angle + 1.35;
      } else {
        // Turn inward toward arena center if cornered
        snake.targetAngle = Math.atan2(-snake.y, -snake.x);
      }
      snake.boosting = false;
      return;
    }

    if (snake.aiDecisionTimer <= 0) {
      snake.aiDecisionTimer = 0.16 + Math.random() * 0.16;
      snake.aiWanderOffset = (Math.random() - 0.5) * 0.35;

      // Scan for richest nearby food cluster
      let bestScore = -1;
      let bestAng = snake.angle + snake.aiWanderOffset;
      let richFound = false;

      for (let i = 0; i < orbs.length; i += 2) {
        const o = orbs[i];
        const dx = o.x - snake.x;
        const dy = o.y - snake.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > 440 * 440) continue;
        const d = Math.sqrt(dSq) + 28;
        const weight = (o.rich ? o.val * 3.4 : o.val) / d;
        if (weight > bestScore) {
          bestScore = weight;
          bestAng = Math.atan2(dy, dx);
          if (o.rich && d < 260) richFound = true;
        }
      }

      // Check for tactical cutoff boost opportunity against nearby rival head
      let cutoffBoost = false;
      if (snake.mass > 48) {
        for (let i = 0; i < snakes.length; i++) {
          const rival = snakes[i];
          if (!rival.alive || rival.id === snake.id) continue;
          const dist = Math.hypot(rival.x - snake.x, rival.y - snake.y);
          if (dist < 220 && dist > 65) {
            // Boost across rival's projected nose
            const aheadX = rival.x + Math.cos(rival.angle) * 95;
            const aheadY = rival.y + Math.sin(rival.angle) * 95;
            bestAng = Math.atan2(aheadY - snake.y, aheadX - snake.x);
            cutoffBoost = Math.random() < 0.45;
            break;
          }
        }
      }

      // Gently pull back if drifting too close to arena perimeter
      if (Math.hypot(snake.x, snake.y) > WORLD_R - 260) {
        bestAng = Math.atan2(-snake.y, -snake.x) + snake.aiWanderOffset;
      }

      snake.targetAngle = bestAng;
      if ((richFound || cutoffBoost) && snake.mass > 38) {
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
      snake.path.unshift({ x: snake.x, y: snake.y });
    }

    sampleSegments(snake);
  }

  function killSnake(victim, killer) {
    if (!victim.alive) return;
    victim.alive = false;
    burstSnakeIntoOrbs(victim);

    if (victim.isPlayer) {
      gameOver = true;
      sound.gameover?.();
      return;
    }

    victim.respawnTimer = 2.0 + Math.random() * 2.2;
    if (killer && killer.isPlayer) {
      kills++;
      popups.push({
        x: victim.x,
        y: victim.y - 12,
        text: `TAKEDOWN! (${victim.name})`,
        color: '#fbbf24',
        life: 1.35,
        maxLife: 1.35,
      });
      sound.powerup?.();
    }
  }

  function update(dt) {
    time += dt;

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

    if (paused) return;

    // Player steering & boost controls
    if (player && player.alive) {
      if (keys.left || keys.right) {
        usePointerSteer = false;
        const steerDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        player.targetAngle = normAngle(player.angle + steerDir * 1.4);
      } else if (usePointerSteer) {
        const dx = pointerPos.x - W * 0.5;
        const dy = pointerPos.y - H * 0.5;
        if (dx * dx + dy * dy > 16) {
          player.targetAngle = Math.atan2(dy, dx);
        }
      }
      player.boosting = keys.boost || mouseBoost;
    }

    // Update all snakes & AI respawn
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) {
        if (!s.isPlayer) {
          s.respawnTimer -= dt;
          if (s.respawnTimer <= 0) {
            const pt = randomArenaPoint(280, true);
            const newMass = Math.random() < 0.25 ? 85 + Math.random() * 90 : 28 + Math.random() * 36;
            const replacement = createSnake({
              x: pt.x,
              y: pt.y,
              mass: newMass,
              name: AI_NAMES[Math.floor(Math.random() * AI_NAMES.length)],
              skin: SKINS[1 + Math.floor(Math.random() * (SKINS.length - 1))],
              isPlayer: false,
            });
            snakes[i] = replacement;
          }
        }
        continue;
      }

      if (!s.isPlayer) updateAI(s, dt);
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

    // Collision: arena boundary wall & head-to-other-body
    for (let i = 0; i < snakes.length; i++) {
      const a = snakes[i];
      if (!a.alive) continue;

      if (Math.hypot(a.x, a.y) + a.radius * 0.7 > WORLD_R) {
        killSnake(a, null);
        continue;
      }

      for (let j = 0; j < snakes.length; j++) {
        if (i === j) continue;
        const b = snakes[j];
        if (!b.alive) continue;

        // Coarse distance check
        const maxReach = b.segments.length * b.spacing + a.radius + b.radius + 30;
        if (Math.hypot(a.x - b.x, a.y - b.y) > maxReach) continue;

        const hitR = a.radius * 0.68 + b.radius * 0.78;
        const hitRSq = hitR * hitR;
        const segs = b.segments;
        for (let k = 0; k < segs.length; k++) {
          const seg = segs[k];
          const dx = a.x - seg.x;
          const dy = a.y - seg.y;
          if (dx * dx + dy * dy < hitRSq) {
            // Head-on tiebreaker: larger mass survives
            if (k === 0 && a.mass > b.mass * 1.12) continue;
            killSnake(a, b);
            break;
          }
        }
        if (!a.alive) break;
      }
    }

    // Update score & smooth camera zoom
    if (player && player.alive) {
      const curMass = Math.floor(player.mass);
      if (curMass > peakMass) peakMass = curMass;
      onScore(curMass);

      const targetZoom = Math.max(0.48, Math.min(1.0, 1.08 / (1 + Math.pow(player.mass / 260, 0.38) * 0.42)));
      const lerp = 1 - Math.exp(-6.5 * dt);
      cam.x += (player.x - cam.x) * lerp;
      cam.y += (player.y - cam.y) * lerp;
      cam.zoom += (targetZoom - cam.zoom) * (1 - Math.exp(-3.2 * dt));
    }
  }

  function drawHexBackground(viewLeft, viewTop, viewRight, viewBottom) {
    // Subtle dark hex pattern over visible viewport only
    const size = 44;
    const dx = size * 1.5;
    const dy = size * Math.sqrt(3);

    const colStart = Math.floor(viewLeft / dx) - 1;
    const colEnd = Math.ceil(viewRight / dx) + 1;
    const rowStart = Math.floor(viewTop / dy) - 1;
    const rowEnd = Math.ceil(viewBottom / dy) + 1;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();

    for (let col = colStart; col <= colEnd; col++) {
      const cx = col * dx;
      const yOffset = (col & 1) !== 0 ? dy * 0.5 : 0;
      for (let row = rowStart; row <= rowEnd; row++) {
        const cy = row * dy + yOffset;
        if (cx * cx + cy * cy > (WORLD_R + 120) * (WORLD_R + 120)) continue;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const vx = cx + Math.cos(a) * (size * 0.94);
          const vy = cy + Math.sin(a) * (size * 0.94);
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();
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
      draw3DSphere(ctx, s.x, s.y, segR, col, 3.2);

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

    // Name tag
    ctx.textAlign = 'center';
    ctx.font = `${snake.isPlayer ? '700' : '600'} 12px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillText(snake.name, head.x + 1, head.y - r - 9);
    ctx.fillStyle = snake.isPlayer ? '#5eead4' : 'rgba(241, 245, 249, 0.88)';
    ctx.fillText(snake.name, head.x, head.y - r - 10);
    ctx.textAlign = 'left';
  }

  function drawHUD() {
    const aliveList = snakes
      .filter((s) => s.alive)
      .sort((a, b) => b.mass - a.mass);
    const playerRank = player && player.alive ? aliveList.findIndex((s) => s.isPlayer) + 1 : 0;

    // Top-left Mass & Stats card
    ctx.fillStyle = 'rgba(13, 18, 26, 0.82)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 186, 62, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const curMass = player ? Math.floor(player.mass) : 0;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`MASSE · RANG ${playerRank > 0 ? `#${playerRank}/${aliveList.length}` : '—'}`, 26, 33);
    ctx.fillStyle = '#5eead4';
    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(curMass.toLocaleString('de-DE'), 26, 60);

    if (kills > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${kills} KILLS`, 188, 60);
      ctx.textAlign = 'left';
    }

    // Top-right Live Top-5 Leaderboard
    const lbW = 192;
    const lbH = 144;
    const lbX = W - lbW - 14;
    const lbY = 14;

    ctx.fillStyle = 'rgba(13, 18, 26, 0.82)';
    ctx.beginPath();
    ctx.roundRect(lbX, lbY, lbW, lbH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('TOP 5 LEADERBOARD', lbX + 12, lbY + 21);

    for (let i = 0; i < Math.min(5, aliveList.length); i++) {
      const s = aliveList[i];
      const ry = lbY + 42 + i * 21;
      if (s.isPlayer) {
        ctx.fillStyle = 'rgba(94, 234, 212, 0.15)';
        ctx.beginPath();
        ctx.roundRect(lbX + 6, ry - 13, lbW - 12, 18, 5);
        ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#fbbf24' : s.isPlayer ? '#5eead4' : '#e2e8f0';
      ctx.font = `${s.isPlayer ? '700' : '500'} 12px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${i + 1}. ${s.name}`, lbX + 12, ry);

      ctx.textAlign = 'right';
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(String(Math.floor(s.mass)), lbX + lbW - 12, ry);
      ctx.textAlign = 'left';
    }

    // Bottom-right Circular Minimap
    const mapR = 54;
    const mapCx = W - mapR - 16;
    const mapCy = H - mapR - 16;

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
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)';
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

    drawHexBackground(viewLeft, viewTop, viewRight, viewBottom);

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
        draw3DSphere(ctx, o.x, o.y, rad, o.color, 1.5);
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
    ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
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

    if (gameOver) {
      const best = Math.max(peakMass, Number(getBest?.() || 0));
      drawOverlayCard(ctx, W, H, {
        title: 'ZERPLATZT!',
        subtitle: `Peak Masse ${peakMass.toLocaleString('de-DE')} · Kills ${kills} · Best ${best.toLocaleString('de-DE')}`,
        hint: 'Klick, Leertaste oder Enter für Neustart',
        accent: '#5eead4',
      });
    }
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onPointerMove = (e) => {
    pointerPos = pointerToCanvas(e, canvas, W, H);
    usePointerSteer = true;
  };

  const onPointerDown = (e) => {
    if (gameOver) {
      restart();
      return;
    }
    pointerPos = pointerToCanvas(e, canvas, W, H);
    usePointerSteer = true;
    mouseBoost = true;
  };

  const onPointerUp = () => {
    mouseBoost = false;
  };

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (gameOver && (k === ' ' || k === 'enter')) {
      e.preventDefault();
      restart();
      return;
    }
    if (k === 'arrowleft' || k === 'a') {
      e.preventDefault();
      keys.left = true;
    } else if (k === 'arrowright' || k === 'd') {
      e.preventDefault();
      keys.right = true;
    } else if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'shift') {
      e.preventDefault();
      keys.boost = true;
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    else if (k === 'arrowright' || k === 'd') keys.right = false;
    else if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'shift') keys.boost = false;
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (!paused) lastTime = 0;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.remove();
    },
  };
}
