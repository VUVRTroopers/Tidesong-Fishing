/* The map of waters: one painted island, every water a corner of it (the map itself, its markers and
   panel, are built by game.js: see openMap). This draws the island, living:
   - the island is painted once, offline (tools/worldmap), into pictures in img/map/: the whole map,
     Emberfern Caldera's island (bare wet rock, then green) and its volcano;
   - a water not yet open lies greyed under drifting fog; the fog is two layers of mist and wisps
     sliding past each other inside that water's own outline (img/map/map-fog.png);
   - each open water has its hour on it: the aurora over Frostveil, fireflies and lanterns in the
     fen, Dragonmere's floating lanterns, the lighthouse beam at Sirensong, mist on Mistwillow,
     glitter in the lagoon, and Emberfern's lava, crater fire, ash plume and steam;
   - out at sea: wave marks, a sailing boat, a whale that surfaces and blows now and then;
   - a camera that can lean in on a water and back.
   Two moments: unlock(id), a water's fog breaking up and blowing away as its colour floods back, and
   emerge(), Emberfern rising out of the sea (glow, boiling, wet rock, the volcano pushing up, lava,
   then green). Both have a calm version for Reduce motion.
   World units: 1000 x 1150 (the painter's); the camera maps them to the canvas. */
window.WorldMap = (() => {
  'use strict';
  const W = 1000, H = 1150;
  // the baked pictures' layout (printed by tools/worldmap/bake.js)
  const META = {
    k: 1.2, edge: 'rgb(10,22,46)',
    ember: { x0: 730, y0: 505, w: 270, h: 405 },
    cone: { x0: 805, y0: 598, w: 180, h: 114 },
    masks: { k: 0.2, w: 200, h: 230, regions: {
      frostveil: { row: 0, box: [45, 0, 815, 495], c: [388, 215] },
      dragonmere: { row: 1, box: [445, 95, 880, 715], c: [672, 389] },
      lanternfen: { row: 2, box: [240, 325, 720, 790], c: [469, 556] },
      mistwillow: { row: 3, box: [5, 500, 590, 1060], c: [265, 785] },
      coralspire: { row: 4, box: [280, 615, 850, 1100], c: [591, 878] },
      sirensong: { row: 5, box: [0, 230, 355, 710], c: [168, 478] },
    } },
  };
  // where each water is fished: its marker
  const SPOTS = {
    mistwillow: { x: 300, y: 742 }, lanternfen: { x: 446, y: 548 }, coralspire: { x: 566, y: 968 },
    frostveil: { x: 372, y: 196 }, dragonmere: { x: 640, y: 372 }, sirensong: { x: 120, y: 486 }, emberfern: { x: 902, y: 792 },
  };
  const ISLE = { x: 886, y: 708, rx: 120, ry: 158 }; // Emberfern's island (its picture fades out beyond)
  const CRATER = { x: 882, y: 614 }, CONE_BASE = { x: 882, y: 690 };
  const LAVA = [
    [[874, 624], [866, 641], [855, 660], [842, 676], [826, 688], [808, 696], [793, 700]],
    [[891, 624], [899, 640], [905, 655], [913, 668]],
  ];
  const BASE = 'img/map/';
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function rnd(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* ---------- the pictures ---------- */
  const IMG = {};
  let loading = null;
  function load() {
    if (loading) return loading;
    const one = name => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error('map picture ' + name)); i.src = BASE + name; });
    loading = Promise.all([['base', 'map-base.webp'], ['ember', 'map-ember.webp'], ['wet', 'map-ember-wet.webp'], ['cone', 'map-cone.webp'], ['fog', 'map-fog.png']]
      .map(([k, n]) => one(n).then(i => { IMG[k] = i; })))
      .then(() => { api.ready = true; return true; })
      .catch(e => { loading = null; throw e; });
    return loading;
  }

  /* ---------- tileable noise, for the fog ---------- */
  const PERM = new Uint8Array(512);
  { const R = rnd(9001), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) PERM[i] = a[i & 255]; }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  function grad(h, x, y) { switch (h & 7) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y; case 4: return x; case 5: return -x; case 6: return y; default: return -y; } }
  // gradient noise that repeats every px by py cells
  function pnoise(x, y, px, py) {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
    const x0 = ((X % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((Y % py) + py) % py, y1 = (y0 + 1) % py;
    const h = (a, b) => PERM[PERM[a & 255] + (b & 255)];
    const u = fade(fx), v = fade(fy);
    const n00 = grad(h(x0, y0), fx, fy), n10 = grad(h(x1, y0), fx - 1, fy), n01 = grad(h(x0, y1), fx, fy - 1), n11 = grad(h(x1, y1), fx - 1, fy - 1);
    return mix(mix(n00, n10, u), mix(n01, n11, u), v);
  }
  function pfbm(x, y, px, py, oct) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * pnoise(x * f, y * f, px * f, py * f); f *= 2; a *= 0.5; } return s; }
  // a square texture of fog that tiles: alpha and light from the noise (lit from the upper left)
  function fogTexture(size, px, py, oct, seed, shape) {
    const c = canvasOf(size, size), g = c.getContext('2d'), img = g.createImageData(size, size), D = img.data;
    const sx = px / size, sy = py / size, F = new Float32Array(size * size);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) F[j * size + i] = pfbm(i * sx + seed, j * sy + seed * 0.7, px, py, oct);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const v = F[j * size + i], up = F[((j - 3 + size) % size) * size + ((i - 3 + size) % size)];
      const [a, lit] = shape(v, v - up), o = (j * size + i) * 4;
      D[o] = mix(150, 248, lit); D[o + 1] = mix(160, 250, lit); D[o + 2] = mix(178, 253, lit); D[o + 3] = Math.round(clamp(a) * 255);
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  let TEX = null;
  function textures() {
    if (TEX) return TEX;
    TEX = {
      // the body of the fog: soft, billowing, lit on top
      mist: fogTexture(256, 4, 4, 4, 3.3, (v, d) => [0.12 + 0.88 * sstep(-0.22, 0.4, v), clamp(0.6 + d * 3 + v * 0.35)]),
      // long thin wisps streaming over it
      wisp: fogTexture(256, 3, 9, 4, 11.1, (v, d) => [sstep(0.04, 0.42, v) * 0.9, clamp(0.7 + d * 4)]),
      // blotches that eat the fog away as it lifts
      erode: fogTexture(128, 4, 4, 4, 27.5, v => [sstep(-0.3, 0.3, v), 1]),
    };
    return TEX;
  }

  /* ---------- small lights, drawn once and reused ---------- */
  const glowCache = new Map();
  function glowSprite(rgb) {
    let c = glowCache.get(rgb);
    if (c) return c;
    c = canvasOf(64, 64);
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.25, `rgba(${rgb},0.55)`); gr.addColorStop(0.6, `rgba(${rgb},0.14)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    glowCache.set(rgb, c);
    return c;
  }
  let PUFF = null;
  function puffSprite() {
    if (PUFF) return PUFF;
    const c = canvasOf(96, 96), g = c.getContext('2d'), gr = g.createRadialGradient(40, 38, 4, 48, 48, 48);
    gr.addColorStop(0, 'rgba(250,250,252,0.95)'); gr.addColorStop(0.45, 'rgba(226,230,238,0.6)'); gr.addColorStop(1, 'rgba(200,206,216,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    return (PUFF = c);
  }

  let STEAM = null;
  function steamSprite() {
    if (STEAM) return STEAM;
    const c = canvasOf(96, 96), g = c.getContext('2d'), gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, 'rgba(244,244,246,0.7)'); gr.addColorStop(0.4, 'rgba(236,238,242,0.4)'); gr.addColorStop(0.75, 'rgba(230,232,238,0.12)'); gr.addColorStop(1, 'rgba(230,232,238,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    return (STEAM = c);
  }
  let ASH = null;
  function ashSprite() {
    if (ASH) return ASH;
    const c = canvasOf(96, 96), g = c.getContext('2d'), gr = g.createRadialGradient(46, 46, 4, 48, 48, 48);
    gr.addColorStop(0, 'rgba(84,74,74,0.95)'); gr.addColorStop(0.5, 'rgba(104,94,94,0.55)'); gr.addColorStop(1, 'rgba(120,112,112,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    return (ASH = c);
  }

  /* ---------- sea life, placed once ---------- */
  const WAVES = (() => {
    const R = rnd(77), out = [];
    while (out.length < 46) {
      const x = R() * W, y = R() * H;
      if (Math.hypot(x - 450, (y - 580) * 0.8) < 480 || Math.hypot((x - ISLE.x) / 1.2, (y - ISLE.y) / 1.3) < 150) continue;
      out.push({ x, y, w: 5 + R() * 6, p: R() * 6.28, s: 0.5 + R() * 0.8 });
    }
    return out;
  })();
  const FLIES = (() => { const R = rnd(5), out = []; for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = 12 + R() * 88; out.push({ x: 446 + Math.cos(a) * d, y: 548 + Math.sin(a) * d * 0.8, r: 3 + R() * 6, f: 0.3 + R() * 0.6, p: R() * 6.28 }); } return out; })();
  const LANTERNS = (() => { const R = rnd(8), out = []; for (let i = 0; i < 16; i++) out.push({ a: R() * 6.28, d: 22 + R() * 30, s: (R() < 0.5 ? -1 : 1) * (0.02 + R() * 0.03), p: R() * 6.28 }); return out; })();
  const POSTS = [[380, 596], [404, 576], [424, 558], [478, 566], [470, 512], [412, 512]];
  const GLINTS = (() => { const R = rnd(13), out = []; for (let i = 0; i < 30; i++) { const a = Math.PI * (0.1 + R() * 0.8), d = 20 + R() * 62; out.push({ x: 566 + Math.cos(a) * d * 1.2, y: 978 + Math.sin(a) * d * 0.5 - 10, p: R() * 6.28, f: 0.6 + R() * 1.2 }); } return out; })();
  const MISTS = (() => { const R = rnd(3), out = []; for (let i = 0; i < 7; i++) out.push({ x: 248 + R() * 108, y: 712 + R() * 62, rx: 24 + R() * 22, ry: 6 + R() * 4, p: R() * 6.28 }); return out; })();
  // the region's own lights' colour and size (a wide soft glow round each open water)
  const HALO = {
    dragonmere: [[640, 370, 66, '255,96,116', 0.2], [640, 368, 26, '255,206,196', 0.2]],
    lanternfen: [[446, 552, 62, '255,172,112', 0.15]],
    mistwillow: [[300, 742, 72, '255,238,204', 0.16]],
    coralspire: [[566, 968, 82, '192,255,240', 0.16]],
    sirensong: [[104, 486, 66, '194,184,255', 0.18]],
    frostveil: [[372, 196, 70, '170,236,255', 0.12]],
    emberfern: [[884, 664, 80, '255,140,60', 0.18]],
  };

  /* ================= a map on a canvas ================= */
  function create(canvas) {
    const g = canvas.getContext('2d');
    const R = {
      w: 1, h: 1, dpr: 1, bottom: 0, t: Math.random() * 100,
      cam: { x: 470, y: 575, k: 0.5 }, rest: { x: 470, y: 575, k: 0.5 }, tween: null,
      locked: [], fresh: [], ember: 'hidden', calm: false, lite: false,
      ground: null, groundKey: '', gk: 1, regions: {}, anims: [], lightA: {}, emberFx: null, dirty: true,
    };
    const lightOn = id => (R.lightA[id] == null ? (R.locked.includes(id) || R.fresh.includes(id) ? 0 : 1) : R.lightA[id]);

    /* ----- the camera: the rest view fits the island into what is left above the phone's card ----- */
    function fitFor(ember) {
      const bx0 = 30, bx1 = ember ? 1000 : 852, by0 = 14, by1 = 1112, vh = Math.max(40, R.h - R.bottom);
      const k = Math.min(R.w / (bx1 - bx0), vh / (by1 - by0));
      return { x: (bx0 + bx1) / 2, y: (by0 + by1) / 2, k };
    }
    R.layout = (w, h, dpr, opts = {}) => {
      R.w = Math.max(1, w); R.h = Math.max(1, h); R.dpr = dpr; R.bottom = opts.bottom || 0;
      canvas.width = Math.round(R.w * dpr); canvas.height = Math.round(R.h * dpr);
      R.rest = fitFor(R.ember !== 'hidden');
      if (!R.tween) R.cam = { ...R.rest };
      // the painted ground is kept at about the size it is shown (a little more, for leaning in)
      const want = clamp(R.rest.k * dpr * 1.35, 0.45, META.k);
      if (!R.ground || Math.abs(want - R.gk) > 0.12) { R.gk = want; R.dirty = true; }
    };
    // world → css pixels on the canvas
    R.toScreen = (x, y) => [R.w / 2 + (x - R.cam.x) * R.cam.k, (R.h - R.bottom) / 2 + (y - R.cam.y) * R.cam.k];
    R.moving = () => !!R.tween;
    function moveCamera(to, ms, done) {
      if (R.calm || ms <= 0) { R.cam = { ...to }; R.tween = null; if (done) done(); return; }
      R.tween = { from: { ...R.cam }, to, t: 0, ms, done };
    }
    function stepCamera(dt) {
      const T = R.tween;
      if (!T) return;
      T.t += dt * 1000;
      const u = ease(clamp(T.t / T.ms));
      // (zoom moves on a log scale so it feels even)
      R.cam = { x: mix(T.from.x, T.to.x, u), y: mix(T.from.y, T.to.y, u), k: Math.exp(mix(Math.log(T.from.k), Math.log(T.to.k), u)) };
      if (T.t >= T.ms) { R.tween = null; R.cam = { ...T.to }; if (T.done) T.done(); }
    }
    // lean in on a point of the map, keeping the edges of the island in sight
    const leanOn = (x, y, zoom) => ({ x: mix(R.rest.x, x, 0.65), y: mix(R.rest.y, y, 0.65), k: R.rest.k * zoom });

    /* ----- what is open: the ground (the map with its closed waters greyed) is rebuilt only when that changes ----- */
    R.state = s => {
      const key = JSON.stringify([s.locked, s.fresh, s.ember]);
      R.locked = s.locked.slice(); R.fresh = s.fresh.slice(); R.ember = s.ember; R.here = s.here;
      if (key !== R.stateKey) { R.stateKey = key; R.dirty = true; R.lightA = {}; }
      R.rest = fitFor(R.ember !== 'hidden');
      if (!R.tween) R.cam = { ...R.rest };
    };
    let grey = null;
    function greyOf(gw, gh) {
      if (grey && grey.width === gw) return grey;
      grey = canvasOf(gw, gh);
      const q = grey.getContext('2d');
      q.drawImage(IMG.base, 0, 0, gw, gh);
      // all colour out, then a cold, pale wash: a water still under fog
      q.globalCompositeOperation = 'saturation'; q.fillStyle = '#808080'; q.fillRect(0, 0, gw, gh);
      q.globalCompositeOperation = 'multiply'; q.fillStyle = 'rgb(150,156,170)'; q.fillRect(0, 0, gw, gh);
      q.globalCompositeOperation = 'lighter'; q.fillStyle = 'rgb(62,68,82)'; q.fillRect(0, 0, gw, gh);
      return grey;
    }
    // a region's greyed ground, cut to its outline (over the whole map, or just its box)
    function greyCut(ids, gw, gh, box) {
      const k = gw / W, M = META.masks, [bx0, by0, bx1, by1] = box || [0, 0, W, H];
      const c = canvasOf((bx1 - bx0) * k, (by1 - by0) * k), q = c.getContext('2d');
      for (const id of ids) {
        const r = M.regions[id];
        if (!r) continue;
        q.drawImage(IMG.fog, 0, r.row * M.h, M.w, M.h, -bx0 * k, -by0 * k, W * k, H * k);
      }
      q.globalCompositeOperation = 'source-in';
      q.drawImage(greyOf(gw, gh), bx0 * k, by0 * k, (bx1 - bx0) * k, (by1 - by0) * k, 0, 0, c.width, c.height);
      return c;
    }
    function buildGround() {
      R.dirty = false;
      const gw = Math.round(W * R.gk), gh = Math.round(H * R.gk), k = R.gk;
      if (!R.ground || R.ground.width !== gw) R.ground = canvasOf(gw, gh);
      const q = R.ground.getContext('2d');
      q.globalCompositeOperation = 'source-over';
      q.drawImage(IMG.base, 0, 0, gw, gh);
      if (R.locked.length) q.drawImage(greyCut(R.locked, gw, gh), 0, 0);
      if (R.ember === 'shown') drawEmberStill(q, k);
      // the waters about to open keep their own grey, so it can lift
      R.regions = {};
      for (const id of R.fresh) {
        const box = META.masks.regions[id] && META.masks.regions[id].box;
        if (box) R.regions[id] = { grey: greyCut([id], gw, gh, box), box, greyA: 1 };
      }
      grey = null; // (made again if it is needed)
    }
    function drawEmberStill(q, k) {
      const E = META.ember, C = META.cone;
      q.drawImage(IMG.ember, E.x0 * k, E.y0 * k, E.w * k, E.h * k);
      q.drawImage(IMG.cone, C.x0 * k, C.y0 * k, C.w * k, C.h * k);
    }

    /* ----- fog ----- */
    const FOG_K = 0.36;
    function fogOf(id) {
      let F = R.fogs && R.fogs[id];
      if (F) return F;
      const r = META.masks.regions[id], M = META.masks;
      if (!r) return null;
      const [bx0, by0, bx1, by1] = r.box, fw = Math.round((bx1 - bx0) * FOG_K), fh = Math.round((by1 - by0) * FOG_K);
      // its outline, a little wider than its greyed ground, so the fog spills softly over the edge
      const mask = canvasOf(fw, fh), mq = mask.getContext('2d');
      const src = [bx0 * M.k, r.row * M.h + by0 * M.k, (bx1 - bx0) * M.k, (by1 - by0) * M.k];
      mq.drawImage(IMG.fog, ...src, 0, 0, fw, fh);
      mq.save(); mq.translate((r.c[0] - bx0) * FOG_K, (r.c[1] - by0) * FOG_K); mq.scale(1.07, 1.07); mq.translate(-(r.c[0] - bx0) * FOG_K, -(r.c[1] - by0) * FOG_K);
      mq.drawImage(IMG.fog, ...src, 0, 0, fw, fh); mq.restore();
      // the same outline, filled with the fog's own colour (its soft body)
      const body = canvasOf(fw, fh), bq = body.getContext('2d');
      bq.drawImage(mask, 0, 0); bq.globalCompositeOperation = 'source-in'; bq.fillStyle = 'rgb(198,206,220)'; bq.fillRect(0, 0, fw, fh);
      // and its shadow, cast on the ground below and to the right of it
      const shade = canvasOf(fw, fh), sq = shade.getContext('2d');
      sq.drawImage(mask, 0, 0); sq.globalCompositeOperation = 'source-in'; sq.fillStyle = 'rgb(14,22,36)'; sq.fillRect(0, 0, fw, fh);
      F = { id, box: r.box, c: r.c, mask, body, shade, cv: canvasOf(fw, fh), seed: id.length * 37 + id.charCodeAt(1) };
      (R.fogs = R.fogs || {})[id] = F;
      return F;
    }
    function pattern(F, q, name, tex, scale, ox, oy) {
      const P = F.pats || (F.pats = {});
      const p = P[name] || (P[name] = q.createPattern(tex, 'repeat'));
      if (p.setTransform) p.setTransform(new DOMMatrix([scale, 0, 0, scale, ox, oy]));
      return p;
    }
    // one water's fog, drawn into its own small canvas: body, mist and wisps, cut to its outline
    function paintFog(F, lift) {
      const T = textures(), q = F.cv.getContext('2d'), fw = F.cv.width, fh = F.cv.height, t = R.t, [bx0, by0] = F.box;
      const wx = x => (x - bx0) * FOG_K, wy = y => (y - by0) * FOG_K;
      q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, fw, fh);
      q.globalAlpha = 0.34; q.drawImage(F.body, 0, 0);
      const ms = 560 * FOG_K / 256, ws = 720 * FOG_K / 256;
      q.globalAlpha = 0.7 + 0.08 * Math.sin(t * 0.3 + F.seed);
      q.fillStyle = pattern(F, q, 'mist', T.mist, ms, wx(t * 3.2 + F.seed), wy(t * 1.1)); q.fillRect(0, 0, fw, fh);
      q.globalAlpha = 0.5;
      q.fillStyle = pattern(F, q, 'wisp', T.wisp, ws, wx(-t * 5.4 - F.seed * 2), wy(t * 0.6 + F.seed)); q.fillRect(0, 0, fw, fh);
      if (lift > 0) {
        // lifting: blotches open in it, wider and wider
        q.globalCompositeOperation = 'destination-out';
        const es = 300 * FOG_K / 128;
        for (let n = lift; n > 0; n -= 1) { q.globalAlpha = Math.min(1, n); q.fillStyle = pattern(F, q, 'erode', T.erode, es, wx(F.seed * 3 + t * 2), wy(F.seed)); q.fillRect(0, 0, fw, fh); }
      }
      q.globalCompositeOperation = 'destination-in'; q.globalAlpha = 1;
      q.drawImage(F.mask, 0, 0);
      q.globalCompositeOperation = 'source-over';
    }
    function drawFog(F, alpha, scale) {
      const [bx0, by0, bx1, by1] = F.box;
      g.save();
      g.globalAlpha = alpha;
      if (scale !== 1) { g.translate(F.c[0], F.c[1]); g.scale(scale, scale); g.translate(-F.c[0], -F.c[1]); }
      g.globalAlpha = alpha * 0.28; g.drawImage(F.shade, bx0 + 7, by0 + 10, bx1 - bx0, by1 - by0);
      g.globalAlpha = alpha; g.drawImage(F.cv, bx0, by0, bx1 - bx0, by1 - by0);
      g.restore();
    }

    /* ----- the lights of the open waters, and life at sea ----- */
    const sprite = (rgb, x, y, r, a) => { if (a <= 0.003) return; g.globalAlpha = a; g.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2); };
    function drawSea(t) {
      g.save();
      g.lineCap = 'round'; g.lineWidth = 1.1; g.strokeStyle = 'rgb(206,232,244)';
      for (const w of WAVES) {
        const a = 0.08 + 0.2 * Math.pow(Math.sin(t * w.s + w.p) * 0.5 + 0.5, 2), x = w.x + Math.sin(t * 0.25 + w.p) * 2.5, y = w.y;
        g.globalAlpha = a; g.beginPath(); g.moveTo(x - w.w, y); g.quadraticCurveTo(x - w.w / 2, y - w.w * 0.45, x, y); g.quadraticCurveTo(x + w.w / 2, y - w.w * 0.45, x + w.w, y); g.stroke();
      }
      g.globalAlpha = 1;
      // a sailing boat, tacking slowly about the north-east
      { const a = t * 0.07, bx = 850 + Math.cos(a) * 46, by = 214 + Math.sin(a) * 20, dir = -Math.sin(a) >= 0 ? 1 : -1, bob = Math.sin(t * 1.7) * 0.6;
        g.save(); g.translate(bx, by + bob); g.scale(dir, 1);
        g.strokeStyle = 'rgba(220,236,244,0.38)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-6, 2); g.quadraticCurveTo(-20, 7, -32, 4); g.moveTo(-6, 3); g.quadraticCurveTo(-17, 11, -28, 13); g.stroke();
        g.fillStyle = 'rgba(6,14,24,0.35)'; g.beginPath(); g.ellipse(2, 3, 9, 2.6, 0, 0, 7); g.fill();
        g.fillStyle = '#7a5434'; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.lineTo(5, 3); g.lineTo(-6, 3); g.closePath(); g.fill();
        const fill = 0.15 * Math.sin(t * 0.9);
        g.fillStyle = '#f2ead8'; g.beginPath(); g.moveTo(0, -1); g.lineTo(0, -15); g.quadraticCurveTo(5 + fill * 8, -9, 8, -2); g.closePath(); g.fill();
        g.fillStyle = '#d8cdb4'; g.beginPath(); g.moveTo(-1, -2); g.lineTo(-1, -11); g.quadraticCurveTo(-5 - fill * 6, -6, -7, -2); g.closePath(); g.fill();
        g.restore(); }
      // a whale: up, a blow, and down again
      { const cyc = (t % 26) / 26, up = sstep(0, 0.08, cyc) * (1 - sstep(0.3, 0.38, cyc)), wx = 846 + cyc * 40, wy = 1010 - cyc * 8;
        if (up > 0.01) {
          g.save(); g.globalAlpha = up;
          g.strokeStyle = 'rgba(220,236,244,0.4)'; g.lineWidth = 1; g.beginPath(); g.ellipse(wx, wy, 19, 7, -0.2, 0, 7); g.stroke();
          g.fillStyle = 'rgba(6,14,24,0.3)'; g.beginPath(); g.ellipse(wx + 2, wy + 2, 15, 5, -0.2, 0, 7); g.fill();
          g.fillStyle = '#2c4a62'; g.beginPath(); g.ellipse(wx, wy, 14, 4.4, -0.2, 0, 7); g.fill();
          g.fillStyle = '#4e7290'; g.beginPath(); g.ellipse(wx - 2, wy - 1.4, 9, 2, -0.2, 0, 7); g.fill();
          const blow = sstep(0.06, 0.12, cyc) * (1 - sstep(0.16, 0.26, cyc));
          if (blow > 0) { for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3, h = 6 + blow * 10; g.globalAlpha = up * blow * 0.7; g.fillStyle = 'rgb(232,244,250)'; g.beginPath(); g.arc(wx - 7 + Math.cos(a - 1.57) * h * 0.5, wy - 3 - h + Math.abs(a) * 3, 1.2 + blow, 0, 7); g.fill(); } }
          g.restore();
        } }
      g.restore();
    }
    function drawAurora(t, a) {
      if (a <= 0.01) return;
      g.save(); g.globalCompositeOperation = 'screen'; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let r = 0; r < 3; r++) {
        g.beginPath();
        for (let i = 0; i <= 44; i++) { const x = 120 + i * 13.6, y = 66 + r * 26 + Math.sin(i * 0.3 + r * 1.3 + t * 0.35) * 16 + Math.sin(i * 0.09 - t * 0.12) * 18; i ? g.lineTo(x, y) : g.moveTo(x, y); }
        const col = r === 1 ? '170,124,255' : '112,255,192';
        for (const [lw, al] of [[34, 0.05], [22, 0.07], [12, 0.08]]) { g.strokeStyle = `rgba(${col},${al * a * (0.8 + 0.2 * Math.sin(t * 0.7 + r))})`; g.lineWidth = lw; g.stroke(); }
      }
      g.restore();
    }
    function drawLights(t) {
      g.save(); g.globalCompositeOperation = 'screen';
      for (const id in HALO) {
        const on = id === 'emberfern' ? (R.ember === 'shown' ? 1 : R.emberFx ? R.emberFx.lights : 0) : lightOn(id);
        if (on <= 0) continue;
        for (const [x, y, r, c, a] of HALO[id]) sprite(c, x, y, r, a * on * (0.88 + 0.12 * Math.sin(t * 0.8 + x)));
      }
      // fireflies over the fen, and its lantern posts
      const fen = lightOn('lanternfen');
      if (fen > 0) {
        for (const f of FLIES) { const x = f.x + Math.sin(t * f.f + f.p) * f.r, y = f.y + Math.cos(t * f.f * 0.7 + f.p) * f.r * 0.6, tw = Math.pow(Math.sin(t * 2.2 * f.f + f.p) * 0.5 + 0.5, 3); sprite('222,255,140', x, y, 3.2, (0.25 + 0.75 * tw) * fen); }
        for (const [x, y] of POSTS) sprite('255,192,112', x, y, 8.5, (0.42 + 0.08 * Math.sin(t * 9 + x)) * fen);
      }
      // Dragonmere's lanterns drifting on the lake
      const dra = lightOn('dragonmere');
      if (dra > 0) for (const l of LANTERNS) { const a = l.a + t * l.s; sprite('255,172,84', 640 + Math.cos(a) * l.d * 1.1, 372 + Math.sin(a) * l.d * 0.85, 4.6, (0.65 + 0.2 * Math.sin(t * 3 + l.p)) * dra); }
      // the lagoon's glitter
      const cor = lightOn('coralspire');
      if (cor > 0) for (const s of GLINTS) { const tw = Math.pow(Math.max(0, Math.sin(t * s.f + s.p)), 8); if (tw > 0.02) sprite('255,255,240', s.x, s.y, 2.6, tw * cor); }
      // Sirensong's lighthouse, its beam sweeping out to sea
      const sir = lightOn('sirensong');
      if (sir > 0) {
        const lx = 96, ly = 403, a = t * 0.5;
        const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 125); gr.addColorStop(0, `rgba(255,242,204,${0.4 * sir})`); gr.addColorStop(1, 'rgba(255,242,204,0)');
        g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 125, a - 0.2, a + 0.2); g.closePath(); g.fill();
        sprite('255,244,210', lx, ly, 7, 0.9 * sir);
      }
      g.restore();
      // mist lying on Mistwillow Pond
      const mis = lightOn('mistwillow');
      if (mis > 0) {
        g.save();
        for (const m of MISTS) { const x = m.x + Math.sin(t * 0.12 + m.p) * 9; g.globalAlpha = (0.12 + 0.05 * Math.sin(t * 0.3 + m.p)) * mis; g.drawImage(puffSprite(), x - m.rx, m.y - m.ry, m.rx * 2, m.ry * 2); }
        g.restore();
      }
      drawAurora(t, lightOn('frostveil'));
    }
    // Emberfern's fire: lava running down to the sea, the crater, ash, steam where the lava meets the water
    function drawEmberLife(t, a, lavaRun) {
      if (a <= 0.01) return;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      LAVA.forEach((L, i) => {
        const run = lavaRun == null ? 1 : clamp(lavaRun * 1.4 - i * 0.3);
        if (run <= 0) return;
        const n = Math.max(2, Math.ceil(L.length * run)), pts = L.slice(0, n);
        const path = () => { g.beginPath(); pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); };
        path();
        g.globalCompositeOperation = 'screen';
        g.strokeStyle = `rgba(255,90,30,${0.3 * a})`; g.lineWidth = 5.5; g.stroke();
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = `rgba(255,${110 + 20 * Math.sin(t * 2 + i)},40,${0.95 * a})`; g.lineWidth = 2.1; g.stroke();
        g.setLineDash([3, 5]); g.lineDashOffset = -t * 6;
        g.strokeStyle = `rgba(255,236,160,${0.9 * a})`; g.lineWidth = 0.9; g.stroke();
        g.setLineDash([]);
      });
      g.globalCompositeOperation = 'screen';
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 7.1);
      sprite('255,150,60', CRATER.x, CRATER.y, 22, 0.9 * a * pulse);
      sprite('255,236,170', CRATER.x, CRATER.y, 8, 0.9 * a * pulse);
      sprite('255,120,50', 794, 700, 10, 0.5 * a);
      // sparks thrown up from the crater
      for (let i = 0; i < 7; i++) { const c = (t * 0.55 + i / 7) % 1, sx = CRATER.x + Math.sin(i * 2.4) * 16 * c, sy = CRATER.y - 26 * c + 34 * c * c; sprite('255,190,90', sx, sy, 1.8, (1 - c) * a); }
      g.restore();
      // the ash plume, rolling up and away east, and steam off the lava's foot and the hot springs
      g.save();
      const P = puffSprite();
      for (let i = 0; i < 12; i++) {
        const c = (t * 0.045 + i / 12) % 1, x = CRATER.x + c * 92 + Math.sin(c * 5 + i) * 5, y = CRATER.y - 6 - c * 56, r = 7 + c * 22;
        const al = 0.6 * a * sstep(0, 0.12, c) * (1 - c * 0.85);
        g.globalAlpha = al; g.drawImage(ashSprite(), x - r, y - r, r * 2, r * 2);
        // (lit on its upper side by the dawn)
        g.globalAlpha = al * 0.4; g.drawImage(P, x - r * 0.95, y - r * 1.05, r * 1.5, r * 1.5);
      }
      for (const [sx, sy, n] of [[794, 698, 5], [938, 730, 3], [953, 746, 2]]) for (let i = 0; i < n; i++) {
        const c = (t * 0.25 + i / n) % 1, r = 3 + c * 7;
        g.globalAlpha = 0.45 * a * (1 - c); g.drawImage(P, sx + Math.sin(c * 4 + i) * 3 - r, sy - c * 16 - r, r * 2, r * 2);
      }
      g.restore();
    }

    /* ----- Emberfern rising ----- */
    function drawEmberRise(F) {
      const u = F.u, E = META.ember, C = META.cone;
      if (R.calm) {
        g.save(); g.globalAlpha = sstep(0, 1, u);
        g.drawImage(IMG.ember, E.x0, E.y0, E.w, E.h); g.drawImage(IMG.cone, C.x0, C.y0, C.w, C.h);
        g.restore(); drawEmberLife(0, sstep(0.5, 1, u)); F.lights = u; return;
      }
      g.save();
      // 1. a glow under the sea, rings spreading, bubbles
      const glowA = sstep(0, 0.18, u) * (1 - sstep(0.55, 0.8, u));
      g.globalCompositeOperation = 'screen';
      sprite('255,110,40', ISLE.x, ISLE.y, 150, 0.7 * glowA);
      sprite('255,206,130', ISLE.x, ISLE.y - 10, 60, 0.6 * glowA * (1 - sstep(0.3, 0.5, u)));
      g.globalCompositeOperation = 'source-over';
      g.lineWidth = 1.4;
      for (let r = 0; r < 5; r++) { const rr = (r * 0.2 + u * 3) % 1; g.strokeStyle = `rgba(230,245,250,${0.5 * (1 - rr) * glowA})`; g.beginPath(); g.ellipse(ISLE.x, ISLE.y, 40 + rr * 130, 50 + rr * 150, 0, 0, 7); g.stroke(); }
      const Rb = rnd(31);
      for (let i = 0; i < 36; i++) { const a = Rb() * 6.28, d = Rb() * 90 * (0.5 + u), rise = ((u * 4 + Rb()) % 1); g.strokeStyle = `rgba(255,236,210,${0.55 * glowA * (1 - rise)})`; g.lineWidth = 0.7; g.beginPath(); g.arc(ISLE.x + Math.cos(a) * d, ISLE.y + Math.sin(a) * d * 1.2 - rise * 6, 1 + Rb() * 2.5, 0, 7); g.stroke(); }
      // 2. wet rock breaking the surface, spreading out from the middle
      const reveal = sstep(0.2, 0.55, u);
      if (reveal > 0) {
        const q = F.cv.getContext('2d'), cw = F.cv.width, ch = F.cv.height;
        q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, cw, ch);
        q.drawImage(IMG.wet, 0, 0, cw, ch);
        const land = sstep(0.55, 0.82, u);
        if (land > 0) { q.globalAlpha = land; q.drawImage(IMG.ember, 0, 0, cw, ch); q.globalAlpha = 1; }
        if (reveal < 1) {
          const cx = (ISLE.x - E.x0) / E.w * cw, cy = (ISLE.y - E.y0) / E.h * ch, rr = reveal * 1.3 * Math.max(cw, ch) * 0.55;
          q.globalCompositeOperation = 'destination-in';
          const gr = q.createRadialGradient(cx, cy, rr * 0.7, cx, cy, rr); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          q.fillStyle = gr; q.fillRect(0, 0, cw, ch);
          q.globalCompositeOperation = 'source-over';
        }
        const grow = 0.9 + 0.1 * easeOut(reveal);
        g.globalAlpha = 1;
        g.translate(ISLE.x, ISLE.y); g.scale(grow, grow); g.translate(-ISLE.x, -ISLE.y);
        g.drawImage(F.cv, E.x0, E.y0, E.w, E.h);
        g.setTransform(R.dpr * R.cam.k, 0, 0, R.dpr * R.cam.k, R.dpr * (R.w / 2 - R.cam.x * R.cam.k), R.dpr * ((R.h - R.bottom) / 2 - R.cam.y * R.cam.k));
        // foam where the new shore meets the sea
        if (reveal < 1) { g.strokeStyle = `rgba(240,248,250,${0.45 * (1 - reveal) * sstep(0, 0.25, reveal)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(ISLE.x, ISLE.y, ISLE.rx * reveal * 0.95, ISLE.ry * reveal * 0.95, 0, 0, 7); g.stroke(); }
      }
      // 3. the volcano pushing up out of it
      const rise = sstep(0.34, 0.66, u);
      if (rise > 0) {
        const sy = 0.15 + 0.85 * easeOut(rise), by = CONE_BASE.y;
        g.save(); g.globalAlpha = sstep(0, 0.3, rise);
        g.translate(0, by); g.scale(1, sy); g.translate(0, -by);
        g.drawImage(IMG.cone, C.x0, C.y0, C.w, C.h);
        g.restore();
        // rock dust and steam at its foot while it moves
        const dust = sstep(0, 0.2, rise) * (1 - sstep(0.7, 1, rise)), P = steamSprite();
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, r = 12 + 6 * Math.sin(i * 3); g.globalAlpha = 0.45 * dust; g.drawImage(P, CONE_BASE.x + Math.cos(a) * 58 - r, CONE_BASE.y - 4 + Math.sin(a) * 10 - r - rise * 6, r * 2, r * 2); }
      }
      // 4. steam boiling off all of it
      const steam = sstep(0.12, 0.35, u) * (1 - sstep(0.72, 0.95, u));
      if (steam > 0) {
        const P = steamSprite(), Rs = rnd(47);
        for (let i = 0; i < 46; i++) { const a = Rs() * 6.28, d = (10 + Rs() * 96) * (0.55 + u * 0.6), c = (u * 2.6 + Rs()) % 1, r = (22 + Rs() * 30) * (0.6 + c * 0.9);
          g.globalAlpha = 0.5 * steam * Math.sin(c * Math.PI); g.drawImage(P, ISLE.x + Math.cos(a) * d - r, ISLE.y + Math.sin(a) * d * 1.15 - c * 46 - r, r * 2, r * 2); }
      }
      g.restore();
      // 5. fire: the lava runs, the crater lights, the plume rises
      const fire = sstep(0.6, 0.85, u);
      if (fire > 0) drawEmberLife(R.t, fire, sstep(0.6, 0.95, u));
      F.lights = sstep(0.75, 1, u);
    }

    /* ----- the moments ----- */
    // a water's fog lifting: it breaks up and blows outward as the colour comes back
    R.unlock = (id, cb = {}) => {
      const ms = R.calm ? 700 : 2600, lead = R.calm ? 0 : 650;
      const spot = SPOTS[id], back = () => moveCamera(R.rest, R.calm ? 0 : 1100);
      if (!R.calm && spot) moveCamera(leanOn(spot.x, spot.y, 1.22), 750);
      const A = { kind: 'lift', id, t: -lead, ms, cb };
      R.anims.push(A);
      setTimeout(() => { if (cb.lock) cb.lock(); }, lead + (R.calm ? 0 : 450));
      A.end = () => {
        R.fresh = R.fresh.filter(f => f !== id); R.stateKey = JSON.stringify([R.locked, R.fresh, R.ember]);
        delete R.regions[id]; delete R.lightA[id];
        back(); if (cb.done) cb.done();
      };
      return lead + ms;
    };
    // Emberfern rising from the sea
    R.emerge = (cb = {}) => {
      const E = META.ember;
      R.ember = 'rising';
      const target = fitFor(true);
      R.rest = target;
      const ms = R.calm ? 900 : 6400, lead = R.calm ? 0 : 900;
      if (!R.calm) moveCamera({ x: mix(target.x, ISLE.x, 0.7), y: mix(target.y, ISLE.y, 0.7), k: Math.max(target.k * 1.45, Math.min(R.w, R.h - R.bottom) * 0.62 / (ISLE.ry * 2.2)) }, lead);
      else R.cam = { ...target };
      const F = { kind: 'emerge', t: -lead, ms, u: 0, cb, cv: canvasOf(E.w * R.gk, E.h * R.gk), lights: 0, revealed: false };
      R.emberFx = F;
      R.anims.push(F);
      F.end = () => {
        R.ember = 'shown'; R.emberFx = null; R.dirty = true; R.stateKey = JSON.stringify([R.locked, R.fresh, R.ember]);
        moveCamera(R.rest, R.calm ? 0 : 1300);
        if (cb.done) cb.done();
      };
      return lead + ms;
    };
    R.busy = () => R.anims.length > 0 || !!R.tween;

    /* ----- a frame ----- */
    R.frame = dt => {
      if (!api.ready) return;
      R.t += dt;
      stepCamera(dt);
      if (R.dirty) buildGround();
      const { k, x, y } = R.cam, dpr = R.dpr, vy = (R.h - R.bottom) / 2;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = META.edge; g.fillRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (R.w / 2 - x * k), dpr * (vy - y * k));
      g.imageSmoothingEnabled = true;
      g.drawImage(R.ground, 0, 0, W, H);
      // the moments under way
      for (const A of R.anims.slice()) {
        A.t += dt * 1000;
        const u = clamp(A.t / A.ms);
        if (A.kind === 'emerge') { A.u = u; drawEmberRise(A); if (!A.revealed && u >= 0.8) { A.revealed = true; if (A.cb.reveal) A.cb.reveal(); } }
        if (A.kind === 'lift') {
          const r = R.regions[A.id];
          if (r) r.greyA = 1 - sstep(0.2, 0.85, u);
          R.lightA[A.id] = sstep(0.45, 1, u);
        }
        if (A.t >= A.ms) { R.anims.splice(R.anims.indexOf(A), 1); A.end(); }
      }
      // the grey of waters about to open (lifting with their fog)
      for (const id in R.regions) { const r = R.regions[id]; if (r.greyA <= 0.003) continue; g.globalAlpha = r.greyA; g.drawImage(r.grey, r.box[0], r.box[1], r.box[2] - r.box[0], r.box[3] - r.box[1]); }
      g.globalAlpha = 1;
      // (Reduce motion: the map holds still, its lights lit)
      const lt = R.calm ? 9 : R.t;
      if (R.ember === 'shown') drawEmberLife(lt, 1);
      drawSea(lt);
      drawLights(lt);
      // the fog itself, over everything on the ground
      const calmFog = R.calm ? 0 : 1;
      for (const id of R.locked.concat(R.fresh)) {
        const F = fogOf(id);
        if (!F) continue;
        const A = R.anims.find(a => a.kind === 'lift' && a.id === id);
        const u = A ? clamp(A.t / A.ms) : 0;
        if (A && u >= 1) continue;
        const lift = A ? (R.calm ? 0 : sstep(0.05, 0.75, u) * 2.4) : 0;
        const tSave = R.t; R.t = tSave * calmFog + (A && !R.calm ? u * 18 : 0);
        paintFog(F, lift);
        R.t = tSave;
        drawFog(F, A ? 1 - sstep(R.calm ? 0 : 0.35, 1, u) : 1, A && !R.calm ? 1 + 0.24 * easeOut(u) : 1);
      }
      g.globalAlpha = 1;
    };
    // (the map closed: its canvases are let go, and made again the next time it opens)
    R.dispose = () => {
      R.ground = null; R.fogs = null; R.regions = {}; R.anims = []; R.tween = null; R.emberFx = null; R.lightA = {};
      R.dirty = true; R.stateKey = ''; grey = null; canvas.width = canvas.height = 1;
    };
    return R;
  }

  const api = { W, H, SPOTS, META, ready: false, load, create };
  return api;
})();
