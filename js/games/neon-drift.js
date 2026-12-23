// Neon Drift: tin toy racing cars on a winding model landscape. This file ties rules, world, controls and menu together.
import { Sim, STEP, makeBot } from './neon-drift/sim.js';
import { TRACKS, LEVELS, medalTimes } from './neon-drift/tracks.js';
import { hashText } from './neon-drift/track.js';
import { createWorld } from './neon-drift/world.js';
import { createUi, time, MEDALS } from './neon-drift/ui.js';

const STORE = 'spielzone_neon_drift';

function load() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(STORE));
  } catch {
    // private mode or broken entry: start fresh
  }
  const int = (v, max, d) => (Number.isInteger(v) && v >= 0 && v <= max ? v : d);
  return {
    mode: data?.mode === 'endless' ? 'endless' : 'race',
    level: int(data?.level, 2, 1),
    driver: int(data?.driver, 3, 0),
    track: int(data?.track, TRACKS.length - 1, 0),
    open: int(data?.open, TRACKS.length - 1, 0),
    times: data?.times && typeof data.times === 'object' ? data.times : {}, // "track:level" -> seconds
    runs: int(data?.runs, 1e6, 0),
  };
}

export function mountNeonDrift(container, { onScore, getBest, sound, net }) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save = load();
  const store = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(save));
    } catch {
      // progress then lasts for this visit only
    }
  };
  if (save.track > save.open) save.track = save.open;

  const ui = createUi(container, { onAction: action });
  const world = createWorld(ui.el.stage, { calm });
  let screen = 'menu'; // menu, drive, result
  let sim = null;
  let bot = null;
  let acc = 0;
  let paused = false;
  let hold = 0; // short breath after a pause
  let doneFor = 0;
  let goFor = 0;
  let sentScore = -1;
  let sentAt = 0;
  let bestBefore = 0;
  let frame = 0;
  let destroyed = false;

  /* ---- Controls ---- */
  const keys = new Set();
  const fingers = new Map(); // pointerId -> { kind: 'steer' | 'drift', x, value }
  const input = { steer: 0, drift: false, brake: false };
  const KEYS = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', ' ': 'drift', arrowdown: 'brake', s: 'brake', arrowup: 'gas', w: 'gas' };
  let touchOn = window.matchMedia('(pointer: coarse)').matches;
  let last = 0; // latest of left/right wins when both are held

  function release() {
    keys.clear();
    fingers.clear();
    last = 0;
    ui.steer(0);
  }

  function readInput() {
    const left = keys.has('left');
    const right = keys.has('right');
    let steer = left && right ? last : left ? -1 : right ? 1 : 0;
    let drift = keys.has('drift');
    for (const f of fingers.values()) {
      if (f.kind === 'drift') drift = true;
      else steer = f.value;
    }
    input.steer = steer;
    input.drift = drift;
    input.brake = keys.has('brake');
    if (touchOn) ui.steer(steer);
    return input;
  }

  const onKeyDown = (event) => {
    if (paused || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (screen !== 'drive') {
      if (key === 'enter' && !event.repeat && !event.target.closest?.('button,input,select,a')) {
        if (screen === 'menu') {
          event.preventDefault();
          action('start');
        } else if (doneFor > 0.6) {
          event.preventDefault();
          action(ui.el.result.querySelector('.nd-main')?.dataset.act);
        }
      }
      return;
    }
    const name = KEYS[key];
    if (!name) return;
    event.preventDefault(); // also keeps the space bar from pressing a focused portal button
    if (event.repeat) return;
    keys.add(name);
    if (name === 'left') last = -1;
    if (name === 'right') last = 1;
  };
  const onKeyUp = (event) => {
    const name = KEYS[event.key.toLowerCase()];
    if (name) keys.delete(name);
  };

  // Left half steers: on the pad by position, elsewhere by dragging. Right half drifts. Both react on touch-down.
  const padValue = (f, x) => {
    const raw = f.pad ? (x - f.center) / 46 : (x - f.x) / 42;
    return Math.max(-1, Math.min(1, raw));
  };
  const onPointerDown = (event) => {
    if (screen !== 'drive' || paused) return;
    if (event.pointerType === 'mouse' && !touchOn) return;
    if (!touchOn) ui.touch((touchOn = true));
    event.preventDefault();
    const area = ui.root.getBoundingClientRect();
    const x = event.clientX - area.left;
    if (x > area.width * 0.56) fingers.set(event.pointerId, { kind: 'drift' });
    else {
      const pad = ui.el.pad.getBoundingClientRect();
      const onPad = event.clientY > pad.top - 34 && event.clientX < pad.right + 24;
      const f = { kind: 'steer', x: event.clientX, pad: onPad, center: pad.left + pad.width / 2, value: 0 };
      f.value = padValue(f, event.clientX);
      fingers.set(event.pointerId, f);
    }
  };
  const onPointerMove = (event) => {
    const f = fingers.get(event.pointerId);
    if (f?.kind !== 'steer') return;
    f.value = padValue(f, event.clientX);
    // The anchor follows a long drag, so turning back never needs a long way
    if (!f.pad) {
      if (event.clientX - f.x > 50) f.x = event.clientX - 50;
      if (f.x - event.clientX > 50) f.x = event.clientX + 50;
    }
  };
  const onPointerUp = (event) => fingers.delete(event.pointerId);
  const onTouch = (event) => {
    if (!touchOn && event.pointerType === 'touch') ui.touch((touchOn = true) && screen === 'drive');
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', release);
  ui.root.addEventListener('pointerdown', onPointerDown);
  ui.root.addEventListener('pointerdown', onTouch, true);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  /* ---- Engine and tyre sound: two quiet running voices ---- */
  let voice = null;
  function startVoice() {
    if (voice || sound.muted) return;
    const ctx = sound.ensureContext?.();
    if (!ctx) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const motor = [1, 1.51].map((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.type = i ? 'triangle' : 'sawtooth';
      osc.connect(filter);
      osc.start();
      return { osc, ratio };
    });
    filter.connect(gain);
    gain.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1500;
    band.Q.value = 2.4;
    const squeal = ctx.createGain();
    squeal.gain.value = 0;
    noise.connect(band);
    band.connect(squeal);
    squeal.connect(ctx.destination);
    noise.start();
    voice = { ctx, gain, filter, motor, band, squeal, noise };
  }
  function stopVoice() {
    if (!voice) return;
    const { gain, squeal, motor, noise } = voice;
    for (const { osc } of motor) osc.stop();
    noise.stop();
    gain.disconnect();
    squeal.disconnect();
    voice = null;
  }
  function tuneVoice() {
    if (sound.muted || paused || screen !== 'drive') return stopVoice();
    startVoice();
    if (!voice) return;
    const c = sim.car;
    const now = voice.ctx.currentTime;
    const rev = 46 + c.v * 1.9 + (c.boost > 0 ? 26 : 0) + (c.v % 13) * 1.4;
    for (const { osc, ratio } of voice.motor) osc.frequency.setTargetAtTime(rev * ratio, now, 0.05);
    voice.filter.frequency.setTargetAtTime(300 + c.v * 12, now, 0.08);
    voice.gain.gain.setTargetAtTime(0.022 + (c.boost > 0 ? 0.012 : 0), now, 0.08);
    voice.band.frequency.setTargetAtTime(c.path.isCut || c.off ? 520 : 1250 + c.stage * 260, now, 0.06);
    voice.squeal.gain.setTargetAtTime(c.air ? 0 : c.drift ? 0.03 : c.off || c.path.isCut ? 0.022 : 0, now, 0.05);
  }

  /* ---- Flow ---- */
  const medalOf = (index, level) => {
    const best = save.times[`${TRACKS[index].id}:${level}`];
    if (!best) return 0;
    const t = medalTimes(index, level);
    return best <= t.gold ? 3 : best <= t.silver ? 2 : best <= t.bronze ? 1 : 0;
  };

  function report(force) {
    if (sim.track || screen === 'menu') return;
    const value = Math.floor(sim.score);
    const now = performance.now();
    if (value === sentScore || (!force && now - sentAt < 120)) return;
    sentScore = value;
    sentAt = now;
    onScore(value);
  }

  function demo() {
    sim = new Sim(save.mode === 'race' ? { mode: 'race', track: save.track, level: 1 } : { mode: 'endless', level: 1, seed: 11 + save.runs });
    sim.start();
    sim.count = 0.01;
    bot = makeBot({ delay: 0.08, noise: 0.4, stage: 1 });
    for (let i = 0; i < 240; i++) sim.step(bot(sim));
    sim.events.length = 0;
    world.setSim(sim);
  }

  function menu(fresh = true, reload = true) {
    screen = 'menu';
    release();
    ui.hideResult();
    ui.hideHud();
    ui.touch(false);
    const medals = TRACKS.map((_, i) => medalOf(i, save.level));
    ui.showMenu({ ...save, medals, count: [0, 1, 2, 3].map((n) => medals.filter((m) => m === n).length), times: medalTimes(save.track, save.level), best: getBest?.() || 0, fresh });
    if (reload) demo();
  }

  function drive() {
    const race = !net && save.mode === 'race';
    sim = new Sim(race
      ? { mode: 'race', track: save.track, level: save.level, times: medalTimes(save.track, save.level) }
      // Online everybody gets the same road and the same traffic
      : { mode: 'endless', level: net ? 1 : save.level, seed: net ? hashText(`neon ${net.code ?? ''}`) : (Math.random() * 2 ** 31) | 0 });
    bot = null;
    screen = 'drive';
    acc = doneFor = hold = 0;
    release();
    ui.hideMenu();
    ui.hideResult();
    world.setDriver(save.driver);
    world.setSim(sim);
    ui.startHud(sim, save.driver);
    ui.touch(touchOn);
    ui.count('3');
    ui.help(touchOn ? 'Links lenken, rechts halten zum Driften' : 'Lenken mit ← →, in der Kurve Leertaste halten');
    bestBefore = getBest?.() || 0;
    sentScore = -1;
    onScore(0);
    sim.start();
    sound.tone?.(392, 0.12, 'triangle', 0.09);
    save.runs += 1;
    store();
  }

  function result() {
    screen = 'result';
    world.snapCamera();
    release();
    ui.touch(false);
    ui.hideHud();
    if (!sim.track) {
      const score = Math.floor(sim.score);
      const record = score > bestBefore;
      ui.showResult({ mode: 'endless', online: Boolean(net), title: record && bestBefore ? 'Neuer Rekord' : 'Zeit abgelaufen', sub: `${sim.section - 1} Kontrollen geschafft`, note: 'Punkte', score, best: Math.max(score, bestBefore), meters: sim.progress, stats: sim.stats });
      return;
    }
    const slot = `${sim.track.id}:${sim.levelIndex}`;
    const before = save.times[slot];
    save.times[slot] = Math.min(before || Infinity, Math.round(sim.time * 1000) / 1000);
    const index = TRACKS.indexOf(sim.track);
    if (sim.medal && index === save.open && save.open < TRACKS.length - 1) save.open += 1;
    store();
    const t = sim.times;
    const next = sim.medal === 3 ? null : [t.bronze, t.silver, t.gold][sim.medal];
    ui.showResult({
      mode: 'race', medal: sim.medal, time: sim.time, best: save.times[slot], place: sim.place, stats: sim.stats,
      title: sim.medal ? `${MEDALS[sim.medal]}!` : 'Knapp daneben',
      sub: `${sim.track.name}, ${LEVELS[sim.levelIndex].name}`,
      note: next === null ? (before && before <= sim.time ? 'Gold gehalten' : 'Neue Bestzeit') : `Noch ${(Math.ceil((sim.time - next) * 100) / 100).toFixed(2).replace('.', ',')} s bis ${MEDALS[sim.medal + 1]}`,
      next: sim.medal > 0 && index < TRACKS.length - 1,
    });
  }

  function action(act, value) {
    if (destroyed || !act) return;
    sound.click();
    if (act === 'start' || act === 'again') return drive();
    if (act === 'menu') return menu();
    if (act === 'next') {
      save.track = Math.min(save.open, TRACKS.indexOf(sim.track) + 1);
      return drive();
    }
    if (act === 'mode') save.mode = value;
    if (act === 'level') save.level = Number(value);
    if (act === 'track') save.track = Number(value);
    if (act === 'driver') {
      save.driver = Number(value);
      world.setDriver(save.driver);
    }
    store();
    menu(false, act === 'mode' || act === 'track');
  }

  function react(e) {
    const live = screen === 'drive';
    if (e.type === 'drift') {
      world.hop();
      if (live) sound.noise(0.09, 0.05, 1100);
    } else if (e.type === 'stage') {
      if (live) sound.tone(330 + e.stage * 150, 0.09, 'triangle', 0.08, 420 + e.stage * 190);
    } else if (e.type === 'turbo') {
      world.flame(e.stage);
      world.squash(0.5);
      world.dust(6);
      if (live) {
        ui.pop(`Turbo ${e.stage}`, `t${e.stage}`);
        sound.noise(0.32, 0.09, 700 + e.stage * 300);
        sound.tone(170, 0.32, 'sawtooth', 0.05, 380 + e.stage * 110);
      }
    } else if (e.type === 'crash') {
      world.kick(calm ? 0 : 0.5 + e.strength * 0.7);
      world.burst(18, ['#ffb52e', '#fff0d8', '#e0412a'], 14);
      world.dust(9);
      if (live) {
        ui.pop(e.strength > 0.6 ? 'Rumms!' : 'Gestreift', 'bad');
        sound.noise(0.22, 0.16, 420);
        sound.tone(150, 0.2, 'square', 0.07, 60);
      }
    } else if (e.type === 'wall') {
      world.kick(e.strength * 0.5);
      world.burst(Math.round(3 + e.strength * 9), ['#ffb52e', '#fff0d8'], 9);
      if (live) sound.noise(0.1, 0.05 + e.strength * 0.08, 600);
    } else if (e.type === 'bump') {
      if (live) sound.tone(200, 0.07, 'square', 0.04, 130);
    } else if (e.type === 'jump') {
      if (live) sound.jump();
    } else if (e.type === 'land') {
      world.dust(12);
      world.squash(1);
      world.flame(1);
      if (live) {
        ui.pop(`Sprung +${e.points}`);
        sound.noise(0.12, 0.1, 300);
      }
    } else if (!live) return;
    else if (e.type === 'near') {
      ui.pop(`Knapp! +${e.points}`);
      sound.noise(0.16, 0.06, 1900);
      sound.tone(720, 0.07, 'triangle', 0.06, 960);
    } else if (e.type === 'cut') ui.pop('Abkürzung!');
    else if (e.type === 'shortcut') ui.pop(`Abkürzung +${e.points}`);
    else if (e.type === 'check') {
      ui.pop(`+${e.bonus} Sekunden`, 't2');
      sound.powerup();
    } else if (e.type === 'count') {
      ui.count(String(e.n));
      sound.tone(392, 0.12, 'triangle', 0.09);
    } else if (e.type === 'go') {
      ui.count('Los!');
      goFor = 1.1;
      sound.tone(784, 0.3, 'triangle', 0.1);
    } else if (e.type === 'finish') {
      world.burst(60, ['#f7a823', '#a9cf2c', '#e0412a', '#8d5bd0', '#fff0d8'], 17, 2);
      if (sim.medal) {
        [523, 659, 784, 1047].slice(0, sim.medal + 1).forEach((f, i) => setTimeout(() => !destroyed && sound.tone(f, 0.22, 'triangle', 0.09), i * 110));
      } else sound.gameover();
    } else if (e.type === 'over') sound.gameover();
  }

  const offFrame = world.stage.onFrame((dt) => {
    frame += 1;
    if (hold > 0) {
      hold -= dt;
      if (hold <= 0) ui.count(null);
    } else {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        if (screen === 'drive' && sim.phase !== 'done') sim.step(readInput());
        else {
          // Title screen and lap of honour: the computer drives
          bot ??= makeBot({ delay: 0.08, noise: 0.3, stage: 1 });
          if (sim.track && sim.progress > sim.finish + 300) {
            if (screen === 'menu') demo();
          } else if (sim.phase !== 'done' || sim.track) sim.step(bot(sim));
          else if (sim.car.v > 0.5) {
            sim.car.v = Math.max(0, sim.car.v - 22 * STEP); // out of time: roll to a stop
            sim.car.s += sim.car.v * STEP * 0.9;
          }
        }
        for (const e of sim.events) react(e);
        sim.events.length = 0;
      }
      sim.prune();
    }
    if (goFor > 0 && (goFor -= dt) <= 0) {
      ui.count(null);
      ui.help(null);
    }
    world.update(dt, hold > 0 ? 0 : acc, screen !== 'drive' ? 'title' : sim.phase === 'done' && !sim.track ? 'still' : 'drive');
    if (screen === 'drive') {
      if (frame % 2 === 0) ui.hud(sim);
      report(false);
      if (sim.phase === 'done') {
        if (doneFor === 0) report(true);
        doneFor += dt;
        if (doneFor > 1.1) {
          doneFor = 0.001;
          result();
        }
      }
    } else if (screen === 'result') doneFor += dt;
    tuneVoice();
    return true;
  });

  world.setDriver(save.driver);
  if (net) drive();
  else menu();

  return {
    restart() {
      paused = false;
      world.stage.setPaused(false);
      if (net || screen !== 'menu') drive();
    },
    setPaused(value) {
      const next = Boolean(value);
      if (next === paused) return;
      paused = next;
      release();
      stopVoice();
      if (!paused && screen === 'drive' && sim.phase === 'run') {
        hold = 0.9;
        ui.count('Weiter');
      }
      world.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      offFrame();
      stopVoice();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      world.destroy();
      ui.destroy();
    },
    // Read access for the automated tests
    get debug() {
      return { sim, screen, input, save, world };
    },
  };
}
