/* Tidesong — Emberfern Caldera: nineteen fish from before time, painted with the same hand as the rest
   (js/fish-art.js lends its helpers through FishArt.kit, js/fish-art2.js its painter through FishArt.kit2).
   Each has one colour of its own, taken from the caldera: bronze and verdigris, cobalt glaze, sulfur,
   obsidian, ember, fern. Armour is part of the fish, never a lid on it: one outline runs round shield and
   body together, and the plates are painted inside it (seams with a lit lip, a polished centre to each
   plate). Markings are designed, not scattered: bands, saddles, rows of spots, dapples, ringed plates.
   Spines grow from the front of their fins. The strangest ones (the Bothriolepis and its arms, the
   Ammonite, the Anomalocaris seen from above, the Tiktaalik, the Ichthyosaur, the Plesiosaur, the
   Dunkleosteus and the Megalodon) are drawn by hand. Every drawing faces right, about 200 units nose to
   tail, centred near (0, 0); each comes with the box it fills. */
'use strict';
(() => {
  const K = FishArt.kit, P = FishArt.kit2;
  const { TAU, lg, rg, circle, clipTo, fin, eye, line, spots, scales, through, ribbon, ribbonRays, edgeY } = K;
  const { fish, padFin, tailPath2, tailX, bars, stripe, squiggles, sweep, twinkle, motes, shadeFree } = P;
  const reg = (id, f, box) => FishArt.add(id, f, box);
  // a tail's swing: as it swims, or (on the line) held by the pose
  const swing = sw => (K.pose === null ? sw : sw * 0.3 + K.pose * 0.16);

  /* ---------- shared touches ---------- */
  /* A smooth outline through points (Catmull-Rom); a point written [x, y, 1] is a sharp corner. Adds to the
     current path (no beginPath), so several can make one shape. */
  function shape(ctx, pts, closed = true) {
    const n = pts.length, at = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      let ax = (p2[0] - p0[0]) / 6, ay = (p2[1] - p0[1]) / 6, bx = (p3[0] - p1[0]) / 6, by = (p3[1] - p1[1]) / 6;
      if (p1[2]) ax = ay = 0;
      if (p2[2]) bx = by = 0;
      ctx.bezierCurveTo(p1[0] + ax, p1[1] + ay, p2[0] - bx, p2[1] - by, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  // a colour part-way along a list of [at, [r, g, b]] stops
  function mix(stops, k, a = 1) {
    k = Math.max(0, Math.min(1, k));
    let i = 0; while (i < stops.length - 2 && k > stops[i + 1][0]) i++;
    const [k0, c0] = stops[i], [k1, c1] = stops[i + 1], f = (k - k0) / ((k1 - k0) || 1);
    return `rgba(${c0.map((v, j) => Math.round(v + (c1[j] - v) * f)).join(',')},${a})`;
  }
  // the seams between plates of armour: a dark line with a lit lip beside it
  function suture(ctx, pts, dark = 'rgba(30,20,10,0.6)', lit = 'rgba(255,240,210,0.3)', lw = 1.4) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); through(ctx, pts.map(([x, y]) => [x + 0.8, y + 0.9]), true); ctx.strokeStyle = lit; ctx.lineWidth = lw * 0.8; ctx.stroke();
    ctx.beginPath(); through(ctx, pts, true); ctx.strokeStyle = dark; ctx.lineWidth = lw; ctx.stroke();
  }
  // a soft pool of colour (a plate's polished centre, a patina, a blush), r across
  function pool(ctx, x, y, r, col, sy = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, sy);
    ctx.fillStyle = rg(ctx, 0, 0, 0, 0, 0, r, [[0, col], [1, col.replace(/[\d.]+\)$/, '0)')]]);
    ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
  }
  // a line that glows (ember seams, gill slits): lit additively, breathing with ph
  function glow(ctx, pts, rgb, w, a) {
    if (a <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [lw, k] of [[w * 3.2, 0.16], [w * 1.7, 0.34], [w * 0.7, 0.9]]) { ctx.beginPath(); through(ctx, pts, true); ctx.strokeStyle = `rgba(${rgb},${a * k})`; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  }
  /* A fin with a spine for its leading edge (the spiny sharks, the old sharks): the spine stands from the
     root (x, y) at angle ang, len long; the membrane runs back from it to a root `back` units behind,
     its trailing edge curved in. */
  function spineFin(ctx, x, y, ang, len, back, fill, o = {}) {
    const ca = Math.cos(ang), sa = Math.sin(ang), tip = [x + ca * len, y + sa * len], end = [x - back, y + (o.dy || 0)];
    const m = [x + ca * len * 0.9, y + sa * len * 0.9], mid = [(m[0] + end[0]) / 2, (m[1] + end[1]) / 2];
    const ctl = [mid[0] + (x - mid[0]) * (o.cut ?? 0.4), mid[1] + (y - mid[1]) * (o.cut ?? 0.4)];
    fin(ctx, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(m[0], m[1]); ctx.quadraticCurveTo(ctl[0], ctl[1], end[0], end[1]); ctx.closePath(); }, fill, {
      edge: o.edge || 'rgba(30,20,10,0.4)', ew: 0.9, fan: o.rays ? [x + 2, y, o.rays, 26] : undefined,
    });
    // the spine itself: tapered, ivory, lit along its front
    const w = o.w ?? 2.2, nx = -sa, ny = ca;
    ctx.beginPath(); ctx.moveTo(x + nx * w, y + ny * w); ctx.quadraticCurveTo(x + ca * len * 0.6 + nx * w * 0.6, y + sa * len * 0.6 + ny * w * 0.6, tip[0], tip[1]);
    ctx.quadraticCurveTo(x + ca * len * 0.6 - nx * w * 0.5, y + sa * len * 0.6 - ny * w * 0.5, x - nx * w, y - ny * w); ctx.closePath();
    ctx.fillStyle = lg(ctx, x + nx * w, y + ny * w, x - nx * w, y - ny * w, o.spine || [[0, '#fff6e2'], [1, '#c8b08a']]); ctx.fill();
    ctx.strokeStyle = o.spineEdge || 'rgba(60,40,20,0.55)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  /* A free fin from two roots on the body (r0 front, r1 rear) to a tip, its edges bowed out by `bow`. */
  function freeFin(ctx, r0, r1, tip, fill, o = {}) {
    const bow = o.bow ?? 0.25, c0 = [(r0[0] + tip[0]) / 2, (r0[1] + tip[1]) / 2], c1 = [(r1[0] + tip[0]) / 2, (r1[1] + tip[1]) / 2];
    const n0 = [-(tip[1] - r0[1]) * bow, (tip[0] - r0[0]) * bow], n1 = [(tip[1] - r1[1]) * (o.cut ?? 0.15), -(tip[0] - r1[0]) * (o.cut ?? 0.15)];
    fin(ctx, () => { ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.quadraticCurveTo(c0[0] + n0[0], c0[1] + n0[1], tip[0], tip[1]); ctx.quadraticCurveTo(c1[0] + n1[0], c1[1] + n1[1], r1[0], r1[1]); ctx.closePath(); }, fill, {
      edge: o.edge, ew: o.ew, fan: o.rays ? [(r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2, o.rays, o.n || 30] : undefined, deco: o.deco,
    });
  }
  // a row of teeth along a jaw line (pts), each h tall (+ up, - down), shaded so they read at any size
  function teeth(ctx, pts, h, w, o = {}) {
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i], hh = Array.isArray(h) ? h[i] : h, ww = Array.isArray(w) ? w[i] : w;
      ctx.beginPath(); ctx.moveTo(x - ww, y); ctx.quadraticCurveTo(x - ww * 0.3, y - hh * 0.55, x + (o.lean || 0) * hh, y - hh); ctx.quadraticCurveTo(x + ww * 0.4, y - hh * 0.5, x + ww, y); ctx.closePath();
      ctx.fillStyle = lg(ctx, x - ww, 0, x + ww, 0, [[0, o.lit || '#fffaf0'], [1, o.dark || '#d8ccb0']]); ctx.fill();
      ctx.strokeStyle = o.edge || 'rgba(60,40,24,0.6)'; ctx.lineWidth = o.ew || 0.7; ctx.stroke();
    }
  }
  /* A lobed fin (the lobe-fins, the fishapod): a fleshy, scaled stalk from (x, y) at angle ang, len long,
     ending in a fan of rays; it rows slowly. */
  function lobe(ctx, x, y, ang, len, w, t, ph, flesh, fan, edge, ray = 'rgba(255,240,200,0.32)') {
    const a = ang + Math.sin(t * 1.4 + ph) * 0.28, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    const Pt = (u, v) => [x + ca * len * u + nx * w * v, y + sa * len * u + ny * w * v];
    fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...Pt(0.45, -0.3)); through(ctx, [Pt(0.45, -0.3), Pt(0.75, -1.2), Pt(1.06, -0.7), Pt(1.14, 0), Pt(1.06, 0.7), Pt(0.75, 1.2), Pt(0.45, 0.3)], false); ctx.closePath(); }, fan, { edge, fan: [Pt(0.45, 0)[0], Pt(0.45, 0)[1], ray, 36] });
    fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...Pt(0, -0.46)); through(ctx, [Pt(0, -0.46), Pt(0.3, -0.58), Pt(0.58, -0.32), Pt(0.64, 0), Pt(0.58, 0.32), Pt(0.3, 0.58), Pt(0, 0.46)], false); ctx.closePath(); }, flesh, {
      edge, deco: () => { const m = Pt(0.32, -0.2); pool(ctx, m[0], m[1], w * 0.9, 'rgba(255,250,220,0.3)'); ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 0.9; for (let k = 1; k <= 3; k++) { const p = Pt(k * 0.16, -0.6), q = Pt(k * 0.16, 0.6); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(...Pt(k * 0.16 + 0.06, 0), q[0], q[1]); ctx.stroke(); } },
    });
  }
  /* A limb along a centreline C with half-widths W: one smooth outline, rounded at its far end, filled
     across its root (fill takes the root's two edge points); deco is painted inside it. */
  function stalk(ctx, C, W, fill, edge, deco) {
    const n = C.length, N = C.map((p, i) => {
      const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      return [-dy / d, dx / d];
    });
    const L = C.map(([x, y], i) => [x + N[i][0] * W[i], y + N[i][1] * W[i]]), R = C.map(([x, y], i) => [x - N[i][0] * W[i], y - N[i][1] * W[i]]);
    const e = C[n - 1], ang = Math.atan2(e[1] - C[n - 2][1], e[0] - C[n - 2][0]);
    const path = () => { ctx.beginPath(); through(ctx, L, true); ctx.arc(e[0], e[1], Math.max(0.3, W[n - 1]), ang + Math.PI / 2, ang - Math.PI / 2, true); through(ctx, R.slice().reverse(), false); ctx.closePath(); };
    path(); ctx.fillStyle = fill(L[0], R[0]); ctx.fill();
    if (deco) clipTo(ctx, path, () => deco(L, R, N));
    path(); ctx.strokeStyle = edge; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.stroke();
    return { L, R, N };
  }
  // embers drifting up past the fish of the caldera
  const embers = (ctx, t, n, x0, x1, y0, y1, seed) => motes(ctx, t, n, x0, x1, y0, y1, '255,170,90', seed);
  /* ================= COMMON ================= */

  // Knightia: the fossil herring, quick and silver, with a band of copper fire and rose-pink fins
  {
    const b = { n: 96, t: -74, th: 9, top: 36, bot: 34, fb: 0.12, rr: 0.42, ny: 3 };
    const rose = 'rgba(244,146,170,0.82)', roseE = 'rgba(255,220,228,0.75)', rays = 'rgba(150,50,80,0.28)';
    reg('knightia', fish({
      b, body: [[0, '#1c2856'], [0.22, '#3a5898'], [0.42, '#a6bad8'], [0.62, '#e4ebf4'], [1, '#fbfcfe']], edge: 'rgba(24,34,70,0.5)', sheen: 0.46,
      tail: { shape: 'fork', L: 46, s: 34, fill: [[0, 'rgba(226,112,146,0.92)'], [0.5, 'rgba(252,206,216,0.88)'], [1, 'rgba(226,112,146,0.92)']], rays, edge: roseE, sp: 3.2 },
      fins: [
        { x0: 6, x1: -16, h: 24, shape: 'peak', fill: rose, rays, edge: roseE },
        { x0: -40, x1: -60, h: 14, shape: 'back', bottom: true, fill: rose, edge: roseE },
        { x0: 0, x1: -14, h: 14, shape: 'tri', bottom: true, fill: rose, edge: roseE },
      ],
      pat: (ctx, t) => {
        scales(ctx, -74, 90, -34, 30, 7, 'rgba(30,50,90,0.2)', 0.7, 'rgba(255,255,255,0.35)');
        // a band of copper fire along the flank
        const band = [[-72, -3], [-20, -6], [40, -7], [84, -4]];
        stripe(ctx, band, 8, 'rgba(240,150,70,0.26)');
        stripe(ctx, band, 2.4, 'rgba(255,206,120,0.85)');
        // the shoulder spot of a herring, and a fading line of smaller ones
        for (const [x, r, a] of [[54, 5.4, 0.9], [40, 3.6, 0.75], [29, 3.2, 0.62], [19, 2.8, 0.5], [10, 2.4, 0.38]]) { circle(ctx, x, -15, r); ctx.fillStyle = `rgba(16,22,58,${a})`; ctx.fill(); }
        // the keel of little scutes along the belly
        ctx.fillStyle = 'rgba(170,184,206,0.7)';
        for (let x = -56; x < 64; x += 8) { const y = edgeY(b, x, true) - 2; ctx.beginPath(); ctx.moveTo(x - 3.4, y - 1); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x - 1, y + 2.6); ctx.closePath(); ctx.fill(); }
        sweep(ctx, t, 60, 0.45);
      },
      gill: [66, 22, 24, 'rgba(30,44,80,0.45)', 9],
      front: [{ k: 'pad', x: 60, y: 14, ang: 2.55, len: 22, w: 7, fill: rose, edge: roseE }],
      eye: [82, -6, 7.4, '#f2f5fa', { irisEdge: '#7a8cb0' }],
      mouth: [97, 1, 93, -6, 88, -6, 'rgba(24,34,70,0.6)', 1.4],
    }), [-124, 100, -48, 40]);
  }

  // Dapedium: round as a plate, tiled in enamel scales like a mosaic: peacock-blue above, gold below
  {
    const b = { n: 78, t: -62, th: 12, top: 68, bot: 62, fb: 0.24, rr: 0.48, ny: 6, k: 0.92 };
    const fc = 'rgba(64,40,118,0.92)', gold = 'rgba(250,206,110,0.7)', rays = 'rgba(200,170,255,0.25)';
    const TILE = [[0, [40, 190, 220]], [0.4, [96, 104, 226]], [0.7, [150, 90, 200]], [1, [244, 186, 84]]];
    reg('dapedium', fish({
      b, body: [[0, '#090b26'], [0.32, '#141a4a'], [0.6, '#221c56'], [0.82, '#4a2e52'], [1, '#8a5a3a']], edge: 'rgba(6,6,24,0.7)', sheen: 0.26, belly: 0.1,
      tail: { shape: 'notch', L: 40, s: 40, fill: [[0, '#2a1c5a'], [0.5, '#4a2e86'], [1, '#2a1c5a']], rays, edge: gold, ew: 1.4 },
      fins: [
        { x0: 10, x1: -56, h: 26, shape: 'low', fill: fc, rays, edge: gold, ew: 1.4 },
        { x0: -14, x1: -56, h: 22, shape: 'low', bottom: true, fill: fc, rays, edge: gold, ew: 1.4 },
        { x0: 26, x1: 12, h: 18, shape: 'tri', bottom: true, fill: 'rgba(110,60,140,0.92)', edge: gold },
      ],
      pat: (ctx, t) => {
        // thick enamel scales, each a little tile with dark grout between, catching the light on one facet
        const s = 10.5;
        for (let j = 0; j < 28; j++) for (let i = 0; i < 16; i++) {
          const x = -66 + i * s + (j % 2) * s / 2, y = -70 + j * s / 2, k = (y + 62) / 124, h = s * 0.44;
          ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + h, y); ctx.lineTo(x, y + h); ctx.lineTo(x - h, y); ctx.closePath();
          ctx.fillStyle = mix(TILE, k + Math.sin(i * 1.7 + j) * 0.04, 0.42 + (1 - Math.abs(k - 0.45)) * 0.16); ctx.fill();
          ctx.beginPath(); ctx.moveTo(x - h * 0.7, y - h * 0.1); ctx.lineTo(x, y - h * 0.8); ctx.lineTo(x + h * 0.15, y - h * 0.55); ctx.lineTo(x - h * 0.45, y + h * 0.05); ctx.closePath();
          ctx.fillStyle = `rgba(255,255,255,${0.32 - k * 0.18})`; ctx.fill();
        }
        sweep(ctx, t, 50, 0.32);
      },
      gill: [52, 40, 36, 'rgba(250,206,110,0.45)', 10, 1.6],
      front: [{ k: 'pad', x: 46, y: 18, ang: 2.5, len: 24, w: 9, fill: 'rgba(110,60,140,0.92)', edge: gold }],
      eye: [64, -10, 7, '#f6c64a', { irisEdge: '#9a5a10' }],
      top: ctx => {
        // the little mouth, and its peg teeth
        line(ctx, [79, 8, 75, 13, 70, 12], 'rgba(10,8,30,0.75)', 1.6);
        ctx.fillStyle = '#f8f0dc';
        for (const x of [76, 73.5]) { ctx.beginPath(); ctx.ellipse(x, 10.4, 1, 1.7, 0.3, 0, TAU); ctx.fill(); }
      },
    }), [-108, 82, -70, 66]);
  }

  // Cephalaspis: a jawless fish under a horseshoe shield of polished bronze, green with age in its hollows;
  // its eyes sit on top, and the sense fields along the rim glow faintly as it listens
  {
    const OUT = [[103, 8], [99, -6], [88, -18], [68, -26], [42, -28], [20, -25], [6, -21], [-20, -15], [-50, -9], [-74, -6, 1], [-74, 6, 1], [-50, 8], [-24, 11], [-2, 13], [2, 15], [-22, 27, 1], [12, 22], [44, 22], [80, 19], [97, 15]];
    const EDGE = 'rgba(40,22,6,0.7)';
    reg('cephalaspis', (ctx, t) => {
      const sw = Math.sin(t * 2.6) * 0.09, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      // the tail, long above like a shark's, and the little fin on its back
      tailX(ctx, -72, 'shark', 42, 26, sw, lg(ctx, 0, -26, 0, 26, [[0, '#4a2c10'], [0.5, '#8a5a26'], [1, '#4a2c10']]), { edge: EDGE, rays: 'rgba(40,22,6,0.25)' });
      freeFin(ctx, [-30, -13], [-50, -9], [-52, -28], '#7a4c1c', { edge: EDGE, rays: 'rgba(40,22,6,0.3)', bow: 0.2 });
      shadeFree(ctx, path, [-74, -28, 103, 27], [[0, '#3c240a'], [0.3, '#7c4c1a'], [0.6, '#b47c36'], [0.85, '#dcb06c'], [1, '#f0d8a2']], EDGE, { sheen: 0.34, pattern: () => {
        // behind the shield: tall narrow scales in rows
        for (let x = -72; x < 4; x += 5) {
          ctx.strokeStyle = 'rgba(50,28,8,0.38)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, -30); ctx.quadraticCurveTo(x - 3, 0, x - 1, 30); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,226,170,0.18)'; ctx.beginPath(); ctx.moveTo(x + 1.4, -30); ctx.quadraticCurveTo(x - 1.6, 0, x + 0.4, 30); ctx.stroke();
        }
        // the shield (everything ahead of the seam)
        ctx.save(); ctx.beginPath(); ctx.moveTo(8, -40); ctx.quadraticCurveTo(17, -4, 2, 40); ctx.lineTo(130, 40); ctx.lineTo(130, -40); ctx.closePath(); ctx.clip();
        ctx.fillStyle = 'rgba(70,34,6,0.22)'; ctx.fillRect(0, -40, 130, 80);
        // tesserae: a fine net of little plates, barely raised
        ctx.strokeStyle = 'rgba(60,30,6,0.2)'; ctx.lineWidth = 0.6;
        for (let r = 0, y = -30; y < 26; y += 3.6, r++) for (let x = 4 + (r % 2) * 2.4; x < 106; x += 4.8) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.5; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 2.5, y + Math.sin(a) * 2.1); } ctx.closePath(); ctx.stroke(); }
        // polished where the dome turns to the light
        pool(ctx, 58, -19, 44, 'rgba(255,226,160,0.6)', 0.32);
        // verdigris along the rim, and a bright lip at the very edge
        path(); ctx.strokeStyle = 'rgba(60,176,148,0.42)'; ctx.lineWidth = 11; ctx.stroke();
        path(); ctx.strokeStyle = 'rgba(255,236,190,0.4)'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
        suture(ctx, [[8, -22], [13, -4], [4, 16]], 'rgba(40,22,6,0.6)', 'rgba(255,232,180,0.4)', 1.5);
        // the sense fields: narrow channels along the rim, glowing turquoise as it listens
        const a = 0.6 + 0.3 * Math.sin(t * 1.8);
        for (const [x, y, w, r] of [[34, -23.5, 11, -0.08], [56, -25.5, 9, 0.02], [87, -12.5, 7, 0.6], [52, 16.5, 15, 0.02]]) {
          ctx.beginPath(); ctx.ellipse(x, y, w, 1.9, r, 0, TAU); ctx.fillStyle = 'rgba(30,14,2,0.55)'; ctx.fill();
          ctx.beginPath(); ctx.ellipse(x, y, w - 1.4, 1.05, r, 0, TAU); ctx.fillStyle = `rgba(140,250,226,${a})`; ctx.fill();
        }
        sweep(ctx, t, 40, 0.3, 22);
      } });
      // the pectoral flap, tucked behind the horn
      padFin(ctx, { x: 4, y: 17, ang: 2.85, len: 26, w: 7, thin: 0.5, fill: 'rgba(160,104,44,0.95)', edge: EDGE, rays: 'rgba(40,22,6,0.25)' });
      // its eyes on the top of its head, the far one peeping over
      eye(ctx, 76, -24.5, 3.8, '#f0c040', { irisEdge: '#8a5a10', pupil: 0.62 });
      eye(ctx, 69, -21, 5.4, '#f6c84a', { irisEdge: '#8a5a10', pupil: 0.6 });
      line(ctx, [98, 15, 92, 17.5, 86, 17], 'rgba(40,22,6,0.65)', 1.3);
    }, [-130, 106, -38, 30]);
  }

  // Climatius: the "spiny shark", small and quick, every fin led by an ivory spine; slate above, cream below,
  // its fins the orange of embers
  {
    const b = { n: 94, t: -70, th: 8, top: 26, bot: 24, fb: 0.14, rr: 0.42, ny: 3 };
    const ember = 'rgba(244,122,52,0.9)', far = 'rgba(170,74,30,0.85)', EDGE = 'rgba(20,34,38,0.55)';
    reg('climatius', fish({
      b, body: [[0, '#14262c'], [0.28, '#2a4a52'], [0.55, '#6e9894'], [0.8, '#d4e2d2'], [1, '#f4f6ea']], edge: EDGE, sheen: 0.34,
      tail: { shape: 'shark', L: 44, s: 30, fill: [[0, '#c4501e'], [0.5, '#f08a3e'], [1, '#c4501e']], rays: 'rgba(110,30,10,0.3)', edge: 'rgba(255,210,150,0.6)', sp: 3.2, amp: 0.09 },
      fins: [
        // the far fins of each pair, just showing below
        (ctx) => { for (const [x, len, bk] of [[57, 20, 12], [41, 12, 8], [27, 12, 8], [13, 12, 8], [-3, 15, 10]]) spineFin(ctx, x, edgeY(b, x, true) - 4, 2.1, len, bk, far, { w: 1.8, spine: [[0, '#d8c8a4'], [1, '#9a8460']] }); },
      ],
      pat: (ctx, t) => {
        scales(ctx, -70, 86, -26, 24, 4.2, 'rgba(10,30,34,0.24)', 0.6, 'rgba(255,255,240,0.22)');
        // a dark saddle line along the back and a pale stripe below it
        stripe(ctx, [[-70, -6], [0, -10], [84, -6]], 5, 'rgba(10,24,30,0.3)');
        stripe(ctx, [[-70, -1], [0, -3], [84, -1]], 1.8, 'rgba(240,250,230,0.6)');
        sweep(ctx, t, 56, 0.3);
      },
      front: [
        (ctx) => {
          // two fins on its back, then a pectoral and a row of little paired fins along its belly, every one spined
          spineFin(ctx, 12, edgeY(b, 12) + 3, -2.1, 26, 18, ember, { rays: 'rgba(110,30,10,0.3)' });
          spineFin(ctx, -32, edgeY(b, -32) + 3, -2.15, 22, 16, ember, { rays: 'rgba(110,30,10,0.3)' });
          for (const [x, len, bk] of [[54, 22, 14], [38, 13, 9], [24, 13, 9], [10, 13, 9], [-6, 16, 11], [-34, 17, 13]]) spineFin(ctx, x, edgeY(b, x, true) - 2, 2.2, len, bk, ember, { rays: 'rgba(110,30,10,0.28)', w: 2 });
        },
      ],
      gill: [64, 18, 20, 'rgba(20,34,38,0.5)', 8],
      eye: [78, -6, 7, '#f6c04a', { irisEdge: '#9a5410' }],
      mouth: [93, 6, 88, 10, 80, 9, 'rgba(20,30,30,0.6)', 1.4],
    }), [-128, 98, -42, 34]);
  }

  // Priscacara: the fossil perch, gold as a sunrise, barred in deep teal, turquoise scribbles on its cheek
  // and a spiny fin tipped in red
  {
    const b = { n: 86, t: -64, th: 11, top: 52, bot: 46, fb: 0.14, rr: 0.4, ny: 4 };
    const fc = 'rgba(30,74,84,0.92)', red = 'rgba(236,84,48,0.85)', rays = 'rgba(160,230,230,0.28)';
    reg('priscacara', fish({
      b, body: [[0, '#4a3a0c'], [0.25, '#a07a1a'], [0.5, '#e6b834'], [0.75, '#f8de7a'], [1, '#fff4c8']], edge: 'rgba(70,46,8,0.55)', sheen: 0.36,
      tail: { shape: 'square', L: 38, s: 36, fill: [[0, '#1e5460'], [0.5, '#2e7080'], [1, '#1e5460']], rays, edge: red, ew: 1.8 },
      fins: [
        { x0: 32, x1: -52, h: 34, spines: 9, split: 0.55, softH: 0.95, fill: fc, rays, edge: red, ew: 1.8 },
        { x0: -14, x1: -54, h: 28, spines: 3, split: 0.35, softH: 0.95, bottom: true, fill: fc, rays, edge: red, ew: 1.8 },
        { x0: 22, x1: 8, h: 18, shape: 'tri', bottom: true, fill: red },
      ],
      pat: (ctx, t) => {
        scales(ctx, -64, 80, -50, 44, 7.5, 'rgba(120,80,10,0.28)', 0.8, 'rgba(255,250,210,0.3)');
        bars(ctx, [50, 24, -2, -28, -52], 10, 'rgba(20,70,80,0.42)', 5, -60, 34);
        // turquoise scribbles across its cheek and gill cover
        squiggles(ctx, 921, 9, 58, 80, -16, 16, 'rgba(60,200,210,0.75)', 1.6, 12);
        sweep(ctx, t, 50, 0.3);
      },
      gill: [54, 34, 32, 'rgba(90,60,10,0.5)', 10],
      front: [{ k: 'pad', x: 48, y: 16, ang: 2.5, len: 26, w: 9, fill: 'rgba(60,140,150,0.85)', edge: 'rgba(160,230,230,0.6)' }],
      eye: [68, -10, 6.8, '#ff7a34', { irisEdge: '#a0200a' }],
      mouth: [86, 6, 82, 11, 75, 10, 'rgba(80,40,6,0.65)', 1.6],
    }), [-108, 90, -72, 58]);
  }

  // Pteraspis: a jawless fish sealed in a shell of cobalt glaze, lined with pale growth rings; a pointed snout,
  // a spike behind, and a tail with its long lobe below
  {
    const OUT = [[130, 5, 1], [114, -3], [98, -13], [78, -24], [50, -30], [22, -30], [2, -27], [-8, -25], [-34, -45, 1], [-20, -20], [-44, -13], [-74, -6, 1], [-74, 6, 1], [-46, 11], [-16, 16], [10, 22], [50, 24], [88, 18], [112, 10]];
    const EDGE = 'rgba(4,10,36,0.7)';
    reg('pteraspis', (ctx, t) => {
      const sw = Math.sin(t * 2.6) * 0.08, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      // its tail is upside down to a shark's: the long lobe below
      ctx.save(); ctx.translate(-72, 0); ctx.rotate(swing(sw)); ctx.scale(1, -1);
      tailPath2(ctx, 'shark', 40, 26); ctx.fillStyle = lg(ctx, 0, -26, 0, 26, [[0, '#0c1c4a'], [0.5, '#2a4c96'], [1, '#0c1c4a']]); ctx.fill();
      ctx.strokeStyle = 'rgba(160,200,255,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
      shadeFree(ctx, path, [-74, -45, 130, 24], [[0, '#060e2e'], [0.3, '#0e225e'], [0.55, '#1a4090'], [0.8, '#3e6cb4'], [1, '#98b6e2']], EDGE, { sheen: 0.18, pattern: () => {
        // behind the shell, small scales in neat rows
        scales(ctx, -74, -10, -26, 22, 4.6, 'rgba(4,10,36,0.42)', 0.7, 'rgba(170,210,255,0.24)');
        // the shell: growth rings following its curve, embossed (a dark line and a lit one)
        const top = [[120, 1], [98, -12], [78, -23], [50, -29], [22, -29], [2, -26], [-8, -23]], topIn = [[100, 3], [84, -3], [64, -9], [40, -11], [16, -11], [0, -9], [-8, -7]];
        const bot = [[120, 8], [90, 17], [50, 23], [12, 21], [-10, 15]], botIn = [[100, 5], [80, 7], [50, 8], [12, 7], [-8, 4]];
        for (const [A, B, n] of [[top, topIn, 7], [bot, botIn, 4]]) for (let i = 1; i <= n; i++) {
          const k = i / (n + 1), pts = A.map((p, j) => [p[0] + (B[j][0] - p[0]) * k, p[1] + (B[j][1] - p[1]) * k]);
          ctx.lineCap = 'round';
          ctx.beginPath(); through(ctx, pts.map(([x, y]) => [x, y + 0.9]), true); ctx.strokeStyle = 'rgba(2,8,30,0.42)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.beginPath(); through(ctx, pts, true); ctx.strokeStyle = 'rgba(200,226,255,0.46)'; ctx.lineWidth = 0.9; ctx.stroke();
        }
        suture(ctx, [[-6, -24], [-13, -4], [-12, 16]], 'rgba(2,8,30,0.6)', 'rgba(200,226,255,0.35)', 1.4);
        pool(ctx, 60, -20, 40, 'rgba(220,236,255,0.28)', 0.34);
        sweep(ctx, t, 46, 0.36, 24);
      } });
      // the wing at its shoulder, swept back
      const wing = () => { ctx.beginPath(); shape(ctx, [[12, 0], [-4, 6], [-28, 13, 1], [-6, 12], [10, 9]]); };
      shadeFree(ctx, wing, [-28, 0, 12, 13], [[0, '#2a56a6'], [1, '#0e2258']], EDGE, { sheen: 0.4 });
      // the tip of the snout catches the light
      pool(ctx, 122, 4, 8, 'rgba(230,244,255,0.6)', 0.6);
      eye(ctx, 88, -8, 5.4, '#ffd040', { irisEdge: '#b06a10', pupil: 0.62 });
      line(ctx, [104, 13, 97, 15.5, 90, 15], 'rgba(4,10,36,0.6)', 1.3);
    }, [-126, 134, -50, 36]);
  }

  /* ================= RARE ================= */

  // Bothriolepis: a box of sulfur-yellow armour, plated like a tortoise, that rows along on two jointed
  // arms; its eyes sit close together on top, peering up
  {
    const OUT = [[102, 8], [99, -6], [90, -16], [74, -22], [58, -26], [40, -32], [18, -35], [-4, -32], [-18, -26], [-38, -17], [-66, -10], [-98, -5, 1], [-98, 5, 1], [-66, 9], [-38, 14], [-18, 20], [10, 24], [50, 25], [80, 21], [96, 15]];
    const EDGE = 'rgba(70,36,4,0.72)', SEAM = 'rgba(120,52,6,0.62)', LIP = 'rgba(255,246,206,0.5)';
    const ARM = [[0, '#f2cc58'], [0.5, '#c8901e'], [1, '#7a4608']], FAR = [[0, '#a87a22'], [0.55, '#7a5010'], [1, '#4a2c06']];
    // one arm: a long armoured oar from the side of its head shield, jointed once and swept back, its
    // edges toothed with little spines; it rows slowly
    const arm = (ctx, t, far) => {
      const row = Math.sin(t * 1.6 + (far ? 0.8 : 0)), sx = far ? 66 : 60, sy = far ? 12 : 16;
      const a1 = 2.12 + row * 0.16, l1 = 26, e = [sx + Math.cos(a1) * l1, sy + Math.sin(a1) * l1];
      const a2 = a1 + 0.5 + row * 0.1, l2 = 34, tip = [e[0] + Math.cos(a2) * l2, e[1] + Math.sin(a2) * l2];
      const at = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
      const C = [[sx, sy], at([sx, sy], e, 0.5), e, at(e, tip, 0.45), at(e, tip, 0.8), tip], W = [5.8, 5.4, 4.6, 3.6, 2.2, 0.5];
      // the little spines along both edges, behind the arm so only their points show
      const n = C.length, spines = [];
      for (let i = 1; i < n - 1; i++) for (const sd of [1, -1]) for (const u of [0.3, 0.75]) {
        const p = at(C[i], C[i + 1], u), w = W[i] + (W[i + 1] - W[i]) * u, d = [C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1]], dl = Math.hypot(...d);
        const nx = -d[1] / dl * sd, ny = d[0] / dl * sd, bx = -d[0] / dl, by = -d[1] / dl;
        spines.push([[p[0] + nx * (w - 0.6) + bx * 1.8, p[1] + ny * (w - 0.6) + by * 1.8], [p[0] + nx * (w + 2.6) - bx * 2.4, p[1] + ny * (w + 2.6) - by * 2.4], [p[0] + nx * (w - 0.6) - bx * 1.8, p[1] + ny * (w - 0.6) - by * 1.8]]);
      }
      ctx.fillStyle = far ? '#6a4a10' : '#b8861e'; ctx.strokeStyle = EDGE; ctx.lineWidth = 0.7;
      for (const [a, b, c] of spines) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      stalk(ctx, C, W, (l, r) => lg(ctx, l[0], l[1], r[0], r[1], far ? FAR : ARM), EDGE, (L) => {
        // a lit lip along its upper edge, the faint pits of the armour, and the joint
        ctx.beginPath(); through(ctx, L.slice(0, -1).map(([x, y], i) => [x + (C[i][0] - x) * 0.3, y + (C[i][1] - y) * 0.3]), true);
        ctx.strokeStyle = far ? 'rgba(255,230,160,0.18)' : 'rgba(255,246,206,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = 'rgba(110,56,6,0.28)';
        for (let i = 0; i < n - 2; i++) for (const u of [0.25, 0.75]) { const p = at(C[i], C[i + 1], u); circle(ctx, p[0], p[1], 0.8); ctx.fill(); }
        const d = [tip[0] - e[0], tip[1] - e[1]], dl = Math.hypot(...d), nx = -d[1] / dl * 6, ny = d[0] / dl * 6;
        suture(ctx, [[e[0] + nx, e[1] + ny], [e[0] - nx, e[1] - ny]], SEAM, LIP, 1.2);
      });
    };
    reg('bothriolepis', (ctx, t) => {
      const sw = Math.sin(t * 2.2) * 0.08, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      const fc = 'rgba(214,104,36,0.88)', rays = 'rgba(110,40,6,0.3)', fe = 'rgba(255,214,150,0.6)';
      tailX(ctx, -96, 'shark', 32, 22, sw, lg(ctx, 0, -22, 0, 22, [[0, '#a84a14'], [0.5, '#e07a2c'], [1, '#a84a14']]), { edge: fe, rays });
      freeFin(ctx, [-40, -16], [-64, -10], [-66, -32], fc, { edge: fe, rays, bow: 0.22 });
      freeFin(ctx, [-50, 12], [-70, 9], [-74, 26], fc, { edge: fe, rays, bow: 0.18 });
      arm(ctx, t, true);
      shadeFree(ctx, path, [-98, -35, 102, 25], [[0, '#5a3004'], [0.3, '#b07010'], [0.55, '#e0a822'], [0.8, '#f4d052'], [1, '#fbe8a0']], EDGE, { sheen: 0.22, pattern: () => {
        // the tail behind the armour: olive, in small scales
        ctx.save(); ctx.beginPath(); ctx.moveTo(-16, -40); ctx.quadraticCurveTo(-24, 0, -18, 40); ctx.lineTo(-120, 40); ctx.lineTo(-120, -40); ctx.closePath(); ctx.clip();
        ctx.fillStyle = lg(ctx, 0, -30, 0, 26, [[0, 'rgba(40,40,14,0.78)'], [0.6, 'rgba(90,84,36,0.55)'], [1, 'rgba(160,150,90,0.4)']]); ctx.fillRect(-120, -40, 110, 80);
        scales(ctx, -98, -16, -22, 20, 4.8, 'rgba(20,18,6,0.4)', 0.7, 'rgba(255,250,200,0.2)');
        ctx.restore();
        // the armour: each plate polished at its centre, a lit lip along the edge
        const PL = [[82, -12, 15], [82, 12, 13], [46, -26, 13], [18, -28, 12], [42, 8, 18], [2, 8, 15], [-6, -20, 9]];
        for (const [x, y, r] of PL) pool(ctx, x, y, r, 'rgba(255,244,190,0.5)', 0.7);
        ctx.strokeStyle = 'rgba(130,64,6,0.22)'; ctx.lineWidth = 1;
        for (const [x, y, r] of PL) for (const k of [0.35, 0.65]) { ctx.beginPath(); ctx.ellipse(x, y, r * k, r * k * 0.7, 0, 0, TAU); ctx.stroke(); }
        // each plate bulges, darker toward the seams round it
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const pts of [[[62, -26], [57, -6], [62, 23]], [[98, -6], [80, -5], [57, -6]], [[40, -32], [30, -17], [6, -15], [-6, -31]], [[57, -6], [22, -4], [-17, -2]], [[22, -4], [24, 10], [20, 24]], [[-16, -27], [-22, 0], [-18, 21]]]) {
          ctx.beginPath(); through(ctx, pts, true); ctx.strokeStyle = 'rgba(120,58,6,0.24)'; ctx.lineWidth = 11; ctx.stroke();
        }
        suture(ctx, [[-16, -27], [-22, 0], [-18, 21]], SEAM, LIP, 1.6);
        for (const pts of [[[62, -26], [57, -6], [62, 23]], [[98, -6], [80, -5], [57, -6]], [[40, -32], [30, -17], [6, -15], [-6, -31]], [[57, -6], [22, -4], [-17, -2]], [[22, -4], [24, 10], [20, 24]]]) suture(ctx, pts, SEAM, LIP, 1.5);
        sweep(ctx, t, 40, 0.3, 24);
      } });
      // the far eye peeping over, then the near one
      eye(ctx, 86, -22.5, 4.2, '#7ad0e0', { irisEdge: '#20606a', pupil: 0.62 });
      eye(ctx, 79, -19, 5.8, '#86dcea', { irisEdge: '#1e5a66', pupil: 0.6 });
      circle(ctx, 96, -6, 1.2); ctx.fillStyle = 'rgba(70,36,4,0.7)'; ctx.fill();
      line(ctx, [100, 12, 95, 15.5, 88, 15.5], 'rgba(70,36,4,0.65)', 1.4);
      arm(ctx, t, false);
    }, [-140, 106, -40, 70]);
  }

  // Stethacanthus: the anvil shark, plum-dark with rows of lilac freckles; on its back an anvil-topped fin
  // crowned with a brush of ivory bristles, and a little patch of the same on its brow
  {
    const b = { n: 104, t: -84, th: 9, top: 30, bot: 28, fb: 0.12, rr: 0.38, ny: 5 };
    const fc = 'rgba(58,38,96,0.95)', EDGE = 'rgba(16,8,30,0.62)';
    const bristle = (ctx, x, y, h, a, k) => {
      ctx.beginPath(); ctx.moveTo(x - 1.9, y + 1); ctx.quadraticCurveTo(x - 1.4 + Math.cos(a) * h * 0.4, y + Math.sin(a) * h * 0.6, x + Math.cos(a) * h, y + Math.sin(a) * h); ctx.quadraticCurveTo(x + 1.6 + Math.cos(a) * h * 0.3, y + Math.sin(a) * h * 0.5, x + 1.9, y + 1); ctx.closePath();
      ctx.fillStyle = lg(ctx, x, y, x + Math.cos(a) * h, y + Math.sin(a) * h, [[0, '#d8c8a8'], [0.6, '#fff8e6'], [1, k ? '#ffd27a' : '#fff4d8']]); ctx.fill();
      ctx.strokeStyle = 'rgba(70,46,30,0.55)'; ctx.lineWidth = 0.6; ctx.stroke();
    };
    const anvil = (ctx, t) => {
      const w = Math.sin(t * 1.4) * 1.2, e0 = edgeY(b, 24) + 3, e1 = edgeY(b, -28) + 3;
      const ANV = [[24, e0], [13, -38], [15 + w, -52], [28 + w, -60, 1], [27 + w, -66], [-4 + w, -71], [-34 + w, -67], [-43 + w, -60, 1], [-27 + w, -51], [-22, -37], [-28, e1]];
      fin(ctx, () => { ctx.beginPath(); shape(ctx, ANV, false); ctx.closePath(); }, lg(ctx, 0, -71, 0, e0, [[0, '#7a68a8'], [0.25, '#4a3478'], [1, '#2c1c4c']]), {
        edge: EDGE, ew: 1.2, deco: () => {
          ctx.strokeStyle = 'rgba(200,180,240,0.22)'; ctx.lineWidth = 1;
          for (let k = -5; k <= 5; k++) { ctx.beginPath(); ctx.moveTo(-1 + k * 3.4, -20); ctx.quadraticCurveTo(-2 + k * 3 + w, -46, -6 + k * 6.6 + w, -66); ctx.stroke(); }
          pool(ctx, -8 + w, -64, 22, 'rgba(230,210,255,0.35)', 0.3);
        },
      });
      // the brush: two rows of bristles over the cap, the front row tipped in gold
      for (const [row, n, h0] of [[0, 17, 6], [1, 19, 7.5]]) for (let i = 0; i < n; i++) {
        const u = i / (n - 1), x = -40 + u * 66 + w + row * 1.6, y = -64 - Math.sin(u * Math.PI) * 7 + row * 2.4, a = -1.85 + u * 0.75;
        bristle(ctx, x, y, h0 + Math.sin(u * Math.PI) * 3 + (i % 2) * 1.2, a, row);
      }
    };
    reg('stethacanthus', fish({
      b, body: [[0, '#160c2a'], [0.28, '#30204e'], [0.55, '#62508a'], [0.8, '#bcb0d4'], [1, '#f2ecf6']], edge: EDGE, sheen: 0.3,
      tail: { shape: 'shark', L: 52, s: 40, fill: [[0, '#241840'], [0.5, '#4a3878'], [1, '#2c1e4a']], rays: 'rgba(200,180,240,0.18)', edge: EDGE, sp: 1.8, amp: 0.06 },
      fins: [
        anvil,
        { x0: -44, x1: -58, h: 14, shape: 'tri', fill: fc, edge: EDGE },
        { x0: -36, x1: -52, h: 12, shape: 'tri', bottom: true, fill: fc, edge: EDGE },
      ],
      pat: (ctx, t) => {
        // lilac freckles in two neat rows, and a pale line between them
        stripe(ctx, [[-84, -3], [0, -5], [90, -2]], 1.4, 'rgba(220,206,250,0.35)');
        for (const [y0, off] of [[-11, 0], [4, 5.5]]) for (let x = 74 - off; x > -78; x -= 11) { circle(ctx, x, y0 + Math.sin(x * 0.05) * 1.5, 1.9 - Math.max(0, -x - 40) * 0.015); ctx.fillStyle = 'rgba(226,212,255,0.7)'; ctx.fill(); }
        for (const x of [70, 65, 60, 55, 50]) line(ctx, [x, 0, x - 2, 9, x, 18], 'rgba(16,8,30,0.55)', 1.4);
        sweep(ctx, t, 44, 0.26);
      },
      front: [(ctx, t) => {
        // its pectoral fin, trailing a long whip
        padFin(ctx, { x: 48, y: 18, ang: 2.25, len: 36, w: 12, thin: 0.5, fill: fc, edge: EDGE, rays: 'rgba(200,180,240,0.2)' });
        const tx = 48 + Math.cos(2.25) * 36, ty = 18 + Math.sin(2.25) * 36;
        ctx.strokeStyle = 'rgba(58,38,96,0.9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx - 14, ty + 6 + Math.sin(t * 2) * 3, tx - 30, ty + 2 + Math.sin(t * 2 - 1) * 5); ctx.stroke();
      }],
      eye: [88, -8, 5.8, '#e4dcf6', { irisEdge: '#5a4a8a', pupil: 0.66 }],
      top: (ctx) => {
        // the little patch of bristles on its brow
        for (let i = 0; i < 8; i++) { const x = 66 + i * 3, y = edgeY(b, x) + 3; bristle(ctx, x, y, 4.6 + (i % 2), -1.75, 0); }
        line(ctx, [104, 10, 96, 16, 84, 15], 'rgba(16,8,30,0.7)', 1.8);
      },
    }), [-152, 108, -84, 56]);
  }

  // Hybodus: an old shark of the sandbanks, sand-gold with a chocolate harness; a spine leads each fin on
  // its back, and its blunt teeth are made for cracking shells
  {
    const b = { n: 104, t: -84, th: 10, top: 34, bot: 30, fb: 0.08, rr: 0.38, ny: 6, k: 0.96 };
    const fc = 'rgba(120,80,40,0.95)', EDGE = 'rgba(40,22,8,0.6)', DARK = 'rgba(58,30,12,0.72)';
    reg('hybodus', fish({
      b, body: [[0, '#4a3014'], [0.3, '#8a6436'], [0.58, '#cea66c'], [0.82, '#efdab0'], [1, '#fbf4e4']], edge: EDGE, sheen: 0.3,
      tail: { shape: 'shark', L: 50, s: 38, fill: [[0, '#5a3a18'], [0.5, '#9a7040'], [1, '#6a4620']], rays: 'rgba(40,22,8,0.2)', edge: EDGE, sp: 1.7, amp: 0.06 },
      fins: [
        { x0: -44, x1: -60, h: 14, shape: 'tri', bottom: true, fill: fc, edge: EDGE },
        { x0: -14, x1: -30, h: 14, shape: 'tri', bottom: true, fill: fc, edge: EDGE },
      ],
      pat: (ctx, t) => {
        // dark saddles over its back, fading down its flanks, and a band through the eye
        for (const [x, w, d, k] of [[40, 15, 30, 0.75], [6, 12, 26, 0.66], [-30, 13, 26, 0.7], [-62, 10, 20, 0.6]]) {
          ctx.beginPath(); ctx.moveTo(x - w, -44); ctx.bezierCurveTo(x - w * 0.9, -20, x - w * 0.4, -44 + d * 1.6, x - w * 0.2 - 3, -44 + d * 2); ctx.quadraticCurveTo(x + w * 0.2, -44 + d * 2.1, x + w * 0.5, -44 + d * 1.6); ctx.bezierCurveTo(x + w * 0.9, -20, x + w, -30, x + w * 1.1, -44); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -40, 0, -44 + d * 2, [[0, `rgba(54,28,10,${k})`], [0.6, `rgba(54,28,10,${k * 0.8})`], [1, 'rgba(54,28,10,0)']]); ctx.fill();
        }
        ctx.save(); ctx.translate(84, -10); ctx.rotate(0.32);
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 26, 0, 0, TAU); ctx.fillStyle = lg(ctx, 0, -26, 0, 26, [[0, 'rgba(54,28,10,0.8)'], [0.7, 'rgba(54,28,10,0.6)'], [1, 'rgba(54,28,10,0)']]); ctx.fill();
        ctx.restore();
        spots(ctx, 952, 16, -70, 90, 6, 24, 1, 1.8, 'rgba(255,246,220,0.4)');
        for (const x of [70, 65, 60, 55, 50]) line(ctx, [x, 2, x - 2, 10, x, 19], 'rgba(40,22,8,0.5)', 1.4);
        sweep(ctx, t, 44, 0.26);
      },
      front: [
        (ctx) => {
          spineFin(ctx, 26, edgeY(b, 26) + 3, -2.05, 32, 30, fc, { rays: 'rgba(40,22,8,0.22)', edge: EDGE, w: 2.6, cut: 0.25 });
          spineFin(ctx, -34, edgeY(b, -34) + 3, -2.1, 27, 25, fc, { rays: 'rgba(40,22,8,0.22)', edge: EDGE, w: 2.3, cut: 0.25 });
          padFin(ctx, { x: 50, y: 18, ang: 2.3, len: 34, w: 12, thin: 0.5, fill: fc, edge: EDGE, rays: 'rgba(40,22,8,0.2)' });
        },
      ],
      eye: [86, -9, 5.6, '#f0b440', { irisEdge: '#8a4a10', pupil: 0.62 }],
      top: ctx => {
        // the ridge of its brow, lit
        ctx.strokeStyle = 'rgba(255,240,200,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(86, -9, 8.4, -2.7, -0.6); ctx.stroke();
        line(ctx, [104, 12, 96, 18, 82, 17], 'rgba(40,22,8,0.7)', 1.8);
        // the blunt teeth it cracks shells with
        for (let i = 0; i < 5; i++) { const x = 98 - i * 3.4, y = 15.6 - i * 0.2; ctx.beginPath(); ctx.ellipse(x, y, 1.6, 1.15, 0, 0, TAU); ctx.fillStyle = '#fbf4e2'; ctx.fill(); ctx.strokeStyle = 'rgba(60,40,20,0.5)'; ctx.lineWidth = 0.6; ctx.stroke(); }
      },
    }), [-148, 108, -52, 46]);
  }

  // Eusthenopteron: the lobe-fin, moss-green and gold in big polished scales, a row of gold spots along its
  // side; its fins are fleshy lobes ending in fans of ember-orange, its tail a three-pointed spear
  {
    const b = { n: 100, t: -74, th: 12, top: 30, bot: 28, fb: 0.14, rr: 0.4, ny: 4 };
    const flesh = '#3e5c22', fanc = 'rgba(236,124,48,0.9)', edgeC = 'rgba(50,22,6,0.55)', rays = 'rgba(120,40,8,0.3)';
    reg('eusthenopteron', fish({
      b, body: [[0, '#12220a'], [0.28, '#2a4616'], [0.52, '#628432'], [0.78, '#c2c278'], [1, '#efe8c4']], edge: 'rgba(16,26,6,0.6)', sheen: 0.34,
      fins: [
        (ctx, t, sw) => {
          ctx.save(); ctx.translate(b.t + 2, 0); ctx.rotate(swing(sw));
          const tail = () => { ctx.beginPath(); ctx.moveTo(4, -12); ctx.quadraticCurveTo(-20, -32, -44, -30); ctx.quadraticCurveTo(-48, -10, -66, -2); ctx.lineTo(-76, 0); ctx.lineTo(-66, 2); ctx.quadraticCurveTo(-48, 10, -44, 30); ctx.quadraticCurveTo(-20, 32, 4, 12); ctx.closePath(); };
          fin(ctx, tail, lg(ctx, 0, -30, 0, 30, [[0, '#c8501c'], [0.5, '#f08a3a'], [1, '#c8501c']]), { edge: edgeC, deco: () => { ctx.strokeStyle = rays; ctx.lineWidth = 0.9; for (let i = -7; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(0, i * 1.4); ctx.lineTo(-62, i * 6); ctx.stroke(); } } });
          // the middle lobe, scaled to its tip
          ctx.beginPath(); ctx.moveTo(2, -7); ctx.quadraticCurveTo(-40, -5, -74, 0); ctx.quadraticCurveTo(-40, 5, 2, 7); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -7, 0, 7, [[0, '#2a4616'], [0.5, '#6a8a36'], [1, '#2a4616']]); ctx.fill();
          ctx.strokeStyle = edgeC; ctx.lineWidth = 1; ctx.stroke();
          ctx.restore();
        },
        { x0: -24, x1: -38, h: 18, shape: 'round', fill: fanc, edge: edgeC, rays },
        { x0: -46, x1: -60, h: 16, shape: 'round', fill: fanc, edge: edgeC, rays },
        { x0: -44, x1: -60, h: 16, shape: 'round', bottom: true, fill: fanc, edge: edgeC, rays },
        (ctx, t) => lobe(ctx, -6, edgeY(b, -6, true) - 3, 2.3, 26, 7, t, 1.4, flesh, fanc, edgeC),
      ],
      pat: (ctx, t) => {
        // big polished scales, each dark at the edge and lit in the middle, like a pine cone
        scales(ctx, -74, 92, -30, 26, 9, 'rgba(10,20,4,0.5)', 1.2, 'rgba(255,250,200,0.38)');
        // a row of gold spots along its side
        for (let x = 72; x > -66; x -= 12) { const y = (edgeY(b, x) + edgeY(b, x, true)) / 2 - 3; circle(ctx, x, y, 2.4 - Math.max(0, -x) * 0.012); ctx.fillStyle = 'rgba(255,214,90,0.9)'; ctx.fill(); }
        sweep(ctx, t, 46, 0.3);
      },
      gill: [66, 22, 24, 'rgba(16,26,6,0.5)', 9],
      front: [(ctx, t) => lobe(ctx, 56, 14, 2.5, 30, 8, t, 4.2, flesh, fanc, edgeC)],
      eye: [84, -8, 6.6, '#f6d050', { irisEdge: '#8a5a10' }],
      mouth: [100, 6, 92, 12, 76, 10, 'rgba(16,26,6,0.7)', 1.6],
      top: ctx => teeth(ctx, [[96, 9], [91, 10.2], [86, 11]], [-3.6, -3, -2.4], [1.1, 1, 0.9]),
    }), [-152, 104, -38, 50]);
  }

  // The Ammonite: a coiled shell of copper and cream, ribbed, with the fire of ammolite playing across it as it
  // turns; a soft violet hood, a large bright eye, and arms that curl and reach
  reg('ammonite', (ctx, t) => {
    const bob = Math.sin(t * 1.2) * 1.5, cx = -12, cy = 4 + bob, R = 64;
    // its arms, reaching from the shell's mouth: tapered, curling, suckers along their undersides
    for (let i = 0; i < 8; i++) {
      const y0 = cy + 8 + i * 2.8, a0 = -0.34 + i * 0.1, L = 42 + ((i * 5) % 3) * 8, ph = i * 0.9, pts = [];
      for (let k = 0; k <= 10; k++) { const u = k / 10, a = a0 + u * (0.3 + (i % 2) * 0.2) * Math.sin(t * 1.6 + ph) + u * u * 0.2 - u * u * u * 0.9; pts.push([56 + Math.cos(a0) * L * u, y0 + Math.sin(a) * L * u * 0.9]); }
      const wv = u => 4.2 * (1 - u) + 0.7, Lp = [], Rp = [];
      for (let k = 0; k <= 10; k++) { const p = pts[k], q = pts[Math.min(10, k + 1)], o = pts[Math.max(0, k - 1)], dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, w = wv(k / 10); Lp.push([p[0] - dy / d * w, p[1] + dx / d * w]); Rp.push([p[0] + dy / d * w, p[1] - dx / d * w]); }
      ctx.beginPath(); through(ctx, Lp, true); through(ctx, Rp.slice().reverse(), false); ctx.closePath();
      ctx.fillStyle = lg(ctx, 52, y0 - 4, 52, y0 + 4, [[0, i % 2 ? '#e8a2c4' : '#d68ab4'], [1, '#8a3a6e']]); ctx.fill();
      ctx.strokeStyle = 'rgba(70,20,50,0.55)'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,230,240,0.75)';
      for (let k = 2; k < 10; k += 2) { circle(ctx, Lp[k][0] * 0.7 + pts[k][0] * 0.3, Lp[k][1] * 0.7 + pts[k][1] * 0.3, wv(k / 10) * 0.32); ctx.fill(); }
    }
    const shell = () => circle(ctx, cx, cy, R);
    // a spiral: the edge of each inner whorl
    const whorl = (k0, k1, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (let k = k0; k <= k1; k += 0.05) { const r = R * Math.exp(-0.2 * k), a = -k; ctx[k === k0 ? 'moveTo' : 'lineTo'](cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98); } ctx.stroke(); };
    shadeFree(ctx, shell, [cx - R, cy - R, cx + R, cy + R], [[0, '#f6d8a8'], [0.3, '#e09440'], [0.65, '#a8481a'], [1, '#5a200a']], 'rgba(80,30,10,0.7)', { sheen: 0.28, pattern: () => {
      // ammolite: fire, gold, green, blue and violet playing round the coil as it turns
      if (!P.plain) {
        ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.46;
        const a0 = t * 0.35;
        if (ctx.createConicGradient) {
          const g = ctx.createConicGradient(a0, cx, cy);
          for (const [o, c] of [[0, '#ff3a28'], [0.18, '#ffc02a'], [0.36, '#3ae07a'], [0.54, '#28a8ff'], [0.72, '#a050ff'], [0.88, '#ff4a8a'], [1, '#ff3a28']]) g.addColorStop(o, c);
          ctx.fillStyle = g;
        } else ctx.fillStyle = lg(ctx, cx - R, cy - R, cx + R, cy + R, [[0, '#ff3a28'], [0.3, '#ffc02a'], [0.55, '#3ae07a'], [0.8, '#28a8ff'], [1, '#a050ff']]);
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.restore();
      }
      // the ribs: curving outward, finer and closer on the inner whorls, each one lit on its leading edge
      for (let w = 0; w < 4; w++) {
        const r0 = R * Math.exp(-0.2 * TAU * (w + 1)), r1 = R * Math.exp(-0.2 * TAU * w), n = 30 - w * 4;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          ctx.strokeStyle = 'rgba(90,30,8,0.5)'; ctx.lineWidth = 2.4 - w * 0.45;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.quadraticCurveTo(cx + Math.cos(a + 0.12) * (r0 + r1) / 2, cy + Math.sin(a + 0.12) * (r0 + r1) / 2, cx + Math.cos(a - 0.04) * r1, cy + Math.sin(a - 0.04) * r1); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,248,230,0.5)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a + 0.04) * r0, cy + Math.sin(a + 0.04) * r0); ctx.quadraticCurveTo(cx + Math.cos(a + 0.16) * (r0 + r1) / 2, cy + Math.sin(a + 0.16) * (r0 + r1) / 2, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
        }
      }
      for (let w = 1; w < 5; w++) whorl(TAU * w, TAU * w + TAU, 'rgba(80,30,10,0.62)', 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.34)'; ctx.beginPath(); ctx.ellipse(cx - 22, cy - 38, 24, 8, -0.55, 0, TAU); ctx.fill();
      sweep(ctx, t, 40, 0.3, 26);
    } });
    // the cream lip of the shell's mouth, round where the body comes out
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, R - 2, -0.62, 0.92); ctx.strokeStyle = 'rgba(80,30,10,0.7)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R - 2, -0.6, 0.9); ctx.strokeStyle = '#fbeed2'; ctx.lineWidth = 4.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R - 3, -0.5, 0.4); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    // its body at the shell's mouth: a soft violet hood, freckled, and a large bright eye
    const hood = () => { ctx.beginPath(); shape(ctx, [[32, cy - 14], [52, cy - 18], [66, cy - 4], [66, cy + 20], [48, cy + 30], [34, cy + 14]]); };
    shadeFree(ctx, hood, [34, cy - 16, 64, cy + 26], [[0, '#6a2458'], [0.5, '#a24c86'], [1, '#d888b4']], 'rgba(60,14,40,0.65)', { sheen: 0.4, pattern: () => {
      for (const [x, y, r] of [[44, cy - 9, 1.8], [52, cy - 11, 1.5], [58, cy - 6, 1.3], [40, cy - 2, 1.4]]) { circle(ctx, x, y, r); ctx.fillStyle = 'rgba(255,236,246,0.75)'; ctx.fill(); }
    } });
    eye(ctx, 52, cy + 5, 6.6, '#ffd060', { irisEdge: '#a04a10', pupil: 0.7 });
    twinkle(ctx, t, [[-40, -44, 0], [10, 54, 2], [-64, 36, 4]], '#fff4e0');
  }, [-80, 118, -66, 74]);

  /* ================= EPIC ================= */

  // a height along a profile given as [[x, y], ...] from front to back
  const prof = pts => x => {
    if (x >= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x >= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    return pts[pts.length - 1][1];
  };
  // a fleshy capsule from a to b, r0 wide at a and r1 at b, shaded across its width
  function limb(ctx, a, b2, r0, r1, stops, edge) {
    const dx = b2[0] - a[0], dy = b2[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, ang = Math.atan2(dy, dx);
    const path = () => {
      ctx.beginPath(); ctx.moveTo(a[0] + nx * r0, a[1] + ny * r0); ctx.lineTo(b2[0] + nx * r1, b2[1] + ny * r1);
      ctx.arc(b2[0], b2[1], r1, ang + Math.PI / 2, ang - Math.PI / 2, true);
      ctx.lineTo(a[0] - nx * r0, a[1] - ny * r0); ctx.arc(a[0], a[1], r0, ang - Math.PI / 2, ang + Math.PI / 2, true); ctx.closePath();
    };
    path(); ctx.fillStyle = lg(ctx, a[0] - nx * r0, a[1] - ny * r0, a[0] + nx * r0, a[1] + ny * r0, stops); ctx.fill();
    path(); ctx.strokeStyle = edge; ctx.lineWidth = 1.1; ctx.stroke();
  }

  // Helicoprion: the buzzsaw shark, copper with two rows of cream spots and a great green eye; set in its lower
  // jaw, a whorl of teeth coiled like a saw blade, the newest and biggest at its rim
  {
    const OUT = [[117, -2], [112, -12], [100, -22], [80, -30], [50, -34], [20, -33], [-10, -28], [-40, -20], [-70, -12], [-90, -7, 1], [-90, 7, 1], [-70, 11], [-40, 18], [-10, 24], [20, 28], [48, 30], [68, 36], [90, 40], [106, 32], [114, 18], [118, 5]];
    const EDGE = 'rgba(30,10,4,0.68)', fc = 'rgba(120,52,22,0.92)', rays = 'rgba(255,200,150,0.22)', fe = 'rgba(255,200,150,0.45)';
    const WC = [92, 24], WR = 15.5;
    reg('helicoprion', (ctx, t) => {
      const sw = Math.sin(t * 1.8) * 0.06, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      tailX(ctx, -88, 'lunate', 52, 46, sw, lg(ctx, 0, -46, 0, 46, [[0, '#4a1e0c'], [0.5, '#a0502a'], [1, '#4a1e0c']]), { edge: fe, rays });
      freeFin(ctx, [30, -33], [4, -31], [-8, -64], fc, { edge: fe, rays, bow: 0.16, cut: 0.22 });
      freeFin(ctx, [-50, -17], [-64, -13], [-70, -28], fc, { edge: fe, bow: 0.2 });
      freeFin(ctx, [-44, 18], [-60, 13], [-68, 28], fc, { edge: fe, bow: 0.2 });
      // the far pectoral, rowing behind
      const pf = ribbon(ctx, 46, 24, 2.3, 50, s => 3 + 10 * Math.sin(Math.min(1, s * 1.2) * Math.PI * 0.6), t, { freq: 2.2, k: 2.4, amp: 6, phase: 1.2 });
      ctx.fillStyle = 'rgba(90,36,14,0.9)'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1; ctx.stroke();
      shadeFree(ctx, path, [-90, -34, 118, 34], [[0, '#22100a'], [0.3, '#5a2a14'], [0.55, '#a8582a'], [0.78, '#e4a46a'], [1, '#f8e2c6']], EDGE, { sheen: 0.32, pattern: () => {
        // two rows of cream spots, smaller toward the tail
        for (const [y0, off] of [[-16, 0], [-3, 6]]) for (let x = 70 - off; x > -84; x -= 12) { const r = 2.6 - Math.max(0, 40 - x) * 0.011; circle(ctx, x, y0 + Math.sin(x * 0.04) * 1.5 + (x < -40 ? (x + 40) * -0.1 : 0) * (y0 < -10 ? -1 : 1), r); ctx.fillStyle = 'rgba(255,236,206,0.82)'; ctx.fill(); }
        for (const x of [74, 68, 62, 56, 50]) line(ctx, [x, -6, x - 2.5, 6, x, 18], 'rgba(30,10,4,0.5)', 1.5);
        // the whorl, coiled in the jaw: a spiral of teeth, smallest at its heart
        circle(ctx, WC[0], WC[1], WR + 3.5); ctx.fillStyle = 'rgba(70,18,8,0.55)'; ctx.fill(); circle(ctx, WC[0], WC[1], WR + 3.5); ctx.strokeStyle = 'rgba(255,200,150,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.strokeStyle = 'rgba(60,24,8,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let k = 0; k <= 30; k += 0.25) { const a = -0.4 - k * 0.42, r = WR * Math.exp(-0.05 * k) - 1.6; ctx[k ? 'lineTo' : 'moveTo'](WC[0] + Math.cos(a) * r, WC[1] + Math.sin(a) * r); }
        ctx.stroke();
        for (let k = 30; k >= 0; k--) {
          const a = -0.4 - k * 0.42, r = WR * Math.exp(-0.05 * k), s = 3.6 * Math.exp(-0.05 * k), px = WC[0] + Math.cos(a) * r, py = WC[1] + Math.sin(a) * r, ox = Math.cos(a), oy = Math.sin(a);
          ctx.beginPath(); ctx.moveTo(px - oy * s * 0.62, py + ox * s * 0.62); ctx.lineTo(px + ox * s * 1.3, py + oy * s * 1.3); ctx.lineTo(px + oy * s * 0.62, py - ox * s * 0.62); ctx.closePath();
          ctx.fillStyle = lg(ctx, px, py, px + ox * s * 1.3, py + oy * s * 1.3, [[0, '#d8c49a'], [1, '#fffaee']]); ctx.fill(); ctx.strokeStyle = 'rgba(70,40,16,0.55)'; ctx.lineWidth = 0.6; ctx.stroke();
        }
        circle(ctx, WC[0], WC[1], 2.2); ctx.fillStyle = 'rgba(70,30,10,0.7)'; ctx.fill();
        sweep(ctx, t, 50, 0.32);
      } });
      // the mouth, and the newest teeth of the whorl standing up out of the jaw
      line(ctx, [118, 4, 102, 8, 80, 12], 'rgba(30,10,4,0.75)', 1.7);
      teeth(ctx, [[110, 6.4], [104, 7.8], [98, 9.2], [92, 10.4], [86, 11.4]], [6.4, 6, 5.4, 4.6, 3.6], [2, 1.9, 1.8, 1.6, 1.4], { lean: 0.3 });
      // the near pectoral: long and flowing
      const pec = ribbon(ctx, 54, 26, 2.6, 52, s => 4 + 11 * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.62), t, { freq: 2.2, k: 2.4, amp: 7 });
      ctx.fillStyle = lg(ctx, 52, 26, 10, 70, [[0, 'rgba(150,66,28,0.95)'], [1, 'rgba(230,150,96,0.85)']]); ctx.fill(); ribbonRays(ctx, pec, 6, rays); pec.build(); ctx.strokeStyle = fe; ctx.lineWidth = 1.1; ctx.stroke();
      eye(ctx, 92, -12, 7.6, '#8af0c8', { irisEdge: '#126a56', pupil: 0.6, ring: 'rgba(110,255,200,0.45)' });
      twinkle(ctx, t, [[60, -46, 0], [-40, -36, 2.2], [20, 50, 4]], '#fff0e0');
    }, [-146, 122, -68, 76]);
  }

  // Tiktaalik: half fish, half something new: a flat head that turns on a neck, eyes up top like a crocodile's,
  // and front fins with shoulders, elbows and wrists to push itself up into the shallows. Moss-green, saddled
  // in dark bark, a line of gold freckles down each side, a flush of orange at the throat
  {
    const OUT = [[115, 6], [111, -2], [99, -8], [89, -12], [85, -18], [77, -20], [70, -15], [56, -15], [30, -23], [0, -26], [-30, -21], [-60, -13], [-90, -5], [-106, 0, 1], [-90, 5], [-60, 13], [-30, 21], [0, 25], [30, 25], [56, 20], [80, 15], [103, 11]];
    const topY = prof([[0, -26], [-30, -21], [-60, -13], [-90, -5], [-106, 0]]), botY = prof([[0, 25], [-30, 21], [-60, 13], [-90, 5], [-106, 0]]);
    const EDGE = 'rgba(20,26,8,0.7)', fanc = 'rgba(232,140,52,0.88)', rays = 'rgba(110,44,8,0.3)', fe = 'rgba(255,214,150,0.55)';
    const W = P.waveFin;
    reg('tiktaalik', (ctx, t) => {
      const sw = Math.sin(t * 1.6) * 0.1, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      // a fringe of fin along its tail, above and below, rippling
      W(ctx, null, { x0: -38, x1: -104, h: 15, fill: fanc, rays, edge: fe, speed: 2.4, ripple: 0.18, edgeAt: topY, tuck: 2 }, t);
      W(ctx, null, { x0: -44, x1: -104, h: 12, bottom: true, fill: fanc, rays, edge: fe, speed: 2.4, ripple: 0.18, edgeAt: botY, tuck: 2 }, t);
      tailX(ctx, -104, 'spade', 26, 16, sw, fanc, { edge: fe, rays });
      // the far front fin, braced behind
      limb(ctx, [58, 14], [52, 32], 7, 5.5, [[0, '#1e2a0c'], [1, '#4a5622']], EDGE);
      lobe(ctx, 54, 34, 0.5, 30, 8, t * 0.6, 2, '#3a4618', 'rgba(190,104,36,0.85)', EDGE, rays);
      lobe(ctx, -30, botY(-30) - 3, 2.3, 28, 7, t, 1.8, '#4a5622', fanc, EDGE, rays);
      shadeFree(ctx, path, [-106, -26, 115, 25], [[0, '#1e260e'], [0.3, '#465226'], [0.55, '#7e8c48'], [0.8, '#cfc898'], [1, '#f0e8c8']], EDGE, { sheen: 0.3, pattern: () => {
        scales(ctx, -106, 70, -22, 22, 5.5, 'rgba(20,26,8,0.3)', 0.7, 'rgba(255,250,210,0.18)');
        // dark saddles across its back
        for (const [x, w, d] of [[50, 9, 16], [20, 11, 20], [-12, 10, 18], [-44, 9, 15], [-74, 7, 11]]) {
          ctx.save(); ctx.translate(x, topY(Math.min(0, x)) - 2); ctx.beginPath(); ctx.ellipse(0, 0, w, d, 0.15, 0, TAU);
          ctx.fillStyle = rg(ctx, 0, 0, 0, 0, 0, d, [[0, 'rgba(26,30,8,0.72)'], [0.7, 'rgba(26,30,8,0.55)'], [1, 'rgba(26,30,8,0)']]); ctx.fill(); ctx.restore();
        }
        // a line of gold freckles down each side
        for (let x = 96, i = 0; x > -96; x -= 7.5, i++) { circle(ctx, x, 2 + (i % 2 ? 3.5 : -1.5) + (x < 0 ? x * -0.02 : 0), 1.5 - Math.max(0, -x) * 0.006); ctx.fillStyle = 'rgba(255,214,100,0.85)'; ctx.fill(); }
        // the flush of orange at its throat
        pool(ctx, 80, 10, 18, 'rgba(250,140,50,0.5)', 0.5);
        sweep(ctx, t, 40, 0.26);
      } });
      // the near front fin: a shoulder, an elbow, a wrist, and a fan of rays for a hand, pushing down
      const push = Math.sin(t * 1.3), C = [[54, 10], [50.5, 19], [48.5 + push, 27], [52 + push * 1.4, 33], [58 + push * 1.8, 36 - push]], Wd = [8, 7, 6, 5.2, 4.4];
      // the web of fin along its back edge, rayed from the elbow
      {
        const n = C.length, N = C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d]; });
        const web = [0, 5, 7.5, 8, 6.5], O = C.map(([x, y], i) => [x + N[i][0] * (Wd[i] + web[i]), y + N[i][1] * (Wd[i] + web[i])]);
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...C[0]); through(ctx, O, false); ctx.lineTo(...C[n - 1]); ctx.closePath(); }, fanc, { edge: fe, fan: [C[2][0], C[2][1], rays, 30] });
      }
      lobe(ctx, C[4][0] - 3, C[4][1] - 1, 0.42 - push * 0.15, 27, 8, 0, 0, '#6a7838', fanc, EDGE, rays);
      stalk(ctx, C, Wd, (l, r) => lg(ctx, l[0], l[1], r[0], r[1], [[0, '#3a4618'], [0.55, '#66743a'], [1, '#9aa462']]), EDGE, () => {
        scales(ctx, 30, 80, 4, 52, 3.8, 'rgba(20,26,8,0.32)', 0.7, 'rgba(255,250,210,0.2)');
        pool(ctx, 56, 16, 9, 'rgba(255,250,220,0.3)');
        // a crease at the elbow, and gold freckles carried down from the flank
        ctx.strokeStyle = 'rgba(20,26,8,0.45)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(C[2][0] - 6, C[2][1] + 3); ctx.quadraticCurveTo(C[2][0], C[2][1] + 1, C[2][0] + 6, C[2][1] - 3); ctx.stroke();
        for (const [x, y] of [[54, 14], [51, 22], [54, 30]]) { circle(ctx, x, y, 1.2); ctx.fillStyle = 'rgba(255,214,100,0.8)'; ctx.fill(); }
      });
      // its brow over the eye, the spiracle behind it, the nostril, and a wide smile of small fangs
      eye(ctx, 81, -13, 6, '#e8d058', { irisEdge: '#6a5a10', pupil: 0.64 });
      ctx.strokeStyle = 'rgba(20,26,8,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(81, -13, 8.2, -2.9, -0.35); ctx.stroke();
      line(ctx, [66, -14, 63, -11, 60, -12], 'rgba(20,26,8,0.6)', 1.3);
      circle(ctx, 108, -2, 1.2); ctx.fillStyle = 'rgba(20,26,8,0.7)'; ctx.fill();
      line(ctx, [114, 7, 96, 11, 70, 11], 'rgba(20,26,8,0.8)', 1.7);
      teeth(ctx, [[109, 8.2], [102, 9.6], [95, 10.6], [88, 11]], [-4, -3.6, -3.2, -2.8], [1.2, 1.1, 1.1, 1]);
      twinkle(ctx, t, [[40, -40, 0], [-60, -24, 2.4], [10, 44, 4.2]], '#fff4d0');
    }, [-134, 120, -32, 62]);
  }

  // Anomalocaris, seen from above: coral-red, its flaps rippling down both sides like a wave, two spiny arms
  // curled before it, and great faceted eyes out on stalks
  reg('anomalocaris', (ctx, t) => {
    const N = 11, x0 = 58, x1 = -54, hw = x => 15 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (x - x1 + 14) / (x0 - x1 + 22)))), 0.6) + 3;
    const EDGE = 'rgba(70,16,8,0.62)';
    // the flaps: one pair to a segment, each beating a little after the one before, like a wave
    for (const side of [-1, 1]) {
      for (let i = N - 1; i >= 0; i--) {
        const x = x0 - (i + 0.5) * ((x0 - x1) / N), len = 30 - i * 1.3, w = 9 - i * 0.25;
        const beat = Math.sin(t * 3.2 - i * 0.7 + (side > 0 ? 0 : 0.35)), a = side * (1.75 + beat * 0.22), root = [x, side * (hw(x) - 2)];
        const ca = Math.cos(a), sa = Math.sin(a), tip = [root[0] + ca * len, root[1] + sa * len];
        const build = () => { ctx.beginPath(); ctx.moveTo(root[0] + w * 0.8, root[1]); ctx.quadraticCurveTo(root[0] + ca * len * 0.7 + w, root[1] + sa * len * 0.7, tip[0], tip[1]); ctx.quadraticCurveTo(root[0] + ca * len * 0.6 - w * 1.1, root[1] + sa * len * 0.6, root[0] - w * 0.8, root[1]); ctx.closePath(); };
        fin(ctx, build, lg(ctx, root[0], root[1], tip[0], tip[1], [[0, 'rgba(190,64,40,0.96)'], [0.7, 'rgba(244,140,100,0.86)'], [1, 'rgba(255,206,170,0.8)']]), { edge: EDGE, ew: 1, deco: () => { ctx.strokeStyle = 'rgba(120,30,16,0.35)'; ctx.lineWidth = 0.8; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(root[0] + k * 2, root[1]); ctx.lineTo(tip[0] + k * 3, tip[1]); ctx.stroke(); } } });
      }
    }
    // the tail fan: three pairs of blades, spread like a V
    ctx.save(); ctx.translate(x1 - 4, 0); ctx.rotate(Math.sin(t * 1.6) * 0.06);
    for (const [a, len] of [[0.55, 40], [0.38, 46], [0.2, 50]]) for (const s of [-1, 1]) {
      const ca = Math.cos(Math.PI - s * a), sa = Math.sin(Math.PI - s * a);
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(0, s * 3); ctx.quadraticCurveTo(ca * len * 0.5 - sa * 6, sa * len * 0.5 + ca * 6, ca * len, sa * len); ctx.quadraticCurveTo(ca * len * 0.5 + sa * 5, sa * len * 0.5 - ca * 5, 0, -s * 1); ctx.closePath(); }, lg(ctx, 0, 0, ca * len, sa * len, [[0, '#a83420'], [1, '#f49a70']]), { edge: EDGE, ew: 1, deco: () => { ctx.strokeStyle = 'rgba(255,220,200,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ca * len, sa * len); ctx.stroke(); } });
    }
    ctx.restore();
    // the body: segment after segment, each one lit along its rise, tapering to the tail
    const body = () => { ctx.beginPath(); ctx.moveTo(x0 + 22, 0); for (let i = 0; i <= 24; i++) { const x = x0 + 22 - i * ((x0 + 22 - x1 + 6) / 24); ctx.lineTo(x, -hw(x)); } for (let i = 24; i >= 0; i--) { const x = x0 + 22 - i * ((x0 + 22 - x1 + 6) / 24); ctx.lineTo(x, hw(x)); } ctx.closePath(); };
    shadeFree(ctx, body, [x1 - 6, -18, x0 + 22, 18], [[0, '#6a1c10'], [0.45, '#c84a30'], [1, '#6a1c10']], 'rgba(60,12,6,0.7)', { sheen: 0.42, pattern: () => {
      for (let i = 0; i < N; i++) {
        const x = x0 - i * ((x0 - x1) / N), xm = x - (x0 - x1) / N / 2;
        ctx.fillStyle = 'rgba(255,214,190,0.24)'; ctx.beginPath(); ctx.ellipse(xm + 1, -3, (x0 - x1) / N * 0.34, hw(xm) * 0.6, 0, 0, TAU); ctx.fill();
        if (i) { ctx.strokeStyle = 'rgba(60,12,6,0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 2, -20); ctx.quadraticCurveTo(x - 3, 0, x + 2, 20); ctx.stroke(); }
      }
      // a cream stripe down its back
      ctx.fillStyle = 'rgba(255,214,180,0.4)'; ctx.fillRect(x1, -2.2, x0 - x1 + 22, 3.2);
      sweep(ctx, t, 44, 0.3);
    } });
    // the head: its eyes out on short stalks to either side, faceted and gleaming
    for (const sd of [-1, 1]) {
      ctx.strokeStyle = '#8a2a18'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(64, sd * 8); ctx.quadraticCurveTo(67, sd * 15, 66, sd * 20); ctx.stroke();
      const ex = 66, ey = sd * 23;
      circle(ctx, ex, ey, 6.6); ctx.fillStyle = '#d8a050'; ctx.fill();
      circle(ctx, ex, ey, 5.6); ctx.fillStyle = rg(ctx, ex - 2, ey - 2, 0, ex, ey, 5.6, [[0, '#3a4a5a'], [0.6, '#141a24'], [1, '#05070a']]); ctx.fill();
      ctx.fillStyle = 'rgba(160,220,255,0.35)';
      for (let k = 0; k < 9; k++) { const a = -2.4 + k * 0.32, r = 3.6 + (k % 2) * 0.8; circle(ctx, ex + Math.cos(a) * r, ey + Math.sin(a) * r, 0.7); ctx.fill(); }
      circle(ctx, ex - 1.8, ey - 2.2, 1.6); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    }
    // the two great arms, reaching forward from under the head and curling in, spined along their inner edge
    for (const sd of [-1, 1]) {
      const wv = Math.sin(t * 1.5 + sd) * 1.4, C = [98, sd * 7];
      const pts = [[74, 5], [84, 11], [95, 15], [104, 14], [109, 9], [108, 3], [104, -0.5], [99, -1]].map(([x, y], k) => [x + (k > 2 ? wv * 0.4 : 0), sd * (y + (k / 7) * wv)]);
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1], w = 4.8 - k * 0.45;
        // a pair of spines from each segment, pointing in toward the curl
        const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = C[0] - mx, dy = C[1] - my, n = Math.hypot(dx, dy) || 1;
        ctx.strokeStyle = 'rgba(70,16,8,0.6)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + (dx / n) * (w + 5), my + (dy / n) * (w + 5)); ctx.stroke();
        ctx.strokeStyle = '#ffe4cc'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.strokeStyle = 'rgba(60,12,6,0.75)'; ctx.lineWidth = w * 2 + 1.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = k % 2 ? '#e2764e' : '#c4583a'; ctx.lineWidth = w * 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,200,0.45)'; ctx.lineWidth = w * 0.6; ctx.beginPath(); ctx.moveTo(ax, ay - sd * w * 0.4); ctx.lineTo(bx, by - sd * w * 0.4); ctx.stroke();
      }
    }
    twinkle(ctx, t, [[20, -44, 0], [-40, 40, 2], [90, 36, 4]], '#ffe8d8');
  }, [-112, 116, -44, 44]);

  // Xiphactinus: the bulldog fish, a great tarpon of the old seas in big gold-rimmed scales; its lower jaw juts
  // past the upper, fangs standing up from it
  {
    const b = { n: 104, t: -82, th: 10, top: 38, bot: 34, fb: 0.08, rr: 0.38, ny: 8, k: 0.94 };
    const BODY = [[0, '#10221f'], [0.25, '#2a4844'], [0.5, '#88a298'], [0.72, '#e0e4d4'], [1, '#fbfaf0']];
    const fc = 'rgba(70,96,86,0.92)', gold = 'rgba(255,220,130,0.6)', rays = 'rgba(255,230,170,0.2)', EDGE = 'rgba(8,20,18,0.6)';
    const JAW = [[56, 22], [84, 25], [104, 20], [116, 6, 1], [110, 6], [98, 12], [72, 15]];
    reg('xiphactinus', fish({
      b, body: BODY, edge: EDGE, sheen: 0.42,
      under: (ctx) => shadeFree(ctx, () => { ctx.beginPath(); shape(ctx, JAW); }, [56, -29.6, 116, 26.5], BODY, EDGE, { sheen: 0.3 }),
      tail: { shape: 'lunate', L: 58, s: 50, fill: [[0, '#1c3430'], [0.5, '#4e7066'], [1, '#1c3430']], rays, edge: gold, sp: 2, amp: 0.06 },
      fins: [
        { x0: -22, x1: -44, h: 28, shape: 'sickle', fill: fc, edge: gold, rays },
        { x0: -42, x1: -62, h: 18, shape: 'back', bottom: true, fill: fc, edge: gold },
        { x0: 10, x1: -6, h: 16, shape: 'tri', bottom: true, fill: fc, edge: gold },
      ],
      pat: (ctx, t) => {
        // big scales, each rimmed in gold, as a tarpon's are
        scales(ctx, -82, 96, -38, 32, 11, 'rgba(20,40,36,0.32)', 1.2, 'rgba(255,224,140,0.5)');
        stripe(ctx, [[-80, -14], [0, -20], [80, -14]], 10, 'rgba(240,200,90,0.22)');
        sweep(ctx, t, 60, 0.5);
      },
      gill: [62, 30, 30, 'rgba(8,20,18,0.5)', 11],
      // its long, sickle pectoral fin, swept back
      front: [{ k: 'pad', x: 54, y: 20, ang: 2.75, len: 54, w: 10, thin: 0.3, fill: fc, edge: gold, rays }],
      eye: [80, -8, 8.2, '#f4f0d8', { irisEdge: '#8a8a5a', pupil: 0.6 }],
      top: (ctx, t) => {
        // the gape, and its fangs: big ones up from the jutting lower jaw, smaller ones down from the upper
        ctx.fillStyle = '#1a0c08'; ctx.beginPath(); ctx.moveTo(110, 5); ctx.quadraticCurveTo(96, 11, 74, 14); ctx.quadraticCurveTo(92, 8, 104, 3); ctx.closePath(); ctx.fill();
        teeth(ctx, [[109, 6], [101, 9.6], [93, 11.8], [85, 13.2]], [9, 7, 5.6, 4.4], [1.9, 1.7, 1.5, 1.3], { lean: 0.15 });
        teeth(ctx, [[99, 5.6], [91, 8.6], [83, 10.8]], [-5, -4.2, -3.4], [1.3, 1.2, 1.1]);
        twinkle(ctx, t, [[40, -42, 0], [-50, -30, 2.4], [0, 40, 4.2]], '#f6fff0');
      },
    }), [-146, 120, -58, 56]);
  }

  /* ================= LEGENDARY ================= */

  // Dunkleosteus: an armoured titan. Its head and shoulders are one helmet of bronze plates, the seams between
  // them glowing like the caldera's cracks; behind the helmet, dark scaleless hide. Its jaws are blades of bone
  // that meet in fangs, a furnace glowing behind them, and a small fierce eye looks out from a socket of bone.
  {
    const OUT = [[118, 6], [117, -8], [110, -24], [92, -42], [62, -54], [28, -53], [6, -46], [-20, -35], [-54, -21], [-90, -9, 1], [-90, 9, 1], [-56, 15], [-22, 25], [6, 33], [36, 40], [66, 38], [92, 28], [109, 16]];
    const EDGE = 'rgba(8,6,4,0.8)', fc = '#182026', fe = 'rgba(200,190,170,0.4)';
    const NUCHAL = [[8, -60], [2, -30], [4, 0], [12, 44]];
    const SEAMS = [[[42, -54], [36, -30], [44, -12]], [[44, -12], [66, -6], [92, -2], [109, 2]], [[36, -30], [20, -28], [4, -32]], [[44, -12], [30, 10], [28, 40]], [[30, 10], [5, 8]]];
    const BRONZE = [[0, '#140802'], [0.28, '#3a1c06'], [0.52, '#743e12'], [0.78, '#ae7430'], [1, '#d8ac6c']];
    reg('dunkleosteus', (ctx, t) => {
      const sw = Math.sin(t * 1.5) * 0.05, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      const gape = 6 + Math.max(0, Math.sin(t * 0.8)) * 5, heat = 0.6 + 0.25 * Math.sin(t * 1.5);
      const helm = () => { ctx.beginPath(); ctx.moveTo(...NUCHAL[0]); through(ctx, NUCHAL, false); ctx.lineTo(140, 44); ctx.lineTo(140, -60); ctx.closePath(); };
      // the tail (a shark's, its upper lobe longer), the dorsal fin, and the small fins behind
      tailX(ctx, -88, 'shark', 62, 46, sw, lg(ctx, 0, -46, 0, 46, [[0, '#0c1216'], [0.5, '#2a383e'], [1, '#141c20']]), { edge: fe, rays: 'rgba(200,210,210,0.12)' });
      freeFin(ctx, [-6, -42], [-34, -30], [-46, -78], lg(ctx, -20, -40, -46, -78, [[0, '#26323a'], [1, '#10161a']]), { edge: fe, bow: 0.14, cut: 0.2, deco: () => {
        ctx.strokeStyle = 'rgba(220,200,170,0.32)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-8, -42); ctx.quadraticCurveTo(-22, -62, -44, -76); ctx.stroke();
      } });
      freeFin(ctx, [-50, 17], [-66, 13], [-74, 32], fc, { edge: fe });
      padFin(ctx, { x: 16, y: 28, ang: 2.25, len: 30, w: 10, thin: 0.5, fill: '#10161a', edge: EDGE });
      shadeFree(ctx, path, [-90, -54, 117, 40], [[0, '#040a0e'], [0.3, '#0c1c26'], [0.55, '#1c3644'], [0.8, '#3e5c66'], [1, '#8a9a94']], EDGE, { sheen: 0.24, pattern: () => {
        // behind the helmet: dark blue-black hide, a pale line along its side
        stripe(ctx, [[0, -4], [-40, -4], [-88, -2]], 2.4, 'rgba(200,210,200,0.16)');
        // the helmet: bronze plates, each polished at its centre, a lit lip round its edge
        clipTo(ctx, helm, () => {
          ctx.fillStyle = lg(ctx, 0, -54 * 0.78, 0, 40 * 0.78, BRONZE); ctx.fillRect(0, -60, 140, 104);
          for (const [x, y, r] of [[70, -36, 22], [22, -38, 14], [20, 20, 16], [84, 12, 12], [54, 14, 12]]) pool(ctx, x, y, r, 'rgba(255,214,150,0.3)', 0.6);
          // growth lines round each plate's centre, faint
          ctx.strokeStyle = 'rgba(40,22,8,0.18)'; ctx.lineWidth = 0.8;
          for (const [x, y, r] of [[76, -32, 8], [76, -32, 14], [22, -38, 7], [20, 20, 8], [84, 14, 7]]) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.66, 0, 0, TAU); ctx.stroke(); }
          path(); ctx.strokeStyle = 'rgba(255,226,180,0.3)'; ctx.lineWidth = 3; ctx.stroke();
        });
        // the seams, dark first; the fire comes after
        ctx.lineCap = 'round';
        for (const pts of SEAMS.concat([NUCHAL.slice(1, 3).concat([[10, 34]])])) { ctx.beginPath(); through(ctx, pts, true); ctx.strokeStyle = 'rgba(14,6,2,0.88)'; ctx.lineWidth = 2.6; ctx.stroke(); }
        sweep(ctx, t, 36, 0.3, 22);
      } });
      SEAMS.forEach((pts, i) => glow(ctx, pts, '255,120,40', 1.1, heat * (0.8 + 0.2 * Math.sin(t * 2 + i))));
      glow(ctx, [[2, -30], [4, 0], [10, 34]], '255,120,40', 1.1, heat * 0.8);
      // its eye: small and fierce, in a socket of bone under a heavy brow
      circle(ctx, 84, -22, 10); ctx.fillStyle = lg(ctx, 0, -32, 0, -12, [[0, '#2a1a0e'], [1, '#4a3220']]); ctx.fill(); ctx.strokeStyle = 'rgba(14,6,2,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      glow(ctx, [[75, -21], [79, -29], [88, -30], [93, -23], [90, -15], [81, -13], [75, -18]], '255,130,50', 0.8, heat * 0.6);
      circle(ctx, 84, -22, 5); ctx.fillStyle = rg(ctx, 83, -23, 0, 84, -22, 5, [[0, '#ffe070'], [0.45, '#ff9a22'], [1, '#8a2000']]); ctx.fill();
      ctx.strokeStyle = 'rgba(10,4,2,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(84.4, -22, 1.3, 4, 0.1, 0, TAU); ctx.fillStyle = '#0a0402'; ctx.fill();
      circle(ctx, 82.4, -24.4, 1.1); ctx.fillStyle = 'rgba(255,250,235,0.85)'; ctx.fill();
      ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(84, -22, 11.5, -2.9, -0.5); ctx.strokeStyle = 'rgba(10,6,2,0.8)'; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(84, -23.5, 13.6, -2.7, -0.7); ctx.strokeStyle = 'rgba(255,226,180,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
      padFin(ctx, { x: 18, y: 30, ang: 2.4, len: 38, w: 12, thin: 0.5, fill: lg(ctx, 18, 30, 0, 60, [[0, '#26323a'], [1, '#10161a']]), edge: fe });
      // the jaws: a furnace-dark gape, the bronze lower jaw, and blades of bone that meet in fangs at the front
      const g = gape, mouth = () => { ctx.beginPath(); shape(ctx, [[118, 5, 1], [100, 9], [70, 12, 1], [96, 14 + g * 0.6], [114, 12 + g, 1]]); };
      mouth(); ctx.fillStyle = '#1c0604'; ctx.fill();
      clipTo(ctx, mouth, () => pool(ctx, 102, 10 + g * 0.5, 16, `rgba(255,110,30,${0.75 * heat})`, 0.5));
      // the lower jaw: a bronze plate, its upper edge a blade of bone
      ctx.beginPath(); shape(ctx, [[114, 12 + g, 1], [96, 14 + g * 0.6], [70, 12, 1], [74, 24], [96, 30 + g * 0.4], [110, 24 + g * 0.8]]); ctx.fillStyle = lg(ctx, 0, 12, 0, 32, [[0, '#6a4626'], [1, '#a88a60']]); ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.1; ctx.stroke();
      const bone = [[0, '#ece2c8'], [1, '#9a8462']];
      ctx.lineJoin = 'miter';
      // the upper blade, ending in a fang that hooks down
      ctx.beginPath(); ctx.moveTo(72, 12); ctx.lineTo(100, 8.6); ctx.lineTo(114, 6); ctx.lineTo(117, 4); ctx.lineTo(118.5, 19); ctx.lineTo(112.5, 10); ctx.lineTo(100, 11.6); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, 4, 0, 19, bone); ctx.fill(); ctx.strokeStyle = 'rgba(30,16,6,0.8)'; ctx.lineWidth = 1; ctx.stroke();
      // the lower blade, its fang standing up to cross the upper one
      ctx.beginPath(); ctx.moveTo(74, 14 + g * 0.1); ctx.lineTo(98, 15.5 + g * 0.6); ctx.lineTo(108, 14 + g * 0.9); ctx.lineTo(112, 0 + g * 0.9); ctx.lineTo(115, 12.5 + g); ctx.lineTo(98, 19 + g * 0.6); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, g, 0, 19 + g, bone); ctx.fill(); ctx.stroke();
      twinkle(ctx, t, [[60, -64, 0], [-40, -46, 2.2], [20, 56, 4], [-96, 24, 5]], '#ffe8c8');
      embers(ctx, t, 16, -120, 120, -70, 60, 1013);
    }, [-168, 122, -82, 58]);
  }

  // The Ichthyosaur: a reptile shaped like a dolphin, ultramarine above and white below, a row of lights along
  // its side, and eyes as big as dinner plates in rings of bone
  {
    const topP = [[134, -1], [114, -6], [96, -11], [80, -20], [56, -30], [24, -34], [-10, -31], [-40, -24], [-66, -14], [-84, -7], [-96, -5]];
    const botP = [[-96, 5], [-84, 7], [-66, 12], [-40, 22], [-10, 30], [24, 30], [56, 24], [80, 14], [96, 8], [114, 4], [134, 2]];
    const EDGE = 'rgba(4,10,30,0.66)', NAVY = [[0, '#0a1a44'], [0.5, '#1e3c88'], [1, '#12285e']];
    // a paddle of many little bones, as an ichthyosaur's flipper is
    const paddle = (ctx, pts, fill, bones) => fin(ctx, () => { ctx.beginPath(); shape(ctx, pts); }, fill, {
      edge: EDGE, deco: bones ? () => {
        const [r, tip] = [pts[0], pts[2]];
        ctx.fillStyle = 'rgba(190,220,255,0.28)';
        for (let i = 1; i < 7; i++) for (let j = -1; j <= 1; j++) {
          const u = i / 7, x = r[0] + (tip[0] - r[0]) * u + j * (1 - u) * 5, y = r[1] + (tip[1] - r[1]) * u + j * (1 - u) * 2;
          ctx.beginPath(); ctx.ellipse(x, y, 2.6 * (1 - u * 0.5), 1.8 * (1 - u * 0.5), 0.6, 0, TAU); ctx.fill();
        }
      } : undefined,
    });
    reg('ichthyosaur', (ctx, t) => {
      const beat = Math.sin(t * 2.2) * 7, bend = x => (x < -20 ? beat * Math.pow((-x - 20) / 76, 2) : 0);
      const T = topP.map(([x, y]) => [x, y + bend(x)]), B = botP.map(([x, y]) => [x, y + bend(x)]);
      const body = () => { ctx.beginPath(); through(ctx, T.concat(B), true); ctx.closePath(); };
      // the far flippers, then the crescent tail (its spine bends down into the lower lobe)
      paddle(ctx, [[52, 22], [48, 34], [32, 46], [38, 30], [40, 22]], '#0e2056', false);
      ctx.save(); ctx.translate(-94, bend(-94)); ctx.rotate(swing(Math.cos(t * 2.2) * 0.12));
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(4, -4); ctx.bezierCurveTo(-12, -14, -26, -34, -30, -50); ctx.quadraticCurveTo(-34, -24, -22, 0); ctx.quadraticCurveTo(-34, 24, -36, 52); ctx.bezierCurveTo(-24, 34, -10, 16, 4, 4); ctx.closePath(); }, lg(ctx, 0, -50, 0, 52, NAVY), { edge: 'rgba(140,190,255,0.45)', ew: 1.3 });
      ctx.restore();
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(10, -32); ctx.quadraticCurveTo(-4, -56, -24, -60); ctx.quadraticCurveTo(-18, -40, -28, -28); ctx.closePath(); }, lg(ctx, 0, -60, 0, -28, NAVY), { edge: 'rgba(140,190,255,0.45)', ew: 1.2 });
      shadeFree(ctx, body, [-96, -34, 134, 30], [[0, '#081438'], [0.3, '#16307a'], [0.55, '#2e62b4'], [0.8, '#88b8e4'], [1, '#eef6ff']], EDGE, { sheen: 0.38, belly: 0.05, pattern: () => {
        // white below, in one clean sweep
        ctx.beginPath(); through(ctx, [[136, 1], [100, 6], [60, 9], [20, 10], [-20, 8 + bend(-20)], [-60, 5 + bend(-60)], [-98, 2 + bend(-98)]], true); ctx.lineTo(-98, 40); ctx.lineTo(136, 40); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, 4, 0, 30, [[0, 'rgba(240,248,255,0.9)'], [1, 'rgba(255,255,255,1)']]); ctx.fill();
        ctx.strokeStyle = 'rgba(120,170,230,0.4)'; ctx.lineWidth = 2; ctx.stroke();
        // a lit line along the back
        ctx.strokeStyle = 'rgba(190,220,255,0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); through(ctx, [[110, -6], [70, -24], [20, -31], [-30, -24 + bend(-30)]], true); ctx.stroke();
        sweep(ctx, t, 46, 0.32, 30);
      } });
      // a row of lights along its side, breathing one after another
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 11; i++) {
        const x = 70 - i * 14, y = -4 + (x < -20 ? bend(x) : 0) - Math.sin((x + 96) / 230 * Math.PI) * 6, a = 0.45 + 0.45 * Math.max(0, Math.sin(t * 2 - i * 0.6));
        ctx.fillStyle = rg(ctx, x, y, 0, x, y, 5, [[0, `rgba(160,255,240,${a})`], [0.4, `rgba(60,220,230,${a * 0.5})`], [1, 'rgba(40,200,230,0)']]); ctx.fillRect(x - 5, y - 5, 10, 10);
      }
      ctx.restore();
      // the near flippers: big at the front, small at the back, each a mosaic of little bones
      paddle(ctx, [[58, 20], [60, 38], [30, 60], [42, 34], [44, 22]], lg(ctx, 58, 20, 30, 60, [[0, '#1e3c88'], [1, '#0e2258']]), true);
      paddle(ctx, [[-36, 20], [-38, 30], [-58, 42], [-50, 28], [-48, 18]], lg(ctx, -36, 20, -58, 42, [[0, '#1e3c88'], [1, '#0e2258']]), true);
      // the long, narrow jaws, lined with teeth
      line(ctx, [133, 1, 112, 3, 92, 4], 'rgba(4,10,30,0.75)', 1.6);
      teeth(ctx, [[128, 1.4], [122, 2], [116, 2.6], [110, 3.1], [104, 3.5], [98, 3.8]], [-3.4, -3.4, -3.2, -3, -2.8, -2.6], [1.1, 1.1, 1.05, 1, 1, 0.95]);
      // the enormous eye in its ring of bony plates
      circle(ctx, 80, -10, 13); ctx.fillStyle = '#0e1c3e'; ctx.fill();
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; ctx.fillStyle = k % 2 ? '#f0dca0' : '#c8b078'; ctx.beginPath(); ctx.arc(80, -10, 12.4, a, a + TAU / 14 - 0.05); ctx.arc(80, -10, 8.8, a + TAU / 14 - 0.05, a, true); ctx.closePath(); ctx.fill(); }
      eye(ctx, 80, -10, 8.2, '#ffd050', { irisEdge: '#8a4a08', pupil: 0.6 });
      twinkle(ctx, t, [[120, -30, 0], [-20, -50, 2.4], [60, 50, 4], [-80, 30, 5]], '#e0f4ff');
      motes(ctx, t, 14, -100, 134, -60, 60, '170,240,255', 1022);
    }, [-140, 138, -64, 64]);
  }

  // The Plesiosaur: jade-green, spotted with dark rosettes and pale below; four long wing-like flippers, a
  // neck as long as a rowing boat, and a little head with a big eye and a smile of needle teeth
  {
    const BODY = [[0, '#0a2620'], [0.3, '#1a4a40'], [0.55, '#3a826e'], [0.8, '#a6d2b8'], [1, '#eef6e8']], EDGE = 'rgba(4,20,16,0.66)';
    const ROS = [[-44, -18, 4.2], [-24, -22, 4.6], [-4, -20, 4.2], [14, -14, 3.6], [-58, -8, 3.4], [-36, -8, 3.8], [-14, -10, 4], [4, -4, 3.2], [-48, 4, 2.6], [-24, 2, 3], [-62, 4, 2.4]];
    const flipper = (ctx, x, y, a, len, w, near) => {
      const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, Pt = (u, v) => [x + ca * len * u + nx * w * v, y + sa * len * u + ny * w * v];
      const pts = [Pt(0, -0.7), Pt(0.35, -1), Pt(0.75, -0.6), Pt(1, 0, 1), Pt(0.7, 0.55), Pt(0.3, 0.75), Pt(0, 0.7)];
      fin(ctx, () => { ctx.beginPath(); shape(ctx, pts); }, lg(ctx, Pt(0, -1)[0], Pt(0, -1)[1], Pt(0, 1)[0], Pt(0, 1)[1], near ? [[0, '#5aa88e'], [0.5, '#2a6a5a'], [1, '#123a32']] : [[0, '#2a5e50'], [1, '#0c2a24']]), {
        edge: EDGE, deco: near ? () => {
          // a darker band along the trailing edge, and the rows of little bones inside
          ctx.beginPath(); through(ctx, [Pt(0, 0.5), Pt(0.4, 0.5), Pt(0.8, 0.3), Pt(1, 0)], true); ctx.strokeStyle = 'rgba(6,30,24,0.5)'; ctx.lineWidth = w * 0.5; ctx.stroke();
          ctx.fillStyle = 'rgba(220,255,236,0.28)';
          for (let i = 1; i < 8; i++) { const p = Pt(i / 8, -0.15); ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.6 * (1 - i / 10), 1.6, a, 0, TAU); ctx.fill(); }
          ctx.strokeStyle = 'rgba(220,255,236,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); through(ctx, [Pt(0.05, -0.65), Pt(0.4, -0.85), Pt(0.8, -0.5)], true); ctx.stroke();
        } : undefined,
      });
    };
    reg('plesiosaur', (ctx, t) => {
      const st = Math.sin(t * 1.5), neckSw = Math.sin(t * 1.1) * 3;
      // far flippers
      flipper(ctx, 18, 6, 2.42 + st * 0.24, 58, 13, false);
      flipper(ctx, -50, 8, 2.62 - st * 0.2, 48, 11, false);
      // the tail, short and tapering, with a little diamond of fin at its end
      const tail = ribbon(ctx, -60, 2, Math.PI + 0.06, 52, s => 13 * Math.pow(1 - s, 0.8) + 1.4, t, { freq: 1.5, k: 2.6, amp: 5 });
      ctx.fillStyle = lg(ctx, 0, -12, 0, 12, BODY); ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.2; ctx.stroke();
      const tt = tail.C[tail.C.length - 1];
      ctx.beginPath(); ctx.moveTo(tt[0] + 8, tt[1]); ctx.lineTo(tt[0] - 2, tt[1] - 8); ctx.lineTo(tt[0] - 8, tt[1]); ctx.lineTo(tt[0] - 2, tt[1] + 8); ctx.closePath(); ctx.fillStyle = '#1a4a40'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1; ctx.stroke();
      // the neck, swaying gently, rising to the head: thick where it leaves the body, slender at the head
      const neck = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16; neck.push([10 + u * 124, -4 - Math.sin(u * 2.1) * 30 + Math.sin(u * 3 + t * 1.1) * neckSw * u]); }
      const nw = u => 19 * Math.pow(1 - u, 1.3) + 7.5 * (1 - Math.pow(1 - u, 1.3));
      const nL = neck.map(([x, y], i) => [x, y - nw(i / 16)]), nR = neck.map(([x, y], i) => [x, y + nw(i / 16)]);
      const neckPath = () => { ctx.beginPath(); through(ctx, nL, true); through(ctx, nR.slice().reverse(), false); ctx.closePath(); };
      shadeFree(ctx, neckPath, [10, -54, 134, 18], BODY, EDGE, { sheen: 0.34, pattern: () => {
        // pale below all the way up, and a few rosettes near its shoulders
        ctx.beginPath(); through(ctx, neck.map(([x, y], i) => [x, y + nw(i / 16) * 0.3]), true); through(ctx, nR.slice().reverse(), false); ctx.closePath(); ctx.fillStyle = 'rgba(236,246,232,0.6)'; ctx.fill();
        for (const i of [1, 3, 5, 7, 9]) { const [x, y] = neck[i]; circle(ctx, x, y - nw(i / 16) * 0.5, 1.8 - i * 0.12); ctx.fillStyle = 'rgba(236,252,238,0.66)'; ctx.fill(); }
      } });
      // the body: broad, like a great turtle with no shell
      const body = () => { ctx.beginPath(); shape(ctx, [[34, -4], [24, -22], [-6, -30], [-40, -27], [-62, -16], [-68, 2], [-58, 18], [-30, 26], [2, 26], [24, 18]]); };
      shadeFree(ctx, body, [-68, -30, 34, 26], BODY, EDGE, { sheen: 0.38, pattern: () => {
        ctx.beginPath(); through(ctx, [[40, 4], [10, 10], [-30, 10], [-70, 6]], true); ctx.lineTo(-70, 30); ctx.lineTo(40, 30); ctx.closePath(); ctx.fillStyle = 'rgba(236,246,232,0.7)'; ctx.fill();
        // a darker saddle down its back, dappled with pale spots in loose rows
        ctx.beginPath(); through(ctx, [[30, -8], [10, -20], [-20, -24], [-50, -18], [-66, -6]], true); ctx.strokeStyle = 'rgba(6,34,28,0.3)'; ctx.lineWidth = 12; ctx.stroke();
        for (const [x, y, r] of ROS) { pool(ctx, x, y, r * 1.5, 'rgba(226,250,232,0.3)'); circle(ctx, x, y, r * 0.5); ctx.fillStyle = 'rgba(236,252,238,0.72)'; ctx.fill(); }
        sweep(ctx, t, 40, 0.3, 28);
      } });
      // near flippers
      flipper(ctx, 12, 14, 2.28 - st * 0.26, 66, 15, true);
      flipper(ctx, -46, 16, 2.52 + st * 0.2, 54, 13, true);
      // the head: rounded, with a big eye and a long smile of needle teeth
      const [hx, hy] = neck[16], ha = Math.atan2(neck[16][1] - neck[14][1], neck[16][0] - neck[14][0]);
      ctx.save(); ctx.translate(hx - 3, hy); ctx.rotate(ha * 0.6); ctx.scale(1.4, 1.4);
      const head = () => { ctx.beginPath(); shape(ctx, [[-4, -7], [6, -11], [18, -9], [29, -1], [30, 2, 1], [20, 7], [6, 8], [-4, 7]]); };
      shadeFree(ctx, head, [-4, -11, 30, 8], BODY, EDGE, { sheen: 0.42, pattern: () => { ctx.beginPath(); ctx.moveTo(30, 2); ctx.quadraticCurveTo(14, 5, -4, 3); ctx.lineTo(-4, 10); ctx.lineTo(30, 10); ctx.closePath(); ctx.fillStyle = 'rgba(236,246,232,0.7)'; ctx.fill(); } });
      ctx.strokeStyle = 'rgba(4,20,16,0.75)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(29.5, 1.6); ctx.quadraticCurveTo(16, 4.4, 5, 2); ctx.stroke();
      teeth(ctx, [[26, 2.2], [22.5, 3], [19, 3.5], [15.5, 3.7], [12, 3.6]], [2.2, 2.4, 2.4, 2.2, 2], [0.6, 0.6, 0.6, 0.55, 0.5]);
      teeth(ctx, [[24, 2.6], [20.5, 3.4], [17, 3.8], [13.5, 3.8]], [-2.2, -2.3, -2.2, -2], [0.55, 0.55, 0.55, 0.5]);
      circle(ctx, 25, -4.4, 0.8); ctx.fillStyle = 'rgba(4,20,16,0.7)'; ctx.fill();
      eye(ctx, 12, -3, 3.4, '#ffd468', { irisEdge: '#8a5a10', pupil: 0.62 });
      ctx.restore();
      twinkle(ctx, t, [[80, -72, 0], [-30, -50, 2.4], [40, 62, 4], [-80, 34, 5]], '#e8fff4');
      motes(ctx, t, 14, -110, 160, -70, 70, '190,255,220', 1035);
    }, [-124, 178, -52, 78]);
  }

  /* ================= EXTREME ================= */

  /* The Megalodon: the largest shark that ever was, come up from the caldera's deep. Slate-black above and
     snow-white below in one clean sweep, old scars pale across its flank; the fire of the caldera glows in
     its gills and behind a half-open mouth of great serrated teeth; a vast crescent tail beating slow; two
     remoras riding along, and embers drifting past. */
  {
    const OUT = [[121, 4], [118, -10], [108, -24], [86, -38], [56, -48], [24, -52], [-8, -48], [-38, -38], [-64, -25], [-84, -14], [-98, -8, 1], [-98, 8, 1], [-84, 12], [-64, 22], [-38, 32], [-8, 40], [24, 44], [56, 42], [82, 34], [100, 24], [113, 14]];
    const EDGE = 'rgba(2,4,8,0.78)', fc = '#1a2432', fe = 'rgba(200,214,230,0.4)';
    const BELLY = [[123, 7], [110, 13], [96, 16], [84, 14.5], [70, 18], [56, 16], [42, 19], [26, 16.5], [10, 18], [-8, 13.5], [-26, 14.5], [-44, 10], [-62, 9], [-80, 5], [-100, 3]];
    reg('megalodon', (ctx, t) => {
      const sw = Math.sin(t * 1.2) * 0.05, path = () => { ctx.beginPath(); shape(ctx, OUT); };
      const gape = 2 + Math.max(0, Math.sin(t * 0.7)) * 4, heat = 0.65 + 0.3 * Math.sin(t * 1.3);
      const darkFin = (x0, y0, x1, y1) => lg(ctx, x0, y0, x1, y1, [[0, '#2a3646'], [1, '#0e141e']]);
      // the vast crescent tail, the far pectoral and the small fins behind
      tailX(ctx, -96, 'lunate', 68, 64, sw, lg(ctx, 0, -64, 0, 64, [[0, '#0a1018'], [0.5, '#283648'], [1, '#121a26']]), { edge: 'rgba(255,160,100,0.5)', ew: 1.4, rays: 'rgba(200,220,240,0.1)' });
      freeFin(ctx, [40, 30], [22, 34], [4, 62], darkFin(30, 30, 4, 62), { edge: EDGE, bow: 0.2 });
      freeFin(ctx, [-68, -21], [-80, -16], [-88, -34], fc, { edge: fe });
      freeFin(ctx, [-62, 22], [-74, 17], [-82, 34], fc, { edge: fe });
      freeFin(ctx, [-28, 34], [-44, 29], [-52, 48], fc, { edge: fe });
      // the great dorsal fin, pale along its trailing edge
      freeFin(ctx, [38, -50], [0, -49], [-10, -104], darkFin(20, -50, -10, -104), { edge: fe, ew: 1.3, bow: 0.16, cut: 0.24, deco: () => {
        ctx.strokeStyle = 'rgba(230,236,240,0.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, -100); ctx.quadraticCurveTo(-4, -70, 2, -50); ctx.stroke();
      } });
      shadeFree(ctx, path, [-98, -52, 121, 44], [[0, '#04070d'], [0.3, '#0f1928'], [0.55, '#213246'], [1, '#3c5064']], EDGE, { sheen: 0.28, belly: 0.06, pattern: () => {
        // a warm bronze cast along its upper flank
        stripe(ctx, [[110, -14], [60, -30], [0, -32], [-60, -18]], 16, 'rgba(210,150,90,0.13)');
        // old scars, pale on the dark hide
        ctx.lineCap = 'round';
        for (const [x, y, l, a] of [[4, -30, 16, 0.32], [9, -26, 13, 0.34], [14, -22, 10, 0.36], [-38, -18, 12, -0.2], [52, -40, 9, 0.5]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.strokeStyle = 'rgba(190,200,210,0.34)'; ctx.lineWidth = 1.6; ctx.stroke(); }
        // pale below, the edge ragged as a great white's, and lit warm from beneath by the caldera's fire
        ctx.beginPath(); through(ctx, BELLY, true); ctx.lineTo(-100, 60); ctx.lineTo(125, 60); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, 8, 0, 44, [[0, '#d2d6d4'], [0.3, '#e8e8e2'], [0.7, '#f2e6d4'], [1, '#f6c494']]); ctx.fill();
        for (const [w, a] of [[9, 0.14], [4.5, 0.22]]) { ctx.beginPath(); through(ctx, BELLY, true); ctx.strokeStyle = `rgba(150,164,178,${a})`; ctx.lineWidth = w; ctx.stroke(); }
        // the pores along its snout, in neat rows
        ctx.fillStyle = 'rgba(2,4,8,0.5)';
        for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { circle(ctx, 112 - i * 3.6 - r * 1.8, -6 + r * 3.4 + i * 0.4, 0.7); ctx.fill(); }
        // its gill slits: five long arcs, dark
        for (const x of [66, 59, 52, 45, 38]) { ctx.beginPath(); through(ctx, [[x, -16], [x - 3.4, 0], [x - 1, 18]], true); ctx.strokeStyle = 'rgba(2,4,8,0.8)'; ctx.lineWidth = 2.4; ctx.stroke(); }
        sweep(ctx, t, 30, 0.3, 30);
      } });
      // the fire of the caldera, glowing in its gills
      [66, 59, 52, 45, 38].forEach((x, i) => glow(ctx, [[x - 0.6, -12], [x - 3.4, 0], [x - 1.4, 14]], '255,120,40', 0.9, heat * (0.75 + 0.25 * Math.sin(t * 2.2 - i * 0.7))));
      // the mouth, half open: a furnace glow behind rows of great serrated teeth
      const mouth = () => { ctx.beginPath(); shape(ctx, [[121, 6, 1], [106, 11], [90, 15], [76, 19, 1], [92, 23 + gape * 0.7], [108, 20 + gape], [118, 13 + gape * 0.5]]); };
      mouth(); ctx.fillStyle = '#240604'; ctx.fill();
      clipTo(ctx, mouth, () => pool(ctx, 100, 16 + gape * 0.5, 18, `rgba(255,100,30,${0.7 * heat})`, 0.5));
      mouth(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.3; ctx.stroke();
      teeth(ctx, [[116.5, 8.2], [108.5, 10.8], [100.5, 13], [92.5, 14.8], [84.5, 16.6]], [-8, -8.8, -8.2, -7, -5.4], [3, 3.3, 3.2, 2.8, 2.3], { lit: '#fffdf6', dark: '#cfc6b0', edge: 'rgba(40,20,10,0.7)' });
      teeth(ctx, [[111, 18.4 + gape * 0.85], [103, 20.6 + gape * 0.72], [95, 21.8 + gape * 0.55], [87, 21.6 + gape * 0.35]], [7, 7.4, 6.6, 5.2], [2.9, 3.1, 2.9, 2.4], { lit: '#fffdf6', dark: '#cfc6b0', edge: 'rgba(40,20,10,0.7)' });
      // the near pectoral: long, curved like a scythe
      freeFin(ctx, [62, 26], [40, 32], [16, 80], darkFin(50, 28, 16, 80), { edge: fe, ew: 1.2, bow: 0.22, cut: 0.1, deco: () => {
        ctx.strokeStyle = 'rgba(230,236,240,0.3)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(18, 76); ctx.quadraticCurveTo(30, 56, 42, 34); ctx.stroke();
      } });
      // its eye: black, with a ring of ember light
      eye(ctx, 96, -11, 5.2, '#3a2a22', { irisEdge: '#120806', pupil: 0.74, ring: `rgba(255,140,60,${0.4 + 0.25 * heat})` });
      ctx.fillStyle = 'rgba(2,4,8,0.7)'; ctx.beginPath(); ctx.ellipse(110, -1, 3.2, 1.4, -0.3, 0, TAU); ctx.fill();
      // two remoras riding under its belly
      for (const [x, y, k] of [[-6, 41, 1], [26, 44.5, 0.85]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.04); ctx.scale(k, k);
        ctx.beginPath(); ctx.moveTo(14, -1); ctx.quadraticCurveTo(12, -4, 0, -3.6); ctx.lineTo(-10, -2); ctx.lineTo(-15, -5); ctx.lineTo(-14, 0); ctx.lineTo(-15, 5); ctx.lineTo(-10, 2); ctx.lineTo(0, 3.4); ctx.quadraticCurveTo(12, 3.6, 14, -1); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, -4, 0, 4, [[0, '#3a3c40'], [0.5, '#6a6c70'], [1, '#2a2c30']]); ctx.fill(); ctx.strokeStyle = 'rgba(8,10,16,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.strokeStyle = 'rgba(230,230,226,0.6)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(12, -0.5); ctx.lineTo(-10, 0); ctx.stroke();
        circle(ctx, 10, -1.2, 0.9); ctx.fillStyle = '#0a0a0a'; ctx.fill();
        ctx.restore();
      }
      twinkle(ctx, t, [[60, -70, 0], [-60, -50, 2], [20, 60, 4], [-120, 30, 5]], '#ffe8d0', 7);
      embers(ctx, t, 22, -150, 124, -80, 70, 1044);
    }, [-172, 124, -108, 84]);
  }
})();
