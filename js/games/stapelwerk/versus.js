// Stapelwerk online match. Every player simulates their own field. The host owns the match: seed, countdown,
// eliminations, winner and where garbage goes. Attack totals and garbage are numbered, so messages lost during a
// short disconnect are made up afterwards.
import { COLS, decodeGrid, whole } from './sim.js';

const VS = { SYNC: 'tv.sync', STATE: 'tv.state', SNAP: 'tv.snap', GARBAGE: 'tv.garbage' };
const VS_MAX = 6;
export const VS_COUNT_SEC = 3;
const VS_GATHER_SEC = 6; // longest wait for everyone to load before the countdown
const VS_AWAY_SEC = 10; // disconnected this long: out
const VS_SILENT_SEC = 15; // no board update this long: out
export const VS_LEVEL_SEC = 30; // gravity rises with time, so a match always ends
const VS_REFRESH_SEC = 2; // host repeats state and unconfirmed garbage in case something was dropped
export const validGarbage = (n, hole) => Number.isInteger(n) && n > 0 && n <= 40 && Number.isInteger(hole) && hole >= 0 && hole < COLS;

/**
 * Match bookkeeping on top of `net`. hooks: onMatch(restoreSnapshot|null) a new match began,
 * onPhase() match state changed, onGarbage(entry), snapshot() of the local board.
 */
export function createVersus(net, hooks) {
  let match = null; // { m, seed, phase: 'gather'|'count'|'playing'|'done', players, winner }
  const boards = new Map(); // id -> { grid, lines }
  const recs = new Map(); // host only: per-player bookkeeping
  const connected = new Map();
  let phaseTime = 0;
  let syncWait = 0;
  let sinceSend = 0;
  let dirty = false;
  let refreshWait = 0;
  for (const p of net.players()) connected.set(p.id, p.connected);

  const hostId = () => net.players().find((p) => p.isHost)?.id;
  const player = (id) => match?.players.find((p) => p.id === id);
  const me = () => player(net.selfId);

  // A state addressed to one player always carries `you`: their last known board, or null.
  function publish(toId) {
    net.send(VS.STATE, toId ? { ...match, you: recs.get(toId)?.snap ?? null } : match, toId);
  }

  const freshRecord = () => ({ atk: 0, seq: 0, log: [], turn: 0, silent: 0, away: 0, ready: false, snap: null });

  function roster() {
    return net.players().filter((p) => p.connected).slice(0, VS_MAX)
      .map((p) => ({ id: p.id, name: String(p.name).slice(0, 16), alive: true, place: 0 }));
  }

  function newMatch() {
    if (!net.isHost) return;
    const [m, seed] = crypto.getRandomValues(new Uint32Array(2));
    match = { m, seed, phase: 'gather', winner: null, players: roster() };
    phaseTime = 0;
    boards.clear();
    recs.clear();
    for (const p of match.players) recs.set(p.id, freshRecord());
    publish();
    hooks.onMatch(null);
  }

  function setPhase(phase) {
    match.phase = phase;
    phaseTime = 0;
    publish();
    hooks.onPhase();
  }

  function eliminate(id) {
    const p = player(id);
    if (!p?.alive || match.phase === 'done') return;
    p.alive = false;
    const left = match.players.filter((q) => q.alive);
    p.place = left.length + 1;
    if (left.length <= 1) {
      match.winner = left[0]?.id ?? id;
      (left[0] ?? p).place = 1;
      setPhase('done');
    } else {
      publish();
      hooks.onPhase();
    }
  }

  function deliver(toId, entry) {
    if (toId === net.selfId) hooks.onGarbage(entry);
    else net.send(VS.GARBAGE, entry, toId);
  }

  function sendGarbage(fromId, n) {
    const rivals = match.players.filter((p) => p.alive && p.id !== fromId);
    const rec = recs.get(fromId);
    if (!rivals.length) return;
    const target = rivals[rec.turn++ % rivals.length].id;
    const other = recs.get(target);
    const entry = { m: match.m, seq: ++other.seq, n, hole: Math.floor(Math.random() * COLS), from: fromId };
    other.log.push(entry);
    deliver(target, entry);
  }

  function hostReport(id, snap) {
    const rec = recs.get(id);
    if (!rec || snap.m !== match.m) return;
    rec.silent = 0;
    rec.ready = true;
    rec.snap = snap;
    const total = whole(snap.atk, 100000);
    if (total > rec.atk) {
      const n = Math.min(30, total - rec.atk);
      rec.atk = total;
      if (match.phase === 'playing' && player(id)?.alive) sendGarbage(id, n);
    }
    if (snap.dead && (match.phase === 'playing' || match.phase === 'count')) eliminate(id);
  }

  function resend(id) {
    const rec = recs.get(id);
    if (!rec) return;
    const seen = whole(rec.snap?.gseq, 1e9);
    for (const entry of rec.log) if (entry.seq > seen) net.send(VS.GARBAGE, entry, id);
  }

  function report() {
    if (!match || !me()) return;
    const snap = { ...hooks.snapshot(), m: match.m };
    sinceSend = 0;
    dirty = false;
    net.send(VS.SNAP, snap);
    if (net.isHost) hostReport(net.selfId, snap);
  }

  const offs = [
    net.on(VS.SYNC, (data, from) => {
      if (!net.isHost || !match) return;
      const rec = recs.get(from);
      if (data?.m === match.m && !data.fresh) {
        if (rec) rec.ready = true;
        return;
      }
      publish(from);
      for (const [id, board] of boards) net.send(VS.SNAP, { m: match.m, relay: id, ...board }, from);
    }),
    net.on(VS.STATE, (data, from) => {
      if (net.isHost || from !== hostId() || !data || !Array.isArray(data.players)) return;
      const { you, ...state } = data;
      // After a reload, wait for the addressed answer so the old board is not thrown away.
      if (!match && state.phase !== 'gather' && !('you' in data)) return;
      state.players = state.players.slice(0, VS_MAX).map((p) => ({
        id: String(p?.id), name: String(p?.name).slice(0, 16), alive: Boolean(p?.alive), place: whole(p?.place, VS_MAX),
      }));
      const isNew = match?.m !== state.m;
      match = state;
      if (isNew) {
        boards.clear();
        hooks.onMatch(you && you.m === state.m ? you : null);
        net.send(VS.SYNC, { m: state.m }); // loaded and ready
      } else {
        hooks.onPhase();
      }
    }),
    net.on(VS.SNAP, (data, from) => {
      if (!match || data?.m !== match.m) return;
      // The host may pass on the last board of another player to someone who just (re)joined.
      const id = data.relay && from === hostId() ? data.relay : from;
      if (!player(id) || id === net.selfId) return;
      if (decodeGrid(data.grid)) boards.set(id, { grid: data.grid, lines: whole(data.lines, 99999) });
      if (net.isHost) hostReport(from, data);
    }),
    net.on(VS.GARBAGE, (data, from) => {
      if (from === hostId() && match && data?.m === match.m) hooks.onGarbage(data);
    }),
    net.onPlayers((list) => {
      for (const p of list) {
        const was = connected.get(p.id);
        connected.set(p.id, p.connected);
        // Someone is back: give them the current state and whatever garbage they missed.
        if (net.isHost && match && p.connected && was === false) {
          publish(p.id);
          resend(p.id);
        }
      }
    }),
  ];

  function step(dt) {
    if (!match) {
      syncWait -= dt;
      if (!net.isHost && syncWait <= 0) {
        syncWait = 1;
        net.send(VS.SYNC, { fresh: true });
      }
      return;
    }
    sinceSend += dt;
    if (me() && ((dirty && sinceSend > 0.15) || sinceSend > 1.5)) report();
    if (!net.isHost) return;

    phaseTime += dt;
    refreshWait += dt;
    if (refreshWait >= VS_REFRESH_SEC) {
      refreshWait = 0;
      publish();
      for (const p of match.players) if (p.id !== net.selfId) resend(p.id);
    }
    if (match.phase === 'gather') {
      // Keep the line-up current until the countdown starts.
      const next = roster();
      if (next.map((p) => p.id).join() !== match.players.map((p) => p.id).join()) {
        match.players = next;
        for (const p of next) if (!recs.has(p.id)) recs.set(p.id, freshRecord());
        publish();
        hooks.onPhase();
      }
      const ready = next.every((p) => p.id === net.selfId || recs.get(p.id).ready);
      if (next.length >= 2 && (ready || phaseTime > VS_GATHER_SEC)) setPhase('count');
    } else if (match.phase === 'count') {
      if (phaseTime >= VS_COUNT_SEC) setPhase('playing');
    } else if (match.phase === 'playing') {
      const present = new Map(net.players().map((p) => [p.id, p.connected]));
      for (const p of match.players) {
        if (!p.alive || p.id === net.selfId) continue;
        const rec = recs.get(p.id);
        rec.silent += dt;
        rec.away = present.get(p.id) ? 0 : rec.away + dt;
        if (!present.has(p.id) || rec.away > VS_AWAY_SEC || rec.silent > VS_SILENT_SEC) eliminate(p.id);
      }
    }
  }

  return {
    get match() {
      return match;
    },
    boards,
    me,
    newMatch,
    report,
    step,
    changed() {
      dirty = true;
    },
    destroy() {
      for (const off of offs) off();
    },
  };
}
