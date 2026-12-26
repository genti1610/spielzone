// Kritzelraten: drawing pad on a sky blue desk, yellow pencil tin, red crayon line. Prefix kr-.
export const ICON = {
  brush: '<path d="m4 20 1.2-4.6L16 4.6a2.1 2.1 0 0 1 3 0l.4.4a2.1 2.1 0 0 1 0 3L8.6 18.8Z" fill="currentColor"/><path d="m14 7 3 3" stroke="var(--b,#fff)" stroke-width="1.6"/>',
  eraser: '<path d="M8.5 20 3.6 15.1a2 2 0 0 1 0-2.8l8.7-8.7a2 2 0 0 1 2.8 0l5.3 5.3a2 2 0 0 1 0 2.8L12 20Z" fill="currentColor"/><path d="m8 8 8 8M12 20h8" stroke="var(--b,#fff)" stroke-width="1.6"/><path d="M12.5 20.5H21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  fill: '<path d="M4 12.3 11.3 5l7.7 7.7-6.3 6.2a2 2 0 0 1-2.8 0L4 13Z" fill="currentColor"/><path d="M8.5 2.5 13 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M20.3 15.5s1.9 2.4 1.9 3.7a1.9 1.9 0 0 1-3.8 0c0-1.3 1.9-3.7 1.9-3.7Z" fill="currentColor"/>',
  undo: '<path d="M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
  send: '<path d="M4 12h14M12.5 5.5 19 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  heart: '<path d="M12 20.5S3.5 15.3 3.5 9.3A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.3c0 6-8.5 11.2-8.5 11.2Z" fill="var(--f,none)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
  eye: '<path fill="none" stroke="currentColor" stroke-width="2.2" d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
};
export const PENCIL = '<path d="M3 24 16 2 29 24V240H3Z" fill="#f2d3a2"/><path d="M12 8.8 16 2 20 8.8Q16 12 12 8.8Z" fill="var(--c)"/><path d="M3 24q4.3-5 8.7 0 4.3-5 8.7 0 4.3-5 8.6 0V240H3Z" fill="var(--c)"/><path d="M11.7 24v216M20.4 24v216" stroke="#000" stroke-opacity=".16" stroke-width="1.8"/><path d="M5.5 26v214" stroke="#fff" stroke-opacity=".4" stroke-width="2.5"/>';

export const CSS = `
.kr{position:absolute;inset:0;overflow:hidden;text-align:left;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;letter-spacing:normal;
--himmel:#58aee2;--papier:#fffdf6;--linie:#d5dfe8;--tinte:#1c2947;--tinte-2:#455777;--rot:#d32c1b;--rot-tief:#95180b;--gelb:#f8bf2c;--gelb-tief:#cf8f0a;--gruen:#1f7a45;--lila:#7238bd;
background-color:var(--himmel);color:var(--tinte);font:500 15px/1.35 "Figtree",system-ui,sans-serif}
.kr::before{content:"";position:absolute;inset:0;background-image:var(--korn),radial-gradient(110% 90% at 45% 30%,rgba(190,235,255,.4),transparent 60%,rgba(10,70,130,.22));pointer-events:none}
.kr *,.kr *::before,.kr *::after{box-sizing:border-box}
.kr [hidden]{display:none!important}
.kr svg{display:block;width:100%;height:100%}
:where(.kr) :where(h2,h3,p,ol,ul){margin:0;padding:0}
:where(.kr) :where(h2,h3){font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;line-height:1.1;letter-spacing:-.01em}
.kr button,.kr input,.kr textarea{font:inherit;color:inherit;margin:0;letter-spacing:normal}
.kr button{cursor:pointer;border:0;touch-action:manipulation}
.kr button:disabled{cursor:default}
.kr :focus-visible{outline:3px solid var(--tinte);outline-offset:2px;box-shadow:0 0 0 6px #fff}
.kr-btn{min-height:46px;padding:6px 15px 9px;border-radius:12px;background:var(--papier);box-shadow:inset 0 0 0 2px var(--linie),inset 0 -5px 0 var(--linie);font-weight:700!important;line-height:1.15;overflow-wrap:anywhere}
.kr-btn:hover:not(:disabled){background:#fff}
.kr-btn:active:not(:disabled){transform:translateY(2px)}
.kr-btn.is-main{background:var(--rot);color:#fff;box-shadow:inset 0 -5px 0 var(--rot-tief),0 4px 10px rgba(10,50,100,.25);font:800 18px/1.15 "Bricolage Grotesque",system-ui,sans-serif!important;min-height:54px}
.kr-btn.is-main:hover:not(:disabled){background:#df3a28}
.kr-btn:disabled{background:#e3e9ee;color:#5b6b85;box-shadow:inset 0 0 0 2px #cfd9e2}
.kr-btn.is-quiet{background:none;box-shadow:none;text-decoration:underline;text-underline-offset:3px;min-height:44px}
.kr input[type=text],.kr textarea{width:100%;min-width:0;border:3px solid var(--tinte);border-radius:12px;background:#fff;padding:10px 12px;font-size:17px;font-weight:600;user-select:text;-webkit-user-select:text}
.kr ::placeholder{color:#66768f;font-weight:500;opacity:1}
.kr textarea{resize:none;display:block}

/* Preparation and final ranking */
.kr-setup{position:absolute;inset:0}
.kr-hero{position:absolute;top:0;bottom:0;left:calc(50% + min(240px,23%));width:calc(100cqh*1.334);transform:translateX(-50%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 14%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 14%,#000 88%,transparent)}
.kr-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.kr-pup{position:absolute;width:3.5%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#f1eeec 66%,rgba(241,238,236,0) 74%);transform:translate(-50%,-50%)}
.kr-pup i{position:absolute;inset:23%;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,#17110f 16%);transform:translate(var(--ex,0),var(--ey,0));transition:transform .22s ease-out}
.kr-panel{position:absolute;left:18px;top:18px;bottom:18px;width:min(480px,46%);display:flex;flex-direction:column;background:var(--papier);border-radius:8px 18px 18px 8px;box-shadow:inset 0 -6px 0 var(--linie),0 16px 34px rgba(10,60,110,.38);padding-left:26px}
.kr-panel::before{content:"";position:absolute;left:7px;top:16px;bottom:18px;width:14px;background:radial-gradient(circle at 50% 50%,#3a8dc4 0 5.5px,#c9d6e0 6px 7px,transparent 7.5px) 0 0/14px 32px repeat-y}
.kr-panel>header{padding:16px 20px 8px 10px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.kr-panel h2{font-size:36px}
.kr-panel h2 svg{height:11px;width:170px;color:var(--rot);margin-top:1px}
.kr-room{font-size:13px;text-align:right;color:var(--tinte-2);line-height:1.2}
.kr-room b{display:block;font:800 20px/1.1 "Bricolage Grotesque",system-ui,sans-serif;color:var(--tinte);user-select:text;-webkit-user-select:text}
.kr-tabs{display:flex;gap:4px;padding:0 14px 0 4px;border-bottom:3px solid var(--gelb)}
.kr-tabs button{flex:1;min-height:44px;border-radius:11px 11px 0 0;background:none;font-weight:700;color:var(--tinte-2)}
.kr-tabs button[aria-selected=true]{background:var(--gelb);color:var(--tinte)}
.kr-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:14px 16px 14px 8px;scrollbar-width:thin;scrollbar-color:var(--linie) transparent}
.kr-foot{padding:10px 16px 20px 8px;border-top:2px solid var(--linie);display:grid;gap:8px}
.kr-foot p{font-size:14px;color:var(--tinte-2);font-weight:600}
.kr-wait{background:#fff0c4;border-radius:11px;padding:12px;text-align:center;font-weight:650;color:var(--tinte)!important}
.kr-block{margin-bottom:18px}
.kr-block h3{font-size:18px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.kr-block h3 small{font:600 13.5px/1.2 "Figtree",system-ui,sans-serif;color:var(--tinte-2)}
.kr-picks{display:grid;gap:8px}
.kr-pick{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;align-items:center;background:#fff;border-radius:13px;padding:8px 12px 12px 10px;text-align:left;box-shadow:inset 0 0 0 2px var(--linie),inset 0 -4px 0 1px var(--linie);line-height:1.25;min-height:60px;width:100%}
.kr-pick.no-art{grid-template-columns:1fr}
.kr-pick svg{width:52px;height:46px}
.kr-pick b{display:block;font-weight:750;font-size:16.5px}
.kr-pick span span{display:block;font-size:13.5px;color:var(--tinte-2)}
.kr-pick[aria-pressed=true]{background:#ffeeb6;box-shadow:inset 0 0 0 3px var(--tinte),inset 0 -6px 0 2px var(--gelb)}
.kr-pick[aria-pressed=true] span span{color:var(--tinte)}
.kr-pick:disabled{opacity:.62}
.kr-chips{display:flex;flex-wrap:wrap;gap:8px}
.kr-chips button,.kr-chips span{min-height:44px;padding:4px 14px 6px;border-radius:22px;background:#fff;box-shadow:inset 0 0 0 2px var(--linie);font-weight:650;display:flex;align-items:center;gap:6px}
.kr-chips span{min-height:36px;border-radius:10px;padding:4px 11px}
.kr-chips span.is-self{box-shadow:inset 0 0 0 2px var(--rot)}
.kr-chips span.is-off{opacity:.65;text-decoration:line-through}
.kr-chips button[aria-pressed=true]{background:var(--lila);color:#fff;box-shadow:inset 0 -3px 0 #4c1f85}
.kr-chips svg{width:16px;height:16px}
.kr-seg{display:flex;background:#e2ebf2;border-radius:12px;padding:3px;gap:2px}
.kr-seg button{flex:1;min-width:44px;min-height:44px;padding:0 9px;border-radius:9px;background:none;font-weight:650;white-space:nowrap}
.kr-seg button[aria-pressed=true]{background:#fff;box-shadow:inset 0 0 0 2px var(--tinte)}
.kr-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:56px;padding:7px 0;background:none;text-align:left;border-bottom:1.5px solid #e5edf3;flex-wrap:wrap}
.kr-row>span{flex:1 1 140px}
.kr-row b{display:block;font-weight:700}
.kr-row small{display:block;font-size:13.5px;color:var(--tinte-2)}
.kr-toggle{flex-wrap:nowrap}
.kr-toggle>i{flex:none;width:54px;height:30px;border-radius:15px;background:#93a5b8;position:relative}
.kr-toggle>i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .15s}
.kr-toggle[aria-checked=true]>i{background:var(--gruen)}
.kr-toggle[aria-checked=true]>i::after{left:27px}
.kr-names{display:grid;gap:7px}
.kr-names>div{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:8px;align-items:center}
.kr-names svg{height:42px;width:20px;margin:auto}
.kr-names .kr-btn{width:46px;padding:0 0 4px;font-size:20px}
.kr-rules{padding-left:20px;display:grid;gap:7px}
.kr-podium{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;align-items:end;height:210px;margin-bottom:6px;overflow:hidden}
.kr-podium div{display:grid;justify-items:center;text-align:center;font-weight:700;align-self:end;line-height:1.15}
.kr-podium svg{width:58px;height:var(--h);margin-top:4px;animation:kr-grow .8s cubic-bezier(.2,1.2,.4,1) both;animation-delay:var(--d)}
@keyframes kr-grow{from{transform:translateY(100%)}}
.kr-podium b{font:800 20px/1 "Bricolage Grotesque",sans-serif}
.kr-podium span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kr-rank{list-style:none;border-top:3px solid var(--tinte)}
.kr-rank li{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:8px;padding:9px 4px;border-bottom:1.5px solid #e5edf3;font-size:16px;align-items:baseline}
.kr-rank b{font:800 19px/1 "Bricolage Grotesque",sans-serif;font-variant-numeric:tabular-nums}
.kr-rank .is-self{font-weight:750}

/* Desk */
.kr-play{position:absolute;inset:0;display:grid;gap:10px 14px;padding:14px;grid-template-columns:176px minmax(0,1fr) minmax(220px,272px);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"slip slip slip" "people pad side" "people tools side"}
.kr-slip{grid-area:slip;position:relative;display:grid;grid-template-columns:minmax(90px,1fr) minmax(0,auto) minmax(90px,1fr);align-items:center;gap:10px;background:var(--papier);min-height:62px;padding:6px 16px;border-radius:4px;box-shadow:0 4px 10px rgba(10,60,110,.28);transform:rotate(-.25deg)}
.kr-slip::before{content:"";position:absolute;left:24%;top:-8px;width:92px;height:18px;margin-left:-46px;background:rgba(248,191,44,.82);transform:rotate(1.5deg);clip-path:polygon(0 0,3% 50%,0 100%,100% 100%,97% 50%,100% 0)}
.kr-slip>.r{font-size:14px;font-weight:650;color:var(--tinte-2);line-height:1.2}
.kr-slip>.m{text-align:center;min-width:0}
.kr-slip small{display:block;font-size:13.5px;font-weight:600;color:var(--tinte-2);line-height:1.25}
.kr-slip strong{display:block;font:800 26px/1.1 "Bricolage Grotesque",system-ui,sans-serif;overflow-wrap:anywhere}
.kr-slip strong.is-good{color:var(--gruen)}
.kr-time{justify-self:end;position:relative;display:grid;place-items:center;min-width:50px;height:44px;padding:0 8px;font:800 25px/1 "Bricolage Grotesque",system-ui,sans-serif;font-variant-numeric:tabular-nums}
.kr-time.is-low{color:#fff;background:var(--rot);border-radius:12px;animation:kr-puls 1s infinite}
@keyframes kr-puls{50%{transform:scale(1.08)}}
.kr-letters{display:flex;justify-content:center;gap:5px;font:800 23px/28px "Bricolage Grotesque",system-ui,sans-serif}
.kr-letters i{font-style:normal;flex:0 1 20px;min-width:0;border-bottom:3px solid var(--tinte);height:31px;text-align:center}
.kr-letters i.on{color:var(--rot);border-color:var(--rot);animation:kr-pop .4s}
.kr-letters i.gap{border:0;flex-basis:10px}
.kr-letters.is-long{gap:3px;font-size:17px}
@keyframes kr-pop{from{transform:scale(1.9)}}

.kr-people{grid-area:people;list-style:none;display:flex;flex-direction:column;gap:7px;overflow:auto;min-height:0;scrollbar-width:none;padding:2px}
.kr-people li{flex:none;display:grid;grid-template-columns:18px minmax(0,1fr) auto;align-items:center;gap:7px;background:var(--papier);border-radius:5px 12px 12px 5px;padding:5px 10px 6px 7px;min-height:42px;box-shadow:0 2px 6px rgba(10,60,110,.24);border-left:7px solid var(--c)}
.kr-people .i{width:18px;height:18px}
.kr-people .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650;line-height:1.15}
.kr-people b{font:800 17px/1 "Bricolage Grotesque",sans-serif;font-variant-numeric:tabular-nums}
.kr-people .is-draw{background:#ffe9a6;transform:translateX(5px)}
.kr-people .is-got{background:#cdeed8}
.kr-people .is-got .i{color:var(--gruen)}
.kr-people .is-off{opacity:.62}
.kr-people .is-self .n{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}

.kr-pad{grid-area:pad;position:relative;min-width:0;min-height:0;container-type:size;display:grid;place-items:center}
.kr-sheet{position:relative;width:min(100cqw - 10px,calc((100cqh - 32px)*4/3));padding-top:20px;margin-bottom:8px}
.kr-sheet::before,.kr-sheet::after{content:"";position:absolute;inset:8px 0 0;background:#f1f3f2;border-radius:3px 3px 8px 8px;box-shadow:0 8px 18px rgba(10,60,110,.3);transform:rotate(.9deg) translate(3px,5px)}
.kr-sheet::after{background:#fbfbf8;transform:rotate(-.5deg) translate(-2px,3px);box-shadow:none}
.kr-ring{position:absolute;left:0;right:0;top:0;height:28px;z-index:3;pointer-events:none;background:radial-gradient(ellipse 4px 12px at 50% 12px,transparent 68%,#5c6b7d 72% 96%,transparent 100%) 50% 0/26px 28px repeat-x,radial-gradient(circle at 50% 22px,#bcc8d2 0 4px,transparent 4.5px) 50% 0/26px 28px repeat-x}
.kr-face{position:relative;z-index:2;background:#fff;border-radius:3px 3px 8px 8px;overflow:hidden;padding-top:9px;box-shadow:0 1px 0 #d6dde2}
.kr canvas.kr-canvas{display:block;width:100%;height:auto;aspect-ratio:4/3;max-width:none;max-height:none;background:#fff;touch-action:none;border-radius:0}
.kr canvas.kr-live{cursor:crosshair}
.kr-over{position:absolute;inset:0;z-index:4;display:grid;place-items:center;overflow:auto;background:var(--papier);background-image:linear-gradient(#dbe8f1 1px,transparent 1px),linear-gradient(90deg,#dbe8f1 1px,transparent 1px);background-size:22px 22px;padding:20px 12px 10px;touch-action:pan-y;animation:kr-blatt .35s cubic-bezier(.2,.8,.3,1)}
.kr-over.is-note{background-color:#fff7d6}
@keyframes kr-blatt{from{transform:translateY(-60%) rotate(-3deg);opacity:0}}
.kr-over>div{width:min(420px,100%);display:grid;gap:8px;text-align:center}
.kr-over h3{font-size:clamp(20px,6cqw,31px);overflow-wrap:anywhere}
.kr-over p{font-weight:600;color:var(--tinte-2)}
.kr-choices{display:grid;gap:7px}
.kr-choice{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:50px;padding:6px 14px 10px;border-radius:12px;background:#fff;box-shadow:inset 0 0 0 2.5px var(--tinte),inset 0 -5px 0 1px var(--c);font:800 20px/1.1 "Bricolage Grotesque",system-ui,sans-serif!important;text-align:left}
.kr-choice:hover{background:#fff5d2}
.kr-choice small{font:650 13.5px/1.1 "Figtree",sans-serif;text-align:right;flex:none}
.kr-gains{list-style:none;display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.kr-gains li{background:#fff;border-radius:8px;padding:4px 10px;box-shadow:inset 0 0 0 2px var(--linie);font-weight:650}
.kr-gains b{color:var(--gruen)}
.kr-hand{font:700 clamp(22px,8cqw,42px)/1.15 "Bricolage Grotesque",system-ui,sans-serif;overflow-wrap:anywhere;transform:rotate(-1.5deg)}

.kr-tools{grid-area:tools;position:relative;background:var(--gelb);border-radius:14px;padding:8px 10px 0;box-shadow:inset 0 0 0 3px #ffd766,inset 0 -8px 0 var(--gelb-tief),0 8px 16px rgba(10,60,110,.3);display:grid;gap:6px;justify-self:center;width:100%;max-width:760px}
.kr-row2{display:flex;gap:6px;justify-content:center}
.kr-tool{flex:1 1 44px;max-width:84px;min-width:0;height:44px;border-radius:10px;background:#fff6d8;box-shadow:inset 0 -3px 0 #e6c66b;display:grid;place-items:center;--b:#fff6d8}
.kr-tool svg{width:25px;height:25px}
.kr-tool i{border-radius:50%;background:currentColor}
.kr-tool[aria-pressed=true]{background:var(--tinte);color:#fff;box-shadow:none;--b:var(--tinte)}
.kr-tool:disabled{opacity:.5}
.kr-pencils{display:grid;grid-template-columns:repeat(16,minmax(0,1fr));height:62px;overflow:clip;margin:0 -4px;padding:0 2px;border-top:4px solid var(--gelb-tief);background:linear-gradient(#b87a05,#dd9f1a);border-radius:9px 9px 0 0}
.kr .kr-pencils button{background:none;padding:0;min-width:0;height:74px;transform:translateY(19px);transition:transform .16s cubic-bezier(.2,1.6,.4,1)}
.kr-pencils button:hover{transform:translateY(13px)}
.kr .kr-pencils button[aria-pressed=true]{transform:translateY(2px)}
.kr-pencils svg{width:100%;height:74px;max-width:44px;margin:auto}
.kr-pencils button[aria-pressed=true] svg{filter:drop-shadow(0 0 0 #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff)}

.kr-side{grid-area:side;min-height:0;display:flex;flex-direction:column;gap:8px}
.kr-log{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;background:var(--papier);border-radius:5px;padding:8px 12px;box-shadow:0 4px 10px rgba(10,60,110,.28);background-image:repeating-linear-gradient(transparent 0 27px,#e1ebf2 27px 28px);background-attachment:local;font-size:15px;line-height:28px;background-position:0 8px}
.kr-log p{overflow-wrap:anywhere}
.kr-log b{font-weight:750}
.kr-log .is-sys{color:var(--tinte-2);font-size:14px}
.kr-log .is-good{color:var(--gruen);font-weight:750}
.kr-log .is-close{color:#a13a00;font-weight:750}
.kr-log .is-inner{color:var(--lila)}
.kr-say{display:grid;grid-template-columns:minmax(0,1fr) 54px;gap:7px;flex:none}
.kr .kr-say input{height:52px}
.kr-say button{border-radius:12px;background:var(--rot);color:#fff;box-shadow:inset 0 -5px 0 var(--rot-tief);padding:12px 14px 16px}
.kr-card{background:var(--papier);border-radius:12px;padding:12px 14px 14px;box-shadow:0 4px 10px rgba(10,60,110,.28);display:grid;gap:9px}
.kr-card p{font-weight:600}
.kr-who{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:7px}
.kr-pair{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px}
.kr-heart{display:flex;align-items:center;gap:7px;padding-inline:14px!important;color:var(--rot)!important}
.kr-heart svg{width:24px;height:24px}
.kr-heart[aria-pressed=true]{--f:currentColor;background:#ffe3df}
.kr-gone{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:10;background:#ffe9a6;border-radius:10px;padding:8px 14px;font-weight:650;box-shadow:0 4px 10px rgba(10,60,110,.4);text-align:center;width:max-content;max-width:92%}
.kr-konf{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:8}
.kr-konf i{position:absolute;top:-24px;border-radius:2px;animation:kr-fall 2.5s cubic-bezier(.3,.2,.7,1) both}
@keyframes kr-fall{to{transform:translate(var(--dx),110cqh) rotate(var(--r))}}
.kr-stempel{position:absolute;right:7%;top:12%;z-index:5;pointer-events:none;font:800 clamp(22px,8cqw,44px)/1 "Bricolage Grotesque",sans-serif;color:var(--gruen);border:5px solid var(--gruen);border-radius:12px;padding:8px 16px 11px;background:rgba(255,255,255,.88);transform:rotate(8deg);animation:kr-stempel 1.6s cubic-bezier(.2,1.4,.4,1) both}
@keyframes kr-stempel{0%{transform:rotate(16deg) scale(2.6);opacity:0}16%,78%{transform:rotate(8deg);opacity:1}100%{transform:rotate(8deg);opacity:0}}

/* No people column while the phone is wide but low */
.kr.is-flat .kr-play{padding:6px calc(6px + env(safe-area-inset-right,0px)) calc(6px + env(safe-area-inset-bottom,0px)) calc(6px + env(safe-area-inset-left,0px));gap:6px;grid-template-columns:minmax(0,1fr) 250px;grid-template-rows:auto minmax(0,1fr);grid-template-areas:"pad slip" "pad side"}
.kr.is-flat .kr-slip{min-height:44px;padding:3px 8px;grid-template-columns:minmax(0,1fr) auto}.kr.is-flat .kr-slip>.r{display:none}.kr.is-flat .kr-slip>.m{text-align:left}
.kr.is-flat .kr-slip strong{font-size:19px}.kr.is-flat .kr-letters{justify-content:flex-start;font-size:16px;gap:3px}.kr.is-flat .kr-letters i{height:27px}
.kr.is-flat .kr-people{display:none}
.kr.is-flat.is-draw .kr-play{grid-template-columns:minmax(0,1fr) 300px;grid-template-rows:auto auto minmax(0,1fr);grid-template-areas:"pad slip" "pad tools" "pad side"}
.kr.is-flat .kr-pencils{grid-template-columns:repeat(8,minmax(0,1fr));height:100px}.kr.is-flat .kr-pencils button{height:62px;margin-bottom:-18px;transform:translateY(10px)}.kr.is-flat .kr-pencils button[aria-pressed=true]{transform:translateY(-1px)}
.kr.is-flat .kr-side{overflow-y:auto}.kr.is-flat.is-draw .kr-card>p:first-child{display:none}.kr.is-flat .kr-card{padding:8px}
.kr.is-flat .kr-row2{flex-wrap:wrap}.kr.is-flat .kr-tool{flex-basis:17%}
.kr.is-flat .kr-panel{left:calc(8px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:58%}
.kr.is-flat .kr-panel>header{padding:8px 16px 4px 10px}.kr.is-flat .kr-panel h2{font-size:24px}.kr.is-flat .kr-panel h2 svg{display:none}
.kr.is-flat .kr-foot{padding:6px 14px 12px 8px;grid-template-columns:1fr auto;align-items:center}
.kr.is-flat .kr-hero{left:80%}

/* Upright */
.kr.is-tall .kr-side{justify-content:flex-end}
.kr.is-tall .kr-play{padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));gap:7px;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr) auto;grid-template-areas:"slip" "people" "pad" "side" "tools"}
.kr.is-tall .kr-pad{height:calc((100cqw - 26px)*.75 + 42px);max-height:52cqh}
.kr.is-tall .kr-slip{min-height:58px;padding:6px 6px 6px 12px;grid-template-columns:minmax(0,1fr) auto}
.kr.is-tall .kr-slip>.m{text-align:left}.kr.is-tall .kr-letters{justify-content:flex-start}
.kr.is-tall .kr-slip>.r{position:absolute;right:66px;top:7px;font-size:13px}
.kr.is-tall .kr-slip strong{font-size:23px}
.kr.is-tall .kr-people{flex-direction:row;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;gap:6px}
.kr.is-tall .kr-people li{min-height:36px;max-width:150px;padding:3px 9px 4px 6px;border-left-width:5px}
.kr.is-tall .kr-people .is-draw{transform:none}.kr.is-tall .kr-slip::before{display:none}.kr.is-tall .kr-people li{display:flex}.kr.is-tall .kr-people .i:empty{display:none}
.kr.is-tall .kr-tools{padding:7px 7px 0;border-radius:14px 14px 0 0;margin-bottom:calc(-8px - env(safe-area-inset-bottom,0px));width:auto;justify-self:stretch;max-width:none;margin-inline:-2px}
.kr.is-tall .kr-row2{gap:4px}
.kr.is-tall .kr-tool{max-width:none}
.kr.is-tall .kr-pencils{grid-template-columns:repeat(8,minmax(0,1fr));height:calc(130px + env(safe-area-inset-bottom,0px))}
.kr.is-tall .kr-pencils button{height:62px;margin-bottom:-14px;transform:translateY(14px)}
.kr.is-tall .kr-pencils button[aria-pressed=true]{transform:translateY(0)}
.kr.is-tall .kr-log{line-height:24px;background-image:repeating-linear-gradient(transparent 0 23px,#e1ebf2 23px 24px);padding:5px 11px;background-position:0 5px}
.kr.is-tall .kr-hero{left:0;top:0;right:0;bottom:auto;width:100%;height:auto;aspect-ratio:1.42;transform:none;-webkit-mask-image:linear-gradient(#000 80%,transparent);mask-image:linear-gradient(#000 80%,transparent)}
.kr.is-tall .kr-hero>div{position:absolute;left:0;right:0;top:-14%;aspect-ratio:1.334}
.kr.is-tall .kr-panel{left:0;right:0;bottom:0;width:auto;top:min(54cqw,27cqh);border-radius:16px 16px 0 0;padding:20px 0 0}
.kr.is-tall .kr-panel::before{left:10px;right:10px;width:auto;top:4px;bottom:auto;height:16px;background:radial-gradient(circle at 50% 50%,#3a8dc4 0 5.5px,#c9d6e0 6px 7px,transparent 7.5px) 50% 0/30px 16px repeat-x}
.kr.is-tall .kr-panel>header{padding:6px 18px 4px}
.kr.is-tall .kr-panel h2{font-size:31px}
.kr.is-tall .kr-tabs{padding:0 12px}
.kr.is-tall .kr-scroll{padding:14px}
.kr.is-tall .kr-foot{padding:10px 14px calc(14px + env(safe-area-inset-bottom,0px))}
.kr.is-kb .kr-people{display:none}
.kr.is-kb.is-tall .kr-play{gap:5px;grid-template-rows:auto minmax(0,1fr) minmax(52px,auto);grid-template-areas:"slip" "pad" "side";padding-bottom:6px}
.kr.is-kb.is-tall .kr-pad{height:auto;max-height:none}
.kr.is-kb.is-tall .kr-slip{min-height:46px;padding:2px 6px 2px 12px}
.kr.is-kb.is-tall .kr-slip::before{display:none}
.kr.is-kb.is-tall .kr-log{flex:0 0 62px}
.kr.is-kb.is-tall .kr-panel{top:0;border-radius:0}
.kr-hero>div{position:absolute;inset:0}
@media (prefers-reduced-motion:reduce){.kr *,.kr *::before,.kr *::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;
