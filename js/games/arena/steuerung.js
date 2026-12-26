// Controls for the arena games: a stick that appears under the thumb wherever it lands, a second finger or a big
// button for the action, mouse aiming, keys. One instance per game, everything is removed by destroy().

const TURN_KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };

/**
 * root      element that takes the pointer events
 * actions   [{ id, keys: [codes], el }]  el = on-screen button
 * centre    () => [x, y] of the own figure in px, the mouse aims relative to it
 * compass   arrow keys point in a direction (otherwise they turn left and right)
 */
export function createControls(root, { actions, centre, compass = false, active, onAction, onAny }) {
  const keys = new Set();
  const held = new Map(); // action id -> set of sources
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, moved: false };
  const mouse = { on: false, x: 0, y: 0 };
  let last = null; // last direction of the thumb, kept after lifting it
  const ring = document.createElement('div');
  ring.className = 'ar-stick';
  ring.innerHTML = '<i></i>';
  ring.hidden = true;
  root.appendChild(ring);
  const knob = ring.firstChild;
  const REACH = 58;
  const DEAD = 6;

  const on = (id, src, down) => {
    if (!held.has(id)) held.set(id, new Set());
    const set = held.get(id);
    const was = set.size > 0;
    if (down) set.add(src);
    else set.delete(src);
    if (down && !was) onAction?.(id);
    actions.find((a) => a.id === id)?.el?.classList.toggle('is-down', set.size > 0);
  };
  const local = (e) => {
    const r = root.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const showStick = () => {
    ring.hidden = stick.id === null;
    if (stick.id === null) return;
    const dx = stick.x - stick.ox;
    const dy = stick.y - stick.oy;
    const d = Math.hypot(dx, dy);
    const s = d > REACH ? REACH / d : 1;
    ring.style.transform = `translate(${stick.ox.toFixed(1)}px,${stick.oy.toFixed(1)}px)`;
    knob.style.transform = `translate(${(dx * s).toFixed(1)}px,${(dy * s).toFixed(1)}px)`;
  };

  function down(e) {
    if (!active()) return;
    onAny?.();
    const button = e.target.closest?.('[data-action]');
    if (button) {
      e.preventDefault();
      on(button.dataset.action, 'p' + e.pointerId, true);
      return;
    }
    if (e.target.closest?.('button,a,input,.ar-panel')) return;
    const [x, y] = local(e);
    if (e.pointerType === 'mouse') {
      Object.assign(mouse, { on: true, x, y });
      if (e.button === 0) on(actions[0].id, 'mouse', true);
      if (e.button === 2 && actions[1]) on(actions[1].id, 'mouse', true);
      return;
    }
    e.preventDefault();
    mouse.on = false;
    if (stick.id === null) {
      Object.assign(stick, { id: e.pointerId, ox: x, oy: y, x, y, moved: false });
      showStick();
    } else on(actions[0].id, 'p' + e.pointerId, true);
  }
  function move(e) {
    if (e.pointerType === 'mouse') {
      const [x, y] = local(e);
      Object.assign(mouse, { on: true, x, y });
      return;
    }
    if (e.pointerId !== stick.id) return;
    const [x, y] = local(e);
    stick.x = x;
    stick.y = y;
    // The ring stays fixed where the thumb first landed; only the knob travels within REACH.
    const dx = x - stick.ox;
    const dy = y - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > DEAD) {
      stick.moved = true;
      last = { a: Math.atan2(dy, dx), m: Math.min(1, d / REACH) };
    } else if (stick.moved && last) {
      last = { a: last.a, m: 0 };
    }
    showStick();
  }
  function up(e) {
    for (const a of actions) {
      on(a.id, 'p' + e.pointerId, false);
      if (e.pointerType === 'mouse') on(a.id, 'mouse', false);
    }
    if (e.pointerId === stick.id) {
      stick.id = null;
      stick.moved = false;
      showStick();
    }
  }
  function key(e, isDown) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
    if (isDown && !active()) return;
    const act = actions.find((a) => a.keys.includes(e.code));
    const dir = TURN_KEYS[e.code];
    if (!act && !dir) return;
    if (isDown) {
      e.preventDefault();
      onAny?.();
    }
    if (act) {
      if (!e.repeat) on(act.id, e.code, isDown);
    } else if (isDown) {
      keys.add(dir);
      mouse.on = false;
      last = null;
    } else keys.delete(dir);
  }
  const kd = (e) => key(e, true);
  const ku = (e) => key(e, false);
  const menu = (e) => e.preventDefault();
  root.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', menu);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  const api = {
    /** { a: angle or null, m: 0..1, turn: -1..1 } */
    read() {
      const lr = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
      const ud = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
      if (compass && (lr || ud)) return { a: Math.atan2(ud, lr), m: 1, turn: 0 };
      if (!compass && lr) return { a: null, m: 1, turn: lr };
      if (stick.id !== null || last) return last ? { a: last.a, m: last.m, turn: 0 } : { a: null, m: 0, turn: 0 };
      if (mouse.on) {
        const [cx, cy] = centre();
        const dx = mouse.x - cx;
        const dy = mouse.y - cy;
        const d = Math.hypot(dx, dy);
        return { a: d > 6 ? Math.atan2(dy, dx) : null, m: Math.min(1, d / (Math.min(root.clientWidth, root.clientHeight) * 0.34)), turn: 0 };
      }
      return { a: null, m: 0, turn: 0 };
    },
    held: (id) => (held.get(id)?.size || 0) > 0,
    clear() {
      keys.clear();
      for (const a of actions) {
        held.get(a.id)?.clear();
        a.el?.classList.remove('is-down');
      }
      stick.id = null;
      stick.moved = false;
      last = null;
      showStick();
    },
    destroy() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', api.clear);
      document.removeEventListener('visibilitychange', onVis);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('contextmenu', menu);
      ring.remove();
    },
  };
  const onVis = () => { if (document.hidden) api.clear(); };
  window.addEventListener('blur', api.clear);
  document.addEventListener('visibilitychange', onVis);
  return api;
}
