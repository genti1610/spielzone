// What comes in which night, and what one can pick in the morning.
// Script: kind + number + pattern, separated by blanks.   _ waits until the sky is clear
// kinds: b Brocken, f Flitzer, d Dicker, s Schnuppe, m Motte, z Zwilling, p Papierflieger, w Wecker, k Wolke, l Lämmchen, ! boss
// patterns: ( sweeps round the moon   | from opposite sides   < all from one side   nothing: anywhere
export const NIGHTS = [
  { n: 'Gute Nacht', gap: 1.25, s: 'b4 _ b4 b3( _ b5' },
  { n: 'Sternschnuppen', gap: 1.15, s: 'b3 s2 _ s4 b4( _ s3 b4', neu: 's' },
  { n: 'Eilpost', gap: 1.1, s: 'b4 f2 _ b3< f3 _ s3 f3 b4(', neu: 'f' },
  { n: 'Schäfchen zählen', gap: 1.05, s: 'l1 b4 l1 _ s3 l1 b4| _ l2 f3 b5(', neu: 'l' },
  { n: 'Der Hahn', gap: 1.1, s: 'b4 f2 _ !hahn', boss: 1 },
  { n: 'Schwere Brocken', gap: 1.05, s: 'd1 b3 _ d2 s3 _ b4( d2 f3', neu: 'd' },
  { n: 'Motten am Licht', gap: 1, s: 'm2 b4 _ m3 s3 _ l1 b4| m3 f2', neu: 'm' },
  { n: 'Doppelpack', gap: 1, s: 'z2 b3 _ z3 f3 _ d1 z3 b5(', neu: 'z' },
  { n: 'Papierflieger', gap: 0.95, s: 'p1 b3 _ p2 s3 l1 _ m2 p2 b5|', neu: 'p' },
  { n: 'Die Kuckucksuhr', gap: 1, s: 'z2 b4 _ !uhr', boss: 1 },
  { n: 'Weckerklingeln', gap: 0.95, s: 'w1 b4 _ w1 s4 f2 _ l1 w2 b5(', neu: 'w' },
  { n: 'Wolkenbruch', gap: 0.9, s: 'k1 b5 _ k2 f4 s3 _ k2 z3 b6|', neu: 'k' },
  { n: 'Luftpost', gap: 0.9, s: 'p2 f4< _ p2 d2 l1 _ p3 b6( f4|' },
  { n: 'Mottenball', gap: 0.85, s: 'm4 b4 _ m4 s4 l1 _ w1 m5 f4' },
  { n: 'Der Drachen', gap: 0.95, s: 'f4 z2 _ !drache', boss: 1 },
  { n: 'Steinschlag', gap: 0.8, s: 'd3 b6( _ d3 z3 _ b8( d3 l1 f4|' },
  { n: 'Karussell', gap: 0.8, s: 's6( s4 _ p2 s6( _ m3 s8( l1' },
  { n: 'Großalarm', gap: 0.8, s: 'w2 f4 _ w2 z3 p1 _ w3 b8( f5|' },
  { n: 'Kurz vor Morgen', gap: 0.72, s: 'k1 d2 f5 _ m4 s5 z3 _ p3 w2 b8( f6|' },
  { n: 'Frau Sonne', gap: 0.9, s: 'b6( f4 l1 _ !sonne', boss: 1 },
];
export const CHAPTERS = [['Abend', 0], ['Mitternacht', 5], ['Tiefe Nacht', 10], ['Morgengrauen', 15]];

export const KINDS = {
  b: { n: 'Brocken', r: 0.36, v: 1.9, hp: 1, pts: 10 },
  f: { n: 'Flitzer', r: 0.26, v: 3.7, hp: 1, pts: 15, tip: 'Flitzer sind doppelt so schnell' },
  s: { n: 'Schnuppe', r: 0.32, v: 1.55, hp: 1, pts: 15, w: 0.62, tip: 'Schnuppen fliegen im Bogen' },
  d: { n: 'Dicker', r: 0.62, v: 1.35, hp: 3, pts: 30, tip: 'Dicke Brocken brauchen drei Stöße' },
  m: { n: 'Motte', r: 0.33, v: 1.9, hp: 1, pts: 20, tip: 'Motten kreisen und suchen die Lücke' },
  z: { n: 'Zwilling', r: 0.42, v: 1.75, hp: 1, pts: 15, tip: 'Zwillinge zerfallen und kommen wieder' },
  y: { n: 'Hälfte', r: 0.25, v: 2.1, hp: 1, pts: 10 },
  p: { n: 'Papierflieger', r: 0.42, v: 2.5, hp: 1, pts: 40, tip: 'Flieger werfen Tinte ab. Triff sie mit einem Abpraller' },
  i: { n: 'Tinte', r: 0.24, v: 2, hp: 1, pts: 10 },
  w: { n: 'Wecker', r: 0.46, v: 1.5, hp: 2, pts: 35, dmg: 2, tip: 'Wecker hüpfen und tun doppelt weh' },
  k: { n: 'Wolke', r: 0.95, v: 0.55, hp: 2, pts: 20, tip: 'Wolken verdecken die Sicht. Abpraller vertreiben sie' },
  l: { n: 'Lämmchen', r: 0.4, v: 1.5, hp: 1, pts: 50, tip: 'Lämmchen durchlassen! Sie trösten den Mond' },
  c: { n: 'Kuckuck', r: 0.3, v: 3.1, hp: 1, pts: 15 },
};

export const UPS = {
  breit: { n: 'Großer Schild', t: 'Der Schild wird 18 % breiter', max: 3 },
  wucht: { n: 'Schwungvoll', t: 'Abpraller richten 1 Schaden mehr an', max: 2 },
  mitte: { n: 'Gutes Auge', t: 'Die perfekte Mitte wird anderthalbmal so groß', max: 2 },
  drei: { n: 'Streuschuss', t: 'Perfekte Abpraller teilen sich in drei', max: 1 },
  sucher: { n: 'Zielfaden', t: 'Abpraller drehen zum nächsten Angreifer', max: 1 },
  pfanne: { n: 'Bratpfanne', t: 'Dein Schild stößt doppelt so fest zu', max: 1 },
  bruder: { n: 'Kleiner Bruder', t: 'Ein kleiner Helfer schützt die Rückseite', max: 2 },
  stern: { n: 'Fadenstern', t: 'Ein Stern schießt alle 5 Sekunden mit', max: 3 },
  traum: { n: 'Tiefer Schlaf', t: 'Die Traumwelle lädt 35 % schneller', max: 2 },
  welle: { n: 'Süße Träume', t: 'Jede Traumwelle heilt 1 Schlaf', max: 1 },
  decke: { n: 'Warme Decke', t: 'Der erste Treffer jeder Nacht zählt nicht', max: 2 },
  honig: { n: 'Honigmond', t: 'Angreifer werden nah am Mond langsamer', max: 2 },
  kakao: { n: 'Heißer Kakao', t: '1 Schlaf mehr für den Mond', max: 3 },
  hirte: { n: 'Hirtenflöte', t: 'Jede Nacht kommen zwei Lämmchen mehr', max: 1 },
};
export const DIFFS = {
  leicht: { name: 'Leicht', hp: 7, v: 0.84, turn: 5, text: 'Der Mond verträgt 7 Treffer' },
  normal: { name: 'Normal', hp: 5, v: 1, turn: 6.2, text: 'Der Mond verträgt 5 Treffer' },
  schwer: { name: 'Schwer', hp: 3, v: 1.17, turn: 7.6, text: 'Schneller, nur 3 Treffer' },
};
