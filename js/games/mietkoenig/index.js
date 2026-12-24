// Skyline Tycoon: Einbau ins Portal, Ablauf, Eingaben, Speichern und Online-Spiel.
// Der Rechner (lokal oder der Host) hält den echten Stand T und rechnet mit engine.act. Alle anderen bekommen
// Ereignisse plus Stand. S ist der gezeigte Stand, er läuft den Ereignissen beim Abspielen hinterher. L ist der neueste
// bekannte Stand: Bauen, Beleihen und Handeln rechnen immer mit L und gehen deshalb auch während fremder Züge.
import { SPACES, GROUPS, TOKENS, COLORS } from './data.js';
import { createGame, act, legal, waitingFor, tradesTo, publicView, netWorth, checkTrade, endByTime, propsOf, DEFAULT_RULES, BID_STEP } from './engine.js';
import { chooseAction } from './bot.js';
import { CSS } from './ui.css.js';
import * as ui from './ui.js';

// Schlüssel mit Versionsnummer: Stände des früheren Regelwerks passen nicht mehr und werden nicht angefasst.
const SPEICHER = 'mietkoenig_partie_2';
const RUNDE = 'mietkoenig_runde_2';
const OPTIONEN = 'mietkoenig_einstellungen_2';
const TEMPO = { normal: 1, schnell: 2.2, sofort: 40 };
const BOTNAMEN = ['Mara', 'Viktor', 'Ines', 'Samir', 'Lena', 'Noel'];
const WEG_FRIST = 20000; // so lange wartet der Tisch auf eine getrennte Person
const GEBOT_FRIST = 25000;
const PROTOKOLL = 120;
// Aktionen des Hauptablaufs gelten nur für den Schritt, in dem sie geklickt wurden (state.tick).
const ABLAUF = new Set(['roll', 'payJail', 'useJailCard', 'buy', 'decline', 'bid', 'pass', 'ackCard', 'payDebt', 'bankrupt', 'endTurn']);
const AKTIONEN = new Set([...ABLAUF, 'build', 'sell', 'mortgage', 'unmortgage', 'manage', 'offerTrade', 'acceptTrade', 'rejectTrade', 'cancelTrade', 'resign']);
const ANTWORTEN = ['acceptTrade', 'rejectTrade'];

// Haltezeit nach einem Ereignis, damit man es lesen kann (ms bei normalem Tempo)
const HALT = { dice: 220, move: 120, jump: 150, rent: 560, tax: 560, buy: 300, build: 160, sell: 120, mortgage: 100, jail: 300, auctionStart: 500, bid: 260, pass: 140, auctionEnd: 700, trade: 320, market: 900, mission: 900, bankrupt: 1200, turn: 60, over: 600 };
const DENKEN = { roll: 240, buy: 380, bid: 300, endTurn: 160, payDebt: 380, handel: 800 };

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
  const raumKey = online ? `mietkoenig_raum2_${net.code || 'x'}` : '';
  const hostId = () => net.players().find((p) => p.isHost)?.id;

  const opt = { tempo: 'normal', autoende: false, flach: false, ...lesen(lokal, OPTIONEN) };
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
  let frist = null; // { pid, rest, tick }
  let gesperrt = 0; // Gast wartet auf Antwort
  let botZaehler = { zug: 0, n: 0 };

  let bogen = null;
  let bestaetigen = null;
  let entwurf = null; // Handel in Arbeit
  let plan = { levels: {}, loans: {} }; // Bauplan in Arbeit
  let filter = 'alle';
  let gegen = null; // Gegenangebot, das sich gleich von selbst zeigt
  let autoBis = null; // Automatik in der Versteigerung bis zu diesem Betrag
  let letzteHand = null; // am geteilten Gerät: wer zuletzt dran war
  let gebot = '';
  let gebotFeld = null;
  let endeGezeigt = false;
  let platzOffen = null;
  let regelnAuf = false;
  let leuteAuf = false;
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
    <div class="mk-buehne"></div>
    <div class="mk-kamera" role="group" aria-label="Kamera" hidden></div>
    <p class="mk-hilfe" role="status" hidden></p>
    <div class="mk-spalte" hidden>
      <div class="mk-kopf"><div class="mk-spieler" role="group" aria-label="Spielerinnen und Spieler"></div><div class="mk-markt"></div></div>
      <div class="mk-fuss">
        <section class="mk-prot" aria-label="Zugprotokoll"><ul class="mk-prot-liste" tabindex="0"></ul></section>
        <div class="mk-eingang" role="region" aria-label="Eingegangene Angebote"></div>
        <section class="mk-aktion" aria-label="Was jetzt geht"><div class="mk-lage"></div><div class="mk-tun"></div></section>
        <nav class="mk-leiste" aria-label="Spiel"></nav>
      </div>
    </div>
    <section class="mk-vor" aria-label="Vorbereitung"><header class="mk-vor-kopf"><h2>Skyline <span>Tycoon</span></h2></header><div class="mk-vor-leib"></div><div class="mk-vor-fuss"></div></section>
    <section class="mk-bogen" role="dialog" aria-labelledby="mk-bogen-titel" hidden><header class="mk-bogen-kopf"><h2 id="mk-bogen-titel" tabindex="-1"></h2><button type="button" class="mk-zu" data-tu="zu" data-k="zu" aria-label="Schließen">${ui.ZEICHEN.zu}</button></header><button type="button" class="mk-bogen-dran" data-tu="zu" data-k="dran" hidden></button><div class="mk-bogen-leib"></div><div class="mk-bogen-fuss"></div></section>
    <p class="mk-meldung" role="status" hidden></p>
    <div class="mk-sr" aria-live="polite"></div>`;
  container.appendChild(root);
  const $ = (sel) => root.querySelector(sel);
  const el = {
    board: $('.mk-board'), buehne: $('.mk-buehne'), kamera: $('.mk-kamera'), hilfe: $('.mk-hilfe'), spalte: $('.mk-spalte'), kopf: $('.mk-kopf'), spieler: $('.mk-spieler'), markt: $('.mk-markt'), fuss: $('.mk-fuss'),
    protListe: $('.mk-prot-liste'), eingang: $('.mk-eingang'), aktion: $('.mk-aktion'), lage: $('.mk-lage'), tun: $('.mk-tun'), leiste: $('.mk-leiste'), vor: $('.mk-vor'), vorLeib: $('.mk-vor-leib'), vorFuss: $('.mk-vor-fuss'),
    bogen: $('.mk-bogen'), bogenTitel: $('#mk-bogen-titel'), bogenDran: $('.mk-bogen-dran'), bogenLeib: $('.mk-bogen-leib'), bogenFuss: $('.mk-bogen-fuss'), meldung: $('.mk-meldung'), live: $('[aria-live]'),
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
    if (frist) {
      if (frist.rest > 0) { frist.rest -= dt; uhrZeigen(); }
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
  const faktor = () => (vorspulen ? 7 : TEMPO[opt.tempo] * (S?.players[S.current]?.bot ? 1.45 : 1)); // Bots spielen zügiger als Menschen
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
  /** Angebote, die an diesem Gerät beantwortet werden können. */
  const post = (st = L) => (st && st.phase !== 'over' ? (reihum() ? menschen(st).flatMap((pid) => tradesTo(st, pid)) : ich(st) ? tradesTo(st, ich(st)) : []) : []);
  /** Person, aus deren Sicht erzählt wird (Du-Form), am geteilten Gerät niemand. */
  function ich(st = S) {
    if (!st) return null;
    if (online) return st.players[net.selfId] ? net.selfId : null;
    const m = menschen(st);
    return m.length === 1 ? m[0] : null;
  }
  /** Person, die an diesem Gerät gerade handelt. Am geteilten Gerät: wer dran ist, sonst wer zuletzt dran war. */
  function hand(st = L) {
    if (!st) return null;
    if (online || menschen(st).length < 2) return ich(st);
    const da = (pid) => pid && st.players[pid] && !st.players[pid].bot && !st.players[pid].out;
    const jetzt = waitingFor(st).find(da) || (da(st.current) ? st.current : null);
    if (jetzt) letzteHand = jetzt;
    return jetzt || (da(letzteHand) ? letzteHand : menschen(st).find(da) || null);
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
    else if (e.t === 'trade' && e.status === 'offered' && post().some((t) => t.id === e.id)) sound?.card();
    else if (e.t === 'mission') ton.plus();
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
      case 'bid': if (S.auction) Object.assign(S.auction, { high: e.amount, highBy: e.pid, min: e.amount + BID_STEP, turn: null }); break;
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
    if (text && e.t === 'trade' && ['accepted', 'rejected', 'expired'].includes(e.status) && [e.from, e.to].some((pid) => (mich ? pid === mich : reihum() && !S.players[pid].bot))) meldung(text);
    if (e.t === 'trade' && e.status === 'offered' && e.counter) gegen = e.id;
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
    const halt = e.t === 'money' ? (['los', 'pot', 'card', 'jail', 'interest', 'mission'].includes(e.reason) ? 380 : 50) : HALT[e.t] || 0;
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
    if (S.phase !== 'auction') { autoBis = null; gebotFeld = null; }
    sagen(lageText(), true);
    if (dran && !angefragt) ton.dran();
    angefragt = Boolean(dran);
    markieren();
    melden();
    zeichne();
    if (bogen) bogenZeichnen();
    const antwort = gegen !== null && post().find((t) => t.id === gegen);
    gegen = null;
    if (antwort && !bogen) oeffnen({ art: 'angebot', id: antwort.id });
    if (laeuft) return;
    const stand = S;
    if (dran && autoBis !== null && S.phase === 'auction') {
      spaeter(260 / Math.max(1, faktor()), () => { if (L === stand && autoBis !== null) { if (S.auction.min <= autoBis && kann(S, h).bid) bieten(S.auction.min); else ziehen({ type: 'pass' }); } });
    } else if (dran && opt.autoende && S.phase === 'end' && !bogen && !post().length) {
      const can = kann(S, h);
      if (can.endTurn && !can.build && !can.unmortgage) spaeter(700 / Math.max(1, faktor()), () => { if (L === stand && !bogen && opt.autoende) ziehen({ type: 'endTurn' }); });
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
    if (bogen?.art === 'feld') felder = [bogen.i];
    else if (bogen?.art === 'angebot') { const t = L.trades.find((x) => x.id === bogen.id); if (t) felder = [...t.give.props, ...t.take.props]; }
    board?.highlight?.(felder);
    board?.setDiceReady?.(Boolean(h && S.phase === 'roll' && S.current === h));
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
    if (frist && frist.tick !== T.tick) frist = null; // ein Handel am Rand verlängert die Bedenkzeit nicht
    if (events.some((e) => e.t === 'turn' || e.t === 'over')) verlaufMerken(T);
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

  function verlaufMerken(st) {
    const w = {};
    for (const pid of st.order) w[pid] = st.final?.[pid] ?? (st.players[pid].out ? 0 : netWorth(st, pid));
    if (verlauf.length && verlauf[verlauf.length - 1].z >= st.turn) verlauf.pop();
    verlauf.push({ z: st.turn, w });
    if (verlauf.length > 160) verlauf = verlauf.filter((_, i) => i % 2 === 0 || i === verlauf.length - 1);
  }

  const istAuto = (pid) => Boolean(T.players[pid].bot || weg[pid]);

  function steuern() {
    if (tot || gast || laeuft || !T || T.phase === 'over') return;
    if (zeitUm()) { zeitEnde(); if (laeuft) return; }
    const stand = T;
    const bald = (ms, fn) => spaeter(document.hidden ? 60 : ms / (opt.tempo === 'sofort' ? 40 : faktor()), () => { if (T === stand && !tot && !laeuft) fn(); });
    const [wer] = waitingFor(T);
    if (!istAuto(wer)) {
      // Menschen: online mit Bedenkzeit, auch wenn nebenher gehandelt wird
      if (host && vor.zugzeit) {
        const voll = T.phase === 'auction' ? Math.min(GEBOT_FRIST, vor.zugzeit * 1000) : vor.zugzeit * 1000;
        frist = { pid: wer, rest: frist?.pid === wer && frist.tick === T.tick ? Math.max(1, frist.rest) : voll, tick: T.tick };
        net.send('mk.uhr', { v, pid: wer, ms: Math.round(frist.rest) });
        uhrZeigen();
      }
    }
    // Angebote an Bots und an Fehlende zuerst beantworten
    const angebot = T.trades.find((t) => istAuto(t.to));
    if (angebot) {
      bald(DENKEN.handel, () => (T.players[angebot.to].bot ? botZug(angebot.to, false) : tun(angebot.to, { type: 'rejectTrade', id: angebot.id })));
      return;
    }
    if (!istAuto(wer)) return;
    const typ = { roll: 'roll', buy: 'buy', auction: 'bid', end: 'endTurn', debt: 'payDebt' }[T.phase];
    bald(T.phase === 'card' ? 800 + T.card.text.length * 14 : DENKEN[typ] || 300, () => botZug(wer, !T.players[wer].bot));
  }

  /** sanft: für Menschen, die fehlen oder zu lange brauchen. Dann keine Handelsgeschäfte und kein Umbau auf eigene Faust. */
  function botZug(pid, sanft) {
    if (botZaehler.zug !== T.turn) botZaehler = { zug: T.turn, n: 0 };
    botZaehler.n += 1;
    const can = kann(T, pid);
    const brav = () => (can.ackCard || can.pass || can.payDebt || can.roll || can.endTurn || can.decline || can.bankrupt || can.rejectTrade || [])[0];
    let a = null;
    if (botZaehler.n < 400) {
      try { a = chooseAction(T, pid); } catch (error) { console.error(error); }
      if (sanft && a && (a.type === 'offerTrade' || ((can.roll || can.endTurn) && ['build', 'mortgage', 'unmortgage', 'sell', 'manage'].includes(a.type)))) a = brav();
    }
    try {
      tun(pid, a || brav());
    } catch (error) {
      console.error(error);
      const b = brav();
      if (b) tun(pid, b);
    }
  }

  const zeitUm = () => T && T.rules.timeLimitMin > 0 && gespielt >= T.rules.timeLimitMin * 60000 && T.phase === 'roll' && T.dice === null;
  function zeitEnde() { uebernehmen(endByTime(T)); }

  function sichern() {
    if (gast) return;
    if (online) schreiben(sitzung, raumKey, { modus, vor, T, v, verlauf, grund, gespielt });
    else if (modus === 'spiel' && T && T.phase !== 'over') schreiben(lokal, SPEICHER, { T, vor, verlauf, gespielt });
  }

  /* ---------- Eingaben ---------- */

  /** Zug der Person an diesem Gerät. pid nur, wenn am geteilten Gerät jemand anderes antwortet. */
  function ziehen(aktion, pid = hand()) {
    if (!pid || !L || L.phase === 'over') return false;
    if (gast) {
      const ablauf = ABLAUF.has(aktion.type);
      if (ablauf && gesperrt > 0) return false;
      if (ablauf) gesperrt = 2500;
      net.send('mk.zug', { a: aktion, tick: L.tick }, hostId());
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

  /** Rechnet eine Aktion zur Probe durch: { ok, message, state }. */
  function probieren(pid, aktion) {
    try {
      return { ok: true, state: act(L, pid, aktion).state };
    } catch (error) {
      if (!error.code) console.error(error);
      return { ok: false, code: error.code, message: error.message };
    }
  }

  /** Vorschlag gegen die Schulden als fertiger Plan: Schritt für Schritt das Schmerzloseste, bis es reicht. */
  function schuldenPlan(pid) {
    let st = L;
    for (let n = 0; n < 200 && st.players[pid].money < L.debt.amount; n += 1) {
      const [x] = ui.vorschlaege(st, pid, kann(st, pid));
      if (!x) break;
      st = act(st, pid, { type: x.type, space: x.space }).state;
    }
    const neu = { levels: {}, loans: {} };
    for (const i of propsOf(L, pid)) {
      if (st.props[i].houses !== L.props[i].houses) neu.levels[i] = st.props[i].houses;
      if (st.props[i].mortgaged !== L.props[i].mortgaged) neu.loans[i] = st.props[i].mortgaged;
    }
    return neu;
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

  /** Der Plan als Aktion. Eine einzelne Stufe geht als Einzelbau, nur so kommt es beim letzten Vorrat zur Versteigerung. */
  function planAktion() {
    const [[i, stufe] = []] = Object.entries(plan.levels);
    if (Object.keys(plan.levels).length === 1 && !Object.keys(plan.loans).length) {
      const einzeln = kann(L, hand()).build?.find((b) => b.space === Number(i) && b.houses === stufe);
      if (einzeln) return { type: 'build', space: Number(i) };
    }
    return { type: 'manage', ...kopie(plan) };
  }
  const angebotVon = (id) => L?.trades.find((t) => t.id === Number(id));
  const leererPlan = () => { plan = { levels: {}, loans: {} }; };

  const TUN = {
    zug(d) {
      const a = { type: d.typ };
      let pid = hand();
      if (d.id !== undefined) {
        const t = angebotVon(d.id);
        if (!t) { schliessen(); return; }
        a.id = t.id;
        pid = ANTWORTEN.includes(a.type) ? t.to : t.from;
      } else if (laeuft) return;
      if (a.type === 'acceptTrade') {
        const p = probieren(pid, a);
        if (!p.ok && p.message) { meldung(p.message); return; }
      }
      if (ziehen(a, pid) && (a.id || a.type === 'bankrupt')) schliessen();
    },
    bieten(d) { bieten(Number(d.n)); },
    autobieten() {
      const n = Number(gebot);
      if (!n) { meldung('Trag zuerst ein, bis zu welchem Betrag geboten werden soll.'); return; }
      if (n < L.auction.min) { meldung(`Biete mindestens ${ui.geld(L.auction.min)}.`); return; }
      autoBis = Math.min(n, L.players[hand()].money);
      gebot = '';
      ruhe();
    },
    // Bauen und Beleihen
    bauen() { leererPlan(); umschalten({ art: 'bauen' }); },
    schuldenauto() { plan = schuldenPlan(hand()); oeffnen({ art: 'bauen' }); },
    stufe(d) {
      const i = Number(d.i);
      const top = L.rules.speed === 'kurz' ? 3 : 4;
      const jetzt = L.props[i].houses;
      const alt = plan.levels[i] ?? jetzt;
      const max = SPACES[i].type === 'street' ? top + 1 : 1;
      const stufe = Math.max(0, Math.min(max, (alt === 5 ? top + 1 : alt) + Number(d.n)));
      const neu = stufe > top ? 5 : stufe;
      if (neu === jetzt) delete plan.levels[i]; else plan.levels[i] = neu;
      bogenZeichnen();
    },
    viertelhoch(d) { for (const i of GROUPS[d.g].spaces) TUN.stufe({ i, n: 1 }); },
    beleihen(d) {
      const i = Number(d.i);
      const neu = !(plan.loans[i] ?? L.props[i].mortgaged);
      if (neu === L.props[i].mortgaged) delete plan.loans[i]; else plan.loans[i] = neu;
      bogenZeichnen();
    },
    planweg() { leererPlan(); bogenZeichnen(); },
    planjetzt() {
      const pid = hand();
      const aktion = planAktion();
      const p = probieren(pid, aktion);
      if (!p.ok) { meldung(p.message); return; }
      const reicht = L.phase === 'debt' && L.debt.pid === pid && p.state.players[pid].money >= L.debt.amount;
      if (!ziehen(aktion, pid)) return;
      leererPlan();
      if (reicht || L.phase === 'buy' || hoch) schliessen(); else bogenZeichnen();
    },
    // Handeln
    handeln() { umschalten({ art: 'handeln' }); },
    angebot(d) { oeffnen({ art: 'angebot', id: Number(d.id) }); },
    handelneu(d) { handelBeginnen(d.pid, d.i !== undefined ? Number(d.i) : undefined); },
    hfeld(d) { const s = entwurf[d.seite]; const i = Number(d.i); s.props = s.props.includes(i) ? s.props.filter((x) => x !== i) : [...s.props, i]; bogenZeichnen(); },
    hfrei(d) { const s = entwurf[d.seite]; const max = L.players[d.seite === 'give' ? entwurf.from : entwurf.to].jailCards.length; s.jailCards = (s.jailCards + 1) % (max + 1); bogenZeichnen(); },
    hgeld(d) { const s = entwurf[d.seite]; const max = L.players[d.seite === 'give' ? entwurf.from : entwurf.to].money; s.money = Math.max(0, Math.min(max, s.money + Number(d.n))); bogenZeichnen(); },
    hsenden() {
      const check = checkTrade(L, entwurf.from, entwurf);
      if (!check.ok) { meldung(check.code === 'trade-empty' ? 'Tippe erst an, was getauscht werden soll.' : check.message); return; }
      const { from, to, give, take } = entwurf;
      if (!ziehen({ type: 'offerTrade', to, give, take }, from)) return;
      const name = L.players[to].name;
      schliessen();
      meldung(`Dein Angebot liegt bei ${name}.`);
    },
    hgegen(d) {
      const t = angebotVon(d.id);
      if (!t) return;
      entwurf = { from: t.to, to: t.from, give: kopie(t.take), take: kopie(t.give), gegen: true };
      oeffnen({ art: 'handel' });
    },
    // Ansehen
    felder() { filter = 'alle'; umschalten({ art: 'felder' }); },
    filter(d) { filter = d.w; bogenZeichnen(); },
    spieler(d) { umschalten({ art: 'spieler', pid: d.pid }); },
    feld(d) { oeffnen({ art: 'feld', i: Number(d.i), vorher: bogen?.art === 'feld' ? bogen.vorher : bogen && { ...bogen, y: el.bogenLeib.scrollTop } }); },
    markt() { umschalten({ art: 'markt' }); },
    statistik() { umschalten({ art: 'statistik' }); },
    protokoll() { umschalten({ art: 'protokoll' }); },
    ende() { oeffnen({ art: 'ende' }); },
    bankrott() { oeffnen({ art: 'bankrott' }); },
    // Kamera: bewegt sich nur auf Knopfdruck
    kganz() { board?.setCamera('ganz'); },
    kfigur() { const pid = hand() || S.current; board?.setCamera('figur', L.players[pid].out ? S.current : pid); },
    kflach() { opt.flach = !opt.flach; board?.setFlat(opt.flach); schreiben(lokal, OPTIONEN, opt); zeichne(); },
    kdreh() { board?.rotate(1); },
    zeigen(d) { schliessen(); board?.setCamera('feld', Number(d.i)); board?.highlight([Number(d.i)]); },
    zeigfigur(d) { schliessen(); board?.setCamera('figur', d.pid); },
    zu(d) {
      const alt = d.k === 'zu' && bogen?.vorher;
      if (!alt) { schliessen(); return; }
      oeffnen(alt);
      el.bogenLeib.scrollTop = alt.y || 0;
    },
    skip() { ueberspringen(); },
    vorspulen() { vorspulen = !vorspulen; if (vorspulen) ueberspringen(); zeichne(); },
    menue() { bestaetigen = null; umschalten({ art: 'menue' }); },
    tempo(d) { opt.tempo = d.w; optSichern(); },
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
    'r-modus': (d) => { const an = d.w === 'tycoon'; regel({ market: an, missions: an, projects: an }); },
    'r-dauer': (d) => regel({ speed: d.w === 'kurz' ? 'kurz' : 'normal', timeLimitMin: d.w === 'zeit' ? vor.regeln.timeLimitMin || 45 : 0 }),
    'r-market': () => regel({ market: !vor.regeln.market }),
    'r-missions': () => regel({ missions: !vor.regeln.missions }),
    'r-projects': () => regel({ projects: !vor.regeln.projects }),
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
  function bieten(n) {
    if (laeuft || L?.phase !== 'auction') return;
    const min = L.auction.min;
    const p = L.players[hand()];
    if (!Number.isInteger(n) || n < min) { meldung(`Biete mindestens ${ui.geld(min)}.`); return; }
    if (n > p.money) { meldung(`Du hast nur ${ui.geld(p.money)} bar.`); return; }
    const a = { type: 'bid', amount: n };
    if (L.auction.kind !== 'space' && gebotFeld !== null) a.space = gebotFeld;
    gebot = '';
    if (autoBis !== null && n > autoBis) autoBis = null;
    ziehen(a);
  }

  function optSichern() { schreiben(lokal, OPTIONEN, opt); board?.setSpeed?.(faktor()); bogenZeichnen(); }

  function ueberspringen() {
    if (!laeuft) return;
    eilig = true;
    wecken();
    board?.skip?.();
  }

  function onClick(e) {
    const knopf = e.target.closest('[data-tu]');
    if (!knopf || !root.contains(knopf) || paused) return;
    const fn = TUN[knopf.dataset.tu];
    if (!fn) return;
    if (!['zug', 'bieten', 'start', 'zu'].includes(knopf.dataset.tu)) sound?.click();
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
  function onToggle(e) { const k = e.target.dataset?.klappe; if (k) { if (k === 'regeln') regelnAuf = e.target.open; else leuteAuf = e.target.open; el.vorLeib.mkHtml = null; } }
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
    const bild = k.querySelector(':scope > svg');
    const r = bild.getBoundingClientRect();
    const B = Number(k.dataset.b); const li = Number(k.dataset.l); const re = Number(k.dataset.r);
    const x = ((e.clientX - r.left) / r.width) * B;
    const z0 = verlauf[0].z; const z1 = verlauf[verlauf.length - 1].z;
    const z = z0 + ((x - li) / (B - li - re)) * (z1 - z0);
    const p = verlauf.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
    const px = li + ((p.z - z0) / Math.max(1, z1 - z0)) * (B - li - re);
    k.querySelector('[data-faden]').setAttribute('d', `M${px} 10V176`);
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
    markieren2();
    zeichne();
    const ziel = zurueck && root.querySelector(`[data-k="${CSS_ESC(zurueck)}"]`);
    (ziel || root).focus({ preventScroll: true });
  }
  const markieren2 = () => { if (S && modus === 'spiel' && !laeuft) markieren(); else if (bogen?.art === 'feld') board?.highlight?.([bogen.i]); };

  function bogenZeichnen() {
    if (!bogen || !L) return;
    const h = hand();
    const p = h && L.players[h];
    const aktiv = Boolean(p) && !p.out && L.phase !== 'over';
    let b = null;
    if (bogen.art === 'feld') b = ui.feldBogen(bogen.i, L, { ich: h, darfHandeln: aktiv });
    else if (bogen.art === 'felder') b = ui.felderBogen(L, { ich: h, filter });
    else if (bogen.art === 'spieler') b = ui.spielerBogen(L, bogen.pid, { ich: h, darfHandeln: aktiv });
    else if (bogen.art === 'bauen') {
      if (!aktiv) { schliessen(); return; }
      for (const teil of [plan.levels, plan.loans]) for (const i of Object.keys(teil)) if (L.props[i]?.owner !== h) delete teil[i];
      const leer = !Object.keys(plan.levels).length && !Object.keys(plan.loans).length;
      b = ui.bauBogen(L, h, { plan, vorschau: leer ? { ok: false } : probieren(h, planAktion()), schuldner: L.phase === 'debt' && L.debt.pid === h });
      if (reihum()) b.titel = `${p.name}: ${b.titel}`;
    } else if (bogen.art === 'handeln') {
      if (!aktiv) { schliessen(); return; }
      b = ui.handelBogen(L, { ich: h, partner: L.order.filter((pid) => pid !== h && !L.players[pid].out) });
      if (reihum()) b.titel = `${p.name}: ${b.titel}`;
    } else if (bogen.art === 'handel') {
      if (!entwurf || L.phase === 'over' || L.players[entwurf.to].out || L.players[entwurf.from].out) { schliessen(); return; }
      for (const [seite, pid] of [['give', entwurf.from], ['take', entwurf.to]]) {
        entwurf[seite].props = entwurf[seite].props.filter((i) => L.props[i]?.owner === pid);
        entwurf[seite].money = Math.min(entwurf[seite].money, L.players[pid].money);
      }
      b = ui.entwurfBogen(L, entwurf, { ich: entwurf.from, check: checkTrade(L, entwurf.from, entwurf) });
    } else if (bogen.art === 'angebot') {
      const t = angebotVon(bogen.id);
      if (!t) { schliessen(); return; }
      const wer = !online && !L.players[t.to].bot ? t.to : h;
      const probe = t.to === wer ? probieren(wer, { type: 'acceptTrade', id: t.id }) : { ok: false };
      b = ui.angebotBogen(L, t, { ich: wer, annehmbar: probe.ok, grund: probe.message, check: checkTrade(L, t.from, t) });
      if (reihum() && t.to === wer) b.titel = `${L.players[t.to].name}: Angebot von ${L.players[t.from].name}`;
    } else if (bogen.art === 'markt') b = ui.marktBogen(L, h);
    else if (bogen.art === 'statistik') b = ui.statistikBogen(L, { ich: ich(), verlauf, breite: hoch ? 360 : 500 });
    else if (bogen.art === 'menue') b = ui.menueBogen(L, { opt, ich: h, online, host, restMin: L.rules.timeLimitMin ? Math.max(0, Math.ceil(L.rules.timeLimitMin - gespielt / 60000)) : null, bestaetigen });
    else if (bogen.art === 'protokoll') b = { titel: 'Zugprotokoll', leib: `<ul class="mk-prot-liste" style="padding:0;height:auto;overflow:visible">${ui.protokoll(L, true)}</ul>` };
    else if (bogen.art === 'bankrott') {
      if (!kann(L, h).bankrupt) { schliessen(); return; }
      b = ui.bankrottBogen(L);
    } else if (bogen.art === 'ende') b = ui.endeBogen(S, { ich: ich(), verlauf, grund, darfNeu: !gast, breite: hoch ? 360 : 500 });
    if (!b) return;
    el.bogen.style.setProperty('--bogen', `${{ handel: 560, angebot: 520, ende: 540, statistik: 540, bauen: 500 }[bogen.art] || 430}px`);
    const zu = el.bogen.querySelector('.mk-zu');
    if (setze(zu, bogen.vorher ? ui.ZEICHEN.zurueck : ui.ZEICHEN.zu)) zu.setAttribute('aria-label', bogen.vorher ? 'Zurück' : 'Schließen');
    if (el.bogenTitel.textContent !== b.titel) el.bogenTitel.textContent = b.titel;
    setze(el.bogenLeib, b.leib);
    setze(el.bogenFuss, b.fuss || '');
    el.bogenFuss.hidden = !b.fuss;
    el.bogen.hidden = false;
    dranZeigen();
  }
  /** Wer in einem Bogen liest, sieht trotzdem, dass er dran ist. */
  function dranZeigen() {
    if (!bogen) return;
    const an = gefragt() && bogen.art !== 'ende' && !(L.phase === 'debt' && ['bauen', 'bankrott'].includes(bogen.art));
    el.bogenDran.hidden = !an;
    if (an) setze(el.bogenDran, `<span>${ui.esc(satz)}</span><span>Zum Zug</span>`);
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
      const text = p.out ? 'insolvent' : ui.geld(ist);
      if (node.textContent !== text) node.textContent = text;
      node.classList.toggle('is-plus', soll > ist);
      node.classList.toggle('is-minus', soll < ist);
    }
    if (mehr) geldRaf = requestAnimationFrame(geldLauf);
  }

  function flug(e) {
    if (document.hidden || hurtig()) return;
    const chip = el.spieler.querySelector(`[data-pid="${CSS_ESC(e.pid)}"]`);
    if (!chip) return;
    const r = chip.getBoundingClientRect();
    const o = root.getBoundingClientRect();
    const n = document.createElement('span');
    n.className = `mk-flug mk-zahl ${e.delta < 0 ? 'is-minus' : ''}`;
    n.dataset.flug = e.pid;
    n.textContent = `${e.delta < 0 ? '−' : '+'}${ui.geld(Math.abs(e.delta))}`;
    n.style.left = `${Math.min(r.right - o.left - (hoch || flach ? 84 : 104), o.width - 96)}px`;
    n.style.top = `${r.bottom - o.top - 16 + root.querySelectorAll(`[data-flug="${CSS_ESC(e.pid)}"]`).length * 19}px`; // mehrere gleichzeitig untereinander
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
    const wer = S.phase === 'over' ? S.winner : S.phase === 'auction' && S.auction?.turn ? S.auction.turn : S.phase === 'debt' && S.debt ? S.debt.pid : S.current;
    const n = S.order.length;
    el.spieler.style.setProperty('--sp', hoch ? (n <= 4 ? n : 3) : flach ? (n <= 4 ? n : 3) : 1);
    if (setze(el.spieler, ui.spielerleiste(S, { ich: me, wer: S.phase === 'over' ? null : wer, weg }))) gezeigtNeu();
    if (!geldRaf) geldLauf();
    setze(el.markt, ui.marktleiste(S));
    el.markt.hidden = !S.market && !S.missions;

    const dran = gefragt() && gesperrt <= 0;
    const farbig = S.players[wer];
    el.aktion.classList.toggle('is-ich', Boolean(dran));
    const fremd = S.phase !== 'over' && (laeuft || !dran);
    const eile = !fremd ? '' : online ? (laeuft ? `<button type="button" class="mk-mini" data-tu="skip" data-k="skip">Überspringen</button>` : '') : `<button type="button" class="mk-mini" data-tu="vorspulen" data-k="vorspulen" aria-pressed="${vorspulen}">${vorspulen ? 'Normal' : 'Vorspulen'}</button>`;
    setze(el.lage, `${ui.figur(farbig)}<p>${ui.esc(satz)}</p>${S.dice && S.phase !== 'auction' ? ui.wuerfel(S.dice) : ''}${eile}<span class="mk-uhr mk-zahl" hidden aria-label="Bedenkzeit in Sekunden"></span>`);
    uhrZeigen();
    let tunHtml = '';
    if (dran && S === L) tunHtml = ui.aktionen(S, h, kann(S, h), { gebot, auto: autoBis });
    else if (S.phase === 'auction' && S.auction) tunHtml = ui.versteigerung(S, me);
    else if (S.phase === 'over' && !laeuft) tunHtml = '<button type="button" class="mk-btn is-haupt" data-tu="ende" data-k="ende" data-haupt>Ergebnis ansehen</button>';
    else if (me && S.players[me]?.out && !online) tunHtml = `<p class="mk-hinweis">Du bist ausgeschieden. Schau den anderen zu oder fang neu an.</p><div class="mk-reihe"><button type="button" class="mk-btn is-haupt" data-tu="vorspulen" data-k="vor2" aria-pressed="${vorspulen}">${vorspulen ? 'Normal weiter' : 'Bis zum Ende vorspulen'}</button><button type="button" class="mk-btn" data-tu="neuja" data-k="neu2">Neue Partie</button></div>`;
    setze(el.tun, tunHtml);

    const karte = S.card && S.phase === 'card' ? ui.ereigniskarte(S.card, S, { ich: me, klickbar: dran && !laeuft }) : '';
    if (karte !== el.buehne.mkHtml) {
      // Nur eine neue Karte fliegt ein, sonst blieben Klickbarkeit und Einflug aneinander hängen.
      const selbe = el.buehne.firstElementChild && karte && el.buehne.mkKarte === S.card.id;
      setze(el.buehne, karte);
      if (selbe) el.buehne.firstElementChild.style.animation = 'none';
      el.buehne.mkKarte = S.card?.id;
    }

    const liste = post();
    setze(el.eingang, bogen ? '' : ui.eingang(L, liste.slice(0, 3), reihum()));
    const aktiv = Boolean(h) && !L.players[h].out && L.phase !== 'over';
    const can = aktiv ? kann(L, h) : {};
    const eintrag = (tu, text, zeichen, marke, aus) => `<button type="button" data-tu="${tu}" data-k="l${tu}" aria-expanded="${bogen?.art === tu}" ${aus ? 'disabled' : ''}>${ui.ZEICHEN[zeichen]}${text}${marke === undefined ? '' : `<em>${marke}</em>`}</button>`;
    setze(el.leiste, eintrag('felder', 'Felder', 'felder') + eintrag('bauen', 'Bauen', 'bauen', can.build ? '' : undefined, !aktiv) + eintrag('handeln', 'Handeln', 'handel', liste.length || undefined, !aktiv)
      + (hoch || flach ? eintrag('protokoll', 'Verlauf', 'protokoll') : '') + eintrag('statistik', 'Statistik', 'statistik') + eintrag('menue', 'Menü', 'menue'));
    kameraZeichnen();
    if (!hoch && !flach) setze(el.protListe, ui.protokoll(S));
    dranZeigen();
    messenBald();
  }
  // Einmaliger Hinweis zur Bedienung des Bretts, verschwindet mit der ersten Geste
  let hilfeUhr = null;
  function hilfeZeigen() {
    if (opt.hinweis || !board?.rotate || el.kamera.style.display === 'none') return;
    const finger = window.matchMedia('(pointer: coarse)').matches;
    el.hilfe.innerHTML = finger ? '<b>Ziehen dreht das Brett.</b> Zwei Finger zoomen und verschieben.' : '<b>Ziehen dreht das Brett.</b> Mausrad zoomt, rechte Taste verschiebt.';
    el.hilfe.hidden = false;
    hilfeUhr = spaeter(12000, hilfeWeg);
  }
  function hilfeWeg() {
    timers = timers.filter((t) => t !== hilfeUhr);
    el.hilfe.hidden = true;
  }
  let kamera = 'ganz';
  function kameraZeichnen() {
    const eintrag = (tu, text, bild, an) => `<button type="button" data-tu="${tu}" data-k="${tu}" ${an === undefined ? '' : `aria-pressed="${an}"`} aria-label="${text}">${bild}<span>${text}</span></button>`;
    setze(el.kamera, eintrag('kganz', 'Ganzes Feld', ui.ZEICHEN.ganz, kamera === 'ganz') + eintrag('kfigur', 'Meine Figur', ui.ZEICHEN.figur, kamera === 'figur')
      + eintrag('kflach', opt.flach ? 'Schräg' : 'Von oben', `<b>${opt.flach ? '3D' : '2D'}</b>`) + eintrag('kdreh', 'Drehen', ui.ZEICHEN.drehen));
  }
  function gezeigtNeu() { for (const node of el.spieler.querySelectorAll('[data-geld]')) { const p = S.players[node.dataset.geld]; node.textContent = p.out ? 'insolvent' : ui.geld(gezeigt.get(p.id) ?? p.money); } }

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
    const spalte = Math.round(flach ? Math.min(340, Math.max(290, w * 0.39)) : Math.min(380, Math.max(310, w * 0.3)));
    root.style.setProperty('--spalte', `${spalte}px`);
    if (alt !== `${hoch}${flach}` && modus === 'spiel') zeichne();
    const ins = { top: 0, right: 0, bottom: 0, left: 0 };
    if (modus === 'vor') {
      if (hoch) ins.bottom = Math.round(hh * 0.66) - 14; else ins.right = el.vor.offsetWidth + 14;
    } else if (hoch) {
      // Grundhöhe unten bleibt gleich, solange nur Knöpfe wechseln. Erst ein deutlich größerer Bereich schiebt das Brett.
      ins.top = el.kopf.offsetHeight + 4;
      const fuss = el.fuss.offsetHeight;
      const ruhig = el.leiste.offsetHeight + 190;
      const unten = Math.min(fuss > ruhig + 24 ? fuss : ruhig, hh * 0.62);
      ins.bottom = Math.round(unten + 52);
      el.kamera.style.bottom = `${fuss + 5}px`;
    } else {
      el.kamera.style.bottom = '';
      ins.right = spalte + 14;
      ins.left = el.kamera.offsetWidth + 12;
    }
    const s = JSON.stringify([ins, w, hh]);
    if (s !== letzteInsets) {
      letzteInsets = s;
      board?.setInsets?.(ins);
      Object.assign(el.meldung.style, { left: `${Math.round((ins.left + w - ins.right) / 2)}px`, top: `${hoch ? ins.top + 8 : 14}px` });
      Object.assign(el.hilfe.style, { left: `${Math.round((ins.left + w - ins.right) / 2)}px`, bottom: `${ins.bottom + 14}px`, maxWidth: `${w - ins.left - ins.right - 24}px` });
      Object.assign(el.buehne.style, { top: `${ins.top}px`, right: `${ins.right}px`, bottom: `${ins.bottom}px`, left: `${ins.left}px` });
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
    vor.plaetze.push(neuerPlatz('mensch', { id: 'p0', name: name || 'Spieler 1', token: 'turm', color: COLORS[1] }));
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
    if (alt?.T?.v === 2) {
      const st = alt.T;
      const m = menschen(st);
      gespeichert = `Zug ${st.turn}, mit ${st.order.filter((p) => p !== m[0]).map((p) => st.players[p].name).join(', ')}${m.length === 1 ? `. Du hast ${ui.geld(st.players[m[0]].money)}.` : ''}`;
    }
    const da = online ? vor.plaetze.filter((p) => !p.weg) : vor.plaetze;
    const b = ui.vorbereitung(vor, {
      online, host, ich: online ? net.selfId : null, offen: platzOffen, bilder, regelnAuf, leuteAuf, gespeichert,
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
      while (players.length < 2) players.push({ id: `leer${players.length}`, token: 'koffer', color: COLORS[COLORS.length - 1] });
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
    el.kamera.hidden = !spiel;
    if (!spiel) { setze(el.buehne, ''); el.bogen.hidden = true; bogen = null; hilfeWeg(); }
    letzteInsets = '';
    messen();
    board?.setAttract?.(!spiel);
  }

  function zuruecksetzen() {
    lauf += 1;
    schlange = [];
    timers = [];
    wecken();
    board?.skip?.();
    laeuft = false; eilig = false; vorspulen = false; frist = null; gesperrt = 0; gegen = null; autoBis = null; letzteHand = null; entwurf = null; leererPlan(); gebot = ''; gebotFeld = null; endeGezeigt = false; angefragt = false;
    el.meldung.hidden = true;
    gezeigt.clear();
    deckeKey = '';
    if (bogen) { bogen = null; el.bogen.hidden = true; }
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
    verlaufMerken(T);
    beginnen();
    sichern();
    if (host) senden();
  }

  function beginnen() {
    modus = 'spiel';
    ansicht();
    board?.sync(S);
    root.focus({ preventScroll: true });
    hilfeZeigen();
    ruhe();
  }

  function weiterspielen() {
    const alt = lesen(lokal, SPEICHER);
    if (alt?.T?.v !== 2) return;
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
        if (ABLAUF.has(a.type) && d.tick !== T.tick) { net.send('mk.nein', { v }, von); return; } // verspäteter Klick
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
      net.on('mk.nein', vomHost((d) => { gesperrt = 0; meldung(d.text); zeichne(); })),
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
        const stand = { ...d.st, log: [...L.log, ...d.log].slice(-PROTOKOLL) };
        if (d.ev.some((e) => e.t === 'turn')) verlaufMerken(stand);
        einreihen(d.ev, stand);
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
    letzteInsets = '';
    messen();
    board.setSpeed?.(faktor());
    board.setFlat?.(opt.flach);
    if (paused) board.setPaused?.(true);
    ansicht();
    if (modus === 'spiel' && S) board.sync(S);
    else tischdecke();
  };
  const brettOptionen = {
    onSpace: (i) => { if (!paused && modus === 'spiel' && S) { sound?.click(); umschalten({ art: 'feld', i }); } },
    onDiceClick: () => { const b = el.tun.querySelector('[data-typ="roll"]'); if (b && !paused && !bogen) b.click(); else if (laeuft) ueberspringen(); },
    onDrag: () => { if (modus === 'spiel' && !opt.hinweis) { opt.hinweis = true; schreiben(lokal, OPTIONEN, opt); hilfeWeg(); } },
    onCamera: (m) => { kamera = m; if (modus === 'spiel') kameraZeichnen(); },
    onStep: () => { if (!hurtig()) ton.schritt(); },
    onFx: (name) => { if (!hurtig() && ['haus', 'marke'].includes(name)) sound?.place(); },
    onBounce: (k = 1) => { if (!eilig) { sound?.noise(0.03, 0.05 * k + 0.02, 1100); sound?.tone(240 + k * 80, 0.04, 'triangle', 0.05 + 0.04 * k, 160); } },
  };
  import('./board3d.js').then((m) => { if (!tot) { brettFertig(m.createBoard, brettOptionen); board.mitTon = true; } }).catch((error) => {
    console.warn('Skyline Tycoon: 3D-Brett nicht verfügbar, es kommt das flache.', error);
    if (tot) return;
    el.board.replaceChildren();
    el.kamera.style.display = 'none'; // das flache Brett zeigt immer alles
    brettFertig(ui.createFlatBoard, brettOptionen);
    meldung('Dein Browser zeigt gerade kein 3D. Du spielst auf dem flachen Brett, sonst ist alles gleich.');
  });
  import('./pieces.js').then((m) => m.tokenPortraits?.({ size: 96 })).then((b) => { if (b && !tot) { bilder = b; vorZeichnen(); } }).catch(() => { /* dann bleiben die gezeichneten Zeichen */ });

  vorLaden();
  if (gast) {
    netzGast();
    vor = null;
    setze(el.vorLeib, '<p class="mk-hinweis">Verbindung zum Host.</p>');
    ansicht();
    fragen(true);
  } else if (host) {
    netzHost();
    const alt = lesen(sitzung, raumKey);
    if (alt?.vor) {
      ({ vor, v, verlauf, grund, gespielt } = alt);
      v += 1;
      if (alt.modus === 'spiel' && alt.T?.v === 2 && alt.T.players?.[net.selfId]) {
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
