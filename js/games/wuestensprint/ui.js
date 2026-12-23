// Wüstensprint: start screen, in-game display and results. Plain DOM above the canvas.
import { STAGES, LEVELS, REGIONS } from './levels.js';

const STAR = 'M12 1.6 15 8.4 22.5 9.1 16.9 14.1 18.5 21.4 12 17.6 5.5 21.4 7.1 14.1 1.5 9.1 9 8.4Z';
const icon = (d, cls = '', box = 24) => `<svg class="${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true"><path d="${d}"/></svg>`;
const star = (on) => icon(STAR, on ? 'wsp-star on' : 'wsp-star');
const ROSE = 'M12 2c2 0 3.4 1.5 3.6 3.2 1.7-.5 3.7.2 4.5 2 .8 1.7.1 3.500-1.300 4.500 1.500 1 2.200 2.900 1.400 4.600-.8 1.700-2.700 2.400-4.400 2C15.500 20.400 14 22 12 22s-3.500-1.600-3.800-3.700c-1.700.4-3.600-.3-4.400-2-.8-1.700-.1-3.600 1.400-4.600-1.400-1-2.100-2.800-1.300-4.500.8-1.800 2.800-2.500 4.500-2C8.600 3.500 10 2 12 2Zm0 6.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400Z';
const SCARF = 'M2.500 7.500C7 4 10 10.500 14.500 7c2.500-1.900 5-2 7-1l-1 9.500c-2.300-1.200-4.300-.8-6.500.9-4.300 3.300-7.500-2.900-12 .4Z';
const BACK = 'M14.700 4.300 7 12l7.700 7.700 2-2L11 12l5.700-5.700Z';
const LOCK = 'M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10Zm2.400 0h5.200V7.500a2.600 2.600 0 0 0-5.200 0Z';

export const CSS = `
.wsp{container-type:size;position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:#4a1b2e;text-align:left;user-select:none;-webkit-user-select:none;background:#f3a07a;touch-action:none;
--cream:#fff3dc;--paper:#fffaf0;--ink:#4a1b2e;--soft:#7c4350;--line:#e3bf95;--red:#cf242c;--red-deep:#8a1220;--teal:#0d7a71;--teal-deep:#07504c;--ochre:#f4ac36}
.wsp *{box-sizing:border-box}
.wsp-stage{position:absolute;inset:0}
.wsp button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;letter-spacing:normal;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.wsp button:focus-visible{outline:3px solid #0d7a71;outline-offset:2px}
.wsp h2,.wsp h3{font-family:"Bricolage Grotesque",system-ui,sans-serif;margin:0;letter-spacing:-.02em;color:inherit;text-transform:none}
.wsp p{margin:0}
.wsp svg{display:block;fill:currentColor}
.wsp [hidden]{display:none!important}
.wsp-go{position:relative;width:100%;min-height:60px;padding:0 20px 5px;border-radius:18px;background:var(--red);color:#fff!important;font-family:"Bricolage Grotesque",system-ui,sans-serif!important;font-weight:750!important;font-size:21px!important;box-shadow:inset 0 -6px 0 var(--red-deep),inset 0 2px 0 rgba(255,255,255,.28),0 7px 0 -1px rgba(74,27,46,.22)}
.wsp-go:hover{filter:brightness(1.08)}
.wsp-go:active{transform:translateY(3px);box-shadow:inset 0 -3px 0 var(--red-deep),0 3px 0 -1px rgba(74,27,46,.22)}
.wsp-quiet{min-height:48px;padding:0 16px 3px;border-radius:14px;background:#f8e0bb;font-weight:650!important;box-shadow:inset 0 -4px 0 var(--line),0 4px 0 -1px rgba(74,27,46,.18)}
.wsp-quiet:hover{background:#fff}
.wsp-quiet:active{transform:translateY(2px)}

.wsp-menu{position:absolute;inset:0;pointer-events:none;display:grid;grid-template-columns:minmax(0,420px) 1fr;align-items:center;padding:26px 30px}
.wsp-menu>div{pointer-events:auto;min-width:0}
.wsp-title{font-size:clamp(40px,6.2cqw,72px);font-weight:800;line-height:.92;color:#fff6e2!important;margin:0 0 20px -2px!important;letter-spacing:-.045em!important;text-shadow:0 2px 0 #cf242c,0 4px 0 #cf242c,0 6px 0 #8a1220,0 8px 0 #4a1b2e,2px 0 0 #4a1b2e,-2px 0 0 #4a1b2e,0 -2px 0 #4a1b2e}
.wsp-panel{background:var(--cream);border-radius:26px;padding:16px;box-shadow:inset 0 -7px 0 var(--line),inset 0 2px 0 #fff,0 12px 0 -4px rgba(74,27,46,.22)}
.wsp-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
.wsp-tabs button{min-height:52px;border-radius:16px;background:#f6dcb6;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:700;font-size:19px;color:var(--soft)}
.wsp-tabs button[aria-pressed=true]{background:var(--teal);color:#fff;box-shadow:inset 0 -5px 0 var(--teal-deep)}
.wsp-levels{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}
.wsp-levels button{min-height:52px;border-radius:14px;background:#f6dcb6;font-weight:650;padding:4px 4px 5px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.wsp-levels button[aria-pressed=true]{background:#fff;box-shadow:inset 0 0 0 3px var(--ink)}
.wsp-levels span{display:flex;gap:2px;color:var(--red)}
.wsp-levels svg{width:15px;height:15px}
.wsp-path{display:flex;gap:7px;overflow-x:auto;padding:5px 4px 9px;margin:0 -4px;scrollbar-width:none;touch-action:pan-x;overscroll-behavior:contain}
.wsp-path::-webkit-scrollbar{display:none}
.wsp-path button{flex:0 0 58px;height:66px;border-radius:17px;position:relative;background:var(--c);color:#fff;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:23px;padding:0 0 15px;box-shadow:inset 0 -5px 0 rgba(60,15,35,.3)}
.wsp-path button[disabled]{background:#e9cfa9;color:var(--soft);cursor:default}
.wsp-path button[aria-pressed=true]{box-shadow:inset 0 -5px 0 rgba(60,15,35,.3),0 0 0 3px var(--cream),0 0 0 6px var(--ink)}
.wsp-path button svg.lock{width:20px;height:20px;margin:0 auto}
.wsp-path button span{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:center;gap:1px}
.wsp-star{width:13px;height:13px;color:rgba(60,15,35,.36)}
.wsp-star.on{color:#ffe27a}
.wsp-name{display:flex;justify-content:space-between;align-items:baseline;gap:10px;min-height:27px}
.wsp-name h3{font-size:20px;font-weight:750}
.wsp-name p{color:var(--soft);white-space:nowrap}
.wsp-note{min-height:76px;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:0 4px}
.wsp-note b{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-size:28px;font-weight:800;letter-spacing:-.02em}

.wsp-hud{position:absolute;inset:0;pointer-events:none}
.wsp-hud button{pointer-events:auto}
.wsp-tl{position:absolute;left:14px;top:12px;display:flex;gap:8px;align-items:center}
.wsp-chip{height:44px;padding:0 12px 3px;border-radius:14px;background:var(--cream);box-shadow:inset 0 -4px 0 var(--line);display:flex;align-items:center;gap:4px;font-weight:700;font-variant-numeric:tabular-nums}
.wsp-chip svg{width:21px;height:21px;color:#e2c39b}
.wsp-chip svg.on{color:var(--red)}
.wsp-chip.roses svg.on{color:#d4376a}
.wsp-chip svg.pop{animation:wsp-pop .45s}
@keyframes wsp-pop{40%{transform:scale(1.7) rotate(18deg)}}
.wsp-back{position:absolute;right:14px;top:12px;width:48px;height:48px;border-radius:14px;background:var(--cream);box-shadow:inset 0 -4px 0 var(--line);display:grid;place-items:center;padding:0 0 3px}
.wsp-back svg{width:22px;height:22px}
.wsp-bar{position:absolute;left:50%;top:22px;width:min(34%,340px);height:14px;transform:translateX(-50%);border-radius:9px;background:var(--cream);box-shadow:inset 0 -3px 0 var(--line)}
.wsp-bar i{position:absolute;left:3px;top:3px;bottom:3px;width:calc(100% - 6px);border-radius:6px;background:var(--red);transform-origin:left;transform:scaleX(0)}
.wsp-bar u{position:absolute;top:-4px;width:6px;height:22px;border-radius:3px;background:var(--teal);margin-left:-3px}
.wsp-toast{position:absolute;left:50%;top:21%;transform:translateX(-50%);font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:clamp(28px,5cqw,46px);letter-spacing:-.03em;color:#fff6e2;text-shadow:0 3px 0 #8a1220,0 5px 0 #4a1b2e,2px 0 0 #4a1b2e,-2px 0 0 #4a1b2e,0 -2px 0 #4a1b2e;white-space:nowrap;opacity:0}
.wsp-toast.show{animation:wsp-toast 1.9s both}
@keyframes wsp-toast{0%{opacity:0;transform:translate(-50%,14px) scale(.9)}14%,75%{opacity:1;transform:translate(-50%,0)}100%{opacity:0;transform:translate(-50%,-10px)}}
.wsp-tip{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);max-width:calc(100% - 28px);width:max-content;background:var(--ink);color:#fff3dc;border-radius:16px;padding:12px 18px;font-weight:650;font-size:17px;text-align:center;opacity:0;transition:opacity .25s}
.wsp-tip.show{opacity:1}
.wsp-float{position:absolute;left:0;top:0;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:22px;color:#fff6e2;text-shadow:0 2px 0 #4a1b2e,2px 0 0 #4a1b2e,-2px 0 0 #4a1b2e,0 -2px 0 #4a1b2e;opacity:0;white-space:nowrap}

.wsp-end{position:absolute;right:30px;top:50%;transform:translateY(-50%);width:min(360px,calc(100% - 32px));animation:wsp-in .4s cubic-bezier(.2,1.3,.5,1)}
@keyframes wsp-in{from{opacity:0;transform:translateY(calc(-50% + 40px)) scale(.94)}}
.wsp-end h3{font-size:29px;font-weight:800;line-height:1.05}
.wsp-end .big{display:flex;justify-content:center;gap:8px;margin:12px 0 8px}
.wsp-end .big svg{width:64px;height:64px;color:#e9cfa9}
.wsp-end .big svg.on{color:var(--ochre);filter:drop-shadow(0 4px 0 #b8691a);animation:wsp-star .5s both cubic-bezier(.2,1.6,.4,1)}
@keyframes wsp-star{from{transform:scale(0) rotate(-80deg)}}
.wsp-list{list-style:none;margin:10px 0 14px;padding:0;display:grid;gap:5px}
.wsp-list li{display:flex;justify-content:space-between;gap:12px;color:var(--soft)}
.wsp-list b{color:var(--ink);font-variant-numeric:tabular-nums}
.wsp-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.wsp-row.one{grid-template-columns:1fr}

@container (max-aspect-ratio:1/1){
.wsp-menu{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr;padding:18px 14px 14px;align-items:start}
.wsp-title{font-size:min(14.2cqw,86px);text-align:center;margin:0!important}
.wsp-menu .wsp-panel{align-self:end}
.wsp-end{right:16px;left:16px;width:auto;top:auto;bottom:16px;transform:none}
@keyframes wsp-in{from{opacity:0;transform:translateY(60px)}}
.wsp-bar{top:68px;width:calc(100% - 28px)}
.wsp-tip{bottom:15%}
.wsp-toast{top:17%}
}
@container (max-height:460px) and (min-aspect-ratio:1/1){
.wsp-menu{padding:10px 16px;grid-template-columns:minmax(0,400px) 1fr}
.wsp-title{font-size:34px;margin:0 0 8px!important;text-shadow:0 2px 0 #cf242c,0 4px 0 #8a1220,0 5px 0 #4a1b2e,2px 0 0 #4a1b2e,-2px 0 0 #4a1b2e,0 -2px 0 #4a1b2e}
.wsp-panel{padding:10px 12px 13px;border-radius:20px}
.wsp-tabs{margin-bottom:6px}.wsp-tabs button{min-height:44px}
.wsp-levels{margin:6px 0}.wsp-levels button{min-height:44px;flex-direction:row;gap:5px;font-size:14px}
.wsp-path{padding:4px 4px 6px}.wsp-path button{flex-basis:50px;height:52px;font-size:19px;padding-bottom:13px}.wsp-path button span{bottom:6px}
.wsp-note{min-height:62px}.wsp-note b{font-size:22px}
.wsp-go{min-height:48px;font-size:18px!important}
.wsp-end{right:16px;max-height:calc(100% - 16px);width:320px}
.wsp-end .big{margin:4px 0}.wsp-end .big svg{width:42px;height:42px}
.wsp-end h3{font-size:22px}
.wsp-list{margin:6px 0 8px;gap:2px;font-size:14px}
.wsp-tip{bottom:12px;padding:8px 14px;font-size:15px}
}
@media (prefers-reduced-motion:reduce){.wsp-toast.show,.wsp-end,.wsp-end .big svg.on,.wsp-chip svg.pop{animation-duration:.01s}.wsp-toast.show{animation:none;opacity:1}}
`;

const TINT = { duenen: '#c4681c', schlucht: '#b8432f', oase: '#23794e', ruinen: '#96603a', sturm: '#8d5522', markt: '#8a2f5c' };
const el = (tag, cls, html = '') => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.innerHTML = html;
  if (tag === 'button') node.type = 'button';
  return node;
};

export class Ui {
  constructor(root, act) {
    this.root = root;
    this.act = act;
    this.menu = el('div', 'wsp-menu');
    this.hud = el('div', 'wsp-hud');
    this.end = null;
    root.append(this.hud, this.menu);
    this.buildMenu();
    this.buildHud();
  }

  buildMenu() {
    const title = el('div', '', '<h2 class="wsp-title">Wüsten&shy;sprint</h2>');
    title.firstChild.textContent = 'Wüstensprint';
    const panel = el('div', 'wsp-panel');
    this.tabs = el('div', 'wsp-tabs');
    for (const [id, name] of [['reise', 'Reise'], ['endlos', 'Endlos']]) {
      const b = el('button', '', name);
      b.onclick = () => this.act.mode(id);
      b.dataset.id = id;
      this.tabs.append(b);
    }
    this.trip = el('div');
    this.name = el('div', 'wsp-name');
    this.path = el('div', 'wsp-path');
    this.path.setAttribute('aria-label', 'Etappen');
    STAGES.forEach((s, i) => {
      const b = el('button');
      b.style.setProperty('--c', TINT[s.region]);
      b.onclick = () => this.act.stage(i);
      this.path.append(b);
    });
    this.trip.append(this.name, this.path);
    this.note = el('div', 'wsp-note');
    this.levels = el('div', 'wsp-levels');
    for (const [id, l] of Object.entries(LEVELS)) {
      const b = el('button', '', `${l.name}<span>${icon(SCARF).repeat(l.hp)}</span>`);
      b.setAttribute('aria-label', `${l.name}, ${l.hp === 1 ? 'kein Fehler erlaubt' : `${l.hp} Schalstücke`}`);
      b.onclick = () => this.act.level(id);
      b.dataset.id = id;
      this.levels.append(b);
    }
    this.go = el('button', 'wsp-go');
    this.go.onclick = () => this.act.start();
    panel.append(this.tabs, this.trip, this.note, this.levels, this.go);
    // After a click with the mouse the space bar should start the run, not press the same choice again
    panel.addEventListener('click', (e) => {
      if (e.detail > 0 && !this.menu.hidden) this.go.focus({ preventScroll: true });
    });
    const side = el('div');
    side.append(title.firstChild, panel);
    this.side = side;
    this.menu.append(side);
    this.panel = panel;
    this.layout = null;
  }

  /** Upright screens: title above, panel below the fox. */
  arrange(portrait) {
    if (this.layout === portrait) return;
    this.layout = portrait;
    const title = this.root.querySelector('.wsp-title');
    if (portrait) this.menu.replaceChildren(title, this.panel);
    else {
      this.side.replaceChildren(title, this.panel);
      this.menu.replaceChildren(this.side);
    }
    this.panel.style.pointerEvents = 'auto';
  }

  refresh({ mode, level, stage, open, stars, best }) {
    for (const b of this.tabs.children) b.setAttribute('aria-pressed', b.dataset.id === mode);
    for (const b of this.levels.children) b.setAttribute('aria-pressed', b.dataset.id === level);
    this.trip.hidden = mode !== 'reise';
    this.note.hidden = mode === 'reise';
    const s = STAGES[stage];
    [...this.path.children].forEach((b, i) => {
      const locked = i > open;
      b.disabled = locked;
      b.setAttribute('aria-pressed', i === stage);
      const n = stars[i] || 0;
      b.setAttribute('aria-label', `Etappe ${i + 1}, ${STAGES[i].name}, ${locked ? 'noch gesperrt' : `${n} von 3 Sternen`}`);
      b.innerHTML = locked ? icon(LOCK, 'lock') : `${i + 1}<span>${[0, 1, 2].map((k) => star(k < n)).join('')}</span>`;
    });
    const chosen = this.path.children[stage];
    if (mode === 'reise' && chosen) this.path.scrollTo({ left: chosen.offsetLeft - this.path.offsetLeft - this.path.clientWidth / 2 + 30, behavior: 'auto' });
    this.name.innerHTML = `<h3>${s.name}</h3><p>${REGIONS[s.region]}</p>`;
    this.note.innerHTML = best > 0 ? `<b>${best.toLocaleString('de-DE')} m</b><span>Dein weitester Lauf auf ${LEVELS[level].name}</span>` : '<b>Wie weit kommst du?</b><span>Alle Gebiete, und es wird immer schneller.</span>';
    this.go.textContent = mode === 'reise' ? `Etappe ${stage + 1} laufen` : 'Loslaufen';
  }

  buildHud() {
    const tl = el('div', 'wsp-tl');
    this.scarf = el('div', 'wsp-chip');
    this.roses = el('div', 'wsp-chip roses');
    this.meters = el('div', 'wsp-chip');
    tl.append(this.scarf, this.roses, this.meters);
    this.bar = el('div', 'wsp-bar', '<i></i><u></u>');
    this.fill = this.bar.firstChild;
    this.mark = this.bar.lastChild;
    this.back = el('button', 'wsp-back', icon(BACK));
    this.back.setAttribute('aria-label', 'Zur Auswahl');
    this.back.onclick = () => this.act.menu();
    this.toastEl = el('div', 'wsp-toast');
    this.toastEl.setAttribute('role', 'status');
    this.tip = el('div', 'wsp-tip');
    this.floats = Array.from({ length: 5 }, () => el('div', 'wsp-float'));
    this.nextFloat = 0;
    this.hud.append(tl, this.bar, this.back, this.toastEl, this.tip, ...this.floats);
  }

  startRun({ hp, max, stage, check, online }) {
    this.menu.hidden = true;
    this.hud.hidden = false;
    this.back.hidden = online;
    this.closeEnd();
    this.roses.hidden = this.bar.hidden = stage === null;
    this.meters.hidden = stage !== null;
    this.mark.hidden = !check;
    if (check) this.mark.style.left = `${check * 100}%`;
    this.hearts(hp, max);
    this.rose([]);
    this.tip.classList.remove('show');
    this.last = -1;
  }

  hearts(n, max) {
    this.scarf.innerHTML = Array.from({ length: max }, (_, i) => icon(SCARF, i < n ? 'on' : '')).join('');
    this.scarf.setAttribute('aria-label', `${n} von ${max} Schalstücken`);
  }

  rose(got, fresh = -1) {
    this.roses.innerHTML = [0, 1, 2].map((i) => icon(ROSE, `${got.includes(i) ? 'on' : ''}${i === fresh ? ' pop' : ''}`)).join('');
    this.roses.setAttribute('aria-label', `${got.length} von 3 Wüstenrosen`);
  }

  progress(k) { this.fill.style.transform = `scaleX(${k.toFixed(3)})`; }
  distance(m) {
    if (m === this.last) return;
    this.last = m;
    this.meters.textContent = `${m.toLocaleString('de-DE')} m`;
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
  }

  hint(text) {
    if (text) this.tip.textContent = text;
    this.tip.classList.toggle('show', Boolean(text));
  }

  float(text, x, y) {
    const f = this.floats[(this.nextFloat = (this.nextFloat + 1) % this.floats.length)];
    f.textContent = text;
    f.getAnimations?.().forEach((a) => a.cancel());
    f.animate?.([
      { transform: `translate(${x}px,${y}px) translate(-50%,0) scale(.6)`, opacity: 0 },
      { transform: `translate(${x}px,${y - 16}px) translate(-50%,0) scale(1.1)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${x - 20}px,${y - 60}px) translate(-50%,0)`, opacity: 0 },
    ], { duration: 850, easing: 'ease-out' });
  }

  closeEnd() {
    this.end?.remove();
    this.end = null;
  }

  /** Results. rows: [[label, value]], buttons: [[label, fn, main?]], stars: number | null */
  showEnd({ title, text, stars = null, rows = [], buttons, onStar }) {
    this.closeEnd();
    const box = (this.end = el('div', 'wsp-panel wsp-end'));
    box.innerHTML = `<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${stars === null ? '' : `<div class="big" role="img" aria-label="${stars} von 3 Sternen">${[0, 1, 2].map((i) => icon(STAR, i < stars ? 'on' : '')).join('')}</div>`}<ul class="wsp-list">${rows.map(([a, b]) => `<li>${a}<b>${b}</b></li>`).join('')}</ul>`;
    box.querySelectorAll('.big .on').forEach((s, i) => {
      s.style.animationDelay = `${0.35 + i * 0.28}s`;
      s.addEventListener('animationstart', () => onStar?.(i), { once: true });
    });
    const main = el('button', 'wsp-go', buttons[0][0]);
    main.onclick = buttons[0][1];
    box.append(main);
    if (buttons.length > 1) {
      const row = el('div', `wsp-row${buttons.length === 2 ? ' one' : ''}`);
      for (const [label, fn] of buttons.slice(1)) {
        const b = el('button', 'wsp-quiet', label);
        b.onclick = fn;
        row.append(b);
      }
      box.append(row);
    }
    this.root.append(box);
  }

  showMenu() {
    this.closeEnd();
    this.menu.hidden = false;
    this.hud.hidden = true;
  }
}
