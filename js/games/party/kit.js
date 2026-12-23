// Shared plumbing of the three party games (Wortagenten, Kritzelraten, Stadt Land Fluss).
// No look in here: every game brings its own stylesheet, class names get the game's prefix.

/** Element factory. String children become text nodes, so player text can never turn into markup. */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export function svg(markup, box = 24, cls = '') {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 ${typeof box === 'number' ? `${box} ${box}` : box}" ${cls ? `class="${cls}"` : ''} aria-hidden="true">${markup}</svg>`;
  return t.content.firstChild;
}

export const setText = (el, text) => {
  if (el && el.textContent !== text) el.textContent = text;
};

/**
 * Fills `parent` with sections [{ k, sig, build }]. A section is only rebuilt when its signature changes,
 * so a text field somebody is typing in survives updates from the network. Focus is kept through data-k.
 */
export function sections(parent, list) {
  const old = new Map([...parent.children].map((n) => [n.__k, n]));
  let at = parent.firstChild;
  for (const { k, sig, build } of list) {
    const s = JSON.stringify(sig ?? 0);
    let node = old.get(k);
    if (!node || node.__sig !== s) {
      const next = build();
      next.__k = k;
      next.__sig = s;
      if (node) {
        const active = node.contains(document.activeElement) ? document.activeElement.dataset.k : null;
        const scroll = node.scrollTop;
        if (at === node) at = next;
        node.replaceWith(next);
        next.scrollTop = scroll;
        if (active) next.querySelector(`[data-k="${CSS.escape(active)}"]`)?.focus({ preventScroll: true });
      } else parent.insertBefore(next, at);
      node = next;
    }
    old.delete(k);
    if (at === node) at = node.nextSibling;
    else if (node.nextSibling !== at) parent.insertBefore(node, at);
  }
  for (const node of old.values()) node.remove();
}

/** Controls with the game's class prefix. */
export function controls(prefix, sound) {
  const btn = (label, onclick, cls = '', props = {}) =>
    h('button', { type: 'button', class: `${prefix}-btn ${cls}`.trim(), onclick, ...props }, label);

  const block = (title, note, ...kids) => h('section', { class: `${prefix}-block` },
    title ? h('h3', null, title, note ? h('small', null, note) : null) : null, ...kids);

  function seg(key, title, options, value, onPick, disabled) {
    return h('div', { class: `${prefix}-seg`, role: 'group', 'aria-label': title },
      options.map(([v, label]) => h('button', {
        type: 'button', 'data-k': `${key}:${v}`, 'aria-pressed': String(v === value), disabled,
        onclick: () => { sound?.click?.(); onPick(v); },
      }, label)));
  }

  const row = (title, note, control) => h('div', { class: `${prefix}-row` },
    h('span', null, h('b', null, title), note ? h('small', null, note) : null), control);

  const toggle = (key, title, note, on, onPick) => h('button', {
    type: 'button', class: `${prefix}-row ${prefix}-toggle`, role: 'switch', 'aria-checked': String(on), 'data-k': key,
    onclick: () => { sound?.click?.(); onPick(!on); },
  }, h('span', null, h('b', null, title), note ? h('small', null, note) : null), h('i'));

  const tabs = (list, current, onPick) => h('div', { class: `${prefix}-tabs`, role: 'tablist' },
    list.map(([id, label]) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(id === current), 'data-k': `tab:${id}`,
      onclick: () => { sound?.click?.(); onPick(id); },
    }, label)));

  return { btn, block, seg, row, toggle, tabs };
}

/** Calls fn(dt) regularly. A worker keeps the host's clock going while its tab is in the background. */
export function ticker(fn, ms = 100) {
  let last = performance.now();
  let worker = null;
  let interval = 0;
  let stopped = false;
  const run = () => {
    if (stopped) return;
    const t = performance.now();
    const dt = t - last;
    last = t;
    fn(dt);
  };
  const fallback = () => {
    worker?.terminate();
    worker = null;
    if (!stopped && !interval) interval = setInterval(run, ms);
  };
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = run;
    worker.onerror = fallback;
    URL.revokeObjectURL(url);
  } catch {
    fallback();
  }
  return () => {
    stopped = true;
    worker?.terminate();
    clearInterval(interval);
  };
}

/**
 * The phone keyboard covers the page without resizing it: `root` (position absolute, inset 0) is shrunk to what is
 * still visible. onChange(open) runs after every change, also when the field moves.
 */
export function keyboard(container, root, onChange) {
  const vv = window.visualViewport;
  let open = false;
  let sig = '';
  let timer = 0;
  const field = () => {
    const a = document.activeElement;
    return root.contains(a) && a.matches('input:not([type=checkbox]),textarea') ? a : null;
  };
  function fit() {
    let top = 0;
    let bottom = 0;
    if (vv && field()) {
      const r = container.getBoundingClientRect();
      top = Math.max(0, Math.round(vv.offsetTop - r.top));
      bottom = Math.max(0, Math.round(r.bottom - vv.offsetTop - vv.height));
      if (top + bottom < 80) top = bottom = 0;
    }
    const next = `${top}|${bottom}`;
    if (next === sig) return;
    sig = next;
    root.style.top = `${top}px`;
    root.style.bottom = `${bottom}px`;
    open = top + bottom > 0;
    root.classList.toggle('is-kb', open);
    onChange?.(open);
  }
  const reveal = () => {
    const a = field();
    if (a) requestAnimationFrame(() => a.isConnected && a.scrollIntoView({ block: 'nearest' }));
  };
  const onIn = () => { clearTimeout(timer); fit(); reveal(); };
  const onOut = () => { clearTimeout(timer); timer = setTimeout(fit, 80); };
  const onVv = () => { fit(); reveal(); };
  root.addEventListener('focusin', onIn);
  root.addEventListener('focusout', onOut);
  vv?.addEventListener('resize', onVv);
  vv?.addEventListener('scroll', fit);
  return {
    fit,
    isOpen: () => open,
    field,
    destroy() {
      clearTimeout(timer);
      vv?.removeEventListener('resize', onVv);
      vv?.removeEventListener('scroll', fit);
    },
  };
}

/** The host's table survives a reload of its tab. Leaving the game clears it. */
export function hostTable(net, name) {
  const key = net ? `spielzone_${name}_${net.code ?? 'x'}` : '';
  return {
    save(state) {
      if (!net?.isHost) return;
      try { sessionStorage.setItem(key, JSON.stringify(state)); } catch { /* full or blocked */ }
    },
    load() {
      if (!net?.isHost) return null;
      try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
    },
    clear() {
      if (!net) return;
      try { sessionStorage.removeItem(key); } catch { /* blocked */ }
    },
  };
}

export const settingsStore = (key) => ({
  load() {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  },
  save(value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  },
});

/** In a group everybody is already there; a single room still has to be shared. */
export const inGroup = (net) => Boolean(net?.inviteCode && net.inviteCode !== net.code);
export const roomCode = (net) => String(net?.inviteCode ?? net?.code ?? '');

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Paper fibres / felt as a tiling background, drawn once. */
export function grain(size = 160, strength = 14, streak = 0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * strength;
  }
  g.putImageData(img, 0, 0);
  g.lineWidth = 0.7;
  for (let i = 0; i < streak; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.07)';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 5, y + Math.random() * 8 - 4, x + 5 + Math.random() * 9, y + Math.random() * 10 - 5);
    g.stroke();
  }
  return `url(${c.toDataURL()})`;
}

/** Paper bits in the given colours; removes itself. */
export function confetti(root, colors, cls, count = 34) {
  if (calm()) return;
  const box = h('div', { class: cls, 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    box.append(h('i', {
      style: `left:${Math.random() * 100}%;background:${colors[i % colors.length]};width:${7 + Math.random() * 8}px;height:${9 + Math.random() * 12}px;`
        + `animation-delay:${Math.random() * 0.7}s;animation-duration:${1.9 + Math.random() * 1.5}s;--dx:${Math.random() * 120 - 60}px;--r:${Math.random() * 900 - 450}deg`,
    }));
  }
  root.append(box);
  setTimeout(() => box.remove(), 4200);
}
