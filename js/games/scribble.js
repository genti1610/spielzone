// Kritzelraten: draw-and-guess party game. Online rooms are host-authoritative over `net`;
// without `net` the same engine runs as pass-and-play on one device.
import { isTouch } from './engine.js';

/* ---------------------------------------------------------------- words */

const WORD_TEXT = `
Hund Katze Maus Pferd Kuh Schwein Schaf Ziege Huhn Hahn Ente Gans Hase Igel Fuchs Wolf Bär Löwe Tiger Elefant
Giraffe Zebra Affe Krokodil Schlange Schildkröte Frosch Kröte Fisch Hai Wal Delfin Qualle Krake Krebs Hummer
Seestern Seepferdchen Muschel Schnecke Wurm Raupe Schmetterling Biene Wespe Hummel Fliege Mücke Ameise Spinne
Marienkäfer Libelle Eule Adler Papagei Pinguin Flamingo Storch Schwan Pfau Taube Rabe Specht Möwe Fledermaus
Eichhörnchen Maulwurf Hamster Meerschweinchen Kaninchen Känguru Koala Panda Nashorn Nilpferd Kamel Lama Esel
Hirsch Reh Wildschwein Dachs Biber Otter Robbe Walross Eisbär Leopard Gorilla Faultier Chamäleon Eidechse
Dinosaurier Drache Einhorn
Apfel Birne Banane Orange Zitrone Erdbeere Kirsche Himbeere Blaubeere Weintraube Ananas Melone Pfirsich Pflaume
Kiwi Mango Kokosnuss Tomate Gurke Karotte Kartoffel Zwiebel Knoblauch Paprika Brokkoli Blumenkohl Salat Kürbis
Mais Erbse Bohne Spargel Radieschen Pilz Nuss Brot Brötchen Brezel Kuchen Torte Keks Muffin Waffel Pfannkuchen
Eis Schokolade Bonbon Lutscher Pizza Nudeln Spaghetti Suppe Burger Pommes Würstchen Käse Butter Ei Spiegelei
Honig Marmelade Joghurt Milch Saft Kaffee Tee Kakao Limonade Popcorn Sandwich Sushi Knödel Schnitzel Lebkuchen
Haus Wohnung Schloss Burg Turm Leuchtturm Kirche Schule Bahnhof Flughafen Krankenhaus Zelt Iglu Hütte Baumhaus
Bauernhof Scheune Windmühle Brücke Tunnel Straße Ampel Zaun Tor Tür Fenster Dach Schornstein Treppe Aufzug
Balkon Garten Spielplatz Brunnen Denkmal Pyramide Wolkenkratzer Fabrik Supermarkt Bäckerei Museum Zirkus Zoo
Stadion Schwimmbad
Tisch Stuhl Sofa Sessel Bett Schrank Regal Kommode Spiegel Teppich Vorhang Lampe Kerze Uhr Wecker Bild Vase
Kissen Decke Matratze Hängematte Schaukelstuhl Badewanne Dusche Toilette Waschbecken Zahnbürste Zahnpasta
Seife Handtuch Kamm Bürste Föhn Waschmaschine Kühlschrank Herd Backofen Mikrowelle Toaster Mixer Wasserkocher
Topf Pfanne Teller Tasse Glas Flasche Schüssel Löffel Gabel Messer Nudelholz Schneebesen Kelle Korb Eimer Besen
Staubsauger Mülleimer Schlüssel Briefkasten
Buch Heft Stift Bleistift Füller Pinsel Lineal Schere Kleber Radiergummi Anspitzer Ranzen Rucksack Koffer
Tasche Brief Briefmarke Zeitung Kalender Globus Landkarte Kompass Lupe Fernglas Mikroskop Teleskop Magnet
Batterie Glühbirne Steckdose Kabel Computer Tastatur Bildschirm Drucker Handy Telefon Fernseher Radio Kamera
Kopfhörer Lautsprecher Mikrofon Fernbedienung Taschenlampe Taschenrechner
Hammer Säge Nagel Schraube Schraubenzieher Zange Bohrer Axt Schaufel Spaten Harke Leiter Schubkarre Gießkanne
Rasenmäher Feile Maßband Pinzette Angel Netz Seil Kette Schloßgeist
Hose Jeans Rock Kleid Hemd Pullover Jacke Mantel Anzug Schlafanzug Socke Strumpf Schuh Stiefel Sandale
Hausschuh Hut Mütze Helm Krone Schal Handschuh Gürtel Krawatte Fliegenpilz Brille Sonnenbrille Ring Halskette
Armband Ohrring Regenschirm Geldbeutel Knopf Reißverschluss Badehose Schürze
Auto Bus Lastwagen Traktor Bagger Kran Feuerwehrauto Krankenwagen Polizeiauto Müllauto Taxi Rennwagen Fahrrad
Tandem Motorrad Roller Skateboard Rollschuh Schlittschuh Schlitten Kutsche Zug Lokomotive Straßenbahn Seilbahn
Schiff Segelboot Ruderboot Kanu Floß U-Boot Flugzeug Hubschrauber Heißluftballon Zeppelin Rakete Raumschiff
Satellit Fallschirm Anker Lenkrad Reifen Tankstelle
Sonne Mond Stern Sternschnuppe Komet Planet Erde Himmel Wolke Regen Regenbogen Schnee Schneeflocke Schneemann
Blitz Gewitter Sturm Tornado Nebel Eiszapfen Berg Vulkan Tal Höhle Wüste Oase Insel Strand Meer Welle See
Fluss Bach Wasserfall Teich Wald Wiese Feld Baum Tanne Palme Kaktus Busch Blume Rose Tulpe Sonnenblume
Gänseblümchen Kleeblatt Blatt Ast Wurzel Baumstumpf Stein Feuer Lagerfeuer Rauch
Auge Nase Mund Ohr Zahn Zunge Lippe Bart Schnurrbart Haare Zopf Kopf Hals Schulter Arm Ellenbogen Hand
Finger Daumen Faust Bein Knie Fuß Zeh Herz Gehirn Knochen Skelett Fußabdruck
Arzt Zahnarzt Koch Bäcker Maler Gärtner Bauer Pilot Kapitän Taucher Astronaut Feuerwehrmann Polizist Lehrer
Friseur Postbote Richter Zauberer Clown Jongleur König Königin Prinzessin Ritter Pirat Cowboy Indianer Ninja
Roboter Hexe Fee Zwerg Riese Meerjungfrau Vampir Gespenst Mumie Außerirdischer Superheld Weihnachtsmann
Osterhase Engel Baby
Ball Fußball Basketball Tennisschläger Tischtennis Golf Bowling Boxhandschuh Ski Snowboard Surfbrett Tauchen
Schwimmen Angeln Reiten Klettern Turnen Tanzen Singen Lesen Schreiben Malen Kochen Backen Schlafen Lachen
Weinen Niesen Gähnen Springen Rennen Winken Klatschen Jonglieren Zelten Wandern Segeln Rutschen Schaukeln
Schach Würfel Spielkarte Puzzle Drachenfliegen Kreisel Jojo Murmel Puppe Teddybär Bauklotz Seifenblase
Luftballon Geschenk Kerzenständer Feuerwerk Maske Pokal Medaille Fahne Zielscheibe Trampolin Karussell
Riesenrad Achterbahn Schaukel Rutsche Sandburg Sandkasten
Gitarre Geige Klavier Trommel Trompete Flöte Harfe Saxofon Akkordeon Xylofon Glocke Triangel Note Schallplatte
Schatz Schatzkarte Schwert Schild Pfeil Bogen Zauberstab Zaubertrank Kristallkugel Sanduhr Kanone Fackel
Thron Kessel Spinnennetz Vogelnest Vogelscheuche Hundehütte Katzenklo Aquarium Käfig Sattel Hufeisen
Schultüte Osterei Adventskranz Weihnachtsbaum Laterne Geburtstag Hochzeit Picknick Urlaub Zahnlücke
Sonnenuntergang Briefträger Fahrkarte Wegweiser Parkbank Hydrant Kaugummi Strohhalm Essstäbchen Thermometer
Spritze Pflaster Verband Rollstuhl Krücke Waage Münze Geldschein Sparschwein Einkaufswagen Kinderwagen
`;

// A few entries are fine in real life but poor to draw or oddly spelled; drop them here.
const SKIP = new Set(['Schloßgeist']);
export const WORDS = [...new Set(WORD_TEXT.split(/\s+/).filter((w) => w && !SKIP.has(w)))];

/* ---------------------------------------------------------------- constants */

const LW = 800;
const LH = 600;
const RES = 1.25; // backing store is identical on every device so fills match
const PAPER = 1;
const COLORS = [
  ['#1d1e24', 'Schwarz'], ['#fbfaf6', 'Weiß'], ['#8b9099', 'Grau'], ['#cfd2d8', 'Hellgrau'],
  ['#dc3f45', 'Rot'], ['#ee862b', 'Orange'], ['#f5d03b', 'Gelb'], ['#90cc47', 'Hellgrün'],
  ['#2b9357', 'Grün'], ['#2fb5ab', 'Türkis'], ['#63c3ee', 'Hellblau'], ['#3560d0', 'Blau'],
  ['#7a53cf', 'Violett'], ['#e76ca9', 'Rosa'], ['#f2c6a0', 'Hautfarbe'], ['#86572f', 'Braun'],
];
const SIZES = [4, 10, 20, 40];
const ROUND_CHOICES = [1, 2, 3, 4, 5, 6];
const TIME_CHOICES = [40, 60, 80, 100, 120];
const PICK_MS = 15000;
const REVEAL_MS = 6000;
const GRACE_MS = 5000;
const MAX_POINTS = 24000;
const MAX_OPS = 1500;
const MAX_FILLS = 80;
const CHUNK = 24000;
const SAY_MAX = 60;
const STORE = 'spielzone_kritzel';

const ICONS = {
  brush: '<path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 7l3 3"/>',
  eraser: '<path d="M8 20h12"/><path d="M5 17l-1.5-1.5a1.8 1.8 0 0 1 0-2.6L12.9 3.5a1.8 1.8 0 0 1 2.6 0l5 5a1.8 1.8 0 0 1 0 2.6L12 20H8z"/><path d="M9 7.5l7.5 7.5"/>',
  fill: '<path d="M5 11l7-7 7 7-7 7a1.8 1.8 0 0 1-2.6 0L5 13.6a1.8 1.8 0 0 1 0-2.6z"/><path d="M5 12h13"/><path d="M20 16s1.6 2 1.6 3.1a1.6 1.6 0 0 1-3.2 0C18.4 18 20 16 20 16z"/>',
  undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  send: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
};

/* ---------------------------------------------------------------- pure helpers */

const now = () => performance.now();
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const letterCount = (w) => [...w].filter((c) => /[\p{L}\p{N}]/u.test(c)).length;

function norm(s) {
  return String(s)
    .normalize('NFC')
    .toLocaleLowerCase('de')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[^a-z0-9\p{Script=Greek}\p{Script=Cyrillic}]/gu, '');
}

// Edit distance with adjacent transpositions.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** 'hit' | 'close' | 'miss'. Only 'miss' may ever be shown to other guessers. */
export function judge(guess, word) {
  const w = norm(word);
  const g = norm(guess);
  if (!w || !g) return 'miss';
  const bare = norm(String(guess).trim().replace(/^(der|die|das|ein|eine|einen)\s+/i, ''));
  if (g === w || bare === w) return 'hit';
  const tokens = String(guess).split(/[^\p{L}\p{N}]+/u).map(norm);
  if (tokens.includes(w) || (w.length >= 4 && g.includes(w))) return 'close';
  // Spaced out ("H u n d") or split up: the joined form was compared above.
  const d = distance(bare, w);
  if ((w.length >= 3 && d <= 1) || (w.length >= 8 && d <= 2)) return 'close';
  if (bare.length >= 4 && w.includes(bare) && bare.length >= w.length * 0.7) return 'close';
  return 'miss';
}

export function parseCustom(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || '').split(/[,;\n]+/)) {
    const word = raw.trim().replace(/\s+/g, ' ');
    if (!/^[\p{L}\p{N}][\p{L}\p{N} '\-]{1,29}$/u.test(word)) continue;
    const key = norm(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= 300) break;
  }
  return out;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/* ---------------------------------------------------------------- board (canvas + op log) */

// Events: ['b',color,width,x,y] ['p',x,y,...] ['f',color,x,y] ['c'] ['u']
function createBoard(canvas) {
  canvas.width = LW * RES;
  canvas.height = LH * RES;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let ops = [];
  let points = 0;
  let fills = 0;

  function wipe() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS[PAPER][0];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function segment(op, x0, y0, x1, y1) {
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.strokeStyle = ctx.fillStyle = COLORS[op.c][0];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = op.w;
    ctx.beginPath();
    if (x0 === x1 && y0 === y1) {
      ctx.arc(x0, y0, op.w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  function flood(op) {
    const W = canvas.width;
    const H = canvas.height;
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const sx = Math.min(W - 1, Math.floor(op.x * RES));
    const sy = Math.min(H - 1, Math.floor(op.y * RES));
    const hex = COLORS[op.c][0];
    const fr = parseInt(hex.slice(1, 3), 16);
    const fg = parseInt(hex.slice(3, 5), 16);
    const fb = parseInt(hex.slice(5, 7), 16);
    const s = (sy * W + sx) * 4;
    const tr = d[s];
    const tg = d[s + 1];
    const tb = d[s + 2];
    if (Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 6) return;
    const mark = new Uint8Array(W * H);
    const match = (p) => {
      const i = p * 4;
      return Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) <= 96;
    };
    const paint = (p) => {
      const i = p * 4;
      d[i] = fr;
      d[i + 1] = fg;
      d[i + 2] = fb;
      d[i + 3] = 255;
    };
    const stack = [sy * W + sx];
    const edge = [];
    while (stack.length) {
      let p = stack.pop();
      if (mark[p]) continue;
      const row = p - (p % W);
      while (p > row && !mark[p - 1] && match(p - 1)) p--;
      if (p > row) edge.push(p - 1);
      let up = false;
      let down = false;
      for (; p < row + W && !mark[p] && match(p); p++) {
        mark[p] = 1;
        paint(p);
        if (p >= W) {
          const q = p - W;
          const ok = !mark[q] && match(q);
          if (ok && !up) stack.push(q);
          else if (!ok && !mark[q]) edge.push(q);
          up = ok;
        }
        if (p < W * (H - 1)) {
          const q = p + W;
          const ok = !mark[q] && match(q);
          if (ok && !down) stack.push(q);
          else if (!ok && !mark[q]) edge.push(q);
          down = ok;
        }
      }
      if (p < row + W && !mark[p]) edge.push(p);
    }
    // Grow by one pixel to swallow the anti-aliased rim around lines.
    for (const p of edge) if (!mark[p]) paint(p);
    ctx.putImageData(img, 0, 0);
  }

  function render(op) {
    if (op.t === 'c') wipe();
    else if (op.t === 'f') flood(op);
    else {
      const p = op.p;
      segment(op, p[0], p[1], p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) segment(op, p[i - 2], p[i - 1], p[i], p[i + 1]);
    }
  }

  function recount() {
    points = 0;
    fills = 0;
    for (const op of ops) {
      if (op.t === 's') points += op.p.length / 2;
      else if (op.t === 'f') fills++;
    }
  }

  function redraw() {
    wipe();
    // Nothing before the latest clear can be visible.
    let from = 0;
    for (let i = ops.length - 1; i >= 0; i--) {
      if (ops[i].t === 'c') {
        from = i;
        break;
      }
    }
    for (let i = from; i < ops.length; i++) render(ops[i]);
  }

  const color = (v) => Number.isInteger(v) && v >= 0 && v < COLORS.length;

  /** Applies one event after validating it; returns false if it was rejected. */
  function apply(ev) {
    if (!Array.isArray(ev)) return false;
    const kind = ev[0];
    if (kind === 'b') {
      if (!color(ev[1]) || ops.length >= MAX_OPS || points >= MAX_POINTS) return false;
      const op = { t: 's', c: ev[1], w: clampInt(ev[2], 1, 80), p: [clampInt(ev[3], 0, LW), clampInt(ev[4], 0, LH)] };
      ops.push(op);
      points++;
      render(op);
      return true;
    }
    if (kind === 'p') {
      const op = ops[ops.length - 1];
      if (!op || op.t !== 's' || ev.length < 3 || ev.length > 801 || ev.length % 2 !== 1) return false;
      for (let i = 1; i < ev.length && points < MAX_POINTS; i += 2) {
        const x = clampInt(ev[i], 0, LW);
        const y = clampInt(ev[i + 1], 0, LH);
        const n = op.p.length;
        segment(op, op.p[n - 2], op.p[n - 1], x, y);
        op.p.push(x, y);
        points++;
      }
      return true;
    }
    if (kind === 'f') {
      if (!color(ev[1]) || ops.length >= MAX_OPS || fills >= MAX_FILLS) return false;
      const op = { t: 'f', c: ev[1], x: clampInt(ev[2], 0, LW), y: clampInt(ev[3], 0, LH) };
      ops.push(op);
      fills++;
      render(op);
      return true;
    }
    if (kind === 'c') {
      if (!ops.length || ops[ops.length - 1].t === 'c' || ops.length >= MAX_OPS) return false;
      ops.push({ t: 'c' });
      wipe();
      return true;
    }
    if (kind === 'u') {
      if (!ops.length) return false;
      ops.pop();
      recount();
      redraw();
      return true;
    }
    return false;
  }

  function load(list) {
    ops = [];
    for (const op of Array.isArray(list) ? list.slice(0, MAX_OPS) : []) {
      if (op?.t === 'c') ops.push({ t: 'c' });
      else if (op?.t === 'f' && color(op.c)) ops.push({ t: 'f', c: op.c, x: clampInt(op.x, 0, LW), y: clampInt(op.y, 0, LH) });
      else if (op?.t === 's' && color(op.c) && Array.isArray(op.p) && op.p.length >= 2) {
        const p = op.p.slice(0, op.p.length - (op.p.length % 2)).map((v, i) => clampInt(v, 0, i % 2 ? LH : LW));
        ops.push({ t: 's', c: op.c, w: clampInt(op.w, 1, 80), p });
      }
    }
    recount();
    redraw();
  }

  wipe();
  return {
    apply,
    load,
    reset() {
      ops = [];
      points = 0;
      fills = 0;
      wipe();
    },
    serialize: () => JSON.stringify(ops),
    /** Cheap fingerprint used to notice lost messages. */
    weight: () => ops.length + points,
    isBlank: () => !ops.length || ops[ops.length - 1].t === 'c',
  };
}

/* ---------------------------------------------------------------- styles */

const CSS = `
.kr-root{--kr-line:rgba(238,240,245,.08);--kr-line2:rgba(238,240,245,.15);position:relative;align-self:stretch;width:100%;height:100%;min-height:0;margin-bottom:auto;display:flex;flex-direction:column;gap:6px;color:#eef0f5;font:13px/18px var(--font,system-ui,sans-serif);text-align:left;overflow:hidden}
.kr-root [hidden]{display:none!important}
.kr-root *{box-sizing:border-box}
.kr-root button{font:inherit;font-weight:500;color:#eef0f5;background:#20232a;border:1px solid var(--kr-line);border-radius:8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 2px 0 #090a0d;min-height:40px;padding:0 12px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.kr-root button:active:not(:disabled){transform:translateY(2px);box-shadow:none}
@media (hover:hover){.kr-root button:hover:not(:disabled){background-color:#262a33;border-color:var(--kr-line2)}.kr-root button.kr-primary:hover:not(:disabled){background-color:#6bcbf3}}
.kr-root button:disabled{opacity:.4;cursor:default}
.kr-root button:focus-visible,.kr-root input:focus-visible,.kr-root textarea:focus-visible{outline:2px solid #56c2f0;outline-offset:2px}
.kr-root button.kr-primary{background:#56c2f0;border-color:#56c2f0;color:#07131a;font-weight:600;min-height:44px}
.kr-root button.kr-on{background:rgba(86,194,240,.14);border-color:rgba(86,194,240,.55);color:#56c2f0}
.kr-root input[type=text],.kr-root textarea{width:100%;min-width:0;font:16px/20px var(--font,system-ui,sans-serif);color:#eef0f5;background:#0b0c0e;border:1px solid var(--kr-line2);border-radius:8px;padding:9px 10px;box-shadow:inset 0 1px 2px rgba(0,0,0,.55);-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
.kr-root textarea{resize:none;touch-action:pan-y}
.kr-root ::placeholder{color:#7c8291}

.kr-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;min-height:48px;padding:4px 10px;background:#17191e;border:1px solid var(--kr-line);border-radius:12px;flex:none}
.kr-round{font-size:12px;color:#a1a6b3;white-space:nowrap}
.kr-time{font:600 18px/24px var(--mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;min-width:34px;text-align:right}
.kr-time.kr-low{color:#e5484d}
.kr-word{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;text-align:center}
.kr-note{font-size:11px;line-height:14px;color:#a1a6b3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kr-letters{display:flex;justify-content:center;align-items:flex-end;align-self:stretch;gap:3px;font-weight:600;font-size:18px;line-height:22px}
.kr-letters span{flex:0 1 14px;min-width:0;text-align:center;border-bottom:2px solid #a1a6b3;height:24px}
.kr-letters span.kr-gap{border:0;flex-basis:9px}
.kr-letters span.kr-punct{border:0}
.kr-letters.kr-long{font-size:13px;gap:2px}
.kr-letters.kr-long span{flex-basis:10px}
.kr-full{font-weight:600;font-size:18px;line-height:22px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kr-full.kr-good{color:#4cc38a}

.kr-main{flex:1;min-height:0;display:flex;flex-direction:column;gap:6px}
.kr-players{display:flex;gap:4px;flex:none;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;overscroll-behavior:contain;scrollbar-width:none;list-style:none;margin:0;padding:0}
.kr-player{display:flex;align-items:center;gap:6px;flex:none;max-width:170px;height:28px;padding:0 8px;background:#17191e;border:1px solid var(--kr-line);border-radius:8px;font-size:12px}
.kr-player .kr-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.kr-player .kr-pts{font-family:var(--mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;color:#a1a6b3;margin-left:auto}
.kr-player svg{flex:none;width:14px;height:14px}
.kr-player.kr-draws{border-color:rgba(86,194,240,.55);color:#56c2f0}
.kr-player.kr-got{border-color:rgba(76,195,138,.55);background:rgba(76,195,138,.12)}
.kr-player.kr-got svg{color:#4cc38a}
.kr-player.kr-away{opacity:.45}
.kr-player.kr-me .kr-name{font-weight:700}

.kr-board{position:relative;flex:0 1 75cqw;min-height:0;container-type:size;display:flex;align-items:center;justify-content:center}
.kr-root canvas.kr-canvas{width:min(100cqw,calc(100cqh * 4 / 3));height:auto;aspect-ratio:4/3;max-width:none;max-height:none;background:#fbfaf6;border:0;border-radius:10px;box-shadow:0 0 0 1px var(--kr-line2);touch-action:none;cursor:default}
.kr-root canvas.kr-canvas.kr-live{cursor:crosshair}
.kr-over{position:absolute;inset:0;display:flex;overflow:auto;touch-action:pan-y;overscroll-behavior:contain;background:rgba(8,9,12,.55);border-radius:10px;padding:8px}
.kr-sheet{margin:auto;width:min(320px,100%);display:flex;flex-direction:column;gap:8px;padding:14px;background:#17191e;border:1px solid var(--kr-line2);border-radius:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 16px 40px -12px rgba(0,0,0,.85);text-align:center}
.kr-sheet h3{margin:0;font-size:17px;line-height:22px;font-weight:600;overflow-wrap:anywhere}
.kr-sheet p{margin:0;font-size:12px;line-height:16px;color:#a1a6b3}
.kr-sheet .kr-choice{font-size:16px;overflow-wrap:anywhere}
.kr-gains{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;font-size:12px}
.kr-gains li{display:flex;justify-content:space-between;gap:8px}
.kr-gains li span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kr-gains li span:last-child{font-family:var(--mono,ui-monospace,monospace);color:#4cc38a}

.kr-tools{flex:none;display:flex;flex-direction:column;gap:6px}
.kr-colors{display:grid;grid-template-columns:repeat(8,1fr);gap:2px}
.kr-root .kr-colors button{min-height:40px;padding:4px;background:#17191e;box-shadow:none}
.kr-colors i{display:block;width:100%;height:100%;min-height:28px;border-radius:5px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
.kr-root .kr-colors button.kr-on{border-color:#eef0f5;background:#eef0f5}
.kr-row{display:flex;gap:2px}
.kr-row button{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center}
.kr-root .kr-row button{padding:0}
.kr-row svg{width:20px;height:20px}
.kr-row i{display:block;border-radius:50%;background:currentColor}

.kr-side{flex:1 1 0;min-height:56px;display:flex;flex-direction:column;gap:6px}
.kr-side.kr-typing{min-height:100px}
.kr-log{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;background:#0b0c0e;border:1px solid var(--kr-line);border-radius:8px;padding:4px 8px;font-size:13px;line-height:18px}
.kr-log p{margin:0;overflow-wrap:anywhere}
.kr-log b{font-weight:600;color:#a1a6b3}
.kr-log .kr-sys{color:#858b9a;font-size:12px}
.kr-log .kr-good{color:#4cc38a;font-weight:600}
.kr-log .kr-close{color:#eab238;font-weight:600}
.kr-log .kr-inner{color:#8fd9b6}
.kr-say{display:flex;gap:6px;flex:none}
.kr-root .kr-say button{flex:none;width:48px;padding:0;display:flex;align-items:center;justify-content:center}
.kr-say svg{width:20px;height:20px}
.kr-local{flex:1;min-height:0;overflow:auto;touch-action:pan-y;overscroll-behavior:contain;display:flex;flex-direction:column;gap:8px;padding-bottom:2px}
.kr-local p{margin:0;font-size:12px;color:#a1a6b3}
.kr-who{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px}
.kr-root .kr-who button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.kr-view{position:absolute;inset:0;z-index:2;display:flex;overflow:auto;touch-action:pan-y;overscroll-behavior:contain;background:#0b0c0e;padding:4px}
.kr-panel{margin:auto;width:min(440px,100%);display:flex;flex-direction:column;gap:12px;padding:16px;background:#17191e;border:1px solid var(--kr-line);border-radius:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 2px 0 #090a0d}
.kr-panel h2{margin:0;font-size:20px;line-height:26px;font-weight:600}
.kr-panel p{margin:0;color:#a1a6b3}
.kr-root .kr-panel>button.kr-primary:last-child{position:sticky;bottom:0;flex:none;box-shadow:0 0 0 4px #17191e}
.kr-squiggle{display:block;width:132px;height:10px;margin-top:2px;color:#56c2f0}
.kr-eyebrow{display:block;font-size:11px;line-height:14px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#858b9a;margin-bottom:4px}
.kr-seg{display:flex;gap:2px;padding:3px;background:#0b0c0e;border:1px solid var(--kr-line);border-radius:10px}
.kr-root .kr-seg button{flex:1;min-width:0;padding:0;background:transparent;border-color:transparent;box-shadow:none;color:#858b9a;min-height:40px;border-radius:6px}
.kr-root .kr-seg button.kr-on{background:#20232a;border-color:var(--kr-line2);color:#eef0f5}
.kr-check{display:flex;align-items:center;gap:8px;min-height:40px;color:#a1a6b3;cursor:pointer}
.kr-check input{width:20px;height:20px;margin:0;accent-color:#56c2f0}
.kr-names{display:flex;flex-direction:column;gap:6px}
.kr-nameline{display:flex;gap:6px}
.kr-root .kr-nameline button{flex:none;width:44px;padding:0}
.kr-rank{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.kr-rank li{display:flex;align-items:center;gap:10px;min-height:36px;padding:0 10px;background:#0b0c0e;border:1px solid var(--kr-line);border-radius:8px}
.kr-rank li.kr-first{border-color:rgba(86,194,240,.55);min-height:48px;font-size:16px}
.kr-rank .kr-pos{font-family:var(--mono,ui-monospace,monospace);color:#858b9a;width:18px}
.kr-rank .kr-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kr-rank .kr-pts{font-family:var(--mono,ui-monospace,monospace);font-weight:600}
.kr-invite{display:flex;align-items:center;justify-content:space-between;gap:8px}
.kr-invite strong{font:600 18px/24px var(--mono,ui-monospace,monospace);letter-spacing:.08em;-webkit-user-select:text;user-select:text}

.kr-root.kr-wide{gap:8px;max-width:1120px}
.kr-wide .kr-main{display:grid;grid-template-columns:minmax(150px,190px) minmax(0,1fr) minmax(210px,280px);grid-template-rows:minmax(0,1fr) auto;gap:8px}
.kr-wide .kr-players{grid-column:1;grid-row:1/3;flex-direction:column;overflow-x:hidden;overflow-y:auto;touch-action:pan-y}
.kr-wide .kr-player{max-width:none;height:34px}
.kr-wide .kr-board{grid-column:2;grid-row:1}
.kr-wide .kr-tools{grid-column:2;grid-row:2;flex-direction:row;justify-content:center;align-items:center;gap:10px}
.kr-wide .kr-colors{grid-template-columns:repeat(8,26px);gap:2px}
.kr-wide.kr-root .kr-colors button{min-height:24px;height:26px;padding:2px;border-radius:6px}
.kr-wide .kr-colors i{min-height:0}
.kr-wide .kr-row{flex:0 1 340px}
.kr-wide .kr-side{grid-column:3;grid-row:1/3;min-height:0}
@media (pointer:coarse){.kr-wide.kr-root .kr-colors button{height:32px}.kr-wide .kr-colors{grid-template-columns:repeat(8,minmax(0,26px))}}
@container (max-width:900px){.kr-wide .kr-main{grid-template-columns:minmax(0,130px) minmax(0,1fr) minmax(0,220px)}.kr-wide .kr-tools{flex-direction:column;gap:4px}.kr-wide .kr-row{flex:none;width:100%}}
@container (max-height:420px){.kr-wide .kr-top{min-height:36px;padding:1px 8px}.kr-wide.kr-root .kr-row button{min-height:34px}.kr-wide.kr-root .kr-colors button{height:22px;min-height:22px}}

.kr-root.kr-kb{gap:4px}
.kr-kb .kr-top{min-height:38px;padding:1px 8px}
.kr-kb .kr-main{gap:4px}
.kr-kb:not(.kr-wide) .kr-players{display:none}
.kr-kb .kr-side{gap:4px}
.kr-kb .kr-note{display:none}
.kr-kb .kr-letters span{height:22px}
.kr-root.kr-wide.kr-kb .kr-main{grid-template-columns:minmax(0,1fr) minmax(200px,300px)}
.kr-wide.kr-kb .kr-players{display:none}
.kr-wide.kr-kb .kr-board{grid-column:1}
.kr-wide.kr-kb .kr-side{grid-column:2}
.kr-wide.kr-kb .kr-side.kr-typing{min-height:0}
.kr-wide.kr-kb .kr-log{min-height:0}

/* Phone held sideways while drawing: colours left of the canvas, tool keys right of it. */
.kr-root.kr-flat.kr-drawing .kr-main{grid-template-columns:auto minmax(0,1fr) auto minmax(0,200px);grid-template-rows:minmax(0,1fr)}
.kr-flat.kr-drawing .kr-players{display:none}
.kr-flat.kr-drawing .kr-tools{display:contents}
.kr-root.kr-flat.kr-drawing .kr-colors{grid-column:1;grid-row:1;align-self:center;grid-template-columns:repeat(4,40px);grid-auto-rows:40px}
.kr-root.kr-flat.kr-drawing .kr-colors button{height:40px;min-height:40px}
.kr-flat.kr-drawing .kr-board{grid-column:2;grid-row:1}
.kr-root.kr-flat.kr-drawing .kr-row{grid-column:3;grid-row:1;align-self:center;display:grid;width:auto;grid-template-columns:repeat(3,40px);grid-auto-rows:40px}
.kr-root.kr-flat.kr-drawing .kr-row button{min-height:40px}
.kr-flat.kr-drawing .kr-side{grid-column:4;grid-row:1}
`;

/* ---------------------------------------------------------------- game */

export function mountScribble(container, { onScore, getBest, sound, net } = {}) {
  const online = !!net;
  const selfId = online ? net.selfId : null;
  const touch = isTouch();
  const stored = readStore();

  let destroyed = false;
  let paused = false;
  let pausedAt = 0;

  // Authoritative state (host or pass-and-play only).
  const G = {
    phase: online ? 'lobby' : 'setup',
    settings: {
      rounds: ROUND_CHOICES.includes(stored.rounds) ? stored.rounds : 3,
      time: TIME_CHOICES.includes(stored.time) ? stored.time : 80,
      custom: typeof stored.custom === 'string' ? stored.custom : '',
      customOnly: !!stored.customOnly,
    },
    names: Array.isArray(stored.names) && stored.names.length >= 2 ? stored.names.slice(0, 8).map(String) : ['', '', ''],
    locals: [],
    round: 0,
    turn: 0,
    queue: [],
    drawn: new Set(),
    drawer: null,
    choices: [],
    word: '',
    mask: [],
    hints: [],
    order: [],
    until: 0,
    total: 0,
    reason: '',
    scores: new Map(),
    used: new Set(),
    gone: 0,
    lonely: 0,
    beat: 0,
  };

  let remote = null; // last public state received from the host
  let remoteUntil = 0;
  let secret = null; // { turn, word?, choices? }
  let incoming = null; // canvas chunks
  let lastSync = 0;
  let synced = false;
  let lastInkAt = 0;
  let view = null;
  let lastPhaseKey = '';
  let lastSec = -1;
  let lastScore = -1;
  let overKey = '';
  let viewKey = '';
  let playersKey = '';
  let wordKey = '';

  const tool = { color: 0, size: 1, mode: 'brush' };
  let stroke = null; // active pointer stroke
  let outbox = [];
  const rate = new Map();
  const unsubs = [];

  const authoritative = () => !online || net.isHost;
  const roster = () => (online ? net.players() : G.locals);
  const connected = () => roster().filter((p) => p.connected !== false);
  const hostId = () => roster().find((p) => p.isHost)?.id;
  const sfx = (name, ...args) => sound?.[name]?.(...args);
  /** Guest to host only: without a known host nothing is sent (a broadcast would leak guesses). */
  function tellHost(type, data) {
    const to = hostId();
    if (to) net.send(type, data, to);
    return !!to;
  }

  /* ------------------------------------------------------------ DOM */

  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function icon(name) {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
    return t.content.firstChild;
  }
  function button(label, onClick, cls = '') {
    const b = h('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  const root = h('div', 'kr-root');
  const style = h('style');
  style.textContent = CSS;

  const top = h('div', 'kr-top');
  const roundEl = h('div', 'kr-round');
  const wordEl = h('div', 'kr-word');
  const timeEl = h('div', 'kr-time');
  top.append(roundEl, wordEl, timeEl);

  const main = h('div', 'kr-main');
  const playersEl = h('ul', 'kr-players');
  const boardEl = h('div', 'kr-board');
  const canvas = h('canvas', 'kr-canvas');
  canvas.setAttribute('aria-label', 'Zeichenfläche');
  const over = h('div', 'kr-over');
  over.hidden = true;
  boardEl.append(canvas, over);
  const board = createBoard(canvas);

  const tools = h('div', 'kr-tools');
  const colorsEl = h('div', 'kr-colors');
  const colorButtons = COLORS.map(([hex, label], i) => {
    const b = button('', () => {
      tool.color = i;
      if (tool.mode === 'eraser') tool.mode = 'brush';
      sfx('click');
      syncTools();
    });
    b.setAttribute('aria-label', label);
    b.title = label;
    const dot = h('i');
    dot.style.background = hex;
    b.append(dot);
    colorsEl.append(b);
    return b;
  });
  const toolRow = h('div', 'kr-row');
  function toolButton(label, content, onClick) {
    const b = button('', onClick);
    b.setAttribute('aria-label', label);
    b.title = label;
    b.append(content);
    toolRow.append(b);
    return b;
  }
  const setMode = (mode) => {
    tool.mode = mode;
    sfx('click');
    syncTools();
  };
  const setSize = (i) => {
    tool.size = i;
    if (tool.mode === 'fill') tool.mode = 'brush';
    sfx('click');
    syncTools();
  };
  const modeButtons = {
    brush: toolButton('Stift (B)', icon('brush'), () => setMode('brush')),
    eraser: toolButton('Radierer (E)', icon('eraser'), () => setMode('eraser')),
    fill: toolButton('Füllen (F)', icon('fill'), () => setMode('fill')),
  };
  const sizeButtons = SIZES.map((_, i) => {
    const dot = h('i');
    const d = [5, 9, 14, 20][i];
    dot.style.width = dot.style.height = `${d}px`;
    return toolButton(`Stärke ${i + 1}`, dot, () => setSize(i));
  });
  const undoBtn = toolButton('Rückgängig (Strg+Z)', icon('undo'), () => act(['u']));
  const clearBtn = toolButton('Alles löschen', icon('trash'), () => act(['c']));
  tools.append(colorsEl, toolRow);

  const side = h('div', 'kr-side');
  const log = h('div', 'kr-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  const sayForm = h('form', 'kr-say');
  const sayInput = h('input');
  sayInput.type = 'text';
  sayInput.maxLength = SAY_MAX;
  sayInput.autocomplete = 'off';
  sayInput.spellcheck = false;
  sayInput.setAttribute('autocorrect', 'off');
  sayInput.setAttribute('enterkeyhint', 'send');
  sayInput.setAttribute('aria-label', 'Rateversuch');
  const sayBtn = h('button', '');
  sayBtn.type = 'submit';
  sayBtn.setAttribute('aria-label', 'Senden');
  sayBtn.append(icon('send'));
  // Keeps the on-screen keyboard open when the send key is tapped.
  sayBtn.addEventListener('pointerdown', (e) => e.preventDefault());
  sayForm.append(sayInput, sayBtn);
  sayForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = sayInput.value.trim().slice(0, SAY_MAX);
    if (!text) return;
    if (authoritative()) hostSay(selfId, text);
    else if (!tellHost('kr-say', { text })) return;
    sayInput.value = '';
  });
  const localEl = h('div', 'kr-local');
  side.append(online ? log : localEl);
  if (online) side.append(sayForm);

  main.append(playersEl, boardEl, tools, side);
  const screen = h('div', 'kr-view');
  screen.hidden = true;
  root.append(style, top, main, screen);
  container.appendChild(root);

  // Long press must still open the paste menu inside text fields.
  root.addEventListener('contextmenu', (e) => {
    if (e.target.matches('input,textarea')) e.stopPropagation();
  });
  root.addEventListener('keydown', (e) => {
    // Escape empties a filled field first instead of closing the whole game.
    if (e.key === 'Escape' && e.target === sayInput && sayInput.value) {
      e.preventDefault();
      sayInput.value = '';
    }
  });

  /* ------------------------------------------------------------ chat */

  function addChat(msg) {
    if (!online || !msg) return;
    const kind = ['msg', 'sys', 'good', 'close', 'inner'].includes(msg.kind) ? msg.kind : 'sys';
    const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    const p = h('p', `kr-${kind}`);
    if (msg.name) p.append(h('b', '', `${String(msg.name).slice(0, 24)}: `));
    p.append(document.createTextNode(String(msg.text || '').slice(0, 120)));
    log.append(p);
    while (log.childElementCount > 80) log.firstChild.remove();
    if (stick || msg.id === selfId) log.scrollTop = log.scrollHeight;
    if (kind === 'close') sfx('tone', 330, 0.09, 'triangle', 0.07, 440);
    else if (kind === 'good') sfx(msg.id === selfId ? 'score' : 'place');
  }

  /** Sends a chat line to everyone (ids null) or to the listed players. */
  function chat(msg, ids = null) {
    if (!online) return;
    if (!ids) {
      net.send('kr-chat', msg);
      addChat(msg);
      return;
    }
    for (const id of ids) {
      if (id === selfId) addChat(msg);
      else net.send('kr-chat', msg, id);
    }
  }

  /* ------------------------------------------------------------ engine (host / local) */

  const nameOf = (id) => roster().find((p) => p.id === id)?.name ?? G.scores.get(id)?.name ?? 'Jemand';

  function entry(id) {
    let e = G.scores.get(id);
    if (!e) {
      e = { score: 0, delta: 0, guessed: false, name: nameOf(id) };
      G.scores.set(id, e);
    }
    return e;
  }

  function publicState() {
    const t = now();
    const list = roster().map((p) => {
      const e = G.scores.get(p.id);
      return {
        id: p.id,
        name: String(p.name),
        connected: p.connected !== false,
        score: e?.score || 0,
        delta: e?.delta || 0,
        guessed: !!e?.guessed,
      };
    });
    // Players who left keep their place in the final ranking.
    for (const [id, e] of G.scores) {
      if (e.score > 0 && !list.some((p) => p.id === id)) {
        list.push({ id, name: e.name, connected: false, score: e.score, delta: e.delta, guessed: e.guessed });
      }
    }
    const timed = G.phase === 'draw' || (online && (G.phase === 'pick' || G.phase === 'reveal'));
    return {
      phase: G.phase,
      round: G.round,
      rounds: G.settings.rounds,
      time: G.settings.time,
      customCount: parseCustom(G.settings.custom).length,
      customOnly: G.settings.customOnly,
      turn: G.turn,
      drawer: G.drawer,
      left: timed ? Math.max(0, G.until - (paused ? pausedAt : t)) : 0,
      mask: G.phase === 'draw' ? G.mask.join('') : '',
      word: G.phase === 'reveal' ? G.word : '',
      reason: G.reason,
      ink: board.weight(),
      players: list,
    };
  }

  function emit() {
    if (online && net.isHost) net.send('kr-state', publicState());
    render();
  }

  function sendSecret(id) {
    if (!online || id === selfId) return;
    const data = { turn: G.turn };
    if (G.phase === 'pick' && id === G.drawer) data.choices = G.choices;
    else if (G.phase === 'draw' && (id === G.drawer || G.scores.get(id)?.guessed)) data.word = G.word;
    else return;
    net.send('kr-secret', data, id);
  }

  function pickChoices() {
    const custom = parseCustom(G.settings.custom);
    const only = G.settings.customOnly && custom.length >= 3;
    const fresh = (list) => shuffle(list.filter((w) => !G.used.has(norm(w))));
    let base = fresh(only ? custom : WORDS);
    // A short own list offers fewer choices rather than repeating a word.
    if (!base.length) {
      G.used.clear();
      base = fresh(only ? custom : WORDS);
    }
    const own = only ? [] : fresh(custom);
    const out = [];
    while (out.length < 3) {
      const next = own.length && Math.random() < 0.6 ? own.pop() : base.pop();
      if (!next) break;
      if (!out.some((w) => norm(w) === norm(next))) out.push(next);
    }
    return out;
  }

  function startGame() {
    if (connected().length < 2) return;
    G.scores = new Map();
    for (const p of connected()) entry(p.id);
    G.used.clear();
    G.round = 1;
    G.queue = connected().map((p) => p.id);
    G.drawn = new Set();
    G.reason = '';
    if (online) chat({ kind: 'sys', text: 'Das Spiel beginnt' });
    nextTurn();
  }

  function nextTurn() {
    G.gone = 0;
    G.lonely = 0;
    G.word = '';
    G.mask = [];
    G.reason = '';
    for (const e of G.scores.values()) {
      e.delta = 0;
      e.guessed = false;
    }
    G.order = [];
    for (;;) {
      if (connected().length < 2) return finish('Zu wenige Spieler');
      if (!G.queue.length) {
        if (G.round >= G.settings.rounds) return finish('');
        G.round++;
        G.drawn = new Set();
        G.queue = connected().map((p) => p.id);
      }
      const id = G.queue.shift();
      if (!connected().some((p) => p.id === id)) continue;
      G.drawer = id;
      break;
    }
    G.drawn.add(G.drawer);
    entry(G.drawer);
    G.turn++;
    G.choices = pickChoices();
    board.reset();
    G.phase = online ? 'pick' : 'handover';
    G.until = now() + PICK_MS;
    emit();
    sendSecret(G.drawer);
  }

  function choose(i) {
    if (G.phase !== 'pick' || !G.choices[i]) return;
    G.word = G.choices[i];
    G.used.add(norm(G.word));
    G.mask = [...G.word].map((c) => (/[\p{L}\p{N}]/u.test(c) ? '_' : c));
    const n = letterCount(G.word);
    const count = n <= 2 ? 0 : n <= 4 ? 1 : n <= 7 ? 2 : n <= 11 ? 3 : 4;
    G.total = G.settings.time * 1000;
    G.until = now() + G.total;
    G.hints = Array.from({ length: count }, (_, k) => G.total * (count === 1 ? 0.35 : 0.55 - (0.4 * k) / (count - 1)));
    G.phase = 'draw';
    emit();
    sendSecret(G.drawer);
    chat({ kind: 'sys', text: `${nameOf(G.drawer)} zeichnet jetzt` });
  }

  function revealLetter() {
    const hidden = G.mask.map((c, i) => (c === '_' ? i : -1)).filter((i) => i >= 0);
    if (hidden.length <= 1) return;
    const i = hidden[Math.floor(Math.random() * hidden.length)];
    G.mask[i] = [...G.word][i];
    sfx('click');
    emit();
  }

  const guessPoints = (place) => {
    const frac = Math.max(0, Math.min(1, (G.until - now()) / G.total));
    return Math.round((60 + 240 * frac + ([40, 20, 10][place] || 0)) / 5) * 5;
  };

  const eligible = () => connected().filter((p) => p.id !== G.drawer);

  function allGuessed() {
    const rest = eligible();
    return rest.length > 0 && G.order.length > 0 && rest.every((p) => G.scores.get(p.id)?.guessed);
  }

  function correct(id) {
    const e = entry(id);
    const points = guessPoints(G.order.length);
    e.guessed = true;
    e.delta = points;
    e.score += points;
    G.order.push(id);
  }

  function hostSay(id, raw) {
    const player = roster().find((p) => p.id === id);
    if (!player || typeof raw !== 'string') return;
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, SAY_MAX);
    if (!text) return;
    const t = now();
    const bucket = (rate.get(id) || []).filter((at) => t - at < 3000);
    if (bucket.length >= 5) {
      chat({ kind: 'sys', text: 'Nicht so schnell' }, [id]);
      return;
    }
    bucket.push(t);
    rate.set(id, bucket);
    const msg = { kind: 'msg', id, name: player.name, text };
    if (G.phase !== 'draw') {
      chat(msg);
      return;
    }
    if (id === G.drawer || G.scores.get(id)?.guessed) {
      // People who know the word only talk among themselves.
      const insiders = [G.drawer, ...G.order];
      chat({ ...msg, kind: 'inner' }, insiders);
      return;
    }
    const verdict = judge(text, G.word);
    if (verdict === 'miss') {
      chat(msg);
    } else if (verdict === 'close') {
      chat({ kind: 'close', id, text: `„${text}“ ist fast richtig!` }, [id]);
    } else {
      correct(id);
      chat({ kind: 'good', id, text: `${player.name} hat das Wort erraten` });
      sendSecret(id);
      if (allGuessed()) endTurn('all');
      else emit();
    }
  }

  function endTurn(reason) {
    if (G.phase !== 'draw') return;
    const got = G.order.length;
    if (got && reason !== 'left') {
      const sum = G.order.reduce((s, id) => s + (G.scores.get(id)?.delta || 0), 0);
      const share = online ? sum / Math.max(got, eligible().length) : sum / 2;
      const d = entry(G.drawer);
      d.delta = Math.round(share / 5) * 5;
      d.score += d.delta;
    }
    G.reason = reason;
    G.phase = 'reveal';
    G.gone = 0;
    G.until = now() + REVEAL_MS;
    chat({ kind: 'sys', text: `Das Wort war „${G.word}“` });
    emit();
  }

  function finish(reason) {
    G.phase = 'end';
    G.reason = reason;
    G.drawer = null;
    emit();
  }

  function toLobby() {
    G.phase = 'lobby';
    G.drawer = null;
    G.round = 0;
    G.word = '';
    G.reason = '';
    G.scores = new Map();
    G.turn++;
    board.reset();
    emit();
  }

  function hostTick() {
    if (paused) return;
    const t = now();
    if (G.phase === 'draw') {
      while (G.hints.length && G.until - t <= G.hints[0]) {
        G.hints.shift();
        revealLetter();
      }
      if (t >= G.until) return endTurn('time');
    }
    if (!online) return;
    if (G.gone && t - G.gone > GRACE_MS && (G.phase === 'pick' || G.phase === 'draw')) {
      chat({ kind: 'sys', text: `${nameOf(G.drawer)} ist weg, der Zug wird übersprungen` });
      if (G.phase === 'draw') return endTurn('left');
      return nextTurn();
    }
    if (G.phase === 'draw') {
      G.lonely = eligible().length ? 0 : G.lonely || t;
      if (G.lonely && t - G.lonely > GRACE_MS) return endTurn('alone');
    }
    if (G.phase === 'pick' && t >= G.until && !G.gone) return choose(Math.floor(Math.random() * G.choices.length));
    if (G.phase === 'reveal' && t >= G.until) return nextTurn();
    // Heartbeat: heals clients that missed something.
    if (t - G.beat > 4000 && G.phase !== 'lobby') {
      G.beat = t;
      net.send('kr-state', publicState());
    }
  }

  function playersChanged() {
    if (!online) return;
    if (!net.isHost) {
      render();
      return;
    }
    const here = connected().map((p) => p.id);
    for (const p of connected()) {
      const e = G.scores.get(p.id);
      if (e) e.name = String(p.name);
    }
    if (G.phase === 'pick' || G.phase === 'draw' || G.phase === 'reveal') {
      // Late joiners get a turn in the running round.
      for (const id of here) {
        if (!G.drawn.has(id) && !G.queue.includes(id)) G.queue.push(id);
        entry(id);
      }
      if (G.phase !== 'reveal') {
        if (here.includes(G.drawer)) G.gone = 0;
        else if (!G.gone) G.gone = now();
      }
      if (G.phase === 'draw' && allGuessed()) return endTurn('all');
    }
    emit();
  }

  /* ------------------------------------------------------------ pass-and-play actions */

  function startLocal() {
    saveStore();
    G.locals = G.names.map((n, i) => ({ id: `p${i}`, name: n.trim() || `Spieler ${i + 1}`, connected: true }));
    startGame();
  }

  function award(id) {
    if (G.phase !== 'draw' || paused) return;
    if (id) {
      correct(id);
      sfx('score');
    }
    endTurn(id ? 'guess' : 'giveup');
  }

  /* ------------------------------------------------------------ drawing input */

  const canDraw = () => !!view && view.phase === 'draw' && !paused && (!online || view.drawer === selfId);

  function act(ev) {
    if (!canDraw()) return;
    endStroke();
    if (board.apply(ev)) {
      outbox.push(ev);
      lastInkAt = now();
      sfx(ev[0] === 'c' ? 'card' : 'click');
    }
    syncTools();
  }

  function toBoard(e) {
    const r = canvas.getBoundingClientRect();
    return [
      clampInt(((e.clientX - r.left) / Math.max(1, r.width)) * LW, 0, LW),
      clampInt(((e.clientY - r.top) / Math.max(1, r.height)) * LH, 0, LH),
    ];
  }

  function onDown(e) {
    if (!canDraw() || stroke || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const [x, y] = toBoard(e);
    if (tool.mode === 'fill') {
      const ev = ['f', tool.color, x, y];
      if (board.apply(ev)) {
        outbox.push(ev);
        lastInkAt = now();
        sfx('place');
        syncTools();
      }
      return;
    }
    const color = tool.mode === 'eraser' ? PAPER : tool.color;
    const width = Math.round(SIZES[tool.size] * (tool.mode === 'eraser' ? 1.8 : 1));
    const ev = ['b', color, width, x, y];
    if (!board.apply(ev)) return;
    outbox.push(ev);
    stroke = { id: e.pointerId, x, y };
    lastInkAt = now();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already be gone (synthetic or cancelled events).
    }
  }

  function onMove(e) {
    if (!stroke || e.pointerId !== stroke.id) return;
    if (!canDraw()) return endStroke();
    const batch = ['p'];
    const events = e.getCoalescedEvents?.();
    for (const ce of events?.length ? events : [e]) {
      const [x, y] = toBoard(ce);
      if (Math.hypot(x - stroke.x, y - stroke.y) < 2.5) continue;
      stroke.x = x;
      stroke.y = y;
      batch.push(x, y);
    }
    if (batch.length === 1 || !board.apply(batch)) return;
    lastInkAt = now();
    const last = outbox[outbox.length - 1];
    if (last?.[0] === 'p' && last.length + batch.length <= 600) last.push(...batch.slice(1));
    else outbox.push(batch);
  }

  function endStroke() {
    if (!stroke) return;
    const { id } = stroke;
    stroke = null;
    if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
    syncTools();
  }

  const onUp = (e) => {
    if (stroke && e.pointerId === stroke.id) endStroke();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('lostpointercapture', onUp);

  function onKey(e) {
    if (!canDraw() || e.altKey || e.target.matches?.('input,textarea')) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z') {
      e.preventDefault();
      act(['u']);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (key === 'z') act(['u']);
    else if (key === 'b') setMode('brush');
    else if (key === 'e') setMode('eraser');
    else if (key === 'f') setMode('fill');
    else if (key >= '1' && key <= '4') setSize(Number(key) - 1);
    else if (key === 'delete') act(['c']);
  }
  window.addEventListener('keydown', onKey);

  function flush() {
    if (!outbox.length) return;
    const events = outbox;
    outbox = [];
    if (!online || !view || view.drawer !== selfId) return;
    // Stay far below the message size limit even after a long stall.
    for (let i = 0; i < events.length; i += 40) {
      const data = { turn: view.turn, e: events.slice(i, i + 40) };
      if (net.isHost) net.send('kr-ink', data);
      else tellHost('kr-draw', data);
    }
  }

  /* ------------------------------------------------------------ network */

  function requestSync() {
    if (!online || net.isHost) return;
    lastSync = now();
    tellHost('kr-sync', {});
  }

  function answerSync(id) {
    net.send('kr-state', publicState(), id);
    sendSecret(id);
    const s = board.serialize();
    const n = Math.max(1, Math.ceil(s.length / CHUNK));
    for (let i = 0; i < n; i++) {
      net.send('kr-canvas', { turn: G.turn, i, n, s: s.slice(i * CHUNK, (i + 1) * CHUNK) }, id);
    }
  }

  const syncedAt = new Map();

  if (online) {
    const fromHost = (fn) => (data, from) => {
      if (!destroyed && !net.isHost && data && from === hostId()) fn(data);
    };
    const asHost = (fn) => (data, from) => {
      if (!destroyed && net.isHost && from !== selfId) fn(data || {}, from);
    };
    unsubs.push(
      net.on('kr-sync', asHost((_, from) => {
        if (now() - (syncedAt.get(from) || -1e9) < 700) return;
        syncedAt.set(from, now());
        entry(from).name = String(nameOf(from));
        answerSync(from);
      })),
      net.on('kr-say', asHost((data, from) => hostSay(from, data.text))),
      net.on('kr-pick', asHost((data, from) => {
        if (from === G.drawer && data.turn === G.turn) choose(Number(data.i));
      })),
      net.on('kr-draw', asHost((data, from) => {
        if (from !== G.drawer || data.turn !== G.turn || G.phase !== 'draw' || !Array.isArray(data.e)) return;
        const accepted = data.e.slice(0, 64).filter((ev) => board.apply(ev));
        if (accepted.length) net.send('kr-ink', { turn: G.turn, e: accepted });
      })),
      net.on('kr-state', fromHost((data) => {
        if (!Array.isArray(data.players)) return;
        const first = !remote;
        if (first || remote.turn !== data.turn) {
          board.reset();
          outbox = [];
          incoming = null;
          endStroke();
        }
        remote = data;
        remoteUntil = now() + (Number(data.left) || 0);
        render();
        // Canvas out of step (reconnect, lost message): fetch it again.
        const drawing = data.drawer === selfId;
        const quiet = !drawing || (!stroke && !outbox.length && now() - lastInkAt > 2000);
        const stale = data.phase === 'draw' && !incoming && quiet && board.weight() !== data.ink;
        // A private message got lost while reconnecting: the drawer or a solver has no word.
        const insider = drawing || data.players.some((p) => p.id === selfId && p.guessed);
        const known = secret?.turn === data.turn ? secret : null;
        const missing =
          (drawing && data.phase === 'pick' && !known?.choices) || (insider && data.phase === 'draw' && !known?.word);
        if (synced && !first && (stale || missing) && now() - lastSync > 3000) requestSync();
      })),
      net.on('kr-secret', fromHost((data) => {
        secret = data;
        render();
      })),
      net.on('kr-ink', fromHost((data) => {
        if (!remote || data.turn !== remote.turn || remote.drawer === selfId || !Array.isArray(data.e)) return;
        for (const ev of data.e) board.apply(ev);
      })),
      net.on('kr-canvas', fromHost((data) => {
        if (!remote || data.turn !== remote.turn) return;
        if (data.i === 0) incoming = { n: data.n, parts: [] };
        if (!incoming) return;
        incoming.parts[data.i] = data.s;
        if (data.i < incoming.n - 1) return;
        const text = incoming.parts.join('');
        incoming = null;
        synced = true;
        // A drawer with unsent strokes keeps the local picture.
        if (stroke || outbox.length) return;
        try {
          board.load(JSON.parse(text));
        } catch {
          requestSync();
        }
        syncTools();
      })),
      net.on('kr-chat', fromHost(addChat)),
      net.onPlayers(() => {
        if (!destroyed) playersChanged();
      }),
    );
  }

  /* ------------------------------------------------------------ view & rendering */

  function buildView() {
    if (authoritative()) {
      const s = publicState();
      if (online) {
        if (G.phase === 'pick' && G.drawer === selfId) s.choices = G.choices;
        if (G.phase === 'draw' && (G.drawer === selfId || G.scores.get(selfId)?.guessed)) s.word = G.word;
      } else if (G.phase === 'pick') {
        s.choices = G.choices;
      }
      return s;
    }
    if (!remote) return null;
    const s = { ...remote, left: Math.max(0, remoteUntil - now()) };
    if (secret && secret.turn === s.turn) {
      if (secret.word) s.word = secret.word;
      if (secret.choices && s.phase === 'pick') s.choices = secret.choices;
    }
    return s;
  }

  const playerIn = (v, id) => v.players.find((p) => p.id === id);

  function syncTools() {
    colorButtons.forEach((b, i) => {
      const on = i === tool.color && tool.mode !== 'eraser';
      b.classList.toggle('kr-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    for (const [mode, b] of Object.entries(modeButtons)) {
      b.classList.toggle('kr-on', tool.mode === mode);
      b.setAttribute('aria-pressed', String(tool.mode === mode));
    }
    sizeButtons.forEach((b, i) => {
      const on = i === tool.size && tool.mode !== 'fill';
      b.classList.toggle('kr-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    undoBtn.disabled = board.weight() === 0;
    clearBtn.disabled = board.isBlank();
  }

  function renderWord(v) {
    const drawerName = playerIn(v, v.drawer)?.name ?? '';
    const mine = online && v.drawer === selfId;
    const hostAway = online && !net.isHost && !roster().some((p) => p.isHost && p.connected !== false);
    const key = [v.phase, v.turn, v.mask, v.word, v.drawer, drawerName, mine, hostAway, v.reason].join('|');
    if (key === wordKey) return;
    wordKey = key;
    wordEl.textContent = '';
    const note = (text) => wordEl.append(h('div', 'kr-note', text));
    const full = (word, good) => wordEl.append(h('div', good ? 'kr-full kr-good' : 'kr-full', word));
    if (hostAway) return note('Warte auf den Host …');
    if (v.phase === 'handover') return full(`${drawerName} ist dran`);
    if (v.phase === 'pick') return note(mine || !online ? 'Wähle ein Wort' : `${drawerName} wählt ein Wort …`);
    if (v.phase === 'reveal') {
      note('Das Wort war');
      return full(v.word, true);
    }
    if (v.phase !== 'draw') return;
    if (online && v.word) {
      note(mine ? 'Zeichne' : 'Erraten');
      return full(v.word, !mine);
    }
    const chars = [...v.mask];
    const n = chars.filter((c) => c === '_' || /[\p{L}\p{N}]/u.test(c)).length;
    // The count comes first so that a long name is what gets cut off.
    note(`${n} Buchstaben · ${drawerName} zeichnet`);
    const letters = h('div', chars.length > 13 ? 'kr-letters kr-long' : 'kr-letters');
    letters.setAttribute('aria-label', `Wort mit ${n} Buchstaben: ${v.mask.replace(/_/g, ' _ ')}`);
    for (const c of chars) {
      if (c === ' ') letters.append(h('span', 'kr-gap'));
      else if (c === '_') letters.append(h('span', '', '\u00a0'));
      else letters.append(h('span', /[\p{L}\p{N}]/u.test(c) ? '' : 'kr-punct', c));
    }
    wordEl.append(letters);
  }

  function renderPlayers(v) {
    const list = [...v.players].sort((a, b) => b.score - a.score);
    const key = JSON.stringify([list, v.drawer, v.phase]);
    if (key === playersKey) return;
    playersKey = key;
    const scroll = [playersEl.scrollLeft, playersEl.scrollTop];
    playersEl.textContent = '';
    for (const p of list) {
      const li = h('li', 'kr-player');
      const draws = p.id === v.drawer && v.phase !== 'end';
      if (draws) li.classList.add('kr-draws');
      if (p.guessed) li.classList.add('kr-got');
      if (!p.connected) li.classList.add('kr-away');
      if (online && p.id === selfId) li.classList.add('kr-me');
      if (draws) li.append(icon('brush'));
      else if (p.guessed) li.append(icon('check'));
      li.append(h('span', 'kr-name', p.name), h('span', 'kr-pts', String(p.score)));
      li.title = `${p.name}${draws ? ' (zeichnet)' : ''}${p.connected ? '' : ' (getrennt)'}`;
      playersEl.append(li);
    }
    [playersEl.scrollLeft, playersEl.scrollTop] = scroll;
  }

  function renderOver(v) {
    const show = ['pick', 'reveal', 'handover'].includes(v.phase);
    const mine = !online || v.drawer === selfId;
    const gains = v.players.filter((p) => p.delta > 0).sort((a, b) => b.delta - a.delta);
    const key = show ? JSON.stringify([v.phase, v.turn, v.drawer, v.choices, v.reason, v.word, gains.map((p) => [p.id, p.delta]), paused]) : '';
    if (key === overKey) return;
    overKey = key;
    over.textContent = '';
    over.hidden = !show;
    if (!show) return;
    const sheet = h('div', 'kr-sheet');
    const drawerName = playerIn(v, v.drawer)?.name ?? '';
    if (v.phase === 'handover') {
      sheet.append(h('h3', '', `Gib das Gerät an ${drawerName}`), h('p', '', 'Nur du schaust jetzt aufs Display.'));
      sheet.append(button(`Ich bin ${drawerName}`, () => {
        if (G.phase !== 'handover' || paused) return;
        G.phase = 'pick';
        sfx('card');
        emit();
      }, 'kr-primary'));
    } else if (v.phase === 'pick') {
      if (mine && v.choices) {
        sheet.append(h('h3', '', 'Wähle ein Wort'));
        v.choices.forEach((word, i) => {
          sheet.append(button(word, () => {
            sfx('place');
            if (authoritative()) {
              if (!paused) choose(i);
            } else {
              tellHost('kr-pick', { turn: v.turn, i });
            }
          }, 'kr-choice'));
        });
        if (!online) sheet.append(h('p', '', 'Merk dir das Wort. Die Zeit läuft ab der Auswahl.'));
      } else {
        sheet.append(h('h3', '', mine ? 'Du bist dran' : `${drawerName} ist dran`), h('p', '', 'Gleich wird gezeichnet.'));
      }
    } else {
      const titles = {
        all: 'Alle haben es erraten',
        time: 'Zeit ist um',
        left: 'Zug übersprungen',
        alone: 'Niemand mehr zum Raten',
        guess: 'Erraten!',
        giveup: 'Nicht erraten',
      };
      sheet.append(h('p', '', titles[v.reason] || 'Zug vorbei'), h('h3', '', v.word));
      if (gains.length) {
        const ul = h('ul', 'kr-gains');
        for (const p of gains) {
          const li = h('li');
          li.append(h('span', '', p.name), h('span', '', `+${p.delta}`));
          ul.append(li);
        }
        sheet.append(ul);
      } else {
        sheet.append(h('p', '', 'Keine Punkte in diesem Zug.'));
      }
      if (!online) {
        sheet.append(button('Weiter', () => {
          if (G.phase === 'reveal' && !paused) nextTurn();
        }, 'kr-primary'));
      }
    }
    over.append(sheet);
  }

  function renderLocal(v) {
    if (online) return;
    const key = JSON.stringify([v.phase, v.turn]);
    if (localEl.dataset.key === key) return;
    localEl.dataset.key = key;
    localEl.textContent = '';
    if (v.phase !== 'draw') return;
    const peek = button('Wort zeigen (halten)', () => {});
    peek.style.touchAction = 'none';
    peek.style.gridColumn = '1 / -1';
    const show = () => {
      if (!paused) peek.textContent = G.word;
    };
    const hide = () => {
      peek.textContent = 'Wort zeigen (halten)';
    };
    peek.addEventListener('pointerdown', show);
    for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) peek.addEventListener(type, hide);
    peek.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') show();
    });
    const who = h('div', 'kr-who');
    for (const p of G.locals) {
      if (p.id !== v.drawer) who.append(button(p.name, () => award(p.id)));
    }
    who.append(button('Niemand', () => award(null)), peek);
    localEl.append(h('p', '', 'Laut raten! Tippt an, wer es zuerst hat.'), who);
  }

  /* full-screen panels */

  function segmented(label, values, current, format, onPick) {
    const wrap = h('div');
    wrap.append(h('span', 'kr-eyebrow', label));
    const seg = h('div', 'kr-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', label);
    const buttons = values.map((value) => {
      const b = button(format(value), () => {
        onPick(value);
        sfx('click');
        buttons.forEach((x, i) => {
          x.classList.toggle('kr-on', values[i] === value);
          x.setAttribute('aria-pressed', String(values[i] === value));
        });
      });
      b.classList.toggle('kr-on', value === current);
      b.setAttribute('aria-pressed', String(value === current));
      seg.append(b);
      return b;
    });
    wrap.append(seg);
    return wrap;
  }

  function settingsFields(panel) {
    const changed = () => {
      saveStore();
      if (online) emit();
    };
    panel.append(
      segmented('Runden', ROUND_CHOICES, G.settings.rounds, String, (v) => {
        G.settings.rounds = v;
        changed();
      }),
      segmented('Zeichenzeit', TIME_CHOICES, G.settings.time, (v) => `${v} s`, (v) => {
        G.settings.time = v;
        changed();
      }),
    );
    const own = h('div');
    own.append(h('span', 'kr-eyebrow', 'Eigene Wörter'));
    const area = h('textarea');
    area.rows = 2;
    area.maxLength = 6000;
    area.value = G.settings.custom;
    area.placeholder = 'Mit Komma trennen, z. B. Leuchtturm, Gartenzwerg';
    area.setAttribute('aria-label', 'Eigene Wörter');
    const count = h('p');
    const onlyLabel = h('label', 'kr-check');
    const only = h('input');
    only.type = 'checkbox';
    only.checked = G.settings.customOnly;
    onlyLabel.append(only, h('span', '', 'Nur eigene Wörter (mindestens 3)'));
    const update = () => {
      const n = parseCustom(area.value).length;
      count.textContent = n ? `${n} eigene ${n === 1 ? 'Wort' : 'Wörter'}` : `${WORDS.length} Wörter sind schon dabei`;
    };
    area.addEventListener('input', () => {
      G.settings.custom = area.value;
      update();
    });
    area.addEventListener('change', changed);
    only.addEventListener('change', () => {
      G.settings.customOnly = only.checked;
      changed();
    });
    update();
    own.append(area, count, onlyLabel);
    panel.append(own);
  }

  function heading(panel, title, line) {
    const head = h('div');
    head.append(h('h2', '', title));
    const t = document.createElement('template');
    t.innerHTML = '<svg class="kr-squiggle" viewBox="0 0 132 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 6c9-6 13 4 22 0s12-5 20-1 11 4 21-1 14-2 20 1 14 2 22-2 15-1 23 1"/></svg>';
    head.append(t.content.firstChild);
    panel.append(head);
    if (line) panel.append(h('p', '', line));
  }

  function ranking(panel, v) {
    const list = [...v.players].sort((a, b) => b.score - a.score);
    const ol = h('ol', 'kr-rank');
    let pos = 0;
    list.forEach((p, i) => {
      if (!i || p.score !== list[i - 1].score) pos = i + 1;
      const li = h('li', pos === 1 ? 'kr-first' : '');
      li.append(h('span', 'kr-pos', `${pos}.`), h('span', 'kr-name', p.name), h('span', 'kr-pts', String(p.score)));
      ol.append(li);
    });
    panel.append(ol);
  }

  let startButton = null;
  let lobbyList = null;
  let lobbyHint = null;

  function renderScreen(v) {
    const kind = !v ? 'connect' : ['lobby', 'setup', 'end'].includes(v.phase) ? v.phase : '';
    const key = kind ? `${kind}|${authoritative()}|${kind === 'end' ? v.turn : ''}` : '';
    if (key !== viewKey) {
      viewKey = key;
      screen.textContent = '';
      screen.hidden = !kind;
      screen.scrollTop = 0;
      startButton = lobbyList = lobbyHint = null;
      if (!kind) return;
      const panel = h('div', 'kr-panel');
      screen.append(panel);
      if (kind === 'connect') {
        heading(panel, 'Kritzelraten', 'Verbinde mit dem Raum …');
      } else if (kind === 'setup') {
        heading(panel, 'Kritzelraten', 'Ein Gerät, reihum: Einer zeichnet, die anderen raten laut.');
        buildSetup(panel);
      } else if (kind === 'lobby') {
        heading(panel, 'Kritzelraten', 'Einer zeichnet, alle anderen raten im Chat. Je schneller, desto mehr Punkte.');
        buildLobby(panel);
      } else {
        heading(panel, 'Endstand', v.reason);
        ranking(panel, v);
        if (!online) {
          panel.append(button('Nochmal', () => startGame(), 'kr-primary'));
          panel.append(button('Spieler ändern', () => {
            G.phase = 'setup';
            board.reset();
            render();
          }));
        } else if (net.isHost) {
          panel.append(button('Neues Spiel', () => toLobby(), 'kr-primary'));
        } else {
          panel.append(h('p', '', 'Der Host kann ein neues Spiel starten.'));
        }
        sfx('powerup');
      }
    }
    if (kind === 'lobby') updateLobby(v);
  }

  function buildSetup(panel) {
    const wrap = h('div');
    wrap.append(h('span', 'kr-eyebrow', 'Mitspieler'));
    const names = h('div', 'kr-names');
    const add = button('Spieler hinzufügen', () => {
      if (G.names.length >= 8) return;
      G.names.push('');
      drawNames();
      sfx('click');
    });
    function drawNames() {
      names.textContent = '';
      G.names.forEach((value, i) => {
        const line = h('div', 'kr-nameline');
        const input = h('input');
        input.type = 'text';
        input.maxLength = 16;
        input.autocomplete = 'off';
        input.value = value;
        input.placeholder = `Spieler ${i + 1}`;
        input.setAttribute('aria-label', `Name Spieler ${i + 1}`);
        input.setAttribute('enterkeyhint', 'done');
        input.addEventListener('input', () => {
          G.names[i] = input.value;
        });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') input.blur();
        });
        line.append(input);
        if (G.names.length > 2) {
          const del = button('×', () => {
            G.names.splice(i, 1);
            drawNames();
            sfx('click');
          });
          del.setAttribute('aria-label', `Spieler ${i + 1} entfernen`);
          line.append(del);
        }
        names.append(line);
      });
      add.disabled = G.names.length >= 8;
    }
    drawNames();
    wrap.append(names);
    panel.append(wrap, add);
    settingsFields(panel);
    panel.append(button('Los geht’s', startLocal, 'kr-primary'));
  }

  function buildLobby(panel) {
    const invite = h('div', 'kr-invite');
    const code = h('div');
    code.append(h('span', 'kr-eyebrow', 'Raumcode'), h('strong', '', String((net.inviteCode ?? net.code) || '')));
    const copy = button('Link kopieren', async () => {
      const link = location.href.includes(net.code)
        ? location.href
        : `${location.origin}${location.pathname}#/scribble?room=${encodeURIComponent(net.code)}`;
      try {
        await navigator.clipboard.writeText(link);
        copy.textContent = 'Kopiert';
      } catch {
        copy.textContent = 'Nicht möglich';
      }
    });
    invite.append(code, copy);
    const who = h('div');
    who.append(h('span', 'kr-eyebrow', 'Im Raum'));
    lobbyList = h('ul', 'kr-rank');
    who.append(lobbyList);
    panel.append(invite, who);
    if (net.isHost) {
      settingsFields(panel);
      startButton = button('Spiel starten', () => {
        if (G.phase === 'lobby') startGame();
      }, 'kr-primary');
      panel.append(startButton);
    }
    lobbyHint = h('p');
    panel.append(lobbyHint);
  }

  function updateLobby(v) {
    const here = v.players.filter((p) => p.connected);
    const key = JSON.stringify(here.map((p) => [p.id, p.name]));
    if (lobbyList.dataset.key !== key) {
      lobbyList.dataset.key = key;
      lobbyList.textContent = '';
      for (const p of here) {
        const li = h('li');
        li.append(h('span', 'kr-name', p.id === selfId ? `${p.name} (du)` : p.name));
        if (p.id === hostId()) li.append(h('span', 'kr-eyebrow', 'Host'));
        lobbyList.append(li);
      }
    }
    if (startButton) {
      startButton.disabled = here.length < 2;
      lobbyHint.textContent = here.length < 2 ? 'Zum Start braucht es mindestens 2 Spieler.' : '';
      lobbyHint.hidden = here.length >= 2;
    } else {
      const own = v.customCount ? ` · ${v.customCount} eigene Wörter${v.customOnly && v.customCount >= 3 ? ' (nur diese)' : ''}` : '';
      lobbyHint.textContent = `${v.rounds} ${v.rounds === 1 ? 'Runde' : 'Runden'} · ${v.time} s${own}. Warte auf den Host.`;
    }
  }

  function render() {
    if (destroyed) return;
    view = buildView();
    renderScreen(view);
    if (!view) {
      tools.hidden = true;
      return;
    }
    const v = view;
    const inGame = !['lobby', 'setup', 'end'].includes(v.phase);
    const drawing = canDraw();
    const iDraw = online && v.drawer === selfId && inGame;
    top.style.visibility = main.style.visibility = inGame ? '' : 'hidden';

    // New turn: fresh tools, and put the keyboard where it belongs.
    const phaseKey = `${v.phase}|${v.turn}`;
    if (phaseKey !== lastPhaseKey) {
      lastPhaseKey = phaseKey;
      lastSec = -1;
      if (v.phase !== 'draw') endStroke();
      if (v.phase === 'pick') {
        Object.assign(tool, { color: 0, size: 1, mode: 'brush' });
        if (iDraw) sfx('powerup');
      }
      if (iDraw && document.activeElement === sayInput) sayInput.blur();
      if (online && v.phase === 'draw' && !iDraw && !touch) sayInput.focus({ preventScroll: true });
      if (!inGame && root.contains(document.activeElement)) document.activeElement.blur();
    }

    tools.hidden = !drawing;
    root.classList.toggle('kr-drawing', drawing);
    canvas.classList.toggle('kr-live', drawing);
    if (online) {
      sayForm.hidden = iDraw && v.phase !== 'reveal';
      side.classList.toggle('kr-typing', !sayForm.hidden);
      const me = playerIn(v, selfId);
      sayInput.placeholder = v.phase === 'draw' ? (me?.guessed ? 'Chat für alle, die es wissen' : 'Was ist das?') : 'Nachricht';
      if (me && me.score !== lastScore) {
        lastScore = me.score;
        onScore?.(me.score);
      }
    } else if (v.phase === 'reveal' || v.phase === 'end') {
      const best = Math.max(0, ...v.players.map((p) => p.score));
      if (best !== lastScore) {
        lastScore = best;
        onScore?.(best);
      }
    }
    // Pass-and-play only needs the lower panel while somebody draws.
    if (!online) {
      side.hidden = v.phase !== 'draw';
      side.classList.add('kr-typing');
    }
    roundEl.textContent = inGame ? `Runde ${v.round}/${v.rounds}` : '';
    if (inGame) {
      renderWord(v);
      renderPlayers(v);
    }
    renderOver(v);
    renderLocal(v);
    syncTools();
    updateTime();
  }

  function updateTime() {
    if (!view) return;
    const running = view.phase === 'draw' || (online && view.phase === 'pick');
    if (!running) {
      if (timeEl.textContent) timeEl.textContent = '';
      return;
    }
    const left = authoritative() ? G.until - (paused ? pausedAt : now()) : remoteUntil - now();
    const sec = Math.max(0, Math.ceil(left / 1000));
    if (sec === lastSec && timeEl.textContent) return;
    if (view.phase === 'draw' && sec <= 10 && sec > 0 && lastSec !== -1 && !paused) sfx('tone', 880, 0.03, 'sine', 0.04);
    lastSec = sec;
    timeEl.textContent = String(sec);
    timeEl.classList.toggle('kr-low', sec <= 10);
  }

  /* ------------------------------------------------------------ layout */

  const typingIn = () => {
    const a = document.activeElement;
    return root.contains(a) && a.matches('input[type=text],textarea') ? a : null;
  };

  function layout() {
    const w = container.clientWidth;
    const hgt = container.clientHeight;
    // Some keyboards resize the page: that must not flip the layout while somebody types.
    if (!(touch && typingIn())) {
      const wide = w >= 620 && w > hgt * 1.05;
      root.classList.toggle('kr-wide', wide);
      root.classList.toggle('kr-flat', wide && touch && hgt < 480);
    }
  }

  // On phones the keyboard covers the page without resizing it: shrink to what is still visible.
  const vv = window.visualViewport;
  function fitKeyboard() {
    const active = typingIn();
    let open = false;
    if (vv && active) {
      const r = container.getBoundingClientRect();
      const top0 = Math.max(r.top, vv.offsetTop);
      const bottom = Math.min(r.bottom, vv.offsetTop + vv.height);
      if (r.bottom - bottom > 80 || top0 - r.top > 80) {
        open = true;
        root.style.marginTop = `${Math.max(0, top0 - r.top)}px`;
        root.style.height = `${Math.max(110, bottom - top0)}px`;
      }
    }
    const was = root.classList.contains('kr-kb');
    if (!open) {
      root.style.marginTop = '';
      root.style.height = '';
    }
    const short = !root.classList.contains('kr-wide') && container.clientHeight < 470;
    root.classList.toggle('kr-kb', open || short);
    if (open) {
      log.scrollTop = log.scrollHeight;
      if (screen.contains(active)) {
        const a = active.getBoundingClientRect();
        const s = screen.getBoundingClientRect();
        if (a.bottom > s.bottom - 8) screen.scrollTop += a.bottom - s.bottom + 8;
        else if (a.top < s.top + 8) screen.scrollTop -= s.top + 8 - a.top;
      }
    } else if (was) {
      log.scrollTop = log.scrollHeight;
    }
  }
  let blurTimer = 0;
  const onFocusOut = () => {
    clearTimeout(blurTimer);
    blurTimer = setTimeout(fitKeyboard, 60);
  };
  root.addEventListener('focusin', fitKeyboard);
  root.addEventListener('focusout', onFocusOut);
  vv?.addEventListener('resize', fitKeyboard);
  vv?.addEventListener('scroll', fitKeyboard);

  const observer = new ResizeObserver(() => {
    layout();
    fitKeyboard();
  });
  observer.observe(container);

  /* ------------------------------------------------------------ ticker */

  function tick() {
    if (destroyed) return;
    flush();
    if (authoritative()) hostTick();
    else if (!synced && now() - lastSync >= 1000) requestSync();
    updateTime();
  }

  // A worker keeps the host's clock running while its tab is in the background.
  let worker = null;
  let interval = 0;
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = tick;
    worker.onerror = () => {
      if (!interval && !destroyed) interval = setInterval(tick, 100);
    };
  } catch {
    interval = setInterval(tick, 100);
  }

  /* ------------------------------------------------------------ storage */

  function readStore() {
    try {
      return JSON.parse(localStorage.getItem(STORE)) || {};
    } catch {
      return {};
    }
  }
  function saveStore() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ ...G.settings, names: G.names }));
    } catch {
      // Private mode: settings just are not remembered.
    }
  }

  layout();
  if (online) {
    if (net.isHost) emit();
    else {
      render();
      requestSync();
    }
  } else {
    render();
  }

  return {
    restart() {
      if (destroyed || !authoritative()) return;
      paused = false;
      endStroke();
      outbox = [];
      lastScore = -1;
      if (online) {
        toLobby();
      } else {
        G.phase = 'setup';
        G.drawer = null;
        G.scores = new Map();
        board.reset();
        render();
      }
    },
    setPaused(value) {
      if (destroyed || online || paused === !!value) return;
      paused = !!value;
      if (paused) {
        pausedAt = now();
        endStroke();
        localEl.dataset.key = ''; // hides a held secret word
      } else {
        G.until += now() - pausedAt;
      }
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      endStroke();
      worker?.terminate();
      clearInterval(interval);
      clearTimeout(blurTimer);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      vv?.removeEventListener('resize', fitKeyboard);
      vv?.removeEventListener('scroll', fitKeyboard);
      for (const off of unsubs) off?.();
      root.remove();
    },
  };
}
