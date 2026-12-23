// Neon Drift: menu, dashboard, touch controls and results as HTML on top of the 3D stage.
import { DRIVERS } from './models.js';
import { LEVELS, REGIONS, REGION_ORDER, TRACKS } from './tracks.js';
import { trackRoad, DS } from './track.js';

export const MEDALS = ['', 'Bronze', 'Silber', 'Gold'];
const MEDAL_COLORS = ['#e9d3b4', '#c97a3d', '#b9bfcc', '#f3ae12'];
export const time = (s) => {
  const t = Math.max(0, Math.round(s * 100) / 100);
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
};
const num = (n) => Math.floor(n).toLocaleString('de-DE');
const REGION_COLORS = { coast: '#bb4f0c', canyon: '#8f3015', town: '#6b2a86', snow: '#7458ad', fair: '#c02f58' };

const CSS = `
.nd{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:#2c1157;background:#f9a03f;text-align:left;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
--cream:#fff3df;--paper:#fffaf0;--ink:#2c1157;--soft:#6a4a78;--line:#e6c49a;--violet:#4a1d8f;--red:#d1361f;--red-deep:#8f1d0d;--lime:#b7dc34;--sun:#f7a823}
.nd *{box-sizing:border-box}
.nd-stage{position:absolute;inset:0}
.nd [hidden]{display:none!important}
.nd button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;letter-spacing:normal;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.nd :focus-visible{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 0 6px var(--violet)}
.nd h2,.nd h3,.nd p{margin:0}
.nd h2,.nd h3,.nd-num,.nd-main{font-family:"Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-.015em}
.nd svg{display:block}

.nd-main{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;padding:0 20px 5px;border-radius:14px;background:var(--red);color:#fff!important;font-weight:800!important;font-size:22px!important;box-shadow:inset 0 -6px 0 var(--red-deep),0 5px 12px rgba(60,16,60,.3)}
.nd-main:hover{filter:brightness(1.08)}
.nd-main:active{transform:translateY(3px);box-shadow:inset 0 -3px 0 var(--red-deep)}
.nd-quiet{min-height:48px;padding:0 16px 3px;border-radius:12px;background:var(--paper);font-weight:700!important;box-shadow:inset 0 -4px 0 var(--line)}
.nd-quiet:hover{background:#fff}
.nd-quiet:active{transform:translateY(2px)}

.nd-panel{position:absolute;left:18px;top:18px;bottom:18px;width:min(452px,44%);display:flex;flex-direction:column;background:var(--cream);border-radius:22px;overflow:hidden;box-shadow:inset 0 -7px 0 var(--line),0 14px 34px rgba(60,16,60,.38);z-index:5}
.nd-head{background:var(--violet);color:var(--cream);padding:15px 20px 14px;position:relative;flex:none}
.nd-head::after{content:"";position:absolute;left:0;right:0;bottom:0;height:7px;background:repeating-linear-gradient(90deg,#e0412a 0 22px,#fff0d8 22px 44px)}
.nd-head h2{font-size:40px;font-weight:800;line-height:1;padding-bottom:5px}
.nd-head p{font-size:15px;padding-bottom:7px;color:#f3dcff}
.nd-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 18px 10px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.nd-foot{flex:none;padding:10px 18px 20px;display:flex;gap:10px}
.nd-label{font-weight:750;font-size:15px;margin:13px 0 6px!important}
.nd-label small{font-weight:600;font-size:14px;color:var(--soft);margin-left:6px}
.nd-label:first-child{margin-top:0!important}
.nd-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:5px;background:#f2d9b4;border-radius:13px;padding:5px}
.nd-seg button{min-height:46px;border-radius:9px;background:none;font-weight:700;padding:3px 6px;line-height:1.15}
.nd-seg button[aria-pressed=true]{background:var(--violet);color:#fff;box-shadow:inset 0 -3px 0 #2c1157}
.nd-hint{font-size:14px;color:var(--soft);margin-top:6px!important}
.nd-drivers{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:9px}
.nd-drivers button{border-radius:12px;background:var(--paper);padding:5px 2px 6px;box-shadow:inset 0 -3px 0 var(--line);display:flex;flex-direction:column;align-items:center;gap:2px;justify-content:center;min-height:48px}
.nd-drivers button[aria-pressed=true]{background:var(--lime);box-shadow:inset 0 -3px 0 #7c9a14}
.nd-drivers svg{width:52px;height:34px}
.nd-region{display:flex;align-items:center;gap:8px;font-weight:750;font-size:14.5px;margin:11px 0 5px}
.nd-region i{width:13px;height:13px;border-radius:4px;background:var(--c);flex:none}
.nd-tracks{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.nd-track{position:relative;height:104px;border-radius:12px;background:var(--c)!important;color:#fff!important;padding:7px 8px;text-align:left;font-size:13px;font-weight:700;line-height:1.12;box-shadow:inset 0 -4px 0 rgba(30,8,50,.32);display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden}
.nd-track>svg.map{position:absolute;left:8px;right:8px;top:23px;width:calc(100% - 16px);height:42px}
.nd-track>b{position:absolute;left:9px;top:5px;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-size:20px;font-weight:800}
.nd-track .m{position:absolute;right:7px;top:5px;width:25px;height:25px}
.nd-track[aria-pressed=true]{outline:4px solid var(--ink);outline-offset:-1px}
.nd-track:disabled{background:#d9c2a6!important;color:#5d4a52!important;cursor:default;box-shadow:inset 0 -4px 0 #bfa483}
.nd-goals{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:10px}
.nd-goals span{display:flex;align-items:center;gap:6px;background:var(--paper);border-radius:10px;padding:6px 7px;font-weight:700;font-variant-numeric:tabular-nums;font-size:14px}
.nd-goals svg{width:24px;height:24px;flex:none}

.nd-hud{position:absolute;inset:0;pointer-events:none;z-index:2}
.nd-plate{position:absolute;background:var(--cream);border-radius:14px;box-shadow:inset 0 -4px 0 var(--line),0 4px 10px rgba(60,16,60,.28);padding:7px 14px 10px}
.nd-num{font-weight:800;font-variant-numeric:tabular-nums;line-height:1}
.nd-tl{left:14px;top:14px;min-width:150px}
.nd-tl .nd-num{font-size:32px}
.nd-tl .nd-num small{font-size:18px;font-weight:700}
.nd-tl p,.nd-tr p{font-size:14px;font-weight:650;color:var(--soft);display:flex;align-items:center;gap:5px;margin-top:3px;white-space:nowrap;font-variant-numeric:tabular-nums}
.nd-tl p svg{width:19px;height:19px}
.nd-tr{right:14px;top:14px;text-align:right;min-width:118px}
.nd-tr .nd-num{font-size:32px}
.nd-tr p{justify-content:flex-end}
.nd-clock{left:50%;top:14px;transform:translateX(-50%);text-align:center;min-width:112px;background:var(--violet);color:#fff;box-shadow:inset 0 -4px 0 #2c1157,0 4px 10px rgba(60,16,60,.28)}
.nd-clock .nd-num{font-size:44px}
.nd-clock p{font-size:13.5px;font-weight:650}
.nd-clock.low{background:var(--red);box-shadow:inset 0 -4px 0 var(--red-deep)}
.nd-way{left:50%;top:18px;transform:translateX(-50%);width:min(36%,390px);height:26px;padding:0;border-radius:13px;background:var(--violet);box-shadow:inset 0 -3px 0 #2c1157,0 4px 10px rgba(60,16,60,.25)}
.nd-way::after{content:"";position:absolute;right:7px;top:5px;width:14px;height:14px;background:conic-gradient(#fff 25%,#2c1157 0 50%,#fff 0 75%,#2c1157 0);border-radius:2px}
.nd-way i{position:absolute;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2.5px solid #fff;font:800 10px/11px "Figtree",sans-serif;text-align:center;font-style:normal;color:#2c1157;left:5%}
.nd-way i.me{width:23px;height:23px;margin:-12px 0 0 -12px;border-radius:7px;transform:rotate(45deg);z-index:2;background:var(--red)}
.nd-turbo{left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:5px;padding:7px 9px 10px;width:min(330px,40%)}
.nd-turbo span{position:relative;flex:1;height:24px;background:#e9cfae;border-radius:7px;overflow:hidden;display:grid;place-items:center;font-weight:800;font-size:15px}
.nd-turbo u{position:absolute;inset:0;transform-origin:left;transform:scaleX(0);text-decoration:none}
.nd-turbo b{position:relative}
.nd-turbo span.full{box-shadow:0 0 0 2.5px var(--ink)}
.nd-pops{position:absolute;left:50%;top:25%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:5px;width:80%}
.nd-pop{background:var(--paper);border-radius:12px;padding:4px 14px 6px;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:21px;box-shadow:inset 0 -3px 0 var(--line),0 4px 10px rgba(60,16,60,.25);animation:nd-pop 1.15s both;white-space:nowrap}
.nd-pop.t1{background:#ffb52e;box-shadow:inset 0 -3px 0 #b87808}.nd-pop.t2{background:#c6f135;box-shadow:inset 0 -3px 0 #819f16}.nd-pop.t3{background:#ff8dbf;box-shadow:inset 0 -3px 0 #b8447a}.nd-pop.bad{background:var(--red);color:#fff;box-shadow:inset 0 -3px 0 var(--red-deep)}
@keyframes nd-pop{0%{transform:scale(.5);opacity:0}14%{transform:scale(1.12);opacity:1}24%{transform:none}76%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-22px)}}
.nd-count{position:absolute;left:0;right:0;top:27%;text-align:center;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:clamp(110px,24vmin,190px);line-height:1;color:#fff;-webkit-text-stroke:14px var(--violet);paint-order:stroke fill}
.nd-count.go{animation:nd-pop 1.1s both}
.nd-count span{display:inline-block;animation:nd-in .32s both}
@keyframes nd-in{from{transform:scale(1.7);opacity:0}}
.nd-help{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);background:var(--ink);color:#fff;border-radius:12px;padding:9px 16px;font-weight:650;text-align:center;width:max-content;max-width:88%}

.nd-touch{position:absolute;inset:0;z-index:1;touch-action:none}
.nd-pad{position:absolute;left:max(14px,env(safe-area-inset-left));bottom:18px;width:188px;height:96px;border-radius:26px;background:var(--cream);box-shadow:inset 0 -6px 0 var(--line),0 5px 14px rgba(60,16,60,.32);display:flex;pointer-events:none}
.nd-pad span{flex:1;display:grid;place-items:center;border-radius:22px;margin:6px 5px 12px;color:var(--violet)}
.nd-pad span.on{background:var(--violet);color:#fff}
.nd-pad svg{width:42px;height:42px}
.nd-drift{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:18px;width:124px;height:124px;border-radius:50%;background:var(--red);color:#fff;box-shadow:inset 0 -8px 0 var(--red-deep),0 6px 16px rgba(60,16,60,.38);display:grid;place-items:center;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:27px;pointer-events:none;border:6px solid var(--cream)}
.nd-drift.on{transform:translateY(4px);box-shadow:inset 0 -3px 0 var(--red-deep)}
.nd-drift.s1{background:#ffb52e;color:var(--ink);box-shadow:inset 0 -8px 0 #b87808}.nd-drift.s2{background:#c6f135;color:var(--ink);box-shadow:inset 0 -8px 0 #819f16}.nd-drift.s3{background:#ff8dbf;color:var(--ink);box-shadow:inset 0 -8px 0 #b8447a}
.is-touch .nd-turbo{bottom:auto;top:62px}
.is-touch.is-tall .nd-turbo{top:128px;width:200px}
.is-touch .nd-help{bottom:auto;top:46%}

.nd-result{bottom:auto;top:50%;transform:translateY(-50%);max-height:calc(100% - 16px);animation:nd-rise .45s both}
@keyframes nd-rise{from{translate:0 60px;opacity:0}}
.nd-result .nd-body{text-align:center;padding-top:16px}
.nd-big{display:flex;align-items:center;justify-content:center;gap:16px}
.nd-big svg{width:92px;height:92px;animation:nd-stamp .5s .25s both}
@keyframes nd-stamp{from{transform:scale(2.4) rotate(-30deg);opacity:0}}
.nd-big .nd-num{font-size:50px}
.nd-big p{font-size:16px;font-weight:650;color:var(--soft);text-align:left}
.nd-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
.nd-stats span{background:var(--paper);border-radius:11px;padding:8px 4px;font-size:14px}
.nd-stats b{display:block;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-size:21px;font-weight:800}
.nd-result .nd-foot{flex-wrap:wrap}
.nd-result .nd-quiet{flex:1 1 40%}

.is-tall .nd-panel:not(.nd-result){left:10px;right:10px;width:auto;top:auto;bottom:10px;height:61%}
.is-tall .nd-result{left:10px;right:10px;width:auto;top:auto;bottom:10px;transform:none;max-height:64%}
.is-low .nd-result{left:8px;width:54%}
.is-tall .nd-head h2{font-size:33px}
.is-tall .nd-way{top:88px;width:calc(100% - 28px);height:24px}
.is-tall .nd-tl .nd-num,.is-tall .nd-tr .nd-num{font-size:28px}
.is-tall .nd-clock{top:84px}
.is-tall .is-endless .nd-turbo{top:172px}
.is-tall .nd-pops{top:30%}
.is-low .nd-panel:not(.nd-result){left:8px;top:8px;bottom:8px;width:54%}
.is-low .nd-head{padding:8px 16px 8px}.is-low .nd-head h2{font-size:27px;padding-bottom:4px}.is-low .nd-head p{display:none}
.is-low .nd-foot{padding:8px 14px 14px}.is-low .nd-main{min-height:48px}
.is-low .nd-big svg{width:62px;height:62px}.is-low .nd-big .nd-num{font-size:38px}
.is-low .nd-stats{margin-top:8px}.is-low .nd-stats span{padding:4px}
.is-low .nd-tl,.is-low .nd-tr{top:8px;padding:5px 11px 8px}.is-low .nd-tl .nd-num,.is-low .nd-tr .nd-num{font-size:25px}
.is-low .nd-way,.is-low .nd-clock{top:9px}.is-low .nd-clock .nd-num{font-size:32px}.is-low .nd-clock{padding:4px 12px 8px}
.is-low.is-touch .nd-turbo{top:46px;width:200px}.is-low.is-touch .is-endless .nd-turbo{top:78px}
.is-low .nd-pops{top:33%}
@media (prefers-reduced-motion:reduce){.nd *{animation-duration:.01s!important}.nd-pop,.nd-count.go{animation:nd-fade 1.1s both!important;animation-duration:1.1s!important}}
@keyframes nd-fade{0%,80%{opacity:1}100%{opacity:0}}
`;

export function medalSvg(m, cls = '') {
  if (!m) return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="6 5" opacity=".6"/></svg>`;
  return `<svg class="${cls}" viewBox="0 0 48 48" role="img" aria-label="${MEDALS[m]}"><path d="M10 2h11l5 15h-11zM38 2H27l-5 15h11z" fill="#d1361f"/><circle cx="24" cy="29" r="17" fill="${MEDAL_COLORS[m]}" stroke="#2c1157" stroke-width="3"/><text x="24" y="37" text-anchor="middle" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="22" fill="#2c1157">${4 - m}</text></svg>`;
}
const carSvg = (d) => `<svg viewBox="0 0 52 34" aria-hidden="true"><rect x="2" y="7" width="5" height="12" rx="1.5" fill="${d.trim}"/><path d="M6 21c0-7 8-9 16-9 12 0 24 5 27 11 0 3-3 4-6 4H10c-3 0-4-2-4-6z" fill="${d.body}"/><circle cx="24" cy="11" r="7.4" fill="${d.helmet}"/><path d="M17 12.5h14" stroke="#fff0d8" stroke-width="2.4"/><circle cx="13" cy="26" r="6.6" fill="#241133"/><circle cx="13" cy="26" r="3" fill="#fff0d8"/><circle cx="39" cy="27" r="5.6" fill="#241133"/><circle cx="39" cy="27" r="2.5" fill="#fff0d8"/></svg>`;

const maps = new Map();
function mapSvg(index) {
  if (maps.has(index)) return maps.get(index);
  const road = trackRoad(TRACKS[index].road);
  const pts = [];
  for (let s = 0; s <= road.finish; s += 14) { const i = Math.floor(s / DS); pts.push([road.x[i], road.z[i]]); }
  // Longest side across the tile
  let box = [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1]))];
  if (box[3] - box[2] > box[1] - box[0]) {
    for (const q of pts) q.splice(0, 2, -q[1], q[0]);
    box = [-box[3], -box[2], box[0], box[1]];
  }
  const k = Math.min(92 / (box[1] - box[0]), 58 / (box[3] - box[2]));
  const at = (q) => `${(50 + (q[0] - (box[0] + box[1]) / 2) * k).toFixed(1)} ${(33 + (q[1] - (box[2] + box[3]) / 2) * k).toFixed(1)}`;
  const svg = `<svg class="map" viewBox="0 0 100 66" aria-hidden="true"><path d="M${pts.map(at).join('L')}" fill="none" stroke="#fff3df" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${at(pts[0]).split(' ')[0]}" cy="${at(pts[0]).split(' ')[1]}" r="6" fill="#b7dc34" stroke="#2c1157" stroke-width="2.5"/></svg>`;
  maps.set(index, svg);
  return svg;
}

export function createUi(container, { onAction }) {
  const root = document.createElement('div');
  root.className = 'nd';
  root.innerHTML = `<style>${CSS}</style><div class="nd-stage"></div>
  <div class="nd-touch" hidden><div class="nd-pad"><span><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 4v16L4 12z"/></svg></span><span><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 4v16l12-8z"/></svg></span></div><div class="nd-drift">Drift</div></div>
  <div class="nd-hud" hidden>
    <div class="nd-plate nd-tl"><div class="nd-num" data-r="big"></div><p data-r="sub"></p></div>
    <div class="nd-plate nd-way" data-r="way"></div>
    <div class="nd-plate nd-clock" data-r="clock"><div class="nd-num"></div><p>Sekunden</p></div>
    <div class="nd-plate nd-tr"><div class="nd-num" data-r="speed"></div><p data-r="info">km/h</p></div>
    <div class="nd-plate nd-turbo" aria-hidden="true">${['#ffb52e', '#c6f135', '#ff8dbf'].map((c, i) => `<span><u style="background:${c}"></u><b>${i + 1}</b></span>`).join('')}</div>
    <div class="nd-pops" aria-live="polite"></div>
  </div>
  <div class="nd-count" hidden></div><div class="nd-help" hidden></div>
  <section class="nd-panel nd-menu" hidden></section><section class="nd-panel nd-result" hidden></section>`;
  container.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const el = {
    stage: $('.nd-stage'), hud: $('.nd-hud'), menu: $('.nd-menu'), result: $('.nd-result'), count: $('.nd-count'), help: $('.nd-help'), touch: $('.nd-touch'),
    pad: $('.nd-pad'), drift: $('.nd-drift'), pops: $('.nd-pops'), big: $('[data-r=big]'), sub: $('[data-r=sub]'), way: $('[data-r=way]'), clock: $('[data-r=clock]'),
    clockNum: $('[data-r=clock] .nd-num'), speed: $('[data-r=speed]'), info: $('[data-r=info]'), bars: [...root.querySelectorAll('.nd-turbo span')],
  };
  const cache = new Map();
  const text = (node, value) => {
    if (cache.get(node) === value) return;
    cache.set(node, value);
    node.innerHTML = value;
  };

  const click = (event) => {
    const button = event.target.closest('button[data-act]');
    if (button && !button.disabled) onAction(button.dataset.act, button.dataset.v);
  };
  root.addEventListener('click', click);
  const observer = new ResizeObserver(() => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    root.classList.toggle('is-tall', h > w);
    root.classList.toggle('is-low', h <= w && h < 520);
  });
  observer.observe(root);

  const seg = (act, options, value) => `<div class="nd-seg" role="group">${options.map(([v, label]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('')}</div>`;

  return {
    root, el,
    showMenu(m) {
      const scroll = el.menu.querySelector('.nd-body')?.scrollTop ?? 0;
      const focus = el.menu.contains(document.activeElement) ? document.activeElement.dataset : null;
      const level = LEVELS[m.level];
      const tracks = REGION_ORDER.map((region) => `<div class="nd-region" style="--c:${REGION_COLORS[region]}"><i></i>${REGIONS[region].name}${region === 'snow' ? ', rutschig' : ''}</div><div class="nd-tracks">${TRACKS.map((t, i) => (t.region !== region ? '' : `<button type="button" class="nd-track" style="--c:${REGION_COLORS[region]}" data-act="track" data-v="${i}" aria-pressed="${i === m.track}" ${i > m.open ? `disabled aria-label="${t.name}, noch gesperrt"` : ''}>${mapSvg(i)}<b>${i + 1}</b>${i > m.open ? '<svg class="m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' : medalSvg(m.medals[i], 'm')}<span lang="de">${t.name}</span></button>`)).join('')}</div>`).join('');
      const goals = m.times;
      el.menu.innerHTML = `<header class="nd-head"><h2>Neon Drift</h2><p>${m.mode === 'race' ? `${m.count[3]} von ${TRACKS.length} Goldmedaillen auf „${level.name}“` : m.best ? `Rekord: ${num(m.best)} Punkte` : 'Halte die Drifttaste in der Kurve'}</p></header>
      <div class="nd-body">
        ${seg('mode', [['race', 'Rennen'], ['endless', 'Endlos']], m.mode)}
        <p class="nd-hint">${m.mode === 'race' ? 'Jede Medaille öffnet die nächste Strecke.' : 'Jede Kontrolle bringt Zeit, aber auch mehr Tempo und Verkehr.'}</p>
        <h3 class="nd-label">Schwierigkeit <small>${level.hint}</small></h3>${seg('level', LEVELS.map((l, i) => [i, l.name]), m.level)}
        <div class="nd-drivers">${DRIVERS.map((d, i) => `<button type="button" data-act="driver" data-v="${i}" aria-pressed="${i === m.driver}" aria-label="Wagen von ${d.name}" title="${d.name}">${carSvg(d)}</button>`).join('')}</div>
        ${m.mode === 'race' ? `<h3 class="nd-label">Strecke</h3>${tracks}` : ''}
      </div>
      <footer class="nd-foot" style="flex-direction:column;gap:9px">${m.mode === 'race' ? `<div class="nd-goals" style="margin:0" aria-label="Zeiten für Medaillen">${[['gold', 3], ['silver', 2], ['bronze', 1]].map(([k, n]) => `<span>${medalSvg(n)}${time(goals[k])}</span>`).join('')}</div>` : ''}<button type="button" class="nd-main" data-act="start">${m.mode === 'race' ? `${m.track + 1}. ${TRACKS[m.track].name} starten` : 'Losfahren'}</button></footer>`;
      el.menu.hidden = false;
      const body = el.menu.querySelector('.nd-body');
      body.scrollTop = scroll;
      if (!scroll && m.mode === 'race' && m.fresh) {
        const pick = body.querySelector('.nd-track[aria-pressed=true]');
        if (pick && m.track > 2) body.scrollTop = pick.offsetTop - body.offsetTop - 60;
      }
      if (focus?.act) el.menu.querySelector(`[data-act="${focus.act}"][data-v="${focus.v ?? ''}"]`)?.focus({ preventScroll: true });
    },
    hideMenu() { el.menu.hidden = true; },
    showResult(r) {
      const stat = (label, value) => `<span><b>${value}</b>${label}</span>`;
      const race = r.mode === 'race';
      el.result.innerHTML = `<header class="nd-head"><h2>${r.title}</h2><p>${r.sub}</p></header><div class="nd-body">
        <div class="nd-big">${race ? medalSvg(r.medal) : ''}<div><div class="nd-num">${race ? time(r.time) : num(r.score)}</div><p>${r.note}</p></div></div>
        <div class="nd-stats">${race ? stat('Platz', `${r.place}.`) + stat('Bestzeit', time(r.best)) : stat('Kilometer', (r.meters / 1000).toFixed(1).replace('.', ',')) + stat('Rekord', num(r.best))}${stat('Knapp vorbei', r.stats.near)}${stat('Turbos', r.stats.drifts)}${stat('Sprünge', r.stats.jumps)}${stat('Rempler', r.stats.hits)}</div></div>
        <footer class="nd-foot">${r.next ? '<button type="button" class="nd-main" data-act="next">Nächste Strecke</button><button type="button" class="nd-quiet" data-act="again">Nochmal</button>' : '<button type="button" class="nd-main" data-act="again">Nochmal</button>'}${r.online ? '' : '<button type="button" class="nd-quiet" data-act="menu">Zur Auswahl</button>'}</footer>`;
      el.result.hidden = false;
    },
    hideResult() { el.result.hidden = true; },
    startHud(sim, driver) {
      el.hud.hidden = false;
      el.hud.classList.toggle('is-endless', !sim.track);
      el.way.hidden = !sim.track;
      el.clock.hidden = Boolean(sim.track);
      el.pops.replaceChildren();
      cache.clear();
      if (sim.track) el.way.innerHTML = `${sim.rivals.map((r, i) => `<i style="background:${['#f3ae12', '#c9cfdb', '#d98a4e', '#fff0d8', '#fff0d8'][i]}">${i < 3 ? i + 1 : ''}</i>`).join('')}<i class="me" style="background:${DRIVERS[driver].body}"></i>`;
    },
    hideHud() { el.hud.hidden = true; el.count.hidden = true; el.help.hidden = true; },
    hud(sim) {
      const c = sim.car;
      text(el.speed, String(Math.round(c.v * 4.2)));
      if (sim.track) {
        const t = sim.times;
        const goal = sim.time <= t.gold ? ['gold', 3] : sim.time <= t.silver ? ['silver', 2] : sim.time <= t.bronze ? ['bronze', 1] : null;
        text(el.big, `${sim.rank}.<small> von ${sim.rivals.length + 1}</small>`);
        text(el.sub, `${time(Math.floor(sim.time * 10) / 10).slice(0, -1)}${goal ? ` ${medalSvg(goal[1])} ${time(t[goal[0]])}` : ''}`);
        const pins = el.way.children;
        const put = (node, s) => { node.style.left = `${4 + 89 * Math.min(1, Math.max(0, s / sim.finish))}%`; };
        sim.rivals.forEach((r, i) => put(pins[i], r.s));
        put(pins[pins.length - 1], sim.progress);
      } else {
        text(el.big, num(sim.score));
        text(el.sub, `Punkte${sim.combo > 1 ? `, Serie ×${sim.combo}` : ''}`);
        text(el.clockNum, sim.timeLeft < 10 ? sim.timeLeft.toFixed(1).replace('.', ',') : String(Math.ceil(sim.timeLeft)));
        el.clock.classList.toggle('low', sim.timeLeft < 8);
        text(el.info, `km/h, Etappe ${sim.section}`);
      }
      const from = [0, 0.75, 1.6];
      const to = [0.75, 1.6, 2.7];
      el.bars.forEach((bar, i) => {
        const fill = c.boost > 0 && !c.drift ? 0 : Math.min(1, Math.max(0, (c.charge - from[i]) / (to[i] - from[i])));
        bar.firstElementChild.style.transform = `scaleX(${fill.toFixed(3)})`;
        bar.classList.toggle('full', fill >= 1);
      });
      el.drift.className = `nd-drift${c.drift ? ` on s${c.stage}` : ''}`;
    },
    pop(label, cls = '') {
      const node = document.createElement('div');
      node.className = `nd-pop ${cls}`;
      node.textContent = label;
      node.addEventListener('animationend', () => node.remove());
      while (el.pops.children.length > 2) el.pops.firstChild.remove();
      el.pops.appendChild(node);
    },
    count(value) {
      el.count.hidden = value === null;
      if (value === null) return;
      el.count.className = `nd-count${value === 'Los!' ? ' go' : ''}`;
      el.count.innerHTML = `<span>${value}</span>`;
    },
    help(value) {
      el.help.hidden = !value;
      if (value) el.help.textContent = value;
    },
    touch(on) {
      root.classList.toggle('is-touch', on);
      el.touch.hidden = !on;
    },
    steer(v) {
      el.pad.children[0].classList.toggle('on', v < -0.15);
      el.pad.children[1].classList.toggle('on', v > 0.15);
    },
    destroy() {
      observer.disconnect();
      root.removeEventListener('click', click);
      root.remove();
    },
  };
}
