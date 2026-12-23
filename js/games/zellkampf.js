// Zellkampf: jelly blobs with faces on a dessert plate. Eat what is smaller, split to catch it, melt together again.
// Rules: zellkampf/sim.js, bots.js, auftraege.js (journey), scene.js (3D), net.js (online). Screens, clock and rounds
// are shared with Schlangenrevier: arena/spiel.js.
import { mountArena } from './arena/spiel.js';
import { ICON } from './arena/stil.js';
import { Sim, START } from './zellkampf/sim.js';
import { SKILLS, cousin } from './zellkampf/bots.js';
import { LEVELS, MAPS } from './zellkampf/auftraege.js';
import { LOOKS, THEMES, DROP_NAMES } from './zellkampf/farben.js';
import { Host, Mirror } from './zellkampf/net.js';
import { CSS } from './zellkampf/stil.js';

// Three.js is large: fetch it right away, but let menu and rules start without it.
const early = import('./zellkampf/scene.js').catch(() => null);
const loadScene = async () => (await early) || import('./zellkampf/scene.js');
const seed = () => 1 + Math.floor(Math.random() * 9999);
const crew = (n, look) => Array.from({ length: n }, (_, i) => {
  const c = cousin(i);
  return { ...c, look: c.look === look ? 1 : c.look, mass: START + ((i * 29) % 80) };
});
const me = (s, extra) => ({ human: true, name: 'Du', look: s.look, mass: START, ...extra });
const split = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="6" fill="currentColor"/><circle cx="18.500" cy="12" r="4" fill="currentColor"/></svg>';
const spit = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a6 6 0 1 1 12 0 6 6 0 0 1-12 0Z" fill="currentColor"/><circle cx="18.500" cy="9" r="2" fill="currentColor"/><circle cx="21" cy="14" r="1.500" fill="currentColor"/></svg>';
const g = (v) => `${Math.floor(v).toLocaleString('de-DE')} g`;
const clock = (t) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
const NEWS = { regen: ['Zuckerregen', 'Drei Haufen warten'], kirschen: ['Kirschen', 'Sechs liegen auf dem Teller'], schwarm: ['Kleckse!', 'Ein Schwarm kleiner Happen'], grossmaul: ['Großmaul', 'Lock ihn in die Stacheln'] };

const game = {
  id: 'zellkampf', cls: 'zel', title: 'Zellkampf', css: CSS,
  titleHtml: [...'Zellkampf'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join(''),
  Sim, Host, Mirror, loadScene, levels: LEVELS, skills: SKILLS, maps: MAPS, looks: LOOKS, compass: true,
  lookLabel: 'Deine Sorte',
  lookIcon: (l) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5c9 0 15 6 15 15 0 8-5 14-15 14S5 28 5 20C5 11 11 5 20 5Z" fill="${l.a}"/><path d="M11 12c2-3 5-4 7-4" stroke="#fff" stroke-width="2.500" stroke-linecap="round" fill="none" opacity=".8"/><circle cx="15" cy="18" r="4.500" fill="#fff"/><circle cx="26" cy="18" r="4.500" fill="#fff"/><circle cx="16" cy="18.500" r="2.200" fill="#22080f"/><circle cx="25" cy="18.500" r="2.200" fill="#22080f"/><ellipse cx="20.500" cy="27" rx="3" ry="2.500" fill="#4a0a22"/></svg>`,
  endlessText: 'Wie schwer wirst du?', autoText: 'dein Blob passt so lange selbst auf.', killWord: 'gefressen',
  help: { touch: 'Daumen auflegen und ziehen. Zweiter Finger oder Knopf: Teilen.', mouse: 'Maus oder Pfeile lenken. Klick oder Leertaste: Teilen. Rechtsklick oder E: Spucken.' },
  actions: [{ id: 'split', label: 'Teilen', icon: split, keys: ['Space'] }, { id: 'spit', label: 'Spucken', icon: spit, keys: ['KeyE'] }],
  modes: [
    { id: 'masse', name: 'Schwergewicht', text: 'Wer am Ende am schwersten ist, gewinnt. Gefressene starten mit einem Drittel ihres Bestwerts.' },
    { id: 'letzte', name: 'Letzter Löffel', text: 'Der Teller schrumpft, niemand kommt zurück. Wer übrig bleibt, gewinnt.', last: true },
    { id: 'krone', name: 'Kronenteller', text: 'Im gelben Kreis bekommt nur der Schwerste Punkte.' },
  ],
  teamNames: ['Team Rosa', 'Team Petrol'],

  buildDemo: (s) => ({ seed: 11, R: 26, theme: 'erdbeer', skill: 'easy', demo: true, spikes: [{ x: 14, y: -14 }], actors: [{ name: '', look: s.look, persona: 'fresser', mass: 420, at: [0, 0] }, ...crew(8, s.look).map((b) => ({ ...b, mass: 24 + (b.mass % 40) }))], goal: null }),
  buildEndless(s) {
    const cfg = {
      seed: seed(), R: 46, theme: 'erdbeer', skill: s.skill, items: true, waves: true, goal: { type: 'endless' },
      spikes: Array.from({ length: 10 }, (_, i) => ({ x: Math.cos(i * 2.4) * Math.sqrt(i + 1) * 12.5, y: Math.sin(i * 2.4) * Math.sqrt(i + 1) * 12.5 })),
      actors: [me(s), ...crew({ easy: 9, normal: 12, hard: 14, brutal: 15 }[s.skill], s.look)],
    };
    const order = Object.keys(SKILLS);
    cfg.skillUp = (wave) => {
      if (wave === 4 || wave === 9) cfg.skill = order[Math.min(3, order.indexOf(cfg.skill) + 1)];
    };
    return cfg;
  },
  buildLevel(i, s) {
    const { cfg, theme } = LEVELS[i];
    return { seed: 200 + i, theme, ...cfg, actors: [me(s, { mass: cfg.mass || START }), ...cfg.bots.map((b) => (b.look === s.look ? { ...b, look: s.look ? 0 : 1 } : b))] };
  },
  buildMatch(s, people, online) {
    const map = MAPS.find((m) => m.id === s.map) || MAPS[0];
    const n = (people.length || 1) + s.bots;
    const R = Math.min(52, 26 + n * 2);
    const list = people.length ? people.map((p) => ({ pid: p.id, name: p.name, look: p.look })) : [me(s)];
    const actors = [...list, ...crew(s.bots, s.look).map((b) => ({ ...b, mass: START }))];
    if (s.teams) actors.forEach((a, i) => { a.team = (i % 2) + 1; });
    const last = s.mode === 'letzte';
    const zone = s.mode === 'krone' ? { x: map.id === 'strudel' ? 15 : 0, y: 0, r: 7.5 } : null;
    return {
      seed: seed(), R, ...map.cfg, spikes: (map.cfg.spikes || []).filter((p) => Math.hypot(p.x, p.y) < R - 3), skill: s.matchSkill, mode: s.mode, map: map.id, online, teams: s.teams,
      items: Boolean(s.extras), waves: Boolean(s.extras) && !last, keep: last ? 0 : 0.33, hold: 3, actors, zone, board: { letzte: 'last', krone: 'crown' }[s.mode] || 'mass',
      rules: { ...map.cfg.rules, ...(last ? { noRespawn: true, shrink: { from: 20, time: 90, to: 6 } } : {}) }, goal: { type: 'match', time: last ? 240 : s.time },
    };
  },
  actorFor: (p, sim) => ({ pid: p.id, name: p.name, look: p.look, team: sim.cfg.teams ? (sim.figures.filter((o) => o.team === 1).length <= sim.figures.filter((o) => o.team === 2).length ? 1 : 2) : 0 }),

  steer(sim, s, input, held) {
    if (input.a !== null) s.a = input.a;
    s.go = input.a === null ? 0 : Math.max(0, Math.min(1, input.m * 1.15 - 0.1));
    s.spit = held('spit');
  },
  action(sim, s, id, mirror) {
    if (id !== 'split' || !s?.alive || sim.over || sim.hold > 0.02) return;
    if (mirror) mirror.split();
    else s.want = Math.min(2, s.want + 1);
  },
  heads: (sim) => sim.figures.filter((s) => s.alive).map((s) => {
    let x = 0;
    let y = 0;
    for (const c of s.cells) x += (c.px ?? c.x) * c.m, y += (c.py ?? c.y) * c.m;
    return { id: s.pid, x: x / s.mass, y: y / s.mass, mine: s === sim.me };
  }),
  tagPoint(s) {
    let b = s.cells[0];
    for (const c of s.cells) if (c.m > b.m) b = c;
    return b ? [b.px ?? b.x, (b.py ?? b.y) - b.r * 0.5, b.r * 1.75] : [999, 999, 0];
  },
  scoreOf: (sim, s) => (sim.cfg.board === 'crown' ? s.crown : s.alive ? s.mass : s.keep || 0),
  record: (sim, s) => s.best,
  show: g,
  boardText: (sim, s, v) => (sim.cfg.board === 'crown' ? `${Math.floor(v)} s` : sim.cfg.board === 'last' ? (s.alive ? g(s.mass) : 'raus') : g(v)),
  summary: (sim) => `${sim.count.eaten} Blobs gefressen, ${sim.count.splits} Mal geteilt, ${clock(sim.t)} min`,
  effects: (s) => [...(s.spare > 0 ? [[ICON.heart, s.spare, 'Rettungen']] : []), ...[['speed', ICON.bolt, 'Tempo'], ['shield', ICON.shield, 'Schutz'], ['magnet', ICON.magnet, 'Magnet'], ['glue', split, 'Kleber']].filter(([k]) => s[k] > 0.5).map(([k, i, n]) => [i, s[k], n])],
  goal(sim, mode, level) {
    const q = sim.cfg.goal;
    if (mode === 'match') return sim.rules.noRespawn ? { text: `Noch ${sim.figures.filter((s) => s.alive).length}`, small: 'Der Teller schrumpft' } : { text: clock(q.time - sim.t) };
    if (mode !== 'level') return null;
    const v = sim.value();
    const f = sim.flavourNow();
    const boss = sim.figures.filter((s) => s.boss);
    const text = { mass: `${Math.floor(v)} / ${q.n} g`, survive: `Noch ${Math.ceil(q.n - v)} s`, zone: `${Math.floor(v)} / ${q.n} s`, pieces: `${sim.me.cells.length} Teile, ${Math.floor(v)} / ${q.n} s`, last: `Noch ${q.n - v} andere`, boss: boss.map((b) => (b.alive ? '●'.repeat(b.hearts) : '–')).join('  ') }[q.type] || `${Math.floor(v)} / ${q.n}`;
    return { text, small: f >= 0 ? `Jetzt: ${DROP_NAMES[f]}` : level.goal, k: q.type === 'boss' ? 1 - boss.reduce((a, b) => a + (b.alive ? b.hearts : 0), 0) / boss.reduce((a, b) => a + b.meta.hearts, 0) : v / q.n };
  },

  event(e, sim, { sound, pop, toast, me: mine, buzz }) {
    const s = sim.figures[e[1]];
    switch (e[0]) {
      case 'ate':
        if (s === mine) {
          mine.streak = sim.t - (mine.ateAt ?? -9) < 0.7 ? Math.min(14, (mine.streak || 0) + 1) : 0;
          mine.ateAt = sim.t;
          sound.tone?.(210 * 1.05 ** mine.streak, 0.06, 'sine', 0.06, 330 * 1.05 ** mine.streak);
        }
        break;
      case 'e': {
        const v = sim.figures[e[3]];
        if (s === mine) {
          pop(e[5], e[6], `+${e[7]} g`, e[7] > 60 ? 'is-big' : '');
          sound.tone?.(170, 0.16, 'sine', 0.13, 70);
          sound.tone?.(420, 0.1, 'sine', 0.06, 780);
          buzz(18);
        } else if (v === mine) {
          sound.hit?.();
          buzz(40);
          if (mine.cells.length) pop(e[5], e[6], `-${e[7]} g`, 'is-bad');
        }
        break;
      }
      case 'y':
        if (s === mine) {
          sound.jump?.();
          buzz(12);
        }
        break;
      case 'g':
        if (s === mine) sound.tone?.(150, 0.14, 'sine', 0.09, 260);
        break;
      case 'p':
        if (s === mine) sound.tone?.(520, 0.05, 'triangle', 0.05, 260);
        break;
      case 'q':
        if (s === mine) {
          pop(s.x, s.y, 'Geplatzt!', 'is-big is-bad');
          sound.noise?.(0.2, 0.12, 700);
          buzz([30, 30, 30]);
        }
        break;
      case 'h':
        toast(e[2] > 0 ? `Noch ${e[2]}` : `${s.name} zerplatzt`, e[2] > 0 ? s.name : '', 1.6);
        sound.noise?.(0.3, 0.12, 500);
        sound.clearLine?.(6);
        break;
      case 'k': {
        const by = sim.figures[e[2]];
        if (s === mine) {
          sound.gameover?.();
          buzz([40, 40, 80]);
          const text = { gefressen: ['Gefressen', `${by?.name || 'Jemand'} war schwerer.`], abfluss: ['Weggespült', 'Das Loch in der Mitte verzeiht nichts.'], hunger: ['Dahingeschmolzen', 'Ohne Nachschub bleibt nichts übrig.'] }[e[3]] || ['Vorbei', ''];
          if (sim.cfg.goal?.type === 'match') toast(text[0], text[1], 2.2);
          return { title: text[0], text: text[1] };
        }
        if (by === mine) {
          pop(s.x, s.y, `${s.name} gefressen`, 'is-big');
          sound.clearLine?.(4);
        }
        break;
      }
      case 't':
        if (sim.figures[e[2]] === mine) {
          pop(mine.x, mine.y, { kirsche: 'Kirsche!', tempo: 'Tempo', schutz: 'Schutz', magnet: 'Magnet', kleber: 'Kleber: schnell verschmelzen' }[e[3]]);
          sound.powerup?.();
        }
        break;
      case 'rett':
        toast('Glück gehabt', e[2] ? `Noch ${e[2]} Rettung` : 'Das war die letzte Rettung', 1.8);
        sound.hit?.();
        buzz([40, 30, 40]);
        break;
      case 'w':
        if (s === mine) {
          pop(mine.x, mine.y, 'Bäh, falsch', 'is-bad');
          sound.hit?.();
        }
        break;
      case 'v':
        toast(...NEWS[e[1]]);
        sound.clearLine?.(e[2]);
        break;
      default:
    }
    return null;
  },

  drawMap(canvas, sim) {
    const c = canvas.getContext('2d');
    const t = THEMES[sim.cfg.theme] || THEMES.erdbeer;
    const k = 84 / sim.cfg.R;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 176, 176);
    c.translate(88, 88);
    const disc = (x, y, r, color) => {
      c.beginPath();
      c.arc(x * k, y * k, r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    };
    disc(0, 0, 87, t.out);
    disc(0, 0, sim.R * k, t.floor);
    if (sim.zone) disc(sim.zone.x, sim.zone.y, sim.zone.r * k, '#ffd23c');
    if (sim.rules.hole) disc(0, 0, sim.rules.hole * k, '#3a1408');
    for (const p of sim.spikes) if (!p.gone) disc(...sim.spikeAt(p), 4, '#3f8f14');
    for (const s of sim.figures) if (s.alive && s !== sim.me) for (const q of s.cells) disc(q.x, q.y, Math.max(3, q.r * k), LOOKS[s.look].a);
    for (const i of sim.items) if (i.kind === 'kirsche') disc(i.x, i.y, 6, '#ffffff'), disc(i.x, i.y, 4, '#e0102f');
    if (sim.me.alive) for (const q of sim.me.cells) disc(q.x, q.y, Math.max(5, q.r * k) + 3, '#4a0a22'), disc(q.x, q.y, Math.max(5, q.r * k), '#ffffff');
  },
};

export function mountZellkampf(container, api) {
  return mountArena(container, api, game);
}
