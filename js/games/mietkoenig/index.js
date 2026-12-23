// Mietkönig: Einbau ins Portal, Ablauf, Eingaben, Speichern und Online-Spiel.
// Der Rechner (lokal oder der Host) hält den echten Stand T und rechnet mit engine.act. Alle anderen bekommen
// Ereignisse plus Stand. S ist der gezeigte Stand, er läuft den Ereignissen beim Abspielen hinterher.
import { SPACES, TOKENS, COLORS } from './data.js';
import { createGame, act, legal, waitingFor, publicView, netWorth, checkTrade, endByTime, propsOf, DEFAULT_RULES } from './engine.js';
import { chooseAction } from './bot.js';
import { CSS } from './ui.css.js';
import * as ui from './ui.js';

const SPEICHER = 'mietkoenig_partie';
const RUNDE = 'mietkoenig_runde';
const OPTIONEN = 'mietkoenig_einstellungen';
const TEMPO = { gemuetlich: 0.65, normal: 1, schnell: 2.2, sofort: 40 };
const BOTNAMEN = ['Kaja', 'Ole', 'Frieda', 'Mats', 'Jette', 'Emil'];
const WEG_FRIST = 20000; // so lange wartet der Tisch auf eine getrennte Person
const GEBOT_FRIST = 25000;
const AKTIONEN = new Set(['roll', 'payJail', 'useJailCard', 'buy', 'decline', 'bid', 'pass', 'ackCard', 'build', 'sell', 'mortgage', 'unmortgage', 'offerTrade', 'acceptTrade', 'rejectTrade', 'cancelTrade', 'payDebt', 'bankrupt', 'endTurn', 'resign']);
const OHNE_VERSION = new Set(['bid', 'offerTrade', 'acceptTrade', 'rejectTrade', 'cancelTrade', 'resign']); // prüft die Engine selbst

// Haltezeit nach einem Ereignis, damit man es lesen kann (ms bei normalem Tempo)
const HALT = { dice: 350, move: 260, jump: 200, rent: 750, tax: 750, buy: 500, build: 380, sell: 260, mortgage: 260, jail: 450, auctionStart: 900, bid: 420, pass: 260, auctionEnd: 1100, trade: 650, bankrupt: 1700, turn: 260, over: 900 };
const DENKEN = { roll: 450, buy: 650, decline: 650, bid: 520, pass: 420, endTurn: 260, build: 320, offerTrade: 700, acceptTrade: 900, rejectTrade: 900, payDebt: 700 };

const lesen = (lager, key) => { try { return JSON.parse(lager().getItem(key)); } catch { return null; } };
const schreiben = (lager, key, wert) => { try { if (wert === null) lager().removeItem(key); else lager().setItem(key, JSON.stringify(wert)); } catch { /* ohne Speicher geht nur das Weiterspielen verloren */ } };
const lokal = () => localStorage;
const sitzung = () => sessionStorage;
const kopie = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));

/** Zeitgeber, der auch im verdeckten Tab weiterläuft: Der Tisch darf nicht stehen, wenn der Host wegschaut. */
function zeitgeber(fn, ms) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = fn;
    return () => worker.terminate();
  } catch {
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  }
}

export function mountMietkoenig(container, { onScore = () => {}, sound, net } = {}) {
  const online = Boolean(net);
  const host = online && net.isHost;
  const gast = online && !host;
  const raumKey = online ? `mietkoenig_raum_${net.code || 'x'}` : '';
  const hostId = () => net.players().find((p) => p.isHost)?.id;

  const opt = { tempo: 'normal', kamera: 'auto', autoende: false, ...lesen(lokal, OPTIONEN) };
  if (!TEMPO[opt.tempo]) opt.tempo = 'normal';

  let modus = 'vor'; // 'vor' | 'spiel'
  let vor = null; // { plaetze, regeln, zugzeit }
  let T = null; // echter Stand (nur Rechner)
  let L = null; // neuester bekannter Stand
  let S = null; // gezeigter Stand
  let v = 0;
  let verlauf = [];
  let grund = null;
  let gespielt = 0; // ms, für das Zeitlimit
  let weg = {}; // pid -> true: spielt gerade ein Bot weiter
  const verloren = new Map(); // pid -> ms seit Trennung

  let schlange = [];
  let laeuft = false;
  let lauf = 0;
  let eilig = false; // laufende Ereignisse überspringen
  let vorspulen = false;
  let satz = '';
  let frist = null; // { pid, rest }
  let gesperrt = 0; // Gast wartet auf Antwort
  let botZaehler = { zug: 0, n: 0 };

  let bogen = null;
  let bestaetigen = null;
  let entwurf = null; // Handel in Arbeit
  let wartend = null; // Angebot, das rausgeht, sobald es erlaubt ist
  let gebot = '';
  let gebotFeld = null;
  let endeGezeigt = false;
  let platzOffen = null;
  let regelnAuf = false;
  let bilder = null;
  let gehoert = 0;

  let paused = false;
  let tot = false;
  let hoch = false;
  let flach = false;
  let board = null;
  let timers = [];
  const ab = [];

  /* ---------- Gerüst ---------- */

  const root = document.createElement('div');
  root.className = 'mk-root';
  root.tabIndex = -1;
  root.innerHTML = `<style>${CSS}</style>
    <div class="mk-board"></div>
    <h2 class="mk-sr">Mietkönig</h2>
    <button type="button" class="mk-ort" data-tu="ort" data-k="ort" hidden></button>
    <div class="mk-buehne"></div>
    <div class="mk-spalte" hidden>
      <div class="mk-spieler" role="group" aria-label="Spielerinnen und Spieler"></div>
      <section class="mk-prot mk-papier" aria-label="Protokoll"><button type="button" class="mk-prot-kopf" data-tu="protauf" data-k="protauf" aria-expanded="true">Protokoll<span>einklappen</span></button><ul class="mk-prot-liste"></ul></section>
      <section class="mk-aktion mk-papier" aria-label="Was jetzt geht"><div class="mk-lage"></div><div class="mk-tun"></div></section>
    </div>
    <div class="mk-tools" hidden></div>
    <section class="mk-vor" aria-label="Vorbereitung"><div class="mk-vor-leib"></div><div class="mk-vor-fuss"></div></section>
    <section class="mk-bogen" role="dialog" aria-labelledby="mk-bogen-titel" hidden><header class="mk-bogen-kopf"><h2 id="mk-bogen-titel" tabindex="-1"></h2><button type="button" class="mk-tool" data-tu="zu" data-k="zu" aria-label="Schließen">${ui.ZEICHEN.zu}</button></header><div class="mk-bogen-leib"></div><div class="mk-bogen-fuss"></div></section>
    <p class="mk-meldung" role="status" hidden></p>
    <div class="mk-sr" aria-live="polite"></div>`;
  container.appendChild(root);
  const $ = (sel) => root.querySelector(sel);
  const el = {
    board: $('.mk-board'), buehne: $('.mk-buehne'), ort: $('.mk-ort'), spalte: $('.mk-spalte'), spieler: $('.mk-spieler'), prot: $('.mk-prot'), protListe: $('.mk-prot-liste'),
    aktion: $('.mk-aktion'), lage: $('.mk-lage'), tun: $('.mk-tun'), tools: $('.mk-tools'), vor: $('.mk-vor'), vorLeib: $('.mk-vor-leib'), vorFuss: $('.mk-vor-fuss'),
    bogen: $('.mk-bogen'), bogenTitel: $('#mk-bogen-titel'), bogenLeib: $('.mk-bogen-leib'), bogenFuss: $('.mk-bogen-fuss'), meldung: $('.mk-meldung'), live: $('[aria-live]'),
  };

  /** Schreibt nur bei Änderung und behält Fokus samt Schreibmarke. */
  function setze(node, html) {
    if (node.mkHtml === html) return false;
    node.mkHtml = html;
    const alt = node.contains(document.activeElement) ? document.activeElement : null;
    const k = alt?.dataset.k;
    const marke = alt && 'selectionStart' in alt ? [alt.selectionStart, alt.selectionEnd] : null;
    node.innerHTML = html;
    if (alt) {
      const neu = k && node.querySelector(`[data-k="${CSS_ESC(k)}"]`);
      (neu || root).focus({ preventScroll: true });
      if (neu && marke && marke[0] !== null) try { neu.setSelectionRange(...marke); } catch { /* kein Textfeld */ }
    }
    return true;
  }

  /* ---------- Uhr ---------- */

  let letzter = performance.now();
  function takt() {
    if (tot) return;
    const jetzt = performance.now();
    const dt = Math.min(jetzt - letzter, 2000);
    letzter = jetzt;
    if (paused) return;
    if (gesperrt > 0) { gesperrt -= dt; if (gesperrt <= 0) { zeichne(); fragen(true); } }
    for (const t of [...timers]) {
      t.ms -= dt;
      if (t.ms <= 0) { timers = timers.filter((x) => x !== t); t.fn(); if (tot) return; }
    }
    if (frist && frist.rest > 0) {
      frist.rest -= dt;
      uhrZeigen();
      if (frist.rest <= 0 && !gast && !laeuft && T) {
        const { pid } = frist;
        frist = null;
        if (waitingFor(T).includes(pid)) botZug(pid, true);
      }
    }
    if (modus === 'spiel' && T && T.phase !== 'over') {
      gespielt += dt;
      if (zeitUm() && !laeuft) zeitEnde();
    }
    if (host) {
      for (const [pid, ms] of verloren) {
        if (weg[pid]) continue;
        verloren.set(pid, ms + dt);
        if (ms + dt >= WEG_FRIST) wegSetzen(pid, true);
      }
    }
    if (gast) {
      gehoert += dt;
      if (gehoert > 7000) fragen();
    }
  }
  const spaeter = (ms, fn) => { const t = { ms, fn }; timers.push(t); return t; };
  const faktor = () => (vorspulen ? 7 : TEMPO[opt.tempo]);
  const hurtig = () => eilig || vorspulen || opt.tempo === 'sofort' || document.hidden;
  let wecker = [];
  const schlaf = (ms) => new Promise((fertig) => {
    if (eilig || document.hidden) { fertig(); return; }
    const t = spaeter(ms / faktor(), fertig);
    wecker.push(() => { timers = timers.filter((x) => x !== t); fertig(); });
  });
  function wecken() { const alle = wecker; wecker = []; for (const w of alle) w(); }

  /* ---------- Wer schaut zu? ---------- */

  const menschen = (st) => st.order.filter((pid) => !st.players[pid].bot);
  const reihum = () => !online && S && menschen(S).length > 1;
  /** Person, aus deren Sicht erzählt wird (Du-Form), am geteilten Gerät niemand. */
  function ich(st = S) {
    if (!st) return null;
    if (online) return st.players[net.selfId] ? net.selfId : null;
    const m = menschen(st);
    return m.length === 1 ? m[0] : null;
  }
  /** Person, die jetzt an diesem Gerät handeln darf. */
  function hand(st = L) {
    if (!st) return null;
    if (ich(st)) return ich(st);
    if (online) return null;
    return waitingFor(st).find((pid) => !st.players[pid].bot) || (st.players[st.current]?.bot ? null : st.current);
  }
  const kann = (st, pid) => {
    const out = {};
    if (pid) for (const a of legal(st, pid)) (out[a.type] ||= []).push(a);
    return out;
  };
  const gefragt = () => !laeuft && L && hand() !== null && waitingFor(L).includes(hand()) && !L.players[hand()].out;

  /* ---------- Töne ---------- */

  const ton = {
    schritt: () => sound?.tone(300 + Math.random() * 40, 0.035, 'triangle', 0.045, 210),
    plus: () => { sound?.tone(660, 0.07, 'triangle', 0.06, 880); setTimeout(() => !tot && sound?.tone(990, 0.09, 'triangle', 0.05), 60); },
    minus: () => sound?.tone(300, 0.12, 'triangle', 0.07, 190),
    dran: () => { sound?.tone(523, 0.09, 'sine', 0.07); setTimeout(() => !tot && sound?.tone(784, 0.13, 'sine', 0.07), 90); },
    hammer: () => { sound?.noise(0.05, 0.12, 700); sound?.tone(170, 0.1, 'triangle', 0.13, 90); },
  };
  function klang(e) {
    const me = ich();
    if (e.t === 'dice' && !board?.mitTon) sound?.dice();
    else if (e.t === 'money' && (!me || e.pid === me)) (e.delta > 0 ? ton.plus : ton.minus)();
    else if (e.t === 'card') sound?.card();
    else if ((e.t === 'buy' || e.t === 'build') && (!board?.mitTon || hurtig())) sound?.place();
    else if (e.t === 'sell' || e.t === 'mortgage') sound?.click();
    else if (e.t === 'bid') sound?.tone(440, 0.05, 'triangle', 0.07, 560);
    else if (e.t === 'auctionStart' || e.t === 'auctionEnd') ton.hammer();
    else if (e.t === 'jail' && e.in) sound?.hit();
    else if (e.t === 'bankrupt') sound?.gameover();
    else if (e.t === 'over') sound?.powerup();
  }

  /* ---------- Ereignisse abspielen ---------- */

  /** Zieht den gezeigten Stand um ein Ereignis nach. */
  function anwenden(e) {
    const p = S.players[e.pid];
    switch (e.t) {
      case 'dice': S.dice = e.dice; S.canRollAgain = false; break;
      case 'move': case 'jump': p.pos = e.to; break;
      case 'money': p.money += e.delta; if (e.other === 'pot') S.pot = Math.max(0, S.pot - e.delta); break;
      case 'owner':
        if (e.to === null) delete S.props[e.space];
        else S.props[e.space] = { houses: 0, mortgaged: false, ...S.props[e.space], owner: e.to };
        break;
      case 'build': case 'sell': if (S.props[e.space]) S.props[e.space].houses = e.houses; break;
      case 'mortgage': if (S.props[e.space]) S.props[e.space].mortgaged = e.on; break;
      case 'jail': p.jail = e.in ? 1 : 0; break;
      case 'card': S.card = { deck: e.deck, id: e.id, text: e.text, pid: e.pid }; S.phase = 'card'; break;
      case 'auctionStart': S.phase = 'auction'; S.auction = { kind: e.kind, space: e.space, high: 0, highBy: null, min: e.min, active: S.order.filter((pid) => !S.players[pid].out), turn: null }; break;
      case 'bid': if (S.auction) Object.assign(S.auction, { high: e.amount, highBy: e.pid, min: e.amount + 1, turn: null }); break;
      case 'pass': if (S.auction) S.auction.active = S.auction.active.filter((pid) => pid !== e.pid); break;
      case 'auctionEnd': S.auction = null; break;
      case 'bankrupt': p.out = true; S.debt = null; break;
      case 'turn': S.current = e.pid; S.dice = null; S.phase = 'roll'; S.auction = null; break;
      default:
    }
    // Eine gelesene Karte ist weg, sobald ihre Wirkung beginnt.
    if (S.card && e.t !== 'card') S.card = null;
  }

  async function zeige(e, stand) {
    const mich = ich();
    const text = ui.erzaehle(e, S, mich);
    // Wurf und Ziel erst verraten, wenn Würfel und Figur liegen
    const spaet = e.t === 'move' || e.t === 'jump' || e.t === 'dice';
    if (e.t === 'dice') sagen(e.pid === mich ? 'Du würfelst.' : `${S.players[e.pid].name} würfelt.`, true);
    else if (text && !spaet) sagen(text);
    // Antworten auf ein eigenes Angebot dürfen nicht im nächsten Satz untergehen
    if (text && e.t === 'trade' && ['accepted', 'rejected', 'counter'].includes(e.status) && mich && [e.from, e.to].includes(mich)) meldung(text);
    klang(e);
    let zug = null;
    try {
      board?.setSpeed?.(faktor());
      zug = board?.play(e, stand);
    } catch (error) { console.error(error); }
    if (hurtig()) board?.skip?.();
    if (e.t === 'money') flug(e);
    // Figur zuerst ankommen lassen, dann Stand und Leiste nachziehen
    if (!spaet) anwenden(e);
    zeichne();
    if (zug) await Promise.race([zug, schlaf(9000)]);
    if (tot || !S) return;
    if (spaet) { anwenden(e); if (text) sagen(text); zeichne(); }
    const halt = e.t === 'money' ? (['los', 'pot', 'card', 'jail', 'interest'].includes(e.reason) ? 550 : 130) : HALT[e.t] || 0;
    if (halt) await schlaf(halt);
    wecker = [];
  }

  function einreihen(events, stand) {
    L = stand;
    schlange.push({ events, stand });
    if (bogen) bogenZeichnen();
    abspielen();
  }

  async function abspielen() {
    if (laeuft) return;
    laeuft = true;
    board?.setDiceReady?.(false);
    const mein = lauf;
    zeichne();
    while (schlange.length) {
      const { events, stand } = schlange.shift();
      const schnell = eilig;
      if (schlange.length > 4) eilig = true; // Gast hängt hinterher
      S = kopie(S);
      for (const e of events) {
        await zeige(e, stand);
        if (tot || mein !== lauf) return;
      }
      S = stand;
      board?.sync(S);
      eilig = schnell && schlange.length > 0;
    }
    laeuft = false;
    eilig = false;
    ruhe();
  }

  /** Alles gezeigt: jetzt wird entschieden, wer weitermacht. */
  function ruhe() {
    if (tot || modus !== 'spiel' || !S) return;
    const me = ich();
    const wer = waitingFor(S);
    if (S.phase === 'over') {
      vorspulen = false;
      melden();
      sagen(ui.erzaehle({ t: 'over', winner: S.winner }, S, me));
      if (!gast) { if (!online) schreiben(lokal, SPEICHER, null); }
      if (!endeGezeigt) { endeGezeigt = true; oeffnen({ art: 'ende' }); }
      zeichne();
      return;
    }
    const h = hand(S);
    const dran = h && wer.includes(h);
    if (dran && vorspulen) vorspulen = false;
    sagen(lageText(), true);
    if (dran && !angefragt) ton.dran();
    angefragt = Boolean(dran);
    if (dran && S.trade?.to === h && bogen?.art !== 'angebot') oeffnen({ art: 'angebot' });
    markieren();
    melden();
    zeichne();
    if (wartend) angebotNachreichen();
    if (laeuft) return;
    if (dran && opt.autoende && S.phase === 'end' && !S.trade && !bogen) {
      const can = kann(S, h);
      const stand = S;
      if (can.endTurn && !can.build && !can.unmortgage) spaeter(900 / Math.max(1, faktor()), () => { if (L === stand && !bogen && opt.autoende) ziehen({ type: 'endTurn' }); });
    }
    if (!gast) steuern();
  }
  let angefragt = false;

  function lageText() {
    const wer = waitingFor(S);
    if (reihum()) {
      const h = hand(S);
      if (h && wer.includes(h)) return `${S.players[h].name}: ${ui.lage(S, h, h)}`;
      return ui.lage(S, wer[0], null);
    }
    const me = ich();
    return ui.lage(S, me && wer.includes(me) ? me : wer[0], me);
  }

  function markieren() {
    const h = hand(S);
    let felder = [];
    if (S.phase === 'buy') felder = [S.players[S.current].pos];
    else if (S.phase === 'auction') felder = [S.auction.space];
    else if (S.trade && (S.trade.to === h || S.trade.from === h)) felder = [...S.trade.give.props, ...S.trade.take.props];
    if (bogen?.art === 'feld') felder = [bogen.i];
    board?.highlight?.(felder);
    board?.setDiceReady?.(Boolean(h && S.phase === 'roll' && S.current === h && !S.trade));
  }

  // Punkte: Vermögen der einzigen menschlichen Person gegen Bots
  function melden() {
    if (online || !S) return;
    const m = menschen(S);
    if (m.length !== 1 || S.order.length < 2) return;
    onScore(Math.round(S.players[m[0]].out ? 0 : S.final?.[m[0]] ?? netWorth(S, m[0])));
  }

  /* ---------- Rechner: Züge ausführen, Bots, Fristen ---------- */

  function uebernehmen({ state, events }) {
    const vorher = T;
    T = state;
    v += 1;
    frist = null;
    if (events.some((e) => e.t === 'turn' || e.t === 'over')) verlaufMerken();
    const ende = events.find((e) => e.t === 'over');
    if (ende) grund = ende.reason;
    if (host) {
      const { log, ...st } = publicView(T);
      const alt = vorher?.logN || 0;
      net.send('mk.ev', { v, ev: events, st, log: log.filter((z) => z.n > alt), ...(ende ? { verlauf, grund } : {}) });
    }
    sichern();
    einreihen(events, T);
  }
  const tun = (pid, aktion) => uebernehmen(act(T, pid, aktion));

  function verlaufMerken() {
    const w = {};
    for (const pid of T.order) w[pid] = T.final?.[pid] ?? (T.players[pid].out ? 0 : netWorth(T, pid));
    if (verlauf.length && verlauf[verlauf.length - 1].z >= T.turn) verlauf.pop();
    verlauf.push({ z: T.turn, w });
    if (verlauf.length > 160) verlauf = verlauf.filter((_, i) => i % 2 === 0 || i === verlauf.length - 1);
  }

  const istAuto = (pid) => Boolean(T.players[pid].bot || weg[pid]);

  function steuern() {
    if (tot || gast || laeuft || !T || T.phase === 'over') return;
    if (zeitUm()) { zeitEnde(); if (laeuft) return; }
    const wer = waitingFor(T);
    const auto = wer.find(istAuto);
    const stand = T;
    if (auto && !(wer.length > 1 && T.trade)) {
      const typ = T.trade ? 'rejectTrade' : { roll: 'roll', buy: 'buy', auction: 'bid', end: 'endTurn', debt: 'payDebt' }[T.phase];
      let ms = T.phase === 'card' && !T.trade ? 900 + T.card.text.length * 20 : DENKEN[typ] || 400;
      ms /= opt.tempo === 'sofort' ? 40 : faktor();
      spaeter(document.hidden ? 60 : ms, () => { if (T === stand && !tot && !laeuft) botZug(auto, !T.players[auto].bot); });
      return;
    }
    // Menschen: online mit Bedenkzeit
    const mensch = T.trade ? T.trade.to : wer[0];
    if (host && vor.zugzeit) {
      const rest = T.phase === 'auction' ? Math.min(GEBOT_FRIST, vor.zugzeit * 1000) : vor.zugzeit * 1000;
      frist = { pid: mensch, rest };
      net.send('mk.uhr', { v, pid: mensch, ms: rest });
      uhrZeigen();
    }
  }

  /** sanft: für Menschen, die fehlen oder zu lange brauchen. Dann keine Handelsgeschäfte und kein Umbau auf eigene Faust. */
  function botZug(pid, sanft) {
    if (botZaehler.zug !== T.turn) botZaehler = { zug: T.turn, n: 0 };
    botZaehler.n += 1;
    const can = kann(T, pid);
    const brav = () => (can.rejectTrade || can.ackCard || can.pass || can.payDebt || can.roll || can.endTurn || can.decline || can.bankrupt || can.cancelTrade || [])[0];
    let a = null;
    if (sanft && can.rejectTrade) a = can.rejectTrade[0];
    else if (botZaehler.n < 400) {
      try { a = chooseAction(T, pid); } catch (error) { console.error(error); }
      if (sanft && a && (a.type === 'offerTrade' || ((can.roll || can.endTurn) && ['build', 'mortgage', 'unmortgage', 'sell'].includes(a.type)))) a = brav();
    }
    try {
      tun(pid, a || brav());
    } catch (error) {
      console.error(error);
      const b = brav();
      if (b) tun(pid, b);
    }
  }

  const zeitUm = () => T && T.rules.timeLimitMin > 0 && gespielt >= T.rules.timeLimitMin * 60000 && T.phase === 'roll' && T.dice === null && !T.trade;
  function zeitEnde() { uebernehmen(endByTime(T)); }

  function sichern() {
    if (gast) return;
    if (online) schreiben(sitzung, raumKey, { modus, vor, T, v, verlauf, grund, gespielt });
    else if (modus === 'spiel' && T && T.phase !== 'over') schreiben(lokal, SPEICHER, { T, vor, verlauf, gespielt });
  }

  /* ---------- Eingaben ---------- */

  /** Zug der Person an diesem Gerät. */
  function ziehen(aktion) {
    const pid = hand();
    if (!pid || !L || L.phase === 'over') return false;
    if (gast) {
      if (gesperrt > 0) return false;
      gesperrt = 2500;
      net.send('mk.zug', { a: aktion, v }, hostId());
      zeichne();
      return true;
    }
    try {
      tun(pid, aktion);
      return true;
    } catch (error) {
      if (!error.code) console.error(error);
      meldung(error.message);
      return false;
    }
  }

  function angebotSenden(h) {
    const pid = hand();
    const can = kann(L, pid);
    const aktion = { type: 'offerTrade', to: h.to, give: h.give, take: h.take };
    if (!laeuft && can.offerTrade?.[0].partners.includes(h.to)) {
      wartend = null;
      return ziehen(aktion);
    }
    wartend = { pid, aktion, versuche: (h.versuche || 0) };
    return true;
  }
  function angebotNachreichen() {
    const w = wartend;
    const partner = kann(L, w.pid).offerTrade?.[0].partners || [];
    w.versuche += 1;
    const check = checkTrade(L, w.pid, w.aktion);
    if (!check.ok && check.code !== 'phase') { wartend = null; meldung(`Dein Angebot ist hinfällig. ${check.message}`); return; }
    if (partner.includes(w.aktion.to)) {
      wartend = null;
      if (gast) net.send('mk.zug', { a: w.aktion, v }, hostId());
      else try { tun(w.pid, w.aktion); } catch (error) { meldung(error.message); }
    } else if (w.versuche > 25) { wartend = null; meldung('Dein Angebot passte gerade nicht. Versuch es später noch einmal.'); }
  }

  let meldungUhr = null;
  function meldung(text) {
    if (!text) return;
    el.meldung.textContent = text;
    el.meldung.hidden = true;
    void el.meldung.offsetWidth;
    el.meldung.hidden = false;
    timers = timers.filter((t) => t !== meldungUhr);
    meldungUhr = spaeter(2200 + text.length * 35, () => { el.meldung.hidden = true; });
  }

  function handelBeginnen(pid, feld) {
    const von = hand();
    if (!von) return;
    const partner = L.order.filter((p) => p !== von && !L.players[p].out);
    const an = pid && partner.includes(pid) ? pid : partner[0];
    if (!an) return;
    entwurf = { from: von, to: an, give: { money: 0, props: [], jailCards: 0 }, take: { money: 0, props: feld !== undefined ? [feld] : [], jailCards: 0 } };
    oeffnen({ art: 'handel' });
  }

  const TUN = {
    zug(d) {
      const a = { type: d.typ };
      if (d.i !== undefined) a.space = Number(d.i);
      if (['acceptTrade', 'rejectTrade', 'cancelTrade'].includes(a.type)) a.id = L.trade?.id;
      const verwalten = ['build', 'sell', 'mortgage', 'unmortgage'].includes(a.type);
      if (laeuft && !verwalten && !a.id) return;
      if (['build', 'unmortgage', 'acceptTrade'].includes(a.type)) {
        const nein = warum(a.type, a.space, a.id);
        if (nein) { meldung(nein); return; }
      }
      if (ziehen(a) && (a.id || a.type === 'bankrupt')) schliessen();
    },
    bieten(d) { bieten(Number(d.n)); },
    schuldenauto() {
      const pid = hand();
      const einmal = () => {
        if (!T && !gast) return;
        const can = kann(L, pid);
        if (L.phase !== 'debt' || L.debt.pid !== pid || can.payDebt || can.bankrupt) return;
        const [s] = ui.vorschlaege(L, pid, can);
        if (s && ziehen({ type: s.type, space: s.space }) && !gast) einmal();
      };
      einmal();
      if (gast) autoSchulden = true;
    },
    handelzeigen() { oeffnen({ art: 'angebot' }); },
    handelneu(d) { handelBeginnen(d.pid, d.i !== undefined ? Number(d.i) : undefined); },
    hpartner(d) { entwurf.to = d.pid; entwurf.take = { money: 0, props: [], jailCards: 0 }; bogenZeichnen(); },
    hfeld(d) { const s = entwurf[d.seite]; const i = Number(d.i); s.props = s.props.includes(i) ? s.props.filter((x) => x !== i) : [...s.props, i]; bogenZeichnen(); },
    hfrei(d) { const s = entwurf[d.seite]; const max = L.players[d.seite === 'give' ? entwurf.from : entwurf.to].jailCards.length; s.jailCards = (s.jailCards + 1) % (max + 1); bogenZeichnen(); },
    hgeld(d) { const s = entwurf[d.seite]; const max = L.players[d.seite === 'give' ? entwurf.from : entwurf.to].money; s.money = Math.max(0, Math.min(max, s.money + Number(d.n))); bogenZeichnen(); },
    hsenden() {
      const check = checkTrade(L, entwurf.from, entwurf);
      if (!check.ok) { meldung(check.code === 'trade-empty' ? 'Tippe erst an, was getauscht werden soll.' : check.message); return; }
      const h = entwurf;
      if (!angebotSenden(h)) return;
      entwurf = null;
      schliessen();
      if (wartend) meldung('Dein Angebot geht raus, sobald der laufende Schritt vorbei ist.');
    },
    hgegen() {
      const t = L.trade;
      if (!t) return;
      entwurf = { from: t.to, to: t.from, give: kopie(t.take), take: kopie(t.give), gegen: true };
      oeffnen({ art: 'handel' });
    },
    verwalten() { oeffnen({ art: 'spieler', pid: hand() }); },
    spieler(d) { umschalten({ art: 'spieler', pid: d.pid }); },
    feld(d) { oeffnen({ art: 'feld', i: Number(d.i) }); },
    bankrott() { oeffnen({ art: 'bankrott' }); },
    ort() { umschalten({ art: 'feld', i: S.players[S.current].pos }); },
    zu() { schliessen(); },
    skip() { ueberspringen(); },
    vorspulen() { vorspulen = !vorspulen; if (vorspulen) ueberspringen(); zeichne(); },
    menue() { bestaetigen = null; umschalten({ art: 'menue' }); },
    protokoll() { umschalten({ art: 'protokoll' }); },
    ende() { oeffnen({ art: 'ende' }); },
    protauf() { const zu = el.prot.classList.toggle('is-zu'); el.protListe.hidden = zu; const k = $('.mk-prot-kopf'); k.setAttribute('aria-expanded', String(!zu)); k.lastElementChild.textContent = zu ? 'ausklappen' : 'einklappen'; },
    tempo(d) { opt.tempo = d.w; optSichern(); },
    kamera(d) { opt.kamera = d.w; kameraStellen(); optSichern(); },
    autoende() { opt.autoende = !opt.autoende; optSichern(); },
    aufgeben() { bestaetigen = 'aufgeben'; bogenZeichnen(); el.bogenLeib.scrollTop = 1e5; },
    neu() { bestaetigen = 'neu'; bogenZeichnen(); el.bogenLeib.scrollTop = 1e5; },
    menuenein() { bestaetigen = null; bogenZeichnen(); },
    aufgebenja() { schliessen(); ziehen({ type: 'resign' }); },
    neuja() { schliessen(); zurVorbereitung(); },
    nochmal() { schliessen(); starten(); },
    // Vorbereitung
    platzauf(d) { platzOffen = platzOffen === d.id ? null : d.id; vorZeichnen(); },
    figur(d) { platzAendern(d.id, { token: d.w }); },
    farbe(d) { platzAendern(d.id, { color: d.w }); },
    plusbot() { platzNeu('bot'); },
    plusmensch() { platzNeu('mensch'); },
    platzweg(d) { vor.plaetze = vor.plaetze.filter((p) => p.id !== d.id); vorGeaendert(); },
    'r-speed': (d) => regel({ speed: d.w }),
    'r-zeit': (d) => regel({ timeLimitMin: Number(d.w) }),
    'r-startMoney': (d) => regel({ startMoney: Number(d.w) }),
    'r-auction': () => regel({ auction: !vor.regeln.auction }),
    'r-evenBuild': () => regel({ evenBuild: !vor.regeln.evenBuild }),
    'r-freeParkingPot': () => regel({ freeParkingPot: !vor.regeln.freeParkingPot }),
    'r-doubleOnGo': () => regel({ doubleOnGo: !vor.regeln.doubleOnGo }),
    'r-zug': (d) => { vor.zugzeit = Number(d.w); vorGeaendert(); },
    regelnreset() { regel({ ...DEFAULT_RULES }); },
    start() { starten(); },
    weiter() { weiterspielen(); },
  };
  let autoSchulden = false;

  function bieten(n) {
    if (laeuft || L?.phase !== 'auction') return;
    const min = L.auction.min;
    const p = L.players[hand()];
    if (!Number.isInteger(n) || n < min) { meldung(`Biete mindestens ${ui.geld(min)}.`); return; }
    if (n > p.money) { meldung(`Du hast nur ${ui.geld(p.money)} bar.`); return; }
    const a = { type: 'bid', amount: n };
    if (L.auction.kind !== 'space' && gebotFeld !== null) a.space = gebotFeld;
    gebot = '';
    ziehen(a);
  }

  function optSichern() { schreiben(lokal, OPTIONEN, opt); board?.setSpeed?.(faktor()); bogenZeichnen(); }

  function ueberspringen() {
    if (!laeuft) return;
    eilig = true;
    wecken();
    board?.skip?.();
  }

  let probe = { stand: null, map: new Map() };
  /** Begründung, warum eine Aktion gerade nicht geht, sonst null. Fragt die Engine selbst. */
  function warumCode(typ, i, id) {
    if (probe.stand !== L) probe = { stand: L, map: new Map() };
    const key = `${typ}${i}`;
    if (!probe.map.has(key)) {
      let r = null;
      try { act(L, hand(), { type: typ, space: i, id }); } catch (error) { r = error.code === 'hidden' ? null : error; }
      probe.map.set(key, r);
    }
    return probe.map.get(key);
  }
  const warum = (typ, i, id) => warumCode(typ, i, id)?.message || null;

  function onClick(e) {
    const knopf = e.target.closest('[data-tu]');
    if (!knopf || !root.contains(knopf) || paused) return;
    const fn = TUN[knopf.dataset.tu];
    if (!fn) return;
    if (['zug', 'bieten', 'start', 'zu'].includes(knopf.dataset.tu) === false) sound?.click();
    fn(knopf.dataset);
    // Nach einem Mausklick gehört die Leertaste wieder dem Spiel
    if (e.detail > 0 && !tot && root.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON') root.focus({ preventScroll: true });
  }
  function onInput(e) {
    const f = e.target.dataset?.feld;
    if (!f) return;
    if (f === 'gebot') gebot = e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    else if (f === 'hgeld') {
      const { seite } = e.target.dataset;
      const max = L.players[seite === 'give' ? entwurf.from : entwurf.to].money;
      entwurf[seite].money = Math.min(max, Number(e.target.value.replace(/\D/g, '').slice(0, 6)));
      bogenZeichnen();
    } else if (f === 'name') {
      const p = vor.plaetze.find((x) => x.id === e.target.dataset.id);
      if (p) { p.name = e.target.value.slice(0, 14); vorSichern(); el.vorLeib.mkHtml = null; }
    }
  }
  function onChange(e) {
    const f = e.target.dataset?.feld;
    if (f === 'art') {
      const p = vor.plaetze.find((x) => x.id === e.target.dataset.id);
      if (!p) return;
      const w = e.target.value;
      if (w === 'mensch') { if (p.art === 'bot') { p.art = 'mensch'; p.name = freierName('Spieler'); } } else {
        if (p.art !== 'bot') p.name = freierName('bot');
        p.art = 'bot';
        p.stufe = w;
      }
      vorGeaendert();
    } else if (f === 'gebotfeld') gebotFeld = Number(e.target.value);
    else if (f === 'name') vorZeichnen();
  }
  function onSubmit(e) {
    e.preventDefault();
    if (e.target.dataset.form === 'gebot') bieten(Number(gebot || 0));
  }
  function onToggle(e) { if (e.target.classList?.contains('mk-regeln')) { regelnAuf = e.target.open; el.vorLeib.mkHtml = null; } }
  function onKey(e) {
    if (tot || paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.code !== 'Space') return;
    const ziel = e.target;
    if (ziel?.closest?.('input, select, textarea, [contenteditable]')) return;
    if (ziel?.closest?.('button, summary') && !(ziel.matches?.('[data-haupt]') && root.contains(ziel))) return;
    if (ziel && ziel !== document.body && !root.contains(ziel) && !ziel.contains(root)) return;
    e.preventDefault();
    const haupt = bogen ? el.bogen.querySelector('[data-haupt]') : modus === 'vor' ? el.vorFuss.querySelector('[data-haupt]') : el.tun.querySelector('[data-haupt]');
    if (haupt) haupt.click();
    else if (laeuft) ueberspringen();
  }
  let fadenAn = null;
  function onMove(e) {
    const k = e.target.closest?.('[data-kurve]');
    if (!k) { if (fadenAn) { fadenAn.querySelector('.mk-tipp').hidden = true; fadenAn.querySelector('[data-faden]').setAttribute('d', ''); fadenAn = null; } return; }
    fadenAn = k;
    const bild = k.querySelector('svg:not(.mk-legende svg)[role="img"]');
    const r = bild.getBoundingClientRect();
    const B = Number(k.dataset.b); const li = Number(k.dataset.l); const re = Number(k.dataset.r);
    const x = ((e.clientX - r.left) / r.width) * B;
    const z0 = verlauf[0].z; const z1 = verlauf[verlauf.length - 1].z;
    const z = z0 + ((x - li) / (B - li - re)) * (z1 - z0);
    const p = verlauf.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
    const px = li + ((p.z - z0) / Math.max(1, z1 - z0)) * (B - li - re);
    k.querySelector('[data-faden]').setAttribute('d', `M${px} 10V186`);
    const tipp = k.querySelector('.mk-tipp');
    tipp.innerHTML = ui.kurveTipp(S, p);
    tipp.hidden = false;
    const links = (px / B) * r.width;
    tipp.style.left = `${Math.max(0, links > r.width / 2 ? links - tipp.offsetWidth - 12 : links + 12)}px`;
  }

  /* ---------- Bogen ---------- */

  let zurueck = null;
  function oeffnen(b) {
    if (!bogen) zurueck = document.activeElement?.dataset?.k || null;
    bogen = b;
    bogenZeichnen();
    el.bogenLeib.scrollTop = 0;
    el.bogenTitel.focus({ preventScroll: true });
    zeichne();
    messen();
    markieren2();
  }
  const gleich = (a, b) => a && a.art === b.art && a.pid === b.pid && a.i === b.i;
  function umschalten(b) { if (gleich(bogen, b)) schliessen(); else oeffnen(b); }
  function schliessen() {
    if (!bogen) return;
    if (bogen.art === 'handel') entwurf = null;
    bogen = null;
    bestaetigen = null;
    el.bogen.hidden = true;
    el.aktion.inert = false;
    messen();
    markieren2();
    zeichne();
    const ziel = zurueck && root.querySelector(`[data-k="${CSS_ESC(zurueck)}"]`);
    (ziel || root).focus({ preventScroll: true });
  }
  // Automatisch: am Handy der Figur folgen, auf großen Flächen das ganze Brett
  let kameraJetzt = '';
  function kameraStellen() {
    const k = modus !== 'spiel' ? 'uebersicht' : opt.kamera === 'auto' ? (hoch || flach ? 'folgen' : 'uebersicht') : opt.kamera;
    if (k !== kameraJetzt && board) { kameraJetzt = k; board.setCamera?.(k); }
  }
  const markieren2 = () => { if (S && modus === 'spiel' && !laeuft) markieren(); else if (bogen?.art === 'feld') board?.highlight?.([bogen.i]); };

  function bogenZeichnen() {
    if (!bogen || !L) return;
    const h = hand();
    const can = kann(L, h);
    let b = null;
    const handelbar = Boolean(h) && !L.players[h].out && L.phase !== 'over';
    if (bogen.art === 'feld') b = ui.feldBogen(bogen.i, L, { ich: h, darfHandeln: handelbar });
    else if (bogen.art === 'spieler') {
      const erstes = propsOf(L, h || '')[0];
      const code = erstes === undefined ? null : warumCode('mortgage', erstes)?.code;
      b = ui.besitzBogen(L, bogen.pid, { ich: h, can, warum, darfHandeln: handelbar, meinZug: !['turn', 'phase', 'trade-open', 'over', 'out'].includes(code) });
    } else if (bogen.art === 'handel') {
      if (!entwurf || L.players[entwurf.to].out || L.players[entwurf.from].out || (entwurf.gegen && L.trade?.from !== entwurf.to)) { schliessen(); return; }
      for (const [seite, pid] of [['give', entwurf.from], ['take', entwurf.to]]) entwurf[seite].props = entwurf[seite].props.filter((i) => L.props[i]?.owner === pid);
      b = ui.handelBogen(L, entwurf, { ich: entwurf.from, partner: L.order.filter((p) => p !== entwurf.from && !L.players[p].out), check: checkTrade(L, entwurf.from, entwurf) });
    } else if (bogen.art === 'angebot') {
      if (!L.trade) { schliessen(); return; }
      b = ui.angebotBogen(L, { ich: h, can, check: checkTrade(L, L.trade.from, L.trade) });
    } else if (bogen.art === 'menue') b = ui.menueBogen(L, { opt, ich: h, online, host, restMin: L.rules.timeLimitMin ? Math.max(0, Math.ceil(L.rules.timeLimitMin - gespielt / 60000)) : null, bestaetigen });
    else if (bogen.art === 'protokoll') b = { titel: 'Protokoll', leib: `<ul class="mk-prot-liste" style="padding:0">${ui.protokoll(L)}</ul>` };
    else if (bogen.art === 'bankrott') {
      if (!can.bankrupt) { schliessen(); return; }
      b = ui.bankrottBogen(L, h);
    } else if (bogen.art === 'ende') b = ui.endeBogen(S, { ich: ich(), verlauf, grund, darfNeu: !gast, breite: hoch ? 360 : 540 });
    el.bogen.style.setProperty('--bogen', `${{ handel: 620, angebot: 580, ende: 600 }[bogen.art] || 460}px`);
    el.bogenTitel.textContent = b.titel;
    setze(el.bogenLeib, b.leib);
    setze(el.bogenFuss, b.fuss || '');
    el.bogenFuss.hidden = !b.fuss;
    el.bogenFuss.style.display = b.fuss ? '' : 'none';
    el.bogen.hidden = false;
    el.aktion.inert = true;
  }

  /* ---------- Zeichnen ---------- */

  function sagen(text, ruhig = false) {
    if (!text) return;
    satz = text;
    if (!ruhig || el.live.textContent !== text) el.live.textContent = text;
  }

  const gezeigt = new Map(); // pid -> Betrag in der Leiste
  let geldRaf = 0;
  function geldLauf() {
    geldRaf = 0;
    if (tot || !S) return;
    let mehr = false;
    for (const node of el.spieler.querySelectorAll('[data-geld]')) {
      const pid = node.dataset.geld;
      const p = S.players[pid];
      if (!p) continue;
      const soll = p.money;
      let ist = gezeigt.has(pid) ? gezeigt.get(pid) : soll;
      const d = soll - ist;
      if (d && !hurtig()) {
        ist = Math.abs(d) < 2 ? soll : ist + Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * 0.16));
        mehr ||= ist !== soll;
      } else ist = soll;
      gezeigt.set(pid, ist);
      const text = p.out ? 'bankrott' : ui.geld(ist);
      if (node.textContent !== text) node.textContent = text;
      node.classList.toggle('is-plus', soll > ist);
      node.classList.toggle('is-minus', soll < ist);
    }
    if (mehr) geldRaf = requestAnimationFrame(geldLauf);
  }

  function flug(e) {
    if (document.hidden) return;
    const chip = el.spieler.querySelector(`[data-pid="${CSS_ESC(e.pid)}"]`);
    if (!chip) return;
    const r = chip.getBoundingClientRect();
    const o = root.getBoundingClientRect();
    const n = document.createElement('span');
    n.className = `mk-flug mk-zahl ${e.delta < 0 ? 'is-minus' : ''}`;
    n.textContent = `${e.delta < 0 ? '−' : '+'}${ui.geld(Math.abs(e.delta))}`;
    n.style.left = `${Math.min(r.left - o.left + 8, o.width - 90)}px`;
    n.style.top = `${r.bottom - o.top - 16}px`;
    root.appendChild(n);
    setTimeout(() => n.remove(), 1700);
  }

  function uhrZeigen() {
    const node = el.lage.querySelector('.mk-uhr');
    if (!node) return;
    const s = frist ? Math.max(0, Math.ceil(frist.rest / 1000)) : null;
    node.hidden = s === null;
    if (s !== null && node.textContent !== String(s)) { node.textContent = s; node.classList.toggle('is-knapp', s <= 10); }
  }

  function zeichne() {
    if (tot || modus !== 'spiel' || !S) return;
    const me = ich();
    const h = hand();
    const wer = S.phase === 'over' ? S.winner : S.phase === 'auction' && S.auction?.turn ? S.auction.turn : S.phase === 'debt' && S.debt ? S.debt.pid : S.trade && !laeuft ? S.trade.to : S.current;
    const n = S.order.length;
    el.spieler.style.setProperty('--sp', hoch ? (n <= 4 ? n : 3) : flach ? n : 2);
    if (setze(el.spieler, ui.spielerleiste(S, { ich: me, wer: S.phase === 'over' ? null : wer, weg }))) gezeigtNeu();
    if (!geldRaf) geldLauf();

    const dran = gefragt() && gesperrt <= 0;
    const farbig = S.players[wer];
    el.lage.classList.toggle('is-ich', Boolean(dran));
    setze(el.lage, `${ui.figur(farbig)}<p>${ui.esc(satz)}</p>${S.dice && S.phase !== 'auction' ? ui.wuerfel(S.dice) : ''}<span class="mk-uhr mk-zahl" hidden aria-label="Bedenkzeit in Sekunden"></span>`);
    uhrZeigen();
    let tunHtml = '';
    if (dran && S === L) tunHtml = ui.aktionen(S, h, kann(S, h), { gross: !hoch && !flach && root.clientHeight - el.spieler.offsetHeight > 555, gebot, angebotWartet: S.trade?.from === h });
    else if (S.phase === 'auction' && S.auction) tunHtml = ui.versteigerung(S, me);
    else if (S.phase === 'over' && !laeuft) tunHtml = '<button type="button" class="mk-btn is-haupt" data-tu="ende" data-k="ende" data-haupt>Ergebnis ansehen</button>';
    else if (me && S.players[me]?.out && !online) tunHtml = `<p class="mk-hinweis">Du bist ausgeschieden. Schau den anderen zu oder fang neu an.</p><div class="mk-reihe"><button type="button" class="mk-btn is-gruen" data-tu="vorspulen" data-k="vor2" aria-pressed="${vorspulen}">${vorspulen ? 'Normal weiter' : 'Bis zum Ende vorspulen'}</button><button type="button" class="mk-btn" data-tu="neuja" data-k="neu2">Neue Partie</button></div>`;
    else if (!laeuft && S.trade && h && S.trade.from === h) tunHtml = '<button type="button" class="mk-btn" data-tu="handelzeigen" data-k="handelzeigen">Mein Angebot ansehen</button>';
    setze(el.tun, tunHtml);

    const karte = S.card && S.phase === 'card' ? ui.ereigniskarte(S.card, S, { ich: me, klickbar: dran && !laeuft }) : '';
    if (karte !== el.buehne.mkHtml) {
      // Nur eine neue Karte fliegt ein, sonst blieben Klickbarkeit und Einflug aneinander hängen.
      const selbe = el.buehne.firstElementChild && karte && el.buehne.mkKarte === S.card.id;
      setze(el.buehne, karte);
      if (selbe) el.buehne.firstElementChild.style.animation = 'none';
      el.buehne.mkKarte = S.card?.id;
    }

    // Die Karte und der Kaufzettel nennen das Feld schon selbst
    el.ort.hidden = S.phase === 'over' || S.phase === 'auction' || Boolean(karte) || Boolean(bogen) || (dran && S.phase === 'buy') || S.players[S.current].out;
    if (!el.ort.hidden) setze(el.ort, ui.ort(S, S.current, me));

    const fremd = S.phase !== 'over' && (laeuft || !dran);
    setze(el.tools, `<button type="button" class="mk-tool" data-tu="menue" data-k="menue" aria-label="Menü">${ui.ZEICHEN.menue}</button>${hoch || flach ? `<button type="button" class="mk-tool" data-tu="protokoll" data-k="protokoll" aria-label="Protokoll">${ui.ZEICHEN.protokoll}</button>` : ''}<span class="mk-luecke"></span>${fremd && !online ? `<button type="button" class="mk-tool is-breit ${vorspulen ? 'is-an' : ''}" data-tu="vorspulen" data-k="vorspulen" aria-pressed="${vorspulen}">${ui.ZEICHEN.vor}Vorspulen</button>` : fremd && laeuft ? `<button type="button" class="mk-tool is-breit" data-tu="skip" data-k="skip">${ui.ZEICHEN.vor}Überspringen</button>` : ''}`);
    if (!hoch && !flach) setze(el.protListe, ui.protokoll(S));
    messenBald();
  }
  function gezeigtNeu() { for (const node of el.spieler.querySelectorAll('[data-geld]')) { const p = S.players[node.dataset.geld]; node.textContent = p.out ? 'bankrott' : ui.geld(gezeigt.get(p.id) ?? p.money); } }

  /* ---------- Maße: freie Fläche fürs Brett ---------- */

  let messRaf = 0;
  const messenBald = () => { if (!messRaf) messRaf = requestAnimationFrame(() => { messRaf = 0; messen(); }); };
  let letzteInsets = '';
  function messen() {
    if (tot) return;
    const w = root.clientWidth;
    const hh = root.clientHeight;
    const alt = `${hoch}${flach}`;
    hoch = hh > w * 1.02 && w < 860;
    flach = !hoch && hh < 520;
    root.dataset.layout = hoch ? 'hoch' : 'breit';
    root.toggleAttribute('data-flach', flach);
    const spalte = Math.round(flach ? Math.min(320, Math.max(268, w * 0.36)) : Math.min(390, Math.max(300, w * 0.31)));
    root.style.setProperty('--spalte', `${spalte}px`);
    if (alt !== `${hoch}${flach}` && modus === 'spiel') zeichne();
    kameraStellen();
    const ins = { top: 0, right: 0, bottom: 0, left: 0 };
    if (modus === 'vor') {
      if (hoch) { ins.bottom = Math.round(hh * 0.7) - 14; ins.top = 0; } else ins.right = el.vor.offsetWidth + 14;
    } else if (hoch) {
      ins.top = el.spieler.offsetHeight + 12;
      el.tools.style.top = `${ins.top + 4}px`;
      const unten = el.aktion.offsetHeight + 12;
      ins.bottom = unten > 290 ? Math.min(unten, hh - ins.top - 200) : 190; // ruhig halten, solange nur die Knöpfe wechseln
      if (bogen) ins.bottom = Math.max(ins.bottom, Math.min(el.bogen.offsetHeight, hh - ins.top - 190));
    } else {
      el.tools.style.top = '';
      if (flach) {
        root.style.setProperty('--leiste', `${w - spalte - 28}px`);
        ins.top = el.spieler.offsetHeight + 8;
      }
      const platz = el.spalte.clientHeight - el.spieler.offsetHeight - el.aktion.offsetHeight - 20;
      el.prot.style.display = platz < 90 ? 'none' : '';
      ins.right = bogen ? Math.min(el.bogen.offsetWidth, w - 240) : spalte + 14;
    }
    el.ort.style.top = `${hoch ? el.aktion.offsetTop + el.spalte.offsetTop - 8 : hh - (flach ? 10 : 12)}px`;
    const s = JSON.stringify(ins);
    if (s !== letzteInsets) {
      letzteInsets = s;
      board?.setInsets?.(ins);
      Object.assign(el.meldung.style, { left: `${Math.round((ins.left + w - (hoch ? 0 : ins.right)) / 2)}px`, top: `${hoch ? ins.top + 58 : 14}px` });
      Object.assign(el.ort.style, { left: `${flach ? w - ins.right - 6 : Math.round((ins.left + w - ins.right) / 2)}px` });
      Object.assign(el.buehne.style, { top: `${ins.top}px`, right: `${ins.right}px`, bottom: `${ins.bottom}px`, left: '0px' });
    }
  }

  /* ---------- Vorbereitung ---------- */

  const freie = (liste, belegt) => liste.find((x) => !belegt.has(x)) || liste[0];
  function freierName(art) {
    const da = new Set(vor.plaetze.map((p) => p.name));
    if (art === 'bot') return freie(BOTNAMEN, da);
    for (let n = 1; ; n += 1) if (!da.has(`Spieler ${n}`)) return `Spieler ${n}`;
  }
  let laufId = 0;
  function neuerPlatz(art, mehr = {}) {
    const id = mehr.id || `p${Date.now().toString(36)}${(laufId += 1)}`;
    return {
      id, art, stufe: 'mittel', name: freierName(art === 'bot' ? 'bot' : 'Spieler'),
      token: freie(TOKENS.map((t) => t.id), new Set(vor.plaetze.map((p) => p.token))),
      color: freie(COLORS, new Set(vor.plaetze.map((p) => p.color))), ...mehr,
    };
  }
  function platzNeu(art) {
    if (vor.plaetze.length >= 6) return;
    const stufe = vor.plaetze.filter((p) => p.art === 'bot').pop()?.stufe || 'mittel';
    vor.plaetze.push(neuerPlatz(art, { stufe }));
    vorGeaendert();
  }
  function platzAendern(id, neu) {
    if (gast) { net.send('mk.platz', neu, hostId()); return; }
    platzSetzen(id, neu);
  }
  function platzSetzen(id, neu) {
    const p = vor.plaetze.find((x) => x.id === id);
    if (!p) return;
    const andere = vor.plaetze.filter((x) => x !== p);
    if (TOKENS.some((t) => t.id === neu.token) && !andere.some((x) => x.token === neu.token)) p.token = neu.token;
    if (COLORS.includes(neu.color) && !andere.some((x) => x.color === neu.color)) p.color = neu.color;
    vorGeaendert();
  }
  function regel(neu) { vor.regeln = { ...vor.regeln, ...neu }; vorGeaendert(); }

  function vorSichern() {
    if (!online) schreiben(lokal, RUNDE, vor);
    else sichern();
  }
  function vorGeaendert() {
    vorSichern();
    if (host) net.send('mk.raum', { vor });
    vorZeichnen();
  }

  function vorLaden() {
    const alt = online ? null : lesen(lokal, RUNDE);
    vor = { plaetze: [], regeln: { ...DEFAULT_RULES }, zugzeit: online ? 60 : 0 };
    if (alt?.plaetze?.length >= 2 && alt.plaetze.length <= 6 && alt.regeln) {
      vor = { ...vor, ...alt, regeln: { ...DEFAULT_RULES, ...alt.regeln } };
      return;
    }
    if (online) return;
    let name = '';
    try { name = (localStorage.getItem('spielzone_name') || '').trim().slice(0, 14); } catch { /* egal */ }
    vor.plaetze.push(neuerPlatz('mensch', { id: 'p0', name: name || 'Spieler 1', token: 'ente', color: COLORS[0] }));
    for (let n = 0; n < 3; n += 1) vor.plaetze.push(neuerPlatz('bot', { id: `b${n}` }));
  }

  /** Online: Menschen am Tisch mit der Raumliste abgleichen (nur Host). */
  function plaetzeAbgleichen(list) {
    const leute = list.slice(0, 6);
    const vorher = JSON.stringify(vor.plaetze);
    vor.plaetze = vor.plaetze.filter((p) => p.art === 'bot' || leute.some((x) => x.id === p.id));
    for (const x of leute) {
      const p = vor.plaetze.find((q) => q.id === x.id);
      const name = String(x.name || 'Gast').slice(0, 14);
      if (p) Object.assign(p, { name, weg: !x.connected, host: x.isHost });
      else {
        while (vor.plaetze.length >= 6) {
          const b = vor.plaetze.map((q) => q.art).lastIndexOf('bot');
          if (b < 0) break;
          vor.plaetze.splice(b, 1);
        }
        const erster = vor.plaetze.findIndex((q) => q.art === 'bot');
        vor.plaetze.splice(erster < 0 ? vor.plaetze.length : erster, 0, neuerPlatz('mensch', { id: x.id, name, weg: !x.connected, host: x.isHost }));
      }
    }
    if (JSON.stringify(vor.plaetze) !== vorher) vorGeaendert();
  }

  function vorZeichnen() {
    if (tot || modus !== 'vor' || !vor) return;
    const alt = !online && lesen(lokal, SPEICHER);
    let gespeichert = null;
    if (alt?.T?.players) {
      const st = alt.T;
      const m = menschen(st);
      gespeichert = `Zug ${st.turn}, mit ${st.order.filter((p) => p !== m[0]).map((p) => st.players[p].name).join(', ')}${m.length === 1 ? `. Du hast ${ui.geld(st.players[m[0]].money)}.` : ''}`;
    }
    const da = online ? vor.plaetze.filter((p) => !p.weg) : vor.plaetze;
    const b = ui.vorbereitung(vor, {
      online, host, ich: online ? net.selfId : null, offen: platzOffen, bilder, regelnAuf, gespeichert,
      code: online ? net.inviteCode : null,
      fehlt: da.length < 2 ? (online ? 'Lade noch jemanden ein oder füge einen Bot hinzu.' : 'Es braucht mindestens zwei.') : null,
    });
    setze(el.vorLeib, b.leib);
    setze(el.vorFuss, b.fuss);
    tischdecke();
  }

  // Auf dem Brett stehen schon die gewählten Figuren
  let deckeKey = '';
  function tischdecke() {
    if (!board || !vor || modus !== 'vor') return;
    const key = JSON.stringify(vor.plaetze.map((p) => [p.id, p.token, p.color]));
    if (key === deckeKey) return;
    deckeKey = key;
    try {
      const players = vor.plaetze.map((p) => ({ id: p.id, name: p.name, token: p.token, color: p.color }));
      while (players.length < 2) players.push({ id: `leer${players.length}`, token: 'koffer', color: COLORS[5] });
      const st = createGame({ players, seed: 1 });
      st.order = st.order.filter((pid) => !pid.startsWith('leer'));
      for (const pid of Object.keys(st.players)) if (pid.startsWith('leer')) delete st.players[pid];
      if (!st.players[st.current]) [st.current] = st.order;
      if (st.order.length) board.sync(st);
    } catch (error) { console.error(error); }
  }

  function ansicht() {
    const spiel = modus === 'spiel';
    el.vor.hidden = spiel;
    el.spalte.hidden = !spiel;
    el.spalte.style.display = spiel ? '' : 'none';
    el.tools.hidden = !spiel;
    el.tools.style.display = spiel ? '' : 'none';
    if (!spiel) { el.ort.hidden = true; setze(el.buehne, ''); el.bogen.hidden = true; bogen = null; }
    letzteInsets = '';
    messen();
    kameraStellen();
    board?.setAttract?.(!spiel);
  }

  function zuruecksetzen() {
    lauf += 1;
    schlange = [];
    timers = [];
    wecken();
    board?.skip?.();
    laeuft = false; eilig = false; vorspulen = false; frist = null; gesperrt = 0; wartend = null; entwurf = null; gebot = ''; gebotFeld = null; endeGezeigt = false; angefragt = false; autoSchulden = false;
    el.meldung.hidden = true;
    gezeigt.clear();
    deckeKey = '';
    if (bogen) { bogen = null; el.bogen.hidden = true; el.aktion.inert = false; }
  }

  function zurVorbereitung() {
    if (gast) return;
    sichern();
    zuruecksetzen();
    modus = 'vor';
    T = null; L = null; S = null; weg = {}; grund = null;
    if (host) { v += 1; plaetzeAbgleichen(net.players()); sichern(); senden(); }
    ansicht();
    vorZeichnen();
    root.focus({ preventScroll: true });
  }

  function starten() {
    if (gast) return;
    const sitze = online ? vor.plaetze.filter((p) => !p.weg) : vor.plaetze;
    if (sitze.length < 2) return;
    let seed;
    try { seed = crypto.getRandomValues(new Uint32Array(1))[0]; } catch { seed = `${Date.now()}${Math.random()}`; }
    const stand = createGame({
      players: sitze.map((p, n) => ({ id: p.id, name: p.name.trim() || `Spieler ${n + 1}`, color: p.color, token: p.token, bot: p.art === 'bot' ? p.stufe : null })),
      rules: vor.regeln, seed,
    });
    zuruecksetzen();
    sound?.powerup();
    T = stand; L = stand; S = stand;
    v += 1;
    verlauf = []; grund = null; gespielt = 0; weg = {}; verloren.clear();
    verlaufMerken();
    beginnen();
    sichern();
    if (host) senden();
  }

  function beginnen() {
    modus = 'spiel';
    ansicht();
    board?.sync(S);
    root.focus({ preventScroll: true });
    ruhe();
  }

  function weiterspielen() {
    const alt = lesen(lokal, SPEICHER);
    if (!alt?.T) return;
    zuruecksetzen();
    T = alt.T; L = T; S = T;
    vor = alt.vor || vor;
    verlauf = alt.verlauf || [];
    gespielt = alt.gespielt || 0;
    v += 1; grund = null; weg = {};
    try { waitingFor(T).forEach((pid) => legal(T, pid)); } catch { schreiben(lokal, SPEICHER, null); T = null; L = null; S = null; vorZeichnen(); meldung('Der Spielstand ist beschädigt.'); return; }
    beginnen();
  }

  /* ---------- Netz ---------- */

  /** Voller Stand, an eine Person oder an alle. */
  function senden(an) {
    net.send('mk.voll', { modus, v, vor, st: T ? publicView(T) : null, verlauf, grund, weg, gespielt }, an);
    if (frist) net.send('mk.uhr', { v, pid: frist.pid, ms: Math.round(frist.rest) }, an);
  }
  let gefragtUm = 0;
  function fragen(sofort = false) {
    if (!gast) return;
    const jetzt = performance.now();
    if (!sofort && jetzt - gefragtUm < 3000) return;
    gefragtUm = jetzt;
    net.send('mk.sync', { v, modus: vor ? modus : null }, hostId());
  }

  function wegSetzen(pid, wert) {
    if (Boolean(weg[pid]) === wert) return;
    if (wert) weg[pid] = true;
    else delete weg[pid];
    net.send('mk.weg', { weg });
    if (T?.players[pid]) meldung(wert ? `${T.players[pid].name} ist weg. Ein Bot spielt vorläufig weiter.` : `${T.players[pid].name} ist wieder da.`);
    zeichne();
    if (!laeuft) { frist = null; steuern(); }
  }

  function leuteGeaendert(list) {
    if (tot) return;
    if (gast) { fragen(true); return; }
    if (modus === 'vor') { plaetzeAbgleichen(list); return; }
    for (const pid of menschen(T)) {
      if (pid === net.selfId) continue;
      const x = list.find((p) => p.id === pid);
      if (x?.connected) {
        verloren.delete(pid);
        wegSetzen(pid, false);
      } else if (!verloren.has(pid)) verloren.set(pid, x ? 0 : WEG_FRIST - 1500);
    }
  }

  function netzHost() {
    ab.push(
      net.on('mk.sync', (d, von) => {
        if (d?.v === v && d.modus === modus) { net.send('mk.da', { v }, von); return; }
        senden(von);
      }),
      net.on('mk.platz', (d, von) => { if (modus === 'vor' && d && typeof d === 'object') platzSetzen(von, { token: d.token, color: d.color }); }),
      net.on('mk.zug', (d, von) => {
        const a = d?.a;
        if (modus !== 'spiel' || !T || !a || typeof a !== 'object' || !AKTIONEN.has(a.type) || !Object.hasOwn(T.players, von) || T.players[von].bot) return;
        if (d.v !== v && !OHNE_VERSION.has(a.type)) { senden(von); return; }
        try {
          tun(von, a);
        } catch (error) {
          net.send('mk.nein', { v, text: error.code ? error.message : 'Das ging nicht.' }, von);
          if (!error.code) console.error(error);
        }
      }),
      net.onPlayers(leuteGeaendert),
    );
  }

  function netzGast() {
    const vomHost = (fn) => (d, von) => { if (von === hostId() && d && !tot) { gehoert = 0; fn(d); } };
    ab.push(
      net.on('mk.da', vomHost(() => {})),
      net.on('mk.raum', vomHost((d) => { vor = d.vor; if (modus === 'vor') { vorZeichnen(); } })),
      net.on('mk.weg', vomHost((d) => { weg = d.weg || {}; zeichne(); })),
      net.on('mk.uhr', vomHost((d) => { if (d.v === v) { frist = { pid: d.pid, rest: d.ms }; uhrZeigen(); } })),
      net.on('mk.nein', vomHost((d) => { gesperrt = 0; autoSchulden = false; meldung(d.text); zeichne(); })),
      net.on('mk.voll', vomHost((d) => {
        const neu = d.modus !== modus || !S || d.modus === 'vor';
        vor = d.vor; weg = d.weg || {}; verlauf = d.verlauf || []; grund = d.grund; gespielt = d.gespielt || 0;
        if (d.v === v && !neu) { gesperrt = 0; zeichne(); return; }
        zuruecksetzen();
        v = d.v;
        modus = d.modus;
        if (modus === 'spiel') {
          L = d.st; S = d.st;
          beginnen();
        } else {
          L = null; S = null;
          ansicht();
          vorZeichnen();
        }
      })),
      net.on('mk.ev', vomHost((d) => {
        if (modus !== 'spiel' || !L || d.v !== v + 1) { if (d.v > v) fragen(true); return; }
        v = d.v;
        gesperrt = 0;
        frist = null;
        if (d.verlauf) { verlauf = d.verlauf; grund = d.grund; }
        const stand = { ...d.st, log: [...L.log, ...d.log].slice(-80) };
        einreihen(d.ev, stand);
        if (autoSchulden) { autoSchulden = false; TUN.schuldenauto(); }
      })),
      net.onPlayers(leuteGeaendert),
    );
  }

  /* ---------- Start ---------- */

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('toggle', onToggle, true);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerdown', onMove);
  window.addEventListener('keydown', onKey);
  const sichtbar = () => { if (document.hidden) wecken(); };
  document.addEventListener('visibilitychange', sichtbar);
  const beobachter = new ResizeObserver(() => messen());
  beobachter.observe(root);
  const taktAus = zeitgeber(takt, 50);

  const brettFertig = (create, optionen) => {
    board = create(el.board, optionen);
    kameraJetzt = '';
    letzteInsets = '';
    messen();
    board.setSpeed?.(faktor());
    if (paused) board.setPaused?.(true);
    ansicht();
    if (modus === 'spiel' && S) board.sync(S);
    else tischdecke();
  };
  const brettOptionen = {
    onSpace: (i) => { if (!paused && modus === 'spiel' && S) { sound?.click(); umschalten({ art: 'feld', i }); } },
    onDiceClick: () => { const b = el.tun.querySelector('[data-typ="roll"]'); if (b && !paused && !bogen) b.click(); else if (laeuft) ueberspringen(); },
    onStep: () => { if (!hurtig()) ton.schritt(); },
    onFx: (name) => { if (!hurtig() && ['haus', 'marke'].includes(name)) sound?.place(); },
    onBounce: (k = 1) => { if (!eilig) { sound?.noise(0.03, 0.05 * k + 0.02, 1100); sound?.tone(240 + k * 80, 0.04, 'triangle', 0.05 + 0.04 * k, 160); } },
  };
  import('./board3d.js').then((m) => { if (!tot) { brettFertig(m.createBoard, brettOptionen); board.mitTon = true; } }).catch((error) => {
    console.warn('Mietkönig: 3D-Brett nicht verfügbar, es kommt das flache.', error);
    if (tot) return;
    el.board.replaceChildren();
    brettFertig(ui.createFlatBoard, brettOptionen);
    meldung('Dein Browser zeigt gerade kein 3D. Du spielst auf dem flachen Brett, sonst ist alles gleich.');
  });
  import('./pieces.js').then((m) => m.tokenPortraits?.({ size: 96 })).then((b) => { if (b && !tot) { bilder = b; vorZeichnen(); } }).catch(() => { /* dann bleiben die gezeichneten Zeichen */ });

  vorLaden();
  if (gast) {
    netzGast();
    vor = null;
    setze(el.vorLeib, '<p class="mk-hinweis">Der Tisch wird gedeckt.</p>');
    ansicht();
    fragen(true);
  } else if (host) {
    netzHost();
    const alt = lesen(sitzung, raumKey);
    if (alt?.vor) {
      ({ vor, v, verlauf, grund, gespielt } = alt);
      v += 1;
      if (alt.modus === 'spiel' && alt.T?.players?.[net.selfId]) {
        T = alt.T; L = T; S = T;
        beginnen();
        leuteGeaendert(net.players());
      }
    }
    if (modus === 'vor') { plaetzeAbgleichen(net.players()); ansicht(); vorZeichnen(); }
    senden();
  } else {
    ansicht();
    vorZeichnen();
  }

  return {
    restart() { zurVorbereitung(); },
    setPaused(wert) {
      if (online || tot) return;
      paused = Boolean(wert);
      letzter = performance.now();
      board?.setPaused?.(paused);
    },
    destroy() {
      if (tot) return;
      if (online && host) schreiben(sitzung, raumKey, null);
      tot = true;
      wecken();
      taktAus();
      beobachter.disconnect();
      cancelAnimationFrame(geldRaf);
      cancelAnimationFrame(messRaf);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', sichtbar);
      for (const off of ab) off();
      board?.destroy?.();
      board = null;
      root.remove();
    },
  };
}

function CSS_ESC(text) { return window.CSS?.escape ? window.CSS.escape(text) : String(text).replace(/["\\]/g, '\\$&'); }
