/* Tidesong — volumetric fog over the water (rich graphics only).
   A bank of sea fog lying on the water, drawn into its own small WebGL canvas and laid over the scene
   on the 2D canvas, after the water and what is on it (the floats, the mermaid's tail far out) and
   before the line, the dock and the rod, so the distance is veiled and the near water stays clear.
   Each pixel's ray from the shore is marched through the fog: thickest low on the water and thinning
   with height, in drifting banks and gaps (a tiling noise, sampled as slices of a volume, so the fog
   has depth and parallax rather than sliding as a sheet), lit by the sky's own colour and by the moon
   (brightest looking toward it, as fog scatters light forward), and crossed by the lighthouse's beam,
   a shaft of light swinging through it. It starts a little way out, builds toward the horizon, and
   rises a short way above it, so the far rocks stand in it with their feet hidden. It is drawn at a
   fraction of the screen's resolution (it is soft) and with more or fewer steps, by the settings.
   The march is dithered against banding, and then softened by a second, tiny pass (a 3×3 tent, from four
   in-between samples), so the dither melts into the fog however coarse it is drawn: without it, drawn
   at a third or a quarter of the screen and stretched, the dither showed as a fine pattern of scales.
   create() returns { render(o) → the canvas to drawImage, or null without WebGL }. */
'use strict';

const FogGL = (() => {
  const VS = `attribute vec2 aPos; varying vec2 vUv;
void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = (N) => `
precision highp float;
varying vec2 vUv;
uniform sampler2D uN;
uniform vec2 uRes;
uniform float uAspect, uHor, uTime, uK, uDens, uHs, uHaze, uNear;
uniform vec3 uMoonDir, uMoonCol, uAmb, uBeamCol, uLamp, uBeamDir;
uniform float uBeam;
// a volume from a tiling 2D noise: two slices, blended by height
float n3(vec3 p) {
  float iy = floor(p.y), fy = fract(p.y);
  vec2 o = vec2(iy * 0.137, iy * 0.071);
  float a = texture2D(uN, p.xz + o).r, b = texture2D(uN, p.xz + o + vec2(0.137, 0.071)).r;
  return mix(a, b, fy * fy * (3.0 - 2.0 * fy));
}
float density(vec3 p, float t) {
  // drifting on a light air from the left: broad banks with gaps between them, and finer wisps
  // churning slowly through them
  vec3 q = vec3(p.x * 0.022 + t * 0.005, p.y * 0.5, p.z * 0.022 - t * 0.001);
  vec3 r = vec3(p.x * 0.09 + t * 0.016, p.y * 1.4 + t * 0.03, p.z * 0.09);
  float n = n3(q) * 0.68 + n3(r) * 0.32;
  float bank = smoothstep(0.34, 0.68, n);
  // the bank's top ragged, standing higher where it is thick
  float top = uHs * (0.25 + 1.9 * bank), y = max(p.y, 0.0);
  // (and a faint haze in the air above it, thinning with height)
  return uDens * exp(-y / top) * (0.12 + 0.88 * bank) + uHaze * exp(-y * 0.35);
}
void main() {
  float u = vUv.x, v = vUv.y;
  vec3 ro = vec3(0.0, 1.0, 0.0);
  vec3 rd = normalize(vec3((u - 0.5) * uAspect * uK, (uHor - v) * uK, 1.0));
  // (looking well up into the sky, the fog is far below the ray: nothing to draw there)
  if (rd.y > 0.2) { gl_FragColor = vec4(0.0); return; }
  float tW = rd.y < 0.0 ? ro.y / -rd.y : 1e4;
  float tMax = min(tW, 95.0), t0 = uNear;
  if (tMax <= t0) { gl_FragColor = vec4(0.0); return; }
  // forward scattering toward the moon (Henyey-Greenstein, g = 0.6), and a little all round
  float c = dot(rd, uMoonDir), g = 0.6;
  float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.08;
  vec3 lightIn = uAmb + uMoonCol * (0.1 + hg);
  // (a fixed, fine dither per pixel against banding: a changing one would shimmer, drawn this coarse)
  float jit = 0.3 + 0.4 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float T = 1.0; vec3 L = vec3(0.0);
  // the steps closer together near the shore and spreading out toward the horizon, but not so far
  // apart out there (where the long, level rays meet most of the fog) that the bank's top turns grainy
  float span = tMax - t0, ta = t0;
  for (int i = 0; i < ${N}; i++) {
    float x = (float(i) + 1.0) / ${N}.0, tb = t0 + span * x * sqrt(x);
    float ts = mix(ta, tb, jit);
    vec3 p = ro + rd * ts;
    float ds = tb - ta;
    // the fog thins near the shore: the near water stays clear
    float rho = density(p, uTime) * smoothstep(uNear, uNear * 4.0, ts);
    float a = 1.0 - exp(-rho * ds);
    vec3 li = lightIn;
    // the lighthouse's beam sweeping over the bank: the fog under its path lit, widening and fading
    // away from the headland (the lamp stands high above the fog; its light spills down onto it)
    if (uBeam > 0.0) {
      vec2 w = p.xz - uLamp.xz; float s = dot(w, uBeamDir.xz);
      if (s > 0.0) {
        vec2 q = w - uBeamDir.xz * s; float wd = 1.2 + s * 0.1;
        li += uBeamCol * uBeam * exp(-dot(q, q) / (wd * wd)) / (1.0 + s * 0.02) * smoothstep(0.0, 4.0, s);
      }
    }
    L += T * a * li;
    T *= 1.0 - a;
    ta = tb;
    if (T < 0.02) break;
  }
  gl_FragColor = vec4(L, 1.0 - T);
}`;

  // the softening pass: the marched fog, read back four times between its pixels
  const VS_SOFT = `attribute vec2 aPos; varying vec2 vT;
void main() { vT = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
  const FS_SOFT = `precision mediump float;
varying vec2 vT;
uniform sampler2D uF;
uniform vec2 uPx;
void main() {
  vec2 o = uPx * 0.5;
  gl_FragColor = 0.25 * (texture2D(uF, vT + vec2(-o.x, -o.y)) + texture2D(uF, vT + vec2(o.x, -o.y))
    + texture2D(uF, vT + vec2(-o.x, o.y)) + texture2D(uF, vT + vec2(o.x, o.y)));
}`;

  function noiseTex() {
    // a tiling value noise, a few octaves, 256 square
    const S = 256, out = new Uint8Array(S * S * 4);
    const lat = (n, seed) => { const a = new Float32Array(n * n); let s = seed; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; };
    const oct = [[8, 0.5, 11], [16, 0.27, 23], [32, 0.15, 37], [64, 0.08, 51]].map(([n, w, sd]) => ({ n, w, g: lat(n, sd) }));
    const sm = x => x * x * (3 - 2 * x);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 0;
      for (const o of oct) {
        const fx = x / S * o.n, fy = y / S * o.n, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
        const g = (i, j) => o.g[((j % o.n + o.n) % o.n) * o.n + ((i % o.n + o.n) % o.n)];
        v += o.w * ((g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty);
      }
      const k = (y * S + x) * 4;
      out[k] = out[k + 1] = out[k + 2] = Math.max(0, Math.min(255, Math.round(v * 255 / 1.0)));
      out[k + 3] = 255;
    }
    return { S, data: out };
  }

  function create() {
    let canvas = null, gl = null, ok = false, buf = null, tex = null;
    // (the softening pass: the fog is marched into rt, then drawn soft to the canvas; soft: false without it)
    let rt = null, rtTex = null, rtW = 0, rtH = 0, soft = null;
    const progs = {};
    // (a phone that takes the GPU back loses the context; when it is restored, empty, all is made again)
    function init() {
      if (gl) return ok;
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = 4;
      gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
      if (!gl) return (ok = false);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
      canvas.addEventListener('webglcontextrestored', () => { try { setup(); ok = true; } catch (e) { ok = false; } });
      setup();
      return (ok = true);
    }
    function setup() {
      for (const k of Object.keys(progs)) delete progs[k];
      rt = rtTex = null; rtW = rtH = 0; soft = null;
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const N = noiseTex();
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N.S, N.S, 0, gl.RGBA, gl.UNSIGNED_BYTE, N.data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    }
    function program(n) {
      if (progs[n]) return progs[n];
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, n === 'soft' ? VS_SOFT : VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, n === 'soft' ? FS_SOFT : FS(n)));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const U = name => (u[name] !== undefined ? u[name] : (u[name] = gl.getUniformLocation(p, name)));
      return (progs[n] = { p, U, a: gl.getAttribLocation(p, 'aPos') });
    }
    // the texture the fog is marched into, at the canvas's size (false if this device can't draw into one)
    function target(w, h) {
      if (soft === false) return false;
      if (!rt) {
        rt = gl.createFramebuffer(); rtTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, rtTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      if (rtW !== w || rtH !== h) {
        gl.bindTexture(gl.TEXTURE_2D, rtTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, rt);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rtTex, 0);
        const fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (!fine) return (soft = false);
        rtW = w; rtH = h;
      }
      return (soft = true);
    }
    /* o: { w, h (CSS px), scale, steps, t, hor (0..1 down the screen), K (perspective), dens, hs, haze, near,
           moon: [x, y] (0..1), moonCol, amb, beam: { at: [x, y] (0..1), dist, turn, col, k } } */
    function render(o) {
      try {
        if (!init()) return null;
        const w = Math.max(16, Math.round(o.w * o.scale)), h = Math.max(16, Math.round(o.h * o.scale));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const steps = Math.max(6, Math.min(40, Math.round(o.steps)));
        const P = program(steps), into = target(w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, into ? rt : null);
        gl.viewport(0, 0, w, h);
        gl.useProgram(P.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(P.a);
        gl.vertexAttribPointer(P.a, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        const asp = o.w / o.h, ray = (x, y) => { const v = [(x - 0.5) * asp * o.K, (o.hor - y) * o.K, 1]; const l = Math.hypot(...v); return v.map(c => c / l); };
        gl.uniform1i(P.U('uN'), 0);
        gl.uniform2f(P.U('uRes'), w, h);
        gl.uniform1f(P.U('uAspect'), asp);
        gl.uniform1f(P.U('uHor'), o.hor);
        gl.uniform1f(P.U('uTime'), o.t);
        gl.uniform1f(P.U('uK'), o.K);
        gl.uniform1f(P.U('uDens'), o.dens);
        gl.uniform1f(P.U('uHs'), o.hs);
        gl.uniform1f(P.U('uHaze'), o.haze);
        gl.uniform1f(P.U('uNear'), o.near);
        gl.uniform3fv(P.U('uMoonDir'), ray(o.moon[0], o.moon[1]));
        gl.uniform3fv(P.U('uMoonCol'), o.moonCol);
        gl.uniform3fv(P.U('uAmb'), o.amb);
        const B = o.beam;
        if (B) {
          const r = ray(B.at[0], B.at[1]), d = B.dist / r[2];
          gl.uniform3f(P.U('uLamp'), r[0] * d, 1 + r[1] * d, r[2] * d);
          // (turning as the beam drawn in the sky does: toward you as cos(turn) peaks, leftward as sin does)
          gl.uniform3f(P.U('uBeamDir'), -Math.sin(B.turn), 0, -Math.cos(B.turn));
          gl.uniform3fv(P.U('uBeamCol'), B.col);
          gl.uniform1f(P.U('uBeam'), B.k);
        } else gl.uniform1f(P.U('uBeam'), 0);
        gl.disable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (into) {
          // softened onto the canvas
          const S = program('soft');
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.useProgram(S.p);
          gl.enableVertexAttribArray(S.a);
          gl.vertexAttribPointer(S.a, 2, gl.FLOAT, false, 0, 0);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rtTex);
          gl.uniform1i(S.U('uF'), 0);
          gl.uniform2f(S.U('uPx'), 1 / w, 1 / h);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        return canvas;
      } catch (e) {
        ok = false;
        if (typeof Report !== 'undefined' && Report.error) Report.error('fog', e);
        return null;
      }
    }
    return { render, get ok() { return ok; } };
  }
  return { create };
})();
