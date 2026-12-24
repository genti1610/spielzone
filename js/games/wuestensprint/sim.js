// Rules of Sandline: one button, a runner, a course. No DOM. Units: metres and seconds, y points up, 0 is the ground.
export const DT = 1 / 120;
export const RUN = { w: 0.46, h: 1.48, jump: 17, up: 50, cut: 150, fall: 62, tap: 0.07, buffer: 0.12, slow: 11, fast: 26, ramp: 3000 };

/** Pace at a place: rises all the time, quickly at first. Depends on the distance only, so it is the same for everybody. */
export const paceAt = (x) => RUN.slow + (RUN.fast - RUN.slow) * (1 - Math.exp(-Math.max(0, x) / RUN.ramp));

// w: drawn width. hit: boxes [x0, x1, y0, y1] from the left foot of the thing, a little smaller than the picture.
// fly: comes towards the runner, by this share of the runner's pace.
export const KINDS = {
  dorn: { w: 1.2, hit: [[0.25, 0.95, 0, 0.62]] },
  block: { w: 1.6, hit: [[0.2, 1.4, 0, 0.66], [0.45, 1.1, 0, 0.98]] },
  nadel: { w: 0.95, hit: [[0.18, 0.76, 0, 0.9], [0.27, 0.6, 0, 1.75]] },
  paar: { w: 1.95, hit: [[0.18, 1.75, 0, 0.7], [0.3, 0.62, 0, 1.3], [1.15, 1.5, 0, 1.78]] },
  mauer: { w: 2.9, hit: [[0.12, 2.78, 0, 0.84]] },
  kamm: { w: 2.6, hit: [[0.2, 2.4, 0, 0.72], [0.95, 1.6, 0, 1.45]] },
  tief: { w: 1.5, fly: 0.16, hit: [[0.2, 1.3, 0.5, 0.98]] },
  hoch: { w: 1.5, fly: 0.16, hit: [[0.2, 1.3, 2.25, 2.75]] },
};

// What can follow each other closely: [thing, seconds after the start of the pattern]. from: metres run before it shows up.
export const PATTERNS = [
  { from: 0, list: [['dorn', 0]] },
  { from: 0, list: [['block', 0]] },
  { from: 60, list: [['nadel', 0]] },
  { from: 160, list: [['mauer', 0]] },
  { from: 260, list: [['hoch', 0]] },
  { from: 300, list: [['paar', 0]] },
  { from: 380, list: [['tief', 0]] },
  { from: 450, list: [['dorn', 0], ['dorn', 0.66]] },
  { from: 550, list: [['kamm', 0]] },
  { from: 650, list: [['nadel', 0], ['block', 0.86]] },
  { from: 750, list: [['hoch', 0], ['dorn', 0.62]] },
  { from: 850, list: [['dorn', 0], ['hoch', 0.62]] },
  { from: 950, list: [['block', 0], ['tief', 0.8]] },
  { from: 1100, list: [['hoch', 0], ['hoch', 0.5], ['nadel', 1.2]] },
  { from: 1250, list: [['dorn', 0], ['dorn', 0.6], ['dorn', 1.2]] },
  { from: 1400, list: [['tief', 0], ['paar', 0.92]] },
  { from: 1600, list: [['dorn', 0], ['hoch', 0.6], ['dorn', 1.22]] },
  { from: 1800, list: [['nadel', 0], ['tief', 0.84], ['block', 1.66]] },
];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shortest quiet time between two patterns. */
export const restAt = (x) => 0.74 + 0.5 * Math.exp(-Math.max(0, x) / 1100);

export function createCourse(seed) {
  return { rand: rng(seed), list: [], end: 26, last: -1, before: -1 };
}

/** Puts one pattern at x and returns where its last thing ends. */
export function place(course, pattern, x) {
  const v = paceAt(x);
  let end = x;
  for (const [k, after] of pattern.list) {
    const at = x + after * v;
    course.list.push({ k, x: at, id: course.list.length ? course.list.at(-1).id + 1 : 0 });
    end = Math.max(end, at + KINDS[k].w);
  }
  return end;
}

export function extend(course, until) {
  const { rand } = course;
  while (course.end < until) {
    const open = PATTERNS.map((p, i) => i).filter((i) => PATTERNS[i].from <= course.end);
    // later on the simple single things get rarer
    const low = Math.min(5, Math.floor(course.end / 500));
    let i;
    do i = open[Math.floor(rand() * open.length)]; while ((i === course.last && i === course.before) || (i < low && rand() < 0.6));
    course.before = course.last;
    course.last = i;
    const end = place(course, PATTERNS[i], course.end);
    course.end = end + paceAt(end) * (restAt(end) + rand() ** 1.6 * 0.95);
  }
}

/** Forgets what lies far behind. */
export function trim(course, x) {
  while (course.list.length && course.list[0].x < x) course.list.shift();
}

/** Left edge of a thing while the runner is at px. */
export const placeOf = (o, px) => { const { fly } = KINDS[o.k]; return fly ? o.x + (o.x - px) * fly : o.x; };

export function createRun(course) {
  return { course, x: 0, y: 0, vy: 0, v: paceAt(0), ground: true, held: 0, buf: 0, t: 0, dead: null };
}

/* ---- The runners of the others: [time in ms, x, y, vy, on the ground] ---- */

export const FIRST = [0, 0, 0, 1];
export const sampleOf = (run) => [Math.round(run.x * 100) / 100, Math.round(run.y * 1000) / 1000, Math.round(run.vy * 100) / 100, run.ground ? 1 : 0];
/** State between two samples. Start, cut, top and end of a jump always are samples, so the way between them is a plain parabola. */
export function between(a, b, k, ms) {
  const s = (k * ms) / 1000;
  const x = a[1] + (b[1] - a[1]) * k;
  const o = { x, y: a[2], vy: a[3], ground: Boolean(a[4]), v: paceAt(x) };
  if (o.ground || !ms) return o;
  // falling to the ground: the last sample only knows that it is over
  const pull = b[4] ? (a[3] > 0 ? RUN.up : RUN.fall) : ((a[3] - b[3]) / ms) * 1000;
  o.y = Math.max(0, a[2] + a[3] * s - (pull / 2) * s * s);
  o.vy = a[3] - pull * s;
  return o;
}

export function touches(o, x, y) {
  const at = placeOf(o, x);
  const l = x - RUN.w / 2 - at;
  const r = x + RUN.w / 2 - at;
  return KINDS[o.k].hit.some(([x0, x1, y0, y1]) => r > x0 && l < x1 && y < y1 && y + RUN.h > y0);
}

/** One tick. inp: press (turns false when it was used), held. events: list of names, or null. */
export function step(run, inp, events) {
  if (run.dead) return;
  run.t += DT;
  run.v = paceAt(run.x);
  run.x += run.v * DT;
  if (inp.press) { run.buf = RUN.buffer; inp.press = false; } else run.buf -= DT;
  if (run.ground && run.buf > 0) {
    run.ground = false;
    run.vy = RUN.jump;
    run.held = 0;
    run.buf = 0;
    run.up = true;
    events?.push('jump');
  }
  if (!run.ground) {
    run.held += DT;
    // Letting go ends the climb: a short press is a short hop
    if (!inp.held && run.held >= RUN.tap) run.up = false;
    run.vy -= (run.vy <= 0 ? RUN.fall : run.up ? RUN.up : RUN.cut) * DT;
    run.y += run.vy * DT;
    if (run.y <= 0) {
      run.y = 0;
      run.vy = 0;
      run.ground = true;
      events?.push('land');
    }
  }
  for (const o of run.course.list) {
    if (o.x > run.x + 4) break;
    if (o.x < run.x - 5) continue;
    if (touches(o, run.x, run.y)) {
      run.dead = o;
      events?.push('dead');
      return;
    }
  }
}
