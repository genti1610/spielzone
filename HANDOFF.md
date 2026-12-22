# SpielZone — Übergabe

Live: https://spielzone.islamapp.workers.dev (Cloudflare Workers, Auto-Deploy bei Push auf `main`)

## Stand
Fertig und eingebunden (16): Krunker 3D, Schach, Block Blast, Tetris, Slither, Agar, Uno, Ludo,
Dino Run, Gravity Flip, Neon Drift, Prism Breaker, Orbit Guard, Turbo Snake, Cyber Duel, Memory Pulse.
`js/games/index.js` entspricht `docs/index.full.js`.

Ludo (`js/games/ludo-club.js`): 15x15 Brett, 52 Felder, 4 Farben, 1–4 Spieler (Rest Bots),
Würfel anklicken/Leertaste, schlagbar nur auf Nicht-Sicherheitsfeldern, 3×6-Regel, Bot-Heuristik.

## Keine offenen Spiele

## Schnittstelle eines Spiels
`export function mountX(container, { onScore, getBest, sound })` gibt `{ restart(), setPaused(bool), destroy() }` zurück.
Gemeinsame Helfer: `js/games/engine.js` (High-DPI-Canvas, 3D-Blöcke, Kugeln, Overlay), `js/sound.js`.

## Regeln
- Im Header und Favicon nur das Logo-Mark, nie den Namen.
- Plain `R`, `F`, WASD bleiben im Spiel frei; globale Tasten sind `P`, `Shift+R`, `Shift+F`, `Shift+M`.
- Prüfen: `for f in js/*.js js/games/*.js; do node --check $f; done`

## Hinweis
Die vier neuen Spiele (Krunker 3D, Agar, Uno, Ludo) im Headless-Chromium ohne Konsolenfehler gemountet; Ludo zusätzlich mit Wurf, Zug, Pause und Neustart getestet.
