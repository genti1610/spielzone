// Schiffe versenken: screens, input and the course of a match. Rules, bots, network and 3D live in ./schiffe/.
import { tween } from './three-kit.js';
import {
  DEFAULT_RULES, EMPTY, FLEETS, HIT, KINDS, MISS, SUNK, TIMES, UNKNOWN, actionError, applyEntry, areaCells, cellName, cleanRules,
  configFromRules, createMatch, evaluate, fogCells, inside, laneCells, placementError, randomFleet, scoreOf, shipCells, shotsPerTurn, targets, validFleet,
} from './schiffe/rules.js';
import { LEVELS, botFleet, chooseAction, learn } from './schiffe/bot.js';
import { MISSIONS, missionConfig, starsFor } from './schiffe/campaign.js';
import { createOnline } from './schiffe/online.js';
import { INVALID, VALID, createWorld } from './schiffe/scene.js';
import { silhouette } from './schiffe/ships.js';
import { CSS } from './schiffe/style.js';

const STORE = 'spielzone_schiffe';
const TOOLS = {
  sonar: { name: 'Sonar', hint: 'Zählt Schiffsfelder in 3 × 3. Kostet keinen Zug.', icon: 'M12 20a1.6 1.6 0 1 0 0-.1M7.5 15.5a6.4 6.4 0 0 1 9 0M4 12a11.3 11.3 0 0 1 16 0' },
  torpedo: { name: 'Torpedo', hint: 'Bis zum ersten Schiff. Nochmal tippen: Spalte.', icon: 'M3 12h3l2-3h9q4 0 4 3t-4 3H8l-2-3M3 8v8' },
  air: { name: 'Luftangriff', hint: 'Fünf Bomben im Kreuz.', icon: 'M12 3v18M3 13l9-4 9 4M8 20h8' },
};
const icon = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}><path d="${d}"/></svg>`;
const star = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.400 9 8.600z" fill="${on ? '#e9b84c' : '#fbf5e4'}" stroke="#14335c" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const stars = (n, big) => `<span class="sv-stars${big ? ' big' : ''}" role="img" aria-label="${n} von 3 Sternen">${[1, 2, 3].map((i) => star(i <= n)).join('')}</span>`;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const STATIONS = [[9, 74], [20, 36], [31, 70], [42, 32], [51, 66], [61, 28], [70, 62], [80, 26], [88, 58], [92, 86]];

export function mountSchiffeVersenken(container, { onScore = () => {}, sound, net } = {}) {
  /* ---- Storage ---- */
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* defaults */ }
  const prefs = {
    rules: cleanRules(saved.rules || DEFAULT_RULES),
    mode: ['bot', 'campaign', 'duo'].includes(saved.mode) ? saved.mode : 'bot',
    level: LEVELS.some((l) => l.id === saved.level) ? saved.level : 'mittel',
    mission: Number.isInteger(saved.mission) && MISSIONS[saved.mission] ? saved.mission : 0,
    stars: Array.isArray(saved.stars) ? MISSIONS.map((_, i) => Math.min(3, Math.max(0, Number(saved.stars[i]) || 0))) : MISSIONS.map(() => 0),
    names: [0, 1].map((i) => String(saved.names?.[i] ?? '').slice(0, 14)),
    memory: saved.memory && typeof saved.memory === 'object' ? saved.memory : {},
  };
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch { /* private mode */ } };

  /* ---- DOM ---- */
  const root = document.createElement('div');
  root.className = 'sv';
  root.innerHTML = `<style>${CSS}</style><div class="sv-stage"></div>
    <div class="sv-hud" hidden>
      <div class="sv-status" role="status" aria-live="polite"><strong></strong><span></span><em hidden></em></div>
      <button class="sv-btn sv-menu" data-do="menu">${icon('M4 7h16M4 12h16M4 17h16')}<span>Menü</span></button>
      <div class="sv-fleet sv-own"></div><div class="sv-fleet sv-foe foe"></div>
      <div class="sv-act"><div class="sv-tools"></div><button class="sv-go" data-do="fire"></button></div>
    </div>
    <div class="sv-pops"></div><div class="sv-panel" hidden></div><div class="sv-cover" hidden></div><div class="sv-toast" role="status"></div>`;
  container.append(root);
  const $ = (s) => root.querySelector(s);
  const ui = { hud: $('.sv-hud'), status: $('.sv-status'), own: $('.sv-own'), foe: $('.sv-foe'), tools: $('.sv-tools'), fire: $('.sv-hud .sv-go'), pops: $('.sv-pops'), panel: $('.sv-panel'), cover: $('.sv-cover'), toast: $('.sv-toast') };
  const world = createWorld($('.sv-stage'), sound);
  const { stage } = world;

  /* ---- State ---- */
  let screen = 'menu'; // 'menu' | 'place' | 'wait' | 'battle' | 'over'
  let tab = net ? 'rules' : prefs.mode;
  let rulesOpen = false;
  let run = 0; // everything asynchronous stops when this changes
  let cfg = configFromRules(prefs.rules);
  let mode = prefs.mode;
  let level = prefs.level;
  let mission = null;
  let me = 0; // side whose fleet is shown in the left basin
  let fleets = [null, null];
  let match = null; // what has happened
  let shown = null; // what has been animated so far
  let queue = [];
  let busy = false;
  let aim = [];
  let tool = null;
  let line = 'r';
  let cursor = null;
  let drag = null;
  let chosen = 0; // ship for the keyboard
  let turnLeft = 0;
  let paused = false;
  let paperOpen = false; // result panel visible
  let note = '';
  let destroyed = false;
  let online = null;
  let toastTimer = 0;

  const own = () => world.basins[0];
  const sea = () => world.basins[1];
  const myTurn = () => screen === 'battle' && !busy && !queue.length && shown && !shown.over && !match.over && !online?.over && match.turn === me && !online?.pending && (mode !== 'bot' && mode !== 'campaign' || me === 0) && ui.cover.hidden;
  const wait = (s) => tween(stage, s, () => {});
  const duoName = (i) => prefs.names[i].trim() || `Spieler ${i + 1}`;
  const nameOf = (i) => {
    if (mode === 'online') return i === me ? online.myName() : online.foeName();
    if (mode === 'duo') return duoName(i);
    return i ? (mode === 'campaign' ? 'Gegner' : `Computer`) : 'Du';
  };

  function toast(text, ms = 2200) {
    ui.toast.textContent = text;
    ui.toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('on'), ms);
  }

  /* ---- Layout: where the two basins sit, in pixels ---- */

  function arrange(animated = true) {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const port = w < h * 0.95;
    const low = !port && h < 540;
    root.classList.toggle('sv-port', port);
    root.classList.toggle('sv-land', !port);
    root.classList.toggle('sv-low', low);
    const box = (x, y, ww, hh) => ({ x, y, w: Math.max(40, ww), h: Math.max(40, hh) });
    let spots;
    let pitch = 1.12;
    const panelRect = () => ui.panel.getBoundingClientRect();
    if (screen === 'battle' || (screen === 'over' && !paperOpen)) {
      if (port) {
        const bar = ui.hud.querySelector('.sv-act').offsetHeight + 16;
        const top = 70;
        const big = Math.min(w - 8, h - top - bar - w * 0.5);
        const small = h - top - bar - big - 8;
        spots = [box(6, top, w * 0.57 - 8, small), box((w - big) / 2, h - bar - big, big, big)];
        pitch = 1.24;
      } else if (low) {
        spots = [box(8, 74, w * 0.31, h - 82), box(w * 0.33, 6, w * 0.42, h - 12)];
        pitch = 1.24;
      } else {
        const foot = Math.max(ui.own.offsetHeight, ui.foe.offsetHeight, ui.hud.querySelector('.sv-act').offsetHeight) + 26;
        spots = [box(14, 82, w * 0.415, h - 82 - foot), box(w * 0.435, 82, w * 0.555, h - 82 - foot)];
        pitch = 1.08;
      }
    } else {
      const p = panelRect();
      const r = root.getBoundingClientRect();
      const free = port ? box(12, 10, w - 24, p.top - r.top - 20) : box(p.right - r.left + 16, 14, w - (p.right - r.left) - 32, h - 28);
      spots = screen === 'over' ? [null, free] : [free, null];
      pitch = screen === 'place' ? 1.2 : port ? 0.95 : 0.88;
    }
    world.layout(spots, pitch, animated);
  }

  /* ---- Panels ---- */

  function showPanel(html, cls = '') {
    const scroll = ui.panel.dataset.cls === cls ? $('.sv-panel .sv-body')?.scrollTop : 0;
    ui.panel.className = `sv-panel ${cls}`;
    ui.panel.dataset.cls = cls;
    ui.panel.innerHTML = html;
    ui.panel.hidden = false;
    const body = $('.sv-panel .sv-body');
    if (body && scroll) body.scrollTop = scroll;
  }

  const rulesText = (r) => [FLEETS[r.fleet].name, r.touch ? 'Berühren erlaubt' : 'mit Abstand', r.salvo ? 'Salve' : r.again ? 'Treffer: nochmal' : 'immer abwechselnd', r.time ? `${r.time} s je Zug` : '', r.special ? 'Spezialwaffen' : ''].filter(Boolean).join(' · ');

  function rulesHtml() {
    const r = prefs.rules;
    const sw = (key, title, small, off = false) => `<button class="sv-row" role="switch" aria-checked="${Boolean(r[key])}" data-rule="${key}" ${off ? 'disabled' : ''}><span><b>${title}</b><small>${small}</small></span><i></i></button>`;
    return `<div class="sv-cards three">${Object.entries(FLEETS).map(([id, f]) => `<button class="sv-card${r.fleet === id ? ' on' : ''}" aria-pressed="${r.fleet === id}" data-fleet="${id}">${f.name}<span>${f.text}</span></button>`).join('')}</div>
      ${sw('touch', 'Schiffe dürfen sich berühren', r.touch ? 'Bug an Bug ist erlaubt' : 'Mindestens ein Feld Abstand')}
      ${sw('again', 'Nach Treffer nochmal', r.salvo ? 'Gilt nicht bei Salven' : 'Wer trifft, schießt weiter', r.salvo)}
      ${sw('salvo', 'Salve', 'So viele Schüsse, wie du noch Schiffe hast')}
      ${sw('special', 'Spezialwaffen', '2 Sonar, 1 Torpedo, 1 Luftangriff')}
      <div class="sv-row"><span><b>Zeit je Zug</b></span><span class="sv-seg">${TIMES.map((t) => `<button class="${r.time === t ? 'on' : ''}" aria-pressed="${r.time === t}" data-time="${t}">${t ? `${t} s` : 'Ohne'}</button>`).join('')}</span></div>
      <button class="sv-btn" data-do="standard" style="width:100%;margin-top:10px">Auf Standard zurücksetzen</button>`;
  }

  function missionHtml() {
    const m = MISSIONS[prefs.mission];
    const got = prefs.stars[prefs.mission];
    const path = STATIONS.map(([x, y], i) => `${i ? 'L' : 'M'}${x * 4} ${y * 1.76}`).join('');
    return `<div class="sv-map"><svg viewBox="0 0 400 176" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-10 -10H130q-8 34-50 30T20 52-10 62zM230 190q6-44 50-38t50-22 80 8V190zM120 190q4-22 34-20t30 24z" fill="#ecd394" stroke="#a5803f" stroke-width="2.5"/>
        <path d="${path}" fill="none" stroke="#14335c" stroke-width="3" stroke-dasharray="3 8" stroke-linecap="round"/></svg>
      ${STATIONS.map(([x, y], i) => {
        const free = i === 0 || prefs.stars[i - 1] > 0;
        return `<button style="left:${x}%;top:${y}%" class="${i === prefs.mission ? 'on' : ''}" data-mission="${i}" ${free ? '' : 'disabled'} aria-label="Gefecht ${i + 1}: ${m && MISSIONS[i].name}${free ? '' : ', noch gesperrt'}">${i + 1}</button>`;
      }).join('')}</div>
      <div class="sv-brief"><h3>${prefs.mission + 1}. ${m.name} ${got ? stars(got) : ''}</h3><p>${m.text}</p>
      <ul class="sv-goals"><li>${star(got > 0)} Alle ${m.foe.length} Schiffe versenken</li><li>${star(got > 1)} Halbe Flotte behalten</li><li>${star(got > 2)} ${Math.round(m.aim * 100)} % Trefferquote</li></ul></div>`;
  }

  function showMenu() {
    screen = 'menu';
    ui.hud.hidden = true;
    ui.cover.hidden = true;
    paperOpen = false;
    if (net && !net.isHost) {
      showPanel(`<div class="sv-head"><h2>Schiffe versenken</h2><p>Gegen ${esc(online.foeName())}</p></div><div class="sv-body"><h3>${esc(online.foeName())} legt die Regeln fest</h3><p>Gleich stellst du deine Flotte auf. Deine Aufstellung bleibt bis zum Schluss auf deinem Gerät.</p></div>`, 'fit');
      return arrange();
    }
    let body;
    let foot = '';
    const rulesRow = `<button class="sv-row" data-do="rules"><span><b>Regeln</b><small>${rulesText(prefs.rules)}</small></span>${icon('M9 5l7 7-7 7', 'width="22" height="22"')}</button>`;
    if (net || rulesOpen) body = rulesHtml();
    else if (tab === 'campaign') body = missionHtml();
    else if (tab === 'duo') {
      body = `<div class="sv-names">${[0, 1].map((i) => `<label>Spieler ${i + 1}<input data-name="${i}" maxlength="14" autocomplete="off" placeholder="Spieler ${i + 1}" value="${esc(prefs.names[i])}"></label>`).join('')}</div><p style="margin-bottom:10px">Ihr gebt das Gerät nach jedem Zug weiter. Dazwischen ist die Karte verdeckt.</p>${rulesRow}`;
    } else {
      body = `<div class="sv-cards">${LEVELS.map((l) => `<button class="sv-card${prefs.level === l.id ? ' on' : ''}" aria-pressed="${prefs.level === l.id}" data-level="${l.id}">${l.name}<span>${l.text}</span></button>`).join('')}</div>${rulesRow}`;
    }
    if (rulesOpen && !net) foot = '<button class="sv-go" data-do="rules">Fertig</button>';
    else foot = `<button class="sv-go" data-do="start">Flotte aufstellen</button>`;
    const tabs = net || rulesOpen ? '' : `<div class="sv-tabs" role="tablist">${[['bot', 'Computer'], ['campaign', 'Kampagne'], ['duo', 'Zu zweit']].map(([id, t]) => `<button role="tab" aria-selected="${tab === id}" data-tab="${id}">${t}</button>`).join('')}</div>`;
    showPanel(`<div class="sv-head"><h2>${rulesOpen && !net ? 'Regeln' : 'Schiffe versenken'}</h2>${net ? `<p>Gegen ${esc(online.foeName())}. Du legst die Regeln fest.</p>` : ''}</div>${tabs}<div class="sv-body">${body}</div><div class="sv-foot">${foot}</div>`, rulesOpen ? 'rules' : tab);
    preview();
  }

  let previewKey = '';
  function preview() {
    const m = !net && tab === 'campaign' && !rulesOpen ? MISSIONS[prefs.mission] : null;
    const key = m ? `m${prefs.mission}` : `${prefs.rules.fleet}${prefs.rules.touch}`;
    if (key !== previewKey) {
      previewKey = key;
      const c = m ? missionConfig(m) : configFromRules(prefs.rules);
      world.setup(c);
      own().setTitle(m ? m.name : FLEETS[prefs.rules.fleet].name);
      for (const s of randomFleet(c, 0)) own().addShip(s);
      own().setFog(fogCells(c, 0));
      arrange(false);
    } else arrange();
  }

  /* ---- Placing the fleet ---- */

  function newLocalGame() {
    run += 1;
    mode = tab;
    mission = mode === 'campaign' ? prefs.mission : null;
    level = mission === null ? prefs.level : MISSIONS[mission].level;
    cfg = mission === null ? configFromRules(prefs.rules) : missionConfig(MISSIONS[mission]);
    prefs.mode = tab;
    store();
    fleets = [null, null];
    match = shown = null;
    me = 0;
    place();
  }

  function place(ships = null) {
    screen = 'place';
    previewKey = '';
    paperOpen = false;
    drag = null;
    chosen = 0;
    ui.hud.hidden = true;
    ui.cover.hidden = true;
    fleets[me] = ships || randomFleet(cfg, me);
    world.setup(cfg);
    own().setTitle(mode === 'duo' ? duoName(me) : 'Deine Flotte');
    for (const s of fleets[me]) own().addShip(s);
    placePanel();
    arrange();
    checkFleet();
  }

  function placePanel() {
    showPanel(`<div class="sv-head"><h2>${mode === 'duo' ? esc(duoName(me)) : 'Deine Flotte'}</h2></div>
      <div class="sv-body"><p>Zieh die Schiffe an ihren Platz. Antippen dreht sie.</p><p class="sv-warn" role="status"></p></div>
      <div class="sv-foot"><button class="sv-btn" data-do="random">${icon('M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M18 4l3 3-3 3M18 14l3 3-3 3', 'width="22" height="22"')}Zufall</button><button class="sv-btn" data-do="back">Zurück</button><button class="sv-go" data-do="ready">Bereit</button></div>`, 'sv-place');
  }

  function checkFleet() {
    const ships = fleets[me];
    const basin = own();
    const bad = ships.map((_, i) => placementError(cfg, me, ships, i));
    for (let c = 0; c < cfg.size ** 2; c++) basin.cell(c, 0);
    ships.forEach((s, i) => {
      const ship = basin.ships[i];
      basin.pose(ship, s);
      ship.lift = drag?.i === i && drag.moved ? 0.55 : bad[i] ? 0.22 : 0;
      if (bad[i]) for (const c of ship.cells) basin.cell(c, INVALID);
      else if (drag?.i === i && drag.moved) for (const c of ship.cells) basin.cell(c, VALID);
    });
    const text = { overlap: 'Zwei Schiffe liegen übereinander.', island: 'Auf der Insel kann kein Schiff liegen.', close: 'Zwischen den Schiffen muss ein Feld frei bleiben.', outside: 'Ein Schiff ragt über den Rand.' };
    const first = bad.includes('overlap') ? 'overlap' : bad.find(Boolean);
    const warn = $('.sv-place .sv-warn');
    if (warn) warn.textContent = first ? text[first] : '';
    const go = $('.sv-place [data-do=ready]');
    if (go) {
      go.disabled = Boolean(first);
      go.textContent = first ? 'Rote Schiffe verschieben' : 'Bereit';
    }
    if (online && !drag) online.draft(ships);
  }

  function clampShip(s) {
    s.x = Math.max(0, Math.min(cfg.size - (s.d ? 1 : s.len), s.x));
    s.y = Math.max(0, Math.min(cfg.size - (s.d ? s.len : 1), s.y));
    return s;
  }

  function rotateShip(i, grip) {
    const ships = fleets[me];
    const old = ships[i];
    const x = old.x + (old.d ? 0 : grip);
    const y = old.y + (old.d ? grip : 0);
    const next = clampShip({ ...old, d: 1 - old.d, x: old.d ? x - grip : x, y: old.d ? y : y - grip });
    // The nearest free place wins; if there is none the ship turns anyway and is shown in red.
    const options = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) options.push([dx, dy]);
    options.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    ships[i] = next;
    for (const [dx, dy] of options) {
      ships[i] = { ...next, x: next.x + dx, y: next.y + dy };
      if (inside(cfg.size, ships[i]) && !placementError(cfg, me, ships, i)) break;
      ships[i] = next;
    }
    chosen = i;
    sound.click();
    checkFleet();
  }

  function ready() {
    if (!validFleet(cfg, me, fleets[me])) return;
    sound.place();
    if (mode === 'online') return online.ready(fleets[me]);
    if (mode === 'duo') {
      if (me === 0) return cover(1, 'Deine Flotte ist versteckt. Jetzt stellt der andere auf.', () => { me = 1; place(); });
      const starter = Math.random() < 0.5 ? 0 : 1;
      match = createMatch(cfg, starter);
      return cover(starter, 'Beide Flotten stehen. Das Los hat entschieden, wer anfängt.', () => battle(starter));
    }
    fleets[1] = botFleet(cfg, 1, level, prefs.memory);
    match = createMatch(cfg, mission === null ? 0 : MISSIONS[mission].starter ?? 0);
    battle(0);
  }

  function cover(next, text, then) {
    ui.cover.innerHTML = `${silhouette('battleship', 5)}<h2>Gerät an ${esc(duoName(next))}</h2><p>${esc(text)}</p><button class="sv-go">Ich bin ${esc(duoName(next))}</button>`;
    ui.cover.hidden = false;
    const go = ui.cover.querySelector('button');
    go.addEventListener('click', () => {
      ui.cover.hidden = true;
      sound.click();
      then();
    }, { once: true });
    go.focus({ preventScroll: true });
  }

  /* ---- Battle ---- */

  /** Shows the match from the side of `viewer`. */
  function battle(viewer) {
    run += 1;
    me = viewer;
    screen = 'battle';
    paperOpen = false;
    queue = [];
    busy = false;
    aim = [];
    tool = null;
    cursor = null;
    note = '';
    previewKey = '';
    shown = createMatch(cfg, match.starter, match.log);
    ui.panel.hidden = true;
    ui.hud.hidden = false;
    world.setup(cfg);
    own().setTitle(mode === 'duo' ? duoName(me) : 'Deine Flotte');
    sea().setTitle(mode === 'duo' || mode === 'online' ? nameOf(1 - me) : mode === 'campaign' ? 'Gegner' : `Computer (${LEVELS.find((l) => l.id === level).name})`);
    for (const s of fleets[me]) own().addShip(s);
    for (const [basin, side] of [[own(), me], [sea(), 1 - me]]) for (const s of shown.sides[side].sunk) basin.sink(s, false);
    marks();
    turnLeft = cfg.time;
    hud();
    arrange();
    settle();
  }

  function marks(view = null, side = -1) {
    for (const [basin, i] of [[own(), me], [sea(), 1 - me]]) {
      const v = side === i ? view : shown.sides[i].view;
      basin.marks(v, shown.sides[i].scans);
      const burning = [];
      v.forEach((x, c) => { if (x === HIT) burning.push(c); });
      world.burn(basin, burning);
      for (const s of basin.ships) s.damaged = !s.sunk && s.cells.some((c) => v[c] === HIT);
    }
    sea().setFog(fogCells(cfg, shown.round));
    own().setFog(cfg.fog ? fogCells(cfg, shown.round) : []);
    paintAim();
  }

  function fleetHtml(side, title) {
    const state = shown.sides[side];
    const order = cfg.sides[side].fleet.map((s, i) => ({ ...s, i })).sort((a, b) => b.len - a.len);
    return `<h3>${title}</h3>${order.map((s) => {
      const down = state.sunk.some((o) => o.i === s.i);
      const hurt = side === me && !down && shipCells(cfg.size, fleets[me][s.i]).some((c) => state.view[c] === HIT);
      const text = `${KINDS[s.kind]}, ${s.len} Felder${down ? ', versenkt' : hurt ? ', getroffen' : ''}`;
      return `<s class="${down ? 'down' : hurt ? 'hurt' : ''}" role="img" aria-label="${text}" title="${text}">${silhouette(s.kind, s.len)}</s>`;
    }).join('')}`;
  }

  function hud() {
    if (!shown || ui.hud.hidden) return;
    const mine = shown.turn === me && !shown.over;
    const n = shotsPerTurn(shown, me);
    let head;
    let sub = note;
    if (shown.over || online?.over) head = 'Gefecht beendet';
    else if (online && online.awayFor > 0) {
      head = `${online.foeName()} ist nicht verbunden`;
      sub = 'Das Spiel wartet';
    } else if (mine) {
      head = mode === 'duo' ? `${duoName(me)} ist dran` : 'Du bist dran';
      if (!sub) sub = cfg.salvo ? `Wähle ${plural(n, 'Feld', 'Felder')}` : 'Wähle ein Feld';
    } else head = mode === 'online' ? `${online.foeName()} ist dran` : mode === 'duo' ? `${duoName(1 - me)} ist dran` : 'Der Gegner zielt';
    if (cfg.limit && !shown.over) head += ` (Zug ${Math.min(cfg.limit, shown.sides[0].turns + 1)} von ${cfg.limit})`;
    const [strong, span] = ui.status.children;
    if (strong.textContent !== head) strong.textContent = head;
    if (span.textContent !== sub) span.textContent = sub;
    ui.status.classList.toggle('mine', mine && !(online?.awayFor > 0));
    ui.own.innerHTML = fleetHtml(me, `Deine Flotte: ${shown.sides[me].afloat} von ${cfg.sides[me].fleet.length}`);
    ui.foe.innerHTML = fleetHtml(1 - me, `Noch ${shown.sides[1 - me].afloat} zu versenken`);
    const { tools } = shown.sides[me];
    const list = cfg.sides[me].tools ? Object.keys(TOOLS).filter((t) => cfg.sides[me].tools[t]) : [];
    ui.tools.hidden = !list.length;
    ui.tools.innerHTML = list.map((t) => `<button class="sv-btn sv-tool${tool === t ? ' on' : ''}" data-tool="${t}" aria-pressed="${tool === t}" aria-label="${TOOLS[t].name}, noch ${tools[t]}" ${tools[t] && mine && !(t === 'sonar' && shown.scanned) ? '' : 'disabled'}>${icon(TOOLS[t].icon)}${tool === t && t === 'torpedo' ? (line === 'r' ? 'Reihe' : 'Spalte') : TOOLS[t].name}<sup>${tools[t]}</sup></button>`).join('');
    fireButton();
  }

  function fireButton() {
    const n = shown ? shotsPerTurn(shown, me) : 1;
    const need = tool ? 1 : n;
    const full = tool ? aim.length > 0 : aim.length === n;
    const can = myTurn() && full;
    ui.fire.disabled = !can;
    ui.fire.dataset.do = online?.awayFor > 20000 && !online.over ? 'claim' : 'fire';
    if (ui.fire.dataset.do === 'claim') {
      ui.fire.disabled = false;
      ui.fire.textContent = 'Nicht mehr warten';
    } else if (online?.pending) ui.fire.textContent = 'Schuss ist unterwegs';
    else if (!shown || shown.turn !== me || shown.over) ui.fire.textContent = 'Warten';
    else if (tool) ui.fire.textContent = full ? `${TOOLS[tool].name} auf ${tool === 'torpedo' ? (line === 'r' ? `Reihe ${Math.floor(aim[0] / cfg.size) + 1}` : `Spalte ${String.fromCharCode(65 + (aim[0] % cfg.size))}`) : cellName(cfg.size, aim[0])}` : 'Ziel wählen';
    else if (need > 1) ui.fire.textContent = full ? `Salve: ${n} Schüsse` : `${aim.length} von ${n} gewählt`;
    else ui.fire.textContent = full ? `Feuer auf ${cellName(cfg.size, aim[0])}` : 'Feld wählen';
  }

  function toolCells(c) {
    if (tool === 'torpedo') return laneCells(cfg.size, line, line === 'r' ? Math.floor(c / cfg.size) : c % cfg.size);
    return areaCells(cfg.size, c, tool);
  }

  function paintAim() {
    if (!sea() || !shown) return;
    const list = tool && aim.length ? toolCells(aim[0]) : aim;
    sea().aims(list.filter((c) => !cfg.sides[1 - me].blocked.includes(c)));
    if (ui.fire) fireButton();
  }

  function actionFor(c) {
    if (tool === 'torpedo') return { by: me, t: tool, line, i: line === 'r' ? Math.floor(c / cfg.size) : c % cfg.size };
    if (tool) return { by: me, t: tool, c };
    return { by: me, t: 'shot', c: [...aim] };
  }

  /** Why a cell cannot be aimed at, as a sentence. */
  function refusal(c) {
    if (tool) return actionError(shown, actionFor(c)) && shown.turn === me ? 'Dort ist nichts mehr zu entdecken.' : '';
    if (targets(shown, me).includes(c)) return '';
    const v = shown.sides[1 - me].view[c];
    if (cfg.sides[1 - me].blocked.includes(c)) return 'Das ist eine Insel.';
    if (v === MISS) return 'Hier ist nur Wasser.';
    if (v === HIT || v === SUNK) return 'Hier hast du schon getroffen.';
    if (v === EMPTY) return 'Hier kann kein Schiff liegen.';
    return v === UNKNOWN ? 'Im Nebel kannst du nicht zielen.' : '';
  }

  function pick(c, direct) {
    const why = refusal(c);
    if (why) {
      sound.tone(170, 0.09, 'triangle', 0.07, 130);
      return toast(why, 1500);
    }
    const n = tool ? 1 : shotsPerTurn(shown, me);
    if (n > 1) {
      aim = aim.includes(c) ? aim.filter((x) => x !== c) : [...aim, c].slice(-n);
    } else aim = [c];
    sound.click();
    paintAim();
    if (direct && n === 1 && myTurn()) fire();
  }

  function fire() {
    if (!myTurn() || !aim.length) return;
    const action = actionFor(aim[0]);
    if (actionError(match, action)) return fireButton();
    aim = [];
    tool = null;
    sea().hover(null);
    act(action);
  }

  function act(action) {
    if (online) {
      if (online.act(action)) {
        paintAim();
        hud();
      }
      return;
    }
    const entry = evaluate(match, action, fleets[1 - action.by]);
    if (applyEntry(match, entry)) enqueue(entry);
  }

  function enqueue(entry) {
    queue.push(entry);
    if (!busy) drain();
  }

  async function drain() {
    const mineRun = run;
    busy = true;
    while (queue.length) {
      const entry = queue.shift();
      if (queue.length > 1 || document.hidden) {
        applyEntry(shown, entry);
        for (const [, k, s] of Array.isArray(entry.r) ? entry.r : []) if (k === SUNK) (entry.by === me ? sea() : own()).sink(s, false);
        marks();
        continue;
      }
      hud();
      await animate(entry);
      if (mineRun !== run || destroyed) return;
    }
    busy = false;
    turnLeft = cfg.time;
    aim = aim.filter((c) => targets(shown, me).includes(c));
    hud();
    paintAim();
    settle();
  }

  function pop(basin, c, text, cls = '') {
    const p = basin.group.localToWorld(basin.local(c, 0.4)).project(stage.camera);
    const node = document.createElement('div');
    node.className = `sv-pop ${cls}`;
    node.textContent = text;
    const w = container.clientWidth;
    node.style.left = `${Math.max(80, Math.min(w - 80, ((p.x + 1) / 2) * w))}px`;
    node.style.top = `${Math.max(60, ((1 - p.y) / 2) * container.clientHeight)}px`;
    node.addEventListener('animationend', () => node.remove());
    ui.pops.append(node);
  }

  function describe(entry) {
    const who = entry.by === me ? 'Du' : nameOf(entry.by) === 'Computer' ? 'Computer' : nameOf(entry.by);
    if (entry.t === 'pass') return `${who}: Zeit abgelaufen`;
    if (entry.t === 'sonar') return `Sonar bei ${cellName(cfg.size, entry.c)}: ${plural(entry.r, 'Schiffsfeld', 'Schiffsfelder')}`;
    const sunk = entry.r.filter(([, k]) => k === SUNK).map(([, , s]) => KINDS[s.kind]);
    const hits = entry.r.filter(([, k]) => k !== MISS).length;
    const what = sunk.length ? `${sunk.join(', ')} versenkt` : hits ? (hits > 1 ? `${hits} Treffer` : 'Treffer') : 'Wasser';
    const where = entry.t === 'shot' && entry.c.length === 1 ? cellName(cfg.size, entry.c[0]) : entry.t === 'shot' ? `${entry.c.length} Schüsse` : TOOLS[entry.t].name;
    return `${who}: ${where}, ${what}`;
  }

  async function animate(entry) {
    const mineRun = run;
    const side = 1 - entry.by;
    const basin = side === me ? own() : sea();
    const alive = () => mineRun === run && !destroyed;
    const land = ([c, k, s]) => {
      if (!alive()) return;
      view[c] = k === MISS ? MISS : HIT;
      if (k === MISS) {
        world.splash(basin, c);
        if (side !== me && entry.t === 'shot' && entry.c.length === 1) pop(basin, c, 'Daneben', 'miss');
      } else {
        world.blast(basin, c);
        if (side === me) navigator.vibrate?.(60);
        if (k === HIT) pop(basin, c, 'Treffer!');
      }
      marks(view, side);
      if (k !== SUNK) return;
      down.push(s);
      for (const x of shipCells(cfg.size, s)) view[x] = SUNK;
      pop(basin, shipCells(cfg.size, s)[s.len >> 1], `${KINDS[s.kind]} versenkt!`, 'sunk');
      world.sfx.sink();
      basin.sink(s);
      marks(view, side);
    };
    const view = Uint8Array.from(shown.sides[side].view);
    const down = [];
    if (entry.t === 'shot') {
      const guns = entry.by === me ? own().ships.filter((s) => !s.sunk).flatMap((s) => s.cells) : [];
      await Promise.all(entry.r.map(async (result, i) => {
        if (i) await wait(i * 0.13);
        if (!alive()) return;
        const from = guns.length ? guns[Math.floor(Math.random() * guns.length)] : null;
        await world.shell(entry.by === me ? own() : sea(), from, basin, result[0]);
        land(result);
      }));
    } else if (entry.t === 'sonar') {
      await world.sonar(basin, entry.c);
    } else if (entry.t === 'air') {
      await world.plane(basin, entry.c, () => entry.r.forEach((r, i) => wait(0.1 + i * 0.09).then(() => land(r))));
    } else if (entry.t === 'torpedo') {
      const lane = laneCells(cfg.size, entry.line, entry.i);
      const end = lane.indexOf(entry.r.at(-1)?.[0] ?? lane[0]);
      await world.torpedo(basin, lane.slice(0, end + 1), entry.line === 'r');
      entry.r.forEach(land);
    }
    if (!alive()) return;
    const stay = down.length ? 1.15 : entry.t === 'pass' ? 0.2 : entry.by === me ? 0.22 : 0.45;
    await wait(stay);
    if (!alive()) return;
    applyEntry(shown, entry);
    note = describe(entry);
    marks();
    if (entry.by === 0 && (mode === 'bot' || mode === 'campaign') && Array.isArray(entry.r) && entry.r.some(([, k]) => k !== MISS)) onScore(points());
  }

  const points = () => scoreOf(shown, 0, LEVELS.find((l) => l.id === level).factor);

  /** After everything has been shown: who acts next? */
  async function settle() {
    const mineRun = run;
    if (shown.over || online?.over) return finish();
    if (mode === 'duo' && shown.turn !== me) {
      const text = shown.log.length ? note : 'Los geht es.';
      await wait(shown.log.length ? 1.1 : 0.01);
      if (mineRun !== run || destroyed) return;
      return cover(shown.turn, text, () => battle(shown.turn));
    }
    if ((mode === 'bot' || mode === 'campaign') && shown.turn === 1) {
      await wait(shown.log.at(-1)?.by === 1 ? 0.3 : 0.5);
      if (mineRun !== run || destroyed) return;
      act(chooseAction(match, 1, level, prefs.memory));
    }
  }

  /* ---- End ---- */

  function revealFoe(ships) {
    if (!ships) return;
    const sunk = shown.sides[1 - me].sunk;
    ships.forEach((s, i) => {
      if (sunk.some((o) => o.i === i) || sea().ships.some((x) => !x.sunk && x.cells[0] === s.y * cfg.size + s.x)) return;
      sea().addShip(s, { y: -0.9 });
    });
    marks();
  }

  async function finish() {
    if (screen === 'over') return;
    const mineRun = run;
    screen = 'over';
    aim = [];
    paintAim();
    hud();
    const over = shown.over || online.over;
    const won = over.winner === me;
    if (mode === 'bot' || mode === 'campaign') {
      onScore(points());
      prefs.memory = learn(prefs.memory, match, 0, fleets[0]);
      if (mission !== null) prefs.stars[mission] = Math.max(prefs.stars[mission], starsFor(match, MISSIONS[mission].aim));
      store();
      revealFoe(fleets[1]);
    } else if (mode === 'duo') revealFoe(fleets[1 - me]);
    else if (online.checkReveal()) revealFoe(online.state.reveals[1 - me].ships);
    const tune = won || mode === 'duo' ? [523, 659, 784, 1047] : [330, 294, 247, 196];
    tune.forEach((f, i) => wait(0.2 + i * 0.16).then(() => sound.tone(f, 0.28, 'triangle', 0.09)));
    await wait(1.7);
    if (mineRun !== run || destroyed) return;
    resultPanel();
  }

  function resultPanel() {
    const over = shown.over || online.over;
    const won = over.winner === me;
    const s = shown.sides[me];
    const f = shown.sides[1 - me];
    const title = mode === 'duo' ? `${duoName(over.winner)} gewinnt` : won ? 'Gewonnen!' : 'Verloren';
    const why = {
      sunk: mode === 'duo' ? 'Die gegnerische Flotte ist versenkt.' : won ? 'Die gegnerische Flotte ist versenkt.' : 'Deine Flotte ist versenkt.',
      limit: 'Die Züge sind aufgebraucht, der Geleitzug ist entkommen.',
      left: won ? 'Dein Gegner ist nicht zurückgekommen.' : 'Die Partie wurde ohne dich beendet.',
      resign: won ? `${mode === 'online' ? esc(online.foeName()) : 'Der Gegner'} hat aufgegeben.` : 'Du hast aufgegeben.',
    }[over.reason];
    const quota = (x) => `${Math.round((100 * x.hits) / Math.max(1, x.shots))} %`;
    let extra = '';
    let go = 'Nochmal';
    let doIt = 'replay';
    if (mode === 'campaign') {
      const n = starsFor(match, MISSIONS[mission].aim);
      extra = `<div style="display:flex;justify-content:center;margin:2px 0 12px">${stars(n, true)}</div>`;
      if (won && mission < MISSIONS.length - 1) {
        go = `Weiter: ${MISSIONS[mission + 1].name}`;
        doIt = 'next';
      } else if (won) extra += '<p style="text-align:center;margin-bottom:10px;font-weight:700">Du hast die Kampagne geschafft.</p>';
    }
    if (mode === 'online') {
      const ok = online.checkReveal();
      const name = esc(online.foeName());
      extra = `<div class="sv-check${ok === false ? ' bad' : ''}">${icon(ok ? 'M4 12l6 6L20 6' : ok === null ? 'M12 7v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0' : 'M12 4v10M12 19v.5')}<span>${ok ? `Aufstellung von ${name} geprüft. Alle Meldungen waren richtig.` : ok === null ? `Warte auf die Aufstellung von ${name}` : `Die Aufstellung von ${name} passt nicht zu den Meldungen.`}</span></div>`;
      const { again } = online.state;
      go = again[me] ? `Warte auf ${name}` : again[1 - me] ? `${name} will Revanche` : 'Revanche';
      doIt = 'again';
    }
    const second = mode === 'online' ? (net.isHost ? '<button class="sv-btn" data-do="tomenu">Regeln ändern</button>' : '') : '<button class="sv-btn" data-do="tomenu">Zum Menü</button>';
    paperOpen = true;
    ui.hud.hidden = true;
    showPanel(`<div class="sv-head${won || mode === 'duo' ? '' : ' bad'}"><h2>${esc(title)}</h2><p>${why}</p></div><div class="sv-body">${extra}
      <div class="sv-stats"><div><b>${quota(s)}</b>${mode === 'duo' ? esc(duoName(me)) : 'deine Trefferquote'}</div><div><b>${quota(f)}</b>${mode === 'duo' ? esc(duoName(1 - me)) : 'Quote des Gegners'}</div>
      <div><b>${s.shots}</b>${s.shots === 1 ? 'Schuss' : 'Schüsse'}</div><div><b>${s.best}</b>Treffer in Folge</div></div></div>
      <div class="sv-foot"><button class="sv-go" data-do="${doIt}" ${doIt === 'again' && online.state.again[me] ? 'disabled' : ''}>${go}</button>${second}</div>`, 'fit');
    arrange();
  }

  /* ---- Input ---- */

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab; sound.click(); return showMenu(); }
    if (d.level) { prefs.level = d.level; store(); sound.click(); return showMenu(); }
    if (d.mission) { prefs.mission = Number(d.mission); store(); sound.click(); return showMenu(); }
    if (d.fleet) return setRule({ fleet: d.fleet, touch: FLEETS[d.fleet].touch });
    if (d.time !== undefined) return setRule({ time: Number(d.time) });
    if (d.rule) return setRule({ [d.rule]: !prefs.rules[d.rule], ...(d.rule === 'salvo' && prefs.rules.salvo ? { again: true } : {}) });
    if (d.tool) {
      sound.click();
      if (tool === d.tool && tool === 'torpedo' && line === 'r') line = 'c';
      else if (tool === d.tool) { tool = null; line = 'r'; } else {
        tool = d.tool;
        line = 'r';
        note = TOOLS[tool].hint;
      }
      aim = [];
      paintAim();
      return hud();
    }
    const todo = {
      rules() { rulesOpen = !rulesOpen; showMenu(); },
      standard() { setRule({ ...DEFAULT_RULES }); },
      start() {
        if (net) return online.newGame(prefs.rules);
        newLocalGame();
      },
      random() { fleets[me] = randomFleet(cfg, me); sound.dice(); checkFleet(); },
      back() { if (online) return net.isHost ? leaveToMenu() : toast('Der Host legt die Regeln fest.'); leaveToMenu(); },
      ready,
      fire,
      claim() { online.finish('left'); },
      menu: askMenu,
      resume() { ui.panel.hidden = true; ui.hud.hidden = false; },
      resign() { online.finish('resign'); },
      tomenu: leaveToMenu,
      replay() { newLocalGame(); },
      next() { prefs.mission = mission + 1; store(); newLocalGame(); },
      again() { online.again(); },
    }[d.do];
    if (todo) {
      if (!['fire', 'ready', 'random'].includes(d.do)) sound.click();
      todo();
    }
  }

  function setRule(change) {
    prefs.rules = cleanRules({ ...prefs.rules, ...change });
    store();
    sound.click();
    showMenu();
  }

  function leaveToMenu() {
    run += 1;
    if (!net) tab = mode;
    rulesOpen = false;
    showMenu();
  }

  function askMenu() {
    if (screen !== 'battle') return;
    const row = online
      ? '<button class="sv-go" data-do="resume">Weiterspielen</button><button class="sv-btn" data-do="resign">Aufgeben</button>'
      : '<button class="sv-go" data-do="resume">Weiterspielen</button><button class="sv-btn" data-do="replay">Neu aufstellen</button><button class="sv-btn" data-do="tomenu">Partie beenden</button>';
    showPanel(`<div class="sv-head"><h2>Menü</h2></div><div class="sv-body"><p><b>${mission === null || mode !== 'campaign' ? rulesText(online ? online.state.rules : prefs.rules) : MISSIONS[mission].name}</b></p>
      <p style="margin-top:8px">Weißer Ring: Wasser. Rotes Kreuz: Treffer. Schraffur: versenkt. Punkt: hier kann nichts liegen.</p></div><div class="sv-foot">${row}</div>`, 'fit');
  }

  function shipAt(p, slack) {
    let best = -1;
    let near = slack;
    fleets[me].forEach((s, i) => {
      const dx = Math.max(s.x - p.x, 0, p.x - (s.x + (s.d ? 1 : s.len)));
      const dy = Math.max(s.y - p.y, 0, p.y - (s.y + (s.d ? s.len : 1)));
      const d = Math.hypot(dx, dy);
      if (d < near) { near = d; best = i; }
    });
    return best;
  }

  let press = null;
  function onDown(e) {
    if (paused || destroyed || e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;
    container.focus?.({ preventScroll: true });
    if (screen === 'place') {
      const p = world.cellAt(own(), e);
      const i = p ? shipAt(p, e.pointerType === 'mouse' ? 0.15 : 0.7) : -1;
      if (i < 0) return;
      e.preventDefault();
      const s = fleets[me][i];
      const grip = Math.max(0, Math.min(s.len - 1, Math.floor(s.d ? p.y - s.y : p.x - s.x)));
      drag = { i, grip, id: e.pointerId, dx: p.x - s.x, dy: p.y - s.y, x: e.clientX, y: e.clientY, moved: false, touch: e.pointerType !== 'mouse' };
      chosen = i;
      stage.canvas.setPointerCapture?.(e.pointerId);
    } else if (screen === 'battle' && ui.panel.hidden && ui.cover.hidden) {
      const p = world.cellAt(sea(), e);
      if (p?.c == null) return;
      e.preventDefault();
      press = { id: e.pointerId, touch: e.pointerType !== 'mouse', again: aim.length === 1 && aim[0] === p.c && !cfg.salvo };
      stage.canvas.setPointerCapture?.(e.pointerId);
      if (press.touch) sea().hover(p.c);
    }
  }

  function onMove(e) {
    if (paused) return;
    if (drag && e.pointerId === drag.id) {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      if (!drag.moved) sound.card();
      drag.moved = true;
      const p = world.cellAt(own(), e);
      if (!p) return;
      const old = fleets[me][drag.i];
      // Under a finger the ship runs a little ahead so that it stays visible.
      const next = clampShip({ ...old, x: Math.round(p.x - drag.dx), y: Math.round(p.y - drag.dy - (drag.touch ? 0.8 : 0)) });
      if (next.x !== old.x || next.y !== old.y || !drag.shown) {
        drag.shown = true;
        fleets[me][drag.i] = next;
        sound.tone(420, 0.02, 'triangle', 0.03);
        checkFleet();
      }
      return;
    }
    if (screen !== 'battle' || !sea()) return;
    const p = world.cellAt(sea(), e);
    if (press || (e.pointerType === 'mouse' && shown?.turn === me && ui.panel.hidden)) sea().hover(p?.c ?? null);
    if (e.pointerType === 'mouse') {
      stage.canvas.style.cursor = p?.c != null && shown?.turn === me ? 'crosshair' : 'default';
      if (tool && p?.c != null && myTurn() && aim[0] !== p.c) {
        aim = [p.c];
        paintAim();
      }
    }
  }

  function onUp(e) {
    if (drag && e.pointerId === drag.id) {
      const d = drag;
      drag = null;
      if (e.type === 'pointercancel') return checkFleet();
      if (!d.moved) return rotateShip(d.i, d.grip);
      sound.place();
      checkFleet();
      const s = fleets[me][d.i];
      if (!placementError(cfg, me, fleets[me], d.i)) own().ripple(shipCells(cfg.size, s)[s.len >> 1], 1.1);
      return;
    }
    if (!press || e.pointerId !== press.id) return;
    const was = press;
    press = null;
    const p = world.cellAt(sea(), e);
    if (was.touch) sea().hover(null);
    if (e.type === 'pointercancel' || p?.c == null || !shown || shown.over) return;
    if (was.again && aim[0] === p.c && was.touch) return fire();
    pick(p.c, !was.touch);
  }

  function onKey(e) {
    if (paused || destroyed || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const enter = e.key === 'Enter' || e.key === ' ';
    if (enter && e.target.closest?.('button')) return;
    if (screen === 'place' && !ui.panel.hidden && fleets[me]) {
      if (move) {
        const s = fleets[me][chosen];
        fleets[me][chosen] = clampShip({ ...s, x: s.x + move[0], y: s.y + move[1] });
        checkFleet();
      } else if (e.key === 'r' || e.key === 'R') rotateShip(chosen, 0);
      else if (e.key === 'n' || e.key === 'N') {
        chosen = (chosen + 1) % fleets[me].length;
        own().ripple(own().ships[chosen].cells[0], 1);
      } else return;
      e.preventDefault();
    } else if (screen === 'battle' && ui.panel.hidden && ui.cover.hidden) {
      if (move) {
        const c = cursor ?? Math.floor((cfg.size * cfg.size + cfg.size) / 2) - 1;
        const x = Math.max(0, Math.min(cfg.size - 1, (c % cfg.size) + (cursor === null ? 0 : move[0])));
        const y = Math.max(0, Math.min(cfg.size - 1, Math.floor(c / cfg.size) + (cursor === null ? 0 : move[1])));
        cursor = y * cfg.size + x;
        sea().hover(cursor);
      } else if (enter && cursor !== null) {
        if (cfg.salvo && !tool && aim.length === shotsPerTurn(shown, me)) fire();
        else pick(cursor, true);
      } else return;
      e.preventDefault();
    }
  }

  function onInput(e) {
    if (e.target.dataset.name === undefined) return;
    prefs.names[e.target.dataset.name] = e.target.value.slice(0, 14);
    store();
  }

  /* ---- Clock ---- */
  const ticker = setInterval(() => {
    if (paused || destroyed || screen !== 'battle' || !shown) return;
    const bar = ui.status.querySelector('em');
    bar.hidden = !cfg.time || shown.over;
    if (online && (online.awayFor > 0) !== ui.status.classList.contains('away')) {
      ui.status.classList.toggle('away');
      hud();
    } else if (online?.awayFor > 20000 && ui.fire.dataset.do !== 'claim') fireButton();
    if (!cfg.time || busy || online?.pending || !ui.cover.hidden || online?.awayFor > 0) return;
    turnLeft = Math.max(0, turnLeft - 0.2);
    bar.style.transform = `scaleX(${turnLeft / cfg.time})`;
    if (turnLeft < 5 && turnLeft > 0 && shown.turn === me && Math.ceil(turnLeft) !== Math.ceil(turnLeft + 0.2)) sound.tone(880, 0.05, 'triangle', 0.05);
    if (turnLeft === 0 && myTurn()) {
      aim = [];
      tool = null;
      act({ by: me, t: 'pass' });
    }
  }, 200);

  /* ---- Online ---- */
  if (net) {
    mode = 'online';
    online = createOnline({
      net,
      onGame() {
        if (destroyed) return;
        run += 1;
        const { state } = online;
        me = online.me;
        if (!state.g) return showMenu();
        cfg = online.cfg;
        match = shown = null;
        fleets = [null, null];
        if (!state.ships) return place(state.draft && state.draft.length === cfg.sides[me].fleet.length ? state.draft : null);
        fleets[me] = state.ships;
        if (online.match) startOnline();
        else {
          place(state.ships);
          waitForFoe();
        }
      },
      onEntry(entry) {
        if (!destroyed && screen === 'battle') enqueue(entry);
      },
      onUpdate(what) {
        if (destroyed) return;
        if (what === 'begin') return startOnline();
        if (what === 'lost') return toast('Dein Gegner hat neu geladen. Bitte noch einmal aufstellen.', 3500);
        if (what === 'end' && screen === 'battle' && !busy) {
          ui.panel.hidden = true;
          return finish();
        }
        if (what === 'reveal' && screen === 'over' && online.checkReveal()) revealFoe(online.state.reveals[1 - me].ships);
        if (screen === 'over' && paperOpen) return resultPanel();
        if (screen === 'wait' || (screen === 'place' && online.state.hashes[me])) return waitForFoe();
        if (screen === 'place' && what === 'ready') toast(`${online.foeName()} ist bereit.`);
        if (screen === 'menu') return showMenu();
        if (screen === 'battle') hud();
      },
    });
  }

  function startOnline() {
    fleets[me] = online.state.ships;
    match = online.match;
    battle(me);
  }

  function waitForFoe() {
    screen = 'wait';
    drag = null;
    const name = esc(online.foeName());
    showPanel(`<div class="sv-head"><h2>Flotte steht</h2></div><div class="sv-body"><p><b>${online.awayFor > 0 ? `${name} ist gerade nicht verbunden` : `${name} stellt noch auf`}</b></p><p>Deine Aufstellung bleibt auf deinem Gerät. ${name} bekommt nur eine Prüfsumme, damit am Ende jeder sieht, dass nichts verschoben wurde.</p></div>`, 'sv-place');
    arrange();
  }

  /* ---- Start ---- */
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  stage.canvas.addEventListener('pointerdown', onDown);
  stage.canvas.addEventListener('pointermove', onMove);
  stage.canvas.addEventListener('pointerup', onUp);
  stage.canvas.addEventListener('pointercancel', onUp);
  const onLeave = () => { if (!press) sea()?.hover(null); };
  stage.canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('keydown', onKey);
  showMenu();
  stage.onResize(() => { if (world.basins[0]) arrange(false); });

  return {
    /** For automated tests only: public state and the page position of a cell. */
    probe(c = 0, mine = false) {
      const basin = mine ? own() : sea();
      const p = basin.group.localToWorld(basin.local(c, 0)).project(stage.camera);
      const r = stage.canvas.getBoundingClientRect();
      return {
        x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height, screen, me, ready: myTurn(), turn: shown?.turn, n: shown?.log.length ?? 0,
        targets: shown && !shown.over ? targets(shown, me) : [], shots: shown ? shotsPerTurn(shown, me) : 0, size: cfg.size, mine: fleets[me], panel: !ui.panel.hidden, cover: !ui.cover.hidden, calls: stage.renderer.info.render.calls, tris: stage.renderer.info.render.triangles,
      };
    },
    match: () => shown,
    restart() {
      if (online) return void (online.over && online.again());
      if (screen === 'menu') return;
      newLocalGame();
    },
    setPaused(value) {
      if (online) return; // the other player goes on
      paused = Boolean(value);
      stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      run += 1;
      clearInterval(ticker);
      clearTimeout(toastTimer);
      window.removeEventListener('keydown', onKey);
      online?.destroy();
      world.destroy();
      root.remove();
    },
  };
}
