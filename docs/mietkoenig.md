# Skyline Tycoon: Bauplan

Immobilienspiel in einer erfundenen Metropole bei Nacht. ID und Export heißen weiter `mietkoenig` / `mountMietkoenig`.
Das Spielprinzip (würfeln, kaufen, Miete, ausbauen, handeln) ist bekannt, die Ausgestaltung ist eigen: Rundkurs, Viertel,
Namen, Preis- und Mietwerte, Kartentexte und -wirkungen, Eckfelder, Figuren und Brettbild. Bitte nichts davon wieder an ein
bekanntes Brett annähern. Währung: `Cr`.

| Datei | Inhalt |
|---|---|
| `data.js` | Felder, Viertel, Karten, Marktlagen, Aufträge, Figuren, Farben |
| `engine.js` | Regeln, rein und ohne DOM, Zustand als JSON, Zufall aus dem Seed |
| `bot.js` | `chooseAction(state, pid)` für `leicht`, `mittel`, `schwer` |
| `index.js` | Einbau, Ablauf, Eingaben, Speichern, Online |
| `ui.js`, `ui.css.js` | Ansichten als HTML-Text, Stil (Präfix `mk-`) |
| `board3d.js`, `boardart.js`, `pieces.js` | 3D-Brett, gedruckte Flächen, Figuren, Gebäude und Licht |

Tests: `node docs/tests/mietkoenig.test.mjs`, große Läufe `… sim 900 0` (Anzahl, Startwert).

## Brett

36 Felder, 9 je Seite mit Ecke. Ecken: 0 Gründerplatz (220 Kapital), 9 Prüfamt, 18 Rooftop, 27 Vorladung. Sieben Viertel: Docks (2),
Campus (3), Riverside (3), Nachtmarkt (3), Downtown (3), Atelierviertel (4), Panorama (3). Dazu drei Verkehrsknoten und zwei
Versorger. Teure und günstige Viertel wechseln sich ab. Mieten entstehen aus Preis und Baukosten (`LADDER` in `data.js`).
Je 14 Karten „Schlagzeile“ und „Insider“.

`SPACES[i]`: `{ i, type, name, lines, code, group?, price?, rent?, house?, mortgage?, amount?, each? }`. `lines` ist der Aufdruck mit
Trennstrich, `code` das Kürzel für kleine Darstellung. `type`: `go street station utility tax chance chest jail parking gotojail`.

## Regeln (`DEFAULT_RULES`)

`startMoney 1600, auction true, freeParkingPot false, doubleOnGo false, evenBuild true, speed 'normal'|'kurz', timeLimitMin 0,
market false, missions false, projects false`. Die letzten drei sind die Zusatzregeln, „Tycoon“ schaltet alle ein.

- Ausbau in vier Stufen plus Skyscraper (`houses` 1–4, 5). Vorrat der Bank 36 und 10, bei Knappheit wird geboten.
- Hypothek 55 % des Preises, Gebühr 12 % beim Ablösen und beim Übernehmen. Prüfamt: Pasch, 60 Cr oder Freikarte, höchstens drei Versuche.
- `kurz`: drei Grundstücke zum Start, Skyscraper nach drei Stufen, Ende bei der ersten Insolvenz oder nach 15 Runden.
- `market`: alle zwei Runden eine neue Marktlage, die nächste ist angekündigt. `missions`: drei offene Aufträge, die Prämie bekommt, wer zuerst
  fertig ist. `projects`: Knoten und Versorger lassen sich einmal erweitern, die Miete verdoppelt sich.
- Insolvenz geht erst, wenn Verkaufen und Beleihen nicht reichen. Der Besitz geht an den Gläubiger oder die Bank.

## engine.js

`createGame({ players, rules, seed, first })`, `act(state, pid, action) -> { state, events }`, `legal(state, pid)`, `waitingFor(state)`,
`publicView(state)`, `endByTime(state)`, `checkTrade(state, von, angebot)`, `tradesTo/tradesFrom(state, pid)`, `netWorth`, `rentFor`, `maxRaise`,
`buildCost`, `unmortgageCost`, `propsOf`, `groupOwned`. `act` lässt die Eingabe unverändert und wirft Fehler mit `.code` und fertigem deutschem Satz.

- `phase`: `roll buy auction card debt end over`. `waitingFor` nennt genau eine Person. Offene Angebote halten das Spiel nie an.
- `tick` zählt nur Schritte des Hauptablaufs (würfeln, kaufen, bieten …). Daran erkennt der Host verspätete Klicks von Gästen.
- `manage { levels: { Feld: Stufe }, loans: { Feld: bool } }` führt einen ganzen Bauplan auf einmal aus oder gar nicht. Reihenfolge: verkaufen,
  beleihen, ablösen, bauen. Geht jederzeit, auch außerhalb des eigenen Zuges. In einer Grundstücksversteigerung nur verkaufen und
  beleihen, in einer Versteigerung um die letzte Ausbaustufe gar nicht, bei offenen Schulden baut niemand.
- `trades`: höchstens ein Angebot je Paar, jederzeit möglich, verfällt nach zwei Runden, höchstens 12 Angebote je Person und Zug. Ein
  `offerTrade` zurück an den Absender ist ein Gegenangebot (`counter: true`). Annehmen geht nicht während einer Versteigerung.
- `stats`: `visits[]`, `earned{Feld}`, `income{pid}`, `spent{pid}`. `log`: letzte 120 Zeilen mit `turn`.
- `publicView` lässt `rng`, `decks`, `tradeMemo` und den Vorrat an Aufträgen weg. Probeläufe mit `act` gehen darauf, außer Würfeln und Kartenziehen.
- Ereignisse: `dice move jump money buy rent tax card build sell owner mortgage jail auctionStart bid pass auctionEnd trade market mission bankrupt turn over`.
  Geld bewegen nur `money`-Ereignisse.

## Ablauf und Online (index.js)

- `T` echter Stand (nur beim Rechner), `L` neuester bekannter Stand, `S` gezeigter Stand. Bauen und Handeln rechnen mit `L`.
- Nachrichten: `mk.voll` (ganzer Stand), `mk.ev` (Ereignisse, Stand, neue Protokollzeilen), `mk.zug { a, tick }`, `mk.nein`, `mk.uhr`, `mk.weg`, `mk.raum`,
  `mk.platz`, `mk.sync`, `mk.da`. Fehlt dem Gast eine Nummer `v`, fragt er mit `mk.sync` nach.
- Getrennte Personen: nach 20 s spielt ein zurückhaltender Bot weiter, Angebote an sie werden abgelehnt. Wer zurückkommt, übernimmt wieder.
- Speicher: `mietkoenig_partie_2`, `…_runde_2`, `…_einstellungen_2` lokal, `mietkoenig_raum2_<Code>` je Sitzung. Alte Stände werden ignoriert.

## board3d.js

`createBoard(container, { onSpace, onDiceClick, onStep, onBounce, onFx, onCamera })` liefert `sync play skip highlight setInsets setDiceReady setAttract
setSpeed setPaused setCamera getCamera setFlat rotate screenPoint inspect destroy`. Wirft ohne WebGL, dann nimmt `index.js` `createFlatBoard` aus `ui.js`.

- `setCamera('ganz' | 'figur', pid | 'feld', nummer)`. Jede Geste macht die Kamera `frei`, und frei bleibt sie bis zum nächsten Knopfdruck. Das Spiel
  bewegt sie nie von sich aus.
- Ein Finger oder linke Maustaste verschiebt, zwei Finger zoomen und drehen, Rad zoomt, rechte Taste oder Umschalt dreht und neigt.
- Die Schrift dreht sich in Viertelschritten zur Kamera. Ist ein Feld schmaler als etwa 52 px, stehen Kürzel statt Namen.
- `play()` hängt nie: `skip()`, Pause, verdeckter Tab und eine Notuhr lösen alles auf. Nach jeder Ereignisliste einmal `sync()`.
