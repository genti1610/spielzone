// The three toy worlds. A map is a list of blocks (collision + look) plus spawn points, places for pickups and light.
// Units are metres. mat: 0 paint, 1 wood, 2 rug, 3 crate, 4 plain light, 5 water, 6 cushion, 7 stripes, 8 tiles.
export const C = {
  orange: [0.96, 0.40, 0.09], teal: [0.05, 0.60, 0.64], cream: [0.97, 0.89, 0.74], wood: [0.84, 0.60, 0.34],
  dark: [0.62, 0.39, 0.2], yellow: [1.0, 0.76, 0.16], red: [0.87, 0.21, 0.15], white: [1, 0.97, 0.9],
  sky: [0.42, 0.78, 0.86], pink: [0.97, 0.60, 0.50], leaf: [0.42, 0.66, 0.24], ink: [0.16, 0.13, 0.15],
};

function builder() {
  const items = [];
  const solids = [];
  const put = (x1, y1, z1, x2, y2, z2, col, mat, solid, shape, extra) => {
    items.push({ x1, y1, z1, x2, y2, z2, col, mat, shape });
    if (solid) solids.push({ minX: x1, minY: y1, minZ: z1, maxX: x2, maxY: y2, maxZ: z2, ...extra });
  };
  return {
    items,
    solids,
    /** solid block by its corners */
    box: (x1, y1, z1, x2, y2, z2, col, mat = 0, extra) => put(x1, y1, z1, x2, y2, z2, col, mat, true, 'box', extra),
    /** look only */
    deco: (x1, y1, z1, x2, y2, z2, col, mat = 0, shape = 'box') => put(x1, y1, z1, x2, y2, z2, col, mat, false, shape),
    /** solid block by centre and size, optionally with a round look */
    at: (x, y, z, w, h, d, col, mat = 0, shape = 'box', extra) =>
      put(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, col, mat, true, shape, extra),
    pad: (x, y, z, size, power) => {
      put(x - size / 2, y, z - size / 2, x + size / 2, y + 0.3, z + size / 2, C.red, 7, true, 'box', { pad: power });
      put(x - size * 0.36, y + 0.3, z - size * 0.36, x + size * 0.36, y + 0.36, z + size * 0.36, C.yellow, 0, false, 'cyl');
    },
  };
}

// 1. Building blocks: open, symmetrical, two perches and a bridge.
function hof() {
  const m = builder();
  const { box, deco, at } = m;
  deco(-22, -0.6, -22, 22, 0, 22, C.cream, 2);
  const walls = [[-23, -23, 23, -22], [-23, 22, 23, 23], [-23, -22, -22, 22], [22, -22, 23, 22]];
  walls.forEach(([a, b, c, d], i) => box(a, 0, b, c, 3.2, d, i < 2 ? C.wood : C.cream, i < 2 ? 1 : 0));
  // Coloured blocks along the top of the wall
  const ring = [C.orange, C.teal, C.yellow, C.cream, C.red, C.teal];
  for (let i = 0; i < 11; i++) {
    const p = -21 + i * 4.2;
    const h = 0.7 + ((i * 7) % 3) * 0.55;
    deco(p - 1.5, 3.2, -23, p + 1.5, 3.2 + h, -22, ring[i % 6]);
    deco(p - 1.5, 3.2, 22, p + 1.5, 3.2 + h, 23, ring[(i + 2) % 6]);
    deco(-23, 3.2, p - 1.5, -22, 3.2 + h, p + 1.5, ring[(i + 4) % 6]);
    deco(22, 3.2, p - 1.5, 23, 3.2 + h, p + 1.5, ring[(i + 1) % 6]);
  }
  for (const s of [-1, 1]) {
    const col = s < 0 ? C.orange : C.teal;
    const x = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    const [a, b] = x(5.5, 10.8);
    box(a, 0, -2.5, b, 2.8, 2.5, col);
    const [c, d] = x(5.5, 5.9);
    box(c, 2.8, -2.5, d, 3.85, -0.85, C.cream);
    box(c, 2.8, 0.85, d, 3.85, 2.5, C.cream);
    for (let i = 1; i <= 7; i++) {
      const z1 = 2.5 + (7 - i) * 0.8;
      const [e, f] = x(6.3, 9.9);
      if (s < 0) box(e, 0, z1, f, i * 0.4, z1 + 0.82, i % 2 ? C.yellow : C.cream);
      else box(e, 0, -z1 - 0.82, f, i * 0.4, -z1, i % 2 ? C.yellow : C.cream);
    }
    for (const z of [-1, 1]) {
      box(...x(1.5, 5.2).slice(0, 1), 2.8, z < 0 ? -1.85 : 1.55, x(1.5, 5.2)[1], 3.35, z < 0 ? -1.55 : 1.85, C.red);
    }
    at(s * 16, 0, 0, 1.7, 1.2, 1.7, C.wood, 3);
    at(s * 16, 1.2, 0, 1.25, 1.1, 1.25, C.dark, 3);
    at(s * 3.6, 0, s * 6.4, 1.6, 1.15, 1.6, C.wood, 3);
    at(s * 2.1, 0, s * 5, 1.5, 2.25, 1.5, C.dark, 3);
    at(s * 9.6, 0, s * 9.8, 1.4, 1.15, 1.4, C.dark, 3);
    at(0, 0, s * 16, 1.8, 1.2, 1.8, C.wood, 3);
  }
  box(-5.5, 2.32, -1.85, 5.5, 2.8, 1.85, C.wood, 1);
  // Four towers: a square block with a roof
  [[-11.5, -11.5, C.teal, C.orange], [11.5, 11.5, C.orange, C.teal], [-13.5, 12.5, C.yellow, C.red], [13.5, -12.5, C.red, C.yellow]].forEach(([x, z, a, b]) => {
    at(x, 0, z, 2, 2, 2, a);
    at(x, 2, z, 2, 2, 2, C.cream, 7);
    deco(x - 1.3, 4, z - 1.3, x + 1.3, 5.9, z + 1.3, b, 0, 'cone');
  });
  // Giant things beyond the wall: the arena is a toy on a table
  for (const [x, z, h, c] of [[-30, -30, 21, C.yellow], [-26.5, -33, 16, C.red], [31, -29, 18, C.teal]]) {
    deco(x - 1.4, -3, z - 1.4, x + 1.4, h, z + 1.4, c, 0, 'cyl');
    deco(x - 1.4, h, z - 1.4, x + 1.4, h + 3.4, z + 1.4, C.wood, 1, 'cone');
  }
  deco(24, -2, 27, 36, 4, 37, C.teal); deco(25, 4, 28, 35, 8, 36, C.orange); deco(27, 8, 29, 34, 11, 35, C.cream);
  deco(-37, -4, 26, -26, 8, 37, C.orange, 0, 'ball');
  return {
    ...m, id: 'hof', name: 'Klötzchenhof', note: 'Offen, mit Brücke', hx: 22, hz: 22, floor: true, voidY: -9,
    sky: [[0.30, 0.68, 0.86], [0.99, 0.93, 0.80]], sun: [0.5, 0.86, 0.34], base: [0.93, 0.80, 0.58],
    spawns: [[-16, -16], [16, -16], [-17, 15], [17, 15], [0, -19], [-19, 5], [19, -5], [-8, -18], [8, -18], [0, 20]],
    start: [0, 12, 0], orbit: [0, 1.2, 0, 13.5, 5.2],
    // Bridge and perches are worth a climb, full life lies in the open
    finds: [['p', 0, 0, 2.8], ['s', -8.6, 0, 2.8], ['s', 8.6, 0, 2.8], ['H', 0, -11.5], ['b', 0, 7], ['p', -18.5, 0], ['p', 18.5, 0],
      ['h', -12.5, -6], ['h', 12.5, 6], ['h', -5, 14], ['h', 5, -14], ['k', -10.5, 17.5], ['k', 11.5, -16.5]],
  };
}

// 2. Bath tub: islands above the water, jump pads, long views. Falling in costs health.
function wanne() {
  const m = builder();
  const { box, deco, at, pad } = m;
  deco(-60, -1.9, -60, 60, -1.5, 60, C.sky, 5);
  for (const [a, b, c, d] of [[-25, -19, 25, -17.5], [-25, 17.5, 25, 19], [-25, -17.5, -23.5, 17.5], [23.5, -17.5, 25, 17.5]]) box(a, -3, b, c, 2.4, d, C.white, 0);
  deco(-25.5, 2.4, -19.5, 25.5, 2.9, -17.2, C.cream); deco(-25.5, 2.4, 17.2, 25.5, 2.9, 19.5, C.cream);
  deco(-25.5, 2.4, -17.2, -23.2, 2.9, 17.2, C.cream); deco(23.2, 2.4, -17.2, 25.5, 2.9, 17.2, C.cream);
  // The boat in the middle
  box(-7, -1.7, -3.4, 7, 0.6, 3.4, C.wood, 1);
  deco(-7.4, 0.1, -3.7, 7.4, 0.4, -3.4, C.orange); deco(-7.4, 0.1, 3.4, 7.4, 0.4, 3.7, C.orange);
  box(-2.2, 0.6, -1.5, 2.2, 3, 1.5, C.orange);
  deco(-2.6, 3, -1.9, 2.6, 3.25, 1.9, C.cream);
  box(-2.6, 3, -1.9, 2.6, 3.25, 1.9, C.cream);
  at(0.9, 3.25, 0, 1.1, 2.1, 1.1, C.red, 7, 'cyl');
  for (const s of [-1, 1]) {
    at(s * 5.6, 0.6, s * 2.2, 1.5, 1.15, 1.5, C.wood, 3);
    at(s * 5.4, 0.6, -s * 2, 1.4, 1.05, 1.4, C.teal);
    at(s * 3.2, 0.6, s * -0.2, 0.9, 0.42, 1.2, C.yellow); at(s * 2.7, 0.6, s * -0.2, 0.01, 0.01, 0.01, C.yellow);
    // Sponges at both ends
    box(s < 0 ? -22.5 : 14.5, -1.7, -6, s < 0 ? -14.5 : 22.5, 0.4, 6, C.yellow, 6);
    at(s * 19.5, 0.4, 3.4, 2, 1.2, 2, C.wood, 3);
    at(s * 19.5, 0.4, -3.2, 2.4, 2.3, 1.2, s < 0 ? C.teal : C.orange, 7);
    at(s * 16, 0.4, 0, 1.2, 1.15, 3, C.cream);
    // Planks to the boat
    box(s < 0 ? -14.6 : 6.9, 0.18, -s * 1.6 - 0.9, s < 0 ? -6.9 : 14.6, 0.42, -s * 1.6 + 0.9, C.dark, 1);
    // Soap bars north and south
    for (const t of [-1, 1]) {
      const col = s * t < 0 ? C.teal : C.pink;
      box(s * 11 - 4, -1.7, t * 12 - 3, s * 11 + 4, 0.2, t * 12 + 3, col);
      at(s * 12.8, 0.2, t * 13.2, 1.7, 1.2, 1.7, C.wood, 3);
      at(s * 9.2, 0.2, t * 11, 0.7, 1.7, 2.6, C.cream, 7);
      // Stepping stones between soap and sponge
      box(s * 15.6 - 1.1, -1.7, t * 7.6 - 1.4, s * 15.6 + 1.1, 0.3, t * 7.6 + 1.4, C.orange, 0);
    }
    pad(s * 8, 0.2, 0 + s * 14.2, 1.7, 11.2);
    pad(-s * 8, 0.2, s * 14.2, 1.7, 11.2);
  }
  for (const t of [-1, 1]) {
    // Bridge between the soaps, a duck in the middle
    box(-7.1, 0.02, t * 12 - 0.9, 7.1, 0.24, t * 12 + 0.9, C.dark, 1);
    box(-1.1, -1.7, t * 7.4 - 4, 1.1, 0.26, t * 7.4 + 4, C.wood, 1);
    at(0, 0.26, t * 9.2, 1.5, 1.1, 1.3, C.red, 3);
  }
  // The giant duck behind the rim
  deco(28, -2, -14, 46, 12, 4, C.yellow, 0, 'ball'); deco(26, 9, -10, 37, 20, 1, C.yellow, 0, 'ball');
  deco(22.5, 12.4, -6.8, 28, 14.6, -2.2, C.orange, 0, 'ball'); deco(26.4, 15, -8.2, 27.8, 17, -6.8, C.ink, 0, 'ball'); deco(26.4, 15, -2.2, 27.8, 17, -0.8, C.ink, 0, 'ball');
  deco(-42, -2, -36, -32, 17, -26, C.teal, 0, 'cyl'); deco(-39.5, 17, -33.5, -34.5, 22, -28.5, C.cream, 0, 'cyl');
  deco(-20, -2, -40, -12, 12, -32, C.orange, 7, 'cyl'); deco(8, -4, 30, 20, 7, 42, C.pink, 0, 'ball');
  return {
    ...m, id: 'wanne', name: 'Badewanne', note: 'Inseln und Sprungfedern', hx: 23.5, hz: 17.5, floor: false, voidY: -1.5,
    sky: [[0.36, 0.76, 0.84], [1.0, 0.95, 0.86]], sun: [-0.42, 0.84, 0.42], base: [0.70, 0.88, 0.88],
    spawns: [[-18, 1.5, 0.4], [18, -1.5, 0.4], [-12, -11, 0.2], [12, 11, 0.2], [-12, 11.2, 0.2], [12, -11.2, 0.2], [-21, -5, 0.4], [21, 5, 0.4], [4, 1.2, 0.6], [-4, -1.2, 0.6]],
    start: [-18, 1.5, 0.4], orbit: [0, 0.6, 0, 15, 6],
    // Hearts on the stepping stones, full life on the cabin roof (jump from a crate)
    finds: [['H', -1.5, 0, 3.25], ['p', 0, -12.2, 0.26], ['p', 0, 12.2, 0.26], ['s', -21.3, 0, 0.4], ['s', 21.3, 0, 0.4], ['b', 0, 2.6, 0.6], ['k', 0, -2.6, 0.6],
      ['h', -15.6, -7.6, 0.3], ['h', 15.6, 7.6, 0.3], ['h', -15.6, 7.6, 0.3], ['h', 15.6, -7.6, 0.3], ['k', -14.2, 10.2, 0.2], ['k', 14.2, -10.2, 0.2]],
  };
}

// 3. Cushion fort: narrow lanes, corners, an upper floor. Close quarters.
function burg() {
  const m = builder();
  const { box, deco, at, pad } = m;
  deco(-16, -0.6, -16, 16, 0, 16, C.pink, 2);
  for (const [a, b, c, d, k] of [[-17.2, -17.2, 17.2, -16, C.teal], [-17.2, 16, 17.2, 17.2, C.teal], [-17.2, -16, -16, 16, C.orange], [16, -16, 17.2, 16, C.orange]]) box(a, 0, b, c, 4.4, d, k, 6);
  for (let i = 0; i < 8; i++) {
    const p = -14 + i * 4;
    for (const s of [-1, 1]) {
      deco(p - 1.7, 4.2, s * 16.6 - 0.8, p + 1.7, 5.6, s * 16.6 + 0.8, i % 2 ? C.cream : C.yellow, 6, 'ball');
      deco(s * 16.6 - 0.8, 4.2, p - 1.7, s * 16.6 + 0.8, 5.6, p + 1.7, i % 2 ? C.yellow : C.cream, 6, 'ball');
    }
  }
  // Keep: upper floor on four corner towers, open underneath
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    box(x < 0 ? -4.5 : 3, 0, z < 0 ? -4.5 : 3, x < 0 ? -3 : 4.5, 2.4, z < 0 ? -3 : 4.5, C.cream, 6);
  }
  box(-4.5, 2.4, -4.5, 4.5, 2.85, 4.5, C.wood, 1);
  for (const s of [-1, 1]) {
    box(-4.5, 2.85, s < 0 ? -4.5 : 4.1, -1.2, 3.7, s < 0 ? -4.1 : 4.5, C.orange, 6);
    box(1.2, 2.85, s < 0 ? -4.5 : 4.1, 4.5, 3.7, s < 0 ? -4.1 : 4.5, C.orange, 6);
  }
  at(0, 2.85, 0, 1.6, 1.1, 1.6, C.wood, 3);
  deco(-0.12, 3.9, -0.12, 0.12, 8.4, 0.12, C.wood, 1, 'cyl'); deco(0.1, 6.9, -0.04, 2.3, 8.3, 0.04, C.orange);
  // Stairs from east and west
  for (const s of [-1, 1]) for (let i = 1; i <= 7; i++) {
    const a = 4.5 + (7 - i) * 0.72;
    box(s < 0 ? -a - 0.74 : a, 0, -1.3, s < 0 ? -a : a + 0.74, i * 0.4, 1.3, i % 2 ? C.yellow : C.cream, 6);
  }
  // Lanes around it
  for (const s of [-1, 1]) {
    const a = s < 0 ? C.teal : C.orange;
    box(s < 0 ? -12.4 : 11.4, 0, -11.5, s < 0 ? -11.4 : 12.4, 2.6, -3, a, 6);
    box(s < 0 ? -12.4 : 11.4, 0, 3, s < 0 ? -11.4 : 12.4, 2.6, 11.5, a, 6);
    box(-8, 0, s < 0 ? -9 : 8, -2.2, 2.6, s < 0 ? -8 : 9, C.yellow, 6);
    box(2.2, 0, s < 0 ? -9 : 8, 8, 2.6, s < 0 ? -8 : 9, C.yellow, 6);
    box(-0.5, 0, s < 0 ? -16 : 12.6, 0.5, 2.6, s < 0 ? -12.6 : 16, C.cream, 6);
    at(s * 14.2, 0, 0, 1.4, 1.15, 1.4, C.wood, 3);
    at(s * 6.2, 0, -s * 12.6, 1.5, 1.15, 1.5, C.wood, 3);
    at(s * 7.6, 0, -s * 12.6, 1.3, 2.2, 1.3, C.dark, 3);
    at(s * 8.4, 0, s * 5.4, 1.4, 1.15, 1.4, C.dark, 3);
    pad(s * 14.2, 0, s * 14.2, 1.7, 10.4);
  }
  // Books and a lamp outside
  deco(-34, -3, -30, -20, 1, -20, C.red); deco(-33, 1, -29.5, -21, 4.4, -20.5, C.teal); deco(-34, 4.4, -30, -22, 7.6, -21, C.yellow);
  deco(24, -3, -28, 26, 16, -26, C.wood, 1, 'cyl'); deco(18.5, 14, -33.5, 31.5, 24, -20.5, C.cream, 0, 'cone');
  deco(20, -4, 22, 33, 8, 35, C.teal, 7, 'ball');
  return {
    ...m, id: 'burg', name: 'Kissenburg', note: 'Eng, mit Obergeschoss', hx: 16, hz: 16, floor: true, voidY: -9,
    sky: [[0.98, 0.72, 0.42], [1.0, 0.95, 0.82]], sun: [0.46, 0.82, -0.46], base: [0.95, 0.76, 0.60],
    spawns: [[-14, -14], [14, 13], [-14, 13], [14, -13], [-14, -5], [14, 5], [-4, 14], [4, -14], [-6.2, 6.5], [6.2, -6.5]],
    start: [-4, 14, 0], orbit: [0, 1.2, 0, 11.6, 6.6],
    // The keep holds the best, open to all four sides
    finds: [['p', 0, 2.6, 2.85], ['H', 0, -2.6, 2.85], ['s', 0, 0], ['p', 0, 10.8], ['b', 0, -10.8],
      ['h', -14.2, 6], ['h', 14.2, -6], ['h', 9.8, 12.5], ['h', -9.8, -12.5], ['k', -10, 13], ['k', 10, -13]],
  };
}

const MAKERS = { hof, wanne, burg };
const cache = new Map();
export const MAP_IDS = Object.keys(MAKERS);
export function getMap(id) {
  const key = MAKERS[id] ? id : 'hof';
  if (!cache.has(key)) {
    const map = MAKERS[key]();
    // Fifth value: free height above, so that a light column ends below a ceiling.
    map.finds = map.finds.map(([type, x, z, y = 0]) => [type, x, z, y, Math.min(7, ...map.solids.filter((b) => b.minY > y + 0.5 && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ).map((b) => b.minY - y))]);
    cache.set(key, map);
  }
  return cache.get(key);
}
