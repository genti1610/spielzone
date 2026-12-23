// Mietkönig: reine Ansichten. Jede Funktion liefert HTML-Text, Zustand und Abläufe liegen in index.js.
// Klicks laufen über data-tu="aktion" (mit data-…-Werten), data-k hält den Tastaturfokus beim Neuzeichnen.
import { SPACES, GROUPS, DECKS, TOKENS, COLORS } from './data.js';
import { rentFor, groupOwned, netWorth, propsOf, unmortgageCost, maxRaise, DEFAULT_RULES } from './engine.js';

export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NB = '\u00a0';
export const zahl = (n) => Math.round(n).toLocaleString('de-DE');
export const geld = (n) => `${n < 0 ? '−' : ''}${zahl(Math.abs(n))}${NB}M`;
const mehrzahl = (n, eins, viele) => `${n}${NB}${n === 1 ? eins : viele}`;

/** Lesbare Schrift auf einer Grundfarbe. */
export function schriftAuf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.066 ? '#fffaf0' : '#21180f';
}
const gruppeStil = (group) => `--g:${GROUPS[group].color};--gt:${schriftAuf(GROUPS[group].color)}`;

/* ---------- Zeichen ---------- */

const svg = (body, box = 32) => `<svg viewBox="0 0 ${box} ${box}" fill="currentColor" aria-hidden="true">${body}</svg>`;
const strich = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const FIGUREN = {
  traktor: '<path d="M9 6h10l2 8h6a2 2 0 0 1 2 2v5h-3a5 5 0 0 0-9 0h-2A8 8 0 0 0 4 15.500V14h5zM12 9v5h6l-1.300-5z" fill-rule="evenodd"/><path d="M24 8h2.200v5H24z"/><path d="M8.500 16.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM22 20.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.700a1.300 1.300 0 1 1 0 2.600 1.300 1.300 0 0 1 0-2.600z" fill-rule="evenodd"/>',
  ente: '<path d="M19 4a6.500 6.500 0 0 1 6.400 5.500L30 11l-4.700 3a6.500 6.500 0 0 1-2 3c2.700 1.800 3.700 4 3.700 6 0 3.500-4 5-11 5C7 28 2 24.500 2 16.500c3 2.500 7 2.600 11.500 1.500A6.500 6.500 0 0 1 19 4zm2 4a1.400 1.400 0 1 0 0 2.800A1.400 1.400 0 0 0 21 8z" fill-rule="evenodd"/>',
  koffer: '<path d="M11 9V6.500A2.500 2.500 0 0 1 13.500 4h5A2.500 2.500 0 0 1 21 6.500V9h5a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3zm2.500 0h5V6.500h-5zM8 9v19h2V9zm14 0v19h2V9z" fill-rule="evenodd"/>',
  rakete: '<path d="M16 2c5 4 7 9 7 14l4 5v6l-6-3H11l-6 3v-6l4-5c0-5 2-10 7-14zm0 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/><path d="M13 25.500h6L16 31z"/>',
  kaktus: '<path d="M12.500 6.500a3.500 3.500 0 0 1 7 0V15h2a1.500 1.500 0 0 0 1.500-1.500v-2a2 2 0 0 1 4 0V14a5 5 0 0 1-5 5h-2.500v2h-7v-4H10a5 5 0 0 1-5-5V9.500a2 2 0 0 1 4 0v2A1.500 1.500 0 0 0 10.500 13h2z"/><path d="M8 22.500h16L22.500 30h-13z"/>',
  kessel: '<path d="M14 6a2 2 0 1 1 4 0c5 1 8 5 8.500 10L30 13.500v5L26 23a9 9 0 0 1-3 5H9c-3-2-4.500-5-4.500-9C4.500 12 8 7 14 6z"/>' + strich('M6 15C1 9 5 2 11 3.500', 2.2),
  sofa: '<path d="M7 7h18a3 3 0 0 1 3 3v3a4 4 0 0 0-4 4v2H8v-2a4 4 0 0 0-4-4v-3a3 3 0 0 1 3-3z"/><path d="M4 15a2.500 2.500 0 0 1 2.500 2.500V21h19v-3.500a2.500 2.500 0 0 1 5 0V24a2 2 0 0 1-2 2H27v2.500h-3V26H8v2.500H5V26H3.500a2 2 0 0 1-2-2v-6.500A2.500 2.500 0 0 1 4 15z"/>',
  gitarre: '<path d="M25 2l5 5-3 1.500-7.500 7.500c1.500 2.500.500 4.500-1.500 5.500s-2 2-2.500 4C14.500 29 11 30.500 7.500 28.500S1.500 21 3.500 18c1-1.500 3-2 5-2.500s2.500-1 3.500-2.500 3.500-2.500 5.500-1L24 5zM12 17.500a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z" fill-rule="evenodd"/>',
};
export const ZEICHEN = {
  menue: svg(strich('M5 9h22M5 16h22M5 23h22', 3)),
  zu: svg(strich('M8 8l16 16M24 8L8 24', 3)),
  protokoll: svg(strich('M8 4h16v24H8zM12 11h8M12 16h8M12 21h5')),
  kamera: svg(strich('M3 11l13-7 13 7-13 7zM3 11v10l13 7 13-7V11')),
  vor: svg('<path d="M4 6l11 10L4 26zM16 6l11 10-11 10z"/>'),
  bahn: svg('<path d="M9 3h14a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4l3 5h-3.500l-1.800-3h-9.400l-1.800 3H6l3-5a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm0 5v6h14V8zm1.500 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm11 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" fill-rule="evenodd"/>'),
  strom: svg('<path d="M19 2L6 18h8l-2 12 14-17h-8z"/>'),
  wasser: svg('<path d="M16 2c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17z"/>'),
  chance: svg('<path d="M16 2l4 9 10 1-7.500 6.500L25 28l-9-5-9 5 2.500-9.500L2 12l10-1z"/>'),
  chest: svg('<path d="M6 11a7 7 0 0 1 7-7h6a7 7 0 0 1 7 7v3H6zM4 16h9v3h6v-3h9v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM15 15h2v3h-2z"/>'),
};
const SYMBOLE = ['<circle cx="8" cy="8" r="6"/>', '<path d="M2.500 2.500h11v11h-11z"/>', '<path d="M8 1.200l7 12.300H1z"/>', '<path d="M8 .5L14 8l-6 7.500L2 8z"/>',
  '<path d="M8 .4l2.100 5 5.400.4-4.100 3.500 1.300 5.300L8 11.700l-4.700 2.900 1.300-5.300L.5 5.800l5.400-.4z"/>', '<path d="M5.700 1h4.600v4.700H15v4.600h-4.700V15H5.700v-4.700H1V5.700h4.700z"/>'];
export const symbol = (color) => `<svg viewBox="0 0 16 16" width="11" height="11" style="flex:none" fill="${esc(color)}" stroke="#2b2119" stroke-opacity=".45" aria-hidden="true">${SYMBOLE[Math.max(0, COLORS.indexOf(color)) % 6]}</svg>`;
export const figurSvg = (token) => svg(FIGUREN[token] || FIGUREN.koffer);
export const figur = (p, mini = '') => `<span class="mk-figur ${mini}" style="--f:${esc(p.color)};color:${schriftAuf(p.color)}">${figurSvg(p.token)}</span>`;
const tokenName = (id) => TOKENS.find((t) => t.id === id)?.name || '';

const knopf = (tu, text, { klasse = '', daten = '', k = '', aus = false, small = '' } = {}) =>
  `<button type="button" class="mk-btn ${klasse}" data-tu="${tu}" ${daten} data-k="${k || tu + daten.replace(/\W/g, '')}" ${aus ? 'aria-disabled="true"' : ''}>${small ? `<span>${text}<small>${small}</small></span>` : text}</button>`;

/* ---------- Sätze zum Geschehen ---------- */

const wo = (i) => SPACES[i].name;
export function haeuserText(n) {
  return n === 5 ? 'Hotel' : n ? mehrzahl(n, 'Haus', 'Häuser') : 'unbebaut';
}

/** Ein Satz je Ereignis. ich = Person vor dem Bildschirm (Du-Form) oder null. */
export function erzaehle(e, S, ich) {
  const name = (pid) => (pid === 'bank' ? 'die Bank' : pid === 'pot' ? 'Frei Parken' : S.players[pid]?.name || '');
  const v = (pid, du, er) => (pid === ich ? `Du ${du}` : `${name(pid)} ${er}`);
  const wem = (pid) => (pid === ich ? 'dir' : pid === 'bank' ? 'der Bank' : name(pid));
  switch (e.t) {
    case 'dice': {
      if (e.reason === 'werk') return `Neuwurf fürs Werk: ${e.dice[0]} und ${e.dice[1]}, mal zehn.`;
      const s = `${v(e.pid, 'würfelst', 'würfelt')} ${e.dice[0]} und ${e.dice[1]}`;
      return e.doubles ? `${s}: Pasch!` : `${s}, zusammen ${e.dice[0] + e.dice[1]}.`;
    }
    case 'move': {
      const besitzer = S.props[e.to]?.owner;
      const eigen = besitzer === e.pid ? (e.pid === ich ? ', das gehört dir' : ', eigener Besitz') : S.props[e.to]?.mortgaged ? ', beliehen, also keine Miete' : '';
      return `${v(e.pid, 'landest', 'landet')} auf ${e.to === 10 ? 'Nur zu Besuch' : wo(e.to)}${eigen}.`;
    }
    case 'money':
      if (e.reason === 'los') return `${v(e.pid, 'kommst', 'kommt')} über Los und ${e.pid === ich ? 'kassierst' : 'kassiert'} ${geld(e.delta)}.`;
      if (e.reason === 'pot') return `${v(e.pid, 'räumst', 'räumt')} den Topf bei Frei Parken ab: ${geld(e.delta)}.`;
      if (e.reason === 'jail') return `${v(e.pid, 'zahlst', 'zahlt')} ${geld(-e.delta)} und ${e.pid === ich ? 'kommst' : 'kommt'} aus dem Gefängnis.`;
      if (e.reason === 'interest') return `${v(e.pid, 'zahlst', 'zahlt')} ${geld(-e.delta)} Zinsen für übernommene Hypotheken.`;
      if (e.reason === 'card') return e.delta > 0 ? `${v(e.pid, 'bekommst', 'bekommt')} ${geld(e.delta)}.` : `${v(e.pid, 'zahlst', 'zahlt')} ${geld(-e.delta)}.`;
      return null;
    case 'rent': return e.amount ? `${v(e.from, 'zahlst', 'zahlt')} ${wem(e.to)} ${geld(e.amount)} Miete für ${wo(e.space)}.` : null;
    case 'tax': return `${v(e.pid, 'zahlst', 'zahlt')} ${geld(e.amount)} ${wo(e.amount === 100 ? 38 : 4)}.`;
    case 'card': return `${v(e.pid, 'ziehst', 'zieht')} eine Karte: ${DECKS[e.deck].name}.`;
    case 'buy': return `${v(e.pid, 'kaufst', 'kauft')} ${wo(e.space)} für ${geld(e.price)}.`;
    case 'build': return `${v(e.pid, 'baust', 'baut')} auf ${wo(e.space)}: ${haeuserText(e.houses)}.`;
    case 'sell': return `${v(e.pid, 'verkaufst', 'verkauft')} Gebäude auf ${wo(e.space)}, jetzt ${haeuserText(e.houses)}.`;
    case 'mortgage': return e.on ? `${v(e.pid, 'beleihst', 'beleiht')} ${wo(e.space)}.` : `${v(e.pid, 'löst', 'löst')} die Hypothek auf ${wo(e.space)} ab.`;
    case 'jail': return e.in ? `${v(e.pid, 'sitzt', 'sitzt')} jetzt im Gefängnis.` : `${v(e.pid, 'bist', 'ist')} wieder frei.`;
    case 'auctionStart': return e.kind === 'space' ? `${wo(e.space)} wird versteigert.` : `Das letzte ${e.kind === 'hotel' ? 'Hotel' : 'Haus'} der Bank wird versteigert.`;
    case 'bid': return `${v(e.pid, 'bietest', 'bietet')} ${geld(e.amount)}.`;
    case 'pass': return e.auto ? `${v(e.pid, 'kannst', 'kann')} nicht mehr mitbieten.` : `${v(e.pid, 'passt', 'passt')}.`;
    case 'auctionEnd': return e.winner ? `Zuschlag: ${v(e.winner, 'bekommst', 'bekommt')} ${e.kind === 'space' ? wo(e.space) : e.kind === 'hotel' ? 'das Hotel' : 'das Haus'} für ${geld(e.amount)}.` : `Niemand bietet auf ${wo(e.space)}, es bleibt bei der Bank.`;
    case 'trade': {
      if (e.status === 'offered') return `${v(e.from, 'bietest', 'bietet')} ${wem(e.to)} einen Handel an.`;
      if (e.status === 'accepted') return `Handel abgeschlossen: ${e.from === ich ? 'du' : name(e.from)} und ${e.to === ich ? 'du' : name(e.to)}.`;
      if (e.status === 'rejected') return `${v(e.to, 'lehnst', 'lehnt')} den Handel ab.`;
      if (e.status === 'counter') return `${v(e.to, 'machst', 'macht')} ein Gegenangebot.`;
      return 'Das Handelsangebot ist vom Tisch.';
    }
    case 'bankrupt': return e.resigned ? `${v(e.pid, 'gibst', 'gibt')} auf.` : `${v(e.pid, 'bist', 'ist')} bankrott. ${e.to === 'bank' ? 'Der Besitz geht an die Bank.' : `Alles geht an ${e.to === ich ? 'dich' : name(e.to)}.`}`;
    case 'turn': return e.pid === ich ? 'Du bist dran.' : `${name(e.pid)} ist dran.`;
    case 'over': return `${v(e.winner, 'gewinnst', 'gewinnt')} die Partie.`;
    default: return null;
  }
}

/** Der Satz, wenn nichts läuft: was wartet und warum. */
export function lage(S, wer, ich) {
  const p = S.players[wer];
  if (!p) return S.phase === 'over' ? 'Die Partie ist zu Ende.' : '';
  const du = wer === ich;
  const feld = SPACES[p.pos];
  if (S.trade && S.trade.to === wer) return du ? `${S.players[S.trade.from].name} bietet dir einen Handel an. Schau ihn dir an.` : `${p.name} prüft ${S.trade.from === ich ? 'dein Angebot' : `das Angebot von ${S.players[S.trade.from].name}`}.`;
  switch (S.phase) {
    case 'roll':
      if (p.jail) return du ? `Du sitzt im Gefängnis, Versuch ${p.jail} von 3. Ein Pasch, 50${NB}M oder eine Freikarte bringen dich raus.` : `${p.name} sitzt im Gefängnis und überlegt, wie es weitergeht.`;
      if (S.canRollAgain) return du ? 'Pasch! Du darfst noch einmal würfeln.' : `${p.name} hatte einen Pasch und würfelt noch einmal.`;
      return du ? 'Du bist dran. Würfle, oder baue und handle vorher.' : `${p.name} ist dran und würfelt gleich.`;
    case 'buy':
      if (!du) return `${feld.name} ist frei. ${p.name} überlegt.`;
      return p.money >= feld.price ? `${feld.name} ist noch frei. Kaufst du für ${geld(feld.price)}?` : `${feld.name} ist frei, aber dir fehlen ${geld(feld.price - p.money)}. Du kannst Geld auftreiben${S.rules.auction ? ' oder versteigern lassen' : ''}.`;
    case 'auction': {
      const was = S.auction.kind === 'space' ? wo(S.auction.space) : S.auction.kind === 'hotel' ? 'das letzte Hotel' : 'das letzte Haus';
      return du ? `Du bist mit Bieten dran: ${was}.` : `${p.name} überlegt ein Gebot für ${was}.`;
    }
    case 'card': return du ? `${DECKS[S.card.deck].name}: Lies deine Karte.` : `${p.name} liest die Karte.`;
    case 'debt': {
      const an = S.debt.to === 'bank' ? 'der Bank' : S.debt.to === 'pot' ? 'dem Topf' : S.debt.to === ich ? 'dir' : S.players[S.debt.to].name;
      return du ? `Du schuldest ${an} ${geld(S.debt.amount)}.` : `${p.name} schuldet ${an} ${geld(S.debt.amount)} und treibt Geld auf.`;
    }
    case 'end': return du ? 'Dein Zug ist fast vorbei. Bauen, handeln oder beenden?' : `${p.name} beendet gleich den Zug.`;
    default: return '';
  }
}

/* ---------- Spielerleiste ---------- */

export function spielerleiste(S, { ich, wer, weg = {} }) {
  return S.order.map((pid) => {
    const p = S.players[pid];
    const gruppen = Object.keys(GROUPS).map((g) => {
      const eigene = GROUPS[g].spaces.filter((i) => S.props[i]?.owner === pid);
      if (!eigene.length) return '';
      const voll = eigene.length === GROUPS[g].spaces.length;
      return `<span class="${voll ? 'is-voll' : ''}" style="--g:${GROUPS[g].color}">${GROUPS[g].spaces.map((i) => `<i class="${S.props[i]?.owner !== pid ? 'is-leer' : S.props[i].mortgaged ? 'is-hypo' : ''}"></i>`).join('')}</span>`;
    }).join('');
    const marke = p.out ? '<span class="mk-marke is-bot">raus</span>' : weg[pid] ? '<span class="mk-marke is-weg">weg</span>' : p.jail ? '<span class="mk-marke is-knast">Haft</span>' : p.bot ? '<span class="mk-marke is-bot">Bot</span>' : '';
    const besitz = propsOf(S, pid).length;
    return `<button type="button" class="mk-chip ${wer === pid ? 'is-dran' : ''} ${p.out ? 'is-raus' : ''}" style="--f:${esc(p.color)}" data-tu="spieler" data-pid="${esc(pid)}" data-k="chip${esc(pid)}" aria-label="${esc(p.name)}${p.bot ? ', Bot' : ''}, ${p.out ? 'ausgeschieden' : `${geld(p.money)}, ${mehrzahl(besitz, 'Grundstück', 'Grundstücke')}`}${wer === pid ? ', ist dran' : ''}. Besitz ansehen">
      ${figur(p)}<span class="mk-chip-name"><span>${pid === ich ? 'Du' : esc(p.name)}</span>${symbol(p.color)}${marke}</span><span class="mk-zahl mk-chip-geld" data-geld="${esc(pid)}"></span>
      <span class="mk-besitz">${gruppen}</span></button>`;
  }).join('');
}

/** Feld der Person am Zug: Name, Preis und was es hier kostet. */
export function ort(S, pid, ich) {
  const p = S.players[pid];
  const f = SPACES[p.pos];
  const prop = S.props[p.pos];
  const wem = prop && (prop.owner === ich ? 'gehört dir' : `gehört ${S.players[prop.owner].name}`);
  const text = p.pos === 10 ? (p.jail ? 'sitzt im Gefängnis' : 'nur zu Besuch')
    : !f.price ? { go: `200${NB}M im Vorbeigehen`, tax: `${geld(f.amount)} zahlen`, parking: S.rules.freeParkingPot ? `Topf: ${geld(S.pot)}` : 'Pause', gotojail: 'direkt in Haft' }[f.type] || 'Karte ziehen'
      : prop ? `${wem}${prop.mortgaged ? ', beliehen' : f.type === 'utility' ? '' : `, Miete ${geld(rentFor(S, p.pos, 7))}`}` : 'noch frei';
  return `<i style="--g:${f.group ? GROUPS[f.group].color : '#17463a'}"></i><b>${esc(p.pos === 10 ? 'Gefängnis' : f.name)}</b><small>${esc(text)}</small>${f.price ? `<span class="mk-zahl">${geld(f.price)}</span>` : ''}`;
}

/* ---------- Urkunden ---------- */

export function urkunde(i, S, dicht = false) {
  const f = SPACES[i];
  const prop = S?.props[i];
  const kurz = S?.rules.speed === 'kurz';
  const zeile = (text, wert, jetzt) => `<tr class="${jetzt ? 'is-jetzt' : ''}"><td>${text}${jetzt ? '<span class="mk-sr"> (gilt jetzt)</span>' : ''}</td><td class="mk-zahl">${wert}</td></tr>`;
  const offen = prop && !prop.mortgaged;
  const voll = prop && groupOwned(S, prop.owner, f.group);
  const zahlDer = prop ? GROUPS[f.group].spaces.filter((n) => S.props[n]?.owner === prop.owner).length : 0;
  let zeilen = '';
  let kosten = '';
  let hinweis = '';
  if (f.type === 'street') {
    zeilen = zeile('Miete', geld(f.rent[0]), offen && !voll) + zeile('mit ganzer Farbgruppe', geld(f.rent[0] * 2), offen && voll && !prop.houses);
    for (let n = 1; n <= 5; n += 1) if (!(kurz && n === 4)) zeilen += zeile(`mit ${n === 5 ? 'Hotel' : haeuserText(n)}`, geld(f.rent[n]), offen && prop.houses === n);
    kosten = zeile('Ein Haus kostet', geld(f.house)) + zeile('Ein Hotel kostet', `${geld(f.house)} + ${kurz ? 3 : 4} Häuser`);
    hinweis = 'Gebaut wird, sobald dir die ganze Farbgruppe gehört.';
  } else if (f.type === 'station') {
    zeilen = f.rent.map((r, n) => zeile(`mit ${mehrzahl(n + 1, 'Bahnhof', 'Bahnhöfen')}`, geld(r), offen && zahlDer === n + 1)).join('');
  } else {
    zeilen = zeile('mit einem Werk', `${f.rent[0]} × Augenzahl`, offen && zahlDer === 1) + zeile('mit beiden Werken', `${f.rent[1]} × Augenzahl`, offen && zahlDer === 2);
  }
  const zeichen = f.type === 'station' ? ZEICHEN.bahn : f.type === 'utility' ? (i === 12 ? ZEICHEN.strom : ZEICHEN.wasser) : '';
  return `<article class="mk-urkunde ${prop?.mortgaged ? 'is-hypo' : ''} ${dicht ? 'is-dicht' : ''}" style="${gruppeStil(f.group)}"><div>
    <header>${zeichen}<small>Besitzurkunde</small><h3>${esc(f.name)}</h3></header>
    <table><tbody>${zeilen}</tbody><tbody>${kosten}${zeile('Kaufpreis', geld(f.price))}${zeile('Hypothekenwert', geld(f.mortgage))}</tbody></table>
    ${prop?.mortgaged ? `<p class="mk-klein"><b>Beliehen, bringt keine Miete.</b> Auslösen kostet ${geld(unmortgageCost(S, i))}.</p>` : hinweis && !dicht ? `<p class="mk-klein">${hinweis}</p>` : ''}
  </div></article>`;
}

const FELDTEXT = {
  go: (S) => `Wer über Los zieht, bekommt 200${NB}M.${S.rules.doubleOnGo ? ` Wer genau darauf landet, bekommt 400${NB}M.` : ''}`,
  jail: () => `Wer hier landet, ist nur zu Besuch. Heraus kommst du mit einem Pasch, 50${NB}M oder einer Freikarte. Nach dem dritten Versuch musst du zahlen.`,
  parking: (S) => (S.rules.freeParkingPot ? `Im Topf liegen ${geld(S.pot)}. Wer hier landet, bekommt alles.` : 'Eine Pause. Hier passiert nichts.'),
  gotojail: () => `Du gehst direkt ins Gefängnis. Über Los kommst du dabei nicht, also gibt es auch keine 200${NB}M.`,
  chance: () => 'Zieh die oberste Karte und tu, was darauf steht.',
  chest: () => 'Zieh die oberste Karte und tu, was darauf steht.',
};

export function feldBogen(i, S, { ich, darfHandeln }) {
  const f = SPACES[i];
  const prop = S.props[i];
  const da = S.order.filter((pid) => S.players[pid].pos === i && !S.players[pid].out);
  const gaeste = da.length ? `<p class="mk-hinweis">Hier ${da.length === 1 ? 'steht' : 'stehen'}: ${da.map((pid) => esc(S.players[pid].name)).join(', ')}</p>` : '';
  if (!f.price) return { titel: f.name, leib: `<p style="font-size:17px">${f.type === 'tax' ? `Hier zahlst du ${geld(f.amount)}${S.rules.freeParkingPot ? ' in den Topf bei Frei Parken' : ' an die Bank'}.` : FELDTEXT[f.type](S)}</p>${gaeste}` };
  const besitzer = prop && S.players[prop.owner];
  const status = prop
    ? `<p class="mk-hinweis" style="display:flex;gap:8px;align-items:center;justify-content:center">${figur(besitzer, 'is-mini')}<span>${prop.owner === ich ? 'Gehört <b>dir</b>' : `Gehört <b>${esc(besitzer.name)}</b>`}${f.type === 'street' ? `, ${haeuserText(prop.houses)}` : ''}.${f.type !== 'utility' && !prop.mortgaged ? ` Miete jetzt: <b>${geld(rentFor(S, i, 7))}</b>` : ''}</span></p>`
    : `<p class="mk-hinweis" style="text-align:center">Noch frei. Wer hier landet, darf für <b>${geld(f.price)}</b> kaufen.</p>`;
  const fuss = prop && prop.owner === ich ? knopf('verwalten', 'Meinen Besitz verwalten', { klasse: 'is-gruen' })
    : prop && ich && darfHandeln ? knopf('handelneu', `Mit ${esc(besitzer.name)} darüber handeln`, { klasse: 'is-gruen', daten: `data-pid="${esc(prop.owner)}" data-i="${i}"` }) : '';
  return { titel: f.name, leib: urkunde(i, S) + status + gaeste, fuss };
}

/* ---------- Aktionsbereich ---------- */

export const wuerfel = (dice) => {
  const an = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return `<span class="mk-wuerfel" role="img" aria-label="Würfel: ${dice[0]} und ${dice[1]}">${dice.map((d) => `<i>${Array.from({ length: 9 }, (_, n) => (an[d].includes(n) ? '<b></b>' : '<span></span>')).join('')}</i>`).join('')}</span>`;
};

const zettel = (i, S) => {
  const f = SPACES[i];
  const miete = f.type === 'street' ? `Miete ${zahl(f.rent[0])} bis ${geld(f.rent[5])}` : f.type === 'station' ? `Miete 25 bis 200${NB}M` : 'Miete nach Augenzahl';
  const fehlen = GROUPS[f.group].spaces.filter((n) => n !== i);
  const wer = [...new Set(fehlen.map((n) => S.props[n]?.owner).filter(Boolean))];
  const zusatz = wer.length === 1 && fehlen.every((n) => S.props[n]?.owner === wer[0]) ? ` · macht Gruppe von ${esc(S.players[wer[0]].name)} voll` : '';
  return `<button type="button" class="mk-zettel" style="${gruppeStil(f.group)}" data-tu="feld" data-i="${i}" data-k="zettel" aria-label="Urkunde ${esc(f.name)} ansehen"><i></i><b>${esc(f.name)}</b><small>${miete}${zusatz}</small><span class="mk-zahl">${geld(f.price)}</span></button>`;
};

const neben = (can, S, ich) => {
  const teile = [];
  if (propsOf(S, ich).length) teile.push(knopf('verwalten', can.build ? 'Bauen' : 'Besitz', { klasse: can.build ? 'is-gruen' : '' }));
  if (can.offerTrade) teile.push(knopf('handelneu', 'Handeln'));
  return teile.join('');
};

/** Knöpfe und Felder für die Person, auf die gewartet wird. can = legal() nach Typ sortiert. */
export function aktionen(S, ich, can, { gross, gebot = '', angebotWartet = false } = {}) {
  const p = S.players[ich];
  if (can.rejectTrade) {
    return `<div class="mk-reihe">${knopf('handelzeigen', 'Angebot ansehen', { klasse: 'is-haupt' })}</div>`;
  }
  if (S.phase === 'roll') {
    let h = '';
    if (p.jail) {
      if (can.useJailCard) h += knopf('zug', 'Freikarte einlösen', { klasse: 'is-gruen', daten: 'data-typ="useJailCard"' });
      if (can.payJail) h += knopf('zug', `50${NB}M zahlen`, { klasse: 'is-gruen', daten: 'data-typ="payJail"' });
    }
    return `<div class="mk-reihe">${knopf('zug', p.jail ? 'Auf Pasch würfeln' : S.canRollAgain ? 'Noch einmal würfeln' : 'Würfeln', { klasse: 'is-haupt', daten: 'data-typ="roll" data-haupt' })}${h}${neben(can, S, ich)}</div>`;
  }
  if (S.phase === 'buy') {
    const i = p.pos;
    const lassen = S.rules.auction ? 'Versteigern lassen' : 'Nicht kaufen';
    return `${gross ? urkunde(i, S, true) : zettel(i, S)}
      <div class="mk-reihe">${can.buy ? knopf('zug', `Kaufen für ${geld(SPACES[i].price)}`, { klasse: 'is-haupt', daten: 'data-typ="buy" data-haupt' }) : knopf('verwalten', 'Geld auftreiben', { klasse: 'is-haupt' })}
      ${knopf('zug', lassen, { daten: 'data-typ="decline"' })}</div>
      ${can.buy ? `<p class="mk-hinweis">Danach hast du noch <b>${geld(p.money - SPACES[i].price)}</b>.</p>` : ''}`;
  }
  if (S.phase === 'card') return `<div class="mk-reihe">${knopf('zug', 'Alles klar', { klasse: 'is-haupt', daten: 'data-typ="ackCard" data-haupt' })}</div>`;
  if (S.phase === 'auction') return bieten(S, ich, can, gebot);
  if (S.phase === 'debt') return schulden(S, ich, can);
  if (S.phase === 'end') return `<div class="mk-reihe">${knopf('zug', 'Zug beenden', { klasse: 'is-haupt', daten: 'data-typ="endTurn" data-haupt' })}${neben(can, S, ich)}</div>${angebotWartet ? '<p class="mk-hinweis">Dein Angebot liegt auf dem Tisch.</p>' : ''}`;
  return '';
}

/** Versteigerung, auch für alle, die nur zuschauen (can leer). */
export function versteigerung(S, ich) {
  const a = S.auction;
  const was = a.kind === 'space' ? zettel(a.space, S) : `<p class="mk-gut">${a.kind === 'hotel' ? 'Das letzte Hotel' : 'Das letzte Haus'} der Bank, wird sofort gebaut.</p>`;
  const bar = ich && S.players[ich] && !S.players[ich].out ? `<span class="mk-bar"><small>Du hast</small><b class="mk-zahl">${geld(S.players[ich].money)}</b></span>` : '';
  const hoch = a.highBy
    ? `<div class="mk-gebot"><span><small>Höchstgebot ${a.highBy === ich ? 'von dir' : `von ${esc(S.players[a.highBy].name)}`}</small><span class="mk-zahl mk-hammer">${geld(a.high)}</span></span>${figur(S.players[a.highBy])}${bar}</div>`
    : `<div class="mk-gebot"><span><small>Noch kein Gebot</small><span class="mk-zahl">ab ${geld(a.min)}</span></span>${bar}</div>`;
  const liste = S.order.filter((pid) => !S.players[pid].out).map((pid) => `<li class="${a.active.includes(pid) ? '' : 'is-weg'} ${a.turn === pid ? 'is-am-zug' : ''}">${figur(S.players[pid], 'is-mini')}${pid === ich ? 'Du' : esc(S.players[pid].name)}</li>`).join('');
  return `${was}${hoch}<ul class="mk-bieter" aria-label="Wer noch mitbietet">${liste}</ul>`;
}

function bieten(S, ich, can, gebot) {
  const a = S.auction;
  const p = S.players[ich];
  const basis = a.high;
  const stufen = a.high ? [1, 10, 50, 100] : [a.min, 50, 100, 200];
  const knoepfe = stufen.map((n) => knopf('bieten', a.high ? `+${n}` : geld(n), { daten: `data-n="${basis + n}"`, k: `biet${n}`, aus: basis + n > p.money, small: a.high ? geld(basis + n) : '' })).join('');
  const orte = can.bid?.[0].spaces;
  const wahl = orte ? `<label class="mk-hinweis mk-bauort">Bauen auf <select class="mk-feld" data-feld="gebotfeld" data-k="gebotfeld">${orte.map((i) => `<option value="${i}" ${i === can.bid[0].space ? 'selected' : ''}>${esc(wo(i))}</option>`).join('')}</select></label>` : '';
  return `${versteigerung(S, ich)}${wahl}
    ${can.bid ? `<div class="mk-vier">${knoepfe}</div>
    <form class="mk-eigen" data-form="gebot"><input class="mk-feld" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-feld="gebot" data-k="gebot" aria-label="Eigenes Gebot, mindestens ${a.min} M" placeholder="Eigener Betrag" value="${esc(gebot)}"><button class="mk-btn is-gruen" data-k="gebotok">Bieten</button></form>` : `<p class="mk-warn">Dein Bargeld reicht nicht für ${geld(a.min)}.${can.mortgage || can.sell ? ' Du kannst noch etwas beleihen oder verkaufen.' : ''}</p>`}
    <div class="mk-reihe">${can.mortgage || can.sell ? knopf('verwalten', 'Geld auftreiben') : ''}${knopf('zug', 'Passen', { daten: 'data-typ="pass"' })}</div>`;
}

/** Vorschläge gegen Schulden, das Schmerzloseste zuerst. */
export function vorschlaege(S, pid, can) {
  const fehlt = S.debt.amount - S.players[pid].money;
  const liste = [];
  for (const m of can.mortgage || []) liste.push({ ...m, plus: m.refund, last: groupOwned(S, pid, SPACES[m.space].group) ? 2 : 1, text: `${wo(m.space)} beleihen` });
  for (const v of can.sell || []) liste.push({ ...v, plus: v.refund, last: 3, text: `${S.props[v.space].houses === 5 ? 'Hotel' : 'Haus'} auf ${wo(v.space)} verkaufen` });
  // In jeder Gruppe zuerst der kleinste Posten, der allein reicht, sonst der größte.
  return liste.sort((a, b) => a.last - b.last || (b.plus >= fehlt) - (a.plus >= fehlt) || (a.plus >= fehlt ? a.plus - b.plus : b.plus - a.plus));
}

function schulden(S, ich, can) {
  const p = S.players[ich];
  const fehlt = S.debt.amount - p.money;
  if (can.payDebt) {
    return `<p class="mk-gut">Es reicht. Nach dem Bezahlen bleiben dir ${geld(p.money - S.debt.amount)}.</p><div class="mk-reihe">${knopf('zug', `${geld(S.debt.amount)} bezahlen`, { klasse: 'is-haupt', daten: 'data-typ="payDebt" data-haupt' })}${knopf('verwalten', 'Besitz')}</div>`;
  }
  const liste = vorschlaege(S, ich, can);
  const hoechstens = maxRaise(S, ich);
  if (can.bankrupt) {
    return `<p class="mk-warn">Dir fehlen noch ${geld(fehlt)}. Selbst wenn du alles verkaufst und beleihst, kommst du nur auf ${geld(hoechstens)}. ${can.offerTrade ? 'Retten kann dich nur noch ein Handel.' : ''}</p>
      <div class="mk-reihe">${can.offerTrade ? knopf('handelneu', 'Handel versuchen', { klasse: 'is-gruen' }) : ''}${liste.length ? knopf('verwalten', 'Besitz') : ''}${knopf('bankrott', 'Bankrott anmelden')}</div>`;
  }
  return `<p class="mk-warn">Dir fehlen noch <span class="mk-zahl">${geld(fehlt)}</span>.</p>
    <div class="mk-posten">${liste.slice(0, 3).map((v) => `<button type="button" data-tu="zug" data-typ="${v.type}" data-i="${v.space}" data-k="vor${v.type}${v.space}" style="${gruppeStil(SPACES[v.space].group)}"><i class="mk-balken"></i><span>${esc(v.text)}</span><b class="mk-zahl">+${geld(v.plus)}</b></button>`).join('')}</div>
    <div class="mk-reihe">${knopf('schuldenauto', 'Automatisch auftreiben', { klasse: 'is-haupt', daten: 'data-haupt' })}${knopf('verwalten', 'Selbst aussuchen')}${can.offerTrade ? knopf('handelneu', 'Handeln') : ''}</div>`;
}

export function ereigniskarte(card, S, { ich, klickbar }) {
  const p = S.players[card.pid];
  return `<button type="button" class="mk-karte is-${card.deck}" ${klickbar ? 'data-tu="zug" data-typ="ackCard"' : 'data-tu="skip"'} data-k="karte"><div><h3>${ZEICHEN[card.deck]}${DECKS[card.deck].name}</h3><p>${esc(card.text).replace(/(\d) M\b/g, `$1${NB}M`)}</p><footer>${figur(p, 'is-mini')}${card.pid === ich ? 'Deine Karte' : `Karte für ${esc(p.name)}`}</footer></div></button>`;
}

export function protokoll(S) {
  return [...S.log].reverse().map((z) => `<li style="--f:${esc(S.players[z.pid]?.color || '#b9a678')}"><span>${esc(z.text)}</span></li>`).join('');
}

/* ---------- Besitz verwalten ---------- */

const haeuserBild = (n) => (n === 5 ? '<span class="mk-haeuser" role="img" aria-label="Hotel"><i class="is-hotel"></i></span>' : n ? `<span class="mk-haeuser" role="img" aria-label="${haeuserText(n)}">${'<i></i>'.repeat(n)}</span>` : '');

/** warum(typ, feld) -> null (geht) oder Begründung */
export function besitzBogen(S, pid, { ich, can, warum, darfHandeln, meinZug }) {
  const p = S.players[pid];
  const eigen = pid === ich;
  const gruppen = Object.keys(GROUPS).filter((g) => GROUPS[g].spaces.some((i) => S.props[i]?.owner === pid));
  const finde = (typ, i) => (can[typ] || []).find((a) => a.space === i);
  const leib = gruppen.map((g) => {
    const felder = GROUPS[g].spaces;
    const eigene = felder.filter((i) => S.props[i]?.owner === pid);
    const voll = eigene.length === felder.length;
    const strasse = SPACES[felder[0]].type === 'street';
    const fehlend = felder.filter((i) => !eigene.includes(i)).map((i) => `${wo(i)} (${S.props[i] ? (S.props[i].owner === ich ? 'gehört dir' : `gehört ${S.players[S.props[i].owner].name}`) : 'noch frei'})`);
    const zeilen = eigene.map((i) => {
      const f = SPACES[i];
      const prop = S.props[i];
      const miete = prop.mortgaged ? 'beliehen, keine Miete' : f.type === 'utility' ? `${f.rent[eigene.length - 1]} × Augen` : `Miete ${geld(rentFor(S, i, 7))}`;
      let knoepfe = '';
      const gruende = new Set();
      if (eigen) {
        const taste = (typ, text, small) => {
          const grund = warum(typ, i);
          if (grund && typ !== 'sell') gruende.add(grund);
          return knopf('zug', text, { klasse: `is-klein ${typ === 'build' && !grund ? 'is-gruen' : ''}`, daten: `data-typ="${typ}" data-i="${i}"`, aus: Boolean(grund), small });
        };
        if (strasse && voll && !prop.mortgaged && prop.houses < 5) {
          const hotel = prop.houses === (S.rules.speed === 'kurz' ? 3 : 4);
          knoepfe += taste('build', hotel ? 'Hotel bauen' : 'Haus bauen', `−${geld(f.house)}`);
        }
        if (prop.houses) knoepfe += taste('sell', prop.houses === 5 ? 'Hotel verkaufen' : 'Haus verkaufen', `+${geld(finde('sell', i)?.refund ?? f.house / 2)}`);
        else if (prop.mortgaged) knoepfe += taste('unmortgage', 'Auslösen', `−${geld(unmortgageCost(S, i))}`);
        else if (!felder.some((n) => S.props[n]?.houses)) knoepfe += taste('mortgage', 'Beleihen', `+${geld(f.mortgage)}`);
      }
      return `<div class="mk-strasse"><div class="mk-strasse-kopf"><button type="button" data-tu="feld" data-i="${i}" data-k="str${i}">${esc(f.name)}</button>${haeuserBild(prop.houses)}<span>${miete}</span></div>${knoepfe ? `<div class="mk-knopfpaar">${knoepfe}</div>` : ''}${meinZug && gruende.size ? `<p class="mk-grund">${[...gruende].map(esc).join(' ')}</p>` : ''}</div>`;
    }).join('');
    const rest = strasse && voll ? 'komplett' : `${eigene.length} von ${felder.length}`;
    return `<section class="mk-gruppe" style="${gruppeStil(g)}"><header><h3>${GROUPS[g].name}</h3><span>${rest}</span></header>${zeilen}${!voll ? `<p class="mk-grund" style="padding:8px 12px 10px;border-top:1px solid #e6d9b6">${strasse && eigen ? 'Zum Bauen fehlt' : 'Es fehlt'}: ${esc(fehlend.join(', '))}</p>` : ''}</section>`;
  }).join('');
  const sperre = eigen && !meinZug && gruppen.length ? `<p class="mk-warn" style="background:#efe2bf;color:var(--tinte)">Bauen und beleihen kannst du in deinem Zug oder zwischen zwei Zügen.</p>` : '';
  const kopf = `<div style="display:flex;gap:10px;align-items:center">${figur(p)}<div><b class="mk-zahl" style="font-size:22px">${geld(p.money)}</b><div class="mk-hinweis">bar, Vermögen insgesamt ${geld(netWorth(S, pid))}${p.jailCards.length ? `, ${mehrzahl(p.jailCards.length, 'Freikarte', 'Freikarten')}` : ''}</div></div></div>`;
  const bank = eigen && gruppen.some((g) => groupOwned(S, pid, g) && SPACES[GROUPS[g].spaces[0]].type === 'street') ? `<p class="mk-hinweis">Die Bank hat noch ${mehrzahl(S.bank.houses, 'Haus', 'Häuser')} und ${mehrzahl(S.bank.hotels, 'Hotel', 'Hotels')}.</p>` : '';
  return {
    titel: eigen ? 'Mein Besitz' : p.name,
    leib: kopf + sperre + (leib || `<p class="mk-hinweis">${eigen ? 'Du besitzt noch nichts. Lande auf einem freien Feld und kauf es.' : 'Noch kein Besitz.'}</p>`) + bank,
    fuss: !eigen && !p.out && darfHandeln ? knopf('handelneu', `Mit ${esc(p.name)} handeln`, { klasse: 'is-gruen', daten: `data-pid="${esc(pid)}"` }) : eigen && can.offerTrade ? knopf('handelneu', 'Handeln') : '',
  };
}

/* ---------- Handel ---------- */

/** Farbgruppen, die pid durch den Tausch gewinnt oder verliert. */
function gruppenWechsel(S, von, an, give, take) {
  const besitzer = (i) => (give.props.includes(i) ? an : take.props.includes(i) ? von : S.props[i]?.owner);
  const out = { [von]: { plus: [], minus: [] }, [an]: { plus: [], minus: [] } };
  for (const g of Object.keys(GROUPS)) {
    for (const pid of [von, an]) {
      const vorher = groupOwned(S, pid, g);
      const nachher = GROUPS[g].spaces.every((i) => besitzer(i) === pid);
      if (nachher && !vorher) out[pid].plus.push(GROUPS[g].name);
      if (vorher && !nachher) out[pid].minus.push(GROUPS[g].name);
    }
  }
  return out;
}
const seitenWert = (S, seite) => seite.money + seite.props.reduce((n, i) => n + (S.props[i]?.mortgaged ? SPACES[i].mortgage : SPACES[i].price), 0) + seite.jailCards * 50;

function waage(S, h, ich, fees = {}) {
  const wechsel = gruppenWechsel(S, h.from, h.to, h.give, h.take);
  const zeile = (pid, seite) => `<div><dt>${pid === ich ? 'Du bekommst' : `${esc(S.players[pid].name)} bekommt`}</dt><dd class="mk-zahl"><b>${geld(seitenWert(S, seite))}</b></dd></div>`;
  const merk = [h.from, h.to].flatMap((pid) => {
    const wer = pid === ich ? 'Du hast' : `${esc(S.players[pid].name)} hat`;
    return [
      ...(wechsel[pid].plus.length ? [`<p class="${pid === ich ? 'mk-gut' : 'mk-warn'}">${wer} danach komplett: ${wechsel[pid].plus.join(', ')}</p>`] : []),
      ...(wechsel[pid].minus.length ? [`<p class="mk-warn">${wer} danach nicht mehr komplett: ${wechsel[pid].minus.join(', ')}</p>`] : []),
      ...(fees[pid] ? [`<p class="mk-hinweis">${pid === ich ? 'Du zahlst' : `${esc(S.players[pid].name)} zahlt`} dazu ${geld(fees[pid])} Zinsen für übernommene Hypotheken.</p>`] : []),
    ];
  }).join('');
  return `<dl class="mk-waage">${zeile(h.from, h.take)}${zeile(h.to, h.give)}</dl><p class="mk-hinweis mk-rechnung" style="font-size:12.5px">Gerechnet nach Kaufpreis, Freikarten zu 50${NB}M.</p>${merk}`;
}

const postenText = (S, i) => {
  const f = SPACES[i];
  const besitzer = S.props[i]?.owner;
  const n = GROUPS[f.group].spaces.filter((x) => S.props[x]?.owner === besitzer).length;
  return `<i class="mk-balken"></i><span>${esc(f.name)}<small>${geld(f.price)}, ${n} von ${GROUPS[f.group].spaces.length}${S.props[i]?.mortgaged ? ', beliehen' : ''}</small></span>`;
};

/** Zusammenstellen: h = { from, to, give, take, gegen } */
export function handelBogen(S, h, { ich, partner, check }) {
  const seite = (pid, key) => {
    const s = h[key];
    const p = S.players[pid];
    const du = pid === ich;
    const felder = propsOf(S, pid).sort((a, b) => a - b);
    const bebaut = (i) => SPACES[i].type === 'street' && GROUPS[SPACES[i].group].spaces.some((n) => S.props[n]?.houses);
    const karten = p.jailCards.length ? `<button type="button" data-tu="hfrei" data-seite="${key}" data-k="hfrei${key}" aria-pressed="${s.jailCards > 0}" style="--g:var(--gold)"><i class="mk-balken"></i><span>Freikarte<small>${s.jailCards} von ${p.jailCards.length}</small></span></button>` : '';
    return `<section class="mk-seite"><h3>${figur(p, 'is-mini')}<span>${du ? 'Du gibst' : `${esc(p.name)} gibt`}</span></h3>
      <div class="mk-geldwahl"><button type="button" class="mk-btn" data-tu="hgeld" data-seite="${key}" data-n="-10" data-k="hm${key}" aria-label="10 M weniger">−</button><input class="mk-feld" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-feld="hgeld" data-seite="${key}" data-k="hg${key}" aria-label="Geld, das ${du ? 'du gibst' : `${esc(p.name)} gibt`}" value="${s.money || ''}" placeholder="0${NB}M"><button type="button" class="mk-btn" data-tu="hgeld" data-seite="${key}" data-n="10" data-k="hp${key}" aria-label="10 M mehr">+</button></div>
      <p class="mk-hinweis" style="font-size:12.5px">hat ${geld(p.money)}</p>
      <div class="mk-posten">${felder.map((i) => `<button type="button" data-tu="hfeld" data-seite="${key}" data-i="${i}" data-k="hf${i}" style="${gruppeStil(SPACES[i].group)}" aria-pressed="${s.props.includes(i)}" ${bebaut(i) ? 'disabled title="Erst die Häuser der Gruppe verkaufen"' : ''}>${postenText(S, i)}</button>`).join('')}${karten}${felder.length || karten ? '' : '<p class="mk-hinweis">Kein Besitz</p>'}</div></section>`;
  };
  const wahl = h.gegen ? '' : `<div class="mk-partner" role="group" aria-label="Mit wem?">${partner.map((pid) => `<button type="button" data-tu="hpartner" data-pid="${esc(pid)}" data-k="hpa${esc(pid)}" aria-pressed="${pid === h.to}">${figur(S.players[pid], 'is-mini')}${esc(S.players[pid].name)}</button>`).join('')}</div>`;
  const leer = check.code === 'trade-empty';
  return {
    titel: h.gegen ? `Gegenangebot an ${S.players[h.to].name}` : 'Handel anbieten',
    leib: `${wahl}<div class="mk-tausch">${seite(h.from, 'give')}${seite(h.to, 'take')}</div>`,
    fuss: `${leer ? '<p class="mk-hinweis">Tippe an, was den Besitzer wechseln soll.</p>' : waage(S, h, ich, check.fees)}${!check.ok && !leer ? `<p class="mk-warn">${esc(check.message)}</p>` : ''}${knopf('hsenden', h.gegen ? 'Gegenangebot machen' : 'Angebot machen', { klasse: 'is-haupt', aus: !check.ok })}`,
  };
}

/** Vorliegendes Angebot aus Sicht des Empfängers (oder Zuschauers). */
export function angebotBogen(S, { ich, can, check }) {
  const h = S.trade;
  const seite = (pid, s) => `<section class="mk-seite"><h3>${figur(S.players[pid], 'is-mini')}<span>${pid === ich ? 'Du gibst' : `${esc(S.players[pid].name)} gibt`}</span></h3><ul class="mk-posten">${s.money ? `<li style="--g:var(--plus)"><i class="mk-balken"></i><span class="mk-zahl" style="font-size:18px">${geld(s.money)}</span></li>` : ''}${s.props.map((i) => `<li style="${gruppeStil(SPACES[i].group)}">${postenText(S, i)}</li>`).join('')}${s.jailCards ? `<li style="--g:var(--gold)"><i class="mk-balken"></i><span>${mehrzahl(s.jailCards, 'Freikarte', 'Freikarten')}</span></li>` : ''}${!s.money && !s.props.length && !s.jailCards ? '<li style="--g:transparent"><i class="mk-balken"></i><span>nichts</span></li>' : ''}</ul></section>`;
  const annehmbar = Boolean(can.acceptTrade);
  const knoepfe = can.rejectTrade
    ? `<div class="mk-reihe">${knopf('zug', 'Annehmen', { klasse: 'is-haupt', daten: 'data-typ="acceptTrade"', aus: !annehmbar })}${can.offerTrade ? knopf('hgegen', 'Gegenangebot') : ''}${knopf('zug', 'Ablehnen', { daten: 'data-typ="rejectTrade"' })}</div>`
    : can.cancelTrade ? knopf('zug', 'Angebot zurückziehen', { daten: 'data-typ="cancelTrade"' }) : '';
  return {
    titel: h.to === ich ? `${S.players[h.from].name} bietet dir an` : `Angebot an ${S.players[h.to].name}`,
    leib: `<div class="mk-tausch">${h.to === ich ? seite(h.from, h.give) + seite(h.to, h.take) : seite(h.from, h.give) + seite(h.to, h.take)}</div>`,
    fuss: `${waage(S, h, ich, check.fees)}${can.rejectTrade && !annehmbar ? `<p class="mk-warn">${esc(check.message || 'Gerade geht das nicht.')}</p>` : ''}${knoepfe}`,
  };
}

/* ---------- Menü ---------- */

const wahl = (tu, werte, jetzt, aus = false, label = '') => `<div class="mk-wahl" role="group" aria-label="${label}">${werte.map(([w, t]) => `<button type="button" data-tu="${tu}" data-w="${w}" data-k="${tu}${w}" aria-pressed="${String(w) === String(jetzt)}" ${aus ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
const schalter = (tu, an, label, aus = false) => `<button type="button" class="mk-schalter" role="switch" data-tu="${tu}" data-k="${tu}" aria-checked="${an}" aria-label="${label}" ${aus ? 'disabled' : ''}></button>`;

export function regelnKurz(r) {
  const extra = [];
  if (r.speed === 'kurz') extra.push('Kurzspiel');
  if (r.timeLimitMin) extra.push(`Zeitlimit ${r.timeLimitMin} Minuten`);
  if (!r.auction) extra.push('ohne Versteigerung');
  if (!r.evenBuild) extra.push('frei bauen');
  if (r.freeParkingPot) extra.push('Topf bei Frei Parken');
  if (r.doubleOnGo) extra.push('400 M auf Los');
  if (r.startMoney !== DEFAULT_RULES.startMoney) extra.push(`${geld(r.startMoney)} Startgeld`);
  return extra.length ? extra.join(', ') : 'Offizielle Regeln';
}

export function menueBogen(S, { opt, ich, online, host, restMin, bestaetigen }) {
  const lebt = ich && S.players[ich] && !S.players[ich].out && S.phase !== 'over';
  return {
    titel: 'Menü',
    leib: `<div class="mk-liste">
      <div class="mk-zeile" style="flex-wrap:wrap"><div style="flex-basis:180px"><b>Tempo</b><small>Wie schnell Figuren ziehen und Bots spielen</small></div>${wahl('tempo', [['gemuetlich', 'Gemütlich'], ['normal', 'Normal'], ['schnell', 'Schnell']], opt.tempo, false, 'Tempo')}</div>
      <div class="mk-zeile" style="flex-wrap:wrap"><div style="flex-basis:60px"><b>Kamera</b></div>${wahl('kamera', [['auto', 'Automatisch'], ['folgen', 'Folgen'], ['uebersicht', 'Übersicht'], ['oben', 'Von oben']], opt.kamera, false, 'Kamera')}</div>
      <div class="mk-zeile"><div><b>Zug von selbst beenden</b><small>Wenn du gerade nichts bauen oder auslösen kannst</small></div>${schalter('autoende', opt.autoende, 'Zug von selbst beenden')}</div>
      <div class="mk-zeile"><div><b>Regeln dieser Partie</b><small>${regelnKurz(S.rules)}${restMin !== null ? `. Noch etwa ${mehrzahl(restMin, 'Minute', 'Minuten')}, dann zählt das Vermögen.` : ''}</small></div></div>
    </div>${bestaetigen ? `<div class="mk-warn"><p>${bestaetigen === 'aufgeben' ? 'Wirklich aufgeben? Dein Besitz geht an die Bank.' : online ? 'Partie für alle abbrechen und zurück zur Vorbereitung?' : 'Zurück zur Vorbereitung? Der Spielstand bleibt gespeichert.'}</p><div class="mk-reihe" style="margin-top:8px">${knopf(`${bestaetigen}ja`, 'Ja')}${knopf('menuenein', 'Nein')}</div></div>` : ''}`,
    fuss: `<div class="mk-reihe">${lebt ? knopf('aufgeben', 'Aufgeben') : ''}${!online || host ? knopf('neu', online ? 'Neue Partie' : 'Zur Vorbereitung') : ''}</div>`,
  };
}

export function bankrottBogen(S, ich) {
  const an = S.debt.to === 'bank' || S.debt.to === 'pot' ? 'die Bank' : S.players[S.debt.to].name;
  return { titel: 'Bankrott anmelden?', leib: `<p style="font-size:17px">Du kannst ${geld(S.debt.amount)} nicht mehr aufbringen. Dein gesamter Besitz geht an ${esc(an)}, und du scheidest aus. Zuschauen kannst du weiter.</p>`, fuss: `<div class="mk-reihe">${knopf('zug', 'Ja, ich bin bankrott', { klasse: 'is-haupt', daten: 'data-typ="bankrupt"' })}${knopf('zu', 'Noch nicht')}</div>` };
}

/* ---------- Ende ---------- */

const MUSTER = ['', '7 4', '2 4', '11 4 2 4', '14 5', '5 3 2 3 2 3'];
const linie = (color, n) => `<svg viewBox="0 0 24 8" aria-hidden="true"><path d="M1 4h22" stroke="${esc(color)}" stroke-width="2.500" stroke-dasharray="${MUSTER[n % 6]}" fill="none"/></svg>`;

/** Vermögensverlauf. verlauf = [{ z: Zug, w: { pid: Wert } }] */
export function kurve(S, verlauf, breite = 460) {
  if (verlauf.length < 2) return '';
  const B = breite; const H = 210; const L = 46; const R = 10; const O = 10; const U = 24;
  const max = Math.max(...verlauf.flatMap((v) => Object.values(v.w)), 100);
  const schritt = [250, 500, 1000, 2000, 2500, 5000, 10000, 20000].find((s) => max / s <= 4.2) || 50000;
  const oben = Math.ceil(max / schritt) * schritt;
  const z0 = verlauf[0].z; const z1 = Math.max(z0 + 1, verlauf[verlauf.length - 1].z);
  const x = (z) => L + ((z - z0) / (z1 - z0)) * (B - L - R);
  const y = (w) => O + (1 - w / oben) * (H - O - U);
  let gitter = '';
  for (let w = 0; w <= oben; w += schritt) gitter += `<path d="M${L} ${y(w).toFixed(1)}H${B - R}" stroke="#ddd0ac"/><text x="${L - 7}" y="${(y(w) + 4).toFixed(1)}" text-anchor="end">${zahl(w)}</text>`;
  const linien = S.order.map((pid, n) => `<path d="${verlauf.map((v, i) => `${i ? 'L' : 'M'}${x(v.z).toFixed(1)} ${y(v.w[pid] ?? 0).toFixed(1)}`).join('')}" fill="none" stroke="${esc(S.players[pid].color)}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="${n ? 'butt' : 'round'}" stroke-dasharray="${MUSTER[n % 6]}"/>`).join('');
  return `<div class="mk-kurve" data-kurve data-l="${L}" data-r="${R}" data-b="${B}"><ul class="mk-legende">${S.order.map((pid, n) => `<li>${linie(S.players[pid].color, n)}${esc(S.players[pid].name)}</li>`).join('')}</ul><svg viewBox="0 0 ${B} ${H}" role="img" aria-label="Verlauf des Vermögens über ${z1} Züge">${gitter}${linien}<path data-faden d="" stroke="#675741"/><text x="${L}" y="${H - 5}">Zug ${z0}</text><text x="${B - R}" y="${H - 5}" text-anchor="end">Zug ${z1}</text></svg><div class="mk-tipp" hidden></div></div>`;
}
export function kurveTipp(S, v) {
  return `<b>Zug ${v.z}</b><ul>${[...S.order].sort((a, b) => (v.w[b] ?? 0) - (v.w[a] ?? 0)).map((pid) => `<li>${linie(S.players[pid].color, S.order.indexOf(pid))}<span>${esc(S.players[pid].name)}</span><b class="mk-zahl">${geld(v.w[pid] ?? 0)}</b></li>`).join('')}</ul>`;
}

const GRUND = { bankrott: 'Alle anderen sind bankrott.', kurz: 'Kurzspiel: Nach dem zweiten Bankrott zählt das Vermögen.', zeit: 'Die Zeit ist um, es zählt das Vermögen.', stillstand: 'Keiner kam mehr voran, es zählt das Vermögen.' };
export function endeBogen(S, { ich, verlauf, grund, darfNeu, breite }) {
  const reihe = [...S.order].sort((a, b) => (S.players[a].rank || 9) - (S.players[b].rank || 9));
  const zeilen = reihe.map((pid) => {
    const p = S.players[pid];
    const wert = S.final?.[pid] ?? netWorth(S, pid);
    return `<tr class="${p.rank === 1 ? 'is-erster' : ''}"><td class="mk-zahl">${p.rank}.</td><td><div>${figur(p, 'is-mini')}<span>${pid === ich ? 'Du' : esc(p.name)}</span></div></td><td class="mk-zahl">${p.out ? 'bankrott' : geld(p.money)}</td><td class="mk-zahl"><b>${geld(wert)}</b></td></tr>`;
  }).join('');
  return {
    titel: S.winner === ich ? 'Du bist Mietkönig!' : `${S.players[S.winner].name} ist Mietkönig`,
    leib: `<p style="font-size:16px">${GRUND[grund] || ''} Gespielt wurden ${mehrzahl(S.turn, 'Zug', 'Züge')}.</p><table class="mk-rang"><thead><tr><th><span class="mk-sr">Platz</span></th><th>Name</th><th>Bargeld</th><th>Vermögen</th></tr></thead><tbody>${zeilen}</tbody></table>${verlauf.length > 1 ? `<section><h3 style="font-size:17px;margin-bottom:8px">So lief das Vermögen</h3>${kurve(S, verlauf, breite)}</section>` : ''}`,
    fuss: darfNeu ? `<div class="mk-reihe">${knopf('nochmal', 'Gleiche Runde noch einmal', { klasse: 'is-haupt', daten: 'data-haupt' })}${knopf('neuja', 'Zur Vorbereitung')}</div>` : '<p class="mk-hinweis">Der Host startet die nächste Partie.</p>',
  };
}

/* ---------- Vorbereitung ---------- */

const STUFEN = [['leicht', 'Bot, leicht'], ['mittel', 'Bot, mittel'], ['schwer', 'Bot, schwer']];

export function vorbereitung({ plaetze, regeln, zugzeit }, { online, host, ich, offen, bilder, regelnAuf, gespeichert, fehlt, code }) {
  const darf = !online || host;
  const bild = (token) => (bilder?.[token] ? `<img src="${bilder[token]}" alt="" width="40" height="40" style="display:block">` : figurSvg(token));
  const platz = (p, n) => {
    const meins = online ? p.id === ich || (host && p.art === 'bot') : true;
    const auf = offen === p.id && meins;
    const kopf = meins ? `<button type="button" class="mk-figur" style="--f:${esc(p.color)};color:${schriftAuf(p.color)}" data-tu="platzauf" data-id="${esc(p.id)}" data-k="pauf${esc(p.id)}" aria-expanded="${auf}" aria-label="Figur und Farbe von ${esc(p.name)} ändern, jetzt ${tokenName(p.token)}">${figurSvg(p.token)}</button>` : figur(p);
    const name = !online && p.art === 'mensch' ? `<input class="mk-feld" maxlength="14" data-feld="name" data-id="${esc(p.id)}" data-k="pn${esc(p.id)}" aria-label="Name auf Platz ${n + 1}" value="${esc(p.name)}">`
      : `<span class="mk-platz-name">${esc(p.name)}${online && p.id === ich ? '<small>Du</small>' : p.weg ? '<small>nicht verbunden</small>' : `<small>${tokenName(p.token)}</small>`}</span>`;
    const art = darf && (p.art === 'bot' || !online)
      ? `<select class="mk-feld" data-feld="art" data-id="${esc(p.id)}" data-k="pa${esc(p.id)}" aria-label="Wer spielt auf Platz ${n + 1}">${online ? '' : `<option value="mensch" ${p.art === 'mensch' ? 'selected' : ''}>Mensch</option>`}${STUFEN.map(([w, t]) => `<option value="${w}" ${p.art === 'bot' && p.stufe === w ? 'selected' : ''}>${t}</option>`).join('')}</select>`
      : `<span class="mk-hinweis">${p.art === 'bot' ? `Bot, ${p.stufe}` : p.host ? 'Host' : ''}</span>`;
    const weg = darf && (p.art === 'bot' || !online) && plaetze.length > (online ? 0 : 2) ? `<button type="button" class="mk-weg" data-tu="platzweg" data-id="${esc(p.id)}" data-k="pw${esc(p.id)}" aria-label="${esc(p.name)} entfernen">${ZEICHEN.zu}</button>` : '<span></span>';
    const vergebenT = new Set(plaetze.filter((q) => q !== p).map((q) => q.token));
    const vergebenF = new Set(plaetze.filter((q) => q !== p).map((q) => q.color));
    const auswahl = auf ? `<div class="mk-auswahl"><div role="group" aria-label="Figur">${TOKENS.map((t) => `<button type="button" data-tu="figur" data-id="${esc(p.id)}" data-w="${t.id}" data-k="fi${t.id}" aria-pressed="${p.token === t.id}" aria-label="${t.name}${vergebenT.has(t.id) ? ', vergeben' : ''}" title="${t.name}" ${vergebenT.has(t.id) ? 'disabled' : ''}>${bild(t.id)}</button>`).join('')}</div><div role="group" aria-label="Farbe">${COLORS.map((c, x) => `<button type="button" class="is-farbe" style="--f:${c}" data-tu="farbe" data-id="${esc(p.id)}" data-w="${c}" data-k="fa${x}" aria-pressed="${p.color === c}" aria-label="Farbe ${x + 1}${vergebenF.has(c) ? ', vergeben' : ''}" ${vergebenF.has(c) ? 'disabled' : ''}></button>`).join('')}</div></div>` : '';
    return `<div class="mk-platz">${kopf}${name}${art}${weg}${auswahl}</div>`;
  };
  const voll = plaetze.length >= 6;
  const r = regeln;
  const zeile = (titel, text, el) => `<div class="mk-zeile"><div><b>${titel}</b><small>${text}</small></div>${el}</div>`;
  const breit = (titel, text, el) => `<div class="mk-zeile is-eng"><div><b>${titel}</b><small>${text}</small></div>${el}</div>`;
  const anders = regelnKurz(r) !== 'Offizielle Regeln';
  const regelTeil = `<details class="mk-regeln" ${regelnAuf ? 'open' : ''}><summary data-k="regeln"><span>Regeln<small>${regelnKurz(r)}</small></span></summary><div class="mk-liste" style="padding:6px 4px 0">
      ${breit('Spiellänge', r.speed === 'kurz' ? 'Kurzspiel: Zwei Grundstücke werden vorab verteilt, ein Hotel braucht nur drei Häuser, Schluss ist beim zweiten Bankrott.' : 'Normal: Gespielt wird, bis nur noch eine Person zahlen kann.', wahl('r-speed', [['normal', 'Normal'], ['kurz', 'Kurzspiel']], r.speed, !darf, 'Spiellänge'))}
      ${breit('Zeitlimit', 'Läuft die Zeit ab, gewinnt das größte Vermögen.', wahl('r-zeit', [[0, 'Keins'], [30, '30 min'], [60, '60 min'], [90, '90 min']], r.timeLimitMin, !darf, 'Zeitlimit'))}
      ${online ? breit('Bedenkzeit je Entscheidung', 'Wer zu lange braucht, für den entscheidet kurz ein Bot.', wahl('r-zug', [[0, 'Keine'], [30, '30 s'], [60, '60 s'], [120, '2 min']], zugzeit, !darf, 'Bedenkzeit')) : ''}
      ${zeile('Versteigern', 'Kauft jemand ein freies Feld nicht, wird es versteigert. Offizielle Regel.', schalter('r-auction', r.auction, 'Versteigern', !darf))}
      ${zeile('Gleichmäßig bauen', 'In einer Farbgruppe darf keine Straße mehr als ein Haus voraus sein. Offizielle Regel.', schalter('r-evenBuild', r.evenBuild, 'Gleichmäßig bauen', !darf))}
      ${zeile('Topf bei Frei Parken', 'Hausregel: Steuern und Strafen landen im Topf, wer auf Frei Parken landet, bekommt ihn. Macht Partien länger.', schalter('r-freeParkingPot', r.freeParkingPot, 'Topf bei Frei Parken', !darf))}
      ${zeile('Doppelt auf Los', `Hausregel: Wer genau auf Los landet, bekommt 400 statt 200${NB}M.`, schalter('r-doubleOnGo', r.doubleOnGo, 'Doppelt auf Los', !darf))}
      ${breit('Startgeld', `Offiziell sind 1.500${NB}M.`, wahl('r-startMoney', [[1000, '1.000'], [1500, '1.500'], [2000, '2.000'], [2500, '2.500']], r.startMoney, !darf, 'Startgeld'))}
      ${anders && darf ? knopf('regelnreset', 'Offizielle Regeln wiederherstellen', { klasse: 'is-leise' }) : ''}</div></details>`;
  const bots = plaetze.filter((p) => p.art === 'bot').length;
  const menschen = plaetze.length - bots;
  const start = online ? `Partie mit ${plaetze.length} starten` : menschen === 1 ? `Losspielen gegen ${mehrzahl(bots, 'Bot', 'Bots')}` : 'Losspielen';
  return {
    leib: `${gespeichert ? `<div class="mk-weiter"><div><b>Angefangene Partie</b><small>${esc(gespeichert)}</small></div>${knopf('weiter', 'Weiterspielen')}</div>` : ''}
      ${code ? `<p class="mk-hinweis">Raumcode zum Mitspielen: <b class="mk-zahl" style="font-size:18px;user-select:text;-webkit-user-select:text">${esc(code)}</b></p>` : ''}
      <section><h3>Wer spielt mit?</h3><div>${plaetze.map(platz).join('')}</div>
      ${darf && !voll ? `<div class="mk-reihe" style="margin-top:8px">${online ? '' : knopf('plusmensch', '+ Mensch', { klasse: 'is-klein' })}${knopf('plusbot', '+ Bot', { klasse: 'is-klein' })}</div>` : ''}
      ${!online && menschen > 1 ? '<p class="mk-hinweis" style="margin-top:8px">Ihr spielt an einem Gerät und gebt es weiter. Oben steht immer, wer dran ist.</p>' : ''}</section>
      <section>${regelTeil}</section>`,
    fuss: darf ? `${knopf('start', start, { klasse: 'is-haupt', aus: Boolean(fehlt), daten: 'data-haupt' })}${fehlt ? `<p class="mk-hinweis" style="text-align:center">${esc(fehlt)}</p>` : ''}` : '<p class="mk-hinweis" style="text-align:center">Such dir Figur und Farbe aus. Der Host startet die Partie.</p>',
  };
}

/* ---------- Ersatzbrett ohne WebGL ---------- */

/** Flaches SVG-Brett mit derselben Schnittstelle wie board3d.js, falls das Gerät kein WebGL hat. */
export function createFlatBoard(container, { onSpace, onDiceClick } = {}) {
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;display:grid;place-items:center;transition:all .25s';
  container.appendChild(el);
  let S = null;
  const ort = (i) => {
    const s = i % 10; const seite = Math.floor(i / 10);
    const k = s === 0 ? 0 : 14 + (s - 1) * 8;
    if (seite === 0) return s ? [100 - k - 8, 86, 8, 14] : [86, 86, 14, 14];
    if (seite === 1) return s ? [0, 100 - k - 8, 14, 8] : [0, 86, 14, 14];
    if (seite === 2) return s ? [k, 0, 8, 14] : [0, 0, 14, 14];
    return s ? [86, k, 14, 8] : [86, 0, 14, 14];
  };
  const malen = () => {
    if (!S) return;
    const felder = SPACES.map((f, i) => {
      const [x, y, w, h] = ort(i);
      const prop = S.props[i];
      const farbe = f.group ? GROUPS[f.group].color : null;
      return `<g data-feld="${i}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${prop?.mortgaged ? '#d9c9b4' : '#f7eed8'}" stroke="#2b2119" stroke-width=".25"/>${farbe ? `<rect x="${x + 0.4}" y="${y + 0.4}" width="${w - 0.8}" height="2.200" fill="${farbe}"/>` : ''}<text x="${x + w / 2}" y="${y + h / 2 + 1}" font-size="1.250" text-anchor="middle" fill="#2b2119">${esc(f.short)}</text>${prop ? `<circle cx="${x + w - 1.4}" cy="${y + h - 1.4}" r=".9" fill="${S.players[prop.owner].color}"/>${prop.houses ? `<text x="${x + 0.8}" y="${y + h - 0.8}" font-size="2" font-weight="700" fill="#1d6b45">${prop.houses === 5 ? 'H' : prop.houses}</text>` : ''}` : ''}</g>`;
    }).join('');
    const figuren = S.order.filter((pid) => !S.players[pid].out).map((pid, n) => {
      const [x, y, w, h] = ort(S.players[pid].pos);
      return `<circle cx="${x + w / 2 - 2 + (n % 3) * 2}" cy="${y + h / 2 + 2 + Math.floor(n / 3) * 2}" r="1.300" fill="${S.players[pid].color}" stroke="#fff" stroke-width=".3"/>`;
    }).join('');
    el.innerHTML = `<svg viewBox="0 0 100 100" style="width:100%;height:100%;font-family:Figtree,sans-serif"><rect width="100" height="100" fill="#cfe0cd"/>${felder}<text x="50" y="40" text-anchor="middle" font-size="9" font-weight="800" fill="#17463a">Mietkönig</text><g data-wurf style="cursor:pointer"><rect x="38" y="50" width="24" height="12" rx="2" fill="#8a2036"/><text x="50" y="58" text-anchor="middle" font-size="5" fill="#fff6e4">${S.dice ? S.dice.join(' + ') : 'Würfel'}</text></g>${figuren}</svg>`;
  };
  const klick = (e) => {
    const f = e.target.closest('[data-feld]');
    if (f) onSpace?.(Number(f.dataset.feld));
    else if (e.target.closest('[data-wurf]')) onDiceClick?.();
  };
  el.addEventListener('click', klick);
  return {
    sync(state) { S = state; malen(); },
    play() { malen(); return Promise.resolve(); },
    focus() {}, setCamera() {}, highlight() {}, setPaused() {}, skip() {}, setSpeed() {},
    setInsets({ top = 0, right = 0, bottom = 0, left = 0 }) { Object.assign(el.style, { top: `${top}px`, right: `${right}px`, bottom: `${bottom}px`, left: `${left}px` }); },
    destroy() { el.remove(); },
  };
}
