// The journey of Schlangenrevier: fifteen arenas, each with a rule of its own. Plus the arenas for rounds.
import { cousin } from './bots.js';

const bot = (i, extra = {}) => ({ ...cousin(i), ...extra });
const crowd = (list, extra = {}) => list.map((i, k) => bot(i, { mass: 34 + ((k * 17) % 50), ...extra }));
const ringOf = (n, d, r, turn = 0) => Array.from({ length: n }, (_, i) => ({ x: Math.cos((i / n) * Math.PI * 2 + turn) * d, y: Math.sin((i / n) * Math.PI * 2 + turn) * d, r }));

const time = (t) => ({ text: `Unter ${t} Sekunden`, ok: (s) => s.t <= t });
const loops = (n) => ({ text: n === 1 ? 'Einen Kringel schließen' : `${n} Kringel schließen`, ok: (s) => s.count.loops >= n });
const kills = (n) => ({ text: n === 1 ? 'Eine Schlange ausschalten' : `${n} Schlangen ausschalten`, ok: (s) => s.count.kills >= n });
const mass = (n) => ({ text: `Am Ende ${n} cm lang`, ok: (s) => s.me.mass >= n });
const calm = { text: 'Ohne Turbo', ok: (s) => s.count.turbo < 0.1 };

export const LEVELS = [
  {
    name: 'Erste Runde', theme: 'minze', goal: 'Werde 130 cm lang', rule: 'Friss Kugeln und wachse. Fremde Körper sind tabu, dein eigener nicht.',
    stars: [time(40), calm], cfg: { R: 36, skill: 'easy', soft: true, bots: crowd([0, 4]), goal: { type: 'mass', n: 130 } },
  },
  {
    name: 'Kringelkunde', theme: 'beere', goal: '2 Kringel um je 4 Kugeln', rule: 'Fahr einen Kreis, bis dein Kopf den eigenen Körper berührt. Alles im Kringel gehört dir, mit Bonus.',
    stars: [time(60), mass(260)],
    cfg: { R: 32, skill: 'easy', soft: true, orbs: 40, mass: 150, bots: crowd([4], { mass: 34 }), piles: [[14, 0, 18, 2], [-13, 8, 18, 2], [-4, -17, 18, 2], [4, 19, 18, 2], [-22, -6, 18, 2]], goal: { type: 'loops', n: 2 } },
  },
  {
    name: 'Kegelgarten', theme: 'senf', goal: 'Sammle 7 Sterne', rule: 'Die Kegel stehen fest. Wer dagegen fährt, platzt.',
    stars: [time(55), kills(1)],
    cfg: { R: 36, skill: 'easy', bots: crowd([0, 4, 6]), pins: [...ringOf(5, 13, 1.4), ...ringOf(8, 25, 1.7, 0.3)], treasure: { live: 2 }, goal: { type: 'collect', n: 7 } },
  },
  {
    name: 'Am Bach', theme: 'himmel', goal: 'Fische 8 Sterne', rule: 'Der Bach reißt alles mit, dich und die Sterne. Mit der Strömung bist du schneller.',
    stars: [time(70), loops(2)],
    cfg: { R: 38, skill: 'easy', bots: crowd([0, 6, 4]), flows: [{ type: 'river', a: 0.4, off: 0, w: 9, v: 6, bend: 5 }], treasure: { live: 3 }, goal: { type: 'collect', n: 8 } },
  },
  {
    name: 'Nudelholz', theme: 'pfirsich', goal: 'Überlebe 60 Sekunden', rule: 'Pfeile am Boden zeigen, wo das Nudelholz rollt. Danach bleibt zwei Sekunden Zeit.',
    stars: [mass(200), loops(2)],
    cfg: { R: 34, skill: 'normal', bots: crowd([0, 1, 4]), rules: { roller: { first: 3, every: 8, v: 9.5, w: 7 } }, goal: { type: 'survive', n: 60 } },
  },
  {
    name: 'Rempler', theme: 'beere', goal: 'Schalte 3 Schlangen aus', rule: 'Schneide ihnen den Weg ab oder schließe einen Kringel um ihren Kopf.',
    stars: [time(80), loops(1)],
    cfg: { R: 32, skill: 'normal', mass: 80, bots: crowd([2, 10, 5, 7, 0, 13]), goal: { type: 'kills', n: 3 } },
  },
  {
    name: 'Es wird eng', theme: 'senf', goal: 'Bleib als Letzte übrig', rule: 'Der Rand rückt näher. Niemand kommt zurück.',
    stars: [kills(2), mass(180)],
    cfg: { R: 40, skill: 'normal', mass: 70, bots: crowd([0, 1, 2, 3, 4], { skill: 'easy' }), rules: { noRespawn: true, shrink: { from: 12, time: 75, to: 9 } }, goal: { type: 'last', n: 5 } },
  },
  {
    name: 'Königin Beere', theme: 'minze', goal: 'Nimm ihr 3 Kronen ab', rule: 'Lass sie gegen deinen Körper fahren oder zieh einen Kringel um ihren Kopf. Ihr Körper ist lang, halt Abstand.',
    stars: [time(90), loops(1)],
    cfg: { R: 38, skill: 'normal', mass: 120, bots: [{ name: 'Königin Beere', look: 1, persona: 'boss', boss: true, hearts: 3, mass: 480 }, ...crowd([0, 4])], goal: { type: 'boss', n: 1 } },
  },
  {
    name: 'Kohldampf', theme: 'pfirsich', goal: 'Halte 75 Sekunden durch', rule: 'Du schrumpfst die ganze Zeit. Unter 14 cm ist Schluss.',
    stars: [mass(80), kills(1)],
    cfg: { R: 34, skill: 'normal', mass: 60, orbs: 95, bots: crowd([0, 3, 4]), rules: { hunger: 2 }, goal: { type: 'survive', n: 75 } },
  },
  {
    name: 'Formensache', theme: 'himmel', goal: 'Friss 35 richtige Formen', rule: 'Oben steht, welche Form gerade zählt. Falsche machen dich kürzer.',
    stars: [time(80), { text: 'Höchstens 8 falsche', ok: (s) => s.count.wrong <= 8 }],
    cfg: { R: 34, skill: 'easy', orbs: 240, bots: crowd([0, 6, 2]), rules: { colour: [1, 4, 0, 2, 5, 3] }, goal: { type: 'colour', n: 35 } },
  },
  {
    name: 'Tunnelblick', theme: 'beere', goal: 'Fahr durch 9 Ringe', rule: 'Drei Tunnelpaare verbinden die Arena. Der Stern zeigt den nächsten Ring.',
    stars: [time(62), mass(110)],
    cfg: {
      R: 40, skill: 'normal', bots: crowd([1, 4, 0]),
      portals: [[-28, 0, 28, 0, '#6c3fb4'], [0, -28, 0, 28, '#ff7a1a'], [-8, 8, 20, -20, '#0c8577']],
      gates: [[24, 8], [-24, 9], [-22, -12], [22, -10], [6, 25], [-7, -25], [9, -24], [-9, 25], [0, 0]], goal: { type: 'gates', n: 9 },
    },
  },
  {
    name: 'Strudel', theme: 'himmel', goal: 'Rette 8 Sterne', rule: 'Der Strudel zieht dich zur Mitte. Fahr mit ihm im Kreis und nie ins Loch.',
    stars: [time(75), kills(1)],
    cfg: { R: 36, skill: 'normal', bots: crowd([0, 3, 5, 2]), flows: [{ type: 'swirl', x: 0, y: 0, r: 34, v: 8, pull: 4.2 }], rules: { hole: 3.4 }, treasure: { live: 3 }, goal: { type: 'collect', n: 8 } },
  },
  {
    name: 'Kronenkreis', theme: 'minze', goal: 'Halte den Kreis 30 Sekunden', rule: 'Es zählt nur, solange du allein mit dem Kopf im gelben Kreis bist.',
    stars: [time(90), kills(3)],
    cfg: { R: 32, skill: 'normal', mass: 80, bots: crowd([2, 1, 7, 5]), zone: { x: 0, y: 0, r: 8.5 }, goal: { type: 'zone', n: 30 } },
  },
  {
    name: 'Glatteis', theme: 'himmel', goal: 'Sammle 9 Sterne', rule: 'Hier lenkst du träge und der Turbo ist eingefroren. Plane Kurven früh.',
    stars: [time(85), loops(1)],
    cfg: { R: 38, skill: 'normal', bots: crowd([0, 2, 6], { skill: 'easy' }), pins: ringOf(6, 21, 1.6, 0.2), rules: { ice: true, noTurbo: true }, treasure: { live: 2 }, goal: { type: 'collect', n: 9 } },
  },
  {
    name: 'Die Zwillinge', theme: 'senf', goal: 'Besiege beide Königinnen', rule: 'Zwei Königinnen, zwei Nudelhölzer und ein Rand, der näher rückt.',
    stars: [time(120), loops(2)],
    cfg: {
      R: 44, skill: 'hard', mass: 140, bots: [{ name: 'Beere', look: 1, persona: 'boss', boss: true, hearts: 2, mass: 480, skill: 'brutal' }, { name: 'Pflaume', look: 3, persona: 'boss', boss: true, hearts: 2, mass: 480, skill: 'brutal' }, ...crowd([4, 0, 3])],
      rules: { roller: { first: 14, every: 13, v: 11, w: 12, twin: true }, shrink: { from: 25, time: 100, to: 20 } }, goal: { type: 'boss', n: 2 },
    },
  },
].map((l, i) => ({ ...l, cfg: { ...l.cfg, spare: i < 4 ? 2 : 1 }, tint: { minze: '#8fe9c0', beere: '#ffb3cf', senf: '#ffdc7c', himmel: '#aee0f7', pfirsich: '#ffc9a3' }[l.theme] }));

export const MAPS = [
  { id: 'wiese', name: 'Wiese', cfg: { theme: 'minze' } },
  { id: 'kegel', name: 'Kegel', cfg: { theme: 'senf', pins: [...ringOf(6, 14, 1.6), ...ringOf(12, 30, 1.9, 0.3)] } },
  { id: 'bach', name: 'Bach', cfg: { theme: 'himmel', flows: [{ type: 'river', a: 0.4, off: 0, w: 10, v: 6, bend: 6 }] } },
  { id: 'strudel', name: 'Strudel', cfg: { theme: 'beere', flows: [{ type: 'swirl', x: 0, y: 0, r: 34, v: 7, pull: 3 }], rules: { hole: 3.2 } } },
  { id: 'rolle', name: 'Nudelholz', cfg: { theme: 'pfirsich', rules: { roller: { first: 8, every: 9, v: 10, w: 12 } } } },
];
