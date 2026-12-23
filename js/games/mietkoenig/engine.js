// Regelwerk von Mietkönig. Rein: kein DOM, keine Uhr, kein Zufall außerhalb des Startwerts.
// Der Zustand ist reines JSON, act() verändert seine Eingabe nie. Vertrag: docs/mietkoenig.md
import { SPACES, GROUPS, CARDS, TOKENS, COLORS } from "./data.js";

export const HOUSES = 32;
export const HOTELS = 12;
export const JAIL_FINE = 50;
export const MIN_BID = 10; // Anfangsgebot jeder Versteigerung laut deutscher Anleitung
export const MAX_OFFERS = 12; // Handelsangebote je Person und Zug, gegen Dauerfeuer
const LOG_MAX = 80;
const BOT_TURNS = 1000; // Spielen nur noch Bots und keiner kommt voran, entscheidet danach das Vermögen
const GO_MONEY = 200;
const JAIL_POS = 10;

const MESSAGES = {
  action: "Diese Aktion gibt es nicht.",
  player: "Du spielst in dieser Partie nicht mit.",
  out: "Du bist schon ausgeschieden.",
  over: "Die Partie ist zu Ende.",
  turn: "Du bist gerade nicht dran.",
  phase: "Das geht gerade nicht.",
  hidden: "Das kann nur der Gastgeber ausrechnen.",
  "not-jailed": "Du sitzt nicht im Gefängnis.",
  "no-card": "Du hast keine Freikarte.",
  money: "Dafür reicht dein Geld nicht.",
  space: "Dieses Feld gibt es dafür nicht.",
  owner: "Das Grundstück gehört dir nicht.",
  street: "Bauen kannst du nur auf Straßen.",
  group: "Dir fehlen noch Straßen dieser Farbe.",
  "group-mortgaged": "In dieser Farbgruppe ist noch eine Straße beliehen.",
  even: "Du musst gleichmäßig bauen: Erst sind die anderen Straßen der Gruppe dran.",
  "even-sell": "Du musst gleichmäßig abbauen: Erst sind die Straßen mit mehr Häusern dran.",
  "need-houses": "Für ein Hotel müssen erst genug Häuser stehen.",
  full: "Hier steht schon ein Hotel.",
  "no-houses": "Die Bank hat keine Häuser mehr.",
  "no-hotels": "Die Bank hat keine Hotels mehr.",
  "no-building": "Hier steht nichts, was du verkaufen kannst.",
  mortgaged: "Das Grundstück ist schon beliehen.",
  "not-mortgaged": "Das Grundstück ist nicht beliehen.",
  buildings: "Verkaufe erst alle Häuser dieser Farbgruppe.",
  bid: "Dein Gebot ist ungültig.",
  "bid-low": "Dein Gebot ist zu niedrig.",
  "bid-space": "Dort darfst du nicht bauen.",
  trade: "Dieses Angebot ist ungültig.",
  "trade-partner": "Mit dieser Person kannst du nicht handeln.",
  "trade-empty": "Das Angebot ist leer.",
  "trade-give": "Du bietest etwas an, das dir nicht gehört.",
  "trade-take": "Du verlangst etwas, das der anderen Person nicht gehört.",
  "trade-buildings": "Straßen mit Häusern in der Farbgruppe kannst du nicht tauschen.",
  "trade-money": "Für diesen Handel reicht das Geld nicht.",
  "trade-open": "Es liegt noch ein Handelsangebot auf dem Tisch.",
  "trade-gone": "Dieses Angebot gilt nicht mehr.",
  "trade-limit": "Du hast in diesem Zug schon genug Angebote gemacht.",
  "trade-debt": "Solange du Schulden hast, muss dir der Handel Mittel einbringen.",
  "debt-open": "Du kannst die Schulden noch bezahlen: verkaufe Häuser oder nimm Hypotheken auf.",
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
  startMoney: 1500, auction: true, freeParkingPot: false, doubleOnGo: false, evenBuild: true, speed: "normal", timeLimitMin: 0,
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
  };
}

export function createGame({ players, rules, seed, first } = {}) {
  if (!Array.isArray(players) || players.length < 2 || players.length > 6) fail("setup");
  if (typeof seed !== "number" && typeof seed !== "string") fail("setup");
  const s = {
    v: 1, turn: 1, phase: "roll", order: [], current: null, dice: null, doubles: 0, canRollAgain: false,
    players: {}, props: {}, bank: { houses: HOUSES, hotels: HOTELS }, pot: 0, card: null, auction: null, trade: null,
    debt: null, rules: cleanRules(rules), winner: null, log: [],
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
  log(ctx, `${nameOf(s, s.current)} fängt an.`, s.current);
  return s;
}

// Kurzspiel: Jede Person bekommt zwei zufällige Grundstücke und bezahlt dafür den aufgedruckten Preis.
function dealProperties(ctx) {
  const { s } = ctx;
  const pile = shuffle(s, SPACES.filter((space) => space.price).map((space) => space.i));
  for (let round = 0; round < 2; round += 1) {
    for (const pid of s.order) {
      const at = pile.findIndex((i) => SPACES[i].price <= s.players[pid].money);
      if (at < 0) continue;
      const [i] = pile.splice(at, 1);
      s.players[pid].money -= SPACES[i].price;
      s.props[i] = { owner: pid, houses: 0, mortgaged: false };
      log(ctx, `${nameOf(s, pid)} startet mit ${SPACES[i].name}.`, pid);
    }
  }
}

/* ---------- Auskünfte ---------- */

const nameOf = (s, pid) => (has(s.players, pid) ? s.players[pid].name : pid === "pot" ? "Frei Parken" : "Bank");
const alive = (s) => s.order.filter((pid) => !s.players[pid].out);
const maxHouses = (s) => (s.rules.speed === "kurz" ? 3 : 4); // im Kurzspiel genügen drei Häuser fürs Hotel
const levelOf = (s, houses) => (houses === 5 ? maxHouses(s) + 1 : houses);
const housesAt = (s, level) => (level > maxHouses(s) ? 5 : level);
const tenth = (i) => Math.ceil(SPACES[i].mortgage / 10);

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
  SPACES[i].type === "street" && GROUPS[SPACES[i].group].spaces.some((n) => s.props[n] && s.props[n].houses > 0);

export function rentFor(state, spaceIndex, diceSum = 0) {
  const space = SPACES[spaceIndex];
  const prop = state.props[spaceIndex];
  if (!space || !space.price || !prop || prop.mortgaged) return 0;
  if (space.type === "street") {
    if (prop.houses) return space.rent[prop.houses];
    return space.rent[0] * (groupOwned(state, prop.owner, space.group) ? 2 : 1);
  }
  // Beliehene Bahnhöfe und Werke bringen selbst nichts, zählen aber weiter mit.
  const count = GROUPS[space.group].spaces.filter((i) => state.props[i] && state.props[i].owner === prop.owner).length;
  return space.type === "station" ? space.rent[count - 1] : space.rent[count - 1] * diceSum;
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

export function waitingFor(state) {
  if (state.phase === "over") return [];
  if (state.phase === "auction") return [state.auction.turn];
  const actor = state.phase === "debt" ? state.debt.pid : state.current;
  const { trade } = state;
  if (!trade) return [actor];
  // Ein Bot wartet ab, bis andere ihren Handel geklärt haben. Menschen dürfen ihn mit dem nächsten Wurf beenden.
  return trade.from === actor || trade.to === actor || state.players[actor].bot ? [trade.to] : [actor, trade.to];
}

export function publicView(state) {
  const view = clone(state);
  delete view.rng;
  delete view.decks;
  delete view.tradeMemo;
  return view;
}

/* ---------- Bausteine ---------- */

function log(ctx, text, pid = null) {
  const { s } = ctx;
  s.logN = (s.logN || 0) + 1;
  s.log.push({ n: s.logN, text, pid });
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
function owe(ctx, pid, amount, to, reason) {
  if (amount > 0) ctx.s.debts.push({ pid, amount, to, reason });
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

function closeTrade(ctx, status) {
  const { trade } = ctx.s;
  if (!trade) return;
  ctx.s.trade = null;
  emit(ctx, { t: "trade", from: trade.from, to: trade.to, status, id: trade.id });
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
      pay(ctx, debt.pid, debt.amount, debt.to, debt.reason);
      continue;
    }
    s.debt = debt;
    s.phase = "debt";
    log(ctx, `${nameOf(s, debt.pid)} schuldet ${debt.amount} M und muss Geld auftreiben.`, debt.pid);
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
  closeTrade(ctx, "cancelled");
  if (s.turn >= BOT_TURNS && alive(s).every((pid) => s.players[pid].bot)) {
    finish(ctx, "stillstand");
    return;
  }
  s.turn += 1;
  [s.current] = orderAfter(s, s.current);
  s.dice = null;
  s.doubles = 0;
  s.canRollAgain = false;
  s.offers = {};
  clearInterest(s);
  s.phase = "roll";
  s.after = "roll";
  emit(ctx, { t: "turn", pid: s.current });
}

function finish(ctx, reason) {
  const { s } = ctx;
  closeTrade(ctx, "cancelled");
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
  for (let n = 1; n <= Math.abs(steps); n += 1) path.push((from + dir * n + 40) % 40);
  player.pos = path[path.length - 1];
  emit(ctx, { t: "move", pid: player.id, from, to: player.pos, path, dir });
  if (dir > 0 && path.includes(0)) {
    const amount = player.pos === 0 && s.rules.doubleOnGo ? GO_MONEY * 2 : GO_MONEY;
    money(ctx, player.id, amount, "los", "bank");
    log(ctx, `${player.name} kommt über Los und kassiert ${amount} M.`, player.id);
  }
  s.after = settled(s);
  land(ctx, landing);
}

function land(ctx, { rentFactor = 1, freshRoll = false }) {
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
    let amount;
    if (freshRoll) {
      const dice = [rollDie(s), rollDie(s)];
      s.dice = dice;
      emit(ctx, { t: "dice", pid: player.id, dice, doubles: false, reason: "werk" });
      amount = 10 * (dice[0] + dice[1]);
    } else {
      amount = rentFor(s, space.i, s.dice ? s.dice[0] + s.dice[1] : 0) * rentFactor;
    }
    emit(ctx, { t: "rent", from: player.id, to: prop.owner, space: space.i, amount });
    log(ctx, `${player.name} zahlt ${amount} M Miete an ${nameOf(s, prop.owner)} (${space.name}).`, player.id);
    owe(ctx, player.id, amount, prop.owner, "rent");
  } else if (space.type === "tax") {
    emit(ctx, { t: "tax", pid: player.id, amount: space.amount });
    log(ctx, `${player.name} zahlt ${space.amount} M ${space.name}.`, player.id);
    owe(ctx, player.id, space.amount, fineTo(s), "tax");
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
    log(ctx, `${player.name} räumt bei Frei Parken ${amount} M ab.`, player.id);
  }
}

function toJail(ctx) {
  const { s } = ctx;
  const player = s.players[s.current];
  const from = player.pos;
  player.pos = JAIL_POS;
  player.jail = 1;
  s.doubles = 0;
  s.canRollAgain = false;
  s.after = "end";
  emit(ctx, { t: "jump", pid: player.id, from, to: JAIL_POS });
  emit(ctx, { t: "jail", pid: player.id, in: true });
  log(ctx, `${player.name} muss ins Gefängnis.`, player.id);
}

function leaveJail(ctx) {
  const player = ctx.s.players[ctx.s.current];
  player.jail = 0;
  emit(ctx, { t: "jail", pid: player.id, in: false });
}

function roll(ctx) {
  const { s } = ctx;
  const player = s.players[s.current];
  closeTrade(ctx, "cancelled");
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
      log(ctx, `${player.name} würfelt keinen Pasch und bleibt im Gefängnis.`, player.id);
      player.jail += 1;
      s.after = "end";
    } else {
      log(ctx, `${player.name} hat dreimal keinen Pasch und zahlt ${JAIL_FINE} M.`, player.id);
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
  log(ctx, `${player.name} zieht: ${card.text}`, player.id);
  const distance = (test) => {
    let steps = 1;
    while (!test(SPACES[(player.pos + steps) % 40])) steps += 1;
    return steps;
  };
  if (has(card, "goto")) walk(ctx, distance((space) => space.i === card.goto));
  else if (card.nearest === "station") walk(ctx, distance((space) => space.type === "station"), { rentFactor: 2 });
  else if (card.nearest === "utility") walk(ctx, distance((space) => space.type === "utility"), { freshRoll: true });
  else if (card.back) walk(ctx, -card.back);
  else if (card.jail) toJail(ctx);
  else if (card.money > 0) money(ctx, player.id, card.money, "card", "bank");
  else if (card.money < 0) owe(ctx, player.id, -card.money, fineTo(s), "card");
  else if (card.each) {
    for (const other of orderAfter(s, player.id)) {
      if (other === player.id) continue;
      if (card.each > 0) owe(ctx, other, card.each, player.id, "card");
      else owe(ctx, player.id, -card.each, other, "card");
    }
  } else if (card.repairs) {
    let amount = 0;
    for (const i of propsOf(s, player.id)) {
      const { houses } = s.props[i];
      amount += houses === 5 ? card.repairs[1] : houses * card.repairs[0];
    }
    owe(ctx, player.id, amount, fineTo(s), "card");
  }
  proceed(ctx);
}

/* ---------- Bauen, Verkaufen, Hypotheken ---------- */

function ownSpace(s, pid, i) {
  if (!isInt(i) || i < 0 || i > 39 || !SPACES[i].price) return "space";
  return s.props[i] && s.props[i].owner === pid ? null : "owner";
}

// Prüft alles außer dem Geld. kind: was die Bank dafür hergeben muss.
function buildPlan(s, pid, i) {
  const wrong = ownSpace(s, pid, i);
  if (wrong) return { code: wrong };
  const space = SPACES[i];
  if (space.type !== "street") return { code: "street" };
  if (!groupOwned(s, pid, space.group)) return { code: "group" };
  const group = GROUPS[space.group].spaces;
  if (group.some((n) => s.props[n].mortgaged)) return { code: "group-mortgaged" };
  const level = levelOf(s, s.props[i].houses);
  if (level > maxHouses(s)) return { code: "full" };
  if (s.rules.evenBuild && group.some((n) => levelOf(s, s.props[n].houses) < level)) return { code: "even" };
  const kind = level === maxHouses(s) ? "hotel" : "house";
  if (kind === "hotel" ? s.bank.hotels < 1 : s.bank.houses < 1) return { code: kind === "hotel" ? "no-hotels" : "no-houses" };
  return { code: null, kind, cost: space.house, houses: housesAt(s, level + 1) };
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
  } else s.bank.houses -= 1;
  prop.houses = plan.houses;
  money(ctx, pid, -price, reason, "bank");
  emit(ctx, { t: "build", space: i, houses: prop.houses, pid });
  log(ctx, `${nameOf(s, pid)} baut ${plan.kind === "hotel" ? "ein Hotel" : "ein Haus"} auf ${SPACES[i].name}.`, pid);
}

function build(ctx, pid, i) {
  const { s } = ctx;
  const plan = buildPlan(s, pid, i);
  if (plan.code) fail(plan.code);
  if (s.players[pid].money < plan.cost) fail("money");
  // Das letzte Haus oder Hotel wird versteigert, wenn noch jemand sofort bauen könnte.
  const stock = plan.kind === "hotel" ? s.bank.hotels : s.bank.houses;
  if (stock === 1) {
    const rivals = orderAfter(s, pid).filter((id) => id !== pid && s.players[id].money >= plan.cost && buildSpots(s, id, plan.kind).length);
    if (rivals.length) {
      closeTrade(ctx, "cancelled");
      interrupt(s);
      s.auction = {
        kind: plan.kind, space: i, high: 0, highBy: null, min: MIN_BID, active: [...rivals, pid], turn: pid, by: pid, place: { [pid]: i },
      };
      emit(ctx, { t: "auctionStart", kind: plan.kind, space: i, by: pid, min: MIN_BID });
      log(ctx, `Das letzte ${plan.kind === "hotel" ? "Hotel" : "Haus"} der Bank wird versteigert.`, pid);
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
    if (prop.houses === 5) s.bank.hotels += 1;
    else s.bank.houses += prop.houses;
    prop.houses = plan.changes[key];
    s.bank.houses -= prop.houses; // Hotels verkauft man immer, danach stehen höchstens Häuser
    emit(ctx, { t: "sell", space: Number(key), houses: prop.houses, pid });
  }
  money(ctx, pid, plan.refund, "sell", "bank");
  log(ctx, `${nameOf(s, pid)} verkauft Gebäude auf ${SPACES[i].name} für ${plan.refund} M.`, pid);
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
      log(ctx, `${nameOf(s, highBy)} ersteigert ${SPACES[space].name} für ${high} M.`, highBy);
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
  auction.min = action.amount + 1;
  emit(ctx, { t: "bid", pid, amount: action.amount });
  log(ctx, `${nameOf(s, pid)} bietet ${action.amount} M.`, pid);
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
  if (!list.every((i) => isInt(i) && i >= 0 && i < 40 && SPACES[i].price) || new Set(list).size !== list.length) fail("trade");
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
  if (s.phase === "debt") {
    const debtor = s.debt.pid;
    if (from !== debtor && to !== debtor) return "phase";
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
    const code = tradeProblem(state, from, offer.to, give, take);
    const fees = { [from]: feesFor(state, take.props) };
    if (has(state.players, offer.to)) fees[offer.to] = feesFor(state, give.props);
    return { ok: !code, code, message: code ? MESSAGES[code] : "", fees };
  } catch (error) {
    return { ok: false, code: error.code || "trade", message: error.code ? error.message : MESSAGES.trade, fees: {} };
  }
}

export const tradeKey = (from, to, give, take) =>
  [from, to, give.money, give.props.join("."), give.jailCards, take.money, take.props.join("."), take.jailCards].join("|");

function rememberTrade(s) {
  if (!s.tradeMemo) return;
  const { from, to, give, take } = s.trade;
  s.tradeMemo.push({ k: tradeKey(from, to, give, take), turn: s.turn });
  if (s.tradeMemo.length > 80) s.tradeMemo.shift();
}

function offerTrade(ctx, pid, action) {
  const { s } = ctx;
  const counter = s.trade !== null && s.trade.to === pid && s.trade.from === action.to;
  if (s.trade && !counter) fail("trade-open");
  const give = cleanSide(action.give);
  const take = cleanSide(action.take);
  const code = tradeProblem(s, pid, action.to, give, take);
  if (code) fail(code);
  if ((s.offers[pid] || 0) >= MAX_OFFERS) fail("trade-limit");
  s.offers[pid] = (s.offers[pid] || 0) + 1;
  if (counter) {
    rememberTrade(s);
    closeTrade(ctx, "counter");
  }
  s.trade = { id: s.nextId, from: pid, to: action.to, give, take };
  s.nextId += 1;
  emit(ctx, { t: "trade", from: pid, to: action.to, status: "offered", id: s.trade.id });
}

function handOver(ctx, from, to, side) {
  const { s } = ctx;
  if (side.money) pay(ctx, from, side.money, to, "trade");
  for (const i of side.props) {
    setOwner(ctx, i, to);
    if (s.props[i].mortgaged) s.props[i].interestPaid = true;
  }
  s.players[to].jailCards.push(...s.players[from].jailCards.splice(0, side.jailCards));
}

function acceptTrade(ctx) {
  const { s } = ctx;
  const { from, to, give, take } = s.trade;
  const code = tradeProblem(s, from, to, give, take);
  if (code) fail(code);
  const feeFrom = feesFor(s, take.props);
  const feeTo = feesFor(s, give.props);
  closeTrade(ctx, "accepted");
  handOver(ctx, from, to, give);
  handOver(ctx, to, from, take);
  money(ctx, from, -feeFrom, "interest", "bank");
  money(ctx, to, -feeTo, "interest", "bank");
  log(ctx, `${nameOf(s, from)} und ${nameOf(s, to)} werden handelseinig.`, from);
}

/* ---------- Ausscheiden ---------- */

function bankrupt(ctx, pid, resigned) {
  const { s } = ctx;
  const player = s.players[pid];
  interrupt(s);
  if (s.trade && (s.trade.from === pid || s.trade.to === pid || s.current === pid)) closeTrade(ctx, "cancelled");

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
    else s.bank.houses += prop.houses;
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
  if (s.rules.speed === "kurz" && s.bankruptcies >= 2) {
    finish(ctx, "kurz");
    return;
  }
  leaveAuction(ctx, pid);
  proceed(ctx);
}

/* ---------- Aktionen ---------- */

// Zwischen den Zügen dürfen alle ihren Besitz verwalten, während eines Zuges nur die Person am Zug.
const betweenTurns = (s) => s.phase === "end" || (s.phase === "roll" && s.dice === null);

const inTrade = (s, pid) => s.trade !== null && (s.trade.from === pid || s.trade.to === pid);

function manageCode(s, pid, type) {
  const own = pid === s.current;
  switch (s.phase) {
    case "roll":
    case "end":
      if (!own && !betweenTurns(s)) return "turn";
      return inTrade(s, pid) ? "trade-open" : null;
    case "buy":
      if (!own) return "turn";
      return type === "sell" || type === "mortgage" ? null : "phase";
    case "auction":
      if (pid !== s.auction.turn) return "turn";
      return s.auction.kind === "space" && (type === "sell" || type === "mortgage") ? null : "phase";
    case "debt":
      if (pid !== s.debt.pid) return "turn";
      if (type !== "sell" && type !== "mortgage") return "phase";
      return inTrade(s, pid) ? "trade-open" : null;
    default:
      return "phase";
  }
}

function tradeCode(s, pid) {
  if (s.phase === "roll" || s.phase === "end" || s.phase === "debt") return null;
  return pid === s.current ? "phase" : "turn";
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

  switch (type) {
    case "roll":
      roll(ctx);
      break;
    case "payJail":
      if (!player.jail) fail("not-jailed");
      if (player.money < JAIL_FINE) fail("money");
      pay(ctx, playerId, JAIL_FINE, fineTo(s), "jail");
      leaveJail(ctx);
      log(ctx, `${player.name} zahlt ${JAIL_FINE} M und verlässt das Gefängnis.`, playerId);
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
      log(ctx, `${player.name} kauft ${space.name} für ${space.price} M.`, playerId);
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
    case "offerTrade": {
      const code = tradeCode(s, playerId);
      if (code) fail(code);
      offerTrade(ctx, playerId, action);
      break;
    }
    case "acceptTrade":
    case "rejectTrade":
    case "cancelTrade":
      if (!s.trade || s.trade.id !== action.id) fail("trade-gone");
      if (playerId !== (type === "cancelTrade" ? s.trade.from : s.trade.to)) fail("turn");
      if (type === "acceptTrade") acceptTrade(ctx);
      else {
        rememberTrade(s);
        closeTrade(ctx, type === "cancelTrade" ? "cancelled" : "rejected");
      }
      break;
    case "payDebt": {
      const { debt } = s;
      if (player.money < debt.amount) fail("money");
      closeTrade(ctx, "cancelled");
      s.debt = null;
      pay(ctx, playerId, debt.amount, debt.to, debt.reason);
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
  const { phase, trade } = s;
  const own = s.current === playerId;

  if (trade && trade.to === playerId) {
    if (!tradeProblem(s, trade.from, trade.to, trade.give, trade.take)) list.push({ type: "acceptTrade", id: trade.id });
    list.push({ type: "rejectTrade", id: trade.id });
  }
  if (trade && trade.from === playerId) list.push({ type: "cancelTrade", id: trade.id });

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

  if (!tradeCode(s, playerId) && (s.offers[playerId] || 0) < MAX_OFFERS) {
    let partners = alive(s).filter((pid) => pid !== playerId);
    if (trade) partners = trade.to === playerId ? [trade.from] : [];
    if (phase === "debt" && s.debt.pid !== playerId) partners = partners.filter((pid) => pid === s.debt.pid);
    if (partners.length) list.push({ type: "offerTrade", partners });
  }
  list.push({ type: "resign" });
  return list;
}
