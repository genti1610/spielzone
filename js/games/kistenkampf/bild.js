// Small WebGL2 renderer: one static world mesh with a baked sun shadow, everything that moves as instanced
// solids (a handful of draw calls), paint splats and round shadows as decals.
const VERT_COMMON = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform mat4 uSunVP;
out vec3 vPos; out vec3 vN; out vec3 vCol; out vec3 vLoc; out vec3 vDim; out vec3 vLN; out vec3 vSun; flat out float vMat;`;

const VS_WORLD = `${VERT_COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in vec3 aCol;
layout(location=3) in vec3 aLoc; layout(location=4) in vec3 aDim; layout(location=5) in float aMat;
void main(){ vPos=aPos; vN=aN; vLN=aN; vCol=aCol; vLoc=aLoc; vDim=aDim; vMat=aMat;
  vSun=(uSunVP*vec4(aPos+aN*0.03,1.)).xyz*.5+.5; gl_Position=uVP*vec4(aPos,1.); }`;

const VS_INST = `${VERT_COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC; layout(location=5) in vec4 iCol;
void main(){
  vec4 p=vec4(aPos,1.); vec3 w=vec3(dot(iA,p),dot(iB,p),dot(iC,p));
  vec3 c0=vec3(iA.x,iB.x,iC.x), c1=vec3(iA.y,iB.y,iC.y), c2=vec3(iA.z,iB.z,iC.z);
  vec3 s2=vec3(dot(c0,c0),dot(c1,c1),dot(c2,c2))+1e-9;
  vN=normalize(c0*aN.x/s2.x+c1*aN.y/s2.y+c2*aN.z/s2.z); vLN=aN;
  vPos=w; vCol=iCol.rgb; vMat=iCol.a; vDim=vec3(0.); vLoc=aPos*sqrt(s2);
  vSun=(uSunVP*vec4(w+vN*0.05,1.)).xyz*.5+.5; gl_Position=uVP*vec4(w,1.); }`;

const LIGHT = `
precision highp float; precision highp sampler2DShadow;
uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uFog; uniform vec3 uBase; uniform float uTime; uniform float uView; uniform sampler2DShadow uShadow;
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 lit(vec3 base, vec3 n, vec3 pos, vec3 sunPos, float gloss){
  float ndl=dot(n,uSun);
  float sh=1.;
  if(uView<.5 && sunPos.x>0.&&sunPos.x<1.&&sunPos.y>0.&&sunPos.y<1.) sh=texture(uShadow,vec3(sunPos.xy,sunPos.z-.0012));
  float sun=smoothstep(0.,.34,ndl)*(.62+.38*ndl)*sh;
  vec3 amb=mix(uBase*.54,vec3(.50,.58,.66),n.y*.5+.5);
  vec3 c=base*(amb+vec3(.60,.52,.38)*sun);
  vec3 h=normalize(uSun+normalize(uCam-pos));
  c+=vec3(1.,.95,.85)*pow(max(dot(n,h),0.),40.)*gloss*(.25+.75*sh);
  if(uView<.5){ float d=length(pos-uCam); c=mix(c,uFog,smoothstep(26.,90.,d)*.62); }
  return c;
}`;

const FS_SOLID = `#version 300 es
${LIGHT}
in vec3 vPos; in vec3 vN; in vec3 vCol; in vec3 vLoc; in vec3 vDim; in vec3 vLN; in vec3 vSun; flat in float vMat;
uniform float uStatic; out vec4 o;
void main(){
  vec3 n=normalize(vN), base=vCol; float gloss=.22; int m=int(vMat+.5);
  if(m==4){ o=vec4(base,1.); return; }
  if(m==5){
    vec2 q=vPos.xz*.55; float t=uTime*.5;
    float a=noise(q+vec2(t,t*.6))+noise(q*2.1-vec2(t*.8,t)); 
    base=mix(vec3(.10,.60,.70),vec3(.36,.82,.86),a*.5);
    float foam=smoothstep(.045,.0,abs(a-1.02)); base=mix(base,vec3(1.,.99,.95),foam*.75);
    o=vec4(lit(base,normalize(vec3((a-1.)*.16,1.,(a-1.)*.1)),vPos,vSun,.3),1.); return;
  }
  vec3 an=abs(vLN);
  vec2 q=an.y>.6?vLoc.xz:an.x>.6?vLoc.zy:vLoc.xy;
  vec2 hd=an.y>.6?vDim.xz:an.x>.6?vDim.zy:vDim.xy; hd*=.5;
  vec2 e=hd-abs(q); float edge=uStatic>.5&&vDim.x>0.?min(e.x,e.y):9.;
  if(m==1){ // wood grain along the longer side
    vec2 g=hd.x>=hd.y?q:q.yx; float w=noise(vec2(g.x*.8,g.y*11.+noise(g*vec2(.6,2.))*3.));
    base*=.86+.22*w; float board=abs(fract(g.y/.9+.5)-.5)*.9; if(uStatic>.5) base*=mix(.66,1.,smoothstep(.008,.022,board)); gloss=.12;
  } else if(m==2){ // rug: big soft checks with a woven border
    vec2 c=floor(vPos.xz/2.); float k=mod(c.x+c.y,2.);
    vec2 r=abs(vPos.xz); float rim=min(hd.x-r.x,hd.y-r.y);
    base=mix(base,base*vec3(.93,.80,.62),k);
    base=mix(base,vec3(.05,.60,.64),step(rim,1.6)*step(.5,rim)); base=mix(base,vec3(.96,.40,.09),step(rim,.5));
    base*=.94+.08*noise(vPos.xz*9.); gloss=0.; edge=9.;
  } else if(m==3){ // crate: frame, diagonal board, nails
    float fr=min(e.x,e.y); float w=noise(vec2(q.x*2.,q.y*13.)); base*=.84+.18*w;
    vec2 d=q/hd; float dia=abs(d.x-d.y)*min(hd.x,hd.y)*.7;
    float raised=max(step(fr,.15),step(dia,.09)); base*=mix(.74,1.12,raised);
    float line=min(abs(fr-.15),max(abs(dia-.09),.15-fr)); base*=mix(.55,1.,smoothstep(.0,.02,line));
    vec2 nail=abs(abs(q)-(hd-.075)); base=mix(base,vec3(.36,.24,.16),step(length(nail),.024)); gloss=.1;
  } else if(m==6){ // cushion: diagonal quilting that catches the light
    vec2 s=vec2(q.x+q.y,q.x-q.y)*.95; vec2 f=fract(s)-.5; vec2 b=.5-abs(f); float seam=min(b.x,b.y);
    vec2 tilt=f*smoothstep(.5,.0,seam)*.9; vec3 tx=an.y>.6?vec3(1,0,0):an.x>.6?vec3(0,0,1):vec3(1,0,0); vec3 ty=an.y>.6?vec3(0,0,1):vec3(0,1,0);
    n=normalize(n+tx*(tilt.x+tilt.y)*.5+ty*(tilt.x-tilt.y)*.5); base*=mix(.72,1.,smoothstep(.0,.05,seam));
    base*=.96+.05*noise(q*26.); gloss=.0;
  } else if(m==7){ float s=uStatic>.5?q.y+q.x*.0:vLoc.y; base=mix(base,vec3(.99,.93,.80),step(.5,fract(s/.62))); }
  else if(m==8){ vec2 f=abs(fract(q/.8)-.5); base*=mix(1.,.86,step(.47,max(f.x,f.y))); gloss=.5; }
  if(edge<.085){ // painted blocks have rounded edges
    vec3 tx=an.y>.6?vec3(1,0,0):an.x>.6?vec3(0,0,1):vec3(1,0,0); vec3 ty=an.y>.6?vec3(0,0,1):vec3(0,1,0);
    vec2 k=smoothstep(.085,.0,e)*sign(q); n=normalize(n+tx*k.x*.8+ty*k.y*.8); base*=1.+.07*smoothstep(.085,.03,edge);
  }
  vec3 c=lit(base,n,vPos,vSun,gloss);
  if(uStatic>.5) c*=.86+.14*smoothstep(0.,.9,vPos.y+.35);
  o=vec4(c,1.);
}`;

const VS_DECAL = `#version 300 es
precision highp float; uniform mat4 uVP; uniform mat4 uSunVP;
layout(location=0) in vec2 aP; layout(location=1) in vec4 iP; layout(location=2) in vec4 iN; layout(location=3) in vec4 iC;
out vec2 vP; out vec3 vPos; out vec3 vN; out vec3 vSun; flat out vec4 vC; flat out float vSeed;
void main(){ vec3 n=iN.xyz; vec3 t=abs(n.y)>.7?vec3(1,0,0):normalize(cross(vec3(0,1,0),n)); vec3 b=cross(n,t);
  vP=aP; vec3 w=iP.xyz+(t*aP.x+b*aP.y)*iP.w+n*.012; vPos=w; vN=n; vC=iC; vSeed=iN.w;
  vSun=(uSunVP*vec4(w+n*.03,1.)).xyz*.5+.5; gl_Position=uVP*vec4(w,1.); gl_Position.z-=.0004*gl_Position.w; }`;
const FS_DECAL = `#version 300 es
${LIGHT}
in vec2 vP; in vec3 vPos; in vec3 vN; in vec3 vSun; flat in vec4 vC; flat in float vSeed; out vec4 o;
void main(){ float r=length(vP);
  if(vSeed<-1.5){ // ring on the ground, filled clockwise: -2 empty, -3 full
    float f=fwidth(r)+.002; float band=smoothstep(.80-f,.80,r)*(1.-smoothstep(1.-f,1.,r)); if(r>1.) discard;
    float at=fract(atan(vP.x,-vP.y)/6.2831853+1.); float on=step(at,-vSeed-2.);
    float inner=.22*smoothstep(.1,.8,r)*step(r,.8)*step(2.999,-vSeed);
    o=vec4(mix(vec3(.25,.15,.1),vC.rgb,on),max(band*mix(.42,1.,on),inner)*vC.a); return; }
  if(vSeed<0.){ float a=smoothstep(1.,.35,r)*vC.a; o=vec4(vC.rgb,a); return; }
  float a=atan(vP.y,vP.x); float rim=.50+.13*sin(a*3.+vSeed)+.10*sin(a*7.+vSeed*2.3)+.08*sin(a*11.-vSeed*1.7);
  float d=r-rim;
  for(int i=0;i<3;i++){ float k=vSeed*1.7+float(i)*2.1; d=min(d,length(vP-vec2(cos(k),sin(k))*.80)-.07-.05*fract(vSeed*float(i+1))); }
  float aa=fwidth(d)+.001; float al=1.-smoothstep(-aa,aa,d); if(al<.02) discard;
  vec3 n=vN; float ridge=smoothstep(-.13,-.02,d); vec3 c=lit(vC.rgb*(1.-.12*ridge),n,vPos,vSun,.35);
  c+=.16*smoothstep(.10,.0,length(vP-vec2(-.14,.16)))*(1.-ridge);
  o=vec4(c,al*vC.a); }`;

// Light without surface: 0 column, 1 soft glow, 2 bubble. Always turned to the camera.
const VS_GLOW = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uCam; uniform vec3 uRight; uniform vec3 uUp;
layout(location=0) in vec2 aP; layout(location=1) in vec4 iP; layout(location=2) in vec4 iC; layout(location=3) in vec4 iK;
out vec2 vP; out float vD; flat out vec4 vC; flat out vec2 vK;
void main(){ vP=aP; vK=iK.xy; vec3 w; vec3 d=uCam-iP.xyz;
  if(iK.x<.5){ vec2 s=normalize(vec2(d.z,-d.x)+1e-5); w=iP.xyz+vec3(s.x,0.,s.y)*aP.x*iP.w*clamp(length(d.xz)/13.,1.,2.4)+vec3(0.,(aP.y*.5+.5)*iK.y,0.); vD=length(d.xz); }
  else { w=iP.xyz+uRight*aP.x*iP.w+uUp*aP.y*iK.y; vD=length(d); }
  vC=iC; gl_Position=uVP*vec4(w,1.); }`;
const FS_GLOW = `#version 300 es
precision highp float; in vec2 vP; in float vD; flat in vec4 vC; flat in vec2 vK; uniform float uTime; out vec4 o;
void main(){ float a; vec3 c=vC.rgb; float r=length(vP);
  if(vK.x<.5){ float x=abs(vP.x), y=vP.y*.5+.5; float core=exp(-x*x*26.); a=min(1.,core*1.05+.5*(1.-smoothstep(.2,1.,x)))*pow(1.-y,.8)*smoothstep(0.,.02,y);
    a*=.86+.14*sin(y*vK.y*4.-uTime*4.); c=mix(c,vec3(1.,.98,.92),core*.34); a*=smoothstep(.7,3.2,vD); }
  else if(vK.x<1.5){ a=pow(max(0.,1.-r),1.5)*smoothstep(.5,1.6,vD); }
  else { a=smoothstep(.62,.94,r)*(1.-smoothstep(.94,1.,r))+.12*step(r,.94); }
  o=vec4(c,a*vC.a); }`;

const VS_SKY = `#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat3 uRay; out vec3 vR;
void main(){ vR=uRay*vec3(aP,1.); gl_Position=vec4(aP,1.,1.); }`;
const FS_SKY = `#version 300 es
${LIGHT}
in vec3 vR; uniform vec3 uTop; out vec4 o;
void main(){ vec3 r=normalize(vR); float h=clamp(r.y*1.5,0.,1.); vec3 c=mix(uFog,uTop,smoothstep(-.12,.5,h));
  float s=max(dot(r,uSun),0.); c=mix(c,vec3(1.,.97,.84),smoothstep(.9965,.9975,s)); c+=vec3(.16,.12,.04)*pow(s,9.);
  if(r.y>.03){ vec2 q=r.xz/(r.y+.22)*1.5; float n=noise(q*1.3+uTime*.012)*.62+noise(q*3.1)*.28+noise(q*7.)*.10; float k=smoothstep(.60,.635,n)*smoothstep(.03,.2,r.y);
    vec3 cloud=mix(vec3(1.,.985,.94),vec3(.93,.90,.86),smoothstep(.68,.8,n)); c=mix(c,cloud,k*.92); }
  o=vec4(c,1.); }`;
const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uSunVP; void main(){ gl_Position=uSunVP*vec4(aPos,1.); }`;
const FS_DEPTH = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`;

// ---- unit meshes: [x,y,z, nx,ny,nz] triangles ----
const FACES = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]; // u, v, w axis, sign
function boxMesh() {
  // chamfered cube: flat faces, soft normals at the rim
  const out = [];
  const k = [-0.5, -0.4, 0.4, 0.5];
  for (const [a, b, c, s] of FACES) {
    const vert = (i, j) => {
      const p = [0, 0, 0];
      p[a] = k[i]; p[b] = k[j]; p[c] = 0.5 * s;
      const n = p.map((v) => (Math.abs(v) > 0.4 ? Math.sign(v) * (Math.abs(v) - 0.4) : 0));
      const l = Math.hypot(...n);
      return [...p.map((v, q) => Math.max(-0.4, Math.min(0.4, v)) + (n[q] / l) * 0.1), n[0] / l, n[1] / l, n[2] / l];
    };
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const q = [vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)];
      const order = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const o of order) out.push(...q[o]);
    }
  }
  return out;
}
function lathe(profile, seg) {
  // profile: [radius, y, normalR, normalY], bottom to top
  const out = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0, n0, m0] = profile[i];
    const [r1, y1, n1, m1] = profile[i + 1];
    if (r0 === r1 && y0 === y1) continue;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const b = ((s + 1) / seg) * Math.PI * 2;
      const v = (r, y, n, m, t) => [r * Math.cos(t), y, r * Math.sin(t), n * Math.cos(t), m, n * Math.sin(t)];
      const A = v(r0, y0, n0, m0, a), B = v(r0, y0, n0, m0, b), D = v(r1, y1, n1, m1, a), E = v(r1, y1, n1, m1, b);
      if (r0 > 0) out.push(...A, ...D, ...B);
      if (r1 > 0) out.push(...B, ...D, ...E);
    }
  }
  return out;
}
const S = Math.SQRT1_2;
const MESH = {
  box: boxMesh(),
  cyl: lathe([[0, -0.5, 0, -1], [0.45, -0.5, 0, -1], [0.45, -0.5, S, -S], [0.5, -0.45, 1, 0], [0.5, 0.45, 1, 0], [0.45, 0.5, S, S], [0.45, 0.5, 0, 1], [0, 0.5, 0, 1]], 22),
  ball: lathe(Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * Math.PI; const c = i % 10 ? Math.cos(a) : 0; return [c / 2, Math.sin(a) / 2, c, Math.sin(a)]; }), 18),
  cone: lathe([[0, -0.5, 0, -1], [0.5, -0.5, 0, -1], [0.5, -0.5, 0.89, 0.45], [0.02, 0.5, 0.89, 0.45], [0, 0.5, 0, 1]], 18),
};
const KINDS = Object.keys(MESH);
const CAP = 900;
const SPLATS = 260;
const ROUNDS = 96;
const GLOWS = 64;

export function createView(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  let prog = {};
  let meshes = {};
  let worldVao = null;
  let worldBuf = null;
  let worldCount = 0;
  let shadowTex = null;
  let decal = null;
  let sky = null;
  let map = null;
  let lost = false;
  const vp = new Float32Array(16);
  const vmVp = new Float32Array(16);
  const sunVp = new Float32Array(16);
  const ray = new Float32Array(9);
  const cam = { x: 0, y: 0, z: 0 };
  const splats = new Float32Array(SPLATS * 12);
  const rounds = new Float32Array(ROUNDS * 12);
  const glows = new Float32Array(GLOWS * 12);
  let glowCount = 0;
  let glowQuad = null;
  let ghostCol = null;
  let splatAt = 0;
  let splatCount = 0;
  let splatDirty = false;
  let roundCount = 0;
  // instance lists: world, the weapon in the hand, figures seen through walls
  const lists = [0, 1, 2].map(() => Object.fromEntries(KINDS.map((k) => [k, { data: new Float32Array(CAP * 16), n: 0 }])));
  let list = lists[0];

  function compile(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    const loc = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      loc[name] = gl.getUniformLocation(p, name);
    }
    return { p, loc };
  }

  function attrs(sizes, stride, first, divisor) {
    let off = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride * 4, off * 4);
      if (divisor) gl.vertexAttribDivisor(first + i, 1);
      off += n;
    });
  }

  function init() {
    prog = {
      world: compile(VS_WORLD, FS_SOLID), inst: compile(VS_INST, FS_SOLID), decal: compile(VS_DECAL, FS_DECAL),
      glow: compile(VS_GLOW, FS_GLOW), sky: compile(VS_SKY, FS_SKY), depth: compile(VS_DEPTH, FS_DEPTH),
    };
    meshes = {};
    for (const k of KINDS) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MESH[k]), gl.STATIC_DRAW);
      attrs([3, 3], 6, 0);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ib);
      gl.bufferData(gl.ARRAY_BUFFER, CAP * 64, gl.DYNAMIC_DRAW);
      attrs([4, 4, 4, 4], 16, 2, true);
      meshes[k] = { vao, ib, count: MESH[k].length / 6 };
    }
    const quad = (data, extra) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      attrs([2], 2, 0);
      let ib = null;
      if (extra) {
        ib = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, extra, gl.DYNAMIC_DRAW);
        attrs([4, 4, 4], 12, 1, true);
      }
      return { vao, ib };
    };
    const q = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
    decal = { splat: quad(q, SPLATS * 48), round: quad(q, ROUNDS * 48) };
    glowQuad = quad(q, GLOWS * 48);
    sky = quad([-1, -1, 3, -1, -1, 3]);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    splatDirty = true;
    if (map) setWorld(map);
  }

  function setWorld(next) {
    if (next !== map) splatCount = splatAt = 0;
    map = next;
    if (lost) return;
    const out = [];
    for (const it of map.items) {
      const cx = (it.x1 + it.x2) / 2, cy = (it.y1 + it.y2) / 2, cz = (it.z1 + it.z2) / 2;
      const w = it.x2 - it.x1, h = it.y2 - it.y1, d = it.z2 - it.z1;
      const [r, g, b] = it.col;
      if (it.shape === 'box' || !it.shape) {
        for (const [ua, va, wa, s] of FACES) {
          const size = [w, h, d];
          const v = (i, j) => { const p = [0, 0, 0]; p[ua] = i * size[ua] / 2; p[va] = j * size[va] / 2; p[wa] = s * size[wa] / 2; return p; };
          const c = [v(-1, -1), v(1, -1), v(1, 1), v(-1, 1)];
          const n = [0, 0, 0];
          n[wa] = s;
          for (const o of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
            const p = c[o];
            out.push(cx + p[0], cy + p[1], cz + p[2], ...n, r, g, b, ...p, w, h, d, it.mat);
          }
        }
      } else {
        const m = MESH[it.shape];
        for (let i = 0; i < m.length; i += 6) {
          const nx = m[i + 3] / w, ny = m[i + 4] / h, nz = m[i + 5] / d;
          const l = Math.hypot(nx, ny, nz) || 1;
          out.push(cx + m[i] * w, cy + m[i + 1] * h, cz + m[i + 2] * d, nx / l, ny / l, nz / l, r, g, b, m[i] * w, m[i + 1] * h, m[i + 2] * d, 0, 0, 0, it.mat);
        }
      }
    }
    if (worldBuf) gl.deleteBuffer(worldBuf);
    if (worldVao) gl.deleteVertexArray(worldVao);
    worldVao = gl.createVertexArray();
    gl.bindVertexArray(worldVao);
    worldBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    attrs([3, 3, 3, 3, 3, 1], 16, 0);
    worldCount = out.length / 16;
    bakeShadow();
  }

  // The sun does not move: the blocks' shadows are drawn once per map.
  function bakeShadow() {
    const l = Math.hypot(...map.sun);
    const s = map.sun.map((v) => v / l);
    const R = Math.hypot(map.hx, map.hz) + 2;
    const rl = Math.hypot(s[2], s[0]);
    const X = [s[2] / rl, 0, -s[0] / rl];
    const Y = [s[1] * X[2] - s[2] * X[1], s[2] * X[0] - s[0] * X[2], s[0] * X[1] - s[1] * X[0]];
    const D = 60;
    for (let i = 0; i < 3; i++) {
      sunVp[i * 4] = X[i] / R;
      sunVp[i * 4 + 1] = Y[i] / R;
      sunVp[i * 4 + 2] = -s[i] / D;
      sunVp[i * 4 + 3] = 0;
    }
    sunVp[12] = sunVp[13] = sunVp[14] = 0;
    sunVp[15] = 1;
    map.sunDir = s;
    const N = 2048;
    if (shadowTex) gl.deleteTexture(shadowTex);
    shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.viewport(0, 0, N, N);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog.depth.p);
    gl.uniformMatrix4fv(prog.depth.loc.uSunVP, false, sunVp);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 2);
    gl.bindVertexArray(worldVao);
    gl.drawArrays(gl.TRIANGLES, 0, worldCount);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
  }

  // ---- parts: root frame (position, turn, lean, size) and solids inside it ----
  const root = new Float64Array(12);
  function euler(out, ry, rx, rz) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    out[0] = cy * cz + sy * sx * sz; out[1] = -cy * sz + sy * sx * cz; out[2] = sy * cx;
    out[4] = cx * sz; out[5] = cx * cz; out[6] = -sx;
    out[8] = -sy * cz + cy * sx * sz; out[9] = sy * sz + cy * sx * cz; out[10] = cy * cx;
  }
  const tmp = new Float64Array(12);
  function frame(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    euler(root, ry, rx, rz);
    for (let i = 0; i < 12; i += 4) { root[i] *= sx; root[i + 1] *= sy; root[i + 2] *= sz; }
    root[3] = x; root[7] = y; root[11] = z;
  }
  function part(kind, x, y, z, w, h, d, col, mat = 0, rx = 0, ry = 0, rz = 0) {
    if (ghostCol) { col = ghostCol; mat = 4; }
    const l = list[kind];
    if (l.n >= CAP) return;
    const o = l.data;
    let i = l.n++ * 16;
    if (rx || ry || rz) euler(tmp, ry, rx, rz);
    else { tmp.fill(0); tmp[0] = tmp[5] = tmp[10] = 1; }
    for (let r = 0; r < 12; r += 4) {
      const a = root[r], b = root[r + 1], c = root[r + 2];
      o[i++] = (a * tmp[0] + b * tmp[4] + c * tmp[8]) * w;
      o[i++] = (a * tmp[1] + b * tmp[5] + c * tmp[9]) * h;
      o[i++] = (a * tmp[2] + b * tmp[6] + c * tmp[10]) * d;
      o[i++] = a * x + b * y + c * z + root[r + 3];
    }
    o[i] = col[0]; o[i + 1] = col[1]; o[i + 2] = col[2]; o[i + 3] = mat;
  }
  /** A beam between two points in world space. */
  function beam(x1, y1, z1, x2, y2, z2, w, col, mat = 4) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return;
    frame((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(dx, dz), -Math.asin(dy / len));
    part('box', 0, 0, 0, w, w, len, col, mat);
  }

  function splat(x, y, z, nx, ny, nz, size, col) {
    const i = splatAt * 12;
    splats.set([x, y, z, size, nx, ny, nz, Math.random() * 50 + 0.1, col[0], col[1], col[2], 1], i);
    splatAt = (splatAt + 1) % SPLATS;
    splatCount = Math.min(SPLATS, splatCount + 1);
    splatDirty = true;
  }
  function round(x, y, z, size, alpha = 0.34) {
    if (roundCount >= ROUNDS) return;
    rounds.set([x, y, z, size, 0, 1, 0, -1, 0.22, 0.12, 0.1, alpha], roundCount++ * 12);
  }

  /** Coloured ring on the ground; `full` 0..1 fills it like a clock. */
  function ring(x, y, z, size, col, full, alpha) {
    if (roundCount >= ROUNDS) return;
    rounds.set([x, y, z, size, 0, 1, 0, -2 - Math.max(0, Math.min(1, full)), col[0], col[1], col[2], alpha], roundCount++ * 12);
  }
  /** Light: type 0 column (y is its foot), 1 soft glow, 2 bubble (y is the centre). */
  function glow(type, x, y, z, w, h, col, alpha) {
    if (glowCount >= GLOWS) return;
    glows.set([x, y, z, w, col[0], col[1], col[2], alpha, type, h, 0, 0], glowCount++ * 12);
  }

  function lens(out, fov, aspect, near, far, v) {
    const f = 1 / Math.tan(fov / 2);
    const a = (far + near) / (near - far);
    const b = (2 * far * near) / (near - far);
    for (let c = 0; c < 4; c++) {
      out[c * 4] = (f / aspect) * v[c * 4];
      out[c * 4 + 1] = f * v[c * 4 + 1];
      out[c * 4 + 2] = a * v[c * 4 + 2] + b * (c === 3 ? 1 : 0);
      out[c * 4 + 3] = -v[c * 4 + 2];
    }
  }
  const view = new Float32Array(16);
  const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  function look(x, y, z, yaw, pitch, roll, fov, aspect) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
    const F = [sy * cp, sp, -cy * cp];
    let Rr = [cy, 0, sy];
    let U = [-sy * sp, cp, cy * sp];
    const R2 = Rr.map((v, i) => v * cr + U[i] * sr);
    U = U.map((v, i) => v * cr - Rr[i] * sr);
    Rr = R2;
    for (let i = 0; i < 3; i++) {
      view[i * 4] = Rr[i]; view[i * 4 + 1] = U[i]; view[i * 4 + 2] = -F[i]; view[i * 4 + 3] = 0;
    }
    view[12] = -(Rr[0] * x + Rr[1] * y + Rr[2] * z);
    view[13] = -(U[0] * x + U[1] * y + U[2] * z);
    view[14] = F[0] * x + F[1] * y + F[2] * z;
    view[15] = 1;
    lens(vp, fov, aspect, 0.07, 160, view);
    const t = Math.tan(fov / 2);
    for (let i = 0; i < 3; i++) { ray[i] = Rr[i] * t * aspect; ray[3 + i] = U[i] * t; ray[6 + i] = F[i]; }
    cam.x = x; cam.y = y; cam.z = z;
  }

  function begin() {
    for (const l of lists) for (const k of KINDS) l[k].n = 0;
    list = lists[0];
    roundCount = glowCount = 0;
    ghostCol = null;
  }
  const hand = () => { list = lists[1]; };
  /** Everything drawn until ghost(null) shows only where a wall hides it, in one colour. */
  const ghost = (col) => { ghostCol = col; list = lists[col ? 2 : 0]; };

  function use(p, time, m, isView) {
    gl.useProgram(p.p);
    const L = p.loc;
    gl.uniformMatrix4fv(L.uVP, false, m);
    if (L.uSunVP) gl.uniformMatrix4fv(L.uSunVP, false, sunVp);
    if (L.uCam) gl.uniform3f(L.uCam, isView ? 0 : cam.x, isView ? 0 : cam.y, isView ? 0 : cam.z);
    if (L.uSun) {
      const s = map.sunDir;
      // The weapon is lit in view space, so that turning around changes its light.
      if (isView) gl.uniform3f(L.uSun, view[0] * s[0] + view[4] * s[1] + view[8] * s[2], view[1] * s[0] + view[5] * s[1] + view[9] * s[2], view[2] * s[0] + view[6] * s[1] + view[10] * s[2]);
      else gl.uniform3fv(L.uSun, s);
    }
    if (L.uFog) gl.uniform3fv(L.uFog, map.sky[1]);
    if (L.uBase) gl.uniform3fv(L.uBase, map.base);
    if (L.uTime) gl.uniform1f(L.uTime, time);
    if (L.uView) gl.uniform1f(L.uView, isView ? 1 : 0);
    if (L.uShadow) gl.uniform1i(L.uShadow, 0);
  }

  function drawList(l) {
    gl.uniform1f(prog.inst.loc.uStatic, 0);
    for (const k of KINDS) {
      if (!l[k].n) continue;
      gl.bindVertexArray(meshes[k].vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshes[k].ib);
      gl.bufferData(gl.ARRAY_BUFFER, CAP * 64, gl.DYNAMIC_DRAW); // fresh storage: no waiting for the last frame
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, l[k].data, 0, l[k].n * 16);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, meshes[k].count, l[k].n);
    }
  }

  function draw(time, handFov) {
    if (lost || !map) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    const drawWorld = () => {
      use(prog.world, time, vp, false);
      gl.uniform1f(prog.world.loc.uStatic, 1);
      gl.bindVertexArray(worldVao);
      gl.drawArrays(gl.TRIANGLES, 0, worldCount);
    };
    const hidden = KINDS.some((k) => lists[2][k].n);
    if (hidden) { // walls first, then what is behind them, then everything in the open on top
      drawWorld();
      gl.depthFunc(gl.GREATER);
      gl.depthMask(false);
      use(prog.inst, time, vp, false);
      drawList(lists[2]);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
    }
    use(prog.inst, time, vp, false);
    drawList(lists[0]);
    if (!hidden) drawWorld();

    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.useProgram(prog.sky.p);
    use(prog.sky, time, vp, false);
    gl.uniformMatrix3fv(prog.sky.loc.uRay, false, ray);
    gl.uniform3fv(prog.sky.loc.uTop, map.sky[0]);
    gl.bindVertexArray(sky.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    use(prog.decal, time, vp, false);
    if (splatCount) {
      gl.bindVertexArray(decal.splat.vao);
      if (splatDirty) {
        gl.bindBuffer(gl.ARRAY_BUFFER, decal.splat.ib);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, splats);
        splatDirty = false;
      }
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, splatCount);
    }
    if (roundCount) {
      gl.bindVertexArray(decal.round.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, decal.round.ib);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rounds, 0, roundCount * 12);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, roundCount);
    }
    if (glowCount) {
      use(prog.glow, time, vp, false);
      gl.uniform3f(prog.glow.loc.uRight, view[0], view[4], view[8]);
      gl.uniform3f(prog.glow.loc.uUp, view[1], view[5], view[9]);
      gl.bindVertexArray(glowQuad.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, glowQuad.ib);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, glows, 0, glowCount * 12);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, glowCount);
    }
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);

    if (KINDS.some((k) => lists[1][k].n)) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      lens(vmVp, handFov, canvas.width / canvas.height, 0.03, 8, IDENT);
      use(prog.inst, time, vmVp, true);
      drawList(lists[1]);
    }
  }

  /** World to 0..1 screen coordinates; w is the distance, null behind the camera. */
  function project(x, y, z, out) {
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (w < 0.1) return null;
    out.x = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w) * 0.5 + 0.5;
    out.y = 0.5 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) * 0.5;
    out.w = w;
    return out;
  }

  init();
  return {
    gl, setWorld, look, begin, hand, ghost, frame, part, beam, splat, round, ring, glow, draw, project,
    clearSplats: () => { splatCount = splatAt = 0; },
    onLost: () => { lost = true; },
    onRestored: () => { lost = false; worldBuf = worldVao = shadowTex = null; init(); },
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
