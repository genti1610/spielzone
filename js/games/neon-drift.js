// Neon Drift — True perspective highway projection, biome shifts, moving blockers & shield pickups
export function mountNeonDrift(container, { onScore, sound }) {
  const W = 740;
  const H = 460;
  const HORIZON_Y = 128;
  const PLAYER_Z = 0.08; // 0 = bottom camera plane, 1 = horizon

  const BIOMES = [
    { name: 'Cyber', skyTop: '#07111e', skyBot: '#10243d', sun: '#5eead4', road: '#101827', accent: '#5eead4', obs: '#f43f5e' },
    { name: 'Sunset', skyTop: '#1c0b24', skyBot: '#3d1532', sun: '#fb7185', road: '#1a1122', accent: '#f472b6', obs: '#fb923c' },
    { name: 'Volt', skyTop: '#131609', skyBot: '#29240f', sun: '#fbbf24', road: '#161611', accent: '#fbbf24', obs: '#f43f5e' },
    { name: 'Redline', skyTop: '#1d080a', skyBot: '#330c12', sun: '#ef4444', road: '#1a0c0f', accent: '#fb7185', obs: '#facc15' },
  ];

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Shared projection: z in [0..1] (0=near camera, 1=horizon), lane in [-1..1]
  function project(lane, z) {
    const persp = 1 / (1 + z * 4.8); // smooth non-linear perspective
    const y = HORIZON_Y + (H - HORIZON_Y) * persp;
    const roadHalfW = 310 * persp;
    const x = W / 2 + lane * (roadHalfW * 0.68);
    return { x, y, scale: persp, roadHalfW };
  }

  let laneIdx = 1; // 0, 1, 2
  let playerLane = 0; // smoothed -1..1
  let prevLane = 0;
  let speed = 0.52; // z units per second
  let score = 0;
  let level = 1;
  let combo = 1;
  let hasShield = false;
  let dashTimer = 0;
  let dashCooldown = 0;
  let scrollZ = 0;
  let shake = 0;

  let items = []; // { kind: 'wall'|'mover'|'orb'|'shield', lane, z, dir }
  let spawnTimer = 0.6;
  let orbTimer = 0.8;
  let particles = [];
  let stars = [];
  let paused = false;
  let gameOver = false;
  let rafId = 0;
  let lastTime = 0;

  stars = Array.from({ length: 42 }, () => ({
    x: Math.random() * W,
    y: Math.random() * (HORIZON_Y - 6),
    r: 0.7 + Math.random() * 1.4,
    a: 0.25 + Math.random() * 0.65,
  }));

  function burst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 220;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, color });
    }
  }

  function restart() {
    laneIdx = 1;
    playerLane = 0;
    prevLane = 0;
    speed = 0.52;
    score = 0;
    level = 1;
    combo = 1;
    hasShield = false;
    dashTimer = 0;
    dashCooldown = 0;
    items = [];
    particles = [];
    spawnTimer = 0.6;
    orbTimer = 0.9;
    shake = 0;
    gameOver = false;
    onScore(0);
  }

  function shiftLane(dir) {
    if (gameOver || paused) return;
    const next = Math.max(0, Math.min(2, laneIdx + dir));
    if (next !== laneIdx) {
      laneIdx = next;
      sound.click();
    }
  }

  function triggerDash() {
    if (gameOver) { restart(); return; }
    if (paused || dashCooldown > 0) return;
    dashTimer = 0.36;
    dashCooldown = 1.9;
    const p = project(playerLane, PLAYER_Z);
    burst(p.x, p.y - 10, '#5eead4', 18);
    sound.powerup();
  }

  function update(dt) {
    if (paused || gameOver) return;
    level = 1 + Math.floor(score / 850);
    const mult = dashTimer > 0 ? 1.55 : 1;
    speed = Math.min(1.45, 0.52 * Math.pow(1.07, level - 1));
    scrollZ = (scrollZ + speed * mult * dt * 2.5) % 1;

    score += dt * 42 * combo * mult;
    onScore(Math.floor(score));

    dashTimer = Math.max(0, dashTimer - dt);
    dashCooldown = Math.max(0, dashCooldown - dt);
    shake = Math.max(0, shake - dt * 28);

    const targetLane = laneIdx - 1;
    prevLane = playerLane;
    playerLane += (targetLane - playerLane) * Math.min(1, dt * 15);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const twoBlocked = level >= 2 && Math.random() < Math.min(0.5, 0.24 + level * 0.05);
      const pool = [-1, 0, 1];
      const count = twoBlocked ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const l = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        const isMover = level >= 3 && count === 1 && Math.random() < 0.35;
        items.push({ kind: isMover ? 'mover' : 'wall', lane: l, z: 1.0, dir: l === 1 ? -1 : 1 });
      }
      spawnTimer = Math.max(0.42, 1.05 * Math.pow(0.92, level - 1));
    }

    orbTimer -= dt;
    if (orbTimer <= 0) {
      const isShield = !hasShield && Math.random() < 0.14;
      items.push({ kind: isShield ? 'shield' : 'orb', lane: Math.floor(Math.random() * 3) - 1, z: 1.0, dir: 0 });
      orbTimer = 1.2 + Math.random() * 0.8;
    }

    const pProj = project(playerLane, PLAYER_Z);

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.z -= speed * mult * dt;
      if (it.kind === 'mover' && it.z < 0.82 && it.z > 0.25) {
        it.lane += it.dir * dt * 0.9;
        if (it.lane > 1) { it.lane = 1; it.dir = -1; }
        if (it.lane < -1) { it.lane = -1; it.dir = 1; }
      }

      if (Math.abs(it.z - PLAYER_Z) < 0.06 && Math.abs(it.lane - playerLane) < 0.42) {
        if (it.kind === 'orb') {
          combo = Math.min(8, combo + 1);
          score += 80 * combo;
          burst(pProj.x, pProj.y - 12, '#fbbf24', 12);
          sound.score();
          items.splice(i, 1);
          continue;
        }
        if (it.kind === 'shield') {
          hasShield = true;
          burst(pProj.x, pProj.y - 12, '#38bdf8', 16);
          sound.powerup();
          items.splice(i, 1);
          continue;
        }
        if (dashTimer > 0) {
          score += 120;
          shake = 6;
          burst(pProj.x, pProj.y - 12, '#f43f5e', 16);
          sound.hit();
          items.splice(i, 1);
          continue;
        }
        if (hasShield) {
          hasShield = false;
          shake = 8;
          burst(pProj.x, pProj.y - 12, '#38bdf8', 22);
          sound.hit();
          items.splice(i, 1);
          continue;
        }
        gameOver = true;
        shake = 12;
        burst(pProj.x, pProj.y - 12, '#f43f5e', 28);
        sound.gameover();
        items.splice(i, 1);
        continue;
      }

      if (it.z < -0.15) items.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function draw() {
    const bio = BIOMES[(level - 1) % BIOMES.length];
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    sky.addColorStop(0, bio.skyTop);
    sky.addColorStop(1, bio.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y);

    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#fff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // Retro horizon sun
    ctx.fillStyle = bio.sun;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(W / 2, HORIZON_Y, 46, Math.PI, 0);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Ground plane
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

    // Road polygon using EXACT same projection
    const farL = project(-1.45, 1);
    const farR = project(1.45, 1);
    const nearL = project(-1.45, 0);
    const nearR = project(1.45, 0);

    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fillStyle = bio.road;
    ctx.fill();

    // Horizontal perspective grid bands
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const z = ((i + (1 - scrollZ)) / 10);
      if (z < 0 || z > 1) continue;
      const l = project(-1.45, z);
      const r = project(1.45, z);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
    }

    // Road edges & lane dividers
    ctx.strokeStyle = bio.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y); ctx.lineTo(nearL.x, nearL.y);
    ctx.moveTo(farR.x, farR.y); ctx.lineTo(nearR.x, nearR.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    for (const laneEdge of [-0.5, 0.5]) {
      const f = project(laneEdge, 1);
      const n = project(laneEdge, 0);
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();
    }

    // Sort items far-to-near for true depth overlap
    const sorted = [...items].sort((a, b) => b.z - a.z);
    for (const it of sorted) {
      if (it.z < 0 || it.z > 1) continue;
      const p = project(it.lane, it.z);
      if (it.kind === 'orb' || it.kind === 'shield') {
        const r = Math.max(4, 18 * p.scale);
        ctx.fillStyle = it.kind === 'shield' ? '#38bdf8' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(p.x, p.y - r * 1.4, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const w = Math.max(10, 128 * p.scale);
        const h = Math.max(6, 44 * p.scale);
        ctx.fillStyle = it.kind === 'mover' ? '#a78bfa' : bio.obs;
        ctx.beginPath();
        ctx.roundRect(p.x - w / 2, p.y - h, w, h, Math.max(2, 6 * p.scale));
        ctx.fill();
      }
    }

    // Player ship with smooth banking tilt
    const pp = project(playerLane, PLAYER_Z);
    const tilt = Math.max(-0.35, Math.min(0.35, (playerLane - prevLane) * 8));
    ctx.save();
    ctx.translate(pp.x, pp.y - 14);
    ctx.rotate(tilt);

    if (hasShield) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = dashTimer > 0 ? '#a78bfa' : bio.accent;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(26, 16);
    ctx.lineTo(0, 7);
    ctx.lineTo(-26, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.35);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // HUD
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`Zone ${level} (${bio.name}) · ×${combo}`, 18, 28);

    const ready = 1 - Math.min(1, dashCooldown / 1.9);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(18, 40, 110, 6);
    ctx.fillStyle = ready >= 1 ? bio.accent : '#a78bfa';
    ctx.fillRect(18, 40, 110 * ready, 6);

    if (gameOver) {
      ctx.fillStyle = 'rgba(7,9,13,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 36px system-ui, sans-serif';
      ctx.fillText('CRASH', W / 2, H / 2 - 18);
      ctx.fillStyle = bio.accent;
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Score: ${Math.floor(score)} · Zone ${level}`, W / 2, H / 2 + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText('Klick oder Leertaste für Neustart', W / 2, H / 2 + 48);
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { e.preventDefault(); shiftLane(-1); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); shiftLane(1); }
    else if (k === ' ' || k === 'arrowup' || k === 'w') { e.preventDefault(); triggerDash(); }
    else if (gameOver && k === 'enter') restart();
  };
  const onPointerDown = (e) => {
    if (gameOver) { restart(); return; }
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    if (rx < 0.36) shiftLane(-1);
    else if (rx > 0.64) shiftLane(1);
    else triggerDash();
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => { paused = v; },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
