import { mountDinoDash } from './dino-dash.js';
import { mountGravityFlip } from './gravity-flip.js';
import { mountNeonDrift } from './neon-drift.js';
import { mountOrbitGuard } from './orbit-guard.js';
import { mountPrismBreak } from './prism-break.js';
import { mountHexSnake } from './hex-snake.js';
import { mountDuelPong } from './duel-pong.js';
import { mountMemoryPulse } from './memory-pulse.js';

export const categories = {
  arcade: 'Arcade',
  reflex: 'Reflex',
  puzzle: 'Merkspiel',
  multiplayer: '2-Spieler',
};

export const games = [
  {
    id: 'dino-dash',
    title: 'Dino Run',
    category: 'reflex',
    controls: 'Leertaste / ↑ / W springen (halten = höher) · ↓ / S ducken · Klick/Touch',
    mount: mountDinoDash,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><linearGradient id="dd-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#171923"/><stop offset="1" stop-color="#0d1117"/></linearGradient></defs>
      <rect width="320" height="200" fill="url(#dd-bg)"/>
      <circle cx="256" cy="48" r="22" fill="#e2e8f0" opacity=".9"/>
      <circle cx="248" cy="44" r="20" fill="#171923"/>
      <path d="M0 144 Q60 112 120 138 T240 128 T320 140 V200 H0 Z" fill="#161b26"/>
      <line x1="0" y1="158" x2="320" y2="158" stroke="#475569" stroke-width="2"/>
      <!-- Dino silhouette -->
      <g fill="#5eead4" transform="translate(64,104)">
        <rect x="18" y="0" width="24" height="18" rx="3"/>
        <rect x="26" y="4" width="4" height="4" fill="#0d1117"/>
        <rect x="12" y="16" width="20" height="24" rx="2"/>
        <rect x="2" y="26" width="12" height="10" rx="2"/>
        <rect x="14" y="40" width="6" height="14"/>
        <rect x="24" y="40" width="6" height="11"/>
      </g>
      <!-- Cactus -->
      <g fill="#e05d6f" transform="translate(212,114)">
        <rect x="8" y="0" width="8" height="44" rx="2"/>
        <rect x="0" y="14" width="8" height="6" rx="2"/>
        <rect x="0" y="8" width="5" height="12" rx="2"/>
        <rect x="16" y="20" width="8" height="6" rx="2"/>
        <rect x="19" y="12" width="5" height="14" rx="2"/>
      </g>
      <!-- Bird -->
      <path d="M168 68 l10 -6 l10 6 l-10 4 z" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'gravity-flip',
    title: 'Gravity Flip',
    category: 'arcade',
    controls: 'Leertaste / ↑ / ↓ / Klick zum Wechseln der Schwerkraft',
    mount: mountGravityFlip,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0c1018"/>
      <rect x="0" y="0" width="320" height="20" fill="#1a2130"/>
      <rect x="0" y="180" width="320" height="20" fill="#1a2130"/>
      <rect x="0" y="18" width="320" height="2" fill="#334155"/>
      <rect x="0" y="180" width="320" height="2" fill="#5eead4"/>
      <rect x="150" y="20" width="22" height="72" fill="#f43f5e"/>
      <rect x="236" y="106" width="22" height="74" fill="#f43f5e"/>
      <path d="M62 152 Q105 90 124 38" fill="none" stroke="#5eead4" stroke-width="2.5" stroke-dasharray="5 5" opacity=".75"/>
      <rect x="46" y="148" width="28" height="28" rx="5" fill="#5eead4"/>
      <polygon points="60,168 54,158 66,158" fill="#0c1018"/>
      <circle cx="198" cy="144" r="9" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'neon-drift',
    title: 'Neon Drift',
    category: 'reflex',
    controls: '← / → oder A / D Spur wechseln · Leertaste / ↑ für Dash · Klick links/rechts',
    mount: mountNeonDrift,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="nd-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1136"/><stop offset="1" stop-color="#0b1222"/></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#nd-sky)"/>
      <circle cx="160" cy="64" r="36" fill="#f43f5e" opacity=".75"/>
      <rect x="0" y="68" width="320" height="132" fill="#0a0f1c"/>
      <polygon points="132,68 188,68 300,200 20,200" fill="#141b2d"/>
      <line x1="150" y1="68" x2="113" y2="200" stroke="#5eead4" stroke-opacity=".35" stroke-dasharray="8 8" stroke-width="2"/>
      <line x1="170" y1="68" x2="207" y2="200" stroke="#5eead4" stroke-opacity=".35" stroke-dasharray="8 8" stroke-width="2"/>
      <line x1="132" y1="68" x2="20" y2="200" stroke="#5eead4" stroke-width="2"/>
      <line x1="188" y1="68" x2="300" y2="200" stroke="#5eead4" stroke-width="2"/>
      <rect x="92" y="114" width="40" height="14" rx="3" fill="#f43f5e"/>
      <rect x="192" y="138" width="48" height="16" rx="3" fill="#f43f5e"/>
      <circle cx="160" cy="112" r="8" fill="#fbbf24"/>
      <polygon points="160,148 184,182 160,174 136,182" fill="#5eead4"/>
    </svg>`,
  },
  {
    id: 'prism-break',
    title: 'Prism Breaker',
    category: 'arcade',
    controls: 'Maus / Touch oder ← / → (A / D) · Leertaste / Klick zum Starten',
    mount: mountPrismBreak,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0b0f18"/>
      <g>
        <rect x="28" y="24" width="48" height="18" rx="3" fill="#f43f5e"/>
        <rect x="82" y="24" width="48" height="18" rx="3" fill="#fb923c"/>
        <rect x="136" y="24" width="48" height="18" rx="3" fill="#fbbf24"/>
        <rect x="190" y="24" width="48" height="18" rx="3" fill="#5eead4"/>
        <rect x="244" y="24" width="48" height="18" rx="3" fill="#38bdf8"/>
        <rect x="55" y="48" width="48" height="18" rx="3" fill="#475569"/>
        <rect x="109" y="48" width="48" height="18" rx="3" fill="#a78bfa"/>
        <rect x="163" y="48" width="48" height="18" rx="3" fill="#f43f5e"/>
        <rect x="217" y="48" width="48" height="18" rx="3" fill="#475569"/>
        <rect x="109" y="72" width="48" height="18" rx="3" fill="#38bdf8"/>
        <rect x="163" y="72" width="48" height="18" rx="3" fill="#5eead4"/>
      </g>
      <circle cx="192" cy="120" r="8" fill="#ffffff"/>
      <circle cx="122" cy="136" r="8" fill="#5eead4"/>
      <rect x="192" y="138" width="16" height="16" rx="4" fill="#fbbf24"/>
      <rect x="112" y="168" width="96" height="10" rx="5" fill="#e2e8f0"/>
    </svg>`,
  },
  {
    id: 'orbit-guard',
    title: 'Orbit Guard',
    category: 'reflex',
    controls: 'Maus / Touch oder ← / → (A / D) · Leertaste für Schockwelle',
    mount: mountOrbitGuard,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0a0e18"/>
      <circle cx="160" cy="100" r="82" fill="none" stroke="#1e293b" stroke-width="1.5"/>
      <circle cx="160" cy="100" r="56" fill="none" stroke="#1e293b" stroke-width="1.5"/>
      <path d="M112 66 A58 58 0 0 1 208 66" fill="none" stroke="#5eead4" stroke-width="9" stroke-linecap="round"/>
      <circle cx="160" cy="100" r="20" fill="#a78bfa"/>
      <circle cx="160" cy="100" r="10" fill="#f1f5f9"/>
      <circle cx="64" cy="138" r="9" fill="#f43f5e"/>
      <circle cx="256" cy="124" r="7" fill="#fbbf24"/>
      <polygon points="222,34 234,50 212,48" fill="#fb923c"/>
    </svg>`,
  },
  {
    id: 'hex-snake',
    title: 'Turbo Snake',
    category: 'arcade',
    controls: 'Pfeiltasten / WASD · Shift für Turbo · Wischen auf Touch',
    mount: mountHexSnake,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#091314"/>
      <rect x="148" y="34" width="22" height="60" rx="4" fill="#1f2937"/>
      <path d="M62 128 H140 V112 H214 V72" fill="none" stroke="#5eead4" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="214" cy="70" r="12" fill="#f1f5f9"/>
      <circle cx="218" cy="66" r="2.5" fill="#091314"/>
      <circle cx="262" cy="132" r="11" fill="#f43f5e"/>
      <circle cx="96" cy="62" r="8" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'duel-pong',
    title: 'Cyber Duel',
    category: 'multiplayer',
    controls: 'P1: W / S · P2: ↑ / ↓ (Maus im 1P-Modus) · Leertaste wechselt 1P/2P',
    mount: mountDuelPong,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0b0d16"/>
      <line x1="160" y1="16" x2="160" y2="184" stroke="#242b3b" stroke-width="3" stroke-dasharray="8 8"/>
      <rect x="30" y="56" width="12" height="72" rx="4" fill="#5eead4"/>
      <rect x="278" y="76" width="12" height="72" rx="4" fill="#a78bfa"/>
      <circle cx="160" cy="100" r="14" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="4 4"/>
      <circle cx="192" cy="92" r="9" fill="#f1f5f9"/>
      <text x="112" y="46" text-anchor="middle" fill="#5eead4" font-family="system-ui" font-weight="700" font-size="22">4</text>
      <text x="208" y="46" text-anchor="middle" fill="#a78bfa" font-family="system-ui" font-weight="700" font-size="22">3</text>
    </svg>`,
  },
  {
    id: 'memory-pulse',
    title: 'Memory Pulse',
    category: 'puzzle',
    controls: 'Klick / Touch auf die Felder · ab Lvl 5: 6 Felder · ab Lvl 10: 9 Felder',
    mount: mountMemoryPulse,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0c0e16"/>
      <g transform="translate(86,26)">
        <rect x="0" y="0" width="44" height="44" rx="8" fill="#5eead4"/>
        <rect x="52" y="0" width="44" height="44" rx="8" fill="#38bdf8"/>
        <rect x="104" y="0" width="44" height="44" rx="8" fill="#a78bfa"/>
        <rect x="0" y="52" width="44" height="44" rx="8" fill="#f43f5e"/>
        <rect x="52" y="52" width="44" height="44" rx="8" fill="#fbbf24"/>
        <rect x="104" y="52" width="44" height="44" rx="8" fill="#4ade80"/>
        <rect x="0" y="104" width="44" height="44" rx="8" fill="#fb923c"/>
        <rect x="52" y="104" width="44" height="44" rx="8" fill="#e879f9"/>
        <rect x="104" y="104" width="44" height="44" rx="8" fill="#2dd4bf"/>
      </g>
    </svg>`,
  },
];
