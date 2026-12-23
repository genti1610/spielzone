import { baseCss } from '../spielzeug/kit.js';

// Glossy plastic toys on deep blue.
export const CSS = `${baseCss('sw')}
.sw{--floor:#1748a8;--ink:#0b2359;--soft:#3d5288;--panel:#fff6e6;--key:#ffffff;--edge:#cfdcf5;--on:#ffc71f;--on-ink:#3b2500;--on-edge:#d18f00;--pick:#1fb97a;--pick-ink:#05301d;--pick-edge:#0c7f50;--go:#ea2a1c;--go-ink:#fff;--go-edge:#a2130a;--star:#f09a00;--star-off:#cfd6e6;--deep:#0b2359;--focus:#ff7d1c}
.sw .panel{border-radius:28px;box-shadow:inset 0 -10px 0 #ecd5ad,0 0 0 5px #ff7d1c}
.sw .mode{border-radius:18px;min-height:64px}
.sw .main,.sw .quiet,.sw .seg button{border-radius:18px}
.sw .title{gap:1px}
.sw .title i{font-weight:800;font-size:clamp(34px,min(11.5cqw,11cqh),78px);line-height:1;color:var(--c);-webkit-text-stroke:.2em #0b2359;paint-order:stroke fill;text-shadow:0 .09em 0 #0b2359}
.sw.wide .title i{font-size:clamp(26px,min(6.4cqw,11cqh),84px)}
.sw .title i:nth-child(odd){transform:rotate(-5deg)}.sw .title i:nth-child(3n){transform:translateY(7%) rotate(5deg)}
.sw .cap{font-weight:700;font-size:14px;color:#d5e3ff;text-align:center;transform:translateX(-50%);white-space:nowrap}
.sw .stats{color:#fff;font-weight:650;font-size:13px;display:grid;gap:7px;text-align:center;transform:translateX(-50%)}
.sw .stats span{display:block;color:#d5e3ff}
.sw .stats b{display:block;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:20px;line-height:1;font-variant-numeric:tabular-nums}
.sw .stats .bigger b{font-size:min(20px,5.200cqw)}
.sw.wide .stats{gap:12px;font-size:15px}.sw.wide .stats b{font-size:30px}
.sw.low .stats{gap:4px;font-size:12px;grid-template-columns:1fr}.sw.low .stats b{font-size:17px}
.sw .holdbox{transform:translateX(-50%);border-radius:16px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.28)}
.sw .holdbox[aria-disabled=true]{box-shadow:inset 0 0 0 3px rgba(255,255,255,.12)}
.sw .goalbar{background:var(--panel);color:var(--ink);border-radius:14px;box-shadow:inset 0 -5px 0 #ecd5ad;padding:5px 13px 9px;font-weight:700;font-size:15px;display:flex;gap:10px;align-items:center;transform:translateX(-50%);white-space:nowrap}
.sw .goalbar em{font-style:normal;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:19px;font-variant-numeric:tabular-nums}
.sw .tools{display:flex;gap:7px}
.sw .tool{min-width:48px;height:48px;border-radius:15px;background:#fff6e6!important;color:var(--ink);box-shadow:inset 0 -5px 0 #ecd5ad;display:grid;place-items:center;font-weight:700!important;font-size:12px!important;padding:0 6px 5px!important}
.sw .tool:disabled{color:#8b95b0}
.sw .pads{left:6px;right:6px;bottom:6px;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;touch-action:none}
.sw .pad{height:56px;border-radius:18px;background:var(--p)!important;color:var(--q)!important;display:flex;align-items:center;justify-content:center;gap:7px;font-weight:800!important;font-size:16px!important;box-shadow:inset 0 -6px 0 rgba(0,0,0,.24),inset 0 2px 0 rgba(255,255,255,.45);touch-action:none!important}
.sw .pad.down,.sw .pad.drop{grid-column:span 2}
.sw .pad.held{transform:translateY(3px);box-shadow:inset 0 -2px 0 rgba(0,0,0,.24)}
.sw.wide .pads{display:contents}
.sw.wide .pad{position:absolute;width:74px;height:64px;pointer-events:auto}
.sw.wide .pad.left{left:8px;bottom:80px}.sw.wide .pad.right{left:90px;bottom:80px}.sw.wide .pad.down{left:8px;bottom:8px;width:156px}
.sw.wide .pad.ccw{right:90px;bottom:80px}.sw.wide .pad.cw{right:8px;bottom:80px}.sw.wide .pad.drop{right:8px;bottom:8px;width:156px}
.sw .rivals{display:flex;gap:8px;justify-content:center}
.sw .rival{display:flex;align-items:center;gap:6px;color:#fff;font-weight:700;font-size:13px;line-height:1.15;background:#0d2f7c;border-radius:12px;padding:5px 8px 5px 5px;position:relative}
.sw .rival canvas{border-radius:5px;background:#081f56;display:block}
.sw .rival small{display:block;font-weight:600;color:#c4d5fb;font-size:12px}
.sw .rival.hit{animation:sw-hit .35s}
.sw .rival.out canvas{opacity:.35}
@keyframes sw-hit{25%{transform:translateX(-6px) rotate(-2deg)}60%{transform:translateX(5px) rotate(2deg)}}
.sw.wide .rivals{flex-direction:column}
.sw.wide .rival{flex-direction:column;align-items:center;text-align:center;padding:8px 8px 9px;font-size:15px}
.sw .shot{width:46px;height:46px;border-radius:15px;background:#ea2a1c;color:#fff;display:grid;place-items:center;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:21px;box-shadow:inset 0 -6px 0 #a2130a,inset 0 2px 0 rgba(255,255,255,.45);left:-23px;top:-23px}
.sw .shot.mine{background:#ffc71f;color:#3b2500;box-shadow:inset 0 -6px 0 #d18f00,inset 0 2px 0 rgba(255,255,255,.6)}
.sw .warn{color:#fff;background:#c81e12;border-radius:12px;padding:5px 11px 6px;font-weight:800;font-size:15px;white-space:nowrap;display:flex;gap:6px;align-items:center;transform:translateX(-50%)}
.sw .message{transform:translate(-50%,-50%);text-align:center;color:#fff;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:clamp(28px,9cqw,56px);line-height:1.05;-webkit-text-stroke:9px #0b2359;paint-order:stroke fill;width:min(90%,520px)}
.sw.wide .message{font-size:clamp(28px,4.500cqw,54px)}
.sw .message small{display:block;font-size:.42em;line-height:1.3;-webkit-text-stroke-width:6px;font-family:"Figtree",system-ui,sans-serif;font-weight:700}
.sw .sets label{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-weight:700}
.sw .sets input{grid-column:span 2;width:100%;height:34px;margin:0;accent-color:#ea2a1c;touch-action:pan-x}
.sw .sets .seg{margin-top:4px}
.sw .vsrow{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.sw .vsrow button{min-height:58px;border-radius:14px;background:var(--key);box-shadow:inset 0 0 0 2px var(--edge),inset 0 -5px 0 var(--c);font-weight:700;font-size:13px;line-height:1.1;padding:3px 3px 8px}
.sw .vsrow button[aria-pressed=true]{background:var(--on);box-shadow:inset 0 0 0 3px var(--ink),inset 0 -6px 0 var(--on-edge)}
.sw .vsrow button:disabled{color:#5f6b88}
.sw .places{display:grid;gap:5px;font-weight:700}
.sw .places div{display:grid;grid-template-columns:26px 1fr auto;padding:6px 10px;border-radius:10px;background:var(--key)}
.sw .places .me{background:#ffe08a}
.sw .chapter:nth-child(1){--cb:#ffc71f;--ci:#3b2500}.sw .chapter:nth-child(2){--cb:#45b2f2;--ci:#04264a}.sw .chapter:nth-child(3){--cb:#9a5ff0;--ci:#fff}.sw .chapter:nth-child(4){--cb:#c81e12;--ci:#fff}
.sw .chapter:nth-child(3){--cb:#7a3fd4}
`;
