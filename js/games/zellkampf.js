// Cell Rush: one huge open slide, cells of every size. Eat what is smaller, flee from what is bigger, split to jump,
// throw mass to feed or to shoot spikes. Rules: zellkampf/sim.js, bots.js; picture: scene.js; online: net.js.
// Screens, clock and connection are shared with Serpent Ring: arena/spiel.js.
import { addStrings } from '../i18n.js';
import { mountArena } from './arena/spiel.js';
import { ICON } from './arena/stil.js';
import { Sim, radiusOf } from './zellkampf/sim.js';
import { Host, Mirror } from './zellkampf/net.js';
import { createScene } from './zellkampf/scene.js';
import { SKINS, paintSkin } from './zellkampf/skins.js';

addStrings({
  Masse: 'Mass', 'Friss, was kleiner ist als du.': 'Eat whatever is smaller than you.', 'Die Arena läuft weiter, deine Zelle passt solange selbst auf sich auf.': 'The arena keeps running. Your cell looks after itself meanwhile.',
  '{name} gefressen': '{name} eaten', '{name} hat dich gefressen': '{name} ate you', Aufgelöst: 'Dissolved', Teilen: 'Split', Abgeben: 'Eject',
  'Maus lenkt. Klick oder Leertaste: teilen. Rechtsklick oder E: Masse abgeben.': 'Steer with the mouse. Click or space to split. Right click or E to eject mass.',
  'Daumen ziehen lenkt. Teilen springt nach vorn, Abgeben wirft Masse.': 'Drag your thumb to steer. Split jumps forward, Eject throws mass.',
  Koralle: 'Coral', Kern: 'Core', Halbton: 'Halftone', Teilung: 'Division', Fadenkreuz: 'Crosshair', Moos: 'Moss', Zielscheibe: 'Target', Marine: 'Navy', Lagune: 'Lagoon', Karbon: 'Carbon',
});

let tickAt = 0;

const GAME = {
  id: 'cell', title: 'Cell<br>Rush', unit: 'Masse', text: 'Friss, was kleiner ist als du.', autoText: 'Die Arena läuft weiter, deine Zelle passt solange selbst auf sich auf.',
  killText: '{name} gefressen', killedText: '{name} hat dich gefressen', lostText: 'Aufgelöst',
  css: '.ar-cell{--ground:#120d19;--ink:#f5efe6;--dim:#beb3c4;--acc:#ff8a66;--on:#2b0d05;--line:#f5efe633;--plate:#221a2dd9;--field:#33283f;--veil:#120d19f2}',
  help: { mouse: 'Maus lenkt. Klick oder Leertaste: teilen. Rechtsklick oder E: Masse abgeben.', touch: 'Daumen ziehen lenkt. Teilen springt nach vorn, Abgeben wirft Masse.' },
  actions: [{ id: 'split', label: 'Teilen', keys: ['Space'], icon: ICON.split }, { id: 'feed', label: 'Abgeben', keys: ['KeyE', 'KeyQ'], icon: ICON.feed }],
  compass: true, square: true,
  skins: SKINS, swatch: [88, 88], paintSkin,
  mapTones: ['#1b1424e6', '#f5efe655', '#c9a2e8cc', '#7fd6e8', '#ff8a66'],
  Sim, Host, Mirror, createScene,

  steer(me, input, held) {
    if (input.a !== null) {
      me.a = input.a;
      me.go = input.m;
    } else me.go = 0;
    me.feed = held('feed');
  },
  action(sim, me, id, mirror) {
    if (id !== 'split' || !me?.alive) return;
    if (mirror) mirror.split();
    else me.want = Math.min(4, me.want + 1);
  },
  /** The middle of all own cells; it moves softly when one is lost or two melt together. */
  aim(focus, s, dt) {
    const far = Math.hypot(s.x - focus.x, s.y - focus.y) > 90 || focus.s !== s;
    const k = far ? 1 : 1 - Math.exp(-dt * 12);
    focus.x += (s.x - focus.x) * k;
    focus.y += (s.y - focus.y) * k;
    focus.sum = Math.min(s.sum, radiusOf(s.mass) * 2.1); // many small pieces must not shrink to dots
  },
  event(e, sim, { sound, me }) {
    const now = performance.now();
    if (e[0] === 'ate' && e[1] === me.i) {
      if (now - tickAt < 70) return;
      tickAt = now;
      sound.tone?.(300 + Math.random() * 70, 0.05, 'sine', 0.026, 480);
    } else if (e[0] === 'e' && e[1] === me.i) sound.tone?.(170, 0.13, 'sine', 0.08, 330);
    else if (e[0] === 'e' && e[3] === me.i) sound.hit?.();
    else if (e[0] === 't' && e[3] === me.i) {
      sound.noise?.(0.16, 0.09, 700);
      sound.tone?.(220, 0.2, 'sawtooth', 0.05, 70);
    } else if (e[0] === 'b' && e[7] === me.i && now - tickAt > 60) {
      tickAt = now;
      sound.tone?.(260, 0.05, 'triangle', 0.04, 160);
    }
  },
  heads: (sim) => sim.all.filter((s) => s.alive && s.pid).map((s) => ({ id: s.pid, x: s.x, y: s.y, mine: s === sim.me })),
};

export const mountZellkampf = (container, options) => mountArena(container, options, GAME);
