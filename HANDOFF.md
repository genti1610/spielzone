# SpielZone — Übergabe

Live: https://spielzone.islamapp.workers.dev (Cloudflare Workers, Auto-Deploy bei Push auf `main`)

## Stand (22.12.2026)

20 Spiele sind eingebunden, neu: Wortagenten, Kritzelraten, Stadt Land Fluss, Snake Lab.
In den 16 bisherigen wurden Touch-Bedienung, Hochformat-Layouts und Startzustände ("bereit, dann los") ergänzt.

### Online-Modus (lokal mit `wrangler dev` getestet, noch nicht live)

- `server/worker.js`, `js/net/{client,lobby}.js`, `online.css`; Registry-Feld `online: { min, max, mode }`.
- `game`: Wortagenten, Kritzelraten, Stadt Land Fluss, Kistenkampf 3D, Schach, Ludo, Kartensturm, Stapelwerk,
  Schlangenrevier, Snake Lab, Zellkampf, Cyber Duel. `race`: die Einzelspieler-Spiele.
- Kosten im Free-Plan: eingehende WebSocket-Nachrichten zählen 20:1 gegen das Tageslimit an Anfragen.

### Portal (fertig, im Headless-Chromium durchgetestet)

- Smartphone: Katalog zweispaltig; Player bildschirmfüllend mit einzeiliger Leiste (Safe-Areas, `100dvh`).
  Favorit und Vollbild liegen dort im Pause-Menü.
- Touch-Geräte zeigen keine Tastaturhinweise (auch keine Fußzeile im Player). Spielhinweise für Touch
  gehören deshalb ins Spiel selbst.
- Deep Links `#/<id>` (auch mit `?...` dahinter): neu ladbar, Zurück schließt das Spiel, unbekannte IDs
  werden ignoriert.
- Automatische Pause bei verstecktem Tab, Fokus geht an die Spielfläche und nach dem Schließen zurück.
- Portal-Tasten werden in der Capture-Phase abgefangen; Spiele bekommen sie nicht.
- `manifest.webmanifest` (kein Service Worker; Icons bis 512 px).
- Umbenannte Spiele: alte Bestwerte, Favoriten und Links werden in `js/app.js` (`RENAMED_IDS`) übernommen.

## Offene Punkte

- Nach dem ersten Push prüfen, ob der Deploy mit Durable-Object-Migration und `ratelimits` durchläuft.
- Auf echten Geräten prüfen (iOS Safari, Android Chrome): Zurück-Geste, Safe-Areas, "Zum Home-Bildschirm".
- Vor einem kommerziellen Start: Markenrecherche für die neuen Namen (DPMA, EUIPO), Impressum und
  Datenschutzerklärung. Eine Umbenennung beseitigt nicht das Risiko wegen ähnlicher Spielgestaltung.
- Wüstensprint (Dinosaurier, Kakteen, Flugtiere) erinnert stark an das Offline-Spiel eines Browsers,
  auch auf dem Cover.

## Schnittstelle eines Spiels

`export function mountX(container, { onScore, getBest, sound, net })` (`net` nur online bei `mode: 'game'`) gibt `{ restart(), setPaused(bool), destroy() }` zurück.
Gemeinsame Helfer: `js/games/engine.js` (High-DPI-Canvas, `isPortrait`, `isTouch`, 3D-Blöcke, Kugeln, Overlay), `js/sound.js`.

## Regeln

- Im Header und Favicon nur das Logo-Mark, nie den Namen.
- Plain `R`, `F`, WASD bleiben im Spiel frei; globale Tasten sind `P`, `Shift+R`, `Shift+F`, `Shift+M`.
- Prüfen: `for f in js/*.js js/games/*.js js/net/*.js server/*.js; do node --check $f; done`
