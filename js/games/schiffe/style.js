export const CSS = `
.sv{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:#14335c;background:#efe4c8;text-align:left;user-select:none;-webkit-user-select:none;
--ink:#14335c;--soft:#4b5f7c;--paper:#fbf5e4;--card:#fffdf5;--line:#d9c99d;--red:#c92a1e;--deep:#821409;--brass:#e9b84c;--sea:#17706a}
.sv *{box-sizing:border-box}
.sv [hidden]{display:none!important}
.sv-stage{position:absolute;inset:0}
.sv button,.sv input{font:inherit;color:inherit;margin:0;letter-spacing:normal}
.sv button{cursor:pointer;border:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.sv :focus-visible{outline:3px solid #1c7bd1;outline-offset:2px}
.sv h2,.sv h3{font-family:"Bricolage Grotesque",system-ui,sans-serif;margin:0;color:var(--ink);letter-spacing:-.01em}
.sv p{margin:0}
.sv svg{display:block}
.sv-go{position:relative;overflow:hidden;width:100%;min-height:58px;padding:0 18px 4px;border-radius:14px;background:var(--red);color:#fff!important;font-family:"Bricolage Grotesque",system-ui,sans-serif!important;font-weight:700!important;font-size:21px!important;box-shadow:inset 0 -6px 0 var(--deep),inset 0 0 0 2px rgba(255,255,255,.28),0 5px 12px rgba(20,40,80,.32)}
.sv-go:hover:not(:disabled){filter:brightness(1.08)}
.sv-go:active:not(:disabled){transform:translateY(3px);box-shadow:inset 0 -3px 0 var(--deep),inset 0 0 0 2px rgba(255,255,255,.28),0 2px 6px rgba(20,40,80,.32)}
.sv-go:disabled{background:#e5d7b1;color:var(--soft)!important;box-shadow:inset 0 -4px 0 #cdbb8b;cursor:default;font-size:17px!important}
.sv-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 15px 3px;border-radius:12px;background:var(--paper);font-weight:700!important;box-shadow:inset 0 -4px 0 var(--line),0 3px 8px rgba(20,40,80,.24)}
.sv-btn:hover:not(:disabled){background:#fff}
.sv-btn:active:not(:disabled){transform:translateY(2px)}
.sv-btn.on{background:var(--ink);color:#fff;box-shadow:inset 0 -4px 0 #091d38,0 3px 8px rgba(20,40,80,.3)}
.sv-btn:disabled{opacity:.55;cursor:default}

.sv-panel{position:absolute;left:16px;top:50%;transform:translateY(-50%);max-height:calc(100% - 32px);width:min(440px,45%);display:flex;flex-direction:column;overflow:hidden;background:var(--paper);border-radius:20px;box-shadow:inset 0 -6px 0 var(--line),0 12px 30px rgba(20,40,80,.35);z-index:4}
.sv-head{padding:16px 20px 12px;background:var(--ink);box-shadow:inset 0 0 0 4px var(--ink),inset 0 0 0 6px rgba(251,245,228,.85);border-radius:20px 20px 0 0}
.sv-head h2{color:var(--paper);font-size:34px;font-weight:800;line-height:1.02}
.sv-head p{color:#dfe7ee;font-weight:600;margin-top:3px}
.sv-head.bad{background:#7d170f;box-shadow:inset 0 0 0 4px #7d170f,inset 0 0 0 6px rgba(251,245,228,.85)}
.sv-tabs{display:flex;gap:4px;padding:10px 14px 0;border-bottom:3px solid var(--line)}
.sv-tabs button{flex:1;min-height:44px;padding:0 4px;background:none;border-radius:11px 11px 0 0;font-weight:700;color:var(--soft)}
.sv-tabs button[aria-selected=true]{background:var(--sea);color:#fff}
.sv-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 18px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.sv-foot{padding:10px 18px 20px;border-top:2px solid var(--line)}
.sv-foot .sv-btn{width:100%;margin-top:8px}
.sv-foot p{font-size:14px;font-weight:600;color:var(--soft);margin-bottom:8px}
.sv-cards{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:12px}
.sv-card{background:var(--card);border-radius:12px;min-height:62px;padding:9px 12px 13px;text-align:left;font-weight:700!important;font-size:16.5px!important;line-height:1.2;box-shadow:inset 0 0 0 2px var(--line),inset 0 -5px 0 1px var(--line)}
.sv-card span{display:block;font-size:13.5px;font-weight:500;line-height:1.3;margin-top:3px;color:var(--soft)}
.sv-card.on{background:#ffe9ae;box-shadow:inset 0 0 0 3px var(--ink),inset 0 -6px 0 2px var(--brass)}
.sv-card.on span{color:var(--ink)}
.sv-cards.three{grid-template-columns:repeat(3,1fr)}
.sv-cards.three .sv-card{padding:9px 9px 13px}
.sv-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:54px;padding:7px 0;background:none;text-align:left;border-bottom:1.5px solid #ebddb9}
.sv-row:last-child{border-bottom:0}
.sv-row b{display:block;font-weight:700}
.sv-row small{display:block;font-size:13.5px;color:var(--soft)}
.sv-row:disabled{opacity:.5;cursor:default}
.sv-row i{flex:none;width:54px;height:30px;border-radius:15px;background:#b7a87f;position:relative}
.sv-row i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fffdf5;box-shadow:0 2px 3px rgba(20,40,80,.4);transition:left .15s}
.sv-row[aria-checked=true] i{background:var(--sea)}
.sv-row[aria-checked=true] i::after{left:27px}
.sv-seg{display:flex;gap:5px}
.sv-seg button{min-width:46px;min-height:44px;padding:0 8px;border-radius:10px;background:var(--card);font-weight:700;box-shadow:inset 0 0 0 2px var(--line)}
.sv-seg button.on{background:#ffe9ae;box-shadow:inset 0 0 0 3px var(--ink)}
.sv-names{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:12px}
.sv-names label{font-size:14px;font-weight:700}
.sv-names input{width:100%;height:46px;margin-top:4px;padding:0 11px;border-radius:11px;border:2px solid var(--line);background:var(--card);font-size:16px;font-weight:600}
.sv-map{position:relative;height:176px;margin:0 0 12px;border-radius:14px;background:#a9d8cb;overflow:hidden;box-shadow:inset 0 0 0 3px #e9d9ad,inset 0 0 0 5px var(--ink)}
.sv-map svg{position:absolute;inset:0;width:100%;height:100%}
.sv-map button{position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;background:var(--brass);font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:18px;box-shadow:inset 0 -4px 0 #ad7c1d,0 0 0 3px var(--paper)}
.sv-map button:disabled{background:#d9e2d3;color:#5d6f7a;box-shadow:inset 0 0 0 2px #93b3ab;cursor:default}
.sv-map button.on{background:var(--red);color:#fff;box-shadow:inset 0 -4px 0 var(--deep),0 0 0 3px var(--paper),0 0 0 6px var(--ink)}
.sv-map u{position:absolute;transform:translate(-50%,22px);text-decoration:none}
.sv-stars{display:inline-flex;gap:1px}
.sv-stars svg{width:14px;height:14px}
.sv-stars.big svg{width:44px;height:44px}
.sv-brief h3{font-size:20px}
.sv-brief p{margin:3px 0 10px}
.sv-goals{margin:0;padding:0;list-style:none;font-size:14px}
.sv-goals li{display:flex;gap:7px;align-items:center;padding:2px 0}
.sv-goals svg{width:16px;height:16px;flex:none}
.sv-stats{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:4px 0 12px}
.sv-stats div{background:var(--card);border-radius:12px;padding:9px 12px;box-shadow:inset 0 0 0 2px var(--line)}
.sv-stats b{display:block;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-size:26px;font-weight:800;line-height:1.1}
.sv-check{display:flex;gap:9px;align-items:center;padding:10px 12px;border-radius:12px;font-weight:600;background:#dcefe2;margin-bottom:10px}
.sv-check svg{width:22px;height:22px;flex:none}
.sv-check.bad{background:#f8d5cc}

.sv-hud{position:absolute;inset:0;pointer-events:none;z-index:2}
.sv-hud>*{position:absolute}
.sv-hud button{pointer-events:auto}
.sv-status{left:50%;top:12px;transform:translateX(-50%);min-width:min(430px,60%);max-width:62%;padding:8px 20px 11px;border-radius:14px;background:var(--paper);box-shadow:inset 0 -4px 0 var(--line),0 4px 10px rgba(20,40,80,.26);text-align:center;overflow:hidden}
.sv-status strong{display:block;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-size:22px;font-weight:800;line-height:1.12;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sv-status span{display:block;font-weight:600;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:20px}
.sv-status.mine{background:var(--red);box-shadow:inset 0 -5px 0 var(--deep),inset 0 0 0 2px rgba(255,255,255,.28),0 4px 10px rgba(20,40,80,.3)}
.sv-status.mine strong,.sv-status.mine span{color:#fff}
.sv-status em{position:absolute;left:0;bottom:0;height:5px;background:var(--brass);width:100%;transform-origin:left}
.sv-menu{right:14px;top:14px}
.sv-menu svg,.sv-tool svg{width:22px;height:22px}
.sv-fleet{display:flex;flex-wrap:wrap;align-content:center;gap:5px 11px;padding:9px 13px 12px;border-radius:13px;background:var(--paper);box-shadow:inset 0 -4px 0 var(--line),0 3px 8px rgba(20,40,80,.2)}
.sv-fleet h3{width:100%;font-size:14.5px;font-weight:700}
.sv-fleet s{position:relative;text-decoration:none;color:var(--ink)}
.sv-fleet.foe s{color:var(--red)}
.sv-fleet s svg{height:17px;width:auto}
.sv-fleet s.down{color:#7d8794}
.sv-fleet s.down::after{content:"";position:absolute;left:-3px;right:-3px;top:50%;height:3px;border-radius:2px;background:var(--ink);transform:rotate(-9deg)}
.sv-fleet s.hurt::after{content:"";position:absolute;right:-5px;top:-3px;width:10px;height:10px;border-radius:50%;background:var(--red);border:2px solid var(--paper)}
.sv-act{display:flex;gap:9px;align-items:stretch}
.sv-act .sv-go{flex:1}
.sv-tools{display:flex;gap:7px}
.sv-tool{position:relative;flex-direction:column;gap:0;min-width:66px;min-height:56px;padding:3px 7px 6px;font-size:13px!important;line-height:1.15}
.sv-tool sup{position:absolute;right:-4px;top:-6px;min-width:22px;height:22px;border-radius:11px;background:var(--brass);color:var(--ink);font-weight:800;font-size:13px;line-height:22px;text-align:center}
.sv-land .sv-own{left:16px;bottom:14px;width:39%}
.sv-land .sv-foe{left:43%;bottom:14px;width:26%}
.sv-land .sv-act{right:16px;bottom:14px;width:28.5%;flex-wrap:wrap}
.sv-land .sv-act .sv-tools{width:100%}
.sv-land .sv-act .sv-tool{flex:1}

.sv-port .sv-status{left:8px;right:70px;top:8px;transform:none;min-width:0;max-width:none;padding:6px 14px 9px;text-align:left}
.sv-port .sv-status strong{font-size:20px}
.sv-port .sv-menu{right:8px;top:8px;width:54px;min-height:56px;padding:0 0 3px}
.sv-port .sv-menu span,.sv-low .sv-menu span{display:none}
.sv-port .sv-own{display:none}
.sv-port .sv-fleet h3{font-size:13.5px}
.sv-port .sv-foe{right:8px;top:72px;width:calc(43% - 14px);align-content:flex-start;gap:6px 9px;padding:9px 11px 12px}
.sv-port .sv-act{left:8px;right:8px;bottom:calc(10px + env(safe-area-inset-bottom,0px));flex-wrap:wrap}
.sv-port .sv-act .sv-tools{width:100%}
.sv-port .sv-act .sv-tool{flex:1}
.sv-port .sv-panel{left:8px;right:8px;width:auto;top:auto;transform:none;bottom:calc(8px + env(safe-area-inset-bottom,0px));max-height:64%}
.sv-port .sv-head{padding:12px 18px 10px}
.sv-port .sv-head h2{font-size:27px}
.sv-port .sv-foot{padding-bottom:16px}
.sv-port .sv-body{padding:12px 14px}
.sv-low .sv-panel{left:calc(8px + env(safe-area-inset-left,0px));max-height:calc(100% - 16px - env(safe-area-inset-bottom,0px));width:50%}
.sv-low .sv-head{padding:9px 16px 8px}
.sv-low .sv-head h2{font-size:24px}
.sv-low .sv-head p{display:none}
.sv-low .sv-foot{padding:7px 14px 12px}
.sv-low .sv-go{min-height:50px}
.sv-low .sv-status{left:calc(8px + env(safe-area-inset-left,0px));top:8px;transform:none;width:31%;min-width:0;max-width:none;padding:6px 12px 9px;text-align:left}
.sv-low .sv-status strong{font-size:17px}
.sv-low .sv-status span{font-size:13.5px}
.sv-low .sv-menu{right:calc(8px + env(safe-area-inset-right,0px));top:8px;width:46px;padding:0 0 3px}
.sv-low .sv-own{display:none}
.sv-low .sv-foe{left:auto;right:calc(8px + env(safe-area-inset-right,0px));top:62px;bottom:auto;width:23%;gap:4px 8px;padding:7px 9px 10px}
.sv-low .sv-foe s svg{height:14px}
.sv-low .sv-act{right:calc(8px + env(safe-area-inset-right,0px));bottom:calc(8px + env(safe-area-inset-bottom,0px));width:23%;flex-wrap:wrap}
.sv-low .sv-tool{min-width:0;min-height:46px;font-size:0!important}

.sv-place .sv-body p{margin-bottom:10px}
.sv-land .sv-panel.sv-place{width:300px}
.sv-low .sv-panel.sv-place{width:270px}
.sv-port .sv-panel.sv-place{height:auto}
.sv-port .sv-place .sv-body{flex:none}
.sv-place .sv-warn{min-height:21px;color:#a51c10;font-weight:700}
.sv-place .sv-foot{display:flex;gap:9px;flex-wrap:wrap}
.sv-place .sv-foot .sv-btn{width:auto;flex:1;margin:0}
.sv-place .sv-fleet{box-shadow:none;background:none;padding:0}

.sv-cover{position:absolute;inset:0;z-index:8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;background:#14335c;box-shadow:inset 0 0 0 12px #14335c,inset 0 0 0 16px #fbf5e4}
.sv-cover h2{color:#fbf5e4;font-size:clamp(30px,6cqw,48px);font-weight:800;line-height:1.05}
.sv-cover p{color:#e4ebf0;font-size:17px;font-weight:600;max-width:420px}
.sv-cover .sv-go{width:min(330px,100%);margin-top:8px}
.sv-cover svg{width:210px;height:auto;color:#e9b84c}
.sv-pops{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:3}
.sv-pop{position:absolute;transform:translate(-50%,-50%);padding:4px 12px 6px;border-radius:10px;background:var(--red);color:#fff;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:20px;white-space:nowrap;box-shadow:inset 0 0 0 2px rgba(255,255,255,.4),0 4px 10px rgba(20,40,80,.4);animation:sv-pop 1.25s both}
.sv-pop.miss{background:var(--paper);color:var(--ink);font-size:16px}
.sv-pop.sunk{background:var(--ink);font-size:23px;animation-duration:1.9s}
@keyframes sv-pop{0%{opacity:0;transform:translate(-50%,0) scale(.6)}14%{opacity:1;transform:translate(-50%,-90%) scale(1.12)}24%{transform:translate(-50%,-90%)}80%{opacity:1;transform:translate(-50%,-110%)}100%{opacity:0;transform:translate(-50%,-150%)}}
.sv-toast{position:absolute;left:50%;top:86px;z-index:6;transform:translate(-50%,-12px);max-width:min(400px,88%);padding:10px 16px;border-radius:12px;background:var(--ink);color:#fff;font-weight:600;text-align:center;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}
.sv-toast.on{opacity:1;transform:translate(-50%,0)}
@media (prefers-reduced-motion:reduce){.sv-pop{animation-name:sv-fade}@keyframes sv-fade{0%,100%{opacity:0}10%,85%{opacity:1;transform:translate(-50%,-100%)}}.sv-toast{transition:none}}
`;
