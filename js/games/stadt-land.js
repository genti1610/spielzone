// Stadt Land Fluss — the paper game for a room (host authoritative), solo practice against the clock offline.
// DOM form instead of a canvas: the on-screen keyboard needs real inputs.

const STORE = 'spielzone_stadtland';
const PRESETS = ['Stadt', 'Land', 'Fluss', 'Name', 'Tier', 'Beruf', 'Pflanze', 'Essen & Trinken', 'Gegenstand', 'Film & Serie', 'Sportart', 'Berühmtheit', 'Marke', 'Farbe'];
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWZ'; // no Q, X, Y
const TIMES = [60, 120, 180, 300];
const MIN_CATS = 2;
const MAX_CATS = 12;
const MAX_ROUNDS = 10;
const MAX_ANSWER = 32;
const MAX_CAT_NAME = 24;
const REVEAL_MS = 2800;
const SPIN_MS = 1600;
const STOP_MS = 5000;
const COLLECT_MS = 2500;

/* ---------- pure rules ---------- */

const clean = (v, max) =>
  typeof v === 'string'
    ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').slice(0, max)
    : '';

// "Ägypten" counts for A, "Ökonom" for O. A lone letter is not a word.
function isValid(answer, letter) {
  const chars = String(answer || '').normalize('NFD').match(/[\p{L}\p{N}]/gu);
  return !!chars && chars.length >= 2 && chars[0].toUpperCase() === letter;
}

// "New-York", "new york" and "Newyork" are the same answer, so are "Köln" and "Koeln".
function sameKey(answer) {
  return String(answer)
    .normalize('NFC')
    .toLocaleLowerCase('de')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

// Struck out when most of the others doubt it. Solo: the player's own strike decides.
function isStruck(votes, cat, author, voters, solo) {
  const list = votes[`${cat}:${author}`] || [];
  if (solo) return list.includes(author);
  const others = voters.filter((id) => id !== author);
  const n = list.filter((id) => others.includes(id)).length;
  return others.length > 0 && n * 2 > others.length;
}

// Classic scoring per category: 20 only answer, 10 unique, 5 shared, 0 otherwise.
// With a single participant every accepted answer is simply worth 10.
function scoreRound({ cats, letter, ids, answers, votes, voters, solo }) {
  const points = {};
  for (const id of ids) points[id] = cats.map(() => 0);
  for (let c = 0; c < cats.length; c++) {
    const ok = ids.filter((id) => isValid(answers[id]?.[c], letter) && !isStruck(votes, c, id, voters, solo));
    const count = new Map();
    for (const id of ok) {
      const k = sameKey(answers[id][c]);
      count.set(k, (count.get(k) || 0) + 1);
    }
    for (const id of ok) {
      if (ids.length === 1) points[id][c] = 10;
      else if (ok.length === 1) points[id][c] = 20;
      else points[id][c] = count.get(sameKey(answers[id][c])) > 1 ? 5 : 10;
    }
  }
  return points;
}

function loadSettings() {
  const s = { cats: PRESETS.slice(0, 6), rounds: 5, seconds: 180 };
  try {
    const raw = JSON.parse(localStorage.getItem(STORE));
    if (raw && Array.isArray(raw.cats)) {
      const cats = [...new Set(raw.cats.map((c) => clean(c, MAX_CAT_NAME).trim()).filter(Boolean))].slice(0, MAX_CATS);
      if (cats.length >= MIN_CATS) s.cats = cats;
    }
    if (Number.isInteger(raw?.rounds) && raw.rounds >= 1 && raw.rounds <= MAX_ROUNDS) s.rounds = raw.rounds;
    if (TIMES.includes(raw?.seconds)) s.seconds = raw.seconds;
  } catch {
    // defaults
  }
  return s;
}

const clockText = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Every string child becomes a text node, so player text can never turn into markup.
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

const setText = (el, text) => {
  if (el && el.textContent !== text) el.textContent = text;
};

const CSS = `
.sl{position:absolute;inset:0;box-sizing:border-box;display:flex;justify-content:center;color:var(--text,#eef0f5);font:400 15px/1.35 var(--font,system-ui,sans-serif);text-align:left}
.sl *{box-sizing:border-box}
.sl-frame{display:flex;flex-direction:column;width:100%;max-width:640px;height:100%;min-height:0}
.sl-head{flex:none;padding:6px 8px 8px}
.sl-head:empty{display:none}
.sl-body{flex:1 1 0;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding:4px 8px 12px}
.sl-foot{flex:none;display:flex;gap:8px;align-items:center;padding:8px;border-top:1px solid var(--hairline,rgba(238,240,245,.08))}
.sl-foot:empty{display:none}
.sl-btn{min-height:44px;padding:8px 14px;border-radius:8px;border:1px solid var(--hairline-strong,rgba(238,240,245,.15));background:var(--raised,#20232a);color:inherit;font:500 15px/1.2 var(--font,system-ui,sans-serif);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 2px 0 #07080a}
.sl-btn:active:not(:disabled){transform:translateY(1px);box-shadow:none}
.sl-btn:focus-visible,.sl-row:focus-visible,.sl-chip:focus-visible{outline:2px solid var(--accent,#56c2f0);outline-offset:1px}
.sl-btn:disabled{color:var(--text-muted,#7c8291);cursor:default}
.sl-primary{flex:1;background:var(--accent,#56c2f0);border-color:transparent;color:var(--accent-ink,#07131a);font-weight:600}
.sl-primary:disabled{background:var(--raised,#20232a);border-color:var(--hairline,rgba(238,240,245,.08))}
.sl-note{margin:0;color:var(--text-secondary,#a1a6b3);font-size:13px}
.sl-wait{flex:1;text-align:center;min-height:28px;display:flex;align-items:center;justify-content:center}
.sl-h{margin:14px 0 8px;font-size:12px;font-weight:600;color:var(--text-secondary,#a1a6b3);display:flex;justify-content:space-between;gap:8px}
.sl-h:first-child{margin-top:2px}
.sl-chips{display:flex;flex-wrap:wrap;gap:8px}
.sl-chip{min-height:40px;max-width:100%;padding:6px 12px;border-radius:8px;border:1px solid var(--hairline-strong,rgba(238,240,245,.15));background:var(--card,#17191e);color:var(--text-secondary,#a1a6b3);font:500 14px/1.2 var(--font,system-ui,sans-serif);overflow-wrap:anywhere;touch-action:manipulation;cursor:pointer;-webkit-tap-highlight-color:transparent}
span.sl-chip{display:inline-flex;align-items:center;cursor:default}
.sl-chip[aria-pressed="true"],.sl-chip.is-on{border-color:var(--accent,#56c2f0);color:var(--text,#eef0f5);background:#15232c}
.sl-chip.is-off{opacity:.45}
.sl-add{display:flex;gap:8px;margin-top:10px}
.sl-add input{flex:1;min-width:0}
.sl input{min-height:44px;width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--hairline-strong,rgba(238,240,245,.15));background:#0b0c0e;color:var(--text,#eef0f5);font:500 16px/1.2 var(--font,system-ui,sans-serif);-webkit-user-select:text;user-select:text;box-shadow:inset 0 2px 6px rgba(0,0,0,.5)}
.sl input::placeholder{color:var(--text-muted,#7c8291);font-weight:400}
.sl input:focus{outline:none;border-color:var(--accent,#56c2f0)}
.sl input:disabled{opacity:.6}
.sl-opts{display:flex;flex-wrap:wrap;gap:0 24px}
.sl-opts .sl-h:first-child{margin-top:14px}
.sl-seg{display:flex;gap:6px;align-items:center}
.sl-seg .sl-btn{min-width:48px;padding:6px 10px}
.sl-seg .sl-btn[aria-pressed="true"]{border-color:var(--accent,#56c2f0);background:#15232c}
.sl-num{min-width:34px;text-align:center;font:600 20px var(--mono,ui-monospace,monospace)}
.sl-center{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}
.sl-tile{display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:10px;background:linear-gradient(#2a2e37,#1a1d23);border:1px solid var(--hairline-strong,rgba(238,240,245,.15));box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 3px 0 #07080a;font:700 28px/1 var(--mono,ui-monospace,monospace);color:var(--text,#eef0f5)}
.sl-tile.is-big{width:148px;height:148px;border-radius:24px;font-size:92px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 7px 0 #07080a}
.sl-tile.is-set{color:var(--accent,#56c2f0);border-color:var(--accent,#56c2f0)}
.sl-bar{display:flex;align-items:center;gap:12px}
.sl-bar-main{flex:1;min-width:0}
.sl-bar-title{font-weight:600}
.sl-clock{font:600 24px var(--mono,ui-monospace,monospace);font-variant-numeric:tabular-nums}
.sl-clock.is-low{color:var(--danger,#e5484d)}
.sl-track{height:3px;margin-top:8px;border-radius:2px;background:var(--raised,#20232a);overflow:hidden}
.sl-track i{display:block;height:100%;background:var(--accent,#56c2f0)}
.sl-track.is-low i{background:var(--danger,#e5484d)}
.sl-alert{margin-top:8px;padding:8px 12px;border-radius:8px;border:1px solid var(--danger,#e5484d);background:#2a1416;font-weight:600;overflow-wrap:anywhere}
.sl-fields{display:grid;grid-template-columns:1fr;gap:10px}
.sl-field{display:block;min-width:0}
.sl-label{display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;font-size:13px;color:var(--text-secondary,#a1a6b3)}
.sl-label span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sl-mark{flex:none;font-size:12px}
.sl-field.is-ok input{border-color:rgba(76,195,138,.6)}
.sl-field.is-ok .sl-mark{color:var(--positive,#4cc38a)}
.sl-field.is-bad input{border-color:rgba(229,72,77,.7)}
.sl-field.is-bad .sl-mark{color:var(--danger,#e5484d)}
.sl-group{margin-bottom:14px}
.sl-rows{display:grid;gap:6px}
.sl-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:10px;width:100%;min-height:48px;padding:5px 10px;border-radius:8px;border:1px solid var(--hairline,rgba(238,240,245,.08));background:var(--card,#17191e);color:inherit;font:inherit;text-align:left;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button.sl-row{cursor:pointer}
.sl-who{display:block;font-size:12px;color:var(--text-muted,#7c8291);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sl-word{display:block;font-weight:600;overflow-wrap:anywhere}
.sl-tag{font-size:12px;color:var(--text-secondary,#a1a6b3);white-space:nowrap}
.sl-pts{min-width:30px;text-align:right;font:600 16px var(--mono,ui-monospace,monospace)}
.sl-row[aria-pressed="true"]{border-color:var(--danger,#e5484d)}
.sl-row[aria-pressed="true"] .sl-tag{color:var(--danger,#e5484d)}
.sl-row.is-struck .sl-word{text-decoration:line-through;color:var(--text-muted,#7c8291)}
.sl-row.is-none .sl-word,.sl-row.is-none .sl-pts{color:var(--text-muted,#7c8291)}
.sl-rank{display:grid;grid-template-columns:28px minmax(0,1fr) auto 56px;align-items:center;gap:10px;min-height:44px;padding:4px 10px;border-radius:8px;background:var(--card,#17191e);border:1px solid var(--hairline,rgba(238,240,245,.08));margin-bottom:6px}
.sl-rank.is-me{border-color:var(--hairline-strong,rgba(238,240,245,.15));background:var(--raised,#20232a)}
.sl-rank.is-first{border-color:var(--accent,#56c2f0)}
.sl-rank b{font:600 17px var(--mono,ui-monospace,monospace);text-align:right}
.sl-rank .sl-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sl-gone{margin:0 0 8px;padding:8px 12px;border-radius:8px;border:1px solid var(--danger,#e5484d);font-size:13px}
@container (min-width:600px){.sl-fields{grid-template-columns:1fr 1fr;column-gap:14px}}
.sl.is-kb .sl-head{padding:2px 8px 4px}
.sl.is-kb .sl-head .sl-tile{width:36px;height:36px;font-size:22px}
.sl.is-kb .sl-track{margin-top:4px}
.sl.is-kb .sl-alert{margin-top:4px;padding:4px 10px}
.sl.is-kb .sl-fields{gap:6px}
.sl.is-kb .sl-foot{padding:4px 8px 6px}
.sl.is-kb .sl-foot .sl-btn{min-height:40px}
@container (max-height:380px){.sl-tile.is-big{width:96px;height:96px;font-size:60px}.sl-center{gap:8px}}
`;

export function mountStadtLand(container, { onScore = () => {}, getBest = () => 0, sound, net } = {}) {
  const online = !!net;
  const isHost = !online || net.isHost;
  const selfId = online ? net.selfId : 'me';
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  const players = () => (online ? net.players() : [{ id: 'me', name: 'Du', isHost: true, connected: true }]);
  const hostId = () => players().find((p) => p.isHost)?.id;
  const isConnected = (id) => players().some((p) => p.id === id && p.connected !== false);

  let destroyed = false;
  let paused = false;
  let lastTick = performance.now();

  // Host state (authoritative). Guests only ever hold the view `S`.
  const G = {
    gid: '', phase: 'lobby', settings: loadSettings(), round: 0, letter: '', used: [], left: 0,
    stopBy: null, stopLeft: 0, roster: [], answers: {}, final: {}, votes: {}, ready: [], result: null,
  };
  let S = null;
  let dirty = false;
  let lastSent = 0;
  let lastStateAt = 0;
  let lastSyncAt = -1e9;
  let deadline = 0;

  // This player's own sheet for the current round
  let mine = { key: '', values: [], locked: false, typed: false, dirty: false, sentAt: 0, stopAt: -1e9 };

  let screen = '';
  let ui = {}; // element refs of the current screen
  let bestAtStart = getBest() || 0;
  let lastSecond = -1;

  const root = h('div', { class: 'sl' });
  const head = h('div', { class: 'sl-head' });
  const body = h('div', { class: 'sl-body' });
  const foot = h('div', { class: 'sl-foot' });
  root.append(h('style', null, CSS), h('div', { class: 'sl-frame' }, head, body, foot));
  container.appendChild(root);

  // A tap on a footer button must not close the keyboard first: the layout would jump and eat the click.
  foot.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  // Keep the long-press paste menu on text fields.
  root.addEventListener('contextmenu', (e) => {
    if (e.target.tagName === 'INPUT') e.stopPropagation();
  });

  /* ---------- on-screen keyboard ---------- */

  const vv = window.visualViewport;
  const typing = () => root.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';

  // The keyboard covers the page without resizing it: shrink the game to what is still visible.
  function fitViewport() {
    if (!vv) return false;
    let top = 0;
    let bottom = 0;
    if (typing()) {
      const r = container.getBoundingClientRect();
      top = Math.max(0, Math.round(vv.offsetTop - r.top));
      bottom = Math.max(0, Math.round(r.bottom - vv.offsetTop - vv.height));
    }
    const pt = `${top}px`;
    const pb = `${bottom}px`;
    if (root.style.paddingTop === pt && root.style.paddingBottom === pb) return false;
    root.style.paddingTop = pt;
    root.style.paddingBottom = pb;
    root.classList.toggle('is-kb', bottom > 80);
    return true;
  }

  function keepVisible(input) {
    const row = input.closest('.sl-field, .sl-add');
    if (!row || !body.contains(row)) return;
    const b = body.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    const margin = Math.min(56, Math.max(0, b.height - r.height) / 2); // peek at the neighbour field
    if (r.bottom > b.bottom - margin) body.scrollTop += r.bottom - b.bottom + margin;
    else if (r.top < b.top + 2) body.scrollTop -= b.top + 2 - r.top;
  }

  function onViewport() {
    if (fitViewport() && typing()) keepVisible(document.activeElement);
  }
  vv?.addEventListener('resize', onViewport);
  vv?.addEventListener('scroll', onViewport);
  root.addEventListener('focusin', (e) => {
    if (e.target.tagName !== 'INPUT') return;
    fitViewport();
    keepVisible(e.target);
  });

  /* ---------- host logic ---------- */

  const entry = (id) => G.roster.find((r) => r.id === id);
  const roundIds = () => G.roster.filter((r) => r.inRound).map((r) => r.id);

  function view() {
    const open = G.phase === 'review' || G.phase === 'result';
    const list = players();
    for (const r of G.roster) {
      const p = list.find((x) => x.id === r.id);
      if (p) r.name = p.name;
    }
    return {
      gid: G.gid,
      phase: G.phase,
      settings: { cats: [...G.settings.cats], rounds: G.settings.rounds, seconds: G.settings.seconds },
      round: G.round,
      letter: G.phase === 'lobby' ? '' : G.letter,
      left: Math.max(0, Math.round(G.left)),
      stopBy: G.stopBy,
      roster: G.roster.map((r) => ({ ...r, connected: isConnected(r.id) })),
      // Answers leave the host only once everybody has stopped writing.
      answers: open ? G.answers : null,
      votes: open ? G.votes : null,
      ready: open ? G.ready : null,
      result: G.phase === 'result' ? G.result : null,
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
    if (flush) send();
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORE, JSON.stringify(G.settings));
    } catch {
      // storage full or blocked
    }
  }

  const connectedCount = () => players().filter((p) => p.connected !== false).length;
  const canStart = () => G.settings.cats.length >= MIN_CATS && (!online || connectedCount() >= 2);

  function startGame() {
    if (G.phase !== 'lobby' || !canStart()) return;
    saveSettings();
    G.gid = Math.random().toString(36).slice(2, 10);
    G.roster = [];
    G.used = [];
    G.round = 0;
    bestAtStart = getBest() || 0;
    nextRound();
  }

  function drawLetter() {
    let pool = [...LETTERS].filter((l) => !G.used.includes(l));
    if (!pool.length) {
      G.used = [];
      pool = [...LETTERS];
    }
    const letter = pool[Math.floor(Math.random() * pool.length)];
    G.used.push(letter);
    return letter;
  }

  function nextRound() {
    G.round += 1;
    G.letter = drawLetter();
    for (const r of G.roster) r.inRound = false;
    for (const p of players()) {
      if (p.connected === false) continue;
      let r = entry(p.id);
      if (!r) G.roster.push((r = { id: p.id, name: p.name, total: 0, inRound: false }));
      r.inRound = true;
    }
    G.answers = {};
    for (const id of roundIds()) G.answers[id] = G.settings.cats.map(() => '');
    G.final = {};
    G.votes = {};
    G.ready = [];
    G.result = null;
    G.stopBy = null;
    G.stopLeft = 0;
    G.phase = 'reveal';
    G.left = REVEAL_MS;
    publish(true);
  }

  function startFill() {
    G.phase = 'fill';
    G.left = G.settings.seconds * 1000;
    publish(true);
  }

  const sheet = (raw) => G.settings.cats.map((_, i) => clean(Array.isArray(raw) ? raw[i] : '', MAX_ANSWER).trim());

  function applyDraft(id, values, final) {
    if ((G.phase !== 'fill' && G.phase !== 'collect') || !entry(id)?.inRound || G.final[id]) return;
    if (Array.isArray(values)) G.answers[id] = sheet(values);
    if (final) G.final[id] = true;
    checkCollect();
  }

  function applyStop(id, values) {
    if (G.phase !== 'fill' || G.stopBy || !entry(id)?.inRound || G.final[id]) return;
    const answers = sheet(values);
    if (!answers.every((a) => isValid(a, G.letter))) return;
    G.answers[id] = answers;
    G.final[id] = true;
    G.stopBy = id;
    G.stopLeft = G.left;
    G.left = online ? Math.min(G.left, STOP_MS) : 0;
    if (online) publish(true);
    else endWriting();
  }

  function endWriting() {
    G.phase = 'collect';
    G.left = COLLECT_MS;
    if (entry(selfId)?.inRound && !G.final[selfId]) {
      G.answers[selfId] = sheet(mine.values);
      G.final[selfId] = true;
    }
    publish(true);
    checkCollect();
  }

  function openReview() {
    G.phase = 'review';
    G.left = 0;
    publish(true);
  }

  function checkCollect() {
    if (G.phase !== 'collect') return;
    if (roundIds().every((id) => G.final[id] || !isConnected(id))) openReview();
  }

  function applyVote(voter, cat, author, doubt) {
    if (G.phase !== 'review' || !entry(voter)?.inRound || !entry(author)?.inRound) return;
    if (!Number.isInteger(cat) || cat < 0 || cat >= G.settings.cats.length) return;
    if (online && voter === author) return;
    if (!isValid(G.answers[author]?.[cat], G.letter)) return;
    const key = `${cat}:${author}`;
    const list = (G.votes[key] || []).filter((id) => id !== voter);
    if (doubt) list.push(voter);
    G.votes[key] = list;
    publish();
  }

  function applyReady(id, value) {
    if (G.phase !== 'review' || !entry(id)?.inRound) return;
    G.ready = G.ready.filter((x) => x !== id);
    if (value) G.ready.push(id);
    publish();
    checkReady();
  }

  function checkReady() {
    if (G.phase !== 'review') return;
    const waiting = roundIds().filter(isConnected);
    if (waiting.length && waiting.every((id) => G.ready.includes(id))) finishRound();
  }

  function finishRound() {
    if (G.phase !== 'review') return;
    const ids = roundIds();
    const points = scoreRound({
      cats: G.settings.cats, letter: G.letter, ids, answers: G.answers,
      votes: G.votes, voters: ids.filter(isConnected), solo: !online,
    });
    G.result = {};
    for (const id of ids) {
      // Solo practice: a complete sheet earns 1 point per 5 seconds left on the clock
      const bonus = !online && G.stopBy === id && points[id].every((p) => p > 0) ? Math.floor(G.stopLeft / 5000) : 0;
      const sum = points[id].reduce((a, b) => a + b, 0) + bonus;
      G.result[id] = { points: points[id], sum, bonus };
      entry(id).total += sum;
    }
    G.phase = 'result';
    publish(true);
  }

  function advance() {
    if (G.phase !== 'result') return;
    if (G.round < G.settings.rounds) nextRound();
    else {
      G.phase = 'final';
      publish(true);
    }
  }

  function toLobby() {
    G.phase = 'lobby';
    G.round = 0;
    G.roster = [];
    G.stopBy = null;
    G.left = 0;
    publish(true);
  }

  /* ---------- this player's actions ---------- */

  const toHost = (type, data) => {
    const id = hostId();
    if (id) net.send(type, data, id);
  };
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
    if (isHost) {
      applyDraft(selfId, mine.values, false);
    } else {
      mine.dirty = true;
    }
    updateFill();
  }

  const complete = () => S.settings.cats.every((_, i) => isValid(mine.values[i]?.trim(), S.letter));

  function pressStop() {
    if (!S || S.phase !== 'fill' || S.stopBy || locked() || !complete()) return;
    if (isHost) {
      applyStop(selfId, mine.values);
    } else if (performance.now() - mine.stopAt > 1200) {
      mine.stopAt = performance.now();
      toHost('sl:stop', { ...stamp(), answers: mine.values });
    }
  }

  function vote(cat, author) {
    const doubt = !(S.votes[`${cat}:${author}`] || []).includes(selfId);
    sound?.click();
    if (isHost) applyVote(selfId, cat, author, doubt);
    else {
      // Show it at once; the host's next state confirms it
      const key = `${cat}:${author}`;
      const list = (S.votes[key] || []).filter((id) => id !== selfId);
      S.votes[key] = doubt ? [...list, selfId] : list;
      toHost('sl:vote', { ...stamp(), cat, author, doubt });
      render();
    }
  }

  function toggleReady() {
    const value = !S.ready.includes(selfId);
    sound?.click();
    if (isHost) applyReady(selfId, value);
    else {
      S.ready = value ? [...S.ready, selfId] : S.ready.filter((id) => id !== selfId);
      toHost('sl:ready', { ...stamp(), value });
      render();
    }
  }

  /* ---------- screens ---------- */

  const tile = (letter, extra = '') => h('div', { class: `sl-tile ${extra}`.trim() }, letter);
  const button = (label, onclick, cls = '') => h('button', { type: 'button', class: `sl-btn ${cls}`.trim(), onclick }, label);
  const heading = (label, side) => h('div', { class: 'sl-h' }, h('span', null, label), side);
  const waitNote = (text) => h('p', { class: 'sl-note sl-wait' }, text);
  const nameOf = (id) => (online && id === selfId ? 'Du' : S.roster.find((r) => r.id === id)?.name || 'Jemand');

  function playerChips() {
    const list = players();
    return list.map((p) =>
      h('span', { class: `sl-chip${p.id === selfId ? ' is-on' : ''}${p.connected === false ? ' is-off' : ''}` },
        `${p.name}${p.isHost ? ' · Gastgeber' : ''}`));
  }

  function updatePlayers() {
    if (!ui.players) return;
    const list = players();
    const sig = JSON.stringify(list.map((p) => [p.id, p.name, p.connected, p.isHost]));
    if (sig === ui.playersSig) return;
    ui.playersSig = sig;
    ui.players.replaceChildren(...playerChips());
    setText(ui.playerCount, `${connectedCount()} von 12`);
  }

  function playerSection() {
    ui.playerCount = h('span', null);
    ui.players = h('div', { class: 'sl-chips' });
    const invite = button('Einladungslink teilen', () => {
      root.dispatchEvent(new CustomEvent('spielzone:invite', { bubbles: true }));
    });
    return [heading('Mitspieler', ui.playerCount), ui.players, invite];
  }

  const changed = () => {
    saveSettings();
    publish();
  };

  function addCategory() {
    const name = clean(ui.custom.value, MAX_CAT_NAME).trim();
    if (!name) return;
    const cats = G.settings.cats;
    const preset = PRESETS.find((p) => sameKey(p) === sameKey(name));
    const known = cats.some((c) => sameKey(c) === sameKey(name));
    if (!known && cats.length < MAX_CATS) {
      cats.push(preset || name);
      sound?.click();
    }
    if (known || cats.includes(preset || name)) ui.custom.value = '';
    changed();
  }

  function toggleCategory(name) {
    const cats = G.settings.cats;
    const i = cats.indexOf(name);
    if (i >= 0) cats.splice(i, 1);
    else if (cats.length < MAX_CATS) cats.push(name);
    sound?.click();
    changed();
  }

  const build = {
    connect() {
      body.append(h('div', { class: 'sl-center' }, h('p', { class: 'sl-note' }, 'Verbinde mit dem Gastgeber …')));
    },

    setup() {
      ui.custom = h('input', {
        type: 'text', maxlength: MAX_CAT_NAME, placeholder: 'Eigene Kategorie', 'aria-label': 'Eigene Kategorie',
        autocomplete: 'off', enterkeyhint: 'done',
        onkeydown: (e) => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            addCategory();
          }
        },
      });
      const add = button('Hinzufügen', addCategory);
      add.addEventListener('mousedown', (e) => e.preventDefault());
      ui.catCount = h('span', null);
      ui.chips = h('div', { class: 'sl-chips' });
      ui.rounds = h('span', { class: 'sl-num' });
      ui.less = button('−', () => { if (G.settings.rounds > 1) { G.settings.rounds--; sound?.click(); changed(); } });
      ui.less.setAttribute('aria-label', 'Weniger Runden');
      ui.more = button('+', () => { if (G.settings.rounds < MAX_ROUNDS) { G.settings.rounds++; sound?.click(); changed(); } });
      ui.more.setAttribute('aria-label', 'Mehr Runden');
      ui.times = TIMES.map((t) => button(clockText(t * 1000), () => { G.settings.seconds = t; sound?.click(); changed(); }));
      body.append(
        ...(online
          ? playerSection()
          : [h('p', { class: 'sl-note' }, `Solo gegen die Uhr. Rekord: ${(getBest() || 0).toLocaleString('de-DE')}`)]),
        heading('Kategorien', ui.catCount), ui.chips,
        h('div', { class: 'sl-add' }, ui.custom, add),
        h('div', { class: 'sl-opts' },
          h('div', null, heading('Runden'), h('div', { class: 'sl-seg' }, ui.less, ui.rounds, ui.more)),
          h('div', null, heading('Zeit je Runde'), h('div', { class: 'sl-seg' }, ui.times))),
      );
      ui.start = button('Spiel starten', startGame, 'sl-primary');
      foot.append(ui.start);
    },

    lobby() {
      ui.cats = h('div', { class: 'sl-chips' });
      ui.info = h('p', { class: 'sl-note' });
      body.append(...playerSection(), heading('Kategorien'), ui.cats, heading('Spiel'), ui.info);
      foot.append(waitNote('Warte, bis der Gastgeber startet'));
    },

    reveal() {
      ui.tile = tile('?', 'is-big');
      ui.caption = h('p', { class: 'sl-note', role: 'status' });
      body.append(h('div', { class: 'sl-center' },
        h('div', { class: 'sl-bar-title' }, `Runde ${S.round} von ${S.settings.rounds}`), ui.tile, ui.caption));
      ui.spinAt = 0;
    },

    fillHead() {
      ui.clock = h('div', { class: 'sl-clock' });
      ui.progress = h('p', { class: 'sl-note' });
      ui.bar = h('i');
      ui.track = h('div', { class: 'sl-track' }, ui.bar);
      ui.alert = h('div', { class: 'sl-alert hidden', role: 'alert' });
      head.append(
        h('div', { class: 'sl-bar' }, tile(S.letter, 'is-set'),
          h('div', { class: 'sl-bar-main' }, h('div', { class: 'sl-bar-title' }, `Runde ${S.round}/${S.settings.rounds}`), ui.progress),
          ui.clock),
        ui.track, ui.alert);
    },

    fill() {
      build.fillHead();
      const cats = S.settings.cats;
      ui.inputs = [];
      ui.fields = [];
      const grid = h('div', { class: 'sl-fields' });
      cats.forEach((cat, i) => {
        const input = h('input', {
          type: 'text', maxlength: MAX_ANSWER, placeholder: `${S.letter} …`, 'aria-label': cat, name: `sl-feld-${i}`,
          autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false',
          enterkeyhint: i === cats.length - 1 ? 'done' : 'next',
          oninput: (e) => onType(i, e.target.value),
          onkeydown: (e) => {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            const open = [...cats.keys()].map((k) => (i + 1 + k) % cats.length)
              .find((k) => !isValid(mine.values[k]?.trim(), S.letter));
            if (i < cats.length - 1) ui.inputs[i + 1].focus({ preventScroll: true });
            else if (open != null) ui.inputs[open].focus({ preventScroll: true });
            else if (!coarse) ui.stop.focus();
          },
        });
        input.value = mine.values[i] || '';
        const mark = h('span', { class: 'sl-mark' });
        const field = h('label', { class: 'sl-field' }, h('div', { class: 'sl-label' }, h('span', null, cat), mark), input);
        ui.inputs.push(input);
        ui.fields.push({ field, mark });
        grid.append(field);
      });
      body.append(grid);
      ui.stop = button('Stopp!', pressStop, 'sl-primary');
      foot.append(ui.stop);
      if (!coarse) ui.inputs[0]?.focus({ preventScroll: true });
    },

    watch() {
      build.fillHead();
      body.append(h('div', { class: 'sl-center' },
        h('p', { class: 'sl-note' }, 'Du schaust in dieser Runde zu und bist ab der nächsten dabei.')));
    },

    review() {
      const player = !!me()?.inRound;
      head.append(h('div', { class: 'sl-bar' }, tile(S.letter, 'is-set'),
        h('div', { class: 'sl-bar-main' },
          h('div', { class: 'sl-bar-title' }, `Prüfen · Runde ${S.round}/${S.settings.rounds}`),
          h('p', { class: 'sl-note' },
            !online ? 'Ehrlich bleiben: tippe an, was nicht gilt.'
              : player ? 'Zweifelhafte Antworten antippen. Die Mehrheit der anderen entscheidet.'
                : 'Du schaust in dieser Runde zu.'))));
      ui.rows = [];
      const ids = S.roster.filter((r) => r.inRound).map((r) => r.id);
      S.settings.cats.forEach((cat, c) => {
        const rows = h('div', { class: 'sl-rows' });
        for (const id of ids) {
          const word = S.answers[id]?.[c] || '';
          const valid = isValid(word, S.letter);
          const votable = valid && player && (!online || id !== selfId);
          const tag = h('span', { class: 'sl-tag' });
          const pts = h('span', { class: 'sl-pts' });
          const row = h(votable ? 'button' : 'div',
            { class: `sl-row${valid ? '' : ' is-none'}`, type: votable ? 'button' : null, onclick: votable ? () => vote(c, id) : null },
            h('span', null,
              online ? h('span', { class: 'sl-who' }, nameOf(id)) : null,
              h('span', { class: 'sl-word' }, word || '—')),
            tag, pts);
          ui.rows.push({ row, tag, pts, c, id, valid, votable, word });
          rows.append(row);
        }
        body.append(h('div', { class: 'sl-group' }, heading(cat), rows));
      });
      ui.ready = null;
      ui.force = null;
      if (player) {
        ui.ready = button('Fertig', toggleReady, 'sl-primary');
        foot.append(ui.ready);
      }
      if (online && isHost) {
        ui.force = button('Jetzt werten', finishRound);
        foot.append(ui.force);
      } else if (!player) {
        foot.append(waitNote('Die anderen prüfen gerade'));
      }
    },

    ranking(showRound) {
      const list = [...S.roster].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'de'));
      return list.map((r) => {
        const place = 1 + list.filter((x) => x.total > r.total).length;
        const add = showRound && S.result?.[r.id] ? `+${S.result[r.id].sum}` : r.connected === false ? 'weg' : '';
        return h('div', { class: `sl-rank${r.id === selfId ? ' is-me' : ''}${place === 1 && !showRound ? ' is-first' : ''}` },
          h('span', { class: 'sl-note' }, `${place}.`),
          h('span', { class: 'sl-name' }, online && r.id === selfId ? `${r.name} (du)` : r.name),
          h('span', { class: 'sl-tag' }, add),
          h('b', null, r.total.toLocaleString('de-DE')));
      });
    },

    result() {
      const ids = S.roster.filter((r) => r.inRound).map((r) => r.id);
      const own = S.result?.[selfId];
      head.append(h('div', { class: 'sl-bar' }, tile(S.letter, 'is-set'),
        h('div', { class: 'sl-bar-main' },
          h('div', { class: 'sl-bar-title' }, `Runde ${S.round}/${S.settings.rounds} gewertet`),
          h('p', { class: 'sl-note' }, own ? `${own.sum} Punkte für dich` : 'Du hast zugeschaut'))));
      body.append(...build.ranking(true));
      if (own?.bonus) body.append(h('p', { class: 'sl-note' }, `Darin ${own.bonus} Zeitbonus für das volle Blatt.`));
      S.settings.cats.forEach((cat, c) => {
        body.append(h('div', { class: 'sl-group' }, heading(cat), h('div', { class: 'sl-rows' }, ids.map((id) => {
          const word = S.answers[id]?.[c] || '';
          const p = S.result?.[id]?.points[c] || 0;
          const struck = !p && isValid(word, S.letter);
          return h('div', { class: `sl-row${struck ? ' is-struck' : ''}${p ? '' : ' is-none'}` },
            h('span', null,
              online ? h('span', { class: 'sl-who' }, nameOf(id)) : null,
              h('span', { class: 'sl-word' }, word || '—')),
            h('span', { class: 'sl-tag' }, struck ? 'gestrichen' : ''),
            h('span', { class: 'sl-pts' }, String(p)));
        }))));
      });
      if (isHost) foot.append(button(S.round < S.settings.rounds ? 'Nächste Runde' : 'Zum Endstand', advance, 'sl-primary'));
      else foot.append(waitNote('Warte auf den Gastgeber'));
    },

    final() {
      const total = me()?.total ?? 0;
      let line = '';
      if (!online) line = total > bestAtStart ? 'Neuer Rekord!' : `Rekord: ${Math.max(bestAtStart, total).toLocaleString('de-DE')}`;
      else {
        const top = Math.max(0, ...S.roster.map((r) => r.total));
        const winners = S.roster.filter((r) => r.total === top);
        line = winners.length === 1
          ? winners[0].id === selfId ? 'Du hast gewonnen!' : `${winners[0].name} gewinnt`
          : `Gleichstand: ${winners.map((r) => r.name).join(', ')}`;
      }
      head.append(h('div', { class: 'sl-bar-title' }, 'Endstand'), h('p', { class: 'sl-note' }, line));
      body.append(...build.ranking(false));
      if (isHost) foot.append(button('Neues Spiel', toLobby, 'sl-primary'));
      else foot.append(waitNote('Warte auf den Gastgeber'));
    },
  };

  /* ---------- updates of the visible screen ---------- */

  function updateClock() {
    if (!S) return;
    const left = isHost ? G.left : Math.max(0, deadline - performance.now());
    if (S.phase === 'reveal' && ui.tile) {
      const elapsed = REVEAL_MS - left;
      const spinning = elapsed < SPIN_MS;
      if (spinning) {
        if (elapsed - ui.spinAt > 90 + elapsed / 8 || !ui.spinAt) {
          ui.spinAt = Math.max(1, elapsed);
          setText(ui.tile, LETTERS[Math.floor(Math.random() * LETTERS.length)]);
          sound?.tone(700, 0.025, 'triangle', 0.03);
        }
      } else if (!ui.tile.classList.contains('is-set')) {
        setText(ui.tile, S.letter);
        ui.tile.classList.add('is-set');
        sound?.powerup();
      }
      setText(ui.caption, spinning ? 'Buchstabe wird gezogen …' : `Alles mit ${S.letter}. Gleich geht's los.`);
    }
    if ((S.phase !== 'fill' && S.phase !== 'collect') || !ui.clock) return;
    const shown = S.phase === 'collect' ? 0 : left;
    const low = shown <= 10000 || !!S.stopBy;
    setText(ui.clock, clockText(shown));
    ui.clock.classList.toggle('is-low', low);
    ui.track.classList.toggle('is-low', low);
    ui.bar.style.width = `${Math.min(100, (shown / (S.settings.seconds * 1000)) * 100)}%`;
    const second = Math.ceil(shown / 1000);
    if (second !== lastSecond) {
      lastSecond = second;
      if (second > 0 && second <= 5) sound?.tone(880, 0.04, 'triangle', 0.05);
    }
    ui.alert.classList.toggle('hidden', !S.stopBy && S.phase !== 'collect');
    if (S.phase === 'collect') setText(ui.alert, 'Stifte weg! Antworten werden eingesammelt …');
    else if (S.stopBy) {
      setText(ui.alert, `${S.stopBy === selfId ? 'Du rufst' : `${nameOf(S.stopBy)} ruft`} Stopp! Noch ${second} s`);
    }
  }

  function updateFill() {
    if (!ui.inputs || screen.split(':')[0] !== 'fill') return;
    const off = locked();
    let filled = 0;
    ui.inputs.forEach((input, i) => {
      const value = (mine.values[i] || '').trim();
      const ok = isValid(value, S.letter);
      const bad = !ok && value.length > 0 && !isValid(`${value}a`, S.letter);
      if (ok) filled++;
      const { field, mark } = ui.fields[i];
      field.classList.toggle('is-ok', ok);
      field.classList.toggle('is-bad', bad);
      setText(mark, ok ? 'passt' : bad ? `nicht mit ${S.letter}` : '');
      if (input.disabled !== off) input.disabled = off;
    });
    const total = S.settings.cats.length;
    setText(ui.progress, `${filled} von ${total} ausgefüllt`);
    const ready = filled === total && !off && !S.stopBy;
    ui.stop.disabled = !ready;
    setText(ui.stop, ready ? 'Stopp!'
      : S.stopBy === selfId ? 'Du hast Stopp gerufen'
        : off ? 'Abgegeben'
          : S.stopBy ? 'Schnell zu Ende schreiben!' : `Stopp! · noch ${total - filled} ${total - filled === 1 ? 'Feld' : 'Felder'}`);
  }

  const update = {
    setup() {
      updatePlayers();
      const { cats, rounds, seconds } = G.settings;
      const sig = cats.join('\n');
      if (sig !== ui.catSig) {
        ui.catSig = sig;
        const focused = ui.chips.contains(document.activeElement) ? document.activeElement.dataset.cat : null;
        ui.chips.replaceChildren(...[...PRESETS, ...cats.filter((c) => !PRESETS.includes(c))].map((name) => {
          const custom = !PRESETS.includes(name);
          return h('button', {
            type: 'button', class: 'sl-chip', 'aria-pressed': String(cats.includes(name)), 'data-cat': name,
            'aria-label': custom ? `${name} entfernen` : name, onclick: () => toggleCategory(name),
          }, custom ? `${name}  ×` : name);
        }));
        if (focused) [...ui.chips.children].find((c) => c.dataset.cat === focused)?.focus({ preventScroll: true });
      }
      setText(ui.catCount, `${cats.length} gewählt, höchstens ${MAX_CATS}`);
      setText(ui.rounds, String(rounds));
      ui.less.disabled = rounds <= 1;
      ui.more.disabled = rounds >= MAX_ROUNDS;
      ui.times.forEach((b, i) => b.setAttribute('aria-pressed', String(TIMES[i] === seconds)));
      ui.start.disabled = !canStart();
      setText(ui.start, cats.length < MIN_CATS ? `Mindestens ${MIN_CATS} Kategorien`
        : online && connectedCount() < 2 ? 'Teile den Link: warte auf Mitspieler' : 'Spiel starten');
    },

    lobby() {
      updatePlayers();
      const { cats, rounds, seconds } = S.settings;
      const sig = cats.join('\n');
      if (sig !== ui.catSig) {
        ui.catSig = sig;
        ui.cats.replaceChildren(...cats.map((c) => h('span', { class: 'sl-chip' }, c)));
      }
      setText(ui.info, `${rounds} ${rounds === 1 ? 'Runde' : 'Runden'} · ${clockText(seconds * 1000)} je Runde`);
    },

    fill() {
      updateFill();
      updateClock();
    },

    watch: updateClock,
    reveal: updateClock,

    review() {
      const ids = S.roster.filter((r) => r.inRound).map((r) => r.id);
      const voters = S.roster.filter((r) => r.inRound && r.connected !== false).map((r) => r.id);
      const points = scoreRound({
        cats: S.settings.cats, letter: S.letter, ids, answers: S.answers, votes: S.votes, voters, solo: !online,
      });
      for (const { row, tag, pts, c, id, valid, votable, word } of ui.rows) {
        const list = S.votes[`${c}:${id}`] || [];
        const struck = valid && isStruck(S.votes, c, id, voters, !online);
        const doubted = list.includes(selfId);
        row.classList.toggle('is-struck', struck);
        if (votable) row.setAttribute('aria-pressed', String(doubted));
        let text = '';
        if (!valid) text = word ? 'zählt nicht' : '';
        else if (!online) text = struck ? 'gestrichen' : '';
        else {
          const n = list.filter((v) => voters.includes(v)).length;
          if (n) text = `${n} ${n === 1 ? 'zweifelt' : 'zweifeln'}`;
          else if (votable) text = 'anzweifeln?';
        }
        setText(tag, text);
        setText(pts, String(points[id][c]));
      }
      if (ui.ready) {
        const done = voters.filter((id) => S.ready.includes(id)).length;
        const isDone = S.ready.includes(selfId);
        setText(ui.ready, !online ? 'Auswerten' : isDone ? `Warte auf die anderen (${done}/${voters.length})` : `Fertig (${done}/${voters.length})`);
        ui.ready.classList.toggle('sl-primary', !isDone);
        ui.ready.style.flex = '1';
      }
    },
  };

  function screenKey() {
    if (!S) return 'connect';
    const id = `${S.gid}:${S.round}`;
    if (S.phase === 'lobby') return isHost ? 'setup' : 'lobby';
    if (S.phase === 'fill' || S.phase === 'collect') return `${me()?.inRound ? 'fill' : 'watch'}:${id}`;
    if (S.phase === 'final') return `final:${S.gid}`;
    return `${S.phase}:${id}`;
  }

  function render() {
    if (destroyed) return;
    const key = screenKey();
    const kind = key.split(':')[0];
    if (S && S.round) {
      const sheetKey = `${S.gid}:${S.round}`;
      if (mine.key !== sheetKey) {
        mine = { key: sheetKey, values: S.settings.cats.map(() => ''), locked: false, typed: false, dirty: false, sentAt: 0, stopAt: -1e9 };
      }
    }
    if (key !== screen) {
      screen = key;
      ui = {};
      head.replaceChildren();
      body.replaceChildren();
      foot.replaceChildren();
      body.scrollTop = 0;
      build[kind]();
      fitViewport();
      // A new game starts the score display over
      if (kind === 'reveal') onScore(me()?.total || 0);
      if (kind === 'result') {
        sound?.score();
        if (me()?.inRound) onScore(me().total);
      }
      if (kind === 'final') {
        sound?.powerup();
        if (me()) onScore(me().total);
      }
    }
    if (S && S.stopBy && ui.stopSeen !== S.stopBy && (kind === 'fill' || kind === 'watch')) {
      ui.stopSeen = S.stopBy;
      sound?.hit();
    }
    update[kind]?.();
    updateGone();
  }

  function updateGone() {
    const gone = online && !isHost && players().find((p) => p.isHost)?.connected === false;
    const existing = head.parentNode.querySelector('.sl-gone');
    if (gone && !existing) head.parentNode.prepend(h('p', { class: 'sl-gone' }, 'Der Gastgeber ist gerade nicht verbunden. Warte kurz …'));
    else if (!gone && existing) existing.remove();
  }

  /* ---------- network ---------- */

  const offs = [];
  const matches = (d) => d && typeof d === 'object' && d.gid === G.gid && d.round === G.round;

  if (online && isHost) {
    offs.push(
      net.on('sl:sync', (_, from) => {
        const data = view();
        if (G.answers[from] && (G.phase === 'fill' || G.phase === 'collect')) {
          data.mine = { values: G.answers[from], final: !!G.final[from] };
        }
        net.send('sl:state', data, from);
      }),
      net.on('sl:draft', (d, from) => { if (matches(d)) applyDraft(from, d.answers, d.final === true); }),
      net.on('sl:stop', (d, from) => { if (matches(d)) applyStop(from, d.answers); }),
      net.on('sl:vote', (d, from) => { if (matches(d)) applyVote(from, d.cat, d.author, d.doubt === true); }),
      net.on('sl:ready', (d, from) => { if (matches(d)) applyReady(from, d.value === true); }),
    );
  } else if (online) {
    offs.push(net.on('sl:state', (d, from) => {
      if (from !== hostId() || !d || typeof d !== 'object' || !d.settings || !Array.isArray(d.roster)) return;
      lastStateAt = performance.now();
      deadline = lastStateAt + (Number(d.left) || 0);
      const { mine: restored, ...state } = d;
      S = state;
      render();
      // After a reload the host hands back what was already written
      if (restored && Array.isArray(restored.values) && (S.phase === 'fill' || S.phase === 'collect')
        && mine.values.every((v) => !v)) {
        mine.values = S.settings.cats.map((_, i) => clean(restored.values[i], MAX_ANSWER));
        mine.typed = true;
        if (restored.final) mine.locked = true;
        ui.inputs?.forEach((input, i) => { input.value = mine.values[i]; });
        render();
      }
      if (S.phase === 'collect' && me()?.inRound && S.stopBy !== selfId) lockSheet();
    }));
  }

  if (online) {
    offs.push(net.onPlayers(() => {
      if (isHost) {
        publish();
        checkCollect();
        checkReady();
      } else {
        render();
        // net drops sends while reconnecting; this fires again after a rejoin, so hand the sheet in once more
        if ((S?.phase === 'fill' || S?.phase === 'collect') && mine.typed) {
          if (mine.locked) sendSheet(true);
          else mine.dirty = true;
        }
      }
    }));
  }

  /* ---------- clock ---------- */

  function tick() {
    if (destroyed) return;
    const now = performance.now();
    const dt = now - lastTick;
    lastTick = now;
    if (paused) return;
    if (typing() || root.classList.contains('is-kb')) onViewport();

    if (isHost) {
      if (G.phase === 'reveal' || G.phase === 'fill' || G.phase === 'collect') {
        G.left -= dt;
        if (G.left <= 0) {
          if (G.phase === 'reveal') startFill();
          else if (G.phase === 'fill') endWriting();
          else openReview();
        }
      }
      if (online) {
        // Heartbeat: repairs missed messages and keeps the guests' clocks in step
        if (now - lastSent > 3000) dirty = true;
        if (dirty && now - lastSent > 300) send();
      }
    } else {
      if (now - lastSyncAt > 1000 && (!S || now - lastStateAt > 8000)) {
        lastSyncAt = now;
        toHost('sl:sync', {});
      }
      if (S?.phase === 'fill' && me()?.inRound) {
        if (now >= deadline && S.stopBy !== selfId) {
          lockSheet();
          updateFill();
        } else if (mine.dirty && now - mine.sentAt > 700) {
          sendSheet(false);
        }
      }
    }
    updateClock();
  }

  // Timers in a worker keep running while the host's tab is in the background.
  let ticker = null;
  let interval = 0;
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }));
    ticker = new Worker(url);
    ticker.onmessage = tick;
    ticker.onerror = () => {
      ticker.terminate();
      ticker = null;
      if (!destroyed && !interval) interval = setInterval(tick, 100);
    };
    URL.revokeObjectURL(url);
  } catch {
    interval = setInterval(tick, 100);
  }

  if (isHost) publish(true);
  else {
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
      if (online) return;
      tick(); // book the time up to this moment
      paused = Boolean(value);
      if (paused && root.contains(document.activeElement)) document.activeElement.blur();
      root.inert = paused;
    },
    destroy() {
      destroyed = true;
      ticker?.terminate();
      clearInterval(interval);
      offs.forEach((off) => off?.());
      vv?.removeEventListener('resize', onViewport);
      vv?.removeEventListener('scroll', onViewport);
      root.remove();
    },
  };
}
