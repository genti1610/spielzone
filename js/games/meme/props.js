// Caption Clash: animals and things for the scenes. Same units and same line as draw.js.
import { C, INK, SKIN, mix } from './draw.js';

export function createProps(k) {
  const { g, shape, line, rect, ell, poly, flat, at, clipped, eye, dots } = k;

  const eyes = (gap, y, kind, o = {}) => { eye(-gap, y, kind, o); eye(gap, y, kind, o); };

  /* ---------- animals: origin between the feet unless noted */

  /** Cat head at 0,0, about 90 wide. */
  function catHead(c = C.dark, o = {}) {
    const { kind = 'half', px = 0, py = 0, mouth = 'flat', brow = 0 } = o;
    shape('M-44,-8L-46,-58L-18,-38Q0,-44 18,-38L46,-58L44,-8C48,28 26,40 0,40C-26,40 -48,28 -44,-8Z', c, { dx: -8 });
    flat('M-38,-24L-39,-46L-25,-36ZM38,-24L39,-46L25,-36Z', C.rose);
    if (o.patch) flat('M4,-36Q30,-40 40,-18Q42,8 20,10Q4,4 4,-36Z', o.patch, 0.9);
    ell(0, 20, 21, 14, mix(c, C.paper, 0.75), { line: 0, shade: false });
    eyes(19, -4, kind, { px, py, skin: c, white: '#e6d27a', s: 1.05 });
    if (brow) line(`M-32,${-22 + brow * 4}L-10,${-20 - brow * 4}M10,${-20 - brow * 4}L32,${-22 + brow * 4}`, 5);
    flat('M-6,11H6L0,17Z', INK);
    if (mouth === 'flat') line('M0,17V22M-10,27Q-5,21 0,22Q5,21 10,27', 3.6);
    if (mouth === 'smile') line('M0,17V21M-11,20Q-6,27 0,22Q6,27 11,20', 3.6);
    if (mouth === 'open') shape('M-9,21H9Q8,36 0,36Q-8,36 -9,21Z', '#5c1a22', { line: 3, shade: false });
    line('M-26,16L-58,10M-26,22L-57,26M26,16L58,10M26,22L57,26', 2.4, mix(c, C.paper, 0.45));
  }
  function catSit(c = C.dark, o = {}) {
    line('M40,-12C92,-6 96,-62 72,-76', 17); line('M40,-12C92,-6 96,-62 72,-76', 8, c);
    shape('M-46,0C-54,-60 -34,-110 0,-112C34,-110 54,-60 46,0Z', c, { dx: -12 });
    shape('M-26,2C-30,-40 -22,-60 -14,-62L-6,2Z', c, { line: 4 });
    shape('M26,2C30,-40 22,-60 14,-62L6,2Z', c, { line: 4 });
    at(0, -136, 1, o.tilt || 0, () => catHead(c, o));
  }
  function catLoaf(c = C.ochre, o = {}) {
    line('M80,-12C120,0 126,-30 108,-40', 17); line('M80,-12C120,0 126,-30 108,-40', 8, c);
    shape('M-92,0C-104,-60 -60,-84 0,-84C60,-84 104,-60 92,0Z', c, { dx: -12 });
    if (o.stripes) line('M10,-80Q16,-62 8,-48M40,-76Q46,-60 38,-46M66,-62Q70,-50 62,-38', 7, mix(c, INK, 0.45));
    at(o.hx ?? -46, -78, 1, o.tilt || 0, () => catHead(c, o));
  }

  function dogHead(c = C.wood, o = {}) {
    const { kind = 'half', px = 0, py = 0, tongue = false, brow = 0 } = o;
    shape('M-40,-30C-40,-62 40,-62 40,-30C46,2 40,36 0,38C-40,36 -46,2 -40,-30Z', c, { dx: -8 });
    shape('M-36,-46C-72,-52 -70,14 -50,18C-36,12 -40,-16 -30,-36Z', mix(c, INK, 0.4), { line: 4.6 });
    shape('M36,-46C72,-52 70,14 50,18C36,12 40,-16 30,-36Z', mix(c, INK, 0.4), { line: 4.6 });
    if (tongue) shape('M-6,34C-8,62 20,62 16,32Z', C.coral, { line: 3.4 });
    shape('M-26,18C-26,-8 26,-8 26,18C28,40 -28,40 -26,18Z', mix(c, C.paper, 0.6), { line: 3.6 });
    eyes(17, -18, kind, { px, py, skin: c });
    if (brow) line(`M-28,${-38 + brow * 5}L-9,${-37 - brow * 5}M9,${-37 - brow * 5}L28,${-38 + brow * 5}`, 5);
    shape('M-12,0C-12,-8 12,-8 12,0C10,10 -10,10 -12,0Z', INK, { line: 0, shade: false });
    line(o.smile ? 'M0,10V18M-15,18Q-7,28 0,18Q7,28 15,18' : 'M0,10V20M-13,26Q-6,18 0,20Q6,18 13,26', 3.6);
  }
  function dogSit(c = C.wood, o = {}) {
    line('M44,-10C80,-16 84,-44 78,-58', 19); line('M44,-10C80,-16 84,-44 78,-58', 10, c);
    shape('M-46,0C-58,-54 -38,-122 0,-124C38,-122 58,-54 46,0Z', c, { dx: -12 });
    flat('M-20,-100Q0,-80 20,-100Q22,-50 0,-36Q-22,-50 -20,-100Z', mix(c, C.paper, 0.55));
    shape('M-32,2C-34,-40 -26,-64 -18,-66L-8,2Z', c, { line: 4 }); shape('M32,2C34,-40 26,-64 18,-66L8,2Z', c, { line: 4 });
    if (o.collar) rect(-28, -122, 56, 13, o.collar, { line: 4, r: 6 });
    at(0, -150, 1.05, o.tilt || 0, () => dogHead(c, o));
  }

  function pigeon(c = C.steel, o = {}) {
    line('M-10,-24V0M-10,0L-24,4M-10,0L4,4M12,-24V0M12,0L-2,4M12,0L26,4', 5, C.coral);
    shape('M46,-60L104,-34L98,-20L36,-24Z', mix(c, INK, 0.3));
    shape('M-46,-66C-50,-28 -14,-12 26,-18C62,-26 64,-70 24,-82C-4,-90 -44,-90 -46,-66Z', c);
    shape('M-46,-62C-52,-100 -52,-132 -26,-136C2,-136 4,-104 6,-80C-10,-56 -34,-52 -46,-62Z', mix(c, C.pine, 0.35), { dx: -5 });
    shape('M-2,-70C34,-84 66,-60 76,-38C40,-26 4,-34 -2,-70Z', mix(c, INK, 0.18), { line: 4 }); line('M30,-46L62,-42M24,-56L58,-52', 4);
    shape('M-44,-118L-70,-108L-45,-104Z', C.mustard, { line: 4 });
    eye(-30, -116, o.kind || 'open', { px: -0.3, s: 0.85, skin: c, white: C.coral, ...o });
    if (o.tie) shape('M-34,-74L-22,-76L-22,-66L-14,-34L-26,-24L-36,-36L-32,-66Z', C.rust, { line: 3.6 });
  }

  function goose(o = {}) {
    const c = C.paper;
    line('M-16,-40V0M-16,0L-40,5M-16,0L-4,5M20,-40L32,-4M32,-4L10,3M32,-4L46,2', 7, C.mustard);
    shape('M-60,-74C-60,-30 -10,-24 40,-34C80,-44 98,-84 112,-104C70,-104 60,-108 20,-110C-20,-112 -60,-110 -60,-74Z', c, { dx: -10 });
    shape('M-4,-100C40,-120 80,-104 96,-96C76,-60 20,-48 -4,-100Z', C.stone, { line: 4 }); line('M24,-74Q50,-70 70,-84', 4);
    shape('M-58,-66C-70,-110 -108,-130 -112,-172C-114,-206 -74,-212 -68,-182C-64,-150 -24,-130 -22,-92Z', c, { dx: -6 });
    if (o.honk) { shape('M-108,-190L-160,-200L-112,-176Z', C.mustard, { line: 4 }); shape('M-108,-176L-150,-160L-104,-166Z', C.mustard, { line: 4 }); shape('M-112,-180L-134,-180L-108,-172Z', C.rust, { line: 0, shade: false }); } else shape('M-108,-190L-156,-178L-108,-168Z', C.mustard, { line: 4 });
    eye(-90, -184, 'squint', { px: -0.5, s: 0.8, skin: c }); line('M-106,-200L-80,-192', 6);
  }

  function sheep(o = {}) {
    line('M-40,-30V0M-20,-26V2M24,-26V2M44,-30V0', 12); 
    const p = new Path2D();
    for (const [x, y, r] of [[-54, -66, 28], [-34, -92, 28], [0, -100, 30], [34, -92, 28], [56, -66, 28], [38, -44, 28], [0, -40, 30], [-38, -44, 28], [0, -70, 44]]) { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); }
    shape(p, o.c || C.cream);
    if (o.bare) { shape('M4,-104C54,-108 76,-80 70,-54C64,-26 30,-24 4,-26Z', C.rose, { line: 4 }); line('M26,-80l8,3M46,-64l8,3M24,-50l8,3', 3); }
    at(o.hx ?? -76, o.hy ?? -100, 1, 0, () => {
      shape('M-28,-30C-28,-46 28,-46 28,-30C30,10 18,36 0,36C-18,36 -30,10 -28,-30Z', C.dark);
      shape('M-26,-22L-54,-12L-28,-6ZM26,-22L54,-12L28,-6Z', C.dark, { line: 4 });
      eyes(13, -12, o.kind || 'half', { px: o.px || 0, skin: C.dark, s: 0.9 });
      line(o.smile ? 'M-10,18Q0,26 10,18' : 'M-10,22Q0,16 10,22', 3.6, C.stone);
      if (!o.noWool) { const w = new Path2D(); for (const [x, y] of [[-16, -40], [0, -46], [16, -40]]) { w.moveTo(x + 14, y); w.arc(x, y, 14, 0, 7); } shape(w, o.c || C.cream, { line: 4 }); }
      o.hat?.();
    });
  }

  function penguin(o = {}) {
    shape('M-30,2L-50,8H-6ZM30,2L50,8H6Z', C.mustard, { line: 4 });
    shape('M0,-196C56,-196 58,-130 60,-90C64,-30 50,0 0,0C-50,0 -64,-30 -60,-90C-58,-130 -56,-196 0,-196Z', C.dark);
    shape('M0,-124C36,-120 42,-80 40,-54C38,-20 24,-8 0,-8C-24,-8 -38,-20 -40,-54C-42,-80 -36,-120 0,-124Z', C.paper, { line: 3 });
    shape('M-56,-120C-84,-96 -84,-60 -74,-38C-62,-50 -56,-70 -56,-120ZM56,-120C84,-96 84,-60 74,-38C62,-50 56,-70 56,-120Z', C.dark, { line: 4 });
    flat('M-34,-160Q-18,-176 -4,-152Q-6,-134 -20,-134Q-38,-136 -34,-160ZM34,-160Q18,-176 4,-152Q6,-134 20,-134Q38,-136 34,-160Z', C.paper);
    eyes(18, -154, o.kind || 'half', { px: o.px || 0, s: 0.85, skin: C.stone });
    shape('M-12,-140H12L0,-118Z', C.mustard, { line: 4 });
    if (o.bow) { shape('M0,-108L-24,-120V-96ZM0,-108L24,-120V-96Z', C.rust, { line: 4 }); }
  }

  function raccoonHead(o = {}) {
    const c = C.grey;
    for (const s of [-1, 1]) { ell(s * 34, -34, 16, 17, c); ell(s * 34, -33, 8, 9, C.dark, { line: 0, shade: false }); }
    shape('M-46,-8C-46,-48 46,-48 46,-8C50,14 22,36 0,40C-22,36 -50,14 -46,-8Z', c, { dx: -8 });
    flat('M-46,-8C-40,-22 -12,-20 -6,-8C-10,14 -30,18 -48,4ZM46,-8C40,-22 12,-20 6,-8C10,14 30,18 48,4Z', C.dark);
    flat('M-14,12Q0,-6 14,12Q12,34 0,38Q-12,34 -14,12Z', C.paper);
    eyes(20, -4, o.kind || 'half', { px: o.px || 0, py: o.py || 0, skin: C.dark, s: 0.95 });
    ell(0, 16, 7, 5, INK, { line: 0, shade: false }); line('M-9,29Q0,24 9,29', 3.4);
  }

  function slothHead(o = {}) {
    const c = C.wood;
    shape('M-48,0C-50,-56 50,-56 48,0C48,38 24,46 0,46C-24,46 -48,38 -48,0Z', c, { dx: -8 });
    shape('M-36,4C-38,-36 38,-36 36,4C34,34 18,38 0,38C-18,38 -34,34 -36,4Z', C.sand, { line: 3 });
    flat('M-34,-14Q-22,-20 -8,-6Q-16,10 -42,16ZM34,-14Q22,-20 8,-6Q16,10 42,16Z', C.dark);
    eyes(17, -4, 'dead', { px: o.px || 0, skin: C.dark, s: 0.85 });
    ell(0, 10, 9, 6, INK, { line: 0, shade: false }); line('M-17,20Q0,34 17,20', 4);
  }

  function llamaHead(o = {}) {
    const c = C.cream;
    shape('M-36,190C-40,90 -30,40 -28,0L28,0C30,40 40,90 36,190Z', c, { dx: -12 });
    shape('M-22,-56C-40,-100 -30,-112 -22,-110C-12,-104 -8,-80 -8,-58ZM22,-56C40,-100 30,-112 22,-110C12,-104 8,-80 8,-58Z', c);
    const w = new Path2D(); for (const [x, y, r] of [[-24, -48, 17], [0, -58, 20], [24, -48, 17]]) { w.moveTo(x + r, y); w.arc(x, y, r, 0, 7); }
    shape('M-36,-34C-36,-62 36,-62 36,-34C40,0 30,20 26,38C22,58 -22,58 -26,38C-30,20 -40,0 -36,-34Z', c);
    shape(w, mix(c, C.wood, 0.25), { line: 4 });
    shape('M-24,32C-26,8 26,8 24,32C26,58 -26,58 -24,32Z', mix(c, C.wood, 0.3), { line: 4 });
    line('M-8,24l5,4M8,24l-5,4M-16,42Q-4,48 0,38Q4,48 16,42', 4);
    eyes(23, -14, o.kind || 'half', { px: o.px || 0, py: o.py || 0, skin: c, s: 1.1 });
    if (o.tooth) shape('M-9,44H0V54H-9ZM0,44H9V54H0Z', C.paper, { line: 2.6, shade: false });
  }

  function hen(o = {}) {
    line('M-8,-26V0M-8,0L-22,4M-8,0L4,4M14,-26V0M14,0L0,4M14,0L28,4', 5, C.mustard);
    shape('M-40,-70C-52,-20 -10,-14 20,-18C58,-24 70,-70 84,-100C60,-104 40,-84 22,-76C6,-90 2,-108 -2,-128C-8,-152 -44,-150 -46,-124C-48,-106 -36,-94 -40,-70Z', o.c || C.paper);
    shape('M-40,-142C-48,-160 -34,-164 -30,-154C-28,-170 -12,-168 -14,-154C-4,-162 4,-150 -6,-138Z', C.rust, { line: 4 });
    shape('M-45,-128L-68,-120L-44,-112Z', C.mustard, { line: 4 }); shape('M-46,-112C-54,-100 -44,-90 -38,-98C-34,-104 -40,-110 -46,-112Z', C.rust, { line: 3.4 });
    eye(-26, -126, o.kind || 'wide', { px: -0.4, s: 0.8 });
    shape('M2,-60C24,-74 50,-62 58,-52C40,-30 10,-30 2,-60Z', C.stone, { line: 4 });
  }

  function fish(c = C.rust, o = {}) {
    shape('M30,0L72,-28Q62,0 72,28Z', c); shape('M-8,-26Q8,-54 30,-22Z', c, { line: 4 });
    shape('M-52,2C-38,-38 14,-38 40,0C14,36 -38,38 -52,2Z', c);
    line('M-10,-24Q-2,0 -10,24', 3.6); eye(-28, -6, o.kind || 'half', { px: -0.3, skin: c, s: 0.9, ...o }); line('M-50,10Q-40,6 -34,12', 4);
  }

  function snail(o = {}) {
    shape('M-86,0C-90,-14 -70,-16 -60,-30C-52,-50 -46,-60 -34,-58C-20,-54 -24,-24 0,-20L70,-12Q92,-8 96,0Z', C.sand);
    line('M-48,-56L-60,-92M-36,-58L-32,-94', 5); eye(-60, -96, o.kind || 'half', { s: 0.75, px: -0.4, skin: C.sand }); eye(-32, -98, o.kind || 'half', { s: 0.75, px: -0.4, skin: C.sand });
    ell(26, -48, 44, 42, C.brick); line('M26,-6C-20,-20 -6,-78 32,-74C62,-68 52,-26 28,-32C12,-40 28,-58 36,-48', 5);
    line('M-80,-14Q-70,-10 -64,-16', 3.4);
  }

  function elephant() {
    const c = C.grey;
    shape('M-90,0V-120C-96,-210 -10,-240 60,-236C150,-236 190,-170 184,-90V0H128V-70H60V0Z', c, { dx: -14 });
    line('M182,-150C204,-140 206,-110 198,-90', 8); 
    shape('M-60,-120C-60,-92 -40,-96 -40,-60V0H-88V-120Z', c, { line: 4 });
    shape('M-150,-190C-150,-260 -40,-270 -30,-190C-24,-130 -60,-110 -92,-108C-110,-104 -104,-60 -112,-36C-118,-14 -160,-18 -156,-44L-138,-44C-132,-60 -150,-130 -150,-190Z', c);
    shape('M-40,-236C30,-270 50,-190 26,-140C6,-110 -36,-130 -44,-170Z', mix(c, C.rose, 0.3));
    line('M-142,-96h22M-140,-76h22M-138,-58h18', 3.6);
    eye(-104, -186, 'half', { px: -0.3, skin: c }); eye(-140, -186, 'half', { px: -0.3, skin: c, s: 0.8 });
    shape('M-90,-112C-110,-96 -130,-92 -144,-104C-126,-104 -116,-116 -112,-126Z', C.paper, { line: 4 });
  }

  /* ---------- things */

  const desk = (x, y, w, c = C.wood, h = 130) => { rect(x + 14, y + 16, 20, h, mix(c, INK, 0.25)); rect(x + w - 34, y + 16, 20, h, mix(c, INK, 0.25)); rect(x, y, w, 22, c, { r: 4 }); };
  const counter = (x, y, w, h, c = C.wood) => { rect(x, y + 16, w, h, mix(c, INK, 0.2)); rect(x - 10, y, w + 20, 22, c, { r: 4 }); };
  function laptop(x, y, s = 1, back = true) {
    at(x, y, s, 0, () => { rect(-62, -84, 124, 82, back ? C.steel : C.dark, { r: 8 }); if (back) ell(0, -44, 9, 9, C.sky, { line: 3, shade: false }); else rect(-52, -74, 104, 62, C.sky, { r: 3, line: 3, shade: false }); poly([[-72, 0], [72, 0], [80, 10], [-80, 10]], C.grey); });
  }
  function monitor(x, y, w, h, screen = C.sky, body = C.dark) {
    rect(x - 12, y + h / 2, 24, 34, body); rect(x - 46, y + h / 2 + 28, 92, 12, body, { r: 6 });
    rect(x - w / 2, y - h / 2, w, h, body, { r: 10 }); rect(x - w / 2 + 12, y - h / 2 + 12, w - 24, h - 24, screen, { r: 4, line: 3, shade: false });
  }
  const mug = (x, y, c = C.rust, s = 1, steam = true) => at(x, y, s, 0, () => { line('M18,-30C40,-34 40,-6 18,-10', 12); line('M18,-30C40,-34 40,-6 18,-10', 4.5, c); shape('M-20,-42H20L17,0H-17Z', c); if (steam) line('M-8,-54Q-14,-64 -6,-72T-8,-90M8,-54Q2,-64 10,-72', 3.6, C.paper); });
  const phone = (x, y, s = 1, r = 0, scr = C.sky) => at(x, y, s, r, () => { rect(-15, -28, 30, 56, C.dark, { r: 6, line: 4 }); rect(-10, -21, 20, 40, scr, { r: 2, line: 0, shade: false }); });
  const sheet = (x, y, s = 1, r = 0, c = C.paper) => at(x, y, s, r, () => { rect(-30, -40, 60, 80, c, { r: 2, line: 4, dx: -4, dy: -3 }); line('M-19,-24H12M-19,-10H18M-19,4H6M-19,18H15', 3.4, C.grey); });
  function plant(x, y, s = 1, dead = false, pot = C.rust) {
    at(x, y, s, 0, () => {
      const c = dead ? C.ochre : C.moss;
      if (dead) { line('M0,-44C4,-100 -10,-130 -40,-110M0,-44C10,-110 30,-120 48,-86M0,-44C-10,-70 -36,-80 -50,-56', 6, mix(c, INK, 0.3)); for (const [a, b, r] of [[-46, -98, 0.5], [50, -76, -0.4], [-54, -46, 0.4]]) at(a, b, 1, r, () => shape('M0,-12C16,-4 14,24 0,38C-14,24 -14,-4 0,-12Z', c, { line: 4 })); } else for (const r of [-1.05, 1.05, -0.55, 0.55, 0]) at(0, -44, 1, r, () => { shape('M0,4C-26,-40 -18,-90 0,-122C18,-90 26,-40 0,4Z', c, { line: 4 }); line('M0,-10V-90', 3.4); });
      shape('M-34,-48H34L26,0H-26Z', pot); rect(-40, -58, 80, 16, pot, { r: 4 });
    });
  }
  function windowBox(x, y, w, h, pane = C.night, o = {}) {
    rect(x, y, w, h, o.frame || C.sand, { r: 4 });
    rect(x + 12, y + 12, w - 24, h - 24, pane, { r: 2, line: 4, shade: false });
    clipped(`M${x + 12},${y + 12}h${w - 24}v${h - 24}h${-(w - 24)}Z`, () => o.view?.());
    if (o.cross !== false) { rect(x + w / 2 - 6, y + 10, 12, h - 20, o.frame || C.sand, { line: 3.4 }); }
    rect(x - 12, y + h - 6, w + 24, 16, o.frame || C.sand, { r: 3 });
  }
  function door(x, y, w, h, c = C.wood, o = {}) {
    rect(x - 12, y - 12, w + 24, h + 12, mix(c, INK, 0.35)); rect(x, y, w, h, c);
    if (o.panes !== false) { rect(x + 16, y + 18, w - 32, h * 0.36, mix(c, INK, 0.12), { line: 3.4 }); rect(x + 16, y + h * 0.36 + 36, w - 32, h * 0.44, mix(c, INK, 0.12), { line: 3.4 }); }
    ell(x + w - 16, y + h * 0.54, 8, 8, C.mustard, { line: 4 });
  }
  function clockFace(x, y, r, hh, mm, c = C.paper) {
    ell(x, y, r, r, c, { line: 7 });
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; line(`M${x + Math.sin(a) * r * 0.78},${y - Math.cos(a) * r * 0.78}L${x + Math.sin(a) * r * 0.88},${y - Math.cos(a) * r * 0.88}`, i % 3 ? 3 : 6); }
    const a = ((hh % 12) + mm / 60) * (Math.PI / 6);
    const b = mm * (Math.PI / 30);
    line(`M${x},${y}L${x + Math.sin(a) * r * 0.45},${y - Math.cos(a) * r * 0.45}`, 8); line(`M${x},${y}L${x + Math.sin(b) * r * 0.68},${y - Math.cos(b) * r * 0.68}`, 5, C.rust);
  }
  function frame(x, y, w, h, fill = C.sky, fn, c = C.mustard) {
    rect(x, y, w, h, c, { r: 2 }); rect(x + 10, y + 10, w - 20, h - 20, fill, { r: 1, line: 3.4, shade: false });
    if (fn) clipped(`M${x + 10},${y + 10}h${w - 20}v${h - 20}h${-(w - 20)}Z`, () => at(x + w / 2, y + h / 2, 1, 0, fn));
  }
  function sofa(x, y, w, c = C.brick) {
    rect(x + 20, y - 128, w - 40, 130, c, { r: 26 }); rect(x + 28, y - 46, w - 56, 50, mix(c, C.paper, 0.12), { r: 14 });
    rect(x, y - 88, 52, 112, c, { r: 22 }); rect(x + w - 52, y - 88, 52, 112, c, { r: 22 }); rect(x + 24, y + 22, 18, 18, INK); rect(x + w - 42, y + 22, 18, 18, INK);
  }
  function bin(x, y, s = 1, c = C.steel) { at(x, y, s, 0, () => { shape('M-44,-110H44L36,0H-36Z', c); line('M-18,-96L-14,-12M0,-96V-12M18,-96L14,-12', 4); rect(-52, -122, 104, 16, c, { r: 6 }); }); }
  function balloon(x, y, c, s = 1, sad = false) { at(x, y, s, 0, () => { line(sad ? 'M0,26Q22,60 -14,90' : 'M0,46Q14,90 -4,150', 3); if (sad) shape('M0,-14C22,-18 26,8 6,24L0,30L-6,24C-26,8 -20,-16 0,-14Z', c); else { shape('M0,-48C40,-48 42,14 0,42C-42,14 -40,-48 0,-48Z', c, { dx: -8 }); shape('M0,42L-7,52H7Z', c, { line: 3.6 }); line('M-18,-22Q-14,-34 -4,-36', 4, C.paper); } }); }
  function bottle(x, y, c = C.pine, s = 1, r = 0) { at(x, y, s, r, () => { shape('M-14,0V-54Q-14,-66 -6,-74V-100H6V-74Q14,-66 14,-54V0Z', c); rect(-14, -46, 28, 26, C.sand, { line: 3 }); }); }
  function glass(x, y, c = C.mustard, s = 1, r = 0) { at(x, y, s, r, () => { shape('M-15,-48H15L11,0H-11Z', C.sky, { line: 4, shade: false }); flat('M-13,-34H13L10,-2H-10Z', c); }); }
  function bulb(x, y, on = true, len = 60) { line(`M${x},${y - len}V${y}`, 4); if (on) { flat(new Path2D(`M${x - 90},${y + 12}a90,90 0 1 0 180,0a90,90 0 1 0 -180,0Z`), C.mustard, 0.16); } shape(`M${x - 30},${y + 14}L${x - 12},${y - 10}H${x + 12}L${x + 30},${y + 14}Z`, C.dark); ell(x, y + 18, 11, 10, on ? C.paper : C.grey, { line: 3.6, shade: false }); }
  function smoke(x, y, s = 1, c = C.grey, a = 1) { at(x, y, s, 0, () => { g.save(); g.globalAlpha *= a; const p = new Path2D(); for (const [i, j, r] of [[0, 0, 30], [34, -14, 28], [-30, -18, 26], [6, -42, 32], [42, -52, 22], [-22, -58, 22]]) { p.moveTo(i + r, j); p.arc(i, j, r, 0, 7); } shape(p, c); g.restore(); }); }
  const speed = (x, y, w, dir = 1) => line(`M${x},${y}h${-w * dir}M${x + 14 * dir},${y + 22}h${-w * 0.7 * dir}M${x - 6 * dir},${y + 44}h${-w * 0.9 * dir}`, 5, C.paper);
  function burst(x, y, r1, r2, n = 8, c = C.paper, w = 6, from = 0) { let p = ''; for (let i = 0; i < n; i++) { const a = from + (i / n) * Math.PI * 2; p += `M${x + Math.cos(a) * r1},${y + Math.sin(a) * r1}L${x + Math.cos(a) * r2},${y + Math.sin(a) * r2}`; } line(p, w, c); }
  const zzz = (x, y, s = 1, c = C.paper) => at(x, y, s, -0.1, () => line('M0,0H18L0,20H18M26,-26H40L26,-10H40M46,-46H56L46,-34H56', 5, c));
  function split(fnA, fnB, cA, cB) {
    clipped('M-50,-50H400V650H-50Z', () => at(0, 0, 1, 0, fnA)); clipped('M400,-50H850V650H400Z', () => at(400, 0, 1, 0, fnB)); rect(393, -60, 14, 720, C.paper, { r: 0, line: 5, shade: false });
  }
  function tile(x, y, w, h, c, fn) { rect(x, y, w, h, c, { r: 10, shade: false }); clipped((() => { const p = new Path2D(); p.roundRect(x, y, w, h, 10); return p; })(), () => at(x + w / 2, y + h / 2, 1, 0, fn)); }
  function bowl(x, y, c = C.paper, s = 1) { at(x, y, s, 0, () => shape('M-60,-40H60C58,-6 34,0 22,0H-22C-34,0 -58,-6 -60,-40Z', c)); }
  function box(x, y, w, h, c = C.ochre) { rect(x, y, w, h, c); rect(x + w / 2 - 11, y, 22, h, mix(c, C.paper, 0.3), { line: 0, shade: false }); line(`M${x},${y + 2}H${x + w}`, 5); }
  function tree(x, y, s = 1, c = C.moss) { at(x, y, s, 0, () => { rect(-14, -90, 28, 92, C.wood); const p = new Path2D(); for (const [a, b, r] of [[0, -170, 52], [-44, -130, 42], [44, -130, 42], [0, -112, 44]]) { p.moveTo(a + r, b); p.arc(a, b, r, 0, 7); } shape(p, c); }); }
  function car(x, y, c = C.rust, s = 1, flip = false, o = {}) {
    at(x, y, s, o.rot || 0, () => {
      shape('M-170,-30C-176,-70 -150,-86 -100,-92L-60,-150H60L112,-92C160,-88 178,-70 172,-30Z', c, { dx: -14 });
      shape('M-84,-94L-50,-138H-6V-94Z', o.glass || C.sky, { line: 4, shade: false }); shape('M10,-138H54L92,-94H10Z', o.glass || C.sky, { line: 4, shade: false });
      o.inside?.(); line('M2,-94V-34M-24,-78h16M26,-78h16', 4); ell(-160, -62, 10, 13, C.mustard, { line: 4 });
      for (const i of [-104, 104]) { ell(i, -26, 34, 34, INK, { shade: false }); ell(i, -26, 15, 15, C.stone, { line: 3, shade: false }); }
    }, flip);
  }
  const crowdHead = (x, y, s, o) => at(x, y, s, 0, () => { shape('M-70,140C-70,70 -40,56 0,56C40,56 70,70 70,140Z', o.top || C.night); k.head(o); });

  return {
    eyes, catHead, catSit, catLoaf, dogHead, dogSit, pigeon, goose, sheep, penguin, raccoonHead, slothHead, llamaHead, hen, fish, snail, elephant,
    desk, counter, laptop, monitor, mug, phone, sheet, plant, windowBox, door, clockFace, frame, sofa, bin, balloon, bottle, glass, bulb, smoke, speed, burst, zzz, split, tile, bowl, box, tree, car, crowdHead,
  };
}
