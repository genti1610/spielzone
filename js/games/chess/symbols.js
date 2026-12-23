// Flat chess symbols for the 2D view, the captured rows and the promotion picker.
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;

export function drawSymbol(ctx, piece, cx, cy, size) {
  const side = Math.sign(piece);
  const type = Math.abs(piece);
  const s = size / 60;

  ctx.save();
  ctx.translate(cx, cy);

  ctx.scale(s, s);

  // 3D cylindrical turned gradient across body
  const bodyGrad = ctx.createLinearGradient(-18, -18, 18, 18);
  if (side > 0) {
    bodyGrad.addColorStop(0, '#fffaf0');
    bodyGrad.addColorStop(0.32, '#fbf0d8');
    bodyGrad.addColorStop(0.72, '#f0dfba');
    bodyGrad.addColorStop(1, '#d8bd8a');
  } else {
    bodyGrad.addColorStop(0, '#8d2344');
    bodyGrad.addColorStop(0.28, '#6a1230');
    bodyGrad.addColorStop(0.72, '#520b23');
    bodyGrad.addColorStop(1, '#3d0719');
  }

  const strokeCol = side > 0 ? '#3a1410' : '#ffe9c4';
  const collarCol = side > 0 ? 'rgba(90, 40, 20, 0.45)' : 'rgba(255, 226, 180, 0.7)';

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = side > 0 ? 1.9 : 1.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Turned base pedestal shared across pieces
  const drawPedestal = (halfW = 16.5) => {
    ctx.beginPath();
    ctx.moveTo(-halfW, 21);
    ctx.quadraticCurveTo(-halfW - 1, 17, -halfW + 3, 15.5);
    ctx.lineTo(halfW - 3, 15.5);
    ctx.quadraticCurveTo(halfW + 1, 17, halfW, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  if (type === P) {
    // Pawn: stem + collar + spherical head
    ctx.beginPath();
    ctx.moveTo(-12.5, 16);
    ctx.bezierCurveTo(-8.5, 9, -6, 3, -5, -3);
    ctx.lineTo(5, -3);
    ctx.bezierCurveTo(6, 3, 8.5, 9, 12.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(14.5);

    // Collar ring
    ctx.beginPath();
    ctx.roundRect(-7.5, -5.5, 15, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();

    // Head sphere
    ctx.beginPath();
    ctx.arc(0, -12, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === R) {
    // Rook: tapered tower + crenellated battlement crown
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.lineTo(-10, -5);
    ctx.lineTo(-13, -8);
    ctx.lineTo(-13, -17);
    ctx.lineTo(-8, -17);
    ctx.lineTo(-8, -13);
    ctx.lineTo(-3, -13);
    ctx.lineTo(-3, -17);
    ctx.lineTo(3, -17);
    ctx.lineTo(3, -13);
    ctx.lineTo(8, -13);
    ctx.lineTo(8, -17);
    ctx.lineTo(13, -17);
    ctx.lineTo(13, -8);
    ctx.lineTo(10, -5);
    ctx.lineTo(13, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(16);

    ctx.strokeStyle = collarCol;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(10, -5);
    ctx.moveTo(-11.5, 10.5);
    ctx.lineTo(11.5, 10.5);
    ctx.stroke();
  } else if (type === N) {
    // Knight: sculpted Staunton horse bust with arched mane & muzzle
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.bezierCurveTo(-13, 7, -8, 2, -5, -2);
    ctx.bezierCurveTo(-10, -1, -14.5, -2, -16, -5.5);
    ctx.bezierCurveTo(-17, -8, -13, -12, -8, -15);
    ctx.lineTo(-6, -21);
    ctx.lineTo(-1.5, -18);
    ctx.bezierCurveTo(6, -19, 13, -13, 13.5, -3);
    ctx.bezierCurveTo(14, 5, 11.5, 11, 13.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(16);

    // Eye & mane contour detail
    ctx.fillStyle = side > 0 ? '#3a1410' : '#ffe9c4';
    ctx.beginPath();
    ctx.arc(-6.5, -11.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = collarCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(3, -14);
    ctx.quadraticCurveTo(9.5, -7, 8, 9);
    ctx.stroke();
  } else if (type === B) {
    // Bishop: slender waist + tall pointed miter + finial ball + diagonal cut
    ctx.beginPath();
    ctx.moveTo(-13, 16);
    ctx.bezierCurveTo(-8.5, 9, -6.5, 4, -6.5, 0);
    ctx.bezierCurveTo(-11, -5, -10.5, -13, 0, -19.5);
    ctx.bezierCurveTo(10.5, -13, 11, -5, 6.5, 0);
    ctx.bezierCurveTo(6.5, 4, 8.5, 9, 13, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(15.5);

    // Collar band
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = strokeCol;
    ctx.beginPath();
    ctx.roundRect(-8, -1.5, 16, 3.4, 1.7);
    ctx.fill();
    ctx.stroke();

    // Top finial pearl
    ctx.beginPath();
    ctx.arc(0, -21.8, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Miter diagonal slit
    ctx.strokeStyle = side > 0 ? '#3a1410' : '#ffe9c4';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(1.5, -13.5);
    ctx.lineTo(6, -8.5);
    ctx.stroke();
  } else if (type === Q) {
    // Queen: flared imperial coronet with 5 pearl-tipped spires
    ctx.beginPath();
    ctx.moveTo(-13.5, 16);
    ctx.lineTo(-9, 1);
    ctx.lineTo(-15.5, -14.5);
    ctx.lineTo(-7.5, -7);
    ctx.lineTo(-5, -17.5);
    ctx.lineTo(0, -8.5);
    ctx.lineTo(5, -17.5);
    ctx.lineTo(7.5, -7);
    ctx.lineTo(15.5, -14.5);
    ctx.lineTo(9, 1);
    ctx.lineTo(13.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(16.8);

    // Waist collar
    ctx.beginPath();
    ctx.roundRect(-9.8, 0, 19.6, 3.5, 1.7);
    ctx.fill();
    ctx.stroke();

    // 5 Crown pearls
    const pearls = [[-15.8, -16], [-5.2, -19.2], [0, -20.5], [5.2, -19.2], [15.8, -16]];
    for (const [px, py] of pearls) {
      ctx.beginPath();
      ctx.arc(px, py, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (type === K) {
    // King: broad imperial miter crown + top cross
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.lineTo(-9.5, 1);
    ctx.bezierCurveTo(-15.5, -6, -14.5, -15.5, -4, -15.5);
    ctx.lineTo(0, -12.5);
    ctx.lineTo(4, -15.5);
    ctx.bezierCurveTo(14.5, -15.5, 15.5, -6, 9.5, 1);
    ctx.lineTo(14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawPedestal(17.2);

    // Royal collar
    ctx.beginPath();
    ctx.roundRect(-10.5, -0.5, 21, 3.8, 1.8);
    ctx.fill();
    ctx.stroke();

    // Sovereign Cross on top
    ctx.beginPath();
    ctx.roundRect(-1.7, -25.5, 3.4, 10.5, 1);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-5, -23, 10, 3.2, 1);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle top-left specular gleam
  ctx.strokeStyle = side > 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, 18.2);
  ctx.lineTo(3, 18.2);
  ctx.stroke();

  ctx.restore();
}

const urls = new Map();
export function symbolUrl(piece) {
  if (!urls.has(piece)) {
    const c = document.createElement('canvas');
    c.width = c.height = 112;
    drawSymbol(c.getContext('2d'), piece, 56, 60, 118);
    urls.set(piece, c.toDataURL());
  }
  return urls.get(piece);
}
