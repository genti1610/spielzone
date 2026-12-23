// Cyber Duel: table hockey. Screens, input, sound, progress and the online match.
// Rules and computer players: cyber-duel/rules.js, picture: view.js, the guest's smooth view: guest.js.
import { DIFFS, DT, HX, HY, MR, RIVALS, TABLES, createBot, createMatch, skill } from './cyber-duel/rules.js';
import { createGuest, snapshot } from './cyber-duel/guest.js';
import { createView } from './cyber-duel/view.js';
import { CSS, pawn, svg } from './cyber-duel/style.js';

const KEY = 'spielzone_duel_v1';
const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ME = { n: 'Du', col: '#ffab1f', band: '#fff3e0' };
const BLUE = { n: 'Spieler 2', col: '#1f56c4', band: '#ffb321' };
const MULT = { leicht: 1, normal: 1.5, schwer: 2 };
const LIVES = 5;
const GRACE = 8; // seconds the computer covers a dropped guest before a spectator may take over
const ONLINE_TABLES = [0, 1, 3, 2, 5, 4, 6, 7];

function readSave() {
  const empty = { diff: 'normal', mode: 'turnier', open: {}, stars: {}, best: {}, hits: 0 };
  try {
    const data = { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    if (!DIFFS[data.diff]) data.diff = 'normal';
    return data;
  } catch {
    return empty;
  }
}

export function mountCyberDuel(container, { onScore, sound, net }) {
  const online = Boolean(net);
  const hosting = online && net.isHost;
  const remote = online && !net.isHost;
  const save = readSave();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
  const touch = matchMedia('(pointer: coarse)').matches;

  const root = document.createElement('div');
  root.className = 'cd';
  root.innerHTML = `<style>${CSS}</style><div class="cd-stage"></div>
    <div class="cd-hud" hidden><div class="cd-board"></div><div class="cd-hint off"></div><div class="cd-ban" aria-live="polite"></div><button class="cd-quit" hidden>Menü</button><div class="cd-lives" hidden></div></div>
    <div class="cd-ui"></div>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const hud = $('.cd-hud');
  const ui = $('.cd-ui');
  const board = $('.cd-board');
  const hint = $('.cd-hint');
  const ban = $('.cd-ban');
  const quit = $('.cd-quit');
  const livesEl = $('.cd-lives');

  let view = null;
  let s = null; // the running match (host, offline) or the guest's view of it
  let bots = [];
  let screen = 'start';
  let mode = save.mode;
  let rival = 0;
  let run = null; // endless: { goals, lives, score }
  let looks = [ME, RIVALS[0]];
  let points = 0;
  let conceded = 0;
  let maxRally = 0;
  let acc = 0;
  let last = 0;
  let endT = 0;
  let paused = false;
  let destroyed = false;
  let armedAt = 0;
  let quitArm = 0;
  let hintT = 0;
  let shown = {};
  let keys = {};
  const pointers = new Map();
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); };

  // online
  let guestId = null;
  let guestReady = false;
  let awaySince = 0;
  let autoStart = true;
  let round = 0;
  let sendDue = 0;
  let sentPhase = '';
  let evLog = [];
  let evSeq = 0;
  let evSeen = -1;
  let lastSnapAt = 0;
  let ownHitAt = 0;
  let smashes = 0;
  let guestSmashes = null;
  let sentIn = '';
  let ticker = null;
  let heartbeat = 0;
  const offs = [];
  const bootId = Math.random().toString(36).slice(2);
  const guest = remote ? createGuest() : null;

  const playerById = (id) => net?.players().find((p) => p.id === id) || null;
  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const mySide = () => (!online || hosting ? 0 : guestId === net.selfId ? 1 : null);
  const guestDrives = () => hosting && guestReady && Boolean(playerById(guestId)?.connected);
  const two = () => !online && mode === 'duell';

  /* ---- Layout ---- */

  function layout() {
    if (!view || destroyed) return;
    const w = root.clientWidth;
    const h = root.clientHeight;
    const up = h > w * 1.05;
    const low = h < 480;
    root.classList.toggle('up', up);
    root.classList.toggle('low', low);
    const turned = remote && mySide() === 1;
    if (screen === 'play') {
      if (up) view.setMode({ yaw: turned ? Math.PI / 2 : -Math.PI / 2, pitch: two() ? 1.5 : 1.08, inset: { l: 4, r: 4, t: 66, b: 60 } });
      else view.setMode({ yaw: turned ? Math.PI : 0, pitch: two() ? 1.2 : 0.98, inset: { l: 8, r: 8, t: low ? 50 : 62, b: low ? 6 : 44 } });
      return;
    }
    const card = ui.querySelector('.cd-card');
    if (up) view.setMode({ yaw: -0.8, pitch: 0.55, zoom: 1.2, inset: { l: 10, r: 10, t: screen === 'start' ? h * 0.17 : 20, b: Math.min(h * 0.66, (card?.offsetHeight || 320) + 30) } });
    else view.setMode({ yaw: -0.5, pitch: 0.46, zoom: 1.3, inset: { l: 16, r: Math.min(w * 0.6, (card?.offsetWidth || 386) + 40), t: screen === 'start' ? h * 0.2 : 20, b: 20 } });
  }

  /* ---- Course of the game ---- */

  function dress(i, who) {
    looks[i] = who;
    view.dress(i, who.col, who.band, who.look);
  }
  function names() {
    if (online) { const name = (id, alt) => playerById(id)?.name || alt; looks = [{ ...ME, n: mySide() === 0 ? 'Du' : name(hostId(), 'Host') }, { ...BLUE, n: mySide() === 1 ? 'Du' : guestId ? name(guestId, 'Gast') : 'Computer' }]; }
  }
  function useMatch(next) {
    s = next;
    view.setTable(s.table);
    view.calm();
    acc = 0;
    endT = 0;
    shown = {};
  }
  const lead = { speed: 11, react: 0.18, err: 0.35, hit: 13, bank: 0.3, rush: 0.5, spin: 0.4, calm: 0.2 };

  function demo() {
    const i = Math.min(7, Math.floor(Math.random() * Math.max(2, save.open[save.diff] || 1)));
    dress(0, ME);
    dress(1, online ? BLUE : RIVALS[i]);
    useMatch(createMatch({ table: i, goals: 99, sizes: [1, RIVALS[i].size || 1] }));
    s.demo = true;
    bots = [createBot(s, 0, lead), createBot(s, 1, RIVALS[i])];
  }

  function begin() {
    enter('play');
    points = 0;
    conceded = 0;
    maxRally = 0;
    run = null;
    if (hosting) {
      dress(0, ME);
      dress(1, BLUE);
      useMatch(createMatch({ table: ONLINE_TABLES[round % ONLINE_TABLES.length], goals: 7 }));
      s.serve = 2.4;
      round += 1;
      autoStart = false;
      // the computer plays until a guest is there
      bots = [null, createBot(s, 1, RIVALS[3])];
      s.m[1].cap = 34;
      names();
      sendDue = 0;
      banner(s.T.n);
    } else if (two()) {
      dress(0, { ...ME, n: 'Spieler 1' });
      dress(1, BLUE);
      useMatch(createMatch({ table: Math.floor(Math.random() * 8), goals: 7 }));
      bots = [];
      banner(s.T.n, 'Wer zuerst 7 Tore hat');
      if (!touch) say('Links W A S D und Leertaste, rechts Pfeile und Enter', 7);
      else say('Jeder zieht in seiner Hälfte. Tippen schlägt hart', 5);
    } else if (mode === 'endlos') {
      run = { goals: 0, lives: LIVES };
      endlessMatch();
      banner('Dauerduell', 'Fünf Gegentore sind erlaubt');
    } else {
      const r = RIVALS[rival];
      dress(0, ME);
      dress(1, r);
      useMatch(createMatch({ table: rival, goals: 5, sizes: [1, r.size || 1] }));
      bots = [null, createBot(s, 1, skill(r, DIFFS[save.diff].k))];
      banner(r.n, s.T.n);
    }
    if (!two() && save.hits < 12) say(touch ? 'Ziehen bewegt, Tippen schlägt hart zu' : 'Maus bewegt, Klick schlägt hart zu', 6);
    layout();
    if (!online) onScore(0);
  }

  function endlessMatch() {
    const n = Math.floor(run.goals / 4);
    const r = RIVALS[n % 8];
    dress(0, ME);
    dress(1, r);
    useMatch(createMatch({ table: n % 8, goals: 999, sizes: [1, r.size || 1] }));
    bots = [null, createBot(s, 1, skill(r, DIFFS[save.diff].k * (0.85 + run.goals * 0.018)))];
  }

  function addScore(n) {
    if (online || two() || s.demo) return;
    points += Math.round(n * MULT[save.diff]);
    onScore(points);
  }

  /* ---- Sound ---- */
  const lastSound = {};
  function play(id, fn, gap = 0.04) {
    const now = performance.now() / 1000;
    if (now - (lastSound[id] || 0) < gap) return;
    lastSound[id] = now;
    fn();
  }
  function hear(e) {
    const t = sound;
    if (e.k === 'hit') play('hit', () => { const f = clamp(e.v / 25, 0.1, 1); t.tone(320 + f * 420, 0.06, 'triangle', 0.05 + f * 0.08, 200 + f * 160); t.noise(0.035, 0.04 + f * 0.08, 1800 + f * 1800); if (e.hard) { t.tone(140, 0.2, 'sawtooth', 0.09, 55); t.noise(0.12, 0.12, 900); if (navigator.vibrate && e.side === mySide()) navigator.vibrate(20); } });
    else if (e.k === 'rail') play('rail', () => t.tone(210 + e.v * 6, 0.05, 'triangle', clamp(e.v / 200, 0.02, 0.09), 150));
    else if (e.k === 'bump') play('bump', () => { t.tone(620, 0.09, 'square', 0.045, 990); });
    else if (e.k === 'take') t.powerup();
    else if (e.k === 'swing') play('swing', () => t.noise(0.07, 0.04, 700));
    else if (e.k === 'serve') play('serve', () => t.tone(440, 0.12, 'triangle', 0.08, 660));
    else if (e.k === 'wind') t.noise(0.3, 0.07, 900);
    else if (e.k === 'golden') [523, 659, 784].forEach((f, i) => later(() => t.tone(f, 0.16, 'triangle', 0.08), i * 90));
    else if (e.k === 'goal') { const good = mySide() === null || two() || e.side === mySide(); (good ? [523, 659, 784, 1047] : [330, 262, 196]).forEach((f, i) => later(() => t.tone(f, good ? 0.16 : 0.24, 'triangle', 0.09), i * 85)); t.noise(0.2, 0.09, 1200); }
    else if (e.k === 'over') { const good = mySide() === null || two() || e.side === mySide(); later(() => (good ? [392, 523, 659, 784, 1047] : [294, 262, 220, 147]).forEach((f, i) => later(() => t.tone(f, 0.28, 'triangle', 0.1), i * 130)), 350); }
  }

  function onEvent(e) {
    view.event(e);
    if (s.demo) return;
    if (hosting) { evLog.push({ n: ++evSeq, at: s.t, e: Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v])) }); if (evLog.length > 16) evLog.shift(); }
    hear(e);
    react(e);
    if (remote) return;
    if (e.k === 'hit' && e.side === 0) { save.hits += 1; addScore(e.hard ? 8 : 3); maxRally = Math.max(maxRally, s.rally); }
    else if (e.k === 'goal') {
      if (e.side === 0) addScore(100); else conceded += 1;
      if (run) {
        if (e.side === 0) { run.goals += 1; if (run.goals % 4 === 0) later(() => { if (screen === 'play' && run?.lives > 0) { endlessMatch(); banner(RIVALS[Math.floor(run.goals / 4) % 8].n, s.T.n); } }, 1300); } else {
          run.lives -= 1;
          if (run.lives <= 0) { s.state = 'over'; s.winner = 1; s.pucks = []; }
        }
      }
    }
  }
  /** Banners for everybody, also on the guest's screen. */
  function react(e) {
    if (e.k === 'goal') banner('Tor!', `${s.m[0].score} zu ${s.m[1].score}`);
    else if (e.k === 'golden') banner(e.even ? 'Goldenes Tor' : 'Matchball', e.even ? 'Das nächste Tor entscheidet' : 'Ein Tor fehlt noch');
    else if (e.k === 'take') banner({ gross: 'Großer Schläger', puck: 'Zweiter Puck', turbo: 'Turbo' }[e.kind]);
    else if (e.k === 'wind') say('Zu lange gehalten: Der Puck wechselt die Seite', 2);
  }

  /* ---- Loop ---- */

  function advance() {
    const now = performance.now();
    const dt = Math.min(hosting ? 0.25 : 0.05, Math.max(0, (now - (last || now)) / 1000));
    last = now;
    if (paused || destroyed) return dt;
    steerKeys(dt);
    if (remote) { guestFrame(dt, now / 1000); return dt; }
    acc += dt;
    while (acc >= DT) {
      acc -= DT;
      if (bots[0]) bots[0]();
      if (bots[1] && !guestDrives()) bots[1]();
      s.step();
      if (s.ev.length) { const list = s.ev; s.ev = []; for (const e of list) onEvent(e); }
    }
    if (s.state === 'over' && screen === 'play') { endT += dt; if (endT > 1.9) finish(); }
    if (hosting) hostTick(dt);
    return dt;
  }
  function frame(dt) {
    if (destroyed) return false;
    advance();
    if (s) view.draw(s, dt);
    drawHud(dt);
    return true;
  }

  /* ---- HUD ---- */
  const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
  function drawHud(dt) {
    if (hintT > 0 && (hintT -= dt) <= 0) hint.classList.add('off');
    if (quitArm > 0 && (quitArm -= dt) <= 0) quit.textContent = 'Menü';
    if (screen !== 'play' || !s) return;
    if (online) names();
    const flip = remote && mySide() === 1;
    const order = flip ? [1, 0] : [0, 1];
    set('names', order.map((i) => looks[i].n).join('|') + looks[1].col, () => {
      board.innerHTML = order.map((i) => `<div class="cd-side">${pawn(looks[i].col, looks[i].band)}<span></span></div><div class="cd-num" data-i="${i}">0</div>`).reduce((a, h, k) => (k ? `${a}<div class="cd-sep"></div>${h.replace(/(<div class="cd-side">.*<\/div>)(<div class="cd-num.*)/, '$2$1')}` : h), '');
      board.querySelectorAll('.cd-side span').forEach((el, k) => { el.textContent = looks[order[k]].n; });
      shown.a = shown.b = undefined;
    });
    [0, 1].forEach((i) => set(i ? 'b' : 'a', run && !i ? run.goals : s.m[i].score, (v) => {
      const el = board.querySelector(`[data-i="${i}"]`);
      el.textContent = v;
      el.classList.remove('pop');
      void el.offsetWidth;
      if (v) el.classList.add('pop');
    }));
    if (run) set('l', run.lives, (v) => { livesEl.innerHTML = Array.from({ length: LIVES }, (_, i) => `<i class="${i < v ? '' : 'no'}"></i>`).join(''); livesEl.setAttribute('aria-label', `Noch ${v} Gegentore erlaubt`); });
  }
  function say(text, seconds) { hint.textContent = text; hint.classList.remove('off'); hintT = seconds; }
  function banner(text, sub = '') {
    if (s?.demo) return;
    ban.textContent = text;
    if (sub) { const d = document.createElement('small'); d.textContent = sub; ban.appendChild(d); }
    ban.classList.remove('go');
    void ban.offsetWidth;
    ban.classList.add('go');
  }

  /* ---- Screens ---- */
  const starRow = (n) => `<div class="cd-stars" role="img" aria-label="${n} von 3 Sternen">${[0, 1, 2].map((i) => svg('stern', i < n ? 'on' : '')).join('')}</div>`;
  const mine = () => (save.stars[save.diff] ||= {});
  const open = () => Math.min(8, save.open[save.diff] || 1);

  function enter(name) {
    screen = name;
    ui.innerHTML = '';
    hud.hidden = name !== 'play';
    hint.classList.add('off');
    ban.classList.remove('go');
    quit.hidden = online;
    quit.textContent = 'Menü';
    quitArm = 0;
    livesEl.hidden = mode !== 'endlos' || online;
    root.classList.toggle('run', !livesEl.hidden);
    release();
    armedAt = performance.now() + (name === 'end' ? 450 : 0);
  }
  function show(html) { ui.innerHTML = html; layout(); }

  const TITLE = '<div class="cd-title" role="heading" aria-level="1" aria-label="Cyber Duel"><span>Cyber</span><span>Duel</span></div>';
  function showStart() {
    enter('start');
    run = null;
    if (online) { showLobby(); return; }
    if (!s?.demo) demo();
    rival = open() - 1;
    const sum = Object.values(mine()).reduce((a, b) => a + b, 0);
    const best = save.best[save.diff] || 0;
    const r = RIVALS[rival];
    const about = mode === 'turnier' ? `<div class="cd-next">${pawn(r.col, r.band)}<div><b></b><small>${r.t}. Tisch: ${TABLES[rival].n}</small></div></div>`
      : `<p class="cd-note">${mode === 'endlos' ? `Alle vier Tore kommt ein stärkerer Gegner an einen neuen Tisch.${best ? ` Rekord: ${fmt(best)}` : ''}` : touch ? 'Legt das Gerät zwischen euch. Jeder zieht in seiner Hälfte.' : 'Links W A S D und Leertaste, rechts Pfeile und Enter.'}</p>`;
    show(`<div class="cd-screen">${TITLE}<div class="cd-card">
      <div class="cd-three" role="group" aria-label="Spielart">
        <button class="cd-mode" data-mode="turnier" aria-pressed="${mode === 'turnier'}"><b>Turnier</b><small>8 Gegner, ${sum} von 24 Sternen</small></button>
        <button class="cd-mode" data-mode="endlos" aria-pressed="${mode === 'endlos'}"><b>Endlos</b><small>5 Gegentore erlaubt</small></button>
        <button class="cd-mode" data-mode="duell" aria-pressed="${mode === 'duell'}"><b>Zu zweit</b><small>An einem Gerät</small></button>
      </div>
      ${mode === 'duell' ? '' : `<div class="cd-seg" role="group" aria-label="Schwierigkeit">${Object.entries(DIFFS).map(([id, d]) => `<button data-diff="${id}" aria-pressed="${save.diff === id}">${d.name}</button>`).join('')}</div>`}
      ${about}
      <button class="cd-main" data-go="start">${mode === 'turnier' ? 'Anstoß' : mode === 'endlos' ? 'Dauerduell starten' : 'Duell starten'}</button>
      ${mode === 'turnier' ? '<div class="cd-row"><button class="cd-quiet" data-go="map">Alle Gegner</button></div>' : ''}
    </div></div>`);
    const b = ui.querySelector('.cd-next b');
    if (b) b.textContent = `${rival + 1}. ${r.n}`;
  }

  function showMap() {
    enter('map');
    show(`<div class="cd-screen"><div class="cd-card cd-map"><header><button class="cd-quiet cd-back" data-go="menu" aria-label="Zurück">${svg('zurueck')}</button><h2>Turnier</h2><b>${DIFFS[save.diff].name}</b></header>
      <div class="cd-list">${RIVALS.map((r, i) => `<button class="cd-riv" data-rival="${i}" ${i < open() ? '' : 'disabled'}>${pawn(r.col, r.band)}<span><b>${i + 1}. ${r.n}</b><small>${i < open() ? `${r.t}. ${TABLES[i].n}` : 'Noch nicht herausgefordert'}</small></span>${i < open() ? starRow(mine()[i] || 0) : svg('schloss')}</button>`).join('')}</div></div></div>`);
  }

  function finish() {
    if (online) { enter('end'); showLobby(); return; }
    enter('end');
    const won = s.winner === 0;
    const total = `${s.m[0].score} : ${s.m[1].score}`;
    if (two()) {
      show(`<div class="cd-screen"><div class="cd-card cd-end"><h2>${won ? 'Spieler 1 gewinnt' : 'Spieler 2 gewinnt'}</h2><div class="cd-num cd-total">${total}</div><button class="cd-main" data-go="again">Revanche</button><div class="cd-row"><button class="cd-quiet" data-go="menu">Menü</button></div></div></div>`);
      return;
    }
    if (run) {
      const old = save.best[save.diff] || 0;
      save.best[save.diff] = Math.max(old, points);
      persist();
      show(`<div class="cd-screen"><div class="cd-card cd-end"><h2>${points > old && old ? 'Neuer Rekord!' : 'Ausgespielt'}</h2><div class="cd-num cd-total">${fmt(points)}</div>
        <div class="cd-facts"><span>Deine Tore</span><b>${run.goals}</b><span>Besiegte Gegner</span><b>${Math.floor(run.goals / 4)}</b><span>Rekord</span><b>${fmt(Math.max(old, points))}</b></div>
        <button class="cd-main" data-go="again">Noch einmal</button><div class="cd-row"><button class="cd-quiet" data-go="menu">Menü</button></div></div></div>`);
      return;
    }
    const n = won ? (conceded <= 1 ? 3 : conceded <= 3 ? 2 : 1) : 0;
    if (won) {
      addScore(200 + 100 * n);
      mine()[rival] = Math.max(mine()[rival] || 0, n);
      save.open[save.diff] = Math.max(open(), Math.min(8, rival + 2));
    }
    persist();
    const next = won && rival < 7;
    show(`<div class="cd-screen"><div class="cd-card cd-end"><h2>${won ? (rival === 7 ? 'Turniersieg!' : 'Gewonnen!') : `${RIVALS[rival].n} war besser`}</h2>${won ? starRow(n) : ''}<div class="cd-num cd-total">${total}</div>
      <div class="cd-facts"><span>Gegentore (höchstens 1 gibt drei Sterne)</span><b>${conceded}</b><span>Längster Ballwechsel</span><b>${maxRally}</b><span>Punkte</span><b>${fmt(points)}</b></div>
      <button class="cd-main" data-go="${next ? 'next' : 'again'}">${next ? 'Nächster Gegner' : 'Revanche'}</button>
      <div class="cd-row">${next ? '<button class="cd-quiet" data-go="again">Revanche</button>' : ''}<button class="cd-quiet" data-go="map">Gegner</button><button class="cd-quiet" data-go="menu">Menü</button></div></div></div>`);
  }

  function go(where) {
    if (where === 'start' || where === 'again') begin();
    else if (where === 'next') { rival += 1; begin(); }
    else if (where === 'map') showMap();
    else { s = null; showStart(); }
  }

  /* ---- Online: the host simulates, the guest steers the right pawn, everyone else watches ---- */

  let lobbyKey = '';
  function showLobby() {
    const over = s && s.state === 'over';
    const opp = playerById(guestId);
    let title = 'Tischhockey-Duell';
    let text;
    let button = '';
    if (over) {
      const side = mySide();
      title = side === null ? `${looks[s.winner].n} gewinnt` : s.winner === side ? 'Gewonnen!' : 'Verloren';
      text = `<div class="cd-num cd-total">${side === 1 ? `${s.m[1].score} : ${s.m[0].score}` : `${s.m[0].score} : ${s.m[1].score}`}</div>${hosting ? '' : '<p>Der Host startet die Revanche.</p>'}`;
      if (hosting) button = '<button class="cd-main" data-go="again">Revanche</button>';
    } else if (hosting) {
      text = `<p data-text></p>`;
      button = `<button class="cd-main" data-go="start">${opp?.connected ? 'Match starten' : 'Gegen den Computer starten'}</button>`;
    } else text = '<p data-text></p>';
    const line = hosting ? (opp?.connected ? `${opp.name} ist bereit.` : 'Noch kein Gegner verbunden.') : guest.ready ? (mySide() === 1 ? 'Du bist dran, sobald der Host startet.' : 'Du schaust zu.') : 'Warte auf den Host.';
    lobbyKey = lobbyId();
    show(`<div class="cd-screen">${over ? '' : TITLE}<div class="cd-card cd-end"><h2></h2>${text}${button}</div></div>`);
    ui.querySelector('h2').textContent = title;
    const p = ui.querySelector('[data-text]');
    if (p) p.textContent = line;
  }
  const lobbyId = () => `${s?.state}|${guestId}|${playerById(guestId)?.connected}|${guest?.ready}|${s?.winner}`;

  function assignGuest() {
    const others = net.players().filter((p) => !p.isHost);
    const current = others.find((p) => p.id === guestId);
    if (current?.connected) { awaySince = 0; return; }
    if (current) {
      awaySince ||= performance.now();
      if (performance.now() - awaySince < GRACE * 1000) return;
    }
    const next = others.find((p) => p.connected);
    const id = next ? next.id : current ? current.id : null;
    if (id === guestId) return;
    guestId = id;
    awaySince = 0;
    guestReady = false;
    guestSmashes = null;
    sendDue = 0;
  }
  const phase = () => (s.demo ? 'menu' : s.state);
  function sendSnap(toId, sure) {
    evLog = evLog.filter((q) => s.t - q.at < 0.6 && s.t >= q.at);
    const d = snapshot(s, { b: bootId + round, ph: phase(), gid: guestId, seq: evSeq, ev: evLog.map((q) => [q.n, q.e]) });
    if (s.demo) { d.k = []; d.it = null; }
    if (toId) net.send('snap', d, toId);
    else if (sure || !net.sendVolatile) net.send('snap', d);
    else net.sendVolatile('snap', d);
  }
  function hostTick(dt) {
    assignGuest();
    if (guestDrives()) s.m[1].cap = 34;
    else if (bots[1] && s.m[1].cap === 34) bots[1] = createBot(s, 1, RIVALS[3]);
    sendDue -= dt;
    const changed = phase() !== sentPhase;
    if (sendDue <= 0 || changed) {
      sentPhase = phase();
      sendDue = sentPhase === 'play' ? 0.05 : 0.25;
      sendSnap(undefined, changed);
    }
    if (screen !== 'play' && lobbyId() !== lobbyKey) showLobby();
  }
  function onSync(_, from) {
    assignGuest();
    if (from === guestId) {
      guestReady = true;
      if (autoStart && s.demo) begin();
    }
    sendSnap(from);
  }
  // Guest input is only a wish: right sender, finite numbers; the rules keep it inside the own half
  function onInput(d, from) {
    if (from !== guestId || !d || s.demo) return;
    guestReady = true;
    const m = s.m[1];
    if (Number.isFinite(d.x) && Number.isFinite(d.y)) { m.tx = clamp(d.x, 0, HX); m.ty = clamp(d.y, -HY, HY); }
    if (Number.isInteger(d.n)) { if (guestSmashes !== null && d.n > guestSmashes) s.smash(1); guestSmashes = d.n; }
  }

  function onSnap(d, from) {
    if (!d || !Array.isArray(d.m) || !Array.isArray(d.k) || !TABLES[d.tb] || from !== hostId()) return;
    const now = performance.now() / 1000;
    const before = guest.state.state;
    const was = guestId;
    const table = guest.state.table;
    if (!guest.push(d, now)) return;
    lastSnapAt = now;
    s = guest.state;
    guestId = d.gid;
    if (table !== s.table || !shown.table) { view.setTable(s.table); shown.table = true; }
    if (evSeen < 0 || d.seq < evSeen) evSeen = d.seq;
    for (const [n, e] of d.ev || []) {
      if (n <= evSeen) continue;
      evSeen = n;
      // my own hits were already heard and seen
      if ((e.k === 'hit' || e.k === 'swing') && e.side === mySide() && now - ownHitAt < 0.8) continue;
      onEvent(e);
    }
    if (was !== guestId) { names(); layout(); view.snap(); release(); }
    if (before !== s.state || screen === 'start') {
      if (s.state === 'play' && screen !== 'play') {
        enter('play');
        dress(0, ME);
        dress(1, BLUE);
        view.calm();
        names();
        layout();
        view.snap();
        endT = 0;
        shown = { table: true };
        banner(s.T.n);
        if (mySide() === 1) say(touch ? 'Ziehen bewegt, Tippen schlägt hart zu' : 'Maus bewegt, Klick schlägt hart zu', 5);
        else say('Du schaust zu', 5);
      } else if (s.state === 'menu' && screen !== 'start') { enter('start'); showLobby(); }
    }
  }
  function guestFrame(dt, now) {
    if (!guest.ready) { if (lobbyId() !== lobbyKey) showLobby(); return; }
    const side = mySide();
    guest.frame(dt, now, side);
    const m = side === null ? null : s.m[side];
    if (m) { m.smash = Math.max(0, m.smash - dt); m.cool = Math.max(0, m.cool - dt); }
    for (const e of s.ev) { ownHitAt = now; view.event(e); hear(e); }
    s.ev = [];
    if (s.state === 'over' && screen === 'play') { endT += dt; if (endT > 1.9) finish(); }
    if (screen !== 'play' && lobbyId() !== lobbyKey) showLobby();
    sendDue -= dt;
    if (side === 1 && s.state === 'play' && sendDue <= 0) {
      const d = { x: Math.round(m.tx * 100) / 100, y: Math.round(m.ty * 100) / 100, n: smashes };
      const id = `${d.x}|${d.y}|${d.n}`;
      if (id !== sentIn || sendDue < -0.4) {
        sentIn = id;
        sendDue = 0.05;
        if (net.sendVolatile) net.sendVolatile('in', d, hostId());
        else net.send('in', d, hostId());
      }
    }
  }
  function beat() {
    const id = hostId();
    if (!id) return;
    if (!guest.ready || performance.now() / 1000 - lastSnapAt > 1.5) net.send('sync', {}, id);
    net.send('rtt', { at: performance.now() }, id);
  }
  function startOnline() {
    if (hosting) {
      offs.push(net.on('sync', onSync), net.on('in', onInput), net.on('rtt', (d, from) => net.send('rtt-reply', { at: d?.at }, from)), net.onPlayers(() => { assignGuest(); sendDue = 0; }));
      assignGuest();
      // Background tabs get no animation frames: a worker keeps the match running for the others
      const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 25);'], { type: 'text/javascript' }));
      ticker = new Worker(url);
      URL.revokeObjectURL(url);
      ticker.onmessage = () => { if (document.hidden) advance(); };
    } else {
      offs.push(net.on('snap', onSnap), net.on('rtt-reply', (d) => guest.ping((performance.now() - d?.at) / 1000)));
      beat();
      heartbeat = setInterval(beat, 1000);
    }
  }

  /* ---- Input ---- */
  const active = () => screen === 'play' && s && s.state === 'play' && !paused;
  const goTo = (side, x, y) => { const m = s.m[side]; m.tx = side ? clamp(x, 0, HX - MR) : clamp(x, MR - HX, 0); m.ty = clamp(y, MR - HY, HY - MR); };
  function smash(side) {
    if (!active() || side === null) return;
    if (remote) {
      const m = s.m[side];
      if (m.cool > 0) return;
      m.smash = 0.26;
      m.cool = 0.8;
      smashes += 1;
      sendDue = 0;
      hear({ k: 'swing' });
    } else s.smash(side);
  }
  function release() { pointers.clear(); keys = {}; }

  // Keys move in screen directions, whichever way the table is turned.
  function steerKeys(dt) {
    if (!active()) return;
    const up = view.upright;
    const move = (side, k, turned) => {
      const h = (keys[k[3]] ? 1 : 0) - (keys[k[1]] ? 1 : 0);
      const v = (keys[k[0]] ? 1 : 0) - (keys[k[2]] ? 1 : 0);
      if (!h && !v) return;
      const m = s.m[side];
      const q = turned ? -1 : 1;
      const f = (13 * dt) / Math.hypot(h, v);
      const [dx, dy] = up ? [v * q, -h * q] : [h * q, v * q];
      goTo(side, m.tx + dx * f, m.ty + dy * f);
    };
    const A = ['w', 'a', 's', 'd'];
    const C = ['arrowup', 'arrowleft', 'arrowdown', 'arrowright'];
    if (two()) { move(0, A, false); move(1, C, false); } else if (mySide() !== null) { const side = mySide(); move(side, A, side === 1); move(side, C, side === 1); }
  }
  function onKey(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const down = e.type === 'keydown';
    if (screen === 'play') {
      const hit = k === ' ' || k === 'enter';
      if (!hit && !'wasd'.includes(k) && !k.startsWith('arrow')) return;
      if (document.activeElement === quit && hit) return;
      e.preventDefault();
      if (!hit) keys[k] = down;
      else if (down && !e.repeat) smash(two() ? (k === 'enter' ? 1 : 0) : mySide());
      return;
    }
    if (!down) return;
    if (k.startsWith('arrow')) {
      const list = [...ui.querySelectorAll('button:not(:disabled)')];
      const at = list.indexOf(document.activeElement);
      list[(at + (k === 'arrowleft' || k === 'arrowup' ? -1 : 1) + list.length) % list.length]?.focus();
      e.preventDefault();
    } else if ((k === ' ' || k === 'enter') && !document.activeElement?.closest?.('.cd-ui button')) {
      e.preventDefault();
      if (!e.repeat && performance.now() >= armedAt) ui.querySelector('.cd-main')?.click();
    }
  }
  function onDown(e) {
    if (!active() || e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const at = view.toField(e.clientX, e.clientY);
    const side = two() ? (at && at[0] > 0 ? 1 : 0) : mySide();
    if (side === null) return;
    if (e.pointerType === 'mouse') { if (!two() && at) goTo(side, ...at); smash(two() ? 0 : side); return; }
    // a second finger on the same side is an instant hard shot
    if ([...pointers.values()].some((p) => p.side === side)) { smash(side); return; }
    pointers.set(e.pointerId, { side, at, moved: 0, start: performance.now() });
    try { root.setPointerCapture(e.pointerId); } catch { /* pointer is gone already */ }
  }
  // Mouse steers absolutely. Fingers drag relatively, so they never have to sit on the pawn.
  function onMove(e) {
    if (!active()) return;
    const at = view.toField(e.clientX, e.clientY);
    if (!at) return;
    if (e.pointerType === 'mouse') { if (!two() && mySide() !== null) goTo(mySide(), ...at); return; }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (p.at) {
      const dx = at[0] - p.at[0];
      const dy = at[1] - p.at[1];
      p.moved += Math.hypot(dx, dy);
      const m = s.m[p.side];
      goTo(p.side, m.tx + dx * 1.35, m.ty + dy * 1.35);
    }
    p.at = at;
  }
  function onUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (e.type === 'pointerup' && p.moved < 0.35 && performance.now() - p.start < 300) smash(p.side);
  }
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || paused || performance.now() < armedAt) return;
    sound.click();
    if (b === quit) { if (quitArm > 0) go('menu'); else { quitArm = 2.5; quit.textContent = 'Wirklich beenden?'; } return; }
    const d = b.dataset;
    if (d.mode || d.diff) {
      if (d.mode) { mode = d.mode; save.mode = mode; } else save.diff = d.diff;
      persist();
      showStart();
      ui.querySelector(d.mode ? `[data-mode="${mode}"]` : `[data-diff="${d.diff}"]`).focus({ preventScroll: true });
    } else if (d.rival) { rival = Number(d.rival); mode = 'turnier'; begin(); } else if (d.go) go(d.go);
  }

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', release);
  if (online) mode = 'online';
  view = createView($('.cd-stage'));
  demo();
  if (online) names();
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  showStart();
  view.snap();
  if (online) startOnline();
  view.stage.onFrame(frame);

  return {
    restart() {
      if (remote) return; // only the host resets an online match
      if (screen === 'play' || screen === 'end') begin();
    },
    setPaused(value) {
      if (online) return; // a shared match cannot be frozen by one side
      paused = Boolean(value);
      release();
      last = 0;
      view.stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      persist();
      offs.forEach((off) => off());
      timers.forEach(clearTimeout);
      ticker?.terminate();
      clearInterval(heartbeat);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', release);
      view.destroy();
      root.remove();
    },
    /** For the test scripts only. */
    debug: { get s() { return s; }, get screen() { return screen; }, get guest() { return guest; }, view, rival(i) { mode = 'turnier'; rival = i; begin(); }, mode(m) { mode = m; begin(); }, auto() { const b = createBot(s, 0, lead); if (!remote) bots[0] = b; } },
  };
}
