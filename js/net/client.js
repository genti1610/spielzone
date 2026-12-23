// Single rooms (#/<game>?room=CODE): room creation, the session and the `net` object games get.
// The per-tab secret lives in sessionStorage, so a reload keeps the same player id and seat.
import { emit, newSecret, openConnection, requestCode, subscribe, transportFor } from './connection.js';

const SEAT_PREFIX = 'spielzone_seat_';
const GIVE_UP_NEVER_JOINED = 5; // attempts
const GIVE_UP_RECONNECTING = 3 * 60 * 1000; // counted while the page is visible

// Reasons after which reconnecting is pointless.
const FINAL_REASONS = new Set(['not-found', 'full', 'host-left', 'expired', 'replaced', 'rate', 'bad']);

const memorySeats = new Map(); // private mode without storage

function readSeat(code) {
  try {
    return sessionStorage.getItem(SEAT_PREFIX + code) || memorySeats.get(code) || null;
  } catch {
    return memorySeats.get(code) || null;
  }
}

function writeSeat(code, secret) {
  memorySeats.set(code, secret);
  try {
    sessionStorage.setItem(SEAT_PREFIX + code, secret);
  } catch {
    // the in-memory copy still covers reconnects
  }
}

function clearSeat(code) {
  memorySeats.delete(code);
  try {
    sessionStorage.removeItem(SEAT_PREFIX + code);
  } catch {
    // nothing stored
  }
}

/** True if this tab already sits in that room (reload). */
export function hasSeat(code) {
  return Boolean(readSeat(code));
}

/** Creates a room and reserves the host seat for this tab. Throws with `.reason` 'rate' or 'unreachable'. */
export async function createRoom({ gameId, min, max }) {
  const secret = newSecret();
  const code = await requestCode('/api/rooms', { game: gameId, min, max, secret });
  writeSeat(code, secret);
  return { code };
}

/**
 * Joins (or rejoins) a room. Returns a session:
 *   net                      the object handed to games
 *   status                   'connecting' | 'online' | 'reconnecting' | 'ended'
 *   reason, joined, round, min, max
 *   onStatus(fn(status))     also fires on every successful (re)join
 *   onStart(fn(round))       the host started a round (also on late join or reload of a running room)
 *   onEnd(fn(reason))        the session is over and will not reconnect by itself
 *   start()                  host only
 *   resume()                 reconnect after 'replaced' or 'unreachable'
 *   leave()                  give up the seat; for the host this closes the room
 */
export function joinRoom({ gameId, code, name }) {
  if (!readSeat(code)) writeSeat(code, newSecret());
  let secret = readSeat(code);

  const messageListeners = new Map(); // type -> Set
  const playerListeners = new Set();
  const statusListeners = new Set();
  const startListeners = new Set();
  const endListeners = new Set();

  let connection = null;
  let status = 'connecting';
  let reason = null;
  let selfId = '';
  let hostId = '';
  let players = [];
  let round = 0;
  let min = 2;
  let max = 12;
  let lostFor = 0;

  const net = Object.freeze({
    get selfId() {
      return selfId;
    },
    get isHost() {
      return Boolean(selfId) && selfId === hostId;
    },
    get code() {
      return code;
    },
    get inviteCode() {
      return code;
    },
    get rtt() {
      return connection?.rtt ?? null;
    },
    players() {
      return players.map((p) => ({ ...p }));
    },
    ...transportFor(() => connection),
    on(type, fn) {
      let set = messageListeners.get(type);
      if (!set) messageListeners.set(type, (set = new Set()));
      return subscribe(set, fn);
    },
    onPlayers(fn) {
      return subscribe(playerListeners, fn);
    },
  });

  function setStatus(next) {
    status = next;
    emit(statusListeners, next);
  }

  function setRound(next) {
    if (next <= round) return;
    round = next;
    emit(startListeners, round);
  }

  function setPlayers(list) {
    if (!Array.isArray(list)) return;
    players = list;
    emit(playerListeners, net.players());
  }

  function end(why) {
    connection?.close();
    connection = null;
    if (status === 'ended') return;
    reason = why;
    setStatus('ended');
    emit(endListeners, why);
  }

  function receive(msg) {
    if (msg.t === 'msg') {
      const set = messageListeners.get(msg.type);
      if (set) emit(set, msg.data, msg.from);
    } else if (msg.t === 'players') {
      setPlayers(msg.players);
    } else if (msg.t === 'welcome') {
      connection.accepted();
      lostFor = 0;
      selfId = msg.id;
      hostId = msg.hostId;
      min = msg.min;
      max = msg.max;
      players = msg.players;
      setStatus('online');
      setPlayers(msg.players);
      setRound(msg.round);
    } else if (msg.t === 'start') {
      setRound(msg.round);
    } else if (msg.t === 'error') {
      // Anything not final (e.g. 'busy') is followed by a close and a retry.
      if (!FINAL_REASONS.has(msg.code)) return;
      if (msg.code === 'not-found' || msg.code === 'host-left' || msg.code === 'expired') clearSeat(code);
      end(msg.code);
    }
  }

  function open() {
    lostFor = 0;
    connection = openConnection({
      path: `/api/rooms/${encodeURIComponent(code)}/ws`,
      hello: () => ({ t: 'hello', game: gameId, name, secret }),
      onMessage: receive,
      onLost: () => setStatus(selfId ? 'reconnecting' : 'connecting'),
      onGiveUp: () => end('unreachable'),
      giveUp(attempts, delay) {
        if (!selfId) return attempts >= GIVE_UP_NEVER_JOINED;
        if (!document.hidden) lostFor += delay;
        return lostFor > GIVE_UP_RECONNECTING;
      },
    });
  }

  open();

  return {
    net,
    get status() {
      return status;
    },
    get reason() {
      return reason;
    },
    get joined() {
      return Boolean(selfId);
    },
    get round() {
      return round;
    },
    get min() {
      return min;
    },
    get max() {
      return max;
    },
    onStatus: (fn) => subscribe(statusListeners, fn),
    onStart: (fn) => subscribe(startListeners, fn),
    onEnd: (fn) => subscribe(endListeners, fn),
    start() {
      if (status === 'online' && net.isHost) connection.send(JSON.stringify({ t: 'start' }));
    },
    resume() {
      if (status !== 'ended') return;
      secret = readSeat(code) || secret;
      writeSeat(code, secret);
      reason = null;
      setStatus(selfId ? 'reconnecting' : 'connecting');
      open();
    },
    leave() {
      if (status === 'online') {
        connection.send(JSON.stringify({ t: 'leave' }));
        clearSeat(code);
      }
      status = 'ended';
      connection?.close();
      connection = null;
      for (const set of [messageListeners, playerListeners, statusListeners, startListeners, endListeners]) set.clear();
    },
  };
}
