// Falling-block game: 7-bag, SRS wall kicks, ghost, hold, DAS/ARR, lock delay, T-spins and an online versus mode.
import {
  createHiDPICanvas,
  pointerToCanvas,
  drawBevelBlock,
  drawOverlayCard,
  isPortrait,
  isTouch,
} from './engine.js';

const COLS = 10;
const VISIBLE_ROWS = 20;
const HIDDEN_ROWS = 3;
const ROWS = VISIBLE_ROWS + HIDDEN_ROWS; // 23 total rows; rows 3..22 are visible

const PIECES = {
  I: {
    color: '#e8705f',
    states: [
      [[0,1],[1,1],[2,1],[3,1]],
      [[2,0],[2,1],[2,2],[2,3]],
      [[0,2],[1,2],[2,2],[3,2]],
      [[1,0],[1,1],[1,2],[1,3]],
    ],
  },
  O: {
    color: '#8272e6',
    states: [
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
    ],
  },
  T: {
    color: '#2fb8a6',
    states: [
      [[1,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,1],[1,2]],
      [[1,0],[0,1],[1,1],[1,2]],
    ],
  },
  S: {
    color: '#e6a532',
    states: [
      [[1,0],[2,0],[0,1],[1,1]],
      [[1,0],[1,1],[2,1],[2,2]],
      [[1,1],[2,1],[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]],
    ],
  },
  Z: {
    color: '#4a86e0',
    states: [
      [[0,0],[1,0],[1,1],[2,1]],
      [[2,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[1,2],[2,2]],
      [[1,0],[0,1],[1,1],[0,2]],
    ],
  },
  J: {
    color: '#4cbb77',
    states: [
      [[0,0],[0,1],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[1,2]],
      [[0,1],[1,1],[2,1],[2,2]],
      [[1,0],[1,1],[0,2],[1,2]],
    ],
  },
  L: {
    color: '#d9679a',
    states: [
      [[2,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[1,2],[2,2]],
      [[0,1],[1,1],[2,1],[0,2]],
      [[0,0],[1,0],[1,1],[1,2]],
    ],
  },
};

// SRS wall kick tables (converted to screen +y downwards)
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

const DAS_SEC = 0.135;
const ARR_SEC = 0.028;
// Slower repeat for thumbs on the on-screen arrows, so a long tap does not overshoot.
const TOUCH_DAS_SEC = 0.19;
const TOUCH_ARR_SEC = 0.055;
const LOCK_DELAY_SEC = 0.5;
const MAX_LOCK_RESETS = 15;
const SPAWN_X = 3;
const RESTART_GUARD_SEC = 0.6;
const FLASH_SEC = 0.24;
const COLLAPSE_DELAY_SEC = 0.08;
const COLLAPSE_SEC = 0.14;

const UI_FONT = 'system-ui, -apple-system, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// Exponential gravity: seconds per row across levels 1..20
function gravityIntervalForLevel(lvl) {
  const clamped = Math.max(1, Math.min(20, lvl));
  if (clamped >= 20) return 0.008;
  return Math.max(0.012, Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1) * 0.85);
}

// ---- Online versus ----------------------------------------------------------
// Every player simulates their own board. The host owns the match: seed, countdown,
// eliminations, winner and where garbage goes. Attack totals and garbage are numbered,
// so messages lost during a short disconnect are made up afterwards.

const VS = { SYNC: 'tv.sync', STATE: 'tv.state', SNAP: 'tv.snap', GARBAGE: 'tv.garbage' };
const VS_MAX = 6;
const VS_COUNT_SEC = 3;
const VS_GATHER_SEC = 6; // longest wait for everyone to load before the countdown
const VS_AWAY_SEC = 10; // disconnected this long: out
const VS_SILENT_SEC = 15; // no board update this long: out
const VS_LEVEL_SEC = 30; // gravity rises with time, so a match always ends
const VS_REFRESH_SEC = 2; // host repeats state and unconfirmed garbage in case something was dropped
const VS_MAX_GARBAGE_PER_LOCK = 8;
const GARBAGE_COLOR = '#566072';
const CELL_CODES = 'IOTSZJLG';
const CELL_COLORS = [...BAG_KEYS.map((k) => PIECES[k].color), GARBAGE_COLOR];
const COMBO_ATTACK = [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5];

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const encodeGrid = (grid) => grid.map((row) => row.map((v) => (v ? CELL_CODES[CELL_COLORS.indexOf(v)] || 'G' : '.')).join('')).join('');

function decodeGrid(text) {
  if (typeof text !== 'string' || text.length !== ROWS * COLS || !/^[IOTSZJLG.]*$/.test(text)) return null;
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => CELL_COLORS[CELL_CODES.indexOf(text[r * COLS + c])] || null));
}

const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const validGarbage = (n, hole) => Number.isInteger(n) && n > 0 && n <= 40 && Number.isInteger(hole) && hole >= 0 && hole < COLS;

/**
 * Match bookkeeping on top of `net`. hooks: onMatch(restoreSnapshot|null) a new match began,
 * onPhase() match state changed, onGarbage(entry), snapshot() of the local board.
 */
function createVersus(net, hooks) {
  let match = null; // { m, seed, phase: 'gather'|'count'|'playing'|'done', players, winner }
  const boards = new Map(); // id -> { grid, lines }
  const recs = new Map(); // host only: per-player bookkeeping
  const connected = new Map();
  let phaseTime = 0;
  let syncWait = 0;
  let sinceSend = 0;
  let dirty = false;
  let refreshWait = 0;
  for (const p of net.players()) connected.set(p.id, p.connected);

  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const player = (id) => match?.players.find((p) => p.id === id);
  const me = () => player(net.selfId);

  // A state addressed to one player always carries `you`: their last known board, or null.
  function publish(toId) {
    net.send(VS.STATE, toId ? { ...match, you: recs.get(toId)?.snap ?? null } : match, toId);
  }

  const freshRecord = () => ({ atk: 0, seq: 0, log: [], turn: 0, silent: 0, away: 0, ready: false, snap: null });

  function roster() {
    return net.players().filter((p) => p.connected).slice(0, VS_MAX)
      .map((p) => ({ id: p.id, name: String(p.name).slice(0, 16), alive: true, place: 0 }));
  }

  function newMatch() {
    if (!net.isHost) return;
    const [m, seed] = crypto.getRandomValues(new Uint32Array(2));
    match = { m, seed, phase: 'gather', winner: null, players: roster() };
    phaseTime = 0;
    boards.clear();
    recs.clear();
    for (const p of match.players) recs.set(p.id, freshRecord());
    publish();
    hooks.onMatch(null);
  }

  function setPhase(phase) {
    match.phase = phase;
    phaseTime = 0;
    publish();
    hooks.onPhase();
  }

  function eliminate(id) {
    const p = player(id);
    if (!p?.alive || match.phase === 'done') return;
    p.alive = false;
    const left = match.players.filter((q) => q.alive);
    p.place = left.length + 1;
    if (left.length <= 1) {
      match.winner = left[0]?.id ?? id;
      (left[0] ?? p).place = 1;
      setPhase('done');
    } else {
      publish();
      hooks.onPhase();
    }
  }

  function deliver(toId, entry) {
    if (toId === net.selfId) hooks.onGarbage(entry);
    else net.send(VS.GARBAGE, entry, toId);
  }

  function sendGarbage(fromId, n) {
    const rivals = match.players.filter((p) => p.alive && p.id !== fromId);
    const rec = recs.get(fromId);
    if (!rivals.length) return;
    const target = rivals[rec.turn++ % rivals.length].id;
    const other = recs.get(target);
    const entry = { m: match.m, seq: ++other.seq, n, hole: Math.floor(Math.random() * COLS), from: fromId };
    other.log.push(entry);
    deliver(target, entry);
  }

  function hostReport(id, snap) {
    const rec = recs.get(id);
    if (!rec || snap.m !== match.m) return;
    rec.silent = 0;
    rec.ready = true;
    rec.snap = snap;
    const total = whole(snap.atk, 100000);
    if (total > rec.atk) {
      const n = Math.min(30, total - rec.atk);
      rec.atk = total;
      if (match.phase === 'playing' && player(id)?.alive) sendGarbage(id, n);
    }
    if (snap.dead && (match.phase === 'playing' || match.phase === 'count')) eliminate(id);
  }

  function resend(id) {
    const rec = recs.get(id);
    if (!rec) return;
    const seen = whole(rec.snap?.gseq, 1e9);
    for (const entry of rec.log) if (entry.seq > seen) net.send(VS.GARBAGE, entry, id);
  }

  function report() {
    if (!match || !me()) return;
    const snap = { ...hooks.snapshot(), m: match.m };
    sinceSend = 0;
    dirty = false;
    net.send(VS.SNAP, snap);
    if (net.isHost) hostReport(net.selfId, snap);
  }

  const offs = [
    net.on(VS.SYNC, (data, from) => {
      if (!net.isHost || !match) return;
      const rec = recs.get(from);
      if (data?.m === match.m && !data.fresh) {
        if (rec) rec.ready = true;
        return;
      }
      publish(from);
      for (const [id, board] of boards) net.send(VS.SNAP, { m: match.m, relay: id, ...board }, from);
    }),
    net.on(VS.STATE, (data, from) => {
      if (net.isHost || from !== hostId() || !data || !Array.isArray(data.players)) return;
      const { you, ...state } = data;
      // After a reload, wait for the addressed answer so the old board is not thrown away.
      if (!match && state.phase !== 'gather' && !('you' in data)) return;
      state.players = state.players.slice(0, VS_MAX).map((p) => ({
        id: String(p?.id), name: String(p?.name).slice(0, 16), alive: Boolean(p?.alive), place: whole(p?.place, VS_MAX),
      }));
      const isNew = match?.m !== state.m;
      match = state;
      if (isNew) {
        boards.clear();
        hooks.onMatch(you && you.m === state.m ? you : null);
        net.send(VS.SYNC, { m: state.m }); // loaded and ready
      } else {
        hooks.onPhase();
      }
    }),
    net.on(VS.SNAP, (data, from) => {
      if (!match || data?.m !== match.m) return;
      // The host may pass on the last board of another player to someone who just (re)joined.
      const id = data.relay && from === hostId() ? data.relay : from;
      if (!player(id) || id === net.selfId) return;
      if (decodeGrid(data.grid)) boards.set(id, { grid: data.grid, lines: whole(data.lines, 99999) });
      if (net.isHost) hostReport(from, data);
    }),
    net.on(VS.GARBAGE, (data, from) => {
      if (from === hostId() && match && data?.m === match.m) hooks.onGarbage(data);
    }),
    net.onPlayers((list) => {
      for (const p of list) {
        const was = connected.get(p.id);
        connected.set(p.id, p.connected);
        // Someone is back: give them the current state and whatever garbage they missed.
        if (net.isHost && match && p.connected && was === false) {
          publish(p.id);
          resend(p.id);
        }
      }
    }),
  ];

  function step(dt) {
    if (!match) {
      syncWait -= dt;
      if (!net.isHost && syncWait <= 0) {
        syncWait = 1;
        net.send(VS.SYNC, { fresh: true });
      }
      return;
    }
    sinceSend += dt;
    if (me() && ((dirty && sinceSend > 0.15) || sinceSend > 1.5)) report();
    if (!net.isHost) return;

    phaseTime += dt;
    refreshWait += dt;
    if (refreshWait >= VS_REFRESH_SEC) {
      refreshWait = 0;
      publish();
      for (const p of match.players) if (p.id !== net.selfId) resend(p.id);
    }
    if (match.phase === 'gather') {
      // Keep the line-up current until the countdown starts.
      const next = roster();
      if (next.map((p) => p.id).join() !== match.players.map((p) => p.id).join()) {
        match.players = next;
        for (const p of next) if (!recs.has(p.id)) recs.set(p.id, freshRecord());
        publish();
        hooks.onPhase();
      }
      const ready = next.every((p) => p.id === net.selfId || recs.get(p.id).ready);
      if (next.length >= 2 && (ready || phaseTime > VS_GATHER_SEC)) setPhase('count');
    } else if (match.phase === 'count') {
      if (phaseTime >= VS_COUNT_SEC) setPhase('playing');
    } else if (match.phase === 'playing') {
      const present = new Map(net.players().map((p) => [p.id, p.connected]));
      for (const p of match.players) {
        if (!p.alive || p.id === net.selfId) continue;
        const rec = recs.get(p.id);
        rec.silent += dt;
        rec.away = present.get(p.id) ? 0 : rec.away + dt;
        if (!present.has(p.id) || rec.away > VS_AWAY_SEC || rec.silent > VS_SILENT_SEC) eliminate(p.id);
      }
    }
  }

  return {
    get match() {
      return match;
    },
    boards,
    me,
    newMatch,
    report,
    step,
    changed() {
      dirty = true;
    },
    destroy() {
      for (const off of offs) off();
    },
  };
}

function buildLandscapeLayout() {
  return {
    portrait: false,
    cell: 25,
    wellX: 215,
    wellY: 30,
    hold: { x: 30, y: 30, w: 162, h: 122 },
    pads: [
      { id: 'ccw', x: 486, y: 398, w: 52, h: 38 },
      { id: 'cw', x: 544, y: 398, w: 52, h: 38 },
      { id: 'hold', x: 602, y: 398, w: 54, h: 38 },
      { id: 'left', x: 486, y: 442, w: 52, h: 38 },
      { id: 'down', x: 544, y: 442, w: 52, h: 38 },
      { id: 'right', x: 602, y: 442, w: 54, h: 38 },
      { id: 'drop', x: 486, y: 488, w: 170, h: 40 },
    ],
  };
}

// Phone: well in the middle, hold/stats left, preview right, two rows of thumb keys below.
// `strip` reserves room above the well for the opponents' boards.
function buildPortraitLayout(W, H, strip = 0) {
  const bh = H >= 620 ? 56 : 50;
  const gap = 6;
  const padTop = H - (bh * 2 + gap) - 6;
  const cell = Math.floor(Math.min((padTop - strip - 14) / VISIBLE_ROWS, 25));
  const wellW = cell * COLS;
  const wellX = Math.round((W - wellW) / 2);
  const wellY = strip + Math.round((padTop - strip - cell * VISIBLE_ROWS) / 2);
  const side = wellX - 9;
  const quarter = (W - gap * 5) / 4;
  const half = (W - gap * 3) / 2;
  const row2 = padTop + bh + gap;
  return {
    portrait: true,
    cell,
    wellX,
    wellY,
    side,
    hold: { x: 3, y: wellY - 4, w: side, h: 72 },
    pads: [
      { id: 'left', x: gap, y: padTop, w: quarter, h: bh },
      { id: 'right', x: gap * 2 + quarter, y: padTop, w: quarter, h: bh },
      { id: 'ccw', x: gap * 3 + quarter * 2, y: padTop, w: quarter, h: bh },
      { id: 'cw', x: gap * 4 + quarter * 3, y: padTop, w: quarter, h: bh },
      { id: 'down', x: gap, y: row2, w: half, h: bh },
      { id: 'drop', x: gap * 2 + half, y: row2, w: half, h: bh },
    ],
  };
}

export function mountStapelwerk(container, { onScore = () => {}, getBest = () => 0, sound, net }) {
  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let L = null;
  const touch = isTouch();

  let grid = [];
  let queue = [];
  let active = null;
  let pieceSerial = 0;
  let holdType = null;
  let holdUsed = false;

  let score = 0;
  let lines = 0;
  let level = 1;
  let combo = -1;
  let b2b = false;

  let phase = 'ready'; // 'ready' | 'playing' | 'over'; online also 'wait' | 'count'
  let overTime = 0;
  let clock = 0;
  let gravAcc = 0;

  // Held inputs, keyed by source (physical key or pointer) so one release never cancels another.
  const held = { left: new Set(), right: new Set(), down: new Set() };
  let horizDir = 0; // -1, 0, 1
  let horizTouch = false;
  let dasTimer = 0;
  let arrTimer = 0;
  let shiftSolo = false;
  const padPointers = new Map(); // pointerId -> pad id
  let gesture = null;

  let paused = false;
  let destroyed = false;

  // Juice effects
  let beamFlashes = [];
  let particles = [];
  let callout = null; // { text, sub, color, life }
  let clearFx = null; // { rows, shift, t }
  let shakeY = 0;
  let hoverPad = null;

  let rafId = 0;
  let lastTime = 0;

  // Online versus (all unused offline)
  let vs = null;
  let random = Math.random;
  let drawn = 0; // pieces taken from the shared sequence
  let pending = []; // incoming garbage: { n, hole }
  let garbageSeq = 0;
  let attackTotal = 0;
  let dead = false;
  let countdown = 0;
  let matchTime = 0;
  let resultTime = 0;
  let resultShown = false;
  let ticker = null;
  let tickTimer = 0;
  let tickUrl = '';

  function takePiece() {
    drawn++;
    return queue.shift();
  }

  function refillBag() {
    while (queue.length < 7) {
      const bag = [...BAG_KEYS];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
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

  function isGrounded() {
    return collides(active.type, active.rot, active.x, active.y + 1);
  }

  function endGame() {
    phase = 'over';
    overTime = 0;
    releaseAll();
    sound.gameover();
    if (vs) {
      dead = true;
      vs.report();
    }
  }

  function spawnPiece(fromType = null) {
    refillBag();
    const type = fromType || takePiece();
    refillBag();
    pieceSerial++;
    // Spawn fully inside the visible well; move up only if the stack is in the way, else block out.
    const top = type === 'I' ? HIDDEN_ROWS - 1 : HIDDEN_ROWS;
    const spawnY = [top, top - 1, top - 2].find((row) => !collides(type, 0, SPAWN_X, row));
    const y = spawnY ?? top;
    active = {
      type,
      rot: 0,
      x: SPAWN_X,
      y,
      lowestY: y,
      lockTimer: 0,
      lockResets: 0,
      touched: false,
      lastWasRot: false,
      lastKickIdx: 0,
    };
    gravAcc = 0;
    if (spawnY === undefined) endGame();
  }

  function getGhostY() {
    if (!active) return 0;
    let gy = active.y;
    while (!collides(active.type, active.rot, active.x, gy + 1)) gy++;
    return gy;
  }

  // Extended placement: a move or turn after touchdown restarts the lock delay, 15 times at most.
  function registerMove() {
    if (!active.touched) return;
    active.lockResets++;
    if (active.lockResets <= MAX_LOCK_RESETS) active.lockTimer = 0;
  }

  function registerNewDepth() {
    if (active.y <= active.lowestY) return false;
    active.lowestY = active.y;
    active.lockResets = 0;
    active.lockTimer = 0;
    active.touched = false;
    return true;
  }

  const canAct = () => active && !paused && phase === 'playing';

  function moveHoriz(dx) {
    if (!canAct()) return false;
    if (collides(active.type, active.rot, active.x + dx, active.y)) return false;
    active.x += dx;
    active.lastWasRot = false;
    registerMove();
    sound.tone(520, 0.022, 'triangle', 0.035, 460);
    return true;
  }

  function rotate(dir) {
    if (!canAct()) return false;
    const oldRot = active.rot;
    const newRot = (oldRot + dir + 4) % 4;
    if (active.type === 'O') {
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
        if (!registerNewDepth()) registerMove();
        sound.click();
        return true;
      }
    }
    return false;
  }

  function triggerHold() {
    if (!canAct() || holdUsed) return;
    const curr = active.type;
    holdUsed = true;
    sound.card();
    const prev = holdType;
    holdType = curr;
    spawnPiece(prev);
    vs?.changed();
  }

  function detectTSpin() {
    if (!active || active.type !== 'T' || !active.lastWasRot) return { tspin: false, mini: false };
    const cx = active.x + 1;
    const cy = active.y + 1;
    const corners = [
      [cx - 1, cy - 1], // TL (0)
      [cx + 1, cy - 1], // TR (1)
      [cx + 1, cy + 1], // BR (2)
      [cx - 1, cy + 1], // BL (3)
    ];
    const filled = corners.map(([x, y]) => x < 0 || x >= COLS || y >= ROWS || (y >= 0 && Boolean(grid[y][x])));
    if (filled.filter(Boolean).length < 3) return { tspin: false, mini: false };

    // Front 2 corners for rotation states 0(up), 1(right), 2(down), 3(left)
    const frontPairs = [[0, 1], [1, 2], [2, 3], [3, 0]];
    const [fA, fB] = frontPairs[active.rot];
    const isFull = (filled[fA] && filled[fB]) || active.lastKickIdx === 4;
    return { tspin: isFull, mini: !isFull };
  }

  function spawnRowParticles(rowIdx) {
    const { cell, wellX, wellY } = L;
    const py = wellY + (rowIdx - HIDDEN_ROWS) * cell + cell / 2;
    if (py < wellY) return;
    for (let c = 0; c < COLS; c++) {
      const col = grid[rowIdx][c] || '#56c2f0';
      const px = wellX + c * cell + cell / 2;
      for (let k = 0; k < 2; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 50 + Math.random() * 130;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 3 + Math.random() * 3,
          color: col,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
        });
      }
    }
  }

  function addScore(pts) {
    if (pts <= 0) return;
    score += pts;
    onScore(score);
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
      if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) grid[cy][cx] = color;
    }
    clearFx = null;

    if (allAboveTop) {
      endGame();
      return;
    }

    const clearedRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (grid[r].every(Boolean)) clearedRows.push(r);
    }

    const n = clearedRows.length;
    const scoreLevel = level; // points use the level the lines were cleared on
    let pts = 0;
    let label = '';
    const subs = [];
    let difficult = false;
    let attack = 0;
    let sent = '';

    if (n > 0) {
      for (const r of clearedRows) spawnRowParticles(r);

      // How far each surviving row drops, for the collapse animation.
      const shift = Array(ROWS).fill(0);
      for (let old = 0; old < ROWS; old++) {
        if (clearedRows.includes(old)) continue;
        const drop = clearedRows.filter((r) => r > old).length;
        if (old + drop < ROWS) shift[old + drop] = drop;
      }
      clearFx = { rows: clearedRows, shift, t: 0 };

      for (const r of clearedRows) {
        grid.splice(r, 1);
        grid.unshift(Array(COLS).fill(null));
      }

      combo++;
      lines += n;
      level = levelFor();
      attack = (tspin ? [0, 2, 4, 6] : mini ? [0, 0, 1] : [0, 0, 1, 2, 4])[n] || 0;

      if (tspin) {
        pts = ([400, 800, 1200, 1600][n] || 1600) * scoreLevel;
        label = ['', 'T-DREHER EINFACH', 'T-DREHER DOPPEL', 'T-DREHER DREIFACH'][n];
        difficult = true;
      } else if (mini) {
        pts = ([100, 200, 400][n] || 400) * scoreLevel;
        label = n === 2 ? 'KLEINER T-DREHER DOPPEL' : 'KLEINER T-DREHER';
        difficult = true;
      } else {
        pts = ([0, 100, 300, 500, 800][n] || 800) * scoreLevel;
        label = ['', 'REIHE', 'DOPPEL', 'DREIFACH', 'VIERFACH'][n];
        difficult = n === 4;
      }

      const wasB2b = difficult && b2b;
      attack += COMBO_ATTACK[Math.min(combo, COMBO_ATTACK.length - 1)];
      if (wasB2b) {
        attack += 1;
        pts = Math.round(pts * 1.5);
        subs.push('BACK-TO-BACK');
      }
      b2b = difficult;

      if (combo > 0) {
        pts += 50 * combo * scoreLevel;
        subs.push(`SERIE ×${combo}`);
      }

      if (grid.every((row) => row.every((v) => !v))) {
        pts += (wasB2b && n === 4 ? 3200 : [0, 800, 1200, 1800, 2000][n] || 2000) * scoreLevel;
        label = 'ALLES GERÄUMT';
        attack += 6;
        sound.powerup();
      } else {
        sound.clearLine(Math.max(1, combo + n));
      }
      if (level > scoreLevel) {
        subs.push(`STUFE ${level}`);
        sound.powerup();
      }
    } else {
      combo = -1;
      if (tspin) {
        pts = 400 * scoreLevel;
        label = 'T-DREHER';
        sound.score();
      } else if (mini) {
        pts = 100 * scoreLevel;
        label = 'KLEINER T-DREHER';
        sound.score();
      } else {
        sound.place();
      }
    }

    addScore(pts);
    if (vs) {
      // Own attack first cancels what is incoming; the rest goes to a rival.
      while (attack > 0 && pending.length) {
        const used = Math.min(attack, pending[0].n);
        attack -= used;
        pending[0].n -= used;
        if (!pending[0].n) pending.shift();
      }
      if (attack > 0) {
        attackTotal += attack;
        sent = `${attack} ${attack === 1 ? 'REIHE' : 'REIHEN'} GESENDET`;
      }
    }
    if (label) {
      callout = {
        text: label,
        sub: [`+${pts.toLocaleString('de-DE')}`, ...subs].join(' · '),
        color: difficult ? '#c084fc' : '#56c2f0',
        sent,
        life: 1.35,
      };
    }

    holdUsed = false;
    if (vs && n === 0 && !raiseGarbage()) {
      endGame();
      return;
    }
    spawnPiece();
    if (vs && phase !== 'over') {
      if (n > 0) vs.report();
      else vs.changed();
    }
  }

  // Pushes waiting garbage rows in from below. False if the stack left the field.
  function raiseGarbage() {
    let room = VS_MAX_GARBAGE_PER_LOCK;
    let fits = true;
    while (room > 0 && pending.length) {
      const next = pending[0];
      const rows = Math.min(room, next.n);
      for (let i = 0; i < rows; i++) {
        if (grid.shift().some(Boolean)) fits = false;
        grid.push(Array.from({ length: COLS }, (_, c) => (c === next.hole ? null : GARBAGE_COLOR)));
      }
      room -= rows;
      next.n -= rows;
      if (!next.n) pending.shift();
    }
    if (room < VS_MAX_GARBAGE_PER_LOCK) {
      clearFx = null;
      shakeY = 4;
    }
    return fits;
  }

  function levelFor() {
    const byLines = Math.floor(lines / 10) + 1;
    const byTime = vs ? Math.floor(matchTime / VS_LEVEL_SEC) + 1 : 1;
    return Math.min(20, Math.max(byLines, byTime));
  }

  function hardDrop() {
    if (!canAct()) return;
    const { cell, wellX, wellY } = L;
    const gy = getGhostY();
    const dist = Math.max(0, gy - active.y);

    const cells = PIECES[active.type].states[active.rot];
    const xs = cells.map(([x]) => active.x + x);
    const minC = Math.min(...xs);
    const maxC = Math.max(...xs);
    const minR = Math.min(...cells.map(([, y]) => active.y + y));
    const maxR = Math.max(...cells.map(([, y]) => gy + y));
    const beamTop = Math.max(wellY, wellY + (minR - HIDDEN_ROWS) * cell);
    const beamBot = Math.min(wellY + VISIBLE_ROWS * cell, wellY + (maxR - HIDDEN_ROWS + 1) * cell);
    if (beamBot > beamTop) {
      beamFlashes.push({
        x: wellX + minC * cell,
        topY: beamTop,
        botY: beamBot,
        w: (maxC - minC + 1) * cell,
        color: PIECES[active.type].color,
        life: 0.18,
      });
    }

    active.y = gy;
    if (dist > 0) {
      active.lastWasRot = false; // falling is a move, so no T-spin credit
      addScore(dist * 2);
    }
    shakeY = 2.5;
    lockActivePiece();
  }

  function stepDown(isSoft) {
    if (!active || isGrounded()) return false;
    active.y++;
    active.lastWasRot = false;
    registerNewDepth();
    if (isSoft) addScore(1);
    return true;
  }

  // ---- Held inputs -------------------------------------------------------

  function press(dir, source, fromTouch = false) {
    if (held[dir].has(source)) return;
    held[dir].add(source);
    if (dir === 'down') {
      if (canAct()) {
        gravAcc = 0;
        stepDown(true);
      }
      return;
    }
    horizDir = dir === 'left' ? -1 : 1;
    horizTouch = fromTouch;
    dasTimer = 0;
    arrTimer = 0;
    moveHoriz(horizDir);
  }

  function release(source) {
    held.left.delete(source);
    held.right.delete(source);
    held.down.delete(source);
    const still = (horizDir === -1 && held.left.size) || (horizDir === 1 && held.right.size);
    if (!still) {
      const next = held.left.size ? -1 : held.right.size ? 1 : 0;
      if (next !== horizDir) {
        horizDir = next;
        dasTimer = 0;
        arrTimer = 0;
      }
    }
  }

  function releaseAll() {
    held.left.clear();
    held.right.clear();
    held.down.clear();
    horizDir = 0;
    dasTimer = 0;
    arrTimer = 0;
    shiftSolo = false;
    padPointers.clear();
    gesture = null;
  }

  function start() {
    if (phase !== 'ready') return;
    phase = 'playing';
    gravAcc = 0;
    sound.click();
  }

  function setupCanvas() {
    const portrait = isPortrait(container);
    const nextW = portrait ? 360 : net ? 880 : 680;
    const nextH = portrait
      ? Math.max(560, Math.min(780, Math.round((360 * container.clientHeight) / Math.max(1, container.clientWidth))))
      : 560;
    const oppCell = nextH >= 700 ? 4 : 3;
    const strip = net && portrait ? oppCell * VISIBLE_ROWS + 22 : 0;
    const layout = portrait ? { ...buildPortraitLayout(nextW, nextH, strip), oppCell } : buildLandscapeLayout();
    if (canvas && nextW === W && nextH === H) {
      L = layout;
      return;
    }
    removeCanvas();
    W = nextW;
    H = nextH;
    L = layout;
    ({ canvas, ctx } = createHiDPICanvas(container, W, H));
    canvas.style.touchAction = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitTouchCallout = 'none';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
  }

  function removeCanvas() {
    if (!canvas) return;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.remove();
    canvas = null;
  }

  function restart() {
    if (vs) {
      vs.newMatch(); // only does something for the host
      return;
    }
    resetBoard();
    phase = 'ready';
    spawnPiece();
  }

  function resetBoard() {
    setupCanvas();
    releaseAll();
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
    beamFlashes = [];
    particles = [];
    callout = null;
    clearFx = null;
    shakeY = 0;
    paused = false;
    active = null;
    drawn = 0;
    pending = [];
    garbageSeq = 0;
    attackTotal = 0;
    dead = false;
    countdown = 0;
    matchTime = 0;
    resultTime = 0;
    resultShown = false;
    onScore(0);
  }

  // ---- Versus hooks --------------------------------------------------------

  function onMatch(saved) {
    resetBoard();
    random = seededRandom(vs.match.seed);
    refillBag();
    if (!vs.me()) {
      phase = 'over'; // spectator until the next match
      onPhase();
      return;
    }
    phase = 'wait';
    const savedGrid = saved && decodeGrid(saved.grid);
    if (savedGrid) {
      // Reload in mid-match: put the board back and fast-forward the piece sequence.
      grid = savedGrid;
      const skip = whole(saved.n, 100000);
      for (let i = 0; i < skip; i++) {
        refillBag();
        takePiece();
      }
      holdType = BAG_KEYS.includes(saved.hold) ? saved.hold : null;
      score = whole(saved.score, 1e9);
      lines = whole(saved.lines, 99999);
      attackTotal = whole(saved.atk, 100000);
      garbageSeq = whole(saved.gseq, 1e9);
      pending = (Array.isArray(saved.pend) ? saved.pend : [])
        .filter((e) => Array.isArray(e) && validGarbage(e[0], e[1]))
        .map(([n, hole]) => ({ n, hole }));
      level = levelFor();
      onScore(score);
      if (saved.dead) {
        dead = true;
        phase = 'over';
      }
    }
    if (phase !== 'over') spawnPiece();
    onPhase();
  }

  // Brings the local board in line with the match the host announced.
  function onPhase() {
    const match = vs.match;
    const self = vs.me();
    if (self && !self.alive && phase !== 'over') {
      phase = 'over';
      dead = true;
      releaseAll();
      sound.gameover();
    }
    if (self?.alive && match.phase === 'count' && phase === 'wait') {
      phase = 'count';
      countdown = VS_COUNT_SEC;
      sound.tone(440, 0.09, 'sine', 0.07);
    }
    if (self?.alive && match.phase === 'playing' && (phase === 'wait' || phase === 'count')) phase = 'playing';
    if (match.phase === 'done' && !resultShown) {
      resultShown = true;
      resultTime = 0;
      phase = 'over';
      releaseAll();
      if (match.winner === net.selfId) sound.powerup();
    }
  }

  function onGarbage(entry) {
    // Strictly in order: after a gap the host sends the missing ones again.
    if (!validGarbage(entry.n, entry.hole) || entry.seq !== garbageSeq + 1 || dead) return;
    garbageSeq = entry.seq;
    pending.push({ n: entry.n, hole: entry.hole });
    sound.hit();
  }

  function snapshot() {
    return {
      grid: encodeGrid(grid),
      n: drawn - (active ? 1 : 0),
      hold: holdType,
      score,
      lines,
      atk: attackTotal,
      gseq: garbageSeq,
      pend: pending.map((e) => [e.n, e.hole]),
      dead,
    };
  }

  function canRematch() {
    return net.isHost && vs.match?.phase === 'done' && resultTime >= 1;
  }

  // ---- Drawing -----------------------------------------------------------

  function panel(x, y, w, h, r = 12) {
    drawBevelBlock(ctx, x, y, w, h, '#141923', r, 3);
  }

  function inset(x, y, w, h, r = 8) {
    ctx.fillStyle = '#0d1118';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawMiniPiece(type, boxX, boxY, boxW, boxH, s, dimmed = false) {
    if (!type) return;
    const cells = PIECES[type].states[0];
    const xs = cells.map((c) => c[0]);
    const ys = cells.map((c) => c[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const pw = (Math.max(...xs) - minX + 1) * s;
    const ph = (Math.max(...ys) - minY + 1) * s;
    const ox = boxX + (boxW - pw) / 2 - minX * s;
    const oy = boxY + (boxH - ph) / 2 - minY * s;
    const col = dimmed ? '#475569' : PIECES[type].color;
    for (const [cx, cy] of cells) {
      drawBevelBlock(ctx, ox + cx * s + 0.5, oy + cy * s + 0.5, s - 1.5, s - 1.5, col, s > 14 ? 4 : 2, s > 14 ? 2 : 1);
    }
  }

  // Text that shrinks instead of leaving its column.
  function fitText(text, x, y, maxW, size, color, weight = 700) {
    ctx.fillStyle = color;
    let px = size;
    ctx.font = `${weight} ${px}px ${MONO_FONT}`;
    while (px > 9 && ctx.measureText(text).width > maxW) {
      px -= 0.5;
      ctx.font = `${weight} ${px}px ${MONO_FONT}`;
    }
    ctx.fillText(text, x, y);
  }

  function drawSideLandscape() {
    const { hold } = L;
    panel(hold.x, hold.y, hold.w, hold.h);
    inset(hold.x + 10, hold.y + 30, hold.w - 20, hold.h - 40);
    ctx.textAlign = 'left';
    fitText(touch ? 'HALTEN' : 'HALTEN [C]', hold.x + 12, hold.y + 21, hold.w - 24, 11, '#8b95a7');
    drawMiniPiece(holdType, hold.x + 10, hold.y + 30, hold.w - 20, hold.h - 40, 20, holdUsed);

    const stats = { x: 30, y: 168, w: 162, h: 362 };
    panel(stats.x, stats.y, stats.w, stats.h);
    const item = (label, value, yOff, accent) => {
      fitText(label, stats.x + 14, stats.y + yOff, stats.w - 28, 11, '#7b869a');
      fitText(value, stats.x + 14, stats.y + yOff + 24, stats.w - 28, 21, accent);
    };
    item('PUNKTE', score.toLocaleString('de-DE'), 26, '#f8fafc');
    item('STUFE', String(level), 86, '#fbbf24');
    drawLevelBar(stats.x + 14, stats.y + 120, stats.w - 28);
    item('LINIEN', String(lines), 150, '#e2e8f0');
    item('SERIE', combo > 0 ? `×${combo}` : '—', 210, combo > 0 ? '#56c2f0' : '#4b5563');
    if (b2b) {
      ctx.textAlign = 'center';
      fitText('B2B AKTIV ×1,5', stats.x + stats.w / 2, stats.y + 272, stats.w - 24, 11, '#d8b4fe');
      ctx.textAlign = 'left';
    }

    const next = { x: 486, y: 30, w: 170, h: 350 };
    panel(next.x, next.y, next.w, next.h);
    fitText('NÄCHSTE', next.x + 14, next.y + 22, next.w - 28, 11, '#8b95a7');
    for (let i = 0; i < 3; i++) {
      const slotY = next.y + 32 + i * 102;
      inset(next.x + 12, slotY, next.w - 24, 92);
      drawMiniPiece(queue[i], next.x + 12, slotY, next.w - 24, 92, 20);
    }
  }

  function drawSidePortrait() {
    const { hold, side, wellY, cell } = L;
    const mid = hold.x + side / 2;
    ctx.textAlign = 'center';

    panel(hold.x, hold.y, hold.w, hold.h, 8);
    fitText('HALTEN', mid, hold.y + 16, side - 4, 12, '#8b95a7');
    inset(hold.x + 4, hold.y + 23, hold.w - 8, hold.h - 27, 6);
    drawMiniPiece(holdType, hold.x + 4, hold.y + 23, hold.w - 8, hold.h - 27, 11, holdUsed);

    let y = hold.y + hold.h + 26;
    const item = (label, value, accent) => {
      fitText(label, mid, y, side - 2, 12, '#7b869a');
      fitText(value, mid, y + 18, side - 2, 15, accent);
      y += 46;
    };
    item('PUNKTE', score.toLocaleString('de-DE'), '#f8fafc');
    item('STUFE', String(level), '#fbbf24');
    drawLevelBar(hold.x + 8, y - 20, side - 16);
    y += 4;
    item('LINIEN', String(lines), '#e2e8f0');
    if (combo > 0) item('SERIE', `×${combo}`, '#56c2f0');
    if (b2b) fitText('B2B', mid, y, side - 2, 13, '#d8b4fe');

    const nx = L.wellX + cell * COLS + 6;
    const nw = W - nx - 3;
    const nmid = nx + nw / 2;
    panel(nx, wellY - 4, nw, 190, 8);
    fitText('NÄCHSTE', nmid, wellY + 12, nw - 2, 12, '#8b95a7');
    for (let i = 0; i < 3; i++) {
      const slotY = wellY + 20 + i * 54;
      inset(nx + 4, slotY, nw - 8, 50, 6);
      drawMiniPiece(queue[i], nx + 4, slotY, nw - 8, 50, i === 0 ? 11.5 : 10);
    }
    if (vs) {
      const players = vs.match?.players ?? [];
      fitText('ÜBRIG', nmid, wellY + 214, nw - 2, 12, '#7b869a');
      fitText(`${players.filter((p) => p.alive).length}/${players.length}`, nmid, wellY + 232, nw - 2, 15, '#56c2f0');
    } else {
    }
    ctx.textAlign = 'left';
  }

  function drawLevelBar(x, y, w) {
    const prog = level >= 20 ? 1 : (lines % 10) / 10;
    ctx.fillStyle = '#0c1017';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 5, 2.5);
    ctx.fill();
    if (prog <= 0) return;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(x, y, w * prog, 5, 2.5);
    ctx.fill();
  }

  function drawWell() {
    const { cell, wellX, wellY, portrait } = L;
    const wellW = COLS * cell;
    const wellH = VISIBLE_ROWS * cell;
    const rim = portrait ? 4 : 10;
    drawBevelBlock(ctx, wellX - rim, wellY - rim, wellW + rim * 2, wellH + rim * 2, '#1a2130', portrait ? 7 : 12, portrait ? 2 : 5);
    ctx.fillStyle = '#090c12';
    ctx.fillRect(wellX, wellY, wellW, wellH);

    // Quiet warning when the stack reaches the top 5 rows
    const danger = phase === 'playing' && grid.slice(HIDDEN_ROWS, HIDDEN_ROWS + 5).some((row) => row.some(Boolean));
    if (danger) {
      ctx.fillStyle = `rgba(244, 63, 94, ${0.07 + 0.04 * Math.sin(clock * 6)})`;
      ctx.fillRect(wellX, wellY, wellW, cell * 5);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.038)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(wellX + c * cell + 0.5, wellY);
      ctx.lineTo(wellX + c * cell + 0.5, wellY + wellH);
    }
    for (let r = 1; r < VISIBLE_ROWS; r++) {
      ctx.moveTo(wellX, wellY + r * cell + 0.5);
      ctx.lineTo(wellX + wellW, wellY + r * cell + 0.5);
    }
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(wellX, wellY - rim, wellW, wellH + rim);
    ctx.clip();

    for (const b of beamFlashes) {
      const bg = ctx.createLinearGradient(0, b.topY, 0, b.botY);
      bg.addColorStop(0, 'rgba(255,255,255,0)');
      bg.addColorStop(1, b.color);
      ctx.globalAlpha = Math.max(0, b.life / 0.18) * 0.3;
      ctx.fillStyle = bg;
      ctx.fillRect(b.x, b.topY, b.w, b.botY - b.topY);
      ctx.globalAlpha = 1;
    }

    // Locked blocks (rows above a cleared line slide down)
    const fall = clearFx ? 1 - Math.min(1, Math.max(0, (clearFx.t - COLLAPSE_DELAY_SEC) / COLLAPSE_SEC)) ** 2 : 0;
    for (let r = HIDDEN_ROWS - 1; r < ROWS; r++) {
      const offset = clearFx ? clearFx.shift[r] * cell * fall : 0;
      for (let c = 0; c < COLS; c++) {
        const col = grid[r][c];
        if (!col) continue;
        const px = wellX + c * cell;
        const py = wellY + (r - HIDDEN_ROWS) * cell - offset;
        drawBevelBlock(ctx, px + 1, py + 1, cell - 2, cell - 2, col, 4, 2.5);
      }
    }

    if (clearFx && clearFx.t < FLASH_SEC) {
      const k = clearFx.t / FLASH_SEC;
      const w = wellW * (1 - k * k);
      ctx.fillStyle = `rgba(236, 244, 255, ${0.92 * (1 - k)})`;
      for (const r of clearFx.rows) {
        ctx.fillRect(wellX + (wellW - w) / 2, wellY + (r - HIDDEN_ROWS) * cell + 1, w, cell - 2);
      }
    }

    // Ghost + active piece
    if (active && phase !== 'over') {
      const cells = PIECES[active.type].states[active.rot];
      const pCol = PIECES[active.type].color;
      const gy = getGhostY();
      if (gy > active.y) {
        ctx.fillStyle = pCol;
        ctx.strokeStyle = pCol;
        ctx.lineWidth = 1.6;
        for (const [cx, cy] of cells) {
          ctx.beginPath();
          ctx.roundRect(wellX + (active.x + cx) * cell + 2, wellY + (gy + cy - HIDDEN_ROWS) * cell + 2, cell - 4, cell - 4, 4);
          ctx.globalAlpha = 0.2;
          ctx.fill();
          ctx.globalAlpha = 0.72;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      ctx.globalAlpha = 1 - 0.25 * Math.min(1, active.lockTimer / LOCK_DELAY_SEC);
      for (const [cx, cy] of cells) {
        const px = wellX + (active.x + cx) * cell;
        const py = wellY + (active.y + cy - HIDDEN_ROWS) * cell;
        drawBevelBlock(ctx, px + 1, py + 1, cell - 2, cell - 2, pCol, 4, 2.5);
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawPadIcon(id, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = ctx.strokeStyle = id === 'drop' ? '#07131a' : '#e2e8f0';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const s = L.portrait ? 1.25 : 1;
    ctx.scale(s, s);
    ctx.beginPath();
    if (id === 'left' || id === 'right') {
      if (id === 'right') ctx.scale(-1, 1);
      ctx.moveTo(-7, 0);
      ctx.lineTo(5, -8);
      ctx.lineTo(5, 8);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'down') {
      ctx.moveTo(-8, -3);
      ctx.lineTo(0, 5);
      ctx.lineTo(8, -3);
      ctx.stroke();
    } else if (id === 'drop') {
      ctx.moveTo(0, -9);
      ctx.lineTo(0, 3);
      ctx.moveTo(-6, -3);
      ctx.lineTo(0, 3);
      ctx.lineTo(6, -3);
      ctx.moveTo(-8, 9);
      ctx.lineTo(8, 9);
      ctx.stroke();
    } else if (id === 'cw' || id === 'ccw') {
      if (id === 'ccw') ctx.scale(-1, 1);
      ctx.arc(0, 0, 8, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(-1, -12.5);
      ctx.lineTo(-1, -3.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPads() {
    const down = new Set(padPointers.values());
    for (const btn of L.pads) {
      const lit = down.has(btn.id) || hoverPad === btn.id;
      const col = btn.id === 'drop' ? (lit ? '#6bcbf3' : '#56c2f0') : lit ? '#262a33' : '#20232a';
      const dy = down.has(btn.id) ? 2 : 0;
      drawBevelBlock(ctx, btn.x, btn.y + dy, btn.w, btn.h, col, 9, 3 - dy);
      const cx = btn.x + btn.w / 2;
      const cy = btn.y + btn.h / 2 + dy;
      if (btn.id === 'hold') {
        ctx.textAlign = 'center';
        fitText('HALTEN', cx, cy + 4, btn.w - 6, 11, '#e2e8f0');
        ctx.textAlign = 'left';
      } else {
        drawPadIcon(btn.id, cx, cy);
      }
    }
  }

  function drawReady() {
    const { cell, wellX, wellY, portrait } = L;
    const cx = wellX + (COLS * cell) / 2;
    const cy = wellY + VISIBLE_ROWS * cell * 0.5;
    const hints = touch
      ? ['Seitlich ziehen: schieben', 'Tippen: drehen', 'Schnell nach unten: fallen', 'Nach oben wischen: halten']
      : ['← → schieben · ↑ drehen', 'Leertaste: fallen lassen', 'C: halten'];
    const boxW = COLS * cell - 16;
    const boxH = 58 + hints.length * 21;
    ctx.fillStyle = 'rgba(23, 25, 30, 0.96)';
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef0f5';
    ctx.font = `600 ${portrait ? 18 : 17}px ${UI_FONT}`;
    ctx.fillText(touch ? 'Tippen zum Start' : 'Taste oder Klick: Start', cx, cy - boxH / 2 + 32, boxW - 14);
    ctx.fillStyle = '#a1a6b3';
    ctx.font = `400 13px ${UI_FONT}`;
    hints.forEach((h, i) => ctx.fillText(h, cx, cy - boxH / 2 + 60 + i * 21, boxW - 14));
    ctx.textAlign = 'left';
  }

  const shortName = (name) => (name.length > 12 ? `${name.slice(0, 11)}…` : name);

  function drawRival(p, x, y, size) {
    const w = COLS * size;
    const h = VISIBLE_ROWS * size;
    const online = net.players().find((q) => q.id === p.id)?.connected;
    ctx.textAlign = 'center';
    ctx.fillStyle = p.alive ? '#c6cad4' : '#6b7385';
    ctx.font = `600 12px ${UI_FONT}`;
    ctx.fillText(p.name, x + w / 2, y + 11, Math.max(w, L.portrait ? 68 : 90));
    const top = y + 16;
    ctx.fillStyle = '#090c12';
    ctx.fillRect(x, top, w, h);
    const text = vs.boards.get(p.id)?.grid;
    if (text) {
      ctx.globalAlpha = p.alive ? 1 : 0.3;
      for (let i = HIDDEN_ROWS * COLS; i < text.length; i++) {
        if (text[i] === '.') continue;
        const r = Math.floor(i / COLS) - HIDDEN_ROWS;
        ctx.fillStyle = CELL_COLORS[CELL_CODES.indexOf(text[i])];
        ctx.fillRect(x + (i % COLS) * size, top + r * size, size - 0.6, size - 0.6);
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = vs.match.winner === p.id ? '#fbbf24' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, top - 0.5, w + 1, h + 1);
    const note = !p.alive || vs.match.winner === p.id ? (p.place ? `${p.place}.` : '') : online ? '' : '···';
    if (note) {
      ctx.fillStyle = '#eef0f5';
      ctx.font = `700 ${Math.max(13, size * 3)}px ${MONO_FONT}`;
      ctx.fillText(note, x + w / 2, top + h / 2);
    }
    ctx.textAlign = 'left';
  }

  function drawRivals() {
    const rivals = (vs.match?.players ?? []).filter((p) => p.id !== net.selfId);
    const count = rivals.length;
    if (!count) return;
    if (L.portrait) {
      const size = L.oppCell;
      const slot = Math.min(72, W / count);
      const start = (W - slot * count) / 2;
      rivals.forEach((p, i) => drawRival(p, start + slot * i + (slot - COLS * size) / 2, 2, size));
      return;
    }
    // Landscape: an extra column, one large board or a grid of small ones.
    const size = count === 1 ? 17 : count === 2 ? 11 : count <= 4 ? 8 : 7;
    const cols = count <= 2 ? 1 : 2;
    const rows = Math.ceil(count / cols);
    const slotW = 196 / cols;
    const slotH = VISIBLE_ROWS * size + 28;
    const top = Math.max(8, (H - rows * slotH) / 2);
    rivals.forEach((p, i) => drawRival(p, 676 + (i % cols) * slotW + (slotW - COLS * size) / 2, top + Math.floor(i / cols) * slotH, size));
  }

  // Red gauge beside the well: garbage rows about to arrive.
  function drawIncoming() {
    const { cell, wellX, wellY, portrait } = L;
    const rows = Math.min(VISIBLE_ROWS, pending.reduce((sum, e) => sum + e.n, 0));
    if (!rows) return;
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(wellX - (portrait ? 4 : 8), wellY + (VISIBLE_ROWS - rows) * cell, portrait ? 3 : 5, rows * cell - 1);
  }

  function banner(title, sub) {
    const { cell, wellX, wellY } = L;
    const cx = wellX + (COLS * cell) / 2;
    const cy = wellY + VISIBLE_ROWS * cell * 0.4;
    const w = COLS * cell - 16;
    ctx.fillStyle = 'rgba(20, 25, 35, 0.95)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - 42, w, sub ? 84 : 66, 11);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef0f5';
    ctx.font = `600 17px ${UI_FONT}`;
    ctx.fillText(title, cx, sub ? cy - 10 : cy - 3, w - 12);
    if (sub) {
      ctx.fillStyle = '#9aa3b4';
      ctx.font = `400 13px ${UI_FONT}`;
      ctx.fillText(sub, cx, cy + 20, w - 12);
    }
    ctx.textAlign = 'left';
  }

  function drawVersusState() {
    const match = vs.match;
    const self = match && vs.me();
    if (!match) {
      banner('Verbinde …');
    } else if (match.phase === 'done') {
      if (resultTime < 0.5) return;
      const winner = match.players.find((p) => p.id === match.winner);
      drawOverlayCard(ctx, W, H, {
        title: match.winner === net.selfId ? 'Gewonnen' : `${shortName(winner?.name ?? 'Niemand')} gewinnt`,
        subtitle: self ? `Platz ${self.place || 1} von ${match.players.length} · ${score.toLocaleString('de-DE')} Punkte` : 'Du hast zugeschaut',
        hint: resultTime < 1 ? ' ' : net.isHost ? (touch ? 'Tippen für Revanche' : 'Leertaste oder Klick: Revanche') : 'Der Host startet die Revanche',
        accent: '#56c2f0',
      });
    } else if (!self) {
      banner('Du schaust zu', 'Ab der nächsten Runde dabei');
    } else if (phase === 'over') {
      banner('Ausgeschieden', `Platz ${self.place || '–'} von ${match.players.length}`);
    } else if (phase === 'wait') {
      banner(match.players.length < 2 ? 'Warte auf Mitspieler' : 'Gleich geht es los', 'Räume Reihen, um Gegner zu füllen');
    } else if (phase === 'count') {
      banner(String(Math.max(1, Math.ceil(countdown))), 'Gleiche Teile für alle');
    }
  }

  function draw() {
    const { cell, wellX, wellY } = L;
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (shakeY > 0.1) ctx.translate(0, shakeY);
    if (L.portrait) drawSidePortrait();
    else drawSideLandscape();
    drawWell();
    if (vs) {
      drawRivals();
      drawIncoming();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    if (callout) {
      const cx = wellX + (COLS * cell) / 2;
      const y = wellY + VISIBLE_ROWS * cell * 0.28 - (1.35 - callout.life) * 20;
      ctx.save();
      ctx.globalAlpha = Math.min(1, callout.life * 1.4);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(9, 12, 18, 0.9)';
      ctx.lineWidth = 4;
      ctx.fillStyle = callout.color;
      ctx.font = `800 19px ${UI_FONT}`;
      ctx.strokeText(callout.text, cx, y, COLS * cell - 8);
      ctx.fillText(callout.text, cx, y, COLS * cell - 8);
      ctx.fillStyle = '#fbbf24';
      ctx.font = `700 12.5px ${MONO_FONT}`;
      ctx.strokeText(callout.sub, cx, y + 20, COLS * cell - 8);
      ctx.fillText(callout.sub, cx, y + 20, COLS * cell - 8);
      if (callout.sent) {
        ctx.fillStyle = '#fb7185';
        ctx.strokeText(callout.sent, cx, y + 38, COLS * cell - 8);
        ctx.fillText(callout.sent, cx, y + 38, COLS * cell - 8);
      }
      ctx.restore();
    }

    drawPads();
    ctx.restore(); // end shake

    if (vs) {
      drawVersusState();
      return;
    }
    if (phase === 'ready') drawReady();
    if (phase === 'over' && overTime > 0.35) {
      drawOverlayCard(ctx, W, H, {
        title: 'Runde vorbei',
        subtitle: `${score.toLocaleString('de-DE')} Punkte · Stufe ${level}`,
        hint: overTime < RESTART_GUARD_SEC ? ' ' : touch ? 'Tippen für neue Runde' : 'Leertaste oder Klick: neue Runde',
        accent: '#56c2f0',
      });
    }
  }

  // ---- Simulation --------------------------------------------------------

  function update(dt) {
    if (paused) return;
    clock += dt;
    if (shakeY > 0) shakeY = Math.max(0, shakeY - dt * 30);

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
    if (clearFx) {
      clearFx.t += dt;
      if (clearFx.t > Math.max(FLASH_SEC, COLLAPSE_DELAY_SEC + COLLAPSE_SEC)) clearFx = null;
    }

    if (phase === 'over') overTime += dt;
    if (vs) {
      vs.step(dt);
      if (vs.match?.phase === 'done') resultTime += dt;
      if (phase === 'count') {
        const before = Math.ceil(countdown);
        countdown -= dt;
        if (countdown <= 0) {
          phase = 'playing';
          sound.tone(880, 0.14, 'sine', 0.08);
        } else if (Math.ceil(countdown) < before) {
          sound.tone(440, 0.09, 'sine', 0.07);
        }
      }
      if (phase === 'playing') {
        matchTime += dt;
        level = levelFor();
      }
    }
    if (phase !== 'playing' || !active) return;

    // DAS / ARR horizontal repeat
    if (horizDir !== 0) {
      const das = horizTouch ? TOUCH_DAS_SEC : DAS_SEC;
      const arr = horizTouch ? TOUCH_ARR_SEC : ARR_SEC;
      dasTimer += dt;
      if (dasTimer >= das) {
        arrTimer += dt;
        while (arrTimer >= arr) {
          arrTimer -= arr;
          if (!moveHoriz(horizDir)) {
            arrTimer = 0;
            break;
          }
        }
      }
    }

    // Gravity & soft drop
    const soft = held.down.size > 0;
    const base = gravityIntervalForLevel(level);
    const interval = soft ? Math.min(base, 0.036) : base;
    gravAcc += dt;
    while (gravAcc >= interval) {
      gravAcc -= interval;
      if (!stepDown(soft)) {
        gravAcc = 0;
        break;
      }
    }

    // Lock delay. The timer is not cleared by leaving the ground, so lifting kicks cannot stall forever.
    if (isGrounded()) {
      active.touched = true;
      active.lockTimer += dt;
      if (active.lockTimer >= LOCK_DELAY_SEC || active.lockResets > MAX_LOCK_RESETS) lockActivePiece();
    }
  }

  function loop(now) {
    if (destroyed) return;
    if (vs) {
      advance();
    } else {
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      update(dt);
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  // Online the game must keep running in a background tab, so it follows the clock.
  function advance() {
    if (destroyed) return;
    const now = performance.now();
    let dt = lastTime ? Math.min(0.5, (now - lastTime) / 1000) : 0;
    lastTime = now;
    for (; dt > 0; dt -= 0.05) update(Math.min(0.05, dt));
  }

  function startTicker() {
    try {
      tickUrl = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
      ticker = new Worker(tickUrl);
      ticker.onmessage = advance;
    } catch {
      tickTimer = setInterval(advance, 50);
    }
  }

  // ---- Input -------------------------------------------------------------

  const KEY_ACTIONS = {
    ArrowLeft: 'left', a: 'left',
    ArrowRight: 'right', d: 'right',
    ArrowDown: 'down', s: 'down',
    ArrowUp: 'cw', x: 'cw', w: 'cw',
    z: 'ccw', y: 'ccw', Control: 'ccw',
    c: 'hold',
    ' ': 'drop',
  };

  function onKeyDown(e) {
    if (e.metaKey || e.altKey || (e.ctrlKey && e.key !== 'Control')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    // Shift holds the piece only when tapped alone, so portal shortcuts (Shift+F, Shift+M) do not.
    if (k === 'Shift') {
      if (!e.repeat) shiftSolo = true;
      return;
    }
    shiftSolo = false;
    if (e.shiftKey && (k === 'r' || k === 'f' || k === 'm')) return;

    if (paused) return;
    if (phase === 'over') {
      if (k === ' ' || k === 'Enter') {
        e.preventDefault();
        if (!e.repeat && (vs ? canRematch() : overTime >= RESTART_GUARD_SEC)) restart();
      }
      return;
    }

    const action = KEY_ACTIONS[k];
    if (!action) return;
    e.preventDefault();
    if (phase === 'ready') {
      if (!e.repeat) start();
      return;
    }

    if (action === 'left' || action === 'right' || action === 'down') press(action, `k:${e.code}`);
    else if (!e.repeat) act(action);
  }

  function onKeyUp(e) {
    if (e.key === 'Shift' && shiftSolo) triggerHold();
    shiftSolo = false;
    release(`k:${e.code}`);
  }

  function act(action) {
    if (action === 'cw') rotate(1);
    else if (action === 'ccw') rotate(-1);
    else if (action === 'hold') triggerHold();
    else if (action === 'drop') hardDrop();
  }

  const hitRect = (pt, r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;

  function onPointerDown(e) {
    if (e.button > 0) return;
    e.preventDefault();
    if (paused) return;
    if (phase === 'over') {
      if (vs ? canRematch() : overTime >= RESTART_GUARD_SEC) restart();
      return;
    }
    if (phase === 'ready') {
      start();
      return;
    }
    const pt = pointerToCanvas(e, canvas, W, H);
    canvas.setPointerCapture?.(e.pointerId);

    const pad = L.pads.find((b) => hitRect(pt, b));
    if (pad) {
      padPointers.set(e.pointerId, pad.id);
      if (pad.id === 'left' || pad.id === 'right' || pad.id === 'down') press(pad.id, `p:${e.pointerId}`, true);
      else act(pad.id);
      return;
    }
    if (hitRect(pt, L.hold)) {
      triggerHold();
      return;
    }
    if (!gesture) {
      gesture = {
        id: e.pointerId,
        serial: pieceSerial,
        x0: pt.x,
        y0: pt.y,
        ax: pt.x, // anchor of the last applied step
        ay: pt.y,
        axis: null,
        t0: e.timeStamp,
        trail: [{ x: pt.x, y: pt.y, t: e.timeStamp }],
      };
    }
  }

  // Drag: sideways shifts column by column, downwards soft drops row by row.
  function trackGesture(e) {
    const pt = pointerToCanvas(e, canvas, W, H);
    const g = gesture;
    g.trail.push({ x: pt.x, y: pt.y, t: e.timeStamp });
    // Keep the last sample from before the 100 ms window, so sparse events still give a velocity.
    while (g.trail.length > 2 && e.timeStamp - g.trail[1].t > 100) g.trail.shift();
    if (g.serial !== pieceSerial || paused || phase !== 'playing') return;

    const step = Math.max(L.cell, 22);
    const dx = pt.x - g.ax;
    const dy = pt.y - g.ay;
    if (!g.axis) {
      if (Math.hypot(dx, dy) < 12) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    } else if (g.axis === 'x' && Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      g.axis = 'y';
    } else if (g.axis === 'y' && Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      g.axis = 'x';
    }

    if (g.axis === 'x') {
      const n = Math.trunc(dx / step);
      if (n) {
        for (let i = 0; i < Math.abs(n); i++) moveHoriz(Math.sign(n));
        g.ax += n * step;
        g.ay = pt.y;
      }
    } else {
      const n = Math.trunc(dy / step);
      if (n > 0) {
        for (let i = 0; i < n; i++) stepDown(true);
        g.ay += n * step;
        g.ax = pt.x;
      }
    }
  }

  function onPointerMove(e) {
    if (gesture && e.pointerId === gesture.id) {
      trackGesture(e);
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const pt = pointerToCanvas(e, canvas, W, H);
    hoverPad = L.pads.find((b) => hitRect(pt, b))?.id || null;
    canvas.style.cursor = hoverPad || hitRect(pt, L.hold) ? 'pointer' : 'default';
  }

  function onPointerUp(e) {
    padPointers.delete(e.pointerId);
    release(`p:${e.pointerId}`);
    if (!gesture || e.pointerId !== gesture.id) return;
    trackGesture(e);
    const g = gesture;
    gesture = null;
    if (g.serial !== pieceSerial) return;

    const pt = pointerToCanvas(e, canvas, W, H);
    const first = g.trail[0];
    const fdx = pt.x - first.x;
    const fdy = pt.y - first.y;
    const speed = Math.abs(fdy) / Math.max(16, e.timeStamp - first.t); // px per ms
    const flick = speed > 0.6 && Math.abs(fdy) > 30 && Math.abs(fdy) > Math.abs(fdx) * 1.4;

    if (flick && fdy > 0) hardDrop();
    else if (flick && pt.y - g.y0 < -40) triggerHold();
    else if (!g.axis && e.timeStamp - g.t0 < 400) rotate(1);
  }

  function onPointerCancel(e) {
    padPointers.delete(e.pointerId);
    release(`p:${e.pointerId}`);
    if (gesture && e.pointerId === gesture.id) gesture = null;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onBlur() {
    releaseAll();
  }

  function onVisibility() {
    if (document.hidden) releaseAll();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  if (net) {
    resetBoard();
    phase = 'wait';
    vs = createVersus(net, { onMatch, onPhase, onGarbage, snapshot });
    vs.newMatch();
    startTicker();
  } else {
    restart();
  }
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused(v) {
      if (vs) return; // a match cannot be paused
      paused = Boolean(v);
      releaseAll();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      ticker?.terminate();
      clearInterval(tickTimer);
      if (tickUrl) URL.revokeObjectURL(tickUrl);
      vs?.destroy();
      removeCanvas();
    },
  };
}
