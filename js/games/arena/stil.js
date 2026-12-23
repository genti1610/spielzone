// Icons and the plain layout of the arena games. Colours, shapes and type come from the CSS of each game.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
export const ICON = {
  star: icon('<path d="M12 1.8 15 8.6 22.4 9.3 16.8 14.2 18.5 21.5 12 17.6 5.5 21.5 7.2 14.2 1.6 9.3 9 8.6Z" fill="currentColor"/>'),
  lock: icon('<path d="M6 11V8a6 6 0 0 1 12 0v3h1v10H5V11Zm3 0h6V8a3 3 0 0 0-6 0Z" fill="currentColor"/>'),
  menu: icon('<path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  back: icon('<path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  bolt: icon('<path d="M13.5 1.5 4 14h6.5L9 22.5 20 9.5h-7Z" fill="currentColor"/>'),
  magnet: icon('<path d="M5 3v9a7 7 0 0 0 14 0V3h-5v9a2 2 0 0 1-4 0V3Z" fill="currentColor"/>'),
  shield: icon('<path d="M12 2 4 5v7c0 5 3.500 8.500 8 10 4.500-1.500 8-5 8-10V5Z" fill="currentColor"/>'),
  heart: icon('<path d="M12 21C5 15.500 2 12 2 8a5.200 5.200 0 0 1 10-2 5.200 5.200 0 0 1 10 2c0 4-3 7.500-10 13Z" fill="currentColor"/>'),
  double: icon('<path d="M3 7l6 10M9 7 3 17M13 9.500c0-4 7-4 7 0 0 3-7 4-7 7.500h7" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/>'),
};

export const BASE_CSS = `
.ar{position:absolute;inset:0;overflow:hidden;outline:none;font-family:Figtree,system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);-webkit-user-select:none;user-select:none;touch-action:none;background:var(--ground)}
.ar *{box-sizing:border-box}
.ar h1,.ar h2,.ar h3,.ar p,.ar ul,.ar ol,.ar fieldset{margin:0;padding:0;border:0;list-style:none;min-width:0}
.ar h1,.ar h2,.ar-big b,.ar-go,.ar-me b,.ar-goal b,.ar-num,.ar-toast,.ar-pop,.ar-levels b,.ar-ranks b{font-family:"Bricolage Grotesque",Figtree,system-ui,sans-serif}
.ar button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;border:0;margin:0;background:none}
.ar button:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.ar button:disabled{cursor:default}
.ar svg{width:1.2em;height:1.2em;display:block;flex:none}
.ar [hidden]{display:none!important}
.ar-stage,.ar-tags{position:absolute;inset:0;overflow:hidden}
.ar-tags,.ar-hud,.ar-toast,.ar-hint{pointer-events:none}
.ar-tag{position:absolute;left:0;top:0;font-weight:700;font-size:13px;white-space:nowrap;will-change:transform;color:var(--ink);text-shadow:0 0 3px var(--glow),0 0 3px var(--glow),0 1px 2px var(--glow)}
.ar-pop{position:absolute;transform:translate(-50%,-50%);font-weight:800;font-size:23px;white-space:nowrap;color:var(--pop);text-shadow:0 0 4px var(--glow),0 0 4px var(--glow),0 0 2px var(--glow);animation:ar-pop 1.1s ease-out forwards}
.ar-pop.is-big{font-size:34px}
.ar-pop.is-bad{color:var(--bad)}
@keyframes ar-pop{0%{transform:translate(-50%,-20%) scale(.5)}18%{transform:translate(-50%,-70%) scale(1.15)}30%{transform:translate(-50%,-80%) scale(1)}75%{opacity:1}100%{transform:translate(-50%,-190%) scale(1);opacity:0}}
.ar-hud{position:absolute;inset:0;padding:12px;z-index:2}
.ar-left{position:absolute;left:12px;top:12px;display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap;max-width:260px}
.ar-round{pointer-events:auto;width:46px;height:46px;display:grid;place-items:center;flex:none;font-size:18px}
.ar-me b{display:block;font-size:30px;line-height:1;font-weight:800;letter-spacing:-.02em}
.ar-me span{font-size:13px;font-weight:600}
.ar-fx{display:flex;gap:6px;width:100%}
.ar-fx span{display:flex;align-items:center;gap:4px;font-weight:800;padding:4px 9px;font-size:14px}
.ar-goal{position:absolute;left:50%;top:12px;transform:translateX(-50%);text-align:center;padding:7px 16px 9px;max-width:46%}
.ar-goal b{display:block;font-size:18px;font-weight:800;line-height:1.15}
.ar-goal span{font-size:13px;font-weight:600;display:block}
.ar-goal span:empty{display:none}
.ar-goal i{display:block;height:7px;margin-top:5px;overflow:hidden;border-radius:9px;min-width:130px}
.ar-goal u{display:block;height:100%;transform-origin:0 50%;transition:transform .2s}
.ar-right{position:absolute;right:12px;top:12px;display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.ar-map{width:104px;height:104px;border-radius:50%;display:block}
.ar-board{width:174px;font-size:13px;font-weight:600}
.ar-board li{display:flex;align-items:center;gap:6px;padding:3px 8px}
.ar-board b{width:1.4em;text-align:right}
.ar-board i{width:10px;height:10px;border-radius:50%;background:var(--a);flex:none}
.ar-board span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-board em{font-style:normal;font-variant-numeric:tabular-nums;font-weight:700}
.ar.is-small .ar-map{width:74px;height:74px}
.ar.is-small .ar-board{width:128px;font-size:12px}
.ar.is-small .ar-board li{padding:2px 6px}
.ar.is-small .ar-me b{font-size:24px}
.ar.is-low.is-small .ar-goal{top:70px;left:12px;transform:none;max-width:56%;text-align:left}
.ar.is-low.is-small .ar-goal b{font-size:16px}
.ar.is-low.is-small .ar-fx{position:absolute;left:0;top:128px;width:auto}
.ar-toast{position:absolute;left:50%;top:21%;transform:translateX(-50%);z-index:3;text-align:center;animation:ar-toast .4s cubic-bezier(.2,1.6,.4,1);color:var(--ink);text-shadow:0 0 8px var(--glow),0 0 8px var(--glow),0 0 3px var(--glow);max-width:90%}
.ar-toast b{display:block;font-size:clamp(32px,6vw,56px);font-weight:800;line-height:1;letter-spacing:-.03em}
.ar-toast span{font-family:Figtree,system-ui,sans-serif;font-weight:700;font-size:17px}
@keyframes ar-toast{from{transform:translateX(-50%) scale(.6)}}
.ar-hint{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);z-index:3;padding:10px 18px;font-weight:700;text-align:center;width:max-content;max-width:min(88%,460px)}
.ar.is-touch .ar-hint{bottom:auto;top:62%}
.ar-btns{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));z-index:3;display:flex;flex-direction:row-reverse;align-items:flex-end;gap:12px}
.ar.is-left .ar-btns{right:auto;left:18px;flex-direction:row}
.ar-act{width:92px;height:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-weight:800!important;font-size:14px!important;touch-action:none!important}
.ar-act svg{font-size:30px}
.ar-act.is-1{width:70px;height:70px;font-size:12px!important}
.ar-act.is-1 svg{font-size:22px}
.ar-stick{position:absolute;left:0;top:0;width:0;height:0;z-index:3;pointer-events:none}
.ar-stick::before{content:"";position:absolute;left:-58px;top:-58px;width:116px;height:116px;border-radius:50%;border:5px solid var(--stick);opacity:.55}
.ar-stick i{position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;background:var(--stick);opacity:.9}
.ar-panel{position:absolute;z-index:4;display:flex;flex-direction:column;gap:12px}
.ar.is-side .ar-panel{left:26px;top:50%;transform:translateY(-50%);width:min(370px,44%);max-height:calc(100% - 28px)}
.ar.is-low .ar-panel{left:14px;right:14px;bottom:14px;max-height:calc(100% - 90px)}
.ar.is-low .ar-panel.is-map,.ar.is-low .ar-panel.is-setup{max-height:76%}
.ar .ar-panel.is-card{left:50%;right:auto;top:50%;bottom:auto;transform:translate(-50%,-50%);width:min(430px,calc(100% - 28px));max-height:calc(100% - 24px)}
.ar-panel.is-paper{padding:18px}
.ar-panel h2{font-size:28px;line-height:1.05;font-weight:800;letter-spacing:-.02em}
.ar-head{display:flex;align-items:center;gap:12px}
.ar-scroll{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;min-height:0;display:flex;flex-direction:column;gap:12px;padding:2px 4px 6px;margin:0 -4px;scrollbar-width:thin}
.ar-scroll *{touch-action:pan-y}
.ar-big{position:relative;text-align:left;padding:12px 18px 14px!important;min-height:66px}
.ar-big b{display:block;font-size:27px;line-height:1.05;font-weight:800;letter-spacing:-.02em}
.ar-big span{font-weight:600}
.ar-big em{position:absolute;right:16px;top:14px;font-style:normal;font-weight:800;display:flex;gap:4px;align-items:center}
.ar-skill,.ar-seg{display:flex;flex-wrap:wrap;gap:6px}
.ar-skill button,.ar-seg button{flex:1 1 auto;min-height:44px;padding:6px 11px!important;font-weight:700!important;font-size:14px!important}
.ar-looks{display:flex;gap:7px;flex-wrap:wrap}
.ar-looks button{width:44px;height:44px;padding:0!important}
.ar-looks svg{width:100%;height:100%}
.ar-levels{display:grid;gap:8px}
.ar-levels button{width:100%;display:flex;align-items:center;gap:12px;text-align:left;min-height:56px;padding:6px 12px 6px 6px!important;font-weight:800!important}
.ar-levels b{width:42px;height:42px;display:grid;place-items:center;font-size:20px;background:var(--t);flex:none}
.ar-levels span{flex:1;font-size:16px;line-height:1.2}
.ar-levels small{display:block;font-weight:600;font-size:13px}
.ar-levels em{display:flex;font-size:14px}
.ar-levels em i{opacity:.25}
.ar-levels em i.on{opacity:1;color:var(--star)}
.ar-rule{font-size:16px;font-weight:600}
.ar-note{font-size:14px;font-weight:500}
.ar-num{font-size:52px;font-weight:800;line-height:1;letter-spacing:-.03em}
.ar-tasks{display:grid;gap:8px;font-weight:700}
.ar-tasks li{display:flex;gap:9px;align-items:center}
.ar-tasks svg{font-size:20px;color:var(--star)}
.ar-tasks.is-done li:not(.on){opacity:.62}
.ar-tasks.is-done li:not(.on) svg{color:currentColor;opacity:.4}
.ar-tasks.is-done li.on svg{font-size:30px;animation:ar-star .5s calc(var(--i)*.18s + .1s) backwards cubic-bezier(.2,1.8,.4,1)}
@keyframes ar-star{from{transform:scale(0) rotate(-90deg)}}
.ar-field{display:grid;gap:6px}
.ar-field h3,.ar-sub{font-size:14px;font-weight:700}
.ar fieldset{display:grid;gap:12px}
.ar fieldset:disabled button:not([aria-pressed=true]){opacity:.72}
.ar-go{min-height:54px;padding:8px 26px 10px!important;font-size:22px!important;font-weight:800!important}
.ar-plain{min-height:46px;padding:6px 16px!important;font-weight:700!important}
.ar-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.ar-row .ar-go{flex:1 1 150px}
.ar-wait{font-weight:700;font-size:16px}
.ar-people{display:flex;flex-wrap:wrap;gap:6px 14px;font-weight:700}
.ar-people li,.ar-ranks li{display:flex;align-items:center;gap:7px}
.ar-people i,.ar-ranks i{width:18px;height:18px;border-radius:50%;flex:none;background:linear-gradient(90deg,var(--a) 50%,var(--b) 50%)}
.ar-ranks{display:grid;gap:4px;font-weight:700}
.ar-ranks li{padding:7px 10px}
.ar-ranks b{width:1.5em;font-size:18px}
.ar-ranks span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-ranks em{font-style:normal}
.ar-ranks small{font-weight:600;font-size:12px;min-width:58px;text-align:right}
.ar-ranks span small{min-width:0}
.ar.is-flat .ar-panel{gap:7px}
.ar.is-flat .ar-big{min-height:50px;padding:6px 14px 8px!important}
.ar.is-flat .ar-big b{font-size:20px}
.ar.is-flat .ar-big span{font-size:13px}
.ar.is-flat .ar-panel.is-paper{padding:12px}
.ar.is-flat .ar-panel h2{font-size:22px}
.ar.is-flat .ar-looks{flex-wrap:nowrap;overflow-x:auto;padding:4px;margin:-4px;scrollbar-width:none}
.ar.is-flat .ar-looks *{touch-action:pan-x}
.ar.is-flat .ar-looks button{flex:none}
@media (prefers-reduced-motion:reduce){.ar *{animation-duration:.01s!important;transition:none!important}}
`;
