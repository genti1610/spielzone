import { baseCss } from '../spielzeug/kit.js';

// Round knobs, peach and plum.
export const CSS = `${baseCss('sf')}
.sf{--floor:#9a6ddb;--ink:#2e1457;--soft:#5c4185;--panel:#ffe6d8;--key:#fff8f3;--edge:#f3bfa8;--on:#ffc814;--on-ink:#2e1457;--on-edge:#d49400;--pick:#5b2bb5;--pick-ink:#fff;--pick-edge:#3a1580;--go:#d92d18;--go-ink:#fff;--go-edge:#8f1808;--star:#e07800;--star-off:#e9c3b3;--deep:#2e1457;--focus:#2e1457}
.sf .panel{border-radius:34px;box-shadow:inset 0 -11px 0 #eebf82,inset 0 -14px 0 #c98d4c;padding:18px 18px 29px}
.sf .mode{border-radius:24px;padding:11px 16px 14px!important}
.sf .main,.sf .quiet,.sf .seg button{border-radius:999px}
.sf .title{gap:0;top:clamp(8px,3cqh,28px)}
.sf .title i{font-weight:800;font-size:clamp(34px,min(12cqw,10cqh),76px);line-height:1;color:#fff;text-shadow:0 .07em 0 #5b2bb5,0 .11em 0 #2e1457}
.sf.wide .title i{font-size:clamp(26px,min(6.6cqw,11cqh),82px)}
.sf .title i{transform:translateY(calc(sin(var(--k) * 1.1) * .13em))}
.sf .say{left:50%;top:8px;transform:translateX(-50%);background:var(--panel);border-radius:999px;box-shadow:inset 0 -5px 0 #eebf82;padding:7px 20px 12px;text-align:center;min-width:176px;max-width:calc(100% - 150px)}
.sf .say b{display:block;font-family:"Bricolage Grotesque",system-ui,sans-serif;font-weight:800;font-size:20px;line-height:1.15;white-space:nowrap}
.sf .say small{display:block;font-size:13px;font-weight:600;color:var(--soft);white-space:nowrap}
.sf .say.you{background:#ffc814;box-shadow:inset 0 -5px 0 #d49400}.sf .say.you small{color:var(--ink)}
.sf .say.bad{background:#a31a0a;color:#fff;box-shadow:inset 0 -5px 0 #6e0f04}.sf .say.bad small{color:#fff}
.sf .lives{left:10px;top:12px;display:flex;gap:2px;color:#fff;height:44px;align-items:center}
.sf .lives i{color:#ff4b38;filter:drop-shadow(0 0 0 #fff) drop-shadow(0 2px 0 #2e1457)}.sf .lives i.off{color:#6c43a8;filter:none}
.sf .score{right:12px;top:9px;color:#fff;text-align:right;font-size:13px;font-weight:650;line-height:1.2}
.sf .score .num{font-size:25px;display:block}
.sf .track{left:50%;top:76px;transform:translateX(-50%);display:flex;align-items:flex-end;gap:5px;max-width:calc(100% - 20px);height:34px}
.sf .track i{height:16px;border-radius:8px;background:#6c43a8;width:calc(16px * var(--d));flex:0 1 auto;min-width:7px;position:relative;box-shadow:inset 0 0 0 2px #cdb2f2;transition:background .1s}
.sf .track i.two::after{content:"";position:absolute;left:0;right:0;bottom:19px;height:8px;border-radius:4px;background:inherit;box-shadow:inherit}
.sf .track i.on{background:#ffc814;box-shadow:inset 0 0 0 2px #fff}.sf .track i.bad{background:#e8291f;box-shadow:inset 0 0 0 2px #fff}
.sf .track.pitch{height:56px}.sf .track.pitch i{transform:translateY(calc(var(--h) * -34px));background:#2e1457}.sf .track.pitch i.on{background:#ffc814}
.sf .card{left:50%;top:50%;transform:translate(-50%,-50%);background:var(--panel);border-radius:30px;box-shadow:inset 0 -9px 0 #eebf82;padding:17px 24px 24px;text-align:center;width:max-content;max-width:calc(100% - 28px)}
.sf .card h2{font-size:30px;font-weight:800;line-height:1.1}.sf .card p{font-weight:600;max-width:300px;margin:4px auto 0}
.sf .card span{display:flex;justify-content:center;gap:10px;color:#5b2bb5;margin-bottom:6px}
.sf .foot{left:50%;bottom:9px;transform:translateX(-50%);display:flex;gap:9px}
.sf .foot button{min-height:46px;border-radius:999px;background:var(--panel);box-shadow:inset 0 -5px 0 #eebf82;padding:0 17px 5px;font-weight:700;display:flex;align-items:center;gap:7px;white-space:nowrap}
.sf .foot button:disabled{color:#6d568d}
.sf .foot button[aria-pressed=true]{background:#ffc814;box-shadow:inset 0 -5px 0 #d49400}
.sf.wide .say{top:14px}.sf.wide .say b{font-size:26px}.sf.wide .say small{font-size:15px}.sf.wide .track{top:100px}
.sf.wide .score .num{font-size:36px}.sf.wide .score{right:20px;font-size:15px}.sf.wide .lives{left:18px}
.sf.low .say{left:10px;top:52px;transform:none;min-width:0;width:178px;max-width:none;border-radius:20px;padding:7px 12px 11px}.sf.low .say b{font-size:19px;white-space:normal}.sf.low .say small{font-size:13px;white-space:normal}
.sf.low .track{top:auto;bottom:66px;left:10px;transform:none;max-width:180px;flex-wrap:wrap;height:auto}.sf.low .track.pitch{flex-wrap:nowrap}.sf.low .lives{top:4px;left:10px}
.sf.low .foot{left:10px;transform:none;bottom:8px}.sf.low .foot button{padding:0 12px 5px;font-size:14px}
.sf .chapter:nth-child(1){--cb:#ffc814;--ci:#2e1457}.sf .chapter:nth-child(2){--cb:#ff9c80;--ci:#2e1457}.sf .chapter:nth-child(3){--cb:#0b7a5f;--ci:#fff}.sf .chapter:nth-child(4){--cb:#2e1457;--ci:#fff}.sf .chapter:nth-child(5){--cb:#c42815;--ci:#fff}
.sf .lv.tune{border-radius:26px}
`;
