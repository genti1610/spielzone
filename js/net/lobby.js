// Single rooms: create or join a room, waiting room, connection notices.
// The portal only tells it which game and room, and mounts the game when asked to. Groups: see table.js.
import { createRoom, joinRoom, hasSeat } from './client.js';
import { createRaceBar } from './race.js';
import { button, createSheet, el, nameField, shareLink, shareNote, storeName, storedName } from './ui.js';
import { field, t } from '../i18n.js';

const HASH_PATTERN = /^#\/([a-z0-9-]+)\?room=([A-Za-z0-9]{8})$/;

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

/**
 * options:
 *   container   element that holds the game mount (the player stage); must be positioned
 *   game        registry entry: { id, title, online: { min, max, mode: 'game' | 'race' } }
 *   code        room code from the link, or null to create a room
 *   onCode(code)    a room was created: put roomUrl() into the address bar
 *   onStart(net)    mount the game now; races get net too, for a common seed and an immediate start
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
  soloLabel = t('Allein spielen'),
  onCode,
  onStart,
  onRound,
  onEnd,
  onExit,
  onChange,
}) {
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
  let race = null;
  const ui = createSheet(container);
  const { sheet } = ui;

  function show(name, title, ...content) {
    screen = name;
    lobbyView = null;
    ui.show({ title, eyebrow: field(game, 'title') }, ...content);
  }

  function setNotice(text, lasting = false) {
    ui.notice(text, lasting ? undefined : updateNotice);
  }

  // The notice that reflects the connection, as opposed to short confirmations.
  function updateNotice() {
    if (destroyed || !session || session.status === 'ended') return setNotice('', true);
    if (session.status === 'reconnecting') return setNotice(t('Verbindung unterbrochen, verbinde neu …'), true);
    const host = session.net.players().find((p) => p.isHost);
    if (session.status === 'online' && host && !host.connected) {
      return setNotice(t('Der Host ist gerade nicht verbunden, bitte warten …'), true);
    }
    setNotice('', true);
  }

  /* ---- Screens ---- */

  function showNameForm({ create }) {
    const form = el('form', 'net-form');
    const { wrap: label, input } = nameField();
    const primary = el('button', 'btn btn-primary net-primary', t(create ? 'Raum erstellen' : 'Beitreten'));
    primary.type = 'submit';
    const secondary = create
      ? button(soloLabel, 'btn-secondary', () => onExit?.('solo'))
      : button(t('Abbrechen'), 'btn-secondary', () => onExit?.('close'));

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
        ? t('Jeder spielt für sich, die Punkte aller siehst du live.')
        : t('Erstelle einen Raum und schick den Link an deine Mitspieler.')
      : t('Du wurdest zu einer Runde eingeladen.');
    show(create ? 'create' : 'join', t(create ? 'Zusammen spielen' : 'Raum beitreten'), el('p', 'net-text', intro), form);
    if (!touch) requestAnimationFrame(() => input.isConnected && input.focus({ preventScroll: true }));
  }

  function showConnecting() {
    show('connecting', t('Verbinde …'), button(t('Abbrechen'), 'btn-secondary', () => onExit?.('close')));
  }

  function showLobby() {
    const linkRow = el('div', 'net-link');
    const link = el('input', 'net-input');
    link.type = 'text';
    link.readOnly = true;
    link.value = roomUrl(game.id, roomCode);
    link.setAttribute('aria-label', t('Einladungslink'));
    link.addEventListener('focus', () => link.select());
    linkRow.appendChild(link);

    const shareRow = el('div', 'net-row');
    if (navigator.share) shareRow.appendChild(button(t('Teilen'), 'btn-secondary', () => share()));
    shareRow.appendChild(button(t('Link kopieren'), 'btn-secondary', () => share({ copyOnly: true })));

    const count = el('p', 'net-count');
    const list = el('ul', 'net-players');
    const hint = el('p', 'net-hint');
    const start = button(t('Starten'), 'btn-primary net-primary', () => session?.start());
    const leave = button(t('Verlassen'), 'btn-secondary', () => {
      teardownSession();
      onExit?.('close');
    });

    show('lobby', t('Warteraum'), linkRow, shareRow, count, list, hint, start, leave);
    lobbyView = { count, list, hint, start };
    updateLobby();
  }

  function updateLobby() {
    if (!lobbyView || !session) return;
    const players = session.net.players();
    const { isHost, selfId } = session.net;
    const present = players.filter((p) => p.connected).length;

    lobbyView.count.textContent = t('{n} von {max} Spielern', { n: players.length, max: session.max });
    lobbyView.list.replaceChildren(
      ...players.map((p) => {
        const item = el('li', p.connected ? 'net-player' : 'net-player is-away');
        item.append(el('span', 'net-dot'), el('span', 'net-name', p.name));
        const tags = [p.isHost && t('Host'), p.id === selfId && t('Du'), !p.connected && t('getrennt')].filter(Boolean);
        if (tags.length) item.append(el('span', 'net-tag', tags.join(' · ')));
        return item;
      }),
    );

    const needed = session.min;
    lobbyView.start.hidden = !isHost;
    lobbyView.start.disabled = present < needed || session.status !== 'online';
    if (!isHost) lobbyView.hint.textContent = t('Der Host startet das Spiel.');
    else if (present < needed) lobbyView.hint.textContent = t('Zum Starten braucht es {n} Spieler.', { n: needed });
    else lobbyView.hint.textContent = t('Alle da? Dann los. Nachzügler können später dazukommen.');
  }

  function showError(reason) {
    const [title, text] = (ERRORS[reason] || ERRORS.bad).map((line) => t(line));
    const buttons = [];
    if (reason === 'replaced') {
      buttons.push(button(t('Hier weiterspielen'), 'btn-primary net-primary', () => {
        showConnecting();
        session.resume();
      }));
    } else if (reason === 'unreachable' || reason === 'rate') {
      buttons.push(button(t('Erneut versuchen'), 'btn-primary net-primary', () => {
        if (!session) return showNameForm({ create: !roomCode });
        showConnecting();
        session.resume();
      }));
    } else {
      buttons.push(button(soloLabel, 'btn-primary net-primary', () => onExit?.('solo')));
    }
    buttons.push(button(t('Zur Übersicht'), 'btn-secondary', () => onExit?.('close')));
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
        race?.playersChanged();
        onChange?.();
      }),
    ];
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
    ui.hide();
    if (mode === 'race') {
      race = createRaceBar({
        container,
        net: session.net,
        round,
        canRestart: () => Boolean(session?.net.isHost),
        onRestart: () => session?.start(),
      });
    }
    onStart?.(session.net);
    onChange?.();
  }

  function newRound(next) {
    round = next;
    if (mode !== 'race') return;
    race?.newRound(round);
    setNotice(t('Runde {n}', { n: round }));
    onRound?.(round);
  }

  function ended(reason) {
    const wasPlaying = playing;
    playing = false;
    endRace();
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

  function endRace() {
    race?.remove();
    race = null;
  }

  /* ---- Invite link ---- */

  async function share({ copyOnly = false } = {}) {
    if (!roomCode) return;
    const result = await shareLink({
      title: field(game, 'title'),
      text: t('Spiel mit mir {title}', { title: field(game, 'title') }),
      url: roomUrl(game.id, roomCode),
      field: sheet.querySelector('.net-link input'),
      copyOnly,
    });
    const note = shareNote(result);
    if (!destroyed && note) setNotice(note);
  }
  const onInvite = () => share();

  /* ---- Entry ---- */

  container.addEventListener('spielzone:invite', onInvite);

  if (!roomCode) showNameForm({ create: true });
  else if (hasSeat(roomCode)) join(storedName()); // reload: straight back into the seat
  else showNameForm({ create: false });

  return {
    kind: 'room',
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
    reportScore: (score) => race?.report(score),
    share,
    /** Leaves the room (the host closes it) and removes all online UI. */
    destroy() {
      if (destroyed) return;
      destroyed = true;
      teardownSession();
      endRace();
      container.removeEventListener('spielzone:invite', onInvite);
      ui.remove();
    },
  };
}
