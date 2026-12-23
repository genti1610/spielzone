// Online mode: static assets plus one Durable Object per room or group.
// Both are dumb relays: game logic runs in the host's browser. The server only owns
// membership (ids, names, seats), stamps sender ids and enforces limits.
//   Room   one game, invited by '#/<game>?room=CODE' (8 characters), gone after some hours
//   Group  people who stay together for many games, '#/gruppe/CODE' (6 characters), gone after 30 unused days
// Besides that one small object counts the votes for future games (Wishes).
import { DurableObject } from 'cloudflare:workers';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols: no modulo bias, no 0/O/1/I
const CODE_LENGTH = 8;
const GROUP_CODE_LENGTH = 6; // typed by hand; a billion codes and 120 tries a minute per address
const GROUP_PATH = /^\/api\/groups\/([A-HJ-NP-Z2-9]{6})\/ws$/;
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

const DAY = 24 * 60 * MINUTE;
const MAX_MEMBERS = 16; // more than any game seats: whoever sits out plays the next round
const MAX_VOTED_GAMES = 8;
const MAX_VOTES_EACH = 3;
const GROUP_MAX_IDLE = 30 * DAY;
const GROUP_SWEEP_PLAYING = 90 * SECOND;
const GROUP_SWEEP_IDLE = 10 * MINUTE; // a tab left open all day must not cost a write every minute
const LEADER_GRACE = 2 * MINUTE; // sharing the link means leaving the browser for a moment
const LEADER_TAKEOVER_AFTER = 15 * SECOND; // from then on a member may take over by hand
const ROUND_HOST_GRACE = 60 * SECOND;
const MEMBER_SEAT_AFTER = 10 * MINUTE; // full group: a newcomer replaces somebody absent this long
// Actions that write to storage have their own, much smaller budget per connection.
const ACTION_BURST = 20;
const ACTIONS_PER_SECOND = 0.2;

// Votes for future games. Only these ids exist; the texts are in js/wishes.js. Keep both lists in step.
const WISH_IDS = new Set([
  'battle-royale', 'kart-race', 'tower-defense', 'saboteur', 'street-soccer', 'mini-golf', 'pool-hall', 'poker-night',
  'quiz-night', 'map-guess', 'coop-escape', 'artillery', 'blast-maze', 'horde-night', 'darts', 'sudoku',
]);
const WISH_CACHE = 30 * SECOND; // one answer per Worker instance, so most visitors never reach the Durable Object
const WISH_BURST = 200;
const WISH_WRITES_PER_SECOND = 0.25; // for all visitors together: about 20,000 a day, far below the free 100,000

// Nobody has to see a write confirmed before they get the next message: waiting would hold back game traffic.
const LAZY = { allowUnconfirmed: true };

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
  removed: 4005,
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

function randomCode(length) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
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

/** Shared checks for both POST routes. Returns { body } or { response } with the refusal. */
async function readCreateRequest(request, env) {
  const refuse = (error, status) => ({ response: json({ error }, status) });
  if (!(await underLimit(env.CREATE_LIMITER, request))) return refuse('rate', 429);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return refuse('bad', 415);
  const length = Number(request.headers.get('Content-Length'));
  if (!(length > 0 && length <= 1024)) return refuse('bad', 413);
  let body;
  try {
    body = (await request.json()) ?? {};
  } catch {
    return refuse('bad', 400);
  }
  if (typeof body.secret !== 'string' || !SECRET_PATTERN.test(body.secret)) return refuse('bad', 400);
  return { body };
}

async function createGroup(request, env) {
  const { body, response } = await readCreateRequest(request, env);
  if (response) return response;
  const founder = { name: cleanName(body.name), hash: await sha256(body.secret) };
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode(GROUP_CODE_LENGTH);
    if (await env.ROOMS.getByName(code).initGroup(founder)) return json({ code }, 201);
  }
  return json({ error: 'busy' }, 503);
}

async function createRoom(request, env) {
  const { body, response } = await readCreateRequest(request, env);
  if (response) return response;
  const { game, min, max, secret } = body;
  if (typeof game !== 'string' || !GAME_PATTERN.test(game)) return json({ error: 'bad' }, 400);
  const seats = Math.min(MAX_PLAYERS, Math.max(2, Math.floor(Number(max)) || MAX_PLAYERS));
  const needed = Math.min(seats, Math.max(1, Math.floor(Number(min)) || 2));
  const hostHash = await sha256(secret);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode(CODE_LENGTH);
    if (await env.ROOMS.getByName(code).init({ game, min: needed, max: seats, hostHash })) {
      return json({ code }, 201);
    }
  }
  return json({ error: 'busy' }, 503);
}

let wishCache = { at: 0, votes: null };

/** GET: { votes: { id: count } }. The numbers are public and the same for everybody. */
async function readWishes(env) {
  if (!env.WISHES) return json({ error: 'off' }, 503);
  const now = Date.now();
  if (!wishCache.votes || now - wishCache.at >= WISH_CACHE) {
    try {
      wishCache = { at: now, votes: await env.WISHES.getByName('all').list() };
    } catch {
      // Daily limit or a restart: older numbers are better than none.
      if (!wishCache.votes) return json({ error: 'busy' }, 503);
    }
  }
  return json({ votes: wishCache.votes });
}

/** POST { device, idea, on }: one vote per device and idea, which can be taken back. */
async function voteWish(request, env) {
  if (!env.WISHES) return json({ error: 'off' }, 503);
  if (!(await underLimit(env.WISH_LIMITER, request))) return json({ error: 'rate' }, 429);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'bad' }, 415);
  const length = Number(request.headers.get('Content-Length'));
  if (!(length > 0 && length <= 512)) return json({ error: 'bad' }, 413);
  let body;
  try {
    body = (await request.json()) ?? {};
  } catch {
    return json({ error: 'bad' }, 400);
  }
  const { device, idea, on } = body;
  if (typeof device !== 'string' || !SECRET_PATTERN.test(device)) return json({ error: 'bad' }, 400);
  if (!WISH_IDS.has(idea) || typeof on !== 'boolean') return json({ error: 'bad' }, 400);
  let result;
  try {
    result = await env.WISHES.getByName('all').vote(await sha256(device), idea, on);
  } catch {
    return json({ error: 'busy' }, 503);
  }
  if (!result) return json({ error: 'rate' }, 429);
  wishCache = { at: Date.now(), votes: result };
  return json({ votes: result });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // Browsers send no Origin with a plain GET to the own site, and these numbers are no secret.
    if (url.pathname === '/api/wishes' && request.method === 'GET') return readWishes(env);
    if (!isSameOrigin(request, url)) return json({ error: 'origin' }, 403);

    if (url.pathname === '/api/rooms' && request.method === 'POST') return createRoom(request, env);
    if (url.pathname === '/api/groups' && request.method === 'POST') return createGroup(request, env);
    if (url.pathname === '/api/wishes' && request.method === 'POST') return voteWish(request, env);

    const match = ROOM_PATH.exec(url.pathname) || GROUP_PATH.exec(url.pathname);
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
    this.group = null; // a code belongs to a room or to a group, never to both
    this.buckets = new Map(); // in memory only: a hibernated room has been quiet, so its buckets are full again
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get(['room', 'group']);
      this.room = stored.get('room') ?? null;
      if (stored.has('group')) this.group = new Group(this, stored.get('group'));
    });
  }

  /** Called once by the Worker. Returns false if the code is already taken. */
  async init({ game, min, max, hostHash }) {
    if (this.room || this.group) return false;
    const now = Date.now();
    const host = { id: randomId(), name: '', hash: hostHash, awaySince: now };
    this.room = { game, min, max, createdAt: now, round: 0, hostId: host.id, players: [host] };
    await this.save();
    await this.schedule();
    return true;
  }

  /** The same for a group. */
  async initGroup({ name, hash }) {
    if (this.room || this.group) return false;
    this.group = new Group(this, Group.create(name, hash));
    await this.group.save();
    await this.group.schedule();
    return true;
  }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    const seats = this.group ? MAX_MEMBERS : (this.room?.max ?? 0);
    const open = this.ctx.getWebSockets().filter((ws) => !ws.deserializeAttachment()?.gone).length;
    const refusal = !seats ? 'not-found' : open >= seats + MAX_PENDING_SOCKETS ? 'busy' : null;
    if (refusal) {
      server.accept();
      this.refuse(server, refusal);
    } else {
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ cid: randomId(), at: Date.now() });
      await (this.group ?? this).schedule();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    const state = ws.deserializeAttachment();
    if (!state || state.gone) return;
    if (!this.room && !this.group) return this.drop(ws, 'not-found');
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
      // Lost messages must not stay a secret: the client slows down when it hears this.
      if (bucket.at - bucket.toldAt >= SECOND) {
        bucket.toldAt = bucket.at;
        this.send(ws, { t: 'slow', dropped: bucket.dropped });
      }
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
    if (this.group) return this.group.message(ws, state, msg);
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
    if (this.group) return this.group.hello(ws, msg, hash);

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
    if (state.pid && this.group) return this.group.disconnected(state.pid);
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
    if (this.group) return this.group.alarm();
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
    for (const pid of this.dropStale(now)) changed = this.markAway(pid) || changed;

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

  /** Closes sockets that never said hello or stopped answering. Returns the players behind the latter. */
  dropStale(now) {
    const silent = [];
    for (const ws of this.ctx.getWebSockets()) {
      const state = ws.deserializeAttachment();
      if (!state || state.gone) continue;
      if (!state.pid) {
        if (now - state.at >= HELLO_TIMEOUT) this.drop(ws, 'bad');
        continue;
      }
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
      if (now - Math.max(lastPing, state.at) < STALE_AFTER) continue;
      this.drop(ws);
      silent.push(state.pid);
    }
    return silent;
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
    await this.wakeAt(Math.min(...due));
  }

  /** An alarm that rings too early only reschedules itself, so moving it back is not worth a write. */
  async wakeAt(time) {
    const now = Date.now();
    const at = Math.max(now + SECOND, time);
    const current = await this.ctx.storage.getAlarm();
    // One in the past is the alarm being handled right now: it will not ring again.
    if (current === null || current <= now || current > at) await this.ctx.storage.setAlarm(at, LAZY);
  }

  async erase() {
    this.room = null;
    this.group = null;
    this.buckets.clear();
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  async closeRoom(reason) {
    for (const ws of this.ctx.getWebSockets()) this.drop(ws, reason);
    await this.erase();
  }

  async save() {
    if (this.room) await this.ctx.storage.put('room', this.room, LAZY);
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
    if (state?.pid && (reason === 'bad' || reason === 'too-big' || reason === 'rate')) {
      if (this.group) this.ctx.waitUntil(this.group.disconnected(state.pid));
      else if (this.room && this.markAway(state.pid)) this.ctx.waitUntil(this.save().then(() => this.schedule()));
    }
  }

  takeToken(cid, bytes) {
    const now = Date.now();
    let bucket = this.buckets.get(cid);
    if (!bucket) {
      bucket = {
        messages: MESSAGE_BURST,
        bytes: BYTE_BURST,
        actions: ACTION_BURST,
        at: now,
        dropped: 0,
        toldAt: 0,
        ok: true,
      };
      this.buckets.set(cid, bucket);
    }
    const elapsed = (now - bucket.at) / 1000;
    bucket.at = now;
    bucket.messages = Math.min(MESSAGE_BURST, bucket.messages + elapsed * MESSAGES_PER_SECOND);
    bucket.bytes = Math.min(BYTE_BURST, bucket.bytes + elapsed * BYTES_PER_SECOND);
    bucket.actions = Math.min(ACTION_BURST, bucket.actions + elapsed * ACTIONS_PER_SECOND);
    bucket.ok = bucket.messages >= 1 && bucket.bytes >= bytes;
    if (bucket.ok) {
      bucket.messages -= 1;
      bucket.bytes -= bytes;
    } else {
      bucket.dropped += 1;
    }
    return bucket;
  }

  /** For messages that write to storage. The bucket exists: takeToken ran for the same message. */
  takeAction(cid) {
    const bucket = this.buckets.get(cid);
    if (!bucket || bucket.actions < 1) return false;
    bucket.actions -= 1;
    return true;
  }
}

/**
 * People who stay together while they play one game after the other. Lives inside a Room object, which owns the
 * sockets, the limits and the storage. Stored under 'group' as one row:
 *   members  { id, name, hash, awaySince, plays, last }   plays/last: rounds played, for taking turns
 *   game     the running round or null: { n, game, mode, min, max, hostId, players: [member id] }
 *   votes    [{ game, by: [member id] }]
 * Who has the running game open is kept in the socket attachments ('in' = round number), not in storage.
 */
class Group {
  static create(name, hash) {
    const now = Date.now();
    const founder = { id: randomId(), name: uniqueName(name, []), hash, awaySince: now, plays: 0, last: 0 };
    return { createdAt: now, openAt: now, leaderId: founder.id, members: [founder], rounds: 0, game: null, votes: [] };
  }

  constructor(hub, data) {
    this.hub = hub;
    this.data = data;
  }

  member(id) {
    return this.data.members.find((m) => m.id === id);
  }

  /** Member id -> number of the round that is open there (0 = none), for everybody who is connected. */
  presence() {
    const present = new Map();
    for (const [, state] of this.hub.members()) present.set(state.pid, state.in || 0);
    return present;
  }

  state(gapFor = null) {
    const { leaderId, members, game, votes } = this.data;
    const present = this.presence();
    if (gapFor) present.delete(gapFor);
    return {
      leaderId,
      members: members.map(({ id, name, plays, last }) => ({ id, name, plays, last, connected: present.has(id) })),
      game: game && {
        n: game.n,
        game: game.game,
        mode: game.mode,
        min: game.min,
        max: game.max,
        hostId: game.hostId,
        players: game.players,
        in: game.players.filter((id) => present.get(id) === game.n),
      },
      votes,
    };
  }

  broadcast({ gapFor = null, except = null, over = undefined } = {}) {
    const out = JSON.stringify({ t: 'group', ...this.state(gapFor), over });
    for (const [ws] of this.hub.members()) if (ws !== except) this.hub.send(ws, out);
  }

  async save() {
    await this.hub.ctx.storage.put('group', this.data, LAZY);
  }

  async commit(options) {
    this.broadcast(options);
    await this.save();
    await this.schedule();
  }

  async hello(ws, msg, hash) {
    // Synchronous up to commit(), like Room.hello.
    const { hub, data } = this;
    const state = ws.deserializeAttachment();
    if (hub.group !== this) return hub.drop(ws, 'not-found');
    if (!state || state.gone || state.pid) return;
    const now = Date.now();
    const present = this.presence();
    const wanted = cleanName(msg.name);
    let member = data.members.find((m) => m.hash === hash);
    const wasAway = member?.awaySince ? now - member.awaySince : 0;

    if (member) {
      const stale = hub.socketsOf(member.id);
      for (const other of stale) hub.drop(other, 'replaced');
      if (stale.length) this.broadcast({ gapFor: member.id }); // games re-send that player's view
      if (wanted) member.name = uniqueName(wanted, data.members.filter((m) => m !== member));
    } else {
      if (data.members.length >= MAX_MEMBERS && !this.freeSeat(now, present)) return hub.drop(ws, 'full');
      member = { id: randomId(), name: uniqueName(wanted, data.members), hash, awaySince: null, plays: 0, last: 0 };
      data.members.push(member);
    }
    if (!member.last || wasAway > MEMBER_SEAT_AFTER) {
      // Taking turns counts from now on: nobody catches up on rounds from before they came.
      const others = data.members.filter((m) => m !== member && present.has(m.id)).map((m) => m.plays);
      if (others.length) member.plays = Math.max(member.plays, Math.min(...others));
    }
    if (!present.size) data.openAt = now;
    member.awaySince = null;

    const { game } = data;
    const back = game?.players.includes(member.id) && msg.out !== game.n;
    ws.serializeAttachment({ ...state, pid: member.id, in: back ? game.n : 0 });
    this.passLead(now);
    hub.send(ws, { t: 'welcome', id: member.id, ...this.state() });
    await this.commit({ except: ws });
  }

  freeSeat(now, present) {
    const { members, leaderId } = this.data;
    const gone = members
      .filter((m) => m.id !== leaderId && !present.has(m.id) && m.awaySince && now - m.awaySince >= MEMBER_SEAT_AFTER)
      .sort((a, b) => a.awaySince - b.awaySince)[0];
    if (gone) this.forget(gone.id);
    return Boolean(gone);
  }

  async message(ws, state, msg) {
    const { pid } = state;
    if (!this.member(pid)) return;
    if (msg.t === 'msg') return this.relay(state, msg);
    if (msg.t === 'out') return this.out(ws, state, msg.r);
    if (msg.t === 'in') return this.enter(ws, state, msg.r);
    if (msg.t === 'leave') return this.remove(pid);

    if (!this.hub.takeAction(state.cid)) return this.deny(ws, 'rate');
    if (msg.t === 'start') return this.start(ws, pid, msg);
    if (msg.t === 'end') return this.end(ws, pid, msg.r);
    if (msg.t === 'vote') return this.vote(pid, msg);
    if (msg.t === 'lead') return this.lead(ws, pid, msg.to);
    if (msg.t === 'kick') return this.kick(ws, pid, msg.id);
    if (msg.t === 'name') return this.rename(pid, msg.name);
  }

  deny(ws, why) {
    this.hub.send(ws, { t: 'deny', why });
  }

  /** Only between participants who have the current round open, and only with that round's number on it. */
  relay(sender, msg) {
    const { game } = this.data;
    if (!game || msg.r !== game.n || sender.in !== game.n) return;
    if (typeof msg.type !== 'string' || !TYPE_PATTERN.test(msg.type)) return;
    const to = typeof msg.to === 'string' ? msg.to : null;
    if (msg.to !== undefined && msg.to !== null && !to) return;
    const out = JSON.stringify({ t: 'msg', r: game.n, from: sender.pid, type: msg.type, data: msg.data ?? null });
    for (const [ws, state] of this.hub.members()) {
      if (state.in !== game.n || state.pid === sender.pid || (to !== null && state.pid !== to)) continue;
      this.hub.send(ws, out);
    }
  }

  async start(ws, pid, msg) {
    const { data } = this;
    if (pid !== data.leaderId) return this.deny(ws, 'leader');
    if (typeof msg.game !== 'string' || !GAME_PATTERN.test(msg.game) || !Array.isArray(msg.players)) return;
    // 'after' is the round the leader was looking at: a double tap must not start two.
    if (msg.after !== undefined && msg.after !== (data.game?.n ?? 0)) return;
    const present = this.presence();
    const max = Math.min(MAX_PLAYERS, Math.max(1, Math.floor(Number(msg.max)) || MAX_PLAYERS));
    const min = Math.min(max, Math.max(1, Math.floor(Number(msg.min)) || 2));
    const asked = new Set(msg.players.slice(0, MAX_MEMBERS));
    const players = data.members.filter((m) => asked.has(m.id) && present.has(m.id)).map((m) => m.id);
    if (players.length < min) return this.deny(ws, 'few');
    if (players.length > max) return this.deny(ws, 'many');

    data.rounds += 1;
    const n = data.rounds;
    data.game = {
      n,
      game: msg.game,
      mode: msg.mode === 'race' ? 'race' : 'game',
      min,
      max,
      hostId: players.includes(pid) ? pid : players[0],
      players,
    };
    for (const member of data.members) {
      if (!players.includes(member.id)) continue;
      member.plays += 1;
      member.last = n;
    }
    data.votes = data.votes.filter((v) => v.game !== msg.game);
    for (const [socket, state] of this.hub.members()) {
      socket.serializeAttachment({ ...state, in: players.includes(state.pid) ? n : 0 });
    }
    await this.commit();
  }

  async end(ws, pid, round) {
    const { game, leaderId } = this.data;
    if (!game || game.n !== round) return;
    if (pid !== leaderId && !(game.mode === 'game' && pid === game.hostId)) return this.deny(ws, 'leader');
    this.finish('ended', pid);
    await this.commit({ over: this.over });
  }

  /** Clears the round and remembers why, for the next broadcast. */
  finish(reason, by = null) {
    const { game } = this.data;
    this.over = { n: game.n, game: game.game, reason, by: this.member(by)?.name ?? null };
    this.data.game = null;
    for (const [ws, state] of this.hub.members()) if (state.in) ws.serializeAttachment({ ...state, in: 0 });
  }

  async out(ws, state, round) {
    const { game } = this.data;
    if (!game || game.n !== round || state.in !== round) return;
    ws.serializeAttachment({ ...state, in: 0 });
    if (game.mode === 'game' && state.pid === game.hostId) this.finish('host-left', state.pid);
    else if (this.abandoned(Date.now())) this.finish('empty');
    if (this.data.game) this.broadcast(); // nothing stored changed
    else await this.commit({ over: this.over });
  }

  /** Nobody has the round open any more, and nobody who lost the connection is expected back. */
  abandoned(now) {
    const { game, members } = this.data;
    const present = this.presence();
    return !members.some((m) => {
      if (!game.players.includes(m.id)) return false;
      if (present.has(m.id)) return present.get(m.id) === game.n;
      return now - (m.awaySince ?? now) < ROUND_HOST_GRACE;
    });
  }

  /** Back into the running round, or as a latecomer on a free seat. */
  async enter(ws, state, round) {
    const { game } = this.data;
    if (!game || game.n !== round) return this.deny(ws, 'over');
    const known = game.players.includes(state.pid);
    if (!known) {
      if (game.players.length >= game.max) return this.deny(ws, 'full');
      if (!this.hub.takeAction(state.cid)) return this.deny(ws, 'rate');
      game.players.push(state.pid);
      const member = this.member(state.pid);
      member.plays += 1;
      member.last = game.n;
    }
    ws.serializeAttachment({ ...state, in: game.n });
    if (known) this.broadcast();
    else await this.commit();
  }

  async vote(pid, msg) {
    const { data } = this;
    if (typeof msg.game !== 'string' || !GAME_PATTERN.test(msg.game)) return;
    const entry = data.votes.find((v) => v.game === msg.game);
    const has = Boolean(entry?.by.includes(pid));
    if (has === Boolean(msg.on)) return;
    if (has) {
      entry.by = entry.by.filter((id) => id !== pid);
    } else {
      const mine = data.votes.filter((v) => v.by.includes(pid));
      if (mine.length >= MAX_VOTES_EACH) mine[0].by = mine[0].by.filter((id) => id !== pid);
      if (entry) entry.by.push(pid);
      else data.votes.push({ game: msg.game, by: [pid] });
    }
    data.votes = data.votes.filter((v) => v.by.length).slice(-MAX_VOTED_GAMES);
    await this.commit();
  }

  async lead(ws, pid, to) {
    const { data } = this;
    if (typeof to !== 'string' || to === data.leaderId || !this.member(to)) return;
    if (pid !== data.leaderId) {
      const leader = this.member(data.leaderId);
      const gone = leader.awaySince && Date.now() - leader.awaySince >= LEADER_TAKEOVER_AFTER;
      if (to !== pid || !gone) return this.deny(ws, 'leader');
    } else if (!this.presence().has(to)) {
      return this.deny(ws, 'away');
    }
    data.leaderId = to;
    await this.commit();
  }

  async kick(ws, pid, id) {
    if (pid !== this.data.leaderId) return this.deny(ws, 'leader');
    if (id === pid || !this.member(id)) return;
    await this.remove(id, 'removed');
  }

  async rename(pid, name) {
    const member = this.member(pid);
    const wanted = cleanName(name);
    if (!wanted || wanted === member.name) return;
    member.name = uniqueName(wanted, this.data.members.filter((m) => m !== member));
    await this.commit();
  }

  /** Deletes a member from the lists. The caller decides what happens to leadership and the round. */
  forget(id) {
    const { data } = this;
    data.members = data.members.filter((m) => m.id !== id);
    for (const vote of data.votes) vote.by = vote.by.filter((v) => v !== id);
    data.votes = data.votes.filter((v) => v.by.length);
    if (data.game) data.game.players = data.game.players.filter((p) => p !== id);
  }

  async remove(id, reason = null) {
    const { data, hub } = this;
    const { game } = data;
    const name = this.member(id).name;
    for (const ws of hub.socketsOf(id)) hub.drop(ws, reason);
    this.forget(id);
    if (!data.members.length) return hub.erase();
    if (game && ((game.mode === 'game' && game.hostId === id) || !game.players.length || this.abandoned(Date.now()))) {
      this.finish('host-left');
      this.over.by = name;
    }
    if (data.leaderId === id) {
      const latest = [...data.members].sort((a, b) => (b.awaySince ?? 0) - (a.awaySince ?? 0))[0];
      data.leaderId = (this.nextLeader() ?? latest).id;
    }
    await this.commit(data.game === game ? undefined : { over: this.over });
  }

  /** Whoever hosts the running game, otherwise whoever has been in the group the longest. */
  nextLeader() {
    const present = this.presence();
    const { members, game, leaderId } = this.data;
    const here = members.filter((m) => m.id !== leaderId && present.has(m.id));
    return here.find((m) => m.id === game?.hostId) ?? here[0] ?? null;
  }

  /** When leadership is due to pass on, or null while the leader is here or nobody else is. */
  leadDue() {
    const leader = this.member(this.data.leaderId);
    if (!leader.awaySince || !this.nextLeader()) return null;
    return Math.max(leader.awaySince, this.data.openAt) + LEADER_GRACE;
  }

  passLead(now) {
    const due = this.leadDue();
    if (due === null || now < due) return false;
    this.data.leaderId = this.nextLeader().id;
    return true;
  }

  /** When the running round ends because its host (or in a race everybody) stays away. */
  roundDue() {
    const { game, members } = this.data;
    if (!game) return null;
    const needed = members.filter((m) => (game.mode === 'game' ? m.id === game.hostId : game.players.includes(m.id)));
    if (!needed.length) return 0;
    if (needed.some((m) => !m.awaySince)) return null;
    return Math.max(...needed.map((m) => m.awaySince)) + ROUND_HOST_GRACE;
  }

  async disconnected(pid) {
    const member = this.member(pid);
    if (!member || this.hub.socketsOf(pid).length) return;
    member.awaySince = Date.now();
    await this.commit();
  }

  async alarm() {
    const { data, hub } = this;
    const now = Date.now();
    hub.dropStale(now);
    const present = this.presence();
    let changed = false;
    for (const member of data.members) {
      if (member.awaySince || present.has(member.id)) continue; // a deploy drops sockets without a close event
      member.awaySince = now;
      changed = true;
    }
    const idleSince = (m) => now - (m.awaySince ?? now);
    if (data.members.every((m) => idleSince(m) >= GROUP_MAX_IDLE)) {
      for (const ws of hub.ctx.getWebSockets()) hub.drop(ws, 'expired');
      return hub.erase();
    }
    for (const member of data.members.filter((m) => m.id !== data.leaderId && idleSince(m) >= GROUP_MAX_IDLE)) {
      this.forget(member.id);
      changed = true;
    }
    changed = this.passLead(now) || changed;
    const { game } = data;
    const due = this.roundDue();
    if (due !== null && now >= due) {
      this.finish(game.mode === 'game' ? 'host-left' : 'empty', game.hostId);
      changed = true;
    }
    if (changed) await this.commit(data.game === game ? undefined : { over: this.over });
    else await this.schedule();
  }

  async schedule() {
    const { data, hub } = this;
    if (hub.group !== this) return;
    const now = Date.now();
    const due = [];
    let connected = false;
    for (const ws of hub.ctx.getWebSockets()) {
      const state = ws.deserializeAttachment();
      if (!state || state.gone) continue;
      if (state.pid) connected = true;
      else due.push(state.at + HELLO_TIMEOUT);
    }
    if (connected) due.push(now + (data.game ? GROUP_SWEEP_PLAYING : GROUP_SWEEP_IDLE));
    else due.push(Math.max(...data.members.map((m) => m.awaySince ?? now)) + GROUP_MAX_IDLE);
    for (const time of [this.leadDue(), this.roundDue()]) if (time !== null) due.push(time);
    await hub.wakeAt(Math.min(...due));
  }
}

/** One object for the whole site: which device wants which idea, and a running count per idea. */
export class Wishes extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.tokens = WISH_BURST;
    this.refilledAt = Date.now();
    this.sql.exec('CREATE TABLE IF NOT EXISTS votes (device TEXT NOT NULL, idea TEXT NOT NULL, PRIMARY KEY (device, idea)) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS counts (idea TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID');
    // Counted on the fly, so waking up reads a handful of rows and not every vote.
    this.counts = new Map(this.sql.exec('SELECT idea, n FROM counts').toArray().map((row) => [row.idea, row.n]));
  }

  list() {
    return Object.fromEntries([...WISH_IDS].map((id) => [id, this.counts.get(id) ?? 0]));
  }

  /** Returns the new counts, or null if too much is being written. Repeating a vote changes nothing. */
  vote(device, idea, on) {
    const now = Date.now();
    this.tokens = Math.min(WISH_BURST, this.tokens + ((now - this.refilledAt) / SECOND) * WISH_WRITES_PER_SECOND);
    this.refilledAt = now;
    if (this.tokens < 1) return null;
    const known = this.sql.exec('SELECT 1 FROM votes WHERE device = ? AND idea = ?', device, idea).toArray().length > 0;
    if (known === on) return this.list();
    this.tokens -= 1;
    const count = Math.max(0, (this.counts.get(idea) ?? 0) + (on ? 1 : -1));
    this.ctx.storage.transactionSync(() => {
      if (on) this.sql.exec('INSERT INTO votes (device, idea) VALUES (?, ?)', device, idea);
      else this.sql.exec('DELETE FROM votes WHERE device = ? AND idea = ?', device, idea);
      this.sql.exec('INSERT INTO counts (idea, n) VALUES (?, ?) ON CONFLICT (idea) DO UPDATE SET n = excluded.n', idea, count);
    });
    this.counts.set(idea, count);
    return this.list();
  }
}
