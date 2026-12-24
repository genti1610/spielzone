// Computergegner für Skyline Tycoon. chooseAction() ist rein und nutzt nur, was auch am Tisch offen liegt.
//   leicht  kauft fast alles, baut ohne Rücklage, beurteilt Tauschgeschäfte nur nach dem aufgedruckten Preis
//   mittel  hält Reserve, baut auf vollständigen Gruppen, kennt den Wert des letzten fehlenden Grundstücks
//   schwer  rechnet mit Landehäufigkeit, Mietertrag und Gebäudevorrat, bietet bis zum echten Wert und fädelt Tausch ein
import { SPACES, SIZE, GROUPS } from "./data.js";
import { legal, checkTrade, groupOwned, loanFee, maxRaise, propsOf, rentFor, taxFor, tradesTo, BID_STEP } from "./engine.js";

// Wie oft ein Zug auf dem Feld endet, in Prozent (Amtsstube, Karten und Pasch eingerechnet).
const VISITS = [
  2.83, 2.88, 2.5, 2.54, 2.71, 2.49, 2.47, 2.65, 2.44, 6.33, 2.38, 2.56, 3.01, 2.75, 2.77, 3.0, 3.05, 3.07,
  2.96, 2.98, 2.83, 3.3, 3.07, 2.69, 2.75, 2.81, 3.24, 0.0, 2.89, 2.8, 2.86, 2.59, 2.49, 2.44, 2.5, 2.39,
];
const isStreet = (i) => SPACES[i].type === "street";
const STREET_GROUPS = Object.keys(GROUPS).filter((key) => isStreet(GROUPS[key].spaces[0]));

const rivalsOf = (s, me) => s.order.filter((pid) => pid !== me && !s.players[pid].out);
const sum = (list, fn) => list.reduce((total, item) => total + fn(item), 0);
const topLevel = (s) => (s.rules.speed === "kurz" ? 3 : 4);
const levelOf = (s, i) => (s.props[i].houses === 5 ? topLevel(s) + 1 : s.props[i].houses);
const rentAt = (s, i, level) => SPACES[i].rent[level > topLevel(s) ? 5 : level] * (level === 0 ? 2 : 1);

// Kleiner fester Zufall aus dem offenen Spielstand, damit "leicht" nicht völlig berechenbar ist.
function whim(s, me, salt) {
  let hash = 7 + salt * 31 + s.turn * 131 + s.players[me].money * 17;
  for (const char of me) hash = (hash * 33 + char.charCodeAt(0)) % 1000003;
  return (hash % 1000) / 1000;
}

/* ---------- Bewertung für "schwer" ---------- */

// Vermögen in Geld ausgedrückt: Bargeld, Grundstücke und der Mietertrag, den der Besitz noch bringen kann.
function position(s, me) {
  const player = s.players[me];
  const rivals = rivalsOf(s, me).length || 1;
  const visits = 0.0118 * rivals * (38 / Math.sqrt(rivals)); // erwartete Besuche je Prozentpunkt über die Restpartie
  let value = player.money + player.jailCards.length * 35;
  if (player.money < 150) value -= (150 - player.money) * 0.6;
  let budget = Math.max(0, player.money - 80) + 350;
  const full = [];
  for (const i of propsOf(s, me)) {
    const prop = s.props[i];
    const space = SPACES[i];
    value += space.price * (prop.mortgaged ? 0.38 : 0.8);
    if (space.type !== "street") {
      if (!prop.mortgaged) value += visits * VISITS[i] * rentFor(s, i, 7) * 0.8 + (prop.houses ? space.house * 0.5 : 0);
    } else if (!groupOwned(s, me, space.group)) {
      value += visits * VISITS[i] * space.rent[0];
      const { spaces } = GROUPS[space.group];
      const mine = spaces.filter((n) => s.props[n] && s.props[n].owner === me).length;
      if (mine === spaces.length - 1) value += space.price * 0.25;
    } else if (!full.includes(space.group)) full.push(space.group);
  }
  const plans = full.map((group) => {
    const { spaces } = GROUPS[group];
    const cost = SPACES[spaces[0]].house * spaces.length;
    const now = Math.floor(sum(spaces, (i) => levelOf(s, i)) / spaces.length);
    const income = (level) => visits * sum(spaces, (i) => VISITS[i] * rentAt(s, i, level));
    return { cost, now, income, rate: income(3) / cost, lift: sum(spaces, (i) => (s.props[i].mortgaged ? SPACES[i].mortgage * 1.1 : 0)) };
  }).sort((a, b) => b.rate - a.rate);
  for (const { cost, now, income, lift } of plans) {
    let best = income(now) * (lift ? 0.4 : 1);
    let spent = 0;
    for (let level = now + 1; level <= topLevel(s); level += 1) {
      const price = (level - now) * cost + lift;
      if (price > budget) break;
      if (income(level) - price > best) {
        best = income(level) - price;
        spent = price;
      }
    }
    budget -= spent;
    value += best + now * cost * 0.5;
  }
  return value;
}

function sketch(s) {
  const players = {};
  for (const pid of s.order) players[pid] = { ...s.players[pid], jailCards: [...s.players[pid].jailCards] };
  const props = {};
  for (const key in s.props) props[key] = { ...s.props[key] };
  return { order: s.order, rules: s.rules, market: null, players, props };
}

function afterTrade(s, from, to, give, take) {
  const h = sketch(s);
  const move = (a, b, side) => {
    h.players[a].money -= side.money;
    h.players[b].money += side.money;
    for (const i of side.props) {
      h.props[i].owner = b;
      if (h.props[i].mortgaged) h.players[b].money -= loanFee(i);
    }
    h.players[b].jailCards.push(...h.players[a].jailCards.splice(0, side.jailCards));
  };
  move(from, to, give);
  move(to, from, take);
  return h;
}

// Wie sehr es schadet, wenn die andere Seite gewinnt: zu zweit fast eins zu eins.
const envy = (s, me) => [0.85, 0.85, 0.45, 0.3, 0.25, 0.2][rivalsOf(s, me).length];

// Der Ist-Zustand wird beim Suchen dutzendfach gebraucht, deshalb je Zustand nur einmal berechnet.
const known = new WeakMap();
function standing(s, pid) {
  if (!known.has(s)) known.set(s, {});
  const cache = known.get(s);
  if (cache[pid] === undefined) cache[pid] = position(s, pid);
  return cache[pid];
}

function tradeScore(s, me, other, give, take) {
  const h = afterTrade(s, me, other, give, take);
  const mine = position(h, me) - standing(s, me);
  const theirs = position(h, other) - standing(s, other);
  return { score: mine - envy(s, me) * Math.max(0, theirs), mine, theirs };
}

/* ---------- Bewertung für "mittel" ---------- */

function simpleValue(s, owner, i) {
  const space = SPACES[i];
  const others = GROUPS[space.group].spaces.filter((n) => n !== i);
  const mine = others.filter((n) => s.props[n] && s.props[n].owner === owner).length;
  const base = s.props[i] && s.props[i].mortgaged ? space.price / 2 : space.price;
  if (space.type === "station") return base + mine * 50;
  if (mine === others.length) return base + (space.type === "utility" ? 50 : space.price * 1.1);
  return base + (mine ? space.price * 0.2 : 0);
}

function simpleScore(s, me, other, give, take) {
  const h = afterTrade(s, me, other, give, take);
  const worth = (state, pid, list) => sum(list, (i) => simpleValue(state, pid, i));
  const gain = worth(h, me, take.props) + take.money + take.jailCards * 40;
  const loss = worth(s, me, give.props) + give.money + give.jailCards * 40;
  const completes = (pid, list) => list.some((i) => SPACES[i].type === "street" && groupOwned(h, pid, SPACES[i].group));
  const danger = completes(other, give.props) && !completes(me, take.props) ? 250 : 0;
  return gain - loss - danger;
}

/* ---------- Handel ---------- */

const NOTHING = { money: 0, props: [], jailCards: 0 };

function wantsTrade(s, me, kind, other, give, take) {
  if (s.players[me].money - give.money + take.money < 0) return false;
  if (kind === "schwer") return tradeScore(s, me, other, give, take).score > 15;
  if (kind === "mittel") return simpleScore(s, me, other, give, take) > 10;
  return faceValue(s, take) > faceValue(s, give) * 1.1;
}

const faceValue = (s, side) =>
  side.money + side.jailCards * 50 + sum(side.props, (i) => (s.props[i].mortgaged ? SPACES[i].mortgage : SPACES[i].price));

// Schätzt, ob die andere Seite zusagt. Menschen gelten als so gewieft wie der stärkste Bot und zählen auch den Preis nach.
function likely(s, other, me, give, take) {
  const { bot } = s.players[other];
  if (bot === "leicht") return faceValue(s, take) > faceValue(s, give) * 1.1;
  if (bot !== "schwer" && simpleScore(s, other, me, give, take) < 12) return false;
  return bot === "mittel" || tradeScore(s, other, me, give, take).score >= 30;
}

function answerTrade(s, me, kind, can, trade) {
  const accept = (can.acceptTrade || []).find((entry) => entry.id === trade.id);
  // Aus meiner Sicht: ich gebe, was verlangt wird, und bekomme, was geboten wird.
  if (accept && wantsTrade(s, me, kind, trade.from, trade.take, trade.give)) return accept;
  // Menschen bekommen statt eines Neins möglichst eine Zahl, bei der es klappen würde.
  if (kind !== "leicht" && !s.players[trade.from].bot && can.offerTrade && (s.offers[me] || 0) < 4 && trade.take.props.length) {
    for (const extra of [25, 50, 100, 150, 200, 300, 400, 600]) {
      const paid = Math.min(extra, trade.take.money);
      const give = { ...trade.take, money: trade.take.money - paid };
      const take = { ...trade.give, money: trade.give.money + extra - paid };
      const offer = { type: "offerTrade", to: trade.from, give, take };
      if (!checkTrade(s, me, offer).ok) break;
      if (wantsTrade(s, me, kind, trade.from, give, take)) return offer;
    }
  }
  return can.rejectTrade.find((entry) => entry.id === trade.id);
}

// Schon abgelehnt? Dann erst nach einigen Runden wieder um dieselben Felder bitten, mit jedem Nein doppelt so lang.
function refused(s, me, to, props) {
  const no = (s.tradeMemo || []).filter(({ k }) => {
    const [from, target, , , , , take] = k.split("|");
    return from === me && target === to && take === props.join(".");
  });
  return no.length > 0 && s.turn - no[no.length - 1].turn < 4 * s.order.length * 2 ** (no.length - 1);
}

const freeProps = (s, pid) =>
  propsOf(s, pid).filter((i) => !isStreet(i) ? !s.props[i].houses : GROUPS[SPACES[i].group].spaces.every((n) => !s.props[n] || !s.props[n].houses));

function proposeTrade(s, me, kind) {
  if ((s.offers[me] || 0) >= (kind === "schwer" ? 2 : 1)) return null;
  if (kind === "leicht" && whim(s, me, 9) > 0.3) return null;
  const { money } = s.players[me];
  let best = null;
  for (const other of rivalsOf(s, me)) {
    if (s.trades.some((trade) => [trade.from, trade.to].includes(me) && [trade.from, trade.to].includes(other))) continue;
    const theirs = freeProps(s, other);
    for (const group of [...STREET_GROUPS, "bahnhof"]) {
      const { spaces } = GROUPS[group];
      const missing = spaces.filter((i) => !s.props[i] || s.props[i].owner !== me);
      if (!missing.length || missing.length === spaces.length) continue;
      let take = missing.filter((i) => theirs.includes(i));
      if (!take.length || (group !== "bahnhof" && take.length !== missing.length)) continue;
      if (group === "bahnhof") take = take.slice(0, 1);
      if (refused(s, me, other, take)) continue;
      const mine = freeProps(s, me).filter((i) => SPACES[i].group !== group && !groupOwned(s, me, SPACES[i].group));
      const swaps = kind === "leicht" ? [[]] : [[], ...mine.map((i) => [i]), ...(kind === "schwer" ? pairs(mine) : [])];
      for (const props of swaps) {
        const offer = priceOffer(s, me, kind, other, props, take, money);
        if (offer && (!best || offer.score > best.score)) best = offer;
      }
    }
  }
  return best && best.offer;
}

// Zwei Grundstücke zusammen bietet der Bot nur an, wenn sie aus einer Gruppe stammen (die andere Seite will sie ja nutzen).
function pairs(list) {
  const result = [];
  list.forEach((a, index) => {
    for (const b of list.slice(index + 1)) if (SPACES[a].group === SPACES[b].group) result.push([a, b]);
  });
  return result;
}

function priceOffer(s, me, kind, other, props, taken, money) {
  const build = (cash) => ({
    type: "offerTrade", to: other,
    give: { ...NOTHING, props, money: Math.max(0, cash) },
    take: { ...NOTHING, props: taken, money: Math.max(0, -cash) },
  });
  if (kind === "leicht") {
    const cash = Math.ceil((sum(taken, (i) => SPACES[i].price) * 1.25) / 10) * 10;
    const offer = build(cash);
    return money - cash >= 20 && checkTrade(s, me, offer).ok ? { offer, score: 1 } : null;
  }
  if (kind === "mittel") {
    for (const cash of [0, 50, 100, 200, 300, 400, 500, 600, 800]) {
      if (cash > money - 150) break;
      const offer = build(cash);
      const yes = s.players[other].bot === "leicht" ? likely(s, other, me, offer.take, offer.give) : simpleScore(s, other, me, offer.take, offer.give) >= 15;
      if (!yes) continue;
      const score = simpleScore(s, me, other, offer.give, offer.take) + 150; // für eine ganze Gruppe zahlt er auch drauf
      return score > 0 && checkTrade(s, me, offer).ok ? { offer, score } : null;
    }
    return null;
  }
  // Kleinster Betrag, bei dem auch die andere Seite deutlich gewinnt.
  const spare = Math.max(0, money - 100);
  for (const cash of [-300, -200, -100, 0, 50, 100, 150, 200, 300, 400, 500, 650, 800, 1000]) {
    if (cash > spare) break;
    if (-cash > s.players[other].money) continue;
    const offer = build(cash);
    if (!likely(s, other, me, offer.take, offer.give)) continue;
    const { score } = tradeScore(s, me, other, offer.give, offer.take);
    return score > 40 && checkTrade(s, me, offer).ok ? { offer, score } : null;
  }
  return null;
}

// Notverkauf: Reicht das eigene Geld nicht mehr, sucht der Bot jemanden, der ein Grundstück teurer abnimmt.
function rescueTrade(s, me, kind) {
  if (kind === "leicht" || (s.offers[me] || 0) >= 3) return null;
  const gap = s.debt.amount - maxRaise(s, me);
  let best = null;
  for (const other of rivalsOf(s, me)) {
    for (const i of freeProps(s, me)) {
      const cash = gap + (s.props[i].mortgaged ? 0 : SPACES[i].mortgage);
      const offer = { type: "offerTrade", to: other, give: { ...NOTHING, props: [i] }, take: { ...NOTHING, money: cash } };
      if (cash > s.players[other].money || refusedSale(s, me, other, i) || !checkTrade(s, me, offer).ok) continue;
      const gain = position(afterTrade(s, me, other, offer.give, offer.take), other) - position(s, other);
      if (gain > 20 && (!best || gain > best.gain)) best = { offer, gain };
    }
  }
  return best && best.offer;
}

const refusedSale = (s, me, to, i) =>
  (s.tradeMemo || []).some(({ k, turn }) => turn === s.turn && k.startsWith(`${me}|${to}|0|${i}|`));

/* ---------- Geld auftreiben ---------- */

// Was der nächste Wurf kosten kann: teuerste erreichbare Miete, gewichtet nach Wahrscheinlichkeit.
function danger(s, me) {
  let worst = 0;
  for (let steps = 2; steps <= 12; steps += 1) {
    const i = (s.players[me].pos + steps) % SIZE;
    const prop = s.props[i];
    if (SPACES[i].type === "tax") worst = Math.max(worst, taxFor(s, me, i) * 0.8);
    if (!prop || prop.owner === me) continue;
    const odds = (6 - Math.abs(7 - steps)) / 36;
    worst = Math.max(worst, rentFor(s, i, steps) * Math.min(1, odds * 7));
  }
  return worst;
}

function reserve(s, me, kind) {
  if (kind === "leicht") return 20;
  if (kind === "mittel") return 220;
  const developed = rivalsOf(s, me).some((pid) => propsOf(s, pid).some((i) => s.props[i].houses > 1));
  return Math.min(500, Math.max(developed ? 130 : 60, danger(s, me) * 0.6));
}

// Reihenfolge, in der sich der Bot von Einnahmen trennt: am wenigsten Mietverlust je Geldeinheit zuerst.
function raiseCash(s, me, kind, can) {
  const mortgages = can.mortgage || [];
  const sales = can.sell || [];
  if (kind === "leicht") return sales[0] || mortgages[0] || null;
  const lost = (entry) => {
    const { space, refund } = entry;
    if (entry.type === "sell" && !isStreet(space)) return (VISITS[space] * rentFor(s, space, 7) * 0.5 + refund * 0.35) / refund;
    if (entry.type === "sell") {
      const drop = sum(Object.keys(entry.changes).map(Number), (i) => {
        const level = entry.changes[i] === 5 ? topLevel(s) + 1 : entry.changes[i];
        return VISITS[i] * (rentFor(s, i, 7) - rentAt(s, i, level));
      });
      return (drop + refund * 0.35) / refund; // Gebäude kosten beim Wiederaufbau das Doppelte
    }
    const { group } = SPACES[space];
    const near = GROUPS[group].spaces.filter((i) => s.props[i] && s.props[i].owner === me).length;
    const whole = groupOwned(s, me, group) && isStreet(space);
    return (VISITS[space] * rentFor(s, space, 7) + (whole ? 400 : near > 1 ? 40 : 0)) / refund;
  };
  if (kind === "mittel" && mortgages.length) {
    const single = mortgages.filter((entry) => !groupOwned(s, me, SPACES[entry.space].group));
    if (single.length) return single.reduce((a, b) => (SPACES[b.space].price < SPACES[a.space].price ? b : a));
  }
  return [...mortgages, ...sales].reduce((best, entry) => (!best || lost(entry) < lost(best) ? entry : best), null);
}

/* ---------- Kaufen und Bieten ---------- */

function worthTo(s, me, i) {
  const h = sketch(s);
  h.props[i] = { owner: me, houses: 0, mortgaged: false };
  return position(h, me) - position(s, me);
}

function buyLimit(s, me, kind, i) {
  const space = SPACES[i];
  if (kind === "leicht") return space.price * (0.6 + whim(s, me, i) * 0.6);
  if (kind === "mittel") return simpleValue(s, me, i) * 0.9;
  let value = worthTo(s, me, i);
  // Einer anderen Person die letzte fehlende Straße wegzunehmen ist ebenfalls etwas wert.
  const block = Math.max(0, ...rivalsOf(s, me).map((pid) => worthTo(s, pid, i) - space.price * 1.3));
  value += block * envy(s, me) * 0.7;
  return Math.min(value * 0.8, space.price * 3.5);
}

function decideBuy(s, me, kind, can) {
  const player = s.players[me];
  const i = player.pos;
  const { price } = SPACES[i];
  const buy = can.buy && can.buy[0];
  if (kind === "leicht") return buy && whim(s, me, 3) > 0.08 ? buy : can.decline[0];
  const limit = buyLimit(s, me, kind, i);
  if (kind === "mittel") {
    const key = limit > price * 1.4;
    return buy && (key || player.money - price >= 60) ? buy : can.decline[0];
  }
  if (limit < price * 0.5) return can.decline[0];
  if (buy) return buy;
  // Fehlt nur wenig, lohnt sich eine Hypothek auf Unwichtiges.
  const spare = (can.mortgage || []).filter((entry) => !groupOwned(s, me, SPACES[entry.space].group));
  if (player.money + sum(spare, (entry) => entry.refund) >= price + 20 && limit > price * 1.15) {
    return raiseCash(s, me, kind, { mortgage: spare });
  }
  return can.decline[0];
}

function decideBid(s, me, kind, can) {
  const { auction } = s;
  const player = s.players[me];
  const bid = can.bid && can.bid[0];
  if (!bid) return can.pass[0];
  let limit;
  let spot;
  if (auction.kind === "space") {
    limit = buyLimit(s, me, kind, auction.space);
    const keep = kind === "leicht" ? 0 : kind === "mittel" ? 100 : limit > SPACES[auction.space].price * 1.3 ? 10 : 50;
    limit = Math.min(limit, player.money - keep);
  } else {
    spot = bid.space;
    const { house } = SPACES[spot];
    limit = Math.min(house * { leicht: 1, mittel: 1.3, schwer: 2.2 }[kind], player.money - (kind === "leicht" ? 0 : 60));
  }
  // Wer selbst bauen wollte, bietet wenigstens das Anfangsgebot.
  if (auction.by === me && auction.kind !== "space") limit = Math.max(limit, bid.min);
  limit = Math.floor(limit);
  if (limit < bid.min) return can.pass[0];
  const step = kind === "schwer" ? BID_STEP : BID_STEP * 2;
  const jump = auction.high === 0 && kind !== "leicht" ? Math.floor(limit * 0.3) : auction.high + step;
  const amount = Math.max(bid.min, Math.min(limit, jump));
  return spot === undefined ? { type: "bid", amount } : { type: "bid", amount, space: spot };
}

/* ---------- Bauen und Verwalten ---------- */

function decideBuild(s, me, kind, can) {
  const builds = can.build || [];
  if (!builds.length) return null;
  const { money } = s.players[me];
  const keep = reserve(s, me, kind);
  const payable = builds.filter((entry) => money - entry.cost >= keep);
  if (!payable.length) return null;
  if (kind === "leicht") return whim(s, me, 5) > 0.35 ? payable[Math.floor(whim(s, me, 6) * payable.length)] : null;
  if (kind === "mittel") return payable.reduce((a, b) => (SPACES[b.space].price > SPACES[a.space].price ? b : a));
  const rivalNeeds = rivalsOf(s, me).some((pid) => STREET_GROUPS.some((group) => groupOwned(s, pid, group)));
  // Beim Ausbau von Bahnhöfen und Stadtwerken verdoppelt sich die Miete, die Differenz ist also die jetzige Miete.
  const rate = ({ space, houses, cost }) => (VISITS[space] * (isStreet(space) ? SPACES[space].rent[houses] - rentFor(s, space, 7) : rentFor(s, space, 7))) / cost;
  let best = null;
  for (const entry of payable) {
    // Vier Häuser stehen lassen, solange das anderen den Nachschub abdreht.
    if (entry.houses === 5 && rivalNeeds && s.bank.houses < 8 && money < 1500) continue;
    const level = levelOf(s, entry.space);
    if (!isStreet(entry.space) && (rate(entry) < 1.1 || money - entry.cost < keep + 200)) continue;
    if (level >= 3 && money - entry.cost < keep + 150) continue;
    if (!best || rate(entry) > rate(best)) best = entry;
  }
  return best;
}

function manage(s, me, kind, can) {
  const { money } = s.players[me];
  const building = decideBuild(s, me, kind, can);
  if (building) return building;

  if (kind === "schwer") {
    // Unwichtiges beleihen, um eine eigene Gruppe rasch auf drei Häuser zu bringen.
    const next = (can.build || []).filter((entry) => isStreet(entry.space)).concat(openBuilds(s, me)).find((entry) => levelOf(s, entry.space) < 3);
    const keep = reserve(s, me, kind);
    if (next && money - next.cost < keep) {
      const spare = (can.mortgage || []).filter(({ space }) => !groupOwned(s, me, SPACES[space].group)
        && !(SPACES[space].type === "station" && rentFor(s, space, 7) >= 100));
      if (money + sum(spare, (entry) => entry.refund) - next.cost >= keep) return raiseCash(s, me, kind, { mortgage: spare });
    }
  }

  if (can.offerTrade && s.current === me && s.phase !== "debt") {
    const offer = proposeTrade(s, me, kind);
    if (offer) return offer;
  }

  const lifts = can.unmortgage || [];
  if (lifts.length && kind !== "leicht") {
    const urgent = lifts.find((entry) => isStreet(entry.space) && groupOwned(s, me, SPACES[entry.space].group));
    if (urgent && money - urgent.cost >= reserve(s, me, kind)) return urgent;
    const rich = lifts.reduce((a, b) => (rentLifted(s, b.space) / b.cost > rentLifted(s, a.space) / a.cost ? b : a));
    if (money - rich.cost >= reserve(s, me, kind) + 350) return rich;
  } else if (lifts.length && money > 900) return lifts[0];
  return null;
}

const rentLifted = (s, i) => rentFor({ ...s, props: { ...s.props, [i]: { ...s.props[i], mortgaged: false } } }, i, 7) * VISITS[i];

// Eigene Bauplätze, für die nur das Bargeld fehlt.
function openBuilds(s, me) {
  if (!s.bank.houses) return [];
  const result = [];
  for (const group of STREET_GROUPS) {
    const { spaces } = GROUPS[group];
    if (!groupOwned(s, me, group) || spaces.some((i) => s.props[i].mortgaged)) continue;
    const low = spaces.reduce((a, b) => (levelOf(s, b) < levelOf(s, a) ? b : a));
    result.push({ space: low, cost: SPACES[low].house });
  }
  return result.sort((a, b) => VISITS[b.space] * SPACES[b.space].rent[3] / b.cost - VISITS[a.space] * SPACES[a.space].rent[3] / a.cost);
}

function decideJail(s, me, kind, can) {
  const wayOut = (can.useJailCard || can.payJail || [])[0];
  if (!wayOut || kind === "leicht") return (can.useJailCard || can.roll)[0];
  const free = SPACES.filter((space) => space.price && !s.props[space.i]).length;
  if (kind === "mittel") return free > 8 && s.players[me].money > 300 ? wayOut : can.roll[0];
  // Solange es etwas zu kaufen gibt, raus. Später ist die Zelle der sicherste Platz auf dem Brett.
  const threat = sum(rivalsOf(s, me), (pid) => sum(propsOf(s, pid), (i) => (s.props[i].houses ? VISITS[i] * rentFor(s, i, 7) : 0)));
  return (free > 5 && threat < 2500) || threat < 800 ? wayOut : can.roll[0];
}

/* ---------- Einstieg ---------- */

export function chooseAction(state, playerId) {
  const s = state;
  const kind = s.players[playerId].bot || "mittel";
  const can = {};
  for (const entry of legal(s, playerId)) (can[entry.type] = can[entry.type] || []).push(entry);

  const [trade] = tradesTo(s, playerId);
  if (trade) return answerTrade(s, playerId, kind, can, trade);
  if (can.ackCard) return can.ackCard[0];
  if (can.pass) return decideBid(s, playerId, kind, can);
  if (can.decline) return decideBuy(s, playerId, kind, can);
  if (s.phase === "debt" && s.debt.pid === playerId) {
    if (can.payDebt) return can.payDebt[0];
    if (can.bankrupt) return (can.offerTrade && rescueTrade(s, playerId, kind)) || can.bankrupt[0];
    return raiseCash(s, playerId, kind, can);
  }
  if (can.roll || can.endTurn) {
    const step = manage(s, playerId, kind, can);
    if (step) return step;
    if (can.roll) return s.players[playerId].jail ? decideJail(s, playerId, kind, can) : can.roll[0];
    return can.endTurn[0];
  }
  return (can.resign && can.resign[0]) || null;
}
