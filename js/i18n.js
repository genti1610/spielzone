// Language of the portal: German is written in the code, English comes from a dictionary keyed by the German text.
// A missing translation shows the German text, so nothing ever breaks.
//
// Games may use it too:
//   import { t, lang, addStrings, onLang } from '../i18n.js';
//   addStrings({ 'Noch eine Runde': 'One more round', 'Level {n}': 'Level {n}' });
//   t('Level {n}', { n: 3 })
import { en } from './i18n/en.js';

const STORAGE_LANG = 'spielzone_lang';
const LANGS = ['de', 'en'];
const strings = new Map(Object.entries(en));
const listeners = new Set();

function initialLang() {
  try {
    const stored = localStorage.getItem(STORAGE_LANG);
    if (LANGS.includes(stored)) return stored;
  } catch {
    // no storage: the browser decides
  }
  const wanted = (navigator.languages?.length ? navigator.languages : [navigator.language || 'de']).map((l) =>
    String(l).slice(0, 2).toLowerCase(),
  );
  return wanted.find((l) => LANGS.includes(l)) ?? 'en';
}

/** 'de' or 'en'. A live binding: importers always read the current value. */
export let lang = initialLang();
document.documentElement.lang = lang;

/** For toLocaleString() and friends. */
export const locale = () => (lang === 'de' ? 'de-DE' : 'en-GB');

/** Translates a German text and fills in {placeholders}. */
export function t(text, values) {
  const found = lang === 'de' ? text : (strings.get(text) ?? text);
  return values ? found.replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key]) : all)) : found;
}

/** A field of a registry entry in the current language: field(game, 'subtitle') reads subtitleEn or subtitle. */
export function field(entry, key) {
  return (lang === 'en' && entry[`${key}En`]) || entry[key] || '';
}

/** Adds English texts, keyed by the German ones. */
export function addStrings(dictionary) {
  for (const [german, english] of Object.entries(dictionary)) strings.set(german, english);
}

export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORAGE_LANG, lang);
  } catch {
    // lasts until the page is closed
  }
  for (const fn of [...listeners]) fn(lang);
}

/** fn(lang) after every change. Returns the function that removes it. */
export function onLang(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const originals = new WeakMap();

/**
 * Translates static markup: data-t for the text of an element, data-t-attr="title aria-label" for attributes.
 * The German original is remembered, so it can run again after every change.
 */
export function translateDom(root = document) {
  for (const node of root.querySelectorAll('[data-t], [data-t-attr]')) {
    const names = node.dataset.tAttr?.split(' ') ?? [];
    if (!originals.has(node)) {
      originals.set(node, {
        text: node.textContent.trim(),
        attrs: Object.fromEntries(names.map((name) => [name, node.getAttribute(name) ?? ''])),
      });
    }
    const { text, attrs } = originals.get(node);
    if ('t' in node.dataset) node.textContent = t(text);
    for (const name of names) node.setAttribute(name, t(attrs[name]));
  }
}
