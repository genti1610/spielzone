// Dark stone, lit edges. --glow and --line come from the look of the course.
export const CSS = `
.gf{position:absolute;inset:0;overflow:hidden;font:500 16px/1.38 "Figtree",system-ui,sans-serif;color:var(--ink);user-select:none;-webkit-user-select:none;text-align:left;touch-action:none;background:#100e2a;
--ink:#f3effc;--soft:#c4bde0;--panel:#191636;--key:#2b2755;--key2:#37326a;--line:#b0a9ff;--gold:#ffc24d;--go:#cdc6ff;--go-ink:#17123a;--gst-go:var(--go);--gst-ink:var(--go-ink);--gst-panel:var(--panel)}
.gf *{box-sizing:border-box}
.gf [hidden]{display:none!important}
.gf p,.gf h2,.gf h3{margin:0}
.gf svg{display:block;flex:none}
.gf button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;letter-spacing:normal}
.gf :focus-visible{outline:3px solid #fff;outline-offset:2px}
.gf-stage{position:absolute;inset:0}
.gf-title,.gf h2,.gf-main,.gf-num,.gf-ban{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:700}
.gf-hud{position:absolute;inset:0;pointer-events:none}
.gf-bar{position:absolute;left:0;right:0;top:0;padding:12px max(20px,calc(12px + env(safe-area-inset-right,0px))) 0 max(20px,calc(12px + env(safe-area-inset-left,0px)));display:flex;gap:22px;align-items:center;height:56px}
.gf-tag{display:flex;align-items:center;gap:8px;font-weight:700;text-shadow:0 1px 8px #0a081c}
.gf-tag svg{color:var(--gold)}
.gf-num{font-size:26px;font-variant-numeric:tabular-nums;line-height:1}
.gf-tag:first-child .gf-num[data-s]{font-size:38px;letter-spacing:-.02em}
.gf-way{flex:1;position:relative;height:38px;max-width:560px;margin:0 auto}
.gf-way u{position:absolute;left:8px;right:8px;top:17px;height:4px;background:#59528f;text-decoration:none}
.gf-way i{position:absolute;left:0;top:0;bottom:0;background:var(--ink);width:100%;transform-origin:left}
.gf-way s{position:absolute;top:-6px;width:3px;height:16px;background:var(--gold);margin-left:-1px}
.gf-way em{position:absolute;top:-5px;width:14px;height:14px;margin-left:-7px;background:var(--ink);transform:rotate(45deg)}
.gf-lives{gap:7px}
.gf-lives svg{width:15px;height:15px;color:var(--ink)}
.gf-lives svg.no{color:#6a63a0;opacity:.75}
.gf-hint{position:absolute;left:50%;bottom:max(6%,calc(10px + env(safe-area-inset-bottom,0px)));transform:translateX(-50%);background:rgba(16,13,38,.88);font-weight:600;font-size:16px;border-radius:6px;padding:9px 16px;width:max-content;max-width:88%;text-align:center;transition:opacity .25s}
.gf-hint.off{opacity:0}
.gf-ban{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);font-size:clamp(34px,9cqw,68px);line-height:1;letter-spacing:-.035em;text-align:center;opacity:0;text-shadow:0 2px 24px #0a081c,0 0 3px #0a081c}
.gf-ban small{display:block;font:600 max(17px,.32em)/1.3 "Figtree",system-ui,sans-serif;letter-spacing:0;color:var(--ink);margin-top:.4em}
.gf-ban.go{animation:gf-ban 1.4s ease-out}
@keyframes gf-ban{0%{opacity:0}12%{opacity:1}72%{opacity:1}100%{opacity:0}}

.gf-screen{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:18px max(4.5%,calc(12px + env(safe-area-inset-right,0px))) max(18px,calc(10px + env(safe-area-inset-bottom,0px))) max(4.5%,calc(12px + env(safe-area-inset-left,0px)));background:linear-gradient(90deg,rgba(12,10,32,.36),rgba(12,10,32,.12) 55%,rgba(12,10,32,.5))}
.gf-title{font-size:clamp(48px,min(10.6cqw,21cqh),136px);line-height:.86;letter-spacing:-.055em;font-weight:800;text-shadow:0 2px 30px rgba(10,8,28,.7)}
.gf-title span{display:block;width:max-content}
.gf-title span+span{color:var(--line);transform:rotate(180deg);transform-origin:50% 53%}
.gf-card{background:var(--panel);border-radius:8px;padding:20px;width:min(384px,100%);max-height:100%;display:flex;flex-direction:column;gap:12px;box-shadow:0 0 0 1px #3d3775,0 24px 60px rgba(5,4,18,.6)}
.gf-screen>.gf-map,.gf-screen>.gf-end{margin:auto}
.gf-card h2{font-size:34px;line-height:1.02;letter-spacing:-.03em}
.gf .gf-main{background:var(--go);color:var(--go-ink);border-radius:5px;font:700 25px/1.1 "Bricolage Grotesque",system-ui,sans-serif;min-height:66px;padding:0 18px;width:100%;transition:background .15s}
.gf-main:hover{background:#fff}.gf-main:active{transform:translateY(1px)}
.gf-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:3px;background:#100e28;border-radius:6px;padding:3px}
.gf-seg button{background:none;border-radius:4px;min-height:44px;font-weight:600;color:var(--soft)}
.gf-seg button:not([aria-pressed=true]):hover{color:#fff}
.gf-seg button[aria-pressed=true]{background:#4a4390;color:#fff}
.gf-note{font-size:15px;color:var(--soft);min-height:1.38em}
.gf-row{display:flex;gap:8px}
.gf .gf-quiet{flex:1;background:var(--key);border-radius:5px;min-height:46px;padding:0 10px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.gf .gf-quiet:hover{background:var(--key2)}
.gf.up .gf-screen{flex-direction:column;justify-content:space-between;padding:9cqh max(14px,env(safe-area-inset-right,0px)) max(16px,calc(10px + env(safe-area-inset-bottom,0px))) max(14px,env(safe-area-inset-left,0px));background:linear-gradient(rgba(12,10,32,.5),rgba(12,10,32,.05) 45%,rgba(12,10,32,.6))}
.gf.up .gf-title{font-size:min(23cqw,13cqh);display:flex;flex-direction:column;align-items:center}
.gf.up .gf-bar{padding:10px max(14px,env(safe-area-inset-right,0px)) 0 max(14px,env(safe-area-inset-left,0px));gap:14px}.gf.up .gf-num{font-size:22px}
.gf.up .gf-screen:has(.gf-map),.gf.up .gf-screen:has(.gf-end){padding:14px max(12px,env(safe-area-inset-right,0px)) max(14px,calc(10px + env(safe-area-inset-bottom,0px))) max(12px,env(safe-area-inset-left,0px))}
.gf.low .gf-screen{padding:8px max(4%,calc(12px + env(safe-area-inset-right,0px))) max(8px,calc(6px + env(safe-area-inset-bottom,0px))) max(4%,calc(12px + env(safe-area-inset-left,0px)))}
.gf.low .gf-card{gap:8px;padding:12px 14px;overflow:auto;touch-action:pan-y}
.gf.low .gf-main{min-height:50px;font-size:21px}.gf.low .gf-note{display:none}.gf.low .gf-card h2{font-size:27px}
.gf.low .gf-bar{padding-top:4px;height:44px}

.gf-map{width:min(640px,100%)}
.gf-map header{display:flex;align-items:center;gap:12px}
.gf-map header h2{flex:1}
.gf-map header b{font-weight:600;color:var(--soft)}
.gf .gf-back{width:46px;flex:none;padding:0}
.gf-worlds{overflow:auto;touch-action:pan-y;display:flex;flex-direction:column;gap:20px;min-height:0;padding:3px 3px 6px;scrollbar-color:#4a4390 transparent}
.gf-world h3{font-size:18px;font-weight:700;color:var(--wl)}
.gf-world p{font-size:14px;margin-bottom:9px;color:var(--soft)}
.gf-lvs{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}
.gf .gf-lv{min-height:62px;border-radius:4px;background:var(--wb);color:#fff;font:700 20px/1 "Bricolage Grotesque",system-ui,sans-serif;box-shadow:inset 0 -3px 0 var(--wl);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:2px}
.gf .gf-lv:not(:disabled):hover{filter:brightness(1.25)}
.gf .gf-lv:disabled{background:#221f42;color:#8f88b8;box-shadow:none;cursor:default}
.gf-stars{display:flex;gap:3px}
.gf-stars svg{color:#0d0b22}
.gf-lv .gf-stars svg{width:12px;height:12px}
.gf-stars svg.on{color:var(--gold)}
.gf-end .gf-stars{gap:10px}
.gf-end .gf-stars svg{width:46px;height:46px;color:#37326a}
.gf-end .gf-stars svg.on{color:var(--gold);animation:gf-star .4s ease-out backwards}
.gf-end .gf-stars svg:nth-child(2){animation-delay:.14s}.gf-end .gf-stars svg:nth-child(3){animation-delay:.28s}
@keyframes gf-star{from{opacity:0;transform:translateY(-14px)}}
.gf-facts{display:grid;grid-template-columns:20px 1fr auto;gap:8px 10px;font-weight:500;align-items:center;margin:4px 0}
.gf-facts svg{width:18px;height:18px;color:var(--gold)}.gf-facts svg.no{color:#8f88b8}
.gf-facts b{font-variant-numeric:tabular-nums}
.gf-total{font-size:76px;line-height:.95;letter-spacing:-.04em}
@media (prefers-reduced-motion:reduce){.gf-end .gf-stars svg.on{animation:none}.gf-ban.go{animation-timing-function:step-end}}
`;
const D = {
  stern: 'M12 .8 15 9 23.2 12 15 15 12 23.2 9 15 .8 12 9 9Z',
  leben: 'M12 1 21 12 12 23 3 12Z',
  muenze: 'M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21Zm0 3a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15Zm0 2.500 3.200 5-3.200 5-3.200-5Z',
  schloss: 'M6 10V7.500a6 6 0 0 1 12 0V10h2v12H4V10ZM9 10h6V7.500a3 3 0 0 0-6 0Z',
  zurueck: 'M14.500 3.500 17 6l-6 6 6 6-2.500 2.500L6 12Z',
  haken: 'M9.500 19.500 2.500 12.500 5.500 9.500l4 4L18.500 4.500l3 3Z',
  kreuz: 'M5.500 2.500 12 9l6.500-6.500 3 3L15 12l6.500 6.500-3 3L12 15l-6.500 6.500-3-3L9 12 2.500 5.500Z',
};
export const svg = (id, cls = '') => `<svg viewBox="0 0 24 24" width="24" height="24" class="${cls}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${D[id]}"/></svg>`;
