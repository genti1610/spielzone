export const CSS = `
.pb{position:absolute;inset:0;overflow:hidden;font-family:"Figtree",system-ui,sans-serif;font-size:15px;line-height:1.35;color:var(--ink);user-select:none;-webkit-user-select:none;text-align:left;touch-action:none;background:var(--floor);
--cream:#fff8ea;--line:#e6d3b1;--ink:#33200b;--red:#e02a1c;--red-deep:#94150b;--yellow:#ffcb2e;--floor:#18ab9f;--deep:#073f3a}
.pb *{box-sizing:border-box}
.pb [hidden]{display:none!important}
.pb p,.pb h2,.pb h3{margin:0}
.pb svg{display:block;flex:none}
.pb button{font:inherit;color:inherit;margin:0;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;letter-spacing:normal}
.pb :focus-visible{outline:3px solid #0b3d8f;outline-offset:2px}
.pb-stage{position:absolute;inset:0}
.pb-title,.pb h2,.pb-main,.pb-num{font-family:"Bricolage Grotesque",system-ui,sans-serif}

/* In the game */
.pb-hud{position:absolute;inset:0;pointer-events:none}
.pb-hud>div{position:absolute}
.pb-chip{background:var(--cream);border-radius:12px;box-shadow:inset 0 -3px 0 var(--line),0 3px 0 rgba(0,0,0,.12);padding:5px 11px 7px}
.pb-score{left:8px;top:7px;min-width:92px}
.pb-num{font-weight:800;font-size:21px;line-height:1.05;font-variant-numeric:tabular-nums}
.pb-score small{font-size:13px;font-weight:650;display:block;min-height:17px}
.pb-score small b{color:var(--red-deep)}
.pb-mid{left:50%;top:7px;transform:translateX(-50%);text-align:center;min-width:132px;max-width:46%}
.pb-mid b{display:block;font-size:14px;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb-mid small{font-size:13px;display:block}
.pb-hp{height:11px;border-radius:6px;background:#ecd9b8;margin:4px 0 3px;overflow:hidden;position:relative}
.pb-hp i{position:absolute;inset:0;background:var(--red);transform-origin:left;border-radius:6px;transition:transform .15s}
.pb-hp::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 33%,var(--cream) 33% 34.500%,transparent 34.500% 66%,var(--cream) 66% 67.500%,transparent 67.500%)}
.pb-lives{right:8px;top:7px;display:flex;gap:4px;align-items:center;min-height:44px;font-weight:800;font-size:18px}
.pb-lives i{width:17px;height:17px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#ff9d8f 0 16%,var(--red) 40%);box-shadow:0 0 0 2px #fff}
.pb-side{left:8px;right:8px;bottom:9px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.pb-pow{display:flex;align-items:center;gap:6px;font-weight:700;font-size:14px;padding:5px 10px 7px 7px;position:relative;overflow:hidden}
.pb-pow svg{width:20px;height:20px;color:#0c7f78}
.pb-pow.risk svg{color:#9b1f6d}
.pb-pow i{position:absolute;left:0;bottom:0;height:4px;width:100%;background:#0fa097;transform-origin:left}
.pb-pow.risk i{background:#9b1f6d}
.pb-ups{display:none}
.pb-hint{left:50%;transform:translate(-50%,-50%);width:max-content;max-width:94%;text-align:center;font-weight:700;font-size:15px;padding:7px 13px 9px;transition:opacity .25s}
.pb-pop{position:absolute;left:0;top:0;pointer-events:none;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:20px;color:#fff;white-space:nowrap;-webkit-text-stroke:5px var(--deep);paint-order:stroke fill;opacity:0}
.pb-pop.go{animation:pb-pop .8s ease-out}
.pb-pop.big{font-size:30px;color:var(--yellow)}
@keyframes pb-pop{0%{opacity:0;transform:translate(-50%,-20%) scale(.5)}14%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}70%{opacity:1;transform:translate(-50%,-105%) scale(1)}100%{opacity:0;transform:translate(-50%,-150%) scale(1)}}
.pb-banner{left:50%;top:56%;transform:translate(-50%,-50%);text-align:center;color:#fff;-webkit-text-stroke:8px var(--deep);paint-order:stroke fill;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:clamp(30px,8.500cqw,54px);line-height:1.05;white-space:nowrap;opacity:0}
.pb-banner small{display:block;font-size:.46em;margin-top:.25em;-webkit-text-stroke-width:6px;color:var(--yellow)}
.pb-banner.go{animation:pb-ban 1.7s ease-out}
@keyframes pb-ban{0%{opacity:0;transform:translate(-50%,-50%) scale(1.5)}12%{opacity:1;transform:translate(-50%,-50%) scale(1)}78%{opacity:1}100%{opacity:0;transform:translate(-50%,-70%) scale(.96)}}
.pb.wide .pb-score{left:auto;right:calc(100% - var(--fl) + 14px);top:16px;min-width:150px;padding:10px 16px 13px}
.pb.wide .pb-score .pb-num{font-size:34px}
.pb.wide .pb-score small{font-size:15px;min-height:20px}
.pb.wide .pb-mid{left:auto;right:calc(100% - var(--fl) + 14px);top:112px;transform:none;text-align:left;width:190px;min-width:0;max-width:none;padding:9px 16px 12px}
.pb.wide .pb-mid b{white-space:normal;font-size:16px}
.pb.wide .pb-lives{right:auto;left:calc(var(--fr) + 14px);top:16px;padding:10px 14px 13px}
.pb.wide .pb-side{left:calc(var(--fr) + 14px);right:auto;bottom:auto;top:78px;flex-direction:column;align-items:flex-start}
.pb.wide .pb-ups{display:flex;flex-wrap:wrap;gap:6px;left:auto;right:calc(100% - var(--fl) + 14px);bottom:16px;width:190px;justify-content:flex-end}
.pb-up{display:flex;align-items:center;gap:3px;padding:5px 8px 7px;font-weight:700;font-size:13px}
.pb.wide.low .pb-score{top:6px;min-width:0;padding:5px 11px 7px}.pb.wide.low .pb-score .pb-num{font-size:21px}
.pb.wide.low .pb-mid{top:68px;width:150px;padding:6px 11px 8px}
.pb.wide.low .pb-lives{top:6px;padding:5px 11px 7px}.pb.wide.low .pb-side{top:58px}
.pb.low .pb-hint{font-size:13px;padding:4px 10px 6px}
.pb.wide.low .pb-ups{width:150px;bottom:6px}

/* Screens: solid sweet-shop paper, never a veil over the field */
.pb-screen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:14px;padding:14px;pointer-events:none}
.pb-screen>*{pointer-events:auto}
.pb-title{display:flex;flex-direction:column;align-items:center;gap:5px;margin-bottom:auto;margin-top:clamp(8px,7cqh,64px);filter:drop-shadow(0 6px 0 rgba(0,0,0,.18))}
.pb-title span{display:flex;gap:5px}
.pb-title i{font-style:normal;font-weight:800;font-size:clamp(27px,min(9cqw,9cqh),58px);line-height:1;width:1.32em;height:1.22em;display:grid;place-items:center;border-radius:.26em;background:var(--c);color:var(--t);box-shadow:inset 0 -.13em 0 rgba(60,10,20,.24),inset 0 .09em 0 rgba(255,255,255,.55)}
.pb-title i:nth-child(odd){transform:translateY(-3px) rotate(-3deg)}.pb-title i:nth-child(3n){transform:translateY(2px) rotate(3deg)}
.pb-card{background:var(--cream);border-radius:22px;padding:16px;width:min(420px,100%);box-shadow:inset 0 -6px 0 var(--line),0 10px 0 rgba(0,0,0,.14);display:flex;flex-direction:column;gap:12px;max-height:100%}
.pb-card h2{font-size:27px;font-weight:800;line-height:1.05;letter-spacing:-.01em}
.pb-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pb-mode{background:#fff;border-radius:14px;padding:11px 13px 14px;text-align:left;min-height:76px;box-shadow:inset 0 0 0 2px var(--line),inset 0 -5px 0 var(--line)}
.pb-mode b{display:block;font-size:19px;font-weight:800;font-family:"Bricolage Grotesque",system-ui,sans-serif}
.pb-mode small{font-size:14px;line-height:1.25;display:block;color:#5d421d}
.pb-mode[aria-pressed=true]{background:#ffe08a;box-shadow:inset 0 0 0 3px var(--ink),inset 0 -6px 0 #e2a90c}
.pb-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pb-seg button{background:#fff;border-radius:12px;min-height:46px;padding-bottom:4px;font-weight:700;box-shadow:inset 0 0 0 2px var(--line),inset 0 -4px 0 var(--line)}
.pb-seg button[aria-pressed=true]{background:#0c7f78;color:#fff;box-shadow:inset 0 -5px 0 #07504b}
.pb-main{background:var(--red);color:#fff!important;border-radius:15px;font-weight:800!important;font-size:21px!important;min-height:58px;padding:0 18px 5px;box-shadow:inset 0 -6px 0 var(--red-deep),inset 0 2px 0 rgba(255,255,255,.35);width:100%}
.pb-main:hover{filter:brightness(1.07)}.pb-main:active{transform:translateY(3px);box-shadow:inset 0 -3px 0 var(--red-deep)}
.pb-row{display:flex;gap:10px}
.pb-quiet{flex:1;background:#fff;border-radius:12px;min-height:46px;padding:0 12px 4px;font-weight:700!important;box-shadow:inset 0 0 0 2px var(--line),inset 0 -4px 0 var(--line);display:inline-flex;align-items:center;justify-content:center;gap:7px}
.pb-quiet:hover{background:#fffdf7}
.pb.wide .pb-screen{justify-content:center}
.pb.wide .pb-title{margin:0}
.pb.low .pb-screen{flex-direction:row;align-items:center;gap:22px}
.pb.low .pb-title{margin:0;flex:0 1 auto}
.pb.low .pb-title i{font-size:clamp(22px,4.500cqw,34px)}
.pb.low .pb-card{gap:8px;padding:11px;overflow:auto}
.pb.low .pb-mode{min-height:58px;padding:7px 11px 10px}

.pb-map{width:min(560px,100%);min-height:0}
.pb-map header{display:flex;align-items:center;gap:10px}
.pb-map header h2{flex:1}
.pb-back{width:46px;height:46px;flex:none!important;padding:0 0 4px}
.pb-worlds{display:flex;flex-direction:column;gap:12px;overflow:auto;touch-action:pan-y;padding:2px 2px 8px;min-height:0}
.pb-world{border-radius:16px;padding:12px;background:var(--wf);color:var(--wi)}
.pb-world h3{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-size:19px;font-weight:800}
.pb-world p{font-size:14px;font-weight:600;margin-bottom:9px}
.pb-levels{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:8px}
.pb-lv{background:#fff8ea!important;color:#33200b!important;border-radius:11px;min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-weight:800!important;font-size:18px!important;box-shadow:inset 0 -5px 0 rgba(120,70,0,.24);padding:2px 0 6px}
.pb-lv.boss{background:#ffcb2e!important}
.pb-lv:disabled{opacity:.62;cursor:default}
.pb-stars{display:flex;gap:2px;color:#d8c4a0}
.pb-stars svg{width:15px;height:15px}
.pb-stars .on{color:#d27a00}
.pb-end .pb-stars{gap:8px;justify-content:center}
.pb-end .pb-stars svg{width:52px;height:52px}
.pb-end .pb-stars .on{color:#f5a800;animation:pb-star .5s cubic-bezier(.3,1.8,.5,1) backwards}
.pb-end .pb-stars .on:nth-child(2){animation-delay:.15s}.pb-end .pb-stars .on:nth-child(3){animation-delay:.3s}
@keyframes pb-star{from{transform:scale(0) rotate(-60deg)}}
.pb-facts{display:grid;grid-template-columns:1fr auto;gap:5px 12px;font-weight:600;font-size:15px}
.pb-facts b{text-align:right;font-variant-numeric:tabular-nums}
.pb-facts .no{color:#7b603a}
.pb-total{font-size:40px;text-align:center;font-weight:800;line-height:1}
.pb-picks{display:grid;gap:9px}
.pb-pick{display:grid;grid-template-columns:48px 1fr;gap:12px;align-items:center;text-align:left;background:#fff;border-radius:14px;padding:10px 12px 14px;min-height:76px;box-shadow:inset 0 0 0 2px var(--line),inset 0 -5px 0 var(--line);position:relative}
.pb-pick:hover,.pb-pick:focus-visible{background:#ffe9ad;box-shadow:inset 0 0 0 3px var(--ink),inset 0 -6px 0 #e2a90c}
.pb-pick span{width:48px;height:48px;border-radius:13px;background:#0c8a82;color:#fff;display:grid;place-items:center;box-shadow:inset 0 -4px 0 #07504b}
.pb-pick.risk span{background:#9b1f6d;box-shadow:inset 0 -4px 0 #5f0e41}
.pb-pick b{display:block;font-size:18px;font-weight:800;font-family:"Bricolage Grotesque",system-ui,sans-serif}
.pb-pick small{font-size:14.500px;line-height:1.3;display:block}
.pb-pick em{font-style:normal;font-weight:750;color:#9b1f6d}
@media (min-width:0){.pb.wide:not(.low) .pb-picks.three{grid-template-columns:repeat(3,1fr)}}
.pb.wide:not(.low) .pb-pickcard{width:min(660px,100%)}
.pb.wide:not(.low) .pb-pick{grid-template-columns:1fr;align-content:start;min-height:190px;padding:14px}
.pb.low .pb-picks{grid-template-columns:repeat(3,1fr)}
.pb.low .pb-pickcard{width:min(760px,100%)}
@media (prefers-reduced-motion:reduce){.pb-pop.go,.pb-banner.go{animation-timing-function:step-end}.pb-end .pb-stars .on{animation:none}}
`;
