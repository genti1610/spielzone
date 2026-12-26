// Cream paper and plum with card colours: everything looks cut from the same pack.
export const CSS = `
.ks{position:absolute;inset:0;overflow:hidden;background:#4f1349;color:#3a0a35;font:500 15px/1.35 "Figtree",system-ui,sans-serif;text-align:left;user-select:none;-webkit-user-select:none;
--cream:#fff3dc;--paper:#fffaf0;--ink:#3a0a35;--soft:#7a4a6f;--line:#ecd2a8;--orange:#ec7d14;--green:#137f66;--red:#d3301f}
.ks *{box-sizing:border-box}
.ks h2,.ks h3,.ks p{margin:0}
.ks-stage{position:absolute;inset:0}
.ks button,.ks input,.ks select{font:inherit;color:inherit;border:0}
.ks button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.ks button:focus-visible,.ks select:focus-visible,.ks input:focus-visible{outline:3px solid #ffb84d;outline-offset:2px}
.ks button:disabled{cursor:default;color:#a88a9f}
.ks [hidden]{display:none!important}
.ks svg{display:block}

/* Name plates at the table */
.ks-plate{position:absolute;transform:translate(-50%,0);background:var(--cream);border-radius:12px;padding:5px 10px 7px;display:flex;align-items:center;gap:8px;box-shadow:inset 0 -3px 0 var(--line),0 4px 10px rgba(30,0,28,.4);max-width:190px;white-space:nowrap;z-index:1}
.ks-plate b{font:700 16px/1.2 "Bricolage Grotesque",system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis}
.ks-plate i{font-style:normal;font:800 16px/1 "Bricolage Grotesque",system-ui,sans-serif;background:var(--ink);color:var(--cream);min-width:25px;height:30px;border-radius:5px;display:grid;place-items:center;padding:0 5px;flex:none}
.ks-plate small{font-size:13px;font-weight:650;color:var(--soft)}
.ks-plate.is-turn{background:#ffc24a;box-shadow:inset 0 -3px 0 #cf8a10,0 4px 10px rgba(30,0,28,.4)}
.ks-plate.is-turn small{color:#5d3308}
.ks-plate.is-one i{background:var(--red);animation:ks-pulse .7s infinite alternate}
.ks-plate.is-away b{text-decoration:line-through}
.ks-me{left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:none;max-width:200px}
@keyframes ks-pulse{to{transform:scale(1.15)}}
.ks-say{position:absolute;transform:translate(-50%,-100%);background:var(--paper);border-radius:14px;padding:7px 13px 9px;font:700 17px/1.15 "Bricolage Grotesque",system-ui,sans-serif;box-shadow:0 6px 16px rgba(30,0,28,.45);z-index:3;white-space:nowrap;pointer-events:none;animation:ks-pop .2s cubic-bezier(.2,1.6,.5,1)}
.ks-say::after{content:"";position:absolute;left:50%;top:99%;margin-left:-7px;border:7px solid transparent;border-top-color:var(--paper)}
.ks-say.is-bad{background:var(--red);color:#fff}
.ks-say.is-bad::after{border-top-color:var(--red)}
.ks-say.is-good{background:var(--green);color:#fff}
.ks-say.is-good::after{border-top-color:var(--green)}
@keyframes ks-pop{from{transform:translate(-50%,-80%) scale(.6);opacity:0}}
.ks-tag{position:absolute;transform:translate(-50%,0);background:rgba(58,10,53,.82);color:var(--cream);border-radius:9px;padding:4px 9px 5px;font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;white-space:nowrap;pointer-events:none}
.ks-tag svg{width:17px;height:17px}
.ks-color{background:var(--c);color:#fff;font-size:15.5px;padding:5px 12px 6px 9px}
.ks-color.is-y{color:var(--ink)}

/* Message and buttons */
.ks-msg{position:absolute;left:50%;transform:translateX(-50%);color:var(--cream);font:700 19px/1.2 "Bricolage Grotesque",system-ui,sans-serif;text-align:center;max-width:min(560px,92%);text-shadow:0 2px 0 rgba(40,0,36,.8);pointer-events:none}
.ks-acts{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:9px;width:158px}
.ks-acts button,.ks-main{background:var(--cream);border-radius:13px;min-height:54px;padding:4px 12px 8px;font:700 18px/1.1 "Bricolage Grotesque",system-ui,sans-serif!important;box-shadow:inset 0 -5px 0 var(--line),0 5px 12px rgba(30,0,28,.4)}
.ks-acts button:active,.ks-main:active{transform:translateY(2px)}
.ks-acts .is-hot,.ks-main{background:var(--orange);color:#2d0a1f;box-shadow:inset 0 -5px 0 #ad5405,0 5px 12px rgba(30,0,28,.4)}
.ks-acts .is-red{background:var(--red);color:#fff;box-shadow:inset 0 -5px 0 #8c170c,0 5px 12px rgba(30,0,28,.4)}
.ks-acts .is-red.is-now{animation:ks-shout .45s infinite alternate}
@keyframes ks-shout{to{transform:scale(1.06) rotate(-1.5deg)}}
.ks-menu{position:absolute;right:calc(14px + env(safe-area-inset-right,0px));top:14px;width:48px;height:48px;border-radius:13px;background:var(--cream);display:grid;place-items:center;box-shadow:inset 0 -4px 0 var(--line),0 4px 10px rgba(30,0,28,.4);z-index:2}
.ks-menu svg{width:24px;height:24px;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;fill:none}
.ks-time{position:absolute;right:calc(72px + env(safe-area-inset-right,0px));top:14px;height:48px;min-width:48px;border-radius:13px;padding:0 10px;display:grid;place-items:center;background:var(--cream);font:800 20px "Bricolage Grotesque",system-ui,sans-serif}
.ks-time.is-low{background:var(--red);color:#fff}

/* Choosing a colour or a player */
.ks-pick{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);background:var(--cream);border-radius:20px;padding:14px 16px 18px;box-shadow:inset 0 -6px 0 var(--line),0 16px 38px rgba(30,0,28,.55);width:min(340px,92%);z-index:6}
.ks-pick h3{font:800 21px/1.15 "Bricolage Grotesque",system-ui,sans-serif;margin-bottom:10px}
.ks-four{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ks-four button{min-height:72px;border-radius:13px;background:var(--c);color:#fff;font:800 19px "Bricolage Grotesque",system-ui,sans-serif!important;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:inset 0 -5px 0 rgba(0,0,0,.22)}
.ks-four button.is-y{color:var(--ink)}
.ks-four svg{width:27px;height:27px}
.ks-list{display:grid;gap:8px}
.ks-plain{background:var(--paper);border-radius:12px;min-height:48px;padding:0 14px 3px;font-weight:700!important;box-shadow:inset 0 0 0 2px var(--line),inset 0 -4px 0 1px var(--line);width:100%}
.ks-list .ks-plain{display:flex;justify-content:space-between;align-items:center;font-size:17px}
.ks-pick>.ks-plain{margin-top:10px}

/* Start, menu, result */
.ks-panel{position:absolute;left:calc(22px + env(safe-area-inset-left,0px));top:22px;bottom:calc(22px + env(safe-area-inset-bottom,0px));width:min(470px,45%);background:var(--cream);border-radius:22px;box-shadow:inset 0 0 0 7px var(--cream),inset 0 0 0 10px var(--c,#ec7d14),0 16px 40px rgba(30,0,28,.55);display:flex;flex-direction:column;overflow:hidden;padding:10px;z-index:5}
.ks-head{padding:14px 16px 10px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.ks-panel h2{font:800 42px/1 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-.025em}
.ks-tabs{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;padding:0 14px 10px}
.ks-tabs button{min-height:46px;border-radius:12px;background:#f7dfb6;font-weight:700}
.ks-tabs button[aria-selected=true]{background:var(--ink);color:var(--cream)}
.ks-body{flex:1;min-height:0;overflow-y:auto;padding:4px 16px 12px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#d8b98a transparent}
.ks-foot{padding:10px 14px 10px;display:grid;gap:8px;border-top:2px solid var(--line)}
.ks-foot .ks-main{width:100%}
.ks-foot p{font-size:14px;font-weight:600;color:var(--soft)}
.ks-seat{display:grid;grid-template-columns:40px minmax(0,1fr) minmax(0,150px);gap:8px;align-items:center;margin-bottom:8px}
.ks-seat u{width:40px;height:46px;border-radius:8px;background:var(--c);display:grid;place-items:center;text-decoration:none;font:800 19px "Bricolage Grotesque",system-ui,sans-serif;color:#2d0a1f;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18)}
.ks-seat.is-empty u{background:#efdcb8;color:#8a6a55}
.ks-seat input,.ks-seat select,.ks-seat output{height:46px;width:100%;border-radius:11px;background:var(--paper);box-shadow:inset 0 0 0 2px var(--line);padding:0 11px;font-size:16px;font-weight:650;min-width:0}
.ks-seat output{display:flex;align-items:center;background:none;box-shadow:none;padding-left:4px;overflow:hidden;white-space:nowrap}
.ks-seat select{padding-right:24px;cursor:pointer;appearance:none;-webkit-appearance:none;background:var(--paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%233a0a35' stroke-width='2.2'/%3E%3C/svg%3E") no-repeat right 10px center}
.ks-seat input::placeholder{color:#7a4a6f;opacity:1}
.ks-note{font-size:14.5px;color:var(--soft);font-weight:550;margin-top:4px!important}
.ks-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}
.ks-card{background:var(--paper);border-radius:12px;padding:10px 9px 13px;font-weight:700!important;line-height:1.2!important;text-align:left;box-shadow:inset 0 0 0 2px var(--line),inset 0 -4px 0 1px var(--line)}
.ks-card span{display:block;font-size:13.5px;font-weight:550;margin-top:4px;line-height:1.28}
.ks-card.on{background:#ffd890;box-shadow:inset 0 0 0 3px var(--orange),inset 0 -5px 0 2px var(--orange)}
.ks-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:54px;padding:7px 0;border-bottom:1.5px solid var(--line)!important;width:100%;background:none;text-align:left}
.ks-row:last-child{border-bottom:0!important}
.ks-row b{display:block;font-weight:700}
.ks-row small{display:block;font-size:13.5px;color:var(--soft);line-height:1.3}
.ks-row.is-col{flex-wrap:wrap}
.ks-sw{flex:none;width:54px;height:30px;border-radius:15px;background:#c9a58e;position:relative}
.ks-sw::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fffaf0;box-shadow:0 2px 3px rgba(60,0,40,.4);transition:left .15s}
[aria-checked=true] .ks-sw{background:var(--green)}
[aria-checked=true] .ks-sw::after{left:27px}
.ks-seg{display:flex;flex-wrap:wrap;gap:3px;background:#f7dfb6;border-radius:12px;padding:3px}
.ks-seg button{min-height:44px;padding:0 12px;border-radius:9px;background:none;font-weight:700;font-size:14.5px;white-space:nowrap}
.ks-seg button[aria-pressed=true]{background:var(--paper);box-shadow:inset 0 0 0 2.5px var(--ink)}
.is-view .ks-body button:disabled{color:inherit}
.ks-panel.is-end,.ks-panel.is-menu,.ks-panel.is-pass{top:auto;left:50%;bottom:auto;top:50%;transform:translate(-50%,-50%);width:min(430px,94%);max-height:94%}
.ks-panel.is-end h2,.ks-panel.is-menu h2,.ks-panel.is-pass h2{font-size:33px}
.ks-rank{display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;min-height:44px;border-bottom:1.5px solid var(--line);font-size:17px;font-weight:650}
.ks-rank:last-child{border:0}
.ks-rank b{font:800 21px "Bricolage Grotesque",system-ui,sans-serif;text-align:right}
.ks-rank small{font-size:14px;color:var(--soft);font-weight:600;margin-left:6px}

/* Upright phone */
.ks.is-tall .ks-panel.is-start{left:8px;right:8px;width:auto;top:auto;bottom:calc(8px + env(safe-area-inset-bottom,0px));height:66%}
.ks.is-tall .ks-panel h2{font-size:33px}
.ks.is-tall .ks-head{padding:8px 12px 8px}
.ks.is-tall .ks-tabs{padding:0 10px 8px}
.ks.is-tall .ks-body{padding:4px 12px 10px}
.ks.is-tall .ks-cards{grid-template-columns:1fr}
.ks.is-tall .ks-seat{grid-template-columns:40px minmax(0,1fr) minmax(0,132px)}
.ks.is-tall .ks-plate{padding:4px 7px 6px;gap:6px;max-width:122px}
.ks.is-tall .ks-plate b{font-size:14.5px}
.ks.is-tall .ks-plate i{height:26px;min-width:21px;font-size:14.5px}
.ks.is-tall .ks-plate small{font-size:12px}
.ks.is-tall .ks-me{left:10px;bottom:auto;max-width:62%;top:14px}
.ks.is-tall .ks-acts{left:8px;right:8px;width:auto;flex-direction:row;bottom:auto}
.ks.is-tall .ks-acts button{flex:1;font-size:17px!important;min-height:52px}
.ks.is-tall .ks-msg{font-size:18px;width:94%}
.ks.is-tall .ks-pick{top:42%}

/* Phone on its side */
.ks.is-short .ks-panel.is-start{left:calc(8px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:58%}
.ks.is-short .ks-panel h2{font-size:26px}
.ks.is-short .ks-head{padding:4px 12px 5px}
.ks.is-short .ks-tabs{padding:0 12px 6px}
.ks.is-short .ks-foot{padding:6px 12px}
.ks.is-short .ks-foot p{display:none}
.ks.is-short .ks-main{min-height:46px}
.ks.is-short .ks-acts{width:122px;right:calc(8px + env(safe-area-inset-right,0px));bottom:calc(8px + env(safe-area-inset-bottom,0px));gap:6px}
.ks.is-short .ks-acts button{min-height:46px;font-size:15.5px!important;padding:2px 6px 6px}
.ks.is-short .ks-me{left:calc(8px + env(safe-area-inset-left,0px));bottom:calc(8px + env(safe-area-inset-bottom,0px));max-width:118px;flex-wrap:wrap}
.ks.is-short .ks-msg{font-size:17px;left:calc(14px + env(safe-area-inset-left,0px));top:12px!important;transform:none;text-align:left;max-width:210px}
.ks.is-short .ks-pick{width:min(430px,92%);padding:10px 14px 14px}
.ks.is-short .ks-four{grid-template-columns:repeat(4,1fr)}
.ks.is-short .ks-four button{flex-direction:column;gap:4px;font-size:16px!important}
@media (prefers-reduced-motion:reduce){.ks *{animation:none!important;transition:none!important}}
`;
