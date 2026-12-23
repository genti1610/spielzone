// Caption Clash: everybody gets a picture, writes a caption against the clock, and the table rates the results.
// Online rooms are host-authoritative over `net` (rules in meme/host.js). Without `net` there is a studio to make memes.
import {
  calm, clock, confetti, controls, h, hostTable, inGroup, keyboard, roomCode, sections, setText, settingsStore, svg, ticker,
} from './party/kit.js';
import { addStrings, lang, onLang, t } from '../i18n.js';
import { C, SKIN } from './meme/draw.js';
import { createEditor } from './meme/editor.js';
import { HAND, JOKER, MODES, PHOTOS_ALL, PHOTOS_EACH, REDRAWS, ROUNDS, TEXT_MAX, TIMES, TIP, cleanSettings, cleanText, createHost, ranked } from './meme/host.js';
import { GONE, TEMPLATES, createPhotos, face, fieldsOf, freeArt, isOwn, loadFont, nameOfPic, paint, shrinkPhoto, toPng, validPhoto } from './meme/render.js';
import { STRINGS } from './meme/strings.js';
import { CSS, ICON, MODE_ART } from './meme/style.js';

addStrings(STRINGS);

const MODE_TEXT = {
  solo: ['Jeder sein Bild', 'Alle schreiben zu einem anderen Bild.'],
  same: ['Gleiches Bild', 'Ein Bild für alle, der direkte Vergleich.'],
  line: ['Spruch zuerst', 'Der Satz steht fest, du suchst das Bild dazu.'],
  chill: ['Entspannt', 'Ohne Uhr, neu ziehen so oft du willst.'],
};
const LEVELS = [
  ['Naja', { eyes: 'dead', mouth: 'flat', bags: 1 }],
  ['Nicht schlecht', { eyes: 'half', mouth: 'smirk', arch: 1, raise: 0.4 }],
  ['Treffer', { eyes: 'happy', mouth: 'scream', raise: 1, my: -6 }],
  ['Joker', { eyes: 'shut', mouth: 'grin', hat: 'crown', raise: 0.8, y: 86, s: 0.84 }],
];
const PEOPLE = [
  [{ form: 'long', hair: 'side', hairC: C.wood, eyes: 'half', mouth: 'smirk' }, C.petrol], [{ form: 'round', hair: 'curls', hairC: C.dark, skin: SKIN[2], eyes: 'happy', mouth: 'smile' }, C.mustard],
  [{ form: 'thin', hair: 'bun', hairC: C.brick, glasses: 1, eyes: 'open', mouth: 'pout' }, C.sky], [{ form: 'square', hair: 'beanie', hairC: C.rust, beard: 1, eyes: 'half' }, C.moss],
  [{ form: 'round', hair: 'bob', hairC: C.ochre, eyes: 'open', mouth: 'o', raise: 0.6 }, C.plum], [{ form: 'long', hair: 'afro', skin: SKIN[3], shades: 1, mouth: 'smile' }, C.rose],
  [{ form: 'pear', hair: 'quiff', hairC: C.mustard, eyes: 'squint', mouth: 'grin' }, C.brick], [{ form: 'thin', hair: 'pony', hairC: C.dark, skin: SKIN[1], eyes: 'dead', mouth: 'flat' }, C.stone],
  [{ form: 'square', hair: 'bald', hairC: C.grey, tash: 1, eyes: 'open' }, C.steel], [{ form: 'round', hair: 'long', hairC: C.rust, eyes: 'happy', mouth: 'grin' }, C.pine],
  [{ form: 'long', hair: 'spiky', hairC: C.dark, stubble: 1, eyes: 'half', mouth: 'frown' }, C.coral], [{ form: 'pear', hair: 'cap', hairC: C.teal, skin: SKIN[2], eyes: 'open', mouth: 'smirk' }, C.night],
];
const SAMPLES = [
  ['altar', ['Nur eine Seite. Bitte.'], ['Just one page. Please.']],
  ['pigeonboss', ['Sie hat klein angefangen'], ['She started small']],
  ['wilt', ['Büropflanze', 'Bürotyp'], ['Office plant', 'Office guy']],
  ['lastroll', ['Leihgabe aus dem ersten Stock'], ['On loan from the first floor']],
  ['express', ['Kommt heute noch. Oder im März.'], ['Arriving today. Or in March.']],
  ['gala', ['Er kam als Einziger passend'], ['The only one dressed properly']],
  ['robovac', ['Er kannte jede Ecke dieser Wohnung'], ['He knew every corner of this flat']],
];
const BULK_MS = 190; // one photo at a time, well below the relay's 512 KB a second

export function mountMemeRunde(container, { onScore = () => {}, sound, net } = {}) {
  const online = Boolean(net);
  const selfId = online ? net.selfId : 'me';
  const isHost = !online || net.isHost;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const store = settingsStore('spielzone_meme');
  const table = hostTable(net, 'meme');
  const offs = [];
  const timers = new Set();
  let destroyed = false;

  // What this screen knows: S for everybody, Y only for this person
  let S = null;
  let Y = null;
  let album = { gid: '', list: [] };
  let deadline = 0;
  let mine = { key: '', pic: '', sel: -1, tx: [], pos: [], done: false, dirty: false, sentAt: 0, line: false };
  let screen = '';
  let refs = {};
  let tab = 'spiel';
  let lastSec = -1;
  let lastScore = -1;
  let lastStateAt = 0;
  let lastSyncAt = -1e9;
  let heroAt = 0;
  let heroNext = 0;
  let lightbox = null;
  let busyPhotos = 0;

  const players = () => (online ? net.players() : []);
  const hostId = () => players().find((p) => p.isHost)?.id;
  const sfx = (name, ...a) => sound?.[name]?.(...a);
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); };
  const toHost = (type, data) => { const id = hostId(); if (id) net.send(type, data, id); };
  const me = () => S?.roster.find((r) => r.id === selfId);
  const nameOf = (id) => S?.roster.find((r) => r.id === id)?.name || t('Jemand');
  const bigWidth = () => {
    const css = Math.max(360, Math.min(container.clientWidth, container.clientHeight * 1.34, 900));
    return Math.max(600, Math.min(1200, Math.ceil((css * (window.devicePixelRatio || 1)) / 200) * 200));
  };

  /* ---------------------------------------------------------------- photos: held in memory, sent once */

  const photos = createPhotos((id) => {
    for (const c of root.querySelectorAll('canvas')) if (c.__m?.pic === id) repaint(c);
    if (refs.editor && (mine.pic === id || studio.pic === id)) refs.editor.draw();
  }, (id) => { if (isHost) host?.dropPic(id); });
  const pending = new Map(); // own photos the host has not confirmed: id -> { data, at, tries }
  const asked = new Map(); // host after a reload: id -> attempts
  const sender = new Map(); // host after a reload: id -> when somebody was asked to send it
  const bulk = []; // { type, id, to }
  let bulkAt = -1e9;
  let wantAt = -1e9;
  let missingSince = 0;

  function queue(type, id, to) {
    if (bulk.some((b) => b.id === id && b.type === type && (!b.to || b.to === to))) return;
    bulk.push({ type, id, to });
  }
  function pump(now) {
    if (!online || !S) return;
    if (bulk.length && now - bulkAt >= BULK_MS) {
      bulkAt = now;
      const { type, id, to } = bulk.shift();
      const d = photos.data(id) || pending.get(id)?.data;
      if (d) net.send(type, { id, d }, to || undefined);
    }
    for (const [id, p] of pending) {
      if (S.pics.some((x) => x.id === id)) pending.delete(id);
      else if (now - p.at > 5000) {
        if (++p.tries > 4) { pending.delete(id); note(t('Ein Bild kam nicht an. Versuch es noch einmal.')); render(); } else { p.at = now; if (hostId()) queue('mm-up', id, hostId()); }
      }
    }
    const missing = S.pics.filter((p) => !photos.has(p.id));
    if (!missing.length) { missingSince = 0; return; }
    missingSince ||= now;
    if (now - missingSince < (isHost ? 300 : 1200) || now - wantAt < 2600) return;
    wantAt = now;
    if (!isHost) return toHost('mm-want', { ids: missing.slice(0, 6).map((p) => p.id) });
    // The host's tab was reloaded and photos are never stored: ask who still has them. The first to answer sends them.
    const ids = [];
    for (const { id } of missing) {
      const n = asked.get(id) || 0;
      asked.set(id, n + 1);
      if (n > 7) host.dropPic(id); // nobody has it any more
      else ids.push(id);
    }
    if (ids.length) net.send('mm-who', { ids });
    return undefined;
  }
  const prunePhotos = () => photos.keepOnly(new Set([...(S?.pics || []).map((p) => p.id), ...pending.keys(), ...(studio.pic ? [studio.pic] : [])]));

  const myPhotos = () => (S?.pics || []).filter((p) => p.by === selfId).length + [...pending.keys()].filter((id) => !S?.pics.some((p) => p.id === id)).length;
  async function takeFiles(files) {
    for (const file of files) {
      if (online && myPhotos() + busyPhotos >= PHOTOS_EACH) { note(t('Mehr als {n} Bilder pro Person gehen nicht.', { n: PHOTOS_EACH })); break; }
      busyPhotos++;
      render();
      try {
        const data = await shrinkPhoto(file);
        if (destroyed) return;
        const id = `u${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
        photos.add(id, data);
        if (!online) openStudio(id);
        else if (isHost) { if (host.addPic(id, selfId)) queue('mm-pic', id); } else { pending.set(id, { data, at: performance.now(), tries: 0 }); queue('mm-up', id, hostId()); }
        sfx('place');
      } catch {
        if (!destroyed) note(t('Dieses Bild lässt sich nicht verwenden.'));
      }
      busyPhotos--;
      if (destroyed) return;
      render();
    }
  }
  function removePhoto(id) {
    sfx('click');
    pending.delete(id);
    if (isHost) host.dropPic(id);
    else toHost('mm-del', { id });
    render();
  }

  /* ---------------------------------------------------------------- skeleton */

  const ui = controls('mm', sound);
  const { btn } = ui;
  const icon = (name) => svg(ICON[name]);
  const iconBtn = (name, label, onclick, cls = '') => h('button', { type: 'button', class: `mm-btn ${cls}`.trim(), onclick }, icon(name), h('span', null, label));
  const avatar = (id, cls = '') => {
    const i = Math.max(0, (S?.roster || []).findIndex((r) => r.id === id)) % PEOPLE.length;
    return h('img', { class: `mm-face ${cls}`.trim(), src: face(`p${i}`, PEOPLE[i][0], PEOPLE[i][1]), alt: '', draggable: 'false' });
  };
  const levelFace = (i) => h('img', { src: face(`l${i}`, { form: 'round', hair: 'side', hairC: C.brick, ...LEVELS[i][1] }), alt: '', draggable: 'false' });
  const note = (text) => {
    root.querySelector('.mm-toast')?.remove();
    const el = h('div', { class: 'mm-toast', role: 'status' }, text);
    root.append(el);
    later(() => el.remove(), 3600);
  };

  const root = h('div', { class: 'mm' });
  const heroFrame = h('div', { class: 'mm-hero', 'aria-hidden': 'true' });
  const panelHead = h('header');
  const panelTabs = h('div');
  const panelBody = h('div', { class: 'mm-scroll' });
  const panelFoot = h('div', { class: 'mm-foot' });
  const setup = h('div', { class: 'mm-setup' }, heroFrame, h('div', { class: 'mm-panel' }, panelHead, panelTabs, panelBody, panelFoot));
  const top = h('div', { class: 'mm-top' });
  const people = h('ul', { class: 'mm-people' });
  const stage = h('div', { class: 'mm-stage' });
  const play = h('div', { class: 'mm-play' }, top, people, stage);
  const finale = h('div', { class: 'mm-final' });
  const goneEl = h('div', { class: 'mm-gone', hidden: true });
  const fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { const list = [...fileInput.files]; fileInput.value = ''; takeFiles(list); } });
  root.append(h('style', null, CSS), setup, play, finale, goneEl, fileInput);
  container.appendChild(root);
  root.addEventListener('contextmenu', (e) => { if (e.target.matches('input')) e.stopPropagation(); });

  /** A finished meme as picture. */
  function poster(m, width, cls = '', label = '') {
    const canvas = h('canvas', { class: `mm-pic ${cls}`.trim(), role: 'img', 'aria-label': label || memeLabel(m) });
    canvas.__m = m;
    canvas.width = width;
    repaint(canvas);
    return canvas;
  }
  const repaint = (c) => paint(c, c.__m, { width: c.width, photos, note: c.__m.pic === GONE ? t('Bild entfernt') : t('Bild wird geladen') });
  const memeLabel = (m) => [nameOfPic(m.pic, lang) || t('Eigenes Bild'), ...(m.tx || []).filter(Boolean)].join(': ');

  /* ---------------------------------------------------------------- saving and sharing */

  const canShare = (() => { try { return Boolean(navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch { return false; } })();
  async function savePng(m) {
    sfx('click');
    const file = await toPng(m, photos);
    const url = URL.createObjectURL(file);
    const a = h('a', { href: url, download: file.name });
    root.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
    if (!destroyed) note(t('Bild gespeichert'));
  }
  async function sharePng(m) {
    sfx('click');
    try { await navigator.share({ files: [await toPng(m, photos)] }); } catch (e) { if (e?.name !== 'AbortError' && !destroyed) savePng(m); }
  }
  const saveRow = (m) => h('div', { class: 'mm-save' }, iconBtn('save', t('Als PNG speichern'), () => savePng(m)), canShare ? iconBtn('share', t('Teilen'), () => sharePng(m)) : null);

  function openBox(m) {
    closeBox();
    sfx('card');
    const back = document.activeElement;
    lightbox = h('div', { class: 'mm-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Meme ansehen'), onclick: (e) => { if (e.target === lightbox) closeBox(); } },
      h('div', null, h('div', { class: 'mm-fit' }, h('div', { class: 'mm-frame' }, poster(m, bigWidth()))),
        h('div', { class: 'mm-boxrow' }, m.name ? h('p', null, h('b', null, m.name), m.pts != null && !S?.duo ? h('small', null, t('{n} Punkte', { n: m.pts })) : null) : null, saveRow(m), btn(t('Schließen'), closeBox))));
    lightbox.__back = back;
    root.append(lightbox);
    lightbox.querySelector('button').focus({ preventScroll: true });
  }
  function closeBox() {
    if (!lightbox) return;
    const back = lightbox.__back;
    lightbox.remove();
    lightbox = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lightbox) { e.preventDefault(); e.stopPropagation(); closeBox(); } });

  /* ---------------------------------------------------------------- host */

  let dirty = false;
  let lastSent = 0;
  const saved = online && isHost ? table.load() : null;
  const host = online && isHost ? createHost({
    players, settings: store.load(), saved, lang: () => lang,
    onChange(flush) { S = host.view(); deadline = performance.now() + S.left; dirty = true; if (flush) sendState(); saveTable(); changed(); },
    onYou(id, data) { if (id === selfId) { Y = data; mergeHand(); render(); } else net.send('mm-you', data, id); },
  }) : null;
  const saveTable = () => { if (host) table.save(host.G); };
  function sendState() {
    if (destroyed) return;
    dirty = false;
    lastSent = performance.now();
    net.send('mm-state', S);
    if (S.phase === 'final') sendAlbum();
  }
  function sendAlbum(to) {
    const { gid, album: list } = host.G;
    for (let i = 0; i === 0 || i < list.length; i += 40) net.send('mm-album', { gid, from: i, all: list.length, list: list.slice(i, i + 40) }, to);
  }
  const change = (patch) => { host.change(patch); store.save(host.G.settings); };

  /* ---------------------------------------------------------------- this person's meme */

  /** Takes over what the host dealt; own typing is only replaced when the picture is a new one. */
  function mergeHand() {
    const x = Y?.hand;
    if (!x) return;
    const key = `${Y.gid}:${Y.round}:${x.pics.join()}`;
    if (key === mine.key) return;
    const line = S?.settings.mode === 'line';
    const old = mine;
    const slot = `${Y.gid}:${Y.round}`;
    const lost = old.slot === slot && (x.lost || 0) > (old.lost || 0);
    mine = { slot, lost: x.lost || 0, key, pic: x.pics[x.sel] || '', sel: x.sel, tx: [...(x.tx || [])], pos: [...(x.pos || [])], done: x.done, dirty: false, sentAt: 0, line };
    screen = '';
    // The host removed the picture somebody was writing on: the text stays, even what was typed a moment ago.
    if (lost && isOwn(old.pic) && old.pic !== mine.pic) {
      if (!line) { mine.tx = fieldsOf(mine.pic).map((_, i) => old.tx[i] || ''); mine.dirty = true; }
      note(t('Dein Bild wurde entfernt. Hier ist ein neues.'));
    }
  }
  function sendDraft(end = false) {
    mine.dirty = false;
    mine.sentAt = performance.now();
    const d = { gid: S.gid, round: S.round, pic: mine.pic, tx: mine.tx, pos: mine.pos, final: mine.done, end };
    if (host) host.draft(selfId, d);
    else toHost('mm-draft', d);
  }
  function edited() {
    mine.dirty = true;
    if (host) sendDraft();
    updateWrite();
  }
  const filled = () => (mine.line ? mine.sel >= 0 : mine.tx.some((x) => x?.trim()));
  function submit() {
    if (!S || S.phase !== 'write') return;
    if (!mine.done && !filled()) { sfx('hit'); note(mine.line ? t('Such dir erst ein Bild aus.') : t('Da fehlt noch ein Text.')); return; }
    mine.done = !mine.done;
    sfx(mine.done ? 'place' : 'click');
    if (mine.done) document.activeElement?.blur?.();
    sendDraft();
    updateWrite();
  }
  function redraw() {
    sfx('card');
    if (host) host.redraw(selfId);
    else toHost('mm-redraw', { gid: S.gid, round: S.round });
  }
  const act = (type, data) => {
    const d = { gid: S.gid, round: S.round, ...data };
    if (host) host[type](selfId, d);
    else toHost(`mm-${type}`, d);
  };
  const next = () => { sfx('click'); host?.next(); };

  /* ---------------------------------------------------------------- preparation */

  const plural = (n, one, many) => t(n === 1 ? one : many, { n });
  function summary(s) {
    return [t(MODE_TEXT[s.mode][0]), plural(s.rounds, '{n} Runde', '{n} Runden'), s.mode === 'chill' ? t('ohne Uhr') : t('{n} s zum Schreiben', { n: s.time })].join(' · ');
  }
  const modePick = (id, on, onclick) => h(onclick ? 'button' : 'div', { ...(onclick ? { type: 'button', 'aria-pressed': String(on), 'data-k': `m${id}`, onclick } : {}), class: `mm-pick${on ? ' is-on' : ''}` },
    svg(MODE_ART[id], '0 0 56 44'), h('span', null, h('b', null, t(MODE_TEXT[id][0])), h('span', null, t(MODE_TEXT[id][1]))));

  function gameTab(s) {
    return h('div', null,
      ui.block(isHost ? '' : t('So wird gespielt'), '', h('div', { class: 'mm-picks' }, isHost ? MODES.map((id) => modePick(id, s.mode === id, () => { sfx('click'); change({ mode: id }); })) : modePick(s.mode, true))),
      isHost ? null : h('p', { class: 'mm-sum' }, summary(s)));
  }
  function photosTab() {
    const list = S.pics;
    const left = PHOTOS_EACH - myPhotos();
    return h('div', null,
      h('p', { class: 'mm-hint' }, t('Fotos aus deiner Galerie kommen als Vorlage ins Spiel. Nimm nur Bilder, die du teilen darfst. Sie gehen nur an diese Runde und werden nirgends gespeichert.')),
      h('div', { class: 'mm-thumbs' }, list.map((p) => h('div', { class: 'mm-thumb' }, poster({ pic: p.id }, 320, '', t('Bild von {name}', { name: nameOf(p.by) })),
        isHost || p.by === selfId ? h('button', { type: 'button', class: 'mm-x', 'aria-label': t('Bild entfernen'), title: t('Bild entfernen'), onclick: () => removePhoto(p.id) }, icon('no')) : null, h('small', null, nameOf(p.by)))),
      [...pending.keys()].filter((id) => !list.some((p) => p.id === id)).map((id) => h('div', { class: 'mm-thumb is-wait' }, poster({ pic: id }, 320), h('small', null, t('wird gesendet')))),
      left > 0 && list.length < PHOTOS_ALL ? h('button', { type: 'button', class: 'mm-add', 'data-k': 'add', disabled: busyPhotos > 0, onclick: () => fileInput.click() }, icon('plus'), h('span', null, busyPhotos ? t('Moment …') : t('Bild wählen'))) : null),
      h('p', { class: 'mm-sum' }, t('Du kannst noch {n} beisteuern.', { n: Math.max(0, left) })));
  }
  function flowTab(s) {
    const seg = (key, title, list, value) => ui.seg(key, title, list, value, (v) => change({ [key]: v }));
    return ui.block('', '',
      ui.row(t('Runden'), '', seg('rounds', t('Runden'), ROUNDS.map((n) => [n, String(n)]), s.rounds)),
      s.mode === 'chill' ? null : ui.row(t('Zeit zum Schreiben'), t('in Sekunden'), seg('time', t('Zeit zum Schreiben'), TIMES.map((n) => [n, String(n)]), s.time)),
      s.mode === 'chill' || s.mode === 'same' ? null : ui.row(t('Neu ziehen'), t('je Runde, wenn das Bild nicht passt'), seg('redraws', t('Neu ziehen'), REDRAWS.map((n) => [n, String(n)]), s.redraws)),
      ui.row(t('Bewertung'), s.rate === 'fav' ? t('Erst alle ansehen, dann einen Favoriten wählen') : t('Jedes Meme einzeln in drei Stufen'), seg('rate', t('Bewertung'), [['steps', t('Stufen')], ['fav', t('Favorit')]], s.rate)),
      ui.row(t('Eigene Bilder'), t('Fotos aus der Runde als Vorlage'), seg('own', t('Eigene Bilder'), [['off', t('Aus')], ['mix', t('Gemischt')], ['first', t('Zuerst')]], s.own)));
  }
  function rulesTab(s) {
    const rules = {
      solo: [t('Du bekommst ein Bild, das sonst niemand hat, und schreibst deinen Text dazu.'), t('Passt es nicht, ziehst du ein neues. Wie oft, legt der Host fest.')],
      same: [t('Alle bekommen dasselbe Bild. Wer holt am meisten heraus?')],
      line: [t('Ein Satz ist vorgegeben. Du wählst aus {n} Bildern das, was am besten dazu passt.', { n: HAND })],
      chill: [t('Keine Uhr. Es geht weiter, wenn alle fertig sind oder der Host weiterschaltet.')],
    }[s.mode];
    return ui.block(t(MODE_TEXT[s.mode][0]), '', h('ol', { class: 'mm-rules' }, [...rules,
      t('Texte kannst du auf dem Bild verschieben. Die Größe passt sich an.'),
      s.rate === 'fav' ? t('Erst laufen alle Memes durch, dann wählt jede Person ihren Favoriten. Jede Stimme bringt 100 Punkte.') : t('Danach bewerten alle anderen: Naja 0, Nicht schlecht 50, Treffer 100. Der Schnitt zählt.'),
      t('Wer es war, erfahrt ihr erst nach der Wertung. Sich selbst bewerten geht nicht.'),
      t('Jede Person hat einen Joker pro Spiel. Er bringt dem Meme {n} Punkte extra.', { n: s.rate === 'fav' ? 100 : JOKER }),
      t('Zu zweit spielt ihr gemeinsam: Wer das Meme gemacht hat, tippt, wie es ankommt. Liegt der Tipp richtig, gibt es {n} Punkte extra in den gemeinsamen Topf.', { n: TIP })].map((r) => h('li', null, r))));
  }

  function renderSetup() {
    const s = S.settings;
    const list = S.roster;
    sections(panelHead, [
      { k: 't', sig: lang, build: () => h('h2', null, 'Caption ', h('br'), h('em', null, 'Clash')) },
      { k: 'r', sig: [lang, roomCode(net)], build: () => (inGroup(net) ? h('span') : h('div', { class: 'mm-room' }, t('Raum'), h('b', null, roomCode(net)))) },
    ]);
    const tabs = [['spiel', t('Spiel')], ['bilder', S.pics.length ? `${t('Bilder')} ${S.pics.length}` : t('Bilder')], ...(isHost ? [['ablauf', t('Ablauf')]] : []), ['regeln', t('Regeln')]];
    sections(panelTabs, [{ k: 'tabs', sig: [tab, tabs], build: () => ui.tabs(tabs, tab, (id) => { tab = id; panelBody.scrollTop = 0; render(); }) }]);
    sections(panelBody, [{ k: tab, sig: tab === 'bilder' ? [lang, S.pics, [...pending.keys()], busyPhotos, list.map((r) => r.name)] : [lang, s], build: () => ({ spiel: gameTab, bilder: photosTab, ablauf: flowTab, regeln: rulesTab })[tab](s) }]);
    const ready = list.filter((r) => r.on).length;
    sections(panelFoot, [
      { k: 'p', sig: [lang, list.map((r) => [r.id, r.name, r.on])], build: () => h('ul', { class: 'mm-in' }, list.map((r) => h('li', { class: r.on ? '' : 'is-off', title: r.name }, avatar(r.id), h('span', null, r.id === selfId ? t('Du') : r.name)))) },
      isHost ? { k: 'go', sig: [lang, ready, s.mode, s.rounds, s.time], build: () => h('div', { class: 'mm-go' }, h('p', null, ready === 2 ? t('Zu zweit spielt ihr gemeinsam auf eine Punktzahl.') : ready < 2 ? t('Zum Start fehlt noch jemand.') : summary(s)), btn(t('Los geht’s'), () => { sfx('powerup'); host.start(); }, 'is-main', { disabled: ready < 2, 'data-k': 'start' })) }
        : { k: 'wait', sig: lang, build: () => h('p', { class: 'mm-wait' }, t('Der Host startet gleich. Du kannst schon Bilder beisteuern.')) },
    ]);
  }

  /** The wall next to the panel shows what the game is about. */
  function hero(now) {
    if (setup.hidden || now < heroNext || (heroNext && calm())) return;
    heroNext = now + 4600;
    const [pic, de, en] = SAMPLES[heroAt++ % SAMPLES.length];
    const el = h('div', { class: 'mm-frame', style: `--r:${(heroAt % 2 ? -1 : 1) * (1.2 + (heroAt % 3))}deg` }, poster({ pic, tx: lang === 'en' ? en : de }, 800));
    heroFrame.append(el);
    while (heroFrame.childElementCount > 3) heroFrame.firstChild.remove();
  }

  /* ---------------------------------------------------------------- playing */

  const screens = {
    /** Writing: picture on one side, text fields and buttons on the other. */
    write() {
      const { line } = mine;
      const editor = createEditor({ photos, width: bigWidth, onMove: (i, p) => { mine.pos[i] = p; edited(); }, onPick: (i) => refs.inputs[i]?.focus() });
      refs.editor = editor;
      refs.inputs = [];
      const side = h('div', { class: 'mm-side' });
      const spot = h('div', { class: 'mm-fit' }, editor.el);
      if (line) {
        refs.empty = h('p', { class: 'mm-empty' }, t('Welches Bild passt dazu?'));
        spot.firstChild.append(refs.empty);
        refs.picks = Y.hand.pics.map((pic, i) => h('button', { type: 'button', class: 'mm-choice', 'aria-label': nameOfPic(pic, lang) || t('Eigenes Bild'), onclick: () => choose(i) }, poster({ pic }, 320)));
        side.append(h('p', { class: 'mm-prompt' }, S.prompt), h('div', { class: 'mm-choices' }, refs.picks));
      } else {
        const f = fieldsOf(mine.pic);
        f.forEach((x, i) => {
          mine.tx[i] ??= '';
          const input = h('input', { type: 'text', maxlength: TEXT_MAX, autocomplete: 'off', spellcheck: 'false', enterkeyhint: i < f.length - 1 ? 'next' : 'done', 'data-k': `tx${i}`,
            placeholder: x.s === 'say' ? t('Was sagt die Figur?') : x.s === 'tag' ? t('Beschriftung') : i ? t('Noch ein Text') : t('Dein Spruch'),
            oninput: () => { mine.tx[i] = cleanText(input.value); editor.draw(); edited(); },
            onfocus: () => editor.activate(i), onblur: () => editor.activate(-1),
            onkeydown: (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (refs.inputs[i + 1] && !refs.inputs[i + 1].value) refs.inputs[i + 1].focus(); else submit(); } });
          input.value = mine.tx[i];
          refs.inputs.push(input);
          side.append(h('label', { class: 'mm-field' }, f.length > 1 ? h('span', null, `${i + 1}`) : null, input));
        });
        side.append(h('p', { class: 'mm-hint is-drag' }, t('Zieh die Texte auf dem Bild an die richtige Stelle.')));
      }
      refs.redraw = h('button', { type: 'button', class: 'mm-btn', onclick: redraw }, icon('dice'), h('span'));
      refs.submit = btn('', submit, 'is-main', { 'data-k': 'submit', onpointerdown: (e) => { if (kb.isOpen()) e.preventDefault(); } });
      refs.info = h('p', { class: 'mm-hint' });
      side.append(h('div', { class: 'mm-acts' }, S.settings.mode === 'same' ? null : refs.redraw, refs.submit), refs.info);
      stage.replaceChildren(h('div', { class: `mm-write${line ? ' is-line' : ''}` }, spot, side));
      showMine();
      if (!touch && !mine.done) refs.inputs[0]?.focus({ preventScroll: true });
      sfx('card');
    },
    /** Latecomers and people without a picture. */
    watch() {
      refs.list = h('p', { class: 'mm-hint' });
      stage.replaceChildren(h('div', { class: 'mm-center' }, h('h2', null, me()?.in ? t('Dein Bild kommt gleich') : t('Gerade wird geschrieben')), h('p', null, me()?.in ? '' : t('Du schaust zu und bist in der nächsten Runde dabei.')), S.prompt ? h('p', { class: 'mm-prompt' }, S.prompt) : null, refs.list));
    },
    /** One meme on the wall, rating and result below. */
    show() {
      const e = S.entry;
      const frame = h('div', { class: 'mm-frame is-hung' }, poster(e, bigWidth()));
      refs.bar = h('div', { class: 'mm-bar' });
      refs.frame = frame;
      stage.replaceChildren(h('div', { class: 'mm-show' }, h('div', { class: 'mm-fit' }, frame), refs.bar));
      sfx('card');
    },
    gallery() {
      refs.joker = false;
      refs.cells = S.entries.map((e) => { const el = h('button', { type: 'button', class: 'mm-cell', 'data-k': e.id, onclick: () => pickFav(e.id) }, poster(e, 480), h('span', { class: 'mm-mark' })); return el; });
      refs.jokerBtn = h('button', { type: 'button', class: 'mm-btn mm-jk', 'aria-pressed': 'false', onclick: () => { refs.joker = !refs.joker; sfx('click'); if (Y?.fav) pickFav(Y.fav.id); updateGallery(); } }, levelFace(3), h('span'));
      refs.info = h('p', { class: 'mm-hint' });
      stage.replaceChildren(h('div', { class: 'mm-gal' }, h('div', { class: `mm-grid${refs.cells.length < 5 ? ' is-few' : ''}` }, refs.cells), h('div', { class: 'mm-galfoot' }, refs.jokerBtn, refs.info)));
      if (Y?.fav?.joker) refs.joker = true;
      sfx('card');
    },
    board() {
      refs.rank = h('ol', { class: 'mm-rank' });
      refs.next = h('div', { class: 'mm-next' });
      stage.replaceChildren(h('div', { class: 'mm-board' },
        h('div', { class: 'mm-round' }, S.entries.length ? S.entries.map((e, i) => h('button', { type: 'button', class: `mm-cell${i ? '' : ' is-first'}`, onclick: () => openBox({ ...e, name: nameOf(e.by) }) }, poster(e, i ? 480 : 800), h('span', { class: 'mm-who' }, avatar(e.by), h('b', null, nameOf(e.by)), h('em', null, `+${e.pts + (e.tipHit ? TIP : 0)}`))))
          : h('p', { class: 'mm-center' }, t('Diese Runde kam nichts zustande.'))),
        h('div', { class: 'mm-stand' }, h('h3', null, S.duo ? t('Euer Topf') : t('Zwischenstand')), S.duo ? pot() : refs.rank, refs.next)));
      sfx('score');
    },
  };

  const percent = () => (S.potMax ? Math.min(100, Math.round((S.pot / S.potMax) * 100)) : 0);
  const pot = () => h('div', { class: 'mm-pot' }, h('b', null, t('{n} Punkte', { n: S.pot })), h('i', { style: `--w:${percent()}%` }), h('p', null, t('{n} Prozent von dem, was drin war', { n: percent() })));
  function rankRows() {
    const list = S.roster.filter((r) => r.total || r.in || r.delta).sort((a, b) => b.total - a.total);
    return list.map((r) => ({ k: r.id, sig: [lang, r.name, r.total, r.delta, r.on, list.filter((x) => x.total > r.total).length], build: () => h('li', { class: `${r.id === selfId ? 'is-self' : ''}${r.on ? '' : ' is-off'}` },
      h('span', { class: 'p' }, `${1 + list.filter((x) => x.total > r.total).length}.`), avatar(r.id), h('span', { class: 'n' }, r.id === selfId ? t('Du') : r.name), S.phase === 'board' && r.delta ? h('small', null, `+${r.delta}`) : null, h('b', null, String(r.total))) }));
  }

  function choose(i) {
    if (mine.done || S.phase !== 'write') return;
    sfx('place');
    mine.sel = i;
    mine.pic = Y.hand.pics[i];
    mine.pos = [];
    edited();
    showMine();
  }
  function showMine() {
    const { editor } = refs;
    if (mine.line) {
      refs.empty.hidden = mine.sel >= 0;
      editor.canvas.hidden = mine.sel < 0;
      if (mine.sel >= 0) { mine.tx = [S.prompt]; editor.set(mine, S.prompt); }
      refs.picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === mine.sel)));
    } else editor.set(mine, nameOfPic(mine.pic, lang) || t('Eigenes Bild'));
    updateWrite();
  }
  function updateWrite() {
    if (!refs.submit) return;
    const off = mine.done || S.phase !== 'write';
    refs.editor.lock(off);
    refs.inputs.forEach((x) => { if (x.readOnly !== off) x.readOnly = off; });
    refs.picks?.forEach((x) => { x.disabled = off; });
    const n = Y?.hand?.redraws || 0;
    refs.redraw.disabled = off || n < 1;
    setText(refs.redraw.lastChild, S.settings.mode === 'chill' ? t('Neu ziehen') : t('Neu ziehen ({n})', { n }));
    setText(refs.submit, mine.done ? t('Nochmal ändern') : t('Fertig'));
    refs.submit.classList.toggle('is-main', !mine.done);
    refs.submit.disabled = S.phase !== 'write';
    const here = S.roster.filter((r) => r.in && r.on);
    setText(refs.info, S.phase === 'collect' ? t('Zeit um, die Memes werden eingesammelt.') : mine.done ? t('Abgegeben. {a} von {b} sind fertig.', { a: here.filter((r) => r.done).length, b: here.length }) : '');
  }

  const fresh = () => Y?.ph === 'show' && Y.gid === S.gid && Y.round === S.round && Y.at === S.at;
  function rateBar() {
    const e = S.entry;
    const player = me()?.in;
    // The public state arrives a moment before the private one. Without it nobody knows yet whose meme this is.
    if (player && !S.fav && !fresh()) return h('div', { class: 'mm-levels' });
    const own = fresh() && Y.mine.includes(e.id);
    const vote = fresh() ? Y.vote : null;
    const level = (i, on, cb, disabled) => h('button', { type: 'button', class: `mm-level is-${i}`, 'aria-pressed': String(on), 'data-k': `v${i}`, disabled, onclick: cb }, levelFace(i), h('span', null, t(LEVELS[i][0])));
    if (S.fav) return h('p', { class: 'mm-hint' }, t('Merk dir deinen Favoriten. Gewählt wird am Ende.'));
    if (own && S.duo) return h('div', null, h('p', { class: 'mm-ask' }, t('Dein Meme. Was glaubst du, wie es ankommt?')), h('div', { class: 'mm-levels is-tip' }, [0, 1, 2].map((i) => level(i, Y.tip === i, () => { sfx('click'); Y.tip = i; act('vote', { id: e.id, tip: i }); render(); }))));
    if (own) return h('p', { class: 'mm-ask' }, t('Das ist deins. Lass dir nichts anmerken.'));
    if (!player) return h('p', { class: 'mm-hint' }, t('Du schaust zu und bist in der nächsten Runde dabei.'));
    return h('div', { class: 'mm-levels' }, [0, 1, 2, 3].map((i) => level(i, vote === i, () => { sfx(i === 3 ? 'powerup' : 'place'); if (Y) Y.vote = i; act('vote', { id: e.id, v: i }); render(); }, i === 3 && !Y?.joker)));
  }
  function resultBar() {
    const e = S.entry;
    return h('div', { class: 'mm-result' }, avatar(e.by, 'is-big'), h('div', { class: 'w' }, h('small', null, t('Von')), h('b', null, nameOf(e.by))),
      h('div', { class: 'mm-tally' }, e.tally.map((n, i) => (n ? h('span', { 'aria-label': `${t(LEVELS[i][0])}: ${n}` }, levelFace(i), `×${n}`) : null))),
      h('div', { class: 'mm-pts' }, h('b', null, `+${e.pts}`), S.duo ? h('small', null, e.tipHit ? t('Tipp richtig, +{n}', { n: TIP }) : t('Tipp daneben')) : null));
  }
  function updateShow() {
    const e = S.entry;
    refs.frame.classList.toggle('is-judged', S.phase === 'verdict');
    if (refs.pic !== e.pic) { if (refs.pic) refs.frame.replaceChildren(poster(e, bigWidth())); refs.pic = e.pic; }
    const go = isHost && (S.phase === 'verdict' ? !S.timed : true);
    sections(refs.bar, [
      S.phase === 'show' ? { k: 'rate', sig: [lang, S.at, fresh() && Y.mine.join(), Y?.vote, Y?.tip, Y?.joker, me()?.in, S.duo], build: rateBar } : { k: 'res', sig: [lang, S.at], build: resultBar },
      { k: 'i', sig: [lang, S.phase, S.votes, S.need, go, e.pic], build: () => h('div', { class: 'mm-sub' }, h('span', null, S.phase === 'show' && !S.fav ? t('{a} von {b} haben bewertet', { a: S.votes, b: S.need }) : ''),
        isHost && isOwn(e.pic) ? h('button', { type: 'button', class: 'mm-btn is-quiet', onclick: () => removePhoto(e.pic) }, t('Bild entfernen')) : null,
        go ? h('button', { type: 'button', class: 'mm-btn is-quiet', 'data-k': 'next', onclick: next }, t('Weiter')) : null) },
    ]);
    if (S.phase === 'verdict' && !refs.judged) { refs.judged = true; sfx(e.pts >= 100 ? 'powerup' : 'score'); }
  }

  function pickFav(id) {
    if (S.phase !== 'gallery' || Y?.mine.includes(id) || !me()?.in) return;
    sfx('place');
    if (Y) Y.fav = { id, joker: refs.joker };
    act('favourite', { id, joker: refs.joker });
    updateGallery();
  }
  function updateGallery() {
    S.entries.forEach((e, i) => {
      const own = Y?.mine.includes(e.id);
      const c = refs.cells[i];
      const on = Y?.fav?.id === e.id;
      c.setAttribute('aria-pressed', String(on));
      c.disabled = own || !me()?.in;
      setText(c.lastChild, own ? t('deins') : on ? (Y.fav.joker ? t('Favorit mit Joker') : t('Favorit')) : '');
      if (c.firstChild.__m.pic !== e.pic) c.replaceChild(poster(e, 480), c.firstChild);
    });
    refs.jokerBtn.hidden = !Y?.joker || !me()?.in;
    refs.jokerBtn.setAttribute('aria-pressed', String(refs.joker));
    setText(refs.jokerBtn.lastChild, t('Mit Joker, zählt doppelt'));
    setText(refs.info, t('Tippe auf deinen Favoriten. {a} von {b} haben gewählt', { a: S.votes, b: S.need }));
  }
  function updateBoard() {
    if (!S.duo) sections(refs.rank, rankRows());
    const last = S.round >= S.rounds;
    sections(refs.next, [isHost ? { k: 'n', sig: [lang, last], build: () => btn(last ? t('Zur Siegerehrung') : t('Nächste Runde'), next, 'is-main', { 'data-k': 'next' }) } : { k: 'w', sig: [lang, last], build: () => h('p', { class: 'mm-hint' }, last ? t('Gleich kommt die Siegerehrung.') : t('Gleich geht es weiter.')) }]);
  }

  function renderTop() {
    const label = { write: t('Schreiben'), collect: t('Schreiben'), show: S.fav ? t('Ansehen') : t('Bewerten'), verdict: t('Bewerten'), gallery: t('Favorit wählen'), board: t('Ergebnis der Runde') }[S.phase];
    const sub = ['show', 'verdict'].includes(S.phase) ? t('Meme {a} von {b}', { a: S.at + 1, b: S.count }) : S.phase === 'write' && isHost && S.settings.mode === 'chill' ? '' : t(MODE_TEXT[S.settings.mode][0]);
    sections(top, [
      { k: 'a', sig: [lang, label, S.round, S.rounds, sub], build: () => h('div', { class: 'mm-title' }, h('b', null, label), h('small', null, `${t('Runde {a} von {b}', { a: S.round, b: S.rounds })}${sub ? ` · ${sub}` : ''}`)) },
      ...(isHost && S.phase === 'write' ? [{ k: 'skip', sig: lang, build: () => h('button', { type: 'button', class: 'mm-btn is-quiet', 'data-k': 'skip', onclick: next }, S.settings.mode === 'chill' ? t('Weiter') : t('Zeit beenden')) }] : []),
      { k: 'time', build: () => (refs.time = h('div', { class: 'mm-time', role: 'timer' })) },
    ]);
    refs.time = top.querySelector('.mm-time');
    const writing = S.phase === 'write' || S.phase === 'collect';
    people.hidden = ['board', 'gallery'].includes(S.phase);
    sections(people, S.roster.map((r) => ({ k: r.id, sig: [lang, r.name, r.total, r.on, r.in, writing && r.done, S.duo], build: () => h('li', { class: `${r.id === selfId ? 'is-self' : ''}${r.on ? '' : ' is-off'}${r.in ? '' : ' is-new'}` }, avatar(r.id), h('span', null, r.id === selfId ? t('Du') : r.name),
      writing && r.done ? h('i', { class: 'ok', 'aria-label': t('fertig') }, icon('check')) : r.in ? (S.duo ? null : h('b', null, String(r.total))) : h('small', null, t('schaut zu'))) })));
  }

  /* ---------------------------------------------------------------- ceremony */

  function renderFinal() {
    const ready = album.gid === S.gid;
    const list = ready ? ranked(album.list) : [];
    const topList = list.slice(0, 3);
    const winners = rankRows();
    const best = S.roster.filter((r) => r.total).sort((a, b) => b.total - a.total);
    const champ = best.filter((r) => r.total === best[0]?.total);
    const key = JSON.stringify([lang, S.gid, ready, list.map((x) => x.pic), S.roster.map((r) => [r.id, r.name, r.total])]);
    if (refs.finalKey !== key) {
      const scroll = finale.scrollTop;
      const again = refs.finalKey !== undefined;
      refs.finalKey = key;
      const place = (m, i) => h('article', { class: `mm-place is-${i + 1}${again ? ' is-still' : ''}` }, h('div', { class: 'mm-no' }, i ? `${i + 1}.` : icon('crown')),
        h('button', { type: 'button', class: 'mm-frame', 'aria-label': `${t('Meme ansehen')}: ${memeLabel(m)}`, onclick: () => openBox(m) }, poster(m, i ? 800 : bigWidth())),
        h('div', { class: 'mm-by' }, avatar(m.by), h('b', null, m.name), h('em', null, S.duo ? '' : t('{n} Punkte', { n: m.pts }))), saveRow(m));
      finale.replaceChildren(h('div', { class: 'mm-finalin' },
        h('header', null, h('p', null, t('Siegerehrung')), h('h2', null, S.duo ? t('{n} Prozent auf einer Wellenlänge', { n: percent() }) : champ.length === 1 ? (champ[0].id === selfId ? t('Du gewinnst') : t('{name} gewinnt', { name: champ[0].name })) : champ.length > 1 ? t('Gleichstand an der Spitze') : t('Unentschieden')),
          S.duo ? h('p', null, t('{a} von {b} Punkten im gemeinsamen Topf', { a: S.pot, b: S.potMax })) : null),
        list.length ? h('h3', null, t('Die besten Memes des Abends')) : ready ? h('p', { class: 'mm-hint' }, t('Heute hat niemand etwas abgegeben.')) : h('p', { class: 'mm-hint' }, t('Moment …')),
        h('div', { class: `mm-podium has-${topList.length}` }, topList.map(place)),
        h('div', { class: 'mm-finalcols' }, S.duo ? null : h('section', null, h('h3', null, t('Rangliste')), h('ol', { class: 'mm-rank' }, winners.map((r) => r.build()))),
          list.length > 3 ? h('section', null, h('h3', null, t('Alle Memes'), h('small', null, t('Antippen zum Speichern'))), h('div', { class: 'mm-grid is-small' }, list.slice(3).map((m) => h('button', { type: 'button', class: 'mm-cell', onclick: () => openBox(m) }, poster(m, 480), h('span', { class: 'mm-who' }, h('b', null, m.name)))))) : null),
        h('div', { class: `mm-finalfoot${isHost ? ' is-host' : ''}` }, isHost ? [btn(t('Nochmal spielen'), () => { sfx('powerup'); host.start(); }, 'is-main', { 'data-k': 'again', disabled: S.roster.filter((r) => r.on).length < 2 }), btn(t('Einstellungen ändern'), () => { sfx('click'); host.toLobby(); }, '', { 'data-k': 'lobby' })] : h('p', { class: 'mm-wait' }, t('Der Host startet die nächste Runde.')))));
      finale.scrollTop = scroll;
    }
  }

  /* ---------------------------------------------------------------- studio (no net) */

  const studio = { pic: '', tx: [], pos: [], line: false };
  function openStudio(pic) {
    Object.assign(studio, { pic, tx: [], pos: [] });
    prunePhotos();
    screen = '';
    render();
  }
  function renderStudio() {
    if (!studio.pic) studio.pic = 'altar';
    const key = `studio:${studio.pic}:${lang}`;
    if (screen === key) return;
    screen = key;
    refs = { inputs: [] };
    setup.hidden = finale.hidden = true;
    play.hidden = false;
    people.hidden = true;
    top.replaceChildren(h('div', { class: 'mm-title' }, h('b', null, t('Meme-Studio')), h('small', null, t('Im Raum spielt ihr gegeneinander. Hier baust du allein.'))));
    const editor = createEditor({ photos, width: bigWidth, onMove: () => {}, onPick: (i) => refs.inputs[i]?.focus() });
    refs.editor = editor;
    const side = h('div', { class: 'mm-side' });
    fieldsOf(studio.pic).forEach((x, i) => {
      studio.tx[i] ??= '';
      const input = h('input', { type: 'text', maxlength: TEXT_MAX, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done', placeholder: x.s === 'say' ? t('Was sagt die Figur?') : x.s === 'tag' ? t('Beschriftung') : i ? t('Noch ein Text') : t('Dein Spruch'),
        oninput: () => { studio.tx[i] = cleanText(input.value); editor.draw(); }, onfocus: () => editor.activate(i), onblur: () => editor.activate(-1), onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } });
      refs.inputs.push(input);
      side.append(h('label', { class: 'mm-field' }, input));
    });
    const random = () => { sfx('card'); const list = TEMPLATES.filter((x) => x.id !== studio.pic); openStudio(list[Math.floor(Math.random() * list.length)].id); };
    side.append(h('div', { class: 'mm-acts' }, iconBtn('dice', t('Anderes Bild'), random), iconBtn('plus', t('Eigenes Bild'), () => fileInput.click())), saveRow(studio),
      h('div', { class: 'mm-choices is-all' }, TEMPLATES.map((x) => h('button', { type: 'button', class: 'mm-choice', 'data-pic': x.id, 'aria-label': lang === 'en' ? x.en : x.de, 'aria-pressed': String(x.id === studio.pic), onclick: () => { sfx('card'); openStudio(x.id); } }))));
    stage.replaceChildren(h('div', { class: 'mm-write is-studio' }, h('div', { class: 'mm-fit' }, editor.el), side));
    editor.set(studio, nameOfPic(studio.pic, lang));
    // 74 thumbnails are drawn as they scroll into view.
    refs.io?.disconnect();
    const io = new IntersectionObserver((list) => list.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); x.target.append(poster({ pic: x.target.dataset.pic }, 200)); } }), { root: side.querySelector('.is-all'), rootMargin: '120px' });
    side.querySelectorAll('[data-pic]').forEach((b) => io.observe(b));
    const all = side.querySelector('.is-all');
    const on = all.querySelector('[aria-pressed=true]');
    if (on) { all.scrollLeft = on.offsetLeft - all.offsetLeft - 60; all.scrollTop = on.offsetTop - all.offsetTop - 80; }
  }

  /* ---------------------------------------------------------------- render */

  function screenKey() {
    if (!S || S.phase === 'lobby') return 'setup';
    if (S.phase === 'final') return `final:${S.gid}`;
    const id = `${S.gid}:${S.round}:${lang}`;
    if (S.phase === 'write' || S.phase === 'collect') return me()?.in && Y?.hand && Y.round === S.round && Y.gid === S.gid ? `write:${mine.key}:${lang}` : `watch:${id}:${me()?.in}`;
    if (S.phase === 'show' || S.phase === 'verdict') return `show:${id}:${S.at}`;
    return `${S.phase}:${id}`;
  }
  const updates = {
    write: updateWrite, show: updateShow, gallery: updateGallery, board: updateBoard,
    watch() { const x = S.roster.filter((r) => r.in && r.on); setText(refs.list, t('{a} von {b} sind fertig.', { a: x.filter((r) => r.done).length, b: x.length })); },
  };
  function render() {
    if (destroyed) return;
    if (!online) return renderStudio();
    if (!S) return;
    const key = screenKey();
    const kind = key.split(':')[0];
    if (key !== screen) {
      const before = screen;
      screen = key;
      refs = {};
      setup.hidden = kind !== 'setup';
      finale.hidden = kind !== 'final';
      play.hidden = kind === 'setup' || kind === 'final';
      if (kind !== 'final') finale.replaceChildren();
      if (kind !== 'board' && kind !== 'final') closeBox();
      if (screens[kind]) { renderTop(); screens[kind](); } else stage.replaceChildren();
      if (kind === 'final') { finale.scrollTop = 0; if (before) { sfx('powerup'); later(() => S?.phase === 'final' && confetti(root, [C.coral, C.paper, C.mustard], 'mm-konf', 26), 1500); } }
      const total = me()?.total || 0;
      if ((kind === 'board' || kind === 'final') && total !== lastScore) { lastScore = total; onScore(total); }
    }
    if (kind === 'setup') return renderSetup();
    if (kind === 'final') return renderFinal();
    renderTop();
    updates[kind]?.();
    updateClock();
  }
  function changed() {
    mergeHand();
    prunePhotos();
    if (host && S.phase === 'final') album = { gid: S.gid, list: host.G.album };
    // Time is up: whatever stands in the fields counts.
    if (S.phase === 'collect' && refs.submit && refs.ended !== S.round) { refs.ended = S.round; sendDraft(true); }
    render();
  }
  function updateClock() {
    if (!refs.time || !S) return;
    const left = Math.max(0, deadline - performance.now());
    const on = S.timed && S.phase !== 'collect';
    setText(refs.time, on ? (left > 60000 ? clock(left) : String(Math.ceil(left / 1000))) : '');
    refs.time.hidden = !on;
    const low = on && S.phase === 'write' && left <= 10000;
    refs.time.classList.toggle('is-low', low);
    const sec = Math.ceil(left / 1000);
    if (sec !== lastSec) { lastSec = sec; if (low && sec > 0 && sec <= 5 && !mine.done) sfx('tone', 760, 0.05, 'triangle', 0.05); }
  }

  /* ---------------------------------------------------------------- network */

  const fits = (d) => d && typeof d === 'object';
  if (host) {
    const G = host.G;
    const on = (type, fn, any) => offs.push(net.on(type, (d, from) => { if (fits(d) && (any || (d.gid === G.gid && d.round === G.round))) fn(d, from); }));
    on('mm-sync', (_, from) => {
      net.send('mm-state', host.view(), from);
      net.send('mm-you', host.you(from), from);
      if (G.phase === 'final') sendAlbum(from);
    }, true);
    on('mm-draft', (d, from) => host.draft(from, d));
    on('mm-redraw', (_, from) => host.redraw(from));
    on('mm-vote', (d, from) => host.vote(from, d));
    on('mm-favourite', (d, from) => host.favourite(from, d));
    on('mm-up', (d, from) => {
      if (!isOwn(d.id) || !validPhoto(d.d) || photos.has(d.id)) return;
      if (G.pics.some((p) => p.id === d.id)) { photos.add(d.id, d.d); asked.delete(d.id); } else if (host.addPic(d.id, from)) { photos.add(d.id, d.d); queue('mm-pic', d.id); }
    }, true);
    on('mm-have', (d, from) => {
      const now = performance.now();
      const ids = Array.isArray(d.ids) ? d.ids.filter((id) => G.pics.some((p) => p.id === id) && !photos.has(id) && now - (sender.get(id) ?? -1e9) > 4000) : [];
      if (!ids.length) return;
      ids.forEach((id) => sender.set(id, now));
      net.send('mm-ask', { ids }, from);
    }, true);
    on('mm-want', (d, from) => { if (Array.isArray(d.ids)) d.ids.slice(0, 6).forEach((id) => { if (photos.has(id)) queue('mm-pic', id, from); }); }, true);
    on('mm-del', (d, from) => { if (G.pics.some((p) => p.id === d.id && p.by === from)) host.dropPic(d.id); }, true);
  } else if (online) {
    const on = (type, fn) => offs.push(net.on(type, (d, from) => { if (from === hostId() && fits(d)) fn(d); }));
    on('mm-state', (d) => {
      if (!d.settings || !Array.isArray(d.roster) || !Array.isArray(d.pics)) return;
      lastStateAt = performance.now();
      deadline = lastStateAt + (Number(d.left) || 0);
      S = d;
      if (album.gid && album.gid !== S.gid) album = { gid: '', list: [] };
      changed();
    });
    on('mm-you', (d) => { Y = { mine: [], ...d }; mergeHand(); render(); });
    on('mm-album', (d) => {
      if (!Array.isArray(d.list)) return;
      if (parts.gid !== d.gid || d.from === 0) parts = { gid: d.gid, list: [] };
      if (parts.list.length !== d.from) return;
      parts.list.push(...d.list);
      if (parts.list.length >= d.all) { album = { gid: d.gid, list: parts.list }; render(); }
    });
    on('mm-pic', (d) => { if (photos.add(d.id, d.d)) prunePhotos(); });
    on('mm-who', (d) => { const ids = Array.isArray(d.ids) ? d.ids.filter((id) => photos.has(id)) : []; if (ids.length) toHost('mm-have', { ids }); });
    on('mm-ask', (d) => { if (Array.isArray(d.ids)) d.ids.slice(0, PHOTOS_ALL).forEach((id) => { if (photos.has(id)) queue('mm-up', id, hostId()); }); });
  }
  let parts = { gid: '', list: [] };
  const sync = () => { lastSyncAt = performance.now(); toHost('mm-sync', {}); };

  if (online) offs.push(net.onPlayers(() => {
    if (destroyed) return;
    if (host) { S = host.view(); deadline = performance.now() + S.left; dirty = true; saveTable(); render(); host.check(); } else {
      render();
      // Messages are dropped while reconnecting: ask again and hand the text in once more.
      if (performance.now() - lastSyncAt > 1500) sync();
      if (S?.phase === 'write' && refs.submit) mine.dirty = true;
    }
  }));

  /* ---------------------------------------------------------------- clock and layout */

  function tick(dt) {
    const now = performance.now();
    hero(now);
    if (!online) return;
    const away = !isHost && players().find((p) => p.isHost)?.connected === false;
    goneEl.hidden = !away;
    if (away) setText(goneEl, t('Der Host ist kurz weg. Euer Stand bleibt erhalten.'));
    if (host) {
      host.tick(dt);
      if (now - lastSent > 3000) { S = host.view(); deadline = now + S.left; dirty = true; saveTable(); }
      if (dirty && now - lastSent > 280) sendState();
    } else {
      if (now - lastSyncAt > 1200 && (!S || now - lastStateAt > 8000 || (S.phase === 'final' && album.gid !== S.gid) || (S.phase !== 'final' && S.phase !== 'lobby' && (Y?.round !== S.round || (S.phase === 'show' && !fresh()))))) sync();
      if (S?.phase === 'write' && mine.dirty && refs.submit && now - mine.sentAt > 650) sendDraft();
    }
    pump(now);
    updateClock();
  }

  const kb = keyboard(container, root, null);
  function layout() {
    const w = container.clientWidth;
    const hgt = container.clientHeight;
    if (!w || kb.isOpen() || (touch && kb.field())) return;
    const flat = hgt < 520 && w >= 600;
    root.classList.toggle('is-flat', flat);
    root.classList.toggle('is-tall', !flat && w < 760);
  }
  const observer = new ResizeObserver(() => { layout(); kb.fit(); });
  observer.observe(container);
  const onVisible = () => { if (!document.hidden && online && !isHost) sync(); };
  window.addEventListener('pagehide', saveTable);
  document.addEventListener('visibilitychange', onVisible);
  offs.push(() => observer.disconnect(), kb.destroy, ticker(tick, 100), () => window.removeEventListener('pagehide', saveTable), () => document.removeEventListener('visibilitychange', onVisible),
    onLang(() => { for (const el of [panelHead, panelTabs, panelBody, panelFoot, top, people]) el.replaceChildren(); screen = ''; refs = {}; heroNext = 0; heroFrame.replaceChildren(); render(); }));

  layout();
  finale.hidden = play.hidden = true;
  loadFont()?.then?.(() => { if (!destroyed) { heroNext = 0; if (S || !online) { refs.editor?.draw(); for (const c of root.querySelectorAll('canvas')) if (c.__m?.tx) repaint(c); } } });
  if (host) {
    S = host.view();
    Y = host.you(selfId);
    deadline = performance.now() + S.left;
    mergeHand();
    sendState();
    changed();
  } else if (online) sync();
  else render();

  return {
    restart() {
      if (destroyed || !isHost) return;
      if (host) host.toLobby();
      else openStudio(TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)].id);
    },
    setPaused(value) { if (!online && !destroyed) root.inert = Boolean(value); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      timers.forEach(clearTimeout);
      offs.forEach((off) => off?.());
      photos.clear();
      pending.clear();
      table.clear();
      freeArt();
      root.remove();
    },
    debug: () => ({ S, Y, G: host?.G, mine, photos, album, host, studio, bulk }),
  };
}
