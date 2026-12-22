// Online transport: room creation, one auto-reconnecting WebSocket, and the `net` object games get.
// The per-tab secret lives in sessionStorage, so a reload keeps the same player id and seat.

const SEAT_PREFIX = 'spielzone_seat_';
const TYPE_PATTERN = /^[A-Za-z0-9_.:-]{1,40}$/;
const MAX_MESSAGE_BYTES = 64 * 1024;
const RETRY_DELAYS = [500, 1000, 2000, 4000, 8000];
const CONNECT_TIMEOUT = 10000;
const PING_EVERY = 20000;
const PONG_TIMEOUT = 12000;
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

function newSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** True if this tab already sits in that room (reload). */
export function hasSeat(code) {
  return Boolean(readSeat(code));
}

/** Creates a room and reserves the host seat for this tab. Throws with `.reason` 'rate' or 'unreachable'. */
export async function createRoom({ gameId, min, max }) {
  const secret = newSecret();
  let response;
  let body;
  try {
    response = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ game: gameId, min, max, secret }),
      signal: AbortSignal.timeout?.(CONNECT_TIMEOUT),
    });
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response?.ok || typeof body?.code !== 'string') {
    const error = new Error('room creation failed');
    error.reason = response?.status === 429 ? 'rate' : 'unreachable';
    throw error;
  }
  writeSeat(body.code, secret);
  return { code: body.code };
}

function emit(listeners, ...args) {
  for (const fn of [...listeners]) {
    try {
      fn(...args);
    } catch (error) {
      console.error(error);
    }
  }
}

function subscribe(listeners, fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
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

  let ws = null;
  let status = 'connecting';
  let reason = null;
  let selfId = '';
  let hostId = '';
  let players = [];
  let round = 0;
  let min = 2;
  let max = 12;
  let attempts = 0;
  let lostFor = 0;
  let retryTimer = 0;
  let connectTimer = 0;
  let heartbeat = 0;
  let pingSentAt = 0;
  let awaitingPong = false;

  const url = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api/rooms/${encodeURIComponent(code)}/ws`;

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
    players() {
      return players.map((p) => ({ ...p }));
    },
    send(type, data, toId) {
      if (!TYPE_PATTERN.test(type)) {
        console.warn(`net.send: invalid type "${type}"`);
        return;
      }
      if (toId !== undefined && toId !== null && (typeof toId !== 'string' || !toId)) return;
      if (status !== 'online') return; // dropped: games resynchronise when a player reappears
      const text = JSON.stringify({ t: 'msg', type, data, to: toId ?? undefined });
      if (text.length * 3 > MAX_MESSAGE_BYTES && new TextEncoder().encode(text).length > MAX_MESSAGE_BYTES) {
        console.error(`net.send: "${type}" exceeds 64 KB and was not sent`);
        return;
      }
      ws.send(text);
    },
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

  function clearTimers() {
    clearTimeout(retryTimer);
    clearTimeout(connectTimer);
    clearInterval(heartbeat);
  }

  /** Detaches the current socket so that its late events cannot touch the session. */
  function discard() {
    clearTimers();
    if (!ws) return;
    const old = ws;
    ws = null;
    old.onopen = old.onmessage = old.onclose = old.onerror = null;
    try {
      old.close(1000);
    } catch {
      // still connecting: the browser aborts it
    }
  }

  function end(why) {
    discard();
    if (status === 'ended') return;
    reason = why;
    setStatus('ended');
    emit(endListeners, why);
  }

  function connect() {
    discard();
    const socket = new WebSocket(url);
    ws = socket;
    awaitingPong = false;
    connectTimer = setTimeout(lost, CONNECT_TIMEOUT);

    socket.onopen = () => {
      socket.send(JSON.stringify({ t: 'hello', game: gameId, name, secret }));
      pingSentAt = Date.now();
      heartbeat = setInterval(beat, 5000);
    };

    socket.onmessage = (event) => {
      awaitingPong = false;
      if (event.data === 'pong') return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.t === 'msg') {
        const set = messageListeners.get(msg.type);
        if (set) emit(set, msg.data, msg.from);
      } else if (msg.t === 'players') {
        setPlayers(msg.players);
      } else if (msg.t === 'welcome') {
        clearTimeout(connectTimer);
        attempts = 0;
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
    };

    socket.onclose = lost;
  }

  function lost() {
    if (status === 'ended') return;
    discard();
    attempts += 1;
    if (!selfId && attempts >= GIVE_UP_NEVER_JOINED) return end('unreachable');
    const delay = RETRY_DELAYS[Math.min(attempts - 1, RETRY_DELAYS.length - 1)] * (0.8 + Math.random() * 0.4);
    if (selfId && !document.hidden) {
      lostFor += delay;
      if (lostFor > GIVE_UP_RECONNECTING) return end('unreachable');
    }
    setStatus(selfId ? 'reconnecting' : 'connecting');
    retryTimer = setTimeout(connect, delay);
  }

  function ping() {
    if (ws?.readyState !== WebSocket.OPEN) return;
    pingSentAt = Date.now();
    awaitingPong = true;
    ws.send('ping');
  }

  // A network switch can leave a socket "open" but dead: expect an answer to every ping.
  function beat() {
    const waited = Date.now() - pingSentAt;
    if (awaitingPong) {
      if (waited > PONG_TIMEOUT) lost();
    } else if (waited >= PING_EVERY) {
      ping();
    }
  }

  function wake() {
    if (status === 'ended' || document.hidden) return;
    if (status === 'online') ping();
    else if (!ws) connect(); // skip the rest of the back-off
  }

  function listen(on) {
    const method = on ? 'addEventListener' : 'removeEventListener';
    window[method]('online', wake);
    window[method]('pageshow', wake);
    document[method]('visibilitychange', wake);
  }

  listen(true);
  connect();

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
      if (status === 'online' && net.isHost) ws.send(JSON.stringify({ t: 'start' }));
    },
    resume() {
      if (status !== 'ended') return;
      secret = readSeat(code) || secret;
      writeSeat(code, secret);
      reason = null;
      attempts = 0;
      lostFor = 0;
      setStatus(selfId ? 'reconnecting' : 'connecting');
      listen(true);
      connect();
    },
    leave() {
      if (status === 'online') {
        try {
          ws.send(JSON.stringify({ t: 'leave' }));
        } catch {
          // the server's grace period removes the seat instead
        }
        clearSeat(code);
      }
      status = 'ended';
      discard();
      listen(false);
      messageListeners.clear();
      playerListeners.clear();
      statusListeners.clear();
      startListeners.clear();
      endListeners.clear();
    },
  };
}
