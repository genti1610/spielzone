// Home screen: the games cabinet, its boxes, search and category filtering.
// app.js owns state, routing, player and online; this file only renders the catalog.
import { games, categories } from './games/index.js';
import { attachCardPreview } from './previews.js';

const FALLBACK_CATEGORIES = {
  party: 'Party & Online',
  action: 'Action & 3D',
  arena: 'Arena .io',
  puzzle: 'Puzzle',
  board: 'Brett & Karten',
  arcade: 'Arcade',
};


// The cabinet: which categories share a board on wide screens. Unknown categories get their own board.
const BOARDS = [['action', 'party'], ['board'], ['arena', 'puzzle'], ['arcade']];

// How a category's games stand on its board, by number of games. A nested list is a tower: one box
// standing on others that lie flat and show their long side.
const ARRANGEMENTS = {
  1: ['xl'],
  2: ['l', 'm'],
  3: ['m', ['s', 'flat']],
  4: ['l', 'm', ['s', 'flat']],
  5: ['l', 'm', ['s', 'flat', 'flat']],
  6: ['m', ['s', 'flat'], 'l', 'm', 'm'],
};
const ARRANGEMENTS_BY_CATEGORY = {
  party: { 3: ['l', 'm', 'm'] },
  puzzle: { 3: [['s', 'flat'], 'm'] },
};

// Relative width of a box on wide screens; the shelves share the board in the same proportion.
const WEIGHT = { xl: 1.6, l: 1.36, m: 1.06, s: 1 };

// Every game has its own box: lid colour, print colour, where the title band sits, how it is cut,
// and the ground behind a drawn cover.
const BOXES = {
  kistenkampf: ['#d63c22', '#fff6df', 'bottom', 'slant', '#5c1a1c'],
  'chess-royal': ['#f1e2bd', '#2b1a14', 'bottom', 'straight', '#4a1a2c'],
  rasterbau: ['#ffb420', '#2f1a00', 'top', 'straight', '#7d3a08'],
  'word-agents': ['#1f4e96', '#fff6df', 'top', 'slant', '#10295c'],
  scribble: ['#ff9fb4', '#3a0d1c', 'bottom', 'arc', '#8a2450'],
  'stadt-land': ['#a5d8f3', '#0e2c42', 'top', 'straight', '#1b5488'],
  stapelwerk: ['#f2702a', '#2b0f00', 'bottom', 'straight', '#6b1f12'],
  schlangenrevier: ['#c6dc3e', '#1f2a00', 'bottom', 'arc', '#2f5a10'],
  snake: ['#ff7558', '#2f0a02', 'top', 'straight', '#8c2620'],
  zellkampf: ['#8c2a68', '#fff1e6', 'top', 'arc', '#461238'],
  kartensturm: ['#c4243b', '#fff6df', 'bottom', 'slant', '#5a1026'],
  mietkoenig: ['#5b3a8e', '#fff3d2', 'top', 'arc', '#3a2063'],
  'schiffe-versenken': ['#1c3f73', '#fff6df', 'bottom', 'arc', '#0f2850'],
  'ludo-club': ['#ffd23f', '#2c1f00', 'top', 'straight', '#7a3f00'],
  wuestensprint: ['#f39a3d', '#331500', 'bottom', 'arc', '#8a3416'],
  'gravity-flip': ['#46398f', '#fff6df', 'top', 'slant', '#231a58'],
  'neon-drift': ['#c72f6b', '#fff6df', 'bottom', 'slant', '#4d1040'],
  'prism-break': ['#f7ecd0', '#3b1226', 'top', 'straight', '#5a1f52'],
  'orbit-guard': ['#6e2436', '#ffe9d0', 'bottom', 'arc', '#34101f'],
  'cyber-duel': ['#ff7558', '#2f0a02', 'top', 'slant', '#7a1c38'],
  signalfolge: ['#8fd3c4', '#06302a', 'bottom', 'straight', '#0d5a5c'],
};
const SPARE_BOXES = [
  ['#ffb420', '#2f1a00', 'bottom', 'straight', '#7d3a08'],
  ['#c4243b', '#fff6df', 'top', 'slant', '#5a1026'],
  ['#a5d8f3', '#0e2c42', 'bottom', 'arc', '#1b5488'],
];

const ICON_PLAYERS = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a4.4 4.4 0 0 0-3.6 6.9C5 9.8 1.8 11.6 1.8 13.6c0 1.5 2.1 1.9 4.8 1.7L4 21.2c-.3.7.2 1.3.9 1.3h4.3l2.8-4.3 2.8 4.3h4.3c.7 0 1.2-.6.9-1.3l-2.6-5.9c2.7.2 4.8-.2 4.8-1.7 0-2-3.2-3.8-6.6-4.7A4.4 4.4 0 0 0 12 2z"/></svg>';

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
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
}

function getCategoryLabel(categoryKey) {
  return categories[categoryKey] || FALLBACK_CATEGORIES[categoryKey] || categoryKey;
}

export function metaParts(game) {
  return [getCategoryLabel(game.category), game.players, game.online && 'Online'].filter(Boolean);
}

function boxOf(game) {
  return BOXES[game.id] || SPARE_BOXES[games.indexOf(game) % SPARE_BOXES.length];
}

// Longest line when the title may break once: decides how large it can be printed on the box.
function longestLine(title) {
  const words = title.split(' ');
  let best = title.length;
  for (let i = 1; i < words.length; i += 1) {
    best = Math.min(best, Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length));
  }
  return best;
}

// Artwork: rendered cover, else the drawn SVG cover, else the plain lid colour (the title is printed anyway).
function mountCover(media, game, eager) {
  const fallback = () => {
    const holder = document.createElement('div');
    holder.className = 'cover cover-drawn';
    holder.innerHTML = game.coverSvg || '';
    const svg = holder.querySelector('svg');
    if (svg && !svg.hasAttribute('preserveAspectRatio')) svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    if (!svg) {
      holder.classList.add('cover-blank');
      holder.innerHTML = ICON_PLAYERS.repeat(3);
    }
    return holder;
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

function createCard(game, format, { eager = false, heading = 'h3' } = {}) {
  const [color, ink, band, cut, ground] = boxOf(game);
  const article = document.createElement('article');
  article.className = 'game-card';
  article.dataset.gameId = game.id;
  article.dataset.format = format;
  article.dataset.band = band;
  article.dataset.cut = cut;
  article.style.setProperty('--box', color);
  article.style.setProperty('--box-ink', ink);
  article.style.setProperty('--ground', ground);
  const line = longestLine(game.title);
  article.dataset.lines = line < game.title.length ? '2' : '1';
  article.style.setProperty('--line', String(line));
  article.style.setProperty('--title', String(game.title.length));

  const box = document.createElement('div');
  box.className = 'box';
  const base = document.createElement('span');
  base.className = 'box-base';
  base.setAttribute('aria-hidden', 'true');
  const lid = document.createElement('div');
  lid.className = 'box-lid';
  const front = document.createElement('div');
  front.className = 'box-front';

  const media = document.createElement('div');
  media.className = 'media';
  mountCover(media, game, eager);

  const bestVal = state.best[game.id] || 0;
  if (bestVal > 0) {
    const record = document.createElement('span');
    record.className = 'best-readout';
    const strong = document.createElement('strong');
    strong.textContent = bestVal.toLocaleString('de-DE');
    record.append('Rekord ', strong);
    media.appendChild(record);
  }

  const label = document.createElement('div');
  label.className = 'box-label';
  const title = document.createElement(heading);
  title.className = 'box-title';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'card-play-trigger';
  trigger.textContent = game.title;
  trigger.addEventListener('click', () => openGame(game.id));
  title.appendChild(trigger);

  const print = document.createElement('p');
  print.className = 'box-print';
  if (game.players) {
    const players = document.createElement('span');
    players.className = 'box-players';
    const count = game.players.replace(/P$/, '');
    players.innerHTML = ICON_PLAYERS;
    const text = document.createElement('span');
    text.textContent = count;
    const spoken = document.createElement('span');
    spoken.className = 'sr-only';
    spoken.textContent = ' Personen';
    players.append(text, spoken);
    print.appendChild(players);
  }
  if (game.subtitle) {
    const sub = document.createElement('span');
    sub.className = 'box-subtitle';
    sub.textContent = game.subtitle;
    print.appendChild(sub);
  }
  label.append(title, print);
  front.append(media, label);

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
  front.appendChild(favBtn);

  lid.appendChild(front);
  box.append(base, lid);
  article.appendChild(box);
  if (format !== 'flat') attachCardPreview(article, game);
  return article;
}

function arrangementFor(category, count) {
  const own = ARRANGEMENTS_BY_CATEGORY[category]?.[count] || ARRANGEMENTS[count];
  if (own) return own;
  // More games than prepared arrangements: repeat the largest one.
  return [...ARRANGEMENTS[6], ...arrangementFor('', count - 6)];
}

// One category on its board: a painted heading and the boxes below it.
function createShelf(category, list, eager) {
  const shelf = document.createElement('section');
  shelf.className = 'shelf';
  shelf.dataset.count = String(list.length);
  const headingId = `shelf-${category}`;
  shelf.setAttribute('aria-labelledby', headingId);

  const heading = document.createElement('h3');
  heading.id = headingId;
  heading.className = 'shelf-title';
  heading.textContent = getCategoryLabel(category);

  const row = document.createElement('div');
  row.className = 'shelf-row';
  const queue = [...list];
  let weight = 0;
  for (const spot of arrangementFor(category, list.length)) {
    const formats = Array.isArray(spot) ? spot : [spot];
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.format = formats[0];
    cell.style.setProperty('--w', String(WEIGHT[formats[0]]));
    weight += WEIGHT[formats[0]];
    for (const format of formats) cell.appendChild(createCard(queue.shift(), format, { eager, heading: 'h4' }));
    row.appendChild(cell);
  }
  shelf.style.setProperty('--w', String(weight));
  shelf.append(heading, row);
  return shelf;
}

// "Alle": the whole cabinet, one board after the other.
function createCabinet(list) {
  const byCategory = new Map();
  for (const game of list) {
    if (!byCategory.has(game.category)) byCategory.set(game.category, []);
    byCategory.get(game.category).push(game);
  }
  const known = new Set(BOARDS.flat());
  const boards = [...BOARDS, ...[...byCategory.keys()].filter((key) => !known.has(key)).map((key) => [key])];
  const frag = document.createDocumentFragment();
  boards.forEach((keys) => {
    const present = keys.filter((key) => byCategory.has(key));
    if (!present.length) return;
    const board = document.createElement('div');
    board.className = 'board';
    const eager = !frag.childElementCount;
    board.append(...present.map((key) => createShelf(key, byCategory.get(key), eager)));
    frag.appendChild(board);
  });
  return frag;
}

// A category, the favourites or search results: every box faces the front.
function createRow(list) {
  const frag = document.createDocumentFragment();
  list.forEach((game, index) => {
    const card = createCard(game, 'm', { eager: index < 4 });
    card.classList.add('cell');
    frag.appendChild(card);
  });
  return frag;
}

// "blocke" finds "Blöcke", "wuste" finds "Wüste".
function fold(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
}

export function getFilteredGames() {
  const terms = fold(state.query).split(/\s+/).filter(Boolean);
  return games.filter((g) => {
    if (state.category === 'favorites' && !state.favs.has(g.id)) return false;
    if (state.category !== 'all' && state.category !== 'favorites' && g.category !== state.category) {
      return false;
    }
    if (!terms.length) return true;
    const haystack = fold(
      [g.title, g.subtitle, g.id, g.tags, ...metaParts(g)].filter(Boolean).join(' '),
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

function catalogTitleText() {
  if (state.query.trim()) return 'Gefunden';
  if (state.category === 'all') return 'Was spielen wir heute?';
  if (state.category === 'favorites') return 'Favoriten';
  return getCategoryLabel(state.category);
}

let hasRenderedCatalog = false;

export function renderCatalog() {
  const list = getFilteredGames();
  const cabinet = state.category === 'all' && !state.query.trim();
  els.catalogTitle.textContent = catalogTitleText();
  els.catalogCount.textContent = cabinet
    ? `${list.length} Spiele im Schrank`
    : `${list.length} ${list.length === 1 ? 'Spiel' : 'Spiele'}`;

  const grid = els.gameGrid;
  grid.innerHTML = '';
  grid.classList.remove('is-entering');
  grid.classList.toggle('is-cabinet', cabinet);
  grid.classList.toggle('is-row', !cabinet);
  grid.dataset.count = String(list.length);

  if (list.length === 0) {
    hasRenderedCatalog = true;
    renderEmptyState();
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');

  // The boxes drop onto the board on the first paint only, never on search or category re-renders.
  const animate = !hasRenderedCatalog && !reducedMotionQuery.matches;
  hasRenderedCatalog = true;

  grid.appendChild(cabinet ? createCabinet(list) : createRow(list));
  if (animate) {
    grid.querySelectorAll('.game-card').forEach((card, index) => card.style.setProperty('--i', String(Math.min(index, 9))));
    grid.classList.add('is-entering');
  }
}
