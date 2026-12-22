// Zellkampf: 4000er lab grid, split (up to 16) and merge, mass eject, viruses, bot personalities, rising difficulty.
import { createHiDPICanvas, pointerToCanvas, draw3DSphere, isPortrait, isTouch, drawKey } from './engine.js';

export function mountZellkampf(container, { onScore, getBest, sound, net }) {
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
  const WORLD_SIZE = 4000;
  const HALF = WORLD_SIZE / 2; // -2000..+2000
  const MAX_CELLS_PER_OWNER = 16;
  const AI_COUNT = 26;
  const PELLET_TARGET = 540;
  const VIRUS_COUNT = 18;
  const MAX_STEP = 1 / 60 + 0.001;
  const SPAWN_SHIELD = 3;
  const RETRY_LOCK = 0.5;
  const EJECT_INTERVAL = 0.12;
  const SNAP_EVERY = 1 / 12;
  const INTERP_DELAY = 0.14;

  // hunt: appetite for other cells, flee: how early it runs, split: willingness to lunge
  const PERSONAS = {
    sammler: { hunt: 0.35, flee: 1.0, split: 0.2 },
    jaeger: { hunt: 1.0, flee: 0.75, split: 1.0 },
    scheu: { hunt: 0.2, flee: 1.5, split: 0 },
  };

  const CELL_PALETTE = [
    '#5eead4', '#38bdf8', '#fb7185', '#fbbf24', '#a78bfa',
    '#4ade80', '#fb923c', '#f472b6', '#2dd4bf', '#60a5fa',
    '#e879f9', '#facc15', '#34d399', '#f87171',
  ];

  const AI_NAMES = [
    'Mitosis', 'CytoKing', 'BioHazard', 'Nucleus', 'AmoebaPro', 'Phage_7',
    'Plasma', 'Osmosis', 'Ribosome', 'Zygote', 'Vacuole', 'Protozoa',
    'Helix', 'Enzyme', 'Macrophage', 'Spore', 'Membrane', 'Karyon',
    'Organelle', 'Catalyst', 'Genome', 'Synapse', 'Vector', 'ApexCell',
    'MicrobeX', 'Cytosol',
  ];

  let owners = [];
  let playerOwner = null;
  let cells = [];
  let pellets = [];
  let ejected = [];
  let viruses = [];
  let particles = [];
  let cam = { x: 0, y: 0, zoom: 0.92 };
  let pointerCanvas = { x: 430, y: 270 };
  let steerMode = 'none'; // last used steering: 'mouse' | 'touch' | 'keys'
  let keyDir = { x: 0, y: 0 };
  let touchDir = { x: 0, y: 0 };
  let aimDir = { x: 1, y: 0 };
  let keys = { up: false, down: false, left: false, right: false };
  let peakMass = 32;
  let cellsEaten = 0;
  let paused = false;
  let gameOver = false;
  let time = 0;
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
  let lastMass = 32;
  let lastRank = 0;
  let eatenBy = '';
  let result = null;
  let ejectTimer = 0;
  let ejectKey = false;
  let ejectPointer = null;
  let splitPointer = null;
  // online state (host and guest)
  const offs = [];
  const humans = new Map(); // host: player id -> owner
  let humanIds = new Set();
  const pendingSync = new Set();
  const netPellets = new Map(); // host: pellets already sent; guest: pellets known
  const netOwners = new Set();
  const meta = new Map(); // guest: owner id -> owner
  let ticker = null;
  let worldT = 0;
  let epoch = 0;
  let seq = 0;
  let netId = 0;
  let synced = false;
  let buffer = [];
  let renderT = 0;
  let syncWait = 0;
  let joinWait = 0;
  let inputWait = 0;
  let idle = 0;
  let sentInput = '';
  let playing = false; // guest: own cells are on screen
  let missing = 0;
  let heardMass = 0;
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };

  function massToR(mass) {
    return 4.35 * Math.sqrt(Math.max(4, mass));
  }

  function cellSpeed(mass) {
    return 262 * Math.pow(Math.max(10, mass), -0.215);
  }

  function clampWorld(v, pad = 0) {
    return Math.max(-HALF + pad, Math.min(HALF - pad, v));
  }

  function randomWorldPos(margin = 140, avoidPlayer = false) {
    for (let tries = 0; tries < 35; tries++) {
      const x = (Math.random() * 2 - 1) * (HALF - margin);
      const y = (Math.random() * 2 - 1) * (HALF - margin);
      if (!avoidPlayer || !playerOwner) return { x, y };
      if (Math.hypot(x - cam.x, y - cam.y) > 480) return { x, y };
    }
    return {
      x: (Math.random() * 2 - 1) * (HALF - margin),
      y: (Math.random() * 2 - 1) * (HALF - margin),
    };
  }

  function spawnCell(ownerId, x, y, mass, boostVx = 0, boostVy = 0, mergeTimer = 0) {
    const c = {
      id: nextId++,
      ownerId,
      x: clampWorld(x, 18),
      y: clampWorld(y, 18),
      vx: 0,
      vy: 0,
      boostVx,
      boostVy,
      mass,
      r: massToR(mass),
      mergeTimer,
      splitGrace: boostVx !== 0 || boostVy !== 0 ? 0.24 : 0,
      phase: Math.random() * Math.PI * 2,
    };
    cells.push(c);
    return c;
  }

  function spawnPellet() {
    pellets.push({
      x: (Math.random() * 2 - 1) * (HALF - 24),
      y: (Math.random() * 2 - 1) * (HALF - 24),
      mass: Math.random() < 0.16 ? 2.2 : 1.15,
      r: Math.random() < 0.16 ? 5.6 : 4.2,
      color: CELL_PALETTE[Math.floor(Math.random() * CELL_PALETTE.length)],
    });
  }

  function spawnVirus(x, y, vx = 0, vy = 0) {
    viruses.push({
      id: nextId++,
      x: clampWorld(x, 60),
      y: clampWorld(y, 60),
      vx,
      vy,
      mass: 100,
      r: massToR(100),
      feedCount: 0,
      rot: Math.random() * Math.PI * 2,
    });
  }

  function spawnBurstParticles(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = 65 + Math.random() * 170;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75,
      });
    }
  }

  function getOwnerCells(ownerId) {
    const out = [];
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].ownerId === ownerId) out.push(cells[i]);
    }
    return out;
  }

  function getOwnerCentroid(myCells) {
    let totalMass = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < myCells.length; i++) {
      const c = myCells[i];
      totalMass += c.mass;
      cx += c.x * c.mass;
      cy += c.y * c.mass;
    }
    if (totalMass <= 0) return { x: 0, y: 0, mass: 0 };
    return { x: cx / totalMass, y: cy / totalMass, mass: totalMass };
  }

  function getPlayerTargetWorld(pCells) {
    const cent = getOwnerCentroid(pCells);
    if (keys.left || keys.right || keys.up || keys.down) {
      const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      keyDir = { x: kx, y: ky };
      steerMode = 'keys';
    }
    if (steerMode === 'mouse') {
      return {
        x: cam.x + (pointerCanvas.x - W * 0.5) / cam.zoom,
        y: cam.y + (pointerCanvas.y - H * 0.5) / cam.zoom,
      };
    }
    const dir = steerMode === 'touch' ? touchDir : keyDir;
    // Aim far enough ahead that split pieces keep moving in parallel.
    let spread = 0;
    for (let i = 0; i < pCells.length; i++) {
      spread = Math.max(spread, Math.hypot(pCells[i].x - cent.x, pCells[i].y - cent.y));
    }
    return { x: cent.x + dir.x * (320 + spread), y: cent.y + dir.y * (320 + spread) };
  }

  // Aim for split and eject when the stick or keys rest: the last used direction.
  function aimPoint(pCells) {
    if (steerMode === 'mouse') return getPlayerTargetWorld(pCells);
    const cent = getOwnerCentroid(pCells);
    return { x: cent.x + aimDir.x * 1200, y: cent.y + aimDir.y * 1200 };
  }

  function splitOwner(owner, targetX, targetY) {
    const myCells = getOwnerCells(owner.id).sort((a, b) => b.mass - a.mass);
    if (!myCells.length || myCells.length >= MAX_CELLS_PER_OWNER) return false;

    let didSplit = false;
    let count = myCells.length;
    for (let i = 0; i < myCells.length; i++) {
      if (count >= MAX_CELLS_PER_OWNER) break;
      const c = myCells[i];
      if (c.mass < 36) continue;

      const half = c.mass * 0.5;
      c.mass = half;
      c.r = massToR(half);

      let dx = targetX - c.x;
      let dy = targetY - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 1) {
        dx = 1;
        dy = 0;
      } else {
        dx /= d;
        dy /= d;
      }

      const cooldown = 12 + half * 0.02;
      c.mergeTimer = Math.max(c.mergeTimer, cooldown);
      c.splitGrace = 0.24;

      const launchSpeed = 540 + Math.min(180, Math.sqrt(half) * 14);
      spawnCell(
        owner.id,
        c.x + dx * c.r * 0.55,
        c.y + dy * c.r * 0.55,
        half,
        dx * launchSpeed,
        dy * launchSpeed,
        cooldown
      );
      count++;
      didSplit = true;
    }

    if (didSplit && owner.isPlayer) {
      sound.jump?.();
    }
    return didSplit;
  }

  function ejectMassFromPlayer() {
    if (!playerOwner || gameOver || paused) return;
    if (isGuest) {
      sendAction('eject');
      return;
    }
    const pCells = getOwnerCells(playerOwner.id);
    if (!pCells.length) return;
    if (ejectFrom(playerOwner, pCells, aimPoint(pCells))) sound.click?.();
  }

  function ejectFrom(owner, pCells, target) {
    let fired = false;

    for (let i = 0; i < pCells.length; i++) {
      const c = pCells[i];
      if (c.mass < 34) continue;

      let dx = target.x - c.x;
      let dy = target.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 1) {
        dx = 1;
        dy = 0;
      } else {
        dx /= d;
        dy /= d;
      }

      c.mass -= 14;
      c.r = massToR(c.mass);

      const spread = (Math.random() - 0.5) * 0.08;
      const ang = Math.atan2(dy, dx) + spread;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      ejected.push({
        x: clampWorld(c.x + ca * (c.r + 7), 14),
        y: clampWorld(c.y + sa * (c.r + 7), 14),
        vx: ca * 640,
        vy: sa * 640,
        mass: 13,
        r: massToR(13),
        color: owner.color,
        sourceCellId: c.id,
        grace: 0.22,
      });
      fired = true;
    }

    if (ejected.length > 220) ejected.splice(0, ejected.length - 220);
    return fired;
  }

  // A tap shorter than one frame still ejects; holding repeats on the timer.
  function pressEject() {
    ejectTimer = EJECT_INTERVAL;
    ejectMassFromPlayer();
  }

  function splitPlayer() {
    if (!playerOwner || gameOver || paused) return;
    const pCells = getOwnerCells(playerOwner.id);
    if (!pCells.length) return;
    if (isGuest) {
      sendAction('split');
      return;
    }
    const tgt = aimPoint(pCells);
    splitOwner(playerOwner, tgt.x, tgt.y);
  }

  function burstCellOnVirus(cell, virus) {
    const owner = owners.find((o) => o.id === cell.ownerId);
    const currentOwned = getOwnerCells(cell.ownerId).length;
    const slots = MAX_CELLS_PER_OWNER - currentOwned;

    // Bonus mass from consuming virus
    cell.mass += 40;
    spawnBurstParticles(virus.x, virus.y, '#9d8cf0', 20);

    if (slots > 0) {
      const pieces = Math.min(slots, Math.min(7, Math.floor(cell.mass / 26)));
      if (pieces >= 1) {
        const splitTotal = cell.mass * 0.58;
        const perPiece = splitTotal / pieces;
        cell.mass -= splitTotal;
        cell.r = massToR(cell.mass);
        cell.mergeTimer = 12 + cell.mass * 0.02;

        for (let k = 0; k < pieces; k++) {
          const ang = (Math.PI * 2 * k) / pieces + Math.random() * 0.35;
          const spd = 430 + Math.random() * 130;
          spawnCell(
            cell.ownerId,
            cell.x + Math.cos(ang) * cell.r * 0.5,
            cell.y + Math.sin(ang) * cell.r * 0.5,
            perPiece,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            12 + perPiece * 0.02
          );
        }
      }
    } else {
      cell.r = massToR(cell.mass);
    }

    if (owner && owner.isPlayer) {
      sound.hit?.();
      sound.powerup?.();
    }

    // Relocate popped virus elsewhere in arena
    const pt = randomWorldPos(180, true);
    virus.x = pt.x;
    virus.y = pt.y;
    virus.vx = 0;
    virus.vy = 0;
    virus.mass = 100;
    virus.r = massToR(100);
    virus.feedCount = 0;
  }

  function restart() {
    if (isGuest) {
      resync();
      return;
    }
    setupCanvas();
    started = false;
    shield = 0;
    deadTimer = 0;
    playTime = 0;
    level = 1;
    diff = 0;
    bannerT = 0;
    time = 0;
    lastScore = -1;
    lastMass = 32;
    lastRank = 0;
    eatenBy = '';
    result = null;
    steerMode = 'none';
    keyDir = { x: 0, y: 0 };
    touchDir = { x: 0, y: 0 };
    aimDir = { x: 1, y: 0 };
    bestAtStart = Number(getBest?.() || 0);
    clearInput();
    owners = [];
    cells = [];
    pellets = [];
    ejected = [];
    viruses = [];
    particles = [];
    nextId = 1;
    peakMass = 32;
    cellsEaten = 0;
    gameOver = false;

    playerOwner = {
      id: nextId++,
      name: 'DU',
      color: '#56c2f0',
      isPlayer: true,
      aiTimer: 0,
      aiTargetX: 0,
      aiTargetY: 0,
      aiSplitCooldown: 0,
      respawnTimer: 0,
    };
    owners.push(playerOwner);
    // Online the arena runs from the start; the host's cell enters on the first input.
    if (!online) spawnCell(playerOwner.id, 0, 0, 32);
    else playerOwner.netName = net.players().find((p) => p.id === net.selfId)?.name || 'Host';
    playerOwner.pid = online ? net.selfId : 0;
    worldT = 0;
    humans.clear();
    humanIds = new Set([playerOwner.id]);
    epoch++;
    netPellets.clear();
    netOwners.clear();

    cam.x = 0;
    cam.y = 0;
    cam.zoom = 0.94 * viewScale;

    for (let i = 0; i < AI_COUNT; i++) {
      const o = {
        id: nextId++,
        name: AI_NAMES[i % AI_NAMES.length],
        color: CELL_PALETTE[(i + 1) % CELL_PALETTE.length],
        isPlayer: false,
        aiTimer: Math.random() * 0.3,
        aiTargetX: 0,
        aiTargetY: 0,
        aiSplitCooldown: 2 + Math.random() * 3,
        respawnTimer: 0,
        persona: pickPersona(),
      };
      owners.push(o);
      let pt = randomWorldPos(160, true);
      for (let t = 0; t < 30 && Math.hypot(pt.x, pt.y) < 650; t++) pt = randomWorldPos(160, true);
      const startMass =
        i < 3
          ? 160 + Math.random() * 220
          : i < 10
          ? 58 + Math.random() * 82
          : 20 + Math.random() * 34;
      spawnCell(o.id, pt.x, pt.y, startMass);
    }

    for (let i = 0; i < PELLET_TARGET; i++) {
      spawnPellet();
    }

    for (let i = 0; i < VIRUS_COUNT; i++) {
      const pt = randomWorldPos(200, i < 6);
      spawnVirus(pt.x, pt.y);
    }

    reportScore(online ? 0 : 32);
    // A new round online: everybody already connected gets the fresh arena.
    if (online) for (const p of net.players()) if (!p.isHost && p.connected) pendingSync.add(p.id);
  }

  function reportScore(v) {
    if (v === lastScore) return;
    lastScore = v;
    onScore(v);
  }

  function pickPersona() {
    const roll = Math.random();
    const hunters = 0.15 + 0.45 * diff;
    if (roll < hunters) return 'jaeger';
    if (roll < hunters + 0.25) return 'scheu';
    return 'sammler';
  }

  function begin() {
    if (started || gameOver) return;
    started = true;
    if (online && !isGuest) playerOwner.born = worldT;
    shield = SPAWN_SHIELD;
    sound.click?.();
    if (isGuest) requestJoin();
    else if (online) {
      const pt = safePoint();
      spawnCell(playerOwner.id, pt.x, pt.y, 32);
      cam.x = pt.x;
      cam.y = pt.y;
    }
  }

  // A spot far from every dangerous cell, for a human joining a running arena.
  function safePoint() {
    let best = { x: 0, y: 0 };
    let bestGap = -Infinity;
    for (let tries = 0; tries < 30; tries++) {
      const pt = randomWorldPos(220);
      let gap = Infinity;
      for (const c of cells) if (c.mass > 36) gap = Math.min(gap, Math.hypot(c.x - pt.x, c.y - pt.y) - c.r);
      if (gap > bestGap) {
        best = pt;
        bestGap = gap;
      }
      if (gap > 550) break;
    }
    return best;
  }

  function updateAI(owner, myCells, dt) {
    owner.aiTimer -= dt;
    if (owner.aiSplitCooldown > 0) owner.aiSplitCooldown -= dt;
    if (owner.aiTimer > 0) return;

    const persona = PERSONAS[owner.persona];
    // Reactions are sluggish at first and sharpen with every level.
    owner.aiTimer = 0.4 - 0.27 * diff + Math.random() * 0.14;

    // Lead decision from largest cell of this AI
    let lead = myCells[0];
    for (let i = 1; i < myCells.length; i++) {
      if (myCells[i].mass > lead.mass) lead = myCells[i];
    }

    let threatX = 0;
    let threatY = 0;
    let hasThreat = false;
    let bestPrey = null;
    let bestPreyScore = -1;
    const fleeGap = persona.flee * (170 + 170 * diff);
    const huntRange = 330 + 420 * persona.hunt * (0.4 + 0.6 * diff);

    for (let i = 0; i < cells.length; i++) {
      const other = cells[i];
      if (other.ownerId === owner.id) continue;
      const dx = other.x - lead.x;
      const dy = other.y - lead.y;
      const dist = Math.hypot(dx, dy) || 1;
      const gap = dist - other.r - lead.r;

      if (other.mass > lead.mass * 1.15) {
        // Bigger cells that could split-kill get a wider berth from sharp bots.
        const range = fleeGap + (other.mass > lead.mass * 2.6 ? 160 * diff : 0);
        if (gap > range) continue;
        const urgency = (other.r + 220) / Math.max(25, dist);
        threatX -= (dx / dist) * urgency;
        threatY -= (dy / dist) * urgency;
        hasThreat = true;
      } else if (lead.mass > other.mass * 1.18 && dist < huntRange + lead.r) {
        const isPlayer = humanIds.has(other.ownerId);
        // Early on, bots only go for the player when nearly on top of them.
        if (isPlayer && (shieldOf(other.ownerId) > 0 || gap > 110 + 500 * diff)) continue;
        let val = other.mass / (dist + 45);
        if (isPlayer) val *= 1 + 1.5 * diff * persona.hunt;
        if (val > bestPreyScore) {
          bestPreyScore = val;
          bestPrey = { cell: other, dist };
        }
      }
    }

    // Avoid green viruses when large enough to burst
    if (lead.mass > 116) {
      for (let i = 0; i < viruses.length; i++) {
        const v = viruses[i];
        const dx = v.x - lead.x;
        const dy = v.y - lead.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < lead.r + v.r + 75) {
          threatX -= (dx / dist) * 3.5;
          threatY -= (dy / dist) * 3.5;
          hasThreat = true;
        }
      }
    }

    if (hasThreat) {
      // Lean away from the walls so bots do not trap themselves in corners.
      const edge = HALF - 320;
      if (Math.abs(lead.x) > edge) threatX -= Math.sign(lead.x) * 1.4;
      if (Math.abs(lead.y) > edge) threatY -= Math.sign(lead.y) * 1.4;
      owner.aiTargetX = clampWorld(lead.x + threatX * 320, 90);
      owner.aiTargetY = clampWorld(lead.y + threatY * 320, 90);
      // Small cells duck behind a nearby virus once the bots know the trick.
      if (diff > 0.3 && lead.mass < 100) {
        for (let i = 0; i < viruses.length; i++) {
          const v = viruses[i];
          const vx = v.x - lead.x;
          const vy = v.y - lead.y;
          if (vx * vx + vy * vy < 260 * 260 && vx * threatX + vy * threatY > 0) {
            owner.aiTargetX = v.x;
            owner.aiTargetY = v.y;
            break;
          }
        }
      }
      return;
    }

    if (bestPrey) {
      const prey = bestPrey.cell;
      const leadTime = 0.6 * diff;
      owner.aiTargetX = prey.x + prey.vx * leadTime;
      owner.aiTargetY = prey.y + prey.vy * leadTime;

      // Split-kill lunge: the half must still be big enough to swallow the prey.
      if (
        owner.aiSplitCooldown <= 0 &&
        myCells.length <= 2 &&
        lead.mass >= 76 &&
        lead.mass * 0.5 > prey.mass * 1.2 &&
        bestPrey.dist > lead.r * 0.8 &&
        bestPrey.dist < lead.r + 195 &&
        Math.random() < persona.split * (0.15 + 0.75 * diff)
      ) {
        owner.aiSplitCooldown = 9 - 4 * diff + Math.random() * 4;
        splitOwner(owner, prey.x, prey.y);
      }
      return;
    }

    // Otherwise graze nearest nutrient pellet or ejected mass
    let bestFood = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < ejected.length; i++) {
      const e = ejected[i];
      const dSq = (e.x - lead.x) * (e.x - lead.x) + (e.y - lead.y) * (e.y - lead.y);
      if (dSq < 420 * 420 && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestFood = e;
      }
    }
    if (!bestFood) {
      for (let i = 0; i < pellets.length; i += 3) {
        const p = pellets[i];
        const dSq = (p.x - lead.x) * (p.x - lead.x) + (p.y - lead.y) * (p.y - lead.y);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestFood = p;
        }
      }
    }

    if (bestFood) {
      owner.aiTargetX = bestFood.x;
      owner.aiTargetY = bestFood.y;
    } else {
      const pt = randomWorldPos(220, false);
      owner.aiTargetX = pt.x;
      owner.aiTargetY = pt.y;
    }
  }

  function shieldOf(ownerId) {
    if (ownerId === playerOwner.id) return shield;
    return online ? owners.find((o) => o.id === ownerId)?.shield || 0 : 0;
  }

  function updateDifficulty(dt) {
    if (online) worldT += dt;
    else if (gameOver) return;
    else playTime += dt;
    const next = online
      ? 1 + Math.floor(worldT / 60)
      : 1 + Math.floor(playTime / 40) + Math.max(0, Math.floor(Math.log2(peakMass / 80)));
    if (next > level) {
      level = next;
      diff = 1 - Math.pow(0.82, level - 1);
      bannerT = 2;
      sound.clearLine?.(level);
    }
  }

  function update(dt) {
    time += dt;
    if (gameOver) deadTimer += dt;
    // Ready state: offline the arena stands still until the first input.
    if (!started && !online) return;

    decayEffects(dt);

    updateDifficulty(dt);
    if (bannerT > 0) bannerT -= dt;
    if (shield > 0) shield -= dt;

    if (ejectTimer > 0) ejectTimer -= dt;
    if ((ejectKey || ejectPointer !== null) && ejectTimer <= 0 && !gameOver) {
      ejectTimer += EJECT_INTERVAL; // keeps the remainder, so every frame rate fires alike
      ejectMassFromPlayer();
    }

    // Group cells by owner
    const byOwner = new Map();
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      let arr = byOwner.get(c.ownerId);
      if (!arr) {
        arr = [];
        byOwner.set(c.ownerId, arr);
      }
      arr.push(c);
    }

    if (online) humanIds = new Set(owners.filter((o) => o.isPlayer || o.remote).map((o) => o.id));

    // Determine targets & respawn dead AI owners
    for (let i = 0; i < owners.length; i++) {
      const o = owners[i];
      const myCells = byOwner.get(o.id) || [];

      if (myCells.length === 0) {
        if (o.isPlayer) {
          if (started && !gameOver) endRound();
        } else if (o.remote || o.orphan) {
          humanFell(o);
        } else if (o.respawnTimer <= 0) {
          // Just got eaten: wait before coming back.
          o.respawnTimer = 2.5;
        } else {
          o.respawnTimer -= dt;
          if (o.respawnTimer <= 0) {
            o.respawnTimer = 0;
            o.persona = pickPersona();
            o.aiTimer = 0;
            o.aiSplitCooldown = 3;
            const pt = spawnPointAwayFromPlayer();
            const growth = Math.min(3.5, Math.pow(1.14, level - 1));
            const big = Math.random() < 0.16 + 0.25 * diff;
            const newMass = (big ? 75 + Math.random() * 80 : 24 + Math.random() * 30) * growth;
            o.aiTargetX = pt.x;
            o.aiTargetY = pt.y;
            spawnCell(o.id, pt.x, pt.y, newMass);
          }
        }
        continue;
      }

      if (online) {
        const own = getOwnerCentroid(myCells);
        o.lastMass = Math.floor(own.mass);
        if (o.remote && o.shield > 0) o.shield -= dt;
      }

      let tx = o.aiTargetX;
      let ty = o.aiTargetY;
      if (o.isPlayer) {
        const tgt = getPlayerTargetWorld(myCells);
        tx = tgt.x;
        ty = tgt.y;
      } else if (o.remote && !o.away) {
        const own = getOwnerCentroid(myCells);
        const input = o.remote.input;
        tx = own.x + input.x;
        ty = own.y + input.y;
        o.ejectTimer = (o.ejectTimer || 0) - dt;
        if (input.e && o.ejectTimer <= 0) {
          o.ejectTimer = EJECT_INTERVAL;
          ejectFrom(o, myCells, { x: tx, y: ty });
        }
      } else {
        updateAI(o, myCells, dt);
        tx = o.aiTargetX;
        ty = o.aiTargetY;
      }

      const centroid = getOwnerCentroid(myCells);

      // Move each sub-cell toward target + gentle centroid cohesion
      for (let j = 0; j < myCells.length; j++) {
        const c = myCells[j];
        if (c.mergeTimer > 0) c.mergeTimer = Math.max(0, c.mergeTimer - dt);
        if (c.splitGrace > 0) c.splitGrace = Math.max(0, c.splitGrace - dt);

        // Passive mass decay only when huge (keeps giant cells balanced)
        if (c.mass > 180) {
          c.mass -= c.mass * 0.0022 * dt;
        }
        c.r = massToR(c.mass);

        const dx = tx - c.x;
        const dy = ty - c.y;
        const dist = Math.hypot(dx, dy);
        const maxSpd = cellSpeed(c.mass);
        // Smooth deadzone right under cursor
        const throttle = Math.min(1, dist / Math.max(12, c.r * 0.45));
        let desiredVx = dist > 0.5 ? (dx / dist) * maxSpd * throttle : 0;
        let desiredVy = dist > 0.5 ? (dy / dist) * maxSpd * throttle : 0;

        // Gentle attraction toward owner centroid when split
        if (myCells.length > 1) {
          const cdx = centroid.x - c.x;
          const cdy = centroid.y - c.y;
          const cDist = Math.hypot(cdx, cdy) || 1;
          const pull = c.mergeTimer <= 0 ? 44 : 14;
          desiredVx += (cdx / cDist) * pull;
          desiredVy += (cdy / cDist) * pull;
        }

        const steerLerp = 1 - Math.exp(-9.0 * dt);
        c.vx += (desiredVx - c.vx) * steerLerp;
        c.vy += (desiredVy - c.vy) * steerLerp;

        c.x += (c.vx + c.boostVx) * dt;
        c.y += (c.vy + c.boostVy) * dt;

        const drag = Math.exp(-4.3 * dt);
        c.boostVx *= drag;
        c.boostVy *= drag;
        if (Math.hypot(c.boostVx, c.boostVy) < 3) {
          c.boostVx = 0;
          c.boostVy = 0;
        }

        const pad = Math.min(120, c.r * 0.55);
        if (c.x < -HALF + pad) { c.x = -HALF + pad; c.boostVx = Math.abs(c.boostVx) * 0.4; }
        if (c.x > HALF - pad) { c.x = HALF - pad; c.boostVx = -Math.abs(c.boostVx) * 0.4; }
        if (c.y < -HALF + pad) { c.y = -HALF + pad; c.boostVy = Math.abs(c.boostVy) * 0.4; }
        if (c.y > HALF - pad) { c.y = HALF - pad; c.boostVy = -Math.abs(c.boostVy) * 0.4; }
      }

      // Sibling cell collision & re-merging when mergeTimer expires
      if (myCells.length > 1) {
        const removedIds = new Set();
        for (let aIdx = 0; aIdx < myCells.length; aIdx++) {
          const a = myCells[aIdx];
          if (removedIds.has(a.id)) continue;
          for (let bIdx = aIdx + 1; bIdx < myCells.length; bIdx++) {
            const b = myCells[bIdx];
            if (removedIds.has(b.id)) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 0.01;
            const minDist = a.r + b.r;

            if (a.mergeTimer <= 0 && b.mergeTimer <= 0) {
              // Smoothly pull together and merge!
              const pull = 125 * dt;
              a.x += (dx / dist) * pull * 0.5;
              a.y += (dy / dist) * pull * 0.5;
              b.x -= (dx / dist) * pull * 0.5;
              b.y -= (dy / dist) * pull * 0.5;

              const mergeThreshold = Math.max(a.r, b.r) - Math.min(a.r, b.r) * 0.25;
              if (dist < mergeThreshold) {
                const big = a.mass >= b.mass ? a : b;
                const small = big === a ? b : a;
                big.mass += small.mass;
                big.r = massToR(big.mass);
                removedIds.add(small.id);
                if (o.isPlayer) sound.place?.();
                if (small === a) break;
              }
            } else if (a.splitGrace <= 0 && b.splitGrace <= 0 && dist < minDist) {
              // Elastic push-apart before merge cooldown expires
              const overlap = (minDist - dist) * Math.min(1, 14 * dt);
              const nx = dx / dist;
              const ny = dy / dist;
              const total = a.mass + b.mass;
              const ratioA = b.mass / total;
              const ratioB = a.mass / total;
              a.x = clampWorld(a.x - nx * overlap * ratioA, 14);
              a.y = clampWorld(a.y - ny * overlap * ratioA, 14);
              b.x = clampWorld(b.x + nx * overlap * ratioB, 14);
              b.y = clampWorld(b.y + ny * overlap * ratioB, 14);
            }
          }
        }
        if (removedIds.size > 0) {
          cells = cells.filter((c) => !removedIds.has(c.id));
        }
      }
    }

    // Fallen humans leave the arena until they join again.
    if (online) owners = owners.filter((o) => !o.fallen);

    // Update Ejected Mass pellets & Virus interactions
    for (let i = ejected.length - 1; i >= 0; i--) {
      const e = ejected[i];
      if (e.grace > 0) e.grace -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const drag = Math.exp(-3.6 * dt);
      e.vx *= drag;
      e.vy *= drag;
      e.x = clampWorld(e.x, 12);
      e.y = clampWorld(e.y, 12);

      // Check collision with Viruses (pushes or splits virus!)
      let consumedByVirus = false;
      for (let vIdx = 0; vIdx < viruses.length; vIdx++) {
        const v = viruses[vIdx];
        const dx = v.x - e.x;
        const dy = v.y - e.y;
        if (dx * dx + dy * dy < (v.r + e.r * 0.6) * (v.r + e.r * 0.6)) {
          const spd = Math.hypot(e.vx, e.vy) || 1;
          const dirX = spd > 8 ? e.vx / spd : dx / (Math.hypot(dx, dy) || 1);
          const dirY = spd > 8 ? e.vy / spd : dy / (Math.hypot(dx, dy) || 1);

          v.vx += dirX * 115;
          v.vy += dirY * 115;
          v.feedCount++;
          v.mass += 14;
          v.r = massToR(v.mass);

          if (v.feedCount >= 6) {
            v.feedCount = 0;
            v.mass = 100;
            v.r = massToR(100);
            if (viruses.length < VIRUS_COUNT + 8) {
              spawnVirus(v.x + dirX * (v.r + 16), v.y + dirY * (v.r + 16), dirX * 660, dirY * 660);
            }
            sound.powerup?.();
          } else {
            sound.place?.();
          }

          ejected.splice(i, 1);
          consumedByVirus = true;
          break;
        }
      }
      if (consumedByVirus) continue;
    }

    // Update Viruses motion
    for (let i = 0; i < viruses.length; i++) {
      const v = viruses[i];
      v.rot += 0.45 * dt;
      if (v.vx || v.vy) {
        v.x = clampWorld(v.x + v.vx * dt, v.r);
        v.y = clampWorld(v.y + v.vy * dt, v.r);
        const drag = Math.exp(-3.4 * dt);
        v.vx *= drag;
        v.vy *= drag;
        if (Math.hypot(v.vx, v.vy) < 2) {
          v.vx = 0;
          v.vy = 0;
        }
      }
    }

    // Cell eating Pellets & Ejected Mass
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];

      for (let p = pellets.length - 1; p >= 0; p--) {
        const pel = pellets[p];
        const dx = pel.x - c.x;
        const dy = pel.y - c.y;
        if (dx * dx + dy * dy < c.r * c.r) {
          c.mass += pel.mass;
          c.r = massToR(c.mass);
          pellets.splice(p, 1);
        }
      }

      for (let eIdx = ejected.length - 1; eIdx >= 0; eIdx--) {
        const ej = ejected[eIdx];
        if (ej.grace > 0 && ej.sourceCellId === c.id) continue;
        if (c.mass < 16) continue;
        const dx = ej.x - c.x;
        const dy = ej.y - c.y;
        if (dx * dx + dy * dy < (c.r - ej.r * 0.25) * (c.r - ej.r * 0.25)) {
          c.mass += ej.mass;
          c.r = massToR(c.mass);
          ejected.splice(eIdx, 1);
          if (playerOwner && c.ownerId === playerOwner.id) {
            sound.score?.();
          }
        }
      }
    }

    while (pellets.length < PELLET_TARGET) {
      spawnPellet();
    }

    // Cell vs Virus bursting
    const cellsSnapshot = [...cells];
    for (let i = 0; i < cellsSnapshot.length; i++) {
      const c = cellsSnapshot[i];
      for (let vIdx = 0; vIdx < viruses.length; vIdx++) {
        const v = viruses[vIdx];
        if (c.mass <= v.mass * 1.15) continue;
        const dx = v.x - c.x;
        const dy = v.y - c.y;
        if (dx * dx + dy * dy < (c.r * 0.88) * (c.r * 0.88)) {
          burstCellOnVirus(c, v);
          break;
        }
      }
    }

    // Cell vs Enemy Cell engulfing (>15% bigger & overlap engulf)
    const eatenCellIds = new Set();
    cells.sort((a, b) => b.mass - a.mass);
    for (let i = 0; i < cells.length; i++) {
      const predator = cells[i];
      if (eatenCellIds.has(predator.id)) continue;

      for (let j = i + 1; j < cells.length; j++) {
        const prey = cells[j];
        if (eatenCellIds.has(prey.id)) continue;
        if (predator.ownerId === prey.ownerId) continue;
        if (predator.mass <= prey.mass * 1.15) continue;

        const dx = prey.x - predator.x;
        const dy = prey.y - predator.y;
        const engulfDist = predator.r - prey.r * 0.35;
        if (engulfDist > 0 && dx * dx + dy * dy < engulfDist * engulfDist) {
          if (shieldOf(prey.ownerId) > 0) continue;
          predator.mass += prey.mass;
          predator.r = massToR(predator.mass);
          eatenCellIds.add(prey.id);

          const predOwner = owners.find((o) => o.id === predator.ownerId);
          const preyOwner = owners.find((o) => o.id === prey.ownerId);
          spawnBurstParticles(prey.x, prey.y, preyOwner ? preyOwner.color : '#ffffff', 12);

          const predName = predOwner ? predOwner.netName || predOwner.name : '';
          if (predOwner?.remote) predOwner.eaten++;
          if (preyOwner?.remote) preyOwner.eatenBy = predName;
          if (predOwner && predOwner.isPlayer) {
            cellsEaten++;
            sound.powerup?.();
          } else if (preyOwner && preyOwner.isPlayer) {
            eatenBy = predOwner ? predOwner.name : '';
            sound.hit?.();
          }
        }
      }
    }
    if (eatenCellIds.size > 0) {
      cells = cells.filter((c) => !eatenCellIds.has(c.id));
    }

    updateCamera(dt);
    if (online && !gameOver && !getOwnerCells(playerOwner.id).length) followLeader(dt);
  }

  function updateCamera(dt) {
    // Update Player Score & Smooth Bounding-Box Camera
    if (playerOwner) {
      const pCells = getOwnerCells(playerOwner.id);
      if (pCells.length > 0) {
        const cent = getOwnerCentroid(pCells);
        const totalMass = Math.floor(cent.mass);
        if (totalMass > peakMass) peakMass = totalMass;
        reportScore(totalMass);
        lastMass = totalMass;
        lastRank = 1;
        const totals = new Map();
        for (let i = 0; i < cells.length; i++) {
          totals.set(cells[i].ownerId, (totals.get(cells[i].ownerId) || 0) + cells[i].mass);
        }
        for (const mass of totals.values()) if (mass > cent.mass) lastRank++;

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < pCells.length; i++) {
          const c = pCells[i];
          if (c.x - c.r < minX) minX = c.x - c.r;
          if (c.x + c.r > maxX) maxX = c.x + c.r;
          if (c.y - c.r < minY) minY = c.y - c.r;
          if (c.y + c.r > maxY) maxY = c.y + c.r;
        }
        const spanX = maxX - minX;
        const spanY = maxY - minY;
        const zoomX = W / viewScale / Math.max(420, spanX * 1.45 + 360);
        const zoomY = H / viewScale / Math.max(300, spanY * 1.45 + 240);
        const targetZoom = viewScale * Math.max(0.24, Math.min(1.02, zoomX, zoomY));

        const posLerp = 1 - Math.exp(-6.0 * dt);
        const zoomLerp = 1 - Math.exp(-3.4 * dt);
        cam.x += (cent.x - cam.x) * posLerp;
        cam.y += (cent.y - cam.y) * posLerp;
        cam.zoom += (targetZoom - cam.zoom) * zoomLerp;
      }
    }
  }

  function decayEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-4.0 * dt);
      p.vy *= Math.exp(-4.0 * dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function spawnPointAwayFromPlayer() {
    const mine = online ? cells.filter((c) => humanIds.has(c.ownerId)) : getOwnerCells(playerOwner.id);
    let pt = randomWorldPos(180, false);
    for (let t = 0; t < 30 && mine.some((c) => Math.hypot(pt.x - c.x, pt.y - c.y) < 700); t++) {
      pt = randomWorldPos(180, false);
    }
    return pt;
  }

  function endRound() {
    gameOver = true;
    deadTimer = 0;
    result = {
      mass: lastMass,
      rank: lastRank,
      by: eatenBy,
      seconds: Math.floor(online ? worldT - playerOwner.born : playTime),
      record: peakMass > bestAtStart && bestAtStart > 0,
    };
    clearInput();
    sound.gameover?.();
  }

  function drawJellyCell(cell, owner) {
    const { x, y, r, phase } = cell;
    const verts = 24;
    const spd = Math.hypot(cell.vx + cell.boostVx, cell.vy + cell.boostVy);
    const moveAng = Math.atan2(cell.vy + cell.boostVy, cell.vx + cell.boostVx);
    const stretch = Math.min(0.08, spd / 2800);

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.arc(x + r * 0.06, y + r * 0.1, r * 1.01, 0, Math.PI * 2);
    ctx.fill();

    // Soft wobbling jelly membrane path
    ctx.beginPath();
    for (let i = 0; i <= verts; i++) {
      const a = (Math.PI * 2 * (i % verts)) / verts;
      const wobble =
        1 +
        0.024 * Math.sin(a * 3 + time * 4.0 + phase) +
        0.015 * Math.cos(a * 5 - time * 3.1 + phase * 1.7) +
        stretch * Math.cos((a - moveAng) * 2);
      const vr = r * wobble;
      const vx = x + Math.cos(a) * vr;
      const vy = y + Math.sin(a) * vr;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();

    ctx.fillStyle = owner.color;
    ctx.fill();

    // Studio-lit 3D sphere shading inside membrane
    const hl = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.06, x, y, r * 1.06);
    hl.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
    hl.addColorStop(0.36, 'rgba(255, 255, 255, 0.12)');
    hl.addColorStop(0.75, 'rgba(0, 0, 0, 0.06)');
    hl.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = hl;
    ctx.fill();

    // Translucent membrane rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.stroke();

    // Subtle darker inner cellular nucleus
    const nucOffX = Math.cos(time * 1.7 + phase) * r * 0.06;
    const nucOffY = Math.sin(time * 1.4 + phase) * r * 0.06;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.24)';
    ctx.beginPath();
    ctx.arc(x + nucOffX, y + nucOffY, r * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Merge timer indicator ring on split player cells
    if (owner.isPlayer && cell.mergeTimer > 0) {
      const ratio = Math.min(1, cell.mergeTimer / 15);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.86, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
      ctx.stroke();
    }

    // Spawn shield ring (blinks during the last second)
    if (owner.isPlayer && shield > 0 && (shield > 1 || Math.sin(time * 18) > 0)) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.lineWidth = 2 / cam.zoom;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp Name & Mass label (never below ~11 px on screen)
    if (r * cam.zoom >= 11) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const nameSize = Math.max(11 / cam.zoom, Math.min(26, r * 0.42));
      ctx.font = `700 ${nameSize.toFixed(0)}px system-ui, -apple-system, sans-serif`;
      ctx.strokeStyle = 'rgba(5, 8, 15, 0.72)';
      ctx.lineWidth = 3;
      ctx.strokeText(owner.name, x, y - nameSize * 0.34);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(owner.name, x, y - nameSize * 0.34);

      const massSize = Math.max(11 / cam.zoom, Math.min(18, r * 0.3));
      ctx.font = `700 ${massSize.toFixed(0)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const massStr = String(Math.floor(cell.mass));
      ctx.strokeText(massStr, x, y + nameSize * 0.56);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.fillText(massStr, x, y + nameSize * 0.56);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }
  }

  function drawVirus(v) {
    const outerR = v.r * 1.13;

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.arc(v.x + 3, v.y + 4, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Eight blunt prongs around a hexagonal core
    ctx.strokeStyle = '#9d8cf0';
    ctx.lineCap = 'round';
    ctx.lineWidth = v.r * 0.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = v.rot + (Math.PI * i) / 4;
      ctx.moveTo(v.x + Math.cos(a) * v.r * 0.7, v.y + Math.sin(a) * v.r * 0.7);
      ctx.lineTo(v.x + Math.cos(a) * outerR, v.y + Math.sin(a) * outerR);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';

    const hexagon = (r, turn, fill) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = turn + (Math.PI * i) / 3;
        if (i === 0) ctx.moveTo(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r);
        else ctx.lineTo(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    hexagon(v.r * 0.9, v.rot, '#6a58c4');
    hexagon(v.r * 0.55, -v.rot, '#8272e6');
    hexagon(v.r * 0.24, v.rot, '#d9d2ff');
  }

  function drawHUD() {
    // Compute total mass per owner for leaderboard
    const totals = [];
    for (let i = 0; i < owners.length; i++) {
      const o = owners[i];
      let sum = 0;
      let count = 0;
      for (let j = 0; j < cells.length; j++) {
        if (cells[j].ownerId === o.id) {
          sum += cells[j].mass;
          count++;
        }
      }
      if (count > 0) {
        totals.push({ owner: o, mass: sum, count });
      }
    }
    totals.sort((a, b) => b.mass - a.mass);

    const pEntry = totals.find((t) => t.owner.isPlayer);
    const pRank = pEntry ? totals.indexOf(pEntry) + 1 : 0;

    const pad = compact ? 8 : 14;
    const cardW = compact ? 132 : 202;
    const cardH = compact ? 62 : 80;

    // Top-left Player Mass & Cell Count Card
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(13, 18, 28, 0.84)';
    ctx.beginPath();
    ctx.roundRect(pad, pad, cardW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`MASSE${pRank ? ` · #${pRank}/${totals.length}` : ''}`, pad + 10, pad + 17);

    const curMass = pEntry ? Math.floor(pEntry.mass) : result?.mass || 0;
    ctx.fillStyle = '#56c2f0';
    ctx.font = `700 ${compact ? 20 : 22}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(curMass.toLocaleString('de-DE'), pad + 10, pad + (compact ? 39 : 45));

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `STUFE ${level} · ${pEntry ? pEntry.count : 0}/${MAX_CELLS_PER_OWNER}${compact ? '' : ' ZELLEN'}`,
      pad + 10,
      pad + (compact ? 54 : 68)
    );

    // Top-right Live Top-5 Leaderboard
    const lbW = compact ? Math.min(170, W - cardW - pad * 3) : 196;
    const rowH = compact ? 17 : 21;
    const lbH = 34 + rowH * 5;
    const lbX = W - lbW - pad;
    const lbY = pad;

    ctx.fillStyle = 'rgba(13, 18, 28, 0.84)';
    ctx.beginPath();
    ctx.roundRect(lbX, lbY, lbW, lbH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('BESTENLISTE', lbX + 10, lbY + 18);

    for (let i = 0; i < Math.min(5, totals.length); i++) {
      const entry = totals[i];
      const ry = lbY + (compact ? 36 : 42) + i * rowH;
      if (entry.owner.isPlayer) {
        ctx.fillStyle = 'rgba(86, 194, 240, 0.15)';
        ctx.beginPath();
        ctx.roundRect(lbX + 5, ry - 12, lbW - 10, 16, 5);
        ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#fbbf24' : entry.owner.isPlayer ? '#56c2f0' : '#e2e8f0';
      ctx.font = `${entry.owner.isPlayer ? '700' : '500'} 12px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${i + 1}. ${entry.owner.name}`, lbX + 10, ry);

      ctx.textAlign = 'right';
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(String(Math.floor(entry.mass)), lbX + lbW - 10, ry);
      ctx.textAlign = 'left';
    }

    // Bottom-right Lab Grid Minimap
    // Bottom-right with a mouse, under the stats card when thumbs need the bottom.
    const atTop = compact || touchUI;
    const mapS = compact ? 76 : 104;
    const mapX = atTop ? pad : W - mapS - 14;
    const mapY = atTop ? pad + cardH + 8 : H - mapS - 14;

    ctx.fillStyle = 'rgba(11, 16, 25, 0.85)';
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapS, mapS, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(86, 194, 240, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Sector grid on minimap
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) {
      const off = (mapS / 4) * g;
      ctx.beginPath();
      ctx.moveTo(mapX + off, mapY);
      ctx.lineTo(mapX + off, mapY + mapS);
      ctx.moveTo(mapX, mapY + off);
      ctx.lineTo(mapX + mapS, mapY + off);
      ctx.stroke();
    }

    const toMiniX = (wx) => mapX + ((wx + HALF) / WORLD_SIZE) * mapS;
    const toMiniY = (wy) => mapY + ((wy + HALF) / WORLD_SIZE) * mapS;

    // Viruses on minimap
    ctx.fillStyle = 'rgba(34, 197, 94, 0.65)';
    for (let i = 0; i < viruses.length; i++) {
      const v = viruses[i];
      ctx.fillRect(toMiniX(v.x) - 1.2, toMiniY(v.y) - 1.2, 2.4, 2.4);
    }

    // Rival cells & player cells on minimap
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const isP = playerOwner && c.ownerId === playerOwner.id;
      if (isP) continue;
      ctx.fillStyle = c.mass > 180 ? '#fb7185' : 'rgba(148, 163, 184, 0.55)';
      ctx.beginPath();
      ctx.arc(toMiniX(c.x), toMiniY(c.y), Math.max(1.4, Math.min(3.4, c.r / 55)), 0, Math.PI * 2);
      ctx.fill();
    }

    if (playerOwner) {
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (c.ownerId !== playerOwner.id) continue;
        ctx.fillStyle = '#56c2f0';
        ctx.beginPath();
        ctx.arc(toMiniX(c.x), toMiniY(c.y), Math.max(2.6, Math.min(4.8, c.r / 42)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function draw() {
    ctx.fillStyle = '#090d15';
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

    // Dark Laboratory Grid Arena background
    ctx.fillStyle = '#0c121d';
    ctx.fillRect(-HALF, -HALF, WORLD_SIZE, WORLD_SIZE);

    const minorStep = 50;
    const majorStep = 250;
    const gx0 = Math.max(-HALF, Math.floor(viewLeft / minorStep) * minorStep);
    const gx1 = Math.min(HALF, Math.ceil(viewRight / minorStep) * minorStep);
    const gy0 = Math.max(-HALF, Math.floor(viewTop / minorStep) * minorStep);
    const gy1 = Math.min(HALF, Math.ceil(viewBottom / minorStep) * minorStep);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = gx0; x <= gx1; x += minorStep) {
      if (x % majorStep === 0) continue;
      ctx.moveTo(x, Math.max(-HALF, viewTop));
      ctx.lineTo(x, Math.min(HALF, viewBottom));
    }
    for (let y = gy0; y <= gy1; y += minorStep) {
      if (y % majorStep === 0) continue;
      ctx.moveTo(Math.max(-HALF, viewLeft), y);
      ctx.lineTo(Math.min(HALF, viewRight), y);
    }
    ctx.stroke();

    // Major calibrated 250px grid lines
    const mx0 = Math.max(-HALF, Math.floor(viewLeft / majorStep) * majorStep);
    const mx1 = Math.min(HALF, Math.ceil(viewRight / majorStep) * majorStep);
    const my0 = Math.max(-HALF, Math.floor(viewTop / majorStep) * majorStep);
    const my1 = Math.min(HALF, Math.ceil(viewBottom / majorStep) * majorStep);

    ctx.strokeStyle = 'rgba(86, 194, 240, 0.085)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let x = mx0; x <= mx1; x += majorStep) {
      ctx.moveTo(x, Math.max(-HALF, viewTop));
      ctx.lineTo(x, Math.min(HALF, viewBottom));
    }
    for (let y = my0; y <= my1; y += majorStep) {
      ctx.moveTo(Math.max(-HALF, viewLeft), y);
      ctx.lineTo(Math.min(HALF, viewRight), y);
    }
    ctx.stroke();

    // Glowing Lab Containment Border
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 16;
    ctx.strokeRect(-HALF, -HALF, WORLD_SIZE, WORLD_SIZE);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-HALF, -HALF, WORLD_SIZE, WORLD_SIZE);

    // Nutrient pellets (frustum culled)
    for (let i = 0; i < pellets.length; i++) {
      const p = pellets[i];
      if (p.x + 12 < viewLeft || p.x - 12 > viewRight || p.y + 12 < viewTop || p.y - 12 > viewBottom) {
        continue;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.28, p.y - p.r * 0.28, p.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ejected W mass pellets
    for (let i = 0; i < ejected.length; i++) {
      const e = ejected[i];
      if (e.x + 24 < viewLeft || e.x - 24 > viewRight || e.y + 24 < viewTop || e.y - 24 > viewBottom) {
        continue;
      }
      draw3DSphere(ctx, e.x, e.y, e.r, e.color, 2);
    }

    // Depth-sorted render list of Cells & Viruses by mass so bigger cells overlap smaller ones naturally
    const renderItems = [];
    const ownerMap = new Map();
    for (let i = 0; i < owners.length; i++) ownerMap.set(owners[i].id, owners[i]);

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (
        c.x + c.r + 20 < viewLeft ||
        c.x - c.r - 20 > viewRight ||
        c.y + c.r + 20 < viewTop ||
        c.y - c.r - 20 > viewBottom
      ) {
        continue;
      }
      const owner = ownerMap.get(c.ownerId);
      if (owner) renderItems.push({ kind: 'cell', mass: c.mass, cell: c, owner });
    }

    for (let i = 0; i < viruses.length; i++) {
      const v = viruses[i];
      if (
        v.x + v.r + 24 < viewLeft ||
        v.x - v.r - 24 > viewRight ||
        v.y + v.r + 24 < viewTop ||
        v.y - v.r - 24 > viewBottom
      ) {
        continue;
      }
      renderItems.push({ kind: 'virus', mass: v.mass + 0.5, virus: v });
    }

    renderItems.sort((a, b) => a.mass - b.mass);

    for (let i = 0; i < renderItems.length; i++) {
      const item = renderItems[i];
      if (item.kind === 'virus') drawVirus(item.virus);
      else drawJellyCell(item.cell, item.owner);
    }

    // Particles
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

  function touchButtons() {
    const k = Math.max(1, 0.8 / cssScale());
    const split = { x: W - 36 * k - 14, y: H - 36 * k - 20, r: 36 * k };
    const eject = { x: split.x - 80 * k, y: H - 30 * k - 16, r: 30 * k };
    return { split, eject };
  }

  function drawButton(b, label, active, usable) {
    drawKey(ctx, b, label, { active, enabled: usable, size: 12 });
  }

  function drawControls() {
    if (gameOver) return;
    if (!touchUI) return;
    const { split, eject } = touchButtons();
    const mine = getOwnerCells(playerOwner.id);
    drawButton(split, 'TEILEN', splitPointer !== null, mine.some((c) => c.mass >= 36));
    drawButton(eject, 'MASSE', ejectPointer !== null, mine.some((c) => c.mass >= 34));

    if (stick.id !== null) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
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
      touchUI ? 'Ziehen zum Lenken · Friss kleinere Zellen' : 'Klick oder Pfeiltaste startet · Friss kleinere Zellen',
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
    fitText(result.by ? `Gefressen von ${result.by}` : 'Absorbiert', mid, y + 34, 19, 600, w - 24);
    ctx.fillStyle = '#56c2f0';
    ctx.font = '700 40px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(result.mass.toLocaleString('de-DE'), mid, y + 82);
    ctx.fillStyle = '#a1a6b0';
    fitText(result.record ? 'Endmasse · neuer Rekord' : 'Endmasse', mid, y + 102, 12, 500, w - 24);
    const best = Math.max(peakMass, Number(getBest?.() || 0));
    ctx.fillStyle = '#cbd5e1';
    const clock = `${Math.floor(result.seconds / 60)}:${String(result.seconds % 60).padStart(2, '0')}`;
    fitText(`Rang #${result.rank} · Stufe ${level} · ${cellsEaten} gefressen · ${clock} min`, mid, y + 128, 13, 500, w - 20);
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

  const round1 = (v) => Math.round(v * 10) / 10;
  const hostId = () => net.players().find((p) => p.isHost)?.id;

  function followLeader(dt) {
    let leader = null;
    for (const c of cells) if (!leader || c.mass > leader.mass) leader = c;
    if (!leader) return;
    const lerp = 1 - Math.exp(-2.5 * dt);
    cam.x += (leader.x - cam.x) * lerp;
    cam.y += (leader.y - cam.y) * lerp;
    cam.zoom += (0.6 * viewScale - cam.zoom) * lerp;
  }

  function humanFell(owner) {
    owner.fallen = true;
    if (!owner.remote) return;
    const totals = new Map();
    for (const c of cells) totals.set(c.ownerId, (totals.get(c.ownerId) || 0) + c.mass);
    let rank = 1;
    for (const mass of totals.values()) if (mass > owner.lastMass) rank++;
    owner.diedAt = worldT;
    net.send('ag:dead', {
      mass: owner.lastMass,
      rank,
      by: owner.eatenBy,
      seconds: Math.floor(worldT - owner.born),
      eaten: owner.eaten,
    }, owner.remote.pid);
  }

  function onJoin(_, from) {
    const info = net.players().find((p) => p.id === from);
    if (!info || info.isHost) return;
    const old = humans.get(from);
    if (old && (!old.fallen || worldT - old.diedAt < 0.3)) return;
    const order = net.players().findIndex((p) => p.id === from);
    const owner = {
      id: nextId++,
      name: info.name,
      color: CELL_PALETTE[order % CELL_PALETTE.length],
      isPlayer: false,
      pid: from,
      remote: { pid: from, input: { x: 0, y: 0, e: false } },
      shield: SPAWN_SHIELD,
      born: worldT,
      eaten: 0,
      eatenBy: '',
      lastMass: 32,
      aiTimer: 0,
      aiTargetX: 0,
      aiTargetY: 0,
      aiSplitCooldown: 3,
      respawnTimer: 0,
      persona: pickPersona(),
      lastAct: 0,
    };
    owners.push(owner);
    humans.set(from, owner);
    humanIds.add(owner.id);
    const pt = safePoint();
    owner.aiTargetX = pt.x;
    owner.aiTargetY = pt.y;
    spawnCell(owner.id, pt.x, pt.y, 32);
  }

  // Never trust a guest: only finite, bounded values get into the simulation.
  const bounded = (v) => (Number.isFinite(v) ? Math.max(-6000, Math.min(6000, v)) : 0);

  function onInput(data, from) {
    const input = humans.get(from)?.remote?.input;
    if (!input || !data) return;
    input.x = bounded(data.x);
    input.y = bounded(data.y);
    input.e = data.e === 1;
  }

  function onAction(data, from) {
    const owner = humans.get(from);
    if (!owner?.remote || owner.fallen || !data || worldT - owner.lastAct < 0.1) return;
    const mine = getOwnerCells(owner.id);
    if (!mine.length) return;
    owner.lastAct = worldT;
    const cent = getOwnerCentroid(mine);
    const target = { x: cent.x + bounded(data.x), y: cent.y + bounded(data.y) };
    if (data.k === 'split') splitOwner(owner, target.x, target.y);
    else if (data.k === 'eject') {
      owner.ejectTimer = EJECT_INTERVAL;
      ejectFrom(owner, mine, target);
    }
  }

  function onSync(_, from) {
    if (net.players().some((p) => p.id === from)) pendingSync.add(from);
  }

  // Disconnected guests are steered by a bot; guests who left stay a bot until eaten.
  function onRoster(list) {
    for (const [pid, owner] of humans) {
      const info = list.find((p) => p.id === pid);
      if (info) {
        owner.away = !info.connected;
      } else {
        owner.remote = null;
        owner.orphan = true;
        humans.delete(pid);
      }
    }
  }

  const ownerMeta = (o) => [o.id, o.netName || o.name, o.color, o.pid || 0];
  const pelletState = (p) => [p.nid, Math.round(p.x), Math.round(p.y), CELL_PALETTE.indexOf(p.color), p.r];

  function sendSnapshot() {
    const connected = net.players().filter((p) => !p.isHost && p.connected);
    if (!connected.length) {
      pendingSync.clear();
      return;
    }
    // Pellets and names travel as differences to what was sent before.
    seq++;
    const added = [];
    const removed = [];
    for (const p of pellets) {
      if (!p.nid) p.nid = ++netId;
      if (!netPellets.has(p.nid)) {
        netPellets.set(p.nid, p);
        added.push(pelletState(p));
      }
      p.mark = seq;
    }
    for (const [id, p] of netPellets) {
      if (p.mark !== seq) {
        netPellets.delete(id);
        removed.push(id);
      }
    }
    const present = new Set(cells.map((c) => c.ownerId));
    const active = owners.filter((o) => present.has(o.id));
    const fresh = [];
    for (const o of active) {
      if (!netOwners.has(o.id)) {
        netOwners.add(o.id);
        fresh.push(ownerMeta(o));
      }
    }
    const base = {
      q: seq,
      e: epoch,
      t: Math.round(worldT * 100) / 100,
      lv: level,
      c: cells.map((c) => [c.id, c.ownerId, round1(c.x), round1(c.y), round1(c.mass), Math.ceil(c.mergeTimer)]),
      v: viruses.map((v) => [v.id, Math.round(v.x), Math.round(v.y), Math.round(v.mass)]),
      j: ejected.map((j) => {
        if (!j.nid) j.nid = ++netId;
        return [j.nid, Math.round(j.x), Math.round(j.y), CELL_PALETTE.indexOf(j.color)];
      }),
      h: active.filter((o) => o.isPlayer || o.remote).map((o) => [o.id, shieldOf(o.id) > 0 ? 1 : 0, o.eaten || 0]),
    };
    net.send('ag:s', { ...base, n: fresh, pa: added, pr: removed });

    if (!pendingSync.size) return;
    const full = { ...base, n: active.map(ownerMeta), pa: Array.from(netPellets.values(), pelletState) };
    for (const pid of pendingSync) net.send('ag:full', full, pid);
    pendingSync.clear();
  }

  function startHost() {
    offs.push(
      net.on('ag:join', onJoin),
      net.on('ag:in', onInput),
      net.on('ag:act', onAction),
      net.on('ag:sync', onSync),
      net.onPlayers(onRoster)
    );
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
    net.send('ag:sync', 1, hostId());
    syncWait = 1;
  }

  function requestJoin() {
    playing = false;
    missing = 0;
    joinWait = 1.5;
    net.send('ag:join', 1, hostId());
  }

  function guestOwner([id, name, color, pid]) {
    const mine = pid === net.selfId;
    meta.set(id, { id, name: mine ? 'DU' : name, color, isPlayer: mine, pid, eaten: 0 });
  }

  function guestPellet([nid, x, y, color, r]) {
    netPellets.set(nid, { x, y, r, color: CELL_PALETTE[color] || CELL_PALETTE[0] });
  }

  // Replaces the drawn world by a snapshot, keeping the objects that carry on.
  function applySnapshot(data) {
    data.n.forEach(guestOwner);
    data.pa.forEach(guestPellet);
    for (const id of data.pr || []) netPellets.delete(id);
    level = data.lv;
    const known = new Map(cells.map((c) => [c.id, c]));
    const next = data.c.map(([id, ownerId, x, y, mass, merge]) => {
      const c = known.get(id) || { id, ownerId, x, y, vx: 0, vy: 0, boostVx: 0, boostVy: 0, phase: id % 6 };
      c.mass = mass;
      c.r = massToR(mass);
      c.mergeTimer = merge;
      return c;
    });
    const stillHere = new Set(next.map((c) => c.ownerId));
    for (const c of cells) {
      if (!stillHere.has(c.ownerId)) spawnBurstParticles(c.x, c.y, meta.get(c.ownerId)?.color || '#fff', 12);
    }
    cells = next;
    owners = Array.from(meta.values()).filter((o) => stillHere.has(o.id));
    const oldViruses = new Map(viruses.map((v) => [v.id, v]));
    viruses = data.v.map(([id, x, y, mass]) => {
      const v = oldViruses.get(id) || { id, x, y, rot: id % 6 };
      v.mass = mass;
      v.r = massToR(mass);
      return v;
    });
    const oldEjected = new Map(ejected.map((j) => [j.id, j]));
    ejected = data.j.map(([id, x, y, color]) =>
      oldEjected.get(id) || { id, x, y, r: massToR(13), color: CELL_PALETTE[color] || CELL_PALETTE[0] }
    );
    pellets = Array.from(netPellets.values());
  }

  function onFull(data, from) {
    if (from !== hostId() || !data) return;
    meta.clear();
    netPellets.clear();
    cells = [];
    viruses = [];
    ejected = [];
    const newRound = epoch !== 0 && data.e !== epoch;
    epoch = data.e;
    seq = data.q;
    applySnapshot(data);
    buffer = [data];
    renderT = data.t;
    synced = true;
    if (newRound) {
      started = false;
      gameOver = false;
      result = null;
      cellsEaten = 0;
      peakMass = 32;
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
    cellsEaten = Math.floor(Number(data.eaten) || 0);
    guestDied(data);
  }

  function guestDied(data) {
    result = {
      mass: Math.floor(Number(data.mass) || 0),
      rank: Math.floor(Number(data.rank) || 1),
      by: data.by ? String(data.by).slice(0, 24) : '',
      seconds: Math.floor(Number(data.seconds) || 0),
      record: peakMass > bestAtStart && bestAtStart > 0,
    };
    gameOver = true;
    deadTimer = 0;
    joinWait = 0;
    playing = false;
    clearInput();
    sound.gameover?.();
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
    const span = to.t - from.t || 1;
    const blend = to === from ? 0 : Math.max(0, Math.min(1, (renderT - from.t) / span));
    const byId = (list) => new Map(list.map((row) => [row[0], row]));
    const cellA = byId(from.c);
    const cellB = byId(to.c);
    for (const c of cells) {
      const a = cellA.get(c.id);
      if (!a) continue;
      const b = cellB.get(c.id) || a;
      c.x = a[2] + (b[2] - a[2]) * blend;
      c.y = a[3] + (b[3] - a[3]) * blend;
      c.mass = a[4] + (b[4] - a[4]) * blend;
      c.r = massToR(c.mass);
      c.vx = (b[2] - a[2]) / span;
      c.vy = (b[3] - a[3]) / span;
    }
    // Viruses and ejected blobs glide; a popped virus reappears elsewhere without sliding.
    for (const [list, a0, b0] of [[viruses, from.v, to.v], [ejected, from.j, to.j]]) {
      const ma = byId(a0);
      const mb = byId(b0);
      for (const o of list) {
        const a = ma.get(o.id);
        if (!a) continue;
        let b = mb.get(o.id) || a;
        if (Math.hypot(b[1] - a[1], b[2] - a[2]) > 300) b = a;
        o.x = a[1] + (b[1] - a[1]) * blend;
        o.y = a[2] + (b[2] - a[2]) * blend;
      }
    }
    for (const v of viruses) v.rot += 0.45 * dt;

    playerOwner = owners.find((o) => o.isPlayer) || { id: -1, name: 'DU', color: '#56c2f0', isPlayer: true };
    const mine = getOwnerCells(playerOwner.id);
    const status = from.h.find((row) => row[0] === playerOwner.id);
    shield = status?.[1] ? 2 : 0;

    if (mine.length && !gameOver) {
      const cent = getOwnerCentroid(mine);
      if (!playing) {
        playing = true;
        cam.x = cent.x;
        cam.y = cent.y;
        heardMass = cent.mass;
        joinWait = 0;
      }
      started = true;
      missing = 0;
      cellsEaten = status?.[2] || 0;
      if (cent.mass - heardMass > 8) sound.powerup?.();
      else if (cent.mass - heardMass > 4) sound.score?.();
      heardMass = cent.mass;
      updateCamera(dt);
    } else {
      // Gone from the arena but the death message never came.
      if (playing && !gameOver) {
        missing += dt;
        if (missing > 1.5) guestDied({ mass: lastMass, rank: lastRank });
      }
      if (!gameOver) followLeader(dt);
    }

    if (joinWait > 0 && !mine.length) {
      joinWait -= dt;
      if (joinWait <= 0) requestJoin();
    }
    sendInput(dt, mine);
  }

  function steerOffset(mine) {
    const cent = getOwnerCentroid(mine);
    const t = getPlayerTargetWorld(mine);
    return { x: Math.round(t.x - cent.x), y: Math.round(t.y - cent.y) };
  }

  function sendInput(dt, mine) {
    inputWait -= dt;
    idle += dt;
    if (inputWait > 0 || !mine.length || gameOver) return;
    const msg = { ...steerOffset(mine), e: ejectKey || ejectPointer !== null ? 1 : 0 };
    const text = `${msg.x},${msg.y},${msg.e}`;
    if (text === sentInput && idle < 0.6) return;
    sentInput = text;
    idle = 0;
    inputWait = 0.07;
    net.send('ag:in', msg, hostId());
  }

  function sendAction(k) {
    const mine = getOwnerCells(playerOwner.id);
    if (!mine.length) return;
    const cent = getOwnerCentroid(mine);
    const t = aimPoint(mine);
    net.send('ag:act', { k, x: Math.round(t.x - cent.x), y: Math.round(t.y - cent.y) }, hostId());
  }

  function startGuest() {
    offs.push(net.on('ag:full', onFull), net.on('ag:s', onSnapshot), net.on('ag:dead', onDead));
    setupCanvas();
    bestAtStart = Number(getBest?.() || 0);
    playerOwner = { id: -1, name: 'DU', color: '#56c2f0', isPlayer: true };
    cam.x = 0;
    cam.y = 0;
    cam.zoom = 0.6 * viewScale;
    resync();
  }

  function clearInput() {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
    ejectKey = false;
    ejectPointer = null;
    splitPointer = null;
    stick.id = null;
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
    cellsEaten = 0;
    peakMass = 32;
    lastScore = -1;
    eatenBy = '';
    steerMode = 'none';
    bestAtStart = Number(getBest?.() || 0);
    clearInput();
    begin();
    return true;
  }

  const onPointerMove = (e) => {
    if (paused) return;
    const p = pointerToCanvas(e, canvas, W, H);
    if (e.pointerType === 'mouse') {
      pointerCanvas = p;
      steerMode = 'mouse';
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
    if (d > 7) {
      const throttle = Math.min(1, d / 36);
      touchDir = { x: (dx / d) * throttle, y: (dy / d) * throttle };
      aimDir = { x: dx / d, y: dy / d };
      steerMode = 'touch';
    }
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    if (paused) return;
    const touch = e.pointerType !== 'mouse';
    if (touch) touchUI = true;
    if (gameOver) {
      if (!retry()) return;
    } else {
      begin();
    }
    const p = pointerToCanvas(e, canvas, W, H);
    if (!touch) {
      pointerCanvas = p;
      steerMode = 'mouse';
      if (e.button === 2) ejectMassFromPlayer();
      return;
    }
    const { split, eject } = touchButtons();
    const on = (b) => Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 8;
    if (on(split)) {
      splitPointer = e.pointerId;
      splitPlayer();
    } else if (on(eject)) {
      ejectPointer = e.pointerId;
      pressEject();
    } else if (stick.id === null) {
      stick.id = e.pointerId;
      stick.ox = stick.x = p.x;
      stick.oy = stick.y = p.y;
    }
  };

  const onPointerUp = (e) => {
    if (e.pointerId === splitPointer) splitPointer = null;
    if (e.pointerId === ejectPointer) ejectPointer = null;
    if (e.pointerId === stick.id) stick.id = null;
  };

  const onContextMenu = (e) => {
    e.preventDefault();
  };

  const ARROWS = { arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down' };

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
    if (ARROWS[k]) {
      e.preventDefault();
      begin();
      keys[ARROWS[k]] = true;
      const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      const len = Math.hypot(x, y);
      if (len) aimDir = { x: x / len, y: y / len };
      keyDir = { x, y };
      steerMode = 'keys';
    } else if (k === ' ') {
      e.preventDefault();
      if (!started) begin();
      else if (!e.repeat) splitPlayer();
    } else if (k === 'w') {
      e.preventDefault();
      begin();
      if (!e.repeat) pressEject();
      ejectKey = true;
    } else if (k === 'enter' && !started) {
      e.preventDefault();
      begin();
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (ARROWS[k]) keys[ARROWS[k]] = false;
    else if (k === 'w') ejectKey = false;
  };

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
