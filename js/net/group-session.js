// The group this browser belongs to: seat, connection, shared state, and one `net` object per round.
// The seat (code and secret) lives in localStorage and is good for 30 unused days. Only one tab at a time
// holds the connection (Web Lock); others wait and take over when it closes.
import { emit, newSecret, openConnection, requestCode, subscribe, transportFor } from './connection.js';
import { storedName } from './ui.js';

const STORAGE_SEAT = 'spielzone_gruppe';
const LOCK = 'spielzone_gruppe';
const CODE = '[A-HJ-NP-Z2-9]{6}';
// '#/gruppe/CODE' is the invitation. '#/<game>?gruppe=CODE-7' is the address while round 7 runs.
const INVITE_PATTERN = new RegExp(`^#/(?:gruppe/|[a-z0-9-]+\\?gruppe=)(${CODE})(?:-\\d+)?$`, 'i');
const TYPED_PATTERN = new RegExp(`(?:^|gruppe[/=])(${CODE})(?:-\\d+)?$`, 'i');

export function parseGroupHash(hash) {
  return INVITE_PATTERN.exec(hash || '')?.[1].toUpperCase() ?? null;
}

/** Accepts 'k7q f2m', 'K7QF2M' and a pasted link. */
export function parseTypedCode(text) {
  return TYPED_PATTERN.exec(text.replace(/[\s.]+/g, ''))?.[1].toUpperCase() ?? null;
}

export function groupUrl(code) {
  return `${location.origin}${location.pathname}#/gruppe/${code}`;
}

let memorySeat = null; // private mode without storage

function readSeat() {
  try {
    const seat = JSON.parse(localStorage.getItem(STORAGE_SEAT));
    if (typeof seat?.code === 'string' && typeof seat.secret === 'string') return seat;
  } catch {
    // unreadable counts as none
  }
  return memorySeat;
}

function writeSeat(seat) {
  memorySeat = seat;
  try {
    if (seat) localStorage.setItem(STORAGE_SEAT, JSON.stringify(seat));
    else localStorage.removeItem(STORAGE_SEAT);
  } catch {
    // the in-memory copy lasts until the page is closed
  }
}

// Rounds this tab has walked out of: a reload must not pull the player back in.
const leftRound = {
  key: 'spielzone_gruppe_raus',
  value: null,
  get() {
    try {
      return sessionStorage.getItem(this.key) ?? this.value;
    } catch {
      return this.value;
    }
  },
  set(value) {
    this.value = value;
    try {
      sessionStorage.setItem(this.key, value);
    } catch {
      // the copy above is enough without a reload
    }
  },
};

/**
 * phase:
 *   none          no group
 *   elsewhere     another tab holds the group
 *   connecting    first connection of this visit (failed = the server did not answer yet)
 *   online
 *   reconnecting  was online, state is the last known one
 */
export function createGroupSession() {
  const changeListeners = new Set(); // fn()
  const roundListeners = new Set(); // fn(game | null, over | null): the running round changed
  const noteListeners = new Set(); // fn(kind, detail): 'deny', 'ended'

  let phase = 'none';
  let failed = false;
  let seat = null;
  let selfId = '';
  let state = { leaderId: '', members: [], game: null, votes: [] };
  let connection = null;
  let releaseLock = null;
  let roundNet = null;

  const changed = () => emit(changeListeners);
  const send = (msg) => connection?.send(JSON.stringify(msg));
  const roundKey = (n) => `${seat?.code}-${n}`;

  /* ---- One tab at a time ---- */

  function takeLock(mode) {
    if (!navigator.locks) return Promise.resolve(true);
    return new Promise((resolve) => {
      const hold = (lock) => {
        if (!lock) return resolve(false);
        return new Promise((release) => {
          releaseLock = release;
          resolve(true);
        });
      };
      const options = mode === 'steal' ? { steal: true } : mode === 'try' ? { ifAvailable: true } : {};
      navigator.locks.request(LOCK, options, hold).catch(() => {
        // stolen: the group was opened in another tab
        if (releaseLock) stepAside();
      });
    });
  }

  function dropLock() {
    releaseLock?.();
    releaseLock = null;
  }

  function stepAside() {
    disconnect();
    if (!seat) return;
    phase = 'elsewhere';
    changed();
    if (!navigator.locks) return; // no way to tell when the other tab closes
    takeLock('wait').then(() => {
      // The other tab is gone. Its group may have changed or been left in the meantime.
      if (phase !== 'elsewhere') return dropLock();
      seat = readSeat();
      if (seat) connect();
      else clear();
    });
  }

  /* ---- Connection ---- */

  function disconnect() {
    connection?.close();
    connection = null;
    dropLock();
    if (state.game) setState({ ...state, game: null }, null);
  }

  function clear() {
    disconnect();
    seat = null;
    selfId = '';
    state = { leaderId: '', members: [], game: null, votes: [] };
    phase = 'none';
    failed = false;
    changed();
  }

  function connect() {
    phase = 'connecting';
    failed = false;
    changed();
    connection?.close();
    connection = openConnection({
      path: `/api/groups/${seat.code}/ws`,
      patient: true,
      hello() {
        const [code, n] = (leftRound.get() ?? '').split('-');
        return { t: 'hello', name: storedName(), secret: seat.secret, out: code === seat.code ? Number(n) : undefined };
      },
      onMessage: receive,
      onLost(attempts) {
        phase = selfId ? 'reconnecting' : 'connecting';
        failed = attempts >= 3;
        changed();
      },
    });
  }

  function receive(msg) {
    if (msg.t === 'msg') {
      if (msg.r === roundNet?.n) roundNet.receive(msg);
    } else if (msg.t === 'welcome') {
      connection.accepted();
      selfId = msg.id;
      phase = 'online';
      failed = false;
      setState(msg, null, true);
    } else if (msg.t === 'group') {
      setState(msg, msg.over ?? null);
    } else if (msg.t === 'deny') {
      emit(noteListeners, 'deny', msg.why);
    } else if (msg.t === 'error') {
      if (msg.code === 'busy') return; // closes and is tried again
      if (msg.code === 'replaced') return stepAside();
      if (msg.code === 'rate' || msg.code === 'bad') return; // the back-off gives it time
      writeSeat(null);
      clear();
      emit(noteListeners, 'ended', msg.code);
    }
  }

  function setState(next, over, rejoined = false) {
    const before = state.game?.n ?? 0;
    state = { leaderId: next.leaderId, members: next.members, game: next.game, votes: next.votes };
    roundNet?.playersChanged(rejoined);
    changed();
    if ((state.game?.n ?? 0) !== before) emit(roundListeners, state.game, over);
  }

  /* ---- The net object of one round ---- */

  function openRound() {
    const { game } = state;
    roundNet?.close();
    const { n, hostId } = game;
    const messageListeners = new Map();
    const playerListeners = new Set();
    let players = [];
    let signature = '';

    function refresh() {
      if (state.game?.n !== n) return false; // the round is over: keep the last list
      players = state.game.players
        .map((id) => state.members.find((m) => m.id === id))
        .filter(Boolean)
        .map((m) => ({ id: m.id, name: m.name, isHost: m.id === hostId, connected: state.game.in.includes(m.id) }));
      const next = JSON.stringify(players);
      const differs = next !== signature;
      signature = next;
      return differs;
    }
    refresh();

    const active = () => (roundNet?.n === n ? connection : null);
    const net = Object.freeze({
      selfId,
      isHost: hostId === selfId,
      code: `${seat.code}-${n}`, // new for every round: games keep their table under it
      inviteCode: seat.code, // for showing to people
      get rtt() {
        return active()?.rtt ?? null;
      },
      players: () => players.map((p) => ({ ...p })),
      ...transportFor(active, n),
      on(type, fn) {
        let set = messageListeners.get(type);
        if (!set) messageListeners.set(type, (set = new Set()));
        return subscribe(set, fn);
      },
      onPlayers: (fn) => subscribe(playerListeners, fn),
    });

    roundNet = {
      n,
      receive(msg) {
        const set = messageListeners.get(msg.type);
        if (set) emit(set, msg.data, msg.from);
      },
      playersChanged(rejoined) {
        if (refresh() || (rejoined && state.game?.n === n)) emit(playerListeners, net.players());
      },
      close() {
        messageListeners.clear();
        playerListeners.clear();
        if (roundNet?.n === n) roundNet = null;
      },
    };
    return net;
  }

  /* ---- Joining and leaving ---- */

  /** Takes a seat in a group without touching the present one. Rejects with `.reason`. */
  function claimSeat(code, secret) {
    return new Promise((resolve, reject) => {
      const fail = (reason) => {
        trial.close();
        reject(Object.assign(new Error('could not join'), { reason }));
      };
      const trial = openConnection({
        path: `/api/groups/${code}/ws`,
        hello: () => ({ t: 'hello', name: storedName(), secret }),
        onMessage(msg) {
          if (msg.t === 'error' && msg.code !== 'busy') return fail(msg.code);
          if (msg.t !== 'welcome') return;
          trial.close(); // the seat stays ours, the real connection follows at once
          resolve();
        },
        giveUp: (attempts) => attempts >= 3,
        onGiveUp: () => fail('unreachable'),
      });
    });
  }

  async function enterGroup(code, secret) {
    if (seat) leave();
    seat = { code, secret };
    writeSeat(seat);
    await takeLock('steal');
    if (seat?.code === code) connect();
  }

  function leave() {
    if (phase === 'online') send({ t: 'leave' });
    writeSeat(null);
    clear();
  }

  return {
    get phase() {
      return phase;
    },
    get failed() {
      return failed;
    },
    get code() {
      return seat?.code ?? null;
    },
    get selfId() {
      return selfId;
    },
    get online() {
      return phase === 'online';
    },
    get isLeader() {
      return Boolean(selfId) && state.leaderId === selfId;
    },
    get leader() {
      return state.members.find((m) => m.id === state.leaderId) ?? null;
    },
    get members() {
      return state.members;
    },
    get here() {
      return state.members.filter((m) => m.connected);
    },
    /** Somebody else is connected right now. */
    get hasCompany() {
      return phase === 'online' && state.members.some((m) => m.connected && m.id !== selfId);
    },
    get game() {
      return state.game;
    },
    get votes() {
      return state.votes;
    },
    /** This tab takes part in the running round and has not walked out of it. */
    get inRound() {
      // The server may still be sending states from before it heard about walking out.
      return Boolean(state.game?.in.includes(selfId)) && leftRound.get() !== roundKey(state.game.n);
    },
    nameOf: (id) => state.members.find((m) => m.id === id)?.name ?? '',
    onChange: (fn) => subscribe(changeListeners, fn),
    onRound: (fn) => subscribe(roundListeners, fn),
    onNote: (fn) => subscribe(noteListeners, fn),
    openRound,
    closeRound: () => roundNet?.close(),

    /** Founds a group. Throws with `.reason`. */
    async found(name) {
      const secret = newSecret();
      const code = await requestCode('/api/groups', { name, secret });
      await enterGroup(code, secret);
    },
    /** Joins a group and only then leaves the present one, so a dead code costs nothing. Throws with `.reason`. */
    async join(code) {
      const secret = newSecret();
      await claimSeat(code, secret);
      await enterGroup(code, secret);
    },
    leave,
    /** At page load: back into the stored group, unless another tab has it. */
    async restore() {
      seat = readSeat();
      if (!seat) return;
      phase = 'connecting';
      changed();
      if (await takeLock('try')) connect();
      else stepAside();
    },
    async takeOver() {
      seat = readSeat() ?? seat;
      if (!seat) return clear();
      phase = 'connecting';
      changed();
      await takeLock('steal');
      connect();
    },
    retry: () => connection?.retryNow(),

    start: ({ game, players }) =>
      send({
        t: 'start',
        after: state.game?.n ?? 0,
        game: game.id,
        mode: game.online.mode === 'race' ? 'race' : 'game',
        min: game.online.min ?? 2,
        max: Math.min(12, game.online.max ?? 12),
        players,
      }),
    end: () => state.game && send({ t: 'end', r: state.game.n }),
    walkOut() {
      if (!state.game) return;
      leftRound.set(roundKey(state.game.n));
      send({ t: 'out', r: state.game.n });
    },
    walkIn() {
      if (!state.game) return;
      leftRound.set('');
      send({ t: 'in', r: state.game.n });
    },
    vote: (gameId, on) => send({ t: 'vote', game: gameId, on }),
    lead: (id) => send({ t: 'lead', to: id }),
    kick: (id) => send({ t: 'kick', id }),
    rename: (name) => send({ t: 'name', name }),
  };
}

/** Who plays when there are more people than seats: whoever has played least and longest ago. */
export function pickPlayers(members, seats, leaderId) {
  const order = new Map(members.map((m, i) => [m.id, m.id === leaderId ? -1 : i]));
  return [...members]
    .sort((a, b) => a.plays - b.plays || a.last - b.last || order.get(a.id) - order.get(b.id))
    .slice(0, seats)
    .map((m) => m.id);
}
