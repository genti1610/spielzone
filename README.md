# SpielZone — Werbefreies Arcade-Studio

Werbefreie Browser-Spieleplattform: sofort spielbar, ohne Tracking, Popups oder Build-Step.
Reines HTML, CSS und ES-Module ohne Abhängigkeiten.

## Enthaltene Spiele (20)

| Kategorie | Spiele |
| --- | --- |
| Action & 3D | Kistenkampf 3D (Arena-Shooter) |
| Party & Online | Wortagenten, Kritzelraten, Stadt Land Fluss |
| Arena .io | Schlangenrevier, Snake Lab, Zellkampf |
| Puzzle | Rasterbau, Stapelwerk, Signalfolge |
| Brett & Karten | Schach (mit Computergegner oder zu zweit), Kartensturm, Ludo |
| Arcade | Wüstensprint, Gravity Flip, Neon Drift, Prism Breaker, Orbit Guard, Turbo Snake, Cyber Duel |

## Online spielen

Spiele mit `online` in `js/games/index.js` haben im Player den Knopf "Online spielen" (Party-Spiele fragen
direkt beim Öffnen). Wer den Raum erstellt, schickt den Link `#/<id>?room=CODE` weiter und startet.

- `mode: 'game'`: echtes Mehrspieler-Spiel (Wortagenten, Kritzelraten, Stadt Land Fluss, Kistenkampf 3D, Schach,
  Ludo, Kartensturm, Stapelwerk, Schlangenrevier, Snake Lab, Zellkampf, Cyber Duel). Die Spiellogik läuft im
  Browser des Hosts; verlässt er den Raum, ist die Runde vorbei.
- `mode: 'race'`: alle spielen für sich, eine Leiste zeigt die Punkte live (Rasterbau, Signalfolge, Wüstensprint,
  Gravity Flip, Neon Drift, Prism Breaker, Orbit Guard, Turbo Snake).
- Party-Spiele haben keinen Warteraum im Portal: der Raum startet sofort, der Startbildschirm des Spiels sammelt
  die Mitspieler und bietet den Einladungslink (Ereignis `spielzone:invite`).

Technik: `server/worker.js` (ein Durable Object pro Raum als reines Relais, keine Konten, keine Datenbank),
`js/net/` (Verbindung, Warteraum, Punkteleiste). Höchstens 12 Personen pro Raum, Räume laufen nach 6 Stunden ab.

## Portal

- Startseite: Spotlight-Hero mit einem empfohlenen Spiel, darunter ein kompaktes Kartenraster (5/4/3/2 Spalten)
- Am Desktop: Beim Hovern über eine Karte spielt eine kurze stumme Gameplay-Vorschau (`assets/previews/<id>.mp4`, lädt erst beim ersten Hover; nicht bei reduzierter Bewegung, Save-Data oder Touch)
- Suche, Kategorien, Favoriten, Zufallsspiel und Bestwerte (alles nur im `localStorage` des Geräts)
- Jedes Spiel hat einen eigenen Link, z. B. `#/stapelwerk`. Die Zurück-Taste schließt das Spiel.
- Am Smartphone: kompaktes Zweier-Raster und Vollbild-Player
- Automatische Pause, sobald der Tab in den Hintergrund geht (nicht in Online-Räumen)
- Zum Startbildschirm hinzufügbar (`manifest.webmanifest`, kein Service Worker, also nicht offline)

Tasten im Player: `P` Pause, `Shift+R` Neustart, `Shift+F` Vollbild, `Shift+M` Ton, `Esc` Schließen.
Im Katalog: `/` oder `⌘K` / `Ctrl K` für die Suche.

## Lokal starten

```bash
cd ~/Projekte/Privat/spielzone
python3 -m http.server 8080        # ohne Online-Modus
npx wrangler dev --port 8080       # mit Online-Modus
```

Danach im Browser öffnen: http://localhost:8080

## Deployen (Cloudflare Workers, statische Assets und Durable Object)

Live: https://spielzone.islamapp.workers.dev. Ein Push auf `main` deployt automatisch.
Manuell geht es mit:

```bash
npx wrangler deploy
```

Die Konfiguration steht in `wrangler.jsonc`. `.assetsignore` hält Dateien, die nur ins Repo gehören
(`docs/`, `*.md`, `server/`, Konfiguration), aus den ausgelieferten Dateien heraus.

## Weitere Spiele hinzufügen

1. Neue Datei `js/games/<dein-spiel>.js` mit dieser Schnittstelle anlegen:

   ```js
   export function mountDeinSpiel(container, { onScore, getBest, sound }) {
     // Canvas oder DOM in container einhängen
     return {
       restart() {},
       setPaused(paused) {}, // wirklich anhalten, auch Timer
       destroy() {},         // alle Listener, Timer, rAF und Observer entfernen
     };
   }
   ```

2. In `js/games/index.js` importieren, in `games` eintragen (`id` wird Teil der Adresse, nur `a-z`, `0-9`, `-`)
   und in `js/games/covers.js` ein Cover ergänzen.

Gemeinsame Helfer: `js/games/engine.js` (High-DPI-Canvas, Hochformat- und Touch-Erkennung) und `js/sound.js`.
Die Tasten `P`, `Shift+R`, `Shift+F` und `Shift+M` gehören dem Portal und kommen im Spiel nicht an.

*(Open-Source-Spiele unter MIT, BSD oder Apache-Lizenz lassen sich in `vendor/<spiel>/` ablegen und per
`<iframe sandbox="allow-scripts allow-same-origin">` in `mount` einbinden.)*
