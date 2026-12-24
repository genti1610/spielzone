// Skyline Tycoon: reine Ansichten. Jede Funktion liefert HTML-Text, Zustand und Abläufe liegen in index.js.
// Klicks laufen über data-tu="aktion" (mit data-…-Werten), data-k hält den Tastaturfokus beim Neuzeichnen.
import { SPACES, GROUPS, DECKS, TOKENS, COLORS, MARKETS, MISSIONS, CURRENCY, SIDE } from './data.js';
import { rentFor, groupOwned, netWorth, propsOf, unmortgageCost, maxRaise, buildCost, tradesTo, tradesFrom, DEFAULT_RULES, JAIL_FINE, SHORT_ROUNDS, BID_STEP } from './engine.js';
import { iconPath } from './boardart.js';

export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NB = '\u00a0';
export const zahl = (n) => Math.round(n).toLocaleString('de-DE');
export const geld = (n) => `${n < 0 ? '−' : ''}${zahl(Math.abs(n))}${NB}${CURRENCY}`;
const plusGeld = (n) => `${n < 0 ? '−' : '+'}${geld(Math.abs(n))}`;
const mehrzahl = (n, eins, viele) => `${n}${NB}${n === 1 ? eins : viele}`;
const mitNB = (text) => esc(text).replace(/(\d) Cr\b/g, `$1${NB}Cr`);
const strasse = (i) => SPACES[i].type === 'street';
const wo = (i) => SPACES[i].name;

/** Lesbare Schrift auf einer Grundfarbe. */
export function schriftAuf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.056 ? '#ffffff' : '#2a1d12';
}
const gruppeStil = (group) => `--g:${GROUPS[group].color};--gt:${schriftAuf(GROUPS[group].color)}`;

/* ---------- Zeichen ---------- */

const svg = (body, box = 32) => `<svg viewBox="0 0 ${box} ${box}" fill="currentColor" aria-hidden="true">${body}</svg>`;
const strich = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const FIGUREN = {
  kran: '<path d="M10 29h10v-2h-3V10h11V7H17V3h-4v4H3v3h2v6h3v-6h5v17h-3z"/>',
  heli: '<path d="M3 6h22v2.5h-9.5V11H18c4 0 7 2 8 5h3v-3h2v8h-2v-2h-5c-1 3-4 4.5-8 4.5h-3v2.5h7V28.5H5V26h5v-2.7c-4-.8-6-3.3-6-6.3 0-4 4-6 9-6V8.5H3zM7 16.5h6V13c-3.5 0-5.5 1.2-6 3.5z" fill-rule="evenodd"/>',
  jet: '<path d="M16 2c1.5 0 2.5 2.5 2.5 5.5V12L30 19.5V23l-11.5-3.5V25l3.5 2.5V30l-6-1.5L10 30v-2.5l3.5-2.5v-5.5L2 23v-3.5L13.5 12V7.5C13.5 4.5 14.5 2 16 2z"/>',
  diamant: '<path d="M9 5h14l7 8-14 16L2 13zM6.5 13H11l3-5.5h-3.8zm8 0h3L16 9.5zm6.5 0h4.5l-3.7-5.5H18zm-10 2.5H7l6.5 7.5zm3 0l2 8 2-8zm7 0l-2.5 7.5 6.5-7.5z" fill-rule="evenodd"/>',
  schluessel: '<path d="M16 2a6.5 6.5 0 0 1 2 12.7V18h5v3.5h-2V24h2v3.5h-5V30h-4V14.7A6.5 6.5 0 0 1 16 2zm0 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/>',
  koffer: '<path d="M11 9V6.5A2.5 2.5 0 0 1 13.5 4h5A2.5 2.5 0 0 1 21 6.5V9h7a2 2 0 0 1 2 2v6H18v-1.5h-4V17H2v-6a2 2 0 0 1 2-2zm2.5 0h5V6.5h-5zM2 19.5h12V21h4v-1.5h12V26a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill-rule="evenodd"/>',
  globus: '<path d="M15 4a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zm0 2.5c-1.5 1.5-2.3 4-2.3 7s.8 5.5 2.3 7c1.5-1.5 2.3-4 2.3-7s-.8-5.5-2.3-7z" fill-rule="evenodd"/>' + strich('M24.5 5a13 13 0 0 1-9.5 22v2.5M9 30h12', 2.5),
  turm: '<path d="M15 1h2v5l3 3v4h2v6h2.5v8H27v3H5v-3h2.5v-8H10v-6h2V9l3-3zM12.5 21v6h2v-6zm5 0v6h2v-6zm-3-7v4h3v-4z" fill-rule="evenodd"/>',
  kaktus: '<path d="M12.6 6.4a3.4 3.4 0 0 1 6.8 0V14.6h1.8a1.6 1.6 0 0 0 1.6-1.6v-2.6a2 2 0 0 1 4 0V13a5.6 5.6 0 0 1-5.6 5.6h-1.8v2.6h-6.8v-5H11a5.6 5.6 0 0 1-5.600-5.6V8.800a2 2 0 0 1 4 0v1.800A1.6 1.6 0 0 0 11 12.200h1.6z"/><path d="M8.500 22.800h15L21.800 30H10.200z"/>',
  gitarre: '<path d="M24.500 2.500l5 5-2.800 1.400-7.300 7.300c1.400 2.400.7 4.300-1.300 5.300s-2.200 2-2.700 4C14.700 28.600 11.200 30 7.900 28.100S2.200 21.300 4 18.300c1-1.600 3-2.100 4.900-2.500s2.600-1.100 3.500-2.600 3.500-2.300 5.400-.8l7.300-7.300zM12.300 17.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z" fill-rule="evenodd"/>',
  sofa: '<path d="M8 7h16a3 3 0 0 1 3 3v3.500a4.500 4.500 0 0 0-3.500 4.300V18h-15v-.2A4.500 4.500 0 0 0 5 13.500V10a3 3 0 0 1 3-3z"/><path d="M4.200 15.200a2.600 2.600 0 0 1 2.600 2.600V20h18.400v-2.200a2.600 2.600 0 0 1 5.200 0v5.700a2 2 0 0 1-2 2H27V28h-3v-2.500H8V28H5v-2.500H3.600a2 2 0 0 1-2-2v-5.700a2.600 2.600 0 0 1 2.600-2.600z"/>',
  rakete: '<path d="M16 1.500c3.500 3 5 7 5 11V22H11v-9.500c0-4 1.500-8 5-11zm0 8a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z" fill-rule="evenodd"/><path d="M6 14.500c2 1 3 3 3 5V25H4v-5.500c0-2 .5-3.800 2-5zM26 14.500c-2 1-3 3-3 5V25h5v-5.500c0-2-.5-3.800-2-5zM13 23.500h6l-3 7zM5 26.500h3l-1.500 3.500zM24 26.500h3l-1.500 3.500z"/>',
};
const feldIcon = (i) => `<svg viewBox="-21 -21 42 42" aria-hidden="true"><path d="${iconPath(SPACES[i])}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const ZEICHEN = {
  menue: svg(strich('M5 9h22M5 16h22M5 23h22', 2.8)),
  zu: svg(strich('M8 8l16 16M24 8L8 24', 2.8)),
  protokoll: svg(strich('M7 5h18v22H7zM11.5 11h9M11.5 16h9M11.5 21h5')),
  zurueck: svg(strich('M19 7l-9 9 9 9', 2.8)),
  vor: svg('<path d="M4 6l11 10L4 26zM16 6l11 10-11 10z"/>'),
  ganz: svg(strich('M4 11V4h7M21 4h7v7M28 21v7h-7M11 28H4v-7M11 11h10v10H11z')),
  figur: svg(strich('M16 28s9-8.5 9-15.5a9 9 0 0 0-18 0C7 19.5 16 28 16 28zM16 9.5a3 3 0 1 0 .01 0')),
  drehen: svg(strich('M26 16a10 10 0 1 1-3.5-7.6M23 3v6h-6')),
  felder: svg(strich('M4 4h10v10H4zM18 4h10v10H18zM4 18h10v10H4zM18 18h10v10H18z')),
  bauen: svg(strich('M4 28h24M7 28V12h8v16M15 28V5h10v23M19 10h2M19 15h2M19 20h2')),
  handel: svg(strich('M5 11h20l-5-5M27 21H7l5 5')),
  statistik: svg(strich('M4 27h24M8 22v-6M14 22V9M20 22v-9M26 22V5')),
};
const SYMBOLE = ['<circle cx="8" cy="8" r="6"/>', '<path d="M2.5 2.5h11v11h-11z"/>', '<path d="M8 1.2l7 12.3H1z"/>', '<path d="M8 .5L14 8l-6 7.5L2 8z"/>',
  '<path d="M8 .4l2.1 5 5.4.4-4.1 3.5 1.3 5.3L8 11.7l-4.7 2.9 1.3-5.3L.5 5.8l5.4-.4z"/>', '<path d="M5.7 1h4.6v4.7H15v4.6h-4.7V15H5.7v-4.7H1V5.7h4.7z"/>'];
export const symbol = (color) => `<svg viewBox="0 0 16 16" width="11" height="11" style="flex:none" fill="${esc(color)}" aria-hidden="true">${SYMBOLE[Math.max(0, COLORS.indexOf(color)) % 6]}</svg>`;
export const figurSvg = (token) => svg(FIGUREN[token] || FIGUREN.turm);
export const figur = (p, mini = '') => `<span class="mk-figur ${mini}" style="--f:${esc(p.color)};color:${schriftAuf(p.color)}">${figurSvg(p.token)}</span>`;
const tokenName = (id) => TOKENS.find((t) => t.id === id)?.name || '';

const knopf = (tu, text, { klasse = '', daten = '', k = '', aus = false, small = '' } = {}) =>
  `<button type="button" class="mk-btn ${klasse}" data-tu="${tu}" ${daten} data-k="${k || tu + daten.replace(/\W/g, '')}" ${aus ? 'aria-disabled="true"' : ''}>${small ? `<span>${text}<small>${small}</small></span>` : text}</button>`;
/** Umschaltgruppe: genau ein Wert ist gewählt. */
const wahl = (tu, werte, jetzt, { aus = false, label = '', breit = false } = {}) => `<div class="mk-wahl ${breit ? 'is-breit' : ''}" role="group" aria-label="${label}">${werte.map(([w, t]) => `<button type="button" data-tu="${tu}" data-w="${w}" data-k="${tu}${w}" aria-pressed="${String(w) === String(jetzt)}" ${aus ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
const schalter = (tu, an, label, aus = false) => `<button type="button" class="mk-schalter" role="switch" data-tu="${tu}" data-k="${tu}" aria-checked="${an}" aria-label="${label}" ${aus ? 'disabled' : ''}></button>`;

/* ---------- Sätze zum Geschehen ---------- */

export const stufeText = (n) => (n === 5 ? 'Wolkenkratzer' : n ? `Stufe ${n}` : 'unbebaut');
const marktText = (id, group) => `${MARKETS[id].name}${group ? ` (${GROUPS[group].name})` : ''}`;

/** Ein Satz je Ereignis. ich = Person vor dem Bildschirm (Du-Form) oder null. */
export function erzaehle(e, S, ich) {
  const name = (pid) => (pid === 'bank' ? 'die Bank' : pid === 'pot' ? 'der Jackpot' : S.players[pid]?.name || '');
  const v = (pid, du, er) => (pid === ich ? `Du ${du}` : `${name(pid)} ${er}`);
  const wem = (pid) => (pid === ich ? 'dir' : pid === 'bank' ? 'der Bank' : name(pid));
  switch (e.t) {
    case 'dice': {
      const s = `${v(e.pid, 'würfelst', 'würfelt')} ${e.dice[0]} und ${e.dice[1]}`;
      return e.doubles ? `${s}: Pasch!` : `${s}, zusammen ${e.dice[0] + e.dice[1]}.`;
    }
    case 'move': {
      const besitzer = S.props[e.to]?.owner;
      const eigen = besitzer === e.pid ? (e.pid === ich ? ', das gehört dir' : ', eigener Besitz') : S.props[e.to]?.mortgaged ? ', beliehen, also keine Miete' : '';
      return `${v(e.pid, 'landest', 'landet')} auf ${wo(e.to)}${SPACES[e.to].type === 'jail' ? ', nur zu Besuch' : eigen}.`;
    }
    case 'money':
      if (e.reason === 'los') return `${v(e.pid, 'bekommst', 'bekommt')} ${geld(e.delta)} Kapital am Stadttor.`;
      if (e.reason === 'pot') return `${v(e.pid, 'gewinnst', 'gewinnt')} den Jackpot: ${geld(e.delta)}.`;
      if (e.reason === 'jail') return `${v(e.pid, 'zahlst', 'zahlt')} ${geld(-e.delta)} und ${e.pid === ich ? 'verlässt' : 'verlässt'} die Amtsstube.`;
      if (e.reason === 'interest') return `${v(e.pid, 'zahlst', 'zahlt')} ${geld(-e.delta)} Gebühr für übernommene Hypotheken.`;
      if (e.reason === 'card') return e.delta > 0 ? `${v(e.pid, 'bekommst', 'bekommt')} ${geld(e.delta)}.` : `${v(e.pid, 'zahlst', 'zahlt')} ${geld(-e.delta)}.`;
      return null;
    case 'rent': return e.amount ? `${v(e.from, 'zahlst', 'zahlt')} ${wem(e.to)} ${geld(e.amount)} Miete für ${wo(e.space)}.` : null;
    case 'tax': return e.amount ? `${v(e.pid, 'zahlst', 'zahlt')} ${geld(e.amount)} ${wo(e.space)}.` : `${v(e.pid, 'zahlst', 'zahlt')} hier nichts.`;
    case 'card': return `${v(e.pid, 'ziehst', 'zieht')} eine Karte: ${DECKS[e.deck].name}.`;
    case 'buy': return `${v(e.pid, 'kaufst', 'kauft')} ${wo(e.space)} für ${geld(e.price)}.`;
    case 'build': return strasse(e.space) ? `${v(e.pid, 'baust', 'baut')} ${wo(e.space)} aus: ${stufeText(e.houses)}.` : `${v(e.pid, 'erweiterst', 'erweitert')} ${wo(e.space)}. Die Miete verdoppelt sich.`;
    case 'sell': return `${v(e.pid, 'baust', 'baut')} ${wo(e.space)} zurück, jetzt ${stufeText(e.houses)}.`;
    case 'mortgage': return e.on ? `${v(e.pid, 'beleihst', 'beleiht')} ${wo(e.space)}.` : `${v(e.pid, 'löst', 'löst')} die Hypothek auf ${wo(e.space)} ab.`;
    case 'jail': return e.in ? `${v(e.pid, 'sitzt', 'sitzt')} jetzt in der Amtsstube fest.` : `${v(e.pid, 'bist', 'ist')} wieder frei.`;
    case 'auctionStart': return e.kind === 'space' ? `${wo(e.space)} wird versteigert.` : `Um ${e.kind === 'hotel' ? 'den letzten Wolkenkratzer' : 'die letzte Ausbaustufe'} der Bank wird geboten.`;
    case 'bid': return `${v(e.pid, 'bietest', 'bietet')} ${geld(e.amount)}.`;
    case 'pass': return e.auto ? `${v(e.pid, 'kannst', 'kann')} nicht mehr mitbieten.` : `${v(e.pid, 'steigst', 'steigt')} aus.`;
    case 'auctionEnd': return e.winner ? `Zuschlag: ${v(e.winner, 'bekommst', 'bekommt')} ${e.kind === 'space' ? wo(e.space) : e.kind === 'hotel' ? 'den Wolkenkratzer' : 'die Ausbaustufe'} für ${geld(e.amount)}.` : `Niemand bietet auf ${wo(e.space)}, es bleibt bei der Bank.`;
    case 'trade': {
      if (e.status === 'offered') return e.counter ? null : `${v(e.from, 'bietest', 'bietet')} ${wem(e.to)} einen Handel an.`;
      if (e.status === 'accepted') return `Handel abgeschlossen: ${e.from === ich ? 'du' : name(e.from)} und ${e.to === ich ? 'du' : name(e.to)}.`;
      if (e.status === 'rejected') return `${v(e.to, 'lehnst', 'lehnt')} den Handel ab.`;
      if (e.status === 'counter') return `${v(e.to, 'machst', 'macht')} ein Gegenangebot.`;
      if (e.status === 'cancelled') return `${v(e.from, 'ziehst', 'zieht')} das Angebot zurück.`;
      if (e.status === 'expired' && [e.from, e.to].includes(ich)) return 'Ein Handelsangebot ist abgelaufen.';
      return null;
    }
    case 'market': return `Neue Marktlage: ${marktText(e.id, e.group)}. ${MARKETS[e.id].text}.`;
    case 'mission': return `${v(e.pid, 'erfüllst', 'erfüllt')} einen Auftrag: ${MISSIONS[e.id].name}. Prämie ${geld(e.reward)}.`;
    case 'bankrupt': return e.resigned ? `${v(e.pid, 'gibst', 'gibt')} auf.` : `${v(e.pid, 'bist', 'ist')} insolvent. ${e.to === 'bank' ? 'Der Besitz geht an die Bank.' : `Alles geht an ${e.to === ich ? 'dich' : name(e.to)}.`}`;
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
  switch (S.phase) {
    case 'roll':
      if (p.jail) return du ? `Du sitzt in der Amtsstube, Versuch ${p.jail} von 3.` : `${p.name} sitzt in der Amtsstube.`;
      if (S.canRollAgain) return du ? 'Pasch! Du würfelst noch einmal.' : `${p.name} hatte einen Pasch und würfelt noch einmal.`;
      return du ? 'Du bist dran.' : `${p.name} ist dran.`;
    case 'buy':
      if (!du) return `${feld.name} ist frei. ${p.name} überlegt.`;
      return p.money >= feld.price ? `${feld.name} ist frei. Kaufen?` : `${feld.name} ist frei, dir fehlen ${geld(feld.price - p.money)}.`;
    case 'auction': {
      const was = S.auction.kind === 'space' ? wo(S.auction.space) : S.auction.kind === 'hotel' ? 'der letzte Wolkenkratzer' : 'die letzte Ausbaustufe';
      return du ? `Dein Gebot: ${was}` : `${p.name} überlegt ein Gebot: ${was}`;
    }
    case 'card': return du ? `${DECKS[S.card.deck].name}: Lies deine Karte.` : `${p.name} liest eine Karte.`;
    case 'debt': {
      const an = S.debt.to === 'bank' ? 'der Bank' : S.debt.to === 'pot' ? 'dem Jackpot' : S.debt.to === ich ? 'dir' : S.players[S.debt.to].name;
      return `${du ? 'Du schuldest' : `${p.name} schuldet`} ${an} ${geld(S.debt.amount)}.`;
    }
    case 'end': return du ? 'Noch bauen oder handeln? Sonst Zug beenden.' : `${p.name} beendet gleich den Zug.`;
    default: return '';
  }
}

/* ---------- Spielerleiste, Markt und Aufträge ---------- */

const balken = (S, pid) => Object.keys(GROUPS).map((g) => {
  const felder = GROUPS[g].spaces;
  if (!felder.some((i) => S.props[i]?.owner === pid)) return '';
  const voll = felder.every((i) => S.props[i]?.owner === pid);
  return `<span class="${voll ? 'is-voll' : ''}" style="--g:${GROUPS[g].color}">${felder.map((i) => `<i class="${S.props[i]?.owner !== pid ? 'is-leer' : S.props[i].mortgaged ? 'is-hypo' : ''}"></i>`).join('')}</span>`;
}).join('');

export function spielerleiste(S, { ich, wer, weg = {} }) {
  return S.order.map((pid) => {
    const p = S.players[pid];
    const marke = p.out ? 'raus' : weg[pid] ? 'getrennt' : p.jail ? 'Amtsstube' : p.bot ? 'Bot' : '';
    const besitz = propsOf(S, pid).length;
    return `<button type="button" class="mk-chip ${wer === pid ? 'is-dran' : ''} ${p.out ? 'is-raus' : ''} ${marke === 'Bot' ? 'is-bot' : ''}" style="--f:${esc(p.color)}" data-tu="spieler" data-pid="${esc(pid)}" data-k="chip${esc(pid)}" aria-label="${esc(p.name)}${p.bot ? ', Bot' : ''}, ${p.out ? 'ausgeschieden' : `${geld(p.money)}, ${mehrzahl(besitz, 'Grundstück', 'Grundstücke')}`}${wer === pid ? ', ist dran' : ''}. Besitz ansehen">
      ${figur(p)}<span class="mk-chip-name"><span>${pid === ich ? 'Du' : esc(p.name)}</span>${symbol(p.color)}${marke ? `<em class="${p.jail || weg[pid] ? 'is-rot' : ''}">${marke}</em>` : ''}</span><span class="mk-zahl mk-chip-geld" data-geld="${esc(pid)}"></span>
      <span class="mk-besitz">${balken(S, pid)}</span></button>`;
  }).join('');
}

export function marktleiste(S) {
  const teile = [];
  if (S.market) teile.push(`<button type="button" data-tu="markt" data-k="markt" style="--g:${S.market.group ? GROUPS[S.market.group].color : 'var(--gold)'}"><i></i><span><b>${esc(marktText(S.market.id, S.market.group))}</b><small>${MARKETS[S.market.id].text}</small></span></button>`);
  if (S.missions) teile.push(`<button type="button" data-tu="markt" data-k="auftraege" style="--g:var(--gold)"><i></i><span><b>Aufträge</b><small>${S.missions.open.length ? `${S.missions.open.length} offen, bis ${geld(Math.max(...S.missions.open.map((id) => MISSIONS[id].reward)))}` : 'alle erfüllt'}</small></span></button>`);
  return teile.join('');
}

export function marktBogen(S, ich) {
  const m = S.market;
  const markt = m ? `<section class="mk-block"><h3>Marktlage</h3><p><b>${esc(marktText(m.id, m.group))}:</b> ${MARKETS[m.id].text}. ${S.round > m.until ? '' : `Gilt bis Ende von Runde ${m.until}.`}</p><p class="mk-hinweis">Danach: ${esc(marktText(m.next.id, m.next.group))}, ${MARKETS[m.next.id].text}.</p></section>` : '';
  const a = S.missions;
  const auftraege = a ? `<section class="mk-block"><h3>Aufträge</h3><p class="mk-hinweis">Offen für alle. Wer zuerst fertig ist, bekommt die Prämie.</p><ul class="mk-auftraege">${a.open.map((id) => `<li><span>${MISSIONS[id].name}</span><b class="mk-zahl">${geld(MISSIONS[id].reward)}</b></li>`).join('')}${Object.keys(a.done).map((id) => `<li class="is-fertig">${figur(S.players[a.done[id]], 'is-mini')}<span>${MISSIONS[id].name}<small>${a.done[id] === ich ? 'von dir erfüllt' : `erfüllt von ${esc(S.players[a.done[id]].name)}`}</small></span></li>`).join('')}</ul></section>` : '';
  return { titel: 'Markt und Aufträge', leib: markt + auftraege };
}

/* ---------- Felder ---------- */

const stufen = (n, max = 5) => `<span class="mk-stufen" role="img" aria-label="${stufeText(n)}">${Array.from({ length: max }, (_, k) => `<i class="${k < n ? 'is-an' : ''}"></i>`).join('')}</span>`;

export function urkunde(i, S) {
  const f = SPACES[i];
  const prop = S.props[i];
  const kurz = S.rules.speed === 'kurz';
  const offen = prop && !prop.mortgaged;
  const voll = prop && groupOwned(S, prop.owner, f.group);
  const hat = prop ? GROUPS[f.group].spaces.filter((n) => S.props[n]?.owner === prop.owner).length : 0;
  const zeile = (text, wert, jetzt) => `<tr class="${jetzt ? 'is-jetzt' : ''}"><td>${text}${jetzt ? '<span class="mk-sr"> (gilt jetzt)</span>' : ''}</td><td class="mk-zahl">${wert}</td></tr>`;
  let mieten = '';
  let bau = '';
  if (strasse(i)) {
    mieten = zeile('Grundmiete', geld(f.rent[0]), offen && !voll) + zeile('ganzes Viertel', geld(f.rent[0] * 2), offen && voll && !prop.houses);
    for (let n = 1; n <= 5; n += 1) if (!(kurz && n === 4)) mieten += zeile(stufeText(n), geld(f.rent[n]), offen && prop.houses === n);
    bau = zeile('Jede Stufe kostet', geld(buildCost(S, i)));
  } else if (f.type === 'station') {
    mieten = f.rent.map((r, n) => zeile(`mit ${mehrzahl(n + 1, 'Bahnhof', 'Bahnhöfen')}`, geld(r), offen && hat === n + 1)).join('');
  } else mieten = f.rent.map((r, n) => zeile(n ? 'mit beiden Stadtwerken' : 'mit einem Stadtwerk', `${r} × Augen`, offen && hat === n + 1)).join('');
  if (!strasse(i) && S.rules.projects) bau = zeile('Erweiterung, verdoppelt die Miete', prop?.houses ? 'gebaut' : geld(buildCost(S, i)), Boolean(prop?.houses));
  return `<article class="mk-urkunde" style="${gruppeStil(f.group)}"><header>${strasse(i) ? '' : feldIcon(i)}<div><small>${GROUPS[f.group].name}</small><h3>${esc(f.name)}</h3></div><span class="mk-zahl">${geld(f.price)}</span></header>
    <table><tbody>${mieten}</tbody><tbody>${bau}${zeile('Hypothek bringt', geld(f.mortgage))}</tbody></table></article>`;
}

const FELDTEXT = {
  go: (S) => `Wer hier vorbeikommt, bekommt ${geld(SPACES[0].amount)} Kapital.${S.rules.doubleOnGo ? ` Wer genau hier landet, bekommt ${geld(SPACES[0].amount * 2)}.` : ''}`,
  jail: () => `Wer hier landet, ist nur zu Besuch. Wer vorgeladen wird, sitzt fest: Raus kommst du mit einem Pasch, ${geld(JAIL_FINE)} oder einer Freikarte. Nach dem dritten Versuch musst du zahlen.`,
  parking: (S) => (S.rules.freeParkingPot ? `Im Jackpot liegen ${geld(S.pot)}. Wer hier landet, bekommt alles.` : 'Eine Pause über den Dächern der Stadt. Hier passiert nichts.'),
  gotojail: () => 'Du gehst direkt in die Amtsstube. Kapital vom Stadttor gibt es auf dem Weg nicht.',
  chance: () => 'Zieh eine Meldung aus dem Stadtanzeiger. Sie gilt sofort.',
  chest: () => 'Zieh eine Karte: Was erzählt man sich im Flur? Sie gilt sofort.',
};

export function feldBogen(i, S, { ich, darfHandeln }) {
  const f = SPACES[i];
  const prop = S.props[i];
  const da = S.order.filter((pid) => S.players[pid].pos === i && !S.players[pid].out);
  const leute = da.length ? `<p class="mk-da">${da.map((pid) => figur(S.players[pid], 'is-mini')).join('')}<span>${da.map((pid) => (pid === ich ? 'Du' : esc(S.players[pid].name))).join(', ')} ${da.length === 1 && da[0] !== ich ? 'steht' : da.length === 1 ? 'stehst' : 'stehen'} hier</span></p>` : '';
  const verdient = S.stats.earned[i];
  const zahlen = `<p class="mk-hinweis">${mehrzahl(S.stats.visits[i], 'Besuch', 'Besuche')} in dieser Partie${verdient ? `, ${geld(verdient)} Miete eingebracht` : ''}.</p>`;
  const zeigen = knopf('zeigen', 'Auf dem Feld zeigen', { daten: `data-i="${i}"` });
  if (!f.price) {
    const text = f.type === 'tax' ? (f.each ? `Hier zahlst du ${geld(f.each)} für jedes deiner Grundstücke.` : `Hier zahlst du ${geld(f.amount)}.`) + (S.rules.freeParkingPot ? ' Das Geld geht in den Jackpot.' : '') : FELDTEXT[f.type](S);
    return { titel: f.name, leib: `<p class="mk-gross">${text}</p>${leute}${zahlen}`, fuss: zeigen };
  }
  const besitzer = prop && S.players[prop.owner];
  const status = prop
    ? `<div class="mk-besitzer">${figur(besitzer)}<div><b>${prop.owner === ich ? 'Gehört dir' : `Gehört ${esc(besitzer.name)}`}</b><small>${prop.mortgaged ? `Beliehen, keine Miete. Ablösen kostet ${geld(unmortgageCost(S, i))}.` : f.type === 'utility' ? `Miete jetzt: ${f.rent[GROUPS.werk.spaces.filter((n) => S.props[n]?.owner === prop.owner).length - 1] * (prop.houses ? 2 : 1)} × Augen` : `Miete jetzt: ${geld(rentFor(S, i, 7))}`}</small></div>${strasse(i) ? stufen(prop.houses) : ''}</div>`
    : `<div class="mk-besitzer is-frei"><div><b>Noch frei</b><small>Wer hier landet, kann es für ${geld(f.price)} kaufen.</small></div></div>`;
  const haupt = prop && prop.owner === ich ? knopf('bauen', 'Bauen und beleihen', { klasse: 'is-haupt' })
    : prop && ich && darfHandeln ? knopf('handelneu', `${esc(besitzer.name)} ein Angebot machen`, { klasse: 'is-haupt', daten: `data-pid="${esc(prop.owner)}" data-i="${i}"` }) : '';
  return { titel: f.name, leib: status + urkunde(i, S) + leute + zahlen, fuss: `<div class="mk-reihe">${haupt}${zeigen}</div>` };
}

/** Alle Grundstücke nach Vierteln. filter: 'alle' | 'frei' | pid */
export function felderBogen(S, { ich, filter }) {
  const passt = (i) => filter === 'alle' || (filter === 'frei' ? !S.props[i] : S.props[i]?.owner === filter);
  const frei = SPACES.filter((f) => f.price && !S.props[f.i]).length;
  const leute = S.order.filter((pid) => !S.players[pid].out);
  const wahlen = `<div class="mk-filter" role="group" aria-label="Anzeigen"><button type="button" data-tu="filter" data-w="alle" data-k="falle" aria-pressed="${filter === 'alle'}">Alle</button><button type="button" data-tu="filter" data-w="frei" data-k="ffrei" aria-pressed="${filter === 'frei'}">Frei (${frei})</button>${leute.map((pid) => `<button type="button" data-tu="filter" data-w="${esc(pid)}" data-k="f${esc(pid)}" aria-pressed="${filter === pid}">${figur(S.players[pid], 'is-mini')}${pid === ich ? 'Du' : esc(S.players[pid].name)}</button>`).join('')}</div>`;
  const liste = Object.keys(GROUPS).map((g) => {
    const felder = GROUPS[g].spaces.filter(passt);
    if (!felder.length) return '';
    const eigner = new Set(GROUPS[g].spaces.map((i) => S.props[i]?.owner));
    const ganz = eigner.size === 1 && !eigner.has(undefined) ? S.players[[...eigner][0]] : null;
    return `<section class="mk-viertel" style="${gruppeStil(g)}"><h3><i></i>${GROUPS[g].name}${ganz ? `<span>${symbol(ganz.color)} komplett: ${ganz.id === ich ? 'du' : esc(ganz.name)}</span>` : ''}</h3>${felder.map((i) => {
      const prop = S.props[i];
      const p = prop && S.players[prop.owner];
      const miete = !prop ? 'frei' : prop.mortgaged ? 'beliehen' : SPACES[i].type === 'utility' ? 'Miete nach Augen' : `Miete ${geld(rentFor(S, i, 7))}`;
      return `<button type="button" class="mk-feldzeile ${prop ? '' : 'is-frei'}" data-tu="feld" data-i="${i}" data-k="fz${i}">${p ? figur(p, 'is-mini') : '<span class="mk-leer"></span>'}<span><b>${esc(wo(i))}</b><small>${p ? `${prop.owner === ich ? 'du' : esc(p.name)}, ` : ''}${miete}</small></span>${prop && strasse(i) ? stufen(prop.houses) : ''}<span class="mk-zahl">${geld(SPACES[i].price)}</span></button>`;
    }).join('')}</section>`;
  }).join('');
  return { titel: 'Grundstücke', leib: wahlen + (liste || '<p class="mk-hinweis">Hier ist nichts zu sehen.</p>') };
}

/* ---------- Aktionsbereich ---------- */

export const wuerfel = (dice) => {
  const an = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return `<span class="mk-wuerfel" role="img" aria-label="Würfel: ${dice[0]} und ${dice[1]}">${dice.map((d) => `<i>${Array.from({ length: 9 }, (_, n) => (an[d].includes(n) ? '<b></b>' : '<span></span>')).join('')}</i>`).join('')}</span>`;
};

const zettel = (i, S) => {
  const f = SPACES[i];
  const miete = strasse(i) ? `Miete ${zahl(f.rent[0])} bis ${geld(f.rent[5])}` : f.type === 'station' ? `Miete ${f.rent[0]} bis ${geld(f.rent[2])}` : 'Miete nach Augenzahl';
  const fehlen = GROUPS[f.group].spaces.filter((n) => n !== i);
  const besitzer = new Set(fehlen.map((n) => S.props[n]?.owner));
  const [einer] = besitzer;
  const zusatz = besitzer.size === 1 && einer ? `, vervollständigt ${GROUPS[f.group].name} für ${esc(S.players[einer].name)}` : '';
  return `<button type="button" class="mk-zettel" style="${gruppeStil(f.group)}" data-tu="feld" data-i="${i}" data-k="zettel" aria-label="${esc(f.name)} ansehen"><i></i><b>${esc(f.name)}</b><small>${GROUPS[f.group].name}, ${miete}${zusatz}</small><span class="mk-zahl">${geld(f.price)}</span></button>`;
};

/** Knöpfe und Felder für die Person, auf die gewartet wird. can = legal() nach Typ sortiert. */
export function aktionen(S, ich, can, { gebot = '', auto = null } = {}) {
  const p = S.players[ich];
  const bauen = can.build && S.phase === 'end' ? knopf('bauen', 'Bauen', { k: 'bauen2' }) : '';
  if (S.phase === 'roll') {
    let h = '';
    if (p.jail) {
      if (can.useJailCard) h += knopf('zug', 'Freikarte einlösen', { daten: 'data-typ="useJailCard"' });
      if (can.payJail) h += knopf('zug', `${geld(JAIL_FINE)} zahlen`, { daten: 'data-typ="payJail"' });
    }
    return `<div class="mk-reihe">${knopf('zug', p.jail ? 'Auf Pasch würfeln' : S.canRollAgain ? 'Noch einmal würfeln' : 'Würfeln', { klasse: 'is-haupt', daten: 'data-typ="roll" data-haupt' })}${h}</div>`;
  }
  if (S.phase === 'buy') {
    const i = p.pos;
    return `${zettel(i, S)}
      <div class="mk-reihe">${can.buy ? knopf('zug', 'Kaufen', { klasse: 'is-haupt', daten: 'data-typ="buy" data-haupt', small: `danach ${geld(p.money - SPACES[i].price)}` }) : knopf('bauen', 'Geld auftreiben', { klasse: 'is-haupt' })}
      ${knopf('zug', S.rules.auction ? 'Versteigern' : 'Nicht kaufen', { daten: 'data-typ="decline"' })}</div>`;
  }
  if (S.phase === 'card') return `<div class="mk-reihe">${knopf('zug', 'Verstanden', { klasse: 'is-haupt', daten: 'data-typ="ackCard" data-haupt' })}</div>`;
  if (S.phase === 'auction') return bieten(S, ich, can, gebot, auto);
  if (S.phase === 'debt') return schulden(S, ich, can);
  if (S.phase === 'end') return `<div class="mk-reihe">${knopf('zug', 'Zug beenden', { klasse: 'is-haupt', daten: 'data-typ="endTurn" data-haupt' })}${bauen}</div>`;
  return '';
}

/** Versteigerung, auch für alle, die nur zuschauen. */
export function versteigerung(S, ich) {
  const a = S.auction;
  const was = a.kind === 'space' ? zettel(a.space, S) : `<p class="mk-gut">${a.kind === 'hotel' ? 'Der letzte Wolkenkratzer' : 'Die letzte Ausbaustufe'} der Bank, wird sofort gebaut.</p>`;
  const bar = ich && S.players[ich] && !S.players[ich].out ? `<span class="mk-bar"><small>Du hast</small><b class="mk-zahl">${geld(S.players[ich].money)}</b></span>` : '';
  const hoch = a.highBy
    ? `<div class="mk-gebot">${figur(S.players[a.highBy])}<span><small>${a.highBy === ich ? 'Dein Höchstgebot' : `Höchstgebot von ${esc(S.players[a.highBy].name)}`}</small><span class="mk-zahl mk-hammer">${geld(a.high)}</span></span>${bar}</div>`
    : `<div class="mk-gebot"><span><small>Noch kein Gebot</small><span class="mk-zahl">ab ${geld(a.min)}</span></span>${bar}</div>`;
  const liste = S.order.filter((pid) => !S.players[pid].out).map((pid) => `<li class="${a.active.includes(pid) ? '' : 'is-weg'} ${a.turn === pid ? 'is-am-zug' : ''}">${figur(S.players[pid], 'is-mini')}${pid === ich ? 'Du' : esc(S.players[pid].name)}</li>`).join('');
  return `${was}${hoch}<ul class="mk-bieter" aria-label="Wer noch mitbietet">${liste}</ul>`;
}

function bieten(S, ich, can, gebot, auto) {
  const a = S.auction;
  const p = S.players[ich];
  const betraege = a.high ? [BID_STEP, 20, 50, 100].map((n) => a.high + n) : [a.min, 50, 100, 150];
  const knoepfe = betraege.map((n) => knopf('bieten', a.high ? `+${n - a.high}` : geld(n), { daten: `data-n="${n}"`, k: `biet${n - a.high}`, aus: n > p.money, small: a.high ? geld(n) : '' })).join('');
  const orte = can.bid?.[0].spaces;
  const ort = orte ? `<label class="mk-hinweis mk-bauort">Bauen auf <select class="mk-feld" data-feld="gebotfeld" data-k="gebotfeld">${orte.map((i) => `<option value="${i}" ${i === can.bid[0].space ? 'selected' : ''}>${esc(wo(i))}</option>`).join('')}</select></label>` : '';
  return `${versteigerung(S, ich)}${ort}
    ${can.bid ? `<div class="mk-vier">${knoepfe}</div>
    <form class="mk-eigen" data-form="gebot"><input class="mk-feld" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-feld="gebot" data-k="gebot" aria-label="Eigener Betrag, mindestens ${geld(a.min)}" placeholder="Betrag" value="${esc(gebot)}"><button class="mk-btn" data-k="gebotok">Bieten</button>${knopf('autobieten', 'Auto bis', { k: 'autobieten' })}</form>` : `<p class="mk-warn">Dein Bargeld reicht nicht für ${geld(a.min)}.</p>`}
    ${auto ? `<p class="mk-gut">Automatik bietet bis ${geld(auto)}.</p>` : ''}
    <div class="mk-reihe">${!can.bid && (can.mortgage || can.sell) ? knopf('bauen', 'Geld auftreiben', { klasse: 'is-haupt' }) : ''}${knopf('zug', 'Aussteigen', { daten: 'data-typ="pass"' })}</div>`;
}

/** Vorschläge gegen Schulden, das Schmerzloseste zuerst. */
export function vorschlaege(S, pid, can) {
  const fehlt = S.debt.amount - S.players[pid].money;
  const liste = [];
  for (const m of can.mortgage || []) liste.push({ ...m, plus: m.refund, last: groupOwned(S, pid, SPACES[m.space].group) ? 2 : 1 });
  for (const v of can.sell || []) liste.push({ ...v, plus: v.refund, last: 3 });
  // In jeder Stufe zuerst der kleinste Posten, der allein reicht, sonst der größte.
  return liste.sort((a, b) => a.last - b.last || (b.plus >= fehlt) - (a.plus >= fehlt) || (a.plus >= fehlt ? a.plus - b.plus : b.plus - a.plus));
}

function schulden(S, ich, can) {
  const p = S.players[ich];
  const fehlt = S.debt.amount - p.money;
  if (can.payDebt) return `<p class="mk-gut">Es reicht. Danach hast du ${geld(p.money - S.debt.amount)}.</p><div class="mk-reihe">${knopf('zug', `${geld(S.debt.amount)} bezahlen`, { klasse: 'is-haupt', daten: 'data-typ="payDebt" data-haupt' })}</div>`;
  if (can.bankrupt) {
    return `<p class="mk-warn">Dir fehlen ${geld(fehlt)}. Mit Verkaufen und Beleihen kommst du höchstens auf ${geld(maxRaise(S, ich))}. Retten kann dich nur ein Handel.</p>
      <div class="mk-reihe">${can.offerTrade ? knopf('handeln', 'Handel versuchen', { klasse: 'is-haupt', k: 'handeln2' }) : ''}${knopf('bankrott', 'Insolvenz anmelden')}</div>`;
  }
  return `<p class="mk-warn">Dir fehlen <b class="mk-zahl">${geld(fehlt)}</b>. Entscheide selbst, was du verkaufst oder beleihst.</p>
    <div class="mk-reihe">${knopf('bauen', 'Geld auftreiben', { klasse: 'is-haupt', daten: 'data-haupt' })}${knopf('schuldenauto', 'Automatisch')}${can.offerTrade ? knopf('handeln', 'Handeln', { k: 'handeln2' }) : ''}</div>`;
}

export function ereigniskarte(card, S, { ich, klickbar }) {
  const p = S.players[card.pid];
  return `<button type="button" class="mk-karte is-${card.deck}" ${klickbar ? 'data-tu="zug" data-typ="ackCard"' : 'data-tu="skip"'} data-k="karte"><h3><svg viewBox="-21 -21 42 42" aria-hidden="true"><path d="${iconPath({ type: card.deck })}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>${DECKS[card.deck].name}</h3><p>${mitNB(card.text)}</p><footer>${figur(p, 'is-mini')}${card.pid === ich ? 'Deine Karte' : `Karte für ${esc(p.name)}`}</footer></button>`;
}

export function protokoll(S, viel = false) {
  let zug = null;
  const zeilen = [...S.log].reverse().slice(0, viel ? 120 : 30);
  return zeilen.map((z) => {
    const kopf = viel && z.turn !== zug ? `<li class="mk-zugkopf">Zug ${z.turn}</li>` : '';
    zug = z.turn;
    return `${kopf}<li style="--f:${esc(S.players[z.pid]?.color || '#8a7558')}"><span>${mitNB(z.text)}</span></li>`;
  }).join('');
}

/* ---------- Bauen und Beleihen: ein Plan, eine Vorschau, ein Klick ---------- */

/** plan = { levels: { Feld: Stufe }, loans: { Feld: bool } }, vorschau = { ok, message, state } */
export function bauBogen(S, pid, { plan, vorschau, schuldner }) {
  const p = S.players[pid];
  const top = S.rules.speed === 'kurz' ? 3 : 4;
  const hoch = (n) => (n >= 5 ? top + 1 : n);
  const eigene = propsOf(S, pid);
  const stufe = (i) => plan.levels[i] ?? S.props[i].houses;
  const beliehen = (i) => plan.loans[i] ?? S.props[i].mortgaged;
  const gruppen = Object.keys(GROUPS).filter((g) => GROUPS[g].spaces.some((i) => eigene.includes(i)))
    .sort((a, b) => groupOwned(S, pid, b) - groupOwned(S, pid, a));
  const leib = gruppen.map((g) => {
    const alle = GROUPS[g].spaces;
    const felder = alle.filter((i) => eigene.includes(i));
    const voll = felder.length === alle.length;
    const strassen = strasse(alle[0]);
    const baubar = strassen ? voll : S.rules.projects;
    const max = strassen ? top + 1 : 1;
    const bebaut = strassen && felder.some((i) => stufe(i));
    const fehlt = alle.filter((i) => !felder.includes(i)).map((i) => `${wo(i)} (${S.props[i] ? esc(S.players[S.props[i].owner].name) : 'frei'})`).join(', ');
    const zeilen = felder.map((i) => {
      const n = hoch(stufe(i));
      const neu = plan.levels[i] !== undefined || plan.loans[i] !== undefined;
      const stepper = baubar && !beliehen(i) ? `<span class="mk-stepper"><button type="button" data-tu="stufe" data-i="${i}" data-n="-1" data-k="sm${i}" aria-label="${esc(wo(i))} eine Stufe weniger" ${n ? '' : 'disabled'}>−</button>${stufen(n, max)}<button type="button" data-tu="stufe" data-i="${i}" data-n="1" data-k="sp${i}" aria-label="${esc(wo(i))} eine Stufe mehr" ${n < max && !schuldner ? '' : 'disabled'}>+</button></span>` : '';
      const loan = !bebaut && !(n && !strassen) ? `<button type="button" class="mk-loan" data-tu="beleihen" data-i="${i}" data-k="bl${i}" aria-pressed="${beliehen(i)}">${beliehen(i) ? 'Beliehen' : 'Beleihen'}<small>${beliehen(i) && S.props[i].mortgaged ? `ablösen ${geld(unmortgageCost(S, i))}` : `+${geld(SPACES[i].mortgage)}`}</small></button>` : '';
      const miete = beliehen(i) ? 'keine Miete' : SPACES[i].type === 'utility' ? 'Miete nach Augen' : `Miete ${geld(rentFor(vorschau.ok ? vorschau.state : S, i, 7))}`;
      return `<div class="mk-bauzeile ${neu ? 'is-neu' : ''}"><button type="button" class="mk-link" data-tu="feld" data-i="${i}" data-k="bf${i}"><b>${esc(wo(i))}</b><small>${miete}${strassen && n ? `, ${n > top ? 'Wolkenkratzer' : `Stufe ${n}`}` : ''}</small></button>${stepper}${loan}</div>`;
    }).join('');
    const alleHoch = strassen && voll && !schuldner ? `<button type="button" class="mk-mini" data-tu="viertelhoch" data-g="${g}" data-k="vh${g}">Alle +1 für ${geld(felder.reduce((sum, i) => sum + buildCost(S, i), 0))}</button>` : '';
    return `<section class="mk-viertel" style="${gruppeStil(g)}"><h3><i></i>${GROUPS[g].name}<span>${voll ? 'komplett' : `${felder.length} von ${alle.length}`}</span>${alleHoch}</h3>${zeilen}${!voll && strassen ? `<p class="mk-hinweis">Zum Bauen fehlt: ${fehlt}</p>` : ''}</section>`;
  }).join('');
  const geaendert = Object.keys(plan.levels).length + Object.keys(plan.loans).length > 0;
  const nachher = vorschau.ok ? vorschau.state.players[pid].money : null;
  const ertrag = (st) => eigene.reduce((sum, i) => sum + rentFor(st, i, 7), 0);
  const schuld = schuldner ? S.debt.amount : 0;
  const bilanz = nachher === null ? '' : vorschau.state.phase === 'auction' && S.phase !== 'auction' ? '<p class="mk-warn">Das ist der letzte Vorrat der Bank, und andere wollen auch bauen. Es wird geboten.</p>' : `<dl class="mk-bilanz"><div><dt>${nachher >= p.money ? 'Bringt' : 'Kostet'}</dt><dd class="mk-zahl ${nachher >= p.money ? 'is-plus' : 'is-minus'}">${plusGeld(nachher - p.money)}</dd></div><div><dt>Bargeld danach</dt><dd class="mk-zahl">${geld(nachher)}</dd></div>${schuldner ? `<div><dt>${nachher >= schuld ? 'Reicht, übrig' : 'Fehlt noch'}</dt><dd class="mk-zahl ${nachher >= schuld ? 'is-plus' : 'is-minus'}">${geld(Math.abs(nachher - schuld))}</dd></div>` : `<div><dt>Alle Mieten zusammen</dt><dd class="mk-zahl">${zahl(ertrag(S))} → ${geld(ertrag(vorschau.state))}</dd></div>`}</dl>`;
  const sperre = S.phase === 'auction' ? '<p class="mk-warn">Während der Versteigerung kannst du nur verkaufen und beleihen.</p>' : '';
  return {
    titel: schuldner ? 'Geld auftreiben' : 'Bauen und beleihen',
    leib: `<p class="mk-konto"><span>Bargeld <b class="mk-zahl">${geld(p.money)}</b></span>${schuldner ? `<span>Schulden <b class="mk-zahl is-minus">${geld(schuld)}</b></span>` : `<span>Vorrat der Bank: ${S.bank.houses} Stufen, ${S.bank.hotels} Wolkenkratzer</span>`}</p>${sperre}${leib || '<p class="mk-hinweis">Du besitzt noch nichts. Lande auf einem freien Feld und kauf es, oder mach jemandem ein Angebot.</p>'}`,
    fuss: gruppen.length ? `${geaendert ? (vorschau.ok ? bilanz : `<p class="mk-warn">${esc(vorschau.message)}</p>`) : `<p class="mk-hinweis">${schuldner ? 'Stell zusammen, was du verkaufst oder beleihst.' : 'Stell mit + und − einen Plan zusammen. Gebaut wird erst, wenn du bestätigst.'}</p>`}<div class="mk-reihe">${knopf('planjetzt', 'Plan ausführen', { klasse: 'is-haupt', aus: !vorschau.ok, daten: 'data-haupt' })}${geaendert ? knopf('planweg', 'Zurücksetzen') : ''}</div>` : '',
  };
}

export function spielerBogen(S, pid, { ich, darfHandeln }) {
  const p = S.players[pid];
  const felder = propsOf(S, pid);
  const kopf = `<div class="mk-besitzer">${figur(p)}<div><b class="mk-zahl">${geld(p.money)}</b><small>Vermögen ${geld(p.out ? 0 : netWorth(S, pid))}${p.jailCards.length ? `, ${mehrzahl(p.jailCards.length, 'Freikarte', 'Freikarten')}` : ''}</small></div></div>`;
  const rest = felderBogen(S, { ich, filter: pid }).leib.replace(/^<div class="mk-filter[\s\S]*?<\/div>/, '');
  return {
    titel: p.name,
    leib: kopf + (felder.length ? rest : '<p class="mk-hinweis">Noch kein Besitz.</p>'),
    fuss: `<div class="mk-reihe">${!p.out && darfHandeln && pid !== ich ? knopf('handelneu', 'Handel anbieten', { klasse: 'is-haupt', daten: `data-pid="${esc(pid)}"` }) : ''}${p.out ? '' : knopf('zeigfigur', 'Figur zeigen', { daten: `data-pid="${esc(pid)}"` })}</div>`,
  };
}

/* ---------- Handel ---------- */

/** Viertel, die pid durch den Tausch gewinnt oder verliert. */
function viertelWechsel(S, von, an, give, take) {
  const besitzer = (i) => (give.props.includes(i) ? an : take.props.includes(i) ? von : S.props[i]?.owner);
  const out = { [von]: { plus: [], minus: [] }, [an]: { plus: [], minus: [] } };
  for (const g of Object.keys(GROUPS)) for (const pid of [von, an]) {
    const vorher = groupOwned(S, pid, g);
    const nachher = GROUPS[g].spaces.every((i) => besitzer(i) === pid);
    if (nachher && !vorher) out[pid].plus.push(GROUPS[g].name);
    if (vorher && !nachher) out[pid].minus.push(GROUPS[g].name);
  }
  return out;
}
const seitenWert = (S, seite) => seite.money + seite.props.reduce((n, i) => n + (S.props[i]?.mortgaged ? SPACES[i].mortgage : SPACES[i].price), 0) + seite.jailCards * JAIL_FINE;

function waage(S, h, ich, fees = {}) {
  const wechsel = viertelWechsel(S, h.from, h.to, h.give, h.take);
  const name = (pid) => esc(S.players[pid].name);
  const wert = (pid, seite) => `<div><dt>${pid === ich ? 'Du bekommst' : `${name(pid)} bekommt`}</dt><dd class="mk-zahl">${geld(seitenWert(S, seite))}</dd></div>`;
  const merk = [h.from, h.to].flatMap((pid) => {
    const wer = pid === ich ? 'Du hast' : `${name(pid)} hat`;
    return [
      ...(wechsel[pid].plus.length ? [`<p class="${pid === ich ? 'mk-gut' : 'mk-warn'}">${wer} danach komplett: ${wechsel[pid].plus.join(', ')}</p>`] : []),
      ...(wechsel[pid].minus.length ? [`<p class="mk-warn">${wer} danach nicht mehr komplett: ${wechsel[pid].minus.join(', ')}</p>`] : []),
      ...(fees[pid] ? [`<p class="mk-hinweis">${pid === ich ? 'Du zahlst' : `${name(pid)} zahlt`} dazu ${geld(fees[pid])} Gebühr für übernommene Hypotheken.</p>`] : []),
    ];
  }).join('');
  return `<dl class="mk-bilanz" aria-label="Wert nach Kaufpreis">${wert(h.from, h.take)}${wert(h.to, h.give)}</dl>${merk}`;
}

const inhalt = (S, s) => [...(s.money ? [geld(s.money)] : []), ...s.props.map((i) => esc(wo(i))), ...(s.jailCards ? [mehrzahl(s.jailCards, 'Freikarte', 'Freikarten')] : [])].join(', ') || 'nichts';
const postenText = (S, i) => {
  const n = GROUPS[SPACES[i].group].spaces.filter((x) => S.props[x]?.owner === S.props[i]?.owner).length;
  return `<i></i><span>${esc(wo(i))}<small>${geld(SPACES[i].price)}, ${n}/${GROUPS[SPACES[i].group].spaces.length}${S.props[i]?.mortgaged ? ', beliehen' : ''}</small></span>`;
};

/** Eingang: fremde Angebote als Karten über dem Aktionsbereich. */
export function eingang(S, liste, reihum) {
  return liste.map((t) => `<div class="mk-post">${figur(S.players[t.from], 'is-mini')}<p><b>${esc(S.players[t.from].name)}</b> ${t.counter ? 'macht ein Gegenangebot' : 'bietet einen Handel an'}${reihum ? ` (an ${esc(S.players[t.to].name)})` : ''}<small>${inhalt(S, t.give)} gegen ${inhalt(S, t.take)}</small></p>${knopf('angebot', 'Ansehen', { klasse: 'is-klein is-gold', daten: `data-id="${t.id}"` })}</div>`).join('');
}

/** Übersicht: offene Angebote und mit wem gehandelt werden kann. */
export function handelBogen(S, { ich, partner }) {
  const zeile = (t, meins) => `<button type="button" class="mk-feldzeile" data-tu="angebot" data-id="${t.id}" data-k="an${t.id}">${figur(S.players[meins ? t.to : t.from], 'is-mini')}<span><b>${meins ? `An ${esc(S.players[t.to].name)}, wartet auf Antwort` : `Von ${esc(S.players[t.from].name)}`}</b><small>${inhalt(S, t.give)} gegen ${inhalt(S, t.take)}</small></span></button>`;
  const an = tradesTo(S, ich).map((t) => zeile(t, false)).join('');
  const von = tradesFrom(S, ich).map((t) => zeile(t, true)).join('');
  return {
    titel: 'Handeln',
    leib: `${an || von ? `<section class="mk-block"><h3>Offene Angebote</h3>${an}${von}</section>` : ''}<section class="mk-block"><h3>Neues Angebot an</h3>${partner.map((pid) => `<button type="button" class="mk-feldzeile" data-tu="handelneu" data-pid="${esc(pid)}" data-k="hn${esc(pid)}">${figur(S.players[pid])}<span><b>${esc(S.players[pid].name)}</b><small>${geld(S.players[pid].money)} bar, ${mehrzahl(propsOf(S, pid).length, 'Grundstück', 'Grundstücke')}</small></span><span class="mk-besitz">${balken(S, pid)}</span></button>`).join('')}</section><p class="mk-hinweis">Angebote gehen jederzeit, auch wenn andere dran sind. Unbeantwortete verfallen nach zwei Runden.</p>`,
  };
}

/** Zusammenstellen: h = { from, to, give, take, gegen } */
export function entwurfBogen(S, h, { ich, check }) {
  const seite = (pid, key) => {
    const s = h[key];
    const p = S.players[pid];
    const du = pid === ich;
    const felder = propsOf(S, pid).sort((a, b) => Object.keys(GROUPS).indexOf(SPACES[a].group) - Object.keys(GROUPS).indexOf(SPACES[b].group) || a - b);
    const bebaut = (i) => (strasse(i) ? GROUPS[SPACES[i].group].spaces.some((n) => S.props[n]?.houses) : S.props[i].houses > 0);
    const karten = p.jailCards.length ? `<button type="button" data-tu="hfrei" data-seite="${key}" data-k="hfrei${key}" aria-pressed="${s.jailCards > 0}" style="--g:var(--gold)"><i></i><span>Freikarte<small>${s.jailCards} von ${p.jailCards.length}</small></span></button>` : '';
    const schritt = (n) => `<button type="button" class="mk-mini" data-tu="hgeld" data-seite="${key}" data-n="${n}" data-k="hg${n}${key}" aria-label="${Math.abs(n)} ${CURRENCY} ${n < 0 ? 'weniger' : 'mehr'}">${n < 0 ? '−' : '+'}${Math.abs(n)}</button>`;
    return `<section class="mk-seite"><h3>${figur(p, 'is-mini')}<span>${du ? 'Du gibst' : `${esc(p.name)} gibt`}</span></h3>
      <label class="mk-geldwahl"><input class="mk-feld" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-feld="hgeld" data-seite="${key}" data-k="hg${key}" aria-label="Geld, das ${du ? 'du gibst' : `${esc(p.name)} gibt`}" value="${s.money || ''}" placeholder="0"><span>${CURRENCY}</span></label>
      <div class="mk-schritte">${schritt(-50)}${schritt(10)}${schritt(50)}${schritt(100)}</div><p class="mk-hinweis">von ${geld(p.money)}</p>
      <div class="mk-posten">${felder.map((i) => `<button type="button" data-tu="hfeld" data-seite="${key}" data-i="${i}" data-k="hf${i}" style="${gruppeStil(SPACES[i].group)}" aria-pressed="${s.props.includes(i)}" ${bebaut(i) ? 'disabled title="Erst die Gebäude dort verkaufen"' : ''}>${postenText(S, i)}</button>`).join('')}${karten}${felder.length || karten ? '' : '<p class="mk-hinweis">Kein Besitz</p>'}</div></section>`;
  };
  const leer = check.code === 'trade-empty';
  return {
    titel: h.gegen ? `Gegenangebot an ${S.players[h.to].name}` : `Angebot an ${S.players[h.to].name}`,
    leib: `<div class="mk-tausch">${seite(h.from, 'give')}${seite(h.to, 'take')}</div>`,
    fuss: `${leer ? '<p class="mk-hinweis">Tippe an, was den Besitzer wechseln soll.</p>' : waage(S, h, ich, check.fees)}${!check.ok && !leer ? `<p class="mk-warn">${esc(check.message)}</p>` : ''}<div class="mk-reihe">${knopf('hsenden', h.gegen ? 'Gegenangebot senden' : 'Angebot senden', { klasse: 'is-haupt', aus: !check.ok })}</div>`,
  };
}

/** Ein vorliegendes Angebot aus Sicht von ich. */
export function angebotBogen(S, t, { ich, annehmbar, grund, check }) {
  const seite = (pid, s) => `<section class="mk-seite"><h3>${figur(S.players[pid], 'is-mini')}<span>${pid === ich ? 'Du gibst' : `${esc(S.players[pid].name)} gibt`}</span></h3><ul class="mk-posten">${s.money ? `<li style="--g:var(--gold)"><i></i><span class="mk-zahl">${geld(s.money)}</span></li>` : ''}${s.props.map((i) => `<li style="${gruppeStil(SPACES[i].group)}">${postenText(S, i)}</li>`).join('')}${s.jailCards ? `<li style="--g:var(--gold)"><i></i><span>${mehrzahl(s.jailCards, 'Freikarte', 'Freikarten')}</span></li>` : ''}${!s.money && !s.props.length && !s.jailCards ? '<li style="--g:transparent"><i></i><span>nichts</span></li>' : ''}</ul></section>`;
  const anMich = t.to === ich;
  const daten = (typ) => `data-typ="${typ}" data-id="${t.id}"`;
  return {
    titel: anMich ? `${S.players[t.from].name} bietet dir an` : `Angebot an ${S.players[t.to].name}`,
    leib: `<div class="mk-tausch">${seite(t.from, t.give)}${seite(t.to, t.take)}</div>`,
    fuss: `${waage(S, t, ich, check.fees)}${anMich && !annehmbar ? `<p class="mk-warn">${esc(grund || check.message || 'Gerade geht das nicht.')}</p>` : ''}<div class="mk-reihe">${anMich
      ? `${knopf('zug', 'Annehmen', { klasse: 'is-haupt', daten: daten('acceptTrade'), aus: !annehmbar })}${knopf('hgegen', 'Gegenangebot', { daten: `data-id="${t.id}"` })}${knopf('zug', 'Ablehnen', { daten: daten('rejectTrade') })}`
      : knopf('zug', 'Angebot zurückziehen', { daten: daten('cancelTrade') })}</div>`,
  };
}

/* ---------- Menü ---------- */

const MODUS = { market: 'Marktlage', missions: 'Aufträge', projects: 'Erweiterungen' };
export const modusVon = (r) => { const n = Object.keys(MODUS).filter((k) => r[k]).length; return n === 0 ? 'klassisch' : n === 3 ? 'tycoon' : 'eigen'; };
export function regelnKurz(r) {
  const extra = [];
  if (r.speed === 'kurz') extra.push('Kurzspiel');
  if (r.timeLimitMin) extra.push(`${r.timeLimitMin} Minuten`);
  for (const key of Object.keys(MODUS)) if (r[key]) extra.push(MODUS[key]);
  if (!r.auction) extra.push('ohne Versteigerung');
  if (!r.evenBuild) extra.push('frei bauen');
  if (r.freeParkingPot) extra.push('Jackpot');
  if (r.doubleOnGo) extra.push('doppeltes Kapital');
  if (r.startMoney !== DEFAULT_RULES.startMoney) extra.push(`${geld(r.startMoney)} Startkapital`);
  return extra.length ? extra.join(', ') : 'Klassisch';
}

export function menueBogen(S, { opt, ich, online, host, restMin, bestaetigen }) {
  const lebt = ich && S.players[ich] && !S.players[ich].out && S.phase !== 'over';
  return {
    titel: 'Menü',
    leib: `<div class="mk-liste">
      <div class="mk-zeile is-eng"><div><b>Tempo</b></div>${wahl('tempo', [['normal', 'Normal'], ['schnell', 'Schnell'], ['sofort', 'Sofort']], opt.tempo, { label: 'Tempo', breit: true })}</div>
      <div class="mk-zeile"><div><b>Zug von selbst beenden</b><small>Wenn du nichts bauen oder ablösen kannst</small></div>${schalter('autoende', opt.autoende, 'Zug von selbst beenden')}</div>
      <div class="mk-zeile"><div><b>Regeln dieser Partie</b><small>${regelnKurz(S.rules)}${restMin !== null ? `. Noch etwa ${mehrzahl(restMin, 'Minute', 'Minuten')}, dann zählt das Vermögen.` : ''}${S.rules.speed === 'kurz' ? `. Runde ${S.round} von ${SHORT_ROUNDS}.` : ''}</small></div></div>
      ${S.market || S.missions ? `<div class="mk-zeile"><div><b>Markt und Aufträge</b><small>${S.market ? esc(marktText(S.market.id, S.market.group)) : `${S.missions.open.length} Aufträge offen`}</small></div>${knopf('markt', 'Ansehen', { klasse: 'is-klein', k: 'markt2' })}</div>` : ''}
      <div class="mk-zeile"><div><b>Kamera</b><small>Ziehen dreht und neigt das Brett. Mausrad oder zwei Finger zoomen, rechte Taste oder zwei Finger verschieben. Die Leertaste drückt immer den wichtigsten Knopf.</small></div></div>
    </div>${bestaetigen ? `<div class="mk-warn"><p>${bestaetigen === 'aufgeben' ? 'Wirklich aufgeben? Dein Besitz geht an die Bank.' : online ? 'Partie für alle abbrechen und zurück zur Vorbereitung?' : 'Zurück zum Start? Der Spielstand bleibt gespeichert.'}</p><div class="mk-reihe">${knopf(`${bestaetigen}ja`, 'Ja')}${knopf('menuenein', 'Nein')}</div></div>` : ''}`,
    fuss: `<div class="mk-reihe">${lebt ? knopf('aufgeben', 'Aufgeben') : ''}${!online || host ? knopf('neu', online ? 'Neue Partie' : 'Zum Start') : ''}</div>`,
  };
}

export function bankrottBogen(S) {
  const an = S.debt.to === 'bank' || S.debt.to === 'pot' ? 'die Bank' : S.players[S.debt.to].name;
  return { titel: 'Insolvenz anmelden?', leib: `<p class="mk-gross">Du kannst ${geld(S.debt.amount)} nicht mehr aufbringen. Dein gesamter Besitz geht an ${esc(an)}, und du scheidest aus. Zuschauen kannst du weiter.</p>`, fuss: `<div class="mk-reihe">${knopf('zug', 'Insolvenz anmelden', { klasse: 'is-haupt', daten: 'data-typ="bankrupt"' })}${knopf('zu', 'Noch nicht')}</div>` };
}

/* ---------- Statistik und Ende ---------- */

const MUSTER = ['', '7 4', '2 4', '11 4 2 4', '14 5', '5 3 2 3 2 3'];
const linie = (color, n) => `<svg viewBox="0 0 24 8" aria-hidden="true"><path d="M1 4h22" stroke="${esc(color)}" stroke-width="2.5" stroke-dasharray="${MUSTER[n % 6]}" fill="none"/></svg>`;

/** Vermögensverlauf. verlauf = [{ z: Zug, w: { pid: Wert } }] */
export function kurve(S, verlauf, breite = 460) {
  if (verlauf.length < 2) return '<p class="mk-hinweis">Der Verlauf erscheint nach dem ersten Zug.</p>';
  const B = breite; const H = 200; const L = 46; const R = 10; const O = 10; const U = 24;
  const max = Math.max(...verlauf.flatMap((v) => Object.values(v.w)), 100);
  const schritt = [250, 500, 1000, 2000, 2500, 5000, 10000, 20000].find((s) => max / s <= 4.2) || 50000;
  const oben = Math.ceil(max / schritt) * schritt;
  const z0 = verlauf[0].z; const z1 = Math.max(z0 + 1, verlauf[verlauf.length - 1].z);
  const x = (z) => L + ((z - z0) / (z1 - z0)) * (B - L - R);
  const y = (w) => O + (1 - w / oben) * (H - O - U);
  let gitter = '';
  for (let w = 0; w <= oben; w += schritt) gitter += `<path d="M${L} ${y(w).toFixed(1)}H${B - R}" stroke="#dccbaa"/><text x="${L - 7}" y="${(y(w) + 4).toFixed(1)}" text-anchor="end">${zahl(w)}</text>`;
  const linien = S.order.map((pid, n) => `<path d="${verlauf.map((v, i) => `${i ? 'L' : 'M'}${x(v.z).toFixed(1)} ${y(v.w[pid] ?? 0).toFixed(1)}`).join('')}" fill="none" stroke="${esc(S.players[pid].color)}" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="${MUSTER[n % 6]}"/>`).join('');
  return `<div class="mk-kurve" data-kurve data-l="${L}" data-r="${R}" data-b="${B}"><ul class="mk-legende">${S.order.map((pid, n) => `<li>${linie(S.players[pid].color, n)}${esc(S.players[pid].name)}</li>`).join('')}</ul><svg viewBox="0 0 ${B} ${H}" role="img" aria-label="Verlauf des Vermögens über ${z1} Züge">${gitter}${linien}<path data-faden d="" stroke="#8a94a6"/><text x="${L}" y="${H - 5}">Zug ${z0}</text><text x="${B - R}" y="${H - 5}" text-anchor="end">Zug ${z1}</text></svg><div class="mk-tipp" hidden></div></div>`;
}
export function kurveTipp(S, v) {
  return `<b>Zug ${v.z}</b><ul>${[...S.order].sort((a, b) => (v.w[b] ?? 0) - (v.w[a] ?? 0)).map((pid) => `<li>${linie(S.players[pid].color, S.order.indexOf(pid))}<span>${esc(S.players[pid].name)}</span><b class="mk-zahl">${geld(v.w[pid] ?? 0)}</b></li>`).join('')}</ul>`;
}

const saeulen = (S, paare, einheit) => {
  const max = Math.max(1, ...paare.map(([, n]) => n));
  return `<ul class="mk-saeulen">${paare.map(([i, n]) => `<li><button type="button" data-tu="feld" data-i="${i}" data-k="sa${einheit}${i}"><span>${esc(wo(i))}</span><i style="width:${Math.max(3, (n / max) * 100).toFixed(0)}%;background:${SPACES[i].group ? GROUPS[SPACES[i].group].color : '#8a94a6'}"></i><b class="mk-zahl">${einheit === 'x' ? `${n}×` : geld(n)}</b></button></li>`).join('')}</ul>`;
};

function rangliste(S, ich) {
  const werte = Object.fromEntries(S.order.map((pid) => [pid, S.final?.[pid] ?? (S.players[pid].out ? 0 : netWorth(S, pid))]));
  const reihe = [...S.order].sort((a, b) => (S.players[a].rank || 0) - (S.players[b].rank || 0) || werte[b] - werte[a]);
  return `<table class="mk-rang"><thead><tr><th>Name</th><th>Vermögen</th><th>Bargeld</th><th>Miete ein/aus</th></tr></thead><tbody>${reihe.map((pid) => {
    const p = S.players[pid];
    return `<tr class="${p.rank === 1 ? 'is-erster' : ''}"><td><div>${figur(p, 'is-mini')}<span>${pid === ich ? 'Du' : esc(p.name)}</span></div></td><td class="mk-zahl"><b>${p.out ? 'raus' : zahl(werte[pid])}</b></td><td class="mk-zahl">${zahl(p.money)}</td><td class="mk-zahl">${zahl(S.stats.income[pid] || 0)} / ${zahl(S.stats.spent[pid] || 0)}</td></tr>`;
  }).join('')}</tbody></table>`;
}

function zahlen(S, verlauf, breite) {
  const oft = S.stats.visits.map((n, i) => [i, n]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const viel = Object.entries(S.stats.earned).map(([i, n]) => [Number(i), n]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<section class="mk-block"><h3>Vermögen</h3>${kurve(S, verlauf, breite)}</section>
    ${oft.length ? `<section class="mk-block"><h3>Meistbesuchte Felder</h3>${saeulen(S, oft, 'x')}</section>` : ''}
    ${viel.length ? `<section class="mk-block"><h3>Ertragreichste Grundstücke</h3>${saeulen(S, viel, 'cr')}</section>` : ''}`;
}
export const statistikBogen = (S, { ich, verlauf, breite }) => ({ titel: 'Statistik', leib: `<p class="mk-hinweis">Runde ${S.round}, Zug ${S.turn}</p>${rangliste(S, ich)}${zahlen(S, verlauf, breite)}` });

const GRUND = { bankrott: 'Alle anderen sind insolvent.', kurz: 'Kurzspiel: Mit der ersten Insolvenz zählt das Vermögen.', runden: `Kurzspiel: Nach ${SHORT_ROUNDS} Runden zählt das Vermögen.`, zeit: 'Die Zeit ist um, es zählt das Vermögen.', stillstand: 'Keiner kam mehr voran, es zählt das Vermögen.' };
export function endeBogen(S, { ich, verlauf, grund, darfNeu, breite }) {
  return {
    titel: S.winner === ich ? 'Die Skyline gehört dir' : `${S.players[S.winner].name} gewinnt`,
    leib: `<p class="mk-gross">${GRUND[grund] || ''}</p><p class="mk-hinweis">${mehrzahl(S.turn, 'Zug', 'Züge')} in ${mehrzahl(grund === 'runden' ? SHORT_ROUNDS : S.round, 'Runde', 'Runden')}.</p>${rangliste(S, ich)}${zahlen(S, verlauf, breite)}`,
    fuss: darfNeu ? `<div class="mk-reihe">${knopf('nochmal', 'Revanche', { klasse: 'is-haupt', daten: 'data-haupt' })}${knopf('neuja', 'Zum Start')}</div>` : '<p class="mk-hinweis">Der Host startet die nächste Partie.</p>',
  };
}

/* ---------- Start ---------- */

const STUFEN = [['leicht', 'Bot, leicht'], ['mittel', 'Bot, mittel'], ['schwer', 'Bot, schwer']];
export const dauerVon = (r) => (r.speed === 'kurz' ? 'kurz' : r.timeLimitMin ? 'zeit' : 'normal');

export function vorbereitung({ plaetze, regeln, zugzeit }, { online, host, ich, offen, bilder, regelnAuf, leuteAuf, gespeichert, fehlt, code }) {
  const darf = !online || host;
  const bild = (token) => (bilder?.[token] ? `<img src="${bilder[token]}" alt="" width="42" height="42">` : figurSvg(token));
  const platz = (p, n) => {
    const meins = online ? p.id === ich || (host && p.art === 'bot') : true;
    const auf = offen === p.id && meins;
    const kopf = meins ? `<button type="button" class="mk-figur" style="--f:${esc(p.color)};color:${schriftAuf(p.color)}" data-tu="platzauf" data-id="${esc(p.id)}" data-k="pauf${esc(p.id)}" aria-expanded="${auf}" aria-label="Figur und Farbe von ${esc(p.name)} ändern, jetzt ${tokenName(p.token)}">${figurSvg(p.token)}</button>` : figur(p);
    const name = !online && p.art === 'mensch' ? `<input class="mk-feld" maxlength="14" data-feld="name" data-id="${esc(p.id)}" data-k="pn${esc(p.id)}" aria-label="Name auf Platz ${n + 1}" value="${esc(p.name)}">`
      : `<span class="mk-platz-name">${esc(p.name)}<small>${online && p.id === ich ? 'Du' : p.weg ? 'nicht verbunden' : tokenName(p.token)}</small></span>`;
    const art = darf && (p.art === 'bot' || !online)
      ? `<select class="mk-feld" data-feld="art" data-id="${esc(p.id)}" data-k="pa${esc(p.id)}" aria-label="Wer spielt auf Platz ${n + 1}">${online ? '' : `<option value="mensch" ${p.art === 'mensch' ? 'selected' : ''}>Mensch</option>`}${STUFEN.map(([w, t]) => `<option value="${w}" ${p.art === 'bot' && p.stufe === w ? 'selected' : ''}>${t}</option>`).join('')}</select>`
      : `<span class="mk-hinweis">${p.art === 'bot' ? `Bot, ${p.stufe}` : p.host ? 'Host' : ''}</span>`;
    const weg = darf && (p.art === 'bot' || !online) && plaetze.length > (online ? 0 : 2) ? `<button type="button" class="mk-weg" data-tu="platzweg" data-id="${esc(p.id)}" data-k="pw${esc(p.id)}" aria-label="${esc(p.name)} entfernen">${ZEICHEN.zu}</button>` : '<span></span>';
    const vergebenT = new Set(plaetze.filter((q) => q !== p).map((q) => q.token));
    const vergebenF = new Set(plaetze.filter((q) => q !== p).map((q) => q.color));
    const auswahl = auf ? `<div class="mk-auswahl"><div role="group" aria-label="Figur">${TOKENS.map((t) => `<button type="button" data-tu="figur" data-id="${esc(p.id)}" data-w="${t.id}" data-k="fi${t.id}" aria-pressed="${p.token === t.id}" aria-label="${t.name}${vergebenT.has(t.id) ? ', vergeben' : ''}" title="${t.name}" ${vergebenT.has(t.id) ? 'disabled' : ''}>${bild(t.id)}</button>`).join('')}</div><div role="group" aria-label="Farbe">${COLORS.map((c, x) => `<button type="button" class="is-farbe" style="--f:${c};color:${schriftAuf(c)}" data-tu="farbe" data-id="${esc(p.id)}" data-w="${c}" data-k="fa${x}" aria-pressed="${p.color === c}" aria-label="Farbe ${x + 1}${vergebenF.has(c) ? ', vergeben' : ''}" ${vergebenF.has(c) ? 'disabled' : ''}></button>`).join('')}</div></div>` : '';
    return `<div class="mk-platz">${kopf}${name}${art}${weg}${auswahl}</div>`;
  };
  const voll = plaetze.length >= 6;
  const r = regeln;
  const aus = !darf;
  const zeile = (titel, text, tu, an) => `<div class="mk-zeile"><div><b>${titel}</b><small>${text}</small></div>${schalter(tu, an, titel, aus)}</div>`;
  const breit = (titel, el) => `<div class="mk-zeile is-eng"><div><b>${titel}</b></div>${el}</div>`;
  const dauer = dauerVon(r);
  const modus = modusVon(r);
  const dauerText = { normal: 'Bis nur noch eine Person zahlen kann.', kurz: `Drei Grundstücke zum Start, höchstens ${SHORT_ROUNDS} Runden.`, zeit: 'Danach gewinnt das größte Vermögen.' }[dauer];
  const modusText = { klassisch: 'Kaufen, bauen, handeln.', tycoon: 'Dazu wechselnde Marktlagen, Aufträge mit Prämien und Erweiterungen.', eigen: 'Eigene Zusammenstellung.' }[modus];
  const bots = plaetze.filter((p) => p.art === 'bot').length;
  const menschen = plaetze.length - bots;
  const start = online ? `Partie mit ${plaetze.length} starten` : 'Partie starten';
  return {
    leib: `${gespeichert ? `<div class="mk-weiter"><div><b>Angefangene Partie</b><small>${esc(gespeichert)}</small></div>${knopf('weiter', 'Weiterspielen')}</div>` : ''}
      ${code ? `<p class="mk-hinweis">Raumcode: <b class="mk-zahl mk-code">${esc(code)}</b></p>` : ''}
      <div class="mk-liste">${breit('Modus', wahl('r-modus', [['klassisch', 'Klassisch'], ['tycoon', 'Tycoon']], modus, { aus, label: 'Modus', breit: true }) + `<p class="mk-hinweis">${modusText}</p>`)}
      ${breit('Dauer', wahl('r-dauer', [['kurz', 'Kurz'], ['normal', 'Normal'], ['zeit', `${r.timeLimitMin || 45} min`]], dauer, { aus, label: 'Dauer', breit: true }) + `<p class="mk-hinweis">${dauerText}</p>`)}</div>
      <details class="mk-klappe" data-klappe="leute" ${leuteAuf ? 'open' : ''}><summary data-k="leute"><span>Mitspieler<small>${menschen ? mehrzahl(menschen, 'Mensch', 'Menschen') : ''}${menschen && bots ? ', ' : ''}${bots ? mehrzahl(bots, 'Bot', 'Bots') : ''}</small></span><span class="mk-gesichter">${plaetze.map((p) => figur(p, 'is-mini')).join('')}</span></summary><div>${plaetze.map(platz).join('')}
      ${darf && !voll ? `<div class="mk-reihe">${online ? '' : knopf('plusmensch', '+ Mensch', { klasse: 'is-klein' })}${knopf('plusbot', '+ Bot', { klasse: 'is-klein' })}</div>` : ''}
      ${!online && menschen > 1 ? '<p class="mk-hinweis">Ihr spielt an einem Gerät und gebt es weiter.</p>' : ''}</div></details>
      <details class="mk-klappe" data-klappe="regeln" ${regelnAuf ? 'open' : ''}><summary data-k="regeln"><span>Hausregeln<small>${regelnKurz(r)}</small></span></summary><div class="mk-liste">
      ${breit('Zeitlimit', wahl('r-zeit', [[0, 'Keins'], [30, '30'], [45, '45'], [60, '60'], [90, '90 min']], r.timeLimitMin, { aus, label: 'Zeitlimit', breit: true }))}
      ${online ? breit('Bedenkzeit je Entscheidung', wahl('r-zug', [[0, 'Keine'], [30, '30 s'], [60, '60 s'], [120, '2 min']], zugzeit, { aus, label: 'Bedenkzeit', breit: true })) : ''}
      ${breit('Startkapital', wahl('r-startMoney', [[1200, '1.200'], [1600, '1.600'], [2000, '2.000'], [2600, '2.600']], r.startMoney, { aus, label: 'Startkapital', breit: true }))}
      ${zeile('Marktlage', 'Alle zwei Runden verändert sich der Markt, mit Ankündigung.', 'r-market', r.market)}
      ${zeile('Aufträge', 'Drei offene Ziele. Wer zuerst fertig ist, bekommt die Prämie.', 'r-missions', r.missions)}
      ${zeile('Erweiterungen', 'Bahnhöfe und Stadtwerke lassen sich einmal ausbauen.', 'r-projects', r.projects)}
      ${zeile('Versteigern', 'Wer ein freies Feld nicht kauft, gibt es zur Versteigerung frei.', 'r-auction', r.auction)}
      ${zeile('Gleichmäßig bauen', 'Kein Grundstück darf seinem Viertel um mehr als eine Stufe voraus sein.', 'r-evenBuild', r.evenBuild)}
      ${zeile('Jackpot', 'Abgaben und Strafen sammeln sich. Wer im Dachgarten landet, bekommt sie.', 'r-freeParkingPot', r.freeParkingPot)}
      ${zeile('Doppeltes Kapital', 'Wer genau am Stadttor landet, bekommt das Doppelte.', 'r-doubleOnGo', r.doubleOnGo)}
      ${regelnKurz(r) !== 'Klassisch' && darf ? knopf('regelnreset', 'Auf Klassisch zurücksetzen', { klasse: 'is-klein' }) : ''}</div></details>`,
    fuss: darf ? `${knopf('start', start, { klasse: 'is-haupt is-riesig', aus: Boolean(fehlt), daten: 'data-haupt' })}${fehlt ? `<p class="mk-hinweis">${esc(fehlt)}</p>` : ''}` : '<p class="mk-hinweis">Der Host startet die Partie. Figur und Farbe änderst du unter Mitspieler.</p>',
  };
}

/* ---------- Ersatzbrett ohne WebGL ---------- */

/** Flaches SVG-Brett mit derselben Schnittstelle wie board3d.js, falls das Gerät kein WebGL hat. */
export function createFlatBoard(container, { onSpace, onDiceClick } = {}) {
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;display:grid;place-items:center';
  container.appendChild(el);
  let S = null;
  let marken = [];
  const ecke = 15; const breit = (100 - 2 * ecke) / (SIDE - 1);
  const ort = (i) => {
    const s = i % SIDE; const seite = Math.floor(i / SIDE);
    const k = s ? ecke + (s - 1) * breit : 0;
    const lang = s ? breit : ecke;
    if (seite === 0) return [0, 100 - k - lang, ecke, lang];
    if (seite === 1) return [k, 0, lang, ecke];
    if (seite === 2) return [100 - ecke, k, ecke, lang];
    return [100 - k - lang, 100 - ecke, lang, ecke];
  };
  const malen = () => {
    if (!S) return;
    const felder = SPACES.map((f, i) => {
      const [x, y, w, h] = ort(i);
      const prop = S.props[i];
      const farbe = f.group ? GROUPS[f.group].color : null;
      const rund = i % SIDE === 0;
      const rand = marken.includes(i) ? 'stroke="#c8601c" stroke-width=".8"' : 'stroke="#c9b48e" stroke-width=".25"';
      const grund = prop?.mortgaged ? '#ead9cd' : '#fffcf4';
      const form = rund ? `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${w / 2 - 0.4}" fill="${grund}" ${rand}/>` : `<rect x="${x + 0.25}" y="${y + 0.25}" width="${w - 0.5}" height="${h - 0.5}" rx=".9" fill="${grund}" ${rand}/>`;
      const schild = farbe ? `<rect x="${x + w / 2 - 4}" y="${y + h / 2 - 2.1}" width="8" height="4.2" rx=".8" fill="${farbe}"/>` : '';
      return `<g data-feld="${i}" style="cursor:pointer">${form}${schild}<text x="${x + w / 2}" y="${y + h / 2 + 0.8}" font-size="2.2" font-weight="700" text-anchor="middle" fill="${farbe ? schriftAuf(farbe) : '#2f2620'}">${esc(f.code)}</text>${prop ? `<rect x="${x + 0.9}" y="${y + h - 1.9}" width="${w - 1.8}" height="1.2" rx=".4" fill="${S.players[prop.owner].color}"/>${prop.houses ? `<text x="${x + w - 1}" y="${y + 2.3}" text-anchor="end" font-size="1.9" font-weight="700" fill="#9a500f">${prop.houses === 5 ? 'SKY' : `+${prop.houses}`}</text>` : ''}` : ''}</g>`;
    }).join('');
    const figuren = S.order.filter((pid) => !S.players[pid].out).map((pid, n) => {
      const [x, y, w, h] = ort(S.players[pid].pos);
      return `<circle cx="${x + w / 2 - 2 + (n % 3) * 2}" cy="${y + h / 2 + 2.4 + Math.floor(n / 3) * 2}" r="1.4" fill="${S.players[pid].color}" stroke="#fff" stroke-width=".3"/>`;
    }).join('');
    el.innerHTML = `<svg viewBox="0 0 100 100" style="width:100%;height:100%;font-family:'Bricolage Grotesque',sans-serif"><rect width="100" height="100" rx="1.5" fill="#6a4630"/><rect x="15.6" y="15.6" width="68.8" height="68.8" rx="1" fill="#efe3c8"/>${felder}<text x="50" y="42" text-anchor="middle" font-size="7" font-weight="800" fill="#2f2620">SKYLINE <tspan fill="#a85a14">TYCOON</tspan></text><g data-wurf style="cursor:pointer"><rect x="36" y="50" width="28" height="13" rx="2" fill="#fbf4e6" stroke="#a85a14" stroke-width=".4"/><text x="50" y="58.5" text-anchor="middle" font-size="5" fill="#2f2620">${S.dice ? S.dice.join(' + ') : 'Würfel'}</text></g>${figuren}</svg>`;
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
    highlight(liste) { marken = liste || []; malen(); },
    setCamera() {}, setFlat() {}, rotate() {}, setPaused() {}, skip() {}, setSpeed() {},
    setInsets({ top = 0, right = 0, bottom = 0, left = 0 }) { Object.assign(el.style, { top: `${top}px`, right: `${right}px`, bottom: `${bottom}px`, left: `${left}px` }); },
    destroy() { el.remove(); },
  };
}
