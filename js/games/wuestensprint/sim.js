// Wüstensprint: rules only, no DOM. Height y points up, ground level is 0, one metre is 10 units.
// Everything that moves in the world is a function of the runner's x. That keeps patterns fair at any
// speed and lets the check script search through a run without copying the world.

export const DT = 1 / 120;

export const R = {
  G_UP: 2350,
  G_DOWN: 2750,
  JUMP: 770, // 126 units high, 0.63 s in the air
  CUT: 2.7, // extra gravity after letting go early
  COYOTE: 0.11,
  BUFFER: 0.13,
  FLAP: 340, // second press in the air: one beat with the ears, then glide while held
  GLIDE_FALL: 115,
  GLIDE_MAX: 0.75,
  LIFT: 300, // climbing speed inside an updraft
  FAST: 5200,
  STOMP: 660,
  SPRING: 1010,
  SLIDE_MIN: 0.36,
  SLIDE_MAX: 0.95,
  BOOST_MAX: 0.2,
  W: 12, // half width of the runner
  H: 42,
  H_SLIDE: 20,
  LEDGE: 20, // missing an edge by this much still counts as landed
};

const smooth = (k) => k * k * (3 - 2 * k);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---- World ---- */

export function createWorld(speedAt) {
  return { spans: [], ents: [], end: -4000, speedAt, goal: Infinity, scenes: [], check: null, serial: 0 };
}

export function spanIndex(w, x) {
  const s = w.spans;
  let lo = 0;
  let hi = s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid].a <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function spanY(s, x) {
  if (s.ya === s.yb) return s.ya;
  return s.ya + (s.yb - s.ya) * smooth(clamp((x - s.a) / (s.b - s.a), 0, 1));
}

/** Ground height at x, or null above a gap or water. */
export function groundAt(w, x) {
  const s = w.spans[spanIndex(w, x)];
  return s.k === 'g' ? spanY(s, x) : null;
}

/** Ground height for drawing and placing: gaps are interpolated between their edges. */
export const levelAt = (w, x) => spanY(w.spans[spanIndex(w, x)], x);

export function slopeAt(w, x) {
  const s = w.spans[spanIndex(w, x)];
  if (s.k !== 'g' || s.ya === s.yb) return 0;
  const k = clamp((x - s.a) / (s.b - s.a), 0, 1);
  return ((s.yb - s.ya) * 6 * k * (1 - k)) / (s.b - s.a);
}

/* Entity categories: haz (deadly box), over (slide below), jar (slide or stomp breaks it), foe (stomp),
   block (walkable top, deadly side), plat (one-way), spring, up (updraft), wind, item. */

/** Centre x and bottom y of a moving foe when the runner is at px. It is at (e.x, e.y) when they meet. */
export function foePos(e, px) {
  const d = clamp(e.x - px, -500, 900);
  const x = e.x + d * (e.rush || 0);
  let y = e.y;
  if (e.path === 'swoop') y += 95 * (1 - Math.exp(-Math.max(0, d) / 210)) + Math.max(0, -d) * 0.5;
  else if (e.path === 'bob') y += Math.sin(d / 75) * 16;
  else if (e.path === 'hop') y += Math.abs(Math.sin(d / 95)) * 62;
  return [x, y];
}

/** Top of a platform or block at x. */
export function topAt(e, x) {
  if (!e.sag) return e.y;
  const u = clamp((x - e.x) / e.w, 0, 1);
  return e.y - e.sag * 4 * u * (1 - u);
}

/* ---- Runner ---- */

export function createRunner(x = 0, hp = 1) {
  return {
    x, y: 0, vy: 0, v: 0, t: 0,
    ground: true, on: null, coyote: 0, buffer: 0,
    cut: false, // the current rise came from a jump and may be shortened
    flap: true, gliding: false, glide: R.GLIDE_MAX,
    sliding: false, slide: 0, downLock: false,
    boost: 0, slow: 0, inv: 0, hp, dead: null, won: false,
    combo: 0, ei: 0, done: null, trial: false, pad: 0,
  };
}

const isDone = (p, e) => {
  if (!p.trial) return e.done;
  for (let c = p.done, n = 0; c && n < 30; c = c.next, n++) if (c.id === e.id) return true;
  return false;
};
const setDone = (p, e) => {
  if (p.trial) p.done = { id: e.id, next: p.done };
  else e.done = true;
};

function hurt(p, why, ev) {
  if (p.inv > 0 || p.dead) return false;
  p.hp -= 1;
  p.boost = 0;
  p.combo = 0;
  ev?.push(['hit', why]);
  if (p.hp <= 0) p.dead = why;
  else {
    p.inv = 1.5;
    p.slow = 0.8;
  }
  return true;
}

/** Fell into a gap: the wind throws the fox back up as long as there is scarf left. */
function pit(p, why, ev) {
  p.inv = 0;
  hurt(p, why, ev);
  if (p.dead) return;
  p.y = Math.max(p.y, -70);
  p.vy = 1180;
  p.cut = false;
  p.flap = true;
  p.glide = R.GLIDE_MAX;
  p.ground = false;
  p.on = null;
  p.inv = 2;
  p.slow = 0;
}

function land(p, y, on, ev) {
  const impact = -p.vy;
  p.y = y;
  p.vy = 0;
  if (!p.ground) ev?.push(['land', impact]);
  p.ground = true;
  p.on = on;
  p.flap = true;
  p.glide = R.GLIDE_MAX;
  p.gliding = false;
  p.combo = 0;
}

function launch(p, vy, cut) {
  p.vy = vy;
  p.ground = false;
  p.on = null;
  p.coyote = 0;
  p.cut = cut;
  p.gliding = false;
  p.sliding = false;
  p.flap = true;
  p.glide = R.GLIDE_MAX;
}

/**
 * One step. inp: { press (edge, consumed here), held, down }.
 * ev collects [name, data] for effects: jump flap land slide stomp spring jar item hit.
 */
export function step(w, p, inp, dt, ev) {
  if (p.dead || p.won) return;
  p.t += dt;
  if (p.inv > 0) p.inv -= dt;
  if (p.slow > 0) p.slow -= dt;
  p.boost = Math.max(0, p.boost - dt * 0.06);

  const ents = w.ents;
  while (p.ei < ents.length && ents[p.ei].x + (ents[p.ei].w || 0) < p.x - 160) p.ei += 1;

  // Zones and the ceiling above a slide
  let wind = 1;
  let updraft = null;
  let covered = false;
  for (let i = p.ei; i < ents.length; i++) {
    const e = ents[i];
    if (e.x > p.x + 60) break;
    if (e.c === 'wind') {
      const k = Math.min(p.x - e.x, e.x + e.w - p.x) / 60;
      if (k > 0) wind = 1 + (e.f - 1) * Math.min(1, k);
    } else if (e.c === 'up') {
      if (p.x > e.x && p.x < e.x + e.w && p.y < e.y + e.h) updraft = e;
    } else if (e.c === 'over') {
      if (p.x + R.W + 4 > e.x && p.x - R.W - 2 < e.x + e.w) covered = true;
    }
  }

  // Input
  if (!inp.down) p.downLock = false;
  if (inp.press) {
    inp.press = false;
    p.buffer = R.BUFFER;
  }
  p.coyote = p.ground ? R.COYOTE : p.coyote - dt;
  if (p.buffer > 0) {
    p.buffer -= dt;
    if (p.coyote > 0 && !(p.sliding && covered)) {
      launch(p, R.JUMP, true);
      p.buffer = 0;
      ev?.push(['jump']);
    } else if (!p.ground && p.flap && inp.held) {
      // Just above the ground the press means the next jump, not a beat with the ears.
      const g = groundAt(w, p.x + p.v * 0.08);
      const near = p.vy < 0 && g !== null && p.y - g < Math.max(14, -p.vy * 0.085);
      if (!near) {
        p.flap = false;
        p.gliding = true;
        p.cut = false;
        p.vy = Math.max(p.vy, R.FLAP);
        p.buffer = 0;
        ev?.push(['flap']);
      }
    }
  }

  // Slide
  if (p.sliding) {
    p.slide += dt;
    const over = p.slide >= R.SLIDE_MIN && (!inp.down || p.slide >= R.SLIDE_MAX);
    if (!p.ground) p.sliding = false;
    else if (over && !covered) {
      p.sliding = false;
      p.downLock = true;
    }
  } else if (inp.down && p.ground && !p.downLock) {
    p.sliding = true;
    p.slide = 0;
    ev?.push(['slide']);
  }

  // Forward
  if (p.ground && !p.on) {
    const s = slopeAt(w, p.x);
    if (p.sliding && s < -0.1) p.boost = Math.min(R.BOOST_MAX, p.boost - s * dt * 1.6);
  }
  p.v = w.speedAt(p.x) * (1 + p.boost) * wind * (1 - 0.35 * clamp(p.slow / 0.5, 0, 1));
  const x0 = p.x;
  const y0 = p.y;
  p.x += p.v * dt;

  // Up and down
  if (p.ground) {
    if (p.on) {
      if (p.x - R.W * 0.5 > p.on.x + p.on.w) {
        p.ground = false;
        p.on = null;
      } else p.y = topAt(p.on, p.x);
    }
    if (p.ground && !p.on) {
      const g = groundAt(w, p.x);
      if (g === null) p.ground = false;
      else p.y = g;
    }
    if (!p.ground) {
      p.vy = 0;
      p.cut = false;
    }
  } else {
    if (p.gliding && (!inp.held || inp.down)) p.gliding = false;
    if (updraft && inp.held && !inp.down && (p.gliding || p.vy < 60)) {
      p.gliding = true;
      p.flap = false;
      p.glide = R.GLIDE_MAX;
      p.cut = false;
      p.vy += clamp(R.LIFT - p.vy, -2400 * dt, 2400 * dt);
    } else if (p.gliding && p.vy <= -R.GLIDE_FALL) {
      p.vy = -R.GLIDE_FALL;
      p.glide -= dt;
      if (p.glide <= 0) p.gliding = false;
    } else {
      let g = p.vy > 0 ? R.G_UP : R.G_DOWN;
      if (p.vy > 0 && p.cut && !inp.held) g *= R.CUT;
      if (p.gliding) g *= 0.72;
      if (inp.down) g += R.FAST;
      p.vy = Math.max(-1500, p.vy - g * dt);
    }
    p.y += p.vy * dt;
  }

  // Ground
  const idx = spanIndex(w, p.x);
  const span = w.spans[idx];
  if (span.k === 'g') {
    const g = spanY(span, p.x);
    if (!p.ground && p.y <= g && p.vy <= 0) {
      const from = groundAt(w, x0);
      const wall = from === null && y0 < g - R.LEDGE - 6;
      if (wall) return pit(p, 'edge', ev);
      land(p, g, null, ev);
    } else if (!p.ground && p.y < g - 2) p.y = g; // rising along a slope
  } else {
    const depth = spanY(span, p.x) - p.y;
    if (span.k === 'water' ? depth > 34 : depth > 210) return pit(p, span.k === 'water' ? 'water' : 'pit', ev);
  }

  // Things
  const h = p.sliding ? R.H_SLIDE : R.H;
  const pad = p.pad; // the check script plays with a larger body
  const l = p.x - R.W - pad;
  const r = p.x + R.W + pad;
  for (let i = p.ei; i < ents.length; i++) {
    const e = ents[i];
    if (e.x > p.x + 120) break;
    if (isDone(p, e)) continue;
    const c = e.c;
    if (c === 'plat' || c === 'block') {
      if (p.x + R.W * 0.5 < e.x || p.x - R.W * 0.5 > e.x + e.w) continue;
      const top = topAt(e, p.x);
      if (p.on === e) continue;
      if (!p.ground || p.y < top) {
        const before = y0 >= topAt(e, x0) - (c === 'block' ? R.LEDGE : 7);
        if (p.vy <= 0 && p.y <= top && before) {
          if (p.ground && c === 'plat') continue;
          land(p, top, e, ev);
          continue;
        }
      }
      if (c === 'block' && p.y < top - R.LEDGE && p.y + h > e.base && r > e.x && l < e.x + e.w) {
        if (p.inv > 0) land(p, top, e, null);
        else if (hurt(p, 'block', ev) && !p.dead) land(p, top, e, null);
      }
    } else if (c === 'haz') {
      if (r > e.x && l < e.x + e.w && p.y - pad < e.y + e.h && p.y + h > e.y) hurt(p, e.k, ev);
    } else if (c === 'over') {
      if (r > e.x && l < e.x + e.w && p.y + h + pad > e.y && p.y < e.y + e.h) hurt(p, e.k, ev);
    } else if (c === 'jar') {
      if (r + 3 > e.x && l - 3 < e.x + e.w && p.y < e.y + e.h && p.y + h > e.y) {
        const stomp = !p.ground && p.vy < 0 && p.y > e.y + e.h * 0.4;
        if (p.sliding || stomp) {
          setDone(p, e);
          ev?.push(['jar', e]);
          if (stomp) bounce(p, inp, e, ev);
        } else if (hurt(p, 'jar', ev)) setDone(p, e);
      }
    } else if (c === 'foe') {
      const [ex, ey] = foePos(e, p.x);
      const half = e.w * 0.5;
      if (p.x + R.W > ex - half - 5 && p.x - R.W < ex + half + 5 && !p.ground && p.vy < 0
        && p.y <= ey + e.h && p.y + 6 > ey + e.h * 0.35 && !e.hard) {
        setDone(p, e);
        ev?.push(['stomp', e, ex, ey]);
        bounce(p, inp, e, ev);
      } else if (r - 3 > ex - half && l + 3 < ex + half && p.y - pad < ey + e.h * 0.8 && p.y + h + pad > ey + 3) {
        if (hurt(p, e.k, ev)) setDone(p, e);
      }
    } else if (c === 'spring') {
      if (p.x + 8 > e.x && p.x - 8 < e.x + e.w && p.y < e.y + e.h && p.y > e.y - 14 && p.vy <= 0) {
        setDone(p, e);
        p.y = Math.max(p.y, e.y);
        launch(p, e.p, false);
        ev?.push(['spring', e]);
      }
    } else if (c === 'item') {
      const dx = e.x - p.x;
      const dy = e.y - (p.y + h * 0.5);
      const reach = e.k === 'rose' ? 38 : 32;
      if (dx * dx + dy * dy < reach * reach) {
        if (p.trial) {
          if (e.k === 'rose') {
            setDone(p, e);
            p.roses = (p.roses || 0) + 1;
          }
        } else {
          setDone(p, e);
          ev?.push(['item', e]);
        }
      }
    }
    if (p.dead) return;
  }

  if (p.x >= w.goal && p.ground) p.won = true;
}

function bounce(p, inp, e, ev) {
  p.combo += 1;
  const combo = p.combo;
  launch(p, inp.held ? R.JUMP : R.STOMP, false);
  p.combo = combo;
  p.boost = Math.min(R.BOOST_MAX, p.boost + 0.1);
}
