// Schiffe versenken: rules only. No DOM, no Three.js, runs in Node.
//
// A match is a pure function of (config, starter, log). Every log entry is an action plus the report of the
// side that was shot at, so both players of an online game can keep the same match without ever seeing the
// other fleet: only the defender needs `ships` (evaluate), everybody can apply the finished entry.

export const KINDS = {
  carrier: 'Flugzeugträger',
  battleship: 'Schlachtschiff',
  cruiser: 'Kreuzer',
  submarine: 'U-Boot',
  destroyer: 'Zerstörer',
};

const many = (n, kind, len) => Array.from({ length: n }, () => ({ kind, len }));

export const FLEETS = {
  klassisch: {
    name: 'Klassisch',
    text: '10 Schiffe, 10\u00a0×\u00a010',
    size: 10,
    touch: false,
    ships: [...many(1, 'battleship', 5), ...many(2, 'cruiser', 4), ...many(3, 'destroyer', 3), ...many(4, 'submarine', 2)],
  },
  international: {
    name: 'International',
    text: '5 Schiffe, 10\u00a0×\u00a010',
    size: 10,
    touch: true,
    ships: [...many(1, 'carrier', 5), ...many(1, 'battleship', 4), ...many(1, 'cruiser', 3), ...many(1, 'submarine', 3), ...many(1, 'destroyer', 2)],
  },
  kurz: {
    name: 'Kurz',
    text: '4 Schiffe, 8\u00a0×\u00a08',
    size: 8,
    touch: false,
    ships: [...many(1, 'battleship', 4), ...many(1, 'cruiser', 3), ...many(1, 'submarine', 3), ...many(1, 'destroyer', 2)],
  },
};

export const TIMES = [0, 15, 30, 60];
export const DEFAULT_RULES = Object.freeze({ fleet: 'klassisch', touch: false, again: true, salvo: false, time: 0, special: false });
const TOOLS = { sonar: 2, torpedo: 1, air: 1 };

/** Rules as chosen in the menu, from storage or from the network: always valid afterwards. */
export function cleanRules(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const fleet = Object.hasOwn(FLEETS, r.fleet) ? r.fleet : DEFAULT_RULES.fleet;
  const salvo = Boolean(r.salvo);
  return {
    fleet,
    touch: typeof r.touch === 'boolean' ? r.touch : FLEETS[fleet].touch,
    again: !salvo && (typeof r.again === 'boolean' ? r.again : DEFAULT_RULES.again),
    salvo,
    time: TIMES.includes(r.time) ? r.time : 0,
    special: Boolean(r.special),
  };
}

export function configFromRules(rules) {
  const r = cleanRules(rules);
  const { size, ships } = FLEETS[r.fleet];
  const side = () => ({ fleet: ships.map((s) => ({ ...s })), blocked: [], tools: r.special ? { ...TOOLS } : null });
  return { size, touch: r.touch, again: r.again, salvo: r.salvo, time: r.time, fog: null, limit: 0, sides: [side(), side()] };
}

/* ---- Cells and ships. A ship is { kind, len, x, y, d }: d 0 = to the right, 1 = downwards. ---- */

export const cellName = (size, c) => String.fromCharCode(65 + (c % size)) + (Math.floor(c / size) + 1);

export function shipCells(size, s) {
  return Array.from({ length: s.len }, (_, i) => (s.y + (s.d ? i : 0)) * size + s.x + (s.d ? 0 : i));
}

export function neighbours(size, c) {
  const x = c % size;
  const y = (c - x) / size;
  const list = [];
  for (let j = Math.max(0, y - 1); j <= Math.min(size - 1, y + 1); j++) {
    for (let i = Math.max(0, x - 1); i <= Math.min(size - 1, x + 1); i++) if (i !== x || j !== y) list.push(j * size + i);
  }
  return list;
}

export const inside = (size, s) => s.x >= 0 && s.y >= 0 && s.x + (s.d ? 1 : s.len) <= size && s.y + (s.d ? s.len : 1) <= size;

/** Why ship `index` may not lie where it is: 'outside' | 'island' | 'overlap' | 'close' | null. */
export function placementError(cfg, side, ships, index) {
  const s = ships[index];
  if (!inside(cfg.size, s)) return 'outside';
  const cells = shipCells(cfg.size, s);
  if (cells.some((c) => cfg.sides[side].blocked.includes(c))) return 'island';
  let close = false;
  for (let i = 0; i < ships.length; i++) {
    const o = ships[i];
    if (i === index || !o) continue;
    const gapX = Math.max(o.x - (s.x + (s.d ? 1 : s.len)), s.x - (o.x + (o.d ? 1 : o.len)));
    const gapY = Math.max(o.y - (s.y + (s.d ? s.len : 1)), s.y - (o.y + (o.d ? o.len : 1)));
    if (gapX < 0 && gapY < 0) return 'overlap';
    if (!cfg.touch && gapX <= 0 && gapY <= 0) close = true;
  }
  return close ? 'close' : null;
}

/** A complete, legal line-up in fleet order? (Also used on fleets revealed by the other player.) */
export function validFleet(cfg, side, ships) {
  const { fleet } = cfg.sides[side];
  return Array.isArray(ships) && ships.length === fleet.length
    && ships.every((s, i) => s && s.kind === fleet[i].kind && s.len === fleet[i].len
      && [s.x, s.y].every(Number.isInteger) && (s.d === 0 || s.d === 1))
    && ships.every((_, i) => !placementError(cfg, side, ships, i));
}

export function randomFleet(cfg, side, rng = Math.random) {
  const { fleet } = cfg.sides[side];
  const order = fleet.map((_, i) => i).sort((a, b) => fleet[b].len - fleet[a].len);
  for (let attempt = 0; attempt < 5000; attempt++) {
    const ships = new Array(fleet.length).fill(null);
    const ok = order.every((i) => {
      const spots = [];
      for (let d = 0; d < 2; d++) {
        for (let y = 0; y < cfg.size; y++) {
          for (let x = 0; x < cfg.size; x++) {
            ships[i] = { ...fleet[i], x, y, d };
            if (!placementError(cfg, side, ships, i)) spots.push(ships[i]);
          }
        }
      }
      ships[i] = spots.length ? spots[Math.floor(rng() * spots.length)] : null;
      return spots.length > 0;
    });
    if (ok) return ships;
  }
  throw new Error('fleet does not fit');
}

/* ---- Match ---- */

export const UNKNOWN = 0;
export const MISS = 1;
export const HIT = 2;
export const SUNK = 3;
export const EMPTY = 4; // known to be water without a shot: next to a sunk ship, or a silent sonar

/** What everybody knows about the water of one side, plus that side's own record as an attacker. */
function createSide(cfg, i) {
  return {
    view: new Uint8Array(cfg.size * cfg.size),
    sunk: [],
    scans: [],
    afloat: cfg.sides[i].fleet.length,
    tools: { sonar: 0, torpedo: 0, air: 0, ...cfg.sides[i].tools },
    shots: 0,
    hits: 0,
    turns: 0,
    streak: 0,
    best: 0,
  };
}

export function createMatch(cfg, starter = 0, log = []) {
  const match = { cfg, starter, turn: starter, round: 0, scanned: false, over: null, log: [], sides: [createSide(cfg, 0), createSide(cfg, 1)] };
  for (const entry of log) if (!applyEntry(match, entry)) break;
  return match;
}

/** Cells of a drifting fog bank in this round (both waters alike). */
export function fogCells(cfg, round) {
  if (!cfg.fog) return [];
  const { width, wave = 1 } = cfg.fog;
  const period = cfg.size + 2;
  const shift = Math.floor(round / 2);
  const cells = [];
  for (let c = 0; c < cfg.size * cfg.size; c++) {
    const x = c % cfg.size;
    const y = Math.floor(c / cfg.size);
    const bend = Math.round(Math.sin(y * 0.9 + shift * 0.35) * wave);
    if ((((x + bend - shift - 3) % period) + period) % period < width) cells.push(c);
  }
  return cells;
}

/** Cells of the other water that `by` may aim at now. */
export function targets(match, by) {
  const { cfg } = match;
  const { view } = match.sides[1 - by];
  const { blocked } = cfg.sides[1 - by];
  const open = [];
  for (let c = 0; c < view.length; c++) if (view[c] === UNKNOWN && !blocked.includes(c)) open.push(c);
  const fog = fogCells(cfg, match.round);
  const clear = fog.length ? open.filter((c) => !fog.includes(c)) : open;
  return clear.length ? clear : open;
}

export function shotsPerTurn(match, by) {
  return match.cfg.salvo ? Math.max(1, Math.min(match.sides[by].afloat, targets(match, by).length)) : 1;
}

/** Cells of an air strike (cross) or a sonar sweep (3 × 3) around `c`. */
export function areaCells(size, c, type) {
  const x = c % size;
  const y = Math.floor(c / size);
  return [c, ...neighbours(size, c)].filter((n) => type === 'sonar' || n % size === x || Math.floor(n / size) === y).sort((a, b) => a - b);
}

/** Full lane of a torpedo: rows run from the left edge, columns from the bottom edge. */
export function laneCells(size, line, i) {
  return Array.from({ length: size }, (_, k) => (line === 'r' ? i * size + k : (size - 1 - k) * size + i));
}

/** null if the action is allowed now, otherwise a short reason. */
export function actionError(match, a) {
  if (match.over) return 'over';
  if (!a || a.by !== match.turn) return 'turn';
  const { cfg } = match;
  const n = cfg.size * cfg.size;
  const cell = (c) => Number.isInteger(c) && c >= 0 && c < n;
  const { view } = match.sides[1 - a.by];
  const tools = match.sides[a.by].tools;
  if (a.t === 'pass') return null;
  if (a.t === 'shot') {
    if (!Array.isArray(a.c) || a.c.length !== shotsPerTurn(match, a.by) || new Set(a.c).size !== a.c.length) return 'count';
    const open = targets(match, a.by);
    return a.c.every((c) => cell(c) && open.includes(c)) ? null : 'cell';
  }
  if (!['sonar', 'air', 'torpedo'].includes(a.t)) return 'type';
  if (!(tools[a.t] > 0)) return 'empty';
  if (a.t === 'sonar') {
    if (match.scanned) return 'scanned';
    return cell(a.c) && areaCells(cfg.size, a.c, 'sonar').some((c) => view[c] === UNKNOWN) ? null : 'cell';
  }
  if (a.t === 'air') return cell(a.c) && areaCells(cfg.size, a.c, 'air').some((c) => view[c] === UNKNOWN && !cfg.sides[1 - a.by].blocked.includes(c)) ? null : 'cell';
  if (!['r', 'c'].includes(a.line) || !Number.isInteger(a.i) || a.i < 0 || a.i >= cfg.size) return 'cell';
  return laneCells(cfg.size, a.line, a.i).some((c) => view[c] === UNKNOWN) ? null : 'cell';
}

/**
 * The defender's answer to a legal action: the finished log entry.
 *   r   shot, air, torpedo: [[cell, MISS | HIT | SUNK, sunk ship?], …]; sonar: number of ship cells in the area
 */
export function evaluate(match, action, ships) {
  const { cfg } = match;
  const side = 1 - action.by;
  const { view } = match.sides[side];
  const entry = { by: action.by, t: action.t };
  if (action.c !== undefined) entry.c = action.c;
  if (action.t === 'torpedo') Object.assign(entry, { line: action.line, i: action.i });
  if (action.t === 'pass') return entry;
  const cellsOf = ships.map((s) => shipCells(cfg.size, s));
  if (action.t === 'sonar') {
    const area = areaCells(cfg.size, action.c, 'sonar');
    entry.r = cellsOf.flat().filter((c) => area.includes(c)).length;
    return entry;
  }
  const struck = new Set();
  for (let c = 0; c < view.length; c++) if (view[c] === HIT || view[c] === SUNK) struck.add(c);
  const { blocked } = cfg.sides[side];
  const fire = (c) => {
    const i = cellsOf.findIndex((cells) => cells.includes(c));
    if (i < 0) return [c, MISS];
    struck.add(c);
    return cellsOf[i].every((x) => struck.has(x)) ? [c, SUNK, { i, ...ships[i] }] : [c, HIT];
  };
  if (action.t === 'torpedo') {
    entry.r = [];
    for (const c of laneCells(cfg.size, action.line, action.i)) {
      if (blocked.includes(c)) break;
      if (view[c] !== UNKNOWN) continue; // runs on through cells that are already known
      const result = fire(c);
      entry.r.push(result);
      if (result[1] !== MISS) break;
    }
  } else {
    const cells = action.t === 'shot' ? action.c : areaCells(cfg.size, action.c, 'air').filter((c) => view[c] === UNKNOWN && !blocked.includes(c));
    entry.r = cells.map(fire);
  }
  return entry;
}

/** Adds a finished entry to the match. Returns false (match unchanged) if it cannot be right. */
export function applyEntry(match, entry) {
  if (actionError(match, entry)) return false;
  const { cfg } = match;
  const me = match.sides[entry.by];
  const foe = match.sides[1 - entry.by];
  let again = false;
  if (entry.t === 'sonar') {
    if (!Number.isInteger(entry.r) || entry.r < 0 || entry.r > 9) return false;
    const cells = areaCells(cfg.size, entry.c, 'sonar');
    foe.scans.push({ c: entry.c, n: entry.r });
    if (entry.r === 0) for (const c of cells) if (foe.view[c] === UNKNOWN) foe.view[c] = EMPTY;
    me.tools.sonar -= 1;
    match.scanned = true;
    match.log.push(entry);
    return true;
  }
  if (entry.t !== 'pass') {
    const { fleet } = cfg.sides[1 - entry.by];
    const good = Array.isArray(entry.r) && entry.r.every(([c, k, s]) => foe.view[c] === UNKNOWN
      && (k === MISS || k === HIT || (k === SUNK && s && fleet[s.i]?.len === s.len && fleet[s.i].kind === s.kind
        && inside(cfg.size, s) && !foe.sunk.some((o) => o.i === s.i))));
    if (!good) return false;
    let hits = 0;
    for (const [c, k, s] of entry.r) {
      foe.view[c] = k === MISS ? MISS : HIT;
      if (k !== MISS) hits += 1;
      if (k !== SUNK) continue;
      const cells = shipCells(cfg.size, s);
      for (const x of cells) foe.view[x] = SUNK;
      foe.sunk.push({ ...s });
      foe.afloat -= 1;
      if (!cfg.touch) for (const x of cells) for (const n of neighbours(cfg.size, x)) if (foe.view[n] === UNKNOWN) foe.view[n] = EMPTY;
    }
    // A strike on five cells or a torpedo lane counts as one shot, so special weapons do not spoil the accuracy.
    me.shots += entry.t === 'shot' ? entry.r.length : 1;
    me.hits += entry.t === 'shot' ? hits : Math.min(1, hits);
    me.streak = hits ? me.streak + hits : 0;
    me.best = Math.max(me.best, me.streak);
    if (entry.t !== 'shot') me.tools[entry.t] -= 1;
    again = cfg.again && hits > 0;
  }
  match.log.push(entry);
  if (foe.afloat === 0) {
    match.over = { winner: entry.by, reason: 'sunk' };
    me.turns += 1;
  } else if (!again) {
    me.turns += 1;
    match.turn = 1 - entry.by;
    match.round += 1;
    match.scanned = false;
    if (cfg.limit && entry.by === 0 && me.turns >= cfg.limit) match.over = { winner: 1, reason: 'limit' };
  }
  return true;
}

/** Points against the computer: hits while playing, accuracy and surviving ships after a win. */
export function scoreOf(match, side, factor) {
  const me = match.sides[side];
  const total = match.cfg.sides[1 - side].fleet.reduce((n, s) => n + s.len, 0);
  const struck = match.sides[1 - side].view.reduce((n, v) => n + (v === HIT || v === SUNK ? 1 : 0), 0);
  let points = (struck / total) * 200;
  if (match.over?.winner === side) {
    points += 200 + 500 * (me.hits / Math.max(1, me.shots)) + 200 * (me.afloat / match.cfg.sides[side].fleet.length);
  }
  return Math.round((points * factor) / 5) * 5;
}

/* ---- Commitment for online games: sha256(salt | line-up). Own implementation, crypto.subtle needs HTTPS. ---- */

const K = [];
const H0 = [];
for (let n = 2; K.length < 64; n++) {
  let prime = true;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) prime = false;
  if (!prime) continue;
  const frac = (x) => ((x - Math.floor(x)) * 0x100000000) | 0;
  if (H0.length < 8) H0.push(frac(Math.sqrt(n)));
  K.push(frac(Math.cbrt(n)));
}

export function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const blocks = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  blocks.set(bytes);
  blocks[bytes.length] = 0x80;
  const data = new DataView(blocks.buffer);
  data.setUint32(blocks.length - 4, bytes.length * 8);
  const h = [...H0];
  const w = new Int32Array(64);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let at = 0; at < blocks.length; at += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = data.getInt32(at + i * 4);
      else {
        const a = w[i - 15];
        const b = w[i - 2];
        w[i] = (w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
      }
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, k].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

export function newSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function commitment(ships, salt) {
  return sha256(`${salt}|${ships.map((s) => `${s.kind},${s.len},${s.x},${s.y},${s.d}`).join(';')}`);
}

/** After the game: does the revealed line-up fit the promise and every report given with it? */
export function verifyReveal(match, side, hash, reveal) {
  if (!reveal || typeof reveal.salt !== 'string' || !validFleet(match.cfg, side, reveal.ships)) return false;
  if (commitment(reveal.ships, reveal.salt) !== hash) return false;
  const replay = createMatch(match.cfg, match.starter);
  const key = (e) => JSON.stringify([e.t, e.r, (e.r?.map ? e.r : []).map(([, , s]) => s && [s.i, s.kind, s.len, s.x, s.y, s.d])],
    (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? undefined : v));
  for (const entry of match.log) {
    if (entry.by !== side && key(evaluate(replay, entry, reveal.ships)) !== key(entry)) return false;
    if (!applyEntry(replay, entry)) return false;
  }
  return true;
}
