# Mietkönig: Bauplan

Das klassische Straßen-Handelsspiel mit den vollständigen Originalregeln (deutsche Standardregeln). Regeln, Preise,
Mieten und Feldanordnung exakt wie beim Vorbild. Eigene Namen, eigene Kartentexte, eigene Gestaltung: keine
geschützten Namen, Logos, Figuren oder abgeschriebenen Kartentexte (kein "Monopoly", kein Mann mit Zylinder, keine
"Schlossallee"). Währung: "M".

Dateien (je ein Besitzer):
- Regel-Agent: `data.js`, `engine.js`, `bot.js`, Tests in `docs/tests/mietkoenig.test.mjs`
- Brett-Agent: `board3d.js`, `pieces.js`
- UI-Agent: `index.js` (mount, Ablauf, Online), `ui.js`, `ui.css.js`

## data.js

`SPACES`: 40 Einträge, Index = Position (0 = Los, 10 = Gefängnis/Nur zu Besuch, 20 = Frei Parken, 30 = Gehe ins Gefängnis).
`{ i, type, name, short, group?, price?, rent?, house?, mortgage?, amount? }`
- `type`: `go street station utility tax chance chest jail parking gotojail`
- `street.rent` = [ohne Haus, 1, 2, 3, 4 Häuser, Hotel]; bei vollständiger Farbgruppe ohne Häuser doppelte Grundmiete.
- `short`: höchstens 14 Zeichen für das Brett.
`GROUPS`: `{ braun, hellblau, pink, orange, rot, gelb, gruen, dunkelblau, bahnhof, werk }` je `{ name, color, spaces: [i…] }`
`CARDS`: `{ chance: [16], chest: [16] }`, je `{ id, text, … Wirkung }`; dieselben 16+16 Wirkungen wie im Original, Text selbst verfasst.
`TOKENS`: `[{ id, name }]`, 8 Stück: `traktor ente koffer rakete kaktus kessel sofa gitarre`.
`COLORS`: 6 gut unterscheidbare Spielerfarben (Hex).

## engine.js (rein, kein DOM, JSON-Zustand, kein Date/Math.random außerhalb des Seeds)

```js
createGame({ players: [{ id, name, color, token, bot: null|'leicht'|'mittel'|'schwer' }], rules, seed }) -> state
act(state, playerId, action) -> { state, events }   // wirft Error mit .code bei unerlaubter Aktion; Eingabe bleibt unverändert
legal(state, playerId) -> [{ type, … }]             // alles, was diese Person JETZT darf (für Knöpfe und Bots)
waitingFor(state) -> [playerId…]                    // auf wen das Spiel gerade wartet
publicView(state, playerId) -> state                // ohne Seed und Kartenreihenfolge
netWorth(state, playerId), rentFor(state, spaceIndex, diceSum), groupOwned(state, playerId, group)
```

`rules` (Voreinstellung = offizielle Regeln): `{ startMoney:1500, auction:true, freeParkingPot:false, doubleOnGo:false,
evenBuild:true, speed:'normal'|'kurz', timeLimitMin:0 }`. `kurz` = offizielle Kurzspiel-Variante (Straßen vorab verteilt,
früheres Ende). Alle Regeln auch: Haus-/Hotelvorrat 32/12 mit Versteigerung bei Knappheit, Pasch (3× = Gefängnis),
Gefängnis (würfeln, 50 zahlen, Freikarte, nach 3 Versuchen zahlen), Hypotheken (10 % Zinsen, auch beim Übertragen),
gleichmäßig bauen/verkaufen, Schulden mit Verkaufen/Beleihen/Handeln, Bankrott an Spieler oder Bank (dann Versteigerung).

`state`:
```js
{ v, turn, phase, order: [pid…], current: pid, dice: [a,b]|null, doubles: 0..2, canRollAgain,
  players: { [pid]: { id, name, color, token, bot, money, pos, jail: 0|1..3, jailCards: ['chance'|'chest'], out: false, rank: null } },
  props: { [spaceIndex]: { owner: pid, houses: 0..5, mortgaged: bool } },   // nur Felder mit Besitzer; 5 = Hotel
  bank: { houses, hotels }, pot, card: null|{ deck, id, text, pid },
  auction: null|{ kind:'space'|'house'|'hotel', space, high, highBy, active:[pid…], turn: pid },
  trade: null|{ id, from, to, give:{money,props:[…],jailCards:n}, take:{…} },
  debt: null|{ pid, amount, to: pid|'bank'|'pot', reason }, rules, winner: null|pid, log: [{ n, text, pid }] /* letzte 80 */ }
```
`phase`: `roll` (würfeln oder Gefängnis-Optionen) · `buy` · `auction` · `card` (Karte bestätigen) · `debt` · `end` (Zug beenden,
bauen, handeln) · `over`. Handel (`trade`) kann in `roll`, `end`, `debt` offen sein.

`action.type`: `roll`, `payJail`, `useJailCard`, `buy`, `decline`, `bid {amount}`, `pass`, `ackCard`, `build {space}`,
`sell {space}`, `mortgage {space}`, `unmortgage {space}`, `offerTrade {to, give, take}`, `acceptTrade {id}`, `rejectTrade {id}`,
`cancelTrade {id}`, `payDebt`, `bankrupt`, `endTurn`, `resign`, `buyHouseAuction`-Fälle laufen über `auction`.

`events` (in Reihenfolge abzuspielen; `state` ist schon der Endstand):
`{t:'dice',pid,dice,doubles}` `{t:'move',pid,from,to,path:[…],dir:1|-1}` `{t:'jump',pid,from,to}` (Gefängnis)
`{t:'money',pid,delta,reason,other}` `{t:'buy',pid,space,price}` `{t:'rent',from,to,space,amount}` `{t:'tax',pid,amount}`
`{t:'card',pid,deck,id,text}` `{t:'build',space,houses,pid}` `{t:'sell',space,houses,pid}` `{t:'mortgage',space,on,pid}`
`{t:'owner',space,from,to}` `{t:'jail',pid,in:bool}` `{t:'auctionStart',…}` `{t:'bid',pid,amount}` `{t:'auctionEnd',winner,space,amount}`
`{t:'trade',from,to,status}` `{t:'bankrupt',pid,to}` `{t:'turn',pid}` `{t:'over',winner}`

## bot.js

`chooseAction(state, playerId) -> action` (nie illegal, nie Endlosschleife). `leicht` kauft fast alles planlos, `mittel` hält Reserve
und baut sinnvoll, `schwer` bewertet Gruppen/Mietertrag/Häuserknappheit, bietet taktisch, schlägt eigene Tauschgeschäfte vor
und erkennt schlechte. Bots nehmen nur Tauschgeschäfte an, die ihnen nützen.

## board3d.js

```js
createBoard(container, { onSpace(index), onDiceClick() }) -> {
  sync(state)                 // Szene sofort auf state bringen (Start, Neuverbindung)
  play(event, state) -> Promise   // ein Ereignis animieren (dice, move, jump, build, sell, owner, mortgage, buy, card, jail, bankrupt, over)
  focus(index|null), setCamera('uebersicht'|'folgen'|'oben'), highlight([index…]), setInsets({top,right,bottom,left}),
  setPaused(b), skip(), destroy() }
```
Unbekannte Ereignisse sofort auflösen. `skip()` beendet laufende Animationen sofort. `setInsets` = von der UI verdeckte Ränder in
px; das Brett bleibt im freien Bereich sichtbar. Das Brett zeichnet Feldnamen, Preise, Farbbalken, Häuser, Hotels, Figuren,
Besitzmarken in Spielerfarbe, Hypothek-Zustand, zwei Kartenstapel, zwei Würfel. Geld, Urkunden, Dialoge, Protokoll macht die UI.

Zum unabhängigen Entwickeln: Brett- und UI-Agent arbeiten gegen diesen Vertrag und legen, solange die Nachbardatei fehlt,
eigene Attrappen im Scratchpad an. Fehlt etwas im Vertrag: sinnvoll ergänzen und hier eintragen (nur anfügen, nichts umdefinieren).

## Ergänzungen vom UI-Agent (Wünsche an die Nachbarn, bitte hier anpassen, falls anders gelöst)

engine.js:
- `Error.message` aus `act()` auf Deutsch, Du-Form, direkt anzeigbar. Die UI ruft `act()` probeweise auf, um zu begründen, warum
  Bauen/Verkaufen/Beleihen gerade nicht geht; das muss (außer für `roll`) auch mit einem `publicView`-Zustand laufen.
- `endByTime(state) -> { state, events }`: Zeitlimit erreicht (die Uhr führt die UI). Rangliste nach `netWorth`, Event
  `{t:'over', winner, reason:'zeit'}`.
- `offerTrade` auch für Spieler, die nicht dran sind (Phasen `roll`/`end`/`debt`, solange kein Handel offen ist). Gegenangebot: ist ein
  Handel offen, darf der Empfänger `offerTrade { to: <Anbieter>, give, take }` schicken; ersetzt das alte (Event `status:'counter'`).
- `players[pid].rank` am Ende für alle gesetzt (1 = Sieger).

board3d.js (alles optional, die UI prüft, ob es vorhanden ist):
- `setSpeed(faktor)` für `play()`: 0.7 gemütlich, 1 normal, 1.9 schnell.
- Optionen `onStep()` je Feld beim Ziehen und `onBounce(strength)` beim Würfeln (Töne macht die UI).
- Der Container ist die ganze Spielfläche, auch hinter den Papier-Karten der UI: Tisch bis an alle Ränder, `setInsets` weich nachführen.
- `play()` hängt nie: `skip()`, `setPaused(true)` und verdeckter Tab lösen laufende Promises auf.
- `sync()` muss auch mit einem frischen `createGame`-Zustand während der Vorbereitung funktionieren (Figur/Farbe wechselt live).

## Ergänzungen vom Regel-Agent (so ist es in data.js, engine.js und bot.js umgesetzt)

Regelgrundlage: Hasbro-Anleitung 00009 und die deutsche Anleitung einer Lizenzausgabe von 2025. Wo beide abweichen, gilt die
deutsche (Anfangsgebot 10), nur die 10 % Zinsen beim Übernehmen beliehener Grundstücke folgen der ausführlicheren Hasbro-Fassung.

data.js: zusätzlich `DECKS { chance:{name}, chest:{name} }` (Überraschung, Stadtkasse). `station.rent` = Miete bei 1–4 Bahnhöfen,
`utility.rent` = Faktor auf die Augen bei 1 bzw. 2 Werken. Kartenwirkungen stehen als Kommentar über `CARDS`.

engine.js, weitere Exporte: `endByTime(state)` (nur der Host ruft es auf), `checkTrade(state, vonPid, {to, give, take}) -> { ok, code,
message, fees:{[pid]: Zinsen} }`, `propsOf(state, pid)`, `maxRaise(state, pid)`, `unmortgageCost(state, feld)`, `DEFAULT_RULES`,
`MIN_BID`, `MAX_OFFERS`, `JAIL_FINE`.

- `createGame` braucht `seed` (Zahl oder Text), sonst Fehler `setup`. Wer anfängt, wird ausgelost (`state.current`, nicht `order[0]`);
  `first: pid` legt es fest. 2 bis 6 Personen.
- Nach einem Pasch geht es direkt in Phase `roll` (mit `canRollAgain: true`), nicht in `end`.
- `legal()`-Einträge kann man direkt an `act()` geben. Zusatzfelder: `build {cost, houses}`, `sell {refund, changes:{feld: häuser}}`,
  `mortgage {refund}`, `unmortgage {cost}`, `buy {cost}`, `bid {amount, min, max}`. Ausnahme `offerTrade {partners}`: nur Hinweis.
- `sell` baut bei Häusermangel gleich mehrere Straßen der Gruppe ab (`changes` zeigen), je Straße ein `sell`-Ereignis.
- Wer nicht dran ist, darf bauen, verkaufen, beleihen, ablösen in `end` und in `roll` vor dem ersten Wurf (`dice === null`). Handel
  anbieten dürfen alle in `roll`/`end`, in `debt` nur mit der verschuldeten Person. Die Person am Zug darf in `buy` und beim Bieten auf
  Grundstücke auch verkaufen und beleihen, um flüssig zu werden.
- Ist ein Handel offen, sind Bauen/Verkaufen/Beleihen für beide Beteiligten gesperrt. Würfeln, Zugende und `payDebt` beenden ihn
  (`status:'cancelled'`). Höchstens 12 Angebote je Person und Zug. `trade.status`: `offered accepted rejected cancelled counter`.
- `waitingFor` bei Handel: der Empfänger; bei Handel zwischen Unbeteiligten zusätzlich ein Mensch am Zug.
- `bankrupt` geht nur, wenn Verkaufen und Beleihen nicht mehr reichen. `resign` geht immer; wer dabei Schulden hat, übergibt dem Gläubiger.
- `auction` zusätzlich `min` (nächstes Mindestgebot), `by` und `place` bei Haus/Hotel. Gebote auf Haus/Hotel dürfen `space` nennen
  (Auswahl in `legal().bid.spaces`), sonst wählt die Engine. Wer nicht mithalten kann, passt automatisch: `{t:'pass', pid, auto}`.
- Während Schulden oder Versteigerung kann `card` gesetzt bleiben, falls jemand anderes mitten in der Kartenphase aufgibt.
- `rent`, `tax` und `buy` beschreiben den Vorgang, das Geld selbst bewegen nur `money`-Ereignisse (Miete: zwei davon). `money.other` ist
  pid, `'bank'` oder `'pot'`. `money.reason`: `los rent tax card buy auction build sell mortgage unmortgage jail trade interest bankrupt pot`.
- `dice` kann ein zweites Mal kommen (`reason:'werk'`, `doubles:false`): Neuwurf für das Zehnfache beim nächsten Werk.
- `over.reason`: `bankrott kurz zeit stillstand`. `state.final` = Vermögen je pid, `players[pid].rank` für alle gesetzt.
- `kurz`: zwei Grundstücke vorab gegen Bezahlung, Hotel schon nach drei Häusern, Ende beim zweiten Bankrott nach Vermögen.
- `stillstand`: Sind nur noch Bots übrig und ist Zug 1000 erreicht, entscheidet das Vermögen. Mit Menschen gibt es keine Grenze.
- `publicView` lässt `rng`, `decks` und `tradeMemo` weg. `act` darauf wirft `hidden`, sobald gewürfelt oder eine Karte gezogen wird.
- Interne Felder, bitte nicht verändern: `after debts auctionQueue pendingMove offers nextId logN bankruptcies props[i].interestPaid`.

Tests: `node docs/tests/mietkoenig.test.mjs`, große Läufe `… sim 900 0`, `… sim 900 900` usw. (Anzahl, Startwert).

## Ergänzungen vom Brett-Agent (so ist es in board3d.js, pieces.js und boardart.js umgesetzt)

`createBoard(container, options)`: `onSpace(index)`, `onDiceClick()`, `onStep(index, pid, letzterSchritt)`, `onBounce(stärke 0..1)`,
`onFx(name)` mit `haus abriss marke karte umdrehen gefaengnis krone` (Moment des Aufpralls, für Töne).

- Nach jeder Ereignisliste einmal `sync(state)` aufrufen. Ist alles gleich, ändert sich nichts am Bild. `sync` verwirft Laufendes.
- `play()` darf ohne Warten mehrfach gerufen werden (Warteschlange). `money rent tax bid pass trade auctionStart auctionEnd buy` lösen
  sofort auf; die Besitzmarke fällt bei `owner`. `skip()`, `setPaused(true)`, verdeckter Tab und `destroy()` lösen alles auf;
  steht die Bildschleife, greift nach 12 s eine Notuhr. In der Pause werden Ereignisse ohne Animation eingetragen.
- Zusätzlich: `setSpeed(faktor)`, `setDiceReady(bool)` (goldener Ring um den Würfelteller), `setAttract(bool)` (Startbildschirm, Kamera
  zieht langsam ums Brett), `resetView()`, `getCamera()`, `screenPoint(index) -> {x, y}` in Container-Pixeln, `inspect()` nur für Tests.
- `focus(index)` geht nah an das Feld und dreht es lesbar, `focus(null)` zurück zur eingestellten Kamera.
- Zweimal tippen setzt die Ansicht zurück. Nur bei verstellter Ansicht kommt `onSpace` deshalb 260 ms später.
- `createBoard` wirft, wenn der Browser kein WebGL kann. Die UI muss das abfangen.

pieces.js für die UI: `tokenPortraits({ size, color }) -> Promise<{ [tokenId]: dataURL }>` (einmal rufen und behalten),
`drawPlayerSymbol(ctx, farbeOderNummer, x, y, r)`, `symbolIndex(farbe)`, `inkOn(farbe)`. Das Symbol hängt an der Spielerfarbe
(Platz in `COLORS`): Kreis, Quadrat, Dreieck, Raute, Stern, Kreuz.
boardart.js für die UI: `drawSpacePicture(ctx, SPACES[i], x, y, breite)` (Feldbild, z. B. für Urkunden), `splitName(name)`, Farben.
