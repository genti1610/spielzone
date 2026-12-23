// 48 levels. . empty, 1 2 3 hits, X TNT, S steel. The first six forms of the game are still in here.
// cols   blocks per row (10)         bond  every other row is set off by half a block
// tint   what picks the colour: row (default), col, ring, diag, hp, side
// move   parts that move: sway (left and right), lift (up and down), belt (runs through the walls)
//        a = distance in blocks, s = speed, p = phase, pr / pc = phase per row / column
// rings  blocks on a circle: centre x y, radii rx ry, n blocks, t = their kinds in turn, s = turning speed
export const LEVELS = [
  { name: 'Prismenbogen', grid: ['.11222211.', '1112XX2111', '1122112211', '.11111111.'] },
  { name: 'Kaskade', tint: 'diag', grid: ['111.......', '221111....', '.112211...', '...112211.', '....111122', '.......111'] },
  { name: 'Prellkammer', grid: ['..22XX22..', '.12111121.', '12S1221S21', '1112112111', '.11122111.'] },
  { name: 'Pendel', grid: ['.11111111.', '..........', '.22222222.', '..........', '.11X11X11.'], move: [{ k: 'sway', rows: [0, 4], a: 1, s: 1.1 }, { k: 'sway', rows: [2], a: -1, s: 1.1 }] },
  { name: 'Sanduhr', grid: ['1122222211', '.11222211.', '..11XX11..', '...1221...', '..112211..', '.11122111.', '1111111111'] },
  { name: 'Mauerwerk', bond: true, grid: ['1121211211', '121121121', '2112112112', '112112121', '1211211211', '111111111'] },
  { name: 'Kettenreaktor', grid: ['22X1221X22', '211X22X112', '12S1XX1S21', '1122112211', '.11111111.'] },
  { name: 'Laufband', grid: ['1111111111', '..........', '11.11.11..', '..........', '22..22..22', '..........', '1.X1.1X.1.'], move: [{ k: 'belt', rows: [2], s: 0.8 }, { k: 'belt', rows: [4], s: -1 }, { k: 'belt', rows: [6], s: 1.3 }] },
  { name: 'Keil', tint: 'side', grid: ['2........2', '12......21', '112....211', '.112..211.', '..112211..', '...1XX1...', '....11....'] },
  { name: 'Umlauf', tint: 'row', cols: 11, grid: ['...........', '...........', '....222....', '....2X2....', '....222....', '...........', '...........'], rings: [{ x: 5.5, y: 3.5, rx: 4, ry: 2.8, n: 12, t: '112', s: 0.55, tone: 4 }] },

  { name: 'Zwillingstürme', grid: ['332.XX.233', '3X2.22.2X3', '22S.11.S22', '2121221212', '1112222111'] },
  { name: 'Strichcode', cols: 14, tint: 'col', grid: ['1.22.1.33.1.22', '1.22.1.33.1.22', '1.2X.1.33.1.X2', '1.22.1.33.1.22', '1.22.1.33.1.22', '1.22.1.33.1.22', '1.22...33...22'] },
  { name: 'Aufzug', cols: 11, tint: 'col', grid: ['11.22.22.11', '11.22.22.11', '1X.22.22.X1', '11.22.22.11'], move: [{ k: 'lift', cols: [0, 1, 6, 7], a: 3, s: 0.9 }, { k: 'lift', cols: [3, 4, 9, 10], a: 3, s: 0.9, p: Math.PI }] },
  { name: 'Burgtor', grid: ['1122222211', '1SS2222SS1', '1S222222S1', '1S2X33X2S1', '1S222222S1', '1SS....SS1', '11......11'] },
  { name: 'Diamantraster', grid: ['....33....', '...2XX2...', '..2S33S2..', '.212XX212.', '1122112211', '.11S11S11.'] },
  { name: 'Wanderdüne', tint: 'diag', grid: ['..222222..', '..111111..', '..2X11X2..', '..111111..', '..222222..', '..111111..'], move: [{ k: 'sway', a: 1.9, s: 1, pr: 0.7 }] },
  { name: 'Krone', cols: 11, grid: ['3....3....3', '21..121..12', '221.2X2.122', '22212X21222', '22222222222', '1S1S1S1S1S1'] },
  { name: 'Zahnräder', cols: 12, grid: ['............', '............', '..SS....SS..', '............', '............'], rings: [{ x: 3, y: 2.95, rx: 2.4, ry: 2.4, n: 8, t: '12', s: 0.6, tone: 1 }, { x: 9, y: 2.95, rx: 2.4, ry: 2.4, n: 8, t: '1112', s: -0.6, tone: 3 }] },
  { name: 'Tresor', grid: ['1111111111', '.SSSSSSSS.', '.S222222S.', '.S2X33X2S.', '.S222222S.', '.SSS..SSS.', '..........', '1111..1111'] },
  { name: 'Welle', cols: 14, tint: 'col', grid: ['22222222222222', '11111X11X11111', '11111111111111'], move: [{ k: 'lift', a: 4, s: 1.1, pc: 0.55, to: 3 }] },

  { name: 'Zitadelle', grid: ['S332XX233S', '3X233332X3', '32S2XX2S23', '2212332122', '11X2222X11'] },
  { name: 'Quadrate', cols: 11, tint: 'ring', grid: ['22222222222', '2.........2', '2.1111111.2', '2.1.....1.2', '2.1.3X3.1.2', '2.1.....1.2', '2.111.111.2', '2.........2', '2222...2222'] },
  { name: 'Kolben', tint: 'side', grid: ['.222..222.', '..........', '.11X..X11.', '..........', '.222..222.', '..........', '.111..111.'], move: [{ k: 'sway', cols: [1, 2, 3], rows: [0, 4], a: 0.95, s: 1.5 }, { k: 'sway', cols: [6, 7, 8], rows: [0, 4], a: -0.95, s: 1.5 }, { k: 'sway', cols: [1, 2, 3], rows: [2, 6], a: -0.95, s: 1.5 }, { k: 'sway', cols: [6, 7, 8], rows: [2, 6], a: 0.95, s: 1.5 }] },
  { name: 'Dreiecke', cols: 16, tint: 'row', grid: ['1111111111111111', '1.1.1.1.1.1.1.1.', '22..22..22..22..', '1...1...1...1...', '2222....2222....', '1.1.....1.1.....', 'X1......X1......', '1.......1.......'] },
  { name: 'Schleuse', grid: ['2222222222', '1X112211X1', '1112222111', '..........', 'SSS.SSS.SS'], move: [{ k: 'belt', rows: [4], s: 0.9 }] },
  { name: 'Sternbild', cols: 13, tint: 'diag', grid: ['3.....2.....3', '...1.....1...', '.2....X....2.', '....2...2....', '1..S..3..S..1', '....2...2....', '.2....X....2.', '...1.....1...', '3.....2.....3'] },
  { name: 'Rotor', cols: 11, grid: ['2.........2', '2.........2', '...........', '...........', '.....S.....', '...........', '...........', '...........', '...........'], rings: [{ x: 5.5, y: 4.5, rx: 1.6, ry: 1.6, n: 4, t: '2', s: 0.5 }, { x: 5.5, y: 4.5, rx: 3.1, ry: 2.9, n: 4, t: 'X', s: 0.5 }, { x: 5.5, y: 4.5, rx: 4.6, ry: 4.1, n: 4, t: '3', s: 0.5 }] },
  { name: 'Kammern', cols: 11, tint: 'side', grid: ['222S333S222', '2X2S333S2X2', '222S3X3S222', '111S222S111', '111S222S111', '...S...S...'] },
  { name: 'Reißverschluss', cols: 12, tint: 'side', grid: ['2.2.2.2.2.2.', '2.2.2.2.2.2.', '1.X.1.1.X.1.', '............', '............', '.1.1.X.1.1.1', '.2.2.2.2.2.2', '.2.2.2.2.2.2'], move: [{ k: 'lift', cols: [0, 2, 4, 6, 8, 10], a: 3, s: 1, to: 3 }, { k: 'lift', cols: [1, 3, 5, 7, 9, 11], a: -3, s: 1 }] },
  { name: 'Blitz', cols: 12, tint: 'diag', grid: ['......33333.', '.....3332...', '....3332....', '...3332222..', '......222...', '.....2X2....', '....221.....', '...211......', '..11........'] },

  { name: 'Doppelkreis', cols: 11, grid: ['...........', '...........', '...........', '....SXS....', '...........', '...........', '...........'], rings: [{ x: 5.5, y: 3.5, rx: 2.9, ry: 1.75, n: 8, t: '3', s: 0.7, tone: 0 }, { x: 5.5, y: 3.5, rx: 4.6, ry: 3.2, n: 14, t: '221', s: -0.45, tone: 4 }] },
  { name: 'Fensterfront', cols: 13, tint: 'hp', grid: ['3333333333333', '3..3..3..3..3', '3.13.13.13.13', '3333333333333', '2..2..2..2..2', '2.X2.X2.X2.X2', '2222222222222'] },
  { name: 'Skyline', cols: 14, tint: 'col', grid: ['11111111111111', '2.22222.22.222', '2.2.22..22.2.2', '2.2..2..32.2..', 'X.2..2..3..3..', '..3.....3..3..', '..3........3..'] },
  { name: 'Regen', cols: 12, tint: 'col', grid: ['1.2.1.2.1.2.', '1.X.1.2.1.X.', '1.2.1.X.1.2.', '1.2.1.2.1.2.', '............'], move: [{ k: 'lift', a: 4, s: 1.4, pc: 1.7, to: 4 }] },
  { name: 'Kreuzfeuer', cols: 11, tint: 'ring', grid: ['33.......33', '.33.....33.', '..33...33..', '...3X.X3...', '....SXS....', '...3X.X3...', '..22...22..', '.22.....22.', '22.......22'] },
  { name: 'Gegenverkehr', cols: 12, grid: ['222.222.222.', '............', '1X1.111.1X1.', '............', '33.33.33.33.', '............', '111.1X1.111.', '............', 'S...S...S...'], move: [{ k: 'belt', rows: [0], s: 0.9 }, { k: 'belt', rows: [2], s: -1.3 }, { k: 'belt', rows: [4], s: 0.7 }, { k: 'belt', rows: [6], s: -1.6 }, { k: 'belt', rows: [8], s: 1.2 }] },
  { name: 'Auge', cols: 13, tint: 'ring', grid: ['....22222....', '..222...222..', '.22.......22.', '22....X....22', '.22.......22.', '..222...222..', '....22222....'], move: [{ k: 'sway', rows: [3], cols: [6], a: 2.6, s: 1.3 }] },
  { name: 'Hängebrücke', cols: 13, tint: 'col', grid: ['S...........S', '3333333333333', '2222222222222', '1.1.1.1.1.1.1', 'X...1.1.1...X'], move: [{ k: 'lift', rows: [1, 2, 3, 4], a: 2.4, s: 0.8, pc: 0.24, to: 5 }] },
  { name: 'Planeten', cols: 12, grid: ['............', '............', '............', '............', '.....SS.....', '............', '............', '............', '............'], rings: [{ x: 6, y: 4.5, rx: 2.4, ry: 1.6, n: 4, t: '3', s: 1.1, tone: 2 }, { x: 6, y: 4.5, rx: 4, ry: 2.9, n: 6, t: '2X', s: -0.7, tone: 3 }, { x: 6, y: 4.5, rx: 5.4, ry: 4.1, n: 12, t: '223', s: 0.42, tone: 5 }] },
  { name: 'Serpentine', cols: 12, tint: 'diag', grid: ['333333333333', '...........3', '222222222222', '2...........', 'X22222222222', '...........1', '1111111111X1', '1...........'] },

  { name: 'Festung', cols: 12, grid: ['3S3.3SS3.3S3', '333333333333', 'S33X3333X33S', '2S22S22S22S2', '222222222222', '1X1S1111S1X1', '.1........1.'] },
  { name: 'Kaleidoskop', cols: 14, tint: 'ring', grid: ['3.22.3..3.22.3', '.3.2.3333.2.3.', '2.3.3.XX.3.3.2', '22.3.S33S.3.22', '22.3.S33S.3.22', '2.3.3.XX.3.3.2', '.3.2.3333.2.3.', '3.22.3..3.22.3'] },
  { name: 'Zange', cols: 12, tint: 'side', grid: ['....3333....', '....3XX3....', '....3333....', '............', '..22S..S22..', '..22S..S22..', '............', '11111..11111'], move: [{ k: 'sway', rows: [4, 5], cols: [2, 3, 4], a: 0.95, s: 1.2 }, { k: 'sway', rows: [4, 5], cols: [7, 8, 9], a: -0.95, s: 1.2 }] },
  { name: 'Wirbel', cols: 12, tint: 'ring', grid: ['3..........3', '............', '............', '............', '............', '............', '............', '............'], rings: [{ x: 6, y: 4.2, rx: 1.5, ry: 1.3, n: 3, t: '3', s: 1.3, tone: 0 }, { x: 6, y: 4.2, rx: 3.2, ry: 2.6, n: 7, t: '32', s: 0.9, tone: 1 }, { x: 6, y: 4.2, rx: 4.8, ry: 3.8, n: 11, t: '2X3', s: 0.6, tone: 4 }] },
  { name: 'Panzerglas', bond: true, tint: 'hp', grid: ['3333333333', '333333333', '3X333333X3', '333S33S33', '3333333333', '333333333'] },
  { name: 'Schildwall', cols: 12, grid: ['333333333333', '3X33X33X33X3', '222222222222', '222222222222', '............', 'SS.SS.SS.SS.', '............', '.SS.SS.SS.SS'], move: [{ k: 'belt', rows: [5], s: 1.2 }, { k: 'belt', rows: [7], s: -1.2 }] },
  { name: 'Uhrwerk', cols: 14, grid: ['3............3', '..............', '..............', '..............', '..............', '..............', '..............', '..............'], rings: [{ x: 3, y: 2.2, rx: 2.4, ry: 1.7, n: 7, t: '332', s: 0.7, tone: 1 }, { x: 11, y: 2.2, rx: 2.4, ry: 1.7, n: 7, t: '332', s: 0.7, tone: 3 }, { x: 7, y: 6.3, rx: 2.4, ry: 1.7, n: 7, t: '3X3', s: -0.7, tone: 5 }, { x: 7, y: 6.3, rx: 0.01, ry: 0.01, n: 1, t: 'S', s: 0 }] },
  { name: 'Prismenkern', cols: 12, tint: 'ring', grid: ['33........33', '3..........3', '............', '....3333....', '....3XX3....', '....3333....', '............', '............', '............'], rings: [{ x: 6, y: 4.5, rx: 3.6, ry: 2.6, n: 7, t: 'S', s: 0.6 }, { x: 6, y: 4.5, rx: 5.2, ry: 4.1, n: 13, t: '3X232', s: -0.4, tone: 4 }] },
];

/** English names in the same order. */
export const LEVEL_NAMES_EN = [
  'Prism Arch', 'Cascade', 'Bumper Vault', 'Pendulum', 'Hourglass', 'Brickwork', 'Chain Reactor', 'Conveyor',
  'Wedge', 'Orbit', 'Twin Towers', 'Barcode', 'Elevator', 'Castle Gate', 'Diamond Matrix', 'Drifting Dune',
  'Crown', 'Gears', 'Vault', 'Wave', 'Citadel', 'Squares', 'Pistons', 'Triangles',
  'Sluice', 'Constellation', 'Rotor', 'Chambers', 'Zipper', 'Lightning', 'Double Ring', 'Window Front',
  'Skyline', 'Rain', 'Crossfire', 'Oncoming', 'Eye', 'Rope Bridge', 'Planets', 'Serpentine',
  'Fortress', 'Kaleidoscope', 'Pincers', 'Vortex', 'Armoured Glass', 'Shield Wall', 'Clockwork', 'Prism Core',
];

/** Speed factor of a campaign level: quick rise first, then flatter, up to the old top speed. */
export const campaignPace = (n) => 1 + 0.72 * (1 - Math.exp(-(n - 1) / 13));

/** Endless and races: a shuffled order that gets harder; n = 1, 2, 3 … Speed rises as in the original. */
export function endlessLevel(n, rand) {
  const top = LEVELS.length;
  const from = Math.min(top - 14, Math.floor((n - 1) * 2.2));
  return { index: from + Math.floor(rand * (n < 3 ? 6 : 14)), pace: Math.min(1.75, 1.075 ** (n - 1)), extraHp: Math.floor((n - 1) / 24) };
}
