// Picture of Cell Rush, drawn straight with WebGL2: a dark slide under the microscope, cells with a living membrane
// that flattens where it is pressed, spiked spores, thrown mass. A handful of draw calls for everything.
import { createGL, createText, pack, CAMERA } from '../arena/gl.js';
import { number } from '../arena/spiel.js';
import { viewOf, radiusOf, slide, BLOB } from './sim.js';
import { SKINS, FOOD, rgb } from './skins.js';

const GROUND = `uniform float uR;
float h1(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cross_(vec2 p,float s,float arm,float w,float px){vec2 q=abs(fract(p/s+.5)-.5)*s;float a=min(max(q.x-arm,q.y-w),max(q.y-arm,q.x-w));return 1.-smoothstep(0.,px*1.3,a);}
void main(){
  float px=1./uRes.z;
  float land=noise(vPos/70.)*.6+noise(vPos/24.+7.)*.4;
  vec3 g=mix(vec3(.072,.054,.102),vec3(.142,.098,.165),land);
  // Strands of dried stain, very faint.
  float v=abs(noise(vPos/38.+3.)-.5);
  g+=vec3(.035,.018,.034)*(1.-smoothstep(.0,.035,v))*(1.-smoothstep(.1,.35,px));
  g+=vec3(.15,.12,.17)*cross_(vPos,12.,.42,.0,max(px,.05))*(1.-smoothstep(.10,.26,px));
  g+=vec3(.20,.16,.22)*cross_(vPos,60.,1.5,.02,max(px,.07));
  vec2 e=abs(vPos);float o_=max(e.x,e.y)-uR;
  g=mix(g,vec3(.20,.07,.07),smoothstep(-40.,0.,o_)*.4);
  if(o_>0.){float s=smoothstep(.42,.58,abs(fract((vPos.x+vPos.y)/7.)-.5)*2.);g=mix(vec3(.05,.035,.06),vec3(.085,.055,.09),s);}
  g+=vec3(.95,.42,.34)*smoothstep(.35+1.2*px,.35,abs(o_))*.9;
  vec2 c=gl_FragCoord.xy/uRes.xy-.5;g*=1.-dot(c,c)*.5;
  o=vec4(g,1.);
}`;

const DOT_V = `${CAMERA}
in vec2 corner;in vec4 at;in vec4 cCol;out vec2 vP;out vec4 vCol;out float vPx;out float vS;
void main(){vP=corner*1.5;vCol=cCol;vPx=at.z*uRes.z;vS=at.w;gl_Position=clip(at.xy+corner*at.z*1.5);}`;
const DOT_F = `uniform float uTime;in vec2 vP;in vec4 vCol;in float vPx;in float vS;out vec4 o;
void main(){float d=length(vP),a=atan(vP.y,vP.x)+vS+uTime*.25*(fract(vS*.37)-.5);
  float r=1.+.085*cos(a*5.);float aa=1.1/max(vPx,.7);
  float in_=1.-smoothstep(r-aa,r+aa*.4,d);
  float core=1.-smoothstep(.42-aa,.42+aa,length(vP+vec2(.18,.2)));
  float sh=pow(clamp(1.5-d,0.,1.),2.)*.7*(1.-in_);
  vec3 c=vCol.rgb*(.86+.0*vS)+core*.16;
  o=vec4(c*in_,in_+sh*.35)*vCol.a;}`;

const CELL_V = `${CAMERA}
in vec2 corner;in vec4 at;in vec4 look;in vec4 press;in vec2 press2;in vec4 cA;in vec4 cB;
out vec2 vP;out vec4 vL;out vec4 vC;out vec2 vC2;out vec3 vA;out vec3 vB;out float vPx;out float vSeed;out float vR;
void main(){float k=look.x>19.5?1.5:1.32;vP=corner*k;vL=look;vC=press;vC2=press2;vA=cA.rgb;vB=cB.rgb;vR=at.z;vPx=at.z*uRes.z;vSeed=at.w;gl_Position=clip(at.xy+vP*at.z);}`;
const CELL_F = `uniform float uTime;
in vec2 vP;in vec4 vL;in vec4 vC;in vec2 vC2;in vec3 vA;in vec3 vB;in float vPx;in float vSeed;in float vR;out vec4 o;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float st(float e,float x,float w){return smoothstep(e-w,e+w,x);}
float second(int t,vec2 p,float d,float w){
  if(t==1)return st(.30,d,w)-st(.44,d,w)+st(.62,d,w)-st(.72,d,w);
  if(t==2)return st(.24,d,w)*st(.25,cos(atan(p.y,p.x)*12.),min(1.,w*12./max(d,.1)));
  if(t==3)return 1.-st(.42-d*.32,length(fract(p*3.2+.5)-.5),w*3.2);
  if(t==4){float b=p.x*.8+p.y*.6;return st(0.,b-.14*sin((p.y*.8-p.x*.6)*5.+uTime*.8),w);}
  if(t==5)return 1.-st(.24,abs(fract((p.x+p.y)*1.9)-.5),w*2.7);
  if(t==6)return (1.-st(.62,d,w))*st(.5,length(p-vec2(.24,-.20)),w);
  if(t==7){float r=1.-st(.055,abs(d-.5),w);float c=(1.-st(.05,min(abs(p.x),abs(p.y)),w))*st(.3,d,w)*(1.-st(.74,d,w));return max(r,c);}
  return 0.;
}
void main(){
  float d=length(vP),a=atan(vP.y,vP.x);float px=1./max(vPx,1.);
  if(vL.x>19.5){
    // A spore: hard needles around a dark body. Swells and glows with every mass thrown into it.
    float n=24.,w=abs(fract(a/6.28318*n+vSeed)-.5)*2.;
    float edge=1.02+.27*pow(1.-w,1.6)*(1.+.12*sin(uTime*2.+floor(a/6.28318*n+vSeed)*2.4))-.05;
    float s=(d-edge)*.55;float in_=1.-smoothstep(-px,px*.6,s);
    vec3 bone=mix(vec3(.90,.87,.78),vec3(1.,.55,.30),vL.y);
    float body=1.-st(.86,d,px*1.5);
    float ring=st(.66,d,px*1.5)-st(.74,d,px*1.5);
    float dots=1.-st(.30,length(fract(vP*3.4+.5)-.5),px*3.4+.03);
    vec3 c=mix(bone*(.78+.22*smoothstep(1.3,.9,d)),vec3(.17,.135,.19),body);
    c=mix(c,bone*.62,ring*.8);c+=vec3(.10,.085,.11)*dots*(1.-st(.60,d,.03));
    c+=vec3(1.,.5,.25)*vL.z*.5;
    float sh=pow(clamp(1.45-d,0.,1.),2.)*(1.-in_);
    o=vec4(c*in_,in_+sh*.6);return;
  }
  // The membrane: slow waves, stronger after a meal, flattened where a neighbour or the wall presses.
  float amp=(.010+.022/(1.+vR*.35))*(1.+vL.y*2.2);
  float wave=sin(a*5.+uTime*1.7+vSeed)*.5+sin(a*8.-uTime*2.3+vSeed*1.7)*.32+sin(a*13.+uTime*3.1+vSeed*.6)*.18;
  float s=d-(1.+amp*wave);
  s=smax(s,dot(vP,vec2(cos(vC.x),sin(vC.x)))-vC.y,.10);
  s=smax(s,dot(vP,vec2(cos(vC.z),sin(vC.z)))-vC.w,.10);
  s=smax(s,dot(vP,vec2(cos(vC2.x),sin(vC2.x)))-vC2.y,.10);
  float in_=1.-smoothstep(-px,px*.6,s);
  float rimW=clamp(.055+.05/vR,.05,.10);
  float rim=smoothstep(-rimW-px*1.5,-rimW,s);
  float t=clamp(-s,0.,1.);
  vec2 q=vP/(1.+amp*wave);
  float b=clamp(second(int(vL.x+.5),q,d,max(px*1.2,.004)),0.,1.)*smoothstep(rimW*1.3,rimW*1.3+.05,t);
  vec3 c=mix(vA*.70,vB*.86,b*.92);
  c*=.90+.18*smoothstep(.0,.75,t);
  // Cytoplasm: a paler seam under the membrane and small granules drifting in it.
  float seam=smoothstep(rimW,rimW+.02,t)*(1.-smoothstep(rimW+.02,rimW+.16,t));
  c+=vA*.13*seam;
  float ca=cos(uTime*.05+vSeed),sa=sin(uTime*.05+vSeed);
  vec2 g=mat2(ca,-sa,sa,ca)*vP*max(3.,min(9.,vR*1.4));vec2 gi=floor(g);float rr=h2(gi+floor(vSeed));
  float grain=(1.-smoothstep(.10+.12*rr,.16+.14*rr,length(fract(g)-.5-(vec2(h2(gi+7.),h2(gi+3.))-.5)*.4)))*step(.52,rr);
  c+=vA*.16*grain*smoothstep(.35,.85,d)*(1.-rim)*smoothstep(14.,40.,vPx);
  c=mix(c,vA*1.10+.05,rim);
  c=mix(c,vec3(.97,.95,.9),vL.z*(.4+.3*sin(uTime*9.))*rim);
  float sh=pow(clamp(1.-s/.26,0.,1.),2.)*(1.-in_);
  o=vec4(c*in_,in_+sh*.42)*vL.w;
}`;

export function createScene(parent, { onLost, onBack }) {
  const kit = createGL(parent, { onLost, onBack });
  const { gl, cam } = kit;
  const ground = kit.backdrop(GROUND);
  const dotProg = kit.program(DOT_V, DOT_F);
  const dots = kit.quads(dotProg, [['at', 4], ['cCol', 1]], 2048);
  const cellProg = kit.program(CELL_V, CELL_F);
  const cells = kit.quads(cellProg, [['at', 4], ['look', 4], ['press', 4], ['press2', 2], ['cA', 1], ['cB', 1]], 256);
  const text = createText(kit);
  const colA = SKINS.map((s) => pack(...rgb(s.a)));
  const colB = SKINS.map((s) => pack(...rgb(s.b)));
  const foodCol = FOOD.map((h) => pack(...rgb(h)));

  let time = 0;
  let zoom = 0;
  const shift = [0, 0];
  const gulps = []; // swallowed cells on their way into the eater
  const list = [];
  const P = [0, 0];

  const span = () => 58 * (Math.sqrt(kit.w * kit.h) / 920) ** 0.38;

  function put(x, y, r, seed, look, press, a, b) {
    const o = cells.add();
    cells.f.set([x, y, r, seed, ...look, ...press], o);
    cells.i[o + 14] = a;
    cells.i[o + 15] = b;
  }

  /** Up to three planes that press on a cell: [angle, distance] in units of its radius. */
  function pressure(c, s, R) {
    const out = [];
    for (const o of s.cells) {
      if (o === c) continue;
      const dx = o.px - c.px;
      const dy = o.py - c.py;
      const d = Math.hypot(dx, dy);
      if (d < 0.01 || d > (c.shown + o.shown) * 0.995 || d < Math.abs(c.shown - o.shown) + Math.min(c.shown, o.shown) * 0.7) continue;
      if (c.melt <= 0 && o.melt <= 0) continue;
      out.push([Math.atan2(dy, dx), ((d * d + c.shown ** 2 - o.shown ** 2) / (2 * d)) / c.shown]);
    }
    const wall = (gap, a) => gap < c.shown && out.push([a, gap / c.shown]);
    wall(R - c.px, 0);
    wall(R + c.px, Math.PI);
    wall(R - c.py, Math.PI / 2);
    wall(R + c.py, -Math.PI / 2);
    out.sort((a, b) => a[1] - b[1]);
    const flat = [0, 9, 0, 9, 0, 9];
    out.slice(0, 3).forEach(([a, d], i) => {
      flat[i * 2] = a;
      flat[i * 2 + 1] = Math.max(0.2, d);
    });
    return flat;
  }

  return {
    kit,
    cam,
    get view() {
      return kit.w < 2 ? 60 : Math.hypot(kit.w, kit.h) / 2 / Math.max(cam.px, 0.1);
    },
    jump() {
      zoom = 0;
    },
    event(e, sim) {
      if (e[0] !== 'e') return;
      const by = sim.all[e[1]];
      const to = by?.cells.find((c) => c.id === e[2]) || by?.cells[0];
      if (to && gulps.length < 60 && Math.hypot(e[5] - cam.x, e[6] - cam.y) < 260) gulps.push({ to, x: e[5], y: e[6], r: radiusOf(e[7]), skin: sim.all[e[3]].skin, t: 0 });
    },

    /** focus = { x, y, sum }, lead = seconds since the last step, aside = shift of the picture (0..1) */
    draw(sim, dt, focus, lead, aside) {
      time += dt;
      kit.pace(dt);
      kit.size();
      const S = Math.sqrt(kit.w * kit.h);
      const want = S / (span() * viewOf(focus.sum || 1));
      zoom = zoom ? zoom + (want - zoom) * Math.min(1, dt * 2.2) : want;
      cam.px = zoom;
      shift[0] += (aside[0] - shift[0]) * Math.min(1, dt * 5);
      shift[1] += (aside[1] - shift[1]) * Math.min(1, dt * 5);
      cam.x = focus.x - (shift[0] * kit.w) / zoom;
      cam.y = focus.y + (shift[1] * kit.h) / zoom;
      const hw = kit.w / 2 / zoom;
      const hh = kit.h / 2 / zoom;
      const [x0, y0, x1, y1] = [cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh];

      kit.use(ground.prog, time);
      gl.uniform1f(ground.prog.u('uR'), sim.R);
      ground.draw();

      dots.clear();
      const dot = (x, y, r, seed, col, alpha) => {
        const o = dots.add();
        dots.f[o] = x;
        dots.f[o + 1] = y;
        dots.f[o + 2] = r;
        dots.f[o + 3] = seed;
        dots.i[o + 4] = alpha >= 1 ? col : ((col & 0xffffff) | (Math.max(0, alpha * 255) << 24)) >>> 0;
      };
      const { field } = sim;
      // From far away food may be a little larger, or it would sink below one pixel.
      const grain = Math.max(0.42, 2.1 / zoom);
      field.each(x0 - 1, y0 - 1, x1 + 1, y1 + 1, sim.t, (i) => dot(field.x[i], field.y[i], grain * (0.86 + (i % 7) * 0.05), i % 31, foodCol[field.c[i]], field.gone[i] ? Math.min(1, (sim.t - field.gone[i]) * 2) : 1));
      for (const b of sim.blobs.values()) {
        slide(b, sim.t - b.t + lead, P);
        dot(P[0], P[1], radiusOf(BLOB), b.t % 6, colA[b.c] ?? colA[0], Math.min(1, (70 - sim.t + b.t) / 3));
      }
      kit.use(dotProg, time);
      dots.draw();

      list.length = 0;
      for (const s of sim.all) {
        if (!s?.alive || !(s.hot || s === sim.me) || s.x + s.span < x0 - 30 || s.x - s.span > x1 + 30 || s.y + s.span < y0 - 30 || s.y - s.span > y1 + 30) continue;
        const l = sim.mirror && s !== sim.me ? 0 : lead;
        for (const c of s.cells) {
          c.shown += (c.r - c.shown) * Math.min(1, dt * 11);
          c.pulse *= Math.exp(-dt * 3.2);
          c.px = c.x + c.sx + (c.vx + c.bx) * l;
          c.py = c.y + c.sy + (c.vy + c.by) * l;
        }
        for (const c of s.cells) if (c.px + c.shown > x0 && c.px - c.shown < x1 && c.py + c.shown > y0 && c.py - c.shown < y1) list.push({ r: c.shown, c, s });
      }
      sim.eachSpike(x0, y0, x1, y1, (k, x, y, r) => list.push({ r, k, x, y }));
      for (let i = gulps.length - 1; i >= 0; i--) {
        const g = gulps[i];
        g.t += dt / 0.2;
        if (g.t >= 1) gulps.splice(i, 1);
        else list.push({ r: g.r * (1 - g.t * 0.75), g });
      }
      list.sort((a, b) => a.r - b.r);
      cells.clear();
      text.begin();
      const none = [0, 9, 0, 9, 0, 9];
      for (const { r, c, s, k, x, y, g } of list) {
        if (k) {
          const hit = Math.max(0, 1 - (sim.t - k.hit) * 3);
          put(x, y, r * (1 + hit * 0.08), (k.id % 17) / 17, [20, k.fed / 7, k.hit ? hit : 0, 1], none, 0, 0);
          continue;
        }
        if (g) {
          const e = g.t * g.t;
          put(g.x + ((g.to.px ?? g.x) - g.x) * e, g.y + ((g.to.py ?? g.y) - g.y) * e, r, 0, [SKINS[g.skin].pattern, 0, 0, 1 - e * 0.6], none, colA[g.skin], colB[g.skin]);
          continue;
        }
        put(c.px, c.py, r, c.seed, [SKINS[s.skin].pattern, c.pulse, Math.max(0, Math.min(1, s.shield * 2)), 1], s.cells.length > 1 || !sim.inside(c.px, c.py, r) ? pressure(c, s, sim.R) : none, colA[s.skin], colB[s.skin]);
        const px = r * zoom;
        if (px < 16) continue;
        const h = Math.max(15 / zoom, Math.min(r * 0.62, 60 / zoom));
        const alpha = Math.min(1, (px - 16) / 4);
        const both = px > 26;
        text.name(s.name, c.px, c.py - (both ? h * 0.26 : 0), h, alpha, r * 1.65);
        if (both) text.number(number(c.m), c.px, c.py + h * 0.5, h * 0.66, alpha * 0.92);
      }
      if (cells.count) {
        kit.use(cellProg, time);
        cells.draw();
      }
      text.draw(time);
    },
    destroy: () => kit.destroy(),
  };
}
