// Agar.io Cell Arena — 4000x4000 lab grid, multi-cell split (up to 16) & merge timers, W mass eject, 3D spiky viruses & 26 smart AI cells
import {
  createHiDPICanvas,
  pointerToCanvas,
  draw3DSphere,
  drawOverlayCard,
} from './engine.js';

export function mountAgarArena(container, { onScore, getBest, sound }) {
  const W = 860;
  const H = 540;
  const WORLD_SIZE = 4000;
  const HALF = WORLD_SIZE / 2; // -2000..+2000
  const MAX_CELLS_PER_OWNER = 16;
  const AI_COUNT = 26;
  const PELLET_TARGET = 540;
  const VIRUS_COUNT = 18;

  const { canvas, ctx } = createHiDPICanvas(container, W, H);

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
  let pointerCanvas = { x: W * 0.5, y: H * 0.5 };
  let pointerActive = false;
  let keyDir = { x: 0, y: 0 };
  let keys = { up: false, down: false, left: false, right: false };
  let peakMass = 32;
  let cellsEaten = 0;
  let paused = false;
  let gameOver = false;
  let time = 0;
  let nextId = 1;
  let rafId = 0;
  let lastTime = 0;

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
      return {
        x: cent.x + kx * 320,
        y: cent.y + ky * 320,
      };
    }
    if (pointerActive) {
      return {
        x: cam.x + (pointerCanvas.x - W * 0.5) / cam.zoom,
        y: cam.y + (pointerCanvas.y - H * 0.5) / cam.zoom,
      };
    }
    return { x: cent.x + keyDir.x * 200, y: cent.y + keyDir.y * 200 };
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
    const pCells = getOwnerCells(playerOwner.id);
    if (!pCells.length) return;
    const target = getPlayerTargetWorld(pCells);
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
        color: playerOwner.color,
        sourceCellId: c.id,
        grace: 0.22,
      });
      fired = true;
    }

    if (fired) {
      sound.click?.();
    }
  }

  function burstCellOnVirus(cell, virus) {
    const owner = owners.find((o) => o.id === cell.ownerId);
    const currentOwned = getOwnerCells(cell.ownerId).length;
    const slots = MAX_CELLS_PER_OWNER - currentOwned;

    // Bonus mass from consuming virus
    cell.mass += 40;
    spawnBurstParticles(virus.x, virus.y, '#4ade80', 20);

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
      color: '#5eead4',
      isPlayer: true,
      aiTimer: 0,
      aiTargetX: 0,
      aiTargetY: 0,
      aiSplitCooldown: 0,
      respawnTimer: 0,
    };
    owners.push(playerOwner);
    spawnCell(playerOwner.id, 0, 0, 32);

    cam.x = 0;
    cam.y = 0;
    cam.zoom = 0.94;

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
      };
      owners.push(o);
      const pt = randomWorldPos(160, true);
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

    onScore(32);
  }

  function updateAI(owner, myCells, dt) {
    owner.aiTimer -= dt;
    if (owner.aiSplitCooldown > 0) owner.aiSplitCooldown -= dt;
    if (owner.aiTimer > 0) return;

    owner.aiTimer = 0.20 + Math.random() * 0.16;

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

    for (let i = 0; i < cells.length; i++) {
      const other = cells[i];
      if (other.ownerId === owner.id) continue;
      const dx = other.x - lead.x;
      const dy = other.y - lead.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 540) continue;

      if (other.mass > lead.mass * 1.15) {
        // Predator >15% larger: flee!
        const urgency = (other.r + 220) / Math.max(25, dist);
        threatX -= (dx / Math.max(1, dist)) * urgency;
        threatY -= (dy / Math.max(1, dist)) * urgency;
        hasThreat = true;
      } else if (lead.mass > other.mass * 1.18) {
        const val = other.mass / (dist + 45);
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
        const dist = Math.hypot(dx, dy);
        const safeDist = lead.r + v.r + 75;
        if (dist < safeDist) {
          threatX -= (dx / Math.max(1, dist)) * 3.5;
          threatY -= (dy / Math.max(1, dist)) * 3.5;
          hasThreat = true;
        }
      }
    }

    if (hasThreat) {
      owner.aiTargetX = clampWorld(lead.x + threatX * 320, 90);
      owner.aiTargetY = clampWorld(lead.y + threatY * 320, 90);
      return;
    }

    if (bestPrey) {
      const prey = bestPrey.cell;
      owner.aiTargetX = prey.x;
      owner.aiTargetY = prey.y;

      // Tactical split-kill lunge if AI is >2.5x larger and prey is within lunge range
      if (
        owner.aiSplitCooldown <= 0 &&
        myCells.length <= 2 &&
        lead.mass >= 76 &&
        lead.mass > prey.mass * 2.55 &&
        bestPrey.dist < lead.r + 195
      ) {
        owner.aiSplitCooldown = 7.5 + Math.random() * 4;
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

  function update(dt) {
    time += dt;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-4.0 * dt);
      p.vy *= Math.exp(-4.0 * dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (paused) return;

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

    // Determine targets & respawn dead AI owners
    for (let i = 0; i < owners.length; i++) {
      const o = owners[i];
      const myCells = byOwner.get(o.id) || [];

      if (myCells.length === 0) {
        if (o.isPlayer) {
          if (!gameOver) {
            gameOver = true;
            sound.gameover?.();
          }
        } else {
          o.respawnTimer -= dt;
          if (o.respawnTimer <= 0) {
            o.respawnTimer = 2.5;
            const pt = randomWorldPos(180, true);
            const newMass = Math.random() < 0.2 ? 75 + Math.random() * 80 : 24 + Math.random() * 30;
            spawnCell(o.id, pt.x, pt.y, newMass);
          }
        }
        continue;
      }

      let tx = o.aiTargetX;
      let ty = o.aiTargetY;
      if (o.isPlayer) {
        const tgt = getPlayerTargetWorld(myCells);
        tx = tgt.x;
        ty = tgt.y;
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
          predator.mass += prey.mass;
          predator.r = massToR(predator.mass);
          eatenCellIds.add(prey.id);

          const predOwner = owners.find((o) => o.id === predator.ownerId);
          const preyOwner = owners.find((o) => o.id === prey.ownerId);
          spawnBurstParticles(prey.x, prey.y, preyOwner ? preyOwner.color : '#ffffff', 12);

          if (predOwner && predOwner.isPlayer) {
            cellsEaten++;
            sound.powerup?.();
          } else if (preyOwner && preyOwner.isPlayer) {
            sound.hit?.();
          }
        }
      }
    }
    if (eatenCellIds.size > 0) {
      cells = cells.filter((c) => !eatenCellIds.has(c.id));
    }

    // Update Player Score & Smooth Bounding-Box Camera
    if (playerOwner) {
      const pCells = getOwnerCells(playerOwner.id);
      if (pCells.length > 0) {
        const cent = getOwnerCentroid(pCells);
        const totalMass = Math.floor(cent.mass);
        if (totalMass > peakMass) peakMass = totalMass;
        onScore(totalMass);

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
        const zoomX = W / Math.max(420, spanX * 1.45 + 360);
        const zoomY = H / Math.max(300, spanY * 1.45 + 240);
        const targetZoom = Math.max(0.24, Math.min(1.02, Math.min(zoomX, zoomY)));

        const posLerp = 1 - Math.exp(-6.0 * dt);
        const zoomLerp = 1 - Math.exp(-3.4 * dt);
        cam.x += (cent.x - cam.x) * posLerp;
        cam.y += (cent.y - cam.y) * posLerp;
        cam.zoom += (targetZoom - cam.zoom) * zoomLerp;
      }
    }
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

    // Crisp Name & Mass label
    if (r >= 13) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const nameSize = Math.max(10, Math.min(26, r * 0.42));
      ctx.font = `700 ${nameSize.toFixed(0)}px system-ui, -apple-system, sans-serif`;
      ctx.strokeStyle = 'rgba(5, 8, 15, 0.72)';
      ctx.lineWidth = 3;
      ctx.strokeText(owner.name, x, y - nameSize * 0.34);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(owner.name, x, y - nameSize * 0.34);

      const massSize = Math.max(9, Math.min(18, r * 0.3));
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
    const spikes = 20;
    const outerR = v.r * 1.13;
    const innerR = v.r * 0.93;

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.arc(v.x + 3, v.y + 4, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Spiky green serrated crown
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = v.rot + (Math.PI * i) / spikes;
      const rad = i % 2 === 0 ? outerR : innerR;
      const px = v.x + Math.cos(a) * rad;
      const py = v.y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#22c55e';
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Studio-lit 3D emerald core
    draw3DSphere(ctx, v.x, v.y, v.r * 0.8, '#16a34a', 0);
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

    // Top-left Player Mass & Cell Count Card
    ctx.fillStyle = 'rgba(13, 18, 28, 0.84)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 202, 64, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `MASSE · RANG ${pRank ? `#${pRank}/${totals.length}` : '—'}`,
      26,
      32
    );

    const curMass = pEntry ? Math.floor(pEntry.mass) : 0;
    ctx.fillStyle = '#5eead4';
    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(curMass.toLocaleString('de-DE'), 26, 60);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `${pEntry ? pEntry.count : 0}/${MAX_CELLS_PER_OWNER} ZELLEN`,
      204,
      60
    );
    ctx.textAlign = 'left';

    // Controls quick pill (bottom-left)
    ctx.fillStyle = 'rgba(13, 18, 28, 0.76)';
    ctx.beginPath();
    ctx.roundRect(14, H - 38, 236, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px system-ui, -apple-system, sans-serif';
    ctx.fillText('SPACE Teilen · W Masse werfen · Maus steuern', 23, H - 22);

    // Top-right Live Top-5 Leaderboard
    const lbW = 196;
    const lbH = 144;
    const lbX = W - lbW - 14;
    const lbY = 14;

    ctx.fillStyle = 'rgba(13, 18, 28, 0.84)';
    ctx.beginPath();
    ctx.roundRect(lbX, lbY, lbW, lbH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('TOP 5 LEADERBOARD', lbX + 12, lbY + 21);

    for (let i = 0; i < Math.min(5, totals.length); i++) {
      const entry = totals[i];
      const ry = lbY + 42 + i * 21;
      if (entry.owner.isPlayer) {
        ctx.fillStyle = 'rgba(94, 234, 212, 0.15)';
        ctx.beginPath();
        ctx.roundRect(lbX + 6, ry - 13, lbW - 12, 18, 5);
        ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#fbbf24' : entry.owner.isPlayer ? '#5eead4' : '#e2e8f0';
      ctx.font = `${entry.owner.isPlayer ? '700' : '500'} 12px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${i + 1}. ${entry.owner.name}`, lbX + 12, ry);

      ctx.textAlign = 'right';
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(String(Math.floor(entry.mass)), lbX + lbW - 12, ry);
      ctx.textAlign = 'left';
    }

    // Bottom-right Lab Grid Minimap
    const mapS = 104;
    const mapX = W - mapS - 14;
    const mapY = H - mapS - 14;

    ctx.fillStyle = 'rgba(11, 16, 25, 0.85)';
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapS, mapS, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)';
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
        ctx.fillStyle = '#5eead4';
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

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.085)';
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

    if (gameOver) {
      const best = Math.max(peakMass, Number(getBest?.() || 0));
      drawOverlayCard(ctx, W, H, {
        title: 'ABSORBIERT!',
        subtitle: `Peak Masse ${peakMass.toLocaleString('de-DE')} · Gefressen ${cellsEaten} · Best ${best.toLocaleString('de-DE')}`,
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
    pointerCanvas = pointerToCanvas(e, canvas, W, H);
    pointerActive = true;
  };

  const onPointerDown = (e) => {
    if (gameOver) {
      restart();
      return;
    }
    pointerCanvas = pointerToCanvas(e, canvas, W, H);
    pointerActive = true;
    if (e.button === 2) {
      e.preventDefault();
      ejectMassFromPlayer();
    }
  };

  const onContextMenu = (e) => {
    e.preventDefault();
  };

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (gameOver) {
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        restart();
      }
      return;
    }
    if (k === ' ') {
      e.preventDefault();
      if (!e.repeat && playerOwner && !paused) {
        const pCells = getOwnerCells(playerOwner.id);
        const tgt = getPlayerTargetWorld(pCells);
        splitOwner(playerOwner, tgt.x, tgt.y);
      }
    } else if (k === 'w') {
      e.preventDefault();
      ejectMassFromPlayer();
    } else if (k === 'arrowleft') {
      e.preventDefault();
      keys.left = true;
    } else if (k === 'arrowright') {
      e.preventDefault();
      keys.right = true;
    } else if (k === 'arrowup') {
      e.preventDefault();
      keys.up = true;
    } else if (k === 'arrowdown') {
      e.preventDefault();
      keys.down = true;
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft') keys.left = false;
    else if (k === 'arrowright') keys.right = false;
    else if (k === 'arrowup') keys.up = false;
    else if (k === 'arrowdown') keys.down = false;
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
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
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.remove();
    },
  };
}
