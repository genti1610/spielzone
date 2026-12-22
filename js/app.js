import { games, categories } from './games/index.js';
import { sound } from './sound.js';
import { createLobby, parseRoomHash } from './net/lobby.js';

const STORAGE_BEST = 'spielzone_best';
const STORAGE_FAVS = 'spielzone_favs';

const FALLBACK_CATEGORIES = {
  party: 'Party & Online',
  action: 'Action & 3D',
  arena: 'Arena .io',
  puzzle: 'Puzzle',
  board: 'Brett & Karten',
  arcade: 'Arcade',
};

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

function starIcon(filled) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
}

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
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
  lobby: null, // set while the open game is played online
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

// '#/<old id>' and '#/<old id>?room=CODE' become the current id before anything reads the address.
function upgradeHash() {
  const match = /^#\/([a-z0-9-]+)(\?.*)?$/.exec(location.hash);
  const id = match && RENAMED_IDS.get(match[1]);
  if (id) history.replaceState(history.state, '', `#/${id}${match[2] || ''}`);
}

function getCategoryLabel(categoryKey) {
  return categories[categoryKey] || FALLBACK_CATEGORIES[categoryKey] || categoryKey;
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
  els.pauseFavBtn.innerHTML = `${starIcon(isFav)}<span>Favorit</span>`;
}

function syncPauseButton() {
  els.playerPauseBtn.setAttribute('aria-pressed', String(state.paused));
  els.playerPauseBtn.firstElementChild.innerHTML = state.paused ? ICON_PLAY : ICON_PAUSE;
}

function syncFullscreenButton() {
  const isFs = Boolean(document.fullscreenElement);
  els.playerFullscreenBtn.firstElementChild.innerHTML = isFs ? ICON_MINIMIZE : ICON_MAXIMIZE;
  els.pauseFullscreenBtn.textContent = isFs ? 'Vollbild beenden' : 'Vollbild';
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

function attachCardTilt(card) {
  let rafId = 0;
  let pointerX = 0;
  let pointerY = 0;

  const applyTilt = () => {
    rafId = 0;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.min(1, Math.max(0, (pointerX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (pointerY - rect.top) / rect.height));
    const ry = (px - 0.5) * 9; // capped strictly to ±4.5deg
    const rx = (0.5 - py) * 9; // capped strictly to ±4.5deg
    card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    card.style.setProperty('--shine-x', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--shine-y', `${(py * 100).toFixed(1)}%`);
  };

  card.addEventListener('pointerenter', (e) => {
    if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
    card.classList.add('is-tilting');
  });

  card.addEventListener('pointermove', (e) => {
    if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
    if (!card.classList.contains('is-tilting')) card.classList.add('is-tilting');
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (!rafId) rafId = requestAnimationFrame(applyTilt);
  });

  const resetTilt = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    card.classList.remove('is-tilting');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  };

  card.addEventListener('pointerleave', resetTilt);
  card.addEventListener('pointercancel', resetTilt);
}

function metaParts(game) {
  return [getCategoryLabel(game.category), game.players, game.online && 'Online'].filter(Boolean);
}

function createCard(game, variantClass = '') {
  const article = document.createElement('article');
  article.className = variantClass ? `game-card ${variantClass}` : 'game-card';
  article.dataset.gameId = game.id;

  const media = document.createElement('div');
  media.className = 'media';
  media.innerHTML = game.coverSvg || '';
  const svg = media.querySelector('svg');
  if (svg && !svg.hasAttribute('preserveAspectRatio')) {
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  }

  const body = document.createElement('div');
  body.className = 'card-body';

  const top = document.createElement('div');
  top.className = 'card-top';

  const h3 = document.createElement('h3');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'card-play-trigger';
  trigger.textContent = game.title;
  trigger.addEventListener('click', () => openGame(game.id));
  h3.appendChild(trigger);

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'fav-btn';
  const isFav = state.favs.has(game.id);
  favBtn.setAttribute('aria-pressed', String(isFav));
  favBtn.setAttribute('aria-label', `${game.title} Favorit`);
  favBtn.title = 'Favorit';
  favBtn.innerHTML = starIcon(isFav);
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(game.id);
  });

  top.append(h3, favBtn);
  body.appendChild(top);

  if (game.subtitle) {
    const sub = document.createElement('p');
    sub.className = 'card-subtitle';
    sub.textContent = game.subtitle;
    body.appendChild(sub);
  }

  const meta = document.createElement('div');
  meta.className = 'card-meta';

  const metaLeft = document.createElement('span');
  metaLeft.className = 'meta-left';
  // "Arcade · 1–12P · Online". Narrow cards drop the category (styles.css).
  metaParts(game).forEach((text, i) => {
    const part = document.createElement('span');
    if (i === 0) part.className = 'meta-cat';
    else {
      const dot = document.createElement('span');
      dot.className = 'meta-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '·';
      metaLeft.appendChild(dot);
    }
    part.textContent = text;
    metaLeft.appendChild(part);
  });

  const metaRight = document.createElement('span');
  metaRight.className = 'meta-right';

  const bestVal = state.best[game.id] || 0;
  if (bestVal > 0) {
    article.classList.add('has-best');
    const recSpan = document.createElement('span');
    recSpan.className = 'best-readout';
    const strong = document.createElement('strong');
    strong.textContent = bestVal.toLocaleString('de-DE');
    recSpan.append('Rekord ', strong);
    metaRight.appendChild(recSpan);
  }

  if (variantClass) {
    const playCue = document.createElement('span');
    playCue.className = 'play-affordance';
    playCue.setAttribute('aria-hidden', 'true');
    playCue.innerHTML = 'Spielen <kbd>↵</kbd>';
    metaRight.appendChild(playCue);
  }

  meta.append(metaLeft, metaRight);
  body.appendChild(meta);

  article.append(media, body);
  attachCardTilt(article);
  return article;
}

// "blocke" finds "Blöcke", "wuste" finds "Wüste".
function fold(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
}

function getFilteredGames() {
  const terms = fold(state.query).split(/\s+/).filter(Boolean);
  return games.filter((g) => {
    if (state.category === 'favorites' && !state.favs.has(g.id)) return false;
    if (state.category !== 'all' && state.category !== 'favorites' && g.category !== state.category) {
      return false;
    }
    if (!terms.length) return true;
    const haystack = fold(
      [g.title, g.subtitle, g.id, ...metaParts(g)].filter(Boolean).join(' '),
    );
    return terms.every((term) => haystack.includes(term));
  });
}

function renderEmptyState() {
  const inFavorites = state.category === 'favorites';
  const noFavorites = inFavorites && !games.some((g) => state.favs.has(g.id));
  let title = 'Keine Spiele gefunden';
  let copy = 'Passe den Suchbegriff an oder wähle eine andere Kategorie';
  if (noFavorites) {
    title = 'Noch keine Favoriten';
    copy = `${coarseQuery.matches ? 'Tippe' : 'Klicke'} auf den Stern bei einem Spiel, dann findest du es hier`;
  } else if (inFavorites) {
    title = 'Kein Favorit passt zur Suche';
  }
  els.emptyTitle.textContent = title;
  els.emptyCopy.textContent = copy;
  els.resetFiltersBtn.textContent = noFavorites ? 'Alle Spiele anzeigen' : 'Filter zurücksetzen';
}

function buildCatalogOrder(list) {
  const isShowcaseMode = state.category === 'all' && !state.query.trim();
  if (!isShowcaseMode || list.length === 0) {
    return list.map((game) => ({ game, variant: '' }));
  }

  const hasExplicitFeatured = list.some((g) => Boolean(g.featured));
  let showcase = [];
  let remaining = [];

  if (hasExplicitFeatured) {
    const leads = list.filter((g) => g.featured === 'lead');
    const others = list.filter((g) => g.featured && g.featured !== 'lead');
    showcase = [...leads, ...others];
    remaining = list.filter((g) => !g.featured);
  } else if (list.length >= 3) {
    showcase = list.slice(0, 3);
    remaining = list.slice(3);
  } else {
    return list.map((game) => ({ game, variant: '' }));
  }

  const entries = [];
  if (showcase.length === 1) {
    entries.push({ game: showcase[0], variant: 'is-featured-banner' });
  } else if (showcase.length === 2) {
    entries.push({ game: showcase[0], variant: 'is-featured-split-lead' });
    entries.push({ game: showcase[1], variant: 'is-featured-split-sub' });
  } else if (showcase.length === 4) {
    entries.push({ game: showcase[0], variant: 'is-featured-half' });
    entries.push({ game: showcase[1], variant: 'is-featured-half' });
    entries.push({ game: showcase[2], variant: 'is-featured-wide' });
    entries.push({ game: showcase[3], variant: 'is-featured-wide' });
  } else {
    // Standard 3-card asymmetric Console Showcase (6-col 2-row flagship + two stacked 6-col wide modules)
    entries.push({ game: showcase[0], variant: 'is-featured-lead' });
    entries.push({ game: showcase[1], variant: 'is-featured-wide' });
    entries.push({ game: showcase[2], variant: 'is-featured-wide' });
    for (let i = 3; i < showcase.length; i++) {
      remaining.unshift(showcase[i]);
    }
  }

  for (const game of remaining) {
    entries.push({ game, variant: '' });
  }
  return entries;
}

function renderCatalog() {
  const list = getFilteredGames();
  els.gameGrid.innerHTML = '';
  if (list.length === 0) {
    renderEmptyState();
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');

  const ordered = buildCatalogOrder(list);
  const frag = document.createDocumentFragment();
  for (const { game, variant } of ordered) {
    frag.appendChild(createCard(game, variant));
  }
  els.gameGrid.appendChild(frag);
}

function setScore(score) {
  if (!state.activeGame) return;
  const numeric = Math.max(0, Math.floor(Number(score) || 0));
  els.hudScore.textContent = numeric.toLocaleString('de-DE');
  const prevBest = state.best[state.activeGame.id] || 0;
  if (numeric > prevBest) {
    state.best[state.activeGame.id] = numeric;
    els.hudBest.textContent = numeric.toLocaleString('de-DE');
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
  els.gameMount.innerHTML = '';
}

function destroyActiveGame() {
  destroyInstance();
  state.lobby?.destroy(); // leaves the room; the host closes it
  state.lobby = null;
  state.activeGame = null;
  syncOnlineUi();
}

function mountGame(net) {
  const game = state.activeGame;
  els.hudScore.textContent = '0';

  // A stray late callback from an earlier game must never write into this game's record.
  const token = mountToken;
  try {
    state.activeInstance = game.mount(els.gameMount, {
      onScore: (score) => {
        if (token !== mountToken) return;
        setScore(score);
        state.lobby?.reportScore(score);
      },
      getBest: () => state.best[game.id] || 0,
      sound,
      net,
    });
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.className = 'mount-error';
    message.textContent = 'Dieses Spiel konnte auf diesem Gerät nicht gestartet werden';
    els.gameMount.replaceChildren(message);
  }
}

/* ---- Online: the lobby owns the room, the portal mounts and restarts the game when told ---- */

// In a 'game' room only the host restarts; in a race everyone restarts their own run.
function canRestart() {
  if (!state.lobby) return true;
  return state.lobby.started && (state.activeGame.online.mode === 'race' || state.lobby.isHost);
}

// Closing now would end or disturb other people's game, so Esc and outside clicks are ignored.
function roomIsBusy() {
  const { lobby, activeGame } = state;
  // A party room is 'started' while the host is still alone on the setup screen.
  return Boolean(lobby && (lobby.otherCount > 0 || (lobby.started && activeGame.category !== 'party')));
}

function syncOnlineUi() {
  const lobby = state.lobby;
  const inRoom = Boolean(lobby?.code);
  const label = inRoom ? 'Einladen' : 'Online spielen';
  const button = els.playerOnlineBtn;
  button.classList.toggle('hidden', !state.activeGame?.online || Boolean(lobby && !inRoom));
  button.setAttribute('aria-pressed', String(inRoom));
  button.setAttribute('aria-label', label);
  button.title = label;
  button.firstElementChild.innerHTML = inRoom ? ICON_INVITE : ICON_PLAYERS;
  els.playerPauseBtn.classList.toggle('hidden', Boolean(lobby));
  els.playerRestartBtn.classList.toggle('hidden', !canRestart());
  els.dialog.setAttribute('closedby', roomIsBusy() ? 'none' : 'any');
}

function openLobby(game, code) {
  state.lobby = createLobby({
    container: els.playerStage,
    game,
    code,
    soloLabel: game.category === 'party' ? 'An diesem Gerät spielen' : 'Allein spielen',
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

function playSolo() {
  const game = state.activeGame;
  if (parseRoomHash(location.hash)) history.replaceState(history.state, '', `#/${game.id}`);
  showGame(game, { solo: true });
  focusStage();
}

function showGame(game, { solo = false } = {}) {
  destroyActiveGame();
  state.activeGame = game;


  document.title = `${game.title} · ${BASE_TITLE}`;
  els.playerTitle.textContent = game.title;
  els.playerBadge.textContent = metaParts(game).join(' · ');
  els.controlsHint.textContent = game.controls || '';
  els.hudScore.textContent = '0';
  els.hudBest.textContent = (state.best[game.id] || 0).toLocaleString('de-DE');
  els.hudBest.classList.remove('is-new-best');

  syncPlayerFavButton();
  syncMuteButtons();
  syncPauseButton();
  syncFullscreenButton();
  syncOnlineUi();

  if (!els.dialog.open) els.dialog.showModal();
  focusStage();

  // Invite links go to the room; party games ask first whether to play online or on this device.
  const room = parseRoomHash(location.hash);
  const code = room?.gameId === game.id ? room.code : null;
  if (game.online && !solo && (code || game.category === 'party')) openLobby(game, code);
  else mountGame();

  // Deep link opened in a background tab: wait for the player.
  if (document.hidden) setPaused(true);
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

function syncRoute() {
  upgradeHash();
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
  els.dialog.returnValue = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  destroyActiveGame();
  document.title = BASE_TITLE;

  // Closed with X, Esc or the backdrop (not with Back): drop the game from the address.
  if (gameFromHash()) {
    if (history.state?.spielzone === 'game') history.back();
    else history.replaceState(null, '', catalogUrl());
  }

  renderCatalog();
  restoreFocus(closedId);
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
  const othersDependOnMe = state.lobby?.isHost && state.lobby.otherCount > 0;
  if (othersDependOnMe && !window.confirm('Raum schließen? Alle Mitspieler werden getrennt.')) e.preventDefault();
});

els.playerOnlineBtn.addEventListener('click', (e) => {
  if (!state.activeGame?.online) return;
  if (state.lobby) {
    state.lobby.share();
    returnToPlay(e);
    return;
  }
  destroyInstance(); // the solo run ends here
  openLobby(state.activeGame, null);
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

// No keyboard hints in tooltips on touch screens.
if (coarseQuery.matches) {
  for (const el of document.querySelectorAll('[title*="("]')) {
    el.title = el.title.replace(/\s*\(.*\)$/, '');
  }
}

syncSearchShortcutLabel();
syncMuteButtons();
syncPlayerFavButton();
syncPauseButton();
syncFullscreenButton();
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
