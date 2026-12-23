// Player names for the bots, the way people really call themselves in open arenas.
const NAMES = `Lukas|mira_07|NoahK|Jannis|xaver|Tomasz|LeaMarie|Finn_HH|oguz34|Baran|Melli|kaan.b|Timo|Sercan|Jule|Rafa|niklas_w|Elif|Matteo|Aylin|Dario
|Sofia|Henrik|Ole|Yusuf|Mats|paul2009|Emre|Vali|Arber|Dren|Luan|Ilir|Besa|Nora|Kiki|Luca_B|Marlon|Theo|Janne|Pelle|Bosse|Malik|Samir|Amira|Leyla
|Zoe|Clemens|Jakub|Ania|Kasia|Piotr|Marek|Olek|Milan|Vuk|Stefan99|Ivana|Nikola|Mateja|Dejan|Andrej|Sasha|Mischa|Lev|Dima|Katya|Yuki|Haru|Ren|Minho|Jisoo
|An Nguyen|Linh|Diego|Camila|Mateus|Joao|Thiago|Rui|Ines|Pablo|Nuria|Iker|Marta|Enzo|Chloe|Hugo|Louis|Manon|Giulia|Marco|Pietro|Chiara|Sven|Astrid|Lasse
|Mikkel|Freja|Aino|Eero|Tess|Bram|Daan|Femke|Sam|Alex|Robin|Kim|Chris|Toni|Nico|Mo|Jay|Max P|Ben|Tom|Ella|Ruby|Owen|Callum|Maya|Isla|Zane|Tyler|Jordan
|nightowl|kaffee|montag|TurboToni|einfach_ich|lag|afk gleich|nur kurz|noob4life|ostkreuz|Pfand|Kiosk|zugluft|Feierabend|bus verpasst|404|hallo|Nummer 9|wer fragt
|no mercy|quiet one|last try|second place|slowmo|brb|gg|one more|sunday|hazel|north|raven|onyx|vega|echo|koda|atlas|juno|orbit7|pixelpaul|w4rp|kr4k3n
|frostbyte|Delta|Nova|Mirage|Cobra|Rook|Vandal|Saber|Drift|Rogue|Falke|Luchs|Habicht|Kojote|Marder|Rabe|Storm|Grim|Vex|Kaz|Zed|Ash|Onur|Defne|Cem|Deniz`.replace(/\n/g, '').split('|');

/** Hands out names nobody else is using. */
export function namePool(rand) {
  const free = NAMES.slice();
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  let i = 0;
  return (taken) => {
    for (let k = 0; k < free.length; k++) {
      const n = free[i++ % free.length];
      if (!taken(n)) return n;
    }
    return 'Gast';
  };
}
