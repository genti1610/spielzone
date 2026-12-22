# SpielZone — Übergabe

Live: https://spielzone.islamapp.workers.dev (Cloudflare Workers, Auto-Deploy bei Push auf `main`)

## Stand
Fertig und eingebunden (12): Schach, Block Blast, Tetris, Slither, Dino Run, Gravity Flip, Neon Drift,
Prism Breaker, Orbit Guard, Turbo Snake, Cyber Duel, Memory Pulse.

## Noch offen (4 Spiele, Cover existieren schon in `js/games/covers.js`)
Die Dateien fehlen noch, deshalb sind sie in `js/games/index.js` nicht eingetragen.
Eine Vorlage mit allen 16 Einträgen liegt in `docs/index.full.js`.

| Datei | Export | Inhalt |
| --- | --- | --- |
| `js/games/krunker-fps.js` | `mountKrunkerFps` | WebGL-3D-Shooter, Pointer Lock, 3 Waffen, Bots in Wellen |
| `js/games/agar-arena.js` | `mountAgarArena` | Zellen, Split (Space), Eject (W), Viren, KI-Zellen |
| `js/games/uno-clash.js` | `mountUnoClash` | 4 Spieler, alle Karten, Farbwahl, Uno-Knopf |
| `js/games/ludo-club.js` | `mountLudoClub` | 15x15 Brett, 52 Felder, Würfel, Bots |

Schritte: Datei anlegen, Import und Eintrag aus `docs/index.full.js` nach `js/games/index.js` übernehmen.

## Schnittstelle eines Spiels
`export function mountX(container, { onScore, getBest, sound })` gibt `{ restart(), setPaused(bool), destroy() }` zurück.
Gemeinsame Helfer: `js/games/engine.js` (High-DPI-Canvas, 3D-Blöcke, Kugeln, Overlay), `js/sound.js`.

## Regeln
- Im Header und Favicon nur das Logo-Mark, nie den Namen.
- Plain `R`, `F`, WASD bleiben im Spiel frei; globale Tasten sind `P`, `Shift+R`, `Shift+F`, `Shift+M`.
- Prüfen: `for f in js/*.js js/games/*.js; do node --check $f; done`

## Hinweis
Die Subagenten für Cover, Physik, 3D und Brettspiele liefen ins Kontingentlimit (Reset in ca. 4 Std.).
