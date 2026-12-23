// Prism Breaker: the whole game without DOM or graphics. Fixed 120 Hz steps, swept circle collision.
// Field: x 0..12 to the right, y 0..H downwards. The view and the sound read `sim.events`.

export const W = 12;
export const COLS = 11;
export const CW = 1.06;
export const RH = 0.62;
export const BW = 0.96;
export const BH = 0.52;
export const DT = 1 / 120;
const X0 = (W - (COLS - 1) * CW) / 2;
const TAU = Math.PI * 2;

export const DIFFS = {
  normal: { name: 'Normal', speed: 1, pad: 2.5, lives: 4, win: 0.15, luck: 1, armor: 0, shards: 0, boss: 1, attack: 1, sink: 0, points: 1 },
  hart: { name: 'Hart', speed: 1.17, pad: 2.15, lives: 3, win: 0.125, luck: 0.85, armor: 0.3, shards: 0.04, boss: 1.35, attack: 0.8, sink: 0, points: 1.5 },
  meister: { name: 'Meister', speed: 1.34, pad: 1.85, lives: 2, win: 0.1, luck: 0.7, armor: 0.6, shards: 0.075, boss: 1.7, attack: 0.64, sink: 0.03, waves: 1, points: 2.2 },
};

// time: seconds, count: charges. risk = helps the score, not the player.
export const POWERS = {
  dreier: { name: 'Dreier', text: 'Jede Kugel teilt sich in drei', w: 14 },
  breit: { name: 'Breit', text: 'Längerer Schläger', w: 10, time: 14 },
  kanone: { name: 'Lichtkanone', text: 'Der Schläger feuert von selbst', w: 11, time: 8 },
  glut: { name: 'Glut', text: 'Die Kugel brennt sich durch', w: 9, time: 6 },
  magnet: { name: 'Magnet', text: 'Fangen, zielen, schießen', w: 8, count: 4 },
  zuender: { name: 'Zünder', text: 'Die nächsten Treffer explodieren', w: 10, count: 6 },
  netz: { name: 'Netz', text: 'Rettet eine Kugel', w: 8, count: 1 },
  riese: { name: 'Riese', text: 'Doppelt so groß, doppelt so hart', w: 9, time: 11 },
  zeitlupe: { name: 'Zeitlupe', text: 'Alles außer dir wird langsam', w: 6, time: 7 },
  herz: { name: 'Leben', text: 'Eine Kugel mehr', w: 2 },
  turbo: { name: 'Turbo', text: 'Viel schneller, dreifache Punkte', w: 7, time: 10, risk: true },
  nadel: { name: 'Nadelöhr', text: 'Halber Schläger, vierfache Punkte', w: 6, time: 10, risk: true },
};

export const UPGRADES = {
  zwilling: { name: 'Zwillingsstart', text: 'Jeder Anstoß mit einer Kugel mehr.', max: 2 },
  lang: { name: 'Langes Holz', text: 'Schläger 15 % länger.', max: 3 },
  gefuehl: { name: 'Feingefühl', text: 'Das Zeitfenster für den Schmetterball ist 40 % größer.', max: 2 },
  splitter: { name: 'Scharfe Splitter', text: 'Zerbrochene Steine schleudern Splitter, die weiter zerstören.', max: 3 },
  blitz: { name: 'Kettenblitz', text: 'Jeder 10. Treffer einer Kombo schlägt in drei Steine ein.', max: 3 },
  schwer: { name: 'Bleikern', text: 'Jeder Treffer zählt doppelt.', max: 1 },
  glueck: { name: 'Glückspilz', text: 'Verstärker fallen deutlich öfter.', max: 2 },
  sparbuch: { name: 'Sparbuch', text: '25 % mehr Punkte.', max: 3 },
  spalter: { name: 'Spalter', text: 'Ein Schmetterball wirft eine zweite Kugel ab.', max: 1 },
  sog: { name: 'Magnetkern', text: 'Die Kugel zieht es ständig leicht zum nächsten Stein.', max: 2 },
  herz: { name: 'Ersatzkugel', text: 'Zwei Leben dazu, sofort.', max: 5 },
  netz: { name: 'Fangnetz', text: 'Jede Stufe beginnt mit einem Netz unter dem Schläger.', max: 2 },
  bomben: { name: 'Bombenbauer', text: 'Jeder achte Stein wird zur Bombe.', max: 2 },
  dauer: { name: 'Langer Atem', text: 'Verstärker halten 50 % länger.', max: 2 },
  kombo: { name: 'Ungebrochen', text: 'Der Schläger halbiert deine Kombo nicht mehr.', max: 1 },
  glutstart: { name: 'Feuerstart', text: 'Jeder Anstoß brennt vier Sekunden lang.', max: 1 },
  glanz: { name: 'Klarer Blick', text: 'Der Zielschuss lädt sich doppelt so schnell.', max: 1 },
  rueckenwind: { name: 'Rückenwind', text: 'Kugel 15 % schneller, 45 % mehr Punkte.', max: 2, risk: true },
  glaskanone: { name: 'Glaskanone', text: 'Schläger 20 % kürzer, Schmetterbälle durchschlagen vier Steine mehr.', max: 1, risk: true },
  letzte: { name: 'Alles oder nichts', text: 'Du verlierst ein Leben. Alle Punkte doppelt.', max: 1, risk: true },
};

const SOLID = new Set(['#', '/', '\\']);
const HP = { '*': 1, P: 1, J: 2, T: 1, t: 1, U: 3, S: 1, N: 1, R: 1, $: 1, K: 2, '@': 3 };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** First contact of a moving circle with a turned box: { t, nx, ny, pen } or null. t = 0 when they overlap. */
function sweepBox(px, py, vx, vy, r, b, tMax) {
  const c = b.ca;
  const s = b.sa;
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  const hw = b.w / 2;
  const hh = b.h / 2;
  const reach = Math.hypot(vx, vy) * tMax + r;
  if (Math.abs(lx) > hw + reach || Math.abs(ly) > hh + reach) return null;
  const ux = vx * c + vy * s;
  const uy = -vx * s + vy * c;
  const qx = clamp(lx, -hw, hw);
  const qy = clamp(ly, -hh, hh);
  let nx = lx - qx;
  let ny = ly - qy;
  let t = 0;
  let pen = 0;
  const d2 = nx * nx + ny * ny;
  if (d2 < r * r) {
    const d = Math.sqrt(d2);
    if (d > 1e-6) {
      nx /= d;
      ny /= d;
      pen = r - d;
    } else {
      const ox = hw - Math.abs(lx);
      const oy = hh - Math.abs(ly);
      if (ox < oy) { nx = lx < 0 ? -1 : 1; ny = 0; pen = ox + r; } else { nx = 0; ny = ly < 0 ? -1 : 1; pen = oy + r; }
    }
  } else {
    // Ray against the box grown by r, then against the corner circles.
    const ex = hw + r;
    const ey = hh + r;
    let t0 = -Infinity;
    let t1 = Infinity;
    let axis = 0;
    if (Math.abs(ux) < 1e-9) { if (Math.abs(lx) > ex) return null; } else {
      const a = (-Math.sign(ux) * ex - lx) / ux;
      const z = (Math.sign(ux) * ex - lx) / ux;
      if (a > t0) { t0 = a; axis = 0; }
      t1 = Math.min(t1, z);
    }
    if (Math.abs(uy) < 1e-9) { if (Math.abs(ly) > ey) return null; } else {
      const a = (-Math.sign(uy) * ey - ly) / uy;
      const z = (Math.sign(uy) * ey - ly) / uy;
      if (a > t0) { t0 = a; axis = 1; }
      t1 = Math.min(t1, z);
    }
    if (t0 > t1 || t1 < 0 || t0 > tMax) return null;
    const hx = lx + ux * Math.max(0, t0);
    const hy = ly + uy * Math.max(0, t0);
    if (Math.abs(hx) > hw && Math.abs(hy) > hh) {
      const cx = Math.sign(hx) * hw;
      const cy = Math.sign(hy) * hh;
      const fx = lx - cx;
      const fy = ly - cy;
      const A = ux * ux + uy * uy;
      const B = fx * ux + fy * uy;
      const D = B * B - A * (fx * fx + fy * fy - r * r);
      if (D < 0) return null;
      t = (-B - Math.sqrt(D)) / A;
      if (t < 0 || t > tMax) return null;
      nx = (fx + ux * t) / r;
      ny = (fy + uy * t) / r;
    } else {
      if (t0 < 0) return null;
      t = t0;
      nx = axis === 0 ? -Math.sign(ux) : 0;
      ny = axis === 1 ? -Math.sign(uy) : 0;
    }
    if (ux * nx + uy * ny >= 0) return null;
  }
  return { t, nx: nx * c - ny * s, ny: nx * s + ny * c, pen };
}

/** Distance along a ray to a turned box (grown by g), or Infinity. */
function rayBox(px, py, dx, dy, b, g) {
  const lx = (px - b.x) * b.ca + (py - b.y) * b.sa;
  const ly = -(px - b.x) * b.sa + (py - b.y) * b.ca;
  const ux = dx * b.ca + dy * b.sa;
  const uy = -dx * b.sa + dy * b.ca;
  let t0 = 0;
  let t1 = Infinity;
  for (const [l, u, e] of [[lx, ux, b.w / 2 + g], [ly, uy, b.h / 2 + g]]) {
    if (Math.abs(u) < 1e-9) { if (Math.abs(l) > e) return Infinity; } else {
      let a = (-e - l) / u;
      let z = (e - l) / u;
      if (a > z) [a, z] = [z, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, z);
    }
  }
  return t0 <= t1 ? t0 : Infinity;
}

/**
 * level: see levels.js. diff: a DIFFS entry. ups: { upgradeId: count }.
 * extra: { speed, armor, bombs, flow, sink } from the endless run.
 */
export function createSim({ level, H = 15, diff = DIFFS.normal, seed = 1, ups = {}, lives = diff.lives, extra = {} }) {
  const rand = rng(seed);
  const up = (id) => ups[id] || 0;
  const top = 0.95 + Math.max(0, H - 14) * 0.24;
  const padY = H - 0.95;
  // Tall fields (phone, upright) get taller stones, and everything placed between them moves along.
  const rh = RH + Math.max(0, H - 14) * 0.03;
  const ky = rh / RH;
  const s = {
    H, top, padY, rh, level, diff, ups,
    t: 0, playT: 0, state: 'play', lives, score: 0, combo: 0, maxCombo: 0, lost: 0, smashes: 0, perfects: 0, kills: 0,
    bricks: [], balls: [], shots: [], lasers: [], drops: [], bolts: [], bits: [], falling: [], discs: [], flows: [], portals: [],
    boss: null, events: [], pow: {}, glanz: 0, aim: null, remaining: 0, stall: 0, hitstop: 0, sinkY: 0, ringDir: 1, nets: 0,
    pad: { x: W / 2, vx: 0, w: diff.pad, lift: 0, short: 0, safe: 0 },
    keyDir: 0, cooldown: 0, swingT: -9, clearT: 0,
  };
  const ev = (k, d) => s.events.push({ k, ...d });
  let pending = [];
  let rings = [];
  let nextId = 1;
  let pity = 0;
  let hangDirty = false;
  let prevPadX = s.pad.x;
  let boltT = 0;
  let pull = 0; // boss: extra pull towards the hole

  const bySpeed = (level.speed || 1) * (extra.speed || 1) * diff.speed * (1 + 0.15 * up('rueckenwind')) * (H / 14) ** 0.5;
  const baseSpeed = () => 11.4 * bySpeed * (1 + Math.min(0.22, s.playT * 0.0032));
  const radius = () => (s.pow.riese > 0 ? 0.38 : 0.21);

  /* ---- Building ---- */

  function addBrick(ch, x, y, o = {}) {
    const lower = ch.toLowerCase();
    const glass = lower >= 'a' && lower <= 'e' && ch !== 'K';
    let type = glass ? 'glass' : ch;
    let hp = glass ? (ch === lower ? 1 : 2) : HP[ch] || 1;
    if (glass && !o.plain) {
      if (rand() < diff.armor + (extra.armor || 0) + level.world * 0.03 + level.index * 0.012) hp += 1;
      if (rand() < 0.125 * up('bomben') + (extra.bombs || 0)) { type = '*'; hp = 1; }
    }
    const b = {
      id: nextId++, type, x, y, bx: x, by: y, w: BW, h: rh - 0.1, a: 0, ca: 1, sa: 0, vx: 0, vy: 0,
      color: glass ? lower.charCodeAt(0) - 97 : 'a*Je@$'.includes(ch) ? 1 : 0, hp, max: hp, solid: SOLID.has(ch),
      alive: true, flash: 0, ghost: false, enter: 0, ...o,
    };
    if (type !== 'glass') b.color = { '*': 0, P: 4, J: 3, T: 1, t: 2, U: 1, S: 0, N: 3, R: 2, $: 1, K: 1, '@': 1 }[type] ?? 4;
    s.bricks.push(b);
    if (!b.solid) s.remaining += 1;
    return b;
  }

  function addRing(def, boss = null) {
    const ring = { def, x: 6, y: 4, r: 2.4, n: 12, sp: 0.5, t: 'a', a: 0, ...def, boss, ang: def.a || 0, bricks: [] };
    const w = def.w || Math.min(1.15, (TAU * ring.r) / ring.n - 0.12);
    for (let i = 0; i < ring.n; i++) {
      const ch = ring.t[i % ring.t.length];
      if (ch === '.') continue;
      ring.bricks.push(addBrick(ch, 0, 0, { w: Math.max(0.45, w), h: (def.h || 0.5) * (boss ? 1 : 1 + (ky - 1) * 0.5), ring, slot: (i / ring.n) * TAU, enter: s.t > 0 ? 0.5 : 0, ghost: s.t > 0, plain: Boolean(boss), boss: Boolean(boss) }));
    }
    rings.push(ring);
    placeRing(ring, 0);
    return ring;
  }

  function placeRing(g, dt) {
    if (dt) {
      let sp = g.sp * s.ringDir;
      // Clockwork rings move in ticks: rest, then a quick eighth of the way.
      if (g.tick) {
        const k = (s.t % 1) / 0.28;
        sp *= k < 1 ? 3.57 * Math.sin(Math.PI * k) * 1.57 : 0;
      }
      g.ang += sp * dt;
    }
    const cx = g.boss ? s.boss.x : g.x;
    const cy = g.boss ? s.boss.y : top + g.y * ky;
    const squash = g.sq || 1;
    for (const b of g.bricks) {
      if (!b.alive) continue;
      const a = g.ang + b.slot;
      const r = g.r + (g.wave ? Math.sin(s.t * g.wave + b.slot * 2) * 0.35 : 0);
      moveTo(b, cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash, g.radial ? a : a + Math.PI / 2, dt);
    }
  }

  function moveTo(b, x, y, a, dt) {
    if (dt) {
      b.vx = (x - b.x) / dt;
      b.vy = (y - b.y) / dt;
    }
    b.x = x;
    b.y = y;
    if (a !== b.a) {
      b.a = a;
      b.ca = Math.cos(a);
      b.sa = Math.sin(a);
    }
  }

  function addGrid(grid, enter) {
    (grid || []).forEach((row, r) => {
      [...row].forEach((ch, c) => {
        if (ch === '.') return;
        const belt = level.belts?.[r] || 0;
        if (enter && s.bricks.some((q) => q.alive && !q.ring && (belt || q.belt ? q.row === r : q.row === r && q.col === c))) return;
        addBrick(ch, X0 + c * CW, top + r * rh, { row: r, col: c, belt, enter, ghost: enter > 0 });
      });
    });
  }
  addGrid(level.grid, 0);
  (level.rings || []).forEach((g) => addRing(g));
  s.waves = level.boss ? 0 : (level.id > 1 || extra.waves ? 1 : 0) + (diff.waves || 0) + (extra.waves || 0);
  s.wave = 0;
  s.wavesTotal = s.waves + 1;

  /** The next wave slides in from above while the last stones still stand. */
  function nextWave() {
    s.waves -= 1;
    s.wave += 1;
    s.sinkY = 0;
    const own = s.wave % 2 === 1 ? level.next : null;
    const flip = { '/': '\\', '\\': '/' };
    // The third wave (hard levels only) is the first one mirrored.
    addGrid(own || (s.wave > 1 && level.grid ? level.grid.map((r) => [...r].reverse().map((c) => flip[c] || c).join('')) : null), 0.75);
    for (const def of level.rings || []) {
      const old = rings.find((g) => g.def === def);
      const kept = old ? old.bricks.filter((b) => b.alive) : [];
      rings = rings.filter((g) => g !== old);
      for (const b of kept) { b.alive = false; if (!b.solid) s.remaining -= 1; }
      const letters = [...def.t].reverse();
      addRing({ ...def, sp: -def.sp * 1.15, t: letters.map((c) => ({ a: 'b', b: 'a', c: 'd', d: 'c' })[c] || c).join('') });
      rings.at(-1).def = def;
    }
    s.bricks = s.bricks.filter((b) => b.alive);
    ev('wave', { n: s.wave + 1 });
  }
  (level.discs || []).forEach((d) => s.discs.push({ k: 'gear', r: 0.7, spin: 0, g: 0, gr: 0, a: 0, ...d, bx: d.x, y: top + d.y * ky, hit: 0 }));
  (level.flows || []).forEach((f) => s.flows.push({ ...f, y: top + f.y * ky }));
  if (extra.flow) s.flows.push({ x: 0, y: top + 5.4, w: W, h: H - top - 7.4, fx: extra.flow, fy: 0 });
  (level.portals || []).forEach(([p, q], i) => {
    const a = { x: p[0], y: top + p[1] * ky, r: 0.62, i };
    const b = { x: q[0], y: top + q[1] * ky, r: 0.62, i };
    a.to = b;
    b.to = a;
    s.portals.push(a, b);
  });
  s.nets = up('netz');

  /* ---- Boss ---- */

  if (level.boss) {
    const d = level.boss;
    const hp = Math.round(d.hp * diff.boss * (extra.boss || 1));
    s.boss = { kind: d.kind, name: d.name, x: W / 2, y: top + (d.y ?? 2.6), r: d.r || 1.15, hp, max: hp, phase: 0, t: 0, wait: 2.2, step: 0, flash: 0, act: null, open: true, dead: false };
    (d.rings || []).forEach((g) => addRing(g, s.boss));
  }

  function bossStep(dt) {
    const b = s.boss;
    if (!b || b.dead) return;
    const def = level.boss;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt * 5);
    const px = b.x;
    const move = def.move || { a: 2.6, w: 0.6 };
    b.x = W / 2 + Math.sin(b.t * move.w * (1 + b.phase * 0.25)) * move.a;
    b.y = top + (def.y ?? 2.6) + Math.sin(b.t * 1.3) * (move.b || 0.15);
    b.vx = (b.x - px) / dt;
    const phase = b.hp > b.max * 0.66 ? 0 : b.hp > b.max * 0.33 ? 1 : 2;
    if (phase > b.phase) {
      b.phase = phase;
      b.wait = 1;
      b.step = 0;
      ev('phase', { x: b.x, y: b.y, phase });
      // The shield grows back once per phase.
      rings = rings.filter((g) => {
        if (!g.boss) return true;
        for (const q of g.bricks) if (q.alive) { q.alive = false; if (!q.solid) s.remaining -= 1; }
        return false;
      });
      s.bricks = s.bricks.filter((q) => q.alive);
      (def.phases?.[phase]?.rings || def.rings || []).forEach((g) => addRing(g, b));
    }
    if (b.act) {
      b.act.t -= dt;
      if (b.act.t <= 0) { const act = b.act; b.act = null; act.fn(); }
    }
    b.wait -= dt;
    if (b.wait <= 0 && !b.act) {
      const list = def.attacks[Math.min(b.phase, def.attacks.length - 1)];
      const [name, ...args] = list[b.step++ % list.length];
      b.wait = (args.at(-1)?.wait ?? 2.4) * diff.attack;
      const warn = 0.55;
      ev('charge', { x: b.x, y: b.y, name });
      b.act = { t: warn, name, fn: () => attack(name, args) };
    }
  }

  function shot(x, y, vx, vy, o = {}) {
    s.shots.push({ x, y, vx, vy, r: 0.26, k: 'orb', bounce: 0, t: 0, ...o });
  }

  function attack(name, args) {
    const b = s.boss;
    if (!b || b.dead || s.state !== 'play') return;
    const v = 5.2 * Math.sqrt(diff.speed);
    const n = args[0] || 1;
    ev('attack', { name, x: b.x, y: b.y });
    if (name === 'ziel') {
      for (let i = 0; i < n; i++) pending.push({ t: s.t + i * 0.22, fn: () => {
        const a = Math.atan2(padY - b.y, s.pad.x - b.x);
        shot(b.x, b.y + b.r, Math.cos(a) * v * 1.2, Math.sin(a) * v * 1.2, { k: level.boss.shot });
      } });
    } else if (name === 'faecher') {
      const spread = args[1] || 0.9;
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 + (i / (n - 1) - 0.5) * 2 * spread;
        shot(b.x, b.y + b.r * 0.6, Math.cos(a) * v, Math.sin(a) * v, { k: level.boss.shot, bounce: level.boss.bounce || 0 });
      }
    } else if (name === 'kranz') {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + b.t;
        pending.push({ t: s.t + i * 0.05, fn: () => shot(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, Math.cos(a) * v * 0.8, Math.sin(a) * v * 0.8 + 1.2, { k: level.boss.shot, bounce: 1 }) });
      }
    } else if (name === 'regen') {
      for (let i = 0; i < n; i++) pending.push({ t: s.t + i * 0.28, fn: () => shot(0.7 + rand() * (W - 1.4), top - 0.6, 0, v * (0.8 + rand() * 0.4), { k: level.boss.shot }) });
    } else if (name === 'strahl') {
      const xs = [s.pad.x];
      for (let i = 1; i < n; i++) xs.push(clamp(s.pad.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3.4, 0.8, W - 0.8));
      for (const x of xs) s.lasers.push({ x, w: 0.95, t: 0, warn: 0.95 * Math.sqrt(diff.attack), fire: 0.45, hit: false });
    } else if (name === 'steine') {
      const row = args[1] || 'abcdeabcdea';
      const y = (level.boss.rows || 5.4) * ky;
      [...row].forEach((ch, i) => {
        if (ch === '.') return;
        const x = X0 + i * CW;
        if (s.bricks.some((q) => q.alive && Math.abs(q.x - x) < 0.9 && Math.abs(q.y - top - y) < 0.4)) return;
        addBrick(ch, x, top + y, { belt: args[2] || 0, plain: true, boss: true });
      });
      ev('spawn', { y: top + y });
    } else if (name === 'sog') {
      pull = 3.2;
    } else if (name === 'wende') {
      for (const f of s.flows) { if (f.fx) f.fx *= -1; if (f.s) f.s *= -1; }
      s.ringDir *= -1;
      ev('turn', {});
    }
  }

  function hurtBoss(d, x, y) {
    const b = s.boss;
    if (!b || b.dead) return;
    b.hp -= d;
    b.flash = 1;
    s.stall = 0;
    bumpCombo();
    addScore(30 * d, x, y);
    ev('bossHit', { x, y, d, combo: s.combo });
    if (b.hp <= 0) {
      b.dead = true;
      s.shots.length = 0;
      s.lasers.length = 0;
      ev('bossDead', { x: b.x, y: b.y });
      addScore(2500, b.x, b.y);
      for (const q of s.bricks) if (q.alive && !q.solid) pending.push({ t: s.t + 0.1 + Math.hypot(q.x - b.x, q.y - b.y) * 0.09, id: q, d: 99 });
    }
  }

  /* ---- Score, damage, chain reactions ---- */

  function multiplier() {
    let m = 1 + Math.min(9, Math.floor(s.combo / 6));
    if (s.pow.turbo > 0) m *= 3;
    if (s.pow.nadel > 0) m *= 4;
    return m;
  }

  function addScore(v) {
    const got = Math.round(v * multiplier() * diff.points * (1 + 0.25 * up('sparbuch')) * (1 + 0.45 * up('rueckenwind')) * (up('letzte') ? 2 : 1));
    s.score += got;
    return got;
  }

  function bumpCombo() {
    s.combo += 1;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    if (s.combo % 6 === 0 && s.combo <= 54) ev('mult', { m: 1 + s.combo / 6 });
    const every = 12 - 2 * up('blitz');
    if (up('blitz') && s.combo % every === 0) lightning(3);
    s.glanz = Math.min(1, s.glanz + 0.021 * (1 + up('glanz')));
  }

  const breakable = (b) => b.alive && !b.solid && !b.fall;

  function lightning(n) {
    const src = s.balls[0] || { x: s.pad.x, y: padY };
    const list = s.bricks.filter((b) => breakable(b) && !b.ghost).sort((a, b) => Math.hypot(a.x - src.x, a.y - src.y) - Math.hypot(b.x - src.x, b.y - src.y)).slice(0, 12);
    let from = src;
    for (let i = 0; i < n && list.length; i++) {
      const b = list.splice(Math.floor(rand() * list.length), 1)[0];
      ev('bolt', { x0: from.x, y0: from.y, x1: b.x, y1: b.y });
      pending.push({ t: s.t + 0.05 * (i + 1), id: b, d: 2 });
      from = b;
    }
  }

  function damage(b, d, x, y, ball) {
    if (!b.alive || b.fall) return false;
    b.flash = 1;
    if (b.solid) {
      ev('steel', { x, y, id: b.id });
      return false;
    }
    if (b.ghost) return false;
    s.stall = 0;
    bumpCombo();
    b.hp -= d;
    if (ball && s.pow.zuender > 0) {
      s.pow.zuender -= 1;
      explode(b.x, b.y, 1.5, 1, b);
    }
    if (b.type === 'U' && b.hp > 0) {
      b.w = Math.min(1.5, b.w * 1.18);
      b.h = Math.min(0.95, b.h * 1.25);
    }
    if (b.hp <= 0) {
      kill(b, x, y);
      return true;
    }
    addScore(5);
    ev('crack', { x, y, b, combo: s.combo });
    return false;
  }

  function kill(b, x = b.x, y = b.y) {
    b.alive = false;
    s.remaining -= 1;
    s.kills += 1;
    const got = addScore(b.type === '$' ? 250 : 10 * b.max);
    ev('kill', { b, x, y, combo: s.combo, got });
    if (level.hang && b.row !== undefined) hangDirty = true;
    if (b.type === '*') explode(b.x, b.y, 1.75, 2, b);
    else if (b.type === 'N') explode(b.x, b.y, 2.7, 1, b);
    else if (b.type === 'P') { for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) beam(b.x, b.y, dx, dy, 9, b, 'licht'); }
    else if (b.type === 'S') { for (const dy of [-1, 1]) beam(b.x, b.y, 0, dy, 9, b, 'sprudel'); }
    else if (b.type === 'U') { for (let i = 0; i < 8; i++) beam(b.x, b.y, Math.cos((i / 8) * TAU + 0.2), Math.sin((i / 8) * TAU + 0.2), 2, b, 'stachel', 3.6); }
    else if (b.type === 'R') {
      s.ringDir *= -1;
      for (const g of rings) if (!g.boss) g.sp *= 1.25;
      ev('turn', { x: b.x, y: b.y });
    }
    const sharp = up('splitter');
    if (sharp && s.bits.length < 60) {
      for (let i = 0; i <= sharp; i++) {
        const a = rand() * TAU;
        s.bits.push({ x: b.x, y: b.y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, t: 0.3, from: b.id });
      }
    }
    // Armoured stones (on hard levels others too) drop a sharp shard: dodge it or bat it back.
    if (b.type === '@' || (!b.boss && rand() < diff.shards)) shot(b.x, b.y, 0, 5 * Math.sqrt(diff.speed), { k: 'scherbe' });
    // Drops: random, but never a long dry spell.
    pity += 1;
    const chance = b.boss ? 0.09 : 0.1;
    if (b.type === '$' || (s.drops.length < 3 && (rand() < chance * diff.luck * (1 + 0.6 * up('glueck')) || pity > 15 / diff.luck))) {
      pity = 0;
      drop(b.x, b.y);
    }
  }

  function drop(x, y, kind) {
    if (!kind) {
      const list = Object.entries(POWERS).filter(([id]) => !(id === 'herz' && s.lives >= 6));
      let n = rand() * list.reduce((a, [, p]) => a + p.w, 0);
      kind = list.find(([, p]) => (n -= p.w) <= 0)?.[0] || 'dreier';
    }
    s.drops.push({ x: clamp(x, 0.7, W - 0.7), y, k: kind, t: 0 });
  }

  function explode(x, y, r, d, src) {
    ev('boom', { x, y, r });
    for (const b of s.bricks) {
      if (!b.alive || b === src) continue;
      const dist = Math.hypot(b.x - x, b.y - y);
      if (dist < r + 0.2) pending.push({ t: s.t + 0.03 + dist * 0.055, id: b, d });
    }
    for (const m of s.shots) if (Math.hypot(m.x - x, m.y - y) < r) m.dead = true;
    if (s.boss && !s.boss.dead && Math.hypot(s.boss.x - x, s.boss.y - y) < r + s.boss.r) hurtBoss(2, x, y);
  }

  /** Light ray through the field: damages glass, turns at mirrors, wakes other prisms. */
  function beam(x, y, dx, dy, energy, src, k, maxLen = 40) {
    const pts = [{ x, y }];
    // Downwards the ray ends just below the stones, so it never hides the ball near the paddle.
    const floorY = Math.min(padY - 1.5, s.bricks.reduce((m, q) => (q.alive ? Math.max(m, q.y) : m), y) + 1.4);
    let from = src;
    let dist = 0;
    for (let turn = 0; turn < 12; turn++) {
      let wall = Infinity;
      if (dx > 1e-6) wall = Math.min(wall, (W - x) / dx);
      if (dx < -1e-6) wall = Math.min(wall, -x / dx);
      if (dy > 1e-6) wall = Math.min(wall, (floorY - y) / dy);
      if (dy < -1e-6) wall = Math.min(wall, (0.2 - y) / dy);
      wall = Math.min(wall, maxLen - dist);
      const hits = [];
      for (const b of s.bricks) {
        if (!b.alive || b === from || b.ghost || b.fall) continue;
        const t = rayBox(x, y, dx, dy, b, 0.05);
        if (t < wall) hits.push([t, b]);
      }
      hits.sort((a, b) => a[0] - b[0]);
      let end = wall;
      let mirror = null;
      for (const [t, b] of hits) {
        if (b.solid) {
          end = b.type === '#' ? t : (b.x - x) * dx + (b.y - y) * dy;
          if (b.type !== '#') mirror = b;
          pending.push({ t: s.t + (dist + t) * 0.02, id: b, d: 0 });
          break;
        }
        pending.push({ t: s.t + (dist + t) * 0.02 + 0.02, id: b, d: 1 });
        energy -= 1;
        if (energy <= 0) { end = t; break; }
      }
      if (s.boss && !s.boss.dead) {
        const t = (s.boss.x - x) * dx + (s.boss.y - y) * dy;
        if (t > 0 && t < end && Math.abs((s.boss.x - x) * dy - (s.boss.y - y) * dx) < s.boss.r) hurtBoss(1, s.boss.x, s.boss.y);
      }
      dist += end;
      if (mirror) {
        x = mirror.x;
        y = mirror.y;
      } else {
        x += dx * end;
        y += dy * end;
      }
      pts.push({ x, y });
      if (!mirror || energy <= 0 || dist >= maxLen) break;
      from = mirror;
      [dx, dy] = mirror.type === '/' ? [-dy, -dx] : [dy, dx];
    }
    ev('beam', { pts, kind: k, len: dist });
  }

  /** Hanging levels: whatever has lost its hook drops. */
  function checkHang() {
    hangDirty = false;
    const at = new Map();
    for (const b of s.bricks) if (b.alive && !b.fall && b.row !== undefined) at.set(b.row * 20 + b.col, b);
    const seen = new Set();
    const queue = [...at.entries()].filter(([, b]) => b.type === 'K' || b.solid).map(([k]) => k);
    queue.forEach((k) => seen.add(k));
    while (queue.length) {
      const k = queue.pop();
      for (const d of [1, -1, 20, -20]) if (at.has(k + d) && !seen.has(k + d)) { seen.add(k + d); queue.push(k + d); }
    }
    let n = 0;
    for (const [k, b] of at) {
      if (seen.has(k)) continue;
      b.fall = true;
      b.vy = 0;
      b.spin = (rand() - 0.5) * 4;
      b.delay = rand() * 0.12;
      s.remaining -= 1;
      s.kills += 1;
      s.falling.push(b);
      addScore(20);
      n += 1;
    }
    if (n) {
      s.stall = 0;
      ev('avalanche', { n });
    }
  }

  /* ---- Paddle ---- */

  function padWidth() {
    let w = diff.pad * (1 + 0.15 * up('lang')) * (up('glaskanone') ? 0.8 : 1);
    if (s.pow.breit > 0) w *= 1.5;
    if (s.pow.nadel > 0) w *= 0.5;
    if (s.pad.short > 0) w *= 0.62;
    return Math.max(0.9, w);
  }

  const smashWindow = () => diff.win * (1 + 0.4 * up('gefuehl'));

  function hurtPad(x, y) {
    if (s.pad.safe > 0) return;
    s.pad.safe = 1.1;
    s.combo = 0;
    if (s.pad.short > 0) {
      s.pad.short = 0;
      s.lives -= 1;
      s.lost += 1;
      ev('hurt', { x, y, life: true });
      if (s.lives <= 0) over();
    } else {
      s.pad.short = 7;
      ev('hurt', { x, y, life: false });
    }
  }

  function over() {
    s.state = 'over';
    s.aim = null;
    ev('over', {});
  }

  function nearest(x, y) {
    let best = null;
    let bd = Infinity;
    for (const b of s.bricks) {
      if (!breakable(b) || (b.ghost && s.remaining > 2)) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bd) { bd = d; best = b; }
    }
    if (s.boss && !s.boss.dead) {
      const d = Math.hypot(s.boss.x - x, s.boss.y - y);
      if (d < bd || s.stall > 4) best = s.boss;
    }
    return best;
  }

  function makeSmash(b, perfect) {
    b.smash = 1;
    b.perfect = perfect;
    b.boost = perfect ? 0.75 : 0.5;
    b.pierce = (perfect ? 5 : 2) + 4 * up('glaskanone');
    s.smashes += 1;
    if (perfect) { s.perfects += 1; s.hitstop = 0.05; }
    s.glanz = Math.min(1, s.glanz + 0.07 * (1 + up('glanz')));
    s.swingT = -9;
    addScore(perfect ? 60 : 25);
    ev('smash', { x: b.x, y: b.y, perfect });
    if (up('spalter') && s.balls.length < 8) cloneBall(b, 0.4);
  }

  function cloneBall(b, turn) {
    const c = Math.cos(turn);
    const q = Math.sin(turn);
    s.balls.push({ ...b, id: nextId++, vx: b.vx * c - b.vy * q, vy: b.vx * q + b.vy * c, pierce: 0, smash: 0, boost: 0, port: 0 });
  }

  function newBall(x, y, ang) {
    const b = { id: nextId++, x, y, px: x, py: y, vx: Math.cos(ang), vy: Math.sin(ang), r: radius(), smash: 0, perfect: false, boost: 0, pierce: 0, port: 0, padT: -9, curve: 0 };
    s.balls.push(b);
    return b;
  }

  function serve() {
    s.balls.length = 0;
    const b = newBall(s.pad.x, padY - 0.17 - radius(), -Math.PI / 2);
    s.aim = { ball: b, a: -Math.PI / 2 + (rand() - 0.5) * 0.5, serve: true, t: 0 };
    s.stall = 0;
  }

  function padHit(b) {
    const off = clamp((b.x - s.pad.x) / (s.pad.w / 2), -1, 1);
    // Mostly where it lands on the paddle, a bit of the incoming angle, a bit of the movement.
    const incoming = Math.atan2(b.vx, Math.abs(b.vy));
    let ang = off * 0.92 + incoming * 0.18 + clamp(s.pad.vx * 0.011, -0.28, 0.28);
    ang = clamp(ang, -1.12, 1.12);
    if (s.remaining <= 4 || s.stall > 2.5 || s.boss) {
      const goal = nearest(b.x, b.y);
      if (goal) {
        const want = clamp(Math.atan2(goal.x - b.x, Math.max(0.5, b.y - goal.y)), -1.12, 1.12);
        ang += (want - ang) * (s.boss ? 0.3 : 0.6);
      }
    }
    b.vx = Math.sin(ang);
    b.vy = -Math.cos(ang);
    b.y = Math.min(b.y, padY - 0.17 - b.r - 0.01);
    b.padT = s.t;
    b.smash = 0;
    b.pierce = 0;
    b.boost = 0;
    const since = s.t - s.swingT;
    if (since <= smashWindow()) makeSmash(b, since <= 0.055);
    else {
      if (!up('kombo')) s.combo = Math.floor(s.combo / 2);
      ev('pad', { x: b.x, y: b.y, off });
    }
    if (s.glanz >= 1 || s.pow.magnet > 0) {
      const charged = s.glanz >= 1;
      if (charged) s.glanz = 0;
      else s.pow.magnet -= 1;
      s.aim = { ball: b, a: -Math.PI / 2 + ang, serve: false, charged, t: 0 };
      ev('catch', { x: b.x, y: b.y, charged });
    }
  }

  /** The button: launches a held ball, otherwise swings the paddle. */
  s.press = () => {
    if (s.state !== 'play') return;
    if (s.aim) return s.launch();
    if (s.cooldown > 0) return;
    s.cooldown = 0.3;
    s.swingT = s.t;
    s.pad.lift = 1;
    ev('swing', {});
    for (const b of s.balls) {
      if (s.t - b.padT < 0.065 && !b.smash && b.vy < 0) { makeSmash(b, false); break; }
    }
  };

  s.launch = () => {
    const h = s.aim;
    if (!h) return;
    s.aim = null;
    const b = h.ball;
    b.vx = Math.cos(h.a);
    b.vy = Math.sin(h.a);
    b.padT = s.t;
    if (h.charged) {
      b.smash = 1;
      b.perfect = true;
      b.pierce = 12;
      b.boost = 0.9;
    }
    if (h.serve) {
      for (let i = 0; i < up('zwilling'); i++) cloneBall(b, (i % 2 ? 1 : -1) * 0.3);
      if (up('glutstart')) s.pow.glut = Math.max(s.pow.glut || 0, 4);
    }
    s.pad.lift = 1;
    ev('launch', { x: b.x, y: b.y, charged: h.charged });
  };

  /** Direct control: the paddle is at x now. While aiming it stays put. */
  s.setPad = (x) => {
    if (s.aim) return;
    s.pad.x = clamp(x, s.pad.w / 2, W - s.pad.w / 2);
    s.keyV = 0;
  };
  s.aimAt = (x, y) => {
    if (!s.aim) return;
    const b = s.aim.ball;
    s.aim.a = clamp(Math.atan2(Math.min(-0.2, y - b.y), x - b.x), -Math.PI + 0.35, -0.35);
  };
  s.aimBy = (d) => {
    if (s.aim) s.aim.a = clamp(s.aim.a + d, -Math.PI + 0.35, -0.35);
  };

  /* ---- Balls ---- */

  function tidy(b) {
    // Never flat, never perfectly upright: both make endless loops.
    const v = Math.hypot(b.vx, b.vy) || 1;
    let x = b.vx / v;
    let y = b.vy / v;
    if (Math.abs(y) < 0.24) { y = (y < 0 ? -1 : 1) * 0.24; x = Math.sign(x || 1) * Math.sqrt(1 - y * y); }
    if (Math.abs(x) < 0.05) { x = (x < 0 || (x === 0 && rand() < 0.5) ? -1 : 1) * 0.05; y = Math.sign(y) * Math.sqrt(1 - x * x); }
    b.vx = x * v;
    b.vy = y * v;
  }

  function turnTo(b, tx, ty, rate, dt) {
    const want = Math.atan2(ty - b.y, tx - b.x);
    const now = Math.atan2(b.vy, b.vx);
    let d = want - now;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    const a = now + clamp(d, -rate * dt, rate * dt);
    const v = Math.hypot(b.vx, b.vy);
    b.vx = Math.cos(a) * v;
    b.vy = Math.sin(a) * v;
  }

  function moveBall(b, dt) {
    const speed = baseSpeed() * (1 + b.boost) * (s.pow.turbo > 0 ? 1.35 : 1);
    b.boost = Math.max(0, b.boost - dt * 0.42);
    if (b.boost === 0 && b.pierce === 0) b.smash = 0;
    b.r += (radius() - b.r) * Math.min(1, dt * 12);
    b.port = Math.max(0, b.port - dt);
    const free = s.stall > 6; // Safety net: nothing solid can hold a ball that has not hit anything for this long.

    // Curved flight: currents, planets, black hole
    if (s.stall < 3.2 && b.y < padY - 1.6) {
      for (const f of s.flows) {
        if (f.r) {
          const dx = b.x - f.x;
          const dy = b.y - f.y;
          const d = Math.hypot(dx, dy);
          if (d < f.r && d > 0.05) {
            const k = (1 - d / f.r) * f.s * dt;
            b.vx += (-dy / d) * k * speed;
            b.vy += (dx / d) * k * speed;
          }
        } else if (b.x > f.x && b.x < f.x + f.w && b.y > f.y && b.y < f.y + f.h) {
          b.vx += f.fx * dt * speed;
          b.vy += f.fy * dt * speed;
        }
      }
      const wells = pull > 0 && s.boss ? [...s.discs, { x: s.boss.x, y: s.boss.y, g: 9, gr: 9 }] : s.discs;
      for (const g of wells) {
        if (!g.g) continue;
        const dx = g.x - b.x;
        const dy = g.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < g.gr && d > 0.1) {
          const k = (g.g * dt * (1 - d / g.gr)) / Math.max(0.8, d);
          b.vx += (dx / d) * k * speed;
          b.vy += (dy / d) * k * speed;
        }
      }
    }
    // Pull towards what is left
    const few = s.remaining + (s.boss && !s.boss.dead ? 9 : 0);
    let rate = up('sog') * 0.7;
    if (few <= 3) rate += 2.2;
    else if (few <= 8) rate += 0.7;
    if (s.stall > 1.8) rate += (s.stall - 1.8) * 1.9;
    if (rate > 0 && (b.vy < 0 || s.stall > 4) && b.y < padY - 1.2) {
      const goal = nearest(b.x, b.y);
      if (goal) turnTo(b, goal.x, goal.y, s.stall > 5 ? rate * 3 : Math.min(9, rate), dt);
    }
    const v = Math.hypot(b.vx, b.vy) || 1;
    b.vx *= speed / v;
    b.vy *= speed / v;

    let left = dt;
    for (let it = 0; it < 10 && left > 1e-7; it++) {
      let t = left;
      let hit = null;
      if (b.vx < 0 && b.x - b.r + b.vx * t < 0) { t = Math.max(0, (b.r - b.x) / b.vx); hit = { k: 'wall', nx: 1, ny: 0 }; }
      if (b.vx > 0 && b.x + b.r + b.vx * t > W) { t = Math.max(0, (W - b.r - b.x) / b.vx); hit = { k: 'wall', nx: -1, ny: 0 }; }
      if (b.vy < 0 && b.y - b.r + b.vy * t < 0.2) { const q = Math.max(0, (0.2 + b.r - b.y) / b.vy); if (q <= t) { t = q; hit = { k: 'wall', nx: 0, ny: 1 }; } }
      for (const br of s.bricks) {
        if (!br.alive || br.ghost || br.fall || (free && br.solid)) continue;
        const c = sweepBox(b.x, b.y, b.vx, b.vy, b.r, br, t);
        if (c && (c.t < t || !hit)) {
          t = c.t;
          hit = { k: 'brick', b: br, ...c };
          if (c.t === 0) break;
        }
      }
      for (const d of [...s.discs, ...(s.boss && !s.boss.dead ? [s.boss] : [])]) {
        if (free && d !== s.boss) continue;
        const R = d.r + b.r;
        const fx = b.x - d.x;
        const fy = b.y - d.y;
        const C = fx * fx + fy * fy - R * R;
        const B = fx * b.vx + fy * b.vy;
        if (C < 0) {
          const n = Math.hypot(fx, fy) || 1;
          if (B < 0 || C < -0.05) { t = 0; hit = { k: 'disc', d, nx: fx / n, ny: fy / n, pen: R - n }; break; }
          continue;
        }
        const A = b.vx * b.vx + b.vy * b.vy;
        const D = B * B - A * C;
        if (B >= 0 || D < 0) continue;
        const q = (-B - Math.sqrt(D)) / A;
        if (q <= t) { t = q; hit = { k: 'disc', d, nx: (fx + b.vx * q) / R, ny: (fy + b.vy * q) / R, pen: 0 }; }
      }
      // Paddle: also covers the distance it moved in this step
      if (b.vy > 0 && b.y < padY + 0.35) {
        const lo = Math.min(s.pad.x, prevPadX) - s.pad.w / 2;
        const hi = Math.max(s.pad.x, prevPadX) + s.pad.w / 2;
        const box = { x: (lo + hi) / 2, y: padY, w: hi - lo, h: 0.34, ca: 1, sa: 0 };
        const c = sweepBox(b.x, b.y, b.vx, b.vy, b.r, box, t);
        if (c && c.t <= t) { t = c.t; hit = { k: 'pad' }; }
      }
      b.x += b.vx * t;
      b.y += b.vy * t;
      left -= t;
      if (!hit) break;
      if (hit.k === 'pad') {
        padHit(b);
        const n = Math.hypot(b.vx, b.vy);
        b.vx *= speed / n;
        b.vy *= speed / n;
        if (s.aim) return;
        continue;
      }
      if (hit.pen) {
        b.x += hit.nx * (hit.pen + 0.001);
        b.y += hit.ny * (hit.pen + 0.001);
      }
      let through = false;
      if (hit.k === 'wall') ev('wall', { x: b.x, y: b.y });
      else if (hit.k === 'disc') {
        const d = hit.d;
        if (d === s.boss) hurtBoss(b.smash ? (b.perfect ? 4 : 3) : 1 + up('schwer') + (s.pow.riese > 0 ? 1 : 0), b.x, b.y);
        else {
          d.hit = 1;
          ev('disc', { x: b.x, y: b.y, kind: d.k });
          // A turning gear drags the ball along.
          if (d.spin) { b.vx += -hit.ny * d.spin * d.r * 1.3; b.vy += hit.nx * d.spin * d.r * 1.3; }
        }
        if (d === s.boss) { b.smash = 0; b.pierce = 0; }
      } else {
        const br = hit.b;
        const fire = s.pow.glut > 0;
        const d = 1 + (b.pierce > 0 ? 1 : 0) + (fire ? 2 : 0) + up('schwer') + (s.pow.riese > 0 ? 1 : 0);
        const dead = damage(br, d, b.x - hit.nx * b.r, b.y - hit.ny * b.r, b);
        if (dead && (fire || b.pierce > 0)) {
          through = true;
          if (!fire) b.pierce -= 1;
        }
        if (br.type === 'J') { b.boost = Math.max(b.boost, 0.45); ev('jelly', { b: br }); }
        // The moving brick passes on some of its speed.
        if (!through) { b.vx += br.vx * 0.4; b.vy += br.vy * 0.4; }
      }
      if (!through) {
        const vn = b.vx * hit.nx + b.vy * hit.ny;
        if (vn < 0) {
          b.vx -= 2 * vn * hit.nx;
          b.vy -= 2 * vn * hit.ny;
        }
        tidy(b);
      }
      const n = Math.hypot(b.vx, b.vy) || 1;
      b.vx *= speed / n;
      b.vy *= speed / n;
    }
    if (b.port <= 0 && s.stall < 3.2) {
      for (const p of s.portals) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.r * 0.8) {
          ev('portal', { x0: p.x, y0: p.y, x1: p.to.x, y1: p.to.y });
          b.x = p.to.x;
          b.y = p.to.y;
          b.px = b.x;
          b.py = b.y;
          b.port = 0.5;
          break;
        }
      }
    }
    b.x = clamp(b.x, b.r, W - b.r);
  }

  /* ---- Power-ups ---- */

  s.take = (k, x = s.pad.x, y = padY) => {
    const p = POWERS[k];
    if (k === 'dreier') {
      for (const b of [...s.balls]) {
        if (s.balls.length >= 13 || (s.aim && s.aim.ball === b)) continue;
        cloneBall(b, 0.42);
        cloneBall(b, -0.42);
      }
      if (s.aim) cloneBall({ ...s.aim.ball, vx: 0.3, vy: -1 }, 0);
    } else if (k === 'herz') s.lives += 1;
    else if (k === 'netz') s.nets = Math.min(3, s.nets + 1);
    else if (p.count) s.pow[k] = Math.max(s.pow[k] || 0, 0) + Math.ceil(p.count * (1 + 0.5 * up('dauer')));
    else s.pow[k] = Math.min(30, Math.max(s.pow[k] || 0, 0) + p.time * (1 + 0.5 * up('dauer')));
    if (k === 'breit') s.pad.short = 0;
    addScore(50);
    ev('take', { x, y, kind: k });
  };

  /* ---- One step ---- */

  s.step = () => {
    let dt = DT;
    for (const b of s.balls) { b.px = b.x; b.py = b.y; }
    if (s.hitstop > 0) { s.hitstop -= dt; return; }
    if (s.state === 'over') return;
    const pad = s.pad;
    pad.w += (padWidth() - pad.w) * Math.min(1, dt * 14);
    pad.lift = Math.max(0, pad.lift - dt * 6);
    pad.short = Math.max(0, pad.short - dt);
    pad.safe = Math.max(0, pad.safe - dt);
    s.cooldown -= dt;

    // Keys: an instant start, then acceleration. Released keys stop at once.
    if (s.keyDir && !s.aim) {
      const goal = s.keyDir * 21;
      if (Math.sign(s.keyV || 0) !== s.keyDir) s.keyV = s.keyDir * 6;
      s.keyV += clamp(goal - s.keyV, -90 * dt, 90 * dt);
      pad.x += s.keyV * dt;
    } else if (s.keyDir && s.aim) s.aimBy(s.keyDir * dt * 1.5);
    else s.keyV = 0;
    pad.x = clamp(pad.x, pad.w / 2, W - pad.w / 2);
    pad.vx = pad.vx * 0.86 + clamp((pad.x - prevPadX) / dt, -40, 40) * 0.14;

    s.t += dt;
    if (s.aim) {
      s.aim.t += dt;
      const b = s.aim.ball;
      b.x = pad.x;
      b.y = padY - 0.17 - b.r;
      b.r += (radius() - b.r) * Math.min(1, dt * 12);
      if (!s.aim.serve) {
        if (s.aim.t > 2.4) s.launch();
        dt *= 0.12; // The rest of the world nearly stops while you aim.
      }
    }
    if (s.pow.zeitlupe > 0) dt *= 0.58;
    if (!s.aim?.serve) {
      s.playT += dt;
      if (!s.aim) s.stall += dt;
    }
    pull = Math.max(0, pull - dt);

    if (pending.length) {
      const now = pending.filter((p) => p.t <= s.t);
      if (now.length) {
        pending = pending.filter((p) => p.t > s.t);
        for (const p of now) {
          if (p.fn) p.fn();
          else if (p.d) damage(p.id, p.d, p.id.x, p.id.y);
          else p.id.flash = 1;
        }
      }
    }

    if (s.state === 'clear') {
      s.clearT += dt;
      for (const b of s.balls) { b.x += b.vx * dt * 0.4; b.y += b.vy * dt * 0.4; if (b.x < b.r || b.x > W - b.r) b.vx *= -1; if (b.y < 0.4) b.vy = Math.abs(b.vy); }
      return;
    }

    for (const k of Object.keys(s.pow)) if (POWERS[k].time && s.pow[k] > 0 && !s.aim) s.pow[k] = Math.max(0, s.pow[k] - DT);

    moveBricks(dt);
    bossStep(dt);
    if (hangDirty) checkHang();

    for (const b of [...s.balls]) {
      if (s.aim && s.aim.ball === b) continue;
      moveBall(b, dt);
    }
    // Lost balls
    s.balls = s.balls.filter((b) => {
      if (b.y - b.r < H + 0.2) return true;
      if (s.nets > 0) {
        s.nets -= 1;
        b.y = H - b.r;
        b.vy = -Math.abs(b.vy) - 1;
        ev('net', { x: b.x, y: H });
        return true;
      }
      ev('drop', { x: b.x });
      return false;
    });
    stepThings(dt);
    prevPadX = pad.x;

    for (const b of s.bricks) if (b.flash > 0) b.flash = Math.max(0, b.flash - DT * 6);
    if (s.bricks.length && !(Math.floor(s.t * 120) % 30)) s.bricks = s.bricks.filter((b) => b.alive);

    if (s.state !== 'play') return;
    if (s.waves > 0 && s.remaining <= 6) nextWave();
    if (s.stall > 9) { s.stall = 5; if (s.boss && !s.boss.dead) hurtBoss(1, s.boss.x, s.boss.y); else { const b = s.bricks.find(breakable); if (b) { b.ghost = false; b.enter = 0; ev('bolt', { x0: b.x, y0: 0.2, x1: b.x, y1: b.y }); damage(b, 9, b.x, b.y); } } }
    if (s.boss ? s.boss.dead && s.boss.gone : s.remaining <= 0 && !pending.some((p) => p.id && breakable(p.id))) {
      s.state = 'clear';
      s.aim = null;
      s.drops.length = 0;
      ev('clear', {});
      return;
    }
    if (s.boss?.dead) {
      s.boss.gone = (s.boss.gt = (s.boss.gt || 0) + dt) > 1.2;
      if (!s.balls.length) return;
    }
    if (!s.balls.length) {
      s.lives -= 1;
      s.lost += 1;
      s.combo = 0;
      s.pow = {};
      if (s.lives <= 0) over();
      else {
        ev('life', { x: pad.x });
        s.shots.length = 0;
        s.lasers.length = 0;
        s.drops.length = 0;
        serve();
      }
    }
  };

  function moveBricks(dt) {
    const sinking = (level.sink || 0) + (extra.sink || 0) + (level.rings || level.boss || level.discs ? 0 : diff.sink);
    if (!s.aim) s.sinkY += sinking * dt;
    const sway = level.sway;
    const span = W + CW;
    for (const b of s.bricks) {
      if (b.enter > 0) {
        b.enter -= dt;
        // Turns solid once no ball is inside.
        if (b.enter <= 0) { if (s.balls.some((q) => Math.hypot(q.x - b.x, q.y - b.y) < 0.75)) b.enter = 0.02; else b.ghost = false; }
      }
      if (!b.alive || b.ring || b.fall) continue;
      if (b.enter <= 0 && (b.type === 'T' || b.type === 't')) {
        const on = Math.floor(s.t / 1.6) % 2 === (b.type === 'T' ? 0 : 1) || s.remaining <= 3;
        if (on === b.ghost) {
          // Do not close on top of a ball.
          if (!on || !s.balls.some((q) => Math.abs(q.x - b.x) < 0.8 && Math.abs(q.y - b.y) < 0.6)) b.ghost = !on;
        }
      }
      if (!b.belt && !sway && !sinking) continue;
      let x = b.bx;
      let y = b.by + s.sinkY;
      if (b.belt) {
        x = ((((b.bx + b.belt * s.playT + CW / 2) % span) + span) % span) - CW / 2;
        // Clipped at the edge of the field, so nothing sticks out.
        const lo = Math.max(0.02, x - BW / 2);
        const hi = Math.min(W - 0.02, x + BW / 2);
        b.w = Math.max(0.02, hi - lo);
        x = (lo + hi) / 2;
      }
      if (sway) {
        x += Math.sin(s.playT * sway.w + (b.row || 0) * (sway.ph ?? 0.5)) * sway.x;
        y += Math.sin(s.playT * sway.w * 0.8 + (b.col || 0) * 0.55) * (sway.y || 0);
      }
      if (sway) x = clamp(x, b.w / 2, W - b.w / 2);
      const jump = Math.abs(x - b.x) > 2;
      moveTo(b, x, y, 0, jump ? 0 : dt);
      if (jump) b.vx = 0;
      if (sinking && y > padY - 1.5) {
        b.alive = false;
        if (!b.solid) {
          s.remaining -= 1;
          ev('kill', { b, x: b.x, y: b.y, combo: 0, got: 0 });
          hurtPad(b.x, b.y);
        }
      }
    }
    for (const g of rings) placeRing(g, dt);
    for (const d of s.discs) {
      d.a += d.spin * dt * s.ringDir;
      d.hit = Math.max(0, d.hit - dt * 5);
      if (d.move) d.x = d.bx + Math.sin(s.playT * d.move.w + (d.move.p || 0)) * d.move.x;
    }
    for (const b of s.falling) {
      b.delay -= dt;
      if (b.delay > 0) continue;
      b.vy += 24 * dt;
      b.y += b.vy * dt;
      b.a += b.spin * dt;
      b.ca = Math.cos(b.a);
      b.sa = Math.sin(b.a);
      if (Math.abs(b.y - padY) < 0.45 && Math.abs(b.x - s.pad.x) < s.pad.w / 2 + 0.4) {
        b.alive = false;
        bumpCombo();
        ev('kill', { b, x: b.x, y: b.y, combo: s.combo, got: addScore(60), caught: true });
      } else if (b.y > H + 0.8) b.alive = false;
    }
    if (s.falling.length) s.falling = s.falling.filter((b) => b.alive);
  }

  function hitAt(x, y, g = 0) {
    for (const b of s.bricks) {
      if (!b.alive || b.ghost || b.fall) continue;
      const lx = (x - b.x) * b.ca + (y - b.y) * b.sa;
      const ly = -(x - b.x) * b.sa + (y - b.y) * b.ca;
      if (Math.abs(lx) < b.w / 2 + g && Math.abs(ly) < b.h / 2 + g) return b;
    }
    return null;
  }

  function stepThings(dt) {
    const pad = s.pad;
    const overPad = (x, y, r) => Math.abs(y - padY) < 0.2 + r && Math.abs(x - pad.x) < pad.w / 2 + r;
    // Capsules
    s.drops = s.drops.filter((d) => {
      d.t += dt;
      d.y += (3.6 + d.t * 1.2) * dt;
      if (overPad(d.x, d.y, 0.42)) { s.take(d.k, d.x, d.y); return false; }
      return d.y < H + 1;
    });
    // Light cannon
    if (s.pow.kanone > 0 && !s.aim) {
      boltT -= dt;
      if (boltT <= 0) {
        boltT = 0.26;
        for (const side of [-1, 1]) s.bolts.push({ x: pad.x + side * pad.w * 0.4, y: padY - 0.4 });
        ev('shoot', {});
      }
    }
    s.bolts = s.bolts.filter((m) => {
      m.y -= 24 * dt;
      const b = hitAt(m.x, m.y);
      if (b) { damage(b, 1, m.x, m.y); return false; }
      if (s.boss && !s.boss.dead && Math.hypot(m.x - s.boss.x, m.y - s.boss.y) < s.boss.r) { hurtBoss(0.5, m.x, m.y); return false; }
      return m.y > 0;
    });
    // Sharp splinters
    s.bits = s.bits.filter((m) => {
      m.t -= dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const b = hitAt(m.x, m.y);
      if (b && b.id !== m.from) { if (!b.solid) damage(b, 1, m.x, m.y); return false; }
      return m.t > 0;
    });
    // Boss shots: a timed swing sends them back.
    s.shots = s.shots.filter((m) => {
      if (m.dead) { ev('pop', { x: m.x, y: m.y }); return false; }
      m.t += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < m.r || m.x > W - m.r) { m.vx *= -1; m.x = clamp(m.x, m.r, W - m.r); }
      if (m.y < 0.3 && m.vy < 0 && !m.back) m.vy *= -1;
      if (m.back) {
        const b = s.boss;
        if (!b || b.dead) {
          m.vx = 0;
          m.vy = -20;
          if (!hitAt(m.x, m.y)) return m.y > 0;
          explode(m.x, m.y, 1.3, 2);
          return false;
        }
        const a = Math.atan2(b.y - m.y, b.x - m.x);
        m.vx = Math.cos(a) * 17;
        m.vy = Math.sin(a) * 17;
        if (Math.hypot(b.x - m.x, b.y - m.y) < b.r + m.r) { hurtBoss(3, m.x, m.y); return false; }
        return true;
      }
      if (m.vy > 0 && overPad(m.x, m.y, m.r)) {
        if (s.t - s.swingT < smashWindow() + 0.08) {
          m.back = true;
          s.glanz = Math.min(1, s.glanz + 0.08);
          addScore(80);
          ev('return', { x: m.x, y: m.y });
          return true;
        }
        hurtPad(m.x, m.y);
        return false;
      }
      return m.y < H + 1;
    });
    s.lasers = s.lasers.filter((l) => {
      l.t += dt;
      const on = l.t > l.warn;
      if (on && !l.on) { l.on = true; ev('laser', { x: l.x }); }
      if (on && l.t < l.warn + l.fire * 0.7 && Math.abs(l.x - pad.x) < pad.w / 2 + l.w / 2 - 0.12 && !l.hit) { l.hit = true; hurtPad(l.x, padY); }
      return l.t < l.warn + l.fire;
    });
  }

  s.hurtBoss = hurtBoss;
  serve();
  return s;
}

/** Three upgrades to choose from (ids), never one that is already full. */
export function offerUpgrades(ups, rand, lives = 3) {
  const list = Object.keys(UPGRADES).filter((id) => (ups[id] || 0) < UPGRADES[id].max && !(id === 'letzte' && lives < 2));
  const out = [];
  while (out.length < 3 && list.length) out.push(list.splice(Math.floor(rand() * list.length), 1)[0]);
  return out;
}
