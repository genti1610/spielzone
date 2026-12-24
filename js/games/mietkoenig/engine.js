// Regelwerk von Skyline Tycoon. Rein: kein DOM, keine Uhr, kein Zufall außerhalb des Startwerts.
// Der Zustand ist reines JSON, act() verändert seine Eingabe nie. Vertrag: docs/mietkoenig.md
import { SPACES, SIZE, GROUPS, CARDS, MARKETS, MISSIONS, TOKENS, COLORS, CURRENCY } from "./data.js";

export const HOUSES = 36; // Vorrat an Ausbaustufen
export const HOTELS = 10; // Vorrat an Wolkenkratzern
export const JAIL_FINE = 60;
export const MIN_BID = 20;
export const BID_STEP = 5;
export const MAX_OFFERS = 12; // Handelsangebote je Person und Zug, gegen Dauerfeuer
export const SHORT_ROUNDS = 15;
const LOG_MAX = 120;
const BOT_TURNS = 1000; // Spielen nur noch Bots und keiner kommt voran, entscheidet danach das Vermögen
const GO_MONEY = SPACES[0].amount;
const JAIL_POS = SPACES.findIndex((space) => space.type === "jail");
const FEE = 0.12; // Gebühr beim Ablösen und Übernehmen von Hypotheken
const STREETS = Object.keys(GROUPS).filter((key) => SPACES[GROUPS[key].spaces[0]].type === "street");
const cr = (n) => `${String(n).replace(/\B(?=(\d{3})+$)/g, ".")} ${CURRENCY}`;

const MESSAGES = {
  action: "Diese Aktion gibt es nicht.",
  player: "Du spielst in dieser Partie nicht mit.",
  out: "Du bist schon ausgeschieden.",
  over: "Die Partie ist zu Ende.",
  turn: "Du bist gerade nicht dran.",
  phase: "Das geht gerade nicht.",
  hidden: "Das kann nur der Gastgeber ausrechnen.",
  "not-jailed": "Du bist nicht in der Amtsstube.",
  "no-card": "Du hast keine Freikarte.",
  money: "Dafür reicht dein Geld nicht.",
  space: "Dieses Feld gibt es dafür nicht.",
  owner: "Das Grundstück gehört dir nicht.",
  street: "Hier lässt sich nichts bauen.",
  group: "Dir fehlen noch Grundstücke dieses Viertels.",
  "group-mortgaged": "In diesem Viertel ist noch ein Grundstück beliehen.",
  even: "Gleichmäßig bauen: Erst sind die anderen Grundstücke des Viertels dran.",
  "even-sell": "Gleichmäßig zurückbauen: Erst sind die höheren Gebäude des Viertels dran.",
  full: "Hier ist schon alles ausgebaut.",
  "no-houses": "Die Bank hat keine Ausbaustufen mehr.",
  "no-hotels": "Die Bank hat keinen Wolkenkratzer mehr.",
  "no-building": "Hier steht nichts, was du verkaufen kannst.",
  mortgaged: "Das Grundstück ist beliehen.",
  "not-mortgaged": "Das Grundstück ist nicht beliehen.",
  buildings: "Verkaufe erst alle Gebäude dieses Viertels.",
  batch: "Dieser Plan ist ungültig.",
  "batch-empty": "Du hast noch nichts geändert.",
  "batch-last": "Um den letzten Vorrat der Bank wird geboten. Baue diese Stufe einzeln.",
  bid: "Dein Gebot ist ungültig.",
  "bid-low": "Dein Gebot ist zu niedrig.",
  "bid-space": "Dort darfst du nicht bauen.",
  trade: "Dieses Angebot ist ungültig.",
  "trade-partner": "Mit dieser Person kannst du nicht handeln.",
  "trade-empty": "Das Angebot ist leer.",
  "trade-give": "Du bietest etwas an, das dir nicht gehört.",
  "trade-take": "Du verlangst etwas, das der anderen Person nicht gehört.",
  "trade-buildings": "Solange in einem Viertel Gebäude stehen, kannst du dort nichts tauschen.",
  "trade-money": "Für diesen Handel reicht das Geld nicht.",
  "trade-auction": "Das geht erst nach der Versteigerung.",
  "trade-wait": "Erst müssen die offenen Schulden geklärt werden.",
  "trade-gone": "Dieses Angebot gilt nicht mehr.",
  "trade-limit": "Du hast in diesem Zug schon genug Angebote gemacht.",
  "trade-debt": "Solange du Schulden hast, muss dir der Handel Mittel einbringen.",
  "debt-open": "Du kannst die Schulden noch bezahlen: verkaufe Gebäude oder nimm Hypotheken auf.",
  setup: "Diese Partie lässt sich so nicht starten.",
};

function fail(code) {
  const error = new Error(MESSAGES[code] || MESSAGES.phase);
  error.code = code;
  throw error;
}

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isInt = (value) => typeof value === "number" && Number.isSafeInteger(value);
const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function clone(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(clone);
  const copy = {};
  for (const key in value) copy[key] = clone(value[key]);
  return copy;
}

/* ---------- Zufall (Mulberry32, Zustand in state.rng) ---------- */

function hashSeed(seed) {
  let hash = 2166136261;
  for (const char of String(seed)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  hash ^= hash >>> 15;
  return hash >>> 0;
}

function random(s) {
  if (!isInt(s.rng)) fail("hidden");
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const rollDie = (s) => 1 + Math.floor(random(s) * 6);

function shuffle(s, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random(s) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/* ---------- Partie anlegen ---------- */

export const DEFAULT_RULES = {
  startMoney: 1600, auction: true, freeParkingPot: false, doubleOnGo: false, evenBuild: true, speed: "normal", timeLimitMin: 0,
  market: false, missions: false, projects: false,
};

function cleanRules(rules) {
  const input = isPlain(rules) ? rules : {};
  const flag = (key) => (typeof input[key] === "boolean" ? input[key] : DEFAULT_RULES[key]);
  const number = (key, min, max) =>
    Number.isFinite(input[key]) ? Math.min(max, Math.max(min, Math.round(input[key]))) : DEFAULT_RULES[key];
  return {
    startMoney: number("startMoney", 100, 20000),
    auction: flag("auction"),
    freeParkingPot: flag("freeParkingPot"),
    doubleOnGo: flag("doubleOnGo"),
    evenBuild: flag("evenBuild"),
    speed: input.speed === "kurz" ? "kurz" : "normal",
    timeLimitMin: number("timeLimitMin", 0, 600),
    market: flag("market"),
    missions: flag("missions"),
    projects: flag("projects"),
  };
}

export function createGame({ players, rules, seed, first } = {}) {
  if (!Array.isArray(players) || players.length < 2 || players.length > 6) fail("setup");
  if (typeof seed !== "number" && typeof seed !== "string") fail("setup");
  const s = {
    v: 2, turn: 1, round: 1, tick: 0, phase: "roll", order: [], current: null, dice: null, doubles: 0, canRollAgain: false,
    players: {}, props: {}, bank: { houses: HOUSES, hotels: HOTELS }, pot: 0, card: null, auction: null, trades: [],
    debt: null, rules: cleanRules(rules), winner: null, log: [],
    market: null, missions: null, stats: { visits: Array(SIZE).fill(0), earned: {}, income: {}, spent: {} },
    // Ablaufsteuerung, siehe Anhang im Vertrag
    after: "roll", debts: [], auctionQueue: [], pendingMove: 0, offers: {}, tradeMemo: [], nextId: 1, bankruptcies: 0,
    final: null, rng: hashSeed(seed), decks: { chance: [], chest: [] },
  };
  players.forEach((player, index) => {
    const id = isPlain(player) && (typeof player.id === "string" || isInt(player.id)) ? String(player.id) : "";
    if (!id || id === "bank" || id === "pot" || id in {} || has(s.players, id)) fail("setup");
    s.order.push(id);
    s.players[id] = {
      id,
      name: String(player.name || `Spieler ${index + 1}`).slice(0, 24),
      color: typeof player.color === "string" ? player.color : COLORS[index],
      token: TOKENS.some((token) => token.id === player.token) ? player.token : TOKENS[index].id,
      bot: ["leicht", "mittel", "schwer"].includes(player.bot) ? player.bot : null,
      money: s.rules.startMoney, pos: 0, jail: 0, jailCards: [], out: false, rank: null,
    };
  });
  for (const deck of ["chance", "chest"]) s.decks[deck] = shuffle(s, CARDS[deck].map((card) => card.id));
  s.current = first !== undefined && has(s.players, first) ? String(first) : s.order[Math.floor(random(s) * s.order.length)];
  const ctx = { s, events: [] };
  if (s.rules.speed === "kurz") dealProperties(ctx);
  if (s.rules.market) s.market = { id: "ruhe", group: null, until: 2, next: drawMarket(s, null) };
  if (s.rules.missions) {
    const pool = shuffle(s, Object.keys(MISSIONS));
    s.missions = { open: pool.splice(0, 3), done: {}, pool };
  }
  log(ctx, `${nameOf(s, s.current)} fängt an.`, s.current);
  return s;
}

// Kurzspiel: Alle starten mit drei zufälligen Grundstücken. Wer günstigere bekommt, erhält den Unterschied in bar.
function dealProperties(ctx) {
  const { s } = ctx;
  const pile = shuffle(s, SPACES.filter((space) => space.price).map((space) => space.i));
  const value = {};
  for (const pid of s.order) {
    const mine = pile.splice(0, 3);
    value[pid] = mine.reduce((sum, i) => sum + SPACES[i].price, 0);
    for (const i of mine) s.props[i] = { owner: pid, houses: 0, mortgaged: false };
    log(ctx, `${nameOf(s, pid)} startet mit ${mine.map((i) => SPACES[i].name).join(", ")}.`, pid);
  }
  const top = Math.max(...Object.values(value));
  for (const pid of s.order) s.players[pid].money += top - value[pid];
}

function drawMarket(s, last) {
  const ids = ["boom", "boom", "flaute", "foerderung", "pendler", "ruhe"].filter((id) => id !== last);
  const id = ids[Math.floor(random(s) * ids.length)];
  return { id, group: MARKETS[id].group ? STREETS[Math.floor(random(s) * STREETS.length)] : null };
}

/* ---------- Auskünfte ---------- */

const nameOf = (s, pid) => (has(s.players, pid) ? s.players[pid].name : pid === "pot" ? "Jackpot" : "Bank");
const alive = (s) => s.order.filter((pid) => !s.players[pid].out);
const maxHouses = (s) => (s.rules.speed === "kurz" ? 3 : 4); // im Kurzspiel genügen drei Stufen für den Wolkenkratzer
const levelOf = (s, houses) => (houses === 5 ? maxHouses(s) + 1 : houses);
const housesAt = (s, level) => (level > maxHouses(s) ? 5 : level);
export const loanFee = (i) => Math.ceil(SPACES[i].mortgage * FEE);
const tenth = loanFee;

// Personen links vom Startpunkt an, der Startpunkt selbst zuletzt.
function orderAfter(s, pid) {
  const at = s.order.indexOf(pid);
  return [...s.order.slice(at + 1), ...s.order.slice(0, at + 1)].filter((id) => !s.players[id].out);
}

export function propsOf(state, playerId) {
  const list = [];
  for (const key in state.props) if (state.props[key].owner === playerId) list.push(Number(key));
  return list;
}

export function groupOwned(state, playerId, group) {
  if (!has(GROUPS, group)) return false;
  return GROUPS[group].spaces.every((i) => state.props[i] && state.props[i].owner === playerId);
}

const groupHasBuildings = (s, i) =>
  SPACES[i].type !== "street" ? Boolean(s.props[i] && s.props[i].houses) : GROUPS[SPACES[i].group].spaces.some((n) => s.props[n] && s.props[n].houses > 0);

export function rentFor(state, spaceIndex, diceSum = 0) {
  const space = SPACES[spaceIndex];
  const prop = state.props[spaceIndex];
  if (!space || !space.price || !prop || prop.mortgaged) return 0;
  const market = state.market ? MARKETS[state.market.id] : null;
  if (space.type === "street") {
    const base = prop.houses ? space.rent[prop.houses] : space.rent[0] * (groupOwned(state, prop.owner, space.group) ? 2 : 1);
    return market && market.rent && state.market.group === space.group ? Math.round(base * market.rent) : base;
  }
  // Beliehene Bahnhöfe und Stadtwerke bringen selbst nichts, zählen aber weiter mit.
  const count = GROUPS[space.group].spaces.filter((i) => state.props[i] && state.props[i].owner === prop.owner).length;
  const rent = space.rent[count - 1] * (prop.houses ? 2 : 1);
  return space.type === "station" ? rent * ((market && market.hub) || 1) : rent * diceSum;
}

/** Preis der nächsten Ausbaustufe bei der jetzigen Marktlage. */
export function buildCost(state, i) {
  const factor = (state.market && MARKETS[state.market.id].build) || 1;
  return Math.round((SPACES[i].house * factor) / 5) * 5;
}

// Vermögen: Bargeld, Grundstücke zum Preis (beliehen zur Hälfte), Gebäude zum Baupreis.
export function netWorth(state, playerId) {
  if (!has(state.players, playerId)) return 0;
  let sum = state.players[playerId].money;
  for (const i of propsOf(state, playerId)) {
    const prop = state.props[i];
    sum += prop.mortgaged ? SPACES[i].mortgage : SPACES[i].price;
    if (prop.houses) sum += levelOf(state, prop.houses) * SPACES[i].house;
  }
  return sum;
}

// So viel Geld lässt sich ohne Handel höchstens aufbringen.
export function maxRaise(state, playerId) {
  if (!has(state.players, playerId)) return 0;
  let sum = state.players[playerId].money;
  for (const i of propsOf(state, playerId)) {
    const prop = state.props[i];
    if (!prop.mortgaged) sum += SPACES[i].mortgage;
    if (prop.houses) sum += (levelOf(state, prop.houses) * SPACES[i].house) / 2;
  }
  return sum;
}

export const unmortgageCost = (state, i) =>
  SPACES[i].mortgage + (state.props[i] && state.props[i].interestPaid ? 0 : tenth(i));

/** Auf wen das Spiel wartet. Offene Angebote halten es nie auf, dafür gibt es tradesTo(). */
export function waitingFor(state) {
  if (state.phase === "over") return [];
  if (state.phase === "auction") return [state.auction.turn];
  return [state.phase === "debt" ? state.debt.pid : state.current];
}
export const tradesTo = (state, pid) => state.trades.filter((trade) => trade.to === pid);
export const tradesFrom = (state, pid) => state.trades.filter((trade) => trade.from === pid);

export function publicView(state) {
  const view = clone(state);
  delete view.rng;
  delete view.decks;
  delete view.tradeMemo;
  if (view.missions) delete view.missions.pool;
  return view;
}

/* ---------- Bausteine ---------- */

function log(ctx, text, pid = null) {
  const { s } = ctx;
  s.logN = (s.logN || 0) + 1;
  s.log.push({ n: s.logN, turn: s.turn, text, pid });
  if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
}

const emit = (ctx, event) => ctx.events.push(event);

function money(ctx, pid, delta, reason, other) {
  if (!delta) return;
  ctx.s.players[pid].money += delta;
  emit(ctx, { t: "money", pid, delta, reason, other });
}

function pay(ctx, pid, amount, to, reason) {
  money(ctx, pid, -amount, reason, to);
  if (to === "pot") ctx.s.pot += amount;
  else if (to !== "bank") money(ctx, to, amount, reason, pid);
}

// Forderung anmelden. Beglichen wird sie in proceed(), notfalls über die Schuldenphase.
function owe(ctx, pid, amount, to, reason, space = null) {
  if (amount > 0) ctx.s.debts.push({ pid, amount, to, reason, space });
}

function settleDebt(ctx, debt) {
  pay(ctx, debt.pid, debt.amount, debt.to, debt.reason);
  if (debt.space !== null && has(ctx.s.players, debt.to)) countRent(ctx.s, debt, debt.amount);
}
function countRent(s, debt, amount) {
  const add = (book, key) => { book[key] = (book[key] || 0) + amount; };
  add(s.stats.earned, debt.space);
  add(s.stats.income, debt.to);
  add(s.stats.spent, debt.pid);
}

const fineTo = (s) => (s.rules.freeParkingPot ? "pot" : "bank");

function returnCard(s, deck, id) {
  if (s.decks) s.decks[deck].push(id);
}

const jailCardId = (deck) => CARDS[deck].find((card) => card.jailFree).id;

function setOwner(ctx, i, to) {
  const { s } = ctx;
  const from = s.props[i] ? s.props[i].owner : null;
  if (to === null) delete s.props[i];
  else if (s.props[i]) s.props[i].owner = to;
  else s.props[i] = { owner: to, houses: 0, mortgaged: false };
  emit(ctx, { t: "owner", space: i, from, to });
}

function closeTrade(ctx, trade, status) {
  ctx.s.trades = ctx.s.trades.filter((other) => other.id !== trade.id);
  emit(ctx, { t: "trade", from: trade.from, to: trade.to, status, id: trade.id });
}

// Angebote verfallen, sobald etwas daraus den Besitzer gewechselt hat oder bebaut wurde.
function pruneTrades(ctx) {
  for (const trade of ctx.s.trades) {
    const code = tradeProblem(ctx.s, trade.from, trade.to, trade.give, trade.take);
    if (code && code !== "trade-money") closeTrade(ctx, trade, "void");
  }
}

function clearInterest(s) {
  for (const key in s.props) delete s.props[key].interestPaid;
}

/* ---------- Ablauf ---------- */

// Unterbrechungen (Schulden, Versteigerungen) merken sich, wohin es danach geht.
function interrupt(s) {
  if (["roll", "buy", "card", "end"].includes(s.phase)) s.after = s.phase;
}

function proceed(ctx) {
  const { s } = ctx;
  if (s.phase === "over") return;
  if (s.debt) {
    s.phase = "debt";
    return;
  }
  while (s.debts.length) {
    const debt = s.debts.shift();
    if (s.players[debt.pid].out) continue;
    if (has(s.players, debt.to) && s.players[debt.to].out) debt.to = "bank";
    if (s.players[debt.pid].money >= debt.amount) {
      settleDebt(ctx, debt);
      continue;
    }
    s.debt = debt;
    s.phase = "debt";
    log(ctx, `${nameOf(s, debt.pid)} schuldet ${cr(debt.amount)} und muss Geld auftreiben.`, debt.pid);
    return;
  }
  if (s.auction) {
    s.phase = "auction";
    return;
  }
  while (s.auctionQueue.length) {
    const i = s.auctionQueue.shift();
    if (startSpaceAuction(ctx, i, s.current)) return;
  }
  if (s.pendingMove) {
    const steps = s.pendingMove;
    s.pendingMove = 0;
    walk(ctx, steps);
    proceed(ctx);
    return;
  }
  if (s.after === "next") nextTurn(ctx);
  else s.phase = s.after;
}

const settled = (s) => (s.canRollAgain ? "roll" : "end");

function nextTurn(ctx) {
  const { s } = ctx;
  if (s.turn >= BOT_TURNS && alive(s).every((pid) => s.players[pid].bot)) {
    finish(ctx, "stillstand");
    return;
  }
  const last = s.order.indexOf(s.current);
  s.turn += 1;
  [s.current] = orderAfter(s, s.current);
  const newRound = s.order.indexOf(s.current) <= last;
  if (newRound) s.round += 1;
  if (newRound && s.rules.speed === "kurz" && s.round > SHORT_ROUNDS) {
    finish(ctx, "runden");
    return;
  }
  for (const trade of s.trades) if (s.turn - trade.turn > alive(s).length * 2) closeTrade(ctx, trade, "expired");
  s.dice = null;
  s.doubles = 0;
  s.canRollAgain = false;
  s.offers = {};
  clearInterest(s);
  s.phase = "roll";
  s.after = "roll";
  emit(ctx, { t: "turn", pid: s.current });
  if (newRound && s.market && s.round > s.market.until) {
    const now = s.market.next;
    s.market = { ...now, until: s.round + 1, next: drawMarket(s, now.id) };
    emit(ctx, { t: "market", id: now.id, group: now.group });
    log(ctx, `Marktlage: ${MARKETS[now.id].name}${now.group ? ` (${GROUPS[now.group].name})` : ""}. ${MARKETS[now.id].text}.`);
  }
}

/* ---------- Aufträge ---------- */

const DONE = {
  knoten: (s, pid) => propsOf(s, pid).filter((i) => SPACES[i].type === "station").length >= 2,
  streuung: (s, pid) => new Set(propsOf(s, pid).filter((i) => SPACES[i].type === "street").map((i) => SPACES[i].group)).size >= 5,
  komplett: (s, pid) => STREETS.some((group) => groupOwned(s, pid, group)),
  bauherr: (s, pid) => propsOf(s, pid).reduce((sum, i) => sum + (SPACES[i].type === "street" ? levelOf(s, s.props[i].houses) : 0), 0) >= 6,
  skyline: (s, pid) => propsOf(s, pid).some((i) => s.props[i].houses === 5),
  netz: (s, pid) => groupOwned(s, pid, "werk"),
  portfolio: (s, pid) => propsOf(s, pid).length >= 8,
  solide: (s, pid) => s.players[pid].money >= 800 && propsOf(s, pid).length >= 5 && propsOf(s, pid).every((i) => !s.props[i].mortgaged),
  ertrag: (s, pid) => (s.stats.income[pid] || 0) >= 800,
};

function checkMissions(ctx) {
  const { s } = ctx;
  if (!s.missions || !s.missions.pool || s.phase === "over") return;
  for (const id of [...s.missions.open]) {
    const winner = [s.current, ...orderAfter(s, s.current)].find((pid) => !s.players[pid].out && DONE[id](s, pid));
    if (!winner) continue;
    const { reward, name } = MISSIONS[id];
    s.missions.done[id] = winner;
    // Nachrücken darf nur ein Auftrag, den noch niemand erfüllt hat.
    const at = s.missions.pool.findIndex((next) => alive(s).every((pid) => !DONE[next](s, pid)));
    const [next] = at < 0 ? [] : s.missions.pool.splice(at, 1);
    s.missions.open = s.missions.open.flatMap((open) => (open !== id ? [open] : next ? [next] : []));
    emit(ctx, { t: "mission", pid: winner, id, reward });
    money(ctx, winner, reward, "mission", "bank");
    log(ctx, `${nameOf(s, winner)} erfüllt einen Auftrag (${name}) und bekommt ${cr(reward)}.`, winner);
  }
}

function finish(ctx, reason) {
  const { s } = ctx;
  for (const trade of s.trades) closeTrade(ctx, trade, "void");
  const worth = {};
  for (const pid of s.order) worth[pid] = s.players[pid].out ? 0 : netWorth(s, pid);
  // Offene Schulden zählen mit, sonst würde sich bei Zeitablauf das Nichtzahlen lohnen.
  for (const debt of [s.debt, ...s.debts]) {
    if (!debt || s.players[debt.pid].out) continue;
    const amount = Math.min(debt.amount, worth[debt.pid]);
    worth[debt.pid] -= amount;
    if (has(worth, debt.to) && !s.players[debt.to].out) worth[debt.to] += amount;
  }
  const ranking = alive(s).sort((a, b) => worth[b] - worth[a] || s.players[b].money - s.players[a].money || s.order.indexOf(a) - s.order.indexOf(b));
  ranking.forEach((pid, index) => { s.players[pid].rank = index + 1; });
  if (s.card) {
    returnCard(s, s.card.deck, s.card.id);
    s.card = null;
  }
  Object.assign(s, { phase: "over", winner: ranking[0], final: worth, debt: null, debts: [], auction: null, auctionQueue: [], pendingMove: 0, canRollAgain: false });
  log(ctx, `${nameOf(s, s.winner)} gewinnt die Partie.`, s.winner);
  emit(ctx, { t: "over", winner: s.winner, reason });
}

/* ---------- Ziehen und Landen ---------- */

function walk(ctx, steps, landing = {}) {
  const { s } = ctx;
  const player = s.players[s.current];
  const from = player.pos;
  const dir = steps < 0 ? -1 : 1;
  const path = [];
  for (let n = 1; n <= Math.abs(steps); n += 1) path.push((from + dir * n + SIZE) % SIZE);
  player.pos = path[path.length - 1];
  s.stats.visits[player.pos] += 1;
  emit(ctx, { t: "move", pid: player.id, from, to: player.pos, path, dir });
  if (dir > 0 && path.includes(0)) {
    const amount = player.pos === 0 && s.rules.doubleOnGo ? GO_MONEY * 2 : GO_MONEY;
    money(ctx, player.id, amount, "los", "bank");
    log(ctx, `${player.name} bekommt ${cr(amount)} Kapital am Stadttor.`, player.id);
  }
  s.after = settled(s);
  land(ctx, landing);
}

function land(ctx, { rentFactor = 1 }) {
  const { s } = ctx;
  const player = s.players[s.current];
  const space = SPACES[player.pos];
  if (space.price) {
    const prop = s.props[space.i];
    if (!prop) {
      s.after = "buy";
      return;
    }
    if (prop.owner === player.id || prop.mortgaged) return;
    const amount = rentFor(s, space.i, s.dice ? s.dice[0] + s.dice[1] : 0) * rentFactor;
    emit(ctx, { t: "rent", from: player.id, to: prop.owner, space: space.i, amount });
    log(ctx, `${player.name} zahlt ${cr(amount)} Miete an ${nameOf(s, prop.owner)} (${space.name}).`, player.id);
    owe(ctx, player.id, amount, prop.owner, "rent", space.i);
  } else if (space.type === "tax") {
    const amount = taxFor(s, player.id, space.i);
    emit(ctx, { t: "tax", pid: player.id, amount, space: space.i });
    log(ctx, amount ? `${player.name} zahlt ${cr(amount)} ${space.name}.` : `${player.name} zahlt keine ${space.name}.`, player.id);
    owe(ctx, player.id, amount, fineTo(s), "tax");
  } else if (space.type === "chance" || space.type === "chest") {
    if (!s.decks) fail("hidden");
    const id = s.decks[space.type].shift();
    const card = CARDS[space.type].find((entry) => entry.id === id);
    s.card = { deck: space.type, id, text: card.text, pid: player.id };
    emit(ctx, { t: "card", pid: player.id, deck: space.type, id, text: card.text });
    s.after = "card";
  } else if (space.type === "gotojail") {
    toJail(ctx);
  } else if (space.type === "parking" && s.rules.freeParkingPot && s.pot > 0) {
    const amount = s.pot;
    s.pot = 0;
    money(ctx, player.id, amount, "pot", "pot");
    log(ctx, `${player.name} gewinnt im Dachgarten den Jackpot: ${cr(amount)}.`, player.id);
  }
}

export const taxFor = (state, pid, i) => SPACES[i].amount || SPACES[i].each * propsOf(state, pid).length;

function toJail(ctx) {
  const { s } = ctx;
  const player = s.players[s.current];
  const from = player.pos;
  player.pos = JAIL_POS;
  s.stats.visits[JAIL_POS] += 1;
  player.jail = 1;
  s.doubles = 0;
  s.canRollAgain = false;
  s.after = "end";
  emit(ctx, { t: "jump", pid: player.id, from, to: JAIL_POS });
  emit(ctx, { t: "jail", pid: player.id, in: true });
  log(ctx, `${player.name} muss in die Amtsstube.`, player.id);
}

function leaveJail(ctx) {
  const player = ctx.s.players[ctx.s.current];
  player.jail = 0;
  emit(ctx, { t: "jail", pid: player.id, in: false });
}

function roll(ctx) {
  const { s } = ctx;
  const player = s.players[s.current];
  clearInterest(s);
  const dice = [rollDie(s), rollDie(s)];
  const sum = dice[0] + dice[1];
  const doubles = dice[0] === dice[1];
  s.dice = dice;
  s.canRollAgain = false;
  emit(ctx, { t: "dice", pid: player.id, dice, doubles });
  if (player.jail) {
    if (doubles) {
      log(ctx, `${player.name} würfelt einen Pasch und ist frei.`, player.id);
      leaveJail(ctx);
      walk(ctx, sum);
    } else if (player.jail < 3) {
      log(ctx, `${player.name} würfelt keinen Pasch und bleibt in der Amtsstube.`, player.id);
      player.jail += 1;
      s.after = "end";
    } else {
      log(ctx, `${player.name} hat dreimal keinen Pasch und zahlt ${cr(JAIL_FINE)}.`, player.id);
      owe(ctx, player.id, JAIL_FINE, fineTo(s), "jail");
      leaveJail(ctx);
      s.pendingMove = sum;
    }
  } else if (doubles && s.doubles === 2) {
    log(ctx, `${player.name} würfelt den dritten Pasch.`, player.id);
    toJail(ctx);
  } else {
    s.doubles = doubles ? s.doubles + 1 : 0;
    s.canRollAgain = doubles;
    walk(ctx, sum);
  }
  proceed(ctx);
}

function ackCard(ctx) {
  const { s } = ctx;
  const player = s.players[s.current];
  const { deck, id } = s.card;
  const card = CARDS[deck].find((entry) => entry.id === id);
  s.card = null;
  if (card.jailFree) player.jailCards.push(deck);
  else returnCard(s, deck, id);
  s.after = settled(s);
  log(ctx, `${player.name} zieht „${card.text}“`, player.id);
  const distance = (test) => {
    let steps = 1;
    while (!test(SPACES[(player.pos + steps) % SIZE])) steps += 1;
    return steps;
  };
  if (has(card, "goto")) walk(ctx, distance((space) => space.i === card.goto));
  else if (card.nearest === "station") walk(ctx, distance((space) => space.type === "station"), { rentFactor: 2 });
  else if (card.nearest === "utility") walk(ctx, distance((space) => space.type === "utility"), { rentFactor: 2 });
  else if (card.back) walk(ctx, -card.back);
  else if (card.steps) walk(ctx, card.steps);
  else if (card.jail) toJail(ctx);
  else if (card.money > 0) money(ctx, player.id, card.money, "card", "bank");
  else if (card.money < 0) owe(ctx, player.id, -card.money, fineTo(s), "card");
  else if (card.perProp) {
    const amount = card.perProp * propsOf(s, player.id).length;
    if (amount > 0) money(ctx, player.id, amount, "card", "bank");
    else owe(ctx, player.id, -amount, fineTo(s), "card");
  } else if (card.each) {
    for (const other of orderAfter(s, player.id)) {
      if (other === player.id) continue;
      if (card.each > 0) owe(ctx, other, card.each, player.id, "card");
      else owe(ctx, player.id, -card.each, other, "card");
    }
  } else if (card.repairs) {
    let amount = 0;
    for (const i of propsOf(s, player.id)) {
      if (SPACES[i].type !== "street") continue;
      const { houses } = s.props[i];
      amount += houses === 5 ? card.repairs[1] : houses * card.repairs[0];
    }
    owe(ctx, player.id, amount, fineTo(s), "card");
  }
  proceed(ctx);
}

/* ---------- Bauen, Verkaufen, Hypotheken ---------- */

function ownSpace(s, pid, i) {
  if (!isInt(i) || i < 0 || i >= SIZE || !SPACES[i].price) return "space";
  return s.props[i] && s.props[i].owner === pid ? null : "owner";
}

// Prüft alles außer dem Geld. kind: was die Bank dafür hergeben muss.
function buildPlan(s, pid, i) {
  const wrong = ownSpace(s, pid, i);
  if (wrong) return { code: wrong };
  const space = SPACES[i];
  if (space.type !== "street") {
    if (!s.rules.projects) return { code: "street" };
    if (s.props[i].mortgaged) return { code: "mortgaged" };
    return s.props[i].houses ? { code: "full" } : { code: null, kind: "project", cost: buildCost(s, i), houses: 1 };
  }
  if (!groupOwned(s, pid, space.group)) return { code: "group" };
  const group = GROUPS[space.group].spaces;
  if (group.some((n) => s.props[n].mortgaged)) return { code: "group-mortgaged" };
  const level = levelOf(s, s.props[i].houses);
  if (level > maxHouses(s)) return { code: "full" };
  if (s.rules.evenBuild && group.some((n) => levelOf(s, s.props[n].houses) < level)) return { code: "even" };
  const kind = level === maxHouses(s) ? "hotel" : "house";
  if (kind === "hotel" ? s.bank.hotels < 1 : s.bank.houses < 1) return { code: kind === "hotel" ? "no-hotels" : "no-houses" };
  return { code: null, kind, cost: buildCost(s, i), houses: housesAt(s, level + 1) };
}

const buildSpots = (s, pid, kind) =>
  propsOf(s, pid).filter((i) => {
    const plan = buildPlan(s, pid, i);
    return !plan.code && plan.kind === kind;
  });

function bestSpot(s, spots) {
  const gain = (i) => SPACES[i].rent[housesAt(s, levelOf(s, s.props[i].houses) + 1)] - rentFor(s, i, 7);
  return spots.reduce((best, i) => (gain(i) > gain(best) ? i : best));
}

// Vorschlag für den Bauplatz: der schon gewählte, sonst der einträglichste.
const bidSpot = (s, pid, spots) => (has(s.auction.place, pid) ? s.auction.place[pid] : bestSpot(s, spots));

function putBuilding(ctx, pid, i, price, reason) {
  const { s } = ctx;
  const prop = s.props[i];
  const plan = buildPlan(s, pid, i);
  if (plan.kind === "hotel") {
    s.bank.hotels -= 1;
    s.bank.houses += maxHouses(s);
  } else if (plan.kind === "house") s.bank.houses -= 1;
  prop.houses = plan.houses;
  money(ctx, pid, -price, reason, "bank");
  emit(ctx, { t: "build", space: i, houses: prop.houses, pid });
  const what = plan.kind === "hotel" ? "errichtet einen Wolkenkratzer" : plan.kind === "project" ? "erweitert" : `baut Stufe ${plan.houses}`;
  log(ctx, `${nameOf(s, pid)} ${what}${plan.kind === "project" ? "" : ":"} ${SPACES[i].name}.`, pid);
}

// Wer außer pid könnte dieselbe Stufe sofort bauen?
const buildRivals = (s, pid, plan) =>
  orderAfter(s, pid).filter((id) => id !== pid && s.players[id].money >= plan.cost && buildSpots(s, id, plan.kind).length);

function build(ctx, pid, i) {
  const { s } = ctx;
  const plan = buildPlan(s, pid, i);
  if (plan.code) fail(plan.code);
  if (s.players[pid].money < plan.cost) fail("money");
  // Um den letzten Vorrat der Bank wird geboten, wenn noch jemand sofort bauen könnte.
  if (plan.kind !== "project" && (plan.kind === "hotel" ? s.bank.hotels : s.bank.houses) === 1) {
    const rivals = buildRivals(s, pid, plan);
    if (rivals.length) {
      interrupt(s);
      s.auction = {
        kind: plan.kind, space: i, high: 0, highBy: null, min: MIN_BID, active: [...rivals, pid], turn: pid, by: pid, place: { [pid]: i },
      };
      emit(ctx, { t: "auctionStart", kind: plan.kind, space: i, by: pid, min: MIN_BID });
      log(ctx, `${plan.kind === "hotel" ? "Der letzte Wolkenkratzer" : "Die letzte Ausbaustufe"} der Bank wird versteigert.`, pid);
      auctionStep(ctx);
      proceed(ctx);
      return;
    }
  }
  putBuilding(ctx, pid, i, plan.cost, "build");
}

// Liefert die neuen Stufen { Feld: Häuser } für einen Verkauf. Reichen die Häuser der Bank nicht für den Rückbau
// eines Hotels, wird die Gruppe so weit wie nötig (und gleichmäßig) abgebaut.
function sellPlan(s, pid, i) {
  const wrong = ownSpace(s, pid, i);
  if (wrong) return { code: wrong };
  const { houses } = s.props[i];
  if (!houses) return { code: "no-building" };
  const space = SPACES[i];
  if (space.type !== "street") return { code: null, changes: { [i]: 0 }, refund: space.house / 2 };
  const level = levelOf(s, houses);
  const group = s.rules.evenBuild ? GROUPS[space.group].spaces : [i];
  const levels = group.map((n) => levelOf(s, s.props[n].houses));
  if (levels.some((n) => n > level)) return { code: "even-sell" };
  const onBoard = (list) => list.reduce((sum, n) => sum + (n > maxHouses(s) ? 0 : n), 0);
  const stock = s.bank.houses + onBoard(levels);
  const total = levels.reduce((sum, n) => sum + n, 0);
  // Reihenfolge, in der Straßen zuerst niedriger werden: das gewählte Feld, dann die übrigen.
  const rank = group.map((n) => (n === i ? -1 : n));
  for (let sum = total - 1; sum >= 0; sum -= 1) {
    const low = Math.floor(sum / group.length);
    let high = sum - low * group.length;
    const next = levels.map(() => low);
    // Aufrunden: niemals über den jetzigen Stand, das gewählte Feld zuletzt.
    const candidates = group.map((_, index) => index).sort((a, b) => rank[b] - rank[a]);
    for (const index of candidates) {
      if (high > 0 && levels[index] > low) {
        next[index] += 1;
        high -= 1;
      }
    }
    if (high > 0 || onBoard(next) > stock) continue;
    const changes = {};
    group.forEach((n, index) => {
      if (next[index] !== levels[index]) changes[n] = housesAt(s, next[index]);
    });
    return { code: null, changes, refund: ((total - sum) * space.house) / 2 };
  }
  return { code: "no-building" };
}

function sell(ctx, pid, i) {
  const { s } = ctx;
  const plan = sellPlan(s, pid, i);
  if (plan.code) fail(plan.code);
  for (const key in plan.changes) {
    const prop = s.props[key];
    if (SPACES[key].type !== "street") prop.houses = 0;
    else if (prop.houses === 5) s.bank.hotels += 1;
    else s.bank.houses += prop.houses;
    prop.houses = plan.changes[key];
    s.bank.houses -= prop.houses; // Hotels verkauft man immer, danach stehen höchstens Häuser
    emit(ctx, { t: "sell", space: Number(key), houses: prop.houses, pid });
  }
  money(ctx, pid, plan.refund, "sell", "bank");
  log(ctx, `${nameOf(s, pid)} baut ${SPACES[i].name} zurück und bekommt ${cr(plan.refund)}.`, pid);
}

function mortgageCode(s, pid, i) {
  const wrong = ownSpace(s, pid, i);
  if (wrong) return wrong;
  if (s.props[i].mortgaged) return "mortgaged";
  return groupHasBuildings(s, i) ? "buildings" : null;
}

function mortgage(ctx, pid, i) {
  const { s } = ctx;
  const code = mortgageCode(s, pid, i);
  if (code) fail(code);
  s.props[i].mortgaged = true;
  emit(ctx, { t: "mortgage", space: i, on: true, pid });
  money(ctx, pid, SPACES[i].mortgage, "mortgage", "bank");
  log(ctx, `${nameOf(s, pid)} beleiht ${SPACES[i].name}.`, pid);
}

function unmortgage(ctx, pid, i) {
  const { s } = ctx;
  const wrong = ownSpace(s, pid, i);
  if (wrong) fail(wrong);
  if (!s.props[i].mortgaged) fail("not-mortgaged");
  const cost = unmortgageCost(s, i);
  if (s.players[pid].money < cost) fail("money");
  s.props[i].mortgaged = false;
  delete s.props[i].interestPaid;
  emit(ctx, { t: "mortgage", space: i, on: false, pid });
  money(ctx, pid, -cost, "unmortgage", "bank");
  log(ctx, `${nameOf(s, pid)} löst die Hypothek auf ${SPACES[i].name} ab.`, pid);
}

// Bauplan: mehrere Änderungen auf einmal. levels = gewünschte Stufe je Feld, loans = beliehen ja/nein je Feld.
// Reihenfolge: verkaufen, beleihen, ablösen, bauen. Klappt ein Schritt nicht, gilt der ganze Plan nicht.
function manage(ctx, pid, action) {
  const { s } = ctx;
  const read = (map, ok) => {
    if (map === undefined || map === null) return new Map();
    if (!isPlain(map) || Object.keys(map).length > SIZE) fail("batch");
    return new Map(Object.keys(map).map((key) => {
      if (!/^\d{1,2}$/.test(key) || !ok(map[key])) fail("batch");
      const wrong = ownSpace(s, pid, Number(key));
      if (wrong) fail(wrong);
      return [Number(key), map[key]];
    }));
  };
  const levels = read(action.levels, (n) => isInt(n) && n >= 0 && n <= 5 && (n === 5 || n <= maxHouses(s)));
  const loans = read(action.loans, (on) => typeof on === "boolean");
  const now = (i) => levelOf(s, s.props[i].houses);
  const goal = (i) => levelOf(s, levels.get(i));
  const may = (type) => { const code = manageCode(s, pid, type); if (code) fail(code); };
  let changed = false;
  const pick = (test, order) => [...levels.keys()].filter(test).sort((a, b) => order * (now(a) - now(b)))[0];
  const selling = [...levels.keys()].filter((i) => now(i) > goal(i));
  for (let i; (i = pick((n) => now(n) > goal(n), -1)) !== undefined; changed = true) { may("sell"); sell(ctx, pid, i); }
  if (selling.some((i) => now(i) < goal(i))) fail("no-houses");
  for (const [i, on] of loans) if (on && !s.props[i].mortgaged) { may("mortgage"); mortgage(ctx, pid, i); changed = true; }
  for (const [i, on] of loans) if (!on && s.props[i].mortgaged) { may("unmortgage"); unmortgage(ctx, pid, i); changed = true; }
  for (let i; (i = pick((n) => now(n) < goal(n), 1)) !== undefined; changed = true) {
    may("build");
    const plan = buildPlan(s, pid, i);
    if (plan.code) fail(plan.code);
    if (plan.kind !== "project" && (plan.kind === "hotel" ? s.bank.hotels : s.bank.houses) === 1 && buildRivals(s, pid, plan).length) fail("batch-last");
    build(ctx, pid, i);
  }
  if (!changed) fail("batch-empty");
}

/* ---------- Versteigerung ---------- */

function startSpaceAuction(ctx, i, starter) {
  const { s } = ctx;
  if (!s.rules.auction || s.props[i]) return false;
  s.auction = { kind: "space", space: i, high: 0, highBy: null, min: MIN_BID, active: orderAfter(s, starter), turn: starter };
  emit(ctx, { t: "auctionStart", kind: "space", space: i, by: starter, min: MIN_BID });
  log(ctx, `${SPACES[i].name} wird versteigert.`);
  s.phase = "auction";
  auctionStep(ctx);
  return s.auction !== null;
}

const bidLimit = (s, pid) => (s.auction.kind === "space" ? maxRaise(s, pid) : s.players[pid].money);

// Gibt das Wort an die nächste Person weiter, die noch mitbieten kann, oder schlägt zu.
function auctionStep(ctx) {
  const { s } = ctx;
  const { auction } = s;
  for (;;) {
    const { active, highBy } = auction;
    if (!active.length || (active.length === 1 && active[0] === highBy)) {
      endAuction(ctx);
      return;
    }
    const next = orderAfter(s, auction.turn).find((pid) => active.includes(pid) && pid !== highBy);
    if (bidLimit(s, next) >= auction.min) {
      auction.turn = next;
      s.phase = "auction";
      return;
    }
    active.splice(active.indexOf(next), 1);
    emit(ctx, { t: "pass", pid: next, auto: true });
  }
}

function endAuction(ctx) {
  const { s } = ctx;
  const { kind, space, high, highBy, place } = s.auction;
  s.auction = null;
  if (kind === "space") {
    if (highBy) {
      money(ctx, highBy, -high, "auction", "bank");
      setOwner(ctx, space, highBy);
      log(ctx, `${nameOf(s, highBy)} ersteigert ${SPACES[space].name} für ${cr(high)}.`, highBy);
    } else log(ctx, `Niemand bietet auf ${SPACES[space].name}.`);
    emit(ctx, { t: "auctionEnd", winner: highBy, space, amount: high, kind });
    return;
  }
  const spot = highBy ? place[highBy] : space;
  emit(ctx, { t: "auctionEnd", winner: highBy, space: spot, amount: high, kind });
  if (highBy) putBuilding(ctx, highBy, spot, high, "auction");
}

function bid(ctx, pid, action) {
  const { s } = ctx;
  const { auction } = s;
  if (!isInt(action.amount)) fail("bid");
  if (action.amount < auction.min) fail("bid-low");
  if (action.amount > s.players[pid].money) fail("money");
  if (auction.kind !== "space") {
    const spots = buildSpots(s, pid, auction.kind);
    if (action.space !== undefined && !spots.includes(action.space)) fail("bid-space");
    auction.place[pid] = action.space !== undefined ? action.space : bidSpot(s, pid, spots);
  }
  auction.high = action.amount;
  auction.highBy = pid;
  auction.min = action.amount + BID_STEP;
  emit(ctx, { t: "bid", pid, amount: action.amount });
  log(ctx, `${nameOf(s, pid)} bietet ${cr(action.amount)}.`, pid);
  auctionStep(ctx);
  proceed(ctx);
}

function pass(ctx, pid) {
  const { active } = ctx.s.auction;
  active.splice(active.indexOf(pid), 1);
  emit(ctx, { t: "pass", pid, auto: false });
  auctionStep(ctx);
  proceed(ctx);
}

// Jemand verlässt die Partie, während geboten wird.
function leaveAuction(ctx, pid) {
  const { s } = ctx;
  const { auction } = s;
  if (!auction) return;
  auction.active = auction.active.filter((id) => id !== pid);
  if (auction.highBy === pid) {
    // Das Höchstgebot platzt, also beginnt das Bieten von vorn.
    Object.assign(auction, { high: 0, highBy: null, min: MIN_BID });
    auction.active = orderAfter(s, pid).filter((id) => auction.kind === "space" || buildSpots(s, id, auction.kind).length);
    auctionStep(ctx);
  } else if (auction.turn === pid || auction.active.length < 2) auctionStep(ctx);
}

/* ---------- Handel ---------- */

function cleanSide(side) {
  if (side === undefined || side === null) return { money: 0, props: [], jailCards: 0 };
  if (!isPlain(side)) fail("trade");
  const { money: cash = 0, props = [], jailCards = 0 } = side;
  if (!isInt(cash) || cash < 0 || !isInt(jailCards) || jailCards < 0 || jailCards > 2) fail("trade");
  if (!Array.isArray(props) || props.length > 28) fail("trade");
  const list = Array.from(props);
  if (!list.every((i) => isInt(i) && i >= 0 && i < SIZE && SPACES[i].price) || new Set(list).size !== list.length) fail("trade");
  return { money: cash + 0, props: list.sort((a, b) => a - b), jailCards: jailCards + 0 };
}

const feesFor = (s, props) => props.reduce((sum, i) => sum + (s.props[i] && s.props[i].mortgaged ? tenth(i) : 0), 0);

function tradeProblem(s, from, to, give, take) {
  if (typeof to !== "string" || !has(s.players, to) || to === from || s.players[to].out) return "trade-partner";
  const size = (side) => side.money + side.props.length + side.jailCards;
  if (!size(give) && !size(take)) return "trade-empty";
  const holds = (pid, side) =>
    side.props.every((i) => s.props[i] && s.props[i].owner === pid) && side.jailCards <= s.players[pid].jailCards.length;
  if (!holds(from, give)) return "trade-give";
  if (!holds(to, take)) return "trade-take";
  if ([...give.props, ...take.props].some((i) => groupHasBuildings(s, i))) return "trade-buildings";
  const cash = (pid) => s.players[pid].money;
  if (cash(from) < give.money || cash(to) < take.money) return "trade-money";
  const feeFrom = feesFor(s, take.props);
  const feeTo = feesFor(s, give.props);
  if (cash(from) - give.money + take.money < feeFrom || cash(to) - take.money + give.money < feeTo) return "trade-money";
  return null;
}

// Was über das Angebot hinaus gegen den Abschluss in genau diesem Moment spricht.
function acceptProblem(s, { from, to, give, take }) {
  const code = tradeProblem(s, from, to, give, take);
  if (code) return code;
  if (s.phase === "auction") return "trade-auction";
  if (s.phase === "debt") {
    const feeFrom = feesFor(s, take.props);
    const feeTo = feesFor(s, give.props);
    const debtor = s.debt.pid;
    if (from !== debtor && to !== debtor) return "trade-wait";
    const value = (side) => side.money + side.props.reduce((sum, i) => sum + (s.props[i].mortgaged ? 0 : SPACES[i].mortgage), 0);
    const [gets, loses, fee] = from === debtor ? [take, give, feeFrom] : [give, take, feeTo];
    if (value(gets) - fee < value(loses)) return "trade-debt";
  }
  return null;
}

// Vorschau für die Oberfläche: { ok, code, message, fees: { [pid]: Zinsen auf übernommene Hypotheken } }
export function checkTrade(state, from, offer) {
  try {
    const give = cleanSide(offer.give);
    const take = cleanSide(offer.take);
    let code = tradeProblem(state, from, offer.to, give, take);
    // In der Schuldenphase sofort sagen, wenn das Angebot die Schulden nur vergrößern würde.
    if (!code && state.phase === "debt" && acceptProblem(state, { from, to: offer.to, give, take }) === "trade-debt") code = "trade-debt";
    const fees = { [from]: feesFor(state, take.props) };
    if (has(state.players, offer.to)) fees[offer.to] = feesFor(state, give.props);
    return { ok: !code, code, message: code ? MESSAGES[code] : "", fees };
  } catch (error) {
    return { ok: false, code: error.code || "trade", message: error.code ? error.message : MESSAGES.trade, fees: {} };
  }
}

export const tradeKey = (from, to, give, take) =>
  [from, to, give.money, give.props.join("."), give.jailCards, take.money, take.props.join("."), take.jailCards].join("|");

function rememberTrade(s, { from, to, give, take }) {
  if (!s.tradeMemo) return;
  s.tradeMemo.push({ k: tradeKey(from, to, give, take), turn: s.turn });
  if (s.tradeMemo.length > 80) s.tradeMemo.shift();
}

function offerTrade(ctx, pid, action) {
  const { s } = ctx;
  const give = cleanSide(action.give);
  const take = cleanSide(action.take);
  const { code } = checkTrade(s, pid, { to: action.to, give, take });
  if (code) fail(code);
  if ((s.offers[pid] || 0) >= MAX_OFFERS) fail("trade-limit");
  s.offers[pid] = (s.offers[pid] || 0) + 1;
  // Zwischen zwei Personen liegt immer nur ein Angebot auf dem Tisch. Das neue ersetzt das alte.
  const old = s.trades.find((trade) => [trade.from, trade.to].includes(pid) && [trade.from, trade.to].includes(action.to));
  if (old) {
    if (old.to === pid) rememberTrade(s, old);
    closeTrade(ctx, old, old.to === pid ? "counter" : "replaced");
  }
  const trade = { id: s.nextId, from: pid, to: action.to, give, take, turn: s.turn, counter: Boolean(old && old.to === pid) };
  s.nextId += 1;
  s.trades.push(trade);
  emit(ctx, { t: "trade", from: pid, to: action.to, status: "offered", id: trade.id, counter: trade.counter });
}

const describe = (side) => [
  ...(side.money ? [cr(side.money)] : []), ...side.props.map((i) => SPACES[i].name),
  ...(side.jailCards ? [side.jailCards === 1 ? "eine Freikarte" : `${side.jailCards} Freikarten`] : []),
].join(", ") || "nichts";

function handOver(ctx, from, to, side) {
  const { s } = ctx;
  if (side.money) pay(ctx, from, side.money, to, "trade");
  for (const i of side.props) {
    setOwner(ctx, i, to);
    if (s.props[i].mortgaged) s.props[i].interestPaid = true;
  }
  s.players[to].jailCards.push(...s.players[from].jailCards.splice(0, side.jailCards));
}

function acceptTrade(ctx, trade) {
  const { s } = ctx;
  const { from, to, give, take } = trade;
  const code = acceptProblem(s, trade);
  if (code) fail(code);
  const feeFrom = feesFor(s, take.props);
  const feeTo = feesFor(s, give.props);
  closeTrade(ctx, trade, "accepted");
  handOver(ctx, from, to, give);
  handOver(ctx, to, from, take);
  money(ctx, from, -feeFrom, "interest", "bank");
  money(ctx, to, -feeTo, "interest", "bank");
  log(ctx, `Handel: ${nameOf(s, from)} gibt ${describe(give)}, ${nameOf(s, to)} gibt ${describe(take)}.`, from);
}

/* ---------- Ausscheiden ---------- */

function bankrupt(ctx, pid, resigned) {
  const { s } = ctx;
  const player = s.players[pid];
  interrupt(s);
  for (const trade of s.trades) if (trade.from === pid || trade.to === pid) closeTrade(ctx, trade, "void");

  const due = [s.debt, ...s.debts].filter((debt) => debt && debt.pid === pid);
  const claims = due.filter((debt) => has(s.players, debt.to) && !s.players[debt.to].out);
  if (s.debt && s.debt.pid === pid) s.debt = null;
  s.debts = s.debts.filter((debt) => debt.pid !== pid);
  for (const debt of [s.debt, ...s.debts]) if (debt && debt.to === pid) debt.to = "bank";

  // Gebäude gehen zum halben Preis an die Bank.
  let refund = 0;
  const estate = propsOf(s, pid);
  for (const i of estate) {
    const prop = s.props[i];
    if (!prop.houses) continue;
    refund += (levelOf(s, prop.houses) * SPACES[i].house) / 2;
    if (prop.houses === 5) s.bank.hotels += 1;
    else if (SPACES[i].type === "street") s.bank.houses += prop.houses;
    prop.houses = 0;
    emit(ctx, { t: "sell", space: i, houses: 0, pid });
  }
  money(ctx, pid, refund, "sell", "bank");
  // Wer bei genau einer Person mehr Schulden hat als Bargeld, übergibt ihr alles.
  const heir = claims.length === 1 && player.money < claims[0].amount ? claims[0].to : null;

  player.out = true;
  player.rank = alive(s).length + 1;
  player.jail = 0;
  if (!resigned || due.length) s.bankruptcies += 1;
  emit(ctx, { t: "bankrupt", pid, to: heir || "bank", resigned });
  log(ctx, resigned ? `${player.name} gibt auf.` : `${player.name} ist bankrott.`, pid);

  if (heir) {
    if (claims[0].space !== null && player.money) countRent(s, claims[0], player.money);
    if (player.money) pay(ctx, pid, player.money, heir, "bankrupt");
    let fee = 0;
    for (const i of estate) {
      setOwner(ctx, i, heir);
      if (s.props[i].mortgaged) {
        fee += tenth(i);
        s.props[i].interestPaid = true;
      }
    }
    s.players[heir].jailCards.push(...player.jailCards.splice(0));
    owe(ctx, heir, fee, "bank", "interest");
  } else {
    // Mehrere Gläubiger teilen sich das Bargeld gleichmäßig bis zur Höhe ihrer Forderung, der Besitz geht an die Bank.
    let open = claims.map((debt) => ({ to: debt.to, amount: debt.amount })).sort((a, b) => a.amount - b.amount);
    while (open.length && player.money > 0) {
      const claim = open[0];
      const share = Math.min(claim.amount, Math.ceil(player.money / open.length));
      pay(ctx, pid, share, claim.to, "bankrupt");
      open = open.slice(1);
    }
    if (player.money) money(ctx, pid, -player.money, "bankrupt", "bank");
    for (const i of estate) setOwner(ctx, i, null);
    for (const deck of player.jailCards.splice(0)) returnCard(s, deck, jailCardId(deck));
    if (s.rules.auction) s.auctionQueue.push(...estate);
  }

  if (pid === s.current) {
    if (s.card) {
      returnCard(s, s.card.deck, s.card.id);
      s.card = null;
    }
    s.pendingMove = 0;
    s.canRollAgain = false;
    s.after = "next";
  }
  const left = alive(s);
  if (left.length === 1) {
    finish(ctx, "bankrott");
    return;
  }
  if (s.rules.speed === "kurz" && s.bankruptcies >= 1) {
    finish(ctx, "kurz");
    return;
  }
  leaveAuction(ctx, pid);
  proceed(ctx);
}

/* ---------- Aktionen ---------- */

// Besitz verwalten dürfen alle jederzeit. Ausnahmen: Versteigerung und Schulden.
function manageCode(s, pid, type) {
  const raising = type === "sell" || type === "mortgage";
  if (s.phase === "auction") return raising && s.auction.kind === "space" ? null : "trade-auction";
  if (s.phase === "debt") return raising || (pid !== s.debt.pid && type === "unmortgage") ? null : "trade-wait";
  return s.phase === "over" ? "over" : null;
}

const needsBankruptcy = (s) =>
  maxRaise(s, s.debt.pid) < s.debts.reduce((sum, debt) => sum + (debt.pid === s.debt.pid ? debt.amount : 0), s.debt.amount);

const PHASE_OF = {
  roll: "roll", payJail: "roll", useJailCard: "roll", buy: "buy", decline: "buy", bid: "auction", pass: "auction", ackCard: "card",
  payDebt: "debt", bankrupt: "debt", endTurn: "end",
};

export function act(state, playerId, action) {
  if (!isPlain(action) || typeof action.type !== "string") fail("action");
  if (typeof playerId !== "string" || !has(state.players, playerId)) fail("player");
  if (state.phase === "over") fail("over");
  if (state.players[playerId].out) fail("out");
  const { type } = action;

  if (has(PHASE_OF, type)) {
    const actor = state.phase === "auction" ? state.auction.turn : state.phase === "debt" ? state.debt.pid : state.current;
    if (playerId !== actor) fail("turn");
    if (state.phase !== PHASE_OF[type]) fail("phase");
  }

  const s = clone(state);
  const ctx = { s, events: [] };
  const player = s.players[playerId];
  if (has(PHASE_OF, type)) s.tick += 1; // Schrittzähler des Hauptablaufs, damit verspätete Klicks nichts auslösen

  switch (type) {
    case "roll":
      roll(ctx);
      break;
    case "payJail":
      if (!player.jail) fail("not-jailed");
      if (player.money < JAIL_FINE) fail("money");
      pay(ctx, playerId, JAIL_FINE, fineTo(s), "jail");
      leaveJail(ctx);
      log(ctx, `${player.name} zahlt ${cr(JAIL_FINE)} und verlässt die Amtsstube.`, playerId);
      break;
    case "useJailCard": {
      if (!player.jail) fail("not-jailed");
      if (!player.jailCards.length) fail("no-card");
      const deck = player.jailCards.shift();
      returnCard(s, deck, jailCardId(deck));
      leaveJail(ctx);
      log(ctx, `${player.name} löst eine Freikarte ein.`, playerId);
      break;
    }
    case "buy": {
      const space = SPACES[player.pos];
      if (player.money < space.price) fail("money");
      money(ctx, playerId, -space.price, "buy", "bank");
      emit(ctx, { t: "buy", pid: playerId, space: space.i, price: space.price });
      setOwner(ctx, space.i, playerId);
      log(ctx, `${player.name} kauft ${space.name} für ${cr(space.price)}.`, playerId);
      s.after = settled(s);
      proceed(ctx);
      break;
    }
    case "decline":
      log(ctx, `${player.name} verzichtet auf ${SPACES[player.pos].name}.`, playerId);
      s.after = settled(s);
      if (s.rules.auction) s.auctionQueue.unshift(player.pos);
      proceed(ctx);
      break;
    case "bid":
      bid(ctx, playerId, action);
      break;
    case "pass":
      pass(ctx, playerId);
      break;
    case "ackCard":
      ackCard(ctx);
      break;
    case "build":
    case "sell":
    case "mortgage":
    case "unmortgage": {
      const code = manageCode(s, playerId, type);
      if (code) fail(code);
      ({ build, sell, mortgage, unmortgage })[type](ctx, playerId, action.space);
      break;
    }
    case "manage":
      manage(ctx, playerId, action);
      break;
    case "offerTrade":
      offerTrade(ctx, playerId, action);
      break;
    case "acceptTrade":
    case "rejectTrade":
    case "cancelTrade": {
      const trade = s.trades.find((other) => other.id === action.id);
      if (!trade) fail("trade-gone");
      if (playerId !== (type === "cancelTrade" ? trade.from : trade.to)) fail("turn");
      if (type === "acceptTrade") acceptTrade(ctx, trade);
      else {
        rememberTrade(s, trade);
        closeTrade(ctx, trade, type === "cancelTrade" ? "cancelled" : "rejected");
      }
      break;
    }
    case "payDebt": {
      const { debt } = s;
      if (player.money < debt.amount) fail("money");
      s.debt = null;
      settleDebt(ctx, debt);
      proceed(ctx);
      break;
    }
    case "bankrupt":
      if (!needsBankruptcy(s)) fail("debt-open");
      bankrupt(ctx, playerId, false);
      break;
    case "resign":
      bankrupt(ctx, playerId, true);
      break;
    case "endTurn":
      nextTurn(ctx);
      break;
    default:
      fail("action");
  }
  checkMissions(ctx);
  if (s.trades.length) pruneTrades(ctx);
  return { state: s, events: ctx.events };
}

// Zeitlimit abgelaufen (die Uhr führt die Oberfläche, aufrufen darf das nur der Host): Vermögen entscheidet.
export function endByTime(state) {
  if (state.phase === "over") fail("over");
  const ctx = { s: clone(state), events: [] };
  finish(ctx, "zeit");
  return { state: ctx.s, events: ctx.events };
}

// Einträge lassen sich direkt an act() geben, Zusatzfelder (cost, refund, min, max …) sind für die Anzeige.
// Ausnahme: offerTrade ist nur der Hinweis, dass und mit wem gehandelt werden darf.
export function legal(state, playerId) {
  const list = [];
  if (state.phase === "over" || typeof playerId !== "string" || !has(state.players, playerId)) return list;
  const s = state;
  const player = s.players[playerId];
  if (player.out) return list;
  const { phase } = s;
  const own = s.current === playerId;

  for (const trade of s.trades) {
    if (trade.to === playerId) {
      if (!acceptProblem(s, trade)) list.push({ type: "acceptTrade", id: trade.id });
      list.push({ type: "rejectTrade", id: trade.id });
    }
    if (trade.from === playerId) list.push({ type: "cancelTrade", id: trade.id });
  }

  if (own && phase === "roll") {
    list.push({ type: "roll" });
    if (player.jail && player.money >= JAIL_FINE) list.push({ type: "payJail", cost: JAIL_FINE });
    if (player.jail && player.jailCards.length) list.push({ type: "useJailCard" });
  } else if (own && phase === "buy") {
    const { price } = SPACES[player.pos];
    if (player.money >= price) list.push({ type: "buy", space: player.pos, cost: price });
    list.push({ type: "decline", space: player.pos });
  } else if (own && phase === "card") list.push({ type: "ackCard" });
  else if (own && phase === "end") list.push({ type: "endTurn" });
  else if (phase === "auction" && s.auction.turn === playerId) {
    if (player.money >= s.auction.min) {
      const entry = { type: "bid", amount: s.auction.min, min: s.auction.min, max: player.money };
      if (s.auction.kind !== "space") {
        entry.spaces = buildSpots(s, playerId, s.auction.kind);
        entry.space = bidSpot(s, playerId, entry.spaces);
      }
      list.push(entry);
    }
    list.push({ type: "pass" });
  } else if (phase === "debt" && s.debt.pid === playerId) {
    if (player.money >= s.debt.amount) list.push({ type: "payDebt", cost: s.debt.amount });
    if (needsBankruptcy(s)) list.push({ type: "bankrupt" });
  }

  const allowed = (type) => !manageCode(s, playerId, type);
  const [canBuild, canSell, canMortgage, canUnmortgage] = ["build", "sell", "mortgage", "unmortgage"].map(allowed);
  if (canBuild || canSell || canMortgage || canUnmortgage) {
    for (const i of propsOf(s, playerId)) {
      if (canBuild) {
        const plan = buildPlan(s, playerId, i);
        if (!plan.code && player.money >= plan.cost) list.push({ type: "build", space: i, cost: plan.cost, houses: plan.houses });
      }
      if (canSell && s.props[i].houses) {
        const plan = sellPlan(s, playerId, i);
        if (!plan.code) list.push({ type: "sell", space: i, refund: plan.refund, changes: plan.changes });
      }
      if (canMortgage && !mortgageCode(s, playerId, i)) list.push({ type: "mortgage", space: i, refund: SPACES[i].mortgage });
      if (canUnmortgage && s.props[i].mortgaged && player.money >= unmortgageCost(s, i)) {
        list.push({ type: "unmortgage", space: i, cost: unmortgageCost(s, i) });
      }
    }
  }

  if ((s.offers[playerId] || 0) < MAX_OFFERS) {
    const partners = alive(s).filter((pid) => pid !== playerId);
    if (partners.length) list.push({ type: "offerTrade", partners });
  }
  list.push({ type: "resign" });
  return list;
}
