import { baseCss } from '../spielzeug/kit.js';

// Walnut, cream paper and red lacquer on mustard.
export const CSS = `${baseCss('rb')}
.rb{--floor:#f2a01c;--ink:#3a1f0c;--soft:#6d4522;--panel:#fff1d6;--key:#fffaf0;--edge:#e4c491;--on:#ffd062;--on-ink:#3a1f0c;--on-edge:#d08a10;--pick:#0f7f53;--pick-ink:#fff;--pick-edge:#07502f;--go:#dc2b19;--go-ink:#fff;--go-edge:#8f150a;--star:#e07a00;--star-off:#dcc39c;--deep:#4a2008}
.rb .panel{box-shadow:inset 0 0 0 4px #8a4d29,inset 0 -9px 0 #5f3218;padding-bottom:26px}
.rb .title i{font-weight:800;font-size:clamp(25px,min(8.2cqw,9cqh),56px);line-height:1;width:1.2em;height:1.22em;display:grid;place-items:center;border-radius:.2em;background:var(--c);color:var(--t);box-shadow:inset 0 -.14em 0 rgba(50,15,0,.28),inset 0 .08em 0 rgba(255,255,255,.4),0 .1em 0 rgba(110,55,0,.25)}
.rb.wide .title i{font-size:clamp(22px,min(5.2cqw,9cqh),60px)}
.rb .title i:nth-child(3n+1){transform:rotate(-3deg)}.rb .title i:nth-child(3n){transform:translateY(5%) rotate(2deg)}
.rb .sign{background:var(--panel);border-radius:12px;box-shadow:inset 0 0 0 3px #8a4d29,inset 0 -6px 0 #5f3218;padding:7px 13px 11px}
.rb .left{left:calc(8px + env(safe-area-inset-left,0px));top:7px;display:flex;gap:7px;align-items:stretch;max-width:calc(100% - 128px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px))}
.rb .score .num{font-size:26px}
.rb .score small{display:block;font-size:13px;font-weight:650;white-space:nowrap}
.rb .goals{display:flex;gap:11px;align-items:center;flex-wrap:nowrap}
.rb .goals span{display:flex;align-items:center;gap:5px;font-weight:800;font-size:19px;font-variant-numeric:tabular-nums}
.rb .goals .done{color:#0b6b43}
.rb .chip{width:22px;height:22px;border-radius:6px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25);display:block}
.rb .right{right:calc(8px + env(safe-area-inset-right,0px));top:7px;display:flex;gap:7px}
.rb .tool{min-width:52px;height:54px;border-radius:12px;background:var(--key)!important;box-shadow:inset 0 0 0 3px #8a4d29,inset 0 -6px 0 #5f3218;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;font-weight:700!important;font-size:12.500px!important;padding:0 6px 5px!important;white-space:nowrap}
.rb .tool:disabled{color:#8a7357}
.rb .pieces{left:50%;transform:translateX(-50%);bottom:calc(7px + env(safe-area-inset-bottom,0px));font-weight:700;font-size:14px;background:#5f3218;color:#fff1d6;border-radius:10px;padding:4px 12px 5px;white-space:nowrap}
.rb .note{left:50%;bottom:calc(5px + env(safe-area-inset-bottom,0px));z-index:1;transform:translateX(-50%);width:max-content;max-width:calc(100% - 20px);font-weight:700;text-align:center;font-size:15px}
.rb.wide .left{flex-direction:column;top:16px;left:calc(16px + env(safe-area-inset-left,0px));max-width:190px}
.rb.wide .score .num{font-size:38px}.rb.wide .score small{font-size:15px}
.rb.wide .goals{flex-direction:column;align-items:flex-start;gap:7px}.rb.wide .goals span{font-size:22px}
.rb.wide .right{top:16px;right:calc(16px + env(safe-area-inset-right,0px));flex-direction:column}
.rb.wide .tool{width:66px;height:62px}
.rb.wide .note{bottom:calc(12px + env(safe-area-inset-bottom,0px))}.rb.wide .pieces{left:calc(16px + env(safe-area-inset-left,0px));transform:none;bottom:calc(16px + env(safe-area-inset-bottom,0px));font-size:16px}
.rb.low .left{top:6px;left:calc(6px + env(safe-area-inset-left,0px))}.rb.low .score .num{font-size:24px}.rb.low .right{top:6px;right:calc(6px + env(safe-area-inset-right,0px))}.rb.low .tool{width:62px;height:50px}.rb.low .note{left:calc(6px + env(safe-area-inset-left,0px));top:62px;bottom:auto;transform:none;max-width:158px;font-size:13px;text-align:left}.rb.low .pieces{bottom:calc(6px + env(safe-area-inset-bottom,0px));left:calc(6px + env(safe-area-inset-left,0px));font-size:13px}
.rb .chapter:nth-child(1){--cb:#e8a04a;--ci:#3a1f0c}.rb .chapter:nth-child(2){--cb:#8a4d29;--ci:#fff1d6}.rb .chapter:nth-child(3){--cb:#bfe4f7;--ci:#0d3d5e}.rb .chapter:nth-child(4){--cb:#0f7f53;--ci:#fff}.rb .chapter:nth-child(5){--cb:#ffc93a;--ci:#3a1f0c}.rb .chapter:nth-child(6){--cb:#c02413;--ci:#fff}
`;
