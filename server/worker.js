// Online mode: static assets plus one Durable Object per room.
// The room is a dumb relay: game logic runs in the host's browser. The server only owns
// membership (ids, names, seats), stamps sender ids and enforces limits.
import { DurableObject } from 'cloudflare:workers';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols: no modulo bias, no 0/O/1/I
const CODE_LENGTH = 8;
const ROOM_PATH = /^\/api\/rooms\/([A-HJ-NP-Z2-9]{8})\/ws$/;
const GAME_PATTERN = /^[a-z0-9-]{1,40}$/;
const SECRET_PATTERN = /^[A-Za-z0-9_-]{24,64}$/;
const TYPE_PATTERN = /^[A-Za-z0-9_.:-]{1,40}$/;

const MAX_PLAYERS = 12;
const MAX_NAME_LENGTH = 16;
const MAX_MESSAGE_BYTES = 64 * 1024;
const MAX_PENDING_SOCKETS = 8; // sockets beyond the seats that may be waiting to say hello

// Token buckets per connection.
const MESSAGES_PER_SECOND = 50;
const MESSAGE_BURST = 100;
const BYTES_PER_SECOND = 512 * 1024;
const BYTE_BURST = 1024 * 1024;
const MAX_DROPPED = 500;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HELLO_TIMEOUT = 10 * SECOND;
const STALE_AFTER = 150 * SECOND; // clients ping every 20 s; background tabs may only manage one a minute
const SWEEP_EVERY = 60 * SECOND;
const HOST_NEVER_CAME = 2 * MINUTE;
const HOST_GRACE_LOBBY = 5 * MINUTE; // on a phone the host leaves the browser to share the link
const HOST_GRACE_GAME = 2 * MINUTE;
const GUEST_GRACE_LOBBY = 2 * MINUTE;
const SEAT_TAKEOVER_AFTER = 30 * SECOND; // full room: a newcomer may take a seat that is empty this long
const ROOM_MAX_AGE = 6 * 60 * MINUTE;

// Application close codes. The client treats the preceding error message as authoritative.
const CLOSE_CODES = {
  'not-found': 4004,
  full: 4003,
  'host-left': 4001,
  expired: 4002,
  replaced: 4000,
  rate: 4008,
  busy: 4009,
  bad: 4400,
  'too-big': 1009,
};

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

function isSameOrigin(request, url) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}

async function underLimit(limiter, request) {
  if (!limiter) return true;
  const key = request.headers.get('CF-Connecting-IP') || 'local';
  const { success } = await limiter.limit({ key });
  return success;
}

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Names are shown to other people: no control, bidi or zero-width characters, no stacked accents. */
function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  const text = raw
    .slice(0, 200)
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{C}\u115F\u1160\u3164\uFFA0]/gu, '')
    .replace(/(\p{M})\p{M}+/gu, '$1')
    .trim();
  return Array.from(text).slice(0, MAX_NAME_LENGTH).join('').trim();
}

function uniqueName(wanted, others) {
  const taken = new Set(others.map((p) => p.name.toLowerCase()));
  const base = wanted || 'Spieler';
  if (wanted && !taken.has(base.toLowerCase())) return base;
  // Unnamed players count from 1; a taken name gets 2, 3, ...
  for (let n = wanted ? 2 : 1; ; n++) {
    const candidate = `${Array.from(base).slice(0, MAX_NAME_LENGTH - 3).join('').trim()} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

async function createRoom(request, env) {
  if (!(await underLimit(env.CREATE_LIMITER, request))) return json({ error: 'rate' }, 429);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'bad' }, 415);
  const length = Number(request.headers.get('Content-Length'));
  if (!(length > 0 && length <= 1024)) return json({ error: 'bad' }, 413);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad' }, 400);
  }
  const { game, min, max, secret } = body ?? {};
  if (typeof game !== 'string' || !GAME_PATTERN.test(game)) return json({ error: 'bad' }, 400);
  if (typeof secret !== 'string' || !SECRET_PATTERN.test(secret)) return json({ error: 'bad' }, 400);
  const seats = Math.min(MAX_PLAYERS, Math.max(2, Math.floor(Number(max)) || MAX_PLAYERS));
  const needed = Math.min(seats, Math.max(1, Math.floor(Number(min)) || 2));
  const hostHash = await sha256(secret);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    if (await env.ROOMS.getByName(code).init({ game, min: needed, max: seats, hostHash })) {
      return json({ code }, 201);
    }
  }
  return json({ error: 'busy' }, 503);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!isSameOrigin(request, url)) return json({ error: 'origin' }, 403);

    if (url.pathname === '/api/rooms' && request.method === 'POST') return createRoom(request, env);

    const match = ROOM_PATH.exec(url.pathname);
    if (match && request.method === 'GET') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'upgrade' }, 426);
      if (!(await underLimit(env.JOIN_LIMITER, request))) return json({ error: 'rate' }, 429);
      return env.ROOMS.getByName(match[1]).fetch(request);
    }
    return json({ error: 'not-found' }, 404);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    this.buckets = new Map(); // in memory only: a hibernated room has been quiet, so its buckets are full again
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get('room')) ?? null;
    });
  }

  /** Called once by the Worker. Returns false if the code is already taken. */
  async init({ game, min, max, hostHash }) {
    if (this.room) return false;
    const now = Date.now();
    const host = { id: randomId(), name: '', hash: hostHash, awaySince: now };
    this.room = { game, min, max, createdAt: now, round: 0, hostId: host.id, players: [host] };
    await this.save();
    await this.schedule();
    return true;
  }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    const refusal = !this.room
      ? 'not-found'
      : this.ctx.getWebSockets().filter((ws) => !ws.deserializeAttachment()?.gone).length >=
          this.room.max + MAX_PENDING_SOCKETS
        ? 'busy'
        : null;
    if (refusal) {
      server.accept();
      this.refuse(server, refusal);
    } else {
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ cid: randomId(), at: Date.now() });
      await this.schedule();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    const state = ws.deserializeAttachment();
    if (!state || state.gone) return;
    if (!this.room) return this.drop(ws, 'not-found');
    if (typeof message !== 'string') return this.drop(ws, 'bad');

    let bytes = message.length;
    if (bytes > MAX_MESSAGE_BYTES) return this.drop(ws, 'too-big');
    if (bytes * 3 > MAX_MESSAGE_BYTES) {
      bytes = new TextEncoder().encode(message).length;
      if (bytes > MAX_MESSAGE_BYTES) return this.drop(ws, 'too-big');
    }

    const bucket = this.takeToken(state.cid, bytes);
    if (!bucket.ok) {
      if (bucket.dropped > MAX_DROPPED) return this.drop(ws, 'rate');
      return;
    }

    let msg;
    try {
      msg = JSON.parse(message);
    } catch {
      return this.drop(ws, 'bad');
    }
    if (!msg || typeof msg !== 'object') return this.drop(ws, 'bad');

    if (!state.pid) {
      if (msg.t !== 'hello') return this.drop(ws, 'bad');
      return this.hello(ws, msg);
    }
    if (msg.t === 'msg') return this.relay(state.pid, msg);
    if (msg.t === 'start') return this.start(ws, state.pid);
    if (msg.t === 'leave') return this.leave(ws, state.pid);
  }

  async webSocketClose(ws) {
    try {
      ws.close(1000); // finish the handshake, otherwise the browser waits for a timeout
    } catch {
      // already closed by us or by the runtime
    }
    await this.disconnected(ws);
  }

  async webSocketError(ws) {
    await this.disconnected(ws);
  }

  async hello(ws, msg) {
    if (typeof msg.secret !== 'string' || !SECRET_PATTERN.test(msg.secret)) return this.drop(ws, 'bad');
    const hash = await sha256(msg.secret);

    // Everything between here and save() is synchronous, so two joins cannot grab the same seat.
    const room = this.room;
    const state = ws.deserializeAttachment();
    if (!room) return this.drop(ws, 'not-found');
    if (!state || state.gone || state.pid) return;
    if (msg.game !== room.game) return this.drop(ws, 'not-found');

    const wanted = cleanName(msg.name);
    let player = room.players.find((p) => p.hash === hash);
    if (player) {
      const stale = this.socketsOf(player.id);
      for (const other of stale) this.drop(other, 'replaced');
      // A reload or silent network switch: announce the gap so games re-send that player's view.
      if (stale.length) this.broadcastPlayers(player.id);
      if (wanted || !player.name) {
        player.name = uniqueName(wanted, room.players.filter((p) => p !== player));
      }
    } else {
      if (room.players.length >= room.max && !this.freeSeat()) return this.drop(ws, 'full');
      player = { id: randomId(), name: uniqueName(wanted, room.players), hash, awaySince: null };
      room.players.push(player);
    }
    player.awaySince = null;
    ws.serializeAttachment({ ...state, pid: player.id });

    this.send(ws, {
      t: 'welcome',
      id: player.id,
      hostId: room.hostId,
      min: room.min,
      max: room.max,
      round: room.round,
      players: this.playerList(),
    });
    this.broadcastPlayers(null, ws);
    await this.save();
    await this.schedule();
  }

  relay(from, msg) {
    if (typeof msg.type !== 'string' || !TYPE_PATTERN.test(msg.type)) return;
    const to = typeof msg.to === 'string' ? msg.to : null;
    if (msg.to !== undefined && msg.to !== null && !to) return; // never widen a bad address to everyone
    // Built from scratch: the sender id always comes from this connection, never from the message.
    const out = JSON.stringify({ t: 'msg', from, type: msg.type, data: msg.data ?? null });
    for (const [ws, state] of this.members()) {
      if (state.pid === from || (to !== null && state.pid !== to)) continue;
      this.send(ws, out);
    }
  }

  async start(ws, pid) {
    const room = this.room;
    if (pid !== room.hostId) return;
    const present = new Set(Array.from(this.members(), ([, state]) => state.pid));
    if (room.round === 0 && present.size < room.min) return this.broadcastPlayers();
    room.round += 1;
    for (const [member] of this.members()) this.send(member, { t: 'start', round: room.round });
    await this.save();
    await this.schedule();
  }

  async leave(ws, pid) {
    if (pid === this.room.hostId) {
      this.drop(ws);
      return this.closeRoom('host-left');
    }
    this.drop(ws);
    for (const other of this.socketsOf(pid)) this.drop(other);
    this.room.players = this.room.players.filter((p) => p.id !== pid);
    this.broadcastPlayers();
    await this.save();
    await this.schedule();
  }

  async disconnected(ws) {
    const state = ws.deserializeAttachment();
    if (!state || state.gone) return;
    ws.serializeAttachment({ ...state, gone: true });
    this.buckets.delete(state.cid);
    if (!state.pid || !this.room || !this.markAway(state.pid)) return;
    await this.save();
    await this.schedule();
  }

  /** Records that a player has no connection left. Returns true if something changed. */
  markAway(pid) {
    const player = this.room.players.find((p) => p.id === pid);
    if (!player || this.socketsOf(pid).length) return false;
    player.awaySince = Date.now();
    this.broadcastPlayers();
    return true;
  }

  /** Makes room for a newcomer by removing the guest who has been gone the longest. */
  freeSeat() {
    const now = Date.now();
    const minAway = this.room.round > 0 ? SEAT_TAKEOVER_AFTER : 0;
    const gone = this.room.players
      .filter((p) => p.id !== this.room.hostId && p.awaySince && now - p.awaySince >= minAway)
      .sort((a, b) => a.awaySince - b.awaySince)[0];
    if (!gone) return false;
    this.room.players = this.room.players.filter((p) => p !== gone);
    return true;
  }

  async alarm() {
    const room = this.room;
    if (!room) return this.ctx.storage.deleteAll();
    const now = Date.now();
    if (now - room.createdAt >= ROOM_MAX_AGE) return this.closeRoom('expired');

    let changed = false;
    // A deploy or crash drops every socket without a close event: notice who is missing.
    for (const player of room.players) {
      if (!player.awaySince && !this.socketsOf(player.id).length) {
        player.awaySince = now;
        changed = true;
      }
    }
    for (const ws of this.ctx.getWebSockets()) {
      const state = ws.deserializeAttachment();
      if (!state || state.gone) continue;
      if (!state.pid) {
        if (now - state.at >= HELLO_TIMEOUT) this.drop(ws, 'bad');
        continue;
      }
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
      if (now - Math.max(lastPing, state.at) >= STALE_AFTER) {
        this.drop(ws);
        changed = this.markAway(state.pid) || changed;
      }
    }

    const host = room.players.find((p) => p.id === room.hostId);
    if (host.awaySince && now - host.awaySince >= this.hostGrace(host)) {
      return this.closeRoom(host.name ? 'host-left' : 'expired');
    }

    if (room.round === 0) {
      const keep = room.players.filter(
        (p) => p === host || !p.awaySince || now - p.awaySince < GUEST_GRACE_LOBBY,
      );
      if (keep.length !== room.players.length) {
        room.players = keep;
        this.broadcastPlayers();
        changed = true;
      }
    }
    if (changed) await this.save();
    await this.schedule();
  }

  hostGrace(host) {
    if (!host.name) return HOST_NEVER_CAME;
    return this.room.round > 0 ? HOST_GRACE_GAME : HOST_GRACE_LOBBY;
  }

  /** One alarm per room: set it to whatever is due next. */
  async schedule() {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    const due = [room.createdAt + ROOM_MAX_AGE];
    let connected = false;
    for (const ws of this.ctx.getWebSockets()) {
      const state = ws.deserializeAttachment();
      if (!state || state.gone) continue;
      if (state.pid) connected = true;
      else due.push(state.at + HELLO_TIMEOUT);
    }
    if (connected) due.push(now + SWEEP_EVERY);
    for (const player of room.players) {
      if (!player.awaySince) continue;
      if (player.id === room.hostId) due.push(player.awaySince + this.hostGrace(player));
      else if (room.round === 0) due.push(player.awaySince + GUEST_GRACE_LOBBY);
    }
    await this.ctx.storage.setAlarm(Math.max(now + SECOND, Math.min(...due)));
  }

  async closeRoom(reason) {
    for (const ws of this.ctx.getWebSockets()) this.drop(ws, reason);
    this.room = null;
    this.buckets.clear();
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  async save() {
    if (this.room) await this.ctx.storage.put('room', this.room);
  }

  /** Joined, live connections with their attachment. */
  *members() {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.READY_STATE_OPEN) continue;
      const state = ws.deserializeAttachment();
      if (state?.pid && !state.gone) yield [ws, state];
    }
  }

  socketsOf(pid) {
    const sockets = [];
    for (const [ws, state] of this.members()) if (state.pid === pid) sockets.push(ws);
    return sockets;
  }

  playerList(treatAsAway = null) {
    const present = new Set(Array.from(this.members(), ([, state]) => state.pid));
    return this.room.players.map((p) => ({
      id: p.id,
      name: p.name || 'Host',
      isHost: p.id === this.room.hostId,
      connected: p.id !== treatAsAway && present.has(p.id),
    }));
  }

  broadcastPlayers(treatAsAway = null, except = null) {
    const out = JSON.stringify({ t: 'players', players: this.playerList(treatAsAway) });
    for (const [ws] of this.members()) if (ws !== except) this.send(ws, out);
  }

  send(ws, payload) {
    try {
      ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
    } catch {
      // the close handler will follow
    }
  }

  refuse(ws, reason) {
    try {
      if (reason) ws.send(JSON.stringify({ t: 'error', code: reason }));
      ws.close(reason ? CLOSE_CODES[reason] : 1000, reason || 'bye');
    } catch {
      // already closed
    }
  }

  /** Closes a connection this room has accepted and stops counting it. */
  drop(ws, reason = null) {
    const state = ws.deserializeAttachment();
    if (state?.gone) return;
    ws.serializeAttachment({ ...state, gone: true });
    if (state) this.buckets.delete(state.cid);
    this.refuse(ws, reason);
    // A connection dropped for its own behaviour still belongs to a player who is now away.
    if (state?.pid && this.room && (reason === 'bad' || reason === 'too-big' || reason === 'rate')) {
      if (this.markAway(state.pid)) this.ctx.waitUntil(this.save().then(() => this.schedule()));
    }
  }

  takeToken(cid, bytes) {
    const now = Date.now();
    let bucket = this.buckets.get(cid);
    if (!bucket) {
      bucket = { messages: MESSAGE_BURST, bytes: BYTE_BURST, at: now, dropped: 0, ok: true };
      this.buckets.set(cid, bucket);
    }
    const elapsed = (now - bucket.at) / 1000;
    bucket.at = now;
    bucket.messages = Math.min(MESSAGE_BURST, bucket.messages + elapsed * MESSAGES_PER_SECOND);
    bucket.bytes = Math.min(BYTE_BURST, bucket.bytes + elapsed * BYTES_PER_SECOND);
    bucket.ok = bucket.messages >= 1 && bucket.bytes >= bytes;
    if (bucket.ok) {
      bucket.messages -= 1;
      bucket.bytes -= bytes;
    } else {
      bucket.dropped += 1;
    }
    return bucket;
  }
}
