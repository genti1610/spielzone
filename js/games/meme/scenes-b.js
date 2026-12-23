// Caption Clash: picture templates, part 2 (animals, technology, everyday life, party).
// [id, German title, English title, side for a one-line caption, text fields, draw]
import { C, INK, SKIN, mix } from './draw.js';
import { TOP, BOTTOM, cap, say, tag } from './fields.js';

export const scenesB = (k, p) => {
  const { person, head, room, sky, shape, line, rect, ell, poly, flat, at, dots, hand, clipped, g } = k;
  const S = SKIN;
  const bust = (x, y, s, top, face, o = {}) => at(x, y, s, 0, () => { shape('M-80,170C-78,72 -44,58 0,58C44,58 78,72 80,170Z', top, { dx: -12 }); if (o.tie) shape('M-7,60H7L12,140L0,154L-12,140Z', C.rust, { line: 3.2 }); shape('M-14,40H14V62Q0,74 -14,62Z', face.skin || S[0], { line: 4 }); head(face); });

  return [
    /* ---------- animals */
    ['catwork', 'Homeoffice mit Katze', 'Remote work with cat', 't', [TOP], () => {
      room(C.petrol, C.dark, 480, { light: 420 });
      p.windowBox(560, 130, 170, 170, C.night, { frame: C.stone });
      person({ x: 210, y: 440, s: 1.14, legs: false, wear: 'hoodie', top: C.mauve, armL: [-76, -96], armR: [90, -92], handL: 'open', handR: 'open', angL: -1.9, angR: -1.2, face: { form: 'long', hair: 'bun', hairC: C.brick, glasses: 1, eyes: 'half', mouth: 'flat', look: 0.8, bags: 1 } });
      rect(-20, 456, 840, 26, C.wood); rect(20, 482, 760, 140, mix(C.wood, INK, 0.3));
      at(490, 456, 1.5, 0, () => { p.laptop(0, -2, 1, false); }); at(486, 456, 1.42, 0, () => p.catSit(C.dark, { kind: 'half', px: -0.2 }));
      p.sheet(690, 470, 0.7, 1.5); p.mug(330, 454, C.mustard, 1);
    }],
    ['culprit', 'Das Verhör', 'The interrogation', 't', [say(20, 30, 330, 110, 170, 210), cap(400, 14, 380, 100)], () => {
      room(C.night, INK, 470, { light: 420 }); poly([[400, 130], [470, 130], [640, 440], [230, 440]], C.mustard, { line: 0, shade: false }); flat('M400,130H470L640,440H230Z', C.night, 0.55); line('M435,-40V104', 5); shape('M390,136L418,100H452L480,136Z', C.dark); ell(435, 138, 18, 9, C.paper, { line: 3.4, shade: false });
      at(600, 478, 1.45, 0, () => p.dogSit(C.wood, { kind: 'half', px: -0.6, collar: C.rust }));
      person({ x: 170, y: 440, s: 1.12, legs: false, wear: 'suit', top: C.sand, tieC: C.brick, lean: 0.14, armL: [-30, -20], armR: [96, -36], handR: 'flat', face: { form: 'thin', hair: 'side', hairC: C.dark, eyes: 'squint', brow: -0.8, mouth: 'flat', look: 0.8, stubble: 1, bags: 1 } });
      rect(-20, 440, 840, 26, C.wood); rect(-20, 466, 840, 150, mix(C.wood, INK, 0.35));
      rect(350, 366, 110, 76, C.sky, { r: 6, line: 4 }); shape('M366,430C362,410 384,408 396,396L416,402C420,416 446,414 446,430Z', C.rust, { line: 4 }); rect(350, 358, 110, 14, C.paper, { line: 4 }); p.mug(300, 440, C.paper, 0.9);
    }],
    ['goose', 'Einlasskontrolle', 'Door policy', 't', [TOP], () => {
      room(C.night, C.dark, 480, { light: 250 }); rect(70, 124, 250, 360, C.plum); rect(92, 146, 206, 338, INK, { shade: false }); flat('M92,146H298V484H92Z', C.rust, 0.35); for (let i = 0; i < 9; i++) ell(82 + i * 28, 124, 7, 7, i % 2 ? C.mustard : C.paper, { line: 3, shade: false });
      at(280, 580, 1.36, 0, () => { g.scale(-1, 1); p.goose(); line('M-52,-196H-118M-96,-196v0', 5); shape('M-112,-196h24v12q-12,8 -24,0ZM-86,-196h22v10q-12,8 -22,0Z', INK, { line: 3, shade: false }); shape('M-58,-86L-34,-122L-14,-100L-34,-84L-30,-58L-50,-60Z', C.rust, { line: 4 }); });
      for (const x of [480, 760]) { rect(x - 6, 430, 12, 130, C.mustard); ell(x, 424, 12, 12, C.mustard); ell(x, 564, 32, 8, C.mustard); } 
      person({ x: 570, y: 408, s: 1, wear: 'shirt', tie: false, top: C.teal, armL: [-70, -60], handL: 'open', armR: [50, 20], face: { form: 'long', hair: 'quiff', hairC: C.wood, eyes: 'open', px: -1, brow: 1, mouth: 'wavy', look: -0.7, sweat: 1 } }); person({ x: 700, y: 408, s: 1, wear: 'dress', top: C.mustard, accent: C.brick, armL: [-20, -40], armR: [24, -40], face: { form: 'round', hair: 'bob', hairC: C.dark, skin: S[2], eyes: 'dead', mouth: 'flat', look: -0.6 } });
      line('M480,440Q620,560 760,440', 15); line('M480,440Q620,560 760,440', 7, C.rust);
    }],
    ['snorkel', 'Der Neue im Team', 'The new colleague', 't', [TOP], () => {
      room(C.plum, C.wood, 470, { light: 260 });
      rect(-20, 470, 840, 150, C.wood); 
      shape('M120,250C60,300 60,470 160,484H340C440,470 440,300 380,250Z', C.sky); flat('M96,310H404C420,390 390,470 330,478H170C110,470 80,390 96,310Z', C.teal, 0.75); line('M120,250H380', 9); line('M120,250H380', 4, C.paper); flat('M150,470q20,-24 40,0t40,0t40,0t40,0v14H160Z', C.mustard); line('M330,470q-20,-40 0,-70q18,-30 0,-56', 8, C.moss);
      at(240, 384, 1.25, 0, () => p.fish(C.rust, { kind: 'half', px: 0.9 })); line('M170,340a7,7 0 1 0 1,0M160,312a5,5 0 1 0 1,0', 3.4, C.paper);
      at(610, 484, 1.55, 0, () => { p.catSit(C.grey, { kind: 'open', px: -0.9 }); shape('M-46,-160H46V-124Q40,-108 14,-112Q0,-122 -14,-112Q-40,-108 -46,-124Z', C.rust, { line: 4 }); shape('M-36,-152H36V-128Q28,-118 12,-122Q0,-130 -12,-122Q-28,-118 -36,-128Z', C.sky, { line: 3, shade: false }); k.eye(-18, -138, 'open', { px: -0.9, s: 0.9, white: '#e6d27a' }); k.eye(18, -138, 'open', { px: -0.9, s: 0.9, white: '#e6d27a' }); line('M54,-120V-206Q54,-214 62,-214', 14); line('M54,-120V-206Q54,-214 62,-214', 6, C.mustard); });
    }],
    ['haircut', 'Nur die Spitzen', 'Just a trim', 't', [TOP], () => {
      room(C.teal, C.dark, 490, { light: 330 });
      rect(80, 130, 190, 230, C.wood, { r: 8 }); rect(96, 146, 158, 198, C.sky, { shade: false });
      at(430, 540, 1.75, 0, () => p.sheep({ bare: true, kind: 'dead' }));
      person({ x: 670, y: 440, s: 1.08, wear: 'vest', top: C.brick, tieC: INK, armL: [-116, -170], handL: 'grip', armR: [60, -60], handR: 'open', angR: -0.6, overL: (x, y) => { line(`M${x - 4},${y}L${x - 52},${y - 34}M${x - 4},${y - 6}L${x - 56},${y - 8}`, 9); line(`M${x - 4},${y}L${x - 52},${y - 34}M${x - 4},${y - 6}L${x - 56},${y - 8}`, 4, C.stone); ell(x + 12, y + 8, 9, 9, C.stone, { line: 4 }); }, face: { form: 'thin', hair: 'quiff', hairC: C.mustard, eyes: 'happy', mouth: 'grin', tash: 0, look: -0.6, raise: 0.8 } });
      for (const [x, y] of [[480, 580], [540, 590], [430, 590], [600, 575]]) p.smoke(x, y + 20, 0.34, C.cream);
    }],
    ['express', 'Expresslieferung', 'Express delivery', 'b', [BOTTOM], () => {
      sky(C.mustard, C.dark, 440); for (const [x, h, c] of [[-20, 250, C.brick], [130, 320, C.plum], [560, 290, C.petrol], [690, 230, C.brick]]) { rect(x, 440 - h, 140, h, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rect(x + 20 + i * 38, 460 - h + j * 60, 22, 34, (i + j) % 3 ? C.night : C.mustard, { line: 3 }); }
      line('M-50,530H60M160,530H290M390,530H520M620,530H750', 8, C.paper);
      line('M300,470H470L540,330L500,310', 24); line('M300,470H470L540,330L500,310', 14, C.rust); shape('M240,410H410L430,470H250Z', C.rust); rect(236, 392, 150, 20, INK, { r: 9 }); for (const x of [284, 540]) { ell(x, 484, 40, 40, INK, { shade: false }); ell(x, 484, 18, 18, C.stone, { line: 3.4, shade: false }); }
      p.box(206, 282, 128, 108, C.sand); line('M226,318h40m-40,18h28', 5, C.wood);
      shape('M344,392C320,300 350,230 410,226C466,230 470,320 440,392Z', C.wood); at(420, 180, 1.3, 0.1, () => { p.slothHead({ px: 0.6 }); shape('M-52,-14C-58,-76 58,-76 52,-14Q0,-34 -52,-14Z', C.paper); line('M-4,-60L2,-26', 8, C.rust); });
      k.limb([430, 262], [520, 316], 70, 60, 1, [18, 15, 12], [C.wood, C.wood]); line('M516,308l22,2M516,316l22,8M514,324l18,12', 5, C.stone);
      at(700, 540, 0.72, 0, () => { g.scale(-1, 1); p.snail({ kind: 'open' }); }); p.speed(610, 500, 44);
    }],
    ['groupphoto', 'Gruppenfoto', 'Group photo', 't', [cap(30, 14, 740, 84)], () => {
      sky(C.sky, C.moss, 430); shape('M-60,430L140,240L300,430Z', C.steel); shape('M420,430L620,220L860,430Z', C.steel); shape('M560,284L620,220L690,282L650,270L622,292L594,272Z', C.paper, { line: 4 });
      bust(130, 330, 1.2, C.rust, { form: 'round', hair: 'bob', hairC: C.ochre, eyes: 'happy', mouth: 'grin' }); bust(300, 300, 1.2, C.mustard, { form: 'long', hair: 'short', skin: S[2], eyes: 'happy', mouth: 'grin' }); bust(690, 330, 1.2, C.petrol, { form: 'square', hair: 'curls', hairC: C.brick, eyes: 'happy', mouth: 'smile', glasses: 1 });
      at(520, 330, 2.5, 0.1, () => p.llamaHead({ px: -0.5, py: 0.3, tooth: true }));
    }],
    ['fineDining', 'Dinner für einen', 'Dinner for one', 't', [TOP], () => {
      sky(C.night, C.dark, 470); rect(-20, 150, 230, 330, C.brick, { shade: false }); line('M-20,200H210M-20,250H210M-20,300H210M-20,350H210M-20,400H210M60,150V200M140,200V250M50,250V300M130,300V350M70,350V400M150,400V450', 4); ell(690, 150, 44, 44, C.paper); 
      p.bin(410, 590, 2.4, C.steel); rect(262, 296, 296, 22, C.paper); shape('M270,310L250,390H300L306,318ZM550,310L570,380H520L514,318Z', C.paper);
      shape('M350,300C346,230 370,210 410,210C450,210 474,230 470,300Z', C.brick); shape('M372,214L410,280L448,214L430,206H390Z', C.rose, { line: 4 });
      at(410, 166, 1.35, 0, () => p.raccoonHead({ kind: 'half' })); 
      ell(420, 290, 52, 10, C.stone); at(420, 278, 0.8, 0, () => p.fish(C.stone, { kind: 'shut' })); rect(300, 236, 14, 60, C.paper); shape('M307,206q12,16 0,24q-12,-8 0,-24Z', C.mustard, { line: 3.4, shade: false }); p.glass(520, 296, C.rust, 1.1);
    }],
    ['gala', 'Dresscode erfüllt', 'Dress code met', 't', [TOP], () => {
      room(C.brick, C.dark, 500, { light: 400 }); for (const x of [150, 650]) { line(`M${x},-40V60`, 5); p.burst(x, 70, 26, 50, 10, C.mustard, 6); ell(x, 70, 20, 20, C.paper); }
      const m = (x, top, f, o = {}) => person({ x, y: 420, s: 1.08, wear: 'suit', top, tie: false, pants: INK, armL: [-36, -40], armR: [38, -58], handR: 'grip', overR: (a, b) => p.glass(a + 2, b - 4, C.mustard, 0.8), face: f, ...o, torsoExtra: () => shape('M0,-116L-20,-126V-104ZM0,-116L20,-126V-104Z', INK, { line: 2 }) });
      m(130, C.dark, { form: 'square', hair: 'side', hairC: C.grey, eyes: 'half', px: 1, mouth: 'smile', look: 0.6, tash: 1 }); m(300, C.dark, { form: 'thin', hair: 'bald', skin: S[3], eyes: 'half', px: 1, mouth: 'smirk', look: 0.7 }); m(676, C.dark, { form: 'long', hair: 'quiff', hairC: C.wood, eyes: 'open', px: -1, mouth: 'talk', look: -0.7 });
      at(486, 596, 1.52, 0, () => { p.penguin({ bow: true, kind: 'half' }); p.glass(82, -70, C.mustard, 0.62); });
    }],
    ['breakfast', 'Unangenehmes Frühstück', 'Awkward breakfast', 't', [TOP], () => {
      room(C.sky, C.petrol, 460, { light: 400 }); p.windowBox(60, 130, 180, 170, C.paper, { frame: C.wood });
      at(300, 470, 1.9, 0, () => { g.scale(-1, 1); p.hen({ kind: 'wide' }); });
      rect(-20, 452, 840, 26, C.wood); rect(-20, 478, 840, 140, mix(C.wood, INK, 0.25));
      ell(560, 446, 120, 20, C.paper); shape('M480,438C476,416 510,420 530,410C560,398 580,416 610,412C640,416 646,436 620,444C580,452 510,452 480,438Z', C.paper, { line: 4 }); ell(556, 420, 28, 17, C.mustard, { line: 4 }); line('M700,450V390M690,390v18M700,390v18M710,390v18', 5, C.stone); line('M420,452V390', 6, C.stone); p.mug(740, 452, C.rust, 1.1);
    }],
    ['chauffeur', 'Rollentausch', 'Role reversal', 't', [TOP], () => {
      sky(C.steel, C.dark, 430); p.tree(700, 440, 0.8, C.pine); line('M-50,560H80M200,560H340M460,560H600M720,560H850', 8, C.paper);
      p.car(390, 520, C.mustard, 1.72, false, { inside() { clipped('M-84,-94L-50,-138H-6V-94Z', () => at(-42, -104, 0.42, 0, () => p.dogHead(C.wood, { kind: 'half', px: -0.7 }))); line('M-76,-96q8,-12 16,-2', 4); } });
      at(505, 262, 0.98, 0.1, () => { shape('M-20,20H40L50,90H-30Z', C.teal); head({ x: 26, y: -20, form: 'long', hair: 'long', hairC: C.brick, eyes: 'shut', mouth: 'grin', tilt: 0.24, look: -0.5, raise: 0.8, extra: () => shape('M-10,40C-14,66 12,70 12,40Z', C.coral, { line: 3 }) }); });
      shape('M418,360H592V372H418Z', C.mustard, { line: 0, shade: false }); line('M408,361H550', 6); p.speed(770, 230, -80);
    }],
    ['octopus', 'Multitasking', 'Multitasking', 't', [TOP], () => {
      room(C.night, C.petrol, 520, { light: 400 });
      const arm = (d) => { line(d, 38); line(d, 28, C.coral); };
      arm('M340,430C250,470 180,440 150,350'); arm('M460,430C550,470 630,440 650,350'); arm('M350,460C260,540 160,540 90,470'); arm('M450,460C540,540 640,540 716,470'); arm('M370,470C350,560 290,570 250,590'); arm('M430,470C450,560 510,570 550,590'); arm('M345,400C260,390 240,310 250,250'); arm('M455,400C540,390 560,310 550,250');
      shape('M400,140C510,140 520,260 490,330C480,380 500,430 480,470H320C300,430 320,380 310,330C280,260 290,140 400,140Z', C.coral, { dx: -16 }); at(400, 300, 1.7, 0, () => { k.eye(-20, 0, 'dead', { skin: C.coral }); k.eye(20, 0, 'dead', { skin: C.coral }); line('M-32,16q10,7 20,0M12,16q10,7 20,0', 3); line('M-14,38Q0,30 14,38', 5); });
      p.phone(150, 320, 1.2, -0.2); p.mug(652, 336, C.mustard, 1.1); p.sheet(86, 440, 0.8, -0.2); at(552, 230, 1, 0.3, () => { rect(-6, -40, 12, 70, C.wood); shape('M-22,-90H22V-40H-22Z', C.stone); }); at(250, 226, 1, -0.3, () => { rect(-8, -30, 16, 60, INK); ell(0, -56, 34, 34, C.steel); ell(0, -56, 24, 24, C.sky, { shade: false, line: 3 }); }); at(720, 440, 1, 0.1, () => { line('M-20,20V-20H20V20', 6); rect(-34, 0, 68, 50, C.rust); });
    }],

    /* ---------- technology */
    ['loading', 'Wird aktualisiert', 'Updating', 't', [TOP], () => {
      room(C.pine, C.dark, 490, { light: 520 });
      p.monitor(560, 250, 330, 220, C.night); rect(430, 270, 260, 24, C.dark, { r: 12, line: 4, shade: false }); rect(434, 274, 246, 16, C.mustard, { r: 8, line: 0, shade: false }); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.save(); g.globalAlpha = 0.3 + i * 0.09; ell(560 + Math.cos(a) * 28, 214 + Math.sin(a) * 28, 6, 6, C.paper, { line: 0, shade: false }); g.restore(); }
      rect(330, 400, 470, 22, C.wood); rect(750, 422, 22, 190, mix(C.wood, INK, 0.3));
      person({ x: 210, y: 470, s: 1.14, wear: 'shirt', tie: false, top: C.stone, armL: [-40, 0], armR: [104, -60], handR: 'flat', legL: [-20, 110, 1], legR: [70, 112, -1], face: { form: 'thin', hair: 'bald', hairC: C.stone, eyes: 'dead', bags: 1, look: 0.7, mouth: 'flat', px: 0.8 }, after: () => { shape('M-32,-196C-50,-60 -60,60 -30,170C-10,150 0,176 14,150C30,174 44,140 50,100C60,0 40,-110 44,-196C36,-176 24,-170 16,-168C8,-174 0,-174 -8,-168C-20,-172 -28,-180 -32,-196Z', C.stone, { line: 5 }); line('M-20,-120Q-30,0 -16,110M6,-130Q10,0 8,110M28,-130Q38,-20 26,90', 3.4, C.grey); line('M-6,-160H20', 4.6); } });
      line('M40,130L130,210M40,130L160,150M40,130L60,240M60,146Q74,170 58,184M90,140Q112,176 70,206M124,144Q140,190 90,214', 2.8, C.stone); line('M640,140q10,40 40,30', 2.6, C.stone);
    }],
    ['cables', 'Kabelsalat', 'Cable management', 't', [TOP], () => {
      room(C.steel, C.dark, 500, { light: 400 });
      person({ x: 390, y: 430, s: 1.2, wear: 'tee', top: C.paper, pants: C.night, legL: [-50, 150], legR: [50, 150], armL: [-70, -20], armR: [96, -176], handR: 'grip', overR: (x, y) => { rect(x - 14, y - 52, 32, 36, C.paper, { r: 4 }); line(`M${x - 6},${y - 52}v-16M${x + 10},${y - 52}v-16`, 6); }, face: { form: 'long', hair: 'spiky', hairC: C.ochre, eyes: 'wide', mouth: 'grin', raise: 0.6, sweat: 2, brow: 0.6, look: 0.4 } });
      const cc = [INK, C.rust, C.mustard, C.paper, INK, C.sky, C.rust, INK, C.mustard];
      ['M-40,520C120,300 300,520 420,430S640,300 540,480S200,600 260,420', 'M860,540C700,360 540,560 420,460S250,300 280,470S500,620 560,520', 'M120,640C160,420 420,600 470,430S330,300 300,400S420,540 520,400', 'M700,640C660,420 380,580 330,440S500,300 520,420', 'M300,640C260,520 520,560 500,500S280,440 330,540', 'M-40,600C160,540 200,460 340,500S560,520 660,580S800,560 860,600', 'M240,380C320,340 470,350 540,390', 'M250,440C330,480 470,490 540,450', 'M505,236C560,300 600,360 520,420'].forEach((d, i) => { line(d, 15); line(d, 7, cc[i] === INK ? '#4a4154' : cc[i]); });
    }],
    ['robovac', 'Er war noch so jung', 'Gone too soon', 'b', [BOTTOM], () => {
      room(C.mauve, null); for (let i = 0; i < 5; i++) shape(`M${430 + i * 84},${430 + i * 38}h${i < 4 ? 84 : 200}V680H${430 + i * 84}Z`, C.wood); shape('M-60,430H430V680H-60Z', mix(C.wood, C.paper, 0.12)); line('M448,430V300L820,470V560', 9);
      const f = (x, face, o) => person({ x, y: 288, s: 0.8, wear: 'suit', top: C.dark, pants: INK, tieC: INK, armL: [-16, -30], armR: [16, -26], ...o, face });
      f(90, { form: 'round', hair: 'bald', hairC: C.grey, eyes: 'shut', mouth: 'frown', down: 1, tear: 1, look: 0.5 }); f(216, { form: 'long', hair: 'bob', hairC: C.brick, eyes: 'shut', mouth: 'wavy', tear: 1, look: 0.5 }); f(344, { form: 'square', hair: 'short', skin: S[2], eyes: 'half', py: 1, mouth: 'frown', look: 0.8, down: 1 }, { armR: [44, -50], handR: 'grip', overR: (x, y) => { line(`M${x},${y + 20}V${y - 30}`, 5, C.moss); ell(x, y - 40, 15, 15, C.paper, { line: 4 }); ell(x, y - 40, 5, 5, C.mustard, { line: 0 }); } });
      at(650, 500, 1.3, 0.42, () => { ell(0, 0, 70, 24, C.dark); ell(0, -8, 70, 22, C.stone); ell(0, -12, 24, 8, C.dark, { line: 3 }); ell(40, -10, 5, 3, C.rust, { line: 0 }); }); line('M580,430l-14,-22M630,412l-4,-28M730,470l22,-16', 6, C.paper);
    }],
    ['password', 'Sicheres Passwort', 'Secure password', 't', [TOP], () => {
      room(C.olive, C.dark, 500, { light: 360 });
      person({ x: 300, y: 420, s: 1.2, wear: 'shirt', top: C.steel, armL: [-90, -110], armR: [90, -110], handL: 'open', handR: 'open', angL: -2.1, angR: -1, face: { form: 'round', hair: 'curls', hairC: C.brick, eyes: ['wide', 'open'], mouth: 'wavy', brow: 1, raise: 0.6 } });
      const nc = [C.mustard, C.rose, C.sky, C.paper, C.coral];
      [[250, 300, 0.1], [310, 290, -0.2], [356, 320, 0.2], [260, 356, -0.15], [320, 352, 0.1], [360, 388, -0.1], [250, 412, 0.2], [310, 410, -0.1], [296, 140, 0.15], [350, 214, 0.2], [190, 300, 0.4], [206, 356, -0.3], [408, 296, -0.4], [400, 350, 0.2], [280, 470, 0.1], [330, 480, -0.2], [262, 530, 0.2], [342, 540, -0.1], [366, 440, 0.3]].forEach(([x, y, r], i) => at(x, y, 1, r, () => { rect(-22, -22, 44, 44, nc[i % 5], { line: 3.6, r: 1, dx: -4, dy: -4 }); line(i % 3 ? 'M-12,-8H12M-12,2H6' : 'M-12,-6l4,4m0,-4l-4,4M-2,-6l4,4m0,-4l-4,4M8,-6l4,4m0,-4l-4,4', 3); }));
      p.monitor(630, 300, 240, 170, C.night); ell(630, 270, 20, 20, C.paper, { line: 0, shade: false }); rect(556, 312, 148, 26, C.paper, { r: 5, line: 3.4, shade: false }); for (let i = 0; i < 6; i++) ell(572 + i * 18, 325, 5, 5, INK, { line: 0 }); line('M716,300l18,18m0,-18l-18,18', 8, C.rust); p.desk(500, 424, 280, C.wood, 180);
    }],
    ['intensive', 'Intensivstation', 'Intensive care', 't', [TOP], () => {
      room(C.sky, C.petrol, 480, { light: 400 });
      rect(200, 420, 420, 30, C.paper); rect(190, 300, 22, 250, C.stone); rect(608, 360, 22, 190, C.stone); shape('M212,420V380Q400,360 608,390V420Z', C.paper); rect(222, 350, 130, 44, C.paper, { r: 16 });
      p.bowl(430, 394, C.steel, 1.25); flat('M360,346Q430,316 500,346Z', C.paper); line('M360,346Q430,312 500,346', 4); for (let i = 0; i < 12; i++) line(`M${380 + i * 9},${340 - Math.sin(i / 3.6) * 12}l6,3`, 3); at(436, 312, 1.35, 0.24, () => { p.phone(0, 0, 1, 0, INK); line('M-8,-14L2,-4L-4,4L8,14', 2.4, C.stone); });
      line('M560,150V420M536,150H584', 7); shape('M540,156H580V216Q560,232 540,216Z', C.sky); line('M560,226C560,300 500,270 462,300', 4.6, C.rust); rect(330, 150, 150, 110, C.dark, { r: 8 }); line('M344,206h34l10,-30l14,54l10,-24h54', 5, C.mustard);
      bust(110, 330, 1.12, C.mustard, { form: 'round', hair: 'pony', hairC: C.ochre, eyes: 'shut', mouth: 'wavy', tear: 1, brow: 1, look: 0.6 }); person({ x: 716, y: 420, s: 1, wear: 'suit', top: C.paper, tieC: C.petrol, armL: [-46, -60], armR: [30, -50], face: { form: 'long', hair: 'short', skin: S[2], glasses: 1, eyes: 'shut', mouth: 'frown', look: -0.6, down: 0.6 } }); 
    }],
    ['foodphoto', 'Kamera isst zuerst', 'Camera eats first', 't', [TOP], () => {
      room(C.brick, C.dark, 440, { light: 400 }); p.bulb(400, 150, true, 200);
      const ph = (x, top, f) => { bust(x, 280, 1.15, top, f); }; ph(130, C.teal, { hair: 'long', hairC: C.ochre, eyes: 'half', py: 1, mouth: 'pout', look: 0.4, down: 0.8 }); ph(400, C.mustard, { form: 'square', hair: 'beanie', hairC: C.petrol, eyes: 'dead', mouth: 'frown', bags: 1, down: 0.5, py: 0.6 }); ph(668, C.plum, { hair: 'afro', skin: S[3], eyes: 'squint', mouth: 'smirk', look: -0.4, down: 0.8 });
      rect(-20, 450, 840, 28, C.wood); rect(-20, 478, 840, 140, mix(C.wood, INK, 0.25)); ell(400, 452, 110, 18, C.paper); shape('M330,444Q340,400 400,398Q462,400 470,444Z', C.mustard); line('M340,430q20,-16 40,-4t44,-4t38,2', 6, C.rust); shape('M384,400q-8,-26 14,-30q26,6 14,32Z', C.moss, { line: 4 });
      const hp = (x, y, r, a) => { k.limb([x + a * 80, 520], [x, y], 80, 80, a, [20, 17, 13], [a < 0 ? C.teal : C.plum, a < 0 ? C.teal : C.plum]); hand([x, y], -1.5, 'grip', a < 0 ? S[0] : S[3]); at(x, y - 34, 1.25, r, () => p.phone(0, 0, 1, 0.0, C.paper)); }; hp(250, 380, 0.5, -1); hp(552, 380, -0.5, 1);
      hand([330, 450], -1.4, 'fist', S[0]); line('M334,440V380M324,380v18M334,380v18M344,380v18', 5, C.stone); hand([476, 450], -1.7, 'fist', S[0]); line('M474,440V376', 8, C.stone);
    }],
    ['socket', 'Letzte Steckdose', 'Last socket', 't', [TOP], () => {
      room(C.stone, C.steel, 470, { light: 400 }); p.windowBox(60, 126, 320, 180, C.sky, { frame: C.paper, view: () => { shape('M110,250L250,214L330,190L346,200L280,236L300,262L286,264L246,244L150,268Z', C.paper, { line: 4 }); } });
      rect(560, 400, 56, 56, C.paper, { r: 8 }); ell(588, 428, 17, 17, C.stone, { line: 4 }); ell(582, 428, 3, 3, INK, { line: 0 }); ell(594, 428, 3, 3, INK, { line: 0 });
      person({ x: 480, y: 500, s: 1.08, rot: 0.1, wear: 'hoodie', top: C.brick, lean: 0.2, pants: C.night, legL: [-124, 56, 1], legR: [70, 76, 1], armL: [70, -40], armR: [100, -70], handL: 'grip', handR: 'open', angR: 0.6, face: { form: 'long', hair: 'hood', hairC: C.brick, eyes: 'squint', px: -1, brow: -1, mouth: 'teeth', look: -0.5, bags: 1 }, overL: (x, y) => p.phone(x + 4, y - 26, 0.9, 0.1, C.rust) });
      line('M568,436C540,470 580,500 556,520', 6);
      const w = (x, c, f) => person({ x, y: 400, s: 0.98, wear: 'suit', top: c, armL: [-30, -40], armR: [30, -58], handR: 'grip', overR: (a, b) => p.phone(a, b - 24, 0.8, 0.1, C.rust), face: { eyes: 'wide', px: 1, look: 0.7, mouth: 'frown', ...f } }); w(120, C.petrol, { hair: 'bun', hairC: C.wood }); w(250, C.plum, { hair: 'short', skin: S[2], form: 'square' });
    }],
    ['satnav', 'Bitte wenden', 'Please turn around', 't', [TOP], () => {
      sky(C.rose, null); shape('M-60,330C100,280 240,310 360,330V660H-60Z', C.moss); shape('M-60,360C60,330 170,340 300,360L340,420L-60,470Z', C.grey); line('M-30,404L60,392M110,386L200,378', 7, C.paper);
      at(470, 420, 1.35, 0.16, () => p.car(0, 0, C.mustard, 1, true, { inside: () => clipped('M10,-138H54L92,-94H-84L-50,-138Z', () => { at(-40, -108, 0.42, 0, () => head({ hair: 'side', hairC: C.wood, eyes: 'dead', mouth: 'flat', look: -0.8, glasses: 1 })); }) }));
      g.save(); g.globalAlpha = 0.86; shape('M240,430Q300,414 350,430T460,430T570,430T680,430T790,430T900,430V680H200Z', C.petrol, { shade: false }); g.restore(); line('M300,470q30,-12 60,0M480,500q40,-14 80,0M640,466q30,-12 60,0M380,560q40,-14 80,0', 5, C.sky);
      rect(640, 140, 130, 150, C.dark, { r: 10 }); rect(654, 154, 102, 122, C.sky, { shade: false, line: 3 }); shape('M690,260V200H674L706,170L738,200H722V260Z', C.rust, { line: 4 });
      at(680, 400, 0.9, 0, () => { ell(0, 0, 32, 17, C.mustard); ell(-26, -20, 15, 14, C.mustard); shape('M-40,-20l-16,4l14,6Z', C.rust, { line: 3 }); k.eye(-28, -23, 'dead', { s: 0.5, skin: C.mustard }); });
    }],
    ['therapy', 'Maschinen haben auch Gefühle', 'Machines have feelings', 't', [say(400, 30, 370, 120, 330, 290)], () => {
      room(C.pine, C.brick, 500, { light: 300 }); p.frame(60, 60, 130, 110, C.sand, () => shape('M-30,20C-40,-30 0,-10 0,20C0,-10 40,-30 30,20Z', INK, { line: 0 }));
      p.sofa(40, 520, 460, C.wood); shape('M60,470Q60,420 110,420H470V480H60Z', mix(C.wood, C.paper, 0.15));
      at(250, 400, 1, -0.02, () => { rect(-80, -40, 200, 74, C.steel, { r: 14 }); rect(-150, -72, 86, 92, C.stone, { r: 16 }); rect(-140, -52, 66, 40, INK, { r: 8, shade: false }); line('M-128,-32h16M-102,-32h16', 6, C.mustard); line('M-120,2h28', 4); line('M-106,-72v-22', 6); ell(-106, -100, 9, 9, C.rust, { line: 4 }); line('M120,10H220', 26); line('M120,10H220', 16, C.grey); rect(210, -20, 24, 44, C.dark, { r: 6 }); line('M-40,-6L20,-18L60,-4', 22); line('M-40,-6L20,-18L60,-4', 12, C.grey); shape('M-88,-34q10,14 0,20q-10,-6 0,-20Z', INK, { line: 2 }); });
      rect(600, 330, 120, 160, C.ochre, { r: 24 }); rect(590, 480, 140, 26, C.ochre, { r: 10 }); line('M606,506V590M714,506V590', 10); person({ x: 655, y: 476, s: 1.05, wear: 'vest', top: C.plum, tie: false, legL: [-60, 116, 1], legR: [40, 118, -1], armL: [-40, -44], armR: [10, -60], handR: 'grip', overL: (x, y) => { p.sheet(x + 14, y - 14, 0.9, -0.1); }, overR: (x, y) => line(`M${x},${y}l-14,-24`, 6), face: { form: 'thin', hair: 'bun', hairC: C.grey, glasses: 1, eyes: 'half', mouth: 'flat', look: -0.7, raise: 0.5, nose: 'hook' } });
    }],

    /* ---------- everyday life */
    ['queue', 'Die falsche Schlange', 'The wrong queue', 't', [tag(20, 24, 300, 60, -0.03), tag(480, 24, 300, 60, 0.03)], () => {
      room(C.ochre, C.stone, 430, { light: 200 });
      p.counter(-40, 400, 250, 90, C.steel); p.counter(560, 400, 290, 90, C.steel); bust(110, 290, 0.8, C.rust, { hair: 'pony', hairC: C.dark, eyes: 'half', mouth: 'pout' });
      const q = (x, y, s, c, f) => person({ x, y, s, wear: 'hoodie', top: c, face: { eyes: 'half', mouth: 'flat', look: 0.7, ...f } });
      q(540, 330, 0.74, C.plum, { hair: 'bob', hairC: C.grey }); q(480, 350, 0.78, C.moss, { hair: 'short', skin: S[1], form: 'square' }); q(412, 370, 0.84, C.brick, { hair: 'beanie', hairC: C.night, beard: 1, form: 'long' }); q(340, 396, 0.94, C.night, { hair: 'curls', skin: S[3] });
      person({ x: 236, y: 440, s: 1.12, wear: 'suit', top: C.petrol, armL: [-40, -20], armR: [60, 10], handR: 'grip', overR: (x, y) => { rect(x - 10, y + 6, 100, 56, C.rust, { r: 6 }); line(`M${x - 4},${y + 24}h88m-88,18h88`, 3.4); p.bottle(x + 30, y + 12, C.pine, 0.7); }, face: { form: 'long', hair: 'side', hairC: C.wood, eyes: 'dead', px: -1, bags: 1, mouth: 'flat', look: -0.6 } });
      line('M60,540H160M130,520l30,20l-30,20', 9, C.paper);
    }],
    ['onetrip', 'Einmal laufen reicht', 'One trip only', 't', [TOP], () => {
      room(C.teal, C.dark, 540, { light: 400 });
      const bag = (x, y, c, r, s = 1) => at(x, y, s, r, () => { line('M-22,2C-22,-34 22,-34 22,2', 6); shape('M-40,0H40L46,92H-46Z', c); });
      const L = [[120, 410, C.rust, 0.1], [180, 440, C.sand, -0.1], [90, 470, C.steel, 0.05], [230, 420, C.mustard, 0.12], [150, 490, C.plum, 0]]; const R = L.map(([x, y, c, r]) => [800 - x, y, c, -r]);
      person({ x: 400, y: 400, s: 1.14, wear: 'tee', top: C.mauve, pants: C.night, legL: [-44, 160], legR: [44, 160], armL: [-176, 24, 1], armR: [176, 24, -1], face: { form: 'square', hair: 'bun', hairC: C.brick, eyes: ['wide', 'squint'], mouth: 'teeth', vein: 1, sweat: 3, brow: -0.7, blush: 1 }, after: () => { line('M-8,-166L20,-164', 5); ell(28, -158, 9, 9, C.mustard, { line: 3.4 }); line('M30,-150l6,26l6,-4', 5, C.mustard); } });
      [...L, ...R].forEach(([x, y, c, r], i) => bag(x, y, c, r, 1.05)); shape('M212,400l10,-46l18,2l-6,48Z', C.wood, { line: 4 }); at(620, 404, 1, 0.3, () => { line('M0,0L10,-50M10,0L30,-44M-10,0L-12,-46', 7, C.moss); });
    }],
    ['alarm', 'Bedingungslose Kapitulation', 'Unconditional surrender', 't', [TOP], () => {
      room(C.night, C.dark, 490, { light: 200 });
      p.windowBox(40, 120, 190, 180, C.mustard, { frame: C.stone });
      rect(250, 240, 34, 330, C.wood); rect(280, 420, 520, 130, C.wood); rect(284, 372, 160, 70, C.paper, { r: 22 }); shape('M330,440C330,350 440,340 520,360C640,330 760,370 800,390V560H330Z', C.brick, { dx: -16 }); line('M420,400Q520,440 640,400M400,470Q560,520 760,460', 4);
      head({ x: 392, y: 352, s: 1.05, hair: 'spiky', hairC: C.dark, eyes: 'dead', bags: 1, tilt: 0.1, mouth: 'flat' }); shape('M330,440C330,384 420,396 520,420V470H330Z', C.brick, { line: 0, shade: false }); line('M330,430C340,394 430,398 500,416', 5);
      k.limb([560, 390], [590, 226], 100, 90, 1, [20, 17, 13], [C.steel, S[0]]); at(590, 220, 1, -1.5, () => hand([0, 0], 0, 'grip', S[0])); line('M592,260V110', 10); line('M592,260V110', 4, C.sand); shape('M596,114C640,96 670,140 730,116V196C680,216 640,176 596,196Z', C.paper);
      rect(90, 450, 130, 140, C.wood); ell(154, 396, 48, 48, C.rust); ell(154, 396, 35, 35, C.paper, { shade: false, line: 4 }); line('M154,396V372M154,396H172', 5); ell(122, 350, 17, 13, C.mustard, { rot: -0.6, line: 4 }); ell(186, 350, 17, 13, C.mustard, { rot: 0.6, line: 4 }); line('M126,440l-12,14M182,440l12,14', 7); line('M88,340q-20,20 -16,50M222,340q20,20 16,50', 5, C.paper);
    }],
    ['trainseat', 'Hier ist besetzt', 'This seat is taken', 't', [TOP], () => {
      room(C.steel, C.dark, 520, { light: 400 }); p.windowBox(230, 126, 420, 170, C.sky, { frame: C.stone, cross: false, view: () => { shape('M200,270C300,200 420,250 520,240S660,220 700,260V320H200Z', C.moss, { line: 4 }); } });
      for (const x of [250, 460]) { rect(x, 300, 190, 210, C.petrol, { r: 22 }); rect(x - 6, 470, 202, 60, mix(C.petrol, C.paper, 0.1), { r: 14 }); }
      rect(500, 370, 120, 108, C.mustard, { r: 16 }); line('M530,370v-22h60v22', 7); rect(520, 410, 80, 40, mix(C.mustard, INK, 0.12), { line: 4, r: 6 }); 
      person({ x: 340, y: 470, s: 1.02, wear: 'hoodie', top: C.rust, lean: -0.08, legL: [-40, 116, 1], legR: [44, 116, -1], armL: [-30, -20], armR: [30, -20], face: { form: 'long', hair: 'short', hairC: C.wood, eyes: ['shut', 'half'], px: 1, mouth: 'smirk', headset: false, look: 0.2, tilt: -0.1, extra: () => p.zzz(44, -60, 0.8) } });
      const w = (x, c, f) => person({ x, y: 420, s: 1.12, wear: 'suit', top: c, armL: [-50, 10], armR: [50, 10], face: { eyes: 'half', mouth: 'flat', ...f } }); w(110, C.plum, { hair: 'bun', hairC: C.grey, glasses: 1, look: 0.8, form: 'thin', brow: -0.7 }); w(716, C.night, { hair: 'bald', hairC: C.dark, skin: S[2], look: -0.8, form: 'square', brow: -0.7 });
    }],
    ['branch', 'Solides Fundament', 'Solid foundation', 'b', [BOTTOM], () => {
      sky(C.sky, null); shape('M-60,520C200,480 560,500 860,530V700H-60Z', C.moss); shape('M560,640C590,400 570,200 560,-60H760C730,200 740,420 790,640Z', C.wood, { dx: -20 }); line('M620,120q20,40 0,90M680,260q-20,50 4,100M640,430q14,40 -4,80', 5);
      shape('M580,300C440,290 260,300 60,316C56,330 60,342 72,344C260,336 440,340 584,356Z', C.wood); for (const [x, y, s] of [[80, 300, 0.7], [40, 330, 0.8], [130, 340, 0.6]]) p.smoke(x, y, s, C.moss);
      poly([[446, 280], [476, 280], [462, 334]], C.sky, { line: 4, shade: false });
      person({ x: 290, y: 292, s: 0.96, wear: 'shirt', tie: true, top: C.paper, tieC: C.rust, pants: C.night, legL: [-10, 140, 1], legR: [60, 136, 1], armL: [-60, -40], handL: 'thumb', armR: [116, -56], handR: 'grip', angR: 0.1, overR: (x, y) => { shape(`M${x + 14},${y - 14}L${x + 76},${y + 24}L${x + 70},${y + 44}L${x + 4},${y + 14}Z`, C.stone, { line: 4 }); line(`M${x + 8},${y + 18}l10,14l4,-8l10,16l4,-8l10,16l4,-8l10,14`, 4); }, face: { form: 'square', hair: 'none', hat: 'helmet', hatC: C.mustard, eyes: 'happy', mouth: 'grin', look: 0.4, raise: 0.6 } });
    }],
    ['elephant', 'Wir müssen reden', 'We need to talk', 't', [tag(440, 40, 320, 66, 0.03), cap(30, 482, 740, 100)], () => {
      room(C.sand, C.brick, 480, { light: 400 }); p.windowBox(40, 120, 130, 160, C.sky, { frame: C.paper });
      at(500, 500, 1.55, 0, () => p.elephant()); p.sofa(20, 540, 300, C.petrol);
      person({ x: 116, y: 480, s: 0.86, wear: 'tee', top: C.mustard, armL: [-10, -50], armR: [24, -56], handR: 'grip', overR: (x, y) => p.phone(x, y - 24, 0.8, 0.1), legL: [-20, 116, 1], legR: [26, 116, -1], face: { hair: 'side', hairC: C.wood, eyes: 'half', px: -0.9, mouth: 'pout', look: -0.6 } }); person({ x: 232, y: 480, s: 0.86, wear: 'stripe', top: C.plum, armL: [-14, -40], armR: [14, -40], legL: [-20, 116, 1], legR: [26, 116, -1], face: { hair: 'bob', hairC: C.dark, skin: S[1], eyes: 'open', px: -1, mouth: 'smile', look: -0.8, raise: 1, sweat: 1 } });
    }],
    ['cannon', 'Angemessene Reaktion', 'Measured response', 't', [TOP], () => {
      sky(C.rose, C.olive, 440); 
      at(250, 430, 1, -0.16, () => { shape('M-150,-62C-190,-50 -190,40 -150,52L190,34C206,30 206,-44 190,-46Z', C.dark, { dx: -8, dy: -14 }); line('M150,-46V36M-60,-56V46', 6); ell(-184, -4, 17, 17, C.dark); rect(176, -58, 34, 104, C.dark); }); ell(240, 500, 78, 78, C.wood); ell(240, 500, 56, 56, C.olive, { line: 5, shade: false }); line('M240,440V560M180,500H300M198,458L282,542M282,458L198,542', 10, C.wood); ell(240, 500, 15, 15, C.mustard);
      line('M96,420q-20,-40 -50,-30', 5); p.burst(44, 388, 6, 22, 8, C.mustard, 5);
      person({ x: 90, y: 440, s: 0.9, wear: 'suit', top: C.rust, tie: false, armR: [40, -40], armL: [-52, -100], handL: 'fist', face: { form: 'pear', hair: 'bald', hairC: C.stone, tash: 1, eyes: 'squint', brow: -1, mouth: 'flat', look: 0.8, vein: 1 } });
      rect(560, 454, 260, 16, C.wood); rect(620, 470, 18, 140, C.wood); rect(740, 470, 18, 140, C.wood);
      at(680, 454, 0.62, 0, () => { line('M-10,-24V0M10,-24V0', 5, C.ochre); shape('M-44,-60C-46,-100 -4,-108 14,-80L70,-60L30,-24C0,-14 -40,-20 -44,-60Z', C.wood); shape('M-42,-70L-66,-62L-42,-56Z', C.mustard, { line: 4 }); flat('M-30,-40Q-10,-60 10,-40Q0,-20 -20,-24Z', C.sand); k.eye(-22, -78, 'dead', { s: 0.9, skin: C.wood, px: -0.4 }); });
    }],
    ['rug', 'Frisch geputzt', 'Spotless', 't', [TOP], () => {
      room(C.mauve, C.wood, 470, { light: 300 }); p.door(610, 170, 130, 300, C.petrol); 
      shape('M200,590C260,560 300,420 440,410C580,420 600,560 700,590Z', C.rust, { dx: -20 }); line('M250,574C310,540 340,450 440,440C540,450 560,540 640,574', 7, C.mustard); for (let i = 0; i < 9; i++) line(`M${204 + i * 61},590v14`, 5, C.sand); shape('M560,560l34,-20l20,26l-20,22Z', C.stone, { line: 4 }); line('M250,590l-20,-12M620,592l40,-6', 5); p.bottle(262, 598, C.pine, 0.7, 1.4); ell(664, 588, 16, 9, C.paper, { line: 4 }); shape('M300,560q-30,-8 -20,-26q26,-4 34,10Z', C.steel, { line: 4 });
      person({ x: 180, y: 400, s: 1.12, wear: 'tee', top: C.paper, armL: [-40, -30], armR: [80, -60], handL: 'grip', handR: 'grip', legL: [-30, 176], legR: [26, 172], overR: () => { line('M96,-120L20,160', 13); line('M96,-120L20,160', 6, C.ochre); shape('M4,140L44,150L52,196L-16,180Z', C.mustard); }, face: { form: 'round', hair: 'quiff', hairC: C.brick, eyes: 'open', px: 1, mouth: 'grin', look: 0.6, raise: 1, sweat: 2 } });
    }],
    ['leak', 'Provisorium', 'Temporary fix', 't', [TOP], () => {
      room(C.teal, C.wood, 490, { light: 520 }); flat('M470,-50C450,20 540,40 560,120C590,60 690,40 660,-50Z', C.ochre, 0.75); const d = (x, y) => k.drop(x, y, 1.3); d(562, 146); d(562, 182);
      at(562, 262, 1, 0, () => { shape('M-104,-40C-92,20 -40,40 0,40C40,40 92,20 104,-40Q78,-24 52,-40Q26,-24 0,-40Q-26,-24 -52,-40Q-78,-24 -104,-40Z', C.rust); line('M0,40V84q0,16 16,16', 7); }); d(562, 326); 
      shape('M508,356H616L574,392V414H550V392Z', C.steel); d(562, 436); line('M640,300L600,350M480,300L526,352', 4, C.stone); shape('M490,470C490,446 520,452 540,462L600,470C640,470 640,500 616,500H494Z', C.brick); line('M540,470l14,14M560,472l12,12', 4, C.paper); d(640, 516); p.plant(690, 588, 0.72);
      person({ x: 230, y: 420, s: 1.12, wear: 'tee', top: C.mustard, pants: C.night, armL: [-58, -40], armR: [104, -128], handR: 'open', angR: -0.4, face: { form: 'pear', hair: 'curls', hairC: C.wood, eyes: 'half', mouth: 'smirk', raise: 0.9, look: 0.6, stubble: 1 } });
    }],
    ['diet', 'Tag eins der Diät', 'Diet, day one', 't', [TOP], () => {
      room(C.moss, C.dark, 450, { light: 560 });
      bust(210, 290, 1.25, C.steel, { form: 'pear', hair: 'short', hairC: C.wood, eyes: 'dead', px: 1, mouth: 'frown', look: 0.8, bags: 1, brow: 0.6 }); bust(580, 280, 1.25, C.rust, { form: 'round', hair: 'curls', skin: S[2], eyes: 'happy', mouth: 'grin', blush: 1 });
      rect(-20, 460, 840, 26, C.wood); rect(-20, 486, 840, 130, mix(C.wood, INK, 0.25));
      ell(210, 456, 124, 20, C.paper); shape('M194,448C190,428 210,420 226,432C240,440 232,452 214,452Z', C.moss, { line: 4 }); line('M200,448L226,434', 3); line('M60,458V396M50,396v18M60,396v18M70,396v18', 5, C.stone);
      ell(580, 458, 140, 20, C.paper); const lay = [[C.ochre, 28], [C.rust, 14], [C.moss, 12], [C.wood, 26], [C.mustard, 12], [C.moss, 12], [C.wood, 26], [C.mustard, 12]]; let y = 452; for (const [c, h] of lay) { rect(490, y - h, 180, h, c, { r: 10 }); y -= h; } shape(`M490,${y}C490,${y - 74} 670,${y - 74} 670,${y}Z`, C.ochre); line(`M540,${y - 34}l8,3M580,${y - 44}l8,3M620,${y - 34}l8,3`, 5, C.cream);
      for (const x of [480, 684]) hand([x, 360], x < 580 ? 0 : Math.PI, 'open', S[2]);
    }],
    ['umbrella', 'Persönliches Wetter', 'Personal weather', 't', [cap(300, 14, 480, 110)], () => {
      sky(C.mustard, C.olive, 470); ell(690, 210, 54, 54, C.rust); p.burst(690, 210, 72, 100, 12, C.rust, 7);
      p.smoke(190, 110, 1.9, C.steel); for (let i = 0; i < 16; i++) line(`M${84 + (i % 8) * 32},${210 + Math.floor(i / 8) * 150 + (i % 3) * 30}l-10,34`, 5, C.steel);
      person({ x: 200, y: 412, s: 1.04, wear: 'suit', top: C.petrol, armL: [-50, 26], armR: [54, -80], handR: 'grip', overR: (x, y) => { line(`M${x + 2},${y + 24}V${y - 100}`, 9); line(`M${x + 2},${y - 100}L${x - 50},${y - 160}M${x + 2},${y - 100}L${x + 60},${y - 154}M${x + 2},${y - 100}V${y - 168}`, 5); shape(`M${x - 50},${y - 160}Q${x - 20},${y - 130} ${x + 2},${y - 130}L${x + 2},${y - 168}Z`, INK, { line: 4 }); }, face: { form: 'long', hair: 'side', hairC: C.dark, eyes: 'dead', mouth: 'flat', look: 0.4, bags: 1 } });
      person({ x: 560, y: 440, s: 0.9, wear: 'hawaii', top: C.teal, pants: C.sand, shorts: true, armL: [-60, -40], armR: [58, -110], handR: 'grip', overR: (x, y) => { shape(`M${x - 14},${y - 20}L${x + 2},${y + 14}L${x + 18},${y - 20}Z`, C.ochre, { line: 4 }); ell(x + 2, y - 32, 20, 18, C.rose, { line: 4 }); }, face: { form: 'round', hair: 'bun', hairC: C.ochre, shades: 1, mouth: 'smile', look: -0.5 } });
    }],

    /* ---------- party */
    ['early', 'Pünktlich um acht', 'Eight sharp', 'b', [BOTTOM], () => {
      room(C.plum, C.dark, 480, { light: 400 }); line('M-20,120Q200,190 400,130T820,120', 5); for (let i = 0; i < 12; i++) { const x = 10 + i * 70; const y = 134 + Math.sin(i * 1.05 + 0.4) * 22; poly([[x - 16, y], [x + 16, y], [x, y + 32]], [C.rust, C.mustard, C.teal, C.rose][i % 4], { line: 4 }); }
      p.balloon(110, 300, C.rust, 1.1); p.balloon(690, 420, C.teal, 1.1, true); p.balloon(180, 350, C.mustard, 1); p.clockFace(630, 250, 40, 11, 20);
      p.counter(480, 440, 280, 170, C.wood); p.bowl(560, 440, C.steel, 0.9); for (let i = 0; i < 5; i++) shape(`M${520 + i * 18},408l10,-20l14,16Z`, C.mustard, { line: 3 }); p.bottle(660, 440, C.pine, 1); p.bottle(700, 440, C.brick, 1);
      person({ x: 330, y: 420, s: 1.1, wear: 'shirt', top: C.mustard, tieC: C.petrol, armL: [-26, -20], armR: [40, -56], handR: 'grip', overR: (x, y) => { line(`M${x},${y - 4}L${x + 30},${y - 60}`, 9); line(`M${x},${y - 4}L${x + 30},${y - 60}`, 4, C.rust); }, face: { form: 'long', hair: 'side', hairC: C.wood, hat: 'party', eyes: 'dead', mouth: 'flat', bags: 1, look: 0.2 } });
    }],
    ['daddance', 'Er kann es noch', 'He still has it', 'b', [BOTTOM], () => {
      room(C.night, C.plum, 480, { light: 400 }); poly([[400, -40], [120, 600], [330, 600]], C.mauve, { line: 0, shade: false }); poly([[400, -40], [480, 600], [700, 600]], C.petrol, { line: 0, shade: false }); line('M400,-40V40', 4); p.burst(400, 66, 36, 58, 10, C.paper, 4); ell(400, 66, 28, 28, C.stone); line('M374,58h52M374,74h52M390,42v48M410,42v48', 2.6); 
      const cr = (x, y, c, f) => bust(x, y, 0.95, c, { eyes: 'half', mouth: 'flat', ...f }); cr(90, 380, C.dark, { hair: 'long', hairC: C.ochre, look: 0.8, eyes: 'wide' }); cr(210, 400, C.brick, { hair: 'curls', skin: S[2], look: 0.7, mouth: 'wavy' }); cr(620, 400, C.dark, { hair: 'spiky', hairC: C.rust, look: -0.8, eyes: 'shut', mouth: 'frown' }); cr(730, 380, C.teal, { hair: 'bob', look: -0.8, mouth: 'o', eyes: 'wide' });
      person({ x: 410, y: 430, s: 1.14, rot: -0.08, wear: 'shirt', tie: true, top: C.sand, tieC: C.rust, pants: C.wood, belly: 22, armL: [-116, -60, 1], armR: [92, -214], handL: 'fist', handR: 'point', angR: -1, legL: [-90, 120, 1], legR: [40, 158, -1], face: { form: 'round', hair: 'bald', hairC: C.wood, tash: 1, eyes: 'shut', mouth: 'smile', raise: 1, sweat: 2, tilt: 0.16, blush: 1 } });
      p.burst(530, 176, 24, 44, 6, C.mustard, 6);
    }],
    ['kitchen', 'Wo die Party ist', 'Where the party is', 't', [tag(20, 34, 330, 62, -0.03), tag(440, 34, 330, 62, 0.02)], () => {
      g.fillStyle = C.plum; g.fillRect(-50, -50, 470, 700); g.fillStyle = C.ochre; g.fillRect(420, -50, 430, 700); flat('M120,-50H280L370,520H30Z', C.mauve, 0.5); rect(-50, 510, 470, 140, C.dark); rect(420, 510, 430, 140, C.brick); 
      line('M200,-50V130', 4); ell(200, 170, 44, 44, C.stone); clipped((() => { const q = new Path2D(); q.arc(200, 170, 44, 0, 7); return q; })(), () => { line('M150,150H250M150,170H250M150,190H250M170,120V220M185,120V220M200,120V220M215,120V220M230,120V220', 2.6); }); rect(40, 380, 80, 130, INK); ell(80, 420, 22, 22, C.steel, { line: 4 }); ell(80, 474, 28, 28, C.steel, { line: 4 }); rect(300, 380, 80, 130, INK); ell(340, 420, 22, 22, C.steel, { line: 4 }); ell(340, 474, 28, 28, C.steel, { line: 4 }); line('M190,470q20,-10 30,0q10,10 30,0', 5, C.grey);
      const h1 = [[480, 230, 'curls', 1, C.teal], [570, 210, 'short', 0, C.rust], [660, 220, 'bob', 2, C.mustard], [750, 236, 'bald', 0, C.night], [520, 330, 'bun', 0, C.plum], [620, 320, 'afro', 3, C.petrol], [715, 336, 'side', 1, C.brick], [476, 430, 'quiff', 0, C.steel], [572, 430, 'long', 2, C.rose], [668, 440, 'beanie', 0, C.olive], [762, 436, 'pony', 0, C.dark]];
      h1.forEach(([x, y, hair, sk, c], i) => bust(x, y, 0.8, c, { hair, skin: S[sk], hairC: [C.dark, C.wood, C.ochre, C.brick][i % 4], eyes: ['happy', 'half', 'open', 'squint'][i % 4], mouth: ['grin', 'talk', 'smile', 'smirk', 'o'][i % 5], look: ((i * 7) % 5) / 2.5 - 1, form: ['long', 'round', 'square', 'thin'][i % 4] }));
      rect(412, -60, 18, 720, C.paper, { r: 0 }); p.glass(620, 470, C.mustard, 0.9); p.bottle(520, 520, C.pine, 0.9);
    }],
    ['exit', 'Heimlicher Abgang', 'Silent exit', 't', [cap(20, 14, 440, 120)], () => {
      room(C.brick, C.dark, 500, { light: 180 }); line('M-20,150Q120,200 260,150T520,160', 5); for (let i = 0; i < 7; i++) poly([[20 + i * 72, 168 + (i % 2) * 10], [52 + i * 72, 168 + (i % 2) * 10], [36 + i * 72, 204 + (i % 2) * 10]], [C.mustard, C.teal, C.rose][i % 3], { line: 4 });
      bust(80, 340, 0.95, C.teal, { hair: 'bob', hairC: C.ochre, eyes: 'happy', mouth: 'grin', look: 0.5, hat: 'party' }); bust(210, 350, 0.95, C.mustard, { hair: 'short', skin: S[2], eyes: 'happy', mouth: 'talk', look: -0.6 }); bust(320, 344, 0.9, C.plum, { hair: 'bald', hairC: C.wood, form: 'round', eyes: 'shut', mouth: 'scream', look: -0.4 }); rect(-20, 480, 400, 20, C.wood);
      p.windowBox(470, 80, 290, 380, C.night, { frame: C.paper, cross: false, view: () => { ell(700, 150, 26, 26, C.paper, { line: 4 }); } });
      person({ x: 560, y: 400, s: 1.02, lean: 0.34, wear: 'suit', tie: false, top: C.dark, pants: C.steel, legL: [-90, 150, -1], legR: [120, 40, -1], armL: [-62, -10], armR: [156, -90], handL: 'grip', handR: 'flat', overL: (x, y) => { shape(`M${x - 24},${y + 8}h40l10,54h-60Z`, C.wood, { line: 4 }); }, face: { form: 'long', hair: 'beanie', hairC: C.rust, eyes: 'wide', px: -1, mouth: 'teeth', look: -0.6, sweat: 1 } });
    }],
    ['karaoke', 'Mit Gefühl', 'With feeling', 't', [TOP], () => {
      room(C.petrol, C.dark, 470, { light: 330 }); flat('M250,-50H410L560,520H90Z', C.mustard, 0.25); p.monitor(650, 220, 220, 150, C.plum); line('M570,206h160M570,232h110', 7, C.paper); line('M570,206h70', 7, C.mustard);
      person({ x: 320, y: 420, s: 1.14, lean: -0.24, wear: 'dress', top: C.rust, accent: C.mustard, legL: [-20, 160], legR: [60, 156], armL: [-110, -100], handL: 'open', angL: -2.6, armR: [14, -150], handR: 'grip', overR: (x, y) => { line(`M${x + 6},${y + 6}l16,30`, 14, INK); ell(x - 2, y - 14, 15, 15, C.stone, { line: 4 }); }, face: { form: 'round', hair: 'long', hairC: C.dark, eyes: 'shut', mouth: 'scream', brow: 1, raise: 1, my: 2 } });
      line('M160,170v36a10,8 0 1 1 -8,-8M500,130v36a10,8 0 1 1 -8,-8', 6, C.paper);
      at(120, 590, 1.1, 0, () => p.catSit(C.stone, { kind: 'wide', mouth: 'open' })); bust(560, 480, 1.05, C.mustard, { form: 'square', hair: 'short', skin: S[1], eyes: 'squint', mouth: 'teeth', look: -0.5, brow: 1 }); hand([506, 484], -1.1, 'flat', S[1]); hand([614, 484], -2, 'flat', S[1]); bust(700, 490, 1.05, C.mauve, { form: 'long', hair: 'bun', hairC: C.ochre, eyes: 'shut', mouth: 'frown', look: -0.4 }); hand([646, 494], -1.1, 'flat', S[0]); hand([752, 494], -2, 'flat', S[0]);
    }],
    ['speech', 'Nur ein paar Worte', 'Just a few words', 't', [TOP], () => {
      room(C.mauve, C.brick, 470, { light: 200 });
      person({ x: 180, y: 400, s: 1.12, wear: 'suit', top: C.night, tie: false, armL: [-56, -120], handL: 'grip', armR: [86, -110], handR: 'grip', overL: (x, y) => p.glass(x, y - 2, C.mustard, 0.9), face: { form: 'thin', hair: 'side', hairC: C.brick, glasses: 1, eyes: 'open', py: 1, mouth: 'talk', look: 0.3, raise: 1 }, torsoExtra: () => shape('M0,-116L-20,-126V-104ZM0,-116L20,-126V-104Z', C.rust, { line: 3 }) });
      shape('M236,250H316V480C316,560 400,570 460,556S600,530 660,560S800,560 860,540V584C800,604 720,610 650,602S520,574 450,600S236,610 236,480Z', C.paper, { line: 5 }); for (let i = 0; i < 9; i++) line(`M250,${272 + i * 24}h${i % 3 ? 52 : 38}`, 4, C.grey); line('M340,560l60,16M440,578l70,-14M560,554l70,14M700,582l80,-2', 4, C.grey);
      rect(400, 420, 420, 22, C.paper); shape('M400,440H820V520H400Z', C.paper);
      const z = (x, c, f, r) => at(x, 380, 1, r, () => { shape('M-60,40C-60,0 60,0 60,40Z', c); head({ s: 0.95, eyes: 'shut', mouth: 'o', ...f }); }); z(470, C.teal, { hair: 'bald', hairC: C.grey, form: 'round' }, -1.1); z(610, C.rust, { hair: 'bob', hairC: C.dark, skin: S[2] }, 0.9); z(740, C.mustard, { hair: 'bun', hairC: C.ochre, tilt: 0.2 }, 0.3); p.zzz(500, 310, 1); p.zzz(650, 300, 0.9); p.glass(545, 420, C.mustard, 0.8);
    }],
    ['nightmorning', 'Vorher, nachher', 'Before and after', 't', [cap(10, 14, 380, 96), cap(410, 14, 380, 96)], () => {
      p.split(() => { g.fillStyle = C.plum; g.fillRect(-50, -50, 460, 700); p.burst(200, 300, 150, 420, 14, C.mauve, 16); person({ x: 200, y: 440, s: 1.16, wear: 'suit', top: C.mustard, tie: false, pants: INK, armL: [-84, -150], handL: 'point', angL: -2.1, armR: [64, -76], handR: 'grip', overR: (x, y) => p.glass(x, y - 4, C.rust, 1), face: { form: 'long', hair: 'quiff', hairC: C.dark, shades: 1, mouth: 'grin', skin: S[1], raise: 0.6 } }); },
        () => { g.fillStyle = C.stone; g.fillRect(-50, -50, 500, 700); flat('M-50,480H500V700H-50Z', C.grey); line('M-50,480H500', 5); person({ x: 196, y: 446, s: 1.16, lean: 0.1, wear: 'suit', top: C.mustard, tie: false, pants: INK, armL: [-50, 30], armR: [22, -196, 1], handR: 'open', angR: -2.4, back: '', face: { form: 'long', hair: 'spiky', hairC: C.dark, eyes: ['dead', 'shut'], bags: 1, mouth: 'wavy', skin: S[1], green: 1, stubble: 1, tilt: 0.12 } }); at(70, 590, 1, 0, () => p.bottle(0, 0, C.pine, 0.9, 1.5)); });
    }],
    ['campsite', 'Urlaub: Plan und Praxis', 'Holiday: plan and reality', 't', [cap(10, 14, 380, 96), cap(410, 14, 380, 96)], () => {
      p.split(() => { g.fillStyle = C.sky; g.fillRect(-50, -50, 460, 700); ell(320, 180, 44, 44, C.mustard); shape('M-60,380H420V480H-60Z', C.teal); shape('M-60,460Q180,430 420,470V700H-60Z', C.sand); line('M80,500C90,400 70,320 110,240', 20); line('M80,500C90,400 70,320 110,240', 10, C.wood); for (const r of [-1.7, -0.9, 0, 0.9, 1.6]) at(110, 240, 1, r, () => shape('M0,0C-20,-40 -10,-90 10,-110C24,-70 20,-30 0,0Z', C.moss, { line: 4 })); person({ x: 246, y: 404, s: 0.94, wear: 'hawaii', top: C.rust, pants: C.paper, shorts: true, barefoot: true, armL: [-60, -20], armR: [62, -100], handR: 'grip', overR: (x, y) => p.glass(x, y - 4, C.mustard, 1), face: { form: 'round', hair: 'pony', hairC: C.ochre, shades: 1, mouth: 'grin' } }); },
        () => { g.fillStyle = C.night; g.fillRect(-50, -50, 500, 700); shape('M-60,470Q180,450 460,474V700H-60Z', C.wood); for (let i = 0; i < 22; i++) line(`M${(i * 67) % 400},${130 + ((i * 97) % 340)}l-14,44`, 5, C.steel); shape('M60,520L200,270L370,520Z', C.moss); shape('M150,520L200,290L250,520Z', INK, { line: 4 }); line('M200,270q40,30 60,90', 5, C.grey); head({ x: 200, y: 420, s: 0.95, form: 'round', hair: 'pony', hairC: C.ochre, eyes: 'dead', bags: 1, mouth: 'frown', nose: 'round' }); shape('M130,520C130,480 270,480 270,520Z', C.rust); ell(90, 556, 60, 14, C.petrol); ell(320, 566, 50, 12, C.petrol); });
    }],
    ['cake', 'Rezept und Ergebnis', 'Recipe and result', 't', [cap(10, 14, 380, 96), cap(410, 14, 380, 96)], () => {
      const table = (c, w) => { g.fillStyle = c; g.fillRect(-50, -50, 500, 700); flat('M60,-50H330L420,470H-20Z', C.paper, 0.14); rect(-60, 470, 520, 26, w); rect(-60, 496, 520, 160, mix(w, INK, 0.3)); };
      p.split(() => { table(C.teal, C.wood); shape('M200,470L150,452H250Z', C.stone); ell(200, 446, 140, 16, C.paper); for (const [w, y, c] of [[220, 366, C.rose], [160, 290, C.paper], [104, 218, C.rose]]) { rect(200 - w / 2, y, w, 78, c, { r: 6 }); let d = `M${200 - w / 2},${y + 4}`; for (let i = 0; i < w / 20; i++) d += 'q10,28 20,0'; line(d, 6, C.brick); } ell(200, 204, 14, 14, C.rust); line('M200,192q4,-16 16,-20', 4); p.burst(200, 200, 60, 84, 8, C.mustard, 6); },
        () => { table(C.brick, C.wood); ell(200, 456, 160, 16, C.paper); shape('M60,450C70,380 130,400 150,340C170,300 230,330 250,370C290,380 330,410 340,450Z', C.rose); shape('M120,410C130,350 180,300 220,330C260,340 250,380 290,400C250,430 160,440 120,410Z', C.paper); line('M150,390q10,40 0,56M230,390q14,40 4,58M280,410q8,24 0,40', 9, C.brick); at(180, 350, 1.1, -0.2, () => { k.eye(-16, 0, 'dead', { skin: C.paper }); k.eye(20, 6, 'half', { skin: C.paper }); line('M-10,28Q6,18 22,30', 5); }); ell(286, 436, 14, 14, C.rust); p.smoke(230, 250, 0.7, C.grey, 0.8); at(330, 330, 1, 0.5, () => rect(-10, -60, 16, 60, C.paper)); });
    }],
    ['january', 'Gute Vorsätze', 'New Year’s resolutions', 't', [cap(10, 14, 380, 96), cap(410, 14, 380, 96)], () => {
      p.split(() => { g.fillStyle = C.sky; g.fillRect(-50, -50, 500, 700); shape('M-60,470H460V700H-60Z', C.paper); p.tree(70, 480, 0.9, C.pine); person({ x: 220, y: 408, s: 1.02, lean: 0.2, wear: 'hoodie', top: C.rust, pants: INK, legL: [-90, 96, 1], legR: [60, 150, -1], armL: [-40, -50], armR: [78, -90], face: { form: 'long', hair: 'short', hairC: C.wood, hat: 'band', hatC: C.mustard, eyes: 'open', mouth: 'grin', look: 0.6, brow: -0.6 } }); p.speed(90, 330, 50); },
        () => { g.fillStyle = C.plum; g.fillRect(-50, -50, 500, 700); shape('M-60,500H460V700H-60Z', C.dark); p.sofa(30, 540, 350, C.petrol); person({ x: 200, y: 484, s: 1.02, wear: 'hoodie', top: C.rust, pants: INK, belly: 14, legL: [-60, 100, 1], legR: [60, 100, -1], armL: [-10, -44], armR: [50, -120], handR: 'grip', overL: (x, y) => { shape(`M${x - 34},${y - 40}h64l-6,62h-52Z`, C.mustard); for (let i = 0; i < 4; i++) shape(`M${x - 26 + i * 14},${y - 40}l8,-18l12,16Z`, C.ochre, { line: 3 }); }, overR: (x, y) => shape(`M${x - 6},${y - 16}l10,-20l14,18Z`, C.ochre, { line: 3 }), face: { form: 'long', hair: 'short', hairC: C.wood, hat: 'band', hatC: C.mustard, eyes: 'half', mouth: 'pout', bags: 1, stubble: 1 } }); });
    }],
  ];
};
