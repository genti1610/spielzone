// Small WebGL2 path tracer for the cover dioramas. Input: a THREE scene graph whose meshes carry the plain
// material objects from kit.js. Real global illumination, area lights, glass, thin-lens depth of field.
import { THREE } from '/js/games/three-kit.js';

const TW = 2048;
const lin = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

/* ---- Scene graph -> triangles ---- */
function flatten(root) {
  root.updateMatrixWorld(true);
  const mats = [];
  const matIndex = new Map();
  const id = (m) => { if (!matIndex.has(m)) { matIndex.set(m, mats.length); mats.push(m); } return matIndex.get(m); };
  let n = 0;
  const list = [];
  root.traverse((o) => { if (o.isMesh && o.visible) { list.push(o); n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), loc = new Float32Array(n * 9), uvs = new Float32Array(n * 6), mat = new Uint16Array(n);
  let t = 0;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), sc = new THREE.Vector3();
  for (const o of list) {
    const g = o.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
    const count = I ? I.count : P.count;
    nm.getNormalMatrix(o.matrixWorld); o.getWorldScale(sc);
    const seed = o.userData.seed ?? 0;
    const multi = Array.isArray(o.material);
    const flip = o.matrixWorld.determinant() < 0;
    const start = t;
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const kk = flip ? 2 - k : k;
        const j = I ? I.getX(i + kk) : i + kk;
        v.fromBufferAttribute(P, j);
        loc.set([v.x * Math.abs(sc.x) + seed * 3.7, v.y * Math.abs(sc.y) + seed * 1.3, v.z * Math.abs(sc.z) + seed * 2.1], t * 9 + k * 3);
        v.applyMatrix4(o.matrixWorld); pos.set([v.x, v.y, v.z], t * 9 + k * 3);
        v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], t * 9 + k * 3);
        if (U) uvs.set([U.getX(j), U.getY(j)], t * 6 + k * 2);
      }
      mat[t++] = multi ? 0 : id(o.material);
    }
    if (multi) for (const gr of g.groups) for (let i = gr.start / 3; i < (gr.start + gr.count) / 3; i++) mat[start + i] = id(o.material[gr.materialIndex]);
  }
  return { n, pos, nor, loc, uvs, mat, mats };
}

/* ---- Binned SAH BVH, children stored next to each other ---- */
function buildBVH({ n, pos }) {
  const bmin = new Float32Array(n * 3), bmax = new Float32Array(n * 3), cen = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) {
    const x = pos[i * 9 + a], y = pos[i * 9 + 3 + a], z = pos[i * 9 + 6 + a];
    bmin[i * 3 + a] = Math.min(x, y, z); bmax[i * 3 + a] = Math.max(x, y, z); cen[i * 3 + a] = (bmin[i * 3 + a] + bmax[i * 3 + a]) / 2;
  }
  const idx = new Uint32Array(n).map((_, i) => i);
  const nodes = new Float32Array(n * 2 * 8 + 16);
  let used = 1, maxDepth = 0;
  const B = 14;
  const stack = [[0, 0, n, 0]];
  const area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const empty = () => [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
  const grow = (b, i) => { for (let a = 0; a < 3; a++) { if (bmin[i * 3 + a] < b[a]) b[a] = bmin[i * 3 + a]; if (bmax[i * 3 + a] > b[a + 3]) b[a + 3] = bmax[i * 3 + a]; } };
  const join = (b, c) => { for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], c[a]); b[a + 3] = Math.max(b[a + 3], c[a + 3]); } };
  while (stack.length) {
    const [node, from, to, depth] = stack.pop();
    maxDepth = Math.max(maxDepth, depth);
    const box = empty(), cb = empty();
    for (let i = from; i < to; i++) { const k = idx[i]; grow(box, k); for (let a = 0; a < 3; a++) { const c = cen[k * 3 + a]; if (c < cb[a]) cb[a] = c; if (c > cb[a + 3]) cb[a + 3] = c; } }
    const o = node * 8;
    for (let a = 0; a < 3; a++) { nodes[o + a] = box[a]; nodes[o + 4 + a] = box[a + 3]; }
    const cnt = to - from;
    let best = cnt * area(box), axis = -1, split = 0;
    if (cnt > 2 && depth < 44) for (let a = 0; a < 3; a++) {
      const lo = cb[a], ext = cb[a + 3] - lo; if (ext < 1e-9) continue;
      const bb = Array.from({ length: B }, empty), bc = new Array(B).fill(0);
      for (let i = from; i < to; i++) { const k = idx[i]; const b = Math.min(B - 1, ((cen[k * 3 + a] - lo) / ext * B) | 0); bc[b]++; grow(bb[b], k); }
      const la = [], ln = []; let acc = empty(), c = 0;
      for (let b = 0; b < B - 1; b++) { join(acc, bb[b]); c += bc[b]; la[b] = area(acc); ln[b] = c; }
      acc = empty(); c = 0;
      for (let b = B - 1; b > 0; b--) { join(acc, bb[b]); c += bc[b]; const cost = la[b - 1] * ln[b - 1] + area(acc) * c + area(box) * 0.8; if (ln[b - 1] && c && cost < best) { best = cost; axis = a; split = lo + ext * b / B; } }
    }
    if (axis < 0 && cnt > 8 && depth < 44) { // force a median split
      axis = [0, 1, 2].reduce((m, a) => (cb[a + 3] - cb[a] > cb[m + 3] - cb[m] ? a : m), 0); split = null;
    }
    if (axis < 0) { nodes[o + 3] = from; nodes[o + 7] = cnt; continue; }
    let mid;
    if (split === null) { idx.subarray(from, to).sort((p, q) => cen[p * 3 + axis] - cen[q * 3 + axis]); mid = (from + to) >> 1; }
    else {
      let i = from, j = to - 1; const lo = cb[axis], ext = cb[axis + 3] - lo; const sb = Math.round((split - lo) / ext * B);
      while (i <= j) { const b = Math.min(B - 1, ((cen[idx[i] * 3 + axis] - lo) / ext * B) | 0); if (b < sb) i++; else { const x = idx[i]; idx[i] = idx[j]; idx[j] = x; j--; } }
      mid = i; if (mid === from || mid === to) mid = (from + to) >> 1;
    }
    const left = used; used += 2;
    nodes[o + 3] = left; nodes[o + 7] = 0;
    stack.push([left, from, mid, depth + 1], [left + 1, mid, to, depth + 1]);
  }
  return { nodes: nodes.subarray(0, used * 8), idx, maxDepth };
}

const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
uniform sampler2D uNodes, uTri, uAttr, uMat, uPrev; uniform sampler2DArray uTex;
uniform vec2 uRes; uniform int uFrame;
uniform vec3 uCam, uR, uU, uF; uniform float uTan, uFocus, uLens;
uniform vec3 uDomeTop, uDomeSide, uDomeLow, uKeyDir, uKeyU, uKeyV, uKeyCol, uRimDir, uRimU, uRimV, uRimCol; uniform vec2 uKeySize, uRimSize;
uniform vec3 uBack; uniform vec2 uFlash;
out vec4 outColor;
uint seed;
uint pcg(){ seed = seed*747796405u + 2891336453u; uint w = ((seed>>((seed>>28)+4u))^seed)*277803737u; return (w>>22)^w; }
float rnd(){ return float(pcg()>>8)/16777216.0; }
vec4 fetch(sampler2D s, int i){ return texelFetch(s, ivec2(i & ${TW - 1}, i >> 11), 0); }
struct Hit { float t; int tri; vec2 b; };
bool trace(vec3 ro, vec3 rd, float tmax, out Hit h){
  h.t = tmax; h.tri = -1;
  vec3 inv = 1.0/(rd + vec3(equal(rd, vec3(0)))*1e-9);
  int stack[48]; int sp = 0; int node = 0;
  for (int it = 0; it < 3000; it++) {
    vec4 a = fetch(uNodes, node*2), b = fetch(uNodes, node*2+1);
    bool pop = true;
    int cnt = int(b.w), first = int(a.w);
    if (cnt > 0) {
      for (int i = first; i < first+cnt; i++) {
        vec4 p0 = fetch(uTri, i*3); vec3 e1 = fetch(uTri, i*3+1).xyz, e2 = fetch(uTri, i*3+2).xyz;
        vec3 pv = cross(rd, e2); float det = dot(e1, pv);
        if (abs(det) < 1e-12) continue;
        float id = 1.0/det; vec3 tv = ro - p0.xyz; float u = dot(tv, pv)*id; if (u < 0.0 || u > 1.0) continue;
        vec3 qv = cross(tv, e1); float v = dot(rd, qv)*id; if (v < 0.0 || u+v > 1.0) continue;
        float t = dot(e2, qv)*id; if (t > 1e-4 && t < h.t) { h.t = t; h.tri = i; h.b = vec2(u, v); }
      }
    } else {
      vec4 la = fetch(uNodes, first*2), lb = fetch(uNodes, first*2+1), ra = fetch(uNodes, first*2+2), rb = fetch(uNodes, first*2+3);
      vec3 t0 = (la.xyz-ro)*inv, t1 = (lb.xyz-ro)*inv; vec3 mn = min(t0,t1), mx = max(t0,t1);
      float ln = max(max(mn.x,mn.y),max(mn.z,0.0)), lf = min(min(mx.x,mx.y),min(mx.z,h.t));
      t0 = (ra.xyz-ro)*inv; t1 = (rb.xyz-ro)*inv; mn = min(t0,t1); mx = max(t0,t1);
      float rn = max(max(mn.x,mn.y),max(mn.z,0.0)), rf = min(min(mx.x,mx.y),min(mx.z,h.t));
      bool L = ln <= lf, R = rn <= rf;
      if (L && R) { bool lf1 = ln < rn; stack[sp++] = lf1 ? first+1 : first; node = lf1 ? first : first+1; pop = false; }
      else if (L) { node = first; pop = false; } else if (R) { node = first+1; pop = false; }
    }
    if (pop) { if (sp == 0) break; node = stack[--sp]; }
  }
  return h.tri >= 0;
}
/* procedural surface detail */
float h31(vec3 p){ uvec3 q = uvec3(ivec3(p)+ivec3(32768)); uint n = q.x*1597334673u ^ q.y*3812015801u ^ q.z*2798796415u; n = (n^(n>>15))*2246822519u; n ^= n>>13; return float(n>>8)/16777216.0; }
float noise(vec3 p){ vec3 i = floor(p), f = p-i; f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.03+7.1)*.25+noise(p*4.1+3.7)*.125+noise(p*8.3+1.9)*.0625; }
vec3 grainAxis(vec3 p, float ax){ return ax < 0.5 ? p.yzx : ax < 1.5 ? p.xzy : p; } // result.z runs along the grain
float ringAt(vec3 q){ vec2 c = q.xy + vec2(1.7,-2.3) + 0.22*vec2(noise(q*vec3(.7,.7,.25)), noise(q*vec3(.7,.7,.25)+9.0)); float r = length(c)*4.2 + noise(vec3(q.xy*1.6, q.z*.35))*.9; float s = fract(r); return smoothstep(0.0,.75,s)*(1.0-smoothstep(.86,1.0,s)); }
float height(int kind, vec3 p, float ax){
  if (kind == 1) { vec3 q = grainAxis(p, ax); return noise(vec3(q.xy*46.0, q.z*2.2))*.0035 + ringAt(q)*.0022; }
  if (kind == 2) { float lump = fbm(p*2.6)*.05; float pr = smoothstep(.5,.72,noise(p*1.7+4.0)); vec3 c = p + .25*vec3(noise(p*2.0),noise(p*2.0+5.0),noise(p*2.0+11.0)); float ridges = sin(length(fract(c*.7)-.5)*150.0)*.00115*pr; return lump + ridges + noise(p*34.0)*.0022; }
  if (kind == 3) return noise(p*70.0)*.010 + noise(p*28.0)*.012 + fbm(p*5.0)*.02;
  if (kind == 4) return noise(p*42.0)*.0016 + noise(p*90.0)*.0010;
  if (kind == 5) { vec3 q = grainAxis(p, ax); return noise(vec3(q.xy*30.0, q.z*1.8))*.0013 + fbm(p*3.0)*.006; }
  if (kind == 6) return noise(p*60.0)*.006 + fbm(p*6.0)*.05;
  if (kind == 7) return fbm(p*2.2)*.028;
  return 0.0;
}
vec3 domeLight(vec3 d){ return d.y > 0.0 ? mix(uDomeSide, uDomeTop, pow(d.y,.7)) : mix(uDomeSide, uDomeLow, min(1.0,-d.y*2.5)); }
vec3 boxLight(vec3 d, vec3 k, vec3 u, vec3 v, vec2 s, vec3 col){ float c = dot(d,k); if (c <= 0.0) return vec3(0); vec2 q = abs(vec2(dot(d,u),dot(d,v))/c)/s; float e = length(max(q-vec2(.8),0.0))/.2; return e < 1.0 ? col : vec3(0); }
vec3 onb(vec3 n, vec3 l){ float s = n.z >= 0.0 ? 1.0 : -1.0; float a = -1.0/(s+n.z), b = n.x*n.y*a; return normalize(vec3(1.0+s*n.x*n.x*a, s*b, -s*n.x)*l.x + vec3(b, s+n.y*n.y*a, -n.y)*l.y + n*l.z); }
vec3 cosDir(vec3 n){ float r = sqrt(rnd()), a = 6.2831853*rnd(); return onb(n, vec3(r*cos(a), r*sin(a), sqrt(max(0.0,1.0-r*r)))); }
vec3 ggx(vec3 n, float rough){ float a = rough*rough; float u = rnd(), p = 6.2831853*rnd(); float c = sqrt((1.0-u)/(1.0+(a*a-1.0)*u)), s = sqrt(max(0.0,1.0-c*c)); return onb(n, vec3(s*cos(p), s*sin(p), c)); }
vec3 beer(vec3 tint, float dens, float t){ return exp(log(max(tint, vec3(.004)))*dens*t); }
// light that reaches p along d; glass tints instead of blocking
vec3 visible(vec3 p, vec3 d){ vec3 w = vec3(1); for (int i = 0; i < 6; i++) { Hit h; if (!trace(p, d, 200.0, h)) return w; int m = int(fetch(uTri, h.tri*3).w)*6; vec4 m1 = fetch(uMat, m+1); if (m1.w < .05) return vec3(0); vec3 c = fetch(uMat, m).rgb; w *= mix(vec3(1), pow(c, vec3(.55)), .75)*.9*m1.w; p += d*(h.t+2e-4); } return vec3(0); }
vec3 radiance(vec3 ro, vec3 rd){
  vec3 L = vec3(0), T = vec3(1); bool spec = true; int depth = 0;
  for (int b = 0; b < 14; b++) {
    Hit h;
    if (!trace(ro, rd, 400.0, h)) {
      vec3 e = domeLight(rd); if (b == 0) e = uBack;
      else if (spec) e += boxLight(rd,uKeyDir,uKeyU,uKeyV,uKeySize,uKeyCol*.55) + boxLight(rd,uRimDir,uRimU,uRimV,uRimSize,uRimCol*.55);
      vec3 c = T*e; L += b == 0 ? c : min(c, vec3(5.0)); break;
    }
    vec4 t0 = fetch(uTri, h.tri*3); vec3 e1 = fetch(uTri, h.tri*3+1).xyz, e2 = fetch(uTri, h.tri*3+2).xyz;
    vec4 a0 = fetch(uAttr,h.tri*6), a1 = fetch(uAttr,h.tri*6+1), a2 = fetch(uAttr,h.tri*6+2), a3 = fetch(uAttr,h.tri*6+3), a4 = fetch(uAttr,h.tri*6+4), a5 = fetch(uAttr,h.tri*6+5);
    float w0 = 1.0-h.b.x-h.b.y;
    vec3 ng = normalize(cross(e1,e2)); vec3 n = normalize(a0.xyz*w0 + a1.xyz*h.b.x + a2.xyz*h.b.y);
    vec2 uv = vec2(a0.w,a1.w)*w0 + vec2(a2.w,a3.w)*h.b.x + vec2(a4.w,a5.w)*h.b.y;
    vec3 lp = a3.xyz*w0 + a4.xyz*h.b.x + a5.xyz*h.b.y;
    if (dot(ng,n) < 0.0) ng = -ng;
    bool inside = dot(rd, ng) > 0.0;
    int mi = int(t0.w)*6; vec4 m0 = fetch(uMat,mi), m1 = fetch(uMat,mi+1), m2 = fetch(uMat,mi+2), m3 = fetch(uMat,mi+3), m4 = fetch(uMat,mi+4), m5 = fetch(uMat,mi+5);
    vec3 pos = ro + rd*h.t; vec3 col = m0.rgb; float rough = m0.a, coat = m1.x, coatR = m1.y; int kind = int(m3.x+.5);
    if (m1.w > 0.0 && inside) T *= beer(col, m5.x, h.t);
    if (m4.z >= 0.0) { vec4 tx = texture(uTex, vec3(uv*m5.yz, m4.z)); tx.rgb = pow(tx.rgb, vec3(2.2)); col = mix(col, tx.rgb, tx.a); }
    vec3 q = lp*m4.x;
    if (kind == 1) { vec3 g = grainAxis(q, m4.w); float r = ringAt(g); float fib = noise(vec3(g.xy*34.0, g.z*1.3)); float big = fbm(vec3(g.xy*1.2, g.z*.3)); col = mix(col, m3.yzw, clamp(r*.55 + (fib-.5)*.45 + (big-.45)*.5, 0.0, 1.0)); col *= 1.0-.35*smoothstep(.80,.95,noise(vec3(g.xy*60.0,g.z*3.0))); }
    else if (kind == 2) col *= .93 + .14*fbm(q*3.0) + .03*noise(q*40.0);
    else if (kind == 3) { float f = noise(q*55.0)*.5+noise(q*23.0)*.5; col *= .72+.56*f; float gr = pow(1.0-abs(dot(rd,n)),3.0); col = mix(col, min(col*1.7+.05,vec3(1)), gr*.7); }
    else if (kind == 4) { col *= .95+.08*noise(q*30.0); float fl = noise(q*vec3(19.0,23.0,21.0)); col = mix(col, m3.yzw, smoothstep(.80,.9,fl)*.35); }
    else if (kind == 5) col *= .97+.05*fbm(q*4.0);
    else if (kind == 6) { float g = noise(q*48.0); col = mix(col, m3.yzw, smoothstep(.55,.9,g)*.6); col *= .9+.2*noise(q*85.0); }
    if (kind > 0 && m4.y > 0.0) {
      vec3 l1 = a4.xyz-a3.xyz, l2 = a5.xyz-a3.xyz; float s1 = length(e1), s2 = length(e2); vec3 Pu = e1/s1, Pv = e2/s2; float ep = .004/m4.x;
      float h0 = height(kind,q,m4.w), hu = height(kind,q+l1/s1*ep*m4.x,m4.w), hv = height(kind,q+l2/s2*ep*m4.x,m4.w);
      vec3 nf = normalize(cross(Pu,Pv)); float dd = dot(nf, cross(Pu,Pv));
      if (dd > .02) { vec3 g = (cross(Pv,nf)*(hu-h0) + cross(nf,Pu)*(hv-h0))/(ep*dd)*m4.y/m4.x; float gl = length(g); g *= min(1.0, .8/max(gl,1e-5)); n = normalize(n - g); }
    }
    vec3 N = inside ? -n : n, Ng = inside ? -ng : ng;
    if (dot(N,-rd) < .02) N = normalize(N + Ng*(.04-dot(N,-rd)));
    if (m2.r+m2.g+m2.b > 0.0) L += min(T*m2.rgb*(b==0? 1.0 : m5.w), vec3(12.0));
    // glass / jelly
    if (m1.w > 0.0 && rnd() < m1.w) {
      float eta = inside ? m2.a : 1.0/m2.a; vec3 hn = rough > .02 ? ggx(N, rough) : N; float c = clamp(dot(-rd,hn),0.0,1.0);
      float r0 = (1.0-eta)/(1.0+eta); r0 *= r0; float k = 1.0-eta*eta*(1.0-c*c); float F = k < 0.0 ? 1.0 : r0+(1.0-r0)*pow(1.0-(inside? sqrt(max(k,0.0)) : c),5.0);
      if (rnd() < F) { rd = reflect(rd,hn); if (dot(rd,Ng) < 0.0) rd = reflect(rd,Ng); ro = pos+Ng*2e-4; }
      else { rd = normalize(refract(rd,hn,eta)); ro = pos-Ng*2e-4; }
      spec = true; continue;
    }
    if (inside && m1.w > 0.0) { // diffuse scatter inside jelly
      rd = cosDir(-ng); ro = pos; T *= mix(vec3(1),col,.5); spec = true; if (++depth > 6) break; continue; }
    ro = pos + Ng*2e-4;
    float nv = clamp(dot(N,-rd),0.0,1.0);
    if (m1.z > .5) { vec3 hn = ggx(N, rough); vec3 nd = reflect(rd,hn); if (dot(nd,Ng) <= 0.0) nd = reflect(rd,N); if (dot(nd,Ng) <= 0.0) break; T *= col+(1.0-col)*pow(1.0-nv,5.0); rd = nd; spec = true; if (++depth > 6) break; continue; }
    float F = coat*(.04+.96*pow(1.0-nv,5.0)*(1.0-coatR*.7)); float ps = coat > 0.0 ? clamp(F*2.0,.12,.9) : 0.0;
    if (rnd() < ps) { vec3 hn = ggx(N, coatR); vec3 nd = reflect(rd,hn); if (dot(nd,Ng) <= 0.0) break; T *= F/ps; rd = nd; spec = true; }
    else {
      T *= col*(1.0-F)/(1.0-ps);
      float pk = uFlash.x; bool key = rnd() < pk; float x = rnd()*2.0-1.0, y = rnd()*2.0-1.0; vec2 s = key ? uKeySize : uRimSize;
      vec3 l = key ? uKeyDir+uKeyU*x*s.x+uKeyV*y*s.y : uRimDir+uRimU*x*s.x+uRimV*y*s.y; float d2 = dot(l,l); l /= sqrt(d2); float c = dot(N,l);
      if (c > 0.0 && dot(Ng,l) > 0.0) { vec3 vis = visible(ro,l); vec3 e = (key ? uKeyCol/pk : uRimCol/(1.0-pk))*c*4.0*s.x*s.y/(d2*sqrt(d2))/3.14159265; vec3 cc = T*vis*e; L += b == 0 ? cc : min(cc, vec3(4.0)); }
      rd = cosDir(N); if (dot(rd,Ng) <= 0.0) rd = reflect(rd, Ng); spec = false;
    }
    if (++depth > 6) break;
    if (depth > 2) { float p = clamp(max(T.r,max(T.g,T.b)),.05,.95); if (rnd() > p) break; T /= p; }
  }
  return L;
}
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); seed = uint(px.x)*1973u ^ uint(px.y)*9277u*65537u ^ uint(uFrame)*26699u*4099u; pcg(); seed ^= uint(px.y*4099+px.x); pcg();
  float r1 = rnd()*2.0, r2 = rnd()*2.0; vec2 j = vec2(r1<1.0? sqrt(r1)-1.0 : 1.0-sqrt(2.0-r1), r2<1.0? sqrt(r2)-1.0 : 1.0-sqrt(2.0-r2));
  vec2 p = ((gl_FragCoord.xy + j)/uRes*2.0-1.0)*vec2(uRes.x/uRes.y,1.0)*uTan;
  vec3 d = uF + uR*p.x + uU*p.y; vec3 f = uCam + d*uFocus; float a = 6.2831853*rnd(), r = sqrt(rnd())*uLens; vec3 o = uCam + (uR*cos(a)+uU*sin(a))*r;
  vec3 c = radiance(o, normalize(f-o)); if (any(isnan(c)) || any(isinf(c))) c = vec3(0);
  outColor = texelFetch(uPrev, px, 0) + vec4(c, 1.0);
}`;

const TONE = `#version 300 es
precision highp float; uniform highp sampler2D uPrev; uniform float uExp, uSat; uniform vec2 uRes; uniform float uVig; out vec4 o;
void main(){ vec4 s = texelFetch(uPrev, ivec2(gl_FragCoord.xy), 0); vec3 c = s.rgb/s.a*uExp;
  vec2 q = gl_FragCoord.xy/uRes-.5; c *= 1.0-uVig*smoothstep(.25,.95,length(q)*1.2);
  float l = dot(c, vec3(.2126,.7152,.0722)); c = max(mix(vec3(l), c, uSat), 0.0);
  // Khronos PBR neutral: keeps painted colours true, only rolls off highlights
  float x = min(c.r,min(c.g,c.b)); float off = x < .08 ? x-6.25*x*x : .04; c -= off; float pk = max(c.r,max(c.g,c.b)); float st = .7;
  if (pk >= st) { float d = 1.0-st; float np = 1.0-d*d/(pk+d-st); c *= np/pk; float g = 1.0-1.0/(.05*(pk-np)+1.0); c = mix(c, vec3(np), g); }
  o = vec4(mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)),vec3(1.0/2.4))-.055, step(.0031308,c)), 1); }`;
const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0,0,1); }`;

export async function render(root, view, { width = 1600, height = 1200, samples = 200, bands = 2 } = {}) {
  const T0 = performance.now();
  const flat = flatten(root);
  const { nodes, idx, maxDepth } = buildBVH(flat);
  const T1 = performance.now();
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; document.body.append(canvas);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, powerPreference: 'high-performance', antialias: false });
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets');
  const prog = (fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    return p;
  };
  const dataTex = (arr) => { const h = Math.max(1, Math.ceil(arr.length / 4 / TW)); const full = new Float32Array(TW * h * 4); full.set(arr); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TW, h, 0, gl.RGBA, gl.FLOAT, full); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
  const { n, pos, nor, loc, uvs, mat, mats } = flat;
  const tri = new Float32Array(n * 12), att = new Float32Array(n * 24);
  for (let i = 0; i < n; i++) {
    const s = idx[i], P = s * 9;
    tri.set([pos[P], pos[P + 1], pos[P + 2], mat[s], pos[P + 3] - pos[P], pos[P + 4] - pos[P + 1], pos[P + 5] - pos[P + 2], 0, pos[P + 6] - pos[P], pos[P + 7] - pos[P + 1], pos[P + 8] - pos[P + 2], 0], i * 12);
    for (let k = 0; k < 3; k++) { att.set(nor.subarray(P + k * 3, P + k * 3 + 3), i * 24 + k * 4); att[i * 24 + k * 4 + 3] = uvs[s * 6 + k]; att.set(loc.subarray(P + k * 3, P + k * 3 + 3), i * 24 + 12 + k * 4); att[i * 24 + 12 + k * 4 + 3] = uvs[s * 6 + 3 + k]; }
  }
  const layers = []; const M = new Float32Array(mats.length * 24);
  mats.forEach((m, i) => {
    let layer = -1; if (m.map) { layer = layers.indexOf(m.map); if (layer < 0) layer = layers.push(m.map) - 1; }
    M.set([...lin(m.color ?? '#fff'), m.rough ?? 0.6, m.coat ?? 0, m.coatRough ?? 0.2, m.metal ?? 0, m.trans ?? 0, ...lin(m.glow ?? '#000').map((x) => x * (m.glowPower ?? 1)), m.ior ?? 1.45,
      m.kind ?? 0, ...lin(m.color2 ?? '#fff'), m.scale ?? 1, m.bump ?? 1, layer, m.axis ?? 1, m.density ?? 1, ...(m.repeat ?? [1, 1]), m.glowCast ?? 1], i * 24);
  });
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); const LS = 1024;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, LS, LS, Math.max(1, layers.length));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  layers.forEach((c, i) => { const k = document.createElement('canvas'); k.width = k.height = LS; k.getContext('2d').drawImage(c, 0, 0, LS, LS); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, LS, LS, 1, gl.RGBA, gl.UNSIGNED_BYTE, k); });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const texs = [dataTex(nodes), dataTex(tri), dataTex(att), dataTex(M)];
  const targets = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; });
  const P = prog(FRAG); gl.useProgram(P);
  const U = (k) => gl.getUniformLocation(P, k); const u3 = (k, v) => gl.uniform3f(U(k), ...(v.isVector3 ? v.toArray() : v));
  ['uNodes', 'uTri', 'uAttr', 'uMat'].forEach((k, i) => { gl.uniform1i(U(k), i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[i]); });
  gl.uniform1i(U('uPrev'), 4); gl.uniform1i(U('uTex'), 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  // camera
  const at = new THREE.Vector3(...view.at), eye = new THREE.Vector3(...view.eye);
  const F = at.clone().sub(eye).normalize(), R = F.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), Up = R.clone().cross(F);
  const roll = view.roll ?? 0; const R2 = R.clone().multiplyScalar(Math.cos(roll)).addScaledVector(Up, Math.sin(roll)), U2 = R2.clone().cross(F);
  gl.uniform2f(U('uRes'), width, height); u3('uCam', eye); u3('uR', R2); u3('uU', U2); u3('uF', F);
  gl.uniform1f(U('uTan'), Math.tan((view.fov ?? 30) * Math.PI / 360));
  const fp = view.focus ? new THREE.Vector3(...view.focus) : at; gl.uniform1f(U('uFocus'), fp.clone().sub(eye).dot(F)); gl.uniform1f(U('uLens'), view.lens ?? 0.06);
  // studio: one big warm softbox, one cool strip from behind, soft dome
  const box = (name, dir, size, col, pow) => { const k = new THREE.Vector3(...dir).normalize(); const u = new THREE.Vector3(0, 1, 0).cross(k).normalize(), v = k.clone().cross(u); u3(`u${name}Dir`, k); u3(`u${name}U`, u); u3(`u${name}V`, v); gl.uniform2f(U(`u${name}Size`), ...size); const area = 4 * size[0] * size[1]; const rad = lin(col).map((x) => x * pow * Math.PI / area); u3(`u${name}Col`, rad); };
  const L = { key: 1.55, keyDir: [-0.75, 1.15, 0.7], keySize: [0.36, 0.36], keyColor: '#fff0dc', rim: 0.45, rimDir: [1.1, 0.65, -0.55], rimSize: [0.22, 0.5], rimColor: '#dfe9ff', dome: 0.62, domeColor: '#f3f4ff', ...view.light };
  box('Key', L.keyDir, L.keySize, L.keyColor, L.key); box('Rim', L.rimDir, L.rimSize, L.rimColor, L.rim);
  const dc = lin(L.domeColor); u3('uDomeTop', dc.map((x) => x * L.dome * 1.25)); u3('uDomeSide', dc.map((x) => x * L.dome * 0.85)); u3('uDomeLow', dc.map((x) => x * L.dome * 0.45));
  gl.uniform2f(U('uFlash'), 0.72, 0); u3('uBack', lin(view.back ?? '#888'));
  gl.viewport(0, 0, width, height); gl.enable(gl.SCISSOR_TEST);
  const one = new Float32Array(4); const T2 = performance.now(); let T3 = T2;
  for (let s = 0; s < samples; s++) {
    const [a, b] = s & 1 ? [targets[1], targets[0]] : targets;
    gl.uniform1i(U('uFrame'), s); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f);
    for (let k = 0; k < bands; k++) { const y0 = Math.floor(height * k / bands), y1 = Math.floor(height * (k + 1) / bands); gl.scissor(0, y0, width, y1 - y0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, y0, 1, 1, gl.RGBA, gl.FLOAT, one); }
    if (s === 0) T3 = performance.now();
    if (s % 8 === 0) await new Promise((r) => setTimeout(r));
  }
  const err = gl.getError();
  gl.disable(gl.SCISSOR_TEST);
  const Q = prog(TONE); gl.useProgram(Q); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets[samples & 1].t);
  gl.uniform1i(gl.getUniformLocation(Q, 'uPrev'), 0); gl.uniform1f(gl.getUniformLocation(Q, 'uExp'), view.exposure ?? 0.92); gl.uniform1f(gl.getUniformLocation(Q, 'uSat'), view.saturation ?? 0.97); gl.uniform2f(gl.getUniformLocation(Q, 'uRes'), width, height); gl.uniform1f(gl.getUniformLocation(Q, 'uVig'), view.vignette ?? 0.22);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const url = canvas.toDataURL('image/png');
  const info = `${n} tris, ${mats.length} mats, ${layers.length} tex, depth ${maxDepth}, build ${Math.round(T1 - T0)}, compile+1st ${Math.round(T3 - T1)}, trace ${Math.round(performance.now() - T3)} ms, gl ${err}`;
  gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove();
  return { url, info };
}
