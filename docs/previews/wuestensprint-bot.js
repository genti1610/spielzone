// In the page: plays with real key events, planning ahead with the game's own rules.
import { step, DT } from '/js/games/wuestensprint/sim.js';
const ACT = [[0,0,0],[1,1,0],[0,1,0],[0,0,1]]; const T = 6;
const key = (p, h) => `${Math.round(p.x/5)}|${Math.round(p.y/6)}|${Math.round(p.vy/70)}|${+p.ground}${+p.flap}${+p.gliding}${+p.sliding}${+p.downLock}${h}|${p.roses||0}`;
function plan(w, p0, held0, down0, far, pad, wantRoses) {
  const s0 = { ...p0, trial: true, pad, ei: Math.max(0, p0.ei - 3), roses: 0, inv: 0, hp: 1 };
  const roses = wantRoses ? w.ents.filter((e) => e.k === 'rose' && !e.done && e.x > p0.x) : [];
  // things already collected stay collected
  let done = null; for (const e of w.ents) if (e.done && Math.abs(e.x - p0.x) < 1500) done = { id: e.id, next: done }; s0.done = done;
  const st = [{ p: s0, h: held0, d: down0, par: null, a: 0 }]; const seen = new Set(); let n = 0, best = st[0];
  while (st.length && n++ < 9000) {
    const s = st.pop(); if (s.p.x > best.p.x) best = s;
    if (s.p.x >= far && s.p.ground || s.p.won) { best = s; best.ok = 1; break; }
    const ord = s.p.ground ? [3,1,0] : s.p.vy > 0 ? (s.h ? [3,1,0,2] : [3,1,0]) : (s.h ? [1,3,2,0] : [3,1,0]);
    for (const a of ord) { const [pr,h,d] = ACT[a]; if (a === 1 && !s.p.ground && !s.p.flap && s.p.coyote <= 0) continue;
      const p = { ...s.p }, inp = { press: !!pr, held: !!h, down: !!d }; for (let i = 0; i < T && !p.dead; i++) step(w, p, inp, DT, null);
      if (p.dead) continue; if (roses.length && (p.roses||0) < roses.filter((r) => r.x < p.x - 45).length) continue;
      const k = key(p, h); if (seen.has(k)) continue; seen.add(k); st.push({ p, h, d, par: s, a }); } }
  const out = []; for (let s = best; s.par; s = s.par) out.unshift({ x: s.par.p.x, a: s.a }); return { out, ok: !!best.ok, n };
}
const ev = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true }));
window.__auto = (opt = {}) => { let q = [], h = 0, d = 0, fails = 0; const g = window.__game.debug; let until = 0, last = null; window.__autoLog = { fails: 0 };
  const loop = () => { if (window.__stopAuto) return; const s = g.state; if (s.mode === 'run') { const p = s.p, w = s.course;
      if (w !== last) { last = w; q = []; until = 0; } if (p.x >= until || !q.length) { let r = plan(w, p, h, d, p.x + p.v * 2.4, 4, opt.roses); if (!r.ok) r = plan(w, p, h, d, p.x + p.v * 2.4, 0, false); if (!r.ok) window.__autoLog.fails++; q = r.out; until = p.x + p.v * 0.7; }
      const v = p.v * DT; let hit = null; while (q.length && q[0].x <= p.x + v * 1.0) hit = q.shift();
      if (hit) { const [pr, hh, dd] = ACT[hit.a]; if (pr) { if (h) ev('keyup', ' '); ev('keydown', ' '); } else if (h && !hh) ev('keyup', ' '); if (dd && !d) ev('keydown', 'ArrowDown'); if (!dd && d) ev('keyup', 'ArrowDown'); h = hh; d = dd; } }
    else { h = d = 0; q = []; until = 0; } requestAnimationFrame(loop); }; loop(); };
