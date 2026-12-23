// Rules of Cyber Duel: table, puck, mallets and computer players. x runs from goal to goal, y across. No DOM.
export const DT = 1 / 120;
export const L = 17; // length and width of the playing field
export const B = 9.6;
export const HX = L / 2;
export const HY = B / 2;
export const PR = 0.44; // puck
export const MR = 0.74; // mallet
export const VMAX = 25;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** field/line: colours; goal: half width; bump: round posts; disc: turning plates; tilt: the table sways; slide: goals wander; bars: moving blocks */
export const TABLES = [
  { n: 'Küchentisch', field: '#7fe0b4', line: '#fff3e0', room: '#ee4128', goal: 1.8, drag: 0.16, items: 1 },
  { n: 'Flipper', field: '#8fe3a4', line: '#fff3e0', room: '#f25a2c', goal: 1.8, drag: 0.14, bump: [[0, -2.6, 0.62], [0, 2.6, 0.62]] },
  { n: 'Kipptisch', field: '#69d3b1', line: '#fff3e0', room: '#e23a34', goal: 2.1, drag: 0.12, tilt: 5.5 },
  { n: 'Plattenteller', field: '#93e0c6', line: '#16336e', room: '#ef4a22', goal: 2, drag: 0.14, disc: [[0, 0, 2.1, 3.4]] },
  { n: 'Eisbahn', field: '#c4f3e4', line: '#2b8f7c', room: '#dd3226', goal: 1.65, drag: 0.02, bounce: 1, bump: [[-3.4, 0, 0.4], [3.4, 0, 0.4]] },
  { n: 'Doppeldecker', field: '#7bdc9b', line: '#fff3e0', room: '#f0522e', goal: 1.7, drag: 0.14, pucks: 2 },
  { n: 'Schiebetor', field: '#74d6bf', line: '#fff3e0', room: '#e53d2a', goal: 1.8, drag: 0.12, slide: 2.3, disc: [[0, -3.1, 1.1, -5], [0, 3.1, 1.1, 5]] },
  { n: 'Meistertisch', field: '#5fcfa2', line: '#ffd45c', room: '#c92a1e', goal: 1.7, drag: 0.1, items: 1, bars: [[0, 2.7, 0.45, 1.5, 0.9]], bump: [[-3.6, -3, 0.45], [3.6, 3, 0.45], [-3.6, 3, 0.45], [3.6, -3, 0.45]] },
];

// speed: top speed, react: seconds behind, err: aiming error, hit: strength, bank: how often over the rail,
// rush: how far it comes out, spin: slice, calm: seconds it waits with the puck
export const RIVALS = [
  { n: 'Toni Tomate', t: 'Steht gern im Tor und schaut zu', col: '#e8412a', band: '#7fe0b4', speed: 7.5, react: 0.26, err: 0.5, hit: 9.5, bank: 0.05, rush: 0.2, spin: 0, calm: 0.7, look: 'blatt' },
  { n: 'Mimi Minze', t: 'Spielt am liebsten über die Bande', col: '#35b88a', band: '#fff3e0', speed: 8.5, react: 0.23, err: 0.42, hit: 11, bank: 0.85, rush: 0.4, spin: 0.2, calm: 0.5, look: 'zopf' },
  { n: 'Kugel-Kalle', t: 'Langsam, aber breit wie ein Schrank', col: '#8a5cc7', band: '#ffb321', speed: 6.5, react: 0.26, err: 0.55, hit: 14, bank: 0.2, rush: 0.35, spin: 0, calm: 0.4, size: 1.28, look: 'bart' },
  { n: 'Zwirbel-Zoe', t: 'Jeder Schuss dreht sich', col: '#ef6fa8', band: '#16336e', speed: 9.5, react: 0.21, err: 0.42, hit: 12, bank: 0.35, rush: 0.5, spin: 1, calm: 0.35, look: 'locke' },
  { n: 'Blitz-Britta', t: 'Stürmt sofort nach vorn', col: '#f28a1c', band: '#16336e', speed: 14, react: 0.17, err: 0.42, hit: 14, bank: 0.1, rush: 1, spin: 0.2, calm: 0, look: 'blitz' },
  { n: 'Doppel-Dora', t: 'Behält zwei Pucks im Blick', col: '#2aa7c9', band: '#e8412a', speed: 12, react: 0.16, err: 0.32, hit: 13, bank: 0.4, rush: 0.4, spin: 0.3, calm: 0.2, look: 'brille' },
  { n: 'Schatten-Sven', t: 'Deckt jede Ecke und kontert', col: '#3d4660', band: '#7fe0b4', speed: 12, react: 0.16, err: 0.36, hit: 15.5, bank: 0.35, rush: 0.1, spin: 0.5, calm: 0.3, look: 'maske' },
  { n: 'Meister Rumms', t: 'Seit zwölf Jahren ungeschlagen', col: '#1f56c4', band: '#ffb321', speed: 17, react: 0.09, err: 0.17, hit: 18, bank: 0.45, rush: 0.6, spin: 0.6, calm: 0.1, look: 'krone' },
];
export const DIFFS = {
  leicht: { name: 'Leicht', k: 0.78, text: 'Gegner sind langsamer und zielen schlechter' },
  normal: { name: 'Normal', k: 1, text: 'Gegner spielen, wie sie es können' },
  schwer: { name: 'Schwer', k: 1.25, text: 'Schneller, härter, genauer' },
};
/** Strength of a rival at a difficulty; also used to make the endless opponent grow. */
export const skill = (r, k) => ({ ...r, speed: r.speed * k, react: r.react / k ** 1.4, err: r.err / k ** 1.3, hit: Math.min(21, r.hit * (0.6 + 0.4 * k)) });

const mallet = (side, r = MR) => ({ x: side ? HX - 2 : 2 - HX, y: 0, vx: 0, vy: 0, tx: side ? HX - 2 : 2 - HX, ty: 0, r, base: r, big: 0, smash: 0, cool: 0, cap: 34, score: 0 });

export const goalShift = (table, side, t) => (table.slide ? Math.sin(t * 0.8 + side * 2) * table.slide : 0);
export const barAt = (b, t) => [b[0], Math.sin(t * b[4]) * b[1]];

export function createMatch({ table = 0, goals = 5, sizes = [1, 1], rand = Math.random } = {}) {
  // the goals open slowly while nobody scores
  const T = { ...TABLES[table] };
  const width = T.goal;
  let dry = 0;
  const s = { table, T, t: 0, state: 'play', goals, m: [mallet(0, MR * sizes[0]), mallet(1, MR * sizes[1])], pucks: [], item: null, itemT: 5, serve: 1.6, to: rand() < 0.5 ? 0 : 1, winner: -1, ev: [], rally: 0, id: 0, overT: 0 };
  s.emit = (k, p) => s.ev.push({ k, ...p });
  s.spawn = (to, y = 0) => { const dir = to ? 1 : -1; const p = { id: ++s.id, x: dir * 1.2, y, vx: dir * 2.4, vy: (rand() - 0.5) * 2, spin: 0, last: to ? 0 : 1, stay: 0 }; s.pucks.push(p); s.emit('serve', { to }); return p; };

  /** Click, tap or space: a short burst that turns the next touch into a hard shot. */
  s.smash = (side) => { const m = s.m[side]; if (m.cool > 0 || s.state !== 'play') return false; m.smash = 0.26; m.cool = 0.8; s.emit('swing', { side }); return true; };

  s.step = () => {
    const dt = DT;
    s.t += dt;
    if (s.state === 'over') { s.overT += dt; }
    s.m.forEach((m, i) => moveMallet(m, i, dt));
    if (s.state !== 'play') return;
    if (s.serve > 0) {
      s.serve -= dt;
      if (s.serve <= 0) { s.spawn(s.to, T.pucks > 1 ? -1.6 : 0); if (T.pucks > 1) s.spawn(1 - s.to, 1.6); }
      return;
    }
    dry += dt;
    if (!s.golden && s.t > 210) { s.golden = true; s.goals = Math.max(s.m[0].score, s.m[1].score) + 1; s.emit('golden', { even: s.m[0].score === s.m[1].score }); }
    T.goal += (Math.min(3.6, width + Math.max(0, dry - 10) * 0.09) - T.goal) * Math.min(1, dt * 3);
    if (T.items) {
      if (!s.item) { s.itemT -= dt; if (s.itemT <= 0) { const r = rand(); s.item = { kind: r < 0.4 ? 'gross' : r < 0.75 ? 'puck' : 'turbo', x: (rand() - 0.5) * 5, y: (rand() - 0.5) * 6 }; s.itemT = 8; s.emit('item', {}); } } else {
        for (const p of s.pucks) if (Math.hypot(p.x - s.item.x, p.y - s.item.y) < 0.62 + PR) {
          const k = s.item.kind;
          s.emit('take', { kind: k, x: s.item.x, y: s.item.y, side: p.last });
          s.item = null;
          if (k === 'gross') s.m[p.last].big = 9;
          else if (k === 'turbo') { const v = Math.hypot(p.vx, p.vy) || 1; p.vx *= 20 / v; p.vy *= 20 / v; p.hot = 0.7; } else if (s.pucks.length < 3) { const q = s.spawn(p.last ? 0 : 1, p.y); q.x = p.x; q.vx = p.vx; q.vy = -p.vy + 3; q.last = p.last; }
          break;
        }
      }
    }
    for (const p of [...s.pucks]) {
      const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * dt / 0.09));
      for (let i = 0; i < n && !p.gone; i++) {
        stepPuck(p, T, s.t, dt / n, s.emit);
        for (let k = 0; k < 2; k++) hitMallet(p, s.m[k], k, s);
        const side = p.x > HX + 0.75 ? 1 : p.x < -HX - 0.75 ? 0 : -1;
        if (side >= 0) goal(1 - side, p);
      }
      if (p.gone || s.state !== 'play') continue;
      p.hot = Math.max(0, (p.hot || 0) - dt);
      // nobody may sit on the puck
      const half = p.x < 0 ? 0 : 1;
      p.stay = p.half === half ? (p.stay || 0) + dt : 0;
      p.half = half;
      if (p.stay > 7) { p.stay = 0; const d = half ? -1 : 1; p.vx = d * 9; p.vy = (rand() - 0.5) * 6; s.emit('wind', { x: p.x, y: p.y }); }
    }
  };

  function goal(scorer, p) {
    p.gone = true;
    s.pucks.splice(s.pucks.indexOf(p), 1);
    s.m[scorer].score += 1;
    s.rally = 0;
    dry = 0;
    s.emit('goal', { side: scorer, x: p.x, y: p.y });
    if (s.m[scorer].score >= s.goals) { s.state = 'over'; s.winner = scorer; s.pucks = []; s.item = null; s.emit('over', { side: scorer }); return; }
    if (!s.pucks.length) { s.serve = 1.5; s.to = 1 - scorer; }
  }
  return s;
}

/** A mallet runs after its target, inside its own half. The guest's screen uses the same function. */
export function moveMallet(m, side, dt) {
  m.smash = Math.max(0, m.smash - dt);
  m.cool = Math.max(0, m.cool - dt);
  m.big = Math.max(0, m.big - dt);
  m.r += ((m.big > 0 ? m.base * 1.4 : m.base) - m.r) * Math.min(1, dt * 10);
  const lo = side ? m.r * 0.5 : -HX + m.r;
  const hi = side ? HX - m.r : -m.r * 0.5;
  const tx = clamp(m.tx, lo, hi);
  const ty = clamp(m.ty, -HY + m.r, HY - m.r);
  let vx = (tx - m.x) * 26;
  let vy = (ty - m.y) * 26;
  const v = Math.hypot(vx, vy);
  if (v > m.cap) { vx *= m.cap / v; vy *= m.cap / v; }
  const x = clamp(m.x + vx * dt, lo, hi);
  const y = clamp(m.y + vy * dt, -HY + m.r, HY - m.r);
  m.vx += ((x - m.x) / dt - m.vx) * 0.35;
  m.vy += ((y - m.y) / dt - m.vy) * 0.35;
  m.x = x;
  m.y = y;
}

/** One puck without mallets; also used for the prediction on the guest's screen. */
export function stepPuck(p, T, t, dt, emit = null) {
  const v = Math.hypot(p.vx, p.vy);
  if (v > 0.01) {
    // spin bends the path without changing the pace
    const k = p.spin * 0.55 * dt * Math.min(1, v / 8);
    const c = Math.cos(k);
    const q = Math.sin(k);
    [p.vx, p.vy] = [p.vx * c - p.vy * q, p.vx * q + p.vy * c];
  }
  p.spin *= 1 - 0.75 * dt;
  const f = 1 - T.drag * dt - (v > 18 ? 0.5 * dt : 0);
  p.vx *= f;
  p.vy *= f;
  if (T.tilt) p.vy += Math.sin(t * 0.9) * T.tilt * dt;
  for (const [x, y, r, w] of T.disc || []) {
    const dx = p.x - x;
    const dy = p.y - y;
    if (dx * dx + dy * dy < r * r) { p.vx += (-dy * w - p.vx * 0.25) * dt * 1.5; p.vy += (dx * w - p.vy * 0.25) * dt * 1.5; }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const e = T.bounce ? 0.98 : 0.92;
  const rail = (x, y) => { if (emit && Math.hypot(p.vx, p.vy) > 1.5) emit('rail', { x, y, v: Math.hypot(p.vx, p.vy) }); };
  if (p.y < -HY + PR && p.vy < 0) { p.y = -HY + PR; p.vy *= -e; p.vx += p.spin * 0.5; p.spin *= 0.6; rail(p.x, -HY); }
  if (p.y > HY - PR && p.vy > 0) { p.y = HY - PR; p.vy *= -e; p.vx -= p.spin * 0.5; p.spin *= 0.6; rail(p.x, HY); }
  for (const side of [0, 1]) {
    const d = side ? 1 : -1;
    if (p.x * d < HX - PR) continue;
    const g = goalShift(T, side, t);
    const off = p.y - g;
    if (Math.abs(off) < T.goal - PR * 0.45) {
      if (p.x * d > HX && Math.abs(off) > T.goal - PR) p.vy = -Math.sign(off) * Math.abs(p.vy);
      continue; // in the mouth of the goal
    }
    if (p.x * d > HX) { p.y = g + Math.sign(off) * (T.goal - PR); p.vy = -Math.sign(off) * Math.abs(p.vy); continue; }
    if (p.vx * d > 0) { p.x = d * (HX - PR); p.vx *= -e; p.spin *= 0.6; rail(d * HX, p.y); }
  }
  for (const [x, y, r] of T.bump || []) {
    const dx = p.x - x;
    const dy = p.y - y;
    const l = Math.hypot(dx, dy) || 1;
    if (l > r + PR) continue;
    const nx = dx / l;
    const ny = dy / l;
    p.x = x + nx * (r + PR);
    p.y = y + ny * (r + PR);
    const vn = p.vx * nx + p.vy * ny;
    if (vn < 0) { const push = -2 * vn + 1.8; p.vx += nx * push; p.vy += ny * push; if (emit) emit('bump', { x, y }); }
  }
  for (const b of T.bars || []) {
    const [x, y] = barAt(b, t);
    const nx0 = clamp(p.x, x - b[2], x + b[2]);
    const ny0 = clamp(p.y, y - b[3], y + b[3]);
    const dx = p.x - nx0;
    const dy = p.y - ny0;
    const l = Math.hypot(dx, dy);
    if (l >= PR || l === 0) continue;
    const nx = dx / l;
    const ny = dy / l;
    p.x = nx0 + nx * PR;
    p.y = ny0 + ny * PR;
    const vn = p.vx * nx + p.vy * ny;
    if (vn < 0) { p.vx -= 1.92 * vn * nx; p.vy -= 1.92 * vn * ny; if (emit) emit('rail', { x: p.x, y: p.y, v: -vn }); }
  }
  const w = Math.hypot(p.vx, p.vy);
  if (w > VMAX) { p.vx *= VMAX / w; p.vy *= VMAX / w; }
}

export function hitMallet(p, m, side, s = null) {
  const dx = p.x - m.x;
  const dy = p.y - m.y;
  const l = Math.hypot(dx, dy) || 0.001;
  const reach = m.r + PR;
  if (l >= reach) return false;
  const nx = dx / l;
  const ny = dy / l;
  p.x = m.x + nx * reach;
  p.y = m.y + ny * reach;
  // squeezed against the rail: the mallet gives way
  const over = Math.abs(p.y) - (HY - PR);
  if (over > 0) { p.y -= Math.sign(p.y) * over; m.y -= Math.sign(p.y) * over * 0.6; }
  if (Math.abs(p.x) > HX - PR && Math.abs(p.y) > 1.2) { const o = Math.abs(p.x) - (HX - PR); p.x -= Math.sign(p.x) * o; m.x -= Math.sign(p.x) * o * 0.6; }
  const rvx = p.vx - m.vx;
  const rvy = p.vy - m.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return false;
  const hard = m.smash > 0;
  const vt = -rvx * ny + rvy * nx;
  p.vx -= 1.78 * vn * nx;
  p.vy -= 1.78 * vn * ny;
  p.spin = clamp(p.spin * 0.4 - vt * 0.17, -3.2, 3.2);
  let v = Math.hypot(p.vx, p.vy);
  if (hard) { const w = Math.min(VMAX, Math.max(16, v * 1.35)); p.vx = p.vx * 0.35 + nx * w; p.vy = p.vy * 0.35 + ny * w; v = Math.hypot(p.vx, p.vy); p.hot = 0.8; m.smash = 0; }
  const top = hard ? VMAX : 21;
  if (v > top) { p.vx *= top / v; p.vy *= top / v; v = top; }
  p.last = side;
  p.stay = Math.min(p.stay || 0, 6);
  if (s) { if (v > 3) s.rally += 1; if (v > 1.4) s.emit('hit', { x: p.x - nx * PR, y: p.y - ny * PR, v, hard, side }); }
  return true;
}

/** Computer player for one side. */
export function createBot(s, side, c, rand = Math.random) {
  const seen = [];
  const d = side ? -1 : 1; // direction of attack
  const m = s.m[side];
  m.cap = c.speed;
  let plan = { aim: 0, bank: 0, wait: 0, err: 0 };
  let hold = 0;
  let strike = 0;
  const think = () => { plan = { aim: (rand() - 0.5) * 2 * (s.T.goal * 0.7), bank: rand() < c.bank ? (rand() < 0.5 ? 1 : -1) : 0, wait: c.calm * (0.4 + rand()), err: (rand() - 0.5) * 2 * c.err }; };
  think();
  return () => {
    seen.push(s.pucks.map((p) => ({ ...p })));
    const lag = Math.round(c.react / DT);
    if (seen.length > lag + 1) seen.shift();
    const list = seen[0];
    const home = -d * (HX - 1.5 - c.rush * 1.2);
    const gy = goalShift(s.T, side, s.t);
    if (s.state !== 'play' || !list.length) { m.tx = home; m.ty = gy + Math.sin(s.t * 1.3) * 0.5; m.cap = c.speed * 0.5; return; }
    // the most dangerous puck
    let p = null;
    let worst = -1e9;
    for (const q of list) { const threat = -d * q.x + (-d * q.vx) * 0.35; if (threat > worst) { worst = threat; p = q; } }
    m.cap = c.speed;
    const mine = p.x * -d > 0.1;
    const v = Math.hypot(p.vx, p.vy);
    const incoming = p.vx * -d > 1;
    if (strike > 0) {
      strike -= DT;
      m.cap = c.hit;
      m.tx = m.x + plan.dx * 2;
      m.ty = m.y + plan.dy * 2;
      if (m.x * d > -0.6 || strike <= 0) { strike = 0; think(); hold = 0; }
      return;
    }
    if (mine && (v < 7.5 || !incoming)) {
      hold += DT;
      // stand behind the puck on the line to the target, then push through it
      const lead = c.react * 0.8;
      const px = p.x + p.vx * lead;
      const py = clamp(p.y + p.vy * lead, -HY + PR, HY - PR);
      const gx = d * HX;
      const ogy = goalShift(s.T, 1 - side, s.t + 0.5) + plan.aim;
      const ty = plan.bank ? plan.bank * (2 * HY - PR * 2) - ogy : ogy;
      const a = Math.atan2(ty - py, gx - px) + plan.err * 0.16;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const back = 1.35 + m.r * 0.4;
      let sx = px - ux * back;
      let sy = py - uy * back;
      const behind = (px - m.x) * d;
      if (behind < 0.2) { sx = px - d * (back + 0.4); sy = py + (m.y > py ? 1 : -1) * (Math.abs(m.y - py) < 1.3 ? 1.5 : 0.2); }
      m.tx = sx;
      m.ty = sy;
      if (behind > 0.4 && Math.hypot(m.x - sx, m.y - sy) < 0.5 && hold > plan.wait) {
        strike = 0.34;
        plan.dx = ux;
        plan.dy = uy + (c.spin ? (rand() - 0.5) * c.spin * 0.5 : 0);
        if (rand() < 0.25 + c.rush * 0.3 && c.hit > 12) s.smash(side);
      }
      return;
    }
    hold = 0;
    // defend: where will it cross my line?
    let ty = gy;
    if (incoming) {
      const line = home;
      let y = p.y + ((line - p.x) / p.vx) * p.vy;
      const span = 2 * (HY - PR);
      y = ((y + HY - PR) % (2 * span) + 2 * span) % (2 * span);
      y = (y > span ? 2 * span - y : y) - (HY - PR);
      ty = clamp(y + plan.err, gy - s.T.goal - 0.6, gy + s.T.goal + 0.6);
      m.tx = home;
    } else {
      ty = gy + clamp(p.y * 0.45, -s.T.goal * 0.7, s.T.goal * 0.7) + plan.err * 0.5;
      m.tx = home + d * c.rush * 1.6 * (p.x * d > 2 ? 1 : 0);
      m.cap = c.speed * 0.7;
      if (rand() < DT * 1.5) think();
    }
    m.ty = ty;
  };
}
