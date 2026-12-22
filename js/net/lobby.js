// Online UI: create or join a room, waiting room, connection notices and the live score bar for races.
// The portal only tells it which game and room, and mounts the game when asked to.
import { createRoom, joinRoom, hasSeat } from './client.js';

const STORAGE_NAME = 'spielzone_name';
const HASH_PATTERN = /^#\/([a-z0-9-]+)\?room=([A-Za-z0-9]{8})$/;
const SCORE_TYPE = '_race.score';
const SCORE_INTERVAL = 250;

const ERRORS = {
  'not-found': ['Raum nicht gefunden', 'Diesen Raum gibt es nicht oder nicht mehr. Frag nach einem neuen Link.'],
  full: ['Raum ist voll', 'Alle Plätze in diesem Raum sind belegt.'],
  'host-left': ['Der Host hat das Spiel verlassen', 'Der Raum wurde geschlossen.'],
  expired: ['Raum abgelaufen', 'Erstelle einen neuen Raum, um weiterzuspielen.'],
  replaced: ['In einem anderen Tab geöffnet', 'Dein Platz wird gerade in einem anderen Fenster verwendet.'],
  unreachable: ['Keine Verbindung', 'Der Online-Server ist nicht erreichbar.'],
  rate: ['Zu viele Anfragen', 'Warte einen Moment und versuche es dann erneut.'],
  bad: ['Verbindungsfehler', 'Lade die Seite neu und tritt dem Raum noch einmal bei.'],
};

/** '#/<gameId>?room=CODE' -> { gameId, code }, otherwise null. */
export function parseRoomHash(hash) {
  const match = HASH_PATTERN.exec(hash || '');
  return match ? { gameId: match[1], code: match[2].toUpperCase() } : null;
}

export function roomUrl(gameId, code) {
  return `${location.origin}${location.pathname}#/${gameId}?room=${code}`;
}

function ensureStyles() {
  if (document.querySelector('link[href$="js/net/online.css"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('./online.css', import.meta.url).href;
  document.head.appendChild(link);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className, onClick) {
  const node = el('button', `btn ${className}`, label);
  node.type = 'button';
  if (onClick) node.addEventListener('click', onClick);
  return node;
}

function storedName() {
  try {
    return localStorage.getItem(STORAGE_NAME) || '';
  } catch {
    return '';
  }
}

function storeName(name) {
  try {
    localStorage.setItem(STORAGE_NAME, name);
  } catch {
    // only a convenience
  }
}

/**
 * options:
 *   container   element that holds the game mount (the player stage); must be positioned
 *   game        registry entry: { id, title, online: { min, max, mode: 'game' | 'race' } }
 *   code        room code from the link, or null to create a room
 *   onCode(code)    a room was created: put roomUrl() into the address bar
 *   onStart(net)    mount the game now; net is undefined for 'race' games
 *   onRound(round)  race only: the host started another round, restart the running game
 *   onEnd(reason)   the room is gone: destroy the running game (the lobby shows why)
 *   onExit(action)  'close' = close the player, 'solo' = drop the lobby and play offline
 *   onChange()      membership or game state changed: re-read isHost, started, otherCount
 *   soloLabel       text of the button that leads to offline play
 */
export function createLobby({
  container,
  game,
  code = null,
  soloLabel = 'Allein spielen',
  onCode,
  onStart,
  onRound,
  onEnd,
  onExit,
  onChange,
}) {
  ensureStyles();

  const mode = game.online?.mode === 'race' ? 'race' : 'game';
  // Party games bring their own waiting room: the host starts the room at once and the game's setup screen
  // is the only one. Games ask for the share dialog with a bubbling 'spielzone:invite' event.
  const instant = mode === 'game' && game.category === 'party';
  const minPlayers = instant ? 1 : (game.online?.min ?? 2);
  const maxPlayers = Math.min(12, game.online?.max ?? 12);
  const touch = window.matchMedia('(pointer: coarse)').matches;

  let roomCode = code ? code.toUpperCase() : null;
  let session = null;
  let screen = '';
  let playing = false;
  let startSent = false;
  let round = 0;
  let destroyed = false;
  let subscriptions = [];
  let lobbyView = null;
  let toastTimer = 0;
  let scoreTimer = 0;
  let myScore = 0;
  let myBest = 0;
  const scores = new Map(); // player id -> best score in the current round

  container.classList.add('net-host');

  const layer = el('div', 'net-layer');
  const sheet = el('div', 'net-sheet');
  sheet.setAttribute('role', 'group');
  layer.appendChild(sheet);

  const toast = el('div', 'net-toast');
  toast.setAttribute('role', 'status');
  toast.hidden = true;

  const bar = el('div', 'net-bar');
  const board = el('ol', 'net-scores');
  board.setAttribute('aria-label', 'Punktestand');
  const actions = el('div', 'net-bar-actions');
  const roundBtn = button('Neue Runde', 'btn-secondary', (e) => {
    session?.start();
    refocus(e);
  });
  actions.append(roundBtn);
  bar.append(board, actions);

  container.append(layer, toast);

  // After a mouse or touch press, give the keyboard back to the game.
  function refocus(e) {
    if (e.detail) container.focus?.({ preventScroll: true });
  }

  function show(name, title, ...content) {
    screen = name;
    lobbyView = null;
    layer.hidden = false;
    const heading = el('h2', 'net-title', title);
    sheet.setAttribute('aria-label', title);
    sheet.replaceChildren(el('p', 'net-eyebrow', `Online · ${game.title}`), heading, ...content);
  }

  function setNotice(text, lasting = false) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toast.hidden = !text;
    if (text && !lasting) toastTimer = setTimeout(updateNotice, 2200);
  }

  // The notice that reflects the connection, as opposed to short confirmations.
  function updateNotice() {
    if (destroyed || !session || session.status === 'ended') return setNotice('', true);
    if (session.status === 'reconnecting') return setNotice('Verbindung unterbrochen, verbinde neu …', true);
    const host = session.net.players().find((p) => p.isHost);
    if (session.status === 'online' && host && !host.connected) {
      return setNotice('Der Host ist gerade nicht verbunden, bitte warten …', true);
    }
    setNotice('', true);
  }

  /* ---- Screens ---- */

  function showNameForm({ create }) {
    const form = el('form', 'net-form');
    const label = el('label', 'net-label', 'Dein Name');
    const input = el('input', 'net-input');
    input.type = 'text';
    input.name = 'nickname';
    input.maxLength = 16;
    input.autocomplete = 'nickname';
    input.enterKeyHint = 'go';
    input.spellcheck = false;
    input.value = storedName();
    input.placeholder = 'Spieler';
    label.appendChild(input);

    const primary = el('button', 'btn btn-primary net-primary', create ? 'Raum erstellen' : 'Beitreten');
    primary.type = 'submit';
    const secondary = create
      ? button(soloLabel, 'btn-secondary', () => onExit?.('solo'))
      : button('Abbrechen', 'btn-secondary', () => onExit?.('close'));

    form.append(label, primary, secondary);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = input.value.trim();
      storeName(name);
      if (create) createAndJoin(name);
      else join(name);
    });

    const intro = create
      ? mode === 'race'
        ? 'Jeder spielt für sich, die Punkte aller siehst du live.'
        : 'Erstelle einen Raum und schick den Link an deine Mitspieler.'
      : 'Du wurdest zu einer Runde eingeladen.';
    show(create ? 'create' : 'join', create ? 'Zusammen spielen' : 'Raum beitreten', el('p', 'net-text', intro), form);
    if (!touch) requestAnimationFrame(() => input.isConnected && input.focus({ preventScroll: true }));
  }

  function showConnecting() {
    show('connecting', 'Verbinde …', button('Abbrechen', 'btn-secondary', () => onExit?.('close')));
  }

  function showLobby() {
    const linkRow = el('div', 'net-link');
    const link = el('input', 'net-input');
    link.type = 'text';
    link.readOnly = true;
    link.value = roomUrl(game.id, roomCode);
    link.setAttribute('aria-label', 'Einladungslink');
    link.addEventListener('focus', () => link.select());
    linkRow.appendChild(link);

    const shareRow = el('div', 'net-row');
    if (navigator.share) shareRow.appendChild(button('Teilen', 'btn-secondary', () => share()));
    shareRow.appendChild(button('Link kopieren', 'btn-secondary', () => copy(link)));

    const count = el('p', 'net-eyebrow net-count');
    const list = el('ul', 'net-players');
    const hint = el('p', 'net-hint');
    const start = button('Starten', 'btn-primary net-primary', () => session?.start());
    const leave = button('Verlassen', 'btn-secondary', () => {
      teardownSession();
      onExit?.('close');
    });

    show('lobby', 'Warteraum', linkRow, shareRow, count, list, hint, start, leave);
    lobbyView = { count, list, hint, start };
    updateLobby();
  }

  function updateLobby() {
    if (!lobbyView || !session) return;
    const players = session.net.players();
    const { isHost, selfId } = session.net;
    const present = players.filter((p) => p.connected).length;

    lobbyView.count.textContent = `${players.length} von ${session.max} Spielern`;
    lobbyView.list.replaceChildren(
      ...players.map((p) => {
        const item = el('li', p.connected ? 'net-player' : 'net-player is-away');
        item.append(el('span', 'net-dot'), el('span', 'net-name', p.name));
        const tags = [p.isHost && 'Host', p.id === selfId && 'Du', !p.connected && 'getrennt'].filter(Boolean);
        if (tags.length) item.append(el('span', 'net-tag', tags.join(' · ')));
        return item;
      }),
    );

    const needed = session.min;
    lobbyView.start.hidden = !isHost;
    lobbyView.start.disabled = present < needed || session.status !== 'online';
    if (!isHost) lobbyView.hint.textContent = 'Der Host startet das Spiel.';
    else if (present < needed) lobbyView.hint.textContent = `Zum Starten braucht es ${needed} Spieler.`;
    else lobbyView.hint.textContent = 'Alle da? Dann los. Nachzügler können später dazukommen.';
  }

  function showError(reason) {
    const [title, text] = ERRORS[reason] || ERRORS.bad;
    const buttons = [];
    if (reason === 'replaced') {
      buttons.push(button('Hier weiterspielen', 'btn-primary net-primary', () => {
        showConnecting();
        session.resume();
      }));
    } else if (reason === 'unreachable' || reason === 'rate') {
      buttons.push(button('Erneut versuchen', 'btn-primary net-primary', () => {
        if (!session) return showNameForm({ create: !roomCode });
        showConnecting();
        session.resume();
      }));
    } else {
      buttons.push(button(soloLabel, 'btn-primary net-primary', () => onExit?.('solo')));
    }
    buttons.push(button('Zum Katalog', 'btn-secondary', () => onExit?.('close')));
    show('error', title, el('p', 'net-text', text), ...buttons);
  }

  /* ---- Session ---- */

  async function createAndJoin(name) {
    showConnecting();
    try {
      const room = await createRoom({ gameId: game.id, min: minPlayers, max: maxPlayers });
      if (destroyed) return;
      roomCode = room.code;
    } catch (error) {
      if (!destroyed) showError(error.reason || 'unreachable');
      return;
    }
    onCode?.(roomCode);
    join(name);
  }

  function join(name) {
    showConnecting();
    teardownSession();
    session = joinRoom({ gameId: game.id, code: roomCode, name });
    subscriptions = [
      session.onStatus(sync),
      session.onStart((next) => {
        if (!playing) return sync();
        if (next > round) newRound(next);
      }),
      session.onEnd(ended),
      session.net.onPlayers(() => {
        updateLobby();
        updateNotice();
        if (playing && mode === 'race') {
          renderScores();
          scheduleScore(); // a newcomer or returning player needs my score
        }
        onChange?.();
      }),
    ];
    if (mode === 'race') {
      subscriptions.push(
        session.net.on(SCORE_TYPE, (data, from) => {
          const best = Math.floor(Number(data?.best));
          if (data?.round !== round || !(best >= 0 && best < 1e12)) return;
          scores.set(from, best);
          renderScores();
        }),
      );
    }
  }

  // Brings the screen in line with the session: waiting room, game, or a connection notice.
  function sync() {
    if (destroyed || !session || session.status === 'ended') return;
    updateNotice();
    if (session.status !== 'online') {
      startSent = false;
      return updateLobby();
    }
    if (session.round > 0) {
      if (!playing) begin();
    } else if (instant && session.net.isHost) {
      if (!startSent) {
        startSent = true;
        session.start();
      }
    } else if (screen !== 'lobby') {
      showLobby();
    } else {
      updateLobby();
    }
  }

  function begin() {
    playing = true;
    screen = 'playing';
    lobbyView = null;
    round = session.round;
    layer.hidden = true;
    sheet.replaceChildren();
    if (mode === 'race') {
      resetScores();
      actions.hidden = !session.net.isHost;
      container.prepend(bar);
      container.classList.add('net-with-bar');
      renderScores();
    }
    onStart?.(mode === 'race' ? undefined : session.net);
    onChange?.();
  }

  function newRound(next) {
    round = next;
    if (mode !== 'race') return;
    resetScores();
    renderScores();
    setNotice(`Runde ${round}`);
    onRound?.(round);
  }

  function ended(reason) {
    const wasPlaying = playing;
    playing = false;
    setNotice('', true);
    if (wasPlaying) onEnd?.(reason);
    if (destroyed) return;
    showError(reason);
    onChange?.();
  }

  function teardownSession() {
    for (const off of subscriptions) off();
    subscriptions = [];
    session?.leave();
    session = null;
    playing = false;
    startSent = false;
  }

  /* ---- Race score bar ---- */

  function resetScores() {
    scores.clear();
    myScore = 0;
    myBest = 0;
  }

  function renderScores() {
    if (!session) return;
    const { selfId } = session.net;
    const rows = session.net
      .players()
      .map((p, order) => ({ ...p, order, best: p.id === selfId ? myBest : scores.get(p.id) || 0 }))
      .sort((a, b) => b.best - a.best || a.order - b.order);
    const scroll = board.scrollLeft;
    board.replaceChildren(
      ...rows.map((row, i) => {
        const classes = ['net-score'];
        if (row.id === selfId) classes.push('is-self');
        if (!row.connected) classes.push('is-away');
        const item = el('li', classes.join(' '));
        item.append(
          el('span', 'net-rank', String(i + 1)),
          el('span', 'net-name', row.name),
          el('strong', 'net-points', row.best.toLocaleString('de-DE')),
        );
        return item;
      }),
    );
    board.scrollLeft = scroll;
  }

  // Scores can change every frame: draw and send at most four times a second.
  function scheduleScore() {
    if (scoreTimer) return;
    scoreTimer = setTimeout(() => {
      scoreTimer = 0;
      if (!playing) return;
      renderScores();
      session?.net.send(SCORE_TYPE, { round, score: myScore, best: myBest });
    }, SCORE_INTERVAL);
  }

  function reportScore(score) {
    if (mode !== 'race' || !playing) return;
    myScore = Math.max(0, Math.floor(Number(score) || 0));
    myBest = Math.max(myBest, myScore);
    scheduleScore();
  }

  /* ---- Invite link ---- */

  async function copy(field) {
    const url = roomUrl(game.id, roomCode);
    try {
      await navigator.clipboard.writeText(url);
      return setNotice('Link kopiert');
    } catch {
      // no clipboard permission (or plain http): fall back to selecting the text
    }
    if (field?.isConnected) {
      field.focus();
      field.select();
      setNotice(document.execCommand?.('copy') ? 'Link kopiert' : 'Link ist markiert, bitte kopieren');
    } else {
      window.prompt('Link zum Teilen', url);
    }
  }

  async function share() {
    if (!roomCode) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: game.title, text: `Spiel mit mir ${game.title}`, url: roomUrl(game.id, roomCode) });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    await copy(sheet.querySelector('.net-link input'));
  }

  /* ---- Entry ---- */

  container.addEventListener('spielzone:invite', share);

  if (!roomCode) showNameForm({ create: true });
  else if (hasSeat(roomCode)) join(storedName()); // reload: straight back into the seat
  else showNameForm({ create: false });

  return {
    get code() {
      return roomCode;
    },
    get isHost() {
      return Boolean(session?.net.isHost);
    },
    get started() {
      return playing;
    },
    /** Other people currently connected, e.g. to confirm before the host closes the room. */
    get otherCount() {
      if (!session || session.status === 'ended') return 0;
      return session.net.players().filter((p) => p.connected && p.id !== session.net.selfId).length;
    },
    reportScore,
    share,
    /** Leaves the room (the host closes it) and removes all online UI. */
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimeout(toastTimer);
      clearTimeout(scoreTimer);
      teardownSession();
      container.removeEventListener('spielzone:invite', share);
      layer.remove();
      toast.remove();
      bar.remove();
      container.classList.remove('net-host', 'net-with-bar');
    },
  };
}
