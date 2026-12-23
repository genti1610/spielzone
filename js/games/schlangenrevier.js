// Schlangenrevier: thick clay snakes glide freely through a round arena. Close a ring with your own body and
// everything inside is yours; turbo costs length. Rules: schlangenrevier/sim.js, bots.js, auftraege.js (journey),
// scene.js (3D), net.js (online). Screens, clock and rounds are shared with Zellkampf: arena/spiel.js.
import { mountArena } from './arena/spiel.js';
import { ICON } from './arena/stil.js';
import { wrapAngle } from './arena/netz.js';
import { Sim, START } from './schlangenrevier/sim.js';
import { SKILLS, cousin } from './schlangenrevier/bots.js';
import { LEVELS, MAPS } from './schlangenrevier/auftraege.js';
import { LOOKS, THEMES, BALL_NAMES } from './schlangenrevier/farben.js';
import { Host, Mirror } from './schlangenrevier/net.js';
import { CSS } from './schlangenrevier/stil.js';

// Three.js is large: fetch it right away, but let menu and rules start without it.
const early = import('./schlangenrevier/scene.js').catch(() => null);
const loadScene = async () => (await early) || import('./schlangenrevier/scene.js');
const seed = () => 1 + Math.floor(Math.random() * 9999);
const crew = (n, look) => Array.from({ length: n }, (_, i) => {
  const c = cousin(i);
  return { ...c, look: c.look === look ? 0 : c.look, mass: START + ((i * 37) % 110) };
});
const me = (s, extra) => ({ human: true, name: 'Du', look: s.look, mass: START, ...extra });
const TITLE = [...'Schlangenrevier'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
const WHY = {
  rand: ['Gegen den Rand', 'Die Arena hat eine Kante. Du kennst sie jetzt.'], kegel: ['Gegen den Kegel', 'Der Kegel steht noch.'],
  strudel: ['Verschluckt', 'Der Strudel war stärker.'], rolle: ['Plattgerollt', 'Pfeile am Boden heißen: weg da.'],
  hunger: ['Ausgehungert', 'Bleib in Bewegung und friss auf dem Weg.'],
};
const NEWS = { regen: ['Kugelregen', 'Drei Haufen warten'], rolle: ['Nudelholz!', 'Achte auf die Pfeile'], gold: ['Sterne', 'Fünf liegen in der Arena'], koenigin: ['Königin Beere', 'Sie sucht dich'] };

const game = {
  id: 'schlangenrevier', cls: 'srv', title: 'Schlangenrevier', titleHtml: TITLE, css: CSS,
  Sim, Host, Mirror, loadScene, levels: LEVELS, skills: SKILLS, maps: MAPS, looks: LOOKS, compass: false,
  lookLabel: 'Deine Schlange',
  lookIcon: (l) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 31c13 3 20-3 14-9S16 9 27 12" fill="none" stroke="${l.a}" stroke-width="8.5" stroke-linecap="round"/><path d="M7 31c13 3 20-3 14-9S16 9 27 12" fill="none" stroke="${l.b}" stroke-width="8.500" stroke-dasharray="4.500 8" stroke-dashoffset="-5"/><circle cx="29" cy="12.500" r="6.500" fill="${l.a}"/><circle cx="30" cy="10" r="2.800" fill="#fff"/><circle cx="31" cy="10" r="1.400" fill="#1a1014"/></svg>`,
  endlessText: 'Wie lang wirst du?', autoText: 'deine Schlange lenkt so lange selbst.', killWord: 'geplatzt',
  help: { touch: 'Daumen auflegen und ziehen. Zweiter Finger oder Knopf: Turbo.', mouse: 'Maus oder A und D lenken. Klick oder Leertaste: Turbo, kostet Länge.' },
  actions: [{ id: 'turbo', label: 'Turbo', icon: ICON.bolt, keys: ['Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'KeyW'] }],
  modes: [
    { id: 'laenge', name: 'Längste Schlange', text: 'Wer am Ende am längsten ist, gewinnt. Beim Platzen behältst du 40 Prozent.' },
    { id: 'letzte', name: 'Letzte Schlange', text: 'Der Rand rückt näher, niemand kommt zurück. Wer übrig bleibt, gewinnt.', last: true },
    { id: 'krone', name: 'Kronenkreis', text: 'Punkte gibt es nur, solange du allein mit dem Kopf im gelben Kreis bist.' },
  ],
  teamNames: ['Team Beere', 'Team Petrol'],

  buildDemo: (s) => ({ seed: 11, R: 30, theme: 'minze', skill: 'easy', soft: true, demo: true, actors: [{ human: false, name: '', look: s.look, persona: 'kringler', mass: 210 }, ...crew(6, s.look)], goal: null }),
  buildEndless(s) {
    const cfg = { seed: seed(), R: 50, theme: 'minze', skill: s.skill, soft: s.skill === 'easy', items: true, waves: true, actors: [me(s), ...crew({ easy: 9, normal: 12, hard: 14, brutal: 16 }[s.skill], s.look)], goal: { type: 'endless' } };
    const order = Object.keys(SKILLS);
    cfg.skillUp = (wave) => {
      if (wave === 4 || wave === 9) cfg.skill = order[Math.min(3, order.indexOf(cfg.skill) + 1)];
    };
    return cfg;
  },
  buildLevel(i, s) {
    const { cfg, theme } = LEVELS[i];
    return { seed: 100 + i, theme, ...cfg, actors: [me(s, { mass: cfg.mass || START }), ...cfg.bots.map((b) => (b.look === s.look ? { ...b, look: 0 } : b))] };
  },
  buildMatch(s, people, online) {
    const map = MAPS.find((m) => m.id === s.map) || MAPS[0];
    const n = (people.length || 1) + s.bots;
    const R = Math.min(56, 28 + n * 2.2);
    const list = people.length ? people.map((p) => ({ pid: p.id, name: p.name, look: p.look })) : [me(s)];
    const actors = [...list, ...crew(s.bots, s.look).map((b) => ({ ...b, mass: START }))];
    if (s.teams) actors.forEach((a, i) => { a.team = (i % 2) + 1; });
    const last = s.mode === 'letzte';
    const pins = (map.cfg.pins || []).filter((p) => Math.hypot(p.x, p.y) < R - 5 && !(s.mode === 'krone' && Math.hypot(p.x, p.y) < 12));
    return {
      seed: seed(), R, ...map.cfg, pins, skill: s.matchSkill, mode: s.mode, map: map.id, online, teams: s.teams, items: Boolean(s.extras), waves: Boolean(s.extras) && !last, keep: last ? 0 : 0.4, hold: 3, actors,
      board: { letzte: 'last', krone: 'crown' }[s.mode] || 'mass', zone: s.mode === 'krone' ? { x: map.id === 'strudel' ? 15 : 0, y: 0, r: 8 } : null,
      rules: { ...map.cfg.rules, ...(last ? { noRespawn: true, shrink: { from: 20, time: 90, to: 7 } } : {}) },
      goal: { type: 'match', time: last ? 240 : s.time },
    };
  },
  actorFor: (p, sim) => ({ pid: p.id, name: p.name, look: p.look, team: sim.cfg.teams ? (sim.snakes.filter((o) => o.team === 1).length <= sim.snakes.filter((o) => o.team === 2).length ? 1 : 2) : 0 }),

  steer(sim, s, input, held) {
    if (input.turn) s.ta = wrapAngle(s.a + input.turn * 1.3);
    else if (input.a !== null) s.ta = input.a;
    else s.ta = s.a;
    s.turbo = held('turbo');
  },
  heads: (sim) => sim.snakes.filter((s) => s.alive).map((s) => ({ id: s.pid, x: s.px ?? s.x, y: s.py ?? s.y, mine: s === sim.me })),
  tagPoint: (s) => [s.x, s.y - s.r * 2, s.r * 3],
  scoreOf: (sim, s) => (sim.cfg.board === 'crown' ? s.crown : s.alive ? s.mass : s.keep || 0),
  record: (sim, s) => s.best,
  show: (v) => `${Math.floor(v).toLocaleString('de-DE')} cm`,
  boardText: (sim, s, v) => (sim.cfg.board === 'crown' ? `${Math.floor(v)} s` : sim.cfg.board === 'last' ? (s.alive ? `${Math.floor(s.mass)} cm` : 'raus') : `${Math.floor(v)} cm`),
  summary: (sim) => `${sim.count.kills} geplatzt, ${sim.count.loops} Kringel, ${Math.floor(sim.t / 60)}:${String(Math.floor(sim.t % 60)).padStart(2, '0')} min`,
  effects: (s) => [...(s.spare > 0 ? [[ICON.heart, s.spare, 'Rettungen']] : []), ...[['magnet', ICON.magnet, 'Magnet'], ['shield', ICON.shield, 'Schutz'], ['blitz', ICON.bolt, 'Turbo gratis'], ['double', ICON.double, 'Doppelt']].filter(([k]) => s[k] > 0.5).map(([k, i, n]) => [i, s[k], n])],
  goal(sim, mode, level) {
    const g = sim.cfg.goal;
    const left = (t) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
    if (mode === 'match') return sim.rules.noRespawn ? { text: `Noch ${sim.snakes.filter((s) => s.alive).length}`, small: 'Der Rand rückt näher' } : { text: left(g.time - sim.t) };
    if (mode !== 'level') return null;
    const v = sim.value();
    const c = sim.colourNow();
    const boss = sim.snakes.filter((s) => s.boss);
    const small = c >= 0 ? `Jetzt: ${BALL_NAMES[c]}` : boss.length ? `Kronen: ${boss.map((b) => (b.alive ? '●'.repeat(b.hearts) : '–')).join('  ')}` : level.goal;
    const text = { mass: `${Math.floor(v)} / ${g.n} cm`, survive: `Noch ${Math.ceil(g.n - v)} s`, zone: `${Math.floor(v)} / ${g.n} s`, last: `Noch ${g.n - v} andere`, boss: g.n > 1 ? `${v} / ${g.n} Königinnen` : 'Königin Beere' }[g.type] || `${Math.floor(v)} / ${g.n}`;
    return { text, small, k: g.type === 'boss' ? 1 - boss.reduce((a, b) => a + (b.alive ? b.hearts : 0), 0) / boss.reduce((a, b) => a + b.meta.hearts, 0) : v / g.n };
  },

  event(e, sim, { sound, pop, toast, me: mine, buzz }) {
    const s = sim.snakes[e[1]];
    switch (e[0]) {
      case 'ate':
        if (s === mine) {
          // The pitch climbs while you keep eating.
          mine.streak = sim.t - (mine.ateAt ?? -9) < 0.9 ? Math.min(16, (mine.streak || 0) + 1) : 0;
          mine.ateAt = sim.t;
          sound.tone?.(300 * 1.045 ** mine.streak, 0.05, 'sine', 0.05 + Math.min(0.03, e[2] * 0.004), 420 * 1.045 ** mine.streak);
        }
        break;
      case 'b':
        if (s === mine) {
          pop(s.x, s.y, e[4] ? `Kringel +${e[3]}` : 'Kringel', 'is-big');
          sound.powerup?.();
          buzz(20);
        }
        break;
      case 'k': {
        const by = sim.snakes[e[2]];
        if (s === mine) {
          sound.hit?.();
          sound.noise?.(0.25, 0.1, 500);
          buzz([40, 40, 80]);
          const text = e[3] === 'schlange' ? ['Geplatzt', `${by?.name || 'Eine Schlange'} lag im Weg.`] : e[3] === 'kringel' ? ['Eingekringelt', `${by?.name || 'Jemand'} hat den Kreis um dich geschlossen.`] : WHY[e[3]] || ['Geplatzt', ''];
          if (sim.cfg.online || sim.cfg.goal?.type === 'match') toast(text[0], text[1], 2.2);
          return { title: text[0], text: text[1] };
        }
        if (by === mine) {
          pop(s.x, s.y, `${s.name} ${e[3] === 'kringel' ? 'eingekringelt' : 'geplatzt'}`, 'is-big');
          sound.hitmarker?.();
          sound.clearLine?.(4);
          buzz(30);
        }
        break;
      }
      case 'h':
        toast(`Noch ${e[2]} ${e[2] === 1 ? 'Krone' : 'Kronen'}`, s.name, 1.6);
        sound.clearLine?.(6);
        break;
      case 't':
        if (s === mine) {
          pop(mine.x, mine.y, { gold: 'Stern!', magnet: 'Magnet', schild: 'Schutz', blitz: 'Turbo gratis', doppel: 'Alles doppelt' }[e[3]]);
          sound.powerup?.();
        }
        break;
      case 'w':
        if (s === mine) {
          pop(mine.x, mine.y, 'Falsche Form', 'is-bad');
          sound.hit?.();
        }
        break;
      case 'gate':
        sound.clearLine?.(e[1]);
        pop(mine.x, mine.y, `${e[1]}. Ring`);
        break;
      case 'rett':
        toast('Glück gehabt', e[2] ? `Noch ${e[2]} Rettung` : 'Das war die letzte Rettung', 1.8);
        sound.hit?.();
        buzz([40, 30, 40]);
        break;
      case 'port':
        if (s === mine) sound.jump?.();
        break;
      case 'bump':
        if (s === mine && !(sim.t - (mine.bumpAt ?? -9) < 0.3)) {
          mine.bumpAt = sim.t;
          sound.place?.();
        }
        break;
      case 'v':
        toast(...NEWS[e[1]]);
        sound.clearLine?.(e[2]);
        break;
      case 'r':
        sound.noise?.(0.5, 0.05, 220);
        break;
      default:
    }
    return null;
  },

  drawMap(canvas, sim) {
    const g = canvas.getContext('2d');
    const t = THEMES[sim.cfg.theme] || THEMES.minze;
    const k = 84 / sim.cfg.R;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 176, 176);
    g.translate(88, 88);
    const disc = (x, y, r, c) => {
      g.beginPath();
      g.arc(x * k, y * k, r, 0, Math.PI * 2);
      g.fillStyle = c;
      g.fill();
    };
    disc(0, 0, 87, t.out);
    disc(0, 0, sim.R * k, t.floor);
    if (sim.zone) disc(sim.zone.x, sim.zone.y, sim.zone.r * k, '#ffd23c');
    if (sim.rules.hole) disc(0, 0, sim.rules.hole * k, '#16465f');
    for (const p of sim.pins) disc(p.x, p.y, 3, t.rim[0]);
    g.lineCap = g.lineJoin = 'round';
    for (const s of sim.snakes) {
      if (!s.alive || s === sim.me) continue;
      g.beginPath();
      for (let i = 0; i < s.n; i += 4) g[i && !s.sc[i] ? 'lineTo' : 'moveTo'](s.sx[i] * k, s.sy[i] * k);
      g.strokeStyle = LOOKS[s.look].a;
      g.lineWidth = Math.max(3, s.r * k * 2);
      g.stroke();
    }
    for (const i of sim.items) if (i.kind === 'gold') disc(i.x, i.y, 5, '#a35c00'), disc(i.x, i.y, 3.5, '#ffd23c');
    const gate = sim.gates[sim.count.gates];
    if (gate) disc(gate[0], gate[1], 8, '#e0226d'), disc(gate[0], gate[1], 4, '#ffffff');
    for (const r of sim.rollers) {
      const p = sim.rollerAt(r, sim.t);
      g.save();
      g.translate(p.x * k, p.y * k);
      g.rotate(r.a);
      g.fillStyle = '#8c4f16';
      g.fillRect(-3, -r.w * k, 6, r.w * k * 2);
      g.restore();
    }
    const m = sim.me;
    if (m.alive) disc(m.x, m.y, 9, '#10302b'), disc(m.x, m.y, 6, '#ffffff');
  },
};

export function mountSchlangenrevier(container, api) {
  return mountArena(container, api, game);
}
