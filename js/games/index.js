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
    id: 'gravity-flip',
    title: 'Gravity Flip',
    category: 'arcade',
    description: 'Schwerkraft wechseln und Hindernissen ausweichen.',
    controls: 'Leertaste / ↑ / ↓ / Klick zum Wechseln der Schwerkraft',
    mount: mountGravityFlip,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <rect x="0" y="0" width="320" height="22" fill="#1e2430"/>
      <rect x="0" y="178" width="320" height="22" fill="#1e2430"/>
      <rect x="158" y="22" width="22" height="66" fill="#e05d6f"/>
      <rect x="242" y="112" width="22" height="66" fill="#e05d6f"/>
      <path d="M 60 164 L 116 36" fill="none" stroke="#5eead4" stroke-width="2" stroke-dasharray="5 5" opacity=".7"/>
      <rect x="46" y="152" width="24" height="24" rx="4" fill="#5eead4"/>
      <circle cx="204" cy="148" r="8" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'neon-drift',
    title: 'Neon Drift',
    category: 'reflex',
    description: '3 Spuren, ausweichen, Orbs sammeln und dashen.',
    controls: '← / → oder A / D · Leertaste / ↑ für Dash · Klick links/rechts',
    mount: mountNeonDrift,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <polygon points="120,0 200,0 290,200 30,200" fill="#151b26"/>
      <line x1="146" y1="0" x2="115" y2="200" stroke="#334155" stroke-dasharray="10 10" stroke-width="2"/>
      <line x1="174" y1="0" x2="205" y2="200" stroke="#334155" stroke-dasharray="10 10" stroke-width="2"/>
      <rect x="78" y="64" width="44" height="18" rx="4" fill="#e05d6f"/>
      <rect x="190" y="96" width="48" height="20" rx="4" fill="#e05d6f"/>
      <circle cx="160" cy="86" r="9" fill="#fbbf24"/>
      <polygon points="160,128 180,170 160,160 140,170" fill="#5eead4"/>
    </svg>`,
  },
  {
    id: 'orbit-guard',
    title: 'Orbit Guard',
    category: 'reflex',
    description: 'Schild um den Kern drehen und Treffer abblocken.',
    controls: 'Maus / Touch oder ← / → (A / D)',
    mount: mountOrbitGuard,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <circle cx="160" cy="100" r="68" fill="none" stroke="#262e3d" stroke-width="2"/>
      <path d="M 105 56 A 70 70 0 0 1 215 56" fill="none" stroke="#5eead4" stroke-width="9" stroke-linecap="round"/>
      <circle cx="160" cy="100" r="22" fill="#e4e4e7"/>
      <circle cx="72" cy="148" r="9" fill="#e05d6f"/>
      <circle cx="248" cy="136" r="8" fill="#fbbf24"/>
      <circle cx="232" cy="40" r="9" fill="#e05d6f"/>
    </svg>`,
  },
  {
    id: 'prism-break',
    title: 'Prism Breaker',
    category: 'arcade',
    description: 'Steine abräumen mit Multiball und mehreren Levels.',
    controls: 'Maus / Touch oder ← / → (A / D) · Leertaste zum Starten',
    mount: mountPrismBreak,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <rect x="34" y="28" width="58" height="20" rx="4" fill="#5eead4"/>
      <rect x="100" y="28" width="58" height="20" rx="4" fill="#38bdf8"/>
      <rect x="166" y="28" width="58" height="20" rx="4" fill="#94a3b8"/>
      <rect x="232" y="28" width="54" height="20" rx="4" fill="#e05d6f"/>
      <rect x="34" y="56" width="58" height="20" rx="4" fill="#fbbf24"/>
      <rect x="100" y="56" width="58" height="20" rx="4" fill="#5eead4"/>
      <rect x="232" y="56" width="54" height="20" rx="4" fill="#38bdf8"/>
      <circle cx="195" cy="118" r="9" fill="#e4e4e7"/>
      <rect x="114" y="164" width="92" height="10" rx="4" fill="#e4e4e7"/>
    </svg>`,
  },
  {
    id: 'fusion-2048',
    title: 'Fusion 2048',
    category: 'puzzle',
    description: 'Zahlen kombinieren mit Undo und Wischsteuerung.',
    controls: 'Pfeiltasten / WASD oder Wischen · Z für Rückgängig',
    mount: mountFusion2048,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <rect x="86" y="26" width="148" height="148" rx="10" fill="#181c23" stroke="#262b35" stroke-width="2"/>
      <rect x="98" y="38" width="58" height="58" rx="6" fill="#38bdf8"/>
      <text x="127" y="75" text-anchor="middle" fill="#09111a" font-family="system-ui" font-weight="700" font-size="22">64</text>
      <rect x="164" y="38" width="58" height="58" rx="6" fill="#a78bfa"/>
      <text x="193" y="75" text-anchor="middle" fill="#0b0d14" font-family="system-ui" font-weight="700" font-size="20">256</text>
      <rect x="98" y="104" width="58" height="58" rx="6" fill="#5eead4"/>
      <text x="127" y="141" text-anchor="middle" fill="#041514" font-family="system-ui" font-weight="700" font-size="20">512</text>
      <rect x="164" y="104" width="58" height="58" rx="6" fill="#fbbf24"/>
      <text x="193" y="141" text-anchor="middle" fill="#111" font-family="system-ui" font-weight="700" font-size="18">2048</text>
    </svg>`,
  },
  {
    id: 'hex-snake',
    title: 'Turbo Snake',
    category: 'arcade',
    description: 'Snake mit Rand-Durchgang, Shift-Turbo und Gold-Äpfeln.',
    controls: 'Pfeiltasten / WASD · Shift für Turbo · Wischen auf Touch',
    mount: mountHexSnake,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <path d="M 60 120 H 150 V 72 H 214" fill="none" stroke="#5eead4" stroke-width="22" stroke-linecap="square" stroke-linejoin="miter"/>
      <rect x="203" y="61" width="22" height="22" rx="4" fill="#e4e4e7"/>
      <circle cx="256" cy="128" r="11" fill="#e05d6f"/>
      <circle cx="104" cy="64" r="8" fill="#fbbf24"/>
    </svg>`,
  },
  {
    id: 'duel-pong',
    title: 'Cyber Duel',
    category: 'multiplayer',
    description: 'Pong gegen KI oder lokal zu zweit an einer Tastatur.',
    controls: 'P1: W / S · P2: ↑ / ↓ (Maus im 1P-Modus) · Leertaste wechselt 1P/2P',
    mount: mountDuelPong,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <line x1="160" y1="16" x2="160" y2="184" stroke="#262b35" stroke-width="3" stroke-dasharray="8 8"/>
      <rect x="34" y="64" width="12" height="68" rx="3" fill="#5eead4"/>
      <rect x="274" y="78" width="12" height="68" rx="3" fill="#e4e4e7"/>
      <circle cx="182" cy="96" r="10" fill="#fbbf24"/>
      <text x="116" y="48" text-anchor="middle" fill="#5eead4" font-family="system-ui" font-weight="700" font-size="22">3</text>
      <text x="204" y="48" text-anchor="middle" fill="#e4e4e7" font-family="system-ui" font-weight="700" font-size="22">2</text>
    </svg>`,
  },
  {
    id: 'memory-pulse',
    title: 'Memory Pulse',
    category: 'puzzle',
    description: 'Ton- und Farbfolgen merken. Jede Runde wird schneller.',
    controls: 'Klick / Touch auf die Felder oder Tasten 1–4',
    mount: mountMemoryPulse,
    coverSvg: `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="320" height="200" fill="#0d1117"/>
      <rect x="88" y="28" width="66" height="66" rx="8" fill="#5eead4"/>
      <rect x="166" y="28" width="66" height="66" rx="8" fill="#a78bfa"/>
      <rect x="88" y="106" width="66" height="66" rx="8" fill="#e05d6f"/>
      <rect x="166" y="106" width="66" height="66" rx="8" fill="#fbbf24"/>
    </svg>`,
  },
];
