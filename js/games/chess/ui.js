// All HTML of the chess table: score sheet, players, start panel, result. Gets plain data, reports actions.
import { CSS } from './style.js';
import { LEVELS } from './levels.js';
import { symbolUrl } from './symbols.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICONS = {
  undo: '<path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3"/>',
  hint: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2z"/>',
  flat: '<rect x="4" y="4" width="16" height="16"/><path d="M12 4v16M4 12h16"/>',
  solid: '<path d="M12 3 21 8v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8"/>',
  flip: '<path d="M7 4v14l-3-3M17 20V6l3 3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const seg = (key, value, options) => `<div class="ch-seg" role="group">${options.map(([v, label]) =>
  `<button type="button" data-act="set" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('')}</div>`;

export const TIMES = [['0', 'Ohne'], ['1+0', '1 min'], ['3+2', '3 + 2'], ['5+0', '5 min'], ['10+5', '10 + 5'], ['30+0', '30 min']];
export const fmtTime = (ms) => {
  const s = Math.max(0, ms) / 1000;
  if (s < 10) return `0:0${Math.floor(s)},${Math.floor((s * 10) % 10)}`;
  const t = Math.ceil(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export function createUi(container, act) {
  const root = document.createElement('div');
  root.className = 'ch';
  root.innerHTML = `<style>${CSS}</style><div class="ch-stage"></div>
    <div class="ch-side"><div class="ch-player" data-p="top"></div>
      <div class="ch-ask" hidden></div>
      <div class="ch-sheet"><div class="ch-status" role="status" aria-live="polite"></div><div class="ch-moves" aria-label="Zugliste"></div></div>
      <div class="ch-player" data-p="bottom"></div><div class="ch-tools"></div></div>
    <div class="ch-toast" aria-hidden="true"></div><div class="ch-promo" hidden></div><section class="ch-panel" hidden></section>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const el = { stage: $('.ch-stage'), side: $('.ch-side'), top: $('[data-p=top]'), bottom: $('[data-p=bottom]'), status: $('.ch-status'), moves: $('.ch-moves'), tools: $('.ch-tools'), ask: $('.ch-ask'), toast: $('.ch-toast'), promo: $('.ch-promo'), panel: $('.ch-panel') };
  const memo = new Map();
  const put = (node, html) => {
    if (memo.get(node) === html) return false;
    memo.set(node, html);
    const old = node.contains(document.activeElement) ? document.activeElement.dataset : null;
    const scroll = node.querySelector('.ch-body')?.scrollTop;
    node.innerHTML = html;
    if (scroll) { const b = node.querySelector('.ch-body'); if (b) b.scrollTop = scroll; }
    if (old?.act) node.querySelector(`[data-act="${old.act}"]${old.k ? `[data-k="${old.k}"]` : ''}${old.v ? `[data-v="${old.v}"]` : ''}`)?.focus({ preventScroll: true });
    return true;
  };
  function click(e) {
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled) act(b.dataset.act, b.dataset.k, b.dataset.v);
  }
  root.addEventListener('click', click);

  let toastTimer = 0;
  function toast(text, kind = '', ms = 1300) {
    el.toast.textContent = text;
    el.toast.className = `ch-toast on ${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('on'), ms);
  }

  function player(node, p) {
    node.classList.toggle('is-black', p.color === -1);
    node.classList.toggle('is-turn', p.turn);
    const html = `<img src="${symbolUrl(p.color * 6)}" alt="${p.color === 1 ? 'Weiß' : 'Schwarz'}"><b>${esc(p.name)}</b><small>${p.lost.map((t) => `<img src="${symbolUrl(-p.color * t)}" alt="">`).join('')}${p.plus > 0 ? `<i>+${p.plus}</i>` : ''}${p.lost.length ? '' : esc(p.note || (p.color === 1 ? 'Weiß' : 'Schwarz'))}</small>${p.clock === null ? '' : `<span class="ch-clock ${p.clock < 20000 ? 'is-low' : ''}">${fmtTime(p.clock)}</span>`}`;
    put(node, html);
  }

  function startHtml(m) {
    const o = m.opts;
    const time = `<h3>Bedenkzeit je Seite</h3>${seg('time', o.time, TIMES)}`;
    let body = '';
    let foot = '';
    if (o.tab === 'bot') {
      const lv = LEVELS[o.level - 1];
      body = `<h3>Gegner</h3><div class="ch-levels">${LEVELS.map((l) => `<button type="button" data-act="set" data-k="level" data-v="${l.id}" class="${l.id === o.level ? 'on' : ''} ${m.won.includes(l.id) ? 'won' : ''}" aria-pressed="${l.id === o.level}"><i>${l.id}</i>${l.name}</button>`).join('')}</div>
        <p class="ch-note">${lv.name}: ${lv.text}.</p><h3>Deine Farbe</h3>${seg('color', o.color, [['w', 'Weiß'], ['z', 'Zufall'], ['b', 'Schwarz']])}${time}`;
      foot = '<button type="button" class="ch-main" data-act="start">Partie beginnen</button>';
    } else if (o.tab === 'duo') {
      body = `${time}<button type="button" class="ch-sw" role="switch" aria-checked="${o.turn}" data-act="set" data-k="turn" data-v="${!o.turn}">Brett nach jedem Zug drehen<i></i></button><p class="ch-note">Zwei Personen, ein Gerät. Weiß beginnt.</p>`;
      foot = '<button type="button" class="ch-main" data-act="start">Partie beginnen</button>';
    } else {
      body = m.groups.map((g) => `<h3>${g.name} · ${g.items.filter((t) => t.done).length} von ${g.items.length}</h3><div class="ch-tasks">${g.items.map((t) =>
        `<button type="button" data-act="task" data-v="${t.i}" class="${t.done ? 'done' : ''} ${t.i === m.nextTask ? 'on' : ''}" aria-label="Aufgabe ${t.i + 1}${t.done ? ', gelöst' : ''}">${t.i + 1}</button>`).join('')}</div>`).join('');
      foot = `<button type="button" class="ch-main" data-act="task" data-v="${m.nextTask}">Aufgabe ${m.nextTask + 1} lösen</button>`;
    }
    return `<div class="ch-head"><h2>Schach</h2>${m.canClose ? '<button type="button" class="ch-plain" data-act="close">Zurück</button>' : ''}</div>
      <div class="ch-tabs" role="tablist">${[['bot', 'Computer'], ['duo', 'Zu zweit'], ['task', 'Aufgaben']].map(([v, t]) => `<button type="button" role="tab" aria-selected="${o.tab === v}" data-act="set" data-k="tab" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="ch-body">${body}</div><div class="ch-foot">${foot}</div>`;
  }

  return {
    root, el, toast,
    layout() {
      const w = container.clientWidth, h = container.clientHeight;
      root.classList.toggle('is-tall', w < h * 0.92);
      root.classList.toggle('is-short', w >= h * 0.92 && h < 520);
      return { w, h, tall: w < h * 0.92, short: h < 520 };
    },
    /** Free part of the screen for the board. */
    free(m) {
      const w = container.clientWidth, h = container.clientHeight;
      const tall = root.classList.contains('is-tall');
      const p = el.panel;
      if (m === 'start') return tall ? { x: 0, y: 0, w, h: Math.max(80, h * 0.28 - 8) } : { x: p.offsetLeft + p.offsetWidth, y: 0, w: w - p.offsetLeft - p.offsetWidth, h };
      if (tall) {
        const top = el.top.offsetTop + el.top.offsetHeight + 4;
        return { x: 4, y: top, w: w - 8, h: el.bottom.offsetTop - top - 4 };
      }
      return { x: 10, y: 8, w: w - el.side.offsetWidth - 34, h: h - 16 };
    },
    game(m) {
      el.side.hidden = !m;
      if (!m) return;
      player(el.top, m.top);
      player(el.bottom, m.bottom);
      put(el.status, `<b>${esc(m.status[0])}</b> <span>${esc(m.status[1])}</span>`);
      el.status.classList.toggle('is-check', m.check);
      el.status.classList.toggle('is-long', Boolean(m.long));
      const rows = [];
      const off = m.offset;
      for (let i = -off; i < m.sans.length; i += 2) {
        const cell = (j) => (j < 0 ? '<span style="padding-left:8px">…</span>' : j < m.sans.length ? `<button type="button" data-act="ply" data-v="${j + 1}" class="${m.shown === j + 1 ? 'is-now' : ''}">${m.sans[j]}</button>` : '<span></span>');
        rows.push(`<div class="ch-row"><u>${m.firstNo + (i + off) / 2}.</u>${cell(i)}${cell(i + 1)}</div>`);
      }
      if (put(el.moves, rows.join(''))) {
        const now = el.moves.querySelector('.is-now');
        if (now) {
          const a = now.getBoundingClientRect(), b = el.moves.getBoundingClientRect();
          el.moves.scrollTop += a.top - b.top - b.height / 2;
          el.moves.scrollLeft += a.left - b.left - b.width / 2;
        }
      }
      put(el.tools, m.tools.map((t) => `<button type="button" data-act="${t.act}" ${t.off ? 'disabled' : ''} aria-label="${t.label}">${icon(t.icon)}<span>${t.text}</span></button>`).join(''));
      el.tools.style.gridTemplateColumns = `repeat(${m.tools.length},1fr)`;
      el.ask.hidden = !m.ask;
      if (m.ask) put(el.ask, `${esc(m.ask)}<div><button type="button" class="ch-plain" data-act="yes">Ja</button><button type="button" class="ch-plain" data-act="no">Nein</button></div>`);
    },
    clock(which, ms) {
      const node = el[which].querySelector('.ch-clock');
      if (!node) return;
      const t = fmtTime(ms);
      if (node.textContent !== t) node.textContent = t;
      node.classList.toggle('is-low', ms < 20000);
      memo.delete(el[which]);
    },
    panel(kind, m) {
      el.panel.hidden = !kind;
      el.panel.className = `ch-panel is-${kind}${kind === 'end' ? ' ch-end' : ''}`;
      if (kind === 'start') put(el.panel, startHtml(m));
      if (kind === 'end') put(el.panel, `<div class="ch-body"><h2>${esc(m.title)}</h2><p>${esc(m.text)}</p></div><div class="ch-foot">${m.buttons.map(([a, t], i) => `<button type="button" class="${i ? 'ch-plain' : 'ch-main'}" data-act="${a}">${t}</button>`).join('')}</div>`);
      if (kind === 'menu') put(el.panel, `<div class="ch-head"><h2>${esc(m.title)}</h2><button type="button" class="ch-plain" data-act="close">Schließen</button></div><div class="ch-body">${m.time !== undefined ? `<h3>Bedenkzeit je Seite${m.timeLocked ? ', gilt ab der nächsten Partie' : ''}</h3>${seg('time', m.time, TIMES)}` : ''}${m.note ? `<p class="ch-note">${esc(m.note)}</p>` : ''}</div><div class="ch-foot">${m.buttons.map(([a, t, off]) => `<button type="button" class="ch-plain" data-act="${a}" ${off ? 'disabled' : ''}>${t}</button>`).join('')}</div>`);
    },
    promo(spot, side, options) {
      el.promo.hidden = !spot;
      if (!spot) return;
      el.promo.innerHTML = options.map((t) => `<button type="button" data-act="promo" data-v="${t}" aria-label="${['', '', 'Springer', 'Läufer', 'Turm', 'Dame'][t]}"><img src="${symbolUrl(side * t)}" alt=""></button>`).join('');
      const w = 290;
      el.promo.style.left = `${Math.max(w / 2 + 8, Math.min(container.clientWidth - w / 2 - 8, spot.x))}px`;
      el.promo.style.top = `${Math.max(50, Math.min(container.clientHeight - 50, spot.y))}px`;
    },
    destroy() {
      clearTimeout(toastTimer);
      root.removeEventListener('click', click);
      root.remove();
    },
  };
}
