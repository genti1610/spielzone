// Racing together: everybody runs the same course at the same time and sees the others as ghosts.
// The games keep their rules. This file does the rest: common clock, countdown, positions, watching, ranking, next round.
//
// One person leads: the host, or whoever is next if the host is gone. The lead alone changes the round (seed, start,
// who is out), everybody knows its whole state and can carry on with it. Positions go directly to everybody and may get lost.
//
// Messages: gh.hi (just mounted), gh.s (state of the round, from the lead), gh.t / gh.u (clock), gh.p (positions, volatile),
//           gh.out (I am out), gh.go (please start the next round), gh.bye
import { addStrings, locale, onLang, t } from '../i18n.js';

const PER_SECOND = 30; // position messages of a whole room; every 20 of them cost one request of the free plan
const MAX_HZ = 9;
const MIN_HZ = 2.5;
const LEAD_IN = 3600; // ms from the start message to "go"
const NEXT_AFTER = 15000;
const LOADING = 5000; // the first round waits this long for slow devices
const LEAD_GONE = 2500;
const RACER_GONE = 8000;
const PAUSED_OUT = 12000;
const SILENT_OUT = 20000;

export const GHOST_COLORS = ['#ff8a5c', '#7ab8ff', '#ffd54f', '#d79bff', '#6fe3a5', '#ff86b8', '#6fdcf0', '#c8e66b', '#ffb0a0', '#a9b0ff', '#e8c9a0', '#9fe8d4'];

addStrings({
  'Warte auf die anderen …': 'Waiting for the others …', 'Gleich gehts los': 'Get ready', 'Los!': 'Go!',
  'Du schaust {name} zu': 'Watching {name}', 'Raus mit {n}': 'Out with {n}', 'Diese Runde schaust du zu, die nächste spielst du mit': 'You are watching this round and play in the next one',
  '← → wechselt': '← → to switch', 'Tippen wechselt': 'Tap to switch',
  'Rangliste': 'Ranking', 'Du': 'You', 'Du gewinnst': 'You win', '{name} gewinnt': '{name} wins', 'Gleichstand': 'It is a tie',
  'Nächste Runde': 'Next round', 'Nächste Runde in {n}': 'Next round in {n}', 'Zu lange pausiert': 'Paused for too long',
});

const CSS = `
.gst{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:6;color:#fff;font:600 15px/1.3 "Figtree",system-ui,sans-serif;text-align:center;-webkit-user-select:none;user-select:none}
.gst *{box-sizing:border-box}
.gst [hidden]{display:none!important}
.gst p,.gst h2,.gst ol{margin:0;padding:0}
.gst-count{position:absolute;left:0;right:0;top:9%;font:800 clamp(80px,21cqmin,170px)/.9 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-.05em;text-shadow:0 4px 40px rgba(0,0,0,.55),0 0 4px rgba(0,0,0,.5)}
.gst-count.text{font-size:clamp(28px,7cqmin,50px);letter-spacing:-.03em;line-height:1.1;padding:0 20px}
.gst-tag{position:absolute;left:0;top:0;white-space:nowrap;font-size:13px;line-height:1;will-change:transform;background:rgba(8,8,16,.55);border-radius:4px;padding:2px 5px;color:var(--c)}
.gst-tag.edge{background:rgba(8,8,16,.8);border-radius:5px;padding:5px 8px;display:flex;gap:6px;align-items:center;color:#fff}
.gst-tag.edge i{width:0;height:0;border:5px solid transparent;border-bottom-color:var(--c);border-top-width:0;transform:rotate(var(--r,0deg))}
.gst-watch{position:absolute;left:50%;bottom:max(16px,4cqh);transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);background:rgba(8,8,16,.82);border-radius:8px;padding:9px 16px}
.gst-watch small{display:block;font-size:13px;font-weight:500;color:#d2d2de}
.gst-watch b{color:var(--c)}
.gst-end{position:absolute;inset:0;display:flex;padding:14px;background:rgba(8,8,16,.5);pointer-events:auto;overflow:auto;touch-action:pan-y}
.gst-box{width:min(410px,100%);margin:auto;background:var(--gst-panel,#12121c);border-radius:10px;padding:20px;text-align:left;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.gst-box h2{font:800 clamp(27px,7cqmin,38px)/1 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-.03em;margin-bottom:14px;overflow-wrap:anywhere}
.gst-box ol{list-style:none;display:flex;flex-direction:column;gap:2px;margin-bottom:16px}
.gst-box li{display:grid;grid-template-columns:22px 12px 1fr auto;gap:9px;align-items:center;padding:8px 10px;border-radius:5px;font-size:16px}
.gst-box li.me{background:rgba(255,255,255,.12)}
.gst-box li i{width:12px;height:12px;border-radius:3px;background:var(--c)}
.gst-box li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gst-box li b{font-variant-numeric:tabular-nums}
.gst .gst-go{width:100%;min-height:56px;border:0;border-radius:6px;background:var(--gst-go,#fff);color:var(--gst-ink,#111);font:700 20px/1.1 "Bricolage Grotesque",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.gst .gst-go:focus-visible{outline:3px solid #fff;outline-offset:3px}
.gst-box p{font-size:14px;font-weight:500;color:#d2d2de;text-align:center;margin-top:10px}
@container (max-height:430px){.gst-box{padding:12px 16px;width:min(520px,100%)}.gst-box h2{font-size:24px;margin-bottom:6px}.gst-box li{padding:4px 8px}.gst-box ol{margin-bottom:8px;display:grid;grid-template-columns:1fr 1fr}.gst .gst-go{min-height:46px}.gst-count{top:7%}}
`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Curve through two points with known speeds (per second); exact for a jump. ms: time between them. */
export function hermite(p0, v0, p1, v1, k, ms) {
  const s = ms / 1000;
  const k2 = k * k;
  const k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + k) * s * v0 + (3 * k2 - 2 * k3) * p1 + (k3 - k2) * s * v1;
}

/**
 * options:
 *   root          element of the game, position: absolute
 *   net, sound
 *   first         sample at the start line, without the time: [field, …]
 *   mix(a, b, k, ms)   state between two samples (arrays, time at index 0), in any form the game likes
 *   ahead(a, ms)       optional: state after the newest sample. Then ghosts are shown where they are now, not where they were
 *   unit(n)       text for a score
 *   onPrepare({ seed, racing })   build the course, stand at the start
 *   onGo()        run
 *   onWatch()     the own run is over (or never began): show the others
 *   onLost(why)   the run ends because of a long pause
 */
export function createTogether({ root, net, sound, first, mix, ahead = null, unit = (n) => Math.floor(n).toLocaleString(locale()), onPrepare, onGo, onWatch = () => {}, onLost = () => {} }) {
  const box = document.createElement('div');
  box.className = 'gst';
  box.innerHTML = `<style>${CSS}</style><div class="gst-tags"></div><div class="gst-count" role="status" hidden></div><div class="gst-watch" hidden></div><div class="gst-end" hidden></div>`;
  root.append(box);
  const $ = (q) => box.querySelector(q);
  const countBox = $('.gst-count');
  const watchBox = $('.gst-watch');
  const endBox = $('.gst-end');
  const tagBox = $('.gst-tags');
  const touch = matchMedia('(pointer: coarse)').matches;

  const me = () => net.selfId;
  const offs = [];
  let S = null; // state of the round, see fresh()
  let offset = 0; // room time = performance.now() + offset
  let synced = false;
  let phase = 'wait'; // wait | count | run | watch | end, only for this device
  const ready = new Set(); // who has the game open, as far as known
  const left = new Set(); // who closed the game but may still be in the room
  let away = new Map(); // id -> since when it is not connected
  let tracks = new Map();
  let bornAt = performance.now();
  let hiAt = 0;
  let pausedAt = 0;
  let pausedFor = false;
  let touched = false; // any input in this run
  let mine = null; // { score, last } while racing or after
  let outAt = 0; // local time of the own end
  let outSent = 0;
  let base = 0; // race time minus time of the own run
  let pending = [];
  let recent = [];
  let sentAt = -1e9;
  let target = null;
  let counted = 99;
  let note = '';
  let destroyed = false;
  const tags = new Map();

  const now = () => performance.now();
  const room = () => now() + offset;
  const raceTime = () => (S ? room() - S.t0 : -1e9);
  const list = () => net.players();
  const here = () => list().filter((p) => (p.connected && !left.has(p.id)) || p.id === me());
  const isLead = () => Boolean(S) && S.lead === me();
  const nameOf = (id) => (id === me() ? t('Du') : list().find((p) => p.id === id)?.name || S?.names?.[id] || '?');
  const colorOf = (id) => GHOST_COLORS[Math.max(0, S ? S.who.indexOf(id) : 0) % GHOST_COLORS.length];
  /** Host first, then in the order of the room. */
  const order = () => { const l = list(); return [...l.filter((p) => p.isHost), ...l.filter((p) => !p.isHost)].map((p) => p.id); };
  const rank = (id) => { const i = order().indexOf(id); return i < 0 ? 99 : i; };
  const racing = () => Boolean(S && S.phase === 'race' && S.in.includes(me()));
  const alive = () => (S ? S.in.filter((id) => !(id in S.out)) : []);
  const hz = () => clamp(PER_SECOND / Math.max(1, alive().length), MIN_HZ, MAX_HZ);

  /* ---- Lead ---- */

  const fresh = () => ({ term: 1, v: 0, lead: me(), who: [], names: {}, n: 0, phase: 'wait', seed: 0, t0: 0, in: [], out: {}, idle: [], until: 0, on: [] });
  function publish() {
    S.v += 1;
    S.on = here().map((p) => p.id).filter((id) => id === me() || ready.has(id));
    for (const p of list()) {
      if (!S.who.includes(p.id)) S.who.push(p.id);
      S.names[p.id] = p.name;
    }
    net.send('gh.s', S);
    adopt();
  }
  function takeOver() {
    // the first lead sets the clock; without a common clock a running round means nothing
    S = S && synced ? { ...S, term: S.term + 1, lead: me() } : { ...fresh(), term: (S?.term ?? 0) + 1, n: S?.n ?? 0 };
    synced = true;
    publish();
  }
  function startRound() {
    S.n += 1;
    S.phase = 'race';
    S.seed = (Math.random() * 2 ** 31) | 0;
    S.t0 = Math.round(room() + LEAD_IN);
    S.in = here().map((p) => p.id).filter((id) => id === me() || ready.has(id));
    S.out = {};
    S.idle = [];
    S.until = 0;
    publish();
  }
  function strike(id, score, idle = false) {
    if (S.phase !== 'race' || !S.in.includes(id) || id in S.out) return;
    S.out[id] = Math.max(0, Math.floor(Number(score) || 0));
    if (idle) S.idle.push(id);
    if (!alive().length) {
      S.phase = 'end';
      // nobody touched anything: wait for a person instead of playing on alone
      S.until = S.idle.length === S.in.length ? 0 : Math.round(room() + NEXT_AFTER);
    }
    publish();
  }

  /** Runs four times a second on every device, also while the game is paused. */
  function beat() {
    if (destroyed) return;
    const at = now();
    const present = new Set(here().map((p) => p.id));
    for (const id of S ? new Set([...S.who, ...S.in]) : []) {
      if (present.has(id) || id === me()) away.delete(id);
      else if (!away.has(id)) away.set(id, at);
    }
    if (!S) {
      if (at - hiAt > 1000) hello();
      // normally the host opens; if it does not show up, the next one does
      const line = order().filter((id) => present.has(id) || id === me());
      const wait = net.isHost ? 700 : 3000 + 1200 * Math.max(0, line.indexOf(me()));
      if (at - bornAt > wait) takeOver();
      return;
    }
    if (isLead()) {
      if (S.phase === 'wait') {
        const all = here().every((p) => p.id === me() || ready.has(p.id));
        if ((all && here().length > 1) || at - bornAt > LOADING) startRound();
      } else if (S.phase === 'race') {
        for (const id of alive()) {
          if (id === me()) continue;
          const tr = tracks.get(id);
          const silent = raceTime() > SILENT_OUT && at - (tr?.heard ?? 0) > SILENT_OUT;
          if (silent || (away.has(id) && at - away.get(id) > RACER_GONE)) strike(id, tr?.score ?? 0);
        }
        if (!S.in.length) startRound();
      } else if (S.until && room() > S.until) startRound();
    } else if (away.has(S.lead) || !list().some((p) => p.id === S.lead)) {
      if (!away.has(S.lead)) away.set(S.lead, at);
      const line = order().filter((id) => present.has(id) && id !== S.lead);
      if (at - away.get(S.lead) > LEAD_GONE + 1500 * Math.max(0, line.indexOf(me()))) takeOver();
    }
    if (racing() && mine && !mine.done) {
      if (pausedFor && raceTime() > 0 && at - Math.max(pausedAt, S.t0 - offset) > PAUSED_OUT) {
        note = 'Zu lange pausiert';
        onLost(mine.score);
        finish(mine.score);
      }
    } else if (racing() && mine?.done && !(me() in S.out) && at - outSent > 2000) sendOut();
    if (phase === 'end') drawEnd();
  }

  /* ---- State ---- */

  /** still: only the connection was gone, the own run goes on. */
  function hello(still = false) {
    hiAt = now();
    net.send('gh.hi', still ? 1 : 0);
  }

  function receive(next) {
    if (!next || typeof next !== 'object' || !Array.isArray(next.who) || !Array.isArray(next.in)) return;
    if (S) {
      if (next.term < S.term || (next.term === S.term && next.lead !== S.lead && rank(next.lead) > rank(S.lead))) {
        if (isLead()) publish(); // somebody missed the change
        return;
      }
      if (next.term === S.term && next.lead === S.lead && next.v <= S.v) return;
    }
    const before = S?.lead;
    S = next;
    for (const id of S.on || []) if (!left.has(id)) ready.add(id);
    if (!S.on?.includes(me()) && now() - hiAt > 900) hello(true);
    if (!synced || before !== S.lead) sync();
    if (synced) adopt(); // otherwise with the first answer about the clock
  }

  let adopted = 0;
  function adopt() {
    if (S.phase !== 'wait' && S.n !== adopted) {
      adopted = S.n;
      prepare();
    }
    for (const id of S.in) if (id in S.out) { const tr = tracks.get(id); if (tr && tr.outT === null) tr.outT = tr.buf.at(-1)[0]; }
    if (racing() && me() in S.out && mine && !mine.done) {
      // the others gave us up, for example after a long break of the connection
      onLost(mine.score);
      mine.done = true;
      outAt = now();
    }
    if (S.phase === 'end' && phase !== 'end') {
      phase = 'end';
      endAt = now();
      endShown = '';
      if (!isLead()) sync();
    }
    render();
  }

  function prepare() {
    tracks = new Map(S.in.filter((id) => id !== me()).map((id) => [id, { buf: [[0, ...first]], lag: null, want: 0, score: 0, heard: now(), outT: null }]));
    pending = [];
    recent = [];
    sentAt = -1e9;
    base = 0;
    target = null;
    counted = 99;
    note = '';
    touched = false;
    outAt = 0;
    const inIt = S.in.includes(me()) && !(me() in S.out) && raceTime() < 1500;
    mine = inIt ? { score: 0, done: false, last: [] } : null;
    phase = inIt ? 'count' : 'watch';
    onPrepare({ seed: S.seed, racing: inIt });
    if (!inIt) onWatch();
  }

  /* ---- Clock: ask the lead a few times, the quickest answer is the best ---- */

  let probe = null;
  const timers = new Set();
  function later(fn, ms) { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); }
  function sync() {
    if (isLead()) { synced = true; return; }
    probe = { best: 1e9, sent: 0 };
    const round = probe;
    const ask = () => { if (probe !== round || isLead() || round.sent >= 5) return; round.sent += 1; net.send('gh.t', now(), S.lead); later(ask, 130); };
    ask();
  }

  /* ---- Positions ---- */

  /**
   * Called after every tick of the own run. time: seconds since the start, fields: the state,
   * key: something happened (jump, turn, change of lane) that must not be rounded off.
   */
  function record(time, fields, score, key = false) {
    if (!mine || mine.done) return;
    mine.score = score;
    const real = raceTime();
    if (Math.abs(real - base - time * 1000) > 45) base = real - time * 1000; // a break or a slow frame
    const T = Math.round(base + time * 1000);
    const due = T - sentAt >= 1000 / hz();
    if (!key && !due) return;
    pending.push([T, ...fields]);
    if (!due) return;
    sentAt = T;
    // the last ones once more, in case a message got lost
    const again = recent.slice(-3);
    recent = [...again, ...pending].slice(-4);
    if (here().length > 1) net.sendVolatile('gh.p', [S.n, Math.floor(score), ...again, ...pending]);
    pending = [];
  }

  const good = (s) => Array.isArray(s) && s.length === first.length + 1 && s.every((v) => Number.isFinite(v));
  function add(tr, samples) {
    let earliest = Infinity;
    for (const s of samples) {
      if (!good(s) || s[0] <= tr.buf.at(-1)[0]) continue;
      earliest = Math.min(earliest, s[0]);
      tr.buf.push(s);
    }
    while (tr.buf.length > 60) tr.buf.shift();
    if (earliest === Infinity) return;
    // how far behind one has to look so that the next message is there in time
    const need = clamp(raceTime() - earliest + 45, 110, 900);
    tr.want = Math.max(need, tr.want * 0.97);
    if (tr.lag === null) tr.lag = tr.want;
  }

  function at(tr, T) {
    const { buf } = tr;
    let i = buf.length - 1;
    while (i > 0 && buf[i][0] > T) i -= 1;
    const a = buf[i];
    const b = buf[i + 1];
    if (!b) return mix(a, a, 0, 0);
    const ms = b[0] - a[0];
    // a long hole: the other one stood still
    const k = ms > 1500 ? clamp((T - b[0]) / 300 + 1, 0, 1) : clamp((T - a[0]) / ms, 0, 1);
    return mix(a, b, k, Math.min(ms, 1500));
  }

  let stamp = 0;
  /** All other racers of this round. live: show them where they are now (needs `ahead`). */
  function ghosts(live = Boolean(ahead)) {
    if (!S || S.phase === 'wait') return [];
    const clock = now();
    const dt = Math.min(0.1, (clock - stamp) / 1000);
    stamp = clock;
    const T = raceTime();
    const out = [];
    let slot = 0;
    for (const [id, tr] of tracks) {
      if (tr.lag !== null) tr.lag += clamp(tr.want - tr.lag, -60 * dt, 160 * dt);
      const lag = tr.lag ?? 200;
      const last = tr.buf.at(-1);
      let when = Math.max(0, T - (live ? 0 : lag));
      const over = tr.outT !== null && when >= tr.outT;
      if (over) when = tr.outT;
      const late = Math.max(0, when - last[0]);
      const s = live && late > 0 && !over ? ahead(last, Math.min(late, 700)) : at(tr, when);
      const gone = over ? Math.max(0, T - (live ? 0 : lag) - tr.outT) / 1000 : 0;
      const quiet = clamp(1 - (late - 900) / 700, 0, 1);
      out.push({ id, name: nameOf(id), color: colorOf(id), slot: slot++, s, time: when, lag, dead: over, gone, score: tr.score, alpha: over ? clamp(1 - (gone - 0.6) / 0.7, 0, 1) : quiet, at: (ms) => at(tr, ms) });
    }
    return out;
  }

  /** The racer the camera follows, or null. */
  function watched(gs = ghosts(false)) {
    const can = gs.filter((q) => !q.dead || q.gone < 1);
    let hit = can.find((q) => q.id === target);
    if (!hit) {
      hit = can.filter((q) => !q.dead).sort((a, b) => b.score - a.score)[0] || can[0] || gs.find((q) => q.id === target) || null;
      if (hit && hit.id !== target) { target = hit.id; render(); }
    }
    return hit;
  }
  function switchTo(dir) {
    if (phase !== 'watch') return false;
    const ids = [...tracks].filter(([, tr]) => tr.outT === null).map(([id]) => id);
    if (ids.length < 2) return false;
    target = ids[(ids.indexOf(target) + dir + ids.length) % ids.length];
    render();
    return true;
  }

  function sendOut() {
    outSent = now();
    net.send('gh.out', [S.n, mine.score, touched ? 0 : 1, mine.last]);
  }
  /** The own run is over. fields: last state, for the others. */
  function finish(score, fields = null, time = 0) {
    if (!mine || mine.done) return;
    mine.done = true;
    mine.score = Math.floor(score);
    mine.last = fields ? [...pending, [Math.round(base + time * 1000) + 1, ...fields]] : [];
    outAt = now();
    sendOut();
    if (isLead()) strike(me(), mine.score, !touched);
  }

  /* ---- Frame ---- */

  let endAt = 0;
  /** Every frame of the game. Returns the phase: wait | count | run | watch | end */
  function tick() {
    if (!S || destroyed) return phase;
    const T = raceTime();
    if (phase === 'count') {
      const left = Math.ceil(-T / 1000);
      if (left !== counted) {
        counted = left;
        if (left <= 3 && left > 0) sound.tone(440, 0.09, 'triangle', 0.08);
        render();
      }
      if (T >= 0) {
        phase = 'run';
        sound.tone(880, 0.22, 'triangle', 0.09);
        render();
        later(render, 750);
        onGo(T / 1000);
      }
    } else if (phase === 'run' && mine?.done && now() - outAt > 1100 && S.phase === 'race') {
      phase = 'watch';
      onWatch();
      render();
    }
    return phase;
  }

  /* ---- Words on top of the game ---- */

  function render() {
    if (destroyed) return;
    const T = raceTime();
    let text = '';
    if (!S || S.phase === 'wait') text = t('Warte auf die anderen …');
    else if (phase === 'count') text = counted > 3 ? t('Gleich gehts los') : counted > 0 ? String(counted) : '';
    else if (phase === 'run' && T < 700 && !mine?.done) text = t('Los!');
    countBox.hidden = !text;
    countBox.textContent = text;
    countBox.classList.toggle('text', !(phase === 'count' && counted <= 3) && phase !== 'run');
    const watching = phase === 'watch' && target && S.phase === 'race';
    watchBox.hidden = !watching;
    if (watching) {
      watchBox.style.setProperty('--c', colorOf(target));
      const name = document.createElement('b');
      name.textContent = nameOf(target);
      const [head, tail] = t('Du schaust {name} zu', { name: '\u0000' }).split('\u0000');
      const small = document.createElement('small');
      const more = [...tracks.values()].filter((tr) => tr.outT === null).length > 1;
      small.textContent = [note ? t(note) : '', mine ? t('Raus mit {n}', { n: unit(mine.score) }) : t('Diese Runde schaust du zu, die nächste spielst du mit'), more ? t(touch ? 'Tippen wechselt' : '← → wechselt') : ''].filter(Boolean).join(' · ');
      watchBox.replaceChildren(head, name, tail, small);
    }
    const end = phase === 'end' && S.phase === 'end';
    if (end) drawEnd();
    else endBox.hidden = true;
  }

  let endShown = '';
  const mayStart = () => isLead() || !S.until || room() > S.until + 3000;
  function drawEnd() {
    if (now() - endAt < 900) return; // the last crash is worth seeing; beat() comes back
    const rows = S.in.map((id) => ({ id, score: S.out[id] ?? 0 })).sort((a, b) => b.score - a.score);
    const id = `${S.n}|${S.v}|${mayStart()}|${locale()}`;
    if (id !== endShown) {
      endShown = id;
      const top = rows.filter((r) => r.score === rows[0]?.score);
      const panel = document.createElement('div');
      panel.className = 'gst-box';
      const title = document.createElement('h2');
      title.textContent = top.length !== 1 ? t(rows.length > 1 ? 'Gleichstand' : 'Rangliste') : rows.length < 2 ? t('Rangliste') : top[0].id === me() ? t('Du gewinnst') : t('{name} gewinnt', { name: nameOf(top[0].id) });
      const ol = document.createElement('ol');
      for (const r of rows) {
        const li = document.createElement('li');
        li.className = r.id === me() ? 'me' : '';
        li.style.setProperty('--c', colorOf(r.id));
        for (const [tag, value] of [['span', `${1 + rows.filter((q) => q.score > r.score).length}.`], ['i', ''], ['span', nameOf(r.id)], ['b', unit(r.score)]]) {
          const node = document.createElement(tag);
          node.textContent = value;
          li.append(node);
        }
        ol.append(li);
      }
      panel.append(title, ol);
      if (mayStart()) {
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'gst-go';
        go.textContent = t('Nächste Runde');
        go.addEventListener('click', next);
        panel.append(go);
      }
      const p = document.createElement('p');
      panel.append(p);
      endBox.replaceChildren(panel);
      endBox.hidden = false;
    }
    const left = S.until ? Math.max(0, Math.ceil((S.until - room()) / 1000)) : 0;
    endBox.querySelector('p').textContent = left ? t('Nächste Runde in {n}', { n: left }) : '';
  }

  /** Keeps names apart: marks at an edge share a row (only the nearest three), names of ghosts move up. */
  function arrange(items) {
    const width = (it) => (tags.get(it.id)?.width || 70) + 8;
    const W = root.clientWidth;
    const rows = new Map();
    for (const it of items) if (it.edge !== undefined) rows.set(it.edge, [...(rows.get(it.edge) || []), it]);
    for (const [edge, row] of rows) {
      row.sort((a, b) => a.far - b.far).slice(3).forEach((it) => { it.hide = true; });
      const near = row.slice(0, 3);
      if (edge % 180) { // left or right edge: below each other
        near.sort((a, b) => a.y - b.y).forEach((it, i) => { if (i) it.y = Math.max(it.y, near[i - 1].y + 28); it.x = clamp(it.x, width(it) / 2, W - width(it) / 2); });
        continue;
      }
      near.sort((a, b) => a.x - b.x);
      let from = 6;
      for (const it of near) { it.x = Math.max(it.x, from + width(it) / 2); from = it.x + width(it) / 2; }
      let to = W - 6;
      for (const it of [...near].reverse()) { it.x = Math.min(it.x, to - width(it) / 2); to = it.x - width(it) / 2; }
    }
    const names = items.filter((it) => it.edge === undefined).sort((a, b) => b.y - a.y);
    names.forEach((it, i) => {
      for (let turn = 0; turn < 12; turn++) {
        const hit = names.slice(0, i).find((q) => Math.abs(q.x - it.x) < (width(q) + width(it)) / 2 && Math.abs(q.y - it.y) < 14);
        if (!hit) break;
        it.y = hit.y - 14.5;
      }
    });
  }

  function next() {
    if (!S || S.phase !== 'end' || !mayStart()) return false;
    if (isLead()) startRound();
    else net.send('gh.go', S.n, S.lead);
    return true;
  }

  /** Names and marks. items: { id, x, y, text? } above a ghost, or { id, x, y, edge: 0 up | 90 right | 180 down | -90 left, far, text } at the edge, in CSS pixels. */
  function labels(items) {
    const seen = new Set();
    arrange(items);
    for (const it of items) {
      if (it.hide) continue;
      seen.add(it.id);
      let tag = tags.get(it.id);
      if (!tag) {
        const node = document.createElement('div');
        node.append(document.createElement('i'), document.createElement('span'));
        tagBox.append(node);
        tags.set(it.id, (tag = { node, text: '', edge: null }));
      }
      const edge = it.edge !== undefined;
      const text = it.text ? `${nameOf(it.id)} ${it.text}` : nameOf(it.id);
      const measure = tag.edge !== edge || tag.text.length !== text.length;
      if (tag.text !== text) tag.node.lastChild.textContent = tag.text = text;
      if (tag.edge !== edge) { tag.edge = edge; tag.node.className = `gst-tag${edge ? ' edge' : ''}`; }
      if (measure) tag.width = tag.node.offsetWidth;
      if (edge) tag.node.style.setProperty('--r', `${it.edge}deg`);
      tag.node.style.setProperty('--c', colorOf(it.id));
      tag.node.style.opacity = it.alpha ?? 1;
      tag.node.style.transform = `translate(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px) translate(-50%,-50%)`;
    }
    for (const [id, tag] of tags) if (!seen.has(id)) { tag.node.remove(); tags.delete(id); }
  }

  /* ---- Wiring ---- */

  const lost = (from) => {
    // whoever starts afresh is out of the running round; during the countdown it can still join in
    if (isLead() && raceTime() > 1000) strike(from, tracks.get(from)?.score ?? 0);
  };
  offs.push(
    net.on('gh.hi', (still, from) => {
      ready.add(from);
      left.delete(from);
      if (still && S) { if (isLead()) publish(); return; }
      if (!S) { if (now() - hiAt > 250) hello(); return; }
      if (from === S.lead) {
        // the lead came back without memory: the next one carries on
        const line = order().filter((id) => id !== from && here().some((p) => p.id === id));
        const { term } = S;
        later(() => { if (S.term === term) { takeOver(); lost(from); } }, 500 * Math.max(0, line.indexOf(me())));
      } else if (isLead()) {
        lost(from);
        publish();
      }
    }),
    net.on('gh.s', receive),
    net.on('gh.t', (a, from) => { if (S && synced) net.send('gh.u', [a, room()], from); }),
    net.on('gh.u', (data) => {
      if (!probe || !Array.isArray(data) || !data.every(Number.isFinite)) return;
      const trip = now() - data[0];
      if (trip >= probe.best || trip < 0) return;
      probe.best = trip;
      const value = data[1] + trip / 2 - now();
      // never move the clock under a running race
      if (!synced || phase !== 'run') offset = value;
      if (synced) return;
      synced = true;
      adopt();
    }),
    net.on('gh.p', (data, from) => {
      if (!S || !Array.isArray(data) || data[0] !== S.n) return;
      const tr = tracks.get(from);
      if (!tr) return;
      tr.heard = now();
      if (data[1] >= 0) tr.score = data[1];
      if (tr.outT === null) add(tr, data.slice(2));
    }),
    net.on('gh.out', (data, from) => {
      if (!S || !Array.isArray(data) || data[0] !== S.n) return;
      const tr = tracks.get(from);
      if (tr && tr.outT === null) {
        if (Array.isArray(data[3])) add(tr, data[3]);
        tr.score = Math.max(0, Number(data[1]) || 0);
        tr.outT = tr.buf.at(-1)[0];
        render();
      }
      if (isLead()) strike(from, data[1], Boolean(data[2]));
    }),
    net.on('gh.go', (n) => { if (isLead() && S.phase === 'end' && n === S.n) startRound(); }),
    net.on('gh.bye', (_, from) => { ready.delete(from); left.add(from); if (isLead()) strike(from, tracks.get(from)?.score ?? 0); }),
    net.onPlayers(() => { if (isLead()) publish(); else render(); }),
    onLang(() => { endShown = ''; render(); }),
  );
  const pulse = setInterval(beat, 250);
  hello();
  render();

  return {
    tick, record, finish, ghosts, watched, switchTo, labels, next, raceTime,
    get phase() { return phase; },
    get racing() { return Boolean(mine) && !mine.done; },
    /** The player did something. */
    input() { touched = true; },
    setPaused(value) {
      if (Boolean(value) === pausedFor) return;
      pausedFor = Boolean(value);
      pausedAt = now();
    },
    /** The restart button of the portal: only the lead starts a round for everybody. */
    restart() {
      if (isLead() && S.phase !== 'wait' && raceTime() > 1000) startRound();
      else next();
    },
    destroy() {
      if (destroyed) return;
      net.send('gh.bye', 0);
      destroyed = true;
      clearInterval(pulse);
      timers.forEach(clearTimeout);
      offs.forEach((off) => off());
      box.remove();
    },
    /** For the test scripts only. */
    debug: { get S() { return S; }, get offset() { return offset; }, tracks: () => tracks, hz },
  };
}
