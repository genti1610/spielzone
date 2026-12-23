// HTML for the snake garden: signpost, panels, cards. Plain data in, markup out; snake.js handles clicks.
import { RULES, DIFFICULTIES } from './sim.js';
import { LEVELS, WORLDS } from './levels.js';
import { PAINTS } from './scene.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (path, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${path}</svg>`;
export const ICONS = {
  star: icon('<path d="M12 1.8 15 8.6 22.4 9.3 16.8 14.2 18.5 21.5 12 17.6 5.5 21.5 7.2 14.2 1.6 9.3 9 8.6Z" fill="currentColor"/>'),
  apple: icon('<path d="M12 7c2-1.8 8-1.7 8 5 0 5-3.3 9-5.6 9-1 0-1.4-.6-2.4-.6s-1.4.6-2.4.6C7.3 21 4 17 4 12c0-6.7 6-6.8 8-5Z" fill="#d8291f"/><path d="M12 7c0-2 .5-3.5 2-5" stroke="#6b3a1e" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M13 5c1.5-2.5 4-2.5 5.5-2-.6 2-3 3-5.5 2Z" fill="#5da32c"/>'),
  acorn: icon('<path d="M5 11h14c0 6-4 10-7 11-3-1-7-5-7-11Z" fill="#f5b21a"/><path d="M3.5 11c0-4 4-6 8.5-6s8.5 2 8.5 6Z" fill="#8a4a22"/><path d="M12 5V2" stroke="#6b3a1e" stroke-width="2.2" stroke-linecap="round"/>'),
  clock: icon('<circle cx="12" cy="13" r="8.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 8.5V13l3 2M9.5 2h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  lock: icon('<path d="M6 11V8a6 6 0 0 1 12 0v3h1v10H5V11Zm3 0h6V8a3 3 0 0 0-6 0Z" fill="currentColor"/>'),
  home: icon('<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  bolt: icon('<path d="M13.5 1.5 4 14h6.5L9 22.5 20 9.5h-7Z" fill="currentColor"/>'),
  back: icon('<path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  crown: icon('<path d="M3 7l5 4 4-7 4 7 5-4-2 12H5Z" fill="currentColor"/>'),
};

export const SIZES = { s: ['Klein', 13, 9], m: ['Mittel', 17, 11], l: ['Groß', 21, 14], xl: ['Riesig', 27, 17] };
export const SPEEDS = { slow: ['Ruhig', 5], normal: ['Normal', 7], fast: ['Schnell', 9.5], turbo: ['Rasant', 13] };
export const EXTRAS = ['walls', 'wrap', 'portal', 'igel', 'moles', 'poison', 'light', 'cheese'];
const ruleName = (id) => RULES.find((r) => r.id === id).name;

const seg = (key, value, list) => `<div class="snk-seg" role="group">${list.map(([v, label]) => `<button type="button" data-act="set" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('')}</div>`;
const field = (label, body, note = '') => `<div class="snk-field"><h3>${label}${note ? `<small>${note}</small>` : ''}</h3>${body}</div>`;
const names = (o) => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v.name]);
const chips = (list, on, act, off = () => '') => `<div class="snk-chips">${list.map((r) => `<button type="button" data-act="${act}" data-v="${r.id}" aria-pressed="${on.includes(r.id)}" title="${r.desc}" ${off(r.id) ? 'disabled' : ''}>${r.name}</button>`).join('')}</div>`;
const back = (title) => `<header class="snk-head"><button type="button" class="snk-back" data-act="home" aria-label="Zurück">${ICONS.back}</button><h2>${title}</h2></header>`;
const stars = (bits) => [1, 2, 4].map((b) => `<i class="${bits & b ? 'on' : ''}">${ICONS.star}</i>`).join('');

/** The start screen: three planks on a garden signpost. */
export function homeHtml({ next, total, difficulty, best }) {
  const level = LEVELS[next];
  return `<div class="snk-post">
    <h1>Snake</h1>
    <div class="snk-plank is-red"><button type="button" class="snk-way" data-act="journey" data-main><b>Reise</b><span>Stufe ${next + 1}: ${level.name}</span></button>
      <button type="button" class="snk-side" data-act="map" aria-label="Alle Stufen, ${total} von ${LEVELS.length * 3} Sternen"><em>${ICONS.star}${total}</em>Karte</button></div>
    <div class="snk-plank is-green"><button type="button" class="snk-way" data-act="endless"><b>Endlos</b><span>${best ? `Rekord ${best.toLocaleString('de-DE')}` : 'Wie lange hältst du durch?'}</span></button>
      <div class="snk-diff" role="group" aria-label="Schwierigkeit">${names(DIFFICULTIES).map(([k, n]) => `<button type="button" data-act="diff" data-v="${k}" aria-pressed="${k === difficulty}">${n}</button>`).join('')}</div></div>
    <div class="snk-plank is-yellow"><button type="button" class="snk-way" data-act="together"><b>Zusammen</b><span>Zu zweit, gegen Bots oder online</span></button></div>
    <button type="button" class="snk-more" data-act="custom">Anpassen</button>
  </div>`;
}

export function mapHtml({ done, open }) {
  return `${back('Reise')}<div class="snk-scroll">${WORLDS.map((w, i) => {
    const list = LEVELS.filter((l) => l.world === i + 1);
    const got = list.reduce((n, l) => n + [1, 2, 4].filter((b) => (done[l.index + 1]?.s || 0) & b).length, 0);
    return `<section class="snk-world is-${w.id}"><h3>${w.name}<small>${got}/15 ${ICONS.star}</small></h3><div>${list.map((l) => {
      const bits = done[l.index + 1]?.s || 0;
      const locked = l.index > open;
      return `<button type="button" data-act="level" data-v="${l.index}" ${locked ? 'disabled' : ''} ${l.index === open ? 'data-main' : ''} aria-label="Stufe ${l.index + 1}: ${l.name}${locked ? ', noch zu' : ''}" title="${l.name}"><b>${locked ? ICONS.lock : l.index + 1}</b><span>${stars(bits)}</span></button>`;
    }).join('')}</div></section>`;
  }).join('')}
  <p class="snk-note">Sterne: ans Ziel kommen, unter der Zeit bleiben, die goldene Eichel holen. Sie zählen auch einzeln.</p></div>`;
}

export function customHtml({ s, conflict, label, best }) {
  return `${back('Anpassen')}<div class="snk-scroll">
    ${field('Deine Schlange', `<div class="snk-paints">${PAINTS.map((p) => `<button type="button" data-act="set" data-k="paint" data-v="${p.id}" aria-pressed="${p.id === s.paint}" aria-label="${p.name}" title="${p.name}"><i style="--a:${p.a || 'conic-gradient(#c22d20,#f2b717,#3f8f3a,#2c5cb8,#7c2a78,#c22d20)'};--b:${p.b || '#fff3d9'}"></i></button>`).join('')}</div>`, PAINTS.find((p) => p.id === s.paint).name)}
    ${field('Steuerkreuz', seg('dpad', s.dpad, [[false, 'Aus'], [true, 'An']]), 'Wischen geht immer')}
    <hr>
    <h2 class="snk-sub">Eigene Regeln</h2>
    <p class="snk-note">Das Feld zeigt dir sofort, wie es sich spielt.</p>
    ${chips(RULES, s.rules, 'rule', conflict)}
    ${field('Feld', seg('size', s.size, names(SIZES)))}
    ${field('Tempo', seg('speed', s.speed, names(SPEEDS)))}
    ${field('Äpfel gleichzeitig', seg('foods', s.foods, [[1, '1'], [3, '3'], [5, '5'], ['rnd', 'Zufall']]))}
  </div><footer class="snk-foot"><p><b>${esc(label)}</b>${best}</p><button type="button" class="snk-go" data-act="custom-go" data-main>Losspielen</button></footer>`;
}

/** Set-up for rounds with several snakes, on this device or online. */
export function togetherHtml({ s, online, isHost, people, touch, canOnline }) {
  const off = online && !isHost;
  const bots = online ? field('Bots', seg('fill', s.fill, [[0, 'Keine'], [4, 'Bis 4'], [6, 'Bis 6'], [8, 'Bis 8']])) : s.who === 'bots' ? field('Bots', seg('bots', s.bots, [[1, '1'], [2, '2'], [3, '3'], [5, '5']])) : '';
  const rules = s.kind === 'last' ? 'Wer übrig bleibt, gewinnt die Runde. Nach 45 Sekunden rücken die Hecken näher.' : '75 Sekunden Äpfel sammeln. Crash kostet 2 Äpfel, danach geht es gleich weiter.';
  return `${online ? '<header class="snk-head"><h2>Zusammen</h2></header>' : back('Zusammen')}<div class="snk-scroll">
    ${online ? field('Dabei', `<ul class="snk-people">${people.map((p) => `<li style="--a:${p.paint.a};--b:${p.paint.b}"><i></i>${esc(p.name)}${p.me ? ' <small>(Du)</small>' : ''}</li>`).join('')}</ul>`, `${people.length} von 8`)
    : `<div class="snk-who" role="group">${[['bots', 'Gegen Bots', 'Du allein gegen den Garten'], ['duo', 'Zu zweit hier', touch ? 'Jeder wischt auf seiner Seite' : 'WASD gegen Pfeiltasten'], ...(canOnline ? [['online', 'Online', 'Link schicken, bis 8 Leute']] : [])].map(([id, n, d]) => `<button type="button" data-act="${id === 'online' ? 'online' : 'set'}" data-k="who" data-v="${id}" aria-pressed="${s.who === id}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>`}
    <fieldset ${off ? 'disabled' : ''}>
    ${bots}
    ${s.who === 'bots' || online ? field('Bot-Stärke', seg('skill', s.skill, [['easy', 'Leicht'], ['normal', 'Mittel'], ['hard', 'Schwer']])) : ''}
    ${field('Spiel', seg('kind', s.kind, [['last', 'Letzte Schlange'], ['harvest', 'Apfelernte']]))}
    <p class="snk-note">${rules}</p>
    ${field('Runden', seg('rounds', s.rounds, [[1, '1'], [3, '3'], [5, '5'], [7, '7']]))}
    ${field('Tempo', seg('vspeed', s.vspeed, names(SPEEDS)))}
    ${field('Feld', seg('vsize', s.vsize, names(SIZES)))}
    ${field('Extras', chips(RULES.filter((r) => EXTRAS.includes(r.id)), s.extras, 'extra'))}
    </fieldset>
    ${online ? field('Steuerkreuz auf diesem Gerät', seg('dpad', s.dpad, [[false, 'Aus'], [true, 'An']])) : ''}
  </div><footer class="snk-foot">${off ? '<p><b>Gleich geht es los</b>Der Host startet die Runde.</p>'
    : `<p><b>${s.kind === 'last' ? 'Letzte Schlange' : 'Apfelernte'}</b>${s.rounds} ${s.rounds === 1 ? 'Runde' : 'Runden'}${s.extras.length ? `, ${s.extras.map(ruleName).join(', ')}` : ''}</p><button type="button" class="snk-go" data-act="match" data-main>Los</button>`}</footer>`;
}

const REASONS = {
  border: 'Gegen den Rand', wall: 'Gegen ein Hindernis', stone: 'Gegen eine Statue', self: 'In den eigenen Körper', other: 'In eine andere Schlange', head: 'Kopf an Kopf', poison: 'Giftpilz erwischt', cage: 'Gegen den Käfig',
  box: 'Die Kiste ließ sich nicht schieben', door: 'Die Tür ist noch zu', gate: 'Das Tor ist noch zu', belt: 'Gegen das Förderband', mover: 'Zusammengestoßen', mole: 'Maulwurf erwischt', caught: 'Geschnappt', rival: 'Die andere Schlange war schneller',
};
export const reasonText = (r) => REASONS[r] || 'Runde vorbei';

export function levelEndHtml({ level, won, bits, fresh, time, points, reason, last, tries }) {
  if (!won) {
    return `<h2>${reasonText(reason)}</h2><p>Stufe ${level.index + 1}: ${level.name}</p>
      <div class="snk-btns"><button type="button" class="snk-go" data-act="again" data-main>Nochmal</button><button type="button" data-act="map">Karte</button>${tries >= 4 && !last ? '<button type="button" data-act="skip">Überspringen</button>' : ''}</div>`;
  }
  return `<h2>Geschafft!</h2><div class="snk-bigstars">${[[1, 'Im Ziel'], [2, `Unter ${level.par} s`], [4, 'Eichel']].map(([b, t], i) => `<span class="${bits & b ? 'on' : ''}${fresh & b ? ' new' : ''}" style="--i:${i}">${ICONS.star}<small>${t}</small></span>`).join('')}</div>
    <p>${time.toFixed(1).replace('.', ',')} Sekunden · ${points.toLocaleString('de-DE')} Punkte</p>
    <div class="snk-btns">${last ? '' : '<button type="button" class="snk-go" data-act="next" data-main>Weiter</button>'}<button type="button" data-act="again" ${last ? 'data-main' : ''}>Nochmal</button><button type="button" data-act="map">Karte</button></div>`;
}

export function endlessEndHtml({ title, reason, points, best, isNew, stage, apples }) {
  return `<h2>${title}</h2><p>${reason}</p><p class="snk-big">${points.toLocaleString('de-DE')}</p>
    <p>${apples} Äpfel${stage ? ` · Abschnitt ${stage}` : ''}</p><p>${isNew ? '<strong>Neuer Rekord</strong>' : best === null ? 'Friedlich zählt nicht als Rekord' : `Rekord ${best.toLocaleString('de-DE')}`}</p>
    <div class="snk-btns"><button type="button" class="snk-go" data-act="again" data-main>Nochmal</button><button type="button" data-act="home">Menü</button></div>`;
}

export function rankingHtml({ title, text, rows, final, isHost, online }) {
  return `<h2>${esc(title)}</h2><p>${text}</p><ol class="snk-ranks">${rows.map((r) => `<li class="${r.me ? 'is-me' : ''}" style="--a:${r.paint.a};--b:${r.paint.b}"><b>${r.place}.</b><i></i><span>${esc(r.name)}</span><small>${r.apples} ${r.apples === 1 ? 'Apfel' : 'Äpfel'}</small><strong>${r.gain && !final ? `<em>+${r.gain}</em>` : ''}${r.points}</strong></li>`).join('')}</ol>
    ${final ? isHost ? `<div class="snk-btns"><button type="button" class="snk-go" data-act="match" data-main>Revanche</button><button type="button" data-act="${online ? 'setup' : 'together'}">Einstellungen</button></div>` : '<p>Der Host startet die Revanche.</p>' : ''}`;
}

export const CSS = `
.snk{position:absolute;inset:0;overflow:hidden;outline:none;font-family:Figtree,system-ui,sans-serif;font-size:15px;line-height:1.35;color:#3a1d10;-webkit-user-select:none;user-select:none;touch-action:none;background:#8fc247;border-radius:6px;text-align:left}
.snk *{box-sizing:border-box}
.snk h1,.snk h2,.snk h3,.snk p,.snk ul,.snk ol{margin:0;padding:0;list-style:none}
.snk h1,.snk h2,.snk h3,.snk-way b,.snk-go,.snk-hud,.snk-big,.snk-banner b,.snk-pop,.snk-count{font-family:"Bricolage Grotesque",Figtree,system-ui,sans-serif}
.snk button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;border:0;margin:0}
.snk button:focus-visible{outline:3px solid #3a1d10;outline-offset:2px;box-shadow:0 0 0 2px #fff6e2}
.snk button:disabled{cursor:default}
.snk svg{width:1.15em;height:1.15em;display:block;flex:none}
.snk [hidden]{display:none!important}
.snk-panel{position:absolute;z-index:4;display:flex;flex-direction:column}
.snk.is-side .snk-panel{left:18px;top:18px;bottom:18px;width:min(420px,46%)}
.snk.is-low .snk-panel{left:8px;right:8px;bottom:8px;max-height:min(66%,560px)}
.snk-panel.is-paper{background:#fff6e2;border-radius:16px;box-shadow:0 6px 0 #8c3f24,0 14px 26px rgba(58,29,16,.32);overflow:hidden}
.snk.is-side .snk-panel.is-home{justify-content:center;bottom:18px}
.snk-post{position:relative;display:flex;flex-direction:column;gap:14px;padding:4px 0 0}
.snk-post::before{content:"";position:absolute;left:46px;top:20px;bottom:-60px;width:30px;border-radius:8px;background:linear-gradient(90deg,#a4552f,#8c3f24 45%,#6b2d18);z-index:-1}
.snk-post h1{align-self:flex-start;background:#fff6e2;color:#b3261a;font-size:54px;line-height:1;font-weight:800;letter-spacing:-.03em;padding:8px 26px 14px;border-radius:14px;box-shadow:0 6px 0 #d9bd8d,0 12px 20px rgba(58,29,16,.28);transform:rotate(-2deg)}
.snk-plank{position:relative;display:flex;align-items:stretch;flex-wrap:wrap;padding:6px 34px 8px 8px;color:#fff;filter:drop-shadow(0 6px 0 var(--edge)) drop-shadow(0 8px 8px rgba(58,29,16,.22))}
.snk-plank::before{content:"";position:absolute;inset:0;background:var(--face);border-radius:12px;clip-path:polygon(0 0,calc(100% - 30px) 0,100% 50%,calc(100% - 30px) 100%,0 100%);z-index:-1}
.snk-plank.is-red{--face:#c22d20;--edge:#7e160d}
.snk-plank.is-green{--face:#2f7a3d;--edge:#174a22;margin-left:14px;margin-right:-6px}
.snk-plank.is-yellow{--face:#f6b81c;--edge:#a86f05;color:#3a1d10}
.snk .snk-way{flex:1;min-width:0;background:none;text-align:left;padding:10px 12px;border-radius:10px;min-height:66px}
.snk-way b{display:block;font-size:29px;line-height:1.05;font-weight:800;letter-spacing:-.02em}
.snk-way span{display:block;font-size:15px;margin-top:3px;font-weight:500}
.snk-side,.snk-diff button{background:rgba(255,246,226,.96)!important;color:#3a1d10!important;border-radius:10px!important;font-weight:700!important}
.snk-side{align-self:center;min-height:52px;padding:5px 14px;font-size:14px!important;text-align:center}
.snk-side em{display:flex;gap:4px;align-items:center;justify-content:center;font-style:normal;color:#8a5200}
.snk-diff{display:flex;gap:5px;width:100%;padding:0 6px 6px}
.snk-diff button{flex:1 1 auto;min-height:44px;padding:0 6px;font-size:14px!important;background:rgba(255,246,226,.2)!important;color:#fff!important}
.snk-diff button[aria-pressed=true]{background:#fff6e2!important;color:#174a22!important;box-shadow:inset 0 -3px 0 #f6b81c}
.snk .snk-more{align-self:flex-start;margin-left:92px;background:#fff6e2;border-radius:10px;padding:0 20px;min-height:44px;font-weight:700;box-shadow:0 4px 0 #d9bd8d}
@media (hover:hover){.snk .snk-way:hover b{text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:5px}.snk .snk-more:hover,.snk-side:hover{background:#fff!important}}
.snk-head{display:flex;align-items:center;gap:10px;padding:14px 16px 10px}
.snk-head h2{font-size:26px;font-weight:800;letter-spacing:-.02em;line-height:1.1}
.snk .snk-back{width:44px;height:44px;border-radius:10px;background:#f3dfb6;display:grid;place-items:center}
.snk-back svg{width:22px;height:22px}
.snk-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:2px 16px 14px;display:flex;flex-direction:column;gap:14px}
.snk-scroll fieldset{border:0;margin:0;padding:0;min-width:0;display:flex;flex-direction:column;gap:14px}
.snk-scroll fieldset:disabled button{opacity:.75}
.snk-scroll hr{width:100%;border:0;border-top:2px solid #ecd3a0;margin:0}
.snk-sub{font-size:20px;font-weight:800}
.snk-field h3{font-size:15px;font-weight:700;margin-bottom:6px;display:flex;justify-content:space-between;gap:8px}
.snk-field h3 small,.snk-note{font-family:Figtree,system-ui,sans-serif;font-size:14px;font-weight:400;color:#6d4a35}
.snk-seg{display:flex;gap:5px}
.snk-seg button,.snk-chips button{flex:1 1 auto;min-height:44px;padding:0 10px;border-radius:10px;background:#fbe8c2;font-weight:600;font-size:14px;box-shadow:inset 0 0 0 2px #ecd3a0}
.snk-chips{display:flex;flex-wrap:wrap;gap:6px}
.snk-chips button{flex:0 1 auto;padding:0 14px}
.snk-seg button[aria-pressed=true],.snk-chips button[aria-pressed=true]{background:#2f7a3d;color:#fff;box-shadow:inset 0 -4px 0 #174a22}
.snk-chips button[aria-pressed=true]::before{content:"✓ ";font-weight:800}
.snk-chips button:disabled{opacity:.45}
.snk-paints{display:grid;grid-template-columns:repeat(9,1fr);gap:4px}
.snk-paints button{background:none;aspect-ratio:1;min-height:40px;display:grid;place-items:center;border-radius:12px;padding:0}
.snk-paints i{width:30px;height:30px;border-radius:50%;background:linear-gradient(90deg,transparent 38%,var(--b) 38% 62%,transparent 62%),var(--a);box-shadow:inset -3px -4px 0 rgba(58,29,16,.2)}
.snk-paints button[aria-pressed=true]{background:#f6b81c}
.snk-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px 14px;border-top:2px solid #ecd3a0}
.snk-foot p{min-width:0;font-size:14px;color:#6d4a35}
.snk-foot p b{display:block;color:#3a1d10;font-size:15px}
.snk .snk-go{background:#c22d20;color:#fff;font-weight:700;font-size:18px;border-radius:12px;min-height:50px;padding:0 24px;box-shadow:0 5px 0 #7e160d;white-space:nowrap}
.snk .snk-go:active{transform:translateY(3px);box-shadow:0 2px 0 #7e160d}
.snk-who{display:flex;gap:6px}
.snk-who button{flex:1 1 0;background:#fbe8c2;border-radius:12px;padding:10px 8px;text-align:left;min-height:76px;box-shadow:inset 0 0 0 2px #ecd3a0;display:flex;flex-direction:column}
.snk-who b{font-size:16px;line-height:1.15}.snk-who span{font-size:13px;margin-top:3px}
.snk-who button[aria-pressed=true]{background:#f6b81c;box-shadow:inset 0 -4px 0 #a86f05}
.snk-people{display:flex;flex-wrap:wrap;gap:6px!important}
.snk-people li{display:flex;align-items:center;gap:7px;background:#fbe8c2;border-radius:10px;padding:7px 12px 7px 8px;font-weight:600}
.snk-people i,.snk-ranks i,.snk-tag i,.snk-hud i.dot{width:20px;height:20px;border-radius:50%;flex:none;background:linear-gradient(90deg,transparent 36%,var(--b) 36% 64%,transparent 64%),var(--a)}
.snk-world h3{display:flex;justify-content:space-between;font-size:17px;font-weight:700;margin-bottom:5px}
.snk-world h3 small{display:flex;align-items:center;gap:4px;font-size:14px;color:#6d4a35}
.snk-world>div{display:grid;grid-template-columns:repeat(5,1fr);gap:7px}
.snk-world button{background:var(--w);color:var(--t,#fff);border-radius:12px;min-height:62px;padding:5px 2px 6px;box-shadow:inset 0 -5px 0 rgba(30,10,0,.24);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.snk-world button b{font:800 21px/1 "Bricolage Grotesque",system-ui,sans-serif}
.snk-world button span{display:flex;gap:1px;font-size:13px}
.snk-world i{color:rgba(30,10,0,.38)}.snk-world i.on{color:#ffd23c;filter:drop-shadow(0 1px 0 rgba(30,10,0,.55))}
.snk-world button:disabled{background:#ead7b0;color:#8a6a4c}.snk-world button:disabled span{display:none}
.snk-world button[data-main]{outline:3px solid #c22d20;outline-offset:2px}
.is-wiese{--w:#2f7a3d}.is-beet{--w:#96491f}.is-teich{--w:#1f6f66}.is-winter{--w:#3f7284}.is-werkstatt{--w:#a5342a}.is-nacht{--w:#2b4a34}
.snk-hud{position:absolute;z-index:3;left:8px;right:8px;top:8px;display:flex;align-items:center;gap:8px;pointer-events:none;font-weight:700;font-size:18px}
.snk-hud>*{background:#fff6e2;border-radius:11px;min-height:44px;padding:0 13px;display:flex;align-items:center;gap:7px;box-shadow:0 4px 0 #d9bd8d;font-variant-numeric:tabular-nums;white-space:nowrap}
.snk .snk-menu{pointer-events:auto;padding:0;width:48px;justify-content:center;background:#8c3f24;color:#fff6e2;box-shadow:0 4px 0 #55220f}
.snk-hud .snk-gap{flex:1;background:none;box-shadow:none;padding:0;min-width:0}
.snk-hud .is-off{opacity:.55;filter:grayscale(1)}
.snk-hud .is-late{color:#a3190d}
.snk-hud small{font:600 13px Figtree,system-ui,sans-serif;color:#6d4a35}
.snk-combo{position:relative;overflow:hidden}
.snk-combo::after{content:"";position:absolute;left:0;bottom:0;height:5px;width:calc(var(--k)*100%);background:#e5611a}
.snk-hud .snk-names{overflow:hidden;gap:12px;flex-shrink:1;min-width:0}
.snk-names span{display:flex;align-items:center;gap:5px;font-size:16px}.snk-names .out{opacity:.45;text-decoration:line-through}
.snk-banner{position:absolute;z-index:3;left:50%;bottom:16px;transform:translateX(-50%);background:#fff6e2;border-radius:14px;padding:11px 20px 13px;box-shadow:0 5px 0 #d9bd8d,0 10px 18px rgba(58,29,16,.25);text-align:center;width:max-content;max-width:min(460px,calc(100% - 24px));pointer-events:none}
.snk-banner b{display:block;font-size:20px;font-weight:800;line-height:1.15}
.snk-banner em{display:block;font-style:normal;font-weight:700;color:#a3190d;margin-top:3px}
.snk.is-low .snk-banner{bottom:auto;top:62px}
.snk-toast{position:absolute;z-index:3;left:50%;top:64px;transform:translateX(-50%);background:#f6b81c;border-radius:12px;padding:8px 18px 10px;font:800 20px "Bricolage Grotesque",system-ui,sans-serif;box-shadow:0 5px 0 #a86f05;white-space:nowrap;pointer-events:none;animation:snk-toast 2.2s both}
@keyframes snk-toast{0%{transform:translate(-50%,-30px) rotate(-3deg);opacity:0}12%,80%{transform:translateX(-50%);opacity:1}100%{transform:translate(-50%,-14px);opacity:0}}
.snk-card{position:absolute;z-index:5;left:50%;top:50%;transform:translate(-50%,-50%);width:min(400px,calc(100% - 24px));max-height:calc(100% - 16px);overflow:auto;touch-action:pan-y;background:#fff6e2;border-radius:18px;padding:20px 22px 22px;text-align:center;box-shadow:0 7px 0 #8c3f24,0 18px 34px rgba(58,29,16,.38);animation:snk-in .32s cubic-bezier(.2,1.5,.5,1) both}
@keyframes snk-in{from{transform:translate(-50%,-40%) scale(.9);opacity:0}}
.snk-card h2{font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1.1;margin-bottom:4px}
.snk-card p{color:#6d4a35}.snk-card strong{color:#a3190d}
.snk-card .snk-big{font-size:52px;line-height:1.1;font-weight:800;color:#b3261a}
.snk-btns{display:flex;gap:8px;margin-top:16px;justify-content:center;flex-wrap:wrap}
.snk-btns button{min-height:50px;padding:0 18px;border-radius:12px;font-weight:700;background:#f3dfb6;box-shadow:0 5px 0 #d9bd8d}
.snk-btns .snk-go{flex:1 1 auto}
.snk-bigstars{display:flex;justify-content:center;gap:16px;margin:12px 0 8px}
.snk-bigstars span{color:#e4cc9c;display:flex;flex-direction:column;align-items:center;gap:3px}
.snk-bigstars svg{width:54px;height:54px}.snk-bigstars small{color:#6d4a35;font-size:14px}
.snk-bigstars .on{color:#f2a90f}
.snk-bigstars .new svg{animation:snk-star .5s cubic-bezier(.2,1.8,.4,1) calc(.2s + var(--i)*.22s) both}
@keyframes snk-star{from{transform:scale(0) rotate(-120deg)}}
.snk-ranks{display:flex;flex-direction:column;gap:5px;margin-top:12px!important;text-align:left}
.snk-ranks li{display:flex;align-items:center;gap:9px;padding:7px 12px;border-radius:10px;background:#fbe8c2}
.snk-ranks li.is-me{box-shadow:inset 0 0 0 3px #f2a90f}
.snk-ranks li>b{width:22px}.snk-ranks span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.snk-ranks small{color:#6d4a35}.snk-ranks strong{min-width:58px;text-align:right;font-size:18px;color:#3a1d10}.snk-ranks em{font-style:normal;font-size:14px;color:#22642f;margin-right:7px}
.snk-pop{position:absolute;left:0;top:0;z-index:2;font-weight:800;font-size:22px;color:#fff6e2;-webkit-text-stroke:5px #3a1d10;paint-order:stroke fill;pointer-events:none;white-space:nowrap}
.snk-pop i{display:block;font-style:normal;animation:snk-pop .95s ease-out both}
@keyframes snk-pop{0%{transform:translate(-50%,-20%) scale(.6)}20%{transform:translate(-50%,-90%) scale(1.15)}70%{opacity:1}100%{transform:translate(-50%,-190%);opacity:0}}
.snk-tag{position:absolute;left:0;top:0;z-index:2;pointer-events:none;font-weight:700;font-size:13px;color:#3a1d10;white-space:nowrap}
.snk-tag span{display:block;transform:translate(-50%,-100%);background:rgba(255,246,226,.93);border-radius:7px;padding:1px 7px;border-bottom:3px solid var(--a)}
.snk-count{position:absolute;z-index:3;left:50%;top:44%;transform:translate(-50%,-50%);font-weight:800;font-size:110px;line-height:1;color:#fff6e2;-webkit-text-stroke:14px #b3261a;paint-order:stroke fill;pointer-events:none}
.snk-turbo{position:absolute;z-index:3;right:14px;bottom:14px;width:80px;height:80px;border-radius:50%!important;background:#f6b81c!important;box-shadow:0 7px 0 #a86f05;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800!important;font-size:14px!important;touch-action:none!important}
.snk-turbo.on{transform:translateY(5px);box-shadow:0 2px 0 #a86f05}
.snk-turbo svg{width:26px;height:26px}
.snk-pad{position:absolute;z-index:3;bottom:10px;width:156px;height:156px;touch-action:none}
.snk.is-low .snk-pad{left:calc(50% - 78px)}.snk.is-side .snk-pad{left:12px}
.snk-pad i{position:absolute;width:54px;height:54px;border-radius:13px;background:#fff6e2;box-shadow:0 5px 0 #d9bd8d;display:grid;place-items:center;color:#8c3f24}
.snk-pad i.on{background:#f6b81c;box-shadow:0 2px 0 #a86f05;transform:translateY(3px)}
.snk-pad svg{width:26px;height:26px}
.snk-split{position:absolute;z-index:2;pointer-events:none;font-weight:700;background:rgba(255,246,226,.93);border-radius:9px;padding:4px 12px}
@container (max-width:560px){.snk-hud{font-size:16px;gap:5px}.snk-hud>*{padding:0 9px}.snk .snk-menu{padding:0}.snk-post{gap:10px}.snk-post h1{font-size:40px;padding:5px 18px 9px}.snk-way b{font-size:25px}.snk .snk-way{min-height:56px;padding:6px 10px}.snk-plank{padding-top:4px;padding-bottom:5px}.snk-diff button{font-size:13px!important}.snk-paints button{min-height:36px}.snk-paints i{width:26px;height:26px}.snk-who b{font-size:15px}.snk-hud small{display:none}}
@container (max-height:430px){.snk.is-side .snk-banner{left:auto;right:8px;bottom:auto;top:6px;transform:none;padding:5px 14px 7px;max-width:47%;text-align:left}.snk-banner b{font-size:16px}.snk-banner span,.snk-banner em{font-size:13px;line-height:1.25}.snk-banner em{margin-top:0}.snk.is-side .snk-panel{top:6px;bottom:6px;left:6px;width:min(400px,50%)}.snk-post{gap:6px}.snk-post h1{font-size:26px;padding:2px 14px 6px}.snk-post{padding:0}.snk .snk-way{min-height:48px;padding:3px 10px}.snk-way b{font-size:21px}.snk-way span{font-size:13px;margin:0}.snk-plank{padding-top:2px;padding-bottom:3px}.snk-diff{padding-bottom:3px}.snk .snk-more{min-height:44px}.snk-head{padding:8px 12px 6px}.snk-foot{padding:7px 12px 9px}.snk-toast{top:56px}.snk-bigstars svg{width:38px;height:38px}.snk-bigstars{margin:4px 0}.snk-card{padding:12px 18px 16px}.snk-btns{margin-top:9px}}
@media (prefers-reduced-motion:reduce){.snk *,.snk-card{animation-duration:.01s!important}.snk-toast{animation:none!important}.snk-pop i{animation:snk-pop .95s both!important}}
`;
