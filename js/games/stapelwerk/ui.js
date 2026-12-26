// Drop Stack: small helpers, symbols and the stylesheet.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const fmt = (n) => Math.round(n).toLocaleString('de-DE');
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function loadSave(key, empty) {
  let data = { ...empty };
  try {
    data = { ...empty, ...JSON.parse(localStorage.getItem(key) || '{}') };
  } catch { /* broken or blocked storage: start fresh */ }
  return {
    data,
    write() {
      try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* private mode */ }
    },
  };
}

const PATHS = {
  left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  right: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  down: '<path d="M5.5 9.5 12 16l6.5-6.5"/>',
  drop: '<path d="M12 3.5v11M6.5 9.5 12 15l5.5-5.5M5 20h14"/>',
  cw: '<path d="M19 12a7 7 0 1 1-2.2-5.1L19.5 9.5M19.5 4v5.5H14"/>',
  ccw: '<path d="M5 12a7 7 0 1 0 2.2-5.1L4.5 9.5M4.5 4v5.5H10"/>',
  tune: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.3"/><circle cx="8.5" cy="17" r="2.3"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  undo: '<path d="M8.5 5 4 9.5 8.5 14M4.5 9.5H15a5 5 0 0 1 0 10h-4"/>',
  again: '<path d="M19 12a7 7 0 1 1-2.2-5.1L19.5 9.5M19.5 4v5.5H14"/>',
  tip: '<path d="M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.7.6-1 1.3-1 3h-5c0-1.7-.3-2.4-1-3z"/>',
  grid: '<path d="M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z"/>',
};
export const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
/** Rating of a task: three marks, filled ones are also larger, so it does not depend on colour. */
export const marks = (n, size = 10) => `<span class="ds-marks" role="img" aria-label="${n} von 3" style="--m:${size}px">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

/** Arrow keys and Enter inside a menu. */
export function menuKey(e, box) {
  const list = [...box.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent);
  if (!list.length) return;
  const step = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[e.key];
  const at = list.includes(document.activeElement) ? document.activeElement : null;
  if (!step) {
    if ((e.key === 'Enter' || e.key === ' ') && !at) {
      e.preventDefault();
      if (!e.repeat) box.querySelector('.ds-main')?.click();
    }
    return;
  }
  e.preventDefault();
  if (!at) { (box.querySelector('.ds-main') || list[0]).focus(); return; }
  const mid = (n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [x, y] = mid(at);
  let best = null;
  let cost = Infinity;
  for (const b of list) {
    const [bx, by] = mid(b);
    const along = (bx - x) * step[0] + (by - y) * step[1];
    if (b === at || along < 4) continue;
    const v = along + (Math.abs((bx - x) * step[1]) + Math.abs((by - y) * step[0])) * 2.5;
    if (v < cost) { cost = v; best = b; }
  }
  best?.focus();
}

export const CSS = `
.ds{position:absolute;inset:0;overflow:hidden;color:#f4ece2;font:500 15px/1.35 Figtree,system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;
  --ac:#ff7a45;--ink:#1c0b04;--mut:#b9aeb4;--line:rgba(255,240,225,.14);
  background:radial-gradient(120% 90% at 50% 0,#2a2130 0,#1b1621 46%,#121017 100%)}
.ds *{box-sizing:border-box}
.ds .ds-canvas{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none}
.ds button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ds button:focus-visible{outline:2.5px solid #ffd9c4;outline-offset:3px}
.ds svg{display:block;flex:none}
.ds h1,.ds h2,.ds h3,.ds p{margin:0}
.ds h1,.ds h2,.ds .num,.ds-main{font-family:"Bricolage Grotesque",Figtree,sans-serif}
.ds .num,.ds-stats b,.ds-facts b{font-variant-numeric:tabular-nums}
.ds [hidden]{display:none!important}

.ds-hud,.ds-ui{position:absolute;inset:0;pointer-events:none}
.ds-hud button,.ds-ui>*{pointer-events:auto}
.ds-cap{position:absolute;font-size:13px;font-weight:600;color:var(--mut);white-space:nowrap}
.ds-holdbox{position:absolute;border-radius:6px}
.ds-stats{position:absolute;display:grid;gap:14px;text-align:right}
.ds-stats span{display:block;font-size:13px;font-weight:600;color:var(--mut)}
.ds-stats b{display:block;font:700 26px/1.1 "Bricolage Grotesque",Figtree,sans-serif}
.ds-stats .big b{font-size:34px}
.ds.low .ds-stats{gap:5px}.ds.low .ds-stats span{font-size:11.5px}.ds.low .ds-stats b,.ds.low .ds-stats .big b{font-size:17px}
.ds.up .ds-stats{display:flex;gap:0 14px;text-align:left;flex-wrap:wrap;align-content:flex-start;align-items:baseline}
.ds.up .ds-stats .big{width:100%}.ds.up .ds-stats .big span{display:none}.ds.up .ds-stats .big b{font-size:25px;line-height:1.150}
.ds.up .ds-stats div:not(.big){display:flex;gap:5px;align-items:baseline}
.ds.up .ds-stats span{font-size:12.5px}.ds.up .ds-stats b{font-size:15px}
.ds-goal{position:absolute;display:flex;align-items:center;gap:8px;font-weight:600;color:#e6dcd6;white-space:nowrap}
.ds-goal b{font:700 24px/1 "Bricolage Grotesque",Figtree,sans-serif;color:var(--ac)}
.ds-tools{position:absolute;display:flex;gap:4px}
.ds-tools button{width:44px;height:44px;display:grid;place-items:center;border-radius:8px;color:#e6dcd6}
.ds-tools button:hover{background:rgba(255,240,225,.08)}
.ds-tools button:disabled{opacity:.35;cursor:default}
.ds-call{position:absolute;pointer-events:none;font:700 24px/1.120 "Bricolage Grotesque",Figtree,sans-serif;text-align:right;animation:ds-call 1.3s both}
.ds-call small{display:block;font:600 14px/1.4 Figtree,sans-serif;color:#ffc3a6}
.ds-call.mid{text-align:center;transform:translateX(-50%);text-shadow:0 1px 10px #0c0a11,0 0 3px #0c0a11}
.ds.low .ds-call{font-size:16px}.ds.low .ds-call small{font-size:12px}
@keyframes ds-call{0%{opacity:0;translate:0 8px}12%,70%{opacity:1;translate:0 0}100%{opacity:0;translate:0 -4px}}
.ds-say{position:absolute;transform:translateX(-50%);pointer-events:none;text-align:center}
.ds-say>div{width:max-content;max-width:min(300px,78vw);font:700 40px/1.1 "Bricolage Grotesque",Figtree,sans-serif;padding:14px 18px;border-radius:10px;background:rgba(14,11,18,.86)}
.ds-say>div:empty{display:none}
.ds-say small{display:block;margin-top:6px;font:500 15px/1.450 Figtree,sans-serif;color:#ded2cd}
.ds-say .count{background:none;font-size:92px;text-shadow:0 2px 24px #0c0a11}

.ds-rivals{position:absolute;display:flex;gap:12px 18px}
.ds.wide .ds-rivals{flex-direction:column;flex-wrap:wrap;align-content:flex-start}
.ds.low .ds-rivals{gap:2px 8px}
.ds.up .ds-rivals{justify-content:center;gap:10px}
.ds-rival{position:relative;font-size:14px;font-weight:600;line-height:18px}
.ds.up .ds-rival{display:flex;gap:6px;font-size:12.5px;line-height:15px;min-width:0}
.ds.up .ds-rival p{width:46px;overflow-wrap:anywhere}
.ds-rival canvas{display:block;background:#0e0b13;box-shadow:0 0 0 1px rgba(255,240,225,.2)}
.ds-rival p{display:flex;justify-content:space-between;gap:6px;padding-top:4px;white-space:nowrap}
.ds.up .ds-rival p{display:block;white-space:normal;padding:0}
.ds.low .ds-rival p{padding-top:1px;font-size:11px;line-height:13px}.ds.low .ds-rival small{display:none}
.ds-rival small{font-size:12px;font-weight:500;color:var(--mut);display:block}
.ds-rival.out canvas{opacity:.3}
.ds-rival.hit canvas{animation:ds-hit .35s}
@keyframes ds-hit{0%{box-shadow:0 0 0 3px var(--ac)}100%{box-shadow:0 0 0 1px rgba(255,240,225,.2)}}
.ds-shot{position:absolute;left:-14px;top:-14px;width:28px;height:28px;display:grid;place-items:center;border-radius:5px;background:#ff5f3f;color:#1c0b04;font:800 15px/1 Figtree,sans-serif;pointer-events:none}
.ds-shot.mine{background:#f4ece2}

.ds-pads{position:absolute;left:0;right:0;bottom:0}
.ds-pad{position:absolute;display:grid;place-items:center;border-radius:10px;background:#2c2533!important;box-shadow:inset 0 1px 0 rgba(255,240,225,.12),0 2px 0 #0d0a11;color:#f4ece2}
.ds-pad.held{background:#43384c!important;box-shadow:inset 0 1px 0 rgba(255,240,225,.06);translate:0 1px}
.ds-pad.drop{background:var(--ac)!important;color:var(--ink)}
.ds-pad.drop.held{background:#ff9a70!important}
.ds.up .ds-pads{height:calc(136px + env(safe-area-inset-bottom,0px))}
.ds.up .ds-pad{width:calc((100% - 48px)/5);height:60px}
.ds.up .ds-pad.left{left:8px;top:0}.ds.up .ds-pad.right{left:calc((100% - 48px)/5 + 16px);top:0}
.ds.up .ds-pad.ccw{right:calc((100% - 48px)/5 + 16px);top:0}.ds.up .ds-pad.cw{right:8px;top:0}
.ds.up .ds-pad.hold{left:calc(50% - (100% - 48px)/10);top:0;font-size:13px;font-weight:700}
.ds.up .ds-pad.down{left:8px;top:68px;width:calc(50% - 12px)}.ds.up .ds-pad.drop{right:8px;top:68px;width:calc(50% - 12px)}
.ds.low .ds-pads{top:0;pointer-events:none}
.ds.low .ds-pad{width:76px;height:72px}
.ds.low .ds-pad.left{left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(90px + env(safe-area-inset-bottom,0px))}.ds.low .ds-pad.right{left:calc(94px + env(safe-area-inset-left,0px));bottom:calc(90px + env(safe-area-inset-bottom,0px))}.ds.low .ds-pad.down{left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));width:160px}
.ds.low .ds-pad.ccw{right:calc(94px + env(safe-area-inset-right,0px));bottom:calc(90px + env(safe-area-inset-bottom,0px))}.ds.low .ds-pad.cw{right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(90px + env(safe-area-inset-bottom,0px))}.ds.low .ds-pad.drop{right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));width:160px}
.ds.low .ds-pad.hold{left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(170px + env(safe-area-inset-bottom,0px));width:160px;height:52px;font-size:14px;font-weight:700}

.ds-panel{position:absolute;display:flex;flex-direction:column;gap:12px}
.ds.wide .ds-panel{right:max(clamp(16px,5vw,88px),calc(12px + env(safe-area-inset-right,0px)));top:50%;transform:translateY(-50%);width:min(400px,46vw);max-height:calc(100% - 20px - env(safe-area-inset-bottom,0px))}
.ds.up .ds-panel{left:0;right:0;bottom:0;padding:110px max(20px,env(safe-area-inset-right,0px)) calc(20px + env(safe-area-inset-bottom,0px)) max(20px,env(safe-area-inset-left,0px));max-height:100%;background:linear-gradient(transparent,#141118 96px)}
.ds h1{font-size:clamp(44px,6.2vw,76px);font-weight:800;line-height:.92;letter-spacing:-.035em;margin-bottom:8px}
.ds.low h1{font-size:32px;margin:0}.ds.up h1{font-size:52px}
.ds h2{font-size:32px;line-height:1.080;font-weight:750;letter-spacing:-.02em}
.ds.low h2{font-size:23px}
.ds-main{min-height:64px;border-radius:10px!important;background:var(--ac)!important;color:var(--ink)!important;font-size:24px!important;font-weight:750!important;padding:0 22px;transition:background .15s}
.ds-main:hover{background:#ff9364!important}.ds-main:active{translate:0 1px}
.ds.low .ds-main{min-height:48px;font-size:19px!important}
.ds-modes{display:grid}
.ds-modes button{display:flex;align-items:center;gap:12px;min-height:50px;padding:0 4px;text-align:left;border-bottom:1px solid var(--line);color:#d9cdd0}
.ds-modes button::before{content:"";width:9px;height:9px;border:2px solid #8d8189;border-radius:2px;flex:none}
.ds-modes b{font-weight:650;font-size:17px}.ds-modes small{margin-left:auto;font-size:14px;color:var(--mut)}
.ds-modes button[aria-pressed=true]{color:#fff}.ds-modes button[aria-pressed=true]::before{background:var(--ac);border-color:var(--ac)}
.ds-modes button:hover b{color:#fff}
.ds.low .ds-panel{gap:7px}.ds.low .ds-modes{grid-template-columns:1fr 1fr;column-gap:16px}.ds.low .ds-modes button{min-height:44px}.ds.low .ds-modes small{display:none}
.ds-row{display:flex;gap:10px;flex-wrap:wrap}
.ds-seg{display:flex;align-items:center;gap:6px}
.ds-seg>span{color:var(--mut);font-size:14px;margin-right:auto}
.ds-seg button,.ds-quiet{min-height:44px;min-width:46px;padding:0 12px;border-radius:8px;font-weight:600;color:#e6dcd6;background:rgba(255,240,225,.07)!important}
.ds-seg button:hover,.ds-quiet:hover{background:rgba(255,240,225,.13)!important}
.ds-seg button[aria-pressed=true]{background:#f4ece2!important;color:#1b1621}
.ds-quiet{display:inline-flex;align-items:center;justify-content:center;gap:8px}
.ds-quiet.sq{padding:0;width:44px}
.ds-foes{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.ds-foes button{min-height:46px;border-radius:8px;font-weight:600;font-size:14.5px;background:rgba(255,240,225,.07)!important;display:grid;place-items:center}
.ds-foes button[aria-pressed=true]{background:#f4ece2!important;color:#1b1621}
.ds-foes button:disabled{color:#948993;cursor:default}
.ds-panel header{display:flex;align-items:center;gap:12px}.ds-panel header b{margin-left:auto;font-size:17px;color:var(--mut)}
.ds-scroll{overflow:auto;touch-action:pan-y;display:grid;gap:16px;min-height:0;padding:2px;scrollbar-width:thin;scrollbar-color:#5a4f60 transparent}
.ds.up .ds-panel.full{top:0;padding:16px max(18px,env(safe-area-inset-right,0px)) calc(18px + env(safe-area-inset-bottom,0px)) max(18px,env(safe-area-inset-left,0px));background:#17131c}
.ds-chapter h3{font:700 18px/1.3 "Bricolage Grotesque",Figtree,sans-serif}
.ds-chapter p{color:var(--mut);font-size:14px;margin-bottom:8px}
.ds-levels{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.ds-levels button{min-height:54px;border-radius:8px;background:rgba(255,240,225,.07)!important;font:700 18px/1 "Bricolage Grotesque",Figtree,sans-serif;display:grid;place-content:center;justify-items:center;gap:6px}
.ds-levels button:hover:not(:disabled){background:rgba(255,240,225,.15)!important}
.ds-levels button:disabled{color:#8d8189;cursor:default}
.ds-marks{display:inline-flex;gap:calc(var(--m)*.35);align-items:center;height:var(--m)}
.ds-marks i{width:calc(var(--m)*.5);height:calc(var(--m)*.5);rotate:45deg;background:#746a76}
.ds-marks i.on{width:calc(var(--m)*.72);height:calc(var(--m)*.72);background:var(--ac)}
.ds-sets label{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-weight:600}
.ds-sets label b{font-variant-numeric:tabular-nums;color:#ffc3a6}
.ds-sets label small{grid-column:1/-1;font-weight:500;color:var(--mut);font-size:13.5px}
.ds-sets input{grid-column:1/-1;width:100%;height:36px;accent-color:var(--ac);touch-action:pan-x}
.ds-sets p{color:var(--mut);font-size:14px}
.ds-total{font-size:68px;font-weight:750;line-height:1;letter-spacing:-.03em}
.ds.low .ds-total{font-size:38px}
.ds-facts{display:grid;grid-template-columns:1fr auto;gap:7px 20px;font-size:16px;border-top:1px solid var(--line);padding-top:12px}
.ds-facts span{color:var(--mut)}.ds-facts b{text-align:right}
.ds.low .ds-facts{gap:2px 16px;padding-top:6px;font-size:14px}
@media (max-width:359px){.ds-foes{grid-template-columns:repeat(3,1fr)}}
@media (prefers-reduced-motion:reduce){.ds-call{animation:none}.ds-rival.hit canvas{animation:none}}
`;
