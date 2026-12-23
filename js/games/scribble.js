// Kritzelraten: draw and guess. Three ways to play: Klassisch, Blitz and Stille Post (words and drawings take turns).
// Online rooms are host-authoritative over `net`; without `net` the same engine runs as pass-and-play on one device.
import { COLORS, LH, LW, PAPER, createBoard, createLog } from './kritzel/board.js';
import { LEVELS, THEMES, PACKS, levelOf, packName, poolOf } from './kritzel/words.js';
import { CSS, ICON, PENCIL } from './kritzel/style.js';
import {
  calm, confetti, controls, grain, h, hostTable, inGroup, keyboard, roomCode, sections, setText, settingsStore, shuffle, svg, ticker,
} from './party/kit.js';

const TICK_MS = 75; // strokes leave in bundles, about 13 messages a second
const POST_INK_MS = 500; // in Stille Post nobody watches live
const SIZES = [5, 12, 24, 46];
const ROUNDS = [1, 2, 3, 4, 5, 6];
const TIMES = [40, 60, 80, 100, 120];
const BLITZ_TIMES = [20, 30, 40];
const POST_TIMES = [60, 90, 120, 0];
const CHOICES = [1, 3, 5];
const PICK_MS = 15000;
const GRACE_MS = 5000;
const POST_AWAY_MS = 8000;
const CHUNK = 24000;
const SAY_MAX = 60;
const TEXT_MAX = 60;
const HEART = 50;
const ARRIVED = 100;
const COVER_ART = 'assets/covers/scribble.webp';
const LEVEL_FACTOR = [1, 1.2, 1.5];
const LEVEL_TEXT = ['leicht', 'normal, +20 %', 'schwer, +50 %'];
const LEVEL_COLOR = ['#8fc93a', '#f8c91c', '#e0301e'];
const PEOPLE_COLORS = ['#e0301e', '#2f5bd0', '#24834a', '#f8c91c', '#7a45c4', '#ec6aa8', '#27a59b', '#f0852d', '#86572f', '#62c0ef', '#23242b', '#8fc93a'];
const MODES = {
  klassisch: ['Klassisch', 'Wort wählen, zeichnen, die anderen raten.'],
  blitz: ['Blitz', 'Kurze Zeit, ein Wort, kein Radierer.'],
  post: ['Stille Post', 'Alle zeichnen und deuten reihum. Ab 3 Personen.'],
};
const MODE_ART = {
  klassisch: '<path d="M4 38C12 14 22 12 25 24s11 12 21-12" fill="none" stroke="#e0301e" stroke-width="4.5" stroke-linecap="round"/><path d="m46 12 5-9" stroke="#f8bf2c" stroke-width="6" stroke-linecap="round"/>',
  blitz: '<path d="M30 3 11 26h12l-4 18 21-26H27Z" fill="#f8bf2c" stroke="#1c2947" stroke-width="2.5" stroke-linejoin="round"/>',
  post: '<rect x="3" y="14" width="19" height="15" rx="2" fill="#fff" stroke="#1c2947" stroke-width="2.5"/><path d="m3 16 9.5 7 9.5-7" fill="none" stroke="#1c2947" stroke-width="2.5"/><path d="M26 21h6m-3-4 4 4-4 4" fill="none" stroke="#e0301e" stroke-width="2.5" stroke-linecap="round"/><rect x="36" y="10" width="14" height="22" rx="2" fill="#fff" stroke="#1c2947" stroke-width="2.5"/><path d="M39 25c2-7 5 2 8-7" fill="none" stroke="#7a45c4" stroke-width="2.5" stroke-linecap="round"/>',
};

/* ---------------------------------------------------------------- pure helpers */

const now = () => performance.now();
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const isLetter = (c) => /[\p{L}\p{N}]/u.test(c);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const cleanText = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function norm(s) {
  return String(s).normalize('NFC').toLocaleLowerCase('de')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[^a-z0-9\p{Script=Greek}\p{Script=Cyrillic}]/gu, '');
}

// Edit distance with adjacent transpositions.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** 'hit' | 'close' | 'miss'. Only 'miss' may ever be shown to other guessers. */
export function judge(guess, word) {
  const w = norm(word);
  const g = norm(guess);
  if (!w || !g) return 'miss';
  const bare = norm(String(guess).trim().replace(/^(der|die|das|ein|eine|einen)\s+/i, ''));
  if (g === w || bare === w) return 'hit';
  const tokens = String(guess).split(/[^\p{L}\p{N}]+/u).map(norm);
  if (tokens.includes(w) || (w.length >= 4 && g.includes(w))) return 'close';
  const d = distance(bare, w);
  if ((w.length >= 3 && d <= 1) || (w.length >= 8 && d <= 2)) return 'close';
  if (bare.length >= 4 && w.includes(bare) && bare.length >= w.length * 0.7) return 'close';
  return 'miss';
}

export function parseCustom(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || '').split(/[,;\n]+/)) {
    const word = raw.trim().replace(/\s+/g, ' ');
    if (!/^[\p{L}\p{N}][\p{L}\p{N} '\-]{1,29}$/u.test(word)) continue;
    const key = norm(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= 300) break;
  }
  return out;
}

function cleanSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const one = (list, v, d) => (list.includes(v) ? v : d);
  const packs = Array.isArray(s.packs) ? [...new Set(s.packs)].filter((p) => Object.hasOwn(PACKS, p)) : [];
  return {
    mode: Object.hasOwn(MODES, s.mode) ? s.mode : 'klassisch',
    rounds: one(ROUNDS, s.rounds, 3),
    time: one(TIMES, s.time, 80),
    blitz: one(BLITZ_TIMES, s.blitz, 30),
    choices: one(CHOICES, s.choices, 3),
    hints: s.hints !== false,
    post: one(POST_TIMES, s.post, 90),
    ownStart: s.ownStart === true,
    packs: packs.length ? packs : ['leicht', 'normal'],
    custom: typeof s.custom === 'string' ? s.custom.slice(0, 6000) : '',
    customOnly: Boolean(s.customOnly),
  };
}

/* ---------------------------------------------------------------- game */

export function mountScribble(container, { onScore, sound, net } = {}) {
  const online = Boolean(net);
  const selfId = online ? net.selfId : null;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const store = settingsStore('spielzone_kritzel');
  const table = hostTable(net, 'kritzel');
  const stored = store.load();

  let destroyed = false;
  let paused = false;
  let pausedAt = 0;

  // Authoritative state (host or pass-and-play only).
  const G = {
    phase: online ? 'lobby' : 'setup', settings: cleanSettings(stored),
    names: Array.isArray(stored.names) && stored.names.length >= 2 ? stored.names.slice(0, 8).map(String) : ['', '', ''],
    locals: [], round: 0, turn: 0, queue: [], drawn: new Set(), drawer: null, choices: [], word: '', factor: 1, mask: [], hints: [],
    order: [], until: 0, total: 0, reason: '', scores: new Map(), used: new Set(), gone: 0, lonely: 0, beat: 0,
    post: null, // { ids, books: [{ owner, pages }], step, first, last, hearts, at: { b, p }, away }
  };
  const logs = new Map(); // Stille Post: `book:page` -> op log of somebody drawing right now

  // This screen
  let remote = null;
  let remoteUntil = 0;
  let secret = null; // { turn, word?, choices? }
  let task = null; // Stille Post: what this player has to do
  let book = null; // Stille Post: the album page set being shown
  const incoming = new Map();
  let lastSync = 0;
  let synced = false;
  let lastInkAt = 0;
  let view = null;
  let lastPhaseKey = '';
  let lastSec = -1;
  let lastScore = -1;
  let padKey = '';
  let tab = 'spiel';
  let peek = false;
  const tool = { color: 0, size: 1, mode: 'brush' };
  let stroke = null;
  let outbox = [];
  let lastFlush = 0;
  let sendDraftAt = 0;
  const rate = new Map();
  const offs = [];
  const timers = new Set();

  const authoritative = () => !online || net.isHost;
  const roster = () => (online ? net.players() : G.locals);
  const connected = () => roster().filter((p) => p.connected !== false);
  const hostId = () => roster().find((p) => p.isHost)?.id;
  const sfx = (name, ...args) => sound?.[name]?.(...args);
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms);
    timers.add(id);
  };
  /** Guest to host only: without a known host nothing is sent (a broadcast would leak guesses). */
  function tellHost(type, data) {
    const to = hostId();
    if (to) net.send(type, data, to);
    return Boolean(to);
  }

  /* ------------------------------------------------------------ DOM */

  const ui = controls('kr', sound);
  const { btn } = ui;
  const icon = (name) => svg(ICON[name]);
  const pencil = (color, height = 74) => { const el = svg(PENCIL, `0 0 32 ${height}`); el.setAttribute('preserveAspectRatio', 'xMidYMin slice'); el.style.setProperty('--c', color); return el; };

  const root = h('div', { class: 'kr', lang: 'de' });
  root.style.setProperty('--korn', grain(170, 10, 90));

  const pups = [[28.2, 45.7], [36.6, 44.3]].map(([x, y]) => h('span', { class: 'kr-pup', style: `left:${x}%;top:${y}%` }, h('i')));
  const hero = h('div', { class: 'kr-hero', 'aria-hidden': 'true' }, h('div', null, h('img', { src: COVER_ART, alt: '' }), pups));
  const panelHead = h('header');
  const panelTabs = h('div');
  const panelBody = h('div', { class: 'kr-scroll' });
  const panelFoot = h('div', { class: 'kr-foot' });
  const setup = h('div', { class: 'kr-setup' }, hero, h('div', { class: 'kr-panel' }, panelHead, panelTabs, panelBody, panelFoot));

  const slip = h('div', { class: 'kr-slip' });
  const slipLeft = h('div', { class: 'r' });
  const slipMid = h('div', { class: 'm', 'aria-live': 'polite' });
  const timeEl = h('div', { class: 'kr-time' });
  slip.append(slipLeft, slipMid, timeEl);
  const people = h('ul', { class: 'kr-people' });
  const canvas = h('canvas', { class: 'kr-canvas', 'aria-label': 'Zeichenblock' });
  const board = createBoard(canvas);
  const over = h('div', { class: 'kr-over', hidden: true });
  const pad = h('div', { class: 'kr-pad' }, h('div', { class: 'kr-sheet' }, h('div', { class: 'kr-ring' }), h('div', { class: 'kr-face' }, canvas, over)));
  const tools = h('div', { class: 'kr-tools' });
  const side = h('div', { class: 'kr-side' });
  const log = h('div', { class: 'kr-log', role: 'log', 'aria-live': 'polite' });
  const play = h('div', { class: 'kr-play' }, slip, people, pad, tools, side);
  const goneEl = h('div', { class: 'kr-gone', hidden: true }, 'Der Gastgeber ist kurz weg. Euer Stand bleibt erhalten.');
  root.append(h('style', null, CSS), setup, play, goneEl);
  container.appendChild(root);

  const sayInput = h('input', { type: 'text', maxlength: SAY_MAX, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', 'aria-label': 'Rateversuch' });
  const sayForm = h('form', { class: 'kr-say', onsubmit: (e) => {
    e.preventDefault();
    const text = sayInput.value.trim().slice(0, SAY_MAX);
    if (!text) return;
    if (authoritative()) hostSay(selfId, text);
    else if (!tellHost('kr-say', { text })) return;
    sayInput.value = '';
  } }, sayInput, h('button', { type: 'submit', 'aria-label': 'Senden', onpointerdown: (e) => e.preventDefault() }, icon('send')));

  const postInput = h('input', { type: 'text', maxlength: TEXT_MAX, autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Dein Text', oninput: () => { sendDraftAt ||= now() + 700; } });
  const postForm = h('form', { class: 'kr-say', onsubmit: (e) => { e.preventDefault(); finishPage(); } }, postInput,
    h('button', { type: 'submit', 'aria-label': 'Fertig', onpointerdown: (e) => e.preventDefault() }, icon('check')));

  // Long press must still open the paste menu inside text fields.
  root.addEventListener('contextmenu', (e) => { if (e.target.matches('input,textarea')) e.stopPropagation(); });
  root.addEventListener('keydown', (e) => {
    // Escape empties a filled field first instead of closing the whole game.
    if (e.key === 'Escape' && e.target === sayInput && sayInput.value) { e.preventDefault(); sayInput.value = ''; }
  });

  // The cat on the box watches the pointer.
  const look = (x, y) => pups.forEach((p) => {
    p.firstChild.style.setProperty('--ex', `${clampInt(x * 34, -34, 34)}%`);
    p.firstChild.style.setProperty('--ey', `${clampInt(y * 34, -34, 34)}%`);
  });
  setup.addEventListener('pointermove', (e) => {
    const r = pups[1].getBoundingClientRect();
    look((e.clientX - r.left) / 220, (e.clientY - r.top) / 220);
  });
  const glance = () => {
    if (!setup.hidden && !calm() && touch) look(Math.random() * 2 - 0.5, Math.random() * 2 - 0.8);
    later(glance, 1300 + Math.random() * 1700);
  };
  look(0.7, 0.5);
  glance();

  /* tool tin */
  const toolBtn = (label, content, onclick) => h('button', { type: 'button', class: 'kr-tool', 'aria-label': label, title: label, onclick }, content);
  const setMode = (mode) => { if (mode === 'eraser' && !mayErase()) return; tool.mode = mode; sfx('click'); syncTools(); };
  const setSize = (i) => { tool.size = i; if (tool.mode === 'fill') tool.mode = 'brush'; sfx('click'); syncTools(); };
  const modeBtns = {
    brush: toolBtn('Stift (B)', icon('brush'), () => setMode('brush')),
    eraser: toolBtn('Radierer (E)', icon('eraser'), () => setMode('eraser')),
    fill: toolBtn('Füllen (F)', icon('fill'), () => setMode('fill')),
  };
  const sizeBtns = SIZES.map((_, i) => toolBtn(`Strichstärke ${i + 1}`, h('i', { style: `width:${[5, 9, 15, 23][i]}px;height:${[5, 9, 15, 23][i]}px` }), () => setSize(i)));
  const undoBtn = toolBtn('Zurück (Strg+Z)', icon('undo'), () => act(['u']));
  const clearBtn = toolBtn('Neues Blatt', icon('trash'), () => act(['c']));
  const colorBtns = COLORS.map(([hex, label], i) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: () => {
    tool.color = i;
    if (tool.mode === 'eraser') tool.mode = 'brush';
    sfx('place');
    syncTools();
  } }, pencil(hex)));
  tools.append(h('div', { class: 'kr-row2' }, modeBtns.brush, modeBtns.fill, modeBtns.eraser, sizeBtns, undoBtn, clearBtn), h('div', { class: 'kr-pencils' }, colorBtns));
  const mayErase = () => view?.settings.mode !== 'blitz';

  function syncTools() {
    colorBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === tool.color && tool.mode !== 'eraser')));
    for (const [mode, b] of Object.entries(modeBtns)) b.setAttribute('aria-pressed', String(tool.mode === mode));
    sizeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === tool.size && tool.mode !== 'fill')));
    const free = mayErase();
    for (const b of [modeBtns.eraser, undoBtn, clearBtn]) b.hidden = !free;
    undoBtn.disabled = board.weight() === 0;
    clearBtn.disabled = board.isBlank();
  }

  /* ------------------------------------------------------------ chat */

  function addChat(msg) {
    if (!online || !msg) return;
    const kind = ['msg', 'sys', 'good', 'close', 'inner'].includes(msg.kind) ? msg.kind : 'sys';
    const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    log.append(h('p', { class: `is-${kind}` }, msg.name ? h('b', null, `${String(msg.name).slice(0, 24)}: `) : null, String(msg.text || '').slice(0, 120)));
    while (log.childElementCount > 80) log.firstChild.remove();
    if (stick || msg.id === selfId) log.scrollTop = log.scrollHeight;
    if (kind === 'close') sfx('tone', 330, 0.09, 'triangle', 0.07, 440);
    else if (kind === 'good') {
      sfx(msg.id === selfId ? 'powerup' : 'score');
      stamp(msg.id === selfId ? 'Richtig!' : `${String(msg.text).split(' ')[0]} hat es`);
    }
  }
  function stamp(text) {
    root.querySelector('.kr-stempel')?.remove();
    const el = h('div', { class: 'kr-stempel', 'aria-hidden': 'true' }, text);
    pad.append(el);
    later(() => el.remove(), 1600);
  }

  /** Sends a chat line to everyone (ids null) or to the listed players. */
  function chat(msg, ids = null) {
    if (!online) return;
    if (!ids) {
      net.send('kr-chat', msg);
      addChat(msg);
      return;
    }
    for (const id of ids) {
      if (id === selfId) addChat(msg);
      else net.send('kr-chat', msg, id);
    }
  }

  /* ------------------------------------------------------------ engine (host / local) */

  const nameOf = (id) => roster().find((p) => p.id === id)?.name ?? G.scores.get(id)?.name ?? 'Jemand';

  function entry(id) {
    let e = G.scores.get(id);
    if (!e) G.scores.set(id, (e = { score: 0, delta: 0, guessed: false, name: nameOf(id) }));
    return e;
  }

  const blitz = () => G.settings.mode === 'blitz';
  const drawTime = () => (blitz() ? G.settings.blitz : G.settings.time);
  const timed = () => ['draw', 'ready'].includes(G.phase) || (G.phase === 'post' && G.until < Infinity) || (online && (G.phase === 'pick' || G.phase === 'reveal'));

  function publicState() {
    const list = roster().map((p) => {
      const e = G.scores.get(p.id);
      return { id: p.id, name: String(p.name), connected: p.connected !== false, score: e?.score || 0, delta: e?.delta || 0, guessed: Boolean(e?.guessed) };
    });
    // Players who left keep their place in the final ranking.
    for (const [id, e] of G.scores) {
      if (e.score > 0 && !list.some((p) => p.id === id)) list.push({ id, name: e.name, connected: false, score: e.score, delta: e.delta, guessed: e.guessed });
    }
    const { custom, ...settings } = G.settings;
    const P = G.post;
    return {
      phase: G.phase, settings: { ...settings, own: parseCustom(custom).length }, round: G.round, turn: G.turn, drawer: G.drawer,
      left: timed() ? Math.max(0, G.until - (paused ? pausedAt : now())) : 0, free: G.phase === 'post' && G.until === Infinity,
      mask: G.phase === 'draw' ? G.mask.join('') : '', word: G.phase === 'reveal' ? G.word : '', level: G.level, reason: G.reason,
      ink: board.weight(), players: list,
      post: P ? {
        step: P.step - P.first + 1, steps: P.last - P.first + 1, kind: kindOf(P.step),
        done: G.phase === 'post' ? workers().filter((w) => pageOf(w).done).map((w) => w.id) : [],
        busy: G.phase === 'post' ? workers().map((w) => w.id) : [],
        at: P.at, books: P.books.length, owner: G.phase === 'album' ? P.books[P.at.b].owner : null, hearts: G.phase === 'album' ? P.hearts : {},
        size: G.phase === 'album' ? P.books[P.at.b].pages.length : 0,
      } : null,
    };
  }

  function emit() {
    if (online && net.isHost) net.send('kr-state', publicState());
    render();
    saveTable();
  }

  function sendSecret(id) {
    if (!online || id === selfId) return;
    const data = { turn: G.turn };
    if (G.phase === 'pick' && id === G.drawer) data.choices = G.choices;
    else if (['ready', 'draw'].includes(G.phase) && (id === G.drawer || G.scores.get(id)?.guessed)) data.word = G.word;
    else return;
    net.send('kr-secret', data, id);
  }

  function wordPool() {
    const custom = parseCustom(G.settings.custom);
    return { custom, only: G.settings.customOnly && custom.length >= 3 };
  }

  function drawWords(count) {
    const { custom, only } = wordPool();
    const pool = only ? custom : poolOf(G.settings.packs);
    const fresh = (list) => shuffle(list.filter((w) => !G.used.has(norm(w))));
    let base = fresh(pool);
    // A short own list offers fewer choices rather than repeating a word.
    if (!base.length) { G.used.clear(); base = fresh(pool); }
    const own = only ? [] : fresh(custom);
    const out = [];
    while (out.length < count) {
      const next = own.length && Math.random() < 0.6 ? own.pop() : base.pop();
      if (!next) break;
      if (!out.some((w) => norm(w) === norm(next))) out.push(next);
    }
    return out;
  }

  function startGame() {
    const need = G.settings.mode === 'post' ? 3 : 2;
    if (connected().length < need) return;
    G.scores = new Map();
    for (const p of connected()) entry(p.id);
    G.reason = '';
    G.round = 1;
    if (online) chat({ kind: 'sys', text: `Los geht es: ${MODES[G.settings.mode][0]}` });
    if (G.settings.mode === 'post') return startPost();
    G.queue = connected().map((p) => p.id);
    G.drawn = new Set();
    nextTurn();
  }

  function nextTurn() {
    G.gone = 0;
    G.lonely = 0;
    G.word = '';
    G.mask = [];
    G.reason = '';
    for (const e of G.scores.values()) { e.delta = 0; e.guessed = false; }
    G.order = [];
    for (;;) {
      if (connected().length < 2) return finish('Es sind zu wenige Leute übrig.');
      if (!G.queue.length) {
        if (G.round >= G.settings.rounds) return finish('');
        G.round++;
        G.drawn = new Set();
        G.queue = connected().map((p) => p.id);
      }
      const id = G.queue.shift();
      if (!connected().some((p) => p.id === id)) continue;
      G.drawer = id;
      break;
    }
    G.drawn.add(G.drawer);
    entry(G.drawer);
    G.turn++;
    G.choices = drawWords(blitz() ? 1 : G.settings.choices);
    board.reset();
    if (!online) G.phase = 'handover';
    else if (G.choices.length === 1) return setWord(0);
    else G.phase = 'pick';
    G.until = now() + PICK_MS;
    emit();
    sendSecret(G.drawer);
  }

  function setWord(i) {
    if (!G.choices[i]) return;
    G.word = G.choices[i];
    G.level = levelOf(G.word);
    G.used.add(norm(G.word));
    G.mask = [...G.word].map((c) => (isLetter(c) ? '_' : c));
    if (G.choices.length > 1) return startDrawing();
    // Nothing to choose: a short moment to read the word before the clock runs.
    G.phase = 'ready';
    G.until = now() + 3000;
    emit();
    sendSecret(G.drawer);
  }

  function startDrawing() {
    const n = [...G.word].filter(isLetter).length;
    const count = blitz() || !G.settings.hints || n <= 2 ? 0 : n <= 4 ? 1 : n <= 7 ? 2 : n <= 11 ? 3 : 4;
    G.total = drawTime() * 1000;
    G.until = now() + G.total;
    G.hints = Array.from({ length: count }, (_, k) => G.total * (count === 1 ? 0.35 : 0.55 - (0.4 * k) / (count - 1)));
    G.phase = 'draw';
    emit();
    sendSecret(G.drawer);
    chat({ kind: 'sys', text: `${nameOf(G.drawer)} zeichnet` });
  }

  function revealLetter() {
    const hidden = G.mask.map((c, i) => (c === '_' ? i : -1)).filter((i) => i >= 0);
    if (hidden.length <= 1) return;
    const i = pick(hidden);
    G.mask[i] = [...G.word][i];
    sfx('click');
    emit();
  }

  const eligible = () => connected().filter((p) => p.id !== G.drawer);
  const allGuessed = () => eligible().length > 0 && G.order.length > 0 && eligible().every((p) => G.scores.get(p.id)?.guessed);

  function correct(id) {
    const e = entry(id);
    const frac = Math.max(0, Math.min(1, (G.until - now()) / G.total));
    const raw = 60 + 240 * frac + ([40, 20, 10][G.order.length] || 0);
    e.guessed = true;
    e.delta = Math.round((raw * LEVEL_FACTOR[G.level ?? 1]) / 5) * 5;
    e.score += e.delta;
    G.order.push(id);
  }

  function hostSay(id, raw) {
    const player = roster().find((p) => p.id === id);
    if (!player || typeof raw !== 'string') return;
    const text = cleanText(raw, SAY_MAX);
    if (!text) return;
    const t = now();
    const bucket = (rate.get(id) || []).filter((at) => t - at < 3000);
    if (bucket.length >= 5) return chat({ kind: 'sys', text: 'Nicht so schnell' }, [id]);
    bucket.push(t);
    rate.set(id, bucket);
    const msg = { kind: 'msg', id, name: player.name, text };
    if (G.phase !== 'draw') return chat(msg);
    // People who know the word only talk among themselves.
    if (id === G.drawer || G.scores.get(id)?.guessed) return chat({ ...msg, kind: 'inner' }, [G.drawer, ...G.order]);
    const verdict = judge(text, G.word);
    if (verdict === 'miss') return chat(msg);
    if (verdict === 'close') return chat({ kind: 'close', id, text: `„${text}“ ist fast richtig!` }, [id]);
    correct(id);
    chat({ kind: 'good', id, text: `${player.name} hat das Wort erraten` });
    sendSecret(id);
    if (allGuessed()) endTurn('all');
    else emit();
  }

  function endTurn(reason) {
    if (G.phase !== 'draw') return;
    const got = G.order.length;
    if (got && reason !== 'left') {
      const sum = G.order.reduce((s, id) => s + (G.scores.get(id)?.delta || 0), 0);
      const share = online ? sum / Math.max(got, eligible().length) : sum / 2;
      const d = entry(G.drawer);
      d.delta = Math.round(share / 5) * 5;
      d.score += d.delta;
    }
    G.reason = reason;
    G.phase = 'reveal';
    G.gone = 0;
    G.until = now() + (blitz() ? 3800 : 6500);
    chat({ kind: 'sys', text: `Das Wort war „${G.word}“` });
    emit();
  }

  function finish(reason) {
    G.phase = 'end';
    G.reason = reason;
    G.drawer = null;
    emit();
  }

  function toLobby() {
    G.phase = online ? 'lobby' : 'setup';
    G.drawer = null;
    G.round = 0;
    G.word = '';
    G.reason = '';
    G.scores = new Map();
    G.post = null;
    logs.clear();
    G.turn++;
    board.reset();
    emit();
  }

  /* ---------- Stille Post */

  // Even pages hold text, odd pages a drawing. Page s of book b belongs to person (b + s - first) of the circle.
  const kindOf = (step) => (step % 2 ? 'draw' : 'text');
  function workers(step = G.post.step) {
    const { ids, books, first } = G.post;
    if (!online) return [{ id: ids[step - first], b: 0, s: step }];
    return books.map((_, b) => ({ id: ids[(b + step - first) % ids.length], b, s: step }));
  }
  const pageOf = ({ b, s }) => G.post.books[b].pages[s];
  const workOf = (id) => (G.phase === 'post' ? workers().find((w) => w.id === id) : null);

  function startPost() {
    const ids = shuffle(connected().map((p) => p.id));
    const first = G.settings.ownStart ? 0 : 1;
    const steps = Math.min(ids.length, 8);
    G.post = {
      ids, first, step: first - 1, last: first + steps - 1, hearts: {}, at: { b: 0, p: 0 }, away: 0,
      books: (online ? ids : [ids[0]]).map((id) => ({ owner: id, pages: first ? [{ kind: 'text', by: null, text: drawWords(1)[0], done: true }] : [] })),
    };
    G.post.books.forEach((b) => b.pages[0] && G.used.add(norm(b.pages[0].text)));
    G.turn++;
    nextStep();
  }

  function nextStep() {
    const P = G.post;
    P.step++;
    P.away = 0;
    logs.clear();
    if (P.step > P.last) return startAlbum();
    const kind = kindOf(P.step);
    for (const w of workers()) {
      const page = { kind, by: w.id, text: '', done: false };
      if (kind === 'draw') {
        const l = createLog();
        logs.set(`${w.b}:${w.s}`, l);
        page.ops = l.ops;
      } else if (!P.step) page.ideas = drawWords(3);
      P.books[w.b].pages[w.s] = page;
    }
    const secs = G.settings.post;
    G.total = secs * 1000 * (kind === 'text' ? 0.6 : 1);
    G.until = secs ? now() + G.total : Infinity;
    G.turn++;
    G.phase = online ? 'post' : 'handover';
    G.drawer = online ? null : workers()[0].id;
    task = null;
    emit();
    if (online) for (const w of workers()) giveTask(w.id);
  }

  function taskFor(id) {
    const w = workOf(id);
    if (!w) return null;
    const page = pageOf(w);
    const prev = G.post.books[w.b].pages[w.s - 1];
    return {
      turn: G.turn, kind: page.kind, done: page.done, text: page.text, ideas: page.ideas || null,
      ops: page.kind === 'draw' ? logs.get(`${w.b}:${w.s}`).ops : null,
      prev: prev ? { kind: prev.kind, text: prev.text || '', ops: prev.ops || null } : null,
    };
  }
  function giveTask(id) {
    const t = taskFor(id);
    if (!t) return;
    if (id === selfId || !online) takeTask(t);
    else sendBig('kr-task', t, id);
  }

  function finalizeStep() {
    for (const w of workers()) {
      const page = pageOf(w);
      const pages = G.post.books[w.b].pages;
      if (page.kind === 'draw') page.ops = logs.get(`${w.b}:${w.s}`)?.ops ?? page.ops;
      else if (!page.text) {
        // Nobody wrote anything: the last known text travels on.
        page.text = pages[w.s - 2]?.text || page.ideas?.[0] || drawWords(1)[0];
        page.auto = true;
      }
      delete page.ideas;
      page.done = true;
    }
    nextStep();
  }

  function postTick(t) {
    const P = G.post;
    const open = workers().filter((w) => !pageOf(w).done);
    if (!open.length) return finalizeStep();
    if (!online) { if (t >= G.until) { finishPage(true); } return; }
    const here = new Set(connected().map((p) => p.id));
    if (open.some((w) => here.has(w.id))) P.away = 0;
    else if (!(P.away ||= t) || t - P.away > POST_AWAY_MS) return finalizeStep();
    if (t > G.until + 1500) finalizeStep(); // a moment for the last strokes to arrive
  }

  function startAlbum() {
    const P = G.post;
    G.drawer = null;
    for (const b of P.books) {
      const texts = b.pages.filter((p) => p.kind === 'text');
      b.arrived = texts.length > 1 && !texts[texts.length - 1].auto && judge(texts[texts.length - 1].text, texts[0].text) === 'hit';
    }
    G.phase = 'album';
    P.at = { b: 0, p: 0 };
    G.turn++;
    scorePost();
    shareBook();
    emit();
  }
  const bookData = () => {
    const b = G.post.books[G.post.at.b];
    return { b: G.post.at.b, turn: G.turn, arrived: b.arrived, pages: b.pages.map((p) => ({ kind: p.kind, by: p.by, name: p.by ? nameOf(p.by) : '', text: p.text || '', ops: p.ops || null })) };
  };
  function shareBook(to) {
    if (online) sendBig('kr-book', bookData(), to);
    if (!to) book = bookData();
  }
  function scorePost() {
    const P = G.post;
    for (const e of G.scores.values()) e.score = 0;
    P.books.forEach((b, i) => {
      b.pages.forEach((p, s) => { if (p.by) entry(p.by).score += HEART * (P.hearts[`${i}:${s}`]?.length || 0); });
      const shown = i < P.at.b || (i === P.at.b && P.at.p === b.pages.length - 1);
      if (b.arrived && shown) for (const id of new Set(b.pages.map((p) => p.by).filter(Boolean))) entry(id).score += ARRIVED;
    });
  }
  function turnPage(id) {
    const P = G.post;
    if (G.phase !== 'album' || (online && id !== selfId && id !== P.books[P.at.b].owner)) return;
    if (P.at.p < P.books[P.at.b].pages.length - 1) P.at.p++;
    else if (P.at.b < P.books.length - 1) {
      P.at = { b: P.at.b + 1, p: 0 };
      shareBook();
    } else return finish('');
    scorePost();
    emit();
  }
  function giveHeart(id, b, p, on) {
    const page = G.post?.books[b]?.pages[p];
    if (G.phase !== 'album' || !page?.by || page.by === id || (online && !roster().some((x) => x.id === id))) return;
    const key = `${b}:${p}`;
    const list = (G.post.hearts[key] || []).filter((x) => x !== id);
    if (on) list.push(id);
    G.post.hearts[key] = list;
    scorePost();
    emit();
  }

  /* ---------- clock and people */

  function hostTick() {
    if (paused) return;
    const t = now();
    if (G.phase === 'ready' && t >= G.until) return startDrawing();
    if (G.phase === 'draw') {
      while (G.hints.length && G.until - t <= G.hints[0]) { G.hints.shift(); revealLetter(); }
      if (t >= G.until) return endTurn('time');
    }
    if (G.phase === 'post') { postTick(t); if (G.phase !== 'post') return; }
    if (!online) return;
    if (G.gone && t - G.gone > GRACE_MS && ['pick', 'ready', 'draw'].includes(G.phase)) {
      chat({ kind: 'sys', text: `${nameOf(G.drawer)} ist weg, weiter geht es` });
      if (G.phase === 'draw') return endTurn('left');
      return nextTurn();
    }
    if (G.phase === 'draw') {
      G.lonely = eligible().length ? 0 : G.lonely || t;
      if (G.lonely && t - G.lonely > GRACE_MS) return endTurn('alone');
    }
    if (G.phase === 'pick' && t >= G.until && !G.gone) return setWord(Math.floor(Math.random() * G.choices.length));
    if (G.phase === 'reveal' && t >= G.until) return nextTurn();
    // Heartbeat: heals clients that missed something.
    if (t - G.beat > 4000 && G.phase !== 'lobby') {
      G.beat = t;
      net.send('kr-state', publicState());
      saveTable();
    }
  }

  function playersChanged() {
    if (!net.isHost) return render();
    const here = connected().map((p) => p.id);
    for (const p of connected()) { const e = G.scores.get(p.id); if (e) e.name = String(p.name); }
    if (['pick', 'ready', 'draw', 'reveal'].includes(G.phase)) {
      // Late joiners get a turn in the running round.
      for (const id of here) {
        if (!G.drawn.has(id) && !G.queue.includes(id)) G.queue.push(id);
        entry(id);
      }
      if (G.phase !== 'reveal') G.gone = here.includes(G.drawer) ? 0 : G.gone || now();
      if (G.phase === 'draw' && allGuessed()) return endTurn('all');
    }
    emit();
  }

  function saveTable() {
    if (!online || !net.isHost) return;
    const t = now();
    const { scores, used, drawn, until, gone, lonely, beat, locals, names, ...rest } = G;
    table.save({
      ...rest, left: until === Infinity ? null : until - t, scores: [...scores], used: [...used].slice(-400), drawn: [...drawn],
      ops: board.ops(), logs: [...logs].map(([k, l]) => [k, l.ops]),
    });
  }
  function restoreTable() {
    const t = table.load();
    if (!t) return;
    const { left, scores, used, drawn, ops, logs: saved, ...rest } = t;
    Object.assign(G, rest, { until: left === null ? Infinity : now() + Math.max(left, 1500), scores: new Map(scores), used: new Set(used), drawn: new Set(drawn), settings: cleanSettings(rest.settings) });
    for (const [k, list] of saved) {
      const l = createLog();
      l.load(list);
      logs.set(k, l);
    }
    if (G.phase === 'draw') board.load(ops);
    if (G.phase === 'album') book = bookData();
    if (G.phase === 'post') { const own = taskFor(selfId); if (own) takeTask(own); }
  }

  /* ------------------------------------------------------------ one device */

  function startLocal() {
    saveSettings();
    G.locals = G.names.map((n, i) => ({ id: `p${i}`, name: n.trim() || `Person ${i + 1}`, connected: true }));
    startGame();
  }
  function award(id) {
    if (G.phase !== 'draw' || paused) return;
    if (id) { correct(id); sfx('powerup'); }
    endTurn(id ? 'guess' : 'giveup');
  }

  /* ------------------------------------------------------------ drawing */

  const postDrawing = () => view?.phase === 'post' && task?.kind === 'draw' && !task.done && task.turn === view.turn;
  const canDraw = () => Boolean(view) && !paused && ((view.phase === 'draw' && (!online || view.drawer === selfId)) || postDrawing());

  function ink(ev) {
    if (!board.apply(ev)) return false;
    outbox.push(ev);
    lastInkAt = now();
    return true;
  }
  function act(ev) {
    if (!canDraw() || !mayErase()) return;
    endStroke();
    if (ink(ev)) sfx(ev[0] === 'c' ? 'card' : 'click');
    syncTools();
  }
  function toBoard(e) {
    const r = canvas.getBoundingClientRect();
    return [clampInt(((e.clientX - r.left) / Math.max(1, r.width)) * LW, 0, LW), clampInt(((e.clientY - r.top) / Math.max(1, r.height)) * LH, 0, LH)];
  }
  function onDown(e) {
    if (!canDraw() || stroke || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const [x, y] = toBoard(e);
    if (tool.mode === 'fill') {
      if (ink(['f', tool.color, x, y])) { sfx('place'); syncTools(); }
      return;
    }
    const rub = tool.mode === 'eraser';
    if (!ink(['b', rub ? PAPER : tool.color, Math.round(SIZES[tool.size] * (rub ? 1.7 : 1)), x, y])) return;
    stroke = { id: e.pointerId, x, y };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer may already be gone */ }
  }
  function onMove(e) {
    if (!stroke || e.pointerId !== stroke.id) return;
    if (!canDraw()) return endStroke();
    const batch = ['p'];
    const events = e.getCoalescedEvents?.();
    for (const ce of events?.length ? events : [e]) {
      const [x, y] = toBoard(ce);
      if (Math.hypot(x - stroke.x, y - stroke.y) < 3) continue;
      stroke.x = x;
      stroke.y = y;
      batch.push(x, y);
    }
    if (batch.length === 1 || !board.apply(batch)) return;
    lastInkAt = now();
    const last = outbox[outbox.length - 1];
    if (last?.[0] === 'p' && last.length + batch.length <= 600) last.push(...batch.slice(1));
    else outbox.push(batch);
  }
  function endStroke() {
    if (!stroke) return;
    const { id } = stroke;
    stroke = null;
    ink(['e']);
    if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
    syncTools();
  }
  const onUp = (e) => { if (stroke && e.pointerId === stroke.id) endStroke(); };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, onUp);

  function onKey(e) {
    if (!canDraw() || e.altKey || e.target.matches?.('input,textarea')) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z') { e.preventDefault(); act(['u']); return; }
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (key === 'z') act(['u']);
    else if (key === 'b') setMode('brush');
    else if (key === 'e') setMode('eraser');
    else if (key === 'f') setMode('fill');
    else if (key >= '1' && key <= '4') setSize(Number(key) - 1);
    else if (key === 'delete') act(['c']);
  }
  window.addEventListener('keydown', onKey);
  offs.push(() => window.removeEventListener('keydown', onKey));

  function flush(force = false) {
    if (!outbox.length || !view) return;
    const inPost = view.phase === 'post';
    if (inPost && !force && now() - lastFlush < POST_INK_MS) return;
    lastFlush = now();
    const events = outbox;
    outbox = [];
    if (inPost) {
      const w = authoritative() ? workOf(online ? selfId : G.drawer) : null;
      if (w) for (const ev of events) logs.get(`${w.b}:${w.s}`).apply(ev);
      if (authoritative()) return;
    } else if (!online || view.drawer !== selfId) return;
    // Stay far below the message size limit even after a long stall.
    for (let i = 0; i < events.length; i += 40) {
      const data = { turn: view.turn, e: events.slice(i, i + 40) };
      if (net.isHost) net.send('kr-ink', data);
      else tellHost(inPost ? 'kr-pdraw' : 'kr-draw', data);
    }
  }

  /* ---------- Stille Post, this player's page */

  function takeTask(t) {
    task = t;
    postInput.value = t.text || '';
    outbox = [];
    padKey = '';
    render();
  }

  function finishPage(auto = false) {
    if (!task || task.done || view?.phase !== 'post' || paused) return;
    endStroke();
    const text = cleanText(postInput.value, TEXT_MAX);
    if (task.kind === 'text' && !text && !auto) return;
    if (task.kind === 'draw' && board.isBlank() && !auto) return;
    flush(true);
    task.done = true;
    task.text = text;
    postInput.blur();
    sfx('card');
    if (authoritative()) {
      const w = workOf(online ? selfId : G.drawer);
      if (w) { const page = pageOf(w); if (page.kind === 'text') page.text = text; page.done = true; }
      emit();
    } else if (task.kind === 'text') tellHost('kr-pdone', { turn: task.turn, text });
    else sendBig('kr-pdone', { turn: task.turn, ops: board.ops() }, hostId()); // the full picture, in case a bundle got lost
    render();
  }

  /* ------------------------------------------------------------ network */

  function sendBig(type, obj, to) {
    if (online && !net.isHost && !to) return;
    const s = JSON.stringify(obj);
    const n = Math.ceil(s.length / CHUNK);
    const id = Math.random().toString(36).slice(2, 8);
    for (let i = 0; i < n; i++) net.send(type, { id, i, n, s: s.slice(i * CHUNK, (i + 1) * CHUNK) }, to);
  }
  /** Collects the pieces of one sender; calls fn with the parsed object once all are there. */
  const big = (type, fn) => (data, from) => {
    const key = `${type}|${from}`;
    if (!Number.isInteger(data.n) || data.n < 1 || data.n > 40 || typeof data.s !== 'string') return;
    if (data.i === 0) incoming.set(key, { id: data.id, parts: [] });
    const box = incoming.get(key);
    if (!box || box.id !== data.id) return;
    box.parts[data.i] = data.s;
    if (data.i < data.n - 1) return;
    incoming.delete(key);
    let obj = null;
    try { obj = JSON.parse(box.parts.join('')); } catch { return; }
    fn(obj, from);
  };

  function requestSync() {
    if (!online || net.isHost) return;
    lastSync = now();
    tellHost('kr-sync', {});
  }

  if (online) {
    const syncedAt = new Map();
    const fromHost = (fn) => (data, from) => { if (!destroyed && !net.isHost && data && from === hostId()) fn(data, from); };
    const asHost = (fn) => (data, from) => { if (!destroyed && net.isHost && from !== selfId) fn(data || {}, from); };
    offs.push(
      net.on('kr-sync', asHost((_, from) => {
        if (now() - (syncedAt.get(from) || -1e9) < 700) return;
        syncedAt.set(from, now());
        entry(from).name = String(nameOf(from));
        net.send('kr-state', publicState(), from);
        sendSecret(from);
        if (G.phase === 'post') giveTask(from);
        if (G.phase === 'album') shareBook(from);
        sendBig('kr-canvas', { turn: G.turn, ops: G.phase === 'draw' || G.phase === 'reveal' ? board.ops() : [] }, from);
      })),
      net.on('kr-say', asHost((data, from) => hostSay(from, data.text))),
      net.on('kr-pick', asHost((data, from) => { if (G.phase === 'pick' && from === G.drawer && data.turn === G.turn) setWord(Number(data.i)); })),
      net.on('kr-draw', asHost((data, from) => {
        if (from !== G.drawer || data.turn !== G.turn || G.phase !== 'draw' || !Array.isArray(data.e)) return;
        const accepted = data.e.slice(0, 64).filter((ev) => !(blitz() && ['u', 'c'].includes(ev?.[0])) && board.apply(ev, false));
        if (accepted.length) net.send('kr-ink', { turn: G.turn, e: accepted });
      })),
      net.on('kr-pdraw', asHost((data, from) => {
        const w = workOf(from);
        if (!w || data.turn !== G.turn || pageOf(w).kind !== 'draw' || pageOf(w).done || !Array.isArray(data.e)) return;
        for (const ev of data.e.slice(0, 64)) logs.get(`${w.b}:${w.s}`).apply(ev);
      })),
      net.on('kr-ptext', asHost((data, from) => {
        const w = workOf(from);
        if (w && data.turn === G.turn && pageOf(w).kind === 'text' && !pageOf(w).done) pageOf(w).text = cleanText(data.text, TEXT_MAX);
      })),
      net.on('kr-pdone', asHost((data, from) => {
        const w = workOf(from);
        const done = (d) => {
          if (d.turn !== G.turn || !workOf(from)) return;
          const page = pageOf(w);
          if (page.done) return;
          if (page.kind === 'text') page.text = cleanText(d.text, TEXT_MAX) || page.text;
          else if (Array.isArray(d.ops)) logs.get(`${w.b}:${w.s}`).load(d.ops);
          page.done = true;
          emit();
        };
        if (!w) return;
        if ('s' in data) big('kr-pdone', done)(data, from);
        else done(data);
      })),
      net.on('kr-turn', asHost((data, from) => { if (G.phase === 'album' && data.b === G.post.at.b && data.p === G.post.at.p) turnPage(from); })),
      net.on('kr-heart', asHost((data, from) => giveHeart(from, data.b, data.p, data.on === true))),
      net.on('kr-state', fromHost((data) => {
        if (!Array.isArray(data.players)) return;
        const first = !remote;
        if (first || remote.turn !== data.turn) {
          if (data.phase !== 'album' && !(task?.turn === data.turn)) board.reset();
          outbox = [];
          padKey = '';
          stroke = null;
        }
        remote = data;
        remoteUntil = now() + (Number(data.left) || 0);
        render();
        const drawing = data.drawer === selfId;
        const quiet = !drawing || (!stroke && !outbox.length && now() - lastInkAt > 2000);
        // Canvas out of step or a private message lost while reconnecting: fetch everything again.
        const stale = data.phase === 'draw' && quiet && board.weight() !== data.ink;
        const insider = drawing || data.players.some((p) => p.id === selfId && p.guessed);
        const known = secret?.turn === data.turn ? secret : null;
        const missing = (drawing && data.phase === 'pick' && !known?.choices) || (insider && ['ready', 'draw'].includes(data.phase) && !known?.word)
          || (data.phase === 'post' && data.post.busy.includes(selfId) && task?.turn !== data.turn)
          || (data.phase === 'album' && book?.b !== data.post.at.b);
        if (synced && !first && (stale || missing) && now() - lastSync > 3000) requestSync();
      })),
      net.on('kr-secret', fromHost((data) => { secret = data; render(); })),
      net.on('kr-ink', fromHost((data) => {
        if (!remote || data.turn !== remote.turn || remote.drawer === selfId || !Array.isArray(data.e)) return;
        for (const ev of data.e) board.apply(ev, false);
      })),
      net.on('kr-canvas', fromHost(big('kr-canvas', (data) => {
        synced = true;
        // A drawer with unsent strokes keeps the local picture.
        if (!remote || data.turn !== remote.turn || stroke || outbox.length || !['draw', 'reveal'].includes(remote.phase)) return;
        board.load(data.ops);
        syncTools();
      }))),
      net.on('kr-task', fromHost(big('kr-task', (data) => { if (!(task?.turn === data.turn && task.done && !data.done)) takeTask(data); }))),
      net.on('kr-book', fromHost(big('kr-book', (data) => { book = data; padKey = ''; render(); }))),
      net.on('kr-chat', fromHost(addChat)),
      net.onPlayers(() => { if (!destroyed) playersChanged(); }),
    );
  }

  /* ------------------------------------------------------------ view */

  function buildView() {
    if (authoritative()) {
      const s = publicState();
      const mine = !online || G.drawer === selfId;
      if (G.phase === 'pick' && mine) s.choices = G.choices;
      if (['ready', 'draw'].includes(G.phase) && ((online && mine) || G.scores.get(selfId)?.guessed || (!online && G.phase === 'ready'))) s.word = G.word;
      return s;
    }
    if (!remote) return null;
    const s = { ...remote, left: Math.max(0, remoteUntil - now()) };
    if (secret?.turn === s.turn) {
      if (secret.word) s.word = secret.word;
      if (secret.choices && s.phase === 'pick') s.choices = secret.choices;
    }
    return s;
  }
  const playerIn = (v, id) => v.players.find((p) => p.id === id);
  const labelOf = (v, id) => (online && id === selfId ? 'Du' : playerIn(v, id)?.name ?? 'Jemand');

  function render() {
    if (destroyed) return;
    view = buildView();
    const v = view;
    const inGame = Boolean(v) && !['lobby', 'setup', 'end'].includes(v.phase);
    setup.hidden = inGame;
    play.hidden = !inGame;
    if (!inGame) {
      if (stroke) endStroke();
      renderSetup(v);
      if (v?.phase === 'end') reportScore(v);
      const key = `${v?.phase}|${v?.turn}`;
      if (key !== lastPhaseKey) {
        lastPhaseKey = key;
        panelBody.scrollTop = 0;
        if (v?.phase === 'end') { sfx('powerup'); confetti(root, COLORS.slice(4).map((c) => c[0]), 'kr-konf'); }
      }
      return;
    }
    const mine = online && v.drawer === selfId;
    const phaseKey = `${v.phase}|${v.turn}`;
    const fresh = phaseKey !== lastPhaseKey;
    if (fresh) {
      lastPhaseKey = phaseKey;
      lastSec = -1;
      peek = false;
      if (!canDraw() && stroke) endStroke();
      if (['pick', 'ready', 'post'].includes(v.phase)) Object.assign(tool, { color: 0, size: 1, mode: 'brush' });
      if (mine && ['pick', 'ready'].includes(v.phase)) sfx('powerup');
      else if (['pick', 'post', 'album', 'reveal'].includes(v.phase)) sfx('card');
      if (mine && document.activeElement === sayInput) sayInput.blur();
    }
    const drawing = canDraw();
    tools.hidden = !drawing;
    root.classList.toggle('is-draw', drawing);
    canvas.classList.toggle('kr-live', drawing);
    reportScore(v);
    renderSlip(v);
    renderPeople(v);
    renderPad(v);
    renderSide(v);
    syncTools();
    updateTime();
    if (fresh && online && v.phase === 'draw' && !mine && !touch) sayInput.focus({ preventScroll: true });
  }

  function reportScore(v) {
    const score = online ? playerIn(v, selfId)?.score ?? 0 : Math.max(0, ...v.players.map((p) => p.score));
    if (score !== lastScore) onScore?.((lastScore = score));
  }

  function renderSlip(v) {
    const { mode, rounds } = v.settings;
    const P = v.post;
    setText(slipLeft, v.phase === 'album' ? `Heft ${P.at.b + 1} von ${P.books}` : mode === 'post' ? `Blatt ${P.step} von ${P.steps}` : `Runde ${v.round} von ${rounds}`);
    const mine = online && v.drawer === selfId;
    const name = v.drawer ? labelOf(v, v.drawer) : '';
    let small = '';
    let strong = '';
    let good = false;
    let mask = '';
    if (v.phase === 'handover') [small, strong] = ['Gerät weitergeben', `${name} ist dran`];
    else if (v.phase === 'pick') [small, strong] = mine || !online ? ['Du bist dran', 'Such dir ein Wort aus'] : [`${name} ist dran`, 'Wort wird gewählt'];
    else if (v.phase === 'ready') [small, strong] = v.word ? ['Gleich zeichnest du', v.word] : ['Augen auf', `${name} zeichnet gleich`];
    else if (v.phase === 'reveal') { [small, strong] = ['Das Wort war', v.word]; good = true; }
    else if (v.phase === 'draw') {
      if (online && v.word) { [small, strong] = [mine ? 'Zeichne' : 'Du hast es', v.word]; good = !mine; }
      else {
        mask = v.mask;
        const n = [...mask].filter((c) => c === '_' || isLetter(c)).length;
        small = `${n} Buchstaben${online ? `, ${name} zeichnet` : ''}`;
      }
    } else if (v.phase === 'post') {
      if (!task || task.turn !== v.turn) [small, strong] = ['Stille Post', online && !P.busy.includes(selfId) ? 'Du schaust zu' : 'Blatt kommt …'];
      else if (task.kind === 'draw') [small, strong] = ['Zeichne', task.prev.text];
      else [small, strong] = task.prev ? ['Was siehst du hier?', 'Schreib es auf'] : ['Denk dir etwas aus', 'Was sollen andere zeichnen?'];
    } else if (v.phase === 'album') {
      const page = book?.b === P.at.b ? book.pages[P.at.p] : null;
      small = P.at.p === 0 ? 'So fing es an' : page?.kind === 'draw' ? `${page.by === selfId ? 'Du hast' : `${page.name} hat`} gezeichnet` : `${page?.by === selfId ? 'Du hast' : `${page?.name ?? ''} hat`} darin gesehen`;
      strong = page?.kind === 'text' ? page.text : page ? `Aus „${book.pages[P.at.p - 1]?.text}“` : 'Heft wird geöffnet …';
    }
    sections(slipMid, [
      { k: 's', sig: small, build: () => h('small', null, small) },
      mask ? { k: 'm', sig: mask, build: () => {
        const chars = [...mask];
        const old = slipMid.querySelector('.kr-letters')?.dataset.m ?? '';
        return h('div', { class: `kr-letters${chars.length > 12 ? ' is-long' : ''}`, 'data-m': mask, 'aria-label': `Wort: ${mask.replace(/_/g, ' _ ')}` },
          chars.map((c, i) => h('i', { class: c === ' ' ? 'gap' : c !== '_' && isLetter(c) && old[i] === '_' ? 'on' : '' }, c === '_' || c === ' ' ? '' : c)));
      } } : { k: 'w', sig: [strong, good], build: () => h('strong', { class: good ? 'is-good' : '' }, strong) },
    ]);
  }

  function renderPeople(v) {
    const inPost = v.settings.mode === 'post';
    const colorOf = (id) => PEOPLE_COLORS[Math.max(0, v.players.findIndex((p) => p.id === id)) % PEOPLE_COLORS.length];
    const list = v.players.map((p) => ({
      ...p, c: colorOf(p.id), draws: p.id === v.drawer, got: v.phase === 'post' ? v.post.done.includes(p.id) : p.guessed,
    })).sort((a, b) => (inPost ? 0 : b.score - a.score));
    sections(people, list.map((p) => ({
      k: p.id, sig: p, build: () => h('li', {
        style: `--c:${p.c}`, class: `${p.draws ? 'is-draw' : ''}${p.got ? ' is-got' : ''}${p.connected ? '' : ' is-off'}${online && p.id === selfId ? ' is-self' : ''}`,
        title: `${p.name}${p.draws ? ' zeichnet' : ''}${p.connected ? '' : ', getrennt'}`,
      }, h('span', { class: 'i' }, p.draws ? icon('brush') : p.got ? icon('check') : null), h('span', { class: 'n' }, p.name), h('b', null, String(p.score))),
    })));
  }

  /** The sheet itself: canvas, or a page of paper on top of it. */
  function renderPad(v) {
    const P = v.post;
    const mine = !online || v.drawer === selfId;
    const name = v.drawer ? labelOf(v, v.drawer) : '';
    const gains = v.players.filter((p) => p.delta > 0).sort((a, b) => b.delta - a.delta);
    const page = v.phase === 'album' && book?.b === P.at.b ? book.pages[P.at.p] : null;
    const key = JSON.stringify([v.phase, v.turn, v.choices, v.word, v.reason, gains.map((p) => [p.id, p.delta]), P?.at, task?.turn, page?.kind]);
    if (key === padKey) return;
    padKey = key;
    let note = null;
    let paper = '';
    if (v.phase === 'handover') {
      note = [h('h3', null, `Gib das Gerät an ${name}`), h('p', null, 'Die anderen schauen kurz weg.'),
        btn(`Ich bin ${name}`, () => {
          if (G.phase !== 'handover' || paused) return;
          sfx('card');
          if (G.settings.mode === 'post') {
            G.phase = 'post';
            if (G.until < Infinity) G.until = now() + G.total;
            emit();
            giveTask(G.drawer);
          } else if (G.choices.length === 1) setWord(0);
          else { G.phase = 'pick'; emit(); }
        }, 'is-main')];
    } else if (v.phase === 'pick') {
      note = mine && v.choices ? [h('h3', null, 'Was zeichnest du?'), h('div', { class: 'kr-choices' }, v.choices.map((word, i) => {
        const l = levelOf(word);
        return h('button', { type: 'button', class: 'kr-choice', style: `--c:${LEVEL_COLOR[l]}`, onclick: () => {
          sfx('place');
          if (!authoritative()) tellHost('kr-pick', { turn: v.turn, i });
          else if (!paused && G.phase === 'pick') setWord(i);
        } }, word, h('small', null, LEVEL_TEXT[l]));
      }))] : [h('h3', null, `${name} sucht ein Wort aus`), h('p', null, 'Gleich wird gezeichnet.')];
      paper = 'is-note';
    } else if (v.phase === 'ready') {
      note = v.word ? [h('p', null, 'Dein Wort'), h('div', { class: 'kr-hand' }, v.word), h('p', null, 'Achtung, fertig …')] : [h('h3', null, `${name} zeichnet gleich`), h('p', null, 'Wer es zuerst errät, bekommt am meisten.')];
      paper = 'is-note';
    } else if (v.phase === 'reveal') {
      const titles = { all: 'Alle haben es erraten', time: 'Die Zeit ist um', left: 'Zug übersprungen', alone: 'Niemand mehr zum Raten da', guess: 'Erraten!', giveup: 'Nicht erraten' };
      if (online) {
        // The drawing stays in view; the result sits in the side column.
        over.hidden = true;
        return;
      }
      note = [h('p', null, titles[v.reason] || 'Zug vorbei'), h('div', { class: 'kr-hand' }, v.word), gainsList(gains),
        btn('Weiter', () => { if (G.phase === 'reveal' && !paused) nextTurn(); }, 'is-main')];
    } else if (v.phase === 'post') {
      if (task?.turn === v.turn) {
        if (task.kind === 'draw') board.load(task.ops || []);
        else if (task.prev) board.play(task.prev.ops || [], calm() ? 1 : 1600);
        else {
          note = [h('div', { class: 'kr-hand' }, 'Ein Satz oder ein Wort'), h('p', null, 'Je verrückter, desto besser.'),
            h('div', { class: 'kr-chips', style: 'justify-content:center' }, (task.ideas || []).map((w) => h('button', { type: 'button', onclick: () => { postInput.value = w; sendDraftAt ||= now() + 200; sfx('click'); } }, w)))];
          paper = 'is-note';
        }
      } else note = [h('h3', null, 'Die anderen arbeiten gerade'), h('p', null, 'Beim nächsten Spiel bist du dabei.')];
    } else if (v.phase === 'album') {
      if (!page) note = [h('p', null, 'Heft wird geöffnet …')];
      else if (page.kind === 'draw') {
        if (page.ops?.length) board.play(page.ops, calm() ? 1 : 1800);
        else note = [h('h3', null, 'Leeres Blatt'), h('p', null, 'Hier ist nichts angekommen.')];
      } else { note = [h('div', { class: 'kr-hand' }, page.text)]; paper = 'is-note'; }
      if (P.at.p === P.size - 1 && book.arrived) { stamp('Angekommen!'); sfx('powerup'); }
    }
    over.hidden = !note;
    over.className = `kr-over ${paper}`;
    over.replaceChildren(...(note ? [h('div', null, note)] : []));
  }
  const gainsList = (gains) => (gains.length ? h('ul', { class: 'kr-gains' }, gains.map((p) => h('li', null, `${p.name} `, h('b', null, `+${p.delta}`)))) : h('p', null, 'Diesmal keine Punkte.'));

  function renderSide(v) {
    const list = [];
    const P = v.post;
    if (v.phase === 'post') {
      const ready = task?.turn === v.turn;
      if (ready && !task.done && task.kind === 'text') list.push({ k: 'pt', build: () => postForm });
      if (ready && !task.done && task.kind === 'draw') list.push({ k: 'pd', build: () => btn('Fertig gezeichnet', () => finishPage(), 'is-main') });
      const open = P.busy.filter((id) => !P.done.includes(id)).map((id) => labelOf(v, id)).filter((n) => n !== 'Du');
      if (ready && task.done) list.push({ k: 'pw', sig: open, build: () => h('div', { class: 'kr-card' }, h('p', null, 'Abgegeben!'), h('p', null, open.length ? `Es fehlen noch: ${open.join(', ')}` : 'Gleich geht es weiter.')) });
      if (ready && task.kind === 'text') postInput.placeholder = task.prev ? 'Das ist …' : 'Zum Beispiel: Pinguin beim Friseur';
    } else if (v.phase === 'album') {
      const page = book?.b === P.at.b ? book.pages[P.at.p] : null;
      const key = `${P.at.b}:${P.at.p}`;
      const hearts = P.hearts[key] || [];
      const lead = !online || net.isHost || P.owner === selfId;
      const last = P.at.p === P.size - 1;
      list.push({ k: 'al', sig: [key, hearts, lead, Boolean(page), P.books], build: () => h('div', { class: 'kr-card' },
        page?.by ? (page.by === selfId
          ? h('p', null, hearts.length ? `${hearts.length} ${hearts.length === 1 ? 'Herz' : 'Herzen'} für dich` : 'Dein Blatt. Die anderen verteilen Herzen.')
          : btn([icon('heart'), !online ? 'Ein Herz für dieses Blatt' : hearts.length ? `Gefällt mir, ${hearts.length}` : 'Gefällt mir'], () => {
            const id = online ? selfId : 'alle'; // on one device the whole table decides together
            const on = !hearts.includes(id);
            sfx(on ? 'score' : 'click');
            if (authoritative()) giveHeart(id, P.at.b, P.at.p, on);
            else tellHost('kr-heart', { b: P.at.b, p: P.at.p, on });
          }, 'kr-heart', { 'aria-pressed': String(hearts.includes(online ? selfId : 'alle')) })) : h('p', null, 'Mit diesem Wort ging es los.'),
        lead ? btn(!last ? 'Umblättern' : P.at.b < P.books - 1 ? 'Nächstes Heft' : 'Zum Ergebnis', () => {
          if (authoritative()) turnPage(selfId);
          else tellHost('kr-turn', { b: P.at.b, p: P.at.p });
        }, 'is-main') : h('p', null, `${labelOf(v, P.owner)} blättert um.`)) });
    } else if (!online) {
      if (v.phase === 'draw') list.push({ k: 'lo', sig: [v.turn, peek], build: () => h('div', { class: 'kr-card' },
        h('p', null, 'Ratet laut! Wer hatte es zuerst?'),
        h('div', { class: 'kr-who' }, G.locals.filter((p) => p.id !== v.drawer).map((p) => btn(p.name, () => award(p.id))), btn('Niemand', () => award(null), 'is-quiet')),
        btn([peek ? G.word : 'Wort kurz ansehen'], () => { peek = !peek; if (peek) later(() => { peek = false; if (view) renderSide(view); }, 1500); renderSide(view); }, 'is-quiet')) });
    } else {
      if (v.phase === 'reveal') {
        const gains = v.players.filter((p) => p.delta > 0).sort((a, b) => b.delta - a.delta);
        const titles = { all: 'Alle haben es erraten!', time: 'Die Zeit ist um.', left: 'Zug übersprungen.', alone: 'Niemand mehr zum Raten da.' };
        list.push({ k: 'rv', sig: [v.turn, gains.map((p) => p.delta)], build: () => h('div', { class: 'kr-card' }, h('p', null, titles[v.reason] || ''), gainsList(gains)) });
      }
      list.push({ k: 'log', build: () => log });
      if (!(v.drawer === selfId && ['pick', 'ready', 'draw'].includes(v.phase))) list.push({ k: 'say', build: () => sayForm });
      sayInput.placeholder = v.phase === 'draw' ? (playerIn(v, selfId)?.guessed ? 'Nur für alle, die es wissen' : 'Was ist das?') : 'Nachricht';
    }
    sections(side, list);
    if (log.isConnected) log.scrollTop = log.scrollHeight;
  }

  function updateTime() {
    if (!view) return;
    const running = ['draw', 'ready'].includes(view.phase) || (view.phase === 'post' && !view.free) || (online && view.phase === 'pick');
    if (!running) return setText(timeEl, ''), timeEl.classList.remove('is-low');
    const left = authoritative() ? G.until - (paused ? pausedAt : now()) : remoteUntil - now();
    const sec = Math.max(0, Math.ceil(left / 1000));
    if (sec === lastSec && timeEl.textContent) return;
    if (view.phase !== 'pick' && sec <= 10 && sec > 0 && lastSec !== -1 && !paused) sfx('tone', view.phase === 'ready' ? 660 : 880, 0.04, 'triangle', 0.05);
    lastSec = sec;
    setText(timeEl, String(sec));
    timeEl.classList.toggle('is-low', sec <= 10 && view.phase !== 'ready' && view.phase !== 'pick');
    if (!sec && view.phase === 'post' && !authoritative()) finishPage(true);
  }

  /* ------------------------------------------------------------ preparation and result */

  function saveSettings() { store.save({ ...G.settings, names: G.names }); }
  function change(patch) {
    G.settings = cleanSettings({ ...G.settings, ...patch });
    saveSettings();
    if (online) emit();
    else render();
  }

  const heading = (text) => h('h2', null, text, svg('<path d="M3 8c12-8 17 5 29 0s16-6 27-1 14 5 28-1 18-3 26 1 18 3 29-2 20-1 27 1" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>', '0 0 172 12'));

  function renderSetup(v) {
    const kind = !v ? 'connect' : v.phase;
    const host = authoritative();
    const s = host ? G.settings : v?.settings;
    const title = kind === 'end' ? 'Endstand' : 'Kritzelraten';
    sections(panelHead, [
      { k: 't', sig: title, build: () => heading(title) },
      ...(online && kind !== 'end' ? [{ k: 'r', sig: roomCode(net), build: () => h('div', { class: 'kr-room' }, inGroup(net) ? 'Eure Gruppe' : 'Raum', h('b', null, roomCode(net))) }] : []),
    ]);
    if (kind === 'connect') {
      sections(panelBody, [{ k: 'c', build: () => h('p', null, 'Die Stifte werden gespitzt …') }]);
      return;
    }
    if (kind === 'end') {
      sections(panelTabs, []);
      sections(panelBody, [{ k: 'end', sig: v.players.map((p) => [p.id, p.score]), build: () => resultView(v) }]);
      sections(panelFoot, host
        ? [{ k: 'again', build: () => btn('Nochmal', () => startGame(), 'is-main') }, { k: 'edit', build: () => btn('Einstellungen ändern', () => toLobby()) }]
        : [{ k: 'w', build: () => h('p', { class: 'kr-wait' }, 'Der Gastgeber startet das nächste Spiel.') }]);
      return;
    }
    const tabList = host ? [['spiel', 'Spiel'], ['woerter', 'Wörter'], ['ablauf', 'Ablauf'], ['regeln', 'Regeln']] : [['spiel', 'Spiel'], ['regeln', 'Regeln']];
    if (!tabList.some(([id]) => id === tab)) tab = 'spiel';
    sections(panelTabs, [{ k: 'tabs', sig: [tab, tabList], build: () => ui.tabs(tabList, tab, (id) => { tab = id; panelBody.scrollTop = 0; render(); }) }]);

    const count = online ? v.players.filter((p) => p.connected).length : G.names.length;
    const list = [];
    if (tab === 'spiel') {
      const people2 = { k: 'who', sig: online ? v.players.map((p) => [p.id, p.name, p.connected]) : G.names.length, build: () => (online
        ? ui.block('Am Tisch', `${count} von 12`, h('div', { class: 'kr-chips' }, v.players.map((p) => h('span', { class: `${p.id === selfId ? 'is-self' : ''}${p.connected ? '' : ' is-off'}` }, p.id === selfId ? `${p.name} (Du)` : p.name))))
        : namesSection()) };
      const modes = host
        ? { k: 'mode', sig: [s.mode, count >= 3], build: () => ui.block('Spielart', '', h('div', { class: 'kr-picks' }, Object.entries(MODES).map(([id, [name, text]]) =>
          h('button', { type: 'button', class: 'kr-pick', 'aria-pressed': String(s.mode === id), 'data-k': `m${id}`, onclick: () => { sfx('click'); change({ mode: id }); } },
            svg(MODE_ART[id], '0 0 54 47'), h('span', null, h('b', null, name), h('span', null, text)))))) }
        : { k: 'info', sig: s, build: () => ui.block(MODES[s.mode][0], '', h('p', null, MODES[s.mode][1]), h('p', { style: 'margin-top:6px' }, summary(s))) };
      list.push(...(online ? [people2, modes] : [modes, people2]));
    } else if (tab === 'woerter') {
      list.push({ k: 'packs', sig: s.packs, build: () => packsSection(s) }, { k: 'own', build: ownSection });
    } else if (tab === 'ablauf') list.push({ k: 'flow', sig: { ...s, custom: 0 }, build: () => flowSection(s) });
    else list.push({ k: 'rules', sig: s.mode, build: () => rulesSection(s.mode) });
    sections(panelBody, list);

    const need = s.mode === 'post' ? 3 : 2;
    sections(panelFoot, [
      { k: 'i', sig: [summary(s), count >= need, need], build: () => h('p', null, count < need ? `${MODES[s.mode][0]} geht ab ${need} Personen.` : summary(s)) },
      host ? { k: 'go', sig: count >= need, build: () => btn('Losmalen', () => { sfx('click'); if (online) startGame(); else startLocal(); }, 'is-main', { disabled: count < need, 'data-k': 'start' }) }
        : { k: 'w', build: () => h('p', { class: 'kr-wait' }, 'Der Gastgeber startet das Spiel.') },
      ...(online && !inGroup(net) && count < 12 ? [{ k: 'inv', build: () => btn('Leute einladen', () => root.dispatchEvent(new CustomEvent('spielzone:invite', { bubbles: true }))) }] : []),
    ]);
  }

  function summary(s) {
    const own = s.own ?? parseCustom(s.custom).length;
    const words = s.customOnly && own >= 3 ? `${own} eigene Wörter` : s.packs.map(packName).join(', ') + (own ? ` und ${own} eigene` : '');
    if (s.mode === 'post') return [s.post ? `${s.post} s je Bild` : 'ohne Uhr', s.ownStart ? 'eigene Sätze' : words].join(' · ');
    return [`${s.rounds} ${s.rounds === 1 ? 'Runde' : 'Runden'}`, `${s.mode === 'blitz' ? s.blitz : s.time} s`, words].join(' · ');
  }

  function namesSection() {
    const row = (value, i) => h('div', null, pencil(PEOPLE_COLORS[i], 70),
      h('input', { type: 'text', maxlength: 16, autocomplete: 'off', value, placeholder: `Person ${i + 1}`, 'aria-label': `Name ${i + 1}`, enterkeyhint: 'done',
        oninput: (e) => { G.names[i] = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
      G.names.length > 2 ? btn('×', () => { G.names.splice(i, 1); sfx('click'); panelBody.querySelector('.kr-names').closest('section').__sig = ''; render(); }, '', { 'aria-label': `Person ${i + 1} entfernen` }) : null);
    return ui.block('Wer malt mit?', 'Ein Gerät geht reihum', h('div', { class: 'kr-names' }, G.names.map(row)),
      G.names.length < 8 ? btn('Noch jemand', () => { G.names.push(''); sfx('click'); render(); }, 'is-quiet') : null);
  }

  function packsSection(s) {
    const flip = (id) => {
      sfx('click');
      const next = s.packs.includes(id) ? s.packs.filter((p) => p !== id) : [...s.packs, id];
      if (next.length) change({ packs: next });
    };
    return h('div', null,
      ui.block('Schwierigkeit', `${poolOf(s.packs).length} Wörter im Kasten`, h('div', { class: 'kr-picks' }, LEVELS.map(([id, name, text]) =>
        h('button', { type: 'button', class: 'kr-pick no-art', 'aria-pressed': String(s.packs.includes(id)), 'data-k': `p${id}`, onclick: () => flip(id) }, h('span', null, h('b', null, name), h('span', null, text)))))),
      ui.block('Nur bestimmte Themen', 'Schalte dafür „Normal“ aus', h('div', { class: 'kr-chips' }, THEMES.map(([id, name]) =>
        h('button', { type: 'button', 'aria-pressed': String(s.packs.includes(id)), 'data-k': `p${id}`, onclick: () => flip(id) }, s.packs.includes(id) ? icon('check') : null, name)))));
  }

  function ownSection() {
    const count = h('small');
    const update = (text) => { const n = parseCustom(text).length; setText(count, n ? `${n} ${n === 1 ? 'Wort' : 'Wörter'}` : 'mit Komma trennen'); };
    const area = h('textarea', { rows: 3, maxlength: 6000, placeholder: 'Omas Kater, Nachbars Garage, Sportlehrer', 'aria-label': 'Eigene Wörter',
      oninput: () => { G.settings.custom = area.value; update(area.value); }, onchange: () => change({ custom: area.value }) });
    area.value = G.settings.custom;
    update(area.value);
    const only = h('div');
    const drawOnly = () => only.replaceChildren(ui.toggle('only', 'Nur eigene Wörter', 'Ab 3 eigenen Wörtern', G.settings.customOnly, (customOnly) => { change({ customOnly }); drawOnly(); }));
    drawOnly();
    return h('section', { class: 'kr-block' }, h('h3', null, 'Eigene Wörter', count), area, only);
  }

  function flowSection(s) {
    const sec = (list) => list.map((n) => [n, n ? `${n} s` : 'Ohne']);
    if (s.mode === 'post') return ui.block('', '',
      ui.row('Zeit je Bild', 'Fürs Schreiben gibt es etwas weniger', ui.seg('post', 'Zeit je Bild', sec(POST_TIMES), s.post, (post) => change({ post }))),
      ui.toggle('own', 'Eigene Sätze zum Start', 'Sonst liegt ein Wort aus dem Kasten bereit', s.ownStart, (ownStart) => change({ ownStart })));
    return ui.block('', '',
      ui.row('Runden', 'Jede Person zeichnet einmal je Runde', ui.seg('rounds', 'Runden', ROUNDS.map((n) => [n, String(n)]), s.rounds, (rounds) => change({ rounds }))),
      s.mode === 'blitz'
        ? ui.row('Zeit zum Zeichnen', '', ui.seg('blitz', 'Zeit', sec(BLITZ_TIMES), s.blitz, (blitzTime) => change({ blitz: blitzTime })))
        : ui.row('Zeit zum Zeichnen', '', ui.seg('time', 'Zeit', sec(TIMES), s.time, (time) => change({ time }))),
      s.mode === 'klassisch' ? ui.row('Wörter zur Auswahl', 'Schwere Wörter bringen mehr', ui.seg('choices', 'Auswahl', CHOICES.map((n) => [n, String(n)]), s.choices, (choices) => change({ choices }))) : null,
      s.mode === 'klassisch' ? ui.toggle('hints', 'Buchstaben verraten', 'Mit der Zeit erscheinen einzelne Buchstaben', s.hints, (hints) => change({ hints })) : null);
  }

  function rulesSection(mode) {
    const rules = {
      klassisch: ['Reihum zeichnet eine Person ein Wort, ohne Buchstaben und Zahlen.', online ? 'Alle anderen tippen, was sie sehen. „Fast richtig“ siehst nur du.' : 'Alle anderen raten laut. Tippt an, wer es zuerst hatte.',
        'Je schneller geraten, desto mehr Punkte. Wer zeichnet, bekommt den Schnitt der anderen.', 'Schwere Wörter zählen bis zu 50 % mehr.'],
      blitz: ['Kein Aussuchen: Du bekommst ein Wort und legst sofort los.', 'Kein Radierer, kein Zurück. Was steht, das steht.', 'Punkte gibt es wie bei Klassisch, nur viel schneller.'],
      post: ['Du zeichnest das Wort auf deinem Blatt und gibst es weiter.', 'Die nächste Person sieht nur dein Bild und schreibt auf, was sie erkennt. Die danach zeichnet nur diesen Text.',
        `Am Ende wird ${online ? 'jedes' : 'das'} Heft durchgeblättert. Verteilt Herzen für die besten Blätter, jedes bringt 50 Punkte.`, 'Kommt das Wort heil an, bekommen alle im Heft 100 Punkte.'],
    }[mode];
    return ui.block(MODES[mode][0], '', h('ol', { class: 'kr-rules' }, rules.map((r) => h('li', null, r))));
  }

  function resultView(v) {
    const list = [...v.players].sort((a, b) => b.score - a.score);
    const place = (p) => 1 + list.filter((x) => x.score > p.score).length;
    const best = Math.max(1, list[0]?.score || 1);
    const colorOf = (id) => PEOPLE_COLORS[v.players.findIndex((p) => p.id === id) % PEOPLE_COLORS.length];
    const top = [list[1], list[0], list[2]].filter(Boolean);
    return h('div', null, v.reason ? h('p', null, v.reason) : null,
      h('div', { class: 'kr-podium' }, top.map((p) => {
        const height = 56 + Math.round((p.score / best) * 94);
        return h('div', null, h('b', null, `${place(p)}.`), h('span', null, p.name), (() => {
          const el = pencil(colorOf(p.id), Math.round(height * 0.55));
          el.style.setProperty('--h', `${height}px`);
          el.style.setProperty('--d', `${(3 - place(p)) * 0.25}s`);
          return el;
        })());
      })),
      h('ol', { class: 'kr-rank' }, list.map((p) => h('li', { class: online && p.id === selfId ? 'is-self' : '' }, h('b', null, `${place(p)}.`), h('span', null, online && p.id === selfId ? `${p.name} (Du)` : p.name), h('b', null, p.score.toLocaleString('de-DE'))))));
  }

  /* ------------------------------------------------------------ layout, clock */

  const kb = keyboard(container, root, () => { log.scrollTop = log.scrollHeight; });
  function layout() {
    if (kb.isOpen()) return;
    const w = container.clientWidth;
    const hgt = container.clientHeight;
    // Some keyboards resize the page: that must not flip the layout while somebody types.
    if (!w || (touch && kb.field())) return;
    const flat = hgt < 520 && w >= 600;
    root.classList.toggle('is-flat', flat);
    root.classList.toggle('is-tall', !flat && w < 760);
  }
  const observer = new ResizeObserver(() => { layout(); kb.fit(); });
  observer.observe(container);
  offs.push(() => observer.disconnect(), kb.destroy);

  offs.push(ticker(() => {
    flush();
    if (sendDraftAt && now() >= sendDraftAt) {
      sendDraftAt = 0;
      if (view?.phase === 'post' && task && !task.done && task.kind === 'text') {
        const text = cleanText(postInput.value, TEXT_MAX);
        if (!authoritative()) tellHost('kr-ptext', { turn: task.turn, text });
        else { const w = workOf(online ? selfId : G.drawer); if (w) pageOf(w).text = text; }
      }
    }
    if (authoritative()) hostTick();
    else if (!synced && now() - lastSync >= 1000) requestSync();
    if (online) goneEl.hidden = net.isHost || roster().find((p) => p.isHost)?.connected !== false;
    updateTime();
  }, TICK_MS));

  const onLeave = () => saveTable();
  window.addEventListener('pagehide', onLeave);
  const onVisible = () => { if (!document.hidden) requestSync(); };
  document.addEventListener('visibilitychange', onVisible);
  offs.push(() => window.removeEventListener('pagehide', onLeave), () => document.removeEventListener('visibilitychange', onVisible));

  layout();
  if (online && net.isHost) {
    restoreTable();
    emit();
  } else {
    render();
    requestSync();
  }

  return {
    restart() {
      if (destroyed || !authoritative()) return;
      paused = false;
      stroke = null;
      outbox = [];
      lastScore = -1;
      toLobby();
    },
    setPaused(value) {
      if (destroyed || online || paused === Boolean(value)) return;
      paused = Boolean(value);
      if (paused) { pausedAt = now(); peek = false; if (stroke) endStroke(); }
      else if (G.until < Infinity) G.until += now() - pausedAt;
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stroke = null;
      timers.forEach(clearTimeout);
      offs.forEach((off) => off?.());
      board.destroy();
      table.clear();
      root.remove();
    },
    debug: () => ({ G, view, task, book, board, outbox }),
  };
}
