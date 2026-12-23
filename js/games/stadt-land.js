// Stadt Land Fluss: the paper game. Three ways to play: Klassisch, Blitz and Ein-Wort-Duell. Online the host decides
// everything; alone it is practice against the clock. DOM form instead of a canvas: the on-screen keyboard needs real inputs.
import {
  ALL, BLITZ_TIMES, DUEL_ROUNDS, DUEL_TIMES, EASY, GROUPS, HARD, MAX_ANSWER, MAX_CAT, MAX_CATS, MIN_CATS, MODES, ROUNDS, STOPS, TIMES,
  awards, clean, cleanSettings, isValid, mixCats, newStats, packCats, roundsOf, sameKey, scoreDuel, scoreRound, secondsOf, verdict,
} from './stadtland/rules.js';
import { CSS, ICON, MODE_ART } from './stadtland/style.js';
import {
  calm, clock, confetti, controls, grain, h, hostTable, inGroup, keyboard, roomCode, sections, setText, settingsStore, shuffle, svg, ticker,
} from './party/kit.js';

const COVER_ART = 'assets/covers/stadt-land.webp';
const DRAW_MS = 8000; // so long somebody has to stop the wheel
const REVEAL_MS = 3600;
const SPIN_MS = 2100;
const COLLECT_MS = 2500;
const DUEL_READY_MS = 2600;
const DUEL_CHECK_MS = 9000;
const COLORS = ['#c4391a', '#1f5c9e', '#f0a81c', '#7a45c4', '#1c6b3a', '#e8679f', '#2b9aa0', '#7b4a24', '#3d3d46', '#8fb51e', '#e07b2c', '#5b8fd6'];

/** Hills drawn as in an atlas: wobbly rings around a few peaks. */
function contours() {
  let d = '';
  for (const [cx, cy, r, s] of [[180, 160, 34, 1], [980, 120, 30, 2.3], [90, 640, 36, 3.1], [1060, 610, 38, 4.4], [600, 760, 30, 5.2]]) {
    for (let k = 1; k <= 6; k++) {
      const pts = Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const rad = r * k * (1 + 0.16 * Math.sin(a * 3 + s) + 0.09 * Math.sin(a * 5 + s * 2 + k * 0.4));
        return `${(cx + Math.cos(a) * rad * 1.25).toFixed(0)} ${(cy + Math.sin(a) * rad).toFixed(0)}`;
      });
      d += `M${pts.join('L')}Z`;
    }
  }
  const el = svg(`<path d="${d}" fill="none" stroke="#e8ffc0" stroke-width="2" stroke-linejoin="round"/>`, '0 0 1160 760', 'sl-karte');
  el.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  return el;
}

export function mountStadtLand(container, { onScore = () => {}, getBest = () => 0, sound, net } = {}) {
  const online = Boolean(net);
  const isHost = !online || net.isHost;
  const selfId = online ? net.selfId : 'me';
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const store = settingsStore('spielzone_stadtland');
  const table = hostTable(net, 'stadtland');

  const players = () => (online ? net.players() : [{ id: 'me', name: 'Du', isHost: true, connected: true }]);
  const hostId = () => players().find((p) => p.isHost)?.id;
  const isConnected = (id) => players().some((p) => p.id === id && p.connected !== false);
  const connectedCount = () => players().filter((p) => p.connected !== false).length;

  let destroyed = false;
  let paused = false;

  // Host state (authoritative). Guests only ever hold the view `S`.
  const G = {
    gid: '', phase: 'lobby', settings: cleanSettings(store.load()), round: 0, letter: '', used: [], cats: [], wheelBy: null, left: 0,
    stopBy: null, stopLeft: 0, roster: [], answers: {}, final: {}, order: [], votes: {}, laughs: {}, ready: [], result: null, awards: null,
  };
  let S = null;
  let dirty = false;
  let lastSent = 0;
  let lastStateAt = 0;
  let lastSyncAt = -1e9;
  let deadline = 0;

  // This player's own sheet for the current round
  const blank = (key = '', n = 0) => ({ key, values: Array(n).fill(''), locked: false, typed: false, dirty: false, sentAt: 0, stopAt: -1e9, word: '', err: '' });
  let mine = blank();
  let page = 0; // category being reviewed
  let screen = '';
  let refs = {};
  let tab = 'spiel';
  let bestAtStart = getBest() || 0;
  let lastSecond = -1;
  let angle = 0; // wheel, in turns
  let raf = 0;
  const offs = [];

  /* ---------------------------------------------------------------- skeleton */

  const ui = controls('sl', sound);
  const { btn } = ui;
  const icon = (name) => svg(ICON[name]);
  const root = h('div', { class: `sl${online ? '' : ' is-solo'}`, lang: 'de' });
  root.style.setProperty('--korn', grain(170, 11, 120));
  const hero = h('div', { class: 'sl-hero', 'aria-hidden': 'true' }, h('div', null, h('img', { src: COVER_ART, alt: '' }), h('div', { class: 'sl-plane' }, h('span', null, icon('plane')))));
  const panelHead = h('header');
  const panelTabs = h('div');
  const panelBody = h('div', { class: 'sl-scroll' });
  const panelFoot = h('div', { class: 'sl-foot2' });
  const setup = h('div', { class: 'sl-setup' }, hero, h('div', { class: 'sl-panel' }, panelHead, panelTabs, panelBody, panelFoot));
  const head = h('div', { class: 'sl-head' });
  const people = h('ul', { class: 'sl-people' });
  const sheet = h('div', { class: 'sl-sheet' });
  const foot = h('div', { class: 'sl-foot' });
  const play = h('div', { class: 'sl-play' }, head, people, sheet, foot);
  const goneEl = h('div', { class: 'sl-gone', hidden: true }, 'Der Gastgeber ist kurz weg. Eure Punkte bleiben erhalten.');
  root.append(h('style', null, CSS), contours(), setup, play, goneEl);
  container.appendChild(root);

  // A tap on a footer button must not close the keyboard first: the layout would jump and eat the click.
  foot.addEventListener('pointerdown', (e) => { if (e.target.closest('button') && kb.isOpen()) e.preventDefault(); });
  foot.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  // Keep the long-press paste menu on text fields.
  root.addEventListener('contextmenu', (e) => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });

  /* ---------------------------------------------------------------- host logic */

  const entry = (id) => G.roster.find((r) => r.id === id);
  const roundIds = () => G.roster.filter((r) => r.inRound).map((r) => r.id);
  const voters = () => roundIds().filter(isConnected);
  const duel = () => G.settings.mode === 'duell';

  function view() {
    const open = ['review', 'result', 'check'].includes(G.phase);
    for (const r of G.roster) { const p = players().find((x) => x.id === r.id); if (p) r.name = String(p.name).slice(0, 24); }
    const writing = G.phase === 'fill' || G.phase === 'collect';
    return {
      gid: G.gid, phase: G.phase, settings: G.settings, round: G.round, rounds: roundsOf(G.settings), cats: G.cats, used: G.used,
      letter: G.phase === 'lobby' || G.phase === 'draw' ? '' : G.letter, wheelBy: G.wheelBy, left: Math.max(0, Math.round(G.left)), stopBy: G.stopBy,
      roster: G.roster.map(({ stats, ...r }) => ({
        ...r, connected: isConnected(r.id),
        filled: writing && r.inRound ? G.cats.filter((_, i) => isValid(G.answers[r.id]?.[i], G.letter)).length : 0,
        done: G.phase === 'word' ? G.order.some((o) => o.id === r.id) : G.ready.includes(r.id),
      })),
      // Answers leave the host only once everybody has stopped writing.
      answers: open ? G.answers : null, order: open ? G.order : null, votes: open ? G.votes : null, laughs: open ? G.laughs : null,
      ready: open ? G.ready : [], result: G.phase === 'result' || G.phase === 'final' ? G.result : null, awards: G.phase === 'final' ? G.awards : null,
    };
  }

  function send() {
    if (!online || !isHost) return;
    dirty = false;
    lastSent = performance.now();
    net.send('sl:state', view());
  }

  // flush: phase changes go out at once; votes and lobby edits are coalesced to stay under the rate limit
  function publish(flush = false) {
    S = view();
    render();
    dirty = true;
    saveTable();
    if (flush) send();
  }
  const saveTable = () => table.save(G);

  function change(patch) {
    G.settings = cleanSettings({ ...G.settings, ...patch });
    store.save(G.settings);
    publish();
  }

  const canStart = () => G.settings.cats.length >= (G.settings.mode === 'blitz' ? 3 : MIN_CATS) && (!online || connectedCount() >= 2);

  function startGame() {
    if (!['lobby', 'final'].includes(G.phase) || !canStart()) return;
    Object.assign(G, { gid: Math.random().toString(36).slice(2, 10), roster: [], used: [], round: 0, awards: null, lastCats: [] });
    bestAtStart = getBest() || 0;
    nextRound();
  }

  function drawLetter() {
    const all = [...(G.settings.hard ? HARD : EASY)];
    let pool = all.filter((l) => !G.used.includes(l));
    if (!pool.length) { G.used = []; pool = all; }
    const letter = pool[Math.floor(Math.random() * pool.length)];
    G.used.push(letter);
    return letter;
  }

  /** Categories of a round; in short modes a fresh hand, avoiding the last ones. */
  function dealCats() {
    const { cats, mode } = G.settings;
    if (mode === 'klassisch') return cats.slice();
    const n = mode === 'blitz' ? 3 : 1;
    let pool = cats.filter((c) => !G.lastCats.includes(c));
    if (pool.length < n) { G.lastCats = []; pool = cats; }
    const hand = shuffle(pool).slice(0, n);
    G.lastCats.push(...hand);
    return hand;
  }

  function nextRound() {
    G.round += 1;
    for (const r of G.roster) r.inRound = false;
    for (const p of players()) {
      if (p.connected === false) continue;
      let r = entry(p.id);
      if (!r) G.roster.push((r = { id: p.id, name: p.name, total: 0, stats: newStats() }));
      r.inRound = true;
    }
    Object.assign(G, { cats: dealCats(), final: {}, order: [], votes: {}, laughs: {}, ready: [], result: null, stopBy: null, stopLeft: 0, wheelBy: null });
    G.answers = Object.fromEntries(roundIds().map((id) => [id, G.cats.map(() => '')]));
    if (G.settings.mode === 'klassisch') {
      // Everybody takes a turn at stopping the wheel.
      const ids = roundIds();
      G.wheelBy = ids[(G.round - 1) % ids.length];
      G.letter = '';
      G.phase = 'draw';
      G.left = DRAW_MS;
    } else {
      G.letter = drawLetter();
      G.phase = duel() ? 'show' : 'reveal';
      G.left = duel() ? DUEL_READY_MS : REVEAL_MS - 700;
    }
    publish(true);
  }

  function stopWheel(id) {
    if (G.phase !== 'draw' || (id && id !== G.wheelBy)) return;
    G.letter = drawLetter();
    G.phase = 'reveal';
    G.left = REVEAL_MS;
    publish(true);
  }

  function startWriting() {
    G.phase = duel() ? 'word' : 'fill';
    G.left = secondsOf(G.settings) * 1000;
    publish(true);
  }

  const cleanSheet = (raw) => G.cats.map((_, i) => clean(Array.isArray(raw) ? raw[i] : '', MAX_ANSWER).trim());
  const countFilled = (id) => G.cats.filter((_, i) => isValid(G.answers[id]?.[i], G.letter)).length;

  function applyDraft(id, values, final) {
    if ((G.phase !== 'fill' && G.phase !== 'collect') || !entry(id)?.inRound || G.final[id]) return;
    const before = countFilled(id);
    if (Array.isArray(values)) G.answers[id] = cleanSheet(values);
    if (final) G.final[id] = true;
    if (countFilled(id) !== before) publish(); // only the number goes out
    checkCollect();
  }

  function applyStop(id, values) {
    if (G.phase !== 'fill' || G.stopBy || !entry(id)?.inRound || G.final[id] || (online && !G.settings.stop)) return;
    const answers = cleanSheet(values);
    if (!answers.every((a) => isValid(a, G.letter))) return;
    G.answers[id] = answers;
    G.final[id] = true;
    G.stopBy = id;
    G.stopLeft = G.left;
    entry(id).stats.stops++;
    if (!online) return endWriting();
    G.left = Math.min(G.left, (G.settings.mode === 'blitz' ? 3 : G.settings.stop) * 1000);
    publish(true);
  }

  function endWriting() {
    G.phase = 'collect';
    G.left = COLLECT_MS;
    if (entry(selfId)?.inRound && !G.final[selfId]) {
      G.answers[selfId] = cleanSheet(mine.values);
      G.final[selfId] = true;
    }
    publish(true);
    checkCollect();
  }

  function checkCollect() {
    if (G.phase !== 'collect' || !roundIds().every((id) => G.final[id] || !isConnected(id))) return;
    G.phase = 'review';
    G.left = 0;
    publish(true);
  }

  /** Duel: the first valid word in, wins. Nobody may repeat a word that is already taken. */
  function applyWord(id, raw) {
    if (G.phase !== 'word' || !entry(id)?.inRound || G.order.some((o) => o.id === id)) return;
    const word = clean(raw, MAX_ANSWER).trim();
    const taken = G.order.find((o) => sameKey(G.answers[o.id][0]) === sameKey(word));
    const err = !isValid(word, G.letter) ? `Das Wort muss mit ${G.letter} anfangen` : taken ? `„${word}“ hatte ${entry(taken.id).name} schon` : '';
    if (err) {
      if (id === selfId) { mine.err = err; sound?.hit?.(); render(); } else net.send('sl:err', { gid: G.gid, round: G.round, err }, id);
      return;
    }
    const total = G.settings.duelSecs * 1000;
    G.answers[id] = [word];
    G.order.push({ id, ms: total - G.left, total });
    publish(true);
    checkWords();
  }
  function checkWords() {
    if (G.phase === 'word' && roundIds().filter(isConnected).every((id) => G.order.some((o) => o.id === id))) endWords();
  }
  function endWords() {
    G.phase = 'check';
    G.left = G.order.length ? DUEL_CHECK_MS : 2600;
    publish(true);
  }

  function applyVote(voter, cat, author, on, kind) {
    if (!['review', 'check'].includes(G.phase) || !entry(voter)?.inRound || !entry(author)?.inRound) return;
    if (!Number.isInteger(cat) || cat < 0 || cat >= G.cats.length || !isValid(G.answers[author]?.[cat], G.letter)) return;
    const box = kind === 'laugh' ? G.laughs : G.votes;
    if (kind === 'laugh' && voter === author) return;
    const key = `${cat}:${author}`;
    const list = (box[key] || []).filter((id) => id !== voter);
    if (on) list.push(voter);
    box[key] = list;
    publish();
  }

  function applyReady(id, value) {
    if (!['review', 'check'].includes(G.phase) || !entry(id)?.inRound) return;
    G.ready = G.ready.filter((x) => x !== id);
    if (value) G.ready.push(id);
    publish();
    checkReady();
  }
  function checkReady() {
    if (!['review', 'check'].includes(G.phase)) return;
    const waiting = voters();
    if (waiting.length && waiting.every((id) => G.ready.includes(id))) finishRound();
  }

  function finishRound() {
    if (G.phase !== 'review' && G.phase !== 'check') return;
    const ids = roundIds();
    const isDuel = duel();
    const vs = voters();
    const duelPoints = isDuel ? scoreDuel({ order: G.order, votes: G.votes, voters: vs, solo: !online }) : null;
    const points = isDuel ? Object.fromEntries(ids.map((id) => [id, [duelPoints[id] || 0]]))
      : scoreRound({ cats: G.cats, letter: G.letter, ids, answers: G.answers, votes: G.votes, voters: vs });
    G.result = {};
    for (const id of ids) {
      const r = entry(id);
      // Practice alone: a complete sheet earns 1 point per 5 seconds left on the clock
      const bonus = !online && !isDuel && G.stopBy === id && points[id].every((p) => p > 0) ? Math.floor(G.stopLeft / 5000) : 0;
      const sum = points[id].reduce((a, b) => a + b, 0) + bonus;
      G.result[id] = { points: points[id], sum, bonus };
      r.total += sum;
      G.cats.forEach((cat, c) => {
        const w = G.answers[id][c];
        const p = points[id][c];
        const st = r.stats;
        if (!isValid(w, G.letter)) { st.empty++; return; }
        if (verdict(G.votes, c, id, vs) === 'out') st.struck++;
        else if (!isDuel && p === 20) st.alone++;
        else if (!isDuel && p === 5) st.shared++;
        if (p && w.length > st.long.length) st.long = w;
        const n = (G.laughs[`${c}:${id}`] || []).length;
        st.laughs += n;
        if (n && n > (st.best?.n || 0)) st.best = { w, cat, n };
      });
      if (isDuel && online && points[id][0] === 3) r.stats.fast++;
    }
    if (isDuel) return advance();
    G.phase = 'result';
    publish(true);
  }

  function advance() {
    if (!['result', 'check'].includes(G.phase)) return;
    if (G.round < roundsOf(G.settings)) return nextRound();
    G.phase = 'final';
    G.awards = online ? awards(G.roster) : [];
    publish(true);
  }

  function toLobby() {
    Object.assign(G, { phase: 'lobby', round: 0, roster: [], stopBy: null, left: 0, awards: null });
    publish(true);
  }

  /* ---------------------------------------------------------------- this player's actions */

  const toHost = (type, data) => { const id = hostId(); if (id) net.send(type, data, id); };
  const stamp = () => ({ gid: S.gid, round: S.round });
  const me = () => S?.roster.find((r) => r.id === selfId);
  const locked = () => mine.locked || S.phase !== 'fill' || S.stopBy === selfId;

  function sendSheet(final) {
    mine.dirty = false;
    mine.sentAt = performance.now();
    // Nothing typed or restored yet (fresh reload): keep whatever the host already holds
    toHost('sl:draft', { ...stamp(), answers: mine.typed ? mine.values : null, final });
  }
  function lockSheet() {
    if (mine.locked) return;
    mine.locked = true;
    if (!isHost) sendSheet(true);
  }
  function onType(i, value) {
    if (locked()) return;
    mine.values[i] = value;
    mine.typed = true;
    if (isHost) applyDraft(selfId, mine.values, false);
    else mine.dirty = true;
    updateFill();
  }
  const complete = () => S.cats.every((_, i) => isValid(mine.values[i]?.trim(), S.letter));

  function pressStop() {
    if (!S || S.phase !== 'fill' || S.stopBy || locked() || !complete()) return;
    if (isHost) applyStop(selfId, mine.values);
    else if (performance.now() - mine.stopAt > 1200) {
      mine.stopAt = performance.now();
      toHost('sl:stop', { ...stamp(), answers: mine.values });
    }
  }
  function vote(cat, author, kind) {
    const box = kind === 'laugh' ? S.laughs : S.votes;
    const key = `${cat}:${author}`;
    const on = !(box[key] || []).includes(selfId);
    sound?.[kind === 'laugh' && on ? 'score' : 'click']?.();
    if (isHost) return applyVote(selfId, cat, author, on, kind);
    // Show it at once; the host's next state confirms it
    box[key] = on ? [...(box[key] || []), selfId] : box[key].filter((id) => id !== selfId);
    toHost('sl:vote', { ...stamp(), cat, author, on, kind });
    render();
  }
  function setReady(value) {
    sound?.click?.();
    if (isHost) return applyReady(selfId, value);
    S.ready = value ? [...S.ready, selfId] : S.ready.filter((id) => id !== selfId);
    toHost('sl:ready', { ...stamp(), value });
    render();
  }

  /* ---------------------------------------------------------------- preparation */

  const nameOf = (id) => (online && id === selfId ? 'Du' : S.roster.find((r) => r.id === id)?.name || 'Jemand');
  const colorOf = (id) => COLORS[Math.max(0, S.roster.findIndex((r) => r.id === id)) % COLORS.length];

  function summary(s) {
    const n = roundsOf(s);
    return [MODES[s.mode][0], `${n} ${n === 1 ? 'Runde' : 'Runden'}`, secondsOf(s) % 60 ? `${secondsOf(s)} s` : `${secondsOf(s) / 60} min`, `${s.cats.length} Kategorien`].join(' · ');
  }

  function setCats(cats) { change({ cats }); }
  function toggleCat(name) {
    const { cats } = G.settings;
    sound?.click?.();
    if (cats.includes(name)) setCats(cats.filter((c) => c !== name));
    else if (cats.length < MAX_CATS) setCats([...cats, name]);
  }
  const addInput = h('input', { type: 'text', maxlength: MAX_CAT, placeholder: 'Eigene Kategorie', 'aria-label': 'Eigene Kategorie', autocomplete: 'off', enterkeyhint: 'done' });
  const addForm = h('form', { class: 'sl-add', onsubmit: (e) => {
    e.preventDefault();
    const name = clean(addInput.value, MAX_CAT).trim();
    const { cats } = G.settings;
    if (!name || cats.length >= MAX_CATS) return;
    if (!cats.some((c) => sameKey(c) === sameKey(name))) setCats([...cats, ALL.find((c) => sameKey(c) === sameKey(name)) || name]);
    addInput.value = '';
    sound?.place?.();
  } }, addInput, h('button', { type: 'submit', class: 'sl-btn', onpointerdown: (e) => e.preventDefault() }, 'Dazu'));

  function catsSection(s) {
    const own = s.cats.filter((c) => !ALL.includes(c));
    const full = s.cats.length >= MAX_CATS;
    const chip = (name) => {
      const on = s.cats.includes(name);
      return h('button', { type: 'button', 'aria-pressed': String(on), disabled: !on && full, 'data-k': `c:${name}`, onclick: () => toggleCat(name) }, on ? icon('check') : null, name);
    };
    return h('div', null,
      own.length ? ui.block('Eure eigenen', '', h('div', { class: 'sl-chips' }, own.map(chip))) : null,
      GROUPS.map(([, title, , list]) => ui.block(title, '', h('div', { class: 'sl-chips' }, list.map(chip)))));
  }

  function packsSection(s) {
    return ui.block('Pakete', `${s.cats.length} von höchstens ${MAX_CATS} gewählt`, h('div', { class: 'sl-packs' },
      GROUPS.map(([id, title, text, list]) => h('button', {
        type: 'button', class: 'sl-pick', 'data-k': `pack${id}`, 'aria-pressed': String(s.cats.length > 0 && s.cats.every((c) => list.includes(c))),
        onclick: () => { sound?.card?.(); setCats(packCats(id, s.cats)); },
      }, h('span', null, h('b', null, title), h('span', null, text)))),
      h('button', { type: 'button', class: 'sl-pick is-mix', 'data-k': 'mix', onclick: () => { sound?.dice?.(); setCats(mixCats()); } }, icon('dice'), h('span', null, h('b', null, 'Würfeln'), h('span', null, 'Aus allem etwas')))));
  }

  function flowSection(s) {
    const secs = (list) => list.map((t) => [t, t % 60 || t < 60 ? `${t} s` : `${t / 60} min`]);
    const isDuel = s.mode === 'duell';
    return ui.block('', '',
      ui.row('Runden', '', isDuel ? ui.seg('dr', 'Runden', DUEL_ROUNDS.map((n) => [n, String(n)]), s.duelRounds, (duelRounds) => change({ duelRounds }))
        : ui.seg('r', 'Runden', ROUNDS.map((n) => [n, String(n)]), s.rounds, (rounds) => change({ rounds }))),
      ui.row('Zeit je Runde', '', isDuel ? ui.seg('dt', 'Zeit', secs(DUEL_TIMES), s.duelSecs, (duelSecs) => change({ duelSecs }))
        : s.mode === 'blitz' ? ui.seg('bt', 'Zeit', secs(BLITZ_TIMES), s.blitz, (blitz) => change({ blitz }))
          : ui.seg('t', 'Zeit', secs(TIMES), s.seconds, (seconds) => change({ seconds }))),
      online && s.mode === 'klassisch' ? ui.row('Nach dem Stopp', 'So lange dürfen die anderen noch schreiben', ui.seg('st', 'Nach dem Stopp', STOPS.map((n) => [n, n ? `${n} s` : 'Kein Stopp']), s.stop, (stop) => change({ stop }))) : null,
      ui.toggle('hard', 'Auch Q, X und Y', 'Für Leute, die Yak und Quito auf Lager haben', s.hard, (hard) => change({ hard })));
  }

  function rulesSection(s) {
    const rules = {
      klassisch: [online ? 'Reihum stoppt jemand das Buchstabenrad.' : 'Du stoppst das Buchstabenrad.', 'Schreibt in jede Zeile ein Wort mit diesem Buchstaben. „Der Pate“ zählt für D und für P.', 'Wer alles ausgefüllt hat, ruft Stopp.',
        '20 Punkte, wenn nur du etwas hast. 10 für ein eigenes Wort, 5 für ein doppeltes.'],
      blitz: ['Jede Runde kommen drei andere Kategorien.', 'Nach dem ersten Stopp bleiben 3 Sekunden.', 'Gewertet wird wie bei Klassisch.'],
      duell: ['Ihr seht eine Kategorie und einen Buchstaben. Schickt so schnell wie möglich ein Wort ab.', online ? 'Das erste Wort bringt 3 Punkte, das zweite 2, alle weiteren 1.' : 'Je schneller, desto mehr: 3, 2 oder 1 Punkt.', 'Was schon genannt wurde, ist weg.'],
    }[s.mode];
    if (online) rules.push('Beim Prüfen darf jeder zweifeln. Streicht mehr als die Hälfte der anderen, gibt es nichts. Zu zweit halbiert ein Zweifel die Punkte.');
    return ui.block(MODES[s.mode][0], '', h('ol', { class: 'sl-rules' }, rules.map((r) => h('li', null, r))));
  }

  function renderSetup() {
    const final = S?.phase === 'final';
    const s = isHost ? G.settings : S?.settings;
    sections(panelHead, [
      { k: 't', sig: final, build: () => h('h2', null, final ? 'Schlussbericht' : 'Stadt Land Fluss') },
      ...(online && !final ? [{ k: 'r', sig: roomCode(net), build: () => h('div', { class: 'sl-room' }, inGroup(net) ? 'Eure Gruppe' : 'Raum', h('b', null, roomCode(net))) }] : []),
    ]);
    if (!S) return sections(panelBody, [{ k: 'w', build: () => h('p', null, 'Der Atlas wird aufgeschlagen …') }]);
    if (final) {
      sections(panelTabs, []);
      sections(panelBody, [{ k: 'f', sig: [S.gid, S.roster.map((r) => [r.id, r.name, r.total]), S.awards], build: finalView }]);
      sections(panelFoot, isHost ? [{ k: 'a', build: () => btn('Nochmal', startGame, 'is-main') }, { k: 'b', build: () => btn('Einstellungen ändern', toLobby) }]
        : [{ k: 'w', build: () => h('p', { class: 'sl-wait' }, 'Der Gastgeber startet das nächste Spiel.') }]);
      return;
    }
    const tabList = isHost ? [['spiel', 'Spiel'], ['kategorien', 'Kategorien'], ['ablauf', 'Ablauf'], ['regeln', 'Regeln']] : [['spiel', 'Spiel'], ['regeln', 'Regeln']];
    if (!tabList.some(([id]) => id === tab)) tab = 'spiel';
    sections(panelTabs, [{ k: 't', sig: [tab, tabList], build: () => ui.tabs(tabList, tab, (id) => { tab = id; panelBody.scrollTop = 0; render(); }) }]);
    const list = [];
    if (tab === 'spiel') {
      const ps = players().map((p) => ({ id: p.id, name: p.name, on: p.connected !== false }));
      if (online) list.push({ k: 'who', sig: ps, build: () => ui.block('Am Tisch', `${connectedCount()} von 12`, h('div', { class: 'sl-chips' }, ps.map((p) => h('span', { class: `${p.id === selfId ? 'is-self' : ''}${p.on ? '' : ' is-off'}` }, p.id === selfId ? `${p.name} (Du)` : p.name)))) });
      if (isHost) list.push({ k: 'mode', sig: s.mode, build: () => ui.block('Spielart', '', h('div', { class: 'sl-picks' }, Object.entries(MODES).map(([id, [name, text]]) =>
        h('button', { type: 'button', class: 'sl-pick', 'aria-pressed': String(s.mode === id), 'data-k': `m${id}`, onclick: () => { sound?.click?.(); change({ mode: id }); } }, svg(MODE_ART[id], '0 0 51 47'), h('span', null, h('b', null, name), h('span', null, text)))))) });
      list.push({ k: 'cats', sig: s.cats, build: () => ui.block('Kategorien', '', h('div', { class: 'sl-chips' }, s.cats.map((c) => h('span', null, c)))) });
    } else if (tab === 'kategorien') list.push({ k: 'packs', sig: s.cats, build: () => packsSection(s) }, { k: 'own', build: () => ui.block('', '', addForm) }, { k: 'all', sig: s.cats, build: () => catsSection(s) });
    else if (tab === 'ablauf') list.push({ k: 'flow', sig: { ...s, cats: 0 }, build: () => flowSection(s) });
    else list.push({ k: 'rules', sig: s.mode, build: () => rulesSection(s) });
    sections(panelBody, list);

    const min = s.mode === 'blitz' ? 3 : MIN_CATS;
    const text = online && connectedCount() < 2 ? 'Es fehlt noch jemand. Teile den Raum mit deinen Leuten.' : s.cats.length < min ? `Wählt mindestens ${min} Kategorien.`
      : summary(s) + (online || !getBest() ? '' : ` · Rekord ${getBest().toLocaleString('de-DE')}`);
    sections(panelFoot, [
      { k: 'i', sig: text, build: () => h('p', null, text) },
      isHost ? { k: 'go', sig: canStart(), build: () => btn('Stifte raus', () => { sound?.click?.(); startGame(); }, 'is-main', { disabled: !canStart(), 'data-k': 'start' }) }
        : { k: 'w', build: () => h('p', { class: 'sl-wait' }, 'Der Gastgeber startet das Spiel.') },
      ...(online && !inGroup(net) && connectedCount() < 12 ? [{ k: 'inv', build: () => btn('Leute einladen', () => root.dispatchEvent(new CustomEvent('spielzone:invite', { bubbles: true }))) }] : []),
    ]);
  }

  function finalView() {
    const list = [...S.roster].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'de'));
    const place = (r) => 1 + list.filter((x) => x.total > r.total).length;
    const top = Math.max(1, list[0]?.total || 1);
    const winners = list.filter((r) => place(r) === 1);
    const total = me()?.total ?? 0;
    const line = !online ? (total > bestAtStart ? `${total} Punkte, neuer Rekord!` : `${total} Punkte. Dein Rekord: ${Math.max(bestAtStart, total)}`)
      : winners.length > 1 ? `Gleichstand: ${winners.map((r) => r.name).join(' und ')}` : winners[0]?.id === selfId ? 'Du baust die höchste Stadt!' : `${winners[0]?.name} baut die höchste Stadt.`;
    const town = [];
    list.slice(0, 6).forEach((r, i) => (i % 2 ? town.unshift(r) : town.push(r)));
    return h('div', null, h('p', { style: 'font-weight:700;font-size:17px' }, line),
      h('div', { class: 'sl-town', 'aria-hidden': 'true' }, town.map((r) => h('div', { class: 'sl-haus', style: `--c:${colorOf(r.id)};--h:${24 + Math.round((r.total / top) * 106)}px;--d:${place(r) * 0.12}s` },
        h('span', null, r.name), h('i'), h('u')))),
      h('ol', { class: 'sl-rank' }, list.map((r) => h('li', { class: online && r.id === selfId ? 'is-self' : '' }, h('b', { class: 'sl-num' }, `${place(r)}.`), h('span', null, online && r.id === selfId ? `${r.name} (Du)` : r.name), h('em'), h('b', { class: 'sl-num' }, r.total.toLocaleString('de-DE'))))),
      S.awards?.length ? h('h3', { style: 'font-size:20px;margin-bottom:9px' }, 'Besondere Verdienste') : null,
      (S.awards || []).map((a) => h('div', { class: 'sl-award' }, h('i', null, icon(a.title.startsWith('Lacher') ? 'laugh' : 'check')), h('div', null, h('b', null, `${a.title}: ${a.name}`), h('small', null, a.text)))));
  }

  /* ---------------------------------------------------------------- table */

  const LETTERS = () => [...(S.settings.hard ? HARD : EASY)];
  const headRow = (title, sub, letter = S.letter) => [letter ? h('div', { class: 'sl-tile' }, letter) : h('span'), h('div', null, h('h3', null, title), (refs.sub = h('p', null, sub))), (refs.time = h('div', { class: 'sl-time' }))];
  const waitNote = (text) => h('p', { class: 'sl-ansage' }, text);

  function wheel() {
    const all = LETTERS();
    const n = all.length;
    const fills = ['#f7c22d', '#fff6dc', '#7cc4ee', '#fff6dc', '#f08a5d', '#fff6dc'];
    const pt = (r, a) => `${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`;
    const w = (Math.PI * 2) / n;
    const parts = all.map((l, i) => {
      const gone = S.used.includes(l) && l !== S.letter;
      const [x, y] = pt(81, i * w).split(' ');
      return `<path d="M100 100L${pt(95, (i - 0.5) * w)}A95 95 0 0 1 ${pt(95, (i + 0.5) * w)}Z" fill="${gone ? '#c9d1bf' : i === n - 1 && n % 2 ? '#a9d97a' : fills[i % 6]}" stroke="#1c3315" stroke-width="1"/><text x="${x}" y="${y}" transform="rotate(${(i * 360) / n} ${x} ${y})" fill="${gone ? '#6d7864' : '#1c3315'}" ${gone ? 'text-decoration="line-through"' : ''}>${l}</text>`;
    }).join('');
    const globe = '<circle cx="100" cy="100" r="62" fill="#2f78c0" stroke="#1c3315" stroke-width="1.5"/><path d="M58 68c14-20 30-24 46-28 10 4 2 12-6 16s4 12-4 18-16 2-20 12 6 18-2 22-20-4-24-14 4-18 10-26ZM118 78c12-8 26-4 36 4 6 14 8 24 2 36-8 14-18 24-28 24s-6-16-14-22-16-10-12-22 8-14 16-20ZM74 132c8-4 20 0 24 10s-2 14-10 14c-10-4-22-16-14-24Z" fill="#a9d14a" stroke="#6f9c1f" stroke-width="1.5"/><ellipse cx="78" cy="66" rx="17" ry="9" fill="#fff" opacity=".25" transform="rotate(-38 78 66)"/>';
    const el = svg(`<circle cx="100" cy="100" r="99" fill="#8a5a22"/><circle cx="100" cy="100" r="96.5" fill="#1c3315"/>${parts}${globe}`, 200, 'sl-wheel');
    return el;
  }
  const pointer = () => { const el = svg('<path d="M12 3h22v30L23 59 12 33Z" fill="#f7b51c"/><path d="M12 33 23 59l11-26-5.5 4-5.5-4-5.5 4Z" fill="#f0d2a0"/><path d="M19.5 50.5 23 59l3.5-8.5Z" fill="#1c3315"/><path d="M12 3h22v7H12Z" fill="#e8879a"/><path d="M12 10h22v4H12Z" fill="#b9c2c9"/><path d="M19 14v20M27 14v20" stroke="#c8900a" stroke-width="2"/>', '0 0 46 62', 'sl-pointer'); return el; };

  /** Turns the wheel. While drawing it runs freely; once the letter is known it rolls out on it. */
  function spin() {
    cancelAnimationFrame(raf);
    let last = performance.now();
    let from = null;
    let tickAt = -1;
    const n = LETTERS().length;
    const el = refs.wheel;
    const frame = (t) => {
      if (destroyed || !el.isConnected) return;
      const dt = Math.min(60, t - last);
      last = t;
      if (paused) { raf = requestAnimationFrame(frame); return; }
      if (S.phase === 'draw') angle -= dt / 1250;
      else if (S.phase === 'reveal') {
        if (from === null) {
          const goal = (n - LETTERS().indexOf(S.letter)) / n;
          from = { a: angle, t, to: Math.floor(angle - 1.2 - goal) + goal };
        }
        const k = Math.min(1, (t - from.t) / (calm() ? 1 : SPIN_MS));
        angle = from.a + (from.to - from.a) * (1 - (1 - k) ** 3);
        if (k === 1 && !refs.stamped) { refs.stamped = true; stampLetter(); }
      }
      el.style.transform = `rotate(${angle * 360}deg)`;
      const step = Math.floor(angle * n);
      if (step !== tickAt) { if (tickAt !== -1) sound?.tone?.(520, 0.02, 'triangle', 0.025); tickAt = step; }
      if (!refs.stamped) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  function stampLetter() {
    refs.box.append(h('div', { class: 'sl-stamp' }, S.letter));
    sound?.powerup?.();
    foot.replaceChildren(waitNote([h('b', null, `Alles mit ${S.letter}!`), S.settings.mode === 'blitz' ? ` ${S.cats.join(', ')}` : ' Gleich geht es los.']));
  }

  const build = {
    wheel() {
      head.replaceChildren(...headRow(`Runde ${S.round} von ${S.rounds}`, 'Der Buchstabe wird gezogen', ''));
      sheet.className = 'sl-sheet is-bare';
      refs.wheel = wheel();
      refs.box = h('div', { class: 'sl-wheelbox' }, refs.wheel, pointer());
      sheet.replaceChildren(refs.box);
      spin();
    },

    fill() {
      head.replaceChildren(...headRow(`Runde ${S.round} von ${S.rounds}`, ''));
      sheet.className = 'sl-sheet is-lined';
      refs.inputs = [];
      refs.fields = [];
      const { cats } = S;
      const grid = h('div', { class: `sl-fields${cats.length < 7 ? ' is-few' : ''}` }, cats.map((cat, i) => {
        const input = h('input', {
          type: 'text', maxlength: MAX_ANSWER, placeholder: `${S.letter} …`, 'aria-label': cat, name: `sl-feld-${i}`,
          autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: i === cats.length - 1 ? 'done' : 'next',
          oninput: (e) => onType(i, e.target.value),
          onkeydown: (e) => {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            const open = [...cats.keys()].map((k) => (i + 1 + k) % cats.length).find((k) => !isValid(mine.values[k]?.trim(), S.letter));
            if (open != null) refs.inputs[open].focus({ preventScroll: true });
            else if (!touch) refs.stop?.focus();
            else e.target.blur();
          },
        });
        input.value = mine.values[i] || '';
        const mark = h('em');
        const field = h('label', { class: 'sl-field' }, h('span', null, cat, mark), input);
        refs.inputs.push(input);
        refs.fields.push({ field, mark, state: '' });
        return field;
      }));
      refs.alert = h('div', { class: 'sl-alert', role: 'alert', hidden: true });
      sheet.replaceChildren(refs.alert, grid);
      refs.stop = btn('Stopp!', pressStop, 'is-stop');
      foot.replaceChildren(refs.stop);
      if (!touch) refs.inputs[0]?.focus({ preventScroll: true });
    },

    watch() {
      head.replaceChildren(...headRow(`Runde ${S.round} von ${S.rounds}`, 'Du schaust zu'));
      sheet.className = 'sl-sheet is-bare';
      sheet.replaceChildren(waitNote('Die anderen schreiben gerade. Ab der nächsten Runde bist du dabei.'));
      foot.replaceChildren();
    },

    review() {
      head.replaceChildren(...headRow('Prüfen', ''));
      sheet.className = 'sl-sheet';
      page = 0;
      foot.replaceChildren();
    },

    result() {
      const own = S.result?.[selfId];
      head.replaceChildren(...headRow(`Runde ${S.round} von ${S.rounds}`, own ? `${own.sum} Punkte für dich${own.bonus ? `, davon ${own.bonus} fürs Tempo` : ''}` : 'Du hast zugeschaut'));
      sheet.className = 'sl-sheet';
      const list = [...S.roster].sort((a, b) => b.total - a.total);
      sheet.replaceChildren(h('div', { class: 'sl-pad' },
        online ? h('ol', { class: 'sl-rank' }, list.map((r) => h('li', { class: r.id === selfId ? 'is-self' : '' }, h('b', { class: 'sl-num' }, `${1 + list.filter((x) => x.total > r.total).length}.`), h('span', null, r.id === selfId ? `${r.name} (Du)` : r.name), h('em', null, S.result[r.id] ? `+${S.result[r.id].sum}` : ''), h('b', { class: 'sl-num' }, String(r.total))))) : null,
        own ? h('table', { class: 'sl-tabelle' }, h('caption', { style: 'padding:0 0 6px' }, 'Dein Blatt'), h('tbody', null, S.cats.map((cat, c) => h('tr', null, h('th', null, cat), h('td', null, S.answers[selfId][c] || 'leer'), h('td', { class: 'z sl-num' }, String(own.points[c])))))) : null));
      foot.replaceChildren(isHost ? btn(S.round < S.rounds ? 'Nächste Runde' : 'Zum Schlussbericht', () => { sound?.click?.(); advance(); }, 'is-main') : waitNote('Der Gastgeber blättert gleich um.'));
    },

    word() {
      head.replaceChildren(...headRow(`Duell ${S.round} von ${S.rounds}`, '', ''));
      sheet.className = 'sl-sheet is-bare';
      refs.info = h('p', { hidden: true });
      sheet.replaceChildren(h('div', { class: 'sl-duel' }, h('div', { class: 'sl-tile' }, S.letter), h('h2', null, S.cats[0]), refs.info));
      const input = h('input', { type: 'text', maxlength: MAX_ANSWER, 'aria-label': S.cats[0], placeholder: `${S.letter} …`, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'send', oninput: () => { mine.err = ''; refs.err.hidden = true; } });
      refs.word = input;
      refs.err = h('p', { class: 'sl-err', role: 'alert', hidden: true });
      refs.form = h('form', { class: 'sl-say', onsubmit: (e) => {
        e.preventDefault();
        const word = input.value.trim();
        if (!word || S.phase !== 'word') return;
        if (!isValid(word, S.letter)) { mine.err = `Das Wort muss mit ${S.letter} anfangen`; sound?.hit?.(); return render(); }
        if (isHost) applyWord(selfId, word);
        else { mine.word = word; toHost('sl:word', { ...stamp(), word }); }
      } }, input, h('button', { type: 'submit', 'aria-label': 'Abschicken', onpointerdown: (e) => e.preventDefault() }, icon('check')));
      foot.replaceChildren(...(me()?.inRound ? [refs.err, refs.form] : [waitNote('Du schaust zu und bist gleich dabei.')]));
      input.focus({ preventScroll: true }); // the field is there before the clock starts, so the keyboard is up in time
    },
  };

  function answersList(c, isDuel) {
    const ids = isDuel ? S.order.map((o) => o.id) : S.roster.filter((r) => r.inRound).map((r) => r.id);
    const vs = S.roster.filter((r) => r.inRound && r.connected !== false).map((r) => r.id);
    const player = Boolean(me()?.inRound);
    const points = isDuel ? scoreDuel({ order: S.order, votes: S.votes, voters: vs, solo: !online })
      : scoreRound({ cats: S.cats, letter: S.letter, ids: S.roster.filter((r) => r.inRound).map((r) => r.id), answers: S.answers, votes: S.votes, voters: vs });
    const row = (id, i) => {
      const word = S.answers[id]?.[c] || '';
      const valid = isValid(word, S.letter);
      const v = valid ? verdict(S.votes, c, id, vs) : 'none';
      const p = isDuel ? points[id] ?? 0 : points[id][c];
      const key = `${c}:${id}`;
      const doubts = (S.votes[key] || []).filter((x) => vs.includes(x) && x !== id).length;
      const laughs = (S.laughs[key] || []).length;
      const own = id === selfId;
      const state = v === 'out' ? 'gestrichen' : v === 'half' ? 'zählt nur halb' : !valid && word ? `beginnt nicht mit ${S.letter}` : doubts ? `${doubts} ${doubts === 1 ? 'zweifelt' : 'zweifeln'}` : laughs && own ? `${laughs} ${laughs === 1 ? 'Lacher' : 'Lacher'}` : '';
      return {
        k: id, sig: [c, word, v, p, doubts, laughs, (S.votes[key] || []).includes(selfId), (S.laughs[key] || []).includes(selfId), nameOf(id)],
        build: () => {
          const li = h('li', { class: v === 'out' ? 'is-out' : v === 'none' ? 'is-none' : '', style: `--d:${i * 0.05}s` },
            h('div', null, h('small', null, online ? nameOf(id) : '', online && state ? ' · ' : '', state), h('b', { class: 'w' }, word || 'leer')),
            h('span', { class: `p is-${p}` }, String(p)));
          if (valid && player) {
            const doubted = (S.votes[key] || []).includes(selfId);
            li.append(h('div', { class: 'v' },
              h('button', { type: 'button', class: 'd', 'aria-pressed': String(doubted), 'data-k': `d${id}`, onclick: () => vote(c, id, 'doubt') }, icon(own ? 'no' : 'doubt'), own ? 'Selbst streichen' : 'Zweifel'),
              own ? null : h('button', { type: 'button', class: 'l', 'aria-pressed': String((S.laughs[key] || []).includes(selfId)), 'data-k': `l${id}`, onclick: () => vote(c, id, 'laugh') }, icon('laugh'), laughs ? `Lacher ${laughs}` : 'Lacher')));
          }
          return li;
        },
      };
    };
    return ids.map(row);
  }
  /** Entry animations run once per page, not after every vote. */
  function fillAnswers(ul, rows, key) {
    const fresh = ul.dataset.page !== key;
    if (fresh) { ul.replaceChildren(); ul.dataset.page = key; sheet.scrollTop = 0; }
    sections(ul, rows);
    if (!fresh) for (const li of ul.children) li.style.animation = 'none';
  }

  const update = {
    wheel() {
      const mineTurn = S.wheelBy === selfId;
      if (refs.stamped) return;
      if (S.phase === 'draw') {
        sections(foot, [mineTurn ? { k: 'stop', build: () => btn('Stopp!', () => { sound?.place?.(); if (isHost) stopWheel(selfId); else toHost('sl:wheel', stamp()); }, 'is-stop') }
          : { k: 'w', sig: nameOf(S.wheelBy), build: () => waitNote(`${nameOf(S.wheelBy)} stoppt das Rad.`) }]);
        setText(refs.sub, mineTurn ? 'Halte das Rad an, wann du willst' : 'Gleich steht der Buchstabe fest');
      } else sections(foot, [{ k: 'r', build: () => waitNote('Es rollt aus …') }]);
    },
    fill() { updateFill(); updateClock(); },
    watch: () => updateClock(),
    review() {
      const isDuel = S.phase === 'check';
      const n = S.cats.length;
      page = Math.min(page, n - 1);
      const player = Boolean(me()?.inRound);
      const done = S.roster.filter((r) => r.inRound && r.connected !== false);
      const readyN = done.filter((r) => S.ready.includes(r.id)).length;
      const isReady = S.ready.includes(selfId);
      setText(refs.sub, !online ? 'Ehrlich bleiben: streich, was nicht gilt' : player ? 'Tippe auf Zweifel, wenn etwas nicht gilt' : 'Du schaust zu');
      if (!refs.list) {
        refs.cat = h('div', { class: 'sl-cat' });
        refs.dots = h('div', { class: 'sl-dots' });
        refs.list = h('ul', { class: 'sl-answers' });
        sheet.replaceChildren(refs.cat, refs.dots, refs.list);
      }
      sections(refs.cat, [{ k: 'c', sig: page, build: () => h('h2', null, S.cats[page]) }, { k: 'n', sig: page, build: () => h('small', null, n > 1 ? `${page + 1} von ${n}` : '') }]);
      sections(refs.dots, n > 1 ? S.cats.map((_, i) => ({ k: i, sig: i <= page, build: () => h('i', { class: i <= page ? 'on' : '' }) })) : []);
      const rows = answersList(page, isDuel);
      fillAnswers(refs.list, rows.length ? rows : [{ k: 'no', build: () => h('li', { class: 'is-none' }, h('b', { class: 'w' }, 'Niemandem fiel etwas ein.')) }], `${S.round}:${page}`);
      const last = page === n - 1;
      const go = (d) => { page += d; sound?.card?.(); render(); };
      const nextLabel = !last ? 'Weiter' : !online ? 'Auswerten' : isReady ? `Warte auf die anderen, ${readyN} von ${done.length}` : `Fertig geprüft, ${readyN} von ${done.length}`;
      sections(foot, [
        { k: 'nav', sig: [page, nextLabel, player, isReady], build: () => h('div', { class: page ? 'sl-nav' : '', style: page ? '' : 'display:grid' },
          page ? btn('Zurück', () => go(-1)) : null,
          !last || player ? btn(nextLabel, () => (last ? setReady(!isReady) : go(1)), isReady && last ? '' : 'is-main', { 'data-k': 'next' }) : waitNote('Die anderen prüfen noch.')) },
        ...(online && isHost && last && !isDuel && isReady ? [{ k: 'force', build: () => btn('Jetzt werten', finishRound) }] : []),
      ]);
    },
    word() {
      const own = S.roster.find((r) => r.id === selfId)?.done;
      const n = S.roster.filter((r) => r.done).length;
      setText(refs.sub, S.phase === 'show' ? 'Achtung, fertig …' : 'Los!');
      refs.info.hidden = S.phase === 'show' || (!n && !own);
      refs.info.className = own ? 'is-good' : '';
      setText(refs.info, own ? 'Dein Wort steht!' : n === 1 ? 'Eine Person hat schon etwas' : `${n} haben schon etwas`);
      if (refs.form) {
        refs.form.hidden = Boolean(own);
        refs.form.querySelector('button').disabled = S.phase === 'show';
        refs.err.hidden = !mine.err || Boolean(own);
        setText(refs.err, mine.err);
      }
      if (own && !refs.sent) { refs.sent = true; sound?.score?.(); }
      updateClock();
    },
  };

  function updateFill() {
    if (!refs.inputs) return;
    const off = locked();
    let filled = 0;
    refs.inputs.forEach((input, i) => {
      const value = (mine.values[i] || '').trim();
      const ok = isValid(value, S.letter);
      const bad = !ok && value.length > 0 && !isValid(`${value}a`, S.letter) && !/^(d|de|der|di|die|da|das|e|ei|ein|eine)$/i.test(value);
      if (ok) filled++;
      const f = refs.fields[i];
      const state = ok ? 'is-ok' : bad ? 'is-bad' : '';
      if (f.state !== state) {
        f.state = state;
        f.field.className = `sl-field ${state}`;
        f.mark.replaceChildren(...(ok ? [icon('check')] : bad ? [`nicht mit ${S.letter}`] : []));
      }
      if (input.disabled !== off) input.disabled = off;
    });
    const total = S.cats.length;
    const noStop = online && !S.settings.stop && S.settings.mode === 'klassisch';
    const ready = filled === total && !off && !S.stopBy && !noStop;
    setText(refs.sub, `${filled} von ${total} ausgefüllt`);
    refs.stop.disabled = !ready;
    setText(refs.stop, ready ? 'Stopp!' : S.stopBy === selfId ? 'Du hast Stopp gerufen' : off ? 'Abgegeben' : S.stopBy ? 'Schnell noch zu Ende schreiben!' : noStop ? (filled === total ? 'Alles voll, prüf nochmal' : `Noch ${total - filled} offen`)
      : `Noch ${total - filled} ${total - filled === 1 ? 'Feld' : 'Felder'} bis zum Stopp`);
  }

  function updateClock() {
    if (!S || !refs.time) return;
    const shown = S.phase === 'collect' ? 0 : isHost ? G.left : Math.max(0, deadline - performance.now());
    const on = ['fill', 'collect', 'word'].includes(S.phase) || (S.phase === 'check' && online);
    setText(refs.time, on ? (S.phase === 'fill' || S.phase === 'collect' ? clock(shown) : String(Math.ceil(shown / 1000))) : '');
    const low = on && S.phase !== 'check' && (shown <= (S.phase === 'word' ? 5000 : 10000) || Boolean(S.stopBy));
    refs.time.classList.toggle('is-low', low);
    const second = Math.ceil(shown / 1000);
    if (second !== lastSecond) {
      lastSecond = second;
      if (on && S.phase !== 'check' && second > 0 && second <= 5) sound?.tone?.(880, 0.05, 'triangle', 0.05);
    }
    if (refs.alert) {
      refs.alert.hidden = !S.stopBy && S.phase !== 'collect';
      if (S.phase === 'collect') setText(refs.alert, 'Stifte weg!');
      else if (S.stopBy) setText(refs.alert, `${S.stopBy === selfId ? 'Du rufst' : `${nameOf(S.stopBy)} ruft`} Stopp! Noch ${second} s`);
    }
  }

  function renderPeople() {
    const lead = Math.max(1, ...S.roster.map((r) => r.total));
    const writing = ['fill', 'collect'].includes(S.phase);
    people.hidden = !online;
    if (!online) return;
    sections(people, S.roster.map((r) => {
      const marks = writing ? r.filled : S.phase === 'word' || S.phase === 'review' || S.phase === 'check' ? (r.done || S.ready.includes(r.id) ? 1 : 0) : -1;
      const n = writing ? S.cats.length : 1;
      return { k: r.id, sig: [r.name, r.total, r.connected, marks, n, r.total === lead], build: () => h('li', { style: `--c:${colorOf(r.id)}`, class: `${r.id === selfId ? 'is-self' : ''}${r.connected ? '' : ' is-off'}${r.total === lead ? ' is-lead' : ''}`, title: r.connected ? r.name : `${r.name}, getrennt` },
        h('span', { class: 'n' }, r.name), h('b', { class: 'sl-num' }, String(r.total)), h('span', { class: 'm' }, marks < 0 ? null : Array.from({ length: n }, (_, i) => h('i', { class: i < marks ? 'on' : '' })))) };
    }));
  }

  function screenKey() {
    if (!S || S.phase === 'lobby' || S.phase === 'final') return `setup:${S?.phase}:${S?.gid ?? ''}`;
    const id = `${S.gid}:${S.round}`;
    if (S.phase === 'draw' || S.phase === 'reveal') return `wheel:${id}`;
    if (S.phase === 'fill' || S.phase === 'collect') return `${me()?.inRound ? 'fill' : 'watch'}:${id}`;
    if (S.phase === 'show' || S.phase === 'word') return `word:${id}`;
    if (S.phase === 'review' || S.phase === 'check') return `review:${id}`;
    return `${S.phase}:${id}`;
  }

  function render() {
    if (destroyed) return;
    const key = screenKey();
    const kind = key.split(':')[0];
    if (S?.round && mine.key !== `${S.gid}:${S.round}`) mine = blank(`${S.gid}:${S.round}`, S.cats.length);
    const fresh = key !== screen;
    if (fresh) {
      screen = key;
      refs = {};
      cancelAnimationFrame(raf);
      setup.hidden = kind !== 'setup';
      play.hidden = kind === 'setup';
      sheet.scrollTop = 0;
      if (kind !== 'setup') { foot.replaceChildren(); build[kind](); }
      else panelBody.scrollTop = 0;
      if (kind === 'wheel' || kind === 'word') onScore(me()?.total || 0);
      if (kind === 'review') sound?.card?.();
      if (kind === 'result') { sound?.score?.(); if (me()) onScore(me().total); }
      if (S?.phase === 'final') {
        sound?.powerup?.();
        if (me()) onScore(me().total);
        confetti(root, COLORS, 'sl-konf');
      }
    }
    if (kind === 'setup') return renderSetup();
    if (S.stopBy && refs.stopSeen !== S.stopBy && ['fill', 'watch'].includes(kind)) { refs.stopSeen = S.stopBy; sound?.hit?.(); }
    renderPeople();
    update[kind]?.();
  }

  /* ---------------------------------------------------------------- network */

  const matches = (d) => d && typeof d === 'object' && d.gid === G.gid && d.round === G.round;
  if (online && isHost) {
    const on = (type, fn) => offs.push(net.on(type, (d, from) => { if (matches(d)) fn(d, from); }));
    offs.push(net.on('sl:sync', (_, from) => {
      const data = view();
      if (G.answers[from] && ['fill', 'collect'].includes(G.phase)) data.mine = { values: G.answers[from], final: Boolean(G.final[from]) };
      net.send('sl:state', data, from);
    }));
    on('sl:draft', (d, from) => applyDraft(from, d.answers, d.final === true));
    on('sl:stop', (d, from) => applyStop(from, d.answers));
    on('sl:wheel', (_, from) => stopWheel(from));
    on('sl:word', (d, from) => applyWord(from, d.word));
    on('sl:vote', (d, from) => applyVote(from, d.cat, d.author, d.on === true, d.kind));
    on('sl:ready', (d, from) => applyReady(from, d.value === true));
  } else if (online) {
    offs.push(net.on('sl:err', (d, from) => {
      if (from !== hostId() || d?.gid !== S?.gid || d.round !== S.round) return;
      mine.err = String(d.err).slice(0, 80);
      sound?.hit?.();
      render();
    }), net.on('sl:state', (d, from) => {
      if (from !== hostId() || !d || typeof d !== 'object' || !d.settings || !Array.isArray(d.roster)) return;
      lastStateAt = performance.now();
      deadline = lastStateAt + (Number(d.left) || 0);
      const { mine: restored, ...state } = d;
      S = state;
      render();
      // After a reload the host hands back what was already written
      if (restored && Array.isArray(restored.values) && ['fill', 'collect'].includes(S.phase) && mine.values.every((v) => !v)) restoreMine(restored);
      if (S.phase === 'collect' && me()?.inRound && S.stopBy !== selfId) lockSheet();
    }));
  }
  function restoreMine({ values, final }) {
    mine.values = S.cats.map((_, i) => clean(values[i], MAX_ANSWER));
    mine.typed = true;
    if (final) mine.locked = true;
    refs.inputs?.forEach((input, i) => { input.value = mine.values[i]; });
    render();
  }

  if (online) offs.push(net.onPlayers(() => {
    if (isHost) {
      publish();
      checkCollect();
      checkWords();
      checkReady();
    } else {
      render();
      // net drops sends while reconnecting; this fires again after a rejoin, so hand the sheet in once more
      if (['fill', 'collect'].includes(S?.phase) && mine.typed) {
        if (mine.locked) sendSheet(true);
        else mine.dirty = true;
      }
    }
  }));

  /* ---------------------------------------------------------------- clock, layout */

  function tick(dt) {
    if (online) goneEl.hidden = isHost || players().find((p) => p.isHost)?.connected !== false;
    if (paused) return;
    const now = performance.now();
    if (isHost) {
      if (['draw', 'reveal', 'fill', 'collect', 'show', 'word', 'check'].includes(G.phase) && !(G.phase === 'check' && !online)) {
        G.left -= dt;
        if (G.left <= 0) ({ draw: () => stopWheel(), reveal: startWriting, fill: endWriting, collect: () => { G.phase = 'review'; G.left = 0; publish(true); }, show: startWriting, word: endWords, check: finishRound })[G.phase]();
      }
      if (online) {
        // Heartbeat: repairs missed messages and keeps the guests' clocks in step
        if (now - lastSent > 3000) { dirty = true; saveTable(); }
        if (dirty && now - lastSent > 300) send();
      }
    } else {
      if (now - lastSyncAt > 1000 && (!S || now - lastStateAt > 8000)) {
        lastSyncAt = now;
        toHost('sl:sync', {});
      }
      if (S?.phase === 'fill' && me()?.inRound) {
        if (now >= deadline && S.stopBy !== selfId) { lockSheet(); updateFill(); } else if (mine.dirty && now - mine.sentAt > 700) sendSheet(false);
      }
    }
    updateClock();
  }

  const kb = keyboard(container, root, null);
  function layout() {
    const w = container.clientWidth;
    const hgt = container.clientHeight;
    if (!w || kb.isOpen() || (touch && kb.field())) return;
    const flat = hgt < 520 && w >= 600;
    root.classList.toggle('is-flat', flat);
    root.classList.toggle('is-tall', !flat && w < 760);
  }
  const observer = new ResizeObserver(() => { layout(); kb.fit(); });
  observer.observe(container);
  const onLeave = () => { if (isHost && G.round) saveTable(); };
  const onVisible = () => { if (!document.hidden && online && !isHost) toHost('sl:sync', {}); };
  window.addEventListener('pagehide', onLeave);
  document.addEventListener('visibilitychange', onVisible);
  offs.push(() => observer.disconnect(), kb.destroy, ticker(tick, 100), () => window.removeEventListener('pagehide', onLeave), () => document.removeEventListener('visibilitychange', onVisible));

  layout();
  if (isHost) {
    const saved = online && table.load();
    if (saved) {
      Object.assign(G, saved, { settings: cleanSettings(saved.settings) });
      publish(true);
      if (['fill', 'collect'].includes(G.phase) && G.answers[selfId]) restoreMine({ values: G.answers[selfId], final: Boolean(G.final[selfId]) });
    } else publish(true);
  } else {
    render();
    lastSyncAt = performance.now();
    toHost('sl:sync', {});
  }

  return {
    restart() {
      if (!isHost) return;
      paused = false;
      root.inert = false;
      mine.key = '';
      toLobby();
    },
    setPaused(value) {
      if (online || destroyed) return;
      paused = Boolean(value);
      if (paused && root.contains(document.activeElement)) document.activeElement.blur();
      root.inert = paused;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      offs.forEach((off) => off?.());
      table.clear();
      root.remove();
    },
    debug: () => ({ G, S, mine, page }),
  };
}
