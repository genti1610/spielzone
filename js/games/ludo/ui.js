// Everything in HTML: settings, player cards, status, result. Gets plain data, reports actions.
import { CSS } from './style.js';
import { COLORS } from './look.js';
import { TEMPLATES, templateOf } from './rules.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sym = (color, tag = 'span', attrs = '') =>
  `<${tag} class="ludo-sym" style="background:${COLORS[color].hex};color:${COLORS[color].ink}" ${attrs}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${COLORS[color].path}"/></svg></${tag}>`;
const seg = (key, value, options, off) => `<span class="ludo-seg" role="group">${options.map(([v, label]) =>
  `<button type="button" data-act="opt" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(value)}" ${off}>${label}</button>`).join('')}</span>`;
const toggle = (key, on, title, text, off) => `<button type="button" class="ludo-row" role="switch" aria-checked="${on}" data-act="opt" data-k="${key}" data-v="${!on}" ${off}><span><b>${title}</b><small>${text}</small></span><span class="ludo-sw"></span></button>`;
const row = (title, text, control) => `<div class="ludo-row is-col"><span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span>${control}</div>`;

export const LEVELS = { leicht: 'leicht', mittel: 'mittel', schwer: 'schwer' };
const TEMPLATE_TEXT = {
  klassisch: ['Klassisch deutsch', '40 Felder. Bei 6 muss eine Figur raus, kein Schutz, vier einzelne Zielfelder.'],
  international: ['Ludo international', '52 Felder. Sternfelder schützen, zwei Figuren sperren, Schlagen bringt einen Extrawurf.'],
};
export const rulesName = (rules) => TEMPLATE_TEXT[templateOf(rules)]?.[0] ?? 'Eigene Regeln';

function rulesHtml(r, off) {
  const t = templateOf(r);
  return `<div class="ludo-cards">${Object.keys(TEMPLATES).map((id) =>
    `<button type="button" class="ludo-card ${t === id ? 'on' : ''}" aria-pressed="${t === id}" data-act="template" data-k="tpl-${id}" data-v="${id}" ${off}>${TEMPLATE_TEXT[id][0]}<span>${TEMPLATE_TEXT[id][1]}</span></button>`).join('')}</div>
  ${row('Figuren', 'Zwei machen das Spiel kurz', seg('figures', r.figures, [[2, '2'], [4, '4']], off))}
  ${toggle('threeTries', r.threeTries, 'Bis zu 3 Würfe für die 6', 'Solange keine Figur ziehen kann, weil alle im Haus oder fertig im Ziel stehen', off)}
  ${toggle('sixAgain', r.sixAgain, '6 heißt nochmal würfeln', 'Nach jeder 6 folgt ein weiterer Wurf', off)}
  ${toggle('tripleSix', r.tripleSix, 'Dreimal 6 verfällt', 'Die dritte 6 in Folge beendet den Zug', off)}
  ${toggle('captureAgain', r.captureAgain, 'Extrawurf nach Schlagen', 'Wer schlägt, würfelt nochmal', off)}
  ${toggle('goalAgain', r.goalAgain, 'Extrawurf im Ziel', 'Wer eine Figur ins Ziel bringt, würfelt nochmal', off)}
  ${toggle('forceCapture', r.forceCapture, 'Schlagzwang', 'Wer schlagen kann, muss schlagen', off)}
  ${toggle('mustLeave', r.mustLeave, 'Bei 6 muss eine Figur raus', 'Danach wird zuerst das Startfeld geräumt', off)}
  ${toggle('safe', r.safe, 'Sicherheitsfelder', r.board === 'ludo' ? 'Auf Start und Stern wird nicht geschlagen' : 'Auf den Startfeldern wird nicht geschlagen', off)}
  ${toggle('exact', r.exact, 'Genau ins Ziel', 'Wer zu viel würfelt, bleibt stehen', off)}
  ${row('Zwei eigene Figuren auf einem Feld', 'Blockade: niemand kommt vorbei', seg('stack', r.stack, [['no', 'Nein'], ['yes', 'Ja'], ['block', 'Blockade']], off))}
  ${row('Brett', '', seg('board', r.board, [['kreuz', '40 Felder'], ['ludo', '52 Felder']], off))}`;
}

function flowHtml(m, off) {
  const o = m.options;
  return `${row('Tempo', '', seg('pace', o.pace, [['langsam', 'Gemütlich'], ['normal', 'Normal'], ['schnell', 'Flott']], off))}
  ${row('Nur ein Zug möglich', 'Die Figur zieht dann von selbst', seg('auto', o.auto, [['aus', 'Nie'], ['kurz', 'Nach 1 s'], ['lang', 'Nach 3 s']], off))}
  ${m.online ? row('Bedenkzeit', 'Danach gilt die Regel darunter', seg('think', o.think, [[30, '30 s'], [60, '60 s'], [0, 'Ohne']], off)) : ''}
  ${m.online ? row('Wenn jemand fehlt', 'Wer zurückkommt, spielt sofort weiter', seg('away', o.away, [['skip', 'Aussetzen'], ['bot', 'Bot springt ein']], off)) : ''}
  ${toggle('motion', m.motion, 'Kamerafahrten', 'Die Kamera folgt der Figur ein Stück', '')}`;
}

function seatsHtml(m, off) {
  const quick = m.online ? '' : `<div class="ludo-quick">${[['2', 'Zu zweit'], ['3', 'Zu dritt'], ['4', 'Zu viert'], ['solo', 'Allein gegen Bots']].map(([v, label]) =>
    `<button type="button" class="${m.quick === v ? 'on' : ''}" aria-pressed="${m.quick === v}" data-act="quick" data-k="q-${v}" data-v="${v}">${label}</button>`).join('')}</div>`;
  const rows = m.seats.map((s, i) => {
    const color = COLORS[s.color];
    const canColor = m.canEdit || (s.id && s.id === m.selfId);
    const swatch = sym(s.color, 'button', `type="button" data-act="color" data-k="c-${i}" data-v="${i}" aria-label="Platz ${i + 1}: ${color.name}, Farbe wechseln" title="Farbe wechseln" ${canColor ? '' : 'disabled'}`);
    const value = s.kind === 'bot' ? `bot:${s.level}` : s.kind === 'human' ? (m.online ? `id:${s.id}` : 'human') : 'none';
    const people = m.online ? m.people.map((p) => [`id:${p.id}`, p.name]) : [['human', 'Mensch']];
    const opts = [...people, ['bot:leicht', 'Bot, leicht'], ['bot:mittel', 'Bot, mittel'], ['bot:schwer', 'Bot, schwer'], ['none', 'Leer']];
    const name = s.kind === 'none' ? '<output>bleibt leer</output>'
      : m.online ? `<output>${esc(m.names[i])}${s.id === m.selfId && s.id ? ' (Du)' : ''}</output>`
        : `<input type="text" maxlength="14" autocomplete="off" spellcheck="false" data-act="name" data-k="n-${i}" data-v="${i}" value="${esc(s.name)}" placeholder="${esc(m.names[i])}" aria-label="Name auf Platz ${i + 1}">`;
    const kind = m.canEdit
      ? `<select data-act="kind" data-k="k-${i}" data-v="${i}" aria-label="Wer spielt auf Platz ${i + 1}?">${opts.map(([v, label]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`
      : `<output>${s.kind === 'bot' ? `Bot, ${s.level}` : s.kind === 'human' ? 'Mensch' : ''}</output>`;
    return `<div class="ludo-seat ${s.kind === 'none' ? 'is-empty' : ''}">${swatch}${name}${kind}</div>`;
  }).join('');
  const watching = m.online && m.watchers.length ? `<p class="ludo-note">Schauen zu: ${m.watchers.map(esc).join(', ')}</p>` : '';
  const hint = m.online
    ? (m.canEdit ? 'Freie Plätze bleiben leer. Bots spielen nur mit, wenn du sie auswählst.' : 'Der Host verteilt die Plätze. Deine Farbe kannst du selbst wechseln.')
    : 'Reihum im Uhrzeigersinn. Tippe auf ein Zeichen, um die Farbe zu wechseln.';
  return `${quick}${rows}${watching}<p class="ludo-note">${hint}</p>`;
}

export function createUi(container, on) {
  const el = document.createElement('div');
  el.className = 'ludo';
  el.innerHTML = `<style>${CSS}</style><div class="ludo-stage"></div>
  <div class="ludo-hud" hidden>
    <div class="ludo-players"></div>
    <div class="ludo-side">
      <div class="ludo-status" role="status" aria-live="polite"><strong></strong><p></p><div class="ludo-tries" hidden></div></div>
      <div class="ludo-act"><button type="button" class="ludo-main" data-act="roll" data-k="roll"><span></span><i></i></button></div>
    </div>
    <div class="ludo-tools">
      <button type="button" class="ludo-quiet" data-act="view" data-k="view"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 21 8 12 13 3 8ZM3 8V16L12 21 21 16V8M12 13V21"/></svg><span></span></button>
      <button type="button" class="ludo-quiet" data-act="menu" data-k="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7H20M4 12H20M4 17H20"/></svg><span>Menü</span></button>
    </div>
  </div>
  <section class="ludo-panel" hidden></section><div class="ludo-toast" role="status"></div>`;
  container.appendChild(el);
  const $ = (q) => el.querySelector(q);
  const hud = $('.ludo-hud');
  const panel = $('.ludo-panel');
  const status = $('.ludo-status');
  const button = $('.ludo-main');
  const toastEl = $('.ludo-toast');
  let toastTimer = 0;
  let tab = 'seats';
  let last = null; // redraw for tab changes
  let playersKey = '';
  let panelKey = '';

  function fill(html, cls) {
    const key = cls + html;
    if (key === panelKey && !panel.hidden) return;
    const sameKind = panel.dataset.kind === cls;
    const scroll = sameKind ? panel.querySelector('.ludo-body')?.scrollTop ?? 0 : 0;
    const focused = panel.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    panelKey = key;
    panel.dataset.kind = cls;
    panel.className = `ludo-panel ${cls}`;
    panel.innerHTML = html;
    panel.hidden = false;
    const body = panel.querySelector('.ludo-body');
    if (body) body.scrollTop = scroll;
    if (focused) panel.querySelector(`[data-k="${focused}"]`)?.focus({ preventScroll: true });
  }

  function showSetup(m) {
    last = m;
    hud.hidden = true;
    const off = m.canEdit ? '' : 'disabled';
    const tabs = [['seats', 'Spieler'], ['rules', 'Regeln'], ['flow', 'Ablauf']];
    const body = tab === 'seats' ? seatsHtml(m, off) : tab === 'rules' ? rulesHtml(m.rules, off) : flowHtml(m, off);
    const n = m.seats.filter((s) => s.kind !== 'none').length;
    const bots = m.seats.filter((s) => s.kind === 'bot').length;
    const who = `${n - bots} ${n - bots === 1 ? 'Mensch' : 'Menschen'}${bots ? `, ${bots} ${bots === 1 ? 'Bot' : 'Bots'}` : ''}`;
    fill(`<div class="ludo-head"><h2>Ludo</h2><div class="ludo-dots">${m.seats.filter((s) => s.kind !== 'none').map((s) => sym(s.color)).join('')}</div></div>
      <div class="ludo-tabs" role="tablist">${tabs.map(([id, label]) => `<button type="button" role="tab" aria-selected="${tab === id}" data-act="tab" data-k="t-${id}" data-v="${id}">${label}</button>`).join('')}</div>
      <div class="ludo-body">${body}</div>
      <div class="ludo-foot"><p>${n < 2 ? 'Mindestens zwei Plätze besetzen' : `${who} · ${rulesName(m.rules)}`}</p>
      <button type="button" class="ludo-main" data-act="start" data-k="start" ${m.canEdit && n >= 2 ? '' : 'disabled'}>${m.canEdit ? 'Spiel starten' : 'Der Host startet gleich'}</button></div>`,
    `is-setup ${tab} ${m.canEdit ? '' : 'is-view'}`);
  }

  function showResult(m) {
    hud.hidden = true;
    fill(`<div class="ludo-head"><h2>${esc(m.title)}</h2></div>
      <div class="ludo-body">${m.rows.map((r) => `<div class="ludo-rank"><span class="ludo-place">${r.place}.</span>${sym(r.color)}<span><b>${esc(r.name)}</b><small>${esc(r.text)}</small></span></div>`).join('')}${m.note ? `<p class="ludo-note">${esc(m.note)}</p>` : ''}</div>
      <div class="ludo-foot">${m.canEdit ? '<div class="ludo-two"><button type="button" class="ludo-main" data-act="again" data-k="again">Nochmal</button><button type="button" class="ludo-quiet" data-act="settings" data-k="settings">Einstellungen</button></div>' : '<p>Der Host startet die nächste Partie.</p>'}</div>`, 'is-result');
  }

  function showMenu(m) {
    fill(`<div class="ludo-head"><h2>Menü</h2><button type="button" class="ludo-quiet" data-act="close" data-k="close">Weiterspielen</button></div>
      <div class="ludo-body">${toggle('motion', m.motion, 'Kamerafahrten', 'Die Kamera folgt der Figur ein Stück', '')}
      ${row('Tempo', '', seg('pace', m.options.pace, [['langsam', 'Gemütlich'], ['normal', 'Normal'], ['schnell', 'Flott']], m.canEdit ? '' : 'disabled'))}
      <h3 style="margin:14px 0 4px;font-size:19px">Regeln dieser Partie: ${rulesName(m.rules)}</h3>
      <ul style="margin:0;padding-left:20px">${m.list.map((t) => `<li style="margin:4px 0">${t}</li>`).join('')}</ul></div>
      ${m.canEdit ? `<div class="ludo-foot"><button type="button" class="ludo-quiet" style="width:100%" data-act="settings" data-k="settings">${m.sure ? 'Wirklich? Die Partie endet' : 'Partie beenden, Einstellungen öffnen'}</button></div>` : ''}`, 'ludo-menu');
  }

  function click(e) {
    const t = e.target.closest?.('[data-act]');
    if (!t || t.disabled || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
    const { act, k, v } = t.dataset;
    if (e.detail && hud.contains(t)) t.blur(); // keep the space bar for the die after a mouse click
    if (act === 'tab') {
      tab = v;
      on('click');
      showSetup(last);
    } else on(act, v, k);
  }
  const change = (e) => { if (e.target.dataset?.act === 'kind') on('kind', e.target.dataset.v, e.target.value); };
  const input = (e) => { if (e.target.dataset?.act === 'name') on('name', e.target.dataset.v, e.target.value); };
  el.addEventListener('click', click);
  el.addEventListener('change', change);
  el.addEventListener('input', input);

  return {
    el,
    stage: $('.ludo-stage'),
    showSetup, showResult, showMenu,
    get panelOpen() { return !panel.hidden; },
    hidePanel() { panel.hidden = true; panelKey = ''; },
    showHud() { hud.hidden = false; },
    players(list) {
      const html = list.map((p) => `<div class="ludo-player ${p.turn ? 'is-turn' : ''} ${p.bot ? 'is-bot' : ''}" style="--c:${COLORS[p.color].hex};--ci:${COLORS[p.color].ink};--cd:${COLORS[p.color].deep}">${sym(p.color)}<span><b>${esc(p.name)}</b><small>${esc(p.text)}</small></span>${p.place ? `<span class="ludo-place">${p.place}.</span>` : `<span class="ludo-pips" role="img" aria-label="${p.done} von ${p.total} im Ziel">${Array.from({ length: p.total }, (_, i) => `<u class="${i < p.done ? 'on' : ''}"></u>`).join('')}</span>`}${p.claim ? `<button type="button" data-act="claim" data-v="${p.seat}">Platz übernehmen</button>` : ''}</div>`).join('');
      if (html === playersKey) return;
      playersKey = html;
      $('.ludo-players').innerHTML = html;
    },
    status({ title, text = '', color, tries }) {
      const [strong, p, box] = status.children;
      if (strong.textContent !== title) strong.textContent = title;
      if (p.textContent !== text) p.textContent = text;
      status.style.setProperty('--c', COLORS[color].hex);
      box.hidden = !tries;
      if (tries) box.innerHTML = `<span>Versuch ${tries.now} von ${tries.of}</span>${Array.from({ length: tries.of }, (_, i) => `<u class="${i < tries.used ? 'used' : i === tries.used ? 'now' : ''}">${i < tries.used ? '✕' : i + 1}</u>`).join('')}`;
    },
    button({ label, enabled, run = 0 }) {
      const [text, bar] = button.children;
      if (text.textContent !== label) text.textContent = label;
      button.disabled = !enabled;
      const t = run ? `${run}s` : '';
      if (bar.dataset.t !== t) {
        bar.dataset.t = t;
        bar.className = '';
        if (run) {
          void bar.offsetWidth;
          bar.style.setProperty('--t', t);
          bar.className = 'run';
        }
      }
    },
    view(top) { $('[data-act=view] span').textContent = top ? 'Schräg' : 'Von oben'; },
    toast(text) {
      toastEl.textContent = text;
      toastEl.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2300);
    },
    /** 'wide' | 'tall' | 'short' */
    shape() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const s = h > w * 1.05 ? 'tall' : h < 500 ? 'short' : 'wide';
      el.classList.toggle('is-tall', s === 'tall');
      el.classList.toggle('is-short', s === 'short');
      return s;
    },
    destroy() {
      clearTimeout(toastTimer);
      el.remove();
    },
  };
}
