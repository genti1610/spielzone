// Orbit Guard: screens, input, sound and progress. Rules: orbit-guard/sim.js, nights: nights.js, picture: view.js.
import { DT, createBot, createSim, endlessNight, offer, rng } from './orbit-guard/sim.js';
import { CHAPTERS, DIFFS, KINDS, NIGHTS, UPS } from './orbit-guard/nights.js';
import { createView, SKIES } from './orbit-guard/view.js';
import { CSS, svg } from './orbit-guard/style.js';

const KEY = 'spielzone_orbit_v1';
const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function readSave() {
  const empty = { diff: 'normal', mode: 'reise', open: {}, stars: {}, ups: {}, best: {}, seen: {}, blocks: 0 };
  try {
    const data = { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    if (!DIFFS[data.diff]) data.diff = 'normal';
    return data;
  } catch {
    return empty;
  }
}

export function mountOrbitGuard(container, { onScore, getBest, sound, net }) {
  const save = readSave();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
  const touch = matchMedia('(pointer: coarse)').matches;
  const root = document.createElement('div');
  root.className = `og${touch ? ' touch' : ''}`;
  root.innerHTML = `<style>${CSS}</style><div class="og-stage"></div>
    <div class="og-hud" hidden>
      <div class="og-tag og-score"><span class="og-num">0</span><small></small></div>
      <div class="og-tag og-mid"></div><div class="og-tag og-sleep"></div>
      <div class="og-tip off"></div><div class="og-ban" aria-live="polite"></div>
      <button class="og-dream" aria-label="Traumwelle"><span>${svg('welle')}<em style="font-style:normal">Traum</em></span></button>
      <div class="og-dial" aria-hidden="true"><i></i><em>Drehen</em></div>
    </div><div class="og-ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.og-hud');
  const ui = $('.og-ui');
  const el = { num: $('.og-num'), combo: $('.og-score small'), mid: $('.og-mid'), sleep: $('.og-sleep'), tip: $('.og-tip'), ban: $('.og-ban'), dream: $('.og-dream'), dial: $('.og-dial'), dialI: $('.og-dial i') };
  const pops = Array.from({ length: 8 }, () => { const d = document.createElement('span'); d.className = 'og-pop'; hud.appendChild(d); return d; });

  let view = null;
  let sim = null;
  let bot = null;
  let screen = 'start';
  let mode = net ? 'endlos' : save.mode;
  let night = 0; // index
  let run = null; // endless: { n, ups, score, hp, rand }
  let ups = {};
  let acc = 0;
  let endT = 0;
  let paused = false;
  let destroyed = false;
  let armedAt = 0;
  let tipT = 0;
  let shown = {};
  let popI = 0;
  let seed = (Math.random() * 2 ** 31) | 0;
  const offs = [];
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); };
  const diff = () => (net ? 'normal' : save.diff);
  const openNights = () => Math.min(NIGHTS.length, save.open[save.diff] || 1);

  let seeded = !net || net.isHost;
  /** In a race the endless game starts by itself. */
  function race() { if (!destroyed && screen === 'start') { startRun(); } }

  // A race is fair when everybody gets the same nights.
  if (net) {
    if (net.isHost) {
      offs.push(net.on('og-ask', (_, from) => net.send('og-seed', seed, from)));
      net.send('og-seed', seed);
    } else {
      offs.push(net.on('og-seed', (value) => {
        if (!Number.isInteger(value) || seeded) return;
        seed = value;
        seeded = true;
        if (screen === 'start' && view) race();
      }));
      net.send('og-ask', 0);
    }
  }

  function layout() {
    if (!view || destroyed) return;
    const w = root.clientWidth;
    const h = root.clientHeight;
    const up = h > w * 1.05;
    const low = h < 480;
    root.classList.toggle('up', up);
    root.classList.toggle('low', low);
    if (screen === 'play') view.setInset(up ? { top: 66, bottom: touch ? 196 : 90 } : { top: 0, bottom: 0 }, up ? 4.75 : 5.1);
    else {
      const card = ui.querySelector('.og-card');
      if (up) view.setInset({ top: screen === 'start' ? 120 : 20, bottom: Math.min(h * 0.62, (card?.offsetHeight || 300) + 24) }, 3.1);
      else view.setInset({ right: Math.min(w * 0.55, (card?.offsetWidth || 372) + 30), top: screen === 'start' ? h * 0.2 : 0 }, 3.5);
    }
  }

  /* ---- Course of the game ---- */

  function startNight() {
    enter('play');
    bot = null;
    const script = run ? endlessNight(run.n, run.rand) : NIGHTS[night];
    sim = createSim({ night: script, diff: DIFFS[diff()], ups, seed: run ? Math.floor(run.rand() * 1e9) : (Math.random() * 1e9) | 0, tall: view.tall, hp: run ? run.hp : null, lv: run ? run.n : night });
    view.setChapter(run ? Math.floor((run.n - 1) / 5) % 4 : Math.floor(night / 5));
    view.setSim(sim);
    acc = 0;
    endT = 0;
    shown = {};
    banner(script.n, run ? '' : `Nacht ${night + 1} von ${NIGHTS.length}`);
    if (save.blocks < 6) tip(touch ? 'Dreh am roten Knopf: Der Wächter läuft mit' : 'Die Maus zeigt, wohin der Wächter läuft', 6);
    else if (script.neu && !(save.seen[script.neu] > 1)) { save.seen[script.neu] = (save.seen[script.neu] || 0) + 1; tip(KINDS[script.neu].tip, 5); }
    if (!run) onScore(0);
  }
  function startRun() {
    if (!net) seed = (Math.random() * 2 ** 31) | 0;
    run = { n: 1, score: 0, hp: DIFFS[diff()].hp, rand: rng(seed), perfect: 0, best: 0 };
    ups = {};
    onScore(0);
    startNight();
  }
  function startStory(i) {
    run = null;
    night = i;
    ups = { ...((save.ups[save.diff] ||= {})[i] || {}) };
    startNight();
  }
  function demo() {
    sim = createSim({ night: endlessNight(7, rng((Math.random() * 1e6) | 0)), diff: { ...DIFFS.normal, hp: 60 }, ups: { breit: 1 }, seed: (Math.random() * 1e9) | 0, tall: view.tall });
    view.setSim(sim);
    bot = createBot(sim, { speed: 6.5, miss: 0.25 });
    endT = 0;
  }

  /* ---- Sound: a music box ---- */

  const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const lastSound = {};
  function play(id, fn, gap = 0.04) {
    const now = performance.now() / 1000;
    if (now - (lastSound[id] || 0) < gap) return;
    lastSound[id] = now;
    fn();
  }
  function onEvent(e) {
    view.event(e);
    if (bot) return;
    const s = sound;
    if (e.k === 'block') {
      save.blocks += 1;
      const f = NOTES[Math.min(7, sim.combo % 8)];
      s.tone(f, e.perfect ? 0.35 : 0.18, 'triangle', 0.08, f);
      s.noise(0.05, 0.07, 1500);
      if (e.perfect) { s.tone(f * 1.5, 0.4, 'sine', 0.05); if (navigator.vibrate) navigator.vibrate(18); }
    } else if (e.k === 'points') { if (e.why || e.got >= 60) pop(e.why ? `${e.why} +${e.got}` : `+${e.got}`, e.x, e.y, e.why === 'Perfekt' || e.got >= 200); }
    else if (e.k === 'kill') play('kill', () => { s.noise(0.09, 0.08, 2600); s.tone(NOTES[sim.combo % 8] * 2, 0.12, 'sine', 0.05); });
    else if (e.k === 'hurt') { s.tone(240, 0.35, 'triangle', 0.13, 110); s.noise(0.2, 0.1, 500); pop('Autsch!', 0, 2, true); if (navigator.vibrate) navigator.vibrate(60); }
    else if (e.k === 'blanket') { s.tone(300, 0.2, 'sine', 0.09, 200); pop('Die Decke hält!', 0, 2); }
    else if (e.k === 'lamb') { [784, 988, 1175].forEach((f, i) => later(() => s.tone(f, 0.2, 'sine', 0.07), i * 90)); }
    else if (e.k === 'lambLost') { s.tone(420, 0.3, 'triangle', 0.08, 300); pop('Lämmchen durchlassen!', e.e.x, e.e.y); }
    else if (e.k === 'ready') { s.tone(659, 0.2, 'sine', 0.07, 988); if (!(save.seen.traum > 1)) { save.seen.traum = (save.seen.traum || 0) + 1; tip(touch ? 'Traumwelle ist bereit: Tippe auf „Traum“' : 'Traumwelle ist bereit: Klick oder Leertaste', 4); } }
    else if (e.k === 'dream') { [523, 659, 784, 1047, 1319].forEach((f, i) => later(() => s.tone(f, 0.45, 'sine', 0.07), i * 55)); }
    else if (e.k === 'boss') { banner(e.b.name, 'Nur Abpraller tun weh'); s.tone(110, 0.7, 'triangle', 0.13, 80); s.tone(165, 0.7, 'triangle', 0.09, 120); }
    else if (e.k === 'crow') { s.tone(620, 0.12, 'square', 0.04, 880); later(() => s.tone(880, 0.35, 'square', 0.04, 520), 140); }
    else if (e.k === 'cuckoo') { s.tone(740, 0.15, 'sine', 0.09); later(() => s.tone(587, 0.24, 'sine', 0.09), 180); }
    else if (e.k === 'beamWarn') { tip('Halte den Schild in den Sonnenstrahl', 2); s.tone(300, 0.9, 'triangle', 0.06, 900); }
    else if (e.k === 'beam') s.tone(700, 0.8, 'triangle', 0.05, 500);
    else if (e.k === 'dive') play('dive', () => s.tone(900, 0.25, 'triangle', 0.035, 400));
    else if (e.k === 'bossHit') play('bh', () => { s.tone(200, 0.12, 'square', 0.06, 120); s.noise(0.06, 0.08, 1200); });
    else if (e.k === 'clank') play('cl', () => s.tone(1300, 0.08, 'triangle', 0.04, 1100));
    else if (e.k === 'segment') s.noise(0.2, 0.1, 1800);
    else if (e.k === 'star') play('st', () => s.tone(1568, 0.12, 'sine', 0.035, 2093));
    else if (e.k === 'bossDead') { banner('Geschafft!'); s.noise(0.7, 0.14, 900); [392, 523, 659, 784].forEach((f, i) => later(() => s.tone(f, 0.3, 'triangle', 0.09), 120 + i * 110)); }
    else if (e.k === 'won') { banner('Schlaf gut!'); [659, 784, 659, 523].forEach((f, i) => later(() => s.tone(f, 0.45, 'sine', 0.08), i * 190)); }
    else if (e.k === 'lost') { banner('Der Mond ist wach'); [392, 330, 262].forEach((f, i) => later(() => s.tone(f, 0.4, 'triangle', 0.1), i * 180)); }
  }

  function frame(dt) {
    if (destroyed || !sim) return true;
    if (screen === 'play' || bot) {
      acc += dt;
      while (acc >= DT) {
        acc -= DT;
        if (bot) bot();
        sim.step();
        if (sim.ev.length) { const list = sim.ev; sim.ev = []; for (const e of list) onEvent(e); }
      }
      if (sim.state !== 'play') {
        endT += dt;
        if (bot) { if (endT > 1.5) demo(); } else if (endT > 1.9) finish();
      }
    }
    view.draw(sim, dt);
    drawHud(dt);
    return true;
  }

  /* ---- HUD ---- */
  const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
  const total = () => (run ? run.score : 0) + sim.score;
  function drawHud(dt) {
    if (screen !== 'play') return;
    if (tipT > 0 && (tipT -= dt) <= 0) el.tip.classList.add('off');
    set('s', total(), (v) => { el.num.textContent = fmt(v); onScore(v); });
    set('c', sim.combo, (v) => { const m = 1 + Math.min(4, Math.floor(v / 5) * 0.5); el.combo.textContent = v > 1 ? `Serie ${v}${m > 1 ? `, mal ${String(m).replace('.', ',')}` : ''}` : ''; });
    const b = sim.boss;
    set('m', b ? b.name : sim.left, () => { el.mid.innerHTML = b ? `<b>${b.name}</b><div class="og-hp"><i></i></div>` : `<b>${run ? `Nacht ${run.n}` : NIGHTS[night].n}</b><small>${sim.left > 0 ? `noch ${sim.left}` : sim.total ? 'gleich geschafft' : ''}</small>`; });
    if (b) { const k = b.segs ? (b.hp + b.segs.reduce((n, g) => n + Math.max(0, g.hp), 0)) / (b.max + b.segs.length * 3) : b.hp / b.max; el.mid.querySelector('i').style.transform = `scaleX(${clamp(k, 0, 1)})`; }
    set('h', `${sim.hp}/${sim.maxHp}`, () => { el.sleep.innerHTML = sim.maxHp > 6 ? `${svg('mond')}<b>${sim.hp}</b>` : Array.from({ length: sim.maxHp }, (_, i) => svg('mond', i < sim.hp ? '' : 'no')).join(''); el.sleep.setAttribute('aria-label', `Schlaf ${sim.hp} von ${sim.maxHp}`); });
    set('e', Math.round(sim.energy), (v) => { el.dream.style.setProperty('--e', `${v}%`); el.dream.classList.toggle('full', v >= 100); });
    if (touch) el.dialI.style.setProperty('--a', `${-sim.angle}rad`);
  }
  function tip(text, seconds) { el.tip.textContent = text; el.tip.classList.remove('off'); tipT = seconds; }
  function banner(text, sub = '') {
    el.ban.textContent = text;
    if (sub) { const d = document.createElement('small'); d.textContent = sub; el.ban.appendChild(d); }
    el.ban.classList.remove('go');
    void el.ban.offsetWidth;
    el.ban.classList.add('go');
  }
  function pop(text, x, y, big = false) {
    const d = pops[popI++ % pops.length];
    const [px, py] = view.toScreen(x, y);
    const half = text.length * (big ? 7.5 : 6) + 8;
    d.textContent = text;
    d.style.left = `${clamp(px, half, root.clientWidth - half)}px`;
    d.style.top = `${clamp(py, 90, root.clientHeight - 40)}px`;
    d.className = 'og-pop';
    void d.offsetWidth;
    d.className = `og-pop go${big ? ' big' : ''}`;
  }

  /* ---- Screens ---- */
  const stars = (n) => `<div class="og-stars" role="img" aria-label="${n} von 3 Sternen">${[0, 1, 2].map((i) => svg('stern', i < n ? 'on' : '')).join('')}</div>`;
  const mine = () => (save.stars[save.diff] ||= {});

  function enter(name) {
    screen = name;
    ui.innerHTML = '';
    hud.hidden = name !== 'play';
    el.tip.classList.add('off');
    release();
    if (name === 'play') layout();
    armedAt = performance.now() + (name === 'end' || name === 'pick' ? 450 : 0);
  }
  function show(html) { ui.innerHTML = html; layout(); }

  function showStart() {
    enter('start');
    run = null;
    if (!bot) demo();
    view.setChapter(Math.floor((openNights() - 1) / 5));
    const n = openNights();
    const sum = Object.values(mine()).reduce((a, b) => a + b, 0);
    const best = Math.max(save.best[diff()] || 0, net ? getBest?.() || 0 : 0);
    const C = [['#ffd91f', '#141d55'], ['#fff4dc', '#141d55'], ['#d8321a', '#fff'], ['#b99bee', '#141d55']];
    let k = 0;
    const word = [...'Orbit Guard'].map((c, i) => { if (c === ' ') return '<i class="gap"></i>'; const [a, b] = C[(k++ * 3) % 4]; return `<i style="--c:${a};--t:${b};--h:${(0.6 + ((i * 7) % 5) * 0.16).toFixed(2)};--d:${-(i * 0.43).toFixed(2)}s">${c}</i>`; }).join('');
    show(`<div class="og-screen"><div class="og-title" role="heading" aria-level="1" aria-label="Orbit Guard">${word}</div>
      <div class="og-card">${net ? '<h2>Endlose Nacht</h2><p>Alle bekommen dieselben Angreifer. Dein bester Lauf zählt.</p>' : `
        <div class="og-two" role="group" aria-label="Spielart">
          <button class="og-mode" data-mode="reise" aria-pressed="${mode === 'reise'}"><b>20 Nächte</b><small>${sum} von 60 Sternen</small></button>
          <button class="og-mode" data-mode="endlos" aria-pressed="${mode === 'endlos'}"><b>Endlos</b><small>${best ? `Rekord ${fmt(best)}` : 'Wie lange schläft der Mond?'}</small></button>
        </div>
        <div class="og-seg" role="group" aria-label="Schwierigkeit">${Object.entries(DIFFS).map(([id, d]) => `<button data-diff="${id}" aria-pressed="${save.diff === id}">${d.name}</button>`).join('')}</div>
        <p class="og-note">${DIFFS[save.diff].text}</p>`}
        <button class="og-main" data-go="start">${mode === 'endlos' ? 'Wache halten' : `Nacht ${n} beginnen`}</button>
        ${mode === 'reise' ? '<div class="og-row"><button class="og-quiet" data-go="map">Alle Nächte</button></div>' : ''}
      </div></div>`);
  }

  function showMap() {
    enter('map');
    show(`<div class="og-screen"><div class="og-card og-map"><header><button class="og-quiet og-back" data-go="menu" aria-label="Zurück">${svg('zurueck')}</button><h2>Nächte</h2><b>${DIFFS[save.diff].name}</b></header>
      <div class="og-list">${CHAPTERS.map(([name, at], c) => `<section><h3>${name}</h3><div class="og-ns" style="--sky:${SKIES[c][0]}">${NIGHTS.slice(at, at + 5).map((x, i) => {
        const id = at + i;
        const open = id < openNights();
        return `<button class="og-n${x.boss ? ' boss' : ''}" data-night="${id}" ${open ? '' : 'disabled'} aria-label="Nacht ${id + 1}, ${x.n}${open ? '' : ', noch zu'}">${open ? id + 1 + stars(mine()[id] || 0) : svg('schloss')}</button>`;
      }).join('')}</div></section>`).join('')}</div></div></div>`);
    ui.querySelector(`[data-night="${openNights() - 1}"]`)?.scrollIntoView({ block: 'center' });
  }

  function finish() {
    const won = sim.state === 'won';
    persist();
    if (run) {
      run.score += sim.score;
      run.perfect += sim.perfect;
      run.best = Math.max(run.best, sim.best);
      run.hp = Math.min(sim.maxHp, sim.hp + 1);
      sim.score = 0;
      onScore(run.score);
      if (won) return showPicks();
      const old = save.best[diff()] || 0;
      save.best[diff()] = Math.max(old, run.score);
      persist();
      enter('end');
      show(`<div class="og-screen"><div class="og-card og-end"><h2>${run.score > old && old ? 'Neuer Rekord!' : 'Der Mond ist wach'}</h2><div class="og-num og-total">${fmt(run.score)}</div>
        <div class="og-facts"><span>Nächte</span><b>${run.n}</b><span>Perfekte Abpraller</span><b>${run.perfect}</b><span>Längste Serie</span><b>${run.best}</b><span>Rekord</span><b>${fmt(Math.max(old, run.score))}</b></div>
        <button class="og-main" data-go="again">Noch einmal</button><div class="og-row"><button class="og-quiet" data-go="menu">Menü</button></div></div></div>`);
      return undefined;
    }
    enter('end');
    const n = won ? (sim.lost === 0 ? 3 : sim.lost <= 2 ? 2 : 1) : 0;
    const last = night === NIGHTS.length - 1;
    if (won) {
      mine()[night] = Math.max(mine()[night] || 0, n);
      save.open[save.diff] = Math.max(save.open[save.diff] || 1, Math.min(NIGHTS.length, night + 2));
    }
    persist();
    show(`<div class="og-screen"><div class="og-card og-end"><h2>${won ? (last ? 'Guten Morgen! Alle Nächte geschafft' : 'Der Mond schläft') : 'Der Mond ist wach'}</h2>${won ? stars(n) : '<p>Neuer Versuch, gleiche Verbesserungen.</p>'}
      <div class="og-facts"><span>Punkte</span><b>${fmt(sim.score)}</b><span>Treffer am Mond (0 gibt drei Sterne)</span><b>${sim.lost}</b><span>Perfekte Abpraller</span><b>${sim.perfect}</b><span>Längste Serie</span><b>${sim.best}</b></div>
      <button class="og-main" data-go="${won && !last ? 'pick' : 'again'}">${won && !last ? 'Weiter' : 'Noch einmal'}</button>
      <div class="og-row">${won && !last ? '<button class="og-quiet" data-go="again">Noch einmal</button>' : ''}<button class="og-quiet" data-go="map">Nächte</button><button class="og-quiet" data-go="menu">Menü</button></div></div></div>`);
    return undefined;
  }

  function showPicks() {
    enter('pick');
    const ids = offer(ups, run ? run.rand : Math.random);
    if (!ids.length) { picked(null); return; }
    show(`<div class="og-screen"><div class="og-card og-pickcard"><h2>Was hilft morgen Nacht?</h2>${ids.map((id) => `<button class="og-pick" data-pick="${id}"><span>${svg(id)}</span><div><b>${UPS[id].n}${ups[id] ? ` ${ups[id] + 1}` : ''}</b><small>${UPS[id].t}</small></div></button>`).join('')}</div></div>`);
  }
  function picked(id) {
    if (id) ups = { ...ups, [id]: (ups[id] || 0) + 1 };
    if (run) { if (id === 'kakao') run.hp += 1; run.n += 1; startNight(); return; }
    (save.ups[save.diff] ||= {})[night + 1] = ups;
    persist();
    night += 1;
    startNight();
  }

  function go(where) {
    if (where === 'start') { if (mode === 'endlos') startRun(); else startStory(openNights() - 1); }
    else if (where === 'again') { if (run) startRun(); else startStory(night); }
    else if (where === 'pick') showPicks();
    else if (where === 'map') showMap();
    else showStart();
  }

  /* ---- Input ---- */
  let steer = null; // { id, cx, cy }
  const held = { l: false, r: false };
  const active = () => screen === 'play' && sim && !paused;
  function aim(e) {
    const r = root.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const [cx, cy] = steer?.dial ? steer.dial : view.toScreen(0, 0);
    if (Math.hypot(x - cx, y - cy) > 9) sim.want = Math.atan2(cy - y, x - cx);
  }
  function release() { steer = null; held.l = held.r = false; if (sim) sim.keys = 0; }
  function onDown(e) {
    if (!active() || e.target.closest('button')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') { if (e.button === 0) { aim(e); sim.dream(); } return; }
    if (steer) return;
    steer = { id: e.pointerId, dial: null };
    const r = root.getBoundingClientRect();
    const d = el.dial.getBoundingClientRect();
    const cx = d.left - r.left + d.width / 2;
    const cy = d.top - r.top + d.height / 2;
    if (d.width && Math.hypot(e.clientX - r.left - cx, e.clientY - r.top - cy) < d.width * 0.85) steer.dial = [cx, cy];
    aim(e);
  }
  function onMove(e) {
    if (!active()) return;
    if (e.pointerType === 'mouse' || steer?.id === e.pointerId) aim(e);
  }
  function onUp(e) { if (steer?.id === e.pointerId) steer = null; }
  function onDream(e) { if (active()) { e.preventDefault(); e.stopPropagation(); if (!sim.dream() && sim.energy < 100) sound.tone(200, 0.08, 'triangle', 0.05, 160); } }
  function onClick(e) {
    const b = e.target.closest('.og-ui button');
    if (!b || paused || performance.now() < armedAt) return;
    sound.click();
    const d = b.dataset;
    if (d.mode || d.diff) {
      if (d.mode) { mode = d.mode; save.mode = mode; } else save.diff = d.diff;
      persist();
      showStart();
      ui.querySelector(d.mode ? `[data-mode="${mode}"]` : `[data-diff="${d.diff}"]`).focus({ preventScroll: true });
    } else if (d.night) startStory(Number(d.night));
    else if (d.pick) picked(d.pick);
    else go(d.go);
  }
  function onKey(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const down = e.type === 'keydown';
    if (screen === 'play') {
      if (k === 'arrowleft' || k === 'a') held.l = down;
      else if (k === 'arrowright' || k === 'd') held.r = down;
      else if (k === ' ' || k === 'arrowup' || k === 'w') { if (down && !e.repeat) sim.dream(); } else return;
      e.preventDefault();
      sim.keys = (held.l ? 1 : 0) - (held.r ? 1 : 0);
      return;
    }
    if (!down) return;
    if (k.startsWith('arrow')) {
      const list = [...ui.querySelectorAll('button:not(:disabled)')];
      const at = list.indexOf(document.activeElement);
      list[(at + (k === 'arrowleft' || k === 'arrowup' ? -1 : 1) + list.length) % list.length]?.focus();
      e.preventDefault();
    } else if ((k === ' ' || k === 'enter') && !document.activeElement?.closest?.('.og-ui button')) {
      e.preventDefault();
      if (!e.repeat && performance.now() >= armedAt) ui.querySelector('.og-main')?.click();
    }
  }

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  el.dream.addEventListener('pointerdown', onDream);
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', release);
  view = createView($('.og-stage'));
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  showStart();
  if (net) {
    if (seeded) race();
    else {
      // the host answers at once; if it is gone, everybody still gets to play
      later(() => { if (!seeded) net.send('og-ask', 0); }, 900);
      later(() => { seeded = true; race(); }, 2500);
    }
  }
  document.fonts?.ready.then(() => layout());
  view.stage.onFrame(frame);

  return {
    restart() { if (screen !== 'start' && screen !== 'map') go('again'); },
    setPaused(value) { paused = Boolean(value); release(); view.stage.setPaused(paused); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      persist();
      offs.forEach((off) => off());
      timers.forEach(clearTimeout);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', release);
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get sim() { return sim; }, get screen() { return screen; }, view, night: startStory, startRun, auto() { const b = createBot(sim, { speed: 8, miss: 0.2 }); const step = sim.step; sim.step = () => { b(); step(); }; } },
  };
}
