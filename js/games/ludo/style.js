export const CSS = `
.ludo{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;color:#33200b;background:#d9b07c;user-select:none;-webkit-user-select:none;text-align:left;font-size:15px;line-height:1.35;
--cream:#fff8e8;--paper:#fffdf6;--ink:#33200b;--soft:#6b4a26;--line:#dcbd8e;--red:#c92f19;--red-deep:#8a1c0b;--green:#1c7a49}
.ludo *{box-sizing:border-box}
.ludo-stage{position:absolute;inset:0}
.ludo button,.ludo input,.ludo select{font:inherit;color:inherit;margin:0;letter-spacing:normal}
.ludo button{cursor:pointer;border:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.ludo :focus-visible{outline:3px solid #2558c4;outline-offset:2px}
.ludo h2,.ludo h3{font-family:"Bricolage Grotesque",system-ui,sans-serif;margin:0;color:var(--ink);letter-spacing:-.01em}
.ludo p{margin:0}
.ludo svg{display:block}
.ludo [hidden]{display:none!important}

.ludo-main{background:var(--red);color:#fff!important;border-radius:14px;font-family:"Bricolage Grotesque",system-ui,sans-serif!important;font-weight:700!important;font-size:21px!important;min-height:58px;padding:0 20px 4px;box-shadow:inset 0 -6px 0 var(--red-deep),inset 0 2px 0 rgba(255,255,255,.3),0 6px 14px rgba(80,40,10,.35);position:relative;overflow:hidden;width:100%}
.ludo-main:hover:not(:disabled){filter:brightness(1.07)}
.ludo-main:active:not(:disabled){transform:translateY(3px);box-shadow:inset 0 -3px 0 var(--red-deep),0 3px 8px rgba(80,40,10,.35)}
.ludo-main:disabled{background:#e9d3ab;color:var(--soft)!important;box-shadow:inset 0 -4px 0 #cfae7a;cursor:default;font-size:17px!important}
.ludo-main i{position:absolute;left:0;bottom:0;height:6px;width:100%;background:#f7b512;transform-origin:left;transform:scaleX(0)}
.ludo-main i.run{animation:ludo-run var(--t) linear forwards}
@keyframes ludo-run{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.ludo-quiet{background:var(--cream);border-radius:12px;min-height:46px;padding:0 14px 2px;font-weight:650!important;box-shadow:inset 0 -3px 0 var(--line),0 3px 8px rgba(80,40,10,.22);display:inline-flex;align-items:center;justify-content:center;gap:8px}
.ludo-quiet:hover{background:#fff}
.ludo-quiet:active{transform:translateY(2px)}

/* In the game */
.ludo-hud{position:absolute;inset:0;pointer-events:none}
.ludo-hud button{pointer-events:auto}
.ludo-players{position:absolute;left:14px;top:14px;width:198px;display:flex;flex-direction:column;gap:8px}
.ludo-player{display:grid;grid-template-columns:38px 1fr auto;align-items:center;column-gap:9px;background:var(--cream);border-radius:12px;padding:7px 10px 9px 7px;box-shadow:inset 0 -3px 0 var(--line),0 3px 8px rgba(80,40,10,.2);transition:transform .25s,background .25s;position:relative}
.ludo-player b{display:block;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ludo-player small{display:block;font-size:13px;color:inherit;opacity:.86;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ludo-player>span{min-width:0}
.ludo-sym{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;flex:none}
.ludo-sym svg{width:24px;height:24px}
.ludo-player.is-turn{background:var(--c);color:var(--ci);transform:translateX(8px);box-shadow:inset 0 -4px 0 var(--cd),0 5px 12px rgba(80,40,10,.35)}
.ludo-player.is-turn .ludo-sym{background:var(--cream)!important;color:var(--c)!important}
.ludo-pips{display:flex;gap:3px}
.ludo-pips u{width:9px;height:9px;border-radius:50%;border:2px solid currentColor;text-decoration:none}
.ludo-pips u.on{background:currentColor}
.ludo-place{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:22px}
.ludo-player button{grid-column:1/-1;margin-top:6px;min-height:44px;border-radius:9px;background:var(--red);color:#fff;font-weight:700}

.ludo-side{position:absolute;right:14px;top:14px;bottom:14px;width:226px;display:flex;flex-direction:column;justify-content:space-between}
.ludo-status{background:var(--cream);border-radius:14px;padding:12px 14px 15px;box-shadow:inset 0 -4px 0 var(--line),0 4px 10px rgba(80,40,10,.25);border-left:9px solid var(--c,#c92f19);min-height:104px}
.ludo-status strong{display:block;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:700;font-size:21px;line-height:1.15;overflow-wrap:anywhere}
.ludo-status p{margin-top:4px;font-size:15px}
.ludo-tries{display:flex;gap:6px;align-items:center;margin-top:8px;font-size:14px;font-weight:650}
.ludo-tries u{width:22px;height:22px;border-radius:7px;border:2px solid var(--soft);text-decoration:none;display:grid;place-items:center;font-size:12px;line-height:1}
.ludo-tries u.used{background:var(--soft);color:#fff}
.ludo-tries u.now{background:#f7b512;border-color:var(--ink)}
.ludo-tools{position:absolute;left:14px;bottom:14px;display:flex;gap:8px}
.ludo-tools svg{width:21px;height:21px}
.ludo-toast{position:absolute;left:50%;top:16px;transform:translate(-50%,-14px);background:var(--ink);color:#fff8e8;border-radius:12px;padding:10px 16px;font-weight:600;opacity:0;transition:opacity .2s,transform .2s;max-width:min(420px,88%);text-align:center;pointer-events:none;z-index:6}
.ludo-toast.on{opacity:1;transform:translate(-50%,0)}

/* Panel: settings, result, menu */
.ludo-panel{position:absolute;left:18px;top:18px;bottom:18px;width:min(470px,46%);background:var(--cream);border-radius:20px;box-shadow:inset 0 -6px 0 var(--line),0 14px 34px rgba(70,34,8,.38);display:flex;flex-direction:column;overflow:hidden;z-index:4}
.ludo-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px 0}
.ludo-head h2{font-size:38px;font-weight:800;line-height:1}
.ludo-dots{display:flex;gap:5px}
.ludo-dots .ludo-sym{width:28px;height:28px;border-radius:8px}
.ludo-dots .ludo-sym svg{width:18px;height:18px}
.ludo-tabs{display:flex;gap:4px;padding:12px 16px 0;border-bottom:3px solid var(--line)}
.ludo-tabs button{flex:1;min-height:44px;background:none;border-radius:11px 11px 0 0;font-weight:700;color:var(--soft)}
.ludo-tabs button[aria-selected=true]{background:var(--green);color:#fff}
.ludo-body{flex:1;min-height:0;overflow-y:auto;padding:14px 18px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.ludo-foot{padding:10px 18px 20px;border-top:2px solid var(--line);background:var(--cream)}
.ludo-foot p{font-size:14px;margin-bottom:8px;color:var(--soft);font-weight:600}
.ludo-quick{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
.ludo-quick button,.ludo-card{background:var(--paper);border-radius:12px;min-height:58px;padding:6px 6px 9px;font-weight:700;line-height:1.15;box-shadow:inset 0 0 0 2px var(--line),inset 0 -4px 0 2px var(--line)}
.ludo-quick button.on,.ludo-card.on{background:#ffe6a6;box-shadow:inset 0 0 0 3px var(--ink),inset 0 -5px 0 2px #f7b512}
.ludo-seat{display:grid;grid-template-columns:46px minmax(0,1fr) minmax(0,136px);gap:8px;align-items:center;margin-bottom:8px}
.ludo-seat .ludo-sym{width:46px;height:46px;box-shadow:inset 0 -4px 0 rgba(0,0,0,.25)}
.ludo-seat .ludo-sym svg{width:27px;height:27px}
.ludo-seat.is-empty .ludo-sym{opacity:.45}
.ludo-seat input,.ludo-seat select,.ludo-seat output{height:46px;width:100%;border-radius:11px;border:2px solid var(--line);background:var(--paper);padding:0 11px;font-size:16px;font-weight:600;min-width:0}
.ludo-seat select{padding-right:4px;cursor:pointer}
.ludo-seat output{display:flex;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-color:transparent;background:none;padding-left:4px}
.ludo-seat input::placeholder{color:#7d6040;opacity:1}
.ludo-note{font-size:14px;color:var(--soft);margin-top:4px}
.ludo-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
.ludo-card{text-align:left;padding:10px 12px 13px}
.ludo-card span{display:block;font-size:13.5px;font-weight:500;margin-top:3px;line-height:1.3}
.ludo-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:6px 0;border-bottom:1.5px solid #efdcb8;width:100%;background:none;text-align:left}
.ludo-row:last-child{border-bottom:0}
.ludo-row b{font-weight:650;display:block}
.ludo-row small{display:block;font-size:13.5px;color:var(--soft)}
.ludo-row.is-col{flex-wrap:wrap}
.ludo-sw{flex:none;width:54px;height:30px;border-radius:15px;background:#c9ae84;position:relative;transition:background .15s}
.ludo-sw::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fffdf6;box-shadow:0 2px 3px rgba(60,30,0,.4);transition:left .15s}
.ludo-sw::before{content:"aus";position:absolute;right:6px;top:7px;font-size:12px;line-height:16px;font-weight:700;color:#33200b}
[aria-checked=true] .ludo-sw{background:var(--green)}
[aria-checked=true] .ludo-sw::after{left:27px}
[aria-checked=true] .ludo-sw::before{content:"an";right:auto;left:8px;color:#fff}
.ludo-seg{display:flex;background:#f0dcb6;border-radius:12px;padding:3px;gap:3px;flex:none}
.ludo-seg button{min-height:42px;padding:0 13px;border-radius:9px;background:none;font-weight:650;font-size:14.5px;white-space:nowrap}
.ludo-seg button[aria-pressed=true]{background:var(--paper);box-shadow:0 2px 4px rgba(80,40,10,.3),inset 0 0 0 2px var(--ink)}
.ludo-panel.is-view .ludo-body button:disabled{cursor:default;opacity:1}
.ludo-rank{display:grid;grid-template-columns:44px 40px 1fr;gap:10px;align-items:center;padding:9px 0;border-bottom:1.5px solid #efdcb8}
.ludo-rank .ludo-place{font-size:28px;text-align:right}
.ludo-rank b{font-size:18px;display:block;overflow-wrap:anywhere}
.ludo-rank small{font-size:14px;color:var(--soft)}
.ludo-two{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:stretch}
.ludo-menu{left:auto;right:18px;width:min(400px,60%)}

/* Upright phones */
.ludo.is-tall .ludo-players{left:8px;right:8px;top:8px;width:auto;flex-direction:row;gap:6px}
.ludo.is-tall .ludo-player{flex:1 1 0;min-width:0;grid-template-columns:26px 1fr;padding:6px 6px 8px;column-gap:6px}
.ludo.is-tall .ludo-player .ludo-sym{width:26px;height:26px;border-radius:7px}
.ludo.is-tall .ludo-player .ludo-sym svg{width:17px;height:17px}
.ludo.is-tall .ludo-player b{font-size:14px}
.ludo.is-tall .ludo-player small{display:none}
.ludo.is-tall .ludo-player.is-turn{transform:translateY(5px)}
.ludo.is-tall .ludo-pips{grid-column:1/-1;justify-content:center;margin-top:5px}
.ludo.is-tall .is-bot .ludo-pips::before,.ludo.is-short .is-bot .ludo-pips::before{content:"Bot";font-size:12px;font-weight:650;line-height:9px;margin-right:3px}
.ludo.is-tall .ludo-player .ludo-place{grid-column:1/-1;text-align:center;font-size:15px;line-height:14px}
.ludo.is-tall .ludo-side{display:contents}
.ludo.is-tall .ludo-status{position:absolute;left:8px;right:8px;top:74px;min-height:78px;padding:9px 12px 12px}
.ludo.is-tall .ludo-status strong{font-size:19px}
.ludo.is-tall .ludo-tries{position:absolute;right:12px;top:4px}
.ludo.is-tall .ludo-tries span{display:none}
.ludo.is-tall .ludo-act{position:absolute;right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));width:calc(100% - 158px - env(safe-area-inset-right,0px))}
.ludo.is-tall .ludo-tools{left:auto;right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(80px + env(safe-area-inset-bottom,0px));width:calc(100% - 158px - env(safe-area-inset-right,0px))}
.ludo.is-tall .ludo-tools button{flex:1;padding:0 6px 2px;font-size:14px}
.ludo.is-tall .ludo-panel{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));top:auto;width:auto;height:64%;border-radius:18px}
.ludo.is-tall .ludo-panel.is-result{height:auto;max-height:62%}
.ludo.is-tall .ludo-head{padding:12px 16px 0}
.ludo.is-tall .ludo-head h2{font-size:30px}
.ludo.is-tall .ludo-tabs{padding:8px 10px 0}
.ludo.is-tall .ludo-body{padding:12px 14px}
.ludo.is-tall .ludo-foot{padding:8px 14px 16px}
.ludo.is-tall .ludo-quick{gap:6px}
.ludo.is-tall .ludo-quick button{font-size:14px}
.ludo.is-tall .ludo-seat{grid-template-columns:44px minmax(0,1fr) minmax(0,122px)}
.ludo.is-tall .ludo-toast{top:166px}

/* Phones held sideways */
.ludo.is-short .ludo-players{width:134px;gap:5px;left:calc(8px + env(safe-area-inset-left,0px));top:8px}
.ludo.is-short .ludo-player{grid-template-columns:26px 1fr;padding:4px 6px 6px;column-gap:7px}
.ludo.is-short .ludo-player .ludo-sym{width:26px;height:26px;border-radius:7px}
.ludo.is-short .ludo-player .ludo-sym svg{width:17px;height:17px}
.ludo.is-short .ludo-player b{font-size:14px}
.ludo.is-short .ludo-player small{display:none}
.ludo.is-short .ludo-pips{grid-column:2;margin-top:2px}
.ludo.is-short .ludo-pips u{width:7px;height:7px}
.ludo.is-short .ludo-player .ludo-place{grid-column:2;font-size:14px;line-height:12px}
.ludo.is-short .ludo-side{width:190px;right:calc(8px + env(safe-area-inset-right,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px))}
.ludo.is-short .ludo-status{min-height:0;padding:7px 10px 10px}
.ludo.is-short .ludo-status strong{font-size:17px}
.ludo.is-short .ludo-status p{font-size:13.5px;margin-top:1px;line-height:1.25}
.ludo.is-short .ludo-tries{margin-top:4px}
.ludo.is-short .ludo-tries span{display:none}
.ludo.is-short .ludo-tries u{width:17px;height:17px}
.ludo.is-short .ludo-main{min-height:46px;font-size:18px!important}
.ludo.is-short .ludo-tools{left:calc(8px + env(safe-area-inset-left,0px));bottom:calc(8px + env(safe-area-inset-bottom,0px));gap:5px}
.ludo.is-short .ludo-tools button{padding:0 9px 2px;font-size:13px;min-height:44px}
.ludo.is-short .ludo-tools svg{display:none}
.ludo.is-short .ludo-panel{left:calc(8px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:56%}
.ludo.is-short .ludo-menu{left:auto;right:calc(8px + env(safe-area-inset-right,0px))}
.ludo.is-short .ludo-head{padding:8px 14px 0}
.ludo.is-short .ludo-head h2{font-size:22px}
.ludo.is-short .ludo-tabs{padding:4px 10px 0}
.ludo.is-short .ludo-body{padding:9px 14px}
.ludo.is-short .ludo-foot{padding:6px 14px 11px;display:flex;gap:10px;align-items:center}
.ludo.is-short .ludo-foot p{margin:0;font-size:13px;flex:1}
.ludo.is-short .ludo-foot .ludo-main{flex:1.2;width:auto}
.ludo.is-short .ludo-foot .ludo-two{flex:1}
@media (prefers-reduced-motion:reduce){.ludo *{transition:none!important}}
`;
