// Colours and names. Kept apart from the 3D code so that menus appear before Three.js is loaded.
export const LOOKS = [
  { name: 'Petrol', a: '#0b7f9c' }, { name: 'Mango', a: '#ff9d0a' }, { name: 'Kirsche', a: '#ee2f2f' }, { name: 'Zitrone', a: '#ffd91a' }, { name: 'Traube', a: '#7b3fc4' },
  { name: 'Limette', a: '#4fae2b' }, { name: 'Blaubeere', a: '#2c55d4' }, { name: 'Pfirsich', a: '#ffa98c' }, { name: 'Minze', a: '#25c7a0' }, { name: 'Brombeere', a: '#96154f' },
].map((l) => ({ ...l, b: l.a }));
export const DROPS = ['#e4155f', '#ffc61a', '#0b7f9c', '#ff7a1a', '#ffffff', '#7b3fc4'];
export const DROP_NAMES = ['Himbeerkugeln', 'gelbe Würfel', 'blaue Kissen', 'orange Kegel', 'weiße Ringe', 'lila Stangen'];

export const THEMES = {
  erdbeer: { floor: '#ff8ba5', mark: '#fb7794', light: '#ffa3b8', pop: '#ffe3ea', out: '#0f8093', prop: ['#ffc61a', '#e4155f', '#ffffff'], cream: '#fff4ea' },
  vanille: { floor: '#ffe3a1', mark: '#fbd685', light: '#ffecbc', pop: '#ff9fb4', out: '#d85a78', prop: ['#0b7f9c', '#ee2f2f', '#ffffff'], cream: '#ffffff' },
  minze: { floor: '#a9ecd3', mark: '#93e2c5', light: '#c2f4e1', pop: '#ffffff', out: '#e06a86', prop: ['#e4155f', '#ffc61a', '#ffffff'], cream: '#fff4ea' },
  flieder: { floor: '#dcc6f7', mark: '#cfb4f1', light: '#e8d8fb', pop: '#ffe08a', out: '#8a5bc0', prop: ['#ffc61a', '#0b7f9c', '#ff7a1a'], cream: '#ffffff' },
  pfirsich: { floor: '#ffc7a6', mark: '#ffb88f', light: '#ffd7bf', pop: '#ffffff', out: '#2a93a3', prop: ['#e4155f', '#7b3fc4', '#ffffff'], cream: '#fff4ea' },
};
