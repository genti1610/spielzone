// Wortagenten: two teams, a grid of German nouns, one clue giver per team who sees the secret key.
// Online the host owns the whole state and sends each player only what that player may see.
// Offline it is pass-and-play on one device with a covered key view.
import { isTouch } from './engine.js';

// ---------------------------------------------------------------- word list (own selection)
const PACK_WORDS = {
  natur: `Adler Affe Ameise Amsel Bach Bär Baum Berg Biber Biene Birke Blatt Blitz Blume Blüte Boden Bucht Busch
    Dachs Delfin Distel Donner Dorn Drache Düne Eber Efeu Eiche Eidechse Eis Eisberg Elch Elefant Ente Erde Esel
    Eule Falke Farn Feder Feld Fels Fichte Fisch Flamme Fledermaus Fliege Flosse Fluss Forelle Frosch Frost Fuchs
    Gans Gebirge Geier Gipfel Giraffe Gletscher Gras Grille Gurke Hafer Hagel Hai Hecht Heide Hirsch Höhle
    Horn Huhn Hummel Hund Igel Insel Käfer Kaktus Kamel Katze Kiefer Klee Klippe Knospe Komet Koralle Krabbe
    Kralle Kranich Krater Kröte Krokodil Küken Küste Lachs Laub Lawine Löwe Luchs Made Mammut Maus Meer
    Möwe Mond Moor Moos Motte Mücke Muschel Nebel Nest Orkan Otter Palme Panda Panther Pfau Pferd Pfote Pilz
    Pinguin Qualle Quelle Rabe Ranke Raupe Regen Reh Rinde Robbe Rose Rüssel Sand Schaf Schatten Schlamm
    Schlange Schnabel Schnecke Schnee Schwan Schwanz Schwein See Sonne Specht Spinne Stamm Steppe Stern Stier
    Storch Strand Strauch Sturm Sumpf Tal Tanne Tau Teich Tiger Tulpe Ufer Uhu Vulkan Wal Wald Weide Welle
    Wiese Wind Wolf Wolke Wüste Wurm Wurzel Zebra Ziege Zweig`,
  alltag: `Anker Anzug Armband Axt Bad Ball Band Batterie Becher Besen Bett Beutel Bild Birne Bleistift Bohrer
    Brett Brief Brille Brosche Buch Bügel Bürste Couch Dach Decke Deckel Diele Docht Dose Draht Eimer
    Fackel Faden Fahne Fass Feile Fenster Filter Flasche Föhn Gabel Garn Gitter Glas Glocke Gürtel Hahn Haken
    Halm Hammer Handschuh Harke Haube Hebel Heft Hemd Herd Hose Hut Jacke Kabel Kachel Käfig Kamin Kamm Kanne
    Kappe Karte Kasten Kerze Kessel Kette Kiste Kissen Klammer Klingel Knopf Knoten Koffer Kompass Korb Korken
    Krawatte Kreide Krone Kübel Kugel Lampe Laterne Leiter Lineal Löffel Lupe Mantel Maske Matratze Messer
    Münze Mütze Nadel Nagel Netz Ofen Ordner Paket Pfanne Pfeife Pflaster Pinsel Plakat Puppe Rahmen Rasierer
    Regal Riegel Ring Rock Rucksack Sack Säge Schal Schale Schere Schirm Schlauch Schleife Schlüssel Schnalle
    Schrank Schraube Schublade Schuh Schüssel Schwamm Seife Seil Sessel Sieb Siegel Socke Spiegel Spiel Spritze
    Stab Stecker Stempel Stiefel Stift Stock Stuhl Tafel Tapete Tasche Tasse Teller Teppich Tisch Topf Truhe
    Tuch Tür Uhr Vase Vorhang Waage Wand Wanne Wecker Weste Wippe Würfel Zahn Zange Zaun Zelt Zettel Zügel
    Zylinder`,
  essen: `Ananas Apfel Aprikose Aroma Auflauf Bäcker Banane Basilikum Beere Besteck Bier Biss Blech Bohne
    Bonbon Braten Brei Brezel Brot Brühe Butter Dattel Dill Dotter Durst Ei Eintopf Erbse Erdbeere Essig
    Feige Fett Fladen Fleisch Frucht Füllung Gabe Gelee Gericht Gewürz Glasur Grill Grütze Gulasch Hähnchen
    Hefe Himbeere Honig Hopfen Hunger Imbiss Ingwer Joghurt Kaffee Kakao Kalb Kantine Karotte Käse Keks Kellner
    Kern Kirsche Kiwi Knödel Kohl Kokos Korn Kräuter Krapfen Krümel Kruste Kuchen Kümmel Kürbis Küche Lakritze
    Lauch Lebkuchen Limette Linse Mais Malz Mandel Mango Marmelade Mehl Melone Menü Milch Minze Möhre Mohn Most
    Müsli Nudel Nuss Obst Öl Olive Orange Paprika Pastete Pfeffer Pfirsich Pflaume Pizza Pommes Praline Pudding
    Quark Quitte Radieschen Rahm Reis Rettich Rezept Rinde Roggen Rosine Rübe Saft Sahne Salat Salz Schinken
    Schnitzel Semmel Senf Sirup Sorbet Spargel Speck Speise Spieß Spinat Sprudel Suppe Tafelrunde Teig Tee
    Tomate Torte Traube Trüffel Vanille Waffel Wein Weizen Wirt Wurst Zimt Zitrone Zucker Zunge Zwiebel`,
  orte: `Abgrund Acker Allee Altar Ampel Aquarium Arena Aufzug Auto Autobahn Bahnhof Balkon Bank Basar Bauernhof
    Boot Brücke Brunnen Bühne Bunker Burg Büro Bus Deich Denkmal Dom Dorf Fabrik Fähre Fahrrad Farm Flagge
    Floß Flughafen Flugzeug Forum Fracht Friedhof Galerie Gang Garage Garten Gasse Gefängnis Gleis Grab Grenze
    Gruft Hafen Halle Haus Heim Hof Hotel Hütte Iglu Jacht Kabine Kai Kanal Kanu Kapelle Karussell Kaserne Kasse
    Keller Kino Kiosk Kirche Kloster Kneipe Kran Kreuzung Kuppel Kurve Kutsche Labor Laden Lager Land Leuchtturm
    Loge Markt Mast Mauer Mine Mühle Museum Oase Oper Palast Park Pfad Pflug Pier Platz Pool Post Rakete Rampe
    Rathaus Rennbahn Rinne Ruine Saal Schacht Schalter Scheune Schiff Schleuse Schlitten Schloss Schranke Schule
    Segel Seilbahn Stadion Stadt Stall Station Steg Straße Tankstelle Taxi Tempel Theater Thron Tor Traktor
    Treppe Tresor Tunnel Turm Ufo Universität Villa Waggon Wagen Weg Werft Werkstatt Wigwam Zeche Zelle Zirkus
    Zoll Zoo Zug`,
  welt: `Abenteuer Agent Alarm Alibi Ampere Angel Antenne Anwalt Arzt Atom Auktion Bassgeige Beweis Bogen
    Bote Bremse Buchstabe Bund Chor Code Daten Detektiv Diamant Diplom Dirigent Dieb Echo Eid Elfe Engel
    Erbe Fabel Falle Farbe Fehler Ferien Fest Feuer Figur Film Finale Flöte Formel Foto Frage Funk Gast Gedicht
    Geige Geist Geld Gesetz Gitarre Gold Harfe Held Hexe Idee Insekt Jäger Joker Jubel Kaiser Kapitän Karneval
    Kette Komödie Klang Klavier König Koch Kraft Kreis Krieg Kunst Kupfer Kurs Lanze Laser Leim Licht Lied
    List Los Lotse Magie Magnet Maler Märchen Marke Maschine Matrose Meister Melodie Metall Minute Mode Motor
    Musik Narbe Narr Nixe Note Null Orden Orgel Pass Pause Pfand Pfeil Pilot Pirat Plan Pokal Preis Prinz
    Probe Punkt Puls Puzzle Quiz Radar Rätsel Raub Rauch Rekord Richter Riese Ritter Roboter Rolle Roman Ruder
    Sage Satz Schach Schatz Scheibe Schild Schrift Schuld Schwert Signal Silber Skizze Sprung Spur Stahl
    Stimme Strom Stunde Tanz Taucher Tinte Titel Ton Traum Trick Trommel Trompete Turnier Urlaub Vertrag Virus
    Wache Waffe Wahl Wappen Welt Wette Witz Wissen Wunder Zahl Zauber Zeichen Zeit Zeuge Ziel Zins Zirkel Zoff
    Zufall Zukunft Zwerg`,
};

const PACKS = {};
for (const [name, text] of Object.entries(PACK_WORDS)) PACKS[name] = [...new Set(text.split(/\s+/).filter(Boolean))];
PACKS.all = [...new Set(Object.values(PACKS).flat())];

const PACK_LABELS = { all: 'Alles', natur: 'Natur', alltag: 'Dinge', essen: 'Essen', orte: 'Orte', welt: 'Ideen' };
const SIZES = { 16: [4, 4], 20: [5, 4], 25: [5, 5], 30: [5, 6] };
const SIZE_LABELS = { 16: '4×4', 20: '5×4', 25: '5×5', 30: '5×6' };
const TRAPS = [1, 2, 3];
const TIMERS = [0, 60, 90, 120, 180];
const TEAM_NAMES = ['Bernstein', 'Kobalt'];
const NEUTRAL = 2;
const TRAP = 3;
const UNLIMITED = -1;
const STORE_KEY = 'spielzone_wortagenten';
const ABSENT_MS = 20000;
const FLUSH_MS = 320; // 11 guests * 3 flushes per second stays under the relay limit

// ---------------------------------------------------------------- rules (pure)
const other = (team) => 1 - team;

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cleanSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    size: SIZES[s.size] ? Number(s.size) : 25,
    traps: TRAPS.includes(s.traps) ? s.traps : 1,
    timer: TIMERS.includes(s.timer) ? s.timer : 0,
    pack: Object.hasOwn(PACKS, s.pack) ? s.pack : 'all',
  };
}

function newGame(settings, startTeam, coop, used) {
  const count = settings.size;
  const [cols, rows] = SIZES[count];
  const pool = PACKS[settings.pack];
  let fresh = pool.filter((w) => !used.has(w));
  if (fresh.length < count) {
    used.clear();
    fresh = pool;
  }
  const words = shuffle(fresh).slice(0, count);
  words.forEach((w) => used.add(w));
  const first = Math.floor(count / 3) + 1;
  const key = [];
  for (let i = 0; i < first; i++) key.push(startTeam);
  for (let i = 0; i < first - 1; i++) key.push(other(startTeam));
  for (let i = 0; i < settings.traps; i++) key.push(TRAP);
  while (key.length < count) key.push(NEUTRAL);
  return {
    cols, rows, words,
    key: shuffle(key),
    shown: words.map(() => false),
    phase: 'clue',
    team: startTeam,
    step: 1,
    clue: null,
    guessed: 0,
    allowed: 0,
    log: [],
    winner: null,
    reason: '',
    coop,
    home: startTeam, // in co-op the only team with people
    note: '',
    last: null,
  };
}

const norm = (s) => s.toLocaleLowerCase('de-DE').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');

/** Returns an error text, or null when the word may be used as a clue. */
function clueError(word, words, shown) {
  if (word.length < 2) return 'Der Hinweis ist zu kurz';
  if (word.length > 24) return 'Der Hinweis ist zu lang';
  if (!/^\p{L}+(-\p{L}+)*$/u.test(word)) return 'Nur ein Wort, ohne Leerzeichen und Ziffern';
  const c = norm(word);
  for (let i = 0; i < words.length; i++) {
    if (shown[i]) continue;
    const b = norm(words[i]);
    const [short, long] = c.length <= b.length ? [c, b] : [b, c];
    if (short === long || (short.length >= 3 && (long.startsWith(short) || long.endsWith(short)))) {
      return `Zu nah am Brettwort „${words[i]}“`;
    }
  }
  return null;
}

const remainingOf = (g, team) => g.key.reduce((n, k, i) => n + (k === team && !g.shown[i] ? 1 : 0), 0);

function finish(g, winner, reason) {
  g.phase = 'over';
  g.winner = winner;
  g.reason = reason;
  g.step++;
  return true;
}

function checkCleared(g) {
  // The team whose turn it is wins a tie that cannot happen with single reveals.
  for (const t of [g.team, other(g.team)]) if (remainingOf(g, t) === 0) return finish(g, t, 'all');
  return false;
}

function endTurn(g, note) {
  g.note = note;
  g.clue = null;
  g.guessed = 0;
  g.allowed = 0;
  if (g.coop) {
    // The automatic opponent turns over one of its own cards after every turn.
    const rival = other(g.team);
    const open = g.key.map((k, i) => (k === rival && !g.shown[i] ? i : -1)).filter((i) => i >= 0);
    if (open.length) {
      const i = open[Math.floor(Math.random() * open.length)];
      g.shown[i] = true;
      g.note = `${note} · Die Automatik deckt „${g.words[i]}“ auf`;
      g.log.push({ team: rival, auto: true, word: '', num: 0, picks: [{ w: g.words[i], k: rival }] });
    }
    if (checkCleared(g)) return;
  } else {
    g.team = other(g.team);
  }
  g.phase = 'clue';
  g.step++;
}

function giveClue(g, word, num) {
  g.clue = { word, num };
  g.allowed = num > 0 ? num + 1 : 99;
  g.guessed = 0;
  g.phase = 'guess';
  g.step++;
  g.note = '';
  g.log.push({ team: g.team, word, num, picks: [] });
}

function reveal(g, i, who) {
  const k = g.key[i];
  g.shown[i] = true;
  g.guessed++;
  g.last = { i, k, team: g.team };
  g.log[g.log.length - 1]?.picks.push({ w: g.words[i], k });
  const what = k === g.team ? 'Treffer' : k === NEUTRAL ? 'neutral' : k === TRAP ? 'die Falle' : 'Gegnerkarte';
  const note = `${who ? `${who}: ` : ''}„${g.words[i]}“ ist ${what}`;
  g.note = note;
  if (k === TRAP) {
    finish(g, other(g.team), 'trap');
    return;
  }
  if (checkCleared(g)) return;
  if (k !== g.team) endTurn(g, note);
  else if (g.guessed >= g.allowed) endTurn(g, `${note} · Alle Versuche genutzt`);
}

// ---------------------------------------------------------------- styles
const CSS = `
.wa{position:relative;width:100%;height:100%;overflow:hidden;color:#eef0f5;font-family:var(--font,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:13px;line-height:18px;text-align:left}
.wa *{box-sizing:border-box}
.wa [hidden]{display:none!important}
.wa button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.wa button:disabled{cursor:default}
.wa button:focus-visible,.wa input:focus-visible{outline:2px solid #56c2f0;outline-offset:2px}
.wa-btn{min-height:40px;padding:0 14px;border-radius:8px;border:1px solid rgba(238,240,245,.08);background:#20232a;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 2px 0 #090a0d;font-weight:500}
.wa-btn:active:not(:disabled){transform:translateY(2px);box-shadow:none}
.wa-btn.is-primary{background:#56c2f0;color:#07131a!important;border-color:transparent;font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 0 #090a0d}
.wa-btn:disabled{opacity:.4}
@media (hover:hover){.wa-btn:hover:not(:disabled){background:#262a33;border-color:rgba(238,240,245,.15)}.wa-btn.is-primary:hover:not(:disabled){background:#6bcbf3}.wa-card.is-live:hover{background:#2b303a;border-color:rgba(238,240,245,.28)}}

.wa-t0{--team:#e6a532;--team-ink:#191104}
.wa-t1{--team:#3f7bd8;--team-ink:#fff}
.wa-t2{--team:#b9b2a2;--team-ink:#17150f}
.wa-t3{--team:#de4f58;--team-ink:#fff}
.wa-mark{display:inline-block;flex:none;width:9px;height:9px;background:var(--team)}
.wa-t0>.wa-mark,.wa-mark.wa-t0{border-radius:50%}
.wa-t1>.wa-mark,.wa-mark.wa-t1{transform:rotate(45deg);border-radius:1px}
.wa-t2>.wa-mark,.wa-mark.wa-t2{height:3px;border-radius:1px}
.wa-t3>.wa-mark,.wa-mark.wa-t3{width:11px;height:11px;clip-path:polygon(18% 0,50% 32%,82% 0,100% 18%,68% 50%,100% 82%,82% 100%,50% 68%,18% 100%,0 82%,32% 50%,0 18%)}

.wa-game{display:grid;width:100%;height:100%;overflow:auto;touch-action:pan-y;padding:4px 2px;gap:6px;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto minmax(40px,1fr);grid-template-areas:"head" "status" "board" "actions" "log";max-width:560px;margin:0 auto}
.wa-head{grid-area:head;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1.3fr);gap:6px;align-items:stretch}
.wa-score{display:flex;align-items:center;gap:6px;min-width:0;padding:4px 8px;border-radius:8px;background:#17191e;border:1px solid rgba(238,240,245,.08)}
.wa-score.is-turn{border-color:var(--team);background:color-mix(in srgb,var(--team) 16%,#17191e)}
.wa-score.wa-t1{flex-direction:row-reverse}
.wa-score-name{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px;color:#a1a6b3}
.wa-score.wa-t1 .wa-score-name{text-align:right}
.wa-score b{font:600 18px/24px var(--mono,ui-monospace,Menlo,monospace)}
.wa-you{display:flex;flex-direction:column;justify-content:center;min-width:0;text-align:center;font-size:11px;line-height:14px;color:#a1a6b3;overflow:hidden}
.wa-status{grid-area:status;min-width:0;text-align:center}
.wa-phase{display:flex;justify-content:center;align-items:center;gap:8px;font-size:12px;color:#a1a6b3}
.wa-time{font:600 13px/18px var(--mono,ui-monospace,Menlo,monospace);color:#eef0f5;font-variant-numeric:tabular-nums}
.wa-time.is-low{color:#e5484d}
.wa-clue-show{display:flex;justify-content:center;align-items:baseline;gap:10px;min-height:28px;font-size:21px;line-height:28px;font-weight:600;overflow-wrap:anywhere}
.wa-clue-show b{font-family:var(--mono,ui-monospace,Menlo,monospace);color:var(--team)}
.wa-clue-show small{font-size:14px;font-weight:500;color:#eef0f5}
.wa-note{font-size:11px;line-height:14px;color:#858b9a;min-height:14px;overflow-wrap:anywhere}

.wa-board{grid-area:board;display:grid;gap:4px;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-auto-rows:clamp(44px,9.6cqh,68px);align-content:start;min-width:0}
.wa .wa-card{position:relative;display:flex;align-items:center;justify-content:center;min-width:0;padding:1px;border-radius:8px;border:1px solid rgba(238,240,245,.1);background:#22262e;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 2px 0 #07080a;font-weight:600;font-size:13px;line-height:1.15;text-align:center;cursor:default;transition:background-color 140ms,border-color 140ms,transform 90ms}
.wa .wa-card.is-live{cursor:pointer}
.wa-card-word{display:block;max-width:100%;hyphens:auto;white-space:nowrap;overflow:hidden;overflow-wrap:anywhere;letter-spacing:-.01em}
.wa .wa-card .wa-mark{position:absolute;top:4px;left:4px;width:7px;height:7px}
.wa .wa-card .wa-mark.wa-t2{height:3px}
.wa .wa-card.is-key{background:color-mix(in srgb,var(--team) 30%,#17191e);border:2px solid var(--team)}
.wa .wa-card.is-key.wa-t2{background:#2a2a28;border:1px solid #6d695f}
.wa .wa-card.is-key.wa-t3{background:repeating-linear-gradient(135deg,#0b0c0e 0 6px,#3a1418 6px 12px);border:2px solid #de4f58}
.wa .wa-card.is-shown{background:var(--team);color:var(--team-ink);border-color:transparent;box-shadow:inset 0 2px 4px rgba(0,0,0,.35);transform:translateY(2px);animation:wa-turn 260ms cubic-bezier(.22,1,.36,1)}
.wa .wa-card.is-shown.wa-t3{background:repeating-linear-gradient(135deg,#0b0c0e 0 6px,#8c252c 6px 12px);color:#fff}
.wa .wa-card.is-shown .wa-mark{background:var(--team-ink)}
.wa .wa-card.is-shown.is-dim{opacity:.38;animation:none}
.wa .wa-card.is-sel{border:2px solid #56c2f0;background:color-mix(in srgb,#56c2f0 20%,#22262e);transform:translateY(-2px)}
.wa-pins{position:absolute;right:3px;bottom:2px;display:flex;gap:2px;pointer-events:none}
.wa-pin{min-width:13px;height:13px;padding:0 2px;border-radius:7px;background:#56c2f0;color:#07131a;font:700 9px/13px system-ui,sans-serif;text-align:center}
@keyframes wa-turn{from{transform:rotateX(80deg)}to{transform:translateY(2px)}}

.wa-actions{grid-area:actions;display:flex;flex-direction:column;gap:6px;min-width:0}
.wa-form{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px}
.wa-form>.is-primary{grid-column:2/-1}
.wa-form>.wa-hide{grid-row:1;grid-column:3}
.wa-form.has-hide>.wa-input{grid-column:1/3}
.wa-input{grid-row:1;grid-column:1/-1;width:100%;min-width:0;height:40px;padding:0 12px;border-radius:8px;border:1px solid rgba(238,240,245,.15);background:#0b0c0e;color:#eef0f5;font:600 16px system-ui,-apple-system,sans-serif;text-align:center;-webkit-user-select:text;user-select:text}
.wa-num{display:flex;align-items:center;gap:4px}
.wa-num .wa-btn{width:40px;padding:0;font-size:18px}
.wa-num output{width:30px;text-align:center;font:600 20px/24px var(--mono,ui-monospace,Menlo,monospace)}
.wa-row{display:flex;flex-wrap:wrap;gap:6px}
.wa-row>.wa-btn{flex:1 1 120px;min-width:0;padding:2px 8px;line-height:16px;overflow-wrap:anywhere}
.wa-hint{text-align:center;font-size:12px;color:#858b9a}
.wa-error{text-align:center;font-size:12px;color:#eab238}
.wa-result{text-align:center}
.wa-result strong{display:block;font-size:20px;line-height:26px;font-weight:600;color:var(--team)}

.wa-log{grid-area:log;min-height:0;overflow:auto;touch-action:pan-y;border-radius:8px;background:#0b0c0e;border:1px solid rgba(238,240,245,.08)}
.wa-log ol{list-style:none;margin:0;padding:0}
.wa-log li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;padding:6px 8px;border-bottom:1px solid rgba(238,240,245,.06)}
.wa-log-clue{font-weight:600;overflow-wrap:anywhere}
.wa-chip{padding:0 6px;border-radius:4px;background:var(--team);color:var(--team-ink);font-size:11px;line-height:16px}
.wa-chip.wa-t3{background:#8c252c}
.wa-log-empty{padding:8px;text-align:center;font-size:12px;color:#858b9a}

.wa-panel{width:100%;height:100%;overflow:auto;touch-action:pan-y;padding:8px}
.wa-sheet{display:flex;flex-direction:column;gap:12px;max-width:480px;margin:0 auto;padding:16px;border-radius:16px;background:#17191e;border:1px solid rgba(238,240,245,.15);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 16px 40px -12px rgba(0,0,0,.85)}
.wa-title{margin:0;font-size:20px;line-height:26px;font-weight:600}
.wa-sub{margin:0;color:#a1a6b3}
.wa-rules{margin:0;padding-left:18px;font-size:12px;line-height:17px;color:#a1a6b3}
.wa-label{font-size:11px;line-height:14px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#858b9a;margin-bottom:4px}
.wa-seg{display:flex;gap:2px;padding:3px;border-radius:10px;background:#0b0c0e;border:1px solid rgba(238,240,245,.08)}
.wa-seg button{flex:1;min-width:0;min-height:40px;padding:0 2px;border:1px solid transparent;border-radius:7px;background:none;color:#858b9a;font-size:12px}
.wa-seg button[aria-pressed="true"]{background:#20232a;color:#eef0f5;border-color:rgba(238,240,245,.15)}
.wa-teams{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.wa-team{display:flex;flex-direction:column;gap:6px;min-width:0;padding:8px;border-radius:8px;background:#0b0c0e;border:1px solid color-mix(in srgb,var(--team) 45%,transparent)}
.wa-team h3{display:flex;align-items:center;gap:6px;margin:0;font-size:14px;font-weight:600}
.wa-team .wa-btn{width:100%;padding:0 6px}
.wa-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wa-name.is-off{color:#858b9a;text-decoration:line-through}
.wa-name.is-self{color:#56c2f0;font-weight:600}
.wa-cover{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;overflow:auto;padding:16px;background:#0b0c0e}
.wa-cover .wa-sheet{width:min(360px,100%);text-align:center;margin:auto}
.wa-cover .wa-mark{width:28px;height:28px;margin:4px auto}

@container (min-aspect-ratio: 1/1){
  .wa-game{max-width:1120px;gap:8px 12px;grid-template-columns:minmax(0,1fr) clamp(220px,28cqw,300px);grid-template-rows:auto auto auto minmax(0,1fr);grid-template-areas:"board head" "board status" "board actions" "board log";align-content:center}
  .wa-board{height:100%;grid-auto-rows:minmax(44px,1fr);grid-template-rows:repeat(var(--rows),minmax(44px,110px));align-content:center;gap:6px}
  .wa-head{grid-template-columns:repeat(2,minmax(0,1fr))}
  .wa-you{grid-column:1/-1;grid-row:2}
  .wa-score.wa-t1{grid-column:2;grid-row:1}
  .wa-log{min-height:48px}
}
@media (prefers-reduced-motion:reduce){.wa .wa-card{animation:none!important;transition:none}}
`;

// ---------------------------------------------------------------- DOM helpers
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className, onClick) {
  const b = el('button', className || 'wa-btn', label);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

const mark = (kind) => el('span', `wa-mark wa-t${kind}`);
const fmtTime = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---------------------------------------------------------------- game
export function mountWordAgents(container, { onScore, getBest, sound, net } = {}) {
  const online = Boolean(net);
  const touch = isTouch();
  const offs = [];
  const timeouts = new Set();
  const used = new Set();
  let dead = false;
  let paused = false;

  let settings = cleanSettings(loadSettings());
  let game = null; // authoritative state (host or offline)
  let seats = new Map(); // id -> { team, role: 'chief' | 'guess' }
  let sawKey = new Set();
  let marks = new Map(); // id -> card index
  let left = 0; // ms left in the running phase
  let absentLeft = ABSENT_MS;
  let offlineScreen = 'setup'; // setup | cover | game | result

  let view = null;
  let selected = -1;
  let selectedAt = 0;
  let pendingUntil = 0;
  let clueNum = 1;
  let deadline = 0; // local display deadline
  let lastTick = Date.now();
  let lastFlush = 0;
  let flushTimer = 0;
  let syncWait = 0;
  let seen = { step: 0, open: 0, round: null };
  let lastScore = -1;
  let formStep = '';
  const lastSync = new Map();

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timeouts.delete(id);
      if (!dead) fn();
    }, ms);
    timeouts.add(id);
    return id;
  };

  // ---------- skeleton
  const root = el('div', 'wa');
  root.lang = 'de';
  root.appendChild(el('style', '', CSS));
  const panel = el('div', 'wa-panel');
  const gameEl = el('div', 'wa-game');
  const cover = el('div', 'wa-cover');
  const head = el('div', 'wa-head');
  const status = el('div', 'wa-status');
  status.setAttribute('aria-live', 'polite');
  const board = el('div', 'wa-board');
  const actions = el('div', 'wa-actions');
  const logBox = el('div', 'wa-log');
  gameEl.append(head, status, board, actions, logBox);

  const phaseLine = el('div', 'wa-phase');
  const phaseText = el('span');
  const timeText = el('span', 'wa-time');
  phaseLine.append(phaseText, timeText);
  const clueLine = el('div', 'wa-clue-show');
  const noteLine = el('div', 'wa-note');
  status.append(phaseLine, clueLine, noteLine);

  const form = el('form', 'wa-form');
  form.noValidate = true;
  const input = el('input', 'wa-input');
  input.type = 'text';
  input.maxLength = 24;
  input.placeholder = 'Hinweiswort';
  input.setAttribute('aria-label', 'Hinweiswort');
  input.autocomplete = 'off';
  input.enterKeyHint = 'send';
  const numBox = el('div', 'wa-num');
  const numOut = el('output');
  const stepNum = (d) => {
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, UNLIMITED];
    clueNum = order[(order.indexOf(clueNum) + d + order.length) % order.length];
    numOut.textContent = clueNum === UNLIMITED ? '∞' : String(clueNum);
    sound?.click?.();
  };
  const minus = button('−', 'wa-btn', () => stepNum(-1));
  const plus = button('+', 'wa-btn', () => stepNum(1));
  minus.setAttribute('aria-label', 'Zahl verringern');
  plus.setAttribute('aria-label', 'Zahl erhöhen');
  numOut.textContent = '1';
  numBox.append(minus, numOut, plus);
  const sendClue = el('button', 'wa-btn is-primary', 'Hinweis geben');
  sendClue.type = 'submit';
  form.append(input, numBox, sendClue);
  if (!online) {
    // Pass-and-play: the key view can be covered again at any time.
    form.classList.add('has-hide');
    form.appendChild(button('Verbergen', 'wa-btn wa-hide', () => {
      offlineScreen = 'cover';
      publish();
    }));
  }
  const extra = el('div', 'wa-actions');
  const errorLine = el('div', 'wa-error');
  errorLine.setAttribute('role', 'alert');
  actions.append(form, errorLine, extra);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!view?.canClue) return;
    const word = input.value.trim();
    const problem = clueError(word, view.g.words, view.g.shown);
    if (problem) {
      errorLine.textContent = problem;
      sound?.hit?.();
      return;
    }
    errorLine.textContent = '';
    input.blur();
    act('wa:clue', { word, num: clueNum, step: view.g.step });
  });

  root.append(panel, gameEl, cover);
  container.appendChild(root);

  // ---------- settings storage
  function loadSettings() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function changeSettings(patch) {
    settings = cleanSettings({ ...settings, ...patch });
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(settings));
    } catch { /* private mode */ }
    sound?.click?.();
    publish();
  }

  // ---------- authority (offline and host)
  const roster = () => (online ? net.players() : []);
  const isPresent = (p) => Boolean(p) && p.connected !== false;
  const nameOf = (id) => String(roster().find((p) => p.id === id)?.name ?? '').slice(0, 24);

  function teamMembers(team, role) {
    return roster().filter((p) => {
      const s = seats.get(p.id);
      return s && s.team === team && s.role === role && isPresent(p);
    });
  }

  function startCheck() {
    const ready = [0, 1].map((t) => teamMembers(t, 'chief').length > 0 && teamMembers(t, 'guess').length > 0);
    const empty = [0, 1].map((t) => teamMembers(t, 'chief').length + teamMembers(t, 'guess').length === 0);
    if (ready[0] && ready[1]) return { ok: true, coop: false, start: null };
    for (const t of [0, 1]) {
      if (ready[t] && empty[other(t)]) return { ok: true, coop: true, start: t };
    }
    return { ok: false, coop: false, start: null };
  }

  function newRound() {
    let coop = false;
    let start = Math.random() < 0.5 ? 0 : 1;
    if (online) {
      const check = startCheck();
      if (!check.ok) {
        game = null;
        publish();
        return;
      }
      coop = check.coop;
      if (coop) start = check.start;
    }
    game = newGame(settings, start, coop, used);
    game.round = Math.random().toString(36).slice(2, 8);
    marks = new Map();
    sawKey = new Set();
    offlineScreen = 'cover';
    startPhaseClock();
    noteKeyHolders();
    publish();
  }

  function toLobby() {
    game = null;
    marks = new Map();
    offlineScreen = 'setup';
    publish();
  }

  function startPhaseClock() {
    left = settings.timer * 1000;
    absentLeft = ABSENT_MS;
  }

  function noteKeyHolders() {
    for (const [id, s] of seats) if (s.role === 'chief') sawKey.add(id);
  }

  function afterMove(stepBefore) {
    if (game.step !== stepBefore) {
      marks = new Map();
      startPhaseClock();
    }
  }

  function takeSeat(id, team, role) {
    if (team === null) {
      if (!game) seats.delete(id);
      return;
    }
    if (team !== 0 && team !== 1) return;
    if (role !== 'chief' && role !== 'guess') return;
    const current = seats.get(id);
    const holder = [...seats].find(([other_, s]) => other_ !== id && s.team === team && s.role === 'chief');
    if (role === 'chief' && holder) {
      if (isPresent(roster().find((p) => p.id === holder[0]))) return;
      seats.delete(holder[0]);
    }
    if (game && game.phase !== 'over') {
      // Mid-round: only fill a vacant clue giver seat, or let a newcomer guess who never saw the key.
      if (game.coop && team !== game.home) return;
      if (role === 'guess' && (current || sawKey.has(id))) return;
      if (role === 'chief' && current && current.team !== team) return;
    }
    seats.set(id, { team, role });
    if (game) {
      noteKeyHolders();
      marks.delete(id);
      absentLeft = ABSENT_MS;
    }
  }

  function seatOf(id) {
    if (online) return seats.get(id) || { team: null, role: 'watch' };
    if (!game || offlineScreen !== 'game') return { team: null, role: 'watch' };
    return { team: game.team, role: game.phase === 'clue' ? 'chief' : 'guess' };
  }

  /** Every intent, local or remote, is validated here. */
  function handle(fromId, type, data) {
    const d = data && typeof data === 'object' ? data : {};
    if (online && !roster().some((p) => p.id === fromId)) return;
    if (type === 'wa:seat') {
      takeSeat(fromId, d.team === 0 || d.team === 1 ? d.team : null, d.role);
      publish();
      return;
    }
    if (!game || game.phase === 'over' || d.step !== game.step) return;
    const seat = seatOf(fromId);
    if (seat.team !== game.team) return;
    const before = game.step;

    if (type === 'wa:clue' && game.phase === 'clue' && seat.role === 'chief') {
      const word = String(d.word ?? '').trim();
      const num = Number.isInteger(d.num) && d.num >= UNLIMITED && d.num <= 9 ? d.num : null;
      const problem = num === null ? 'Ungültige Zahl' : clueError(word, game.words, game.shown);
      if (problem) {
        if (online && fromId !== net.selfId) net.send('wa:err', { msg: problem }, fromId);
        else errorLine.textContent = problem;
        return;
      }
      giveClue(game, word, num);
      afterMove(before);
      if (!online) offlineScreen = 'cover';
    } else if (type === 'wa:tap' && game.phase === 'guess' && seat.role === 'guess') {
      const i = d.i;
      if (!Number.isInteger(i) || i < 0 || i >= game.words.length || game.shown[i]) return;
      reveal(game, i, online ? nameOf(fromId) : '');
      marks = new Map();
      afterMove(before);
      if (!online && game.step !== before && game.phase !== 'over') offlineScreen = 'result';
    } else if (type === 'wa:pass' && game.phase === 'guess' && seat.role === 'guess' && game.guessed > 0) {
      endTurn(game, `${online ? `${nameOf(fromId)} beendet den Zug` : 'Zug beendet'}`);
      afterMove(before);
      if (!online) offlineScreen = game.phase === 'over' ? 'game' : 'cover';
    } else if (type === 'wa:mark' && online && game.phase === 'guess' && seat.role === 'guess') {
      const i = d.i;
      if (Number.isInteger(i) && i >= 0 && i < game.words.length && !game.shown[i]) marks.set(fromId, i);
      else marks.delete(fromId);
    } else {
      return;
    }
    publish();
  }

  function skipTurn(note) {
    const before = game.step;
    endTurn(game, note);
    afterMove(before);
    if (!online) offlineScreen = game.phase === 'over' ? 'game' : 'result';
    publish();
  }

  // ---------- views
  function publicGame(withKey) {
    if (!game) return null;
    const all = withKey || game.phase === 'over';
    return {
      round: game.round, cols: game.cols, rows: game.rows, words: game.words, shown: game.shown.slice(),
      key: game.key.map((k, i) => (all || game.shown[i] ? k : null)),
      phase: game.phase, team: game.team, step: game.step, clue: game.clue,
      guessed: game.guessed, allowed: game.allowed, log: game.log.slice(-40), winner: game.winner,
      reason: game.reason, coop: game.coop, home: game.home, note: game.note, last: game.last,
      rest: [remainingOf(game, 0), remainingOf(game, 1)],
    };
  }

  function viewFor(id) {
    const seat = seatOf(id);
    const isHost = !online || id === net.selfId;
    const playing = game && game.phase !== 'over';
    const withKey = playing
      ? (online ? seat.role === 'chief' : offlineScreen === 'game' && game.phase === 'clue')
      : false;
    const g = publicGame(withKey);
    const mine = playing && seat.team === game.team;
    const running = playing && settings.timer > 0 && (online || offlineScreen === 'game');
    const v = {
      screen: online ? (game ? 'game' : 'lobby') : (!game ? 'setup' : offlineScreen === 'cover' ? 'cover' : 'game'),
      result: !online && offlineScreen === 'result' && playing,
      settings,
      g,
      you: seat,
      host: isHost,
      hasKey: withKey,
      canClue: Boolean(mine && game.phase === 'clue' && seat.role === 'chief'),
      canGuess: Boolean(mine && game.phase === 'guess' && seat.role === 'guess'),
      remaining: running ? Math.max(0, left) : null,
      pins: [],
      vacant: [false, false],
      canJoin: false,
    };
    if (!online) return v;
    const players = roster();
    v.players = players.slice(0, 12).map((p) => ({
      id: p.id,
      name: String(p.name ?? '').slice(0, 24),
      host: Boolean(p.isHost),
      connected: isPresent(p),
      team: seats.get(p.id)?.team ?? null,
      role: seats.get(p.id)?.role ?? 'watch',
    }));
    v.check = startCheck();
    if (game) {
      v.vacant = [0, 1].map((t) => teamMembers(t, 'chief').length === 0 && !(game.coop && t !== game.home));
      v.canJoin = !seats.has(id) && !sawKey.has(id);
      if (seat.team === game.team) {
        v.pins = [...marks].filter(([who]) => who !== id)
          .map(([who, i]) => ({ i, letter: nameOf(who).slice(0, 1).toUpperCase() || '?' }));
      }
    }
    return v;
  }

  function flush() {
    flushTimer = 0;
    lastFlush = Date.now();
    for (const p of roster()) {
      if (p.id !== net.selfId && isPresent(p)) net.send('wa:view', viewFor(p.id), p.id);
    }
  }

  /** Called after every authoritative change. */
  function publish() {
    if (dead) return;
    if (online && !net.isHost) return;
    show(viewFor(online ? net.selfId : 'local'));
    if (!online || flushTimer) return;
    const wait = FLUSH_MS - (Date.now() - lastFlush);
    if (wait <= 0) flush();
    else flushTimer = later(flush, wait);
  }

  // ---------- intents from the local UI
  function act(type, data) {
    if (dead || paused) return;
    if (!online) handle('local', type, data);
    else if (net.isHost) handle(net.selfId, type, data);
    else net.send(type, data, roster().find((p) => p.isHost)?.id);
  }

  // ---------- rendering
  function show(next) {
    if (dead) return;
    if (view?.g?.shown.filter(Boolean).length !== next.g?.shown.filter(Boolean).length) pendingUntil = 0;
    const fresh = !view || view.screen !== next.screen || view.g?.round !== next.g?.round || view.g?.step !== next.g?.step;
    view = next;
    deadline = next.remaining === null ? 0 : Date.now() + next.remaining;
    if (fresh) {
      selected = -1;
      pendingUntil = 0;
      errorLine.textContent = '';
    } else if (next.g?.shown[selected]) {
      selected = -1; // a teammate revealed it first
    }
    playSounds(next);
    reportScore(next);

    panel.hidden = !(next.screen === 'setup' || next.screen === 'lobby');
    gameEl.hidden = next.screen !== 'game';
    cover.hidden = next.screen !== 'cover';
    if (!panel.hidden) renderPanel(next);
    if (!cover.hidden) renderCover(next);
    else cover.replaceChildren();
    if (!gameEl.hidden) renderGame(next);
    else board.replaceChildren();
  }

  function playSounds(v) {
    const g = v.g;
    if (!g) {
      seen = { step: 0, open: 0, round: null };
      return;
    }
    const open = g.shown.filter(Boolean).length;
    if (seen.round === g.round) {
      if (g.phase === 'over' && seen.step !== g.step) {
        if (g.reason === 'trap' || (online && v.you.team !== null && v.you.team !== g.winner)) sound?.gameover?.();
        else sound?.powerup?.();
      } else if (open > seen.open && g.last) {
        if (g.last.k === g.last.team) sound?.score?.();
        else sound?.hit?.();
      } else if (g.phase === 'guess' && seen.step !== g.step) {
        sound?.place?.();
      }
    }
    seen = { step: g.step, open, round: g.round };
  }

  function reportScore(v) {
    const g = v.g;
    let score = 0;
    if (g) {
      for (let i = 0; i < g.words.length; i++) {
        if (!g.shown[i]) continue;
        if (online ? g.key[i] === v.you.team : g.key[i] === 0 || g.key[i] === 1) score++;
      }
    }
    if (score !== lastScore) {
      lastScore = score;
      onScore?.(score);
    }
  }

  function segmented(label, options, value, key) {
    const wrap = el('div');
    wrap.appendChild(el('div', 'wa-label', label));
    const rail = el('div', 'wa-seg');
    rail.setAttribute('role', 'group');
    rail.setAttribute('aria-label', label);
    for (const [val, text] of options) {
      const b = button(text, '', () => changeSettings({ [key]: val }));
      b.setAttribute('aria-pressed', String(val === value));
      b.dataset.set = `${key}:${val}`;
      rail.appendChild(b);
    }
    wrap.appendChild(rail);
    return wrap;
  }

  function settingsBlock(v) {
    const s = v.settings;
    const timeLabel = (t) => (t ? `${t} s` : 'Aus');
    if (!v.host) {
      return [el('p', 'wa-sub',
        `Brett ${SIZE_LABELS[s.size]} · Fallen ${s.traps} · Zeit ${timeLabel(s.timer)} · Wörter: ${PACK_LABELS[s.pack]}`)];
    }
    return [
      segmented('Brett', Object.keys(SIZES).map((n) => [Number(n), SIZE_LABELS[n]]), s.size, 'size'),
      segmented('Fallen', TRAPS.map((n) => [n, String(n)]), s.traps, 'traps'),
      segmented('Zeit pro Phase', TIMERS.map((t) => [t, timeLabel(t)]), s.timer, 'timer'),
      segmented('Wörter', Object.keys(PACK_LABELS).map((p) => [p, PACK_LABELS[p]]), s.pack, 'pack'),
    ];
  }

  function rulesBlock() {
    const list = el('ul', 'wa-rules');
    list.append(
      el('li', '', 'Nur die Hinweisgeber sehen, welches Wort zu wem gehört.'),
      el('li', '', 'Hinweis: ein Wort und eine Zahl. Das Team darf bis zu Zahl + 1 Karten aufdecken.'),
      el('li', '', 'Eigene Karte: weiterraten. Sonst ist der Zug vorbei. Die Falle verliert sofort.'),
      el('li', '', touch ? 'Antippen wählt ein Wort, nochmal antippen deckt es auf.' : 'Ein Klick wählt ein Wort, ein zweiter deckt es auf.'),
    );
    return list;
  }

  function playerName(p) {
    const self = p.id === net.selfId;
    return el('span', `wa-name${self ? ' is-self' : ''}${p.connected ? '' : ' is-off'}`, self ? `${p.name} (du)` : p.name);
  }

  function renderPanel(v) {
    const scroll = panel.scrollTop;
    const focusKey = panel.contains(document.activeElement) ? document.activeElement.dataset.set : null;
    const sheet = el('div', 'wa-sheet');
    sheet.append(el('h2', 'wa-title', 'Wortagenten'),
      el('p', 'wa-sub', 'Zwei Teams suchen ihre Wörter mit Hinweisen aus nur einem Wort.'));

    if (v.screen === 'lobby') {
      const teams = el('div', 'wa-teams');
      for (const t of [0, 1]) {
        const box = el('section', `wa-team wa-t${t}`);
        const title = el('h3');
        title.append(mark(t), el('span', '', TEAM_NAMES[t]));
        box.appendChild(title);
        const chief = v.players.find((p) => p.team === t && p.role === 'chief');
        box.appendChild(el('div', 'wa-label', 'Hinweisgeber'));
        if (chief) box.appendChild(playerName(chief));
        if (!chief || !chief.connected) {
          const b = button('Übernehmen', 'wa-btn', () => act('wa:seat', { team: t, role: 'chief' }));
          b.dataset.set = `chief:${t}`;
          box.appendChild(b);
        }
        box.appendChild(el('div', 'wa-label', 'Rater'));
        const guessers = v.players.filter((p) => p.team === t && p.role === 'guess');
        guessers.forEach((p) => box.appendChild(playerName(p)));
        if (!guessers.some((p) => p.id === net.selfId)) {
          const b = button('Mitraten', 'wa-btn', () => act('wa:seat', { team: t, role: 'guess' }));
          b.dataset.set = `guess:${t}`;
          box.appendChild(b);
        }
        teams.appendChild(box);
      }
      sheet.appendChild(teams);

      const idle = v.players.filter((p) => p.team === null);
      if (idle.length) {
        const line = el('p', 'wa-sub', 'Zuschauer: ');
        idle.forEach((p, i) => {
          if (i) line.append(', ');
          line.appendChild(playerName(p));
        });
        sheet.appendChild(line);
      }
      if (v.players.some((p) => p.id === net.selfId && p.team !== null)) {
        sheet.appendChild(button('Nur zuschauen', 'wa-btn', () => act('wa:seat', { team: null })));
      }
    }

    sheet.append(...settingsBlock(v), rulesBlock());

    if (!online) {
      const go = button('Spiel starten', 'wa-btn is-primary', () => {
        sound?.click?.();
        newRound();
      });
      go.dataset.set = 'start';
      sheet.appendChild(go);
    } else if (v.host) {
      if (v.check.coop) {
        sheet.appendChild(el('p', 'wa-hint', 'Koop: Die Automatik spielt das andere Team und deckt nach jedem Zug eine Karte auf.'));
      } else if (!v.check.ok) {
        sheet.appendChild(el('p', 'wa-hint', 'Jedes Team braucht einen Hinweisgeber und mindestens einen Rater. Für Koop genügt ein volles Team.'));
      }
      const row = el('div', 'wa-row');
      const mix = button('Teams mischen', 'wa-btn', mixTeams);
      mix.dataset.set = 'mix';
      const go = button(v.check.coop ? 'Koop starten' : 'Spiel starten', 'wa-btn is-primary', () => {
        sound?.click?.();
        newRound();
      });
      go.dataset.set = 'start';
      go.disabled = !v.check.ok;
      row.append(mix, go);
      sheet.appendChild(row);
    } else {
      sheet.appendChild(el('p', 'wa-hint', 'Der Gastgeber startet die Runde.'));
    }
    if (online && net.code) {
      const invite = button('Einladungslink teilen', 'wa-btn', () => {
        root.dispatchEvent(new CustomEvent('spielzone:invite', { bubbles: true }));
      });
      invite.dataset.set = 'invite';
      sheet.append(el('p', 'wa-hint', `Raum ${(net.inviteCode ?? net.code)}`), invite);
    }

    panel.replaceChildren(sheet);
    panel.scrollTop = scroll;
    if (focusKey) panel.querySelector(`[data-set="${focusKey}"]`)?.focus({ preventScroll: true });
  }

  function mixTeams() {
    const ids = shuffle(roster().filter(isPresent).map((p) => p.id));
    seats = new Map();
    // With two or three players everyone plays on one team against the automatic opponent.
    const teamCount = ids.length < 4 ? 1 : 2;
    ids.forEach((id, i) => {
      seats.set(id, { team: i % teamCount, role: i < teamCount ? 'chief' : 'guess' });
    });
    sound?.card?.();
    publish();
  }

  function renderCover(v) {
    const g = v.g;
    const chief = g.phase === 'clue';
    const sheet = el('div', `wa-sheet wa-t${g.team}`);
    const big = mark(g.team);
    sheet.append(big,
      el('h2', 'wa-title', chief ? `Hinweisgeber ${TEAM_NAMES[g.team]}` : `Rateteam ${TEAM_NAMES[g.team]}`),
      el('p', 'wa-sub', chief
        ? 'Nimm das Gerät. Die anderen schauen jetzt weg.'
        : `Hinweis: ${g.clue.word} · ${g.clue.num === UNLIMITED ? '∞' : g.clue.num}`));
    if (g.note) sheet.appendChild(el('p', 'wa-hint', g.note));
    sheet.appendChild(button(chief ? 'Schlüssel ansehen' : 'Zum Ratebrett', 'wa-btn is-primary', () => {
      sound?.click?.();
      offlineScreen = 'game';
      publish();
    }));
    sheet.appendChild(button('Einstellungen', 'wa-btn', toLobby));
    cover.replaceChildren(sheet);
  }

  function renderGame(v) {
    const g = v.g;
    renderHead(v);
    renderStatus(v);
    renderBoard(v);
    renderActions(v);
    renderLog(g);
    requestAnimationFrame(fitWords);
  }

  function renderHead(v) {
    const g = v.g;
    const boxes = [0, 1].map((t) => {
      const box = el('div', `wa-score wa-t${t}${g.phase !== 'over' && g.team === t ? ' is-turn' : ''}`);
      const auto = g.coop && t !== g.home;
      box.append(mark(t), el('span', 'wa-score-name', auto ? 'Automatik' : TEAM_NAMES[t]), el('b', '', String(g.rest[t])));
      box.title = `Team ${TEAM_NAMES[t]}: noch ${g.rest[t]} Wörter`;
      return box;
    });
    const you = el('div', 'wa-you');
    if (!online) {
      you.append(el('span', '', 'Ein Gerät'));
    } else if (v.you.role === 'watch') {
      you.append(el('span', '', 'Du schaust zu'));
    } else {
      you.append(el('span', '', v.you.role === 'chief' ? 'Du: Hinweisgeber' : 'Du: Rater'),
        el('span', '', `Team ${TEAM_NAMES[v.you.team]}`));
    }
    head.replaceChildren(boxes[0], you, boxes[1]);
  }

  function renderStatus(v) {
    const g = v.g;
    status.className = `wa-status wa-t${g.phase === 'over' ? g.winner : g.team}`;
    clueLine.replaceChildren();
    if (g.phase === 'over') {
      phaseText.textContent = 'Runde vorbei';
    } else if (v.result) {
      phaseText.textContent = 'Zugwechsel';
    } else if (g.phase === 'clue') {
      phaseText.textContent = v.canClue ? 'Gib deinem Team einen Hinweis' : `${TEAM_NAMES[g.team]} wartet auf den Hinweis`;
    } else {
      const open = g.allowed >= 99 ? 'beliebig viele Versuche' : `noch ${g.allowed - g.guessed} ${g.allowed - g.guessed === 1 ? 'Versuch' : 'Versuche'}`;
      phaseText.textContent = `${TEAM_NAMES[g.team]} rät · ${open}`;
      clueLine.append(el('span', '', g.clue.word), el('b', '', g.clue.num === UNLIMITED ? '∞' : String(g.clue.num)));
    }
    noteLine.textContent = g.note;
    updateTime();
  }

  function updateTime() {
    if (!deadline || !view?.g || view.g.phase === 'over') {
      timeText.textContent = '';
      return;
    }
    const ms = paused ? view.remaining : deadline - Date.now();
    timeText.textContent = fmtTime(ms);
    timeText.classList.toggle('is-low', ms < 11000);
  }

  function renderBoard(v) {
    const g = v.g;
    board.style.setProperty('--cols', g.cols);
    board.style.setProperty('--rows', g.rows);
    if (board.dataset.round !== g.round || board.children.length !== g.words.length) {
      board.dataset.round = g.round;
      board.replaceChildren(...g.words.map((word, i) => {
        const card = button('', 'wa-card', () => tapCard(i));
        card.append(el('span', 'wa-card-word', word));
        return card;
      }));
    }
    const over = g.phase === 'over';
    g.words.forEach((word, i) => {
      const card = board.children[i];
      const k = g.key[i];
      const shown = g.shown[i];
      // Keep revealed nodes' classes stable so the flip animation runs only once.
      const classes = ['wa-card'];
      if (k !== null) classes.push(`wa-t${k}`);
      if (shown) classes.push('is-shown');
      else if (k !== null) classes.push('is-key');
      if (shown && v.hasKey && !over) classes.push('is-dim');
      const live = v.canGuess && !shown;
      if (live) classes.push('is-live');
      if (live && i === selected) classes.push('is-sel');
      const cls = classes.join(' ');
      if (card.className !== cls) card.className = cls;
      card.disabled = !live;
      card.querySelector('.wa-mark')?.remove();
      card.querySelector('.wa-pins')?.remove();
      if (k !== null) card.appendChild(mark(k));
      const pins = v.pins.filter((p) => p.i === i);
      if (pins.length && !shown) {
        const wrap = el('span', 'wa-pins');
        pins.slice(0, 4).forEach((p) => wrap.appendChild(el('span', 'wa-pin', p.letter)));
        card.appendChild(wrap);
      }
      const owner = k === null ? 'verdeckt' : k === NEUTRAL ? 'neutral' : k === TRAP ? 'Falle' : TEAM_NAMES[k];
      card.setAttribute('aria-label', `${word}, ${owner}${shown ? ', aufgedeckt' : ''}`);
    });
  }

  function tapCard(i) {
    if (!view?.canGuess || view.g.shown[i] || paused) return;
    if (selected === i) {
      if (Date.now() - selectedAt > 250) confirmTap();
      return;
    }
    selected = i;
    selectedAt = Date.now();
    sound?.click?.();
    renderBoard(view);
    renderActions(view);
    if (online) act('wa:mark', { i, step: view.g.step });
  }

  function confirmTap() {
    if (selected < 0 || !view?.canGuess || Date.now() < pendingUntil) return;
    pendingUntil = Date.now() + 1200;
    const i = selected;
    selected = -1;
    sound?.card?.();
    act('wa:tap', { i, step: view.g.step });
  }

  function renderActions(v) {
    const g = v.g;
    form.hidden = !v.canClue;
    if (v.canClue && formStep !== `${g.round}:${g.step}`) {
      formStep = `${g.round}:${g.step}`;
      input.value = '';
      clueNum = 1;
      numOut.textContent = '1';
    }
    const items = [];
    const hint = (text) => items.push(el('div', 'wa-hint', text));

    if (g.phase === 'over') {
      const res = el('div', `wa-result wa-t${g.winner}`);
      let title = `${TEAM_NAMES[g.winner]} gewinnt`;
      if (g.coop) title = g.winner === g.home ? 'Gewonnen' : 'Verloren';
      else if (online && v.you.team !== null) title = v.you.team === g.winner ? 'Gewonnen' : 'Verloren';
      const why = g.reason === 'trap'
        ? `${TEAM_NAMES[other(g.winner)]} ist in die Falle getappt.`
        : `${g.coop && g.winner !== g.home ? 'Die Automatik' : `Team ${TEAM_NAMES[g.winner]}`} hat alle Wörter gefunden.`;
      res.append(el('strong', '', title), el('span', '', why));
      items.push(res);
      if (v.host) {
        const row = el('div', 'wa-row');
        row.append(button(online ? 'Zur Lobby' : 'Einstellungen', 'wa-btn', toLobby),
          button('Revanche', 'wa-btn is-primary', () => {
            sound?.click?.();
            newRound();
          }));
        items.push(row);
      } else {
        hint('Der Gastgeber startet die Revanche.');
      }
    } else if (v.result) {
      items.push(button('Gerät weitergeben', 'wa-btn is-primary', () => {
        offlineScreen = 'cover';
        publish();
      }));
    } else if (v.canGuess) {
      const row = el('div', 'wa-row');
      const pass = button('Zug beenden', 'wa-btn', () => act('wa:pass', { step: view.g.step }));
      pass.disabled = g.guessed < 1;
      const go = button(selected >= 0 ? `„${g.words[selected]}“ aufdecken` : 'Wort wählen', 'wa-btn is-primary', confirmTap);
      go.disabled = selected < 0;
      row.append(pass, go);
      items.push(row);
    } else if (online && !v.canClue) {
      const chiefMissing = v.vacant[g.team];
      const guessersMissing = !v.players.some((p) => p.team === g.team && p.role === 'guess' && p.connected);
      if (g.phase === 'clue' && chiefMissing) hint('Der Hinweisgeber fehlt. Ohne Ersatz wird der Zug übersprungen.');
      else if (g.phase === 'guess' && guessersMissing) hint('Es fehlt ein Rater. Ohne Ersatz wird der Zug übersprungen.');
      else if (g.phase === 'guess') hint(v.you.team === g.team ? 'Dein Team rät. Du darfst nichts verraten.' : `${TEAM_NAMES[g.team]} ist am Zug.`);
      else hint(v.you.role === 'chief' ? 'Das andere Team ist am Zug.' : 'Gleich kommt der Hinweis.');
    }

    if (online && g.phase !== 'over') {
      const row = el('div', 'wa-row');
      for (const t of [0, 1]) {
        const mayLead = v.vacant[t] && (v.you.team === null || v.you.team === t);
        if (mayLead) row.appendChild(button(`Hinweisgeber ${TEAM_NAMES[t]} werden`, 'wa-btn', () => act('wa:seat', { team: t, role: 'chief' })));
      }
      if (v.canJoin) {
        for (const t of [0, 1]) {
          if (g.coop && t !== g.home) continue;
          row.appendChild(button(`Bei ${TEAM_NAMES[t]} raten`, 'wa-btn', () => act('wa:seat', { team: t, role: 'guess' })));
        }
      }
      if (row.children.length) items.push(row);
      if (v.host) {
        const back = button('Runde abbrechen', 'wa-btn', () => {
          if (back.dataset.armed) toLobby();
          else {
            back.dataset.armed = '1';
            back.textContent = 'Wirklich abbrechen?';
          }
        });
        items.push(back);
      }
    }
    extra.replaceChildren(...items);
  }

  function renderLog(g) {
    if (!g.log.length) {
      logBox.replaceChildren(el('div', 'wa-log-empty', 'Noch keine Hinweise'));
      return;
    }
    const list = el('ol');
    list.setAttribute('aria-label', 'Hinweisverlauf');
    for (let n = g.log.length - 1; n >= 0; n--) {
      const entry = g.log[n];
      const li = el('li', `wa-t${entry.team}`);
      li.append(mark(entry.team), el('span', 'wa-log-clue', entry.auto ? 'Automatik' : `${entry.word} · ${entry.num === UNLIMITED ? '∞' : entry.num}`));
      for (const pick of entry.picks) li.appendChild(el('span', `wa-chip wa-t${pick.k}`, pick.w));
      list.appendChild(li);
    }
    logBox.replaceChildren(list);
  }

  // ---------- word fitting: one line per card, never below 11px
  // Measured in the DOM: system fonts track differently per size, so canvas metrics run short.
  function fitWords() {
    if (dead || gameEl.hidden || !board.children.length) return;
    const width = board.children[0].clientWidth - 4;
    if (width <= 0) return;
    const max = Math.min(19, Math.max(13, width / 7));
    for (const card of board.children) {
      const span = card.firstElementChild;
      if (span.dataset.fit === String(width)) continue;
      span.dataset.fit = String(width);
      span.style.whiteSpace = '';
      let size = max;
      span.style.fontSize = `${size}px`;
      while (size > 11 && span.scrollWidth > width) {
        size = Math.max(11, size - 0.5);
        span.style.fontSize = `${size}px`;
      }
      // Extremely narrow cards: break the word instead of cutting it off.
      if (span.scrollWidth > width) span.style.whiteSpace = 'normal';
    }
  }
  const resizer = new ResizeObserver(fitWords);
  resizer.observe(board);
  offs.push(() => resizer.disconnect());

  // ---------- clock: a worker keeps ticking in background tabs
  function tick() {
    if (dead) return;
    const now = Date.now();
    const dt = now - lastTick;
    lastTick = now;
    updateTime();
    if (online && !net.isHost) {
      syncWait -= dt;
      if (!view && syncWait <= 0) {
        syncWait = 1000;
        net.send('sync', {});
      }
      return;
    }
    if (paused || !game || game.phase === 'over') return;
    if (settings.timer && (online || offlineScreen === 'game')) {
      left -= dt;
      if (left <= 0) {
        skipTurn('Die Zeit ist abgelaufen');
        return;
      }
    }
    if (online) {
      const role = game.phase === 'clue' ? 'chief' : 'guess';
      if (teamMembers(game.team, role).length) absentLeft = ABSENT_MS;
      else {
        absentLeft -= dt;
        if (absentLeft <= 0) skipTurn(`${TEAM_NAMES[game.team]} war nicht da`);
      }
    }
  }

  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 250);'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = tick;
    offs.push(() => worker.terminate());
  } catch {
    const id = setInterval(tick, 250);
    offs.push(() => clearInterval(id));
  }

  // Offline: leaving the app must not leave the key on screen.
  function hideKey() {
    if (!online && game && game.phase === 'clue' && offlineScreen === 'game') {
      offlineScreen = 'cover';
      publish();
    }
  }
  const onVisibility = () => {
    if (document.hidden) hideKey();
  };
  document.addEventListener('visibilitychange', onVisibility);
  offs.push(() => document.removeEventListener('visibilitychange', onVisibility));

  // ---------- network
  if (online) {
    const fromHost = (from) => roster().some((p) => p.id === from && p.isHost);
    offs.push(net.on('sync', (_data, from) => {
      if (!net.isHost || Date.now() - (lastSync.get(from) || 0) < 400) return;
      if (!roster().some((p) => p.id === from)) return;
      lastSync.set(from, Date.now());
      net.send('wa:view', viewFor(from), from);
    }));
    for (const type of ['wa:seat', 'wa:clue', 'wa:tap', 'wa:pass', 'wa:mark']) {
      offs.push(net.on(type, (data, from) => {
        if (net.isHost) handle(from, type, data);
      }));
    }
    offs.push(net.on('wa:view', (data, from) => {
      if (net.isHost || !fromHost(from) || !data || typeof data !== 'object') return;
      show(data);
    }));
    offs.push(net.on('wa:err', (data, from) => {
      if (fromHost(from)) errorLine.textContent = String(data?.msg ?? '');
    }));
    offs.push(net.onPlayers((players) => {
      if (!net.isHost) return;
      if (!game) for (const id of [...seats.keys()]) if (!players.some((p) => p.id === id)) seats.delete(id);
      publish();
    }));
  }

  // ---------- start
  if (!online || net.isHost) publish();
  else {
    panel.hidden = false;
    gameEl.hidden = true;
    cover.hidden = true;
    const sheet = el('div', 'wa-sheet');
    sheet.append(el('h2', 'wa-title', 'Wortagenten'), el('p', 'wa-sub', 'Verbinde mit dem Gastgeber …'));
    panel.replaceChildren(sheet);
    syncWait = 1000;
    net.send('sync', {});
  }

  return {
    restart() {
      if (dead || (online && !net.isHost)) return;
      paused = false;
      if (game) newRound();
      else publish();
    },
    setPaused(value) {
      const next = Boolean(value);
      if (dead || paused === next) return;
      if (next) {
        tick();
        paused = true;
        hideKey();
      } else {
        paused = false;
        lastTick = Date.now();
        publish();
      }
    },
    destroy() {
      if (dead) return;
      dead = true;
      offs.forEach((off) => off?.());
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      root.remove();
    },
  };
}
