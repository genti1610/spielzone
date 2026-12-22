// One WebSocket that stays alive: hello, heartbeat, reconnecting with back-off, and paced sending.
// Used by single rooms (client.js) and by groups (group-session.js).

const TYPE_PATTERN = /^[A-Za-z0-9_.:-]{1,40}$/;
const MAX_MESSAGE_BYTES = 64 * 1024;
const RETRY_DELAYS = [500, 1000, 2000, 4000, 8000];
const RETRY_DELAY_PATIENT = 20000;
const CONNECT_TIMEOUT = 10000;
const BEAT = 5000;
const PING_EVERY = 20000;
const PONG_TIMEOUT = 12000;
const RTT_WANTED_FOR = 15000;

// The server allows 50 messages a second and 100 at once, and drops what exceeds that. Stay just below.
const RATE = 48;
const BURST = 92;
const QUEUE_MAX = 200; // a burst (say, a full picture for a latecomer) is only delayed, not lost
const QUEUE_FLOODED = 18; // steady overload: better lose messages than let the delay grow
const FLOODED_AFTER = 3000;
const BACKLOG_BYTES = 4096; // unsent bytes in the browser: the line is slower than the game

export function newSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function emit(listeners, ...args) {
  for (const fn of [...listeners]) {
    try {
      fn(...args);
    } catch (error) {
      console.error(error);
    }
  }
}

export function subscribe(listeners, fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** POST for a new room or group. Throws with `.reason` 'rate' or 'unreachable'. */
export async function requestCode(path, body) {
  let response;
  let answer = null;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout?.(CONNECT_TIMEOUT),
    });
    answer = await response.json();
  } catch {
    // handled below
  }
  if (response?.ok && typeof answer?.code === 'string') return answer.code;
  const error = new Error('could not create');
  error.reason = response?.status === 429 ? 'rate' : 'unreachable';
  throw error;
}

/** Text of a game message, or null (with a note in the console) if it must not be sent. */
export function encodeGameMessage(type, data, toId, round) {
  if (!TYPE_PATTERN.test(type)) {
    console.warn(`net.send: invalid type "${type}"`);
    return null;
  }
  if (toId !== undefined && toId !== null && (typeof toId !== 'string' || !toId)) return null;
  const text = JSON.stringify({ t: 'msg', r: round, type, data, to: toId ?? undefined });
  if (text.length * 3 > MAX_MESSAGE_BYTES && new TextEncoder().encode(text).length > MAX_MESSAGE_BYTES) {
    console.error(`net.send: "${type}" exceeds 64 KB and was not sent`);
    return null;
  }
  return text;
}

/**
 * options:
 *   path              '/api/…/ws'
 *   hello()           first message, built anew for every connection
 *   onMessage(msg)    everything except pongs. Call accepted() when the server has let us in.
 *   onLost()          the connection broke; it is already being rebuilt
 *   onGiveUp()        not used when patient
 *   giveUp()          true = stop trying, asked after every failure
 *   patient           keep trying for as long as the page lives
 */
export function openConnection({ path, hello, onMessage, onLost, onGiveUp, giveUp, patient = false }) {
  const url = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}${path}`;

  let ws = null;
  let closed = false;
  let online = false;
  let attempts = 0;
  let retryTimer = 0;
  let connectTimer = 0;
  let heartbeat = 0;
  let pingSentAt = 0;
  let awaitingPong = false;
  let heardAt = 0;
  let rtt = null;
  let rttWantedAt = -Infinity;

  let tokens = BURST;
  let tokensAt = performance.now();
  const queue = []; // delayed, in order
  const latest = new Map(); // volatile: only the newest message per key waits
  let queueSince = 0;
  let drainTimer = 0;
  let lost = 0; // messages that never went out or that the server dropped
  let warned = false;

  function clearTimers() {
    clearTimeout(retryTimer);
    clearTimeout(connectTimer);
    clearTimeout(drainTimer);
    clearInterval(heartbeat);
    drainTimer = 0;
  }

  /** Detaches the current socket so that its late events cannot touch anything. */
  function discard() {
    clearTimers();
    online = false;
    awaitingPong = false;
    queue.length = 0;
    latest.clear();
    queueSince = 0;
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

  function connect() {
    discard();
    const socket = new WebSocket(url);
    ws = socket;
    connectTimer = setTimeout(broke, CONNECT_TIMEOUT);
    socket.onopen = () => {
      socket.send(JSON.stringify(hello()));
      tokens = BURST - 1;
      tokensAt = performance.now();
      pingSentAt = Date.now();
      heartbeat = setInterval(beat, BEAT);
    };
    socket.onmessage = (event) => {
      heardAt = Date.now();
      if (event.data === 'pong') {
        if (awaitingPong) {
          const sample = Date.now() - pingSentAt;
          rtt = rtt === null ? sample : Math.round(rtt * 0.7 + sample * 0.3);
        }
        awaitingPong = false;
        return;
      }
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.t === 'slow') {
        tokens = Math.min(tokens, 0);
        noteLoss(msg.dropped);
        return;
      }
      onMessage(msg);
    };
    socket.onclose = broke;
  }

  function broke() {
    if (closed) return;
    discard();
    attempts += 1;
    const step = patient && attempts > RETRY_DELAYS.length ? RETRY_DELAY_PATIENT : RETRY_DELAYS[Math.min(attempts - 1, RETRY_DELAYS.length - 1)];
    const delay = step * (0.8 + Math.random() * 0.4);
    if (!patient && giveUp?.(attempts, delay)) {
      close();
      onGiveUp?.();
      return;
    }
    retryTimer = setTimeout(connect, delay);
    onLost?.(attempts);
  }

  function ping() {
    if (ws?.readyState !== WebSocket.OPEN || awaitingPong) return;
    pingSentAt = Date.now();
    awaitingPong = true;
    ws.send('ping'); // answered by the platform without waking the room
  }

  // A network switch can leave a socket "open" but dead: expect an answer to every ping.
  function beat() {
    const waited = Date.now() - Math.max(pingSentAt, awaitingPong ? heardAt : 0);
    const wanted = Date.now() - rttWantedAt < RTT_WANTED_FOR;
    if (awaitingPong) {
      if (waited > PONG_TIMEOUT) broke();
    } else if (waited >= (wanted ? BEAT - 500 : PING_EVERY)) {
      ping();
    }
  }

  function wake() {
    if (closed || document.hidden) return;
    if (online) ping();
    else if (!ws) connect(); // skip the rest of the back-off
  }

  function listen(on) {
    const method = on ? 'addEventListener' : 'removeEventListener';
    window[method]('online', wake);
    window[method]('pageshow', wake);
    document[method]('visibilitychange', wake);
  }

  /* ---- Sending ---- */

  function noteLoss(count) {
    lost += count;
    if (warned) return;
    warned = true;
    console.warn('net: too many messages, some were lost. Send less often or use net.sendVolatile.');
  }

  function takeToken() {
    const now = performance.now();
    tokens = Math.min(BURST, tokens + ((now - tokensAt) / 1000) * RATE);
    tokensAt = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  }

  function drain() {
    drainTimer = 0;
    if (!online) return;
    while (queue.length && takeToken()) ws.send(queue.shift());
    if (!queue.length) {
      queueSince = 0;
      for (const [key, text] of latest) {
        if (ws.bufferedAmount > BACKLOG_BYTES || !takeToken()) break;
        latest.delete(key);
        ws.send(text);
      }
    }
    if (queue.length || latest.size) drainTimer = setTimeout(drain, 20);
  }

  function send(text) {
    if (!online) return false; // dropped: whoever comes back asks for the current state
    drainNow();
    if (!queue.length && takeToken()) {
      ws.send(text);
      return true;
    }
    const now = performance.now();
    if (!queueSince) queueSince = now;
    if (queue.length >= (now - queueSince > FLOODED_AFTER ? QUEUE_FLOODED : QUEUE_MAX)) {
      noteLoss(1);
      return false;
    }
    queue.push(text);
    drainTimer ||= setTimeout(drain, 20);
    return true;
  }

  // Timers are slow in a background tab, so every send also moves the queue along.
  function drainNow() {
    if (!drainTimer) return;
    clearTimeout(drainTimer);
    drain();
  }

  /** For state that is outdated by the next one (positions). Under pressure only the newest per key is sent. */
  function sendVolatile(key, text) {
    if (!online) return false;
    latest.delete(key);
    latest.set(key, text);
    drainNow();
    if (latest.size && !drainTimer) drain();
    return !latest.has(key);
  }

  function close() {
    closed = true;
    discard();
    listen(false);
  }

  listen(true);
  connect();

  return {
    /** The server has let us in. */
    accepted() {
      clearTimeout(connectTimer);
      attempts = 0;
      online = true;
      ping();
    },
    get online() {
      return online;
    },
    /** Milliseconds to the server and back, or null. Measured more often while somebody asks. */
    get rtt() {
      rttWantedAt = Date.now();
      return rtt;
    },
    get lost() {
      return lost;
    },
    send,
    sendVolatile,
    retryNow() {
      if (!closed && !online) connect();
    },
    close,
  };
}

/** The part of `net` that is the same in rooms and groups. `round` is stamped on every message in a group. */
export function transportFor(getConnection, round) {
  return {
    send(type, data, toId) {
      const text = encodeGameMessage(type, data, toId, round);
      if (text) getConnection()?.send(text);
    },
    sendVolatile(type, data, toId) {
      const text = encodeGameMessage(type, data, toId, round);
      return text ? Boolean(getConnection()?.sendVolatile(`${type} ${toId ?? ''}`, text)) : false;
    },
  };
}
