// Krunker 3D Arena FPS — Self-contained WebGL 3D Engine + Layered 2D HUD, 120Hz Slide-Hop Physics, 3 Weapons, Articulated Bots & Waves
import { drawOverlayCard } from './engine.js';

export function mountKrunkerFps(container, { onScore, getBest, sound }) {
  const W = 860;
  const H = 540;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Wrapper inside container holding WebGL 3D canvas + transparent 2D HUD overlay canvas
  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'position:relative;display:inline-block;max-width:100%;line-height:0;user-select:none;';

  const glCanvas = document.createElement('canvas');
  glCanvas.width = Math.round(W * dpr);
  glCanvas.height = Math.round(H * dpr);
  glCanvas.style.aspectRatio = `${W} / ${H}`;
  glCanvas.style.cursor = 'crosshair';
  wrapper.appendChild(glCanvas);

  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = Math.round(W * dpr);
  hudCanvas.height = Math.round(H * dpr);
  hudCanvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;background:transparent;border:none;pointer-events:none;';
  wrapper.appendChild(hudCanvas);
  container.appendChild(wrapper);

  const hud = hudCanvas.getContext('2d');
  hud.scale(dpr, dpr);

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

  // -------------------- 3D Arena Map (Krunker Sandstorm / Cyber Courtyard) --------------------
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
    // 1. Floor (Krunker checker + tactical grid shader material 1.0)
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

  if (gl) {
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
      }
    `;

    const fsSrc = `
      precision mediump float;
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

        // Emissive unlit (mat 4.0)
        if (vMat > 3.5 && vMat < 4.5) {
          gl_FragColor = vec4(base, 1.0);
          return;
        }

        // Krunker checker + cyber grid floor (mat 1.0)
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
          lit = mix(lit, vec3(0.09, 0.13, 0.21), fog * 0.74);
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
      name: 'AK-VANDAL',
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
      accent: '#5eead4',
    },
    {
      id: 'sniper',
      name: 'AWP-HUNTER',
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
      name: 'VINCE-12G',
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

  const STREAK_BANNERS = {
    2: 'DOUBLE KILL!',
    3: 'TRIPLE KILL!',
    4: 'QUADRA KILL!',
    5: 'RAMPAGE!',
    7: 'UNSTOPPABLE!',
    10: 'GODLIKE!',
  };

  const BOT_SPAWNS = [
    [-16, -16], [16, -16], [-17, 15], [17, 15],
    [0, -18], [-18, 5], [18, -5], [-8, -17], [8, -17],
  ];

  // -------------------- Game State --------------------
  let player = null;
  let weaponIdx = 0;
  let ammo = [30, 5, 6];
  let fireCooldown = 0;
  let reloadTimer = 0;
  let reloading = false;
  let ads = false;
  let adsToggle = false;
  let adsAmount = 0;
  let vmKick = 0;
  let vmBob = 0;
  let muzzleFlash = 0;
  let dynamicSpread = 0;
  let hitmarkerTimer = 0;
  let hitmarkerCrit = false;

  let bots = [];
  let enemyBolts = [];
  let tracers = [];
  let sparks = [];
  let floatingTexts = [];
  let damageArcs = [];

  let score = 0;
  let wave = 1;
  let waveKills = 0;
  let waveQuota = 6;
  let waveSpawned = 0;
  let waveBannerTimer = 0;
  let streak = 0;
  let streakTimer = 0;
  let streakBanner = '';
  let streakBannerTimer = 0;
  let totalKills = 0;
  let headshots = 0;

  let keys = {};
  let mouseFire = false;
  let mouseRightAds = false;
  let dragLook = { active: false, lastX: 0, lastY: 0 };
  let pointerLocked = false;
  let paused = false;
  let gameOver = false;
  let physAcc = 0;
  const FIXED_DT = 1 / 120; // 120Hz crisp Krunker physics step
  const GRAVITY = 19.8;
  const STEP_HEIGHT = 0.46;

  let time = 0;
  let rafId = 0;
  let lastTime = 0;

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

  function moveAndSlide3D(ent, radius, height, dt) {
    // 1. Move X with auto-step-up for stairs/ramps
    ent.x += ent.vx * dt;
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (
        ent.x + radius > b.minX && ent.x - radius < b.maxX &&
        ent.y + height > b.minY && ent.y < b.maxY &&
        ent.z + radius > b.minZ && ent.z - radius < b.maxZ
      ) {
        const stepRise = b.maxY - ent.y;
        if (stepRise > 0 && stepRise <= STEP_HEIGHT && ent.vy <= 0.5) {
          if (!overlapsSolid(ent.x - radius, b.maxY + 0.001, ent.z - radius, ent.x + radius, b.maxY + height, ent.z + radius)) {
            ent.y = b.maxY;
            ent.grounded = true;
            continue;
          }
        }
        if (ent.vx > 0) ent.x = b.minX - radius;
        else if (ent.vx < 0) ent.x = b.maxX + radius;
        ent.vx = 0;
      }
    }

    // 2. Move Z with auto-step-up
    ent.z += ent.vz * dt;
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (
        ent.x + radius > b.minX && ent.x - radius < b.maxX &&
        ent.y + height > b.minY && ent.y < b.maxY &&
        ent.z + radius > b.minZ && ent.z - radius < b.maxZ
      ) {
        const stepRise = b.maxY - ent.y;
        if (stepRise > 0 && stepRise <= STEP_HEIGHT && ent.vy <= 0.5) {
          if (!overlapsSolid(ent.x - radius, b.maxY + 0.001, ent.z - radius, ent.x + radius, b.maxY + height, ent.z + radius)) {
            ent.y = b.maxY;
            ent.grounded = true;
            continue;
          }
        }
        if (ent.vz > 0) ent.z = b.minZ - radius;
        else if (ent.vz < 0) ent.z = b.maxZ + radius;
        ent.vz = 0;
      }
    }

    // 3. Move Y & gravity landing on floor / crates / bridge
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
      if (
        ent.x + radius > b.minX && ent.x - radius < b.maxX &&
        ent.y + height > b.minY && ent.y < b.maxY &&
        ent.z + radius > b.minZ && ent.z - radius < b.maxZ
      ) {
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

  // -------------------- Spawning, Combat & Waves --------------------
  function spawnSparks(x, y, z, r, g, b, count = 8) {
    for (let i = 0; i < count; i++) {
      sparks.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 9,
        vy: 1.5 + Math.random() * 5.5,
        vz: (Math.random() - 0.5) * 9,
        rot: Math.random() * 6.28,
        r,
        g,
        b,
        life: 0.28 + Math.random() * 0.24,
        maxLife: 0.52,
      });
    }
  }

  function spawnBot() {
    let bestPt = BOT_SPAWNS[Math.floor(Math.random() * BOT_SPAWNS.length)];
    let bestDist = -1;
    for (let tries = 0; tries < 5; tries++) {
      const cand = BOT_SPAWNS[Math.floor(Math.random() * BOT_SPAWNS.length)];
      const d = Math.hypot(cand[0] - player.x, cand[1] - player.z);
      if (d > bestDist && d > 10) {
        bestDist = d;
        bestPt = cand;
      }
    }

    const maxHp = Math.round(90 + (wave - 1) * 18);
    const palette =
      wave % 3 === 0
        ? [0.68, 0.26, 0.92]
        : wave % 2 === 0
        ? [0.95, 0.45, 0.18]
        : [0.92, 0.24, 0.34];

    bots.push({
      x: bestPt[0] + (Math.random() - 0.5) * 1.5,
      y: 0,
      z: bestPt[1] + (Math.random() - 0.5) * 1.5,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(player.x - bestPt[0], -(player.z - bestPt[1])),
      grounded: true,
      hp: maxHp,
      maxHp,
      color: palette,
      hitFlash: 0,
      walkPhase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 0.8 + Math.random() * 1.1,
      fireTimer: 0.7 + Math.random() * 0.9,
      jumpCooldown: 0.5 + Math.random(),
    });
    waveSpawned++;
  }

  function startWave(w) {
    wave = w;
    waveKills = 0;
    waveSpawned = 0;
    waveQuota = 5 + w * 2;
    waveBannerTimer = 2.2;
    const concurrent = Math.min(7, 4 + w);
    while (bots.length < concurrent && waveSpawned < waveQuota) {
      spawnBot();
    }
  }

  function startReload() {
    const wep = WEAPONS[weaponIdx];
    if (reloading || ammo[weaponIdx] >= wep.magSize) return;
    reloading = true;
    reloadTimer = wep.reloadTime;
    ads = false;
    adsToggle = false;
    sound.card?.();
  }

  function switchWeapon(idx) {
    const next = ((idx % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    if (next === weaponIdx) return;
    weaponIdx = next;
    reloading = false;
    reloadTimer = 0;
    adsToggle = false;
    vmKick = 0.08;
    sound.click?.();
  }

  function fireCurrentWeapon() {
    if (paused || gameOver || reloading || fireCooldown > 0) return;
    const wep = WEAPONS[weaponIdx];
    if (ammo[weaponIdx] <= 0) {
      startReload();
      return;
    }

    ammo[weaponIdx]--;
    fireCooldown = wep.fireInterval;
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

    // Shotgun airborne recoil jump-boost!
    if (wep.jumpBoost && !player.grounded) {
      player.vx -= baseFwd[0] * 4.6;
      player.vy = Math.min(9.6, player.vy - baseFwd[1] * 6.8);
      player.vz -= baseFwd[2] * 4.6;
    }

    const spread = (adsAmount > 0.65 ? wep.spreadAds : wep.spreadHip) + dynamicSpread * 0.35;
    dynamicSpread = Math.min(0.05, dynamicSpread + 0.014);

    // Muzzle world origin for visible tracer beam
    const muzOffSide = (1 - adsAmount) * 0.22;
    const muzX = camX + baseFwd[0] * 0.55 + rightX * muzOffSide - upX * 0.12;
    const muzY = camY + baseFwd[1] * 0.55 - upY * 0.12;
    const muzZ = camZ + baseFwd[2] * 0.55 + rightZ * muzOffSide - upZ * 0.12;

    let anyHit = false;
    let anyCrit = false;

    for (let p = 0; p < wep.pellets; p++) {
      const sx = (Math.random() - 0.5) * 2 * spread;
      const sy = (Math.random() - 0.5) * 2 * spread;
      let dx = baseFwd[0] + rightX * sx + upX * sy;
      let dy = baseFwd[1] + upY * sy;
      let dz = baseFwd[2] + rightZ * sx + upZ * sy;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;

      const worldT = raycastWorld(camX, camY, camZ, dx, dy, dz, 85);
      let bestBot = null;
      let bestT = worldT;
      let isHeadshot = false;

      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        // Distinct 3D Head Hitbox
        const headT = rayIntersectAABB(
          camX, camY, camZ, dx, dy, dz,
          b.x - 0.26, b.y + 1.32, b.z - 0.26,
          b.x + 0.26, b.y + 1.84, b.z + 0.26
        );
        if (headT < bestT) {
          bestT = headT;
          bestBot = b;
          isHeadshot = true;
        }
        // Distinct 3D Torso/Legs Body Hitbox
        const bodyT = rayIntersectAABB(
          camX, camY, camZ, dx, dy, dz,
          b.x - 0.39, b.y + 0.0, b.z - 0.39,
          b.x + 0.39, b.y + 1.32, b.z + 0.39
        );
        if (bodyT < bestT) {
          bestT = bodyT;
          bestBot = b;
          isHeadshot = false;
        }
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

      if (bestBot) {
        anyHit = true;
        const dmg = isHeadshot ? wep.damage * 2 : wep.damage;
        if (isHeadshot) anyCrit = true;
        bestBot.hp -= dmg;
        bestBot.hitFlash = 0.12;

        spawnSparks(
          endX, endY, endZ,
          isHeadshot ? 1.0 : 0.98,
          isHeadshot ? 0.82 : 0.35,
          isHeadshot ? 0.18 : 0.35,
          isHeadshot ? 12 : 7
        );

        if (bestBot.hp <= 0 && !bestBot._dead) {
          bestBot._dead = true;
          totalKills++;
          waveKills++;
          streak = streakTimer > 0 ? streak + 1 : 1;
          streakTimer = 4.5;
          if (STREAK_BANNERS[streak]) {
            streakBanner = STREAK_BANNERS[streak];
            streakBannerTimer = 1.8;
          }

          const killPts = isHeadshot ? 150 : 100;
          const streakBonus = Math.min(150, (streak - 1) * 25);
          score += killPts + streakBonus;
          if (isHeadshot) headshots++;
          onScore(score);

          floatingTexts.push({
            wx: bestBot.x,
            wy: bestBot.y + 2.05,
            wz: bestBot.z,
            text: isHeadshot ? '+150 HEADSHOT!' : `+${killPts} KILL`,
            color: isHeadshot ? '#fbbf24' : '#5eead4',
            big: true,
            life: 1.05,
            maxLife: 1.05,
          });
          spawnSparks(bestBot.x, bestBot.y + 1.1, bestBot.z, 1.0, 0.45, 0.25, 16);
        } else if (!bestBot._dead) {
          floatingTexts.push({
            wx: endX + (Math.random() - 0.5) * 0.2,
            wy: endY + 0.2,
            wz: endZ,
            text: isHeadshot ? `${dmg} CRIT` : `${dmg}`,
            color: isHeadshot ? '#fde047' : '#f1f5f9',
            big: isHeadshot,
            life: 0.65,
            maxLife: 0.65,
          });
        }
      } else if (bestT < 84) {
        spawnSparks(endX, endY, endZ, 0.95, 0.85, 0.55, 4);
      }
    }

    // Apply crisp upward camera recoil
    player.pitch = Math.min(1.48, player.pitch + wep.recoilPitch * (adsAmount > 0.5 ? 0.65 : 1.0));

    // Remove eliminated bots & advance wave
    let removed = false;
    for (let i = bots.length - 1; i >= 0; i--) {
      if (bots[i]._dead) {
        bots.splice(i, 1);
        removed = true;
      }
    }

    if (anyHit) {
      hitmarkerTimer = 0.14;
      hitmarkerCrit = anyCrit;
      sound.hitmarker?.();
    }

    if (removed) {
      const concurrent = Math.min(7, 4 + wave);
      while (bots.length < concurrent && waveSpawned < waveQuota) {
        spawnBot();
      }
      if (bots.length === 0 && waveKills >= waveQuota) {
        const waveBonus = 250 * wave;
        score += waveBonus;
        onScore(score);
        sound.powerup?.();
        startWave(wave + 1);
      }
    }

    if (ammo[weaponIdx] === 0) {
      startReload();
    }
  }

  function restart() {
    player = {
      x: 0,
      y: 0,
      z: 12.0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0.04,
      roll: 0,
      grounded: true,
      crouching: false,
      sliding: false,
      slideBoostTimer: 0,
      eyeHeight: 1.58,
      hp: 100,
      maxHp: 100,
      lastDamageTime: -10,
      hurtFlash: 0,
    };
    weaponIdx = 0;
    ammo = WEAPONS.map((w) => w.magSize);
    fireCooldown = 0;
    reloadTimer = 0;
    reloading = false;
    ads = false;
    adsToggle = false;
    adsAmount = 0;
    vmKick = 0;
    vmBob = 0;
    muzzleFlash = 0;
    dynamicSpread = 0;
    hitmarkerTimer = 0;

    bots = [];
    enemyBolts = [];
    tracers = [];
    sparks = [];
    floatingTexts = [];
    damageArcs = [];

    score = 0;
    totalKills = 0;
    headshots = 0;
    streak = 0;
    streakTimer = 0;
    streakBanner = '';
    streakBannerTimer = 0;
    gameOver = false;
    physAcc = 0;

    startWave(1);
    onScore(0);
  }

  // -------------------- 120Hz Krunker Physics & Bot AI Step --------------------
  function physicsStep(dt) {
    // Fallback arrow-key camera look
    const keyTurnSpd = 2.4;
    if (keys['arrowleft']) player.yaw -= keyTurnSpd * dt;
    if (keys['arrowright']) player.yaw += keyTurnSpd * dt;
    if (keys['arrowup']) player.pitch = Math.min(1.48, player.pitch + 1.8 * dt);
    if (keys['arrowdown']) player.pitch = Math.max(-1.48, player.pitch - 1.8 * dt);

    const wantCrouch = Boolean(keys['shift'] || keys['c']);
    if (!wantCrouch && player.crouching) {
      // Only stand up if headroom to 1.75m is clear (e.g. under low ledges)
      if (!overlapsSolid(player.x - 0.4, player.y + 1.15, player.z - 0.4, player.x + 0.4, player.y + 1.76, player.z + 0.4)) {
        player.crouching = false;
        player.sliding = false;
      }
    } else if (wantCrouch) {
      const hSpd = Math.hypot(player.vx, player.vz);
      if (!player.crouching && player.grounded && hSpd > 5.5 && player.slideBoostTimer <= 0) {
        // Krunker Slide-Hop forward impulse!
        player.sliding = true;
        player.slideBoostTimer = 0.35;
        const boostScale = Math.min(13.8, hSpd * 1.18) / Math.max(0.01, hSpd);
        player.vx *= boostScale;
        player.vz *= boostScale;
      }
      player.crouching = true;
    }

    if (player.slideBoostTimer > 0) player.slideBoostTimer -= dt;

    // Smooth eye height & camera slide tilt
    const targetEye = player.crouching ? 1.02 : 1.58;
    player.eyeHeight += (targetEye - player.eyeHeight) * Math.min(1, 22 * dt);

    // WASD movement wish vector
    const fwdX = Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = Math.sin(player.yaw);

    const moveF = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0);
    const moveR = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
    let wishX = fwdX * moveF + rightX * moveR;
    let wishZ = fwdZ * moveF + rightZ * moveR;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const targetRoll = -moveR * 0.018 + (player.sliding ? 0.025 : 0);
    player.roll += (targetRoll - player.roll) * Math.min(1, 14 * dt);

    // Jump & Slide-Hop (holding Space auto-bhops cleanly on touchdown!)
    const wasGrounded = player.grounded;
    if (keys[' '] && player.grounded) {
      player.vy = 7.55;
      player.grounded = false;
      if (player.sliding) {
        // Slide-hop preserves horizontal momentum + slight hop boost
        const hs = Math.hypot(player.vx, player.vz);
        if (hs > 4 && hs < 13.5) {
          player.vx *= 1.05;
          player.vz *= 1.05;
        }
      }
      sound.jump?.();
    }

    if (player.grounded) {
      // Ground friction (lower friction while sliding!)
      const friction = player.sliding ? 2.2 : 10.5;
      const spd = Math.hypot(player.vx, player.vz);
      if (spd < 4.2) player.sliding = false;
      const drop = spd * friction * dt;
      const newSpd = Math.max(0, spd - drop);
      if (spd > 0.0001) {
        player.vx *= newSpd / spd;
        player.vz *= newSpd / spd;
      }

      const maxGroundSpd = adsAmount > 0.5 ? 5.6 : player.crouching && !player.sliding ? 5.0 : 8.5;
      const currentProj = player.vx * wishX + player.vz * wishZ;
      const addSpd = maxGroundSpd - currentProj;
      if (addSpd > 0 && wishLen > 0) {
        const accelSpd = Math.min(addSpd, 88.0 * dt);
        player.vx += wishX * accelSpd;
        player.vz += wishZ * accelSpd;
      }
    } else {
      // Quake / Krunker Air-Strafe acceleration
      const maxAirWish = 8.8;
      const currentProj = player.vx * wishX + player.vz * wishZ;
      const addSpd = maxAirWish - currentProj;
      if (addSpd > 0 && wishLen > 0) {
        const accelSpd = Math.min(addSpd, 28.0 * dt);
        player.vx += wishX * accelSpd;
        player.vz += wishZ * accelSpd;
      }
      // Subtle air drag only above high speed cap
      const airSpd = Math.hypot(player.vx, player.vz);
      if (airSpd > 14.5) {
        player.vx *= 1 - 1.5 * dt;
        player.vz *= 1 - 1.5 * dt;
      }
    }

    const pHeight = player.crouching ? 1.15 : 1.75;
    moveAndSlide3D(player, 0.42, pHeight, dt);

    // Landing into held Shift/C initiates a Krunker slide!
    if (!wasGrounded && player.grounded && wantCrouch && Math.hypot(player.vx, player.vz) > 5.5) {
      player.sliding = true;
    }

    // Bots 120Hz physics & smart tactical AI
    const botBaseSpeed = Math.min(7.8, 4.4 + wave * 0.42);
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (b.hitFlash > 0) b.hitFlash -= dt;
      if (b.jumpCooldown > 0) b.jumpCooldown -= dt;

      const toPX = player.x - b.x;
      const toPZ = player.z - b.z;
      const flatDist = Math.hypot(toPX, toPZ) || 1;
      const desiredYaw = Math.atan2(toPX, -toPZ);

      // Smooth yaw tracking
      let yawDiff = desiredYaw - b.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      b.yaw += Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), (4.8 + wave * 0.4) * dt);

      const los = hasLineOfSight(
        b.x, b.y + 1.55, b.z,
        player.x, player.y + player.eyeHeight * 0.85, player.z
      );

      b.strafeTimer -= dt;
      if (b.strafeTimer <= 0) {
        b.strafeTimer = 0.75 + Math.random() * 1.1;
        b.strafeDir = -b.strafeDir;
      }

      const dirX = toPX / flatDist;
      const dirZ = toPZ / flatDist;
      const perpX = -dirZ * b.strafeDir;
      const perpZ = dirX * b.strafeDir;

      let moveX = 0;
      let moveZ = 0;
      if (!los || flatDist > 15.5) {
        // Obstacle avoidance whisker probe
        const probeBlocked = overlapsSolid(
          b.x + dirX * 1.2 - 0.35, b.y + 0.55, b.z + dirZ * 1.2 - 0.35,
          b.x + dirX * 1.2 + 0.35, b.y + 1.65, b.z + dirZ * 1.2 + 0.35
        );
        if (probeBlocked) {
          // Jump onto crate if low crate ahead, otherwise steer around obstacle
          const upperClear = !overlapsSolid(
            b.x + dirX * 1.2 - 0.35, b.y + 1.35, b.z + dirZ * 1.2 - 0.35,
            b.x + dirX * 1.2 + 0.35, b.y + 2.85, b.z + dirZ * 1.2 + 0.35
          );
          if (upperClear && b.grounded && b.jumpCooldown <= 0) {
            b.vy = 7.45;
            b.grounded = false;
            b.jumpCooldown = 1.1;
          } else {
            moveX = perpX * 0.92 + dirX * 0.35;
            moveZ = perpZ * 0.92 + dirZ * 0.35;
          }
        } else {
          moveX = dirX * 0.85 + perpX * 0.42;
          moveZ = dirZ * 0.85 + perpZ * 0.42;
        }
      } else if (flatDist < 6.0) {
        moveX = -dirX * 0.55 + perpX * 0.85;
        moveZ = -dirZ * 0.55 + perpZ * 0.85;
      } else {
        moveX = perpX * 0.95 + dirX * 0.15;
        moveZ = perpZ * 0.95 + dirZ * 0.15;
      }

      const mLen = Math.hypot(moveX, moveZ) || 1;
      const targetVx = (moveX / mLen) * botBaseSpeed;
      const targetVz = (moveZ / mLen) * botBaseSpeed;
      b.vx += (targetVx - b.vx) * Math.min(1, 10 * dt);
      b.vz += (targetVz - b.vz) * Math.min(1, 10 * dt);

      // Bot separation so bots don't stack inside one another
      for (let j = i + 1; j < bots.length; j++) {
        const o = bots[j];
        const sdx = b.x - o.x;
        const sdz = b.z - o.z;
        const sd = Math.hypot(sdx, sdz);
        if (sd > 0.001 && sd < 1.05 && Math.abs(b.y - o.y) < 1.6) {
          const push = (1.05 - sd) * 8 * dt;
          b.x += (sdx / sd) * push;
          b.z += (sdz / sd) * push;
          o.x -= (sdx / sd) * push;
          o.z -= (sdz / sd) * push;
        }
      }

      moveAndSlide3D(b, 0.40, 1.82, dt);
      b.walkPhase += Math.hypot(b.vx, b.vz) * dt * 2.4;

      // Bot shooting visible tracer bolts at player
      if (los && flatDist < 34) {
        b.fireTimer -= dt;
        if (b.fireTimer <= 0) {
          b.fireTimer = Math.max(0.45, 1.15 - wave * 0.07) + Math.random() * 0.45;
          const ox = b.x + Math.sin(b.yaw) * 0.55;
          const oy = b.y + 1.28;
          const oz = b.z - Math.cos(b.yaw) * 0.55;
          const aimInacc = Math.max(0.025, 0.085 - wave * 0.006);
          let bx = player.x - ox + (Math.random() - 0.5) * flatDist * aimInacc;
          let by = (player.y + player.eyeHeight * 0.78) - oy + (Math.random() - 0.5) * flatDist * aimInacc * 0.6;
          let bz = player.z - oz + (Math.random() - 0.5) * flatDist * aimInacc;
          const blen = Math.hypot(bx, by, bz) || 1;
          const boltSpd = Math.min(48, 31 + wave * 2.0);
          enemyBolts.push({
            x: ox, y: oy, z: oz,
            vx: (bx / blen) * boltSpd,
            vy: (by / blen) * boltSpd,
            vz: (bz / blen) * boltSpd,
            srcX: b.x,
            srcZ: b.z,
            dmg: Math.min(18, 8 + Math.floor(wave * 1.3)),
            life: 1.8,
          });
        }
      }
    }

    // Update enemy tracer bolts
    for (let i = enemyBolts.length - 1; i >= 0; i--) {
      const bolt = enemyBolts[i];
      const stepX = bolt.vx * dt;
      const stepY = bolt.vy * dt;
      const stepZ = bolt.vz * dt;
      bolt.x += stepX;
      bolt.y += stepY;
      bolt.z += stepZ;
      bolt.life -= dt;

      if (bolt.life <= 0 || bolt.y <= 0 || overlapsSolid(bolt.x - 0.06, bolt.y - 0.06, bolt.z - 0.06, bolt.x + 0.06, bolt.y + 0.06, bolt.z + 0.06)) {
        spawnSparks(bolt.x, Math.max(0.05, bolt.y), bolt.z, 1.0, 0.32, 0.28, 3);
        enemyBolts.splice(i, 1);
        continue;
      }

      // Check hit against player cylinder
      const pH = player.crouching ? 1.15 : 1.75;
      if (
        bolt.y >= player.y &&
        bolt.y <= player.y + pH &&
        Math.hypot(bolt.x - player.x, bolt.z - player.z) < 0.48
      ) {
        player.hp = Math.max(0, player.hp - bolt.dmg);
        player.lastDamageTime = time;
        player.hurtFlash = Math.min(1, player.hurtFlash + 0.55);
        damageArcs.push({
          srcX: bolt.srcX,
          srcZ: bolt.srcZ,
          life: 1.05,
          maxLife: 1.05,
        });
        sound.hit?.();
        enemyBolts.splice(i, 1);

        if (player.hp <= 0 && !gameOver) {
          gameOver = true;
          if (document.pointerLockElement === glCanvas) {
            document.exitPointerLock?.();
          }
          sound.gameover?.();
        }
      }
    }
  }

  function update(dt) {
    time += dt;

    // Sparks physics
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

    if (paused || gameOver) return;

    if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
    if (muzzleFlash > 0) muzzleFlash = Math.max(0, muzzleFlash - dt);
    if (hitmarkerTimer > 0) hitmarkerTimer = Math.max(0, hitmarkerTimer - dt);
    if (waveBannerTimer > 0) waveBannerTimer = Math.max(0, waveBannerTimer - dt);
    if (streakTimer > 0) streakTimer = Math.max(0, streakTimer - dt);
    if (streakBannerTimer > 0) streakBannerTimer = Math.max(0, streakBannerTimer - dt);
    if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt * 1.8);

    dynamicSpread = Math.max(0, dynamicSpread - dt * 0.065);
    vmKick *= Math.exp(-16 * dt);

    if (reloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloading = false;
        ammo[weaponIdx] = WEAPONS[weaponIdx].magSize;
        sound.place?.();
      }
    }

    ads = !reloading && (mouseRightAds || adsToggle || Boolean(keys['e']));
    const targetAds = ads ? 1 : 0;
    adsAmount += (targetAds - adsAmount) * (1 - Math.exp(-18 * dt));

    // Auto health regeneration after 3.5s out of combat
    if (player.hp < player.maxHp && time - player.lastDamageTime >= 3.5) {
      player.hp = Math.min(player.maxHp, player.hp + 28 * dt);
    }

    // Automatic fire when holding Left-Click on automatic weapon
    if (mouseFire && WEAPONS[weaponIdx].auto && !reloading && fireCooldown <= 0) {
      fireCurrentWeapon();
    }

    // 120Hz fixed-step physics integration
    physAcc = Math.min(0.1, physAcc + dt);
    while (physAcc >= FIXED_DT) {
      physAcc -= FIXED_DT;
      physicsStep(FIXED_DT);
      if (gameOver) break;
    }

    const hSpd = Math.hypot(player.vx, player.vz);
    if (player.grounded && hSpd > 0.4 && !player.sliding) {
      vmBob += hSpd * dt * 1.85;
    }
  }

  // -------------------- 3D WebGL Scene & Viewmodel Renderer --------------------
  function drawArticulatedBot(b) {
    const c = b.hitFlash > 0 ? [1.0, 1.0, 1.0] : b.color;
    const dark = b.hitFlash > 0 ? [0.9, 0.9, 0.9] : [0.18, 0.21, 0.27];
    const yaw = b.yaw;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);

    // Helper placing local (lx, ly, lz) rotated around bot yaw
    const part = (lx, ly, lz, pitchX, sx, sy, sz, col, emissive = false) => {
      const wx = b.x + cos * lx + sin * lz;
      const wy = b.y + ly;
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
    mat4Perspective(vmProjMat, (58 * Math.PI) / 180, W / H, 0.04, 8.0);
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

    const baseX = 0.24 * (1 - adsAmount) + bobX;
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
      // 1: Assault Rifle (AK-Vandal cyber chassis + holo sight + animated mag)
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
      // 2: Sniper Rifle (AWP-Hunter gold/slate chassis + long fluted barrel + optic scope)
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
      gunPart(0, 0.016, flashZ, 0.14, 0.032, 0.02, 1.0, 0.88, 0.38, true);
      gunPart(0, 0.016, flashZ, 0.032, 0.14, 0.02, 1.0, 0.72, 0.24, true);
    }
  }

  function renderWebGL() {
    if (!gl || !program) return;

    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.clearColor(0.08, 0.12, 0.20, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(program);

    const wep = WEAPONS[weaponIdx];
    const fovDeg = 78 + (wep.adsFov - 78) * adsAmount;
    const camX = player.x;
    const camY = player.y + player.eyeHeight;
    const camZ = player.z;

    mat4Perspective(projMat, (fovDeg * Math.PI) / 180, W / H, 0.08, 110.0);
    buildFPSView(viewMat, camX, camY, camZ, player.yaw, player.pitch, player.roll);
    mat4Multiply(vpMat, projMat, viewMat);

    gl.uniformMatrix4fv(loc.uVP, false, vpMat);
    gl.uniform3f(loc.uCamPos, camX, camY, camZ);
    gl.uniform1f(loc.uIsViewmodel, 0.0);

    // 1. Static 3D Arena (single fast VBO draw call!)
    bindInterleavedAttribs(arenaBuffer);
    gl.uniform1f(loc.uUseModel, 0.0);
    gl.uniform1f(loc.uMatOverride, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, arenaVertCount);

    // 2. Dynamic 3D Articulated Bots, Bolts, Tracers & Sparks
    bindInterleavedAttribs(cubeBuffer);
    gl.uniform1f(loc.uUseModel, 1.0);

    for (let i = 0; i < bots.length; i++) {
      drawArticulatedBot(bots[i]);
    }

    // Enemy tracer bolts
    for (let i = 0; i < enemyBolts.length; i++) {
      const eb = enemyBolts[i];
      draw3DBeam(
        eb.x - eb.vx * 0.024,
        eb.y - eb.vy * 0.024,
        eb.z - eb.vz * 0.024,
        eb.x + eb.vx * 0.012,
        eb.y + eb.vy * 0.012,
        eb.z + eb.vz * 0.012,
        0.065,
        1.0,
        0.24,
        0.30
      );
    }

    // Player bullet tracers
    for (let i = 0; i < tracers.length; i++) {
      const tr = tracers[i];
      draw3DBeam(tr.x1, tr.y1, tr.z1, tr.x2, tr.y2, tr.z2, 0.028, tr.r, tr.g, tr.b);
    }

    // 3D tumbling impact sparks
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const sc = 0.075 * (sp.life / sp.maxLife);
      drawCube(sp.x, sp.y, sp.z, sp.rot, sp.rot * 0.7, 0, sc, sc, sc, sp.r, sp.g, sp.b, true);
    }

    // 3. First-Person 3D Weapon Viewmodel
    drawFirstPersonWeapon();
  }

  // -------------------- 2D HUD Overlay Renderer --------------------
  function renderHUD() {
    hud.clearRect(0, 0, W, H);
    const wep = WEAPONS[weaponIdx];

    if (!gl) {
      drawOverlayCard(hud, W, H, {
        title: 'WebGL nicht verfügbar',
        subtitle: 'Hardwarebeschleunigung im Browser aktivieren',
        hint: '3D Engine benötigt WebGL',
      });
      return;
    }

    // Sniper Scope Overlay when ADS with Sniper
    if (wep.scopedOverlay && adsAmount > 0.78 && !gameOver) {
      const scopeR = H * 0.43;
      hud.save();
      hud.fillStyle = 'rgba(5, 7, 11, 0.92)';
      hud.beginPath();
      hud.rect(0, 0, W, H);
      hud.arc(W * 0.5, H * 0.5, scopeR, 0, Math.PI * 2, true);
      hud.fill();

      // Crisp mil-dot sniper reticle
      hud.strokeStyle = 'rgba(15, 23, 32, 0.92)';
      hud.lineWidth = 1.4;
      hud.beginPath();
      hud.moveTo(W * 0.5 - scopeR, H * 0.5);
      hud.lineTo(W * 0.5 + scopeR, H * 0.5);
      hud.moveTo(W * 0.5, H * 0.5 - scopeR);
      hud.lineTo(W * 0.5, H * 0.5 + scopeR);
      hud.stroke();

      for (let m = -4; m <= 4; m++) {
        if (m === 0) continue;
        const d = m * 36;
        hud.beginPath();
        hud.moveTo(W * 0.5 + d, H * 0.5 - 4);
        hud.lineTo(W * 0.5 + d, H * 0.5 + 4);
        hud.moveTo(W * 0.5 - 4, H * 0.5 + d);
        hud.lineTo(W * 0.5 + 4, H * 0.5 + d);
        hud.stroke();
      }

      hud.fillStyle = '#fb7185';
      hud.beginPath();
      hud.arc(W * 0.5, H * 0.5, 2.4, 0, Math.PI * 2);
      hud.fill();

      hud.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      hud.lineWidth = 2.2;
      hud.beginPath();
      hud.arc(W * 0.5, H * 0.5, scopeR, 0, Math.PI * 2);
      hud.stroke();
      hud.restore();
    }

    // Hurt red edge vignette
    if (player.hurtFlash > 0.01) {
      const vg = hud.createRadialGradient(W * 0.5, H * 0.5, H * 0.25, W * 0.5, H * 0.5, W * 0.65);
      vg.addColorStop(0, 'rgba(244, 63, 94, 0)');
      vg.addColorStop(1, `rgba(244, 63, 94, ${Math.min(0.55, player.hurtFlash * 0.55)})`);
      hud.fillStyle = vg;
      hud.fillRect(0, 0, W, H);
    }

    // 3D Projected Bot Health Bars & Floating Headshot / Damage Popups
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (b.hp >= b.maxHp) continue;
      const proj = projectWorldToHUD(b.x, b.y + 2.02, b.z);
      if (!proj || proj.w > 42) continue;
      const bw = Math.max(24, Math.min(54, 420 / proj.w));
      const bh = 4.5;
      hud.fillStyle = 'rgba(10, 14, 20, 0.78)';
      hud.fillRect(proj.x - bw * 0.5 - 1, proj.y - 1, bw + 2, bh + 2);
      hud.fillStyle = '#fb7185';
      hud.fillRect(proj.x - bw * 0.5, proj.y, bw * Math.max(0, b.hp / b.maxHp), bh);
    }

    hud.textAlign = 'center';
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      const proj = projectWorldToHUD(ft.wx, ft.wy, ft.wz);
      if (!proj) continue;
      hud.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      hud.font = `${ft.big ? '800 15px' : '700 13px'} ui-monospace, SFMono-Regular, Menlo, monospace`;
      hud.fillStyle = 'rgba(0, 0, 0, 0.7)';
      hud.fillText(ft.text, proj.x + 1, proj.y + 1);
      hud.fillStyle = ft.color;
      hud.fillText(ft.text, proj.x, proj.y);
    }
    hud.globalAlpha = 1;
    hud.textAlign = 'left';

    // Directional Damage Indicator Arcs around screen center
    for (let i = 0; i < damageArcs.length; i++) {
      const da = damageArcs[i];
      const worldAng = Math.atan2(da.srcX - player.x, -(da.srcZ - player.z));
      const rel = worldAng - player.yaw - Math.PI * 0.5;
      const alpha = (da.life / da.maxLife) * 0.85;
      hud.save();
      hud.translate(W * 0.5, H * 0.5);
      hud.strokeStyle = `rgba(248, 113, 113, ${alpha})`;
      hud.lineWidth = 6;
      hud.lineCap = 'round';
      hud.beginPath();
      hud.arc(0, 0, 82, rel - 0.34, rel + 0.34);
      hud.stroke();
      hud.restore();
    }

    // Dynamic Crosshair & Hitmarker X
    if (!(wep.scopedOverlay && adsAmount > 0.78) && !gameOver) {
      const cx = W * 0.5;
      const cy = H * 0.5;
      const moveSpd = Math.hypot(player.vx, player.vz);
      const gap =
        (wep.id === 'shotgun' ? 13 : 5) * (1 - adsAmount * 0.65) +
        dynamicSpread * 180 +
        moveSpd * 0.45 * (1 - adsAmount * 0.5);
      const len = wep.id === 'shotgun' ? 6 : 8;

      hud.strokeStyle = 'rgba(241, 245, 249, 0.92)';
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
      const cx = W * 0.5;
      const cy = H * 0.5;
      hud.strokeStyle = hitmarkerCrit ? '#fbbf24' : '#ffffff';
      hud.lineWidth = hitmarkerCrit ? 2.6 : 2.0;
      hud.beginPath();
      hud.moveTo(cx - 10, cy - 10); hud.lineTo(cx - 4, cy - 4);
      hud.moveTo(cx + 10, cy - 10); hud.lineTo(cx + 4, cy - 4);
      hud.moveTo(cx - 10, cy + 10); hud.lineTo(cx - 4, cy + 4);
      hud.moveTo(cx + 10, cy + 10); hud.lineTo(cx + 4, cy + 4);
      hud.stroke();
    }

    // Top HUD: Wave Progress, Remaining Bots & Score
    hud.fillStyle = 'rgba(11, 15, 23, 0.82)';
    hud.beginPath();
    hud.roundRect(14, 12, 236, 44, 9);
    hud.fill();
    hud.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    hud.lineWidth = 1;
    hud.stroke();

    hud.fillStyle = '#5eead4';
    hud.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    hud.fillText(`WAVE ${wave}`, 26, 31);
    hud.fillStyle = '#94a3b8';
    hud.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    hud.fillText(`KILLS ${waveKills}/${waveQuota} · HS ${headshots}`, 26, 47);

    hud.textAlign = 'right';
    hud.fillStyle = '#f1f5f9';
    hud.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    hud.fillText(`${score.toLocaleString('de-DE')}`, 238, 39);
    hud.textAlign = 'left';

    // Pointer lock status pill (top-right)
    hud.fillStyle = 'rgba(11, 15, 23, 0.78)';
    hud.beginPath();
    hud.roundRect(W - 216, 12, 202, 28, 8);
    hud.fill();
    hud.fillStyle = pointerLocked ? '#5eead4' : '#fbbf24';
    hud.font = '600 11px system-ui, -apple-system, sans-serif';
    hud.textAlign = 'center';
    hud.fillText(
      pointerLocked ? 'MAUS GESPERRT · ESC löst' : 'KLICK für 1:1 Maus-Aim',
      W - 115,
      30
    );
    hud.textAlign = 'left';

    // Wave / Killstreak Center Banners
    if (waveBannerTimer > 0) {
      hud.textAlign = 'center';
      hud.globalAlpha = Math.min(1, waveBannerTimer);
      hud.fillStyle = '#5eead4';
      hud.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      hud.fillText(`WAVE ${wave} GESTARTET`, W * 0.5, 84);
      hud.globalAlpha = 1;
      hud.textAlign = 'left';
    }
    if (streakBannerTimer > 0) {
      hud.textAlign = 'center';
      hud.globalAlpha = Math.min(1, streakBannerTimer);
      hud.fillStyle = '#fbbf24';
      hud.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
      hud.fillText(streakBanner, W * 0.5, 112);
      hud.globalAlpha = 1;
      hud.textAlign = 'left';
    }

    // Bottom-left Health Bar + Regen indicator
    hud.fillStyle = 'rgba(11, 15, 23, 0.84)';
    hud.beginPath();
    hud.roundRect(14, H - 62, 212, 48, 10);
    hud.fill();
    hud.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    hud.stroke();

    const hpVal = Math.ceil(player.hp);
    const hpColor = hpVal > 55 ? '#5eead4' : hpVal > 28 ? '#fbbf24' : '#fb7185';
    hud.fillStyle = '#94a3b8';
    hud.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    hud.fillText(
      player.sliding ? 'HP · SLIDE' : time - player.lastDamageTime >= 3.5 && hpVal < 100 ? 'HP · REGEN +' : 'HP',
      26,
      H - 42
    );
    hud.textAlign = 'right';
    hud.fillStyle = hpColor;
    hud.font = '800 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    hud.fillText(`${hpVal}`, 214, H - 41);
    hud.textAlign = 'left';

    hud.fillStyle = 'rgba(255, 255, 255, 0.1)';
    hud.beginPath();
    hud.roundRect(26, H - 30, 188, 8, 4);
    hud.fill();
    hud.fillStyle = hpColor;
    hud.beginPath();
    hud.roundRect(26, H - 30, Math.max(4, 188 * (player.hp / player.maxHp)), 8, 4);
    hud.fill();

    // Bottom-right Weapon Selector & Ammo Counter
    hud.fillStyle = 'rgba(11, 15, 23, 0.84)';
    hud.beginPath();
    hud.roundRect(W - 246, H - 72, 232, 58, 10);
    hud.fill();
    hud.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    hud.stroke();

    for (let i = 0; i < WEAPONS.length; i++) {
      const w = WEAPONS[i];
      const active = i === weaponIdx;
      const sx = W - 236 + i * 72;
      hud.fillStyle = active ? 'rgba(94, 234, 212, 0.16)' : 'rgba(255, 255, 255, 0.04)';
      hud.beginPath();
      hud.roundRect(sx, H - 64, 66, 18, 5);
      hud.fill();
      hud.fillStyle = active ? w.accent : '#64748b';
      hud.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      hud.fillText(`[${w.slot}] ${w.id.toUpperCase()}`, sx + 6, H - 51);
    }

    hud.fillStyle = '#e2e8f0';
    hud.font = '700 13px system-ui, -apple-system, sans-serif';
    hud.fillText(wep.name, W - 234, H - 24);

    hud.textAlign = 'right';
    if (reloading) {
      hud.fillStyle = '#fbbf24';
      hud.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      hud.fillText('RELOAD…', W - 24, H - 24);
    } else {
      hud.fillStyle = ammo[weaponIdx] <= Math.ceil(wep.magSize * 0.25) ? '#fb7185' : wep.accent;
      hud.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
      hud.fillText(`${ammo[weaponIdx]}/${wep.magSize}`, W - 24, H - 23);
    }
    hud.textAlign = 'left';

    if (gameOver) {
      const best = Math.max(score, Number(getBest?.() || 0));
      drawOverlayCard(hud, W, H, {
        title: 'ELIMINIERT!',
        subtitle: `Score ${score.toLocaleString('de-DE')} · Wave ${wave} · Kills ${totalKills} (${headshots} HS)`,
        hint: `Best ${best.toLocaleString('de-DE')} · Klick, Leertaste oder Enter für Neustart`,
        accent: '#5eead4',
      });
    }
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    renderWebGL();
    renderHUD();
    rafId = requestAnimationFrame(loop);
  }

  // -------------------- Input & Pointer Lock Listeners --------------------
  const onPointerLockChange = () => {
    pointerLocked = document.pointerLockElement === glCanvas;
    if (!pointerLocked) {
      mouseFire = false;
      mouseRightAds = false;
    }
  };

  const onMouseMove = (e) => {
    if (paused || gameOver) return;
    const sens = adsAmount > 0.65 && WEAPONS[weaponIdx].scopedOverlay ? 0.00085 : 0.0022;
    if (document.pointerLockElement === glCanvas) {
      player.yaw += (e.movementX || 0) * sens;
      player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - (e.movementY || 0) * sens));
    } else if (dragLook.active) {
      const dx = e.clientX - dragLook.lastX;
      const dy = e.clientY - dragLook.lastY;
      dragLook.lastX = e.clientX;
      dragLook.lastY = e.clientY;
      player.yaw += dx * sens * 1.6;
      player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - dy * sens * 1.6));
    }
  };

  const onMouseDown = (e) => {
    if (gameOver) {
      restart();
      return;
    }
    if (paused) return;

    if (e.button === 2) {
      e.preventDefault();
      mouseRightAds = true;
      return;
    }

    if (e.button === 0) {
      if (document.pointerLockElement !== glCanvas) {
        try {
          const req = glCanvas.requestPointerLock?.();
          if (req && typeof req.catch === 'function') req.catch(() => {});
        } catch {
          // fallback drag-look active
        }
        dragLook.active = true;
        dragLook.lastX = e.clientX;
        dragLook.lastY = e.clientY;
      }
      mouseFire = true;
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
    if (paused || gameOver) return;
    e.preventDefault();
    if (e.deltaY > 0) switchWeapon(weaponIdx + 1);
    else if (e.deltaY < 0) switchWeapon(weaponIdx - 1);
  };

  const onContextMenu = (e) => {
    e.preventDefault();
  };

  // Capture-phase keydown so pressing 'R' reloads weapon during gameplay instead of triggering global restart
  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (gameOver) {
      if (k === ' ' || k === 'enter' || k === 'r') {
        e.preventDefault();
        e.stopImmediatePropagation();
        restart();
      }
      return;
    }
    if (paused) return;

    if (k === 'r') {
      e.preventDefault();
      e.stopImmediatePropagation();
      startReload();
      return;
    }
    if (k === '1') { switchWeapon(0); return; }
    if (k === '2') { switchWeapon(1); return; }
    if (k === '3') { switchWeapon(2); return; }
    if (k === 'q') { switchWeapon(weaponIdx + 1); return; }

    if (
      k === 'w' || k === 'a' || k === 's' || k === 'd' ||
      k === ' ' || k === 'c' || k === 'shift' || k === 'e' ||
      k.startsWith('arrow')
    ) {
      e.preventDefault();
    }
    keys[k] = true;
  };

  const onKeyUp = (e) => {
    keys[e.key.toLowerCase()] = false;
  };

  document.addEventListener('pointerlockchange', onPointerLockChange);
  glCanvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  glCanvas.addEventListener('wheel', onWheel, { passive: false });
  glCanvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp);

  restart();
  rafId = requestAnimationFrame(loop);

  return {
    restart,
    setPaused: (v) => {
      paused = Boolean(v);
      if (paused) {
        keys = {};
        mouseFire = false;
        mouseRightAds = false;
        if (document.pointerLockElement === glCanvas) {
          document.exitPointerLock?.();
        }
      } else {
        lastTime = 0;
      }
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      if (document.pointerLockElement === glCanvas) {
        document.exitPointerLock?.();
      }
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      glCanvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      glCanvas.removeEventListener('wheel', onWheel);
      glCanvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      if (gl) {
        if (arenaBuffer) gl.deleteBuffer(arenaBuffer);
        if (cubeBuffer) gl.deleteBuffer(cubeBuffer);
        if (program) gl.deleteProgram(program);
      }
      wrapper.remove();
    },
  };
}
