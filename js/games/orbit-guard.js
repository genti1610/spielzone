// Orbit Guard — 120Hz swept radial shield intersection, Perfect Parry reflection bolts & 3D planetary defense
import {
  createHiDPICanvas,
  pointerToCanvas,
  draw3DSphere,
  drawOverlayCard,
  isPortrait,
  isTouch,
} from './engine.js';

export function mountOrbitGuard(container, { onScore, getBest, sound }) {
  // Layout values are (re)computed by setupCanvas()
  let W = 680;
  let H = 480;
  let CX = W * 0.5;
  let CY = H * 0.5;
  let PLANET_R = 28;
  let SHIELD_R = 90;
  let spawnDist = 0;
  let portrait = false;
  const PULSE_BTN = { x: 0, y: 0, r: 34 };
  const THREATS = { 2: 'Neu: Pfeile und Sucher', 3: 'Neu: Splitter', 4: 'Neu: Panzerkometen' };
  const SHIELD_ARC = Math.PI * 0.46;
  const PARRY_CORE_HALF = SHIELD_ARC * 0.135; // Center ~25-28% of arc triggers Perfect Parry!
  const FIXED_DT = 1 / 120;

  let canvas = null;
  let ctx = null;

  let angle = -Math.PI * 0.5;
  let prevAngle = -Math.PI * 0.5;
  let targetAngle = null;
  let shieldOmega = 0;
  let parryFlash = 0;
  let keys = { left: false, right: false };

  let score = 0;
  let wave = 1;
  let lives = 3;
  let pulseCharge = 100;
  let pulseWave = 0;

  let enemies = [];
  let reflectedBolts = []; // Friendly plasma bolts reflected by Perfect Parry!
  let floatingPopups = [];
  let particles = [];
  let stars = [];

  let spawnTimer = 0.65;
  let elapsed = 0;
  let shake = 0;
  let started = false;
  let paused = false;
  let gameOver = false;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;
  let overTime = 0;
  let banner = null; // { title, sub, t }
  let aimId = null; // finger currently steering the shield

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpAngle(a0, a1, t) {
    return a0 + normAngle(a1 - a0) * t;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function burst(x, y, color, count = 12, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (55 + Math.random() * 210) * speedScale;
      const life = 0.34 + Math.random() * 0.14;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, maxLife: life, color });
    }
  }

  function addPopup(x, y, text, color = '#56c2f0') {
    floatingPopups.push({ x, y, text, color, life: 0.65, maxLife: 0.65 });
  }

  function triggerPulse() {
    if (paused) return;
    if (gameOver) {
      if (overTime > 0.6) restart();
      return;
    }
    if (!started) {
      started = true;
      sound.click();
      return;
    }
    if (pulseCharge < 100) return;

    pulseCharge = 0;
    pulseWave = PLANET_R;
    shake = 8;
    sound.powerup();

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (Math.hypot(en.x - CX, en.y - CY) < 235) {
        burst(en.x, en.y, '#56c2f0', 11);
        score += 18;
        enemies.splice(i, 1);
      }
    }
    onScore(score);
  }

  function spawnEnemy() {
    const a = Math.random() * Math.PI * 2;
    const dist = spawnDist;
    const baseSpeed = (portrait ? 116 : 126) * Math.pow(1.075, wave - 1);
    const r = Math.random();

    let kind = 'meteor';
    let speed = baseSpeed;
    let rad = 11;
    let hp = 1;
    let orbitOmega = 0;

    if (r < 0.12) {
      kind = 'gold';
      speed = baseSpeed * 1.08;
      rad = 9.5;
    } else if (wave >= 2 && r < 0.30) {
      kind = 'dart';
      speed = baseSpeed * 1.56;
      rad = 8.5;
    } else if (wave >= 2 && r < 0.46) {
      // Curving orbital seeker spirals tangentially while closing in!
      kind = 'seeker';
      speed = baseSpeed * 0.96;
      rad = 10;
      orbitOmega = (Math.random() < 0.5 ? 1 : -1) * (0.95 + Math.min(0.65, wave * 0.08));
    } else if (wave >= 3 && r < 0.62) {
      kind = 'splitter';
      speed = baseSpeed * 0.9;
      rad = 13.5;
    } else if (wave >= 4 && r < 0.76) {
      kind = 'comet';
      speed = baseSpeed * 0.75;
      rad = 15.5;
      hp = 2;
    }

    const sx = CX + Math.cos(a) * dist;
    const sy = CY + Math.sin(a) * dist;
    enemies.push({
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      speed,
      r: rad,
      kind,
      hp,
      maxHp: hp,
      orbitOmega,
      trail: [],
    });
  }

  function setupCanvas() {
    portrait = isPortrait(container);
    const w = portrait ? 420 : 680;
    const h = portrait
      ? Math.round(clamp((420 * container.clientHeight) / Math.max(1, container.clientWidth), 560, 780))
      : 480;
    if (canvas && w === W && h === H) return;
    unbindCanvas();
    W = w;
    H = h;
    CX = W * 0.5;
    CY = portrait ? Math.round((H - 100) * 0.5 + 34) : H * 0.5;
    PLANET_R = portrait ? 26 : 28;
    SHIELD_R = portrait ? 84 : 90;
    spawnDist = portrait ? 320 : Math.hypot(W * 0.5, H * 0.5) + 26;
    PULSE_BTN.r = portrait ? 40 : 34;
    PULSE_BTN.x = portrait ? W * 0.5 : W - 52;
    PULSE_BTN.y = portrait ? H - 54 : H - 52;
    stars = Array.from({ length: 64 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.7 + Math.random() * 1.5,
      a: 0.2 + Math.random() * 0.65,
    }));
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);
    canvas.addEventListener('contextmenu', onContextMenu);
  }

  function unbindCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerEnd);
    canvas.removeEventListener('pointercancel', onPointerEnd);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.remove();
    canvas = null;
  }

  function restart() {
    setupCanvas();
    overTime = 0;
    banner = null;
    aimId = null;
    score = 0;
    wave = 1;
    lives = 3;
    pulseCharge = 100;
    pulseWave = 0;
    angle = -Math.PI * 0.5;
    prevAngle = angle;
    targetAngle = null;
    shieldOmega = 0;
    parryFlash = 0;
    enemies = [];
    reflectedBolts = [];
    floatingPopups = [];
    particles = [];
    spawnTimer = 0.45;
    elapsed = 0;
    shake = 0;
    started = false;
    gameOver = false;
    accumulator = 0;
    onScore(0);
  }

  function spawnReflectedBolt(ix, iy, outAngle, isSuper = false) {
    const sp = isSuper ? 610 : 540;
    reflectedBolts.push({
      x: ix,
      y: iy,
      prevX: ix,
      prevY: iy,
      vx: Math.cos(outAngle) * sp,
      vy: Math.sin(outAngle) * sp,
      r: isSuper ? 11 : 9.5,
      color: isSuper ? '#fbbf24' : '#56c2f0',
      trail: [],
    });
  }

  function physicsStep(dt) {
    prevAngle = angle;
    for (const en of enemies) {
      en.prevX = en.x;
      en.prevY = en.y;
    }
    for (const fb of reflectedBolts) {
      fb.prevX = fb.x;
      fb.prevY = fb.y;
    }

    shake = Math.max(0, shake - dt * 26);
    parryFlash = Math.max(0, parryFlash - dt * 5);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingPopups.length - 1; i >= 0; i--) {
      const fp = floatingPopups[i];
      fp.y -= 28 * dt;
      fp.life -= dt;
      if (fp.life <= 0) floatingPopups.splice(i, 1);
    }

    // Rotate shield smoothly via keyboard or pointer tracking
    if (keys.left || keys.right) {
      targetAngle = null;
      if (keys.left) angle = normAngle(angle - dt * 5.9);
      if (keys.right) angle = normAngle(angle + dt * 5.9);
    } else if (targetAngle !== null) {
      const diff = normAngle(targetAngle - angle);
      angle = normAngle(angle + diff * Math.min(1, dt * 34));
    }

    const instOmega = normAngle(angle - prevAngle) / dt;
    shieldOmega = shieldOmega * 0.5 + instOmega * 0.5;

    if (gameOver) overTime += dt;
    if (!started || gameOver) return;

    if (banner) {
      banner.t -= dt;
      if (banner.t <= 0) banner = null;
    }
    elapsed += dt;
    const nextWave = 1 + Math.floor(elapsed / 16);
    if (nextWave > wave) {
      wave = nextWave;
      banner = { title: `Welle ${wave}`, sub: THREATS[wave] || 'Schneller und dichter', t: 2 };
      sound.powerup();
    }

    if (pulseWave > 0) {
      pulseWave += dt * 580;
      if (pulseWave > 270) pulseWave = 0;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      if (wave >= 4 && Math.random() < 0.34) spawnEnemy();
      spawnTimer = Math.max(0.27, 0.92 * Math.pow(0.9, wave - 1));
    }

    // Advance friendly Perfect-Parry plasma bolts & check enemy interceptions
    for (let i = reflectedBolts.length - 1; i >= 0; i--) {
      const fb = reflectedBolts[i];
      fb.trail.push({ x: fb.x, y: fb.y });
      if (fb.trail.length > 9) fb.trail.shift();

      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;

      let consumed = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const en = enemies[j];
        if (Math.hypot(en.x - fb.x, en.y - fb.y) <= en.r + fb.r + 5) {
          burst(en.x, en.y, fb.color, 18, 1.15);
          score += 35;
          pulseCharge = Math.min(100, pulseCharge + 10);
          addPopup(en.x, en.y - 8, '+35', fb.color);
          onScore(score);
          sound.hitmarker();
          enemies.splice(j, 1);
          // Super bolts pierce; standard bolts detonate on first kill
          if (fb.r < 10.5) {
            consumed = true;
            break;
          }
        }
      }

      if (consumed || fb.x < -40 || fb.x > W + 40 || fb.y < -40 || fb.y > H + 40) {
        reflectedBolts.splice(i, 1);
      }
    }

    // Update Enemies with Swept Radial Segment Intersection against Shield!
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      en.trail.push({ x: en.x, y: en.y });
      if (en.trail.length > (en.kind === 'seeker' || en.kind === 'comet' ? 11 : 6)) en.trail.shift();

      const prevDx = en.x - CX;
      const prevDy = en.y - CY;
      const prevDist = Math.hypot(prevDx, prevDy);

      if (en.kind === 'seeker' && prevDist > SHIELD_R * 0.6) {
        // Spiral inward: radial inward step + tangential orbital velocity
        const theta = Math.atan2(prevDy, prevDx) + en.orbitOmega * dt * (145 / Math.max(80, prevDist));
        const nextDist = Math.max(0, prevDist - en.speed * dt);
        en.x = CX + Math.cos(theta) * nextDist;
        en.y = CY + Math.sin(theta) * nextDist;
      } else {
        const invD = 1 / Math.max(0.001, prevDist);
        en.x -= prevDx * invD * en.speed * dt;
        en.y -= prevDy * invD * en.speed * dt;
      }

      const currDist = Math.hypot(en.x - CX, en.y - CY);
      const hitShellOuter = SHIELD_R + en.r + 4;
      const hitShellInner = SHIELD_R - 10;

      // Swept radial segment check: catches ANY fast dart crossing from >= SHIELD_R-10 to <= SHIELD_R+r
      const crossedShield = prevDist >= hitShellInner && currDist <= hitShellOuter;

      if (crossedShield) {
        // Exact parametric crossing fraction t in [0..1] where radial distance hit SHIELD_R + en.r * 0.35
        const targetR = SHIELD_R + en.r * 0.35;
        const denom = Math.max(0.0001, prevDist - currDist);
        const t = clamp((prevDist - targetR) / denom, 0, 1);
        const ix = en.prevX + (en.x - en.prevX) * t;
        const iy = en.prevY + (en.y - en.prevY) * t;
        const ea = Math.atan2(iy - CY, ix - CX);
        const shieldAtHit = lerpAngle(prevAngle, angle, t);
        const angOffset = normAngle(ea - shieldAtHit);
        const angularPad = Math.atan2(en.r + 4, SHIELD_R);

        if (Math.abs(angOffset) <= SHIELD_ARC * 0.5 + angularPad) {
          // Determine Perfect Parry:
          // 1) Impact within center 25% sweet-spot of shield arc, OR
          // 2) Active shield sweep moving briskly into/across the meteor!
          const activeSweepIntoMeteor =
            Math.abs(shieldOmega) >= 3.1 &&
            (angOffset * shieldOmega >= -0.04 || Math.abs(angOffset) <= SHIELD_ARC * 0.32);
          const isPerfectParry = Math.abs(angOffset) <= PARRY_CORE_HALF || activeSweepIntoMeteor;

          if (!isPerfectParry && en.kind === 'comet' && en.hp > 1) {
            // Normal block on armored comet chips outer armor & knocks it back
            en.hp -= 1;
            en.x = CX + Math.cos(ea) * (SHIELD_R + en.r + 52);
            en.y = CY + Math.sin(ea) * (SHIELD_R + en.r + 52);
            en.prevX = en.x;
            en.prevY = en.y;
            burst(ix, iy, '#cbd5e1', 10);
            sound.hit();
            continue;
          }

          if (!isPerfectParry && en.kind === 'splitter') {
            for (const off of [-0.46, 0.46]) {
              const na = ea + off;
              const sx = CX + Math.cos(na) * (SHIELD_R + 72);
              const sy = CY + Math.sin(na) * (SHIELD_R + 72);
              enemies.push({
                x: sx,
                y: sy,
                prevX: sx,
                prevY: sy,
                speed: en.speed * 1.16,
                r: 8,
                kind: 'dart',
                hp: 1,
                maxHp: 1,
                orbitOmega: 0,
                trail: [],
              });
            }
          }

          if (en.kind === 'gold') {
            score += isPerfectParry ? 65 : 45;
            pulseCharge = Math.min(100, pulseCharge + 28);
            if (lives < 3 && Math.random() < 0.3) lives += 1;
            burst(ix, iy, '#fbbf24', 18);
            sound.powerup();
          } else if (isPerfectParry) {
            score += 30;
            pulseCharge = Math.min(100, pulseCharge + 18);
            burst(ix, iy, '#fef08a', 16, 1.2);
            sound.hitmarker();
            sound.score();
          } else {
            score += en.kind === 'comet' ? 35 : 15;
            pulseCharge = Math.min(100, pulseCharge + 11);
            burst(ix, iy, '#56c2f0', 11);
            sound.score();
          }

          if (isPerfectParry) {
            parryFlash = 1;
            shake = Math.max(shake, 4);
            // Reflect outward along specular/aimed radial bounce vector!
            const reflectAngle = ea + clamp(angOffset * 0.55 + shieldOmega * 0.035, -0.45, 0.45);
            spawnReflectedBolt(
              CX + Math.cos(ea) * (SHIELD_R + 8),
              CY + Math.sin(ea) * (SHIELD_R + 8),
              reflectAngle,
              en.kind === 'gold' || en.kind === 'comet'
            );
            addPopup(ix, iy - 10, 'PARRY!', '#fde047');
          }

          onScore(score);
          enemies.splice(i, 1);
          continue;
        }
      }

      // Planet core impact check
      if (currDist <= PLANET_R + en.r - 2) {
        lives -= 1;
        shake = 13;
        burst(en.x, en.y, '#f43f5e', 24, 1.15);
        enemies.splice(i, 1);
        if (lives <= 0) {
          gameOver = true;
          sound.gameover();
          return;
        }
        sound.hit();
      }
    }
  }

  function drawTiltedOrbitalRing(rx, ry, tilt, isFrontHalf, color, width = 1.5) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(tilt);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    if (isFrontHalf) {
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
    } else {
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPlanetCore3D() {
    // Back halves of tilted 3D orbital rings (occluded behind planet!)
    drawTiltedOrbitalRing(52, 17, -0.34, false, 'rgba(167, 139, 250, 0.32)', 2);
    drawTiltedOrbitalRing(64, 20, 0.42, false, 'rgba(86, 194, 240, 0.22)', 1.4);

    // Atmospheric planet corona
    const atmo = ctx.createRadialGradient(CX, CY, PLANET_R * 0.6, CX, CY, PLANET_R * 2.1);
    const coreColor = lives === 1 ? '#f43f5e' : '#6366f1';
    atmo.addColorStop(0, lives === 1 ? 'rgba(244, 63, 94, 0.36)' : 'rgba(99, 102, 241, 0.36)');
    atmo.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(CX, CY, PLANET_R * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // 3D studio-lit planet sphere
    draw3DSphere(ctx, CX, CY, PLANET_R, coreColor, 4);

    // Clipped planetary cloud bands & glowing core meridian
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, PLANET_R - 0.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(199, 210, 254, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(CX, CY - 5, PLANET_R * 1.1, 7, -0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(86, 194, 240, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(CX, CY + 7, PLANET_R * 1.1, 6, -0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Front halves of tilted 3D orbital rings passing IN FRONT of the 3D planet!
    drawTiltedOrbitalRing(52, 17, -0.34, true, 'rgba(196, 181, 253, 0.62)', 2.2);
    drawTiltedOrbitalRing(64, 20, 0.42, true, 'rgba(86, 194, 240, 0.46)', 1.5);

    // Tiny 3D moon satellite orbiting along the primary ring
    const moonT = elapsed * 1.45;
    const mxLocal = Math.cos(moonT) * 52;
    const myLocal = Math.sin(moonT) * 17;
    const cosR = Math.cos(-0.34);
    const sinR = Math.sin(-0.34);
    const mx = CX + mxLocal * cosR - myLocal * sinR;
    const my = CY + mxLocal * sinR + myLocal * cosR;
    // Draw moon in front (or subtle behind if sin(moonT) < 0 and close to planet)
    if (Math.sin(moonT) >= 0 || Math.hypot(mx - CX, my - CY) > PLANET_R) {
      draw3DSphere(ctx, mx, my, 4.2, '#e2e8f0', 1.5);
    }
  }

  function drawVolumetricShield(sAngle) {
    const a0 = sAngle - SHIELD_ARC * 0.5;
    const a1 = sAngle + SHIELD_ARC * 0.5;

    // 1. Wide outer volumetric bloom
    ctx.strokeStyle = parryFlash > 0 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(86, 194, 240, 0.22)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(CX, CY, SHIELD_R, a0, a1);
    ctx.stroke();

    // 2. Drop-shadow depth arc for 3D elevation
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(CX + 2, CY + 3, SHIELD_R, a0, a1);
    ctx.stroke();

    // 3. Main plasma arc body
    ctx.strokeStyle = parryFlash > 0 ? '#fde047' : '#2dd4bf';
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.arc(CX, CY, SHIELD_R, a0, a1);
    ctx.stroke();

    // 4. Specular inner highlight filament
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(CX, CY, SHIELD_R - 1.5, a0 + 0.04, a1 - 0.04);
    ctx.stroke();

    // 5. Highlighted Center 25% Perfect Parry Sweet-Spot Emitter!
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(CX, CY, SHIELD_R, sAngle - PARRY_CORE_HALF, sAngle + PARRY_CORE_HALF);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 6. 3D Shaded Emitter Nodes at arc tips
    for (const tipA of [a0, a1]) {
      const tx = CX + Math.cos(tipA) * SHIELD_R;
      const ty = CY + Math.sin(tipA) * SHIELD_R;
      draw3DSphere(ctx, tx, ty, 5.2, '#cbd5e1', 2);
    }
  }

  function drawEnemy3D(en, ex, ey) {
    const colors = {
      meteor: '#f43f5e',
      gold: '#fbbf24',
      dart: '#fb923c',
      seeker: '#a78bfa',
      splitter: '#e879f9',
      comet: '#94a3b8',
    };
    const col = colors[en.kind] || '#f43f5e';

    // Motion wake trail
    for (let i = 0; i < en.trail.length; i++) {
      const tr = en.trail[i];
      ctx.globalAlpha = ((i + 1) / en.trail.length) * 0.25;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, en.r * (0.3 + 0.45 * (i / en.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (en.kind === 'dart') {
      const a = Math.atan2(CY - ey, CX - ex);
      // 3D two-facet dart arrowhead (lit left wing, shaded right wing)
      const tipX = ex + Math.cos(a) * en.r * 1.45;
      const tipY = ey + Math.sin(a) * en.r * 1.45;
      const tailX = ex - Math.cos(a) * en.r * 0.45;
      const tailY = ey - Math.sin(a) * en.r * 0.45;
      const w1X = ex + Math.cos(a + 2.38) * en.r * 1.15;
      const w1Y = ey + Math.sin(a + 2.38) * en.r * 1.15;
      const w2X = ex + Math.cos(a - 2.38) * en.r * 1.15;
      const w2Y = ey + Math.sin(a - 2.38) * en.r * 1.15;

      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(w1X, w1Y);
      ctx.lineTo(tailX, tailY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tailX, tailY);
      ctx.lineTo(w2X, w2Y);
      ctx.closePath();
      ctx.fill();
      return;
    }

    draw3DSphere(ctx, ex, ey, en.r, col, 3);

    if (en.kind === 'comet' && en.hp > 1) {
      // Heavy armored ring around 2-HP comet
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ex, ey, en.r + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (en.kind === 'splitter') {
      // Tri-core crystalline pips
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      for (let k = 0; k < 3; k++) {
        const ka = elapsed * 4 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(ex + Math.cos(ka) * (en.r * 0.42), ey + Math.sin(ka) * (en.r * 0.42), 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (en.kind === 'seeker') {
      ctx.strokeStyle = '#ddd6fe';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(ex, ey, en.r * 1.35, en.r * 0.55, elapsed * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function draw(alpha) {
    const interpAngle = lerpAngle(prevAngle, angle, alpha);

    ctx.save();
    if (shake > 0 && !paused) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Deep space radial backdrop
    const space = ctx.createRadialGradient(CX, CY, 20, CX, CY, W * 0.65);
    space.addColorStop(0, '#10182b');
    space.addColorStop(1, '#070a12');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, W, H);

    // Starfield
    ctx.fillStyle = '#e2e8f0';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // Subtle radar defense rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (const r of [SHIELD_R, 160, 230]) {
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Expanding Spacebar Shockwave
    if (pulseWave > 0) {
      ctx.strokeStyle = '#56c2f0';
      ctx.globalAlpha = Math.max(0, 1 - pulseWave / 270);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(CX, CY, pulseWave, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 3D Planet Core + Occluded Orbital Rings
    drawPlanetCore3D();

    // Volumetric Multi-Layered Shield Arc
    drawVolumetricShield(interpAngle);

    // Friendly Reflected Plasma Bolts (from Perfect Parry!)
    for (const fb of reflectedBolts) {
      const fx = fb.prevX + (fb.x - fb.prevX) * alpha;
      const fy = fb.prevY + (fb.y - fb.prevY) * alpha;
      for (let i = 0; i < fb.trail.length; i++) {
        const tr = fb.trail[i];
        ctx.globalAlpha = ((i + 1) / fb.trail.length) * 0.42;
        ctx.fillStyle = fb.color;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, fb.r * (0.35 + 0.5 * (i / fb.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      draw3DSphere(ctx, fx, fy, fb.r, fb.color, 0);
    }

    // Incoming 3D Enemies
    for (const en of enemies) {
      const ex = en.prevX + (en.x - en.prevX) * alpha;
      const ey = en.prevY + (en.y - en.prevY) * alpha;
      drawEnemy3D(en, ex, ey);
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Edge markers announce threats that are still outside the field
    for (const en of enemies) {
      if (en.x >= 0 && en.x <= W && en.y >= 0 && en.y <= H) continue;
      const mx = clamp(en.x, 10, W - 10);
      const my = clamp(en.y, 10, H - 10);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.atan2(CY - my, CX - mx));
      ctx.fillStyle = en.kind === 'gold' ? '#fbbf24' : '#fb7185';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Floating PARRY! / +35 indicators
    ctx.textAlign = 'center';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (const fp of floatingPopups) {
      ctx.globalAlpha = Math.max(0, fp.life / fp.maxLife);
      ctx.fillStyle = fp.color;
      ctx.fillText(fp.text, clamp(fp.x, 30, W - 30), fp.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // HUD
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`WELLE ${wave}`, 18, 27);
    // Progress towards the next wave
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(18, 35, 70, 3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(18, 35, 70 * ((elapsed % 16) / 16), 3);

    for (let i = 0; i < lives; i++) {
      draw3DSphere(ctx, W - 24 - i * 18, 22, 6, '#f43f5e', 1.5);
    }

    drawPulseButton();

    if (banner && !gameOver) {
      const by = CY - SHIELD_R - 62;
      ctx.globalAlpha = Math.min(1, banner.t * 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(banner.title, CX, by);
      ctx.fillStyle = '#56c2f0';
      ctx.font = '500 14px system-ui, -apple-system, sans-serif';
      ctx.fillText(banner.sub, CX, by + 22);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    const touch = isTouch();
    if (!started && !gameOver) {
      const best = typeof getBest === 'function' ? getBest() : 0;
      drawOverlayCard(ctx, W, H, {
        title: 'Orbit Guard',
        subtitle: best > 0 ? `Rekord: ${best.toLocaleString('de-DE')}` : 'Schildmitte = Konter',
        hint: touch ? 'Um den Kern ziehen · Knopf = Schockwelle' : 'Maus oder ← → · Leertaste = Schockwelle',
        accent: '#56c2f0',
      });
    } else if (gameOver) {
      drawOverlayCard(ctx, W, H, {
        title: 'Kern zerstört',
        subtitle: `${score.toLocaleString('de-DE')} Punkte · Welle ${wave}`,
        hint: touch ? 'Tippen für Neustart' : 'Klick oder Leertaste für Neustart',
        accent: '#56c2f0',
      });
    }

    ctx.restore();
  }

  function drawPulseButton() {
    const { x, y, r } = PULSE_BTN;
    const ready = pulseCharge >= 100;
    ctx.fillStyle = ready ? '#17303d' : 'rgba(23, 25, 30, 0.86)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = ready ? '#56c2f0' : '#a78bfa';
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (pulseCharge / 100));
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = ready ? '#eef0f5' : '#a1a6b3';
    ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('PULS', x, y + (ready && !isTouch() ? 0 : 5));
    if (!ready) {
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${Math.floor(pulseCharge)}%`, x, y + 20);
    } else if (!isTouch()) {
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('SPACE', x, y + 15);
    }
    ctx.textAlign = 'left';
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const frameDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!paused) {
      accumulator += frameDt;
      while (accumulator >= FIXED_DT) {
        physicsStep(FIXED_DT);
        accumulator -= FIXED_DT;
      }
    }

    draw(accumulator / FIXED_DT);
    rafId = requestAnimationFrame(loop);
  }

  function aimAt(pt) {
    const dx = pt.x - CX;
    const dy = pt.y - CY;
    // Close to the core the angle flips wildly, so ignore that dead zone
    if (dx * dx + dy * dy < 18 * 18) return;
    targetAngle = Math.atan2(dy, dx);
  }

  const onPointerMove = (e) => {
    if (paused) return;
    if (e.pointerType !== 'mouse' && e.pointerId !== aimId) return;
    aimAt(pointerToCanvas(e, canvas, W, H));
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    if (paused) return;
    if (gameOver) {
      if (overTime > 0.6) restart();
      return;
    }
    const pt = pointerToCanvas(e, canvas, W, H);
    const onButton = Math.hypot(pt.x - PULSE_BTN.x, pt.y - PULSE_BTN.y) <= PULSE_BTN.r + 8;
    if (onButton || e.button === 2) {
      triggerPulse(); // also starts the round from the ready screen
      return;
    }
    aimId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    aimAt(pt);
    if (!started) {
      started = true;
      sound.click();
    }
  };

  const onPointerEnd = (e) => {
    if (e.pointerId === aimId) aimId = null;
  };

  const onBlur = () => {
    keys.left = false;
    keys.right = false;
    aimId = null;
  };

  const onContextMenu = (e) => {
    e.preventDefault();
  };

  const onKeyDown = (e) => {
    if (paused) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') {
      e.preventDefault();
      keys.left = true;
      if (!started && !gameOver) started = true;
    } else if (k === 'arrowright' || k === 'd') {
      e.preventDefault();
      keys.right = true;
      if (!started && !gameOver) started = true;
    } else if (k === ' ') {
      e.preventDefault();
      if (!e.repeat) triggerPulse();
    } else if (gameOver && k === 'enter') {
      e.preventDefault();
      restart();
    }
  };

  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    if (k === 'arrowright' || k === 'd') keys.right = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) {
        onBlur();
      } else {
        lastTime = 0;
      }
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      unbindCanvas();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
