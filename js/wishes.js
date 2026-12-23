// "Neue Spiele": ideas for coming games, and one vote per idea and device.
// The numbers come from the Worker (/api/wishes). Without it the ideas are still there, only voting is off.
import { t, field, locale } from './i18n.js';
import { el } from './net/ui.js';

const API = '/api/wishes';
const STORAGE = 'spielzone_wuensche';
const FRESH_FOR = 60_000; // no second request when somebody switches back and forth

// The ids are fixed in server/worker.js (WISH_IDS): keep both lists in step.
const IDEAS = [
  { id: 'battle-royale', title: 'Last Island', tone: ['#1c3a2e', '#9fdcb8'], genre: 'Battle Royale', text: 'Abspringen, Ausrüstung suchen, in der schrumpfenden Zone übrig bleiben.', textEn: 'Drop in, find gear and be the last one left in the shrinking zone.' },
  { id: 'kart-race', title: 'Kart Circuit', tone: ['#4a1a1c', '#ff9c8f'], genre: 'Rennspiel', text: 'Acht Karts, enge Kurven und Extras, die das Feld durchmischen.', textEn: 'Eight karts, tight corners and pick-ups that shake up the field.' },
  { id: 'tower-defense', title: 'Tower Line', tone: ['#2a2458', '#b4adff'], genre: 'Tower Defense', text: 'Türme bauen, ausbauen und Welle für Welle aufhalten.', textEn: 'Build towers, upgrade them and hold off wave after wave.' },
  { id: 'saboteur', title: 'Night Shift', tone: ['#13304a', '#9ccbff'], genre: 'Social Deduction', text: 'Eine Crew, zwei Saboteure und eine Abstimmung nach jeder Panne.', textEn: 'One crew, two saboteurs and a vote after every breakdown.' },
  { id: 'street-soccer', title: 'Street Soccer', tone: ['#3f2a16', '#ffc08a'], genre: 'Sport', text: 'Zwei gegen zwei auf dem Bolzplatz, drei Minuten, keine Pause.', textEn: 'Two on two in the cage, three minutes, no break.' },
  { id: 'mini-golf', title: 'Mini Golf', tone: ['#143a35', '#86dcc8'], genre: 'Sport', text: 'Achtzehn Bahnen mit Rampen und Tunneln, alle schlagen gleichzeitig.', textEn: 'Eighteen holes with ramps and tunnels, everyone putts at once.' },
  { id: 'pool-hall', title: 'Pool Hall', tone: ['#1a2f52', '#9dbfff'], genre: 'Billard', text: '8-Ball und 9-Ball mit Effet, zu zweit oder im Turnier.', textEn: '8-ball and 9-ball with spin, head to head or as a tournament.' },
  { id: 'poker-night', title: 'Poker Night', tone: ['#4b1424', '#ff9bb0'], genre: 'Karten', text: 'Texas Hold’em am eigenen Tisch, nur um Spielchips.', textEn: 'Texas hold’em at your own table, for play chips only.' },
  { id: 'quiz-night', title: 'Quiz Night', tone: ['#40194a', '#eda6ff'], genre: 'Quiz', text: 'Schnelle Fragen, Teams und ein Joker, der im richtigen Moment sitzt.', textEn: 'Quick questions, teams and one joker to play at the right moment.' },
  { id: 'map-guess', title: 'Pin the Place', tone: ['#163a45', '#8fd8ea'], genre: 'Geografie', text: 'Hinweise lesen, Nadel auf die Weltkarte setzen, am nächsten dran sein.', textEn: 'Read the clues, pin the world map, be the closest.' },
  { id: 'coop-escape', title: 'Two Keys', tone: ['#46261a', '#ffb291'], genre: 'Koop-Rätsel', text: 'Rätselräume zu zweit, in denen jeder nur die halbe Lösung sieht.', textEn: 'Puzzle rooms for two where each of you sees only half the answer.' },
  { id: 'artillery', title: 'Long Shot', tone: ['#30331c', '#d3d99a'], genre: 'Artillerie', text: 'Winkel, Kraft und Wind: Panzerduelle Zug um Zug.', textEn: 'Angle, power and wind: tank duels, turn by turn.' },
  { id: 'blast-maze', title: 'Blast Maze', tone: ['#4a2012', '#ffa27a'], genre: 'Arcade', text: 'Sprengsätze legen, Wege öffnen und die anderen in die Enge treiben.', textEn: 'Set charges, open paths and corner everyone else.' },
  { id: 'horde-night', title: 'Horde Night', tone: ['#2b2040', '#c9b0ff'], genre: 'Koop-Action', text: 'Zu viert die Stellung halten, bis die Sonne aufgeht.', textEn: 'Four of you hold the position until sunrise.' },
  { id: 'darts', title: 'Darts 501', tone: ['#1e3a26', '#a5dba4'], genre: 'Sport', text: 'Drei Pfeile, 501 Punkte und ein Doppel zum Schluss.', textEn: 'Three darts, 501 points and a double to finish.' },
  { id: 'sudoku', title: 'Sudoku', tone: ['#38203a', '#eab2ec'], genre: 'Rätsel', text: 'Vom leichten Einstieg bis extrem, auch als Rennen gegeneinander.', textEn: 'From easy to extreme, also as a race against each other.' },
];

const ICON_UP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
const ICON_CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>';

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// A random number made up by this browser; it says nothing about the person and is only used here.
function loadDevice() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE));
  } catch {
    // unreadable counts as none
  }
  const mine = Array.isArray(stored?.mine) ? stored.mine.filter((id) => IDEAS.some((i) => i.id === id)) : [];
  return { id: /^[0-9a-f]{36}$/.test(stored?.id) ? stored.id : '', mine: new Set(mine) };
}

let device = loadDevice();
let votes = null; // { id: count } once the server has answered
let loadedAt = 0;
let problem = false;
let loading = false;
const sending = new Set();
let order = IDEAS;
let host = null;
let note = null;
let noteTimer = 0;

/** Only written after the first vote: looking around leaves no trace. Returns false if nothing can be stored. */
function saveDevice() {
  try {
    localStorage.setItem(STORAGE, JSON.stringify({ id: device.id, mine: [...device.mine] }));
    return true;
  } catch {
    return false;
  }
}

function readVotes(body) {
  if (!body?.votes || typeof body.votes !== 'object') throw new Error('unexpected answer');
  votes = Object.fromEntries(IDEAS.map(({ id }) => [id, Math.max(0, Math.floor(Number(body.votes[id])) || 0)]));
  // Own votes always count, even if the number is a few seconds old.
  for (const id of device.mine) votes[id] = Math.max(1, votes[id]);
  loadedAt = Date.now();
}

async function request(options) {
  const response = await fetch(API, { ...options, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('refused'), { status: response.status });
  readVotes(await response.json());
}

async function load() {
  if (loading || (votes && Date.now() - loadedAt < FRESH_FOR)) return;
  loading = true;
  problem = false;
  try {
    await request();
  } catch {
    problem = !votes;
  }
  loading = false;
  if (!sending.size) sortIdeas();
  draw();
}

// Sorted when the numbers arrive, not on every click: a row must not run away from the pointer.
function sortIdeas() {
  order = votes ? [...IDEAS].sort((a, b) => votes[b.id] - votes[a.id] || IDEAS.indexOf(a) - IDEAS.indexOf(b)) : IDEAS;
}

function say(text) {
  if (!note) return;
  clearTimeout(noteTimer);
  note.textContent = text;
  note.hidden = !text;
  if (text) noteTimer = setTimeout(() => say(''), 5000);
}

async function toggle(id) {
  if (!votes || sending.has(id)) return;
  const stored = loadDevice(); // another tab may have voted meanwhile
  if (stored.id) device = stored;
  if (!device.id) device.id = randomId();
  const on = !device.mine.has(id);
  const apply = (value) => {
    if (value) device.mine.add(id);
    else device.mine.delete(id);
    saveDevice();
  };
  apply(on);
  votes[id] = Math.max(0, votes[id] + (on ? 1 : -1));
  sending.add(id);
  draw();
  try {
    await request({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ device: device.id, idea: id, on }),
    });
  } catch (error) {
    apply(!on);
    votes[id] = Math.max(0, votes[id] + (on ? -1 : 1));
    say(error.status === 429 ? t('Das waren viele Stimmen auf einmal. Versuch es gleich noch einmal.') : t('Deine Stimme kam nicht an. Versuch es noch einmal.'));
  }
  sending.delete(id);
  draw();
}

function createIdea(idea) {
  const item = el('li', 'wish');
  item.dataset.idea = idea.id;
  item.style.setProperty('--tone', idea.tone[0]);
  item.style.setProperty('--bright', idea.tone[1]);
  const rank = el('span', 'wish-rank');
  rank.setAttribute('aria-hidden', 'true');
  const text = el('div', 'wish-text');
  const head = el('div', 'wish-head');
  head.append(el('h3', 'wish-title', idea.title), el('span', 'wish-genre', t(idea.genre)));
  text.append(head, el('p', 'wish-copy', field(idea, 'text')));
  const button = el('button', 'wish-vote');
  button.type = 'button';
  button.append(el('span', 'wish-icon'), el('span', 'wish-count'), el('span', 'wish-label'));
  button.addEventListener('click', () => toggle(idea.id));
  item.append(rank, text, button);
  return item;
}

function fillIdea(item, idea, place) {
  const mine = device.mine.has(idea.id);
  const count = votes?.[idea.id];
  item.classList.toggle('is-mine', mine);
  item.querySelector('.wish-rank').textContent = String(place + 1);
  const button = item.querySelector('.wish-vote');
  button.setAttribute('aria-pressed', String(mine));
  button.disabled = !votes;
  const icon = button.querySelector('.wish-icon');
  if (icon.dataset.mine !== String(mine)) {
    icon.dataset.mine = String(mine);
    icon.innerHTML = mine ? ICON_CHECK : ICON_UP;
  }
  button.querySelector('.wish-count').textContent = votes ? count.toLocaleString(locale()) : '–';
  button.querySelector('.wish-label').textContent = mine ? t('Gestimmt') : t('Dafür');
  const spoken = votes ? t(count === 1 ? '{n} Stimme' : '{n} Stimmen', { n: count }) : t('Stimmen gerade nicht erreichbar');
  button.setAttribute('aria-label', `${t('Stimme für {title}', { title: idea.title })}, ${spoken}`);
}

/** Brings the list on screen in line with the state; rows are only moved, never rebuilt, so focus survives. */
function draw() {
  const list = host?.querySelector('.wish-list');
  if (!list) return;
  const focused = document.activeElement;
  order.forEach((idea, place) => {
    const item = list.querySelector(`[data-idea="${idea.id}"]`);
    if (list.children[place] !== item) list.insertBefore(item, list.children[place]);
    fillIdea(item, idea, place);
  });
  if (list.contains(focused) && document.activeElement !== focused) focused.focus({ preventScroll: true });
  host.querySelector('.wish-offline').hidden = !problem;
  list.setAttribute('aria-busy', String(loading));
}

/** Puts the section into `container` and fetches the numbers. */
export function renderWishes(container) {
  host = el('div', 'wishes');
  const offline = el('div', 'wish-offline');
  const retry = el('button', 'btn btn-secondary', t('Erneut versuchen'));
  retry.type = 'button';
  retry.addEventListener('click', load);
  offline.append(el('p', '', t('Die Stimmen sind gerade nicht erreichbar. Die Ideen kannst du trotzdem ansehen.')), retry);
  offline.hidden = true;
  const list = el('ol', 'wish-list');
  sortIdeas();
  list.append(...order.map(createIdea));
  note = el('p', 'wish-note');
  note.setAttribute('role', 'status');
  note.hidden = true;
  host.append(offline, list, note);
  container.replaceChildren(host);
  draw();
  load();
}

export const wishCount = IDEAS.length;
