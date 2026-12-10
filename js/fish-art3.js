/* Tidesong — Emberfern Caldera: nineteen fish from before time, painted with the same hand as the rest
   (js/fish-art.js lends its helpers through FishArt.kit, js/fish-art2.js its painter through FishArt.kit2).
   Armour is drawn as plates: a darker seam (suture) between them, a dimpled or ridged surface, and a
   polished sheen where the light catches; living fossils keep a little dust of age in their colours. The
   strangest ones (the Bothriolepis and its arms, the Ammonite, the Anomalocaris seen from above, the
   Ichthyosaur, the Plesiosaur) are drawn by hand. Every drawing faces right, about 200 units nose to
   tail, centred near (0, 0); each comes with the box it fills. */
'use strict';
(() => {
  const K = FishArt.kit, P = FishArt.kit2;
  const { TAU, seeded, lg, rg, circle, clipTo, fin, eye, gill, line, spots, scales, through, ribbon, edgeY } = K;
  const { fish, padFin, tailPath2, bars, stripe, lateral, sweep, twinkle, motes, shadeFree, sparkle } = P;
  const reg = (id, f, box) => FishArt.add(id, f, box);
  // a tail's swing: as it swims, or (on the line) held by the pose
  const swing = sw => (K.pose === null ? sw : sw * 0.3 + K.pose * 0.16);

  /* ---------- shared touches ---------- */
  // a stout spine standing from (x, y) at angle ang, len long and w wide at its root, with tiny barbs behind
  function spine(ctx, x, y, ang, len, w, fill = '#e8dcc0', edge = 'rgba(40,30,20,0.6)', barbs = 0) {
    const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    const tip = [x + ca * len, y + sa * len];
    ctx.beginPath(); ctx.moveTo(x + nx * w, y + ny * w);
    ctx.quadraticCurveTo(x + ca * len * 0.6 + nx * w * 0.5, y + sa * len * 0.6 + ny * w * 0.5, tip[0], tip[1]);
    ctx.quadraticCurveTo(x + ca * len * 0.6 - nx * w * 0.4, y + sa * len * 0.6 - ny * w * 0.4, x - nx * w, y - ny * w);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x + ca * len * 0.15 + nx * w * 0.3, y + sa * len * 0.15 + ny * w * 0.3); ctx.lineTo(x + ca * len * 0.8, y + sa * len * 0.8); ctx.stroke();
    for (let i = 1; i <= barbs; i++) {
      const k = 0.25 + (i / (barbs + 1)) * 0.65, bx = x + ca * len * k - nx * w * (1 - k) * 0.6, by = y + sa * len * k - ny * w * (1 - k) * 0.6;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - nx * 3 - ca * 2.5, by - ny * 3 - sa * 2.5); ctx.lineTo(bx - ca * 3, by - sa * 3); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    }
  }
  // the seams between plates of armour: a dark line with a lit lip beside it
  function suture(ctx, pts, dark = 'rgba(30,20,10,0.6)', lit = 'rgba(255,240,210,0.3)', lw = 1.4) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); through(ctx, pts.map(([x, y]) => [x + 0.8, y + 0.9]), true); ctx.strokeStyle = lit; ctx.lineWidth = lw * 0.8; ctx.stroke();
    ctx.beginPath(); through(ctx, pts, true); ctx.strokeStyle = dark; ctx.lineWidth = lw; ctx.stroke();
  }
  // bony tubercles: little raised dots, lit above and shadowed below
  function tubercles(ctx, seed, n, x0, x1, y0, y1, r0, r1, col = 'rgba(255,240,210,0.5)', sh = 'rgba(30,20,10,0.35)') {
    const rnd = seeded(seed);
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = r0 + rnd() * (r1 - r0);
      circle(ctx, x + r * 0.35, y + r * 0.4, r); ctx.fillStyle = sh; ctx.fill();
      circle(ctx, x, y, r); ctx.fillStyle = col; ctx.fill();
    }
  }
  // fine ridges following a surface (growth lines on old armour)
  function ridges(ctx, n, from, to, col = 'rgba(20,20,30,0.28)', lw = 0.9) {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    for (let i = 0; i <= n; i++) {
      const k = i / n, pts = from.map((p, j) => [p[0] + (to[j][0] - p[0]) * k, p[1] + (to[j][1] - p[1]) * k]);
      ctx.beginPath(); through(ctx, pts, true); ctx.stroke();
    }
  }
  /* A lobed fin (the lobe-fins, the fishapod): a fleshy, scaled stalk from (x, y) at angle ang, len long,
     ending in a fan of rays; it rows slowly. */
  function lobe(ctx, x, y, ang, len, w, t, ph, flesh, fan, edge) {
    const a = ang + Math.sin(t * 1.4 + ph) * 0.28, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    const Pt = (u, v) => [x + ca * len * u + nx * w * v, y + sa * len * u + ny * w * v];
    fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...Pt(0.45, -0.3)); through(ctx, [Pt(0.45, -0.3), Pt(0.75, -1.1), Pt(1.04, -0.6), Pt(1.1, 0), Pt(1.04, 0.6), Pt(0.75, 1.1), Pt(0.45, 0.3)], false); ctx.closePath(); }, fan, { edge, fan: [Pt(0.45, 0)[0], Pt(0.45, 0)[1], 'rgba(255,240,200,0.3)', 36] });
    fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...Pt(0, -0.42)); through(ctx, [Pt(0, -0.42), Pt(0.3, -0.56), Pt(0.56, -0.3), Pt(0.62, 0), Pt(0.56, 0.3), Pt(0.3, 0.56), Pt(0, 0.42)], false); ctx.closePath(); }, flesh, {
      edge: 'rgba(20,16,8,0.55)', deco: () => { const m = Pt(0.3, 0); ctx.strokeStyle = 'rgba(255,240,200,0.3)'; ctx.lineWidth = 1; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(m[0] + k * 4, m[1], 4, 0, TAU); ctx.stroke(); } },
    });
  }
  // a fleshy limb from (x0, y0) to (x1, y1), w0 wide at the root and w1 at the joint, with small scales
  function limb(ctx, x0, y0, x1, y1, w0, w1, col, edge, seed) {
    const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
    const path = () => { ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.lineTo(x1 + nx * w1, y1 + ny * w1); ctx.arc(x1, y1, w1, a + Math.PI / 2, a - Math.PI / 2, true); ctx.lineTo(x0 - nx * w0, y0 - ny * w0); ctx.closePath(); };
    path(); ctx.fillStyle = col; ctx.fill();
    clipTo(ctx, path, () => {
      ctx.fillStyle = lg(ctx, x0 + nx * w0, y0 + ny * w0, x0 - nx * w0, y0 - ny * w0, [[0, 'rgba(0,0,0,0.25)'], [0.5, 'rgba(255,250,220,0.12)'], [1, 'rgba(255,250,220,0.22)']]);
      ctx.fillRect(Math.min(x0, x1) - 12, Math.min(y0, y1) - 12, Math.abs(x1 - x0) + 24, Math.abs(y1 - y0) + 24);
      spots(ctx, seed, 10, Math.min(x0, x1) - 6, Math.max(x0, x1) + 6, Math.min(y0, y1) - 6, Math.max(y0, y1) + 6, 0.8, 1.6, 'rgba(255,250,220,0.3)');
    });
    path(); ctx.strokeStyle = edge; ctx.lineWidth = 1.1; ctx.stroke();
  }
  // embers drifting up past the fish of the caldera, and a warm glint now and then
  const embers = (ctx, t, n, x0, x1, y0, y1, seed) => motes(ctx, t, n, x0, x1, y0, y1, '255,170,90', seed);

  /* ================= COMMON ================= */

  // Knightia: the fossil herring, silver and quick
  {
    const b = { n: 96, t: -74, th: 9, top: 36, bot: 34, fb: 0.12, rr: 0.42, ny: 3 };
    const fc = 'rgba(196,212,222,0.78)';
    reg('knightia', fish({
      b, body: [[0, '#28465e'], [0.26, '#5d87a2'], [0.48, '#c9d8e2'], [0.72, '#eef3f6'], [1, '#fbfdfe']], edge: 'rgba(30,50,70,0.45)', sheen: 0.42,
      tail: { shape: 'fork', L: 46, s: 34, fill: [[0, 'rgba(110,140,160,0.88)'], [0.5, 'rgba(206,220,228,0.88)'], [1, 'rgba(110,140,160,0.88)']], rays: 'rgba(40,60,80,0.25)', sp: 3.2 },
      fins: [
        { x0: 6, x1: -16, h: 24, shape: 'peak', fill: fc, rays: 'rgba(40,60,80,0.25)' },
        { x0: -42, x1: -60, h: 14, shape: 'back', bottom: true, fill: fc },
        { x0: 0, x1: -14, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        scales(ctx, -74, 90, -34, 30, 7, 'rgba(40,70,90,0.22)', 0.7, 'rgba(255,255,255,0.35)');
        // a faint line of gold along the flank, and the keel of little scutes along the belly
        stripe(ctx, [[-72, -3], [0, -6], [84, -4]], 2, 'rgba(240,210,140,0.42)');
        ctx.fillStyle = 'rgba(140,160,180,0.65)';
        for (let x = -58; x < 66; x += 8) { const y = edgeY(b, x, true) - 2; ctx.beginPath(); ctx.moveTo(x - 3.4, y - 1); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x - 1, y + 2.6); ctx.closePath(); ctx.fill(); }
        sweep(ctx, t, 60, 0.45);
      },
      gill: [66, 22, 24, 'rgba(40,60,80,0.45)', 9],
      front: [{ k: 'pad', x: 60, y: 14, ang: 2.55, len: 22, w: 7, fill: fc }],
      eye: [82, -6, 7, '#e4ecf0', { irisEdge: '#8aa0b0' }],
      mouth: [97, 1, 93, -6, 88, -6, 'rgba(30,50,70,0.6)', 1.4],
    }), [-122, 98, -46, 38]);
  }

  // Dapedium: round as a plate, in glossy black enamel scales
  {
    const b = { n: 78, t: -62, th: 12, top: 68, bot: 62, fb: 0.24, rr: 0.48, ny: 6, k: 0.92 };
    const fc = '#272a3e';
    reg('dapedium', fish({
      b, body: [[0, '#13151f'], [0.3, '#2a2b42'], [0.6, '#463b52'], [0.82, '#86694a'], [1, '#c6a26a']], edge: 'rgba(8,8,16,0.65)', sheen: 0.32,
      tail: { shape: 'notch', L: 40, s: 40, fill: [[0, '#22243a'], [0.5, '#3c3c58'], [1, '#22243a']], rays: 'rgba(130,130,180,0.25)', edge: 'rgba(10,10,20,0.5)' },
      fins: [
        { x0: 10, x1: -56, h: 26, shape: 'low', fill: fc, rays: 'rgba(130,130,180,0.25)', edge: 'rgba(170,160,210,0.35)' },
        { x0: -14, x1: -56, h: 22, shape: 'low', bottom: true, fill: fc, rays: 'rgba(130,130,180,0.25)', edge: 'rgba(170,160,210,0.35)' },
        { x0: 26, x1: 12, h: 18, shape: 'tri', bottom: true, fill: '#3a3450' },
      ],
      pat: (ctx, t) => {
        // thick enamel scales in a diamond lattice, each one catching the light
        const s = 11, rnd = seeded(901);
        for (let j = 0; j < 27; j++) for (let i = 0; i < 15; i++) {
          const x = -64 + i * s + (j % 2) * s / 2, y = -68 + j * s / 2, k = rnd();
          ctx.beginPath(); ctx.moveTo(x, y - s * 0.5); ctx.lineTo(x + s * 0.5, y); ctx.lineTo(x, y + s * 0.5); ctx.lineTo(x - s * 0.5, y); ctx.closePath();
          ctx.fillStyle = `rgba(${150 + k * 70},${120 + k * 50},${200 - k * 70},${(0.07 + k * 0.09).toFixed(3)})`; ctx.fill();
          ctx.strokeStyle = 'rgba(6,6,14,0.55)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(x - s * 0.32, y - s * 0.06); ctx.lineTo(x, y - s * 0.4); ctx.lineTo(x + s * 0.06, y - s * 0.3); ctx.lineTo(x - s * 0.2, y + 0.5); ctx.closePath(); ctx.fill();
        }
        bars(ctx, [44, 12, -20], 13, 'rgba(8,6,18,0.35)', 4);
        sweep(ctx, t, 50, 0.32);
      },
      gill: [52, 40, 36, 'rgba(10,8,20,0.6)', 10],
      front: [{ k: 'pad', x: 46, y: 18, ang: 2.5, len: 24, w: 9, fill: 'rgba(60,56,90,0.92)', edge: 'rgba(170,160,210,0.35)' }],
      eye: [64, -10, 6.4, '#e8c46a', { irisEdge: '#9a6a1a' }],
      top: ctx => {
        // the little mouth, and its peg teeth
        line(ctx, [79, 8, 75, 13, 70, 12], 'rgba(10,8,20,0.75)', 1.6);
        ctx.fillStyle = '#f4ecd8';
        for (const x of [76, 73.5]) { ctx.beginPath(); ctx.ellipse(x, 10.4, 0.9, 1.6, 0.3, 0, TAU); ctx.fill(); }
      },
    }), [-106, 80, -68, 64]);
  }

  // Cephalaspis: a jawless fish under a horseshoe of bone, eyes on the top of its head
  {
    const b = { n: 96, t: -78, th: 7, top: 30, bot: 20, fb: 0.04, rr: 0.5, ny: 12, k: 0.6 };
    const shield = ctx => {
      ctx.beginPath(); ctx.moveTo(100, 13);
      ctx.bezierCurveTo(99, -4, 82, -24, 54, -30); ctx.bezierCurveTo(38, -33, 22, -31, 10, -26);
      ctx.quadraticCurveTo(4, -6, 12, 12); ctx.lineTo(-20, 31); ctx.lineTo(8, 23);
      ctx.quadraticCurveTo(52, 27, 100, 13); ctx.closePath();
    };
    reg('cephalaspis', fish({
      b, body: [[0, '#38351f'], [0.4, '#68633e'], [0.75, '#a49868'], [1, '#d4c89e']], edge: 'rgba(30,26,14,0.55)', sheen: 0.22,
      tail: { shape: 'shark', L: 42, s: 26, fill: [[0, '#38351f'], [0.5, '#5c583a'], [1, '#38351f']], edge: 'rgba(30,26,14,0.5)', sp: 2.6, amp: 0.09 },
      fins: [{ x0: -28, x1: -48, h: 16, shape: 'tri', fill: '#48442c', edge: 'rgba(30,26,14,0.45)' }],
      pat: ctx => {
        // tall, narrow scales in rows behind the shield
        ctx.strokeStyle = 'rgba(30,26,14,0.42)'; ctx.lineWidth = 1;
        for (let x = -76; x < 24; x += 5.5) { ctx.beginPath(); ctx.moveTo(x, -36); ctx.quadraticCurveTo(x - 3, 0, x - 1, 36); ctx.stroke(); }
        stripe(ctx, [[-76, -2], [-30, -4], [20, -2]], 1.4, 'rgba(255,240,190,0.25)');
      },
      over: (ctx, t) => {
        shadeFree(ctx, () => shield(ctx), [6, -33, 100, 31], [[0, '#6e5e32'], [0.4, '#8a7640'], [0.75, '#5a4a26'], [1, '#3a2e16']], 'rgba(24,18,6,0.75)', { sheen: 0.3, pattern: () => {
          tubercles(ctx, 911, 90, 10, 100, -32, 24, 0.7, 1.5, 'rgba(255,240,200,0.4)', 'rgba(50,40,20,0.35)');
          // the sense fields: pale patches along the shield's rim
          ctx.fillStyle = 'rgba(214,190,120,0.7)';
          for (const [x, y, w] of [[30, -24, 10], [52, -27, 9], [86, -14, 7]]) { ctx.beginPath(); ctx.ellipse(x, y, w, 2.4, 0.1, 0, TAU); ctx.fill(); }
          suture(ctx, [[18, -24], [26, 0], [22, 18]], 'rgba(40,30,12,0.45)', 'rgba(255,240,200,0.2)', 1.2);
          sweep(ctx, t, 40, 0.28, 22);
        } });
        // a stiff flap of a pectoral fin, tucked under the horn
        padFin(ctx, { x: 10, y: 18, ang: 2.75, len: 26, w: 7, thin: 0.5, fill: 'rgba(90,84,54,0.95)', edge: 'rgba(30,26,14,0.5)' });
        // the second eye, peeping over the crown
        circle(ctx, 74, -27.5, 2.4); ctx.fillStyle = '#20180a'; ctx.fill();
      },
      eye: [68, -24, 3.8, '#e8c060', { irisEdge: '#8a5a10', pupil: 0.62 }],
      top: ctx => line(ctx, [98, 16, 90, 19, 82, 18], 'rgba(30,24,10,0.6)', 1.3),
    }), [-132, 102, -36, 32]);
  }

  // Climatius: the spiny shark, bristling from chin to tail
  {
    const b = { n: 92, t: -70, th: 8, top: 26, bot: 26, fb: 0.14, rr: 0.42, ny: 4 };
    const fc = 'rgba(96,108,70,0.92)', sp = '#ece2c4';
    reg('climatius', fish({
      b, body: [[0, '#2a3420'], [0.3, '#566640'], [0.6, '#a69c62'], [0.85, '#dccf9e'], [1, '#f0e8cc']], edge: 'rgba(30,34,18,0.55)', sheen: 0.3,
      tail: { shape: 'shark', L: 44, s: 30, fill: [[0, '#2e3822'], [0.5, '#566640'], [1, '#2e3822']], edge: 'rgba(30,34,18,0.5)', sp: 3.2, amp: 0.09 },
      fins: [
        { x0: 10, x1: -6, h: 22, shape: 'tri', fill: fc },
        { x0: -36, x1: -50, h: 18, shape: 'tri', fill: fc },
        { x0: -36, x1: -50, h: 15, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        scales(ctx, -70, 86, -26, 24, 4.2, 'rgba(30,40,20,0.3)', 0.6, 'rgba(255,250,210,0.25)');
        stripe(ctx, [[-70, 2], [0, 0], [80, 2]], 3, 'rgba(250,236,170,0.35)');
        sweep(ctx, t, 56, 0.3);
      },
      over: () => {},
      front: [
        (ctx, t) => {
          // a spine before each fin, and a row of paired spines along the belly
          spine(ctx, 13, edgeY(b, 13) + 3, -2.05, 26, 2.6, sp);
          spine(ctx, -33, edgeY(b, -33) + 3, -2.1, 22, 2.4, sp);
          spine(ctx, -33, edgeY(b, -33, true) - 3, 2.15, 18, 2.2, sp);
          for (const [x, len] of [[54, 22], [40, 15], [28, 14], [16, 14], [4, 15], [-10, 16], [-22, 12]]) spine(ctx, x, edgeY(b, x, true) - 2, 2.25 + Math.sin(t * 2 + x) * 0.04, len, 2.1, sp);
        },
      ],
      gill: [64, 18, 20, 'rgba(30,34,18,0.5)', 8],
      eye: [78, -6, 6.6, '#e0d080', { irisEdge: '#8a7a20' }],
      mouth: [92, 6, 87, 10, 80, 9, 'rgba(30,30,14,0.6)', 1.4],
    }), [-126, 94, -40, 36]);
  }

  // Priscacara: the fossil perch, spiny-backed and barred in olive
  {
    const b = { n: 86, t: -64, th: 11, top: 52, bot: 46, fb: 0.14, rr: 0.4, ny: 4 };
    const fc = '#4a5432';
    reg('priscacara', fish({
      b, body: [[0, '#36401f'], [0.3, '#687a3e'], [0.6, '#b2ac68'], [0.85, '#e2d29a'], [1, '#f2e8c4']], edge: 'rgba(36,40,16,0.55)', sheen: 0.3,
      tail: { shape: 'square', L: 38, s: 36, fill: [[0, '#3e4826'], [0.5, '#6a7440'], [1, '#3e4826']], rays: 'rgba(20,24,8,0.3)', edge: 'rgba(36,40,16,0.5)' },
      fins: [
        { x0: 32, x1: -52, h: 34, spines: 9, split: 0.55, softH: 0.95, fill: fc, rays: 'rgba(20,24,8,0.3)', edge: 'rgba(36,40,16,0.5)' },
        { x0: -14, x1: -54, h: 28, spines: 3, split: 0.35, softH: 0.95, bottom: true, fill: fc, rays: 'rgba(20,24,8,0.3)', edge: 'rgba(36,40,16,0.5)' },
        { x0: 22, x1: 8, h: 18, shape: 'tri', bottom: true, fill: '#6a6a38' },
      ],
      pat: (ctx, t) => {
        scales(ctx, -64, 80, -50, 44, 7.5, 'rgba(50,56,20,0.3)', 0.8, 'rgba(255,250,210,0.22)');
        bars(ctx, [54, 26, -2, -30], 11, 'rgba(36,44,18,0.4)', 5);
        spots(ctx, 921, 14, -50, 60, -30, 20, 1.2, 2.4, 'rgba(255,236,170,0.4)');
        sweep(ctx, t, 50, 0.28);
      },
      gill: [54, 34, 32, 'rgba(36,40,16,0.5)', 10],
      front: [{ k: 'pad', x: 48, y: 16, ang: 2.5, len: 26, w: 9, fill: 'rgba(140,140,80,0.9)' }],
      eye: [68, -10, 6.4, '#e2c860', { irisEdge: '#8a6a10' }],
      mouth: [86, 6, 82, 11, 75, 10, 'rgba(36,30,10,0.65)', 1.6],
    }), [-104, 88, -68, 54]);
  }

  // Pteraspis: a jawless fish sealed in a shell, with a pointed snout, a spike and two wings
  {
    const b = { n: 96, t: -72, th: 7, top: 30, bot: 26, fb: 0.1, rr: 0.5, ny: 4, k: 0.8 };
    const shell = ctx => {
      ctx.beginPath(); ctx.moveTo(126, 5);
      ctx.quadraticCurveTo(108, -4, 96, -10); ctx.bezierCurveTo(80, -27, 52, -33, 20, -31); ctx.quadraticCurveTo(-4, -29, -10, -22);
      ctx.quadraticCurveTo(-14, 0, -10, 21); ctx.quadraticCurveTo(30, 29, 80, 22); ctx.quadraticCurveTo(104, 16, 126, 5); ctx.closePath();
    };
    reg('pteraspis', fish({
      b, body: [[0, '#1e2636'], [0.4, '#3e4a60'], [0.75, '#7a8698'], [1, '#b8c0cc']], edge: 'rgba(14,18,28,0.55)', sheen: 0.28,
      fins: [
        // its tail is upside down to a shark's: the long lobe below
        (ctx, t, sw) => {
          ctx.save(); ctx.translate(b.t + 2, 0); ctx.rotate(swing(sw)); ctx.scale(1, -1);
          tailPath2(ctx, 'shark', 40, 26); ctx.fillStyle = lg(ctx, 0, -26, 0, 26, [[0, '#1e2636'], [0.5, '#46526a'], [1, '#1e2636']]); ctx.fill();
          ctx.strokeStyle = 'rgba(14,18,28,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.restore();
        },
      ],
      pat: ctx => {
        // small scales in neat rows behind the shell
        scales(ctx, -72, 0, -28, 24, 5, 'rgba(10,14,24,0.4)', 0.7, 'rgba(220,230,255,0.2)');
      },
      over: (ctx, t) => {
        // the spike on its back, and the wing at its shoulder (behind the shell's edge)
        spine(ctx, -6, -24, -2.55, 30, 5, '#4a5870', 'rgba(14,18,28,0.6)');
        shadeFree(ctx, () => shell(ctx), [-14, -33, 126, 29], [[0, '#55657e'], [0.4, '#7e8ea6'], [0.7, '#4a586e'], [1, '#2a3446']], 'rgba(10,14,24,0.7)', { sheen: 0.45, pattern: () => {
          // growth ridges, following the shell's curve
          ridges(ctx, 9, [[118, 4], [90, -10], [50, -27], [10, -26], [-8, -18]], [[96, 6], [70, -2], [40, -8], [10, -8], [-6, -4]], 'rgba(14,18,30,0.3)', 0.9);
          ridges(ctx, 6, [[110, 8], [80, 16], [40, 22], [0, 18], [-8, 14]], [[96, 6], [70, 4], [40, 0], [10, 0], [-6, 0]], 'rgba(14,18,30,0.26)', 0.9);
          suture(ctx, [[60, -28], [56, -6], [62, 20]], 'rgba(10,14,24,0.5)', 'rgba(220,230,255,0.25)', 1.2);
          sweep(ctx, t, 46, 0.34, 24);
        } });
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(18, 2); ctx.quadraticCurveTo(-6, 10, -28, 14); ctx.quadraticCurveTo(-8, 4, 18, -5); ctx.closePath(); }, '#5a6a84', { edge: 'rgba(10,14,24,0.6)' });
      },
      eye: [86, -8, 3.6, '#e8d070', { irisEdge: '#8a6a10', pupil: 0.65 }],
      top: ctx => line(ctx, [96, 12, 88, 15, 80, 14], 'rgba(10,14,24,0.55)', 1.3),
    }), [-122, 128, -42, 34]);
  }

  /* ================= RARE ================= */

  // Bothriolepis: a box of armour that rows along on two jointed arms
  {
    const b = { n: 40, t: -96, th: 6, top: 22, bot: 18, fb: 0.2, rr: 0.4, ny: 2 };
    const ARM = '#8e7040';
    // one arm: two armoured segments, jointed at the elbow, rowing
    const arm = (ctx, t, far) => {
      const row = Math.sin(t * 1.6 + (far ? 0.8 : 0)), sx = far ? 52 : 46, sy = far ? 12 : 17;
      const a1 = 2.2 + row * 0.22, l1 = 30, ex = sx + Math.cos(a1) * l1, ey = sy + Math.sin(a1) * l1;
      const a2 = a1 + 0.55 + row * 0.18, l2 = 36, hx = ex + Math.cos(a2) * l2, hy = ey + Math.sin(a2) * l2;
      const seg = (x0, y0, x1, y1, w0, w1, col) => {
        const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
        const path = () => { ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.lineTo(x1 + nx * w1, y1 + ny * w1); ctx.quadraticCurveTo(x1 + Math.cos(a) * w1 * 1.2, y1 + Math.sin(a) * w1 * 1.2, x1 - nx * w1, y1 - ny * w1); ctx.lineTo(x0 - nx * w0, y0 - ny * w0); ctx.closePath(); };
        path(); ctx.fillStyle = col; ctx.fill();
        clipTo(ctx, path, () => { tubercles(ctx, 931 + (far ? 7 : 0), 14, Math.min(x0, x1) - 6, Math.max(x0, x1) + 6, Math.min(y0, y1) - 6, Math.max(y0, y1) + 6, 0.6, 1.2, 'rgba(255,240,210,0.45)', 'rgba(40,26,10,0.3)'); });
        path(); ctx.strokeStyle = 'rgba(40,26,10,0.65)'; ctx.lineWidth = 1.1; ctx.stroke();
        // little spines along its outer edge
        ctx.fillStyle = col;
        for (let k = 0.2; k < 0.95; k += 0.18) { const px = x0 + (x1 - x0) * k - nx * (w0 + (w1 - w0) * k), py = y0 + (y1 - y0) * k - ny * (w0 + (w1 - w0) * k); ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * 2, py - Math.sin(a) * 2); ctx.lineTo(px - nx * 3 + Math.cos(a) * 2, py - ny * 3 + Math.sin(a) * 2); ctx.lineTo(px + Math.cos(a) * 2, py + Math.sin(a) * 2); ctx.fill(); }
      };
      const col = far ? '#7a6038' : ARM;
      seg(sx, sy, ex, ey, 5, 4.4, col);
      seg(ex, ey, hx, hy, 4.2, 2.6, col);
      circle(ctx, ex, ey, 3.6); ctx.fillStyle = far ? '#6a5230' : '#8c6c40'; ctx.fill(); ctx.strokeStyle = 'rgba(40,26,10,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    };
    const box = ctx => {
      ctx.beginPath(); ctx.moveTo(100, 10);
      ctx.bezierCurveTo(100, -6, 90, -20, 72, -24); ctx.quadraticCurveTo(52, -27, 40, -30);
      ctx.bezierCurveTo(20, -36, -4, -34, -22, -26); ctx.quadraticCurveTo(-28, -2, -24, 20);
      ctx.lineTo(70, 22); ctx.quadraticCurveTo(96, 20, 100, 10); ctx.closePath();
    };
    reg('bothriolepis', fish({
      b, body: [[0, '#3c3a32'], [0.4, '#6a685a'], [0.8, '#a8a28a'], [1, '#d0c8ae']], edge: 'rgba(30,26,18,0.55)', sheen: 0.24,
      tail: { shape: 'shark', L: 36, s: 24, fill: [[0, '#403e34'], [0.5, '#6a685a'], [1, '#403e34']], edge: 'rgba(30,26,18,0.5)', sp: 2.2 },
      fins: [{ x0: -50, x1: -70, h: 16, shape: 'round', fill: '#5a584a', edge: 'rgba(30,26,18,0.45)' }, (ctx, t) => arm(ctx, t, true)],
      pat: ctx => spots(ctx, 932, 24, -96, 0, -20, 16, 1, 2.4, 'rgba(30,26,18,0.25)'),
      over: (ctx, t) => {
        shadeFree(ctx, () => box(ctx), [-28, -36, 100, 22], [[0, '#a88a54'], [0.35, '#8a6e3e'], [0.75, '#6a522c'], [1, '#463218']], 'rgba(40,26,10,0.7)', { sheen: 0.32, pattern: () => {
          tubercles(ctx, 933, 120, -24, 100, -34, 20, 0.7, 1.6, 'rgba(255,236,196,0.42)', 'rgba(50,30,10,0.3)');
          // the plates of its armour: head shield, and the trunk's box
          suture(ctx, [[40, -30], [38, -8], [42, 22]], 'rgba(50,30,10,0.6)', 'rgba(255,236,196,0.3)', 1.6);
          suture(ctx, [[8, -34], [6, -10], [10, 22]], 'rgba(50,30,10,0.45)', 'rgba(255,236,196,0.25)', 1.2);
          suture(ctx, [[-22, -4], [10, -6], [40, -4]], 'rgba(50,30,10,0.4)', 'rgba(255,236,196,0.22)', 1.1);
          suture(ctx, [[60, -25], [70, -10], [92, -6]], 'rgba(50,30,10,0.4)', 'rgba(255,236,196,0.22)', 1.1);
          sweep(ctx, t, 40, 0.3, 24);
        } });
        // its eyes sit close together on top of the head, peering up
        circle(ctx, 68, -24, 5); ctx.fillStyle = '#5c4424'; ctx.fill();
      },
      eye: [68, -25, 3.6, '#f0d878', { irisEdge: '#a07a20', pupil: 0.64 }],
      front: [(ctx, t) => arm(ctx, t, false)],
      top: ctx => line(ctx, [100, 12, 94, 16, 86, 16], 'rgba(40,26,10,0.6)', 1.4),
    }), [-142, 102, -36, 74]);
  }

  // Stethacanthus: the anvil shark, a brush of bristles on its back and its brow
  {
    const b = { n: 104, t: -84, th: 9, top: 32, bot: 30, fb: 0.12, rr: 0.38, ny: 6 };
    const fc = '#354050';
    const anvil = (ctx, t) => {
      const w = Math.sin(t * 1.4) * 1.2, e0 = edgeY(b, 18) + 4, e1 = edgeY(b, -24) + 4;
      // the stalk: narrow at the waist, flaring out to carry the cap
      const stalk = () => { ctx.beginPath(); ctx.moveTo(18, e0); ctx.bezierCurveTo(6, -36, 6 + w, -48, 22 + w, -64); ctx.lineTo(-34 + w, -64); ctx.bezierCurveTo(-18 + w, -48, -16, -36, -24, e1); ctx.closePath(); };
      fin(ctx, stalk, lg(ctx, 0, -64, 0, e0, [[0, '#2a3444'], [0.6, '#3a4658'], [1, '#4a586c']]), { edge: 'rgba(14,18,26,0.6)', deco: () => {
        ctx.strokeStyle = 'rgba(160,180,210,0.22)'; ctx.lineWidth = 1;
        for (let k = -4; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(-3 + k * 4, -20); ctx.quadraticCurveTo(-4 + k * 3.4 + w, -46, -6 + k * 6.6 + w, -64); ctx.stroke(); }
      } });
      // the cap: a low dome, and its brush of tooth-like bristles
      const cap = () => { ctx.beginPath(); ctx.moveTo(-38 + w, -62); ctx.bezierCurveTo(-38 + w, -72, -24 + w, -76, -6 + w, -76); ctx.bezierCurveTo(12 + w, -76, 26 + w, -72, 26 + w, -62); ctx.closePath(); };
      cap(); ctx.fillStyle = lg(ctx, 0, -76, 0, -62, [[0, '#6a7a90'], [1, '#2a3444']]); ctx.fill(); ctx.strokeStyle = 'rgba(14,18,26,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
      for (let i = 0; i < 19; i++) {
        const u = i / 18, x = -36 + u * 60 + w, top = -62 - Math.sin(u * Math.PI) * 13.5, h = 4 + Math.sin(u * Math.PI) * 3 + (i % 3) * 1.2, a = -1.4 + u * 0.6;
        ctx.beginPath(); ctx.moveTo(x - 1.5, top + 1); ctx.lineTo(x + Math.cos(a) * h, top + Math.sin(a) * h); ctx.lineTo(x + 1.5, top + 1); ctx.closePath();
        ctx.fillStyle = '#efe6cc'; ctx.fill(); ctx.strokeStyle = 'rgba(60,50,30,0.5)'; ctx.lineWidth = 0.7; ctx.stroke();
      }
    };
    reg('stethacanthus', fish({
      b, body: [[0, '#222a36'], [0.3, '#3e4a5c'], [0.6, '#7a8898'], [1, '#d8dde2']], edge: 'rgba(14,18,26,0.6)', sheen: 0.3,
      tail: { shape: 'shark', L: 52, s: 40, fill: [[0, '#222a36'], [0.5, '#46526a'], [1, '#2e3848']], edge: 'rgba(14,18,26,0.5)', sp: 1.8, amp: 0.06 },
      fins: [
        anvil,
        { x0: -44, x1: -58, h: 14, shape: 'tri', fill: fc },
        { x0: -36, x1: -52, h: 12, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        spots(ctx, 941, 30, -84, 100, -28, 10, 1, 2.2, 'rgba(10,14,22,0.22)');
        for (const x of [68, 63, 58, 53, 48]) line(ctx, [x, 0, x - 2, 9, x, 18], 'rgba(14,18,26,0.55)', 1.4);
        sweep(ctx, t, 44, 0.24);
      },
      front: [{ k: 'pad', x: 48, y: 18, ang: 2.25, len: 36, w: 12, thin: 0.5, fill: fc, edge: 'rgba(14,18,26,0.5)' }],
      eye: [88, -8, 4.6, '#c8d8e8', { irisEdge: '#40506a', pupil: 0.7 }],
      top: (ctx) => {
        // a little patch of the same bristles on its brow
        for (let i = 0; i < 7; i++) { const x = 70 + i * 3, y = edgeY(b, x) + 2; ctx.beginPath(); ctx.moveTo(x - 1.2, y); ctx.lineTo(x + 1.4, y - 4.5); ctx.lineTo(x + 1.6, y); ctx.closePath(); ctx.fillStyle = '#efe6cc'; ctx.fill(); }
        line(ctx, [104, 10, 96, 16, 84, 15], 'rgba(14,18,26,0.7)', 1.8);
      },
    }), [-150, 106, -86, 46]);
  }

  // Hybodus: an old shark with a spike before each fin on its back
  {
    const b = { n: 104, t: -84, th: 10, top: 34, bot: 30, fb: 0.08, rr: 0.38, ny: 6, k: 0.96 };
    const fc = '#5c5040';
    reg('hybodus', fish({
      b, body: [[0, '#3a3226'], [0.3, '#6a5c46'], [0.62, '#ab9b7c'], [1, '#e6dcc6']], edge: 'rgba(26,20,12,0.6)', sheen: 0.28,
      tail: { shape: 'shark', L: 50, s: 38, fill: [[0, '#3a3226'], [0.5, '#64563e'], [1, '#463c2c']], edge: 'rgba(26,20,12,0.5)', sp: 1.7, amp: 0.06 },
      fins: [
        { x0: 26, x1: 2, h: 30, shape: 'tri', fill: fc, edge: 'rgba(26,20,12,0.45)' },
        { x0: -36, x1: -56, h: 24, shape: 'tri', fill: fc, edge: 'rgba(26,20,12,0.45)' },
        { x0: -44, x1: -60, h: 14, shape: 'tri', bottom: true, fill: fc },
        { x0: -14, x1: -30, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        spots(ctx, 951, 40, -84, 100, -30, 14, 1.2, 3, 'rgba(36,28,16,0.26)');
        spots(ctx, 952, 18, -80, 90, -24, 10, 1.2, 2.2, 'rgba(255,240,210,0.3)');
        for (const x of [70, 65, 60, 55, 50]) line(ctx, [x, 2, x - 2, 10, x, 19], 'rgba(26,20,12,0.55)', 1.4);
        sweep(ctx, t, 44, 0.24);
      },
      over: (ctx, t) => {
        // the spines, standing before each fin on its back
        spine(ctx, 26, edgeY(b, 26) + 2, -2.0, 36, 3.2, '#e8dcbe', 'rgba(40,30,16,0.6)', 4);
        spine(ctx, -34, edgeY(b, -34) + 2, -2.05, 30, 2.8, '#e8dcbe', 'rgba(40,30,16,0.6)', 3);
      },
      front: [{ k: 'pad', x: 50, y: 18, ang: 2.3, len: 34, w: 12, thin: 0.5, fill: fc, edge: 'rgba(26,20,12,0.5)' }],
      eye: [86, -8, 5, '#d8c47a', { irisEdge: '#6a5a20', pupil: 0.66 }],
      top: ctx => {
        line(ctx, [104, 12, 96, 18, 82, 17], 'rgba(26,20,12,0.7)', 1.8);
        // a glimpse of its crushing teeth
        ctx.fillStyle = '#f2ead6'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(96 - i * 3, 15.4 - i * 0.2, 1.4, 1, 0, 0, TAU); ctx.fill(); }
      },
    }), [-146, 106, -56, 44]);
  }

  // Eusthenopteron: the lobe-fin, its fins boned like arms, its tail a three-pointed spear
  {
    const b = { n: 100, t: -74, th: 12, top: 30, bot: 28, fb: 0.14, rr: 0.4, ny: 4 };
    const flesh = '#5c6236', fanc = 'rgba(120,124,70,0.88)', edgeC = 'rgba(30,30,10,0.5)';
    reg('eusthenopteron', fish({
      b, body: [[0, '#2e3418'], [0.3, '#5a6232'], [0.62, '#a29c60'], [0.86, '#d8ce9a'], [1, '#ece4c4']], edge: 'rgba(26,28,10,0.6)', sheen: 0.32,
      fins: [
        (ctx, t, sw) => {
          ctx.save(); ctx.translate(b.t + 2, 0); ctx.rotate(swing(sw));
          const tail = () => { ctx.beginPath(); ctx.moveTo(4, -12); ctx.quadraticCurveTo(-20, -30, -42, -28); ctx.quadraticCurveTo(-48, -10, -66, -2); ctx.lineTo(-74, 0); ctx.lineTo(-66, 2); ctx.quadraticCurveTo(-48, 10, -42, 28); ctx.quadraticCurveTo(-20, 30, 4, 12); ctx.closePath(); };
          fin(ctx, tail, lg(ctx, 0, -30, 0, 30, [[0, '#3c4220'], [0.5, '#7a7a46'], [1, '#3c4220']]), { edge: edgeC, deco: () => { ctx.strokeStyle = 'rgba(30,30,10,0.3)'; ctx.lineWidth = 0.9; for (let i = -7; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(0, i * 1.4); ctx.lineTo(-60, i * 6); ctx.stroke(); } } });
          // the middle lobe, scaled to its tip
          ctx.beginPath(); ctx.moveTo(2, -6); ctx.quadraticCurveTo(-40, -4, -72, 0); ctx.quadraticCurveTo(-40, 4, 2, 6); ctx.closePath(); ctx.fillStyle = '#4e5428'; ctx.fill();
          ctx.restore();
        },
        { x0: -22, x1: -36, h: 18, shape: 'round', fill: fanc, edge: edgeC },
        { x0: -46, x1: -60, h: 16, shape: 'round', fill: fanc, edge: edgeC },
        { x0: -44, x1: -60, h: 16, shape: 'round', bottom: true, fill: fanc, edge: edgeC },
        (ctx, t) => lobe(ctx, -6, edgeY(b, -6, true) - 3, 2.3, 26, 7, t, 1.4, flesh, fanc, edgeC),
      ],
      pat: (ctx, t) => {
        // big, rounded, polished scales
        scales(ctx, -74, 92, -30, 26, 9, 'rgba(30,34,10,0.4)', 1, 'rgba(255,250,210,0.28)');
        spots(ctx, 961, 26, -70, 70, -24, 8, 1.2, 2.6, 'rgba(36,40,14,0.3)');
        sweep(ctx, t, 46, 0.3);
      },
      gill: [66, 22, 24, 'rgba(26,28,10,0.5)', 9],
      front: [(ctx, t) => lobe(ctx, 56, 14, 2.5, 30, 8, t, 4.2, flesh, fanc, edgeC)],
      eye: [84, -8, 6.2, '#e8d070', { irisEdge: '#8a6a10' }],
      mouth: [100, 6, 92, 12, 76, 10, 'rgba(26,28,10,0.7)', 1.6],
      top: ctx => { ctx.fillStyle = '#f2ead0'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(96 - i * 3.4, 8.5 + i * 0.4); ctx.lineTo(97 - i * 3.4, 11.5 + i * 0.4); ctx.lineTo(98 - i * 3.4, 8.5 + i * 0.4); ctx.fill(); } },
    }), [-148, 102, -36, 46]);
  }

  // The Ammonite: ribbed, pearly and coiled, with an iridescent fire in its shell
  reg('ammonite', (ctx, t) => {
    const bob = Math.sin(t * 1.2) * 1.5, cx = -12, cy = 4 + bob, R = 64;
    // its arms, reaching from the shell's mouth
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const y0 = cy + 18 + i * 2.6, a = -0.2 + i * 0.07, L = 30 + (i % 3) * 7, ph = i * 0.9;
      const x1 = 58 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L + Math.sin(t * 2 + ph) * 4;
      ctx.strokeStyle = i % 2 ? 'rgba(214,150,130,0.95)' : 'rgba(190,120,104,0.95)'; ctx.lineWidth = 2.8 - (i % 3) * 0.5;
      ctx.beginPath(); ctx.moveTo(50, y0); ctx.quadraticCurveTo(50 + Math.cos(a) * L * 0.6, y0 + Math.sin(a) * L * 0.6 - Math.sin(t * 2 + ph) * 3, x1, y1); ctx.stroke();
    }
    const shell = () => circle(ctx, cx, cy, R);
    // a spiral: the edge of each inner whorl
    const whorl = (k0, k1, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (let k = k0; k <= k1; k += 0.05) { const r = R * Math.exp(-0.2 * k), a = -k; ctx[k === k0 ? 'moveTo' : 'lineTo'](cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98); } ctx.stroke(); };
    shadeFree(ctx, shell, [cx - R, cy - R, cx + R, cy + R], [[0, '#f2dcb4'], [0.5, '#d9ae78'], [1, '#9a6a3e']], 'rgba(90,56,26,0.65)', { sheen: 0.36, pattern: () => {
      // rust bands across the outer whorl, like the stripes on a nautilus
      ctx.fillStyle = 'rgba(150,70,30,0.32)';
      for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.46, r1 = R, r0 = R * Math.exp(-0.2 * TAU); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.quadraticCurveTo(cx + Math.cos(a + 0.2) * (r0 + r1) / 2, cy + Math.sin(a + 0.2) * (r0 + r1) / 2, cx + Math.cos(a + 0.06) * r1, cy + Math.sin(a + 0.06) * r1); ctx.lineTo(cx + Math.cos(a + 0.2) * r1, cy + Math.sin(a + 0.2) * r1); ctx.quadraticCurveTo(cx + Math.cos(a + 0.34) * (r0 + r1) / 2, cy + Math.sin(a + 0.34) * (r0 + r1) / 2, cx + Math.cos(a + 0.12) * r0, cy + Math.sin(a + 0.12) * r0); ctx.closePath(); ctx.fill(); }
      // the ribs: curving outward, finer and closer on the inner whorls
      for (let w = 0; w < 4; w++) {
        const r0 = R * Math.exp(-0.2 * TAU * (w + 1)), r1 = R * Math.exp(-0.2 * TAU * w), n = 34 - w * 5;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          ctx.strokeStyle = 'rgba(110,70,40,0.5)'; ctx.lineWidth = 2.2 - w * 0.4;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.quadraticCurveTo(cx + Math.cos(a + 0.12) * (r0 + r1) / 2, cy + Math.sin(a + 0.12) * (r0 + r1) / 2, cx + Math.cos(a - 0.04) * r1, cy + Math.sin(a - 0.04) * r1); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,250,240,0.35)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a + 0.03) * r0, cy + Math.sin(a + 0.03) * r0); ctx.lineTo(cx + Math.cos(a - 0.01) * r1, cy + Math.sin(a - 0.01) * r1); ctx.stroke();
        }
      }
      for (let w = 1; w < 5; w++) whorl(TAU * w, TAU * w + TAU, 'rgba(90,56,26,0.55)', 1.6);
      // ammolite: fire and green and blue playing across the pearl as it turns
      if (!P.plain) {
        ctx.save(); ctx.globalAlpha = 0.34; ctx.globalCompositeOperation = 'soft-light';
        const sx = Math.sin(t * 0.7) * 30;
        ctx.fillStyle = lg(ctx, cx - R + sx, cy - R, cx + R + sx, cy + R, [[0, 'rgba(255,60,40,0.55)'], [0.3, 'rgba(255,200,40,0.5)'], [0.55, 'rgba(60,220,120,0.5)'], [0.8, 'rgba(40,120,255,0.5)'], [1, 'rgba(180,60,255,0.45)']]);
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.globalAlpha = 0.2; ctx.globalCompositeOperation = 'source-over'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.ellipse(cx - 22, cy - 36, 26, 9, -0.55, 0, TAU); ctx.fill();
      sweep(ctx, t, 40, 0.3, 26);
    } });
    // its body at the shell's mouth: a soft hood, and a large dark eye
    const hood = () => { ctx.beginPath(); ctx.moveTo(30, cy - 8); ctx.bezierCurveTo(50, cy - 14, 64, cy + 2, 62, cy + 20); ctx.lineTo(44, cy + 26); ctx.bezierCurveTo(36, cy + 14, 30, cy + 4, 30, cy - 8); ctx.closePath(); };
    shadeFree(ctx, hood, [30, cy - 14, 64, cy + 26], [[0, '#a85a48'], [1, '#e0947a']], 'rgba(70,30,20,0.6)', { pattern: () => spots(ctx, 971, 14, 30, 62, cy - 12, cy + 24, 1, 2.4, 'rgba(255,230,210,0.7)') });
    eye(ctx, 50, cy + 6, 5.4, '#e8c060', { irisEdge: '#7a4a10', pupil: 0.7 });
    twinkle(ctx, t, [[-40, -44, 0], [10, 54, 2], [-64, 36, 4]], '#fff4e0');
  }, [-78, 104, -64, 82]);

  /* ================= EPIC ================= */

  // Helicoprion: the buzzsaw shark, its lower teeth a spiral like a circular saw
  {
    const b = { n: 110, t: -88, th: 9, top: 30, bot: 30, fb: 0.1, rr: 0.36, ny: 4, k: 0.95 };
    const fc = '#22404e';
    reg('helicoprion', fish({
      b, body: [[0, '#132631'], [0.3, '#24485a'], [0.58, '#5e8c96'], [0.8, '#b8d2d0'], [1, '#e6f0ee']], edge: 'rgba(8,18,24,0.6)', sheen: 0.36,
      tail: { shape: 'lunate', L: 52, s: 44, fill: [[0, '#163040'], [0.5, '#2e5868'], [1, '#163040']], edge: 'rgba(8,18,24,0.5)', sp: 1.8, amp: 0.06 },
      fins: [
        { x0: 18, x1: -8, h: 28, shape: 'sickle', fill: fc, edge: 'rgba(8,18,24,0.45)' },
        { x0: -46, x1: -58, h: 12, shape: 'tri', fill: fc },
        { x0: -40, x1: -54, h: 12, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        // pale freckles over a darker saddle, and a faint stripe
        spots(ctx, 981, 46, -86, 96, -28, 4, 1, 2.4, 'rgba(200,236,240,0.42)');
        stripe(ctx, [[-86, 4], [0, 2], [90, 6]], 2.4, 'rgba(10,24,30,0.3)');
        for (const x of [70, 65, 60, 55, 50]) line(ctx, [x, 0, x - 2, 9, x, 17], 'rgba(8,18,24,0.55)', 1.4);
        sweep(ctx, t, 50, 0.32);
      },
      front: [{ k: 'pad', x: 50, y: 18, ang: 2.3, len: 36, w: 12, thin: 0.5, fill: fc, edge: 'rgba(8,18,24,0.5)' }],
      eye: [92, -8, 4.8, '#9ae0e8', { irisEdge: '#1a5a66', pupil: 0.68 }],
      top: (ctx, t) => {
        // the jaw: a chin swollen round the whorl, its teeth spiralling in, biggest at the edge
        const cx = 92, cy = 24, R = 15;
        const chin = () => { ctx.beginPath(); ctx.moveTo(110, 10); ctx.quadraticCurveTo(112, 30, 96, 38); ctx.quadraticCurveTo(80, 40, 72, 28); ctx.lineTo(74, 18); ctx.closePath(); };
        shadeFree(ctx, chin, [72, 10, 112, 40], [[0, '#9cbcbe'], [1, '#e2eeec']], 'rgba(8,18,24,0.6)', { sheen: 0.3 });
        ctx.strokeStyle = 'rgba(30,40,40,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let k = 0; k <= 30; k += 0.25) { const a = -0.4 - k * 0.42, r = R * Math.exp(-0.05 * k) - 1.5; ctx[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
        ctx.stroke();
        for (let k = 0; k < 30; k++) {
          const a = -0.4 - k * 0.42, r = R * Math.exp(-0.05 * k), s = 3.4 * Math.exp(-0.05 * k);
          const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r, ox = Math.cos(a), oy = Math.sin(a);
          ctx.beginPath(); ctx.moveTo(px - oy * s * 0.6, py + ox * s * 0.6); ctx.lineTo(px + ox * s * 1.3, py + oy * s * 1.3); ctx.lineTo(px + oy * s * 0.6, py - ox * s * 0.6); ctx.closePath();
          ctx.fillStyle = '#f6f0e0'; ctx.fill(); ctx.strokeStyle = 'rgba(60,50,30,0.6)'; ctx.lineWidth = 0.7; ctx.stroke();
        }
        circle(ctx, cx, cy, 2.4); ctx.fillStyle = 'rgba(60,50,30,0.6)'; ctx.fill();
        line(ctx, [110, 9, 100, 12, 86, 12], 'rgba(8,18,24,0.7)', 1.6);
        twinkle(ctx, t, [[60, -40, 0], [-40, -30, 2.2], [20, 46, 4]], '#e0fbff');
      },
    }), [-142, 112, -50, 52]);
  }

  // Tiktaalik: half fish, half something new: a flat head that turns, and fins with wrists
  {
    const b = { n: 110, t: -84, th: 9, top: 28, bot: 24, fb: 0.03, rr: 0.44, ny: 8, k: 0.7 };
    const flesh = '#55603a', fanc = 'rgba(122,130,80,0.9)', edgeC = 'rgba(26,30,12,0.55)';
    reg('tiktaalik', fish({
      b, body: [[0, '#28301a'], [0.35, '#55603a'], [0.66, '#8e9460'], [0.88, '#cfc898'], [1, '#e6dfbe']], edge: 'rgba(22,26,10,0.6)', sheen: 0.3,
      tail: { shape: 'spade', L: 34, s: 22, fill: [[0, 'rgba(70,78,44,0.92)'], [0.5, 'rgba(120,128,80,0.92)'], [1, 'rgba(70,78,44,0.92)']], rays: 'rgba(26,30,12,0.3)', edge: edgeC, sp: 1.6, amp: 0.1 },
      fins: [
        // a low fringe along the tail, above and below
        { k: 'wave', x0: -40, x1: -86, h: 14, fill: fanc, rays: 'rgba(26,30,12,0.3)', edge: edgeC, speed: 2.4, ripple: 0.15 },
        { k: 'wave', x0: -44, x1: -86, h: 12, bottom: true, fill: fanc, rays: 'rgba(26,30,12,0.3)', edge: edgeC, speed: 2.4, ripple: 0.15 },
        (ctx, t) => lobe(ctx, -30, edgeY(b, -30, true) - 2, 2.35, 24, 6, t, 1.8, flesh, fanc, edgeC),
      ],
      pat: (ctx, t) => {
        // diamond scales, mottled in olive and bark-brown
        scales(ctx, -84, 100, -24, 22, 6.5, 'rgba(26,30,12,0.35)', 0.8, 'rgba(255,250,210,0.2)');
        spots(ctx, 991, 40, -80, 100, -22, 10, 2, 5, 'rgba(30,34,14,0.32)');
        spots(ctx, 992, 22, -80, 100, -20, 6, 1, 2, 'rgba(240,230,170,0.35)');
        sweep(ctx, t, 40, 0.26);
      },
      over: () => {},
      gill: [62, 16, 18, 'rgba(22,26,10,0.45)', 7],
      // the strong front fin: a shoulder, an elbow, a wrist, and a fan of rays for a hand
      front: [(ctx, t) => {
        const push = Math.sin(t * 1.3), sx = 52, sy = 16, a1 = 2.05 + push * 0.16, l1 = 17, ex = sx + Math.cos(a1) * l1, ey = sy + Math.sin(a1) * l1, a2 = a1 - 1.25 - push * 0.14;
        lobe(ctx, ex, ey, a2, 28, 7, 0, 0, flesh, fanc, edgeC);
        limb(ctx, sx, sy, ex, ey, 8, 6, flesh, edgeC, 995);
      }],
      eye: [78, -13, 5, '#e0c860', { irisEdge: '#7a5a10', pupil: 0.66 }],
      top: ctx => {
        // its brow rises over the eye, on the top of the head
        ctx.strokeStyle = 'rgba(22,26,10,0.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(78, -13, 7, -2.8, -0.4); ctx.stroke();
        line(ctx, [110, 9, 98, 13, 70, 12], 'rgba(22,26,10,0.75)', 1.6);
        ctx.fillStyle = '#efe6c8'; for (let i = 0; i < 9; i++) { const x = 106 - i * 4; ctx.beginPath(); ctx.moveTo(x - 1, 10.6 + i * 0.12); ctx.lineTo(x, 13.4 + i * 0.12); ctx.lineTo(x + 1, 10.6 + i * 0.12); ctx.fill(); }
      },
    }), [-118, 112, -28, 56]);
  }

  // Anomalocaris, seen from above: flaps rippling down both sides, two spiny arms and eyes on stalks
  reg('anomalocaris', (ctx, t) => {
    const N = 11, x0 = 58, x1 = -54, hw = x => 15 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (x - x1 + 14) / (x0 - x1 + 22)))), 0.6) + 3;
    const BODY = '#b24a30', FLAP = 'rgba(232,138,100,0.82)', EDGE = 'rgba(70,20,10,0.6)';
    // the flaps: one pair to a segment, each beating a little after the one before, like a wave
    for (const side of [-1, 1]) {
      for (let i = N - 1; i >= 0; i--) {
        const x = x0 - (i + 0.5) * ((x0 - x1) / N), len = 30 - i * 1.3, w = 9 - i * 0.25;
        const beat = Math.sin(t * 3.2 - i * 0.7 + (side > 0 ? 0 : 0.35)), a = side * (1.75 + beat * 0.22) + Math.PI * 0, root = [x, side * (hw(x) - 2)];
        const ca = Math.cos(a), sa = Math.sin(a);
        const tip = [root[0] + ca * len, root[1] + sa * len];
        const build = () => { ctx.beginPath(); ctx.moveTo(root[0] + w * 0.8, root[1]); ctx.quadraticCurveTo(root[0] + ca * len * 0.7 + w, root[1] + sa * len * 0.7, tip[0], tip[1]); ctx.quadraticCurveTo(root[0] + ca * len * 0.6 - w * 1.1, root[1] + sa * len * 0.6, root[0] - w * 0.8, root[1]); ctx.closePath(); };
        fin(ctx, build, FLAP, { edge: EDGE, ew: 1, deco: () => { ctx.strokeStyle = 'rgba(120,40,20,0.35)'; ctx.lineWidth = 0.8; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(root[0] + k * 2, root[1]); ctx.lineTo(tip[0] + k * 3, tip[1]); ctx.stroke(); } } });
      }
    }
    // the tail fan: three pairs of blades, spread like a V
    ctx.save(); ctx.translate(x1 - 4, 0); ctx.rotate(Math.sin(t * 1.6) * 0.06);
    for (const [a, len] of [[0.55, 40], [0.38, 46], [0.2, 50]]) for (const s of [-1, 1]) {
      const ca = Math.cos(Math.PI - s * a), sa = Math.sin(Math.PI - s * a);
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(0, s * 3); ctx.quadraticCurveTo(ca * len * 0.5 - sa * 6, sa * len * 0.5 + ca * 6, ca * len, sa * len); ctx.quadraticCurveTo(ca * len * 0.5 + sa * 5, sa * len * 0.5 - ca * 5, 0, -s * 1); ctx.closePath(); }, '#c85a3c', { edge: EDGE, ew: 1 });
    }
    ctx.restore();
    // the body: segment after segment, tapering to the tail
    const body = () => { ctx.beginPath(); ctx.moveTo(x0 + 22, 0); for (let i = 0; i <= 24; i++) { const x = x0 + 22 - i * ((x0 + 22 - x1 + 6) / 24); ctx.lineTo(x, -hw(x)); } for (let i = 24; i >= 0; i--) { const x = x0 + 22 - i * ((x0 + 22 - x1 + 6) / 24); ctx.lineTo(x, hw(x)); } ctx.closePath(); };
    shadeFree(ctx, body, [x1 - 6, -18, x0 + 22, 18], [[0, '#7a2a1a'], [0.45, BODY], [1, '#7a2a1a']], 'rgba(60,16,8,0.7)', { sheen: 0.4, pattern: () => {
      for (let i = 1; i < N; i++) { const x = x0 - i * ((x0 - x1) / N); ctx.strokeStyle = 'rgba(60,16,8,0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 2, -20); ctx.quadraticCurveTo(x - 3, 0, x + 2, 20); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,200,160,0.35)'; ctx.fillRect(x1, -3, x0 - x1 + 20, 3);
      spots(ctx, 1001, 20, x1, x0, -12, 12, 1, 2, 'rgba(70,20,10,0.4)');
      sweep(ctx, t, 44, 0.3);
    } });
    // the head: its eyes out on short stalks to either side
    for (const sd of [-1, 1]) {
      ctx.strokeStyle = '#8a3a24'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(64, sd * 8); ctx.quadraticCurveTo(67, sd * 15, 66, sd * 20); ctx.stroke();
      circle(ctx, 66, sd * 22.5, 5.6); ctx.fillStyle = '#1a1210'; ctx.fill(); ctx.strokeStyle = 'rgba(120,50,30,0.8)'; ctx.lineWidth = 1; ctx.stroke();
      circle(ctx, 64.4, sd * 22.5 - 2, 1.7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    }
    // the two great arms, reaching forward from under the head and curling in, spined along their inner edge
    for (const sd of [-1, 1]) {
      const wv = Math.sin(t * 1.5 + sd) * 1.4, C = [98, sd * 7];
      const pts = [[74, 5], [84, 11], [95, 15], [104, 14], [109, 9], [108, 3], [104, -0.5], [99, -1]].map(([x, y], k) => [x + (k > 2 ? wv * 0.4 : 0), sd * (y + (k / 7) * wv)]);
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1], w = 4.6 - k * 0.45;
        ctx.strokeStyle = 'rgba(60,16,8,0.75)'; ctx.lineWidth = w * 2 + 1.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = k % 2 ? '#d0704a' : '#b85a3a'; ctx.lineWidth = w * 2; ctx.stroke();
        // a pair of spines from each segment, pointing in toward the curl
        const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = C[0] - mx, dy = C[1] - my, n = Math.hypot(dx, dy) || 1;
        ctx.strokeStyle = '#f4dcc4'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + (dx / n) * (w + 4.5), my + (dy / n) * (w + 4.5)); ctx.stroke();
      }
    }
    twinkle(ctx, t, [[20, -44, 0], [-40, 40, 2], [90, 36, 4]], '#ffe8d8');
  }, [-110, 114, -52, 46]);

  // Xiphactinus: the bulldog fish, its underbite full of fangs
  {
    const b = { n: 104, t: -82, th: 10, top: 38, bot: 34, fb: 0.08, rr: 0.38, ny: 12, k: 0.94 };
    const fc = 'rgba(70,100,128,0.92)';
    reg('xiphactinus', fish({
      b, body: [[0, '#16283a'], [0.28, '#3a5a78'], [0.52, '#a6bccc'], [0.75, '#e4ecf0'], [1, '#f8fbfc']], edge: 'rgba(10,20,32,0.55)', sheen: 0.44,
      tail: { shape: 'lunate', L: 56, s: 48, fill: [[0, '#1c3448'], [0.5, '#4a6e8c'], [1, '#1c3448']], rays: 'rgba(10,20,32,0.25)', edge: 'rgba(10,20,32,0.5)', sp: 2, amp: 0.06 },
      fins: [
        { x0: -22, x1: -44, h: 26, shape: 'tri', fill: fc, edge: 'rgba(10,20,32,0.45)' },
        { x0: -42, x1: -62, h: 18, shape: 'back', bottom: true, fill: fc },
        { x0: 10, x1: -6, h: 16, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        scales(ctx, -82, 96, -36, 30, 6.5, 'rgba(20,40,60,0.2)', 0.7, 'rgba(255,255,255,0.3)');
        lateral(ctx, b, 'rgba(20,40,60,0.35)', 1.2, -2);
        sweep(ctx, t, 60, 0.5);
      },
      gill: [62, 30, 30, 'rgba(10,20,32,0.5)', 11],
      // its long, sickle pectoral fin, swept back
      front: [{ k: 'pad', x: 54, y: 20, ang: 2.75, len: 52, w: 10, thin: 0.3, fill: fc, edge: 'rgba(10,20,32,0.5)', rays: 'rgba(10,20,32,0.25)' }],
      eye: [80, -6, 7.6, '#e8eef2', { irisEdge: '#6a8aa0', pupil: 0.62 }],
      top: (ctx, t) => {
        // the underbite: the lower jaw juts past the upper, fangs standing up from it
        const jaw = () => { ctx.beginPath(); ctx.moveTo(112, 4); ctx.quadraticCurveTo(106, 22, 82, 26); ctx.lineTo(74, 18); ctx.quadraticCurveTo(96, 16, 104, 10); ctx.closePath(); };
        shadeFree(ctx, jaw, [74, 4, 112, 26], [[0, '#c8d6e0'], [1, '#f4f8fa']], 'rgba(10,20,32,0.6)', { sheen: 0.3 });
        ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.moveTo(104, 9); ctx.quadraticCurveTo(92, 16, 76, 17); ctx.quadraticCurveTo(90, 12, 102, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fbf6e8'; ctx.strokeStyle = 'rgba(60,50,30,0.6)'; ctx.lineWidth = 0.7;
        for (const [x, y, h] of [[108, 6, 9], [101, 11, 7], [94, 14, 6], [87, 16, 5], [81, 17, 4]]) { ctx.beginPath(); ctx.moveTo(x - 1.6, y + 2); ctx.lineTo(x + 0.8, y - h + 2); ctx.lineTo(x + 1.6, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        for (const [x, y, h] of [[99, 7, 5], [92, 10, 4], [85, 12, 3.5]]) { ctx.beginPath(); ctx.moveTo(x - 1.2, y - 1); ctx.lineTo(x, y + h - 1); ctx.lineTo(x + 1.2, y - 1); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        twinkle(ctx, t, [[40, -42, 0], [-50, -30, 2.4], [0, 40, 4.2]], '#f0f8ff');
      },
    }), [-142, 114, -54, 52]);
  }

  /* ================= LEGENDARY ================= */

  // Dunkleosteus: an armoured titan whose jaws are blades of bone
  {
    const b = { n: 104, t: -86, th: 10, top: 42, bot: 36, fb: 0.14, rr: 0.36, ny: 8, k: 0.96 };
    const fc = '#2a2e38';
    const helm = ctx => {
      ctx.beginPath(); ctx.moveTo(108, 2);
      ctx.bezierCurveTo(106, -22, 86, -40, 52, -44); ctx.quadraticCurveTo(26, -46, 10, -40);
      ctx.quadraticCurveTo(0, -10, 6, 34); ctx.quadraticCurveTo(50, 40, 84, 30); ctx.quadraticCurveTo(100, 22, 108, 2); ctx.closePath();
    };
    reg('dunkleosteus', fish({
      b, body: [[0, '#181b24'], [0.3, '#2c3240'], [0.6, '#5a6272'], [0.85, '#a8acb2'], [1, '#d8d8d4']], edge: 'rgba(8,10,16,0.6)', sheen: 0.3,
      tail: { shape: 'shark', L: 58, s: 44, fill: [[0, '#181b24'], [0.5, '#3a4252'], [1, '#22262e']], edge: 'rgba(8,10,16,0.5)', sp: 1.5, amp: 0.05 },
      fins: [
        { x0: -6, x1: -30, h: 34, shape: 'tri', fill: fc, edge: 'rgba(8,10,16,0.45)' },
        { x0: -50, x1: -64, h: 16, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        spots(ctx, 1011, 30, -86, 10, -30, 20, 1.2, 3, 'rgba(8,10,16,0.25)');
        sweep(ctx, t, 40, 0.24);
      },
      over: (ctx, t) => {
        shadeFree(ctx, () => helm(ctx), [0, -46, 108, 36], [[0, '#8a7660'], [0.35, '#6a5a48'], [0.7, '#4a4034'], [1, '#2a241c']], 'rgba(14,10,6,0.75)', { sheen: 0.5, pattern: () => {
          tubercles(ctx, 1012, 110, 4, 106, -44, 32, 0.6, 1.4, 'rgba(255,236,200,0.32)', 'rgba(20,14,8,0.3)');
          // the plates: the great cheek, the skull roof, the plates over the shoulder
          suture(ctx, [[54, -42], [50, -18], [58, 6], [74, 20]], 'rgba(16,10,6,0.7)', 'rgba(255,236,200,0.3)', 1.8);
          suture(ctx, [[28, -44], [26, -14], [30, 32]], 'rgba(16,10,6,0.6)', 'rgba(255,236,200,0.25)', 1.6);
          suture(ctx, [[6, -6], [28, -12], [52, -18]], 'rgba(16,10,6,0.5)', 'rgba(255,236,200,0.22)', 1.3);
          suture(ctx, [[60, 4], [84, -6], [104, -4]], 'rgba(16,10,6,0.45)', 'rgba(255,236,200,0.2)', 1.2);
          // a metal-dark gleam over the dome of the head
          ctx.fillStyle = rg(ctx, 70, -30, 0, 70, -30, 40, [[0, 'rgba(255,240,210,0.3)'], [1, 'rgba(255,240,210,0)']]); ctx.fillRect(20, -50, 100, 60);
          sweep(ctx, t, 36, 0.36, 22);
        } });
        // the ring of bone round its eye
        circle(ctx, 80, -16, 10); ctx.fillStyle = '#3a3026'; ctx.fill(); ctx.strokeStyle = 'rgba(255,236,200,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
        padFin(ctx, { x: 10, y: 26, ang: 2.4, len: 34, w: 11, thin: 0.5, fill: fc, edge: 'rgba(8,10,16,0.5)' });
      },
      eye: [80, -16, 6.2, '#f0b040', { irisEdge: '#8a3a00', pupil: 0.58, ring: 'rgba(255,170,60,0.45)' }],
      top: (ctx, t) => {
        // the jaws, a little open: bony blades meeting in fangs at the front
        const gape = 3 + Math.max(0, Math.sin(t * 0.8)) * 4;
        ctx.fillStyle = '#120a08'; ctx.beginPath(); ctx.moveTo(108, 4); ctx.quadraticCurveTo(94, 10 + gape * 0.5, 70, 12 + gape * 0.3); ctx.quadraticCurveTo(92, 14 + gape, 106, 10 + gape); ctx.closePath(); ctx.fill();
        const upper = () => { ctx.beginPath(); ctx.moveTo(110, 1); ctx.lineTo(114, 12); ctx.lineTo(106, 6); ctx.quadraticCurveTo(90, 10, 72, 11); ctx.quadraticCurveTo(90, 4, 110, 1); ctx.closePath(); };
        upper(); ctx.fillStyle = lg(ctx, 0, 0, 0, 12, [[0, '#e8dcc0'], [1, '#a89878']]); ctx.fill(); ctx.strokeStyle = 'rgba(30,20,10,0.6)'; ctx.lineWidth = 1; ctx.stroke();
        const lower = () => { ctx.beginPath(); ctx.moveTo(108, 10 + gape); ctx.lineTo(113, 1 + gape); ctx.lineTo(112, 12 + gape); ctx.quadraticCurveTo(98, 22 + gape * 0.6, 74, 16 + gape * 0.3); ctx.quadraticCurveTo(94, 15 + gape * 0.8, 108, 10 + gape); ctx.closePath(); };
        lower(); ctx.fillStyle = lg(ctx, 0, 6, 0, 22, [[0, '#f0e6cc'], [1, '#a89878']]); ctx.fill(); ctx.strokeStyle = 'rgba(30,20,10,0.6)'; ctx.lineWidth = 1; ctx.stroke();
        twinkle(ctx, t, [[60, -56, 0], [-40, -40, 2.2], [20, 50, 4], [-90, 20, 5]], '#fff0d0');
        motes(ctx, t, 14, -110, 110, -60, 60, '255,190,120', 1013);
      },
    }), [-158, 114, -64, 58]);
  }

  // The Ichthyosaur: a reptile shaped like a dolphin, with eyes as big as dinner plates
  {
    const topP = [[134, -1], [114, -6], [96, -11], [80, -20], [56, -30], [24, -34], [-10, -31], [-40, -24], [-66, -14], [-84, -7], [-96, -5]];
    const botP = [[-96, 5], [-84, 7], [-66, 12], [-40, 22], [-10, 30], [24, 30], [56, 24], [80, 14], [96, 8], [114, 4], [134, 2]];
    reg('ichthyosaur', (ctx, t) => {
      const beat = Math.sin(t * 2.2) * 7, bend = x => (x < -20 ? beat * Math.pow((-x - 20) / 76, 2) : 0);
      const T = topP.map(([x, y]) => [x, y + bend(x)]), B = botP.map(([x, y]) => [x, y + bend(x)]);
      const body = () => { ctx.beginPath(); through(ctx, T.concat(B), true); ctx.closePath(); };
      // the far flippers, then the crescent tail (its spine bends down into the lower lobe)
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(52, 22); ctx.quadraticCurveTo(46, 40, 30, 46); ctx.quadraticCurveTo(38, 32, 40, 22); ctx.closePath(); }, '#2e4458');
      ctx.save(); ctx.translate(-94, bend(-94)); ctx.rotate(swing(Math.cos(t * 2.2) * 0.12));
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(4, -4); ctx.bezierCurveTo(-12, -14, -26, -34, -30, -48); ctx.quadraticCurveTo(-34, -24, -22, 0); ctx.quadraticCurveTo(-34, 24, -34, 50); ctx.bezierCurveTo(-24, 34, -10, 16, 4, 4); ctx.closePath(); }, lg(ctx, 0, -48, 0, 50, [[0, '#1e3044'], [0.5, '#3a5670'], [1, '#2a4258']]), { edge: 'rgba(10,18,28,0.55)' });
      ctx.restore();
      // the dorsal fin
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(10, -32); ctx.quadraticCurveTo(-4, -54, -22, -58); ctx.quadraticCurveTo(-18, -40, -28, -28); ctx.closePath(); }, '#2a3e54', { edge: 'rgba(10,18,28,0.5)' });
      shadeFree(ctx, body, [-96, -34, 134, 30], [[0, '#1c2c3e'], [0.35, '#3a5670'], [0.6, '#8aa6b8'], [1, '#eef2f2']], 'rgba(10,18,28,0.6)', { sheen: 0.4, belly: 0.06, pattern: () => {
        // dappled darker along the back
        const rnd = seeded(1021);
        for (let i = 0; i < 70; i++) { const x = -90 + rnd() * 200, y0 = -32 + rnd() * 30, y = y0 + bend(x); ctx.fillStyle = `rgba(14,24,36,${0.18 + 0.3 * (1 - (y0 + 32) / 30)})`; ctx.beginPath(); ctx.ellipse(x, y, 2 + rnd() * 3, 1.4 + rnd() * 2, rnd() * 3, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
        ctx.beginPath(); through(ctx, [[110, -6], [70, -24], [20, -32], [-30, -26 + bend(-30)]], true); ctx.stroke();
        sweep(ctx, t, 46, 0.32, 30);
      } });
      // the near flippers: big at the front, small at the back
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(58, 20); ctx.bezierCurveTo(60, 36, 50, 52, 30, 58); ctx.bezierCurveTo(36, 46, 44, 32, 44, 22); ctx.closePath(); }, '#3a5670', { edge: 'rgba(10,18,28,0.55)' });
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(-36, 20); ctx.bezierCurveTo(-36, 30, -44, 38, -56, 40); ctx.bezierCurveTo(-52, 32, -48, 26, -48, 18); ctx.closePath(); }, '#3a5670', { edge: 'rgba(10,18,28,0.55)' });
      // the long, narrow jaws, lined with little teeth
      line(ctx, [133, 1, 112, 3, 92, 4], 'rgba(10,18,28,0.7)', 1.5);
      ctx.fillStyle = '#f4efe2'; for (let i = 0; i < 9; i++) { const x = 128 - i * 4.2; ctx.beginPath(); ctx.moveTo(x - 0.9, 0.6 + i * 0.2); ctx.lineTo(x, 3.2 + i * 0.2); ctx.lineTo(x + 0.9, 0.6 + i * 0.2); ctx.fill(); }
      // the enormous eye in its ring of bony plates
      circle(ctx, 80, -10, 12.5); ctx.fillStyle = '#2a3a4c'; ctx.fill();
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; ctx.fillStyle = k % 2 ? '#c8c0aa' : '#a8a08a'; ctx.beginPath(); ctx.arc(80, -10, 12, a, a + TAU / 14 - 0.05); ctx.arc(80, -10, 8.6, a + TAU / 14 - 0.05, a, true); ctx.closePath(); ctx.fill(); }
      eye(ctx, 80, -10, 8, '#e8c860', { irisEdge: '#6a4a10', pupil: 0.6 });
      twinkle(ctx, t, [[120, -30, 0], [-20, -50, 2.4], [60, 50, 4], [-80, 30, 5]], '#e8f4ff');
      motes(ctx, t, 14, -100, 134, -60, 60, '220,240,255', 1022);
    }, [-136, 138, -60, 60]);
  }

  // The Plesiosaur: four great flippers, a little smiling head, and a neck as long as a rowing boat
  reg('plesiosaur', (ctx, t) => {
    const st = Math.sin(t * 1.5), neckSw = Math.sin(t * 1.1) * 3;
    const BODY = [[0, '#1a302e'], [0.35, '#2e5650'], [0.65, '#7ea494'], [1, '#e6ecdc']], EDGE = 'rgba(10,22,20,0.6)';
    const flipper = (x, y, a, len, w, col, far) => {
      const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(x + nx * w * 0.6, y + ny * w * 0.6); ctx.bezierCurveTo(x + ca * len * 0.4 + nx * w, y + sa * len * 0.4 + ny * w, x + ca * len * 0.85 + nx * w * 0.4, y + sa * len * 0.85 + ny * w * 0.4, x + ca * len, y + sa * len); ctx.bezierCurveTo(x + ca * len * 0.7 - nx * w * 0.5, y + sa * len * 0.7 - ny * w * 0.5, x + ca * len * 0.3 - nx * w * 0.6, y + sa * len * 0.3 - ny * w * 0.6, x - nx * w * 0.6, y - ny * w * 0.6); ctx.closePath(); }, col, { edge: EDGE, deco: far ? undefined : () => spots(ctx, 1031, 10, x - 40, x + 40, y - 10, y + 50, 1, 2.2, 'rgba(230,240,220,0.5)') });
    };
    // far flippers
    flipper(16, 4, 2.1 + st * 0.3, 56, 13, '#1e3a38', true);
    flipper(-50, 6, 2.3 - st * 0.25, 46, 11, '#1e3a38', true);
    // the tail, short and tapering
    const tail = ribbon(ctx, -62, 2, Math.PI + 0.06, 50, s => 14 * Math.pow(1 - s, 0.8) + 1, t, { freq: 1.5, k: 2.6, amp: 5 });
    ctx.fillStyle = '#2a4c48'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.2; ctx.stroke();
    // the neck, swaying gently, rising to the little head
    const neck = [];
    for (let i = 0; i <= 14; i++) { const u = i / 14; neck.push([18 + u * 118, -6 - Math.sin(u * 2.2) * 26 + Math.sin(u * 3 + t * 1.1) * neckSw * u]); }
    const nw = u => 15 * (1 - u) + 6.5 * u;
    const nL = neck.map(([x, y], i) => [x, y - nw(i / 14)]), nR = neck.map(([x, y], i) => [x, y + nw(i / 14)]);
    const neckPath = () => { ctx.beginPath(); through(ctx, nL, true); through(ctx, nR.slice().reverse(), false); ctx.closePath(); };
    shadeFree(ctx, neckPath, [18, -50, 136, 20], BODY, EDGE, { sheen: 0.32, pattern: () => { spots(ctx, 1032, 26, 18, 136, -50, 10, 1, 2.6, 'rgba(10,22,20,0.3)'); ctx.strokeStyle = 'rgba(230,240,220,0.12)'; ctx.lineWidth = 1; for (let i = 3; i < 14; i += 2) { const [x, y] = neck[i]; ctx.beginPath(); ctx.moveTo(x - 2, y - nw(i / 14) + 2); ctx.quadraticCurveTo(x + 2, y, x - 2, y + nw(i / 14) - 2); ctx.stroke(); } } });
    // the body: broad and flat, like a great turtle with no shell
    const body = () => { ctx.beginPath(); ctx.moveTo(30, -4); ctx.bezierCurveTo(26, -26, -10, -32, -40, -26); ctx.bezierCurveTo(-60, -22, -70, -8, -66, 4); ctx.bezierCurveTo(-60, 20, -30, 28, 0, 24); ctx.bezierCurveTo(20, 22, 32, 14, 30, -4); ctx.closePath(); };
    shadeFree(ctx, body, [-70, -32, 32, 28], BODY, EDGE, { sheen: 0.36, pattern: () => {
      spots(ctx, 1033, 40, -66, 30, -30, 10, 1.4, 3.4, 'rgba(10,22,20,0.3)');
      spots(ctx, 1034, 20, -60, 26, -26, 4, 1, 2, 'rgba(230,240,220,0.4)');
      sweep(ctx, t, 40, 0.3, 28);
    } });
    // near flippers
    flipper(12, 14, 1.95 - st * 0.32, 64, 15, '#2e5650', false);
    flipper(-46, 16, 2.2 + st * 0.26, 52, 13, '#2e5650', false);
    // the head: small, with a long smile of needle teeth
    const [hx, hy] = neck[14], ha = Math.atan2(neck[14][1] - neck[12][1], neck[14][0] - neck[12][0]);
    ctx.save(); ctx.translate(hx - 2, hy); ctx.rotate(ha * 0.6); ctx.scale(1.35, 1.35);
    const head = () => { ctx.beginPath(); ctx.moveTo(-4, -7); ctx.bezierCurveTo(8, -12, 22, -8, 30, 0); ctx.bezierCurveTo(22, 6, 8, 9, -4, 7); ctx.closePath(); };
    shadeFree(ctx, head, [-4, -12, 30, 9], BODY, EDGE, { sheen: 0.4 });
    ctx.strokeStyle = 'rgba(10,22,20,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(29, 1); ctx.quadraticCurveTo(16, 4, 4, 2); ctx.stroke();
    ctx.fillStyle = '#f4f0e0'; for (let i = 0; i < 7; i++) { const x = 26 - i * 3.2; ctx.beginPath(); ctx.moveTo(x - 0.7, 1.6); ctx.lineTo(x, 4.2); ctx.lineTo(x + 0.7, 1.6); ctx.fill(); }
    eye(ctx, 12, -3, 2.8, '#e8d070', { irisEdge: '#6a5a10', pupil: 0.66 });
    ctx.restore();
    twinkle(ctx, t, [[80, -70, 0], [-30, -50, 2.4], [40, 60, 4], [-80, 34, 5]], '#e8fff4');
    motes(ctx, t, 14, -110, 160, -70, 70, '200,255,230', 1035);
  }, [-118, 176, -78, 78]);

  /* ================= EXTREME ================= */

  /* The Megalodon: the largest shark that ever was. A great blunt head and a mouth half open on rows of
     serrated teeth, slate-dark above and snow-white below, old scars across its flank; a vast crescent
     tail beating slow; embers from the caldera drifting past it. */
  {
    const b = { n: 112, t: -84, th: 12, top: 52, bot: 46, fb: 0.2, rr: 0.34, ny: 8, k: 0.98 };
    const fc = '#2c3542', EDGE = 'rgba(8,10,16,0.65)';
    reg('megalodon', fish({
      b, body: [[0, '#10151c'], [0.3, '#232c38'], [0.47, '#3c4652'], [0.56, '#cfd3d4'], [1, '#f2f2ee']], edge: EDGE, sheen: 0.24, belly: 0.1,
      tail: { shape: 'lunate', L: 62, s: 58, fill: [[0, '#1a2029'], [0.5, '#3a4654'], [1, '#262e3a']], edge: EDGE, sp: 1.2, amp: 0.05 },
      fins: [
        { x0: 22, x1: -18, h: 50, shape: 'tri', fill: fc, edge: EDGE },
        { x0: -50, x1: -60, h: 12, shape: 'tri', fill: fc },
        { x0: -46, x1: -58, h: 12, shape: 'tri', bottom: true, fill: fc },
        { x0: -14, x1: -32, h: 16, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        // the line between dark back and white belly, ragged as a shoreline
        ctx.fillStyle = 'rgba(244,244,240,0.92)';
        ctx.beginPath(); ctx.moveTo(-90, 6);
        const rnd = seeded(1041);
        for (let x = -88; x <= 114; x += 6) ctx.lineTo(x, 8 - (x > 40 ? (x - 40) * 0.14 : 0) + (rnd() - 0.5) * 5);
        ctx.lineTo(120, 60); ctx.lineTo(-90, 60); ctx.closePath(); ctx.fill();
        // old scars, pale on the dark hide
        ctx.strokeStyle = 'rgba(150,156,160,0.32)'; ctx.lineWidth = 1; ctx.lineCap = 'round';
        for (const [x, y, l, a] of [[6, -26, 12, 0.3], [11, -23, 9, 0.32], [-34, -14, 10, -0.2], [48, -34, 8, 0.5]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
        spots(ctx, 1042, 30, -84, 100, -40, 0, 0.8, 1.8, 'rgba(8,10,16,0.25)');
        // its gill slits, five long arcs
        for (const x of [64, 58, 52, 46, 40]) line(ctx, [x, -8, x - 3, 6, x - 1, 20], 'rgba(8,10,16,0.62)', 1.8);
        sweep(ctx, t, 30, 0.3, 30);
      },
      front: [{ k: 'pad', x: 44, y: 22, ang: 2.2, len: 50, w: 16, thin: 0.5, fill: fc, edge: EDGE }],
      eye: [92, -6, 3.6, '#2a2a30', { pupil: 0.82, ring: 'rgba(8,10,16,0.5)' }],
      top: (ctx, t) => {
        // the jaws, half open: rows of serrated triangles, upper and lower
        const gape = 2 + Math.max(0, Math.sin(t * 0.7)) * 3;
        const mouth = () => { ctx.beginPath(); ctx.moveTo(110, 14); ctx.quadraticCurveTo(96, 16, 74, 20); ctx.quadraticCurveTo(92, 26 + gape, 108, 20 + gape * 0.6); ctx.closePath(); };
        mouth(); ctx.fillStyle = '#2a0e10'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#fbf6ea'; ctx.strokeStyle = 'rgba(70,60,40,0.6)'; ctx.lineWidth = 0.6;
        for (let i = 0; i < 8; i++) { const k = i / 7, x = 106 - k * 30, y = 15 + k * 4.4, h = 4.6 - k * 1.8; ctx.beginPath(); ctx.moveTo(x - 1.6, y); ctx.lineTo(x, y + h); ctx.lineTo(x + 1.6, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        for (let i = 0; i < 7; i++) { const k = i / 6, x = 104 - k * 26, y = 20 + gape * 0.6 + k * (2.4 + gape * 0.2), h = 4 - k * 1.6; ctx.beginPath(); ctx.moveTo(x - 1.4, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 1.4, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        // two remoras riding under its belly, for scale
        for (const [x, y, k] of [[-4, edgeY(b, -4, true) + 3, 1], [30, edgeY(b, 30, true) + 2.5, 0.85]]) {
          ctx.save(); ctx.translate(x, y); ctx.rotate(-0.04); ctx.scale(k, k);
          ctx.beginPath(); ctx.moveTo(14, -1); ctx.quadraticCurveTo(12, -4, 0, -3.6); ctx.lineTo(-10, -2); ctx.lineTo(-15, -5); ctx.lineTo(-14, 0); ctx.lineTo(-15, 5); ctx.lineTo(-10, 2); ctx.lineTo(0, 3.4); ctx.quadraticCurveTo(12, 3.6, 14, -1); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -4, 0, 4, [[0, '#3a3c40'], [0.5, '#6a6c70'], [1, '#2a2c30']]); ctx.fill(); ctx.strokeStyle = 'rgba(8,10,16,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
          ctx.strokeStyle = 'rgba(230,230,226,0.6)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(12, -0.5); ctx.lineTo(-10, 0); ctx.stroke();
          circle(ctx, 10, -1.2, 0.9); ctx.fillStyle = '#0a0a0a'; ctx.fill();
          ctx.restore();
        }
        // the nostril and the dark pores of its snout
        ctx.fillStyle = 'rgba(8,10,16,0.6)'; ctx.beginPath(); ctx.ellipse(104, 2, 3, 1.4, -0.3, 0, TAU); ctx.fill();
        spots(ctx, 1043, 10, 96, 110, -4, 10, 0.5, 0.9, 'rgba(8,10,16,0.5)');
        twinkle(ctx, t, [[60, -64, 0], [-60, -40, 2], [20, 56, 4], [-110, 30, 5]], '#ffe8d0', 7);
        embers(ctx, t, 18, -140, 120, -70, 60, 1044);
      },
    }), [-150, 114, -82, 64]);
  }
})();
