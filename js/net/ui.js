// Small DOM helpers shared by the room, the group and the race bar.
import { t } from '../i18n.js';

const STORAGE_NAME = 'spielzone_name';

const svg = (body, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  group: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  crown: svg('<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" fill="currentColor"/>', 14),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 22),
  check: svg('<path d="M4 12.5l5.5 5.5L20 6.5"/>', 14),
  dice: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01"/>'),
};

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label, className, onClick) {
  const node = el('button', `btn ${className}`, label);
  node.type = 'button';
  if (onClick) node.addEventListener('click', onClick);
  return node;
}

export function icon(name) {
  const node = el('span', 'net-icon');
  node.innerHTML = ICONS[name];
  return node;
}

export function storedName() {
  try {
    return localStorage.getItem(STORAGE_NAME) || '';
  } catch {
    return '';
  }
}

export function storeName(name) {
  try {
    localStorage.setItem(STORAGE_NAME, name);
  } catch {
    // only a convenience
  }
}

export function nameField(label = t('Dein Name')) {
  const wrap = el('label', 'net-label', label);
  const input = el('input', 'net-input');
  input.type = 'text';
  input.name = 'nickname';
  input.maxLength = 16;
  input.autocomplete = 'nickname';
  input.enterKeyHint = 'go';
  input.spellcheck = false;
  input.value = storedName();
  wrap.appendChild(input);
  return { wrap, input };
}

/** 'Anna', 'Anna und Ben', 'Anna, Ben und Cem', in the current language */
export function nameList(names) {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ${t('und')} ${names.at(-1)}`;
}

/** Cover of a game: the picture on its own tone, or only the tone while there is none. */
export function coverOf(game, className) {
  const box = el('div', className);
  box.setAttribute('aria-hidden', 'true');
  if (game.tone) box.style.background = game.tone[0];
  if (!game.cover) return box;
  const img = el('img');
  img.alt = '';
  img.addEventListener('error', () => img.remove(), { once: true });
  img.src = game.cover;
  box.appendChild(img);
  return box;
}

/** Returns 'shared', 'copied', 'selected' or 'cancelled'. `field` is selected if the clipboard is off limits. */
export async function shareLink({ title, text, url, field, copyOnly = false }) {
  if (navigator.share && !copyOnly) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    // no clipboard permission (or plain http): fall back to selecting the text
  }
  if (field?.isConnected) {
    field.focus();
    field.select();
    return document.execCommand?.('copy') ? 'copied' : 'selected';
  }
  window.prompt(t('Link zum Teilen'), url);
  return 'cancelled';
}

/** What to say after shareLink(), or '' if nothing needs saying. */
export function shareNote(result) {
  if (result === 'copied') return t('Link kopiert');
  return result === 'selected' ? t('Link ist markiert, bitte kopieren') : '';
}

/** The sheet that covers the player stage, and the notice at its top. */
export function createSheet(container) {
  container.classList.add('net-host');
  const layer = el('div', 'net-layer');
  layer.hidden = true;
  const sheet = el('div', 'net-sheet');
  sheet.setAttribute('role', 'group');
  layer.appendChild(sheet);
  const toast = el('div', 'net-toast');
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  container.append(layer, toast);
  let timer = 0;

  return {
    sheet,
    /** over: the game stays visible behind the sheet */
    show({ title, eyebrow, over = false }, ...content) {
      layer.hidden = false;
      layer.classList.toggle('is-over', over);
      sheet.setAttribute('aria-label', title);
      const head = [el('h2', 'net-title', title)];
      if (eyebrow) head.push(el('p', 'net-sub', eyebrow));
      sheet.replaceChildren(...head, ...content.filter(Boolean));
      layer.scrollTop = 0;
    },
    hide() {
      layer.hidden = true;
      sheet.replaceChildren();
    },
    get open() {
      return !layer.hidden;
    },
    /** Without `then` the notice stays; otherwise `then` runs after a moment. */
    notice(text, then) {
      clearTimeout(timer);
      toast.textContent = text;
      toast.hidden = !text;
      if (text && then) timer = setTimeout(then, 2600);
    },
    remove() {
      clearTimeout(timer);
      layer.remove();
      toast.remove();
      container.classList.remove('net-host');
    },
  };
}
