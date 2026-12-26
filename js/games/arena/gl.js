// A very small WebGL2 kit for the flat arenas: one canvas, instanced quads, a name atlas, a sharpness governor.
// World coordinates have y pointing down, like the screen.

const HEAD = `#version 300 es
precision highp float;
`;
/** cam = x, y of the centre and clip units per world unit; res = pixels, px = device pixels per world unit. */
export const CAMERA = `uniform vec4 uCam;uniform vec3 uRes;uniform float uTime;
vec4 clip(vec2 p){return vec4((p-uCam.xy)*uCam.zw*vec2(1.,-1.),0.,1.);}
`;

export function createGL(parent, { onLost, onBack }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ar-canvas';
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2');
  parent.appendChild(canvas);
  const lost = (e) => {
    e.preventDefault();
    onLost?.();
  };
  const back = () => onBack?.();
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);

  const most = matchMedia('(pointer: coarse)').matches ? 1.75 : 2;
  let sharp = Math.min(most, devicePixelRatio || 1);
  let slow = 0;
  let calmFrames = 0;
  const kit = {
    gl, canvas, w: 1, h: 1, dpr: sharp, cam: { x: 0, y: 0, px: 10 },

    size() {
      const w = parent.clientWidth || 1;
      const h = parent.clientHeight || 1;
      if (w === kit.w && h === kit.h && kit.dpr === sharp) return;
      kit.w = w;
      kit.h = h;
      kit.dpr = sharp;
      canvas.width = Math.round(w * sharp);
      canvas.height = Math.round(h * sharp);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    /** Long frames again and again: draw a little coarser instead of stuttering. */
    pace(dt) {
      if (dt > 0.2) return;
      if (dt > 0.0225) slow++;
      else if (++calmFrames % 3 === 0) slow = Math.max(0, slow - 1);
      if (slow > 45 && sharp > 0.8) {
        sharp = Math.max(0.75, sharp * 0.82);
        slow = 0;
      }
    },

    program(vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, HEAD + src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const cache = {};
      return { p, u: (n) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))), a: (n) => gl.getAttribLocation(p, n) };
    },

    use(prog, time) {
      gl.useProgram(prog.p);
      const { x, y, px } = kit.cam;
      gl.uniform4f(prog.u('uCam'), x, y, (2 * px) / kit.w, (2 * px) / kit.h);
      gl.uniform3f(prog.u('uRes'), canvas.width, canvas.height, px * kit.dpr);
      gl.uniform1f(prog.u('uTime'), time);
    },

    /**
     * Instanced quads. layout: [[name, floats]]; a name starting with "c" and 1 float is a packed colour.
     * In the vertex shader `corner` runs from -1 to 1.
     */
    quads(prog, layout, start = 512) {
      const stride = layout.reduce((s, [, n]) => s + n, 0);
      let data = new Float32Array(start * stride);
      let ints = new Uint32Array(data.buffer);
      const vao = gl.createVertexArray();
      const corner = gl.createBuffer();
      const buf = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, corner);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const c = prog.a('corner');
      gl.enableVertexAttribArray(c);
      gl.vertexAttribPointer(c, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      let off = 0;
      for (const [name, n] of layout) {
        const loc = prog.a(name);
        if (loc >= 0) {
          gl.enableVertexAttribArray(loc);
          if (name[0] === 'c' && n === 1) gl.vertexAttribPointer(loc, 4, gl.UNSIGNED_BYTE, true, stride * 4, off * 4);
          else gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, off * 4);
          gl.vertexAttribDivisor(loc, 1);
        }
        off += n;
      }
      gl.bindVertexArray(null);
      let n = 0;
      let room = start;
      return {
        get count() {
          return n;
        },
        clear() {
          n = 0;
        },
        /** Next free slot: write with f[o + k] or i[o + k]. */
        add() {
          if (n === room) {
            room *= 2;
            const more = new Float32Array(room * stride);
            more.set(data);
            data = more;
            ints = new Uint32Array(data.buffer);
            this.f = data;
            this.i = ints;
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
          }
          return n++ * stride;
        },
        f: data,
        i: ints,
        draw() {
          if (!n) return;
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
          gl.bindVertexArray(null);
        },
      };
    },

    /** One rectangle over the whole picture; the fragment shader gets `vPos` in world units. */
    backdrop(fs) {
      const prog = kit.program(`uniform vec4 uCam;out vec2 vPos;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;vPos=uCam.xy+c*vec2(1.,-1.)/uCam.zw;gl_Position=vec4(c,0.,1.);}`, `uniform float uTime;uniform vec3 uRes;in vec2 vPos;out vec4 o;\n${fs}`);
      const vao = gl.createVertexArray();
      return { prog, draw() { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); } };
    },

    toWorld: (x, y) => [kit.cam.x + (x - kit.w / 2) / kit.cam.px, kit.cam.y + (y - kit.h / 2) / kit.cam.px],
    toScreen: (x, y) => [(x - kit.cam.x) * kit.cam.px + kit.w / 2, (y - kit.cam.y) * kit.cam.px + kit.h / 2],

    destroy() {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', back);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  kit.size();
  return kit;
}

/** Packs a colour for a "c..." attribute. */
export const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

const COLS = 4;
const ROWS = 32;
const SW = 512;
const SH = 64;
const DIGITS = '0123456789.,';

/** Names and numbers from one texture. Names are drawn into it when they are first needed. */
export function createText(kit) {
  const { gl } = kit;
  const prog = kit.program(`${CAMERA}
in vec2 corner;in vec4 box;in vec4 uv;in float alpha;out vec2 vUv;out float vA;
void main(){vec2 k=corner*.5+.5;vUv=uv.xy+k*uv.zw;vA=alpha;gl_Position=clip(box.xy+corner*box.zw);}`, `
uniform sampler2D uTex;in vec2 vUv;in float vA;out vec4 o;
void main(){vec2 t=texture(uTex,vUv).rg;o=vec4(vec3(.97,.96,.93)*t.r,max(t.r,t.g*.62))*vA;}`);
  const quads = kit.quads(prog, [['box', 4], ['uv', 4], ['alpha', 1]], 256);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 6, gl.RG8, COLS * SW, ROWS * SH);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const pen = document.createElement('canvas');
  pen.width = SW;
  pen.height = SH;
  const c = pen.getContext('2d', { willReadFrequently: true });
  const slots = new Map(); // text -> { k, w }
  let used = 1; // slot 0 holds the digits
  let fresh = false;
  let turn = 0;

  function paint(k, draw) {
    c.clearRect(0, 0, SW, SH);
    c.font = '700 40px Figtree, system-ui, sans-serif';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 9;
    const w = draw();
    const px = c.getImageData(0, 0, SW, SH).data;
    const two = new Uint8Array(SW * SH * 2);
    for (let i = 0; i < SW * SH; i++) {
      two[i * 2] = (px[i * 4] * px[i * 4 + 3]) / 255; // red: the letters
      two[i * 2 + 1] = px[i * 4 + 3]; // alpha: letters and rim
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (k % COLS) * SW, Math.floor(k / COLS) * SH, SW, SH, gl.RG, gl.UNSIGNED_BYTE, two);
    fresh = true;
    return w;
  }
  const write = (text, x) => {
    c.strokeStyle = '#000';
    c.strokeText(text, x, SH / 2 + 2);
    c.fillStyle = '#f00';
    c.fillText(text, x, SH / 2 + 2);
    return c.measureText(text).width;
  };
  const digitW = 27;
  const digits = () => paint(0, () => {
    c.textAlign = 'center';
    [...DIGITS].forEach((d, i) => write(d, 20 + i * 40));
    c.textAlign = 'left';
    return 0;
  });
  digits();
  // The font may arrive after the first names were drawn.
  document.fonts?.load('700 40px Figtree').then(() => {
    slots.clear();
    used = 1;
    if (!gl.isContextLost()) digits();
  }, () => {});

  function slot(text) {
    let s = slots.get(text);
    if (s) {
      s.seen = turn;
      return s;
    }
    let k = used;
    if (used < COLS * ROWS) used++;
    else {
      let old = null;
      for (const [t, e] of slots) if (!old || e.seen < old[1].seen) old = [t, e];
      slots.delete(old[0]);
      k = old[1].k;
    }
    const w = paint(k, () => Math.min(SW - 12, write(text, 6)));
    s = { k, w, seen: turn };
    slots.set(text, s);
    return s;
  }

  return {
    begin() {
      turn++;
      quads.clear();
    },
    /** Name centred at x, y; h = height of the line in world units, at most `most` wide. */
    name(text, x, y, h, alpha = 1, most = 1e9) {
      if (!text || alpha <= 0.02) return;
      const s = slot(text);
      let k = h / SH;
      if (s.w * k > most) k = most / s.w;
      const o = quads.add();
      const f = quads.f;
      f[o] = x;
      f[o + 1] = y;
      f[o + 2] = ((s.w + 12) * k) / 2;
      f[o + 3] = (SH * k) / 2;
      f[o + 4] = (s.k % COLS) / COLS;
      f[o + 5] = Math.floor(s.k / COLS) / ROWS;
      f[o + 6] = (s.w + 12) / (COLS * SW);
      f[o + 7] = 1 / ROWS;
      f[o + 8] = alpha;
    },
    number(text, x, y, h, alpha = 1) {
      const k = h / SH;
      const wide = (ch) => (ch === '.' || ch === ',' ? 13 : digitW) * k;
      let at = x;
      for (const ch of text) at -= wide(ch) / 2;
      for (const ch of text) {
        const i = DIGITS.indexOf(ch);
        const o = quads.add();
        const f = quads.f;
        f[o] = at + wide(ch) / 2;
        f[o + 1] = y;
        f[o + 2] = 20 * k;
        f[o + 3] = (SH * k) / 2;
        f[o + 4] = (i * 40) / (COLS * SW);
        f[o + 5] = 0;
        f[o + 6] = 40 / (COLS * SW);
        f[o + 7] = 1 / ROWS;
        f[o + 8] = alpha;
        at += wide(ch);
      }
    },
    draw(time) {
      if (!quads.count) return;
      kit.use(prog, time);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (fresh) gl.generateMipmap(gl.TEXTURE_2D);
      fresh = false;
      quads.draw();
    },
  };
}
