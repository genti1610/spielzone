// What each hover preview shows. See record.mjs for the helpers in `h`.
import fs from 'node:fs';

// Both arena games: the computer steers our own figure through an endless run. Always the same run, so `ms` picks the scene.
// ARENA_LOG=1 lists when something happens in the first 60 s.
async function arena(h, ms) {
  await h.js(() => { window.__clock.reseed(5); window.__arena.settings.skill = 'normal'; window.__arena.endless(); });
  if (process.env.ARENA_LOG) for (let t = 0, old = ''; t < 60000; t += 250) {
    const now = await h.js(() => { const s = window.__arena.sim, a = (s.figures || s.snakes); return JSON.stringify([s.me.alive, s.count.eaten ?? s.count.kills, s.count.splits, a.filter((f) => !f.alive && s.t - f.diedAt < 0.3 && Math.hypot(f.x - s.me.x, f.y - s.me.y) < 14).length ? 'platzt' : '', a.filter((f) => f.alive && Math.hypot(f.x - s.me.x, f.y - s.me.y) < 12).length]) + ' ' + Math.round(s.me.mass); });
    if (now.split(' ')[0] !== old) console.log(t, now); old = now.split(' ')[0]; await h.wait(250);
  }
  await h.wait(ms);
}

export const clips = {
  'kistenkampf': {
    m: 'kistenkampf.js', fn: 'mountKistenkampf',
    css: '.kk-ui, .kk > :not(canvas)', fps: 24, seconds: 4.2, soft: '1.5:1.5:5:5',
    patch: { 'kistenkampf.js': [['  return {\n    restart: () => {', `  window.__kk = {
    me: () => player, keys: () => keys, begin, bots: () => bots, hold: () => { intermission = 999; bots = []; },
    shoot: () => { ammo[weaponIdx] = Math.max(ammo[weaponIdx], 3); fireCurrentWeapon(); }, ground: (x, z) => groundBelow(x, 3, z), see: (o) => hasLineOfSight(player.x, player.y + player.eyeHeight, player.z, o.x, o.y + 1, o.z),
    enemy: (ci, x, z, hp) => { const b = makeEnemy(ci, (botSeq = botSeq + 1)); Object.assign(b, { x, z, hp, maxHp: hp, y: ci === 4 ? 2 : groundBelow(x, 3, z), yaw: Math.PI }); b.groundY = groundBelow(x, 3, z); bots.push(b); },
  };
  return {
    restart: () => {`]] },
    async play(h) {
      await h.js(() => {
        const K = window.__kk; K.begin(); K.hold(); let t = 0; Object.assign(K.me(), { x: -2, z: 17, yaw: 0.1, pitch: 0 });
        // Always six toys on open ground, near enough to see them burst
        const kinds = [0, 1, 0, 3, 0, 1, 2];
        const add = () => { const me = K.me(); for (let n = 0; n < 60; n++) { const a = me.yaw + (Math.random() - 0.5) * 1.3, d = 5 + Math.random() * 7, x = me.x + Math.sin(a) * d, z = me.z - Math.cos(a) * d; if (Math.abs(K.ground(x, z) - me.y) < 0.3 && K.see({ x, y: me.y, z }) && !K.bots().some((b) => Math.hypot(b.x - x, b.z - z) < 1.6)) { const c = kinds[t % 7]; K.enemy(c, x, z, c === 2 ? 110 : c ? 28 : 55); return; } } };
        window.__pilot = () => {
          const me = K.me(), k = K.keys(); me.hp = 100; t++;
          if (t % 5 === 0 && K.bots().filter((b) => !b.gone).length < 6) add();
          const want = -2 + Math.sin(t / 24) * 2.2; k.KeyA = me.x > want + 0.4; k.KeyD = me.x < want - 0.4;
          const list = K.bots().filter((b) => !b.gone && K.see(b)).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
          const o = list.includes(window.__on) ? window.__on : (window.__on = list[0]); if (!o) return;
          const dx = o.x - me.x, dz = o.z - me.z, yaw = Math.atan2(dx, -dz), pitch = Math.atan2(o.y + 0.75 - me.y - me.eyeHeight, Math.hypot(dx, dz));
          const turn = Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw)); me.yaw += Math.max(-0.07, Math.min(0.07, turn * 0.28)); me.pitch += (pitch - me.pitch) * 0.25;
          if (Math.abs(turn) < 0.09) K.shoot();
        };
        setInterval(window.__pilot, 33);
      });
      await h.wait(3000);
    },
  },
  'chess-royal': {
    m: 'chess-royal.js', fn: 'mountChessRoyal',
    css: '.ch > :not(.ch-stage)', speed: 1.5,
    patch: { 'chess-royal.js': [['    reset();\n    side = 1;', '    reset();\n    side = -1;'], ["rect: ui.free(start ? 'start' : 'game')", 'rect: { x: 0, y: 0, w: container.clientWidth, h: container.clientHeight }']] },
    // The immortal game plays behind the menu: here it comes to the mate and the king falls
    async play(h) { await h.wait(83200); },
  },
  'rasterbau': {
    m: 'rasterbau.js', fn: 'mountRasterbau',
    css: '.rb > .ui, .rb > :not(.stage):not(.ui)', crop: [1040, 650, 0, 25], seconds: 4.4,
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
  'word-agents': {
    m: 'word-agents.js', fn: 'mountWordAgents',
    css: '.wa-top, .wa-side { visibility: hidden }', crop: [776, 485, 10, 40],
    async play(h) {
      await h.tap('[data-k=start]'); await h.wait(1900); await h.tap('.wa-cover .is-main'); await h.wait(500);
      await h.page.fill('.wa-form input', 'Xylophonie'); for (let i = 0; i < 4; i++) await h.tap('.wa-num [aria-label="Zahl erhöhen"]');
      await h.tap('.wa-form .is-main'); await h.wait(300); await h.tap('.wa-cover .is-main'); await h.wait(900);
      await h.js(() => { const g = window.__game.debug().game, own = g.key.map((k, i) => (k === g.team ? i : -1)).filter((i) => i >= 0); window.__cards = [own[4], own[1], own[3], g.key.indexOf(3)]; });
    },
    // Three hits, then the trap: all cards show their colour
    async frame(h, i) {
      const n = Math.floor((i - 14) / 22), k = (i - 14) % 22; if (n < 0 || n > 3) return;
      if (k === 0) await h.js((c) => document.querySelector(`.wa-card:nth-child(${window.__cards[c] + 1})`).click(), n);
      if (k === 8) await h.tap('[data-k=turn]');
    },
  },
  'scribble': {
    m: 'scribble.js', fn: 'mountScribble',
    crop: [650, 406, 188, 92],
    async play(h) {
      await h.tap('[data-k=start]'); await h.wait(600); await h.tap('.kr-over .is-main'); await h.wait(500); await h.tap('.kr-choice'); await h.wait(600);
      const r = await h.js(() => { const b = document.querySelector('.kr-canvas').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      const arc = (cx, cy, rx, ry, a, b, n) => Array.from({ length: n + 1 }, (_, i) => [cx + rx * Math.cos(a + ((b - a) * i) / n), cy + ry * Math.sin(a + ((b - a) * i) / n)]);
      const P = Math.PI, at = ([x, y]) => [r[0] + r[2] * x, r[1] + r[3] * y];
      // A cat: head with ears in one line, then colour, face and whiskers
      const head = [...arc(0.5, 0.52, 0.2, 0.27, -0.3 * P, 1.3 * P, 44), [0.34, 0.12], [0.45, 0.255], [0.55, 0.255], [0.66, 0.12], [0.618, 0.302]];
      h.todo = [
        ['line', head, 1], ['tap', '[aria-label^="Füllen"]'], ['tap', '[aria-label="Orange"]'], ['dot', [0.5, 0.45]], ['tap', '[aria-label^="Stift"]'], ['tap', '[aria-label="Schwarz"]'],
        ['line', arc(0.43, 0.46, 0.018, 0.03, 0, 2 * P, 8), 2], ['line', arc(0.57, 0.46, 0.018, 0.03, 0, 2 * P, 8), 2],
        ['line', [[0.48, 0.57], [0.52, 0.57], [0.5, 0.6], [0.48, 0.57]], 1], ['line', [...arc(0.465, 0.61, 0.035, 0.05, P, 0, 6), ...arc(0.535, 0.61, 0.035, 0.05, P, 0, 6)], 2],
        ['line', [[0.4, 0.57], [0.24, 0.53]], 1], ['line', [[0.4, 0.61], [0.24, 0.64]], 1], ['line', [[0.6, 0.57], [0.76, 0.53]], 1], ['line', [[0.6, 0.61], [0.76, 0.64]], 1],
      ];
      h.at = at; h.k = 0;
    },
    async frame(h, i) {
      const job = i < 4 ? null : h.todo[0]; if (!job) return;
      const [kind, what, step] = job, mouse = h.page.mouse;
      if (kind === 'tap') { h.todo.shift(); return h.tap(what); }
      if (kind === 'dot') { h.todo.shift(); return mouse.click(...h.at(what)); }
      if (h.k === 0) { await mouse.move(...h.at(what[0])); await mouse.down(); h.k = 1; }
      for (let n = 0; n < step && h.k < what.length; n++) await mouse.move(...h.at(what[h.k++]), { steps: 2 });
      if (h.k >= what.length) { await mouse.up(); h.k = 0; h.todo.shift(); }
    },
  },
  'stadt-land': {
    m: 'stadt-land.js', fn: 'mountStadtLand',
    css: '.sl-foot { visibility: hidden }', crop: [800, 500, 160, 84],
    patch: { 'stadt-land.js': [['const letter = pool[Math.floor(Math.random() * pool.length)];', "const letter = 'M';"]] },
    async play(h) { await h.tap('[data-k=start]'); await h.wait(900); await h.tap('.is-stop'); await h.wait(700); h.words = ['München', 'Mexiko', 'Mosel', 'Mia', 'Murmeltier', 'Maurer']; },
    async frame(h, i) {
      if (!(await h.js(() => document.querySelectorAll('.sl-field input').length))) return;
      h.from ??= i + 3; let n = (i - h.from) * 1; if (n < 0) return;
      for (const [k, w] of h.words.entries()) {
        if (n < w.length) return h.js(([a, t]) => { const e = document.querySelectorAll('.sl-field input')[a]; e.focus(); e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, [k, w.slice(0, n + 1)]);
        n -= w.length + 1; if (n < 0) return;
      }
    },
  },
  'stapelwerk': {
    m: 'stapelwerk.js', fn: 'mountStapelwerk',
    css: '.sw > .ui, .sw > :not(.stage):not(.ui)', crop: [800, 500, 200, 200],
    async play(h) {
      await h.js(async () => {
        const d = window.__game.debug, { choose } = await import('/js/games/stapelwerk/bot.js'), { createField } = await import('/js/games/stapelwerk/sim.js');
        const best = (f) => choose({ grid: f.grid, active: f.active, hold: null, queue: [], holdUsed: true }, { well: true });
        // A real stack, grown by the rivals' own bot with a free column on the right
        const g = createField({}); g.spawn();
        for (let n = 0; n < 300 && g.grid.filter((r) => r.slice(0, 9).every(Boolean) && !r[9]).length < 8; n++) {
          if (g.active.type === 'I') { g.spawn(); continue; }
          const m = best(g); if (!m) break;
          Object.assign(g.active, { rot: m.rot, x: m.x, y: m.y }); g.lock();
        }
        window.__fill = () => {
          const f = d.s.field; g.grid.forEach((r, y) => r.forEach((v, x) => { f.grid[y][x] = v; }));
          f.queue.splice(0, f.queue.length, 'L', 'J', 'I', 'O', 'T', 'S', 'I', 'Z'); f.spawn('I');
        };
        window.__pilot = () => {
          const f = d.s.field, a = f.active; if (!a) return;
          if (a.type === 'I') { if (a.rot !== 1) f.turn(1); else if (!f.shift(1)) f.drop(); return; }
          const m = best(f); if (a.rot !== m.rot) f.turn(1); else if (a.x === m.x || !f.shift(Math.sign(m.x - a.x))) f.drop();
        };
        d.startMode('marathon');
      });
      await h.until(() => window.__game.debug.s.phase === 'playing'); await h.js(() => window.__fill());
    },
    async frame(h, i) { if (i > 3 && i % 4 === 0) await h.js(() => window.__pilot()); },
  },
  'schlangenrevier': {
    m: 'schlangenrevier.js', fn: 'mountSchlangenrevier',
    css: '.ar > :not(.ar-stage)', crop: [920, 575, 100, 62], arenaT: 5000,
    patch: { 'arena/spiel.js': [["me.bot = online && (document.hidden || screen !== 'play');", 'me.bot = true;'], ['if (window.__arenaDebug)', 'if (true)']], 'schlangenrevier.js': [["name: 'Du', look: s.look, mass: START", "name: 'Du', look: s.look, persona: 'sammler', skill: 'hard', mass: 330"], ['R: 50,', 'R: 28,'], ['mass: START + ((i * 37) % 110)', 'mass: 90 + ((i * 37) % 140)']] },
    async play(h) { await arena(h, this.arenaT); },
  },
  'snake': {
    m: 'snake.js', fn: 'mountSnake',
    css: '.snk > :not(canvas)', crop: [1040, 650, 40, 45],
    store: { spielzone_snake_settings: { bots: 5, vspeed: 'fast' } },
    patch: { 'snake.js': [["name: 'Du', ai: null", "name: 'Du', ai: 'hard'"]] },
    async play(h) { await h.js(() => { window.__game.act('match'); }); await h.wait(5200); },
  },
  'zellkampf': {
    m: 'zellkampf.js', fn: 'mountZellkampf',
    css: '.ar > :not(.ar-stage)', crop: [880, 550, 120, 75], arenaT: 7600,
    patch: { 'arena/spiel.js': [["me.bot = online && (document.hidden || screen !== 'play');", 'me.bot = true;'], ['if (window.__arenaDebug)', 'if (true)']], 'zellkampf.js': [["name: 'Du', look: s.look, mass: START", "name: 'Du', look: s.look, persona: 'teiler', skill: 'brutal', mass: 260"], ['R: 46,', 'R: 25,'], ['mass: START + ((i * 29) % 80)', 'mass: 40 + ((i * 29) % 110)']] },
    async play(h) { await arena(h, this.arenaT); },
  },
  'kartensturm': {
    m: 'kartensturm.js', fn: 'mountKartensturm',
    css: '.ks > :not(.ks-stage)', speed: 1.5, crop: [1088, 680, 16, 20],
    patch: { 'kartensturm.js': [["const isBot = (p) => P[p].kind === 'bot';", "const isBot = (p) => { P[p].level ||= 'mittel'; return true; };"]] },
    async play(h) { await h.tap('[data-act=start]'); await h.wait(12000); },
  },
  'mietkoenig': {
    m: 'mietkoenig/index.js', fn: 'mountMietkoenig',
    fps: 24, seconds: 4.4, soft: '1.5:1.5:5:5',
    async play(h) {
      await h.js(async () => {
        window.__game.destroy(); const host = document.getElementById('m');
        const [B, E, Bot, D] = await Promise.all(['board3d', 'engine', 'bot', 'data'].map((n) => import(`/js/games/mietkoenig/${n}.js`)));
        const board = B.createBoard(host, {}); let s = E.createGame({ seed: 7, players: [0, 1, 2, 3].map((i) => ({ id: 'p' + i, name: 'S' + i, color: D.COLORS[i], token: D.TOKENS[i].id, bot: 'mittel' })) });
        // Late in the game: every street has an owner, many houses and hotels
        Object.values(D.GROUPS).forEach((g, k) => g.spaces.forEach((i) => { s.props[i] = { owner: 'p' + (k % 4), houses: 0, mortgaged: false }; }));
        [[1, 5], [3, 5], [6, 3], [8, 4], [9, 5], [11, 4], [13, 4], [14, 5], [16, 3], [18, 3], [19, 4], [21, 3], [23, 3], [24, 5], [26, 2], [27, 3], [29, 4], [31, 2], [32, 4], [34, 3], [37, 5], [39, 5]].forEach(([i, n]) => { if (s.props[i]) s.props[i].houses = n; });
        [13, 24, 6, 37].forEach((pos, i) => { s.players['p' + i].pos = pos; s.players['p' + i].money = 2500; }); s.current = 'p0';
        // Building and trading happen before the clip, it starts with the dice
        const next = () => { const pid = E.waitingFor(s)[0]; return E.act(s, pid, Bot.chooseAction(s, pid)); };
        let r = next(); while (!r.events.some((e) => e.t === 'dice')) { s = r.state; r = next(); }
        board.sync(s); board.setCamera('folgen');
        window.__go = async () => { for (;; r = next()) { for (const e of r.events) await board.play(e, r.state); s = r.state; board.sync(s); await new Promise((f) => setTimeout(f, 120)); } };
      });
      await h.wait(1500);
    },
    async frame(h, i) { if (i === 4) await h.js(() => { window.__go(); }); },
  },
  'schiffe-versenken': {
    m: 'schiffe-versenken.js', fn: 'mountSchiffeVersenken',
    css: '.sv > :not(.sv-stage)', crop: [760, 475, 360, 90],
    store: { spielzone_schiffe: { level: 'leicht', rules: { fleet: 'international', touch: true, again: true, special: true } } },
    patch: { 'schiffe-versenken.js': [['match: () => shown,', 'match: () => shown, foes: () => fleets[1], act, busy: () => busy,']] },
    async play(h) {
      await h.tap('[data-do=start]'); await h.wait(900); await h.tap('[data-do=ready]'); await h.wait(1500);
      await h.js(async () => {
        const { shipCells } = await import('/js/games/schiffe/rules.js'), g = window.__game;
        const n = g.probe().size, ships = g.foes().map((s) => shipCells(n, s)).sort((a, b) => b.length - a.length), taken = new Set(ships.flat());
        const water = [...Array(n * n).keys()].filter((c) => !taken.has(c)).filter((c, i) => i % 9 === 4);
        // Before the clip: some water, one ship sunk, one nearly. In the clip: sink it, then an air raid on the big one.
        window.__before = [...ships[2], ...ships[1].slice(1), water[1], water[3], water[5]];
        window.__clip = [{ t: 'shot', c: [ships[1][0]] }, { t: 'air', c: ships[0][ships[0].length >> 1] }, { t: 'shot', c: [ships[3][0]] }, { t: 'shot', c: [ships[3][1]] }];
        window.__fire = (a) => { if (!g.busy() && g.match().turn === 0) { g.act({ by: 0, ...a }); return true; } return false; };
      });
      for (let i = 0; i < 40 && await h.js(() => window.__before.length); i++) { await h.until(() => !window.__game.busy() && window.__game.match().turn === 0, 20000, 100); await h.js(() => window.__fire({ t: 'shot', c: [window.__before[0]] }) && window.__before.shift()); await h.wait(100); }
      await h.until(() => !window.__game.busy() && window.__game.match().turn === 0, 20000, 50); await h.wait(600);
    },
    async frame(h, i) { if (i > 3) await h.js(() => { if (window.__clip.length && window.__fire(window.__clip[0])) window.__clip.shift(); }); },
  },
  'ludo-club': {
    m: 'ludo-club.js', fn: 'mountLudoClub',
    css: '.ludo > :not(.ludo-stage)',
    patch: { 'ludo-club.js': [['{ left: 224, right: 18, top: 12, bottom: 12 }', '{ left: 10, right: 10, top: 6, bottom: 6 }']] },
    async play(h) {
      await h.tap('[data-v=solo]'); await h.wait(500); await h.tap('[data-act=start]'); await h.wait(600);
      // Two fields behind another piece, and the die shows a two
      await h.js(() => { crypto.getRandomValues = (a) => { a[0] = 1; return a; }; window.__game.debug({ turn: 0, phase: 'roll', tries: 0, sixes: 0, tokens: [[23, 11, 42, -1], [8, 31, -1, -1], [5, 30, -1, -1], [14, 41, -1, -1]] }); });
      await h.wait(1300);
    },
    async frame(h, i) {
      if (i === 5) await h.page.keyboard.press(' ');
      if (i > 20) await h.js(() => { const d = window.__game.debug(); if (window.__took || !d.waiting || !d.shown.moves?.length || d.shown.turn !== 0) return; window.__took = 1; dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true })); });
    },
  },
  'wuestensprint': {
    m: 'wuestensprint.js', fn: 'mountWuestensprint',
    css: '.wsp > :not(.wsp-stage)', fps: 24, seconds: 4.2, soft: '1.5:1.5:5:5', crop: [880, 550, 0, 70],
    async play(h) {
      await h.page.addScriptTag({ type: 'module', content: fs.readFileSync(new URL('./wuestensprint-bot.js', import.meta.url), 'utf8') });
      await h.page.waitForFunction('window.__auto');
      await h.js(() => { const d = window.__game.debug; d.set({ kind: 'reise', open: 17, index: 7, level: 'mittel' }); d.begin(); window.__auto(); });
      await h.wait(9000);
    },
  },
  'gravity-flip': {
    m: 'gravity-flip.js', fn: 'mountGravityFlip',
    css: '.gf > :not(.gf-stage)', crop: [840, 525, 60, 88],
    async play(h) { await h.js(() => { const d = window.__game.debug; d.play(20); d.auto(); }); await h.wait(9000); },
  },
  'neon-drift': {
    m: 'neon-drift.js', fn: 'mountNeonDrift',
    css: '.nd > :not(.nd-stage)', fps: 24, seconds: 4, soft: '1.5:1.5:5:5',
    patch: { 'neon-drift.js': [
      ['sim.step(readInput())', 'sim.step((window.__driver ??= makeBot({ delay: 0.05, noise: 0.1, stage: 3 }))(sim))'],
      ['  function drive() {', '  window.__peek = { save, drive, get sim() { return sim; } };\n  function drive() {'],
    ] },
    async play(h) {
      await h.js(() => { const p = window.__peek; Object.assign(p.save, { track: 2, open: 14, level: 2, driver: 2 }); p.drive(); }); await h.wait(9000);
      await h.until(() => window.__peek.sim.car.drift && window.__peek.sim.car.stage >= 1, 30000, 50);
    },
  },
  'prism-break': {
    m: 'prism-break.js', fn: 'mountPrismBreak',
    css: '.pb > :not(.pb-stage)',
    async play(h) { await h.js(() => { const d = window.__game.debug; d.play(0); d.bot(); }); await h.wait(700); },
  },
  'orbit-guard': {
    m: 'orbit-guard.js', fn: 'mountOrbitGuard',
    css: '.og > :not(.og-stage)', crop: [832, 520, 144, 85],
    async play(h) {
      await h.js(() => { const d = window.__game.debug; d.night(14); d.auto(); const s = d.sim; s.hp = s.maxHp = 40; });
      await h.until(() => window.__game.debug.sim.boss, 40000); await h.wait(3500);
    },
  },
  'cyber-duel': {
    m: 'cyber-duel.js', fn: 'mountCyberDuel',
    css: '.cd > :not(.cd-stage)',
    async play(h) {
      await h.js(() => { const d = window.__game.debug; d.rival(5); d.auto(); }); await h.wait(1500);
      await h.js(() => window.__game.debug.view.setMode({ yaw: -0.3, pitch: 0.72, zoom: 1.12, inset: { l: 0, r: 0, t: 30, b: 0 } })); await h.wait(2500);
    },
  },
  'signalfolge': {
    m: 'signalfolge.js', fn: 'mountSignalfolge',
    css: '.sf > .ui, .sf > :not(.stage):not(.ui)', crop: [720, 450, 205, 115],
    async play(h) { await h.js(() => window.__game.debug.start(25)); await h.until(() => window.__game.debug.s.phase === 'swap', 30000, 50); },
    async frame(h, i) {
      await h.js((n) => {
        const d = window.__game.debug, s = d.s; if (s.phase !== 'input') return;
        window.__in ??= n; const k = (n - window.__in) % 12;
        if (k === 5) [...s.seq[s.order[s.at]].p].forEach((p) => d.press(p));
        if (k === 10) d.view.release();
      }, i);
    },
  },
};
