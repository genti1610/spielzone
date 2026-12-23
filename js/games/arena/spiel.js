// The flow both arena games share: start screen in the living arena, journey, endless, rounds against bots or online,
// ranking, rematch. Each game brings its own rules, scene, orders, texts and look through `game` (see
// schlangenrevier.js). Online the host's machine decides, also while its tab is in the background.
import { isTouch } from '../engine.js';
import { backgroundClock } from './netz.js';
import { createControls } from './steuerung.js';
import { ICON, BASE_CSS, esc } from './stil.js';

const TICK = 1 / 60;
const SNAP = 77;
const REPORT = 67;

export function mountArena(container, { onScore, getBest, sound, net }, game) {
  const online = Boolean(net);
  const isHost = !online || net.isHost;
  const KEY = `spielzone_${game.id}_`;
  const load = (k, fallback) => {
    try {
      return { ...fallback, ...JSON.parse(localStorage.getItem(KEY + k)) };
    } catch {
      return { ...fallback };
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(KEY + k, JSON.stringify(v));
    } catch {
      /* private mode */
    }
  };
  const settings = load('arena', { skill: 'normal', look: 0, left: false, mode: game.modes[0].id, map: game.maps[0].id, time: 180, teams: 0, bots: 0, soloBots: 8, matchSkill: 'normal', extras: 1 });
  if (!game.skills[settings.skill]) settings.skill = 'normal';
  if (!game.looks[settings.look]) settings.look = 0;
  const journey = load('reise', {});
  const bests = load('best', {});
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let touch = isTouch();

  const root = document.createElement('div');
  root.className = `ar ar-${game.cls}`;
  root.tabIndex = -1;
  root.innerHTML = `<style>${BASE_CSS}${game.css}</style>
    <div class="ar-stage"></div><div class="ar-tags" aria-hidden="true"></div>
    <div class="ar-hud" hidden>
      <div class="ar-left"><button type="button" class="ar-round" data-act="menu" aria-label="Menü">${ICON.menu}</button>
        <div class="ar-me"><b></b><span></span></div><div class="ar-fx"></div></div>
      <div class="ar-goal"><b></b><span></span><i><u></u></i></div>
      <div class="ar-right"><canvas class="ar-map" width="176" height="176"></canvas><ol class="ar-board"></ol></div>
    </div>
    <div class="ar-toast" role="status" hidden></div>
    <div class="ar-btns" hidden>${game.actions.map((a, i) => `<button type="button" class="ar-act is-${i}" data-action="${a.id}" aria-label="${a.label}">${a.icon}<span>${a.label}</span></button>`).join('')}</div>
    <div class="ar-hint" hidden></div>
    <div class="ar-panel" hidden></div>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const el = { stage: $('.ar-stage'), tags: $('.ar-tags'), hud: $('.ar-hud'), me: $('.ar-me'), fx: $('.ar-fx'), goal: $('.ar-goal'), map: $('.ar-map'), board: $('.ar-board'), toast: $('.ar-toast'), btns: $('.ar-btns'), hint: $('.ar-hint'), panel: $('.ar-panel') };

  let screen = '';
  let sim = null;
  let host = null; // online, on the host's machine
  let mirror = null; // online, on a guest's machine
  let mode = 'demo'; // demo | endless | level | match
  let levelNo = 0;
  let stopped = false; // own pause menu
  let portalPaused = false;
  let dead = false;
  let acc = 0;
  let last = performance.now();
  let lastFrame = 0;
  let snapAt = 0;
  let newsAt = 0;
  let endAt = 0;
  let endInfo = null;
  let toastT = 0;
  let shownScore = -1;
  const fails = load('fehl', {}); // failed tries per order; after three of them it may be skipped
  let final = null;
  let mapT = 0;
  let boardT = 0;
  let startBest = 0;
  let heard = false;
  const offs = [];

  // Menu, rules and network do not wait for the 3D world; it moves in as soon as it is ready.
  let ready = false;
  let scene = { mode: '', load() {}, draw() {}, event() {}, setPaused() {}, destroy() {}, project: () => [root.clientWidth / 2, root.clientHeight / 2] };
  async function bringScene() {
    const { createScene } = await game.loadScene();
    if (dead) return;
    const world = await createScene(el.stage, { calm });
    if (dead) {
      world.destroy();
      return;
    }
    scene = world;
    scene.load(sim, mode === 'demo' ? 'demo' : screen === 'play' ? 'play' : 'show');
    await scene.warm();
    if (dead) return;
    ready = true;
    sim.events.length = 0;
    last = performance.now();
    scene.start(frame);
    scene.setPaused(portalPaused);
  }
  const controls = createControls(root, {
    actions: game.actions.map((a) => ({ id: a.id, keys: a.keys, el: $(`[data-action="${a.id}"]`) })),
    compass: game.compass,
    centre: () => (sim?.me ? scene.project(sim.me.x, sim.me.y) : [root.clientWidth / 2, root.clientHeight / 2]),
    active: () => screen === 'play' && !stopped,
    onAny: () => {
      if (!el.hint.hidden) hideHint();
    },
    onAction: (id) => {
      if (sim && screen === 'play') game.action?.(sim, sim.me, id, mirror, controls.read());
    },
  });

  /* ---- Layout ---- */

  const layout = () => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    const side = w > h * 1.05;
    root.classList.toggle('is-side', side);
    root.classList.toggle('is-low', !side);
    root.classList.toggle('is-small', w < 700 || h < 480);
    root.classList.toggle('is-flat', h < 480);
    root.classList.toggle('is-touch', touch);
    root.classList.toggle('is-left', Boolean(settings.left));
  };
  const watcher = new ResizeObserver(layout);
  watcher.observe(root);
  layout();

  function panel(name, html, kind = '') {
    screen = name;
    el.panel.className = `ar-panel is-${name} ${kind}`;
    el.panel.innerHTML = html;
    el.panel.hidden = !html;
    const playing = name === 'play';
    el.hud.hidden = !(playing || name === 'end' || name === 'pause');
    el.btns.hidden = !(playing && touch);
    root.classList.toggle('is-playing', playing);
    if (!playing) {
      controls.clear();
      hideHint();
    }
    if (html) requestAnimationFrame(() => !dead && el.panel.querySelector('[data-main]')?.focus({ preventScroll: true, focusVisible: false }));
    else root.focus({ preventScroll: true });
  }

  function toast(big, small = '', time = 2.2) {
    el.toast.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`;
    el.toast.hidden = false;
    el.toast.style.animation = 'none';
    void el.toast.offsetWidth;
    el.toast.style.animation = '';
    toastT = time;
  }

  function hint() {
    el.hint.textContent = touch ? game.help.touch : game.help.mouse;
    el.hint.hidden = false;
    setTimeout(() => !dead && hideHint(), 6000);
  }
  function hideHint() {
    el.hint.hidden = true;
  }

  function pop(x, y, text, cls = '') {
    const [px, py] = scene.project(x, y, 1.5);
    const p = document.createElement('div');
    p.className = `ar-pop ${cls}`;
    p.textContent = text;
    p.style.left = `${px}px`;
    p.style.top = `${py}px`;
    el.tags.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }

  /* ---- Screens ---- */

  const starsHtml = (bits) => [1, 2, 4].map((b) => `<i class="${bits & b ? 'on' : ''}">${ICON.star}</i>`).join('');
  const openLevel = () => {
    let i = 0;
    while (i < game.levels.length - 1 && journey[i]) i++;
    return i;
  };
  const seg = (k, v, list) => `<div class="ar-seg" role="group">${list.map(([id, label]) => `<button type="button" data-act="set" data-k="${k}" data-v="${id}" aria-pressed="${String(id) === String(v)}">${label}</button>`).join('')}</div>`;
  const field = (label, body) => `<div class="ar-field"><h3>${label}</h3>${body}</div>`;
  const looksHtml = () => `<div class="ar-looks" role="group" aria-label="${game.lookLabel}">${game.looks.map((l, i) => `<button type="button" data-act="set" data-k="look" data-v="${i}" aria-pressed="${i === settings.look}" aria-label="${l.name}" title="${l.name}" style="--a:${l.a};--b:${l.b}">${game.lookIcon(l)}</button>`).join('')}</div>`;
  const backHtml = (t) => `<header class="ar-head"><button type="button" class="ar-round" data-act="home" aria-label="Zurück">${ICON.back}</button><h2>${t}</h2></header>`;
  const titleHtml = () => `<h1 aria-label="${game.title}">${game.titleHtml}</h1>`;

  function home() {
    if (mode !== 'demo') demo();
    const n = openLevel();
    const stars = Object.values(journey).reduce((s, b) => s + [1, 2, 4].filter((x) => b & x).length, 0);
    const best = bests[settings.skill] || 0;
    panel('home', `${titleHtml()}
      <button type="button" class="ar-big is-a" data-act="endless" data-main><b>Endlos</b><span>${best ? `Rekord ${game.show(best)}` : game.endlessText}</span></button>
      <div class="ar-skill" role="group" aria-label="Schwierigkeit">${Object.entries(game.skills).map(([k, s]) => `<button type="button" data-act="skill" data-v="${k}" aria-pressed="${k === settings.skill}">${s.name}</button>`).join('')}</div>
      <button type="button" class="ar-big is-b" data-act="map"><b>Reise</b><span>${n + 1}. ${game.levels[n].name}</span><em>${ICON.star}${stars}/${game.levels.length * 3}</em></button>
      <button type="button" class="ar-big is-c" data-act="setup"><b>Runde</b><span>Auf Zeit gegen Bots</span></button>
      ${looksHtml()}`);
  }

  function map() {
    const n = openLevel();
    panel('map', `${backHtml('Reise')}<div class="ar-scroll"><ol class="ar-levels">${game.levels.map((l, i) => `<li><button type="button" data-act="level" data-v="${i}" ${i > n ? 'disabled' : ''} ${i === n ? 'data-main' : ''} style="--t:${l.tint}"><b>${i + 1}</b><span>${l.name}<small>${i > n ? 'Noch zu' : l.goal}</small></span><em>${i > n ? ICON.lock : starsHtml(journey[i] || 0)}</em></button></li>`).join('')}</ol></div>`, 'is-paper');
  }

  function brief(i) {
    levelNo = i;
    const l = game.levels[i];
    begin(game.buildLevel(i, settings), 'level', true);
    panel('brief', `${backHtml(`${i + 1}. ${l.name}`)}<p class="ar-rule">${l.rule}</p>
      <ul class="ar-tasks"><li>${ICON.star}${l.goal}</li>${l.stars.map((s) => `<li>${ICON.star}${s.text}</li>`).join('')}</ul>
      <button type="button" class="ar-go" data-act="go" data-main>Los</button>`, 'is-paper');
  }

  function setup() {
    const s = settings;
    const people = online ? net.players().filter((p) => p.connected) : [];
    const off = online && !isHost;
    const m = game.modes.find((x) => x.id === s.mode) || game.modes[0];
    panel('setup', `${online ? titleHtml() : backHtml('Runde')}<div class="ar-scroll">
      ${online ? `<ul class="ar-people">${people.map((p, i) => `<li style="--a:${game.looks[lookOf(p, i)].a};--b:${game.looks[lookOf(p, i)].b}"><i></i>${esc(p.name)}${p.id === net.selfId ? ' (du)' : ''}</li>`).join('')}</ul>` : ''}
      <fieldset ${off ? 'disabled' : ''}>
      ${field('Spiel', seg('mode', m.id, game.modes.map((x) => [x.id, x.name])))}<p class="ar-note">${m.text}</p>
      ${field('Arena', seg('map', s.map, game.maps.map((x) => [x.id, x.name])))}
      ${m.last ? '' : field('Rundenzeit', seg('time', s.time, [[120, '2 min'], [180, '3 min'], [300, '5 min']]))}
      ${field('Teams', seg('teams', s.teams, [[0, 'Jeder für sich'], [2, 'Zwei Teams']]))}
      ${online ? field('Bots', seg('bots', s.bots, [[0, 'Keine'], [4, '4'], [8, '8'], [12, '12']])) : field('Bots', seg('soloBots', s.soloBots, [[4, '4'], [8, '8'], [12, '12']]))}
      ${!online || s.bots ? field('Stärke der Bots', seg('matchSkill', s.matchSkill, Object.entries(game.skills).map(([k, v]) => [k, v.name]))) : ''}
      ${field('Extras', seg('extras', s.extras, [[1, 'An'], [0, 'Aus']]))}
      </fieldset>${online ? `<h3 class="ar-sub">${game.lookLabel}</h3>${looksHtml()}` : ''}</div>
      ${off ? '<p class="ar-wait">Der Host stellt ein und startet.</p>' : '<button type="button" class="ar-go" data-act="match" data-main>Los</button>'}`, 'is-paper');
  }

  function pauseMenu() {
    if (online) {
      panel('pause', `<h2>Kurze Pause?</h2><p class="ar-rule">Die Runde läuft weiter, ${game.autoText}</p><button type="button" class="ar-go" data-act="resume" data-main>Weiter</button>
        ${isHost ? '<button type="button" class="ar-plain" data-act="abort">Runde beenden</button>' : ''}${sideHtml()}`, 'is-paper is-card');
      return;
    }
    stopped = true;
    panel('pause', `<h2>Pause</h2><button type="button" class="ar-go" data-act="resume" data-main>Weiter</button>
      <div class="ar-row"><button type="button" class="ar-plain" data-act="again">Neu starten</button><button type="button" class="ar-plain" data-act="${mode === 'level' ? 'map' : 'home'}">${mode === 'level' ? 'Alle Aufträge' : 'Startseite'}</button></div>${sideHtml()}`, 'is-paper is-card');
  }
  const sideHtml = () => (touch ? field('Knöpfe', seg('left', settings.left, [[false, 'Rechts'], [true, 'Links']])) : '');

  /* ---- Starting ---- */

  function begin(cfg, kind, wait = false) {
    sim = new game.Sim(cfg);
    mode = kind;
    acc = 0;
    stopped = wait;
    endInfo = null;
    endAt = 0;
    shownScore = -1;
    startBest = Number(getBest?.() || 0);
    scene.load(sim, kind === 'demo' ? 'demo' : wait ? 'show' : 'play');
    buildTags();
    if (kind !== 'demo') onScore(0);
  }
  function demo() {
    begin(game.buildDemo(settings), 'demo');
  }
  function play() {
    stopped = false;
    scene.mode = 'play';
    panel('play', '');
    last = performance.now();
    if (!heard) {
      heard = true;
      hint();
    }
  }
  function endless() {
    begin(game.buildEndless(settings), 'endless');
    play();
  }
  function level(i) {
    levelNo = i;
    begin(game.buildLevel(i, settings), 'level');
    play();
    toast(game.levels[i].name, game.levels[i].goal, 2.4);
  }
  const lookOf = (p, i) => {
    const l = looks.get(p.id);
    return game.looks[l] ? l : p.id === net?.selfId ? settings.look : i % game.looks.length;
  };
  const looks = new Map();

  function match() {
    const people = online ? net.players().filter((p) => p.connected).map((p, i) => ({ id: p.id, name: p.name, look: lookOf(p, i) })) : [];
    // On the host's machine the own figure comes first.
    // Everybody gets colours of their own; who chose first keeps them.
    const taken = new Set();
    for (const p of people) {
      while (taken.has(p.look) && taken.size < game.looks.length) p.look = (p.look + 1) % game.looks.length;
      taken.add(p.look);
    }
    people.sort((a, b) => (b.id === net?.selfId) - (a.id === net?.selfId));
    const cfg = game.buildMatch({ ...settings, bots: online ? settings.bots : settings.soloBots }, people, online);
    begin(cfg, 'match');
    if (online) {
      host = new game.Host(sim);
      sim.now = performance.now();
      net.send('v:go', host.full());
      snapAt = newsAt = 0;
    }
    play();
  }

  /* ---- Ends ---- */

  function finishSolo() {
    const s = sim;
    const me = s.me;
    if (mode === 'endless') {
      const v = Math.floor(me.best);
      const old = bests[settings.skill] || 0;
      const isNew = v > old;
      if (isNew) {
        bests[settings.skill] = v;
        save('best', bests);
      }
      panel('end', `<h2>${isNew && old ? 'Neuer Rekord!' : endInfo?.title || 'Vorbei'}</h2><p class="ar-rule">${endInfo?.text || ''}</p><p class="ar-num">${game.show(v)}</p>
        <p class="ar-note">${game.summary(s)}${isNew ? '' : ` · Rekord ${game.show(old)}`}</p>
        <div class="ar-row"><button type="button" class="ar-go" data-act="again" data-main>Nochmal</button><button type="button" class="ar-plain" data-act="home">Startseite</button></div>`, 'is-paper is-card');
      return;
    }
    const l = game.levels[levelNo];
    if (!s.over.won) {
      fails[levelNo] = (fails[levelNo] || 0) + 1;
      save('fehl', fails);
      panel('end', `<h2>${s.over.why === 'zeit' ? 'Zeit um' : endInfo?.title || 'Vorbei'}</h2><p class="ar-rule">${s.over.why === 'zeit' ? 'Knapp daneben. Du kennst die Arena jetzt.' : endInfo?.text || ''}</p>
        <p class="ar-note">Auftrag: ${l.goal}</p>
        <div class="ar-row"><button type="button" class="ar-go" data-act="again" data-main>Nochmal</button><button type="button" class="ar-plain" data-act="map">Alle Aufträge</button>${fails[levelNo] >= 3 && !journey[levelNo] && levelNo < game.levels.length - 1 ? '<button type="button" class="ar-plain" data-act="skip">Überspringen</button>' : ''}</div>`, 'is-paper is-card');
      return;
    }
    const got = 1 | (l.stars[0].ok(s) ? 2 : 0) | (l.stars[1].ok(s) ? 4 : 0);
    journey[levelNo] = (journey[levelNo] || 0) | got;
    save('reise', journey);
    const lastOne = levelNo === game.levels.length - 1;
    panel('end', `<h2>${lastOne ? 'Reise geschafft!' : 'Geschafft!'}</h2>
      <ul class="ar-tasks is-done">${[{ text: l.goal }, ...l.stars].map((t, i) => `<li class="${got & (1 << i) ? 'on' : ''}" style="--i:${i}">${ICON.star}${t.text}</li>`).join('')}</ul>
      <div class="ar-row">${lastOne ? '' : '<button type="button" class="ar-go" data-act="next" data-main>Weiter</button>'}<button type="button" class="ar-plain" data-act="again" ${lastOne ? 'data-main' : ''}>Nochmal</button><button type="button" class="ar-plain" data-act="map">Alle Aufträge</button></div>`, 'is-paper is-card');
    sound.powerup?.();
  }

  function rowsOf() {
    return sim.board().map(({ s, v }, i) => ({ n: s.name, l: s.look, p: s.pid || 0, v: game.boardText(sim, s, v), t: s.team, k: s.kills, i, raw: v, me: !online && s === sim.me }));
  }
  function ranking(data) {
    final = data;
    const teams = data.teams ? [1, 2].map((t) => ({ t, sum: data.rows.filter((r) => r.t === t).reduce((a, r) => a + r.raw, 0), alive: data.rows.some((r) => r.t === t && r.raw >= 1e6) })) : null;
    let head;
    if (teams) {
      teams.sort((a, b) => b.sum - a.sum);
      head = `${game.teamNames[teams[0].t - 1]} gewinnt`;
    } else {
      const w = data.rows[0];
      head = (online ? w.p === net.selfId : w.me) ? 'Du gewinnst!' : `${esc(w.n)} gewinnt`;
    }
    panel('rank', `<h2>${head}</h2><p class="ar-note">${data.title}</p><div class="ar-scroll"><ol class="ar-ranks">${data.rows.map((r, i) => `<li class="${(online ? r.p === net.selfId : r.me) ? 'is-me' : ''}" style="--a:${game.looks[r.l]?.a};--b:${game.looks[r.l]?.b}"><b>${i + 1}</b><i></i><span>${esc(r.n)}${teams ? ` <small>${game.teamNames[r.t - 1]}</small>` : ''}</span><em>${r.v}</em><small>${r.k} ${game.killWord}</small></li>`).join('')}</ol></div>
      ${isHost ? `<div class="ar-row"><button type="button" class="ar-go" data-act="match" data-main>Revanche</button><button type="button" class="ar-plain" data-act="setup">Einstellungen</button>${online ? '' : '<button type="button" class="ar-plain" data-act="home">Startseite</button>'}</div>` : '<p class="ar-wait">Der Host kann eine Revanche starten.</p>'}`, 'is-paper is-card');
  }
  const matchTitle = () => `${game.modes.find((m) => m.id === sim.cfg.mode)?.name || 'Runde'}, ${game.maps.find((m) => m.id === sim.cfg.map)?.name || ''}`;

  /* ---- What happened ---- */

  function events() {
    const list = sim.events;
    if (!list.length) return;
    const me = sim.me;
    const quiet = mode === 'demo';
    for (const e of list) {
      scene.event(e, sim);
      if (!quiet) {
        const info = game.event(e, sim, { sound, pop, toast, me, buzz });
        if (info) endInfo = info;
      }
      if (e[0] === 'c' && !quiet && e[1] > 0) {
        toast(String(e[1]), '', 0.9);
        sound.tone?.(440, 0.09, 'triangle', 0.08);
      }
    }
    list.length = 0;
  }
  function buzz(n) {
    if (touch) navigator.vibrate?.(n);
  }

  /* ---- Clock ---- */

  const steer = (me) => game.steer(sim, me, controls.read(), (id) => controls.held(id));

  function advance(now) {
    const passed = Math.min(0.3, Math.max(0, (now - last) / 1000));
    last = now;
    if (!sim || stopped || portalPaused) return 0;
    if (mirror) {
      mirror.frame(now, passed, steer, document.hidden || screen !== 'play');
      sim = mirror.sim;
    } else {
      acc += passed;
      while (acc >= TICK) {
        acc -= TICK;
        sim.now = now - acc * 1000;
        const me = sim.me;
        if (mode !== 'demo' && me) {
          // Nobody at the controls online: the figure looks after itself.
          me.bot = online && (document.hidden || screen !== 'play');
          if (!me.bot && me.alive && !(sim.hold > 0)) steer(me);
        }
        sim.step(TICK);
      }
    }
    traffic(now);
    return passed;
  }

  function traffic(now) {
    if (!online) return;
    if (host && isHost) {
      if (now - snapAt >= SNAP - 4 && screen !== 'rank') {
        snapAt = now - snapAt > SNAP * 2 ? now : snapAt + SNAP;
        net.sendVolatile('v:s', host.snap());
      }
      if (now - newsAt > (host.urgent ? 25 : 330)) {
        const n = host.news();
        if (n) {
          net.send('v:n', n);
          newsAt = now;
        }
      }
      if (sim.over && !endAt) endAt = now + 1500;
      if (endAt && now > endAt && screen !== 'rank') {
        const data = { rows: rowsOf(), teams: sim.cfg.teams, title: matchTitle() };
        net.send('v:end', data);
        ranking(data);
      }
    } else if (mirror && now - snapAt >= REPORT - 4) {
      const text = mirror.report(now);
      if (text) {
        snapAt = now - snapAt > REPORT * 2 ? now : snapAt + REPORT;
        net.sendVolatile('v:i', text, hostId());
      }
    }
  }

  function frame(dt) {
    if (dead) return;
    const now = performance.now();
    lastFrame = now;
    const passed = advance(now);
    if (!sim) return;
    events();
    scene.draw(sim, dt, passed ? (mirror ? mirror.acc : acc) / TICK : 1, { moving: passed > 0, mirror: Boolean(mirror), panel: el.panel.hidden || el.panel.classList.contains('is-card') ? '' : root.classList.contains('is-side') ? 'side' : 'low' });
    hud(dt);
    if (sim.over && !online && mode !== 'demo' && screen === 'play') {
      endAt += dt;
      if (endAt > (sim.over.won ? 1.1 : 1.3)) {
        if (mode === 'match') ranking({ rows: rowsOf(), teams: sim.cfg.teams, title: matchTitle() });
        else finishSolo();
      }
    }
  }

  // Without pictures (hidden tab) a worker keeps the round going.
  const stopBeat = online ? backgroundClock(() => {
    const now = performance.now();
    if (dead || !sim || now - lastFrame < 90) return;
    advance(now);
    if (sim) events();
  }) : null;

  /* ---- HUD ---- */

  let tags = [];
  function buildTags() {
    for (const t of tags) t.el.remove();
    tags = [];
  }
  function hud(dt) {
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) el.toast.hidden = true;
    }
    const me = sim.me;
    const names = mode !== 'demo';
    sim.figures.forEach((s, i) => {
      let t = tags[i];
      if (!t) {
        const d = document.createElement('div');
        d.className = 'ar-tag';
        d.textContent = s.name;
        el.tags.appendChild(d);
        t = tags[i] = { el: d, on: null };
        if (s.team) d.classList.add(`is-team${s.team}`);
      }
      let on = names && s.alive && s !== me;
      if (on) {
        const [x, y] = scene.project(...game.tagPoint(s));
        on = x > -40 && y > -10 && x < root.clientWidth + 40 && y < root.clientHeight + 20;
        if (on) t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      }
      if (on !== t.on) t.el.style.visibility = (t.on = on) ? '' : 'hidden';
    });
    if (el.hud.hidden || mode === 'demo') return;
    const v = Math.floor(game.scoreOf(sim, me));
    if (v !== shownScore) {
      shownScore = v;
      el.me.firstChild.textContent = game.show(v);
      if (mode !== 'level' && v > 0) onScore(Math.floor(game.record(sim, me)));
    }
    boardT -= dt;
    if (boardT > 0) return;
    boardT = 0.2;
    const board = sim.board();
    const rank = board.findIndex((b) => b.s === me) + 1;
    el.me.lastChild.textContent = me.alive ? `Platz ${rank} von ${board.length}` : sim.rules.noRespawn ? 'Du schaust zu' : online || mode === 'match' ? 'Gleich zurück' : '';
    const few = root.classList.contains('is-small') ? 3 : 6;
    const rows = board.slice(0, few);
    if (rank > few) rows[few - 1] = board[rank - 1];
    el.board.innerHTML = mode === 'level' && sim.cfg.actors.length < 2 ? '' : rows.map(({ s, v: val }) => `<li class="${s === me ? 'is-me' : ''}" style="--a:${game.looks[s.look]?.a}"><b>${board.findIndex((b) => b.s === s) + 1}</b><i></i><span>${esc(s === me ? 'Du' : s.name)}</span><em>${game.boardText(sim, s, val)}</em></li>`).join('');
    const g = game.goal(sim, mode, game.levels[levelNo]);
    el.goal.hidden = !g;
    if (g) {
      el.goal.firstChild.textContent = g.text;
      el.goal.children[1].textContent = g.small || '';
      el.goal.children[1].style.color = g.color || '';
      el.goal.lastChild.hidden = g.k === undefined;
      if (g.k !== undefined) el.goal.lastChild.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, g.k))})`;
    }
    el.fx.innerHTML = me.alive ? game.effects(me).map(([icon, left, name]) => `<span title="${name}">${icon}${Math.ceil(left)}</span>`).join('') : '';
    game.drawMap(el.map, sim);
  }

  /* ---- Online ---- */

  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const lobby = () => ({ s: { mode: settings.mode, map: settings.map, time: settings.time, teams: settings.teams, bots: settings.bots, matchSkill: settings.matchSkill, extras: settings.extras }, l: [...looks] });

  if (online && isHost) {
    looks.set(net.selfId, settings.look);
    offs.push(net.on('v:hi', (d, from) => {
      if (Number.isInteger(d?.look) && game.looks[d.look]) looks.set(from, d.look);
      const p = net.players().find((x) => x.id === from);
      if (!p) return;
      net.send('v:lob', lobby());
      if (host && !sim.over && screen !== 'rank' && screen !== 'setup') {
        const list = net.players();
        host.join(p, game.actorFor({ id: p.id, name: p.name, look: lookOf(p, list.indexOf(p)) }, sim));
        net.send('v:go', host.full(), from);
      } else if (screen === 'rank' && final) net.send('v:end', final, from);
      if (screen === 'setup') setup();
    }), net.on('v:i', (text, from) => host?.input(from, text)), net.onPlayers((list) => {
      if (host) for (const pid of [...host.drivers.keys()]) if (!list.some((p) => p.id === pid && p.connected)) host.leave(pid);
      if (screen === 'setup') setup();
    }));
  } else if (online) {
    const hi = () => net.send('v:hi', { look: settings.look }, hostId());
    let wait = setInterval(() => (screen === 'wait' ? hi() : clearInterval(wait)), 2500);
    offs.push(() => clearInterval(wait), net.on('v:lob', (d, from) => {
      if (from !== hostId() || !d?.s) return;
      Object.assign(settings, d.s);
      looks.clear();
      for (const [id, l] of d.l || []) looks.set(id, l);
      if (screen === 'wait' || screen === 'setup' || (screen === 'rank' && d.open)) setup();
    }), net.on('v:go', (d, from) => {
      if (from !== hostId() || !d?.cfg) return;
      mirror = new game.Mirror(d, net.selfId);
      sim = mirror.sim;
      mode = 'match';
      stopped = false;
      endInfo = null;
      shownScore = -1;
      scene.load(sim, 'play');
      buildTags();
      onScore(0);
      play();
      if (sim.hold > 0) toast(String(Math.ceil(sim.hold)), '', 0.9);
    }), net.on('v:s', (d, from) => from === hostId() && mirror?.onSnap(d, performance.now())), net.on('v:n', (d, from) => from === hostId() && mirror?.onNews(d)), net.on('v:end', (d, from) => from === hostId() && Array.isArray(d?.rows) && ranking(d)), net.onPlayers((list) => {
      const me = list.find((p) => p.id === net.selfId);
      if (me?.connected && offs.lost) hi();
      offs.lost = me ? !me.connected : true;
      if (screen === 'setup') setup();
    }));
    offs.hi = hi;
    // Snapshots stopped for a while: the connection was away, ask for everything.
    let quiet = 0;
    const watch = setInterval(() => {
      quiet = mirror && screen === 'play' && !sim.over && performance.now() + mirror.stream.base - mirror.stream.newest > 2500 ? quiet + 1 : 0;
      if (quiet >= 2) {
        quiet = 0;
        hi();
      }
    }, 1000);
    offs.push(() => clearInterval(watch));
  }

  /* ---- Clicks ---- */

  function change(k, raw) {
    const old = settings[k];
    settings[k] = typeof old === 'number' ? Number(raw) : typeof old === 'boolean' ? raw === 'true' : raw;
    save('arena', settings);
    if (k === 'left') layout();
    if (k === 'look' && online) {
      looks.set(net.selfId, settings.look);
      if (!isHost) offs.hi();
    }
    if (online && isHost) net.send('v:lob', lobby());
    if (screen === 'home') {
      demo();
      home();
    } else if (screen === 'setup') {
      const y = el.panel.querySelector('.ar-scroll')?.scrollTop;
      setup();
      el.panel.querySelector('.ar-scroll').scrollTop = y;
    } else if (screen === 'pause') pauseMenu();
  }

  function click(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const { act, v, k } = b.dataset;
    sound.click?.();
    switch (act) {
      case 'home': return online ? undefined : home();
      case 'endless': return endless();
      case 'skill': settings.skill = v; save('arena', settings); return home();
      case 'map': if (mode !== 'demo') demo(); return map();
      case 'level': return brief(Number(v));
      case 'go': return play();
      case 'setup':
        if (online) {
          host = null;
          net.send('v:lob', { ...lobby(), open: 1 });
        } else if (mode !== 'demo') demo();
        return setup();
      case 'set': return change(k, v);
      case 'match': return match();
      case 'menu': return screen === 'play' ? pauseMenu() : undefined;
      case 'resume': return play();
      case 'abort':
        sim.finish(true);
        endAt = 1;
        return undefined;
      case 'again': return mode === 'level' ? level(levelNo) : mode === 'match' ? match() : endless();
      case 'next': return brief(levelNo + 1);
      case 'skip': journey[levelNo] = journey[levelNo] || 8; save('reise', journey); return brief(levelNo + 1);
      default: return undefined;
    }
  }
  root.addEventListener('click', click);
  const onTouch = (e) => {
    const now = e.pointerType !== 'mouse';
    if (now === touch) return;
    touch = now;
    layout();
    el.btns.hidden = !(screen === 'play' && touch);
  };
  window.addEventListener('pointerdown', onTouch, true);

  /* ---- Go ---- */

  demo();
  if (!online) home();
  else if (isHost) {
    setup();
    net.send('v:lob', lobby());
  } else {
    panel('wait', `${titleHtml()}<p class="ar-wait">Verbinde mit dem Host …</p>`);
    offs.hi();
  }
  bringScene().catch((e) => {
    console.error(e);
    if (!dead) toast('3D startet nicht', 'Lade die Seite neu.', 60);
  });

  if (window.__arenaDebug) {
    window.__arena = {
      go: (s) => { Object.assign(settings, s); match(); }, live: () => screen === 'play' && sim.t > 0.05 && !(sim.hold > 0.02), get sim() { return sim; }, get screen() { return screen; }, controls, get scene() { return scene; }, ready: () => ready, settings, brief, level, play, endless,
      heads: () => game.heads(sim), stat: () => ({ me: { ok: sim.me.alive, leben: sim.me.life }, verzug: mirror ? Math.round(mirror.stream.delay) : 0, korrekturen: host ? [...host.drivers.values()].map((d) => d.fixes) : undefined }),
    };
  }

  return {
    restart() {
      if (online) {
        if (isHost && (host || screen === 'rank')) match();
        else if (!isHost) offs.hi();
      } else if (mode === 'level') level(levelNo);
      else if (mode === 'match') match();
      else endless();
    },
    setPaused(v) {
      // An online round cannot be stopped.
      portalPaused = !online && Boolean(v);
      controls.clear();
      last = performance.now();
      if (!online && ready) scene.setPaused(portalPaused);
    },
    destroy() {
      if (dead) return;
      dead = true;
      stopBeat?.();
      for (const off of offs) off();
      watcher.disconnect();
      window.removeEventListener('pointerdown', onTouch, true);
      controls.destroy();
      scene.destroy();
      root.remove();
    },
  };
}
