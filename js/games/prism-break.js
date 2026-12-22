// Prism Breaker — 480Hz sub-stepped circle-vs-rounded-AABB physics, paddle English/Magnus spin, 3D bricks & twin lasers
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  draw3DSphere,
  drawOverlayCard,
  isPortrait,
  isTouch,
} from './engine.js';

export function mountPrismBreak(container, { onScore, getBest, sound }) {
  // Layout values are (re)computed by setupCanvas(): landscape for desktop, tall field for phones.
  let W = 740;
  let H = 480;
  let WALL_L = 16;
  let WALL_R = W - 16;
  let WALL_T = 40;
  let PADDLE_Y = H - 36;
  let BALL_R = 7.5;
  let portrait = false;
  const PADDLE_H = 14;
  const MIN_VY = 0.22; // share of total speed that always stays vertical (no endless side-to-side loops)

  const FIXED_DT = 1 / 120;
  const SUBSTEPS = 4; // 480Hz continuous collision precision
  const MAGNUS_K = 48; // Subtle curved flight when English spin is imparted

  let canvas = null;
  let ctx = null;

  // 6 Handcrafted Level Architectures: .=empty, 1=1hp, 2=2hp, 3=3hp, X=TNT, S=Steel bumper
  const LEVELS = [
    // 1. Prism Arch
    [
      '.11222211.',
      '1112XX2111',
      '1122112211',
      '.11111111.',
    ],
    // 2. Bumper Vault
    [
      '..22XX22..',
      '.12111121.',
      '12S1221S21',
      '1112112111',
      '.11122111.',
    ],
    // 3. Chain Reactor
    [
      '22X1221X22',
      '211X22X112',
      '12S1XX1S21',
      '1122112211',
      '.11111111.',
    ],
    // 4. Twin Towers
    [
      '332.XX.233',
      '3X2.22.2X3',
      '22S.11.S22',
      '2121221212',
      '1112222111',
    ],
    // 5. Diamond Matrix
    [
      '....33....',
      '...2XX2...',
      '..2S33S2..',
      '.212XX212.',
      '1122112211',
      '.11S11S11.',
    ],
    // 6. The Gauntlet Citadel
    [
      'S332XX233S',
      '3X233332X3',
      '32S2XX2S23',
      '2212332122',
      '11X2222X11',
    ],
  ];

  const LEVEL_NAMES = ['Prismenbogen', 'Prellkammer', 'Kettenreaktor', 'Zwillingstürme', 'Diamantraster', 'Zitadelle'];
  const ROW_COLORS = ['#f43f5e', '#fb923c', '#fbbf24', '#5eead4', '#38bdf8', '#a78bfa'];

  let paddleX = W * 0.5;
  let prevPaddleX = W * 0.5;
  let targetPointerX = null;
  let paddleVx = 0;
  let paddleW = 118;
  let basePaddleW = 118;
  let widePaddleW = 174;

  let wideTimer = 0;
  let laserTimer = 0;
  let laserFireCooldown = 0;
  let keys = { left: false, right: false };

  let balls = [];
  let bricks = [];
  let powerups = [];
  let lasers = [];
  let shockwaves = [];
  let particles = [];

  let score = 0;
  let combo = 0;
  let level = 1;
  let lives = 3;
  let launched = false;
  let showIntro = true;
  let paused = false;
  let gameOver = false;
  let shake = 0;
  let accumulator = 0;
  let rafId = 0;
  let lastTime = 0;
  let stallTime = 0;
  let overTime = 0;
  let banner = null; // { title, sub, t }
  let drag = null; // active touch drag { id, x, moved, start }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function buildLevel(lvl) {
    bricks = [];
    powerups = [];
    lasers = [];
    shockwaves = [];
    const layout = LEVELS[(lvl - 1) % LEVELS.length];
    const extraHp = Math.floor((lvl - 1) / LEVELS.length);
    const cols = 10;
    const pad = portrait ? 4 : 7;
    const inset = portrait ? 8 : 14;
    const arenaInnerW = WALL_R - WALL_L - inset * 2;
    const bw = (arenaInnerW - pad * (cols - 1)) / cols;
    const bh = portrait ? 26 : 23;
    const startX = WALL_L + inset;
    const startY = WALL_T + (portrait ? 54 : 20);

    layout.forEach((rowStr, r) => {
      for (let c = 0; c < rowStr.length; c++) {
        const ch = rowStr[c];
        if (ch === '.') continue;
        const x = startX + c * (bw + pad);
        const y = startY + r * (bh + pad);
        if (ch === 'S') {
          bricks.push({ x, y, w: bw, h: bh, type: 'steel', hp: 999, maxHp: 999, color: '#475569', flash: 0, seed: r * 13 + c });
        } else if (ch === 'X') {
          bricks.push({ x, y, w: bw, h: bh, type: 'tnt', hp: 1, maxHp: 1, color: '#f97316', flash: 0, seed: r * 13 + c });
        } else {
          const hp = Number(ch) + extraHp;
          bricks.push({
            x,
            y,
            w: bw,
            h: bh,
            type: 'normal',
            hp,
            maxHp: hp,
            color: ROW_COLORS[r % ROW_COLORS.length],
            flash: 0,
            seed: r * 13 + c * 7,
          });
        }
      }
    });
  }

  function baseBallSpeed() {
    return Math.min(620, (portrait ? 385 : 355) * Math.pow(1.075, level - 1));
  }

  function resetBall() {
    launched = false;
    combo = 0;
    stallTime = 0;
    powerups = [];
    lasers = [];
    const sp = baseBallSpeed();
    const dir = Math.random() < 0.5 ? 1 : -1;
    const ang = -Math.PI * 0.5 + dir * 0.36;
    balls = [
      {
        x: paddleX,
        y: PADDLE_Y - BALL_R - 1,
        prevX: paddleX,
        prevY: PADDLE_Y - BALL_R - 1,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        spin: 0,
        r: BALL_R,
        trail: [],
      },
    ];
  }

  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 65 + Math.random() * 225;
      const life = 0.32 + Math.random() * 0.18;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, maxLife: life, color });
    }
  }

  function maybeDropPowerup(x, y) {
    if (Math.random() > 0.25) return;
    const r = Math.random();
    const kind = r < 0.30 ? 'laser' : r < 0.58 ? 'multi' : r < 0.84 ? 'wide' : 'life';
    powerups.push({ x, y, prevY: y, vy: 155, kind });
  }

  // Cascading TNT chain reaction detonation!
  function detonateChain(seedCx, seedCy) {
    const queue = [{ x: seedCx, y: seedCy }];
    while (queue.length > 0) {
      const { x: cx, y: cy } = queue.shift();
      shake = Math.min(14, Math.max(shake, 10));
      shockwaves.push({ x: cx, y: cy, r: 10, maxR: 96, life: 0.28, maxLife: 0.28 });
      burst(cx, cy, '#fb923c', 24);
      sound.shoot(true);

      for (let i = bricks.length - 1; i >= 0; i--) {
        const b = bricks[i];
        if (b.type === 'steel') {
          const d = Math.hypot(b.x + b.w * 0.5 - cx, b.y + b.h * 0.5 - cy);
          if (d < 96) b.flash = 1;
          continue;
        }
        const bx = b.x + b.w * 0.5;
        const by = b.y + b.h * 0.5;
        if (Math.hypot(bx - cx, by - cy) < 96) {
          const wasTnt = b.type === 'tnt';
          const col = b.color;
          bricks.splice(i, 1);
          score += 35 * level;
          burst(bx, by, col, 9);
          if (wasTnt) {
            queue.push({ x: bx, y: by });
          } else {
            maybeDropPowerup(bx, by);
          }
        }
      }
    }
    onScore(score);
  }

  function damageBrickAtIndex(idx, hitX, hitY) {
    const br = bricks[idx];
    if (!br) return;
    if (br.type !== 'steel') stallTime = 0;
    if (br.type === 'steel') {
      br.flash = 1;
      burst(hitX, hitY, '#cbd5e1', 5);
      sound.click();
      return;
    }

    br.hp -= 1;
    br.flash = 1;
    combo += 1;
    shake = Math.max(shake, 2.8);

    if (br.hp <= 0) {
      const cx = br.x + br.w * 0.5;
      const cy = br.y + br.h * 0.5;
      const wasTnt = br.type === 'tnt';
      const col = br.color;
      bricks.splice(idx, 1);
      score += (20 + Math.min(12, combo) * 5) * level;
      onScore(score);
      if (wasTnt) {
        detonateChain(cx, cy);
      } else {
        burst(cx, cy, col, 12);
        maybeDropPowerup(cx, cy);
        sound.score();
      }
    } else {
      burst(hitX, hitY, br.color, 6);
      sound.hit();
    }
  }

  function fireTwinLasers() {
    if (laserTimer <= 0 || laserFireCooldown > 0 || !launched) return;
    laserFireCooldown = 0.27;
    const offset = paddleW * 0.37;
    lasers.push({ x: paddleX - offset, y: PADDLE_Y - 6, prevY: PADDLE_Y - 6, vy: -690 });
    lasers.push({ x: paddleX + offset, y: PADDLE_Y - 6, prevY: PADDLE_Y - 6, vy: -690 });
    sound.hitmarker();
  }

  function remainingBreakable() {
    let count = 0;
    for (const b of bricks) {
      if (b.type !== 'steel') count += 1;
    }
    return count;
  }

  function setupCanvas() {
    portrait = isPortrait(container);
    const w = portrait ? 420 : 740;
    const h = portrait
      ? Math.round(clamp((420 * container.clientHeight) / Math.max(1, container.clientWidth), 560, 780))
      : 480;
    if (canvas && w === W && h === H) return;
    unbindCanvas();
    W = w;
    H = h;
    WALL_L = portrait ? 8 : 16;
    WALL_R = W - WALL_L;
    WALL_T = portrait ? 44 : 40;
    PADDLE_Y = H - (portrait ? 92 : 36);
    BALL_R = portrait ? 8 : 7.5;
    basePaddleW = portrait ? 92 : 118;
    widePaddleW = portrait ? 140 : 174;
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
  }

  function unbindCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.remove();
    canvas = null;
  }

  function restart() {
    setupCanvas();
    drag = null;
    banner = null;
    overTime = 0;
    shake = 0;
    score = 0;
    level = 1;
    lives = 3;
    wideTimer = 0;
    laserTimer = 0;
    laserFireCooldown = 0;
    paddleW = basePaddleW;
    paddleX = W * 0.5;
    prevPaddleX = W * 0.5;
    targetPointerX = null;
    paddleVx = 0;
    particles = [];
    gameOver = false;
    showIntro = true;
    accumulator = 0;
    buildLevel(level);
    resetBall();
    onScore(0);
  }

  function launchOrFire() {
    if (paused) return;
    if (gameOver) {
      if (overTime > 0.6) restart();
      return;
    }
    showIntro = false;
    if (!launched) {
      launched = true;
      // Impart initial English if paddle is moving on launch!
      if (balls[0]) {
        balls[0].vx = clamp(balls[0].vx + paddleVx * 0.25, -420, 420);
        balls[0].spin = clamp(paddleVx * 0.006, -3.5, 3.5);
      }
      sound.click();
    } else if (laserTimer > 0) {
      fireTwinLasers();
    }
  }

  // Exact Circle vs Rounded-AABB closest-point collision & normal resolution
  function collideCircleRoundedRect(b, rx, ry, rw, rh, cornerR = 3.5) {
    const cr = Math.min(cornerR, rw * 0.45, rh * 0.45);
    // Closest point on Minkowski-shrunk inner rectangle
    const ix = clamp(b.x, rx + cr, rx + rw - cr);
    const iy = clamp(b.y, ry + cr, ry + rh - cr);
    const dx = b.x - ix;
    const dy = b.y - iy;
    const distSq = dx * dx + dy * dy;
    const radSum = b.r + cr;
    if (distSq >= radSum * radSum) return null;

    const dist = Math.sqrt(distSq);
    let nx = 0;
    let ny = -1;
    let pen = radSum - dist;

    if (dist > 1e-5) {
      nx = dx / dist;
      ny = dy / dist;
    } else {
      // Deep center fallback: push out along shallowest axis
      const dLeft = Math.abs(b.x - rx);
      const dRight = Math.abs(rx + rw - b.x);
      const dTop = Math.abs(b.y - ry);
      const dBot = Math.abs(ry + rh - b.y);
      const m = Math.min(dLeft, dRight, dTop, dBot);
      if (m === dLeft) { nx = -1; ny = 0; pen = b.r + dLeft; }
      else if (m === dRight) { nx = 1; ny = 0; pen = b.r + dRight; }
      else if (m === dTop) { nx = 0; ny = -1; pen = b.r + dTop; }
      else { nx = 0; ny = 1; pen = b.r + dBot; }
    }

    // Closest contact point on actual brick surface
    const cx = clamp(b.x, rx, rx + rw);
    const cy = clamp(b.y, ry, ry + rh);
    return { nx, ny, pen, cx, cy };
  }

  function physicsStep(dt) {
    prevPaddleX = paddleX;
    for (const b of balls) {
      b.prevX = b.x;
      b.prevY = b.y;
    }
    for (const p of powerups) p.prevY = p.y;
    for (const l of lasers) l.prevY = l.y;

    shake = Math.max(0, shake - dt * 28);
    for (const br of bricks) {
      if (br.flash > 0) br.flash = Math.max(0, br.flash - dt * 6);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= dt;
      sw.r = 10 + (sw.maxR - 10) * (1 - Math.max(0, sw.life / sw.maxLife));
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (banner) {
      banner.t -= dt;
      if (banner.t <= 0) banner = null;
    }
    if (gameOver) {
      overTime += dt;
      return;
    }

    if (wideTimer > 0 && launched) {
      wideTimer = Math.max(0, wideTimer - dt);
    }
    const desiredW = wideTimer > 0 ? widePaddleW : basePaddleW;
    paddleW += (desiredW - paddleW) * Math.min(1, dt * 14);

    if (laserTimer > 0 && launched) {
      laserTimer = Math.max(0, laserTimer - dt);
      laserFireCooldown = Math.max(0, laserFireCooldown - dt);
      if (laserFireCooldown <= 0) {
        fireTwinLasers();
      }
    }

    // Smooth responsive paddle motion (both keyboard & pointer) so paddleVx is crisp and continuous
    const minPX = WALL_L + paddleW * 0.5 + 2;
    const maxPX = WALL_R - paddleW * 0.5 - 2;
    if (keys.left || keys.right) {
      targetPointerX = null;
      if (keys.left) paddleX -= dt * 590;
      if (keys.right) paddleX += dt * 590;
    } else if (targetPointerX !== null) {
      paddleX += (targetPointerX - paddleX) * Math.min(1, dt * 36);
    }
    paddleX = clamp(paddleX, minPX, maxPX);
    const instVx = (paddleX - prevPaddleX) / dt;
    paddleVx = paddleVx * 0.55 + instVx * 0.45;

    if (!launched) {
      if (balls[0]) {
        balls[0].x = paddleX;
        balls[0].y = PADDLE_Y - balls[0].r - 1;
        balls[0].prevX = balls[0].x;
        balls[0].prevY = balls[0].y;
      }
      return;
    }

    // Safety net: nothing useful was touched for a while (steel loop), so bend the flight path
    stallTime += dt;
    if (stallTime > 9) {
      stallTime = 0;
      for (const b of balls) {
        const turn = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.25);
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        const vx = b.vx * c - b.vy * s;
        b.vy = b.vx * s + b.vy * c;
        b.vx = vx;
        b.spin = 0;
      }
    }

    // Falling powerup capsules
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.y += p.vy * dt;
      if (
        p.y + 10 >= PADDLE_Y &&
        p.y - 10 <= PADDLE_Y + PADDLE_H + 6 &&
        Math.abs(p.x - paddleX) <= paddleW * 0.5 + 15
      ) {
        sound.powerup();
        score += 40;
        onScore(score);
        if (p.kind === 'wide') wideTimer = 11;
        else if (p.kind === 'laser') {
          laserTimer = 9.5;
          laserFireCooldown = 0.05;
        } else if (p.kind === 'life') {
          lives = Math.min(5, lives + 1);
        } else if (p.kind === 'multi' && balls.length < 6) {
          const src = balls[0];
          if (src) {
            const sp = Math.hypot(src.vx, src.vy);
            const baseA = Math.atan2(src.vy, src.vx);
            for (const da of [-0.36, 0.36]) {
              if (balls.length >= 6) break;
              balls.push({
                x: src.x,
                y: src.y,
                prevX: src.x,
                prevY: src.y,
                vx: Math.cos(baseA + da) * sp,
                vy: -Math.abs(Math.sin(baseA + da) * sp) - 60,
                spin: -src.spin * 0.6,
                r: BALL_R,
                trail: [],
              });
            }
          }
        }
        powerups.splice(i, 1);
      } else if (p.y > H + 24) {
        powerups.splice(i, 1);
      }
    }

    // Twin laser bolts
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i];
      l.y += l.vy * dt;
      let hit = false;
      for (let j = bricks.length - 1; j >= 0; j--) {
        const br = bricks[j];
        if (l.x >= br.x - 2 && l.x <= br.x + br.w + 2 && l.y <= br.y + br.h && l.prevY >= br.y) {
          damageBrickAtIndex(j, l.x, br.y + br.h);
          hit = true;
          break;
        }
      }
      if (hit || l.y < WALL_T) lasers.splice(i, 1);
    }

    // 4x Sub-stepped Ball Physics (480Hz) — zero tunneling, exact normal deflection & Magnus curve
    const subDt = dt / SUBSTEPS;
    const alive = [];

    for (const b of balls) {
      b.trail.push({ x: b.x, y: b.y, spin: b.spin });
      if (b.trail.length > 12) b.trail.shift();

      for (let s = 0; s < SUBSTEPS; s++) {
        // 1. Subtle Magnus aerodynamic curve perpendicular to velocity
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 1 && Math.abs(b.spin) > 0.02) {
          const perpX = -b.vy / sp;
          const perpY = b.vx / sp;
          b.vx += perpX * b.spin * MAGNUS_K * subDt;
          b.vy += perpY * b.spin * MAGNUS_K * subDt;
          const newSp = Math.hypot(b.vx, b.vy);
          b.vx = (b.vx / newSp) * sp;
          b.vy = (b.vy / newSp) * sp;
          b.spin *= Math.pow(0.84, subDt);
        }

        // 2. Integrate position
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // 3. Arena wall collisions with exact depenetration
        if (b.x - b.r < WALL_L) {
          b.x = WALL_L + b.r;
          b.vx = Math.abs(b.vx);
          b.spin *= 0.85;
          sound.click();
        } else if (b.x + b.r > WALL_R) {
          b.x = WALL_R - b.r;
          b.vx = -Math.abs(b.vx);
          b.spin *= 0.85;
          sound.click();
        }
        if (b.y - b.r < WALL_T) {
          b.y = WALL_T + b.r;
          b.vy = Math.abs(b.vy);
          sound.click();
        }

        // 4. Paddle rounded-AABB collision + "English" friction spin
        const pLeft = paddleX - paddleW * 0.5;
        const pHit = collideCircleRoundedRect(b, pLeft, PADDLE_Y, paddleW, PADDLE_H, 6);
        if (pHit && b.vy > 0) {
          b.x += pHit.nx * (pHit.pen + 0.1);
          b.y = Math.min(b.y + pHit.ny * (pHit.pen + 0.1), PADDLE_Y - b.r - 0.05);

          const hitNorm = clamp((b.x - paddleX) / (paddleW * 0.5), -1, 1);
          const nextSp = Math.min(735, Math.max(baseBallSpeed(), Math.hypot(b.vx, b.vy) * 1.012));

          // Combine geometric paddle angle + paddle lateral friction ("English")
          let ang = hitNorm * (Math.PI * 0.35) - Math.PI * 0.5;
          ang += clamp(paddleVx * 0.00045, -0.24, 0.24);
          ang = clamp(ang, -Math.PI + 0.34, -0.34);

          b.vx = Math.cos(ang) * nextSp;
          b.vy = Math.sin(ang) * nextSp;
          // Impart spin proportional to paddle lateral velocity + edge slice
          b.spin = clamp(b.spin * 0.3 + paddleVx * 0.0075 + hitNorm * 0.95, -4.5, 4.5);
          combo = 0;
          stallTime = 0;
          sound.click();
        }

        // 5. Closest-point Circle vs Rounded-AABB Brick Collisions
        // Find deepest overlapping brick in this substep so corner seams resolve deterministically
        let bestIdx = -1;
        let bestCol = null;
        for (let i = 0; i < bricks.length; i++) {
          const br = bricks[i];
          if (
            b.x + b.r < br.x ||
            b.x - b.r > br.x + br.w ||
            b.y + b.r < br.y ||
            b.y - b.r > br.y + br.h
          ) {
            continue;
          }
          const col = collideCircleRoundedRect(b, br.x, br.y, br.w, br.h, 3.5);
          if (col && (!bestCol || col.pen > bestCol.pen)) {
            bestCol = col;
            bestIdx = i;
          }
        }

        if (bestCol && bestIdx !== -1) {
          // Exact positional depenetration along true surface normal
          b.x += bestCol.nx * (bestCol.pen + 0.08);
          b.y += bestCol.ny * (bestCol.pen + 0.08);

          const vn = b.vx * bestCol.nx + b.vy * bestCol.ny;
          if (vn < 0) {
            b.vx -= 2 * vn * bestCol.nx;
            b.vy -= 2 * vn * bestCol.ny;
          }

          damageBrickAtIndex(bestIdx, bestCol.cx, bestCol.cy);
        }

        // 6. Never let spin or a glancing hit flatten the flight into a horizontal loop
        const curSp = Math.hypot(b.vx, b.vy);
        if (Math.abs(b.vy) < curSp * MIN_VY) {
          b.vy = (b.vy >= 0 ? 1 : -1) * curSp * MIN_VY;
          b.vx = (b.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, curSp * curSp - b.vy * b.vy));
          b.spin *= 0.6;
        }
      }

      if (b.y - b.r < H + 8) alive.push(b);
    }

    balls = alive;
    // A cleared field wins even if the last ball drops in the same step
    if (remainingBreakable() === 0) {
      level += 1;
      score += 250 * level;
      onScore(score);
      sound.powerup();
      buildLevel(level);
      resetBall();
      banner = { title: `Stufe ${level}`, sub: LEVEL_NAMES[(level - 1) % LEVEL_NAMES.length], t: 1.8 };
      return;
    }
    if (balls.length === 0) {
      lives -= 1;
      wideTimer = 0;
      laserTimer = 0;
      if (lives <= 0) {
        gameOver = true;
        sound.gameover();
      } else {
        sound.hit();
        resetBall();
      }
    }
  }

  function drawBrickCracks(br) {
    const dmg = br.maxHp - br.hp;
    if (dmg <= 0 || br.type !== 'normal') return;

    const cx = br.x + br.w * (0.38 + (br.seed % 5) * 0.06);
    const cy = br.y + br.h * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(9, 13, 20, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 10, br.y + 2);
    ctx.lineTo(cx - 3, cy - 1);
    ctx.lineTo(cx + 4, cy + 3);
    ctx.lineTo(cx + 9, br.y + br.h - 2);
    if (dmg >= 2) {
      ctx.moveTo(cx - 3, cy - 1);
      ctx.lineTo(cx - 13, br.y + br.h - 3);
      ctx.moveTo(cx + 4, cy + 3);
      ctx.lineTo(cx + 14, br.y + 4);
    }
    ctx.stroke();

    // Subtle specular crack rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 9, br.y + 2);
    ctx.lineTo(cx - 2, cy - 1);
    ctx.lineTo(cx + 5, cy + 3);
    ctx.stroke();
    ctx.restore();
  }

  function draw(alpha) {
    const interpPX = prevPaddleX + (paddleX - prevPaddleX) * alpha;

    ctx.save();
    if (shake > 0 && !paused) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Deep recessed arena floor
    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, W, H);

    // Subtle architectural grid inside court
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = WALL_L + 36; gx < WALL_R; gx += 44) {
      ctx.moveTo(gx, WALL_T);
      ctx.lineTo(gx, H);
    }
    for (let gy = WALL_T + 36; gy < H; gy += 44) {
      ctx.moveTo(WALL_L, gy);
      ctx.lineTo(WALL_R, gy);
    }
    ctx.stroke();

    // 3D Beveled Perimeter Frame Rails
    drawBevelBlock(ctx, 0, 0, W, WALL_T, '#151c28', 0, 3);
    drawBevelBlock(ctx, 0, WALL_T, WALL_L, H - WALL_T, '#151c28', 0, 0);
    drawBevelBlock(ctx, WALL_R, WALL_T, W - WALL_R, H - WALL_T, '#151c28', 0, 0);

    // 3D Beveled Bricks
    for (const br of bricks) {
      drawBevelBlock(ctx, br.x, br.y, br.w, br.h, br.color, 4.5, 3.5);

      if (br.flash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(br.flash * 0.45).toFixed(3)})`;
        ctx.beginPath();
        ctx.roundRect(br.x, br.y, br.w, br.h, 4.5);
        ctx.fill();
      }

      if (br.type === 'tnt') {
        // Warning stripes + TNT badge
        ctx.fillStyle = 'rgba(10, 12, 18, 0.82)';
        ctx.beginPath();
        const tx = portrait ? 3 : 10;
        ctx.roundRect(br.x + tx, br.y + 4, br.w - tx * 2, br.h - 8, 3);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = `800 ${portrait ? 13 : 10}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', br.x + br.w * 0.5, br.y + br.h * 0.5 + 0.5);
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
      } else if (br.type === 'steel') {
        // 4 machined corner rivets on steel bumpers
        ctx.fillStyle = '#cbd5e1';
        for (const [rx, ry] of [
          [br.x + 5, br.y + 5],
          [br.x + br.w - 5, br.y + 5],
          [br.x + 5, br.y + br.h - 5],
          [br.x + br.w - 5, br.y + br.h - 5],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        drawBrickCracks(br);
        if (br.maxHp > 1) {
          // Subtle HP pips in bottom-right corner
          for (let k = 0; k < br.hp; k++) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
            ctx.beginPath();
            ctx.arc(br.x + br.w - 7 - k * 6, br.y + br.h - 6, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // TNT explosion shockwaves
    for (const sw of shockwaves) {
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 3D Falling Powerup Capsules
    const pColors = { laser: '#f43f5e', multi: '#38bdf8', wide: '#56c2f0', life: '#4ade80' };
    const pLabels = { laser: 'LSR', multi: '×3', wide: '↔', life: '+1' };
    for (const p of powerups) {
      const py = p.prevY + (p.y - p.prevY) * alpha;
      drawBevelBlock(ctx, p.x - 19, py - 11, 38, 22, pColors[p.kind], 6, 3);
      ctx.fillStyle = '#090d14';
      ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pLabels[p.kind], p.x, py + 0.5);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }

    // Twin Laser Bolts
    for (const l of lasers) {
      const ly = l.prevY + (l.y - l.prevY) * alpha;
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.roundRect(l.x - 2, ly - 8, 4, 16, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(l.x - 0.8, ly - 6, 1.6, 11);
    }

    // 3D Beveled Paddle + Optional Twin Laser Turrets
    const pCol = laserTimer > 0 ? '#f43f5e' : wideTimer > 0 ? '#56c2f0' : '#cbd5e1';
    if (laserTimer > 0) {
      const tOff = paddleW * 0.37;
      drawBevelBlock(ctx, interpPX - tOff - 4, PADDLE_Y - 6, 8, 8, '#94a3b8', 2, 0);
      drawBevelBlock(ctx, interpPX + tOff - 4, PADDLE_Y - 6, 8, 8, '#94a3b8', 2, 0);
    }
    drawBevelBlock(ctx, interpPX - paddleW * 0.5, PADDLE_Y, paddleW, PADDLE_H, pCol, 7, 4);
    // Glowing core emitter strip on paddle
    ctx.fillStyle = laserTimer > 0 ? '#fecdd3' : '#56c2f0';
    ctx.beginPath();
    ctx.roundRect(interpPX - paddleW * 0.24, PADDLE_Y + 4.5, paddleW * 0.48, 3.5, 2);
    ctx.fill();

    // 3D Shaded Balls + Spin-curved Trails
    for (const b of balls) {
      const bx = b.prevX + (b.x - b.prevX) * alpha;
      const by = b.prevY + (b.y - b.prevY) * alpha;
      const spinGlow = Math.min(1, Math.abs(b.spin) / 2.6);

      for (let i = 0; i < b.trail.length; i++) {
        const tr = b.trail[i];
        ctx.globalAlpha = ((i + 1) / b.trail.length) * 0.28;
        ctx.fillStyle = spinGlow > 0.35 ? '#a78bfa' : '#56c2f0';
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, b.r * (0.4 + 0.45 * (i / b.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      draw3DSphere(ctx, bx, by, b.r, spinGlow > 0.45 ? '#e0e7ff' : '#f8fafc', 3);
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Top Frame HUD
    const archName = LEVEL_NAMES[(level - 1) % LEVEL_NAMES.length];
    const hudY = WALL_T / 2 + 5;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`STUFE ${level} · ${archName.toUpperCase()}`, 16, hudY);

    const buff = laserTimer > 0 ? `LASER ${Math.ceil(laserTimer)}s` : wideTimer > 0 ? `BREIT ${Math.ceil(wideTimer)}s` : '';
    if (buff) {
      ctx.fillStyle = laserTimer > 0 ? '#fda4af' : '#56c2f0';
      ctx.textAlign = 'center';
      if (portrait) ctx.fillText(buff, W / 2, PADDLE_Y + 48);
      else ctx.fillText(buff, 300, hudY);
      ctx.textAlign = 'left';
    }

    // 3D Sphere Life Indicators
    for (let i = 0; i < lives; i++) {
      draw3DSphere(ctx, W - 24 - i * 18, WALL_T / 2, 6, '#f43f5e', 1.5);
    }

    if (banner && !gameOver) {
      ctx.globalAlpha = Math.min(1, banner.t * 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(banner.title, W / 2, H * 0.55);
      ctx.fillStyle = '#56c2f0';
      ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(banner.sub, W / 2, H * 0.55 + 28);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    const touch = isTouch();
    if (!launched && !gameOver) {
      if (showIntro) {
        const best = typeof getBest === 'function' ? getBest() : 0;
        drawOverlayCard(ctx, W, H, {
          title: 'Prism Breaker',
          subtitle: best > 0 ? `Rekord: ${best.toLocaleString('de-DE')}` : `Stufe 1 · ${archName}`,
          hint: touch ? 'Ziehen bewegt · Tippen startet den Ball' : 'Maus oder ← → · Klick oder Leertaste',
          accent: '#56c2f0',
        });
      } else {
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '500 14px system-ui, -apple-system, sans-serif';
        ctx.fillText(touch ? 'Tippen zum Abschuss' : 'Klick oder Leertaste zum Abschuss', W * 0.5, PADDLE_Y - 40);
        ctx.textAlign = 'left';
      }
    } else if (gameOver) {
      drawOverlayCard(ctx, W, H, {
        title: 'Runde vorbei',
        subtitle: `${score.toLocaleString('de-DE')} Punkte · Stufe ${level}`,
        hint: touch ? 'Tippen für Neustart' : 'Klick oder Leertaste für Neustart',
        accent: '#56c2f0',
      });
    }

    ctx.restore();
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

  const clampPaddle = (x) => clamp(x, WALL_L + paddleW * 0.5 + 2, WALL_R - paddleW * 0.5 - 2);

  // Mouse: paddle follows the cursor. Finger/pen: relative drag, so the thumb never covers the paddle.
  const onPointerMove = (e) => {
    if (paused) return;
    if (e.pointerType === 'mouse') {
      targetPointerX = clampPaddle(pointerToCanvas(e, canvas, W, H).x);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    const scale = W / Math.max(1, canvas.getBoundingClientRect().width);
    targetPointerX = clampPaddle((targetPointerX ?? paddleX) + dx * scale * 1.35);
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    if (paused) return;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      onPointerMove(e);
      launchOrFire();
      return;
    }
    // A second finger while dragging fires/launches straight away
    if (drag) {
      launchOrFire();
      return;
    }
    drag = { id: e.pointerId, x: e.clientX, moved: 0, start: performance.now() };
    targetPointerX = paddleX;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
  };

  const onPointerUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = drag.moved < 10 && performance.now() - drag.start < 400;
    drag = null;
    if (tap) launchOrFire();
  };

  const onPointerCancel = (e) => {
    if (drag && e.pointerId === drag.id) drag = null;
  };

  const onBlur = () => {
    keys.left = false;
    keys.right = false;
    drag = null;
  };

  const onKeyDown = (e) => {
    if (paused) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') {
      e.preventDefault();
      keys.left = true;
    } else if (k === 'arrowright' || k === 'd') {
      e.preventDefault();
      keys.right = true;
    } else if (k === ' ') {
      e.preventDefault();
      if (!e.repeat) launchOrFire();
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
