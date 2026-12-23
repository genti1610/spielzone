// Clay look: thick rolled slabs, pressed letters, no straight edges.
export const CSS = `
.ar-srv{--ink:#0c3a34;--glow:#d5fae8;--pop:#a80b50;--bad:#9c1c1c;--star:#c47700;--ground:#42b894;--stick:#c4105f}
.ar-srv h1{font-size:clamp(38px,5vw,54px);font-weight:800;letter-spacing:-.03em;line-height:.95;display:flex;filter:drop-shadow(0 5px 0 rgba(12,58,52,.32))}
.ar-srv h1 span{display:inline-block;color:#c4105f;-webkit-text-stroke:7px #fff6e8;paint-order:stroke fill;transform:translateY(calc(sin(var(--i)*.9)*4px)) rotate(calc(sin(var(--i)*2.1)*4deg));animation:srv-in .5s calc(var(--i)*28ms) backwards cubic-bezier(.2,1.6,.4,1)}
.ar-srv h1 span:nth-child(3n+2){color:#0a7568}
.ar-srv h1 span:nth-child(3n){color:#b45300}
@keyframes srv-in{from{transform:translateY(-40px) scale(1.2,.6);opacity:0}}
.ar-srv.is-small h1{font-size:min(11.4vw,46px)}
.ar-srv.is-flat h1{font-size:30px}
.ar-srv:not(.is-small):not(.is-flat) .is-paper h1{font-size:40px}
.ar-srv .ar-big,.ar-srv .ar-go,.ar-srv .ar-act{color:#fff;border-radius:28px 34px 26px 36px/30px 26px 34px 28px;box-shadow:inset 0 5px 0 rgba(255,255,255,.28),inset 0 -7px 0 rgba(0,0,0,.14),0 6px 0 var(--edge),0 13px 16px rgba(12,58,52,.28);transition:transform .12s,box-shadow .12s}
.ar-srv .ar-big:active,.ar-srv .ar-go:active,.ar-srv .ar-act.is-down{transform:translateY(5px) scale(1.01,.97);box-shadow:inset 0 5px 0 rgba(255,255,255,.28),inset 0 -4px 0 rgba(0,0,0,.14),0 1px 0 var(--edge),0 4px 8px rgba(12,58,52,.28)}
.ar-srv .is-a{background:#c4105f;--edge:#80063b}
.ar-srv .is-b{background:#0a7568;--edge:#04463e;border-radius:34px 26px 36px 28px/26px 34px 28px 32px}
.ar-srv .is-c{background:#ffb81f;--edge:#b87500;color:#3a2300}
.ar-srv .ar-go,.ar-srv .ar-act{background:#c4105f;--edge:#80063b}
.ar-srv .ar-act{border-radius:50%}
.ar-srv .ar-skill button,.ar-srv .ar-seg button{background:#fff6e8;color:var(--ink);border-radius:16px 19px 15px 20px;box-shadow:0 3px 0 #cfe0cf}
.ar-srv .ar-skill button[aria-pressed=true],.ar-srv .ar-seg button[aria-pressed=true]{background:#0a7568;color:#fff;box-shadow:inset 0 3px 0 rgba(0,0,0,.2)}
.ar-srv .ar-looks button{border-radius:15px 18px 14px 18px;background:#fff6e8;box-shadow:0 3px 0 #cfe0cf}
.ar-srv .ar-looks button[aria-pressed=true]{box-shadow:0 0 0 4px #0c3a34;transform:scale(1.06)}
.ar-srv .is-paper{background:#fff6e8;border-radius:30px 36px 28px 38px/32px 28px 36px 30px;box-shadow:inset 0 -8px 0 #f0dfc4,0 8px 0 #0a7568,0 18px 26px rgba(12,58,52,.35)}
.ar-srv .is-paper .ar-seg button,.ar-srv .is-paper .ar-looks button{background:#f0e3cb;box-shadow:0 3px 0 #d9c6a3}
.ar-srv .is-paper .ar-seg button[aria-pressed=true]{background:#0a7568;box-shadow:inset 0 3px 0 rgba(0,0,0,.2)}
.ar-srv .ar-panel h2{color:#a80b50}
.ar-srv .ar-num{color:#0a7568}
.ar-srv .ar-plain,.ar-srv .ar-levels button{background:#f0e3cb;border-radius:18px 22px 17px 23px;box-shadow:0 4px 0 #d9c6a3}
.ar-srv .ar-levels button:disabled{opacity:.62}
.ar-srv .ar-levels b{border-radius:50%;box-shadow:inset 0 -4px 0 rgba(0,0,0,.12)}
.ar-srv .ar-round{background:#fff6e8;border-radius:50%;box-shadow:inset 0 -4px 0 #f0dfc4,0 4px 0 #0a7568}
.ar-srv .ar-me,.ar-srv .ar-goal,.ar-srv .ar-hint,.ar-srv .ar-fx span{background:#fff6e8;border-radius:18px 22px 17px 23px;box-shadow:inset 0 -4px 0 #f0dfc4,0 4px 0 rgba(12,58,52,.35)}
.ar-srv .ar-me{padding:6px 14px 8px}
.ar-srv .ar-me b{color:#a80b50}
.ar-srv .ar-goal i{background:#ecd9b8}
.ar-srv .ar-goal u{background:#c4105f}
.ar-srv .ar-map{box-shadow:0 0 0 4px #fff6e8,0 5px 0 4px rgba(12,58,52,.35)}
.ar-srv .ar-board{background:rgba(255,246,232,.93);border-radius:16px 20px 15px 20px;padding:4px 0 5px;box-shadow:0 4px 0 rgba(12,58,52,.35)}
.ar-srv .ar-board:empty{display:none}
.ar-srv .ar-board .is-me,.ar-srv .ar-ranks .is-me{background:#ffd98a}
.ar-srv .ar-ranks li{background:#f0e3cb;border-radius:14px 17px 13px 18px}
.ar-srv .ar-ranks li:first-child{background:#ffb81f}
.ar-srv .ar-wait{color:var(--ink);background:#ffd98a;border-radius:16px;padding:10px 14px}
.ar-srv .is-team1{color:#8f0743}
.ar-srv .is-team2{color:#04524a}
`;
