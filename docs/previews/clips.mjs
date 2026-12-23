// What each hover preview shows. See record.mjs for the helpers in `h`.
import fs from 'node:fs';

export const clips = {
  'kistenkampf': {
    m: 'kistenkampf.js', fn: 'mountKistenkampf',
    css: '.kk-ui, .kk > :not(canvas)',
    patch: { 'kistenkampf.js': [['  return {\n    restart: () => {', `  window.__kk = { me: () => player, keys: () => keys, begin, bots: () => bots, los: (o) => hasLineOfSight(player.x, player.y + player.eyeHeight, player.z, o.x, o.y + 1, o.z), nav: (() => { const f = { dist: null, key: '' }; return (o) => { fillField(f, [o]); return navDirection(player, f); }; })(), shoot: () => { ammo[weaponIdx] = Math.max(ammo[weaponIdx], 3); fireCurrentWeapon(); }, skip: (w) => { bots = []; wave = w; waveSpawned = 0; intermission = 0.05; }, weapon: (i) => { weaponIdx = i; } };
  return {
    restart: () => {`]] },
    async play(h) {
      await h.js(() => {
        const K = window.__kk; K.begin(); K.skip(5); let side = 1, t = 0;
        window.__pilot = () => {
          const me = K.me(), k = K.keys(); me.hp = 100; if (++t % 26 === 0) side = -side;
          let best = null, bd = 1e9; for (const b of K.bots()) { if (b.gone) continue; const d = Math.hypot(b.x - me.x, b.z - me.z) + (K.los(b) ? 0 : 40) + Math.abs(b.x === window.__last?.x ? 0 : 4); if (d < bd) { bd = d; best = b; } }
          k.KeyW = k.KeyA = k.KeyD = false; if (!best) return; window.__last = best;
          let yaw, pitch = 0; const nav = bd > 40 ? K.nav(best) : null;
          if (nav) { yaw = Math.atan2(nav[0], -nav[1]); k.KeyW = true; } else { const dx = best.x - me.x, dz = best.z - me.z; yaw = Math.atan2(dx, -dz); pitch = Math.atan2(best.y + 0.7 - me.y - me.eyeHeight, Math.hypot(dx, dz)); k.KeyW = bd > 9; k.KeyA = side < 0; k.KeyD = side > 0; }
          const turn = Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw)); me.yaw += Math.max(-0.12, Math.min(0.12, turn * 0.3)); me.pitch += (pitch - me.pitch) * 0.3;
          if (!nav && Math.abs(turn) < 0.1) K.shoot();
        };
        setInterval(window.__pilot, 33);
      });
      await h.wait(9000);
    },
  },
  'chess-royal': { m: 'chess-royal.js', fn: 'mountChessRoyal' },
  'rasterbau': {
    m: 'rasterbau.js', fn: 'mountRasterbau',
    css: '.rb > .ui, .rb > :not(.stage):not(.ui)', seconds: 4.4,
    async play(h) {
      await h.js(() => {
        const d = window.__game.debug; d.startEndless(); const s = d.state, c = '.rgbcn';
        const rows = ['bb.rrr.g', '.gcrrr..', 'nnc...bb', 'rnc...gb', 'rrb...gg', '..bccc.n', 'gggccc.n', 'g..ccc..'];
        rows.forEach((r, y) => [...r].forEach((ch, x) => { s.board[y * 8 + x] = c.indexOf(ch); }));
        s.tray.forEach((t, i) => { t.p = [{ s: 'k', c: 2 }, { s: 'f', c: 1 }, { s: 'h', c: 3 }][i]; });
        // slot, row, column, start and end of the drag in frames
        window.__moves = [[0, 2, 3, 6, 30], [1, 6, 3, 56, 78], [2, 0, 2, 98, 122]];
      });
      await h.wait(900);
    },
    async frame(h, i) {
      const m = (await h.js(() => window.__moves)).find((q) => i >= q[3] && i <= q[4]); if (!m) return;
      const g = await h.js(async ([slot, r, c]) => { const { SHAPES } = await import('/js/games/rasterbau/core.js'); const d = window.__game.debug, v = d.view, s = SHAPES[d.state.tray[slot].p.s], at = v.slots[slot]; return [v.project(at.x, 0, at.z), v.project(c + (s.w - 1) / 2 - 3.5, 0.45, r + (s.h - 1) / 2 - 3.5)]; }, m);
      const u = Math.min(1, (i - m[3]) / (m[4] - m[3] - 4)), e = u * u * (3 - 2 * u);
      await h.page.mouse.move(g[0][0] + (g[1][0] - g[0][0]) * e, g[0][1] + (g[1][1] - g[0][1]) * e - Math.sin(u * Math.PI) * 30);
      if (i === m[3]) await h.page.mouse.down(); if (i === m[4]) await h.page.mouse.up();
    },
  },
  'word-agents': { m: 'word-agents.js', fn: 'mountWordAgents' },
  'scribble': { m: 'scribble.js', fn: 'mountScribble' },
  'stadt-land': { m: 'stadt-land.js', fn: 'mountStadtLand' },
  'stapelwerk': {
    m: 'stapelwerk.js', fn: 'mountStapelwerk',
    css: '.sw > .ui, .sw > :not(.stage):not(.ui)',
    async play(h) {
      await h.js(async () => {
        const d = window.__game.debug, { choose } = await import('/js/games/stapelwerk/bot.js'), { createField } = await import('/js/games/stapelwerk/sim.js');
        d.startMode('marathon'); const f = d.s.field;
        // A real stack, grown by the rivals' own bot with a free column on the right
        const g = createField({}); g.spawn(); for (let n = 0; n < 400; n++) { const m = choose(g, { well: true }); if (!m || (g.grid.filter((r) => r.slice(0, 9).every(Boolean) && !r[9]).length >= 8)) break; if (g.active.type === 'I') { g.spawn(); continue; } Object.assign(g.active, { rot: m.type === g.active.type ? m.rot : 0, x: m.type === g.active.type ? m.x : 3, y: m.type === g.active.type ? m.y : g.active.y }); g.lock(); }
        g.grid.forEach((r, y) => r.forEach((v, x) => { f.grid[y][x] = v; }));
        window.__feed = ['I', 'L', 'J', 'I', 'O', 'T', 'I'];
        window.__pilot = () => { const a = f.active; if (!a) return; const goal = a.type === 'I' ? { rot: 1, x: 7 } : choose({ grid: f.grid, active: a, hold: null, queue: [], holdUsed: true }, { well: true }); if (a.type === 'I') { if (a.rot !== 1) return f.turn(1); if (!f.shift(1)) f.drop(); return; } if (a.rot !== goal.rot) f.turn(1); else if (a.x !== goal.x && f.shift(Math.sign(goal.x - a.x))) return; else f.drop(); };
      });
      await h.wait(3600);
      await h.js(() => { const f = window.__game.debug.s.field; f.queue.splice(0, f.queue.length, 'L', 'J', 'I', 'O', 'T', 'S', 'I', 'Z'); f.spawn('I'); });
    },
    async frame(h, i) { if (i > 5 && i % 4 === 0) await h.js(() => window.__pilot()); },
  },
  'schlangenrevier': { m: 'schlangenrevier.js', fn: 'mountSchlangenrevier' },
  'snake': {
    m: 'snake.js', fn: 'mountSnake',
    css: '.snk > :not(canvas)',
    store: { spielzone_snake_settings: { bots: 5, vspeed: 'fast' } },
    patch: { 'snake.js': [["name: 'Du', ai: null", "name: 'Du', ai: 'hard'"]] },
    async play(h) { await h.js(() => { window.__game.act('match'); }); await h.wait(16000); },
  },
  'zellkampf': { m: 'zellkampf.js', fn: 'mountZellkampf' },
  'kartensturm': { m: 'kartensturm.js', fn: 'mountKartensturm' },
  'mietkoenig': { m: 'mietkoenig/index.js', fn: 'mountMietkoenig' },
  'schiffe-versenken': { m: 'schiffe-versenken.js', fn: 'mountSchiffeVersenken' },
  'ludo-club': { m: 'ludo-club.js', fn: 'mountLudoClub' },
  'wuestensprint': {
    m: 'wuestensprint.js', fn: 'mountWuestensprint',
    css: '.wsp > :not(.wsp-stage)',
    async play(h) {
      await h.page.addScriptTag({ type: 'module', content: fs.readFileSync(new URL('./wuestensprint-bot.js', import.meta.url), 'utf8') });
      await h.page.waitForFunction('window.__auto');
      await h.js(() => { const d = window.__game.debug; d.set({ kind: 'reise', open: 17, index: 13, level: 'mittel' }); d.begin(); window.__auto(); });
      await h.wait(9000);
    },
  },
};
