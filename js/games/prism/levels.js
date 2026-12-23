// 45 hand-built levels in 5 worlds, the last of each world is a boss.
//
// grid: 11 columns. a b c d e glass (capital: two hits)   @ armour (3)   * bomb   $ treasure   # steel
//   P prism: light in four directions   / \ mirrors   K hook (hang: what is cut off falls)
//   J jelly: throws the ball back faster   S soda: shoots up and down
//   T t swap between solid and see-through   R winder: turns all rings around
//   U puffer fish: grows, then throws spikes   N nova: big explosion
// rings, discs, flows, portals: field units, y counted from the first row.
// par: seconds for the third star.

export const WORLDS = [
  { id: 'glas', name: 'Glashütte', text: 'Prismen schicken Licht, Spiegel lenken es um.' },
  { id: 'bonbon', name: 'Bonbonfabrik', text: 'Alles läuft auf Bändern.' },
  { id: 'uhr', name: 'Uhrwerk', text: 'Ringe drehen sich, Zahnräder schlagen aus.' },
  { id: 'meer', name: 'Korallenriff', text: 'Strömung biegt deine Kugel.' },
  { id: 'all', name: 'Sternenmarkt', text: 'Planeten ziehen, Tore versetzen.' },
];

const glas = [
  { name: 'Erster Strahl', par: 40, grid: [
    'bbbbbPbbbbb',
    'aaaa*.*aaaa',
    'cccccPccccc',
    '.d.d.*.d.d.',
  ] },
  { name: 'Über Eck', par: 45, grid: [
    '/aaaaPaaaa\\',
    'b....a....b',
    'b.ccc*ccc.b',
    'b.cddPddc.b',
    'b.........b',
    '\\bbb$.bbbb/',
  ] },
  { name: 'Kronleuchter', par: 45, hang: true, grid: [
    '..K..K..K..',
    '..a..a..a..',
    '.bbbbbbbbb.',
    '.b.c.d.c.b.',
    '.C.C.D.C.C.',
    '.d.c.*.c.d.',
    '...d.$.d...',
  ] },
  { name: 'Kirchenfenster', par: 50, grid: [
    '....aaa....',
    '..aab#baa..',
    '.abbcPcbba.',
    '.ab#PdP#ba.',
    '.abbcPcbba.',
    '..aab#baa..',
    '....a*a....',
  ] },
  { name: 'Lichtschranke', par: 55, grid: [
    '#bbbbPbbbb#',
    'a.a.a.a.a.a',
    'PddddPddddP',
    'c.c.c.c.c.c',
    '#eeee*eeee#',
    '..C.C.C.C..',
  ] },
  { name: 'Spiegelkabinett', par: 60, grid: [
    '/bbb\\./bbb\\',
    'a...c.c...a',
    'a.P.c.c.P.a',
    'a...c.c...a',
    '\\ddd/.\\ddd/',
    '.....P.....',
    'EEE*...*EEE',
  ] },
  { name: 'Eiszapfen', par: 55, hang: true, grid: [
    'K#K#K#K#K#K',
    'aCbCaCbCaCb',
    'a.b.a.b.a.b',
    'a.b.P.P.a.b',
    'd.*.d.d.*.d',
    'd...d.d...d',
    'e.......$.e',
  ] },
  { name: 'Brennglas', par: 60, grid: [
    '@aaaaaaaaa@',
    'a/ccc.ccc\\a',
    'a.c.....c.a',
    'aPc.*N*.cPa',
    'a.c.....c.a',
    'a\\ccc.ccc/a',
    '@aaa.P.aaa@',
  ] },
  { name: 'Der Kristallkönig', par: 90, boss: {
    kind: 'kristall', name: 'Der Kristallkönig', hp: 26, r: 1.15, y: 2.7, shot: 'splitter', move: { a: 2.4, w: 0.55 },
    rings: [{ r: 2.05, n: 9, sp: 0.7, t: 'cc#', h: 0.42 }],
    phases: { 2: { rings: [{ r: 2.05, n: 9, sp: -1.1, t: 'C#C', h: 0.42 }] } },
    attacks: [
      [['strahl', 1], ['ziel', 2]],
      [['strahl', 2], ['steine', 1, 'c.P.c.c.P.c'], ['ziel', 3]],
      [['strahl', 3], ['faecher', 5, 0.8], ['strahl', 2, { wait: 1.6 }], ['steine', 1, '.aP.a.a.Pa.']],
    ],
  } },
];

const bonbon = [
  { name: 'Fließband', par: 45, belts: { 0: 1.1, 2: -1.4, 4: 1.7 }, grid: [
    'aaa.aaa.aa*',
    '...........',
    'bbb*bbb.bbb',
    '...........',
    'dd.ddd$ddd.',
  ] },
  { name: 'Götterspeise', par: 50, belts: { 5: 1.2 }, grid: [
    '..JJJ.JJJ..',
    '.JaaaJaaaJ.',
    '.JabbbbbaJ.',
    '..Jab*baJ..',
    '...JJbJJ...',
    'c..c..c..c.',
    '.....J.....',
  ] },
  { name: 'Brausepulver', par: 45, belts: { 5: -1.6 }, grid: [
    'abdeabdeabd',
    'abdeabdeabd',
    'abdeabdeabd',
    'ABDEABDEABD',
    '...........',
    'S..S..S..S.',
  ] },
  { name: 'Sortieranlage', par: 60, belts: { 0: 2, 1: -1, 2: 2, 3: -1, 4: 2, 5: -1 }, grid: [
    'a.a.a.a.a.a',
    '#..#..#..#.',
    'b.b.*.b.b.b',
    'd#ddd#ddd#d',
    'c.c.c.*.c.c',
    'eeeee.eeeee',
  ] },
  { name: 'Bonbonregen', par: 55, sink: 0.05, grid: [
    'aabbSbbaa.*',
    'bbaa.aabbdd',
    '.ddccJccdd.',
    'ccdd*ddccaa',
    'ee.aaSaa.ee',
    '.aabb.bbaa.',
  ] },
  { name: 'Zuckerstange', par: 55, belts: { 1: 0.9, 3: 0.9, 5: 0.9 }, grid: [
    'eeaaeeaaeea',
    'aeeaaeeaaee',
    'aaeeaaeeaae',
    'eaaeeaaeeaa',
    'eeaa*eaa*ea',
    'S.J.S.J.S.J',
  ] },
  { name: 'Verpackung', par: 65, belts: { 0: -1.3, 7: 1.8 }, grid: [
    '*.*.*.*.*.*',
    '...........',
    '.@bbbbbbb@.',
    '.b.......b.',
    '.b.dd$dd.b.',
    '.b.......b.',
    '.@bb.S.bb@.',
    '##..##..##.',
  ] },
  { name: 'Hochbetrieb', par: 65, belts: { 0: 2.4, 1: 1.8, 2: 1.2, 3: -1.2, 4: -1.8, 5: -2.4, 6: 1 }, grid: [
    'a*aa.a*aa.a',
    'BB.BB.BB.BB',
    'cSc.cSc.cSc',
    'JJ..JJ..JJ.',
    'dd*dd.dd*dd',
    'e.e.e.e.e.e',
    '#...#...#..',
  ] },
  { name: 'Der Kaugummiautomat', par: 100, boss: {
    kind: 'automat', name: 'Der Kaugummiautomat', hp: 32, r: 1.25, y: 2.5, shot: 'kaugummi', bounce: 1, rows: 5.2, move: { a: 1.2, w: 0.8 },
    attacks: [
      [['faecher', 3, 0.6], ['steine', 1, 'a.b.d.a.b.d', 1.2], ['ziel', 2]],
      [['faecher', 5, 0.9], ['steine', 1, 'J.S.J.S.J.S', -1.5], ['regen', 4]],
      [['kranz', 9], ['faecher', 5, 1], ['steine', 1, 'dd*dd.dd*dd', 1.9], ['regen', 6]],
    ],
  } },
];

const uhr = [
  { name: 'Unruh', par: 45, rings: [
    { r: 1.2, n: 6, sp: 0.8, t: 'b' }, { r: 2.3, n: 12, sp: -0.55, t: 'aa*' }, { r: 3.4, n: 16, sp: 0.4, t: 'cccd' },
  ] },
  { name: 'Zwei Räder', par: 50, rings: [
    { x: 3.1, y: 2.6, r: 1.7, n: 9, sp: 0.8, t: 'aab' }, { x: 8.9, y: 2.6, r: 1.7, n: 9, sp: -0.8, t: 'ddb' },
    { x: 6, y: 5.1, r: 1.3, n: 7, sp: 1, t: 'c*c' },
  ], discs: [{ x: 3.1, y: 2.6, r: 0.75, spin: 2.2 }, { x: 8.9, y: 2.6, r: 0.75, spin: -2.2 }] },
  { name: 'Wechselschicht', par: 55, grid: [
    'TtTtTtTtTtT',
    'aabbccbbaaa',
    'tTtTtTtTtTt',
    'ddee*$*eedd',
    'TtTtTtTtTtT',
  ] },
  { name: 'Sekundenzeiger', par: 55, rings: [
    { r: 3.3, n: 12, sp: 0.5236, tick: true, t: '@aabaa' }, { r: 2, n: 8, sp: -0.9, tick: true, t: 'dd*d' },
  ], discs: [{ x: 6, y: 4, r: 0.8, spin: 3 }] },
  { name: 'Getriebe', par: 60, grid: [
    'aaaa.b.aaaa',
    'a..........',
    'aa..bbb..aa',
    '.....*.....',
    'cc..ddd..cc',
    'c.........c',
    'cccc.d.cccc',
  ], discs: [{ x: 2.9, y: 1.9, r: 0.55, spin: 3 }, { x: 9.1, y: 1.9, r: 0.55, spin: -3 }, { x: 3.1, y: 5.6, r: 0.5, spin: -3 }, { x: 8.9, y: 5.6, r: 0.5, spin: 3 }] },
  { name: 'Aufgezogen', par: 60, rings: [
    { r: 3.5, n: 16, sp: 0.55, t: 'aaRa' }, { r: 2.4, n: 11, sp: -0.7, t: 'BcB#' }, { r: 1.2, n: 6, sp: 1.1, t: 'd*' },
  ] },
  { name: 'Pendel', par: 60, sway: { x: 1.5, w: 1.3, ph: 0.35 }, grid: [
    '....KKK....'.replaceAll('K', '@'),
    '.....b.....',
    '.....b.....',
    '....bab....',
    '...ccccc...',
    '..ccdPdcc..',
    '..cd*$*dc..',
    '...ccccc...',
  ], discs: [{ x: 1.3, y: 3, r: 0.6, spin: 3 }, { x: 10.7, y: 3, r: 0.6, spin: -3 }] },
  { name: 'Astrolabium', par: 70, rings: [
    { r: 3.9, n: 18, sp: 0.35, t: 'ab#', sq: 0.8 }, { r: 2.7, n: 12, sp: -0.6, tick: true, t: 'TtR' }, { r: 1.5, n: 7, sp: 1.2, t: 'D*' },
  ], grid: ['P.........P'] },
  { name: 'Mitternacht', par: 110, boss: {
    kind: 'uhr', name: 'Die Mitternachtsuhr', hp: 36, r: 1.2, y: 3.2, shot: 'zahnrad', move: { a: 1.5, w: 0.4 },
    rings: [
      { r: 2, n: 2, sp: 1.3, t: '#', radial: true, w: 1.3, h: 0.3 },
      { r: 3, n: 12, sp: -0.52, tick: true, t: 'aab.' },
    ],
    phases: {
      1: { rings: [{ r: 2, n: 3, sp: -1.5, t: '#', radial: true, w: 1.3, h: 0.3 }, { r: 3, n: 12, sp: 0.52, tick: true, t: 'Ta.' }] },
      2: { rings: [{ r: 2, n: 4, sp: 1.9, t: '#', radial: true, w: 1.2, h: 0.3 }, { r: 3, n: 12, sp: -0.8, tick: true, t: 'T.t.' }] },
    },
    attacks: [
      [['ziel', 2, { wait: 3 }], ['kranz', 4, { wait: 3 }]],
      [['strahl', 1], ['wende', 1, { wait: 0.8 }], ['kranz', 5, { wait: 3 }], ['ziel', 2]],
      [['kranz', 7, { wait: 3 }], ['strahl', 2], ['wende', 1, { wait: 0.6 }], ['faecher', 5, 0.8]],
    ],
  } },
];

const meer = [
  { name: 'Ebbe', par: 45, sway: { x: 0.35, y: 0.12, w: 1.2 }, flows: [{ x: 0, y: 5, w: 12, h: 2.4, fx: 1.5, fy: 0 }], grid: [
    '.cc.....cc.',
    'cccc.a.cccc',
    '.cc.aaa.cc.',
    '...aa*aa...',
    '.bb.aaa.bb.',
    'bbbb.a.bbbb',
  ] },
  { name: 'Kugelfische', par: 50, sway: { x: 0.25, y: 0.14, w: 1.4 }, grid: [
    'ccccccccccc',
    'c.U.ccc.U.c',
    'ccccc$ccccc',
    '.a.a.a.a.a.',
    'bb..bUb..bb',
    '.b.......b.',
  ] },
  { name: 'Strudel', par: 55, flows: [{ x: 6, y: 5.6, r: 2.8, s: 3.4 }], grid: [
    'aabbccbbaa.',
    '.aabbccbbaa',
    'dd.......dd',
    'ddd..*..ddd',
    'dd.......dd',
    'e.e.....e.e',
  ] },
  { name: 'Seegras', par: 55, hang: true, sway: { x: 0.45, w: 1.1, ph: 0.5 }, grid: [
    'K.K.K.K.K.K',
    'c.c.c.c.c.c',
    'c.C.c.C.c.C',
    'c.c.U.c.U.c',
    'a.c.c.c.c.a',
    '..a.c.a.c..',
    '....a...a..',
  ] },
  { name: 'Gegenstrom', par: 60, flows: [{ x: 0, y: 4.4, w: 6, h: 4, fx: 0.4, fy: 1.5 }, { x: 6, y: 4.4, w: 6, h: 4, fx: -0.4, fy: -1.8 }], grid: [
    '##.aaaaa.##',
    'bbbbbbbbbbb',
    'b*b.ddd.b*b',
    'bbb.dUd.bbb',
    '.c..ddd..c.',
    'ccc.....ccc',
  ] },
  { name: 'Quallen', par: 60, sway: { x: 0.7, y: 0.35, w: 0.9, ph: 0.9 }, grid: [
    '.ddd...ddd.',
    'ddJdd.ddJdd',
    'd.d.d.d.d.d',
    'e.e.e.e.e.e',
    '....bbb....',
    '...bbJbb...',
    '...b.b.b...',
    '...e.e.e...',
  ] },
  { name: 'Wrack', par: 65, flows: [{ x: 2.4, y: 6, r: 2.2, s: 3 }, { x: 9.6, y: 6, r: 2.2, s: -3 }], grid: [
    '....#e.....',
    '....#ee....',
    'a...#eee..a',
    'aa..#....aa',
    'aAA$AAA$AAa',
    '.aA*AAA*Aa.',
    '..aaaUaaa..',
  ] },
  { name: 'Tiefsee', par: 70, sway: { x: 0.4, y: 0.2, w: 1.5 }, flows: [{ x: 6, y: 5.4, r: 3, s: -4 }, { x: 0, y: 7.6, w: 12, h: 1.8, fx: 1.6, fy: 0 }], grid: [
    'U.CC.P.CC.U',
    '.CCCC.CCCC.',
    'ddd.#.#.ddd',
    'd*d..$..d*d',
    'ddd.....ddd',
    '.b.b.U.b.b.',
    'b.b.b.b.b.b',
  ] },
  { name: 'Tinta, die Krake', par: 110, flows: [{ x: 0, y: 5.6, w: 12, h: 2.6, fx: 1.4, fy: 0 }], boss: {
    kind: 'krake', name: 'Tinta, die Krake', hp: 38, r: 1.3, y: 2.6, shot: 'tinte', rows: 5, move: { a: 2, w: 0.5, b: 0.35 },
    rings: [{ r: 2.1, n: 6, sp: 0.35, t: 'd', wave: 2, radial: true, w: 0.9 }, { r: 3, n: 6, sp: 0.35, t: 'd', wave: 2, radial: true, w: 0.75 }],
    attacks: [
      [['ziel', 2], ['wende', 1, { wait: 0.8 }], ['faecher', 3, 0.7]],
      [['faecher', 5, 1], ['wende', 1, { wait: 0.8 }], ['steine', 1, '.U..c.c..U.'], ['ziel', 3]],
      [['regen', 7], ['wende', 1, { wait: 0.5 }], ['kranz', 9], ['faecher', 5, 0.8]],
    ],
  } },
];

const all = [
  { name: 'Umlaufbahn', par: 50, discs: [{ x: 6, y: 5.2, r: 0.75, k: 'planet', g: 5, gr: 3.2 }], rings: [{ x: 6, y: 5.2, r: 1.9, n: 9, sp: 0.6, t: 'bb.' }], grid: [
    'aaaaa*aaaaa',
    '.ddddddddd.',
    'e..cc.cc..e',
    'e.........e',
  ] },
  { name: 'Hintertür', par: 50, portals: [[[1.2, 6.6], [6, 2.6]], [[10.8, 6.6], [6, 0]]].slice(0, 1), grid: [
    'aaaaaaaaaaa',
    'a#########a',
    'a#bb...bb#a',
    'a#b*...*b#a',
    'a#bb...bb#a',
    'a####.####a',
    'dd.......dd',
  ] },
  { name: 'Nova', par: 50, grid: [
    'aa.bb.dd.aa',
    'aNabbNbddNd'.slice(0, 11),
    'aa.bb.dd.aa',
    '.cc.ee.cc..',
    'ccNceeNecc.',
    '.cc.ee.cc..',
  ] },
  { name: 'Doppelstern', par: 60, discs: [{ x: 3.4, y: 5, r: 0.65, k: 'planet', g: 5, gr: 2.8 }, { x: 8.6, y: 5, r: 0.65, k: 'planet', g: 5, gr: 2.8, c: 1 }], rings: [
    { x: 3.4, y: 5, r: 1.6, n: 8, sp: 0.8, t: 'aa.a' }, { x: 8.6, y: 5, r: 1.6, n: 8, sp: -0.8, t: 'dd.d' },
  ], grid: [
    'b.b.b.b.b.b',
    'cbcbcPcbcbc',
    '.c.c.c.c.c.',
  ] },
  { name: 'Asteroidenfeld', par: 60, sink: 0.035, sway: { x: 0.6, y: 0.2, w: 0.7, ph: 1.6 }, grid: [
    'a..B.a..B.a',
    '.D..#..D..a',
    'b..*..a..b.',
    '.a..D..*..D',
    'B..a..b..a.',
    '.#..b..D..#',
    'a..N..a..b.',
  ] },
  { name: 'Wurmloch', par: 60, portals: [[[1.3, 5.6], [10.7, 0.8]], [[10.7, 5.6], [1.3, 0.8]]], grid: [
    '..aaa*aaa..',
    '..a#####a..',
    '..abbbbba..',
    'dd.b#b#b.dd',
    'dd..bNb..dd',
    '..#..b..#..',
  ] },
  { name: 'Sternbild', par: 65, discs: [{ x: 6, y: 3.7, r: 0.6, k: 'planet', g: 6, gr: 3.4, move: { x: 2.6, w: 0.5 } }], grid: [
    '@....b....@',
    '.b..bab..b.',
    '..bba*abb..',
    '...........',
    '...........',
    '..dd...dd..',
    '.dPd...dPd.',
    'd..d.$.d..d',
  ] },
  { name: 'Ereignishorizont', par: 75, discs: [{ x: 6, y: 4, r: 0.7, k: 'loch', g: 8, gr: 4.4 }], rings: [
    { r: 3.6, n: 15, sp: 0.5, t: 'aBa*a' , sq: 0.85 }, { r: 2.5, n: 12, sp: 0.95, t: 'dd.#', sq: 0.85 }, { r: 1.5, n: 7, sp: 1.6, t: 'cT', sq: 0.85 },
  ] },
  { name: 'Der Sternenfresser', par: 130, boss: {
    kind: 'fresser', name: 'Der Sternenfresser', hp: 44, r: 1.25, y: 3, shot: 'meteor', rows: 6, move: { a: 2.4, w: 0.5, b: 0.3 },
    rings: [{ r: 2, n: 8, sp: 1, t: 'ee#.' }, { r: 2.9, n: 12, sp: -0.6, t: 'a.b.' }],
    attacks: [
      [['sog', 1], ['regen', 4], ['ziel', 2]],
      [['sog', 1], ['faecher', 5, 0.9], ['steine', 1, '.N.a.b.a.N.'], ['strahl', 1]],
      [['regen', 8], ['sog', 1, { wait: 1.4 }], ['kranz', 10], ['strahl', 3], ['ziel', 4]],
    ],
  } },
];


// Second wave: slides in as soon as only a few stones are left, so there is never a last lonely one.
const NEXT = {
  'Erster Strahl': ['P.aaa.aaa.P', 'b.b.b.b.b.b', 'b.bcb*bcb.b', '.ddd...ddd.', '..*.....*..'],
  'Über Eck': ['ccc/...\\ccc', 'a...ddd...a', 'a.b.dPd.b.a', 'a...ddd...a', 'eee\\...*eee', '..a.a.a.a..'],
  Kronleuchter: ['K.K.....K.K', 'b.b.....b.b', 'ddd..K..ddd', 'dPd..a..dPd', 'ddd.aaa.ddd', '.c..a*a..c.', '....aaa....'],
  Kirchenfenster: ['#....P....#', 'b.b.ddd.b.b', 'bb.dcccd.bb', 'b.dcP.Pcd.b', 'bb.dcccd.bb', 'b.b.ddd.b.b', '..*.....*..'],
  Lichtschranke: ['aPa.aPa.aPa', '#.#.#.#.#.#', 'b.b.b.b.b.b', 'bdbdb*bdbdb', '#.#.#.#.#.#', 'c.c.cPc.c.c'],
  Spiegelkabinett: ['a/ccccccc\\a', 'a.........a', 'aa.\\bPb/.aa', '...b...b...', 'dd./bPb\\.dd', 'd.........d', 'd\\eee*eee/d'],
  Eiszapfen: ['#K#K#K#K#K#', '.C.a.C.a.C.', '.c.a.c.a.c.', '.*.a.P.a.*.', '.b.d.b.d.b.', '...d...d...', '...e.$.e...'],
  Brennglas: ['.P.......P.', 'bbb.@@@.bbb', 'bdb.@N@.bdb', 'bbb.@@@.bbb', '...........', '/aa\\.P./aa\\', 'a..a...a..a'],
  'Fließband': ['S.ee.S.ee.S', '...........', 'aa*aa.aa*aa', '...........', 'bBbBb.bBbBb', 'J.........J'],
  'Götterspeise': ['...bbbbb...', '..bJbbbJb..', '..bbb$bbb..', '..bJbbbJb..', '...bJJJb...', 'dd.dd.dd.dd', '...a.a.a...'],
  Brausepulver: ['.S.......S.', 'eee.aaa.eee', 'bbbbbSbbbbb', 'ddd.aaa.ddd', '...........', 'c.S.c.c.S.c'],
  Sortieranlage: ['aabbddaabbd', '.#...#...#.', 'ddaabb*aabb', '#...#...#..', 'bbddaaSddaa', 'J..J..J..J.'],
  Bonbonregen: ['.ddd.S.ddd.', 'dd*dd.dd*dd', '.aabbbbbaa.', 'aaJbb.bbJaa', '.cc.ccc.cc.'],
  'Zuckerstange': ['..aae..aae.', 'aaeeaaeeaae', '.*.eeaa.*..', 'eeaaeeaaeea', '..J..S..J..', 'bb.bb.bb.bb'],
  Verpackung: ['aa.aa.aa.aa', '...........', 'bbb.@@@.bbb', 'bJb.@S@.bJb', 'bbb.@@@.bbb', '...........', 'd*d.d*d.d*d', '.#..#..#..#'],
  Hochbetrieb: ['S.S.S.S.S.S', 'dDd.dDd.dDd', 'a.a.a.a.a.a', 'bbb*bbb*bbb', 'JeJ.JeJ.JeJ', 'cc.cc.cc.cc', '.#...#...#.'],
  Wechselschicht: ['ttt.TTT.ttt', 'tbt.TbT.tbt', 'ttt.TTT.ttt', '..*.....*..', 'TTT.ttt.TTT', 'TdT.tdt.TdT', 'TTT.ttt.TTT'],
  Getriebe: ['..bb.b.bb..', '...bb.bb...', '....ddd....', 'aa...*...aa', 'aaT.ccc.Taa', 'aa..c*c..aa', '....ccc....'],
  Pendel: ['b.b.b.b.b.b', '..@..@..@..', '..a..b..c..', '..a..b..c..', '..a..b..c..', '.aaa*b*ccc.', '.a*abbbc*c.', '.aaa...ccc.'],
  Astrolabium: ['D.*.....*.D'],
  Ebbe: ['e.........e', 'ee.ccccc.ee', 'e.cc*U*cc.e', '..ccccccc..', 'aa..ccc..aa', '.aa.....aa.'],
  Kugelfische: ['U....c....U', '.aa.ccc.aa.', 'aaaacUcaaaa', '.aa.ccc.aa.', 'b.b..c..b.b', 'bbb.....bbb'],
  Strudel: ['...aaaaa...', '.aaabbbaaa.', 'aabb...bbaa', 'aab..U..baa', 'aabb...bbaa', 'e.e.....e.e'],
  Seegras: ['.K.K.K.K.K.', '.c.c.c.c.c.', '.c.CbC.C.c.', '.cUc.cbcUc.', '.c.a.c.a.c.', '.a...a...a.'],
  Gegenstrom: ['aaa.###.aaa', 'a.a.bbb.a.a', 'aUa.bbb.aUa', '...bb*bb...', 'dd.......dd', 'ddd.c.c.ddd'],
  Quallen: ['....ddd....', '...ddJdd...', '.b.d.d.d.b.', 'bbb.e.e.bbb', 'bJb.....bJb', 'b.b.a.a.b.b', 'e.e.a.a.e.e'],
  Wrack: ['..$.#.#.$..', '.aaa#.#aaa.', '.aUa...aUa.', '.aaa.b.aaa.', 'c...bbb...c', 'cc.bb*bb.cc', 'ccc.....ccc'],
  Tiefsee: ['cccc.U.cccc', 'c..#...#..c', 'c.dddPddd.c', 'c.d.*.*.d.c', 'c.ddd.ddd.c', '..........' + '.', 'b.UbbbbbU.b'],
  Umlaufbahn: ['d.aa.N.aa.d', 'dd.aaaaa.dd', '...........', 'c.........c', 'cc.......cc'],
  'Hintertür': ['ddd.....ddd', '#d#######d#', '.a.bbbbb.a.', '.a.bNNNb.a.', '.a.bbbbb.a.', '.a#######a.', 'e.e.....e.e'],
  Nova: ['.dd.dd.dd..', 'ddNddddNdd.', '..bb.N.bb..', 'aa.bbbbb.aa', 'aaa.*.*.aaa', '.N.......N.'],
  Doppelstern: ['aa*aa.dd*dd', '.b.b.b.b.b.', 'cc.cc.cc.cc'],
  Asteroidenfeld: ['.D..b..#..a', 'a..N..D..b.', '..#..a...D.', 'b..a..*..#.', '.D...b..a..', '#..a..N..b.'],
  Wurmloch: ['.bb.....bb.', '.b*#####*b.', '.bb#ddd#bb.', '...#dNd#...', 'aa...d...aa', 'aa#.....#aa'],
  Sternbild: ['..b..P..b..', '.bab.b.bab.', '..b..b..b..', '...........', '...........', 'd.d.@.@.d.d', '.d.N...N.d.', 'd.d.....d.d'],
};

export const LEVELS = [glas, bonbon, uhr, meer, all].flatMap((list, world) =>
  list.map((level, index) => ({ ...level, par: level.boss ? level.par : Math.round((level.par * 0.75) / 5) * 5, next: NEXT[level.name], world, index, id: world * 9 + index, speed: 1 + world * 0.045 + index * 0.012 })));

export const PER_WORLD = 9;

/** Stage n (from 1) of the endless run: every fifth is a boss, worlds change each time, it only gets harder. */
export function runStage(n, rand, last) {
  const round = Math.floor((n - 1) / 25);
  const boss = n % 5 === 0;
  const extra = { speed: 1 + (n - 1) * 0.013 + Math.max(0, n - 20) * 0.017, armor: Math.min(0.75, Math.max(0, (n - 5) * 0.025)), boss: 0.75 + n * 0.05 };
  let world = Math.floor(rand() * 5);
  if (world === last) world = (world + 1 + Math.floor(rand() * 4)) % 5;
  let index = 8;
  if (boss) world = (n / 5 - 1 + (round ? Math.floor(rand() * 5) : 0)) % 5;
  else {
    const hard = Math.min(5, Math.floor((n - 1) / 3));
    index = Math.min(7, hard + Math.floor(rand() * 3));
  }
  let mod = '';
  if (!boss && n > 3 && rand() < 0.55) {
    const pick = Math.floor(rand() * 3);
    const level = LEVELS[world * 9 + index];
    if (pick === 0 && !level.flows) { extra.flow = rand() < 0.5 ? -1.3 : 1.3; mod = 'Seitenwind'; }
    else if (pick === 1 && level.grid && !level.discs && !level.portals) { extra.sink = 0.05; mod = 'Die Decke sinkt'; }
    else { extra.bombs = 0.14; mod = 'Voller Bomben'; }
  }
  return { level: LEVELS[world * 9 + index], extra, mod, world };
}
