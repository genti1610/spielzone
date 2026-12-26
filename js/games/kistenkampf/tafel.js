// DOM layer of Kistenkampf: menus as painted wooden signs, the HUD as small toy tiles.
// Values are only written when they change, so a running match costs next to no layout work.
import { FINDS, ICONS, SMALL, SHIELD, BOMB } from './funde.js';

const tint = (k) => rgb(FINDS[k].col.map((v) => v * 0.8));
const CSS = `
.kk-ui{position:absolute;inset:0;container-type:size;font-family:"Figtree",system-ui,sans-serif;color:#40241a;line-height:1.25;pointer-events:none;font-size:15px;font-weight:600;overflow:hidden;
--cream:#fff2d8;--ink:#40241a;--orange:#e8590c;--teal:#0b7a82;--yellow:#ffc62e;--red:#c92f20;--edge:#d9a463;--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--st:env(safe-area-inset-top,0px)}
.kk-ui::after{content:"";position:absolute;inset:0;pointer-events:none;visibility:hidden;padding:var(--st) var(--sr) var(--sb) var(--sl)}
.kk-ui *{box-sizing:border-box}.kk-ui button{font:inherit;color:inherit;cursor:pointer;pointer-events:auto;touch-action:manipulation}
.kk-ui [hidden]{display:none!important}
.kk-h{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;letter-spacing:-.02em;line-height:1}
.kk-tile{position:absolute;background:var(--cream);border-radius:12px;box-shadow:0 4px 0 var(--edge)}
/* menu */
.kk-menu{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:20px;padding:clamp(14px,4cqh,40px) calc(clamp(14px,4cqw,48px) + var(--sr)) calc(clamp(14px,4cqh,40px) + var(--sb)) calc(clamp(14px,4cqw,48px) + var(--sl))}
.kk-title{align-self:start;margin:0;font-size:clamp(40px,calc((100cqw - 520px) / 6.4),122px);color:var(--cream);text-shadow:0 .035em 0 var(--orange),0 .07em 0 var(--orange),0 .1em 0 #8f3303;transform:rotate(-3deg);transform-origin:0 0;white-space:nowrap;grid-column:1/-1}
.kk-title i{font-style:normal;display:inline-block}.kk-title i:nth-child(odd){transform:rotate(-4deg)}.kk-title i:nth-child(3n){transform:rotate(5deg) translateY(.05em)}
.kk-title i:nth-child(4n+2){color:var(--yellow)}.kk-title i:nth-child(5n){color:#8fe0dc}
.kk-board{pointer-events:auto;grid-column:2;width:min(430px,92cqw);max-height:calc(100cqh - 30px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;background:var(--cream);border-radius:18px;box-shadow:0 7px 0 var(--edge);padding:16px 16px 18px;display:flex;flex-direction:column;gap:12px}
.kk-row{display:flex;flex-direction:column;gap:6px}.kk-row>span{font-size:14px}
.kk-seg{display:flex;gap:6px}.kk-seg button{flex:1;min-width:0;min-height:44px;padding:4px 6px;border:0;border-radius:10px;background:#f4dcb2;font-weight:700;font-size:14px}
.kk-seg button:hover{background:#efd09b}.kk-seg button[aria-pressed=true]{background:var(--teal);color:#fff;box-shadow:inset 0 -3px 0 #075158}
.kk-seg button[aria-pressed=true]::before{content:"";display:inline-block;width:.42em;height:.7em;margin-right:.4em;border:solid #fff;border-width:0 .17em .17em 0;transform:rotate(42deg) translateY(-.1em)}
.kk-maps{display:grid;grid-template-columns:repeat(var(--n,3),1fr);gap:8px}
.kk-maps button{border:0;padding:5px 5px 7px;border-radius:12px;background:#f4dcb2;text-align:left;font-weight:700;font-size:13.5px;line-height:1.15}
.kk-maps canvas{position:static;display:block;width:100%;height:auto;max-width:none;max-height:none;aspect-ratio:4/3;border-radius:8px;margin-bottom:5px;background:#eac48a;box-shadow:none;border:0}
.kk-maps button[aria-pressed=true]{background:var(--teal);color:#fff;box-shadow:0 4px 0 #075158}
.kk-maps small{display:block;font-weight:500;font-size:12.5px;margin-top:1px}
.kk-ui .kk-go{border:0;min-height:56px;padding:8px 24px;border-radius:14px;background:var(--orange);background:#d94f06;color:#fff!important;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:24px;box-shadow:0 6px 0 #8f3303;transition:transform .08s,box-shadow .08s}
.kk-go:hover{background:#c94803}.kk-go:active{transform:translateY(4px);box-shadow:0 2px 0 #8f3303}.kk-ui .kk-go.alt{background:#f4dcb2;color:var(--ink)!important;box-shadow:0 6px 0 var(--edge);font-size:17px}
.kk-ui button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
.kk-help{grid-column:1;justify-self:start;align-self:end;max-width:34ch;background:var(--teal);color:#fff;border-radius:12px;padding:10px 14px;font-size:14px;box-shadow:0 4px 0 #075158}
.kk-help b{font-weight:800}.kk-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.kk-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:3px}
.kk-list li{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;font-variant-numeric:tabular-nums}.kk-list li.me{background:#f7dfb4}.kk-list b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kk-list li.alt{opacity:.62}.kk-dot{width:14px;height:14px;border-radius:50%;flex:none;border:2px solid rgba(64,36,26,.35)}
.kk-chip{display:flex;flex-wrap:wrap;gap:6px}.kk-chip span{background:#f4dcb2;border-radius:9px;padding:6px 10px;font-size:14px;font-weight:700}
.kk-res{font-size:clamp(28px,5cqw,44px);margin:0}.kk-sub{margin:-4px 0 0;font-size:15px}
@container (max-width:759px){.kk-menu{grid-template-columns:minmax(0,1fr);align-content:space-between;padding:16px calc(14px + var(--sr)) calc(18px + var(--sb)) calc(14px + var(--sl))}.kk-board{grid-column:1;width:100%;max-height:calc(100cqh - 120px)}.kk-title{font-size:min(14.8cqw,84px)}.kk-help{display:none}}
@container (max-width:759px) and (min-height:700px){.kk-help{display:block;max-width:none;order:2;font-size:13.5px}.kk-board{max-height:calc(100cqh - 230px)}}
@container (min-width:560px) and (max-height:520px){.kk-menu{grid-template-columns:minmax(0,1fr) auto;padding:12px calc(14px + var(--sr)) calc(12px + var(--sb)) calc(14px + var(--sl))}.kk-title{grid-column:1;font-size:min(7.4cqw,64px)}.kk-board{grid-column:2;grid-row:1/3;align-self:center;width:min(410px,54cqw);max-height:calc(100cqh - 24px);padding:12px;gap:8px}.kk-help{display:block;font-size:13px;padding:8px 12px}.kk-maps canvas{aspect-ratio:2/1}.kk-go{min-height:46px;font-size:20px}}
/* hold sign */
.kk-hold{position:absolute;left:50%;bottom:16%;transform:translateX(-50%);text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center;width:max-content;max-width:92cqw}
.kk-hold p{margin:0;background:var(--cream);border-radius:10px;padding:8px 14px;box-shadow:0 4px 0 var(--edge)}
/* HUD */
.kk-hud{position:absolute;inset:0}
.kk-top{left:calc(12px + var(--sl));top:12px;padding:8px 14px 9px;min-width:172px}.kk-top strong{display:block;font-size:19px}.kk-top span{font-size:14px;font-variant-numeric:tabular-nums}
.kk-bar{height:9px;border-radius:5px;background:#ecd0a0;overflow:hidden;margin-top:5px}.kk-bar i{display:block;height:100%;width:100%;background:var(--teal);transform-origin:0 50%;border-radius:5px}
.kk-duel{display:flex;gap:6px;margin-top:4px}.kk-duel b{flex:1;color:#fff;border-radius:7px;text-align:center;font-size:18px;padding:1px 6px;font-variant-numeric:tabular-nums;background:#c94803}.kk-duel b+b{background:var(--teal)}
.kk-hp{left:calc(12px + var(--sl));bottom:calc(14px + var(--sb));padding:9px 14px 12px;width:248px;transition:box-shadow .15s}.kk-hp div:first-child{display:flex;align-items:center;gap:8px}.kk-hp svg{width:28px;height:28px;fill:var(--red)}.kk-hp strong{font-size:36px;font-variant-numeric:tabular-nums}
.kk-hp span{font-size:13px;margin-left:auto}.kk-hp .kk-bar{height:15px;border-radius:7px}.kk-hp .kk-bar i{background:#c92f20;border-radius:7px}.kk-hp .kk-sh{display:flex;align-items:center;gap:3px;margin:0 0 0 4px;color:#1f4fc0;font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}.kk-hp .kk-sh svg{width:19px;height:19px;fill:#1f4fc0}
.kk-hp .kk-bar.sh{height:7px;margin-top:4px;background:#cfd6e8}.kk-hp .kk-bar.sh i{background:#1f4fc0}
.kk-hp.low{box-shadow:0 0 0 4px var(--red),0 4px 0 4px #7d1a10}.kk-hp.plus{box-shadow:0 0 0 5px #3f9a24,0 4px 0 5px #2a6b17}
.kk-fx{position:absolute;left:calc(12px + var(--sl));bottom:calc(112px + var(--sb));width:248px;display:flex;flex-direction:column;gap:6px}
.kk-fx div{display:grid;grid-template-columns:38px 1fr auto;align-items:center;gap:0 9px;background:#40241a;color:#fff2d8;border-radius:11px;overflow:hidden;font-size:14.5px;font-weight:700;height:38px;padding-right:11px;position:relative}
.kk-fx em{font-style:normal;height:38px;display:grid;place-items:center;background:var(--c)}.kk-fx svg{width:24px;height:24px;fill:#fff;filter:drop-shadow(0 1px 1px rgba(40,15,5,.7))}
.kk-fx strong{font-size:20px;font-variant-numeric:tabular-nums}.kk-fx div>i{position:absolute;left:38px;right:0;bottom:0;height:5px;background:var(--c);transform-origin:0 50%}
.kk-fx .end strong{color:var(--yellow)}.kk-fx .end{box-shadow:0 0 0 2.5px var(--yellow)}
.kk-get{position:absolute;left:50%;top:62%;transform:translateX(-50%);display:flex;align-items:center;gap:9px;background:#40241a;color:#fff2d8;border-radius:12px;padding:0 15px 0 0;overflow:hidden;white-space:nowrap;font-size:19px;font-weight:800}.kk-get em{font-style:normal;background:var(--c);width:44px;height:44px;display:grid;place-items:center}.kk-get svg{width:28px;height:28px;fill:#fff;filter:drop-shadow(0 1px 1px rgba(40,15,5,.7))}.kk-get small{display:block;font-size:13px;font-weight:600}.kk-get b{line-height:1.12;font-weight:800}
.kk-aura{position:absolute;inset:0;opacity:.55;box-shadow:inset 0 0 70px 6px var(--c)}
.kk-guns{right:calc(12px + var(--sr));bottom:calc(14px + var(--sb));padding:9px 12px 11px;display:grid;grid-template-columns:repeat(3,auto);gap:5px;justify-items:stretch}
.kk-guns span{background:#f4dcb2;border-radius:8px;padding:3px 9px;font-size:13px;text-align:center}.kk-guns span.on{background:var(--teal);color:#fff}
.kk-guns p{grid-column:1/-1;margin:0;display:flex;align-items:baseline;justify-content:space-between;gap:16px}.kk-guns strong{font-size:30px;font-variant-numeric:tabular-nums}.kk-guns strong small{font-size:16px;font-weight:700}.kk-guns.low strong{color:var(--red)}
.kk-radar{position:absolute;right:calc(12px + var(--sr));top:12px;width:92px;height:92px;border-radius:50%;background:rgba(255,242,216,.88);border:4px solid var(--edge)}
.kk-radar i{position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4.5px;border:1.5px solid var(--ink)}.kk-radar i.f{border-radius:50%}
.kk-radar::after{content:"";position:absolute;left:50%;top:50%;width:10px;height:13px;margin:-7px -5px;background:var(--ink);clip-path:polygon(50% 0,100% 100%,50% 76%,0 100%)}
.kk-side{position:absolute;right:calc(12px + var(--sr));top:118px;width:172px;padding:5px;background:rgba(255,242,216,.92);border-radius:11px;font-size:13.5px}
.kk-side .kk-list li{padding:2px 6px;gap:6px}.kk-side .kk-dot{width:11px;height:11px}
.kk-feed{position:absolute;right:calc(12px + var(--sr));bottom:calc(128px + var(--sb));display:flex;flex-direction:column;gap:4px;align-items:flex-end;font-size:13.5px}.kk-feed div{background:rgba(255,242,216,.92);border-radius:8px;padding:3px 9px;display:flex;gap:7px;align-items:center}.kk-feed svg{width:15px;height:15px}
.kk-x{position:absolute;left:50%;top:50%;width:0;height:0;--g:6px}.kk-x i{position:absolute;background:#fff;box-shadow:0 0 0 1.4px rgba(50,25,15,.75);border-radius:2px}
.kk-x i:nth-child(1),.kk-x i:nth-child(2){width:9px;height:2.4px;top:-1.2px}.kk-x i:nth-child(3),.kk-x i:nth-child(4){height:9px;width:2.4px;left:-1.2px}
.kk-x i:nth-child(1){right:0;transform:translateX(calc(-1*var(--g)))}.kk-x i:nth-child(2){left:0;transform:translateX(var(--g))}.kk-x i:nth-child(3){bottom:0;transform:translateY(calc(-1*var(--g)))}.kk-x i:nth-child(4){top:0;transform:translateY(var(--g))}
.kk-x i:nth-child(5){width:4px;height:4px;left:-2px;top:-2px;border-radius:50%}.kk-x.lock i{background:var(--yellow)}
.kk-hit{position:absolute;left:50%;top:50%;width:0;height:0}.kk-hit i{position:absolute;left:-1.7px;top:-20px;width:3.4px;height:12px;background:#fff;border-radius:2px;transform-origin:1.7px 20px;box-shadow:0 0 0 1.2px rgba(50,25,15,.7)}
.kk-hit i:nth-child(1){transform:rotate(45deg)}.kk-hit i:nth-child(2){transform:rotate(135deg)}.kk-hit i:nth-child(3){transform:rotate(225deg)}.kk-hit i:nth-child(4){transform:rotate(315deg)}
.kk-hit.crit i{background:var(--yellow)}.kk-hit.kill i{background:#ff5a1f;height:17px;top:-27px;width:5px;left:-2.5px;transform-origin:2.5px 27px}
.kk-reload{position:absolute;left:50%;top:calc(50% + 34px);transform:translateX(-50%);width:84px;text-align:center;font-size:13px;color:#fff;text-shadow:0 1px 2px #40241a,0 0 4px #40241a}.kk-reload .kk-bar{height:7px;background:rgba(64,36,26,.6)}.kk-reload .kk-bar i{background:var(--yellow)}
.kk-arc{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0}.kk-arc::after{content:"";position:absolute;left:-34px;top:-98px;width:68px;height:22px;border-radius:50% 50% 0 0/100% 100% 0 0;background:var(--red);clip-path:polygon(0 100%,50% 0,100% 100%,50% 60%)}
.kk-tag,.kk-num{position:absolute;left:0;top:0;white-space:nowrap;will-change:transform;opacity:0}
.kk-tag{font-size:13px;font-weight:700;color:#fff;text-align:center;text-shadow:0 1px 0 #40241a,0 0 3px #40241a,0 0 3px #40241a}.kk-tag .kk-bar{height:7px;width:52px;margin:2px auto 0;background:rgba(64,36,26,.65)}.kk-tag .kk-bar i{background:#ffb02e}
.kk-num{font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:19px;color:#fff;text-shadow:0 2px 0 #40241a,0 0 4px #40241a}.kk-num.big{font-size:25px;color:var(--yellow)}
.kk-banner{position:absolute;left:50%;top:17%;transform:translateX(-50%) rotate(-1.5deg);background:#d94f06;color:#fff;padding:9px 24px 11px;border-radius:14px;box-shadow:0 6px 0 #8f3303;text-align:center;width:max-content;max-width:88cqw}.kk-banner strong{display:block;font-size:clamp(23px,3.6cqw,36px)}.kk-banner span{font-size:15px}
.kk-out{position:absolute;left:50%;top:30%;transform:translateX(-50%);background:var(--cream);border-radius:14px;box-shadow:0 6px 0 var(--edge);padding:12px 22px 14px;text-align:center;max-width:90cqw}.kk-out strong{display:block;font-size:26px}
.kk-hurt{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%,transparent 52%,rgba(214,52,24,.78) 118%)}
.kk-scope{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 43cqmin,#7a4a22 43.3cqmin,#5a3315 47cqmin,#40241a 47.3cqmin)}
.kk-scope::before,.kk-scope::after{content:"";position:absolute;background:rgba(64,36,26,.85)}.kk-scope::before{left:calc(50% - 43cqmin);width:86cqmin;top:calc(50% - .7px);height:1.4px}.kk-scope::after{top:calc(50% - 43cqmin);height:86cqmin;left:calc(50% - .7px);width:1.4px}
.kk-note{position:absolute;left:50%;top:12px;transform:translateX(-50%);background:var(--yellow);border-radius:10px;padding:6px 14px;font-size:14px;box-shadow:0 3px 0 #b98306}
/* touch */
.kk-t{position:absolute;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;background:rgba(255,242,216,.74);box-shadow:0 0 0 2.5px rgba(64,36,26,.32),0 3px 0 rgba(64,36,26,.3);text-align:center}
.kk-t.on{background:var(--yellow);transform:translateY(2px)}.kk-t.fire{background:rgba(217,79,6,.9);color:#fff;font-size:15px}.kk-t.fire.on{background:#a93c02}.kk-t.warn{background:var(--yellow)}
.kk-t.sq{border-radius:14px;flex-direction:column;line-height:1.15}.kk-t.sq strong{font-size:19px;font-variant-numeric:tabular-nums}.kk-stick{background:rgba(255,242,216,.34)}.kk-knob{background:rgba(255,242,216,.92)}
.kk-ui.touch .kk-guns{display:none}.kk-ui.touch .kk-hp{bottom:auto;top:88px;width:184px;padding:5px 11px 9px}.kk-ui.touch .kk-hp strong{font-size:27px}.kk-ui.touch .kk-hp svg{width:22px;height:22px}.kk-ui.touch .kk-hp .kk-bar{height:12px;margin-top:3px}.kk-ui.touch .kk-hp .kk-bar.sh{height:6px}.kk-ui.touch .kk-hp .kk-sh{font-size:17px}.kk-ui.touch .kk-hp .kk-sh svg{width:16px;height:16px}.kk-ui.touch .kk-hp>div>span:last-child{font-size:0}
.kk-ui.touch .kk-fx{bottom:auto;top:164px;width:184px;gap:4px}.kk-ui.touch .kk-fx div{height:32px;font-size:13px;grid-template-columns:32px 1fr auto}.kk-ui.touch .kk-fx em{height:32px}.kk-ui.touch .kk-fx svg{width:20px;height:20px}.kk-ui.touch .kk-fx div>i{left:32px;height:4px}.kk-ui.touch .kk-fx strong{font-size:17px}
.kk-t.bomb{background:#a3165f;color:#fff}.kk-t.bomb svg{width:27px;height:27px;fill:#fff}
.kk-ui.touch .kk-radar{width:70px;height:70px}.kk-ui.touch .kk-side{top:94px;width:138px}.kk-ui.touch .kk-feed{top:12px;bottom:auto;right:calc(96px + var(--sr))}
@container (max-width:559px){.kk-feed{display:none!important}.kk-banner{top:27%}}
@container (max-height:520px){.kk-feed div:nth-last-child(n+3){display:none}.kk-ui.touch .kk-hp,.touch .kk-hp{top:86px}.kk-ui.touch .kk-fx{top:159px;gap:3px}.kk-get{top:64%}.kk-side li:nth-child(n+4){display:none}.kk-banner{top:12%}.kk-out{top:16%}}
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const rgb = (c) => `rgb(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(',')})`;
const SPLAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c2 0 2 3 4 3s4-1 4 1-3 2-3 4 4 2 4 4-3 2-5 1-1 5-4 5-2-4-4-4-4 2-5 0 3-3 3-5-3-3-2-5 4 0 5-1 1-3 3-3z"/></svg>';
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-1.600A5 5 0 0 1 22 8c0 4-3 7-10 13z"/></svg>';

function thumb(canvas, map, finds) {
  canvas.width = 200;
  canvas.height = 150;
  const g = canvas.getContext('2d');
  const k = Math.min(200 / (map.hx * 2 + 2), 150 / (map.hz * 2 + 2));
  g.fillStyle = map.floor ? rgb(map.base) : '#6cc3cf';
  g.fillRect(0, 0, 200, 150);
  g.translate(100, 75);
  for (const it of [...map.items].sort((a, b) => a.y2 - b.y2)) {
    if (it.mat === 5 || it.mat === 2 || it.x1 < -map.hx - 2.6 || it.x2 > map.hx + 2.6 || it.z1 < -map.hz - 2.6 || it.z2 > map.hz + 2.6) continue;
    const l = 0.8 + Math.min(1, it.y2 / 5) * 0.25;
    g.fillStyle = 'rgba(64,36,26,.28)';
    g.fillRect(it.x1 * k + 1.5, it.z1 * k + 2, (it.x2 - it.x1) * k, (it.z2 - it.z1) * k);
    g.fillStyle = rgb(it.col.map((v) => v * l));
    g.fillRect(it.x1 * k, it.z1 * k, (it.x2 - it.x1) * k, (it.z2 - it.z1) * k);
  }
  const dot = { h: SMALL, H: SMALL, s: SHIELD, p: 3, b: BOMB, k: 9 };
  if (finds) for (const [type, x, z] of map.finds) {
    g.beginPath();
    g.arc(x * k, z * k, type === 'h' || type === 'k' ? 4 : 5.5, 0, 7);
    g.fillStyle = rgb(FINDS[dot[type]].col);
    g.strokeStyle = '#40241a';
    g.lineWidth = 1.5;
    g.fill();
    g.stroke();
  }
}

export function createPanel(host, { maps, weapons, onAction }) {
  const root = document.createElement('div');
  root.className = 'kk-ui';
  root.innerHTML = `<style>${CSS}</style><div class="kk-hud" hidden>
<div class="kk-aura" hidden></div><div class="kk-hurt"></div><div class="kk-scope" hidden></div><div data-tags></div><div data-nums></div><div data-arcs></div>
<div class="kk-x"><i></i><i></i><i></i><i></i><i></i></div><div class="kk-hit" hidden><i></i><i></i><i></i><i></i></div>
<div class="kk-reload" hidden><div class="kk-bar"><i></i></div><span></span></div>
<div class="kk-tile kk-top"><strong class="kk-h" data-a></strong><span data-b></span><div class="kk-duel" hidden><b></b><b></b></div><div class="kk-bar"><i></i></div></div>
<div class="kk-tile kk-hp"><div>${HEART}<strong class="kk-h"></strong><b class="kk-sh" hidden>${ICONS[SHIELD]}<u style="text-decoration:none"></u></b><span></span></div><div class="kk-bar"><i></i></div><div class="kk-bar sh" hidden><i></i></div></div><div class="kk-fx"></div>
<div class="kk-tile kk-guns">${weapons.map((w, i) => `<span>${i + 1} ${w.short}</span>`).join('')}<p><b></b><strong class="kk-h"></strong></p></div>
<div class="kk-radar"></div><div class="kk-side" hidden><ul class="kk-list"></ul></div><div class="kk-feed"></div>
<div data-touch hidden></div><div class="kk-get" hidden><em></em><b><span></span><small></small></b></div><div class="kk-banner" hidden><strong class="kk-h"></strong><span></span></div><div class="kk-out" hidden><strong class="kk-h"></strong><span></span></div>
</div><div data-menu></div><div class="kk-note" hidden role="status"></div>`;
  host.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const hud = $('.kk-hud');
  const el = {
    hurt: $('.kk-hurt'), scope: $('.kk-scope'), cross: $('.kk-x'), hit: $('.kk-hit'), reload: $('.kk-reload'), reloadBar: $('.kk-reload i'), reloadText: $('.kk-reload span'),
    a: $('[data-a]'), b: $('[data-b]'), duel: $('.kk-duel'), duelA: $('.kk-duel b'), duelB: $('.kk-duel b+b'), prog: $('.kk-top .kk-bar i'),
    hp: $('.kk-hp'), hpNum: $('.kk-hp strong'), hpNote: $('.kk-hp span'), hpBar: $('.kk-hp .kk-bar i'), sh: $('.kk-sh'), shNum: $('.kk-sh u'), shRow: $('.kk-bar.sh'), shBar: $('.kk-bar.sh i'),
    aura: $('.kk-aura'), fx: $('.kk-fx'), get: $('.kk-get'), getIcon: $('.kk-get em'), getA: $('.kk-get b span'), getB: $('.kk-get small'), guns: $('.kk-guns'), gunName: $('.kk-guns p b'), ammo: $('.kk-guns strong'),
    radar: $('.kk-radar'), side: $('.kk-side'), sideList: $('.kk-side ul'), feed: $('.kk-feed'), touch: $('[data-touch]'),
    banner: $('.kk-banner'), bannerA: $('.kk-banner strong'), bannerB: $('.kk-banner span'), out: $('.kk-out'), outA: $('.kk-out strong'), outB: $('.kk-out span'), note: $('.kk-note'), menu: $('[data-menu]'),
  };
  const gunTabs = [...root.querySelectorAll('.kk-guns>span')];
  const dots = Array.from({ length: 12 }, () => {
    const d = document.createElement('i');
    d.hidden = true;
    el.radar.appendChild(d);
    return d;
  });

  const chips = Array.from({ length: 3 }, () => {
    const d = document.createElement('div');
    d.hidden = true;
    d.innerHTML = '<em></em><span></span><strong class="kk-h"></strong><i></i>';
    el.fx.appendChild(d);
    return { d, icon: d.children[0], name: d.children[1], num: d.children[2], bar: d.children[3] };
  });

  // write only what changed
  const last = new Map();
  function once(key, value, fn) {
    if (last.get(key) === value) return;
    last.set(key, value);
    fn(value);
  }
  const text = (name, v) => once(`t:${name}`, v, () => { el[name].textContent = v; });
  const show = (name, on) => once(`s:${name}`, Boolean(on), () => { el[name].hidden = !on; });
  const scale = (name, v) => once(`x:${name}`, Math.round(v * 200), () => { el[name].style.transform = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`; });
  const flag = (name, cls, on) => once(`c:${name}${cls}`, Boolean(on), () => el[name].classList.toggle(cls, on));

  const pool = (sel, n, html, cls) => Array.from({ length: n }, () => {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    $(sel).appendChild(d);
    return { d, a: d.firstElementChild, i: d.querySelector('i'), used: false, txt: '', pct: -1, cls: '' };
  });
  const tags = pool('[data-tags]', 14, '<span></span><div class="kk-bar"><i></i></div>', 'kk-tag');
  const nums = pool('[data-nums]', 14, '', 'kk-num');
  const arcs = pool('[data-arcs]', 5, '', 'kk-arc');
  const put = (p, x, y, alpha) => {
    p.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    const o = alpha.toFixed(2);
    if (p.o !== o) p.d.style.opacity = p.o = o;
  };
  const rest = (list, n) => { for (let i = n; i < list.length; i++) if (list[i].o !== '0') list[i].d.style.opacity = list[i].o = '0'; };
  const counts = { tag: 0, num: 0, arc: 0 };

  // ---- menus ----
  let menuKey = '';
  function menu(key, html) {
    if (key === menuKey) return;
    menuKey = key;
    const active = root.contains(document.activeElement) ? document.activeElement.dataset.a : '';
    const scroll = el.menu.querySelector('.kk-board')?.scrollTop || 0;
    el.menu.innerHTML = html;
    for (const c of el.menu.querySelectorAll('canvas[data-map]')) if (maps[c.dataset.map]) thumb(c, maps[c.dataset.map], c.dataset.finds);
    const board = el.menu.querySelector('.kk-board');
    if (board) board.scrollTop = scroll;
    if (active) el.menu.querySelector(`[data-a="${active}"]`)?.focus({ preventScroll: true });
  }
  const press = (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const i = b.dataset.a.indexOf(':');
    onAction(i < 0 ? b.dataset.a : b.dataset.a.slice(0, i), i < 0 ? '' : b.dataset.a.slice(i + 1), e);
  };
  root.addEventListener('click', press);

  const TITLE = `<h2 class="kk-title kk-h" aria-label="Kistenkampf">${[...'Kistenkampf'].map((c) => `<i aria-hidden="true">${c}</i>`).join('')}</h2>`;
  const seg = (label, name, options, value) => `<div class="kk-row"><span>${label}</span><div class="kk-seg" role="group" aria-label="${label}">${options.map(([v, t]) => `<button type="button" data-a="${name}:${v}" aria-pressed="${String(v) === String(value)}">${t}</button>`).join('')}</div></div>`;
  const mapRow = (value, mix, finds) => {
    const ids = Object.keys(maps);
    return `<div class="kk-row"><div class="kk-maps" role="group" aria-label="Karte">${ids.map((id) => `<button type="button" data-a="map:${id}" aria-pressed="${id === value}"><canvas data-map="${id}"${finds ? ' data-finds="1"' : ''} aria-hidden="true"></canvas>${maps[id].name}<small>${maps[id].note}</small></button>`).join('')}</div>${mix ? `<div class="kk-seg"><button type="button" data-a="map:mix" aria-pressed="${value === 'mix'}">Karten wechseln sich ab</button></div>` : ''}</div>`;
  };
  const help = (touch, finds) => `<div class="kk-help">${touch ? '<b>Links</b> laufen, <b>rechts wischen</b> umsehen, <b>Farbe</b> halten und schießen' : '<b>WASD</b> laufen, <b>Maus</b> zielen, <b>Klick</b> schießen, <b>Rechtsklick</b> Visier, <b>Leertaste</b> springen, <b>C</b> rutschen, <b>R</b> nachladen, <b>1 2 3</b> Waffe, <b>G</b> Farbbombe'}${finds ? '. <b>Leuchtsäulen</b> zeigen Leben, Schild und Power-ups' : ''}</div>`;

  return {
    root,
    el,
    help,
    seg,
    mapRow,
    esc,
    TITLE,
    menu,
    clearMenu: () => menu('', ''),
    touch: (on) => root.classList.toggle('touch', on),
    safe() {
      const cs = getComputedStyle(root, '::after');
      return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, t: parseFloat(cs.paddingTop) || 0 };
    },
    note(msg) {
      show('note', Boolean(msg));
      if (msg) text('note', msg);
    },
    hud(on) {
      once('hud', on, () => { hud.hidden = !on; });
    },
    text, show, scale, flag, once,
    vitals(hp, regen, shield = 0, plus = false) {
      const v = Math.ceil(hp);
      show('sh', shield > 0);
      show('shRow', shield > 0);
      if (shield > 0) { text('shNum', String(Math.ceil(shield))); scale('shBar', shield / 50); }
      flag('hp', 'plus', plus);
      text('hpNum', String(v));
      text('hpNote', regen ? 'erholt sich' : '');
      scale('hpBar', hp / 100);
      flag('hp', 'low', v <= 30);
    },
    guns(idx, ammo, mag, reloading) {
      once('gun', idx, () => { gunTabs.forEach((t, i) => t.classList.toggle('on', i === idx)); el.gunName.textContent = weapons[idx].name; });
      once('ammo', `${ammo}/${mag}`, () => { el.ammo.innerHTML = `${ammo}<small> / ${mag}</small>`; });
      flag('guns', 'low', !reloading && ammo <= mag * 0.25);
    },
    /** list: up to three [kind, share left or -1, big text] */
    effects(list) {
      chips.forEach((c, i) => {
        const f = list[i];
        once(`f${i}`, f ? f[0] : -1, (k) => {
          c.d.hidden = k < 0;
          if (k < 0) return;
          c.d.style.setProperty('--c', tint(k));
          c.icon.innerHTML = ICONS[k];
          c.name.textContent = FINDS[k].name;
        });
        if (!f) return;
        once(`fn${i}`, f[2], (v) => { c.num.textContent = v; });
        once(`fb${i}`, Math.round(f[1] * 100), (v) => { c.bar.style.transform = `scaleX(${Math.max(0, v / 100)})`; });
        once(`fe${i}`, f[1] >= 0 && Number(f[2]) <= 3, (v) => c.d.classList.toggle('end', v));
      });
      const top = list.find((f) => f[1] >= 0);
      once('aura', top ? top[0] : -1, (k) => { el.aura.hidden = k < 0; if (k >= 0) el.aura.style.setProperty('--c', tint(k)); });
    },
    got(g) {
      show('get', Boolean(g));
      if (!g) return;
      once('getk', g.kind, (k) => { el.get.style.setProperty('--c', tint(k)); el.getIcon.innerHTML = ICONS[k]; });
      text('getA', g.text);
      text('getB', g.sub);
      once('geto', Math.round(Math.min(1, g.life * 4) * 10), (v) => { el.get.style.opacity = v / 10; });
    },
    cross(visible, gap, lock) {
      show('cross', visible);
      once('gap', Math.round(gap * 2), () => el.cross.style.setProperty('--g', `${gap.toFixed(1)}px`));
      flag('cross', 'lock', lock);
    },
    hitmark(t, crit, kill) {
      show('hit', t > 0);
      if (t <= 0) return;
      once('hitcls', `${crit}${kill}`, () => { el.hit.className = `kk-hit${kill ? ' kill' : crit ? ' crit' : ''}`; });
      el.hit.style.transform = `scale(${(0.8 + Math.min(1, t * 5) * 0.4).toFixed(2)})`;
    },
    hurt: (v) => once('hurt', Math.round(v * 40), () => { el.hurt.style.opacity = v.toFixed(2); }),
    tag(x, y, name, pct, alpha = 1) {
      const p = tags[counts.tag];
      if (!p) return;
      counts.tag++;
      if (p.txt !== name) p.a.textContent = p.txt = name;
      const q = Math.round(pct * 50);
      if (p.pct !== q) {
        p.pct = q;
        p.i.style.transform = `scaleX(${pct.toFixed(2)})`;
        p.i.parentElement.style.visibility = pct >= 1 ? 'hidden' : 'visible';
      }
      put(p, x, y, alpha);
    },
    num(x, y, value, big, alpha) {
      const p = nums[counts.num];
      if (!p) return;
      counts.num++;
      if (p.txt !== value) p.d.textContent = p.txt = value;
      if (p.cls !== big) p.d.classList.toggle('big', (p.cls = big));
      put(p, x, y, alpha);
    },
    arc(angle, alpha) {
      const p = arcs[counts.arc];
      if (!p) return;
      counts.arc++;
      p.d.style.transform = `rotate(${angle.toFixed(3)}rad)`;
      p.d.style.opacity = p.o = alpha.toFixed(2);
    },
    endMarks() {
      rest(tags, counts.tag); rest(nums, counts.num); rest(arcs, counts.arc);
      counts.tag = counts.num = counts.arc = 0;
    },
    banner(b) {
      show('banner', Boolean(b));
      if (!b) return;
      text('bannerA', b.text);
      text('bannerB', b.sub || '');
      once('bannerO', Math.round(Math.min(1, b.life * 3) * 10), (v) => { el.banner.style.opacity = v / 10; });
    },
    out(a, b) {
      show('out', Boolean(a));
      if (a) { text('outA', a); text('outB', b); }
    },
    feed(list) {
      once('feed', list.map((f) => f.a + f.b).join('|'), () => {
        el.feed.innerHTML = list.map((f) => `<div><b style="color:${f.ca}">${esc(f.a)}</b><span style="display:inline-flex">${SPLAT}</span><b style="color:${f.cb}">${esc(f.b)}</b></div>`).join('');
      });
    },
    list(rows) {
      show('side', rows.length > 1);
      once('list', rows.map((r) => r.join()).join('|'), () => {
        el.sideList.innerHTML = rows.map(([c, n, v, me, dim]) => `<li class="${me ? 'me' : ''}${dim ? ' alt' : ''}"><span class="kk-dot" style="background:${c}"></span><b>${esc(n)}</b>${v}</li>`).join('');
      });
    },
    radar(yaw, list, r) {
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      for (let i = 0; i < dots.length; i++) {
        const o = list[i];
        once(`d${i}`, Boolean(o), (on) => { dots[i].hidden = !on; });
        if (!o) continue;
        let x = ((o[0] * cos + o[1] * sin) * r) / 28;
        let y = ((-o[0] * sin + o[1] * cos) * r) / 28;
        const d = Math.hypot(x, y);
        if (d > r - 9) { x *= (r - 9) / d; y *= (r - 9) / d; }
        dots[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        once(`dc${i}`, o[2] + o[3], () => { dots[i].style.background = o[2]; dots[i].className = o[3] ? '' : 'f'; }); // foes square, friends round
      }
    },
    placeTouch(L) {
      el.touch.innerHTML = [['stick', 'kk-stick', ''], ['knob', 'kk-knob', ''], ['fire', 'fire', 'Farbe'], ['jump', '', 'Hopp'], ['aim', '', 'Ziel'], ['reload', '', 'Laden'], ['slide', '', 'Rutsch'], ['bomb', 'bomb', ICONS[BOMB]]]
        .map(([k, cls, t]) => { const p = k === 'knob' ? { ...L.stick, r: L.stick.r * 0.44 } : L[k]; return `<div class="kk-t ${cls}" data-k="${k}" style="left:${p.x - p.r}px;top:${p.y - p.r}px;width:${p.r * 2}px;height:${p.r * 2}px">${t}</div>`; }).join('') +
        `<div class="kk-t sq" data-k="weapon" style="left:${L.weapon.x}px;top:${L.weapon.y}px;width:${L.weapon.w}px;height:${L.weapon.h}px"><span></span><strong></strong></div>`;
      for (const k of ['stick', 'knob', 'fire', 'jump', 'aim', 'reload', 'slide', 'bomb', 'weapon']) { el[`t_${k}`] = el.touch.querySelector(`[data-k=${k}]`); }
      el.t_wn = el.t_weapon.firstElementChild;
      el.t_wa = el.t_weapon.lastElementChild;
      for (const k of [...last.keys()]) if (k.includes('t_') || k === 'stickpos' || k === 'knobpos') last.delete(k);
    },
    stick(dx, dy, kx, ky) {
      once('stickpos', `${Math.round(dx)},${Math.round(dy)}`, () => { el.t_stick.style.transform = `translate(${dx}px,${dy}px)`; });
      once('knobpos', `${Math.round(dx + kx)},${Math.round(dy + ky)}`, () => { el.t_knob.style.transform = `translate(${dx + kx}px,${dy + ky}px)`; });
    },
    destroy() {
      root.removeEventListener('click', press);
      root.remove();
    },
  };
}
