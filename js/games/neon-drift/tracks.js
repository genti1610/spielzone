// Neon Drift: the 15 hand-built tracks. Syntax: see parseTrack in track.js.
// traffic = vehicles per kilometre on "Sportlich". Medal times (seconds, gold per level) come from the bot runs in TIMES.

export const LEVELS = [
  { id: 'leicht', name: 'Gemütlich', hint: 'Langsamer, Lenkhilfe', speed: 40, assist: 0.6, traffic: 0.55 },
  { id: 'normal', name: 'Sportlich', hint: 'Volles Tempo', speed: 46, assist: 0.25, traffic: 1 },
  { id: 'schwer', name: 'Profi', hint: 'Sehr schnell, dichter Verkehr', speed: 53, assist: 0, traffic: 1.45 },
];

export const REGIONS = {
  coast: { name: 'Küstenstraße', grip: 1, response: 9 },
  canyon: { name: 'Wüstencanyon', grip: 0.95, response: 7.5 },
  town: { name: 'Altstadt bei Nacht', grip: 0.97, response: 9 },
  snow: { name: 'Schneepass', grip: 0.85, response: 4.4 },
  fair: { name: 'Hafen und Rummel', grip: 1, response: 9 },
};
export const REGION_ORDER = ['coast', 'canyon', 'town', 'snow', 'fair'];

export const TRACKS = [
  { id: 'promenade', name: 'Strand­promenade', region: 'coast', traffic: 0,
    road: 'S150 R50:95 S70 L60:80 S90! R40:90+4 L45:80 S100-4 R80:62 S70 L70:66 S110! L35:90 R60:70 S90 R45:80 L80:60 S80 R60:75 L75:70 S100! R85:64 L50:85 S60 L70:62 R95:60 S160' },
  { id: 'leuchtturm', name: 'Leuchtturm­kurven', region: 'coast', traffic: 4,
    road: 'S120 L70:70+5 R75:62 S60 L60:60 R90:52-5 S110! L45:75 S40 [L85:38 R170:38 L85:38]> S80 R50:70 L95:50+4 S70 R65:58 L40:80-4 S90! R70:55 S60 R85:52 S40 L110:50 R60:62 S100! R55:66 L90:54 S50 R70:56 S130' },
  { id: 'steilkueste', name: 'Steilküste', region: 'coast', traffic: 6,
    road: 'S110 R95:50+7 S30 L110:46+6 S50 R70:50 L60:48 S90!-5 R120:42-8 S40 L95:44 R60:55 S60 L75:42+5 R85:42 S100! L50:60 R45:60-5 L100:40 S50 R110:42+7 L60:50 S80! R65:46 L105:42-7 S40 R85:44 L50:58 R60:48 S70! L70:46 S140' },
  { id: 'rinne', name: 'Rote Rinne', region: 'canyon', traffic: 5,
    road: 'S120 R60:60 L60:55 R60:55 L60:50 S80! R80:52+5 S50 [R85:38 L170:38 R85:38]< S70 L70:54-5 R45:70 S90! L85:48 S40 R95:46 S50 L65:50 R70:46 L75:44 S90! R55:56 S30 L100:42+6 R110:42-6 S60 L60:50 R50:60 S140' },
  { id: 'klapper', name: 'Klapper­schlange', region: 'canyon', traffic: 7,
    road: 'S100 L45:44 R85:42 L85:40 R85:40 L85:42 R45:44 S100! L70:50+6 R60:48 S30 R70:44 L110:40 S70 L60:42-6 R100:40 L55:46 S90! R75:40 L70:40 S30 R90:38 L90:38 R90:38 L90:38 S80! R50:46 S40 L115:38+5 R70:44 L60:42 R85:40-5 S130' },
  { id: 'geister', name: 'Geister­schlucht', region: 'canyon', traffic: 9,
    road: 'S100 R110:40+8 S30 L90:38 R50:44 S80! [L88:37 R176:37 L88:37]> S60 L120:38-8 S40 R75:40 L45:44 R80:38 S70! L95:36 S30 R90:36+4 L60:40 S80 R55:42 L70:38-4 S40 R100:37 L110:36 S70! R60:42 [L87:36 R174:36 L87:36]> S50 L80:38+6 R95:36-6 S40 L65:38 S130' },
  { id: 'markt', name: 'Marktgasse', region: 'town', traffic: 8,
    road: 'S110 R90:40 S60 L90:38 S50 R90:38 S70! L90:38 S40 L70:42 R80:40 S60 R70:38 S50 L90:36 S70! R50:48 L60:44 S60 L55:40 R80:38 S40 L90:36 S40 R90:36 S40 L90:36 R60:42 S80! R75:36 L80:36 S50 R90:35 L65:38 S130' },
  { id: 'laternen', name: 'Laternenweg', region: 'town', traffic: 10,
    road: 'S100 L90:36+5 S40 R95:36 S30 R60:42 L100:36 S60 [L86:36 R172:36 L86:36]> S60 R85:36-5 S40 L75:38 S70! R80:34 L70:36 R70:36 S50 L90:35 S40 R60:38 S30 R110:34 L75:36 S70! L60:38 R90:34 S30 L105:34+4 R70:36-4 S50 R55:40 L80:35 S130' },
  { id: 'domberg', name: 'Domberg', region: 'town', traffic: 12,
    road: 'S90 R90:36+7 S30 L100:34+7 S30 R110:34+6 S40 L90:34 S60! R70:36 L95:34-6 S30 L50:40 R120:33-8 S40 L80:34 R60:36 L60:36-6 S70! R85:34 S30 L95:33 R55:38 S30 R100:33 L105:33 S60! R60:36 L70:34+5 R110:32-5 S40 L95:33 R75:34 S50! L60:36 R65:34 S120' },
  { id: 'schnee', name: 'Erster Schnee', region: 'snow', traffic: 5,
    road: 'S120 L50:72 R70:60+5 S50 L75:56 S80! R60:58 L85:52 S40 R80:52-5 S60 [R84:40 L168:40 R84:40]< S70 L55:58 R90:50 S80! L60:55 S50 R75:52 L105:50 S80! R65:54 S40 L70:52+4 R95:48-4 S60 L60:56 S130' },
  { id: 'kehren', name: 'Gletscher­kehren', region: 'snow', traffic: 7,
    road: 'S100 R110:44+8 S40 L125:42+8 S40 R120:42+6 S50 L95:44 S80! L45:56 R70:48-6 S30 L110:42-8 S40 R125:41-8 S40 L80:46 R60:50 S70! L85:44 S40 R125:41+8 S40 L125:41+8 S40 R115:42 S70! L70:46 R60:48-8 L105:42-8 S50 R80:44 S130' },
  { id: 'lawine', name: 'Lawinengasse', region: 'snow', traffic: 9,
    road: 'S90 L80:44-6 R90:42-6 L90:41-6 R85:42-5 S70! L60:46 [R86:38 L172:38 R86:38]< S60 R75:42-6 S30 L105:40 R60:44 S80! R90:40-5 L100:39 S30 R70:42 L55:46 R80:40-6 S40 L95:40-4 R95:39-4 L95:39 S70! R60:44 L65:42 R110:38 S40 [L86:38 R172:38 L86:38]> S50 L75:40 S130' },
  { id: 'container', name: 'Containerhof', region: 'fair', traffic: 12,
    road: 'S100 R90:36 S50 L90:35 L60:38 S50! R100:35 S30 R60:36 L110:34 S60 [L86:36 R172:36 L86:36]> S50 R75:35 L85:34 S70! R95:33 S30 L70:36 R70:34 L80:34 S40 R95:33 S30 L95:33 S30 R95:33 L60:36 S70! L75:34 R110:32 S40 L85:33 R60:36 L70:34 S130' },
  { id: 'riesenrad', name: 'Rund ums Riesenrad', region: 'fair', traffic: 14,
    road: 'S90 L100:34+4 R120:33 S40 L85:34 R60:35 L75:33 S70! R90:33-4 S30 L120:32 S50 R80:33 [R85:35 L170:35 R85:35]< S50 L65:34 R95:32 S60! L70:33 R70:33 L105:32 S30 R80:33 S40 L110:32+5 R95:32 L70:33 S60! R100:31-5 L115:31 S40 R70:33 L60:34 R85:32 S50! L80:32 S130' },
  { id: 'finale', name: 'Feuerwerks­finale', region: 'fair', traffic: 16,
    road: 'S90 R70:34 L95:32 R95:32 L70:34 S60! R120:31+7 S30 L125:31+6 S50 [L87:34 R174:34 L87:34]> S40 R80:32-6 L60:34 S50! L90:31-7 R110:31 S30 R50:36 L115:31 R85:32 S60! L70:32 R75:31 L75:31 R60:33 S30 R115:30+5 L105:31 R70:32 S50! [R86:34 L172:34 R86:34]< S40 L95:31-5 R100:30 L65:32 S60! R80:31 L90:30 R60:32 S140' },
];

// Gold in seconds per track: [Gemütlich, Sportlich, Profi]
const GOLD = {
  promenade: [66.3, 57.6, 51.4],
  leuchtturm: [66.9, 59.5, 49.3],
  steilkueste: [62.2, 53.3, 46.8],
  rinne: [63.6, 54.7, 45.4],
  klapper: [60.7, 51.5, 47.3],
  geister: [66, 55.7, 49.4],
  markt: [58, 51.1, 45.3],
  laternen: [58.1, 51.6, 43.9],
  domberg: [55.5, 51.3, 45.6],
  schnee: [69.7, 56, 47.8],
  kehren: [67, 57.2, 50.9],
  lawine: [74.4, 61.5, 53.6],
  container: [59.9, 54.7, 47.7],
  riesenrad: [63.5, 56.8, 52.6],
  finale: [72.6, 64.4, 58.6],
};
export function medalTimes(index, level) {
  const gold = GOLD[TRACKS[index].id]?.[level] ?? 42;
  return { gold, silver: Math.round(gold * 10.9) / 10, bronze: Math.round(gold * 12.4) / 10 };
}
