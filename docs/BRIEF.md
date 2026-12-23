# Arbeitsauftrag für alle Agents (Runde 2, ab 23.12.2026)

Rückmeldung des Auftraggebers nach Runde 1: Technik, Gruppenmodus und viele Abläufe sind stark, aber die Optik ist
**viel zu kindlich** ("wie Kinderspielzeug"), die Farben gefallen nicht, Klassiker wurden zu stark abgewandelt.
Ziel: für Jugendliche und Erwachsene, dunkler, hochwertig, international. **Klassiker sollen sich wie Klassiker spielen.**

Unverändert bleiben (gefallen sehr gut): Wortagenten, Kritzelraten, Stadt Land Fluss, Schach, Kartensturm,
Schiffe versenken, Ludo, Rasterbau (okay) und der Ablauf des Gruppenmodus.

## Gestaltung

- Dunkle, ruhige Grundflächen mit Tiefe und eigener Tönung je Spiel. Ein bis zwei kräftige Akzente, sparsam.
- Verboten: Knete, Filz, Holzspielzeug, Figuren mit Kulleraugen, Bonbonfarben, wackelnde bunte Buchstaben, Konfetti
  bei jeder Kleinigkeit, verniedlichende Namen und Texte ("Frau Sonne", "Lämmchen", "Kringel").
- Ebenfalls vermeiden: beliebiges Schwarz mit Cyan-Glühen und graue Glas-Karten. Das fand er vor Runde 1 generisch.
  Qualität kommt aus Licht, Material, Bewegung, Typografie und Lesbarkeit.
- Kernspiel zuerst: Startbildschirm mit EINEM großen Startknopf, dazu höchstens die nötigste Auswahl. Klassischer
  Modus ist immer vorausgewählt. Zusatzmodi dürfen bleiben, drängen sich aber nicht auf.
- Spielfläche groß ausnutzen, nichts winzig.
- Schriften (selbst gehostet): Anzeige `"Bricolage Grotesque"`, Text `"Figtree"`. Weitere nicht laden.
- Sprache: Deutsch, knapp und modern, geläufige internationale Spielbegriffe sind erwünscht (Level, Highscore, Boost,
  Combo, Skin). Du-Form, echte Umlaute, keine Gedankenstriche als Satzbau, keine Werbesprache.
- Kontrast mindestens 4,5:1 bei Text. Zustände nie nur über Farbe. `prefers-reduced-motion` achten.

## Eigenständigkeit (verbindlich)

"Näher am Original" heißt: Spielprinzip, Steuerung, Tempo, Größenverhältnisse und Regeltiefe des Genres. Es heißt nicht:
kopieren. Keine fremden Namen, Logos, Grafiken, Figuren, Klänge, Musik, Karten- oder Regeltexte, Straßen- oder Feldnamen,
Farbschemata oder Bildschirmaufbauten nachbauen, auch nicht leicht verändert. Nichts Fremdes herunterladen. Alles ist
eigene Gestaltung mit eigenem Namen. Im sichtbaren Produkt steht kein Markenname.

## Technik

- Reines HTML/CSS/ES-Module, kein Build. Keine neuen Abhängigkeiten, keine externen Anfragen, keine Kosten.
- 3D: `js/games/three-kit.js` (lesen!) stellt `THREE`, `createStage`, `addLights`, `createDie`, `rollDice`, `tween`,
  `canvasTexture`, `disposeTree` bereit. Importiert Three.js r188 aus `js/vendor/three.min.js`. Die Datei ist gemeinsam:
  nicht ändern, Bedarf im Abschlussbericht melden. Modelle prozedural bauen.
  60 fps auf einem Mittelklasse-Handy: Instancing/zusammengeführte Geometrie, ein Schattenlicht, wenige Draw Calls.
- Schnittstelle: `export function mountX(container, { onScore, getBest, sound, net })` gibt
  `{ restart(), setPaused(bool), destroy() }` zurück. `destroy()` entfernt ALLES (Listener, Timer, rAF, Observer, WebGL).
  Module werden erst beim Öffnen geladen. `container` ist per CSS ein positionierter Bereich ohne feste Größe.
- Portal-Tasten `P`, `Shift+R`, `Shift+F`, `Shift+M`, `Esc` nicht benutzen.
- Muss funktionieren auf: Desktop 1366×850 (Spielfläche ca. 1160×730), Handy hochkant 390×844, Handy quer 844×390.
  Touch-Ziele ≥ 44 px, Touch-Hinweise ins Spiel selbst.
- Simulation unabhängig von der Bildrate (fester Zeitschritt), kein Sprung nach Tab-Wechsel.
- Styles eines Spiels: per `<style>` im eigenen Container oder in JS, alle Klassen mit Spiel-Präfix.

## Online (`net`)

`net` ist nur bei Mehrspieler gesetzt: `net.selfId`, `net.isHost`, `net.players()` → `[{id,name,isHost,connected}]`,
`net.send(type, data, toId?)` (geht NICHT an einen selbst zurück), `net.on(type, fn(data, fromId))`, `net.onPlayers(fn)`;
beide `on…` geben eine Abmeldefunktion zurück. Der Server ist nur ein Relais, der Host rechnet und prüft alles.
Pflicht: Host-Autorität, geheime Informationen nur an die betroffene Person, Neuverbindung/Nachzügler bekommen den vollen
Stand (Client schickt nach mount eine Sync-Anfrage; Host antwortet), Trennung hängt das Spiel nie auf.
Limits: 64 KB je Nachricht, je Verbindung 50 Nachrichten/s dauerhaft und 100 als Spitze. So wenig wie möglich senden.
Der Gruppenmodus (anderer Agent) reicht nur Teilnehmer bis `online.max` durch und mountet das Spiel je Runde neu.

## Testen

- Testserver läuft schon auf `http://localhost:8787`: nicht beenden, keinen zweiten starten. Alte Fassung (vor Runde 1) zum Vergleich: `http://localhost:8790`, Dateien per `git show 3505fd7:<pfad>`. Für `/dev` vorher `docs/tools/dev.html` und `docs/tools/dev-client.js` in den
  Projektordner kopieren (git ignoriert sie dort).
- Einzelspiel ohne Portal: `http://localhost:8787/dev?m=ludo-club.js&fn=mountLudoClub`. Online: `&online=host&n=2&name=A`,
  Code steht in `window.__code`; Gäste: `&online=CODE&name=B`. Danach `window.__game`, `__score`, `__net`.
- Browser über `import { withBrowser } from "/private/tmp/claude-501/s/972044269080/scratchpad/tools/lib.mjs"` (höchstens 2 gleichzeitig, 8 GB RAM), Skripte je unter 60 s, Fälle bündeln. Dauerhaft im Repo: `docs/tools/browser.mjs`.
- Eigene Testskripte und Bilder nicht ins Repo.
- Screenshots selbst mit Read ansehen und kritisch beurteilen: Desktop, Handy hochkant, Start, mitten im Spiel, Ende.
  Sieht es noch generisch oder unfertig aus, weiterarbeiten.

## Zusammenarbeit

- Mehrere Agents arbeiten gleichzeitig im selben Verzeichnis. Ändere nur die Dateien, die dir gehören.
- Kein `git add/commit/stash/checkout/restore`, kein Deploy, keine Subagents. Das übernimmt der Koordinator.
- `js/games/index.js` gehört dem Koordinator: gewünschte Änderungen (Titel, Untertitel, `controls`, `players`) in den Bericht.
- Bericht am Ende, höchstens 25 Zeilen: was neu ist, welche Dateien, was wirklich getestet wurde, was offen oder
  ungetestet ist, gewünschte Registry-Änderungen. Ehrlich, ohne Eigenlob.
