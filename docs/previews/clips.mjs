// What each hover preview shows. See record.mjs for the helpers in `h`.

// Both arena games: the computer steers our own figure, which starts grown up. Runs still differ a little:
// look at the sheet (--draft) and record again if the moment is dull. FIND=1 lists what happens in the first 60 s.
async function arena(h, mass, ms) {
  await h.js((m) => { while (window.__arena.sim.tick < 420) window.__clock.advance(1000 / 60, 1000 / 60); window.__clock.reseed(5); const a = window.__arena, { sim } = a; a.play(); const { me } = sim; sim.setAlive(me, me.x, me.y, me.a, m, 0.7); sim.persona(me); me.shield = 0; }, mass);
  if (process.env.FIND) for (let t = 0, old = ''; t < 60000; t += 250) {
    const now = await h.js(() => { const { sim } = window.__arena, { me } = sim, near = sim.all.filter((o) => o !== me && o.alive && sim.touches(o, me.x, me.y, 30)); return `${me.alive} kills ${me.kills} cells ${me.cells?.length ?? '-'} near ${near.length} mass ${Math.round(me.mass)}`; });
    if (now.split(' mass')[0] !== old) console.log(t, now); old = now.split(' mass')[0]; await h.wait(250);
  }
  else await h.wait(ms);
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
    css: '.ds > :not(.ds-stage)', crop: [1040, 650, 60, 30],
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
    css: '.ar > :not(.ar-stage)', at: 33400,
    patch: { 'arena/spiel.js': [['me.bot = online && auto;', 'me.bot = true;'], ['if (window.__arenaDebug)', 'if (true)']] },
    async play(h) { await arena(h, 900, this.at); },
  },
  'snake': {
    m: 'snake.js', fn: 'mountSnake',
    css: '.snk > :not(.snk-canvas)', crop: [1040, 650, 40, 25],
    store: { spielzone_snake_settings: { who: '3', vspeed: 'fast', skill: 'hard', kind: 'harvest', arena: 'blocks', vsize: 'm' } },
    async play(h) { await h.js(() => { const g = window.__game; Object.assign(g.inspect().settings, { who: '3', vspeed: 'fast', skill: 'hard', kind: 'harvest', arena: 'blocks', vsize: 'm' }); g.act('match'); g.inspect().sim.snakes[0].ai = 'hard'; }); await h.wait(16000); },
  },
  'zellkampf': {
    m: 'zellkampf.js', fn: 'mountZellkampf',
    css: '.ar > :not(.ar-stage)', crop: [800, 500, 160, 100],
    patch: { 'arena/spiel.js': [['me.bot = online && auto;', 'me.bot = true;'], ['if (window.__arenaDebug)', 'if (true)']] },
    async play(h) {
      await arena(h, 620, 3000);
      // Company within reach: smaller cells to jump at, and one bigger than us
      await h.js(() => { const { sim } = window.__arena, { me } = sim, others = sim.all.filter((o) => o !== me && o.alive).slice(-9);
        [[0.3, 17, 130], [0.9, 30, 90], [-0.5, 30, 150], [-1.2, 26, 70], [1.7, 34, 110], [2.5, 28, 60], [3.4, 40, 170], [0.1, 44, 60], [-2.2, 62, 2300]].forEach(([a, d, m], i) => { const o = others[i]; sim.setAlive(o, me.x + Math.cos(me.a + a) * d, me.y + Math.sin(me.a + a) * d, me.a + a, m); sim.persona(o); o.hot = true; o.shield = 0; });
        me.bold = 1; me.splitT = 0.5; me.care = 0.5; });
      await h.wait(200);
    },
    async frame(h, i) { if (i === 60) await h.js(() => { window.__arena.sim.me.want = 1; }); },
  },
  'kartensturm': {
    m: 'kartensturm.js', fn: 'mountKartensturm',
    css: '.ks > :not(.ks-stage)', speed: 1.5, crop: [1088, 680, 16, 20],
    patch: { 'kartensturm.js': [["const isBot = (p) => P[p].kind === 'bot';", "const isBot = (p) => { P[p].level ||= 'mittel'; return true; };"]] },
    async play(h) { await h.tap('[data-act=start]'); await h.wait(12000); },
  },
  'mietkoenig': {
    m: 'mietkoenig/index.js', fn: 'mountMietkoenig',
    crop: [1040, 650, 40, 25], fps: 24, soft: '1.5:1.5:5:5', speed: 1.25,
    async play(h) {
      await h.js(async () => {
        window.__game.destroy(); const host = document.getElementById('m');
        const [B, E, Bot, D] = await Promise.all(['board3d', 'engine', 'bot', 'data'].map((n) => import(`/js/games/mietkoenig/${n}.js`)));
        const board = B.createBoard(host, {}); const start = (seed) => E.createGame({ seed, first: 'p0', players: [0, 1, 2, 3].map((i) => ({ id: 'p' + i, name: 'S' + i, color: D.COLORS[i], token: D.TOKENS[i].id, bot: 'mittel' })) }); let s;
        // Late in the game: every street has an owner, many houses and skyscrapers
        const fill = () => { Object.values(D.GROUPS).forEach((g, k) => g.spaces.forEach((i, n) => { s.props[i] = { owner: 'p' + (k % 4), houses: D.SPACES[i].type !== 'street' ? 0 : g === D.GROUPS.atelier ? 3 : g === D.GROUPS.campus ? 5 : [5, 4, 5, 3][(n + k) % 4], mortgaged: false }; }));
        [16, 24, 6, 31].forEach((pos, i) => { s.players['p' + i].pos = pos; s.players['p' + i].money = 2500; }); };
        const next = () => { const pid = E.waitingFor(s)[0]; return E.act(s, pid, Bot.chooseAction(s, pid)); };
        for (let seed = 1; seed < 99; seed++) { // a throw worth watching
          s = start(seed); fill(); let r = next(); while (!r.events.some((e) => e.t === 'dice')) { s = r.state; r = next(); }
          const d = r.events.find((e) => e.t === 'dice').dice; if (d[0] + d[1] === 7) break;
        }
        board.sync(s); board.setCamera('ganz');
        window.__go = async () => { for (;;) { const r = next(); for (const e of r.events) { if (e.t === 'build') board.setCamera('feld', 28); await board.play(e, r.state); } s = r.state; board.sync(s); } };
      });
      await h.wait(2500);
    },
    async frame(h, i) { if (i === 1) await h.js(() => { window.__go(); }); },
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
    css: '.sl > :not(.sl-stage)', crop: [800, 500, 0, 160],
    async play(h) {
      await h.js(async () => {
        const { step, DT } = await import('/js/games/wuestensprint/sim.js'), d = window.__game.debug;
        const HOLD = [0.03, 0.1, 0.17, 0.24, 0.31, 0.4, 0.5], ticks = (r, n, inp) => { for (let i = 0; i < n && !r.dead; i++) step(r, inp, null); return !r.dead; };
        const jump = (r, hold) => { const i = { press: true, held: true }; step(r, i, null); let n = Math.round(hold / DT); while (!r.ground && !r.dead) { if (n-- <= 0) i.held = false; step(r, i, null); } return !r.dead; };
        // Tries out when and how long to press so that the next leaps work out as well
        const plan = (r, depth) => {
          if (!depth || ticks({ ...r }, 100, { held: false })) return { wait: 1 };
          for (let w = 0; w < 100; w += 4) {
            const a = { ...r }; if (!ticks(a, w, { held: false })) return null;
            for (const hold of HOLD) { const b = { ...a }; if (jump(b, hold) && plan(b, depth - 1)) return { wait: w, hold }; }
          }
          return null;
        };
        let till = 0;
        window.__pilot = () => { const { run, inp } = d; if (run.dead) return; if (run.held >= till) inp.held = false; if (!run.ground) return; const p = plan(run, 3) || plan(run, 2) || plan(run, 1); if (p && p.wait === 0) { inp.press = inp.held = true; till = p.hold; run.held = 0; } };
      });
      // Far out, where it is fast and dense; another course if this one was too much
      for (let n = 0; n < 9; n++) {
        await h.js((seed) => { window.__clock.reseed(seed); const d = window.__game.debug; d.begin(); d.jump(2500); }, 20 + n);
        for (let t = 0; t < 2600; t += 33) { await h.js(() => window.__pilot()); await h.wait(1000 / 30); }
        if (await h.js(() => { const { run, screen } = window.__game.debug; return screen === 'run' && !run.dead; })) break;
      }
    },
    async frame(h, i) { await h.js(() => window.__pilot()); if (i === 149 && await h.js(() => { const { run, screen } = window.__game.debug; return screen !== 'run' || Boolean(run.dead); })) console.log('wuestensprint: the runner fell, record again'); },
  },
  'gravity-flip': {
    m: 'gravity-flip.js', fn: 'mountGravityFlip',
    css: '.gf > :not(.gf-stage)', crop: [880, 550, 0, 75],
    async play(h) { await h.js(() => { const d = window.__game.debug; d.play(20); d.auto(); }); await h.wait(9000); },
  },
  'neon-drift': {
    m: 'neon-drift.js', fn: 'mountNeonDrift',
    css: '.nd > :not(canvas)', crop: [1000, 625, 60, 75],
    async play(h) {
      await h.tap('.nd-go');
      await h.js(() => {
        // Looks ahead over the next rows: stays free with as few lane changes as possible, takes coins and pads, and rams a block whenever the dash is ready
        window.__pilot = () => {
          const { run } = window.__game.debug, { s } = run; if (!s || s.dead) return;
          const v = s.speed, solid = s.items.filter((o) => !o.gone && (o.kind === 'wall' || o.kind === 'mover') && o.s + o.depth > s.pos - 30), hit = (l, a, b) => solid.some((o) => (o.lane === l || o.from === l) && o.s - 45 < b && o.s + o.depth + 30 > a);
          const first = solid.find((o) => o.lane === s.lane && o.s > s.pos);
          // Worth the dash: a single block with a clear lane behind it
          const ram = s.cool <= 0 && first && first.kind === 'wall' && first.depth < 200 && !solid.some((o) => o !== first && (o.lane === s.lane || o.from === s.lane) && o.s > first.s && o.s < first.s + v * 1.3);
          for (const o of [...solid]) if (s.ram > 0.1 ? o.s < s.pos + v * 0.2 : ram && o === first) solid.splice(solid.indexOf(o), 1);
          if (ram && (first.s - s.pos) / v < 0.2) return run.dash();
          const slot = v * 0.13, N = 14, memo = new Map();
          const worth = (l, a, b) => s.items.reduce((n, o) => n + (!o.gone && o.lane === l && o.s >= a && o.s < b ? (o.kind === 'pad' ? 3 : o.kind === 'coin' ? 1 : o.kind === 'shield' ? 2 : 0) : 0), 0);
          const go = (k, l) => {
            if (k === N) return 0; const key = k * 3 + l; if (memo.has(key)) return memo.get(key);
            const a = s.pos + k * slot, b = a + slot; let best = -1e6 + k * 1000;
            for (const d of [0, -1, 1]) { const to = l + d; if (Math.abs(to) > 1 || hit(to, a, b) || (d && hit(l, a, b))) continue; const w = go(k + 1, to) + worth(to, a, b) - (d ? 0.9 : 0); if (w > best) best = w; }
            memo.set(key, best); return best;
          };
          let pick = 0, top = -Infinity;
          for (const d of [0, -1, 1]) { const to = s.lane + d; if (Math.abs(to) > 1) continue; const w = (hit(to, s.pos, s.pos + slot) && !(s.ram > 0.1) ? -1e7 : 0) + go(1, to) - (d ? 0.9 : 0); if (w > top) { top = w; pick = d; } }
          if (pick) run.shift(pick);
        };
        window.__skip = (tau) => { const { run } = window.__game.debug; let n = 0; while (run.s.tau < tau && !run.s.dead) { if (n++ % 4 === 0) window.__pilot(); run.step(); } return [run.s.tau, run.s.dead, run.s.combo]; };
      });
      const at = await h.js(() => window.__skip(62)); if (at[1]) console.log('neon-drift crashed at', at[0]);
      for (let t = 0; t < 2600; t += 33) { await h.js(() => window.__pilot()); await h.wait(1000 / 30); } // until the name of the zone has gone
    },
    async frame(h) { await h.js(() => window.__pilot()); },
  },
  'prism-break': {
    m: 'prism-break.js', fn: 'mountPrismBreak',
    css: '.pb > :not(canvas)', crop: [1040, 650, 40, 50],
    async play(h) {
      await h.js(() => {
        const d = window.__game.debug;
        // Keeps the paddle under the ball that comes down next, catches what falls and fires
        window.__pilot = () => {
          const { core } = d, { s } = core; if (!s.launched) return core.action();
          const eta = (b) => (b.vy > 0 ? (s.PY - b.y) / b.vy : 9);
          const next = [...s.balls].sort((a, b) => eta(a) - eta(b))[0]; if (!next) return;
          let x = next.x; if (next.vy > 0) { const L = s.L + s.BR, R = s.R - s.BR, w = R - L; let u = (next.x + next.vx * eta(next) - L) % (2 * w); if (u < 0) u += 2 * w; x = L + (u > w ? 2 * w - u : u); }
          const drop = s.drops.filter((o) => o.y > s.H * 0.45)[0];
          if (drop && eta(next) > 0.55) x = drop.x;
          s.paddle.target = x + Math.sin(s.t * 1.7) * s.paddle.w * 0.3; if (s.laserT > 0) core.action();
        };
        // The same seed always gives the same game: play it out once without pictures, afterwards up to the best moment
        window.__run = (level, seed, frames) => { window.__clock.reseed(seed); d.begin(level); const log = []; for (let i = 0; i < frames; i++) { const { s } = d.core; if (s.over || (i && s.level !== window.__lv)) break; window.__lv = s.level; window.__pilot(); for (let k = 0; k < 4; k++) d.core.step(); log.push([s.bricks.length, s.balls.length, s.lives]); } return log; };
      });
      if (process.env.FIND) console.log(await h.js(() => { const out = []; for (const lv of [1, 4, 6, 9, 11, 14, 17, 20, 21, 25, 34, 36]) for (let seed = 1; seed <= 12; seed++) { const g = window.__run(lv, seed, 1500); for (let i = 0; i + 150 < g.length; i += 10) { if (g[i][2] !== g[i + 149][2] || g[i + 149][0] < 5) continue; let n = 0; for (let k = 0; k < 150; k += 10) n += g[i + k][1]; out.push([g[i][0] - g[i + 149][0] + n * 0.7, lv, seed, i, g[i][0], g[i + 149][0], n / 15]); } } return out.sort((a, b) => b[0] - a[0]).slice(0, 25).map((x) => x.join(' ')).join('\n'); }));
      await h.js((at) => window.__run(...at), this.at);
    },
    at: [6, 12, 325],
    async frame(h) { await h.js(() => window.__pilot()); },
  },
  'cyber-duel': {
    m: 'cyber-duel.js', fn: 'mountCyberDuel',
    css: '.cd > :not(canvas)', crop: [1040, 650, 40, 32], speed: 1.35,
    async play(h) {
      await h.tap('.cd button::Schwer'); await h.tap('.cd-go');
      await h.js(() => { const { s } = window.__game.debug; s.pads[0].ai = 2; // the computer plays both sides, with a smash now and then
        window.__pilot = () => s.balls.forEach((b) => { const i = b.vx < 0 ? 0 : 1, p = s.pads[i]; if (p.cool <= 0 && s.rally % 2 === 1 && Math.abs(b.x - (i ? 660 : 20)) < 60) { p.smash = 0.24; p.cool = 0.75; } }); });
      // Until two pucks are on the table, one of them after a smash
      for (let t = 0; t < 4000; t++) if (await h.js(() => { const { s } = window.__game.debug; s.pads.forEach((p) => { if (p.score > 5) p.score = 3; }); window.__pilot(); window.__clock.advance(45, 22.5); return s.balls.length > 1 && s.balls.some((b) => b.power) && s.balls.every((b) => Math.abs(b.x - 340) < 200); })) break;
    },
    async frame(h) { await h.js(() => window.__pilot()); },
  },
  'signalfolge': {
    m: 'signalfolge.js', fn: 'mountSignalfolge',
    css: '.ep > :not(.ep-stage)', crop: [864, 540, 128, 130],
    async play(h) {
      await h.js(() => { const d = window.__game.debug; d.begin('nine'); let last = 0;
        window.__pilot = () => { const { s } = d; if (s.phase === 'input' && performance.now() - last > 170) { last = performance.now(); d.press(d.target()); d.view.release(); } }; });
      for (let t = 0; t < 90000 && !(await h.js(() => window.__game.debug.s.round === 5)); t += 50) { await h.js(() => window.__pilot()); await h.wait(50); }
      await h.wait(250);
    },
    async frame(h) { await h.js(() => window.__pilot()); },
  },
  'meme-runde': {
    m: 'meme-runde.js', fn: 'mountMemeRunde',
    // Only the picture and the rating: with the form hidden both screens have the picture in the middle
    css: '.mm-top, .mm-people, .mm-side, .mm-sub { display: none !important } .mm-write { grid-template-columns: 1fr !important }',
    seconds: 5,
    async play(h) {
      await h.js(async () => {
        window.__game.destroy(); const host = document.getElementById('m'); host.replaceChildren();
        const { TEMPLATES } = await import('/js/games/meme/render.js'), { mountMemeRunde } = await import('/js/games/meme-runde.js');
        // A table of four on this page: everything the other three do goes through the rules of the host
        const names = ['Du', 'Anna', 'Cem', 'Jule'];
        const net = { selfId: 'p0', isHost: true, code: 'TEST', inviteCode: 'TEST', players: () => names.map((name, i) => ({ id: 'p' + i, name, isHost: !i, connected: true })), send() {}, on: () => () => {}, onPlayers: () => () => {} };
        window.__lines = { onetree: 'Vier Kilometer Platz', octopus: 'Montag, 9 Uhr, alles ruhig', goose: 'Nicht mit diesen Schuhen', pigeonboss: 'Krümel sind jetzt Chefsache' };
        const g = (window.__game = mountMemeRunde(host, { net })), { host: H } = g.debug();
        H.start();
        Object.keys(window.__lines).forEach((pic, i) => { H.G.used = TEMPLATES.map((x) => x.id).filter((id) => id !== pic); H.G.hands['p' + i].redraws = 3; H.redraw('p' + i); });
        window.__others = () => { for (const id of ['p1', 'p2', 'p3']) { const pic = H.G.hands[id].pics[0]; H.draft(id, { gid: H.G.gid, round: H.G.round, pic, tx: [window.__lines[pic]], pos: [], final: true }); } };
        window.__vote = (id, v) => H.vote(id, { id: H.G.entries[H.G.at].id, v });
      });
      await h.wait(900);
    },
    async frame(h, i) {
      const n = i - 6;
      if (n >= 0 && n < 40 && n % 2 === 0) await h.js((k) => { const e = document.querySelector('[data-k=tx0]'), s = window.__lines.onetree.slice(0, k); if (e.value !== s) { e.value = s; e.dispatchEvent(new Event('input', { bubbles: true })); } }, n / 2 + 1);
      if (i === 52) await h.js(() => window.__others());
      if (i === 60) { await h.js(() => { window.__clock.reseed(3); }); await h.tap('[data-k=submit]'); }
      if (i === 84) await h.js(() => window.__vote('p1', 2) ?? window.__vote('p2', 3));
      if (i === 92) await h.js(() => (document.querySelector('[data-k=v2]') || console.error('own picture first, change the seed')).click?.());
      if (i === 98) await h.js(() => window.__vote('p3', 2));
    },
  },
};
