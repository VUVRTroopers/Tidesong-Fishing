/* The painter of the waters map (tools/worldmap): run once by bake.js, never by the game.
   It paints the island of the seven waters as layers that the game draws (js/worldmap.js):
   - base: the whole island and its sea, without Emberfern Caldera (the sea is empty there);
   - ember-wet / ember-land: the island that rises at level 32, first as bare wet rock, then green;
   - ember-cone: its volcano, drawn on its own so it can rise out of the island;
   - masks: for each water, where its fog lies while it is closed.
   World units: 1000 x 1150. A view is {x0, y0, k, w, h} (k = pixels per world unit). Painting the
   whole island takes seconds, which is why the game ships these as pictures instead. */
'use strict';
const WorldMap = (() => {
  const W = 1000, H = 1150;
  /* ---------- noise ---------- */
  const P = new Uint8Array(512);
  { let s = 1337; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  function grad(h, x, y) { switch (h & 7) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y; case 4: return x; case 5: return -x; case 6: return y; default: return -y; } }
  function noise(x, y) {
    const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y; const xi = X & 255, yi = Y & 255;
    const u = fade(x), v = fade(y);
    const a = P[xi] + yi, b = P[xi + 1] + yi;
    const n00 = grad(P[a], x, y), n10 = grad(P[b], x - 1, y), n01 = grad(P[a + 1], x, y - 1), n11 = grad(P[b + 1], x - 1, y - 1);
    return (n00 + u * (n10 - n00)) + v * ((n01 + u * (n11 - n01)) - (n00 + u * (n10 - n00)));
  }
  function fbm(x, y, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
  function ridged(x, y, o = 5) { let s = 0, a = 0.5, f = 1, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x * f + 31.7 * i, y * f)); n *= n; s += n * a * w; w = Math.min(1, n * 1.6); f *= 2.1; a *= 0.5; } return s; }
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  /* ---------- the seven waters ---------- */
  const SPOTS = {
    mistwillow: { x: 300, y: 742 }, lanternfen: { x: 446, y: 548 }, coralspire: { x: 566, y: 968 },
    frostveil: { x: 372, y: 196 }, dragonmere: { x: 640, y: 372 }, sirensong: { x: 120, y: 486 }, emberfern: { x: 902, y: 792 },
  };
  const BIOMES = [
    { id: 'frostveil', x: 400, y: 170, s: 215 },
    { id: 'dragonmere', x: 650, y: 360, s: 135 },
    { id: 'lanternfen', x: 440, y: 545, s: 125 },
    { id: 'mistwillow', x: 285, y: 760, s: 150 },
    { id: 'coralspire', x: 570, y: 945, s: 150 },
    { id: 'sirensong', x: 140, y: 490, s: 125 },
    { id: 'emberfern', x: 892, y: 708, s: 118 },
  ];
  const NB = BIOMES.length, EMB = 6;
  // per biome: land colours, shore, ocean shallow/deep, lake shallow/deep, grade mul/add
  const PAL = {
    frostveil:  { low: [74, 108, 100], mid: [132, 142, 156], high: [234, 241, 249], shore: [200, 210, 222], forest: [38, 76, 72], os: [70, 128, 158], od: [14, 40, 72], ls: [120, 172, 206], ld: [34, 76, 118], mul: [0.86, 0.93, 1.06], add: [0, 2, 10] },
    dragonmere: { low: [70, 58, 64], mid: [76, 68, 78], high: [112, 104, 114], shore: [118, 90, 94], forest: [170, 48, 62], os: [88, 86, 126], od: [24, 24, 60], ls: [176, 70, 92], ld: [70, 18, 50], mul: [1.0, 0.86, 0.92], add: [6, 0, 4] },
    lanternfen: { low: [86, 116, 88], mid: [92, 110, 86], high: [108, 116, 94], shore: [104, 102, 82], forest: [44, 78, 60], os: [84, 104, 140], od: [24, 32, 66], ls: [80, 104, 112], ld: [34, 48, 62], mul: [0.92, 0.88, 0.97], add: [4, 2, 8] },
    mistwillow: { low: [136, 188, 108], mid: [108, 164, 92], high: [128, 156, 112], shore: [214, 204, 160], forest: [88, 148, 74], os: [104, 176, 168], od: [26, 86, 98], ls: [140, 200, 186], ld: [64, 138, 132], mul: [1.03, 1.03, 1.0], add: [6, 6, 4] },
    coralspire: { low: [104, 180, 102], mid: [86, 156, 92], high: [118, 158, 104], shore: [244, 228, 182], forest: [44, 130, 72], os: [136, 234, 222], od: [18, 128, 158], ls: [120, 224, 214], ld: [40, 160, 172], mul: [1.04, 1.04, 1.0], add: [2, 2, 0] },
    sirensong:  { low: [118, 132, 122], mid: [106, 106, 128], high: [154, 152, 170], shore: [160, 154, 164], forest: [62, 84, 88], os: [100, 104, 172], od: [22, 28, 80], ls: [110, 112, 182], ld: [40, 42, 102], mul: [0.9, 0.9, 1.04], add: [2, 2, 10] },
    emberfern:  { low: [76, 142, 66], mid: [64, 56, 54], high: [112, 102, 98], shore: [46, 42, 42], forest: [62, 122, 56], os: [86, 152, 134], od: [14, 58, 66], ls: [90, 180, 160], ld: [30, 102, 98], mul: [1.05, 0.95, 0.88], add: [8, 2, 0] },
  };
  const OCEAN = { os: [56, 124, 150], od: [10, 34, 60], mul: [0.9, 0.94, 1.0], add: [0, 0, 4] };

  /* ---------- shapes ---------- */
  const ell = (x, y, cx, cy, rx, ry) => 1 - Math.hypot((x - cx) / rx, (y - cy) / ry);
  function cat(pts, n = 10) { // catmull-rom through the points
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
    }
    out.push(pts[pts.length - 1]); return out;
  }
  function line(pts, w0, w1) { const p = cat(pts); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { p, w0, w1, bb: [x0 - 40, y0 - 40, x1 + 40, y1 + 40] }; }
  function lineDist(L, x, y) { // distance and width at the nearest point
    if (x < L.bb[0] || x > L.bb[2] || y < L.bb[1] || y > L.bb[3]) return [1e9, 0];
    let best = 1e9, bt = 0; const p = L.p, n = p.length - 1;
    for (let i = 0; i < n; i++) { const ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0; t = clamp(t);
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < best) { best = d; bt = (i + t) / n; } }
    return [best, mix(L.w0, L.w1, bt)];
  }
  const HOT = [[938, 732, 6], [953, 748, 4.5], [922, 721, 4]];
  const CONE = { x: 882, y: 652, r: 70 }; // Emberfern's volcano: the centre of its cone
  const FJORD = line([[330, -20], [352, 60], [338, 120], [362, 170], [372, 212]], 30, 16);
  const RIVERS = [
    line([[612, 412], [572, 446], [522, 462], [478, 520]], 3.2, 5),          // Dragonmere down to the fen
    line([[298, 300], [318, 370], [372, 440], [420, 528]], 2.6, 4.6),        // Frostveil meltwater down to the fen
    line([[432, 580], [404, 628], [350, 668], [314, 706]], 4.6, 6),          // the fen down to Mistwillow
    line([[326, 778], [372, 830], [446, 858], [512, 904]], 5.4, 7.2),        // Mistwillow down to the lagoon
  ];

  function landVal(x, y, emerge) {
    const n = fbm(x / 170 + 3.1, y / 170 - 7.7, 5) * 0.24 + fbm(x / 46, y / 46, 3) * 0.045;
    let L = Math.max(ell(x, y, 450, 590, 285, 420), ell(x, y, 430, 252, 320, 205), ell(x, y, 640, 392, 168, 165),
      ell(x, y, 285, 790, 212, 190), ell(x, y, 545, 880, 228, 168), ell(x, y, 205, 470, 142, 195),
      ell(x, y, 168, 930, 34, 22) * 0.5, ell(x, y, 776, 1000, 30, 22) * 0.5, ell(x, y, 690, 92, 34, 20) * 0.5, ell(x, y, 120, 210, 30, 26) * 0.5) + n;
    // a bay on the east coast
    L = Math.min(L, (Math.hypot(x - 790, y - 585) - 70 - noise(x / 24, y / 24) * 12) / 60);
    // the fjord, the cove and the lagoon bay, each open to the sea
    const [fd, fw] = lineDist(FJORD, x + noise(x / 30, y / 30) * 7, y); L = Math.min(L, (fd - fw) / 55);
    const wob = noise(x / 26, y / 26);
    L = Math.min(L, (Math.min(Math.hypot(x - 104, y - 486) - 66, Math.hypot(Math.max(0, 104 - x) * 0, y - 486) + (x < 104 ? -26 : 999)) - wob * 10) / 60);
    L = Math.min(L, (Math.min(Math.hypot((x - 566) / 1.2, y - 980) - 78, (y > 980 ? Math.abs(x - 566) - 52 : 999)) - wob * 9) / 60);
    // Emberfern rises out of the sea
    if (emerge > 0) {
      const isl = Math.max(ell(x, y, 886, 684, 98, 112), ell(x, y, 906, 790, 66, 54), ell(x, y, 842, 744, 44, 30), ell(x, y, 930, 612, 40, 34) * 0.8)
        + fbm(x / 60 + 9, y / 60, 4) * 0.2 + noise(x / 18, y / 18) * 0.03 - (1 - emerge) * 0.95;
      if (isl > L) L = isl;
    }
    return L;
  }
  function lakeVal(x, y, emerge, wf) {
    let k = -1;
    k = Math.max(k, ell(x, y, 640, 372, 60, 50) + noise(x / 22, y / 22) * 0.18);
    k = Math.max(k, ell(x, y, 446, 548, 46, 32) + noise(x / 18, y / 18) * 0.2);
    k = Math.max(k, ell(x, y, 300, 742, 56, 42) + noise(x / 20 + 4, y / 20) * 0.18);
    if (wf > 0.3) { const t = sstep(0.3, 0.65, wf); k = Math.max(k, (fbm(x / 20 + 11, y / 20, 3) - 0.22) * 2.4 * t - (1 - t)); }
    if (emerge > 0.8) {
      const lk = 1 - sstep(0.8, 1, emerge);
      k = Math.max(k, ell(x, y, 904, 792, 36, 25) + noise(x / 12, y / 12) * 0.15 - lk * 2);
      // hot springs above the lake
      for (const [hx, hy, r] of HOT) k = Math.max(k, ell(x, y, hx, hy, r, r * 0.8) + noise(x / 5, y / 5) * 0.2 - lk * 2);
    }
    for (const R of RIVERS) { const [d, w] = lineDist(R, x + noise(x / 14, y / 14) * 3, y); if (d < w + 6) k = Math.max(k, (w - d) / w * 0.5); }
    return k;
  }
  // biome shares, normalised over the land biomes (out[0..NB-1]); out[NB] is how far out to sea we are (0..1)
  function weights(x, y, out, ember, soft) {
    const wx = x + fbm(x / 130, y / 130, 4) * 95, wy = y + fbm(x / 130 + 5.2, y / 130 + 1.3, 4) * 95;
    const sh = soft ? 1.4 : 1.9; let mx = -1e9;
    for (let i = 0; i < NB; i++) { const b = BIOMES[i]; if (i === EMB && !ember) { out[i] = -1e9; continue; } const d = Math.hypot(wx - b.x, wy - b.y) / (b.s * (soft ? 1.35 : 1)); out[i] = -d * d * sh; if (out[i] > mx) mx = out[i]; }
    let s = 0; for (let i = 0; i < NB; i++) { out[i] = Math.exp(out[i] - mx); s += out[i]; }
    for (let i = 0; i < NB; i++) out[i] /= s;
    out[NB] = mx; // log of the strongest raw weight
    return out;
  }

  /* ---------- the terrain pass: layered like cut paper ---------- */
  const TERR = 8, BANDS = [0.014, 0.045, 0.1, 0.19];
  function terrain(view, opts) {
    const { x0, y0, k } = view, pw = view.w, ph = view.h, N = pw * ph;
    const emerge = opts.emerge ?? 0, ember = emerge > 0.05;
    // (the wet layer: the island at its full size, still bare: no lake, no ferns yet)
    const emC = opts.wet ? 0.8 : emerge;
    const fogs = new Float32Array(NB); for (const id of opts.locked || []) { const i = BIOMES.findIndex(b => b.id === id); if (i >= 0) fogs[i] = opts.fogAmt?.[id] ?? 1; }
    const hb = new Float32Array(N), Lb = new Float32Array(N), lake = new Float32Array(N), wbuf = new Float32Array(N * (NB + 1)), lvl = new Int8Array(N), fbuf = new Float32Array(N);
    const w = new Float64Array(NB + 1);
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const x = x0 + (i + 0.5) / k, y = y0 + (j + 0.5) / k, idx = j * pw + i;
      weights(x, y, w, ember, false); for (let q = 0; q < NB; q++) wbuf[idx * (NB + 1) + q] = w[q];
      wbuf[idx * (NB + 1) + NB] = sstep(-1.5, -6, w[NB]); // open-sea share
      const L = landVal(x, y, emerge); Lb[idx] = L;
      if (L > 0) {
        const lk = lakeVal(x, y, emC, w[2]); lake[idx] = lk;
        const M = w[0] * 1.0 + w[1] * 0.8 + w[5] * 0.3 + w[3] * 0.18 + w[4] * 0.14 + w[2] * 0.05 + w[6] * 0.2;
        let h = sstep(0, 0.42, L) * 0.3 + M * (0.2 + 0.8 * ridged(x / 150, y / 150, 5)) * sstep(0, 0.2, L);
        h *= 1 - 0.7 * w[2];
        const dl = Math.hypot((x - 640) / 1.1, y - 372); h += w[1] * Math.exp(-(((dl - 80) / 30) ** 2)) * 0.4;
        if (ember) {
          const dv = Math.hypot(x - CONE.x, (y - CONE.y) * 1.1), fall = Math.max(0, 1 - dv / CONE.r);
          const ang = Math.atan2(y - CONE.y, x - CONE.x), gul = ridged(ang * 2.2 + 4, dv / 26, 3);
          h += w[6] * (fall ** 1.2) * (1.4 + gul * 0.35 * sstep(0.1, 0.6, fall)) * sstep(0, 1, emerge) - w[6] * Math.exp(-((dv / 13) ** 2)) * 0.35 * sstep(0.6, 1, emerge);
        }
        if (lk > -0.08) h *= 0.5 + 0.5 * sstep(0, -0.08, lk);
        hb[idx] = h; lvl[idx] = lk > 0 ? -1 : 1 + Math.min(TERR - 1, Math.floor(h * TERR * 1.25));
      } else { hb[idx] = L; lake[idx] = -1; let b = 0; while (b < BANDS.length && -L > BANDS[b]) b++; lvl[idx] = -2 - b; }
    }
    const img = new ImageData(pw, ph), D = img.data;
    const off = (dx, dy) => Math.round(dy * k) * pw + Math.round(dx * k);
    const oF = off(-1.8, -2.4), o1 = off(-2.2, -2.6), o2 = off(-4.4, -5.2), oR = off(-1, -1.2), oS = off(-5, -6), oS2 = off(-9, -10);
    const gw = new Float64Array(NB + 1);
    const lx = -0.6, ly = -0.65, lz = 0.5, relief = 120 * k;
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const idx = j * pw + i, x = x0 + (i + 0.5) / k, y = y0 + (j + 0.5) / k, wi = idx * (NB + 1);
      const L = Lb[idx], h = hb[idx], lk = lake[idx], lv = lvl[idx];
      const at = o => { const q = idx + o; return q >= 0 && q < N ? lvl[q] : lv; };
      let c = [0, 0, 0];
      const sea = wbuf[wi + NB];
      if (lv > 0) {
        const m = fbm(x / 60 + 40, y / 60, 3);
        let fo = 0, fc = [0, 0, 0];
        for (let b = 0; b < NB; b++) { const ww = wbuf[wi + b]; if (ww < 0.003) continue; const p = PAL[BIOMES[b].id];
          let col; const hh = h + m * 0.06;
          if (b === 0) col = mix3(mix3(p.low, p.mid, sstep(0.22, 0.4, hh)), p.high, sstep(0.38, 0.5, hh + m * 0.05));
          else if (b === 6) {
            col = mix3(p.low, p.mid, sstep(0.3, 0.45, hh + m * 0.06));
            const rust = sstep(0.55, 0.8, fbm(x / 9 + 3, y / 30, 3) + 0.5) * sstep(0.4, 0.7, hh) * (1 - sstep(0.85, 1.05, hh));
            col = mix3(col, [118, 62, 44], rust * 0.55);
            col = mix3(col, p.high, sstep(0.78, 1.05, hh));
            // still wet from the sea: bare dark rock with a sheen
            const wet = (1 - sstep(0.85, 1, emC)) * (1 - sstep(110, 140, Math.hypot(x - 888, y - 704)));
            const sheen = sstep(0.25, 0.55, noise(x / 4, y / 4)) * 0.5;
            col = mix3(col, [38 + sheen * 40, 36 + sheen * 44, 40 + sheen * 52], wet);
          }
          else col = mix3(mix3(p.low, p.mid, sstep(0.25, 0.5, hh)), p.high, sstep(0.5, 0.75, hh));
          const sh = 1 - sstep(0.006, b === 4 ? 0.055 : 0.026, L + m * 0.008); col = mix3(col, p.shore, sh * 0.92);
          c[0] += col[0] * ww; c[1] += col[1] * ww; c[2] += col[2] * ww;
          // forests: each biome's own woods, in clumps
          const bias = [0.0, 0.3, 0.04, -0.02, 0.02, -0.08, 0.1][b];
          const f = fbm(x / 70 + b * 7.3, y / 70 - b * 3.1, 4) + bias - (b === 0 ? sstep(0.3, 0.42, h) * 0.6 : b === 1 ? sstep(0.7, 0.85, h) * 0.6 : sstep(0.5, 0.65, h) * 0.6) - (1 - sstep(0.02, 0.06, L)) * 0.5 - (lk > -0.12 ? 0.3 : 0) - (b === 6 ? (1 - sstep(40, 54, Math.hypot(x - 882, (y - 652) * 1.1))) + (1 - sstep(0.9, 1, emC)) - 0.14 : 0);
          const fv = sstep(0.05, 0.09, f); fo += fv * ww; fc[0] += p.forest[0] * ww; fc[1] += p.forest[1] * ww; fc[2] += p.forest[2] * ww;
        }
        // keep each fishing spot's bank clear
        for (const id in SPOTS) { const s = SPOTS[id]; const d = Math.hypot(x - s.x, y - s.y); if (d < 40) fo *= sstep(24, 40, d); }
        if (fo > 0.01) {
          const cr = noise(x / 2.6, y / 2.6), cr2 = noise((x + 1.1) / 2.6, (y + 1.3) / 2.6), crown = 1 + (cr - cr2) * 0.9 + cr * 0.12;
          const fcol = fc.map(q => q * crown);
          c = mix3(c, fcol, fo);
        }
        fbuf[idx] = fo;
        { const q = idx + oF; const fs = q >= 0 ? fbuf[q] : 0; if (fs > fo) c = c.map(v => v * (1 - (fs - fo) * 0.32)); }
        // light: soft relief, warm on the lit side and cool in shadow
        const hx = (i < pw - 1 ? hb[idx + 1] : h) - (i > 0 ? hb[idx - 1] : h), hy = (j < ph - 1 ? hb[idx + pw] : h) - (j > 0 ? hb[idx - pw] : h);
        let nx = -hx * relief, ny = -hy * relief, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const dif = clamp(nx * lx + ny * ly + nz * lz), lit = 0.6 + 0.62 * dif;
        c = [c[0] * lit * (1 + (dif - 0.6) * 0.12), c[1] * lit, c[2] * lit * (1 - (dif - 0.6) * 0.18)];
        if (lk > -0.03) c = c.map(q => q * 0.84);
        c = mix3(c, c.map(q => q * 0.7), 1 - sstep(0, 0.006, L));
      } else if (lv === -1) {
        // lakes and rivers
        const depth = sstep(0, 0.4, lk);
        for (let b = 0; b < NB; b++) { const ww = wbuf[wi + b]; if (ww < 0.003) continue; const p = PAL[BIOMES[b].id]; const col = mix3(p.ls, p.ld, depth); c[0] += col[0] * ww; c[1] += col[1] * ww; c[2] += col[2] * ww; }
        const edge = 1 - sstep(0, 0.05, lk); c = mix3(c, c.map(q => q * 1.18 + 16), edge * 0.7);
        if (at(o1) > 0) c = c.map(q => q * 0.72);
        const wv = noise(x / 6 + y / 18, y / 2.8) * 5; c = c.map(q => q + wv);
      } else {
        // the sea, in bands
        const band = -2 - lv, depth = band / BANDS.length;
        for (let b = 0; b < NB; b++) { const ww = wbuf[wi + b]; if (ww < 0.003) continue; const p = PAL[BIOMES[b].id]; const col = mix3(p.os, p.od, depth); c[0] += col[0] * ww; c[1] += col[1] * ww; c[2] += col[2] * ww; }
        c = mix3(c, mix3(OCEAN.os, OCEAN.od, depth), sea);
        // a pale line along each band's inner edge
        if (band > 0 && at(oR) > lv) c = mix3(c, [230, 244, 248], 0.22 - band * 0.03);
        if (band === 0) { const fo = 1 - sstep(0, 0.006, -L); c = mix3(c, [244, 250, 250], fo * 0.85); }
        // the land's shadow on the water
        if (at(oS) > 0) c = c.map(q => q * 0.72); else if (at(oS2) > 0) c = c.map(q => q * 0.86);
        const wv = noise(x / 7 + y / 21, y / 3.2) * 0.5 + noise(x / 13, y / 5) * 0.5; c = c.map(q => q + wv * 7 * (1 - depth * 0.5));
      }
      // the hour of each water, washed broadly over its corner of the map
      weights(x, y, gw, ember, true);
      let mul = [0, 0, 0], add = [0, 0, 0], fog = 0;
      for (let b = 0; b < NB; b++) { const ww = gw[b]; if (ww < 0.002) continue; const p = PAL[BIOMES[b].id]; for (let q = 0; q < 3; q++) { mul[q] += p.mul[q] * ww; add[q] += p.add[q] * ww; } fog += fogs[b] * wbuf[wi + b]; }
      const far = sstep(-0.5, -3.5, gw[NB]); mul = mix3(mul, OCEAN.mul, far); add = mix3(add, OCEAN.add, far);
      c = [c[0] * mul[0] + add[0], c[1] * mul[1] + add[1], c[2] * mul[2] + add[2]];
      fog *= 1 - sea;
      fog = sstep(0.25, 0.7, fog);
      if (fog > 0) { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; c = mix3(c, [l * 0.6 + 70, l * 0.62 + 76, l * 0.66 + 88], fog * 0.9); }
      const gr = noise(x * 1.3, y * 1.3) * 3; 
      const ex = Math.min(x, W - x) / 110, ey = Math.min(y, H - y) / 110, vg = sstep(0, 1, Math.min(ex, ey) + 0.15);
      c = mix3([8, 18, 30], c, 0.3 + 0.7 * vg);
      const o = idx * 4; D[o] = clamp(c[0] + gr, 0, 255); D[o + 1] = clamp(c[1] + gr, 0, 255); D[o + 2] = clamp(c[2] + gr, 0, 255); D[o + 3] = 255;
    }
    return { img, hb, Lb, lake, wbuf, lvl, fbuf, pw, ph };
  }

  /* ---------- painted details ---------- */
  function rnd(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function shadow(g, x, y, r) { g.fillStyle = 'rgba(10,14,24,0.28)'; g.beginPath(); g.ellipse(x + r * 0.45, y + r * 0.2, r * 1.05, r * 0.5, 0, 0, Math.PI * 2); g.fill(); }
  const TREE = {
    conifer(g, x, y, s, r, snowy) { shadow(g, x, y, s * 0.6); g.fillStyle = '#3a2a22'; g.fillRect(x - s * 0.06, y - s * 0.2, s * 0.12, s * 0.25);
      for (let t = 0; t < 3; t++) { const yy = y - s * (0.2 + t * 0.32), ww = s * (0.55 - t * 0.12);
        g.fillStyle = '#244a44'; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - s * 0.55); g.lineTo(x + ww, yy); g.closePath(); g.fill();
        g.fillStyle = '#3c6b5e'; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - s * 0.55); g.lineTo(x - ww * 0.1, yy); g.closePath(); g.fill();
        if (snowy) { g.fillStyle = 'rgba(240,246,255,0.92)'; g.beginPath(); g.moveTo(x - ww * 0.45, yy - s * 0.3); g.lineTo(x, yy - s * 0.55); g.lineTo(x + ww * 0.4, yy - s * 0.3); g.quadraticCurveTo(x, yy - s * 0.38, x - ww * 0.45, yy - s * 0.3); g.fill(); } } },
    maple(g, x, y, s, r) { shadow(g, x, y, s * 0.7); g.fillStyle = '#3a2226'; g.fillRect(x - s * 0.06, y - s * 0.3, s * 0.12, s * 0.32);
      const hue = r() < 0.3 ? ['#8d2a3e', '#c84a52', '#f08a78'] : ['#7a2236', '#b33a4a', '#e2766e'];
      g.fillStyle = hue[0]; g.beginPath(); g.arc(x, y - s * 0.62, s * 0.5, 0, 7); g.fill();
      g.fillStyle = hue[1]; g.beginPath(); g.arc(x - s * 0.1, y - s * 0.7, s * 0.38, 0, 7); g.fill();
      g.fillStyle = hue[2]; g.beginPath(); g.arc(x - s * 0.2, y - s * 0.82, s * 0.16, 0, 7); g.fill(); },
    cypress(g, x, y, s, r) { shadow(g, x, y, s * 0.45); g.fillStyle = '#2b4238'; g.beginPath(); g.ellipse(x, y - s * 0.6, s * 0.24, s * 0.62, 0, 0, 7); g.fill();
      g.fillStyle = '#4a6a56'; g.beginPath(); g.ellipse(x - s * 0.07, y - s * 0.72, s * 0.1, s * 0.42, 0, 0, 7); g.fill(); },
    willow(g, x, y, s, r) { shadow(g, x, y, s * 0.8); g.fillStyle = '#4a3a2a'; g.fillRect(x - s * 0.07, y - s * 0.5, s * 0.14, s * 0.5);
      g.fillStyle = '#5f9a55'; g.beginPath(); g.ellipse(x, y - s * 0.62, s * 0.62, s * 0.5, 0, 0, 7); g.fill();
      g.strokeStyle = '#8cc478'; g.lineWidth = Math.max(0.6, s * 0.07); g.lineCap = 'round';
      for (let q = -4; q <= 4; q++) { const xx = x + q * s * 0.13; g.beginPath(); g.moveTo(xx, y - s * 0.95 + Math.abs(q) * s * 0.06); g.quadraticCurveTo(xx + s * 0.04, y - s * 0.55, xx + q * s * 0.02, y - s * 0.08 - Math.abs(q) * s * 0.06); g.stroke(); }
      g.fillStyle = 'rgba(210,240,170,0.55)'; g.beginPath(); g.ellipse(x - s * 0.18, y - s * 0.86, s * 0.22, s * 0.12, -0.3, 0, 7); g.fill(); },
    palm(g, x, y, s, r) { shadow(g, x, y, s * 0.5); const lean = (r() - 0.5) * s * 0.5; g.strokeStyle = '#8a6a44'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.3, y - s * 0.5, x + lean, y - s * 0.95); g.stroke();
      const tx = x + lean, ty = y - s * 0.95; g.strokeStyle = '#3e9a56'; g.lineWidth = s * 0.13; g.lineCap = 'round';
      for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2 + r(); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(an) * s * 0.35, ty + Math.sin(an) * s * 0.2 - s * 0.15, tx + Math.cos(an) * s * 0.55, ty + Math.sin(an) * s * 0.3); g.stroke(); }
      g.strokeStyle = '#7ccf7e'; g.lineWidth = s * 0.05; for (let a = 0; a < 3; a++) { const an = a * 2.1 + 0.4; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(an) * s * 0.4, ty + Math.sin(an) * s * 0.2 - s * 0.06); g.stroke(); } },
    heath(g, x, y, s, r) { shadow(g, x, y, s * 0.5); g.fillStyle = '#3e4a5a'; g.beginPath(); g.arc(x, y - s * 0.4, s * 0.36, 0, 7); g.fill(); g.fillStyle = '#5c6c7e'; g.beginPath(); g.arc(x - s * 0.09, y - s * 0.48, s * 0.2, 0, 7); g.fill(); },
    fern(g, x, y, s, r) { shadow(g, x, y, s * 0.55); g.strokeStyle = '#4a3a2e'; g.lineWidth = s * 0.09; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.7); g.stroke();
      const tx = x, ty = y - s * 0.7; g.lineCap = 'round';
      for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2 + r() * 0.4; g.strokeStyle = a % 2 ? '#5fa04e' : '#3f7e3c'; g.lineWidth = s * 0.11;
        g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(an) * s * 0.3, ty + Math.sin(an) * s * 0.18 - s * 0.12, tx + Math.cos(an) * s * 0.55, ty + Math.sin(an) * s * 0.32 + s * 0.05); g.stroke(); } },
  };
  const KIND = ['conifer', 'maple', 'cypress', 'willow', 'palm', 'heath', 'fern'];

  function peak(g, x, y, s, snowy, tone) {
    g.fillStyle = 'rgba(10,14,24,0.25)'; g.beginPath(); g.moveTo(x - s * 0.1, y); g.lineTo(x + s * 0.9, y + s * 0.12); g.lineTo(x + s * 0.2, y - s * 0.5); g.closePath(); g.fill();
    g.fillStyle = tone[1]; g.beginPath(); g.moveTo(x - s * 0.62, y); g.lineTo(x, y - s * 0.86); g.lineTo(x + s * 0.62, y); g.closePath(); g.fill();
    g.fillStyle = tone[0]; g.beginPath(); g.moveTo(x - s * 0.62, y); g.lineTo(x, y - s * 0.86); g.lineTo(x + s * 0.06, y); g.closePath(); g.fill();
    if (snowy) { g.fillStyle = '#eef4fb'; g.beginPath(); g.moveTo(x - s * 0.27, y - s * 0.48); g.lineTo(x, y - s * 0.86); g.lineTo(x + s * 0.28, y - s * 0.47); g.lineTo(x + s * 0.12, y - s * 0.52); g.lineTo(x, y - s * 0.44); g.lineTo(x - s * 0.12, y - s * 0.54); g.closePath(); g.fill();
      g.fillStyle = '#c4d2e6'; g.beginPath(); g.moveTo(x, y - s * 0.86); g.lineTo(x + s * 0.28, y - s * 0.47); g.lineTo(x + s * 0.12, y - s * 0.52); g.lineTo(x, y - s * 0.44); g.closePath(); g.fill(); }
  }

  function glow(g, x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

  function details(g, T, view, opts) {
    const { x0, y0, k } = view, emerge = opts.emerge ?? 0, ember = emerge > 0.05;
    const locked = new Set(opts.locked || []);
    const at = (x, y) => { const i = Math.floor((x - x0) * k), j = Math.floor((y - y0) * k); if (i < 0 || j < 0 || i >= T.pw || j >= T.ph) return -1; return j * T.pw + i; };
    const S = (x, y) => [(x - x0) * k, (y - y0) * k];
    const domi = idx => { let b = 0, m = -1; for (let q = 0; q < NB; q++) { const v = T.wbuf[idx * (NB + 1) + q]; if (v > m) { m = v; b = q; } } return [b, m]; };
    g.save();
    // mountains: highest points of the ranges
    const peaks = [];
    for (let y = 40; y < 520; y += 7) for (let x = 60; x < 820; x += 7) {
      const idx = at(x, y); if (idx < 0 || T.Lb[idx] <= 0.04 || T.lake[idx] > -0.05) continue;
      const [b] = domi(idx); if (b !== 0 && b !== 1 && b !== 5) continue;
      const h = T.hb[idx]; if (h < (b === 0 ? 0.5 : 9)) continue;
      if (peaks.some(p => Math.hypot(p.x - x, p.y - y) < (b === 0 ? 34 : 30))) continue;
      if (Object.values(SPOTS).some(s => Math.hypot(s.x - x, s.y - y) < 52)) continue;
      peaks.push({ x, y, h, b });
    }
    peaks.sort((a, b) => b.h - a.h);
    const keep = []; for (const p of peaks) if (keep.length < 7 && !keep.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 75)) keep.push(p);
    // trees
    const R = rnd(42), items = [];
    for (let y = 20; y < H - 20; y += 9) for (let x = 20; x < W - 20; x += 9) {
      const jx = x + (R() - 0.5) * 8, jy = y + (R() - 0.5) * 8, idx = at(jx, jy); if (idx < 0) continue;
      const L = T.Lb[idx]; if (L <= 0.012 || T.lake[idx] > -0.07) continue;
      const wi = idx * (NB + 1); let pick = R(), b = 0; for (; b < NB - 1; b++) { pick -= T.wbuf[wi + b]; if (pick <= 0) break; }
      if (b === EMB && (!ember || emerge < 0.92)) continue;
      const h = T.hb[idx];
      const dens = fbm(jx / 80 + b * 3, jy / 80, 3) + (b === 3 ? 0.06 : b === 4 ? -0.02 : b === 2 ? 0.1 : b === 5 ? -0.12 : b === 1 ? 0.12 : b === 0 ? 0.04 : 0.1);
      if (dens < 0.13 || !opts.sprites) continue;
      if (b === 0 && h > 0.5) continue; if (b !== 0 && h > 0.6) continue;
      if (b === EMB && Math.hypot(jx - 884, jy - 664) < 50) continue;
      if (Object.values(SPOTS).some(s => Math.hypot(s.x - jx, s.y - jy) < 30)) continue;
      if (keep.some(p => Math.hypot(p.x - jx, p.y - jy) < 22)) continue;
      items.push({ x: jx, y: jy, b, s: (b === 3 ? 9.5 : b === 4 ? 9 : b === 1 ? 8 : 8.2) * (0.8 + R() * 0.4), snowy: b === 0 && h > 0.3 });
    }
    // landmarks under the trees
    if (opts.only === 'ember') { if (emerge > 0.9) emberDetails(g, S, k); g.restore(); return; }
    drawLandmarksLow(g, S, k, opts, emerge);
    if (opts.peaks) for (const p of keep) items.push({ x: p.x, y: p.y, peak: true, b: p.b, s: (p.b === 0 ? 40 : 32) * (0.85 + (p.h - 0.4) * 1.1) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      const [sx, sy] = S(it.x, it.y);
      if (it.peak) peak(g, sx, sy, it.s * k, it.b === 0, it.b === 0 ? ['#a9b8cc', '#5e6c84'] : it.b === 1 ? ['#8a5266', '#4a2838'] : ['#9a98b4', '#5a5874']);
      else TREE[KIND[it.b]](g, sx, sy, it.s * k, R, it.snowy);
    }
    drawLandmarksHigh(g, S, k, opts, emerge);
    g.restore();
  }

  function drawLandmarksLow(g, S, k, opts, emerge) {
    const R = rnd(7);
    // Mistwillow: lily pads and a little dock
    { for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 10 + R() * 34; const [x, y] = S(300 + Math.cos(a) * d * 1.2, 742 + Math.sin(a) * d * 0.85);
        g.fillStyle = '#5f9e5a'; g.beginPath(); g.arc(x, y, 1.6 * k, 0.4, 6.0); g.lineTo(x, y); g.fill(); if (R() < 0.3) { g.fillStyle = '#ffc8d8'; g.beginPath(); g.arc(x + k * 0.6, y - k * 0.3, 0.7 * k, 0, 7); g.fill(); } }
      const [dx, dy] = S(256, 770); g.fillStyle = '#8a6a48'; g.save(); g.translate(dx, dy); g.rotate(-0.5); g.fillRect(0, 0, 22 * k, 4 * k); g.fillStyle = '#6a4e34'; for (let i = 0; i < 6; i++) g.fillRect(i * 4 * k, 0, 0.6 * k, 4 * k); g.restore(); }
    // Lanternfen: a boardwalk to the pool
    { const pts = cat([[372, 610], [402, 586], [420, 566], [432, 556]], 8); g.strokeStyle = '#6a5440'; g.lineWidth = 3.4 * k; g.lineCap = 'butt'; g.beginPath(); pts.forEach(([x, y], i) => { const [sx, sy] = S(x, y); i ? g.lineTo(sx, sy) : g.moveTo(sx, sy); }); g.stroke();
      g.strokeStyle = 'rgba(30,20,14,0.6)'; g.lineWidth = 3.4 * k; g.setLineDash([0.6 * k, 1.8 * k]); g.stroke(); g.setLineDash([]); }
    // Coralspire: reef ring and coral spires in the lagoon
    { for (let i = 0; i < 120; i++) { const a = Math.PI * (0.05 + R() * 0.9), r = 128 + R() * 14; const [x, y] = S(566 + Math.cos(a) * r * 1.2, 980 + Math.sin(a) * r * 0.62);
        g.fillStyle = R() < 0.5 ? 'rgba(255,160,180,0.8)' : 'rgba(255,214,200,0.7)'; g.beginPath(); g.arc(x, y, (0.8 + R() * 1.4) * k, 0, 7); g.fill(); }
      const [ix, iy] = S(600, 990); g.fillStyle = '#f2e0b2'; g.beginPath(); g.ellipse(ix, iy, 12 * k, 7 * k, 0.2, 0, 7); g.fill(); g.fillStyle = '#6fbe78'; g.beginPath(); g.ellipse(ix - k, iy - k, 7 * k, 4 * k, 0.2, 0, 7); g.fill(); }
    // Frostveil: ice floes in the fjord, glacier at its head
    { for (let i = 0; i < 18; i++) { const t = R(); const [x, y] = S(338 + (R() - 0.5) * 24 + t * 24, 40 + t * 150); const s = (1.5 + R() * 3) * k;
        g.fillStyle = 'rgba(236,246,255,0.92)'; g.beginPath(); for (let q = 0; q < 6; q++) { const a = q / 6 * 6.28 + R() * 0.5, rr = s * (0.6 + R() * 0.5); q ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7); } g.fill(); } }
    // Dragonmere: island with a pagoda, lanterns on the lake
    { const [ix, iy] = S(652, 368); g.fillStyle = '#4a2a34'; g.beginPath(); g.ellipse(ix, iy, 13 * k, 9 * k, 0, 0, 7); g.fill(); g.fillStyle = '#6b3a3c'; g.beginPath(); g.ellipse(ix - k, iy - k, 10 * k, 6.5 * k, 0, 0, 7); g.fill(); }
    // Sirensong: sea stacks, the stone ring, marble columns
    { const st = [[84, 452, 6], [72, 500, 5], [98, 520, 4], [60, 470, 3.5]];
      for (const [x, y, r] of st) { const [sx, sy] = S(x, y); g.fillStyle = 'rgba(10,10,30,0.35)'; g.beginPath(); g.ellipse(sx + r * k * 0.8, sy + r * k * 0.4, r * k * 1.3, r * k * 0.6, 0, 0, 7); g.fill();
        g.fillStyle = '#5a5876'; g.beginPath(); g.ellipse(sx, sy, r * k, r * k * 0.8, 0, 0, 7); g.fill(); g.fillStyle = '#8a88a8'; g.beginPath(); g.ellipse(sx - r * k * 0.25, sy - r * k * 0.25, r * k * 0.55, r * k * 0.4, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(230,236,255,0.6)'; g.lineWidth = 0.8 * k; g.beginPath(); g.ellipse(sx, sy, r * k * 1.35, r * k * 1.05, 0, 0, 7); g.stroke(); }
      const [rx, ry] = S(132, 470); g.strokeStyle = '#6a6888'; g.lineWidth = 3.2 * k; g.beginPath(); g.ellipse(rx, ry, 6 * k, 5 * k, 0, 0, 7); g.stroke(); g.strokeStyle = '#a4a2c2'; g.lineWidth = 1.2 * k; g.beginPath(); g.ellipse(rx - 0.6 * k, ry - 0.6 * k, 6 * k, 5 * k, 0, 3.3, 5.5); g.stroke();
      for (let i = 0; i < 5; i++) { const [cx, cy] = S(150 + i * 5, 508 + (i % 2) * 2); g.fillStyle = '#e8e4f0'; g.fillRect(cx - 1 * k, cy - 6 * k, 2 * k, 6 * k); g.fillStyle = 'rgba(20,20,40,0.35)'; g.fillRect(cx + 1 * k, cy - 0.5 * k, 3 * k, 1.2 * k); } }
  }

  function drawLandmarksHigh(g, S, k, opts, emerge) {
    const R = rnd(99), locked = new Set(opts.locked || []);
    // Coralspire's pink spires
    for (const [x, y, s] of [[540, 946, 1], [586, 958, 0.8], [520, 980, 0.7], [612, 944, 0.65], [556, 1004, 0.6]]) {
      const [sx, sy] = S(x, y), h = 16 * s * k, w = 3.2 * s * k;
      g.fillStyle = 'rgba(20,80,100,0.3)'; g.beginPath(); g.ellipse(sx + w, sy + w * 0.4, w * 1.4, w * 0.6, 0, 0, 7); g.fill();
      const gr = g.createLinearGradient(sx - w, 0, sx + w, 0); gr.addColorStop(0, '#ffb6c4'); gr.addColorStop(0.5, '#f48aa2'); gr.addColorStop(1, '#c45a78'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(sx - w, sy); g.quadraticCurveTo(sx - w * 1.1, sy - h * 0.6, sx - w * 0.6, sy - h); g.arc(sx, sy - h, w * 0.6, Math.PI, 0); g.quadraticCurveTo(sx + w * 1.1, sy - h * 0.6, sx + w, sy); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(sx, sy, w * 1.3, w * 0.45, 0, 0, Math.PI); g.fill();
    }
    // palms on the lagoon islet
    for (const [x, y] of [[598, 986], [604, 990]]) { const [sx, sy] = S(x, y); TREE.palm(g, sx, sy, 8 * k, R); }
    // Mistwillow: big willows round the pond
    for (const [x, y, s] of [[244, 712, 1.6], [356, 716, 1.5], [338, 790, 1.4], [262, 786, 1.3]]) { const [sx, sy] = S(x, y); TREE.willow(g, sx, sy, 11 * s * k, R); }
    // Lanternfen: lantern posts
    for (const [x, y] of [[380, 604], [404, 584], [424, 566], [478, 574], [470, 520], [412, 520]]) { const [sx, sy] = S(x, y);
      g.strokeStyle = '#2a2018'; g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - 8 * k); g.stroke();
      if (!locked.has('lanternfen') && !opts.noGlow) glow(g, sx, sy - 8 * k, 9 * k, [255, 190, 110], 0.45);
      g.fillStyle = '#ffd890'; g.beginPath(); g.arc(sx, sy - 8 * k, 1.4 * k, 0, 7); g.fill(); }
    // Dragonmere: pagoda and a red gate
    { const [px, py] = S(652, 366); const tiers = 4;
      for (let t = 0; t < tiers; t++) { const yy = py - t * 4.2 * k, ww = (8 - t * 1.4) * k;
        g.fillStyle = '#3a1a20'; g.fillRect(px - ww * 0.55, yy - 3.4 * k, ww * 1.1, 3.4 * k);
        g.fillStyle = '#b8323c'; g.beginPath(); g.moveTo(px - ww, yy - 2.6 * k); g.quadraticCurveTo(px, yy - 5.2 * k, px + ww, yy - 2.6 * k); g.lineTo(px + ww * 0.7, yy - 4.4 * k); g.lineTo(px - ww * 0.7, yy - 4.4 * k); g.closePath(); g.fill(); }
      g.fillStyle = '#e8b04a'; g.fillRect(px - 0.5 * k, py - tiers * 4.2 * k - 3.5 * k, k, 3 * k);
      const [gx, gy] = S(612, 408); g.fillStyle = '#c23a3a'; g.fillRect(gx - 4 * k, gy - 7 * k, 1.1 * k, 7 * k); g.fillRect(gx + 3 * k, gy - 7 * k, 1.1 * k, 7 * k); g.fillRect(gx - 5.5 * k, gy - 8 * k, 11 * k, 1.4 * k); g.fillRect(gx - 4.5 * k, gy - 6 * k, 9 * k, 0.9 * k); }
    // Sirensong: a lighthouse on the headland
    { const [lx, ly] = S(96, 418); g.fillStyle = 'rgba(10,10,30,0.3)'; g.beginPath(); g.ellipse(lx + 3 * k, ly, 4 * k, 1.6 * k, 0, 0, 7); g.fill();
      g.fillStyle = '#ecebf4'; g.beginPath(); g.moveTo(lx - 2.2 * k, ly); g.lineTo(lx - 1.4 * k, ly - 13 * k); g.lineTo(lx + 1.4 * k, ly - 13 * k); g.lineTo(lx + 2.2 * k, ly); g.closePath(); g.fill();
      g.fillStyle = '#c04a5a'; g.fillRect(lx - 1.9 * k, ly - 5 * k, 3.8 * k, 1.6 * k); g.fillRect(lx - 1.6 * k, ly - 10 * k, 3.2 * k, 1.5 * k); g.fillStyle = '#2a2840'; g.fillRect(lx - 1.8 * k, ly - 15.5 * k, 3.6 * k, 2.6 * k);
      g.fillStyle = '#fff2c8'; g.fillRect(lx - 1.1 * k, ly - 15 * k, 2.2 * k, 1.6 * k); }
    // Frostveil: ice cliffs at the fjord head
  }

  /* ---------- Emberfern Caldera ---------- */
  // where its lava runs (the game draws the glowing lava itself, over the dark channels painted here)
  const LAVA = [
    [[874, 624], [866, 641], [855, 660], [842, 676], [826, 688], [808, 696], [793, 700]],
    [[891, 624], [899, 640], [905, 655], [913, 668]],
  ];
  const path = (g, S, pts) => { g.beginPath(); pts.forEach(([x, y], i) => { const [sx, sy] = S(x, y); i ? g.lineTo(sx, sy) : g.moveTo(sx, sy); }); };
  function emberDetails(g, S, k) {
    const R = rnd(321);
    // the lava's channel down to the sea, crusted black at its edges
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(26,14,12,0.75)'; g.lineWidth = 5 * k; path(g, S, LAVA[0].slice(3)); g.stroke();
    g.strokeStyle = 'rgba(70,24,14,0.9)'; g.lineWidth = 2.4 * k; g.stroke();
    // hot springs: milky turquoise in white rims
    for (const [x, y, r] of HOT) { const [sx, sy] = S(x, y);
      g.strokeStyle = 'rgba(236,230,214,0.9)'; g.lineWidth = 1.3 * k; g.beginPath(); g.ellipse(sx, sy, (r + 1) * k, (r + 1) * 0.8 * k, 0, 0, 7); g.stroke();
      g.fillStyle = 'rgba(170,240,232,0.55)'; g.beginPath(); g.ellipse(sx - 0.8 * k, sy - 0.6 * k, r * 0.55 * k, r * 0.4 * k, 0, 0, 7); g.fill(); }
    // basalt columns standing in the lake, and a few along the shore
    for (const [cx, cy, n] of [[934, 790, 9], [878, 816, 5], [960, 700, 6]]) {
      for (let i = 0; i < n; i++) { const x = cx + (R() - 0.5) * 12, y = cy + (R() - 0.5) * 9, r = (1.3 + R() * 1.2) * k, [sx, sy] = S(x, y), h = (1.5 + R() * 3) * k;
        g.fillStyle = 'rgba(8,10,14,0.4)'; g.beginPath(); g.ellipse(sx + r, sy + r * 0.5, r * 1.3, r * 0.6, 0, 0, 7); g.fill();
        g.fillStyle = '#2a2a30'; g.fillRect(sx - r, sy - h, r * 2, h);
        g.fillStyle = '#5a5a66'; g.beginPath(); for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283 + 0.5; const px = sx + Math.cos(a) * r, py = sy - h + Math.sin(a) * r * 0.6; q ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill(); }
    }
    // tree ferns and horsetails round the lake and on the lower slopes
    const ferns = [[852, 730, 1.1], [866, 752, 1], [938, 708, 1.1], [952, 724, 0.9], [960, 760, 1], [846, 770, 0.9], [952, 812, 0.8], [858, 798, 0.9], [918, 720, 0.8], [828, 720, 0.9], [940, 836, 0.8], [872, 834, 0.85]];
    for (const [x, y, sz] of ferns.sort((a, b) => a[1] - b[1])) { const [sx, sy] = S(x, y); TREE.fern(g, sx, sy, 9 * sz * k, R); }
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = 40 + R() * 8, [sx, sy] = S(904 + Math.cos(a) * d * 1.15, 792 + Math.sin(a) * d * 0.8);
      g.strokeStyle = R() < 0.5 ? '#6aa04a' : '#4e8a3e'; g.lineWidth = 0.7 * k; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (R() - 0.5) * k, sy - (3 + R() * 3) * k); g.stroke(); }
  }

  // the volcano, its own layer (it rises out of the island): base centre (882, 690)
  const CONE_ART = { bx: 882, by: 690, bw: 64, h: 76, cw: 13 };
  function cone(g, view) {
    const { x0, y0, k } = view, S = (x, y) => [(x - x0) * k, (y - y0) * k];
    const { bx: X, by: Y, bw, h, cw } = CONE_ART, R = rnd(5150);
    const [bx, by] = S(X, Y), top = by - h * k, W = bw * k;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // its shadow on the island, away from the light
    g.save(); g.filter = `blur(${3 * k}px)`; g.fillStyle = 'rgba(8,6,10,0.26)'; g.beginPath(); g.moveTo(bx - W * 0.3, by + 2 * k); g.quadraticCurveTo(bx + W * 1.0, by + 14 * k, bx + W * 1.3, by + 4 * k); g.lineTo(bx + cw * k, top + 10 * k); g.closePath(); g.fill(); g.restore();
    const body = () => { g.beginPath(); g.moveTo(bx - W, by); g.quadraticCurveTo(bx - W * 0.4, by - h * k * 0.46, bx - cw * k, top); g.lineTo(bx + cw * k, top); g.quadraticCurveTo(bx + W * 0.4, by - h * k * 0.46, bx + W, by); g.quadraticCurveTo(bx, by + 10 * k, bx - W, by); g.closePath(); };
    body();
    let gr = g.createLinearGradient(bx - W, 0, bx + W, 0);
    gr.addColorStop(0, '#7a665c'); gr.addColorStop(0.36, '#5a463f'); gr.addColorStop(0.6, '#3a2a28'); gr.addColorStop(1, '#1a1214'); g.fillStyle = gr; g.fill();
    g.save(); body(); g.clip();
    // ash near the top, warm rock low down
    gr = g.createLinearGradient(0, top, 0, by); gr.addColorStop(0, 'rgba(176,166,158,0.55)'); gr.addColorStop(0.35, 'rgba(150,140,132,0.12)'); gr.addColorStop(0.75, 'rgba(110,60,40,0.12)'); gr.addColorStop(1, 'rgba(40,70,36,0.5)');
    g.fillStyle = gr; g.fillRect(bx - W - 4, top - 4, W * 2 + 8, by - top + 16);
    // rough rock: speckles, lighter where the light falls
    for (let i = 0; i < 900; i++) { const u = R() * 2 - 1, v = R(), x = bx + u * (cw * k + (W - cw * k) * v), y = top + v * h * k * (0.96 + R() * 0.06);
      const lit = u < 0 ? 0.5 - u * 0.3 : 0.25;
      g.fillStyle = R() < 0.55 ? `rgba(18,12,12,${0.18 + R() * 0.2})` : `rgba(226,206,190,${lit * (0.12 + R() * 0.16)})`;
      g.fillRect(x, y, (0.6 + R() * 1.1) * k, (0.5 + R() * 0.8) * k); }
    // gullies: irregular grooves from the rim, fading as they spread down the slopes, a lit lip on the sunny side
    const us = []; for (let i = 0; i < 12; i++) us.push(-0.95 + (i + 0.2 + R() * 0.6) / 12 * 1.9);
    for (const u of us) {
      const len = 0.55 + R() * 0.4, bend = (R() - 0.5) * 0.18;
      const pts = []; for (let q = 0; q <= 10; q++) { const t = q / 10 * len, x = bx + (u + bend * Math.sin(t * 3.1)) * (cw * k + (W - cw * k) * t * 0.98), y = top + 2 * k + t * (h * k - 2 * k) + (u * u) * t * 4 * k; pts.push([x, y]); }
      for (let q = 0; q < 10; q++) { const f = 1 - q / 10, [x1, y1] = pts[q], [x2, y2] = pts[q + 1];
        g.strokeStyle = `rgba(14,8,8,${(0.25 + 0.3 * Math.max(0, u)) * f})`; g.lineWidth = (0.7 + 1.6 * (q / 10)) * k * (0.7 + R() * 0.5); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        if (u < 0.35) { g.strokeStyle = `rgba(232,212,196,${(0.1 + 0.16 * Math.max(0, -u)) * f})`; g.lineWidth = 0.55 * k; g.beginPath(); g.moveTo(x1 - 1.3 * k, y1); g.lineTo(x2 - 1.5 * k, y2); g.stroke(); } }
    }
    // the lava's channels, dark (the game lights them)
    for (const L of LAVA) { g.strokeStyle = 'rgba(30,10,8,0.85)'; g.lineWidth = 3.4 * k; path(g, S, L.slice(0, 5)); g.stroke(); g.strokeStyle = 'rgba(90,30,16,0.9)'; g.lineWidth = 1.4 * k; g.stroke(); }
    g.restore();
    // ferns climbing the foot of the slope in clumps, some reaching up the gullies
    const crowns = [];
    for (let i = 0; i < 16; i++) { const cu = -1 + (i + 0.5) / 16 * 2 + (R() - 0.5) * 0.08, up = R() < 0.35 ? 0.12 + R() * 0.16 : R() * 0.06, n = 3 + Math.floor(R() * 4);
      for (let j = 0; j < n; j++) { const t = up * R(), u = cu * (1 - t * 0.9) + (R() - 0.5) * 0.07;
        crowns.push({ x: bx + u * (cw * k + (W - cw * k) * (1 - t)), y: by - t * h * k + (1 - u * u) * 7 * k - (1 + R() * 4) * k, r: (2.2 + R() * 2.6) * k * (1 - t * 0.6) }); } }
    crowns.sort((a, b) => a.y - b.y);
    for (const { x, y, r } of crowns) {
      g.fillStyle = 'rgba(10,22,10,0.4)'; g.beginPath(); g.arc(x + r * 0.35, y + r * 0.4, r, 0, 7); g.fill();
      const fg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); fg.addColorStop(0, '#7cb45e'); fg.addColorStop(0.55, '#4a8240'); fg.addColorStop(1, '#2a542a');
      g.fillStyle = fg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    // the crater: a rim, a dark throat, the fire deep inside
    g.fillStyle = '#9a8a80'; g.beginPath(); g.ellipse(bx, top, cw * k * 1.08, 4.6 * k, 0, 0, 7); g.fill();
    g.fillStyle = '#1c0e0c'; g.beginPath(); g.ellipse(bx + 0.4 * k, top + 0.5 * k, cw * k * 0.86, 3.4 * k, 0, 0, 7); g.fill();
    gr = g.createRadialGradient(bx, top + k, 0, bx, top + k, cw * k * 0.8); gr.addColorStop(0, 'rgba(255,214,140,1)'); gr.addColorStop(0.4, 'rgba(255,120,40,0.9)'); gr.addColorStop(1, 'rgba(160,40,20,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(bx + 0.4 * k, top + 0.6 * k, cw * k * 0.8, 3 * k, 0, 0, 7); g.fill();
    g.restore();
  }

  /* ---------- where each water's fog lies while it is closed ---------- */
  function mask(id, view) {
    const { x0, y0, k, w: pw, h: ph } = view, b = BIOMES.findIndex(q => q.id === id), out = new Float32Array(pw * ph), w = new Float64Array(NB + 1);
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const x = x0 + (i + 0.5) / k, y = y0 + (j + 0.5) / k;
      weights(x, y, w, false, false);
      // over its own land (and the shallows just off it), and round its fishing spot, which may be out on the water
      const land = sstep(-0.1, 0.03, landVal(x, y, 0)), s = SPOTS[id], spot = 1 - sstep(45, 95, Math.hypot(x - s.x, y - s.y));
      out[j * pw + i] = sstep(0.22, 0.68, w[b]) * Math.max(land, spot);
    }
    return out;
  }

  return { W, H, SPOTS, BIOMES, CONE, CONE_ART, HOT, LAVA, terrain, details, cone, mask };
})();
