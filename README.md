# SpielZone — Werbefreies Arcade-Studio

Eine schnelle, moderne und 100 % werbefreie Browser-Spieleplattform – sofort spielbar ohne Tracking, Popups oder Build-Step.

## Enthaltene Spiele (8)
- **Neon Drift** (Original · Reflex) – 3-Spur-Runner mit Kombo-Orbs & Dash-Unverwundbarkeit
- **Orbit Guard** (Original · Reflex) – 360°-Schild-Verteidigung gegen Meteoriten-Wellen
- **Prism Breaker** (Original · Arcade) – Brick-Breaker mit Partikeln, Levels & Multiball
- **Fusion 2048** (Open-Source-Style · Knobeln) – 2048 mit Undo (`Z`) und Swipe-Steuerung
- **Gravity Flip** (Original · Arcade) – Schwerkraft-Runner durch Energietore
- **Turbo Snake** (Open-Source-Style · Arcade) – Snake mit Portalen, Shift-Turbo & goldenen Bonus-Äpfeln
- **Cyber Duel** (Original · 2-Spieler) – 1P gegen KI oder lokal zu zweit (`W`/`S` vs. `↑`/`↓`)
- **Memory Pulse** (Original · Knobeln) – Licht- und Ton-Sequenzen mit steigendem Tempo

## Lokal starten
```bash
cd ~/Projekte/Privat/spielzone
python3 -m http.server 8080
```
Danach im Browser öffnen: http://localhost:8080

## Auf Cloudflare Pages deployen
Da SpielZone aus reinem HTML/CSS/ES-Modules besteht, brauchst du **keinen Build-Schritt**:

1. Projekt-Ordner in ein Git-Repo pushen **oder** direkt per Wrangler deployen:
   ```bash
   npx wrangler pages deploy . --project-name=spielzone
   ```
2. Im Cloudflare-Dashboard: **Workers & Pages → Create → Pages** (bei Git-Deployment einfach Build Command leer lassen und Output Directory `.` setzen).

## Weitere Spiele hinzufügen (Eigenentwicklung oder Open Source)
1. Neue Datei unter `js/games/<dein-spiel>.js` anlegen mit folgender Schnittstelle:
   ```js
   export function mountDeinSpiel(container, { onScore, getBest, sound }) {
     // Canvas oder iframe/DOM in container einhängen
     return {
       restart() {},
       setPaused(paused) {},
       destroy() {},
     };
   }
   ```
2. In `js/games/index.js` importieren und dem Array `games` hinzufügen.

*(Für Open-Source-Spiele unter MIT/BSD/Apache-Lizenz einfach einen Ordner `vendor/<spiel>/` anlegen und per `<iframe src="vendor/<spiel>/index.html" sandbox="allow-scripts allow-same-origin">` in `mount` einbinden.)*
