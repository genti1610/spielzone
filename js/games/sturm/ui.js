// All HTML of the card table: settings, name plates, buttons, choices, result.
import { CSS } from './style.js';
import { INK, MARK } from './cards.js';
import { COLOR_NAME, COLORS, TEMPLATES, templateOf } from './rules.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const PLAYER_COLORS = ['#f08c1c', '#f1dfbb', '#e2648a', '#8fb7d9', '#a7c957', '#c9a4e6'];
const mark = (c) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${MARK[c]}"/></svg>`;
const seg = (key, value, options, off) => `<span class="ks-seg" role="group">${options.map(([v, label]) => `<button type="button" data-act="opt" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(value)}" ${off}>${label}</button>`).join('')}</span>`;
const toggle = (key, on, title, text, off) => `<button type="button" class="ks-row" role="switch" aria-checked="${on}" data-act="opt" data-k="${key}" data-v="${!on}" ${off}><span><b>${title}</b><small>${text}</small></span><i class="ks-sw"></i></button>`;
const row = (title, text, control) => `<div class="ks-row is-col"><span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span>${control}</div>`;
const TEMPLATE_TEXT = {
  klassisch: ['Klassisch', 'Schlicht: ziehen, wenn nichts passt.'],
  haus: ['Hausregeln', 'Stapeln, 7 und 0 tauschen, zwischenwerfen, anzweifeln.'],
  sturm: ['Sturm', 'Mit Böe, Wirbel und Blitz. 7 und 0 tauschen.'],
};
export const rulesName = (r) => TEMPLATE_TEXT[templateOf(r)]?.[0] ?? 'Eigene Regeln';

function rulesHtml(m, off) {
  const r = m.rules, t = templateOf(r);
  return `<div class="ks-cards">${Object.keys(TEMPLATES).map((id) => `<button type="button" class="ks-card ${t === id ? 'on' : ''}" aria-pressed="${t === id}" data-act="template" data-v="${id}" ${off}>${TEMPLATE_TEXT[id][0]}<span>${TEMPLATE_TEXT[id][1]}</span></button>`).join('')}</div>
  ${row('Partie', 'Wer gewinnt, bekommt die Punkte der übrigen Karten', seg('goal', r.goal, [[0, 'Eine Runde'], [200, 'Bis 200'], [500, 'Bis 500']], off))}
  ${row('Karten am Anfang', '', seg('cards', r.cards, [[5, '5'], [7, '7'], [10, '10']], off))}
  ${toggle('storm', r.storm, 'Sturmkarten', 'Böe wirft alle Karten einer Farbe ab. Wirbel mischt alle Hände neu. Blitz lässt jemanden 3 ziehen.', off)}
  ${row('Ziehkarten stapeln', 'Statt zu ziehen eine weitere darauflegen', seg('stack', r.stack, [['aus', 'Aus'], ['gleich', 'Gleiche'], ['alle', '+2 und +4']], off))}
  ${toggle('sevenZero', r.sevenZero, '7 und 0 tauschen', '7 tauscht deine Hand mit jemandem. Bei 0 wandern alle Hände weiter.', off)}
  ${toggle('jump', r.jump, 'Zwischenwerfen', 'Wer genau dieselbe Karte hat, darf sie jederzeit legen', off)}
  ${toggle('challenge', r.challenge, '+4 anzweifeln', 'War die Farbe doch auf der Hand, zieht der andere. Sonst ziehst du 2 mehr.', off)}
  ${toggle('until', r.until, 'Ziehen, bis es passt', 'Sonst nur eine Karte', off)}`;
}

function seatsHtml(m, off) {
  const rows = m.seats.map((s, i) => {
    const people = m.online ? m.people.map((p) => [`id:${p.id}`, p.name]) : [['human', 'Mensch']];
    const value = s.kind === 'bot' ? `bot:${s.level}` : s.kind === 'human' ? (m.online ? `id:${s.id}` : 'human') : 'none';
    const opts = [...people, ['bot:leicht', 'Bot, leicht'], ['bot:mittel', 'Bot, mittel'], ['bot:schwer', 'Bot, schwer'], ['none', 'Leer']];
    const name = s.kind === 'none' ? '<output>bleibt leer</output>' : m.online || s.kind === 'bot' ? `<output>${esc(m.names[i])}${s.id && s.id === m.selfId ? ' (Du)' : ''}</output>`
      : `<input type="text" maxlength="14" autocomplete="off" spellcheck="false" data-act="name" data-k="n${i}" data-v="${i}" value="${esc(s.name)}" placeholder="${esc(m.names[i])}" aria-label="Name auf Platz ${i + 1}">`;
    const kind = m.canEdit ? `<select data-act="kind" data-k="k${i}" data-v="${i}" aria-label="Wer spielt auf Platz ${i + 1}?">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : `<output>${s.kind === 'bot' ? `Bot, ${s.level}` : s.kind === 'human' ? 'Mensch' : ''}</output>`;
    return `<div class="ks-seat ${s.kind === 'none' ? 'is-empty' : ''}"><u style="--c:${PLAYER_COLORS[i]}">${i + 1}</u>${name}${kind}</div>`;
  }).join('');
  const hint = m.online ? (m.canEdit ? 'Freie Plätze bleiben leer. Bots spielen nur mit, wenn du sie auswählst.' : 'Der Host verteilt die Plätze und stellt die Regeln ein.')
    : 'Zwei bis sechs spielen mit. Bei mehreren Menschen wandert das Gerät reihum.';
  return `${rows}${m.watchers.length ? `<p class="ks-note">Schauen zu: ${m.watchers.map(esc).join(', ')}</p>` : ''}<p class="ks-note">${hint}</p>
    ${row('Tempo', '', seg('pace', m.options.pace, [['langsam', 'Gemütlich'], ['normal', 'Normal'], ['schnell', 'Flott']], off))}
    ${m.online ? row('Bedenkzeit', 'Danach wird für dich gezogen', seg('think', m.options.think, [[20, '20 s'], [45, '45 s'], [0, 'Ohne']], off)) + row('Wenn jemand fehlt', 'Wer zurückkommt, spielt sofort weiter', seg('away', m.options.away, [['skip', 'Zieht nur'], ['bot', 'Bot springt ein']], off)) : ''}`;
}

export function createUi(container, act) {
  const root = document.createElement('div');
  root.className = 'ks';
  root.innerHTML = `<style>${CSS}</style><div class="ks-stage"></div><div class="ks-over"></div>
    <div class="ks-tag ks-deck"></div><div class="ks-tag ks-color"></div>
    <div class="ks-msg" role="status" aria-live="polite"></div><div class="ks-acts"></div>
    <div class="ks-time" hidden></div><button type="button" class="ks-menu" data-act="menu" aria-label="Menü"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
    <div class="ks-says"></div><section class="ks-pick" hidden></section><section class="ks-panel" hidden></section>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const el = { stage: $('.ks-stage'), over: $('.ks-over'), deck: $('.ks-deck'), color: $('.ks-color'), msg: $('.ks-msg'), acts: $('.ks-acts'), menu: $('.ks-menu'), time: $('.ks-time'), says: $('.ks-says'), pick: $('.ks-pick'), panel: $('.ks-panel') };
  const memo = new Map();
  const put = (node, html) => {
    if (memo.get(node) === html) return;
    memo.set(node, html);
    const a = node.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
    const top = node.querySelector('.ks-body')?.scrollTop;
    node.innerHTML = html;
    if (top) { const b = node.querySelector('.ks-body'); if (b) b.scrollTop = top; }
    if (a?.act) node.querySelector(`[data-act="${a.act}"]${a.k ? `[data-k="${a.k}"]` : ''}${a.v ? `[data-v="${a.v}"]` : ''}`)?.focus({ preventScroll: true });
  };
  const onClick = (e) => {
    const b = e.target.closest('button[data-act]');
    if (b && !b.disabled) act(b.dataset.act, b.dataset.k, b.dataset.v);
  };
  const onChange = (e) => {
    const b = e.target.closest('select,input');
    if (b) act(b.dataset.act, b.dataset.k, b.dataset.v, b.value);
  };
  const stop = (e) => { if (/INPUT|SELECT/.test(e.target.tagName)) e.stopPropagation(); };
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('keydown', stop);
  const timers = new Set();

  return {
    root, el,
    layout() {
      const w = container.clientWidth, h = container.clientHeight;
      const tall = w < h * 0.92;
      root.classList.toggle('is-tall', tall);
      root.classList.toggle('is-short', !tall && h < 520);
      return { w, h, tall, short: !tall && h < 520 };
    },
    playing(on) {
      for (const k of ['over', 'deck', 'color', 'msg', 'acts', 'menu']) el[k].hidden = !on;
      if (!on) { el.time.hidden = true; el.says.innerHTML = ''; }
    },
    plates(list) {
      put(el.over, list.map((p) => `<div class="ks-plate ${p.me ? 'ks-me' : ''} ${p.turn ? 'is-turn' : ''} ${p.count === 1 ? 'is-one' : ''} ${p.away ? 'is-away' : ''}" ${p.me ? '' : `style="left:${Math.round(p.x)}px;top:${Math.round(p.y)}px"`}><i aria-label="${p.count} Karten">${p.count}</i><b>${esc(p.name)}</b>${p.note ? `<small>${esc(p.note)}</small>` : ''}</div>`).join(''));
    },
    tags(deck, color) {
      put(el.deck, deck.text);
      el.deck.style.cssText = `left:${deck.x}px;top:${deck.y}px`;
      put(el.color, `${mark(color.c)}${COLOR_NAME[color.c]}`);
      el.color.classList.toggle('is-y', color.c === 'y');
      el.color.style.cssText = `left:${color.x}px;top:${color.y}px;--c:${INK[color.c]}`;
    },
    message(text, y) { put(el.msg, esc(text)); el.msg.style.top = `${y}px`; },
    acts(list, y) {
      put(el.acts, list.map((b) => `<button type="button" data-act="${b.act}" class="${b.kind ?? ''}">${esc(b.text)}</button>`).join(''));
      el.acts.style.top = y === null ? '' : `${y}px`;
    },
    time(s) {
      el.time.hidden = s === null;
      if (s === null) return;
      el.time.textContent = s;
      el.time.classList.toggle('is-low', s <= 5);
    },
    say(at, text, kind = '', ms = 1500) {
      if (!at) return;
      for (const old of el.says.children) if (old.textContent === text) old.remove();
      const d = document.createElement('div');
      d.className = `ks-say ${kind}`;
      d.textContent = text;
      el.says.appendChild(d);
      const half = d.offsetWidth / 2 + 6;
      d.style.left = `${Math.max(half, Math.min(container.clientWidth - half, at.x))}px`;
      d.style.top = `${Math.max(50, at.y)}px`;
      const t = setTimeout(() => { timers.delete(t); d.remove(); }, ms);
      timers.add(t);
    },
    pick(m) {
      el.pick.hidden = !m;
      if (!m) return;
      const body = m.colors ? `<div class="ks-four">${COLORS.map((c) => `<button type="button" data-act="color" data-v="${c}" class="is-${c}" style="--c:${INK[c]}">${mark(c)}${COLOR_NAME[c]}</button>`).join('')}</div>`
        : `<div class="ks-list">${m.players.map((p) => `<button type="button" class="ks-plain" data-act="target" data-v="${p.p}"><span>${esc(p.name)}</span><span>${p.count} ${p.count === 1 ? 'Karte' : 'Karten'}</span></button>`).join('')}</div>`;
      put(el.pick, `<h3>${esc(m.title)}</h3>${body}<button type="button" class="ks-plain" data-act="cancel">Doch nicht</button>`);
    },
    panel(kind, m) {
      el.panel.hidden = !kind;
      if (!kind) return;
      const off = m.canEdit === false ? 'disabled' : '';
      el.panel.className = `ks-panel is-${kind} ${off ? 'is-view' : ''}`;
      if (kind === 'start') {
        put(el.panel, `<div class="ks-head"><h2>Kartensturm</h2></div><div class="ks-tabs" role="tablist">${[['seats', 'Wer spielt?'], ['rules', 'Regeln']].map(([v, t]) => `<button type="button" role="tab" aria-selected="${m.tab === v}" data-act="tab" data-v="${v}">${t}</button>`).join('')}</div>
          <div class="ks-body">${m.tab === 'rules' ? rulesHtml(m, off) : seatsHtml(m, off)}</div>
          <div class="ks-foot"><p>${esc(m.info)}</p>${off ? '' : `<button type="button" class="ks-main" data-act="start" ${m.ready ? '' : 'disabled'}>Karten austeilen</button>`}</div>`);
      } else {
        put(el.panel, `<div class="ks-head"><h2>${esc(m.title)}</h2></div><div class="ks-body">${m.rank ? m.rank.map((r) => `<div class="ks-rank"><b>${r.place}.</b><span>${esc(r.name)}<small>${esc(r.note)}</small></span><b>${r.points}</b></div>`).join('') : ''}${m.text ? `<p>${esc(m.text)}</p>` : ''}</div>
          <div class="ks-foot">${m.buttons.map(([a, t], i) => `<button type="button" class="${i ? 'ks-plain' : 'ks-main'}" data-act="${a}">${esc(t)}</button>`).join('')}</div>`);
      }
    },
    destroy() {
      for (const t of timers) clearTimeout(t);
      root.removeEventListener('click', onClick);
      root.removeEventListener('change', onChange);
      root.removeEventListener('keydown', stop);
      root.remove();
    },
  };
}
