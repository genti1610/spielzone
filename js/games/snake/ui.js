// Snake: markup of the screens and the stylesheet. Plain data in, markup out; snake.js handles the clicks.
import { SPEEDS } from './sim.js';
import { LEVELS, WORLDS } from './levels.js';
import { PAINTS } from './view.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PATHS = {
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  up: '<path d="M5.5 15 12 8.5l6.5 6.5"/>',
  tune: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.3"/><circle cx="8.5" cy="17" r="2.3"/>',
};
export const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;

/** Long and short side; phones held upright get the board turned. */
export const SIZES = { s: ['Klein', 15, 11], m: ['Mittel', 21, 14], l: ['Groß', 27, 18] };
export const RATES = { slow: 5.5, normal: 7.5, fast: 10 }; // rounds with several snakes keep one speed
export const ARENAS = { empty: 'Leer', blocks: 'Blöcke', portals: 'Portale' };

const REASONS = {
  border: 'Gegen den Rand gefahren', wall: 'Gegen eine Wand gefahren', self: 'In dich selbst gefahren', other: 'In die andere Schlange gefahren', head: 'Kopf an Kopf',
  door: 'Die Tür war noch zu', gate: 'Das Tor war noch zu', belt: 'Gegen die Laufrichtung', mover: 'In einen Wächter gefahren', piston: 'Vom Kolben erwischt', caught: 'Vom Jäger erwischt',
  mine: 'Auf eine Mine gefahren', box: 'Der Block war verkeilt', rival: 'Die andere Schlange war schneller',
};
export const reasonText = (r) => REASONS[r] || '';

const num = (n) => Math.round(n).toLocaleString('de-DE');
const seg = (label, key, options, current) => `<div class="snk-seg" role="group" aria-label="${label}"><span>${label}</span><div>${options.map(([v, name]) => `<button type="button" data-act="set" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(current)}">${name}</button>`).join('')}</div></div>`;
const names = (o) => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v.name || v]);
const head = (title, extra = '') => `<header><button type="button" class="snk-quiet sq" data-act="home" aria-label="Zurück">${svg('back')}</button><h2>${title}</h2>${extra}</header>`;
const main = (act, label, v = '') => `<button type="button" class="snk-main" data-main data-act="${act}" ${v !== '' ? `data-v="${v}"` : ''}>${label}</button>`;
const quiet = (act, label) => `<button type="button" class="snk-quiet" data-act="${act}">${label}</button>`;
const facts = (list) => `<div class="snk-facts">${list.map(([n, v]) => `<span>${n}</span><b>${v}</b>`).join('')}</div>`;
export const marks = (bits, size = 9) => `<span class="snk-marks" style="--m:${size}px" aria-hidden="true">${[1, 2, 4].map((b) => `<i class="${bits & b ? 'on' : ''}"></i>`).join('')}</span>`;

export const homeHtml = ({ s, best, done }) => `<h1>Snake</h1>${main('classic', 'Spielen')}
  <button type="button" class="snk-line" data-act="options"><b>${SIZES[s.size][0]}, ${SPEEDS[s.speed].name}, ${s.wrap ? 'offener Rand' : 'fester Rand'}</b><small>${best ? `Highscore ${num(best)}` : 'Ändern'}</small></button>
  <button type="button" class="snk-line" data-act="levels"><b>Levels</b><small>${done} von ${LEVELS.length}</small></button>
  <button type="button" class="snk-line" data-act="together"><b>Mehrspieler</b><small>Bots, zu zweit, online</small></button>`;

export const optionsHtml = ({ s, touch, best }) => `${head('Klassisch')}<div class="snk-scroll">
  ${seg('Feld', 'size', names(SIZES), s.size)}${seg('Tempo', 'speed', names(SPEEDS), s.speed)}${seg('Rand', 'wrap', [[false, 'Fest'], [true, 'Offen']], s.wrap)}
  <div class="snk-seg" role="group" aria-label="Farbe"><span>Farbe</span><div>${PAINTS.slice(0, 6).map((p) => `<button type="button" class="snk-paint" data-act="set" data-k="paint" data-v="${p.id}" aria-pressed="${s.paint === p.id}" aria-label="${p.name}"><i style="background:${p.c}"></i></button>`).join('')}</div></div>
  ${touch ? seg('Lenken', 'dpad', [[false, 'Wischen'], [true, 'Tasten']], s.dpad) : ''}</div>
  <p class="snk-note">${best ? `Highscore mit diesen Einstellungen: ${num(best)}` : 'Jede Kombination hat ihren eigenen Highscore.'}</p>${main('classic', 'Spielen')}`;

export const levelsHtml = ({ journey, next, open }) => `${head('Levels', `<b class="num">${LEVELS.filter((_, i) => (journey[i + 1]?.s || 0) & 1).length}/${LEVELS.length}</b>`)}<div class="snk-scroll">
  ${WORLDS.map((w, k) => `<section><h3>${w}</h3><div class="snk-levels">${LEVELS.slice(k * 5, k * 5 + 5).map((l) => { const i = l.index; const bits = journey[i + 1]?.s || 0; const on = i <= open; return `<button type="button" data-act="level" data-v="${i}" ${on ? '' : 'disabled'} ${i === next ? 'data-main' : ''} aria-label="Level ${i + 1}, ${l.name}${on ? '' : ', gesperrt'}">${on ? i + 1 : svg('lock', 18)}${on ? marks(bits) : ''}</button>`; }).join('')}</div></section>`).join('')}</div>`;

export function togetherHtml({ s, online, isHost, people, touch, canOnline }) {
  const locked = online && !isHost;
  const list = online ? `<div class="snk-people">${people.map((p) => `<span><i style="background:${p.paint.c}"></i>${esc(p.name)}${p.me ? ' (du)' : ''}</span>`).join('')}</div>` : '';
  const body = locked
    ? facts([['Modus', s.kind === 'last' ? 'Letzte gewinnt' : 'Meistes Futter'], ['Runden', s.rounds], ['Arena', `${ARENAS[s.arena]}, ${s.open ? 'offener Rand' : 'fester Rand'}`], ['Feld', SIZES[s.vsize][0]], ['Tempo', SPEEDS[s.vspeed].name]])
    : `${online ? seg('Auffüllen mit Bots', 'fill', [[0, 'Aus'], [4, 'Bis 4'], [6, 'Bis 6'], [8, 'Bis 8']], s.fill) : seg('Gegner', 'who', [['1', '1 Bot'], ['3', '3 Bots'], ['5', '5 Bots'], ['duo', 'Zu zweit']], s.who)}
      ${s.who !== 'duo' || online ? seg('Bots', 'skill', [['easy', 'Leicht'], ['normal', 'Mittel'], ['hard', 'Stark']], s.skill) : ''}
      ${seg('Modus', 'kind', [['last', 'Letzte gewinnt'], ['harvest', 'Meistes Futter']], s.kind)}${seg('Runden', 'rounds', [[1, '1'], [3, '3'], [5, '5']], s.rounds)}
      ${seg('Arena', 'arena', names(ARENAS), s.arena)}${seg('Rand', 'open', [[false, 'Fest'], [true, 'Offen']], s.open)}
      ${seg('Feld', 'vsize', names(SIZES), s.vsize)}${seg('Tempo', 'vspeed', names(SPEEDS), s.vspeed)}${online && touch ? seg('Lenken', 'dpad', [[false, 'Wischen'], [true, 'Tasten']], s.dpad) : ''}`;
  const title = online ? `<header><h2>${isHost ? 'Runde einstellen' : 'Gleich geht es los'}</h2></header>` : head('Mehrspieler');
  const foot = locked ? '<p class="snk-note">Der Host startet das Spiel.</p>' : `${main('match', 'Starten')}${canOnline ? quiet('online', 'Online spielen') : ''}`;
  return `${title}${list}<div class="snk-scroll">${body}${locked && touch ? seg('Lenken', 'dpad', [[false, 'Wischen'], [true, 'Tasten']], s.dpad) : ''}</div>
    ${!online && s.who === 'duo' ? `<p class="snk-note">${touch ? 'Jede Person wischt auf ihrer Hälfte.' : 'WASD gegen Pfeiltasten.'}</p>` : ''}${foot}`;
}

export const classicEndHtml = ({ won, reason, score, level, length, best, isNew }) => `<h2>${isNew ? 'Neuer Highscore' : won ? 'Feld voll' : 'Game over'}</h2><div class="num snk-total">${num(score)}</div>
  <p>${won ? 'Mehr Schlange passt nicht aufs Feld.' : reasonText(reason)}</p>${facts([['Länge', length], ['Level', level], ['Highscore', num(best)]])}${main('again', 'Nochmal')}<div class="snk-row">${quiet('options', 'Einstellungen')}${quiet('home', 'Menü')}</div>`;

export function levelEndHtml({ level, won, bits, time, reason, last, tries }) {
  const goal = (b, text, value) => `<li class="${bits & b ? 'on' : ''}"><i></i><span>${text}</span><b>${value}</b></li>`;
  if (!won) return `<h2>Game over</h2><p>${reasonText(reason)}</p>${main('again', 'Nochmal')}<div class="snk-row">${tries >= 4 && !last ? quiet('skip', 'Überspringen') : ''}${quiet('levels', 'Levels')}</div>`;
  return `<h2>Level ${level.index + 1} geschafft</h2><ul class="snk-goals">${goal(1, 'Alles gefressen', '')}${goal(2, `Unter ${level.par} Sekunden`, `${time.toFixed(1).replace('.', ',')} s`)}${goal(4, 'Bonus geholt', '')}</ul>
    ${last ? main('levels', 'Alle Levels') : main('next', 'Nächstes Level')}<div class="snk-row">${quiet('again', 'Nochmal')}${last ? '' : quiet('levels', 'Levels')}</div>`;
}

export function rankingHtml({ title, text, rows, final, isHost, online }) {
  return `<h2>${title}</h2><p>${text}</p><ol class="snk-rank">${rows.map((r) => `<li class="${r.me ? 'me' : ''}"><em>${r.place}</em><i style="background:${r.paint.c}"></i><span>${esc(r.name)}</span><small>${r.gain ? `+${r.gain}` : ''}</small><b class="num">${r.points}</b></li>`).join('')}</ol>
    ${final ? (isHost ? `${main('match', 'Nochmal')}<div class="snk-row">${quiet('setup', 'Einstellungen')}${online ? '' : quiet('home', 'Menü')}</div>` : '<p class="snk-note">Der Host startet die nächste Runde.</p>') : ''}`;
}

export const CSS = `
.snk{position:absolute;inset:0;overflow:hidden;color:#eef3ea;font:500 15px/1.4 Figtree,system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;outline:0;
  --ac:#c3e04e;--ink:#141b08;--mut:#a9baae;--line:rgba(222,240,222,.15);--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--st:env(safe-area-inset-top,0px);background:radial-gradient(130% 100% at 30% 0,#1a2b23 0,#101b16 48%,#0a120e 100%)}
.snk::after{content:"";position:absolute;inset:0;pointer-events:none;visibility:hidden;padding:var(--st) var(--sr) var(--sb) var(--sl)}
.snk *{box-sizing:border-box}.snk [hidden]{display:none!important}
.snk .snk-canvas{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none}
.snk button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.snk button:focus-visible{outline:2.5px solid #f3ffc4;outline-offset:3px}
.snk svg{display:block;flex:none}
.snk h1,.snk h2,.snk h3,.snk p,.snk ol,.snk ul{margin:0;padding:0}
.snk h1,.snk h2,.snk h3,.snk .num,.snk-main,.snk-hud b,.snk-count{font-family:"Bricolage Grotesque",Figtree,sans-serif}
.snk .num,.snk-hud b,.snk-facts b{font-variant-numeric:tabular-nums}
.snk-hud{position:absolute;display:flex;align-items:center;gap:6px 26px;pointer-events:none}
.snk-hud>*{pointer-events:auto}
.snk-hud .it{display:flex;align-items:baseline;gap:8px;color:var(--mut);font-weight:600;white-space:nowrap}
.snk-hud .it b{font-size:20px;font-weight:700;color:#eef3ea}.snk-hud .big b{font-size:32px;line-height:1}
.snk-hud .late b{color:#ff9d84}.snk-hud .end{margin-left:auto}
.snk-menu{width:44px;height:44px;margin-left:-10px;display:grid;place-items:center;border-radius:8px;color:#dfe9dd}
.snk-menu:hover{background:rgba(222,240,222,.1)}
.snk-names{display:flex;flex-wrap:wrap;gap:4px 14px}
.snk-names span{display:flex;align-items:center;gap:6px;font-weight:700;font-variant-numeric:tabular-nums}
.snk-names i{width:12px;height:12px;border-radius:50%}.snk-names .me{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:2px}
.snk-names .out{opacity:.45;text-decoration:line-through}
.snk.low .snk-hud{flex-direction:column;align-items:flex-start;gap:8px}.snk.low .snk-hud .end{margin-left:0}
.snk.low .snk-hud .it{flex-direction:column;gap:0;font-size:12.5px}.snk.low .snk-hud .big b{font-size:26px}.snk.low .snk-hud .it b{line-height:1.150}
.snk.up .snk-hud{gap:4px 16px}.snk.up .snk-hud .it{font-size:14px}.snk.up .snk-hud .it b{font-size:18px}.snk.up .snk-hud .big b{font-size:28px}
.snk-panel{position:absolute;display:flex;flex-direction:column;gap:12px;z-index:3}
.snk.wide .snk-panel{left:calc(clamp(16px,5vw,88px) + var(--sl));top:50%;transform:translateY(-50%);width:min(390px,calc(46vw - var(--sl)));max-height:calc(100% - 20px - var(--sb))}
.snk.up .snk-panel{left:0;right:0;bottom:0;max-height:100%;padding:90px calc(20px + var(--sr)) calc(20px + var(--sb)) calc(20px + var(--sl));background:linear-gradient(transparent,#101a15 80px)}
.snk.up .snk-panel.full{top:0;padding:16px calc(18px + var(--sr)) calc(18px + var(--sb)) calc(18px + var(--sl));background:#121d17}
.snk.wide .snk-panel.over{left:auto;right:calc(clamp(16px,5vw,88px) + var(--sr));padding:26px;border-radius:14px;background:#17251e;box-shadow:0 18px 60px rgba(0,0,0,.5)}
.snk h1{font-size:clamp(56px,8vw,100px);font-weight:800;line-height:.88;letter-spacing:-.045em;margin-bottom:12px}
.snk.up h1{font-size:68px}.snk.low h1{font-size:44px;margin:0 0 2px}
.snk h2{font-size:32px;line-height:1.080;font-weight:750;letter-spacing:-.02em}.snk.low h2{font-size:23px}
.snk h3{font-size:17px;margin-bottom:6px}
.snk-panel p{color:#cbd8cd}
.snk-main{min-height:64px;border-radius:10px!important;background:var(--ac)!important;color:var(--ink)!important;font-size:24px!important;font-weight:750!important;padding:0 22px}
.snk-main:hover{background:#d4ec70!important}.snk-main:active{translate:0 1px}
.snk.low .snk-main{min-height:48px;font-size:19px!important}
.snk-line{display:flex;align-items:center;gap:12px;min-height:52px;padding:0 4px;border-bottom:1px solid var(--line)!important;text-align:left}
.snk-line b{font-size:17px;font-weight:650}.snk-line small{margin-left:auto;font-size:14px;color:var(--mut);text-align:right}.snk-line:hover b{color:var(--ac)}
.snk.low .snk-line{min-height:44px}.snk.low .snk-panel{gap:6px}
.snk-panel header{display:flex;align-items:center;gap:12px}.snk-panel header b{margin-left:auto;font-size:17px;color:var(--mut)}
.snk-scroll{overflow:auto;touch-action:pan-y;display:grid;gap:14px;min-height:0;padding:2px;scrollbar-width:thin;scrollbar-color:#49604f transparent}
.snk-seg>span{display:block;font-size:14px;font-weight:600;color:var(--mut);margin-bottom:5px}
.snk-seg>div{display:flex;gap:6px;flex-wrap:wrap}
.snk-seg button,.snk-quiet{min-height:44px;min-width:46px;padding:0 13px;border-radius:8px;font-weight:600;background:rgba(222,240,222,.09)!important}
.snk-seg button:hover,.snk-quiet:hover{background:rgba(222,240,222,.16)!important}
.snk-seg button[aria-pressed=true]{background:#eef3ea!important;color:#13201a}
.snk-seg .snk-paint{padding:0;width:44px;min-width:0;display:grid;place-items:center}
.snk-paint i{width:22px;height:22px;border-radius:50%}
.snk-seg .snk-paint[aria-pressed=true]{background:rgba(222,240,222,.09)!important;box-shadow:inset 0 0 0 2.5px #eef3ea}
.snk-quiet{display:inline-flex;align-items:center;justify-content:center}.snk-quiet.sq{padding:0;width:44px}
.snk-row{display:flex;gap:8px;flex-wrap:wrap}
.snk-panel .snk-note{font-size:14px;color:var(--mut)}
.snk-levels{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.snk-levels button{min-height:54px;border-radius:8px;background:rgba(222,240,222,.09)!important;font:700 18px/1 "Bricolage Grotesque",Figtree,sans-serif;display:grid;place-content:center;justify-items:center;gap:6px}
.snk-levels button:hover:not(:disabled){background:rgba(222,240,222,.18)!important}.snk-levels button:disabled{color:#82958a;cursor:default}
.snk-levels button[data-main]{box-shadow:inset 0 0 0 2px var(--ac)}
.snk-marks{display:inline-flex;gap:calc(var(--m)*.4);align-items:center;height:var(--m)}
.snk-marks i{width:calc(var(--m)*.55);height:calc(var(--m)*.55);border-radius:50%;background:#66796d}.snk-marks i.on{width:calc(var(--m)*.95);height:calc(var(--m)*.95);background:var(--ac)}
.snk-total{font-size:72px;font-weight:750;line-height:1;letter-spacing:-.03em}.snk.low .snk-total{font-size:40px}
.snk-facts{display:grid;grid-template-columns:1fr auto;gap:7px 20px;font-size:16px;border-top:1px solid var(--line);padding-top:12px}
.snk-facts span{color:var(--mut)}.snk-facts b{text-align:right}.snk.low .snk-facts{gap:2px 16px;padding-top:6px;font-size:14px}
.snk-goals{list-style:none;display:grid;gap:8px;font-size:16px}
.snk-goals li{display:flex;align-items:center;gap:10px;color:var(--mut)}.snk-goals li.on{color:#eef3ea}.snk-goals b{margin-left:auto}
.snk-goals i{width:9px;height:9px;margin:0 3px;border-radius:50%;background:#66796d}.snk-goals .on i{width:15px;height:15px;margin:0;background:var(--ac)}
.snk-rank{list-style:none;display:grid;gap:2px;overflow:auto;min-height:0}
.snk-rank li{display:flex;align-items:center;gap:10px;min-height:38px;border-bottom:1px solid var(--line);font-size:16px}
.snk-rank em{font-style:normal;width:18px;color:var(--mut);font-weight:700}.snk-rank i{width:14px;height:14px;border-radius:50%}
.snk-rank span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.snk-rank small{margin-left:auto;color:var(--mut);font-size:14px}.snk-rank b{min-width:28px;text-align:right;font-size:18px}
.snk-rank .me span{font-weight:750;color:var(--ac)}.snk.low .snk-rank li{min-height:28px}
.snk-people{display:flex;flex-wrap:wrap;gap:6px 16px;font-weight:600}.snk-people span{display:flex;align-items:center;gap:7px}.snk-people i{width:13px;height:13px;border-radius:50%}
.snk-say{position:absolute;z-index:2;transform:translateX(-50%);width:max-content;max-width:min(420px,86vw);padding:12px 18px;border-radius:10px;background:rgba(9,16,13,.9);text-align:center;pointer-events:none}
.snk-say b{display:block;font:750 22px/1.2 "Bricolage Grotesque",Figtree,sans-serif}.snk-say span{display:block;color:#d5e0d6}.snk-say em{display:block;font-style:normal;font-weight:700;color:var(--ac);margin-top:4px}
.snk.low .snk-say{padding:8px 14px;font-size:14px}.snk.low .snk-say b{font-size:18px}
.snk-count{position:absolute;z-index:2;transform:translate(-50%,-50%);font-size:110px;font-weight:800;line-height:1;text-shadow:0 2px 26px #0b1411;pointer-events:none}
.snk.low .snk-count{font-size:72px}
.snk-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.snk-pop{position:absolute;left:0;top:0;font:750 18px/1 "Bricolage Grotesque",Figtree,sans-serif;text-shadow:0 1px 5px #0b1411}
.snk-pop i{display:block;font-style:normal;translate:-50% -30px;animation:snk-pop .8s both}
@keyframes snk-pop{0%{opacity:0;transform:translateY(8px)}18%,60%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}
.snk-tag{position:absolute;left:0;top:0;font-size:13px;font-weight:700;line-height:1;white-space:nowrap;text-shadow:0 0 4px #0b1411,0 1px 3px #0b1411}
.snk-tag span{display:block;translate:-50% calc(-100% - var(--o,20px))}
.snk-pad{position:absolute;width:176px;height:176px;z-index:2}
.snk-pad i{position:absolute;width:60px;height:60px;display:grid;place-items:center;border-radius:10px;background:#24382e;box-shadow:inset 0 1px 0 rgba(222,240,222,.14)}
.snk-pad i.on{background:#3d5b4a}
@media (prefers-reduced-motion:reduce){.snk-pop i{animation:none}}
`;
