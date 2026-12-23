// Wüstensprint: the 18 stages, the endless patterns and the small notation they are written in.
import { createWorld, levelAt } from './sim.js';

/*
 Notation: tokens separated by spaces. Times are hundredths of a second of running, so a pattern keeps its
 rhythm at every speed; heights are units (the fox is 42 high, a full jump 126).
   _80          run 0.8 s                    h40:60      slope to height 40 within 0.6 s
   ~45          gap of 0.45 s (~45:30 goes on at height 30)      w60         the same with water
   >20 <10 ^90  move the pen for the next object: later, earlier, higher (until the next ground token)
 Objects stand at the pen. Those with a length take it in the same unit of time.
*/

const FORMS = {
  dorn: () => ({ c: 'haz', w: 24, h: 24 }),
  kerze: () => ({ c: 'haz', w: 22, h: 50 }),
  busch: () => ({ c: 'haz', w: 64, h: 27 }),
  bogen: (len) => ({ c: 'over', w: len, h: 190, up: 27 }),
  ast: (len) => ({ c: 'over', w: len, h: 120, up: 27 }),
  laternen: (len) => ({ c: 'over', w: len, h: 110, up: 27 }),
  lehne: (len) => ({ c: 'over', w: len, h: 90, up: 27, fall: 1 }),
  kiste: (len, n) => ({ c: 'block', w: len, up: n || 40 }),
  mauer: (len, n) => ({ c: 'block', w: len, up: n || 48 }),
  saeule: (len) => ({ c: 'block', w: len, up: 36, fall: 1 }),
  steg: (len) => ({ c: 'plat', w: len, sag: 9 }),
  bruch: (len) => ({ c: 'plat', w: len, sag: 5 }),
  balken: (len) => ({ c: 'plat', w: len, up: 4, fall: 1 }),
  brett: (len) => ({ c: 'plat', w: len }),
  dach: (len) => ({ c: 'plat', w: len }),
  blatt: (len) => ({ c: 'plat', w: Math.max(66, len || 0), up: -8, mid: true }),
  krug: () => ({ c: 'jar', w: 26, h: 32 }),
  skorpion: () => ({ c: 'foe', w: 40, h: 25, rush: 0.22 }),
  geier: () => ({ c: 'foe', w: 46, h: 26, up: 31, rush: 0.4, path: 'swoop' }),
  libelle: () => ({ c: 'foe', w: 36, h: 22, up: 31, rush: 0.25, path: 'bob' }),
  roller: () => ({ c: 'foe', w: 34, h: 34, rush: 0.5, path: 'hop', hard: true }),
  stein: () => ({ c: 'foe', w: 40, h: 40, rush: 0.4, hard: true }),
  melone: () => ({ c: 'foe', w: 34, h: 30, rush: 0.35 }),
  feder: () => ({ c: 'spring', w: 46, h: 20, p: 1010, up: 4 }),
  teufel: () => ({ c: 'spring', w: 40, h: 60, p: 1080 }),
  markise: (len) => ({ c: 'spring', w: len, h: 24, p: 860, up: 74 }),
};

export function createBuilder(w) {
  const pen = { t: 0, h: null };
  const T = (n, x = w.end) => (n / 100) * w.speedAt(x);

  function span(k, len, yb) {
    const last = w.spans[w.spans.length - 1];
    const ya = last ? last.yb : 0;
    w.spans.push({ a: w.end, b: w.end + len, ya, yb: yb ?? ya, k });
    w.end += len;
    pen.t = 0;
    pen.h = null;
  }
  const height = () => w.spans[w.spans.length - 1]?.yb ?? 0;

  function add(e) {
    e.id = ++w.serial;
    // Kept sorted by x: the simulation stops looking once objects are too far ahead.
    let i = w.ents.length;
    while (i > 0 && w.ents[i - 1].x > e.x) i -= 1;
    w.ents.splice(i, 0, e);
    return e;
  }

  function place(k, args) {
    const x = w.end + T(pen.t);
    const base = height();
    const lift = pen.h;
    if (k === 'datteln') {
      const [n, t = n * 11, arc = 0] = args;
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 0.5;
        add({ c: 'item', k: 'dattel', x: x + T(t) * u, y: base + (lift ?? 24) + arc * 4 * u * (1 - u), later: true });
      }
    } else if (k === 'rose') add({ c: 'item', k: 'rose', x, y: base + (lift ?? 24), n: (w.roses = (w.roses || 0) + 1) - 1 });
    else if (k === 'auf') add({ c: 'up', k, x, w: T(args[0]), y: base - 240, h: 240 + (args[1] || 190) });
    else if (k === 'wind') add({ c: 'wind', k, x, w: T(args[0]), y: base, f: args[1] / 100 });
    else {
      const form = FORMS[k];
      if (!form) throw new Error(`Unbekanntes Zeichen: ${k}`);
      const e = form(args[0] === undefined ? undefined : T(args[0]), args[1]);
      e.k = k;
      e.base = base;
      e.y = base + (lift ?? e.up ?? 0);
      e.x = x;
      // Hazards are named by their centre, long things by their start.
      if (e.mid || ['haz', 'jar'].includes(e.c) || k === 'feder' || k === 'teufel') e.x -= e.w / 2;
      e.seed = (w.serial * 7919) % 1000;
      add(e);
    }
  }

  function write(text) {
    for (const token of text.trim().split(/\s+/)) {
      const c = token[0];
      const args = token.slice(1).split(':').map(Number);
      if (c === '_') span('g', T(args[0]));
      else if (c === '~') span('gap', T(args[0]), args[1]);
      else if (c === '>') pen.t += args[0];
      else if (c === '<') pen.t -= args[0];
      else if (c === '^') pen.h = args[0];
      else if (/^h-?\d/.test(token)) span('g', T(args[1]), args[0]);
      else if (/^w\d/.test(token)) span('water', T(args[0]), args[1]);
      else {
        const [name, ...rest] = token.split(':');
        if (name === 'zeit') w.scenes.push({ x: w.end, region: w.scenes[w.scenes.length - 1].region, time: rest[0] });
        else if (name === 'ort') w.scenes.push({ x: w.end, region: rest[0], time: rest[1] });
        else if (name === 'tipp') (w.hints ||= []).push({ x: w.end, text: rest[0] });
        else if (name === 'rast') w.check = w.end;
        else if (name === 'ziel') w.goal = w.end;
        else place(name, rest.map(Number));
      }
    }
  }
  return { write, T, span };
}

/* ---- Difficulty ---- */

export const LEVELS = {
  leicht: { name: 'Leicht', hp: 3, k: 0.86, v0: 320, v1: 560 },
  mittel: { name: 'Mittel', hp: 2, k: 1, v0: 370, v1: 680 },
  schwer: { name: 'Schwer', hp: 1, k: 1.15, v0: 440, v1: 790 },
};

/* ---- Journey: 18 stages ---- */

export const REGIONS = {
  duenen: 'Dünen',
  schlucht: 'Schlucht',
  oase: 'Oase',
  ruinen: 'Ruinen',
  sturm: 'Sandsturm',
  markt: 'Nachtmarkt',
};

export const STAGES = [
  {
    name: 'Erste Spuren', region: 'duenen', time: 'morgen', v: 330,
    map: `_260 tipp:sprung _110 dorn <25 ^30 datteln:5:50:95 _150 dorn _120 h34:80 datteln:4 _90 dorn <25 ^30 datteln:5:50:95 _110
      h0:90 _70 dorn _95 busch <25 ^30 datteln:5:50:95 _130 tipp:halten _90 kerze <28 ^40 datteln:5:56:95 _140 rose _80 h50:90 _60 dorn _100
      busch _110 h20:60 _50 kerze _130 zeit:tag tipp:ohren _110 kerze ^165 rose _150 h0:80 datteln:5 _70 dorn _85 dorn _100
      busch <25 ^30 datteln:5:50:95 _100 h40:80 _60 kerze _95 dorn _80 dorn _90 h0:90 ^140 >30 rose _30 busch _120 dorn _75 kerze
      <28 ^40 datteln:5:56:95 _140 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Unter dem Felsbogen', region: 'duenen', time: 'tag', v: 345,
    map: `_240 dorn _110 tipp:rutschen _120 bogen:30 datteln:4:40 _160 bogen:35 datteln:4:40 _130 dorn <25 ^30 datteln:5:50:95 _95
      bogen:30 _120 h44:90 _60 kerze _100 h0:90 _30 bogen:40 >20 rose _130 dorn _80 dorn _100 bogen:30 _100 busch _110
      tipp:krug _110 krug >22 krug >22 krug _140 dorn _70 krug >20 krug _110 h50:80 _50 bogen:35 _100 kerze ^170 rose _110 h0:80
      zeit:abend _50 dorn _75 bogen:30 _100 dorn _75 bogen:30 _100 busch _95 kerze _90 bogen:45 datteln:4:44 _110 krug >20 krug >20 krug
      _110 h30:60 _40 dorn _70 kerze _100 h0:60 _40 bogen:30 _75 dorn <12 ^120 rose _110 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Skorpiontanz', region: 'duenen', time: 'abend', v: 362,
    map: `_230 dorn _110 tipp:gegner _130 skorpion <14 ^70 datteln:3:30 _150 skorpion _120 dorn _80 skorpion _110 h60:90 _50 skorpion
      _80 h0:110 datteln:6:80 _60 roller _120 roller _100 bogen:30 _95 skorpion >36 skorpion _170 ^150 >4 rose _30 skorpion _130 dorn _75 roller _95
      h46:70 _40 kerze _85 skorpion _95 h0:90 _40 bogen:35 >18 rose _95 dorn _65 skorpion _95 roller _80 busch _95 bogen:30 _85
      skorpion >34 skorpion >34 skorpion _190 zeit:nacht _40 kerze _80 roller _80 dorn _70 bogen:30 _85 skorpion _75 h50:70 _40
      kerze _75 skorpion ^175 >16 rose _110 h0:80 _30 bogen:30 _75 roller _80 dorn _60 dorn _110 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Am Abgrund', region: 'schlucht', time: 'morgen', v: 368,
    map: `_230 ^34 >12 datteln:4:36:70 _16 ~32 _120 ^34 datteln:4:36:70 ~38 _120 dorn _100 ~40 _100 ~36:36 _90 ~36:70 _90 kerze _100
      tipp:ohren _70 ^60 >6 datteln:6:70:90 ~78:40 _120 dorn _80 ~42:0 _100 geier _120 ~40 _80 ~40 >45 rose _110 bogen:30 _85 ~45 _90
      ^60 >6 datteln:6:70:90 ~82 _100 dorn _75 ~44 _80 geier _100 ~36:40 _60 ~36:80 _60 ^170 rose _20 kerze _100 ~50:30 _80 ~44:0 _90
      zeit:tag _20 stein _110 ~44 _80 stein _100 bogen:30 _70 ~48 _90 ~86 _90 ^84 >43 rose ~86 _100 geier _80 ~46 _65 dorn _70 ~46 _110
      datteln:6 _110 ziel _400`,
  },
  {
    name: 'Hängebrücken', region: 'schlucht', time: 'tag', v: 384,
    map: `_220 datteln:7:110 steg:130 ~130 _90 dorn _80 ~44 _90 steg:110 >60 dorn ~110 _90 geier _110 ~40 _60 bruch:28 >48 bruch:28 >48 bruch:28 ~140
      _90 dorn _75 ~46 _80 stein _100 steg:150 >50 geier >50 dorn ~150 _90 ~38:40 _70 ~38:80 _80 bogen:30 _80 steg:110 >50 bogen:28 >20 rose
      ~110 _90 ~50:40 _80 kerze _80 ^70 bruch:30 >52 ^90 bruch:30 >52 ^60 bruch:30 >20 ^130 rose ~165:0 _100 geier _85 dorn _75 ~48 _80
      zeit:abend steg:120 >30 dorn >50 geier ~120 _80 stein _85 ~46 _70 bogen:30 _70 ~88 _90 bruch:24 >46 bruch:24 >46 bruch:24 >46 bruch:24
      >12 ^110 rose ~185 _100 dorn _65 ~48 _65 kerze _75 ~48 _100 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Aufwind', region: 'schlucht', time: 'abend', v: 394,
    map: `_220 dorn _80 ~44 _100 tipp:aufwind _70 >20 auf:120:170 >20 ^110 datteln:6:100:60 ~150 _110 geier _90 ~46 _80 >20 auf:140:180 >50 ^190 rose
      ~170:40 _100 dorn _70 ~44 _70 kerze _80 >25 auf:60:150 >85 auf:70:170 ~190:0 _100 bogen:30 _75 ~46 _80 stein _80
      ^40 steg:90 >45 geier ~90 _75 >20 auf:130:190 >60 ^150 geier >70 ^150 datteln:4:50 ~200:60 _90 kerze _75 dorn _75 ~50:0 _80
      ^170 >55 rose bruch:26 >46 bruch:26 >46 ^80 bruch:26 ~150 _90 zeit:nacht _10 stein _75 ~48 _60 bogen:28 _65 ~48 _75
      >20 auf:90:170 >110 ^60 bruch:26 >50 auf:80:190 >50 ^175 rose ~260 _110 geier _70 dorn _60 ~48 _60 stein _75 ~92 _100 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Seerosen', region: 'oase', time: 'morgen', v: 398,
    map: `_220 dorn _90 w42 _100 >36 blatt:18 w72 _100 libelle _100 >34 blatt:18 >34 blatt:18 w102 _90 ast:30 _90 dorn _70 w46 _80
      >34 blatt:18 >36 blatt:18 >36 blatt:18 >4 ^110 rose w140 _100 libelle _85 dorn _75 w50 _75 ast:35 >18 rose _95 >32 blatt:18 >34 libelle >32 blatt:18
      w100:36 _80 kerze _80 dorn _70 w46:0 _80 libelle >40 libelle _120 >36 blatt:18 >40 blatt:18 >40 blatt:18 >40 blatt:18 w196 _90 ast:30 _75 busch
      _85 zeit:tag w92 _85 libelle _80 >32 blatt:17 >38 ^40 blatt:17 >38 ^70 blatt:17 >12 ^170 rose w150:30 _80 dorn _65 ast:28 _75 w48:0 _70
      kerze _75 >34 blatt:17 >38 blatt:17 w108 _75 libelle _65 dorn _100 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Palmfedern', region: 'oase', time: 'tag', v: 412,
    map: `_220 dorn _90 tipp:feder _80 feder ^90 >10 datteln:6:60:110 _120 dorn _80 w46 _80 feder >24 mauer:30:110 >15 ^150 datteln:3:20 _150 libelle _90
      _20 feder _8 w105 _95 ast:30 _80 feder >45 ^240 rose _110 dorn _70 w48 _75 >34 blatt:18 >40 blatt:18 w112 _80 feder >26 mauer:26:120 >26 mauer:40:60 _170
      libelle _75 kerze _75 _16 feder _8 >62 ^40 brett:26 w150:0 _90 dorn _65 ast:32 >16 rose _80 w50 _75 libelle >38 libelle >38 libelle _150
      zeit:abend feder >24 mauer:24:130 _110 dorn _60 w48 _65 busch _80 >32 blatt:17 >38 blatt:17 >34 ^70 libelle w135:30 _75 kerze _70 ast:28 _70
      w50:0 _75 feder >66 ^215 rose >10 dorn _130 dorn _60 libelle _75 w96 _80 >34 blatt:16 >38 blatt:16 >38 blatt:16 w148 _100 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Libellenteich', region: 'oase', time: 'nacht', v: 428,
    map: `_220 libelle _85 dorn _70 w48 _75 libelle >34 libelle _110 >33 blatt:16 >36 ^40 libelle >34 blatt:16 w104 _80 ast:28 _65 dorn _65 ast:28 _80
      w95 _80 >30 libelle >36 ^60 libelle >34 ^80 libelle >20 ^150 rose w130 _95 kerze _70 w50 _65 busch _75 feder _8 >60 libelle w118 _85
      ast:40 >20 rose _75 dorn _55 dorn _80 >33 blatt:16 >36 blatt:16 >36 blatt:16 >36 blatt:16 >36 blatt:16 w215 _85 libelle _65 kerze _70 w52:40 _65
      dorn _60 ast:28 _65 w50:0 _75 zeit:morgen _10 >30 libelle >40 ^50 libelle >40 blatt:16 w146 _80 feder >24 mauer:22:130 _105 libelle _60 dorn _65 w100
      _75 ast:28 _60 kerze _70 >32 blatt:15 >38 blatt:15 >36 libelle >8 ^140 rose w140 _75 busch _70 w52 _60 dorn _55 dorn _100 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Alte Säulen', region: 'ruinen', time: 'tag', v: 434,
    map: `_220 dorn _85 tipp:saeulen _110 saeule:30 _130 mauer:30:44 _100 lehne:26 _110 saeule:36 >12 ^90 datteln:3:20 _120 dorn _70 balken:80 ~80 _90
      mauer:22:44 >34 mauer:22:84 >34 mauer:30:120 >12 ^170 rose _140 lehne:30 _85 krug >18 krug _90 skorpion _80 saeule:26 _80 dorn _70 balken:70 >45 dorn ~70 _85
      lehne:28 _70 kerze _80 mauer:60:48 >24 ^48 dorn >60 krug _130 ~50 _75 saeule:24 _70 lehne:26 >14 rose _80 skorpion >34 skorpion _115
      zeit:abend balken:60 >82 bruch:24 ~120 _80 mauer:24:48 >32 mauer:24:92 _95 dorn _60 lehne:28 _70 saeule:28 _75 kerze _70 ~94 _80
      krug >16 krug >16 krug _90 saeule:22 >34 saeule:22 >12 ^160 rose _110 dorn _55 lehne:26 _65 skorpion _100 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Einsturz', region: 'ruinen', time: 'abend', v: 452,
    map: `_210 saeule:26 _80 lehne:26 _75 saeule:26 _75 dorn _65 balken:75 ~75 _75 lehne:28 _60 kerze _75 bruch:22 >42 bruch:22 >42 bruch:22 ~130 _75
      stein _75 mauer:22:48 >32 mauer:60:92 >30 ^92 dorn >30 ^150 rose _110 lehne:24 _60 dorn _55 saeule:24 _75 balken:55 >74 balken:55 ~132 _75 stein _60
      dorn _60 lehne:26 _65 geier _70 ~52 _65 saeule:22 _60 busch _75 mauer:80:46 >30 ^73 lehne:24 _100 >12 rose _10 skorpion _70 ~96 _75
      zeit:nacht lehne:26 _60 saeule:22 _60 lehne:26 _70 kerze _65 bruch:20 >40 ^40 bruch:20 >40 ^80 bruch:20 >40 ^120 bruch:20 >10 ^190 rose ~172 _80
      dorn _55 stein _70 saeule:22 >32 saeule:22 _80 balken:60 >34 geier ~60 _70 lehne:24 _55 dorn _55 skorpion _65 ~52 _95 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Haus der Füchse', region: 'ruinen', time: 'nacht', v: 468,
    map: `_210 mauer:20:48 >32 mauer:20:96 >32 mauer:20:140 >20 ^150 datteln:4:30 _115 lehne:26 _65 dorn _55 dorn _70 balken:50 >70 bruch:22 >40 bruch:22 ~140 _75
      krug >14 krug >14 krug _75 saeule:22 _60 lehne:26 _60 stein _65 ~54:40 _60 kerze _65 lehne:24 _60 ~52:0 _65 skorpion >32 skorpion >32 ^70 skorpion >16 ^170 rose _140
      busch _65 lehne:28 _60 busch _70 mauer:70:50 >24 ^50 dorn >28 ^50 dorn _100 ~100 _70 saeule:20 >32 saeule:20 >32 saeule:20 _80 rast _40 lehne:44 >22 rose _75
      dorn _52 stein _65 bruch:20 >40 bruch:20 >40 geier >34 bruch:20 ~136 _70 kerze _60 lehne:24 _56 kerze _65 balken:60 >30 dorn ~60 _65 mauer:20:48 >32 mauer:20:96 >30 lehne:26
      _110 zeit:morgen saeule:22 _58 dorn _52 lehne:24 _58 ~54 _60 stein _62 skorpion _56 ~102 >51 ^150 rose _75 dorn _52 kerze _60 saeule:20 _95 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Gegenwind', region: 'sturm', time: 'tag', v: 474,
    map: `_210 dorn _75 tipp:wind _70 wind:160:78 >50 dorn >60 roller _170 dorn _65 kerze _75 wind:180:124 >40 roller >60 busch _190 bogen:30 _70 roller _70 ~50 _75
      wind:120:76 >60 ^34 datteln:4:36:70 >2 ^120 rose _52 ~40 _70 stein _70 dorn _58 bogen:28 _65 wind:170:126 >40 kerze >62 kerze _170 roller >44 roller _120
      ~100 _70 bogen:40 >20 rose _70 skorpion _65 dorn _60 roller _70 wind:220:76 >40 dorn >56 bogen:26 >70 dorn _220 ~52 _65 geier _70 stein _65 kerze _65
      zeit:abend wind:200:128 >36 roller >55 bogen:24 >62 roller _200 busch _65 ~54 _60 dorn _52 roller _62 bogen:26 _60 skorpion >32 skorpion >12 ^160 rose _105
      kerze _60 stein _62 ~54 _60 dorn _52 dorn _95 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Staubteufel', region: 'sturm', time: 'abend', v: 490,
    map: `_210 roller _70 tipp:teufel _60 teufel >28 mauer:30:140 _130 dorn _60 _12 teufel _8 ~112 _80 bogen:28 _60 roller _65 teufel >46 ^255 rose _100 stein _62 dorn _56
      wind:150:125 >30 kerze >56 roller _150 ~54 _65 _10 teufel _8 >70 ^60 bruch:24 >44 bruch:24 ~150 _75 busch _62 bogen:26 _60 geier _62 kerze _64
      teufel >26 mauer:22:150 >30 mauer:22:90 _125 roller >40 roller _95 ~102 _70 stein _58 bogen:36 >18 rose _66 dorn _52 roller _62 rast _30
      wind:260:77 >40 dorn >54 roller >60 bogen:26 >66 kerze _250 _10 teufel _8 >66 ^40 geier >44 bruch:24 ~160 _72 zeit:nacht skorpion _60 kerze _60 ~54 _60 roller _60
      dorn _52 bogen:26 _58 teufel >28 mauer:18:150 >34 ^250 rose _105 stein _58 busch _62 ~56 _60 roller _58 dorn _52 kerze _95 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Laternengasse', region: 'markt', time: 'abend', v: 505,
    map: `_210 kiste:22:40 _80 laternen:28 _65 krug >14 krug >14 krug _80 tipp:markise _60 kiste:14:40 >22 markise:22 >46 ^150 datteln:4:40 _125 melone _68 kiste:18:40 _65 laternen:26 _62 melone _68
      kiste:16:44 >28 ^92 dach:60 >30 ^92 dorn >24 ^130 rose _130 dorn _55 laternen:26 _60 melone >34 melone _95 ~54 _62 kiste:20:40 _58 krug >13 krug _62 laternen:30 _62
      kiste:14:44 >22 markise:20 >46 ^110 dach:40 _130 dorn _52 melone _62 laternen:42 >21 rose _72 kiste:16:44 _54 dorn _54 melone _66 ~104 _70 zeit:nacht
      laternen:24 _54 kiste:16:44 _58 laternen:24 _60 krug >12 krug >12 krug _66 melone _56 kerze _62 kiste:16:44 >24 markise:20 >44 markise:20 >36 ^240 rose _160
      dorn _52 laternen:24 _56 melone >30 melone >30 melone _110 kiste:14:44 _54 laternen:26 _56 dorn _52 dorn _95 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Über den Dächern', region: 'markt', time: 'nacht', v: 525,
    map: `_210 kiste:16:46 >30 ^96 dach:70 >86 ^120 dach:50 >66 ^150 dach:40 >10 ^175 datteln:4:30 _200 laternen:26 _58 melone _60 kiste:16:44 _54 dorn _55 ~56 _60
      kiste:14:44 >22 markise:20 >50 ^170 dach:44 >20 ^170 krug >46 ^130 dach:50 >26 ^130 dorn >22 ^180 rose _215 laternen:26 _55 melone >30 melone _84 kerze _58 laternen:24 _56
      bruch:20 >38 ^40 bruch:20 >38 ^80 bruch:20 >40 ^110 dach:50 >66 ^60 dach:40 ~205 _68 dorn _50 melone _58 laternen:38 >19 rose _62 kiste:16:44 _52 kiste:16:44 _60 rast _30
      ~106 _64 melone _54 laternen:24 _54 kerze _58 kiste:14:44 >22 markise:18 >46 markise:18 >46 markise:18 >48 ^100 dach:40 _220 krug >12 krug >12 krug _60 dorn _52
      steg:120 >30 dorn >44 laternen:22 ~120 _62 melone >28 melone >28 ^66 melone >14 ^170 rose _120 zeit:morgen laternen:24 _52 kiste:14:44 _52 dorn _50 ~56 _58 melone _54 kerze _95
      datteln:6 _110 ziel _400`,
  },
  {
    name: 'Flucht vor dem Sturm', region: 'ruinen', time: 'abend', v: 548,
    map: `_200 saeule:20 _56 lehne:24 _54 stein _58 balken:55 >70 balken:50 ~124 _62 dorn _50 kerze _56 lehne:24 _54 ~56 _58 geier _56 mauer:18:48 >30 mauer:18:96 >28 lehne:22 >8 ^160 rose _100
      saeule:18 >29 saeule:18 >29 saeule:18 _76 bruch:18 >37 bruch:18 >37 bruch:18 >37 bruch:18 ~150 _62 skorpion _52 dorn _50 lehne:36 >18 rose _60 stein _56 ort:sturm:abend _120
      wind:220:126 >30 roller >48 dorn >46 bogen:22 >56 kerze _215 _10 teufel _8 ~118 _66 roller _54 dorn _50 bogen:24 _54 stein _56 ~56 _56 rast _30 wind:240:76 >36 dorn >46 roller >50 dorn >46 bogen:24 _235
      teufel >26 mauer:16:155 >28 mauer:18:80 _108 kerze _56 roller >36 roller _84 ~108 _60 skorpion >28 skorpion >28 ^66 skorpion >14 ^170 rose _118 bogen:24 _52 dorn _48 busch _56
      wind:200:130 >30 roller >46 kerze >48 roller _195 ~57 _56 stein _54 bogen:24 _52 dorn _48 kerze _54 ~57 _90 datteln:6 _110 ziel _400`,
  },
  {
    name: 'Heimweg', region: 'duenen', time: 'nacht', v: 572,
    map: `_200 dorn _50 skorpion _54 kerze _56 h50:50 _30 dorn _50 bogen:24 _54 h0:50 _30 roller >36 roller _78 ~57 _58 bogen:36 >18 rose _56 busch _110
      ort:schlucht:nacht _100 bruch:18 >36 bruch:18 >36 bruch:18 ~112 _58 geier _52 stein _54 ~57 _54 >20 auf:80:170 >110 ^60 bruch:20 >44 geier ~185 _62 dorn _48 steg:100 >28 dorn >40 dorn ~100 _110
      ort:oase:nacht _100 >32 blatt:14 >35 blatt:14 >35 libelle >34 blatt:14 w136 _58 ast:24 _50 kerze _54 _10 feder _8 >62 libelle w112 _62 >20 ^66 libelle >30 ^88 libelle >14 ^170 rose >20 libelle _130 rast _30
      ort:ruinen:nacht _100 lehne:22 _50 saeule:18 >28 saeule:18 _70 balken:46 >62 bruch:18 >36 bruch:18 ~130 _58 mauer:16:48 >29 mauer:16:96 >26 lehne:20 _90 stein _52 dorn _48 lehne:22 _110
      ort:sturm:nacht _90 wind:230:126 >26 roller >44 kerze >46 bogen:20 >50 roller _220 _8 teufel _8 >64 ^40 geier ~124 _62 bogen:24 _50 dorn _46 stein _110
      ort:markt:morgen _100 kiste:14:44 >22 markise:17 >44 markise:17 >46 ^110 dach:36 >18 ^175 rose _165 melone >27 melone _78 laternen:24 _50 kiste:14:44 _50 laternen:22 _52 krug >11 krug >11 krug _56 ~110 _58
      dorn _46 kerze _52 laternen:22 _50 melone _50 ~57 _54 dorn _46 dorn _95 datteln:8 _110 ziel _400`,
  },
];

export function buildStage(index, level = 'mittel') {
  const stage = STAGES[index];
  const v = stage.v * LEVELS[level].k;
  const w = createWorld(() => v);
  w.scenes.push({ x: -1e9, region: stage.region, time: stage.time });
  const b = createBuilder(w);
  b.span('g', 4000);
  b.write(stage.map);
  return w;
}

/* ---- Endless: patterns by region. First number: from which tier on (0 to 4). ---- */

export const PATTERNS = {
  duenen: [
    [0, '_40 dorn <25 ^30 datteln:5:50:95 _60'],
    [0, '_40 dorn _95 dorn _60'],
    [0, 'h40:70 _40 dorn _70 h0:70'],
    [0, '_40 busch <25 ^30 datteln:5:50:95 _65'],
    [0, '_40 bogen:30 datteln:4:36 _85'],
    [1, '_40 kerze _75 dorn _60'],
    [1, '_45 skorpion _70 dorn _60'],
    [1, '_50 roller _85 bogen:28 _75'],
    [1, 'h55:60 _30 skorpion _45 h0:80 datteln:5:50 _30'],
    [2, '_40 dorn _62 bogen:28 _66 dorn _55'],
    [2, '_45 skorpion >34 skorpion >34 skorpion >10 ^150 rose _130'],
    [2, '_45 roller >46 roller _105'],
    [2, 'h45:50 _30 kerze _62 bogen:26 _62 h0:50'],
    [3, '_40 dorn _52 dorn _52 kerze _55'],
    [3, '_40 busch _56 bogen:26 _56 kerze _55'],
    [3, '_40 kerze ^170 rose _58 roller _56 dorn _55'],
    [4, '_40 dorn _46 kerze _50 bogen:24 _50 skorpion _46 dorn _50'],
    [4, '_40 roller >38 roller >44 kerze _130'],
  ],
  schlucht: [
    [0, '_35 ^34 datteln:4:36:70 ~38 _60'],
    [0, '_35 ~36:36 _60 ~36:0 _60'],
    [0, '_35 datteln:6:80 steg:110 ~110 _60'],
    [0, '_40 stein _80'],
    [1, '_35 ~44 _65 dorn _60'],
    [1, '_40 geier _75 ~44 _60'],
    [1, '_35 bruch:26 >46 bruch:26 ~94 _65'],
    [1, '_35 ^60 >6 datteln:6:70:90 ~84 _65'],
    [2, '_30 >20 auf:120:170 >20 ^110 datteln:6:100:60 ~150 _75'],
    [2, '_35 steg:120 >34 dorn >46 geier ~120 _65'],
    [2, '_35 ~40:40 _48 ~40:80 _30 ^175 rose _30 ~48:0 _60'],
    [2, '_40 stein _62 ~48 _60'],
    [3, '_35 bruch:20 >40 ^40 bruch:20 >40 ^80 bruch:20 >10 ^150 rose ~132 _65'],
    [3, '_35 ~54 _52 bogen:26 _52 ~54 _55'],
    [3, '_30 >20 auf:80:170 >110 ^60 bruch:24 >40 geier ~190 _65'],
    [4, '_35 bruch:17 >36 bruch:17 >36 bruch:17 >36 bruch:17 ~146 _60'],
    [4, '_35 ~57 _48 dorn _48 ~57 _48 stein _55'],
    [4, '_35 steg:120 >26 dorn >42 dorn >36 geier ~120 _60'],
  ],
  oase: [
    [0, '_35 w40 _65'],
    [0, '_35 >36 blatt:18 w72 _65'],
    [0, '_40 dorn _80 ast:30 _70'],
    [0, '_40 feder ^90 >10 datteln:6:60:110 _115'],
    [1, '_35 >34 blatt:18 >36 blatt:18 w106 _65'],
    [1, '_40 libelle _75 dorn _60'],
    [1, '_30 feder _8 w105 _75'],
    [1, '_40 feder >24 mauer:28:110 >12 ^150 datteln:3:20 _115'],
    [2, '_35 >33 blatt:16 >36 ^40 libelle >34 blatt:16 w104 _65'],
    [2, '_40 ast:30 _62 kerze _60'],
    [2, '_35 w50 _55 dorn _55 w50 _60'],
    [2, '_40 feder >45 ^240 rose _110'],
    [3, '_35 >33 blatt:16 >36 blatt:16 >36 blatt:16 >36 blatt:16 >4 ^115 rose w178 _65'],
    [3, '_40 libelle >34 ^40 libelle >34 ^60 libelle >14 ^160 rose _125'],
    [3, '_35 w98 _56 ast:26 _55 dorn _55'],
    [4, '_35 >30 libelle >38 ^50 libelle >36 blatt:15 w138 _62'],
    [4, '_35 dorn _46 ast:24 _48 w56 _50 kerze _55'],
  ],
  ruinen: [
    [0, '_45 saeule:28 _85'],
    [0, '_45 lehne:26 datteln:4:30 _80'],
    [0, '_35 balken:75 ~75 _65'],
    [1, '_40 mauer:26:44 >12 ^90 datteln:3:20 _70 dorn _60'],
    [1, '_40 krug >18 krug >18 krug _85'],
    [1, '_40 saeule:24 _62 lehne:26 _70'],
    [2, '_40 mauer:22:46 >33 mauer:22:88 >33 mauer:26:125 >12 ^180 rose _115'],
    [2, '_40 lehne:26 _58 dorn _54 saeule:22 _65'],
    [2, '_35 balken:55 >72 balken:50 ~124 _65'],
    [2, '_40 skorpion _58 saeule:22 _62'],
    [3, '_40 saeule:20 >31 saeule:20 >31 saeule:20 _80'],
    [3, '_40 mauer:70:48 >24 ^48 dorn >28 ^48 dorn _100'],
    [3, '_40 stein _58 lehne:24 _54 kerze _58'],
    [4, '_35 balken:46 >62 bruch:18 >37 bruch:18 >37 bruch:18 ~166 _60'],
    [4, '_40 mauer:18:48 >30 mauer:18:96 >28 lehne:22 >8 ^170 rose _95'],
    [4, '_40 lehne:22 _50 saeule:18 _50 lehne:22 _50 dorn _52'],
  ],
  sturm: [
    [0, '_45 roller _80'],
    [0, '_35 wind:130:124 >50 dorn _135'],
    [1, '_35 wind:140:78 >45 dorn >55 dorn _150'],
    [1, '_40 teufel >28 mauer:28:140 >10 ^185 datteln:3:20 _110'],
    [1, '_40 roller _72 bogen:28 _72'],
    [2, '_30 teufel _8 ~112 _75'],
    [2, '_35 wind:170:126 >36 roller >55 kerze _160'],
    [2, '_40 roller >42 roller _62 dorn _80'],
    [2, '_40 teufel >46 ^255 rose _100'],
    [3, '_35 wind:200:77 >36 dorn >50 roller >54 bogen:26 _200'],
    [3, '_40 stein _56 roller _56 ~54 _58'],
    [3, '_40 teufel >26 mauer:20:150 >29 mauer:20:88 _108'],
    [4, '_35 wind:210:130 >28 roller >46 bogen:22 >52 kerze _200'],
    [4, '_30 teufel _8 >68 ^50 bruch:20 >42 bruch:20 ~140 _62'],
    [4, '_40 kerze _48 roller _50 bogen:24 _48 dorn _50'],
  ],
  markt: [
    [0, '_40 kiste:22:40 _75'],
    [0, '_40 laternen:28 datteln:4:36 _80'],
    [0, '_40 krug >15 krug >15 krug _80'],
    [1, '_45 melone _66 kiste:18:42 _66'],
    [1, '_40 kiste:14:44 >22 markise:22 >46 ^150 datteln:4:40 _120'],
    [1, '_40 kiste:16:44 >28 ^92 dach:60 >16 ^118 datteln:4:36 _115'],
    [2, '_40 laternen:26 _58 dorn _54 laternen:26 _66'],
    [2, '_45 melone >33 melone >33 melone >12 ^150 rose _125'],
    [2, '_40 kiste:16:46 >30 ^96 dach:46 >62 ^130 dach:40 >20 ^195 rose _150'],
    [3, '_40 kiste:14:44 _52 laternen:24 _54 melone _62'],
    [3, '_40 kiste:14:44 >22 markise:18 >46 markise:18 >36 ^240 rose _155'],
    [3, '_35 steg:110 >30 dorn >42 laternen:22 ~110 _62'],
    [4, '_40 melone >28 melone _52 laternen:22 _50 kerze _54'],
    [4, '_40 dorn _46 kiste:14:44 _48 laternen:22 _50 krug >11 krug _54'],
    [4, '_35 bruch:18 >37 ^40 bruch:18 >37 ^80 bruch:18 >39 ^110 dach:40 ~170 _70'],
  ],
};

const TOUR = [
  ['duenen', 'morgen'], ['schlucht', 'tag'], ['oase', 'tag'], ['ruinen', 'abend'], ['sturm', 'abend'], ['markt', 'nacht'],
  ['duenen', 'nacht'], ['oase', 'morgen'], ['schlucht', 'abend'], ['sturm', 'tag'], ['ruinen', 'nacht'], ['markt', 'abend'],
];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const endlessSpeed = (level) => {
  const { v0, v1 } = LEVELS[level];
  return (x) => v1 - (v1 - v0) * Math.exp(-Math.max(0, x) / 38000);
};

/** Endless course. extend(x) writes patterns until the course reaches x; trim(x) forgets what is far behind. */
export function createEndless(level, seed, { speedAt = endlessSpeed(level), tier: fixedTier = null } = {}) {
  const w = createWorld(speedAt);
  const b = createBuilder(w);
  const random = rng(seed);
  b.span('g', 4000);
  w.scenes.push({ x: -1e9, region: TOUR[0][0], time: TOUR[0][1] });
  b.write('_170');
  const head = { leicht: 0, mittel: 0.4, schwer: 1.1 }[level];
  let leg = 0;
  let count = 0;
  let recent = [];

  w.extend = (until) => {
    while (w.end < until) {
      const minutes = w.end / 26000; // about one minute of running
      const tier = fixedTier ?? Math.min(4, head + minutes * 1.35);
      const pool = PATTERNS[TOUR[leg % TOUR.length][0]];
      let options = pool.filter(([t, text]) => t <= tier + 0.35 && !recent.includes(text));
      // The simplest patterns fade out as it gets harder.
      const hard = options.filter(([t]) => t >= tier - 2.2);
      if (hard.length >= 3) options = hard;
      const text = options[Math.floor(random() * options.length)][1];
      recent = [text, ...recent].slice(0, 3);
      b.write(`_${Math.round(48 - tier * 10 + random() * 10)}`);
      b.write(text);
      count += 1;
      if (count >= 9 + Math.floor(random() * 3)) {
        count = 0;
        leg += 1;
        recent = [];
        const [region, time] = TOUR[leg % TOUR.length];
        b.write(`_70 ort:${region}:${time} _30 datteln:8:90 _120`);
      }
    }
  };
  w.trim = (x) => {
    const spans = w.spans.findIndex((s) => s.b > x);
    if (spans > 60) w.spans.splice(0, spans - 1);
  };
  w.extend(9000);
  return w;
}

export { levelAt };
