// Home screen: the wall of game tiles, search, categories, and the section with ideas for new games.
// app.js owns state, routing, player and online; this file only renders the catalog.
import { games, categories } from './games/index.js';
import { attachCardPreview } from './previews.js';
import { field, lang, locale, t } from './i18n.js';
import { renderWishes, wishCount } from './wishes.js';

const DEFAULT_TONE = ['#33203a', '#e0b0ff'];

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarseQuery = window.matchMedia('(pointer: coarse)');

// Handed over once by app.js: shared state and elements, and the actions a card can trigger.
let state;
let els;
let openGame;
let toggleFavorite;

export function initCatalog(deps) {
  ({ state, els, openGame, toggleFavorite } = deps);
}

export function starIcon(filled) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
}

function getCategoryLabel(categoryKey) {
  return t(categories[categoryKey] || categoryKey);
}

/** '1–8P' in the registry is '1–8' on screen. */
function playerRange(game) {
  return (game.players || '').replace(/P$/, '');
}

function playersText(game) {
  const range = playerRange(game);
  return range && t('{n} Spieler', { n: range });
}

export function metaParts(game) {
  return [getCategoryLabel(game.category), playersText(game), game.online && 'Online'].filter(Boolean);
}

/** Colours the tile, or the player, in the game's own tone. */
export function applyTone(node, game) {
  const [ground, bright] = game.tone || DEFAULT_TONE;
  node.style.setProperty('--tone', ground);
  node.style.setProperty('--bright', bright);
}

// Without a picture the tile keeps its tone and shows the first letter, very large.
function mountCover(media, game, eager) {
  const fallback = () => {
    const blank = document.createElement('div');
    blank.className = 'cover cover-blank';
    blank.setAttribute('aria-hidden', 'true');
    blank.textContent = field(game, 'title').slice(0, 1);
    return blank;
  };
  if (!game.cover) {
    media.prepend(fallback());
    return;
  }
  const img = document.createElement('img');
  img.className = 'cover';
  img.alt = '';
  img.width = 800;
  img.height = 600;
  img.decoding = 'async';
  img.loading = eager ? 'eager' : 'lazy';
  if (eager) img.fetchPriority = 'high';
  img.draggable = false;
  img.addEventListener('error', () => img.replaceWith(fallback()), { once: true });
  img.src = game.cover;
  media.prepend(img);
}

function createCard(game, { eager = false } = {}) {
  const name = field(game, 'title');
  const article = document.createElement('article');
  article.className = 'game-card';
  article.dataset.gameId = game.id;
  applyTone(article, game);

  const media = document.createElement('div');
  media.className = 'media';
  mountCover(media, game, eager);

  const label = document.createElement('div');
  label.className = 'card-label';
  const title = document.createElement('h3');
  title.className = 'card-title';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'card-play-trigger';
  trigger.textContent = name;
  trigger.addEventListener('click', () => openGame(game.id));
  title.appendChild(trigger);

  const subtitle = document.createElement('p');
  subtitle.className = 'card-subtitle';
  subtitle.textContent = field(game, 'subtitle');

  const facts = document.createElement('p');
  facts.className = 'card-facts';
  if (game.players) {
    const players = document.createElement('span');
    players.textContent = playersText(game);
    facts.append(players);
  }
  const best = state.best[game.id] || 0;
  if (best > 0) {
    const record = document.createElement('span');
    record.className = 'card-best';
    const strong = document.createElement('strong');
    strong.textContent = best.toLocaleString(locale());
    record.append(`${t('Rekord')} `, strong);
    facts.append(record);
  }
  label.append(title, subtitle, facts);

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'fav-btn';
  const isFav = state.favs.has(game.id);
  favBtn.setAttribute('aria-pressed', String(isFav));
  favBtn.setAttribute('aria-label', t('{title} als Favorit', { title: name }));
  favBtn.title = t('Favorit');
  favBtn.innerHTML = starIcon(isFav);
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(game.id);
  });

  article.append(media, label, favBtn);
  attachCardPreview(article, game);
  return article;
}

// "blocke" finds "Blöcke", "wuste" finds "Wüste".
function fold(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
}

export function getFilteredGames() {
  const terms = fold(state.query).split(/\s+/).filter(Boolean);
  return games.filter((g) => {
    if (state.category === 'favorites' && !state.favs.has(g.id)) return false;
    if (Object.hasOwn(categories, state.category) && g.category !== state.category) return false;
    if (!terms.length) return true;
    // Both languages and the id, so "chess", "Schach" and the earlier names all work.
    const haystack = fold(
      [g.title, g.titleEn, g.subtitle, g.subtitleEn, g.id, g.tags, ...metaParts(g)].filter(Boolean).join(' '),
    );
    return terms.every((term) => haystack.includes(term));
  });
}

function renderEmptyState() {
  const inFavorites = state.category === 'favorites';
  const noFavorites = inFavorites && !games.some((g) => state.favs.has(g.id));
  let title = t('Keine Spiele gefunden');
  let copy = t('Versuch einen anderen Suchbegriff oder eine andere Kategorie.');
  if (noFavorites) {
    title = t('Noch keine Favoriten');
    copy = coarseQuery.matches
      ? t('Tippe auf den Stern bei einem Spiel, dann findest du es hier.')
      : t('Klicke auf den Stern bei einem Spiel, dann findest du es hier.');
  } else if (inFavorites) {
    title = t('Kein Favorit passt zur Suche');
  }
  els.emptyTitle.textContent = title;
  els.emptyCopy.textContent = copy;
  els.resetFiltersBtn.textContent = noFavorites ? t('Alle Spiele anzeigen') : t('Filter zurücksetzen');
}

function catalogTitleText() {
  if (state.category === 'wishes') return t('Was sollen wir als Nächstes bauen?');
  if (state.query.trim()) return t('Suche');
  if (state.category === 'all') return t('Alle Spiele');
  if (state.category === 'favorites') return t('Favoriten');
  return getCategoryLabel(state.category);
}

let hasRenderedCatalog = false;

export function renderCatalog() {
  const wishes = state.category === 'wishes';
  const list = wishes ? [] : getFilteredGames();
  els.catalogTitle.textContent = catalogTitleText();
  els.catalogCount.textContent = wishes
    ? t('{n} Ideen. Stimm für alle, die du spielen würdest.', { n: wishCount })
    : t(list.length === 1 ? '{n} Spiel' : '{n} Spiele', { n: list.length });
  els.catalogHead.classList.toggle('is-wishes', wishes);

  const grid = els.gameGrid;
  grid.classList.remove('is-entering');
  grid.classList.toggle('hidden', wishes);
  els.wishBoard.classList.toggle('hidden', !wishes);
  els.emptyState.classList.toggle('hidden', wishes || list.length > 0);

  if (wishes) {
    grid.replaceChildren();
    // Already on screen in this language: a redraw would drop the focus.
    if (els.wishBoard.dataset.lang !== lang) {
      els.wishBoard.dataset.lang = lang;
      renderWishes(els.wishBoard);
    }
    return;
  }
  els.wishBoard.replaceChildren();
  delete els.wishBoard.dataset.lang;

  if (list.length === 0) renderEmptyState();
  grid.replaceChildren(...list.map((game, index) => createCard(game, { eager: index < 8 })));

  // The tiles light up one after the other on the first paint only, never on search or category changes.
  if (!hasRenderedCatalog && !reducedMotionQuery.matches) {
    [...grid.children].forEach((card, index) => card.style.setProperty('--i', String(Math.min(index, 14))));
    grid.classList.add('is-entering');
  }
  hasRenderedCatalog = true;
}
