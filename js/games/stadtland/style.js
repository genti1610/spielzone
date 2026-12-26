// Stadt Land Fluss: ruled paper and atlas on a grass green table, river blue, red roofs. Prefix sl-.
export const ICON = {
  check: '<path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
  no: '<path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  laugh: '<circle cx="12" cy="12" r="9.3" fill="var(--f,none)" stroke="currentColor" stroke-width="2"/><path d="M6.8 13h10.4a5.2 5.2 0 0 1-10.4 0Z" fill="currentColor"/><path d="M7 9.6c.6-1.2 2-1.2 2.6 0M14.4 9.6c.6-1.2 2-1.2 2.6 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  doubt: '<path d="M8.3 8.6a3.8 3.8 0 1 1 5.9 3.2c-1.5 1-2.2 1.7-2.2 3.4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="19.3" r="2" fill="currentColor"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.3"/><circle cx="8.5" cy="8.5" r="1.7" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/>',
  plane: '<path d="M3 13.5 21 4l-5.5 16-3.7-6Z" fill="#fff" stroke="#c9401c" stroke-width="1.3" stroke-linejoin="round"/><path d="m21 4-9.2 10" stroke="#c9401c" stroke-width="1.3"/>',
};
export const MODE_ART = {
  klassisch: '<rect x="8" y="3" width="34" height="41" rx="3" fill="#fff" stroke="#1c3315" stroke-width="2.5"/><path d="M15 3v41" stroke="#e07a66" stroke-width="2"/><path d="M20 14h16M20 23h16M20 32h11" stroke="#1f5c9e" stroke-width="3" stroke-linecap="round"/>',
  blitz: '<circle cx="25" cy="26" r="17" fill="#fff" stroke="#1c3315" stroke-width="2.5"/><path d="M25 26V14M25 26l8 5" stroke="#c9401c" stroke-width="3.5" stroke-linecap="round"/><path d="M21 4h8M25 4v5" stroke="#1c3315" stroke-width="3" stroke-linecap="round"/>',
  duell: '<rect x="3" y="12" width="20" height="24" rx="3" fill="#f7c22d" stroke="#1c3315" stroke-width="2.5" transform="rotate(-9 13 24)"/><rect x="28" y="12" width="20" height="24" rx="3" fill="#7cc4ee" stroke="#1c3315" stroke-width="2.5" transform="rotate(9 38 24)"/><path d="m23 17 5 7-4 1 4 7" fill="none" stroke="#c9401c" stroke-width="3" stroke-linejoin="round"/>',
};

export const CSS = `
.sl{position:absolute;inset:0;overflow:hidden;text-align:left;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;letter-spacing:normal;
--gras:#69b033;--papier:#fffdf4;--zeile:#cfdfec;--tinte:#1c3315;--tinte-2:#4a5f40;--wasser:#1f5c9e;--wasser-tief:#123d6d;--dach:#c4391a;--dach-tief:#85210a;--gelb:#f7c22d;--gelb-tief:#c8900a;--wald:#1c6b3a;
background-color:var(--gras);color:var(--tinte);font:500 15px/1.35 "Figtree",system-ui,sans-serif}
.sl::before{content:"";position:absolute;inset:0;background-image:var(--korn),radial-gradient(110% 90% at 50% 34%,rgba(215,250,150,.42),transparent 62%,rgba(20,70,0,.26));pointer-events:none}
.sl *,.sl *::before,.sl *::after{box-sizing:border-box}
.sl [hidden]{display:none!important}
.sl svg{display:block;width:100%;height:100%}
:where(.sl) :where(h2,h3,p,ol,ul){margin:0;padding:0}
:where(.sl) :where(h2,h3){font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;line-height:1.1;letter-spacing:-.01em}
.sl button,.sl input{font:inherit;color:inherit;margin:0;letter-spacing:normal}
.sl button{cursor:pointer;border:0;touch-action:manipulation}
.sl button:disabled{cursor:default}
.sl :focus-visible{outline:3px solid var(--tinte);outline-offset:2px;box-shadow:0 0 0 6px #fff}
.sl-num{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-variant-numeric:tabular-nums}
.sl-btn{min-height:46px;padding:6px 15px 9px;border-radius:12px;background:var(--papier);box-shadow:inset 0 0 0 2px #cbd8bd,inset 0 -5px 0 #cbd8bd;font-weight:700!important;line-height:1.15;overflow-wrap:anywhere}
.sl-btn:hover:not(:disabled){background:#fff}
.sl-btn:active:not(:disabled){transform:translateY(2px)}
.sl-btn.is-main{background:var(--wasser);color:#fff;box-shadow:inset 0 -5px 0 var(--wasser-tief),0 4px 10px rgba(20,60,0,.28);font:800 18px/1.15 "Bricolage Grotesque",system-ui,sans-serif!important;min-height:54px}
.sl-btn.is-main:hover:not(:disabled){background:#2a6bb1}
.sl-btn:disabled{background:#e4ead9;color:#5a6b4e;box-shadow:inset 0 0 0 2px #cfdac2}
.sl-btn.is-stop{background:var(--dach);color:#fff;box-shadow:inset 0 -6px 0 var(--dach-tief),0 5px 12px rgba(20,60,0,.35);font:800 23px/1 "Bricolage Grotesque",system-ui,sans-serif!important;min-height:60px}
.sl-btn.is-stop:hover:not(:disabled){background:#d2452a}
.sl-btn.is-stop:disabled{background:#efe3d2;color:#6d4b3b;box-shadow:inset 0 -5px 0 #dcc9b0;font-size:17px!important}
.sl input{user-select:text;-webkit-user-select:text}
.sl ::placeholder{color:#6d7f62;font-weight:500;opacity:1}

/* Preparation and final */
.sl-setup{position:absolute;inset:0}
.sl-hero{position:absolute;top:0;bottom:0;left:calc(50% + min(240px,23%));width:calc(100cqh*1.334);transform:translateX(-50%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent);mask-image:linear-gradient(90deg,transparent,#000 16%,#000 84%,transparent)}
.sl-hero>div{position:absolute;inset:0}
.sl-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sl-plane{position:absolute;left:50%;top:46%;width:9%;aspect-ratio:1;margin:-4.5%;animation:sl-orbit 11s linear infinite}
.sl-plane>span{position:absolute;inset:0;transform:rotate(38deg);filter:drop-shadow(0 9px 5px rgba(20,60,0,.3))}
@keyframes sl-orbit{0%{transform:translate(-420%,60%) scale(.8);opacity:0}8%{opacity:1}30%{transform:translate(-250%,-300%) scale(1) rotate(-14deg)}55%{transform:translate(60%,-430%) scale(1.05) rotate(12deg)}80%{transform:translate(340%,-250%) scale(.95) rotate(48deg);opacity:1}92%,100%{transform:translate(440%,-60%) scale(.8) rotate(74deg);opacity:0}}
.sl-panel{position:absolute;left:18px;top:18px;bottom:18px;width:min(480px,46%);display:flex;flex-direction:column;background:var(--papier);border-radius:16px;box-shadow:inset 0 -6px 0 #cbd8bd,0 16px 34px rgba(20,60,0,.4)}
.sl-panel>header{padding:16px 20px 8px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.sl-panel h2{font-size:34px}
.sl-room{font-size:13px;text-align:right;color:var(--tinte-2);line-height:1.2}
.sl-room b{display:block;font:800 20px/1.1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--tinte);user-select:text;-webkit-user-select:text}
.sl-tabs{display:flex;gap:4px;padding:0 14px;border-bottom:3px solid var(--wald)}
.sl-tabs button{flex:1;min-height:44px;border-radius:11px 11px 0 0;background:none;font-weight:700;color:var(--tinte-2)}
.sl-tabs button[aria-selected=true]{background:var(--wald);color:#fff}
.sl-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:14px 18px;scrollbar-width:thin;scrollbar-color:#cbd8bd transparent}
.sl-foot2{padding:10px 18px 20px;border-top:2px solid #dbe5cf;display:grid;gap:8px}
.sl-foot2 p{font-size:14px;color:var(--tinte-2);font-weight:600}
.sl-wait{background:#fdecb4;border-radius:11px;padding:12px;text-align:center;font-weight:650;color:var(--tinte)!important}
.sl-block{margin-bottom:18px}
.sl-block h3{font-size:18px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.sl-block h3 small{font:600 13.5px/1.2 "Figtree",system-ui,sans-serif;color:var(--tinte-2)}
.sl-picks{display:grid;gap:8px}
.sl-pick{display:grid;grid-template-columns:50px minmax(0,1fr);gap:12px;align-items:center;background:#fff;border-radius:13px;padding:8px 12px 12px 10px;text-align:left;box-shadow:inset 0 0 0 2px #d3dfc6,inset 0 -4px 0 1px #d3dfc6;line-height:1.25;min-height:58px;width:100%}
.sl-pick svg{width:50px;height:46px}
.sl-pick b{display:block;font-weight:750;font-size:16px}
.sl-pick span span{display:block;font-size:13.5px;color:var(--tinte-2)}
.sl-pick[aria-pressed=true]{background:#e6f5c8;box-shadow:inset 0 0 0 3px var(--tinte),inset 0 -6px 0 2px var(--gras)}
.sl-pick[aria-pressed=true] span span{color:var(--tinte)}
.sl-packs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.sl-packs .sl-pick{grid-template-columns:1fr;min-height:62px;padding-left:13px}
.sl-packs .is-mix{background:var(--gelb);box-shadow:inset 0 -5px 0 var(--gelb-tief);grid-template-columns:30px 1fr}
.sl-packs .is-mix svg{width:30px;height:30px}.sl-packs .is-mix span span{color:var(--tinte)}
.sl-chips{display:flex;flex-wrap:wrap;gap:7px}
.sl-chips button,.sl-chips span{min-height:44px;padding:4px 14px 6px;border-radius:22px;background:#fff;box-shadow:inset 0 0 0 2px #d3dfc6;font-weight:650;display:flex;align-items:center;gap:6px;text-align:left}
.sl-chips span{min-height:36px;border-radius:9px;padding:4px 11px}
.sl-chips span.is-self{box-shadow:inset 0 0 0 2px var(--dach)}.sl-chips span.is-off{opacity:.65;text-decoration:line-through}
.sl-chips button[aria-pressed=true]{background:var(--wasser);color:#fff;box-shadow:inset 0 -3px 0 var(--wasser-tief)}
.sl-chips svg{width:15px;height:15px;flex:none}
.sl-chips button:disabled{opacity:.55}
.sl-add{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
.sl-add input{height:48px;border:3px solid var(--tinte);border-radius:12px;background:#fff;padding:0 12px;font-size:16px;font-weight:600;min-width:0;width:100%}
.sl-seg{display:flex;background:#e2ebd6;border-radius:12px;padding:3px;gap:2px}
.sl-seg button{flex:1;min-width:44px;min-height:44px;padding:0 9px;border-radius:9px;background:none;font-weight:650;white-space:nowrap}
.sl-seg button[aria-pressed=true]{background:#fff;box-shadow:inset 0 0 0 2px var(--tinte)}
.sl-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:56px;padding:7px 0;background:none;text-align:left;border-bottom:1.5px solid #e4ecda;flex-wrap:wrap}
.sl-row>span{flex:1 1 140px}.sl-row b{display:block;font-weight:700}.sl-row small{display:block;font-size:13.5px;color:var(--tinte-2)}
.sl-toggle{flex-wrap:nowrap}
.sl-toggle>i{flex:none;width:54px;height:30px;border-radius:15px;background:#94a588;position:relative}
.sl-toggle>i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .15s}
.sl-toggle[aria-checked=true]>i{background:var(--wald)}.sl-toggle[aria-checked=true]>i::after{left:27px}
.sl-rules{padding-left:20px;display:grid;gap:7px}
.sl-town{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:10px;height:218px;padding:0 12px 14px;overflow:hidden}
.sl-town::after{content:"";position:absolute;left:-12%;right:-12%;bottom:-62px;height:84px;border-radius:50%;background:var(--gras)}
.sl-haus{position:relative;z-index:1;flex:0 1 74px;min-width:0;text-align:center;animation:sl-bau .7s cubic-bezier(.2,1.3,.4,1) both;animation-delay:var(--d);transform-origin:50% 100%}
@keyframes sl-bau{from{transform:scaleY(0)}}
.sl-haus span{display:block;font-weight:700;font-size:13.5px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sl-haus i{display:block;height:24px;margin:3px 0 0;background:var(--c);clip-path:polygon(50% 0,100% 100%,0 100%)}
.sl-haus u{display:block;height:var(--h);margin:0 11%;background:repeating-linear-gradient(90deg,transparent 0 7px,#7ab6de 7px 15px,transparent 15px 22px) 50% 8px/44px 100%,#fff3d9;-webkit-mask:repeating-linear-gradient(#000 0 100%);box-shadow:inset 0 0 0 2px rgba(28,51,21,.25);text-decoration:none;position:relative}
.sl-haus u::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(#fff3d9 0 8px,transparent 8px 17px)}
.sl-rank{list-style:none;border-top:3px solid var(--tinte);margin-bottom:16px}
.sl-rank li{display:grid;grid-template-columns:32px minmax(0,1fr) auto auto;gap:10px;padding:8px 4px;border-bottom:1.5px solid #e4ecda;font-size:16px;align-items:baseline}
.sl-rank li.is-self{font-weight:750}
.sl-rank b{font-size:19px}
.sl-rank em{font-style:normal;color:var(--wald);font-weight:700}
.sl-award{display:grid;grid-template-columns:46px minmax(0,1fr);gap:12px;align-items:center;background:#fdf0c4;border-radius:12px;padding:10px 12px;margin-bottom:8px}
.sl-award i{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--gelb);box-shadow:inset 0 0 0 4px #fff2bd,0 0 0 2px var(--gelb-tief);padding:11px;color:var(--tinte)}
.sl-award b{display:block;font:800 17px/1.15 "Bricolage Grotesque",sans-serif}
.sl-award small{font-size:14px;color:var(--tinte)}

/* Table */
.sl-play{position:absolute;inset:0;display:grid;gap:10px 16px;padding:14px;grid-template-columns:200px minmax(0,680px);justify-content:center;grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"people head" "people sheet" "people foot"}
.sl.is-solo .sl-play{grid-template-columns:minmax(0,680px);grid-template-areas:"head" "sheet" "foot"}.sl.is-solo.is-tall .sl-play{grid-template-areas:"head" "sheet" "foot";grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr)}
.sl-karte{position:absolute;inset:0;pointer-events:none;opacity:.5}
.sl-head{grid-area:head;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;background:var(--papier);border-radius:12px;padding:6px 14px 9px 8px;min-height:66px;box-shadow:inset 0 -4px 0 #cbd8bd,0 4px 10px rgba(20,60,0,.28)}
.sl-tile{display:grid;place-items:center;width:52px;height:52px;border-radius:12px;background:var(--gelb);box-shadow:inset 0 -5px 0 var(--gelb-tief);font:800 34px/1 "Bricolage Grotesque",system-ui,sans-serif;padding-bottom:4px}
.sl-head h3{font-size:19px}
.sl-head p{font-size:14px;font-weight:600;color:var(--tinte-2);line-height:1.25}
.sl-time{font:800 27px/1 "Bricolage Grotesque",system-ui,sans-serif;font-variant-numeric:tabular-nums;padding:7px 9px 9px;border-radius:10px}
.sl-time.is-low{background:var(--dach);color:#fff;animation:sl-puls 1s infinite}
@keyframes sl-puls{50%{transform:scale(1.07)}}
.sl-people{grid-area:people;list-style:none;display:flex;flex-direction:column;gap:7px;overflow:auto;scrollbar-width:none}
.sl-people li{flex:none;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 8px;background:var(--papier);border-radius:10px;padding:6px 11px 8px;box-shadow:inset 6px 0 0 var(--c),0 2px 6px rgba(20,60,0,.26);padding-left:15px}
.sl-people .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
.sl-people .is-self .n{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.sl-people .is-off{opacity:.62}
.sl-people .is-lead{background:#fdecb4}
.sl-people .m{grid-column:1/-1;display:flex;gap:3px;height:7px}
.sl-people .m i{flex:1;border-radius:3px;background:#dbe5cf}
.sl-people .m i.on{background:var(--wald)}
.sl-sheet{grid-area:sheet;position:relative;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;background:var(--papier);border-radius:4px;box-shadow:0 10px 22px rgba(20,60,0,.36);scrollbar-width:thin;scrollbar-color:#cbd8bd transparent}
.sl-sheet.is-lined{background-image:linear-gradient(90deg,transparent 41px,#e98f7e 41px 43px,transparent 43px),repeating-linear-gradient(transparent 0 31px,var(--zeile) 31px 32px);background-attachment:local}
.sl-sheet.is-bare{background:none;box-shadow:none;overflow:visible;display:grid;place-items:center}
.sl-alert{position:sticky;top:0;z-index:3;background:var(--dach);color:#fff;font:800 18px/1.2 "Bricolage Grotesque",sans-serif;padding:9px 16px 11px;text-align:center;animation:sl-ruck .5s}
@keyframes sl-ruck{25%{transform:translateX(-9px)}55%{transform:translateX(8px)}80%{transform:translateX(-4px)}}
.sl-fields{display:grid;grid-template-columns:1fr 1fr;gap:4px 26px;padding:12px 20px 20px 56px}
.sl-fields.is-few{grid-template-columns:1fr;gap:8px}
.sl-field{display:block;position:relative;min-width:0;padding-top:5px}
.sl-field>span{display:flex;justify-content:space-between;align-items:flex-end;gap:6px;font-weight:700;font-size:14.5px;line-height:1.15;min-height:20px}
.sl-field em{font-style:normal;font-weight:650;font-size:13px;color:var(--dach);white-space:nowrap}
.sl-field.is-ok em{color:var(--wald);width:20px;height:20px}
.sl-field input{width:100%;height:46px;border:0;border-bottom:3px solid var(--tinte);border-radius:6px 6px 0 0;background:rgba(222,236,246,.72);padding:0 10px;font:750 20px/1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--wasser)}
.sl-field input::placeholder{font-weight:600;color:#6c8397}
.sl-field input:focus{outline:none;background:#fdf0b9;box-shadow:none;border-bottom-color:var(--dach)}
.sl-field.is-ok input{border-bottom-color:var(--wald)}
.sl-field.is-bad input{border-bottom-color:var(--dach);color:var(--dach)}
.sl-field.is-bad input{text-decoration:underline wavy 1.5px}
.sl-field input:disabled{opacity:1;background:#eef2e6}
.sl-foot{grid-area:foot;display:grid;gap:8px}
.sl-nav{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px}

/* Drawing the letter */
.sl-wheelbox{position:relative;width:min(100cqw - 24px,100cqh - 190px,480px);aspect-ratio:1}
.sl-wheel{position:absolute;inset:0;filter:drop-shadow(0 14px 14px rgba(20,60,0,.38))}
.sl-wheel text{font:800 13px "Bricolage Grotesque",system-ui,sans-serif;text-anchor:middle;dominant-baseline:central}
.sl-pointer{position:absolute;left:50%;top:-20px;width:46px;height:62px;margin-left:-23px;z-index:2;filter:drop-shadow(0 4px 3px rgba(20,60,0,.4))}
.sl-stamp{position:absolute;left:50%;top:50%;width:46%;aspect-ratio:1;margin:-23%;z-index:3;display:grid;place-items:center;border-radius:26%;background:var(--gelb);box-shadow:inset 0 -11px 0 var(--gelb-tief),0 0 0 6px var(--papier),0 14px 26px rgba(20,60,0,.5);font:800 min(27cqw,150px)/1 "Bricolage Grotesque",system-ui,sans-serif;padding-bottom:9%;animation:sl-stamp .55s cubic-bezier(.2,1.5,.4,1)}
@keyframes sl-stamp{from{transform:scale(2.6) rotate(24deg);opacity:0}}
.sl-ansage{background:var(--papier);border-radius:12px;padding:10px 16px 13px;font-weight:650;text-align:center;box-shadow:0 4px 10px rgba(20,60,0,.28)}
.sl-ansage b{font:800 18px/1.2 "Bricolage Grotesque",sans-serif}

/* Review */
.sl-cat{padding:14px 18px 6px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.sl-cat h2{font-size:27px;overflow-wrap:anywhere;hyphens:auto}
.sl-cat small{font-weight:650;color:var(--tinte-2);white-space:nowrap}
.sl-answers{list-style:none;padding:4px 14px 16px;display:grid;gap:9px}
.sl-answers li{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;background:#fff;border-radius:12px;padding:8px 10px 10px 13px;box-shadow:inset 0 0 0 2px #d3dfc6;animation:sl-rein .35s both;animation-delay:var(--d)}
@keyframes sl-rein{from{transform:translateX(30px);opacity:0}}
.sl-answers small{display:block;font-size:13.5px;font-weight:600;color:var(--tinte-2);line-height:1.2}
.sl-answers b.w{display:block;font:800 20px/1.15 "Bricolage Grotesque",system-ui,sans-serif;overflow-wrap:anywhere;color:var(--wasser)}
.sl-answers li>div:first-child{grid-column:1;grid-row:1;min-width:0}
.sl-answers .p{grid-row:1;grid-column:3;justify-self:end;min-width:44px;text-align:center;font:800 20px/1 "Bricolage Grotesque",sans-serif;border-radius:9px;padding:7px 6px 9px;background:#e6f5c8}
.sl-answers .p.is-0{background:#eee7dc;color:#6b4a3a}
.sl-answers .p.is-20{background:var(--gelb)}
.sl-answers .v{grid-column:1/-1;display:flex;gap:7px}
.sl-answers .v button{flex:1;min-height:44px;border-radius:10px;background:#f1f5ea;font-weight:650;display:flex;align-items:center;justify-content:center;gap:7px;padding:2px 8px}
.sl-answers .v svg{width:21px;height:21px;flex:none}
.sl-answers .v button.d[aria-pressed=true]{background:var(--dach);color:#fff}
.sl-answers .v button.l[aria-pressed=true]{background:var(--gelb);--f:#fff}
.sl-answers li.is-out b.w{text-decoration:line-through 3px var(--dach);color:#6b5a4f}
.sl-answers li.is-out,.sl-answers li.is-none{background:#f4f0e6}
.sl-answers li.is-none b.w{color:#6b5a4f}
.sl-dots{display:flex;gap:4px;padding:0 18px 4px}
.sl-dots i{flex:1;height:6px;border-radius:3px;background:#dbe5cf}
.sl-dots i.on{background:var(--wasser)}
.sl-tabelle{width:100%;border-collapse:collapse;font-size:15px}
.sl-tabelle caption{text-align:left;font:800 22px/1.2 "Bricolage Grotesque",sans-serif;padding:14px 18px 6px}
.sl-tabelle th,.sl-tabelle td{padding:8px 10px;text-align:left;border-top:1.5px solid #e0e8d5;vertical-align:top;overflow-wrap:anywhere}
.sl-tabelle th{font-weight:700;width:34%}
.sl-tabelle td.z{text-align:right;width:52px;white-space:nowrap}
.sl-pad{padding:14px 18px 18px}

/* Duel */
.sl-duel{width:min(560px,100%);display:grid;gap:14px;text-align:center;justify-items:center}
.sl-duel .sl-tile{width:min(34cqw,150px,24cqh);height:auto;aspect-ratio:1;border-radius:24%;font-size:min(23cqw,104px,17cqh);box-shadow:inset 0 -11px 0 var(--gelb-tief),0 0 0 5px var(--papier),0 12px 24px rgba(20,60,0,.4);animation:sl-stamp .5s cubic-bezier(.2,1.5,.4,1)}
.sl-duel h2{background:var(--papier);border-radius:6px;padding:10px 22px 13px;font-size:clamp(23px,7cqw,38px);box-shadow:0 6px 14px rgba(20,60,0,.35);transform:rotate(-1deg);overflow-wrap:anywhere;max-width:100%}
.sl-duel p{background:var(--papier);border-radius:10px;padding:7px 14px;font-weight:650}
.sl-duel p.is-good{background:#d7f0b8}
.sl-say{display:grid;grid-template-columns:minmax(0,1fr) 62px;gap:8px}
.sl-say input{height:56px;border:3px solid var(--tinte);border-radius:13px;background:#fff;padding:0 14px;font:750 21px/1 "Bricolage Grotesque",sans-serif;width:100%;min-width:0;color:var(--wasser)}
.sl-say button{border-radius:13px;background:var(--dach);color:#fff;box-shadow:inset 0 -5px 0 var(--dach-tief);padding:12px 16px 17px}
.sl-err{background:#ffe1d6;border-radius:9px;padding:7px 12px;font-weight:650;text-align:center}
.sl-gone{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:10;background:#fdecb4;border-radius:10px;padding:8px 14px;font-weight:650;box-shadow:0 4px 10px rgba(20,60,0,.4);text-align:center;width:max-content;max-width:92%}
.sl-konf{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:8}
.sl-konf i{position:absolute;top:-24px;border-radius:2px;animation:sl-fall 2.5s cubic-bezier(.3,.2,.7,1) both}
@keyframes sl-fall{to{transform:translate(var(--dx),110cqh) rotate(var(--r))}}

/* Upright */
.sl.is-tall .sl-play{padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));gap:8px;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:"head" "people" "sheet" "foot"}
.sl.is-tall .sl-head{min-height:58px;padding:5px 10px 8px 7px;gap:10px}
.sl.is-tall .sl-head .sl-tile{width:46px;height:46px;font-size:30px}
.sl.is-tall .sl-people{flex-direction:row;overflow-x:auto;touch-action:pan-x;gap:6px}
.sl.is-tall .sl-people li{flex:1 0 82px;padding:4px 9px 7px 13px;max-width:170px;font-size:14px}
.sl.is-tall .sl-fields{grid-template-columns:1fr;padding:8px 14px 16px 50px}
.sl.is-tall .sl-hero{left:0;top:0;right:0;bottom:auto;width:100%;height:auto;aspect-ratio:1.44;transform:none;-webkit-mask-image:linear-gradient(#000 80%,transparent);mask-image:linear-gradient(#000 80%,transparent)}
.sl.is-tall .sl-hero>div{inset:auto 0;top:-7%;height:auto;aspect-ratio:1.334}
.sl.is-tall .sl-panel{left:0;right:0;bottom:0;width:auto;top:min(57cqw,28cqh);border-radius:20px 20px 0 0}
.sl.is-tall .sl-panel>header{padding:14px 18px 6px}.sl.is-tall .sl-panel h2{font-size:29px}
.sl.is-tall .sl-tabs{padding:0 12px}.sl.is-tall .sl-scroll{padding:14px}
.sl.is-tall .sl-foot2{padding:10px 14px calc(14px + env(safe-area-inset-bottom,0px))}
.sl.is-tall .sl-town{height:172px}.sl.is-tall .sl-haus u{max-height:92px}
.sl.is-kb.is-tall .sl-people{display:none}
.sl.is-kb.is-tall .sl-play{grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"head" "sheet" "foot";gap:5px;padding-bottom:5px}
.sl.is-kb.is-tall .sl-head{min-height:44px;padding:2px 8px 5px 5px}.sl.is-kb.is-tall .sl-head .sl-tile{width:36px;height:36px;font-size:23px;border-radius:9px}
.sl.is-kb.is-tall .sl-head p{display:none}
.sl.is-kb .sl-btn.is-stop{min-height:46px;font-size:18px!important}.sl.is-kb .sl-btn.is-stop:disabled{font-size:15px!important}
.sl.is-kb.is-tall .sl-panel{top:0;border-radius:0}
.sl.is-kb .sl-duel{gap:8px}.sl.is-kb .sl-duel p{display:none}

/* Low and wide */
.sl.is-flat .sl-fields{grid-template-columns:1fr 1fr}.sl.is-flat .sl-play{padding:6px calc(6px + env(safe-area-inset-right,0px)) calc(6px + env(safe-area-inset-bottom,0px)) calc(6px + env(safe-area-inset-left,0px));gap:6px 10px;grid-template-columns:150px minmax(0,1fr)}
.sl.is-flat .sl-head{min-height:44px;padding:2px 10px 5px 5px}.sl.is-flat .sl-head .sl-tile{width:36px;height:36px;font-size:23px}.sl.is-flat .sl-head p{display:none}
.sl.is-flat.is-solo .sl-play{grid-template-columns:minmax(0,1fr)}
.sl.is-flat .sl-people li{padding-block:3px 5px}
.sl.is-flat .sl-btn.is-stop,.sl.is-flat .sl-btn.is-main{min-height:46px}
.sl.is-flat .sl-wheelbox{width:min(100cqh - 130px,300px)}
.sl.is-flat .sl-duel{grid-template-columns:auto 1fr;align-items:center}.sl.is-flat .sl-duel p{grid-column:1/-1}
.sl.is-flat .sl-panel{left:calc(8px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:58%}.sl.is-flat .sl-panel>header{padding:8px 16px 4px}.sl.is-flat .sl-panel h2{font-size:24px}
.sl.is-flat .sl-foot2{padding:6px 14px 12px;grid-template-columns:1fr auto;align-items:center}
.sl.is-flat .sl-hero{left:80%}
@media (prefers-reduced-motion:reduce){.sl *,.sl *::before,.sl *::after{animation-duration:.01ms!important;transition-duration:.01ms!important}.sl-plane{display:none}}
`;
