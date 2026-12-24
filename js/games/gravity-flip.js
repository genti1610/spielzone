// Gravity Flip: screens, input, sound and progress. Rules: gravity-flip/sim.js, courses: chunks.js, picture: view.js.
import { DT, DIFFS, FIRST, between, buildLevel, clone, createCourse, createRun, extendEndless, follow, paceAt, rng, sampleOf, solve, step, tap } from './gravity-flip/sim.js';
import { LEVELS, WORLDS, COINS } from './gravity-flip/chunks.js';
import { createView, LOOKS } from './gravity-flip/view.js';
import { CSS, svg } from './gravity-flip/style.js';
import { EN } from './gravity-flip/texts.js';
import { createTogether } from '../net/ghosts.js';
import { addStrings, locale, onLang, t } from '../i18n.js';

addStrings(EN);

const KEY = 'spielzone_gravity_v1';
const PER = 6;
const fmt = (n) => Math.round(n).toLocaleString(locale());
const ZONE_TEXT = {
  hoch: 'Zone: Es geht immer nach oben', runter: 'Zone: Es geht immer nach unten', sturz: 'Gefälle: Du wirst immer schneller', steig: 'Steigung: Du wirst langsamer',
  leicht: 'Schwerelos: Du kannst in der Luft drehen', schwer: 'Doppelte Schwerkraft: Du fällst schneller', sperre: 'Gesperrt: Hier kannst du nicht drehen',
};
const WHY = { stachel: 'Aufgespießt', wand: 'Gegen die Wand', kugel: 'Überrollt', klemme: 'Eingeklemmt', sturz: 'Ins Leere gefallen' };

function readSave() {
  const empty = { diff: 'normal', mode: 'reise', open: 1, next: 0, stars: {}, best: {}, flips: 0, seen: {} };
  try {
    const data = { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    if (!DIFFS[data.diff]) data.diff = 'normal';
    return data;
  } catch {
    return empty;
  }
}

export function mountGravityFlip(container, { onScore, sound, net }) {
  const save = readSave();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
  const touch = matchMedia('(pointer: coarse)').matches;
  const root = document.createElement('div');
  root.className = 'gf';
  root.innerHTML = `<style>${CSS}</style><div class="gf-stage"></div>
    <div class="gf-hud" hidden><div class="gf-bar"></div><div class="gf-hint off"></div><div class="gf-ban" aria-live="polite"></div></div>
    <div class="gf-ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.gf-hud');
  const bar = $('.gf-bar');
  const hint = $('.gf-hint');
  const ban = $('.gf-ban');
  const ui = $('.gf-ui');

  let view = null;
  let run = null;
  let screen = 'start';
  let mode = net ? 'endlos' : save.mode;
  let level = 0;
  let endless = false;
  let lives = 0;
  let falls = 0;
  let coins = 0;
  let mark = null; // where the next attempt starts: { run, coins }
  let hold = 0;
  let deadT = 0;
  let acc = 0;
  let plan = null;
  let auto = null; // tests only
  let rand = null;
  let hintT = 0;
  let paused = false;
  let destroyed = false;
  let armedAt = 0;
  let shown = '';
  let seed = (Math.random() * 2 ** 31) | 0;
  const offs = [];
  const diff = () => (net ? 'normal' : save.diff);

  let party = null; // the common race, only online
  let film = null; // run and course one watches
  /* ---- Together: everybody in the same course ---- */

  function open() {
    party = createTogether({
      root, net, sound, first: FIRST, mix: between, unit: fmt,
      onPrepare(round) {
        seed = round.seed;
        endless = true;
        film = null;
        begin();
        hold = Infinity;
        view.waiting = true;
      },
      onGo(late) {
        hold = 0;
        acc = Math.min(late, 0.25);
        view.waiting = false;
      },
      onWatch() { view.waiting = false; },
      onLost() { run.dead = run.dead || 'wand'; },
    });
  }
  let was = '';
  function tell() {
    const now = sampleOf(run);
    // a turn, a landing or another fall
    const id = [3, 4, 5, 8, 9, 10].map((i) => now[i]).join();
    party.record(run.t, now, score(), id !== was);
    was = id;
  }
  /** All have the same pace. The others are shown as they were a moment ago, exactly, and so run right behind. */
  function others(x, skip = null) {
    const all = party.ghosts().filter((q) => q.id !== skip);
    const room = Math.max(0, view.behind - 0.8);
    return all.map((q, i) => {
      const late = Math.min(70, Math.max(0, (room / paceAt(x)) * 1000 - 200) / Math.max(1, all.length)) * (i + 1);
      const o = q.dead ? q.s : q.at(Math.max(0, q.time - late));
      const start = Math.min(0.65, 1.3 / all.length) * (i + 1) * Math.max(0, 1 - (o.x - 1.5) / 10);
      return { id: q.id, color: q.color, alpha: q.alpha, ...o, x: q.dead ? o.x : o.x - start, v: paceAt(o.x), dead: q.dead, now: q.s.x + (paceAt(q.s.x) * q.lag) / 1000 };
    });
  }
  function names(list, x) {
    const w = root.clientWidth;
    const h = root.clientHeight;
    const up = view.upright;
    party.labels(view.marks.flatMap((m, i) => {
      const { now, dead } = list[i];
      const d = now - x;
      const far = `${fmt(Math.abs(d))} m`;
      const back = up ? m.y > h - 6 : m.x < 6;
      if (!back && !(up ? m.y < 6 : m.x > w - 6)) return [{ ...m, text: !dead && hold !== Infinity && Math.abs(d) > 4 ? far : '' }];
      if (dead) return [];
      const place = up ? { x: w / 2, y: back ? h - (party.phase === 'watch' ? 92 : 20) : 66, edge: back ? 180 : 0 } : { x: back ? 10 : w - 10, y: Math.max(66, h * 0.13), edge: back ? -90 : 90 };
      return [{ id: m.id, ...place, far: Math.abs(d), text: far }];
    }));
  }
  function watch(dt) {
    const q = party.watched();
    if (!q) return false;
    if (!film || film.id !== q.id || q.s.x < film.run.x - 5) {
      const course = createCourse(7.2);
      course.endless = true;
      film = { id: q.id, rand: rng(seed), run: createRun(course), dead: false };
      film.run.ev = [];
      extendEndless(course, film.rand);
      view.setRun(film.run);
    }
    const r = film.run;
    while (r.course.w < q.s.x + 60) extendEndless(r.course, film.rand);
    if (!film.dead) follow(r, q.s);
    if (q.dead && !film.dead) { film.dead = true; r.dead = 'wand'; r.ev.push({ k: 'dead', why: 'wand' }); }
    for (const e of r.ev.splice(0)) view.event(e);
    const list = others(q.s.x, q.id);
    view.draw(r.x, dt, { others: list, tint: q.color });
    names(list, q.s.x + (paceAt(q.s.x) * q.lag) / 1000);
    const id = `film ${q.score}`;
    if (id !== shown) { shown = id; bar.innerHTML = `<div class="gf-tag"><span class="gf-num" data-s>${fmt(q.score)}</span></div>`; }
    return true;
  }

  function layout() {
    root.classList.toggle('up', root.clientHeight > root.clientWidth * 1.05);
    root.classList.toggle('low', root.clientHeight < 480);
  }

  /* ---- Course of the game ---- */

  const score = () => (endless ? Math.max(0, Math.floor(run.x - 1.5)) + coins * 10 : coins * 10 + Math.floor(Math.max(0, run.x - 1.5)));

  function begin() {
    enter('play');
    lives = endless ? (diff() === 'leicht' ? 3 : 1) : DIFFS[diff()].lives;
    falls = 0;
    coins = 0;
    let course;
    if (endless) {
      rand = rng(seed);
      course = createCourse(7.2);
      course.endless = true;
      while (course.w < 60) extendEndless(course, rand);
    } else course = buildLevel(level);
    run = createRun(course, { speed: DIFFS[diff()].speed });
    run.ev = [];
    mark = { run: clone(run), coins: 0 };
    hold = 0.7;
    deadT = 0;
    acc = 0;
    shown = '';
    view.setLook(endless ? 0 : Math.floor(level / PER));
    view.setRun(run);
    onScore(0);
    if (!endless) banner(t(LEVELS[level].n), t('Level {n}', { n: level + 1 }));
    if (save.flips < 4) say(t(touch ? 'Tippen dreht die Schwerkraft um' : 'Leertaste oder Klick dreht die Schwerkraft um'), 6);
  }

  function again() {
    run = clone(mark.run);
    run.ev = [];
    coins = mark.coins;
    view.setRun(run, { fresh: false });
    hold = 0.45;
    deadT = 0;
    acc = 0;
  }

  function demo() {
    const w = Math.min(3, Math.floor(Math.max(0, save.open - 1) / PER));
    const course = buildLevel(w * PER + Math.floor(Math.random() * PER));
    run = createRun(course, { speed: 0.9 });
    run.ev = [];
    const r = solve(run, { slack: 4, every: 6, width: 40, until: 78 });
    plan = r.ok ? r.taps : [];
    run.tick = 0;
    run.until = r.ok ? 76 : Math.max(8, r.x - 14);
    view.setLook(w);
    view.setRun(run);
    acc = 0;
  }

  const fallen = () => {
    falls += 1;
    lives -= 1;
    sound.tone(210, 0.2, 'sawtooth', 0.08, 70);
    sound.noise(0.18, 0.12, 700);
    [0, 70, 130, 210].forEach((d, i) => later(() => sound.tone(300 + ((i * 137) % 260), 0.05, 'triangle', 0.07, 160), 120 + d));
    if (navigator.vibrate) navigator.vibrate(40);
    if (party) {
      party.finish(score(), sampleOf(run), run.t);
      save.best[diff()] = Math.max(save.best[diff()] || 0, score());
      persist();
    }
    if (lives > 0) banner(t(WHY[run.dead]), lives > 50 ? '' : lives === 1 ? t('Letzter Versuch') : t('Noch {n} Versuche', { n: lives }));
    else banner(t(WHY[run.dead]));
  };
  const timers = new Set();
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms);
    timers.add(id);
  }

  function onEvent(e) {
    view.event(e);
    if (screen !== 'play') return;
    if (e.k === 'flip') {
      if (e.how === 'zone' || e.how === 'trampolin') return;
      save.flips += 1;
      sound.tone(e.g > 0 ? 260 : 420, 0.13, 'triangle', 0.08, e.g > 0 ? 560 : 200);
    } else if (e.k === 'land') { sound.tone(150, 0.05, 'triangle', 0.09, 95); sound.noise(0.03, 0.04, 800); }
    else if (e.k === 'coin') {
      const big = e.m.k === 'S';
      coins += big ? 5 : 1;
      const f = 660 * 2 ** ((coins % 8) / 12);
      sound.tone(f, 0.09, 'triangle', 0.07, f * 1.5);
      if (big) { sound.tone(f * 1.5, 0.25, 'triangle', 0.07, f * 2); banner('+5'); }
    } else if (e.k === 'ring') { sound.powerup(); say(t('Ein Flip in der Luft'), 2); }
    else if (e.k === 'schalter') { sound.tone(180, 0.07, 'square', 0.06, 240); sound.tone(520, 0.12, 'triangle', 0.07, 780); }
    else if (e.k === 'trampolin') sound.tone(170, 0.25, 'sine', 0.12, 620);
    else if (e.k === 'tempo') sound.tone(e.g > 1 ? 300 : 500, 0.25, 'triangle', 0.06, e.g > 1 ? 700 : 250);
    else if (e.k === 'zone') {
      sound.tone(240, 0.3, 'sine', 0.06, 360);
      if ((save.seen[e.zone] || 0) < 3) { save.seen[e.zone] = (save.seen[e.zone] || 0) + 1; say(t(ZONE_TEXT[e.zone]), 2.4); }
    } else if (e.k === 'twin') { sound.tone(500, 0.2, 'triangle', 0.07, 900); if ((save.seen.twin || 0) < 3) { save.seen.twin = (save.seen.twin || 0) + 1; say(t('Ihr lauft jetzt zu zweit. Beide müssen durchkommen'), 3); } }
    else if (e.k === 'goal') [0, 4, 7, 12, 16].forEach((n, i) => later(() => sound.tone(392 * 2 ** (n / 12), 0.2, 'triangle', 0.08), i * 80));
    else if (e.k === 'dead') fallen();
  }

  function advance() {
    if (plan) {
      if (plan.includes(run.tick)) tap(run);
      run.tick += 1;
      if (run.x > run.until) { demo(); return; }
    }
    if (auto && auto.taps.includes(auto.n++)) tap(run);
    step(run);
    if (party && !run.dead) tell();
    if (!plan) {
      const { course } = run;
      if (endless) {
        if (course.w < run.x + 60) extendEndless(course, rand);
      }
      // checkpoints: the next attempt starts here
      const flag = endless ? (diff() === 'leicht' ? course.parts.find((p) => p.x0 + 1 > mark.run.x + 0.5 && p.x0 + 1 <= run.x)?.x0 : undefined) : DIFFS[diff()].flags && course.flags.find((f) => f > mark.run.x && f <= run.x);
      if (flag && run.a.ground && !run.dead && !run.b) {
        mark = { run: clone(run), coins };
        if (!endless) { banner(t('Checkpoint')); sound.tone(523, 0.12, 'triangle', 0.07, 784); }
      }
    }
    if (run.ev.length) {
      const list = run.ev;
      run.ev = [];
      for (const e of list) onEvent(e);
    }
  }

  function frame(dt) {
    if (destroyed || !run) return true;
    const phase = party?.tick();
    if ((phase === 'watch' || (phase === 'end' && film)) && watch(dt)) return true;
    const live = screen === 'play' || plan;
    if (live && hold > 0 && !plan) hold -= dt;
    else if (live && !run.dead) {
      acc += dt;
      while (acc >= DT && !run.dead) { acc -= DT; const r = run; advance(); if (r !== run) break; }
    } else if (live) {
      deadT += dt;
      acc = 0;
      if (party) { /* the common round goes on */ } else if (plan) { if (deadT > 1) { deadT = 0; demo(); } }
      else if (run.dead === 'ziel') { if (deadT > 1.1) finish(true); }
      else if (deadT > (lives > 0 ? 0.8 : 1.2)) { if (lives > 0) again(); else finish(false); }
    }
    const rest = hold > 0 || run.dead ? 0 : acc * run.course.v * run.speed * run.tempo;
    const list = party && phase !== 'wait' ? others(run.x) : null;
    view.draw(run.x + rest, dt, { others: list });
    if (list) names(list, run.x);
    drawHud(dt);
    return true;
  }

  /* ---- HUD ---- */

  function drawHud(dt) {
    if (screen !== 'play') return;
    if (hintT > 0 && (hintT -= dt) <= 0) hint.classList.add('off');
    const caps = lives > 9 ? '' : `<div class="gf-tag gf-lives" role="img" aria-label="${t('{n} Versuche', { n: lives })}">${endless ? (lives > 1 ? svg('leben').repeat(lives) : '') : Array.from({ length: DIFFS[diff()].lives }, (_, i) => svg('leben', i < lives ? '' : 'no')).join('')}</div>`;
    const id = `${coins}|${lives}|${endless}`;
    if (id !== shown) {
      shown = id;
      bar.innerHTML = endless
        ? `<div class="gf-tag"><span class="gf-num" data-s></span></div><div class="gf-tag">${svg('muenze')}<span class="gf-num">${coins}</span></div>${lives > 1 ? caps : ''}`
        : `<div class="gf-tag">${svg('muenze')}<span class="gf-num">${coins}</span></div><div class="gf-way"><u><i></i>${run.course.flags.map((f) => `<s style="left:${(f / run.course.goal) * 100}%"></s>`).join('')}<em></em></u></div>${caps}`;
    }
    if (endless) {
      const s = score();
      const n = bar.querySelector('[data-s]');
      if (n.textContent !== fmt(s)) { n.textContent = fmt(s); onScore(s); }
    } else {
      const k = Math.max(0, Math.min(1, run.x / run.course.goal));
      bar.querySelector('.gf-way i').style.transform = `scaleX(${k})`;
      bar.querySelector('.gf-way em').style.left = `${k * 100}%`;
    }
  }
  function say(text, seconds) {
    hint.textContent = text;
    hint.classList.remove('off');
    hintT = seconds;
  }
  function banner(text, sub = '') {
    ban.textContent = text;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; ban.appendChild(s); }
    ban.classList.remove('go');
    void ban.offsetWidth;
    ban.classList.add('go');
  }

  /* ---- Screens ---- */

  const stars = (n) => `<div class="gf-stars" role="img" aria-label="${t('{n} von {m} Sternen', { n, m: 3 })}">${[0, 1, 2].map((i) => svg('stern', i < n ? 'on' : '')).join('')}</div>`;
  const mine = () => (save.stars[save.diff] ||= {});

  function enter(name) {
    screen = name;
    ui.innerHTML = '';
    hud.hidden = name !== 'play';
    hint.classList.add('off');
    ban.classList.remove('go');
    if (name === 'play') plan = null;
    view.menu = name !== 'play';
    armedAt = performance.now() + (name === 'end' ? 450 : 0);
  }

  function showStart() {
    enter('start');
    if (!plan) demo();
    const next = Math.min(save.next, LEVELS.length - 1);
    const sum = Object.values(mine()).reduce((a, b) => a + b, 0);
    const best = save.best[diff()] || 0;
    const travel = mode === 'reise';
    ui.innerHTML = `<div class="gf-screen">
      <div class="gf-title" role="heading" aria-level="1" aria-label="Gravity Flip"><span aria-hidden="true">Gravity</span><span aria-hidden="true">Flip</span></div>
      <div class="gf-card">
        <button class="gf-main" data-go="start">${travel ? t('Level {n} spielen', { n: next + 1 }) : t('Start')}</button>
        <div class="gf-seg" role="group" aria-label="${t('Spielart')}"><button data-mode="reise" aria-pressed="${travel}">Level</button><button data-mode="endlos" aria-pressed="${!travel}">${t('Endlos')}</button></div>
        <div class="gf-seg" role="group" aria-label="${t('Schwierigkeit')}">${Object.entries(DIFFS).map(([id, d]) => `<button data-diff="${id}" aria-pressed="${save.diff === id}">${t(d.name)}</button>`).join('')}</div>
        <p class="gf-note">${t(travel ? DIFFS[save.diff].text : save.diff === 'leicht' ? 'Etwas langsamer, drei Versuche' : save.diff === 'normal' ? 'Ein Versuch' : 'Schneller, ein Versuch')}</p>
        ${travel ? `<div class="gf-row"><button class="gf-quiet" data-go="map">${t('Alle Level')}<span style="color:var(--soft)">${t('{n} von {m} Sternen', { n: sum, m: LEVELS.length * 3 })}</span></button></div>` : best ? `<p>${t('Highscore {n}', { n: fmt(best) })}</p>` : ''}
      </div></div>`;
  }

  function showMap() {
    enter('map');
    ui.innerHTML = `<div class="gf-screen"><div class="gf-card gf-map">
      <header><button class="gf-quiet gf-back" data-go="menu" aria-label="${t('Zurück')}">${svg('zurueck')}</button><h2>${t('Alle Level')}</h2><b>${t(DIFFS[save.diff].name)}</b></header>
      <div class="gf-worlds">${WORLDS.map((w, i) => {
        const l = LOOKS[i];
        return `<section class="gf-world" style="--wb:${l.stone};--wl:${l.edge}"><h3>${t(w.name)}</h3><p>${t(w.text)}</p><div class="gf-lvs">${LEVELS.slice(i * PER, (i + 1) * PER).map((lv, k) => {
          const id = i * PER + k;
          const open = id < save.open;
          return `<button class="gf-lv" data-level="${id}" ${open ? '' : 'disabled'} aria-label="${t('Level {n}', { n: id + 1 })}, ${t(lv.n)}${open ? '' : `, ${t('gesperrt')}`}">${open ? id + 1 + stars(mine()[id] || 0) : svg('schloss')}</button>`;
        }).join('')}</div></section>`;
      }).join('')}</div></div></div>`;
    ui.querySelector(`[data-level="${Math.min(save.next, LEVELS.length - 1)}"]`)?.scrollIntoView({ block: 'center' });
  }

  function finish(won) {
    if (endless) return endRun();
    enter('end');
    const need = COINS[level];
    const n = won ? 1 + (coins >= need) + (falls === 0) : 0;
    if (won) {
      mine()[level] = Math.max(mine()[level] || 0, n);
      save.open = Math.max(save.open, Math.min(LEVELS.length, level + 3));
      save.next = Math.min(LEVELS.length - 1, level + 1);
      onScore(score() + 100 * n);
    }
    persist();
    const last = level === LEVELS.length - 1;
    const row = (ok, text, value) => `${svg(ok ? 'haken' : 'kreuz', ok ? '' : 'no')}<span>${text}</span><b>${value}</b>`;
    ui.innerHTML = `<div class="gf-screen"><div class="gf-card gf-end">
      <h2>${t(won ? (last ? 'Alle Level geschafft' : 'Geschafft') : 'Game over')}</h2>
      ${won ? stars(n) : ''}
      <div class="gf-facts">${won ? row(true, t('Ziel erreicht'), '') : row(false, t('Weg bis zum Ziel'), `${Math.floor((run.x / run.course.goal) * 100)} %`)}${row(coins >= need, t('Münzen, Ziel {n}', { n: need }), coins)}${row(won && falls === 0, t('Ohne Fehlversuch'), falls || '')}</div>
      <button class="gf-main" data-go="${won && !last ? 'next' : 'again'}">${t(won && !last ? 'Nächstes Level' : 'Nochmal')}</button>
      <div class="gf-row">${won && !last ? `<button class="gf-quiet" data-go="again">${t('Nochmal')}</button>` : ''}<button class="gf-quiet" data-go="map">${t('Alle Level')}</button><button class="gf-quiet" data-go="menu">${t('Menü')}</button></div></div></div>`;
  }

  function endRun() {
    const s = score();
    enter('end');
    const old = save.best[diff()] || 0;
    save.best[diff()] = Math.max(old, s);
    persist();
    onScore(s);
    ui.innerHTML = `<div class="gf-screen"><div class="gf-card gf-end">
      <h2>${t(s > old && old ? 'Neuer Highscore' : 'Game over')}</h2><div class="gf-num gf-total">${fmt(s)}</div>
      <div class="gf-facts">${svg('haken')}<span>${t('Strecke')}</span><b>${fmt(run.x)} m</b>${svg('muenze')}<span>${t('Münzen')}</span><b>${coins}</b>${svg('stern')}<span>${t('Highscore')}</span><b>${fmt(Math.max(old, s))}</b></div>
      <button class="gf-main" data-go="again">${t('Nochmal')}</button><div class="gf-row"><button class="gf-quiet" data-go="menu">${t('Menü')}</button></div></div></div>`;
  }

  function go(where) {
    if (where === 'start') { endless = mode === 'endlos'; if (!endless) level = Math.min(save.next, LEVELS.length - 1); if (endless) seed = (Math.random() * 2 ** 31) | 0; begin(); }
    else if (where === 'next') { level += 1; begin(); }
    else if (where === 'again') { if (endless) seed = (Math.random() * 2 ** 31) | 0; begin(); }
    else if (where === 'map') showMap();
    else showStart();
  }

  /* ---- Input ---- */

  function press() {
    if (screen !== 'play' || paused || run.dead || hold === Infinity) return false;
    tap(run);
    party?.input();
    return true;
  }
  function onDown(e) {
    if (e.target.closest('button,.gf-card,.gst-end') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (press()) e.preventDefault();
    else if (!paused) party?.switchTo(1);
  }
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.closest('.gst') || paused || performance.now() < armedAt) return;
    sound.click();
    const d = b.dataset;
    if (d.mode || d.diff) {
      if (d.mode) { mode = d.mode; save.mode = mode; } else save.diff = d.diff;
      persist();
      showStart();
      ui.querySelector(d.mode ? `[data-mode="${mode}"]` : `[data-diff="${d.diff}"]`).focus({ preventScroll: true });
    } else if (d.level) { level = Number(d.level); endless = false; begin(); } else go(d.go);
  }
  function onKey(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const flipKey = k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'w' || k === 's' || k === 'enter';
    if (screen === 'play') {
      const side = k === 'arrowleft' || k === 'a' ? -1 : k === 'arrowright' || k === 'd' ? 1 : 0;
      if (side && party?.switchTo(side)) { e.preventDefault(); return; }
      if (!flipKey) return;
      if (party?.phase === 'end') {
        if (e.target.closest?.('button')) return;
        e.preventDefault();
        if (!e.repeat && (k === ' ' || k === 'enter')) party.next();
        return;
      }
      e.preventDefault();
      if (!e.repeat) press();
      return;
    }
    const inside = document.activeElement?.closest?.('.gf button');
    if (k.startsWith('arrow')) {
      const list = [...ui.querySelectorAll('button:not(:disabled)')];
      const at = list.indexOf(document.activeElement);
      list[(at + (k === 'arrowleft' || k === 'arrowup' ? -1 : 1) + list.length) % list.length]?.focus();
      e.preventDefault();
    } else if ((k === ' ' || k === 'enter') && !inside) {
      e.preventDefault();
      if (!e.repeat && performance.now() >= armedAt) ui.querySelector('.gf-main')?.click();
    }
  }

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  view = createView($('.gf-stage'));
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  layout();
  offs.push(onLang(() => { shown = ''; if (net) return; if (screen === 'start') showStart(); else if (screen === 'map') showMap(); }));
  if (net) {
    // the course behind the words while the round is set up
    endless = true;
    begin();
    hold = Infinity;
    view.waiting = true;
    open();
  } else showStart();
  view.stage.onFrame(frame);

  return {
    restart() { if (party) party.restart(); else if (screen === 'play' || screen === 'end') go('again'); },
    setPaused(value) { paused = Boolean(value); party?.setPaused(paused); view.stage.setPaused(paused); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      persist();
      party?.destroy();
      offs.forEach((off) => off());
      timers.forEach(clearTimeout);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get run() { return run; }, get screen() { return screen; }, get party() { return party; }, get film() { return film; }, view, play(i) { level = i; endless = false; begin(); }, endless() { endless = true; begin(); }, auto(ahead = 1e9) { const r = solve(run, { slack: 4, width: 200, until: Math.min(run.course.goal, run.x + ahead) }); auto = { taps: r.taps || [], n: 0 }; return r.ok; } },
  };
}
