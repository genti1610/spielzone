// The flow both big arenas share: name, skin, one button, and you are in. The world runs all the time; dying only
// means pressing the button again. Each game brings rules, picture, texts and tones through `game` (see
// schlangenrevier.js). Online the host's machine decides, also while its tab is in the background.
import { isTouch } from '../engine.js';
import { storedName, storeName } from '../../net/ui.js';
import { t, locale, addStrings, onLang } from '../../i18n.js';
import { backgroundClock } from './netz.js';
import { createControls } from './steuerung.js';
import { star } from './welt.js';
import { ICON, BASE_CSS, esc } from './stil.js';

const TICK = 1 / 60;
const SNAP = 77;
const REPORT = 67;
const SOLO = 'ich';
export const number = (v) => Math.floor(v).toLocaleString(locale());

addStrings({
  'Dein Name': 'Your name', Spielen: 'Play', Nochmal: 'Play again', 'Skin ändern': 'Change skin', Weiter: 'Resume', Menü: 'Menu', Pause: 'Paused', 'Leben beenden': 'End this run',
  'Bots füllen die Arena auf': 'Fill the arena with bots', 'Knöpfe links': 'Buttons on the left', 'Rekord {n}': 'Best {n}', 'Neuer Rekord': 'New best', 'Bester Rang': 'Best rank', Kills: 'Kills', Zeit: 'Time',
  'Rang {a} von {b}': 'Rank {a} of {b}', '{n} Kill': '{n} kill', '{n} Kills': '{n} kills', 'Top 10': 'Top 10', 'Platz 1': 'First place', Rangliste: 'Leaderboard', Du: 'You', Gegner: 'Rival',
  'Verbinde mit der Arena …': 'Connecting to the arena …', 'Grafik startet nicht': 'Graphics failed to start', 'Dein Browser braucht WebGL 2.': 'Your browser needs WebGL 2.',
  'Eine Arena für alle. Wer stirbt, ist sofort wieder drin.': 'One arena for everyone. Die and jump right back in.',
});

export function mountArena(container, { onScore, getBest, sound, net }, game) {
  const online = Boolean(net);
  const isHost = !online || net.isHost;
  const selfId = online ? net.selfId : SOLO;
  const KEY = `spielzone_${game.id}_offen`;
  const settings = { skin: Math.floor(Math.random() * game.skins.length), left: false, bots: true, best: 0, known: false };
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem(KEY)));
  } catch {
    /* first visit or private mode */
  }
  if (!game.skins[settings.skin]) settings.skin = 0;
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* private mode */
    }
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let touch = isTouch();

  const root = document.createElement('div');
  root.className = `ar ar-${game.id}`;
  root.tabIndex = -1;
  root.innerHTML = `<style>${BASE_CSS}${game.css}</style>
    <div class="ar-stage"></div>
    <div class="ar-hud" hidden>
      <div class="ar-left"><button type="button" class="ar-menu" data-act="menu" aria-label="${t('Menü')}">${ICON.menu}</button><div class="ar-me"><b></b><span></span></div></div>
      <div class="ar-right"><ol class="ar-board" aria-label="${t('Rangliste')}"></ol></div>
      <canvas class="ar-map" width="296" height="296" aria-hidden="true"></canvas>
    </div>
    <div class="ar-toast" role="status" hidden></div>
    <div class="ar-btns" hidden>${game.actions.map((a, i) => `<button type="button" class="ar-act is-${i}" data-action="${a.id}" aria-label="${t(a.label)}">${a.icon}<span>${t(a.label)}</span></button>`).join('')}</div>
    <div class="ar-hint" hidden></div>
    <div class="ar-panel" hidden></div>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const el = { stage: $('.ar-stage'), hud: $('.ar-hud'), num: $('.ar-me b'), rank: $('.ar-me span'), board: $('.ar-board'), map: $('.ar-map'), toast: $('.ar-toast'), btns: $('.ar-btns'), hint: $('.ar-hint'), panel: $('.ar-panel') };

  let screen = ''; // start | play | dead | pause | wait
  let sim = null;
  let host = null;
  let mirror = null;
  let scene = null;
  let dead = false;
  let portalPaused = false;
  let acc = 0;
  let last = performance.now();
  let lastFrame = 0;
  let raf = 0;
  let sentAt = 0;
  let toastT = 0;
  let hintT = 0;
  let mapT = 0;
  let boardT = 0;
  let shown = -1;
  let scored = -1;
  let endT = 0;
  let askedAt = 0; // a guest pressed play and waits for the host
  let run = null; // the life being played: { rank, t0 }
  const focus = { x: 0, y: 0, a: 0, v: 0, mass: 300, s: null };
  const slide = { x: 0, y: 0 };
  const offs = [];

  const controls = createControls(root, {
    actions: game.actions.map((a) => ({ id: a.id, keys: a.keys, el: $(`[data-action="${a.id}"]`) })),
    compass: game.compass,
    centre: () => (sim?.me && scene ? scene.kit.toScreen(sim.me.x, sim.me.y) : [root.clientWidth / 2, root.clientHeight / 2]),
    active: () => screen === 'play',
    onAny: () => (hintT = Math.min(hintT, 2.5)),
    onAction: (id) => screen === 'play' && game.action?.(sim, sim.me, id, mirror),
  });

  /* ---- Layout ---- */

  const layout = () => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    root.classList.toggle('is-tall', h > w * 1.05);
    root.classList.toggle('is-small', w < 720 || h < 520);
    root.classList.toggle('is-flat', h < 520 && w >= h);
    root.classList.toggle('is-touch', touch);
    root.classList.toggle('is-left', settings.left);
  };
  let rotateRaf = 0;
  const onRotate = () => {
    layout();
    cancelAnimationFrame(rotateRaf);
    rotateRaf = requestAnimationFrame(layout);
  };
  const watcher = new ResizeObserver(layout);
  watcher.observe(root);
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', onRotate);
  window.visualViewport?.addEventListener('resize', layout);
  layout();

  function show(name, html = '') {
    screen = name;
    el.panel.className = `ar-panel is-${name}`;
    el.panel.innerHTML = html;
    el.panel.hidden = !html;
    const playing = name === 'play';
    el.hud.hidden = name === 'start' || name === 'wait';
    root.classList.toggle('is-over', name === 'dead');
    el.btns.hidden = !(playing && touch);
    if (!playing) {
      controls.clear();
      el.hint.hidden = true;
    }
    paintSkins();
    const main = el.panel.querySelector('[data-main]');
    if (main && !touch) main.focus({ preventScroll: true, focusVisible: false });
    else root.focus({ preventScroll: true });
  }

  function toast(big, small = '', time = 1.9) {
    el.toast.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`;
    el.toast.hidden = false;
    el.toast.style.animation = 'none';
    void el.toast.offsetWidth;
    el.toast.style.animation = '';
    toastT = time;
  }

  /* ---- Screens ---- */

  const kills = (n) => t(n === 1 ? '{n} Kill' : '{n} Kills', { n });

  const skinsHtml = () => `<div class="ar-skins" role="group" aria-label="Skin">${game.skins.map((s, i) => `<button type="button" data-act="skin" data-v="${i}" aria-pressed="${i === settings.skin}" aria-label="${t(s.name)}" title="${t(s.name)}"><canvas width="${game.swatch[0]}" height="${game.swatch[1]}"></canvas></button>`).join('')}</div>`;
  const pictures = new Map();
  function paintSkins() {
    el.panel.querySelectorAll('.ar-skins canvas').forEach((c, i) => {
      if (!pictures.has(i)) {
        game.paintSkin(c, game.skins[i]);
        pictures.set(i, c);
      } else c.getContext('2d').drawImage(pictures.get(i), 0, 0);
    });
  }
  const botsHtml = () => (online && isHost ? `<button type="button" class="ar-switch" role="switch" data-act="bots" aria-checked="${settings.bots}"><i></i>${t('Bots füllen die Arena auf')}</button>` : '');
  const sideHtml = () => (touch ? `<button type="button" class="ar-switch" role="switch" data-act="left" aria-checked="${settings.left}"><i></i>${t('Knöpfe links')}</button>` : '');

  function start() {
    show('start', `<h1>${game.title}</h1>
      <p class="ar-sub">${online ? t('Eine Arena für alle. Wer stirbt, ist sofort wieder drin.') : settings.best ? t('Rekord {n}', { n: number(settings.best) }) : t(game.text)}</p>
      ${online ? '' : `<input class="ar-name" maxlength="16" placeholder="${t('Dein Name')}" aria-label="${t('Dein Name')}" autocomplete="off" spellcheck="false" value="${esc(storedName())}">`}
      ${skinsHtml()}
      <button type="button" class="ar-go" data-act="play" data-main>${t('Spielen')}</button>
      ${botsHtml()}`);
  }

  function pause() {
    show('pause', `<h2>${t(online ? 'Menü' : 'Pause')}</h2>
      ${online ? `<p class="ar-sub">${t(game.autoText)}</p>` : ''}
      <button type="button" class="ar-go" data-act="resume" data-main>${t('Weiter')}</button>
      ${online ? '' : '<div class="ar-row"><button type="button" class="ar-plain" data-act="quit">' + t('Leben beenden') + '</button></div>'}
      ${botsHtml()}${sideHtml()}`);
  }

  function over() {
    const { me } = sim;
    const best = Math.floor(me.best);
    const isNew = best > settings.best;
    if (isNew) {
      settings.best = best;
      save();
    }
    const s = Math.max(1, Math.round(run?.t || 0));
    show('dead', `<h2>${me.killer ? esc(t(game.killedText, { name: me.killer })) : t(game.lostText)}</h2>
      <dl class="ar-stats"><div><dt>${t(game.unit)}</dt><dd>${number(best)}</dd></div><div><dt>${t('Bester Rang')}</dt><dd>${run?.rank || '–'}</dd></div><div><dt>${t('Kills')}</dt><dd>${me.kills}</dd></div><div><dt>${t('Zeit')}</dt><dd>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</dd></div></dl>
      <p class="ar-sub">${isNew ? t('Neuer Rekord') : t('Rekord {n}', { n: number(settings.best) })}</p>
      <button type="button" class="ar-go" data-act="play" data-main>${t('Nochmal')}</button>
      <div class="ar-row"><button type="button" class="ar-plain" data-act="skins">${t('Skin ändern')}</button></div>${botsHtml()}`);
  }

  /* ---- Coming in ---- */

  function play() {
    const input = el.panel.querySelector('.ar-name');
    if (input) storeName(input.value.trim());
    save();
    if (mirror) {
      ask();
      return;
    }
    if (!sim) return;
    let { me } = sim;
    if (!me) me = sim.me = sim.add({ pid: selfId });
    if (me.alive) return resume();
    me.view = scene?.view || 60;
    const name = online ? net.players().find((p) => p.id === selfId)?.name : storedName();
    sim.enter(me, name || t('Du'), settings.skin);
    begin();
  }

  function ask() {
    askedAt = performance.now();
    net.send('v:in', { skin: settings.skin, view: Math.round(scene?.view || 60) }, hostId());
  }

  /** The own figure is in the world. */
  function begin() {
    askedAt = 0;
    run = { t: 0, rank: 0 };
    shown = scored = -1;
    endT = 0;
    onScore(0);
    slide.x = slide.y = 0;
    scene?.jump();
    resume();
    if (!settings.known) {
      settings.known = true;
      save();
      el.hint.textContent = t(touch ? game.help.touch : game.help.mouse);
      el.hint.hidden = false;
      hintT = 7;
    }
    sound.tone?.(330, 0.12, 'triangle', 0.06, 495);
  }
  function resume() {
    show('play');
    last = performance.now();
  }

  function events() {
    const list = sim.events;
    if (!list.length) return;
    const { me } = sim;
    for (const e of list) {
      scene?.event(e, sim);
      if (e[0] === 's' && me && e[1] === me.i && mirror) begin();
      if (e[0] === 'k' && me) {
        if (e[1] === me.i) {
          endT = 0.9;
          sound.gameover?.();
          if (touch) navigator.vibrate?.(60);
        } else if (e[2] === me.i && me.alive) {
          toast(t(game.killText, { name: sim.all[e[1]]?.name || t('Gegner') }), kills(me.kills));
          sound.powerup?.();
          if (touch) navigator.vibrate?.(25);
        }
      }
      if (me?.alive && screen === 'play') game.event(e, sim, { sound, me });
    }
    list.length = 0;
  }

  /* ---- Clock ---- */

  const steer = (me) => game.steer(me, controls.read(), controls.held, sim);

  function advance(now) {
    const passed = Math.min(0.3, Math.max(0, (now - last) / 1000));
    last = now;
    if (!sim || (!online && (portalPaused || screen === 'pause'))) return 0;
    const auto = document.hidden || screen !== 'play';
    if (mirror) mirror.frame(now, passed, steer, auto);
    else {
      acc += passed;
      while (acc >= TICK) {
        acc -= TICK;
        sim.now = now - acc * 1000;
        const { me } = sim;
        if (me?.alive) {
          me.bot = online && auto; // nobody at the controls: it looks after itself
          if (!me.bot) steer(me);
        }
        sim.step(TICK);
      }
      if (!online) sim.news = sim.blank();
    }
    if (run && sim.me?.alive) run.t += passed;
    traffic(now);
    return passed;
  }

  function traffic(now) {
    if (!online) return;
    if (host) {
      if (now - sentAt < SNAP - 4) return;
      sentAt = now - sentAt > SNAP * 2 ? now : sentAt + SNAP;
      const m = host.message(now);
      if (m?.sure) net.send('v:s', m.d);
      else if (m) net.sendVolatile('v:s', m.d);
    } else if (mirror && now - sentAt >= REPORT - 4) {
      const text = mirror.report(scene?.view || 60);
      if (!text) return;
      sentAt = now - sentAt > REPORT * 2 ? now : sentAt + REPORT;
      net.sendVolatile('v:i', text, hostId());
    }
  }

  /** Where the camera looks: at oneself, at the place of the end, or at somebody big while nobody plays. */
  function aim(dt) {
    const { me } = sim;
    let s = null;
    if (me?.alive) s = me;
    else if (me && screen !== 'start' && sim.t - me.diedAt < 50) {
      focus.v = 0;
      sim.eye.x = focus.x;
      sim.eye.y = focus.y;
      return;
    } else s = star(sim);
    if (!s) return;
    if (focus.s !== s) {
      const dx = focus.x - s.x;
      const dy = focus.y - s.y;
      const near = focus.s && s !== me && Math.hypot(dx, dy) < 150;
      slide.x = near ? dx : 0;
      slide.y = near ? dy : 0;
      if (!near) scene.jump();
    }
    const f = Math.exp(-dt * 3);
    slide.x *= f;
    slide.y *= f;
    game.aim(focus, s, dt);
    focus.x += slide.x;
    focus.y += slide.y;
    focus.s = s;
    if (s === me) s.view = scene.view;
    sim.eye.x = focus.x;
    sim.eye.y = focus.y;
    sim.eye.view = scene.view;
  }

  function frame() {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.25, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    if (portalPaused && !online) return;
    advance(now);
    if (!sim) return;
    events();
    if (scene) {
      aim(dt);
      const lead = mirror ? mirror.acc : acc;
      const free = screen === 'start' || screen === 'wait';
      const tall = root.classList.contains('is-tall');
      // Beside the menu, or above it, there is room for the one the camera follows.
      scene.draw(sim, dt, focus, sim.me?.alive ? lead : 0, [free && !tall ? 0.2 : 0, free && tall ? 0.24 : 0]);
    }
    if (endT > 0 && (endT -= dt) <= 0 && sim.me && !sim.me.alive) over();
    hud(dt);
  }

  // Without pictures (hidden tab) a worker keeps the arena going.
  const stopBeat = online ? backgroundClock(() => {
    const now = performance.now();
    if (dead || !sim || now - lastFrame < 90) return;
    advance(now);
    events();
  }) : null;

  /* ---- HUD ---- */

  function hud(dt) {
    if (toastT > 0 && (toastT -= dt) <= 0) el.toast.hidden = true;
    if (hintT > 0 && (hintT -= dt) <= 0) el.hint.hidden = true;
    const { me } = sim;
    if (el.hud.hidden || !me) return;
    const v = Math.floor(me.alive ? me.mass : me.best);
    if (v !== shown) {
      shown = v;
      el.num.textContent = number(v);
    }
    const best = Math.floor(me.best);
    if (best > scored) onScore((scored = best));
    if ((mapT -= dt) <= 0) {
      mapT = 0.12;
      map(sim.table());
    }
    if ((boardT -= dt) > 0) return;
    boardT = 0.3;
    const table = sim.table();
    const mine = table.p.find((p) => p[0] === selfId);
    if (mine && me.alive) {
      if (run && (!run.rank || mine[1] < run.rank)) {
        if (run.rank > 10 && mine[1] <= 10) toast(t('Top 10'));
        else if (run.rank > 1 && mine[1] === 1) toast(t('Platz 1'));
        run.rank = mine[1];
      }
      el.rank.textContent = `${t('Rang {a} von {b}', { a: mine[1], b: table.n })}${me.kills ? ` · ${kills(me.kills)}` : ''}`;
    }
    const few = root.classList.contains('is-small') ? 5 : 10;
    const line = (rank, name, mass, cls) => `<li class="${cls}"><b>${rank}</b><span>${esc(name)}</span><em>${number(mass)}</em></li>`;
    let html = table.r.slice(0, few).map(([name, mass, id], i) => line(i + 1, name, id === selfId ? me.mass : mass, id === selfId ? 'is-me' : id && online ? 'is-human' : '')).join('');
    if (mine && mine[1] > few && me.alive) html += line(mine[1], me.name, me.mass, 'is-me is-gap');
    el.board.innerHTML = html;
  }

  const pen = el.map.getContext('2d');
  function map(table) {
    const S = el.map.width;
    const c = pen;
    const k = (S / 2 - 6) / table.R;
    const at = (x, y) => [S / 2 + x * k, S / 2 + y * k];
    c.clearRect(0, 0, S, S);
    c.beginPath();
    if (game.square) c.roundRect(5, 5, S - 10, S - 10, 6);
    else c.arc(S / 2, S / 2, S / 2 - 5, 0, 7);
    c.fillStyle = game.mapTones[0];
    c.fill();
    c.strokeStyle = game.mapTones[1];
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = game.mapTones[2];
    table.g.forEach(([x, y], i) => {
      c.beginPath();
      c.arc(...at(x, y), i < 3 ? 7 : 5, 0, 7);
      c.fill();
    });
    // People are diamonds, so they differ from the leaders by shape as well.
    c.fillStyle = game.mapTones[3];
    for (const [id, , , , x, y] of table.p) {
      if (id === selfId) continue;
      const [px, py] = at(x, y);
      c.beginPath();
      c.moveTo(px, py - 11);
      c.lineTo(px + 11, py);
      c.lineTo(px, py + 11);
      c.lineTo(px - 11, py);
      c.fill();
    }
    if (!scene) return;
    const [x, y] = at(focus.x, focus.y);
    const w = Math.max(18, (root.clientWidth / scene.cam.px) * k);
    const h = Math.max(18 * (root.clientHeight / root.clientWidth), (root.clientHeight / scene.cam.px) * k);
    c.strokeStyle = game.mapTones[4];
    c.lineWidth = 3;
    c.strokeRect(x - w / 2, y - h / 2, w, h);
    c.fillStyle = game.mapTones[4];
    c.fillRect(x - 3, y - 3, 6, 6);
  }

  /* ---- Online ---- */

  const hostId = () => net.players().find((p) => p.isHost)?.id;
  if (online && isHost) {
    offs.push(net.on('v:hi', (d, from) => {
      if (!host) return;
      host.join(from, d?.view);
      host.full().forEach((part, i) => net.send('v:go', { ...part, i }, from));
    }), net.on('v:in', (d, from) => {
      const p = net.players().find((x) => x.id === from);
      if (host && p) host.enter(from, p.name, game.skins[d?.skin] ? d.skin : 0, Number(d?.view));
    }), net.on('v:i', (text, from) => host?.input(from, text)), net.onPlayers((list) => {
      if (host) for (const pid of [...host.seats.keys()]) if (!list.some((p) => p.id === pid && p.connected)) host.leave(pid);
    }));
  } else if (online) {
    const hi = () => net.send('v:hi', { view: scene?.view || 60 }, hostId());
    let lost = false;
    let quiet = 0;
    const watch = setInterval(() => {
      if (askedAt && sim && !sim.me?.alive && performance.now() - askedAt > 1200) ask();
      // No picture yet, or messages stopped for a while: ask for everything (again).
      quiet = !mirror || performance.now() + mirror.stream.base - mirror.stream.newest > 2500 ? quiet + 1 : 0;
      if (quiet < 3) return;
      quiet = 0;
      hi();
    }, 1000);
    offs.push(() => clearInterval(watch), net.on('v:go', (d, from) => {
      if (from !== hostId() || !d) return;
      if (d.i) return void mirror?.more(d);
      mirror = new game.Mirror(d, selfId);
      sim = mirror.sim;
      focus.s = null;
      if (sim.me?.alive) resume();
      else if (screen !== 'start') start();
    }), net.on('v:s', (d, from) => from === hostId() && mirror?.onMessage(d, performance.now())), net.onPlayers((list) => {
      const me = list.find((p) => p.id === selfId);
      if (me?.connected && lost) hi();
      lost = me ? !me.connected : true;
    }));
    offs.hi = hi;
  }

  /* ---- Clicks ---- */

  function click(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const { act, v } = b.dataset;
    sound.click?.();
    if (act === 'play') play();
    else if (act === 'skins') start();
    else if (act === 'menu') screen === 'play' ? pause() : screen === 'pause' && resume();
    else if (act === 'resume') sim.me?.alive ? resume() : over();
    else if (act === 'quit') {
      resume();
      sim.kill(sim.me, null);
    } else if (act === 'skin') {
      settings.skin = Number(v);
      save();
      // Alone, the snake or cell in the picture tries the skin on.
      if (!online && focus.s && focus.s !== sim.me) focus.s.skin = settings.skin;
      el.panel.querySelectorAll('.ar-skins button').forEach((x, i) => x.setAttribute('aria-pressed', String(i === settings.skin)));
    } else if (act === 'left' || act === 'bots') {
      settings[act] = !settings[act];
      save();
      b.setAttribute('aria-checked', String(settings[act]));
      if (act === 'bots') sim.setBots(settings.bots);
      layout();
    }
  }
  const enter = (e) => {
    if (e.key !== 'Enter' || !e.target.classList?.contains('ar-name')) return;
    e.preventDefault();
    play();
  };
  root.addEventListener('click', click);
  root.addEventListener('keydown', enter);
  const onTouch = (e) => {
    const now = e.pointerType !== 'mouse';
    if (now === touch) return;
    touch = now;
    layout();
    el.btns.hidden = !(screen === 'play' && touch);
  };
  window.addEventListener('pointerdown', onTouch, true);

  /* ---- Go ---- */

  function picture() {
    scene?.destroy();
    scene = null;
    try {
      scene = game.createScene(el.stage, { calm, onLost: () => {}, onBack: () => !dead && picture() });
      focus.s = null;
    } catch (e) {
      console.error(e);
      toast(t('Grafik startet nicht'), t('Dein Browser braucht WebGL 2.'), 60);
    }
  }
  offs.push(onLang(() => {
    root.querySelectorAll('.ar-act').forEach((b, i) => {
      b.lastChild.textContent = t(game.actions[i].label);
      b.setAttribute('aria-label', t(game.actions[i].label));
    });
    if (screen === 'start') start();
    else if (screen === 'pause') pause();
    else if (screen === 'dead') over();
  }));
  picture();
  if (isHost) {
    sim = new game.Sim({ seed: 1 + Math.floor(Math.random() * 9999), bots: online && !settings.bots ? 0 : 1 });
    sim.now = performance.now();
    if (online) host = new game.Host(sim);
    start();
  } else {
    show('wait', `<h1>${game.title}</h1><p class="ar-sub">${t('Verbinde mit der Arena …')}</p>`);
    offs.hi();
  }
  raf = requestAnimationFrame(frame);

  if (window.__arenaDebug) {
    window.__arena = {
      get sim() { return sim; }, get screen() { return screen; }, get scene() { return scene; }, get host() { return host; }, get mirror() { return mirror; }, controls, settings, play, focus,
      heads: () => game.heads(sim), stat: () => ({ verzug: mirror ? Math.round(mirror.stream.delay) : 0, korrekturen: host ? [...host.drivers.values()].map((d) => d.fixes) : mirror?.fixes }),
    };
  }

  return {
    restart() {
      if (sim?.me?.alive && !online) sim.kill(sim.me, null);
      if (!sim?.me?.alive) play();
      else resume();
    },
    setPaused(v) {
      portalPaused = !online && Boolean(v); // an online arena cannot be stopped
      controls.clear();
      last = performance.now();
    },
    destroy() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rotateRaf);
      stopBeat?.();
      for (const off of offs) off();
      watcher.disconnect();
      window.removeEventListener('resize', layout);
      window.removeEventListener('orientationchange', onRotate);
      window.visualViewport?.removeEventListener('resize', layout);
      window.removeEventListener('pointerdown', onTouch, true);
      controls.destroy();
      scene?.destroy();
      root.remove();
    },
  };
}
