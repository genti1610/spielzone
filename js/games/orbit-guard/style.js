export const CSS = `
.og{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);user-select:none;-webkit-user-select:none;text-align:left;touch-action:none;background:#1c3aa0;
--ink:#141d55;--paper:#fff4dc;--fold:#e9d5a8;--yel:#ffd91f;--yel2:#c99500;--red:#d8321a;--lila:#6a35bd}
.og *{box-sizing:border-box}
.og [hidden]{display:none!important}
.og p,.og h2,.og h3{margin:0}
.og svg{display:block;flex:none}
.og button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;letter-spacing:normal}
.og :focus-visible{outline:3px dashed var(--red);outline-offset:3px}
.og-stage{position:absolute;inset:0}
.og h2,.og .og-main,.og-num,.og-ban,.og-mode b,.og-pop,.og-title,.og-pick b{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800}
.og-hud{position:absolute;inset:0;pointer-events:none}
.og-tag{position:absolute;background:var(--paper);padding:7px 14px 8px;clip-path:polygon(0 4%,3% 0,97% 3%,100% 8%,99% 94%,96% 100%,2% 97%,0 90%)}
.og-score{left:10px;top:9px;min-width:88px}
.og-num{font-size:23px;line-height:1.05;font-variant-numeric:tabular-nums;display:block}
.og-score small{font-size:13px;font-weight:700;color:var(--lila);display:block;min-height:17px}
.og-mid{left:50%;top:9px;transform:translateX(-50%);text-align:center;max-width:44%;min-width:120px}
.og-mid b{display:block;font-size:15px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.og-mid small{font-size:13px}
.og-hp{height:10px;background:#e2cfa4;margin-top:5px;width:150px;max-width:100%}
.og-hp i{display:block;height:100%;background:var(--red);transform-origin:left;transition:transform .15s}
.og-sleep{right:10px;top:9px;display:flex;gap:3px;min-height:44px;align-items:center}
.og-sleep svg{width:19px;height:19px;color:#e0a800}
.og-sleep svg.no{color:#d9c89f}
.og-sleep b{font-size:19px}
.og-tip{position:absolute;left:50%;top:78px;transform:translateX(-50%) rotate(-1deg);background:var(--yel);font-weight:700;padding:8px 16px;width:max-content;max-width:90%;text-align:center;transition:opacity .25s;clip-path:polygon(0 0,100% 6%,98.500% 50%,100% 100%,0 95%,1.500% 48%)}
.og-tip.off{opacity:0}
.og-pop{position:absolute;left:0;top:0;font-size:21px;color:#fff;-webkit-text-stroke:5px var(--ink);paint-order:stroke fill;white-space:nowrap;opacity:0}
.og-pop.go{animation:og-pop .85s ease-out}
.og-pop.big{color:var(--yel);font-size:27px}
@keyframes og-pop{0%{opacity:0;transform:translate(-50%,-20%) scale(.5) rotate(-8deg)}15%{opacity:1;transform:translate(-50%,-60%) scale(1.1) rotate(-3deg)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-170%) rotate(3deg)}}
.og-ban{position:absolute;left:50%;top:27%;transform:translate(-50%,-50%);color:var(--yel);font-size:clamp(32px,9cqw,58px);line-height:1.02;text-align:center;-webkit-text-stroke:9px var(--ink);paint-order:stroke fill;opacity:0;width:96%}
.og-ban small{display:block;font-size:.42em;color:#fff;-webkit-text-stroke-width:6px;margin-top:.25em}
.og-ban.go{animation:og-ban 1.9s ease-in-out}
@keyframes og-ban{0%{transform:translate(-50%,-260%) rotate(5deg);opacity:1}22%{transform:translate(-50%,-40%) rotate(-2deg);opacity:1}32%,76%{transform:translate(-50%,-50%) rotate(0);opacity:1}100%{transform:translate(-50%,-280%) rotate(-3deg);opacity:0}}
.og-dream{position:absolute;pointer-events:auto;width:92px;height:92px;border-radius:50%!important;background:conic-gradient(var(--lila) var(--e,0%),#c9bcdf 0);display:grid;place-items:center;padding:0;left:26px;bottom:26px}
.og-dream span{width:74px;height:74px;border-radius:50%;background:var(--paper);display:grid;place-items:center;align-content:center;font-size:13px;font-weight:700;line-height:1;gap:3px;color:#5a5477}
.og-dream svg{width:30px;height:30px}
.og-dream.full span{background:var(--yel);color:var(--ink);animation:og-wob 1s ease-in-out infinite}
@keyframes og-wob{50%{transform:scale(1.07) rotate(5deg)}}
.og-dial{position:absolute;pointer-events:none;right:24px;bottom:20px;width:158px;height:158px;border-radius:50%;background:repeating-conic-gradient(#e9d5a8 0 7.5deg,#dcc48f 0 15deg);display:none}
.og-dial::before{content:"";position:absolute;inset:16px;border-radius:50%;background:var(--paper)}
.og-dial i{position:absolute;inset:0;transform:rotate(var(--a,0deg))}
.og-dial i::before{content:"";position:absolute;right:-6px;top:50%;width:62px;height:62px;margin-top:-31px;border-radius:50%;background:var(--red);border:6px solid var(--paper)}
.og-dial em{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:13px}
.og.touch .og-dial{display:block}
.og.up .og-dial{right:26px;bottom:22px}.og.up .og-dream{left:32px;bottom:52px}
.og.low .og-dial{width:136px;height:136px;right:16px;bottom:14px}.og.low .og-dream{left:16px;bottom:16px;width:78px;height:78px}.og.low .og-dream span{width:62px;height:62px;font-size:12px}
.og.low .og-tip{top:62px}
.og.up .og-sleep{padding:7px 10px 8px;gap:2px}.og.up .og-sleep svg{width:16px;height:16px}.og.up .og-mid{max-width:37%}.og.up .og-score{min-width:76px;padding:7px 11px 8px}.og.up .og-score small{font-size:12px}

.og-screen{position:absolute;inset:0;display:flex;align-items:center;justify-content:flex-end;padding:18px 26px;pointer-events:none}
.og-screen>*{pointer-events:auto}
.og-title{position:absolute;left:0;top:0;right:404px;display:flex;justify-content:center;gap:3px;pointer-events:none;font-size:clamp(26px,5cqw,60px)}
.og-title i{position:relative;font-style:normal;line-height:1;width:1.08em;text-align:center;padding:.13em 0 .17em;margin-top:calc(var(--h)*1em);background:var(--c);color:var(--t);transform-origin:50% calc(var(--h)*-1em);animation:og-swing 3.4s ease-in-out infinite;animation-delay:var(--d);clip-path:none}
.og-title i::before{content:"";position:absolute;left:50%;bottom:100%;width:2px;height:6em;background:#dfe5ff}
.og-title i.gap{background:none;width:.3em}.og-title i.gap::before{display:none}
@keyframes og-swing{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.og-card{background:var(--paper);padding:20px 18px 22px;width:min(372px,100%);max-height:100%;display:flex;flex-direction:column;gap:12px;clip-path:polygon(0 1%,12% 0,30% .8%,52% 0,76% .9%,100% 0,99.300% 22%,100% 48%,99.200% 75%,100% 99%,82% 100%,60% 99.200%,38% 100%,16% 99.100%,0 100%,.7% 70%,0 42%,.8% 20%)}
.og-card h2{font-size:28px;line-height:1.04;letter-spacing:-.015em}
.og-two{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.og-mode{background:#fff;padding:10px 12px 12px;text-align:left;min-height:80px;display:flex;flex-direction:column;gap:2px;border-bottom:5px solid var(--fold)!important}
.og-mode b{font-size:20px;line-height:1.1}
.og-mode small{font-size:14px;line-height:1.25}
.og-mode[aria-pressed=true]{background:#cdd9ff;border-bottom-color:#3654c4!important;box-shadow:inset 0 0 0 3px #3654c4}
.og-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.og-seg button{background:#fff;min-height:44px;font-weight:700;border-bottom:4px solid var(--fold)}
.og-seg button[aria-pressed=true]{background:#2a45b0;color:#fff;border-bottom-color:var(--ink)}
.og-note{font-size:14px}
.og .og-main{background:var(--yel);font-size:23px;line-height:1.1;min-height:60px;padding:0 18px;width:100%;border-bottom:7px solid var(--yel2)}
.og .og-main:hover{background:#ffe34f}.og .og-main:active{transform:translateY(3px);border-bottom-width:4px}
.og-row{display:flex;gap:9px}
.og-quiet{flex:1;background:#fff;min-height:44px;padding:0 10px;font-weight:700!important;font-size:14.500px!important;white-space:nowrap;border-bottom:4px solid var(--fold)!important;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.og-quiet:hover,.og-mode:not([aria-pressed=true]):hover,.og-seg button:not([aria-pressed=true]):hover{background:#eef2ff}
.og.up .og-screen{align-items:flex-end;justify-content:center;padding:14px 12px 16px}
.og.up .og-title{right:0;flex-wrap:nowrap;font-size:min(7.5cqw,40px);gap:2px}
.og.low .og-screen{padding:8px 10px}.og.low .og-card{padding:12px 14px;gap:8px;overflow:auto;touch-action:pan-y}.og.low .og-note{display:none}.og.low .og-mode{min-height:56px;padding:6px 10px}.og.low .og-main{min-height:48px}
.og.low .og-title{font-size:3.8cqw}

.og-map{width:min(440px,100%)}
.og-map header{display:flex;align-items:center;gap:10px}
.og-map header h2{flex:1}
.og-back{width:46px;flex:none!important;padding:0}
.og-list{overflow:auto;touch-action:pan-y;min-height:0;display:flex;flex-direction:column;gap:12px;padding-bottom:6px}
.og-list h3{font-size:17px;font-weight:800;margin-bottom:6px}
.og-ns{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;padding:10px;background:var(--sky)}
.og-n{background:var(--yel);min-height:62px;font-weight:800!important;font-size:19px!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:2px;border-radius:50%/46%!important}
.og-n.boss{background:#ff9a4a;border-radius:4px!important}
.og-n:disabled{background:rgba(255,244,220,.3);color:#fff;cursor:default}
.og-stars{display:flex;gap:2px}
.og-stars svg{width:13px;height:13px;color:rgba(20,29,85,.28)}
.og-stars svg.on{color:var(--red)}
.og-end .og-stars{justify-content:center;gap:10px}
.og-end .og-stars svg{width:54px;height:54px;color:#e4d3ac}
.og-end .og-stars svg.on{color:#f0b400;animation:og-star .7s cubic-bezier(.3,1.7,.5,1) backwards}
.og-end .og-stars svg:nth-child(2){animation-delay:.18s}.og-end .og-stars svg:nth-child(3){animation-delay:.36s}
@keyframes og-star{from{transform:translateY(-300px)}}
.og-facts{display:grid;grid-template-columns:1fr auto;gap:5px 12px;font-weight:600}
.og-facts b{font-variant-numeric:tabular-nums;text-align:right}
.og-total{font-size:48px;text-align:center;line-height:1}
.og-pickcard{width:min(400px,100%)}
.og-pick{display:grid;grid-template-columns:50px 1fr;gap:12px;align-items:center;text-align:left;background:#fff;padding:9px 12px 10px;min-height:76px;border-bottom:5px solid var(--fold)!important}
.og-pick:hover,.og-pick:focus-visible{background:#fff0a8;border-bottom-color:var(--yel2)!important}
.og-pick span{width:50px;height:50px;background:#2a45b0;color:var(--yel);display:grid;place-items:center;border-radius:50%}
.og-pick b{display:block;font-size:18px;line-height:1.15}
.og-pick small{font-size:14.500px;line-height:1.3;display:block}
@media (prefers-reduced-motion:reduce){.og-title i,.og-dream.full span,.og-end .og-stars svg.on{animation:none}.og-ban.go,.og-pop.go{animation-timing-function:step-end}}
`;
const D = {
  mond: 'M14.500 2A10 10 0 1 0 22 15.500 8.500 8.500 0 0 1 14.500 2Z',
  stern: 'M12 1.500 15.200 8.400 22.700 9.300 17.100 14.400 18.600 21.900 12 18.100 5.400 21.900 6.900 14.400 1.300 9.300 8.800 8.400Z',
  schloss: 'M6 10V7.500a6 6 0 0 1 12 0V10h2v12H4V10ZM9 10h6V7.500a3 3 0 0 0-6 0Z',
  zurueck: 'M14.500 3.500 17 6l-6 6 6 6-2.500 2.500L6 12Z',
  welle: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 2.600a8.400 8.400 0 1 1 0 16.800 8.400 8.400 0 0 1 0-16.800ZM12 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11Zm0 2.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  breit: 'M2 16C5 7 19 7 22 16l-3 1.500C17 11.500 7 11.500 5 17.500ZM0 9l4-4v3h16V5l4 4-1 1H1Z',
  wucht: 'M2 9h9V4l11 8-11 8v-5H2Z',
  mitte: 'M12 4C6 4 2 9 .500 12 2 15 6 20 12 20s10-5 11.500-8C22 9 18 4 12 4Zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  drei: 'M11 22V12L4 7l1.500 5L0 5.500 7.500 3 5 5.500l6 4V5H8l4-5 4 5h-3v4.500l6-4L16.500 3 24 5.500 18.500 12 20 7l-7 5v10Z',
  sucher: 'M11 0h2v4a8 8 0 0 1 7 7h4v2h-4a8 8 0 0 1-7 7v4h-2v-4a8 8 0 0 1-7-7H0v-2h4a8 8 0 0 1 7-7Zm1 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11Zm0 3.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  pfanne: 'M9 1a8 8 0 0 1 6.500 12.700l7.500 7.500-2 2-7.500-7.500A8 8 0 1 1 9 1Zm0 3a5 5 0 1 0 0 10A5 5 0 0 0 9 4Z',
  bruder: 'M7 1a4 4 0 0 1 2.500 7.100L12 19H2L4.500 8.100A4 4 0 0 1 7 1Zm11 7a3 3 0 0 1 1.900 5.400L22 21h-8l2.100-7.600A3 3 0 0 1 18 8Z',
  traum: 'M3 3h9v3L7 12h5v3H3v-3l5-6H3ZM14 11h7v2.500L17 18.500h4V21h-7v-2.500l4-5h-4Z',
  decke: 'M2 4h20v13l-3-2-3 2-3-2-3 2-3-2-3 2-2-1.500ZM4 6v3h3V6Zm6 0v3h4V6Zm7 0v3h3V6Z',
  honig: 'M7 2h10v3H7ZM5 6.500h14l2 5V19a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7.500ZM12 10c-2 2.500-3 4-3 5.500a3 3 0 0 0 6 0c0-1.500-1-3-3-5.500Z',
  kakao: 'M2 8h15v2h2a4 4 0 0 1 0 8h-2.500A6 6 0 0 1 11 22H8a6 6 0 0 1-6-6Zm15 4.500v3h2a1.500 1.500 0 0 0 0-3ZM5 1h2c-1 2 1 3 0 5.500H5C6 4 4 3.500 5 1Zm6 0h2c-1 2 1 3 0 5.500h-2C12 4 10 3.500 11 1Z',
  hirte: 'M12 2c2 0 3 1 3.500 2 2-.500 4 1 3.500 3 2 .500 2.500 3 1 4.500 1 2-.500 4-2.500 4V21H15v-4.500H9V21H6.500v-5.500c-2 0-3.500-2-2.500-4C2.500 10 3 7.500 5 7c-.500-2 1.500-3.500 3.500-3C9 3 10 2 12 2Z',
};
D.wellen = D.welle;
export const svg = (id, cls = '') => `<svg viewBox="0 0 24 24" width="28" height="28" class="${cls}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${D[id] || D.stern}"/></svg>`;
