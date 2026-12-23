// Signalfolge: 30 stages on five records, six each, the last one is a melody.
// pads: 4, 6 or 8 buttons; from/to: steps in the first and last round; beat: seconds per step.
// mods: back (play backwards), pair (two buttons at once), beat (long and short counts), swap (buttons change places),
//       mute (light only), dark (sound only); fresh: a new sequence every round instead of a growing one.

const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export const freq = (name) => {
  const [, tone, octave] = name.match(/^([A-G]#?)(\d)$/);
  return 440 * 2 ** ((N[tone] - 9) / 12 + (Number(octave) - 4));
};
export const SCALES = {
  4: ['C4', 'E4', 'G4', 'C5'],
  6: ['C4', 'D4', 'E4', 'G4', 'A4', 'C5'],
  8: ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5'],
};

/** "3 3 4:2 | ..." : button number, optional length in beats; | ends a phrase. */
const tune = (text) => text.split('|').map((part) => part.trim().split(/\s+/).map((t) => { const [p, d] = t.split(':'); return { p: [Number(p) - 1], d: Number(d || 1) }; }));

export const TUNES = {
  entchen: { name: 'Alle meine Entchen', pads: 6, scale: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'], beat: 0.34, text: tune('1 2 3 4 5:2 5:2 | 6 6 6 6 5:3 | 6 6 6 6 5:3 | 4 4 4 4 3:2 3:2 | 2 2 2 2 1:3') },
  jakob: { name: 'Bruder Jakob', pads: 6, scale: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'], beat: 0.36, text: tune('1 2 3 1 1 2 3 1 | 3 4 5:2 3 4 5:2 | 5:.6 6:.6 5:.6 4:.6 3 1 | 5:.6 6:.6 5:.6 4:.6 3 1 | 1 5 1:2 1 5 1:2') },
  freude: { name: 'Freude, schöner Götterfunken', pads: 6, scale: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'], beat: 0.36, judged: true, text: tune('3 3 4 5 5 4 3 2 | 1 1 2 3 3:1.5 2:.5 2:2 | 3 3 4 5 5 4 3 2 | 1 1 2 3 2:1.5 1:.5 1:2') },
  elise: { name: 'Für Elise', pads: 8, scale: ['E4', 'G#4', 'A4', 'B4', 'C5', 'D5', 'D#5', 'E5'], beat: 0.27, text: tune('8 7 8 7 8 4 6 5 3:2 | 1 3 4:2 | 1 2 4 5:2 | 8 7 8 7 8 4 6 5 3:2 | 1 5 4 3:3') },
  nacht: { name: 'Eine kleine Nachtmusik', pads: 8, scale: ['D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D5'], beat: 0.25, text: tune('4:2 1 4:2 1 4 1 4 6 8:3 | 7:2 5 7:2 5 7 5 3 5 1:3 | 4:2 4 6 5 4 4 3 3:2 | 3 5 7 3 5 4 4:3') },
};

export const CHAPTERS = [
  { name: 'Warmspielen', text: 'Hör zu, merk dir die Folge und spiel sie nach.', levels: [
    { n: 'Erste Töne', pads: 4, from: 3, to: 5, beat: 0.6 },
    { n: 'Eine Runde weiter', pads: 4, from: 4, to: 7, beat: 0.52 },
    { n: 'Sechs Knöpfe', pads: 6, from: 4, to: 6, beat: 0.52 },
    { n: 'Rückwärts', pads: 4, from: 3, to: 5, beat: 0.55, mods: ['back'] },
    { n: 'Flotte Finger', pads: 6, from: 5, to: 8, beat: 0.32 },
    { n: 'Alle meine Entchen', tune: 'entchen' }] },
  { name: 'Zwei Hände', text: 'Manchmal leuchten zwei Knöpfe zugleich.', levels: [
    { n: 'Zweiklang', pads: 4, from: 3, to: 5, beat: 0.62, mods: ['pair'] },
    { n: 'Jedes Mal neu', pads: 6, from: 4, to: 7, beat: 0.48, fresh: true },
    { n: 'Griffe', pads: 6, from: 4, to: 6, beat: 0.58, mods: ['pair'] },
    { n: 'Rückwärts zu sechst', pads: 6, from: 4, to: 6, beat: 0.5, mods: ['back'] },
    { n: 'Doppelt rückwärts', pads: 4, from: 3, to: 6, beat: 0.6, mods: ['pair', 'back'] },
    { n: 'Bruder Jakob', tune: 'jakob' }] },
  { name: 'Taktgefühl', text: 'Jetzt zählt auch, wie lang ein Ton ist.', levels: [
    { n: 'Lang und kurz', pads: 4, from: 3, to: 5, beat: 0.4, mods: ['beat'], fresh: true },
    { n: 'Klopfzeichen', pads: 4, only: 1, from: 4, to: 7, beat: 0.36, mods: ['beat'], fresh: true },
    { n: 'Hinkeschritt', pads: 4, from: 4, to: 7, beat: 0.36, mods: ['beat'] },
    { n: 'Takt zu sechst', pads: 6, from: 4, to: 7, beat: 0.36, mods: ['beat'] },
    { n: 'Schneller Takt', pads: 6, from: 5, to: 8, beat: 0.27, mods: ['beat'] },
    { n: 'Freude, schöner Götterfunken', tune: 'freude' }] },
  { name: 'Verdreht', text: 'Kein Ton, kein Licht oder alles am falschen Platz.', levels: [
    { n: 'Stummfilm', pads: 6, from: 4, to: 7, beat: 0.5, mods: ['mute'] },
    { n: 'Licht aus', pads: 4, from: 2, to: 5, beat: 0.7, mods: ['dark'] },
    { n: 'Bäumchen wechsel dich', pads: 4, from: 3, to: 6, beat: 0.52, mods: ['swap'] },
    { n: 'Sechs im Dunkeln', pads: 6, from: 2, to: 5, beat: 0.7, mods: ['dark'] },
    { n: 'Verkehrte Welt', pads: 6, from: 3, to: 6, beat: 0.5, mods: ['swap', 'back'] },
    { n: 'Für Elise', tune: 'elise' }] },
  { name: 'Großes Konzert', text: 'Acht Knöpfe und alles auf einmal.', levels: [
    { n: 'Acht Knöpfe', pads: 8, from: 5, to: 9, beat: 0.42 },
    { n: 'Umzug mit Griffen', pads: 6, from: 4, to: 7, beat: 0.52, mods: ['swap', 'pair'] },
    { n: 'Rückwärts im Dunkeln', pads: 4, from: 3, to: 5, beat: 0.62, mods: ['dark', 'back'] },
    { n: 'Stiller Takt', pads: 6, from: 4, to: 7, beat: 0.36, mods: ['mute', 'beat'] },
    { n: 'Alles durcheinander', pads: 8, from: 5, to: 8, beat: 0.42, fresh: true, wild: true },
    { n: 'Eine kleine Nachtmusik', tune: 'nacht' }] },
];
export const LEVELS = CHAPTERS.flatMap((c) => c.levels);

export const MODS = {
  back: { name: 'Rückwärts', text: 'Spiel die Folge von hinten nach vorn', icon: 'links' },
  pair: { name: 'Zwei zugleich', text: 'Drück beide Knöpfe, die zusammen leuchten', icon: 'hand' },
  beat: { name: 'Im Takt', text: 'Halte auch die langen und kurzen Abstände ein', icon: 'uhr' },
  swap: { name: 'Platztausch', text: 'Gleich wechseln die Knöpfe den Platz. Merk dir Farbe und Zeichen', icon: 'tausch' },
  mute: { name: 'Nur Licht', text: 'Diesmal ohne Ton', icon: 'auge' },
  dark: { name: 'Nur Ton', text: 'Die Knöpfe leuchten nicht. Hör auf die Höhe', icon: 'ohr' },
};

/** Adds steps to a sequence: singable, no button more than twice in a row. */
export function extend(seq, count, { pads, mods = [], only = 0 }, rnd) {
  const out = [...seq];
  while (out.length < count) {
    const last = out.at(-1)?.p[0] ?? Math.floor(rnd() * pads);
    let p;
    do {
      p = rnd() < 0.55 ? last + (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 2)) : Math.floor(rnd() * pads);
    } while (p < 0 || p >= pads || (p === last && (out.at(-2)?.p[0] === last || rnd() < 0.6)));
    if (only) p = only;
    const step = { p: [p], d: 1 };
    if (mods.includes('pair') && (rnd() < 0.45 || (out.length === count - 1 && !out.some((s) => s.p.length > 1)))) {
      let q;
      do q = Math.floor(rnd() * pads); while (Math.abs(q - p) < (pads > 4 ? 2 : 1));
      step.p.push(q);
    }
    if (mods.includes('beat')) step.d = [1, 1, 2, 2, 3][Math.floor(rnd() * 5)];
    out.push(step);
  }
  // A rhythm needs at least one long and one short count.
  if (mods.includes('beat') && out.length > 2 && new Set(out.slice(0, -1).map((s) => s.d)).size === 1) out[1] = { ...out[1], d: out[0].d === 1 ? 2 : 1 };
  return out;
}

/** Did the presses keep the rhythm? The player may choose the tempo. Returns the indices of presses that came too early or too late. */
export function judgeBeat(times, lengths) {
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  const want = lengths.slice(0, gaps.length);
  const unit = gaps.reduce((s, v) => s + v, 0) / Math.max(0.01, want.reduce((s, v) => s + v, 0));
  return gaps.map((g, i) => {
    const plan = want[i] * unit;
    return Math.abs(g - plan) < 0.055 || (g / plan > 0.72 && g / plan < 1.38) ? -1 : i + 1;
  }).filter((i) => i > 0);
}
