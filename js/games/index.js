import covers from './covers.js';
import { mountChessRoyal } from './chess-royal.js';
import { mountBlockBlast } from './block-blast.js';
import { mountTetrisPro } from './tetris-pro.js';
import { mountSlitherArena } from './slither-arena.js';
import { mountDinoDash } from './dino-dash.js';
import { mountGravityFlip } from './gravity-flip.js';
import { mountNeonDrift } from './neon-drift.js';
import { mountPrismBreak } from './prism-break.js';
import { mountOrbitGuard } from './orbit-guard.js';
import { mountHexSnake } from './hex-snake.js';
import { mountDuelPong } from './duel-pong.js';
import { mountMemoryPulse } from './memory-pulse.js';

export const categories = {
  action: 'Action & 3D',
  arena: 'Arena .io',
  puzzle: 'Puzzle',
  board: 'Brett & Karten',
  arcade: 'Arcade',
};

export const games = [
  {
    id: 'chess-royal',
    title: 'Schach',
    subtitle: 'Volle Regeln mit Computergegner',
    category: 'board',
    featured: 'lead',
    players: '1–2P',
    controls: 'Klicken oder ziehen · Modus und Rückgängig im Seitenpanel',
    mount: mountChessRoyal,
    coverSvg: covers.chessRoyal,
  },
  {
    id: 'block-blast',
    title: 'Block Blast',
    subtitle: 'Blöcke legen, Reihen räumen',
    category: 'puzzle',
    featured: 'wide',
    players: '1P',
    controls: 'Teile aufs Brett ziehen · Volle Reihen und Spalten lösen sich auf',
    mount: mountBlockBlast,
    coverSvg: covers.blockBlast,
  },
  {
    id: 'tetris-pro',
    title: 'Tetris',
    subtitle: 'Guideline mit Hold und Ghost',
    category: 'puzzle',
    featured: false,
    players: '1P',
    controls: '← → bewegen · ↑ X drehen · Z gegen den Uhrzeigersinn · ↓ weich fallen · Leertaste hart fallen · C Hold',
    mount: mountTetrisPro,
    coverSvg: covers.tetrisPro,
  },
  {
    id: 'slither-arena',
    title: 'Slither',
    subtitle: 'Schlangen-Arena',
    category: 'arena',
    featured: false,
    players: 'vs Bots',
    controls: 'Maus steuern · Klick oder Leertaste Boost',
    mount: mountSlitherArena,
    coverSvg: covers.slitherArena,
  },
  {
    id: 'dino-dash',
    title: 'Dino Run',
    subtitle: 'Endloslauf durch die Wüste',
    category: 'arcade',
    featured: false,
    players: '1P',
    controls: 'Leertaste ↑ springen (halten = höher) · ↓ ducken · Klick oder Touch',
    mount: mountDinoDash,
    coverSvg: covers.dinoDash,
  },
  {
    id: 'gravity-flip',
    title: 'Gravity Flip',
    subtitle: 'Schwerkraft umkehren',
    category: 'arcade',
    featured: false,
    players: '1P',
    controls: 'Leertaste ↑ ↓ oder Klick',
    mount: mountGravityFlip,
    coverSvg: covers.gravityFlip,
  },
  {
    id: 'neon-drift',
    title: 'Neon Drift',
    subtitle: '3D-Highway',
    category: 'arcade',
    featured: false,
    players: '1P',
    controls: '← → Spur wechseln · Leertaste Dash · Klick links oder rechts',
    mount: mountNeonDrift,
    coverSvg: covers.neonDrift,
  },
  {
    id: 'prism-break',
    title: 'Prism Breaker',
    subtitle: 'Steine zerlegen',
    category: 'arcade',
    featured: false,
    players: '1P',
    controls: 'Maus oder ← → · Leertaste oder Klick startet',
    mount: mountPrismBreak,
    coverSvg: covers.prismBreak,
  },
  {
    id: 'orbit-guard',
    title: 'Orbit Guard',
    subtitle: 'Kern verteidigen',
    category: 'arcade',
    featured: false,
    players: '1P',
    controls: 'Maus oder ← → · Leertaste Schockwelle',
    mount: mountOrbitGuard,
    coverSvg: covers.orbitGuard,
  },
  {
    id: 'hex-snake',
    title: 'Turbo Snake',
    subtitle: 'Klassiker mit Stages',
    category: 'arcade',
    featured: false,
    players: '1P',
    controls: 'Pfeiltasten oder WASD · Shift Turbo · Wischen auf Touch',
    mount: mountHexSnake,
    coverSvg: covers.hexSnake,
  },
  {
    id: 'duel-pong',
    title: 'Cyber Duel',
    subtitle: 'Pong mit Spin',
    category: 'arcade',
    featured: false,
    players: '1–2P',
    controls: 'P1: W S · P2: ↑ ↓ · Leertaste wechselt 1P und 2P',
    mount: mountDuelPong,
    coverSvg: covers.duelPong,
  },
  {
    id: 'memory-pulse',
    title: 'Memory Pulse',
    subtitle: 'Folgen merken',
    category: 'puzzle',
    featured: false,
    players: '1P',
    controls: 'Klick auf die Pads oder Tasten 1–9',
    mount: mountMemoryPulse,
    coverSvg: covers.memoryPulse,
  },
];
