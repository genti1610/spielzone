// The journey of Zellkampf: fifteen plates, each with a rule of its own. Plus the plates for rounds.
import { cousin } from './bots.js';

const crowd = (list, extra = {}) => list.map((i, k) => ({ ...cousin(i), mass: 26 + ((k * 19) % 60), ...extra }));
const ring = (n, d, r = 2.1, turn = 0, spin = 0) => Array.from({ length: n }, (_, i) => ({ x: Math.cos((i / n) * Math.PI * 2 + turn) * d, y: Math.sin((i / n) * Math.PI * 2 + turn) * d, r, turn: spin }));
const boss = (extra) => ({ name: 'Großmaul', look: 0, persona: 'boss', boss: true, speed: 1.2, ...extra });

const time = (t) => ({ text: `Unter ${t} Sekunden`, ok: (s) => s.t <= t });
const eaten = (n) => ({ text: n === 1 ? 'Einen Blob ganz fressen' : `${n} Blobs ganz fressen`, ok: (s) => s.count.eaten >= n });
const mass = (n) => ({ text: `Am Ende ${n} Gramm`, ok: (s) => s.me.mass >= n });
const whole = { text: 'Ohne Teilen', ok: (s) => s.count.splits === 0 };
const smooth = { text: 'Nie an einem Stachel geplatzt', ok: (s) => s.count.popped === 0 };

export const LEVELS = [
  { name: 'Vorspeise', theme: 'erdbeer', goal: 'Werde 150 Gramm schwer', rule: 'Friss Zuckerkugeln und jeden Blob, der kleiner ist als du. Große fressen dich.', stars: [time(45), whole], cfg: { R: 32, skill: 'easy', bots: crowd([0, 2, 7, 5]), goal: { type: 'mass', n: 150 } } },
  { name: 'Halbe Portion', theme: 'vanille', goal: 'Friss 3 Blobs', rule: 'Teilen schleudert eine Hälfte nach vorn. So holst du auch Flüchtende ein.', stars: [time(75), mass(260)], cfg: { R: 30, skill: 'easy', mass: 130, bots: crowd([2, 7, 10, 15, 2, 0], { mass: 30, persona: 'fresser', speed: 0.72 }), goal: { type: 'eaten', n: 3 } } },
  { name: 'Stachelbeeren', theme: 'minze', goal: 'Sammle 7 Kirschen', rule: 'Dicke Blobs platzen an Stacheln. Kleine passen darunter durch.', stars: [time(75), smooth], cfg: { R: 34, skill: 'normal', mass: 90, bots: crowd([0, 1, 4, 7]), spikes: [...ring(5, 12), ...ring(8, 24, 2.2, 0.3)], treasure: { live: 2 }, goal: { type: 'collect', n: 7 } } },
  { name: 'Sirupfluss', theme: 'vanille', goal: 'Fische 8 Kirschen', rule: 'Der Sirup nimmt alles mit. Leichte Blobs treiben schneller als schwere.', stars: [time(75), eaten(1)], cfg: { R: 36, skill: 'normal', bots: crowd([0, 1, 5, 2, 3]), flows: [{ type: 'river', a: -0.35, off: 0, w: 9, v: 6.5, bend: 5 }], treasure: { live: 3 }, goal: { type: 'collect', n: 8 } } },
  { name: 'Im Dutzend', theme: 'flieder', goal: '12 Sekunden lang 6 Teile', rule: 'Teile dich mehrfach und halte alle Teile am Leben.', stars: [time(70), mass(300)], cfg: { R: 34, skill: 'normal', mass: 120, bots: crowd([0, 2, 4, 7]), goal: { type: 'pieces', n: 12, parts: 6 } } },
  { name: 'Kipptisch', theme: 'pfirsich', goal: 'Werde 260 Gramm schwer', rule: 'Der Teller kippt alle sieben Sekunden in eine neue Richtung. Die Pfeile zeigen, wohin.', stars: [time(80), smooth], cfg: { R: 34, skill: 'normal', mass: 40, bots: crowd([0, 1, 3, 5, 6]), flows: [{ type: 'tilt', every: 7, jump: 2.1, v: 4 }], spikes: ring(5, 20), goal: { type: 'mass', n: 260 } } },
  { name: 'Letzter Löffel', theme: 'erdbeer', goal: 'Bleib als Letzter übrig', rule: 'Der Teller wird kleiner. Wer gefressen ist, bleibt draußen.', stars: [eaten(3), time(75)], cfg: { R: 38, skill: 'normal', mass: 90, bots: crowd([0, 1, 2, 3, 4], { mass: 38, skill: 'easy' }), rules: { noRespawn: true, shrink: { from: 10, time: 70, to: 8 } }, goal: { type: 'last', n: 5 } } },
  { name: 'Großmaul', theme: 'minze', goal: 'Lock Großmaul in 5 Stacheln', rule: 'Er ist zu groß zum Fressen. Lauf so, dass zwischen euch ein Stachel liegt.', stars: [time(70), mass(200)], cfg: { R: 36, skill: 'hard', mass: 45, spikeBack: 8, bots: [boss({ hearts: 5, mass: 620, speed: 1.42 }), ...crowd([2, 7])], spikes: [...ring(3, 12, 2.3), ...ring(4, 25, 2.3, 0.4)], goal: { type: 'boss', n: 1 } } },
  { name: 'Diät', theme: 'pfirsich', goal: 'Halte 75 Sekunden durch', rule: 'Du verlierst ständig Gewicht. Unter 13 Gramm ist Schluss.', stars: [mass(90), eaten(2)], cfg: { R: 34, skill: 'normal', mass: 60, food: 90, bots: crowd([0, 3, 4, 2]), rules: { hunger: 1.6 }, goal: { type: 'survive', n: 75 } } },
  { name: 'Süß oder sauer', theme: 'vanille', goal: 'Friss 50 richtige Formen', rule: 'Oben steht, was gerade schmeckt. Alles andere macht dich leichter.', stars: [time(80), { text: 'Höchstens 5 falsche', ok: (s) => s.count.wrong <= 5 }], cfg: { R: 32, skill: 'normal', food: 230, bots: crowd([0, 2, 1, 7]), rules: { flavour: [1, 3, 0, 4, 2, 5] }, goal: { type: 'flavour', n: 50 } } },
  { name: 'Karussell', theme: 'flieder', goal: 'Sammle 8 Kirschen', rule: 'Zwei Ringe aus Stacheln drehen sich gegeneinander. Such dir eine Lücke.', stars: [time(75), smooth], cfg: { R: 36, skill: 'hard', mass: 90, bots: crowd([1, 3, 4, 0]), spikes: [...ring(5, 11, 2.2, 0, 0.45), ...ring(9, 23, 2.2, 0, -0.25)], treasure: { live: 2 }, goal: { type: 'collect', n: 8 } } },
  { name: 'Heiße Schokolade', theme: 'pfirsich', goal: 'Rette 8 Kirschen', rule: 'Der Strudel zieht zur Mitte. Wer ins Loch gerät, ist weg.', stars: [time(80), eaten(1)], cfg: { R: 35, skill: 'hard', bots: crowd([0, 1, 5, 6]), flows: [{ type: 'swirl', x: 0, y: 0, r: 33, v: 7, pull: 3.6 }], rules: { hole: 3.2 }, treasure: { live: 3 }, goal: { type: 'collect', n: 8 } } },
  { name: 'Kronenteller', theme: 'erdbeer', goal: 'Halte den Kreis 30 Sekunden', rule: 'Im gelben Kreis zählt immer nur der Schwerste.', stars: [time(80), eaten(4)], cfg: { R: 32, skill: 'hard', mass: 70, bots: crowd([0, 1, 3, 4, 8]), zone: { x: 0, y: 0, r: 8 }, goal: { type: 'zone', n: 30 } } },
  { name: 'Glasur', theme: 'minze', goal: 'Friss 3 Blobs', rule: 'Auf der Glasur rutschst du weit, und Teilen geht hier nicht.', stars: [time(100), smooth], cfg: { R: 32, skill: 'normal', mass: 110, bots: crowd([0, 8, 5, 1, 9], { mass: 38, persona: 'fresser', speed: 0.85 }), spikes: ring(6, 19), rules: { ice: true, noSplit: true }, goal: { type: 'eaten', n: 3 } } },
  { name: 'Doppelter Nachschlag', theme: 'flieder', goal: 'Besiege beide Mäuler', rule: 'Zwei Mäuler, ein Stachelkarussell und ein Teller, der schrumpft.', stars: [time(110), mass(300)], cfg: { R: 42, skill: 'normal', mass: 45, spikeBack: 9, bots: [boss({ hearts: 5, mass: 460, speed: 1.42 }), boss({ name: 'Breitmaul', look: 4, hearts: 5, mass: 420, speed: 1.5 }), ...crowd([2, 0, 7])], spikes: [...ring(5, 12, 2.3, 0, 0.2), ...ring(7, 27, 2.3, 0.4)], rules: { shrink: { from: 30, time: 90, to: 22 } }, goal: { type: 'boss', n: 2 } } },
].map((l, i) => ({ ...l, cfg: { ...l.cfg, spare: i < 4 ? 2 : 1 }, tint: { erdbeer: '#ff9db3', vanille: '#ffe3a1', minze: '#a9ecd3', flieder: '#dcc6f7', pfirsich: '#ffc7a6' }[l.theme] }));

export const MAPS = [
  { id: 'teller', name: 'Teller', cfg: { theme: 'erdbeer', spikes: [...ring(5, 13), ...ring(10, 30, 2.2, 0.3)] } },
  { id: 'fluss', name: 'Sirupfluss', cfg: { theme: 'vanille', spikes: ring(6, 24, 2.2, 0.2), flows: [{ type: 'river', a: -0.35, off: 0, w: 10, v: 5.5, bend: 6 }] } },
  { id: 'karussell', name: 'Karussell', cfg: { theme: 'flieder', spikes: [...ring(5, 12, 2.2, 0, 0.4), ...ring(9, 27, 2.2, 0, -0.22)] } },
  { id: 'kipp', name: 'Kipptisch', cfg: { theme: 'pfirsich', spikes: ring(7, 22), flows: [{ type: 'tilt', every: 7, jump: 2.1, v: 3.4 }] } },
  { id: 'strudel', name: 'Strudel', cfg: { theme: 'minze', flows: [{ type: 'swirl', x: 0, y: 0, r: 34, v: 6, pull: 2.6 }], rules: { hole: 3 } } },
];
