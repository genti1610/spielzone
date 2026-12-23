// Tests für Mietkönig.
//   node docs/tests/mietkoenig.test.mjs              Regeln + kurze Simulation
//   node docs/tests/mietkoenig.test.mjs sim 900 1800 nur Simulation: 900 Partien ab Startwert 1800, auf 4 Worker verteilt
import assert from "node:assert/strict";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { SPACES, GROUPS, CARDS } from "../../js/games/mietkoenig/data.js";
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
const can = (s, pid, type) => legal(s, pid).filter((entry) => entry.type === type);

/* ---------- Regeln ---------- */

const tests = {
  "Brett und Karten vollständig"() {
    assert.equal(SPACES.length, 40);
    SPACES.forEach((space, i) => { assert.equal(space.i, i); assert.ok([...space.short].length <= 14); });
    assert.deepEqual(SPACES.filter((x) => x.price).map((x) => x.price), [60, 60, 200, 100, 100, 120, 140, 150, 140, 160, 200, 180, 180, 200, 220, 220, 240, 200, 260, 260, 150, 280, 300, 300, 320, 200, 350, 400]);
    for (const key in GROUPS) assert.ok(GROUPS[key].spaces.every((i) => SPACES[i].group === key));
    for (const deck of ["chance", "chest"]) assert.equal(new Set(CARDS[deck].map((c) => c.id)).size, 16);
  },
  "Kaufen, ablehnen, falsche Person und Phase"() {
    const s = game();
    denied(s, "b", "roll", "turn");
    denied(s, "a", "endTurn", "phase");
    const r = rolled(s, 1, 2).state;
    assert.equal(r.phase, "buy");
    denied(r, "a", "roll", "phase");
    const bought = run(r, ["a", "buy"]);
    assert.equal(bought.players.a.money, 1440);
    assert.equal(bought.phase, "end");
    assert.equal(run(bought, ["a", "endTurn"]).current, "b");
    r.players.a.money = 59;
    denied(r, "a", "buy", "money");
    assert.equal(can(r, "a", "buy").length, 0);
  },
  "Versteigerung: alle dürfen bieten, auch wer verzichtet hat"() {
    let s = run(rolled(game(), 1, 2).state, ["a", "decline"]);
    assert.deepEqual([...s.auction.active].sort(), ["a", "b", "c"]);
    assert.equal(s.auction.turn, "b");
    denied(s, "a", { type: "bid", amount: 20 }, "turn");
    denied(s, "b", { type: "bid", amount: 9 }, "bid-low");
    denied(s, "b", { type: "bid", amount: 1501 }, "money");
    for (const amount of [NaN, -5, 10.5, "20", Infinity, null, undefined, {}]) denied(s, "b", { type: "bid", amount });
    s = run(s, ["b", { type: "bid", amount: 10 }], ["c", "pass"], ["a", { type: "bid", amount: 30 }]);
    denied(s, "b", { type: "bid", amount: 30 }, "bid-low");
    s = run(s, ["b", "pass"]);
    assert.equal(s.props[3].owner, "a");
    assert.equal(s.players.a.money, 1470);
    assert.equal(s.phase, "end");
    s = run(rolled(game(), 1, 2).state, ["a", "decline"], ["b", "pass"], ["c", "pass"], ["a", "pass"]);
    assert.equal(s.props[3], undefined);
    assert.equal(run(rolled(game(3, { auction: false }), 1, 2).state, ["a", "decline"]).phase, "end");
  },
  "Miete: Grundmiete, doppelt bei ganzer Gruppe, Häuser, Hypothek"() {
    const s = game(3, {}, (x) => own(x, "b", [1]));
    assert.equal(rentFor(s, 1), 2);
    own(s, "b", [3]);
    assert.equal(rentFor(s, 1), 4);
    s.props[3].mortgaged = true;
    assert.equal(rentFor(s, 1), 4);
    assert.equal(rentFor(s, 3), 0);
    const r = rolled(s, 1, 2);
    assert.equal(r.state.players.a.money, 1500);
    s.props[3].mortgaged = false;
    houses(s, 3, 5);
    assert.equal(rolled(s, 1, 2).state.players.b.money, 1950);
  },
  "Bahnhöfe und Werke zählen beliehene mit"() {
    const s = game(3, {}, (x) => { own(x, "b", [5, 15, 25]); own(x, "b", [12]); });
    assert.equal(rentFor(s, 5), 100);
    s.props[15].mortgaged = true;
    assert.equal(rentFor(s, 5), 100);
    assert.equal(rentFor(s, 15), 0);
    assert.equal(rentFor(s, 12, 8), 32);
    own(s, "b", [28], { mortgaged: true });
    assert.equal(rentFor(s, 12, 8), 80);
    s.players.b.jail = 2;
    assert.equal(rolled(s, 2, 3).state.players.b.money, 1600, "Miete auch im Gefängnis");
  },
  "Los: Gehalt beim Überqueren, Hausregel doppelt beim Landen"() {
    const at = (pos, rules) => game(3, rules, (x) => { x.players.a.pos = pos; });
    assert.equal(rolled(at(39), 1, 3).state.players.a.money, 1700);
    assert.equal(rolled(at(37), 1, 2).state.players.a.money, 1700);
    assert.equal(rolled(at(37, { doubleOnGo: true }), 1, 2).state.players.a.money, 1900);
  },
  "Pasch: nochmal würfeln, dritter Pasch ins Gefängnis"() {
    let s = rolled(game(3, {}, (x) => { x.players.a.pos = 6; }), 2, 2).state;
    assert.equal(s.phase, "roll");
    assert.equal(s.canRollAgain, true);
    denied(s, "a", "endTurn", "phase");
    s.doubles = 2;
    const r = rolled(s, 3, 3);
    assert.equal(r.state.players.a.pos, 10);
    assert.equal(r.state.players.a.jail, 1);
    assert.equal(r.state.phase, "end");
    assert.ok(!r.events.some((e) => e.t === "move"));
  },
  "Gefängnis: zahlen, Freikarte, Pasch ohne Extrawurf, drei Versuche"() {
    const s = game(3, {}, (x) => { Object.assign(x.players.a, { pos: 10, jail: 1 }); });
    denied(s, "a", "useJailCard", "no-card");
    denied(game(), "a", "payJail", "not-jailed");
    const paid = run(s, ["a", "payJail"]);
    assert.deepEqual([paid.players.a.money, paid.players.a.jail, paid.phase], [1450, 0, "roll"]);
    const free = structuredClone(s);
    free.players.a.jailCards = ["chance"];
    free.decks.chance = free.decks.chance.filter((id) => id !== "c-frei");
    const used = run(free, ["a", "useJailCard"]);
    assert.equal(used.decks.chance.at(-1), "c-frei");
    assert.equal(used.players.a.jailCards.length, 0);
    const doubles = rolled(s, 5, 5).state;
    assert.deepEqual([doubles.players.a.pos, doubles.players.a.jail, doubles.phase, doubles.canRollAgain], [20, 0, "end", false]);
    let x = rolled(s, 1, 2).state;
    assert.deepEqual([x.players.a.jail, x.players.a.pos, x.phase], [2, 10, "end"]);
    x = structuredClone(s);
    x.players.a.jail = 3;
    const out = rolled(x, 4, 6 - 0).state;
    assert.deepEqual([out.players.a.pos, out.players.a.jail, out.players.a.money], [20, 0, 1450]);
    x.players.a.money = 20;
    own(x, "a", [1]);
    let broke = rolled(x, 4, 6).state;
    assert.deepEqual([broke.phase, broke.debt.amount, broke.players.a.pos], ["debt", 50, 10]);
    broke = run(broke, ["a", { type: "mortgage", space: 1 }], ["a", "payDebt"]);
    assert.deepEqual([broke.players.a.money, broke.players.a.pos, broke.phase], [0, 20, "end"]);
    const sent = rolled(game(3, {}, (g) => { g.players.a.pos = 27; }), 1, 2).state;
    assert.deepEqual([sent.players.a.pos, sent.players.a.jail, sent.players.a.money], [10, 1, 1500]);
  },
  "Karten: alle Wirkungen"() {
    const draw = (id, change = () => {}, pos = 5) => {
      const deck = id[0] === "c" ? "chance" : "chest";
      const s = game(3, {}, (x) => { x.players.a.pos = deck === "chance" ? pos : 0; topCard(x, deck, id); change(x); });
      const shown = rolled(s, 1, 1).state;
      assert.equal(shown.phase, "card");
      denied(shown, "a", "roll", "phase");
      return act(shown, "a", { type: "ackCard" });
    };
    const cash = (id, change) => draw(id, change).state.players.a.money;
    assert.equal(draw("c-goldknopf").state.players.a.pos, 39);
    assert.deepEqual([draw("c-los").state.players.a.pos, cash("c-los"), cash("k-los")], [0, 1700, 1700]);
    assert.deepEqual([draw("c-hafen").state.players.a.pos, cash("c-hafen")], [5, 1700]);
    assert.equal(draw("c-premiere").state.players.a.pos, 24);
    assert.equal(draw("c-flieder").state.players.a.pos, 11);
    assert.equal(draw("c-bahn1").state.phase, "buy");
    assert.equal(cash("c-bahn2", (x) => own(x, "b", [15])), 1450);
    assert.equal(cash("c-bahn2", (x) => own(x, "b", [15, 5])), 1400);
    const werk = draw("c-werk", (x) => own(x, "b", [12]));
    const dice = werk.events.find((e) => e.t === "dice").dice;
    assert.equal(werk.state.players.a.money, 1500 - 10 * (dice[0] + dice[1]));
    assert.equal(werk.state.canRollAgain, true, "Neuwurf ändert den Pasch nicht");
    assert.equal(cash("c-werk", (x) => own(x, "b", [12], { mortgaged: true })), 1500);
    assert.deepEqual([draw("c-zurueck").state.players.a.pos, cash("c-zurueck")], [4, 1300]);
    const back = draw("c-zurueck", (x) => { x.players.a.pos = 34; });
    assert.deepEqual([back.state.players.a.pos, back.state.phase, back.state.card.deck], [33, "card", "chest"]);
    for (const id of ["c-gefaengnis", "k-gefaengnis"]) assert.deepEqual([draw(id).state.players.a.jail, cash(id), draw(id).state.phase], [1, 1500, "end"]);
    for (const [id, delta] of [["c-dividende", 50], ["c-parkschein", -15], ["c-bausparen", 150], ["k-irrtum", 200], ["k-arzt", -50], ["k-flohmarkt", 50], ["k-urlaub", 100], ["k-steuer", 20], ["k-versicherung", 100], ["k-krankenhaus", -100], ["k-schule", -50], ["k-beratung", 25], ["k-kuerbis", 10], ["k-erbe", 100]]) assert.equal(cash(id), 1500 + delta, id);
    assert.deepEqual(Object.values(draw("c-vorsitz").state.players).map((p) => p.money), [1400, 1550, 1550]);
    assert.deepEqual(Object.values(draw("k-geburtstag").state.players).map((p) => p.money), [1520, 1490, 1490]);
    const built = (x) => { own(x, "a", [1, 3, 6, 8, 9]); houses(x, 1, 5); houses(x, 3, 4); };
    assert.equal(cash("c-renovieren", built), 1300);
    assert.equal(cash("k-strasse", built), 1500 - 115 - 160);
    const jail = draw("c-frei").state;
    assert.deepEqual([jail.players.a.jailCards, jail.decks.chance.length], [["chance"], 15]);
    assert.equal(draw("c-dividende").state.decks.chance.at(-1), "c-dividende");
  },
  "Steuern und Frei-Parken-Topf"() {
    assert.equal(rolled(game(), 1, 3).state.players.a.money, 1300);
    let s = rolled(game(3, { freeParkingPot: true }), 1, 3).state;
    assert.equal(s.pot, 200);
    s = run(s, ["a", "endTurn"]);
    s.players.b.pos = 13;
    s = rolled(s, 3, 4).state;
    assert.deepEqual([s.pot, s.players.b.money], [0, 1700]);
    assert.equal(rolled(game(3, {}, (x) => { x.players.a.pos = 35; }), 1, 2).state.players.a.money, 1400);
  },
  "Bauen: Gruppe, gleichmäßig, Hypothek, Geld, Hotel"() {
    const s = game(3, {}, (x) => own(x, "a", [6, 8]));
    const b = (space) => ({ type: "build", space });
    denied(s, "a", b(6), "group");
    own(s, "a", [9]);
    denied(s, "a", b(5), "owner");
    for (const space of [0, 7, 40, -1, 1.5, NaN, "6", null, undefined, [6], {}]) denied(s, "a", b(space));
    s.props[9].mortgaged = true;
    denied(s, "a", b(6), "group-mortgaged");
    s.props[9].mortgaged = false;
    let x = run(s, ["a", b(6)]);
    denied(x, "a", b(6), "even");
    x = run(x, ["a", b(8)], ["a", b(9)], ["a", b(6)]);
    assert.deepEqual([x.players.a.money, x.bank.houses, x.props[6].houses], [1300, 28, 2]);
    denied(x, "a", { type: "mortgage", space: 9 }, "buildings");
    denied(x, "a", { type: "sell", space: 8 }, "even-sell");
    for (const i of [6, 8, 9]) x.props[i].houses = 4;
    x.bank.houses = 20;
    x = run(x, ["a", b(6)]);
    assert.deepEqual([x.props[6].houses, x.bank.houses, x.bank.hotels], [5, 24, 11]);
    denied(x, "a", b(6), "full");
    x.players.a.money = 49;
    denied(x, "a", b(8), "money");
    const free = game(3, { evenBuild: false }, (g) => own(g, "a", [1, 3]));
    assert.equal(run(free, ["a", b(1)], ["a", b(1)], ["a", b(1)]).props[1].houses, 3);
  },
  "Bauen zwischen den Zügen, nicht während fremder Züge"() {
    const s = game(3, {}, (x) => { own(x, "b", [1, 3]); own(x, "a", [6]); });
    assert.equal(run(s, ["b", { type: "build", space: 1 }]).props[1].houses, 1);
    const mid = rolled(game(3, {}, (x) => { own(x, "b", [1, 3]); x.players.a.pos = 6; }), 2, 2).state;
    denied(mid, "b", { type: "build", space: 1 }, "turn");
    const buy = rolled(s, 2, 3).state;
    assert.equal(buy.phase, "buy");
    denied(buy, "b", { type: "build", space: 1 }, "turn");
    assert.equal(run(buy, ["a", { type: "mortgage", space: 6 }]).players.a.money, 1550, "vor dem Kauf beleihen");
  },
  "Häuserknappheit: Vorrat, Hotel-Rückbau"() {
    const s = game(3, {}, (x) => { own(x, "a", [6, 8, 9]); for (const i of [6, 8, 9]) houses(x, i, 5); own(x, "b", [1, 3]); x.bank.houses = 0; });
    denied(s, "b", { type: "build", space: 1 }, "no-houses");
    const entry = can(s, "a", "sell").find((e) => e.space === 6);
    assert.deepEqual([entry.refund, entry.changes], [375, { 6: 0, 8: 0, 9: 0 }]);
    s.bank.houses = 4;
    let x = run(s, ["a", { type: "sell", space: 6 }]);
    assert.deepEqual([x.props[6].houses, x.bank.houses, x.bank.hotels, x.players.a.money], [4, 0, 10, 1525]);
    s.bank.houses = 1;
    s.props[6].houses = 4;
    s.bank.hotels = 10;
    x = run(s, ["a", { type: "sell", space: 8 }]);
    // Nur fünf Häuser für drei Straßen: Die Gruppe fällt von 14 auf 5 Stufen.
    assert.deepEqual([x.props[6].houses, x.props[8].houses, x.props[9].houses, x.bank.houses, x.bank.hotels], [2, 1, 2, 0, 12]);
    assert.equal(x.players.a.money, 1500 + 9 * 25);
    const hotel = game(3, {}, (g) => { own(g, "a", [1, 3]); g.props[1].houses = 4; g.props[3].houses = 4; g.bank.hotels = 0; });
    denied(hotel, "a", { type: "build", space: 1 }, "no-hotels");
  },
  "Letztes Haus wird bei mehreren Interessenten versteigert"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 3]); own(x, "b", [6, 8, 9]); x.bank.houses = 1; });
    let x = run(s, ["a", { type: "build", space: 1 }]);
    assert.deepEqual([x.phase, x.auction.kind, x.auction.turn, x.auction.min], ["auction", "house", "b", 10]);
    denied(x, "c", { type: "bid", amount: 50 }, "turn");
    denied(x, "b", { type: "bid", amount: 60, space: 1 }, "bid-space");
    x = run(x, ["b", { type: "bid", amount: 60, space: 8 }], ["a", "pass"]);
    assert.deepEqual([x.props[8].houses, x.players.b.money, x.bank.houses, x.phase], [1, 1440, 0, "roll"]);
    x = run(s, ["a", { type: "build", space: 1 }], ["b", "pass"], ["a", { type: "bid", amount: 10 }]);
    assert.deepEqual([x.props[1].houses, x.players.a.money, x.phase], [1, 1490, "roll"]);
    s.players.b.money = 10;
    assert.equal(run(s, ["a", { type: "build", space: 1 }]).props[1].houses, 1, "ohne Konkurrenz normal bauen");
  },
  "Hypothek: aufnehmen, ablösen mit 10 %"() {
    const s = game(3, {}, (x) => own(x, "a", [12]));
    let x = run(s, ["a", { type: "mortgage", space: 12 }]);
    assert.equal(x.players.a.money, 1575);
    denied(x, "a", { type: "mortgage", space: 12 }, "mortgaged");
    denied(s, "a", { type: "unmortgage", space: 12 }, "not-mortgaged");
    denied(s, "b", { type: "mortgage", space: 12 }, "owner");
    assert.equal(run(x, ["a", { type: "unmortgage", space: 12 }]).players.a.money, 1492);
    x.players.a.money = 82;
    denied(x, "a", { type: "unmortgage", space: 12 }, "money");
  },
  "Handel: Ablauf, Zinsen auf beliehene Grundstücke, sofort ablösen"() {
    const s = game(3, {}, (x) => { own(x, "a", [1], { mortgaged: true }); own(x, "b", [39]); });
    const offer = { type: "offerTrade", to: "b", give: { money: 100, props: [1], jailCards: 0 }, take: { money: 0, props: [39], jailCards: 0 } };
    let x = run(s, ["a", offer]);
    assert.deepEqual(waitingFor(x), ["b"]);
    denied(x, "a", offer, "trade-open");
    denied(x, "a", { type: "acceptTrade", id: x.trade.id }, "turn");
    denied(x, "b", { type: "acceptTrade", id: 99 }, "trade-gone");
    const done = run(x, ["b", { type: "acceptTrade", id: x.trade.id }]);
    assert.deepEqual([done.props[1].owner, done.props[39].owner, done.players.a.money, done.players.b.money], ["b", "a", 1400, 1597]);
    assert.equal(run(done, ["b", { type: "unmortgage", space: 1 }]).players.b.money, 1567, "sofort: keine zweiten Zinsen");
    const later = rolled(done, 1, 3).state;
    assert.equal(run(later, ["b", { type: "unmortgage", space: 1 }]).players.b.money, 1597 - 33);
    assert.equal(run(x, ["b", { type: "rejectTrade", id: x.trade.id }]).trade, null);
    assert.equal(run(x, ["a", { type: "cancelTrade", id: x.trade.id }]).trade, null);
    const counter = act(x, "b", { type: "offerTrade", to: "a", give: { props: [39] }, take: { money: 700, props: [1] } });
    assert.ok(counter.events.some((e) => e.status === "counter"));
    assert.deepEqual([counter.state.trade.from, waitingFor(counter.state)], ["b", ["a"]]);
    denied(x, "c", { type: "offerTrade", to: "a", give: { money: 5 } }, "trade-open");
    assert.equal(rolled(x, 1, 3).state.trade, null, "Würfeln beendet offene Angebote");
  },
  "Handel: ungültige und feindliche Angebote"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 3]); own(x, "b", [6]); });
    const o = (give, take, to = "b") => ({ type: "offerTrade", to, give, take });
    denied(s, "a", o({}, {}), "trade-empty");
    denied(s, "a", o({ money: 1 }, {}, "a"), "trade-partner");
    for (const to of ["x", null, 5, "__proto__", "constructor", ["b"], {}]) denied(s, "a", o({ money: 1 }, {}, to), "trade-partner");
    denied(s, "a", o({ props: [6] }, {}), "trade-give");
    denied(s, "a", o({ props: [1] }, { props: [3] }), "trade-take");
    denied(s, "a", o({ jailCards: 1 }, {}), "trade-give");
    denied(s, "a", o({ money: 1501 }, {}), "trade-money");
    denied(s, "a", o({}, { money: 1501 }), "trade-money");
    for (const give of [{ money: -1 }, { money: NaN }, { money: 1.5 }, { money: "5" }, { money: Infinity }, { props: [1, 1] }, { props: ["1"] }, { props: [0] }, { props: [99] }, { props: "1" }, { props: { length: 1 } }, { props: Array(50).fill(1) }, { props: [, 1] }, { jailCards: -1 }, { jailCards: 3 }, [], "x", 7]) denied(s, "a", o(give, {}), "trade");
    houses(s, 1, 1);
    denied(s, "a", o({ props: [3] }, {}), "trade-buildings");
    let x = game();
    for (let n = 0; n < E.MAX_OFFERS; n += 1) {
      x = run(x, ["a", o({ money: 1 }, {})]);
      x = run(x, ["b", { type: "rejectTrade", id: x.trade.id }]);
    }
    denied(x, "a", o({ money: 1 }, {}), "trade-limit");
    const cards = game(3, {}, (g) => { g.players.a.jailCards = ["chest"]; g.decks.chest = g.decks.chest.filter((id) => id !== "k-frei"); });
    x = run(cards, ["a", o({ jailCards: 1 }, { money: 40 })]);
    x = run(x, ["b", { type: "acceptTrade", id: x.trade.id }]);
    assert.deepEqual([x.players.b.jailCards, x.players.a.money], [["chest"], 1540]);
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
    const s = game(3, {}, (x) => { own(x, "b", [37, 39]); own(x, "a", [6, 8, 9]); houses(x, 6, 1); x.players.a.money = 10; x.players.a.pos = 36; });
    let x = rolled(s, 1, 2).state;
    assert.deepEqual([x.phase, x.debt, x.players.a.money], ["debt", { pid: "a", amount: 100, to: "b", reason: "rent" }, 10]);
    denied(x, "a", "payDebt", "money");
    denied(x, "a", "bankrupt", "debt-open");
    denied(x, "a", { type: "build", space: 8 }, "phase");
    denied(x, "a", { type: "offerTrade", to: "b", give: { props: [8] }, take: { money: 1 } }, "trade-buildings");
    denied(x, "a", { type: "mortgage", space: 8 }, "buildings");
    const sale = run(x, ["a", { type: "sell", space: 6 }]);
    denied(sale, "a", { type: "offerTrade", to: "b", give: { props: [8] }, take: { money: 1 } }, "trade-debt");
    assert.equal(sale.players.a.money, 35);
    x = run(sale, ["a", { type: "offerTrade", to: "c", give: { props: [8] }, take: { money: 90 } }]);
    assert.deepEqual(waitingFor(x), ["c"]);
    x = run(x, ["c", { type: "acceptTrade", id: x.trade.id }], ["a", "payDebt"]);
    assert.deepEqual([x.players.a.money, x.players.b.money, x.phase], [25, 1600, "end"]);
  },
  "Bankrott an Spieler: Besitz, Hypotheken, Freikarten, halbe Häuser"() {
    const s = game(3, {}, (x) => {
      own(x, "b", [37, 39]); houses(x, 39, 5); houses(x, 37, 5);
      own(x, "a", [1, 3]); houses(x, 1, 2); houses(x, 3, 1);
      own(x, "a", [5], { mortgaged: true });
      Object.assign(x.players.a, { money: 10, pos: 36, jailCards: ["chance"] });
      x.decks.chance = x.decks.chance.filter((id) => id !== "c-frei");
    });
    const { state: x, events } = act(rolled(s, 1, 2).state, "a", { type: "bankrupt" });
    assert.deepEqual([x.players.a.out, x.players.a.rank, x.players.a.money, x.current, x.phase], [true, 3, 0, "b", "roll"]);
    assert.equal(x.players.b.money, 1500 + 10 + 75 - 10);
    assert.deepEqual([x.props[1], x.props[5].mortgaged, x.players.b.jailCards], [{ owner: "b", houses: 0, mortgaged: false }, true, ["chance"]]);
    assert.equal(x.bank.houses, 32);
    assert.equal(events.find((e) => e.t === "bankrupt").to, "b");
    denied(x, "a", "roll", "out");
    assert.deepEqual(legal(x, "a"), []);
  },
  "Bankrott an die Bank: alles unbeliehen versteigern"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 5], { mortgaged: true }); x.players.a.money = 10; });
    let x = run(rolled(s, 1, 3).state, ["a", "bankrupt"]);
    assert.deepEqual([x.phase, x.auction.space, x.auctionQueue, x.auction.turn], ["auction", 1, [5], "b"]);
    x = run(x, ["b", { type: "bid", amount: 15 }], ["c", "pass"]);
    assert.deepEqual([x.props[1], x.auction.space], [{ owner: "b", houses: 0, mortgaged: false }, 5]);
    x = run(x, [x.auction.turn, "pass"], ["bc".replace(x.auction.turn, ""), "pass"]);
    assert.deepEqual([x.phase, x.current, x.props[5]], ["roll", "b", undefined]);
  },
  "Mehrere Gläubiger teilen sich, was da ist"() {
    const s = game(4, {}, (x) => { x.players.a.pos = 5; x.players.a.money = 70; own(x, "a", [1], { mortgaged: true }); topCard(x, "chance", "c-vorsitz"); });
    let x = run(rolled(s, 1, 1).state, ["a", "ackCard"]);
    assert.deepEqual([x.phase, x.debt.to, x.players.a.money], ["debt", "c", 20]);
    x = run(x, ["a", "bankrupt"]);
    assert.deepEqual(["b", "c", "d"].map((pid) => x.players[pid].money), [1550, 1510, 1510]);
    assert.equal(x.auction.space, 1);
    const birthday = game(3, {}, (g) => { g.players.b.money = 5; own(g, "b", [1]); topCard(g, "chest", "k-geburtstag"); });
    x = run(rolled(birthday, 1, 1).state, ["a", "ackCard"]);
    assert.deepEqual([x.debt.pid, waitingFor(x), x.current], ["b", ["b"], "a"]);
    x = run(x, ["b", { type: "mortgage", space: 1 }], ["b", "payDebt"]);
    assert.deepEqual([x.players.a.money, x.phase, x.current], [1520, "roll", "a"]);
  },
  "Aufgeben jederzeit, auch mitten in Kauf, Karte und Versteigerung"() {
    assert.equal(run(game(2), ["b", "resign"]).winner, "a");
    let x = run(rolled(game(), 1, 2).state, ["a", "resign"]);
    assert.deepEqual([x.current, x.phase], ["b", "roll"]);
    x = run(rolled(game(), 1, 2).state, ["c", "resign"]);
    assert.deepEqual([x.current, x.phase], ["a", "buy"]);
    x = run(rolled(game(4), 1, 2).state, ["a", "decline"], ["b", { type: "bid", amount: 40 }], ["b", "resign"]);
    assert.deepEqual([x.auction.highBy, x.auction.min, x.auction.active.includes("b")], [null, 10, false]);
    const debt = game(3, {}, (g) => { own(g, "b", [37, 39]); g.players.a.money = 10; g.players.a.pos = 36; own(g, "a", [1]); });
    x = run(rolled(debt, 1, 2).state, ["a", "resign"]);
    assert.equal(x.props[1].owner, "b", "Aufgeben prellt keine Gläubiger");
    denied(run(game(2), ["b", "resign"]), "a", "roll", "over");
  },
  "Kurzspiel und Zeitlimit"() {
    const s = game(4, { speed: "kurz" });
    assert.equal(Object.keys(s.props).length, 8);
    for (const pid of s.order) assert.equal(netWorth(s, pid), 1500);
    const h = game(3, { speed: "kurz" }, (x) => { x.props = {}; own(x, "a", [1, 3]); houses(x, 1, 3); houses(x, 3, 3); });
    const x = run(h, ["a", { type: "build", space: 1 }]);
    assert.deepEqual([x.props[1].houses, x.bank.houses, x.bank.hotels], [5, 29, 11]);
    assert.equal(run(x, ["a", { type: "sell", space: 1 }]).props[1].houses, 3);
    let k = game(4, { speed: "kurz" }, (g) => { g.props = {}; for (const pid of "ab") g.players[pid].money = 10; g.players.d.money = 3000; });
    k = run(rolled(k, 1, 3).state, ["a", "bankrupt"]);
    k = run(rolled(k, 1, 3).state, ["b", "bankrupt"]);
    assert.deepEqual([k.phase, k.winner, k.players.c.rank, k.players.b.rank, k.players.a.rank], ["over", "d", 2, 3, 4]);
    const t = game(3, { timeLimitMin: 30 }, (g) => { own(g, "b", [39]); g.players.c.money = 1600; });
    const end = E.endByTime(t);
    assert.deepEqual([end.state.winner, end.state.players.c.rank, end.events.at(-1).reason], ["b", 2, "zeit"]);
    assert.deepEqual(waitingFor(end.state), []);
  },
  "Vermögen und Sicht der Mitspieler"() {
    const s = game(3, {}, (x) => { own(x, "a", [1, 3]); houses(x, 1, 5); own(x, "a", [5], { mortgaged: true }); });
    assert.equal(netWorth(s, "a"), 1500 + 120 + 250 + 100);
    const view = publicView(s);
    assert.ok(!("rng" in view) && !("decks" in view) && !("tradeMemo" in view));
    assert.deepEqual(legal(view, "a"), legal(s, "a"));
    denied(view, "a", "roll", "hidden");
    act(view, "a", { type: "sell", space: 1 });
    assert.equal(E.checkTrade(view, "a", null).ok, false);
    assert.equal(E.checkTrade(view, "a", { to: "b", give: { props: [5] }, take: { money: 5 } }).fees.b, 10);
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
    if (p.houses === 5) hotels += 1; else onBoard += p.houses;
  }
  if (onBoard + after.bank.houses !== 32 || hotels + after.bank.hotels !== 12 || after.bank.houses < 0 || after.bank.hotels < 0) bad("Häuservorrat");
  for (const key in GROUPS) {
    const list = GROUPS[key].spaces.map((i) => after.props[i]);
    const levels = list.map((p) => (!p ? 0 : p.houses === 5 ? top + 1 : p.houses));
    if (after.rules.evenBuild && Math.max(...levels) - Math.min(...levels) > 1) bad("ungleichmäßig gebaut");
    if (Math.max(...levels) > 0 && (list.some((p) => !p || p.mortgaged || p.owner !== list[0].owner) || key === "werk" || key === "bahnhof")) bad("Häuser in unvollständiger oder beliehener Gruppe");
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
    if (after.decks[deck].length + held + shown !== 16 || new Set(after.decks[deck]).size !== after.decks[deck].length) bad("Kartenstapel");
  }
  const waits = waitingFor(after);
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
  return { auction: n % 5 !== 1, freeParkingPot: n % 3 === 1, doubleOnGo: n % 4 === 1, evenBuild: n % 7 !== 1, speed: n % 6 === 1 ? "kurz" : "normal" };
}

function botGame(seed, bots, rules) {
  let s = createGame({ players: bots.map((bot, i) => ({ id: `p${i}`, name: `P${i}`, bot })), rules, seed });
  let actions = 0;
  while (s.phase !== "over") {
    const [pid] = waitingFor(s);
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

const JUNK = [null, undefined, NaN, -1, 1e99, 1.5, "", "5", "__proto__", [], [1, 1], {}, { money: -5 }, { props: [3, 3] }, { props: [NaN] }, { jailCards: 9 }, true, 0, 7, 39, 40];

function randomGame(seed) {
  const pick = lottery(seed);
  const any = (list) => list[pick(list.length)];
  const kinds = ["leicht", "mittel", "schwer"];
  let s = createGame({ players: people(2 + pick(5)).map((p) => ({ ...p, bot: any(kinds) })), rules: { ...rulesFor(seed), startMoney: any([300, 1500, 3000]) }, seed });
  const types = ["roll", "payJail", "useJailCard", "buy", "decline", "bid", "pass", "ackCard", "build", "sell", "mortgage", "unmortgage", "offerTrade", "acceptTrade", "rejectTrade", "cancelTrade", "payDebt", "bankrupt", "endTurn"];
  let actions = 0;
  while (s.phase !== "over" && actions < 700) {
    actions += 1;
    const pid = pick(4) ? any(waitingFor(s)) : any(s.order);
    if (pick(8) === 0) {
      // Müll von außen: entweder sauber abgelehnt oder eine zufällig gültige Aktion.
      const junk = { type: any(types), space: any(JUNK), amount: any(JUNK), id: any(JUNK), to: any([...s.order, ...JUNK]), give: any(JUNK), take: any(JUNK) };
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
    s = step(s, pid, action, `Zufall ${seed}`);
  }
  // Aus jeder noch so wirren Lage müssen Bots die Partie zu Ende bringen.
  for (let n = 0; s.phase !== "over"; n += 1) {
    const [pid] = waitingFor(s);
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
    const key = `${official ? "offiziell" : "Hausregeln"}: ${lineup.join("/")}`;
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
