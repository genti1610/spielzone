// What the player shows when a game is opened with the group: choosing players, proposing, waiting, playing.
// Same shape as the lobby of a single room, so the portal treats both alike.
import { createRaceBar } from './race.js';
import { pickPlayers } from './group-session.js';
import { field, t } from '../i18n.js';
import { button, coverOf, createSheet, el, icon, nameField, nameList, storeName } from './ui.js';

export function avatar(member, index) {
  const node = el('span', 'grp-avatar', Array.from(member.name)[0]?.toUpperCase() ?? '?');
  node.style.setProperty('--seat', String(index % 8));
  node.dataset.seat = String(index % 8);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

/**
 * options:
 *   container, game, group
 *   soloLabel
 *   inviteBlock()   element with code and share buttons (from group.js)
 *   onStart(net)    mount the game; races get net too, for a common seed and an immediate start
 *   onExit(action)  'close' | 'solo' | 'room' (invite for this game only)
 *   onChange()      re-read started, isHost, otherCount
 *   notify(text)    message that survives closing the player
 */
export function createTable({ container, game, group, soloLabel, inviteBlock, share, onStart, onExit, onChange, notify }) {
  const ui = createSheet(container);
  const gameTitle = field(game, 'title');
  const race = game.online.mode === 'race';
  const minSeats = game.online.min ?? 2;
  const maxSeats = Math.min(12, game.online.max ?? 12);

  let view = ''; // 'found' | 'choose' | 'propose' | 'bench' | 'leave' | '' while playing
  let playing = 0; // round number
  let net = null;
  let bar = null;
  let picked = null; // Set once the leader has changed the suggestion
  let starting = 0;
  let founding = false;
  let foundError = '';
  let destroyed = false;

  const solo = () => button(soloLabel, 'btn-secondary', () => onExit('solo'));
  const back = () => button(t('Zur Gruppe'), 'btn-secondary', () => onExit('close'));
  const text = (value) => el('p', 'net-text', value);
  const names = (ids) => nameList(ids.map((id) => (id === group.selfId ? t('du') : group.nameOf(id))));

  function show(next, title, ...content) {
    const same = view === next;
    const scroll = ui.sheet.parentElement.scrollTop;
    const focusKey = same ? document.activeElement?.dataset?.key : null;
    view = next;
    ui.show({ title }, next === 'leave' ? null : coverOf(game, 'net-cover'), ...content);
    if (!same) return;
    ui.sheet.parentElement.scrollTop = scroll;
    if (focusKey) ui.sheet.querySelector(`[data-key="${focusKey}"]`)?.focus({ preventScroll: true });
  }

  /* ---- Screens ---- */

  function showFound() {
    if (view === 'found' && !foundError && !founding) return;
    const form = el('form', 'net-form');
    const { wrap, input } = nameField();
    const submit = el('button', 'btn btn-primary net-primary', t(founding ? 'Einen Moment …' : 'Gruppe gründen'));
    submit.type = 'submit';
    submit.disabled = founding;
    form.append(wrap, submit);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      storeName(input.value.trim());
      founding = true;
      foundError = '';
      showFound();
      try {
        await group.found(input.value.trim());
      } catch (error) {
        foundError =
          t(error.reason === 'rate' ? 'Zu viele Anfragen. Warte kurz und versuche es noch einmal.' : 'Der Online-Server ist nicht erreichbar.');
      }
      founding = false;
      if (!destroyed) update();
    });
    const error = foundError ? el('p', 'net-error', foundError) : null;
    foundError = '';
    show(
      'found',
      t('Zusammen spielen'),
      text(t('Einmal einladen, den ganzen Abend spielen: Deine Gruppe bleibt zusammen, auch beim nächsten Spiel.')),
      form,
      error,
      solo(),
      button(t('Nur für dieses Spiel einladen'), 'btn-ghost', () => onExit('room')),
    );
  }

  function showConnecting() {
    show(
      'connecting',
      t(group.phase === 'elsewhere' ? 'In einem anderen Tab offen' : 'Verbinde …'),
      text(
        t(
          group.phase === 'elsewhere'
            ? 'Deine Gruppe läuft gerade in einem anderen Tab.'
            : group.failed
              ? 'Der Server antwortet gerade nicht. Wir versuchen es weiter.'
              : 'Deine Gruppe ist gleich da.',
        ),
      ),
      group.phase === 'elsewhere' ? button(t('Hier öffnen'), 'btn-primary net-primary', () => group.takeOver()) : null,
      solo(),
    );
  }

  function showChoose() {
    const here = group.here;
    const ids = new Set(here.map((m) => m.id));
    let chosen = picked ? [...picked].filter((id) => ids.has(id)) : pickPlayers(here, maxSeats, group.leader?.id);
    const chosenSet = new Set(chosen);
    const missing = Math.max(minSeats, 1) - here.length;
    if (missing > 0) {
      return show(
        'choose',
        gameTitle,
        text(
          here.length < 2
            ? t('Noch bist du allein. Schick den Link los, dann geht es hier weiter.')
            : t(missing === 1 ? 'Dafür braucht es {n} Leute. Eine Person fehlt noch.' : 'Dafür braucht es {n} Leute. {missing} fehlen noch.', { n: minSeats, missing }),
        ),
        inviteBlock(),
        solo(),
        back(),
      );
    }

    const tight = here.length > maxSeats;
    const list = el('div', 'grp-pick');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', t('Wer spielt mit?'));
    for (const member of here) {
      const on = chosenSet.has(member.id);
      const chip = button('', 'grp-chip', () => {
        picked = new Set(chosen);
        if (on) picked.delete(member.id);
        else picked.add(member.id);
        update();
      });
      chip.dataset.key = member.id;
      chip.setAttribute('aria-pressed', String(on));
      chip.disabled = !on && chosen.length >= maxSeats;
      const mark = el('span', 'grp-tick');
      if (on) mark.append(icon('check'));
      chip.append(avatar(member, group.members.indexOf(member)), el('span', 'net-name', member.id === group.selfId ? t('Du') : member.name), mark);
      list.append(chip);
    }
    const benched = here.filter((m) => !chosenSet.has(m.id)).map((m) => m.id);
    let hint = t('Alle spielen mit.');
    if (chosen.length < minSeats) hint = t('Mindestens {n} müssen mitspielen.', { n: minSeats });
    else if (benched.length === 1 && benched[0] === group.selfId) hint = t('Du setzt aus und bist beim nächsten Mal zuerst dran.');
    else if (benched.length) {
      const who = names(benched);
      hint = t(
        benched.length === 1
          ? '{names} setzt aus und ist beim nächsten Mal zuerst dran.'
          : '{names} setzen aus und sind beim nächsten Mal zuerst dran.',
        { names: who[0].toUpperCase() + who.slice(1) },
      );
    }
    const running = group.game;
    const start = button(
      t(starting ? 'Startet …' : running ? 'Beenden und starten' : benched.length ? 'Mit {n} starten' : 'Für alle starten', { n: chosen.length }),
      'btn-primary net-primary',
      () => {
        starting = setTimeout(() => {
          starting = 0;
          update();
        }, 3000);
        group.start({ game, players: chosen });
        update();
      },
    );
    start.dataset.key = 'start';
    start.disabled = Boolean(starting) || chosen.length < minSeats;
    show(
      'choose',
      gameTitle,
      text(tight ? t('Hier ist Platz für {n}. Wer spielt mit?', { n: maxSeats }) : t('Es öffnet sich gleich bei allen, die mitspielen.')),
      list,
      el('p', 'net-hint', hint),
      running ? el('p', 'net-hint', t('{title} läuft noch und wird dann für alle beendet.', { title: titleOf(running) })) : null,
      start,
      solo(),
    );
  }

  function showPropose() {
    const leader = group.leader?.name ?? t('Die Leitung');
    const vote = group.votes.find((v) => v.game === game.id);
    const mine = vote?.by.includes(group.selfId);
    const others = (vote?.by ?? []).filter((id) => id !== group.selfId);
    show(
      'propose',
      gameTitle,
      text(
        mine
          ? t('Vorgeschlagen. {name} sieht das und kann es starten.', { name: leader })
          : t('{name} startet die Spiele. Schlag dieses hier vor!', { name: leader }),
      ),
      others.length ? el('p', 'net-hint', t('Auch dafür: {names}', { names: names(others) })) : null,
      mine
        ? button(t('Vorschlag zurücknehmen'), 'btn-secondary', () => group.vote(game.id, false))
        : button(t('Vorschlagen'), 'btn-primary net-primary', () => {
            group.vote(game.id, true);
            onExit('close');
            notify(t('{title} vorgeschlagen', { title: gameTitle }));
          }),
      solo(),
      back(),
    );
  }

  function showBench() {
    const { players, max } = group.game;
    const mine = players.includes(group.selfId);
    const free = players.length < max;
    const active = group.game.in.length ? group.game.in : players;
    const row = el('div', 'grp-row');
    for (const id of active) {
      const index = group.members.findIndex((m) => m.id === id);
      if (index >= 0) row.append(avatar(group.members[index], index));
    }
    show(
      'bench',
      mine || free ? t('{title} läuft', { title: gameTitle }) : t('Diese Runde setzt du aus'),
      row,
      text(
        mine
          ? t('Du bist gerade draußen. Dein Platz ist noch frei.')
          : free
            ? t(active.length === 1 ? '{names} spielt schon. Ein Platz ist noch frei.' : '{names} spielen schon. Ein Platz ist noch frei.', { names: names(active) })
            : t(
                active.length === 1
                  ? '{names} spielt. Alle {max} Plätze sind besetzt, beim nächsten Spiel bist du zuerst dran.'
                  : '{names} spielen. Alle {max} Plätze sind besetzt, beim nächsten Spiel bist du zuerst dran.',
                { names: names(active), max },
              ),
      ),
      mine || free
        ? button(t(mine ? 'Zurück ins Spiel' : 'Mitspielen'), 'btn-primary net-primary', () => group.walkIn())
        : el('p', 'net-hint', t('Sobald die Runde vorbei ist, geht es hier von selbst weiter.')),
      button(t('Solange allein spielen'), 'btn-secondary', () => onExit('solo')),
      group.isLeader ? button(t('Runde für alle beenden'), 'btn-secondary', () => group.end()) : null,
      back(),
    );
  }

  function showLeave() {
    const canEnd = group.isLeader || (!race && net.isHost);
    const carriesGame = !race && net.isHost;
    const others = nameList(otherPlayers().map((p) => p.name));
    show(
      'leave',
      t('Zurück zur Gruppe?'),
      text(
        carriesGame && !group.isLeader
          ? t('Das Spiel läuft über dein Gerät. Gehst du raus, endet die Runde auch für {names}.', { names: others })
          : t(otherPlayers().length === 1 ? '{names} ist noch im Spiel.' : '{names} sind noch im Spiel.', { names: others }),
      ),
      canEnd ? button(t('Alle zurück zur Gruppe'), 'btn-primary net-primary', () => group.end()) : null,
      group.isLeader
        ? button(t('Noch eine Runde'), 'btn-secondary', () => again())
        : null,
      carriesGame ? null : button(t('Nur ich gehe raus'), 'btn-secondary', () => onExit('close')),
      button(t('Weiterspielen'), 'btn-secondary', () => {
        view = '';
        ui.hide();
        container.focus?.({ preventScroll: true });
      }),
    );
    ui.sheet.parentElement.classList.add('is-over');
  }

  /* ---- Round ---- */

  const otherPlayers = () => (net && playing ? net.players().filter((p) => p.connected && p.id !== net.selfId) : []);
  const titleOf = (running) => (running.game === game.id ? gameTitle : t('Ein anderes Spiel'));

  /** The same game once more, with the turn passing on if there are more people than seats. */
  function again() {
    group.start({ game, players: pickPlayers(group.here, maxSeats, group.leader?.id) });
  }

  function begin() {
    playing = group.game.n;
    view = '';
    ui.hide();
    net = group.openRound();
    net.onPlayers(() => {
      bar?.playersChanged();
      updateNotice();
      onChange();
    });
    if (race) {
      bar = createRaceBar({ container, net, round: playing, canRestart: () => group.isLeader, onRestart: again });
    }
    onStart(net);
    updateNotice();
    onChange();
  }

  function updateNotice() {
    if (destroyed) return;
    let notice = '';
    if (playing && group.phase === 'reconnecting') notice = t('Verbindung unterbrochen, verbinde neu …');
    else if (playing && !race) {
      const host = net.players().find((p) => p.isHost);
      if (host && !host.connected) notice = t('{name} ist gerade weg. Wir warten einen Moment …', { name: host.name });
    }
    ui.notice(notice);
  }

  /** Brings the screen in line with the group. The portal closes the table when its round is over. */
  function update() {
    if (destroyed) return;
    if (playing) {
      if (view === 'leave') showLeave();
      return updateNotice();
    }
    const running = group.game;
    if (view === 'bench' && group.online && !running) return; // the portal closes it
    if (group.phase === 'none') return showFound();
    if (!group.online) return showConnecting();
    if (running?.game === game.id) {
      if (group.inRound) return begin();
      return showBench();
    }
    if (group.isLeader) showChoose();
    else showPropose();
  }

  const offChange = group.onChange(update);
  const offNote = group.onNote((kind, why) => {
    if (kind !== 'deny') return;
    clearTimeout(starting);
    starting = 0;
    const messages = {
      few: 'Es sind nicht mehr genug Leute da.',
      full: 'Der letzte Platz ist gerade weg.',
      rate: 'Kurz durchatmen, das waren viele Klicks.',
    };
    if (messages[why]) ui.notice(t(messages[why]), updateNotice);
    update();
  });
  const onInvite = () => share();
  container.addEventListener('spielzone:invite', onInvite);

  return {
    kind: 'group',
    code: null,
    get isHost() {
      return Boolean(net?.isHost);
    },
    get started() {
      return Boolean(playing);
    },
    get round() {
      return playing;
    },
    /** Waiting while the others play. */
    get benched() {
      return view === 'bench';
    },
    get otherCount() {
      return otherPlayers().length;
    },
    share,
    reportScore: (score) => bar?.report(score),
    open: update,
    /** Asks first if leaving affects others. Returns false if nothing needs asking. */
    askToLeave() {
      if (!playing || group.game?.n !== playing || !group.online || !otherPlayers().length) return false;
      if (!group.isLeader && !(net.isHost && !race)) return false;
      showLeave();
      return true;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimeout(starting);
      offChange();
      offNote();
      container.removeEventListener('spielzone:invite', onInvite);
      if (playing) {
        bar?.remove();
        group.closeRound();
        if (group.game?.n === playing && group.inRound) group.walkOut();
      }
      ui.remove();
    },
  };
}
