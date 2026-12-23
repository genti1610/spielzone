// Neon Drift: rules and driving model. Pure logic with a fixed step, no rendering, so the bots test the real game.
import { ROAD_HALF, BARRIER, CUT_BARRIER, rng, trackRoad, endlessRoad } from './track.js';
import { LEVELS, REGIONS, REGION_ORDER, TRACKS } from './tracks.js';

export const STEP = 1 / 120;
export const STAGES = [0.75, 1.6, 2.7]; // drift charge needed for turbo 1, 2, 3
const TURBO = [null, { time: 0.75, add: 10 }, { time: 1.35, add: 13 }, { time: 2.1, add: 16 }];
const GRAVITY = 25;
const CAR = { half: 1.05, len: 1.9 }; // half extents of every racer
export const TRAFFIC = [
  { half: 1.05, len: 1.8, name: 'Kleinwagen' },
  { half: 1.15, len: 2.6, name: 'Lieferwagen' },
  { half: 1.25, len: 4.2, name: 'Bus' },
];
const LANES = [2.3, 6];
const SECTION = 640; // endless: metres between two checkpoints
export const RIVALS = ['Frieda', 'Otto', 'Mila', 'Bruno', 'Juna'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export class Sim {
  /** mode 'race' (track = index) or 'endless' (seed). times = { gold, silver, bronze } in seconds for races. */
  constructor({ mode, track = 0, level = 1, seed = 1, times = null }) {
    this.mode = mode;
    this.level = LEVELS[level];
    this.levelIndex = level;
    this.track = mode === 'race' ? TRACKS[track] : null;
    this.road = this.track ? trackRoad(this.track.road) : endlessRoad(seed);
    this.finish = this.track ? this.road.finish : Infinity;
    this.rand = rng(seed * 7919 + track * 31 + level + 1);
    this.regionShift = Math.floor(this.rand() * 5);
    this.times = times;
    this.phase = 'ready'; // ready, count, run, done
    this.count = 3;
    this.time = 0;
    this.events = [];
    this.score = 0;
    this.combo = 1;
    this.comboTime = 0;
    this.timeLeft = [36, 32, 28][level];
    this.section = 1;
    this.stats = { near: 0, drifts: 0, best: 0, hits: 0, cuts: 0, jumps: 0 };
    this.traffic = [];
    this.nextTraffic = 260;
    this.car = {
      path: this.road, s: 14, d: 2.3, psi: 0, om: 0, v: 0, steer: 0, drift: 0, charge: 0, stage: 0, slip: 0, slipV: 0,
      boost: 0, boostAdd: 0, h: 0, vh: 0, air: false, ramp: null, safe: 0, off: false, wall: 0, wantDrift: false,
    };
    this.view = {};
    this.tmp = {};
    this.rivals = this.track && times ? this.makeRivals() : [];
    this.road.ensure(600);
  }

  emit(type, data) {
    if (this.events.length < 64) this.events.push({ type, ...data });
  }

  start() {
    if (this.phase === 'ready') this.phase = 'count';
  }

  /** Main-road metres, also while on a shortcut. */
  get progress() {
    const { path, s } = this.car;
    return path.isCut ? path.mainS(s) : s;
  }

  regionAt(s) {
    if (this.track) return this.track.region;
    return REGION_ORDER[(Math.floor(Math.max(0, s) / (SECTION * 2)) + this.regionShift) % 5];
  }

  get topSpeed() {
    // Endless keeps getting faster and levels off after about 9 km
    return this.level.speed + (this.track ? 0 : 13 * (1 - Math.exp(-this.car.s / 4200)) - 3);
  }

  /* ---- Rivals: they drive fixed times (gold, silver, bronze, then two slower ones), no rubber band ---- */

  makeRivals() {
    const { gold, silver, bronze } = this.times;
    const goals = [gold, silver, bronze, bronze * 1.05, bronze * 1.1];
    // Shared speed profile: slower where it bends
    const n = Math.ceil(this.finish / 10);
    const pace = new Float64Array(n + 1);
    let total = 0;
    for (let i = 0; i <= n; i++) {
      pace[i] = 1 / (1 + 7 * Math.abs(this.road.curve(i * 10)));
      if (i) total += 10 / pace[i];
    }
    this.pace = pace;
    return goals.map((goal, i) => {
      const s = 20 + (4 - i) * 7;
      const launch = 1.1; // seconds lost while accelerating
      const share = (this.finish - s) / this.finish;
      return {
        name: RIVALS[i], index: i, s, d: i % 2 ? -2.3 : 2.3, v: 0, slip: 0, base: (total * share) / (goal - launch), goal, lag: 0, done: 0,
        bias: [-1.5, 2.4, -3.6, 3.8, 0.4][i], push: 0,
      };
    });
  }

  stepRivals(dt) {
    const me = this.car;
    for (const r of this.rivals) {
      const k = this.road.curve(r.s);
      const ahead = this.road.curve(r.s + 26);
      let v = r.base * this.pace[Math.min(this.pace.length - 1, Math.floor(r.s / 10))];
      if (r.lag > 0) v *= 1.06;
      if (r.s > this.finish) v = 26;
      r.v = approach(r.v, v, dt * (r.v < v ? 24 : 34));
      const ds = r.v * dt;
      r.s += ds;
      if (r.lag > 0) r.lag = Math.max(0, r.lag - r.v * 0.057 * dt);
      let to = clamp(ahead * 210, -4.6, 4.6) + r.bias * 0.6;
      for (const t of this.traffic) {
        const gap = t.s - r.s;
        if (gap > -5 && gap < 42 && Math.abs(t.d - to) < 3.2) to = t.d > 0 ? t.d - 4 : t.d + 4;
      }
      for (const o of this.rivals) if (o !== r && o.index < r.index && Math.abs(o.s - r.s) < 5 && Math.abs(o.d - r.d) < 2.6) to += o.d > r.d ? -2.4 : 2.4;
      r.push = approach(r.push, 0, dt * 9);
      r.d = clamp(approach(r.d, to, dt * 5.5) + r.push * dt, -ROAD_HALF, ROAD_HALF);
      r.slip += (clamp(k * 30, -0.62, 0.62) * (Math.abs(k) > 0.013 ? 1 : 0.2) - r.slip) * Math.min(1, dt * 5);
      if (!r.done && r.s >= this.finish) r.done = this.time;
    }
    if (me.path !== this.road || me.h > 1) return;
    for (const r of this.rivals) {
      const ds = r.s - me.s;
      const dd = r.d - me.d;
      if (Math.abs(ds) < 3.6 && Math.abs(dd) < 2.1) {
        // Bumper cars: push apart, the one behind loses a little pace
        const side = dd >= 0 ? 1 : -1;
        const deep = 2.1 - Math.abs(dd);
        r.push += side * 5 * dt * 10;
        me.d -= side * deep * Math.min(1, dt * 12);
        if (!r.touch) {
          r.touch = 0.5;
          if (ds > 1.5 && me.v > r.v) me.v = Math.max(r.v * 0.97, me.v - 6);
          this.emit('bump', { side });
        }
      }
      if (r.touch) r.touch = Math.max(0, r.touch - dt);
    }
  }

  /* ---- Traffic ---- */

  get density() {
    if (this.track) return this.track.traffic * this.level.traffic;
    return Math.min(26, 5 + this.car.s / 420) * this.level.traffic;
  }

  stepTraffic(dt) {
    const front = this.progress + 300;
    while (this.nextTraffic < front) {
      const density = this.density;
      if (density <= 0) {
        this.nextTraffic = front + 1;
        break;
      }
      const s = this.nextTraffic;
      this.nextTraffic += Math.max(26, (1000 / density) * (0.55 + this.rand() * 0.9));
      const oncoming = this.rand() < 0.42;
      const lane = LANES[this.rand() < 0.5 ? 0 : 1] * (oncoming ? -1 : 1);
      const roll = this.rand();
      const type = roll < 0.55 ? 0 : roll < 0.85 ? 1 : 2;
      const tint = Math.floor(this.rand() * 6);
      if (this.finish - s < 60) continue;
      if (this.traffic.length < 28) this.traffic.push({ s, d: lane, v: (oncoming ? -11 : 13) + this.rand() * 3, type, tint, yaw: 0, hit: 0, h: 0, vh: 0, vd: 0, spin: 0, seen: false });
    }
    const me = this.car;
    const here = this.progress;
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      t.s += t.v * dt;
      if (t.hit > 0) {
        t.hit += dt;
        t.h = Math.max(0, t.h + t.vh * dt);
        t.vh -= GRAVITY * dt;
        t.d += t.vd * dt;
        t.yaw += t.spin * dt;
      }
      if (t.s < here - 40 || t.hit > 1.6) {
        this.traffic.splice(i, 1);
        continue;
      }
      if (t.hit || me.path !== this.road) continue;
      const kind = TRAFFIC[t.type];
      const ds = t.s - me.s;
      const dd = t.d - me.d;
      const wide = kind.half + CAR.half;
      const long = kind.len + CAR.len;
      if (Math.abs(ds) < long && Math.abs(dd) < wide && me.h < 1.3 && me.safe <= 0) {
        const glance = wide - Math.abs(dd) < 0.55;
        const side = dd >= 0 ? 1 : -1;
        t.hit = dt;
        t.vd = side * (glance ? 5 : 9);
        t.vh = glance ? 4 : 9;
        t.spin = side * (glance ? 4 : 9);
        t.v = glance ? t.v : me.v * 0.8;
        me.v *= glance ? 0.78 : 0.42;
        me.om = 0;
        me.safe = 1;
        me.boost = 0;
        this.endDrift(false);
        this.breakCombo();
        this.stats.hits += 1;
        this.emit('crash', { strength: glance ? 0.5 : 1, side });
        continue;
      }
      if (!t.seen && ds < 0) {
        t.seen = true;
        const gap = Math.abs(dd) - wide;
        if (gap < 1.35 && me.safe <= 0 && me.h < 1.3 && me.v - t.v > 9) {
          this.stats.near += 1;
          this.addCombo();
          this.points((t.v < 0 ? 150 : 100) * this.combo, 'near', { side: dd >= 0 ? 1 : -1, oncoming: t.v < 0 });
          this.turbo(0.35, 8);
        }
      }
    }
  }

  /* ---- Points ---- */

  addCombo() {
    this.combo = Math.min(5, this.combo + 1);
    this.comboTime = 5;
  }

  breakCombo() {
    this.combo = 1;
    this.comboTime = 0;
  }

  points(n, why, data) {
    this.score += n;
    if (why) this.emit(why, { points: Math.round(n), ...data });
  }

  turbo(time, add) {
    const c = this.car;
    c.boost = Math.max(c.boost, time);
    c.boostAdd = Math.max(c.boost > 0 ? c.boostAdd : 0, add);
  }

  endDrift(reward) {
    const c = this.car;
    if (!c.drift) return;
    const stage = c.stage;
    c.drift = 0;
    c.charge = 0;
    c.stage = 0;
    if (!reward || !stage) return;
    this.turbo(TURBO[stage].time, TURBO[stage].add);
    this.stats.drifts += 1;
    this.stats.best = Math.max(this.stats.best, stage);
    if (stage > 1) this.addCombo();
    this.points([0, 60, 160, 320][stage] * this.combo, 'turbo', { stage });
  }

  /* ---- One fixed step. input = { steer: -1..1, drift: bool, brake: bool } ---- */

  step(input) {
    const dt = STEP;
    if (this.phase === 'ready') return;
    if (this.phase === 'count') {
      const before = Math.ceil(this.count);
      this.count -= dt;
      if (this.count <= 0) {
        this.phase = 'run';
        this.emit('go');
      } else if (Math.ceil(this.count) !== before) this.emit('count', { n: Math.ceil(this.count) });
      this.car.wantDrift = false;
      return;
    }
    if (this.phase === 'run') this.time += dt;
    this.road.ensure(this.progress + 640);
    this.drive(input, dt);
    this.stepTraffic(dt);
    this.stepRivals(dt);
    if (this.comboTime > 0) {
      this.comboTime -= dt;
      if (this.comboTime <= 0) this.combo = 1;
    }
    if (this.phase !== 'run') return;
    if (this.track) {
      if (this.progress >= this.finish) {
        this.phase = 'done';
        const { gold, silver, bronze } = this.times ?? { gold: 0, silver: 0, bronze: 0 };
        this.medal = this.time <= gold ? 3 : this.time <= silver ? 2 : this.time <= bronze ? 1 : 0;
        this.place = 1 + this.rivals.filter((r) => r.done && r.done < this.time).length;
        this.emit('finish');
      }
      return;
    }
    this.score += this.car.v * dt * 0.5 * (this.car.boost > 0 ? 1.5 : 1);
    this.timeLeft -= dt;
    if (this.progress >= this.section * SECTION) {
      this.section += 1;
      // The average speed that keeps the clock level rises towards what only clean drifting reaches
      const need = Math.min(1.35, [0.62, 0.71, 0.76][this.levelIndex] + this.section * [0.024, 0.032, 0.036][this.levelIndex]);
      const bonus = SECTION / (this.topSpeed * need);
      this.timeLeft = Math.min(45, this.timeLeft + bonus);
      this.points(250 * this.section, 'check', { bonus: Math.round(bonus) });
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.phase = 'done';
      this.emit('over');
    }
  }

  get checkpoint() {
    return this.section * SECTION;
  }

  drive(input, dt) {
    const c = this.car;
    const road = c.path;
    const main = !road.isCut;
    const region = REGIONS[this.regionAt(this.progress)];
    const k = road.curve(c.s);
    const vmax = this.topSpeed;
    const scale = Math.pow(vmax / 46, 1.2);
    c.steer = approach(c.steer, clamp(input.steer, -1, 1), dt * 8);
    c.safe = Math.max(0, c.safe - dt);
    c.wall = Math.max(0, c.wall - dt);
    c.boost = Math.max(0, c.boost - dt);
    if (!c.boost) c.boostAdd = 0;

    // Drift: hold the button and steer. Without a direction yet, the hand brake slows the car a little.
    const pressed = input.drift && !c.wantDrift;
    c.wantDrift = Boolean(input.drift);
    if (pressed) c.armed = true;
    if (!input.drift) c.armed = false;
    if (c.armed && !c.drift && !c.air && c.v > 17 && Math.abs(input.steer) > 0.25) {
      c.drift = Math.sign(input.steer);
      c.charge = 0;
      c.stage = 0;
      c.armed = false;
      c.om += c.drift * 0.32; // the tail steps out at once
      c.slipV += c.drift * 2.4;
      this.emit('drift');
    }
    if (c.drift && (!input.drift || c.v < 13)) this.endDrift(!input.drift);

    // Turn rate as sideways acceleration / speed, so the same bend asks for drift at speed and for less when slow
    const vv = Math.max(9, c.v);
    let om;
    let resp = region.response;
    let target = vmax;
    let lean;
    if (c.drift) {
      const tight = c.steer * c.drift; // -1 wide .. 1 tight
      om = (c.drift * (41 + 24 * tight) * scale * (0.5 + region.grip * 0.5)) / vv;
      om = clamp(om, -1.9, 1.9);
      resp = Math.min(resp, 6);
      target *= tight > 0.5 ? 0.93 - (tight - 0.5) * 0.08 : 0.96;
      const before = c.stage;
      c.charge += dt * (0.55 + 0.6 * Math.max(0, tight));
      c.stage = c.charge > STAGES[2] ? 3 : c.charge > STAGES[1] ? 2 : c.charge > STAGES[0] ? 1 : 0;
      if (c.stage > before) this.emit('stage', { stage: c.stage });
      lean = c.drift * (0.44 + 0.26 * tight);
    } else {
      om = clamp((c.steer * 33 * scale * region.grip) / vv, -1.7, 1.7);
      target *= 1 - 0.1 * Math.abs(c.steer);
      const lazy = 1 - Math.min(1, Math.abs(input.steer) * 4);
      if (lazy > 0 && this.level.assist) om += lazy * this.level.assist * (c.v * k - c.psi * 1.8);
      lean = c.om * (region.response < 5 ? 0.42 : 0.1);
      if (c.armed) target *= 0.55;
    }
    // Slip angle on a spring: swings out, overshoots a touch, snaps back (looks only)
    c.slipV += ((lean - c.slip) * 95 - c.slipV * 13) * dt;
    c.slip += c.slipV * dt;
    if (c.air) {
      om *= 0.35;
      resp = 3;
    }
    c.om += (om - c.om) * Math.min(1, resp * dt);

    // Surface and speed. Turbo ignores grass and dirt.
    const lateral = Math.abs(c.d);
    c.off = main && lateral > ROAD_HALF + 0.6 && !c.air;
    if (c.boost > 0) target = vmax + c.boostAdd;
    else if (c.off) target *= 0.6;
    else if (!main) target *= 0.86;
    if (input.brake) target = Math.min(target, 12);
    if (!c.air) {
      if (c.v < target) c.v += Math.min(target - c.v, dt * (c.boost > 0 ? 46 : 27 * (1 - 0.72 * (c.v / vmax) ** 2)));
      else c.v = Math.max(target, c.v - dt * (input.brake ? 42 : c.off ? 26 : c.armed ? 20 : 9));
    }

    // Move along the road
    const ds = (c.v * Math.cos(c.psi) * dt) / Math.max(0.35, 1 - c.d * k);
    c.psi += c.om * dt - k * ds;
    c.psi = clamp(c.psi, -1.45, 1.45);
    c.s = Math.max(2, c.s + ds);
    c.d += c.v * Math.sin(c.psi) * dt;

    if (main) this.edges(c);
    else this.cutEdges(c);
    this.jump(c, dt, main);
  }

  hitWall(c, side) {
    const out = c.v * Math.sin(c.psi) * side;
    if (out > 1.5) {
      c.v *= 1 - clamp(out / 34, 0.03, 0.5);
      if (c.wall <= 0) this.emit('wall', { strength: clamp(out / 16, 0.15, 1), side });
      c.wall = 0.3;
      if (out > 7) {
        this.endDrift(false);
        this.breakCombo();
        this.stats.hits += 1;
      }
    }
    // Slide along the rail instead of sticking to it
    if (c.psi * side > 0) c.psi = -side * 0.05;
    if (c.om * side > 0) c.om *= 0.3;
  }

  edges(c) {
    const side = c.d > 0 ? 1 : -1;
    const limit = BARRIER - CAR.half;
    if (c.d * side <= limit) return;
    const cut = this.road.barrierOpen(c.s, side);
    if (cut) {
      this.road.at(c.s, this.view);
      const v = this.view;
      cut.project(v.x + Math.cos(v.th) * c.d, v.z + Math.sin(v.th) * c.d, 0, cut.n - 1, this.tmp);
      if (Math.abs(this.tmp.d) < CUT_BARRIER) {
        const heading = v.th + c.psi;
        const middle = this.tmp.s < cut.length / 2;
        if (middle) {
          c.path = cut;
          c.s = this.tmp.s;
          c.d = this.tmp.d;
          c.psi = heading - cut.at(c.s, this.tmp).th;
          this.stats.cuts += 1;
          this.emit('cut');
          return;
        }
      }
    }
    c.d = side * limit;
    this.hitWall(c, side);
  }

  cutEdges(c) {
    const cut = c.path;
    cut.at(c.s, this.view);
    const v = this.view;
    const x = v.x + Math.cos(v.th) * c.d;
    const z = v.z + Math.sin(v.th) * c.d;
    const near = c.s < cut.length / 2;
    if (c.s < 60 || c.s > cut.length - 60) {
      const a = near ? cut.s0 - 10 : cut.s1 - 90;
      this.road.project(x, z, Math.floor(a / 2), Math.floor(a / 2) + 52, this.tmp);
      if (Math.abs(this.tmp.d) < BARRIER - CAR.half - 0.6 && this.tmp.dist < BARRIER + 2) {
        const heading = v.th + c.psi;
        c.path = this.road;
        c.s = this.tmp.s;
        c.d = this.tmp.d;
        c.psi = heading - this.road.at(c.s, this.tmp).th;
        if (!near) this.points(200 * this.combo, 'shortcut');
        return;
      }
    }
    const limit = CUT_BARRIER - CAR.half + 0.4;
    if (Math.abs(c.d) > limit) {
      const side = Math.sign(c.d);
      c.d = side * limit;
      this.hitWall(c, side);
    }
  }

  jump(c, dt, main) {
    if (c.air) {
      c.airTime += dt;
      c.vh -= GRAVITY * dt;
      c.h += c.vh * dt;
      if (c.h <= 0) {
        c.h = 0;
        c.vh = 0;
        c.air = false;
        if (c.airTime > 0.35) {
          this.stats.jumps += 1;
          this.addCombo();
          this.points(Math.round(c.airTime * 180) * this.combo, 'land', { air: c.airTime });
          this.turbo(0.6, 9);
        }
      }
      return;
    }
    if (!main) return;
    if (!c.ramp) {
      for (const r of this.road.ramps) {
        if (r.s > c.s) break;
        if (c.s - r.s < 1.5 && Math.abs(c.d - r.d) < r.half + 0.5) c.ramp = r;
      }
      if (!c.ramp) return void (c.h = Math.max(0, c.h - dt * 8));
    }
    const r = c.ramp;
    const f = (c.s - r.s) / r.len;
    if (f >= 1 || Math.abs(c.d - r.d) > r.half + 1) {
      const slope = r.rise / r.len;
      c.ramp = null;
      if (f >= 1 && c.v > 12) {
        c.air = true;
        c.airTime = 0;
        c.vh = Math.min(10.5, c.v * slope * 1.05);
        c.h = r.rise;
        this.endDrift(true);
        this.emit('jump');
      }
      return;
    }
    c.h = Math.max(0, f) * r.rise;
  }

  /** Housekeeping, once per frame: forget what lies far behind. */
  prune() {
    this.road.prune(this.progress - 120);
  }

  get rank() {
    const p = this.progress;
    return 1 + this.rivals.filter((r) => (r.done && this.phase === 'done' ? r.done < this.time : r.s > p)).length;
  }
}

/* ---- Computer driver: used for the title screen, the lap of honour and the headless tests ---- */

/**
 * skill: delay (s of reaction time), noise (m of aim error), drift (uses it at all), stage (turbo it waits for), cut (takes shortcuts)
 */
export function makeBot({ delay = 0.1, noise = 0.3, drift = true, stage = 2, cut = false, seed = 5, look = 1 } = {}) {
  const rand = rng(seed);
  const queue = [];
  const a = {};
  const b = {};
  let wobble = 0;
  let aim = 0;
  let ticks = 0;
  let held = false;
  const now = { steer: 0, drift: false, brake: false };

  function think(sim) {
    const c = sim.car;
    const path = c.path;
    const main = !path.isCut;
    if (ticks % 40 === 0) wobble = (rand() * 2 - 1) * noise;
    const ahead = (9 + c.v * 0.36) * look;
    let to = 0;
    let line = null; // shortcut to follow
    const skip = main && cut ? path.cuts[0] : null;
    if (skip && c.s > skip.s0 - 14 && c.s < skip.in1) {
      path.at(c.s, a);
      skip.project(a.x + Math.cos(a.th) * c.d, a.z + Math.sin(a.th) * c.d, 0, 60, b);
      line = { s: b.s + ahead };
    } else if (main) {
      const k1 = path.curve(c.s + ahead);
      const k2 = path.curve(c.s + ahead + 28);
      to = clamp((k1 * 0.8 + k2 * 0.3) * 260, -5.6, 5.6);
      const next = path.cuts[0];
      if (cut && next && c.s > next.s0 - 90 && c.s < next.in1) to = next.side * 6;
      else {
        for (const r of path.ramps) if (r.s > c.s && r.s - c.s < 70 && Math.abs(k1) < 0.006) to = r.d;
        // Free gap for whatever is in the way
        let best = Infinity;
        let pick = to;
        for (let o = -6.8; o <= 6.8; o += 0.85) {
          let cost = Math.abs(o - to) * 0.5 + Math.abs(o - c.d) * 0.22;
          for (const t of sim.traffic) {
            const gap = t.s - c.s;
            const close = Math.max(4, c.v - t.v);
            const eta = gap / close;
            if (gap < -5 || eta > 1.9 || t.hit) continue;
            const free = Math.abs(t.d - o) - TRAFFIC[t.type].half - CAR.half - 0.5;
            if (free < 0) cost += 14 * (2.2 - eta);
          }
          for (const r of sim.rivals) {
            const gap = r.s - c.s;
            if (gap > 0 && gap < 16 && r.v < c.v && Math.abs(r.d - o) < 2.5) cost += 3;
          }
          if (cost < best) {
            best = cost;
            pick = o;
          }
        }
        to = pick;
      }
    }
    aim += (to + wobble - aim) * 0.16;
    // Pure pursuit towards the aim point
    path.at(c.s, a);
    if (line) {
      skip.at(line.s, b);
      aim = 0;
    } else path.at(c.s + ahead, b);
    const x = b.x + Math.cos(b.th) * aim - a.x - Math.cos(a.th) * c.d;
    const z = b.z + Math.sin(b.th) * aim - a.z - Math.sin(a.th) * c.d;
    const head = a.th + c.psi;
    const f = x * Math.sin(head) - z * Math.cos(head);
    const r = x * Math.cos(head) + z * Math.sin(head);
    const want = (2 * c.v * r) / Math.max(20, f * f + r * r);
    const scale = Math.pow(sim.topSpeed / 46, 1.2);
    const region = REGIONS[sim.regionAt(sim.progress)];
    const grip = (33 * scale * region.grip) / Math.max(9, c.v);
    const slide = (scale * (0.5 + region.grip * 0.5)) / Math.max(9, c.v);
    let steer = clamp(want / grip, -1, 1);
    let brake = false;
    if (drift && !c.air) {
      if (!c.drift) held = Math.abs(want) > grip * 0.74 && c.v > 20;
      else {
        const need = want * c.drift;
        const min = 17 * slide;
        held = need > min * 0.55 || (c.stage < stage && c.charge > STAGES[Math.min(2, c.stage)] - 0.25 && need > -0.1);
      }
      if (held) steer = c.drift ? clamp((want * c.drift / slide - 41) / 24, -1, 1) * c.drift : Math.sign(want);
    } else {
      held = false;
      if (Math.abs(want) > grip * 1.25 && c.v > 24) brake = true;
    }
    if (held && Math.abs(want) > 78 * slide && c.v > 30) brake = true;
    return { steer, drift: held, brake };
  }

  return (sim) => {
    if (ticks % 4 === 0) {
      queue.push(think(sim));
      if (queue.length > Math.max(1, Math.round(delay * 30))) Object.assign(now, queue.shift());
    }
    ticks += 1;
    return now;
  };
}
