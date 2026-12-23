export const CSS = `
.cd{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);user-select:none;-webkit-user-select:none;text-align:left;touch-action:none;background:#ee4128;
--ink:#16285c;--cream:#fff3e0;--wood:#d9995a;--wood2:#9c5f2a;--mint:#8fe6bf;--mint2:#1b7f62;--sun:#ffb321;--tom:#c92a14}
.cd *{box-sizing:border-box}
.cd [hidden]{display:none!important}
.cd p,.cd h2,.cd h3{margin:0}
.cd svg{display:block;flex:none}
.cd button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;letter-spacing:normal}
.cd :focus-visible{outline:4px solid var(--ink);outline-offset:3px}
.cd-stage{position:absolute;inset:0}
.cd h2,.cd .cd-main,.cd-num,.cd-ban,.cd-mode b,.cd-title,.cd-riv b{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800}
.cd-hud{position:absolute;inset:0;pointer-events:none}
.cd-board{position:absolute;left:50%;top:9px;transform:translateX(-50%);display:flex;align-items:center;background:var(--cream);border-radius:14px;border:5px solid var(--wood);box-shadow:0 5px 0 var(--wood2);max-width:calc(100% - 20px)}
.cd-side{display:flex;align-items:center;gap:8px;padding:3px 10px;font-weight:700;min-width:0}
.cd-side span{max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cd-side svg{width:34px;height:40px;margin:-3px 0}
.cd-side:last-child{flex-direction:row-reverse}
.cd-num{font-size:31px;line-height:1;min-width:1.15em;text-align:center;font-variant-numeric:tabular-nums}
.cd-num.pop{animation:cd-pop .5s cubic-bezier(.3,1.9,.5,1)}
@keyframes cd-pop{from{transform:scale(2)}}
.cd-sep{width:4px;align-self:stretch;background:var(--wood)}
.cd-hint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:var(--ink);color:#fff;font-weight:700;border-radius:999px;padding:8px 18px;width:max-content;max-width:92%;text-align:center;transition:opacity .25s}
.cd-hint.off{opacity:0}
.cd-quit{position:absolute;pointer-events:auto;left:10px;top:12px;background:var(--cream)!important;border-radius:12px;min-height:44px;padding:0 14px;font-weight:700!important;box-shadow:0 4px 0 var(--wood2)}
.cd.up .cd-quit{top:auto;bottom:12px}
.cd-lives{position:absolute;right:12px;top:12px;display:flex;gap:4px;background:var(--cream);border-radius:12px;padding:8px 11px;min-height:44px;align-items:center;box-shadow:0 4px 0 var(--wood2)}
.cd-lives i{width:17px;height:17px;border-radius:50%;background:var(--sun);border:3px solid var(--ink)}
.cd-lives i.no{background:none;border-color:#d7bd97}
.cd.up .cd-lives{top:auto;bottom:12px}
.cd.up .cd-hint{left:auto;right:10px;transform:none;max-width:calc(100% - 100px);font-size:14px;padding:7px 14px;border-radius:14px}
.cd.up.run .cd-hint{bottom:64px}
.cd-ban{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);color:#fff;font-size:clamp(38px,11cqw,84px);line-height:1;text-align:center;-webkit-text-stroke:11px var(--ink);paint-order:stroke fill;opacity:0;width:96%}
.cd-ban small{display:block;font-size:.36em;color:var(--sun);-webkit-text-stroke-width:7px;margin-top:.3em}
.cd-ban.go{animation:cd-ban 1.5s ease-out}
@keyframes cd-ban{0%{opacity:0;transform:translate(-90%,-50%) skewX(-14deg)}14%{opacity:1;transform:translate(-50%,-50%)}80%{opacity:1;transform:translate(-50%,-50%)}100%{opacity:0;transform:translate(-10%,-50%) skewX(-14deg)}}

.cd-screen{position:absolute;inset:0;display:flex;align-items:center;justify-content:flex-end;padding:18px 26px;pointer-events:none}
.cd-screen>*{pointer-events:auto}
.cd-title{position:absolute;left:3%;right:424px;top:7%;text-align:center;pointer-events:none;color:var(--cream);font-size:clamp(38px,8.200cqw,100px);line-height:.86;letter-spacing:-.04em;text-shadow:0 .045em 0 var(--ink),0 .09em 0 var(--ink)}
.cd-title span{display:inline-block}.cd-title span:first-child{transform:rotate(-4deg);color:var(--sun)}.cd-title span:last-child{transform:rotate(3deg);margin-left:.18em}
.cd-card{background:var(--cream);border:8px solid var(--wood);border-radius:20px;padding:15px;width:min(386px,100%);max-height:100%;box-shadow:0 9px 0 var(--wood2);display:flex;flex-direction:column;gap:12px}
.cd-card h2{font-size:28px;line-height:1.03;letter-spacing:-.02em}
.cd-three{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.cd-mode{background:#fff;border-radius:12px;padding:9px 9px 11px;text-align:left;min-height:86px;display:flex;flex-direction:column;gap:2px;box-shadow:inset 0 0 0 2px #ecd3ad}
.cd-mode b{font-size:18px;line-height:1.1}
.cd-mode small{font-size:13px;line-height:1.25}
.cd-mode[aria-pressed=true]{background:var(--mint);box-shadow:inset 0 0 0 4px var(--mint2)}
.cd-seg{display:grid;grid-template-columns:repeat(3,1fr);background:#fff;border-radius:12px;box-shadow:inset 0 0 0 2px #ecd3ad;padding:4px}
.cd-seg button{background:none;border-radius:9px;min-height:44px;font-weight:700}
.cd-seg button[aria-pressed=true]{background:var(--ink);color:#fff}
.cd-note{font-size:14px}
.cd-next{display:flex;align-items:center;gap:12px}
.cd-next svg{width:56px;height:66px;margin:-6px 0}
.cd-next b{display:block;font-size:17px;line-height:1.2}
.cd-next small{font-size:14px;line-height:1.25;display:block}
.cd .cd-main{background:var(--sun);border-radius:14px;font-size:23px;line-height:1.1;min-height:60px;padding:0 16px;width:100%;box-shadow:inset 0 -6px 0 #d98500}
.cd .cd-main:hover{background:#ffc247}.cd .cd-main:active{box-shadow:inset 0 -2px 0 #d98500;transform:translateY(2px)}
.cd-row{display:flex;gap:9px}
.cd-quiet{flex:1;background:#fff;border-radius:12px;min-height:46px;padding:0 10px;font-weight:700!important;font-size:14.500px!important;white-space:nowrap;box-shadow:inset 0 0 0 2px #ecd3ad;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.cd-quiet:hover,.cd-mode:not([aria-pressed=true]):hover{background:#e4faf0}
.cd.up .cd-screen{align-items:flex-end;justify-content:center;padding:14px 12px 16px}
.cd.up .cd-title{right:3%;top:3.500%;font-size:min(17cqw,10cqh)}
.cd.low .cd-screen{padding:6px 10px}.cd.low .cd-card{padding:9px 11px;gap:8px;border-width:6px;overflow:auto;touch-action:pan-y}.cd.low .cd-note{display:none}.cd.low .cd-mode{min-height:58px;padding:6px 8px}.cd.low .cd-main{min-height:48px}
.cd.low .cd-title{font-size:7cqw;right:410px}

.cd-map{width:min(460px,100%)}
.cd-map header{display:flex;align-items:center;gap:10px}
.cd-map header h2{flex:1}
.cd-back{width:46px;flex:none!important;padding:0}
.cd-list{overflow:auto;touch-action:pan-y;min-height:0;display:flex;flex-direction:column;gap:8px;padding:2px}
.cd-riv{display:grid;grid-template-columns:44px 1fr auto;gap:12px;align-items:center;text-align:left;background:#fff;border-radius:12px;padding:6px 12px 6px 8px;min-height:62px;box-shadow:inset 0 0 0 2px #ecd3ad}
.cd-riv:not(:disabled):hover{background:#e4faf0}
.cd-riv svg.pawn{width:44px;height:52px}
.cd-riv b{font-size:17px;line-height:1.15;display:block}
.cd-riv small{font-size:13.500px;line-height:1.25;display:block}
.cd-riv:disabled{background:#f3e2c6;color:#6c5b52;cursor:default}
.cd-riv:disabled svg.pawn{filter:brightness(0) opacity(.28)}
.cd-stars{display:flex;gap:2px;color:#dfcaa5}
.cd-stars svg{width:18px;height:18px}
.cd-stars .on{color:#e59400}
.cd-end .cd-stars{justify-content:center;gap:8px}
.cd-end .cd-stars svg{width:54px;height:54px}
.cd-end .cd-stars .on{animation:cd-star .5s cubic-bezier(.3,1.9,.5,1) backwards}
.cd-end .cd-stars svg:nth-child(2){animation-delay:.16s}.cd-end .cd-stars svg:nth-child(3){animation-delay:.32s}
@keyframes cd-star{from{transform:scale(0) rotate(-120deg)}}
.cd-total{font-size:58px;text-align:center;line-height:1}
.cd-facts{display:grid;grid-template-columns:1fr auto;gap:5px 12px;font-weight:600}
.cd-facts b{text-align:right;font-variant-numeric:tabular-nums}
@media (max-width:420px){.cd-side span{max-width:92px}}
@media (prefers-reduced-motion:reduce){.cd-num.pop,.cd-end .cd-stars .on{animation:none}.cd-ban.go{animation-timing-function:step-end}}
`;
const D = {
  stern: 'M12 1.500 15.200 8.400 22.700 9.300 17.100 14.400 18.600 21.900 12 18.100 5.400 21.900 6.900 14.400 1.300 9.300 8.800 8.400Z',
  schloss: 'M6 10V7.500a6 6 0 0 1 12 0V10h2v12H4V10ZM9 10h6V7.500a3 3 0 0 0-6 0Z',
  zurueck: 'M14.500 3.500 17 6l-6 6 6 6-2.500 2.500L6 12Z',
};
export const svg = (id, cls = '') => `<svg viewBox="0 0 24 24" width="24" height="24" class="${cls}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${D[id]}"/></svg>`;
export const pawn = (col, band) => `<svg class="pawn" viewBox="0 0 48 56" aria-hidden="true"><path fill="${col}" d="M17 27h14c0 9 13 10 14 20H3c1-10 14-11 14-20Z"/><rect x="2" y="46" width="44" height="6" rx="3" fill="#fff3e0" stroke="#16285c" stroke-width="1"/><circle cx="24" cy="18" r="13.500" fill="${col}"/><path fill="${band}" d="M11.500 9.500c7-4 18-4 25 0l1.300 4.500c-8-4-19.600-4-27.600 0Z"/><circle cx="18.500" cy="19" r="4.800" fill="#fff"/><circle cx="29.500" cy="19" r="4.800" fill="#fff"/><circle cx="19.600" cy="19.500" r="2.300" fill="#14100e"/><circle cx="28.400" cy="19.500" r="2.300" fill="#14100e"/><path d="M20 26.500q4 3 8 0" fill="none" stroke="#14100e" stroke-width="1.800" stroke-linecap="round"/></svg>`;
