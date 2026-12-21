import { mountNeonDrift } from './neon-drift.js';
import { mountOrbitGuard } from './orbit-guard.js';
import { mountPrismBreak } from './prism-break.js';
import { mountFusion2048 } from './fusion-2048.js';
import { mountGravityFlip } from './gravity-flip.js';
import { mountHexSnake } from './hex-snake.js';
import { mountDuelPong } from './duel-pong.js';
import { mountMemoryPulse } from './memory-pulse.js';

export const categories = {
  arcade: 'Arcade',
  reflex: 'Reflex',
  puzzle: 'Knobeln',
  multiplayer: '2-Spieler',
};

export const games = [
  {
    id: 'neon-drift',
    title: 'Neon Drift',
    category: 'reflex',
    origin: 'Original',
    description: 'Weiche Hindernissen auf 3 Spuren aus, sammle Energiekerne und zünde den Dash.',
    controls: '← / → oder A / D wechseln Spur · Leertaste / ↑ für Dash · Touch/Klick links/rechts',
    mount: mountNeonDrift,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="nd-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#071224"/><stop offset="1" stop-color="#1e1038"/></linearGradient>
        <linearGradient id="nd-road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5eead4" stop-opacity=".05"/><stop offset="1" stop-color="#5eead4" stop-opacity=".35"/></linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#nd-bg)"/>
      <polygon points="120,0 200,0 295,200 25,200" fill="url(#nd-road)"/>
      <line x1="146" y1="0" x2="115" y2="200" stroke="#5eead4" stroke-opacity=".35" stroke-dasharray="10 10" stroke-width="2"/>
      <line x1="174" y1="0" x2="205" y2="200" stroke="#5eead4" stroke-opacity=".35" stroke-dasharray="10 10" stroke-width="2"/>
      <rect x="78" y="64" width="44" height="18" rx="6" fill="#fb7185"/>
      <rect x="190" y="92" width="48" height="20" rx="6" fill="#fb7185"/>
      <circle cx="160" cy="86" r="10" fill="#fbbf24"/>
      <polygon points="160,128 182,172 160,162 138,172" fill="#5eead4"/>
    </svg>`,
  },
  {
    id: 'orbit-guard',
    title: 'Orbit Guard',
    category: 'reflex',
    origin: 'Original',
    description: 'Drehe deinen Energieschild um den Kern und blocke einfallende Meteoriten-Wellen.',
    controls: 'Maus / Touch bewegen oder ← / → (A / D) zum Drehen des Schilds',
    mount: mountOrbitGuard,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#080f1f"/>
      <circle cx="160" cy="100" r="68" fill="none" stroke="#334155" stroke-width="2" stroke-dasharray="5 6"/>
      <path d="M 105 56 A 70 70 0 0 1 215 56" fill="none" stroke="#5eead4" stroke-width="10" stroke-linecap="round"/>
      <circle cx="160" cy="100" r="24" fill="#a78bfa"/>
      <circle cx="160" cy="100" r="14" fill="#eef2ff" opacity=".9"/>
      <circle cx="72" cy="148" r="10" fill="#fb7185"/>
      <circle cx="248" cy="136" r="8" fill="#fbbf24"/>
      <circle cx="232" cy="40" r="9" fill="#fb7185"/>
    </svg>`,
  },
  {
    id: 'prism-break',
    title: 'Prism Breaker',
    category: 'arcade',
    origin: 'Original',
    description: 'Neon-Brick-Breaker mit Kombo-Physik, Partikeln, Multiball-Kernen und Speed-Ramp.',
    controls: 'Maus / Touch oder ← / → (A / D) · Leertaste / Klick zum Starten',
    mount: mountPrismBreak,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0a0e1a"/>
      <rect x="34" y="28" width="58" height="20" rx="6" fill="#5eead4"/>
      <rect x="100" y="28" width="58" height="20" rx="6" fill="#38bdf8"/>
      <rect x="166" y="28" width="58" height="20" rx="6" fill="#a78bfa"/>
      <rect x="232" y="28" width="54" height="20" rx="6" fill="#fb7185"/>
      <rect x="34" y="56" width="58" height="20" rx="6" fill="#fbbf24"/>
      <rect x="100" y="56" width="58" height="20" rx="6" fill="#5eead4"/>
      <rect x="232" y="56" width="54" height="20" rx="6" fill="#38bdf8"/>
      <circle cx="195" cy="118" r="11" fill="#eef2ff"/>
      <line x1="168" y1="156" x2="195" y2="118" stroke="#5eead4" stroke-width="3" stroke-dasharray="4 5" opacity=".7"/>
      <rect x="114" y="164" width="92" height="12" rx="6" fill="#a78bfa"/>
    </svg>`,
  },
  {
    id: 'fusion-2048',
    title: 'Fusion 2048',
    category: 'puzzle',
    origin: 'Open Source Style',
    description: 'Der Klassiker neu poliert: knackige Farbstufen, Undo-Funktion und Swipe-Steuerung.',
    controls: 'Pfeiltasten / WASD oder Wischen · Z für Rückgängig',
    mount: mountFusion2048,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d111e"/>
      <rect x="86" y="26" width="148" height="148" rx="18" fill="#171e30" stroke="#2c3757" stroke-width="2"/>
      <rect x="98" y="38" width="58" height="58" rx="10" fill="#38bdf8"/>
      <text x="127" y="75" text-anchor="middle" fill="#041514" font-family="system-ui" font-weight="800" font-size="22">64</text>
      <rect x="164" y="38" width="58" height="58" rx="10" fill="#a78bfa"/>
      <text x="193" y="75" text-anchor="middle" fill="#0b0d14" font-family="system-ui" font-weight="800" font-size="20">256</text>
      <rect x="98" y="104" width="58" height="58" rx="10" fill="#5eead4"/>
      <text x="127" y="141" text-anchor="middle" fill="#041514" font-family="system-ui" font-weight="800" font-size="20">512</text>
      <rect x="164" y="104" width="58" height="58" rx="10" fill="#fbbf24"/>
      <text x="193" y="141" text-anchor="middle" fill="#111" font-family="system-ui" font-weight="800" font-size="18">2048</text>
    </svg>`,
  },
  {
    id: 'gravity-flip',
    title: 'Gravity Flip',
    category: 'arcade',
    origin: 'Original',
    description: 'Drehe mit einem Klick die Schwerkraft um und fliege durch schmale Energietore.',
    controls: 'Leertaste / ↑ / Klick / Touch zum Drehen der Schwerkraft',
    mount: mountGravityFlip,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#09101f"/>
      <rect x="0" y="0" width="320" height="24" fill="#1e293b"/>
      <rect x="0" y="176" width="320" height="24" fill="#1e293b"/>
      <rect x="162" y="24" width="22" height="62" rx="4" fill="#fb7185"/>
      <rect x="242" y="114" width="22" height="62" rx="4" fill="#fb7185"/>
      <path d="M 52 152 Q 112 100 132 52" fill="none" stroke="#5eead4" stroke-width="3" stroke-dasharray="6 6"/>
      <rect x="44" y="140" width="26" height="26" rx="7" fill="#5eead4"/>
      <circle cx="195" cy="128" r="9" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'hex-snake',
    title: 'Turbo Snake',
    category: 'arcade',
    origin: 'Open Source Style',
    description: 'Flüssiges Snake mit Wand-Portalen, Turbo-Boost und goldenen Bonus-Äpfeln.',
    controls: 'Pfeiltasten / WASD · Shift für Turbo · Wischen auf Touch',
    mount: mountHexSnake,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#081415"/>
      <path d="M 60 120 H 150 V 72 H 214" fill="none" stroke="#5eead4" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="214" cy="72" r="14" fill="#eef2ff"/>
      <circle cx="219" cy="68" r="3" fill="#081415"/>
      <circle cx="256" cy="128" r="13" fill="#fb7185"/>
      <circle cx="104" cy="64" r="9" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'duel-pong',
    title: 'Cyber Duel',
    category: 'multiplayer',
    origin: 'Original',
    description: 'Rasantes Pong-Duell gegen eine clevere KI oder lokal zu zweit an einer Tastatur.',
    controls: 'P1: W / S · P2: ↑ / ↓ (oder Maus im 1P-Modus) · Leertaste wechselt 1P/2P',
    mount: mountDuelPong,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0a0c18"/>
      <line x1="160" y1="16" x2="160" y2="184" stroke="#334155" stroke-width="3" stroke-dasharray="8 8"/>
      <rect x="34" y="64" width="14" height="68" rx="7" fill="#5eead4"/>
      <rect x="272" y="78" width="14" height="68" rx="7" fill="#a78bfa"/>
      <circle cx="182" cy="96" r="11" fill="#fbbf24"/>
      <text x="116" y="48" text-anchor="middle" fill="#5eead4" font-family="system-ui" font-weight="800" font-size="24">3</text>
      <text x="204" y="48" text-anchor="middle" fill="#a78bfa" font-family="system-ui" font-weight="800" font-size="24">2</text>
    </svg>`,
  },
  {
    id: 'memory-pulse',
    title: 'Memory Pulse',
    category: 'puzzle',
    origin: 'Original',
    description: 'Merke dir wachsende Licht- und Ton-Sequenzen. Mit jeder Runde wird es schneller.',
    controls: 'Klick / Touch auf die Pads oder Tasten 1–4',
    mount: mountMemoryPulse,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0c0d18"/>
      <rect x="86" y="28" width="68" height="68" rx="16" fill="#5eead4"/>
      <rect x="166" y="28" width="68" height="68" rx="16" fill="#a78bfa"/>
      <rect x="86" y="106" width="68" height="68" rx="16" fill="#fb7185"/>
      <rect x="166" y="106" width="68" height="68" rx="16" fill="#fbbf24"/>
    </svg>`,
  },
];
