// Tests für Skyline Tycoon (Spiel-ID mietkoenig).
//   node docs/tests/mietkoenig.test.mjs              Regeln + kurze Simulation
//   node docs/tests/mietkoenig.test.mjs sim 900 1800 nur Simulation: 900 Partien ab Startwert 1800, auf 4 Worker verteilt
import assert from "node:assert/strict";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { SPACES, SIZE, GROUPS, CARDS, MISSIONS } from "../../js/games/mietkoenig/data.js";
import * as E from "../../js/games/mietkoenig/engine.js";
import { chooseAction } from "../../js/games/mietkoenig/bot.js";

const { act, legal, waitingFor, createGame, rentFor, netWorth, publicView } = E;

/* ---------- Werkzeug ---------- */

const people = (n, bot = null) => Array.from({ length: n }, (_, i) => ({ id: "abcdef"[i], name: "ABCDEF"[i], bot }));
const game = (n = 3, rules = {}, change = () => {}) => {
  const s = createGame({ players: people(n), rules, seed: 7, first: "a" });
  change(s);
  return s;
};
const own = (s, pid, list, extra = {}) => { for (const i of list) s.props[i] = { owner: pid, houses: 0, mortgaged: false, ...extra }; };
const houses = (s, i, n) => {
  s.props[i].houses = n;
  if (n === 5) s.bank.hotels -= 1; else s.bank.houses -= n;
};
function diceOf(start) {
  let rng = start;
  const next = () => {
    rng = (rng + 0x6d2b79f5) >>> 0;
    let t = Math.imul(rng ^ (rng >>> 15), rng | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return 1 + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 6);
  };
  return [next(), next()];
}
function load(s, a, b) {
  for (let rng = 1; ; rng += 1) {
    const dice = diceOf(rng);
    if (dice[0] === a && dice[1] === b) { s.rng = rng; return s; }
  }
}
const topCard = (s, deck, id) => { s.decks[deck] = [id, ...s.decks[deck].filter((x) => x !== id)]; };
const run = (s, ...steps) => steps.reduce((state, [pid, action]) => act(state, pid, typeof action === "string" ? { type: action } : action).state, s);
const rolled = (s, a, b) => act(load(structuredClone(s), a, b), s.current, { type: "roll" });
const denied = (s, pid, action, code) => {
  const before = JSON.stringify(s);
  assert.throws(() => act(s, pid, typeof action === "string" ? { type: action } : action), (error) => {
    assert.ok(error.code, `ohne code: ${error.stack}`);
    if (code) assert.equal(error.code, code);
    assert.ok(error.message.length > 5);
    return true;
  });
  assert.equal(JSON.stringify(s), before);
};
const rent = (i, level) => SPACES[i].rent[level];
const can = (s, pid, type) => legal(s, pid).filter((entry) => entry.type === type);

/* ---------- Regeln ---------- */

const tests = {
  "Rundkurs, Viertel und Karten vollständig"() {
    assert.equal(SPACES.length, SIZE);
    SPACES.forEach((space, i) => { assert.equal(space.i, i); assert.ok(space.code.length <= 7 && space.lines.length <= 2 && !space.name.includes("|")); });
    for (const key in GROUPS) assert.ok(GROUPS[key].spaces.every((i) => SPACES[i].group === key));
    assert.equal(Object.values(GROUPS).flatMap((g) => g.spaces).length, SPACES.filter((x) => x.price).length);
    for (const space of SPACES.filter((x) => x.type === "street")) {
      assert.ok(space.rent.every((n, i) => !i || n > space.rent[i - 1]) && Number.isInteger(space.house / 2) && Number.isInteger(space.mortgage));
    }
    const ids = Object.values(CARDS).flat().map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
  },
  "Kaufen, ablehnen, falsche Person und Phase"() {
    const s = game();
    denied(s, "b", "roll", "turn");
    denied(s, "a", "endTurn", "phase");
    const r = rolled(s, 1, 2).state;
    assert.equal(r.phase, "buy");
    denied(r, "a", "roll", "phase");
    const bought = run(r, ["a", "buy"]);
    assert.equal(bought.players.a.money, 1510);
    assert.equal(bought.phase, "end");
    assert.equal(run(bought, ["a", "endTurn"]).current, "b");
    r.players.a.money = 89;
    denied(r, "a", "buy", "money");
    assert.equal(can(r, "a", "buy").length, 0);
  },
  "Versteigerung: alle dürfen bieten, feste Bietschritte"() {
    let s = run(rolled(game(), 1, 2).state, ["a", "decline"]);
    assert.deepEqual([...s.auction.active].sort(), ["a", "b", "c"]);
    assert.equal(s.auction.turn, "b");
    denied(s, "a", { type: "bid", amount: 20 }, "turn");
    denied(s, "b", { type: "bid", amount: 19 }, "bid-low");
    denied(s, "b", { type: "bid", amount: 1601 }, "money");
    for (const amount of [NaN, -5, 10.5, "20", Infinity, null, undefined, {}]) denied(s, "b", { type: "bid", amount });
    s = run(s, ["b", { type: "bid", amount: 20 }], ["c", "pass"], ["a", { type: "bid", amount: 30 }]);
    denied(s, "b", { type: "bid", amount: 34 }, "bid-low");
    s = run(s, ["b", "pass"]);
    assert.equal(s.props[3].owner, "a");
    assert.equal(s.players.a.money, 1570);
    assert.equal(s.phase, "end");
    s = run(rolled(game(), 1, 2).state, ["a", "decline"], ["b", "pass"], ["c", "pass"], ["a", "pass"]);
    assert.equal(s.props[3], undefined);
    assert.equal(run(rolled(game(3, { auction: false }), 1, 2).state, ["a", "decline"]).phase, "end");
  },
  "Miete: Grundmiete, doppelt bei ganzem Viertel, Ausbau, Hypothek"() {
    const s = game(3, {}, (x) => own(x, "b", [1]));
    assert.equal(rentFor(s, 1), rent(1, 0));
    own(s, "b", [3]);
    assert.equal(rentFor(s, 1), rent(1, 0) * 2);
    s.props[3].mortgaged = true;
    assert.equal(rentFor(s, 1), rent(1, 0) * 2);
    assert.equal(rentFor(s, 3), 0);
    assert.equal(rolled(s, 1, 2).state.players.a.money, 1600);
    s.props[3].mortgaged = false;
    houses(s, 3, 5);
    const paid = rolled(s, 1, 2).state;
    assert.equal(paid.players.b.money, 1600 + rent(3, 5));
    assert.deepEqual([paid.stats.earned[3], paid.stats.income.b, paid.stats.spent.a, paid.stats.visits[3]], [rent(3, 5), rent(3, 5), rent(3, 5), 1]);
  },
  "Bahnhöfe und Stadtwerke zählen beliehene mit"() {
    const s = game(3, {}, (x) => own(x, "b", [4, 21, 12]));
    assert.equal(rentFor(s, 4), 75);
    s.props[21].mortgaged = true;
    assert.equal(rentFor(s, 4), 75);
    assert.equal(rentFor(s, 21), 0);
    assert.equal(rentFor(s, 12, 8), 40);
    own(s, "b", [30], { mortgaged: true });
    assert.equal(rentFor(s, 12, 8), 96);
    s.players.b.jail = 2;
    assert.equal(rolled(s, 1, 3).state.players.b.money, 1675, "Miete auch in der Amtsstube");
  },
  "Stadttor: Kapital beim Überqueren, Hausregel doppelt beim Landen"() {
    const at = (pos, rules) => game(3, rules, (x) => { x.players.a.pos = pos; });
    assert.equal(rolled(at(35), 1, 4).state.players.a.money, 1820);
    assert.equal(rolled(at(33), 1, 2).state.players.a.money, 1820);
    assert.equal(rolled(at(33, { doubleOnGo: true }), 1, 2).state.players.a.money, 2040);
  },
  "Pasch: nochmal würfeln, dritter Pasch in die Amtsstube"() {
    const s = rolled(game(3, {}, (x) => { x.players.a.pos = 5; }), 2, 2).state;
    assert.equal(s.phase, "roll");
    assert.equal(s.canRollAgain, true);
    denied(s, "a", "endTurn", "phase");
    s.doubles = 2;
    const r = rolled(s, 3, 3);
    assert.deepEqual([r.state.players.a.pos, r.state.players.a.jail, r.state.phase], [9, 1, "end"]);
    assert.ok(!r.events.some((e) => e.t === "move"));
  },
  "Amtsstube: zahlen, Freikarte, Pasch ohne Extrawurf, drei Versuche"() {
    const s = game(3, {}, (x) => { Object.assign(x.players.a, { pos: 9, jail: 1 }); });
    denied(s, "a", "useJailCard", "no-card");
    denied(game(), "a", "payJail", "not-jailed");
    const paid = run(s, ["a", "payJail"]);
    assert.deepEqual([paid.players.a.money, paid.players.a.jail, paid.phase], [1540, 0, "roll"]);
    const free = structuredClone(s);
    free.players.a.jailCards = ["chance"];
    free.decks.chance = free.decks.chance.filter((id) => id !== "n-frei");
    const used = run(free, ["a", "useJailCard"]);
    assert.equal(used.decks.chance.at(-1), "n-frei");
    assert.equal(used.players.a.jailCards.length, 0);
    own(s, "a", [17]);
    const doubles = rolled(s, 4, 4).state;
    assert.deepEqual([doubles.players.a.pos, doubles.players.a.jail, doubles.phase, doubles.canRollAgain], [17, 0, "end", false]);
    let x = rolled(s, 1, 2).state;
    assert.deepEqual([x.players.a.jail, x.players.a.pos, x.phase], [2, 9, "end"]);
    x = structuredClone(s);
    x.players.a.jail = 3;
    const out = rolled(x, 4, 5).state;
    assert.deepEqual([out.players.a.pos, out.players.a.jail, out.players.a.money], [18, 0, 1540]);
    x.players.a.money = 25;
    let broke = rolled(x, 4, 5).state;
    assert.deepEqual([broke.phase, broke.debt.amount, broke.players.a.pos], ["debt", 60, 9]);
    broke = run(broke, ["a", { type: "mortgage", space: 17 }], ["a", "payDebt"]);
    assert.deepEqual([broke.players.a.money, broke.players.a.pos, broke.phase], [25 + SPACES[17].mortgage - 60, 18, "end"]);
    const sent = rolled(game(3, {}, (g) => { g.players.a.pos = 24; }), 1, 2).state;
    assert.deepEqual([sent.players.a.pos, sent.players.a.jail, sent.players.a.money], [9, 1, 1600]);
  },
  "Karten: alle Wirkungen"() {
    // Stadtanzeiger von Feld 14 aus mit 1+1 auf 16, Flurfunk von 5 auf 7
    const draw = (id, change = () => {}) => {
      const deck = id[0] === "n" ? "chance" : "chest";
      const s = game(3, {}, (x) => { x.players.a.pos = deck === "chance" ? 14 : 5; topCard(x, deck, id); change(x); });
      const shown = rolled(s, 1, 1).state;
      assert.equal(shown.phase, "card");
      denied(shown, "a", "roll", "phase");
      return act(shown, "a", { type: "ackCard" });
    };
    const cash = (id, change) => draw(id, change).state.players.a.money;
    const pos = (id) => draw(id).state.players.a.pos;
    assert.deepEqual([pos("n-gala"), pos("n-auktion"), pos("n-runde"), cash("n-runde"), pos("i-kai"), cash("i-kai")], [22, 26, 0, 1820, 1, 1820]);
    assert.deepEqual([pos("n-linie"), draw("n-linie").state.phase], [21, "buy"]);
    assert.equal(cash("n-linie", (x) => own(x, "b", [21])), 1540);
    assert.equal(cash("n-linie", (x) => own(x, "b", [21, 4])), 1450);
    assert.equal(cash("i-netz", (x) => own(x, "b", [12])), 1600 - 5 * 2 * 2);
    assert.equal(cash("i-netz", (x) => own(x, "b", [12], { mortgaged: true })), 1600);
    assert.deepEqual([pos("n-marathon"), pos("n-welle")], [12, 21]);
    for (const id of ["n-leck", "i-frist"]) assert.deepEqual([draw(id).state.players.a.jail, cash(id), draw(id).state.phase], [1, 1600, "end"]);
    for (const card of Object.values(CARDS).flat()) if (card.money) assert.equal(cash(card.id), 1600 + card.money, card.id);
    assert.deepEqual(Object.values(draw("n-ausfall").state.players).map((p) => p.money), [1530, 1635, 1635]);
    assert.deepEqual(Object.values(draw("i-fonds").state.players).map((p) => p.money), [1650, 1575, 1575]);
    const built = (x) => { own(x, "a", [1, 3, 5, 6, 8]); houses(x, 1, 5); houses(x, 3, 4); };
    assert.equal(cash("n-sturm", built), 1600 - 110 - 120);
    assert.equal(cash("i-wartung", built), 1600 - 85 - 80);
    assert.deepEqual([cash("n-boom", built), cash("i-grundbuch", built)], [1675, 1540]);
    const jail = draw("n-frei").state;
    assert.deepEqual([jail.players.a.jailCards, jail.decks.chance.length], [["chance"], CARDS.chance.length - 1]);
    assert.equal(draw("n-interview").state.decks.chance.at(-1), "n-interview");
  },
  "Abgaben und Jackpot"() {
    const tax = (x) => { x.players.a.pos = 11; own(x, "a", [1, 5, 6]); };
    assert.equal(rolled(game(3, {}, tax), 1, 2).state.players.a.money, 1540);
    assert.equal(rolled(game(3, {}, (x) => { x.players.a.pos = 11; }), 1, 2).state.players.a.money, 1600);
    let s = rolled(game(3, { freeParkingPot: true }, tax), 1, 2).state;
    assert.equal(s.pot, 60);
    s = run(s, ["a", "endTurn"]);
    s.players.b.pos = 11;
    s = rolled(s, 3, 4).state;
    assert.deepEqual([s.pot, s.players.b.money], [0, 1660]);
    assert.equal(rolled(game(3, {}, (x) => { x.players.a.pos = 31; }), 1, 2).state.players.a.money, 1480);
  },
  "Bauen: Viertel, gleichmäßig, Hypothek, Geld, Wolkenkratzer"() {
    const s = game(3, {}, (x) => own(x, "a", [5, 6]));
    const b = (space) => ({ type: "build", space });
    denied(s, "a", b(5), "group");
    own(s, "a", [8]);
    denied(s, "a", b(4), "owner");
    for (const space of [0, 7, 36, -1, 1.5, NaN, "5", null, undefined, [5], {}]) denied(s, "a", b(space));
    s.props[8].mortgaged = true;
    denied(s, "a", b(5), "group-mortgaged");
    s.props[8].mortgaged = false;
    let x = run(s, ["a", b(5)]);
    denied(x, "a", b(5), "even");
    x = run(x, ["a", b(6)], ["a", b(8)], ["a", b(5)]);
    assert.deepEqual([x.players.a.money, x.bank.houses, x.props[5].houses], [1280, E.HOUSES - 4, 2]);
    denied(x, "a", { type: "mortgage", space: 8 }, "buildings");
    denied(x, "a", { type: "sell", space: 6 }, "even-sell");
    for (const i of [5, 6, 8]) x.props[i].houses = 4;
    x.bank.houses = E.HOUSES - 12;
    x = run(x, ["a", b(5)]);
    assert.deepEqual([x.props[5].houses, x.bank.houses, x.bank.hotels], [5, E.HOUSES - 8, E.HOTELS - 1]);
    denied(x, "a", b(5), "full");
    x.players.a.money = 79;
    denied(x, "a", b(6), "money");
    const free = game(3, { evenBuild: false }, (g) => own(g, "a", [1, 3]));
    assert.equal(run(free, ["a", b(1)], ["a", b(1)], ["a", b(1)]).props[1].houses, 3);
  },
  "Verwalten jederzeit, nur nicht bei Versteigerung und Schulden"() {
    const s = game(3, {}, (x) => { own(x, "b", [1, 3]); own(x, "a", [5]); });
    assert.equal(run(s, ["b", { type: "build", space: 1 }]).props[1].houses, 1);
    const buy = rolled(s, 3, 5).state;
    assert.equal(buy.phase, "buy");
    assert.deepEqual([run(buy, ["b", { type: "build", space: 1 }]).phase, run(buy, ["b", { type: "build", space: 1 }]).props[1].houses], ["buy", 1]);
    assert.equal(run(buy, ["a", { type: "mortgage", space: 5 }]).players.a.money, 1660, "vor dem Kauf beleihen");
    const bidding = run(buy, ["a", "decline"]);
    denied(bidding, "b", { type: "build", space: 1 }, "trade-auction");
    assert.equal(run(bidding, ["c", "resign"], ["b", { type: "mortgage", space: 1 }]).phase, "auction");
  },
  "Bauplan: vieles auf einmal, alles oder nichts"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 3, 5, 6, 8, 4, 12]); houses(x, 1, 2); houses(x, 3, 2); });
    const plan = (levels, loans) => ({ type: "manage", levels, loans });
    let x = run(s, ["a", plan({ 5: 2, 6: 2, 8: 3 })]);
    assert.deepEqual([x.props[5].houses, x.props[6].houses, x.props[8].houses, x.players.a.money], [2, 2, 3, 1600 - 7 * 80]);
    x = run(s, ["a", plan({ 1: 0, 3: 0, 5: 1, 6: 1, 8: 1 }, { 4: true, 12: true })]);
    assert.deepEqual([x.props[1].houses, x.props[4].mortgaged, x.players.a.money], [0, true, 1600 + 4 * 30 + 105 + 80 - 240]);
    const back = run(x, ["a", plan({}, { 4: false, 12: false })]);
    assert.equal(back.players.a.money, x.players.a.money - 105 - 80 - E.loanFee(4) - E.loanFee(12));
    denied(s, "a", plan({}), "batch-empty");
    denied(s, "a", plan({ 5: 3, 6: 1, 8: 1 }), "even");
    denied(s, "a", plan({ 5: 1 }, { 6: true }), "group-mortgaged");
    denied(s, "a", plan({ 20: 1 }), "owner");
    const poor = structuredClone(s);
    poor.players.a.money = 1000;
    denied(poor, "a", plan({ 5: 5, 6: 5, 8: 5 }), "money");
    for (const bad of [{ 5: 6 }, { 5: -1 }, { 5: "1" }, { x: 1 }, { "-1": 1 }, [1], "x", { __proto__x: 1 }]) denied(s, "a", plan(bad), Array.isArray(bad) || typeof bad === "string" ? "batch" : undefined);
    denied(s, "a", plan({}, { 4: 1 }), "batch");
    const debt = structuredClone(s);
    Object.assign(debt, { phase: "debt", debt: { pid: "a", amount: 5000, to: "bank", reason: "tax", space: null } });
    denied(debt, "a", plan({ 5: 1, 6: 1, 8: 1 }), "trade-wait");
    assert.equal(run(debt, ["a", plan({ 1: 0, 3: 0 }, { 4: true })]).players.a.money, 1600 + 120 + 105);
    s.bank.houses = 2;
    own(s, "b", [10, 11, 13]);
    denied(s, "a", plan({ 5: 1, 6: 1 }), "batch-last");
  },
  "Gebäudevorrat: Knappheit und Rückbau vom Wolkenkratzer"() {
    const s = game(3, {}, (x) => { own(x, "a", [5, 6, 8]); for (const i of [5, 6, 8]) houses(x, i, 5); own(x, "b", [1, 3]); x.bank.houses = 0; });
    denied(s, "b", { type: "build", space: 1 }, "no-houses");
    const entry = can(s, "a", "sell").find((e) => e.space === 5);
    assert.deepEqual([entry.refund, entry.changes], [600, { 5: 0, 6: 0, 8: 0 }]);
    s.bank.houses = 4;
    let x = run(s, ["a", { type: "sell", space: 5 }]);
    assert.deepEqual([x.props[5].houses, x.bank.houses, x.bank.hotels, x.players.a.money], [4, 0, E.HOTELS - 2, 1640]);
    s.bank.houses = 1;
    s.props[5].houses = 4;
    s.bank.hotels += 1;
    x = run(s, ["a", { type: "sell", space: 6 }]);
    // Nur fünf Stufen für drei Grundstücke: Das Viertel fällt von 14 auf 5.
    assert.deepEqual([x.props[5].houses, x.props[6].houses, x.props[8].houses, x.bank.houses, x.bank.hotels], [2, 1, 2, 0, E.HOTELS]);
    assert.equal(x.players.a.money, 1600 + 9 * 40);
    const hotel = game(3, {}, (g) => { own(g, "a", [1, 3]); g.props[1].houses = 4; g.props[3].houses = 4; g.bank.hotels = 0; });
    denied(hotel, "a", { type: "build", space: 1 }, "no-hotels");
  },
  "Um die letzte Ausbaustufe wird geboten"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 3]); own(x, "b", [5, 6, 8]); x.bank.houses = 1; });
    let x = run(s, ["a", { type: "build", space: 1 }]);
    assert.deepEqual([x.phase, x.auction.kind, x.auction.turn, x.auction.min], ["auction", "house", "b", 20]);
    denied(x, "c", { type: "bid", amount: 50 }, "turn");
    denied(x, "b", { type: "bid", amount: 60, space: 1 }, "bid-space");
    x = run(x, ["b", { type: "bid", amount: 60, space: 6 }], ["a", "pass"]);
    assert.deepEqual([x.props[6].houses, x.players.b.money, x.bank.houses, x.phase], [1, 1540, 0, "roll"]);
    x = run(s, ["a", { type: "build", space: 1 }], ["b", "pass"], ["a", { type: "bid", amount: 20 }]);
    assert.deepEqual([x.props[1].houses, x.players.a.money, x.phase], [1, 1580, "roll"]);
    s.players.b.money = 10;
    assert.equal(run(s, ["a", { type: "build", space: 1 }]).props[1].houses, 1, "ohne Konkurrenz normal bauen");
  },
  "Hypothek: aufnehmen, ablösen mit Gebühr"() {
    const s = game(3, {}, (x) => own(x, "a", [12]));
    const x = run(s, ["a", { type: "mortgage", space: 12 }]);
    assert.equal(x.players.a.money, 1680);
    denied(x, "a", { type: "mortgage", space: 12 }, "mortgaged");
    denied(s, "a", { type: "unmortgage", space: 12 }, "not-mortgaged");
    denied(s, "b", { type: "mortgage", space: 12 }, "owner");
    assert.equal(run(x, ["a", { type: "unmortgage", space: 12 }]).players.a.money, 1600 - E.loanFee(12));
    x.players.a.money = 80;
    denied(x, "a", { type: "unmortgage", space: 12 }, "money");
  },
  "Handel: Ablauf, Gebühren auf beliehene Grundstücke"() {
    const s = game(3, {}, (x) => { own(x, "a", [1], { mortgaged: true }); own(x, "b", [23]); });
    const offer = { type: "offerTrade", to: "b", give: { money: 100, props: [1], jailCards: 0 }, take: { money: 0, props: [23], jailCards: 0 } };
    const x = run(s, ["a", offer]);
    const [{ id }] = x.trades;
    assert.deepEqual([waitingFor(x), E.tradesTo(x, "b").length], [["a"], 1], "Angebote halten das Spiel nicht auf");
    denied(x, "a", { type: "acceptTrade", id }, "turn");
    denied(x, "b", { type: "acceptTrade", id: 99 }, "trade-gone");
    const done = run(x, ["b", { type: "acceptTrade", id }]);
    const fee = E.loanFee(1);
    assert.deepEqual([done.props[1].owner, done.props[23].owner, done.players.a.money, done.players.b.money], ["b", "a", 1500, 1700 - fee]);
    assert.equal(run(done, ["b", { type: "unmortgage", space: 1 }]).players.b.money, 1700 - fee - 40, "sofort: keine zweite Gebühr");
    const later = rolled(done, 1, 1).state;
    assert.equal(run(later, ["b", { type: "unmortgage", space: 1 }]).players.b.money, 1700 - 2 * fee - 40);
    assert.equal(run(x, ["b", { type: "rejectTrade", id }]).trades.length, 0);
    assert.equal(run(x, ["a", { type: "cancelTrade", id }]).trades.length, 0);
    assert.equal(rolled(x, 1, 1).state.trades.length, 1, "Würfeln lässt Angebote stehen");
  },
  "Handel außerhalb des Zuges, mehrere gleichzeitig, Gegenangebot"() {
    const s = game(4, {}, (x) => { own(x, "b", [23, 1]); own(x, "c", [3]); own(x, "d", [5]); });
    const o = (to, give, take) => ({ type: "offerTrade", to, give, take });
    let x = rolled(s, 1, 1).state; // a liest gerade eine Karte
    assert.equal(x.phase, "card");
    x = run(x, ["b", o("c", { money: 100 }, { props: [3] })], ["d", o("b", { props: [5] }, { money: 90 })]);
    assert.equal(x.trades.length, 2);
    const counter = act(x, "c", o("b", { props: [3] }, { money: 160 }));
    assert.ok(counter.events.some((e) => e.status === "counter"));
    x = counter.state;
    assert.deepEqual([x.trades.length, x.trades.at(-1).from, x.trades.at(-1).counter], [2, "c", true]);
    x = run(x, ["b", { type: "acceptTrade", id: x.trades.at(-1).id }]);
    assert.deepEqual([x.props[3].owner, x.players.c.money, x.phase, x.trades.length], ["b", 1760, "card", 1]);
    x = run(x, ["d", o("b", { props: [5] }, { money: 70 })]);
    assert.deepEqual([x.trades.length, x.trades[0].take.money], [1, 70], "neues Angebot ersetzt das alte");
    // Wechselt ein Grundstück den Besitzer, verfällt das Angebot.
    x = run(x, ["a", o("d", { money: 200 }, { props: [5] })]);
    const sold = act(x, "d", { type: "acceptTrade", id: x.trades.at(-1).id });
    assert.deepEqual([sold.state.trades.length, sold.events.some((e) => e.t === "trade" && e.status === "void")], [0, true]);
    // Nach zwei Runden ohne Antwort ist Schluss.
    let y = game(2, {}, (g) => own(g, "b", [1]));
    y = run(y, ["b", o("a", { props: [1] }, { money: 60 })]);
    for (let n = 0; n < 5; n += 1) { y.phase = "end"; y = run(y, [y.current, "endTurn"]); }
    assert.equal(y.trades.length, 0);
    // Während einer Versteigerung anbieten ja, abschließen nein.
    let z = run(rolled(game(), 1, 2).state, ["a", "decline"], ["c", o("b", { money: 5 }, {})]);
    denied(z, "b", { type: "acceptTrade", id: z.trades[0].id }, "trade-auction");
    z = run(z, ["b", "pass"], ["c", "pass"], ["a", "pass"], ["b", { type: "acceptTrade", id: z.trades[0].id }]);
    assert.equal(z.players.b.money, 1605);
  },
  "Handel: ungültige und feindliche Angebote"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 3]); own(x, "b", [5]); });
    const o = (give, take, to = "b") => ({ type: "offerTrade", to, give, take });
    denied(s, "a", o({}, {}), "trade-empty");
    denied(s, "a", o({ money: 1 }, {}, "a"), "trade-partner");
    for (const to of ["x", null, 5, "__proto__", "constructor", ["b"], {}]) denied(s, "a", o({ money: 1 }, {}, to), "trade-partner");
    denied(s, "a", o({ props: [5] }, {}), "trade-give");
    denied(s, "a", o({ props: [1] }, { props: [3] }), "trade-take");
    denied(s, "a", o({ jailCards: 1 }, {}), "trade-give");
    denied(s, "a", o({ money: 1601 }, {}), "trade-money");
    denied(s, "a", o({}, { money: 1601 }), "trade-money");
    for (const give of [{ money: -1 }, { money: NaN }, { money: 1.5 }, { money: "5" }, { money: Infinity }, { props: [1, 1] }, { props: ["1"] }, { props: [0] }, { props: [99] }, { props: "1" }, { props: { length: 1 } }, { props: Array(50).fill(1) }, { props: [, 1] }, { jailCards: -1 }, { jailCards: 3 }, [], "x", 7]) denied(s, "a", o(give, {}), "trade");
    houses(s, 1, 1);
    denied(s, "a", o({ props: [3] }, {}), "trade-buildings");
    let x = game();
    for (let n = 0; n < E.MAX_OFFERS; n += 1) {
      x = run(x, ["a", o({ money: 1 }, {})]);
      x = run(x, ["b", { type: "rejectTrade", id: x.trades[0].id }]);
    }
    denied(x, "a", o({ money: 1 }, {}), "trade-limit");
    const cards = game(3, {}, (g) => { g.players.a.jailCards = ["chest"]; g.decks.chest = g.decks.chest.filter((id) => id !== "i-frei"); });
    x = run(cards, ["a", o({ jailCards: 1 }, { money: 40 })]);
    x = run(x, ["b", { type: "acceptTrade", id: x.trades[0].id }]);
    assert.deepEqual([x.players.b.jailCards, x.players.a.money], [["chest"], 1640]);
  },
  "Feindliche Aktionen"() {
    const s = game();
    for (const action of [null, undefined, 5, "roll", [], {}, { type: 5 }, { type: "x" }, { type: "__proto__" }, { type: "constructor" }, { type: "toString" }]) {
      assert.throws(() => act(s, "a", action), (e) => e.code === "action");
    }
    for (const pid of [null, undefined, "x", "__proto__", "constructor", 1, ["a"], {}]) assert.throws(() => act(s, pid, { type: "roll" }), (e) => e.code === "player");
    assert.deepEqual(legal(s, "__proto__"), []);
    for (const players of [people(1), people(7 - 0).slice(0, 0), [{ id: "a" }, { id: "a" }], [{ id: "bank" }, { id: "b" }], [{ id: "__proto__" }, { id: "b" }], null]) {
      assert.throws(() => createGame({ players, seed: 1 }), (e) => e.code === "setup");
    }
  },
  "Schulden: verkaufen, beleihen, handeln, kein vorschneller Bankrott"() {
    const s = game(3, {}, (x) => { own(x, "b", [1, 3]); houses(x, 3, 2); houses(x, 1, 2); own(x, "a", [5, 6, 8]); houses(x, 5, 1); x.players.a.money = 10; });
    let x = rolled(s, 1, 2).state;
    assert.deepEqual([x.phase, x.debt, x.players.a.money], ["debt", { pid: "a", amount: rent(3, 2), to: "b", reason: "rent", space: 3 }, 10]);
    denied(x, "a", "payDebt", "money");
    denied(x, "a", "bankrupt", "debt-open");
    denied(x, "a", { type: "build", space: 6 }, "trade-wait");
    denied(x, "a", { type: "offerTrade", to: "b", give: { props: [6] }, take: { money: 1 } }, "trade-buildings");
    denied(x, "a", { type: "mortgage", space: 6 }, "buildings");
    const sale = run(x, ["a", { type: "sell", space: 5 }]);
    denied(sale, "a", { type: "offerTrade", to: "b", give: { props: [6] }, take: { money: 1 } }, "trade-debt");
    assert.equal(sale.players.a.money, 50);
    x = run(sale, ["a", { type: "offerTrade", to: "c", give: { props: [6] }, take: { money: 90 } }]);
    x = run(x, ["c", { type: "acceptTrade", id: x.trades[0].id }], ["a", "payDebt"]);
    assert.deepEqual([x.players.a.money, x.players.b.money, x.phase], [140 - rent(3, 2), 1600 + rent(3, 2), "end"]);
  },
  "Bankrott an Spieler: Besitz, Hypotheken, Freikarten, halber Gebäudewert"() {
    const s = game(3, {}, (x) => {
      own(x, "b", [20, 22, 23]); houses(x, 22, 5);
      own(x, "a", [1, 3]); houses(x, 1, 2); houses(x, 3, 1);
      own(x, "a", [4], { mortgaged: true });
      Object.assign(x.players.a, { money: 10, pos: 19, jailCards: ["chance"] });
      x.decks.chance = x.decks.chance.filter((id) => id !== "n-frei");
    });
    const { state: x, events } = act(rolled(s, 1, 2).state, "a", { type: "bankrupt" });
    assert.deepEqual([x.players.a.out, x.players.a.rank, x.players.a.money, x.current, x.phase], [true, 3, 0, "b", "roll"]);
    assert.equal(x.players.b.money, 1600 + 10 + 90 - E.loanFee(4));
    assert.deepEqual([x.props[1], x.props[4].mortgaged, x.players.b.jailCards], [{ owner: "b", houses: 0, mortgaged: false }, true, ["chance"]]);
    assert.equal(x.bank.houses, E.HOUSES);
    assert.equal(events.find((e) => e.t === "bankrupt").to, "b");
    denied(x, "a", "roll", "out");
    assert.deepEqual(legal(x, "a"), []);
  },
  "Bankrott an die Bank: alles unbeliehen versteigern"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 4], { mortgaged: true }); Object.assign(x.players.a, { money: 10, pos: 31 }); });
    let x = run(rolled(s, 1, 2).state, ["a", "bankrupt"]);
    assert.deepEqual([x.phase, x.auction.space, x.auctionQueue, x.auction.turn], ["auction", 1, [4], "b"]);
    x = run(x, ["b", { type: "bid", amount: 25 }], ["c", "pass"]);
    assert.deepEqual([x.props[1], x.auction.space], [{ owner: "b", houses: 0, mortgaged: false }, 4]);
    x = run(x, [x.auction.turn, "pass"], ["bc".replace(x.auction.turn, ""), "pass"]);
    assert.deepEqual([x.phase, x.current, x.props[4]], ["roll", "b", undefined]);
  },
  "Mehrere Gläubiger teilen sich, was da ist"() {
    const s = game(4, {}, (x) => { x.players.a.pos = 14; x.players.a.money = 55; own(x, "a", [1], { mortgaged: true }); topCard(x, "chance", "n-ausfall"); });
    let x = run(rolled(s, 1, 1).state, ["a", "ackCard"]);
    assert.deepEqual([x.phase, x.debt.to, x.players.a.money], ["debt", "c", 20]);
    x = run(x, ["a", "bankrupt"]);
    assert.deepEqual(["b", "c", "d"].map((pid) => x.players[pid].money), [1635, 1610, 1610]);
    assert.equal(x.auction.space, 1);
    const fund = game(3, {}, (g) => { g.players.a.pos = 5; g.players.b.money = 5; own(g, "b", [1]); topCard(g, "chest", "i-fonds"); });
    x = run(rolled(fund, 1, 1).state, ["a", "ackCard"]);
    assert.deepEqual([x.debt.pid, waitingFor(x), x.current], ["b", ["b"], "a"]);
    x = run(x, ["b", { type: "mortgage", space: 1 }], ["b", "payDebt"]);
    assert.deepEqual([x.players.a.money, x.phase, x.current], [1650, "roll", "a"]);
  },
  "Aufgeben jederzeit, auch mitten in Kauf, Karte und Versteigerung"() {
    assert.equal(run(game(2), ["b", "resign"]).winner, "a");
    let x = run(rolled(game(), 1, 2).state, ["a", "resign"]);
    assert.deepEqual([x.current, x.phase], ["b", "roll"]);
    x = run(rolled(game(), 1, 2).state, ["c", "resign"]);
    assert.deepEqual([x.current, x.phase], ["a", "buy"]);
    x = run(rolled(game(4), 1, 2).state, ["a", "decline"], ["b", { type: "bid", amount: 40 }], ["b", "resign"]);
    assert.deepEqual([x.auction.highBy, x.auction.min, x.auction.active.includes("b")], [null, 20, false]);
    const debt = game(3, {}, (g) => { own(g, "b", [1, 3]); houses(g, 3, 1); g.players.a.money = 10; own(g, "a", [5]); });
    x = run(rolled(debt, 1, 2).state, ["a", "resign"]);
    assert.equal(x.props[5].owner, "b", "Aufgeben prellt keine Gläubiger");
    denied(run(game(2), ["b", "resign"]), "a", "roll", "over");
  },
  "Kurzspiel und Zeitlimit"() {
    const s = game(4, { speed: "kurz" });
    assert.equal(Object.keys(s.props).length, 12);
    assert.equal(new Set(s.order.map((pid) => netWorth(s, pid))).size, 1, "alle starten gleich reich");
    const h = game(3, { speed: "kurz" }, (x) => { x.props = {}; own(x, "a", [1, 3]); houses(x, 1, 3); houses(x, 3, 3); });
    denied(h, "a", { type: "manage", levels: { 1: 4 } }, "batch");
    const x = run(h, ["a", { type: "build", space: 1 }]);
    assert.deepEqual([x.props[1].houses, x.bank.houses, x.bank.hotels], [5, E.HOUSES - 3, E.HOTELS - 1]);
    assert.equal(run(x, ["a", { type: "sell", space: 1 }]).props[1].houses, 3);
    let k = game(4, { speed: "kurz" }, (g) => { g.props = {}; for (const pid in g.players) g.players[pid].money = 1600; Object.assign(g.players.a, { money: 10, pos: 31 }); g.players.d.money = 3000; });
    k = run(rolled(k, 1, 2).state, ["a", "bankrupt"]);
    assert.deepEqual([k.phase, k.winner, k.players.a.rank], ["over", "d", 4]);
    let r = game(2, { speed: "kurz" }, (g) => { g.round = E.SHORT_ROUNDS; g.phase = "end"; });
    r = run(r, ["a", "endTurn"]);
    r.phase = "end";
    r = act(r, "b", { type: "endTurn" });
    assert.deepEqual([r.state.phase, r.events.at(-1).reason], ["over", "runden"]);
    const t = game(3, { timeLimitMin: 30 }, (g) => { own(g, "b", [23]); g.players.c.money = 1700; });
    const end = E.endByTime(t);
    assert.deepEqual([end.state.winner, end.state.players.c.rank, end.events.at(-1).reason], ["b", 2, "zeit"]);
    assert.deepEqual(waitingFor(end.state), []);
  },
  "Zusatzregeln: Marktlage, Aufträge, Ausbau von Knoten"() {
    const plain = game();
    assert.deepEqual([plain.market, plain.missions], [null, null], "klassisch ohne Zusätze");
    denied(game(3, {}, (x) => own(x, "a", [4])), "a", { type: "build", space: 4 }, "street");
    const s = game(3, { market: true, missions: true, projects: true }, (x) => { own(x, "a", [4]); own(x, "b", [1]); });
    let x = run(s, ["a", { type: "build", space: 4 }]);
    assert.deepEqual([rentFor(x, 4), x.players.a.money, x.bank.houses], [60, 1450, E.HOUSES]);
    denied(x, "a", { type: "build", space: 4 }, "full");
    denied(x, "a", { type: "mortgage", space: 4 }, "buildings");
    denied(x, "a", { type: "offerTrade", to: "b", give: { props: [4] }, take: {} }, "trade-buildings");
    assert.equal(netWorth(x, "a"), 1450 + 190 + 150);
    assert.equal(run(x, ["a", { type: "sell", space: 4 }]).players.a.money, 1525);
    x.market = { id: "pendler", group: null, until: 9, next: x.market.next };
    assert.equal(rentFor(x, 4), 120);
    x.market = { id: "boom", group: "docks", until: 9, next: x.market.next };
    assert.equal(rentFor(x, 1), 9);
    x.market.id = "foerderung";
    assert.equal(E.buildCost(x, 5), 60);
    let m = game(2, { market: true });
    const next = m.market.next.id;
    for (let n = 0; n < 4; n += 1) { m.phase = "end"; m = run(m, [m.current, "endTurn"]); }
    assert.deepEqual([m.round, m.market.id, m.market.until], [3, next, 4]);
    const mission = game(3, { missions: true }, (g) => { own(g, "a", [4]); g.missions.open = ["knoten", "skyline", "netz"]; g.missions.pool = ["portfolio"]; g.players.a.pos = 18; });
    const won = act(rolled(mission, 1, 2).state, "a", { type: "buy" });
    assert.deepEqual([won.state.missions.done.knoten, won.state.missions.open, won.state.players.a.money], ["a", ["portfolio", "skyline", "netz"], 1600 - 190 + 160]);
  },
  "Vermögen und Sicht der Mitspieler"() {
    const s = game(3, { missions: true }, (x) => { own(x, "a", [1, 3]); houses(x, 1, 5); houses(x, 3, 4); own(x, "a", [4], { mortgaged: true }); });
    assert.equal(netWorth(s, "a"), 1600 + 160 + 300 + 240 + 105);
    const view = publicView(s);
    assert.ok(!("rng" in view) && !("decks" in view) && !("tradeMemo" in view) && !("pool" in view.missions));
    assert.deepEqual(legal(view, "a"), legal(s, "a"));
    denied(view, "a", "roll", "hidden");
    act(view, "a", { type: "manage", levels: { 1: 0, 3: 0 } });
    assert.equal(E.checkTrade(view, "a", null).ok, false);
    assert.equal(E.checkTrade(view, "a", { to: "b", give: { props: [4] }, take: { money: 5 } }).fees.b, E.loanFee(4));
  },
};

/* ---------- Simulation mit Invarianten nach jeder Aktion ---------- */

function check(before, after, events, label) {
  const bad = (text) => { throw new Error(`${label}: ${text}`); };
  let onBoard = 0;
  let hotels = 0;
  const top = after.rules.speed === "kurz" ? 3 : 4;
  for (const key in after.props) {
    const p = after.props[key];
    if (!after.players[p.owner] || after.players[p.owner].out) bad("Besitz bei Ausgeschiedenen");
    if (SPACES[key].type !== "street") { if (p.houses > 1 || (p.houses && (p.mortgaged || !after.rules.projects))) bad("Ausbau"); } else if (p.houses === 5) hotels += 1; else onBoard += p.houses;
  }
  if (onBoard + after.bank.houses !== E.HOUSES || hotels + after.bank.hotels !== E.HOTELS || after.bank.houses < 0 || after.bank.hotels < 0) bad("Häuservorrat");
  for (const key in GROUPS) {
    const list = GROUPS[key].spaces.map((i) => after.props[i]);
    if (key === "werk" || key === "bahnhof") continue;
    const levels = list.map((p) => (!p ? 0 : p.houses === 5 ? top + 1 : p.houses));
    if (after.rules.evenBuild && Math.max(...levels) - Math.min(...levels) > 1) bad("ungleichmäßig gebaut");
    if (Math.max(...levels) > 0 && (list.some((p) => !p || p.mortgaged || p.owner !== list[0].owner))) bad("Gebäude in unvollständiger oder beliehener Gruppe");
  }
  const flow = {};
  let between = 0;
  let pot = before.pot;
  for (const e of events) {
    if (e.t !== "money") continue;
    flow[e.pid] = (flow[e.pid] || 0) + e.delta;
    if (after.players[e.other]) between += e.delta;
    else if (e.other === "pot") pot -= e.delta;
    else if (e.other !== "bank") bad("Geld ohne Gegenseite");
  }
  if (between !== 0 || pot !== after.pot) bad("Geldfluss geht nicht auf");
  for (const pid of after.order) {
    const { money } = after.players[pid];
    if (!Number.isInteger(money) || money < 0) bad(`Geld ${money}`);
    if (money !== before.players[pid].money + (flow[pid] || 0)) bad("Geld nicht durch Ereignisse erklärt");
  }
  for (const deck of ["chance", "chest"]) {
    const held = after.order.reduce((n, pid) => n + after.players[pid].jailCards.filter((d) => d === deck).length, 0);
    const shown = after.card && after.card.deck === deck ? 1 : 0;
    if (after.decks[deck].length + held + shown !== CARDS[deck].length || new Set(after.decks[deck]).size !== after.decks[deck].length) bad("Kartenstapel");
  }
  const waits = waitingFor(after);
  const pairs = after.trades.map((t) => [t.from, t.to].sort().join());
  if (new Set(pairs).size !== pairs.length || after.trades.some((t) => after.players[t.from].out || after.players[t.to].out || (after.phase === "over"))) bad("Angebote");
  if (after.missions && (after.missions.open.length > 3 || after.missions.open.some((id) => !MISSIONS[id] || after.missions.done[id]))) bad("Aufträge");
  if ((after.phase === "over") !== (waits.length === 0)) bad("waitingFor");
  for (const pid of waits) if (legal(after, pid).length < 2) bad(`${pid} kann nichts tun`);
  if ((after.phase === "debt") !== (after.debt !== null) || (after.phase === "auction") !== (after.auction !== null) || (after.phase === "card" ? !after.card : after.card && after.after !== "card")) bad("Phase passt nicht zum Zustand");
  if (after.phase === "over" && new Set(after.order.map((pid) => after.players[pid].rank)).size !== after.order.length) bad("Rangliste");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(after)), after);
}

function step(s, pid, action, label) {
  const text = JSON.stringify(s);
  const result = act(s, pid, action);
  if (JSON.stringify(s) !== text) throw new Error(`${label}: Eingabe verändert`);
  check(s, result.state, result.events, `${label} ${JSON.stringify(action)}`);
  return result.state;
}

function rulesFor(n) {
  return { auction: n % 5 !== 1, freeParkingPot: n % 3 === 1, doubleOnGo: n % 4 === 1, evenBuild: n % 7 !== 1, speed: n % 6 === 1 ? "kurz" : "normal",
    market: n % 2 === 0, missions: n % 4 < 2, projects: n % 3 !== 0 };
}

// Wer als Nächstes handelt: zuerst wer ein Angebot beantworten kann, sonst wer am Zug ist.
const nextUp = (s) => (s.trades.length ? s.trades[0].to : waitingFor(s)[0]);

function botGame(seed, bots, rules) {
  let s = createGame({ players: bots.map((bot, i) => ({ id: `p${i}`, name: `P${i}`, bot })), rules, seed });
  let actions = 0;
  while (s.phase !== "over") {
    const pid = nextUp(s);
    s = step(s, pid, chooseAction(s, pid), `Bots ${seed} Zug ${s.turn}`);
    actions += 1;
    if (actions > 12000) throw new Error(`Partie ${seed} endet nicht (${bots})`);
  }
  return s;
}

function lottery(seed) {
  let x = seed + 1;
  return (n) => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return Math.floor((x / 4294967296) * n); };
}

const JUNK = [null, undefined, NaN, -1, 1e99, 1.5, "", "5", "__proto__", [], [1, 1], {}, { money: -5 }, { props: [3, 3] }, { props: [NaN] }, { jailCards: 9 }, true, 0, 7, 35, 36, { 1: 3, 3: 3 }, { 4: true }];

function randomGame(seed) {
  const pick = lottery(seed);
  const any = (list) => list[pick(list.length)];
  const kinds = ["leicht", "mittel", "schwer"];
  let s = createGame({ players: people(2 + pick(5)).map((p) => ({ ...p, bot: any(kinds) })), rules: { ...rulesFor(seed), startMoney: any([300, 1600, 3000]) }, seed });
  const types = ["roll", "payJail", "useJailCard", "buy", "decline", "bid", "pass", "ackCard", "build", "sell", "mortgage", "unmortgage", "offerTrade", "acceptTrade", "rejectTrade", "cancelTrade", "payDebt", "bankrupt", "endTurn", "manage"];
  let actions = 0;
  while (s.phase !== "over" && actions < 700) {
    actions += 1;
    const pid = pick(4) ? any(waitingFor(s)) : any(s.order);
    if (pick(8) === 0) {
      // Müll von außen: entweder sauber abgelehnt oder eine zufällig gültige Aktion.
      const junk = { type: any(types), space: any(JUNK), amount: any(JUNK), id: any(JUNK), levels: any(JUNK), loans: any(JUNK), to: any([...s.order, ...JUNK]), give: any(JUNK), take: any(JUNK) };
      try { act(s, pid, junk); } catch (error) { if (!error.code) throw error; }
    }
    if (pick(40) === 0) for (const entry of legal(s, pid)) if (entry.type !== "offerTrade") act(s, pid, entry);
    let options = legal(s, pid).filter((entry) => entry.type !== "resign" || pick(150) === 0);
    if (!options.length) continue;
    let action = any(options);
    if (action.type === "bid") action = { type: "bid", amount: Math.min(action.max, action.min + pick(120)) };
    if (action.type === "offerTrade") {
      const to = any(action.partners);
      const side = (who) => ({ money: pick(3) ? 0 : pick(s.players[who].money + 1), props: E.propsOf(s, who).filter(() => pick(4) === 0), jailCards: pick(s.players[who].jailCards.length + 1) });
      action = { type: "offerTrade", to, give: side(pid), take: side(to) };
      if (!E.checkTrade(s, pid, action).ok) { assert.throws(() => act(s, pid, action)); continue; }
    }
    if (pick(12) === 0) {
      // Zufälliger Bauplan: gelingt ganz oder ändert nichts
      const mine = E.propsOf(s, pid).filter(() => pick(2));
      const batch = { type: "manage", levels: Object.fromEntries(mine.map((i) => [i, pick(6)])), loans: Object.fromEntries(mine.filter(() => pick(3) === 0).map((i) => [i, pick(2) === 0])) };
      try { act(s, pid, batch); action = batch; } catch (error) { if (!error.code) throw error; }
    }
    s = step(s, pid, action, `Zufall ${seed}`);
  }
  // Aus jeder noch so wirren Lage müssen Bots die Partie zu Ende bringen.
  for (let n = 0; s.phase !== "over"; n += 1) {
    const pid = nextUp(s);
    s = step(s, pid, chooseAction(s, pid), `Zufall ${seed} danach`);
    if (n > 20000) throw new Error(`Zufallspartie ${seed} endet nicht`);
  }
  return s;
}

const LINEUPS = [["schwer", "mittel"], ["schwer", "leicht"], ["mittel", "leicht"], ["schwer", "mittel", "leicht"], ["schwer", "schwer", "mittel", "mittel"], ["schwer", "mittel", "leicht", "schwer", "mittel"], ["schwer", "mittel", "leicht", "schwer", "mittel", "leicht"]];

function simulate({ part, parts, games, from }) {
  const stats = {};
  for (let seed = from + part; seed < from + games; seed += parts) {
    if (seed % 3 === 2) {
      randomGame(seed);
      stats.zufall = (stats.zufall || 0) + 1;
      continue;
    }
    const lineup = LINEUPS[Math.floor(seed / 3) % LINEUPS.length];
    const shift = Math.floor(seed / 3 / LINEUPS.length) % lineup.length;
    const official = seed % 3 === 0;
    const s = botGame(seed, lineup.map((_, i) => lineup[(i + shift) % lineup.length]), official ? {} : rulesFor(seed));
    const key = `${official ? "klassisch" : "Zusatzregeln"}: ${lineup.join("/")}`;
    const entry = (stats[key] = stats[key] || { games: 0, turns: [], wins: {} });
    entry.games += 1;
    entry.turns.push(s.turn);
    const { bot } = s.players[s.winner];
    entry.wins[bot] = (entry.wins[bot] || 0) + 1;
    if (s.turn >= 1000) stats.stillstand = (stats.stillstand || 0) + 1;
  }
  return stats;
}

/* ---------- Start ---------- */

if (!isMainThread) {
  parentPort.postMessage(simulate(workerData));
} else {
  const [mode, count, start] = process.argv.slice(2);
  const from = Number(start) || 0;
  let failed = 0;
  if (mode !== "sim") {
    for (const [name, test] of Object.entries(tests)) {
      try {
        test();
        console.log(`ok      ${name}`);
      } catch (error) {
        failed += 1;
        console.log(`FEHLER  ${name}\n${error.stack.split("\n").slice(0, 14).join("\n")}`);
      }
    }
  }
  const games = Number(count) || 240;
  const parts = 4;
  const results = await Promise.allSettled(Array.from({ length: parts }, (_, part) => new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { part, parts, games, from } });
    worker.once("message", resolve);
    worker.once("error", reject);
  })));
  const total = {};
  for (const result of results) {
    if (result.status === "rejected") {
      failed += 1;
      console.log(`FEHLER  Simulation: ${result.reason.stack.split("\n").slice(0, 6).join("\n")}`);
      continue;
    }
    for (const [key, entry] of Object.entries(result.value)) {
      if (typeof entry === "number") { total[key] = (total[key] || 0) + entry; continue; }
      const sum = (total[key] = total[key] || { games: 0, turns: [], wins: {} });
      sum.games += entry.games;
      sum.turns.push(...entry.turns);
      for (const bot in entry.wins) sum.wins[bot] = (sum.wins[bot] || 0) + entry.wins[bot];
    }
  }
  for (const key of Object.keys(total).sort()) {
    const entry = total[key];
    if (typeof entry === "number") { console.log(`${key}: ${entry} Partien`); continue; }
    entry.turns.sort((a, b) => a - b);
    const wins = Object.entries(entry.wins).map(([bot, n]) => `${bot} ${Math.round((n / entry.games) * 100)} %`).join(", ");
    console.log(`${key}: ${entry.games} Partien, Siege ${wins}, Züge Median ${entry.turns[entry.turns.length >> 1]}, längste ${entry.turns.at(-1)}`);
  }
  console.log(failed ? `${failed} Fehler` : "Alles in Ordnung");
  process.exit(failed ? 1 : 0);
}
