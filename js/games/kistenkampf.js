// Arena-Shooter "Kistenkampf 3D" — self-contained WebGL scene + 2D HUD overlay, 120 Hz slide-hop movement,
// 3 weapons, flow-field bots, waves. Mouse + pointer lock on desktop, multi-touch controls on phones.
import { isTouch } from './engine.js';

export function mountKistenkampf(container, { onScore, getBest, sound, net }) {
  const online = Boolean(net);
  // Both canvases fill the stage; W/H are the stage size in CSS pixels.
  let W = 860;
  let H = 540;
  let touchMode = isTouch();

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'position:absolute;inset:0;overflow:hidden;line-height:0;user-select:none;-webkit-user-select:none;' +
    '-webkit-touch-callout:none;touch-action:none;border-radius:var(--radius-well,8px);background:#0b0f17;';

  // Inline styles override the portal's generic `.game-mount canvas` rules.
  const LAYER_CSS =
    'position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;' +
    'border-radius:0;box-shadow:none;object-fit:fill;touch-action:none;';

  const glCanvas = document.createElement('canvas');
  glCanvas.style.cssText = LAYER_CSS + 'cursor:crosshair;';
  wrapper.appendChild(glCanvas);

  const hudCanvas = document.createElement('canvas');
  hudCanvas.style.cssText = LAYER_CSS + 'background:transparent;pointer-events:none;';
  wrapper.appendChild(hudCanvas);
  container.appendChild(wrapper);

  const hud = hudCanvas.getContext('2d');

  const gl =
    glCanvas.getContext('webgl', { antialias: true, alpha: false, depth: true }) ||
    glCanvas.getContext('experimental-webgl', { antialias: true, alpha: false, depth: true });

  // -------------------- Matrix & 3D Math Helpers --------------------
  const projMat = new Float32Array(16);
  const viewMat = new Float32Array(16);
  const vpMat = new Float32Array(16);
  const vmProjMat = new Float32Array(16);
  const modelMat = new Float32Array(16);
  const normalMat = new Float32Array(9);

  function mat4Perspective(out, fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad * 0.5);
    const nf = 1.0 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function mat4Multiply(out, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4];
      const b1 = b[c * 4 + 1];
      const b2 = b[c * 4 + 2];
      const b3 = b[c * 4 + 3];
      out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function getForward(yaw, pitch) {
    const cp = Math.cos(pitch);
    return [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
  }

  function buildFPSView(out, camX, camY, camZ, yaw, pitch, roll = 0) {
    const F = getForward(yaw, pitch);
    let rx = Math.cos(yaw);
    let ry = 0;
    let rz = Math.sin(yaw);

    // U = R x F
    let ux = -Math.sin(yaw) * Math.sin(pitch);
    let uy = Math.cos(pitch);
    let uz = Math.cos(yaw) * Math.sin(pitch);

    if (Math.abs(roll) > 0.0001) {
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const nrx = rx * cr + ux * sr;
      const nry = ry * cr + uy * sr;
      const nrz = rz * cr + uz * sr;
      ux = ux * cr - rx * sr;
      uy = uy * cr - ry * sr;
      uz = uz * cr - rz * sr;
      rx = nrx;
      ry = nry;
      rz = nrz;
    }

    out[0] = rx;
    out[4] = ry;
    out[8] = rz;
    out[12] = -(rx * camX + ry * camY + rz * camZ);

    out[1] = ux;
    out[5] = uy;
    out[9] = uz;
    out[13] = -(ux * camX + uy * camY + uz * camZ);

    out[2] = -F[0];
    out[6] = -F[1];
    out[10] = -F[2];
    out[14] = F[0] * camX + F[1] * camY + F[2] * camZ;

    out[3] = 0;
    out[7] = 0;
    out[11] = 0;
    out[15] = 1;
    return out;
  }

  // Builds T * Ry * Rx * Rz * S and pure orthonormal 3x3 normal matrix
  function composeTRS(mOut, nOut, tx, ty, tz, ry, rx, rz, sx, sy, sz) {
    const cy = Math.cos(ry), syA = Math.sin(ry);
    const cx = Math.cos(rx), sxA = Math.sin(rx);
    const cz = Math.cos(rz), szA = Math.sin(rz);

    // R = Ry * Rx * Rz
    const r00 = cy * cz + syA * sxA * szA;
    const r10 = cx * szA;
    const r20 = -syA * cz + cy * sxA * szA;

    const r01 = -cy * szA + syA * sxA * cz;
    const r11 = cx * cz;
    const r21 = syA * szA + cy * sxA * cz;

    const r02 = syA * cx;
    const r12 = -sxA;
    const r22 = cy * cx;

    nOut[0] = r00; nOut[1] = r10; nOut[2] = r20;
    nOut[3] = r01; nOut[4] = r11; nOut[5] = r21;
    nOut[6] = r02; nOut[7] = r12; nOut[8] = r22;

    mOut[0] = r00 * sx; mOut[1] = r10 * sx; mOut[2] = r20 * sx; mOut[3] = 0;
    mOut[4] = r01 * sy; mOut[5] = r11 * sy; mOut[6] = r21 * sy; mOut[7] = 0;
    mOut[8] = r02 * sz; mOut[9] = r12 * sz; mOut[10] = r22 * sz; mOut[11] = 0;
    mOut[12] = tx;      mOut[13] = ty;      mOut[14] = tz;      mOut[15] = 1;
  }

  function projectWorldToHUD(wx, wy, wz) {
    const x = vpMat[0] * wx + vpMat[4] * wy + vpMat[8] * wz + vpMat[12];
    const y = vpMat[1] * wx + vpMat[5] * wy + vpMat[9] * wz + vpMat[13];
    const w = vpMat[3] * wx + vpMat[7] * wy + vpMat[11] * wz + vpMat[15];
    if (w <= 0.05) return null;
    return {
      x: (x / w * 0.5 + 0.5) * W,
      y: (0.5 - y / w * 0.5) * H,
      w,
    };
  }

  // -------------------- Unit Cube & Static World Geometry --------------------
  // 6 faces * 6 vertices = 36 vertices; stride = 12 floats: pos(3), normal(3), color(3), uv(2), mat(1)
  const CUBE_FACES = [
    // +Z front
    { n: [0, 0, 1], v: [[-0.5,-0.5,0.5,0,0],[0.5,-0.5,0.5,1,0],[0.5,0.5,0.5,1,1],[-0.5,-0.5,0.5,0,0],[0.5,0.5,0.5,1,1],[-0.5,0.5,0.5,0,1]] },
    // -Z back
    { n: [0, 0, -1], v: [[0.5,-0.5,-0.5,0,0],[-0.5,-0.5,-0.5,1,0],[-0.5,0.5,-0.5,1,1],[0.5,-0.5,-0.5,0,0],[-0.5,0.5,-0.5,1,1],[0.5,0.5,-0.5,0,1]] },
    // +X right
    { n: [1, 0, 0], v: [[0.5,-0.5,0.5,0,0],[0.5,-0.5,-0.5,1,0],[0.5,0.5,-0.5,1,1],[0.5,-0.5,0.5,0,0],[0.5,0.5,-0.5,1,1],[0.5,0.5,0.5,0,1]] },
    // -X left
    { n: [-1, 0, 0], v: [[-0.5,-0.5,-0.5,0,0],[-0.5,-0.5,0.5,1,0],[-0.5,0.5,0.5,1,1],[-0.5,-0.5,-0.5,0,0],[-0.5,0.5,0.5,1,1],[-0.5,0.5,-0.5,0,1]] },
    // +Y top
    { n: [0, 1, 0], v: [[-0.5,0.5,0.5,0,0],[0.5,0.5,0.5,1,0],[0.5,0.5,-0.5,1,1],[-0.5,0.5,0.5,0,0],[0.5,0.5,-0.5,1,1],[-0.5,0.5,-0.5,0,1]] },
    // -Y bottom
    { n: [0, -1, 0], v: [[-0.5,-0.5,-0.5,0,0],[0.5,-0.5,-0.5,1,0],[0.5,-0.5,0.5,1,1],[-0.5,-0.5,-0.5,0,0],[0.5,-0.5,0.5,1,1],[-0.5,-0.5,0.5,0,1]] },
  ];

  function createUnitCubeData() {
    const arr = new Float32Array(36 * 12);
    let o = 0;
    for (const face of CUBE_FACES) {
      for (const vt of face.v) {
        arr[o++] = vt[0]; arr[o++] = vt[1]; arr[o++] = vt[2];
        arr[o++] = face.n[0]; arr[o++] = face.n[1]; arr[o++] = face.n[2];
        arr[o++] = 1; arr[o++] = 1; arr[o++] = 1;
        arr[o++] = vt[3]; arr[o++] = vt[4];
        arr[o++] = 5.0;
      }
    }
    return arr;
  }

  // -------------------- 3D Arena Map (sandstone courtyard) --------------------
  const ARENA_HALF = 22;
  const solidBoxes = [];
  const arenaVerts = [];

  function addWorldBox(minX, minY, minZ, maxX, maxY, maxZ, r, g, b, mat = 2.0, solid = true) {
    if (solid) {
      solidBoxes.push({ minX, minY, minZ, maxX, maxY, maxZ });
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const sx = maxX - minX;
    const sy = maxY - minY;
    const sz = maxZ - minZ;

    for (const face of CUBE_FACES) {
      for (const vt of face.v) {
        arenaVerts.push(
          cx + vt[0] * sx,
          cy + vt[1] * sy,
          cz + vt[2] * sz,
          face.n[0],
          face.n[1],
          face.n[2],
          r,
          g,
          b,
          vt[3],
          vt[4],
          mat
        );
      }
    }
  }

  function buildArenaMap() {
    // 1. Floor (checker + grid shader material 1.0)
    addWorldBox(-ARENA_HALF, -0.5, -ARENA_HALF, ARENA_HALF, 0.0, ARENA_HALF, 0.52, 0.49, 0.44, 1.0, false);

    // 2. Perimeter Courtyard Walls + Cyber Neon Strip + Battlements
    const W_COL = [0.70, 0.63, 0.52];
    const BASE_COL = [0.22, 0.25, 0.32];
    const H_WALL = 5.6;

    // North & South walls
    addWorldBox(-23, 0, -23, 23, H_WALL, -22, ...W_COL, 2.0, true);
    addWorldBox(-23, 0, 22, 23, H_WALL, 23, ...W_COL, 2.0, true);
    // West & East walls
    addWorldBox(-23, 0, -22, -22, H_WALL, 22, ...W_COL, 2.0, true);
    addWorldBox(22, 0, -22, 23, H_WALL, 22, ...W_COL, 2.0, true);

    // Dark lower kickplates & glowing cyan cyber accent bands
    addWorldBox(-22.02, 0, -22.02, 22.02, 0.85, -21.88, ...BASE_COL, 2.0, false);
    addWorldBox(-22.02, 0, 21.88, 22.02, 0.85, 22.02, ...BASE_COL, 2.0, false);
    addWorldBox(-22.02, 0, -21.88, -21.88, 0.85, 21.88, ...BASE_COL, 2.0, false);
    addWorldBox(21.88, 0, -21.88, 22.02, 0.85, 21.88, ...BASE_COL, 2.0, false);

    addWorldBox(-21.95, 3.85, -21.96, 21.95, 4.02, -21.86, 0.22, 0.92, 0.84, 4.0, false);
    addWorldBox(-21.95, 3.85, 21.86, 21.95, 4.02, 21.96, 0.22, 0.92, 0.84, 4.0, false);
    addWorldBox(-21.96, 3.85, -21.95, -21.86, 4.02, 21.95, 0.22, 0.92, 0.84, 4.0, false);
    addWorldBox(21.86, 3.85, -21.95, 21.96, 4.02, 21.95, 0.22, 0.92, 0.84, 4.0, false);

    // Distant Cyber Skyline Towers outside walls (decorative depth)
    addWorldBox(-32, 0, -34, -24, 15, -26, 0.14, 0.18, 0.26, 2.0, false);
    addWorldBox(20, 0, -36, 29, 19, -27, 0.13, 0.17, 0.25, 2.0, false);
    addWorldBox(20.1, 14.5, -27.1, 28.9, 14.9, -26.9, 0.96, 0.45, 0.28, 4.0, false);
    addWorldBox(-30, 0, 26, -21, 17, 34, 0.13, 0.17, 0.25, 2.0, false);
    addWorldBox(25, 0, 24, 34, 14, 33, 0.14, 0.18, 0.26, 2.0, false);

    // 3. West & East Sniper Perches (y = 2.8m) + Central Elevated Bridge (with walkable underpass!)
    const PERCH_COL = [0.62, 0.57, 0.49];
    const BRIDGE_COL = [0.30, 0.35, 0.44];

    // West Sniper Perch
    addWorldBox(-10.8, 0, -2.5, -5.5, 2.8, 2.5, ...PERCH_COL, 2.0, true);
    // Sniper half-cover parapet with center shooting window
    addWorldBox(-5.9, 2.8, -2.5, -5.5, 3.85, -0.85, ...BASE_COL, 2.0, true);
    addWorldBox(-5.9, 2.8, 0.85, -5.5, 3.85, 2.5, ...BASE_COL, 2.0, true);

    // East Sniper Perch
    addWorldBox(5.5, 0, -2.5, 10.8, 2.8, 2.5, ...PERCH_COL, 2.0, true);
    addWorldBox(5.5, 2.8, -2.5, 5.9, 3.85, -0.85, ...BASE_COL, 2.0, true);
    addWorldBox(5.5, 2.8, 0.85, 5.9, 3.85, 2.5, ...BASE_COL, 2.0, true);

    // Central Elevated Bridge Deck (minY = 2.32 so standing player 1.75m & bots 1.82m sprint cleanly underneath!)
    addWorldBox(-5.5, 2.32, -1.85, 5.5, 2.8, 1.85, ...BRIDGE_COL, 2.0, true);
    addWorldBox(-5.5, 2.52, -1.88, 5.5, 2.64, -1.82, 0.22, 0.92, 0.84, 4.0, false);
    addWorldBox(-5.5, 2.52, 1.82, 5.5, 2.64, 1.88, 0.22, 0.92, 0.84, 4.0, false);
    // Low bridge side rails with center drop-down gap
    addWorldBox(-5.2, 2.8, -1.85, -1.5, 3.35, -1.55, ...BASE_COL, 2.0, true);
    addWorldBox(1.5, 2.8, -1.85, 5.2, 3.35, -1.55, ...BASE_COL, 2.0, true);
    addWorldBox(-5.2, 2.8, 1.55, -1.5, 3.35, 1.85, ...BASE_COL, 2.0, true);
    addWorldBox(1.5, 2.8, 1.55, 5.2, 3.35, 1.85, ...BASE_COL, 2.0, true);

    // 4. Two Climbable 7-Step Staircase Ramps (0.40m step rise -> auto-step-up climbs effortlessly!)
    const RAMP_COL = [0.52, 0.49, 0.44];
    for (let s = 1; s <= 7; s++) {
      const topY = s * 0.4;
      // West Ramp: climbs from South (z = 8.1) Northward onto West Perch (z = 2.5)
      const wz1 = 2.5 + (7 - s) * 0.8;
      const wz2 = wz1 + 0.82;
      addWorldBox(-9.9, 0, wz1, -6.3, topY, wz2, ...RAMP_COL, 2.0, true);

      // East Ramp: climbs from North (z = -8.1) Southward onto East Perch (z = -2.5)
      const ez2 = -2.5 - (7 - s) * 0.8;
      const ez1 = ez2 - 0.82;
      addWorldBox(6.3, 0, ez1, 9.9, topY, ez2, ...RAMP_COL, 2.0, true);
    }

    // 5. Four Courtyard Cover Pillars
    const PIL_COL = [0.64, 0.58, 0.48];
    const pillars = [
      [-11.5, -11.5],
      [11.5, 11.5],
      [-13.5, 12.5],
      [13.5, -12.5],
    ];
    for (const [px, pz] of pillars) {
      addWorldBox(px - 1.0, 0, pz - 1.0, px + 1.0, 4.0, pz + 1.0, ...PIL_COL, 2.0, true);
      addWorldBox(px - 1.05, 3.6, pz - 1.05, px + 1.05, 4.05, pz + 1.05, ...BASE_COL, 2.0, false);
    }

    // 6. Tactical Jump-Crates (mat 3.0) — 1.15m single & 2.30m stacked double crates
    const CRATE_A = [0.79, 0.57, 0.33];
    const CRATE_B = [0.68, 0.48, 0.28];
    const addCrate = (cx, cy, cz, size, h, col = CRATE_A) => {
      const hs = size * 0.5;
      addWorldBox(cx - hs, cy, cz - hs, cx + hs, cy + h, cz + hs, ...col, 3.0, true);
    };

    // Mid-courtyard jump-crates (allow hopping onto bridge!)
    addCrate(-3.6, 0, -6.4, 1.6, 1.15, CRATE_A);
    addCrate(-2.1, 0, -5.0, 1.5, 2.25, CRATE_B);
    addCrate(3.6, 0, 6.4, 1.6, 1.15, CRATE_A);
    addCrate(2.1, 0, 5.0, 1.5, 2.25, CRATE_B);

    // Flank & sniper cover crates
    addCrate(-16.0, 0, 0.0, 1.7, 1.2, CRATE_A);
    addCrate(-16.0, 1.2, 0.0, 1.25, 1.1, CRATE_B);
    addCrate(16.0, 0, 0.0, 1.7, 1.2, CRATE_A);
    addCrate(16.0, 1.2, 0.0, 1.25, 1.1, CRATE_B);

    addCrate(0.0, 0, -15.5, 1.8, 1.2, CRATE_A);
    addCrate(0.0, 0, 16.5, 1.8, 1.2, CRATE_A);
    addCrate(-9.6, 0, -9.8, 1.4, 1.15, CRATE_B);
    addCrate(9.6, 0, 9.8, 1.4, 1.15, CRATE_B);
  }

  buildArenaMap();

  // -------------------- WebGL Shader Setup --------------------
  let program = null;
  let arenaBuffer = null;
  let cubeBuffer = null;
  let arenaVertCount = 0;
  let loc = {};
  let glLost = false;

  function initGL() {
    if (!gl) return;
    const vsSrc = `
      attribute vec3 aPos;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute vec2 aUV;
      attribute float aMat;

      uniform mat4 uVP;
      uniform mat4 uModel;
      uniform mat3 uNormalMat;
      uniform vec3 uTint;
      uniform float uUseModel;
      uniform float uMatOverride;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec2 vUV;
      varying float vMat;

      void main() {
        vec4 wp = uUseModel > 0.5 ? (uModel * vec4(aPos, 1.0)) : vec4(aPos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = uUseModel > 0.5 ? normalize(uNormalMat * aNormal) : aNormal;
        vColor = uUseModel > 0.5 ? (aColor * uTint) : aColor;
        vUV = aUV;
        vMat = uMatOverride > 0.5 ? uMatOverride : aMat;
        gl_Position = uVP * wp;
        if (uMatOverride > 5.5) gl_Position.z = gl_Position.w * 0.99999;
      }
    `;

    const fsSrc = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec2 vUV;
      varying float vMat;

      uniform vec3 uCamPos;
      uniform float uIsViewmodel;

      void main() {
        vec3 base = vColor;
        vec3 n = normalize(vNormal);

        // Sky gradient (mat 6.0), horizon matches the fog colour
        if (vMat > 5.5) {
          float up = smoothstep(0.0, 0.6, normalize(vWorldPos - uCamPos).y);
          gl_FragColor = vec4(mix(vec3(0.13, 0.19, 0.29), vec3(0.04, 0.06, 0.12), up), 1.0);
          return;
        }

        // Emissive unlit (mat 4.0)
        if (vMat > 3.5 && vMat < 4.5) {
          gl_FragColor = vec4(base, 1.0);
          return;
        }

        // Checker + grid floor (mat 1.0)
        if (vMat > 0.5 && vMat < 1.5) {
          float cx = floor(vWorldPos.x * 0.5);
          float cz = floor(vWorldPos.z * 0.5);
          float checker = mod(cx + cz, 2.0);
          base *= (0.91 + 0.11 * checker);
          vec2 gf = abs(fract(vWorldPos.xz * 0.5 - 0.5) - 0.5);
          float gLine = 1.0 - smoothstep(0.0, 0.024, min(gf.x, gf.y));
          base = mix(base, vec3(0.24, 0.85, 0.80), gLine * 0.22);
        }

        // Architectural walls & ramps (mat 2.0)
        if (vMat > 1.5 && vMat < 2.5) {
          float band = smoothstep(0.03, 0.0, abs(fract(vWorldPos.y * 0.5) - 0.03));
          base *= (1.0 - band * 0.11);
          float edge = min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y));
          float border = 1.0 - smoothstep(0.0, 0.035, edge);
          base *= (1.0 - border * 0.13);
        }

        // Framed tactical jump-crates (mat 3.0)
        if (vMat > 2.5 && vMat < 3.5) {
          float edge = min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y));
          float frame = step(edge, 0.11);
          float diag = 1.0 - smoothstep(0.0, 0.055, abs(vUV.x - vUV.y));
          base = mix(base * 0.85, base * 1.13, max(frame, diag * 0.6));
        }

        vec3 sunDir = normalize(vec3(0.52, 0.82, 0.38));
        float ndl = max(dot(n, sunDir), 0.0);
        vec3 skyAmb = vec3(0.32, 0.38, 0.48);
        vec3 gndAmb = vec3(0.19, 0.16, 0.14);
        vec3 hemi = mix(gndAmb, skyAmb, n.y * 0.5 + 0.5);
        vec3 sunCol = vec3(1.02, 0.96, 0.86) * ndl * 0.72;

        vec3 viewDir = normalize(uCamPos - vWorldPos);
        vec3 halfVec = normalize(sunDir + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 26.0) * (vMat > 4.5 ? 0.30 : 0.10);

        vec3 lit = base * (hemi + sunCol) + vec3(spec);

        if (uIsViewmodel < 0.5) {
          float ao = 0.82 + 0.18 * smoothstep(0.0, 1.35, vWorldPos.y);
          lit *= ao;
          float dist = length(vWorldPos - uCamPos);
          float fog = smoothstep(28.0, 68.0, dist);
          lit = mix(lit, vec3(0.11, 0.16, 0.25), fog * 0.74);
        }

        gl_FragColor = vec4(lit, 1.0);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      console.error('Shader:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      program = null;
      return;
    }
    gl.useProgram(program);

    loc = {
      aPos: gl.getAttribLocation(program, 'aPos'),
      aNormal: gl.getAttribLocation(program, 'aNormal'),
      aColor: gl.getAttribLocation(program, 'aColor'),
      aUV: gl.getAttribLocation(program, 'aUV'),
      aMat: gl.getAttribLocation(program, 'aMat'),
      uVP: gl.getUniformLocation(program, 'uVP'),
      uModel: gl.getUniformLocation(program, 'uModel'),
      uNormalMat: gl.getUniformLocation(program, 'uNormalMat'),
      uTint: gl.getUniformLocation(program, 'uTint'),
      uUseModel: gl.getUniformLocation(program, 'uUseModel'),
      uMatOverride: gl.getUniformLocation(program, 'uMatOverride'),
      uCamPos: gl.getUniformLocation(program, 'uCamPos'),
      uIsViewmodel: gl.getUniformLocation(program, 'uIsViewmodel'),
    };

    const arenaFloatData = new Float32Array(arenaVerts);
    arenaVertCount = arenaFloatData.length / 12;
    arenaBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, arenaBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, arenaFloatData, gl.STATIC_DRAW);

    cubeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, createUnitCubeData(), gl.STATIC_DRAW);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }
  initGL();

  function bindInterleavedAttribs(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const STRIDE = 12 * 4;
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(loc.aNormal);
    gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, STRIDE, 12);
    gl.enableVertexAttribArray(loc.aColor);
    gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, STRIDE, 24);
    gl.enableVertexAttribArray(loc.aUV);
    gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, STRIDE, 36);
    gl.enableVertexAttribArray(loc.aMat);
    gl.vertexAttribPointer(loc.aMat, 1, gl.FLOAT, false, STRIDE, 44);
  }

  function drawCube(tx, ty, tz, ry, rx, rz, sx, sy, sz, r, g, b, emissive = false) {
    composeTRS(modelMat, normalMat, tx, ty, tz, ry, rx, rz, sx, sy, sz);
    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniformMatrix3fv(loc.uNormalMat, false, normalMat);
    gl.uniform3f(loc.uTint, r, g, b);
    gl.uniform1f(loc.uMatOverride, emissive ? 4.0 : 5.0);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }
  // -------------------- Weapons Configuration --------------------
  const WEAPONS = [
    {
      id: 'ar',
      name: 'Sturmgewehr',
      short: 'Gewehr',
      slot: '1',
      auto: true,
      magSize: 30,
      fireInterval: 0.102,
      reloadTime: 1.4,
      damage: 29,
      pellets: 1,
      spreadHip: 0.013,
      spreadAds: 0.002,
      recoilKick: 0.065,
      recoilPitch: 0.018,
      adsFov: 60,
      heavySound: false,
      scopedOverlay: false,
      accent: '#56c2f0',
    },
    {
      id: 'sniper',
      name: 'Scharfschütze',
      short: 'Sniper',
      slot: '2',
      auto: false,
      magSize: 5,
      fireInterval: 0.85,
      reloadTime: 1.75,
      damage: 96, // 192 on headshot -> guaranteed 1-shot headshot!
      pellets: 1,
      spreadHip: 0.048,
      spreadAds: 0.0,
      recoilKick: 0.14,
      recoilPitch: 0.052,
      adsFov: 26,
      heavySound: true,
      scopedOverlay: true,
      accent: '#fbbf24',
    },
    {
      id: 'shotgun',
      name: 'Schrotflinte',
      short: 'Schrot',
      slot: '3',
      auto: false,
      magSize: 6,
      fireInterval: 0.66,
      reloadTime: 1.55,
      damage: 19, // x6 pellets = 114 body / 228 crit close-range!
      pellets: 6,
      spreadHip: 0.072,
      spreadAds: 0.046,
      recoilKick: 0.12,
      recoilPitch: 0.04,
      adsFov: 64,
      heavySound: true,
      scopedOverlay: false,
      jumpBoost: true,
      accent: '#fb7185',
    },
  ];

  const BOT_SPAWNS = [
    [-16, -16], [16, -16], [-17, 15], [17, 15],
    [0, -19], [-19, 5], [19, -5], [-8, -18], [8, -18], [0, 20],
  ];

  const STREAK_BANNERS = {
    2: 'Doppelabschuss',
    3: 'Dreierserie',
    4: 'Viererserie',
    5: 'Fünferserie',
    7: 'Siebenerserie',
    10: 'Unaufhaltsam',
  };

  const BOT_COLORS = [[0.92, 0.24, 0.34], [0.95, 0.45, 0.18], [0.68, 0.26, 0.92]];
  const PLAYER_COLORS = [
    [0.18, 0.75, 0.70], [0.25, 0.52, 0.95], [0.95, 0.76, 0.2], [0.4, 0.8, 0.3],
    [0.95, 0.45, 0.72], [0.8, 0.84, 0.9], [0.95, 0.45, 0.18], [0.6, 0.45, 0.95],
  ];
  const ARENA_PLAYERS = 8;
  const FFA_KILLS = 15;
  const FFA_SECONDS = 240;
  const INTERP_DELAY = 0.16;

  // online state (see the Online section)
  let match = 'lobby'; // 'lobby' | 'live' | 'end'
  let mode = 'ffa';
  let lobbyMode = 'ffa';
  let round = 0;
  let timeLeft = 0;
  let winner = '';
  let endedAt = -10;
  let events = [];
  let feed = [];
  let sendTimer = 0;
  let synced = false;
  let clockOffset = 0;
  let snaps = [];
  let uiButtons = [];
  let botSeq = 0;
  let offNet = [];
  let ticker = null;
  let tickerUrl = '';
  const remotes = new Map(); // other players: truth on the host, interpolated copies on guests

  const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  const SANS = 'system-ui, -apple-system, sans-serif';

  // -------------------- Game State --------------------
  // phase: 'ready' (menu) | 'playing' | 'hold' (focus / mouse lock lost) | 'over'
  let phase = 'ready';
  let paused = false;
  let dirty = true;
  let player = null;
  let weaponIdx = 0;
  let ammo = WEAPONS.map((w) => w.magSize);
  let cooldowns = [0, 0, 0];
  let fireQueued = 0;
  let reloadTimer = 0;
  let reloading = false;
  let adsToggle = false;
  let adsAmount = 0;
  let vmKick = 0;
  let vmBob = 0;
  let muzzleFlash = 0;
  let dynamicSpread = 0;
  let hitmarkerTimer = 0;
  let hitmarkerCrit = false;
  let hitmarkerKill = false;

  let bots = [];
  let corpses = [];
  let enemyBolts = [];
  let tracers = [];
  let sparks = [];
  let floatingTexts = [];
  let damageArcs = [];

  let score = 0;
  let wave = 1;
  let waveKills = 0;
  let waveQuota = 4;
  let waveSpawned = 0;
  let intermission = 0;
  let spawnTimer = 0;
  let volleyTimer = 0;
  let graceTimer = 0;
  let banner = null; // { text, sub, color, life }
  let totalKills = 0;
  let headshots = 0;
  let overAt = 0;
  let aimLock = null; // bot under / near the crosshair (touch aim friction)

  let keys = {};
  let mouseFire = false;
  let mouseRightAds = false;
  const dragLook = { active: false, lastX: 0, lastY: 0 };
  const touches = new Map(); // pointerId -> { role, x, y, ox, oy }
  let stickX = 0;
  let stickY = 0;
  let pointerLocked = false;
  let lockPending = false;
  let lockEverWorked = false;
  let lockFails = 0;
  let dragMode = false; // pointer lock unavailable: drag to look
  let lastTouchAt = -1e9;
  let lastWheelAt = 0;

  let physAcc = 0;
  const FIXED_DT = 1 / 120;
  const GRAVITY = 19.8;
  const STEP_HEIGHT = 0.46;
  const PLAYER_R = 0.42;
  const BOT_R = 0.4;

  let time = 0;
  let rafId = 0;
  let lastTime = 0;

  // Wave scaling: compounding per wave, capped so it stays beatable.
  function difficulty(w) {
    const n = w - 1;
    const squad = online ? Math.max(1, activeCount()) : 1;
    const soft = touchMode && !online;
    return {
      quota: Math.round(Math.min(28, Math.round(4 * Math.pow(1.25, n)) + n) * (1 + 0.6 * (squad - 1))),
      concurrent: Math.min(10, Math.min(7, 2 + Math.floor((w - 1) * 0.8)) + squad - 1),
      hp: Math.round(80 * Math.pow(1.11, n)),
      speed: Math.min(7.2, 3.6 * Math.pow(1.08, n)),
      damage: Math.min(20, 7 * Math.pow(1.09, n)) * (soft ? 0.75 : 1),
      fireGap: Math.max(0.55, 1.9 * Math.pow(0.9, n)),
      spread: Math.max(0.03, 0.15 * Math.pow(0.9, n)) * (soft ? 1.15 : 1),
      react: Math.max(0.3, 1.0 * Math.pow(0.88, n)),
      volleyGap: Math.max(0.14, 0.55 * Math.pow(0.86, n)) / Math.sqrt(squad),
      boltSpeed: Math.min(46, 28 * Math.pow(1.05, n)),
    };
  }

  // -------------------- 3D Collision & Raycasting --------------------
  function overlapsSolid(minX, minY, minZ, maxX, maxY, maxZ) {
    if (minX < -ARENA_HALF || maxX > ARENA_HALF || minZ < -ARENA_HALF || maxZ > ARENA_HALF) {
      return true;
    }
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (
        maxX > b.minX && minX < b.maxX &&
        maxY > b.minY && minY < b.maxY &&
        maxZ > b.minZ && minZ < b.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  // -------------------- Movement & Collision --------------------
  function touchesBox(ent, radius, height, b) {
    return (
      ent.x + radius > b.minX && ent.x - radius < b.maxX &&
      ent.y + height > b.minY && ent.y < b.maxY &&
      ent.z + radius > b.minZ && ent.z - radius < b.maxZ
    );
  }

  // Moves along one horizontal axis; the entity is always pushed back to the side it came from,
  // so it can never be thrown through a wall.
  function moveAxis(ent, axis, delta, radius, height) {
    const prev = ent[axis];
    const lo = axis === 'x' ? 'minX' : 'minZ';
    const hi = axis === 'x' ? 'maxX' : 'maxZ';
    const vel = axis === 'x' ? 'vx' : 'vz';
    ent[axis] = prev + delta;
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (!touchesBox(ent, radius, height, b)) continue;
      const rise = b.maxY - ent.y;
      if (
        rise > 0 && rise <= STEP_HEIGHT && ent.vy <= 0.5 &&
        !overlapsSolid(ent.x - radius, b.maxY + 0.001, ent.z - radius, ent.x + radius, b.maxY + height, ent.z + radius)
      ) {
        ent.y = b.maxY;
        ent.grounded = true;
        continue;
      }
      if (prev + radius <= b[lo] + 1e-4) ent[axis] = b[lo] - radius;
      else if (prev - radius >= b[hi] - 1e-4) ent[axis] = b[hi] + radius;
      else ent[axis] = prev;
      ent[vel] = 0;
    }
    const limit = ARENA_HALF - radius;
    if (ent[axis] > limit) { ent[axis] = limit; ent[vel] = 0; }
    else if (ent[axis] < -limit) { ent[axis] = -limit; ent[vel] = 0; }
  }

  // Safety net: if something ended up inside a box, take the shortest way out.
  function depenetrate(ent, radius, height) {
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (!touchesBox(ent, radius - 0.01, height - 0.01, b)) continue;
      const exits = [
        ['x', b.minX - radius, ent.x - (b.minX - radius)],
        ['x', b.maxX + radius, b.maxX + radius - ent.x],
        ['z', b.minZ - radius, ent.z - (b.minZ - radius)],
        ['z', b.maxZ + radius, b.maxZ + radius - ent.z],
        ['y', b.maxY, b.maxY - ent.y],
      ];
      exits.sort((p, q) => p[2] - q[2]);
      const limit = ARENA_HALF - radius;
      const out = exits.find((e) => e[0] === 'y' || Math.abs(e[1]) <= limit);
      ent[out[0]] = out[1];
    }
  }

  function moveAndSlide3D(ent, radius, height, dt) {
    depenetrate(ent, radius, height);
    moveAxis(ent, 'x', ent.vx * dt, radius, height);
    moveAxis(ent, 'z', ent.vz * dt, radius, height);

    const prevY = ent.y;
    ent.vy -= GRAVITY * dt;
    ent.y += ent.vy * dt;
    ent.grounded = false;

    if (ent.y <= 0) {
      ent.y = 0;
      ent.vy = 0;
      ent.grounded = true;
    }

    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (!touchesBox(ent, radius, height, b)) continue;
      if (ent.vy <= 0 && prevY >= b.maxY - 0.16) {
        ent.y = b.maxY;
        ent.vy = 0;
        ent.grounded = true;
      } else if (ent.vy > 0 && prevY + height <= b.minY + 0.18) {
        ent.y = b.minY - height;
        ent.vy = 0;
      }
    }
  }

  // Slab Ray-AABB intersection returning hit distance t >= 0 or Infinity
  function rayIntersectAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ) {
    let tmin = 0.0;
    let tmax = 120.0;

    if (Math.abs(dx) < 1e-7) {
      if (ox < minX || ox > maxX) return Infinity;
    } else {
      let t1 = (minX - ox) / dx;
      let t2 = (maxX - ox) / dx;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }

    if (Math.abs(dy) < 1e-7) {
      if (oy < minY || oy > maxY) return Infinity;
    } else {
      let t1 = (minY - oy) / dy;
      let t2 = (maxY - oy) / dy;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }

    if (Math.abs(dz) < 1e-7) {
      if (oz < minZ || oz > maxZ) return Infinity;
    } else {
      let t1 = (minZ - oz) / dz;
      let t2 = (maxZ - oz) / dz;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }

    return tmin;
  }

  function raycastWorld(ox, oy, oz, dx, dy, dz, maxDist = 90) {
    let bestT = maxDist;
    // Floor hit
    if (dy < -1e-5 && oy > 0) {
      const tf = -oy / dy;
      if (tf > 0 && tf < bestT) bestT = tf;
    }
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      const t = rayIntersectAABB(ox, oy, oz, dx, dy, dz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
      if (t < bestT) bestT = t;
    }
    return bestT;
  }

  function hasLineOfSight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const hitT = raycastWorld(ax, ay, az, dx / dist, dy / dist, dz / dist, dist);
    return hitT >= dist - 0.15;
  }

  // -------------------- Bot Navigation (layered flow field toward the player) --------------------
  const CELL = 0.8;
  const GRID = Math.round((ARENA_HALF * 2) / CELL);
  const LAYERS = 3;
  const navH = new Float32Array(GRID * GRID * LAYERS).fill(-1);
  const navDist = new Int16Array(GRID * GRID * LAYERS);
  const navQueue = new Int32Array(GRID * GRID * LAYERS);
  let navGoal = -1;
  let navTimer = 0;
  const cellCenter = (i) => -ARENA_HALF + (i + 0.5) * CELL;
  const cellOf = (v) => Math.max(0, Math.min(GRID - 1, Math.floor((v + ARENA_HALF) / CELL)));

  function buildNav() {
    for (let gz = 0; gz < GRID; gz++) {
      for (let gx = 0; gx < GRID; gx++) {
        const x = cellCenter(gx);
        const z = cellCenter(gz);
        const under = solidBoxes.filter((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
        const heights = [...new Set([0, ...under.map((b) => b.maxY)])].sort((a, b) => a - b);
        let layer = 0;
        for (const h of heights) {
          if (layer >= LAYERS || h > 3) break;
          if (under.some((b) => h + 0.05 > b.minY && h + 0.05 < b.maxY)) continue;
          if (overlapsSolid(x - 0.38, h + STEP_HEIGHT + 0.01, z - 0.38, x + 0.38, h + 1.8, z + 0.38)) continue;
          navH[(gz * GRID + gx) * LAYERS + layer++] = h;
        }
      }
    }
  }

  // Node of cell (gx, gz) whose floor matches height y, or -1.
  function nodeAt(gx, gz, y, up = 0.5) {
    if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return -1;
    let best = -1;
    let bestGap = 1e9;
    for (let l = 0; l < LAYERS; l++) {
      const n = (gz * GRID + gx) * LAYERS + l;
      const h = navH[n];
      if (h < 0 || h > y + up) continue;
      if (y - h < bestGap) { bestGap = y - h; best = n; }
    }
    return best;
  }

  function updateNav(dt) {
    navTimer -= dt;
    if (navTimer > 0 || (!online && !player.grounded)) return;
    navTimer = 0.3;
    const goals = [];
    for (const t of targets()) {
      const gx = cellOf(t.x);
      const gz = cellOf(t.z);
      let goal = nodeAt(gx, gz, t.y);
      for (let dz = -1; dz <= 1 && goal < 0; dz++) {
        for (let dx = -1; dx <= 1 && goal < 0; dx++) goal = nodeAt(gx + dx, gz + dz, t.y);
      }
      if (goal >= 0) goals.push(goal);
    }
    const key = goals.join();
    if (!goals.length || key === navGoal) return;
    navGoal = key;
    navDist.fill(-1);
    let tail = 0;
    for (const g of goals) {
      if (navDist[g] >= 0) continue;
      navDist[g] = 0;
      navQueue[tail++] = g;
    }
    let head = 0;
    while (head < tail) {
      const v = navQueue[head++];
      const cell = (v / LAYERS) | 0;
      const vx = cell % GRID;
      const vz = (cell / GRID) | 0;
      const hv = navH[v];
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ux = vx + dx;
          const uz = vz + dz;
          if ((!dx && !dz) || ux < 0 || uz < 0 || ux >= GRID || uz >= GRID) continue;
          for (let l = 0; l < LAYERS; l++) {
            const u = (uz * GRID + ux) * LAYERS + l;
            const hu = navH[u];
            // Edge u -> v: step up at most STEP_HEIGHT, drops are fine.
            if (hu < 0 || navDist[u] >= 0 || hv - hu > STEP_HEIGHT) continue;
            if (dx && dz && (nodeAt(vx, uz, hu, STEP_HEIGHT) < 0 || nodeAt(ux, vz, hu, STEP_HEIGHT) < 0)) continue;
            navDist[u] = navDist[v] + 1;
            navQueue[tail++] = u;
          }
        }
      }
    }
  }

  // Direction for a bot that wants to reach the player (null = no path known).
  function navDirection(b) {
    const gx = cellOf(b.x);
    const gz = cellOf(b.z);
    const own = nodeAt(gx, gz, b.y);
    let bestDist = own >= 0 && navDist[own] >= 0 ? navDist[own] : 32000;
    let bx = 0;
    let bz = 0;
    let found = false;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const n = nodeAt(gx + dx, gz + dz, b.y, STEP_HEIGHT);
        if (n < 0 || navDist[n] < 0 || navDist[n] >= bestDist) continue;
        if (dx && dz && (nodeAt(gx + dx, gz, b.y, STEP_HEIGHT) < 0 || nodeAt(gx, gz + dz, b.y, STEP_HEIGHT) < 0)) continue;
        bestDist = navDist[n];
        bx = cellCenter(gx + dx) - b.x;
        bz = cellCenter(gz + dz) - b.z;
        found = true;
      }
    }
    if (!found) return null;
    const len = Math.hypot(bx, bz) || 1;
    return [bx / len, bz / len];
  }

  buildNav();

  // -------------------- Spawning, Combat & Waves --------------------
  function spawnSparks(x, y, z, r, g, b, count = 8) {
    for (let i = 0; i < count && sparks.length < 160; i++) {
      sparks.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 9,
        vy: 1.5 + Math.random() * 5.5,
        vz: (Math.random() - 0.5) * 9,
        rot: Math.random() * 6.28,
        r, g, b,
        life: 0.28 + Math.random() * 0.24,
        maxLife: 0.52,
      });
    }
  }

  // Prefer spawn points that are far away and out of sight.
  function pickSpawn() {
    let best = BOT_SPAWNS[0];
    let bestScore = -1e9;
    for (const p of BOT_SPAWNS) {
      let s = 30 + Math.random() * 8;
      for (const t of targets()) {
        const d = Math.hypot(p[0] - t.x, p[1] - t.z);
        let v = Math.min(d, 26) + Math.random() * 8;
        if (d < 13) v -= 100;
        if (hasLineOfSight(p[0], 1.55, p[1], t.x, t.y + t.eyeHeight, t.z)) v -= 30;
        s = Math.min(s, v);
      }
      if (bots.some((o) => Math.hypot(o.x - p[0], o.z - p[1]) < 3)) s -= 60;
      if (s > bestScore) { bestScore = s; best = p; }
    }
    return best;
  }

  function placeBot(b) {
    const p = pickSpawn();
    b.x = p[0] + (Math.random() - 0.5) * 1.2;
    b.z = p[1] + (Math.random() - 0.5) * 1.2;
    b.y = 0;
    b.vx = b.vy = b.vz = 0;
    b.yaw = Math.atan2(player.x - b.x, -(player.z - b.z));
    b.spawnT = 0.6;
    b.lostTime = 0;
    b.stuckT = 0;
    b.detour = 0;
    b.lastX = b.x;
    b.lastZ = b.z;
  }

  function spawnBot() {
    const d = difficulty(wave);
    const ci = wave % 3 === 0 ? 2 : wave % 2 === 0 ? 1 : 0;
    const b = {
      bid: ++botSeq,
      ci,
      grounded: true,
      hp: d.hp,
      maxHp: d.hp,
      color: BOT_COLORS[ci],
      hitFlash: 0,
      walkPhase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 0.8 + Math.random() * 1.1,
      fireTimer: 0.3 + Math.random() * d.fireGap,
      react: d.react,
      seen: false,
      losTimer: Math.random() * 0.1,
      charge: 0,
      groundY: 0,
    };
    placeBot(b);
    bots.push(b);
    waveSpawned++;
  }

  function showBanner(text, sub = '', color = '#56c2f0', life = 2.2) {
    banner = { text, sub, color, life };
  }

  function startWave() {
    const d = difficulty(wave);
    waveKills = 0;
    waveSpawned = 0;
    waveQuota = d.quota;
    spawnTimer = 0;
    showBanner(`Welle ${wave}`, `${waveQuota} Gegner`);
    if (online) events.push(['ws', wave, waveQuota]);
    sound.powerup?.();
  }

  // Between waves: bonus, full health and ammo, a few seconds to breathe.
  function clearWave() {
    const bonus = 250 * wave;
    for (const e of entities()) {
      if (online && !e.active) continue;
      e.score += bonus;
      e.hp = e.maxHp;
      if (online && !e.alive) spawnEntity(e);
    }
    score = player.score;
    onScore(score);
    if (online) events.push(['w', wave, bonus]);
    ammo = WEAPONS.map((w) => w.magSize);
    reloading = false;
    reloadTimer = 0;
    enemyBolts = [];
    showBanner(`Welle ${wave} geschafft`, `+${bonus} · HP und Munition voll`, '#fbbf24', 3);
    sound.clearLine?.(wave);
    wave++;
    waveKills = 0;
    waveSpawned = 0;
    waveQuota = difficulty(wave).quota;
    intermission = 4;
  }

  function startReload() {
    const wep = WEAPONS[weaponIdx];
    if (phase !== 'playing' || reloading || ammo[weaponIdx] >= wep.magSize) return;
    reloading = true;
    reloadTimer = wep.reloadTime;
    sound.card?.();
  }

  function switchWeapon(idx) {
    const next = ((idx % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    if (phase !== 'playing' || next === weaponIdx) return;
    weaponIdx = next;
    reloading = false;
    reloadTimer = 0;
    adsToggle = false;
    fireQueued = 0;
    // Short draw time; each weapon keeps its own cycle time, so switching cannot skip it.
    cooldowns[next] = Math.max(cooldowns[next], 0.22);
    vmKick = 0.08;
    sound.click?.();
    if (ammo[next] === 0) startReload();
  }

  function fireCurrentWeapon() {
    if (paused || phase !== 'playing' || reloading) return;
    if (online && (match !== 'live' || !player.alive || !player.active)) return;
    if (cooldowns[weaponIdx] > 0) return;
    const wep = WEAPONS[weaponIdx];
    if (ammo[weaponIdx] <= 0) {
      startReload();
      return;
    }

    fireQueued = 0;
    ammo[weaponIdx]--;
    cooldowns[weaponIdx] = wep.fireInterval;
    vmKick = Math.min(0.22, vmKick + wep.recoilKick);
    muzzleFlash = 0.055;
    sound.shoot?.(wep.heavySound);

    const camX = player.x;
    const camY = player.y + player.eyeHeight;
    const camZ = player.z;
    const baseFwd = getForward(player.yaw, player.pitch);
    const rightX = Math.cos(player.yaw);
    const rightZ = Math.sin(player.yaw);
    const upX = -Math.sin(player.yaw) * Math.sin(player.pitch);
    const upY = Math.cos(player.pitch);
    const upZ = Math.cos(player.yaw) * Math.sin(player.pitch);

    // Shotgun airborne recoil jump-boost
    if (wep.jumpBoost && !player.grounded) {
      player.vx -= baseFwd[0] * 4.6;
      player.vy = Math.min(9.6, player.vy - baseFwd[1] * 6.8);
      player.vz -= baseFwd[2] * 4.6;
    }

    const spread = (adsAmount > 0.65 ? wep.spreadAds : wep.spreadHip) + dynamicSpread * 0.35;
    dynamicSpread = Math.min(0.05, dynamicSpread + 0.014);

    const muzOffSide = (1 - adsAmount) * 0.22;
    const muzX = camX + baseFwd[0] * 0.55 + rightX * muzOffSide - upX * 0.12;
    const muzY = camY + baseFwd[1] * 0.55 - upY * 0.12;
    const muzZ = camZ + baseFwd[2] * 0.55 + rightZ * muzOffSide - upZ * 0.12;

    const dirs = [];
    for (let p = 0; p < wep.pellets; p++) {
      const sx = (Math.random() - 0.5) * 2 * spread;
      const sy = (Math.random() - 0.5) * 2 * spread;
      const dx = baseFwd[0] + rightX * sx + upX * sy;
      const dy = baseFwd[1] + upY * sy;
      const dz = baseFwd[2] + rightZ * sx + upZ * sy;
      const len = Math.hypot(dx, dy, dz) || 1;
      dirs.push([dx / len, dy / len, dz / len]);
    }
    const origin = [camX, camY, camZ];
    const muzzle = [muzX, muzY, muzZ];
    if (online && !net.isHost) {
      net.send('k.fire', {
        r: round, w: weaponIdx, o: origin.map(r2), yaw: r2(player.yaw), pitch: r2(player.pitch),
        d: dirs.map((v) => v.map((n) => Math.round(n * 10000) / 10000)), vt: nowS() + clockOffset - INTERP_DELAY,
      });
      resolveShot(player, origin, dirs, weaponIdx, muzzle, 0, true);
    } else {
      if (online) player.protectT = 0;
      resolveShot(player, origin, dirs, weaponIdx, muzzle, 0);
    }

    player.pitch = Math.min(1.48, player.pitch + wep.recoilPitch * (adsAmount > 0.5 ? 0.65 : 1.0));
    bots = bots.filter((b) => !b.dead);
    if (ammo[weaponIdx] === 0) startReload();
  }

  function hitFeedback(crit, kill) {
    hitmarkerTimer = kill ? 0.26 : 0.14;
    hitmarkerCrit = crit;
    hitmarkerKill = kill;
    sound.hitmarker?.();
    if (kill) sound.score?.();
  }

  function addKill(shooter, head) {
    shooter.streak = shooter.streakT > 0 ? shooter.streak + 1 : 1;
    shooter.streakT = 4.5;
    const base = head ? 150 : 100;
    const pts = base + Math.min(150, (shooter.streak - 1) * 25);
    shooter.score += pts;
    shooter.kills++;
    if (head) shooter.heads++;
    if (shooter === player) {
      if (STREAK_BANNERS[shooter.streak]) showBanner(STREAK_BANNERS[shooter.streak], '', '#fbbf24', 1.6);
      totalKills = shooter.kills;
      headshots = shooter.heads;
      score = shooter.score;
      onScore(score);
    }
    return pts;
  }

  // Traces the pellets of one shot. predictOnly (guests): visuals only, the host decides.
  function resolveShot(shooter, origin, dirs, wi, muzzle, rewindT, predictOnly = false) {
    const wep = WEAPONS[wi];
    const local = shooter === player;
    const ffa = online && mode === 'ffa';
    const foes = ffa ? targets().filter((e) => e !== shooter) : bots;
    const seen = rewindT ? foes.map((f) => rewound(f, rewindT)) : foes;
    const pad = (local ? touchMode : shooter.touch) ? 0.1 : 0; // slightly forgiving hitboxes for thumbs
    const [camX, camY, camZ] = origin;
    const [muzX, muzY, muzZ] = muzzle;
    let anyHit = false;
    let anyCrit = false;
    let anyKill = false;
    let points = 0;
    let damage = 0;
    let at = null;

    for (let p = 0; p < dirs.length; p++) {
      const [dx, dy, dz] = dirs[p];
      let best = null;
      let bestT = raycastWorld(camX, camY, camZ, dx, dy, dz, 85);
      let isHeadshot = false;

      for (let i = 0; i < foes.length; i++) {
        const b = seen[i];
        const headT = rayIntersectAABB(
          camX, camY, camZ, dx, dy, dz,
          b.x - 0.26 - pad, b.y + 1.32, b.z - 0.26 - pad,
          b.x + 0.26 + pad, b.y + 1.84 + pad, b.z + 0.26 + pad
        );
        if (headT < bestT) { bestT = headT; best = foes[i]; isHeadshot = true; }
        const bodyT = rayIntersectAABB(
          camX, camY, camZ, dx, dy, dz,
          b.x - 0.39 - pad, b.y, b.z - 0.39 - pad,
          b.x + 0.39 + pad, b.y + 1.32, b.z + 0.39 + pad
        );
        if (bodyT < bestT) { bestT = bodyT; best = foes[i]; isHeadshot = false; }
      }

      const endX = camX + dx * bestT;
      const endY = camY + dy * bestT;
      const endZ = camZ + dz * bestT;

      tracers.push({
        x1: muzX, y1: muzY, z1: muzZ,
        x2: endX, y2: endY, z2: endZ,
        r: isHeadshot ? 1.0 : 0.38,
        g: isHeadshot ? 0.84 : 0.95,
        b: isHeadshot ? 0.22 : 0.88,
        life: 0.075,
        maxLife: 0.075,
      });
      if (online && !predictOnly && p < 2) {
        events.push(['s', shooter.id, r2(muzX), r2(muzY), r2(muzZ), r2(endX), r2(endY), r2(endZ)]);
      }

      if (!best) {
        if (bestT < 84) spawnSparks(endX, endY, endZ, 0.95, 0.85, 0.55, 4);
        continue;
      }
      spawnSparks(endX, endY, endZ, isHeadshot ? 1.0 : 0.98, isHeadshot ? 0.82 : 0.35, isHeadshot ? 0.18 : 0.35, isHeadshot ? 8 : 4);
      if (predictOnly || best.dead || (ffa && (!best.alive || best.protectT > 0))) continue;

      anyHit = true;
      const dmg = isHeadshot ? wep.damage * 2 : wep.damage;
      damage += dmg;
      at = [endX, endY, endZ];
      if (isHeadshot) anyCrit = true;
      let killed = false;

      if (ffa) {
        hurtEntity(best, dmg, shooter.x, shooter.z, shooter);
        killed = !best.alive;
      } else {
        best.hp -= dmg;
        best.hitFlash = 0.1;
        best.react = Math.min(best.react, 0.35);
        if (best.hp <= 0) {
          killed = true;
          best.dead = true;
          waveKills++;
          spawnSparks(best.x, best.y + 1.1, best.z, 1.0, 0.45, 0.25, 14);
          corpses.push(Object.assign({}, best, { dieT: 0.45, hitFlash: 0, charge: 0 }));
          if (online) events.push(['die', r2(best.x), r2(best.y), r2(best.z), r2(best.yaw), best.ci]);
        }
      }

      if (killed) {
        anyKill = true;
        const pts = addKill(shooter, isHeadshot);
        points += pts;
        if (local) {
          const base = isHeadshot ? 150 : 100;
          floatingTexts.push({
            wx: best.x, wy: best.y + 2.05, wz: best.z,
            text: isHeadshot ? `+${base} Kopfschuss` : `+${base}`,
            color: isHeadshot ? '#fbbf24' : '#56c2f0',
            big: true, life: 1.05, maxLife: 1.05,
          });
        }
      } else if (local && wep.pellets === 1) {
        floatingTexts.push({
          wx: endX, wy: endY + 0.2, wz: endZ,
          text: isHeadshot ? `${dmg} Kopf` : `${dmg}`,
          color: isHeadshot ? '#fde047' : '#f1f5f9',
          big: isHeadshot, life: 0.65, maxLife: 0.65,
        });
      }
    }

    if (!anyHit) return;
    if (local) hitFeedback(anyCrit, anyKill);
    else events.push(['hit', shooter.id, anyCrit ? 1 : 0, anyKill ? 1 : 0, points, r2(at[0]), r2(at[1]), r2(at[2]), damage]);
  }

  function releaseInput() {
    keys = {};
    mouseFire = false;
    mouseRightAds = false;
    dragLook.active = false;
    fireQueued = 0;
    touches.clear();
    stickX = 0;
    stickY = 0;
  }

  function restart() {
    player = {
      x: 0, y: 0, z: 12.0,
      vx: 0, vy: 0, vz: 0,
      yaw: 0, pitch: 0.04, roll: 0,
      grounded: true,
      crouching: false,
      sliding: false,
      slideBoostTimer: 0,
      eyeHeight: 1.58,
      hp: 100,
      maxHp: 100,
      lastDamageTime: -10,
      hurtFlash: 0,
      // scoring and online bookkeeping
      id: net?.selfId || '',
      active: !online,
      alive: true,
      protectT: 0,
      score: 0, kills: 0, deaths: 0, heads: 0, streak: 0, streakT: 0,
      respawnT: 0, spawnSeq: 0, fixSeq: 0, idleSince: 0,
    };
    releaseInput();
    weaponIdx = 0;
    ammo = WEAPONS.map((w) => w.magSize);
    cooldowns = [0, 0, 0];
    reloadTimer = 0;
    reloading = false;
    adsToggle = false;
    adsAmount = 0;
    vmKick = 0;
    vmBob = 0;
    muzzleFlash = 0;
    dynamicSpread = 0;
    hitmarkerTimer = 0;

    bots = [];
    corpses = [];
    enemyBolts = [];
    tracers = [];
    sparks = [];
    floatingTexts = [];
    damageArcs = [];

    score = 0;
    wave = 1;
    waveKills = 0;
    waveSpawned = 0;
    waveQuota = difficulty(1).quota;
    intermission = 0;
    volleyTimer = 0;
    graceTimer = 0;
    banner = null;
    totalKills = 0;
    headshots = 0;
    events = [];
    aimLock = null;
    navGoal = -1;
    navTimer = 0;
    physAcc = 0;
    phase = 'ready';
    dirty = true;
    onScore(0);
  }

  // -------------------- Flow: start / hold / resume --------------------
  function lockSupported() {
    return !touchMode && !dragMode && typeof glCanvas.requestPointerLock === 'function';
  }

  function onLockFailed() {
    if (!lockPending) return;
    lockPending = false;
    lockFails++;
    // Browsers refuse a re-lock for about a second after Esc: wait for another click.
    // If locking never works, fall back to drag-to-look.
    if (lockEverWorked && lockFails < 3) setHold();
    else dragMode = true;
    dirty = true;
  }

  function requestLock() {
    if (!lockSupported() || document.pointerLockElement === glCanvas) return;
    lockPending = true;
    try {
      const req = glCanvas.requestPointerLock();
      if (req && typeof req.catch === 'function') req.catch(onLockFailed);
    } catch {
      onLockFailed();
    }
  }

  function setHold() {
    if (phase !== 'playing') return;
    phase = 'hold';
    releaseInput();
    dirty = true;
  }

  function begin() {
    if (!gl || glLost || paused) return;
    if (online) {
      if (match !== 'live' || phase === 'playing') return;
      releaseInput();
      phase = 'playing';
      lastTime = 0;
      if (net.isHost) {
        player.idleSince = 0;
        if (!player.active) spawnEntity(player);
      }
      sendTimer = 0;
      dirty = true;
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      requestLock();
      return;
    }
    if (phase === 'over') {
      if (performance.now() - overAt < 900) return;
      restart();
    }
    if (phase === 'ready') intermission = 3;
    else graceTimer = 1.2;
    phase = 'playing';
    lastTime = 0;
    dirty = true;
    // Keep Space/Enter away from a focused portal button.
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    requestLock();
  }

  function endGame() {
    phase = 'over';
    overAt = performance.now();
    releaseInput();
    if (document.pointerLockElement === glCanvas) document.exitPointerLock?.();
    sound.gameover?.();
    dirty = true;
  }

  function lookBy(dx, dy, sens) {
    player.yaw += dx * sens;
    player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - dy * sens));
  }

  // -------------------- 120Hz Physics & Bot AI Step --------------------
  function updatePlayer(dt) {
    const keyTurnSpd = 2.4;
    if (keys.ArrowLeft) player.yaw -= keyTurnSpd * dt;
    if (keys.ArrowRight) player.yaw += keyTurnSpd * dt;
    if (keys.ArrowUp) player.pitch = Math.min(1.48, player.pitch + 1.8 * dt);
    if (keys.ArrowDown) player.pitch = Math.max(-1.48, player.pitch - 1.8 * dt);

    let slideHeld = Boolean(keys.KeyC);
    let jumpHeld = Boolean(keys.Space);
    for (const t of touches.values()) {
      if (t.role === 'slide') slideHeld = true;
      if (t.role === 'jump') jumpHeld = true;
    }

    if (!slideHeld && player.crouching) {
      // Only stand up if there is headroom
      if (!overlapsSolid(player.x - PLAYER_R, player.y + 1.15, player.z - PLAYER_R, player.x + PLAYER_R, player.y + 1.76, player.z + PLAYER_R)) {
        player.crouching = false;
        player.sliding = false;
      }
    } else if (slideHeld) {
      const hSpd = Math.hypot(player.vx, player.vz);
      if (!player.crouching && player.grounded && hSpd > 5.5 && player.slideBoostTimer <= 0) {
        // Slide forward impulse
        player.sliding = true;
        player.slideBoostTimer = 0.35;
        const boost = Math.min(13.8, hSpd * 1.18) / hSpd;
        player.vx *= boost;
        player.vz *= boost;
      }
      player.crouching = true;
    }

    if (player.slideBoostTimer > 0) player.slideBoostTimer -= dt;

    const targetEye = player.crouching ? 1.02 : 1.58;
    player.eyeHeight += (targetEye - player.eyeHeight) * Math.min(1, 22 * dt);

    const fwdX = Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = Math.sin(player.yaw);

    const moveF = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stickY;
    const moveR = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stickX;
    let wishX = fwdX * moveF + rightX * moveR;
    let wishZ = fwdZ * moveF + rightZ * moveR;
    const wishLen = Math.hypot(wishX, wishZ);
    const throttle = Math.min(1, wishLen);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const targetRoll = -Math.max(-1, Math.min(1, moveR)) * 0.018 + (player.sliding ? 0.025 : 0);
    player.roll += (targetRoll - player.roll) * Math.min(1, 14 * dt);

    // Holding jump auto-hops on touchdown
    const wasGrounded = player.grounded;
    if (jumpHeld && player.grounded) {
      player.vy = 7.55;
      player.grounded = false;
      if (player.sliding) {
        const hs = Math.hypot(player.vx, player.vz);
        if (hs > 4 && hs < 13.5) {
          player.vx *= 1.05;
          player.vz *= 1.05;
        }
      }
      sound.jump?.();
    }

    if (player.grounded) {
      const friction = player.sliding ? 2.2 : 10.5;
      const spd = Math.hypot(player.vx, player.vz);
      if (spd < 4.2) player.sliding = false;
      if (spd > 0.0001) {
        const k = Math.max(0, spd - spd * friction * dt) / spd;
        player.vx *= k;
        player.vz *= k;
      }

      const maxSpd = (adsAmount > 0.5 ? 5.6 : player.crouching && !player.sliding ? 5.0 : 8.5) * throttle;
      const addSpd = maxSpd - (player.vx * wishX + player.vz * wishZ);
      if (addSpd > 0 && wishLen > 0) {
        const accel = Math.min(addSpd, 88.0 * dt);
        player.vx += wishX * accel;
        player.vz += wishZ * accel;
      }
    } else {
      // Air-strafe acceleration
      const addSpd = 8.8 * throttle - (player.vx * wishX + player.vz * wishZ);
      if (addSpd > 0 && wishLen > 0) {
        const accel = Math.min(addSpd, 28.0 * dt);
        player.vx += wishX * accel;
        player.vz += wishZ * accel;
      }
      if (Math.hypot(player.vx, player.vz) > 14.5) {
        player.vx *= 1 - 1.5 * dt;
        player.vz *= 1 - 1.5 * dt;
      }
    }

    moveAndSlide3D(player, PLAYER_R, player.crouching ? 1.15 : 1.75, dt);

    if (!wasGrounded && player.grounded && slideHeld && Math.hypot(player.vx, player.vz) > 5.5) {
      player.sliding = true;
    }
  }

  // Offline: the player. Online: the closest visible living player, else the closest.
  function botTarget(b, dt) {
    if (!online) return player;
    b.targetTimer = (b.targetTimer || 0) - dt;
    if (b.targetTimer <= 0 || !b.target?.alive || !b.target.active) {
      b.targetTimer = 0.5;
      let best = 1e9;
      b.target = null;
      for (const t of targets()) {
        const seen = hasLineOfSight(b.x, b.y + 1.55, b.z, t.x, t.y + 1.4, t.z);
        const d = Math.hypot(t.x - b.x, t.z - b.z) + (seen ? 0 : 20);
        if (d < best) { best = d; b.target = t; }
      }
    }
    return b.target;
  }

  function updateBot(b, i, d, dt) {
    if (b.hitFlash > 0) b.hitFlash -= dt;
    if (b.spawnT > 0) {
      b.spawnT -= dt;
      return;
    }
    const tgt = botTarget(b, dt);
    if (!tgt) {
      b.charge = 0;
      b.vx = b.vz = 0;
      moveAndSlide3D(b, BOT_R, 1.82, dt);
      return;
    }

    const toPX = tgt.x - b.x;
    const toPZ = tgt.z - b.z;
    const flatDist = Math.hypot(toPX, toPZ) || 1;
    let yawDiff = Math.atan2(toPX, -toPZ) - b.yaw;
    yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));

    b.losTimer -= dt;
    if (b.losTimer <= 0) {
      b.losTimer = 0.1;
      b.seen = hasLineOfSight(b.x, b.y + 1.55, b.z, tgt.x, tgt.y + tgt.eyeHeight * 0.9, tgt.z);
    }

    b.strafeTimer -= dt;
    if (b.strafeTimer <= 0) {
      b.strafeTimer = 0.75 + Math.random() * 1.1;
      b.strafeDir = -b.strafeDir;
    }

    const dirX = toPX / flatDist;
    const dirZ = toPZ / flatDist;
    const perpX = -dirZ * b.strafeDir;
    const perpZ = dirX * b.strafeDir;

    let moveX;
    let moveZ;
    let faceYaw = null;
    const engaging = b.seen && flatDist < 15.5;
    if (b.detour > 0) {
      b.detour -= dt;
      moveX = perpX;
      moveZ = perpZ;
    } else if (engaging) {
      const push = flatDist < 6 ? -0.55 : 0.15;
      moveX = perpX * 0.9 + dirX * push;
      moveZ = perpZ * 0.9 + dirZ * push;
    } else {
      const nav = navDirection(b);
      [moveX, moveZ] = nav || [dirX, dirZ];
      if (!b.seen && nav) faceYaw = Math.atan2(moveX, -moveZ);
    }

    if (faceYaw !== null) {
      yawDiff = Math.atan2(Math.sin(faceYaw - b.yaw), Math.cos(faceYaw - b.yaw));
    }
    b.yaw += Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), (4.8 + wave * 0.4) * dt);

    const mLen = Math.hypot(moveX, moveZ) || 1;
    const spd = d.speed * (engaging ? 0.8 : 1);
    b.vx += ((moveX / mLen) * spd - b.vx) * Math.min(1, 10 * dt);
    b.vz += ((moveZ / mLen) * spd - b.vz) * Math.min(1, 10 * dt);

    // Keep bots from stacking inside each other or the player (collision-aware pushes)
    for (let j = i + 1; j < bots.length; j++) {
      const o = bots[j];
      const sx = b.x - o.x;
      const sz = b.z - o.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.001 && sd < 1.05 && Math.abs(b.y - o.y) < 1.6) {
        const push = (1.05 - sd) * 4 * dt;
        moveAxis(b, 'x', (sx / sd) * push, BOT_R, 1.82);
        moveAxis(b, 'z', (sz / sd) * push, BOT_R, 1.82);
        moveAxis(o, 'x', (-sx / sd) * push, BOT_R, 1.82);
        moveAxis(o, 'z', (-sz / sd) * push, BOT_R, 1.82);
      }
    }
    if (flatDist < 0.9 && Math.abs(b.y - tgt.y) < 1.6) {
      const push = (0.9 - flatDist) * 8 * dt;
      moveAxis(b, 'x', -dirX * push, BOT_R, 1.82);
      moveAxis(b, 'z', -dirZ * push, BOT_R, 1.82);
    }

    moveAndSlide3D(b, BOT_R, 1.82, dt);
    if (b.grounded) b.groundY = b.y;
    b.walkPhase += Math.hypot(b.vx, b.vz) * dt * 2.4;

    // Unstick: hop and sidestep; a bot that stays lost far away is moved to a new spawn.
    b.stuckT += dt;
    if (b.stuckT >= 0.8) {
      if (Math.hypot(b.x - b.lastX, b.z - b.lastZ) < 0.3) {
        if (engaging) b.strafeDir = -b.strafeDir;
        else {
          b.detour = 0.45;
          if (b.grounded) b.vy = 7.45;
        }
      }
      b.stuckT = 0;
      b.lastX = b.x;
      b.lastZ = b.z;
    }
    b.lostTime = b.seen ? 0 : b.lostTime + dt;
    if (b.lostTime > 16 && flatDist > 12) placeBot(b);

    // Shooting: reaction time, visible wind-up, shared volley gap, never through walls.
    b.charge = 0;
    if (!b.seen || flatDist > 34) {
      b.react = Math.max(b.react, d.react * 0.6);
      return;
    }
    if (b.react > 0) {
      b.react -= dt;
      return;
    }
    if (Math.abs(yawDiff) > 0.6 || graceTimer > 0) return;
    b.fireTimer -= dt;
    if (b.fireTimer < 0.35) b.charge = 1 - Math.max(0, b.fireTimer) / 0.35;
    if (b.fireTimer > 0 || volleyTimer > 0) return;

    const sin = Math.sin(b.yaw);
    const cos = Math.cos(b.yaw);
    const ox = b.x + cos * 0.24 + sin * 0.7;
    const oy = b.y + 1.12;
    const oz = b.z + sin * 0.24 - cos * 0.7;
    const aimY = tgt.y + tgt.eyeHeight * 0.78;
    if (!hasLineOfSight(b.x, oy, b.z, ox, oy, oz) || !hasLineOfSight(ox, oy, oz, tgt.x, aimY, tgt.z)) {
      b.fireTimer = 0.25;
      return;
    }
    b.fireTimer = d.fireGap + Math.random() * 0.6;
    volleyTimer = d.volleyGap;
    const dx = tgt.x - ox + (Math.random() - 0.5) * flatDist * d.spread;
    const dy = aimY - oy + (Math.random() - 0.5) * flatDist * d.spread * 0.6;
    const dz = tgt.z - oz + (Math.random() - 0.5) * flatDist * d.spread;
    const len = Math.hypot(dx, dy, dz) || 1;
    enemyBolts.push({
      x: ox, y: oy, z: oz,
      vx: (dx / len) * d.boltSpeed,
      vy: (dy / len) * d.boltSpeed,
      vz: (dz / len) * d.boltSpeed,
      srcX: b.x,
      srcZ: b.z,
      dmg: Math.round(d.damage * (online && tgt.touch ? 0.75 : 1)),
      life: 1.8,
    });
    if (online) {
      const eb = enemyBolts[enemyBolts.length - 1];
      events.push(['b', ...[eb.x, eb.y, eb.z, eb.vx, eb.vy, eb.vz, eb.srcX, eb.srcZ].map(r2)]);
    }
    sound.tone?.(430, 0.07, 'square', Math.max(0.008, 0.035 - flatDist * 0.0009), 150);
  }

  function updateBolts(dt) {
    for (let i = enemyBolts.length - 1; i >= 0; i--) {
      const bolt = enemyBolts[i];
      const spd = Math.hypot(bolt.vx, bolt.vy, bolt.vz);
      const stepLen = spd * dt;
      // Swept test so fast bolts cannot skip through thin cover
      const wallT = raycastWorld(bolt.x, bolt.y, bolt.z, bolt.vx / spd, bolt.vy / spd, bolt.vz / spd, stepLen);
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.z += bolt.vz * dt;
      bolt.life -= dt;

      if (bolt.life <= 0 || wallT < stepLen) {
        spawnSparks(bolt.x - bolt.vx * dt, Math.max(0.05, bolt.y - bolt.vy * dt), bolt.z - bolt.vz * dt, 1.0, 0.32, 0.28, 3);
        enemyBolts.splice(i, 1);
        continue;
      }

      const hit = targets().find((t) => {
        const pH = t.crouching ? 1.15 : 1.75;
        return bolt.y >= t.y && bolt.y <= t.y + pH && Math.hypot(bolt.x - t.x, bolt.z - t.z) < 0.48;
      });
      if (hit) {
        enemyBolts.splice(i, 1);
        if (!online || net.isHost) hurtEntity(hit, bolt.dmg, bolt.srcX, bolt.srcZ, null);
        if (!online && phase !== 'playing') return;
      }
    }
  }

  function localHurt(srcX, srcZ) {
    player.hurtFlash = Math.min(1, player.hurtFlash + 0.55);
    damageArcs.push({ srcX, srcZ, life: 1.05, maxLife: 1.05 });
    sound.hit?.();
  }

  function hurtEntity(t, dmg, srcX, srcZ, attacker) {
    if (t.protectT > 0) return;
    t.hp = Math.max(0, t.hp - dmg);
    t.lastDamageTime = time;
    if (t === player) localHurt(srcX, srcZ);
    else events.push(['h', t.id, r2(srcX), r2(srcZ)]);
    if (t.hp > 0) return;
    if (online) killEntity(t, attacker);
    else endGame();
  }

  function botStep(dt) {
    updateNav(dt);
    const d = difficulty(wave);
    if (volleyTimer > 0) volleyTimer -= dt;
    for (let i = 0; i < bots.length; i++) updateBot(bots[i], i, d, dt);
  }

  function physicsStep(dt) {
    updatePlayer(dt);
    botStep(dt);
    updateBolts(dt);
  }

  // Closest visible bot near the crosshair (slows touch look so thumbs can track)
  function findAimLock() {
    const f = getForward(player.yaw, player.pitch);
    const ex = player.x;
    const ey = player.y + player.eyeHeight;
    const ez = player.z;
    let best = null;
    let bestAng = 0.11;
    for (const b of online && mode === 'ffa' ? otherPlayers() : bots) {
      const dx = b.x - ex;
      const dy = b.y + 1.15 - ey;
      const dz = b.z - ez;
      const len = Math.hypot(dx, dy, dz) || 1;
      const ang = Math.acos(Math.max(-1, Math.min(1, (dx * f[0] + dy * f[1] + dz * f[2]) / len)));
      if (ang < bestAng && hasLineOfSight(ex, ey, ez, b.x, b.y + 1.15, b.z)) {
        bestAng = ang;
        best = b;
      }
    }
    return best;
  }

  function updateEffects(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.vy -= 18 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.04) {
        s.y = 0.04;
        s.vy = Math.abs(s.vy) * 0.42;
        s.vx *= 0.7;
        s.vz *= 0.7;
      }
      s.rot += 8 * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      if (tracers[i].life <= 0) tracers.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      floatingTexts[i].wy += 0.95 * dt;
      floatingTexts[i].life -= dt;
      if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
    }
    for (let i = damageArcs.length - 1; i >= 0; i--) {
      damageArcs[i].life -= dt;
      if (damageArcs[i].life <= 0) damageArcs.splice(i, 1);
    }
    for (let i = corpses.length - 1; i >= 0; i--) {
      corpses[i].dieT -= dt;
      if (corpses[i].dieT <= 0) corpses.splice(i, 1);
    }
    if (hitmarkerTimer > 0) hitmarkerTimer -= dt;
    if (muzzleFlash > 0) muzzleFlash -= dt;
    if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt * 1.8);
    if (banner && (banner.life -= dt) <= 0) banner = null;
    vmKick *= Math.exp(-16 * dt);
  }

  function tickWeapons(dt) {
    for (let i = 0; i < cooldowns.length; i++) cooldowns[i] = Math.max(0, cooldowns[i] - dt);
    if (graceTimer > 0) graceTimer -= dt;
    if (player.streakT > 0) player.streakT -= dt;
    dynamicSpread = Math.max(0, dynamicSpread - dt * 0.065);

    if (reloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloading = false;
        ammo[weaponIdx] = WEAPONS[weaponIdx].magSize;
        sound.place?.();
      }
    }

    const ads = !reloading && (mouseRightAds || adsToggle || Boolean(keys.KeyE));
    adsAmount += ((ads ? 1 : 0) - adsAmount) * (1 - Math.exp(-18 * dt));

    let touchFire = false;
    for (const t of touches.values()) if (t.role === 'fire') touchFire = true;
    aimLock = touchMode ? findAimLock() : null;
    if (aimLock && touchFire) {
      // Gentle pull toward the target while the fire button is held
      let diff = Math.atan2(aimLock.x - player.x, -(aimLock.z - player.z)) - player.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.yaw += diff * Math.min(1, 2.5 * dt);
    }

    // Touch: holding fire repeats every weapon. Mouse: only the automatic rifle.
    if (touchFire || (mouseFire && WEAPONS[weaponIdx].auto)) fireCurrentWeapon();
    else if (fireQueued > 0) {
      fireQueued -= dt;
      fireCurrentWeapon();
    }

  }

  function waveFlow(dt) {
    if (intermission > 0) {
      intermission -= dt;
      if (intermission <= 0) startWave();
      return;
    }
    spawnTimer -= dt;
    if (waveSpawned < waveQuota) {
      if (bots.length < difficulty(wave).concurrent && spawnTimer <= 0) {
        spawnBot();
        spawnTimer = 0.7;
      }
    } else if (bots.length === 0) {
      clearWave();
    }
  }

  function update(dt) {
    if (online) {
      updateOnline(dt);
      return;
    }
    updateEffects(dt);
    if (phase !== 'playing') return;
    time += dt;
    tickWeapons(dt);

    // Health regeneration after 3.5s without damage
    if (player.hp < player.maxHp && time - player.lastDamageTime >= 3.5) {
      player.hp = Math.min(player.maxHp, player.hp + 28 * dt);
    }

    physAcc = Math.min(0.1, physAcc + dt);
    while (physAcc >= FIXED_DT && phase === 'playing') {
      physAcc -= FIXED_DT;
      physicsStep(FIXED_DT);
    }
    if (phase !== 'playing') return;
    waveFlow(dt);

    const hSpd = Math.hypot(player.vx, player.vz);
    if (player.grounded && hSpd > 0.4 && !player.sliding) vmBob += hSpd * dt * 1.85;
  }

  // -------------------- 3D WebGL Scene & Viewmodel Renderer --------------------
  function drawArticulatedBot(b, sink = 0) {
    const c = b.hitFlash > 0 ? [1.0, 1.0, 1.0] : b.color;
    const dark = b.hitFlash > 0 ? [0.9, 0.9, 0.9] : [0.18, 0.21, 0.27];
    const yaw = b.yaw;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);

    // Helper placing local (lx, ly, lz) rotated around bot yaw
    const part = (lx, ly, lz, pitchX, sx, sy, sz, col, emissive = false) => {
      const wx = b.x + cos * lx + sin * lz;
      const wy = b.y + ly - sink;
      const wz = b.z + sin * lx - cos * lz;
      drawCube(wx, wy, wz, -yaw, pitchX, 0, sx, sy, sz, col[0], col[1], col[2], emissive);
    };

    const swing = Math.sin(b.walkPhase) * 0.48;

    // Articulated Legs
    part(-0.16, 0.34, 0, swing, 0.20, 0.66, 0.22, dark);
    part(0.16, 0.34, 0, -swing, 0.20, 0.66, 0.22, dark);

    // Armored Torso + Tactical Chest Core
    part(0, 0.98, 0, 0, 0.56, 0.64, 0.34, c);
    part(0, 1.02, 0.18, 0, 0.34, 0.26, 0.05, dark);
    part(0, 1.04, 0.20, 0, 0.16, 0.08, 0.04, [1.0, 0.82, 0.25], true);

    // Shoulders, Arms & Bot Rifle aimed forward (+Z in bot local coords = -cos(yaw) in world Z)
    part(-0.35, 1.08, 0.10, 0.35, 0.16, 0.46, 0.18, c);
    part(0.35, 1.08, 0.20, 1.15, 0.16, 0.48, 0.18, c);
    part(0.24, 1.08, 0.48, 0, 0.10, 0.13, 0.68, [0.12, 0.14, 0.18]);

    // Distinct 3D Blocky Head + Glowing Cyber Visor (matches Head Hitbox y = 1.32..1.84!)
    const headCol = b.hitFlash > 0 ? [1, 1, 1] : [0.90, 0.86, 0.80];
    part(0, 1.57, 0, 0, 0.44, 0.44, 0.44, headCol);
    // Helmet top cap
    part(0, 1.78, -0.01, 0, 0.47, 0.10, 0.47, c);
    // Glowing Neon Visor
    part(0, 1.59, 0.225, 0, 0.36, 0.12, 0.04, [1.0, 0.22, 0.32], true);
    // Wind-up glow at the muzzle warns before a shot
    if (b.charge > 0) {
      const s = 0.06 + b.charge * 0.16;
      part(0.24, 1.1, 0.86, 0, s, s, s, [1.0, 0.45 + b.charge * 0.4, 0.3], true);
    }
  }

  function draw3DBeam(x1, y1, z1, x2, y2, z2, thickness, r, g, b) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.02) return;
    const cx = (x1 + x2) * 0.5;
    const cy = (y1 + y2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const horiz = Math.hypot(dx, dz);
    const ry = Math.atan2(dx, dz);
    const rx = -Math.atan2(dy, horiz);
    drawCube(cx, cy, cz, ry, rx, 0, thickness, thickness, len, r, g, b, true);
  }

  function drawFirstPersonWeapon() {
    const wep = WEAPONS[weaponIdx];
    // Hide 3D sniper model when fully zoomed into Sniper Scope HUD
    if (wep.scopedOverlay && adsAmount > 0.78) return;

    gl.clear(gl.DEPTH_BUFFER_BIT);
    mat4Perspective(vmProjMat, ((W < H ? 72 : 58) * Math.PI) / 180, W / H, 0.04, 8.0);
    // Pull the weapon toward the middle on narrow (portrait) screens
    const side = Math.min(1, W / H / 1.4);
    gl.uniformMatrix4fv(loc.uVP, false, vmProjMat);
    gl.uniform3f(loc.uCamPos, 0, 0, 0);
    gl.uniform1f(loc.uIsViewmodel, 1.0);
    gl.uniform1f(loc.uUseModel, 1.0);

    const bobScale = (1 - adsAmount * 0.85) * (player.sliding ? 0.15 : 1);
    const bobX = Math.cos(vmBob) * 0.014 * bobScale;
    const bobY = Math.abs(Math.sin(vmBob)) * -0.014 * bobScale;

    let reloadProg = 0;
    if (reloading) {
      reloadProg = Math.sin((1 - reloadTimer / wep.reloadTime) * Math.PI);
    }

    const baseX = 0.24 * side * (1 - adsAmount) + bobX;
    const baseY = (-0.21 + 0.078 * adsAmount) + bobY - reloadProg * 0.11;
    const baseZ = (-0.47 + 0.10 * adsAmount) + vmKick;
    const tiltX = vmKick * 1.1 - reloadProg * 0.65;
    const tiltZ = reloadProg * 0.48 - player.roll * 1.8;

    const ct = Math.cos(tiltX), st = Math.sin(tiltX);
    const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);

    const gunPart = (lx, ly, lz, sx, sy, sz, r, g, b, emissive = false) => {
      // Rotate local offset by reload/recoil tilt around grip origin
      const rx1 = lx * cz - ly * sz;
      const ry1 = lx * sz + ly * cz;
      const ry2 = ry1 * ct - lz * st;
      const rz2 = ry1 * st + lz * ct;
      drawCube(baseX + rx1, baseY + ry2, baseZ + rz2, 0, tiltX, tiltZ, sx, sy, sz, r, g, b, emissive);
    };

    if (weaponIdx === 0) {
      // 1: Assault Rifle (angular cyber chassis + holo sight + animated mag)
      gunPart(0, 0, 0, 0.068, 0.085, 0.38, 0.18, 0.21, 0.26); // Receiver
      gunPart(0, 0.038, -0.02, 0.052, 0.018, 0.34, 0.20, 0.88, 0.80, true); // Cyan cyber rail
      gunPart(0, 0.01, -0.30, 0.026, 0.026, 0.28, 0.12, 0.14, 0.17); // Barrel
      gunPart(0, -0.01, -0.22, 0.054, 0.055, 0.18, 0.28, 0.32, 0.38); // Handguard
      gunPart(0, -0.02, 0.23, 0.054, 0.075, 0.16, 0.15, 0.17, 0.21); // Stock
      // Magazine drops slightly during reload!
      gunPart(0, -0.10 - reloadProg * 0.12, -0.04, 0.044, 0.14, 0.068, 0.24, 0.27, 0.33);
      // Holographic sight hood & glowing reticle dot
      gunPart(0, 0.068, 0.03, 0.046, 0.042, 0.06, 0.14, 0.16, 0.20);
      gunPart(0, 0.068, 0.03, 0.008, 0.008, 0.01, 0.25, 1.0, 0.88, true);
    } else if (weaponIdx === 1) {
      // 2: Sniper Rifle (gold/slate chassis + long fluted barrel + optic scope)
      gunPart(0, 0, 0.02, 0.064, 0.082, 0.44, 0.22, 0.25, 0.31);
      gunPart(0, 0.02, -0.04, 0.068, 0.022, 0.36, 0.96, 0.75, 0.18); // Gold accent cheek
      gunPart(0, 0.016, -0.40, 0.024, 0.024, 0.46, 0.12, 0.14, 0.17); // Long barrel
      gunPart(0, 0.016, -0.64, 0.038, 0.032, 0.055, 0.16, 0.18, 0.22); // Muzzle brake
      // Scope tube & mounts
      gunPart(0, 0.082, -0.01, 0.046, 0.046, 0.24, 0.13, 0.15, 0.19);
      gunPart(0, 0.082, 0.112, 0.036, 0.036, 0.01, 0.22, 0.88, 0.95, true); // Scope lens
      gunPart(0.045, 0.02, 0.06, 0.04, 0.014, 0.014, 0.75, 0.78, 0.82); // Bolt handle
    } else {
      // 3: Shotgun (Vince-12G heavy twin-tube tactical pump)
      gunPart(0, 0, 0.02, 0.078, 0.092, 0.36, 0.22, 0.24, 0.29);
      gunPart(0, 0.038, 0.0, 0.06, 0.016, 0.30, 0.96, 0.34, 0.45, true); // Crimson rail
      gunPart(0, 0.024, -0.28, 0.036, 0.036, 0.30, 0.14, 0.16, 0.20); // Top barrel
      gunPart(0, -0.014, -0.26, 0.032, 0.032, 0.26, 0.18, 0.20, 0.24); // Mag tube
      // Pump forend slides back right after firing!
      const pumpOffset = Math.min(0.09, vmKick * 0.75);
      gunPart(0, -0.022, -0.22 + pumpOffset, 0.064, 0.056, 0.15, 0.75, 0.46, 0.26);
    }

    // Muzzle flash star
    if (muzzleFlash > 0) {
      const flashZ = weaponIdx === 1 ? -0.68 : -0.47;
      gunPart(0, 0.016, flashZ, 0.095, 0.022, 0.02, 1.0, 0.88, 0.38, true);
      gunPart(0, 0.016, flashZ, 0.022, 0.095, 0.02, 1.0, 0.72, 0.24, true);
    }
  }

  // Vertical FOV that keeps a usable horizontal view on tall phones and very wide screens.
  function baseFov() {
    const aspect = W / H;
    const tanV = Math.tan((39 * Math.PI) / 180);
    const minH = Math.tan((35 * Math.PI) / 180);
    const maxH = Math.tan((54 * Math.PI) / 180);
    let t = Math.max(tanV, minH / aspect);
    t = Math.min(t, maxH / aspect, Math.tan((49 * Math.PI) / 180));
    return 2 * Math.atan(t);
  }

  // Current FOV including aim zoom, and its zoom factor relative to hip view.
  function zoomFactor() {
    const ads = Math.tan((WEAPONS[weaponIdx].adsFov * Math.PI) / 360) / Math.tan((39 * Math.PI) / 180);
    return 1 + (ads - 1) * adsAmount;
  }

  function renderWebGL() {
    if (!gl || glLost || !program) return;

    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.clearColor(0.09, 0.13, 0.21, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);

    const fov = 2 * Math.atan(Math.tan(baseFov() / 2) * zoomFactor());
    const camX = player.x;
    const camY = player.y + player.eyeHeight;
    const camZ = player.z;

    mat4Perspective(projMat, fov, W / H, 0.08, 110.0);
    buildFPSView(viewMat, camX, camY, camZ, player.yaw, player.pitch, player.roll);
    mat4Multiply(vpMat, projMat, viewMat);

    gl.uniformMatrix4fv(loc.uVP, false, vpMat);
    gl.uniform3f(loc.uCamPos, camX, camY, camZ);
    gl.uniform1f(loc.uIsViewmodel, 0.0);

    // 1. Static arena (single draw call)
    bindInterleavedAttribs(arenaBuffer);
    gl.uniform1f(loc.uUseModel, 0.0);
    gl.uniform1f(loc.uMatOverride, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, arenaVertCount);

    // 2. Bots, bolts, tracers & sparks
    bindInterleavedAttribs(cubeBuffer);
    gl.uniform1f(loc.uUseModel, 1.0);

    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      drawCube(b.x, b.groundY + 0.012, b.z, -b.yaw, 0, 0, 0.84, 0.012, 0.62, 0.2, 0.18, 0.17, true);
      drawArticulatedBot(b, b.spawnT > 0 ? (b.spawnT / 0.6) * 1.9 : 0);
    }
    for (const o of otherPlayers()) {
      drawCube(o.x, o.groundY + 0.012, o.z, -o.yaw, 0, 0, 0.84, 0.012, 0.62, 0.2, 0.18, 0.17, true);
      drawArticulatedBot(o);
    }
    for (let i = 0; i < corpses.length; i++) {
      drawArticulatedBot(corpses[i], (1 - corpses[i].dieT / 0.45) * 1.9);
    }

    for (let i = 0; i < enemyBolts.length; i++) {
      const eb = enemyBolts[i];
      draw3DBeam(
        eb.x - eb.vx * 0.024, eb.y - eb.vy * 0.024, eb.z - eb.vz * 0.024,
        eb.x + eb.vx * 0.012, eb.y + eb.vy * 0.012, eb.z + eb.vz * 0.012,
        0.075, 1.0, 0.24, 0.30
      );
    }
    for (let i = 0; i < tracers.length; i++) {
      const tr = tracers[i];
      draw3DBeam(tr.x1, tr.y1, tr.z1, tr.x2, tr.y2, tr.z2, 0.028, tr.r, tr.g, tr.b);
    }
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const sc = 0.075 * (sp.life / sp.maxLife);
      drawCube(sp.x, sp.y, sp.z, sp.rot, sp.rot * 0.7, 0, sc, sc, sc, sp.r, sp.g, sp.b, true);
    }

    // 3. Sky gradient, pushed to the far plane so only uncovered pixels are shaded
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    gl.cullFace(gl.FRONT);
    composeTRS(modelMat, normalMat, camX, camY, camZ, 0, 0, 0, 60, 60, 60);
    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniformMatrix3fv(loc.uNormalMat, false, normalMat);
    gl.uniform3f(loc.uTint, 1, 1, 1);
    gl.uniform1f(loc.uMatOverride, 6.0);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
    gl.cullFace(gl.BACK);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);

    // 4. First-person weapon
    if (!online || (match === 'live' && player.active && player.alive)) drawFirstPersonWeapon();
  }

  // -------------------- 2D HUD Overlay --------------------
  // Thumb controls, anchored to the bottom corners. Also used for hit testing.
  function touchLayout() {
    const k = Math.max(0.8, Math.min(1.15, Math.min(W, H) / 366));
    const at = (dx, dy, r) => ({ x: W - dx * k, y: H - dy * k, r: r * k });
    const short = H < 340;
    return {
      stick: { x: 82 * k, y: H - 92 * k, r: 56 * k },
      fire: at(66, 122, 41),
      jump: at(56, 40, 30),
      aim: at(58, 204, 28),
      reload: at(138, 54, 27),
      slide: at(148, 172, 26),
      weapon: short
        ? { x: W - 290 * k, y: H - 58 * k, w: 108 * k, h: 46 * k }
        : { x: W - 118 * k, y: H - 296 * k, w: 108 * k, h: 48 * k },
    };
  }

  function panel(x, y, w, h, r = 9, fill = 'rgba(11, 15, 23, 0.8)') {
    hud.fillStyle = fill;
    hud.beginPath();
    hud.roundRect(x, y, w, h, r);
    hud.fill();
    hud.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    hud.lineWidth = 1;
    hud.stroke();
  }

  function label(text, x, y, size, color, align = 'left', weight = 700, family = MONO) {
    hud.font = `${weight} ${size}px ${family}`;
    hud.textAlign = align;
    hud.fillStyle = color;
    hud.fillText(text, x, y);
    hud.textAlign = 'left';
  }

  function wrapText(text, maxW) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && hud.measureText(next).width > maxW) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    return lines;
  }

  function drawCard(title, blocks, hint) {
    hud.fillStyle = 'rgba(8, 10, 14, 0.62)';
    hud.fillRect(0, 0, W, H);
    const cardW = Math.min(420, W - 24);
    const rows = [];
    for (const [text, color] of blocks) {
      hud.font = `500 13px ${SANS}`;
      for (const line of wrapText(text, cardW - 36)) rows.push([line, color]);
      rows.push(null);
    }
    rows.pop();
    const bodyH = rows.reduce((sum, r) => sum + (r ? 19 : 9), 0);
    const cardH = Math.min(H - 8, 62 + bodyH + 52);
    const x = (W - cardW) / 2;
    const y = Math.max(4, (H - cardH) / 2);
    panel(x, y, cardW, cardH, 14, 'rgba(24, 25, 28, 0.97)');
    label(title, W / 2, y + 36, 22, '#eef0f5', 'center', 600, SANS);
    let ty = y + 66;
    for (const row of rows) {
      if (!row) { ty += 9; continue; }
      label(row[0], W / 2, ty, 13, row[1], 'center', 500, SANS);
      ty += 19;
    }
    label(hint, W / 2, y + cardH - 20, 14, '#56c2f0', 'center', 600, SANS);
  }

  function drawScope() {
    const r = Math.min(W, H) * 0.46;
    const cx = W / 2;
    const cy = H / 2;
    hud.fillStyle = 'rgba(5, 7, 11, 0.92)';
    hud.beginPath();
    hud.rect(0, 0, W, H);
    hud.arc(cx, cy, r, 0, Math.PI * 2, true);
    hud.fill();
    hud.strokeStyle = 'rgba(15, 23, 32, 0.92)';
    hud.lineWidth = 1.4;
    hud.beginPath();
    hud.moveTo(cx - r, cy); hud.lineTo(cx + r, cy);
    hud.moveTo(cx, cy - r); hud.lineTo(cx, cy + r);
    for (let m = -4; m <= 4; m++) {
      if (!m) continue;
      const d = (m * r) / 5.5;
      hud.moveTo(cx + d, cy - 4); hud.lineTo(cx + d, cy + 4);
      hud.moveTo(cx - 4, cy + d); hud.lineTo(cx + 4, cy + d);
    }
    hud.stroke();
    hud.fillStyle = '#fb7185';
    hud.beginPath();
    hud.arc(cx, cy, 2.4, 0, Math.PI * 2);
    hud.fill();
    hud.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    hud.lineWidth = 2.2;
    hud.beginPath();
    hud.arc(cx, cy, r, 0, Math.PI * 2);
    hud.stroke();
  }

  function drawWorldMarkers() {
    const ex = player.x;
    const ey = player.y + player.eyeHeight;
    const ez = player.z;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (b.hp >= b.maxHp || !hasLineOfSight(ex, ey, ez, b.x, b.y + 1.6, b.z)) continue;
      const p = projectWorldToHUD(b.x, b.y + 2.02, b.z);
      if (!p || p.w > 42) continue;
      const bw = Math.max(24, Math.min(54, 420 / p.w));
      hud.fillStyle = 'rgba(10, 14, 20, 0.78)';
      hud.fillRect(p.x - bw / 2 - 1, p.y - 1, bw + 2, 6.5);
      hud.fillStyle = '#fb7185';
      hud.fillRect(p.x - bw / 2, p.y, bw * Math.max(0, b.hp / b.maxHp), 4.5);
    }
    for (const ft of floatingTexts) {
      const p = projectWorldToHUD(ft.wx, ft.wy, ft.wz);
      if (!p) continue;
      hud.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      const size = ft.big ? 15 : 13;
      label(ft.text, p.x + 1, p.y + 1, size, 'rgba(0, 0, 0, 0.7)', 'center', 800);
      label(ft.text, p.x, p.y, size, ft.color, 'center', 800);
    }
    hud.globalAlpha = 1;
  }

  function drawCrosshair() {
    const wep = WEAPONS[weaponIdx];
    const cx = W / 2;
    const cy = H / 2;
    const scoped = wep.scopedOverlay && adsAmount > 0.78;
    if (!scoped) {
      const moveSpd = Math.hypot(player.vx, player.vz);
      const gap =
        (wep.id === 'shotgun' ? 13 : 5) * (1 - adsAmount * 0.65) +
        dynamicSpread * 180 +
        moveSpd * 0.45 * (1 - adsAmount * 0.5);
      const len = wep.id === 'shotgun' ? 6 : 8;
      hud.strokeStyle = aimLock ? '#fb7185' : 'rgba(241, 245, 249, 0.92)';
      hud.lineWidth = 1.8;
      hud.beginPath();
      hud.moveTo(cx - gap - len, cy); hud.lineTo(cx - gap, cy);
      hud.moveTo(cx + gap, cy); hud.lineTo(cx + gap + len, cy);
      hud.moveTo(cx, cy - gap - len); hud.lineTo(cx, cy - gap);
      hud.moveTo(cx, cy + gap); hud.lineTo(cx, cy + gap + len);
      hud.stroke();
      hud.fillStyle = wep.accent;
      hud.beginPath();
      hud.arc(cx, cy, 1.7, 0, Math.PI * 2);
      hud.fill();
    }

    if (hitmarkerTimer > 0) {
      const a = hitmarkerKill ? 6 : 4;
      const z = hitmarkerKill ? 15 : 10;
      hud.strokeStyle = hitmarkerKill ? '#fb7185' : hitmarkerCrit ? '#fbbf24' : '#ffffff';
      hud.lineWidth = hitmarkerKill || hitmarkerCrit ? 2.8 : 2;
      hud.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        hud.moveTo(cx + sx * z, cy + sy * z);
        hud.lineTo(cx + sx * a, cy + sy * a);
      }
      hud.stroke();
    }

    if (reloading) {
      const prog = 1 - Math.max(0, reloadTimer) / wep.reloadTime;
      hud.lineWidth = 3;
      hud.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      hud.beginPath();
      hud.arc(cx, cy, 24, 0, Math.PI * 2);
      hud.stroke();
      hud.strokeStyle = '#fbbf24';
      hud.beginPath();
      hud.arc(cx, cy, 24, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      hud.stroke();
      label('Lädt nach', cx, cy + 44, 11, '#fbbf24', 'center');
    } else if (ammo[weaponIdx] <= Math.ceil(wep.magSize * 0.2)) {
      label(touchMode ? 'Wenig Munition' : 'R · Nachladen', cx, cy + 44, 11, '#fb7185', 'center');
    }
  }

  function drawRadar() {
    const r = touchMode || W < 560 ? 34 : 46;
    const cx = W - r - 12;
    const cy = r + 12;
    hud.fillStyle = 'rgba(11, 15, 23, 0.72)';
    hud.beginPath();
    hud.arc(cx, cy, r, 0, Math.PI * 2);
    hud.fill();
    hud.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    hud.lineWidth = 1;
    hud.stroke();

    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    // Free-for-all shows no opponents; co-op shows team mates in teal.
    const mates = online && mode === 'coop' ? otherPlayers() : [];
    for (const b of [...bots, ...mates]) {
      const dx = b.x - player.x;
      const dz = b.z - player.z;
      let px = ((dx * cos + dz * sin) * r) / 30;
      let py = (-(dx * sin - dz * cos) * r) / 30;
      const d = Math.hypot(px, py);
      if (d > r - 5) {
        px *= (r - 5) / d;
        py *= (r - 5) / d;
      }
      hud.fillStyle = mates.includes(b) ? '#56c2f0' : '#fb7185';
      hud.beginPath();
      hud.arc(cx + px, cy + py, 3, 0, Math.PI * 2);
      hud.fill();
    }
    hud.fillStyle = '#56c2f0';
    hud.beginPath();
    hud.moveTo(cx, cy - 6);
    hud.lineTo(cx + 4.5, cy + 4);
    hud.lineTo(cx - 4.5, cy + 4);
    hud.fill();
  }

  function drawStatus() {
    const wep = WEAPONS[weaponIdx];
    const narrow = touchMode || W < 560;

    // Wave, progress & score
    const pw = Math.min(narrow ? 196 : 244, W - 100);
    panel(10, 10, pw, 52);
    const ffa = online && mode === 'ffa';
    const left = Math.max(0, waveQuota - waveKills);
    const clock = `${Math.floor(timeLeft / 60)}:${String(Math.ceil(timeLeft) % 60).padStart(2, '0')}`;
    label(ffa ? 'Jeder gegen jeden' : `Welle ${wave}`, 22, 29, 13, '#56c2f0');
    label(score.toLocaleString('de-DE'), 10 + pw - 12, 30, 15, '#f1f5f9', 'right');
    label(ffa ? `${player.kills}/${FFA_KILLS} Abschüsse · ${clock}` : intermission > 0 ? 'Bereit machen' : `${left} Gegner übrig`, 22, 45, 11, '#94a3b8', 'left', 600);
    hud.fillStyle = 'rgba(255, 255, 255, 0.1)';
    hud.fillRect(22, 52, pw - 24, 3);
    hud.fillStyle = '#56c2f0';
    hud.fillRect(22, 52, (pw - 24) * Math.min(1, ffa ? player.kills / FFA_KILLS : waveKills / Math.max(1, waveQuota)), 3);

    // Health
    const hp = Math.ceil(player.hp);
    const hpColor = hp > 55 ? '#56c2f0' : hp > 28 ? '#fbbf24' : '#fb7185';
    const hx = 10;
    const hy = narrow ? 68 : H - 60;
    const hw = narrow ? pw : 220;
    const hh = narrow ? 34 : 50;
    panel(hx, hy, hw, hh);
    const regen = time - player.lastDamageTime >= 3.5 && hp < 100;
    label(regen ? 'HP +' : 'HP', hx + 12, hy + (narrow ? 21 : 20), 11, '#94a3b8');
    label(`${hp}`, hx + hw - 12, hy + (narrow ? 22 : 22), 16, hpColor, 'right', 800);
    const bx = narrow ? hx + 48 : hx + 12;
    const by = narrow ? hy + 13 : hy + 32;
    const bw = narrow ? hw - 96 : hw - 24;
    hud.fillStyle = 'rgba(255, 255, 255, 0.1)';
    hud.beginPath();
    hud.roundRect(bx, by, bw, 8, 4);
    hud.fill();
    hud.fillStyle = hpColor;
    hud.beginPath();
    hud.roundRect(bx, by, Math.max(4, (bw * player.hp) / player.maxHp), 8, 4);
    hud.fill();

    if (touchMode) return; // ammo and weapon live on the thumb button

    // Weapon tabs & ammo
    const wx = W - 250;
    const wy = H - 72;
    panel(wx, wy, 240, 62);
    for (let i = 0; i < WEAPONS.length; i++) {
      const active = i === weaponIdx;
      const sx = wx + 8 + i * 76;
      hud.fillStyle = active ? 'rgba(86, 194, 240, 0.16)' : 'rgba(255, 255, 255, 0.04)';
      hud.beginPath();
      hud.roundRect(sx, wy + 7, 72, 19, 5);
      hud.fill();
      label(`${WEAPONS[i].slot} ${WEAPONS[i].short}`, sx + 36, wy + 20, 11, active ? WEAPONS[i].accent : '#7c8798', 'center');
    }
    label(wep.name, wx + 12, wy + 49, 13, '#e2e8f0', 'left', 700, SANS);
    const low = ammo[weaponIdx] <= Math.ceil(wep.magSize * 0.25);
    label(`${ammo[weaponIdx]}/${wep.magSize}`, wx + 228, wy + 51, 20, reloading ? '#fbbf24' : low ? '#fb7185' : wep.accent, 'right', 800);
  }

  function drawTouchControls() {
    const L = touchLayout();
    const held = new Set();
    let stickOrigin = L.stick;
    for (const t of touches.values()) {
      held.add(t.role);
      if (t.role === 'move') stickOrigin = { x: t.ox, y: t.oy, r: L.stick.r };
    }

    const circle = (c, fill, stroke) => {
      hud.fillStyle = fill;
      hud.beginPath();
      hud.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      hud.fill();
      hud.strokeStyle = stroke;
      hud.lineWidth = 1.5;
      hud.stroke();
    };
    const button = (c, text, on, accent = '#56c2f0') => {
      circle(c, on ? 'rgba(86, 194, 240, 0.34)' : 'rgba(11, 15, 23, 0.55)', on ? accent : 'rgba(255, 255, 255, 0.28)');
      label(text, c.x, c.y + 4, 11, '#e2e8f0', 'center', 700, SANS);
    };

    circle(stickOrigin, 'rgba(11, 15, 23, 0.35)', 'rgba(255, 255, 255, 0.25)');
    circle(
      { x: stickOrigin.x + stickX * stickOrigin.r * 0.7, y: stickOrigin.y + stickY * stickOrigin.r * 0.7, r: stickOrigin.r * 0.42 },
      'rgba(226, 232, 240, 0.34)',
      'rgba(255, 255, 255, 0.5)'
    );

    const wep = WEAPONS[weaponIdx];
    const low = ammo[weaponIdx] <= Math.ceil(wep.magSize * 0.25);
    button(L.fire, 'FEUER', held.has('fire'), '#fb7185');
    button(L.jump, 'SPRUNG', held.has('jump'));
    button(L.aim, 'ZIEL', adsToggle);
    button(L.reload, 'LADEN', reloading || (low && Math.sin(performance.now() / 160) > 0), '#fbbf24');
    button(L.slide, 'RUTSCH', held.has('slide'));

    const w = L.weapon;
    panel(w.x, w.y, w.w, w.h, 10);
    label(`${wep.short} ⇄`, w.x + w.w / 2, w.y + w.h * 0.38, 11, wep.accent, 'center', 700, SANS);
    label(
      reloading ? 'lädt…' : `${ammo[weaponIdx]}/${wep.magSize}`,
      w.x + w.w / 2, w.y + w.h * 0.82, 16, low ? '#fb7185' : '#f1f5f9', 'center', 800
    );
  }

  function renderHUD() {
    hud.clearRect(0, 0, W, H);
    uiButtons = [];

    if (!gl || !program || glLost) {
      drawCard('3D nicht verfügbar', [['Bitte die Hardwarebeschleunigung im Browser aktivieren.', '#c7cbd4']], 'WebGL wird benötigt');
      return;
    }
    if (online) {
      renderOnline();
      return;
    }
    if (phase === 'ready') {
      const blocks = [['Räume Welle um Welle. Zwischen den Wellen gibt es volle HP und Munition.', '#c7cbd4']];
      if (touchMode) {
        blocks.push(['Links: laufen · Rechts ziehen: umsehen · FEUER halten: schießen', '#8e929c']);
      } else {
        blocks.push(['WASD laufen · Maus zielen · Klick schießen · Rechtsklick Visier', '#8e929c']);
        blocks.push(['Leertaste springen · C rutschen · R nachladen · 1 2 3 Waffe', '#8e929c']);
      }
      drawCard('Arena bereit', blocks, touchMode ? 'Tippen zum Starten' : 'Klicken zum Starten');
      return;
    }

    drawPlayHud();
    drawOfflineCards();
  }

  function drawPlayHud() {

    if (WEAPONS[weaponIdx].scopedOverlay && adsAmount > 0.78 && phase !== 'over') drawScope();

    const low = player.hp < 30 ? 0.3 : 0;
    const hurt = Math.max(low, Math.min(0.55, player.hurtFlash * 0.55));
    if (hurt > 0.01) {
      const vg = hud.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.56);
      vg.addColorStop(0, 'rgba(244, 63, 94, 0)');
      vg.addColorStop(1, `rgba(244, 63, 94, ${hurt})`);
      hud.fillStyle = vg;
      hud.fillRect(0, 0, W, H);
    }

    if (phase !== 'over') {
      drawWorldMarkers();

      // Where the damage came from
      for (const da of damageArcs) {
        const rel = Math.atan2(da.srcX - player.x, -(da.srcZ - player.z)) - player.yaw - Math.PI / 2;
        hud.strokeStyle = `rgba(248, 113, 113, ${(da.life / da.maxLife) * 0.85})`;
        hud.lineWidth = 6;
        hud.lineCap = 'round';
        hud.beginPath();
        hud.arc(W / 2, H / 2, 72, rel - 0.34, rel + 0.34);
        hud.stroke();
        hud.lineCap = 'butt';
      }

      if (!online || (player.alive && player.active)) drawCrosshair();
      drawStatus();
      drawRadar();

      const top = touchMode || W < 560 ? (online ? H * 0.34 : 138) : 92;
      if (intermission > 0 && phase === 'playing' && (!online || mode === 'coop')) {
        if (banner) {
          label(banner.text, W / 2, top, W < 420 ? 18 : 22, banner.color, 'center', 800);
          label(banner.sub, W / 2, top + 20, 11, '#cbd5e1', 'center', 600);
        }
        label(`Welle ${wave} in ${Math.ceil(intermission)}`, W / 2, top + 44, 14, '#f1f5f9', 'center');
      } else if (banner) {
        hud.globalAlpha = Math.min(1, banner.life * 1.6);
        label(banner.text, W / 2, top, W < 420 ? 18 : 22, banner.color, 'center', 800);
        if (banner.sub) label(banner.sub, W / 2, top + 20, 11, '#cbd5e1', 'center', 600);
        hud.globalAlpha = 1;
      }

      if (online) drawNames();
      if (touchMode && !(online && phase === 'hold')) drawTouchControls();
    }
  }

  function drawOfflineCards() {
    if (phase === 'hold') {
      drawCard(
        'Angehalten',
        [[touchMode ? 'Die Runde wartet auf dich.' : 'Die Maus ist nicht mehr gebunden. Die Runde wartet auf dich.', '#c7cbd4']],
        touchMode ? 'Tippen zum Weiterspielen' : 'Klicken zum Weiterspielen'
      );
    } else if (phase === 'over') {
      const best = Math.max(score, Number(getBest?.() || 0));
      drawCard(
        'Ausgeschaltet',
        [
          [`${score.toLocaleString('de-DE')} Punkte · Welle ${wave}`, '#56c2f0'],
          [`Abschüsse ${totalKills} · Kopfschüsse ${headshots}`, '#c7cbd4'],
          [`Rekord ${best.toLocaleString('de-DE')}`, '#8e929c'],
        ],
        touchMode ? 'Tippen für eine neue Runde' : 'Klick oder Leertaste: neue Runde'
      );
    }
  }

  // -------------------- Frame Loop & Resize --------------------
  function resize() {
    const w = wrapper.clientWidth;
    const h = wrapper.clientHeight;
    if (!w || !h) return;
    W = w;
    H = h;
    const ratio = window.devicePixelRatio || 1;
    const hudDpr = Math.min(ratio, 2);
    // Phones render the 3D layer at most at 1.5x; large screens are capped by pixel count.
    let glDpr = Math.min(ratio, touchMode ? 1.5 : 2);
    glDpr *= Math.min(1, Math.sqrt(2.6e6 / (w * h * glDpr * glDpr)));
    glCanvas.width = Math.round(w * glDpr);
    glCanvas.height = Math.round(h * glDpr);
    hudCanvas.width = Math.round(w * hudDpr);
    hudCanvas.height = Math.round(h * hudDpr);
    hud.setTransform(hudDpr, 0, 0, hudDpr, 0, 0);
    renderWebGL();
    renderHUD();
  }

  function step(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(online ? 0.1 : 0.05, (now - lastTime) / 1000);
    lastTime = now;
    // Paused, menu and hold screens are still images: nothing moves, nothing is redrawn.
    const animating = online ? match === 'live' : !paused && (phase === 'playing' || (phase === 'over' && now - overAt < 1500));
    if (online || animating) update(dt);
    if ((animating || dirty) && !document.hidden) {
      dirty = false;
      renderWebGL();
      renderHUD();
    }
  }

  function loop(now) {
    step(now);
    rafId = requestAnimationFrame(loop);
  }

  // -------------------- Online (host-authoritative; unused offline) --------------------
  // Host: owns health, hits, kills, bots, waves and round flow. Guests: predict their own movement,
  // send position/aim ('k.s') and shots ('k.fire'); the host checks both and answers with snapshots.
  const nowS = () => performance.now() / 1000;
  const r2 = (v) => Math.round(v * 100) / 100;
  const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
  const isHost = () => online && net.isHost;

  function entities() {
    return online ? [player, ...remotes.values()] : [player];
  }
  function targets() {
    return online ? entities().filter((e) => e.active && e.alive) : [player];
  }
  function otherPlayers() {
    return online ? [...remotes.values()].filter((e) => e.active && e.alive) : [];
  }
  function activeCount() {
    return entities().filter((e) => e.active).length;
  }
  function nameOf(id) {
    return net.players().find((p) => p.id === id)?.name || 'Spieler';
  }
  function colorOf(id) {
    const i = net.players().findIndex((p) => p.id === id);
    return PLAYER_COLORS[Math.max(0, i) % PLAYER_COLORS.length];
  }
  function addFeed(killerId, victimId) {
    const victim = nameOf(victimId).slice(0, 12);
    feed.push({ text: killerId ? `${nameOf(killerId).slice(0, 12)} → ${victim}` : `Bots → ${victim}`, life: 4 });
    if (feed.length > 3) feed.shift();
  }

  function newEntity(id) {
    return {
      id, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, weapon: 0, crouching: false, eyeHeight: 1.58,
      hp: 100, maxHp: 100, alive: true, active: false, away: false, touch: false,
      score: 0, kills: 0, deaths: 0, heads: 0, streak: 0, streakT: 0,
      respawnT: 0, protectT: 0, spawnSeq: 0, fixSeq: 0, lastDamageTime: -10,
      lastMsg: nowS(), lastPosAt: nowS(), idleSince: 0, budget: 4,
      tokens: [1, 1, 1], shotAt: [0, 0, 0], mag: WEAPONS.map((w) => w.magSize * 1.5), magAt: [0, 0, 0],
      walkPhase: 0, hitFlash: 0, charge: 0, groundY: 0, color: PLAYER_COLORS[0], hist: [],
    };
  }

  function syncRoster() {
    const list = net.players();
    if (isHost()) {
      for (const p of list) {
        if (p.id === net.selfId) continue;
        if (!remotes.has(p.id)) remotes.set(p.id, newEntity(p.id));
        const e = remotes.get(p.id);
        e.away = !p.connected;
        e.color = colorOf(p.id);
      }
    }
    for (const id of remotes.keys()) if (!list.some((p) => p.id === id)) remotes.delete(id);
    dirty = true;
  }

  function applyLocalSpawn() {
    player.vx = player.vy = player.vz = 0;
    player.pitch = 0;
    player.crouching = player.sliding = false;
    ammo = WEAPONS.map((w) => w.magSize);
    reloading = false;
    reloadTimer = 0;
    damageArcs = [];
    player.hurtFlash = 0;
  }

  // Far from opponents and out of their sight.
  function spawnEntity(e) {
    const foes = mode === 'ffa' ? targets().filter((o) => o !== e) : bots;
    let best = BOT_SPAWNS[0];
    let bestScore = -1e9;
    for (const p of BOT_SPAWNS) {
      let s = Math.random() * 6 + 30;
      for (const o of foes) {
        const d = Math.hypot(o.x - p[0], o.z - p[1]);
        s = Math.min(s, d + Math.random() * 6 - (hasLineOfSight(p[0], 1.55, p[1], o.x, o.y + 1.5, o.z) ? 15 : 0));
      }
      if (entities().some((o) => o !== e && o.active && Math.hypot(o.x - p[0], o.z - p[1]) < 2)) s -= 50;
      if (s > bestScore) { bestScore = s; best = p; }
    }
    Object.assign(e, {
      x: best[0], y: 0, z: best[1], yaw: Math.atan2(-best[0], best[1]), pitch: 0, hp: 100,
      alive: true, active: true, respawnT: 0, protectT: 2, budget: 4, lastPosAt: nowS(), hist: [],
    });
    e.spawnSeq++;
    if (e === player) applyLocalSpawn();
  }

  function killEntity(victim, killer) {
    victim.alive = false;
    victim.deaths++;
    victim.respawnT = mode === 'ffa' ? 3 : 8;
    spawnSparks(victim.x, victim.y + 1.1, victim.z, 1.0, 0.45, 0.25, 14);
    corpses.push(Object.assign({}, victim, { dieT: 0.45, hitFlash: 0, charge: 0 }));
    addFeed(killer?.id || '', victim.id);
    events.push(['k', killer?.id || '', victim.id]);
    if (victim === player) {
      releaseInput();
      sound.gameover?.();
    }
  }

  function startMatch(nextMode) {
    if (!isHost()) return;
    syncRoster();
    round++;
    mode = nextMode;
    restart();
    match = 'live';
    intermission = 3;
    timeLeft = FFA_SECONDS;
    winner = '';
    feed = [];
    for (const e of remotes.values()) {
      Object.assign(e, { active: false, alive: true, hp: 100, score: 0, kills: 0, deaths: 0, heads: 0, streak: 0, idleSince: 0, lastMsg: nowS() });
    }
    if (mode === 'coop') showBanner('Gemeinsam gegen Bots', 'Überlebt die Wellen', '#56c2f0', 2.5);
    else showBanner('Jeder gegen jeden', `Wer zuerst ${FFA_KILLS} Abschüsse hat, gewinnt`, '#56c2f0', 2.5);
    begin();
    sendTimer = 0;
  }

  function ranking() {
    return entities()
      .filter((e) => e.active || e.score || e.deaths)
      .sort((a, b) => (mode === 'ffa' ? b.kills - a.kills : 0) || b.score - a.score || a.deaths - b.deaths);
  }

  // Both sides run this when the round is over.
  function onMatchEnd() {
    endedAt = nowS();
    releaseInput();
    phase = 'ready';
    banner = null;
    if (document.pointerLockElement === glCanvas) document.exitPointerLock?.();
    sound.gameover?.();
    dirty = true;
  }

  function endMatch() {
    winner = ranking()[0]?.id || '';
    match = 'end';
    enemyBolts = [];
    onMatchEnd();
    sendTimer = 0;
  }

  function hostToLobby() {
    restart();
    match = 'lobby';
    feed = [];
    for (const e of remotes.values()) e.active = false;
    if (document.pointerLockElement === glCanvas) document.exitPointerLock?.();
    sendTimer = 0;
  }

  // Round bookkeeping once per frame.
  function hostTick(dt) {
    if (match !== 'live') return;
    const now = nowS();
    player.touch = touchMode;
    for (const e of entities()) {
      if (!e.active) continue;
      const self = e === player;
      // Idle (menu, lost focus, gone) for a while: leave the arena until they return.
      if (self) e.idleSince = phase === 'playing' ? 0 : e.idleSince || now;
      if (e.away || (e.idleSince && now - e.idleSince > 8) || (!self && now - e.lastMsg > 8)) {
        e.active = false;
        continue;
      }
      if (e.protectT > 0) e.protectT -= dt;
      if (e.streakT > 0 && !self) e.streakT -= dt;
      if (!e.alive) {
        e.respawnT -= dt;
        if (e.respawnT <= 0) spawnEntity(e);
      } else if (e.hp < e.maxHp && time - e.lastDamageTime >= 3.5) {
        e.hp = Math.min(e.maxHp, e.hp + 28 * dt);
      }
    }
    const actives = entities().filter((e) => e.active);
    if (mode === 'coop') {
      if (actives.length) {
        if (actives.every((e) => !e.alive)) endMatch();
        else waveFlow(dt);
      }
    } else {
      timeLeft -= dt;
      if (timeLeft <= 0 || actives.some((e) => e.kills >= FFA_KILLS)) endMatch();
    }
  }

  function snapshot(list) {
    return {
      t: nowS(), r: round, m: mode, s: match, w: wave, q: waveQuota, k: waveKills,
      i: r2(Math.max(0, intermission)), tl: Math.max(0, Math.ceil(timeLeft)), win: winner,
      p: entities().map((e) => [
        e.id, r2(e.x), r2(e.y), r2(e.z), r2(e.yaw), r2(e.pitch), e === player ? weaponIdx : e.weapon,
        e.crouching ? 1 : 0, Math.ceil(e.hp), e.alive ? 1 : 0, e.active ? 1 : 0, e.score, e.kills, e.deaths,
        r2(Math.max(0, e.respawnT)), e.spawnSeq, e.fixSeq, e.heads,
      ]),
      b: bots.map((b) => [b.bid, r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), Math.ceil(b.hp), b.maxHp, b.ci, r2(Math.max(0, b.spawnT)), r2(b.charge)]),
      e: list,
    };
  }

  function record(e, t) {
    if (!e.hist) e.hist = [];
    e.hist.push([t, e.x, e.y, e.z]);
    while (e.hist.length > 12) e.hist.shift();
  }

  // Where a target was at time t (what the shooter saw).
  function rewound(e, t) {
    const h = e.hist;
    if (!t || !h || !h.length || t >= h[h.length - 1][0]) return e;
    let i = h.length - 1;
    while (i > 0 && h[i - 1][0] > t) i--;
    const b = h[i];
    const a = h[i - 1] || b;
    const k = b[0] > a[0] ? Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))) : 1;
    return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, z: a[3] + (b[3] - a[3]) * k };
  }

  function sendSnapshot() {
    player.id = net.selfId;
    const t = nowS();
    for (const e of entities()) record(e, t);
    for (const b of bots) record(b, t);
    net.send('k.snap', snapshot(events));
    events = [];
  }

  // ---- host: guest input ----
  function onGuestState(d, from) {
    const e = remotes.get(from);
    if (!isHost() || !e || !d || d.r !== round || !finite(d.x, d.y, d.z, d.yaw, d.pitch)) return;
    const now = nowS();
    e.lastMsg = now;
    e.touch = Boolean(d.tm);
    if (match !== 'live') return;
    if (!d.on) {
      e.idleSince = e.idleSince || now;
    } else {
      e.idleSince = 0;
      if (!e.active) {
        if (activeCount() < ARENA_PLAYERS) spawnEntity(e);
        return;
      }
    }
    // States sent before a respawn or a correction are stale.
    if (!e.active || !e.alive || d.sq !== e.spawnSeq || d.fx !== e.fixSeq) return;
    e.budget = Math.min(5, e.budget + Math.min(1, now - e.lastPosAt) * 22);
    e.lastPosAt = now;
    const dist = Math.hypot(d.x - e.x, d.y - e.y, d.z - e.z);
    const lim = ARENA_HALF - 0.4;
    if (
      dist > e.budget + 0.6 || Math.abs(d.x) > lim || Math.abs(d.z) > lim || d.y < -0.01 || d.y > 8 ||
      overlapsSolid(d.x - 0.3, d.y + 0.48, d.z - 0.3, d.x + 0.3, d.y + 1.05, d.z + 0.3)
    ) {
      e.fixSeq++;
      return;
    }
    e.budget = Math.max(0, e.budget - dist);
    e.walkPhase += Math.hypot(d.x - e.x, d.z - e.z) * 2.4;
    e.x = d.x; e.y = d.y; e.z = d.z;
    e.groundY = d.y;
    e.yaw = d.yaw;
    e.pitch = Math.max(-1.5, Math.min(1.5, d.pitch));
    e.crouching = Boolean(d.c);
    e.eyeHeight = e.crouching ? 1.02 : 1.58;
    e.weapon = d.w === 1 || d.w === 2 ? d.w : 0;
  }

  function onGuestFire(d, from) {
    const e = remotes.get(from);
    if (!isHost() || match !== 'live' || !e || !e.active || !e.alive || !d || d.r !== round) return;
    const wi = d.w;
    const wep = WEAPONS[wi];
    const o = d.o;
    if (!wep || !Array.isArray(o) || !finite(...o) || !finite(d.yaw, d.pitch) || !Array.isArray(d.d) || d.d.length !== wep.pellets) return;
    const ey = e.y + e.eyeHeight;
    if (Math.hypot(o[0] - e.x, o[1] - ey, o[2] - e.z) > 2.2 || !hasLineOfSight(e.x, ey, e.z, o[0], o[1], o[2])) return;
    // Fire rate and magazine budget (with slack for bunched network messages)
    const now = nowS();
    // Burst allowance covers about 350 ms of bunched messages, never two sniper shots at once.
    e.tokens[wi] = Math.min(1 + 0.35 / wep.fireInterval, e.tokens[wi] + (now - e.shotAt[wi]) / wep.fireInterval);
    e.mag[wi] = Math.min(wep.magSize * 1.5, e.mag[wi] + ((now - e.magAt[wi]) * wep.magSize) / (wep.reloadTime * 0.8));
    e.shotAt[wi] = e.magAt[wi] = now;
    if (e.tokens[wi] < 0.9 || e.mag[wi] < 1) return;
    e.tokens[wi] -= 1;
    e.mag[wi] -= 1;
    const fwd = getForward(d.yaw, d.pitch);
    const cone = Math.cos(Math.max(wep.spreadHip, wep.spreadAds) * 1.6 + 0.08);
    const dirs = [];
    for (const v of d.d) {
      if (!Array.isArray(v) || !finite(...v)) return;
      const len = Math.hypot(v[0], v[1], v[2]) || 1;
      const n = [v[0] / len, v[1] / len, v[2] / len];
      if (n[0] * fwd[0] + n[1] * fwd[1] + n[2] * fwd[2] < cone) return;
      dirs.push(n);
    }
    e.protectT = 0;
    e.weapon = wi;
    const vt = finite(d.vt) ? Math.max(now - 0.45, Math.min(now, d.vt)) : 0;
    resolveShot(e, o, dirs, wi, o, vt);
    bots = bots.filter((b) => !b.dead);
  }

  // ---- guest: snapshots, interpolation, events ----
  function onSnapshot(d, from) {
    if (isHost() || !d || !Array.isArray(d.p) || !net.players().some((p) => p.isHost && p.id === from)) return;
    const now = nowS();
    const offset = d.t - now;
    clockOffset = synced && Math.abs(offset - clockOffset) < 1 ? clockOffset + (offset - clockOffset) * 0.1 : offset;
    synced = true;
    if (d.r !== round) {
      round = d.r;
      restart();
      snaps = [];
      feed = [];
    }
    const was = match;
    mode = d.m;
    match = d.s;
    wave = d.w;
    waveQuota = d.q;
    waveKills = d.k;
    intermission = d.i;
    timeLeft = d.tl;
    winner = d.win;
    snaps.push({ t: d.t, p: new Map(d.p.map((a) => [a[0], a])), b: new Map(d.b.map((a) => [a[0], a])) });
    while (snaps.length > 8) snaps.shift();

    const me = d.p.find((a) => a[0] === net.selfId);
    if (me) {
      const [, x, y, z, yaw, , , , hp, alive, active, pts, kills, deaths, respawnT, spawnSeq, fixSeq, heads] = me;
      player.id = net.selfId;
      if (spawnSeq !== player.spawnSeq && active) {
        Object.assign(player, { x, y, z, yaw });
        applyLocalSpawn();
      } else if (fixSeq !== player.fixSeq) {
        Object.assign(player, { x, y, z, vx: 0, vy: 0, vz: 0 });
      }
      if (player.alive && !alive) releaseInput();
      Object.assign(player, { hp, alive: Boolean(alive), active: Boolean(active), kills, deaths, respawnT, spawnSeq, fixSeq, heads });
      totalKills = kills;
      headshots = heads;
      if (pts !== player.score) {
        player.score = score = pts;
        onScore(score);
      }
    }
    for (const ev of d.e || []) onEvent(ev);
    if (match !== was) {
      if (match === 'end') onMatchEnd();
      if (match === 'lobby') {
        releaseInput();
        phase = 'ready';
        if (document.pointerLockElement === glCanvas) document.exitPointerLock?.();
      }
    }
    dirty = true;
  }

  function onEvent(ev) {
    const [type, a, b, c, d, e, f, g, h] = ev;
    const me = net.selfId;
    if (type === 's' && a !== me) {
      tracers.push({ x1: b, y1: c, z1: d, x2: e, y2: f, z2: g, r: 0.38, g: 0.95, b: 0.88, life: 0.075, maxLife: 0.075 });
      sound.tone?.(220, 0.05, 'sawtooth', Math.max(0.006, 0.04 - Math.hypot(b - player.x, d - player.z) * 0.001), 70);
    } else if (type === 'b') {
      enemyBolts.push({ x: a, y: b, z: c, vx: d, vy: e, vz: f, srcX: g, srcZ: h, dmg: 0, life: 1.8 });
      sound.tone?.(430, 0.07, 'square', Math.max(0.008, 0.035 - Math.hypot(a - player.x, c - player.z) * 0.0009), 150);
    } else if (type === 'hit' && a === me) {
      hitFeedback(Boolean(b), Boolean(c));
      floatingTexts.push({
        wx: e, wy: f + 0.3, wz: g, text: c ? `+${d} Abschuss` : `${h}`,
        color: c ? '#56c2f0' : b ? '#fde047' : '#f1f5f9', big: Boolean(c), life: 0.9, maxLife: 0.9,
      });
    } else if (type === 'h' && a === me) {
      localHurt(b, c);
    } else if (type === 'k') {
      addFeed(a, b);
      if (b === me) sound.gameover?.();
    } else if (type === 'ws') {
      showBanner(`Welle ${a}`, `${b} Gegner`);
    } else if (type === 'w') {
      ammo = WEAPONS.map((w) => w.magSize);
      reloading = false;
      showBanner(`Welle ${a} geschafft`, `+${b} · HP und Munition voll`, '#fbbf24', 3);
      sound.clearLine?.(a);
    } else if (type === 'die') {
      spawnSparks(a, b + 1.1, c, 1.0, 0.45, 0.25, 14);
      corpses.push({ x: a, y: b, z: c, yaw: d, color: BOT_COLORS[e] || BOT_COLORS[0], walkPhase: 0, hitFlash: 0, charge: 0, dieT: 0.45 });
    }
  }

  function interpolate(dt) {
    if (!snaps.length) return;
    const t = nowS() + clockOffset - INTERP_DELAY;
    let i = snaps.length - 1;
    while (i > 0 && snaps[i - 1].t > t) i--;
    const b = snaps[i];
    const a = snaps[i - 1] || b;
    const k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
    const mix = (p, q) => p + (q - p) * k;
    const angle = (p, q) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
    const latest = snaps[snaps.length - 1];

    for (const id of remotes.keys()) if (!latest.p.has(id) || id === net.selfId) remotes.delete(id);
    for (const [id, now] of latest.p) {
      if (id === net.selfId) continue;
      if (!remotes.has(id)) remotes.set(id, newEntity(id));
      const e = remotes.get(id);
      const q = b.p.get(id) || now;
      const p = a.p.get(id) || q;
      // No sliding across the map on respawn.
      const jump = p[15] !== q[15];
      const x = jump ? q[1] : mix(p[1], q[1]);
      const z = jump ? q[3] : mix(p[3], q[3]);
      e.walkPhase += Math.min(0.5, Math.hypot(x - e.x, z - e.z)) * 2.4;
      if (now[8] < e.hp) e.hitFlash = 0.1;
      else if (e.hitFlash > 0) e.hitFlash -= dt;
      Object.assign(e, {
        x, z, y: jump ? q[2] : mix(p[2], q[2]), yaw: angle(p[4], q[4]), crouching: Boolean(q[7]),
        hp: now[8], alive: Boolean(now[9]), active: Boolean(now[10]), score: now[11], kills: now[12], deaths: now[13],
        color: colorOf(id),
      });
      e.groundY = e.y;
    }

    const old = new Map(bots.map((bot) => [bot.bid, bot]));
    bots = [...latest.b.values()].map((now) => {
      const q = b.b.get(now[0]) || now;
      const p = a.b.get(now[0]) || q;
      const bot = old.get(now[0]) || { bid: now[0], x: q[1], z: q[3], walkPhase: 0, hitFlash: 0, hp: now[5] };
      const x = mix(p[1], q[1]);
      const z = mix(p[3], q[3]);
      bot.walkPhase += Math.min(0.5, Math.hypot(x - bot.x, z - bot.z)) * 2.4;
      if (now[5] < bot.hp) bot.hitFlash = 0.1;
      else if (bot.hitFlash > 0) bot.hitFlash -= dt;
      return Object.assign(bot, {
        x, z, y: mix(p[2], q[2]), groundY: mix(p[2], q[2]), yaw: angle(p[4], q[4]),
        hp: now[5], maxHp: now[6], color: BOT_COLORS[now[7]] || BOT_COLORS[0], spawnT: q[8], charge: q[9],
      });
    });
  }

  function updateOnline(dt) {
    updateEffects(dt);
    time += dt;
    for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].life -= dt) <= 0) feed.splice(i, 1);
    player.id = net.selfId;
    const host = isHost();
    const inArena = match === 'live' && player.active && player.alive;
    const controlling = inArena && phase === 'playing';
    if (controlling) tickWeapons(dt);
    else adsAmount *= Math.exp(-18 * dt);

    physAcc = Math.min(0.2, physAcc + dt);
    while (physAcc >= FIXED_DT) {
      physAcc -= FIXED_DT;
      if (controlling && player.alive) updatePlayer(FIXED_DT);
      else if (inArena && player.alive) {
        player.vx *= 0.9;
        player.vz *= 0.9;
        moveAndSlide3D(player, PLAYER_R, player.crouching ? 1.15 : 1.75, FIXED_DT);
      }
      if (match !== 'live') continue;
      if (host && mode === 'coop') botStep(FIXED_DT);
      updateBolts(FIXED_DT);
    }
    if (host) hostTick(dt);
    else interpolate(dt);

    if (controlling && player.grounded && !player.sliding) vmBob += Math.hypot(player.vx, player.vz) * dt * 1.85;

    sendTimer -= dt;
    if (host) {
      if (sendTimer <= 0) {
        sendTimer = match === 'live' ? 1 / 12 : 0.5;
        sendSnapshot();
      }
    } else if (!synced) {
      if (sendTimer <= 0) {
        sendTimer = 1;
        net.send('k.sync', {});
      }
    } else if (sendTimer <= 0) {
      // In the lobby and after a round only a heartbeat is needed.
      sendTimer = match === 'live' ? 1 / 15 : 1;
      net.send('k.s', {
        r: round, x: r2(player.x), y: r2(player.y), z: r2(player.z), yaw: r2(player.yaw), pitch: r2(player.pitch),
        w: weaponIdx, c: player.crouching ? 1 : 0, on: phase === 'playing' ? 1 : 0, tm: touchMode ? 1 : 0,
        sq: player.spawnSeq, fx: player.fixSeq,
      });
    }
  }

  function connectOnline() {
    offNet = [
      net.on('k.sync', (_, from) => {
        if (!isHost()) return;
        syncRoster();
        net.send('k.snap', snapshot([]), from);
      }),
      net.on('k.s', onGuestState),
      net.on('k.fire', onGuestFire),
      net.on('k.snap', onSnapshot),
      net.onPlayers(syncRoster),
    ];
    syncRoster();
    // Background tabs stop requestAnimationFrame; a worker keeps the host's simulation running.
    try {
      tickerUrl = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }));
      ticker = new Worker(tickerUrl);
      ticker.onmessage = () => {
        if (document.hidden && isHost()) step(performance.now());
      };
    } catch {
      ticker = null;
    }
  }

  function disconnectOnline() {
    for (const off of offNet) off();
    offNet = [];
    ticker?.terminate();
    ticker = null;
    if (tickerUrl) URL.revokeObjectURL(tickerUrl);
  }

  // -------------------- Online HUD --------------------
  function hudButton(x, y, w, h, text, action, on = false, size = 13) {
    panel(x, y, w, h, 10, on ? 'rgba(86, 194, 240, 0.22)' : 'rgba(255, 255, 255, 0.05)');
    if (on) {
      hud.strokeStyle = '#56c2f0';
      hud.stroke();
    }
    label(text, x + w / 2, y + h / 2 + size * 0.36, size, on ? '#ecfdf5' : '#d7dae0', 'center', 600, SANS);
    uiButtons.push({ x, y, w, h, action });
  }

  function overlayPanel(h) {
    hud.fillStyle = 'rgba(8, 10, 14, 0.62)';
    hud.fillRect(0, 0, W, H);
    const w = Math.min(420, W - 24);
    const x = (W - w) / 2;
    const y = Math.max(4, (H - h) / 2);
    panel(x, y, w, h, 14, 'rgba(24, 25, 28, 0.97)');
    return { x, y, w };
  }

  function drawLobby() {
    const short = H < 380;
    const bh = short ? 40 : 48;
    const { x, y, w } = overlayPanel(short ? 208 : 268);
    const count = net.players().filter((p) => p.connected).length;
    label('Online-Arena', W / 2, y + 30, 20, '#eef0f5', 'center', 600, SANS);
    label(`${count} Spieler im Raum · bis zu ${ARENA_PLAYERS} in der Arena`, W / 2, y + 50, 12, '#8e929c', 'center', 500, SANS);
    let by = y + (short ? 62 : 70);
    hudButton(x + 16, by, w - 32, bh, 'Jeder gegen jeden', () => { lobbyMode = 'ffa'; dirty = true; }, lobbyMode === 'ffa');
    by += bh + 8;
    hudButton(x + 16, by, w - 32, bh, 'Gemeinsam gegen Bots', () => { lobbyMode = 'coop'; dirty = true; }, lobbyMode === 'coop');
    by += bh + (short ? 8 : 18);
    if (!short) {
      label(lobbyMode === 'ffa' ? `${FFA_KILLS} Abschüsse oder ${FFA_SECONDS / 60} Minuten` : 'Zusammen Welle um Welle überleben', W / 2, by - 4, 12, '#c7cbd4', 'center', 500, SANS);
      by += 8;
    }
    hudButton(x + 16, by, w - 32, short ? 40 : 46, 'Starten', () => startMatch(lobbyMode), true, 15);
  }

  function drawEnd() {
    const rows = ranking();
    const host = isHost();
    const rowH = 20;
    const fit = Math.max(1, Math.min(rows.length, Math.floor((H - 150) / rowH)));
    const { x, y, w } = overlayPanel(Math.min(H - 8, 130 + fit * rowH + (host ? 6 : 0)));
    const title = winner === net.selfId ? 'Du hast gewonnen' : mode === 'coop' ? 'Alle ausgeschaltet' : `${nameOf(winner).slice(0, 14)} gewinnt`;
    label(title, W / 2, y + 32, 20, '#eef0f5', 'center', 600, SANS);
    label(mode === 'coop' ? `Welle ${wave} erreicht` : 'Runde vorbei', W / 2, y + 50, 12, '#8e929c', 'center', 500, SANS);
    let ty = y + 74;
    for (let i = 0; i < fit; i++) {
      const e = rows[i];
      const color = e === player ? '#56c2f0' : '#d7dae0';
      label(`${i + 1}. ${nameOf(e.id).slice(0, 14)}`, x + 18, ty, 13, color, 'left', 600, SANS);
      label(`${e.kills} : ${e.deaths}  ${e.score.toLocaleString('de-DE')}`, x + w - 18, ty, 12, color, 'right', 600);
      ty += rowH;
    }
    const by = ty - 4;
    if (!host) label('Der Host startet die Revanche', W / 2, by + 24, 13, '#56c2f0', 'center', 600, SANS);
    else {
      const half = (w - 40) / 2;
      hudButton(x + 16, by + 2, half, 40, 'Revanche', () => { if (nowS() - endedAt > 1) startMatch(mode); }, true);
      hudButton(x + 24 + half, by + 2, half, 40, 'Modus wechseln', () => { if (nowS() - endedAt > 1) hostToLobby(); });
    }
  }

  function drawScoreboard() {
    const rows = ranking();
    if (!rows.length) return;
    const narrow = touchMode || W < 560;
    const max = H < 420 ? 4 : ARENA_PLAYERS;
    let shown = rows.slice(0, max);
    if (!shown.includes(player) && rows.includes(player)) shown = [...shown.slice(0, max - 1), player];
    const w = 150;
    const x = narrow ? 10 : W - w - 12;
    const y = narrow ? 108 : 112;
    panel(x, y, w, shown.length * 16 + 8, 8, 'rgba(11, 15, 23, 0.62)');
    shown.forEach((e, i) => {
      const color = e === player ? '#56c2f0' : e.alive ? '#e2e8f0' : '#7c8798';
      label(nameOf(e.id).slice(0, 12), x + 8, y + 16 + i * 16, 11, color, 'left', 600, SANS);
      label(mode === 'ffa' ? `${e.kills}` : e.score.toLocaleString('de-DE'), x + w - 8, y + 16 + i * 16, 11, color, 'right');
    });
  }

  function drawNames() {
    for (const o of otherPlayers()) {
      if (mode === 'ffa' && !hasLineOfSight(player.x, player.y + player.eyeHeight, player.z, o.x, o.y + 1.6, o.z)) continue;
      const p = projectWorldToHUD(o.x, o.y + 2.12, o.z);
      if (!p || p.w > 60) continue;
      const name = nameOf(o.id).slice(0, 12);
      label(name, p.x + 1, p.y - 3, 11, 'rgba(0,0,0,0.75)', 'center', 700, SANS);
      label(name, p.x, p.y - 4, 11, mode === 'coop' ? '#99f6e4' : '#f1f5f9', 'center', 700, SANS);
      if (o.hp < 100) {
        hud.fillStyle = 'rgba(10, 14, 20, 0.78)';
        hud.fillRect(p.x - 18, p.y, 36, 5);
        hud.fillStyle = mode === 'coop' ? '#56c2f0' : '#fb7185';
        hud.fillRect(p.x - 17, p.y + 1, (34 * o.hp) / 100, 3);
      }
    }
  }

  function controlsBlock() {
    return touchMode
      ? ['Links: laufen · Rechts ziehen: umsehen · FEUER halten: schießen', '#8e929c']
      : ['WASD laufen · Maus zielen · Klick schießen · Leertaste springen · C rutschen · R nachladen', '#8e929c'];
  }

  function renderOnline() {
    const host = isHost();
    const goal = mode === 'coop' ? 'Überlebt gemeinsam die Wellen.' : `Jeder gegen jeden: ${FFA_KILLS} Abschüsse gewinnen.`;
    if (!host && !synced) {
      drawCard('Verbinde …', [['Warte auf den Host.', '#c7cbd4']], 'Einen Moment');
    } else if (match === 'lobby') {
      if (host) drawLobby();
      else drawCard('Gleich geht es los', [['Der Host wählt den Modus.', '#c7cbd4'], controlsBlock()], 'Warte auf den Host');
    } else if (match === 'end') {
      drawEnd();
    } else if (phase === 'ready') {
      drawCard('Runde läuft', [[goal, '#c7cbd4'], controlsBlock()], touchMode ? 'Tippen zum Mitspielen' : 'Klicken zum Mitspielen');
    } else {
      drawPlayHud();
      drawScoreboard();
      const mid = H / 2;
      feed.forEach((f, i) => label(f.text, W / 2, H * 0.66 + i * 16, 11, '#cbd5e1', 'center', 600, SANS));
      if (phase === 'hold') {
        drawCard('Du bist noch in der Arena', [['Die Runde läuft weiter.', '#c7cbd4']], touchMode ? 'Tippen zum Weiterspielen' : 'Klicken zum Weiterspielen');
      } else if (!player.active) {
        label(activeCount() >= ARENA_PLAYERS ? 'Arena voll, du schaust zu' : 'Einstieg …', W / 2, mid - 50, 16, '#f1f5f9', 'center', 700, SANS);
      } else if (!player.alive) {
        label('Ausgeschaltet', W / 2, mid - 56, 22, '#fb7185', 'center', 700, SANS);
        label(`Zurück in ${Math.max(1, Math.ceil(player.respawnT))}`, W / 2, mid - 34, 14, '#f1f5f9', 'center', 600, SANS);
      }
    }
  }

  function buttonAt(e) {
    const p = localPoint(e);
    return uiButtons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  }

  // -------------------- Input: keyboard, mouse, pointer lock --------------------
  const onPointerLockChange = () => {
    pointerLocked = document.pointerLockElement === glCanvas;
    if (pointerLocked) {
      lockPending = false;
      lockEverWorked = true;
      lockFails = 0;
      dragMode = false;
      // Locked, but the round ended or was paused meanwhile
      if (paused || phase === 'over' || (online && match !== 'live')) document.exitPointerLock?.();
    } else {
      mouseFire = false;
      mouseRightAds = false;
      if (!touchMode) setHold(); // Esc, alt-tab, pause: freeze instead of leaving the player exposed
    }
    dirty = true;
  };

  const onMouseMove = (e) => {
    if (paused || phase !== 'playing') return;
    const sens = 0.0022 * Math.max(0.35, zoomFactor());
    if (pointerLocked) {
      // Some browsers report single huge jumps while locked
      const dx = Math.max(-300, Math.min(300, e.movementX || 0));
      const dy = Math.max(-300, Math.min(300, e.movementY || 0));
      lookBy(dx, dy, sens);
    } else if (dragLook.active) {
      lookBy(e.clientX - dragLook.lastX, e.clientY - dragLook.lastY, sens * 1.6);
      dragLook.lastX = e.clientX;
      dragLook.lastY = e.clientY;
    }
  };

  const onMouseDown = (e) => {
    if (performance.now() - lastTouchAt < 900) return; // synthetic mouse event after a tap
    e.preventDefault();
    if (touchMode && !isTouch()) {
      touchMode = false;
      resize();
    }
    if (paused) return;
    const pressed = e.button === 0 && buttonAt(e);
    if (pressed) {
      pressed.action();
      return;
    }
    if (phase !== 'playing') {
      if (e.button === 0) begin(); // the starting click never fires
      return;
    }
    if (e.button === 2) {
      mouseRightAds = true;
    } else if (e.button === 0) {
      if (!pointerLocked) {
        requestLock();
        dragLook.active = true;
        dragLook.lastX = e.clientX;
        dragLook.lastY = e.clientY;
      }
      mouseFire = true;
      fireQueued = 0.15;
      fireCurrentWeapon();
    }
  };

  const onMouseUp = (e) => {
    if (e.button === 0) {
      mouseFire = false;
      dragLook.active = false;
    } else if (e.button === 2) {
      mouseRightAds = false;
    }
  };

  const onWheel = (e) => {
    e.preventDefault();
    if (paused || phase !== 'playing' || !e.deltaY || e.timeStamp - lastWheelAt < 180) return;
    lastWheelAt = e.timeStamp;
    switchWeapon(weaponIdx + Math.sign(e.deltaY));
  };

  const onContextMenu = (e) => e.preventDefault();

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'KeyE', 'Space',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);

  const onKeyDown = (e) => {
    const code = e.code;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Portal shortcuts stay with the portal
    if (code === 'KeyP' || (e.shiftKey && (code === 'KeyR' || code === 'KeyF' || code === 'KeyM'))) return;
    if (paused) return;

    if (online && isHost() && match !== 'live') {
      const go = code === 'Space' || code === 'Enter';
      if (!go && code !== 'Digit1' && code !== 'Digit2') return;
      e.preventDefault();
      if (e.repeat) return;
      if (match === 'lobby') {
        if (go) startMatch(lobbyMode);
        else lobbyMode = code === 'Digit1' ? 'ffa' : 'coop';
        dirty = true;
      } else if (go && nowS() - endedAt > 1.5) startMatch(mode);
      return;
    }

    if (phase !== 'playing') {
      if (code === 'Space' || code === 'Enter' || (code === 'KeyR' && phase === 'over')) {
        e.preventDefault();
        if (!e.repeat) begin();
      }
      return;
    }

    if (code === 'KeyR') startReload();
    else if (code === 'KeyQ') switchWeapon(weaponIdx + 1);
    else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') switchWeapon(Number(code.slice(5)) - 1);
    else if (GAME_KEYS.has(code)) keys[code] = true;
    else return;
    e.preventDefault();
  };

  const onKeyUp = (e) => {
    delete keys[e.code];
  };

  const onBlur = () => {
    releaseInput();
    setHold();
  };
  const onVisibility = () => {
    if (document.hidden) onBlur();
  };

  // -------------------- Input: multi-touch --------------------
  function localPoint(e) {
    const r = glCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function roleAt(p) {
    const L = touchLayout();
    for (const role of ['fire', 'jump', 'aim', 'reload', 'slide']) {
      const c = L[role];
      if (Math.hypot(p.x - c.x, p.y - c.y) <= c.r + 5) return role;
    }
    const w = L.weapon;
    if (p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h) return 'weapon';
    if (p.x < W * 0.45 && p.y > H * 0.4) return 'move';
    return 'look';
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    lastTouchAt = performance.now();
    if (!touchMode) {
      touchMode = true;
      resize();
    }
    if (paused) return;
    const pressed = buttonAt(e);
    if (pressed) {
      pressed.action();
      return;
    }
    if (phase !== 'playing') {
      begin();
      return;
    }
    const p = localPoint(e);
    let role = roleAt(p);
    if (role === 'move' && [...touches.values()].some((t) => t.role === 'move')) role = 'look';
    try {
      glCanvas.setPointerCapture(e.pointerId);
    } catch {
      // capture is a convenience only
    }
    touches.set(e.pointerId, { role, x: p.x, y: p.y, ox: p.x, oy: p.y });
    if (role === 'aim') adsToggle = !adsToggle;
    else if (role === 'reload') startReload();
    else if (role === 'weapon') switchWeapon(weaponIdx + 1);
    else if (role === 'fire') {
      fireQueued = 0.15;
      fireCurrentWeapon();
    }
  };

  const onPointerMove = (e) => {
    const t = touches.get(e.pointerId);
    if (!t || paused || phase !== 'playing') return;
    const p = localPoint(e);
    if (t.role === 'move') {
      const r = touchLayout().stick.r;
      let dx = (p.x - t.ox) / r;
      let dy = (p.y - t.oy) / r;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      stickX = Math.abs(len) < 0.14 ? 0 : dx;
      stickY = Math.abs(len) < 0.14 ? 0 : dy;
    } else if (t.role === 'look' || t.role === 'fire') {
      // The fire button also aims, so one thumb can track while shooting
      const sens = 0.0062 * Math.max(0.35, zoomFactor()) * (aimLock ? 0.6 : 1);
      lookBy(p.x - t.x, p.y - t.y, sens);
    }
    t.x = p.x;
    t.y = p.y;
  };

  const onPointerEnd = (e) => {
    const t = touches.get(e.pointerId);
    if (e.pointerType !== 'mouse') lastTouchAt = performance.now();
    if (!t) return;
    touches.delete(e.pointerId);
    if (t.role === 'move') {
      stickX = 0;
      stickY = 0;
    }
  };

  // -------------------- Lifecycle --------------------
  const onContextLost = (e) => {
    e.preventDefault();
    glLost = true;
    setHold();
    dirty = true;
  };
  const onContextRestored = () => {
    glLost = false;
    initGL();
    dirty = true;
  };

  const listeners = [
    [document, 'pointerlockchange', onPointerLockChange],
    [document, 'pointerlockerror', onLockFailed],
    [document, 'visibilitychange', onVisibility],
    [window, 'blur', onBlur],
    [window, 'mousemove', onMouseMove],
    [window, 'mouseup', onMouseUp],
    [window, 'keydown', onKeyDown, true],
    [window, 'keyup', onKeyUp],
    [glCanvas, 'mousedown', onMouseDown],
    [glCanvas, 'wheel', onWheel, { passive: false }],
    [glCanvas, 'contextmenu', onContextMenu],
    [glCanvas, 'pointerdown', onPointerDown],
    [glCanvas, 'pointermove', onPointerMove],
    [glCanvas, 'pointerup', onPointerEnd],
    [glCanvas, 'pointercancel', onPointerEnd],
    [glCanvas, 'lostpointercapture', onPointerEnd],
    [glCanvas, 'webglcontextlost', onContextLost],
    [glCanvas, 'webglcontextrestored', onContextRestored],
  ];
  for (const [target, type, fn, opts] of listeners) target.addEventListener(type, fn, opts);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(wrapper);

  restart();
  if (online) connectOnline();
  resize();
  rafId = requestAnimationFrame(loop);

  return {
    restart: () => {
      if (!online) restart();
      else if (net.isHost) hostToLobby();
    },
    setPaused: (v) => {
      paused = Boolean(v);
      releaseInput();
      if (paused) {
        if (document.pointerLockElement === glCanvas) document.exitPointerLock?.();
      } else {
        lastTime = 0;
        graceTimer = 1.2;
      }
      dirty = true;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      disconnectOnline();
      resizeObserver.disconnect();
      for (const [target, type, fn, opts] of listeners) target.removeEventListener(type, fn, opts);
      if (document.pointerLockElement === glCanvas) document.exitPointerLock?.();
      releaseInput();
      if (gl) {
        if (arenaBuffer) gl.deleteBuffer(arenaBuffer);
        if (cubeBuffer) gl.deleteBuffer(cubeBuffer);
        if (program) gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
      wrapper.remove();
    },
  };
}
