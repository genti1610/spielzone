import { games, categories } from './games/index.js';
import { sound } from './sound.js';

const STORAGE_BEST = 'spielzone_best';
const STORAGE_FAVS = 'spielzone_favs';

const FALLBACK_CATEGORIES = {
  action: 'Action & 3D',
  arena: 'Arena .io',
  puzzle: 'Puzzle',
  board: 'Brett & Karten',
  arcade: 'Arcade',
};

// Consistent 16px stroke-1.5 Lucide inline SVGs
const ICON_SOUND_ON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>`;
const ICON_SOUND_OFF = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>`;
const ICON_PAUSE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>`;
const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`;
const ICON_MAXIMIZE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`;
const ICON_MINIMIZE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`;

function starIcon(filled) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
}

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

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
  brand: document.querySelector('.brand'),
  searchWrap: document.querySelector('.search-wrap'),
  search: document.getElementById('search-input'),
  searchKbd: document.getElementById('search-kbd'),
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
  pauseRestartBtn: document.getElementById('pause-restart-btn'),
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
}

function syncPauseButton() {
  els.playerPauseBtn.setAttribute('aria-pressed', String(state.paused));
  els.playerPauseBtn.firstElementChild.innerHTML = state.paused ? ICON_PLAY : ICON_PAUSE;
}

function syncFullscreenButton() {
  const isFs = Boolean(document.fullscreenElement);
  els.playerFullscreenBtn.firstElementChild.innerHTML = isFs ? ICON_MINIMIZE : ICON_MAXIMIZE;
}

function toggleFavorite(gameId) {
  if (state.favs.has(gameId)) state.favs.delete(gameId);
  else state.favs.add(gameId);
  saveJson(STORAGE_FAVS, [...state.favs]);
  sound.click();
  syncPlayerFavButton();
  renderCatalog();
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

function createCard(game, variantClass = '') {
  const article = document.createElement('article');
  article.className = variantClass ? `game-card ${variantClass}` : 'game-card';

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
  const catText = document.createElement('span');
  catText.textContent = getCategoryLabel(game.category);
  metaLeft.appendChild(catText);

  if (game.players) {
    const dot = document.createElement('span');
    dot.className = 'meta-dot';
    dot.setAttribute('aria-hidden', 'true');
    dot.textContent = '·';
    const playersSpan = document.createElement('span');
    playersSpan.textContent = game.players;
    metaLeft.append(dot, playersSpan);
  }

  const metaRight = document.createElement('span');
  metaRight.className = 'meta-right';

  const bestVal = state.best[game.id] || 0;
  if (bestVal > 0) {
    const recSpan = document.createElement('span');
    recSpan.className = 'best-readout';
    const strong = document.createElement('strong');
    strong.textContent = bestVal.toLocaleString('de-DE');
    recSpan.append('Best ', strong);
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

function getFilteredGames() {
  const q = state.query.trim().toLowerCase();
  return games.filter((g) => {
    if (state.category === 'favorites' && !state.favs.has(g.id)) return false;
    if (state.category !== 'all' && state.category !== 'favorites' && g.category !== state.category) {
      return false;
    }
    if (!q) return true;
    const catLabel = getCategoryLabel(g.category).toLowerCase();
    return (
      g.title.toLowerCase().includes(q) ||
      (g.subtitle || '').toLowerCase().includes(q) ||
      (g.players || '').toLowerCase().includes(q) ||
      catLabel.includes(q)
    );
  });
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

function setPaused(paused) {
  if (!state.activeInstance) return;
  state.paused = Boolean(paused);
  if (state.paused && document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  els.pauseOverlay.classList.toggle('hidden', !state.paused);
  syncPauseButton();
  if (typeof state.activeInstance.setPaused === 'function') {
    state.activeInstance.setPaused(state.paused);
  }
}

function destroyActiveGame() {
  if (document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  if (state.activeInstance && typeof state.activeInstance.destroy === 'function') {
    state.activeInstance.destroy();
  }
  state.activeInstance = null;
  state.activeGame = null;
  state.paused = false;
  els.pauseOverlay.classList.add('hidden');
  els.hudBest.classList.remove('is-new-best');
  syncPauseButton();
  els.gameMount.innerHTML = '';
}

function openGame(gameId) {
  const game = games.find((g) => g.id === gameId);
  if (!game) return;
  destroyActiveGame();

  state.activeGame = game;
  sound.click();

  const metaParts = [getCategoryLabel(game.category)];
  if (game.players) metaParts.push(game.players);

  els.playerTitle.textContent = game.title;
  els.playerBadge.textContent = metaParts.join(' · ');
  els.controlsHint.textContent = game.controls || '';
  els.hudScore.textContent = '0';
  els.hudBest.textContent = (state.best[game.id] || 0).toLocaleString('de-DE');
  els.hudBest.classList.remove('is-new-best');

  syncPlayerFavButton();
  syncMuteButtons();
  syncPauseButton();
  syncFullscreenButton();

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
  els.hudBest.classList.remove('is-new-best');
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

function activateCategoryTab(category) {
  state.category = category;
  for (const tab of els.categoryTabs.querySelectorAll('.tab')) {
    const active = tab.dataset.category === category;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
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
    if (pressedOutside && isOutside(e, els.dialog)) els.dialog.close();
    pressedOutside = false;
  });
}

els.dialog.addEventListener('close', () => {
  els.dialog.returnValue = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  destroyActiveGame();
  renderCatalog();
});

document.addEventListener('fullscreenchange', syncFullscreenButton);

els.search.addEventListener('input', (e) => {
  state.query = e.target.value;
  els.searchWrap?.classList.toggle('has-value', Boolean(state.query));
  renderCatalog();
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-category]');
  if (!btn) return;
  activateCategoryTab(btn.dataset.category);
  sound.click();
  renderCatalog();
});

els.brand?.addEventListener('click', () => {
  if (state.category !== 'all' || state.query) {
    state.query = '';
    els.search.value = '';
    els.searchWrap?.classList.remove('has-value');
    activateCategoryTab('all');
    sound.click();
    renderCatalog();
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
  activateCategoryTab(next.dataset.category);
  sound.click();
  renderCatalog();
});

els.resetFiltersBtn.addEventListener('click', () => {
  state.query = '';
  els.search.value = '';
  els.searchWrap?.classList.remove('has-value');
  activateCategoryTab('all');
  sound.click();
  renderCatalog();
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

els.playerMuteBtn.addEventListener('click', () => {
  sound.toggleMute();
  syncMuteButtons();
});

els.playerFavBtn.addEventListener('click', () => {
  if (state.activeGame) toggleFavorite(state.activeGame.id);
});

els.playerPauseBtn.addEventListener('click', () => setPaused(!state.paused));
els.resumeBtn.addEventListener('click', () => setPaused(false));
els.pauseRestartBtn.addEventListener('click', restartActiveGame);
els.playerRestartBtn.addEventListener('click', restartActiveGame);
els.playerFullscreenBtn.addEventListener('click', toggleFullscreen);

window.addEventListener('keydown', (e) => {
  // Catalog search shortcuts when dialog is closed
  if (!els.dialog.open) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      els.search.focus();
      els.search.select();
      return;
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditableTarget(e.target)) {
      e.preventDefault();
      els.search.focus();
      els.search.select();
      return;
    }
    if (e.key === 'Escape' && document.activeElement === els.search) {
      if (els.search.value) {
        state.query = '';
        els.search.value = '';
        els.searchWrap?.classList.remove('has-value');
        renderCatalog();
      } else {
        els.search.blur();
      }
      return;
    }
    return;
  }

  // Non-conflicting Theater Stage shortcuts when dialog is open
  if (!state.activeGame || isEditableTarget(e.target) || e.repeat) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const key = e.key.toLowerCase();
  if (key === 'p' && !e.shiftKey) {
    e.preventDefault();
    setPaused(!state.paused);
  } else if (key === 'r' && e.shiftKey) {
    e.preventDefault();
    restartActiveGame();
  } else if (key === 'f' && e.shiftKey) {
    e.preventDefault();
    toggleFullscreen();
  } else if (key === 'm' && e.shiftKey) {
    e.preventDefault();
    sound.toggleMute();
    syncMuteButtons();
  }
});

syncSearchShortcutLabel();
syncMuteButtons();
syncPlayerFavButton();
syncPauseButton();
syncFullscreenButton();
renderCatalog();
