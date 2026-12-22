import { games, categories } from './games/index.js';
import { sound } from './sound.js';

const STORAGE_BEST = 'spielzone_best';
const STORAGE_FAVS = 'spielzone_favs';

const ICON_SOUND_ON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`;
const ICON_SOUND_OFF = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

const state = {
  category: 'all',
  query: '',
  activeGame: null,
  activeInstance: null,
  paused: false,
  best: loadJson(STORAGE_BEST, {}),
  favs: new Set(loadJson(STORAGE_FAVS, [])),
};

const els = {
  search: document.getElementById('search-input'),
  randomBtn: document.getElementById('random-btn'),
  globalMuteBtn: document.getElementById('global-mute-btn'),
  categoryTabs: document.getElementById('category-tabs'),
  gameGrid: document.getElementById('game-grid'),
  emptyState: document.getElementById('empty-state'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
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
    // ignore storage errors
  }
}

function syncMuteButtons() {
  const muted = sound.muted;
  for (const btn of [els.globalMuteBtn, els.playerMuteBtn]) {
    btn.setAttribute('aria-pressed', String(muted));
    btn.querySelector('.mute-icon').innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
  }
}

function toggleFavorite(gameId) {
  if (state.favs.has(gameId)) state.favs.delete(gameId);
  else state.favs.add(gameId);
  saveJson(STORAGE_FAVS, [...state.favs]);
  sound.click();
  syncPlayerFavButton();
  renderCatalog();
}

function syncPlayerFavButton() {
  if (!state.activeGame) return;
  const isFav = state.favs.has(state.activeGame.id);
  els.playerFavBtn.setAttribute('aria-pressed', String(isFav));
  els.playerFavBtn.firstElementChild.textContent = isFav ? '★' : '☆';
}

function createCard(game) {
  const article = document.createElement('article');
  article.className = 'game-card';

  const media = document.createElement('div');
  media.className = 'media';
  media.innerHTML = game.coverSvg;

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
  favBtn.setAttribute('aria-label', isFav ? `${game.title} aus Favoriten entfernen` : `${game.title} als Favorit markieren`);
  favBtn.textContent = isFav ? '★' : '☆';
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(game.id);
  });

  top.append(h3, favBtn);

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const catSpan = document.createElement('span');
  catSpan.textContent = categories[game.category] || game.category;
  const recSpan = document.createElement('span');
  const bestVal = state.best[game.id] || 0;
  recSpan.innerHTML = bestVal > 0 ? `Best <strong>${bestVal.toLocaleString('de-DE')}</strong>` : '';
  meta.append(catSpan, recSpan);

  body.append(top, meta);
  article.append(media, body);
  return article;
}

function getFilteredGames() {
  const q = state.query.trim().toLowerCase();
  return games.filter((g) => {
    if (state.category === 'favorites' && !state.favs.has(g.id)) return false;
    if (state.category !== 'all' && state.category !== 'favorites' && g.category !== state.category) {
      return false;
    }
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      (categories[g.category] || '').toLowerCase().includes(q)
    );
  });
}

function renderCatalog() {
  const list = getFilteredGames();
  els.gameGrid.innerHTML = '';
  if (list.length === 0) {
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');
  for (const game of list) {
    els.gameGrid.appendChild(createCard(game));
  }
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
  sound.click();

  els.playerTitle.textContent = game.title;
  els.playerBadge.textContent = categories[game.category] || game.category;
  els.controlsHint.textContent = game.controls;
  els.hudScore.textContent = '0';
  els.hudBest.textContent = (state.best[game.id] || 0).toLocaleString('de-DE');
  syncPlayerFavButton();
  syncMuteButtons();

  if (!els.dialog.open) els.dialog.showModal();

  state.activeInstance = game.mount(els.gameMount, {
    onScore: setScore,
    getBest: () => state.best[game.id] || 0,
    sound,
  });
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
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else els.playerStage.requestFullscreen?.().catch(() => {});
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  els.dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, els.dialog); });
  els.dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e, els.dialog)) els.dialog.close();
  });
}

els.dialog.addEventListener('close', () => {
  els.dialog.returnValue = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  destroyActiveGame();
  renderCatalog();
});

els.search.addEventListener('input', (e) => {
  state.query = e.target.value;
  renderCatalog();
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-category]');
  if (!btn) return;
  state.category = btn.dataset.category;
  for (const tab of els.categoryTabs.querySelectorAll('.tab')) {
    const active = tab === btn;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  sound.click();
  renderCatalog();
});

els.resetFiltersBtn.addEventListener('click', () => {
  state.query = '';
  state.category = 'all';
  els.search.value = '';
  for (const tab of els.categoryTabs.querySelectorAll('.tab')) {
    const active = tab.dataset.category === 'all';
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  renderCatalog();
});

els.randomBtn.addEventListener('click', () => {
  const pick = games[Math.floor(Math.random() * games.length)];
  openGame(pick.id);
});

els.globalMuteBtn.addEventListener('click', () => { sound.toggleMute(); syncMuteButtons(); });
els.playerMuteBtn.addEventListener('click', () => { sound.toggleMute(); syncMuteButtons(); });
els.playerFavBtn.addEventListener('click', () => { if (state.activeGame) toggleFavorite(state.activeGame.id); });
els.playerPauseBtn.addEventListener('click', () => setPaused(!state.paused));
els.resumeBtn.addEventListener('click', () => setPaused(false));
els.playerRestartBtn.addEventListener('click', restartActiveGame);
els.playerFullscreenBtn.addEventListener('click', toggleFullscreen);

window.addEventListener('keydown', (e) => {
  if (!els.dialog.open || !state.activeGame) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const key = e.key.toLowerCase();
  if (key === 'p') { e.preventDefault(); setPaused(!state.paused); }
  else if (key === 'r') { e.preventDefault(); restartActiveGame(); }
  else if (key === 'f') { e.preventDefault(); toggleFullscreen(); }
  else if (key === 'm') { sound.toggleMute(); syncMuteButtons(); }
});

syncMuteButtons();
renderCatalog();
