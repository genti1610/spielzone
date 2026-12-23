// Stadt Land Fluss: categories and pure rules, no DOM.
import { shuffle } from '../party/kit.js';

export const GROUPS = [
  ['leicht', 'Leicht', 'Auch für Kinder', ['Stadt', 'Land', 'Tier', 'Vorname', 'Essen', 'Farbe', 'Obst oder Gemüse', 'Kleidung', 'Spielzeug', 'Körperteil', 'Getränk', 'Etwas im Kinderzimmer']],
  ['klassisch', 'Klassisch', 'Wie auf dem Schulhof', ['Fluss', 'Beruf', 'Pflanze', 'Gegenstand', 'Sportart', 'Marke', 'Hobby', 'Fahrzeug', 'Möbelstück', 'Schulfach', 'Süßigkeit', 'Gebäude']],
  ['kultur', 'Bühne und Bildschirm', 'Filme, Musik, Bücher', ['Film oder Serie', 'Berühmtheit', 'Band oder Sänger', 'Lied', 'Buch', 'Videospiel', 'Filmfigur', 'Musikinstrument', 'App oder Webseite', 'Brettspiel']],
  ['schwer', 'Schwer', 'Für Leute mit Atlas im Kopf', ['Hauptstadt', 'Gebirge oder Berg', 'Insel', 'See oder Meer', 'Baum', 'Werkzeug', 'Krankheit', 'Erfindung', 'Historische Person', 'Sprache', 'Fremdwort', 'Vogel', 'Gewürz oder Kraut', 'Autor']],
  ['verrueckt', 'Verrückt', 'Hier zählt die Fantasie', ['Grund, zu spät zu kommen', 'Schlechtes Geschenk', 'Name für ein Haustier', 'Liegt unterm Sofa', 'Harmloses Schimpfwort', 'Superkraft, die keiner braucht', 'Eissorte, die es nicht gibt',
    'Ausrede für Hausaufgaben', 'Name für Omas Band', 'Passt nicht ins Handgepäck', 'Riecht komisch', 'Sagt man nicht beim ersten Date', 'Tier fürs Büro', 'Würde ich nie essen', 'Macht nachts Angst', 'Trägt man nicht zur Hochzeit']],
];
export const ALL = GROUPS.flatMap((g) => g[3]);
const START = { leicht: ['Stadt', 'Land', 'Tier', 'Vorname', 'Essen', 'Farbe'], klassisch: ['Stadt', 'Land', 'Fluss', 'Vorname', 'Tier', 'Beruf'] };
/** Six categories of a pack; the well-known ones start with their usual set, asking again mixes. */
export const packCats = (id, current = []) => {
  const usual = START[id];
  if (usual && usual.join() !== current.join()) return usual.slice();
  return shuffle(GROUPS.find((g) => g[0] === id)[3]).slice(0, 6);
};
export const mixCats = () => ['klassisch', 'leicht', 'kultur', 'schwer', 'verrueckt', 'verrueckt'].reduce((out, id) => {
  out.push(shuffle(GROUPS.find((g) => g[0] === id)[3]).find((c) => !out.includes(c)));
  return out;
}, []);

export const MODES = {
  klassisch: ['Klassisch', 'Alle Kategorien, ein Buchstabe. Wer fertig ist, ruft Stopp.'],
  blitz: ['Blitz', 'Drei Kategorien je Runde und kaum Zeit.'],
  duell: ['Ein-Wort-Duell', 'Eine Kategorie, ein Buchstabe. Das schnellste Wort gewinnt.'],
};
export const EASY = 'ABCDEFGHIJKLMNOPRSTUVWZ';
export const HARD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const TIMES = [60, 120, 180, 300];
export const BLITZ_TIMES = [25, 40, 60];
export const DUEL_ROUNDS = [8, 12, 20];
export const DUEL_TIMES = [10, 15, 25];
export const STOPS = [5, 10, 0];
export const ROUNDS = [1, 3, 5, 8, 10];
export const MIN_CATS = 2;
export const MAX_CATS = 12;
export const MAX_ANSWER = 40;
export const MAX_CAT = 40;

export const clean = (v, max) => (typeof v === 'string'
  ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').slice(0, max) : '');

export function cleanSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const one = (list, v, d) => (list.includes(v) ? v : d);
  const cats = Array.isArray(s.cats) ? [...new Set(s.cats.map((c) => clean(c, MAX_CAT).trim()).filter(Boolean))].slice(0, MAX_CATS) : START.klassisch.slice();
  return {
    mode: Object.hasOwn(MODES, s.mode) ? s.mode : 'klassisch', cats, rounds: one(ROUNDS, s.rounds, 5), seconds: one(TIMES, s.seconds, 180),
    stop: one(STOPS, s.stop, 5), hard: s.hard === true, blitz: one(BLITZ_TIMES, s.blitz, 40), duelRounds: one(DUEL_ROUNDS, s.duelRounds, 12), duelSecs: one(DUEL_TIMES, s.duelSecs, 15),
  };
}
export const roundsOf = (s) => (s.mode === 'duell' ? s.duelRounds : s.rounds);
export const secondsOf = (s) => (s.mode === 'duell' ? s.duelSecs : s.mode === 'blitz' ? s.blitz : s.seconds);

// "Ägypten" counts for A, "Ökonom" for O. A lone letter is not a word. Articles do not count.
export function isValid(answer, letter) {
  const bare = String(answer || '').trim().replace(/^(der|die|das|ein|eine)\s+(?=\S)/i, '');
  const first = (text) => text.normalize('NFD').match(/[\p{L}\p{N}]/gu);
  return [first(String(answer || '')), first(bare)].some((c) => c && c.length >= 2 && c[0].toUpperCase() === letter);
}

// "New-York", "new york" and "Newyork" are the same answer, so are "Köln" and "Koeln".
export const sameKey = (answer) => String(answer).normalize('NFC').toLocaleLowerCase('de').trim().replace(/^(der|die|das|ein|eine)\s+(?=\S)/, '')
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * 'ok' | 'half' | 'out'. The author may strike an own answer. Otherwise more than half of the others must doubt it;
 * when there is only one other person, that single doubt halves the answer instead of deciding alone.
 */
export function verdict(votes, cat, author, voters) {
  const list = votes[`${cat}:${author}`] || [];
  if (list.includes(author)) return 'out';
  const others = voters.filter((id) => id !== author);
  const n = list.filter((id) => others.includes(id)).length;
  if (!n) return 'ok';
  if (others.length === 1) return 'half';
  return n * 2 > others.length ? 'out' : 'ok';
}

// Per category: 20 only answer, 10 unique, 5 shared, 0 otherwise. Alone every accepted answer is worth 10.
export function scoreRound({ cats, letter, ids, answers, votes, voters }) {
  const points = {};
  for (const id of ids) points[id] = cats.map(() => 0);
  for (let c = 0; c < cats.length; c++) {
    const ok = ids.filter((id) => isValid(answers[id]?.[c], letter) && verdict(votes, c, id, voters) !== 'out');
    const count = new Map();
    for (const id of ok) { const k = sameKey(answers[id][c]); count.set(k, (count.get(k) || 0) + 1); }
    for (const id of ok) {
      let p = ids.length === 1 ? 10 : ok.length === 1 ? 20 : count.get(sameKey(answers[id][c])) > 1 ? 5 : 10;
      if (verdict(votes, c, id, voters) === 'half') p = Math.min(5, p / 2);
      points[id][c] = Math.floor(p);
    }
  }
  return points;
}

/** Duel: 3, 2, 1, 1 … by speed among the answers that stand. Alone it goes by the clock. */
export function scoreDuel({ order, votes, voters, solo }) {
  const points = {};
  let place = 0;
  for (const { id, ms, total } of order) {
    const v = verdict(votes, 0, id, voters);
    if (v === 'out') { points[id] = 0; continue; }
    const p = solo ? (ms < total / 3 ? 3 : ms < (total * 2) / 3 ? 2 : 1) : [3, 2][place] ?? 1;
    place++;
    points[id] = v === 'half' ? Math.min(1, p) : p;
  }
  return points;
}

export const newStats = () => ({ stops: 0, alone: 0, shared: 0, empty: 0, struck: 0, laughs: 0, fast: 0, best: null, long: '' });

/** Small awards for the end, at most one per person as long as there are enough people. */
export function awards(roster) {
  const top = (key, min) => {
    const list = roster.filter((r) => (r.stats?.[key] || 0) >= min).sort((a, b) => b.stats[key] - a.stats[key]);
    return list.length && (list.length === 1 || list[0].stats[key] > list[1].stats[key]) ? list[0] : null;
  };
  const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  const funny = roster.filter((r) => r.stats?.best).sort((a, b) => b.stats.best.n - a.stats.best.n)[0];
  const long = roster.filter((r) => r.stats?.long.length >= 12).sort((a, b) => b.stats.long.length - a.stats.long.length)[0];
  const list = [
    funny && ['Lacher des Abends', funny, `„${funny.stats.best.w}“ bei ${funny.stats.best.cat}`],
    [top('stops', 2), 'Schnellste Feder', (r) => `${n(r.stats.stops, 'Mal', 'Mal')} Stopp gerufen, das Papier raucht noch`],
    [top('fast', 2), 'Kürzeste Leitung', (r) => `${r.stats.fast} Duelle als Erste oder Erster beantwortet`],
    [top('alone', 2), 'Lebt auf einer Insel', (r) => `${n(r.stats.alone, 'Antwort', 'Antworten')}, auf die sonst niemand kam`],
    [top('shared', 3), 'Gedankenlesen', (r) => `${r.stats.shared} Mal dasselbe geschrieben wie jemand anderes`],
    [top('struck', 2), 'Kühne Behauptung', (r) => `${r.stats.struck} Antworten hat euch niemand geglaubt`.replace('euch ', '')],
    [top('empty', 3), 'Mut zur Lücke', (r) => `${r.stats.empty} Felder blieben strahlend weiß`],
    long && ['Hat die Zeile gesprengt', long, `„${long.stats.long}“ mit ${long.stats.long.length} Zeichen`],
  ].filter((a) => a && a[0] && a[1]).map((a) => (typeof a[0] === 'string' ? a : [a[1], a[0], a[2](a[0])]));
  const out = [];
  const used = new Set();
  for (const a of list) if (!used.has(a[1].id)) { used.add(a[1].id); out.push(a); }
  for (const a of list) if (out.length < 3 && !out.includes(a)) out.push(a);
  return out.slice(0, 5).map(([title, r, text]) => ({ title, name: r.name, id: r.id, text }));
}
