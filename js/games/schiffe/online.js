// Schiffe versenken online. Nobody ever sends a line-up before the game is over, not even to the host:
//   1. The host announces game id, rules and starter. Both place their ships and send sha256(salt | line-up).
//   2. The attacker sends an action. The defender judges it with its own fleet and writes the log entry, so
//      every entry has exactly one author and the logs of both sides can never contradict, only lag behind.
//   3. When the match is over both reveal salt and line-up; each side checks promise and all reports.
// Everything is kept in sessionStorage, so either side can reload and catches up by exchanging log lengths.
import { applyEntry, cleanRules, commitment, configFromRules, createMatch, actionError, evaluate, newSalt, validFleet, verifyReveal } from './rules.js';

const RESEND = 2500;
const LATE = 8000; // grace on top of the time limit before the defender passes for a silent player

export function createOnline({ net, onGame, onEntry, onUpdate, storage = globalThis.sessionStorage, now = () => Date.now() }) {
  const me = net.isHost ? 0 : 1;
  const foe = 1 - me;
  const key = `schiffe_${net.code || 'raum'}`;
  const blank = () => ({ g: null, rules: null, starter: 0, ships: null, draft: null, salt: null, hashes: [null, null], end: null, reveals: [null, null], again: [false, false] });
  let s = blank();
  let match = null;
  let cfg = null;
  let pending = null; // { a, n, at }
  let askedAt = 0;
  let entryAt = now();
  let awayAt = 0;
  const off = [];

  const foePlayer = () => {
    const list = net.players().filter((p) => p.id !== net.selfId);
    return me ? list.find((p) => p.isHost) : list.find((p) => p.connected) || list[0];
  };
  const over = () => match?.over || s.end;

  function save() {
    try {
      storage.setItem(key, JSON.stringify({ self: net.selfId, ...s, log: match?.log ?? null }));
    } catch { /* without storage a reload means a new game */ }
  }

  function send(type, data) {
    const to = foePlayer()?.id;
    if (to) net.send(type, data, to);
  }

  function sendState(ask = false) {
    if (ask) askedAt = now();
    const data = { g: s.g, h: s.hashes[me], n: match?.log.length ?? 0, end: s.end, again: s.again[me], ask };
    if (!me && s.g) Object.assign(data, { rules: s.rules, starter: s.starter });
    if (over() && s.ships) data.reveal = { ships: s.ships, salt: s.salt };
    send('sv:state', data);
  }

  const sendLog = (from) => send('sv:log', { g: s.g, from, entries: match.log.slice(from) });

  function open(state, log = null) {
    s = state;
    cfg = configFromRules(s.rules);
    match = s.hashes[0] && s.hashes[1] ? createMatch(cfg, s.starter, log ?? []) : null;
    pending = null;
    entryAt = now();
    save();
    onGame();
  }

  function begin() {
    if (match || !s.hashes[0] || !s.hashes[1]) return;
    match = createMatch(cfg, s.starter);
    entryAt = now();
    save();
    onUpdate('begin');
  }

  function append(entry) {
    if (!applyEntry(match, entry)) return false;
    entryAt = now();
    pending = null;
    save();
    if (entry.by === foe) sendLog(match.log.length - 1); // written here, so the other side needs it
    if (match.over) sendState();
    onEntry(entry);
    return true;
  }

  function judge(action) {
    append(evaluate(match, action, s.ships));
  }

  function newGame(rules, starter = Math.random() < 0.5 ? 0 : 1) {
    if (me) return;
    open({ ...blank(), g: newSalt().slice(0, 12), rules: cleanRules(rules), starter });
    sendState();
  }

  function checkReveal() {
    const r = s.reveals[foe];
    return r ? verifyReveal(match, foe, s.hashes[foe], r) : null;
  }

  off.push(net.on('sv:state', (m, from) => {
    if (!m || typeof m !== 'object' || from !== foePlayer()?.id) return;
    if (m.g !== s.g) {
      if (!me) return void (s.g && sendState());
      if (typeof m.g !== 'string') {
        if (s.g) {
          s = blank();
          match = null;
          save();
          onGame();
        }
        return;
      }
      open({ ...blank(), g: m.g, rules: cleanRules(m.rules), starter: m.starter === 1 ? 1 : 0 });
      sendState();
    }
    if (!s.g) return;
    if (typeof m.h === 'string') {
      if (!s.hashes[foe]) {
        s.hashes[foe] = m.h; // the first promise counts, a later one is ignored
        save();
        onUpdate('ready');
        begin();
      }
    } else if (s.hashes[foe] && !me) {
      newGame(s.rules, s.starter); // the guest lost its line-up (new tab): both place again
      onUpdate('lost');
      return;
    }
    if (match) {
      if (m.n < match.log.length) sendLog(m.n);
      else if (m.n > match.log.length && !m.ask) sendState(true);
    }
    if (m.end && !over() && (m.end.winner === 0 || m.end.winner === 1)) {
      // Giving up is only believed from the player who loses by it.
      if (m.end.reason === 'left' || m.end.winner === me) {
        s.end = { winner: m.end.winner, reason: m.end.reason === 'left' ? 'left' : 'resign' };
        save();
        onUpdate('end');
        sendState();
      }
    }
    if (m.reveal && over() && match && m.n === match.log.length && !s.reveals[foe]) {
      s.reveals[foe] = { ships: m.reveal.ships, salt: m.reveal.salt };
      save();
      onUpdate('reveal');
    }
    if (over() && Boolean(m.again) !== s.again[foe]) {
      s.again[foe] = Boolean(m.again);
      onUpdate('again');
      rematch();
    }
    if (m.ask) sendState();
  }));

  off.push(net.on('sv:act', (m, from) => {
    if (from !== foePlayer()?.id || !match || m?.g !== s.g || !m.a) return;
    if (m.n < match.log.length) return void sendLog(m.n);
    const { t, c, line, i } = m.a;
    const action = { by: foe, t, ...(c !== undefined && { c }), ...(t === 'torpedo' && { line, i }) };
    if (over() || m.n > match.log.length || actionError(match, action)) return void sendState();
    judge(action);
  }));

  off.push(net.on('sv:log', (m, from) => {
    if (from !== foePlayer()?.id || !match || m?.g !== s.g || !Array.isArray(m.entries)) return;
    m.entries.forEach((entry, k) => {
      if (m.from + k !== match.log.length || !entry) return;
      if (entry.by === me) append(entry); // entries about the own fleet are only ever written here
    });
    if (m.from > match.log.length) sendState(true);
  }));

  off.push(net.onPlayers(() => {
    const there = Boolean(foePlayer()?.connected);
    if (there && awayAt) {
      awayAt = 0;
      entryAt = now();
      sendState(true);
    } else if (!there && !awayAt) awayAt = now();
    onUpdate('players');
  }));

  function rematch() {
    if (!me && s.again[0] && s.again[1]) newGame(s.rules, 1 - (over()?.winner ?? 0));
  }

  const timer = setInterval(() => {
    const t = now();
    if (awayAt) return;
    if (pending && t - pending.at > RESEND) {
      pending.at = t;
      send('sv:act', { g: s.g, n: pending.n, a: pending.a });
    }
    const calm = match && !over();
    if (calm && cfg.time && match.turn === foe && t - entryAt > cfg.time * 1000 + LATE) judge({ by: foe, t: 'pass' });
    const waiting = (me && !s.g) || (s.hashes[me] && !match) || (over() && (!s.reveals[foe] || s.again[me]));
    if ((waiting && t - askedAt > 4000) || (s.g && !s.hashes[foe] && t - askedAt > 9000) || (calm && t - askedAt > 15000 && t - entryAt > 15000)) sendState(true);
  }, 1000);

  const api = {
    me,
    get state() { return s; },
    get match() { return match; },
    get cfg() { return cfg; },
    get over() { return over(); },
    get pending() { return Boolean(pending); },
    get awayFor() { return awayAt ? now() - awayAt : 0; },
    foeName: () => foePlayer()?.name || (me ? 'Host' : 'Gast'),
    myName: () => net.players().find((p) => p.id === net.selfId)?.name || 'Du',
    newGame,
    checkReveal,
    draft(ships) {
      s.draft = ships;
      save();
    },
    ready(ships) {
      if (s.hashes[me] || !validFleet(cfg, me, ships)) return;
      Object.assign(s, { ships, draft: null, salt: newSalt() });
      s.hashes[me] = commitment(ships, s.salt);
      save();
      sendState();
      onUpdate('ready');
      begin();
    },
    act(action) {
      if (!match || over() || pending || actionError(match, action)) return false;
      pending = { a: action, n: match.log.length, at: now() };
      send('sv:act', { g: s.g, n: pending.n, a: action });
      return true;
    },
    finish(reason) {
      if (!match || over()) return;
      s.end = { winner: reason === 'left' ? me : foe, reason };
      save();
      sendState();
      onUpdate('end');
    },
    again() {
      if (!over()) return;
      s.again[me] = true;
      sendState();
      onUpdate('again');
      rematch();
    },
    destroy() {
      clearInterval(timer);
      off.forEach((fn) => fn());
      try { storage.removeItem(key); } catch { /* nothing stored */ }
    },
  };

  let old = null;
  try { old = JSON.parse(storage.getItem(key)); } catch { /* start fresh */ }
  if (old?.g && old.self === net.selfId && old.rules) {
    const { self, log, ...rest } = old;
    queueMicrotask(() => {
      open({ ...blank(), ...rest }, log);
      sendState(true);
    });
  } else queueMicrotask(() => { onGame(); sendState(true); });
  if (!foePlayer()?.connected) awayAt = now();
  return api;
}
