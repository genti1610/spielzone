# SpielZone — Werbefreies Arcade-Studio

Werbefreie Browser-Spieleplattform: sofort spielbar, ohne Tracking, Popups oder Build-Step.
Reines HTML, CSS und ES-Module ohne Build. Einzige Bibliothek ist Three.js, gebündelt in `js/vendor/`.

## Enthaltene Spiele (21)

| Kategorie | Spiele |
| --- | --- |
| Action & 3D | Kistenkampf |
| Party & Online | Caption Clash, Wortagenten, Kritzelraten, Stadt Land Fluss |
| Arena .io | Serpent Ring, Snake, Cell Rush |
| Puzzle | Rasterbau, Drop Stack, Echo Pads |
| Brett & Karten | Schach, Kartensturm, Skyline Tycoon, Schiffe versenken, Ludo |
| Arcade | Sandline, Gravity Flip, Neon Drift, Prism Breaker, Cyber Duel |

## Zusammen spielen

**Gruppe:** Auf der Startseite eine Gruppe gründen, den Link `#/gruppe/CODE` einmal verschicken und danach beliebig
viele Spiele zusammen spielen. Höchstens 16 Mitglieder und 12 Plätze je Spiel, wer aussetzt, ist in der nächsten Runde
dabei. Eine Gruppe verfällt nach 30 Tagen ohne Nutzung.

**Einzelner Raum:** Link `#/<id>?room=CODE` für genau ein Spiel, läuft nach 6 Stunden ab.

Was ein Spiel online kann, steht im Feld `online` in `js/games/index.js`:

- `mode: 'game'`: echtes Mehrspieler-Spiel. Die Spiellogik läuft im Browser des Hosts.
- `mode: 'race'`: alle spielen dieselbe Strecke für sich, eine Leiste zeigt die Punkte live.

Technik: `server/worker.js` (ein Durable Object pro Raum oder Gruppe, reines Relais, keine Konten) und `js/net/`.

## Portal

- Startseite: gleich große Kacheln, darüber die eigene Gruppe. Umschalter DE/EN (`js/i18n.js`)
- „Neue Spiele“: Ideen, für die jeder Besucher einmal stimmen kann (`js/wishes.js`, Durable Object `Wishes`)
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
   export function mountDeinSpiel(container, { onScore, getBest, sound, net }) {
     // Canvas oder DOM in container einhängen
     return {
       restart() {},
       setPaused(paused) {}, // wirklich anhalten, auch Timer
       destroy() {},         // alle Listener, Timer, rAF und Observer entfernen
     };
   }
   ```

2. In `js/games/index.js` in `games` eintragen (`id` wird Teil der Adresse, nur `a-z`, `0-9`, `-`; `load` lädt das
   Spiel erst beim Öffnen) und ein Titelbild `assets/covers/<id>.webp` ergänzen (gerendert mit `docs/covers/`).

Gemeinsame Helfer: `js/games/three-kit.js` (3D-Bühne, Licht, Würfel, Aufräumen), `js/games/engine.js`
(High-DPI-Canvas, Hochformat- und Touch-Erkennung) und `js/sound.js`. Gestaltung und Testregeln: `docs/BRIEF.md`.
Die Tasten `P`, `Shift+R`, `Shift+F` und `Shift+M` gehören dem Portal und kommen im Spiel nicht an.

*(Open-Source-Spiele unter MIT, BSD oder Apache-Lizenz lassen sich in `vendor/<spiel>/` ablegen und per
`<iframe sandbox="allow-scripts allow-same-origin">` in `mount` einbinden.)*
