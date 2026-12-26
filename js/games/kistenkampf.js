// Kistenkampf: toy arena shooter. Solo waves of tin toys, online free-for-all, teams and co-op.
//   netz.js     codec, jitter buffer          karten.js   the three maps
//   bild.js     WebGL2 renderer               figuren.js  dolls, enemies, guns
//   tafel.js    menus and HUD (DOM)       funde.js      life, shield, power-ups, crates to pick up
import { isTouch } from './engine.js';
import { Track, Reader, u, xyz, pos, ang, seeded } from './kistenkampf/netz.js';
import { C, MAP_IDS, getMap } from './kistenkampf/karten.js';
import { createView } from './kistenkampf/bild.js';
import { PLAYER_COLORS, TEAM_COLORS, drawDoll, drawEnemy, drawHand } from './kistenkampf/figuren.js';
import { createPanel, rgb } from './kistenkampf/tafel.js';
import {
  FINDS, SMALL, BIG, SHIELD, SPEED, POWER, RAPID, JUMP, SIGHT, BOMB, CRATE,
  createFinds, carries, has, had, tickFx, wants, anyPower, drawFind, drawAura, drawBomb,
} from './kistenkampf/funde.js';

const WEAPONS = [
  {
    name: 'Klecksgewehr', short: 'Klecks', auto: true, magSize: 30, fireInterval: 0.102, reloadTime: 1.4, damage: 29, pellets: 1,
    spreadHip: 0.013, spreadAds: 0.002, recoilKick: 0.065, recoilPitch: 0.016, adsFov: 60, gap: 5,
  },
  {
    name: 'Fernrohr', short: 'Fern', auto: false, magSize: 5, fireInterval: 0.85, reloadTime: 1.75, damage: 96, pellets: 1,
    spreadHip: 0.048, spreadAds: 0, recoilKick: 0.14, recoilPitch: 0.05, adsFov: 26, scope: true, gap: 9,
  },
  {
    name: 'Streubüchse', short: 'Streu', auto: false, magSize: 6, fireInterval: 0.66, reloadTime: 1.55, damage: 19, pellets: 6,
    spreadHip: 0.072, spreadAds: 0.046, recoilKick: 0.12, recoilPitch: 0.036, adsFov: 64, jumpBoost: true, gap: 15,
  },
];

// Hit boxes: r body half width, hr head half width, neck where the head starts, top.
const DOLL_BOX = { r: 0.39, hr: 0.27, neck: 1.3, top: 1.84 };
const DOLL_LOW = { r: 0.39, hr: 0.27, neck: 0.8, top: 1.34 };
const ENEMIES = [
  { name: 'Blechsoldat', hp: 1, speed: 1, r: 0.4, h: 1.82, worth: 100, box: { r: 0.39, hr: 0.27, neck: 1.32, top: 1.86 } },
  { name: 'Flitzer', hp: 0.45, speed: 1.7, r: 0.36, h: 0.9, worth: 80, box: { r: 0.4, hr: 0.3, neck: 0.55, top: 0.9 } },
  { name: 'Brocken', hp: 3, speed: 0.62, r: 0.55, h: 2.2, worth: 250, box: { r: 0.6, hr: 0.34, neck: 1.75, top: 2.35 } },
  { name: 'Zielauge', hp: 0.75, speed: 0.75, r: 0.38, h: 1.82, worth: 170, box: { r: 0.36, hr: 0.32, neck: 1.26, top: 1.76 } },
  { name: 'Brummer', hp: 0.6, speed: 0.85, r: 0.5, h: 1.5, worth: 140, box: { r: 0.52, hr: 0, neck: 1.45, top: 1.45 } },
  { name: 'Nussknacker', hp: 11, speed: 0.85, r: 0.6, h: 2.2, worth: 1500, box: { r: 0.66, hr: 0.44, neck: 2.2, top: 3.2 } },
];
const LEVELS = [
  { name: 'Leicht', hp: 0.8, dmg: 0.6, speed: 0.88, gap: 1.4, spread: 1.5, count: 0.8, pts: 0.7, regen: 34, bot: 0.35 },
  { name: 'Normal', hp: 1, dmg: 1, speed: 1, gap: 1, spread: 1, count: 1, pts: 1, regen: 28, bot: 0.5 },
  { name: 'Hart', hp: 1.25, dmg: 1.35, speed: 1.12, gap: 0.8, spread: 0.72, count: 1.25, pts: 1.5, regen: 18, bot: 0.7 },
  { name: 'Albtraum', hp: 1.5, dmg: 1.8, speed: 1.25, gap: 0.62, spread: 0.5, count: 1.5, pts: 2.2, regen: 10, bot: 0.95 },
];
const TEAM_NAMES = ['Orange', 'Türkis'];
const MODES = [['ffa', 'Jeder gegen jeden'], ['team', 'Teams'], ['coop', 'Gemeinsam']];
const BOT_NAMES = ['Karla', 'Otto', 'Frieda', 'Emil', 'Berta', 'Anton', 'Lotte', 'Kurt'];
const STREAKS = { 2: 'Doppelklecks', 3: 'Dreierpack', 4: 'Viererkette', 5: 'Farbrausch', 7: 'Malermeister', 10: 'Meisterwerk' };
const ARENA_PLAYERS = 8;
const SEND_EVERY = 1 / 15; // netz.js knows this distance as STEP
const FIXED_DT = 1 / 120;
const GRAVITY = 19.8;
const STEP_HEIGHT = 0.46;
const PLAYER_R = 0.42;
const FALL_DAMAGE = 20;
const STORE = 'kk_einstellungen';
const THROW = 3; // "weapon" number of a paint bomb on the wire
const BLAST = 3.8;
const HEAL_ALONE = 50; // with things to pick up, resting only heals up to here
const FIND_NOTES = {
  [SHIELD]: 'fängt Treffer ab', [SPEED]: 'schneller laufen', [POWER]: 'jeder Treffer zählt doppelt', [RAPID]: 'schneller schießen und laden',
  [JUMP]: 'viel höher springen', [SIGHT]: 'Gegner durch Wände sehen',
};

const r2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function getForward(yaw, pitch) {
  const cp = Math.cos(pitch);
  return [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
}

export function mountKistenkampf(container, { onScore, getBest, sound, net }) {
  const online = Boolean(net);
  let W = 860;
  let H = 540;
  let touchMode = isTouch();
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'position:absolute;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none;' +
    '-webkit-touch-callout:none;touch-action:none;border-radius:var(--radius-well,8px);background:#bfe3e6;';
  const glCanvas = document.createElement('canvas');
  glCanvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;' +
    'border-radius:0;box-shadow:none;object-fit:fill;touch-action:none;cursor:crosshair;';
  wrapper.appendChild(glCanvas);
  container.appendChild(wrapper);
  const view = createView(glCanvas);
  const ui = createPanel(wrapper, { maps: Object.fromEntries(MAP_IDS.map((id) => [id, getMap(id)])), weapons: WEAPONS, onAction });

  // -------------------- State --------------------
  // online
  let match = 'lobby'; // 'lobby' | 'live' | 'end'
  let mode = 'ffa'; // 'ffa' | 'team' | 'coop'
  let settings = { mode: 'ffa', map: 'hof', goal: 15, mins: 5, bots: 0, level: 1, items: 2 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    for (const k of Object.keys(settings)) if (typeof saved[k] === typeof settings[k]) settings[k] = saved[k];
  } catch {
    // defaults are fine
  }
  if (!LEVELS[settings.level]) settings.level = 1;
  if (![0, 1, 2, 3].includes(settings.items)) settings.items = 2;
  let round = 0;
  let timeLeft = 0;
  let teamScore = [0, 0];
  let winner = -1; // slot
  let winTeam = -1;
  let endedAt = -10;
  let feed = [];
  let killedBy = null;
  const roster = { names: new Map(), hostId: '', count: 0 };
  const boot = Math.floor(Math.random() * 92); // tells a reloaded page from the old one
  let hostBoot = -1;
  let metaV = 0;
  let ev = ''; // events since the last snapshot
  let snapSeq = 0;
  let lastSeq = -1;
  let lastSnapAt = 0;
  let lastKeyAt = -1e9;
  let forceKey = false;
  let sentWorld = '';
  let askedAt = -1e9;
  let pingAt = 0;
  let ping = 0;
  let savedAt = 0;
  let sendTimer = 0;
  let sentBody = '';
  let sentAt = 0;
  let shotSeq = 0;
  let shotsOut = [];
  let hurtsOut = [];
  let boltSeq = 0;
  let wetSeq = 0;
  let synced = false;
  let offNet = [];
  let ticker = null;
  let tickerUrl = '';
  const guessed = new Map(); // own shots already shown as hits
  const boltLog = new Map();
  const remotes = new Map(); // other players: truth on the host, buffered pictures on guests

  // phase: 'ready' (menu) | 'playing' | 'hold' (focus / mouse lock lost) | 'over'
  let phase = 'ready';
  let paused = false;
  let dirty = true;
  let demo = false; // bots splash around behind the menu
  let demoCast = [];
  let player = null;
  let weaponIdx = 0;
  let ammo = WEAPONS.map((w) => w.magSize);
  let cooldowns = [0, 0, 0];
  let fireQueued = 0;
  let reloadTimer = 0;
  let reloading = false;
  let reloadFull = 1;
  let paintBombs = []; // in the air
  let bombCool = 0;
  let bombHold = 0; // guest: own throw is on its way, the count of the host is old
  let got = null; // note about the last pick: { kind, text, sub, life }
  let healGlow = 0;
  let adsToggle = false;
  let adsAmount = 0;
  let vmKick = 0;
  let vmBob = 0;
  let muzzleFlash = 0;
  let dynamicSpread = 0;
  let shake = 0;
  let hitmarkerTimer = 0;
  let hitmarkerCrit = false;
  let hitmarkerKill = false;

  let bots = []; // enemies of the waves
  let corpses = [];
  let enemyBolts = [];
  let tracers = [];
  let sparks = [];
  let floatingTexts = [];
  let damageArcs = [];

  let score = 0;
  let wave = 1;
  let waveKills = 0;
  let waveQuota = 4;
  let waveSpawned = 0;
  let intermission = 0;
  let spawnTimer = 0;
  let volleyTimer = 0;
  let graceTimer = 0;
  let banner = null; // { text, sub, life }
  let overAt = 0;
  let botSeq = 0;
  let aimLock = null; // target near the crosshair (touch aim friction)

  let keys = {};
  let mouseFire = false;
  let mouseRightAds = false;
  const dragLook = { active: false, lastX: 0, lastY: 0 };
  const touches = new Map(); // pointerId -> { role, x, y, ox, oy }
  let stickX = 0;
  let stickY = 0;
  let pointerLocked = false;
  let lockPending = false;
  let lockEverWorked = false;
  let lockFails = 0;
  let dragMode = false; // pointer lock unavailable: drag to look
  let lastTouchAt = -1e9;
  let lastWheelAt = 0;

  let physAcc = 0;
  let time = 0;
  let clock = 0; // runs in menus too, for animations
  let rafId = 0;
  let lastTime = 0;
  let steppedAt = 0;
  let destroyed = false;

  // -------------------- World --------------------
  let map = null;
  let solidBoxes = [];
  let SPAWNS = [];
  let HX = 22;
  let HZ = 22;
  function useMap(id) {
    const next = getMap(id);
    view?.clearSplats();
    if (next === map) return;
    map = next;
    solidBoxes = map.solids;
    SPAWNS = map.spawns;
    HX = map.hx;
    HZ = map.hz;
    buildNav();
    view?.setWorld(map);
  }
  const nextMap = () => MAP_IDS[(MAP_IDS.indexOf(map?.id) + 1) % MAP_IDS.length];
  const insideArena = (x, z, r) => Math.abs(x) <= HX - r && Math.abs(z) <= HZ - r;
  function groundBelow(x, y, z) {
    let best = map.floor ? 0 : map.voidY - 0.02;
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (b.maxY > best && b.maxY <= y + 0.35 && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) best = b.maxY;
    }
    return best;
  }
  const HITBOX = (e) => (e.bid ? ENEMIES[e.ci].box : e.crouching ? DOLL_LOW : DOLL_BOX);

  // Wave scaling: compounding per wave, capped so it stays beatable.
  function difficulty(w) {
    const n = w - 1;
    const L = LEVELS[settings.level];
    const squad = online ? Math.max(1, activeCount()) : 1;
    const soft = touchMode && !online;
    return {
      quota: Math.max(3, Math.round(Math.min(30, Math.round(4 * Math.pow(1.22, n)) + n) * L.count * (1 + 0.6 * (squad - 1)))),
      concurrent: Math.min(11, Math.round(Math.min(7, 2 + Math.floor(n * 0.8)) * (0.6 + 0.4 * L.count)) + squad - 1),
      hp: Math.round(80 * L.hp * Math.pow(1.1, n)),
      speed: Math.min(7, 3.6 * L.speed * Math.pow(1.07, n)),
      damage: Math.min(24, 7 * L.dmg * Math.pow(1.08, n)) * (soft ? 0.75 : 1),
      fireGap: Math.max(0.5, 1.9 * L.gap * Math.pow(0.91, n)),
      spread: Math.max(0.025, 0.15 * L.spread * Math.pow(0.91, n)) * (soft ? 1.15 : 1),
      react: Math.max(0.25, 1.0 * L.gap * Math.pow(0.89, n)),
      volleyGap: Math.max(0.12, 0.55 * L.gap * Math.pow(0.87, n)) / Math.sqrt(squad),
      boltSpeed: Math.min(46, 27 * Math.pow(1.05, n)),
    };
  }

  // -------------------- 3D Collision & Raycasting --------------------
  function overlapsSolid(minX, minY, minZ, maxX, maxY, maxZ) {
    if (minX < -HX || maxX > HX || minZ < -HZ || maxZ > HZ) {
      return true;
    }
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (
        maxX > b.minX && minX < b.maxX &&
        maxY > b.minY && minY < b.maxY &&
        maxZ > b.minZ && minZ < b.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  // -------------------- Movement & Collision --------------------
  function touchesBox(ent, radius, height, b) {
    return (
      ent.x + radius > b.minX && ent.x - radius < b.maxX &&
      ent.y + height > b.minY && ent.y < b.maxY &&
      ent.z + radius > b.minZ && ent.z - radius < b.maxZ
    );
  }

  // Moves along one horizontal axis; the entity is always pushed back to the side it came from,
  // so it can never be thrown through a wall.
  function moveAxis(ent, axis, delta, radius, height) {
    const prev = ent[axis];
    const lo = axis === 'x' ? 'minX' : 'minZ';
    const hi = axis === 'x' ? 'maxX' : 'maxZ';
    const vel = axis === 'x' ? 'vx' : 'vz';
    ent[axis] = prev + delta;
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (!touchesBox(ent, radius, height, b)) continue;
      const rise = b.maxY - ent.y;
      if (
        rise > 0 && rise <= STEP_HEIGHT && ent.vy <= 0.5 &&
        !overlapsSolid(ent.x - radius, b.maxY + 0.001, ent.z - radius, ent.x + radius, b.maxY + height, ent.z + radius)
      ) {
        ent.y = b.maxY;
        ent.grounded = true;
        continue;
      }
      if (prev + radius <= b[lo] + 1e-4) ent[axis] = b[lo] - radius;
      else if (prev - radius >= b[hi] - 1e-4) ent[axis] = b[hi] + radius;
      else ent[axis] = prev;
      ent[vel] = 0;
    }
    const limit = (axis === 'x' ? HX : HZ) - radius;
    if (ent[axis] > limit) { ent[axis] = limit; ent[vel] = 0; }
    else if (ent[axis] < -limit) { ent[axis] = -limit; ent[vel] = 0; }
  }

  // Safety net: if something ended up inside a box, take the shortest way out.
  function depenetrate(ent, radius, height) {
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (!touchesBox(ent, radius - 0.01, height - 0.01, b)) continue;
      const exits = [
        ['x', b.minX - radius, ent.x - (b.minX - radius)],
        ['x', b.maxX + radius, b.maxX + radius - ent.x],
        ['z', b.minZ - radius, ent.z - (b.minZ - radius)],
        ['z', b.maxZ + radius, b.maxZ + radius - ent.z],
        ['y', b.maxY, b.maxY - ent.y],
      ];
      exits.sort((p, q) => p[2] - q[2]);
      const out = exits.find((e) => e[0] === 'y' || Math.abs(e[1]) <= (e[0] === 'x' ? HX : HZ) - radius);
      ent[out[0]] = out[1];
    }
  }

  function moveAndSlide3D(ent, radius, height, dt) {
    depenetrate(ent, radius, height);
    moveAxis(ent, 'x', ent.vx * dt, radius, height);
    moveAxis(ent, 'z', ent.vz * dt, radius, height);

    const prevY = ent.y;
    ent.vy -= GRAVITY * dt;
    ent.y += ent.vy * dt;
    ent.grounded = false;

    if (map.floor && ent.y <= 0) {
      ent.y = 0;
      ent.vy = 0;
      ent.grounded = true;
    }

    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (!touchesBox(ent, radius, height, b)) continue;
      if (ent.vy <= 0 && prevY >= b.maxY - 0.16) {
        ent.y = b.maxY;
        ent.vy = 0;
        ent.grounded = true;
        if (b.pad) { // springs
          ent.vy = b.pad;
          ent.grounded = false;
          if (ent === player) sound.jump?.();
        }
      } else if (ent.vy > 0 && prevY + height <= b.minY + 0.18) {
        ent.y = b.minY - height;
        ent.vy = 0;
      }
    }
  }

  // Slab Ray-AABB intersection returning hit distance t >= 0 or Infinity
  function rayIntersectAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ) {
    let tmin = 0.0;
    let tmax = 120.0;

    if (Math.abs(dx) < 1e-7) {
      if (ox < minX || ox > maxX) return Infinity;
    } else {
      let t1 = (minX - ox) / dx;
      let t2 = (maxX - ox) / dx;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }

    if (Math.abs(dy) < 1e-7) {
      if (oy < minY || oy > maxY) return Infinity;
    } else {
      let t1 = (minY - oy) / dy;
      let t2 = (maxY - oy) / dy;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }

    if (Math.abs(dz) < 1e-7) {
      if (oz < minZ || oz > maxZ) return Infinity;
    } else {
      let t1 = (minZ - oz) / dz;
      let t2 = (maxZ - oz) / dz;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }

    return tmin;
  }

  function raycastWorld(ox, oy, oz, dx, dy, dz, maxDist = 90) {
    let bestT = maxDist;
    // Floor hit
    if (map.floor && dy < -1e-5 && oy > 0) {
      const tf = -oy / dy;
      if (tf > 0 && tf < bestT) bestT = tf;
    }
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      const t = rayIntersectAABB(ox, oy, oz, dx, dy, dz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
      if (t < bestT) bestT = t;
    }
    return bestT;
  }

  function hasLineOfSight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const hitT = raycastWorld(ax, ay, az, dx / dist, dy / dist, dz / dist, dist);
    return hitT >= dist - 0.15;
  }

  // -------------------- Bot Navigation (layered flow field toward the player) --------------------
  const CELL = 0.8;
  const LAYERS = 3;
  let GRID = 0;
  let HALF = 0;
  let navH = null;
  let navQueue = null;
  const cellCenter = (i) => -HALF + (i + 0.5) * CELL;
  const cellOf = (v) => Math.max(0, Math.min(GRID - 1, Math.floor((v + HALF) / CELL)));

  function buildNav() {
    HALF = Math.max(HX, HZ);
    GRID = Math.round((HALF * 2) / CELL);
    navH = new Float32Array(GRID * GRID * LAYERS).fill(-1);
    navQueue = new Int32Array(GRID * GRID * LAYERS);
    waveField.dist = null;
    waveField.key = '';
    for (let gz = 0; gz < GRID; gz++) {
      for (let gx = 0; gx < GRID; gx++) {
        const x = cellCenter(gx);
        const z = cellCenter(gz);
        const under = solidBoxes.filter((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
        const heights = [...new Set([...(map.floor ? [0] : []), ...under.map((b) => b.maxY)])].sort((a, b) => a - b);
        let layer = 0;
        for (const h of heights) {
          if (layer >= LAYERS || h > 3.4) break;
          if (h < 0) continue;
          if (under.some((b) => h + 0.05 > b.minY && h + 0.05 < b.maxY)) continue;
          if (overlapsSolid(x - 0.38, h + STEP_HEIGHT + 0.01, z - 0.38, x + 0.38, h + 1.8, z + 0.38)) continue;
          navH[(gz * GRID + gx) * LAYERS + layer++] = h;
        }
      }
    }
  }

  // Node of cell (gx, gz) whose floor matches height y, or -1.
  function nodeAt(gx, gz, y, up = 0.5) {
    if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return -1;
    let best = -1;
    let bestGap = 1e9;
    for (let l = 0; l < LAYERS; l++) {
      const n = (gz * GRID + gx) * LAYERS + l;
      const h = navH[n];
      if (h < 0 || h > y + up) continue;
      if (y - h < bestGap) { bestGap = y - h; best = n; }
    }
    return best;
  }

  // Distances to the nearest of the given figures, breadth first.
  function fillField(field, list) {
    const goals = [];
    for (const t of list) {
      const gx = cellOf(t.x);
      const gz = cellOf(t.z);
      let goal = nodeAt(gx, gz, t.y);
      for (let dz = -1; dz <= 1 && goal < 0; dz++) {
        for (let dx = -1; dx <= 1 && goal < 0; dx++) goal = nodeAt(gx + dx, gz + dz, t.y);
      }
      if (goal >= 0) goals.push(goal);
    }
    const key = goals.join();
    if (!goals.length || (key === field.key && field.dist?.length === navH.length)) return;
    field.key = key;
    if (field.dist?.length !== navH.length) field.dist = new Int16Array(navH.length);
    const navDist = field.dist;
    navDist.fill(-1);
    let tail = 0;
    for (const g of goals) {
      if (navDist[g] >= 0) continue;
      navDist[g] = 0;
      navQueue[tail++] = g;
    }
    let head = 0;
    while (head < tail) {
      const v = navQueue[head++];
      const cell = (v / LAYERS) | 0;
      const vx = cell % GRID;
      const vz = (cell / GRID) | 0;
      const hv = navH[v];
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ux = vx + dx;
          const uz = vz + dz;
          if ((!dx && !dz) || ux < 0 || uz < 0 || ux >= GRID || uz >= GRID) continue;
          for (let l = 0; l < LAYERS; l++) {
            const u = (uz * GRID + ux) * LAYERS + l;
            const hu = navH[u];
            // Edge u -> v: step up at most STEP_HEIGHT, drops are fine.
            if (hu < 0 || navDist[u] >= 0 || hv - hu > STEP_HEIGHT) continue;
            if (dx && dz && (nodeAt(vx, uz, hu, STEP_HEIGHT) < 0 || nodeAt(ux, vz, hu, STEP_HEIGHT) < 0)) continue;
            navDist[u] = navDist[v] + 1;
            navQueue[tail++] = u;
          }
        }
      }
    }
  }

  // Direction for a bot that wants to reach the goal (null = no path known).
  function navDirection(b, field) {
    const navDist = field.dist;
    if (!navDist || navDist.length !== navH.length) return null;
    const gx = cellOf(b.x);
    const gz = cellOf(b.z);
    const own = nodeAt(gx, gz, b.y);
    let bestDist = own >= 0 && navDist[own] >= 0 ? navDist[own] : 32000;
    let bx = 0;
    let bz = 0;
    let found = false;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const n = nodeAt(gx + dx, gz + dz, b.y, STEP_HEIGHT);
        if (n < 0 || navDist[n] < 0 || navDist[n] >= bestDist) continue;
        if (dx && dz && (nodeAt(gx + dx, gz, b.y, STEP_HEIGHT) < 0 || nodeAt(gx, gz + dz, b.y, STEP_HEIGHT) < 0)) continue;
        bestDist = navDist[n];
        bx = cellCenter(gx + dx) - b.x;
        bz = cellCenter(gz + dz) - b.z;
        found = true;
      }
    }
    if (!found) return null;
    const len = Math.hypot(bx, bz) || 1;
    return [bx / len, bz / len];
  }


  // -------------------- Effects --------------------
  const quiet = () => demo || paused;
  const tone = (...a) => { if (!quiet()) sound.tone?.(...a); };
  const noise = (...a) => { if (!quiet()) sound.noise?.(...a); };
  // 0..1 by distance
  const near = (x, z) => 1 / (1 + Math.hypot(x - player.x, z - player.z) * 0.13);
  function shootSound(w, vol) {
    if (vol < 0.05) return;
    if (w === 0) { noise(0.05, 0.075 * vol, 1900); tone(430 + Math.random() * 40, 0.075, 'triangle', 0.1 * vol, 150); }
    else if (w === 1) { noise(0.17, 0.11 * vol, 900); tone(200, 0.2, 'sawtooth', 0.09 * vol, 55); tone(900, 0.05, 'triangle', 0.05 * vol, 300); }
    else { noise(0.13, 0.13 * vol, 620); tone(150, 0.14, 'sawtooth', 0.09 * vol, 48); }
  }
  const boltSound = (kind, x, z) => {
    const v = near(x, z);
    if (kind === 1) tone(520, 0.35, 'sine', 0.05 * v, 160);
    else if (kind === 2) { noise(0.25, 0.14 * v, 240); tone(90, 0.3, 'triangle', 0.13 * v, 40); }
    else if (kind === 3) { noise(0.12, 0.1 * v, 1500); tone(1100, 0.12, 'sawtooth', 0.04 * v, 200); }
    else tone(430, 0.07, 'square', 0.035 * v, 150);
  };

  function drops(x, y, z, c, count, speed = 1) {
    for (let i = 0; i < count && sparks.length < 170; i++) {
      sparks.push({
        x, y, z, vx: (Math.random() - 0.5) * 8 * speed, vy: (1 + Math.random() * 5) * speed, vz: (Math.random() - 0.5) * 8 * speed,
        c, s: 0.05 + Math.random() * 0.08, life: 0.35 + Math.random() * 0.4,
      });
    }
  }
  // Somebody is out: a big splash and puddles of paint around.
  function burst(x, y, z, c) {
    drops(x, y, z, c, 26, 1.25);
    for (let i = 0; i < 5; i++) {
      const px = x + (Math.random() - 0.5) * 2.2;
      const pz = z + (Math.random() - 0.5) * 2.2;
      const g = groundBelow(px, y, pz);
      if (g > map.voidY && y - g < 3) view?.splat(px, g, pz, 0, 1, 0, 0.45 + Math.random() * 0.5, c);
    }
    noise(0.14, 0.09 * near(x, z), 500);
    tone(260, 0.16, 'sine', 0.09 * near(x, z), 90);
  }

  // Which face was hit? Splats sit flat on it and do not hang over its edge.
  function wallSplat(x, y, z, size, c) {
    if (map.floor && y < 0.02) return view?.splat(x, 0, z, 0, 1, 0, size, c);
    const E = 0.012;
    for (const b of solidBoxes) {
      if (x < b.minX - E || x > b.maxX + E || y < b.minY - E || y > b.maxY + E || z < b.minZ - E || z > b.maxZ + E) continue;
      const fit = (v, a, d) => (d - a > size * 1.8 ? clamp(v, a + size * 0.85, d - size * 0.85) : (a + d) / 2);
      const s = Math.min(size, 0.62 * Math.max(0.3, Math.min(b.maxX - b.minX, b.maxZ - b.minZ, b.maxY - b.minY)));
      if (Math.abs(y - b.maxY) < E) return view?.splat(fit(x, b.minX, b.maxX), b.maxY, fit(z, b.minZ, b.maxZ), 0, 1, 0, s, c);
      if (Math.abs(x - b.minX) < E || Math.abs(x - b.maxX) < E) {
        const n = Math.abs(x - b.minX) < E ? -1 : 1;
        return view?.splat(n < 0 ? b.minX : b.maxX, fit(y, b.minY, b.maxY), fit(z, b.minZ, b.maxZ), n, 0, 0, s, c);
      }
      const n = Math.abs(z - b.minZ) < E ? -1 : 1;
      return view?.splat(fit(x, b.minX, b.maxX), fit(y, b.minY, b.maxY), n < 0 ? b.minZ : b.maxZ, 0, 0, n, s, c);
    }
  }

  const paintOf = (e) => (online || demo ? colorOf(e) : C.orange);
  function drawShot(e, shot, seen) {
    const f = getForward(shot.yaw, shot.pitch);
    const own = e === player;
    const side = own ? (1 - adsAmount) * 0.2 : 0.22;
    const mx = shot.o[0] + f[0] * 0.7 + Math.cos(shot.yaw) * side;
    const my = shot.o[1] + f[1] * 0.7 - (own ? 0.14 : 0.42);
    const mz = shot.o[2] + f[2] * 0.7 + Math.sin(shot.yaw) * side;
    const c = paintOf(e);
    trace(shot, seen, 0, (x, y, z, t, s, head) => {
      tracers.push({ x1: mx, y1: my, z1: mz, x2: x, y2: y, z2: z, len: Math.max(0.1, Math.hypot(x - mx, y - my, z - mz)), at: 0, c, hit: Boolean(s), head, wall: t < 84.5, size: shot.w === 1 ? 0.62 : shot.w === 2 ? 0.27 : 0.3 + Math.random() * 0.14 });
    });
  }

  function updateEffects(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.vy -= 17 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    for (let i = tracers.length - 1; i >= 0; i--) {
      const t = tracers[i];
      t.at += 230 * dt;
      if (t.at < t.len) continue;
      if (t.hit) drops(t.x2, t.y2, t.z2, t.c, t.head ? 9 : 5, 0.7);
      else if (t.wall) {
        wallSplat(t.x2, t.y2, t.z2, t.size, t.c);
        drops(t.x2, t.y2, t.z2, t.c, 3, 0.5);
      }
      tracers.splice(i, 1);
    }
    for (const list of [floatingTexts, damageArcs]) {
      for (let i = list.length - 1; i >= 0; i--) if ((list[i].life -= dt) <= 0) list.splice(i, 1);
    }
    for (const t of floatingTexts) t.wy += 0.9 * dt;
    for (let i = corpses.length - 1; i >= 0; i--) if ((corpses[i].dieT -= dt) <= 0) corpses.splice(i, 1);
    if (hitmarkerTimer > 0) hitmarkerTimer -= dt;
    if (muzzleFlash > 0) muzzleFlash -= dt;
    if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt * 1.8);
    if (banner && (banner.life -= dt) <= 0) banner = null;
    if (got && (got.life -= dt) <= 0) got = null;
    if (healGlow > 0) healGlow -= dt;
    if (bombCool > 0) bombCool -= dt;
    updateBombs(dt);
    vmKick *= Math.exp(-15 * dt);
    shake *= Math.exp(-11 * dt);
  }

  // The camera follows the fixed physics steps smoothly and fades corrections out.
  const cam = { x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, px: 0, py: 0, pz: 0 };
  function rememberStep() {
    cam.px = player.x; cam.py = player.y; cam.pz = player.z;
  }
  function settleCamera(from) {
    rememberStep();
    const far = !from || Math.hypot(from[0] - player.x, from[1] - player.y, from[2] - player.z) > 5;
    cam.ox = far ? 0 : from[0] - player.x;
    cam.oy = far ? 0 : from[1] - player.y;
    cam.oz = far ? 0 : from[2] - player.z;
  }
  function placeCamera(dt) {
    const k = phase === 'playing' || online ? Math.min(1, physAcc / FIXED_DT) : 1;
    const fade = Math.exp(-9 * dt);
    // Steps are climbed at once by the physics, the eye takes a moment.
    const rise = player.y - cam.py;
    if (rise > 0.12 && rise < 0.5 && player.grounded) { cam.oy -= rise; cam.py = player.y; }
    cam.ox *= fade; cam.oy *= Math.exp(-16 * dt); cam.oz *= fade;
    cam.x = cam.px + (player.x - cam.px) * k + cam.ox;
    cam.y = cam.py + (player.y - cam.py) * k + cam.oy + player.eyeHeight;
    cam.z = cam.pz + (player.z - cam.pz) * k + cam.oz;
  }

  // -------------------- Things to pick up --------------------
  const finds = createFinds({
    map: () => map,
    rate: () => settings.items,
    owner: () => demo || !online || net.isHost,
    me: () => player,
    all: () => entities(),
    bySlot: (n) => bySlot(n),
    emit: (s) => { if (online) ev += s; },
    nowMs: () => nowMs(),
    patience: () => Math.max(900, ping * 2 + 500),
    onTake,
    onLate(kind, e) {
      got = { kind, text: 'Zu spät', sub: e ? `${nameOf(e).slice(0, 14)} war schneller` : 'Schon weg', life: 1.6 };
      tone(300, 0.12, 'triangle', 0.07, 190);
    },
  });
  const healTo = (e) => (settings.items ? Math.min(HEAL_ALONE, e.maxHp) : e.maxHp);
  const pace = (e) => (has(e, RAPID) ? 0.6 : 1);

  // Somebody picked something up (e is null for a tin toy seen by a guest).
  function onTake(kind, o, e, mine) {
    const c = FINDS[kind].col;
    const v = mine ? 1 : near(o.x, o.z) * 0.7;
    if (kind === CRATE) {
      drops(o.x, o.y + 0.5, o.z, C.wood, 16, 1); drops(o.x, o.y + 0.6, o.z, C.teal, 6, 0.9);
      noise(0.16, 0.12 * v, 520); tone(190, 0.1, 'square', 0.05 * v, 80);
      return;
    }
    drops(o.x, o.y + 0.9, o.z, c, mine ? 12 : 16, 0.8);
    if (kind === RAPID && e?.mag) e.mag = WEAPONS.map((w) => w.magSize * 1.5);
    if (kind <= BIG) { tone(520, 0.12, 'sine', 0.1 * v, 780); tone(kind === BIG ? 1040 : 780, 0.26, 'sine', 0.08 * v, kind === BIG ? 1560 : 1040); }
    else if (kind === SHIELD) { tone(330, 0.22, 'triangle', 0.12 * v, 660); noise(0.08, 0.05 * v, 3200); }
    else if (kind === BOMB) { tone(180, 0.12, 'triangle', 0.13 * v, 120); tone(700, 0.08, 'square', 0.03 * v, 900); }
    else { tone(392, 0.1, 'square', 0.045 * v, 587); tone(784, 0.3, 'triangle', 0.1 * v, 1568); }
    if (!mine || demo) return;
    if (kind <= SHIELD) healGlow = 0.45;
    if (kind === RAPID) refill();
    got = { kind, text: FINDS[kind].name, sub: kind === BOMB ? (touchMode ? 'mit dem rosa Knopf werfen' : 'G zum Werfen') : FIND_NOTES[kind] || '', life: 1.7 };
  }

  function stepFinds(dt, takers) {
    const now = nowS();
    for (const e of entities()) {
      if (!e.fx.length) continue;
      const before = e === player ? e.fx.map((f) => Math.ceil(f.t)) : null;
      const n = e.fx.length;
      tickFx(e, dt, now);
      if (!before) continue;
      if (e.fx.length < n) tone(620, 0.25, 'triangle', 0.08, 210);
      else if (e.fx.some((f, i) => f.t < 3 && Math.ceil(f.t) < before[i])) tone(880, 0.05, 'sine', 0.05);
    }
    finds.tick(dt, takers);
  }

  // What a beaten figure leaves behind (solo game and host).
  function leaveLoot(e) {
    if (!settings.items) return;
    const g = groundBelow(e.x, e.y, e.z);
    if (g <= map.voidY) return;
    const put = (kind, dx = 0) => {
      const x = e.x + dx;
      const ok = dx && Math.abs(x) < HX - 1 && Math.abs(groundBelow(x, e.y, e.z) - g) < 0.1;
      finds.drop(kind, ok ? x : e.x, g, e.z);
    };
    if (e.bid) {
      if (e.ci === 5) { put(BIG); put(anyPower(), 1.6); return; }
      const f = [0, 0.6, 1, 1.6][settings.items] * (e.ci === 2 ? 2 : 1);
      let r = Math.random();
      for (const [kind, p] of [[SMALL, 0.2], [SHIELD, 0.045], [BOMB, 0.045], [-1, 0.06]]) if ((r -= p * f) <= 0) return put(kind < 0 ? anyPower() : kind);
    } else if (e.fx.length) put(e.fx.reduce((a, b) => (b.t > a.t ? b : a)).k); // the winner may take the effect over
    else if (Math.random() < 0.7) put(SMALL);
  }

  // -------------------- Paint bombs --------------------
  function canThrow() {
    return !paused && phase === 'playing' && bombCool <= 0 && player.bombs > 0 && (!online || (match === 'live' && player.alive && player.active));
  }
  function throwBomb() {
    if (!canThrow()) return;
    bombCool = 0.5;
    vmKick = 0.16;
    if (online && !net.isHost) {
      const shot = bombShot(player);
      shotSeq = (shotSeq + 1) % 92;
      shotsOut.push({ ...shot, seq: shotSeq, t: simMs(), claims: [], sent: 0 });
      player.bombs--;
      bombHold = Math.max(0.7, (ping * 2) / 1000 + 0.3);
      launch(player, shot);
    } else ownThrow(player);
  }
  const bombShot = (e) => readShot(new Reader(shotText({ w: THROW, o: [e.x, e.y + (e.eyeHeight || 1.58), e.z], yaw: e.yaw, pitch: e.pitch, spread: 0, seed: 0 })));
  function ownThrow(e) {
    e.bombs--;
    e.protectT = 0;
    const shot = bombShot(e);
    if (online) ev += 's' + u(e.slot, 1) + shotText(shot);
    launch(e, shot);
  }
  // Everybody flies the same curve; only the host (or the solo game) deals damage.
  function launch(e, shot, seq = 0) {
    const f = getForward(shot.yaw, shot.pitch);
    paintBombs.push({ by: e, seq, x: shot.o[0] + f[0] * 0.5, y: shot.o[1] + f[1] * 0.5 - 0.1, z: shot.o[2] + f[2] * 0.5, vx: f[0] * 18, vy: f[1] * 18 + 2.2, vz: f[2] * 18, life: 3, acc: 0 });
    const v = e === player ? 1 : near(shot.o[0], shot.o[2]);
    tone(300, 0.16, 'sine', 0.1 * v, 620);
  }
  function updateBombs(dt) {
    for (let i = paintBombs.length - 1; i >= 0; i--) {
      const b = paintBombs[i];
      const foes = visibleFoes(b.by);
      let boom = false;
      b.acc = Math.min(0.25, b.acc + dt);
      while (b.acc >= FIXED_DT && !boom) {
        b.acc -= FIXED_DT;
        b.vy -= GRAVITY * 0.8 * FIXED_DT;
        b.life -= FIXED_DT;
        const v = Math.hypot(b.vx, b.vy, b.vz) || 1;
        const len = v * FIXED_DT;
        const t = Math.min(len, raycastWorld(b.x, b.y, b.z, b.vx / v, b.vy / v, b.vz / v, len));
        boom = t < len || b.life <= 0 || b.y < map.voidY;
        const go = boom ? Math.max(0, t - 0.05) : t;
        b.x += (b.vx / v) * go; b.y += (b.vy / v) * go; b.z += (b.vz / v) * go;
        for (const s of foes) if (Math.hypot(s.x - b.x, s.z - b.z) < 0.8 && b.y > s.y - 0.2 && b.y < s.y + HITBOX(s.foe).top + 0.2) boom = true;
      }
      if (!boom) continue;
      paintBombs.splice(i, 1);
      explode(b);
    }
  }
  function explode(b) {
    const c = FINDS[BOMB].col;
    const paint = paintOf(b.by);
    drops(b.x, b.y + 0.2, b.z, c, 26, 1.7);
    drops(b.x, b.y + 0.2, b.z, paint, 20, 1.3);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, up = [-0.75, 0.05, -0.3, 0.5][i % 4], k = Math.sqrt(1 - up * up);
      const dx = Math.cos(a) * k, dz = Math.sin(a) * k;
      const t = raycastWorld(b.x, b.y + 0.15, b.z, dx, up, dz, BLAST);
      if (t < BLAST) wallSplat(b.x + dx * t, b.y + 0.15 + up * t, b.z + dz * t, 0.7 + Math.random() * 0.6, i % 3 ? paint : c);
    }
    const v = near(b.x, b.z);
    noise(0.32, 0.2 * v, 420); tone(130, 0.35, 'triangle', 0.17 * v, 38);
    shake = Math.min(1.3, shake + 1.1 * v);
    if (!demo && online && !net.isHost) return;
    let sum = 0;
    let points = 0;
    let at = null;
    for (const { foe } of visibleFoes(b.by)) {
      const h = HITBOX(foe).top;
      const d = Math.max(0, Math.hypot(foe.x - b.x, foe.y + h * 0.5 - b.y, foe.z - b.z) - 0.5);
      if (d > BLAST || !hasLineOfSight(b.x, b.y + 0.15, b.z, foe.x, foe.y + h * 0.6, foe.z)) continue;
      const full = foe.bid ? 130 * Math.pow(1.07, wave - 1) : 85;
      const dmg = Math.round(full * (1 - 0.65 * (d / BLAST)) * (had(b.by, POWER, nowS()) ? 2 : 1));
      const res = strike(b.by, foe, dmg, false, THROW, (foe.x - b.x) * 2, (foe.z - b.z) * 2);
      if (!res) continue;
      sum += dmg;
      at = [foe.x, foe.y + h * 0.8, foe.z];
      if (res.killed) points += res.points;
    }
    bots = bots.filter((o) => !o.dead);
    if (at) tellShooter(b.by, b.seq, sum, false, points > 0, points, at);
  }

  // -------------------- Waves --------------------
  function pickSpawn(far = 13) {
    let best = SPAWNS[0];
    let bestScore = -1e9;
    for (const p of SPAWNS) {
      let s = 30 + Math.random() * 8;
      for (const t of targets()) {
        const d = Math.hypot(p[0] - t.x, p[1] - t.z);
        let v = Math.min(d, 26) + Math.random() * 8;
        if (d < far) v -= 100;
        if (hasLineOfSight(p[0], (p[2] || 0) + 1.55, p[1], t.x, t.y + t.eyeHeight, t.z)) v -= 30;
        s = Math.min(s, v);
      }
      if (bots.some((o) => Math.hypot(o.x - p[0], o.z - p[1]) < 2.4)) s -= 60;
      if (s > bestScore) { bestScore = s; best = p; }
    }
    return best;
  }

  function placeBot(b) {
    const p = pickSpawn();
    b.x = p[0] + (Math.random() - 0.5);
    b.z = p[1] + (Math.random() - 0.5);
    b.y = b.ci === 4 ? 6 : p[2] || 0;
    b.vx = b.vy = b.vz = 0;
    b.yaw = Math.atan2(-b.x, b.z);
    b.spawnT = 0.6;
    b.lostTime = 0;
    b.stuckT = 0;
    b.detour = 0;
    b.lastX = b.x;
    b.lastZ = b.z;
    b.track?.cut();
  }

  function makeEnemy(ci, bid) {
    const kind = ENEMIES[ci] || ENEMIES[0];
    return {
      bid, ci: ENEMIES[ci] ? ci : 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true, hp: 1, maxHp: 1, worth: kind.worth,
      hitFlash: 0, walkPhase: Math.random() * Math.PI * 2, strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: 0.8 + Math.random() * 1.1,
      fireTimer: 1, react: 1, seen: false, losTimer: Math.random() * 0.1, charge: 0, spawnT: 0, groundY: 0, pred: 0, predT: 0, gone: false,
      track: online ? new Track() : null, sent: '',
    };
  }

  const bossWave = (w) => w % 5 === 0;
  function pickKind() {
    if (bossWave(wave) && waveSpawned === 0) return 5;
    const alive = (ci) => bots.filter((b) => b.ci === ci).length;
    const bag = [[0, 5]];
    if (wave >= 2) bag.push([1, 2.5]);
    if (wave >= 3 && alive(3) < 2) bag.push([3, 1.4]);
    if (wave >= 4 && alive(4) < 3) bag.push([4, 1.7]);
    if (wave >= 5 && alive(2) < 2) bag.push([2, 1.5]);
    // The first enemy of the wave that introduces a kind is that kind.
    if (waveSpawned === 1 && wave >= 2 && wave <= 4) return [1, 3, 4][wave - 2];
    if (waveSpawned === 1 && wave === 6) return 2;
    let r = Math.random() * bag.reduce((s, b) => s + b[1], 0);
    for (const [ci, w] of bag) if ((r -= w) <= 0) return ci;
    return 0;
  }

  function spawnBot() {
    const d = difficulty(wave);
    botSeq = (botSeq % 8000) + 1;
    const b = makeEnemy(pickKind(), botSeq);
    const k = ENEMIES[b.ci];
    b.hp = b.maxHp = Math.min(8000, Math.round((b.ci === 5 ? 80 * LEVELS[settings.level].hp * (0.8 + wave * 0.06) : d.hp) * k.hp));
    b.worth = Math.round(k.worth * LEVELS[settings.level].pts);
    b.fireTimer = 0.3 + Math.random() * d.fireGap;
    b.react = d.react;
    placeBot(b);
    bots.push(b);
    waveSpawned++;
    if (b.ci === 5) showBanner('Der Nussknacker', 'Spring über seine Wellen', 3);
  }

  function enemyDies(b, by) {
    burst(b.x, b.y + 0.9, b.z, by ? paintOf(by) : C.orange);
    drops(b.x, b.y + 1, b.z, C.yellow, 6, 1.2);
    corpses.push({ enemy: true, bid: b.bid, ci: b.ci, x: b.x, y: b.y, z: b.z, yaw: b.yaw, walkPhase: b.walkPhase, hitFlash: 0, charge: 0, hp: 0, maxHp: 1, dieT: 0.5 });
  }

  function showBanner(text, sub = '', life = 2.2) {
    banner = { text, sub, life };
  }

  function startWave() {
    const d = difficulty(wave);
    waveKills = 0;
    waveSpawned = 0;
    waveQuota = bossWave(wave) ? Math.round(d.quota * 0.6) + 1 : d.quota;
    spawnTimer = 0;
    showBanner(`Welle ${wave}`, `${waveQuota} Gegner`);
    if (online) ev += 'w' + u(wave, 1) + u(waveQuota, 2);
    if (!quiet()) sound.powerup?.();
  }

  // Between waves: bonus, full health and paint, a few seconds to breathe.
  function clearWave() {
    const bonus = Math.round(250 * wave * LEVELS[settings.level].pts);
    for (const e of entities()) {
      if (online && !e.active) continue;
      e.score += bonus;
      e.hp = e.maxHp;
      if (online && !e.alive) spawnEntity(e);
    }
    score = player.score;
    onScore(score);
    if (online) ev += 'W' + u(wave, 1) + u(bonus, 2);
    refill();
    enemyBolts = [];
    showBanner(`Welle ${wave} geschafft`, `+${bonus} Punkte, Leben und Farbe voll`, 3);
    sound.clearLine?.(wave);
    wave++;
    waveKills = 0;
    waveSpawned = 0;
    waveQuota = difficulty(wave).quota;
    intermission = 4;
  }
  function refill() {
    ammo = WEAPONS.map((w) => w.magSize);
    reloading = false;
    reloadTimer = 0;
  }

  function waveFlow(dt) {
    if (intermission > 0) {
      intermission -= dt;
      if (intermission <= 0) startWave();
      return;
    }
    spawnTimer -= dt;
    if (waveSpawned < waveQuota) {
      if (bots.length < difficulty(wave).concurrent && spawnTimer <= 0) {
        spawnBot();
        spawnTimer = 0.7;
      }
    } else if (bots.length === 0) clearWave();
  }

  function startReload() {
    const wep = WEAPONS[weaponIdx];
    if (phase !== 'playing' || reloading || ammo[weaponIdx] >= wep.magSize) return;
    reloading = true;
    reloadTimer = reloadFull = wep.reloadTime * pace(player);
    sound.card?.();
  }

  function switchWeapon(idx) {
    const next = ((idx % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    if (phase !== 'playing' || next === weaponIdx) return;
    weaponIdx = next;
    reloading = false;
    reloadTimer = 0;
    adsToggle = false;
    fireQueued = 0;
    // Short draw time; each weapon keeps its own cycle time, so switching cannot skip it.
    cooldowns[next] = Math.max(cooldowns[next], 0.22);
    vmKick = 0.1;
    sound.click?.();
    if (ammo[next] === 0) startReload();
  }

  // -------------------- Shooting --------------------
  function fireCurrentWeapon() {
    if (paused || phase !== 'playing' || reloading) return;
    if (online && (match !== 'live' || !player.alive || !player.active)) return;
    if (cooldowns[weaponIdx] > 0) return;
    const wep = WEAPONS[weaponIdx];
    if (ammo[weaponIdx] <= 0) {
      startReload();
      return;
    }
    fireQueued = 0;
    ammo[weaponIdx]--;
    cooldowns[weaponIdx] = wep.fireInterval * pace(player);
    vmKick = Math.min(0.22, vmKick + wep.recoilKick);
    muzzleFlash = 0.055;
    shake = Math.min(1, shake + wep.recoilKick * 2.2);
    shootSound(weaponIdx, 1);

    const f = getForward(player.yaw, player.pitch);
    // Shotgun airborne recoil jump-boost
    if (wep.jumpBoost && !player.grounded) {
      player.vx -= f[0] * 4.6;
      player.vy = Math.min(9.6, player.vy - f[1] * 6.8);
      player.vz -= f[2] * 4.6;
    }
    const spread = (adsAmount > 0.65 ? wep.spreadAds : wep.spreadHip) + dynamicSpread * 0.35;
    dynamicSpread = Math.min(0.05, dynamicSpread + 0.014);
    // Rounded exactly like on the wire: everybody computes the same pellets.
    const shot = readShot(new Reader(shotText({
      w: weaponIdx, o: [player.x, player.y + player.eyeHeight, player.z], yaw: player.yaw, pitch: player.pitch, spread,
      seed: Math.floor(Math.random() * 8464),
    })));
    const seen = visibleFoes(player);
    finds.shoot(player, crateRay(shot));
    if (online && !net.isHost) predictShot(shot, seen);
    else {
      player.protectT = 0;
      if (online) ev += 's' + u(player.slot, 1) + shotText(shot);
      resolveShot(player, shot, seen, 0);
      drawShot(player, shot, seen);
    }
    player.pitch = Math.min(1.48, player.pitch + wep.recoilPitch * (adsAmount > 0.5 ? 0.65 : 1.0));
    if (ammo[weaponIdx] === 0) startReload();
  }

  // The figures a shooter can hit, where this screen shows them.
  function visibleFoes(shooter) {
    const list = waves() ? bots.filter((b) => !b.dead && !b.gone) : targets().filter((e) => isFoe(shooter, e));
    return list.map((foe) => ({ foe, x: foe.x, y: foe.y, z: foe.z }));
  }

  /** Did a pellet of this shot pass through a box before it hit a wall? */
  function crateRay(shot) {
    let rays = null;
    return (...box) => {
      const [ox, oy, oz] = shot.o;
      rays ||= shotDirs(shot).map((d) => [...d, raycastWorld(ox, oy, oz, ...d, 60)]);
      return rays.some(([dx, dy, dz, t]) => rayIntersectAABB(ox, oy, oz, dx, dy, dz, ...box) < t);
    };
  }

  function shotDirs(shot) {
    const rnd = seeded(shot.seed);
    const f = getForward(shot.yaw, shot.pitch);
    const rx = Math.cos(shot.yaw), rz = Math.sin(shot.yaw);
    const ux = -Math.sin(shot.yaw) * Math.sin(shot.pitch), uy = Math.cos(shot.pitch), uz = Math.cos(shot.yaw) * Math.sin(shot.pitch);
    const dirs = [];
    for (let p = 0; p < WEAPONS[shot.w].pellets; p++) {
      const sx = (rnd() - 0.5) * 2 * shot.spread;
      const sy = (rnd() - 0.5) * 2 * shot.spread;
      const dx = f[0] + rx * sx + ux * sy, dy = f[1] + uy * sy, dz = f[2] + rz * sx + uz * sy;
      const len = Math.hypot(dx, dy, dz) || 1;
      dirs.push([dx / len, dy / len, dz / len]);
    }
    return dirs;
  }

  /** Follows every pellet: fn(end point, distance, hit entry or null, head). */
  function trace(shot, seen, pad, fn) {
    const [ox, oy, oz] = shot.o;
    for (const [dx, dy, dz] of shotDirs(shot)) {
      let bestT = raycastWorld(ox, oy, oz, dx, dy, dz, 85);
      let best = null;
      let head = false;
      for (const s of seen) {
        const h = HITBOX(s.foe);
        const headT = rayIntersectAABB(ox, oy, oz, dx, dy, dz,
          s.x - h.hr - pad, s.y + h.neck, s.z - h.hr - pad, s.x + h.hr + pad, s.y + h.top + pad, s.z + h.hr + pad);
        if (headT < bestT) { bestT = headT; best = s; head = true; }
        const bodyT = rayIntersectAABB(ox, oy, oz, dx, dy, dz,
          s.x - h.r - pad, s.y, s.z - h.r - pad, s.x + h.r + pad, s.y + h.neck, s.z + h.r + pad);
        if (bodyT < bestT) { bestT = bodyT; best = s; head = false; }
      }
      fn(ox + dx * bestT, oy + dy * bestT, oz + dz * bestT, bestT, best, head, dx, dy, dz);
    }
  }

  // Guest: everything visible happens now, the host confirms points and kills a moment later.
  function predictShot(shot, seen) {
    const claims = [];
    const hits = new Map();
    trace(shot, seen, touchMode ? 0.1 : 0, (x, y, z, t, s, head) => {
      if (!s) return;
      const { foe } = s;
      if (!hits.has(foe)) {
        claims.push([foe.bid ? foe.bid + 10 : foe.slot, foe.track.viewT]);
        hits.set(foe, { dmg: 0, head: false, x, y, z });
      }
      const h = hits.get(foe);
      h.dmg += WEAPONS[shot.w].damage * (head ? 2 : 1) * (has(player, POWER) ? 2 : 1);
      h.head ||= head;
    });
    shotSeq = (shotSeq + 1) % 92;
    shotsOut.push({ ...shot, seq: shotSeq, t: simMs(), claims, sent: 0 });
    let dmg = 0;
    let at = null;
    for (const [foe, h] of hits) {
      // Shielded, or already out by our own count: the host's word is on its way.
      if (foe.protectT > 0 || foe.lost || (!foe.bid && foe.pred >= foe.hp + foe.shield)) continue;
      foe.hitFlash = 0.1;
      dmg += h.dmg;
      at = h;
      foe.pred += h.dmg;
      foe.predT = 0.7;
      if (foe.bid) {
        if (foe.pred >= foe.hp && !foe.gone) {
          foe.gone = true;
          enemyDies(foe, player);
        }
      }
    }
    if (at) {
      hitFeedback(at.head, false);
      damageText(at.x, at.y, at.z, dmg, at.head);
      guessed.set(shotSeq, nowMs());
    }
    drawShot(player, shot, seen);
  }

  function confirmHit(seq, dmg, head, kill, pts, x, y, z) {
    const known = nowMs() - (guessed.get(seq) ?? -1e9) < 2000;
    guessed.delete(seq);
    if (!known || kill) hitFeedback(head, kill);
    if (kill) killText(x, y, z, pts, head);
    else if (!known) damageText(x, y, z, dmg, head);
  }

  function damageText(x, y, z, dmg, head) {
    floatingTexts.push({ wx: x, wy: y + 0.2, wz: z, text: `${dmg}`, big: head, life: 0.65 });
  }
  function killText(x, y, z, pts, head) {
    floatingTexts.push({ wx: x, wy: y + 0.7, wz: z, text: head ? `+${pts} Kopftreffer` : `+${pts}`, big: true, life: 1.05 });
  }

  function hitFeedback(crit, kill) {
    hitmarkerTimer = kill ? 0.3 : 0.14;
    hitmarkerCrit = crit;
    hitmarkerKill = kill;
    sound.hitmarker?.();
    if (kill) sound.score?.();
  }

  function addKill(shooter, head, worth = 100) {
    shooter.streak = shooter.streakT > 0 ? shooter.streak + 1 : 1;
    shooter.streakT = 4.5;
    const pts = Math.round((head ? worth * 1.5 : worth) + Math.min(150, (shooter.streak - 1) * 25));
    shooter.score += pts;
    shooter.kills++;
    if (head) shooter.heads++;
    if (shooter === player) {
      if (STREAKS[shooter.streak]) showBanner(STREAKS[shooter.streak], '', 1.6);
      score = shooter.score;
      onScore(score);
    }
    return pts;
  }

  // Offline and host only: one hit counts. Null if the target cannot be hurt.
  function strike(shooter, foe, d, head, wi, px, pz) {
    if (foe.bid ? foe.dead : !foe.alive || foe.protectT > 0 || foe.lost) return null;
    let killed = false;
    if (foe.bid) {
      foe.hp -= d;
      if (foe.ci !== 5) foe.vx += px, foe.vz += pz;
      foe.hitFlash = 0.1;
      foe.react = Math.min(foe.react, 0.35);
      if (foe.hp <= 0) {
        killed = true;
        foe.dead = true;
        waveKills++;
        enemyDies(foe, shooter);
        if (online) ev += 'd' + u(foe.bid, 2) + u(shooter.slot, 1);
        leaveLoot(foe);
      }
    } else {
      hurtEntity(foe, d, shooter.x, shooter.z, shooter, wi, head);
      killed = !foe.alive;
      if (killed && mode === 'team') teamScore[shooter.team]++;
    }
    return { killed, points: killed ? addKill(shooter, head, foe.worth) : 0 };
  }
  function tellShooter(shooter, seq, dmg, crit, kill, points, at) {
    if (shooter.bot) return;
    if (shooter === player) {
      hitFeedback(crit, kill);
      if (kill) killText(...at, points, crit);
      else damageText(...at, dmg, crit);
    } else ev += 'c' + u(shooter.slot, 1) + u(seq, 1) + u(dmg, 2) + u((crit ? 1 : 0) | (kill ? 2 : 0), 1) + u(points, 2) + xyz(...at);
  }

  // Offline and host only: real damage. `seen` says where the shooter saw each target.
  function resolveShot(shooter, shot, seen, seq) {
    const wep = WEAPONS[shot.w];
    const local = shooter === player;
    const power = had(shooter, POWER, nowS()) ? 2 : 1;
    let dmg = 0;
    let crit = false;
    let kill = false;
    let points = 0;
    let at = null;
    const pad = (local ? touchMode : shooter.touch) ? 0.1 : local ? 0 : 0.05;
    trace(shot, seen, pad, (x, y, z, t, s, head, dx, dy, dz) => {
      if (!s) return;
      const d = Math.round(wep.damage * (head ? 2 : 1) * power * (shooter.bot ? LEVELS[demo ? 1 : settings.level].bot : 1));
      const res = strike(shooter, s.foe, d, head, shot.w, dx * 0.8, dz * 0.8);
      if (!res) return;
      dmg += d;
      at = [x, y, z];
      crit ||= head;
      if (res.killed) kill = true;
      points += res.points;
    });
    bots = bots.filter((b) => !b.dead);
    if (at) tellShooter(shooter, seq, dmg, crit, kill, points, at);
  }

  // Somebody else fired: streaks, splats and sound, no rules.
  function showShot(e, shot) {
    if (e && shot.w === THROW && finite(shot.seed)) return launch(e, shot);
    if (!e || !WEAPONS[shot.w] || !finite(shot.seed)) return;
    e.kick = 1;
    drawShot(e, shot, waves() ? visibleFoes(e) : targets().filter((o) => o !== e).map((foe) => ({ foe, x: foe.x, y: foe.y, z: foe.z })));
    const d = Math.hypot(shot.o[0] - player.x, shot.o[2] - player.z);
    shootSound(shot.w, 0.75 / (1 + d * 0.12));
  }

  function releaseInput() {
    keys = {};
    mouseFire = false;
    mouseRightAds = false;
    dragLook.active = false;
    fireQueued = 0;
    touches.clear();
    stickX = 0;
    stickY = 0;
  }

  function restart() {
    const [sx, sz, sy = 0] = map.start;
    player = {
      ...(online ? newEntity(net.selfId) : { id: '', slot: 0, team: 0, track: null, protectT: 0, eyeHeight: 1.58, hp: 100, maxHp: 100, ...carries() }),
      x: sx, y: sy, z: sz, vx: 0, vy: 0, vz: 0, yaw: Math.atan2(-sx, sz), pitch: 0, roll: 0,
      grounded: true, crouching: false, sliding: false, slideBoostTimer: 0, lastDamageTime: -10, hurtFlash: 0,
      active: !online, alive: true, score: 0, kills: 0, deaths: 0, heads: 0, streak: 0, streakT: 0, respawnT: 0, idleSince: 0,
      slot: player?.slot || 0, team: player?.team || 0, spawnSeq: player?.spawnSeq ?? Math.floor(Math.random() * 92), fixSeq: player?.fixSeq ?? 0,
    };
    shotsOut = [];
    hurtsOut = [];
    boltLog.clear();
    guessed.clear();
    releaseInput();
    weaponIdx = 0;
    refill();
    cooldowns = [0, 0, 0];
    adsToggle = false;
    adsAmount = vmKick = vmBob = muzzleFlash = dynamicSpread = hitmarkerTimer = shake = 0;
    bots = [];
    corpses = [];
    enemyBolts = [];
    tracers = [];
    sparks = [];
    floatingTexts = [];
    damageArcs = [];
    paintBombs = [];
    got = null;
    healGlow = bombCool = bombHold = 0;
    finds.reset();
    killedBy = null;
    score = 0;
    wave = 1;
    waveKills = waveSpawned = 0;
    waveQuota = difficulty(1).quota;
    intermission = volleyTimer = graceTimer = 0;
    banner = null;
    ev = '';
    aimLock = null;
    waveField.key = '';
    physAcc = 0;
    settleCamera();
    phase = 'ready';
    dirty = true;
    onScore(0);
  }

  // Offline: back to the start screen.
  function toMenu() {
    restart();
    unlockPointer();
  }

  // -------------------- Flow: start / hold / resume --------------------
  function lockSupported() {
    return !touchMode && !dragMode && typeof glCanvas.requestPointerLock === 'function';
  }

  function onLockFailed() {
    if (!lockPending) return;
    lockPending = false;
    lockFails++;
    // Browsers refuse a re-lock for about a second after Esc: wait for another click.
    // If locking never works, fall back to drag-to-look.
    if (lockEverWorked && lockFails < 3) setHold();
    else dragMode = true;
    dirty = true;
  }

  function requestLock() {
    if (!lockSupported() || document.pointerLockElement === glCanvas) return;
    lockPending = true;
    try {
      const req = glCanvas.requestPointerLock();
      if (req && typeof req.catch === 'function') req.catch(onLockFailed);
    } catch {
      onLockFailed();
    }
  }

  function setHold() {
    if (phase !== 'playing') return;
    phase = 'hold';
    releaseInput();
    dirty = true;
  }

  const unlockPointer = () => { if (document.pointerLockElement === glCanvas) document.exitPointerLock?.(); };

  function begin() {
    if (!view || paused) return;
    if (online) {
      if (match !== 'live' || phase === 'playing') return;
      stopDemo();
      releaseInput();
      phase = 'playing';
      if (net.isHost) {
        player.idleSince = 0;
        if (!player.active) spawnEntity(player);
      }
      sendTimer = 0;
    } else {
      if (phase === 'over' && performance.now() - overAt < 700) return;
      const fresh = phase === 'over' || phase === 'ready';
      stopDemo();
      if (fresh) {
        useMap(settings.map === 'mix' ? map.id : settings.map);
        restart();
        intermission = 3;
        showBanner(map.name, LEVELS[settings.level].name, 2.6);
      } else graceTimer = 1.2;
      phase = 'playing';
      lastTime = 0;
    }
    dirty = true;
    // Keep Space/Enter away from a focused portal button.
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    requestLock();
  }

  function endGame() {
    phase = 'over';
    overAt = performance.now();
    releaseInput();
    unlockPointer();
    sound.gameover?.();
    dirty = true;
  }

  function lookBy(dx, dy, sens) {
    player.yaw += dx * sens;
    player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - dy * sens));
  }

  // -------------------- Movement: 120 steps per second --------------------
  function updatePlayer(dt) {
    rememberStep();
    const keyTurnSpd = 2.4;
    if (keys.ArrowLeft) player.yaw -= keyTurnSpd * dt;
    if (keys.ArrowRight) player.yaw += keyTurnSpd * dt;
    if (keys.ArrowUp) player.pitch = Math.min(1.48, player.pitch + 1.8 * dt);
    if (keys.ArrowDown) player.pitch = Math.max(-1.48, player.pitch - 1.8 * dt);

    let slideHeld = Boolean(keys.KeyC);
    let jumpHeld = Boolean(keys.Space);
    for (const t of touches.values()) {
      if (t.role === 'slide') slideHeld = true;
      if (t.role === 'jump') jumpHeld = true;
    }

    if (!slideHeld && player.crouching) {
      // Only stand up if there is headroom
      if (!overlapsSolid(player.x - PLAYER_R, player.y + 1.15, player.z - PLAYER_R, player.x + PLAYER_R, player.y + 1.76, player.z + PLAYER_R)) {
        player.crouching = false;
        player.sliding = false;
      }
    } else if (slideHeld) {
      const hSpd = Math.hypot(player.vx, player.vz);
      if (!player.crouching && player.grounded && hSpd > 5.5 && player.slideBoostTimer <= 0) {
        // Slide forward impulse
        player.sliding = true;
        player.slideBoostTimer = 0.35;
        const boost = Math.min(13.8, hSpd * 1.18) / hSpd;
        player.vx *= boost;
        player.vz *= boost;
      }
      player.crouching = true;
    }

    if (player.slideBoostTimer > 0) player.slideBoostTimer -= dt;

    const targetEye = player.crouching ? 1.02 : 1.58;
    player.eyeHeight += (targetEye - player.eyeHeight) * Math.min(1, 22 * dt);

    const fwdX = Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = Math.sin(player.yaw);

    const moveF = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stickY;
    const moveR = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stickX;
    let wishX = fwdX * moveF + rightX * moveR;
    let wishZ = fwdZ * moveF + rightZ * moveR;
    const wishLen = Math.hypot(wishX, wishZ);
    const throttle = Math.min(1, wishLen);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const targetRoll = -Math.max(-1, Math.min(1, moveR)) * 0.018 + (player.sliding ? 0.025 : 0);
    player.roll += (targetRoll - player.roll) * Math.min(1, 14 * dt);

    const fast = has(player, SPEED) ? 1.32 : 1;
    // Holding jump auto-hops on touchdown
    const wasGrounded = player.grounded;
    if (jumpHeld && player.grounded) {
      player.vy = has(player, JUMP) ? 10.7 : 7.55;
      player.grounded = false;
      if (player.sliding) {
        const hs = Math.hypot(player.vx, player.vz);
        if (hs > 4 && hs < 13.5) {
          player.vx *= 1.05;
          player.vz *= 1.05;
        }
      }
      sound.jump?.();
    }

    if (player.grounded) {
      const friction = player.sliding ? 2.2 : 10.5;
      const spd = Math.hypot(player.vx, player.vz);
      if (spd < 4.2) player.sliding = false;
      if (spd > 0.0001) {
        const k = Math.max(0, spd - spd * friction * dt) / spd;
        player.vx *= k;
        player.vz *= k;
      }

      const maxSpd = (adsAmount > 0.5 ? 5.6 : player.crouching && !player.sliding ? 5.0 : 8.5) * throttle * fast;
      const addSpd = maxSpd - (player.vx * wishX + player.vz * wishZ);
      if (addSpd > 0 && wishLen > 0) {
        const accel = Math.min(addSpd, 88.0 * dt);
        player.vx += wishX * accel;
        player.vz += wishZ * accel;
      }
    } else {
      // Air-strafe acceleration
      const addSpd = 8.8 * throttle * fast - (player.vx * wishX + player.vz * wishZ);
      if (addSpd > 0 && wishLen > 0) {
        const accel = Math.min(addSpd, 28.0 * dt);
        player.vx += wishX * accel;
        player.vz += wishZ * accel;
      }
      if (Math.hypot(player.vx, player.vz) > 14.5) {
        player.vx *= 1 - 1.5 * dt;
        player.vz *= 1 - 1.5 * dt;
      }
    }

    moveAndSlide3D(player, PLAYER_R, player.crouching ? 1.15 : 1.75, dt);
    if (player.y < map.voidY) {
      fallIn(player);
      return;
    }

    if (!wasGrounded && player.grounded && slideHeld && Math.hypot(player.vx, player.vz) > 5.5) {
      player.sliding = true;
    }
  }

  // Fell into the water: a cold bath, then back on dry land.
  function fallIn(e) {
    const x = e.x;
    const z = e.z;
    drops(x, map.voidY + 0.2, z, C.sky, 22, 1.3);
    noise(0.3, 0.12 * near(x, z), 700);
    let best = SPAWNS[0];
    for (const p of SPAWNS) if (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(best[0] - x, best[1] - z)) best = p;
    Object.assign(e, { x: best[0], z: best[1], y: best[2] || 0, vx: 0, vy: 0, vz: 0 });
    if (e === player) {
      wetSeq = (wetSeq + 1) % 92;
      settleCamera();
      showBanner('Platsch', 'Zurück aufs Trockene', 1.3);
      if (online && !net.isHost) return; // the host takes the health
    }
    hurtEntity(e, FALL_DAMAGE, x, z, null);
  }

  // Offline: the player. Online: the closest visible living player, else the closest.
  function botTarget(b, dt) {
    if (!online) return player;
    b.targetTimer = (b.targetTimer || 0) - dt;
    if (b.targetTimer <= 0 || !b.target?.alive || !b.target.active) {
      b.targetTimer = 0.5;
      let best = 1e9;
      b.target = null;
      for (const t of targets()) {
        if (t.lost) continue;
        const d = Math.hypot(t.x - b.x, t.z - b.z) + (hasLineOfSight(b.x, b.y + 1.55, b.z, t.x, t.y + 1.4, t.z) ? 0 : 20);
        if (d < best) { best = d; b.target = t; }
      }
    }
    return b.target;
  }

  function shootBolt(b, kind, x, y, z, dx, dy, dz, speed, dmg) {
    const len = Math.hypot(dx, dy, dz) || 1;
    boltSeq = (boltSeq + 1) % 8464;
    const bolt = { id: boltSeq, kind, x, y, z, vx: (dx / len) * speed, vy: (dy / len) * speed, vz: (dz / len) * speed, srcX: b.x, srcZ: b.z, dmg: Math.max(1, Math.round(dmg)), life: 2.4, r: 0 };
    enemyBolts.push(bolt);
    if (online) {
      boltLog.set(bolt.id, bolt);
      boltLog.delete((boltSeq + 8464 - 250) % 8464);
      ev += 'b' + u(bolt.id, 2) + u(kind, 1) + xyz(x, y, z) + ang(Math.atan2(dx, -dz), 3) + ang(Math.asin(dy / len), 3) + u(speed * 100, 2) + pos(b.x) + pos(b.z);
    }
    boltSound(kind, b.x, b.z);
  }

  function flyBrummer(b, d, dt, tgt) {
    const dx = tgt.x - b.x, dz = tgt.z - b.z;
    const dist = Math.hypot(dx, dz) || 1;
    b.yaw += clamp(turn(b.yaw, Math.atan2(dx, -dz)), -3 * dt, 3 * dt);
    const want = dist > 1.5 ? d.speed * 0.85 : 0;
    const sway = Math.sin(clock * 1.7 + b.bid) * 1.6;
    b.vx += ((dx / dist) * want + (-dz / dist) * sway - b.vx) * Math.min(1, 2.4 * dt);
    b.vz += ((dz / dist) * want + (dx / dist) * sway - b.vz) * Math.min(1, 2.4 * dt);
    b.x = clamp(b.x + b.vx * dt, -HX + 0.8, HX - 0.8);
    b.z = clamp(b.z + b.vz * dt, -HZ + 0.8, HZ - 0.8);
    const high = Math.max(4.4, groundBelow(b.x, 8, b.z) + 2.2);
    b.y += (high - b.y) * Math.min(1, 1.6 * dt);
    b.fireTimer -= dt;
    b.charge = b.fireTimer < 0.45 && dist < 5 ? 1 - Math.max(0, b.fireTimer) / 0.45 : 0;
    if (b.fireTimer > 0) return;
    if (dist > 3.4 || graceTimer > 0) { b.fireTimer = 0.45; return; }
    b.fireTimer = d.fireGap * 1.3 + 0.8;
    shootBolt(b, 1, b.x, b.y - 0.3, b.z, dx * 0.5 + 0.001, -0.2, dz * 0.5, 1 + dist * 1.1, d.damage * 1.9);
  }

  function updateBot(b, i, d, dt) {
    if (b.hitFlash > 0) b.hitFlash -= dt;
    if (b.spawnT > 0) {
      b.spawnT -= dt;
      return;
    }
    const k = ENEMIES[b.ci];
    const tgt = botTarget(b, dt);
    if (!tgt) {
      b.charge = 0;
      b.vx = b.vz = 0;
      if (b.ci !== 4) moveAndSlide3D(b, k.r, k.h, dt);
      return;
    }
    if (b.ci === 4) return flyBrummer(b, d, dt, tgt);

    const toPX = tgt.x - b.x;
    const toPZ = tgt.z - b.z;
    const flatDist = Math.hypot(toPX, toPZ) || 1;
    let yawDiff = turn(b.yaw, Math.atan2(toPX, -toPZ));

    b.losTimer -= dt;
    if (b.losTimer <= 0) {
      b.losTimer = 0.1;
      b.seen = hasLineOfSight(b.x, b.y + Math.min(1.55, k.h - 0.2), b.z, tgt.x, tgt.y + tgt.eyeHeight * 0.9, tgt.z);
    }
    b.strafeTimer -= dt;
    if (b.strafeTimer <= 0) {
      b.strafeTimer = 0.75 + Math.random() * 1.1;
      b.strafeDir = -b.strafeDir;
    }
    const dirX = toPX / flatDist;
    const dirZ = toPZ / flatDist;
    const perpX = -dirZ * b.strafeDir;
    const perpZ = dirX * b.strafeDir;
    const melee = b.ci === 1;
    const sniper = b.ci === 3;

    let moveX;
    let moveZ;
    let faceYaw = null;
    const engaging = !melee && b.seen && flatDist < (sniper ? 40 : b.ci === 5 ? 9 : 15.5);
    if (b.detour > 0) {
      b.detour -= dt;
      moveX = perpX;
      moveZ = perpZ;
    } else if (thief.b === b) {
      const ox = thief.o.x - b.x, oz = thief.o.z - b.z;
      const len = Math.hypot(ox, oz) || 1;
      [moveX, moveZ] = (len > 1.3 && navDirection(b, thief.field)) || [ox / len, oz / len];
    } else if (engaging) {
      const push = sniper ? (flatDist < 12 ? -0.9 : 0) : flatDist < 6 && b.ci !== 5 ? -0.55 : 0.15;
      const side = sniper ? 0.25 : 0.9;
      moveX = perpX * side + dirX * push;
      moveZ = perpZ * side + dirZ * push;
    } else {
      const nav = navDirection(b, waveField);
      [moveX, moveZ] = nav || [dirX, dirZ];
      if (!b.seen && nav) faceYaw = Math.atan2(moveX, -moveZ);
    }
    // Islands: never step off the edge on purpose
    if (!map.floor && b.grounded) {
      const l = Math.hypot(moveX, moveZ) || 1;
      if (groundBelow(b.x + (moveX / l) * 0.8, b.y, b.z + (moveZ / l) * 0.8) < b.y - 1) {
        const nav = navDirection(b, waveField);
        if (nav && !engaging) [moveX, moveZ] = nav;
        else moveX = moveZ = 0;
        b.strafeDir = -b.strafeDir;
      }
    }
    if (faceYaw !== null) yawDiff = turn(b.yaw, faceYaw);
    b.yaw += Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), (4.8 + wave * 0.4) * (b.ci === 2 ? 0.5 : 1) * dt);

    const mLen = Math.max(0.3, Math.hypot(moveX, moveZ));
    const aiming = b.charge > 0 && (sniper || b.ci === 5);
    const spd = d.speed * k.speed * (engaging ? 0.8 : 1) * (aiming ? 0.15 : 1);
    const grip = Math.min(1, (melee ? 5 : 10) * dt);
    b.vx += ((moveX / mLen) * spd - b.vx) * grip;
    b.vz += ((moveZ / mLen) * spd - b.vz) * grip;

    // Keep toys from stacking inside each other or the player (collision-aware pushes)
    for (let j = i + 1; j < bots.length; j++) {
      const o = bots[j];
      if (o.ci === 4) continue;
      const sx = b.x - o.x;
      const sz = b.z - o.z;
      const sd = Math.hypot(sx, sz);
      const room = k.r + ENEMIES[o.ci].r + 0.25;
      if (sd > 0.001 && sd < room && Math.abs(b.y - o.y) < 1.6) {
        const push = (room - sd) * 4 * dt;
        moveAxis(b, 'x', (sx / sd) * push, k.r, k.h);
        moveAxis(b, 'z', (sz / sd) * push, k.r, k.h);
        moveAxis(o, 'x', (-sx / sd) * push, ENEMIES[o.ci].r, ENEMIES[o.ci].h);
        moveAxis(o, 'z', (-sz / sd) * push, ENEMIES[o.ci].r, ENEMIES[o.ci].h);
      }
    }
    const reach = k.r + 0.5;
    if (flatDist < reach && Math.abs(b.y - tgt.y) < 1.6) {
      const push = (reach - flatDist) * 8 * dt;
      moveAxis(b, 'x', -dirX * push, k.r, k.h);
      moveAxis(b, 'z', -dirZ * push, k.r, k.h);
    }
    moveAndSlide3D(b, k.r, k.h, dt);
    if (b.y < map.voidY) return placeBot(b);
    b.groundY = b.grounded ? b.y : groundBelow(b.x, b.y, b.z);
    b.walkPhase += Math.hypot(b.vx, b.vz) * dt * 2.4;

    // Unstick: hop and sidestep; a toy that stays lost far away is moved to a new spawn.
    b.stuckT += dt;
    if (b.stuckT >= 0.8) {
      if (Math.hypot(b.x - b.lastX, b.z - b.lastZ) < 0.3 && !sniper) {
        if (engaging) b.strafeDir = -b.strafeDir;
        else if (flatDist > 1.6) {
          if (map.floor) b.detour = 0.45;
          if (b.grounded) b.vy = 7.45;
        }
      }
      b.stuckT = 0;
      b.lastX = b.x;
      b.lastZ = b.z;
    }
    b.lostTime = b.seen ? 0 : b.lostTime + dt;
    if (b.lostTime > 16 && flatDist > 12) placeBot(b);

    if (melee) {
      b.fireTimer -= dt;
      b.charge = 0;
      if (flatDist < 1.15 && Math.abs(b.y - tgt.y) < 1.1 && b.fireTimer <= 0 && graceTimer <= 0) {
        b.fireTimer = 0.95;
        b.vx = -dirX * 7;
        b.vz = -dirZ * 7;
        b.vy = 3;
        hurtEntity(tgt, Math.round(d.damage * 1.5), b.x, b.z, null);
      }
      return;
    }

    // Shooting: reaction time, visible wind-up, shared volley gap, never through walls.
    b.charge = 0;
    if (!b.seen || flatDist > (sniper ? 60 : 34)) {
      b.react = Math.max(b.react, d.react * 0.6);
      return;
    }
    if (b.react > 0) {
      b.react -= dt;
      return;
    }
    if (Math.abs(yawDiff) > 0.6 || graceTimer > 0) return;
    const windup = sniper ? 1.05 : b.ci === 5 ? 0.6 : 0.35;
    b.fireTimer -= dt;
    if (b.fireTimer < windup) b.charge = 1 - Math.max(0, b.fireTimer) / windup;
    if (b.fireTimer > 0 || (volleyTimer > 0 && !sniper && b.ci !== 5)) return;

    const sin = Math.sin(b.yaw);
    const cos = Math.cos(b.yaw);
    const side = b.ci === 0 ? 0.36 : 0;
    const fwd = b.ci === 3 ? 0.9 : 0.72;
    const ox = b.x + cos * side + sin * fwd;
    const oy = b.y + (sniper ? 1.5 : b.ci === 5 ? 2.2 : 1.05);
    const oz = b.z + sin * side - cos * fwd;
    const aimY = tgt.y + tgt.eyeHeight * 0.78;
    if (!hasLineOfSight(b.x, oy, b.z, ox, oy, oz) || !hasLineOfSight(ox, oy, oz, tgt.x, aimY, tgt.z)) {
      b.fireTimer = 0.25;
      return;
    }
    const soft = online && tgt.touch ? 0.75 : 1;
    const off = (n) => (Math.random() - 0.5) * flatDist * d.spread * n;
    const ax = tgt.x - ox, ay = aimY - oy, az = tgt.z - oz;
    const fan = (n, step, speed, dmg) => {
      for (let q = 0; q < n; q++) {
        const a = (q - (n - 1) / 2) * step;
        shootBolt(b, 0, ox, oy, oz, ax * Math.cos(a) - az * Math.sin(a) + off(0.5), ay + off(0.3), ax * Math.sin(a) + az * Math.cos(a) + off(0.5), speed, dmg * soft);
      }
    };
    b.fireTimer = d.fireGap + Math.random() * 0.6;
    volleyTimer = d.volleyGap;
    if (sniper) {
      b.fireTimer = d.fireGap * 0.8 + 1.7;
      shootBolt(b, 3, ox, oy, oz, ax + off(0.12), ay + off(0.1), az + off(0.12), 78, d.damage * 2.6 * soft);
    } else if (b.ci === 2) {
      b.fireTimer += 0.5;
      fan(3, 0.11, d.boltSpeed * 0.8, d.damage * 1.1);
    } else if (b.ci === 5) {
      b.turnN = (b.turnN || 0) + 1;
      b.fireTimer = Math.max(1.1, d.fireGap) + 0.4;
      if (b.turnN % 2 && flatDist < 13) shootBolt(b, 2, b.x, b.groundY + 0.1, b.z, 1, 0, 0, 9.5, d.damage * 2 * soft);
      else fan(5, 0.13, d.boltSpeed * 0.75, d.damage * 1.2);
    } else shootBolt(b, 0, ox, oy, oz, ax + off(1), ay + off(0.6), az + off(1), d.boltSpeed, d.damage * soft);
  }

  // Everybody judges bolts against their own figure, where they really stand, and reports a hit.
  function boltHits(bolt) {
    if (!online || net.isHost) hurtEntity(player, bolt.dmg, bolt.srcX, bolt.srcZ, null);
    else {
      hurtsOut.push({ id: bolt.id, sent: 0 });
      feltAt = nowMs();
      localHurt(bolt.srcX, bolt.srcZ);
    }
  }

  function updateBolts(dt) {
    const open = player.alive && player.active && (phase === 'playing' || online);
    const tall = player.crouching ? 1.15 : 1.75;
    for (let i = enemyBolts.length - 1; i >= 0; i--) {
      const bolt = enemyBolts[i];
      bolt.life -= dt;
      if (bolt.kind === 2) { // ground wave: jump over it
        bolt.r = (bolt.r || 0.6) + Math.hypot(bolt.vx, bolt.vz) * dt;
        const d = Math.hypot(player.x - bolt.x, player.z - bolt.z);
        if (open && !bolt.done && Math.abs(d - bolt.r) < 0.35 && Math.abs(player.y - bolt.y) < 0.55) {
          bolt.done = true;
          boltHits(bolt);
          player.vy = Math.max(player.vy, 5);
          player.grounded = false;
        }
        if (bolt.r > 14) enemyBolts.splice(i, 1);
        if (!online && phase !== 'playing') return;
        continue;
      }
      if (bolt.kind === 1) bolt.vy -= 13 * dt;
      const spd = Math.hypot(bolt.vx, bolt.vy, bolt.vz) || 1;
      const stepLen = spd * dt;
      // Swept test so fast bolts cannot skip through thin cover
      const wallT = raycastWorld(bolt.x, bolt.y, bolt.z, bolt.vx / spd, bolt.vy / spd, bolt.vz / spd, stepLen);
      const px = bolt.x, py = bolt.y, pz = bolt.z;
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.z += bolt.vz * dt;
      const touch = open && bolt.y >= player.y && bolt.y <= player.y + tall && Math.hypot(bolt.x - player.x, bolt.z - player.z) < 0.48;
      if (bolt.life > 0 && wallT >= stepLen && !touch && bolt.y > map.voidY) continue;
      enemyBolts.splice(i, 1);
      const hx = px + (bolt.vx / spd) * Math.min(wallT, stepLen), hy = py + (bolt.vy / spd) * Math.min(wallT, stepLen), hz = pz + (bolt.vz / spd) * Math.min(wallT, stepLen);
      const c = bolt.kind === 1 ? C.red : bolt.kind === 3 ? C.yellow : C.red;
      if (bolt.kind === 1) {
        burst(hx, hy + 0.2, hz, C.red);
        shake = Math.min(1.2, shake + 0.9 * near(hx, hz));
        if (open && Math.hypot(player.x - hx, player.y + 0.8 - hy, player.z - hz) < 2.5) boltHits(bolt);
      } else {
        drops(hx, hy, hz, c, 5, 0.6);
        if (touch) boltHits(bolt);
        else if (wallT < stepLen) wallSplat(hx, hy, hz, 0.26, c);
      }
      if (!online && phase !== 'playing') return;
    }
  }

  function localHurt(srcX, srcZ) {
    player.hurtFlash = Math.min(1, player.hurtFlash + 0.55);
    shake = Math.min(1.3, shake + 0.55);
    damageArcs.push({ srcX, srcZ, life: 1.05 });
    if (!quiet()) sound.hit?.();
  }

  function hurtEntity(t, dmg, srcX, srcZ, attacker, wi = 0, head = false) {
    if (t.protectT > 0 || t.lost || !t.alive) return;
    const soak = Math.min(t.shield, dmg);
    t.shield -= soak;
    t.hp = Math.max(0, t.hp - (dmg - soak));
    t.lastDamageTime = time;
    t.hitFlash = 0.1;
    if (t === player) localHurt(srcX, srcZ);
    else if (online) ev += 'h' + u(t.slot, 1) + pos(srcX) + pos(srcZ);
    if (t.hp > 0) return;
    if (online || demo) killEntity(t, attacker, wi, head);
    else endGame();
  }

  // A battered tin soldier now and then makes a run for a small heart: one at a time.
  const thief = { b: null, o: null, timer: 0, field: { dist: null, key: '' } };
  function pickThief(dt) {
    if (thief.b && (thief.b.dead || !bots.includes(thief.b) || thief.o.kind !== SMALL || !wants(thief.b, SMALL))) thief.b = null;
    if ((thief.timer -= dt) > 0) return;
    thief.timer = 1;
    if (thief.b || !settings.items) return;
    let best = 11;
    for (const b of bots) {
      if (!wants(b, SMALL) || b.spawnT > 0) continue;
      finds.each((o) => {
        const d = Math.hypot(o.x - b.x, o.z - b.z);
        if (o.kind === SMALL && d < best && Math.abs(o.y - b.y) < 1) { best = d; thief.b = b; thief.o = o; }
      });
    }
    if (!thief.b) return;
    thief.field = { dist: null, key: '' };
    fillField(thief.field, [thief.o]);
    if (!navDirection(thief.b, thief.field) && best > 1.5) thief.b = null;
  }

  const waveField = { dist: null, key: '', timer: 0 };
  function botStep(dt) {
    waveField.timer -= dt;
    if (waveField.timer <= 0) {
      waveField.timer = 0.3;
      const list = targets().filter((t) => online || t.grounded);
      if (list.length) fillField(waveField, list);
    }
    const d = difficulty(wave);
    pickThief(dt);
    if (volleyTimer > 0) volleyTimer -= dt;
    for (let i = 0; i < bots.length; i++) updateBot(bots[i], i, d, dt);
  }

  // -------------------- Doll bots (free-for-all, teams, and the scene behind the menu) --------------------
  function setupBots() {
    for (const [id, e] of remotes) if (e.bot) remotes.delete(id);
    if (mode === 'coop') return;
    const free = Math.min(settings.bots, ARENA_PLAYERS - remotes.size - 1);
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < free; i++) {
      const used = new Set(entitiesReal().map((o) => o.slot));
      let slot = 0;
      while (used.has(slot)) slot++;
      const e = newEntity(`bot${i}`);
      const n = [0, 0];
      for (const o of entitiesReal()) n[o.team]++;
      Object.assign(e, { bot: true, slot, name: `${names[i]} (Bot)`, team: n[0] > n[1] ? 1 : 0 });
      remotes.set(e.id, e);
    }
  }

  // Hurt bots go for hearts from far away, healthy ones take along what lies close to their way.
  function botGoal(e, m) {
    if ((m.skipT -= 0.6) <= 0) m.skip = -1;
    const o = settings.items ? finds.goal(e, e.hp < 45 ? 28 : 15) : null;
    m.item = null;
    if (!o || o.ref === m.skip) return;
    if (o.ref !== m.itemRef || !m.way) {
      m.itemRef = o.ref;
      m.itemT = 0;
      m.way = { dist: null, key: '' };
      fillField(m.way, [o]);
    } else if ((m.itemT += 0.6) > 6) { // no way there
      m.skip = o.ref;
      m.skipT = 12;
      m.itemRef = -1;
      return;
    }
    m.item = o;
    m.itemSeen = hasLineOfSight(e.x, e.y + 0.7, e.z, o.x, o.y + 0.8, o.z);
  }
  function wayToItem(e, m) {
    const o = m.item;
    if (!o || o.kind < 0) return null;
    const dx = o.x - e.x, dz = o.z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    if (m.target && m.seen && e.hp > 55 && d > 6) return null; // the fight first
    const go = (d > 1.3 && navDirection(e, m.way)) || (d <= 1.3 || m.itemSeen ? [dx / d, dz / d] : null);
    if (go && !map.floor && e.grounded && groundBelow(e.x + go[0] * 0.9, e.y, e.z + go[1] * 0.9) < e.y - 1) return null;
    return go;
  }

  function pvpBotStep(dt, list = [...remotes.values()]) {
    const L = LEVELS[demo ? 1 : settings.level];
    for (const e of list) {
      if (!e.bot || !e.active || !e.alive) continue;
      const m = (e.brain ||= { field: { dist: null, key: '' }, think: Math.random() * 0.6, target: null, item: null, itemT: 0, itemRef: -1, itemSeen: false, skip: -1, skipT: 0, way: null, seen: false, look: 0, react: 0.5, cool: 0, burst: 0, dir: 1, dirT: 1, errY: 0, errP: 0, stuck: 0, lx: e.x, lz: e.z, w: Math.floor(Math.random() * 3) });
      e.weapon = m.w;
      m.think -= dt;
      m.look -= dt;
      if (m.think <= 0) {
        m.think = 0.6;
        let best = 1e9;
        m.target = null;
        for (const t of targets()) {
          if (!isFoe(e, t) || t.lost) continue;
          const d = Math.hypot(t.x - e.x, t.z - e.z) + (has(e, SIGHT) || hasLineOfSight(e.x, e.y + 1.5, e.z, t.x, t.y + 1.3, t.z) ? 0 : 18);
          if (d < best) { best = d; m.target = t; }
        }
        if (m.target) fillField(m.field, [m.target]);
        botGoal(e, m);
        if (Math.hypot(e.x - m.lx, e.z - m.lz) < 0.25) m.stuck = 0.5;
        m.lx = e.x;
        m.lz = e.z;
      }
      const t = m.target?.alive ? m.target : null;
      let mx = 0;
      let mz = 0;
      if (t) {
        const dx = t.x - e.x, dz = t.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        if (m.look <= 0) {
          m.look = 0.12;
          m.seen = hasLineOfSight(e.x, e.y + 1.5, e.z, t.x, t.y + 1.2, t.z);
          m.errY = m.errY * 0.7 + (Math.random() - 0.5) * 0.085 * L.spread;
          m.errP = m.errP * 0.7 + (Math.random() - 0.5) * 0.05 * L.spread;
        }
        m.dirT -= dt;
        if (m.dirT <= 0) { m.dirT = 0.5 + Math.random(); m.dir = -m.dir; if (m.seen && Math.random() < 0.3 && e.grounded) e.vy = has(e, JUMP) ? 10.2 : 7.4; }
        const nav = navDirection(e, m.field);
        const best = [9, 18, 5][m.w];
        if (m.seen && dist < best * 1.7) {
          const push = dist < best * 0.6 ? -0.7 : dist > best ? 0.8 : 0;
          mx = (-dz / dist) * m.dir + (dx / dist) * push;
          mz = (dx / dist) * m.dir + (dz / dist) * push;
        } else if (nav) [mx, mz] = nav;
        else { mx = dx / dist; mz = dz / dist; }
        if (!map.floor && e.grounded && groundBelow(e.x + mx * 0.9, e.y, e.z + mz * 0.9) < e.y - 1) {
          [mx, mz] = nav || [0, 0];
          m.dir = -m.dir;
        }
        const wantYaw = m.seen || !nav ? Math.atan2(dx, -dz) + m.errY : Math.atan2(mx, -mz);
        const wantPitch = m.seen ? Math.atan2(t.y + (t.crouching ? 0.7 : 1.1) - (e.y + 1.58), dist) + m.errP : 0;
        const yawOff = turn(e.yaw, wantYaw);
        e.yaw += clamp(yawOff, -7 * dt, 7 * dt);
        e.pitch += clamp(wantPitch - e.pitch, -5 * dt, 5 * dt);
        m.cool -= dt;
        m.react = m.seen ? m.react - dt : 0.32 * L.gap + Math.random() * 0.2;
        if (m.seen && m.react <= 0 && Math.abs(yawOff) < 0.12 && m.cool <= 0 && dist < 45 && !(t.protectT > 0)) {
          const wep = WEAPONS[m.w];
          m.burst++;
          m.cool = pace(e) * wep.fireInterval * (m.w === 0 ? (m.burst % 6 ? 1.35 : 7 * L.gap) : 1.7 * Math.max(0.8, L.gap));
          e.protectT = 0;
          const shot = readShot(new Reader(shotText({ w: m.w, o: [e.x, e.y + 1.58, e.z], yaw: e.yaw, pitch: e.pitch, spread: Math.max(wep.spreadAds, 0.012) * L.spread, seed: Math.floor(Math.random() * 8464) })));
          if (online) ev += 's' + u(e.slot, 1) + shotText(shot);
          resolveShot(e, shot, visibleFoes(e), 0);
          showShot(e, shot);
        }
        if (e.bombs > 0 && m.seen && m.react <= 0 && dist > 5 && dist < 14 && !(t.protectT > 0) && Math.random() < dt * 1.2) {
          const aim = e.pitch;
          e.pitch = Math.atan2(t.y - e.y, dist) + 0.0244 * dist - 0.15;
          ownThrow(e);
          e.pitch = aim;
        }
      }
      const go = wayToItem(e, m);
      if (go) {
        [mx, mz] = go;
        if (!t) e.yaw += clamp(turn(e.yaw, Math.atan2(mx, -mz)), -7 * dt, 7 * dt);
      }
      if (m.stuck > 0) {
        m.stuck -= dt;
        if (e.grounded && map.floor) e.vy = 7.4;
      }
      const l = Math.max(0.4, Math.hypot(mx, mz));
      const speed = 6.1 * L.speed * (has(e, SPEED) ? 1.32 : 1);
      const grip = Math.min(1, (e.grounded ? 9 : 3) * dt);
      e.vx += ((mx / l) * speed - e.vx) * grip;
      e.vz += ((mz / l) * speed - e.vz) * grip;
      moveAndSlide3D(e, PLAYER_R, 1.75, dt);
      if (e.y < map.voidY) fallIn(e);
      e.walkPhase += Math.hypot(e.vx, e.vz) * dt * 2.4;
    }
  }

  function startDemo() {
    if (demo || !view) return;
    demo = true;
    demoCast = [];
    mode = 'ffa';
    for (let i = 0; i < 6; i++) {
      const e = newEntity(`demo${i}`);
      Object.assign(e, { bot: true, slot: i, color: PLAYER_COLORS[i], name: BOT_NAMES[i] });
      demoCast.push(e);
      spawnEntity(e);
    }
    finds.reset();
  }
  function stopDemo() {
    if (!demo) return;
    demo = false;
    demoCast = [];
    paintBombs = [];
    finds.reset();
    corpses = [];
    sparks = [];
    tracers = [];
    feed = [];
    view?.clearSplats();
  }
  function demoTick(dt) {
    updateEffects(dt);
    time += dt;
    physAcc = Math.min(0.1, physAcc + dt);
    while (physAcc >= FIXED_DT) {
      physAcc -= FIXED_DT;
      pvpBotStep(FIXED_DT, demoCast);
    }
    for (const e of demoCast) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.kick > 0) e.kick = Math.max(0, e.kick - dt * 6);
      if (e.protectT > 0) e.protectT -= dt;
      e.groundY = groundBelow(e.x, e.y, e.z);
      if (!e.alive && (e.respawnT -= dt) <= 0) spawnEntity(e);
    }
    stepFinds(dt, targets());
    feed = [];
    ev = '';
  }

  // Closest visible bot near the crosshair (slows touch look so thumbs can track)
  function findAimLock() {
    const f = getForward(player.yaw, player.pitch);
    const ex = player.x;
    const ey = player.y + player.eyeHeight;
    const ez = player.z;
    let best = null;
    let bestAng = 0.11;
    for (const b of waves() ? bots : otherPlayers().filter((e) => isFoe(player, e))) {
      const dx = b.x - ex;
      const dy = b.y + HITBOX(b).top * 0.6 - ey;
      const dz = b.z - ez;
      const len = Math.hypot(dx, dy, dz) || 1;
      const ang = Math.acos(Math.max(-1, Math.min(1, (dx * f[0] + dy * f[1] + dz * f[2]) / len)));
      if (ang < bestAng && hasLineOfSight(ex, ey, ez, b.x, b.y + HITBOX(b).top * 0.6, b.z)) {
        bestAng = ang;
        best = b;
      }
    }
    return best;
  }

  function tickWeapons(dt) {
    for (let i = 0; i < cooldowns.length; i++) cooldowns[i] = Math.max(0, cooldowns[i] - dt);
    if (graceTimer > 0) graceTimer -= dt;
    if (player.streakT > 0) player.streakT -= dt;
    dynamicSpread = Math.max(0, dynamicSpread - dt * 0.065);

    if (reloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloading = false;
        ammo[weaponIdx] = WEAPONS[weaponIdx].magSize;
        sound.place?.();
      }
    }

    const ads = !reloading && (mouseRightAds || adsToggle || Boolean(keys.KeyE));
    adsAmount += ((ads ? 1 : 0) - adsAmount) * (1 - Math.exp(-18 * dt));

    let touchFire = false;
    for (const t of touches.values()) if (t.role === 'fire') touchFire = true;
    aimLock = touchMode ? findAimLock() : null;
    if (aimLock && touchFire) {
      // Gentle pull toward the target while the fire button is held
      let diff = Math.atan2(aimLock.x - player.x, -(aimLock.z - player.z)) - player.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.yaw += diff * Math.min(1, 2.5 * dt);
    }

    // Touch: holding fire repeats every weapon. Mouse: only the automatic rifle.
    if (touchFire || (mouseFire && WEAPONS[weaponIdx].auto)) fireCurrentWeapon();
    else if (fireQueued > 0) {
      fireQueued -= dt;
      fireCurrentWeapon();
    }

  }

  function update(dt) {
    if (online) {
      updateOnline(dt);
      return;
    }
    updateEffects(dt);
    if (phase !== 'playing') return;
    time += dt;
    tickWeapons(dt);

    // Health regeneration after 3.5s without damage
    if (player.hp < healTo(player) && time - player.lastDamageTime >= 3.5) {
      player.hp = Math.min(healTo(player), player.hp + LEVELS[settings.level].regen * dt);
    }

    physAcc = Math.min(0.1, physAcc + dt);
    while (physAcc >= FIXED_DT && phase === 'playing') {
      physAcc -= FIXED_DT;
      updatePlayer(FIXED_DT);
      if (phase !== 'playing') break;
      botStep(FIXED_DT);
      if (phase === 'playing') updateBolts(FIXED_DT);
    }
    if (phase !== 'playing') return;
    waveFlow(dt);
    stepFinds(dt, [player, ...bots]);

    const hSpd = Math.hypot(player.vx, player.vz);
    if (player.grounded && hSpd > 0.4 && !player.sliding) vmBob += hSpd * dt * 1.85;
  }

  // -------------------- Online --------------------
  // Everybody simulates their own figure and broadcasts it ('k.i', text) straight to all others.
  // The host owns everything that matters: health, hits, kills, enemies, bots, rounds. It answers with
  // delta snapshots ('k.s', text) and rare descriptions of the match ('k.m', JSON).
  // Remote figures run through a jitter buffer on the clock of whoever simulates them; a shot names the
  // moment the shooter saw, and the host rewinds the target to exactly that sample.
  const mountedAt = performance.now();
  const nowMs = () => performance.now() - mountedAt;
  // The moment the simulation has reached: positions carry this time, not the time of sending.
  const simMs = () => Math.max(0, lastTime - mountedAt);
  const nowS = () => performance.now() / 1000;
  let feltAt = -1e9;
  const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
  const isHost = () => online && net.isHost;

  const entitiesReal = () => (online ? [player, ...remotes.values()] : [player]);
  const entities = () => (demo ? demoCast : entitiesReal());
  function targets() {
    return online || demo ? entities().filter((e) => e.active && e.alive) : [player];
  }
  function otherPlayers() {
    return online ? [...remotes.values()].filter((e) => e.active && e.alive) : [];
  }
  function activeCount() {
    let n = 0;
    for (const e of entities()) if (e.active) n++;
    return n;
  }
  const isFoe = (a, b) => a !== b && (demo || mode !== 'coop') && (mode !== 'team' || a.team !== b.team);
  const bySlot = (slot) => (player.slot === slot ? player : [...remotes.values()].find((e) => e.slot === slot));
  const nameOf = (e) => (e?.bot ? e.name : roster.names.get(e?.id)) || 'Spieler';
  const colorOf = (e) => (mode === 'team' ? TEAM_COLORS[e.team] : PLAYER_COLORS[e.slot % PLAYER_COLORS.length]);

  // Paint colours are too light for text on cream.
  const shadeText = (c) => rgb(c.map((v) => v * 0.55));
  function addFeed(killer, victim) {
    feed.push({ a: killer ? nameOf(killer).slice(0, 12) : mode === 'coop' ? 'Blechbande' : 'Badewasser', b: nameOf(victim).slice(0, 12), ca: killer ? shadeText(colorOf(killer)) : '#a3311f', cb: shadeText(colorOf(victim)), life: 4.5 });
    if (feed.length > 4) feed.shift();
  }

  function newEntity(id) {
    return {
      id, slot: 0, team: 0, bot: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, weapon: 0,
      crouching: false, grounded: true, reloading: false, eyeHeight: 1.58,
      hp: 100, maxHp: 100, alive: true, active: false, away: false, touch: false,
      score: 0, kills: 0, deaths: 0, heads: 0, streak: 0, streakT: 0,
      respawnT: 0, protectT: 0,
      // Random start: packets from before a reload of the host never match by accident.
      spawnSeq: Math.floor(Math.random() * 92), fixSeq: Math.floor(Math.random() * 92), sx: 0, sy: 0, sz: 0, syaw: 0, lastDamageTime: -10,
      lastMsg: nowS(), idleSince: 0, boot: -1, ax: 0, ay: 0, az: 0, lastT: 0, budget: 3,
      tokens: [1, 1, 1], shotT: [0, 0, 0], mag: WEAPONS.map((w) => w.magSize * 1.5), seen: new Map(),
      walkPhase: 0, hitFlash: 0, charge: 0, groundY: 0, kick: 0, lost: false, lostSince: 0, diedAt: -10, pred: 0, predT: 0, wet: -1, wetAt: -10, brain: null, name: '', worth: 100, color: PLAYER_COLORS[0], from: null, ...carries(),
      track: online ? new Track() : null, sentStatus: '', sentMove: '',
    };
  }

  function syncRoster() {
    const list = net.players();
    roster.names = new Map(list.map((p) => [p.id, p.name]));
    roster.hostId = list.find((p) => p.isHost)?.id || '';
    roster.count = list.filter((p) => p.connected).length;
    player.id = net.selfId;
    let changed = false;
    if (isHost()) {
      for (const p of list) {
        if (p.id === net.selfId) continue;
        let e = remotes.get(p.id);
        if (!e) {
          const used = new Set(entitiesReal().map((o) => o.slot));
          let slot = 0;
          while (used.has(slot)) slot++;
          if (slot >= ARENA_PLAYERS) {
            const spare = [...remotes.values()].find((o) => o.bot);
            if (!spare) continue; // a full room watches
            slot = spare.slot;
            remotes.delete(spare.id);
          }
          e = newEntity(p.id);
          e.slot = slot;
          e.team = smallerTeam();
          remotes.set(p.id, e);
          changed = true;
        }
        // Back after a gap: whatever was sent meanwhile is missing there.
        if (e.away && p.connected) {
          sendMeta(p.id);
          if (match === 'live') sendSnapshot(p.id);
        }
        e.away = !p.connected;
      }
    }
    for (const [id, e] of remotes) {
      if (!e.bot && !list.some((p) => p.id === id)) {
        remotes.delete(id);
        changed = true;
      }
    }
    if (changed) metaChanged();
    dirty = true;
  }

  function smallerTeam() {
    const n = [0, 0];
    for (const e of entitiesReal()) if (!e.bot) n[e.team]++;
    return n[0] > n[1] ? 1 : 0;
  }

  // ---- match description ----
  function sendMeta(to) {
    net.send('k.m', {
      v: metaV, b: boot, r: round, s: match, set: settings, m: demo ? settings.mode : mode, map: map.id, win: winner, wt: winTeam,
      ro: entitiesReal().map((e) => [e.slot, e.id, e.team, e.bot ? e.name : 0]),
    }, to);
  }

  function metaChanged() {
    if (!isHost()) return;
    metaV = (metaV + 1) % 92;
    sendMeta();
    forceKey = true;
    sendTimer = 0;
    dirty = true;
  }

  const sendLoose = (type, data) => (net.sendVolatile ? net.sendVolatile(type, data) : (net.send(type, data), true));

  function askSync(gap = 500) {
    if (nowMs() - askedAt < gap) return;
    askedAt = nowMs();
    if (roster.hostId) net.send('k.h', 0, roster.hostId);
  }

  function onMeta(d, from) {
    if (isHost() || from !== roster.hostId || !d || !Array.isArray(d.ro)) return;
    const fresh = d.b !== hostBoot;
    if (fresh) {
      hostBoot = d.b;
      lastSeq = -1;
      for (const e of remotes.values()) e.track.reset();
    }
    const newRound = fresh || d.r !== round;
    metaV = d.v;
    const rate = settings.items;
    settings = { ...settings, ...d.set };
    if (demo && rate !== settings.items) finds.reset();
    mode = d.m;
    winner = d.win;
    winTeam = d.wt;
    if (d.s === 'live') stopDemo();
    if (d.map && d.map !== map.id) {
      stopDemo();
      useMap(d.map);
    }
    if (newRound) {
      round = d.r;
      restart();
      feed = [];
    }
    const seen = new Set();
    for (const [slot, id, team, botName] of d.ro) {
      if (id === net.selfId) {
        player.slot = slot;
        player.team = team;
        continue;
      }
      seen.add(id);
      let e = remotes.get(id);
      if (!e) remotes.set(id, (e = newEntity(id)));
      e.slot = slot;
      e.team = team;
      e.bot = Boolean(botName);
      if (botName) e.name = botName;
    }
    for (const id of remotes.keys()) if (!seen.has(id)) remotes.delete(id);
    const was = match;
    match = d.s;
    if (!synced) {
      synced = true;
      askSync(0); // the status of everybody
    }
    if (match !== was || newRound) {
      if (match === 'live') {
        phase = 'ready';
        announceMode();
        if (touchMode) begin(); // no mouse to capture: straight in
      } else if (match === 'end') onMatchEnd();
      else {
        releaseInput();
        phase = 'ready';
        unlockPointer();
      }
    }
    dirty = true;
  }

  // ---- spawning, dying, round flow (host) ----
  function applyLocalSpawn() {
    player.vx = player.vy = player.vz = 0;
    player.pitch = 0;
    player.crouching = player.sliding = false;
    ammo = WEAPONS.map((w) => w.magSize);
    reloading = false;
    reloadTimer = 0;
    damageArcs = [];
    player.hurtFlash = 0;
    settleCamera();
  }

  // Far from opponents and out of their sight.
  function spawnEntity(e) {
    const foes = mode === 'coop' ? bots : targets().filter((o) => isFoe(e, o));
    let best = SPAWNS[0];
    let bestScore = -1e9;
    for (const p of SPAWNS) {
      const py = p[2] || 0;
      let s = Math.random() * 6 + 30;
      for (const o of foes) {
        const d = Math.hypot(o.x - p[0], o.z - p[1]);
        s = Math.min(s, d + Math.random() * 6 - (hasLineOfSight(p[0], py + 1.55, p[1], o.x, o.y + 1.5, o.z) ? 15 : 0));
      }
      if (entities().some((o) => o !== e && o.active && Math.hypot(o.x - p[0], o.z - p[1]) < 2)) s -= 50;
      if (s > bestScore) { bestScore = s; best = p; }
    }
    const [x, z, y = 0] = best;
    const yaw = Math.atan2(-x, z);
    Object.assign(e, {
      x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, hp: 100, sx: x, sy: y, sz: z, syaw: yaw,
      ax: x, ay: y, az: z, alive: true, active: true, respawnT: 0, protectT: 2, budget: 3, groundY: y, from: null, ...carries(),
    });
    e.spawnSeq = (e.spawnSeq + 1) % 92;
    e.track?.cut();
    if (e.bot) e.brain = null;
    if (e === player) applyLocalSpawn();
  }

  function killEntity(victim, killer, wi = 0, head = false) {
    victim.alive = false;
    victim.diedAt = nowS();
    victim.deaths++;
    victim.respawnT = mode === 'coop' ? 8 : 3;
    leaveLoot(victim);
    Object.assign(victim, carries());
    killer = killer || null;
    ev += 'k' + u(killer ? killer.slot : 91, 1) + u(victim.slot, 1) + u(wi, 1) + u(head ? 1 : 0, 1);
    showKill(killer, victim, head);
  }

  // Runs on every client when somebody is out.
  function showKill(killer, victim) {
    if (!victim) return;
    burst(victim.x, victim.y + 1.0, victim.z, killer ? colorOf(killer) : C.red);
    corpses.push({ x: victim.x, y: victim.y, z: victim.z, yaw: victim.yaw, slot: victim.slot, color: colorOf(victim), walkPhase: 0, hitFlash: 0, charge: 0, dieT: 0.5, weapon: victim.weapon });
    addFeed(killer, victim);
    if (victim === player) {
      killedBy = killer;
      releaseInput();
      sound.gameover?.();
    }
  }

  function startMatch(nextMode = settings.mode) {
    if (!isHost()) return;
    stopDemo();
    syncRoster();
    round = (round + 1) % 92;
    mode = settings.mode = nextMode;
    useMap(settings.map === 'mix' ? nextMap() : settings.map);
    restart();
    match = 'live';
    intermission = 3;
    timeLeft = settings.mins * 60;
    winner = -1;
    winTeam = -1;
    teamScore = [0, 0];
    feed = [];
    player.slot = player.slot || 0;
    setupBots();
    for (const e of remotes.values()) {
      Object.assign(e, { active: false, alive: true, hp: 100, score: 0, kills: 0, deaths: 0, heads: 0, streak: 0, idleSince: 0, lastMsg: nowS(), sentStatus: '', sentMove: '' });
      if (e.bot) spawnEntity(e);
    }
    announceMode();
    metaChanged();
    begin();
  }

  function announceMode() {
    if (mode === 'coop') showBanner('Gemeinsam', 'Haltet die Blechbande auf', 2.5);
    else if (mode === 'team') showBanner(`Du spielst für ${TEAM_NAMES[player.team]}`, `Zuerst ${settings.goal} Treffer gewinnt`, 3);
    else showBanner('Jeder gegen jeden', `Zuerst ${settings.goal} Treffer gewinnt`, 2.5);
  }

  function ranking() {
    return entitiesReal()
      .filter((e) => e.active || e.score || e.deaths)
      .sort((a, b) => (mode === 'coop' ? 0 : b.kills - a.kills) || b.score - a.score || a.deaths - b.deaths);
  }

  // Both sides run this when the round is over.
  function onMatchEnd() {
    endedAt = nowS();
    releaseInput();
    phase = 'ready';
    banner = null;
    unlockPointer();
    sound.gameover?.();
    dirty = true;
  }

  function endMatch() {
    winner = ranking()[0]?.slot ?? -1;
    winTeam = mode !== 'team' || teamScore[0] === teamScore[1] ? -1 : teamScore[0] > teamScore[1] ? 0 : 1;
    match = 'end';
    forgetScores();
    enemyBolts = [];
    onMatchEnd();
    metaChanged();
  }

  function hostToLobby() {
    restart();
    match = 'lobby';
    forgetScores();
    feed = [];
    for (const e of remotes.values()) e.active = false;
    unlockPointer();
    metaChanged();
  }

  // Round bookkeeping once per update.
  function hostTick(dt) {
    if (match !== 'live') return;
    const now = nowS();
    player.touch = touchMode;
    for (const e of entities()) {
      if (!e.active) continue;
      const self = e === player;
      if (self) e.idleSince = phase === 'playing' ? 0 : e.idleSince || now;
      const silent = self || e.bot ? 0 : now - e.lastMsg;
      // A dropped line freezes the figure untouchable; after ten seconds it leaves the arena.
      e.lost = e.away || silent > 1.5;
      if (e.lost) e.lostSince = e.lostSince || now;
      else e.lostSince = 0;
      if ((e.lostSince && now - e.lostSince > 10) || (e.idleSince && now - e.idleSince > 8)) {
        e.active = false;
        continue;
      }
      if (e.protectT > 0) e.protectT -= dt;
      if (e.streakT > 0 && !self) e.streakT -= dt;
      if (!e.alive) {
        e.respawnT -= dt;
        if (e.respawnT <= 0 && !e.lost) spawnEntity(e);
      } else if (e.hp < healTo(e) && time - e.lastDamageTime >= 3.5) {
        e.hp = Math.min(healTo(e), e.hp + LEVELS[mode === 'coop' ? settings.level : 1].regen * dt);
      }
    }
    // Own figure and bots; guests are judged where they reported to be (onState)
    stepFinds(dt, [...entities().filter((e) => e.active && e.alive && !e.lost && (e === player || e.bot)), ...bots]);
    if (mode === 'coop') {
      const actives = entities().filter((e) => e.active);
      if (actives.length) {
        if (actives.every((e) => !e.alive)) endMatch();
        else waveFlow(dt);
      }
    } else {
      timeLeft -= dt;
      const top = mode === 'team' ? Math.max(...teamScore) : Math.max(...entities().map((e) => e.kills));
      if (timeLeft <= 0 || top >= settings.goal) endMatch();
    }
  }

  // ---- host: snapshots ----
  function sendSnapshot(to) {
    const t = simMs();
    const key = Boolean(to) || forceKey || t - lastKeyAt > 1500;
    if (!to) {
      if (key) lastKeyAt = t;
      forceKey = false;
      snapSeq = (snapSeq + 1) % 8464;
    }
    const world = u(timeLeft, 2) + u(wave, 1) + u(waveQuota, 2) + u(waveKills, 2) + u(intermission * 10, 1) + u(teamScore[0], 2) + u(teamScore[1], 2);
    const withWorld = key || world !== sentWorld;
    let s = u(metaV, 1) + u(round, 1) + u(snapSeq, 2) + u(t, 4) + u((key ? 1 : 0) | (withWorld ? 2 : 0) | (to ? 4 : 0), 1);
    if (withWorld) s += world;

    let count = 0;
    let part = '';
    let moves = 0;
    let movePart = '';
    for (const e of entities()) {
      const status =
        u(e.slot, 1) + u((e.active ? 1 : 0) | (e.alive ? 2 : 0) | (e.protectT > 0 ? 4 : 0) | (e.lost ? 8 : 0), 1) +
        u(Math.ceil(e.hp), 2) + u(e.score, 3) + u(e.kills, 1) + u(e.deaths, 1) + u(e.heads, 1) +
        u(Math.max(0, e.respawnT) * 10, 1) + u(e.spawnSeq, 1) + u(e.fixSeq, 1) + xyz(e.sx, e.sy, e.sz) + ang(e.syaw) + finds.status(e);
      if (key || status !== e.sentStatus) {
        part += status;
        count++;
        if (!to) e.sentStatus = status;
      }
      if ((e !== player && !e.bot) || !e.active || !e.alive) continue;
      const w = e === player ? weaponIdx : e.weapon;
      const move =
        u(e.slot, 1) + xyz(e.x, e.y, e.z) + ang(e.yaw) + ang(e.pitch) +
        u((e.crouching ? 1 : 0) | (e.grounded ? 2 : 0) | ((e === player ? reloading : e.reloading) ? 4 : 0) | (w << 3), 1);
      if (key || move !== e.sentMove) {
        movePart += move;
        moves++;
        if (!to) e.sentMove = move;
      }
      if (!to) e.track.push(t, r2(e.x), r2(e.y), r2(e.z), e.yaw, e.pitch);
    }
    s += u(count, 1) + part + u(moves, 1) + movePart;

    count = 0;
    part = '';
    for (const b of bots) {
      const line =
        u(b.bid, 2) + u(b.ci, 1) + xyz(b.x, b.y, b.z) + ang(b.yaw) + u(Math.ceil(b.hp), 2) + u(b.maxHp, 2) +
        u(b.spawnT > 0 ? 41 + Math.min(1, b.spawnT / 0.6) * 50 : b.charge * 40, 1);
      if (key || line !== b.sent) {
        part += line;
        count++;
        if (!to) b.sent = line;
      }
      if (!to) b.track.push(t, r2(b.x), r2(b.y), r2(b.z), b.yaw, 0);
    }
    s += u(count, 1) + part;
    const urgent = !to && Boolean(ev);
    if (!to) {
      sentWorld = world;
      s += ev;
      ev = '';
    }
    if (key) s += finds.pack();
    // Pure positions may be replaced by newer ones on a slow line, events and full pictures may not.
    if (to || key || urgent) net.send('k.s', s, to);
    else if (!sendLoose('k.s', s)) forceKey = true;
  }

  // ---- guest: snapshots ----
  function onSnapshot(text, from) {
    if (isHost() || from !== roster.hostId || typeof text !== 'string') return;
    const now = nowMs();
    const r = new Reader(text);
    const v = r.u(1);
    const rd = r.u(1);
    const seq = r.u(2);
    const t = r.u(4);
    const flags = r.u(1);
    if (!synced || v !== metaV || rd !== round) return askSync();
    const key = flags & 1;
    if (!(flags & 4)) {
      if (!key && lastSeq >= 0 && seq !== (lastSeq + 1) % 8464) askSync();
      lastSeq = seq;
    }
    lastSnapAt = now;
    if (flags & 2) {
      timeLeft = r.u(2);
      wave = r.u(1);
      waveQuota = r.u(2);
      waveKills = r.u(2);
      intermission = r.u(1) / 10;
      teamScore = [r.u(2), r.u(2)];
    }
    for (let n = r.u(1); n > 0; n--) readStatus(r);

    const moved = new Set();
    for (let n = r.u(1); n > 0; n--) {
      const e = bySlot(r.u(1));
      const x = r.pos(), y = r.pos(), z = r.pos();
      const yaw = r.ang(), pitch = r.ang();
      const f = r.u(1);
      if (!e || e === player) continue;
      Object.assign(e, { crouching: Boolean(f & 1), grounded: Boolean(f & 2), reloading: Boolean(f & 4), weapon: Math.min(2, f >> 3), lx: x, ly: y, lz: z, lyaw: yaw, lpitch: pitch });
      e.track.push(t, x, y, z, yaw, pitch, now);
      moved.add(e);
    }
    // Not mentioned means not moved.
    for (const e of remotes.values()) {
      if (moved.has(e) || !e.track.n || !(e.bot || e.id === roster.hostId)) continue;
      e.track.push(t, e.lx, e.ly, e.lz, e.lyaw, e.lpitch, now);
    }

    const old = new Map(bots.map((b) => [b.bid, b]));
    const listed = new Set();
    for (let n = r.u(1); n > 0; n--) {
      const bid = r.u(2);
      const ci = r.u(1);
      const x = r.pos(), y = r.pos(), z = r.pos(), yaw = r.ang();
      const hp = r.u(2), maxHp = r.u(2), st = r.u(1);
      let b = old.get(bid);
      if (!b) {
        b = makeEnemy(ci, bid);
        Object.assign(b, { x, y, z, yaw, hp, groundY: y });
        bots.push(b);
        old.set(bid, b);
      }
      if (hp < b.hp && !(b.predT > 0)) b.hitFlash = 0.1;
      if (hp < b.hp) b.pred = Math.max(0, b.pred - (b.hp - hp));
      Object.assign(b, { hp, maxHp, spawnT: st > 41 ? ((st - 41) / 50) * 0.6 : 0, charge: st <= 40 ? st / 40 : 0, lx: x, ly: y, lz: z, lyaw: yaw });
      b.track.push(t, x, y, z, yaw, 0, now);
      listed.add(bid);
    }
    for (const b of bots) if (!listed.has(b.bid) && b.track.n) b.track.push(t, b.lx, b.ly, b.lz, b.lyaw, 0, now);
    if (key) bots = bots.filter((b) => listed.has(b.bid));
    while (r.left > 0) if (!readEvent(r)) break;
    dirty = true;
  }

  function readStatus(r) {
    const e = bySlot(r.u(1));
    const f = r.u(1);
    const hp = r.u(2), pts = r.u(3), kills = r.u(1), deaths = r.u(1), heads = r.u(1), respawnT = r.u(1) / 10;
    const spawnSeq = r.u(1), fixSeq = r.u(1);
    const x = r.pos(), y = r.pos(), z = r.pos(), yaw = r.ang();
    const shield = r.u(1), bombs = r.u(1), mask = r.u(1);
    if (!e) return;
    const alive = Boolean(f & 2);
    const active = Boolean(f & 1);
    if (e === player) {
      if (active && (spawnSeq !== player.spawnSeq || !player.active)) {
        Object.assign(player, { x, y, z, yaw });
        applyLocalSpawn();
        sendTimer = 0;
      } else if (fixSeq !== player.fixSeq) {
        const from = [player.x, player.y, player.z];
        Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0 });
        settleCamera(from); // the picture glides, it does not jump
      }
      if (player.alive && !alive) { releaseInput(); finds.forget(); }
      player.bombsHost = bombs;
      if (pts !== player.score) {
        score = pts;
        onScore(score);
      }
    } else {
      const less = e.hp + e.shield - hp - shield;
      if (less > 0 && alive) {
        if (!(e.pred > 0)) e.hitFlash = 0.1;
        e.pred = Math.max(0, e.pred - less);
      }
      if (spawnSeq !== e.spawnSeq || (active && !e.active)) {
        e.track.cut();
        Object.assign(e, { x, y, z, yaw, groundY: y, pred: 0 });
      }
    }
    finds.setMask(e, mask);
    Object.assign(e, { shield, bombs: e === player && bombHold > 0 ? e.bombs : bombs, hp, alive, active, score: pts, kills, deaths, heads, respawnT, spawnSeq, fixSeq, protectT: f & 4 ? 1 : 0, lost: Boolean(f & 8) });
  }

  function readEvent(r) {
    const type = r.s[r.i++];
    if (type === 's') {
      const e = bySlot(r.u(1));
      showShot(e, readShot(r));
    } else if (type === 'b') {
      const id = r.u(2);
      const kind = r.u(1);
      const x = r.pos(), y = r.pos(), z = r.pos();
      const f = getForward(r.ang(3), r.ang(3));
      const speed = r.u(2) / 100;
      const srcX = r.pos(), srcZ = r.pos();
      enemyBolts.push({ id, kind, x, y, z, vx: f[0] * speed, vy: f[1] * speed, vz: f[2] * speed, srcX, srcZ, dmg: 0, life: 2.4 });
      boltSound(kind, x, z);
    } else if (type === 'h') {
      const e = bySlot(r.u(1));
      const x = r.pos(), z = r.pos();
      // Own water and bolt hits were already felt
      if (e === player && nowMs() - feltAt > 250) localHurt(x, z);
    } else if (type === 'c') {
      const e = bySlot(r.u(1));
      const seq = r.u(1), dmg = r.u(2), f = r.u(1), pts = r.u(2);
      const x = r.pos(), y = r.pos(), z = r.pos();
      if (e === player) confirmHit(seq, dmg, Boolean(f & 1), Boolean(f & 2), pts, x, y, z);
    } else if (type === 'k') {
      const killer = bySlot(r.u(1));
      const victim = bySlot(r.u(1));
      r.u(1);
      showKill(killer, victim, Boolean(r.u(1)));
    } else if (type === 'd') {
      const bid = r.u(2);
      const by = bySlot(r.u(1));
      const b = bots.find((o) => o.bid === bid);
      if (b) {
        if (!b.gone) enemyDies(b, by);
        bots = bots.filter((o) => o !== b);
      }
    } else if (type === 'w') {
      showBanner(`Welle ${r.u(1)}`, `${r.u(2)} Gegner`);
      sound.powerup?.();
    } else if (type === 'W') {
      const n = r.u(1);
      ammo = WEAPONS.map((w) => w.magSize);
      reloading = false;
      showBanner(`Welle ${n} geschafft`, `+${r.u(2)} Punkte, Leben und Farbe voll`, 3);
      sound.clearLine?.(n);
    } else return finds.read(type, r);
    return true;
  }

  // ---- everybody: own state out, others' states in ----
  const shotText = (s) => u(s.w, 1) + xyz(...s.o) + ang(s.yaw, 3) + ang(s.pitch, 3) + u(s.spread * 50000, 2) + u(s.seed, 2);
  function readShot(r) {
    return { w: r.u(1), o: [r.pos(), r.pos(), r.pos()], yaw: r.ang(3), pitch: r.ang(3), spread: r.u(2) / 50000, seed: r.u(2) };
  }

  function sendState() {
    const t = simMs();
    const body =
      u((phase === 'playing' ? 1 : 0) | (player.crouching ? 2 : 0) | (touchMode ? 4 : 0) | (player.grounded ? 8 : 0) | (reloading ? 16 : 0), 1) +
      u(weaponIdx, 1) + u(player.spawnSeq, 1) + u(player.fixSeq, 1) + u(wetSeq, 1) + xyz(player.x, player.y, player.z) + ang(player.yaw) + ang(player.pitch);
    // Every shot travels twice, so a single lost message costs nothing.
    const list = shotsOut.filter((s) => s.sent < 2);
    const hurts = hurtsOut.filter((h) => h.sent < 3);
    if (body === sentBody && !list.length && !hurts.length && t - sentAt < 190) return;
    let s = u(boot, 1) + u(round, 1) + u(t, 4) + body + u(list.length, 1);
    for (const shot of list) {
      shot.sent++;
      s += u(shot.seq, 1) + u(t - shot.t, 2) + shotText(shot) + u(shot.claims.length, 1);
      for (const c of shot.claims) s += u(c[0], 2) + u(c[1], 4);
    }
    s += u(hurts.length, 1);
    for (const h of hurts) {
      h.sent++;
      s += u(h.id, 2);
    }
    shotsOut = list;
    hurtsOut = hurts;
    sentBody = body;
    sentAt = t;
    if (list.length || hurts.length) net.send('k.i', s);
    else sendLoose('k.i', s);
  }

  function onState(text, from) {
    const e = remotes.get(from);
    if (!e || typeof text !== 'string' || text.length > 4000) return;
    const r = new Reader(text);
    const now = nowMs();
    const b = r.u(1);
    const rd = r.u(1);
    const t = r.u(4);
    const f = r.u(1);
    const w = Math.min(2, r.u(1));
    const sq = r.u(1), fx = r.u(1), wet = r.u(1);
    const x = r.pos(), y = r.pos(), z = r.pos(), yaw = r.ang(), pitch = r.ang();
    if (!finite(pitch)) return;
    e.lastMsg = nowS();
    if (b !== e.boot) {
      // reloaded page: new clock, new shot numbers
      e.boot = b;
      e.wet = -1;
      e.track.reset();
      e.seen.clear();
      e.lastT = t;
      e.shotT.fill(0);
      e.tokens.fill(1);
      e.mag = WEAPONS.map((w) => w.magSize * 1.5);
      if (isHost() && match === 'live' && e.active && e.alive) spawnEntity(e); // a reload in mid-life starts fresh
    }
    if (rd !== round || match !== 'live') return;
    e.touch = Boolean(f & 4);
    const host = isHost();
    if (host) {
      if (!(f & 1)) e.idleSince = e.idleSince || nowS();
      else {
        e.idleSince = 0;
        if (!e.active) {
          spawnEntity(e);
          return;
        }
      }
    }
    // Sent before a respawn or a correction: outdated.
    // A shot fired just before the shooter was out still counts.
    const late = host && !e.alive && nowS() - e.diedAt < 0.35;
    if (!e.active || (!e.alive && !late) || sq !== e.spawnSeq || fx !== e.fixSeq || t <= e.track.newest) return;
    if (wet !== e.wet) {
      // Fell into the water and stands on dry land again: no slide across the map, the host takes health.
      if (e.wet >= 0) {
        e.track.cut();
        if (host && SPAWNS.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3) && nowS() - e.wetAt > 0.6) {
          e.wetAt = nowS();
          Object.assign(e, { ax: x, ay: y, az: z, budget: 3 });
          hurtEntity(e, FALL_DAMAGE, x, z, null);
          if (!e.alive) return;
        }
      }
      e.wet = wet;
    }
    if (host && !late && !plausible(e, t, x, y, z)) {
      Object.assign(e, { sx: e.ax, sy: e.ay, sz: e.az, syaw: yaw });
      e.fixSeq = (e.fixSeq + 1) % 92;
      return;
    }
    if (!late) {
      e.track.push(t, x, y, z, yaw, pitch, now);
      if (host) finds.reach(e, { x, y, z }, e.from); // before the shots: they may already use the effect
      e.from = { x, z };
    }
    e.crouching = Boolean(f & 2);
    e.grounded = Boolean(f & 8);
    e.reloading = Boolean(f & 16);
    e.eyeHeight = e.crouching ? 1.02 : 1.58;
    e.weapon = w;

    for (let n = Math.min(8, r.u(1)); n > 0; n--) {
      const seq = r.u(1);
      const age = r.u(2);
      const shot = readShot(r);
      const claims = [];
      for (let c = Math.min(12, r.u(1)); c > 0; c--) claims.push([r.u(2), r.u(4)]);
      if (!finite(shot.seed) || (!WEAPONS[shot.w] && shot.w !== THROW)) return;
      if (now - (e.seen.get(seq) ?? -1e9) < 3000) continue; // the second copy
      e.seen.set(seq, now);
      if (host && shot.w === THROW) {
        if (e.bombs <= 0 || Math.hypot(shot.o[0] - x, shot.o[2] - z) > 3 || Math.abs(shot.o[1] - y) > 4) continue;
        e.bombs--;
        e.protectT = 0;
        launch(e, shot, seq);
        continue;
      }
      if (host) judgeShot(e, shot, seq, t - age, claims);
      showShot(e, shot);
    }
    if (!host) return;
    for (let n = Math.min(8, r.u(1)); n > 0; n--) {
      const bolt = boltLog.get(r.u(2));
      if (!bolt || bolt.hit?.has(e.id)) continue;
      (bolt.hit ||= new Set()).add(e.id);
      enemyBolts = enemyBolts.filter((o) => o !== bolt);
      hurtEntity(e, bolt.dmg, bolt.srcX, bolt.srcZ, null);
    }
  }

  // Speed and walls, measured on the sender's clock: bunched messages never look like cheating.
  function plausible(e, t, x, y, z) {
    const dt = Math.max(0, Math.min(1500, t - e.lastT)) / 1000;
    e.lastT = t;
    e.budget = Math.min(8, e.budget + dt * 21);
    const dist = Math.hypot(x - e.ax, y - e.ay, z - e.az);
    const ahead = t - nowMs() - (e.track.arrivals ? e.track.base : t - nowMs());
    if (dist > e.budget + 1 || ahead > 600 || !insideArena(x, z, 0.35) || y < -4 || y > 14 ||
      overlapsSolid(x - 0.3, y + 0.5, z - 0.3, x + 0.3, y + 1.0, z + 0.3)) return false;
    e.budget = Math.max(0, e.budget - dist);
    e.ax = x; e.ay = y; e.az = z;
    return true;
  }

  // Host: a guest says "I fired, and I saw these targets at these moments".
  function judgeShot(e, shot, seq, t, claims) {
    const wep = WEAPONS[shot.w];
    const passed = Math.max(0, t - e.shotT[shot.w]) / 1000;
    e.shotT[shot.w] = Math.max(t, e.shotT[shot.w]);
    const quick = had(e, RAPID, nowS()) ? 0.6 : 1;
    e.tokens[shot.w] = Math.min(2, e.tokens[shot.w] + passed / (wep.fireInterval * quick));
    e.mag[shot.w] = Math.min(wep.magSize * 1.5, e.mag[shot.w] + (passed * wep.magSize) / (wep.reloadTime * 0.8 * quick));
    if (e.tokens[shot.w] < 0.7 || e.mag[shot.w] < 0.5) return;
    e.tokens[shot.w] -= 1;
    e.mag[shot.w] -= 1;
    const at = e.track.at(t, {}) || e;
    if (Math.hypot(shot.o[0] - at.x, shot.o[2] - at.z) > 1.4 || Math.abs(shot.o[1] - at.y - 1.3) > 1.6) return;
    e.protectT = 0;
    finds.shoot(e, crateRay(shot));
    const seen = [];
    for (const [ref, when] of claims) {
      const foe = ref >= 10 ? bots.find((b) => b.bid === ref - 10) : bySlot(ref);
      if (!foe || (ref < 10 && !isFoe(e, foe)) || !foe.track.n) continue;
      // Nobody may shoot at a picture older than 700 ms.
      const p = foe.track.at(Math.max(foe.track.newest - 700, Math.min(foe.track.newest + 160, when)), {});
      seen.push({ foe, x: p.x, y: p.y, z: p.z });
    }
    if (seen.length) resolveShot(e, shot, seen, seq);
  }

  function pingHost() {
    if (nowMs() - pingAt < 5000) return;
    pingAt = nowMs();
    net.send('k.p', Math.round(nowMs()), roster.hostId);
  }

  function moveRemotes(dt) {
    const now = simMs();
    const host = isHost();
    for (const e of remotes.values()) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.predT > 0 && (e.predT -= dt) <= 0) e.pred = 0;
      if (e.kick > 0) e.kick = Math.max(0, e.kick - dt * 6);
      if (host && e.bot) e.groundY = groundBelow(e.x, e.y, e.z);
      e.color = colorOf(e);
      if (!e.active || !e.alive || (host && e.bot)) continue;
      const x = e.x;
      const z = e.z;
      if (!e.track.step(now, dt)) continue;
      const k = e.track;
      e.x = k.x; e.y = k.y; e.z = k.z; e.yaw = k.yaw; e.pitch = k.pitch;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < 3) {
        e.walkPhase += d * 2.4;
        e.vx = (e.x - x) / Math.max(dt, 0.001);
        e.vz = (e.z - z) / Math.max(dt, 0.001);
      }
      e.groundY = groundBelow(e.x, e.y, e.z);
    }
    if (host) return;
    for (const b of bots) {
      if (b.hitFlash > 0) b.hitFlash -= dt;
      if (b.predT > 0 && (b.predT -= dt) <= 0) {
        b.pred = 0; // the host did not agree: the enemy is still standing
        b.gone = false;
      }
      const x = b.x;
      const z = b.z;
      if (!b.track.step(now, dt)) continue;
      const k = b.track;
      b.x = k.x; b.y = k.y; b.z = k.z; b.yaw = k.yaw;
      b.walkPhase += Math.min(0.5, Math.hypot(b.x - x, b.z - z)) * 2.4;
      b.groundY = groundBelow(b.x, b.y, b.z);
    }
  }

  // Lobby and results: only the connection has to stay in shape.
  function idleOnline() {
    if (!isHost() && !synced) askSync(1000);
  }

  function updateOnline(dt) {
    updateEffects(dt);
    time += dt;
    for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].life -= dt) <= 0) feed.splice(i, 1);
    const host = isHost();
    const inArena = match === 'live' && player.active && player.alive;
    const controlling = inArena && phase === 'playing';
    moveRemotes(dt);
    if (controlling) tickWeapons(dt);
    else adsAmount *= Math.exp(-18 * dt);

    physAcc = Math.min(0.25, physAcc + dt);
    while (physAcc >= FIXED_DT) {
      physAcc -= FIXED_DT;
      if (controlling && player.alive) updatePlayer(FIXED_DT);
      else if (inArena && player.alive) {
        rememberStep();
        player.vx *= 0.9;
        player.vz *= 0.9;
        moveAndSlide3D(player, PLAYER_R, player.crouching ? 1.15 : 1.75, FIXED_DT);
      }
      if (match !== 'live') continue;
      if (host) {
        if (mode === 'coop') botStep(FIXED_DT);
        else pvpBotStep(FIXED_DT);
      }
      updateBolts(FIXED_DT);
    }
    if (host) {
      hostTick(dt);
      keepScores();
    } else if (match === 'live') {
      timeLeft = Math.max(0, timeLeft - dt);
      intermission = Math.max(0, intermission - dt);
      if (!player.alive) player.respawnT = Math.max(0, player.respawnT - dt);
      stepFinds(dt, controlling && player.alive ? [player] : []);
      if (bombHold > 0 && (bombHold -= dt) <= 0) player.bombs = player.bombsHost ?? 0;
    }
    if (controlling && player.grounded && !player.sliding) vmBob += Math.hypot(player.vx, player.vz) * dt * 1.85;

    sendTimer -= dt;
    if (host) {
      if (sendTimer <= 0) {
        sendTimer = Math.max(-0.05, sendTimer) + (match === 'live' ? SEND_EVERY : 1);
        if (match === 'live') sendSnapshot();
      }
      return;
    }
    const silence = nowMs() - lastSnapAt;
    if (!synced || (match === 'live' && silence > 2000)) askSync(1000);
    if (match === 'live' && sendTimer <= 0) {
      sendTimer = Math.max(-0.05, sendTimer) + SEND_EVERY;
      sendState();
    }
    if (match === 'live') pingHost();
  }

  // The host reloaded the page: scores, time and settings come back, the round goes on.
  const storeKey = () => `kk_runde_${net.code || ''}`;
  function keepScores() {
    if (match !== 'live' || mode === 'coop' || nowMs() - savedAt < 1500) return;
    savedAt = nowMs();
    try {
      sessionStorage.setItem(storeKey(), JSON.stringify({ at: Date.now(), settings, mode, map: map.id, round, timeLeft, teamScore, it: finds.pack(), p: entitiesReal().filter((e) => !e.bot).map((e) => [e.id, e.slot, e.team, e.score, e.kills, e.deaths, e.heads]) }));
    } catch {
      // without storage a reload starts over
    }
  }
  function forgetScores() {
    try {
      sessionStorage.removeItem(storeKey());
    } catch {
      // nothing stored
    }
  }
  function restoreScores() {
    let d = null;
    try {
      d = JSON.parse(sessionStorage.getItem(storeKey()) || 'null');
    } catch {
      return false;
    }
    if (!d || Date.now() - d.at > 60000 || !d.p.some((e) => e[0] === net.selfId)) return false;
    settings = { ...settings, ...d.settings };
    round = d.round;
    for (const [id, slot, team] of d.p) {
      const e = id === net.selfId ? player : remotes.get(id);
      if (e) Object.assign(e, { slot, team });
    }
    settings.map = d.map;
    startMatch(d.mode);
    settings.map = d.settings.map;
    timeLeft = d.timeLeft;
    teamScore = d.teamScore;
    for (const [id, , , pts, kills, deaths, heads] of d.p) {
      const e = id === net.selfId ? player : remotes.get(id);
      if (e) Object.assign(e, { score: pts, kills, deaths, heads });
    }
    if (typeof d.it === 'string') finds.read('I', new Reader(d.it.slice(1)));
    score = player.score;
    phase = 'ready'; // the mouse needs a click
    player.active = false;
    metaChanged();
    return true;
  }

  function connectOnline() {
    offNet = [
      net.on('k.h', (_, from) => {
        if (!isHost()) return;
        syncRoster();
        sendMeta(from);
        if (match === 'live') sendSnapshot(from);
      }),
      net.on('k.m', onMeta),
      net.on('k.s', onSnapshot),
      net.on('k.i', onState),
      net.on('k.p', (d, from) => isHost() && finite(d) && net.send('k.q', d, from)),
      net.on('k.q', (d) => { ping = Math.round(nowMs() - d); }),
      net.onPlayers(syncRoster),
    ];
    syncRoster();
    if (isHost()) {
      if (!restoreScores()) metaChanged();
    } else askSync(0);
    // Background tabs stop requestAnimationFrame and throttle timers, a worker keeps ticking: the match
    // goes on for everybody while the host looks elsewhere, and slow displays still send on time.
    try {
      tickerUrl = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),25)'], { type: 'text/javascript' }));
      ticker = new Worker(tickerUrl);
      ticker.onmessage = () => {
        if (performance.now() - steppedAt > 40) step(performance.now());
      };
    } catch {
      ticker = null;
    }
  }

  function disconnectOnline() {
    for (const off of offNet) off();
    offNet = [];
    ticker?.terminate();
    ticker = null;
    if (tickerUrl) URL.revokeObjectURL(tickerUrl);
  }

  // -------------------- Picture --------------------
  const waves = () => !demo && (!online || mode === 'coop'); // enemies are tin toys, not other players
  const inMenu = () => (online ? match !== 'live' : phase === 'ready');
  let quality = 1; // 3D resolution, follows the measured frame time
  let slowFor = 0;
  let fastFor = 0;
  let swayX = 0;
  let lastYaw = 0;
  const spot = { x: 0, y: 0, w: 0 };
  const ORIGIN = [0, 0, 0];

  // Vertical FOV that keeps a usable horizontal view on tall phones and very wide screens.
  function baseFov() {
    const aspect = W / H;
    const tanV = Math.tan((39 * Math.PI) / 180);
    const minH = Math.tan((35 * Math.PI) / 180);
    const maxH = Math.tan((54 * Math.PI) / 180);
    let t = Math.max(tanV, minH / aspect);
    t = Math.min(t, maxH / aspect, Math.tan((49 * Math.PI) / 180));
    return 2 * Math.atan(t);
  }
  // Zoom factor relative to hip view.
  function zoomFactor() {
    const ads = Math.tan((WEAPONS[weaponIdx].adsFov * Math.PI) / 360) / Math.tan((39 * Math.PI) / 180);
    return 1 + (ads - 1) * adsAmount;
  }

  function aimCamera() {
    if (demo || inMenu() || (online && !player.active)) {
      const [ox, oy, oz, r, h] = map.orbit;
      const a = (calm ? 0.6 : clock * 0.045 + 0.6);
      const k = W < H ? 1.12 : 1;
      const x = ox + Math.sin(a) * r * k, z = oz + Math.cos(a) * r * k * (HZ < HX ? 0.76 : 1), y = oy + h;
      // Look past the target so the scene sits beside the sign
      const yaw = Math.atan2(ox - x, -(oz - z)) + (W > 760 ? 0.2 : 0);
      view.look(x, y, z, yaw, -Math.atan2(y - oy + (W < H ? 5 : 0.5), r), 0, baseFov(), W / H);
      return false;
    }
    if (phase === 'over' || (online && !player.alive)) {
      const t = online ? 1 : Math.min(1, (performance.now() - overAt) / 900);
      const from = killedBy && killedBy !== player ? killedBy : null;
      if (from) {
        player.yaw += turn(player.yaw, Math.atan2(from.x - player.x, -(from.z - player.z))) * 0.08;
        player.pitch += (-0.12 - player.pitch) * 0.08;
      }
      view.look(player.x, player.y + player.eyeHeight + t * 1.1, player.z, player.yaw, player.pitch - t * 0.12, t * 0.1, baseFov(), W / H);
      return false;
    }
    const s = calm ? 0 : shake * 0.012;
    const fov = 2 * Math.atan(Math.tan(baseFov() / 2) * zoomFactor());
    view.look(cam.x, cam.y, cam.z, player.yaw + (Math.random() - 0.5) * s, player.pitch + (Math.random() - 0.5) * s, player.roll, fov, W / H);
    return true;
  }

  function drawBolt(b) {
    if (b.kind === 2) {
      const n = 30;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        view.frame(b.x + Math.cos(a) * b.r, b.y + 0.12, b.z + Math.sin(a) * b.r, -a);
        view.part('box', 0, 0.1, 0, 0.3, 0.4, (b.r * 2 * Math.PI) / n + 0.05, i % 2 ? C.yellow : C.red, 0);
      }
      return;
    }
    const v = Math.hypot(b.vx, b.vy, b.vz) || 1;
    view.frame(b.x, b.y, b.z, Math.atan2(b.vx, b.vz), -Math.asin(b.vy / v));
    if (b.kind === 1) {
      view.part('ball', 0, 0, 0, 0.42, 0.42, 0.42, C.ink);
      view.part('cyl', 0, 0.24, 0, 0.12, 0.12, 0.12, C.cream);
      view.part('ball', 0, 0.34, 0, 0.13, 0.13, 0.13, C.yellow, 4);
    } else if (b.kind === 3) {
      view.part('ball', 0, 0, -0.9, 0.12, 0.12, 2.4, C.yellow, 4);
      view.part('ball', 0, 0, 0.1, 0.2, 0.2, 0.4, C.white, 4);
    } else {
      view.part('ball', 0, 0, -0.16, 0.15, 0.15, 0.6, C.yellow, 4);
      view.part('ball', 0, 0, 0, 0.24, 0.24, 0.3, C.red, 4);
    }
  }

  function renderScene(dt) {
    if (!view || !map) return;
    const first = aimCamera();
    view.begin();
    finds.each((o) => drawFind(view, o, calm ? 0 : clock));
    for (const b of paintBombs) drawBomb(view, b.x, b.y, b.z, clock);
    const xray = first && has(player, SIGHT);
    if (xray) {
      view.ghost([0.25, 0.92, 1]);
      for (const e of otherPlayers()) if (isFoe(player, e)) drawDoll(view, e, clock);
      for (const b of bots) if (!b.gone && b.spawnT <= 0) drawEnemy(view, b, clock);
      view.ghost(null);
    }
    for (const e of demo ? demoCast : otherPlayers()) {
      if (!e.alive || !e.active) continue;
      if (e.fx.length || e.shield > 0) drawAura(view, e, clock);
      drawDoll(view, e, clock, e.lost ? { lean: 0.25 } : undefined);
      if (e.protectT > 0) for (let i = 0; i < 5; i++) {
        const a = clock * 3 + (i / 5) * Math.PI * 2;
        view.frame(e.x + Math.cos(a) * 0.75, e.y + 0.9, e.z + Math.sin(a) * 0.75, 0);
        view.part('ball', 0, 0, 0, 0.13, 0.13, 0.13, C.white, 4);
      }
      if (e.groundY > map.voidY) view.round(e.x, e.groundY, e.z, clamp(0.72 - (e.y - e.groundY) * 0.12, 0.3, 0.72));
    }
    for (const b of bots) {
      if (b.gone) continue;
      drawEnemy(view, b, clock, b.spawnT > 0 ? (b.spawnT / 0.6) * ENEMIES[b.ci].h : 0);
      if (b.groundY > map.voidY) view.round(b.x, b.groundY, b.z, ENEMIES[b.ci].r * (b.ci === 5 ? 2.3 : 1.8));
      if (b.ci === 3 && b.charge > 0) {
        // The telescope shows whom it is about to hit
        const f = getForward(b.yaw, 0);
        let end = null;
        for (const t of targets()) if (Math.abs(turn(b.yaw, Math.atan2(t.x - b.x, -(t.z - b.z)))) < 0.25) end = t;
        const own = end === player;
        view.beam(b.x + f[0] * 0.9, b.y + 1.5, b.z + f[2] * 0.9, end ? end.x : b.x + f[0] * 30, end ? end.y + (own ? 0.95 : 1.1) : b.y + 1.5, end ? end.z : b.z + f[2] * 30, 0.02 + b.charge * 0.03, C.red);
      }
    }
    for (const c of corpses) {
      const k = 1 - c.dieT / 0.5;
      if (c.enemy) drawEnemy(view, c, clock, k * 1.6, k * 5);
      else drawDoll(view, c, clock, { spin: k * 7, size: Math.max(0.05, 1 - k) });
    }
    for (const b of enemyBolts) drawBolt(b);
    for (const t of tracers) {
      const k = clamp(t.at / t.len, 0, 1);
      const dx = t.x2 - t.x1, dy = t.y2 - t.y1, dz = t.z2 - t.z1;
      view.frame(t.x1 + dx * k, t.y1 + dy * k, t.z1 + dz * k, Math.atan2(dx, dz), -Math.asin(clamp(dy / t.len, -1, 1)));
      const s = t.size > 0.5 ? 0.17 : 0.11;
      view.part('ball', 0, 0, -0.5, s, s, Math.min(1.5, t.at + 0.2), t.c, 4);
    }
    view.frame(...ORIGIN);
    for (const s of sparks) {
      const k = s.s * Math.min(1, s.life * 4);
      view.part('ball', s.x, s.y, s.z, k, k, k, s.c);
    }

    const scoped = WEAPONS[weaponIdx].scope && adsAmount > 0.78;
    if (first && !scoped && (!online || (player.active && player.alive))) {
      const swing = turn(lastYaw, player.yaw);
      lastYaw = player.yaw;
      swayX += (clamp(-swing * 0.6, -0.05, 0.05) - swayX) * Math.min(1, dt * 12);
      const wep = WEAPONS[weaponIdx];
      const bob = (1 - adsAmount * 0.85) * (player.sliding ? 0.15 : 1);
      view.hand();
      drawHand(view, {
        weapon: weaponIdx, ads: adsAmount, kick: vmKick, reload: reloading ? Math.sin((1 - reloadTimer / reloadFull) * Math.PI) : 0,
        bobX: Math.cos(vmBob) * 0.013 * bob + swayX, bobY: Math.abs(Math.sin(vmBob)) * -0.013 * bob - clamp(player.vy, -8, 8) * 0.002,
        fill: ammo[weaponIdx] / wep.magSize, flash: Math.max(0, muzzleFlash) / 0.055, side: Math.min(1, W / H / 1.4), roll: player.roll, color: paintOf(player),
      });
    }
    view.draw(clock, ((W < H ? 88 : 56) * Math.PI) / 180);
  }

  // -------------------- HUD --------------------
  // Thumb controls, anchored to the bottom corners. Also used for hit testing.
  let layout = null;
  function touchLayout() { // the bomb button only shows while there is something to throw
    const s = ui.safe();
    const usableW = Math.max(240, W - s.l - s.r);
    const usableH = Math.max(240, H - s.b);
    const k = clamp(Math.min(usableW, usableH) / 366, 0.88, 1.15);
    const at = (dx, dy, r) => ({ x: W - s.r - dx * k, y: H - s.b - dy * k, r: r * k });
    const compact = usableH < 430;
    return {
      safe: s,
      stick: { x: s.l + 84 * k, y: H - s.b - 94 * k, r: 58 * k },
      fire: at(72, 126, 43), jump: at(58, 42, 31), aim: at(60, 214, 28), reload: at(142, 52, 27), slide: at(156, 172, 27), bomb: compact ? at(216, 140, 27) : at(150, 236, 27),
      weapon: compact ? { x: W - s.r - 300 * k, y: H - s.b - 60 * k, w: 104 * k, h: 48 * k } : { x: W - s.r - 112 * k, y: H - s.b - 306 * k, w: 104 * k, h: 50 * k },
    };
  }

  function mark(x, y, z, fn) {
    const p = view.project(x, y, z, spot);
    if (p && p.x > -0.1 && p.x < 1.1 && p.y > -0.1 && p.y < 1.1) fn(p.x * W, p.y * H, p.w);
  }

  const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const place = (rows, e) => rows.indexOf(e) + 1;

  function renderHud() {
    const playing = online ? match === 'live' && player.active && phase !== 'ready' : phase === 'playing' || phase === 'hold';
    ui.hud(playing);
    if (!playing) return;
    const wep = WEAPONS[weaponIdx];
    const up = !online || player.alive;
    const scoped = up && wep.scope && adsAmount > 0.78;
    ui.show('scope', scoped);
    ui.hurt(Math.max(player.hp < 30 && up ? 0.42 : 0, Math.min(0.8, player.hurtFlash * 0.8)));

    // Top left: how the round stands
    if (waves()) {
      ui.text('a', `Welle ${wave}`);
      ui.text('b', intermission > 0 ? `Nächste in ${Math.ceil(intermission)}` : `Noch ${Math.max(0, waveQuota - waveKills)} · ${score.toLocaleString('de-DE')} Punkte`);
      ui.show('duel', false);
      ui.scale('prog', waveKills / Math.max(1, waveQuota));
    } else {
      const rows = ranking();
      ui.text('a', minutes(timeLeft));
      ui.text('b', mode === 'team' ? `Ziel ${settings.goal}, du bist ${TEAM_NAMES[player.team]}` : `${player.kills} von ${settings.goal} · Platz ${Math.max(1, place(rows, player))}`);
      ui.show('duel', mode === 'team');
      if (mode === 'team') {
        ui.text('duelA', `${teamScore[0]}`);
        ui.text('duelB', `${teamScore[1]}`);
      }
      ui.scale('prog', (mode === 'team' ? teamScore[player.team] : Math.max(player.kills, 0)) / settings.goal);
    }
    const soon = finds.soon(); // own picks the host has not confirmed yet
    const hp = up ? Math.min(100, player.hp + (player.hp > 0 ? soon[0] : 0)) : 0;
    ui.vitals(hp, time - player.lastDamageTime >= 3.5 && hp < healTo(player) && hp > 0, up ? Math.max(player.shield, soon[1]) : 0, healGlow > 0);
    const chips = up ? player.fx.map((f) => [f.k, f.t / FINDS[f.k].time, String(Math.ceil(f.t))]) : [];
    const stock = up ? player.bombs + (bombHold > 0 ? 0 : soon[2]) : 0;
    if (stock && !touchMode) chips.push([BOMB, -1, `×${stock}`]);
    ui.effects(chips);
    ui.got(up && phase === 'playing' ? got : null);

    // Marks in the world
    const ex = cam.x, ey = cam.y, ez = cam.z;
    const sight = has(player, SIGHT);
    for (const b of bots) {
      if (b.gone || (b.hp >= b.maxHp && !b.pred) || b.ci === 5) continue;
      const h = HITBOX(b).top;
      if (!sight && !hasLineOfSight(ex, ey, ez, b.x, b.y + h * 0.8, b.z)) continue;
      mark(b.x, b.y + h + 0.45, b.z, (x, y, w) => w < 46 && ui.tag(x, y, '', clamp((b.hp - b.pred) / b.maxHp, 0, 0.99)));
    }
    const boss = bots.find((b) => b.ci === 5);
    ui.once('boss', boss ? Math.round((boss.hp / boss.maxHp) * 100) : -1, () => {
      if (boss) ui.note(`Nussknacker: noch ${Math.max(1, Math.round((boss.hp / boss.maxHp) * 100))} %`);
    });
    if (online) for (const o of otherPlayers()) {
      const mate = !isFoe(player, o);
      if (!mate && !sight && !hasLineOfSight(ex, ey, ez, o.x, o.y + (o.crouching ? 1 : 1.6), o.z)) continue;
      mark(o.x, o.y + (o.crouching ? 2.0 : 2.5), o.z, (x, y, w) => w < 60 && ui.tag(x, y, o.lost ? `${nameOf(o)} (Leitung weg)` : nameOf(o), o.hp / 100, mate ? 0.85 : 1));
    }
    for (const t of floatingTexts) mark(t.wx, t.wy, t.wz, (x, y) => ui.num(x, y, t.text, t.big, Math.min(1, t.life * 3)));
    for (const d of damageArcs.slice(-5)) ui.arc(Math.atan2(d.srcX - player.x, -(d.srcZ - player.z)) - player.yaw, Math.min(1, d.life * 1.6));
    ui.endMarks();

    const move = Math.hypot(player.vx, player.vz);
    ui.cross(up && !scoped && phase === 'playing', wep.gap * (1 - adsAmount * 0.6) + dynamicSpread * 180 + move * 0.45 * (1 - adsAmount * 0.5), Boolean(aimLock));
    ui.hitmark(hitmarkerTimer, hitmarkerCrit, hitmarkerKill);
    const low = !reloading && ammo[weaponIdx] <= Math.ceil(wep.magSize * 0.2);
    ui.show('reload', up && phase === 'playing' && (reloading || (low && !touchMode)));
    if (reloading) ui.scale('reloadBar', 1 - reloadTimer / reloadFull);
    else ui.scale('reloadBar', ammo[weaponIdx] / wep.magSize);
    ui.text('reloadText', reloading ? 'Lädt' : 'R: nachladen');

    if (touchMode) {
      ui.show('touch', up && phase === 'playing');
      const held = new Set();
      let dx = 0;
      let dy = 0;
      for (const t of touches.values()) {
        held.add(t.role);
        if (t.role === 'move') { dx = t.ox - layout.stick.x; dy = t.oy - layout.stick.y; }
      }
      ui.stick(dx, dy, stickX * layout.stick.r * 0.7, stickY * layout.stick.r * 0.7);
      for (const k of ['fire', 'jump', 'slide']) ui.flag(`t_${k}`, 'on', held.has(k));
      ui.flag('t_aim', 'on', adsToggle);
      ui.flag('t_reload', 'warn', reloading || low);
      ui.show('t_bomb', stock > 0);
      ui.flag('t_bomb', 'on', held.has('bomb'));
      ui.text('t_wn', wep.short);
      ui.text('t_wa', reloading ? 'lädt' : `${ammo[weaponIdx]}`);
    } else {
      ui.show('touch', false);
      ui.guns(weaponIdx, ammo[weaponIdx], wep.magSize, reloading);
    }

    ui.once('radar', Math.floor(clock * 20), () => {
      const dots = [];
      for (const b of bots) if (!b.gone) dots.push([b.x - player.x, b.z - player.z, '#c92f20', true]);
      // No opponents on the map in free-for-all; team mates always
      if (online) for (const o of otherPlayers()) if (!isFoe(player, o)) dots.push([o.x - player.x, o.z - player.z, rgb(colorOf(o)), false]);
      ui.radar(player.yaw, dots, touchMode ? 31 : 42);
    });

    ui.banner(phase === 'playing' && !(online && !player.alive) ? banner : null);
    if (online) {
      const rows = ranking();
      let shown = rows.slice(0, H < 520 ? 3 : 6);
      if (!shown.includes(player) && rows.includes(player)) shown = [...shown.slice(0, -1), player];
      ui.list(shown.map((e) => [rgb(colorOf(e)), nameOf(e).slice(0, 14), mode === 'coop' ? e.score.toLocaleString('de-DE') : e.kills, e === player, !e.alive]));
      ui.feed(feed.map((f) => ({ a: f.a, b: f.b, ca: f.ca, cb: f.cb })));
      if (!player.alive) ui.out(killedBy && killedBy !== player ? `${nameOf(killedBy).slice(0, 14)} hat dich erwischt` : 'Erwischt', `Zurück in ${Math.max(1, Math.ceil(player.respawnT))}`);
      else ui.out('');
    }
  }

  function renderNote() {
    let msg = '';
    if (!view) msg = '3D geht hier nicht. Bitte Hardwarebeschleunigung einschalten.';
    else if (online && !net.isHost && synced && match === 'live' && nowMs() - lastSnapAt > 1500) msg = 'Verbindung zum Host hakt, gleich geht es weiter';
    else if (bots.some((b) => b.ci === 5)) return; // boss health is written by the HUD
    ui.note(msg);
  }

  // -------------------- Menus --------------------
  const LEVEL_OPTIONS = LEVELS.map((l, i) => [i, l.name]);
  const ITEM_OPTIONS = [[0, 'Aus'], [1, 'Wenig'], [2, 'Normal'], [3, 'Viel']];
  function renderMenu() {
    const t = touchMode ? 't' : 'm';
    if (!online) {
      if (phase === 'ready') {
        ui.menu(`start${settings.map}${settings.level}${settings.items}${t}`, `<div class="kk-menu">${ui.TITLE}${ui.help(touchMode, settings.items)}<div class="kk-board">${ui.mapRow(settings.map === 'mix' ? map.id : settings.map, false, settings.items)}${ui.seg('Schwierigkeit', 'level', LEVEL_OPTIONS, settings.level)}${ui.seg('Leben und Power-ups', 'items', ITEM_OPTIONS, settings.items)}<button type="button" class="kk-go" data-a="go">Losklecksen</button></div></div>`);
      } else if (phase === 'hold') {
        ui.menu('hold', '<div class="kk-hold"><p>Angehalten</p><button type="button" class="kk-go" data-a="go">Weiter</button></div>');
      } else if (phase === 'over') {
        const best = Math.max(score, Number(getBest?.() || 0));
        ui.menu(`over${score}`, `<div class="kk-menu"><div class="kk-board"><h2 class="kk-res kk-h">${score >= best && score > 0 ? 'Neuer Rekord' : 'Die Blechbande gewinnt'}</h2><p class="kk-sub">${LEVELS[settings.level].name}, ${map.name}</p><div class="kk-chip"><span>${score.toLocaleString('de-DE')} Punkte</span><span>Welle ${wave}</span><span>${player.kills} erwischt</span><span>${player.heads} Kopftreffer</span><span>Rekord ${best.toLocaleString('de-DE')}</span></div><button type="button" class="kk-go" data-a="go">Nochmal</button><button type="button" class="kk-go alt" data-a="menu">Karte und Stufe wählen</button></div></div>`);
      } else ui.clearMenu();
      return;
    }
    const host = isHost();
    if (!host && !synced) return ui.menu('join', `<div class="kk-menu">${ui.TITLE}<div class="kk-board"><b>Verbinde mit dem Host</b></div></div>`);
    if (match === 'lobby') {
      const s = settings;
      const names = entitiesInRoom();
      const chips = `<div class="kk-chip">${names.map((e) => `<span><i class="kk-dot" style="display:inline-block;vertical-align:-2px;margin-right:6px;background:${rgb(PLAYER_COLORS[e.slot % 8])}"></i>${ui.esc(nameOf(e))}</span>`).join('')}</div>`;
      const key = `lobby${host}${JSON.stringify(s)}${names.map((e) => e.id + nameOf(e)).join()}${t}`;
      const coop = s.mode === 'coop';
      const body = host
        ? `${ui.mapRow(s.map, true, s.items)}${ui.seg('Modus', 'mode', MODES, s.mode)}${coop ? '' : `<div class="kk-two">${ui.seg('Treffer bis zum Sieg', 'goal', [[10, 10], [15, 15], [25, 25], [40, 40]], s.goal)}${ui.seg('Minuten', 'mins', [[3, 3], [5, 5], [8, 8], [12, 12]], s.mins)}</div>${ui.seg('Mitspielende Bots', 'bots', [[0, 'Keine'], [2, 2], [4, 4], [6, 6]], s.bots)}`}${coop || s.bots ? ui.seg('Schwierigkeit', 'level', LEVEL_OPTIONS, s.level) : ''}${ui.seg('Leben und Power-ups', 'items', ITEM_OPTIONS, s.items)}${chips}<button type="button" class="kk-go" data-a="go">Runde starten</button>`
        : `<b style="font-size:19px">Der Host stellt die Runde ein</b><div class="kk-chip"><span>${s.map === 'mix' ? 'Wechselnde Karten' : getMap(s.map).name}</span><span>${MODES.find((m) => m[0] === s.mode)[1]}</span>${coop ? '' : `<span>${s.goal} Treffer</span><span>${s.mins} Minuten</span>`}${s.bots && !coop ? `<span>${s.bots} Bots</span>` : ''}<span>Power-ups: ${ITEM_OPTIONS[s.items]?.[1] ?? 'Aus'}</span></div>${chips}`;
      return ui.menu(key, `<div class="kk-menu">${ui.TITLE}${ui.help(touchMode, s.items)}<div class="kk-board">${body}</div></div>`);
    }
    if (match === 'end') {
      const rows = ranking();
      const won = mode === 'team' ? winTeam === player.team : winner === player.slot;
      const title = mode === 'coop' ? `Welle ${wave} erreicht` : mode === 'team' ? (winTeam < 0 ? 'Unentschieden' : `Team ${TEAM_NAMES[winTeam]} gewinnt`) : won ? 'Du hast gewonnen' : `${ui.esc(nameOf(bySlot(winner)).slice(0, 14))} gewinnt`;
      const list = rows.map((e) => `<li class="${e === player ? 'me' : ''}"><span class="kk-dot" style="background:${rgb(colorOf(e))}"></span><b>${ui.esc(nameOf(e))}</b><span>${e.kills} : ${e.deaths}</span><span>${e.score.toLocaleString('de-DE')}</span></li>`).join('');
      return ui.menu(`end${host}${round}${rows.map((e) => e.id + e.kills + e.score).join()}`, `<div class="kk-menu"><div class="kk-board"><h2 class="kk-res kk-h">${title}</h2>${mode === 'team' ? `<p class="kk-sub">${teamScore[0]} zu ${teamScore[1]}</p>` : ''}<ul class="kk-list">${list}</ul>${host ? '<button type="button" class="kk-go" data-a="go">Nächste Runde</button><button type="button" class="kk-go alt" data-a="menu">Einstellungen</button>' : '<b>Der Host startet die nächste Runde</b>'}</div></div>`);
    }
    if (phase === 'ready') return ui.menu('mit', `<div class="kk-hold"><p>${mode === 'coop' ? 'Haltet gemeinsam die Blechbande auf' : mode === 'team' ? `Du bist Team ${TEAM_NAMES[player.team]}` : 'Jeder gegen jeden'} · ${map.name}</p><button type="button" class="kk-go" data-a="go">Mitspielen</button></div>`);
    if (phase === 'hold') return ui.menu('halt', '<div class="kk-hold"><p>Die Runde läuft weiter</p><button type="button" class="kk-go" data-a="go">Weiter</button></div>');
    ui.clearMenu();
  }
  const entitiesInRoom = () => entitiesReal().filter((e) => !e.bot);

  function keepSettings() {
    try {
      localStorage.setItem(STORE, JSON.stringify(settings));
    } catch {
      // only a convenience
    }
    if (online) metaChanged();
    dirty = true;
  }

  function onAction(name, value) {
    if (paused && name !== 'go') return;
    if (name === 'go') return mainAction();
    sound.click?.();
    if (name === 'menu') {
      if (!online) toMenu();
      else if (isHost()) hostToLobby();
      return;
    }
    if (online && !isHost()) return;
    if (name === 'map') {
      settings.map = value;
      if (value !== 'mix') {
        stopDemo();
        useMap(value);
        startDemo();
      }
    } else settings[name] = name === 'mode' ? value : Number(value);
    if (name === 'items' && demo) finds.reset();
    keepSettings();
  }

  // The big button, Space and Enter.
  function mainAction() {
    if (online && match !== 'live') {
      if (isHost() && nowS() - endedAt > 0.8) startMatch();
    } else begin();
  }

  // -------------------- Frame loop & resize --------------------
  function resize() {
    const w = wrapper.clientWidth;
    const h = wrapper.clientHeight;
    if (!w || !h) return;
    W = w;
    H = h;
    let dpr = Math.min(window.devicePixelRatio || 1, touchMode ? 1.6 : 2);
    dpr *= Math.min(1, Math.sqrt((touchMode ? 1.1e6 : 2.6e6) / (w * h * dpr * dpr))) * quality;
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (glCanvas.width !== cw || glCanvas.height !== ch) {
      glCanvas.width = cw;
      glCanvas.height = ch;
    }
    layout = touchLayout();
    ui.touch(touchMode);
    ui.placeTouch(layout);
    dirty = true;
    if (view && map) render(0);
  }

  // Weak graphics: fewer pixels instead of fewer frames.
  function watchSpeed(ms) {
    if (ms > 100 || document.hidden) return;
    slowFor = ms > 21 ? slowFor + 1 : Math.max(0, slowFor - 0.5);
    fastFor = ms < 18 ? fastFor + 1 : 0;
    if (slowFor > 40 && quality > 0.55) {
      quality *= 0.85;
      slowFor = 0;
      resize();
    } else if (fastFor > 1200 && quality < 1) {
      quality = Math.min(1, quality * 1.1);
      fastFor = 0;
      resize();
    }
  }

  function render(dt) {
    placeCamera(dt);
    renderScene(dt);
    renderHud();
    renderNote();
    renderMenu();
  }

  function step(now, draw = false) {
    if (!lastTime) lastTime = now;
    const raw = now - lastTime;
    const dt = clamp(raw / 1000, 0, online && match === 'live' ? 0.25 : 0.05);
    lastTime = Math.max(lastTime, now);
    steppedAt = performance.now();
    if (!paused) clock += dt;
    const hidden = document.hidden;
    if (!paused && !hidden && (inMenu() || (online && !synced && !isHost()))) startDemo();
    else if (demo && !inMenu()) stopDemo();
    if (demo && !paused) {
      if (!hidden && !calm) demoTick(dt);
      if (online) idleOnline();
    } else if (online || (!paused && (phase === 'playing' || phase === 'over'))) update(dt);
    const still = !online && (paused || phase === 'hold');
    if (draw && !hidden && (!still || dirty)) {
      dirty = false;
      render(dt);
      watchSpeed(raw);
    }
  }

  function loop(now) {
    if (destroyed) return;
    step(now, true);
    rafId = requestAnimationFrame(loop);
  }

  // -------------------- Input: keyboard, mouse, pointer lock --------------------
  const onPointerLockChange = () => {
    pointerLocked = document.pointerLockElement === glCanvas;
    if (pointerLocked) {
      lockPending = false;
      lockEverWorked = true;
      lockFails = 0;
      dragMode = false;
      // Locked, but the round ended or was paused meanwhile
      if (paused || phase === 'over' || (online && match !== 'live')) document.exitPointerLock?.();
    } else {
      mouseFire = false;
      mouseRightAds = false;
      if (!touchMode) setHold(); // Esc, alt-tab, pause: freeze instead of leaving the player exposed
    }
    dirty = true;
  };

  const onMouseMove = (e) => {
    if (paused || phase !== 'playing') return;
    const sens = 0.0022 * Math.max(0.35, zoomFactor());
    if (pointerLocked) {
      // Some browsers report single huge jumps while locked
      const dx = Math.max(-300, Math.min(300, e.movementX || 0));
      const dy = Math.max(-300, Math.min(300, e.movementY || 0));
      lookBy(dx, dy, sens);
    } else if (dragLook.active) {
      lookBy(e.clientX - dragLook.lastX, e.clientY - dragLook.lastY, sens * 1.6);
      dragLook.lastX = e.clientX;
      dragLook.lastY = e.clientY;
    }
  };

  const onMouseDown = (e) => {
    if (performance.now() - lastTouchAt < 900) return; // synthetic mouse event after a tap
    e.preventDefault();
    if (touchMode && !isTouch()) {
      touchMode = false;
      resize();
    }
    if (paused) return;
    if (phase !== 'playing') {
      if (e.button === 0 && (phase === 'hold' || (online && match === 'live'))) begin(); // the starting click never fires
      return;
    }
    if (e.button === 2) {
      mouseRightAds = true;
    } else if (e.button === 0) {
      if (!pointerLocked) {
        requestLock();
        dragLook.active = true;
        dragLook.lastX = e.clientX;
        dragLook.lastY = e.clientY;
      }
      mouseFire = true;
      fireQueued = 0.15;
      fireCurrentWeapon();
    }
  };

  const onMouseUp = (e) => {
    if (e.button === 0) {
      mouseFire = false;
      dragLook.active = false;
    } else if (e.button === 2) {
      mouseRightAds = false;
    }
  };

  const onWheel = (e) => {
    e.preventDefault();
    if (paused || phase !== 'playing' || !e.deltaY || e.timeStamp - lastWheelAt < 180) return;
    lastWheelAt = e.timeStamp;
    switchWeapon(weaponIdx + Math.sign(e.deltaY));
  };

  const onContextMenu = (e) => e.preventDefault();

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'KeyE', 'Space',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);

  const onKeyDown = (e) => {
    const code = e.code;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Portal shortcuts stay with the portal
    if (code === 'KeyP' || (e.shiftKey && (code === 'KeyR' || code === 'KeyF' || code === 'KeyM'))) return;
    if (paused) return;

    if (phase !== 'playing') {
      // A focused button in the menu keeps its own Space and Enter.
      if (document.activeElement instanceof HTMLButtonElement && ui.root.contains(document.activeElement)) return;
      if (code === 'Space' || code === 'Enter' || (code === 'KeyR' && phase === 'over')) {
        e.preventDefault();
        if (!e.repeat) mainAction();
      }
      return;
    }

    if (code === 'KeyR') startReload();
    else if (code === 'KeyQ') switchWeapon(weaponIdx + 1);
    else if (code === 'KeyG') { if (!e.repeat) throwBomb(); }
    else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') switchWeapon(Number(code.slice(5)) - 1);
    else if (GAME_KEYS.has(code)) keys[code] = true;
    else return;
    e.preventDefault();
  };

  const onKeyUp = (e) => {
    delete keys[e.code];
  };

  const onBlur = () => {
    releaseInput();
    setHold();
  };
  const onVisibility = () => {
    if (document.hidden) onBlur();
    dirty = true;
  };

  // -------------------- Input: multi-touch --------------------
  function localPoint(e) {
    const r = glCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function roleAt(p) {
    const L = layout;
    for (const role of ['fire', 'jump', 'aim', 'reload', 'slide']) {
      const c = L[role];
      if (Math.hypot(p.x - c.x, p.y - c.y) <= c.r + 6) return role;
    }
    if (player.bombs > 0 && Math.hypot(p.x - L.bomb.x, p.y - L.bomb.y) <= L.bomb.r + 6) return 'bomb';
    const w = L.weapon;
    if (p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h) return 'weapon';
    if (p.x < W * 0.45 && p.y > H * 0.4) return 'move';
    return 'look';
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    lastTouchAt = performance.now();
    if (!touchMode) {
      touchMode = true;
      resize();
    }
    if (paused) return;
    if (phase !== 'playing') {
      if (phase === 'hold' || (online && match === 'live')) begin();
      return;
    }
    const p = localPoint(e);
    let role = roleAt(p);
    if (role === 'move' && [...touches.values()].some((t) => t.role === 'move')) role = 'look';
    try {
      glCanvas.setPointerCapture(e.pointerId);
    } catch {
      // capture is a convenience only
    }
    let ox = p.x;
    let oy = p.y;
    if (role === 'move') {
      const s = layout.safe;
      const r = layout.stick.r;
      ox = clamp(p.x, s.l + r, W - s.r - r);
      oy = clamp(p.y, r, H - s.b - r);
    }
    touches.set(e.pointerId, { role, x: p.x, y: p.y, ox, oy });
    if (role === 'aim') adsToggle = !adsToggle;
    else if (role === 'reload') startReload();
    else if (role === 'weapon') switchWeapon(weaponIdx + 1);
    else if (role === 'bomb') throwBomb();
    else if (role === 'fire') {
      fireQueued = 0.15;
      fireCurrentWeapon();
    }
  };

  const onPointerMove = (e) => {
    const t = touches.get(e.pointerId);
    if (!t || paused || phase !== 'playing') return;
    const p = localPoint(e);
    if (t.role === 'move') {
      const r = layout.stick.r;
      let dx = (p.x - t.ox) / r;
      let dy = (p.y - t.oy) / r;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      stickX = Math.abs(len) < 0.14 ? 0 : dx;
      stickY = Math.abs(len) < 0.14 ? 0 : dy;
    } else if (t.role === 'look' || t.role === 'fire') {
      // The fire button also aims, so one thumb can track while shooting
      const sens = 0.0062 * Math.max(0.35, zoomFactor()) * (aimLock ? 0.6 : 1);
      lookBy(p.x - t.x, p.y - t.y, sens);
    }
    t.x = p.x;
    t.y = p.y;
  };

  const onPointerEnd = (e) => {
    const t = touches.get(e.pointerId);
    if (e.pointerType !== 'mouse') lastTouchAt = performance.now();
    if (!t) return;
    touches.delete(e.pointerId);
    if (t.role === 'move') {
      stickX = 0;
      stickY = 0;
    }
  };

  // -------------------- Lifecycle --------------------
  const onContextLost = (e) => {
    e.preventDefault();
    view.onLost();
    setHold();
  };
  const onContextRestored = () => {
    view.onRestored();
    dirty = true;
  };

  const onViewportResize = () => resize();
  const listeners = [
    [document, 'pointerlockchange', onPointerLockChange],
    [document, 'pointerlockerror', onLockFailed],
    [document, 'visibilitychange', onVisibility],
    [window, 'blur', onBlur],
    [window, 'orientationchange', onViewportResize],
    ...(window.visualViewport ? [[window.visualViewport, 'resize', onViewportResize]] : []),
    [window, 'mousemove', onMouseMove],
    [window, 'mouseup', onMouseUp],
    [window, 'keydown', onKeyDown, true],
    [window, 'keyup', onKeyUp],
    [glCanvas, 'mousedown', onMouseDown],
    [glCanvas, 'wheel', onWheel, { passive: false }],
    [glCanvas, 'contextmenu', onContextMenu],
    [glCanvas, 'pointerdown', onPointerDown],
    [glCanvas, 'pointermove', onPointerMove],
    [glCanvas, 'pointerup', onPointerEnd],
    [glCanvas, 'pointercancel', onPointerEnd],
    [glCanvas, 'lostpointercapture', onPointerEnd],
    [glCanvas, 'webglcontextlost', onContextLost],
    [glCanvas, 'webglcontextrestored', onContextRestored],
  ];
  for (const [target, type, fn, opts] of listeners) target.addEventListener(type, fn, opts);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(wrapper);

  useMap(settings.map === 'mix' ? MAP_IDS[Math.floor(Math.random() * MAP_IDS.length)] : settings.map);
  if (online) {
    // Everybody has their own preferences, the host's count.
    restart();
    connectOnline();
  } else restart();
  resize();
  rafId = requestAnimationFrame(loop);

  return {
    restart: () => {
      if (online) {
        if (net.isHost) hostToLobby();
      } else {
        overAt = 0;
        restart();
        begin();
      }
    },
    setPaused: (v) => {
      paused = Boolean(v);
      releaseInput();
      if (paused) unlockPointer();
      else {
        lastTime = 0;
        graceTimer = 1.2;
      }
      dirty = true;
    },
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      if (online) forgetScores();
      disconnectOnline();
      resizeObserver.disconnect();
      for (const [target, type, fn, opts] of listeners) target.removeEventListener(type, fn, opts);
      unlockPointer();
      releaseInput();
      ui.destroy();
      view?.dispose();
      wrapper.remove();
    },
  };
}
