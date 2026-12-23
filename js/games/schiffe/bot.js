// Schiffe versenken: computer opponents. They only ever see the public match, never the other line-up.
import { UNKNOWN, HIT, areaCells, laneCells, neighbours, randomFleet, shipCells, shotsPerTurn, targets } from './rules.js';

export const LEVELS = [
  { id: 'leicht', name: 'Leicht', factor: 0.5, text: 'Schießt aufs Geratewohl' },
  { id: 'mittel', name: 'Mittel', factor: 1, text: 'Setzt nach einem Treffer nach' },
  { id: 'schwer', name: 'Schwer', factor: 1.6, text: 'Rechnet, wo noch Schiffe passen' },
  { id: 'admiral', name: 'Admiral', factor: 2.2, text: 'Merkt sich, wie du aufstellst' },
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

/* ---- What the admiral remembers from finished games (stored by the game) ---- */

/** memory: { [size]: { games, ships: number[], shots: number[] } } */
export function learn(memory, match, human, ships) {
  const { size } = match.cfg;
  const n = size * size;
  const old = memory?.[size];
  const good = old?.ships?.length === n && old?.shots?.length === n;
  const m = good ? { games: old.games, ships: [...old.ships], shots: [...old.shots] } : { games: 0, ships: new Array(n).fill(0), shots: new Array(n).fill(0) };
  const fade = 0.9; // recent games count more
  m.games = m.games * fade + 1;
  m.ships = m.ships.map((v) => v * fade);
  m.shots = m.shots.map((v) => v * fade);
  for (const s of ships) for (const c of shipCells(size, s)) m.ships[c] += 1;
  const first = match.log.filter((e) => e.by === human && e.t === 'shot').flatMap((e) => e.c).slice(0, 14);
  first.forEach((c, i) => { m.shots[c] += 1 - i / 20; });
  const round = (v) => Math.round(v * 1000) / 1000;
  return { ...memory, [size]: { games: round(m.games), ships: m.ships.map(round), shots: m.shots.map(round) } };
}

/** 1 = as likely as anywhere, more = the player likes this cell. Neighbouring cells share their weight. */
function prior(memory, size, fleet) {
  const m = memory?.[size];
  if (!m || !(m.games > 0) || m.ships?.length !== size * size) return null;
  const share = fleet.reduce((n, s) => n + s.len, 0) / (size * size);
  const trust = 2.5;
  return m.ships.map((v, c) => {
    const near = neighbours(size, c);
    const soft = v * 0.7 + (near.reduce((n, x) => n + m.ships[x], 0) / near.length) * 0.3;
    return (soft + trust * share) / ((m.games + trust) * share);
  });
}

export function botFleet(cfg, side, level, memory, rng = Math.random) {
  const shots = level === 'admiral' && memory?.[cfg.size]?.shots;
  if (!shots) return randomFleet(cfg, side, rng);
  // Out of several random line-ups, take one that avoids the player's favourite first shots.
  const options = Array.from({ length: 12 }, () => {
    const ships = randomFleet(cfg, side, rng);
    return { ships, risk: ships.reduce((n, s) => n + shipCells(cfg.size, s).reduce((m, c) => m + (shots[c] || 0), 0) / s.len, 0) };
  });
  return options.sort((a, b) => a.risk - b.risk)[Math.floor(rng() * 3)].ships;
}

/* ---- Probability map ---- */

/** Weight per cell: in how many ways can the ships that are still afloat lie there? */
export function density(match, by, likes = null) {
  const { cfg } = match;
  const { size } = cfg;
  const foe = match.sides[1 - by];
  const { view } = foe;
  const { blocked, fleet } = cfg.sides[1 - by];
  const sunk = new Set(foe.sunk.map((s) => s.i));
  const left = fleet.filter((_, i) => !sunk.has(i)).map((s) => s.len);
  const wounded = view.some((v) => v === HIT);
  const usable = new Uint8Array(view.length);
  for (let c = 0; c < view.length; c++) usable[c] = (view[c] === UNKNOWN && !blocked.includes(c)) || view[c] === HIT ? 1 : 0;
  // A sonar count that is not explained by hits yet makes its area more likely.
  const boost = new Float64Array(view.length).fill(1);
  for (const scan of foe.scans) {
    const area = areaCells(size, scan.c, 'sonar');
    const open = area.filter((c) => view[c] === UNKNOWN);
    const rest = scan.n - area.filter((c) => view[c] === HIT || view[c] === 3).length;
    for (const c of open) boost[c] *= rest > 0 ? 1 + (3 * rest) / open.length : 0.02;
  }
  const map = new Float64Array(view.length);
  for (const len of new Set(left)) {
    const count = left.filter((l) => l === len).length;
    for (let d = 0; d < 2; d++) {
      for (let y = 0; y < (d ? size - len + 1 : size); y++) {
        for (let x = 0; x < (d ? size : size - len + 1); x++) {
          const cells = shipCells(size, { x, y, d, len });
          if (cells.some((c) => !usable[c])) continue;
          const hits = cells.filter((c) => view[c] === HIT).length;
          if (hits === len) continue;
          if (wounded && !hits) continue;
          // Ships keep their distance: a hit right next to this position would belong to it.
          if (!cfg.touch && wounded && cells.some((c) => neighbours(size, c).some((n) => view[n] === HIT && !cells.includes(n)))) continue;
          let w = count * 30 ** Math.max(0, hits - 1);
          for (const c of cells) w *= boost[c];
          if (likes) w *= (cells.reduce((n, c) => n + likes[c], 0) / len) ** 2;
          for (const c of cells) if (view[c] === UNKNOWN) map[c] += w;
        }
      }
    }
  }
  return { map, wounded, shortest: Math.min(...left) };
}

function byDensity(match, by, count, likes, rng) {
  const { size } = match.cfg;
  const open = targets(match, by);
  const { map, wounded, shortest } = density(match, by, likes);
  let field = open;
  if (!wounded || !open.some((c) => map[c] > 0)) {
    // Every ship covers each of the `shortest` diagonals: one of them is enough while searching.
    const sums = new Array(shortest).fill(0);
    const size2 = new Array(shortest).fill(0);
    const group = (c) => ((c % size) + Math.floor(c / size)) % shortest;
    for (const c of open) {
      sums[group(c)] += map[c];
      if (map[c] > 0) size2[group(c)] += 1;
    }
    const mean = sums.map((s, i) => (size2[i] ? s / size2[i] : 0));
    const best = mean.indexOf(Math.max(...mean));
    const lane = open.filter((c) => map[c] > 0 && group(c) === best);
    if (lane.length >= count) field = lane;
  }
  const weight = new Map(field.map((c) => [c, map[c] * (1 + rng() * 0.04)]));
  const chosen = [];
  while (chosen.length < count) {
    let best = -1;
    for (const [c, w] of weight) if (best < 0 || w > weight.get(best)) best = c;
    if (best < 0) best = pick(open.filter((c) => !chosen.includes(c)), rng);
    chosen.push(best);
    weight.delete(best);
    for (const c of neighbours(size, best)) if (weight.has(c)) weight.set(c, weight.get(c) * (wounded ? 0.9 : 0.45));
  }
  return { cells: chosen, map, wounded };
}

function byHunting(match, by, count, rng) {
  const { size } = match.cfg;
  const { view } = match.sides[1 - by];
  const open = new Set(targets(match, by));
  const chosen = [];
  const step = (c, dx, dy) => {
    const x = (c % size) + dx;
    const y = Math.floor(c / size) + dy;
    return x >= 0 && y >= 0 && x < size && y < size ? y * size + x : -1;
  };
  const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (chosen.length < count) {
    const line = [];
    const around = [];
    for (let c = 0; c < view.length; c++) {
      if (view[c] !== HIT) continue;
      for (const [dx, dy] of ways) {
        const n = step(c, dx, dy);
        if (!open.has(n)) continue;
        const back = step(c, -dx, -dy);
        (back >= 0 && view[back] === HIT ? line : around).push(n);
      }
    }
    const next = pick(line.length ? line : around.length ? around : [...open], rng);
    chosen.push(next);
    open.delete(next);
  }
  return chosen;
}

/** Special weapon worth using now, or null. `skill` 0..3 */
function useTool(match, by, map, wounded, skill, rng) {
  const { tools } = match.sides[by];
  const { size } = match.cfg;
  const { view } = match.sides[1 - by];
  if (wounded || rng() > 0.25 + skill * 0.15) return null;
  const best = (list, value) => list.reduce((a, b) => (value(b) > value(a) ? b : a));
  const all = Array.from(view.keys());
  const open = all.filter((c) => view[c] === UNKNOWN);
  if (tools.sonar > 0 && !match.scanned && open.length < size * size * 0.85) {
    const gain = (c) => areaCells(size, c, 'sonar').reduce((n, x) => n + map[x], 0);
    const c = skill ? best(all, gain) : pick(open, rng);
    if (gain(c) > 0) return { by, t: 'sonar', c };
  }
  if (tools.air > 0) {
    const gain = (c) => areaCells(size, c, 'air').reduce((n, x) => n + map[x], 0);
    const c = skill ? best(all, gain) : pick(open, rng);
    if (gain(c) > 0) return { by, t: 'air', c };
  }
  if (tools.torpedo > 0) {
    const lanes = ['r', 'c'].flatMap((line) => Array.from({ length: size }, (_, i) => ({ line, i })));
    const gain = (l) => laneCells(size, l.line, l.i).reduce((n, x) => n + map[x], 0);
    const lane = skill ? best(lanes, gain) : pick(lanes, rng);
    if (gain(lane) > 0) return { by, t: 'torpedo', ...lane };
  }
  return null;
}

/** The bot's next action. `match` is the public match, `memory` what learn() collected. */
export function chooseAction(match, by, level, memory = null, rng = Math.random) {
  const count = shotsPerTurn(match, by);
  const skill = LEVELS.findIndex((l) => l.id === level);
  const likes = level === 'admiral' ? prior(memory, match.cfg.size, match.cfg.sides[1 - by].fleet) : null;
  const { tools } = match.sides[by];
  if (tools.sonar || tools.air || tools.torpedo) {
    const { map, wounded } = density(match, by, likes);
    const tool = useTool(match, by, map, wounded, skill, rng);
    if (tool) return tool;
  }
  if (skill >= 2) return { by, t: 'shot', c: byDensity(match, by, count, likes, rng).cells };
  if (skill === 1) return { by, t: 'shot', c: byHunting(match, by, count, rng) };
  const open = targets(match, by);
  const cells = [];
  while (cells.length < count) cells.push(...open.splice(Math.floor(rng() * open.length), 1));
  return { by, t: 'shot', c: cells };
}

