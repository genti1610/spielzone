// The group on the home page: button in the header, panel above the catalog, invite and manage dialogs, notices.
import { createGroupSession, groupUrl, parseTypedCode } from './group-session.js';
import { avatar } from './table.js';
import { button, coverOf, el, icon, nameField, nameList, shareLink, shareNote, storeName } from './ui.js';
import { field as textOf, onLang, t } from '../i18n.js';

const ENDED = {
  'not-found': 'Diese Gruppe gibt es nicht mehr. Frag nach einem neuen Link oder gründe selbst eine.',
  expired: 'Die Gruppe war lange unbenutzt und wurde aufgelöst.',
  full: 'Die Gruppe ist voll.',
  removed: 'Du wurdest aus der Gruppe entfernt.',
};
function failureText(reason) {
  if (reason === 'rate') return t('Zu viele Anfragen. Warte kurz und versuche es noch einmal.');
  return t(ENDED[reason] ?? 'Der Online-Server ist nicht erreichbar.');
}

const DENIED = {
  away: 'Diese Person ist gerade nicht da.',
  over: 'Die Runde ist schon vorbei.',
  full: 'Der letzte Platz ist gerade weg.',
  rate: 'Kurz durchatmen, das waren viele Klicks.',
  leader: 'Das darf nur, wer die Gruppe leitet.',
};

/**
 * options:
 *   games
 *   openGame(id)     opens a game in the player (choose or propose)
 *   getStage()       the player stage while the player is open, otherwise null: notices must be visible there
 *   scrollUp()       brings the panel into view
 */
export function createGroup({ games, openGame, getStage, scrollUp }) {
  const session = createGroupSession();
  const gameOf = (id) => games.find((g) => g.id === id) ?? null;
  const titleOf = (entry) => textOf(entry, 'title');

  // The portal provides both places; make them if it does not.
  const slot =
    document.getElementById('group-slot') ??
    (() => {
      const node = el('div', 'group-slot');
      node.id = 'group-slot';
      document.querySelector('.header-right')?.prepend(node);
      return node;
    })();
  const panel =
    document.getElementById('group-panel') ??
    (() => {
      const node = el('section', 'group-panel');
      node.id = 'group-panel';
      node.setAttribute('aria-label', t('Gruppe'));
      document.querySelector('main')?.prepend(node);
      return node;
    })();

  let form = null; // null | 'found' | 'join' while there is no group
  let invited = null; // code from an invitation link
  let problem = '';
  let busy = false;
  let seenVotes = null;

  /* ---- Notices ---- */

  const toast = el('div', 'net-toast grp-toast');
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  let toastTimer = 0;

  function notify(text, action) {
    clearTimeout(toastTimer);
    toast.replaceChildren(el('span', '', text));
    if (action) {
      toast.append(
        button(action.label, 'btn-primary', () => {
          toast.hidden = true;
          action.run();
        }),
      );
    }
    (getStage() ?? document.body).append(toast);
    toast.hidden = false;
    toastTimer = setTimeout(() => (toast.hidden = true), action ? 15000 : 4000);
  }

  async function share({ copyOnly = false, field = null } = {}) {
    if (!session.code) return;
    const result = await shareLink({
      title: t('Spieleabend'),
      text: t('Komm in unsere Gruppe, wir spielen zusammen!'),
      url: groupUrl(session.code),
      field,
      copyOnly,
    });
    const note = shareNote(result);
    if (note) notify(note);
  }

  /* ---- Building blocks ---- */

  function inviteBlock() {
    const { code } = session;
    const box = el('div', 'grp-invite');
    const value = el('strong', 'grp-code', `${code.slice(0, 3)} ${code.slice(3)}`);
    value.setAttribute('aria-label', `Code ${[...code].join(' ')}`);
    const row = el('div', 'net-row');
    if (navigator.share) row.append(button(t('Link teilen'), 'btn-primary', () => share()));
    row.append(button(t('Link kopieren'), navigator.share ? 'btn-secondary' : 'btn-primary', () => share({ copyOnly: true })));
    box.append(el('span', 'grp-code-label', t('Euer Code')), value, row);
    return box;
  }

  function memberFace(member, index) {
    const item = el('li', 'grp-member');
    if (!member.connected) item.classList.add('is-away');
    const face = avatar(member, index);
    if (member.id === session.leader?.id) {
      const crown = el('span', 'grp-crown');
      crown.append(icon('crown'));
      face.append(crown);
    }
    const label = el('span', 'net-name', member.id === session.selfId ? t('Du') : member.name);
    const tags = [];
    if (member.id === session.leader?.id) tags.push(t('leitet'));
    if (!member.connected) tags.push(t('nicht da'));
    else if (session.game?.in.includes(member.id)) tags.push(t('spielt'));
    item.append(face, label, el('span', 'grp-tag', tags.join(', ')));
    return item;
  }

  /* ---- Panel ---- */

  function status() {
    const { leader, isLeader, game, here, selfId, members } = session;
    const others = here.filter((m) => m.id !== selfId);
    if (session.phase === 'connecting') {
      return session.failed
        ? [t('Der Server antwortet gerade nicht'), t('Wir versuchen es weiter. Allein spielen geht trotzdem.')]
        : [t('Verbinde mit deiner Gruppe …'), ''];
    }
    if (session.phase === 'reconnecting') {
      return [t('Verbindung unterbrochen'), t('Wir verbinden dich neu. Dein Platz bleibt frei.')];
    }
    if (game) {
      const entry = gameOf(game.game);
      const title = t('{title} läuft', { title: entry ? titleOf(entry) : t('Ein Spiel') });
      const playing = game.in.filter((id) => id !== selfId).map((id) => session.nameOf(id));
      const who = playing.length ? t(playing.length === 1 ? '{names} spielt gerade.' : '{names} spielen gerade.', { names: nameList(playing) }) : '';
      const free = game.players.length < game.max;
      const mine = game.players.includes(selfId);
      if (mine) return [title, `${who} ${t('Dein Platz ist noch frei.')}`.trim()];
      return [title, `${who} ${t(free ? 'Du kannst noch einsteigen.' : 'Beim nächsten Spiel bist du zuerst dran.')}`.trim()];
    }
    if (!others.length) {
      return members.length > 1
        ? [
            t('Gerade ist niemand sonst da'),
            t(
              members.length === 2
                ? '{names} gehört dazu. Schick den Link noch einmal, oder spiel solange allein.'
                : '{names} gehören dazu. Schick den Link noch einmal, oder spiel solange allein.',
              { names: nameList(members.filter((m) => m.id !== selfId).map((m) => m.name)) },
            ),
          ]
        : [t('Deine Gruppe steht'), t('Schick den Link an alle, die mitspielen. Einmal reicht für den ganzen Abend.')];
    }
    if (isLeader) return [t('Was spielt ihr?'), t('Tippe auf ein Spiel. Es öffnet sich dann bei allen.')];
    if (!leader?.connected) {
      return [t('{name} ist gerade weg', { name: leader?.name ?? t('Die Leitung') }), t('Gleich übernimmt jemand anderes die Leitung. Das kannst auch du sein.')];
    }
    return [t('{name} sucht das nächste Spiel aus', { name: leader.name }), t('Tippe auf ein Spiel, um es vorzuschlagen.')];
  }

  function runningCard() {
    const { game, isLeader, selfId } = session;
    const entry = gameOf(game.game);
    const card = el('div', 'grp-running');
    if (entry) card.append(coverOf(entry, 'grp-thumb'));
    const row = el('div', 'net-row');
    const mine = game.players.includes(selfId);
    if (mine || game.players.length < game.max) {
      row.append(button(t(mine ? 'Zurück ins Spiel' : 'Mitspielen'), 'btn-primary', () => session.walkIn()));
    }
    if (isLeader) row.append(button(t('Runde beenden'), 'btn-secondary', () => session.end()));
    if (!row.children.length) return null;
    card.append(row);
    return card;
  }

  function voteList() {
    const entries = session.votes
      .map((v) => ({ ...v, entry: gameOf(v.game) }))
      .filter((v) => v.entry)
      .sort((a, b) => b.by.length - a.by.length);
    if (!entries.length) return null;
    const list = el('ul', 'grp-votes');
    list.setAttribute('aria-label', t('Vorschläge'));
    for (const { game, by, entry } of entries) {
      const item = el('li', 'grp-vote');
      const info = el('div', 'grp-vote-text');
      const count = t(by.length === 1 ? '{n} Stimme' : '{n} Stimmen', { n: by.length });
      info.append(el('strong', '', titleOf(entry)), el('span', '', `${count}: ${nameList(by.map((id) => (id === session.selfId ? t('du') : session.nameOf(id))))}`));
      item.append(coverOf(entry, 'grp-thumb'), info);
      if (session.isLeader) {
        const play = button(t('Spielen'), 'btn-primary', () => openGame(game));
        play.setAttribute('aria-label', t('{title} spielen', { title: titleOf(entry) }));
        item.append(play);
      } else {
        const mine = by.includes(session.selfId);
        const vote = button(t(mine ? 'Dafür' : 'Auch dafür'), 'btn-secondary', () => session.vote(game, !mine));
        vote.setAttribute('aria-pressed', String(mine));
        vote.setAttribute('aria-label', t('Stimme für {title}', { title: titleOf(entry) }));
        if (mine) vote.prepend(icon('check'));
        item.append(vote);
      }
      list.append(item);
    }
    return list;
  }

  function renderGroup() {
    const [title, text] = status();
    const known = session.members.length > 0;
    const card = el('div', 'grp-card');
    const main = el('div', 'grp-main');
    const head = el('div', 'grp-head');
    const heading = el('div', 'grp-heading');
    const h2 = el('h2', 'grp-title', title);
    heading.append(h2);
    if (text) heading.append(el('p', 'grp-text', text));
    head.append(heading);
    if (known) head.append(button(t('Verwalten'), 'btn-secondary grp-manage-btn', openManage));
    main.append(head);

    if (known) {
      const faces = el('ul', 'grp-members');
      faces.setAttribute('aria-label', t('Mitglieder'));
      session.members.forEach((m, i) => faces.append(memberFace(m, i)));
      const add = el('li', 'grp-member');
      const plus = button('', 'grp-add', () => openInvite());
      plus.append(icon('plus'));
      plus.setAttribute('aria-label', t('Einladen'));
      add.append(plus, el('span', 'net-name', t('Einladen')));
      faces.append(add);
      main.append(faces);
    } else {
      main.append(button(t('Gruppe verlassen'), 'btn-secondary', confirmLeave));
    }
    card.append(main);

    if (session.online) {
      const alone = !session.hasCompany;
      const takeOver =
        !alone && !session.isLeader && !session.leader?.connected ? button(t('Leitung übernehmen'), 'btn-primary', () => session.lead(session.selfId)) : null;
      const side = session.game ? runningCard() : alone ? inviteBlock() : null;
      for (const part of [takeOver, side, session.game ? null : voteList()]) if (part) card.append(part);
    }
    return card;
  }

  function renderElsewhere() {
    const card = el('div', 'grp-card');
    const heading = el('div', 'grp-heading');
    heading.append(
      el('h2', 'grp-title', t('Deine Gruppe ist in einem anderen Tab offen')),
      el('p', 'grp-text', t('Spiel dort weiter, oder hol sie hierher.')),
    );
    card.append(heading, button(t('Hier öffnen'), 'btn-primary', () => session.takeOver()));
    return card;
  }

  function renderNone() {
    const card = el('div', 'grp-card');
    const heading = el('div', 'grp-heading');
    if (!form) {
      heading.append(
        el('h2', 'grp-title', t('Mit Freunden spielen?')),
        el('p', 'grp-text', problem || t('Gründe eine Gruppe und lade alle einmal ein. Danach spielt ihr zusammen, was ihr wollt.')),
      );
      const row = el('div', 'net-row');
      row.append(
        button(t('Gruppe gründen'), 'btn-primary', () => openForm('found')),
        button(t('Code eingeben'), 'btn-secondary', () => openForm('join')),
      );
      card.append(heading, row);
      return card;
    }

    const joining = form === 'join';
    heading.append(
      el('h2', 'grp-title', t(invited ? 'Du bist eingeladen' : joining ? 'Mitmachen' : 'Neue Gruppe')),
      el('p', 'grp-text', t(invited ? 'Sag kurz, wie du heißt, dann bist du dabei.' : joining ? 'Den Code siehst du bei allen, die schon in der Gruppe sind.' : 'Wie heißt du? Das sehen die anderen.')),
    );
    const node = el('form', 'grp-form');
    let codeInput = null;
    if (joining && !invited) {
      const label = el('label', 'net-label', t('Code'));
      codeInput = el('input', 'net-input grp-code-input');
      codeInput.type = 'text';
      codeInput.name = 'code';
      codeInput.autocomplete = 'off';
      codeInput.autocapitalize = 'characters';
      codeInput.spellcheck = false;
      codeInput.placeholder = 'ABC 234';
      label.append(codeInput);
      node.append(label);
    }
    const { wrap, input } = nameField();
    const submit = el('button', 'btn btn-primary', t(busy ? 'Einen Moment …' : joining ? 'Mitmachen' : 'Los geht’s'));
    submit.type = 'submit';
    submit.disabled = busy;
    node.append(wrap, submit, button(t('Abbrechen'), 'btn-secondary', closeForm));
    const error = el('p', 'net-error', problem);
    error.setAttribute('role', 'alert');
    error.hidden = !problem;
    node.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = invited ?? (codeInput ? parseTypedCode(codeInput.value) : null);
      if (joining && !code) {
        error.textContent = t('Der Code hat sechs Zeichen, ohne 0, O, 1 und I.');
        error.hidden = false;
        codeInput.focus();
        return;
      }
      const name = input.value.trim();
      storeName(name);
      problem = '';
      busy = true;
      submit.disabled = true;
      try {
        await (joining ? session.join(code) : session.found(name));
        form = null;
        invited = null;
      } catch (failure) {
        problem = failureText(failure.reason);
      }
      busy = false;
      render();
    });
    card.append(heading, node, error);
    return card;
  }

  function openForm(which) {
    form = which;
    problem = '';
    render();
    scrollUp();
    panel.querySelector('input')?.focus({ preventScroll: true });
  }

  function closeForm() {
    form = null;
    invited = null;
    problem = '';
    render();
  }

  let rendered = '';
  function render() {
    renderSlot();
    if (manage.open) fillManage();
    // Typing must survive messages from the server.
    const key = JSON.stringify([
      session.phase, session.failed, session.code, session.selfId, session.leader?.id, session.members, session.game, session.votes, form, invited, problem, busy,
    ]);
    if (key === rendered) return;
    rendered = key;
    const hadFocus = panel.contains(document.activeElement);
    panel.replaceChildren(session.phase === 'none' ? renderNone() : session.phase === 'elsewhere' ? renderElsewhere() : renderGroup());
    if (hadFocus && !panel.contains(document.activeElement)) {
      panel.tabIndex = -1;
      panel.focus({ preventScroll: true });
    }
  }

  function renderSlot() {
    const inGroup = session.phase !== 'none';
    const node = button('', inGroup ? 'btn-primary grp-slot-btn' : 'btn-secondary grp-slot-btn', () => {
      if (inGroup || form) scrollUp();
      else openForm('found');
    });
    const count = session.here.length;
    const label = inGroup && session.online ? String(count) : t('Gruppe');
    node.append(icon('group'), el('span', 'grp-slot-label', label));
    node.setAttribute('aria-label', t(!inGroup ? 'Gruppe gründen' : !session.online ? 'Gruppe, nicht verbunden' : count === 1 ? 'Gruppe, {n} Person da' : 'Gruppe, {n} Personen da', { n: count }));
    const focused = slot.contains(document.activeElement);
    slot.replaceChildren(node);
    if (focused) node.focus({ preventScroll: true });
  }

  /* ---- Dialogs ---- */

  function dialog() {
    const node = el('dialog', 'grp-dialog');
    node.addEventListener('click', (e) => {
      if (e.target === node) node.close(); // the backdrop
    });
    document.body.append(node);
    return node;
  }
  const invite = dialog();
  const manage = dialog();

  function openInvite() {
    invite.setAttribute('aria-label', t('Einladen'));
    invite.replaceChildren(
      el('h2', 'grp-title', t('Einladen')),
      el('p', 'grp-text', t('Link öffnen oder Code eintippen, Namen sagen, fertig. Der Link gilt für alle Spiele.')),
      inviteBlock(),
      button(t('Schließen'), 'btn-secondary', () => invite.close()),
    );
    if (!invite.open) invite.showModal();
  }

  let asking = null; // what the manage dialog wants confirmed: { text, label, run }

  function openManage() {
    asking = null;
    fillManage();
    if (!manage.open) manage.showModal();
  }

  function confirmLeave() {
    asking = {
      text: t('Gruppe verlassen? Zurück kommst du nur mit dem Link oder dem Code.'),
      label: t('Verlassen'),
      run: () => {
        manage.close();
        session.leave();
      },
    };
    fillManage();
    if (!manage.open) manage.showModal();
  }

  function fillManage() {
    manage.setAttribute('aria-label', t('Gruppe verwalten'));
    if (session.phase === 'none') return manage.close();
    if (asking) {
      const { text, label, run } = asking;
      manage.replaceChildren(
        el('h2', 'grp-title', t('Sicher?')),
        el('p', 'grp-text', text),
        button(label, 'btn-primary', () => {
          asking = null;
          run();
          if (manage.open) fillManage();
        }),
        button(t('Abbrechen'), 'btn-secondary', openManage),
      );
      return;
    }
    const typed = manage.querySelector('input');
    const draft = typed && document.activeElement === typed ? typed.value : null;

    const rename = el('form', 'grp-rename');
    const { wrap, input } = nameField();
    input.value = draft ?? session.nameOf(session.selfId);
    const save = el('button', 'btn btn-secondary', t('Speichern'));
    save.type = 'submit';
    rename.append(wrap, save);
    rename.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      storeName(name);
      session.rename(name);
      input.blur();
      notifyInDialog(t('Name gespeichert'));
    });

    const list = el('ul', 'grp-manage-list');
    session.members.forEach((member, index) => {
      if (member.id === session.selfId) return;
      const item = el('li', member.connected ? '' : 'is-away');
      const isLead = member.id === session.leader?.id;
      const text = el('div', 'grp-vote-text');
      text.append(el('strong', '', member.name), el('span', '', [isLead && t('leitet'), t(member.connected ? 'ist da' : 'nicht da')].filter(Boolean).join(', ')));
      item.append(avatar(member, index), text);
      if (session.isLeader) {
        const lead = button(t('Leitung geben'), 'btn-secondary', () => session.lead(member.id));
        lead.disabled = !member.connected;
        const remove = button(t('Entfernen'), 'btn-secondary grp-danger', () => {
          asking = { text: t('{name} aus der Gruppe entfernen?', { name: member.name }), label: t('Entfernen'), run: () => session.kick(member.id) };
          fillManage();
        });
        const row = el('div', 'net-row');
        row.append(lead, remove);
        item.append(row);
      }
      list.append(item);
    });

    manage.replaceChildren(
      el('h2', 'grp-title', t('Gruppe verwalten')),
      el('p', 'grp-text', session.isLeader ? t('Du leitest die Gruppe und startest die Spiele.') : t('{name} leitet die Gruppe und startet die Spiele.', { name: session.leader?.name ?? t('Die Leitung') })),
      rename,
      ...(list.children.length ? [list] : []),
      button(t('Gruppe verlassen'), 'btn-secondary grp-danger', confirmLeave),
      button(t('Fertig'), 'btn-primary', () => manage.close()),
    );
    if (draft !== null) input.focus({ preventScroll: true });
  }

  function notifyInDialog(text) {
    notify(text);
    if (manage.open) manage.append(toast);
  }

  /* ---- Events ---- */

  session.onChange(() => {
    render();
    // Tell the leader about new proposals.
    const votes = session.votes.flatMap((v) => v.by.map((id) => `${v.game} ${id}`));
    if (session.online) {
      const fresh = seenVotes && votes.find((v) => !seenVotes.has(v));
      seenVotes = new Set(votes);
      if (fresh && session.isLeader && !session.inRound) {
        const [gameId, id] = fresh.split(' ');
        const entry = gameOf(gameId);
        if (entry && id !== session.selfId) notify(t('{name} möchte {title} spielen', { name: session.nameOf(id), title: titleOf(entry) }));
      }
    }
  });
  let wasLeader = null;
  session.onChange(() => {
    if (!session.online) {
      if (session.phase === 'none') wasLeader = null;
      return;
    }
    if (wasLeader !== null && session.isLeader && !wasLeader) notify(t('Du leitest jetzt die Gruppe'));
    wasLeader = session.isLeader;
  });
  session.onNote((kind, why) => {
    if (kind === 'ended') {
      problem = ENDED[why] ? t(ENDED[why]) : '';
      rendered = '';
      render();
      if (problem) notify(problem);
    } else if (DENIED[why] && !getStage()) {
      notify(t(DENIED[why]));
    }
  });

  onLang(() => {
    problem = ''; // was written in the other language
    rendered = '';
    render();
  });

  render();

  return {
    session,
    notify,
    share,
    inviteBlock,
    gameOf,
    /** An invitation link was opened. */
    handleInvite(code) {
      if (session.code === code) {
        if (session.game?.players.includes(session.selfId) && !session.inRound) session.walkIn();
        else if (session.phase === 'elsewhere') session.takeOver();
        return;
      }
      const ask = () => {
        invited = code;
        openForm('join');
        rendered = '';
        render();
      };
      if (session.phase === 'none') return ask();
      asking = {
        text: t('Du bist schon in einer Gruppe. Wenn du der Einladung folgst, verlässt du sie.'),
        label: t('Gruppe wechseln'),
        run: () => {
          manage.close();
          session.join(code).then(
            () => notify(t('Du bist in der neuen Gruppe')),
            ({ reason }) => notify(`${failureText(reason)} ${t('Du bleibst in deiner Gruppe.')}`),
          );
        },
      };
      fillManage();
      if (!manage.open) manage.showModal();
    },
  };
}
