// Prism Breaker: screens, input, sound and progress. The rules are in prism/sim.js, the levels in prism/levels.js, the picture in prism/view.js.
import { createSim, offerUpgrades, rng, DIFFS, DT, POWERS, UPGRADES, W } from './prism/sim.js';
import { LEVELS, WORLDS, PER_WORLD, runStage } from './prism/levels.js';
import { createView } from './prism/view.js';
import { createBot } from './prism/bot.js';
import { LOOKS } from './prism/look.js';
import { CSS } from './prism/style.js';
import { svg } from './prism/icons.js';

const KEY = 'spielzone_prism_v1';
const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function readSave() {
  const empty = { diff: 'normal', mode: 'reise', open: 1, stars: {}, best: {}, run: {}, smashes: 0 };
  try {
    const data = { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    if (!DIFFS[data.diff]) data.diff = 'normal';
    return data;
  } catch {
    return empty;
  }
}

export function mountPrismBreak(container, { onScore, getBest, sound, net }) {
  const save = readSave();
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch {
      // private mode: progress lasts until the page closes
    }
  };
  const touch = matchMedia('(pointer: coarse)').matches;

  const root = document.createElement('div');
  root.className = 'pb';
  root.innerHTML = `<style>${CSS}</style>
    <div class="pb-stage"></div>
    <div class="pb-hud" hidden>
      <div class="pb-chip pb-score"><span class="pb-num">0</span><small></small></div>
      <div class="pb-chip pb-mid"></div>
      <div class="pb-chip pb-lives"></div>
      <div class="pb-side"></div>
      <div class="pb-ups"></div>
      <div class="pb-chip pb-hint" hidden></div>
      <div class="pb-banner" aria-live="polite"></div>
    </div>
    <div class="pb-ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.pb-hud');
  const ui = $('.pb-ui');
  const el = { score: $('.pb-score .pb-num'), combo: $('.pb-score small'), mid: $('.pb-mid'), lives: $('.pb-lives'), side: $('.pb-side'), ups: $('.pb-ups'), hint: $('.pb-hint'), banner: $('.pb-banner') };
  const pops = Array.from({ length: 10 }, () => {
    const d = document.createElement('span');
    d.className = 'pb-pop';
    hud.appendChild(d);
    return d;
  });

  let view = null;
  let sim = null;
  let bot = null; // plays behind the menu
  let screen = 'start';
  let mode = net ? 'lauf' : save.mode;
  let run = null;
  let levelId = 0;
  let acc = 0;
  let endT = 0;
  let shown = {};
  let paused = false;
  let destroyed = false;
  let seed = (Math.random() * 2 ** 31) | 0;
  const offs = [];

  // A race is fair when everybody gets the same stages: the host's seed counts.
  if (net) {
    if (net.isHost) {
      offs.push(net.on('pb-ask', (_, from) => net.send('pb-seed', seed, from)));
      net.send('pb-seed', seed);
    } else {
      offs.push(net.on('pb-seed', (value) => { if (Number.isInteger(value)) seed = value; }));
      net.send('pb-ask', 0);
    }
  }

  /* ---- Layout ---- */

  const wide = () => root.clientWidth > root.clientHeight * 0.95;
  const fieldHeight = () => {
    if (wide()) return 14.2;
    const free = root.clientHeight - 58 - 66;
    return clamp((free / root.clientWidth) * 12.75, 14.2, 20);
  };
  function layout() {
    if (!view || destroyed) return;
    const w = wide();
    root.classList.toggle('wide', w);
    root.classList.toggle('low', w && root.clientHeight < 480);
    view.setInset(w ? { l: 4, r: 4, t: 4, b: 4 } : { l: 0, r: 0, t: 58, b: 66 });
  }
  function onFit() {
    if (!view || !sim) return;
    const [l] = view.toScreen(-0.35, sim.H * 0.4);
    const [r] = view.toScreen(W + 0.35, sim.H * 0.4);
    root.style.setProperty('--fl', `${Math.round(l)}px`);
    root.style.setProperty('--fr', `${Math.round(r)}px`);
    const [, y] = view.toScreen(6, sim.padY - 3.1);
    el.hint.style.top = `${Math.round(y)}px`;
  }

  function startSim(options) {
    sim = createSim({ H: fieldHeight(), ...options });
    const look = LOOKS[sim.level.world];
    root.style.setProperty('--floor', look.floor);
    root.style.setProperty('--deep', look.ink);
    layout();
    view.setLevel(sim);
    acc = 0;
    endT = 0;
    shown = {};
  }

  /* ---- Sound: every hit of a combo climbs one step on a five-note scale ---- */

  const SCALE = [0, 2, 4, 7, 9];
  const lastSound = {};
  let frameSounds = 0;
  const note = (n, base = 294) => base * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
  function play(id, fn, gap = 0.035) {
    if (bot || frameSounds > 5) return;
    const now = performance.now() / 1000;
    if (now - (lastSound[id] || 0) < gap) return;
    lastSound[id] = now;
    frameSounds += 1;
    fn();
  }
  const VOICE = ['sine', 'triangle', 'square', 'sine', 'triangle'];

  function hear(e) {
    const s = sound;
    if (e.k === 'kill') {
      play('kill', () => {
        const f = note(Math.min(24, e.combo));
        const w = sim.level.world;
        s.tone(f, 0.13, VOICE[w], w === 2 ? 0.03 : 0.075, w === 3 ? f * 1.5 : f);
        s.tone(f * 2.76, 0.05, 'sine', 0.025);
        s.noise(0.05, 0.035, 4200);
      }, 0.03);
    } else if (e.k === 'crack') play('crack', () => { s.tone(note(Math.min(24, e.combo)) * 0.75, 0.06, 'triangle', 0.06); s.noise(0.03, 0.03, 2600); });
    else if (e.k === 'steel') play('steel', () => s.tone(1240, 0.08, 'triangle', 0.035, 1180));
    else if (e.k === 'disc') play('steel', () => s.tone(520, 0.1, 'square', 0.03, 380));
    else if (e.k === 'wall') play('wall', () => s.tone(300, 0.03, 'triangle', 0.035, 240));
    else if (e.k === 'pad') play('pad', () => { s.tone(190, 0.07, 'triangle', 0.11, 130); s.noise(0.025, 0.035, 900); });
    else if (e.k === 'smash') play('smash', () => { s.tone(e.perfect ? 180 : 150, 0.18, 'sawtooth', 0.09, 60); s.noise(0.12, 0.12, 1500); if (e.perfect) { s.tone(784, 0.16, 'triangle', 0.08, 1568); s.tone(1175, 0.2, 'sine', 0.05); } });
    else if (e.k === 'swing') play('swing', () => s.noise(0.06, 0.03, 700));
    else if (e.k === 'boom') play('boom', () => { s.tone(120, 0.28, 'sawtooth', 0.1, 38); s.noise(0.24, 0.15, 480); }, 0.06);
    else if (e.k === 'beam') play('beam', () => { s.tone(1568, 0.22, 'sine', 0.05, 880); s.tone(2349, 0.14, 'sine', 0.025, 1175); }, 0.05);
    else if (e.k === 'bolt') play('bolt', () => s.noise(0.09, 0.08, 3600), 0.05);
    else if (e.k === 'launch') play('launch', () => { s.tone(220, 0.16, 'triangle', 0.1, 660); s.noise(0.08, 0.06, 1200); });
    else if (e.k === 'catch') play('catch', () => { s.tone(523, 0.12, 'sine', 0.08, 784); if (e.charged) s.tone(1046, 0.25, 'triangle', 0.06, 1568); });
    else if (e.k === 'take') play('take', () => s.powerup());
    else if (e.k === 'mult') play('mult', () => { s.tone(note(8 + e.m), 0.14, 'triangle', 0.07); s.tone(note(10 + e.m), 0.2, 'triangle', 0.05); });
    else if (e.k === 'hurt') play('hurt', () => { s.tone(210, 0.25, 'sawtooth', 0.1, 70); s.noise(0.15, 0.1, 500); });
    else if (e.k === 'life') play('life', () => { s.tone(392, 0.16, 'triangle', 0.09, 196); s.tone(196, 0.3, 'sine', 0.08, 98); });
    else if (e.k === 'over') play('over', () => s.gameover());
    else if (e.k === 'clear') { [0, 2, 4, 5, 7, 9].forEach((n, i) => s.tone(note(n + 3), 0.16 + i * 0.05, 'triangle', 0.05)); s.noise(0.3, 0.08, 5000); }
    else if (e.k === 'wave') play('wave', () => { s.tone(330, 0.3, 'triangle', 0.06, 165); s.noise(0.3, 0.05, 900); });
    else if (e.k === 'charge') play('charge', () => s.tone(160, 0.4, 'sawtooth', 0.045, 330));
    else if (e.k === 'attack') play('attack', () => s.tone(420, 0.14, 'square', 0.04, 160));
    else if (e.k === 'laser') play('laser', () => { s.tone(900, 0.3, 'sawtooth', 0.06, 220); s.noise(0.2, 0.08, 2600); });
    else if (e.k === 'return') play('return', () => { s.tone(330, 0.12, 'square', 0.06, 990); s.noise(0.06, 0.08, 1800); });
    else if (e.k === 'bossHit') play('bossHit', () => { s.tone(e.d > 2 ? 110 : 170, 0.14, 'square', 0.07, 80); s.tone(note(Math.min(20, e.combo)), 0.1, 'triangle', 0.05); });
    else if (e.k === 'phase') play('phase', () => { s.tone(80, 0.5, 'sawtooth', 0.1, 200); s.noise(0.4, 0.1, 700); });
    else if (e.k === 'bossDead') { s.tone(300, 0.9, 'sawtooth', 0.11, 40); s.noise(0.8, 0.16, 600); }
    else if (e.k === 'portal') play('portal', () => s.tone(400, 0.16, 'sine', 0.07, 1300));
    else if (e.k === 'net') play('net', () => s.tone(260, 0.2, 'triangle', 0.09, 620));
    else if (e.k === 'jelly') play('jelly', () => s.tone(180, 0.12, 'sine', 0.09, 420));
    else if (e.k === 'avalanche') play('avalanche', () => { s.noise(0.35, 0.1, 380); s.tone(240, 0.3, 'triangle', 0.07, 90); });
    else if (e.k === 'shoot') play('shoot', () => s.tone(1100, 0.04, 'triangle', 0.025, 700));
    else if (e.k === 'turn') play('turn', () => s.tone(700, 0.12, 'square', 0.035, 350));
  }

  /* ---- HUD ---- */

  let popIndex = 0;
  function pop(text, x, y, big = false) {
    if (bot) return;
    const d = pops[popIndex++ % pops.length];
    const [px, py] = view.toScreen(clamp(x, 1.4, W - 1.4), y);
    d.textContent = text;
    const half = text.length * (big ? 8.5 : 6) + 10;
    d.style.left = `${clamp(px, half, root.clientWidth - half)}px`;
    d.style.top = `${py}px`;
    d.className = 'pb-pop';
    void d.offsetWidth;
    d.className = `pb-pop go${big ? ' big' : ''}`;
  }

  function banner(text, sub = '') {
    if (bot) return;
    el.banner.textContent = text;
    if (sub) {
      const small = document.createElement('small');
      small.textContent = sub;
      el.banner.appendChild(small);
    }
    el.banner.classList.remove('go');
    void el.banner.offsetWidth;
    el.banner.classList.add('go');
  }

  const set = (key, value, fn) => {
    if (shown[key] === value) return;
    shown[key] = value;
    fn(value);
  };

  const total = () => (run ? run.score : 0) + (sim?.score || 0);

  function multiplier() {
    let m = 1 + Math.min(9, Math.floor(sim.combo / 6));
    if (sim.pow.turbo > 0) m *= 3;
    if (sim.pow.nadel > 0) m *= 4;
    return m;
  }

  function drawHud() {
    if (bot || hud.hidden) return;
    set('score', total(), (v) => { el.score.textContent = fmt(v); onScore(v); });
    set('combo', sim.combo > 1 ? `${sim.combo}|${multiplier()}` : '', (v) => {
      const [c, m] = v.split('|');
      el.combo.innerHTML = v ? `Kombo ${c}${m > 1 ? ` <b>×${m}</b>` : ''}` : '';
    });
    if (sim.boss) {
      set('mid', `boss${sim.boss.name}`, () => { el.mid.innerHTML = `<b>${sim.boss.name}</b><div class="pb-hp"><i></i></div>`; });
      set('hp', Math.max(0, sim.boss.hp / sim.boss.max).toFixed(3), (v) => { el.mid.querySelector('i').style.transform = `scaleX(${v})`; });
    } else {
      set('mid', `${sim.level.name}|${sim.wave}`, () => {
        el.mid.innerHTML = `<b>${sim.level.name}</b><small>${run ? `Runde ${run.stage}` : `Stufe ${levelId + 1}`}${sim.wavesTotal > 1 ? ` · Welle ${sim.wave + 1}/${sim.wavesTotal}` : ''}</small>`;
      });
    }
    set('lives', sim.lives, (v) => { el.lives.innerHTML = v > 5 ? `<i></i>${v}` : '<i></i>'.repeat(Math.max(0, v)) || '0'; el.lives.setAttribute('aria-label', `${v} Kugeln`); });
    const active = Object.keys(sim.pow).filter((k) => sim.pow[k] > 0);
    if (sim.nets > 0) active.push('netz');
    set('pow', active.map((k) => (POWERS[k].count ? k + (k === 'netz' ? sim.nets : sim.pow[k]) : k)).join(), () => {
      el.side.innerHTML = active.map((k) => {
        const n = k === 'netz' ? sim.nets : sim.pow[k];
        return `<div class="pb-chip pb-pow${POWERS[k].risk ? ' risk' : ''}" data-k="${k}">${svg(k, 20)}<span>${POWERS[k].name}${POWERS[k].count ? ` ×${n}` : ''}</span>${POWERS[k].time ? '<i></i>' : ''}</div>`;
      }).join('');
      for (const d of el.side.children) d.max = Math.max(POWERS[d.dataset.k].time || 1, sim.pow[d.dataset.k] || 0);
    });
    for (const d of el.side.children) {
      const i = d.querySelector('i');
      if (i) i.style.transform = `scaleX(${clamp(sim.pow[d.dataset.k] / d.max, 0, 1).toFixed(2)})`;
    }
    set('hint', hintText(), (v) => { el.hint.hidden = !v; if (v) el.hint.textContent = v; });
  }

  function hintText() {
    if (sim.state !== 'play') return '';
    if (sim.aim?.serve) return sim.aim.t < 0.3 ? '' : touch ? 'Ziehen zielt, loslassen schießt' : 'Maus zielt, Klick schießt';
    if (sim.aim) return sim.aim.charged ? 'Zielschuss! Ziel und schieß' : 'Gefangen! Ziel und schieß';
    if (save.smashes < 3 && sim.playT > 1.2 && sim.playT < 14 && !sim.boss) return touch ? 'Beim Aufprall tippen: Schmetterball' : 'Beim Aufprall klicken: Schmetterball';
    if (sim.boss && sim.playT < 6) return 'Geschosse beim Aufprall zurückschlagen';
    if (sim.pad.short > 6) return 'Noch ein Treffer kostet eine Kugel';
    return '';
  }

  function onEvent(e) {
    view.event(e, sim);
    if (bot) return;
    hear(e);
    if (e.k === 'smash') {
      save.smashes += 1;
      pop(e.perfect ? 'Perfekt!' : 'Schmetterball!', e.x, e.y - 1, e.perfect);
      if (navigator.vibrate) navigator.vibrate(e.perfect ? 25 : 12);
    } else if (e.k === 'mult') pop(`×${e.m}`, sim.pad.x, sim.padY - 2, true);
    else if (e.k === 'take') pop(e.kind === 'herz' ? '+1 Kugel' : POWERS[e.kind].name, e.x, e.y - 0.9);
    else if (e.k === 'kill' && e.got >= 400) pop(`+${fmt(e.got)}`, e.x, e.y);
    else if (e.k === 'avalanche' && e.n > 3) pop(`Absturz +${e.n}`, 6, sim.padY - 4, true);
    else if (e.k === 'net') pop('Gerettet!', e.x, sim.H - 1.5);
    else if (e.k === 'return') pop('Konter!', e.x, e.y - 1, true);
    else if (e.k === 'hurt') pop(e.life ? 'Kugel verloren' : 'Getroffen!', e.x, sim.padY - 1.3);
    else if (e.k === 'wave') banner(`Welle ${e.n}`);
    else if (e.k === 'phase') banner(e.phase === 1 ? 'Jetzt wird es ernst' : 'Letzte Kraft');
    else if (e.k === 'bossDead') banner('Zerlegt!');
    else if (e.k === 'life') banner(sim.lives === 1 ? 'Letzte Kugel' : `Noch ${sim.lives} Kugeln`);
    else if (e.k === 'clear') banner('Geschafft!');
  }

  /* ---- Loop ---- */

  function frame(dt) {
    if (destroyed) return false;
    frameSounds = 0;
    if (screen === 'play' || bot) {
      // The winning moment runs in slow motion.
      acc += dt * (sim.state === 'clear' && !bot ? 0.45 : 1);
      while (acc >= DT) {
        acc -= DT;
        if (bot) bot();
        sim.step();
        if (sim.events.length) {
          const list = sim.events;
          sim.events = [];
          for (const e of list) onEvent(e);
        }
      }
      if (sim.state !== 'play') {
        endT += dt;
        if (bot) { if (endT > 1.4) demo(); } else if (endT > (sim.state === 'clear' ? 1.35 : 1.1)) finish();
      }
    }
    view.draw(sim, acc / DT, dt);
    drawHud();
    return true;
  }

  /* ---- Course of the game ---- */

  function demo() {
    const world = Math.min(4, Math.floor(Math.max(0, save.open - 1) / PER_WORLD));
    const id = world * PER_WORLD + Math.floor(Math.random() * 8);
    startSim({ level: LEVELS[id], seed: (Math.random() * 1e9) | 0, lives: 99 });
    bot = createBot(sim, 0.9);
  }

  function enter(name) {
    screen = name;
    ui.innerHTML = '';
    hud.hidden = name !== 'play';
    root.classList.toggle('is-play', name === 'play');
  }

  function playLevel(id) {
    run = null;
    levelId = id;
    bot = null;
    enter('play');
    startSim({ level: LEVELS[id], diff: DIFFS[save.diff], seed: (Math.random() * 1e9) | 0 });
    el.ups.innerHTML = '';
    const level = LEVELS[id];
    banner(level.name, level.index === 0 ? `${WORLDS[level.world].name}: ${WORLDS[level.world].text}` : '');
    onScore(0);
  }

  function startRun() {
    if (!net) seed = (Math.random() * 2 ** 31) | 0;
    run = { stage: 0, ups: {}, score: 0, lives: DIFFS[save.diff].lives, rand: rng(seed), last: -1, combo: 0, smashes: 0 };
    onScore(0);
    nextStage();
  }

  function nextStage() {
    run.stage += 1;
    const next = runStage(run.stage, run.rand, run.last);
    run.last = next.world;
    run.next = next;
    bot = null;
    enter('play');
    startSim({ level: next.level, diff: DIFFS[save.diff], seed: Math.floor(run.rand() * 1e9), ups: run.ups, lives: run.lives, extra: next.extra });
    el.ups.innerHTML = Object.entries(run.ups).map(([id, n]) => `<div class="pb-chip pb-up" title="${UPGRADES[id].name}">${svg(id, 20)}${n > 1 ? `×${n}` : ''}</div>`).join('');
    banner(next.level.boss ? next.level.boss.name : `Runde ${run.stage}`, next.mod || (next.level.boss ? '' : WORLDS[next.world].name));
  }

  function finish() {
    const won = sim.state === 'clear';
    persist();
    if (run) {
      run.score += sim.score + (won ? 200 * run.stage : 0);
      run.combo = Math.max(run.combo, sim.maxCombo);
      run.smashes += sim.smashes;
      run.lives = sim.lives;
      sim.score = 0;
      onScore(run.score);
      if (won) return showPicks();
      return showRunEnd();
    }
    showLevelEnd(won);
  }

  /* ---- Screens ---- */

  const starRow = (n) => `<div class="pb-stars" role="img" aria-label="${n} von 3 Sternen">${[0, 1, 2].map((i) => svg('stern').replace('<svg', `<svg class="${i < n ? 'on' : ''}"`)).join('')}</div>`;

  function showStart() {
    enter('start');
    if (!bot) demo();
    const TILE = [['#ff8a35', '#33200b'], ['#ffcb2e', '#33200b'], ['#1f9a56', '#fff'], ['#f272ad', '#33200b'], ['#fff6e6', '#33200b'], ['#e02a1c', '#fff']];
    let n = 0;
    const word = (text) => `<span>${[...text].map((c) => { const [a, b] = TILE[(n++ * 5 + 1) % 6]; return `<i style="--c:${a};--t:${b}">${c}</i>`; }).join('')}</span>`;
    const next = Math.min(LEVELS.length - 1, save.next ?? 0);
    const stars = Object.values(save.stars[save.diff] || {}).reduce((a, b) => a + b, 0);
    const best = Math.max(save.run[save.diff] || 0, mode === 'lauf' && net ? getBest?.() || 0 : 0);
    ui.innerHTML = `<div class="pb-screen">
      <div class="pb-title" role="heading" aria-level="1" aria-label="Prism Breaker">${word('PRISM')}${word('BREAKER')}</div>
      <div class="pb-card">
        <div class="pb-two" role="group" aria-label="Spielart">
          <button class="pb-mode" data-mode="reise" aria-pressed="${mode === 'reise'}"><b>Reise</b><small>45 Stufen, ${stars} von 135 Sternen</small></button>
          <button class="pb-mode" data-mode="lauf" aria-pressed="${mode === 'lauf'}"><b>Lauf</b><small>${best ? `Rekord ${fmt(best)}` : 'Endlos, nach jeder Runde stärker'}</small></button>
        </div>
        <div class="pb-seg" role="group" aria-label="Schwierigkeit">${Object.entries(DIFFS).map(([id, d]) => `<button data-diff="${id}" aria-pressed="${save.diff === id}">${d.name}</button>`).join('')}</div>
        <button class="pb-main" data-go="start">${mode === 'lauf' ? 'Lauf starten' : `Stufe ${next + 1} spielen`}</button>
        ${mode === 'reise' ? '<div class="pb-row"><button class="pb-quiet" data-go="map">Alle Stufen</button></div>' : ''}
      </div></div>`;
  }

  function showMap() {
    enter('map');
    const mine = save.stars[save.diff] || {};
    ui.innerHTML = `<div class="pb-screen"><div class="pb-card pb-map">
      <header><button class="pb-quiet pb-back" data-go="menu" aria-label="Zurück">${svg('zurueck', 22)}</button><h2>Stufen</h2><b>${DIFFS[save.diff].name}</b></header>
      <div class="pb-worlds">${WORLDS.map((w, i) => {
        const look = LOOKS[i];
        const dark = i === 4 || i === 0 || i === 3;
        return `<section class="pb-world" style="--wf:${i === 0 ? '#0c7f78' : i === 3 ? '#0d6791' : look.floor};--wi:${dark ? '#fff' : look.ink}"><h3>${w.name}</h3><p>${w.text}</p><div class="pb-levels">${LEVELS.slice(i * PER_WORLD, (i + 1) * PER_WORLD).map((l) => {
          const open = l.id < save.open + 1;
          return `<button class="pb-lv${l.boss ? ' boss' : ''}" data-level="${l.id}" ${open ? '' : 'disabled'} aria-label="Stufe ${l.id + 1}, ${l.name}${open ? '' : ', noch zu'}">${!open ? svg('schloss', 22) : `${l.boss ? svg('krone', 22) : l.id + 1}${starRow(mine[l.id] || 0)}`}</button>`;
        }).join('')}</div></section>`;
      }).join('')}</div></div></div>`;
    ui.querySelector(`[data-level="${Math.min(save.next ?? 0, 44)}"]`)?.scrollIntoView({ block: 'center' });
  }

  function showLevelEnd(won) {
    enter('end');
    const level = LEVELS[levelId];
    const fast = sim.playT <= level.par;
    const clean = sim.lost === 0;
    const stars = won ? 1 + clean + fast : 0;
    const best = (save.best[save.diff] ||= {});
    const before = best[levelId] || 0;
    const record = won && sim.score > before;
    if (won) {
      best[levelId] = Math.max(best[levelId] || 0, sim.score);
      const mine = (save.stars[save.diff] ||= {});
      mine[levelId] = Math.max(mine[levelId] || 0, stars);
      save.open = Math.max(save.open, levelId + 2);
      save.next = Math.min(LEVELS.length - 1, levelId + 1);
    }
    persist();
    const last = levelId === LEVELS.length - 1;
    ui.innerHTML = `<div class="pb-screen"><div class="pb-card pb-end">
      <h2>${won ? (last ? 'Alles zerlegt!' : `${level.name} geschafft`) : 'Keine Kugeln mehr'}</h2>
      ${won ? starRow(stars) : ''}
      <div class="pb-num pb-total">${fmt(sim.score)}</div>
      <div class="pb-facts">
        ${record ? `<span>Neue Bestmarke</span><b>+${fmt(sim.score - before)}</b>` : `<span>Bestmarke</span><b>${fmt(best[levelId] || 0)}</b>`}
        <span class="${clean ? '' : 'no'}">Kugeln verloren</span><b>${sim.lost}</b>
        <span class="${fast ? '' : 'no'}">Zeit, Ziel ${level.par} s</span><b>${Math.round(sim.playT)} s</b>
        <span>Beste Kombo</span><b>${sim.maxCombo}</b>
      </div>
      <button class="pb-main" data-go="${won && !last ? 'next' : 'again'}">${won && !last ? 'Nächste Stufe' : 'Noch einmal'}</button>
      <div class="pb-row">${won && !last ? '<button class="pb-quiet" data-go="again">Noch einmal</button>' : ''}<button class="pb-quiet" data-go="map">Stufen</button><button class="pb-quiet" data-go="menu">Menü</button></div>
    </div></div>`;
    armed();
  }

  function showPicks() {
    enter('pick');
    const ids = offerUpgrades(run.ups, run.rand, run.lives);
    ui.innerHTML = `<div class="pb-screen"><div class="pb-card pb-pickcard">
      <h2>Runde ${run.stage} geschafft</h2><p>${fmt(run.score)} Punkte. Such dir eine Verbesserung aus.</p>
      <div class="pb-picks three">${ids.map((id) => {
        const u = UPGRADES[id];
        const have = run.ups[id] || 0;
        return `<button class="pb-pick${u.risk ? ' risk' : ''}" data-pick="${id}"><span>${svg(id, 28)}</span><div><b>${u.name}${have ? ` ${have + 1}` : ''}</b><small>${u.risk ? '<em>Riskant.</em> ' : ''}${u.text}</small></div></button>`;
      }).join('')}</div></div></div>`;
    armed();
  }

  function showRunEnd() {
    enter('end');
    const old = save.run[save.diff] || 0;
    save.run[save.diff] = Math.max(old, run.score);
    persist();
    const ups = Object.entries(run.ups);
    ui.innerHTML = `<div class="pb-screen"><div class="pb-card pb-end">
      <h2>${run.score > old && old ? 'Neuer Rekord' : 'Lauf vorbei'}</h2>
      <div class="pb-num pb-total">${fmt(run.score)}</div>
      <div class="pb-facts"><span>Runde</span><b>${run.stage}</b><span>Beste Kombo</span><b>${run.combo}</b><span>Schmetterbälle</span><b>${run.smashes}</b>${old ? `<span>Rekord</span><b>${fmt(Math.max(old, run.score))}</b>` : ''}</div>
      ${ups.length ? `<p>${ups.map(([id, n]) => UPGRADES[id].name + (n > 1 ? ` ×${n}` : '')).join(', ')}</p>` : ''}
      <button class="pb-main" data-go="again">Neuer Lauf</button>
      <div class="pb-row"><button class="pb-quiet" data-go="menu">Menü</button></div>
    </div></div>`;
    armed();
  }

  // Frantic clicking at the end of a stage must not press a button that has just appeared.
  let armedAt = 0;
  function armed() { armedAt = performance.now() + 450; }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || paused || performance.now() < armedAt) return;
    sound.click();
    const d = b.dataset;
    if (d.mode) { mode = d.mode; if (!net) save.mode = mode; persist(); showStart(); ui.querySelector(`[data-mode="${mode}"]`).focus({ preventScroll: true }); }
    else if (d.diff) { save.diff = d.diff; persist(); showStart(); ui.querySelector(`[data-diff="${d.diff}"]`).focus({ preventScroll: true }); }
    else if (d.level) playLevel(Number(d.level));
    else if (d.pick) {
      run.ups[d.pick] = (run.ups[d.pick] || 0) + 1;
      if (d.pick === 'herz') run.lives += 2;
      if (d.pick === 'letzte') run.lives -= 1;
      nextStage();
    } else if (d.go) go(d.go);
  }

  function go(where) {
    if (where === 'start') { if (mode === 'lauf') startRun(); else playLevel(Math.min(LEVELS.length - 1, save.next ?? 0)); }
    else if (where === 'map') showMap();
    else if (where === 'menu') { run = null; showStart(); }
    else if (where === 'next') playLevel(levelId + 1);
    else if (where === 'again') { if (run) startRun(); else playLevel(levelId); }
  }

  /* ---- Input ---- */

  let drag = null;
  const local = (e) => {
    const r = root.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const active = () => screen === 'play' && sim && !paused;

  function onMove(e) {
    if (!active()) return;
    if (e.pointerType === 'mouse') {
      const [x, y] = view.toField(...local(e));
      if (sim.aim) sim.aimAt(x, y);
      else sim.setPad(x);
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const unit = W / Math.max(1, view.toScreen(W, sim.padY)[0] - view.toScreen(0, sim.padY)[0]);
    const dx = (e.clientX - drag.x) * unit;
    drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (sim.aim) {
      sim.aimBy(dx * 0.2);
      drag.aimed = true;
      return;
    }
    sim.setPad(sim.pad.x + dx * 1.2);
    // A quick flick upwards is a swing.
    const now = performance.now();
    drag.path.push([now, e.clientY]);
    while (drag.path.length && now - drag.path[0][0] > 90) drag.path.shift();
    if (drag.path.length && drag.path[0][1] - e.clientY > 24) {
      drag.path.length = 0;
      sim.press();
    }
  }

  function onDown(e) {
    if (e.target.closest('button') || !active()) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      onMove(e);
      sim.press();
      return;
    }
    if (drag) { sim.press(); return; } // second finger
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, path: [], aimed: Boolean(sim.aim) };
    try { root.setPointerCapture(e.pointerId); } catch { /* pointer is gone already */ }
    if (!sim.aim) sim.press();
  }

  function onUp(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const aimed = drag.aimed;
    drag = null;
    if (active() && sim.aim && aimed && e.type === 'pointerup') sim.press();
  }

  const held = { l: false, r: false };
  function keyDir() {
    if (sim) sim.keyDir = active() ? (held.r ? 1 : 0) - (held.l ? 1 : 0) : 0;
  }
  function onKey(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const down = e.type === 'keydown';
    if (k === 'arrowleft' || k === 'a' || k === 'arrowright' || k === 'd') {
      if (down && !active()) {
        if (k.startsWith('arrow') && down) moveFocus(k === 'arrowleft' ? -1 : 1, e);
        return;
      }
      if (down) e.preventDefault();
      if (k === 'arrowleft' || k === 'a') held.l = down;
      else held.r = down;
      keyDir();
    } else if (down && (k === ' ' || k === 'arrowup' || k === 'w' || k === 'enter')) {
      if (active()) {
        e.preventDefault();
        if (!e.repeat) sim.press();
      } else if ((k === ' ' || k === 'enter') && !(document.activeElement && root.contains(document.activeElement) && document.activeElement.closest('.pb button'))) {
        e.preventDefault();
        if (!e.repeat && performance.now() >= armedAt) ui.querySelector('.pb-main, .pb-pick')?.click();
      }
    }
  }
  function moveFocus(step, e) {
    const list = [...ui.querySelectorAll('button:not(:disabled)')];
    if (!list.length) return;
    e.preventDefault();
    const at = list.indexOf(document.activeElement);
    list[(at + step + list.length) % list.length].focus();
  }
  const release = () => { held.l = held.r = false; drag = null; keyDir(); };

  root.addEventListener('click', onClick);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', release);

  view = createView($('.pb-stage'));
  view.onFit = onFit;
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  showStart();
  view.stage.onFrame(frame);

  return {
    restart() {
      release();
      if (screen === 'start' || screen === 'map') return;
      go('again');
    },
    setPaused(value) {
      paused = Boolean(value);
      release();
      view.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      persist();
      offs.forEach((off) => off());
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', release);
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get sim() { return sim; }, play: playLevel, startRun, bot: () => { bot = null; const b = createBot(sim, 1); const step = sim.step; sim.step = () => { b(); step(); }; }, view },
  };
}
