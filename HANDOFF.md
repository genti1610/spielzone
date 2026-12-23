# SpielZone — Übergabe

Live: https://spielzone.islamapp.workers.dev (Cloudflare Workers, **jeder Push auf `main` geht sofort live**)

## Stand (23.12.2026)

21 Spiele, alle im Dezember 2026 neu gebaut, dazu Startseite als Spieleregal und der Gruppenmodus.
Snake Lab und Turbo Snake sind zu `snake` zusammengelegt; neu sind `mietkoenig` und `schiffe-versenken`.

- **Gestaltung:** `docs/BRIEF.md`. Regeln und Zahlen von Mietkönig: `docs/mietkoenig.md`,
  Test: `node docs/tests/mietkoenig.test.mjs`.
- **Startseite:** `js/catalog.js`. Titelbilder in `assets/covers/`, gerendert mit `docs/covers/`. `js/games/covers.js`
  ist nur noch der Ersatz, falls ein Bild fehlt.
- **Hover-Vorschauen:** `js/previews.js`, Clips in `assets/previews/`, Aufnahme mit `docs/previews/`.
- **Umbenannte Spiele:** alte Bestwerte, Favoriten und Links übernimmt `RENAMED_IDS` in `js/app.js`.

## Online

- `server/worker.js`: ein Durable Object je Raum oder Gruppe, leitet nur weiter. `js/net/group*.js` Gruppe,
  `table.js` Spiel in der Gruppe, `lobby.js` einzelner Raum, `race.js` Punkteleiste.
- Jedes Spiel bekommt online `net`, auch bei `mode: 'race'`: Rennspiele holen sich darüber den gemeinsamen Startwert
  und sollen ohne Menü loslegen. Ausnahme bisher: Prism Breaker zeigt noch „Lauf starten“.
- `net.code` ist je Gruppenrunde eindeutig (`CODE-7`) und taugt als Speicherschlüssel; `net.inviteCode` ist der Code
  zum Weitergeben. `net.sendVolatile` für Positionsdaten, die verloren gehen dürfen.
- **Kosten:** muss im Free-Plan bleiben (100.000 Anfragen am Tag, eingehende WebSocket-Nachrichten zählen 20:1).
  Richtwert: höchstens etwa 15 Nachrichten je Sekunde und Person.

## Offene Punkte

- Nie auf echten Handys oder in Safari geprüft: Steuerung mit dem Finger, Zurück-Geste, Safe-Areas, Bildrate, Ton.
- Ganze Runden mit mehr als 5 Personen sind ungetestet.
- Snake: In einem Test hingen Gäste einmal am Rundenende. Ursache unklar, eine Absicherung ist eingebaut.
- Schwierigkeit ist meist nur mit Bots geprüft (Wüstensprint evtl. zu schwer, letzter Boss in Orbit Guard evtl. zu leicht).
- Vor einem kommerziellen Start: Markenrecherche für die Namen (DPMA, EUIPO), Impressum und Datenschutzerklärung.
  Eine Umbenennung beseitigt nicht das Risiko wegen ähnlicher Spielgestaltung (vor allem Mietkönig und Kartensturm).

## Schnittstelle eines Spiels

`export function mountX(container, { onScore, getBest, sound, net })` gibt `{ restart(), setPaused(bool), destroy() }`
zurück. `net` gibt es nur online.

## Regeln

- Im Header und Favicon nur das Logo-Mark, nie den Namen.
- Keine geschützten Namen (Monopoly, UNO, Tetris …) sichtbar im Produkt.
- Plain `R`, `F`, WASD bleiben im Spiel frei; globale Tasten sind `P`, `Shift+R`, `Shift+F`, `Shift+M`.
- Prüfen: `find js server -name "*.js" -not -path "*/vendor/*" -exec node --check {} \;`
