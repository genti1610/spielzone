// Jelly look: wobbling, glossy, round. White icing for everything that carries text.
export const CSS = `
.ar-zel{--ink:#4a0a22;--glow:#ffe6ec;--pop:#075266;--bad:#8f0a24;--star:#d1660a;--ground:#ff8ba5;--stick:#0a7089}
.ar-zel h1{font-size:clamp(46px,7vw,76px);font-weight:800;letter-spacing:-.05em;line-height:.9;display:flex}
.ar-zel h1 span{display:inline-block;color:#0a7089;-webkit-text-stroke:9px #fff;paint-order:stroke fill;filter:drop-shadow(0 5px 0 rgba(74,10,34,.3));animation:zel-wob 2.4s calc(var(--i)*-.27s) infinite ease-in-out;transform-origin:50% 100%}
.ar-zel h1 span:nth-child(4n+3){color:#c70f4d}
@keyframes zel-wob{0%,100%{transform:scale(1.05,.94)}50%{transform:scale(.95,1.07)}}
.ar-zel.is-small h1{font-size:min(17vw,66px)}
.ar-zel.is-flat h1{font-size:36px}
.ar-zel:not(.is-small):not(.is-flat) .is-paper h1{font-size:66px}
.ar-zel .ar-big,.ar-zel .ar-go,.ar-zel .ar-act{color:#fff;border-radius:40px;position:relative;background:linear-gradient(#0f8fae,#0a6a82 55%,#085567);box-shadow:inset 0 -9px 14px rgba(255,255,255,.22),inset 0 0 0 2px rgba(255,255,255,.18),0 9px 18px rgba(74,10,34,.35);transition:transform .25s cubic-bezier(.3,2.4,.5,1)}
.ar-zel .ar-big::before,.ar-zel .ar-go::before,.ar-zel .ar-act::before{content:"";position:absolute;left:22px;right:38%;top:6px;height:9px;border-radius:9px;background:rgba(255,255,255,.5);pointer-events:none}
.ar-zel .ar-act::before{left:22%;right:42%;top:9px;height:12px;transform:rotate(-18deg)}
.ar-zel .ar-big:active,.ar-zel .ar-go:active,.ar-zel .ar-act.is-down{transform:scale(1.05,.86)}
@media (hover:hover){.ar-zel .ar-big:hover,.ar-zel .ar-go:hover{transform:scale(1.025,.97)}}
.ar-zel .ar-big{padding:18px 18px 13px 26px!important}
.ar-zel.is-flat .ar-big{padding:7px 16px 8px 22px!important;min-height:54px}
.ar-zel.is-flat .ar-big::before{display:none}
.ar-zel .is-b{background:linear-gradient(#df1f60,#b80c45 55%,#930636)}
.ar-zel .is-c{background:linear-gradient(#ffb52e,#ff9d0a 55%,#ef8600);color:#3b1200}
.ar-zel .ar-act{border-radius:50%}
.ar-zel .ar-go{padding:16px 26px 10px!important}
.ar-zel .ar-act.is-1{background:linear-gradient(#df1f60,#b80c45 55%,#930636)}
.ar-zel .ar-skill button,.ar-zel .ar-seg button{background:#fff;border-radius:22px;box-shadow:0 4px 9px rgba(74,10,34,.18)}
.ar-zel .ar-skill button[aria-pressed=true],.ar-zel .ar-seg button[aria-pressed=true]{background:#4a0a22;color:#fff}
.ar-zel .ar-looks button{background:none;transition:transform .25s cubic-bezier(.3,2.4,.5,1)}
.ar-zel .ar-looks button[aria-pressed=true]{transform:scale(1.18);filter:drop-shadow(0 0 0 #fff) drop-shadow(0 0 3px #fff) drop-shadow(0 0 2px #4a0a22)}
.ar-zel .is-paper{background:#fff;border-radius:38px;box-shadow:inset 0 -10px 0 #ffe1e8,0 16px 30px rgba(74,10,34,.38)}
.ar-zel .ar-panel.is-paper{padding:22px 24px 26px}
.ar-zel.is-flat .ar-panel.is-paper{padding:12px 18px 16px}
.ar-zel .is-paper .ar-seg button{background:#ffe6ec;box-shadow:none}
.ar-zel .is-paper .ar-seg button[aria-pressed=true]{background:#4a0a22}
.ar-zel .ar-panel h2{color:#b80c45}
.ar-zel .ar-num{color:#0a7089}
.ar-zel .ar-plain,.ar-zel .ar-levels button{background:#ffe6ec;border-radius:26px}
.ar-zel .ar-levels button{border-radius:30px}
.ar-zel .ar-levels button:disabled{opacity:.62}
.ar-zel .ar-levels b{border-radius:50%;box-shadow:inset 0 -5px 8px rgba(255,255,255,.6),inset 0 0 0 1px rgba(74,10,34,.12)}
.ar-zel .ar-round{background:#fff;border-radius:50%;box-shadow:0 5px 12px rgba(74,10,34,.3)}
.ar-zel .is-paper .ar-round{background:#ffe6ec;box-shadow:none}
.ar-zel .ar-me,.ar-zel .ar-goal,.ar-zel .ar-hint,.ar-zel .ar-fx span{background:#fff;border-radius:24px;box-shadow:0 5px 12px rgba(74,10,34,.28)}
.ar-zel .ar-me{padding:7px 18px 8px}
.ar-zel .ar-me b{color:#0a7089}
.ar-zel .ar-goal i{background:#ffd3de}
.ar-zel .ar-goal u{background:#0f8fae}
.ar-zel .ar-map{box-shadow:0 0 0 5px #fff,0 6px 14px 4px rgba(74,10,34,.3)}
.ar-zel .ar-board{background:rgba(255,255,255,.93);border-radius:22px;padding:7px 5px;box-shadow:0 5px 12px rgba(74,10,34,.28)}
.ar-zel .ar-board li{border-radius:12px}
.ar-zel .ar-board:empty{display:none}
.ar-zel .ar-board .is-me,.ar-zel .ar-ranks .is-me{background:#bfe9f2}
.ar-zel .ar-ranks li{background:#fff0f3;border-radius:20px}
.ar-zel .ar-ranks li:first-child{background:#ffc552}
.ar-zel .ar-wait{background:#ffe6ec;border-radius:20px;padding:10px 16px}
.ar-zel .is-team1{color:#93063a}
.ar-zel .is-team2{color:#06485a}
`;
