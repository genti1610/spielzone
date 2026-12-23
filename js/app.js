import { games } from './games/index.js';
import { sound } from './sound.js';
import { createLobby, parseRoomHash } from './net/lobby.js';
import { createGroup } from './net/group.js';
import { parseGroupHash } from './net/group-session.js';
import { createTable } from './net/table.js';
import { applyTone, initCatalog, renderCatalog, getFilteredGames, metaParts, starIcon } from './catalog.js';
import { field, lang, locale, onLang, setLang, t, translateDom } from './i18n.js';

const STORAGE_BEST = 'spielzone_best';
const STORAGE_FAVS = 'spielzone_favs';

// Games renamed in December 2026. Stored records, favourites and shared links still carry the old ids.
const RENAMED_IDS = new Map([
  ['krunker-fps', 'kistenkampf'],
  ['tetris-pro', 'stapelwerk'],
  ['uno-clash', 'kartensturm'],
  ['slither-arena', 'schlangenrevier'],
  ['agar-arena', 'zellkampf'],
  ['block-blast', 'rasterbau'],
  ['dino-dash', 'wuestensprint'],
  ['memory-pulse', 'signalfolge'],
  ['duel-pong', 'cyber-duel'],
  ['hex-snake', 'snake'],
  ['snake-lab', 'snake'],
]);

// Consistent 16px stroke-1.5 Lucide inline SVGs
const ICON_SOUND_ON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>`;
const ICON_SOUND_OFF = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>`;
const ICON_PAUSE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>`;
const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`;
const ICON_MAXIMIZE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`;
const ICON_MINIMIZE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`;

const ICON_PLAYERS = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
const ICON_INVITE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/></svg>`;

const coarseQuery = window.matchMedia('(pointer: coarse)');

const BASE_TITLE = document.title;
// A query such as '?room=CODE' (invite links) is allowed and kept in the address.
const ROUTE_PATTERN = /^#\/([a-z0-9-]+)(?:\?.*)?$/;

let returnFocus = null;
let mountToken = 0;

const state = {
  category: 'all',
  query: '',
  activeGame: null,
  activeInstance: null,
  lobby: null, // set while the open game is played online: a single room (lobby.js) or the group (table.js)
  paused: false,
  best: loadBest(),
  favs: loadFavs(),
};

const els = {
  brand: document.querySelector('.brand'),
  searchWrap: document.querySelector('.search-wrap'),
  search: document.getElementById('search-input'),
  searchKbd: document.getElementById('search-kbd'),
  randomBtn: document.getElementById('random-btn'),
  globalMuteBtn: document.getElementById('global-mute-btn'),
  categoryTabs: document.getElementById('category-tabs'),
  langBtn: document.getElementById('lang-btn'),
  catalogHead: document.getElementById('catalog-head'),
  wishBoard: document.getElementById('wish-board'),
  catalogTitle: document.getElementById('catalog-title'),
  catalogCount: document.getElementById('catalog-count'),
  gameGrid: document.getElementById('game-grid'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyCopy: document.getElementById('empty-copy'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  dialog: document.getElementById('player-dialog'),
  playerTitle: document.getElementById('player-title'),
  playerBadge: document.getElementById('player-badge'),
  hudScore: document.getElementById('hud-score'),
  hudBest: document.getElementById('hud-best'),
  playerOnlineBtn: document.getElementById('player-online-btn'),
  playerCloseBtn: document.getElementById('player-close-btn'),
  playerFavBtn: document.getElementById('player-fav-btn'),
  playerMuteBtn: document.getElementById('player-mute-btn'),
  playerPauseBtn: document.getElementById('player-pause-btn'),
  playerRestartBtn: document.getElementById('player-restart-btn'),
  playerFullscreenBtn: document.getElementById('player-fullscreen-btn'),
  playerShell: document.querySelector('.player-shell'),
  playerStage: document.getElementById('player-stage'),
  gameMount: document.getElementById('game-mount'),
  pauseOverlay: document.getElementById('pause-overlay'),
  resumeBtn: document.getElementById('resume-btn'),
  pauseRestartBtn: document.getElementById('pause-restart-btn'),
  pauseFavBtn: document.getElementById('pause-fav-btn'),
  pauseFullscreenBtn: document.getElementById('pause-fullscreen-btn'),
  controlsHint: document.getElementById('player-controls-hint'),
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

// Stored values can be missing, hand-edited or from an older version: never trust their shape.
function loadBest() {
  const raw = loadJson(STORAGE_BEST, {});
  const best = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  let moved = false;
  for (const [oldId, newId] of RENAMED_IDS) {
    if (!Object.hasOwn(best, oldId)) continue;
    const value = Math.max(Number(best[oldId]) || 0, Number(best[newId]) || 0);
    if (value > 0) best[newId] = value;
    delete best[oldId];
    moved = true;
  }
  if (moved) saveJson(STORAGE_BEST, best);
  return best;
}

function loadFavs() {
  const raw = loadJson(STORAGE_FAVS, []);
  const stored = Array.isArray(raw) ? raw : [];
  const favs = new Set(stored.map((id) => RENAMED_IDS.get(id) || id));
  if (stored.some((id) => RENAMED_IDS.has(id))) saveJson(STORAGE_FAVS, [...favs]);
  return favs;
}

// Removed games keep their stored record and star without showing them; a link leads to the home page.
const REMOVED_IDS = new Set(['orbit-guard']);

// '#/<old id>' and '#/<old id>?room=CODE' become the current id before anything reads the address.
function upgradeHash() {
  const match = /^#\/([a-z0-9-]+)(\?.*)?$/.exec(location.hash);
  if (match && REMOVED_IDS.has(match[1])) {
    history.replaceState(null, '', catalogUrl());
    return;
  }
  const id = match && RENAMED_IDS.get(match[1]);
  if (id) history.replaceState(history.state, '', `#/${id}${match[2] || ''}`);
}

function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    Boolean(target.isContentEditable)
  );
}

function syncSearchShortcutLabel() {
  if (!els.searchKbd) return;
  const isApple = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  els.searchKbd.textContent = isApple ? '⌘K' : 'Ctrl K';
}

function syncMuteButtons() {
  const muted = sound.muted;
  for (const btn of [els.globalMuteBtn, els.playerMuteBtn]) {
    if (!btn) continue;
    btn.setAttribute('aria-pressed', String(muted));
    const slot = btn.querySelector('.mute-icon');
    if (slot) slot.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
  }
}

function syncPlayerFavButton() {
  const isFav = state.activeGame ? state.favs.has(state.activeGame.id) : false;
  els.playerFavBtn.setAttribute('aria-pressed', String(isFav));
  els.playerFavBtn.firstElementChild.innerHTML = starIcon(isFav);
  els.pauseFavBtn.setAttribute('aria-pressed', String(isFav));
  els.pauseFavBtn.innerHTML = `${starIcon(isFav)}<span>${t('Favorit')}</span>`;
}

function syncPauseButton() {
  els.playerPauseBtn.setAttribute('aria-pressed', String(state.paused));
  els.playerPauseBtn.firstElementChild.innerHTML = state.paused ? ICON_PLAY : ICON_PAUSE;
}

function syncFullscreenButton() {
  const isFs = Boolean(document.fullscreenElement);
  els.playerFullscreenBtn.firstElementChild.innerHTML = isFs ? ICON_MINIMIZE : ICON_MAXIMIZE;
  els.pauseFullscreenBtn.textContent = isFs ? t('Vollbild beenden') : t('Vollbild');
}

function toggleFavorite(gameId) {
  if (state.favs.has(gameId)) state.favs.delete(gameId);
  else state.favs.add(gameId);
  saveJson(STORAGE_FAVS, [...state.favs]);
  sound.click();
  syncPlayerFavButton();

  // Re-rendering replaces the focused star: put focus back (or on the neighbour if the card left).
  const cards = [...els.gameGrid.children];
  const index = cards.findIndex((card) => card.contains(document.activeElement));
  renderCatalog();
  if (index === -1 || els.dialog.open) return;
  const next =
    els.gameGrid.querySelector(`[data-game-id="${gameId}"] .fav-btn`) ||
    els.gameGrid.children[Math.min(index, els.gameGrid.children.length - 1)]?.querySelector('.fav-btn') ||
    els.resetFiltersBtn;
  next.focus({ preventScroll: true });
}

function setScore(score) {
  if (!state.activeGame) return;
  const numeric = Math.max(0, Math.floor(Number(score) || 0));
  els.hudScore.textContent = numeric.toLocaleString(locale());
  const prevBest = state.best[state.activeGame.id] || 0;
  if (numeric > prevBest) {
    state.best[state.activeGame.id] = numeric;
    els.hudBest.textContent = numeric.toLocaleString(locale());
    els.hudBest.classList.add('is-new-best');
    saveJson(STORAGE_BEST, state.best);
  }
}

function focusStage() {
  // A game may have focused its own field: leave it there.
  if (els.gameMount.contains(document.activeElement)) return;
  els.playerStage.focus({ preventScroll: true });
}

// After a mouse or touch press on a toolbar button, hand the keyboard back to the game so that
// Space does not press the button again. Keyboard activation (detail 0) keeps focus where it is.
function returnToPlay(e) {
  if (e.detail === 0) return;
  if (state.paused) els.resumeBtn.focus({ preventScroll: true });
  else focusStage();
}

function setPaused(paused) {
  if (!state.activeInstance) return;
  if (state.lobby && paused) return; // online games keep running for everyone else
  const wasPaused = state.paused;
  state.paused = Boolean(paused);
  if (state.paused && document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  els.pauseOverlay.classList.toggle('hidden', !state.paused);
  syncPauseButton();
  if (typeof state.activeInstance.setPaused === 'function') {
    state.activeInstance.setPaused(state.paused);
  }
  if (state.paused) els.resumeBtn.focus({ preventScroll: true });
  else if (wasPaused) focusStage();
}

// The running game only: an online room stays open.
function destroyInstance() {
  mountToken += 1;
  if (document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  try {
    state.activeInstance?.destroy?.();
  } catch (error) {
    console.error(error);
  }
  state.activeInstance = null;
  state.paused = false;
  els.pauseOverlay.classList.add('hidden');
  els.hudBest.classList.remove('is-new-best');
  syncPauseButton();
  els.gameMount.classList.remove('is-loading');
  els.gameMount.innerHTML = '';
}

function destroyActiveGame() {
  destroyInstance();
  state.lobby?.destroy(); // leaves the room; the host closes it
  state.lobby = null;
  state.activeGame = null;
  syncOnlineUi();
}

async function mountGame(net) {
  const game = state.activeGame;
  els.hudScore.textContent = '0';

  // A stray late callback from an earlier game must never write into this game's record.
  const token = mountToken;
  try {
    els.gameMount.classList.add('is-loading');
    const mount = await game.load();
    if (token !== mountToken) return; // closed or replaced while loading
    els.gameMount.classList.remove('is-loading');
    state.activeInstance = mount(els.gameMount, {
      onScore: (score) => {
        if (token !== mountToken) return;
        setScore(score);
        state.lobby?.reportScore(score);
      },
      getBest: () => state.best[game.id] || 0,
      sound,
      net,
    });
    if (document.hidden) setPaused(true); // opened in a background tab: wait for the player
    focusStage();
  } catch (error) {
    console.error(error);
    if (token !== mountToken) return;
    els.gameMount.classList.remove('is-loading');
    const message = document.createElement('p');
    message.className = 'mount-error';
    message.textContent = t('Dieses Spiel konnte auf diesem Gerät nicht gestartet werden.');
    els.gameMount.replaceChildren(message);
  }
}

/* ---- Online: the lobby owns the room, the portal mounts and restarts the game when told ---- */

// In a 'game' room only the host restarts; in a race everyone restarts their own run.
// Playing a round of the group right now.
function inGroupRound() {
  return state.lobby?.kind === 'group' && state.lobby.started;
}

function canRestart() {
  if (!state.lobby) return true;
  return state.lobby.started && (state.activeGame.online.mode === 'race' || state.lobby.isHost);
}

// Closing now would end or disturb other people's game, so Esc and outside clicks are ignored.
function roomIsBusy() {
  const { lobby, activeGame } = state;
  if (lobby?.kind === 'group') return lobby.started && lobby.otherCount > 0;
  // A party room is 'started' while the host is still alone on the setup screen.
  return Boolean(lobby && (lobby.otherCount > 0 || (lobby.started && activeGame.category !== 'party')));
}

function syncOnlineUi() {
  const lobby = state.lobby;
  const inRoom = Boolean(lobby?.code);
  const label = t(inRoom ? 'Einladen' : group.session.phase === 'none' ? 'Zusammen spielen' : 'Mit der Gruppe spielen');
  const button = els.playerOnlineBtn;
  button.classList.toggle('hidden', !state.activeGame?.online || Boolean(lobby && !inRoom));
  button.setAttribute('aria-pressed', String(inRoom));
  button.setAttribute('aria-label', label);
  button.title = label;
  button.firstElementChild.innerHTML = inRoom ? ICON_INVITE : ICON_PLAYERS;
  playerGroupBtn.classList.toggle('hidden', !inGroupRound());
  els.playerPauseBtn.classList.toggle('hidden', Boolean(lobby));
  els.playerRestartBtn.classList.toggle('hidden', !canRestart());
  els.dialog.setAttribute('closedby', roomIsBusy() ? 'none' : 'any');
}

function openLobby(game, code) {
  state.lobby = createLobby({
    container: els.playerStage,
    game,
    code,
    soloLabel: t(game.category === 'party' ? 'An diesem Gerät spielen' : 'Allein spielen'),
    onCode: (room) => {
      history.replaceState(history.state, '', `#/${game.id}?room=${room}`);
      syncOnlineUi();
    },
    onStart: (net) => {
      mountGame(net);
      focusStage();
    },
    onRound: () => restartInstance(),
    onEnd: () => destroyInstance(),
    onExit: (action) => {
      if (action === 'solo') playSolo();
      else els.dialog.close();
    },
    onChange: syncOnlineUi,
  });
  syncOnlineUi();
}

/* ---- Group: one invitation for many games. The server says which round runs, the portal follows. ---- */

const group = createGroup({
  games,
  openGame,
  getStage: () => (els.dialog.open ? els.playerStage : null),
  scrollUp: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
});

// "Zur Gruppe" is the way out of every group game, so it is a labelled button and not one more icon.
const playerGroupBtn = document.createElement('button');
playerGroupBtn.type = 'button';
playerGroupBtn.className = 'btn btn-primary player-group-btn hidden';
els.playerOnlineBtn.before(playerGroupBtn);
playerGroupBtn.addEventListener('click', () => {
  if (!state.lobby?.askToLeave?.()) els.dialog.close();
});

function openTable(game) {
  state.lobby = createTable({
    container: els.playerStage,
    game,
    group: group.session,
    soloLabel: t(game.category === 'party' ? 'An diesem Gerät spielen' : 'Allein spielen'),
    inviteBlock: group.inviteBlock,
    share: group.share,
    notify: group.notify,
    onStart: (net) => {
      // A reload or a shared address leads back to the group, never to a dead room.
      const { code, game: round } = group.session;
      history.replaceState(history.state, '', `#/${game.id}?gruppe=${code}-${round.n}`);
      destroyInstance();
      mountGame(net);
      focusStage();
    },
    onExit: (action) => {
      if (action === 'solo') {
        playSolo();
      } else if (action === 'room') {
        state.lobby.destroy();
        openLobby(game, null);
      } else {
        els.dialog.close();
      }
    },
    onChange: syncOnlineUi,
  });
  syncOnlineUi();
  state.lobby.open();
}

// Opens the player for a round without a click: replaces whatever is open, otherwise adds a history entry.
function enterRound(game) {
  if (leaving) return void window.addEventListener('popstate', () => enterRound(game), { once: true });
  if (!group.session.game || state.lobby?.round === group.session.game.n) return;
  if (els.dialog.open) {
    history.replaceState(history.state, '', `#/${game.id}`);
  } else {
    returnFocus = null;
    pushGameEntry(`#/${game.id}`);
  }
  showGame(game, { table: true });
}

function followRound(round, over) {
  const { lobby } = state;
  const table = lobby?.kind === 'group' ? lobby : null;
  if (!round) {
    if (!table || !(table.started || table.benched)) return;
    const wasPlaying = table.started;
    els.dialog.close();
    if (over?.reason === 'host-left') group.notify(t('{name} ist raus, damit ist die Runde vorbei.', { name: over.by ?? t('Jemand') }));
    else if (over?.reason === 'ended' && wasPlaying && !group.session.isLeader) group.notify(t('Runde beendet. Weiter geht es in der Gruppe.'));
    else if (!over && group.session.online) group.notify(t('Die Runde ist inzwischen vorbei.'));
    return;
  }
  const game = group.gameOf(round.game);
  if (!game) return; // an old page and a new game: reloading helps
  if (table?.round === round.n) return;
  if (lobby?.kind === 'room' && (lobby.started || lobby.otherCount > 0)) {
    // Never tear somebody out of a round with other people.
    if (group.session.inRound) {
      group.session.walkOut();
      group.notify(t('Deine Gruppe spielt {title}.', { title: field(game, 'title') }), { label: t('Mitspielen'), run: () => group.session.walkIn() });
    }
    return;
  }
  if (group.session.inRound) return enterRound(game);
  if (round.players.includes(group.session.selfId)) return; // walked out before
  if (!els.dialog.open || table) enterRound(game);
  else group.notify(t('Die Gruppe spielt {title}. Du bist beim nächsten Mal zuerst dran.', { title: field(game, 'title') }));
}
group.session.onRound(followRound);
// Coming back into a running round by button does not change the round, only who is in it.
group.session.onChange(() => {
  const { inRound, game } = group.session;
  if (!inRound || state.lobby?.round === game.n || state.lobby?.kind === 'room') return;
  if (state.lobby?.kind === 'group' && state.activeGame?.id === game.game) return; // the table does it
  const entry = group.gameOf(game.game);
  if (entry) queueMicrotask(() => enterRound(entry));
});

function playSolo() {
  const game = state.activeGame;
  if (location.hash.includes('?')) history.replaceState(history.state, '', `#/${game.id}`);
  showGame(game, { solo: true });
  focusStage();
}

function showGame(game, { solo = false, table = false } = {}) {
  destroyActiveGame();
  state.activeGame = game;
  applyTone(els.dialog, game);
  document.title = `${field(game, 'title')} · ${BASE_TITLE}`;
  els.playerTitle.textContent = field(game, 'title');
  els.playerBadge.textContent = metaParts(game).join(' · ');
  els.controlsHint.textContent = field(game, 'controls');
  els.hudScore.textContent = '0';
  els.hudBest.textContent = (state.best[game.id] || 0).toLocaleString(locale());
  els.hudBest.classList.remove('is-new-best');

  syncPlayerFavButton();
  syncMuteButtons();
  syncPauseButton();
  syncFullscreenButton();
  syncOnlineUi();

  if (!els.dialog.open) els.dialog.showModal();
  focusStage();

  // Invite links go to the room. With people in the group, and for party games, ask first how to play.
  const room = parseRoomHash(location.hash);
  const code = room?.gameId === game.id ? room.code : null;
  if (!game.online || solo) mountGame();
  else if (code) openLobby(game, code);
  else if (table || group.session.hasCompany || game.category === 'party') openTable(game);
  else mountGame();
}

/* ---- Routing: #/<game-id> is shareable, survives reloads, and Back closes the game ---- */

function gameFromHash() {
  const match = ROUTE_PATTERN.exec(location.hash);
  return (match && games.find((g) => g.id === match[1])) || null;
}

function catalogUrl() {
  return location.pathname + location.search;
}

function pushGameEntry(hash) {
  history.pushState({ spielzone: 'game' }, '', hash);
}

function openGame(gameId) {
  const game = games.find((g) => g.id === gameId);
  if (!game) return;
  returnFocus = document.activeElement;
  pushGameEntry(`#/${game.id}`);
  sound.click();
  showGame(game);
}

// Closing goes back in history, which takes a moment: nothing may be opened on top until then.
let leaving = false;

function handleInviteLink() {
  const code = parseGroupHash(location.hash);
  if (!code) return false;
  history.replaceState(null, '', catalogUrl());
  if (els.dialog.open) els.dialog.close();
  group.handleInvite(code);
  return true;
}

function syncRoute() {
  leaving = false;
  if (inGroupRound() && !location.hash && state.lobby.askToLeave()) {
    // Back would end the round for everybody: stay and ask.
    const { code, game } = group.session;
    pushGameEntry(`#/${state.activeGame.id}?gruppe=${code}-${game.n}`);
    return;
  }
  upgradeHash();
  if (handleInviteLink()) return;
  const game = gameFromHash();
  if (game) {
    const room = parseRoomHash(location.hash)?.code;
    const otherRoom = Boolean(room) && room !== state.lobby?.code;
    if (!els.dialog.open || state.activeGame?.id !== game.id || otherRoom) showGame(game);
  } else if (els.dialog.open) {
    els.dialog.close();
  }
}

function initRoute() {
  upgradeHash();
  const invited = parseGroupHash(location.hash);
  if (invited) history.replaceState(null, '', catalogUrl());
  group.session.restore().then(() => invited && group.handleInvite(invited));
  if (invited) return;
  const game = gameFromHash();
  if (!game) return; // unknown ids are ignored
  // Direct visit: put the catalog underneath so Back closes the game instead of leaving.
  if (history.state?.spielzone !== 'game') {
    const { hash } = location;
    history.replaceState(null, '', catalogUrl());
    pushGameEntry(hash);
  }
  showGame(game);
}

function handleDialogClosed() {
  // The close event is queued: ignore it if another game was opened in the meantime.
  if (els.dialog.open) return;
  const closedId = state.activeGame?.id;
  const fromGroup = state.lobby?.kind === 'group' && (state.lobby.started || state.lobby.benched);
  els.dialog.returnValue = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  destroyActiveGame();
  document.title = BASE_TITLE;

  // Closed with X, Esc or the backdrop (not with Back): drop the game from the address.
  if (gameFromHash()) {
    if (history.state?.spielzone === 'game') {
      leaving = true;
      history.back();
    } else history.replaceState(null, '', catalogUrl());
  }

  renderCatalog();
  restoreFocus(closedId);
  if (fromGroup) window.scrollTo(0, 0); // the group panel says what happens next
}

function restoreFocus(gameId) {
  let target = returnFocus?.isConnected && returnFocus !== document.body ? returnFocus : null;
  if (!target && gameId) {
    target = els.gameGrid.querySelector(`[data-game-id="${gameId}"] .card-play-trigger`);
  }
  returnFocus = null;
  target?.focus({ preventScroll: true });
}

function restartInstance() {
  setPaused(false);
  els.hudBest.classList.remove('is-new-best');
  if (typeof state.activeInstance?.restart === 'function') {
    els.hudScore.textContent = '0';
    state.activeInstance.restart();
  } else if (!state.lobby) {
    showGame(state.activeGame, { solo: true });
  }
}

function restartActiveGame() {
  if (!state.activeGame || !canRestart()) return;
  sound.click();
  restartInstance();
  focusStage();
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    // Touch screens have no Esc key: keep the toolbar (pause, close) inside fullscreen.
    const target = coarseQuery.matches ? els.playerShell : els.playerStage;
    target.requestFullscreen?.().catch(() => {});
  }
}

function activateCategoryTab(category) {
  state.category = category;
  for (const tab of els.categoryTabs.querySelectorAll('.tab')) {
    const active = tab.dataset.category === category;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) {
      // Keep the chosen tab visible in the scrolling rail on narrow screens.
      const rail = els.categoryTabs;
      rail.scrollLeft = tab.offsetLeft - (rail.clientWidth - tab.offsetWidth) / 2;
    }
  }
}

function selectCategory(category) {
  activateCategoryTab(category);
  sound.click();
  renderCatalog();
  window.scrollTo(0, 0);
}

function clearSearch() {
  state.query = '';
  els.search.value = '';
  els.searchWrap?.classList.remove('has-value');
}

// Fallback for browsers without <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  els.dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e, els.dialog);
  });
  els.dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e, els.dialog) && !roomIsBusy()) els.dialog.close();
    pressedOutside = false;
  });
}

els.dialog.addEventListener('close', handleDialogClosed);
els.dialog.addEventListener('cancel', (e) => {
  if (roomIsBusy()) e.preventDefault(); // Safari has no closedby: keep Esc from ending the room
});

els.playerCloseBtn.addEventListener('click', (e) => {
  if (state.lobby?.kind === 'group') {
    if (state.lobby.askToLeave()) e.preventDefault();
    return;
  }
  const othersDependOnMe = state.lobby?.isHost && state.lobby.otherCount > 0;
  if (othersDependOnMe && !window.confirm(t('Raum schließen? Alle Mitspieler werden getrennt.'))) e.preventDefault();
});

els.playerOnlineBtn.addEventListener('click', (e) => {
  if (!state.activeGame?.online) return;
  if (state.lobby) {
    state.lobby.share();
    returnToPlay(e);
    return;
  }
  destroyInstance(); // the solo run ends here
  openTable(state.activeGame);
});
window.addEventListener('popstate', syncRoute);

document.addEventListener('fullscreenchange', syncFullscreenButton);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.activeInstance && !state.paused) setPaused(true);
});

// Keep records and favourites from several open tabs from overwriting each other.
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_BEST && e.key !== STORAGE_FAVS) return;
  state.best = loadBest();
  state.favs = loadFavs();
  if (!els.dialog.open) renderCatalog();
});

// Long press on the play field must not open the browser's context menu.
els.playerStage.addEventListener('contextmenu', (e) => {
  if (coarseQuery.matches) e.preventDefault();
});

els.search.addEventListener('input', (e) => {
  state.query = e.target.value;
  if (state.query.trim() && state.category === 'wishes') activateCategoryTab('all'); // search is for games
  els.searchWrap?.classList.toggle('has-value', Boolean(state.query));
  renderCatalog();
});

els.search.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  if (coarseQuery.matches) {
    els.search.blur(); // closes the on-screen keyboard so the results are visible
    return;
  }
  const [first] = getFilteredGames();
  if (state.query.trim() && first) openGame(first.id);
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-category]');
  if (!btn) return;
  selectCategory(btn.dataset.category);
});

els.brand?.addEventListener('click', (e) => {
  e.preventDefault(); // no "#top" history entry
  if (state.category !== 'all' || state.query) {
    clearSearch();
    selectCategory('all');
  } else {
    window.scrollTo(0, 0);
  }
});

els.categoryTabs.addEventListener('keydown', (e) => {
  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
  const tabs = [...els.categoryTabs.querySelectorAll('.tab')];
  const idx = tabs.indexOf(document.activeElement);
  if (idx === -1) return;
  e.preventDefault();
  let nextIdx = idx;
  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = tabs.length - 1;
  const next = tabs[nextIdx];
  next.focus();
  selectCategory(next.dataset.category);
});

els.resetFiltersBtn.addEventListener('click', () => {
  clearSearch();
  selectCategory('all');
  els.categoryTabs.querySelector('.tab.active')?.focus({ preventScroll: true });
});

els.randomBtn.addEventListener('click', () => {
  if (!games.length) return;
  const filtered = getFilteredGames();
  const pool = filtered.length > 0 ? filtered : games;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  openGame(pick.id);
});

els.globalMuteBtn.addEventListener('click', () => {
  sound.toggleMute();
  syncMuteButtons();
});

els.playerMuteBtn.addEventListener('click', (e) => {
  sound.toggleMute();
  syncMuteButtons();
  returnToPlay(e);
});

for (const btn of [els.playerFavBtn, els.pauseFavBtn]) {
  btn.addEventListener('click', (e) => {
    if (state.activeGame) toggleFavorite(state.activeGame.id);
    returnToPlay(e);
  });
}

for (const btn of [els.playerFullscreenBtn, els.pauseFullscreenBtn]) {
  btn.addEventListener('click', (e) => {
    toggleFullscreen();
    returnToPlay(e);
  });
}

els.playerPauseBtn.addEventListener('click', () => setPaused(!state.paused));
els.resumeBtn.addEventListener('click', () => setPaused(false));
els.pauseRestartBtn.addEventListener('click', restartActiveGame);
els.playerRestartBtn.addEventListener('click', restartActiveGame);

// Capture phase: the portal sees keys before any game does.
function handleKeydown(e) {
  const key = (e.key || '').toLowerCase();

  // Catalog search shortcuts when dialog is closed
  if (!els.dialog.open) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && key === 'k') {
      e.preventDefault();
      els.search.focus();
      els.search.select();
    } else if (key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditableTarget(e.target)) {
      e.preventDefault();
      els.search.focus();
      els.search.select();
    } else if (key === 'escape' && document.activeElement === els.search) {
      e.preventDefault();
      if (els.search.value) {
        clearSearch();
        renderCatalog();
      } else {
        els.search.blur();
      }
    }
    return;
  }

  if (!state.activeGame || isEditableTarget(e.target)) return;

  // Enter/Space on a portal button presses that button; games must not swallow it.
  if ((key === 'enter' || key === ' ') && e.target.closest?.('.player-bar button, .pause-overlay button, .net-bar button, .net-sheet button')) {
    e.stopImmediatePropagation();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  // Non-conflicting Theater Stage shortcuts, reserved for the portal
  let action = null;
  if (key === 'p' && !e.shiftKey) action = () => setPaused(!state.paused);
  else if (key === 'r' && e.shiftKey) action = restartActiveGame;
  else if (key === 'f' && e.shiftKey) action = toggleFullscreen;
  else if (key === 'm' && e.shiftKey) {
    action = () => {
      sound.toggleMute();
      syncMuteButtons();
    };
  }
  if (!action) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) action();
}
window.addEventListener('keydown', handleKeydown, true);

// iPhone Safari has no element fullscreen: don't offer a button that does nothing.
if (!document.fullscreenEnabled) {
  els.playerFullscreenBtn.classList.add('hidden');
  els.pauseFullscreenBtn.classList.add('hidden');
}

// Everything the markup and the portal itself say. The catalog and the group redraw themselves.
function applyLang() {
  translateDom();
  // No keyboard hints in tooltips on touch screens.
  if (coarseQuery.matches) {
    for (const el of document.querySelectorAll('[title*="("]')) el.title = el.title.replace(/\s*\(.*\)$/, '');
  }
  playerGroupBtn.textContent = t('Zur Gruppe');
  els.langBtn.setAttribute('aria-label', t('Sprache: Deutsch. Auf Englisch umstellen'));
  els.langBtn.title = lang === 'de' ? 'English' : 'Deutsch';
  syncPlayerFavButton();
  syncFullscreenButton();
}
els.langBtn.addEventListener('click', () => setLang(lang === 'de' ? 'en' : 'de'));
onLang(() => {
  applyLang();
  renderCatalog();
  syncRailEdge();
});

initCatalog({ state, els, openGame, toggleFavorite });
applyLang();
syncSearchShortcutLabel();
syncMuteButtons();
syncPauseButton();
renderCatalog();
initRoute();

// The category rail only fades its right edge while there is something left to scroll to.
function syncRailEdge() {
  const rail = els.categoryTabs;
  rail.classList.toggle('at-end', rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2);
}
els.categoryTabs.addEventListener('scroll', syncRailEdge, { passive: true });
window.addEventListener('resize', syncRailEdge);
syncRailEdge();
