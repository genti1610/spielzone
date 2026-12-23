// Wortagenten: pure rules, no DOM. Two modes: 'teams' (red against blue) and 'duo' (two sides together against the clock).
import { shuffle } from '../party/kit.js';
import { PACKS, poolOf } from './words.js';

export const NEUTRAL = 2;
export const TRAP = 3;
export const AGENT = 4; // duo: belongs to both sides
export const UNLIMITED = -1;
export const TEAM_NAMES = ['Rot', 'Blau'];
export const SIDE_NAMES = ['Seite A', 'Seite B'];

export const SIZES = { 16: [4, 4], 20: [4, 5], 25: [5, 5], 30: [5, 6] };
export const TRAPS = [1, 2, 3];
export const TIMERS = [0, 60, 90, 120, 180];
export const DUO_MINUTES = [4, 6, 9, 12];
export const DUO_PENALTY = 20000;

export const other = (team) => 1 - team;

export function cleanSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const packs = Array.isArray(s.packs) ? [...new Set(s.packs)].filter((p) => Object.hasOwn(PACKS, p)) : [];
  return {
    mode: s.mode === 'duo' ? 'duo' : 'teams',
    size: SIZES[s.size] ? Number(s.size) : 25,
    traps: TRAPS.includes(s.traps) ? s.traps : 1,
    timer: TIMERS.includes(s.timer) ? s.timer : 0,
    minutes: DUO_MINUTES.includes(s.minutes) ? s.minutes : 9,
    packs: packs.length ? packs : ['normal'],
    rotate: s.rotate !== false,
    watchKey: s.watchKey === true,
    joinIn: s.joinIn !== false,
  };
}

function drawWords(settings, used) {
  const pool = poolOf(settings.packs);
  let fresh = pool.filter((w) => !used.has(w));
  if (fresh.length < settings.size) {
    pool.forEach((w) => used.delete(w));
    fresh = pool;
  }
  // No two words on one board where one contains the other (Hahn, Wasserhahn).
  const words = [];
  for (const w of shuffle(fresh)) {
    const a = norm(w);
    if (words.some((x) => { const b = norm(x); return a.includes(b) || b.includes(a); })) continue;
    words.push(w);
    if (words.length === settings.size) break;
  }
  words.forEach((w) => used.add(w));
  return words;
}

export function newGame(settings, start, coop, used) {
  const words = drawWords(settings, used);
  const count = words.length;
  const [cols, rows] = SIZES[count];
  const g = {
    mode: settings.mode, cols, rows, words, key: null, keys: null, tried: null,
    shown: words.map(() => false), phase: 'clue', team: start, step: 1, clue: null, guessed: 0, allowed: 0,
    log: [], winner: null, won: null, reason: '', coop, home: start, note: '', last: null,
  };
  if (settings.mode === 'duo') {
    const each = Math.round(count * 0.36);
    const both = Math.round(count * 0.12);
    const at = shuffle(words.map((_, i) => i));
    g.keys = [0, 1].map((side) => {
      const own = new Set([...at.slice(0, both), ...at.slice(both + side * (each - both), both + (side + 1) * (each - both))]);
      const free = shuffle(at.filter((i) => !own.has(i)));
      const traps = new Set(free.slice(0, settings.traps));
      return words.map((_, i) => (own.has(i) ? AGENT : traps.has(i) ? TRAP : NEUTRAL));
    });
    g.tried = [words.map(() => false), words.map(() => false)];
    return g;
  }
  const first = Math.floor(count / 3) + 1;
  const key = [];
  for (let i = 0; i < first; i++) key.push(start);
  for (let i = 0; i < first - 1; i++) key.push(other(start));
  for (let i = 0; i < settings.traps; i++) key.push(TRAP);
  while (key.length < count) key.push(NEUTRAL);
  g.key = shuffle(key);
  return g;
}

export const norm = (s) => s.toLocaleLowerCase('de-DE').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');

/** Returns an error text, or null when the word may be used as a clue. */
export function clueError(word, words, shown) {
  if (word.length < 2) return 'Der Hinweis ist zu kurz';
  if (word.length > 24) return 'Der Hinweis ist zu lang';
  if (!/^\p{L}+(-\p{L}+)*$/u.test(word)) return 'Nur ein Wort, ohne Leerzeichen und Ziffern';
  const c = norm(word);
  for (let i = 0; i < words.length; i++) {
    if (shown[i]) continue;
    const b = norm(words[i]);
    const [short, long] = c.length <= b.length ? [c, b] : [b, c];
    if (short === long || (short.length >= 3 && (long.startsWith(short) || long.endsWith(short)))) {
      return `Zu nah am Wort „${words[i]}“ auf dem Tisch`;
    }
  }
  return null;
}

export const keyOf = (g, team) => (g.mode === 'duo' ? g.keys[team] : g.key);
const mineKind = (g, team) => (g.mode === 'duo' ? AGENT : team);

/** Words the side `team` still has to give clues for. */
export const remainingOf = (g, team) => {
  const key = keyOf(g, team);
  const kind = mineKind(g, team);
  return key.reduce((n, k, i) => n + (k === kind && !g.shown[i] ? 1 : 0), 0);
};
export const duoLeft = (g) => g.words.reduce((n, _, i) => n + (!g.shown[i] && (g.keys[0][i] === AGENT || g.keys[1][i] === AGENT) ? 1 : 0), 0);

/** Who guesses: the own team, in duo the other side. */
export const guesserOf = (g) => (g.mode === 'duo' ? other(g.team) : g.team);
export const canReveal = (g, i) => Number.isInteger(i) && i >= 0 && i < g.words.length && !g.shown[i] && !(g.tried && g.tried[g.team][i]);

function finish(g, winner, reason) {
  g.phase = 'over';
  if (g.mode === 'duo') g.won = winner;
  else g.winner = winner;
  g.reason = reason;
  g.step++;
  return true;
}
export const timeUp = (g) => finish(g, false, 'time');

function checkCleared(g) {
  if (g.mode === 'duo') return duoLeft(g) === 0 && finish(g, true, 'all');
  for (const t of [g.team, other(g.team)]) if (remainingOf(g, t) === 0) return finish(g, t, 'all');
  return false;
}

export function endTurn(g, note) {
  g.note = note;
  g.clue = null;
  g.guessed = 0;
  g.allowed = 0;
  if (g.coop) {
    // The automatic opponent turns over one of its own cards after every turn.
    const rival = other(g.team);
    const open = g.key.map((k, i) => (k === rival && !g.shown[i] ? i : -1)).filter((i) => i >= 0);
    if (open.length) {
      const i = open[Math.floor(Math.random() * open.length)];
      g.shown[i] = true;
      g.last = { i, k: rival, team: g.team, auto: true };
      g.note = `${note}. Die Automatik deckt „${g.words[i]}“ auf`;
      g.log.push({ team: rival, auto: true, word: '', num: 0, picks: [{ w: g.words[i], k: rival }] });
    }
    if (checkCleared(g)) return;
  } else if (g.mode !== 'duo' || remainingOf(g, other(g.team)) > 0) {
    g.team = other(g.team);
  }
  g.phase = 'clue';
  g.step++;
}

export function giveClue(g, word, num) {
  g.clue = { word, num };
  g.allowed = g.mode === 'duo' ? 99 : num > 0 ? num + 1 : 99;
  g.guessed = 0;
  g.phase = 'guess';
  g.step++;
  g.note = '';
  g.log.push({ team: g.team, word, num, picks: [] });
}

/** Returns the kind that was turned over. */
export function reveal(g, i, who) {
  const k = keyOf(g, g.team)[i];
  const hit = k === mineKind(g, g.team);
  const duo = g.mode === 'duo';
  g.guessed++;
  g.last = { i, k, team: g.team, hit };
  g.log[g.log.length - 1]?.picks.push({ w: g.words[i], k });
  const what = hit ? 'ein Treffer' : k === NEUTRAL ? 'nur ein Passant' : k === TRAP ? 'die Falle' : 'vom anderen Team';
  const note = `${who ? `${who}: ` : ''}„${g.words[i]}“ ist ${what}`;
  g.note = note;
  if (duo && k === NEUTRAL) g.tried[g.team][i] = true;
  else g.shown[i] = true;
  if (k === TRAP) finish(g, duo ? false : other(g.team), 'trap');
  else if (checkCleared(g)) return k;
  else if (!hit) endTurn(g, note);
  else if (g.guessed >= g.allowed) endTurn(g, `${note}. Alle Versuche genutzt`);
  else if (duo && remainingOf(g, g.team) === 0) endTurn(g, note);
  return k;
}
