// Ivory score sheets, wine lacquer and brass on the red cloth.
export const CSS = `
.ch{position:absolute;inset:0;overflow:hidden;background:#5c0b23;color:#321019;font:500 15px/1.35 "Figtree",system-ui,sans-serif;text-align:left;user-select:none;-webkit-user-select:none;
--ivory:#fbf0d8;--paper:#fffaf0;--ink:#321019;--soft:#74444c;--rule:#e2c795;--wine:#6a1230;--deep:#43091d;--brass:#e6a93a;--green:#2c6b45}
.ch *{box-sizing:border-box}
.ch h2,.ch h3,.ch p{margin:0}
.ch-stage{position:absolute;inset:0}
.ch button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.ch button:focus-visible,.ch select:focus-visible{outline:3px solid #ffd877;outline-offset:2px}
.ch button:disabled{cursor:default;color:#a58a72}
.ch-disp{font-family:"Bricolage Grotesque",system-ui,sans-serif}
.ch-main{background:var(--brass);color:#321019!important;border-radius:12px;min-height:52px;padding:0 20px;font:700 19px "Bricolage Grotesque",system-ui,sans-serif!important;box-shadow:inset 0 -4px 0 #b47a18,inset 0 1px 0 #ffd98a;width:100%}
.ch-main:active{transform:translateY(2px);box-shadow:inset 0 -2px 0 #b47a18}
.ch-plain{background:var(--paper);border-radius:11px;min-height:46px;padding:0 14px;font-weight:700!important;box-shadow:inset 0 0 0 2px var(--rule),inset 0 -4px 0 1px var(--rule)}

/* Score sheet at the right */
.ch-side{position:absolute;right:calc(16px + env(safe-area-inset-right,0px));top:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));width:280px;display:flex;flex-direction:column;gap:10px}
.ch-player{display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:2px 10px;background:var(--ivory);border-radius:14px;padding:9px 12px 11px;box-shadow:inset 0 -4px 0 var(--rule),0 5px 12px rgba(50,0,15,.35)}
.ch-player.is-black{background:var(--deep);color:#ffeccb;box-shadow:inset 0 -4px 0 #2a0411,0 5px 12px rgba(50,0,15,.35)}
.ch-player.is-turn{outline:3px solid var(--brass);outline-offset:0}
.ch-player img{width:38px;height:38px;margin:-2px 0 -2px -3px;grid-row:1/3}
.ch-player b{font:700 17px/1.2 "Bricolage Grotesque",system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-player small{font-size:13.5px;font-weight:600;grid-column:2;display:flex;align-items:center;min-height:18px;white-space:nowrap;overflow:hidden}
.ch-player small img{width:18px;height:18px;margin:0 -4px 0 -2px}
.ch-player small i{font-style:normal;margin-left:8px}
.ch-clock{grid-row:1/3;grid-column:3;font:700 24px/1 "Bricolage Grotesque",system-ui,sans-serif;font-variant-numeric:tabular-nums;padding:8px 9px;border-radius:9px;background:rgba(116,68,76,.13)}
.is-black .ch-clock{background:rgba(255,236,203,.13)}
.is-turn .ch-clock{background:var(--brass);color:#321019}
.ch-clock.is-low{background:#c5281c!important;color:#fff!important}
.ch-sheet{flex:1;min-height:0;background:var(--paper);border-radius:14px;box-shadow:inset 0 -4px 0 var(--rule),0 5px 12px rgba(50,0,15,.35);display:flex;flex-direction:column;overflow:hidden}
.ch-status{padding:11px 14px 9px;border-bottom:2px solid var(--rule);min-height:62px}
.ch-status b{display:block;font:700 19px/1.15 "Bricolage Grotesque",system-ui,sans-serif}
.ch-status span{font-size:14px;color:var(--soft);font-weight:550}
.ch-status.is-check{background:#c5281c}
.ch-status.is-check b,.ch-status.is-check span{color:#fff}
.ch-moves{flex:1;min-height:0;overflow-y:auto;padding:4px 8px 10px;scrollbar-width:thin;scrollbar-color:var(--rule) transparent;overscroll-behavior:contain}
.ch-row{display:grid;grid-template-columns:34px 1fr 1fr;align-items:center;border-bottom:1px solid #efdcb6}
.ch-row u{text-decoration:none;text-align:right;padding-right:8px;color:var(--soft);font-size:13.5px;font-variant-numeric:tabular-nums}
.ch-row button{background:none;text-align:left;min-height:30px;padding:0 8px;border-radius:7px;font-weight:650;font-size:15.5px}
.ch-row button:hover{background:#f6e4bd}
.ch-moves button.is-now{background:var(--wine);color:#fff3dc}
.ch-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.ch-tools button{background:var(--ivory);border-radius:12px;min-height:58px;padding:7px 2px 9px;font-weight:700;font-size:13.5px;line-height:1.1;box-shadow:inset 0 -4px 0 var(--rule),0 4px 9px rgba(50,0,15,.3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.ch-tools svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ch-ask{background:var(--brass);border-radius:14px;padding:11px 13px 13px;font-weight:650;box-shadow:0 5px 12px rgba(50,0,15,.35)}
.ch-ask div{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}

/* Start, settings, result */
.ch-panel{position:absolute;left:calc(20px + env(safe-area-inset-left,0px));top:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:min(440px,44%);background:var(--ivory);border-radius:20px;box-shadow:inset 0 -6px 0 var(--rule),0 16px 38px rgba(40,0,12,.5);display:flex;flex-direction:column;overflow:hidden;z-index:5}
.ch-panel h2{font:800 44px/1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--wine);letter-spacing:-.02em}
.ch-head{padding:20px 22px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.ch-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:0 18px;border-bottom:3px solid var(--wine)}
.ch-tabs button{min-height:46px;border-radius:11px 11px 0 0;background:#f1deb6;font-weight:700;font-size:15px}
.ch-tabs button[aria-selected=true]{background:var(--wine);color:#fff3dc}
.ch-body{flex:1;min-height:0;overflow-y:auto;padding:16px 22px;scrollbar-width:thin;scrollbar-color:var(--rule) transparent;overscroll-behavior:contain}
.ch-foot{padding:12px 22px 22px;border-top:2px solid var(--rule);display:grid;gap:8px}
.ch-body h3{font:700 16px/1.2 "Bricolage Grotesque",system-ui,sans-serif;margin:16px 0 7px}
.ch-body h3:first-child{margin-top:0}
.ch-levels{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.ch-levels button{background:var(--paper);border-radius:11px;min-height:58px;padding:5px 2px 9px;font-weight:700;font-size:14.5px;line-height:1.15;box-shadow:inset 0 0 0 2px var(--rule),inset 0 -4px 0 1px var(--rule)}
.ch-levels button i{display:block;font:800 19px/1.1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--wine)}
.ch-levels button.on{background:var(--wine);color:#fff3dc;box-shadow:inset 0 0 0 3px var(--brass),inset 0 -5px 0 2px var(--deep)}
.ch-levels button.on i{color:#ffd877}
.ch-levels button.won::after{content:"besiegt";display:block;font-size:12px;font-weight:650;line-height:1}
.ch-note{font-size:14.5px;color:var(--soft);margin-top:8px!important;font-weight:550}
.ch-seg{display:flex;flex-wrap:wrap;gap:4px;background:#f1deb6;border-radius:12px;padding:4px}
.ch-seg button{flex:1 0 auto;min-height:44px;padding:0 11px;border-radius:9px;background:none;font-weight:700;font-size:14.5px;white-space:nowrap}
.ch-seg button[aria-pressed=true]{background:var(--paper);box-shadow:inset 0 0 0 2.5px var(--wine)}
.ch-sw{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;min-height:50px;background:none;text-align:left;font-weight:650;margin-top:8px}
.ch-sw i{flex:none;width:54px;height:30px;border-radius:15px;background:#c9a877;position:relative}
.ch-sw i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fffaf0;box-shadow:0 2px 3px rgba(60,10,0,.4)}
.ch-sw[aria-checked=true] i{background:var(--green)}
.ch-sw[aria-checked=true] i::after{left:27px}
.ch-tasks{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px}
.ch-tasks button{min-height:46px;border-radius:10px;background:var(--paper);font:700 16px "Bricolage Grotesque",system-ui,sans-serif;box-shadow:inset 0 0 0 2px var(--rule)}
.ch-tasks button.done{background:var(--green);color:#fff;box-shadow:none}
.ch-tasks button.done::after{content:"✓";font-size:12px;margin-left:2px}
.ch-tasks button.on{box-shadow:inset 0 0 0 3px var(--brass)}
.ch-end{top:auto;bottom:calc(20px + env(safe-area-inset-bottom,0px));left:calc(20px + env(safe-area-inset-left,0px));width:min(360px,40%)}
.ch-end .ch-body{padding:20px 22px 8px}
.ch-end h2{font-size:36px}
.ch-end p{margin-top:8px;font-size:16px}
.ch-end .ch-foot{border-top:0}
.ch-panel.is-menu{top:auto;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:min(380px,42%)}
.ch-pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ch-promo{position:absolute;z-index:6;display:flex;gap:6px;background:var(--ivory);border-radius:16px;padding:8px;box-shadow:inset 0 -5px 0 var(--rule),0 10px 26px rgba(40,0,12,.55);transform:translate(-50%,-50%)}
.ch-promo button{width:62px;height:62px;border-radius:11px;background:#cf8a66;padding:0}
.ch-promo img{width:58px;height:58px;display:block;margin:auto}
.ch-toast{position:absolute;z-index:4;left:var(--cx,50%);top:16px;transform:translate(-50%,-90px);background:#c5281c;color:#fff;border-radius:14px;padding:9px 22px 12px;font:800 27px "Bricolage Grotesque",system-ui,sans-serif;box-shadow:inset 0 -4px 0 #8c140b,0 8px 18px rgba(40,0,12,.45);transition:transform .22s cubic-bezier(.2,1.5,.5,1);pointer-events:none;white-space:nowrap}
.ch-toast.is-good{background:var(--green);box-shadow:inset 0 -4px 0 #174a2c,0 8px 18px rgba(40,0,12,.45)}
.ch-toast.is-calm{background:var(--deep);box-shadow:inset 0 -4px 0 #2a0411,0 8px 18px rgba(40,0,12,.45);font-size:20px}
.ch-toast.on{transform:translate(-50%,0)}
.ch [hidden]{display:none!important}

/* Upright phone */
.ch.is-tall .ch-side{display:contents}
.ch.is-tall .ch-player{position:absolute;left:8px;right:8px;padding:6px 10px 8px;border-radius:12px}
.ch.is-tall .ch-player[data-p=top]{top:8px}
.ch.is-tall .ch-player[data-p=bottom]{bottom:calc(184px + env(safe-area-inset-bottom,0px))}
.ch.is-tall .ch-clock{font-size:21px}
.ch.is-tall .ch-sheet{position:absolute;left:8px;right:8px;bottom:calc(78px + env(safe-area-inset-bottom,0px));height:98px;border-radius:12px;flex:none}
.ch.is-tall .ch-status{min-height:0;padding:7px 12px 6px;display:flex;align-items:baseline;gap:10px;white-space:nowrap}
.ch.is-tall .ch-status b{font-size:17px}
.ch.is-tall .ch-status.is-long{display:block}
.ch.is-tall .ch-status.is-long+.ch-moves{padding:0 8px}
.ch.is-tall .ch-seg button{padding:0 5px;font-size:14px}
.ch.is-tall .ch-status span{overflow:hidden;text-overflow:ellipsis}
.ch.is-tall .ch-moves{display:flex;align-items:center;overflow-x:auto;overflow-y:hidden;padding:0 8px 4px}
.ch.is-tall .ch-row{display:flex;border:0;flex:none}
.ch.is-tall .ch-row u{padding:0 0 0 8px}
.ch.is-tall .ch-row button{min-height:44px}
.ch.is-tall .ch-tools{position:absolute;left:8px;right:8px;bottom:calc(12px + env(safe-area-inset-bottom,0px));grid-template-columns:repeat(5,1fr);gap:6px}
.ch.is-tall .ch-ask{position:absolute;left:8px;right:8px;bottom:calc(78px + env(safe-area-inset-bottom,0px));z-index:3;min-height:98px}
.ch.is-tall .ch-panel{left:8px;right:8px;width:auto;top:auto;bottom:calc(8px + env(safe-area-inset-bottom,0px));max-height:72%}
.ch.is-tall .ch-panel.is-start{height:72%}
.ch.is-tall .ch-panel.is-menu,.ch.is-tall .ch-panel.ch-end{width:auto}
.ch.is-tall .ch-panel h2{font-size:34px}
.ch.is-tall .ch-head{padding:14px 16px 8px}
.ch.is-tall .ch-tabs{padding:0 12px}
.ch.is-tall .ch-body{padding:12px 16px}
.ch.is-tall .ch-foot{padding:10px 16px 18px}

/* Phone on its side */
.ch.is-short .ch-side{right:calc(8px + env(safe-area-inset-right,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:250px;gap:6px}
.ch.is-short .ch-player{padding:4px 9px 6px;border-radius:10px}
.ch.is-short .ch-player b{font-size:15px}
.ch.is-short .ch-player small{min-height:16px}
.ch.is-short .ch-clock{font-size:19px;padding:6px 7px}
.ch.is-short .ch-status{min-height:0;padding:6px 12px 5px}
.ch.is-short .ch-status b{font-size:16px}
.ch.is-short .ch-status span{font-size:13px}
.ch.is-short .ch-tools{gap:5px;grid-template-columns:repeat(5,1fr)}
.ch.is-short .ch-tools button{min-height:46px;font-size:12px;padding:4px 0 6px}
.ch.is-short .ch-tools svg{width:18px;height:18px}
.ch.is-short .ch-panel{left:calc(8px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:56%}
.ch.is-short .ch-panel.is-menu{top:8px;width:50%}
.ch.is-short .ch-end{top:auto;width:42%}
.ch.is-short .ch-panel h2{font-size:26px}
.ch.is-short .ch-head{padding:10px 16px 6px}
.ch.is-short .ch-body{padding:10px 16px}
.ch.is-short .ch-foot{padding:8px 16px 14px}
@media (prefers-reduced-motion:reduce){.ch-toast{transition:none}}
`;
