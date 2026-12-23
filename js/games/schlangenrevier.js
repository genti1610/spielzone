// Serpent Ring: one huge open arena, snakes of every size. The head follows the pointer, the body follows the head, and
// whoever runs into somebody else's body bursts into food. Rules: schlangenrevier/sim.js, bots.js; picture: scene.js;
// online: net.js. Screens, clock and connection are shared with Cell Rush: arena/spiel.js.
import { addStrings } from '../i18n.js';
import { mountArena } from './arena/spiel.js';
import { ICON } from './arena/stil.js';
import { Sim } from './schlangenrevier/sim.js';
import { Host, Mirror } from './schlangenrevier/net.js';
import { createScene } from './schlangenrevier/scene.js';
import { SKINS, paintSkin } from './schlangenrevier/skins.js';

addStrings({
  Länge: 'Length', 'Schneide anderen den Weg ab.': 'Cut the others off.', 'Die Arena läuft weiter, deine Schlange lenkt solange selbst.': 'The arena keeps running. Your snake steers itself meanwhile.',
  '{name} erledigt': '{name} taken out', '{name} hat dich erwischt': '{name} got you', 'Gegen die Grenze': 'Hit the border',
  'Maus lenkt. Klick oder Leertaste halten: Boost.': 'Steer with the mouse. Hold click or space to boost.', 'Daumen ziehen lenkt. Knopf halten: Boost.': 'Drag your thumb to steer. Hold the button to boost.',
  Königsnatter: 'Kingsnake', Smaragd: 'Emerald', Kreuzotter: 'Adder', Magma: 'Magma', Diamant: 'Diamond', Nachtviper: 'Night viper', Riff: 'Reef', Kobalt: 'Cobalt', Strumpfband: 'Garter', Leopard: 'Leopard', Dämmerung: 'Dusk',
});

let tickAt = 0;

const GAME = {
  id: 'serpent', title: 'Serpent<br>Ring', unit: 'Länge', text: 'Schneide anderen den Weg ab.', autoText: 'Die Arena läuft weiter, deine Schlange lenkt solange selbst.',
  killText: '{name} erledigt', killedText: '{name} hat dich erwischt', lostText: 'Gegen die Grenze',
  css: `.ar-serpent{--ground:#0f140d;--ink:#f3f1e4;--dim:#b9bca6;--acc:#d2ea4e;--on:#1a2106;--line:#f3f1e433;--plate:#1b2216d9;--field:#2a3322;--veil:#0f140df2}`,
  help: { mouse: 'Maus lenkt. Klick oder Leertaste halten: Boost.', touch: 'Daumen ziehen lenkt. Knopf halten: Boost.' },
  actions: [{ id: 'boost', label: 'Boost', keys: ['Space', 'ArrowUp', 'KeyW'], icon: ICON.boost }],
  skins: SKINS, swatch: [104, 60], paintSkin,
  mapTones: ['#161d12e6', '#f3f1e455', '#e58a4acc', '#7fd6e8', '#d2ea4e'],
  Sim, Host, Mirror, createScene,

  steer(me, input, held) {
    me.turn = input.turn;
    if (input.a !== null) me.want = input.a;
    me.turbo = held('boost');
  },
  aim(focus, s) {
    focus.x = s.x;
    focus.y = s.y;
    focus.a = s.a;
    focus.v = s.v;
    focus.mass = s.body;
  },
  event(e, sim, { sound, me }) {
    if (e[0] !== 'ate' || e[1] !== me.i) return;
    const now = performance.now();
    if (now - tickAt < 70) return;
    tickAt = now;
    sound.tone?.(e[5] > 3 ? 300 : 420 + Math.random() * 60, 0.05, 'sine', 0.028, 620);
  },
  heads: (sim) => sim.snakes.filter((s) => s.alive && s.pid).map((s) => ({ id: s.pid, x: s.x, y: s.y, a: s.a, mine: s === sim.me })),
};

export const mountSchlangenrevier = (container, options) => mountArena(container, options, GAME);
