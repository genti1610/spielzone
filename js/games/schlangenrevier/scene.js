// Picture of Serpent Ring, drawn straight with WebGL2: a mossy ground of large scales, glowing food, snakes as shaded
// ribbons along their trail. Everything visible goes out in a handful of draw calls.
import { createGL, createText, pack, CAMERA } from '../arena/gl.js';
import { viewOf, girth, Trail } from './sim.js';
import { SKINS, FOOD, rgb } from './skins.js';

const GROUND = `uniform float uR;
float h1(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=vPos/7.5;
  // Overlapping scales: rows of discs, each covering the one behind it.
  float row=floor(p.y*2.);float best=0.,id=0.,rim=0.;
  for(float k=1.;k>=-1.;k-=1.){
    float r=row+k;vec2 c=vec2(0.,r*.5);float sh=mod(r,2.)*.5;
    c.x=floor(p.x-sh+.5)+sh;
    float d=length(p-c);
    if(d<.56&&best<.5){best=1.;id=h1(c*1.7+5.);rim=d;}
  }
  float px=1./(uRes.z*7.5);
  float line=smoothstep(.56-.035-px*2.,.56-px,rim)*.75;
  float land=noise(vPos/85.)*.6+noise(vPos/31.+9.)*.4;
  vec3 g=mix(vec3(.064,.080,.058),vec3(.112,.130,.082),land);
  g*=.90+.20*id+.22*(.56-rim);
  g+=vec3(.034,.042,.022)*line*(1.-smoothstep(.03,.14,px));
  float out_=length(vPos)-uR;
  float near=smoothstep(-55.,0.,out_);
  g=mix(g,vec3(.20,.055,.035),near*near*.55);
  if(out_>0.){
    float s=smoothstep(.42,.58,abs(fract((vPos.x+vPos.y)/9.)-.5)*2.);
    g=mix(vec3(.09,.028,.022),vec3(.13,.036,.026),s)*exp(-out_/90.);
  }
  g+=vec3(1.,.36,.2)*smoothstep(.5+1.2/uRes.z,.5,abs(out_))*.85;
  vec2 v=gl_FragCoord.xy/uRes.xy-.5;
  g*=1.-dot(v,v)*.5;
  o=vec4(g,1.);
}`;

const DOT_V = `${CAMERA}
in vec2 corner;in vec4 at;in vec4 cCol;out vec2 vP;out vec4 vCol;out float vPx;
void main(){float pulse=1.+.12*sin(uTime*2.6+at.w);float r=at.z*2.6*pulse;vP=corner*2.6;vCol=cCol;vPx=at.z*uRes.z;gl_Position=clip(at.xy+corner*r);}`;
const DOT_F = `in vec2 vP;in vec4 vCol;in float vPx;out vec4 o;
void main(){float d=length(vP);if(d>2.6)discard;
  float aa=1.2/max(vPx,.8);
  float core=1.-smoothstep(1.-aa,1.+aa,d);
  float halo=pow(max(0.,1.-d/2.6),2.6)*.62;
  vec3 c=mix(vCol.rgb*.72,vCol.rgb*1.08+.16,smoothstep(1.1,-.5,length(vP+vec2(.32,.36))));
  o=vec4(c*core+vCol.rgb*halo*(1.-core),core+halo*.18*(1.-core))*vCol.a;}`;

const N = SKINS.length;
const SKIN_GLSL = `uniform vec3 uCol[${N * 4}];uniform int uPat[${N}];
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float st(float e,float x,float w){return smoothstep(e-w,e+w,x);}
/* x = share of colour b, y = share of colour c */
vec2 pattern(int t,float u,float q,float fu,float fq){
  float w=asin(clamp(u,-1.,1.)),m=abs(u);
  if(t==0)return vec2(st(.72,m,.10),1.-st(.15,m,fu));
  if(t==1){float x=fract(q/7.)*7.;float b=(st(3.,x,fq)-st(6.5,x,fq));float c=(st(3.9,x,fq)-st(5.6,x,fq));return vec2(b-c,c);}
  if(t==2){float z=(abs(fract(q/3.4)*2.-1.)-.5)*1.15;float b=1.-st(.4,abs(w-z),fu+fq*.5);return vec2(b,(1.-b)*st(.86,m,.05));}
  if(t==3){float d=abs(w)/1.05+abs(fract(q/4.4)*4.4-2.2)/2.;float f=fu+fq*.4;float b=st(.45,d,f)-st(.86,d,f);return vec2(b,st(.86,d,f)-st(1.04,d,f));}
  if(t==4){float d=abs(fract(q/5.4)*5.4-2.7)-(.85+.6*w*w);float b=1.-st(0.,d,fq);return vec2(b,st(0.,d,fq)-st(.28,d,fq));}
  if(t==5){float x=fract((q+abs(w)*1.5)/3.2);float f=fq/3.2;float b=1.-st(.42,x,f);return vec2(b*st(0.,x,f),st(.42,x,f)-st(.54,x,f));}
  if(t==6){float b=(1.-st(.16,m,fu))+st(.5,m,fu)-st(.74,m,fu);return vec2(b,st(.86,m,fu));}
  if(t==7){float s=sin((q*1.5+w*1.9)*3.1416)*sin((q*1.5-w*1.9)*3.1416);float k=clamp(fq*4.,.05,1.);float c=(1.-st(.12,m,fu))*(1.-st(.62,fract(q/9.),fq/9.));return vec2(st(0.,s,k)*(1.-c),c);}
  if(t==8)return vec2(.5-.5*cos(q*.11),0.);
  vec2 g=vec2(q/1.5,w*1.35+.5),c=floor(g);float d=length(g-c-.5+(vec2(hs(c),hs(c.yx))-.5)*.3);float f=fq*.7;
  float in_=1.-st(.2,d,f);return vec2(1.-st(.4,d,f)-in_,in_);
}
vec3 skin(int s,float u,float q,float fu,float fq){
  vec2 k=clamp(pattern(uPat[s],u,q,fu,fq),0.,1.);
  // Far away the pattern melts into its mean colour instead of flickering.
  k=mix(k,vec2(.32,.12),smoothstep(.7,2.,fq));
  return uCol[s*4]*(1.-k.x-k.y)+uCol[s*4+1]*k.x+uCol[s*4+2]*k.y;
}`;

const BODY_V = `${CAMERA}
in vec4 aPos;in vec2 aSide;in vec4 aLook;out vec2 vUq;out vec2 vN;out vec3 vL;flat out int vS;
void main(){vUq=aPos.zw;vN=aSide;vL=aLook.yzw;vS=int(aLook.x+.5);gl_Position=clip(aPos.xy);}`;
const BODY_F = `uniform float uTime;${SKIN_GLSL}
in vec2 vUq;in vec2 vN;in vec3 vL;flat in int vS;out vec4 o;
void main(){
  float u=vUq.x,q=vUq.y,m=abs(u);
  float fu=max(fwidth(u),.002),fq=max(fwidth(q),.002);
  float body=1.-smoothstep(1.-fu,1.+fu*.4,m);
  float z=sqrt(max(0.,1.-u*u));
  vec3 n=normalize(vec3(vN*u,z+.12));
  float d=max(0.,dot(n,normalize(vec3(-.42,-.58,.78))));
  vec3 c=skin(vS,u,q,fu,fq);
  float w=asin(clamp(u,-1.,1.));
  float sc=abs(sin((q*2.6+w*3.2)*1.5708)*sin((q*2.6-w*3.2)*1.5708));
  float fine=1.-smoothstep(.12,.34,fq);
  c*=1.+(sc-.45)*.20*fine;
  c*=.24+.92*d;
  c+=vec3(1.,.97,.88)*pow(d,22.)*(.13+.10*sc*fine);
  vec3 g=uCol[vS*4+3];
  float wave=.5+.5*sin(q*.9+uTime*17.);
  c+=g*vL.y*(.12+.26*wave)*z;
  c=mix(c,vec3(.95,.95,.9),vL.z*(.35+.25*sin(uTime*9.))*smoothstep(.45,1.,m));
  float far=clamp((1.55-m)/.55,0.,1.);
  float sh=far*far*(1.-body);
  vec3 rgb=c*body+g*sh*vL.y*(.28+.22*wave);
  o=vec4(rgb,body+sh*.5*(1.-vL.y*.6))*vL.x;
}`;

const HEAD_V = `${CAMERA}
in vec2 corner;in vec4 at;in vec4 look;in float r;out vec2 vP;out vec3 vL;out vec2 vD;flat out int vS;out float vR;
void main(){vP=corner*2.3;vD=at.zw;vL=look.yzw;vS=int(look.x+.5);vR=r*uRes.z;
  vec2 f=at.zw,s=vec2(-f.y,f.x);gl_Position=clip(at.xy+(s*vP.x+f*(vP.y+.35))*r);vP.y+=.35;}`;
const HEAD_F = `uniform float uTime;${SKIN_GLSL}
in vec2 vP;in vec3 vL;in vec2 vD;flat in int vS;in float vR;out vec4 o;
float cap(vec2 p,float a,float b,float h){p.x=abs(p.x);float k0=(a-b)/h,k1=sqrt(1.-k0*k0);float k=dot(p,vec2(-k0,k1));
  if(k<0.)return length(p)-a;if(k>k1*h)return length(p-vec2(0.,h))-b;return dot(p,vec2(k1,k0))-a;}
void main(){
  vec2 p=vP;float aa=1./max(vR,1.);
  float s=cap(p,1.13,.66,1.02);
  float in_=1.-smoothstep(-aa,aa*.6,s);
  float t=clamp(-s/1.0,0.,1.);
  float z=sqrt(1.-(1.-t)*(1.-t));
  vec2 g=normalize(vec2(p.x,max(0.,p.y-.75)*1.2+min(0.,p.y)*.0)+1e-4)*(1.-t);
  vec2 f=vD,sd=vec2(-f.y,f.x);
  vec3 n=normalize(vec3(sd*g.x+f*g.y,z+.15));
  float d=max(0.,dot(n,normalize(vec3(-.42,-.58,.78))));
  vec3 a=uCol[vS*4],b=uCol[vS*4+1],c2=uCol[vS*4+2],gl=uCol[vS*4+3];
  float m=abs(p.x);
  // Crown plate, a dark band from the eye backwards, a lighter snout.
  float band=(1.-smoothstep(.10,.17,abs(m-(.60-.10*p.y))))*smoothstep(1.05,.75,p.y);
  float plate=1.-smoothstep(.0,.05+aa,abs(p.y+.12)+m*1.5-.62);
  vec3 c=mix(a,b,clamp(band*.85+plate*.55,0.,1.));
  c=mix(c,c2,smoothstep(1.25,1.62,p.y)*.35);
  c*=.26+.90*d;c+=vec3(1.,.97,.88)*pow(d,20.)*.16;
  c+=gl*vL.y*.16;
  vec2 e=vec2(m-.56,p.y-.78);e=mat2(.93,-.37,.37,.93)*e;
  float eye=length(e*vec2(6.6,4.0));
  c=mix(c,vec3(.03,.028,.024),1.-smoothstep(1.02,1.02+aa*6.,eye));
  float iris=length(e*vec2(10.5,6.2));
  vec3 ic=mix(gl,vec3(.95,.74,.32),.6)*.85;
  c=mix(c,ic,(1.-smoothstep(.95,.95+aa*8.,iris))*smoothstep(.22,.22+aa*8.,abs(e.x*10.5)));
  float nose=length(vec2(m-.22,p.y-1.44)*vec2(9.,13.));
  c*=.45+.55*smoothstep(.7,1.2,nose);
  c=mix(c,vec3(.95,.95,.9),vL.z*(.35+.25*sin(uTime*9.))*smoothstep(-.4,0.,s));
  float sh=clamp(1.-s/.5,0.,1.);sh*=sh*(1.-in_);sh*=smoothstep(-1.2,.3,p.y);
  o=vec4(c*in_+gl*sh*vL.y*.4,in_+sh*.45*(1.-vL.y*.6))*vL.x;
}`;

const BODY = [['aPos', 4], ['aSide', 2], ['aLook', 4]];
const FLOATS = 10;

export function createScene(parent, { calm, onLost, onBack }) {
  const kit = createGL(parent, { onLost, onBack });
  const { gl, cam } = kit;
  const ground = kit.backdrop(GROUND);
  const dotProg = kit.program(DOT_V, DOT_F);
  const dots = kit.quads(dotProg, [['at', 4], ['cCol', 1]], 2048);
  const above = kit.quads(dotProg, [['at', 4], ['cCol', 1]], 256);
  const bodyProg = kit.program(BODY_V, BODY_F);
  const headProg = kit.program(HEAD_V, HEAD_F);
  const heads = kit.quads(headProg, [['at', 4], ['look', 4], ['r', 1]], 64);
  const text = createText(kit);

  const cols = new Float32Array(N * 12);
  const pats = new Int32Array(N);
  SKINS.forEach((s, i) => {
    pats[i] = s.pattern;
    [s.a, s.b, s.c, s.glow].forEach((h, k) => rgb(h).forEach((v, j) => (cols[i * 12 + k * 3 + j] = v / 255)));
  });
  for (const p of [bodyProg, headProg]) {
    gl.useProgram(p.p);
    gl.uniform3fv(p.u('uCol'), cols);
    gl.uniform1iv(p.u('uPat'), pats);
  }
  const tint = [...SKINS.map((s) => pack(...rgb(s.glow))), ...Array(100 - N).fill(0), ...FOOD.map((h) => pack(...rgb(h)))];

  // The bodies: one vertex and one index buffer, refilled every picture.
  let verts = new Float32Array(6000 * FLOATS);
  let index = new Uint32Array(18000);
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  let off = 0;
  for (const [name, n] of BODY) {
    const loc = bodyProg.a(name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, FLOATS * 4, off);
    off += n * 4;
  }
  gl.bindVertexArray(null);
  let nv = 0;
  let ni = 0;

  let time = 0;
  let zoom = 0;
  const shift = [0, 0];
  const flyers = [];
  const ghosts = [];
  const A = [0, 0];
  const B = [0, 0];
  const C = [0, 0];

  /** Visible size at rest: the same idea of space on every screen, a little closer on small ones. */
  const span = () => 74 * (Math.sqrt(kit.w * kit.h) / 920) ** 0.38;

  function body(s, rect, hx, hy, fade, boost, shield) {
    const { trail, r, len } = s;
    const hop = Math.max(0.5, r * 0.42);
    const n = Math.max(6, Math.ceil(len / hop));
    if ((nv + (n + 1) * 2) * FLOATS > verts.length) {
      const more = new Float32Array(Math.max(verts.length * 2, (nv + (n + 1) * 2) * FLOATS));
      more.set(verts);
      verts = more;
    }
    if (ni + n * 6 > index.length) {
      const more = new Uint32Array(Math.max(index.length * 2, ni + n * 6));
      more.set(index);
      index = more;
    }
    const reach = r * 1.6 + 1;
    let was = false;
    A[0] = hx;
    A[1] = hy;
    // From the tail to the head, so that the front lies on top where a body crosses itself.
    trail.at(len, B);
    let px = B[0];
    let py = B[1];
    for (let k = n; k >= 0; k--) {
      const d = (k / n) * len;
      if (k) trail.at(d, B);
      else B[0] = hx, B[1] = hy;
      const seen = B[0] > rect[0] - reach && B[0] < rect[2] + reach && B[1] > rect[1] - reach && B[1] < rect[3] + reach;
      if (seen) {
        if (k > 1) trail.at(d - len / n, C);
        else C[0] = hx + Math.cos(s.a) * (k ? 0 : 1), C[1] = hy + Math.sin(s.a) * (k ? 0 : 1);
        let tx = C[0] - px;
        let ty = C[1] - py;
        const l = Math.hypot(tx, ty) || 1;
        tx /= l;
        ty /= l;
        const g = girth(s, d) * Math.min(1, 0.12 + Math.sqrt(Math.max(0, len - d) / (r * 1.6)));
        const wide = g + r * 0.55;
        const u = wide / g;
        for (let e = -1; e <= 1; e += 2) {
          const o = nv * FLOATS;
          verts[o] = B[0] - ty * wide * e;
          verts[o + 1] = B[1] + tx * wide * e;
          verts[o + 2] = u * e;
          verts[o + 3] = d / r;
          verts[o + 4] = -ty;
          verts[o + 5] = tx;
          verts[o + 6] = s.skin;
          verts[o + 7] = fade;
          verts[o + 8] = boost;
          verts[o + 9] = shield;
          nv++;
        }
        if (was) {
          index[ni++] = nv - 4;
          index[ni++] = nv - 3;
          index[ni++] = nv - 2;
          index[ni++] = nv - 3;
          index[ni++] = nv - 1;
          index[ni++] = nv - 2;
        }
      }
      was = seen;
      px = B[0];
      py = B[1];
    }
  }

  function dot(list, x, y, r, phase, col, alpha = 1) {
    const o = list.add();
    const { f, i } = list;
    f[o] = x;
    f[o + 1] = y;
    f[o + 2] = r;
    f[o + 3] = phase;
    i[o + 4] = alpha >= 1 ? col : ((col & 0xffffff) | (Math.max(0, alpha * 255) << 24)) >>> 0;
  }

  const api = {
    kit,
    cam,
    /** Half the diagonal of the picture in world units, for the host: what may this person see? */
    get view() {
      return (Math.hypot(kit.w, kit.h) / 2) / Math.max(cam.px, 0.1);
    },
    jump() {
      zoom = 0;
    },
    event(e, sim) {
      if (e[0] === 'ate') {
        if (flyers.length < 160) flyers.push({ s: sim.snakes[e[1]], x: e[2], y: e[3], c: e[4], r: 0.3 + 0.2 * Math.min(6, e[5]) ** 0.5, t: 0 });
      } else if (e[0] === 'k') {
        const s = sim.snakes[e[1]];
        if (!s?.trail.n || Math.hypot(s.x - cam.x, s.y - cam.y) > 260 + s.len) return;
        const trail = Object.assign(new Trail(), s.trail, { x: s.trail.x.slice(), y: s.trail.y.slice() });
        ghosts.push({ trail, r: s.r, len: s.len, skin: s.skin, a: s.a, x: s.x, y: s.y, t: 0 });
      }
    },

    /** focus = { x, y, mass, a, v }, lead = seconds since the last step, aside = shift of the picture (0..1) */
    draw(sim, dt, focus, lead, aside) {
      time += dt;
      kit.pace(dt);
      kit.size();
      const S = Math.sqrt(kit.w * kit.h);
      const want = S / (span() * viewOf(focus.mass));
      zoom = zoom ? zoom + (want - zoom) * Math.min(1, dt * 1.6) : want;
      cam.px = zoom;
      shift[0] += (aside[0] - shift[0]) * Math.min(1, dt * 5);
      shift[1] += (aside[1] - shift[1]) * Math.min(1, dt * 5);
      cam.x = focus.x + Math.cos(focus.a) * focus.v * lead - (shift[0] * kit.w) / zoom;
      cam.y = focus.y + Math.sin(focus.a) * focus.v * lead + (shift[1] * kit.h) / zoom;
      const rect = [cam.x - kit.w / 2 / zoom, cam.y - kit.h / 2 / zoom, cam.x + kit.w / 2 / zoom, cam.y + kit.h / 2 / zoom];

      kit.use(ground.prog, time);
      gl.uniform1f(ground.prog.u('uR'), sim.R);
      ground.draw();

      dots.clear();
      above.clear();
      const pulse = calm ? 0 : 1;
      const { field, drops } = sim;
      field.each(rect[0] - 2, rect[1] - 2, rect[2] + 2, rect[3] + 2, sim.t, (i) => {
        dot(dots, field.x[i], field.y[i], 0.3 + 0.11 * field.v[i], pulse * (i % 63), tint[100 + field.c[i]], Math.min(1, field.gone[i] ? (sim.t - field.gone[i]) * 2 : 1));
      });
      drops.each(rect[0] - 4, rect[1] - 4, rect[2] + 4, rect[3] + 4, (i) => {
        const age = sim.t - drops.t[i];
        if (drops.hide[i] > sim.t || age < 0) return;
        const r = Math.min(1.9, 0.34 + 0.3 * drops.v[i] ** 0.42);
        dot(dots, drops.x[i], drops.y[i], r * Math.min(1, 0.4 + age * 2.4), pulse * (i % 63), tint[drops.c[i]], Math.min(1, (drops.life - age) / 3));
      });
      kit.use(dotProg, time);
      dots.draw();

      nv = ni = 0;
      heads.clear();
      text.begin();
      const head = (s, x, y, fade, boost, shield) => {
        const o = heads.add();
        heads.f.set([x, y, Math.cos(s.a), Math.sin(s.a), s.skin, fade, boost, shield, s.r], o);
      };
      for (let k = ghosts.length - 1; k >= 0; k--) {
        const g = ghosts[k];
        g.t += dt;
        if (g.t > 0.55) {
          ghosts.splice(k, 1);
          continue;
        }
        const f = (1 - g.t / 0.55) ** 2;
        body(g, rect, g.x, g.y, f, 1 - f * 0.5, 0);
        head(g, g.x, g.y, f, 1, 0);
      }
      for (const s of sim.snakes) {
        if (!s?.alive || (s !== sim.me && !s.hot)) continue;
        const b = s.box;
        if (b[0] > rect[2] || b[2] < rect[0] || b[1] > rect[3] || b[3] < rect[1]) continue;
        const l = s.smooth ? 0 : lead;
        const x = s.x + Math.cos(s.a) * s.v * l;
        const y = s.y + Math.sin(s.a) * s.v * l;
        s.shine = (s.shine || 0) + ((s.boosting ? 1 : 0) - (s.shine || 0)) * Math.min(1, dt * 9);
        const shield = Math.max(0, Math.min(1, s.shield * 2));
        const start = nv;
        body(s, rect, x, y, 1, s.shine, shield);
        if (start === nv && (x < rect[0] - 9 || x > rect[2] + 9 || y < rect[1] - 9 || y > rect[3] + 9)) continue;
        head(s, x, y, 1, s.shine, shield);
        if (s !== sim.me && s !== focus.s) text.name(s.name, x, y - s.r * 2.1 - 13 / zoom, 21 / zoom + s.r * 0.35, 0.9);
      }
      if (ni) {
        kit.use(bodyProg, time);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, nv * FLOATS), gl.STREAM_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index.subarray(0, ni), gl.STREAM_DRAW);
        gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(null);
      }

      for (let k = flyers.length - 1; k >= 0; k--) {
        const f = flyers[k];
        f.t += dt / 0.16;
        if (f.t >= 1 || !f.s?.alive) {
          flyers.splice(k, 1);
          continue;
        }
        const e = f.t * f.t;
        const mx = f.s.x + Math.cos(f.s.a) * f.s.r * 1.2;
        const my = f.s.y + Math.sin(f.s.a) * f.s.r * 1.2;
        dot(above, f.x + (mx - f.x) * e, f.y + (my - f.y) * e, f.r * (1 - 0.6 * e), 0, tint[f.c]);
      }
      if (above.count) {
        kit.use(dotProg, time);
        above.draw();
      }
      if (heads.count) {
        kit.use(headProg, time);
        heads.draw();
      }
      text.draw(time);
    },
    destroy: () => kit.destroy(),
  };
  return api;
}
