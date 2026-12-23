// Wüstensprint: modelling helpers. Everything is "clay": soft shapes, vertex colours, one matte material.
import { THREE } from '../three-kit.js';

const mix = (a, b, k) => a + (b - a) * k;

let grain = null;
export function grainTexture() {
  if (grain) return grain;
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  let s = 7;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const v = rand();
    const speck = v > 0.965 ? 255 : v < 0.03 ? 40 : 120 + rand() * 36;
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = speck;
    data[i * 4 + 3] = 255;
  }
  grain = new THREE.DataTexture(data, n, n);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}
export function freeGrain() {
  grain?.dispose();
  grain = null;
}

/** Matte material with a fine speckle and a soft rim of light. local: speckle sticks to the moving object. */
export function clay({ rim = 0.18, speckle = 0.16, scale = 0.11, local = false, ...rest } = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  const map = grainTexture();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wsGrain = { value: map };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wsPos; varying vec3 wsNor;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 wsN = objectNormal;
        #if defined(USE_INSTANCING) && ${local ? 0 : 1}
          wsN = mat3(instanceMatrix) * wsN;
        #endif
        wsNor = ${local ? 'wsN' : 'mat3(modelMatrix) * wsN'};`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wsP = vec4(${local ? 'position' : 'transformed'}, 1.0);
        #if defined(USE_INSTANCING) && ${local ? 0 : 1}
          wsP = instanceMatrix * wsP;
        #endif
        wsPos = ${local ? 'wsP.xyz' : '(modelMatrix * wsP).xyz'};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wsPos; varying vec3 wsNor; uniform sampler2D wsGrain;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wsA = abs(normalize(wsNor)); wsA /= wsA.x + wsA.y + wsA.z;
        float wsG = texture2D(wsGrain, wsPos.zy * ${scale.toFixed(3)}).r * wsA.x
                  + texture2D(wsGrain, wsPos.xz * ${scale.toFixed(3)}).r * wsA.y
                  + texture2D(wsGrain, wsPos.xy * ${scale.toFixed(3)}).r * wsA.z;
        diffuseColor.rgb *= 1.0 + (wsG - 0.53) * ${speckle.toFixed(3)} * 2.0;`)
      .replace('#include <opaque_fragment>', `
        float wsR = 1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPosition)));
        outgoingLight += diffuseColor.rgb * wsR * wsR * wsR * ${rim.toFixed(3)} * (0.4 + max(0.0, normalize(wsNor).y));
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `wsp${rim}|${speckle}|${scale}|${local}`;
  return material;
}

const cache = new Map();
export function rgb(hex) {
  let c = cache.get(hex);
  if (!c) cache.set(hex, (c = new THREE.Color(hex).toArray()));
  return c;
}

/** Paints a geometry: hex or fn(x, y, z, nx, ny, nz) => hex | [r,g,b]. Drops uv and index so that shapes can be merged. */
export function paint(geometry, color) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let c = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : color;
    if (typeof c === 'string') c = rgb(c);
    out.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

export function merge(parts) {
  const g = THREE.mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return g;
}

/** Moves vertices with fn(v: Vector3) and recomputes smooth normals (before paint()). */
export function warp(geometry, fn) {
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Tube along points with a radius per point; closed round ends. */
export function tube(points, radii, { sides = 8, steps = points.length * 4, flat = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(steps, false);
  const pos = [];
  const index = [];
  const at = (t) => {
    const f = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(f));
    return mix(radii[i], radii[i + 1], f - i);
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = curve.getPoint(t);
    const r = at(t);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r * flat;
      const N = frames.normals[i];
      const B = frames.binormals[i];
      pos.push(c.x + N.x * u + B.x * v, c.y + N.y * u + B.y * v, c.z + N.z * u + B.z * v);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j;
    const b = i * sides + ((j + 1) % sides);
    index.push(a, a + sides, b, b, a + sides, b + sides);
  }
  for (const [ring, flip] of [[0, false], [steps, true]]) {
    const c = curve.getPoint(ring / steps);
    const m = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < sides; j++) {
      const a = ring * sides + j;
      const b = ring * sides + ((j + 1) % sides);
      if (flip) index.push(m, b, a);
      else index.push(m, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Frenet frames may turn the winding inside out
  const p0 = curve.getPoint(0.5);
  const mid = Math.floor(steps / 2) * sides;
  const n = g.attributes.normal;
  const p = g.attributes.position;
  if (n.getX(mid) * (p.getX(mid) - p0.x) + n.getY(mid) * (p.getY(mid) - p0.y) + n.getZ(mid) * (p.getZ(mid) - p0.z) < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  return g;
}

/* ---- Sculpting: rounded cones melted together, meshed with surface nets ---- */

function cone(q, x, y, z) {
  const s = q.s;
  const px = (x - q.a[0]) * s[0];
  const py = (y - q.a[1]) * s[1];
  const pz = (z - q.a[2]) * s[2];
  let t = 0;
  if (q.len > 0) {
    t = (px * q.d[0] + py * q.d[1] + pz * q.d[2]) / q.len;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
  }
  const dx = px - q.d[0] * t;
  const dy = py - q.d[1] * t;
  const dz = pz - q.d[2] * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (q.ra + (q.rb - q.ra) * t);
}

function prepare(list) {
  return list.map((q) => {
    const s = q.s || [1, 1, 1];
    const b = q.b || q.a;
    const d = [0, 1, 2].map((i) => (b[i] - q.a[i]) * s[i]);
    return { ...q, s, d, len: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, rb: q.rb ?? q.ra };
  });
}

/**
 * prims: [{ a, b?, ra, rb?, s? (axis scale), color, bone?, chain? }], links of a chain in a row; paints: the same shapes, colouring what lies inside.
 * Returns an indexed BufferGeometry, with skinIndex/skinWeight if the prims name bones.
 */
export function sculpt(prims, paints = [], { cell = 0.1, melt = 9 } = {}) {
  prims = prepare(prims);
  paints = prepare(paints);
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const q of prims) for (const [p, r] of [[q.a, q.ra], [q.b || q.a, q.rb]]) for (let i = 0; i < 3; i++) {
    lo[i] = Math.min(lo[i], p[i] - (r / q.s[i]) - cell * 3);
    hi[i] = Math.max(hi[i], p[i] + (r / q.s[i]) + cell * 3);
  }
  const field = (x, y, z) => {
    // Links of one chain meet edge to edge, chains melt into each other
    let sum = 0;
    let chain = null;
    let best = 9;
    for (const q of prims) {
      const d = cone(q, x, y, z);
      if (q.chain !== undefined && q.chain === chain) {
        if (d < best) best = d;
        continue;
      }
      if (best < 0.9) sum += Math.exp(-best * melt);
      chain = q.chain;
      best = d;
    }
    if (best < 0.9) sum += Math.exp(-best * melt);
    return sum > 0 ? -Math.log(sum) / melt : 1;
  };
  const [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1);
  const grid = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    grid[at(i, j, k)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const ids = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const index = [];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k);
    let mask = 0;
    for (let c = 0; c < 8; c++) if (grid[o + corner[c]] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let x = 0;
    let y = 0;
    let z = 0;
    let n = 0;
    for (const [a, b] of EDGES) {
      const va = grid[o + corner[a]];
      const vb = grid[o + corner[b]];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      x += mix(a & 1, b & 1, t);
      y += mix((a >> 1) & 1, (b >> 1) & 1, t);
      z += mix((a >> 2) & 1, (b >> 2) & 1, t);
      n += 1;
    }
    ids[o] = pos.length / 3;
    pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
  }
  const quad = (a, b, c, d, flip) => {
    if (flip) index.push(a, c, b, b, c, d);
    else index.push(a, b, c, b, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k);
    const inside = grid[o] < 0;
    if (inside !== grid[o + 1] < 0) quad(ids[o - nx - nx * ny], ids[o - nx * ny], ids[o - nx], ids[o], !inside);
    if (inside !== grid[o + nx] < 0) quad(ids[o - 1 - nx * ny], ids[o - 1], ids[o - nx * ny], ids[o], !inside);
    if (inside !== grid[o + nx * ny] < 0) quad(ids[o - 1 - nx], ids[o - nx], ids[o - 1], ids[o], !inside);
  }

  const count = pos.length / 3;
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const skinned = prims[0].bone !== undefined;
  const si = skinned ? new Uint16Array(count * 4) : null;
  const sw = skinned ? new Float32Array(count * 4) : null;
  const e = cell * 0.7;
  for (let v = 0; v < count; v++) {
    const x = pos[v * 3];
    const y = pos[v * 3 + 1];
    const z = pos[v * 3 + 2];
    const gx = field(x + e, y, z) - field(x - e, y, z);
    const gy = field(x, y + e, z) - field(x, y - e, z);
    const gz = field(x, y, z + e) - field(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    normal[v * 3] = gx / l;
    normal[v * 3 + 1] = gy / l;
    normal[v * 3 + 2] = gz / l;
    const near = prims.map((q) => [cone(q, x, y, z), q]).sort((m, n) => m[0] - n[0]);
    let c = rgb(near[0][1].color);
    for (const q of paints) {
      const d = cone(q, x, y, z);
      if (d < 0.05) c = c.map((o, i) => mix(o, rgb(q.color)[i], Math.min(1, (0.05 - d) / 0.1)));
    }
    color.set(c, v * 3);
    if (skinned) {
      const w = new Map();
      for (const [d, q] of near) w.set(q.bone, Math.max(w.get(q.bone) || 0, Math.exp(-(d - near[0][0]) * 7)));
      const top = [...w].sort((m, n) => n[1] - m[1]).slice(0, 4);
      const sum = top.reduce((m, [, u]) => m + u, 0);
      top.forEach(([bone, u], i) => {
        si[v * 4 + i] = bone;
        sw[v * 4 + i] = u / sum;
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  if (skinned) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  g.setIndex(index);
  return g;
}
