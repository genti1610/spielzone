// Wortagenten: brick red table, manila folder, cardboard cards, a dove blue detective. Prefix wa-.
const P = {
  hat: '<path fill="currentColor" d="M1.6 16.2c1.9-1.2 3.9-1.9 5.4-2.1l1-5.9c.3-1.9 2-2.7 4-1.9 2-.8 3.7 0 4 1.9l1 5.9c1.5.2 3.5.9 5.4 2.1-2.3 2.3-6 3.5-10.4 3.5S3.9 18.5 1.6 16.2Z"/><path d="M7.3 13.3c2.9 1.2 6.5 1.2 9.4 0" fill="none" stroke="var(--band,#fff)" stroke-width="1.7"/>',
  lens: '<path fill="currentColor" fill-rule="evenodd" d="M10 2.8a7.2 7.2 0 1 0 4.1 13.1l4.9 4.9a1.7 1.7 0 0 0 2.4-2.4l-4.9-4.9A7.2 7.2 0 0 0 10 2.8Zm0 3a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.4Z"/>',
  man: '<circle cx="12" cy="7.6" r="4.3" fill="currentColor"/><path fill="currentColor" d="M3.7 20.5c.3-4.6 3.7-7.3 8.3-7.3s8 2.7 8.3 7.3Z"/>',
  trap: '<circle cx="10.5" cy="14.5" r="7.3" fill="currentColor"/><path fill="currentColor" d="m13.2 6.2 4.6 4.6 1.7-1.7-4.6-4.6Z"/><path d="M17.5 6.5c1-1.8 2.3-2.3 3.7-1.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6.3 13.7a4.3 4.3 0 0 1 3-3.3" fill="none" stroke="var(--t,#0)" stroke-width="1.7" stroke-linecap="round"/>',
  star: '<path fill="currentColor" d="m12 2.3 2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.3l-5.9 3.2 1.2-6.6-4.9-4.6 6.7-.9Z"/>',
  key: '<path fill="currentColor" fill-rule="evenodd" d="M7 7a5 5 0 1 0 4.7 6.6H15V17h2.7v-3.4h1.1V16h2.7v-5.2h-9.8A5 5 0 0 0 7 7Zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/>',
  eye: '<path fill="none" stroke="currentColor" stroke-width="2" d="M2 12s3.7-6.5 10-6.5S22 12 22 12s-3.7 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>',
  list: '<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M5 6h14M5 12h14M5 18h9"/>',
  check: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7"/>',
};
export const ICON = P;
export const KIND_ICON = ['hat', 'lens', 'man', 'trap', 'star'];

export const CSS = `
.wa{position:absolute;inset:0;overflow:hidden;text-align:left;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;letter-spacing:normal;
--tisch:#b23519;--tisch-tief:#86250f;--rot:#bb3517;--rot-tief:#83210b;--blau:#3d679c;--blau-tief:#274871;--karton:#f7ecd7;--kante:#d3bb92;--papier:#fffaf0;--mappe:#dcb072;--mappe-tief:#b88644;--tinte:#3b170d;--tinte-2:#7a4a35;--messing:#8a5a0c;
background-color:var(--tisch);color:var(--tinte);font:500 15px/1.35 "Figtree",system-ui,sans-serif}
.wa::before{content:"";position:absolute;inset:0;background-image:var(--korn),radial-gradient(120% 90% at 50% 38%,rgba(255,150,90,.28),transparent 60%,rgba(70,10,0,.32));pointer-events:none}
.wa *,.wa *::before,.wa *::after{box-sizing:border-box}
.wa [hidden]{display:none!important}
.wa svg{display:block;width:100%;height:100%}
:where(.wa) :where(h2,h3,p,ol,ul){margin:0;padding:0}
:where(.wa) :where(h2,h3){font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;line-height:1.08;letter-spacing:-.01em}
.wa button,.wa input{font:inherit;color:inherit;margin:0;letter-spacing:normal}
.wa button{cursor:pointer;border:0;touch-action:manipulation}
.wa button:disabled{cursor:default}
.wa :focus-visible{outline:3px solid #ffd27a;outline-offset:2px;box-shadow:0 0 0 6px #3b170d}
.wa-t0{--t:var(--rot);--tt:var(--rot-tief);--hell:#f1b7a4;--band:#f7ecd7}
.wa-t1{--t:var(--blau);--tt:var(--blau-tief);--hell:#b7cde8;--band:#f7ecd7}
.wa-t2{--t:#a98a5d;--tt:#7d6440;--hell:#eadfc9;--band:#fff}
.wa-t3{--t:#3a1020;--tt:#1f0610;--hell:#3a1020;--band:#f7ecd7}
.wa-t4{--t:#b97a12;--tt:#7f5206;--hell:#f7d68d;--band:#fff}
.wa-sym{display:inline-block;flex:none;width:24px;height:24px;color:var(--t)}

.wa-btn{min-height:46px;padding:6px 16px 9px;border-radius:11px;background:var(--karton);box-shadow:inset 0 0 0 1.5px var(--kante),inset 0 -4px 0 var(--kante);font-weight:700!important;line-height:1.15;text-align:center;overflow-wrap:anywhere;transition:transform .08s}
.wa-btn:hover:not(:disabled){background:#fff6e4}
.wa-btn:active:not(:disabled){transform:translateY(2px)}
.wa-btn.is-main{background:var(--blau);color:#fff;box-shadow:inset 0 -5px 0 var(--blau-tief),0 4px 10px rgba(70,15,0,.3);font-family:"Bricolage Grotesque",system-ui,sans-serif!important;font-size:18px;min-height:54px}
.wa-btn.is-main:hover:not(:disabled){background:#47749f}
.wa-btn:disabled{background:#e8d8bc;color:#80604c;box-shadow:inset 0 0 0 1.5px #d5c09b}
.wa-btn.is-quiet{background:none;box-shadow:none;text-decoration:underline;text-underline-offset:3px;padding:6px 10px}

/* Preparation */
.wa-setup{position:absolute;inset:0}
.wa-hero{position:absolute;top:0;bottom:0;left:calc(50% + min(235px,23%));width:calc(100cqh*1.334);transform:translateX(-50%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent);mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent)}
.wa-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.wa-iris{position:absolute;left:57.1%;top:43%;width:8.6%;aspect-ratio:1;margin:-4.3% 0 0 -4.3%;border-radius:50%;background:radial-gradient(circle,#f3e6e1 62%,rgba(243,230,225,0) 72%)}
.wa-iris i{position:absolute;inset:14%;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fff 0 9%,transparent 10%),radial-gradient(circle,#1a0c08 0 40%,#1d6f78 42% 78%,#124c57 88%);transform:translate(var(--ex,0),var(--ey,0));transition:transform .25s ease-out}
.wa-iris::after{content:"";position:absolute;inset:-46%;border-radius:50%;background:#e2aa84;clip-path:inset(0 0 100% 0);animation:wa-blink 5.3s infinite}
@keyframes wa-blink{0%,94%,100%{clip-path:inset(0 0 100% 0)}96.5%,97.5%{clip-path:inset(0 0 0 0)}}
.wa-panel{position:absolute;left:18px;top:18px;bottom:18px;width:min(480px,46%);display:flex;flex-direction:column;background:var(--karton);border-radius:18px;box-shadow:inset 0 0 0 2px #fff8ea,inset 0 -6px 0 var(--kante),0 16px 34px rgba(60,10,0,.42)}
.wa-panel>header{padding:16px 20px 10px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.wa-panel h2{font-size:36px}
.wa-room{font-size:13px;text-align:right;color:var(--tinte-2);line-height:1.2}
.wa-room b{display:block;font:800 20px/1.1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--tinte);user-select:text;-webkit-user-select:text}
.wa-tabs{display:flex;gap:4px;padding:0 14px;border-bottom:3px solid var(--mappe)}
.wa-tabs button{flex:1;min-height:44px;border-radius:11px 11px 0 0;background:none;font-weight:700;color:var(--tinte-2)}
.wa-tabs button[aria-selected=true]{background:var(--mappe);color:var(--tinte)}
.wa-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:14px 18px;scrollbar-width:thin;scrollbar-color:var(--kante) transparent}
.wa-foot{padding:10px 18px 20px;border-top:2px solid var(--kante);display:grid;gap:8px}
.wa-foot p{font-size:14px;color:var(--tinte-2);font-weight:600}
.wa-block{margin-bottom:18px}
.wa-block h3{font-size:18px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.wa-block h3 small{font:600 13.5px/1.2 "Figtree",system-ui,sans-serif;color:var(--tinte-2)}
.wa-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.wa-pick{background:var(--papier);border-radius:12px;padding:11px 12px 14px;text-align:left;box-shadow:inset 0 0 0 2px var(--kante),inset 0 -4px 0 1px var(--kante);min-height:64px;line-height:1.25}
.wa-pick b{display:block;font-weight:750;font-size:16px}
.wa-pick span{font-size:13.5px;display:block;margin-top:2px;color:var(--tinte-2)}
.wa-pick[aria-pressed=true]{background:#ffe3b0;box-shadow:inset 0 0 0 3px var(--tinte),inset 0 -5px 0 2px var(--mappe-tief)}
.wa-pick[aria-pressed=true] span{color:var(--tinte)}
.wa-chips{display:flex;flex-wrap:wrap;gap:8px}
.wa-chips button{min-height:44px;padding:4px 14px 6px;border-radius:22px;background:var(--papier);box-shadow:inset 0 0 0 2px var(--kante);font-weight:650;display:flex;align-items:center;gap:6px}
.wa-chips button[aria-pressed=true]{background:var(--blau);color:#fff;box-shadow:inset 0 -3px 0 var(--blau-tief)}
.wa-chips button svg{width:16px;height:16px}
.wa-seg{display:flex;background:#ead6b2;border-radius:12px;padding:3px;gap:2px}
.wa-seg button{flex:1;min-width:44px;min-height:44px;padding:0 9px;border-radius:9px;background:none;font-weight:650;white-space:nowrap}
.wa-seg button[aria-pressed=true]{background:var(--papier);box-shadow:inset 0 0 0 2px var(--tinte)}
.wa-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:56px;padding:7px 0;background:none;text-align:left;border-bottom:1.5px solid #e8d6b5;flex-wrap:wrap}
.wa-row b{display:block;font-weight:700}
.wa-row small{display:block;font-size:13.5px;color:var(--tinte-2)}
.wa-row>span{flex:1 1 150px}
.wa-toggle{flex-wrap:nowrap}
.wa-toggle>i{flex:none;width:54px;height:30px;border-radius:15px;background:#c7a97b;position:relative}
.wa-toggle>i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(60,10,0,.4);transition:left .15s}
.wa-toggle[aria-checked=true]>i{background:var(--blau)}
.wa-toggle[aria-checked=true]>i::after{left:27px}
.wa-teams{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.wa-team{border-radius:13px;background:var(--t);color:#fff;padding:10px;box-shadow:inset 0 -5px 0 var(--tt);display:flex;flex-direction:column;gap:6px;min-width:0}
.wa-team h3{display:flex;align-items:center;justify-content:flex-start;gap:8px;margin:0 0 2px;font-size:19px}
.wa-team .wa-sym{color:#fff;--band:var(--t)}
.wa-team small{font-size:13px;font-weight:600}
.wa-who{display:flex;align-items:center;min-height:32px;padding:4px 10px;border-radius:8px;background:rgba(255,246,228,.95);color:var(--tinte);font-weight:650;min-width:0}
.wa-who span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-who.is-self{box-shadow:inset 0 0 0 2px #ffcf70,0 0 0 1px var(--tt)}
.wa-who.is-off{opacity:.7;text-decoration:line-through}
.wa-team .wa-btn{min-height:44px;padding:4px 8px 7px;background:none;color:#fff;box-shadow:inset 0 0 0 2px rgba(255,255,255,.75)}
.wa-team .wa-btn:hover{background:rgba(255,255,255,.14)}
.wa-duo{grid-template-columns:1fr auto;align-items:center}
.wa-line{font-size:14px;margin-top:8px;color:var(--tinte-2)}
.wa-rules{padding-left:20px;display:grid;gap:6px;font-size:15px}
.wa-legend{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center;margin-top:12px;font-size:15px}
.wa-legend .wa-sym{width:34px;height:34px;padding:6px;border-radius:8px;background:var(--t);color:#fff;--band:var(--t)}

/* Table */
.wa-play{position:absolute;inset:0;display:grid;gap:10px;padding:14px;grid-template-columns:minmax(0,1fr) minmax(280px,320px);grid-template-rows:auto auto auto minmax(0,1fr);grid-template-areas:"map head" "map slip" "map act" "map log"}
.wa-head{grid-area:head;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.wa-sign{display:grid;grid-template-columns:30px minmax(0,1fr) auto;align-items:center;gap:8px;background:var(--t);color:#fff;border-radius:12px;padding:7px 11px 11px;box-shadow:inset 0 -5px 0 var(--tt),0 3px 8px rgba(60,10,0,.3),0 0 0 2px rgba(247,236,215,.55);transition:transform .3s,box-shadow .3s}
.wa-sign .wa-sym{width:30px;height:30px;color:#fff;--band:var(--t)}
.wa-sign b{font:800 27px/1 "Bricolage Grotesque",system-ui,sans-serif;font-variant-numeric:tabular-nums}
.wa-sign span{min-width:0;font-weight:700;line-height:1.1;overflow:hidden;text-overflow:ellipsis}
.wa-sign small{display:block;font-size:12.5px;font-weight:600}
.wa-sign.is-turn{box-shadow:inset 0 -5px 0 var(--tt),0 0 0 4px #ffcf70,0 6px 14px rgba(60,10,0,.4)}
.wa-sign.is-wait{filter:saturate(.75) brightness(.92)}
.wa-slip{grid-area:slip;position:relative;background:var(--papier);border-radius:5px;padding:10px 14px 12px;box-shadow:0 5px 12px rgba(60,10,0,.32);min-height:88px;border-left:9px solid var(--t,var(--mappe));transform:rotate(-.4deg)}
.wa-slip p{font-size:14px;font-weight:600;color:var(--tinte-2);display:flex;justify-content:space-between;gap:10px;line-height:1.25}
.wa-slip .wa-time{font:800 19px/1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--tinte);font-variant-numeric:tabular-nums}
.wa-slip .wa-time.is-low{color:#fff;background:var(--rot);border-radius:6px;padding:3px 7px;margin:-3px -5px}
.wa-word{display:flex;align-items:baseline;gap:12px;font:800 28px/1.1 "Bricolage Grotesque",system-ui,sans-serif;margin-top:3px;overflow-wrap:anywhere}
.wa-word i{font-style:normal;flex:none;min-width:36px;text-align:center;background:var(--t);color:#fff;border-radius:8px;padding:2px 9px 3px;font-size:22px}
.wa-word.is-new{animation:wa-write .5s cubic-bezier(.2,1.5,.4,1)}
@keyframes wa-write{from{transform:scale(.6) rotate(-4deg);opacity:0}}
.wa-slip .wa-note{display:block;font-size:14px;font-weight:500;margin-top:3px;color:var(--tinte)}

.wa-map{grid-area:map;position:relative;min-width:0;min-height:0;background:var(--korn),linear-gradient(#e3b97c,var(--mappe));border-radius:4px 14px 14px 14px;margin-top:20px;padding:14px;box-shadow:inset 0 0 0 2px #edc88f,0 5px 0 var(--mappe-tief),0 16px 28px rgba(60,10,0,.45);display:flex}
.wa-map::before{content:"";position:absolute;left:0;top:-20px;width:min(46%,250px);height:21px;border-radius:11px 11px 0 0;background:#e6bd82;clip-path:polygon(0 0,91% 0,100% 100%,0 100%)}
.wa-tab{position:absolute;left:14px;top:-17px;font-size:13px;line-height:18px;font-weight:700;color:var(--tinte);white-space:nowrap}
.wa-map.is-secret{background:repeating-linear-gradient(135deg,#e0b476 0 14px,#d6a563 14px 28px)}
.wa-map.is-secret::before{background:var(--tinte)}
.wa-map.is-secret .wa-tab{color:#ffe3b0}
.wa-board{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-template-rows:repeat(var(--rows),minmax(0,132px));align-content:center;gap:9px;perspective:1100px}
.wa .wa-card{position:relative;padding:0;background:none;min-width:0;min-height:0;transform-style:preserve-3d;transform:rotate(var(--tilt));transition:transform .22s cubic-bezier(.2,1.3,.4,1)}
.wa-flip{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .72s cubic-bezier(.5,.05,.25,1.15)}
.wa-card.is-open .wa-flip{transform:rotateY(180deg)}
.wa-card.is-turning{z-index:3;animation:wa-lift .74s}
@keyframes wa-lift{40%{transform:translateZ(90px) scale(1.12) rotate(var(--tilt))}}
.wa-face{position:absolute;inset:0;border-radius:9px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:0 5px}
.wa-front{background:var(--karton);box-shadow:inset 0 0 0 3px var(--karton),inset 0 0 0 4.5px #a5795a,0 4px 0 var(--kante),0 7px 10px rgba(70,25,0,.32)}
.wa-back{transform:rotateY(180deg);background:var(--t);color:#fff;box-shadow:inset 0 0 0 3px var(--t),inset 0 0 0 4.5px rgba(255,246,228,.75),0 2px 0 var(--tt),0 3px 6px rgba(70,25,0,.3);flex-direction:column}
.wa-back .wa-sym{color:#fff;--band:var(--t);width:auto;height:46%;aspect-ratio:1;margin-bottom:1px}
.wa-t2>.wa-flip>.wa-back,.wa-back.wa-t2{background:#cdb185;color:var(--tinte)}
.wa-t2 .wa-back .wa-sym{color:#6f4f2c}
.wa-txt{font-weight:750;font-size:18px;line-height:1.08;white-space:nowrap;max-width:100%;text-align:center;font-family:"Bricolage Grotesque",system-ui,sans-serif}
.wa-back .wa-txt{font-size:14px;opacity:.96}
.wa-card.is-key .wa-front{background:var(--hell);box-shadow:inset 0 0 0 4px var(--t),0 4px 0 var(--tt),0 7px 10px rgba(70,25,0,.32)}
.wa-card.is-key.wa-t2 .wa-front{box-shadow:inset 0 0 0 1.5px #a98a5d,0 4px 0 var(--kante);color:#69503a}
.wa-card.is-key.wa-t3 .wa-front{color:#fff;background:repeating-linear-gradient(135deg,#3a1020 0 9px,#54192e 9px 18px)}
.wa-front>.wa-sym{position:absolute;left:6px;top:6px;width:19px;height:19px}
.wa-t3 .wa-front>.wa-sym{color:#ffd9a0}
.wa-card.is-live:hover{transform:rotate(0) translateY(-3px)}
.wa-card.is-sel{transform:translateY(-7px) scale(1.05)!important;z-index:2}
.wa-card.is-sel .wa-front{box-shadow:inset 0 0 0 4px var(--tinte),0 9px 0 var(--mappe-tief),0 16px 16px rgba(70,25,0,.4);background:#fff3d6}
.wa-card.is-done .wa-back{filter:brightness(.97)}
.wa-tried{position:absolute;right:5px;bottom:5px;display:flex;gap:3px}
.wa-tried i{display:grid;place-items:center;width:18px;height:18px;border-radius:5px;background:#a98a5d;color:#fff;font:700 11px/1 "Figtree",sans-serif;font-style:normal}
.wa-card.is-nope .wa-front{background:#e6d3ae;color:#745a45}
.wa-pins{position:absolute;right:-3px;top:-6px;display:flex;gap:2px;z-index:4;transform:translateZ(2px)}
.wa-pins i{display:grid;place-items:center;min-width:22px;height:22px;padding:0 4px;border-radius:11px;background:#ffcf70;color:var(--tinte);font:800 12px/1 "Figtree",sans-serif;font-style:normal;box-shadow:0 0 0 2px var(--tinte)}
.wa-map.is-shake{animation:wa-shake .6s}
@keyframes wa-shake{15%{transform:translate(-9px,3px) rotate(-.7deg)}35%{transform:translate(8px,-3px) rotate(.6deg)}55%{transform:translate(-6px,2px)}75%{transform:translate(4px,0)}}

.wa-act{grid-area:act;display:grid;gap:8px;min-width:0}
.wa-act>div{display:grid;gap:8px}
.wa-form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
.wa-form input{height:50px;width:100%;border-radius:11px;border:3px solid var(--tinte);background:var(--papier);padding:0 12px;font-size:18px;font-weight:700;user-select:text;-webkit-user-select:text}
.wa-form input::placeholder{color:#8a6a58;font-weight:500}
.wa-form.is-word{grid-template-columns:1fr}
.wa-num{display:flex;align-items:center;background:var(--papier);border-radius:11px;box-shadow:inset 0 0 0 3px var(--tinte);height:50px}
.wa-num button{width:44px;height:50px;background:none;font-size:24px;font-weight:700}
.wa-num output{min-width:28px;text-align:center;font:800 23px/1 "Bricolage Grotesque",system-ui,sans-serif}
.wa-form .is-main{min-height:50px;padding-inline:14px}
.wa-pair{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px}
.wa-err{background:#ffe0b0;border-radius:9px;padding:7px 11px;font-weight:650;font-size:14px}
.wa-msg{background:rgba(255,246,228,.94);border-radius:10px;padding:9px 12px;font-weight:600;text-align:center}
.wa .wa-keycard{display:grid;grid-template-columns:74px minmax(0,1fr);gap:12px;align-items:center;width:100%;text-align:left;background:var(--tinte);color:#ffe9c9;border-radius:12px;padding:9px 12px 11px;min-height:66px;box-shadow:inset 0 -4px 0 #1f0905}
.wa-keycard b{display:block;font-size:16px}
.wa-keycard small{font-size:13.5px;display:block;line-height:1.25}
.wa-kflip{position:relative;height:62px;perspective:400px}
.wa-kflip>i{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.5,.05,.25,1.2)}
.wa-keycard[aria-pressed=true] .wa-kflip>i{transform:rotateY(180deg)}
.wa-kflip>i>*{position:absolute;inset:0;border-radius:7px;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:var(--karton);color:var(--tinte)}
.wa-kflip .k{padding:9px 16px;box-shadow:inset 0 0 0 2px var(--karton),inset 0 0 0 3px #a5795a}
.wa-kflip .g{transform:rotateY(180deg);display:grid;grid-template-columns:repeat(var(--cols),1fr);gap:2px;padding:5px}
.wa-kflip .g u{border-radius:2px;background:var(--t);text-decoration:none;color:#fff;display:grid;place-items:center}
.wa-kflip .g u.off{opacity:.28}

.wa-log{grid-area:log;min-height:0;display:flex;flex-direction:column;background:var(--papier);border-radius:5px;box-shadow:0 5px 12px rgba(60,10,0,.32);overflow:hidden;background-image:repeating-linear-gradient(transparent 0 29px,#ecdcc0 29px 30px)}
.wa-log h3{font-size:16px;padding:9px 14px 5px;display:flex;justify-content:space-between;align-items:center}
.wa-log ol{list-style:none;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:0 14px 12px;flex:1;min-height:0}
.wa-log li{padding:6px 0;font-size:14px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;border-bottom:1px solid #ecdcc0}
.wa-log li>.wa-sym{width:18px;height:18px}
.wa-log li b{font-weight:750;font-size:15px}
.wa-log li span.p{display:inline-flex;align-items:center;gap:4px;background:var(--t);color:#fff;border-radius:5px;padding:1px 7px 2px;font-weight:600;font-size:13px}
.wa-log li span.p.wa-t2{background:#e3cda6;color:var(--tinte)}
.wa-logbtn{display:none}

.wa-res{background:var(--karton);border-radius:14px;padding:13px 15px 16px;box-shadow:inset 0 -5px 0 var(--kante),0 8px 20px rgba(60,10,0,.4);display:grid;gap:9px;animation:wa-write .5s cubic-bezier(.2,1.4,.4,1)}
.wa-res h2{font-size:30px;color:var(--t);display:flex;align-items:center;gap:10px}
.wa-res h2 .wa-sym{width:34px;height:34px}
.wa-res .wa-t4 h2,.wa-res.wa-t4 h2{color:#7f5206}
.wa-res.wa-t3 h2{color:var(--t)}
.wa-ruf{position:absolute;left:50%;top:42%;z-index:9;pointer-events:none;background:var(--t);color:#fff;font:800 clamp(26px,7cqw,46px)/1.05 "Bricolage Grotesque",system-ui,sans-serif;padding:14px 30px 20px;border-radius:14px;box-shadow:inset 0 -7px 0 var(--tt),0 0 0 5px var(--karton),0 18px 34px rgba(50,5,0,.5);white-space:nowrap;animation:wa-ruf 1.5s both;display:flex;gap:14px;align-items:center}
.wa-ruf .wa-sym{color:#fff;--band:var(--t);width:1.2em;height:1.2em}
.wa-ruf small{font:700 16px/1.2 "Figtree",sans-serif;display:block}
@keyframes wa-ruf{0%{transform:translate(-160%,-50%) rotate(-9deg)}18%,74%{transform:translate(-50%,-50%) rotate(-3deg)}100%{transform:translate(120%,-50%) rotate(5deg)}}
.wa-zeit{position:absolute;right:20px;top:20px;z-index:9;font:800 30px/1 "Bricolage Grotesque",sans-serif;color:#fff;background:var(--rot);padding:8px 14px 11px;border-radius:10px;box-shadow:0 0 0 3px var(--karton);animation:wa-zeit 1.4s both;pointer-events:none}
@keyframes wa-zeit{0%{transform:scale(.4);opacity:0}15%,70%{transform:none;opacity:1}100%{transform:translateY(-30px);opacity:0}}
.wa-konf{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:8}
.wa-konf i{position:absolute;top:-24px;border-radius:2px;animation:wa-fall 2.5s cubic-bezier(.3,.2,.7,1) both}
@keyframes wa-fall{to{transform:translate(var(--dx),110cqh) rotate(var(--r))}}

/* Handing the phone over: a closed folder hides everything */
.wa-cover{position:absolute;inset:0;z-index:6;display:grid;place-items:center;padding:16px;background:var(--korn),linear-gradient(#e3b97c,#cf9e59)}
.wa-cover::before,.wa-cover::after{content:"";position:absolute;left:0;right:0;height:14px;background:repeating-linear-gradient(135deg,var(--tinte) 0 14px,#f2c988 14px 28px)}
.wa-cover::before{top:0}.wa-cover::after{bottom:0}
.wa-cover>div{width:min(400px,100%);display:grid;gap:12px;justify-items:center;text-align:center}
.wa-cover .wa-sym{width:92px;height:92px;padding:18px;border-radius:20px;background:var(--t);color:#fff;--band:var(--t);box-shadow:inset 0 -7px 0 var(--tt),0 8px 16px rgba(70,25,0,.35)}
.wa-cover h2{font-size:32px}
.wa-cover p{font-size:17px;font-weight:600}
.wa-cover .wa-btn{width:100%}
.wa-stamp{font:800 21px/1 "Bricolage Grotesque",sans-serif;color:#9a1f0a;border:4px solid #9a1f0a;border-radius:8px;padding:7px 14px 9px;transform:rotate(-7deg);margin-bottom:8px}
.wa-cover .hint{background:var(--papier);border-radius:8px;padding:10px 18px;font:800 25px/1.1 "Bricolage Grotesque",sans-serif;box-shadow:0 4px 8px rgba(70,25,0,.3);overflow-wrap:anywhere}
.wa-gone{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:10;background:#ffe0a3;border-radius:10px;padding:8px 14px;font-weight:650;box-shadow:0 4px 10px rgba(60,10,0,.4);text-align:center;width:max-content;max-width:92%}

/* Low and wide: phone held sideways */
.wa.is-flat .wa-play{padding:6px calc(6px + env(safe-area-inset-right,0px)) calc(6px + env(safe-area-inset-bottom,0px)) calc(6px + env(safe-area-inset-left,0px));gap:6px;grid-template-columns:minmax(0,1fr) 268px}
.wa.is-flat .wa-map{padding:8px;margin-top:16px}
.wa.is-flat .wa-map::before{top:-16px;height:17px}.wa.is-flat .wa-tab{top:-16px}
.wa.is-flat .wa-board{gap:6px}
.wa.is-flat .wa-sign{padding:3px 8px 7px;grid-template-columns:22px minmax(0,1fr) auto}
.wa.is-flat .wa-sign .wa-sym{width:22px;height:22px}.wa.is-flat .wa-sign b{font-size:20px}.wa.is-flat .wa-sign small{display:none}
.wa.is-flat .wa-slip{min-height:0;padding:6px 10px}.wa.is-flat .wa-word{font-size:21px}.wa.is-flat .wa-word i{font-size:17px}
.wa.is-flat .wa-panel{left:calc(8px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:58%}
.wa.is-flat .wa-panel>header{padding:8px 16px 4px}.wa.is-flat .wa-panel h2{font-size:24px}
.wa.is-flat .wa-foot{padding:6px 14px 12px;grid-template-columns:1fr auto;align-items:center}.wa.is-flat .wa-foot p{font-size:13px}
.wa.is-flat .wa-hero{left:80%}
.wa.is-flat .wa-act{align-content:start;overflow-y:auto}
.wa.is-flat .wa-play{grid-template-rows:auto auto minmax(0,1fr);grid-template-areas:"map head" "map slip" "map act"}
.wa.is-flat .wa-log:not(.is-up){display:none}
.wa.is-flat .wa-keycard{min-height:46px;padding:3px 10px 5px}.wa.is-flat .wa-kflip{height:42px}
.wa.is-flat .wa-cover>div{gap:6px}.wa.is-flat .wa-cover .wa-sym{width:56px;height:56px;padding:10px}.wa.is-flat .wa-stamp{display:none}

/* Upright */
.wa.is-tall .wa-play{padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));gap:8px;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:"head" "slip" "map" "act"}
.wa.is-tall .wa-map{padding:9px 8px 11px;margin-top:17px}
.wa.is-tall .wa-map::before{top:-17px;height:18px}.wa.is-tall .wa-tab{top:-16px}
.wa.is-tall .wa-board{gap:7px 6px;grid-template-rows:repeat(var(--rows),minmax(0,106px))}
.wa.is-tall .wa-face{padding:0 3px;border-radius:7px}
.wa.is-tall .wa-front{box-shadow:inset 0 0 0 2px var(--karton),inset 0 0 0 3px #b58d70,0 3px 0 var(--kante),0 5px 7px rgba(70,25,0,.3)}
.wa.is-tall .wa-card.is-key .wa-front{box-shadow:inset 0 0 0 3px var(--t),0 3px 0 var(--tt)}
.wa.is-tall .wa-front>.wa-sym{width:15px;height:15px;left:5px;top:5px}
.wa.is-tall .wa-slip{min-height:76px;padding:8px 58px 9px 12px}
.wa.is-tall .wa-word{font-size:24px}
.wa.is-tall .wa-sign{padding:5px 9px 9px;grid-template-columns:26px minmax(0,1fr) auto}
.wa.is-tall .wa-sign .wa-sym{width:26px;height:26px}
.wa.is-tall .wa-logbtn{display:grid;place-items:center;position:absolute;right:6px;top:50%;margin-top:-22px;width:44px;height:44px;padding:10px;border-radius:10px;background:#f0dfbf;color:var(--tinte)}
.wa.is-tall .wa-log:not(.is-up){display:none}
.wa-log.is-up{position:absolute;inset:auto 8px 8px;height:62%;z-index:7;grid-area:auto;box-shadow:0 0 0 100vmax rgba(110,28,8,.55),0 -6px 20px rgba(60,10,0,.4);border-radius:12px}
.wa-log .x{display:none}
.wa-log.is-up .x{display:block;min-height:44px;margin:-6px -8px -4px 0}
.wa.is-tall .wa-hero{left:0;top:0;right:0;bottom:auto;width:100%;height:auto;aspect-ratio:1.48;transform:none;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent)}
.wa.is-tall .wa-hero img{height:111%;top:-5%}
.wa.is-tall .wa-panel{left:0;right:0;bottom:0;width:auto;top:min(48cqw,24cqh);border-radius:22px 22px 0 0;box-shadow:inset 0 2px 0 #fff8ea,0 -10px 30px rgba(60,10,0,.4)}
.wa.is-tall .wa-panel>header{padding:14px 18px 8px}
.wa.is-tall .wa-panel h2{font-size:31px}
.wa.is-tall .wa-foot{padding:10px 14px calc(14px + env(safe-area-inset-bottom,0px))}
.wa.is-tall .wa-scroll{padding:14px}
.wa.is-tall .wa-keycard{min-height:60px;padding:5px 12px 8px}.wa.is-tall .wa-kflip{height:48px}
.wa.is-kb.is-tall .wa-head,.wa.is-kb .wa-log,.wa.is-kb .wa-keycard,.wa.is-kb .wa-pair{display:none}
.wa.is-kb [data-k=hide]{display:none}.wa.is-kb.is-tall .wa-front>.wa-sym{width:11px;height:11px;left:4px;top:4px}
.wa.is-kb.is-tall .wa-slip{min-height:0;padding:4px 12px}.wa.is-kb.is-tall .wa-word,.wa.is-kb.is-tall .wa-logbtn{display:none}
.wa.is-kb.is-tall .wa-play{gap:5px;padding-bottom:6px}
.wa.is-kb.is-tall .wa-board{gap:5px}
.wa.is-kb.is-tall .wa-panel{top:0;border-radius:0}
@media (prefers-reduced-motion:reduce){.wa *,.wa *::before,.wa *::after{animation-duration:.01ms!important;transition-duration:.01ms!important}.wa-ruf{animation:none!important;transform:translate(-50%,-50%)}}
`;
