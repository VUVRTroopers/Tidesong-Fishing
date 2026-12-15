/* Tidesong — WebGL lighting for painted sprites (fish and gear).
   LitGL.create() makes a lighting engine with its own WebGL canvas. Any painted canvas becomes a lit material:
   - its blurred silhouette is used as a height field, giving the body volume and curvature;
   - painted detail adds fine relief (scales, spots and fin rays catch the light);
   - a procedural scale texture adds micro-relief on the body;
   - lighting: wrap diffuse, Blinn-Phong specular (metallic for gold or silver fish), fresnel rim light,
     view-dependent iridescence, backlit translucent fins, soft occlusion at the silhouette,
     drifting water caustics and a periodic sheen sweep on rarer catches;
   - the tail half undulates in a swimming wave.
   The light (direction, key colour, ambient colour, rim colour) is given per call, so each lake lights its
   fish and gear in its own colours. FishGL wraps one engine for the fish; gear uses separate engines so
   their canvases do not resize back and forth every frame.
   Returns a canvas to drawImage from. Without WebGL it returns the flat painting instead. */
'use strict';

const LitGL = (() => {
  const VS = `attribute vec2 aPos; varying vec2 vUv; varying vec2 vFb;
void main() { vFb = aPos * 0.5 + 0.5; vUv = vec2(vFb.x, 1.0 - vFb.y); gl_Position = vec4(aPos, 0.0, 1.0); }`;

  // blur of the alpha channel; uCanvas = 1 when sampling the uploaded canvas (y down)
  const FS_BLUR = `
varying vec2 vUv; varying vec2 vFb;
uniform sampler2D uTex;
uniform vec2 uDir;
uniform float uCanvas;
float a(vec2 o) { vec2 c = (uCanvas > 0.5 ? vUv : vFb) + o; return uCanvas > 0.5 ? texture2D(uTex, c).a : texture2D(uTex, c).r; }
void main() {
  float s = a(vec2(0.0)) * 0.1585;
  s += (a(uDir) + a(-uDir)) * 0.1465;
  s += (a(uDir * 2.0) + a(-uDir * 2.0)) * 0.1155;
  s += (a(uDir * 3.0) + a(-uDir * 3.0)) * 0.0777;
  s += (a(uDir * 4.0) + a(-uDir * 4.0)) * 0.0446;
  s += (a(uDir * 5.0) + a(-uDir * 5.0)) * 0.0218;
  s += (a(uDir * 6.0) + a(-uDir * 6.0)) * 0.0091;
  gl_FragColor = vec4(vec3(s * 1.04), 1.0);
}`;

  const FS_LIGHT = `
varying vec2 vUv;
uniform sampler2D uSrc, uH;
uniform vec2 uPx;
uniform float uTime, uGloss, uShine, uIrid, uMetal, uScale, uBend, uBack, uCaust, uSweep, uSweepAt, uNorm, uDetail, uDel, uScaleSize;
uniform vec3 uRim, uLightDir, uKey, uAmb;
// shimmer forms: a five-stop colour map by brightness (uVar), a rainbow wash (uIri), glitter (uGlit)
uniform float uVar, uMix, uIri, uGlit;
uniform vec3 uM0, uM1, uM2, uM3, uM4, uGlitC;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec4 S(vec2 uv) { return texture2D(uSrc, uv); }
float Hh(vec2 uv) { return texture2D(uH, vec2(uv.x, 1.0 - uv.y)).r; }
void main() {
  vec2 uv = vUv;
  float tail = smoothstep(0.62, 0.08, uv.x);
  uv.y += sin(uv.x * 9.0 - uTime * 5.2) * uBend * tail;
  vec4 c = S(uv);
  if (c.a < 0.004) { gl_FragColor = vec4(0.0); return; }
  vec3 base = c.rgb;
  if (uVar > 0.5) {
    float l = clamp(lum(base) * 1.08, 0.0, 1.0);
    vec3 m = l < 0.25 ? mix(uM0, uM1, l * 4.0) : l < 0.5 ? mix(uM1, uM2, (l - 0.25) * 4.0) : l < 0.75 ? mix(uM2, uM3, (l - 0.5) * 4.0) : mix(uM3, uM4, (l - 0.75) * 4.0);
    if (uIri > 0.0) m = mix(m, hue(fract(l * 0.55 + uv.x * 0.9 + uv.y * 0.35 + uTime * 0.05)) * (0.28 + 0.92 * l), uIri);
    base = mix(m, base, uMix);
  }
  float h = Hh(uv);
  vec2 d = uPx * uDel;
  float hx = Hh(uv + vec2(d.x, 0.0)) - Hh(uv - vec2(d.x, 0.0));
  float hy = Hh(uv - vec2(0.0, d.y)) - Hh(uv + vec2(0.0, d.y));
  vec2 e = uPx * 1.5;
  float lx = lum(S(uv + vec2(e.x, 0.0)).rgb) - lum(S(uv - vec2(e.x, 0.0)).rgb);
  float ly = lum(S(uv - vec2(0.0, e.y)).rgb) - lum(S(uv + vec2(0.0, e.y)).rgb);
  // overlapping crescent scales: only the rim of each scale catches the light
  vec2 q = uv / (uPx * uScaleSize);
  q.x += mod(floor(q.y), 2.0) * 0.5;
  vec2 f = fract(q) - vec2(0.62, 0.5);
  float r = length(f * vec2(1.0, 1.15));
  float rim = exp(-pow((r - 0.5) / 0.08, 2.0)) * step(f.x, 0.05);
  vec2 sg = (f / max(r, 1e-3)) * rim;
  float body = smoothstep(0.3, 0.65, h) * step(0.9, c.a);
  vec2 slope = vec2(hx, hy) * uNorm + vec2(lx, ly) * uDetail - vec2(sg.x, -sg.y) * uScale * 0.22 * body;
  vec3 N = normalize(vec3(-slope, 1.0));
  vec3 L = normalize(uLightDir);
  vec3 Hv = normalize(L + vec3(0.0, 0.0, 1.0));
  float ndl = dot(N, L);
  vec3 diff = clamp(uAmb + uKey * ndl * 0.5, 0.0, 1.3);
  float spec = pow(max(dot(N, Hv), 0.0), uShine) * uGloss;
  float fres = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.2);
  vec3 iri = hue(fract(N.x * 0.7 + N.y * 0.45 + uv.x * 0.6 + uTime * 0.04));
  vec3 specCol = mix(vec3(1.0), clamp(base * 1.6 + 0.1, 0.0, 1.4), uMetal);
  specCol = mix(specCol, iri * 1.2, uIrid);
  vec3 col = base * diff;
  col += specCol * uKey * spec;
  col += uRim * fres * 0.55 * smoothstep(0.02, 0.25, h);
  col += iri * fres * uIrid * 0.55;
  float thin = (1.0 - smoothstep(0.12, 0.55, h)) * (0.6 + 0.4 * (1.0 - c.a));
  col += base * thin * uBack * 0.42;
  col *= mix(0.74, 1.0, smoothstep(0.04, 0.42, h));
  vec2 cp = uv * vec2(7.0, 4.5);
  float ca = sin(cp.x * 3.1 + uTime * 1.3 + sin(cp.y * 2.3 + uTime)) * sin(cp.y * 2.7 - uTime * 1.1 + sin(cp.x * 1.7 - uTime * 0.7));
  col += vec3(0.85, 1.0, 1.0) * pow(max(ca, 0.0), 3.0) * uCaust * smoothstep(0.25, 0.6, h);
  float sw = uSweepAt > -5.0 ? uSweepAt : fract(uTime * 0.16) * 2.6 - 0.8;
  col += mix(vec3(1.0, 0.98, 0.92), uKey, 0.5) * exp(-pow((uv.x + uv.y * 0.45 - sw) / 0.07, 2.0)) * uSweep * smoothstep(0.15, 0.5, h);
  if (uGlit > 0.0) {
    // glitter: a twinkling point of light in some of the cells of a fine grid laid over the body
    vec2 gp = uv * vec2(30.0, 30.0 * uPx.x / uPx.y), gi = floor(gp), gf = fract(gp);
    float rn = fract(sin(dot(gi, vec2(12.9898, 78.233))) * 43758.5453);
    vec2 dd = gf - (vec2(fract(rn * 7.13), fract(rn * 3.71)) * 0.6 + 0.2);
    float tw = pow(max(0.0, sin(uTime * (1.4 + rn * 2.6) + rn * 40.0)), 6.0);
    float star = 0.5 * (exp(-abs(dd.x) * 34.0 - abs(dd.y) * 5.0) + exp(-abs(dd.y) * 34.0 - abs(dd.x) * 5.0)) + exp(-dot(dd, dd) * 140.0);
    col += uGlitC * star * tw * uGlit * step(0.5, rn) * smoothstep(0.2, 0.5, h);
  }
  gl_FragColor = vec4(col * c.a, c.a);
}`;

  function create() {
    let gl = null, canvas = null, ok = false, tried = false, precision = 'mediump';
    let P = null, texSrc = null, hA = null, hB = null;
    let cw = 0, ch = 0;

    function shader(type, s) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
      return sh;
    }
    function program(fs) {
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, `precision ${precision} float;\n${fs}`));
      gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      const cache = {};
      return { p, u: n => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))) };
    }
    function newTex() {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function target(w, h) {
      const t = newTex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    }

    // the programs, the triangle and the textures: made on starting, and made again when a lost context returns
    function setup() {
      const hf = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      precision = hf && hf.precision > 0 ? 'highp' : 'mediump';
      P = { blur: program(FS_BLUR), light: program(FS_LIGHT) };
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      texSrc = newTex();
      hA = hB = null; cw = ch = 0;
    }
    /* A phone can take the GPU back (the app put away, memory running short) and give it back later: the
       context is lost and then restored, empty. The fish go unlit meanwhile and are lit again once it is
       back; one that hasn't come back a few seconds after the page is shown again is replaced. */
    let lostAt = 0;
    function init() {
      tried = true;
      if (/nogl/.test(location.hash)) return false;
      try {
        canvas = document.createElement('canvas');
        gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
        if (!gl) return false;
        setup();
        const mine = canvas;
        canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; lostAt = performance.now(); });
        canvas.addEventListener('webglcontextrestored', () => {
          if (canvas !== mine) return;
          try { setup(); ok = true; } catch (e) { ok = false; }
        });
        ok = true;
      } catch (e) { ok = false; gl = null; }
      return ok;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !tried) return;
      setTimeout(() => { if (!document.hidden && !ok && gl && gl.isContextLost() && performance.now() - lostAt > 2500) init(); }, 3000);
    });

    function size(w, h) {
      if (!ok || (w === cw && h === ch)) return;
      canvas.width = w; canvas.height = h; cw = w; ch = h;
      for (const t of [hA, hB]) if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }
      const hw = Math.max(1, Math.ceil(w / 2)), hh = Math.max(1, Math.ceil(h / 2));
      hA = target(hw, hh); hB = target(hw, hh);
    }

    function pass(pr, out, fn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
      gl.viewport(0, 0, out ? out.w : cw, out ? out.h : ch);
      gl.useProgram(pr.p);
      fn(pr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function bind(pr, unit, t, name) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(pr.u(name), unit); }

    /* Light a painted canvas with material M under light {dir, key, amb, rim}.
       o.still freezes motion (bend, caustics, sweep); o.rad sets the height-field blur radius in pixels. */
    function light(srcCanvas, M, t, Lt, o = {}) {
      if (!tried) init();
      if (!ok || gl.isContextLost()) return srcCanvas;
      const w = srcCanvas.width, h = srcCanvas.height;
      size(w, h);
      Lt = Lt || STUDIO;
      gl.bindTexture(gl.TEXTURE_2D, texSrc);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
      const rad = o.rad || Math.max(3, Math.min(w, h) * 0.05);
      const step = rad / 2 / 6;
      const d = Lt.dir, sway = Lt.sway === false ? 0 : Math.sin(t * 0.35) * 0.12;
      pass(P.blur, hA, pr => { bind(pr, 0, texSrc, 'uTex'); gl.uniform2f(pr.u('uDir'), step * 2 / w, 0); gl.uniform1f(pr.u('uCanvas'), 1); });
      pass(P.blur, hB, pr => { bind(pr, 0, hA.t, 'uTex'); gl.uniform2f(pr.u('uDir'), 0, step / hA.h); gl.uniform1f(pr.u('uCanvas'), 0); });
      pass(P.light, null, pr => {
        bind(pr, 0, texSrc, 'uSrc'); bind(pr, 1, hB.t, 'uH');
        gl.uniform2f(pr.u('uPx'), 1 / w, 1 / h);
        gl.uniform1f(pr.u('uTime'), t % 1000);
        // o.gloss, o.shine: a wet fish just out of the water is glossier, its highlights broader
        gl.uniform1f(pr.u('uGloss'), M.gloss * (o.gloss || 1)); gl.uniform1f(pr.u('uShine'), M.shine * (o.shine || 1)); gl.uniform1f(pr.u('uIrid'), M.irid);
        gl.uniform1f(pr.u('uMetal'), M.metal); gl.uniform1f(pr.u('uScale'), M.scale || 0); gl.uniform1f(pr.u('uBend'), o.still ? 0 : M.bend || 0);
        gl.uniform1f(pr.u('uBack'), M.back); gl.uniform1f(pr.u('uCaust'), o.still ? 0 : M.caust || 0); gl.uniform1f(pr.u('uSweep'), o.sweepAmt != null ? o.sweepAmt : o.still ? 0 : M.sweep || 0);
        // o.sweepAt: run the shine across at a set place (from about -0.8 to 1.8) instead of on its own timer
        gl.uniform1f(pr.u('uSweepAt'), o.sweepAt != null ? o.sweepAt : -10);
        gl.uniform1f(pr.u('uNorm'), M.norm); gl.uniform1f(pr.u('uDetail'), M.detail);
        gl.uniform1f(pr.u('uDel'), Math.max(1.5, rad * 0.45));
        gl.uniform1f(pr.u('uScaleSize'), Math.max(4, Math.min(w, h) * 0.05));
        // rimTo blends a scene's rim light toward the material's own (a fish carried from the lake into a menu)
        const rim = Lt.rim && Lt.rimTo != null ? Lt.rim.map((v, i) => v + (M.rim[i] - v) * Lt.rimTo) : Lt.rim || M.rim;
        gl.uniform3fv(pr.u('uRim'), rim);
        gl.uniform3f(pr.u('uLightDir'), d[0] + sway, d[1], d[2]);
        gl.uniform3fv(pr.u('uKey'), Lt.key); gl.uniform3fv(pr.u('uAmb'), Lt.amb);
        // a shimmer form's colour map and glitter
        const V = o.shimmer;
        gl.uniform1f(pr.u('uVar'), V && V.map ? 1 : 0);
        gl.uniform1f(pr.u('uMix'), V ? V.mix ?? 0.12 : 0); gl.uniform1f(pr.u('uIri'), V ? V.iri || 0 : 0);
        gl.uniform1f(pr.u('uGlit'), V ? V.glit || 0 : 0);
        gl.uniform3fv(pr.u('uGlitC'), V ? V.gc || [1, 1, 1] : [1, 1, 1]);
        const M5 = V && V.rgb ? V.rgb : [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (let i = 0; i < 5; i++) gl.uniform3fv(pr.u('uM' + i), M5[i]);
      });
      return canvas;
    }
    return { light, get ok() { if (!tried) init(); return ok; } };
  }

  /* Neutral light used for menus and the shop: soft white from the upper left. */
  const STUDIO = { dir: [-0.5, 0.62, 0.72], key: [1, 1, 1], amb: [0.64, 0.64, 0.64], rim: null };
  return { create, STUDIO };
})();

/* The fish: species materials on top of one lighting engine. */
const FishGL = (() => {
  const eng = LitGL.create();
  let src = null, sctx = null;
  const BASE = {
    common:    { gloss: 0.45, shine: 30, irid: 0.06, metal: 0.25, scale: 0.6, bend: 0.010, back: 0.5, caust: 0.10, sweep: 0.0, norm: 1.5, detail: 1.5, rim: [0.55, 0.68, 0.8] },
    rare:      { gloss: 0.55, shine: 36, irid: 0.10, metal: 0.30, scale: 0.6, bend: 0.010, back: 0.6, caust: 0.12, sweep: 0.16, norm: 1.6, detail: 1.6, rim: [0.55, 0.75, 1.0] },
    epic:      { gloss: 0.62, shine: 44, irid: 0.18, metal: 0.30, scale: 0.45, bend: 0.012, back: 1.0, caust: 0.14, sweep: 0.26, norm: 1.5, detail: 1.6, rim: [0.85, 0.7, 1.0] },
    legendary: { gloss: 0.50, shine: 24, irid: 0.16, metal: 0.10, scale: 0.0, bend: 0.0, back: 0.3, caust: 0.08, sweep: 0.34, norm: 1.3, detail: 1.6, rim: [1.0, 0.86, 0.5] },
    extreme:   { gloss: 0.95, shine: 52, irid: 0.22, metal: 0.80, scale: 0.0, bend: 0.008, back: 0.8, caust: 0.12, sweep: 0.42, norm: 1.6, detail: 2.4, rim: [1.0, 0.72, 0.38] },
  };
  const OVR = {
    salmon: { irid: 0.28, metal: 0.55 }, pomfret: { irid: 0.34, metal: 0.6, scale: 0.3 }, barracuda: { irid: 0.25, metal: 0.55 },
    catfish: { gloss: 0.72, shine: 20, scale: 0.0, detail: 1.0 }, crucian: { scale: 0.0, metal: 0.45, detail: 1.8 }, carp: { scale: 0.0, metal: 0.42, detail: 1.8 },
    tilapia: { scale: 0.2 }, puffer: { scale: 0.0, bend: 0.004, detail: 0.8 }, pike: { scale: 0.4 }, grouper: { scale: 0.0, detail: 1.1 },
    koi: { irid: 0.12, metal: 0.35, scale: 0.4 }, flyingfish: { bend: 0.0, scale: 0.0, irid: 0.34, gloss: 0.7, detail: 1.2 },
    bluegill: { scale: 0.3 }, perch: { scale: 0.35 }, mudskipper: { scale: 0.0, gloss: 0.62, shine: 24, detail: 1.2 },
    lanternfish: { metal: 0.5, irid: 0.22, scale: 0.2 }, clownfish: { scale: 0.0, gloss: 0.6, detail: 1.1 },
    snapper: { scale: 0.3, metal: 0.35, irid: 0.1 }, cod: { scale: 0.15, detail: 1.3 }, char: { scale: 0.2, irid: 0.12 },
    goldfish: { metal: 0.5, irid: 0.14, scale: 0.35, bend: 0.006 },
    bass: { scale: 0.35 }, eel: { scale: 0.0, gloss: 0.78, shine: 30, bend: 0.0, detail: 1.1 }, lionfish: { scale: 0.0, bend: 0.0, detail: 1.1 },
    sturgeon: { scale: 0.0, detail: 1.9, metal: 0.2 }, snakehead: { scale: 0.3 },
    angelfish: { scale: 0.0, bend: 0.0, irid: 0.3, metal: 0.45 }, betta: { irid: 0.34, metal: 0.3, scale: 0.2, bend: 0.0 },
    seahorse: { scale: 0.0, bend: 0.0, metal: 0.45, detail: 1.9 }, oarfish: { scale: 0.0, bend: 0.0, metal: 0.7, irid: 0.3 },
    swordfish: { scale: 0.0, metal: 0.55, irid: 0.22, bend: 0.006 },
    dolphin: { scale: 0.0, bend: 0.0, gloss: 0.85, shine: 42, metal: 0.05, irid: 0.04, back: 0.2, detail: 1.0, norm: 1.5 },
    roach: { irid: 0.22, metal: 0.5, scale: 0.35 }, tench: { scale: 0.0, gloss: 0.66, shine: 26, detail: 1.2 },
    killifish: { irid: 0.24, metal: 0.3, scale: 0.2 }, glassfish: { scale: 0.0, gloss: 0.9, shine: 50, irid: 0.3, metal: 0.2, back: 1.2, detail: 0.8 },
    tang: { scale: 0.0, gloss: 0.6, detail: 1.1 }, butterflyfish: { scale: 0.1, gloss: 0.6, detail: 1.1 },
    herring: { irid: 0.34, metal: 0.62, scale: 0.3 }, sculpin: { scale: 0.0, gloss: 0.4, detail: 1.6 },
    loach: { scale: 0.0, bend: 0.0, gloss: 0.72, shine: 28, detail: 1.2 }, paradise: { irid: 0.2, metal: 0.3, scale: 0.2 },
    gar: { scale: 0.0, detail: 1.8, metal: 0.25 }, archerfish: { metal: 0.45, irid: 0.14, scale: 0.3 },
    paddlefish: { scale: 0.0, gloss: 0.62, detail: 1.1 }, parrotfish: { scale: 0.2, irid: 0.16 },
    triggerfish: { scale: 0.0, detail: 1.2 }, halibut: { scale: 0.0, bend: 0.0, gloss: 0.5, detail: 1.5 },
    wolffish: { scale: 0.0, gloss: 0.55, detail: 1.3 }, tigerfish: { scale: 0.3, metal: 0.4 },
    axolotl: { scale: 0.0, bend: 0.0, gloss: 0.7, shine: 26, metal: 0.0, irid: 0.04, back: 0.9, detail: 1.0 },
    anglerfish: { scale: 0.0, bend: 0.0, gloss: 0.6, shine: 30, metal: 0.1, detail: 1.3 },
    mandarin: { scale: 0.0, irid: 0.24, gloss: 0.7, detail: 1.2 }, icefish: { scale: 0.0, irid: 0.3, metal: 0.3, back: 1.1, detail: 1.0 },
    flowerhorn: { scale: 0.2, irid: 0.2, metal: 0.35 },
  };
  // Series 2: silver fish shine and shimmer, slick ones gloss without scales, the clear ones (jellies, the
  // sea angel) let the light through, and anything not built like a fish keeps still in the shader
  Object.assign(OVR, {
    rudd: { scale: 0.3, irid: 0.14, metal: 0.4 }, bream: { scale: 0.2, metal: 0.35 }, dace: { irid: 0.3, metal: 0.58, scale: 0.3 }, chub: { scale: 0.2 },
    minnow: { scale: 0.2 }, gudgeon: { scale: 0.1, detail: 1.4 }, pumpkinseed: { scale: 0.2, irid: 0.16 }, bleak: { irid: 0.36, metal: 0.64, scale: 0.3 },
    crappie: { scale: 0.1, detail: 1.4 }, neon: { scale: 0.0, irid: 0.3, gloss: 0.7, detail: 1.1 }, glowlight: { scale: 0.0, back: 1.1, irid: 0.2, detail: 1.0 },
    hatchetfish: { metal: 0.6, irid: 0.3, scale: 0.2 }, guppy: { scale: 0.0, irid: 0.26, back: 0.9 }, pickerel: { scale: 0.2, detail: 1.5 },
    molly: { scale: 0.1, gloss: 0.6, irid: 0.14 }, damsel: { scale: 0.2, irid: 0.22, gloss: 0.65 }, chromis: { irid: 0.24, scale: 0.2 },
    anthias: { scale: 0.25, irid: 0.14 }, goby: { scale: 0.0, gloss: 0.62, detail: 1.2 }, blenny: { scale: 0.0, gloss: 0.6, detail: 1.1 },
    banggai: { scale: 0.0, metal: 0.4, irid: 0.16, detail: 1.2 }, sergeant: { scale: 0.2 }, wrasse: { scale: 0.3, irid: 0.2 },
    capelin: { irid: 0.26, metal: 0.5, scale: 0.25 }, haddock: { scale: 0.15, detail: 1.3 }, mackerel: { irid: 0.34, metal: 0.55, scale: 0.0 },
    pollock: { scale: 0.2 }, redfish: { scale: 0.3 }, medaka: { scale: 0.2, back: 0.8 }, bitterling: { irid: 0.3, metal: 0.45, scale: 0.2 },
    whitecloud: { scale: 0.1, irid: 0.18 }, ayu: { scale: 0.2, irid: 0.14 }, gourami: { scale: 0.0, irid: 0.22, metal: 0.35 },
    danio: { scale: 0.0, gloss: 0.6, detail: 1.2 }, garibaldi: { scale: 0.2, gloss: 0.62 }, sardine: { irid: 0.36, metal: 0.62, scale: 0.25 },
    seabream: { metal: 0.5, irid: 0.2, scale: 0.2 }, mullet: { metal: 0.4, scale: 0.25 },
    zander: { scale: 0.3 }, muskie: { scale: 0.2, detail: 1.5 }, orfe: { metal: 0.5, irid: 0.18, scale: 0.3 }, bowfin: { scale: 0.0, detail: 1.3 },
    piranha: { metal: 0.45, irid: 0.2, scale: 0.2 }, knifefish: { scale: 0.0, metal: 0.4, irid: 0.2, bend: 0.0 }, bichir: { scale: 0.0, detail: 1.8, bend: 0.0 },
    moray: { scale: 0.0, gloss: 0.7, shine: 26, bend: 0.0, detail: 1.2 }, boxfish: { scale: 0.0, bend: 0.0, gloss: 0.7, detail: 1.0 },
    idol: { scale: 0.0, bend: 0.0, gloss: 0.6, detail: 1.1 }, porcupinefish: { scale: 0.0, bend: 0.0, detail: 1.2 }, unicornfish: { scale: 0.0, detail: 1.1 },
    batfish: { scale: 0.0, bend: 0.0, gloss: 0.55 }, lumpfish: { scale: 0.0, bend: 0.0, detail: 1.4 }, monkfish: { scale: 0.0, gloss: 0.55, detail: 1.3 },
    ratfish: { scale: 0.0, bend: 0.0, irid: 0.34, metal: 0.4 }, lingcod: { scale: 0.0, detail: 1.4 }, hifin: { scale: 0.1, bend: 0.0 },
    giantgourami: { scale: 0.2 }, mekong: { scale: 0.0, gloss: 0.66, metal: 0.3 }, gurnard: { scale: 0.0, bend: 0.0, irid: 0.2, detail: 1.2 },
    johndory: { scale: 0.0, metal: 0.45, irid: 0.14, bend: 0.0 }, scorpionfish: { scale: 0.0, detail: 1.5 },
    conger: { scale: 0.0, gloss: 0.72, shine: 28, bend: 0.0, detail: 1.1 }, stargazer: { scale: 0.0, detail: 1.4 },
    pondjelly: { scale: 0.0, bend: 0.0, back: 1.4, gloss: 0.9, shine: 50, irid: 0.3, metal: 0.0, norm: 1.0, detail: 0.8 },
    goldentrout: { scale: 0.2, metal: 0.4, irid: 0.16 }, electriceel: { scale: 0.0, bend: 0.0, gloss: 0.76, shine: 30, detail: 1.1 },
    discus: { scale: 0.0, bend: 0.0, irid: 0.3 }, arapaima: { scale: 0.0, detail: 1.6 }, seadragon: { scale: 0.0, bend: 0.0, detail: 1.4, back: 1.0 },
    ribboneel: { scale: 0.0, bend: 0.0, gloss: 0.78, detail: 1.0 }, emperorangel: { scale: 0.0, bend: 0.0, irid: 0.2, gloss: 0.66 },
    cuttlefish: { scale: 0.0, bend: 0.0, irid: 0.3, gloss: 0.66, back: 1.0 }, humphead: { scale: 0.0, detail: 1.4 },
    seaangel: { scale: 0.0, bend: 0.0, back: 1.5, gloss: 0.9, shine: 50, irid: 0.34, metal: 0.0, norm: 1.0, detail: 0.8 },
    greenlandshark: { scale: 0.0, bend: 0.006, gloss: 0.5, metal: 0.05, irid: 0.04 },
    lionsmane: { scale: 0.0, bend: 0.0, back: 1.3, gloss: 0.85, shine: 46, irid: 0.24, metal: 0.0, norm: 1.0, detail: 0.9 },
    oranda: { scale: 0.0, bend: 0.0, metal: 0.3, irid: 0.16 }, butterflykoi: { scale: 0.0, bend: 0.0, metal: 0.55, irid: 0.2 },
    mahseer: { scale: 0.0, metal: 0.55, detail: 1.7 }, nautilus: { scale: 0.0, bend: 0.0, gloss: 0.8, shine: 44, metal: 0.2, irid: 0.2, detail: 1.2 },
    octopus: { scale: 0.0, bend: 0.0, gloss: 0.6, detail: 1.2 }, frogfish: { scale: 0.0, bend: 0.0, detail: 1.3 },
    fireflysquid: { scale: 0.0, bend: 0.0, back: 1.1, irid: 0.24, detail: 1.0 },
    mantaray: { gloss: 0.7, shine: 32, metal: 0.05, irid: 0.1 }, seaturtle: { detail: 1.8, metal: 0.05 },
    narwhal: { gloss: 0.78, shine: 40, metal: 0.05, irid: 0.04, back: 0.2, detail: 1.0 }, salamander: { gloss: 0.7, shine: 22, metal: 0.0, irid: 0.02, detail: 1.4 },
    gatecarp: { metal: 0.55, irid: 0.2, gloss: 0.75, shine: 40 }, molamola: { metal: 0.3, irid: 0.14, detail: 1.2 },
    opah: { metal: 0.5, irid: 0.26, gloss: 0.7, shine: 36 }, coelacanth: { metal: 0.15, irid: 0.14, detail: 1.7 },
    // the mermaid's skin must never look like metal
    mermaid: { gloss: 0.42, shine: 30, metal: 0.08, irid: 0.1, scale: 0.0, bend: 0.0, back: 0.5, detail: 0.7, norm: 0.7, rim: [0.7, 1.0, 0.92] },
    // the festival fish
    candybasslet: { scale: 0.1, gloss: 0.62, irid: 0.12 }, bluefin: { metal: 0.55, irid: 0.2, gloss: 0.72, shine: 36 },
    ranchu: { scale: 0.0, bend: 0.0, metal: 0.3, irid: 0.16 }, kissinggourami: { scale: 0.1, irid: 0.14, metal: 0.2 },
    cherrysalmon: { scale: 0.2, metal: 0.4, irid: 0.18 }, mahimahi: { scale: 0.0, metal: 0.45, irid: 0.32, gloss: 0.7 },
    sockeye: { scale: 0.15, metal: 0.2 }, barreleye: { scale: 0.1, bend: 0.0, gloss: 0.78, shine: 40, detail: 1.2 },
    auroratrout: { scale: 0.2, metal: 0.45, irid: 0.42, gloss: 0.7 },
    // Emberfern Caldera: armour reads as bone and enamel, sharks as skin, never as chrome
    knightia: { irid: 0.24, metal: 0.36, scale: 0.3 }, dapedium: { scale: 0.0, gloss: 0.8, shine: 46, metal: 0.2, irid: 0.16, detail: 1.8 },
    cephalaspis: { scale: 0.0, bend: 0.004, gloss: 0.5, metal: 0.12, detail: 1.8 }, climatius: { scale: 0.2, metal: 0.15 },
    priscacara: { scale: 0.3 }, pteraspis: { scale: 0.0, bend: 0.004, gloss: 0.7, shine: 40, metal: 0.04, irid: 0.06, detail: 1.3, rim: [0.3, 0.42, 0.7] },
    bothriolepis: { scale: 0.0, bend: 0.0, gloss: 0.5, metal: 0.1, detail: 1.8 }, stethacanthus: { scale: 0.0, gloss: 0.55, metal: 0.08, irid: 0.05 },
    hybodus: { scale: 0.0, gloss: 0.5, metal: 0.06, irid: 0.04 }, eusthenopteron: { scale: 0.15, metal: 0.15, irid: 0.1, detail: 1.7 },
    ammonite: { scale: 0.0, bend: 0.0, gloss: 0.82, shine: 46, metal: 0.25, irid: 0.36, detail: 1.3 },
    helicoprion: { scale: 0.0, gloss: 0.6, metal: 0.1, irid: 0.1 }, tiktaalik: { scale: 0.1, gloss: 0.58, shine: 26, metal: 0.05, irid: 0.04, detail: 1.6 },
    anomalocaris: { scale: 0.0, bend: 0.0, gloss: 0.72, shine: 38, metal: 0.08, irid: 0.12, detail: 1.3 }, xiphactinus: { scale: 0.3, metal: 0.6, irid: 0.22 },
    dunkleosteus: { gloss: 0.5, shine: 44, metal: 0.42, irid: 0.0, detail: 1.8 }, ichthyosaur: { gloss: 0.74, shine: 38, metal: 0.05, irid: 0.06, detail: 1.1 },
    plesiosaur: { bend: 0.0, gloss: 0.66, shine: 32, metal: 0.04, irid: 0.06, detail: 1.1 },
    megalodon: { gloss: 0.56, shine: 34, metal: 0.06, irid: 0.06, back: 0.5, detail: 1.3, rim: [1.0, 0.62, 0.36] },
  });
  const mat = id => Object.assign({}, BASE[SPECIES[id].rarity], OVR[id] || {});

  /* ---------- shimmer forms ----------
     A shimmering fish (see SHIMMER in js/data.js) is its own painting recoloured: its brightness mapped
     onto a palette of five colours (so its markings, shading and eyes all survive), a little of its own
     colour kept, sometimes a rainbow wash that shifts as it turns, and glitter twinkling over its body.
     Each kind's forms are chosen to stand apart from how it usually looks: a golden fish is never given
     a golden form. Commons and Rares have one form, Epics two, Legendary and Extreme fish three, the last
     of them Prismatic. The mermaid's forms are painted into her own drawing (her tail and its fins). */
  const STYLES = {
    gilded: { name: 'Gilded', map: ['#231304', '#7a4a12', '#d8a030', '#ffe08a', '#fffbe8'], mix: 0.12, glit: 0.9, gc: [1, 0.9, 0.55] },
    azure: { name: 'Azure', map: ['#020a1a', '#0a3a7a', '#2a8ae0', '#a8e0ff', '#f6fcff'], mix: 0.14, glit: 0.6, gc: [0.75, 0.92, 1] },
    rose: { name: 'Rose Quartz', map: ['#200814', '#7a2a4a', '#e07a9a', '#ffd0e0', '#fff7fa'], mix: 0.14, glit: 0.6, gc: [1, 0.85, 0.92] },
    jade: { name: 'Jade', map: ['#03120a', '#0e4a2e', '#2aa070', '#a8f0c8', '#f4fff8'], mix: 0.14, glit: 0.6, gc: [0.8, 1, 0.88] },
    ember: { name: 'Ember', map: ['#140402', '#6a1404', '#e0501a', '#ffb04a', '#fff2c0'], mix: 0.12, glit: 0.7, gc: [1, 0.8, 0.5] },
    moonsilver: { name: 'Moonsilver', map: ['#0c1014', '#4a5664', '#b4c0cc', '#eef4fa', '#ffffff'], mix: 0.1, iri: 0.12, glit: 0.8, gc: [0.9, 0.95, 1] },
    obsidian: { name: 'Obsidian', map: ['#000000', '#120e1a', '#36265a', '#a07ad8', '#f2e6ff'], mix: 0.1, glit: 0.8, gc: [0.85, 0.7, 1] },
    sunset: { name: 'Sunset', map: ['#1e0630', '#90285a', '#ff7040', '#ffd070', '#fff4e0'], mix: 0.12, glit: 0.7, gc: [1, 0.85, 0.6] },
    starlight: { name: 'Starlight', map: ['#03041a', '#151a5a', '#4a50d0', '#a8c4ff', '#ffffff'], mix: 0.08, glit: 1.6, gc: [0.85, 0.95, 1] },
    abyssal: { name: 'Abyssal', map: ['#00040a', '#002a3a', '#00a0b0', '#7affe8', '#eafffb'], mix: 0.1, glit: 1.2, gc: [0.5, 1, 0.92] },
    prismatic: { name: 'Prismatic', map: ['#100818', '#5a3a8a', '#c08ae0', '#ffe0f4', '#ffffff'], mix: 0.05, iri: 0.85, glit: 1.9, gc: [1, 1, 1] },
    // (the mermaid's, drawn by her own painting)
    m1: { name: 'Pearl', custom: 1, glit: 1, gc: [1, 0.94, 0.96] }, m2: { name: 'Abyssal', custom: 2, glit: 1.3, gc: [0.5, 1, 0.92] }, m3: { name: 'Prismatic', custom: 3, glit: 1.9, gc: [1, 1, 1] },
  };
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  for (const k in STYLES) if (STYLES[k].map) STYLES[k].rgb = STYLES[k].map.map(hexRGB);
  const POOL = ['gilded', 'azure', 'rose', 'jade', 'ember', 'moonsilver', 'obsidian', 'sunset'];
  // a kind's own colour, roughly: the average of its painting's well-coloured pixels
  const toneCache = {};
  function toneOf(id) {
    if (toneCache[id]) return toneCache[id];
    const c = document.createElement('canvas'); c.width = 64; c.height = 40;
    const x = c.getContext('2d');
    FishArt.drawFitted(x, id, 0.6, 32, 20, 62, 38, { fill: 1 });
    const d = x.getImageData(0, 0, 64, 40).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return (toneCache[id] = n ? [r / n / 255, g / n / 255, b / n / 255] : [0.5, 0.5, 0.5]);
  }
  const hsl = ([r, g, b]) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  };
  // how far a form's middle colour sits from the kind's own: hue (when both are coloured) and brightness
  function contrast(id, k) {
    const [h0, s0, l0] = hsl(toneOf(id)), [h1, s1, l1] = hsl(STYLES[k].rgb[2]);
    const dh = Math.min(Math.abs(h0 - h1), 1 - Math.abs(h0 - h1)) * 2 * Math.min(1, s0 * 2) * Math.min(1, s1 * 2);
    return dh + Math.abs(l0 - l1) * 0.5 + Math.abs(s0 - s1) * 0.3;
  }
  // the form that stands apart most, or (for variety between kinds) one of those nearly as distinct
  const hashOf = id => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; };
  const best = (id, list) => {
    const sc = list.map(k => [k, contrast(id, k)]).sort((a, b) => b[1] - a[1]), top = sc.filter(([, c]) => c >= sc[0][1] * 0.75);
    return top[hashOf(id + list.length) % top.length][0];
  };
  const formCache = {};
  /* The Emberfern fish were repainted after players had shimmering ones: they keep the forms they were
     first given, whatever their new colours would choose. */
  const PINNED = {
    knightia: ['sunset'], dapedium: ['sunset'], cephalaspis: ['azure'], climatius: ['azure'], priscacara: ['rose'], pteraspis: ['ember'],
    bothriolepis: ['azure'], stethacanthus: ['sunset'], hybodus: ['obsidian'], eusthenopteron: ['rose'], ammonite: ['jade'],
    helicoprion: ['sunset', 'abyssal'], tiktaalik: ['obsidian', 'starlight'], anomalocaris: ['azure', 'abyssal'], xiphactinus: ['gilded', 'abyssal'],
    dunkleosteus: ['moonsilver', 'starlight', 'prismatic'], ichthyosaur: ['gilded', 'abyssal', 'prismatic'],
    plesiosaur: ['gilded', 'abyssal', 'prismatic'], megalodon: ['gilded', 'abyssal', 'prismatic'],
  };
  function formsFor(id) {
    if (formCache[id]) return formCache[id];
    const n = formsOf(id);
    let ks;
    if (id === 'mermaid') ks = ['m1', 'm2', 'm3'];
    else if (PINNED[id]) ks = PINNED[id];
    else if (n === 1) ks = [best(id, POOL)];
    else if (n === 2) ks = [best(id, POOL), best(id, ['starlight', 'abyssal'])];
    else ks = [best(id, ['gilded', 'moonsilver']), best(id, ['starlight', 'abyssal']), 'prismatic'];
    return (formCache[id] = ks.map(k => STYLES[k]));
  }
  /* A kind's shimmer form v (1, 2, 3), or null for its ordinary self. */
  const shimmer = (id, v) => (v ? formsFor(id)[Math.min(v, formsOf(id)) - 1] || null : null);
  /* Without the GPU: the same colour map and glitter, on the painted canvas. */
  function recolor(c, V, t) {
    const x = c.getContext('2d'), w = c.width, h = c.height;
    if (V.rgb) {
      const img = x.getImageData(0, 0, w, h), d = img.data, M = V.rgb.map(a => a.map(v => v * 255)), mix = V.mix ?? 0.12, iri = V.iri || 0;
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        if (d[i + 3] < 3) continue;
        const l = Math.min(1, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255 * 1.08);
        const seg = Math.min(3, Math.floor(l * 4)), f = l * 4 - seg, A = M[seg], B = M[seg + 1];
        let r = A[0] + (B[0] - A[0]) * f, g = A[1] + (B[1] - A[1]) * f, b = A[2] + (B[2] - A[2]) * f;
        if (iri) {
          const hh = ((l * 0.55 + (p % w) / w * 0.9 + Math.floor(p / w) / h * 0.35 + t * 0.05) % 1) * 6, k = (0.28 + 0.92 * l) * 255;
          const rr = Math.min(1, Math.max(0, Math.abs(hh - 3) - 1)), gg = Math.min(1, Math.max(0, 2 - Math.abs(hh - 2))), bb = Math.min(1, Math.max(0, 2 - Math.abs(hh - 4)));
          r += (rr * k - r) * iri; g += (gg * k - g) * iri; b += (bb * k - b) * iri;
        }
        d[i] = r + (d[i] - r) * mix; d[i + 1] = g + (d[i + 1] - g) * mix; d[i + 2] = b + (d[i + 2] - b) * mix;
      }
      x.putImageData(img, 0, 0);
    }
    if (V.glit) {
      // glitter, twinkling over the body
      const n = Math.round(14 * V.glit), seed = (w * 31 + h) | 0;
      x.save(); x.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < n; i++) {
        const rx = ((Math.sin(seed + i * 12.9898) * 43758.5453) % 1 + 1) % 1, ry = ((Math.sin(seed + i * 78.233) * 12345.678) % 1 + 1) % 1;
        const tw = Math.pow(Math.max(0, Math.sin(t * (1.4 + (i % 5) * 0.5) + i * 2.1)), 6);
        if (tw < 0.05) continue;
        const px = (0.15 + rx * 0.7) * w, py = (0.2 + ry * 0.6) * h, r = Math.max(1.5, Math.min(w, h) * 0.035) * tw;
        x.fillStyle = `rgba(${V.gc.map(v => Math.round(v * 255)).join(',')},${tw})`;
        x.beginPath(); x.moveTo(px, py - r * 2); x.quadraticCurveTo(px, py, px + r * 2, py); x.quadraticCurveTo(px, py, px, py + r * 2); x.quadraticCurveTo(px, py, px - r * 2, py); x.quadraticCurveTo(px, py, px, py - r * 2); x.fill();
      }
      x.restore();
    }
  }

  /* Paint and light a species into a w×h (device pixel) canvas and return it.
     o.fit, o.fill: framing; o.still: no motion; o.light: scene light (studio light by default);
     o.gloss, o.shine: multiply the material's gloss and highlight tightness; o.sweepAt, o.sweepAmt: a
     shine run across the body at a set place and strength. */
  let enabled = true;
  function render(id, t, w, h, o = {}) {
    if (!src) { src = document.createElement('canvas'); sctx = src.getContext('2d', { willReadFrequently: false }); }
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (src.width !== w || src.height !== h) { src.width = w; src.height = h; }
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, w, h);
    // o.v: a shimmer form (see above)
    const V = shimmer(id, o.v);
    FishArt.variant = V && V.custom ? V.custom : 0;
    try { FishArt.drawFitted(sctx, id, t, w / 2, h / 2, w * (o.fit ?? 0.9), h * (o.fit ?? 0.86), { fill: o.fill }); } finally { FishArt.variant = 0; }
    if (!enabled || !eng.ok) { if (V) recolor(src, V, t); if (!enabled) return src; }
    return eng.light(src, mat(id), t, o.light, { still: o.still, gloss: o.gloss, shine: o.shine, sweepAt: o.sweepAt, sweepAmt: o.sweepAmt, shimmer: eng.ok ? V : null });
  }

  return {
    render, shimmer, formsFor, get ok() { return enabled && eng.ok; }, set enabled(v) { enabled = !!v; }, get enabled() { return enabled; },
    /* the name of a kind's shimmer form ("Gilded"), or '' */
    formName: (id, v) => { const V = shimmer(id, v); return V ? V.name : ''; },
  };
})();
