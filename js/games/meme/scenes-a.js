// Caption Clash: picture templates, part 1 (office, shared flat, sport).
// [id, German title, English title, side for a one-line caption, text fields, draw]
import { C, INK, SKIN, mix } from './draw.js';
import { TOP, BOTTOM, cap, say, tag } from './fields.js';

export const scenesA = (k, p) => {
  const { person, head, room, sky, shape, line, rect, ell, poly, flat, at, dots, drop, eye, hand, clipped, g } = k;
  const S = SKIN;

  const chair = (x, y, c = C.dark) => { rect(x - 46, y - 150, 92, 120, c, { r: 18 }); rect(x - 52, y - 24, 104, 20, c, { r: 8 }); line(`M${x},${y - 4}V${y + 56}M${x - 40},${y + 74}L${x},${y + 52}L${x + 40},${y + 74}`, 9); };

  return [
    ['call', 'Videokonferenz', 'Video call', 't', [TOP], () => {
      g.fillStyle = C.night; g.fillRect(-50, -50, 900, 700);
      const T = (i, c, fn) => p.tile(18 + (i % 3) * 258, 118 + Math.floor(i / 3) * 238, 246, 226, c, fn);
      T(0, C.ochre, () => head({ y: 150, s: 2.3, form: 'round', hair: 'bald', hairC: C.wood, eyes: 'open', py: -1, raise: 0.6 }));
      T(1, C.stone, () => { flat('M-130,-120L130,-120L60,20H-60Z', C.paper, 0.6); p.bulb(10, -40, true, 90); at(-60, 128, 1.5, 0.2, () => head({ hair: 'curls', hairC: C.dark, skin: S[2], y: 20 })); });
      T(2, C.pine, () => at(0, 60, 1.75, 0, () => p.catHead(C.ochre, { kind: 'dead' })));
      T(3, C.mauve, () => { shape('M-90,130C-90,70 -50,66 0,66C50,66 90,70 90,130Z', C.mustard); head({ y: 8, s: 1.45, hair: 'pony', hairC: C.brick, eyes: 'wide', mouth: 'grin', raise: 1 }); });
      T(4, C.steel, () => { shape('M-90,130C-90,70 -50,66 0,66C50,66 90,70 90,130Z', C.dark); head({ y: 6, s: 1.45, hair: 'side', hairC: C.dark, skin: S[1], eyes: ['shut', 'half'], mouth: 'talk', mx: -8, tilt: 0.12 }); for (const [x, y, w] of [[-60, -40, 40], [-10, 10, 60], [-90, 40, 34], [40, -70, 40]]) { g.save(); g.globalAlpha = 0.6; g.fillStyle = mix(C.steel, C.paper, 0.3); g.fillRect(x, y, w, 14); g.restore(); } });
      T(5, INK, () => { ell(0, -6, 46, 46, C.dark, { line: 4 }); shape('M-11,-34H11V-2Q0,10 -11,-2Z', C.paper, { line: 3, shade: false }); line('M-20,-8Q-18,16 0,16T20,-8M0,16V28', 5, C.paper); line('M-34,-38L34,28', 8, C.rust); });
    }],
    ['altar', 'Druckeraltar', 'Printer altar', 't', [TOP], () => {
      room(C.plum, C.dark, 470, { light: 540 });
      p.burst(560, 270, 130, 210, 18, C.mustard, 7);
      p.counter(440, 372, 240, 130, C.brick);
      rect(462, 256, 196, 118, C.stone, { r: 10 }); rect(490, 190, 140, 70, C.paper, { r: 2 }); rect(480, 318, 160, 16, INK, { line: 0, shade: false }); ell(634, 282, 7, 7, C.rust, { line: 3, shade: false });
      line('M500,284h60', 5, C.grey);
      for (const [x, y, s] of [[400, 500, 1], [700, 500, 1.2], [742, 520, 0.8]]) { rect(x - 11, y - 60 * s, 22, 60 * s, C.paper); shape(`M${x},${y - 60 * s - 34}q14,20 0,28q-14,-8 0,-28Z`, C.mustard, { line: 3.4, shade: false }); }
      person({ x: 240, y: 446, s: 1.1, wear: 'shirt', top: C.sky, tie: true, pants: C.night, lean: 0.12, legL: [-92, 92, -1], legR: [-70, 98, -1], armL: [96, -110], armR: [102, -104], handL: 'flat', handR: 'flat', angL: -1.2, angR: -1.2, face: { form: 'long', hair: 'side', hairC: C.wood, eyes: 'shut', brow: 1, raise: 1, mouth: 'wavy', look: 0.7 } });
    }],
    ['chart', 'Kurve läuft aus', 'Leaking chart', 'b', [BOTTOM], () => {
      room(C.petrol, C.dark, 470);
      rect(60, 40, 520, 270, C.paper, { r: 4 }); line('M100,70V276H540', 6); line('M112,96L180,120L230,104L300,170L350,160L420,236L470,310V380', 13, C.rust); for (const [x, y] of [[470, 408], [462, 436]]) ell(x, y, 7, 10, C.rust, { line: 0, shade: false });
      shape('M420,470H524L510,570H434Z', C.steel); ell(472, 470, 52, 12, C.rust, { line: 5, shade: false }); line('M424,474Q472,400 520,474', 4);
      person({ x: 668, y: 410, s: 1.08, wear: 'vest', tie: false, top: C.olive, pants: C.night, armL: [-88, -90, 1], armR: [40, -52], handL: 'grip', handR: 'grip', face: { form: 'square', hair: 'cap', hairC: C.rust, eyes: 'dead', mouth: 'flat', look: -0.7, bags: 1, tash: 1 }, overL: (x, y) => { line(`M${x + 2},${y - 70}L${x - 10},${y + 210}`, 13); line(`M${x + 2},${y - 70}L${x - 10},${y + 210}`, 6, C.ochre); for (let i = -3; i < 4; i++) line(`M${x - 10},${y + 206}q${i * 6},14 ${i * 11},34`, 8, C.paper); } });
    }],
    ['boss', 'Augenhöhe', 'At eye level', 't', [say(440, 34, 330, 120, 330, 170), say(470, 262, 300, 96, 610, 412)], () => {
      room(C.brick, C.dark, 510, { light: 260 });
      line('M262,300V530M200,560L262,524L324,560', 16); line('M262,300V530', 7, C.grey);
      shape('M170,60C170,20 354,20 354,60L340,280H184Z', C.night); p.desk(90, 326, 340, C.wood, 220);
      person({ x: 262, y: 312, s: 0.95, legs: false, wear: 'suit', top: C.dark, belly: 14, armL: [-60, 12], armR: [66, 10], face: { form: 'pear', hair: 'bald', hairC: C.grey, skin: S[0], eyes: 'half', px: 0.8, py: 0.9, mouth: 'smirk', look: 0.6, down: 0.6 } });
      rect(560, 548, 90, 16, C.sand); line('M576,560V600M634,560V600', 8); rect(486, 500, 74, 12, C.sand); line('M496,512V600M550,512V600', 6); p.laptop(522, 498, 0.5);
      person({ x: 606, y: 546, s: 0.5, wear: 'shirt', top: C.sky, legL: [-46, 88, 1], legR: [28, 92, -1], armL: [-70, -56], armR: [-52, -50], face: { hair: 'spiky', hairC: C.ochre, eyes: 'wide', py: -1, brow: 1, raise: 0.8, mouth: 'wavy', look: -0.7, sweat: 2 } });
    }],
    ['buried', 'Posteingang', 'Inbox', 't', [TOP], () => {
      room(C.olive, C.wood, 480);
      head({ x: 390, y: 300, s: 1.9, form: 'long', hair: 'spiky', hairC: C.dark, eyes: 'dead', bags: 1, brow: 0.6, mouth: 'flat' });
      const sh = [[150, 560, -0.2], [260, 520, 0.3], [90, 500, 0.5], [330, 560, -0.5], [470, 540, 0.2], [560, 500, -0.3], [650, 560, 0.4], [710, 490, -0.6], [400, 500, 1.4], [220, 440, -0.8], [540, 430, 0.7], [320, 440, 0.1], [450, 450, -0.2], [620, 440, 1.1], [150, 410, 1.2], [40, 570, 0.1], [770, 570, 0.2], [280, 392, -0.3], [510, 396, 0.4], [390, 420, -0.05]];
      sh.sort((a, b) => a[1] - b[1]).forEach(([x, y, r], i) => p.sheet(x, y + 10, 1.35, r, i % 5 === 2 ? C.sand : C.paper));
      k.limb([620, 520], [664, 330], 130, 110, 1, [26, 22, 17], [C.sky, C.sky]); at(664, 322, 1.4, -1.5, () => hand([0, 0], 0, 'grip', S[0])); p.mug(676, 330, C.rust, 1.25);
    }],
    ['wilt', 'Büropflanze', 'Office plant', 't', [tag(80, 40, 270, 66, -0.04), tag(460, 40, 270, 66, 0.03)], () => {
      room(C.teal, C.pine, 470);
      p.plant(220, 520, 1.9, true);
      person({ x: 560, y: 392, s: 1.06, wear: 'shirt', top: C.stone, tieC: C.ochre, tie: true, lean: 0.5, pants: C.wood, legL: [-24, 178, 1], legR: [22, 180, 1], armL: [72, 34], armR: [112, 26], hx: 4, hy: 22, face: { hair: 'bald', hairC: C.ochre, form: 'long', eyes: 'dead', mouth: 'frown', down: 1, look: 0.3, tilt: 0.5, bags: 1 } });
    }],
    ['sprint', 'Kurz vor fünf', 'Almost five', 'b', [BOTTOM], () => {
      room(C.steel, C.dark, 430, { light: 560 });
      p.clockFace(400, 100, 62, 4, 59);
      p.door(610, 130, 140, 300, C.brick); line('M560,430L520,480', 5, C.paper);
      const run = (x, y, c, face, s) => person({ x, y, s, lean: 1.05, wear: 'suit', top: c, pants: mix(c, INK, 0.3), legL: [-110, 62, 1], legR: [6, 74, -1], armL: [82, 76], armR: [118, 72], handL: 'flat', handR: 'flat', angL: 0.6, angR: 0.6, hy: 6, hx: 0, face: { ...face, tilt: -0.8, look: 0.8 } });
      run(150, 366, C.plum, { hair: 'bob', hairC: C.ochre, eyes: 'squint', brow: -0.6, mouth: 'teeth' }, 0.92);
      run(330, 410, C.night, { hair: 'short', skin: S[2], eyes: 'squint', brow: -1, mouth: 'flat', sweat: 1 }, 1);
      poly([[36, 440], [70, 400], [80, 440]], C.mustard); poly([[216, 492], [252, 448], [262, 492]], C.mustard);
    }],
    ['lunchsafe', 'Bürokühlschrank', 'Office fridge', 't', [TOP], () => {
      room(C.dark, INK, 540, { light: 400 });
      rect(170, 126, 460, 470, C.stone, { r: 16 }); rect(196, 150, 408, 420, C.sky, { shade: false }); flat('M196,150H604L540,570H260Z', C.paper, 0.35);
      rect(196, 300, 408, 12, C.paper); rect(196, 470, 408, 12, C.paper);
      p.bottle(236, 300, C.pine, 0.95); rect(272, 256, 60, 44, C.mustard); p.bottle(570, 300, C.brick, 0.8); ell(400, 282, 26, 18, C.olive); rect(222, 420, 70, 50, C.rose); rect(224, 520, 90, 50, C.stone); ell(560, 544, 30, 24, C.rust);
      rect(330, 372, 200, 98, C.rust, { r: 8 }); rect(330, 372, 200, 24, mix(C.rust, C.paper, 0.2), { r: 6 });
      line('M322,384L540,460M322,460L540,384M430,362V480', 15); line('M322,384L540,460M322,460L540,384M430,362V480', 7, C.grey);
      line('M412,418V398a18,18 0 0 1 36,0V418', 14); line('M412,418V398a18,18 0 0 1 36,0V418', 6, C.stone); rect(400, 416, 60, 48, C.mustard, { r: 6 }); ell(430, 436, 7, 7, INK, { line: 0, shade: false }); line('M430,438V450', 5);
      at(690, 470, 1.9, Math.PI + 0.25, () => { k.limb([-140, 0], [6, 0], 70, 70, 0.2, [17, 15, 12], [C.plum, C.plum]); hand([12, 0], 0, 'open', S[1]); });
    }],
    ['topless', 'Homeoffice unten ohne', 'Waist-up professional', 'b', [cap(410, 20, 370, 150)], () => {
      room(C.mauve, C.plum, 470);
      rect(560, 30, 180, 130, C.sand); 
      chair(330, 420, C.dark);
      person({ x: 330, y: 372, s: 1.12, wear: 'suit', top: C.night, pants: C.rose, shorts: true, barefoot: true, legL: [-40, 176, -1], legR: [66, 178, -1], armL: [-10, -30], armR: [110, -46], handR: 'flat', face: { form: 'square', hair: 'side', hairC: C.wood, eyes: 'open', mouth: 'smile', look: 0.6, headset: true, raise: 0.5 } });
      for (const [x, y] of [[300, 420], [330, 440], [372, 416], [392, 446]]) shape(`M${x},${y}c-8,-10 -18,2 0,12c18,-10 8,-22 0,-12Z`, C.rust, { line: 2.6, shade: false });
      rect(440, 330, 330, 20, C.wood); rect(730, 346, 22, 240, mix(C.wood, INK, 0.3)); p.laptop(540, 328, 1.25);
      shape('M196,560C160,556 150,590 190,592H250C276,586 268,556 240,560Z', C.rose); shape('M196,560l-8,-22l14,10l6,-14l8,16', C.rose, { line: 4 });
    }],
    ['balcony', 'Balkon folgt', 'Balcony to follow', 'b', [BOTTOM, say(20, 26, 300, 96, 180, 210)], () => {
      sky(C.sky, C.moss, 520); rect(400, -30, 460, 560, C.sand, { r: 0 }); for (const [x, y] of [[690, 60], [690, 330], [440, 350]]) p.windowBox(x, y, 90, 110, C.steel, { frame: C.paper });
      rect(470, 80, 130, 200, C.dark); rect(484, 94, 102, 186, C.mustard, { shade: false }); at(470, 80, 1, 0, () => shape('M0,0L-74,22V214L0,200Z', C.brick)); line('M500,284v26M540,284v34M572,284v22', 5, C.stone);
      person({ x: 540, y: 176, s: 0.58, wear: 'robe', top: C.rose, barefoot: true, legL: [-34, 172], legR: [-70, 176], armL: [-60, -70], handL: 'grip', armR: [50, 10], overL: (x, y) => p.mug(x, y + 6, C.rust, 1.1), face: { form: 'round', hair: 'spiky', hairC: C.wood, eyes: 'wide', py: 1, mouth: 'wavy', look: -0.5, raise: 0.8 } });
      person({ x: 160, y: 430, s: 0.98, wear: 'vest', tie: false, top: C.mustard, pants: C.night, armL: [-56, -60], handL: 'thumb', armR: [96, -96], handR: 'grip', face: { form: 'square', hair: 'none', hat: 'helmet', hatC: C.paper, eyes: 'happy', mouth: 'smile', look: 0.4, stubble: 1 }, overR: (x, y) => at(x + 14, y + 6, 1, 0.12, () => { rect(-18, -62, 112, 96, C.steel, { line: 4 }); line('M0,-40H60V10H30V-16H0ZM60,10h20', 4, C.paper); }) });
      line('M300,560h70m-60,20h90', 5, C.pine); for (const [x, y] of [[320, 546], [352, 556], [300, 560]]) rect(x, y, 44, 18, C.rust, { line: 4 });
    }],
    ['award', 'Mitarbeiter des Monats', 'Employee of the month', 'b', [BOTTOM], () => {
      room(C.pine, C.dark, 520, { light: 400 });
      const machine = () => { rect(-34, -46, 68, 92, C.dark, { r: 8, line: 4 }); rect(-26, -38, 52, 24, C.stone, { line: 3 }); ell(16, -26, 5, 5, C.rust, { line: 0 }); rect(-22, -4, 44, 38, INK, { line: 0, shade: false }); shape('M-10,10H10L8,30H-8Z', C.paper, { line: 3, shade: false }); line('M0,-4V6', 5, C.wood); };
      for (let i = 0; i < 6; i++) { const x = 60 + (i % 3) * 170; const y = 40 + Math.floor(i / 3) * 210; p.frame(x, y, 140, 160, [C.sky, C.rose, C.sand][i % 3], machine); rect(x + 30, y + 170, 80, 18, C.mustard, { line: 3.4 }); }
      person({ x: 670, y: 440, s: 1.1, wear: 'shirt', top: C.rose, tieC: C.night, armL: [-60, 20], armR: [60, 20], face: { form: 'long', hair: 'bob', hairC: C.dark, eyes: 'half', mouth: 'frown', look: -0.8, bags: 1, brow: 0.4 } });
    }],
    ['tuba', 'Aufzug mit Tuba', 'Tuba in the lift', 't', [TOP], () => {
      room(C.grey, C.dark, 560, { light: 400 });
      rect(70, 118, 660, 490, C.dark); rect(96, 140, 608, 460, C.ochre, { shade: false }); line('M250,140V600M400,140V600M550,140V600', 3); dots('M96,140H704V230H96Z', 0.15);
      const sq = (x, s, top, face, lean = 0) => person({ x, y: 470, s, wear: 'suit', top, lean, armL: [-34, -40], armR: [34, -40], face });
      sq(150, 0.95, C.night, { hair: 'short', eyes: 'half', px: 1, mouth: 'flat', look: 0.4, form: 'thin' }); sq(640, 0.98, C.brick, { hair: 'bun', hairC: C.grey, eyes: 'open', px: -1, mouth: 'pout', look: -0.6, glasses: 1, skin: S[1] });
      sq(560, 0.88, C.petrol, { hair: 'afro', skin: S[3], eyes: 'shut', mouth: 'flat', raise: 0.6 }); sq(232, 0.86, C.plum, { hair: 'long', hairC: C.ochre, eyes: 'wide', px: 1, mouth: 'wavy', look: 0.3 });
      person({ x: 396, y: 480, s: 1.08, wear: 'tee', top: C.sand, pants: C.wood, belly: 14, armL: [-50, -46], armR: [70, -50], face: { form: 'round', hair: 'bald', hairC: C.brick, tash: 1, eyes: 'happy', mouth: 'smile', raise: 0.6 }, after() {
        shape('M-60,-150C-130,-210 -110,-280 -30,-262C-30,-230 -24,-190 -14,-150Z', C.mustard); ell(-74, -246, 60, 26, mix(C.mustard, INK, 0.45), { rot: -0.45 });
        shape('M-58,-150C-70,-40 -60,20 0,22C66,20 76,-30 60,-86H34C44,-40 34,-10 0,-8C-26,-10 -24,-60 -14,-150Z', C.mustard); line('M-6,-96V-30M12,-96V-30M30,-96V-30', 9); line('M46,-86C80,-120 40,-170 14,-164', 9); line('M46,-86C80,-120 40,-170 14,-164', 3, C.mustard);
        hand([20, -66], -0.6, 'grip', S[0]);
      } });
    }],
    ['pigeonboss', 'Neue Führungskraft', 'New management', 't', [TOP], () => {
      room(C.night, C.dark, 470, { light: 400 });
      p.windowBox(60, 120, 200, 190, C.steel, { frame: C.stone }); 
      shape('M296,470C290,170 330,130 400,130C470,130 510,170 504,470Z', C.brick); 
      at(410, 412, 1.75, 0, () => p.pigeon(C.steel, { tie: true, kind: 'half' }));
      poly([[60, 440], [740, 440], [860, 640], [-60, 640]], C.wood);
      for (const [x, y, r] of [[430, 480, 0.1], [360, 500, -0.2]]) p.sheet(x, y, 0.8, 1.4 + r);
      at(140, 520, 1.15, 0, () => { shape('M-80,140C-76,50 -40,46 0,46C40,46 76,50 80,140Z', C.petrol); head({ hair: 'side', hairC: C.ochre, eyes: 'open', look: 0.9, mouth: 'smile', raise: 0.7, sweat: 1 }); });
      at(664, 516, 1.15, 0, () => { shape('M-80,140C-76,50 -40,46 0,46C40,46 76,50 80,140Z', C.mustard); head({ hair: 'afro', skin: S[3], eyes: 'half', look: -0.9, mouth: 'flat', glasses: 1 }); });
      p.mug(560, 500, C.paper, 1.1);
    }],

    /* ---------- shared flat */
    ['dishes', 'Der Turm', 'The tower', 'b', [BOTTOM], () => {
      room(C.sky, C.petrol, 520, { light: 560 });
      p.counter(430, 440, 330, 200, C.sand); ell(600, 440, 120, 14, C.steel);
      const col = [C.paper, C.rust, C.steel, C.mustard, C.paper, C.teal, C.rose, C.paper, C.ochre, C.steel, C.paper, C.rust];
      for (let i = 0; i < 12; i++) { const x = 590 + Math.sin(i * 0.9) * 16 + i * 5; const y = 430 - i * 31; if (i % 4 === 1) p.bowl(x, y, col[i], 1.1); else if (i % 4 === 3) { rect(x - 48, y - 34, 96, 32, col[i], { r: 4 }); line(`M${x + 48},${y - 26}h46`, 11); } else { ell(x, y - 8, 84 - (i % 3) * 10, 12, col[i]); ell(x + 4, y - 20, 70 - (i % 3) * 8, 11, col[i + 1 < 12 ? i + 1 : 0]); } }
      p.mug(672, 66, C.rust, 1, false);
      person({ x: 300, y: 380, s: 1.1, wear: 'stripe', top: C.brick, armR: [276, -290, -1], handR: 'flat', angR: -0.2, armL: [-62, -30], face: { form: 'thin', hair: 'beanie', hairC: C.mustard, eyes: 'squint', mouth: 'pout', look: 0.9, brow: -0.4, tilt: -0.1, py: -1 }, legL: [-46, 190], legR: [40, 176] });
    }],
    ['midnight', 'Drei Uhr nachts', '3 a.m.', 't', [TOP], () => {
      room(C.night, INK, 520, { light: 640 });
      flat('M470,130L-60,40V640H470Z', C.mustard, 0.22);
      rect(470, 90, 270, 520, C.paper, { r: 14 }); rect(494, 116, 222, 460, '#f3dfa0', { shade: false }); for (const y of [230, 340, 450]) rect(494, y, 222, 9, C.paper, { line: 3.4 });
      ell(604, 318, 24, 18, C.mustard); line('M626,312l10,-4', 5); rect(520, 418, 24, 32, C.rust, { line: 4 });
      person({ x: 240, y: 452, s: 1.16, wear: 'tank', top: C.paper, pants: C.steel, shorts: true, barefoot: true, belly: 20, armL: [-30, -20], armR: [92, -30], handR: 'open', angR: 0.4, face: { form: 'pear', hair: 'spiky', hairC: C.dark, eyes: 'half', look: 0.9, mouth: 'pout', bags: 1, stubble: 1 } });
    }],
    ['lastroll', 'Die letzte Rolle', 'The last roll', 't', [TOP], () => {
      room(C.brick, C.dark, 480, { light: 400 });
      flat('M340,-50H460L560,520H240Z', C.mustard, 0.2);
      p.counter(320, 380, 160, 150, C.paper); shape('M340,280H460V376H340Z', C.paper); ell(400, 280, 60, 20, C.paper); ell(400, 280, 20, 7, C.wood); shape('M460,300V400L440,392V376H452Z', C.paper, { line: 4 });
      for (const x of [220, 580]) { rect(x - 7, 420, 14, 130, C.mustard); ell(x, 414, 13, 13, C.mustard); ell(x, 554, 34, 9, C.mustard); }
      line('M220,430Q400,560 580,430', 15); line('M220,430Q400,560 580,430', 7, C.rust);
      person({ x: 690, y: 420, s: 1.08, wear: 'shirt', top: C.night, tieC: INK, pants: INK, armL: [-20, -30], armR: [24, -28], face: { form: 'square', hair: 'short', shades: 1, mouth: 'flat' } });
      person({ x: 100, y: 430, s: 1, wear: 'robe', top: C.teal, barefoot: true, armR: [70, -60], handR: 'open', armL: [-20, 10], legL: [-10, 176, 1], legR: [30, 178, -1], face: { form: 'long', hair: 'bun', hairC: C.ochre, eyes: 'wide', look: 0.8, mouth: 'wavy', brow: 1, sweat: 1 } });
    }],
    ['wall', 'Dünne Wände', 'Thin walls', 't', [tag(60, 46, 260, 62, -0.03), tag(480, 46, 260, 62, 0.03)], () => {
      g.fillStyle = C.petrol; g.fillRect(-50, -50, 435, 700); g.fillStyle = C.plum; g.fillRect(415, -50, 435, 700); flat('M60,-50H330V650H-20Z', C.paper, 0.1); flat('M500,-50H760V650H560Z', C.paper, 0.1);
      rect(380, -20, 40, 640, C.rust, { shade: false }); line('M380,40H420M380,90H420M380,140H420M380,190H420M380,240H420M380,290H420M380,340H420M380,390H420M380,440H420M380,490H420M380,540H420M400,40V90M400,140V190M400,240V290M400,340V390M400,440V490', 3.4);
      rect(-50, 566, 430, 80, C.dark); rect(420, 566, 430, 80, C.dark);
      person({ x: 230, y: 384, s: 1.12, wear: 'robe', top: C.mustard, lean: 0.2, armR: [98, -186], handR: 'flat', angR: 1.2, armL: [-40, -20], face: { form: 'thin', hair: 'bun', hairC: C.grey, look: 0.5, eyes: 'squint', px: 0.9, mouth: 'pout', brow: -0.5, glasses: 1, nose: 'hook' }, legL: [-40, 160], legR: [40, 160], barefoot: true });
      at(362, 178, 1, 1.57, () => p.glass(0, 24, C.sky, 0.9));
      person({ x: 572, y: 384, s: 1.12, wear: 'hoodie', top: C.olive, lean: -0.2, armL: [-98, -186], handL: 'flat', angL: 1.9, armR: [40, -20], face: { form: 'round', hair: 'curls', hairC: C.dark, skin: S[2], look: -0.5, eyes: 'squint', px: -0.9, mouth: 'smirk', raise: 0.5 }, legL: [-40, 160], legR: [40, 160] });
      at(438, 178, 1, -1.57, () => p.glass(0, 24, C.sky, 0.9));
    }],
    ['shelf', 'Fast fertig', 'Almost done', 't', [TOP], () => {
      room(C.sand, C.wood, 470, { light: 260 });
      at(560, 500, 1, 0.13, () => { rect(-120, -370, 220, 360, C.paper); rect(-104, -354, 188, 328, C.stone, { shade: false, line: 4 }); at(0, -240, 1, -0.2, () => rect(-108, 0, 210, 13, C.paper)); at(0, -130, 1, 0.12, () => rect(-100, 0, 196, 13, C.paper)); at(108, -200, 1, 0.35, () => { rect(0, -140, 100, 300, C.paper); ell(18, 10, 7, 7, INK, { line: 0 }); }); });
      person({ x: 210, y: 500, s: 1.14, wear: 'tee', top: C.rust, pants: C.steel, legL: [-110, 66, 1], legR: [120, 66, -1], armR: [92, -150], handR: 'grip', armL: [-66, 10], handL: 'open', overR: (x, y) => { line(`M${x + 6},${y - 10}v-44`, 9); line(`M${x + 6},${y - 10}v-44`, 4, C.stone); ell(x + 6, y - 58, 11, 6, C.stone, { line: 3.4 }); }, face: { form: 'long', hair: 'short', hairC: C.brick, eyes: 'dead', px: 0.7, py: -0.5, mouth: 'flat', bags: 1, look: 0.4, sweat: 1 } });
      for (const [x, y, r] of [[380, 560, 0.4], [420, 584, -0.2], [320, 586, 0.1]]) at(x, y, 1, r, () => rect(-34, -5, 68, 10, C.paper, { line: 4 }));
    }],
    ['throne', 'Wäschekönig', 'Laundry king', 'b', [BOTTOM], () => {
      room(C.plum, C.dark, 500, { light: 400 });
      const cs = [C.rust, C.sky, C.mustard, C.paper, C.teal, C.rose, C.olive, C.steel];
      for (let i = 0; i < 24; i++) { const row = i < 9 ? 0 : i < 16 ? 1 : i < 21 ? 2 : 3; const n = [9, 7, 5, 3][row]; const j = i - [0, 9, 16, 21][row]; const x = 400 + (j - (n - 1) / 2) * 76; const y = 570 - row * 62; at(x, y, 1, ((i * 37) % 10) / 10 - 0.5, () => shape('M-58,10C-60,-30 -20,-44 10,-36C50,-40 66,-6 54,22C20,36 -30,36 -58,10Z', cs[(i * 5) % 8])); }
      line('M150,520q30,10 40,40M610,470q30,-6 40,20', 5, C.paper);
      person({ x: 400, y: 372, s: 1.06, wear: 'robe', top: C.brick, legL: [-60, 110, 1], legR: [62, 112, -1], barefoot: true, armL: [-104, 10], armR: [100, -76], handR: 'grip', hem: 40, overR: (x, y) => { line(`M${x + 4},${y - 90}V${y + 110}`, 13); line(`M${x + 4},${y - 90}V${y + 110}`, 5, C.stone); ell(x + 4, y - 96, 13, 20, C.stone); }, face: { form: 'square', hair: 'side', hairC: C.dark, skin: S[1], eyes: 'half', mouth: 'smirk', hat: 'crown', arch: 0.7, beard: 0, stubble: 1 } });
    }],
    ['sofacat', 'Genug Platz', 'Plenty of room', 't', [TOP], () => {
      room(C.teal, C.pine, 500, { light: 400 });
      p.sofa(70, 540, 660, C.plum);
      person({ x: 138, y: 480, s: 0.98, wear: 'tee', top: C.mustard, lean: -0.12, legL: [-30, 104, 1], legR: [14, 106, -1], armL: [-50, -10], armR: [6, 0], face: { hair: 'short', hairC: C.wood, eyes: 'half', px: 1, mouth: 'flat', look: 0.5 } });
      person({ x: 668, y: 480, s: 0.98, wear: 'shirt', tie: false, top: C.rust, lean: 0.12, legL: [-14, 106, 1], legR: [30, 104, -1], armL: [-8, 0], armR: [50, -10], face: { hair: 'long', hairC: C.dark, skin: S[2], eyes: 'half', px: -1, mouth: 'frown', look: -0.5 } });
      at(402, 498, 1.95, 0, () => p.catLoaf(C.stone, { hx: -30, kind: 'shut', mouth: 'smile', stripes: 1 }));
    }],
    ['chef', 'Medium rare', 'Medium rare', 'b', [BOTTOM], () => {
      room(C.ochre, C.brick, 500, { light: 300 });
      p.smoke(620, 230, 2.1, C.grey, 0.85); p.smoke(520, 150, 1.5, C.stone, 0.7);
      p.counter(470, 440, 330, 200, C.steel); rect(520, 330, 230, 110, C.dark); shape('M560,350q14,-26 26,0q14,-30 26,0q14,-26 26,0q14,-30 26,0v70h-104Z', C.rust, { line: 4 });
      ell(120, 60, 46, 16, C.paper); ell(120, 66, 9, 5, C.rust, { line: 0 }); p.burst(120, 66, 60, 88, 9, C.rust, 6, 0.2);
      person({ x: 270, y: 420, s: 1.15, wear: 'shirt', tie: false, top: C.paper, armR: [96, -124], handR: 'flat', angR: 0, armL: [-60, 10], handL: 'fist', face: { form: 'round', hair: 'none', hat: 'chef', skin: S[0], eyes: 'half', mouth: 'smile', tash: 1, hairC: C.dark, raise: 0.8, look: 0.4, blush: 1 }, overR: (x, y) => { ell(x + 26, y - 18, 78, 12, C.stone); shape(`M${x - 18},${y - 26}l8,-34l26,-14l34,8l22,30l-10,12Z`, INK); line(`M${x + 2},${y - 40}l18,-10M${x + 40},${y - 44}l14,8`, 4, C.grey); p.smoke(x + 30, y - 86, 0.5, C.grey); } });
    }],
    ['thermostat', 'Der Heizungsstreit', 'Thermostat war', 't', [tag(40, 46, 270, 62, -0.03), tag(490, 46, 270, 62, 0.03)], () => {
      room(C.mauve, C.dark, 500, { light: 400 });
      ell(400, 250, 62, 62, C.paper); ell(400, 250, 40, 40, C.stone, { line: 4 }); line('M400,250L424,228', 7, C.rust); for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.6; line(`M${400 + Math.sin(a) * 48},${250 - Math.cos(a) * 48}L${400 + Math.sin(a) * 55},${250 - Math.cos(a) * 55}`, 4); }
      person({ x: 190, y: 420, s: 1.12, wear: 'hoodie', top: C.steel, wide: 52, belly: 30, armR: [150, -150], handR: 'grip', armL: [-66, -20], handL: 'fist', face: { form: 'round', hair: 'beanie', hairC: C.rust, eyes: 'squint', brow: -1, mouth: 'teeth', look: 0.7 }, torsoExtra: () => { shape('M-46,-126Q0,-94 46,-126V-100Q0,-70 -46,-100Z', C.rust); shape('M14,-100L36,-104L44,-40L20,-36Z', C.rust, { line: 4 }); } });
      person({ x: 612, y: 420, s: 1.12, wear: 'hawaii', top: C.rust, pants: C.sky, shorts: true, barefoot: true, armL: [-150, -138], handL: 'grip', armR: [70, -60], handR: 'open', face: { form: 'long', hair: 'quiff', hairC: C.mustard, shades: 1, mouth: 'teeth', look: -0.7, sweat: 3 } });
    }],
    ['mirror', 'Spiegelbild', 'Reflection', 't', [TOP], () => {
      room(C.steel, C.night, 520, { light: 500 });
      rect(440, 116, 290, 490, C.mustard, { r: 20 }); rect(462, 138, 246, 460, C.night, { r: 12, shade: false }); 
      clipped('M462,138H708V598H462Z', () => { p.burst(586, 260, 90, 420, 16, C.plum, 14); person({ x: 586, y: 480, s: 1.22, wear: 'suit', top: C.rust, tie: false, muscle: true, wide: 50, armL: [-52, 6], armR: [84, -176], handR: 'point', angR: -1.7, face: { form: 'square', hair: 'quiff', hairC: C.dark, shades: 1, mouth: 'smirk', skin: S[1], look: -0.3 } }); });
      person({ x: 200, y: 446, s: 1.12, wear: 'robe', top: C.sand, belly: 24, barefoot: true, armL: [-56, 20], armR: [84, -170], handR: 'point', angR: -1.4, face: { form: 'pear', hair: 'spiky', hairC: C.dark, eyes: 'half', skin: S[1], mouth: 'smirk', look: 0.8, stubble: 1, bags: 1, arch: 0.8 } });
    }],
    ['doorbell', 'Niemand zu Hause', 'Nobody home', 't', [TOP], () => {
      room(C.wood, C.dark, 440, { light: 420 });
      p.windowBox(250, 116, 330, 230, C.mustard, { frame: C.paper, view: () => { at(420, 276, 1.15, 0, () => { shape('M-80,140C-76,60 -40,56 0,56C40,56 76,60 80,140Z', INK, { shade: false }); shape('M-36,-20C-40,-66 40,-66 36,-20C38,30 20,58 0,58C-20,58 -38,30 -36,-20Z', INK, { shade: false }); shape('M-40,-30C-44,-84 44,-84 40,-30L72,-22Z', INK, { shade: false }); hand([-66, 0], -0.6, 'open', INK); }); } });
      p.plant(120, 500, 1.1);
      at(420, 486, 1.12, 0, () => { person({ x: 40, y: 30, rot: -Math.PI / 2 + 0.02, wear: 'hoodie', top: C.teal, pants: C.dark, legL: [-16, 186], legR: [18, 180], armL: [-52, 10], armR: [26, -138], handR: 'point', angR: -1.9, face: { hair: 'bob', hairC: C.rust, eyes: 'wide', look: 0.2, mouth: 'wavy', sweat: 3, px: 0.8 } }); });
      line('M600,60q14,-14 0,-28M622,68q26,-24 0,-48M200,60q-14,-14 0,-28M178,68q-26,-24 0,-48', 5, C.paper);
    }],

    /* ---------- sport */
    ['gym', 'Persönlicher Rekord', 'Personal best', 't', [TOP], () => {
      room(C.night, C.dark, 510, { light: 420 });
      rect(430, 130, 330, 200, C.steel, { shade: false }); line('M480,330L600,130M540,330L660,130', 6, C.sky);
      person({ x: 590, y: 430, s: 1.12, wear: 'tank', top: C.mustard, skin: S[2], muscle: true, wide: 62, torso: 134, pants: INK, armL: [-86, -50, 1], armR: [96, 10], back: '', face: { form: 'square', hair: 'none', eyes: 'happy', mouth: 'smile', look: -0.6, raise: 0.6 }, overR: (x, y) => { line(`M${x - 50},${y + 8}H${x + 60}`, 12); for (const d of [-62, 46]) rect(x + d, y - 30, 26, 76, INK, { r: 6 }); } });
      person({ x: 220, y: 430, s: 1.14, wear: 'tank', top: C.rust, pants: C.steel, shorts: true, wide: 34, armR: [70, -204, 1], armL: [-60, -20], legL: [-60, 160], legR: [54, 160], face: { form: 'thin', hair: 'curls', hairC: C.brick, eyes: 'squint', mouth: 'scream', brow: 1, sweat: 3, vein: 1, look: 0.3, tilt: -0.15, hat: 'band' }, overR: (x, y) => { line(`M${x - 18},${y - 2}h42`, 8); rect(x - 26, y - 12, 11, 20, C.rust, { line: 4 }); rect(x + 22, y - 12, 11, 20, C.rust, { line: 4 }); } });
    }],
    ['race', 'Überholt', 'Overtaken', 'b', [BOTTOM], () => {
      sky(C.rose, C.moss, 330); poly([[-60, 600], [-60, 420], [860, 380], [860, 640]], C.grey); line('M-20,520L90,514M170,508L280,502M360,496L470,490M550,484L660,478M730,474L820,469', 8, C.paper);
      p.tree(90, 340, 0.9, C.pine); p.tree(700, 330, 0.7, C.pine);
      person({ x: 250, y: 330, s: 1.02, wear: 'tank', top: C.steel, pants: C.rust, shorts: true, lean: 0.24, legL: [-104, 96, 1], legR: [66, 128, -1], armL: [-40, -20], armR: [70, -60], face: { form: 'long', hair: 'short', hairC: C.wood, eyes: 'wide', px: 1, mouth: 'teeth', look: 0.8, sweat: 3, hat: 'band' }, torsoExtra: () => rect(-20, -84, 42, 34, C.paper, { line: 3.4 }) });
      person({ x: 540, y: 338, s: 0.98, wear: 'dress', top: C.plum, accent: C.rose, lean: 0.3, legL: [-40, 150, 1], legR: [40, 156, -1], armL: [104, -10], armR: [112, -10], handL: 'grip', handR: 'grip', hem: 100, face: { form: 'thin', hair: 'bun', hairC: C.stone, glasses: 1, eyes: 'half', mouth: 'smirk', look: 0.7, nose: 'hook' }, after: () => { line('M112,-8L96,176M112,-8L176,170M104,70H142', 13); line('M112,-8L96,176M112,-8L176,170M104,70H142', 5, C.stone); } });
      p.speed(420, 220, 60);
    }],
    ['yoga', 'Entspannung für Fortgeschrittene', 'Advanced relaxation', 't', [TOP], () => {
      room(C.sand, C.wood, 450, { light: 400 }); p.windowBox(300, 120, 200, 170, C.sky, { frame: C.paper });
      const tree = (x, c, f) => person({ x, y: 400, s: 0.86, wear: 'tank', top: c, pants: mix(c, INK, 0.4), barefoot: true, legL: [-8, 176], legR: [14, 70, -1], armL: [-6, -318, -1], armR: [8, -318, 1], handL: 'flat', handR: 'flat', angL: -1.5, angR: -1.5, face: { eyes: 'shut', mouth: 'smile', ...f } });
      tree(130, C.teal, { hair: 'pony', hairC: C.ochre }); tree(690, C.plum, { hair: 'bun', skin: S[3] });
      rect(260, 556, 290, 16, C.rust, { r: 6 });
      person({ x: 400, y: 500, s: 1.1, rot: 0.5, wear: 'tank', top: C.mustard, pants: C.dark, barefoot: true, legL: [96, -150, 1], legR: [-110, -128, -1], armL: [70, 40], armR: [-80, 46], handL: 'open', handR: 'open', face: { form: 'square', hair: 'bald', hairC: C.brick, eyes: ['wide', 'squint'], mouth: 'teeth', sweat: 3, vein: 1, tilt: -0.7, blush: 1 } });
      line('M520,420l16,-22l4,26l18,-16', 6, C.rust);
    }],
    ['keeper', 'Voll konzentriert', 'Fully focused', 't', [TOP], () => {
      sky(C.steel, C.moss, 440); 
      line('M140,480V130H680V480', 20); line('M140,480V130H680V480', 11, C.paper); g.save(); g.globalAlpha = 0.5; for (let i = 1; i < 12; i++) line(`M${140 + i * 45},138V450`, 2.4, C.paper); for (let i = 1; i < 7; i++) line(`M146,${134 + i * 45}H674`, 2.4, C.paper); g.restore();
      ell(560, 250, 44, 44, C.paper); shape('M560,230l20,14l-8,22h-24l-8,-22Z', INK, { line: 0, shade: false }); line('M560,230V208M580,244l20,-8M572,266l12,20M548,266l-12,20M540,244l-20,-8', 4); p.speed(740, 190, -70, 1); 
      person({ x: 236, y: 420, s: 1.12, lean: -0.2, wear: 'tee', top: C.mustard, pants: INK, shorts: true, legL: [30, 160, 1], legR: [76, 160, -1], armL: [-14, -70], armR: [36, -78], handL: 'fist', handR: 'grip', overR: (x, y) => p.phone(x - 4, y - 24, 0.95, -0.15), face: { form: 'long', hair: 'side', hairC: C.dark, eyes: 'half', down: 1, mouth: 'smirk', look: 0.5, py: 1 } });
    }],
    ['trike', 'Volle Montur', 'Full gear', 'b', [BOTTOM], () => {
      sky(C.mustard, C.brick, 400); line('M-50,398C120,250 260,330 400,398M340,398C520,220 700,300 860,398', 7, C.wood); flat('M-50,400C120,250 260,330 400,400ZM340,400C520,220 700,300 860,400Z', C.ochre); poly([[-60, 640], [-60, 430], [860, 430], [860, 640]], C.stone); line('M-50,560H60M160,560H290M390,560H520M620,560H750', 8, C.paper); p.speed(170, 210, 90);
      const wheel = (x, y, r) => { ell(x, y, r, r, INK, { shade: false }); ell(x, y, r * 0.62, r * 0.62, C.stone, { line: 3.4, shade: false }); line(`M${x - r * 0.6},${y}H${x + r * 0.6}M${x},${y - r * 0.6}V${y + r * 0.6}`, 3); ell(x, y, 6, 6, C.rust, { line: 3 }); };
      wheel(300, 474, 30); line('M300,470L330,424H440L506,452L470,330', 17); line('M300,470L330,424H440L506,452L470,330', 8, C.rust); rect(286, 404, 86, 16, INK, { r: 8 });
      person({ x: 330, y: 398, s: 1.08, lean: 0.2, wear: 'shirt', tie: false, top: C.teal, pants: INK, legL: [130, 62, -1], legR: [168, 34, -1], armL: [128, -78], armR: [132, -74], handL: 'grip', handR: 'grip', face: { form: 'thin', hair: 'none', hat: 'helmet', hatC: C.rust, shades: 1, mouth: 'flat', look: 0.8, stubble: 1 } });
      line('M440,326L508,318', 15); line('M440,326L508,318', 7, C.rust); for (const y of [0, 9, 18]) line(`M440,330q-16,${10 + y} -30,${6 + y}`, 4, [C.mustard, C.paper, C.rust][y / 9]);
      wheel(512, 454, 50);
    }],
    ['redcard', 'Platzverweis', 'Sent off', 'b', [say(440, 60, 330, 120, 600, 350)], () => {
      sky(C.teal, C.moss, 380); line('M-50,470H850', 8, C.paper); 
      for (let i = 0; i < 13; i++) for (let j = 0; j < 3; j++) ell(20 + i * 66 + (j % 2) * 30, 250 + j * 46, 21, 23, [C.night, C.plum, C.petrol, C.dark][(i * 3 + j) % 4], { line: 3.4, shade: false });
      person({ x: 230, y: 420, s: 1.08, wear: 'tee', top: C.mustard, pants: INK, shorts: true, armR: [58, -262, 1], handR: 'grip', armL: [-60, -30], legL: [-40, 160], legR: [36, 160], overR: (x, y) => rect(x - 20, y - 66, 44, 60, C.rust), face: { form: 'square', hair: 'bald', hairC: C.dark, eyes: 'open', brow: -1, mouth: 'scream', look: 0.8, vein: 1, ms: 0.8 } });
      at(590, 560, 1.5, 0, () => p.pigeon(C.steel, { kind: 'dead' }));
      ell(706, 540, 32, 32, C.paper); shape('M706,526l14,10l-6,16h-16l-6,-16Z', INK, { line: 0 });
    }],
    ['tower', 'Zehn Meter', 'Ten metres', 't', [cap(330, 16, 450, 130)], () => {
      sky(C.sky, null); g.fillStyle = C.petrol; g.fillRect(-50, 556, 900, 100); line('M-50,556H850M300,580h60M480,590h80M640,576h50', 5);
      rect(-20, 250, 440, 34, C.paper); rect(40, 284, 44, 330, C.stone); line('M10,250V130H200', 9); line('M10,250V130H200', 4, C.stone);
      const kid = (x, c, f) => person({ x, y: 184, s: 0.52, wear: 'none', pants: c, shorts: true, barefoot: true, torso: 100, armL: [-16, -30], armR: [20, -30], legL: [-20, 106], legR: [20, 106], face: { eyes: 'half', mouth: 'flat', look: 0.6, form: 'round', ...f } });
      kid(50, C.rust, { hair: 'bob', hairC: C.ochre }); kid(122, C.mustard, { hair: 'curls', skin: S[2] }); kid(196, C.plum, { hair: 'short', skin: S[1] });
      person({ x: 356, y: 226, s: 1.02, rot: Math.PI / 2 - 0.1, wear: 'none', pants: C.mustard, shorts: true, barefoot: true, belly: 14, legL: [-14, 176], legR: [58, 126, 1], armL: [62, -40, 1], armR: [66, -92, 1], handL: 'grip', handR: 'grip', face: { form: 'round', hair: 'short', hairC: C.dark, eyes: 'wide', mouth: 'scream', sweat: 3, brow: 1, tilt: -1.2 } });
    }],
    ['onetree', 'Der einzige Baum', 'The only tree', 't', [cap(20, 20, 420, 150)], () => {
      sky(C.steel, null); shape('M-60,300L200,120L420,280L640,90L860,300V700H-60Z', C.stone); shape('M-60,300L860,470V700H-60Z', C.paper); line('M-20,350C160,360 340,410 520,478M-20,384C160,392 330,440 508,506', 5, C.grey);
      rect(560, 330, 46, 190, C.wood); shape('M582,60L470,230H520L440,370H726L646,230H696Z', C.pine); shape('M582,60L520,150Q550,166 582,146Q610,168 644,150Z', C.paper, { line: 4 });
      person({ x: 540, y: 420, s: 1.06, wear: 'hoodie', top: C.rust, pants: C.night, lean: 0.1, armL: [82, -90, -1], armR: [86, -52, 1], handL: 'grip', handR: 'grip', legL: [-60, 110, 1], legR: [96, 100, -1], face: { hair: 'beanie', hairC: C.mustard, eyes: 'dead', mouth: 'frown', look: 0.4, form: 'long', tilt: 0.2 } });
      line('M400,560L560,520M590,540L760,500', 13); line('M400,560L560,520M590,540L760,500', 5, C.mustard); line('M330,300L360,420M300,440l70,-20', 6);
      p.burst(606, 400, 74, 104, 7, C.rust, 6, 0.3);
    }],
  ];
};
