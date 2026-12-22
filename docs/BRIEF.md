# Arbeitsauftrag für alle Agents (Umbau Dezember 2026)

Der Auftraggeber findet das jetzige Portal "brutal generisch": überall Schwarz mit Cyan, jedes Spiel startet hinter
demselben grauen Fenster auf dunklem Schleier. Einige Spiele sind langweilig, zu leicht oder fehlerhaft. Ziel: jedes
Spiel fühlt sich an wie ein eigenes, fertiges Spiel, das man freiwillig noch einmal startet.

## Gestaltung

Leitbild: **Spieleabend**. Das Portal ist der Spieleschrank, jedes Spiel eine eigene Schachtel mit eigener Welt.

- Jedes Spiel bekommt eine eigene Farbwelt mit 3–5 kräftigen, aufeinander abgestimmten Farben und EIN Material- oder
  Stilmotiv (z. B. lackiertes Holz, Papierschnitt, Filz, Blech, Knete, Linolschnitt), das sich durch alles zieht.
- Verboten: schwarzer/anthrazitfarbener Hintergrund als Standard, Cyan als Akzent, Neon-Glühen als Ersatz für
  Gestaltung, graue Glas-Karten, halbtransparente dunkle Schleier über dem Spielfeld, Emojis als Grafik,
  Großbuchstaben-Kleintext mit Sperrung über Überschriften, lila-blaue Verläufe.
- Startbildschirm = die Spielwelt selbst (belebt, hell sichtbar) plus Titel, kurze Auswahl (Stufe/Modus) und ein
  Startknopf im Stil des Spiels. `drawOverlayCard` aus `engine.js` in neu gestalteten Spielen nicht mehr benutzen.
- Rückmeldung: Treffer, Punkte, Fehler haben Bewegung, Ton und Gewicht. Aber nichts, was die Lesbarkeit stört.
- Schriften (selbst gehostet, von `styles.css` per @font-face geladen, auch in Canvas nutzbar):
  Anzeige `"Bricolage Grotesque"` (400–800, variabel), Text `"Figtree"` (400–800, variabel). Fallback system-ui.
  Vor Canvas-Text auf `document.fonts.ready` neu zeichnen. Weitere Schriften nicht laden.
- Sprache: Deutsch, kurz, echte Umlaute, Du-Form. Keine Gedankenstriche als Satzbau, keine Werbesprache.
- Kontrast mindestens 4,5:1 bei Text. Zustände nie nur über Farbe (Form/Symbol dazu). `prefers-reduced-motion` achten.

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

- Testserver läuft: `http://localhost:8787` (liefert dein Arbeitsverzeichnis direkt aus, inkl. `/api`). NICHT beenden,
  keinen zweiten starten (Ausnahme: Gruppenmodus-Agent, eigener Port und eigenes `--persist-to`).
- Einzelspiel ohne Portal: `http://localhost:8787/dev?m=ludo-club.js&fn=mountLudoClub`. Online: `&online=host&n=2&name=A`,
  Code steht in `window.__code`; Gäste: `&online=CODE&name=B`. Danach `window.__game`, `__score`, `__net`.
- Browser NUR über `/private/tmp/claude-501/s/972044269080/scratchpad/tools/`:
  `node shot.mjs <url> <out.png> [--mobile] [--wait ms] [--js "code"]` oder eigene Skripte mit
  `import { withBrowser } from '…/tools/lib.mjs'` (höchstens 2 Browser gleichzeitig auf dem Rechner, 8 GB RAM; deshalb
  Skripte unter ca. 60 s halten, mehrere Fälle in einem Browserlauf bündeln). `context.close()` nicht vergessen.
- Eigene Testskripte und Bilder nach `/private/tmp/claude-501/s/972044269080/scratchpad/<dein-name>/`, nicht ins Repo.
- Screenshots selbst mit Read ansehen und kritisch beurteilen: Desktop, Handy hochkant, Start, mitten im Spiel, Ende.
  Sieht es noch generisch oder unfertig aus, weiterarbeiten.

## Zusammenarbeit

- Mehrere Agents arbeiten gleichzeitig im selben Verzeichnis. Ändere nur die Dateien, die dir gehören.
- Kein `git add/commit/stash/checkout/restore`, kein Deploy, keine Subagents. Das übernimmt der Koordinator.
- `js/games/index.js` gehört dem Koordinator: gewünschte Änderungen (Titel, Untertitel, `controls`, `players`) in den Bericht.
- Bericht am Ende, höchstens 25 Zeilen: was neu ist, welche Dateien, was wirklich getestet wurde, was offen oder
  ungetestet ist, gewünschte Registry-Änderungen. Ehrlich, ohne Eigenlob.
