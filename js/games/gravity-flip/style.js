export const CSS = `
.gf{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);user-select:none;-webkit-user-select:none;text-align:left;touch-action:none;background:#b9cf3a;
--ink:#2a1052;--cream:#fff6e4;--edge:#dcc79c;--vio:#5a2bb0;--vio2:#3a1580;--org:#ff6d1c;--org2:#b53f00;--gold:#ffc52e}
.gf *{box-sizing:border-box}
.gf [hidden]{display:none!important}
.gf p,.gf h2,.gf h3{margin:0}
.gf svg{display:block;flex:none}
.gf button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;letter-spacing:normal}
.gf :focus-visible{outline:3px solid #fff;outline-offset:0;box-shadow:0 0 0 6px var(--ink)!important}
.gf-stage{position:absolute;inset:0}
.gf-title,.gf h2,.gf-main,.gf-num,.gf-ban,.gf-mode b{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800}
.gf-hud{position:absolute;inset:0;pointer-events:none}
.gf-bar{position:absolute;left:10px;right:10px;top:8px;display:flex;gap:8px;align-items:center}
.gf-tag{background:var(--cream);border-radius:9px;box-shadow:0 4px 0 var(--edge),0 7px 0 rgba(42,16,82,.2);min-height:38px;padding:4px 12px;display:flex;align-items:center;gap:7px;font-weight:700}
.gf-num{font-size:20px;font-variant-numeric:tabular-nums;line-height:1}
.gf-way{flex:1;position:relative;height:38px;max-width:520px;margin:0 auto;padding:0 16px}
.gf-way u{position:absolute;left:14px;right:14px;top:14px;height:10px;border-radius:5px;background:var(--cream)}
.gf-way i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:var(--org);width:100%;transform-origin:left}
.gf-way s{position:absolute;top:-5px;width:6px;height:20px;border-radius:3px;background:var(--vio);margin-left:-3px}
.gf-way em{position:absolute;top:-9px;width:28px;height:28px;margin-left:-14px;border-radius:50%;background:#ecc695;border:4px solid var(--org)}
.gf-lives{gap:4px}
.gf-lives svg{width:20px;height:20px;color:var(--org)}
.gf-lives svg.no{color:#cbb68c}
.gf-hint{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);background:var(--ink);color:#fff;font-weight:700;font-size:16px;border-radius:10px;padding:9px 16px;width:max-content;max-width:88%;text-align:center;transition:opacity .25s}
.gf-hint.off{opacity:0}
.gf-ban{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);color:#fff;font-size:clamp(32px,9cqw,60px);line-height:1;text-align:center;-webkit-text-stroke:9px var(--ink);paint-order:stroke fill;opacity:0;width:96%}
.gf-ban small{display:block;font-size:.42em;color:var(--gold);-webkit-text-stroke-width:7px;margin-top:.3em}
.gf-ban.go{animation:gf-ban 1.5s ease-out}
@keyframes gf-ban{0%{opacity:0;transform:translate(-50%,-50%) rotate(180deg) scale(.6)}16%{opacity:1;transform:translate(-50%,-50%) rotate(0) scale(1)}78%{opacity:1}100%{opacity:0;transform:translate(-50%,-90%)}}
.gf.up .gf-bar{top:8px}

.gf-screen{position:absolute;inset:0;display:flex;align-items:center;justify-content:flex-end;gap:14px;padding:18px 26px;pointer-events:none}
.gf-screen>*{pointer-events:auto}
.gf-title{position:absolute;left:4.5%;top:50%;transform:translateY(-56%);pointer-events:none;font-size:clamp(40px,8.6cqw,104px);line-height:.88;letter-spacing:-.035em;color:#fff;-webkit-text-stroke:.16em var(--ink);paint-order:stroke fill}
.gf-title span{display:block;width:max-content}
.gf-title span+span{color:var(--gold);transform-origin:50% 52%;animation:gf-turn 6s cubic-bezier(.6,-.3,.3,1.4) infinite}
@keyframes gf-turn{0%,30%{transform:rotate(0)}38%,62%{transform:rotate(180deg)}70%,100%{transform:rotate(360deg)}}
.gf-card{background:var(--cream);border-radius:16px;padding:16px;width:min(372px,100%);max-height:100%;box-shadow:0 8px 0 var(--edge),0 16px 0 rgba(42,16,82,.22);display:flex;flex-direction:column;gap:12px}
.gf-card h2{font-size:28px;line-height:1.02;letter-spacing:-.02em}
.gf-two{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.gf-mode{background:#fff;border-radius:11px;padding:10px 12px;text-align:left;min-height:78px;box-shadow:inset 0 0 0 2px var(--edge),0 4px 0 var(--edge);display:flex;flex-direction:column;gap:2px}
.gf-mode b{font-size:20px;line-height:1.1}
.gf-mode small{font-size:14px;line-height:1.25}
.gf-mode[aria-pressed=true]{background:#c9b3f5;box-shadow:inset 0 0 0 3px var(--vio),0 4px 0 var(--vio)}
.gf-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.gf-seg button{background:#fff;border-radius:10px;min-height:44px;font-weight:700;box-shadow:inset 0 0 0 2px var(--edge),0 3px 0 var(--edge)}
.gf-seg button[aria-pressed=true]{background:var(--vio);color:#fff;box-shadow:0 3px 0 var(--vio2)}
.gf-note{font-size:14px;margin-top:-3px!important}
.gf .gf-main{background:var(--org);color:#2a0d00!important;border-radius:12px;font:800 23px/1.1 "Bricolage Grotesque",system-ui,sans-serif;min-height:58px;padding:0 18px;box-shadow:0 6px 0 var(--org2);width:100%;margin-bottom:6px!important}
.gf-main:hover{background:#ff7f35}.gf-main:active{transform:translateY(4px);box-shadow:0 2px 0 var(--org2)}
.gf-row{display:flex;gap:9px}
.gf-quiet{flex:1;background:#fff;border-radius:10px;min-height:44px;padding:0 10px;font-weight:700!important;box-shadow:inset 0 0 0 2px var(--edge),0 3px 0 var(--edge);display:inline-flex;align-items:center;justify-content:center;gap:7px}
.gf-quiet:hover,.gf-seg button:not([aria-pressed=true]):hover,.gf-mode:not([aria-pressed=true]):hover{background:#f3ecff}
.gf.up .gf-screen{flex-direction:column;justify-content:flex-end;padding:14px 12px 18px}
.gf.up .gf-title{left:0;right:0;top:9%;transform:none;font-size:min(21cqw,12cqh);display:flex;flex-direction:column;align-items:center}
.gf.low .gf-screen{padding:8px 12px}
.gf.low .gf-card{gap:8px;padding:10px 12px;overflow:auto;touch-action:pan-y}
.gf.low .gf-mode{min-height:56px;padding:6px 10px}.gf.low .gf-main{min-height:48px}.gf.low .gf-note{display:none}

.gf-map{width:min(600px,100%)}
.gf-map header{display:flex;align-items:center;gap:10px}
.gf-map header h2{flex:1}
.gf-back{width:46px;flex:none!important;padding:0}
.gf-worlds{overflow:auto;touch-action:pan-y;display:flex;flex-direction:column;gap:14px;min-height:0;padding:2px 3px 8px}
.gf-world h3{font-size:18px;font-weight:800}
.gf-world p{font-size:14px;margin-bottom:8px}
.gf-lvs{display:grid;grid-template-columns:repeat(6,1fr);gap:8px 6px;border-radius:12px;padding:10px 8px 13px;background:var(--wb)}
.gf-lv{min-height:62px;border-radius:9px;background:var(--wl)!important;color:var(--wi)!important;font-weight:800!important;font-size:19px!important;box-shadow:0 4px 0 rgba(20,5,50,.42);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:2px}
.gf-lv:nth-child(even){background:var(--wd)!important;color:var(--we)!important}
.gf-lv:disabled{background:rgba(255,246,228,.55)!important;color:#5b4a78!important;box-shadow:none;cursor:default}
.gf-lv .gf-stars svg{width:13px;height:13px}
.gf-stars{display:flex;gap:2px}
.gf-stars svg{color:rgba(0,0,0,.28)}
.gf-lv:nth-child(even) .gf-stars svg{color:rgba(255,255,255,.34)}
.gf-stars svg.on{color:var(--gold)!important;stroke:#5b3500;stroke-width:1.6;paint-order:stroke}
.gf-end .gf-stars{justify-content:center;gap:10px}
.gf-end .gf-stars svg{width:54px;height:54px;color:#e4d3ac}
.gf-end .gf-stars svg.on{animation:gf-star .55s cubic-bezier(.3,1.8,.5,1) backwards}
.gf-end .gf-stars svg:nth-child(2){animation-delay:.16s}.gf-end .gf-stars svg:nth-child(3){animation-delay:.32s}
@keyframes gf-star{from{transform:rotate(180deg) scale(0)}}
.gf-facts{display:grid;grid-template-columns:22px 1fr auto;gap:6px 9px;font-weight:600;align-items:center}
.gf-facts svg{width:20px;height:20px;color:#5d8a00}.gf-facts svg.no{color:#a5532c}
.gf-facts b{font-variant-numeric:tabular-nums}
.gf-total{font-size:52px;text-align:center;line-height:1}
@media (max-width:420px){.gf-lvs{grid-template-columns:repeat(6,1fr);gap:8px 5px;padding:9px 6px 12px}}
@media (prefers-reduced-motion:reduce){.gf-title span+span,.gf-end .gf-stars svg.on{animation:none}.gf-title span+span{transform:rotate(180deg)}.gf-ban.go{animation-timing-function:step-end}}
`;
const D = {
  stern: 'M12 1.500 15.200 8.400 22.700 9.300 17.100 14.400 18.600 21.900 12 18.100 5.400 21.900 6.900 14.400 1.300 9.300 8.800 8.400Z',
  muetze: 'M3 14a9 9 0 0 1 17-4c.4 1 .6 2.500.6 4H23v3.500H3ZM10.500 3.500a1.500 1.500 0 1 1 3 0l-.5 1.500h-2Z',
  muenze: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 3.500a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13Zm0 3a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z',
  schloss: 'M6 10V7.500a6 6 0 0 1 12 0V10h2v12H4V10ZM9 10h6V7.500a3 3 0 0 0-6 0Z',
  zurueck: 'M14.500 3.500 17 6l-6 6 6 6-2.500 2.500L6 12Z',
  haken: 'M9.500 19.500 2.500 12.500 5.500 9.500l4 4L18.500 4.500l3 3Z',
  kreuz: 'M5.500 2.500 12 9l6.500-6.500 3 3L15 12l6.500 6.500-3 3L12 15l-6.500 6.500-3-3L9 12 2.500 5.500Z',
};
export const svg = (id, cls = '') => `<svg viewBox="0 0 24 24" width="24" height="24" class="${cls}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${D[id]}"/></svg>`;
