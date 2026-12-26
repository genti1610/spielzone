// Caption Clash: a plum wall at night, prints with a paper border hung under one lamp, one coral signal colour. Prefix mm-.
export const ICON = {
  check: '<path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
  no: '<path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  dice: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  save: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  share: '<path d="M12 15V4M7.5 8 12 3.5 16.5 8M6 12H5v8h14v-8h-1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  crown: '<path d="M4 18 2.5 7l5.5 4L12 4l4 7 5.5-4L20 18Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
};
const pic = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${f}" stroke="#1b1420" stroke-width="2.4"/>`;
const hills = (x, y, k = 1) => `<path d="M${x} ${y}l${6 * k}-${8 * k} ${5 * k} ${5 * k} ${3 * k}-${3 * k} ${5 * k} ${6 * k}Z" fill="#1b1420"/>`;
export const MODE_ART = {
  solo: `<g transform="rotate(-8 16 24)">${pic(3, 10, 24, 20, '#3f8783')}${hills(6, 27)}</g><g transform="rotate(7 40 22)">${pic(28, 9, 24, 20, '#dda230')}<circle cx="40" cy="19" r="5" fill="#1b1420"/></g>`,
  same: `${pic(14, 3, 28, 22, '#e2725a')}${hills(18, 22, 1.1)}<path d="M12 33h9M24 33h9M36 33h9M12 39h7M24 39h9M36 39h6" stroke="#f6ecda" stroke-width="3" stroke-linecap="round"/>`,
  line: `<rect x="4" y="3" width="48" height="13" rx="2" fill="#f6ecda" stroke="#1b1420" stroke-width="2.4"/><path d="M10 9.5h26" stroke="#1b1420" stroke-width="3" stroke-linecap="round"/>${pic(3, 23, 14, 15, '#5b7590')}${pic(21, 23, 14, 15, '#e2725a')}${pic(39, 23, 14, 15, '#8a8c49')}`,
  chill: `${pic(6, 6, 30, 24, '#8d5f84')}<path d="M14 18q3 3 6 0m4 0q3 3 6 0" stroke="#1b1420" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M40 12h8l-8 9h8M44 27h6l-6 7h6" fill="none" stroke="#f6ecda" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,
};

const HEAD = '"Bricolage Grotesque",system-ui,sans-serif';
export const CSS = `
.mm{position:absolute;inset:0;overflow:hidden;text-align:left;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;
--wand:#23172b;--tief:#170e1d;--brett:#2f2139;--kante:#4a3757;--papier:#f6ecda;--leise:#c9b8c9;--koralle:#ff8064;--tinte:#1b1420;
background:radial-gradient(75% 85% at 62% -8%,rgba(255,176,140,.30),rgba(255,128,100,.07) 46%,transparent 72%),radial-gradient(circle,rgba(10,4,16,.32) 1.6px,transparent 2px) 0 0/11px 11px,linear-gradient(#2b1c34,var(--tief));color:var(--papier);font:500 15px/1.4 "Figtree",system-ui,sans-serif}
.mm *,.mm *::before,.mm *::after{box-sizing:border-box}
.mm [hidden]{display:none!important}
.mm svg{display:block;width:100%;height:100%}
:where(.mm) :where(h2,h3,p,ol,ul){margin:0;padding:0;list-style:none}
:where(.mm) :where(h2,h3){font-family:${HEAD};font-weight:800;line-height:1.05;letter-spacing:-.015em}
.mm button,.mm input{font:inherit;color:inherit;margin:0;letter-spacing:normal}
.mm button{cursor:pointer;border:0;touch-action:manipulation}
.mm button:disabled{cursor:default}
.mm :focus-visible{outline:3px solid var(--papier);outline-offset:2px}
.mm-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:8px 16px;border-radius:8px;background:#44324f;font-weight:700!important;line-height:1.15;box-shadow:inset 0 0 0 1.5px #69517a,0 3px 0 var(--tief)}
.mm-btn svg{width:20px;height:20px;flex:none}
.mm-btn:hover:not(:disabled){background:#523d5f}
.mm-btn:active:not(:disabled){transform:translateY(2px);box-shadow:inset 0 0 0 1.5px #69517a,0 1px 0 var(--tief)}
.mm-btn:disabled{background:#33253d;color:#a593a8;box-shadow:inset 0 0 0 1.5px #47364f}
.mm-btn.is-main{background:var(--koralle);color:var(--tinte);box-shadow:0 4px 0 #a3402c;font:800 19px/1.1 ${HEAD}!important;min-height:54px}
.mm-btn.is-main:hover:not(:disabled){background:#ff957c}
.mm-btn.is-main:active:not(:disabled){box-shadow:0 1px 0 #a3402c}
.mm-btn.is-main:disabled{background:#5a3b44;color:#d9bfc0;box-shadow:none}
.mm-btn.is-quiet{background:none;box-shadow:none;min-height:44px;padding:4px 10px;text-decoration:underline;text-underline-offset:4px;color:var(--papier)}
.mm-btn.is-quiet:hover{background:rgba(255,255,255,.07)}
.mm input[type=text]{width:100%;min-width:0;height:50px;border:2px solid var(--kante);border-radius:8px;background:var(--papier);color:var(--tinte);padding:0 13px;font-size:17px;font-weight:600;user-select:text;-webkit-user-select:text}
.mm input[type=text]:focus{border-color:var(--koralle);outline:2px solid var(--koralle);outline-offset:0}
.mm input[type=text]:read-only{background:#cdbfb9}
.mm ::placeholder{color:#75636f;font-weight:500;opacity:1}
.mm-hint{font-size:14px;color:var(--leise)}
.mm-face{display:block;width:30px;height:30px;border-radius:50%;flex:none;box-shadow:0 0 0 2px var(--tinte)}
.mm-face.is-big{width:58px;height:58px}

/* prints */
.mm canvas.mm-pic{display:block;width:100%;height:100%;max-width:none;max-height:none;background:#2d2433}
.mm-frame{position:relative;aspect-ratio:4/3;background:var(--papier);padding:0;box-shadow:0 0 0 7px var(--papier),0 0 0 9px var(--tinte),0 16px 30px 4px rgba(8,2,14,.6)}
.mm-fit{container-type:size;display:grid;place-items:center;min-width:0;min-height:0;padding:0}
.mm-fit>.mm-frame{width:min(calc(100cqw - 24px),calc(133.33cqh - 32px))}

/* preparation */
.mm-setup{position:absolute;inset:0}
.mm-panel{position:absolute;left:20px;top:20px;bottom:20px;width:min(470px,44%);display:flex;flex-direction:column;background:var(--brett);border-radius:12px;box-shadow:inset 0 0 0 1.5px var(--kante),0 20px 40px rgba(6,0,12,.5)}
.mm-panel>header{padding:20px 22px 12px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.mm-panel h2{font-size:46px;line-height:.86;letter-spacing:-.035em}
.mm-panel h2 em{font-style:normal;color:var(--koralle)}
.mm-room{font-size:13px;text-align:right;color:var(--leise);line-height:1.2}
.mm-room b{display:block;font:800 21px/1.15 ${HEAD};color:var(--papier);user-select:text;-webkit-user-select:text}
.mm-tabs{display:flex;padding:0 14px;border-bottom:1.5px solid var(--kante)}
.mm-tabs button{flex:1;min-height:46px;background:none;font-weight:700;color:var(--leise);position:relative}
.mm-tabs button[aria-selected=true]{color:var(--papier)}
.mm-tabs button[aria-selected=true]::after{content:"";position:absolute;left:10px;right:10px;bottom:-2px;height:4px;background:var(--koralle)}
.mm-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:16px 20px;scrollbar-width:thin;scrollbar-color:var(--kante) transparent}
.mm-foot{padding:12px 20px 20px;border-top:1.5px solid var(--kante);display:grid;gap:12px}
.mm-go{display:grid;gap:9px}
.mm-go p,.mm-sum{font-size:14px;color:var(--leise);font-weight:600}
.mm-sum{margin-top:12px}
.mm-wait{background:#44324f;border-radius:8px;padding:13px;text-align:center;font-weight:650}
.mm-in{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;padding:3px}
.mm-in li{display:grid;justify-items:center;gap:3px;width:52px;flex:none;font-size:12.5px;font-weight:650;color:var(--leise)}
.mm-in .mm-face{width:38px;height:38px}
.mm-in span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mm .is-off{opacity:.45}
.mm-block h3{font-size:19px;margin-bottom:10px}
.mm-picks{display:grid;gap:8px}
.mm-pick{display:grid;grid-template-columns:56px minmax(0,1fr);gap:14px;align-items:center;background:#3a2a45;border-radius:9px;padding:10px 12px;text-align:left;box-shadow:inset 0 0 0 1.5px var(--kante);line-height:1.3;min-height:64px;width:100%}
.mm-pick svg{height:44px}
.mm-pick b{display:block;font:800 17px/1.2 ${HEAD}}
.mm-pick span span{font-size:14px;color:var(--leise)}
button.mm-pick:hover{background:#453252}
.mm-pick.is-on{background:#4d2f3f;box-shadow:inset 0 0 0 3px var(--koralle)}
.mm-pick.is-on span span{color:#ecd9d6}
.mm-row{display:grid;gap:8px;padding:12px 0;border-bottom:1.5px solid var(--kante)}
.mm-row:first-child{padding-top:0}.mm-row:last-child{border:0}
.mm-row b{display:block;font-weight:750;font-size:16px}
.mm-row small{font-size:13.5px;color:var(--leise)}
.mm-seg{display:flex;gap:6px}
.mm-seg button{flex:1;min-height:44px;border-radius:7px;background:#3a2a45;font-weight:750;box-shadow:inset 0 0 0 1.5px var(--kante)}
.mm-seg button[aria-pressed=true]{background:var(--koralle);color:var(--tinte);box-shadow:none}
.mm-rules{display:grid;gap:11px;counter-reset:r}
.mm-rules li{counter-increment:r;display:grid;grid-template-columns:28px 1fr;font-size:15.5px}
.mm-rules li::before{content:counter(r);font:800 17px/1.35 ${HEAD};color:var(--koralle)}
.mm-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:12px;margin-top:14px}
.mm-thumb{position:relative;font-size:13px;color:var(--leise)}
.mm-thumb canvas.mm-pic{height:auto;aspect-ratio:4/3;box-shadow:0 0 0 3px var(--papier)}
.mm-thumb small{display:block;margin-top:7px;font-size:13px}
.mm-thumb.is-wait canvas{opacity:.5}
.mm-x{position:absolute;right:-4px;top:-4px;width:44px;height:44px;background:none!important;padding:8px;color:var(--papier)}
.mm-x svg{background:var(--tinte);border-radius:50%;padding:6px;box-shadow:0 0 0 2px var(--papier)}
.mm-add{aspect-ratio:4/3;display:grid;place-content:center;justify-items:center;gap:5px;border-radius:6px;background:none;color:var(--papier);font-weight:700!important;border:2px dashed #8a7196!important}
.mm-add:hover{background:rgba(255,255,255,.05)}
.mm-add svg{width:28px;height:28px}
.mm-hero{position:absolute;left:calc(min(490px,44% + 20px));right:0;top:0;bottom:0;display:grid;place-items:center}
.mm-hero .mm-frame{grid-area:1/1;width:min(80%,calc(100cqh*.86));transform:rotate(var(--r));animation:mm-hang .55s cubic-bezier(.2,1.1,.4,1)}
.mm-hero .mm-frame::before,.is-hung::before{content:"";position:absolute;z-index:1;left:calc(50% - 46px);top:-20px;width:92px;height:27px;background:rgba(255,206,150,.78);transform:rotate(-2.5deg);box-shadow:0 2px 4px rgba(0,0,0,.3)}
@keyframes mm-hang{from{transform:translateY(-46px) rotate(calc(var(--r,0deg) + 7deg)) scale(1.06);opacity:0}}

/* playing */
.mm-play{position:absolute;inset:0;display:grid;grid-template-rows:auto auto minmax(0,1fr);padding:12px 20px 14px;gap:8px}
.mm-top{display:flex;align-items:center;gap:12px;min-height:50px}
.mm-title{flex:1;min-width:0}
.mm-title b{display:block;font:800 25px/1.05 ${HEAD};letter-spacing:-.02em}
.mm-title small{font-size:14px;color:var(--leise);font-weight:600}
.mm-time{min-width:78px;height:50px;padding:0 12px;border-radius:8px;display:grid;place-items:center;background:var(--papier);color:var(--tinte);font:800 28px/1 ${HEAD};font-variant-numeric:tabular-nums}
.mm-time.is-low{background:var(--koralle);animation:mm-beat 1s infinite}
@keyframes mm-beat{50%{transform:scale(1.06)}}
.mm-people{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding:2px}
.mm-people li{display:flex;align-items:center;gap:7px;flex:none;height:38px;padding:0 12px 0 5px;border-radius:20px;background:var(--brett);font-weight:650;font-size:14px;box-shadow:inset 0 0 0 1.5px var(--kante)}
.mm-people span{max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mm-people .is-self{box-shadow:inset 0 0 0 2px var(--papier)}
.mm-people b{font:800 15px/1 ${HEAD}}
.mm-people small{color:var(--leise)}
.mm-people .ok{width:20px;height:20px;padding:3px;border-radius:50%;background:var(--koralle);color:var(--tinte)}
.mm-top{grid-row:1}.mm-people{grid-row:2;min-width:0}.mm-stage{grid-row:3;position:relative;min-height:0;min-width:0}
.mm-center{height:100%;display:grid;place-content:center;justify-items:center;gap:12px;text-align:center;font-size:17px}
.mm-center h2{font-size:32px}
.mm-prompt{background:var(--papier);color:var(--tinte);padding:12px 16px;font:800 21px/1.18 ${HEAD};border-radius:3px;box-shadow:0 5px 0 rgba(8,2,14,.4);text-wrap:balance}
.mm-write{height:100%;display:grid;grid-template-columns:minmax(0,1fr) min(370px,36%);gap:22px}
.mm-side{min-width:0;display:flex;flex-direction:column;justify-content:center;gap:12px;min-height:0}
.mm-field{display:flex;align-items:center;gap:10px}
.mm-field>span{width:18px;font:800 19px/1 ${HEAD};color:var(--koralle);text-align:center}
.mm-acts{display:flex;gap:10px}
.mm-acts .mm-btn{flex:1;min-height:54px}
.mm-acts [data-k=submit]{flex:1.3}
.mm-handles{position:absolute;inset:0}
.mm-handle{position:absolute;padding:0;background:none;border-radius:5px;border:2px dashed rgba(255,250,240,.6)!important;box-shadow:0 0 0 1.5px rgba(27,20,32,.45);touch-action:none!important;cursor:grab!important}
.mm-handle.is-empty{background:rgba(27,20,32,.36)}
.mm-handle:hover{border-color:#fff!important}
.mm-handle.is-active,.mm-handle.is-drag{border:2.5px solid var(--koralle)!important}
.mm-handle.is-drag{cursor:grabbing!important}
.mm-handle span{display:none;color:#fffaf0;font:800 clamp(14px,3.2cqw,24px)/1 ${HEAD};text-shadow:0 1px 4px var(--tinte)}
.mm-handle.is-empty span{display:inline}
.is-locked .mm-handle{display:none}
.mm-empty{position:absolute;inset:0;display:grid;place-items:center;font:800 24px/1.2 ${HEAD};color:var(--tinte);text-align:center;padding:20px}
.mm-choices{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;padding:4px}
.mm-choice{padding:0;aspect-ratio:4/3;background:#3a2a45;box-shadow:0 0 0 3px var(--papier);overflow:hidden;min-height:44px}
.mm-choice[aria-pressed=true]{box-shadow:0 0 0 6px var(--koralle)}
.mm-choice:disabled:not([aria-pressed=true]){opacity:.4}
.mm-choices.is-all{grid-template-columns:repeat(3,1fr);overflow-y:auto;flex:0 1 300px;min-height:0;scrollbar-width:thin;scrollbar-color:var(--kante) transparent;padding:6px}.mm-choices.is-all .mm-choice{aspect-ratio:auto;position:relative}
.is-all .mm-choice::before{content:"";display:block;padding-top:75%}
.mm .is-all .mm-choice canvas{position:absolute;inset:0}
.mm-save{display:flex;gap:8px;flex-wrap:wrap}
.mm-save .mm-btn{flex:1;white-space:nowrap}

.mm-show{height:100%;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:10px}
.is-hung{animation:mm-hang .5s cubic-bezier(.2,1.1,.4,1)}
.is-judged{box-shadow:0 0 0 7px var(--koralle),0 0 0 9px var(--tinte),0 16px 30px 4px rgba(8,2,14,.6)}
.mm-bar{display:grid;justify-items:center;gap:2px;min-height:126px;align-content:end}
.mm-bar p{text-align:center}
.mm-ask{font:800 20px/1.25 ${HEAD};text-align:center;padding:8px}
.mm-levels{display:grid;grid-template-columns:repeat(4,minmax(0,168px));gap:10px}
.mm-levels.is-tip{grid-template-columns:repeat(3,minmax(0,168px))}
.mm-level{display:flex;align-items:center;justify-content:center;gap:9px;min-height:64px;padding:6px 10px;border-radius:9px;background:var(--brett);box-shadow:inset 0 0 0 1.5px #69517a,0 3px 0 var(--tief);font:800 16px/1.1 ${HEAD}!important}
.mm-level img{width:50px;height:50px}
.mm-level:hover:not(:disabled){background:#44324f}
.mm-level[aria-pressed=true]{background:var(--papier);color:var(--tinte);box-shadow:0 0 0 3px var(--koralle)}
.mm-level.is-3{background:#5a3040}
.mm-level.is-3[aria-pressed=true]{background:var(--koralle)}
.mm-level:disabled{opacity:.4}
.mm-sub{display:flex;align-items:center;justify-content:center;gap:12px;min-height:44px;font-size:14px;font-weight:600;color:var(--leise)}
.mm-result{display:flex;align-items:center;gap:14px;background:var(--papier);color:var(--tinte);padding:9px 20px 9px 12px;border-radius:4px;box-shadow:0 5px 0 rgba(8,2,14,.4);animation:mm-up .35s ease-out;max-width:100%}
.mm-result .w{min-width:0}.mm-result small{display:block;font-size:13px;font-weight:650;color:#5d4a59}
.mm-result .w b{display:block;font:800 22px/1.1 ${HEAD};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}
.mm-tally{display:flex;gap:10px;font-weight:750}
.mm-tally span{display:flex;align-items:center;gap:3px}.mm-tally img{width:36px;height:36px}
.mm-pts{text-align:right}
.mm-pts b{font:800 36px/1 ${HEAD};font-variant-numeric:tabular-nums}
@keyframes mm-up{from{transform:translateY(20px);opacity:0}}

.mm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,44%),1fr));gap:22px 20px;padding:9px}
.mm-grid.is-small{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:18px}
.mm-grid.is-few{grid-template-columns:repeat(2,minmax(0,46cqh));justify-content:center}
.mm-cell{position:relative;padding:0;background:none;display:block;text-align:left;width:100%}
.mm-cell canvas.mm-pic{height:auto;aspect-ratio:4/3;box-shadow:0 0 0 5px var(--papier),0 0 0 6.5px var(--tinte),0 10px 18px rgba(8,2,14,.5)}
.mm-cell[aria-pressed=true] canvas.mm-pic{box-shadow:0 0 0 7px var(--koralle),0 10px 18px rgba(8,2,14,.5)}
.mm-mark:empty{display:none}
.mm-mark{position:absolute;left:8px;bottom:8px;background:var(--papier);color:var(--tinte);padding:5px 10px;font:800 15px/1.1 ${HEAD};border-radius:3px}
.mm-cell[aria-pressed=true] .mm-mark{background:var(--koralle)}
.mm-gal{height:100%;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:10px}
.mm-gal .mm-grid{overflow-y:auto;align-content:safe center;scrollbar-width:thin;scrollbar-color:var(--kante) transparent}
.mm-galfoot{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap}
.mm-jk img{width:38px;height:38px}
.mm-jk[aria-pressed=true]{background:var(--koralle)!important;color:var(--tinte)}
.mm-who{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:15px;min-width:0}
.mm-who b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mm-who em{margin-left:auto;font:800 17px/1 ${HEAD};color:var(--koralle)}
.mm-board{height:100%;display:grid;grid-template-columns:minmax(0,1fr) min(340px,34%);gap:26px}
.mm-round{overflow-y:auto;display:grid;grid-template-columns:repeat(6,1fr);gap:20px 22px;padding:9px;align-content:safe center;scrollbar-width:thin;scrollbar-color:var(--kante) transparent}
.mm-round .mm-cell{grid-column:span 2}
.mm-round .is-first{grid-column:1/-1;width:min(100%,calc(100cqh*.62));margin:0 auto}
.mm-stand{display:flex;flex-direction:column;gap:12px;min-height:0;background:var(--brett);border-radius:12px;padding:18px;box-shadow:inset 0 0 0 1.5px var(--kante);align-self:center;max-height:100%}
.mm-stand h3{font-size:22px}
.mm-stand .mm-rank{overflow-y:auto}
.mm-next{display:grid}
.mm-rank{display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.mm-rank li{display:flex;align-items:center;gap:10px;min-height:42px;padding:3px 10px 3px 4px;border-radius:7px}
.mm-rank .is-self{background:#4a3757}
.mm-rank .p{width:26px;text-align:right;font:800 16px/1 ${HEAD};color:var(--leise)}
.mm-rank .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
.mm-rank small{color:var(--koralle);font-weight:750;font-size:14px}
.mm-rank b{font:800 20px/1 ${HEAD};font-variant-numeric:tabular-nums}
.mm-pot b{font:800 30px/1.1 ${HEAD}}
.mm-pot i{display:block;height:16px;border-radius:4px;background:var(--tief);margin:10px 0;overflow:hidden}
.mm-pot i::after{content:"";display:block;height:100%;width:var(--w);background:var(--koralle)}
.mm-pot p{font-size:14px;color:var(--leise)}

/* ceremony */
.mm-final{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:var(--kante) transparent}
.mm-finalin{max-width:1120px;margin:0 auto;padding:26px max(24px,calc(12px + env(safe-area-inset-right,0px))) env(safe-area-inset-bottom,0px) max(24px,calc(12px + env(safe-area-inset-left,0px)));display:grid;gap:18px}
.mm-final header{text-align:center}
.mm-final header p{color:var(--leise);font-weight:650}
.mm-final header h2{font-size:clamp(34px,6cqw,58px);letter-spacing:-.03em;color:var(--papier);overflow-wrap:anywhere}
.mm-final h3{font-size:22px;display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px}
.mm-final h3 small{font:600 14px/1.2 "Figtree",sans-serif;color:var(--leise);letter-spacing:0}
.mm-podium{display:grid;grid-template-columns:1fr 1.5fr 1fr;gap:34px;align-items:end;padding:6px 10px}
.mm-podium.has-1{grid-template-columns:minmax(0,560px);justify-content:center}
.mm-podium.has-2{grid-template-columns:1.5fr 1fr}
.mm-place{display:grid;gap:14px;position:relative;animation:mm-hang .6s cubic-bezier(.2,1.1,.4,1) backwards}
.mm-place.is-1{animation-delay:1.5s}.mm-place.is-2{animation-delay:.8s}.mm-place.is-3{animation-delay:.15s}
.has-3 .is-1{grid-column:2;grid-row:1}.has-3 .is-2{grid-column:1;grid-row:1}.has-3 .is-3{grid-column:3;grid-row:1}
.mm-place.is-still{animation:none}
.mm-place .mm-no{width:44px;height:44px;left:50%;top:-39px;margin-left:-22px;font-size:20px}
.mm-place.is-1 .mm-no{width:52px;height:52px;top:-44px;margin-left:-26px}
.mm-place .mm-no svg{width:28px;height:28px}
.mm-podium{padding-top:38px}
.mm-place .mm-frame{width:100%;padding:0;display:block}
.mm-place.is-1 .mm-frame{box-shadow:0 0 0 8px var(--koralle),0 0 0 10px var(--tinte),0 18px 34px rgba(8,2,14,.6)}
.mm-no{position:absolute;z-index:1;left:-16px;top:-18px;width:48px;height:48px;padding:9px;display:grid;place-items:center;background:var(--papier);color:var(--tinte);border-radius:50%;font:800 21px/1 ${HEAD};box-shadow:0 0 0 2.5px var(--tinte);transform:rotate(-8deg)}
.is-1 .mm-no{background:var(--koralle);width:58px;height:58px;padding:11px}
.mm-by{display:flex;align-items:center;gap:9px;font-size:16px;min-width:0}
.mm-by b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mm-by em{margin-left:auto;white-space:nowrap;font:800 16px/1 ${HEAD};color:var(--koralle)}
.mm-finalcols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:34px;margin-top:14px}
.mm-finalcols:has(>:only-child){grid-template-columns:minmax(0,640px);justify-content:center}
.mm-finalfoot{padding-bottom:28px;display:flex;justify-content:center;gap:12px;flex-wrap:wrap}
.mm-finalfoot.is-host{position:sticky;bottom:0;margin:0 -16px;padding:34px 16px 18px;background:linear-gradient(transparent,rgba(23,14,29,.92) 42%)}
.mm-finalfoot .is-main{min-width:220px}
.mm-box{position:absolute;inset:0;z-index:5;background:rgba(14,6,20,.9);animation:mm-in .2s;padding:18px}
.mm-box>div{height:100%;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:14px;pointer-events:none}
.mm-boxrow{display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;pointer-events:auto}
.mm-boxrow p{margin-right:12px;font-size:17px}.mm-boxrow small{margin-left:8px;color:var(--leise)}
@keyframes mm-in{from{opacity:0}}
.mm-toast{position:absolute;z-index:7;left:50%;bottom:24px;transform:translateX(-50%);background:var(--papier);color:var(--tinte);padding:11px 18px;border-radius:5px;font-weight:700;box-shadow:0 8px 20px rgba(0,0,0,.5);max-width:90%;text-align:center;animation:mm-in .2s}
.mm-gone{position:absolute;z-index:6;left:50%;top:10px;transform:translateX(-50%);background:var(--koralle);color:var(--tinte);padding:9px 16px;border-radius:5px;font-weight:700;width:max-content;max-width:92%;text-align:center}
.mm-konf{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4}
.mm-konf i{position:absolute;top:-20px;animation:mm-fall linear forwards}
@keyframes mm-fall{to{transform:translate(var(--dx),105cqh) rotate(var(--r))}}

/* phone, upright */
.is-tall .mm-panel{left:0;right:0;top:auto;bottom:0;width:auto;height:min(74%,620px);border-radius:16px 16px 0 0}
.is-tall .mm-hero{left:0;bottom:min(74%,620px);overflow:hidden}
.is-tall .mm-hero .mm-frame{width:min(62%,calc(26cqh*1.05))}
.is-tall .mm-panel>header{padding:14px 18px 8px}
.is-tall .mm-panel h2{font-size:32px}
.is-tall .mm-panel h2 br{display:none}
.is-tall .mm-scroll{padding:14px 16px}.is-tall .mm-foot{padding:10px 16px max(16px,env(safe-area-inset-bottom))}
.is-tall .mm-play{padding:8px 12px max(10px,env(safe-area-inset-bottom))}
.is-tall .mm-title b{font-size:22px}
.is-tall .mm-write{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:10px}
.is-tall .mm-side{gap:9px}
.is-tall .mm-write.is-line .mm-choices:not(.is-all){grid-template-columns:repeat(3,1fr)}
.is-tall .mm-prompt{font-size:18px;padding:9px 13px}
.is-tall .is-studio .mm-choices.is-all{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:92px;overflow:auto hidden;flex:none}
.is-tall .mm-levels{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;width:100%}
.is-tall .mm-bar{justify-items:stretch}
.is-tall .mm-level{flex-direction:column;gap:2px;padding:7px 2px 9px;font-size:13.5px!important}
.is-tall .mm-levels.is-tip{grid-template-columns:repeat(3,1fr)}
.is-tall .mm-result{gap:9px;padding:9px 12px;justify-content:space-between}
.is-tall .mm-result .w b{font-size:18px;max-width:92px}.is-tall .mm-tally{gap:5px;font-size:14px}.is-tall .mm-tally img{width:26px;height:26px}.is-tall .mm-pts b{font-size:27px}.is-tall .is-big{width:44px;height:44px}
.is-tall .mm-board{grid-template-columns:none;grid-template-rows:minmax(0,1fr) auto;gap:10px}
.is-tall .mm-round .mm-cell{grid-column:span 3}.is-tall .mm-round .is-first{grid-column:1/-1;width:min(100%,calc(100cqh*.5))}
.is-tall .mm-stand{padding:12px 14px;gap:8px;max-height:38cqh;align-self:end}
.is-tall .mm-stand h3{font-size:18px}
.is-tall .mm-podium{grid-template-columns:1fr;gap:58px;padding:40px 12px 8px}
.is-tall .mm-finalfoot{flex-wrap:nowrap}.is-tall .mm-finalfoot .mm-btn{min-width:0;flex:1 1 auto;padding-left:12px;padding-right:12px}
.is-tall .mm-podium>.mm-place{grid-column:1;grid-row:auto}
.is-tall .mm-finalcols{grid-template-columns:minmax(0,1fr)}
.is-tall .mm-grid.is-small{grid-template-columns:1fr 1fr}
.is-tall .mm-finalin{padding:20px 16px 0}

/* phone, sideways */
.is-flat .mm-panel{left:calc(10px + env(safe-area-inset-left,0px));top:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:54%}
.is-flat .mm-hero{left:55%}
.is-flat .mm-panel>header{padding:8px 16px 2px}.is-flat .mm-panel h2{font-size:25px}.is-flat .mm-panel h2 br{display:none}
.is-flat .mm-scroll{padding:10px 16px}
.is-flat .mm-foot{padding:7px 14px 11px;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);align-items:center}
.is-flat .mm-in span,.is-flat .mm-go p{display:none}.is-flat .mm-in li{width:38px}
.is-flat .mm-play{padding:5px calc(12px + env(safe-area-inset-right,0px)) calc(7px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px));gap:3px}
.is-flat .mm-people{display:none}
.is-flat .mm-top{min-height:40px}.is-flat .mm-time{height:38px;font-size:22px}
.is-flat .mm-title{display:flex;align-items:baseline;gap:10px}.is-flat .mm-title b{font-size:20px}
.is-flat .mm-write{grid-template-columns:minmax(0,1fr) 44%;gap:12px}
.is-flat .mm-side{gap:7px}
.is-flat .mm-write.is-line .mm-side{overflow-y:auto;justify-content:safe center}
.is-flat .mm-choices:not(.is-all){grid-template-columns:repeat(3,1fr);gap:9px}
.is-flat .mm-prompt{font-size:16px;padding:7px 11px}
.is-flat .is-drag{display:none}
.is-flat .mm-acts .mm-btn{min-height:46px}
.is-flat .is-studio .mm-side{overflow-y:auto;justify-content:flex-start}
.is-flat .is-all{flex:none;max-height:none}
.is-flat .mm-show{grid-template-rows:none;grid-template-columns:minmax(0,1fr) 34%}
.is-flat .mm-bar{align-content:center;min-height:0}
.is-flat .mm-levels,.is-flat .mm-levels.is-tip{grid-template-columns:1fr;gap:6px;width:100%}
.is-flat .mm-level{min-height:46px}.is-flat .mm-level img{width:36px;height:36px}
.is-flat .mm-result{flex-wrap:wrap}
.is-flat .mm-round .is-first{width:min(100%,calc(100cqh*.8))}
.is-flat .mm-stand{padding:10px 12px;gap:6px}

/* open keyboard: picture, the field being typed in, and the button */
.mm.is-kb .mm-top,.mm.is-kb .mm-people,.mm.is-kb .mm-hint,.mm.is-kb .mm-acts .mm-btn:not([data-k=submit]),.mm.is-kb .mm-save,.mm.is-kb .mm-choices{display:none}
.mm.is-kb .mm-play{grid-template-rows:auto auto minmax(0,1fr);gap:0;padding:6px 10px}
.mm.is-kb .mm-field:not(:focus-within){position:absolute;opacity:0;pointer-events:none;width:1px}
.mm.is-kb.is-tall .mm-side{flex-direction:row;align-items:center}
.mm.is-kb.is-tall .mm-field{flex:1}
.mm.is-kb.is-tall .mm-acts .mm-btn{min-height:50px;font-size:16px!important}
@media (prefers-reduced-motion:reduce){.mm *,.mm *::before{animation:none!important}}
`;
