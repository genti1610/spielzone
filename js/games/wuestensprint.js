// Wüstensprint: a fennec runs through a clay desert. This file ties rules, picture, sound and controls together.
//   sim.js rules · levels.js stages and patterns · fox.js the runner · world.js, props.js, clay.js the diorama · ui.js · audio.js
import { THREE, createStage } from './three-kit.js';
import { DT, createRunner, step, levelAt, slopeAt } from './wuestensprint/sim.js';
import { STAGES, LEVELS, REGIONS, buildStage, createEndless } from './wuestensprint/levels.js';
import { Fox } from './wuestensprint/fox.js';
import { Props } from './wuestensprint/props.js';
import { World, S } from './wuestensprint/world.js';
import { Ui, CSS } from './wuestensprint/ui.js';
import { Audio } from './wuestensprint/audio.js';
import { freeGrain } from './wuestensprint/clay.js';

const SAVE = 'spielzone_wuestensprint';
const FOV = 40;
const TAN = Math.tan((FOV / 2) * (Math.PI / 180));
const SCARF_PRICE = 40; // dates for a lost piece of scarf in endless mode

const TIPS = {
  sprung: ['Leertaste oder ↑: springen', 'Tippen: springen'],
  halten: ['Länger halten: höher springen'],
  ohren: ['In der Luft nochmal drücken und halten: mit den Ohren gleiten', 'In der Luft nochmal tippen und halten: mit den Ohren gleiten'],
  rutschen: ['↓: unten durchrutschen', 'Nach unten wischen: rutschen'],
  krug: ['Krüge zerspringen, wenn du hineinrutschst'],
  gegner: ['Spring auf Gegner, das gibt Schwung'],
  aufwind: ['Im Aufwind gleiten trägt dich nach oben'],
  feder: ['Türkise Pilze federn dich hoch'],
  saeulen: ['Wackelnde Säulen stürzen gleich um'],
  wind: ['Wind bremst dich oder schiebt dich an'],
  teufel: ['Staubteufel schleudern dich nach oben'],
  markise: ['Türkise Markisen federn dich hoch'],
};
const WHY = {
  pit: 'In den Abgrund gefallen', edge: 'Die Kante verfehlt', water: 'Ein unfreiwilliges Bad', block: 'Gegen die Wand gelaufen', jar: 'Über einen Krug gestolpert',
  dorn: 'Ein stacheliger Empfang', kerze: 'Ein stacheliger Empfang', busch: 'Mitten in die Stacheln', bogen: 'Den Kopf am Fels gestoßen', ast: 'Im Blätterdach hängen geblieben',
  laternen: 'In den Laternen verheddert', lehne: 'Den Kopf an der Säule gestoßen', skorpion: 'Vom Skorpion gezwickt', geier: 'Mit dem Geier zusammengestoßen',
  libelle: 'Mit der Libelle zusammengestoßen', roller: 'Vom Steppenroller erwischt', stein: 'Vom Felsbrocken überrollt', melone: 'Von der Melone überrollt',
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function readSave() {
  let data = {};
  try {
    data = JSON.parse(localStorage.getItem(SAVE)) || {};
  } catch {
    // private mode or broken entry: start fresh
  }
  const list = (v) => (Array.isArray(v) ? v.slice(0, STAGES.length).map((n) => clamp(Number(n) || 0, 0, 3)) : []);
  const save = { mode: data.mode === 'endlos' ? 'endlos' : 'reise', level: LEVELS[data.level] ? data.level : 'mittel', open: clamp(Math.floor(Number(data.open) || 0), 0, STAGES.length - 1), stars: {}, best: {} };
  for (const id of Object.keys(LEVELS)) {
    save.stars[id] = list(data.stars?.[id]);
    save.best[id] = Math.max(0, Math.floor(Number(data.best?.[id]) || 0));
  }
  return save;
}

export function mountWuestensprint(container, { onScore, getBest, sound, net } = {}) {
  const save = readSave();
  const online = Boolean(net);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let touch = window.matchMedia('(pointer: coarse)').matches;

  const root = document.createElement('div');
  root.className = 'wsp';
  const style = document.createElement('style');
  style.textContent = CSS;
  const canvasHost = document.createElement('div');
  canvasHost.className = 'wsp-stage';
  root.append(style, canvasHost);
  container.appendChild(root);

  const stage = createStage(canvasHost, { background: '#f3a07a', fov: FOV, environment: 0, continuous: true });
  stage.renderer.toneMapping = THREE.NoToneMapping;
  stage.canvas.style.borderRadius = '0';
  stage.camera.near = 1;
  stage.camera.far = 1400;
  const props = new Props(stage.scene);
  const world = new World(stage, props);
  const fox = new Fox(stage.scene);
  const audio = new Audio(sound);

  /* ---- State ---- */
  let mode = 'menu'; // menu | ready | run | dead | won
  let kind = online ? 'endlos' : save.mode; // what is being played or chosen
  let level = online ? 'mittel' : save.level;
  let index = save.open;
  let course = null;
  let p = createRunner(0, 1);
  let prev = { x: 0, y: 0 };
  let acc = 0;
  let time = 0;
  let stateT = 0;
  let slowmo = 1;
  let shake = 0;
  let runs = 0;
  let clean = true;
  let roses = [];
  let dates = 0;
  let toScarf = 0;
  let bonus = 0;
  let shown = -1;
  let checkpoint = null;
  let region = '';
  let hinted = 0;
  let tipT = 0;
  let countdown = 0;
  let deadV = 0;
  let deadVy = 0;
  let paused = false;
  let destroyed = false;
  const events = [];
  const inp = { press: false, held: false, down: false };
  const keys = { jump: false, down: false };
  const pointers = new Map();
  let downUntil = 0;
  const view = { x: 0, y: 0, w: 60, h: 40, dist: 60, level: 0, horizon: 0.55, yAt: () => 0 };
  const cam = { w: 0, fx: 0.5, ground: 0.3, level: 0, x: 0 };

  const ui = new Ui(root, {
    mode: (m) => choose({ mode: m }),
    level: (l) => choose({ level: l }),
    stage: (i) => choose({ stage: i }),
    start: () => begin(),
    menu: () => toMenu(),
  });

  function store() {
    if (online) return;
    try {
      localStorage.setItem(SAVE, JSON.stringify(save));
    } catch {
      // the progress then lasts for this visit
    }
  }

  function choose({ mode: m, level: l, stage: i }) {
    audio.click();
    const before = kind === 'reise' ? index : -1;
    if (m) kind = save.mode = m;
    if (l) level = save.level = l;
    if (i !== undefined) index = i;
    store();
    refresh();
    if (before !== (kind === 'reise' ? index : -1)) preview();
  }

  function refresh() {
    ui.refresh({ mode: kind, level, stage: index, open: save.open, stars: save.stars[level], best: save.best[level] });
  }

  /** The start screen shows the region of the chosen stage. */
  function preview() {
    course = kind === 'reise' ? buildStage(index, level) : createEndless(level, 4711);
    if (kind === 'endlos') course.scenes[0].time = 'abend';
    world.load(course);
    p = createRunner(0, 1);
    prev = { x: 0, y: 0 };
    fox.scarf = 1;
    if (fox.act !== 'sit') fox.reset('sit');
  }

  function toMenu() {
    if (online) return;
    audio.click();
    mode = 'menu';
    stateT = 0;
    checkpoint = null;
    region = '';
    release();
    refresh();
    preview();
    fox.reset('sit');
    ui.showMenu();
  }

  function begin(fromCheck = false) {
    const cfg = LEVELS[level];
    runs += 1;
    if (kind === 'reise') course = buildStage(index, level);
    else {
      let seed = (Math.random() * 1e9) | 0;
      if (online) {
        // Everyone meets the same course: seed from the room code and the number of the attempt
        seed = runs * 7919;
        for (const c of String(net.code || 'online')) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0;
      }
      course = createEndless(level, seed);
    }
    const keep = fromCheck && checkpoint;
    p = createRunner(keep ? course.check : 0, cfg.hp);
    if (keep) {
      roses = [...checkpoint.roses];
      dates = checkpoint.dates;
      bonus = checkpoint.bonus;
      for (const e of course.ents) if (e.x < p.x || (e.k === 'rose' && roses.includes(e.n))) e.done = true;
    } else {
      roses = [];
      dates = 0;
      bonus = 0;
      checkpoint = null;
      clean = true;
    }
    p.y = levelAt(course, p.x);
    prev = { x: p.x, y: p.y };
    toScarf = 0;
    hinted = 0;
    while (course.hints && hinted < course.hints.length && course.hints[hinted].x < p.x) hinted += 1;
    tipT = 0;
    acc = 0;
    shown = -1;
    slowmo = 1;
    shake = 0;
    stateT = 0;
    release();
    world.load(course);
    region = course.scenes.filter((s) => s.x <= p.x).pop().region;
    fox.reset(online ? 'stand' : 'run');
    fox.scarf = 1;
    fox.visible = true;
    cam.x = 0;
    ui.startRun({ hp: p.hp, max: cfg.hp, stage: kind === 'reise' ? index : null, check: course.check ? course.check / course.goal : 0, online });
    if (keep) ui.rose(roses);
    if (online && runs === 1) {
      mode = 'ready';
      countdown = 1.8;
      ui.toast('Gleich gehts los');
    } else {
      mode = 'run';
      ui.toast(kind === 'reise' ? (keep ? 'Weiter' : STAGES[index].name) : 'Los');
    }
    report();
  }

  function report() {
    const score = Math.floor(p.x / 10) + bonus;
    if (score === shown) return;
    shown = Math.max(0, score);
    onScore?.(shown);
  }

  /* ---- Things that happen ---- */

  function screen(x, y) {
    return [((x - view.x) / view.w + 0.5) * canvasHost.clientWidth, (1 - (((y - view.level) / view.h) + cam.ground)) * canvasHost.clientHeight];
  }
  const plus = (text, x, y) => ui.float(text, ...screen(x, y));

  function handle([name, a, b, c]) {
    const x = p.x * S;
    const y = p.y * S;
    const dust = world.dustColor(p.x);
    switch (name) {
      case 'jump':
        fox.jump();
        audio.jump();
        world.emit('puff', x - 1, y, 6, { angle: 2.6, speed: 7, size: 0.65, tint: dust, vx: p.v * S * 0.25 });
        break;
      case 'flap':
        fox.flap();
        audio.flap();
        world.emit('puff', x, y + 1, 5, { angle: -1.57, spread: 2, speed: 9, size: 0.5, tint: '#fff3dc', vx: p.v * S * 0.5, g: 0 });
        break;
      case 'land': {
        const k = clamp(a / 900, 0.15, 1);
        fox.land(a);
        audio.land(k);
        if (!p.on) for (const side of [0.35, 2.8]) world.emit('puff', x, y, Math.round(3 + k * 6), { angle: side, spread: 0.6, speed: 5 + k * 9, size: 0.45 + k * 0.5, tint: dust, vx: p.v * S * 0.5 });
        if (a > 1000) shake = Math.max(shake, 0.25);
        break;
      }
      case 'slide':
        audio.slide();
        world.emit('puff', x + 1, y, 8, { angle: 2.4, spread: 0.9, speed: 12, size: 0.7, tint: dust, vx: p.v * S * 0.6 });
        break;
      case 'stomp': {
        const gain = 20 * p.combo;
        bonus += gain;
        plus(`+${gain}`, x, y + 4);
        audio.stomp(p.combo);
        fox.jump();
        slowmo = 0.05;
        shake = Math.max(shake, 0.3);
        const tint = { skorpion: ['#8e2757', '#ff7a4d'], geier: ['#8a3a66', '#f4d9c2'], libelle: ['#d4405f', '#ffd35c'], melone: ['#e8454f', '#7cc257'] }[a.k];
        world.emit('chip', b * S, c * S + 1.5, 16, { spread: 5, speed: 15, size: 1.5, tint, g: 34, life: 0.8, vx: p.v * S * 0.5 });
        world.emit('puff', b * S, c * S + 1, 7, { spread: 6, speed: 9, size: 0.9, tint: '#fff3dc', vx: p.v * S * 0.4 });
        break;
      }
      case 'spring':
        fox.jump();
        audio.spring();
        world.emit('puff', x, y + 1, 9, { spread: 2.4, speed: 12, size: 0.7, tint: a.k === 'teufel' ? dust : '#bfeee2', vx: p.v * S * 0.4 });
        break;
      case 'jar':
        bonus += 10;
        plus('+10', x + 2, y + 4);
        audio.jar();
        slowmo = Math.min(slowmo, 0.25);
        world.emit('shard', (a.x + a.w / 2) * S, a.y * S + 1.5, 13, { spread: 3, speed: 17, size: 1.2, tint: ['#c9502f', '#fff0d6', '#e87a4a'], g: 40, life: 0.8, vx: p.v * S * 0.8 });
        break;
      case 'item':
        if (a.k === 'rose') {
          roses.push(a.n);
          bonus += 100;
          audio.rose();
          plus('+100', x + 1, y + 6);
          if (kind === 'reise') ui.rose(roses, a.n);
          world.emit('chip', a.x * S, a.y * S, 18, { spread: 6.3, speed: 14, size: 1.4, tint: ['#f2648a', '#ffd0dc', '#2fd0c2'], g: 16, life: 0.9, vx: p.v * S * 0.6 });
        } else {
          dates += 1;
          bonus += 5;
          audio.date(dates);
          world.emit('bang', a.x * S, a.y * S, 4, { spread: 6.3, speed: 8, size: 0.5, g: 0, life: 0.35, vx: p.v * S * 0.8 });
          if (kind === 'endlos' && p.hp < LEVELS[level].hp && ++toScarf >= SCARF_PRICE) {
            toScarf = 0;
            p.hp += 1;
            audio.scarf();
            ui.hearts(p.hp, LEVELS[level].hp);
            plus('Schal geflickt', x + 3, y + 7);
          }
        }
        break;
      case 'hit':
        clean = false;
        shake = calm ? 0 : 0.9;
        slowmo = 0.02;
        ui.hearts(p.hp, LEVELS[level].hp);
        fox.scarf = LEVELS[level].hp > 1 ? p.hp / LEVELS[level].hp : 1;
        fox.bump();
        if (a === 'water') {
          audio.splash();
          world.emit('drop', x, y + 2, 26, { spread: 1.5, speed: 24, size: 1.3, g: 46, life: 1, wide: 3 });
        } else audio.hit();
        world.emit('chip', x, y + 3, 14, { spread: 6, speed: 15, size: 1.4, tint: ['#d9282f', '#ffe2b8'], g: 26, life: 0.9, vx: p.v * S * 0.4 });
        if (p.hp > 0 && ['pit', 'edge', 'water'].includes(a)) ui.toast('Der Wind fängt dich');
        break;
      default:
    }
  }

  function die() {
    mode = 'dead';
    stateT = 0;
    deadV = p.v * S * (p.dead === 'block' ? -0.55 : ['pit', 'edge', 'water'].includes(p.dead) ? 1 : -0.3);
    deadVy = p.dead === 'pit' || p.dead === 'edge' || p.dead === 'water' ? -14 : 9;
    fox.set(p.dead === 'water' ? 'splash' : p.dead === 'pit' || p.dead === 'edge' ? 'fall' : 'tumble');
    ui.hint('');
    audio.dead();
    report();
  }

  function deadPanel() {
    const again = () => begin(false);
    if (kind === 'reise') {
      const done = Math.floor((p.x / course.goal) * 100);
      const buttons = checkpoint
        ? [['Weiter ab Rastplatz', () => begin(true)], ['Von vorn', again], ['Auswahl', toMenu]]
        : [['Nochmal', again], ['Auswahl', toMenu]];
      ui.showEnd({ title: WHY[p.dead] || 'Gestürzt', text: `Etappe ${index + 1}, ${STAGES[index].name}`, rows: [['Geschafft', `${done} %`], ['Wüstenrosen', `${roses.length} von 3`]], buttons });
    } else {
      const m = Math.floor(p.x / 10);
      const record = !online && m > save.best[level];
      const old = save.best[level];
      if (record) {
        save.best[level] = m;
        store();
      }
      const rows = [['Strecke', `${m.toLocaleString('de-DE')} m`], ['Punkte', shown.toLocaleString('de-DE')]];
      if (!online) rows.push(['Weitester Lauf', `${Math.max(old, m).toLocaleString('de-DE')} m`]);
      else rows.push(['Datteln', String(dates)]);
      ui.showEnd({ title: record && old > 0 ? 'Neuer Rekord' : WHY[p.dead] || 'Gestürzt', text: record && old > 0 ? WHY[p.dead] : '', rows, buttons: online ? [['Nochmal', again]] : [['Nochmal', again], ['Auswahl', toMenu]] });
    }
  }

  function win() {
    mode = 'won';
    stateT = 0;
    bonus += 200 + (clean ? 200 : 0);
    report();
    audio.won();
    const n = 1 + (roses.length === 3 ? 1 : 0) + (clean ? 1 : 0);
    save.stars[level][index] = Math.max(save.stars[level][index] || 0, n);
    for (let i = 0; i < STAGES.length; i++) save.stars[level][i] ||= 0;
    save.open = Math.max(save.open, Math.min(STAGES.length - 1, index + 1));
    store();
  }

  function winPanel() {
    const n = 1 + (roses.length === 3 ? 1 : 0) + (clean ? 1 : 0);
    const last = index === STAGES.length - 1;
    const next = () => {
      index += 1;
      begin();
    };
    ui.showEnd({
      title: last ? 'Zu Hause!' : 'Etappe geschafft', text: `${STAGES[index].name}, ${LEVELS[level].name}`, stars: n, onStar: (i) => audio.star(i),
      rows: [['Alle 3 Wüstenrosen', `${roses.length} von 3`], ['Ohne Treffer', clean ? 'ja' : 'nein'], ['Punkte', shown.toLocaleString('de-DE')]],
      buttons: last ? [['Zur Auswahl', toMenu], ['Nochmal', () => begin()]] : [[`Weiter zu Etappe ${index + 2}`, next], ['Nochmal', () => begin()], ['Auswahl', toMenu]],
    });
  }

  /* ---- Camera ---- */

  function frameView(dt, fx, fy, snap) {
    const W = canvasHost.clientWidth || 1;
    const H = canvasHost.clientHeight || 1;
    const aspect = W / H;
    const upright = aspect < 1;
    ui.arrange(upright);
    const speed = p.v ? p.v * S : 0;
    let w;
    let at; // where the fox stands, 0 left .. 1 right
    let ground; // height of the ground on the screen, 0 bottom .. 1 top
    let rate = 1.7;
    const close = mode === 'menu' || (mode === 'won' && stateT > 0.5) || (mode === 'dead' && stateT > 0.5);
    if (close) {
      const menu = mode === 'menu';
      if (upright) {
        w = menu ? 19 : 26;
        at = 0.47;
        // The panel covers the lower part, the fox sits between title and panel
        ground = menu ? clamp((ui.panel.offsetHeight + 34) / H, 0.3, 0.62) : 0.5;
      } else {
        w = (menu ? 17.5 : 24) * aspect;
        at = menu ? clamp(0.34 + 230 / W, 0.62, 0.74) : 0.36;
        ground = 0.27;
      }
      rate = 2.6;
    } else {
      at = upright ? 0.15 : 0.21;
      const ahead = Math.max(upright ? 39 : 44, speed * (upright ? 0.9 : 1));
      w = Math.max(ahead / (1 - at), upright ? 0 : 39 * aspect);
      ground = upright ? 0.33 : 0.3;
    }
    const h = w / aspect;
    const k = snap || !cam.w ? 1 : ease(rate, dt);
    cam.w = lerp(cam.w || w, w, k);
    cam.fx = lerp(cam.fx, at, k);
    cam.ground = lerp(cam.ground, ground, k);
    // Follow the land smoothly, the jump only when it gets high
    const lx = fx / S + (close ? 0 : 130);
    const land = levelAt(course, lx) * S;
    const high = Math.max(0, fy - land - h * 0.36);
    cam.level = snap ? land : lerp(cam.level, land + high, ease(high > 0 ? 5 : 2.6, dt));

    view.w = cam.w;
    view.h = cam.w / aspect;
    view.dist = view.h / 2 / TAN;
    view.level = cam.level;
    view.x = fx + (0.5 - cam.fx) * view.w;
    view.horizon = upright ? 0.55 : 0.54;
    const eye = view.level + (view.horizon - cam.ground) * view.h;
    const mid = view.level + (0.5 - cam.ground) * view.h;
    view.yAt = (uv, z) => eye + (uv - view.horizon) * view.h * ((view.dist - z) / view.dist);
    let sx = 0;
    let sy = 0;
    if (shake > 0.01 && !calm) {
      sx = Math.sin(time * 71) * shake * 0.6;
      sy = Math.cos(time * 83) * shake * 0.6;
    }
    stage.camera.position.set(view.x + sx, eye + sy, view.dist);
    stage.camera.lookAt(view.x + sx, mid + sy, 0);
  }

  /* ---- Loop ---- */

  function tick(dt) {
    prev.x = p.x;
    prev.y = p.y;
    events.length = 0;
    const base = levelAt(course, p.x);
    inp.down = keys.down || time < downUntil || [...pointers.values()].some((q) => q.role === 'down');
    step(course, p, inp, dt, events);
    for (const e of events) handle(e);
    if (p.dead) die();
    else if (p.won) win();
    return base;
  }

  function animate(dt) {
    let state = 'run';
    if (p.sliding) state = 'slide';
    else if (!p.ground) state = p.gliding ? 'glide' : 'air';
    fox.set(state);
  }

  let warm = true;
  stage.onFrame((raw) => {
    if (destroyed) return true;
    if (warm) warm = props.prepare(mode === 'menu' ? 9 : 14);
    time += raw;
    stateT += raw;
    slowmo = Math.min(1, slowmo + raw * (slowmo < 0.3 ? 2.6 : 7));
    const dt = raw * (mode === 'run' ? slowmo : 1);
    shake = Math.max(0, shake - raw * 2.4);

    if (mode === 'ready') {
      const before = Math.ceil(countdown / 0.6);
      countdown -= raw;
      if (Math.ceil(countdown / 0.6) !== before) audio.count(countdown <= 0);
      if (countdown <= 0) {
        mode = 'run';
        ui.toast('Los');
      }
    }

    let fx = p.x * S;
    let fy = p.y * S;
    if (mode === 'run') {
      acc += dt;
      while (acc >= DT && mode === 'run') {
        tick(DT);
        acc -= DT;
      }
      const a = acc / DT;
      fx = lerp(prev.x, p.x, a) * S;
      fy = lerp(prev.y, p.y, a) * S;
    }
    if (mode === 'run') {
      if (kind === 'endlos') {
        course.extend(p.x + 9000);
        course.trim(p.x - 3000);
        if (course.ents.length > 900) {
          const cut = course.ents.findIndex((e) => e.x + (e.w || 0) > p.x - 2500);
          if (cut > 300) {
            course.ents.splice(0, cut);
            p.ei = Math.max(0, p.ei - cut);
            world.first = 0;
          }
        }
        ui.distance(Math.floor(p.x / 10));
      } else ui.progress(clamp(p.x / course.goal, 0, 1));
      report();
      animate(dt);
      const here = world.sceneAt(p.x + 60).region;
      if (here !== region) {
        region = here;
        ui.toast(REGIONS[here]);
      }
      if (course.check && !checkpoint && kind === 'reise' && p.x > course.check) {
        checkpoint = { roses: [...roses], dates, bonus };
        audio.scarf();
        ui.toast('Rastplatz');
      }
      const next = course.hints?.[hinted];
      if (next && p.x > next.x) {
        hinted += 1;
        tipT = 3.4;
        const t = TIPS[next.text];
        ui.hint((touch && t[1]) || t[0]);
      }
      if (tipT > 0 && (tipT -= raw) <= 0) ui.hint('');
      if (p.sliding && Math.random() < raw * 34) world.emit('puff', fx + 1.4, fy, 1, { angle: 2.5, spread: 0.7, speed: 9, size: 0.6, tint: world.dustColor(p.x), vx: p.v * S * 0.4 });
      else if (p.ground && !p.on && Math.random() < raw * 10) world.emit('puff', fx - 1, fy, 1, { angle: 2.4, speed: 4, size: 0.34, tint: world.dustColor(p.x), vx: p.v * S * 0.2 });
      if (p.boost > 0.09 && Math.random() < raw * 40) world.emit('bang', fx - 2, fy + 1 + Math.random() * 3, 1, { angle: Math.PI, spread: 0.3, speed: 6, size: 0.4, g: 0, life: 0.4, vx: p.v * S * 0.3 });
      audio.music(clamp((p.v - 320) / 420, 0, 1), region, world.time === 'nacht');
    } else if (mode === 'dead') {
      // The body goes on for a moment
      const lying = p.dead !== 'pit' && p.dead !== 'edge' && p.dead !== 'water';
      deadV *= Math.exp(-dt * (lying ? 4 : 2.2));
      if (lying) {
        const from = p.x;
        p.x += (deadV * 0.45 * dt) / S;
        if (levelAt(course, p.x) - levelAt(course, from) > 60) p.x = from;
        deadVy -= 60 * dt;
        p.y = Math.max(levelAt(course, p.x), p.y + (deadVy * dt) / S);
        if (stateT > 0.75) fox.set('dizzy');
      } else if (p.dead === 'water') {
        p.y = lerp(p.y, levelAt(course, p.x) - 34 + Math.sin(time * 3) * 3, ease(6, dt));
        if (Math.random() < raw * 5) world.emit('drop', fx + 1, fy + 3, 1, { speed: 5, size: 0.7, g: 14 });
      } else if (stateT < 2) {
        deadVy -= 50 * dt;
        p.y += (deadVy * dt) / S;
        p.x += (deadV * 0.12 * dt) / S;
      }
      fx = p.x * S;
      fy = p.y * S;
      if (!ui.end && stateT > 1.05) deadPanel();
    } else if (mode === 'won') {
      // Trot to a halt, then dance
      if (stateT < 0.55) {
        p.x += p.v * (1 - stateT / 0.55) * dt;
        fox.set('run');
      } else {
        fox.set('cheer');
        if (Math.random() < raw * 26) world.emit('chip', p.x * S + (Math.random() - 0.5) * 18, p.y * S + 15, 1, { angle: -1.57, speed: 2, size: 1.5, g: 5, life: 2.2, tint: ['#d9282f', '#fff0d6', '#1fa59b', '#ffcf5c', '#f2648a'][Math.floor(Math.random() * 5)] });
      }
      p.ground = true;
      p.y = levelAt(course, p.x);
      fx = p.x * S;
      fy = p.y * S;
      if (!ui.end && stateT > 1.2) winPanel();
    }

    props.begin();
    frameView(raw, fx, mode === 'dead' ? Math.max(fy, view.level) : fy, false);
    world.update(raw, time, view, fx / S);
    if (kind === 'reise' && course.goal < Infinity && mode !== 'menu') {
      if (Math.abs(course.goal * S - view.x) < view.w) world.marker(course.goal, true, time);
      if (course.check && Math.abs(course.check * S - view.x) < view.w) world.marker(course.check, false, time, Boolean(checkpoint));
    }
    const running = mode === 'run' || (mode === 'won' && stateT < 0.55);
    const slope = running && p.ground && !p.on ? Math.atan(slopeAt(course, p.x)) : 0;
    const floorAt = (x) => (mode === 'dead' && (p.dead === 'pit' || p.dead === 'edge') ? -1e3 : world.overGap(x, 0.1) ? -1e3 : levelAt(course, x / S) * S);
    fox.update(dt, fx, fy, { v: running ? p.v * S : 0, vy: p.ground ? 0 : p.vy * S, slope, floor: floorAt, wind: world.light.storm * -14 });
    fox.group.visible = !(mode === 'run' && p.inv > 0 && p.dead === null && Math.sin(time * 38) > 0.45);
    if (fox.asleep && mode === 'menu' && Math.random() < raw * 1.4) world.emit('puff', fx + 3.4, fy + 3.2, 1, { speed: 1.6, angle: 1.2, size: 0.34, g: -1, life: 1.8, tint: '#fff3dc', depth: 0.2 });
    if (mode === 'dead' && fox.act === 'dizzy') {
      for (let i = 0; i < 4; i++) {
        const a = time * 4 + (i * Math.PI) / 2;
        props.put('bang', fx + 0.9 + Math.cos(a) * 1.7, fy + 5.1 + Math.sin(a * 1.0) * 0.25, Math.sin(a) * 1.7, 0.75, time * 3);
      }
    }
    props.end();
    return true;
  });

  /* ---- Controls ---- */

  const busy = () => mode === 'run' || mode === 'ready';
  function press() {
    inp.press = true;
    inp.held = true;
  }
  function syncHeld() {
    inp.held = keys.jump || [...pointers.values()].some((q) => q.role === 'jump');
  }
  function release() {
    keys.jump = keys.down = false;
    pointers.clear();
    inp.press = inp.held = inp.down = false;
    downUntil = 0;
  }

  function onKeyDown(e) {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const jump = k === ' ' || k === 'arrowup' || k === 'w';
    const down = k === 'arrowdown' || k === 's';
    if (busy()) {
      if (!jump && !down) return;
      e.preventDefault();
      if (e.repeat) return;
      touch = false;
      if (jump) {
        keys.jump = true;
        press();
      } else keys.down = true;
      return;
    }
    // Buttons that have the focus answer Enter and Space by themselves
    const onButton = e.target.closest?.('button') && root.contains(e.target);
    if (e.repeat) {
      if (jump || down) e.preventDefault();
      return;
    }
    if (onButton && (k === ' ' || k === 'enter')) return;
    if (mode === 'menu') {
      if ((k === 'arrowleft' || k === 'arrowright') && kind === 'reise') {
        e.preventDefault();
        const i = clamp(index + (k === 'arrowright' ? 1 : -1), 0, save.open);
        if (i !== index) choose({ stage: i });
      } else if (k === ' ' || k === 'enter') {
        e.preventDefault();
        begin();
      } else if (jump || down) e.preventDefault();
    } else if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (ui.end && stateT > 1.3) ui.end.querySelector('.wsp-go').click();
    } else if (jump || down) e.preventDefault();
  }
  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'w') keys.jump = false;
    else if (k === 'arrowdown' || k === 's') keys.down = false;
    else return;
    syncHeld();
  }
  function onPointerDown(e) {
    if (paused || !busy() || e.target.closest?.('button')) return;
    e.preventDefault();
    touch = e.pointerType !== 'mouse';
    if (e.button === 2) {
      pointers.set(e.pointerId, { role: 'down', y: e.clientY });
      return;
    }
    pointers.set(e.pointerId, { role: 'jump', y: e.clientY });
    press();
  }
  function onPointerMove(e) {
    const q = pointers.get(e.pointerId);
    if (!q || q.role !== 'jump') return;
    q.y = Math.min(q.y, e.clientY);
    if (e.clientY - q.y < 22) return;
    // A swipe: the hop that began with the touch turns into a fast drop and a slide
    q.role = 'down';
    downUntil = time + 0.42;
    inp.press = false;
    p.buffer = 0;
    syncHeld();
  }
  function onPointerUp(e) {
    if (!pointers.delete(e.pointerId)) return;
    syncHeld();
  }
  const noMenu = (e) => e.preventDefault();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', release);
  root.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  root.addEventListener('contextmenu', noMenu);

  /* ---- Go ---- */
  refresh();
  preview();
  if (online) begin();
  else ui.showMenu();

  return {
    restart() {
      if (mode === 'menu') refresh();
      else begin();
    },
    setPaused(value) {
      paused = Boolean(value);
      release();
      stage.setPaused(paused);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      audio.destroy();
      fox.destroy();
      world.destroy();
      props.destroy();
      stage.destroy();
      freeGrain();
      root.remove();
    },
    // Only read by the test scripts
    debug: { get state() { return { mode, p, course, view, info: stage.renderer.info.render, stage }; }, begin, inp, set: (o) => { if (o.kind) kind = o.kind; if (o.level) level = o.level; if (o.index !== undefined) index = o.index; if (o.open !== undefined) save.open = o.open; refresh(); preview(); } },
  };
}
