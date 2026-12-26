// Icons and layout of the arena games. Each game brings its own tones through custom properties.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
export const ICON = {
  menu: icon('<path d="M4 7.500h16M4 16.500h16" stroke="currentColor" stroke-width="2.200" stroke-linecap="square"/>'),
  boost: icon('<path d="M4 18 12 10l8 8M4 11.500l8-8 8 8" fill="none" stroke="currentColor" stroke-width="2.600"/>'),
  split: icon('<circle cx="7" cy="12" r="4.600" fill="currentColor"/><circle cx="17.500" cy="12" r="4.600" fill="none" stroke="currentColor" stroke-width="2.200"/>'),
  feed: icon('<circle cx="8" cy="15.500" r="5.500" fill="currentColor"/><circle cx="18.500" cy="5.500" r="2.300" fill="currentColor"/><path d="m13 10.500 2.500-2.500" stroke="currentColor" stroke-width="2"/>'),
};

export const BASE_CSS = `
.ar{position:absolute;inset:0;overflow:hidden;outline:none;font-family:Figtree,system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);-webkit-user-select:none;user-select:none;touch-action:none;background:var(--ground);text-align:left}
.ar *{box-sizing:border-box}
.ar h1,.ar h2,.ar p,.ar ul,.ar ol,.ar dl,.ar dd{margin:0;padding:0;list-style:none}
.ar h1,.ar h2,.ar-go,.ar-me b,.ar-toast b,.ar-stats dd{font-family:"Bricolage Grotesque",Figtree,system-ui,sans-serif}
.ar button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;border:0;margin:0;padding:0;background:none}
.ar button:focus-visible,.ar input:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.ar svg{width:1em;height:1em;display:block}
.ar [hidden]{display:none!important}
.ar-stage,.ar-stage .ar-canvas{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;display:block}
.ar-hud,.ar-toast,.ar-hint{pointer-events:none}
.ar-hud{position:absolute;inset:0;z-index:2;--e:max(16px,calc(env(safe-area-inset-left,0px) + 8px));--er:max(12px,calc(env(safe-area-inset-right,0px) + 8px));--eb:max(16px,calc(env(safe-area-inset-bottom,0px) + 6px))}
.ar-left{position:absolute;left:var(--e);top:14px;display:flex;align-items:flex-start;gap:14px;text-shadow:0 1px 3px var(--ground),0 0 10px var(--ground)}
.ar-menu{pointer-events:auto;width:44px;height:44px;display:grid;place-items:center;font-size:22px;background:var(--plate)!important;border-radius:3px}
.ar-me b{display:block;font-size:44px;line-height:.92;font-weight:700;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
.ar-me span{display:block;margin-top:5px;font-size:14px;font-weight:600}
.ar-right{position:absolute;right:var(--er);top:12px;width:222px;padding:9px 12px;background:var(--plate);border-radius:3px;text-shadow:0 1px 3px var(--ground),0 0 8px var(--ground)}
.ar-board{font-size:14px;font-weight:600;width:100%}
.ar-board li{display:flex;align-items:baseline;gap:8px;padding:2px 0;color:var(--dim)}
.ar-board li:first-child{color:var(--ink);font-size:16px}
.ar-board b{width:1.5em;text-align:right;font-weight:600;opacity:.75}
.ar-board span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-board em{font-style:normal;font-variant-numeric:tabular-nums}
.ar-board .is-me{color:var(--acc)}
.ar-board .is-me b{opacity:1}
.ar-board .is-human span::after{content:" ●";font-size:9px;vertical-align:2px;color:var(--acc)}
.ar-board .is-gap{border-top:1px solid var(--line);margin-top:4px;padding-top:5px}
.ar .ar-map{position:absolute;left:var(--e);bottom:var(--eb);width:148px;height:148px;max-width:none;object-fit:fill}
.ar.is-over .ar-left,.ar.is-over .ar-map{visibility:hidden}
.ar.is-small .ar-me b{font-size:34px}
.ar.is-small .ar-me span{font-size:13px}
.ar.is-small .ar-right{width:158px;padding:6px 9px}
.ar.is-small .ar-board{font-size:12.500px}
.ar.is-small .ar-board li:first-child{font-size:13.500px}
.ar.is-small .ar-map{width:84px;height:84px;bottom:auto;top:74px}
.ar.is-flat .ar-left{top:10px}
.ar.is-flat .ar-right{top:8px}
.ar.is-flat .ar-map{top:68px}
.ar.is-touch.is-left .ar-map{left:var(--e)}
.ar-toast{position:absolute;left:50%;top:17%;transform:translateX(-50%);z-index:3;text-align:center;max-width:88%;text-shadow:0 1px 3px var(--ground),0 0 14px var(--ground);animation:ar-in .22s ease-out}
.ar-toast b{display:block;font-size:clamp(24px,3.600vw,36px);font-weight:700;line-height:1.05;letter-spacing:-.02em}
.ar-toast span{font-weight:600;font-size:15px}
@keyframes ar-in{from{opacity:0;translate:0 8px}}
.ar-hint{position:absolute;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:3;padding:10px 16px;background:var(--plate);border-radius:3px;font-weight:600;text-align:center;width:max-content;max-width:min(86%,440px)}
.ar.is-touch .ar-hint{bottom:auto;top:64%}
.ar-btns{position:absolute;right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:3;display:flex;flex-direction:row-reverse;align-items:flex-end;gap:14px}
.ar.is-left .ar-btns{right:auto;left:calc(20px + env(safe-area-inset-left,0px));flex-direction:row}
.ar.is-flat .ar-btns{bottom:calc(14px + env(safe-area-inset-bottom,0px));gap:12px}
.ar .ar-act{width:88px;height:88px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-weight:700;font-size:13px;touch-action:none;background:var(--plate);box-shadow:inset 0 0 0 2px var(--line)}
.ar-act svg{font-size:28px}
.ar .ar-act.is-1{width:70px;height:70px;font-size:12px}
.ar-act.is-1 svg{font-size:22px}
.ar.is-flat .ar-act{width:80px;height:80px}
.ar.is-flat .ar-act.is-1{width:64px;height:64px}
.ar .ar-act.is-down{background:var(--acc);color:var(--on)}
.ar-stick{position:absolute;left:0;top:0;width:0;height:0;z-index:3;pointer-events:none}
.ar-stick::before{content:"";position:absolute;left:-58px;top:-58px;width:116px;height:116px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--ink);opacity:.22}
.ar-stick i{position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;background:var(--ink);opacity:.38}
.ar-panel{position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:22px max(clamp(22px,5vw,64px),calc(16px + env(safe-area-inset-right,0px))) max(22px,calc(16px + env(safe-area-inset-bottom,0px))) max(clamp(22px,5vw,64px),calc(16px + env(safe-area-inset-left,0px)));background:linear-gradient(90deg,var(--veil) 0 24%,transparent 66%);animation:ar-in .25s ease-out}
.ar-panel>*{width:min(400px,100%);flex:none}
.ar h1{font-size:clamp(50px,7.200vw,86px);line-height:.86;font-weight:750;letter-spacing:-.05em;max-width:none}
.ar h2{font-size:clamp(30px,4.200vw,46px);line-height:1;font-weight:700;letter-spacing:-.035em}
.ar-sub{font-size:16px;font-weight:500;color:var(--dim)}
.ar-name{display:block;height:52px;padding:0 14px;border:0;border-radius:3px;background:var(--field);color:var(--ink);font:600 18px Figtree,system-ui,sans-serif;box-shadow:inset 0 -2px 0 var(--line);-webkit-user-select:text;user-select:text}
.ar-name::placeholder{color:var(--dim);opacity:1}
.ar-skins{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.ar-skins button{position:relative;height:46px;border-radius:3px;background:var(--field);overflow:hidden;display:grid;place-items:center;min-width:0}
.ar .ar-skins canvas{width:100%;height:100%;object-fit:contain;max-width:none;max-height:none}
.ar-skins button[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--acc);background:var(--plate)}
.ar .ar-go{height:64px;border-radius:3px;background:var(--acc);color:var(--on);font-size:27px;font-weight:700;letter-spacing:-.02em;transition:filter .12s}
.ar-go:hover{filter:brightness(1.08)}
.ar-go:active{filter:brightness(.92)}
.ar .ar-plain{min-height:46px;padding:0 18px;border-radius:3px;background:var(--field);font-weight:600}
.ar-row{display:flex;flex-wrap:wrap;gap:8px}
.ar .ar-switch{display:flex;align-items:center;gap:12px;min-height:46px;font-weight:600;text-align:left}
.ar-switch i{width:46px;height:26px;border-radius:13px;background:var(--field);box-shadow:inset 0 0 0 2px var(--line);position:relative;flex:none}
.ar-switch i::after{content:"";position:absolute;left:5px;top:5px;width:16px;height:16px;border-radius:50%;background:var(--dim);transition:transform .15s}
.ar-switch[aria-checked=true] i{background:var(--acc)}
.ar-switch[aria-checked=true] i::after{transform:translateX(20px);background:var(--on)}
.ar-stats{display:flex;gap:26px;flex-wrap:wrap}
.ar-stats dt{font-size:14px;font-weight:600;color:var(--dim)}
.ar-stats dd{font-size:36px;line-height:1;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.ar-stats div:first-child dd{color:var(--acc)}
.ar.is-tall .ar-panel{justify-content:flex-end;padding:20px max(20px,calc(12px + env(safe-area-inset-right,0px))) max(22px,calc(12px + env(safe-area-inset-bottom,0px))) max(20px,calc(12px + env(safe-area-inset-left,0px)));gap:14px;background:linear-gradient(0deg,var(--veil) 0 46%,transparent 92%)}
.ar.is-tall .ar-panel>*{width:100%}
.ar.is-tall h1{font-size:clamp(54px,17vw,80px)}
.ar.is-flat .ar-panel{gap:8px;justify-content:safe center;overflow-y:auto;touch-action:pan-y;padding:10px max(22px,calc(16px + env(safe-area-inset-right,0px))) max(12px,calc(8px + env(safe-area-inset-bottom,0px))) max(22px,calc(16px + env(safe-area-inset-left,0px)));background:linear-gradient(90deg,var(--veil) 0 48%,transparent 88%)}
.ar.is-flat .ar-panel>*{width:min(400px,56%)}
.ar.is-flat h1{font-size:clamp(32px,10cqh,46px)}
.ar.is-flat h2{font-size:30px}
.ar.is-flat .ar-sub{font-size:14px}
.ar.is-flat .ar-name{height:44px}
.ar.is-flat .ar-go{height:50px;font-size:23px}
.ar.is-flat .ar-skins{display:flex;overflow-x:auto;scrollbar-width:none;touch-action:pan-x}
.ar.is-flat .ar-skins button{flex:0 0 60px;height:44px;touch-action:pan-x}
.ar.is-flat .ar-stats dd{font-size:28px}
@media (prefers-reduced-motion:reduce){.ar *{animation:none!important;transition:none!important}}
`;
