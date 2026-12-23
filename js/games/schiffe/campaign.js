// Ten battles on special charts. Side 0 is the player.
const ship = (kind, len) => ({ kind, len });
const [T5, T6] = [ship('carrier', 5), ship('carrier', 6)];
const [S4, S5] = [ship('battleship', 4), ship('battleship', 5)];
const [K3, K4] = [ship('cruiser', 3), ship('cruiser', 4)];
const [Z2, Z3] = [ship('destroyer', 2), ship('destroyer', 3)];
const [U2, U3] = [ship('submarine', 2), ship('submarine', 3)];

/** Chart as text: '#' is land. */
const land = (...rows) => rows.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '#' ? [y * row.length + x] : [])));

export const MISSIONS = [
  {
    name: 'Hafenausfahrt', aim: 0.25, level: 'leicht', size: 8, mine: [S4, K3, Z3, U2], foe: [K3, Z2, U2],
    text: 'Drei Boote üben vor dem Hafen. Zeig ihnen, wie es geht.',
  },
  {
    name: 'Sandbank', aim: 0.42, level: 'leicht', size: 8, mine: [S4, K3, Z2, U2], foe: [S4, K3, Z3, Z2, U2],
    land: land('........', '........', '...##...', '...###..', '....#...', '........', '........', '........'),
    text: 'Auf der Sandbank liegt kein Schiff. Das spart Schüsse.',
  },
  {
    name: 'Drei Inseln', aim: 0.38, level: 'mittel', size: 9, mine: [S5, S4, K3, Z3, U2], foe: [S4, K3, Z3, U2],
    land: land('.........', '.##......', '.#....#..', '......##.', '.........', '..#......', '..##.....', '.........', '.........'),
    text: 'Der Gegner setzt jetzt nach. Verteile deine Flotte gut.',
  },
  {
    name: 'Erster Nebel', aim: 0.36, level: 'mittel', size: 9, mine: [S4, K4, K3, Z3, U2], foe: [S4, K3, Z3, U2, U2], fog: { width: 2 },
    text: 'Die Nebelbank zieht weiter. Wo sie steht, kannst du nicht zielen. Für den Gegner gilt das auch.',
  },
  {
    name: 'Geleitzug', aim: 0.45, level: 'mittel', size: 10, mine: [S5, K4, K3, Z3, U2], foe: [K4, K4, K3, Z3, Z3, U2, U2], limit: 22, tools: { sonar: 2, torpedo: 0, air: 0 },
    text: 'Sieben Schiffe, 22 Züge. Danach ist der Geleitzug entkommen. Du hast zwei Sonar-Ortungen.',
  },
  {
    name: 'Enge Straße', aim: 0.42, level: 'schwer', size: 10, mine: [T5, S4, K3, U2, U2], foe: [S5, S4, K3, Z3, U2],
    land: land('....##....', '....##....', '....#.....', '..........', '...##.....', '....##....', '..........', '.....#....', '....##....', '....##....'),
    text: 'Eine Inselkette teilt die Karte. Der Gegner rechnet mit.',
  },
  {
    name: 'Nebelhorn', aim: 0.42, level: 'schwer', size: 10, mine: [T5, S4, K3, Z3, U3], foe: [S4, K4, K3, Z3, U3, U2], fog: { width: 3 },
    land: land('..........', '.#........', '.##.......', '..........', '.......#..', '......##..', '..........', '..#.......', '..........', '..........'),
    tools: { sonar: 2, torpedo: 1, air: 0 },
    text: 'Dichter Nebel zwischen den Inseln. Ein Torpedo läuft auch durch den Nebel.',
  },
  {
    name: 'Wolfsrudel', aim: 0.3, level: 'schwer', size: 10, mine: [T5, S4, K4, K3, Z3, Z2], foe: [U3, U3, U2, U2, U2, Z2], salvo: true,
    text: 'Sechs kleine Ziele. Hier wird in Salven geschossen: je Schiff ein Schuss.',
  },
  {
    name: 'Trägerverband', aim: 0.5, level: 'schwer', size: 10, mine: [S5, K4, K3, Z3, U2], foe: [T6, T5, K4, Z2, Z2, U2], foeTools: { sonar: 1, torpedo: 0, air: 2 }, tools: { sonar: 1, torpedo: 2, air: 0 },
    text: 'Zwei Träger mit Flugzeugen gegen deine kleine Flotte. Du hast zwei Torpedos.',
  },
  {
    name: 'Der Admiral', aim: 0.45, level: 'admiral', size: 10, mine: [T5, S4, K3, Z3, U2], foe: [T5, S5, K3, Z2, U3, U2, U2], fog: { width: 2 }, starter: 1,
    land: land('..........', '..#.......', '..##......', '..........', '......#...', '......#...', '..........', '...##.....', '....#.....', '..........'),
    tools: { sonar: 2, torpedo: 1, air: 1 }, foeTools: { sonar: 2, torpedo: 1, air: 1 },
    text: 'Er fängt an, er hat mehr Schiffe, und er kennt deine Gewohnheiten.',
  },
];

export function missionConfig(m) {
  const side = (fleet, tools) => ({ fleet: fleet.map((s) => ({ ...s })), blocked: m.land ?? [], tools: tools ?? null });
  return {
    size: m.size, touch: false, again: !m.salvo, salvo: Boolean(m.salvo), time: 0, fog: m.fog ?? null, limit: m.limit ?? 0,
    sides: [side(m.mine, m.tools), side(m.foe, m.foeTools)],
  };
}

/** 1 for the win, 1 for keeping half the fleet, 1 for a good aim. */
export function starsFor(match, aim = 0.45) {
  if (match.over?.winner !== 0) return 0;
  const me = match.sides[0];
  return 1 + (me.afloat * 2 >= match.cfg.sides[0].fleet.length ? 1 : 0) + (me.hits / Math.max(1, me.shots) >= aim ? 1 : 0);
}
