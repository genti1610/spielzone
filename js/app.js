import { games, categories } from './games/index.js';
import { sound } from './sound.js';

const STORAGE_BEST = 'spielzone_best';
const STORAGE_FAVS = 'spielzone_favs';
const STORAGE_RECENT = 'spielzone_recent';

const state = {
  category: 'all',
  query: '',
  sort: 'featured',
  activeGame: null,
  activeInstance: null,
  paused: false,
  best: loadJson(STORAGE_BEST, {}),
  favs: new Set(loadJson(STORAGE_FAVS, [])),
  recent: loadJson(STORAGE_RECENT, []),
};

const els = {
  search: document.getElementById('search-input'),
  randomBtn: document.getElementById('random-btn'),
  heroPlayBtn: document.getElementById('hero-play-btn'),
  globalMuteBtn: document.getElementById('global-mute-btn'),
  categoryTabs: document.getElementById('category-tabs'),
  sortSelect: document.getElementById('sort-select'),
  recentSection: document.getElementById('recent-section'),
  recentGrid: document.getElementById('recent-grid'),
  gameGrid: document.getElementById('game-grid'),
  resultsCount: document.getElementById('results-count'),
  emptyState: document.getElementById('empty-state'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  statGames: document.getElementById('stat-games'),
  statBest: document.getElementById('stat-best'),
  statFavs: document.getElementById('stat-favs'),
  dialog: document.getElementById('player-dialog'),
  playerTitle: document.getElementById('player-title'),
  playerBadge: document.getElementById('player-badge'),
  hudScore: document.getElementById('hud-score'),
  hudBest: document.getElementById('hud-best'),
  playerFavBtn: document.getElementById('player-fav-btn'),
  playerMuteBtn: document.getElementById('player-mute-btn'),
  playerPauseBtn: document.getElementById('player-pause-btn'),
  playerRestartBtn: document.getElementById('player-restart-btn'),
  playerFullscreenBtn: document.getElementById('player-fullscreen-btn'),
  playerStage: document.getElementById('player-stage'),
  gameMount: document.getElementById('game-mount'),
  pauseOverlay: document.getElementById('pause-overlay'),
  resumeBtn: document.getElementById('resume-btn'),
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

function syncMuteButtons() {
  const muted = sound.muted;
  for (const btn of [els.globalMuteBtn, els.playerMuteBtn]) {
    btn.setAttribute('aria-pressed', String(muted));
    btn.querySelector('.mute-icon').textContent = muted ? '🔇' : '🔊';
  }
}

function updateStats() {
  els.statGames.textContent = String(games.length);
  const totalBest = Object.values(state.best).reduce((sum, v) => sum + (Number(v) || 0), 0);
  els.statBest.textContent = totalBest.toLocaleString('de-DE');
  els.statFavs.textContent = String(state.favs.size);
}

function toggleFavorite(gameId) {
  if (state.favs.has(gameId)) {
    state.favs.delete(gameId);
  } else {
    state.favs.add(gameId);
  }
  saveJson(STORAGE_FAVS, [...state.favs]);
  sound.click();
  updateStats();
  syncPlayerFavButton();
  renderAll();
}

function syncPlayerFavButton() {
  if (!state.activeGame) return;
  const isFav = state.favs.has(state.activeGame.id);
  els.playerFavBtn.setAttribute('aria-pressed', String(isFav));
  els.playerFavBtn.firstElementChild.textContent = isFav ? '★' : '☆';
}

function recordRecent(gameId) {
  state.recent = [gameId, ...state.recent.filter((id) => id !== gameId)].slice(0, 4);
  saveJson(STORAGE_RECENT, state.recent);
}

function createCard(game) {
  const article = document.createElement('article');
  article.className = 'game-card';

  const media = document.createElement('div');
  media.className = 'media';
  media.innerHTML = game.coverSvg;
  const origin = document.createElement('span');
  origin.className = 'badge-origin';
  origin.textContent = game.origin;
  media.appendChild(origin);

  const header = document.createElement('header');
  const h3 = document.createElement('h3');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'card-play-trigger';
  trigger.textContent = game.title;
  trigger.addEventListener('click', () => openGame(game.id));
  h3.appendChild(trigger);

  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = categories[game.category] || game.category;
  header.append(h3, badge);

  const desc = document.createElement('p');
  desc.textContent = game.description;

  const footer = document.createElement('footer');
  const record = document.createElement('span');
  record.className = 'record-text';
  const bestVal = state.best[game.id] || 0;
  record.innerHTML = bestVal > 0
    ? `Rekord: <strong>${bestVal.toLocaleString('de-DE')}</strong>`
    : 'Noch kein Rekord';

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'fav-btn';
  const isFav = state.favs.has(game.id);
  favBtn.setAttribute('aria-pressed', String(isFav));
  favBtn.setAttribute('aria-label', isFav ? `${game.title} aus Favoriten entfernen` : `${game.title} als Favorit markieren`);
  favBtn.textContent = isFav ? '★' : '☆';
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(game.id);
  });

  footer.append(record, favBtn);
  article.append(media, header, desc, footer);
  return article;
}

function getFilteredGames() {
  const q = state.query.trim().toLowerCase();
  let list = games.filter((g) => {
    if (state.category === 'favorites' && !state.favs.has(g.id)) return false;
    if (state.category !== 'all' && state.category !== 'favorites' && g.category !== state.category) {
      return false;
    }
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q) ||
      (categories[g.category] || '').toLowerCase().includes(q)
    );
  });

  if (state.sort === 'title') {
    list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'de'));
  } else if (state.sort === 'best') {
    list = [...list].sort((a, b) => (state.best[b.id] || 0) - (state.best[a.id] || 0));
  } else if (state.sort === 'recent') {
    list = [...list].sort((a, b) => {
      const ia = state.recent.indexOf(a.id);
      const ib = state.recent.indexOf(b.id);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }
  return list;
}

function renderRecent() {
  const recentGames = state.recent
    .map((id) => games.find((g) => g.id === id))
    .filter(Boolean);
  if (recentGames.length === 0 || state.query.trim() || state.category !== 'all') {
    els.recentSection.classList.add('hidden');
    return;
  }
  els.recentSection.classList.remove('hidden');
  els.recentGrid.innerHTML = '';
  for (const game of recentGames) {
    els.recentGrid.appendChild(createCard(game));
  }
}

function renderCatalog() {
  const list = getFilteredGames();
  els.gameGrid.innerHTML = '';
  els.resultsCount.textContent = `${list.length} ${list.length === 1 ? 'Spiel' : 'Spiele'}`;

  if (list.length === 0) {
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');
  for (const game of list) {
    els.gameGrid.appendChild(createCard(game));
  }
}

function renderAll() {
  renderRecent();
  renderCatalog();
}

function setScore(score) {
  if (!state.activeGame) return;
  const numeric = Math.max(0, Math.floor(Number(score) || 0));
  els.hudScore.textContent = numeric.toLocaleString('de-DE');
  const prevBest = state.best[state.activeGame.id] || 0;
  if (numeric > prevBest) {
    state.best[state.activeGame.id] = numeric;
    els.hudBest.textContent = numeric.toLocaleString('de-DE');
    saveJson(STORAGE_BEST, state.best);
    updateStats();
  }
}

function setPaused(paused) {
  if (!state.activeInstance) return;
  state.paused = Boolean(paused);
  els.pauseOverlay.classList.toggle('hidden', !state.paused);
  els.playerPauseBtn.setAttribute('aria-pressed', String(state.paused));
  els.playerPauseBtn.firstElementChild.textContent = state.paused ? '▶' : '⏸';
  if (typeof state.activeInstance.setPaused === 'function') {
    state.activeInstance.setPaused(state.paused);
  }
}

function destroyActiveGame() {
  if (state.activeInstance && typeof state.activeInstance.destroy === 'function') {
    state.activeInstance.destroy();
  }
  state.activeInstance = null;
  state.activeGame = null;
  state.paused = false;
  els.pauseOverlay.classList.add('hidden');
  els.playerPauseBtn.setAttribute('aria-pressed', 'false');
  els.playerPauseBtn.firstElementChild.textContent = '⏸';
  els.gameMount.innerHTML = '';
}

function openGame(gameId) {
  const game = games.find((g) => g.id === gameId);
  if (!game) return;
  destroyActiveGame();

  state.activeGame = game;
  recordRecent(game.id);
  sound.click();

  els.playerTitle.textContent = game.title;
  els.playerBadge.textContent = categories[game.category] || game.category;
  els.controlsHint.textContent = game.controls;
  els.hudScore.textContent = '0';
  els.hudBest.textContent = (state.best[game.id] || 0).toLocaleString('de-DE');
  syncPlayerFavButton();
  syncMuteButtons();

  if (!els.dialog.open) {
    els.dialog.showModal();
  }

  state.activeInstance = game.mount(els.gameMount, {
    onScore: setScore,
    getBest: () => state.best[game.id] || 0,
    sound,
  });

  renderAll();
}

function restartActiveGame() {
  if (!state.activeGame) return;
  sound.click();
  setPaused(false);
  if (state.activeInstance && typeof state.activeInstance.restart === 'function') {
    els.hudScore.textContent = '0';
    state.activeInstance.restart();
  } else {
    openGame(state.activeGame.id);
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    els.playerStage.requestFullscreen?.().catch(() => {});
  }
}

// Fallback for light-dismiss where `closedby="any"` is not yet supported (e.g. Safari)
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
    if (pressedOutside && isOutside(e, els.dialog)) {
      els.dialog.close();
    }
  });
}

// Wire events
els.dialog.addEventListener('close', () => {
  els.dialog.returnValue = '';
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  destroyActiveGame();
  renderAll();
});

els.search.addEventListener('input', (e) => {
  state.query = e.target.value;
  renderAll();
});

els.sortSelect.addEventListener('change', (e) => {
  state.sort = e.target.value;
  renderAll();
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-category]');
  if (!btn) return;
  state.category = btn.dataset.category;
  for (const tab of els.categoryTabs.querySelectorAll('.chip')) {
    const active = tab === btn;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  sound.click();
  renderAll();
});

els.resetFiltersBtn.addEventListener('click', () => {
  state.query = '';
  state.category = 'all';
  els.search.value = '';
  for (const tab of els.categoryTabs.querySelectorAll('.chip')) {
    const active = tab.dataset.category === 'all';
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  renderAll();
});

els.randomBtn.addEventListener('click', () => {
  const pick = games[Math.floor(Math.random() * games.length)];
  openGame(pick.id);
});

els.heroPlayBtn.addEventListener('click', () => {
  openGame(games[0].id);
});

els.globalMuteBtn.addEventListener('click', () => {
  sound.toggleMute();
  syncMuteButtons();
});

els.playerMuteBtn.addEventListener('click', () => {
  sound.toggleMute();
  syncMuteButtons();
});

els.playerFavBtn.addEventListener('click', () => {
  if (state.activeGame) toggleFavorite(state.activeGame.id);
});

els.playerPauseBtn.addEventListener('click', () => {
  setPaused(!state.paused);
});

els.resumeBtn.addEventListener('click', () => {
  setPaused(false);
});

els.playerRestartBtn.addEventListener('click', restartActiveGame);
els.playerFullscreenBtn.addEventListener('click', toggleFullscreen);

// Keyboard shortcuts inside active game modal
window.addEventListener('keydown', (e) => {
  if (!els.dialog.open || !state.activeGame) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const key = e.key.toLowerCase();
  if (key === 'p') {
    e.preventDefault();
    setPaused(!state.paused);
  } else if (key === 'r') {
    e.preventDefault();
    restartActiveGame();
  } else if (key === 'f') {
    e.preventDefault();
    toggleFullscreen();
  } else if (key === 'm') {
    sound.toggleMute();
    syncMuteButtons();
  }
});

// Init
syncMuteButtons();
updateStats();
renderAll();
