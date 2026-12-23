// Caption Clash: rules and table of the host. No DOM in here. Everything in G is plain JSON, so the table survives a
// reload of the host's tab; photos are never part of it.
import { GONE, TEMPLATES, clampPos, fieldsOf, isOwn, isTemplate } from './render.js';
import { PROMPTS } from './prompts.js';
import { shuffle } from '../party/kit.js';

export const TEXT_MAX = 90;
export const PHOTOS_EACH = 4;
export const PHOTOS_ALL = 30;
export const HAND = 6;
export const MODES = ['solo', 'same', 'line', 'chill'];
export const ROUNDS = [2, 3, 5, 8];
export const TIMES = [45, 60, 90, 120, 180];
export const REDRAWS = [0, 1, 2, 5];
export const POINTS = [0, 50, 100, 100]; // three levels and the joker, which adds a fixed bonus on top
export const JOKER = 50;
export const TIP = 50;
const RATE_MS = 20000;
const VERDICT_MS = 5200;
const LOOK_MS = 6500;
const GALLERY_MS = 30000;
const BOARD_MS = 14000;
const COLLECT_MS = 1600;

export const cleanText = (v) => String(v ?? '')
  .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').slice(0, TEXT_MAX);

export function cleanSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const one = (list, v, d) => (list.includes(v) ? v : d);
  return {
    mode: one(MODES, s.mode, 'solo'), rounds: one(ROUNDS, s.rounds, 3), time: one(TIMES, s.time, 90),
    redraws: one(REDRAWS, s.redraws, 2), rate: one(['steps', 'fav'], s.rate, 'steps'), own: one(['off', 'mix', 'first'], s.own, 'mix'),
  };
}
const rid = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');

export function createHost({ players, onChange, onYou, lang, settings, saved }) {
  const G = {
    gid: '', phase: 'lobby', settings: cleanSettings(settings), round: 0, left: 0, roster: [], prompt: '', hands: {}, used: [], lines: [],
    entries: [], at: 0, favs: {}, jokers: [], album: [], pics: [], duo: false, pot: 0, potMax: 0, ...(saved || {}),
  };
  if (saved) G.settings = cleanSettings(saved.settings);

  const here = (id) => players().some((p) => p.id === id && p.connected !== false);
  const connected = () => players().filter((p) => p.connected !== false);
  const entryOf = (id) => G.roster.find((r) => r.id === id);
  const inRound = () => G.roster.filter((r) => r.in);
  const chill = () => G.settings.mode === 'chill';
  const isLine = () => G.settings.mode === 'line';
  const fav = () => G.settings.rate === 'fav' && !G.duo;
  const current = () => G.entries[G.at];
  const publish = (flush) => onChange(Boolean(flush));
  /** 0 = no clock: the host moves on. */
  const clock = (ms) => { G.left = chill() ? 0 : ms; };

  /* ---------- views */

  const bare = (e) => ({ id: e.id, pic: e.pic, tx: e.tx, pos: e.pos, line: e.line });
  const open = (e) => ({ ...bare(e), by: e.by, pts: e.pts, tally: e.tally, tipHit: e.tipHit });

  function voters(e) { return inRound().filter((r) => r.id !== e.by && here(r.id)).map((r) => r.id); }
  const makers = () => G.entries.map((e) => e.by);

  /** What everybody may know. Authors only appear once a meme has been rated. */
  function view() {
    for (const r of G.roster) { const p = players().find((x) => x.id === r.id); if (p) r.name = String(p.name).slice(0, 24); }
    const e = current();
    const list = G.roster.map((r) => ({ id: r.id, name: r.name, total: r.total, delta: r.delta || 0, in: r.in, on: here(r.id), done: G.phase === 'write' || G.phase === 'collect' ? Boolean(G.hands[r.id]?.done) : false }));
    for (const p of players()) if (!entryOf(p.id)) list.push({ id: p.id, name: String(p.name).slice(0, 24), total: 0, delta: 0, in: false, on: p.connected !== false, done: false });
    return {
      gid: G.gid, phase: G.phase, settings: G.settings, round: G.round, rounds: G.settings.rounds, left: Math.max(0, Math.round(G.left)), timed: G.left > 0,
      roster: list, prompt: G.prompt, duo: G.duo, pot: G.pot, potMax: G.potMax, pics: G.pics, at: G.at, count: G.entries.length, fav: fav(),
      entry: e && G.phase === 'show' ? bare(e) : e && G.phase === 'verdict' ? open(e) : null,
      votes: e && G.phase === 'show' ? voters(e).filter((id) => e.votes[id] !== undefined).length : G.phase === 'gallery' ? Object.keys(G.favs).filter(here).length : 0,
      need: e && G.phase === 'show' ? voters(e).length : G.phase === 'gallery' ? favVoters().length : 0,
      entries: G.phase === 'gallery' ? G.entries.map(bare) : G.phase === 'board' ? ranked(G.entries).map(open) : [],
    };
  }

  /** What only this person may know. */
  function you(id) {
    const e = G.phase === 'show' ? current() : null;
    return {
      gid: G.gid, round: G.round, ph: G.phase, hand: ['write', 'collect'].includes(G.phase) ? G.hands[id] || null : null,
      mine: ['show', 'gallery'].includes(G.phase) ? G.entries.filter((x) => x.by === id).map((x) => x.id) : [],
      vote: e ? e.votes[id] ?? null : null, at: G.at, tip: e && e.by === id ? e.tip ?? null : null, fav: G.favs[id] || null, joker: !G.jokers.includes(id),
    };
  }
  const tellAll = () => { for (const p of connected()) onYou(p.id, you(p.id)); };

  /* ---------- pictures */

  /** Deals n pictures; photos of the players come first or mixed in, preferably not one's own. */
  function deal(n, id, block = []) {
    const out = [];
    const { own } = G.settings;
    for (let i = 0; i < n; i++) {
      const free = (list) => list.filter((x) => !out.includes(x) && !block.includes(x));
      const fresh = (list) => free(list).filter((x) => !G.used.includes(x));
      const photos = own === 'off' ? [] : fresh(G.pics.map((p) => p.id));
      const others = photos.filter((x) => G.pics.find((p) => p.id === x).by !== id);
      let pool = [];
      if (photos.length && (own === 'first' || Math.random() < 0.5)) pool = others.length ? others : photos;
      if (!pool.length) pool = fresh(TEMPLATES.map((x) => x.id));
      if (!pool.length) { G.used = G.used.filter((x) => isOwn(x)); pool = free(TEMPLATES.map((x) => x.id)); }
      const pic = pool[Math.floor(Math.random() * pool.length)];
      out.push(pic);
      G.used.push(pic);
    }
    return out;
  }

  function dropPic(id) {
    if (!G.pics.some((p) => p.id === id)) return;
    G.pics = G.pics.filter((p) => p.id !== id);
    for (const e of [...G.entries, ...G.album]) if (e.pic === id) e.pic = GONE;
    const same = G.settings.mode === 'same' ? deal(1)[0] : null;
    for (const [pid, h] of Object.entries(G.hands)) {
      const i = h.pics.indexOf(id);
      if (i < 0) continue;
      h.pics[i] = same || deal(1, pid, h.pics)[0];
      if (!isLine() || h.sel === i) { h.pos = []; h.done = false; }
      h.lost = (h.lost || 0) + 1; // the player keeps the text and is told
      if (['write', 'collect'].includes(G.phase)) onYou(pid, you(pid));
    }
    publish(true);
  }
  function addPic(id, by) {
    if (!isOwn(id) || !here(by) || G.pics.some((p) => p.id === id) || G.pics.length >= PHOTOS_ALL || G.pics.filter((p) => p.by === by).length >= PHOTOS_EACH) return false;
    G.pics.push({ id, by });
    publish();
    return true;
  }

  /* ---------- flow */

  const canStart = () => connected().length >= 2;

  function start() {
    if (!['lobby', 'final'].includes(G.phase) || !canStart()) return;
    Object.assign(G, { gid: rid(), round: 0, roster: [], jokers: [], album: [], pot: 0, potMax: 0, duo: connected().length === 2 });
    if (G.used.length > 40) G.used = [];
    nextRound();
  }

  function nextRound() {
    G.round += 1;
    for (const r of G.roster) { r.in = false; r.delta = 0; }
    for (const p of connected()) {
      let r = entryOf(p.id);
      if (!r) G.roster.push((r = { id: p.id, name: String(p.name).slice(0, 24), total: 0, delta: 0 }));
      r.in = true;
    }
    if (inRound().length > 2) G.duo = false;
    Object.assign(G, { entries: [], at: 0, favs: {}, hands: {}, prompt: '' });
    if (isLine()) {
      const l = lang() === 'en' ? 1 : 0;
      let pool = PROMPTS.map((_, i) => i).filter((i) => !G.lines.includes(i));
      if (!pool.length) { G.lines = []; pool = PROMPTS.map((_, i) => i); }
      const i = pool[Math.floor(Math.random() * pool.length)];
      G.lines.push(i);
      G.prompt = PROMPTS[i][l];
    }
    const same = G.settings.mode === 'same' ? deal(1)[0] : null;
    for (const r of inRound()) {
      G.hands[r.id] = { pics: same ? [same] : deal(isLine() ? HAND : 1, r.id), redraws: same ? 0 : chill() ? 9 : G.settings.redraws, sel: isLine() ? -1 : 0, tx: [], pos: [], done: false };
    }
    G.phase = 'write';
    clock(G.settings.time * 1000);
    publish(true);
    tellAll();
  }

  /** Text, place and choice of a person; `final` hands it in, a later draft with final=false takes it back. */
  function draft(id, d) {
    const h = G.hands[id];
    if (!h || !['write', 'collect'].includes(G.phase) || !entryOf(id)?.in) return;
    if (isLine()) {
      const sel = h.pics.indexOf(d.pic);
      if (sel >= 0) h.sel = sel;
    } else if (d.pic !== h.pics[0]) return; // written for a picture that has been swapped since
    const pic = h.pics[h.sel];
    if (pic) {
      const f = fieldsOf(pic, isLine());
      h.tx = isLine() ? [] : f.map((_, i) => cleanText(Array.isArray(d.tx) ? d.tx[i] : ''));
      h.pos = f.map((x, i) => { const q = Array.isArray(d.pos) ? d.pos[i] : null; return Array.isArray(q) && q.length === 2 && q.every(Number.isFinite) ? clampPos(x, q[0], q[1]) : null; });
    }
    const was = h.done;
    const full = isLine() ? h.sel >= 0 : h.tx.some((x) => x.trim());
    h.done = d.final === true && full;
    if (h.done !== was) publish();
    if (d.end === true) h.end = true;
    check();
  }
  function redraw(id) {
    const h = G.hands[id];
    if (!h || G.phase !== 'write' || h.redraws < 1 || h.done || G.settings.mode === 'same') return;
    if (!chill()) h.redraws -= 1;
    Object.assign(h, { pics: deal(h.pics.length, id, h.pics), sel: isLine() ? -1 : 0, tx: [], pos: [] });
    onYou(id, you(id));
    publish();
  }

  function endWriting() {
    if (G.phase !== 'write') return;
    G.phase = 'collect';
    G.left = COLLECT_MS;
    publish(true);
    check();
  }
  function startShow() {
    const list = [];
    for (const r of inRound()) {
      const h = G.hands[r.id];
      const pic = h?.pics[h.sel];
      if (!pic || (!isLine() && !h.tx.some((x) => x.trim()))) continue;
      list.push({ id: rid(), by: r.id, pic, tx: isLine() ? [G.prompt] : h.tx.map((x) => x.trim()), pos: h.pos, line: isLine(), votes: {}, pts: 0 });
    }
    G.entries = shuffle(list);
    G.at = 0;
    if (!list.length) return toBoard();
    showEntry();
  }
  function showEntry() {
    G.phase = 'show';
    clock(fav() ? LOOK_MS : RATE_MS);
    G.closing = false;
    publish(true);
    tellAll();
  }

  function vote(id, d) {
    const e = current();
    if (G.phase !== 'show' || fav() || !e || d.id !== e.id || !entryOf(id)?.in) return;
    if (id === e.by) {
      if (G.duo && [0, 1, 2].includes(d.tip)) { e.tip = d.tip; onYou(id, you(id)); check(); }
      return; // nobody rates their own meme
    }
    if (![0, 1, 2, 3].includes(d.v) || (d.v === 3 && G.jokers.includes(id))) return;
    e.votes[id] = d.v;
    onYou(id, you(id));
    publish();
    check();
  }

  function verdict() {
    const e = current();
    const votes = Object.values(e.votes);
    const jokers = Object.keys(e.votes).filter((id) => e.votes[id] === 3);
    G.jokers.push(...jokers);
    e.tally = [0, 1, 2, 3].map((v) => votes.filter((x) => x === v).length);
    e.pts = votes.length ? Math.round(votes.reduce((a, v) => a + POINTS[v], 0) / votes.length / 5) * 5 + jokers.length * JOKER : 0;
    const r = entryOf(e.by);
    if (G.duo) {
      // Two people play together: a good meme and a right guess about the other's taste both fill one pot.
      e.tipHit = votes.length > 0 && e.tip === Math.min(2, votes[0]);
      const gain = e.pts + (e.tipHit ? TIP : 0);
      G.pot += gain;
      G.potMax += 100 + TIP;
      for (const x of G.roster) { x.total = G.pot; x.delta += gain; }
    } else if (r) { r.total += e.pts; r.delta += e.pts; }
    G.phase = 'verdict';
    clock(VERDICT_MS);
    publish(true);
    tellAll();
  }
  function afterEntry() {
    if (G.at + 1 < G.entries.length) { G.at += 1; return showEntry(); }
    if (fav() && G.entries.length > 1) {
      G.phase = 'gallery';
      G.favs = {};
      clock(GALLERY_MS);
      publish(true);
      tellAll();
      return check();
    }
    return toBoard();
  }

  const favVoters = () => inRound().filter((r) => here(r.id) && G.entries.some((e) => e.by !== r.id)).map((r) => r.id);
  function favourite(id, d) {
    const e = G.entries.find((x) => x.id === d.id);
    if (G.phase !== 'gallery' || !e || e.by === id || !entryOf(id)?.in) return;
    G.favs[id] = { id: e.id, joker: d.joker === true && !G.jokers.includes(id) };
    onYou(id, you(id));
    publish();
    check();
  }

  function toBoard() {
    if (fav()) {
      for (const e of G.entries) {
        const f = Object.entries(G.favs).filter(([, x]) => x.id === e.id);
        const jokers = f.filter(([, x]) => x.joker);
        G.jokers.push(...jokers.map(([id]) => id));
        e.tally = [0, 0, f.length - jokers.length, jokers.length];
        e.pts = f.length * 100 + jokers.length * 100;
        const r = entryOf(e.by);
        if (r) { r.total += e.pts; r.delta += e.pts; }
      }
    }
    for (const e of G.entries) G.album.push({ id: e.id, pic: e.pic, tx: e.tx, pos: e.pos, line: e.line, by: e.by, name: entryOf(e.by)?.name || '', pts: e.pts, n: G.round });
    G.phase = 'board';
    clock(BOARD_MS);
    publish(true);
    tellAll();
  }
  function afterBoard() {
    if (G.round < G.settings.rounds && connected().length >= 2) return nextRound();
    G.phase = 'final';
    G.left = 0;
    G.hands = {};
    publish(true);
  }

  const steps = { write: endWriting, collect: startShow, show: () => (fav() ? afterEntry() : verdict()), verdict: afterEntry, gallery: toBoard, board: afterBoard };
  const next = () => steps[G.phase]?.();

  /** Moves on as soon as nobody who is still here has something left to do. */
  function check() {
    if (G.phase === 'write') {
      const list = inRound().filter((r) => here(r.id));
      if (list.length && list.every((r) => G.hands[r.id]?.done)) startShow();
    } else if (G.phase === 'collect') {
      if (inRound().every((r) => !here(r.id) || G.hands[r.id]?.done || G.hands[r.id]?.end)) startShow();
    } else if (G.phase === 'show' && !fav()) {
      const e = current();
      const v = voters(e);
      const author = G.duo && here(e.by) && e.tip === undefined;
      const all = v.every((id) => e.votes[id] !== undefined) && !author;
      // A short moment to change one's mind, then on. Without any voter left the clock decides alone.
      if (all && v.length && !G.closing) { G.closing = true; G.left = G.left > 0 ? Math.min(G.left, 900) : 900; publish(true); } else if (all && !v.length && G.left <= 0) G.left = 3000;
    } else if (G.phase === 'gallery') {
      const v = favVoters();
      if (v.length && v.every((id) => G.favs[id]) && !G.closing) { G.closing = true; G.left = 1200; publish(true); }
      if (!v.length && G.left <= 0) G.left = 3000;
    }
  }

  return {
    G, view, you, start, canStart, draft, redraw, vote, favourite, next, check, addPic, dropPic, makers,
    tick(dt) {
      if (G.left <= 0 || G.phase === 'lobby' || G.phase === 'final') return;
      G.left -= dt;
      if (G.left <= 0) { G.left = 0; G.closing = false; next(); }
    },
    change(patch) { G.settings = cleanSettings({ ...G.settings, ...patch }); publish(); },
    toLobby() { Object.assign(G, { phase: 'lobby', round: 0, left: 0, hands: {}, entries: [], roster: [], prompt: '', album: [], duo: false }); publish(true); tellAll(); },
  };
}

export const ranked = (list) => [...list].sort((a, b) => b.pts - a.pts);
