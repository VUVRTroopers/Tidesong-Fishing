/* Tidesong — Series 2: the 92 new species, painted with the same hand as the first 58 (js/fish-art.js
   lends its helpers through FishArt.kit). Most are standard fish, described to a little painter, `fish()`,
   that lays fins along the body's own outline in named shapes (round, peak, sail, spiny...), with more
   tail shapes (crescent, lyre, spade, fan, wedge) and pattern helpers (bars, stripes, eyespots, chains,
   pearls); each then adds its own touches. The unusual ones (eels, discs, jellyfish, cuttlefish and
   octopus, the nautilus, the sea dragon, the manta, the turtle, the narwhal, the salamander, the sunfish,
   the coelacanth and the Red-Headed Mermaid) are drawn by hand. Every drawing faces right, about 200
   units nose to tail, centred near (0, 0); each comes with the box it fills. */
'use strict';
(() => {
  const K = FishArt.kit;
  const { TAU, seeded, lg, rg, hexA, circle, clipTo, fin, eye, gill, line, spots, scales, through, ribbon, ribbonRays, edgeY, spiny } = K;
  // the glitter and drifting motes around a fish are left out when its outline is measured (FishArt2.plain)
  let PLAIN = false;
  const sparkle = (...a) => { if (!PLAIN) K.sparkle(...a); };

  /* ================= the painter ================= */

  // fin outlines: [u along the base, 0 front root to 1 rear root; v out from the body, 0 to 1]
  const PROF = {
    round: [[0, 0], [0.04, 0.55], [0.25, 0.97], [0.55, 0.95], [0.85, 0.55], [1, 0]],
    peak: [[0, 0], [0.06, 0.85], [0.16, 1], [0.42, 0.6], [0.78, 0.28], [1, 0]],
    sail: [[0, 0], [0.04, 0.75], [0.22, 1], [0.6, 0.96], [0.92, 0.72], [1, 0]],
    low: [[0, 0], [0.06, 0.7], [0.22, 0.92], [0.78, 0.88], [0.96, 0.5], [1, 0]],
    back: [[0, 0], [0.3, 0.5], [0.66, 0.95], [0.88, 1], [1, 0]],
    tri: [[0, 0], [0.18, 0.7], [0.42, 1], [0.8, 0.55], [1, 0]],
    sickle: [[0, 0], [0.08, 0.95], [0.13, 1.1], [0.3, 0.55], [0.7, 0.15], [1, 0]],
    flag: [[0, 0], [0.05, 0.6], [0.2, 1], [0.6, 1.25], [0.9, 1.1], [1, 0]],
  };

  /* A fin along the body's edge (top, or bottom when o.bottom), from x0 (front) to x1 (rear), h tall, in a
     named shape (or o.spines for a spiny front). Its root tucks just inside the body. */
  function edgeFin(ctx, b, o, t = 0) {
    const x0 = o.x0, x1 = o.x1, h = o.h, bottom = !!o.bottom, sg = bottom ? 1 : -1;
    const lean = (o.lean ?? 0.35) + (o.wave ? Math.sin(t * (o.ws ?? 1.6) + (o.wp ?? 0)) * o.wave : 0);
    const at = (u, v) => {
      const bx = x0 + (x1 - x0) * u, by = edgeY(b, bx, bottom) - sg * 3, out = v * h;
      return [bx - lean * out, by + sg * out];
    };
    const build = () => {
      ctx.beginPath();
      const p0 = at(0, 0);
      ctx.moveTo(p0[0], p0[1]);
      if (o.spines) {
        // a spiny front: each spine a point, notched membrane between, then a soft rounded rear
        const n = o.spines, split = o.split ?? 0.6, soft = [];
        for (let i = 0; i <= n; i++) {
          const u = (i / n) * split, tall = 1 - 0.35 * Math.abs(i / n - 0.25);
          const tip = at(u, tall * (o.spineH ?? 1)), notch = at(u + split / n * 0.5, tall * 0.62 * (o.spineH ?? 1));
          ctx.lineTo(tip[0], tip[1]);
          if (i < n) ctx.lineTo(notch[0], notch[1]);
        }
        for (const [u, v] of [[split + 0.04, 0.78], [split + (1 - split) * 0.45, 0.82], [0.94, 0.5], [1, 0]]) soft.push(at(u, v * (o.softH ?? 0.8)));
        through(ctx, soft, false);
      } else {
        const pts = (PROF[o.shape || 'round']).map(([u, v]) => at(u, v));
        through(ctx, pts, false);
      }
      // back along the base, following the body
      for (let i = 10; i >= 0; i--) { const p = at(i / 10, 0); ctx.lineTo(p[0], p[1]); }
      ctx.closePath();
    };
    const mid = at(0.45, 0);
    fin(ctx, build, o.fill, {
      fan: o.rays ? [mid[0] - lean * h * 0.3, mid[1] - sg * h * 0.35, o.rays, o.n || 40] : undefined,
      edge: o.edge, ew: o.ew, rw: o.rw, deco: o.deco && (() => o.deco(at, ctx)),
    });
  }

  /* A long fin along the body's edge that ripples as it swims (knifefish, cuttlefish, flatfish): o.x0 (front)
     to o.x1 (rear), o.h tall, shaped by o.env(u) (0..1 along it); o.edgeAt(x) replaces the body outline. */
  function waveFin(ctx, b, o, t) {
    const n = 28, sg = o.bottom ? 1 : -1, base = [], tip = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = o.x0 + (o.x1 - o.x0) * u, y = (o.edgeAt ? o.edgeAt(x) : edgeY(b, x, o.bottom)) - sg * (o.tuck ?? 3);
      const env = o.env ? o.env(u) : Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + u * 0.96)), 0.5);
      const h = o.h * env * (1 + (o.ripple ?? 0.22) * Math.sin(t * (o.speed ?? 4) - u * (o.waves ?? 3) * TAU));
      base.push([x, y]); tip.push([x - (o.lean ?? 0.2) * h, y + sg * h]);
    }
    const build = () => {
      ctx.beginPath(); ctx.moveTo(base[0][0], base[0][1]); through(ctx, tip, false);
      for (let i = n; i >= 0; i--) ctx.lineTo(base[i][0], base[i][1]);
      ctx.closePath();
    };
    fin(ctx, build, o.fill, {
      edge: o.edge, ew: o.ew,
      deco: (o.rays || o.deco) && (() => {
        if (o.rays) {
          ctx.strokeStyle = o.rays; ctx.lineWidth = 0.9;
          for (let i = 0; i <= n; i += 2) { ctx.beginPath(); ctx.moveTo(base[i][0], base[i][1]); ctx.lineTo(tip[i][0], tip[i][1]); ctx.stroke(); }
        }
        if (o.deco) o.deco(ctx, base, tip);
      }),
    });
  }

  /* A paddle-shaped fin from a root (x, y) pointing at angle ang (radians), len long and w wide. */
  function padFin(ctx, o) {
    const ca = Math.cos(o.ang), sa = Math.sin(o.ang), nx = -sa, ny = ca, w = o.w, L = o.len;
    const tip = [o.x + ca * L, o.y + sa * L];
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.quadraticCurveTo(o.x + ca * L * 0.55 + nx * w, o.y + sa * L * 0.55 + ny * w, tip[0], tip[1]);
      ctx.quadraticCurveTo(o.x + ca * L * 0.5 - nx * w * (o.thin ?? 0.35), o.y + sa * L * 0.5 - ny * w * (o.thin ?? 0.35), o.x - nx * w * 0.35, o.y - ny * w * 0.35);
      ctx.closePath();
    };
    fin(ctx, build, o.fill, { fan: o.rays ? [o.x - ca * 6, o.y - sa * 6, o.rays, o.n || 28] : undefined, edge: o.edge, ew: o.ew, deco: o.deco && (() => o.deco(ctx)) });
  }

  /* More tail shapes than the first series had (the first four are the originals'). */
  function tailPath2(ctx, shape, L, s) {
    ctx.beginPath();
    switch (shape) {
      case 'lunate':
        ctx.moveTo(8, -s * 0.16);
        ctx.bezierCurveTo(-L * 0.35, -s * 0.28, -L * 0.72, -s * 0.7, -L, -s);
        ctx.quadraticCurveTo(-L * 0.58, -s * 0.3, -L * 0.46, 0);
        ctx.quadraticCurveTo(-L * 0.58, s * 0.3, -L, s);
        ctx.bezierCurveTo(-L * 0.72, s * 0.7, -L * 0.35, s * 0.28, 8, s * 0.16);
        break;
      case 'lyre':
        ctx.moveTo(8, -s * 0.22);
        ctx.bezierCurveTo(-L * 0.3, -s * 0.45, -L * 0.8, -s * 0.82, -L * 1.32, -s * 1.08);
        ctx.quadraticCurveTo(-L * 0.78, -s * 0.48, -L * 0.62, 0);
        ctx.quadraticCurveTo(-L * 0.78, s * 0.48, -L * 1.32, s * 1.08);
        ctx.bezierCurveTo(-L * 0.8, s * 0.82, -L * 0.3, s * 0.45, 8, s * 0.22);
        break;
      case 'spade':
        ctx.moveTo(6, -s * 0.55);
        ctx.bezierCurveTo(-L * 0.3, -s * 0.95, -L * 0.75, -s * 0.6, -L, 0);
        ctx.bezierCurveTo(-L * 0.75, s * 0.6, -L * 0.3, s * 0.95, 6, s * 0.55);
        break;
      case 'wedge':
        ctx.moveTo(8, -s * 0.3);
        ctx.lineTo(-L * 0.9, -s);
        ctx.quadraticCurveTo(-L * 1.02, 0, -L * 0.9, s);
        ctx.lineTo(8, s * 0.3);
        break;
      case 'fan':
        ctx.moveTo(6, -s * 0.22);
        ctx.bezierCurveTo(-L * 0.35, -s * 1.25, -L * 1.1, -s * 1.15, -L * 1.06, 0);
        ctx.bezierCurveTo(-L * 1.1, s * 1.15, -L * 0.35, s * 1.25, 6, s * 0.22);
        break;
      case 'shark':
        // a long upper lobe and a short lower one
        ctx.moveTo(8, -s * 0.3);
        ctx.bezierCurveTo(-L * 0.4, -s * 0.5, -L * 0.85, -s * 0.85, -L * 1.2, -s * 1.1);
        ctx.quadraticCurveTo(-L * 0.9, -s * 0.4, -L * 0.62, -s * 0.05);
        ctx.quadraticCurveTo(-L * 0.6, s * 0.3, -L * 0.7, s * 0.62);
        ctx.quadraticCurveTo(-L * 0.3, s * 0.4, 8, s * 0.3);
        break;
      default: K.tailPath(ctx, shape, L, s); return;
    }
    ctx.closePath();
  }
  function tailX(ctx, x, shape, L, s, sway, fill, o = {}) {
    ctx.save();
    ctx.translate(x, 0);
    if (o.ty) ctx.translate(0, o.ty);
    ctx.rotate(K.pose === null ? sway : sway * 0.3 + K.pose * 0.16);
    tailPath2(ctx, shape, L, s);
    ctx.fillStyle = fill;
    ctx.fill();
    if (o.rays || o.deco) {
      ctx.save();
      tailPath2(ctx, shape, L, s);
      ctx.clip();
      if (o.rays) {
        ctx.strokeStyle = o.rays; ctx.lineWidth = 0.9;
        for (let i = -8; i <= 8; i++) { const f = i / 8; ctx.beginPath(); ctx.moveTo(4, f * s * 0.2); ctx.lineTo(-L * 1.4, f * s * 1.25); ctx.stroke(); }
      }
      if (o.deco) o.deco(L, s);
      ctx.restore();
    }
    if (o.edge) { tailPath2(ctx, shape, L, s); ctx.strokeStyle = o.edge; ctx.lineWidth = o.ew || 1.2; ctx.stroke(); }
    ctx.restore();
  }

  /* ---------- patterns (drawn inside the body) ---------- */
  // bars across the body at each x, w wide, leaning by `slant`
  function bars(ctx, xs, w, col, slant = 6, top = -80, bot = 80) {
    ctx.fillStyle = col;
    for (const x of xs) {
      ctx.beginPath();
      ctx.moveTo(x + w / 2, top); ctx.quadraticCurveTo(x + w / 2 - slant * 0.5, (top + bot) / 2, x + w / 2 - slant, bot);
      ctx.lineTo(x - w / 2 - slant, bot); ctx.quadraticCurveTo(x - w / 2 - slant * 0.5, (top + bot) / 2, x - w / 2, top);
      ctx.closePath(); ctx.fill();
    }
  }
  // a stripe along the body through points, w wide
  function stripe(ctx, pts, w, col, cap = 'round') {
    ctx.beginPath(); through(ctx, pts, true);
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.stroke();
  }
  // an eyespot: a dark centre in a light ring
  function ocellus(ctx, x, y, r, inner = '#151515', ring = '#f4e7c8', o = {}) {
    circle(ctx, x, y, r * 1.45); ctx.fillStyle = ring; ctx.fill();
    circle(ctx, x, y, r); ctx.fillStyle = inner; ctx.fill();
    if (o.glint !== false) { circle(ctx, x + r * 0.3, y - r * 0.3, r * 0.22); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill(); }
  }
  // a net of links (pickerel, bichir): rounded cells outlined in col
  function chain(ctx, seed, x0, x1, y0, y1, cell, col, lw = 2.4) {
    const rnd = seeded(seed);
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round';
    for (let y = y0, row = 0; y < y1; y += cell * 0.72, row++) {
      for (let x = x0 + (row % 2) * cell * 0.5; x < x1; x += cell) {
        const w = cell * (0.42 + rnd() * 0.12), h = cell * (0.26 + rnd() * 0.1);
        ctx.beginPath(); ctx.ellipse(x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 3, w, h, (rnd() - 0.5) * 0.5, 0, TAU); ctx.stroke();
      }
    }
  }
  // tiny lit pearls (pearl gourami, cardinalfish)
  function pearls(ctx, seed, n, x0, x1, y0, y1, r0, r1, col = 'rgba(255,255,250,0.9)') {
    const rnd = seeded(seed);
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = r0 + rnd() * (r1 - r0);
      circle(ctx, x, y, r); ctx.fillStyle = col; ctx.fill();
      circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.35); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    }
  }
  // fine squiggles (pumpkinseed's cheek, discus)
  function squiggles(ctx, seed, n, x0, x1, y0, y1, col, lw = 1.8, len = 22) {
    const rnd = seeded(seed);
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), a = (rnd() - 0.5) * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - len * 0.3, y - 5 + a * 6, x - len * 0.6, y + 5 + a * 6, x - len, y + a * 10);
      ctx.stroke();
    }
  }
  // a lit metallic sheen line along the flank (lateral line glints)
  function lateral(ctx, b, col, lw = 1, dy = 0) {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const x = b.t + (b.n - b.t) * (i / 8) * 0.86; pts.push([x, (edgeY(b, x) + edgeY(b, x, true)) / 2 - 4 + dy]); }
    stripe(ctx, pts, lw, col);
  }

  /* ---------- ribbon bodies (eels and the like) ---------- */
  // a point on a ribbon body: s from the head (0) to the tip (1), v across it (-1 top, 1 bottom)
  function along(res, s, v, prof) {
    const C = res.C, f = Math.max(0, Math.min(1, s)) * (C.length - 1), i = Math.min(C.length - 2, Math.floor(f)), r = f - i;
    return [C[i][0] + (C[i + 1][0] - C[i][0]) * r, C[i][1] + (C[i + 1][1] - C[i][1]) * r + v * prof(s)];
  }
  function alongSpots(ctx, res, prof, seed, n, s0, s1, r0, r1, col, vmax = 1) {
    const rnd = seeded(seed);
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const s = s0 + rnd() * (s1 - s0), v = (rnd() * 2 - 1) * vmax, r = (r0 + rnd() * (r1 - r0)) * (1 - s * 0.45), [x, y] = along(res, s, v, prof);
      circle(ctx, x, y, r); ctx.fill();
    }
  }
  /* An eel: a body rippling back from the head at (hx, 0), o.len long and o.w thick, with a fin along it
     (both edges, or o.finSide 'bottom'), then o.pat inside the body and o.head on top. */
  function eelArt(o) {
    return (ctx, t) => {
      const W = o.w, L = o.len ?? 222, hx = o.hx ?? 100;
      const prof = o.prof || (s => (s < 0.1 ? W * (0.92 + s * 0.8) : W * Math.pow(1 - (s - 0.1) / 0.9, o.taper ?? 0.6) + 1.4));
      const opts = { freq: o.freq ?? 2.4, k: o.k ?? 5, amp: o.amp ?? 11, segs: 34 };
      if (o.under) o.under(ctx, t);
      if (o.fin) {
        const fs = o.finStart ?? 0.12;
        const finW = s => prof(s) + (s > fs ? Math.min(o.fin, (s - fs) * 40) * (s > 0.96 ? (1 - s) / 0.04 : 1) : 0);
        ctx.save();
        if (o.finSide === 'bottom') {
          const res0 = ribbon(ctx, hx, 0, Math.PI, L, () => 0.01, t, opts);
          ctx.beginPath(); through(ctx, res0.C, true); ctx.lineTo(hx - L - 30, 200); ctx.lineTo(hx + 30, 200); ctx.closePath(); ctx.clip();
        }
        const fr = ribbon(ctx, hx, 0, Math.PI, L, finW, t, opts);
        ctx.fillStyle = o.finFill; ctx.fill();
        if (o.finPat) { ctx.save(); fr.build(); ctx.clip(); o.finPat(ctx, fr, finW, t); ctx.restore(); }
        if (o.finRays) ribbonRays(ctx, fr, 4, o.finRays);
        if (o.finEdge) { fr.build(); ctx.strokeStyle = o.finEdge; ctx.lineWidth = o.finEw || 1.4; ctx.stroke(); }
        ctx.restore();
      }
      const res = ribbon(ctx, hx, 0, Math.PI, L, prof, t, opts);
      ctx.fillStyle = lg(ctx, 0, -W, 0, W, o.body); ctx.fill();
      ctx.save(); res.build(); ctx.clip();
      if (o.pat) o.pat(ctx, res, prof, t);
      // a soft light along the back, and a darker belly line
      ctx.fillStyle = `rgba(255,255,255,${o.sheen ?? 0.16})`;
      ctx.beginPath(); through(ctx, res.C.map(([x, y], i) => [x, y - prof(i / (res.C.length - 1)) * 0.55]), true);
      through(ctx, res.C.slice().reverse().map(([x, y], i, a) => [x, y - prof((a.length - 1 - i) / (a.length - 1)) * 0.15]), false); ctx.closePath(); ctx.fill();
      ctx.restore();
      res.build(); ctx.strokeStyle = o.edge || 'rgba(20,20,20,0.5)'; ctx.lineWidth = 1.3; ctx.stroke();
      if (o.head) o.head(ctx, t, res, prof);
    };
  }

  /* ---------- a standard fish ----------
     s.b: the body (as js/fish-art.js's bodyPath); s.body: its colour top to bottom; s.edge: outline;
     s.tail: { shape, L, s, fill, rays, edge, deco, sp (sway speed), amp }; s.fins: fins behind the body,
     s.front: fins over it ({ k: 'edge', ... } along the outline, { k: 'pad', ... } paddles, or a draw
     function); s.pat: patterns inside the body; s.over: drawn over the body before the eye; s.gill,
     s.eye, s.mouth; s.under / s.top: drawn first / last, for anything else. */
  function fish(s) {
    return (ctx, t) => {
      const sp = s.tail ? s.tail.sp ?? 2.6 : 2.6;
      const sw = Math.sin(t * sp + (s.ph || 0)) * (s.tail ? s.tail.amp ?? 0.07 : 0.07);
      if (s.under) s.under(ctx, t, sw);
      const draw = f => (typeof f === 'function' ? f(ctx, t, sw) : f.k === 'pad' ? padFin(ctx, f) : f.k === 'wave' ? waveFin(ctx, s.b, f, t) : edgeFin(ctx, s.b, f, t));
      for (const f of s.fins || []) draw(f);
      if (s.tail) {
        const T = s.tail, fill = Array.isArray(T.fill) ? lg(ctx, 0, -T.s, 0, T.s, T.fill) : T.fill;
        tailX(ctx, T.x ?? s.b.t + 2, T.shape, T.L, T.s, sw, fill, { rays: T.rays, edge: T.edge, ew: T.ew, deco: T.deco && ((L, S) => T.deco(ctx, L, S, t)) });
      }
      K.bodyShade(ctx, s.b, s.body, s.edge || 'rgba(30,30,30,0.45)', {
        sheen: s.sheen, belly: s.belly, lw: s.lw,
        pattern: s.pat ? () => s.pat(ctx, t) : undefined,
      });
      if (s.over) s.over(ctx, t, sw);
      if (s.gill) gill(ctx, ...s.gill);
      for (const f of s.front || []) draw(f);
      if (s.eye) eye(ctx, ...s.eye);
      if (s.mouth) line(ctx, s.mouth.slice(0, 6), s.mouth[6] || 'rgba(40,30,20,0.6)', s.mouth[7] || 1.5);
      if (s.top) s.top(ctx, t, sw);
    };
  }
  const reg = (id, f, box) => FishArt.add(id, f, box);
  // a free-shaped body (any path), shaded like the standard ones: box is [x0, y0, x1, y1]
  const shadeFree = (ctx, path, box, stops, outline, o) => K.shadeBody(ctx, path, box, stops, outline, o);
  const shadeBodyFree = (ctx, path, box, stops, outline, pattern) => K.shadeBody(ctx, path, box, stops, outline, { sheen: 0.3, pattern });
  const mid = (b, x) => (edgeY(b, x) + edgeY(b, x, true)) / 2;

  /* ================= COMMON ================= */

  // ---- Mistwillow Pond ----
  {
    const b = { n: 92, t: -72, th: 11, top: 44, bot: 38, fb: 0.1, rr: 0.4, ny: -3 };
    const red = '#d4352b';
    reg('rudd', fish({
      b, body: [[0, '#4f4c22'], [0.25, '#8f8136'], [0.5, '#d4b860'], [0.72, '#ecd994'], [1, '#f6edc8']], edge: 'rgba(70,55,20,0.5)', sheen: 0.28,
      tail: { shape: 'fork', L: 44, s: 34, fill: [[0, '#a8301f'], [0.5, '#e05a3e'], [1, '#b2341f']], rays: 'rgba(90,20,10,0.3)' },
      fins: [
        { x0: -8, x1: -40, h: 26, shape: 'peak', fill: red, rays: 'rgba(90,20,10,0.3)' },
        { x0: -30, x1: -58, h: 22, shape: 'back', bottom: true, fill: red, rays: 'rgba(90,20,10,0.3)' },
        { x0: 18, x1: 2, h: 20, shape: 'tri', bottom: true, fill: '#e2483a' },
      ],
      pat: ctx => { scales(ctx, -72, 84, -40, 36, 9, 'rgba(110,80,20,0.28)', 0.9, 'rgba(255,240,180,0.25)'); lateral(ctx, b, 'rgba(90,70,30,0.35)'); },
      gill: [62, 24, 26, 'rgba(100,70,20,0.45)'],
      front: [{ k: 'pad', x: 54, y: 12, ang: 2.55, len: 26, w: 9, fill: 'rgba(226,96,60,0.92)' }],
      eye: [78, -8, 6.2, '#e8a43a', { irisEdge: '#b25a16' }],
      mouth: [92, -6, 87, -2, 82, -2, 'rgba(70,50,20,0.6)', 1.4],
    }), [-121, 94, -56, 47]);
  }
  {
    const b = { n: 84, t: -70, th: 10, top: 62, bot: 50, fb: 0.2, rr: 0.42, ny: 8 };
    const f = '#5e5649';
    reg('bream', fish({
      b, body: [[0, '#3b3526'], [0.25, '#7a6a44'], [0.5, '#b89a5e'], [0.75, '#dcc490'], [1, '#efe3c4']], edge: 'rgba(60,50,30,0.5)', sheen: 0.3,
      tail: { shape: 'fork', L: 48, s: 42, fill: [[0, '#4a443a'], [0.5, '#6e6658'], [1, '#4a443a']], rays: 'rgba(30,25,20,0.3)' },
      fins: [
        { x0: 6, x1: -14, h: 34, shape: 'peak', fill: f, rays: 'rgba(30,25,20,0.3)' },
        { x0: -6, x1: -62, h: 22, shape: 'low', bottom: true, fill: f, rays: 'rgba(30,25,20,0.28)' },
        { x0: 26, x1: 10, h: 22, shape: 'tri', bottom: true, fill: '#6a6050' },
      ],
      pat: ctx => { scales(ctx, -70, 80, -60, 50, 8, 'rgba(90,70,30,0.26)', 0.8, 'rgba(255,240,200,0.22)'); lateral(ctx, b, 'rgba(70,55,30,0.3)', 1, 4); },
      gill: [56, 30, 30, 'rgba(80,60,30,0.45)', 9],
      front: [{ k: 'pad', x: 50, y: 22, ang: 2.4, len: 24, w: 8, fill: 'rgba(110,98,80,0.92)' }],
      eye: [70, -4, 5.4, '#d8c49a'],
      mouth: [84, 8, 80, 12, 75, 11, 'rgba(60,45,25,0.6)', 1.4],
    }), [-125, 86, -75, 60]);
  }
  {
    const b = { n: 98, t: -76, th: 9, top: 32, bot: 28, fb: 0.12, rr: 0.4, ny: 3 };
    const yel = 'rgba(226,210,130,0.85)';
    reg('dace', fish({
      b, body: [[0, '#45534e'], [0.3, '#8fa29b'], [0.55, '#dfe8e3'], [1, '#fbfdfc']], edge: 'rgba(40,55,50,0.45)', sheen: 0.38,
      tail: { shape: 'fork', L: 46, s: 32, fill: [[0, 'rgba(170,170,130,0.9)'], [0.5, 'rgba(226,214,150,0.9)'], [1, 'rgba(170,170,130,0.9)']], rays: 'rgba(80,80,50,0.25)' },
      fins: [
        { x0: 2, x1: -24, h: 24, shape: 'peak', fill: yel, rays: 'rgba(90,80,40,0.25)' },
        { x0: -36, x1: -56, h: 18, shape: 'back', bottom: true, fill: yel },
        { x0: 10, x1: -4, h: 16, shape: 'tri', bottom: true, fill: yel },
      ],
      pat: ctx => { scales(ctx, -76, 90, -30, 28, 7, 'rgba(60,80,80,0.2)', 0.7, 'rgba(255,255,255,0.3)'); lateral(ctx, b, 'rgba(70,90,90,0.4)'); },
      gill: [68, 18, 20, 'rgba(60,70,70,0.4)', 8],
      front: [{ k: 'pad', x: 60, y: 10, ang: 2.6, len: 22, w: 7, fill: yel }],
      eye: [84, -5, 5.6, '#efe2a6'],
      mouth: [98, 4, 93, 7, 88, 6, 'rgba(50,60,60,0.6)', 1.3],
    }), [-127, 100, -46, 41]);
  }
  {
    const b = { n: 96, t: -76, th: 11, top: 40, bot: 36, fb: 0.06, rr: 0.38, ny: 5, k: 0.98 };
    const dusk = '#4e5040', org = '#d9692e';
    reg('chub', fish({
      b, body: [[0, '#38412c'], [0.28, '#7a7f50'], [0.55, '#c2b47c'], [0.8, '#e6dbb8'], [1, '#f3ecda']], edge: 'rgba(40,45,25,0.5)', sheen: 0.26,
      tail: { shape: 'fork', L: 44, s: 36, fill: [[0, '#3c3d30'], [0.5, '#62624c'], [1, '#3c3d30']], rays: 'rgba(20,20,10,0.3)', edge: 'rgba(20,20,15,0.6)', ew: 2 },
      fins: [
        { x0: 0, x1: -26, h: 26, shape: 'round', fill: dusk, rays: 'rgba(20,20,10,0.3)' },
        { x0: -34, x1: -56, h: 22, shape: 'round', bottom: true, fill: org, rays: 'rgba(110,40,10,0.3)', edge: 'rgba(140,50,10,0.6)' },
        { x0: 18, x1: 4, h: 20, shape: 'tri', bottom: true, fill: org },
      ],
      pat: ctx => scales(ctx, -76, 82, -40, 36, 9.5, 'rgba(40,40,20,0.5)', 1.2, 'rgba(255,240,190,0.2)'),
      gill: [60, 26, 26, 'rgba(50,50,25,0.5)', 11, 2],
      front: [{ k: 'pad', x: 54, y: 14, ang: 2.5, len: 26, w: 9, fill: 'rgba(214,110,60,0.92)' }],
      eye: [80, -8, 6, '#d8c06e', { irisEdge: '#8c6c1c' }],
      mouth: [96, 6, 90, 12, 80, 12, 'rgba(50,40,20,0.65)', 1.8],
    }), [-127, 98, -57, 48]);
  }
  {
    const b = { n: 98, t: -78, th: 10, top: 30, bot: 28, fb: 0.14, rr: 0.4, ny: 3 };
    reg('minnow', fish({
      b, body: [[0, '#2e3f26'], [0.3, '#5e7238'], [0.52, '#c2b46a'], [0.68, '#d8472e'], [1, '#ec7046']], edge: 'rgba(40,40,20,0.5)', sheen: 0.24,
      tail: { shape: 'notch', L: 40, s: 30, fill: [[0, '#56603a'], [0.5, '#86885a'], [1, '#56603a']], rays: 'rgba(40,40,20,0.3)' },
      fins: [
        { x0: -2, x1: -26, h: 22, shape: 'round', fill: 'rgba(110,116,70,0.9)', rays: 'rgba(40,40,20,0.3)' },
        { x0: -34, x1: -54, h: 18, shape: 'round', bottom: true, fill: 'rgba(214,90,60,0.9)' },
        { x0: 14, x1: 0, h: 16, shape: 'tri', bottom: true, fill: '#e0583c' },
      ],
      pat: ctx => {
        // a row of dark blotches along the flank, under a thin golden line
        ctx.fillStyle = 'rgba(30,36,18,0.62)';
        for (let i = 0; i < 9; i++) { const x = 70 - i * 17; ctx.beginPath(); ctx.ellipse(x, mid(b, x) - 2, 6.5, 9, 0.1, 0, TAU); ctx.fill(); }
        stripe(ctx, [[-76, -6], [0, -9], [80, -6]], 1.6, 'rgba(255,220,120,0.55)');
      },
      gill: [68, 18, 20, 'rgba(40,40,20,0.45)', 8],
      front: [{ k: 'pad', x: 60, y: 10, ang: 2.6, len: 20, w: 7, fill: 'rgba(230,110,70,0.9)' }],
      eye: [84, -5, 5.6, '#e3cf96'],
      mouth: [98, 4, 93, 7, 88, 6],
    }), [-123, 100, -46, 38]);
  }
  {
    const b = { n: 98, t: -76, th: 9, top: 30, bot: 24, fb: 0.2, rr: 0.38, ny: 8, k: 0.95 };
    const fc = 'rgba(206,190,150,0.88)';
    reg('gudgeon', fish({
      b, body: [[0, '#504a36'], [0.3, '#8a7c58'], [0.6, '#cbbd96'], [1, '#f0e8d4']], edge: 'rgba(60,50,30,0.5)', sheen: 0.22,
      tail: { shape: 'fork', L: 40, s: 30, fill: fc, rays: 'rgba(80,70,40,0.25)', deco: (ctx, L, S) => spots(ctx, 41, 18, -L, 0, -S, S, 1, 2, 'rgba(60,50,30,0.6)') },
      fins: [
        { x0: 6, x1: -18, h: 24, shape: 'peak', fill: fc, rays: 'rgba(80,70,40,0.25)', deco: (at, ctx) => { const p = at(0.4, 0.5); spots(ctx, 7, 8, p[0] - 14, p[0] + 10, p[1] - 10, p[1] + 8, 1, 1.8, 'rgba(60,50,30,0.6)'); } },
        { x0: -36, x1: -54, h: 16, shape: 'back', bottom: true, fill: fc },
        { x0: 18, x1: 4, h: 16, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        ctx.fillStyle = 'rgba(46,40,26,0.6)';
        for (let i = 0; i < 8; i++) { const x = 66 - i * 19; ctx.beginPath(); ctx.ellipse(x, mid(b, x) + 1, 6, 5, 0, 0, TAU); ctx.fill(); }
        spots(ctx, 23, 70, -76, 84, -30, 2, 0.7, 1.6, 'rgba(50,42,26,0.55)');
      },
      gill: [68, 18, 18, 'rgba(60,50,30,0.45)', 8],
      front: [{ k: 'pad', x: 62, y: 12, ang: 2.75, len: 24, w: 8, fill: fc }],
      eye: [82, -8, 5.4, '#d8b87a'],
      mouth: [98, 8, 94, 13, 88, 13],
      top: (ctx, t) => {
        // a little whisker at each corner of the mouth
        ctx.strokeStyle = 'rgba(120,100,70,0.9)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(91, 13); ctx.quadraticCurveTo(90, 20 + Math.sin(t * 2) * 1.5, 84, 23); ctx.stroke();
      },
    }), [-121, 100, -44, 38]);
  }
  {
    const b = { n: 80, t: -62, th: 11, top: 56, bot: 50, fb: 0.12, rr: 0.42, ny: 4 };
    const fc = '#5e6a4c';
    reg('pumpkinseed', fish({
      b, body: [[0, '#38503c'], [0.28, '#6a8650'], [0.52, '#b89a48'], [0.72, '#ee9a3c'], [1, '#f6c45e']], edge: 'rgba(50,50,25,0.5)', sheen: 0.24,
      tail: { shape: 'notch', L: 38, s: 34, fill: [[0, '#4e5a40'], [0.5, '#7a8460'], [1, '#4e5a40']], rays: 'rgba(30,35,20,0.3)' },
      fins: [
        { x0: 34, x1: -48, h: 26, spines: 9, split: 0.5, fill: fc, rays: 'rgba(30,30,15,0.3)' },
        { x0: -12, x1: -46, h: 26, shape: 'back', bottom: true, fill: fc, rays: 'rgba(30,30,15,0.3)' },
        { x0: 20, x1: 6, h: 20, shape: 'tri', bottom: true, fill: '#7a7050' },
      ],
      pat: ctx => {
        spots(ctx, 61, 40, -60, 50, -48, 10, 1.6, 3.2, 'rgba(240,150,60,0.75)');
        spots(ctx, 62, 30, -60, 40, -40, 30, 1.2, 2.4, 'rgba(110,200,190,0.45)');
        // turquoise squiggles across the cheek
        squiggles(ctx, 63, 7, 52, 78, -12, 24, 'rgba(70,200,210,0.85)', 2.2, 26);
      },
      over: ctx => {
        // the ear flap: black with a scarlet edge spot
        ctx.fillStyle = '#18140e'; ctx.beginPath(); ctx.ellipse(44, -6, 7, 9, 0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8302a'; ctx.beginPath(); ctx.ellipse(39, -6, 3, 6, 0.2, 0, TAU); ctx.fill();
      },
      gill: [50, 30, 34, 'rgba(60,50,25,0.45)', 10],
      front: [{ k: 'pad', x: 42, y: 16, ang: 2.5, len: 26, w: 9, fill: 'rgba(200,170,100,0.9)' }],
      eye: [64, -10, 5.8, '#e09a3a', { irisEdge: '#9a4a10' }],
      mouth: [80, 6, 76, 10, 71, 9],
    }), [-106, 82, -71, 58]);
  }
  {
    const b = { n: 100, t: -78, th: 8, top: 28, bot: 30, fb: 0.08, rr: 0.38, ny: -3 };
    const fc = 'rgba(196,206,210,0.8)';
    reg('bleak', fish({
      b, body: [[0, '#3f5864'], [0.25, '#86a6b0'], [0.5, '#e6f0f3'], [1, '#ffffff']], edge: 'rgba(40,60,70,0.4)', sheen: 0.5,
      tail: { shape: 'fork', L: 48, s: 32, fill: [[0, 'rgba(120,140,150,0.9)'], [0.5, 'rgba(200,214,220,0.9)'], [1, 'rgba(120,140,150,0.9)']], rays: 'rgba(60,80,90,0.25)' },
      fins: [
        { x0: -14, x1: -34, h: 22, shape: 'peak', fill: fc, rays: 'rgba(60,80,90,0.25)' },
        { x0: -18, x1: -60, h: 18, shape: 'low', bottom: true, fill: fc, rays: 'rgba(60,80,90,0.22)' },
        { x0: 12, x1: 0, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        scales(ctx, -78, 90, -28, 30, 6.5, 'rgba(70,100,110,0.18)', 0.7, 'rgba(255,255,255,0.4)');
        ctx.fillStyle = lg(ctx, -78, 0, 100, 0, [[0, 'rgba(170,220,255,0)'], [0.5, 'rgba(170,220,255,0.25)'], [1, 'rgba(255,220,250,0.2)']]);
        ctx.fillRect(-80, -6, 180, 10);
      },
      gill: [70, 18, 22, 'rgba(60,80,90,0.4)', 8],
      front: [{ k: 'pad', x: 62, y: 10, ang: 2.6, len: 20, w: 7, fill: fc }],
      eye: [86, -6, 5.6, '#e8eef0'],
      mouth: [100, -4, 96, -1, 92, -1],
    }), [-131, 102, -42, 41]);
  }
  {
    const b = { n: 86, t: -66, th: 11, top: 52, bot: 46, fb: 0.12, rr: 0.42, ny: -4 };
    const fc = 'rgba(200,210,190,0.88)', dark = 'rgba(26,32,22,0.75)';
    const speck = (seed, n) => (ctx, L, S) => spots(ctx, seed, n, -L, 0, -S, S, 1.4, 3.4, dark);
    reg('crappie', fish({
      b, body: [[0, '#34402f'], [0.3, '#7f8f74'], [0.6, '#ccd6c2'], [1, '#f2f6ee']], edge: 'rgba(40,50,35,0.5)', sheen: 0.3,
      tail: { shape: 'notch', L: 40, s: 36, fill: fc, rays: 'rgba(50,60,40,0.25)', deco: speck(81, 24) },
      fins: [
        { x0: 6, x1: -50, h: 40, spines: 7, split: 0.42, softH: 1, fill: fc, rays: 'rgba(50,60,40,0.25)', deco: (at, ctx) => { const p = at(0.55, 0.5); spots(ctx, 82, 20, p[0] - 26, p[0] + 24, p[1] - 18, p[1] + 14, 1.4, 3, dark); } },
        { x0: -4, x1: -52, h: 40, shape: 'sail', bottom: true, fill: fc, rays: 'rgba(50,60,40,0.25)', deco: (at, ctx) => { const p = at(0.5, 0.5); spots(ctx, 83, 20, p[0] - 24, p[0] + 24, p[1] - 16, p[1] + 18, 1.4, 3, dark); } },
        { x0: 22, x1: 8, h: 20, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        spots(ctx, 84, 90, -66, 70, -52, 30, 1.2, 4.2, dark);
        spots(ctx, 85, 40, -66, 70, -52, -10, 2, 5, 'rgba(26,32,22,0.5)');
      },
      gill: [56, 28, 30, 'rgba(50,60,40,0.45)', 10],
      front: [{ k: 'pad', x: 50, y: 12, ang: 2.5, len: 24, w: 8, fill: fc }],
      eye: [70, -12, 7.2, '#e8d8a0', { irisEdge: '#8a7a40' }],
      mouth: [86, -10, 82, -2, 72, 0, 'rgba(40,40,30,0.6)', 1.6],
    }), [-112, 88, -79, 75]);
  }

  // ---- Lanternfen Marsh ----
  {
    const b = { n: 96, t: -70, th: 10, top: 34, bot: 30, fb: 0.14, rr: 0.4, ny: 2 };
    const clear = 'rgba(220,230,240,0.32)';
    reg('neon', fish({
      b, body: [[0, '#4a5a5e'], [0.35, '#8fa6a8'], [0.6, '#d8e2e2'], [1, '#f4f8f8']], edge: 'rgba(40,60,70,0.4)', sheen: 0.3,
      tail: { shape: 'fork', L: 40, s: 30, fill: clear, rays: 'rgba(120,150,160,0.25)', edge: 'rgba(160,190,200,0.4)' },
      fins: [
        { x0: 6, x1: -16, h: 22, shape: 'peak', fill: clear, edge: 'rgba(160,190,200,0.35)' },
        { x0: -46, x1: -56, h: 8, shape: 'round', fill: clear },
        { x0: -14, x1: -48, h: 18, shape: 'back', bottom: true, fill: clear },
      ],
      pat: (ctx, t) => {
        // the ruby belly toward the tail, then the electric stripe from eye to tail
        ctx.fillStyle = lg(ctx, -70, 0, 30, 0, [[0, '#e0283a'], [0.8, '#e8324a'], [1, 'rgba(232,50,74,0)']]);
        ctx.beginPath(); ctx.moveTo(-72, 0); ctx.quadraticCurveTo(-10, -2, 30, 6); ctx.lineTo(30, 40); ctx.lineTo(-72, 40); ctx.closePath(); ctx.fill();
        const glow = 0.85 + 0.15 * Math.sin(t * 2.2);
        stripe(ctx, [[86, -6], [40, -8], [-10, -8], [-70, -4]], 11, `rgba(40,210,255,${0.95 * glow})`);
        stripe(ctx, [[86, -8], [40, -10], [-10, -10], [-70, -6]], 3.5, `rgba(200,250,255,${0.7 * glow})`);
      },
      gill: [66, 18, 20, 'rgba(60,80,90,0.35)', 8],
      front: [{ k: 'pad', x: 58, y: 10, ang: 2.6, len: 18, w: 6, fill: clear }],
      eye: [80, -6, 7, '#dfe6ea', { ring: 'rgba(40,200,255,0.6)' }],
      mouth: [96, 3, 92, 6, 87, 5],
    }), [-115, 98, -47, 38]);
  }
  {
    const b = { n: 96, t: -70, th: 10, top: 34, bot: 30, fb: 0.14, rr: 0.4, ny: 2 };
    const clear = 'rgba(255,214,190,0.32)';
    reg('glowlight', fish({
      b, body: [[0, 'rgba(198,150,120,0.95)'], [0.5, 'rgba(240,206,180,0.92)'], [1, 'rgba(250,232,214,0.95)']], edge: 'rgba(150,90,60,0.45)', sheen: 0.35,
      tail: { shape: 'fork', L: 40, s: 30, fill: clear, rays: 'rgba(200,120,80,0.25)', edge: 'rgba(230,170,140,0.5)' },
      fins: [
        { x0: 6, x1: -16, h: 22, shape: 'peak', fill: clear, edge: 'rgba(230,170,140,0.4)', deco: (at, ctx) => { const p = at(0.12, 0.95); circle(ctx, p[0], p[1], 3.2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); } },
        { x0: -46, x1: -56, h: 8, shape: 'round', fill: clear },
        { x0: -14, x1: -48, h: 18, shape: 'back', bottom: true, fill: clear },
      ],
      pat: (ctx, t) => {
        const g = 0.8 + 0.2 * Math.sin(t * 2.6);
        stripe(ctx, [[96, 0], [50, -4], [0, -4], [-72, 0]], 8, `rgba(255,96,40,${0.85 * g})`);
        stripe(ctx, [[96, -1], [50, -5], [0, -5], [-72, -1]], 2.6, `rgba(255,220,150,${0.9 * g})`);
        // the spine and ribs show through
        ctx.strokeStyle = 'rgba(160,100,70,0.22)'; ctx.lineWidth = 1;
        for (let x = -60; x < 50; x += 9) { ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x - 5, 22); ctx.stroke(); }
      },
      gill: [66, 18, 20, 'rgba(160,100,70,0.35)', 8],
      front: [{ k: 'pad', x: 58, y: 10, ang: 2.6, len: 18, w: 6, fill: clear }],
      eye: [80, -6, 7, '#ffcf9a', { irisEdge: '#e0502a', ring: 'rgba(255,90,40,0.5)' }],
      mouth: [96, 3, 92, 6, 87, 5],
    }), [-116, 98, -47, 38]);
  }
  {
    // a straight back, a deep keel of a belly, and wing-like fins held high
    const b = { n: 78, t: -60, th: 9, top: 14, bot: 64, fb: 0.04, rr: 0.5, ny: -14, k: 0.85 };
    const clear = 'rgba(210,220,226,0.45)';
    reg('hatchetfish', fish({
      b, body: [[0, '#3f4a50'], [0.18, '#8a98a0'], [0.45, '#d8e2e6'], [1, '#f2f6f8']], edge: 'rgba(40,50,60,0.45)', sheen: 0.4,
      tail: { shape: 'fork', L: 34, s: 22, fill: clear, rays: 'rgba(80,100,110,0.25)' },
      fins: [
        { x0: -34, x1: -48, h: 18, shape: 'peak', fill: clear },
        { x0: -30, x1: -54, h: 14, shape: 'back', bottom: true, fill: clear },
      ],
      pat: ctx => {
        // marbled in dark brown, in strokes sloping back from the keel
        const rnd = seeded(91);
        ctx.strokeStyle = 'rgba(54,40,30,0.55)'; ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const x = 50 - i * 12 + rnd() * 4;
          ctx.lineWidth = 2 + rnd() * 3;
          ctx.beginPath(); ctx.moveTo(x + 10, 6); ctx.bezierCurveTo(x + 2, 20 + rnd() * 8, x - 8, 30, x - 14 - rnd() * 6, 52); ctx.stroke();
        }
        stripe(ctx, [[-60, -4], [0, -8], [70, -8]], 1.4, 'rgba(40,40,40,0.5)');
      },
      gill: [52, 8, 30, 'rgba(60,70,80,0.4)', 8],
      front: [{ k: 'pad', x: 50, y: 0, ang: -2.55, len: 48, w: 14, fill: 'rgba(214,224,230,0.7)', rays: 'rgba(90,110,120,0.3)' }],
      eye: [64, -10, 7.4, '#e6eef0'],
      mouth: [78, -16, 75, -12, 70, -13],
    }), [-97, 80, -41, 42]);
  }
  {
    const b = { n: 70, t: -44, th: 9, top: 26, bot: 24, fb: 0.12, rr: 0.4, ny: 2 };
    reg('guppy', fish({
      b, body: [[0, '#5a6458'], [0.4, '#9aa894'], [0.7, '#d4dccc'], [1, '#eef2ea']], edge: 'rgba(50,60,50,0.45)', sheen: 0.3,
      tail: {
        shape: 'fan', L: 92, s: 58, sp: 2.2, amp: 0.1,
        fill: [[0, '#ff5a2e'], [0.35, '#ff9a2a'], [0.65, '#ff3d8a'], [1, '#4f6bff']], rays: 'rgba(120,20,40,0.2)', edge: 'rgba(255,120,140,0.5)',
        deco: (ctx, L, S) => { spots(ctx, 101, 26, -L, -L * 0.2, -S, S, 2, 5, 'rgba(20,10,30,0.7)'); spots(ctx, 102, 14, -L, -L * 0.3, -S, S, 1.5, 3.5, 'rgba(120,220,255,0.6)'); },
      },
      fins: [
        { x0: 2, x1: -30, h: 34, shape: 'flag', fill: 'rgba(255,170,60,0.85)', rays: 'rgba(160,60,20,0.25)', edge: 'rgba(255,90,60,0.5)' },
        { x0: -10, x1: -30, h: 14, shape: 'back', bottom: true, fill: 'rgba(240,200,140,0.7)' },
      ],
      pat: ctx => {
        ctx.fillStyle = 'rgba(70,140,255,0.55)'; ctx.beginPath(); ctx.ellipse(-8, 2, 22, 12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,140,40,0.6)'; ctx.beginPath(); ctx.ellipse(-30, -6, 10, 8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(20,20,30,0.6)'; ctx.beginPath(); ctx.ellipse(18, -2, 5, 6, 0, 0, TAU); ctx.fill();
      },
      gill: [48, 14, 16, 'rgba(60,70,60,0.4)', 7],
      front: [{ k: 'pad', x: 42, y: 8, ang: 2.6, len: 14, w: 5, fill: 'rgba(230,230,220,0.6)' }],
      eye: [58, -4, 6.4, '#e0e6d8'],
      mouth: [70, 2, 67, 5, 63, 4],
    }), [-143, 72, -68, 67]);
  }
  {
    const b = { n: 118, t: -88, th: 9, top: 28, bot: 26, fb: 0.2, rr: 0.32, ny: 4, k: 0.95 };
    const fc = 'rgba(170,170,90,0.92)';
    reg('pickerel', fish({
      b, body: [[0, '#2f4220'], [0.3, '#6e7e34'], [0.6, '#c8be6a'], [1, '#f2ecc8']], edge: 'rgba(30,40,20,0.5)', sheen: 0.28,
      tail: { shape: 'notch', L: 40, s: 30, fill: [[0, '#4a5a2a'], [0.5, '#8a8a48'], [1, '#4a5a2a']], rays: 'rgba(30,40,15,0.3)' },
      fins: [
        { x0: -56, x1: -80, h: 22, shape: 'round', fill: fc, rays: 'rgba(40,40,15,0.3)' },
        { x0: -58, x1: -82, h: 20, shape: 'round', bottom: true, fill: fc },
        { x0: -14, x1: -28, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => chain(ctx, 111, -90, 100, -28, 22, 15, 'rgba(26,40,14,0.75)', 2.6),
      over: ctx => {
        // the dark teardrop under the eye
        ctx.fillStyle = 'rgba(20,24,10,0.75)';
        ctx.beginPath(); ctx.moveTo(88, -2); ctx.quadraticCurveTo(84, 12, 88, 20); ctx.quadraticCurveTo(92, 12, 92, -2); ctx.closePath(); ctx.fill();
      },
      gill: [72, 18, 22, 'rgba(40,50,20,0.45)', 9],
      front: [{ k: 'pad', x: 66, y: 12, ang: 2.65, len: 22, w: 7, fill: fc }],
      eye: [90, -6, 5.4, '#e8d070', { irisEdge: '#9a8020' }],
      mouth: [118, 6, 106, 10, 96, 9, 'rgba(30,30,15,0.65)', 1.6],
    }), [-133, 120, -39, 38]);
  }
  {
    const b = { n: 84, t: -64, th: 12, top: 40, bot: 38, fb: 0.12, rr: 0.42, ny: 0 };
    reg('molly', fish({
      b, body: [[0, '#0e1014'], [0.4, '#1c2026'], [0.8, '#2a2e36'], [1, '#383c44']], edge: 'rgba(0,0,0,0.6)', sheen: 0.16,
      tail: { shape: 'round', L: 46, s: 36, fill: [[0, '#121418'], [0.5, '#2a2e36'], [1, '#121418']], rays: 'rgba(80,90,100,0.2)', edge: 'rgba(255,170,60,0.5)' },
      fins: [
        { x0: 22, x1: -56, h: 54, shape: 'sail', fill: '#191c22', rays: 'rgba(80,90,110,0.22)', edge: 'rgba(255,160,50,0.85)', ew: 2 },
        { x0: -20, x1: -42, h: 18, shape: 'back', bottom: true, fill: '#1a1c22' },
        { x0: 14, x1: 2, h: 16, shape: 'tri', bottom: true, fill: '#1a1c22' },
      ],
      pat: ctx => {
        spots(ctx, 121, 40, -60, 70, -36, 30, 0.8, 1.8, 'rgba(120,220,200,0.28)');
        scales(ctx, -64, 76, -38, 34, 8, 'rgba(255,255,255,0.05)', 0.8, 'rgba(160,200,220,0.08)');
      },
      gill: [58, 24, 26, 'rgba(80,90,100,0.4)', 9],
      front: [{ k: 'pad', x: 52, y: 10, ang: 2.55, len: 20, w: 7, fill: 'rgba(40,44,52,0.92)' }],
      eye: [70, -8, 6.4, '#d8c890', { ring: 'rgba(120,120,120,0.5)' }],
      mouth: [84, -2, 80, 2, 75, 1, 'rgba(120,120,120,0.6)'],
    }), [-112, 86, -95, 43]);
  }

  // ---- Coralspire Lagoon ----
  {
    const b = { n: 80, t: -60, th: 11, top: 44, bot: 40, fb: 0.12, rr: 0.42, ny: 2 };
    const fc = '#1550b8';
    reg('damsel', fish({
      b, body: [[0, '#0a2f86'], [0.3, '#1660d8'], [0.6, '#2f8cf5'], [1, '#6cb8f8']], edge: 'rgba(5,20,60,0.5)', sheen: 0.42,
      tail: { shape: 'notch', L: 38, s: 32, fill: [[0, 'rgba(40,120,230,0.8)'], [0.5, 'rgba(120,190,255,0.7)'], [1, 'rgba(40,120,230,0.8)']], rays: 'rgba(10,40,120,0.25)' },
      fins: [
        { x0: 30, x1: -48, h: 24, spines: 8, split: 0.55, fill: fc, rays: 'rgba(5,20,70,0.3)', deco: (at, ctx) => { const p = at(0.86, 0.45); circle(ctx, p[0], p[1], 5); ctx.fillStyle = '#081a40'; ctx.fill(); } },
        { x0: -10, x1: -44, h: 24, shape: 'back', bottom: true, fill: fc, rays: 'rgba(5,20,70,0.3)' },
        { x0: 20, x1: 6, h: 18, shape: 'tri', bottom: true, fill: '#1e6ad8' },
      ],
      pat: ctx => { spots(ctx, 131, 30, -58, 60, -40, 30, 0.8, 1.6, 'rgba(200,240,255,0.35)'); stripe(ctx, [[80, -4], [60, -10], [44, -14]], 2, 'rgba(5,20,60,0.55)'); },
      gill: [52, 28, 30, 'rgba(5,30,80,0.45)', 10],
      front: [{ k: 'pad', x: 46, y: 12, ang: 2.5, len: 22, w: 8, fill: 'rgba(120,180,255,0.7)' }],
      eye: [64, -8, 6, '#cfe6ff', { irisEdge: '#3a6ac0' }],
      mouth: [80, 4, 76, 8, 71, 7, 'rgba(5,20,60,0.6)'],
    }), [-103, 82, -62, 48]);
  }
  {
    const b = { n: 84, t: -64, th: 10, top: 42, bot: 36, fb: 0.12, rr: 0.42, ny: 2 };
    const fc = 'rgba(150,230,200,0.75)';
    reg('chromis', fish({
      b, body: [[0, '#2f8878'], [0.3, '#5cc4a6'], [0.6, '#a2ead0'], [1, '#e0faee']], edge: 'rgba(20,70,60,0.45)', sheen: 0.45,
      tail: { shape: 'fork', L: 46, s: 36, fill: fc, rays: 'rgba(30,110,90,0.25)' },
      fins: [
        { x0: 30, x1: -46, h: 24, spines: 8, split: 0.55, fill: fc, rays: 'rgba(30,110,90,0.25)' },
        { x0: -10, x1: -44, h: 22, shape: 'back', bottom: true, fill: fc },
        { x0: 20, x1: 6, h: 18, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => scales(ctx, -64, 76, -40, 34, 7.5, 'rgba(30,120,100,0.22)', 0.8, 'rgba(255,255,255,0.3)'),
      gill: [56, 26, 26, 'rgba(30,100,90,0.4)', 10],
      front: [{ k: 'pad', x: 50, y: 12, ang: 2.5, len: 22, w: 8, fill: fc }],
      eye: [68, -8, 6.2, '#d0f4e4', { irisEdge: '#3a9a80' }],
      mouth: [84, 4, 80, 8, 75, 7, 'rgba(20,60,50,0.6)'],
    }), [-116, 86, -60, 45]);
  }
  {
    const b = { n: 86, t: -64, th: 10, top: 40, bot: 36, fb: 0.12, rr: 0.4, ny: 2 };
    const vio = '#a05ad8';
    reg('anthias', fish({
      b, body: [[0, '#dc4a24'], [0.3, '#f6762e'], [0.6, '#ffa25c'], [1, '#ffd4ac']], edge: 'rgba(120,30,10,0.45)', sheen: 0.36,
      tail: { shape: 'lyre', L: 42, s: 34, fill: [[0, '#b04aa8'], [0.25, '#f8823a'], [0.75, '#f8823a'], [1, '#b04aa8']], rays: 'rgba(120,30,40,0.22)', edge: 'rgba(160,80,220,0.7)' },
      fins: [
        { x0: 30, x1: -48, h: 26, spines: 9, split: 0.55, fill: 'rgba(250,150,90,0.92)', rays: 'rgba(140,40,20,0.25)', edge: 'rgba(170,90,220,0.8)', ew: 1.6 },
        { x0: -8, x1: -44, h: 24, shape: 'back', bottom: true, fill: 'rgba(240,140,90,0.92)', edge: vio, ew: 1.6 },
        { x0: 22, x1: 8, h: 30, shape: 'peak', bottom: true, fill: vio },
      ],
      pat: ctx => { scales(ctx, -64, 76, -38, 34, 7, 'rgba(160,50,20,0.2)', 0.8, 'rgba(255,240,220,0.3)'); stripe(ctx, [[80, 10], [60, 6], [42, 14]], 3, 'rgba(150,80,220,0.8)'); },
      top: (ctx, t) => {
        // the long third spine of the dorsal, a streamer
        ctx.strokeStyle = '#ffb07a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(18, -38); ctx.quadraticCurveTo(10, -70, -4 + Math.sin(t * 2) * 3, -78); ctx.stroke();
      },
      gill: [58, 24, 26, 'rgba(140,40,20,0.45)', 10],
      front: [{ k: 'pad', x: 52, y: 10, ang: 2.55, len: 22, w: 8, fill: 'rgba(255,190,150,0.85)' }],
      eye: [70, -8, 6.2, '#ffd0a8', { irisEdge: '#c04020' }],
      mouth: [86, 2, 82, 6, 77, 5, 'rgba(120,30,10,0.6)'],
    }), [-126, 88, -81, 57]);
  }
  {
    const b = { n: 92, t: -74, th: 10, top: 26, bot: 24, fb: 0.15, rr: 0.4, ny: 4, k: 0.95 };
    const fc = 'rgba(255,214,60,0.9)', blue = 'rgba(60,150,230,0.85)';
    reg('goby', fish({
      b, body: [[0, '#e4b000'], [0.35, '#ffd228'], [0.7, '#ffe478'], [1, '#fff0b4']], edge: 'rgba(130,90,0,0.5)', sheen: 0.32,
      tail: { shape: 'round', L: 38, s: 26, fill: fc, rays: 'rgba(160,110,0,0.25)', edge: blue },
      fins: [
        { x0: 32, x1: 6, h: 26, shape: 'round', fill: fc, rays: 'rgba(160,110,0,0.25)', edge: blue, ew: 1.6 },
        { x0: -6, x1: -48, h: 22, shape: 'low', fill: fc, rays: 'rgba(160,110,0,0.25)', edge: blue, ew: 1.6 },
        { x0: -8, x1: -48, h: 18, shape: 'low', bottom: true, fill: fc, edge: blue },
        { x0: 34, x1: 16, h: 16, shape: 'round', bottom: true, fill: fc },
      ],
      pat: ctx => {
        const rnd = seeded(141);
        for (let i = 0; i < 22; i++) {
          const x = -70 + rnd() * 150, y = -18 + rnd() * 34, r = 1.6 + rnd() * 1.6;
          circle(ctx, x, y, r * 1.5); ctx.fillStyle = 'rgba(20,70,140,0.6)'; ctx.fill();
          circle(ctx, x, y, r); ctx.fillStyle = 'rgba(120,200,255,0.95)'; ctx.fill();
        }
      },
      gill: [66, 16, 18, 'rgba(150,100,0,0.4)', 8],
      front: [{ k: 'pad', x: 58, y: 8, ang: 2.4, len: 22, w: 9, fill: 'rgba(255,220,90,0.9)' }],
      eye: [80, -14, 6.6, '#ffe8b0', { irisEdge: '#b07000' }],
      mouth: [92, 4, 88, 9, 82, 8, 'rgba(110,70,0,0.6)'],
    }), [-114, 94, -48, 38]);
  }
  {
    const b = { n: 92, t: -76, th: 9, top: 26, bot: 24, fb: 0.04, rr: 0.36, ny: 6, k: 1 };
    reg('blenny', fish({
      b, body: [[0, '#4a2a14'], [0.5, '#6a3e20'], [1, '#a2643a']], edge: 'rgba(40,20,5,0.55)', sheen: 0.2,
      tail: { shape: 'round', L: 34, s: 24, fill: [[0, '#e86a10'], [0.5, '#ff9a3a'], [1, '#e86a10']], rays: 'rgba(140,50,0,0.3)' },
      fins: [
        { x0: 40, x1: -72, h: 18, shape: 'low', fill: 'rgba(120,70,40,0.9)', rays: 'rgba(40,20,5,0.3)', deco: (at, c) => { const p = at(0.5, 0); c.fillStyle = 'rgba(255,130,30,0.9)'; c.fillRect(p[0] - 60, p[1] - 30, -200, 60); c.fillRect(-200, -60, 200 + (p[0] - 6), 120); } },
        { x0: -10, x1: -70, h: 16, shape: 'low', bottom: true, fill: 'rgba(240,120,30,0.92)' },
      ],
      pat: ctx => {
        // half chocolate, half orange
        ctx.fillStyle = lg(ctx, -6, 0, 6, 0, [[0, '#f27a18'], [1, 'rgba(242,122,24,0)']]);
        ctx.fillRect(-80, -40, 86, 80);
        ctx.fillStyle = lg(ctx, 0, -30, 0, 30, [[0, 'rgba(255,255,255,0.15)'], [1, 'rgba(0,0,0,0.12)']]);
        ctx.fillRect(-80, -40, 86, 80);
      },
      gill: [64, 16, 18, 'rgba(30,15,5,0.4)', 7],
      front: [{ k: 'pad', x: 58, y: 10, ang: 2.4, len: 22, w: 9, fill: 'rgba(110,60,30,0.92)' }],
      eye: [84, -16, 6.4, '#f8e0a0', { irisEdge: '#b06010' }],
      mouth: [92, 8, 88, 13, 82, 11, 'rgba(30,15,5,0.7)', 1.6],
      top: ctx => {
        // the "eyebrow" tentacles
        ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(84, -22); ctx.lineTo(82, -32); ctx.moveTo(82, -28); ctx.lineTo(77, -31); ctx.moveTo(83, -30); ctx.lineTo(87, -34); ctx.stroke();
      },
    }), [-111, 94, -61, 33]);
  }
  {
    const b = { n: 78, t: -60, th: 10, top: 40, bot: 38, fb: 0.12, rr: 0.42, ny: 2 };
    const fc = 'rgba(230,234,236,0.85)', blk = '#111316';
    const dotfin = seed => (at, ctx) => { const p = at(0.5, 0.55); pearls(ctx, seed, 8, p[0] - 16, p[0] + 16, p[1] - 14, p[1] + 14, 1.2, 2); };
    reg('banggai', fish({
      b, body: [[0, '#9aa2a8'], [0.35, '#d4dade'], [0.7, '#eef1f2'], [1, '#ffffff']], edge: 'rgba(40,40,40,0.45)', sheen: 0.4,
      tail: {
        shape: 'fork', L: 46, s: 40, fill: fc, rays: 'rgba(60,60,60,0.2)',
        deco: (ctx, L, S) => { ctx.fillStyle = blk; ctx.beginPath(); ctx.moveTo(0, -S * 0.3); ctx.lineTo(-L * 1.1, -S * 1.05); ctx.lineTo(-L * 1.1, -S * 0.8); ctx.lineTo(0, -S * 0.12); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, S * 0.3); ctx.lineTo(-L * 1.1, S * 1.05); ctx.lineTo(-L * 1.1, S * 0.8); ctx.lineTo(0, S * 0.12); ctx.fill(); pearls(ctx, 151, 10, -L * 0.8, -L * 0.2, -S * 0.5, S * 0.5, 1.2, 2); },
      },
      fins: [
        { x0: 24, x1: 4, h: 44, shape: 'peak', fill: blk },
        { x0: -8, x1: -38, h: 40, shape: 'sail', fill: 'rgba(40,42,46,0.9)', deco: dotfin(152) },
        { x0: -6, x1: -40, h: 40, shape: 'sail', bottom: true, fill: 'rgba(40,42,46,0.9)', deco: dotfin(153) },
        { x0: 26, x1: 12, h: 38, shape: 'peak', bottom: true, fill: blk, deco: dotfin(154) },
      ],
      pat: ctx => {
        bars(ctx, [62, 16], 14, blk, 4, -60, 60);
        bars(ctx, [-50], 12, 'rgba(17,19,22,0.9)', 2, -60, 60);
        pearls(ctx, 155, 18, -40, 6, -30, 30, 1.2, 2.2);
      },
      gill: [52, 26, 28, 'rgba(40,40,40,0.4)', 9],
      eye: [64, -8, 6.6, '#f2e9a8', { irisEdge: '#c0a020' }],
      mouth: [78, 4, 74, 8, 69, 7],
    }), [-113, 80, -72, 70]);
  }
  {
    const b = { n: 84, t: -64, th: 11, top: 46, bot: 40, fb: 0.12, rr: 0.42, ny: 2 };
    const fc = 'rgba(214,214,180,0.85)', bar = 'rgba(16,22,34,0.85)';
    reg('sergeant', fish({
      b, body: [[0, '#b8a21e'], [0.25, '#dccd5a'], [0.5, '#eef0de'], [1, '#ffffff']], edge: 'rgba(40,40,30,0.45)', sheen: 0.38,
      tail: { shape: 'fork', L: 44, s: 36, fill: fc, rays: 'rgba(60,60,40,0.22)', edge: 'rgba(40,40,40,0.5)' },
      fins: [
        { x0: 32, x1: -48, h: 24, spines: 8, split: 0.55, fill: 'rgba(200,190,120,0.9)', rays: 'rgba(60,60,40,0.25)' },
        { x0: -10, x1: -44, h: 22, shape: 'back', bottom: true, fill: fc },
        { x0: 20, x1: 6, h: 18, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => { bars(ctx, [50, 26, 2, -22, -46], 10, bar, 5); scales(ctx, -64, 76, -44, 38, 8, 'rgba(60,60,40,0.12)', 0.7, 'rgba(255,255,255,0.25)'); },
      gill: [56, 28, 30, 'rgba(40,40,30,0.4)', 10],
      front: [{ k: 'pad', x: 50, y: 12, ang: 2.5, len: 22, w: 8, fill: fc }],
      eye: [68, -8, 6.2, '#e8e4c0'],
      mouth: [84, 4, 80, 8, 75, 7],
    }), [-115, 86, -64, 48]);
  }
  {
    const b = { n: 112, t: -74, th: 10, top: 32, bot: 28, fb: 0.3, rr: 0.38, ny: 6 };
    const fc = 'rgba(40,150,130,0.9)';
    reg('wrasse', fish({
      b, body: [[0, '#126a5c'], [0.3, '#22a084'], [0.6, '#58c8a2'], [1, '#a8e8cc']], edge: 'rgba(10,50,40,0.5)', sheen: 0.38,
      tail: { shape: 'lunate', L: 40, s: 34, fill: [[0, '#1a6a8a'], [0.5, '#2a9aa0'], [1, '#1a6a8a']], rays: 'rgba(10,40,50,0.25)', edge: 'rgba(120,220,255,0.5)' },
      fins: [
        { x0: 30, x1: -64, h: 18, shape: 'low', fill: fc, rays: 'rgba(10,50,40,0.25)', edge: 'rgba(120,220,255,0.6)' },
        { x0: -14, x1: -62, h: 16, shape: 'low', bottom: true, fill: fc, edge: 'rgba(120,220,255,0.6)' },
      ],
      pat: ctx => {
        scales(ctx, -74, 70, -32, 28, 8, 'rgba(40,90,200,0.35)', 1.1, 'rgba(200,255,240,0.2)');
        stripe(ctx, [[110, 4], [80, -2], [60, -4]], 2, 'rgba(255,220,120,0.5)');
      },
      gill: [62, 20, 22, 'rgba(10,50,40,0.45)', 9],
      front: [{ k: 'pad', x: 56, y: 10, ang: 2.4, len: 26, w: 10, fill: 'rgba(80,200,220,0.85)' }],
      eye: [74, -10, 5.6, '#ffd890', { irisEdge: '#b06020' }],
      mouth: [112, 6, 108, 9, 104, 8],
    }), [-120, 114, -59, 42]);
  }

  // ---- Frostveil Fjord ----
  {
    const b = { n: 100, t: -78, th: 8, top: 28, bot: 24, fb: 0.14, rr: 0.4, ny: 3 };
    const fc = 'rgba(170,180,170,0.85)';
    reg('capelin', fish({
      b, body: [[0, '#344c32'], [0.3, '#6e8a5c'], [0.55, '#c4d0c2'], [1, '#f2f6f2']], edge: 'rgba(30,45,30,0.45)', sheen: 0.4,
      tail: { shape: 'fork', L: 44, s: 30, fill: fc, rays: 'rgba(40,60,40,0.25)' },
      fins: [
        { x0: -10, x1: -30, h: 20, shape: 'peak', fill: fc },
        { x0: -56, x1: -64, h: 8, shape: 'round', fill: fc },
        { x0: -28, x1: -58, h: 16, shape: 'back', bottom: true, fill: fc },
        { x0: 6, x1: -8, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => { scales(ctx, -78, 90, -28, 24, 5.5, 'rgba(40,60,40,0.2)', 0.6, 'rgba(255,255,255,0.32)'); lateral(ctx, b, 'rgba(40,60,50,0.35)'); },
      gill: [68, 18, 20, 'rgba(40,60,40,0.4)', 8],
      front: [{ k: 'pad', x: 60, y: 10, ang: 2.6, len: 22, w: 8, fill: fc }],
      eye: [84, -5, 5.8, '#dfe6dc'],
      mouth: [100, 4, 94, 7, 88, 7],
    }), [-127, 102, -39, 38]);
  }
  {
    const b = { n: 102, t: -78, th: 9, top: 38, bot: 34, fb: 0.16, rr: 0.4, ny: 6 };
    const fc = '#4c545c';
    reg('haddock', fish({
      b, body: [[0, '#2e3338'], [0.25, '#545c64'], [0.55, '#b0b8be'], [1, '#e8ecee']], edge: 'rgba(30,35,40,0.5)', sheen: 0.3,
      tail: { shape: 'notch', L: 42, s: 32, fill: [[0, '#3a4048'], [0.5, '#5c646c'], [1, '#3a4048']], rays: 'rgba(20,20,25,0.3)' },
      fins: [
        { x0: 34, x1: 14, h: 36, shape: 'peak', fill: fc, rays: 'rgba(20,20,25,0.3)' },
        { x0: 4, x1: -26, h: 22, shape: 'round', fill: fc },
        { x0: -36, x1: -60, h: 20, shape: 'round', fill: fc },
        { x0: 10, x1: -24, h: 16, shape: 'low', bottom: true, fill: 'rgba(130,138,146,0.85)' },
        { x0: -32, x1: -58, h: 14, shape: 'low', bottom: true, fill: 'rgba(130,138,146,0.85)' },
      ],
      pat: ctx => {
        stripe(ctx, [[-78, -2], [-20, -10], [40, -16], [80, -10]], 2.2, 'rgba(20,20,20,0.85)');
        // the devil's thumbprint
        ctx.fillStyle = 'rgba(16,18,20,0.85)'; ctx.beginPath(); ctx.ellipse(48, -6, 9, 11, -0.3, 0, TAU); ctx.fill();
      },
      gill: [70, 22, 24, 'rgba(30,35,40,0.45)', 10],
      front: [{ k: 'pad', x: 62, y: 12, ang: 2.6, len: 26, w: 9, fill: 'rgba(110,118,124,0.92)' }],
      eye: [86, -8, 6, '#cfd6da'],
      mouth: [102, 6, 96, 12, 88, 11],
      top: (ctx, t) => { ctx.strokeStyle = 'rgba(80,80,80,0.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(94, 16); ctx.quadraticCurveTo(94, 22, 91 + Math.sin(t * 2), 26); ctx.stroke(); },
    }), [-125, 104, -60, 41]);
  }
  {
    const b = { n: 104, t: -80, th: 7, top: 32, bot: 28, fb: 0.14, rr: 0.36, ny: 4 };
    const fc = 'rgba(80,120,120,0.85)';
    reg('mackerel', fish({
      b, body: [[0, '#163f42'], [0.25, '#2a7a76'], [0.48, '#8fc0b8'], [0.6, '#d8e6e4'], [1, '#f4f8f8']], edge: 'rgba(10,40,40,0.45)', sheen: 0.42,
      tail: { shape: 'fork', L: 46, s: 34, fill: [[0, '#1a3a40'], [0.5, '#3a6a6e'], [1, '#1a3a40']], rays: 'rgba(10,30,30,0.3)' },
      fins: [
        { x0: 34, x1: 8, h: 26, shape: 'peak', fill: fc },
        { x0: -14, x1: -32, h: 18, shape: 'peak', fill: fc },
        { x0: -14, x1: -34, h: 16, shape: 'peak', bottom: true, fill: fc },
        { x0: 34, x1: 22, h: 12, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        // the zebra stripes across the back
        ctx.strokeStyle = 'rgba(8,20,22,0.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        for (let i = 0; i < 15; i++) {
          const x = 70 - i * 10;
          ctx.beginPath(); ctx.moveTo(x, -34); ctx.bezierCurveTo(x - 6, -26, x + 4, -18, x - 4, -8); ctx.stroke();
        }
        ctx.fillStyle = lg(ctx, 0, -2, 0, 20, [[0, 'rgba(180,210,255,0.25)'], [0.5, 'rgba(255,220,250,0.2)'], [1, 'rgba(200,255,230,0)']]);
        ctx.fillRect(-80, -2, 190, 22);
      },
      over: ctx => {
        // finlets along the back and belly toward the tail
        ctx.fillStyle = 'rgba(70,110,110,0.9)';
        for (let i = 0; i < 4; i++) {
          const x = -40 - i * 9;
          ctx.beginPath(); ctx.moveTo(x, edgeY(b, x) + 2); ctx.lineTo(x - 5, edgeY(b, x - 5) - 6); ctx.lineTo(x - 6, edgeY(b, x - 6) + 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(x, edgeY(b, x, true) - 2); ctx.lineTo(x - 5, edgeY(b, x - 5, true) + 6); ctx.lineTo(x - 6, edgeY(b, x - 6, true) - 2); ctx.fill();
        }
      },
      gill: [72, 20, 22, 'rgba(20,50,50,0.4)', 9],
      front: [{ k: 'pad', x: 64, y: 8, ang: 2.65, len: 24, w: 8, fill: fc }],
      eye: [88, -6, 6, '#dfe8e4'],
      mouth: [104, 4, 98, 8, 92, 7],
    }), [-131, 106, -47, 43]);
  }
  {
    const b = { n: 104, t: -80, th: 9, top: 36, bot: 32, fb: 0.18, rr: 0.4, ny: 7 };
    const fc = '#5a6038';
    reg('pollock', fish({
      b, body: [[0, '#343e22'], [0.28, '#66703e'], [0.55, '#b4b486'], [1, '#ecead8']], edge: 'rgba(40,45,20,0.5)', sheen: 0.3,
      tail: { shape: 'notch', L: 44, s: 32, fill: [[0, '#3e4626'], [0.5, '#6a7046'], [1, '#3e4626']], rays: 'rgba(30,30,15,0.3)' },
      fins: [
        { x0: 36, x1: 14, h: 28, shape: 'peak', fill: fc },
        { x0: 6, x1: -24, h: 22, shape: 'round', fill: fc },
        { x0: -34, x1: -60, h: 18, shape: 'round', fill: fc },
        { x0: 10, x1: -24, h: 15, shape: 'low', bottom: true, fill: 'rgba(140,140,100,0.85)' },
        { x0: -32, x1: -58, h: 13, shape: 'low', bottom: true, fill: 'rgba(140,140,100,0.85)' },
      ],
      pat: ctx => { scales(ctx, -80, 90, -34, 30, 7, 'rgba(60,60,30,0.16)', 0.7, 'rgba(255,250,220,0.2)'); stripe(ctx, [[-78, 2], [-20, -6], [40, -12], [80, -6]], 2, 'rgba(230,230,200,0.5)'); },
      gill: [72, 22, 24, 'rgba(40,45,20,0.45)', 10],
      front: [{ k: 'pad', x: 64, y: 12, ang: 2.6, len: 24, w: 8, fill: 'rgba(130,130,90,0.92)' }],
      eye: [88, -8, 5.8, '#d8d4a8'],
      mouth: [106, 10, 98, 12, 90, 9, 'rgba(40,40,20,0.65)', 1.8],
    }), [-129, 108, -50, 43]);
  }
  {
    const b = { n: 90, t: -70, th: 10, top: 46, bot: 40, fb: 0.14, rr: 0.42, ny: 2 };
    const fc = '#d8402c';
    reg('redfish', fish({
      b, body: [[0, '#981818'], [0.3, '#d23228'], [0.6, '#ee6a48'], [1, '#f8b4a0']], edge: 'rgba(90,10,10,0.5)', sheen: 0.32,
      tail: { shape: 'notch', L: 40, s: 34, fill: [[0, '#b02a20'], [0.5, '#e05a40'], [1, '#b02a20']], rays: 'rgba(90,10,10,0.3)' },
      fins: [
        { x0: 34, x1: -52, h: 30, spines: 11, split: 0.6, fill: fc, rays: 'rgba(90,10,10,0.3)' },
        { x0: -14, x1: -46, h: 24, shape: 'back', bottom: true, fill: fc },
        { x0: 22, x1: 8, h: 20, shape: 'tri', bottom: true, fill: '#e05a40' },
      ],
      pat: ctx => { scales(ctx, -70, 80, -44, 38, 8, 'rgba(120,20,10,0.25)', 0.8, 'rgba(255,220,200,0.25)'); },
      over: ctx => {
        // spines on the gill cover
        ctx.strokeStyle = 'rgba(120,20,10,0.6)'; ctx.lineWidth = 1.4;
        for (const [x, y] of [[54, -14], [50, -6], [48, 4]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y - 2); ctx.stroke(); }
      },
      gill: [60, 26, 28, 'rgba(100,15,10,0.45)', 10],
      front: [{ k: 'pad', x: 54, y: 12, ang: 2.5, len: 26, w: 9, fill: 'rgba(240,110,80,0.9)' }],
      eye: [72, -10, 9, '#1a1414', { irisEdge: '#3a2020', pupil: 0.72 }],
      mouth: [90, 4, 85, 10, 78, 9, 'rgba(90,10,10,0.6)', 1.6],
    }), [-116, 92, -70, 50]);
  }

  // ---- Dragonmere Sanctum ----
  {
    const b = { n: 96, t: -72, th: 9, top: 26, bot: 30, fb: 0.1, rr: 0.4, ny: -3 };
    const fc = 'rgba(255,190,110,0.7)';
    reg('medaka', fish({
      b, body: [[0, '#e08a22'], [0.3, '#f6aa40'], [0.6, '#ffd08a'], [1, '#fff2d6']], edge: 'rgba(140,70,10,0.45)', sheen: 0.4,
      tail: { shape: 'square', L: 36, s: 28, fill: fc, rays: 'rgba(170,90,20,0.25)' },
      fins: [
        { x0: -44, x1: -56, h: 16, shape: 'round', fill: fc },
        { x0: 0, x1: -56, h: 18, shape: 'low', bottom: true, fill: fc, rays: 'rgba(170,90,20,0.22)' },
      ],
      pat: ctx => { scales(ctx, -72, 86, -26, 30, 6.5, 'rgba(170,90,20,0.2)', 0.7, 'rgba(255,255,230,0.3)'); stripe(ctx, [[-70, 0], [0, -2], [70, -2]], 1.2, 'rgba(200,120,40,0.4)'); },
      gill: [68, 16, 22, 'rgba(160,80,20,0.4)', 8],
      front: [{ k: 'pad', x: 60, y: 6, ang: 2.5, len: 20, w: 7, fill: fc }],
      eye: [80, -6, 8.2, '#f6f2e0', { irisEdge: '#c0b080', ring: 'rgba(120,100,60,0.4)' }],
      mouth: [96, -4, 92, -1, 87, -2],
    }), [-113, 98, -36, 44]);
  }
  {
    const b = { n: 86, t: -66, th: 10, top: 44, bot: 40, fb: 0.12, rr: 0.42, ny: 2 };
    const fc = 'rgba(230,180,190,0.85)';
    reg('bitterling', fish({
      b, body: [[0, '#5e4280'], [0.3, '#b464a0'], [0.6, '#ee9cbc'], [1, '#fbe2ec']], edge: 'rgba(70,30,60,0.45)', sheen: 0.45,
      tail: { shape: 'fork', L: 40, s: 32, fill: fc, rays: 'rgba(120,50,80,0.25)', edge: 'rgba(230,50,70,0.6)' },
      fins: [
        { x0: 10, x1: -38, h: 26, shape: 'round', fill: fc, edge: 'rgba(230,40,60,0.8)', ew: 2 },
        { x0: -6, x1: -46, h: 22, shape: 'round', bottom: true, fill: fc, edge: 'rgba(230,40,60,0.8)', ew: 2 },
        { x0: 22, x1: 8, h: 16, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        scales(ctx, -66, 76, -42, 38, 7, 'rgba(110,50,90,0.2)', 0.8, 'rgba(255,230,255,0.3)');
        stripe(ctx, [[-66, 0], [-30, -2], [6, -2]], 6, 'rgba(60,200,190,0.85)');
        ctx.fillStyle = lg(ctx, -66, -40, 80, 40, [[0, 'rgba(160,200,255,0.2)'], [0.5, 'rgba(255,160,220,0.15)'], [1, 'rgba(200,255,220,0.15)']]); ctx.fillRect(-70, -50, 160, 100);
      },
      gill: [58, 26, 28, 'rgba(80,40,70,0.4)', 10],
      front: [{ k: 'pad', x: 52, y: 12, ang: 2.5, len: 22, w: 8, fill: fc }],
      eye: [70, -8, 6.4, '#f8d0d8', { irisEdge: '#d03050' }],
      mouth: [86, 4, 82, 8, 77, 7],
    }), [-112, 88, -63, 49]);
  }
  {
    const b = { n: 98, t: -76, th: 8, top: 28, bot: 26, fb: 0.14, rr: 0.4, ny: 3 };
    const red = 'rgba(230,50,50,0.9)';
    reg('whitecloud', fish({
      b, body: [[0, '#4e3e22'], [0.3, '#86703e'], [0.6, '#c8a868'], [1, '#f0e0c0']], edge: 'rgba(60,40,15,0.5)', sheen: 0.34,
      tail: { shape: 'fork', L: 40, s: 30, fill: [[0, 'rgba(255,220,120,0.6)'], [0.5, red], [1, 'rgba(255,220,120,0.6)']], rays: 'rgba(120,30,20,0.25)' },
      fins: [
        { x0: -8, x1: -34, h: 24, shape: 'round', fill: 'rgba(255,200,90,0.85)', edge: red, ew: 2.4 },
        { x0: -22, x1: -50, h: 20, shape: 'round', bottom: true, fill: 'rgba(255,200,90,0.85)', edge: red, ew: 2.4 },
        { x0: 10, x1: -4, h: 14, shape: 'tri', bottom: true, fill: 'rgba(255,220,140,0.85)' },
      ],
      pat: ctx => {
        stripe(ctx, [[-76, 2], [0, -2], [80, -4]], 5, 'rgba(255,235,170,0.9)');
        stripe(ctx, [[-76, 7], [0, 4], [80, 2]], 2.6, 'rgba(40,24,10,0.6)');
        ctx.fillStyle = '#e02a2a'; ctx.beginPath(); ctx.ellipse(-70, 2, 5, 6, 0, 0, TAU); ctx.fill();
      },
      gill: [68, 18, 20, 'rgba(60,40,15,0.45)', 8],
      front: [{ k: 'pad', x: 60, y: 8, ang: 2.6, len: 18, w: 6, fill: 'rgba(255,220,160,0.8)' }],
      eye: [84, -4, 5.8, '#f0d890'],
      mouth: [98, 3, 93, 6, 88, 5],
    }), [-121, 100, -44, 38]);
  }
  {
    const b = { n: 102, t: -78, th: 8, top: 32, bot: 28, fb: 0.14, rr: 0.4, ny: 4 };
    const fc = 'rgba(160,160,110,0.88)';
    reg('ayu', fish({
      b, body: [[0, '#40502a'], [0.28, '#7c8c50'], [0.55, '#d0cc9c'], [1, '#f2f0e0']], edge: 'rgba(40,45,20,0.45)', sheen: 0.34,
      tail: { shape: 'fork', L: 44, s: 32, fill: fc, rays: 'rgba(50,50,25,0.25)' },
      fins: [
        { x0: 14, x1: -22, h: 34, shape: 'peak', fill: fc, rays: 'rgba(50,50,25,0.25)', edge: 'rgba(240,180,60,0.6)' },
        { x0: -54, x1: -62, h: 9, shape: 'round', fill: 'rgba(240,200,80,0.9)' },
        { x0: -30, x1: -56, h: 18, shape: 'back', bottom: true, fill: fc },
        { x0: 8, x1: -6, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        scales(ctx, -78, 90, -30, 28, 5, 'rgba(60,60,30,0.16)', 0.6, 'rgba(255,255,230,0.25)');
        ctx.fillStyle = 'rgba(255,200,40,0.85)'; ctx.beginPath(); ctx.ellipse(56, -2, 9, 7, 0.2, 0, TAU); ctx.fill();
      },
      gill: [70, 18, 22, 'rgba(40,45,20,0.4)', 9],
      front: [{ k: 'pad', x: 62, y: 10, ang: 2.6, len: 22, w: 7, fill: fc }],
      eye: [86, -6, 5.8, '#e6dcb0'],
      mouth: [102, 6, 96, 9, 90, 8],
    }), [-127, 104, -57, 40]);
  }
  {
    const b = { n: 80, t: -64, th: 10, top: 40, bot: 40, fb: 0.12, rr: 0.44, ny: 2 };
    const lace = 'rgba(200,190,170,0.75)';
    const laceFin = seed => (at, ctx) => { const p = at(0.5, 0.5); pearls(ctx, seed, 18, p[0] - 30, p[0] + 30, p[1] - 14, p[1] + 14, 1, 1.8); };
    reg('gourami', fish({
      b, body: [[0, '#6e5e50'], [0.35, '#a89888'], [0.6, '#d4c8ba'], [0.82, '#e88a5a'], [1, '#f06a34']], edge: 'rgba(60,45,30,0.45)', sheen: 0.32,
      tail: { shape: 'round', L: 42, s: 32, fill: lace, rays: 'rgba(80,60,40,0.22)', deco: (ctx, L, S) => pearls(ctx, 171, 26, -L, 0, -S, S, 1, 2) },
      fins: [
        { x0: -20, x1: -50, h: 26, shape: 'round', fill: lace, deco: laceFin(172) },
        { x0: 10, x1: -58, h: 30, shape: 'low', bottom: true, fill: lace, edge: 'rgba(240,120,60,0.6)', deco: laceFin(173) },
      ],
      pat: ctx => {
        pearls(ctx, 174, 120, -64, 76, -40, 36, 1, 2.1);
        stripe(ctx, [[-60, 2], [-30, 6], [0, 0], [30, 4], [56, -2]], 2.2, 'rgba(40,30,20,0.6)');
      },
      under: (ctx, t) => {
        // the long thread-like feelers
        ctx.strokeStyle = 'rgba(245,190,140,0.75)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
        for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(36, 30); ctx.bezierCurveTo(30, 48, 10 + k * 6, 56 + Math.sin(t * 1.6 + k) * 4, -22 - k * 8, 54 + Math.sin(t * 1.3 + k) * 6); ctx.stroke(); }
      },
      gill: [54, 26, 30, 'rgba(60,45,30,0.4)', 10],
      front: [{ k: 'pad', x: 48, y: 10, ang: 2.5, len: 20, w: 7, fill: 'rgba(230,200,170,0.7)' }],
      eye: [64, -8, 6, '#f0d8a8'],
      mouth: [80, 2, 77, 5, 72, 4],
    }), [-107, 82, -49, 62]);
  }
  {
    const b = { n: 92, t: -70, th: 9, top: 30, bot: 28, fb: 0.14, rr: 0.4, ny: 3 };
    const orange = 'rgba(255,130,50,0.92)';
    const banded = (at, c) => { const p = at(0.5, 0.5); c.strokeStyle = 'rgba(30,20,20,0.75)'; c.lineWidth = 2.4; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(p[0] - 30, p[1] + i * 7); c.lineTo(p[0] + 30, p[1] + i * 7 - 4); c.stroke(); } };
    reg('danio', fish({
      b, body: [[0, '#141c34'], [0.35, '#22305a'], [0.65, '#34466e'], [0.85, '#e0703a'], [1, '#f08a4a']], edge: 'rgba(10,10,30,0.55)', sheen: 0.3,
      tail: { shape: 'round', L: 36, s: 28, fill: [[0, 'rgba(255,150,70,0.85)'], [0.5, 'rgba(255,190,120,0.7)'], [1, 'rgba(255,150,70,0.85)']], rays: 'rgba(120,50,20,0.25)', deco: (ctx, L, S) => { ctx.fillStyle = 'rgba(30,20,20,0.7)'; ctx.fillRect(-L * 0.55, -S, 4, S * 2); ctx.fillRect(-L * 0.9, -S, 4, S * 2); } },
      fins: [
        { x0: -24, x1: -48, h: 22, shape: 'round', fill: orange, deco: banded },
        { x0: -14, x1: -48, h: 20, shape: 'round', bottom: true, fill: orange, deco: banded },
        { x0: 14, x1: 0, h: 16, shape: 'tri', bottom: true, fill: orange },
      ],
      pat: ctx => {
        const rnd = seeded(181);
        for (let i = 0; i < 40; i++) {
          const x = -66 + rnd() * 140, y = -24 + rnd() * 34, r = 1.4 + rnd() * 2.4;
          circle(ctx, x, y, r); ctx.fillStyle = 'rgba(255,214,120,0.92)'; ctx.fill();
          circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.4); ctx.fillStyle = 'rgba(255,255,230,0.95)'; ctx.fill();
        }
      },
      gill: [68, 18, 20, 'rgba(10,10,30,0.4)', 8],
      front: [{ k: 'pad', x: 60, y: 8, ang: 2.55, len: 18, w: 6, fill: 'rgba(255,160,90,0.8)' }],
      eye: [80, -5, 6.2, '#ffd890', { irisEdge: '#c06020' }],
      mouth: [92, 3, 88, 6, 83, 5],
    }), [-107, 94, -40, 39]);
  }

  // ---- Sirensong Cove ----
  {
    const b = { n: 84, t: -64, th: 12, top: 48, bot: 42, fb: 0.12, rr: 0.42, ny: 2 };
    const fc = '#ff6a14';
    reg('garibaldi', fish({
      b, body: [[0, '#d8420a'], [0.3, '#ff6414'], [0.65, '#ff8a2c'], [1, '#ffae5a']], edge: 'rgba(120,30,0,0.5)', sheen: 0.4,
      tail: { shape: 'round', L: 40, s: 36, fill: [[0, '#e85010'], [0.5, '#ff8030'], [1, '#e85010']], rays: 'rgba(130,40,0,0.3)' },
      fins: [
        { x0: 32, x1: -50, h: 28, spines: 9, split: 0.5, softH: 0.9, fill: fc, rays: 'rgba(130,40,0,0.3)' },
        { x0: -10, x1: -46, h: 28, shape: 'round', bottom: true, fill: fc, rays: 'rgba(130,40,0,0.3)' },
        { x0: 22, x1: 8, h: 20, shape: 'tri', bottom: true, fill: '#ff7a24' },
      ],
      pat: ctx => scales(ctx, -64, 76, -46, 40, 8.5, 'rgba(150,40,0,0.25)', 0.9, 'rgba(255,230,190,0.3)'),
      gill: [56, 30, 32, 'rgba(130,40,0,0.45)', 10],
      front: [{ k: 'pad', x: 50, y: 12, ang: 2.5, len: 24, w: 9, fill: 'rgba(255,140,70,0.92)' }],
      eye: [68, -10, 6.4, '#ffd6a0', { irisEdge: '#c05010' }],
      mouth: [84, 6, 80, 10, 75, 9, 'rgba(120,30,0,0.6)', 1.8],
    }), [-105, 86, -69, 55]);
  }
  {
    const b = { n: 102, t: -78, th: 8, top: 30, bot: 28, fb: 0.14, rr: 0.4, ny: 3 };
    const fc = 'rgba(150,180,195,0.85)';
    reg('sardine', fish({
      b, body: [[0, '#163e5e'], [0.28, '#33708c'], [0.5, '#c4d8e2'], [1, '#f6fafc']], edge: 'rgba(15,40,60,0.45)', sheen: 0.5,
      tail: { shape: 'fork', L: 44, s: 32, fill: [[0, '#2a5068'], [0.5, '#7aa0b0'], [1, '#2a5068']], rays: 'rgba(15,40,60,0.25)' },
      fins: [
        { x0: 6, x1: -18, h: 22, shape: 'peak', fill: fc },
        { x0: -38, x1: -58, h: 14, shape: 'back', bottom: true, fill: fc },
        { x0: 6, x1: -8, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        scales(ctx, -78, 90, -30, 28, 6, 'rgba(30,70,90,0.16)', 0.6, 'rgba(255,255,255,0.4)');
        for (let i = 0; i < 6; i++) { circle(ctx, 54 - i * 12, -10 + i * 0.6, 2.6); ctx.fillStyle = 'rgba(20,40,60,0.75)'; ctx.fill(); }
        ctx.fillStyle = lg(ctx, 0, -6, 0, 14, [[0, 'rgba(200,230,255,0.3)'], [1, 'rgba(255,220,240,0)']]); ctx.fillRect(-80, -6, 190, 20);
      },
      gill: [70, 20, 22, 'rgba(20,50,70,0.4)', 9],
      front: [{ k: 'pad', x: 62, y: 8, ang: 2.65, len: 20, w: 7, fill: fc }],
      eye: [86, -5, 6, '#e6eef2'],
      mouth: [102, 3, 96, 7, 90, 6],
    }), [-127, 104, -43, 41]);
  }
  {
    const b = { n: 86, t: -66, th: 10, top: 46, bot: 40, fb: 0.16, rr: 0.42, ny: 4 };
    const fc = 'rgba(150,160,170,0.88)';
    reg('seabream', fish({
      b, body: [[0, '#465868'], [0.28, '#94a4b0'], [0.55, '#dce4ea'], [1, '#f6f8fa']], edge: 'rgba(40,50,60,0.45)', sheen: 0.46,
      tail: { shape: 'fork', L: 42, s: 34, fill: [[0, '#4e5a66'], [0.5, '#8a96a0'], [1, '#4e5a66']], rays: 'rgba(30,40,50,0.25)', edge: 'rgba(30,30,40,0.6)' },
      fins: [
        { x0: 30, x1: -52, h: 24, spines: 10, split: 0.6, fill: fc, rays: 'rgba(40,50,60,0.25)' },
        { x0: -14, x1: -46, h: 20, shape: 'back', bottom: true, fill: fc },
        { x0: 22, x1: 8, h: 18, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        ctx.strokeStyle = 'rgba(60,70,90,0.25)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-66, -28 + i * 9); ctx.quadraticCurveTo(0, -36 + i * 10, 70, -26 + i * 8); ctx.stroke(); }
        // the gold diadem between the eyes
        stripe(ctx, [[60, -30], [70, -20], [80, -8]], 5, 'rgba(240,200,70,0.95)');
      },
      over: ctx => { ctx.fillStyle = 'rgba(30,30,40,0.8)'; ctx.beginPath(); ctx.ellipse(54, -18, 5, 4, 0, 0, TAU); ctx.fill(); },
      gill: [58, 26, 28, 'rgba(40,50,60,0.45)', 10],
      front: [{ k: 'pad', x: 52, y: 12, ang: 2.5, len: 24, w: 8, fill: fc }],
      eye: [70, -10, 6.4, '#e0e6ea'],
      mouth: [86, 6, 82, 11, 76, 10],
    }), [-114, 88, -64, 49]);
  }
  {
    const b = { n: 102, t: -80, th: 10, top: 34, bot: 30, fb: 0.08, rr: 0.38, ny: 5, k: 0.98 };
    const fc = 'rgba(120,130,140,0.88)';
    reg('mullet', fish({
      b, body: [[0, '#36424c'], [0.3, '#74808a'], [0.6, '#c6ced4'], [1, '#f0f3f5']], edge: 'rgba(30,40,50,0.45)', sheen: 0.38,
      tail: { shape: 'fork', L: 44, s: 32, fill: [[0, '#3e4a54'], [0.5, '#7a868e'], [1, '#3e4a54']], rays: 'rgba(30,40,50,0.25)' },
      fins: [
        { x0: 22, x1: 6, h: 24, shape: 'peak', fill: fc },
        { x0: -32, x1: -50, h: 20, shape: 'peak', fill: fc },
        { x0: -30, x1: -54, h: 18, shape: 'peak', bottom: true, fill: fc },
        { x0: 18, x1: 4, h: 14, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        ctx.strokeStyle = 'rgba(40,50,60,0.45)'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 6; i++) { const y = -26 + i * 8; ctx.beginPath(); ctx.moveTo(-80, y + 4); ctx.quadraticCurveTo(0, y - 2, 90, y + 2); ctx.stroke(); }
        scales(ctx, -80, 90, -32, 28, 8, 'rgba(50,60,70,0.14)', 0.7, 'rgba(255,255,255,0.3)');
      },
      gill: [72, 22, 24, 'rgba(30,40,50,0.45)', 10],
      front: [{ k: 'pad', x: 64, y: 0, ang: 2.7, len: 22, w: 7, fill: fc }],
      eye: [88, -6, 6, '#d8dee2', { ring: 'rgba(200,180,120,0.6)' }],
      mouth: [102, 8, 98, 11, 92, 10],
    }), [-129, 104, -48, 41]);
  }
  /* ================= RARE ================= */

  // ---- Mistwillow Pond ----
  {
    const b = { n: 104, t: -80, th: 10, top: 34, bot: 30, fb: 0.16, rr: 0.38, ny: 4 };
    const fc = 'rgba(150,162,142,0.9)', dk = 'rgba(30,38,30,0.72)';
    const rows = (at, ctx) => { ctx.fillStyle = dk; for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const p = at(0.06 + i * 0.12, 0.22 + r * 0.24); circle(ctx, p[0], p[1], 1.7); ctx.fill(); } };
    reg('zander', fish({
      b, body: [[0, '#2c3a2c'], [0.28, '#5c6e56'], [0.55, '#b6c2ae'], [1, '#eef2ea']], edge: 'rgba(30,40,30,0.5)', sheen: 0.32,
      tail: { shape: 'fork', L: 46, s: 34, fill: fc, rays: 'rgba(40,50,40,0.3)', deco: (ctx, L, S) => { ctx.fillStyle = dk; for (let r = 0; r < 4; r++) for (let i = -3; i <= 3; i++) { circle(ctx, -L * (0.22 + r * 0.2), i * S * (0.1 + r * 0.06), 1.6); ctx.fill(); } } },
      fins: [
        { x0: 38, x1: -4, h: 30, spines: 12, split: 0.92, softH: 0.6, fill: fc, rays: 'rgba(40,50,40,0.3)', deco: rows },
        { x0: -10, x1: -50, h: 24, shape: 'round', fill: fc, rays: 'rgba(40,50,40,0.3)', deco: rows },
        { x0: -24, x1: -54, h: 20, shape: 'back', bottom: true, fill: fc },
        { x0: 26, x1: 10, h: 18, shape: 'tri', bottom: true, fill: 'rgba(206,206,186,0.9)' },
      ],
      pat: ctx => {
        bars(ctx, [58, 32, 6, -20, -46, -70], 12, 'rgba(30,42,30,0.3)', 8, -40, 4);
        scales(ctx, -80, 92, -34, 30, 6.5, 'rgba(40,60,40,0.16)', 0.7, 'rgba(255,255,255,0.22)');
        lateral(ctx, b, 'rgba(40,50,40,0.35)');
      },
      gill: [74, 22, 24, 'rgba(30,40,30,0.45)', 10],
      front: [{ k: 'pad', x: 66, y: 12, ang: 2.6, len: 24, w: 8, fill: fc, rays: 'rgba(40,50,40,0.3)' }],
      // the glassy, light-gathering eye that lets it hunt at dusk
      eye: [88, -8, 7, '#d4e6e0', { irisEdge: '#6a948a', ring: 'rgba(190,230,230,0.55)', pupil: 0.5 }],
      top: ctx => {
        line(ctx, [104, 6, 96, 14, 82, 12], 'rgba(30,36,28,0.7)', 1.8);
        ctx.fillStyle = '#f6f2e4';
        for (const x of [100, 94]) { ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x - 1.6, 13); ctx.lineTo(x - 3, 8.6); ctx.fill(); }
      },
    }), [-131, 106, -59, 43]);
  }
  {
    const b = { n: 122, t: -86, th: 10, top: 30, bot: 28, fb: 0.24, rr: 0.32, ny: 4, k: 0.92 };
    const rust = 'rgba(176,112,70,0.92)', sp = 'rgba(70,40,20,0.7)';
    const dots = seed => (at, ctx) => { const a = at(0.15, 0.1), z = at(0.85, 0.85); spots(ctx, seed, 16, Math.min(a[0], z[0]) - 4, Math.max(a[0], z[0]) + 4, Math.min(a[1], z[1]), Math.max(a[1], z[1]), 1.4, 2.6, sp); };
    reg('muskie', fish({
      b, body: [[0, '#3a4828'], [0.3, '#7a8a56'], [0.6, '#d2d0a4'], [1, '#f4f0dc']], edge: 'rgba(30,40,20,0.5)', sheen: 0.3,
      tail: { shape: 'fork', L: 48, s: 36, fill: [[0, '#8a5a34'], [0.5, '#c08452'], [1, '#8a5a34']], rays: 'rgba(60,30,10,0.3)', deco: (ctx, L, S) => spots(ctx, 211, 30, -L, -6, -S, S, 1.4, 2.6, sp) },
      fins: [
        { x0: -50, x1: -80, h: 28, shape: 'round', fill: rust, rays: 'rgba(60,30,10,0.3)', deco: dots(212) },
        { x0: -54, x1: -82, h: 24, shape: 'round', bottom: true, fill: rust, deco: dots(213) },
        { x0: -6, x1: -22, h: 16, shape: 'tri', bottom: true, fill: rust },
      ],
      pat: ctx => {
        // tiger bars, broken and wavering
        const rnd = seeded(214);
        ctx.fillStyle = 'rgba(38,50,24,0.5)';
        for (let i = 0; i < 15; i++) {
          const x = 104 - i * 13 + rnd() * 4, w = 4 + rnd() * 3, y1 = 4 + rnd() * 14;
          ctx.beginPath(); ctx.moveTo(x + w, -40); ctx.bezierCurveTo(x + w - 4, -20, x + w + 3, -6, x + w - 2, y1); ctx.lineTo(x - w - 2, y1 - 3); ctx.bezierCurveTo(x - w + 2, -6, x - w - 4, -20, x - w, -40); ctx.fill();
        }
        scales(ctx, -86, 110, -30, 26, 6, 'rgba(40,50,24,0.15)', 0.7, 'rgba(255,250,220,0.2)');
      },
      gill: [84, 20, 22, 'rgba(40,46,24,0.5)', 10],
      front: [{ k: 'pad', x: 76, y: 12, ang: 2.65, len: 24, w: 8, fill: rust }],
      eye: [102, -6, 5.6, '#ead88e', { irisEdge: '#9a7a20' }],
      top: ctx => {
        line(ctx, [122, 6, 108, 10, 94, 9], 'rgba(30,30,15,0.7)', 1.6);
        ctx.fillStyle = '#f6f2e4';
        for (const x of [116, 110, 104]) { ctx.beginPath(); ctx.moveTo(x, 7); ctx.lineTo(x - 1.4, 11); ctx.lineTo(x - 2.8, 7.4); ctx.fill(); }
      },
    }), [-140, 124, -46, 45]);
  }
  {
    const b = { n: 96, t: -76, th: 10, top: 38, bot: 32, fb: 0.12, rr: 0.4, ny: 3 };
    const fc = 'rgba(255,120,56,0.92)';
    reg('orfe', fish({
      b, body: [[0, '#c0520e'], [0.3, '#f0862a'], [0.6, '#ffbe5e'], [1, '#fff0cc']], edge: 'rgba(130,50,10,0.45)', sheen: 0.46,
      tail: { shape: 'fork', L: 48, s: 36, fill: [[0, '#e0581e'], [0.5, '#ff9a4a'], [1, '#e0581e']], rays: 'rgba(140,40,0,0.25)' },
      fins: [
        { x0: 4, x1: -22, h: 28, shape: 'peak', fill: fc, rays: 'rgba(140,40,0,0.25)' },
        { x0: -30, x1: -56, h: 22, shape: 'back', bottom: true, fill: fc, rays: 'rgba(140,40,0,0.25)' },
        { x0: 14, x1: 0, h: 18, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        scales(ctx, -76, 86, -38, 32, 7.5, 'rgba(170,70,10,0.24)', 0.8, 'rgba(255,250,220,0.4)');
        spots(ctx, 221, 14, -40, 70, -34, -20, 1, 2.2, 'rgba(60,20,10,0.55)');
        const sx = ((t * 60) % 340) - 170;
        ctx.fillStyle = lg(ctx, sx - 26, -40, sx + 26, 40, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,250,220,0.35)'], [1, 'rgba(255,255,255,0)']]);
        ctx.fillRect(-90, -50, 200, 100);
      },
      gill: [68, 22, 24, 'rgba(150,60,10,0.45)', 9],
      front: [{ k: 'pad', x: 60, y: 12, ang: 2.55, len: 24, w: 8, fill: fc }],
      eye: [82, -6, 6, '#fbe4a8', { irisEdge: '#d08020' }],
      mouth: [96, 2, 92, 6, 86, 5, 'rgba(130,50,10,0.6)'],
    }), [-130, 98, -54, 45]);
  }

  // ---- Lanternfen Marsh ----
  {
    const b = { n: 104, t: -80, th: 14, top: 30, bot: 28, fb: 0.1, rr: 0.36, ny: 3, k: 0.95 };
    const fc = 'rgba(78,104,64,0.92)';
    reg('bowfin', fish({
      b, body: [[0, '#2a3820'], [0.3, '#506238'], [0.6, '#8c985e'], [0.85, '#c6c690'], [1, '#e0dcb0']], edge: 'rgba(25,35,18,0.55)', sheen: 0.26,
      tail: {
        shape: 'round', L: 40, s: 30, fill: [[0, '#3c5030'], [0.5, '#5a7244'], [1, '#3c5030']], rays: 'rgba(20,30,10,0.3)',
        // the male's false eye at the base of the tail: black, ringed in orange
        deco: ctx => ocellus(ctx, -10, -11, 5.5, '#0e100c', '#ff9a30'),
      },
      fins: [
        { k: 'wave', x0: 34, x1: -76, h: 22, fill: fc, rays: 'rgba(25,35,15,0.35)', speed: 3, waves: 2.2, ripple: 0.18, edge: 'rgba(170,210,120,0.4)' },
        { x0: -42, x1: -70, h: 16, shape: 'round', bottom: true, fill: fc },
        { x0: 8, x1: -8, h: 14, shape: 'round', bottom: true, fill: fc },
      ],
      pat: ctx => {
        chain(ctx, 231, -82, 104, -28, 26, 15, 'rgba(30,42,20,0.35)', 2.2);
        spots(ctx, 232, 40, -80, 90, -26, 10, 2, 5, 'rgba(36,48,24,0.35)');
      },
      gill: [72, 24, 24, 'rgba(25,35,18,0.5)', 10],
      front: [{ k: 'pad', x: 66, y: 12, ang: 2.55, len: 24, w: 9, fill: fc, rays: 'rgba(25,35,15,0.3)' }],
      eye: [90, -8, 5.2, '#d8c060', { irisEdge: '#806010' }],
      mouth: [104, 6, 96, 13, 84, 12, 'rgba(25,30,15,0.7)', 1.8],
      top: ctx => {
        // little tube nostrils
        ctx.strokeStyle = '#4a5a32'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(100, -4); ctx.lineTo(104, -8); ctx.stroke();
      },
    }), [-121, 106, -70, 37]);
  }
  {
    const b = { n: 80, t: -60, th: 11, top: 46, bot: 48, fb: 0.22, rr: 0.42, ny: 10, k: 0.95 };
    const red = '#d8452a';
    reg('piranha', fish({
      b, body: [[0, '#38424e'], [0.3, '#76848f'], [0.52, '#b6c0c8'], [0.7, '#d8704c'], [1, '#e04a2a']], edge: 'rgba(30,30,40,0.5)', sheen: 0.36,
      tail: {
        shape: 'notch', L: 38, s: 34, fill: [[0, '#4a525c'], [0.5, '#78828c'], [1, '#4a525c']], rays: 'rgba(20,20,30,0.3)',
        deco: (ctx, L, S) => { ctx.fillStyle = 'rgba(14,16,20,0.85)'; ctx.fillRect(-L * 1.2, -S * 1.2, L * 0.36, S * 2.4); },
      },
      fins: [
        { x0: 4, x1: -20, h: 26, shape: 'peak', fill: '#56606a', rays: 'rgba(20,20,30,0.3)' },
        { x0: -38, x1: -48, h: 9, shape: 'round', fill: '#3e4650' },
        { x0: -6, x1: -50, h: 22, shape: 'low', bottom: true, fill: red, edge: 'rgba(20,10,10,0.7)', ew: 2 },
        { x0: 28, x1: 14, h: 18, shape: 'tri', bottom: true, fill: red },
      ],
      pat: (ctx, t) => {
        spots(ctx, 241, 70, -56, 64, -40, 10, 0.8, 1.8, 'rgba(230,240,250,0.55)');
        for (let i = 0; i < 6; i++) sparkle(ctx, -40 + i * 18, -22 + (i % 3) * 8, 3.5, '#ffffff', Math.max(0, Math.sin(t * 2.4 + i * 1.7)) * 0.7);
        scales(ctx, -60, 72, -44, 44, 6, 'rgba(40,50,60,0.14)', 0.6, 'rgba(255,255,255,0.2)');
      },
      gill: [56, 30, 34, 'rgba(40,40,50,0.45)', 10],
      front: [{ k: 'pad', x: 50, y: 18, ang: 2.45, len: 22, w: 8, fill: 'rgba(220,110,80,0.9)' }],
      eye: [64, -10, 6.4, '#e8503a', { irisEdge: '#901a10' }],
      top: ctx => {
        // the bulldog underbite and its row of teeth
        ctx.fillStyle = lg(ctx, 0, 8, 0, 24, [[0, '#dc8a70'], [1, '#c84a2e']]);
        ctx.beginPath(); ctx.moveTo(83.5, 9); ctx.quadraticCurveTo(85, 18, 72, 22); ctx.quadraticCurveTo(75, 15, 70, 11); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(70,20,15,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#fbf6ea';
        for (let i = 0; i < 4; i++) { const x = 80 - i * 3.4; ctx.beginPath(); ctx.moveTo(x, 10.5); ctx.lineTo(x - 1.5, 6); ctx.lineTo(x - 3, 10.5); ctx.fill(); }
        line(ctx, [82, 10, 76, 10, 70, 12], 'rgba(40,20,20,0.7)', 1.4);
      },
    }), [-104, 85, -57, 58]);
  }
  {
    // the clown knifefish: a humped, blade-thin body ending in a point, rippling along on one long fin
    const b = { n: 82, t: -124, th: 2.5, top: 56, bot: 44, fb: 0.08, rr: 0.78, ny: 12, k: 1 };
    reg('knifefish', fish({
      b, body: [[0, '#4a525a'], [0.3, '#8a949c'], [0.6, '#cdd4d8'], [1, '#eef0f0']], edge: 'rgba(40,45,50,0.5)', sheen: 0.42,
      fins: [
        { k: 'wave', x0: 46, x1: -124, h: 18, bottom: true, fill: 'rgba(170,176,180,0.75)', rays: 'rgba(60,66,70,0.3)', speed: 4.2, waves: 3.4, ripple: 0.3, env: u => Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.6)), 0.6) * (1 - u * 0.5), edge: 'rgba(230,236,240,0.5)' },
        { x0: 6, x1: -6, h: 18, shape: 'peak', fill: 'rgba(160,168,174,0.85)' },
      ],
      pat: ctx => {
        spots(ctx, 251, 120, -110, 70, -44, 30, 0.6, 1.4, 'rgba(40,40,40,0.4)');
        // the row of false eyes, each ringed in white
        for (let i = 0; i < 6; i++) {
          const x = -12 - i * 17, y = edgeY(b, x, true) - 10 - i * 0.4, r = 5.4 - i * 0.55;
          ocellus(ctx, x, y, r, '#0e0e10', 'rgba(250,250,245,0.95)');
        }
        ctx.fillStyle = lg(ctx, 0, -30, 0, 10, [[0, 'rgba(255,220,150,0)'], [0.5, 'rgba(255,220,150,0.18)'], [1, 'rgba(255,220,150,0)']]); ctx.fillRect(-120, -30, 200, 40);
      },
      gill: [60, 22, 26, 'rgba(40,45,50,0.45)', 9],
      front: [{ k: 'pad', x: 54, y: 16, ang: 2.6, len: 20, w: 7, fill: 'rgba(200,206,210,0.75)' }],
      eye: [70, 2, 5.6, '#e4e0c8'],
      mouth: [82, 14, 76, 19, 68, 17, 'rgba(40,40,40,0.65)', 1.6],
    }), [-129, 84, -61, 67]);
  }
  {
    const b = { n: 112, t: -94, th: 12, top: 20, bot: 18, fb: 0.06, rr: 0.26, ny: 2, k: 1 };
    const band = (ctx, x0, x1, y0, y1) => { ctx.fillStyle = 'rgba(20,16,10,0.6)'; for (let x = x0; x > x1; x -= 9) ctx.fillRect(x - 3, y0, 4, y1 - y0); };
    reg('bichir', fish({
      b, body: [[0, '#3a3216'], [0.4, '#8a783e'], [0.7, '#c8ae6c'], [1, '#e8dab0']], edge: 'rgba(30,25,10,0.55)', sheen: 0.24,
      tail: { shape: 'round', L: 34, s: 22, fill: [[0, '#6a5a30'], [0.5, '#a08a50'], [1, '#6a5a30']], rays: 'rgba(30,25,10,0.3)', deco: (ctx, L, S) => band(ctx, -4, -L * 1.1, -S, S) },
      fins: [
        // a row of little sails along the back, each on its own spine
        (ctx, t) => {
          for (let i = 0; i < 9; i++) {
            const x = 40 - i * 14, y = edgeY(b, x) + 2, h = 15 + (i % 2) * 2, sw = Math.sin(t * 2.4 - i * 0.6) * 1.5;
            fin(ctx, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3 + sw, y - h); ctx.quadraticCurveTo(x - 10 + sw, y - h + 4, x - 11, y + 1); ctx.closePath(); }, 'rgba(150,126,70,0.9)', { edge: 'rgba(40,30,10,0.6)', deco: () => band(ctx, x - 2, x - 12, y - h, y) });
            line(ctx, [x, y, x - 3 + sw, y - h - 2], 'rgba(40,30,10,0.75)', 1.4);
          }
        },
        { x0: -66, x1: -88, h: 16, shape: 'round', bottom: true, fill: 'rgba(150,126,70,0.9)' },
        { x0: -36, x1: -52, h: 12, shape: 'round', bottom: true, fill: 'rgba(150,126,70,0.9)' },
      ],
      pat: ctx => {
        chain(ctx, 261, -96, 112, -22, 22, 10, 'rgba(26,20,8,0.62)', 2.2);
        bars(ctx, [60, 20, -20, -60], 8, 'rgba(26,20,8,0.3)', 3, -24, 24);
        scales(ctx, -96, 110, -20, 20, 6, 'rgba(40,30,10,0.2)', 0.7, 'rgba(255,240,200,0.18)');
      },
      gill: [84, 16, 16, 'rgba(30,25,10,0.5)', 6],
      // the big fleshy front fins it props itself up on
      front: [{ k: 'pad', x: 76, y: 10, ang: 2.25, len: 30, w: 14, thin: 0.6, fill: 'rgba(170,146,86,0.95)', edge: 'rgba(40,30,10,0.5)', deco: ctx => band(ctx, 76, 40, -10, 50) }],
      eye: [98, -6, 4.6, '#e8c870', { irisEdge: '#a07010' }],
      mouth: [112, 4, 106, 8, 96, 8, 'rgba(30,25,10,0.7)', 1.5],
      top: ctx => { ctx.strokeStyle = '#6a5a30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(110, 0); ctx.lineTo(116, -3); ctx.stroke(); },
    }), [-129, 118, -36, 40]);
  }

  // ---- Coralspire Lagoon ----
  reg('moray', eelArt({
    w: 19, len: 212, hx: 94, taper: 0.5, amp: 9, freq: 2, k: 4.4, fin: 7, finStart: 0.08,
    body: [[0, '#cbbf8e'], [0.45, '#efe6c4'], [1, '#d8cca2']], edge: 'rgba(60,50,30,0.55)',
    finFill: 'rgba(214,200,150,0.92)', finEdge: 'rgba(60,50,30,0.5)',
    finPat: (ctx, fr, fw) => alongSpots(ctx, fr, fw, 271, 80, 0.06, 1, 1.3, 2.6, 'rgba(46,34,20,0.82)'),
    pat: (ctx, res, prof) => { alongSpots(ctx, res, prof, 272, 170, 0, 1, 1.3, 3.2, 'rgba(46,34,20,0.85)'); alongSpots(ctx, res, prof, 273, 50, 0, 1, 2, 4, 'rgba(120,90,50,0.3)'); },
    head: (ctx, t) => {
      const gape = 0.5 + 0.5 * Math.sin(t * 1.4);
      // the head, deeper than the body, with a raised nape
      const head = () => { ctx.beginPath(); ctx.moveTo(126, -2); ctx.bezierCurveTo(120, -16, 102, -28, 76, -23); ctx.lineTo(76, 20); ctx.bezierCurveTo(100, 22, 120, 14, 126, 4); ctx.closePath(); };
      shadeBodyFree(ctx, head, [76, -28, 126, 22], [[0, '#c4b888'], [0.5, '#ece2c0'], [1, '#d8cca2']], 'rgba(60,50,30,0.55)', () => spots(ctx, 274, 34, 78, 126, -26, 22, 1.2, 2.8, 'rgba(46,34,20,0.85)'));
      // an open mouth: it breathes by gaping
      ctx.fillStyle = '#3a1a18';
      ctx.beginPath(); ctx.moveTo(127, 1); ctx.quadraticCurveTo(112, 7 + gape * 4, 94, 6); ctx.quadraticCurveTo(112, 1, 127, -1); ctx.fill();
      ctx.fillStyle = '#fbf6ea';
      for (let i = 0; i < 6; i++) { const x = 122 - i * 4.4; ctx.beginPath(); ctx.moveTo(x, 0.4); ctx.lineTo(x - 1.4, 3.6 + gape); ctx.lineTo(x - 2.8, 0.6); ctx.fill(); }
      eye(ctx, 110, -9, 4, '#e8d070', { irisEdge: '#a08010' });
      ctx.strokeStyle = '#a89868'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(123, -5); ctx.lineTo(129, -9); ctx.stroke();
    },
  }), [-122, 131, -29, 28]);
  {
    const yel = '#ffd21e';
    reg('boxfish', (ctx, t) => {
      const sw = Math.sin(t * 3.4) * 0.12;
      tailX(ctx, -52, 'fan', 32, 22, sw, 'rgba(255,214,60,0.88)', { rays: 'rgba(150,110,0,0.3)', edge: 'rgba(140,100,0,0.4)' });
      // little dorsal and anal fins near the back, sculling
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(-22, -32); ctx.quadraticCurveTo(-30 + sw * 30, -52, -42, -46); ctx.quadraticCurveTo(-40, -36, -38, -28); ctx.closePath(); }, 'rgba(255,214,70,0.85)', { edge: 'rgba(140,100,0,0.4)' });
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(-22, 32); ctx.quadraticCurveTo(-30 - sw * 30, 52, -42, 46); ctx.quadraticCurveTo(-40, 36, -38, 28); ctx.closePath(); }, 'rgba(255,214,70,0.85)', { edge: 'rgba(140,100,0,0.4)' });
      const box = () => { ctx.beginPath(); through(ctx, [[66, 4], [62, -18], [48, -36], [10, -40], [-30, -38], [-46, -24], [-56, -9], [-56, 9], [-46, 24], [-30, 36], [10, 38], [46, 34], [62, 20], [66, 4]], true); ctx.closePath(); };
      shadeFree(ctx, box, [-56, -40, 66, 38], [[0, '#e8b000'], [0.35, yel], [0.7, '#ffe66a'], [1, '#fff2b0']], 'rgba(130,90,0,0.55)', { sheen: 0.45, pattern: () => {
        // the bony plates, and black spots each with a pale heart
        ctx.strokeStyle = 'rgba(160,110,0,0.22)'; ctx.lineWidth = 1;
        for (let y = -36; y < 40; y += 12) for (let x = -50 + ((y / 12) & 1) * 7; x < 66; x += 14) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + Math.PI / 6; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 7.6, y + Math.sin(a) * 7); } ctx.closePath(); ctx.stroke(); }
        const rnd = seeded(281);
        for (let i = 0; i < 26; i++) {
          const x = -46 + rnd() * 104, y = -32 + rnd() * 64, r = 2 + rnd() * 1.8;
          circle(ctx, x, y, r); ctx.fillStyle = '#121010'; ctx.fill();
          circle(ctx, x - r * 0.2, y - r * 0.2, r * 0.35); ctx.fillStyle = 'rgba(255,250,220,0.8)'; ctx.fill();
        }
      } });
      // a fluttering pectoral fin, a pout, a big round eye
      fin(ctx, () => { ctx.beginPath(); ctx.ellipse(26, 8, 11, 6, 2.2 + Math.sin(t * 9) * 0.35, 0, TAU); }, 'rgba(255,230,120,0.75)', { edge: 'rgba(140,100,0,0.4)' });
      ctx.fillStyle = '#f08a52'; ctx.beginPath(); ctx.ellipse(66, 8, 4, 3.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a84a20'; ctx.beginPath(); ctx.ellipse(67.5, 8, 1.6, 1.4, 0, 0, TAU); ctx.fill();
      eye(ctx, 42, -12, 8.4, '#3a2a10', { pupil: 0.72, ring: 'rgba(120,80,0,0.5)' });
    }, [-89, 71, -52, 51]);
  }
  {
    const b = { n: 62, t: -44, th: 8, top: 66, bot: 62, fb: 0.34, rr: 0.48, ny: 12 };
    const blk = '#141416';
    reg('idol', fish({
      b, body: [[0, '#fff6d8'], [0.5, '#fbeec0'], [1, '#f6e4a8']], edge: 'rgba(30,30,30,0.5)', sheen: 0.3,
      tail: { shape: 'notch', L: 34, s: 30, fill: blk, edge: 'rgba(250,250,240,0.85)', ew: 1.8, rays: 'rgba(255,255,255,0.12)' },
      under: ctx => {
        // the long tube of a snout, with its orange saddle
        const snout = () => { ctx.beginPath(); ctx.moveTo(48, -8); ctx.quadraticCurveTo(74, -2, 92, 6); ctx.quadraticCurveTo(95, 10, 91, 14); ctx.quadraticCurveTo(72, 18, 48, 28); ctx.closePath(); };
        shadeFree(ctx, snout, [48, -8, 95, 28], [[0, '#fff0d0'], [1, '#e8d8b0']], 'rgba(30,30,30,0.5)', { pattern: () => {
          ctx.fillStyle = '#f08a2a'; ctx.beginPath(); ctx.ellipse(70, 4, 8, 7, 0.2, 0, TAU); ctx.fill();
          ctx.fillStyle = blk; ctx.fillRect(86, -4, 12, 22);
        } });
      },
      fins: [
        // the tall sickle dorsal, trailing a long white streamer
        (ctx, t) => {
          const sail = () => { ctx.beginPath(); ctx.moveTo(30, edgeY(b, 30) + 2); ctx.bezierCurveTo(22, -96, 6, -114, -12, -118); ctx.quadraticCurveTo(-20, -84, -42, edgeY(b, -42) + 2); ctx.closePath(); };
          fin(ctx, sail, lg(ctx, 0, -118, 0, -50, [[0, '#f4f2ea'], [0.35, blk], [1, blk]]), { edge: 'rgba(250,250,240,0.6)' });
          ribbon(ctx, -12, -118, Math.PI + 0.3, 104, s => 2.6 * (1 - s) + 0.7, t, { freq: 2, k: 3.2, amp: 10 });
          ctx.fillStyle = 'rgba(250,248,240,0.95)'; ctx.fill();
        },
        { x0: 22, x1: -40, h: 64, shape: 'sickle', bottom: true, lean: 0.55, fill: blk, edge: 'rgba(250,250,240,0.6)' },
        { x0: 42, x1: 30, h: 30, shape: 'tri', bottom: true, fill: blk },
      ],
      pat: ctx => {
        // white face, a black band through the eye, then yellow, a broad black band, yellow and white
        bars(ctx, [38], 20, blk, -6, -90, 90);
        ctx.fillStyle = 'rgba(255,214,60,0.85)'; ctx.fillRect(-46, -70, 66, 140);
        bars(ctx, [-8], 22, blk, -4, -90, 90);
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-46, -70, 10, 140);
      },
      eye: [48, -14, 6.2, '#e8d8a0', { ring: 'rgba(255,255,255,0.4)' }],
      top: ctx => { ctx.fillStyle = '#f08a2a'; ctx.beginPath(); ctx.ellipse(44, -40, 5, 3.5, 0.4, 0, TAU); ctx.fill(); },
    }), [-117, 95, -161, 127]);
  }
  {
    const b = { n: 74, t: -54, th: 13, top: 42, bot: 42, fb: 0.3, rr: 0.55, ny: 4, k: 0.95 };
    const spineAt = (rnd, i, n) => { const u = 0.05 + (i / n) * 0.9, bottom = i % 2 === 1, x = 70 - u * 124; return [x, edgeY(b, x, bottom), bottom]; };
    reg('porcupinefish', fish({
      b, body: [[0, '#6a5a3a'], [0.3, '#a8946a'], [0.6, '#e0d6b8'], [1, '#f8f4ea']], edge: 'rgba(60,45,20,0.5)', sheen: 0.4,
      tail: { shape: 'round', L: 30, s: 24, fill: 'rgba(200,180,130,0.85)', rays: 'rgba(80,60,30,0.25)', deco: (ctx, L, S) => spots(ctx, 291, 12, -L, 0, -S, S, 1.4, 2.6, 'rgba(50,36,20,0.7)') },
      fins: [
        (ctx, t) => {
          // spines lying back along the outline, a few lifting as it breathes
          const rnd = seeded(292), lift = 0.5 + 0.5 * Math.sin(t * 1.3);
          ctx.strokeStyle = 'rgba(150,128,84,0.95)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
          for (let i = 0; i < 18; i++) {
            const [x, y, bottom] = spineAt(rnd, i, 18), sg = bottom ? 1 : -1, L = 7 + rnd() * 4, a = 0.45 + lift * 0.4;
            ctx.beginPath(); ctx.moveTo(x + 3, y - sg * 3); ctx.lineTo(x - Math.cos(a) * L, y + sg * Math.sin(a) * L); ctx.stroke();
          }
        },
        { x0: -26, x1: -42, h: 18, shape: 'round', fill: 'rgba(200,180,130,0.85)' },
        { x0: -26, x1: -42, h: 16, shape: 'round', bottom: true, fill: 'rgba(200,180,130,0.85)' },
      ],
      pat: ctx => {
        spots(ctx, 293, 30, -52, 60, -40, 20, 2.4, 5.2, 'rgba(46,34,18,0.72)');
        // spines folded flat, little dashes with a light edge
        const rnd = seeded(294);
        for (let i = 0; i < 70; i++) {
          const x = -50 + rnd() * 116, y = -38 + rnd() * 76;
          ctx.strokeStyle = 'rgba(90,70,40,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + (y > 0 ? 2 : -2)); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,240,0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y - 1); ctx.lineTo(x - 6, y + (y > 0 ? 1 : -3)); ctx.stroke();
        }
      },
      gill: [42, 24, 24, 'rgba(60,45,20,0.4)', 8],
      front: [(ctx, t) => fin(ctx, () => { ctx.beginPath(); ctx.ellipse(34, 10, 9, 5, 2.3 + Math.sin(t * 7) * 0.3, 0, TAU); }, 'rgba(220,200,150,0.6)', { edge: 'rgba(80,60,30,0.4)' })],
      eye: [54, -10, 9, '#3ab0a0', { irisEdge: '#126a60', pupil: 0.55 }],
      top: ctx => {
        // the fused beak and a little smile
        ctx.fillStyle = '#f6f0e0'; ctx.beginPath(); ctx.ellipse(74, 7, 4.4, 5, 0, 0, TAU); ctx.fill();
        line(ctx, [77, 7, 73, 9, 68, 8], 'rgba(60,45,20,0.7)', 1.3);
      },
    }), [-85, 80, -42, 44]);
  }
  {
    const b = { n: 94, t: -72, th: 9, top: 44, bot: 40, fb: 0.26, rr: 0.42, ny: 12 };
    const fc = 'rgba(80,100,120,0.92)', blue = 'rgba(80,170,255,0.9)';
    reg('unicornfish', fish({
      b, body: [[0, '#3a4856'], [0.35, '#667a8c'], [0.7, '#9cb0bc'], [1, '#c4d0d6']], edge: 'rgba(20,30,40,0.55)', sheen: 0.32,
      tail: {
        shape: 'lunate', L: 42, s: 38, fill: [[0, '#4a5a6c'], [0.5, '#7a8c9c'], [1, '#4a5a6c']], rays: 'rgba(20,30,40,0.25)', edge: blue,
        deco: (ctx, L, S) => { ctx.strokeStyle = 'rgba(170,200,230,0.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-L, -S); ctx.lineTo(-L * 1.5, -S * 1.2); ctx.moveTo(-L, S); ctx.lineTo(-L * 1.5, S * 1.2); ctx.stroke(); },
      },
      fins: [
        { x0: 50, x1: -64, h: 18, shape: 'low', fill: fc, rays: 'rgba(20,30,40,0.25)', edge: blue, ew: 1.6 },
        { x0: 10, x1: -62, h: 18, shape: 'low', bottom: true, fill: fc, edge: blue, ew: 1.6 },
      ],
      pat: ctx => {
        spots(ctx, 301, 60, -70, 80, -40, 36, 0.8, 1.6, 'rgba(30,40,50,0.4)');
        // the two blue blades either side of the tail
        ctx.fillStyle = '#3a9cff';
        for (const x of [-52, -62]) { ctx.beginPath(); ctx.ellipse(x, -1, 4.4, 2.4, 0, 0, TAU); ctx.fill(); }
      },
      gill: [62, 28, 30, 'rgba(20,30,40,0.45)', 10],
      front: [{ k: 'pad', x: 58, y: 14, ang: 2.5, len: 26, w: 9, fill: 'rgba(110,130,150,0.85)' }],
      eye: [76, -6, 6, '#d6dee6', { irisEdge: '#5a7a9a' }],
      mouth: [94, 12, 91, 16, 86, 15, 'rgba(20,30,40,0.6)', 1.4],
      top: ctx => {
        // the horn on its forehead
        const y0 = edgeY(b, 58), y1 = edgeY(b, 80);
        const horn = () => { ctx.beginPath(); ctx.moveTo(60, y0 + 4); ctx.quadraticCurveTo(78, y0 - 4, 98, y1 - 10); ctx.quadraticCurveTo(90, y1 - 1, 80, y1 + 4); ctx.closePath(); };
        shadeFree(ctx, horn, [60, y1 - 10, 98, y1 + 4], [[0, '#5a6c7e'], [1, '#98a8b6']], 'rgba(20,30,40,0.5)');
      },
    }), [-121, 100, -68, 49]);
  }
  {
    const b = { n: 56, t: -44, th: 8, top: 46, bot: 42, fb: 0.24, rr: 0.5, ny: 4 };
    const blk = '#111114', org = '#ff7a1a';
    reg('batfish', fish({
      b, body: [[0, '#0c0c0e'], [0.5, '#18181c'], [1, '#232328']], edge: org, lw: 2.6, sheen: 0.14,
      tail: { shape: 'round', L: 30, s: 26, fill: 'rgba(230,230,230,0.28)', edge: 'rgba(255,150,60,0.6)', rays: 'rgba(255,255,255,0.18)' },
      fins: [
        { x0: 36, x1: -40, h: 88, shape: 'flag', lean: 0.5, wave: 0.1, ws: 1.4, fill: blk, edge: org, ew: 3 },
        { x0: 20, x1: -40, h: 80, shape: 'flag', bottom: true, lean: 0.5, wave: 0.1, ws: 1.4, wp: 1.2, fill: blk, edge: org, ew: 3 },
        { x0: 30, x1: 20, h: 46, shape: 'sickle', bottom: true, lean: 0.4, fill: blk, edge: org, ew: 2 },
      ],
      pat: ctx => { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.ellipse(10, -10, 26, 16, 0, 0, TAU); ctx.fill(); },
      front: [{ k: 'pad', x: 30, y: 6, ang: 2.5, len: 22, w: 8, fill: 'rgba(220,220,220,0.3)', edge: 'rgba(255,150,60,0.5)' }],
      eye: [40, -8, 6.6, '#1a1210', { ring: org, pupil: 0.7 }],
      mouth: [56, 4, 53, 8, 49, 7, 'rgba(255,120,40,0.8)', 1.4],
    }), [-113, 59, -163, 147]);
  }

  // ---- Frostveil Fjord ----
  {
    const b = { n: 66, t: -56, th: 12, top: 50, bot: 40, fb: 0.3, rr: 0.55, ny: 8 };
    const bump = (ctx, x, y, r) => { circle(ctx, x, y, r); ctx.fillStyle = 'rgba(40,70,74,0.6)'; ctx.fill(); circle(ctx, x - r * 0.25, y - r * 0.3, r * 0.45); ctx.fillStyle = 'rgba(220,240,230,0.5)'; ctx.fill(); };
    reg('lumpfish', fish({
      b, body: [[0, '#3a5a5e'], [0.4, '#6a8c86'], [0.8, '#a8c0a6'], [1, '#d4dcb4']], edge: 'rgba(30,50,50,0.55)', sheen: 0.32,
      tail: { shape: 'round', L: 30, s: 26, fill: 'rgba(90,120,116,0.9)', rays: 'rgba(30,50,50,0.3)' },
      fins: [
        // the sucker disc it clings to rocks with, and the lumpy crest along its back
        ctx => { ctx.fillStyle = 'rgba(200,214,180,0.95)'; ctx.beginPath(); ctx.ellipse(14, edgeY(b, 14, true) - 2, 14, 6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(80,100,80,0.6)'; ctx.lineWidth = 1.2; ctx.stroke(); },
        ctx => { for (let i = 0; i < 9; i++) { const x = 40 - i * 10, y = edgeY(b, x) + 2; circle(ctx, x, y, 6 - Math.abs(i - 4) * 0.4); ctx.fillStyle = '#4e706e'; ctx.fill(); ctx.strokeStyle = 'rgba(30,50,50,0.5)'; ctx.lineWidth = 1.2; ctx.stroke(); } },
        { x0: -26, x1: -48, h: 18, shape: 'round', fill: 'rgba(90,120,116,0.9)' },
        { x0: -26, x1: -48, h: 16, shape: 'round', bottom: true, fill: 'rgba(90,120,116,0.9)' },
      ],
      pat: ctx => {
        // rows of bony tubercles
        for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const x = 44 - i * 13 - r * 4, y = -26 + r * 20 + Math.abs(i - 3) * 0.8; bump(ctx, x, y, 3.6 - r * 0.6); }
        spots(ctx, 311, 30, -54, 60, -40, 30, 2, 4, 'rgba(30,50,40,0.25)');
      },

      gill: [44, 24, 26, 'rgba(30,50,50,0.45)', 8],
      front: [{ k: 'pad', x: 36, y: 14, ang: 2.3, len: 30, w: 15, thin: 0.6, fill: 'rgba(110,144,136,0.88)', rays: 'rgba(30,50,50,0.3)', edge: 'rgba(30,50,50,0.4)' }],
      eye: [50, -12, 7.6, '#d8c870', { irisEdge: '#806a10' }],
      mouth: [66, 8, 63, 12, 58, 11, 'rgba(30,50,50,0.6)', 1.6],
    }), [-87, 68, -42, 44]);
  }
  {
    const b = { n: 104, t: -86, th: 7, top: 34, bot: 26, fb: 0.05, rr: 0.7, ny: 4, k: 1 };
    const fc = 'rgba(110,84,56,0.92)';
    reg('monkfish', fish({
      b, body: [[0, '#3a2c1e'], [0.4, '#6a5236'], [0.7, '#9a7c52'], [1, '#d0b890']], edge: 'rgba(40,28,15,0.55)', sheen: 0.22,
      tail: { shape: 'square', L: 30, s: 20, fill: fc, rays: 'rgba(40,28,15,0.3)', edge: 'rgba(40,28,15,0.5)' },
      fins: [
        { x0: -20, x1: -44, h: 22, shape: 'round', fill: fc },
        { x0: -34, x1: -60, h: 18, shape: 'round', bottom: true, fill: fc },
        (ctx, t) => {
          // the fishing rod on its head, with its lure
          const sw = Math.sin(t * 1.8) * 4;
          ctx.strokeStyle = '#7a5e3e'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(84, -26); ctx.quadraticCurveTo(100, -52, 118 + sw, -46); ctx.stroke();
          ctx.fillStyle = '#e8c890'; ctx.beginPath(); ctx.ellipse(120 + sw, -44, 5, 3.4, 0.5, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(66, -32); ctx.quadraticCurveTo(70, -48, 64, -54); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(56, -34); ctx.quadraticCurveTo(56, -46, 50, -48); ctx.stroke();
        },
      ],
      pat: ctx => {
        spots(ctx, 321, 50, -86, 100, -34, 10, 2, 6, 'rgba(40,28,15,0.45)');
        spots(ctx, 322, 40, -86, 100, -30, 20, 1.4, 3, 'rgba(230,210,170,0.35)');
      },
      over: ctx => {
        // a fringe of skin flaps along its jaw and flank
        ctx.fillStyle = 'rgba(150,120,80,0.95)';
        for (let i = 0; i < 12; i++) { const x = 100 - i * 9, y = edgeY(b, x, true) - 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 2, y + 7, x - 6, y + 5); ctx.closePath(); ctx.fill(); }
      },
      // the huge mouth, the lower jaw jutting, lined with inward teeth
      top: ctx => {
        ctx.fillStyle = '#d0b48a';
        ctx.beginPath(); ctx.moveTo(110, -4); ctx.quadraticCurveTo(108, 12, 80, 16); ctx.lineTo(80, 10); ctx.quadraticCurveTo(98, 6, 104, -4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(40,28,15,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#fbf6ea';
        for (let i = 0; i < 6; i++) { const x = 104 - i * 4.4, y = -3 + i * 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2.6, y - 4.2); ctx.lineTo(x - 3.4, y + 0.6); ctx.fill(); }
        eye(ctx, 76, -22, 4.4, '#d8c070', { irisEdge: '#806010' });
      },
      front: [{ k: 'pad', x: 50, y: 18, ang: 2.0, len: 30, w: 13, thin: 0.6, fill: fc, rays: 'rgba(40,28,15,0.3)', edge: 'rgba(40,28,15,0.5)' }],
    }), [-120, 130, -57, 50]);
  }
  {
    reg('ratfish', (ctx, t) => {
      const sw = Math.sin(t * 2.2);
      // the long whip of a tail, with a low fin above and below
      const wt = s => 9 * Math.pow(1 - s, 1.3) + 0.8;
      const tf = ribbon(ctx, -50, 0, Math.PI, 112, s => wt(s) + (s > 0.1 && s < 0.7 ? 6 * Math.sin((s - 0.1) / 0.6 * Math.PI) : 0), t, { freq: 2.2, k: 3.6, amp: 7 });
      ctx.fillStyle = 'rgba(190,170,140,0.6)'; ctx.fill(); ribbonRays(ctx, tf, 3, 'rgba(90,70,50,0.25)');
      const tl = ribbon(ctx, -50, 0, Math.PI, 112, wt, t, { freq: 2.2, k: 3.6, amp: 7 });
      ctx.fillStyle = lg(ctx, 0, -10, 0, 10, [[0, '#7a6a52'], [0.5, '#c8b898'], [1, '#e8e0d0']]); ctx.fill();
      tl.build(); ctx.strokeStyle = 'rgba(50,40,30,0.4)'; ctx.lineWidth = 1; ctx.stroke();
      // the far pectoral, a wing
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(46, 6); ctx.quadraticCurveTo(22, 10 - sw * 3, -6, 36 - sw * 4); ctx.quadraticCurveTo(26, 36, 36, 16); ctx.closePath(); }, 'rgba(120,100,80,0.6)');
      // the tall venom-spined first dorsal, and a long low second
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(34, -28); ctx.lineTo(18, -72); ctx.quadraticCurveTo(6, -52, 2, -32); ctx.closePath(); }, 'rgba(90,76,60,0.9)', { edge: 'rgba(40,30,20,0.5)' });
      line(ctx, [34, -28, 26, -50, 18, -74], '#f2ece0', 1.6);
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(-6, -28); ctx.quadraticCurveTo(-24, -42, -52, -18); ctx.lineTo(-52, -8); ctx.quadraticCurveTo(-30, -18, -8, -22); ctx.closePath(); }, 'rgba(110,94,74,0.85)');
      const body = () => { ctx.beginPath(); through(ctx, [[80, 4], [78, -12], [62, -26], [30, -32], [-10, -26], [-40, -14], [-54, -8], [-54, 8], [-30, 16], [10, 24], [50, 24], [72, 18], [80, 4]], true); ctx.closePath(); };
      shadeFree(ctx, body, [-54, -32, 80, 24], [[0, '#5a4a3a'], [0.35, '#a08868'], [0.6, '#dcd0bc'], [1, '#f4f0e8']], 'rgba(40,30,20,0.5)', { sheen: 0.4, pattern: () => {
        spots(ctx, 331, 40, -50, 70, -28, 10, 2, 4.4, 'rgba(255,255,255,0.75)');
        // an iridescent shimmer, gold to blue
        const sx = ((t * 50) % 300) - 150;
        ctx.fillStyle = lg(ctx, sx - 40, -30, sx + 40, 30, [[0, 'rgba(120,200,255,0)'], [0.4, 'rgba(120,200,255,0.25)'], [0.6, 'rgba(255,220,120,0.25)'], [1, 'rgba(255,220,120,0)']]);
        ctx.fillRect(-60, -40, 150, 80);
        stripe(ctx, [[64, -10], [30, -6], [-10, -4], [-50, -2]], 1.2, 'rgba(60,40,30,0.4)');
      } });
      // the near pectoral wing
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(54, 10); ctx.quadraticCurveTo(26, 22 + sw * 3, -16, 60 + sw * 5); ctx.quadraticCurveTo(32, 62, 48, 22); ctx.closePath(); }, lg(ctx, 0, 10, 0, 60, [[0, 'rgba(190,170,140,0.9)'], [1, 'rgba(130,110,90,0.75)']]), { edge: 'rgba(40,30,20,0.5)', fan: [54, 10, 'rgba(60,40,30,0.2)', 40] });
      // the rabbit face: big emerald eye, little buck-toothed mouth
      eye(ctx, 64, -10, 10.5, '#3ad08a', { irisEdge: '#0a5a3a', pupil: 0.55, ring: 'rgba(30,60,40,0.4)' });
      ctx.fillStyle = '#f6f0e0'; ctx.fillRect(77, 10, 3, 4);
      line(ctx, [82, 10, 78, 13, 72, 12], 'rgba(60,40,30,0.7)', 1.4);
    }, [-165, 84, -77, 87]);
  }
  {
    const b = { n: 108, t: -84, th: 10, top: 32, bot: 28, fb: 0.14, rr: 0.34, ny: 6, k: 0.95 };
    const fc = 'rgba(110,104,70,0.92)';
    reg('lingcod', fish({
      b, body: [[0, '#38381f'], [0.3, '#686840'], [0.6, '#a8a078'], [1, '#e8e0c8']], edge: 'rgba(30,30,15,0.55)', sheen: 0.26,
      tail: { shape: 'square', L: 40, s: 30, fill: [[0, '#4a4a2c'], [0.5, '#7a7650'], [1, '#4a4a2c']], rays: 'rgba(30,30,15,0.3)' },
      fins: [
        { x0: 50, x1: 8, h: 26, spines: 9, split: 0.95, softH: 0.5, fill: fc, rays: 'rgba(30,30,15,0.3)' },
        { x0: 4, x1: -74, h: 24, shape: 'low', fill: fc, rays: 'rgba(30,30,15,0.3)' },
        { x0: -6, x1: -74, h: 20, shape: 'low', bottom: true, fill: fc },
      ],
      pat: ctx => {
        const rnd = seeded(341);
        ctx.fillStyle = 'rgba(40,36,20,0.45)';
        for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.ellipse(-80 + rnd() * 180, -24 + rnd() * 30, 6 + rnd() * 8, 4 + rnd() * 5, rnd(), 0, TAU); ctx.fill(); }
        spots(ctx, 342, 50, -80, 100, -28, 16, 1.4, 3, 'rgba(210,140,70,0.55)');
        spots(ctx, 343, 30, -80, 100, -28, 16, 1, 2, 'rgba(120,180,200,0.4)');
      },
      gill: [80, 22, 24, 'rgba(30,30,15,0.5)', 10],
      front: [{ k: 'pad', x: 72, y: 12, ang: 2.4, len: 30, w: 13, fill: fc, rays: 'rgba(30,30,15,0.3)' }],
      eye: [90, -10, 6, '#e0cc80', { irisEdge: '#806010' }],
      top: ctx => {
        line(ctx, [108, 8, 98, 16, 80, 14], 'rgba(30,30,15,0.75)', 2);
        ctx.fillStyle = '#fbf6ea';
        for (const x of [104, 97, 90]) { ctx.beginPath(); ctx.moveTo(x, 10 + (104 - x) * 0.3); ctx.lineTo(x - 1.6, 15 + (104 - x) * 0.3); ctx.lineTo(x - 3.2, 10.4 + (104 - x) * 0.3); ctx.fill(); }
      },
    }), [-129, 110, -59, 41]);
  }

  // ---- Dragonmere Sanctum ----
  {
    const b = { n: 92, t: -74, th: 10, top: 56, bot: 34, fb: 0.24, rr: 0.5, ny: 14, k: 0.9 };
    const fc = 'rgba(70,46,30,0.92)';
    reg('hifin', fish({
      b, body: [[0, '#3a281a'], [0.3, '#7a5a3a'], [0.6, '#c8aa82'], [1, '#ecdcc4']], edge: 'rgba(40,25,10,0.55)', sheen: 0.32,
      tail: { shape: 'fork', L: 48, s: 38, fill: [[0, '#3a281a'], [0.5, '#9a7a56'], [1, '#3a281a']], rays: 'rgba(30,20,10,0.3)' },
      fins: [
        // the towering sail of a dorsal fin
        { x0: 36, x1: 0, h: 84, shape: 'peak', lean: 0.28, wave: 0.04, fill: fc, rays: 'rgba(240,220,190,0.2)', edge: 'rgba(30,20,10,0.6)', deco: (at, ctx) => { const p = at(0.3, 0.55); ctx.fillStyle = 'rgba(230,200,160,0.4)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 8, 18, -0.4, 0, TAU); ctx.fill(); } },
        { x0: -30, x1: -54, h: 26, shape: 'peak', bottom: true, fill: fc },
        { x0: 18, x1: 2, h: 26, shape: 'peak', bottom: true, fill: fc },
      ],
      pat: ctx => {
        // three broad bands, slanting back
        ctx.fillStyle = 'rgba(34,22,12,0.75)';
        for (const [x, w] of [[44, 18], [-4, 20], [-50, 14]]) { ctx.beginPath(); ctx.moveTo(x + w, -70); ctx.lineTo(x + w - 34, 50); ctx.lineTo(x - w - 34, 50); ctx.lineTo(x - w, -70); ctx.fill(); }
        scales(ctx, -74, 80, -50, 30, 8, 'rgba(40,25,10,0.18)', 0.8, 'rgba(255,240,210,0.2)');
      },
      gill: [62, 30, 24, 'rgba(40,25,10,0.45)', 10],
      front: [{ k: 'pad', x: 56, y: 18, ang: 2.4, len: 30, w: 11, fill: fc }],
      eye: [76, -4, 5.6, '#e6d6a6', { irisEdge: '#806030' }],
      mouth: [90, 20, 86, 24, 80, 22, 'rgba(40,25,10,0.6)', 1.6],
    }), [-128, 94, -115, 56]);
  }
  {
    const b = { n: 92, t: -66, th: 12, top: 50, bot: 50, fb: 0.24, rr: 0.42, ny: 8 };
    const fc = 'rgba(150,120,100,0.88)';
    reg('giantgourami', fish({
      b, body: [[0, '#5a4c44'], [0.3, '#948272'], [0.6, '#cfb79e'], [0.85, '#e8c8a6'], [1, '#f2dcc2']], edge: 'rgba(60,45,35,0.5)', sheen: 0.36,
      tail: { shape: 'round', L: 44, s: 38, fill: [[0, '#6a5a50'], [0.5, '#a08c7c'], [1, '#6a5a50']], rays: 'rgba(40,30,25,0.3)' },
      under: (ctx, t) => {
        // long feeler fins, tasting the water
        ctx.strokeStyle = 'rgba(232,190,150,0.8)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(40, 40); ctx.bezierCurveTo(34, 66, 4 + k * 6, 74 + Math.sin(t * 1.4 + k) * 5, -30 - k * 8, 72 + Math.sin(t * 1.2 + k) * 6); ctx.stroke(); }
      },
      fins: [
        { x0: -10, x1: -52, h: 28, shape: 'round', fill: fc, rays: 'rgba(40,30,25,0.3)' },
        { x0: 30, x1: -58, h: 32, shape: 'low', bottom: true, fill: fc, rays: 'rgba(40,30,25,0.3)' },
      ],
      pat: ctx => {
        scales(ctx, -66, 84, -48, 48, 11, 'rgba(70,50,35,0.3)', 1, 'rgba(255,240,220,0.3)');
        bars(ctx, [30, 0, -30], 14, 'rgba(70,50,40,0.18)', 4, -60, 60);
      },
      gill: [58, 30, 32, 'rgba(60,45,35,0.45)', 11],
      front: [{ k: 'pad', x: 54, y: 16, ang: 2.5, len: 26, w: 10, fill: 'rgba(200,170,140,0.8)' }],
      eye: [70, -12, 6.6, '#f0a080', { irisEdge: '#a04030' }],
      top: ctx => {
        // the bulging forehead and full lips of an old fish
        ctx.fillStyle = 'rgba(120,100,90,0.35)'; ctx.beginPath(); ctx.ellipse(74, -30, 16, 8, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d8b090'; ctx.beginPath(); ctx.ellipse(91, 9, 5, 4, 0, 0, TAU); ctx.fill();
        line(ctx, [95, 9, 90, 11, 84, 10], 'rgba(60,40,30,0.7)', 1.5);
      },
    }), [-111, 97, -58, 80]);
  }
  {
    const b = { n: 108, t: -86, th: 10, top: 34, bot: 30, fb: 0.1, rr: 0.36, ny: 10, k: 0.95 };
    const fc = 'rgba(80,88,98,0.9)';
    reg('mekong', fish({
      b, body: [[0, '#383e46'], [0.3, '#666e78'], [0.55, '#a6aeb6'], [0.75, '#dee1e4'], [1, '#f2f2f0']], edge: 'rgba(30,35,40,0.55)', sheen: 0.34,
      tail: { shape: 'fork', L: 52, s: 40, fill: [[0, '#404850'], [0.5, '#7a828c'], [1, '#404850']], rays: 'rgba(20,25,30,0.3)' },
      fins: [
        { x0: 32, x1: 12, h: 40, shape: 'peak', fill: fc, rays: 'rgba(20,25,30,0.3)' },
        { x0: -40, x1: -54, h: 7, shape: 'round', fill: fc },
        { x0: -10, x1: -62, h: 18, shape: 'low', bottom: true, fill: fc },
        { x0: 14, x1: 0, h: 16, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => { stripe(ctx, [[-84, 2], [0, -4], [90, 0]], 1.2, 'rgba(255,255,255,0.35)'); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(-90, -8, 200, 6); },
      gill: [76, 22, 26, 'rgba(30,35,40,0.45)', 10],
      front: [{ k: 'pad', x: 70, y: 16, ang: 2.55, len: 30, w: 10, fill: fc, rays: 'rgba(20,25,30,0.3)' }, ctx => line(ctx, [70, 16, 58, 24, 44, 34], 'rgba(60,66,74,0.9)', 2)],
      // its eye sits low, almost level with its wide mouth
      eye: [94, 6, 4, '#c8ccd0', { irisEdge: '#6a7078' }],
      mouth: [108, 10, 100, 17, 88, 16, 'rgba(30,35,40,0.7)', 1.8],
    }), [-144, 110, -61, 50]);
  }

  // ---- Sirensong Cove ----
  {
    const b = { n: 92, t: -76, th: 9, top: 28, bot: 24, fb: 0.04, rr: 0.32, ny: 6, k: 1 };
    // the great fans it opens like wings, spotted and edged in electric blue: one swept up behind the body,
    // one down across it
    const gurnardWing = (ctx, t, far) => {
      const open = 0.9 + 0.1 * Math.sin(t * 1.1 + (far ? 0.6 : 0)), R = 100 * open, rx = 54, ry = far ? -2 : 8, sg = far ? -1 : 1;
      const a0 = Math.PI + sg * 0.04, a1 = Math.PI + sg * 1.3 * open, n = 8;
      const P = (a, r) => [rx + Math.cos(a) * r * 1.12, ry + Math.sin(a) * r * 0.66];
      const fan = () => {
        ctx.beginPath(); ctx.moveTo(rx, ry);
        for (let i = 0; i <= n; i++) {
          const a = a0 + (a1 - a0) * (i / n), r = R * (0.92 + 0.08 * Math.sin(i * 1.9)), [x, y] = P(a, r);
          if (i === 0) ctx.lineTo(x, y);
          else { const [cx, cy] = P(a - (a1 - a0) / n / 2, r * 1.07); ctx.quadraticCurveTo(cx, cy, x, y); }
        }
        ctx.closePath();
      };
      fin(ctx, fan, rg(ctx, rx, ry, 4, rx, ry, R * 1.1, far ? [[0, 'rgba(70,55,40,0.85)'], [1, 'rgba(40,70,110,0.6)']] : [[0, 'rgba(90,70,50,0.8)'], [0.6, 'rgba(70,80,100,0.6)'], [1, 'rgba(50,110,160,0.5)']]), {
        fan: [rx, ry, 'rgba(150,200,255,0.3)', 70], edge: 'rgba(90,200,255,0.95)', ew: 2,
        deco: () => {
          const rnd = seeded(far ? 354 : 353);
          ctx.fillStyle = 'rgba(110,210,255,0.85)';
          for (let i = 0; i < 26; i++) { const [x, y] = P(a0 + rnd() * (a1 - a0), R * (0.3 + rnd() * 0.62)); circle(ctx, x, y, 1.4 + rnd() * 1.4); ctx.fill(); }
        },
      });
    };
    reg('gurnard', fish({
      b, body: [[0, '#4a3828'], [0.35, '#8a6a4a'], [0.65, '#c8a07a'], [1, '#eedcc0']], edge: 'rgba(40,28,15,0.55)', sheen: 0.3,
      tail: { shape: 'notch', L: 36, s: 26, fill: 'rgba(150,120,90,0.9)', rays: 'rgba(40,28,15,0.3)' },
      fins: [
        { x0: 58, x1: 34, h: 30, spines: 4, split: 0.9, spineH: 1.2, softH: 0.4, fill: 'rgba(140,110,80,0.9)' },
        { x0: 28, x1: -66, h: 16, shape: 'low', fill: 'rgba(150,120,90,0.85)' },
        { x0: 10, x1: -66, h: 14, shape: 'low', bottom: true, fill: 'rgba(170,140,110,0.85)' },
        (ctx, t) => gurnardWing(ctx, t, true),
        (ctx, t) => {
          // the walking legs, feeling the sand
          ctx.strokeStyle = '#c89a70'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          for (let i = 0; i < 3; i++) { const x = 70 - i * 6, s = Math.sin(t * 4 + i * 1.3) * 3; ctx.beginPath(); ctx.moveTo(x, 18); ctx.quadraticCurveTo(x - 2, 28, x - 6 + s, 36); ctx.stroke(); }
        },
      ],
      pat: ctx => {
        spots(ctx, 351, 40, -76, 80, -26, 6, 1.6, 3.6, 'rgba(50,30,15,0.5)');
        spots(ctx, 352, 24, -76, 80, -24, 10, 1, 2.2, 'rgba(120,200,255,0.55)');
      },
      over: ctx => {
        // the armoured helmet of a head
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(92, 6); ctx.quadraticCurveTo(84, -26, 56, -24); ctx.lineTo(56, 6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(60,40,20,0.35)'; ctx.lineWidth = 1; for (const y of [-14, -6]) { ctx.beginPath(); ctx.moveTo(86, y + 4); ctx.lineTo(60, y); ctx.stroke(); }
      },
      gill: [58, 22, 20, 'rgba(40,28,15,0.5)', 8],
      front: [
        (ctx, t) => gurnardWing(ctx, t, false),
      ],
      eye: [78, -12, 6.4, '#e8c070', { irisEdge: '#906010' }],
      mouth: [92, 6, 88, 11, 82, 10, 'rgba(40,28,15,0.6)', 1.5],
    }), [-116, 94, -66, 73]);
  }
  {
    const b = { n: 66, t: -52, th: 8, top: 58, bot: 54, fb: 0.32, rr: 0.5, ny: 4, k: 0.95 };
    const fc = 'rgba(150,150,120,0.85)';
    reg('johndory', fish({
      b, body: [[0, '#56563a'], [0.35, '#98987a'], [0.6, '#d4d0b8'], [1, '#ecead8']], edge: 'rgba(40,40,25,0.5)', sheen: 0.4,
      tail: { shape: 'round', L: 30, s: 26, fill: fc, rays: 'rgba(40,40,25,0.3)' },
      fins: [
        (ctx, t) => {
          // tall dorsal spines, each trailing a long filament
          for (let i = 0; i < 9; i++) {
            const x = 40 - i * 6, y = edgeY(b, x) + 2, h = 34 + Math.sin(i * 0.9) * 6, sw = Math.sin(t * 2 - i * 0.5) * 4;
            fin(ctx, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y - h); ctx.quadraticCurveTo(x - 6, y - h * 0.5, x - 6, y); ctx.closePath(); }, 'rgba(120,120,90,0.75)');
            ctx.strokeStyle = 'rgba(70,70,50,0.85)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y - h); ctx.quadraticCurveTo(x - 14, y - h - 14 + sw, x - 30 + sw, y - h - 10 + sw); ctx.stroke();
          }
        },
        { x0: -14, x1: -46, h: 22, shape: 'round', fill: fc, rays: 'rgba(40,40,25,0.3)' },
        { x0: -4, x1: -44, h: 22, shape: 'round', bottom: true, fill: fc },
        { x0: 30, x1: 16, h: 36, shape: 'sickle', bottom: true, lean: 0.5, fill: 'rgba(90,90,70,0.85)' },
      ],
      pat: ctx => {
        // the "thumbprint": a black spot ringed in gold
        ocellus(ctx, 2, -4, 10, '#141410', 'rgba(250,230,150,0.95)');
        ctx.strokeStyle = 'rgba(160,150,110,0.3)'; ctx.lineWidth = 1;
        for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(-50, -40 + i * 11); ctx.quadraticCurveTo(0, -46 + i * 12, 60, -36 + i * 10); ctx.stroke(); }
      },
      gill: [42, 34, 34, 'rgba(40,40,25,0.45)', 10],
      front: [{ k: 'pad', x: 40, y: 14, ang: 2.6, len: 20, w: 7, fill: fc }],
      eye: [50, -14, 6.4, '#e8d8a0', { irisEdge: '#806020' }],
      // the long, upturned jaw that shoots out to snap up prey
      top: ctx => { line(ctx, [66, 2, 60, 18, 46, 22], 'rgba(40,40,25,0.7)', 1.8); line(ctx, [66, 2, 58, 6, 52, 6], 'rgba(40,40,25,0.6)', 1.4); },
    }), [-83, 68, -93, 78]);
  }
  {
    const b = { n: 88, t: -70, th: 10, top: 40, bot: 34, fb: 0.1, rr: 0.4, ny: 8 };
    const fc = 'rgba(210,70,50,0.9)', band = (ctx, x0, x1) => { ctx.fillStyle = 'rgba(110,20,20,0.45)'; for (let x = x0; x > x1; x -= 10) ctx.fillRect(x - 3, -200, 4, 400); };
    const flap = (ctx, x, y, s, a) => { ctx.fillStyle = '#e8a090'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * s * 1.2, y + Math.sin(a) * s * 1.2 - s * 0.4, x + Math.cos(a) * s, y + Math.sin(a) * s); ctx.quadraticCurveTo(x + Math.cos(a) * s * 0.5 + s * 0.3, y + Math.sin(a) * s * 0.5, x, y); ctx.fill(); };
    reg('scorpionfish', fish({
      b, body: [[0, '#6a1812'], [0.3, '#b83a2a'], [0.6, '#e07a5a'], [1, '#f4c0a8']], edge: 'rgba(80,15,10,0.55)', sheen: 0.28,
      tail: { shape: 'round', L: 34, s: 28, fill: fc, rays: 'rgba(90,20,10,0.3)', deco: (ctx, L) => band(ctx, -6, -L) },
      fins: [
        { x0: 50, x1: -54, h: 32, spines: 12, split: 0.62, spineH: 1.1, softH: 0.8, fill: fc, rays: 'rgba(90,20,10,0.3)', deco: (at, ctx) => band(ctx, 50, -60) },
        { x0: -20, x1: -50, h: 24, shape: 'back', bottom: true, fill: fc },
        { x0: 34, x1: 20, h: 22, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: ctx => {
        const rnd = seeded(361);
        for (let i = 0; i < 18; i++) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(90,15,10,0.45)' : 'rgba(255,230,210,0.35)'; ctx.beginPath(); ctx.ellipse(-70 + rnd() * 150, -34 + rnd() * 60, 4 + rnd() * 8, 3 + rnd() * 5, rnd() * 3, 0, TAU); ctx.fill(); }
        spots(ctx, 362, 40, -70, 80, -34, 30, 0.8, 1.8, 'rgba(255,255,255,0.4)');
      },
      over: ctx => { for (const [x, y, s, a] of [[60, 16, 6, 2], [44, 24, 5, 2.4], [26, 30, 5, 2.2], [0, 30, 4, 2.3], [-30, 20, 4, 2.4]]) flap(ctx, x, y, s, a); },
      gill: [58, 28, 26, 'rgba(90,20,10,0.5)', 10],
      front: [{ k: 'pad', x: 52, y: 10, ang: 2.35, len: 40, w: 18, thin: 0.6, fill: fc, rays: 'rgba(90,20,10,0.3)', deco: ctx => band(ctx, 52, 0) }],
      eye: [70, -14, 6.4, '#f0c060', { irisEdge: '#a06010' }],
      mouth: [88, 6, 82, 14, 70, 14, 'rgba(80,15,10,0.7)', 1.8],
      // the little tassels over its eyes
      top: ctx => { flap(ctx, 72, -20, 8, -1.9); flap(ctx, 66, -20, 6, -2.3); },
    }), [-105, 90, -74, 51]);
  }
  reg('conger', eelArt({
    w: 15, len: 222, hx: 98, taper: 0.55, amp: 10, freq: 2.2, k: 4.6, fin: 7, finStart: 0.22,
    body: [[0, '#4a4e52'], [0.45, '#8a9094'], [0.75, '#c8ccce'], [1, '#e2e4e2']], edge: 'rgba(30,34,38,0.55)', sheen: 0.18,
    finFill: 'rgba(120,126,130,0.85)', finEdge: 'rgba(16,18,20,0.85)', finEw: 2, finRays: 'rgba(40,44,48,0.25)',
    pat: (ctx, res, prof) => {
      // the line of pale pores along its side
      ctx.fillStyle = 'rgba(240,244,244,0.7)';
      for (let i = 0; i < 26; i++) { const [x, y] = along(res, 0.06 + i * 0.035, -0.05, prof); circle(ctx, x, y, 1.1); ctx.fill(); }
    },
    head: ctx => {
      const head = () => { ctx.beginPath(); ctx.moveTo(124, 0); ctx.bezierCurveTo(118, -14, 100, -18, 82, -15); ctx.lineTo(82, 14); ctx.bezierCurveTo(100, 16, 118, 10, 124, 3); ctx.closePath(); };
      shadeBodyFree(ctx, head, [82, -18, 124, 16], [[0, '#44484c'], [0.5, '#8a9094'], [1, '#dcdedc']], 'rgba(30,34,38,0.55)');
      line(ctx, [124, 2, 112, 6, 98, 6], 'rgba(20,22,24,0.75)', 1.8);
      fin(ctx, () => { ctx.beginPath(); ctx.ellipse(80, 6, 9, 5, 0.5, 0, TAU); }, 'rgba(120,126,130,0.9)', { edge: 'rgba(30,34,38,0.5)' });
      eye(ctx, 108, -6, 5, '#d8dce0', { irisEdge: '#6a7880', pupil: 0.62 });
    },
  }), [-128, 126, -25, 24]);
  {
    const b = { n: 84, t: -76, th: 9, top: 34, bot: 26, fb: 0.03, rr: 0.36, ny: -10, k: 1 };
    const fc = 'rgba(120,104,80,0.9)';
    reg('stargazer', fish({
      b, body: [[0, '#3a3024'], [0.4, '#6a5a44'], [0.7, '#a89474'], [1, '#e0d4bc']], edge: 'rgba(40,30,20,0.55)', sheen: 0.24,
      tail: { shape: 'square', L: 34, s: 26, fill: fc, rays: 'rgba(40,30,20,0.3)', edge: 'rgba(240,230,210,0.5)' },
      fins: [
        { x0: 10, x1: -70, h: 18, shape: 'low', fill: fc, rays: 'rgba(40,30,20,0.3)' },
        { x0: 10, x1: -70, h: 16, shape: 'low', bottom: true, fill: fc },
      ],
      pat: ctx => {
        spots(ctx, 371, 70, -76, 84, -34, 10, 1, 2.6, 'rgba(250,246,236,0.8)');
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-80, 8, 170, 30);
      },
      gill: [52, 30, 22, 'rgba(40,30,20,0.5)', 9],
      front: [{ k: 'pad', x: 48, y: 4, ang: 2.5, len: 34, w: 15, thin: 0.6, fill: fc, rays: 'rgba(40,30,20,0.3)', edge: 'rgba(240,230,210,0.5)' }],
      top: ctx => {
        // eyes on top of its head, gazing up; the mouth turned straight up, fringed
        for (const [x, y] of [[62, -30], [72, -29]]) {
          circle(ctx, x, y, 6.2); ctx.fillStyle = '#e8dcb4'; ctx.fill(); ctx.strokeStyle = 'rgba(40,30,20,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
          circle(ctx, x + 0.5, y - 2, 3.4); ctx.fillStyle = '#0a0c10'; ctx.fill();
          circle(ctx, x + 1.6, y - 3.4, 1.1); ctx.fillStyle = '#fff'; ctx.fill();
        }
        ctx.strokeStyle = 'rgba(40,30,20,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(84, -22); ctx.quadraticCurveTo(90, -10, 86, 0); ctx.stroke();
        ctx.strokeStyle = 'rgba(240,230,210,0.8)'; ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) { const y = -20 + i * 3.4; ctx.beginPath(); ctx.moveTo(87.5, y); ctx.lineTo(91, y - 1); ctx.stroke(); }
      },
    }), [-115, 93, -56, 45]);
  }
  /* ================= EPIC ================= */

  // a body traced along a spine of points with a width at each (sea dragon, sea angel, octopus arms)
  function spineBody(ctx, pts, ws) {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b2 = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b2[0] - a[0], dy = b2[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      L.push([pts[i][0] - dy * ws[i], pts[i][1] + dx * ws[i]]); R.push([pts[i][0] + dy * ws[i], pts[i][1] - dx * ws[i]]);
    }
    return () => { ctx.beginPath(); through(ctx, L, true); through(ctx, R.slice().reverse(), false); ctx.closePath(); };
  }
  // a metallic glint sweeping along a body
  const sweep = (ctx, t, sp, a = 0.4, w = 30, x0 = -150, span = 320) => {
    const sx = ((t * sp) % span) + x0;
    ctx.fillStyle = lg(ctx, sx - w, -60, sx + w, 60, [[0, 'rgba(255,255,255,0)'], [0.5, `rgba(255,250,235,${a})`], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(-200, -160, 400, 320);
  };

  // ---- Mistwillow Pond ----
  // the Peach Blossom Jellyfish: a freshwater jelly no bigger than a coin, a peach cross in its bell
  reg('pondjelly', (ctx, t) => {
    const p = 0.5 + 0.5 * Math.sin(t * 2.2), w = 64 * (1 - p * 0.1), h = 44 * (1 + p * 0.12), top = -50 - p * 5, rim = top + h;
    // the fringe of fine tentacles
    ctx.lineCap = 'round';
    for (let i = 0; i < 40; i++) {
      const u = i / 39, x0 = -w * 0.96 + u * 1.92 * w, len = 34 + (i % 3) * 16 + Math.sin(i * 2.3) * 6, ph = i * 0.7;
      ctx.strokeStyle = `rgba(255,${206 + (i % 3) * 14},${180 + (i % 2) * 30},${0.5 + (i % 3) * 0.12})`; ctx.lineWidth = 0.9 + (i % 3) * 0.25;
      ctx.beginPath(); ctx.moveTo(x0, rim - 2);
      ctx.bezierCurveTo(x0 + Math.sin(t * 1.8 + ph) * 6, rim + len * 0.35, x0 - Math.sin(t * 1.6 + ph) * 8, rim + len * 0.7, x0 + Math.sin(t * 1.4 + ph + 1) * 10, rim + len);
      ctx.stroke();
    }
    // the mouth tube hanging in the middle
    ctx.fillStyle = 'rgba(255,190,150,0.7)';
    ctx.beginPath(); ctx.moveTo(-6, top + 16); ctx.quadraticCurveTo(-8, rim + 6, -4 + Math.sin(t * 2) * 2, rim + 14); ctx.lineTo(4 + Math.sin(t * 2) * 2, rim + 14); ctx.quadraticCurveTo(8, rim + 6, 6, top + 16); ctx.fill();
    const bell = () => { ctx.beginPath(); ctx.moveTo(-w, rim); ctx.bezierCurveTo(-w * 1.02, top - h * 0.1, -w * 0.5, top - 4, 0, top - 4); ctx.bezierCurveTo(w * 0.5, top - 4, w * 1.02, top - h * 0.1, w, rim); ctx.quadraticCurveTo(0, rim - 10, -w, rim); ctx.closePath(); };
    bell();
    ctx.fillStyle = rg(ctx, -w * 0.2, top + 6, 2, 0, top + h * 0.4, w * 1.1, [[0, 'rgba(255,246,236,0.75)'], [0.5, 'rgba(255,214,190,0.5)'], [1, 'rgba(255,170,140,0.35)']]); ctx.fill();
    clipTo(ctx, bell, () => {
      // the four peach folds that give it its name
      for (const [x, s] of [[-26, -1], [-8, -1], [10, 1], [28, 1]]) {
        ctx.fillStyle = 'rgba(255,150,90,0.75)';
        ctx.beginPath(); ctx.ellipse(x, top + h * 0.48, 8, 15, s * 0.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,230,200,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, top + h * 0.48, 5, 11, s * 0.5, 0, TAU); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
      for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 4, top); ctx.quadraticCurveTo(i * 12, top + h * 0.5, i * w * 0.24, rim); ctx.stroke(); }
    });
    bell(); ctx.strokeStyle = 'rgba(255,236,220,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-w * 0.28, top + h * 0.5, h * 0.62, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
    for (const [x, y, ph] of [[-36, top + 6, 0], [30, top + 14, 2.2], [0, rim + 30, 4]]) sparkle(ctx, x, y, 5, '#ffffff', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
  }, [-73, 68, -64, 68]);
  {
    const b = { n: 98, t: -76, th: 10, top: 36, bot: 32, fb: 0.14, rr: 0.4, ny: 4 };
    const fin1 = 'rgba(236,140,70,0.92)', tip = 'rgba(255,255,250,0.75)';
    reg('goldentrout', fish({
      b, body: [[0, '#4a5a2a'], [0.22, '#8a9a3a'], [0.45, '#f2c640'], [0.62, '#ff9a3a'], [0.78, '#e8502a'], [1, '#f6a050']], edge: 'rgba(80,50,10,0.5)', sheen: 0.4,
      tail: { shape: 'notch', L: 46, s: 34, fill: [[0, '#8a8a3a'], [0.5, '#d8b04a'], [1, '#8a8a3a']], rays: 'rgba(60,50,10,0.3)', deco: (ctx, L, S) => spots(ctx, 401, 26, -L, -4, -S, S, 1.4, 2.6, 'rgba(30,24,10,0.8)') },
      fins: [
        { x0: 18, x1: -18, h: 30, shape: 'peak', fill: 'rgba(214,170,70,0.92)', rays: 'rgba(60,50,10,0.3)', edge: tip, ew: 1.6, deco: (at, ctx) => { const a = at(0, 0), z = at(1, 1); spots(ctx, 402, 14, z[0], a[0], z[1] - 30, a[1], 1.4, 2.6, 'rgba(30,24,10,0.8)'); } },
        { x0: -52, x1: -62, h: 9, shape: 'round', fill: '#8a9a3a' },
        { x0: -30, x1: -56, h: 22, shape: 'back', bottom: true, fill: fin1, edge: tip, ew: 1.6 },
        { x0: 12, x1: -4, h: 20, shape: 'tri', bottom: true, fill: fin1, edge: tip, ew: 1.6 },
      ],
      pat: (ctx, t) => {
        // the oval parr marks along its side, a scarlet band through them, black spots above
        ctx.fillStyle = 'rgba(70,90,50,0.42)';
        for (let i = 0; i < 9; i++) { const x = 70 - i * 17; ctx.beginPath(); ctx.ellipse(x, mid(b, x) - 2, 6, 11, 0, 0, TAU); ctx.fill(); }
        stripe(ctx, [[-76, 2], [-20, -2], [40, -2], [90, 2]], 7, 'rgba(232,60,40,0.75)');
        spots(ctx, 403, 40, -76, 70, -36, -10, 1.2, 2.6, 'rgba(26,22,10,0.85)');
        scales(ctx, -76, 92, -34, 30, 5, 'rgba(120,80,10,0.18)', 0.6, 'rgba(255,250,210,0.3)');
        sweep(ctx, t, 64, 0.38);
      },
      gill: [72, 22, 24, 'rgba(110,40,10,0.45)', 9],
      front: [{ k: 'pad', x: 64, y: 14, ang: 2.55, len: 26, w: 9, fill: fin1, edge: tip, ew: 1.4 }],
      eye: [86, -8, 6, '#f2dc90', { irisEdge: '#b08020' }],
      mouth: [98, 6, 92, 10, 84, 9, 'rgba(80,40,10,0.6)', 1.6],
      top: (ctx, t) => { for (const [x, y, ph] of [[40, -24, 0], [-20, -16, 2.5], [70, 10, 4.4]]) sparkle(ctx, x, y, 5, '#fff6d8', Math.max(0, Math.sin(t * 1.6 + ph)) * 0.85); },
    }), [-127, 100, -56, 46]);
  }

  // ---- Lanternfen Marsh ----
  reg('electriceel', eelArt({
    w: 17, len: 222, hx: 96, taper: 0.62, amp: 9, freq: 1.8, k: 4.2, fin: 10, finStart: 0.16, finSide: 'bottom',
    body: [[0, '#222418'], [0.4, '#45442f'], [0.72, '#8a6c38'], [1, '#e0962e']], edge: 'rgba(15,15,10,0.6)', sheen: 0.12,
    finFill: 'rgba(84,72,48,0.82)', finRays: 'rgba(20,20,10,0.3)', finEdge: 'rgba(255,190,90,0.4)',
    pat: (ctx, res, prof, t) => {
      // rows of pale sensing pores, and charge pulsing down the body
      ctx.fillStyle = 'rgba(230,220,170,0.55)';
      for (let i = 0; i < 40; i++) for (const v of [-0.45, -0.05]) { const [x, y] = along(res, 0.04 + i * 0.024, v, prof); circle(ctx, x, y, 0.9); ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const s = ((t * 0.45) + k / 3) % 1, [x, y] = along(res, s, 0, prof);
        ctx.fillStyle = rg(ctx, x, y, 0, x, y, 30, [[0, 'rgba(120,210,255,0.35)'], [1, 'rgba(120,210,255,0)']]); ctx.fillRect(x - 30, y - 30, 60, 60);
      }
      ctx.restore();
    },
    head: (ctx, t, res, prof) => {
      const head = () => { ctx.beginPath(); ctx.moveTo(124, 3); ctx.bezierCurveTo(120, -12, 102, -18, 82, -17); ctx.lineTo(82, 17); ctx.bezierCurveTo(102, 18, 120, 14, 124, 6); ctx.closePath(); };
      shadeBodyFree(ctx, head, [82, -18, 124, 18], [[0, '#1e2016'], [0.45, '#4a4830'], [0.8, '#b07a30'], [1, '#e8a03a']], 'rgba(15,15,10,0.6)', () => spots(ctx, 411, 24, 84, 120, -14, 4, 0.8, 1.3, 'rgba(230,220,170,0.6)'));
      line(ctx, [124, 5, 112, 9, 100, 8], 'rgba(10,10,5,0.75)', 1.8);
      eye(ctx, 112, -6, 3, '#c8d070', { irisEdge: '#6a7020' });
      // now and then a crackle of lightning runs along it
      const flash = Math.pow(Math.max(0, Math.sin(t * 1.25)), 8);
      if (flash > 0.03) {
        const rnd = seeded(Math.floor(t * 14) + 7);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let k = 0; k < 3; k++) {
          const v = k === 1 ? -1.5 : k === 2 ? 1.5 : -1.2;
          ctx.strokeStyle = `rgba(170,235,255,${0.9 * flash})`; ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let i = 0; i <= 16; i++) { const [x, y] = along(res, 0.05 + i * 0.055, v, prof); const j = (rnd() - 0.5) * 9; i ? ctx.lineTo(x, y + j) : ctx.moveTo(x, y + j); }
          ctx.stroke();
        }
        ctx.fillStyle = rg(ctx, 100, 0, 0, 100, 0, 40, [[0, `rgba(160,230,255,${0.35 * flash})`], [1, 'rgba(160,230,255,0)']]); ctx.fillRect(60, -40, 80, 80);
        ctx.restore();
      }
    },
  }), [-130, 130, -35, 33]);
  {
    const b = { n: 70, t: -50, th: 8, top: 74, bot: 70, fb: 0.4, rr: 0.55, ny: 6 };
    const rust = 'rgba(196,84,52,0.8)', fc = 'rgba(40,150,160,0.88)', edge = 'rgba(150,255,250,0.75)';
    const finStripe = (ctx, base, tip) => { for (const f of [0.35, 0.7]) { ctx.strokeStyle = f < 0.5 ? rust : 'rgba(140,240,240,0.6)'; ctx.lineWidth = 2.2; ctx.beginPath(); base.forEach(([x, y], i) => { const px = x + (tip[i][0] - x) * f, py = y + (tip[i][1] - y) * f; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke(); } };
    reg('discus', fish({
      b, body: [[0, '#0d6474'], [0.3, '#1a9cac'], [0.6, '#3cc4c8'], [1, '#78dcd4']], edge: 'rgba(10,50,60,0.5)', sheen: 0.42,
      tail: { shape: 'round', L: 32, s: 30, fill: 'rgba(60,170,180,0.6)', rays: 'rgba(10,60,70,0.3)', edge: 'rgba(120,240,240,0.6)', sp: 2 },
      fins: [
        { k: 'wave', x0: 46, x1: -50, h: 18, fill: fc, edge, rays: 'rgba(10,60,70,0.3)', speed: 3, waves: 2.4, ripple: 0.25, deco: finStripe },
        { k: 'wave', x0: 30, x1: -50, h: 18, bottom: true, fill: fc, edge, rays: 'rgba(10,60,70,0.3)', speed: 3, waves: 2.4, ripple: 0.25, deco: finStripe },
        { x0: 42, x1: 30, h: 26, shape: 'tri', bottom: true, fill: 'rgba(232,112,64,0.92)', edge: 'rgba(150,255,250,0.6)' },
      ],
      pat: (ctx, t) => {
        // wavy lines of rust across the turquoise
        for (let i = 0; i < 13; i++) {
          const y = -70 + i * 11.5;
          ctx.strokeStyle = rust; ctx.lineWidth = 3.4; ctx.beginPath();
          for (let x = -56; x <= 74; x += 5) { const yy = y + Math.sin(x * 0.11 + i * 1.3) * 3.2; x === -56 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
          ctx.stroke();
        }
        bars(ctx, [50, 30, 10, -10, -30], 6, 'rgba(10,50,60,0.18)', 0, -90, 90);
        sweep(ctx, t, 50, 0.32);
      },
      gill: [46, 40, 40, 'rgba(10,60,70,0.4)', 12],
      front: [{ k: 'pad', x: 40, y: 16, ang: 2.55, len: 24, w: 9, fill: 'rgba(160,230,230,0.5)' }],
      eye: [56, -12, 6.6, '#e8402a', { irisEdge: '#8a1a10' }],
      mouth: [70, 4, 67, 8, 63, 7, 'rgba(10,50,60,0.6)', 1.4],
      top: (ctx, t) => { for (const [x, y, ph] of [[10, -40, 0], [-20, 20, 2], [40, 30, 4]]) sparkle(ctx, x, y, 5, '#e8fffc', Math.max(0, Math.sin(t * 1.4 + ph)) * 0.8); },
    }), [-84, 72, -84, 79]);
  }
  {
    const b = { n: 110, t: -92, th: 12, top: 30, bot: 28, fb: 0.08, rr: 0.34, ny: 4, k: 0.95 };
    const red = 'rgba(176,52,40,0.92)';
    reg('arapaima', fish({
      b, body: [[0, '#2c3a30'], [0.3, '#56685a'], [0.6, '#9aa69a'], [1, '#d8dcd0']], edge: 'rgba(25,30,25,0.55)', sheen: 0.3,
      tail: { shape: 'round', L: 36, s: 28, fill: [[0, '#5a2a22'], [0.5, '#a0402e'], [1, '#5a2a22']], rays: 'rgba(40,10,5,0.3)', edge: 'rgba(240,100,70,0.8)', ew: 2 },
      fins: [
        { x0: -46, x1: -90, h: 24, shape: 'low', fill: red, rays: 'rgba(40,10,5,0.3)', edge: 'rgba(240,100,70,0.8)' },
        { x0: -42, x1: -90, h: 22, shape: 'low', bottom: true, fill: red, edge: 'rgba(240,100,70,0.8)' },
        { x0: -2, x1: -18, h: 14, shape: 'round', bottom: true, fill: 'rgba(120,130,120,0.9)' },
      ],
      pat: (ctx, t) => {
        // great scales, each edged in a red that deepens toward the tail
        for (let row = 0, y = -30; y <= 30; y += 7, row++) {
          for (let x = 96 - (row % 2) * 7; x >= -96; x -= 14) {
            const f = Math.max(0, Math.min(1, (40 - x) / 120));
            ctx.beginPath(); ctx.arc(x, y, 8, Math.PI * 0.5, Math.PI * 1.5);
            ctx.strokeStyle = `rgba(${Math.round(60 + 170 * f)},${Math.round(70 - 30 * f)},${Math.round(60 - 20 * f)},${0.4 + 0.4 * f})`; ctx.lineWidth = 1.6 + f; ctx.stroke();
          }
        }
        sweep(ctx, t, 46, 0.3);
      },
      gill: [80, 20, 24, 'rgba(25,30,25,0.5)', 10],
      front: [{ k: 'pad', x: 72, y: 14, ang: 2.6, len: 26, w: 9, fill: 'rgba(120,130,120,0.9)' }],
      over: ctx => { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.moveTo(110, 4); ctx.quadraticCurveTo(100, -26, 74, -26); ctx.lineTo(74, 4); ctx.fill(); },
      eye: [94, -8, 5.2, '#e0d090', { irisEdge: '#806020' }],
      mouth: [110, 2, 104, 8, 94, 8, 'rgba(25,30,25,0.7)', 1.8],
    }), [-130, 112, -42, 40]);
  }

  // ---- Coralspire Lagoon ----
  {
    // the Leafy Sea Dragon: a seahorse in a cloak of seaweed
    const leaf = (ctx, x, y, ang, len, w, t, ph) => {
      const a = ang + Math.sin(t * 1.3 + ph) * 0.18, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      const P = (u, v) => [x + ca * len * u + nx * w * v, y + sa * len * u + ny * w * v];
      const build = () => {
        ctx.beginPath(); ctx.moveTo(x, y);
        const pts = [];
        for (const [u, v] of [[0.2, 0.5], [0.32, 0.9], [0.45, 0.45], [0.6, 0.95], [0.75, 0.4], [0.9, 0.6], [1, 0], [0.9, -0.6], [0.75, -0.4], [0.6, -0.95], [0.45, -0.45], [0.32, -0.9], [0.2, -0.5], [0, 0]]) pts.push(P(u, v));
        through(ctx, pts, false); ctx.closePath();
      };
      fin(ctx, build, lg(ctx, x, y, x + ca * len, y + sa * len, [[0, 'rgba(206,170,70,0.95)'], [0.6, 'rgba(186,190,80,0.9)'], [1, 'rgba(150,170,70,0.85)']]), { edge: 'rgba(90,80,20,0.55)', ew: 1 });
      const m = P(0.95, 0); line(ctx, [x, y, m[0], m[1]], 'rgba(120,90,30,0.55)', 1.1);
    };
    reg('seadragon', (ctx, t) => {
      const sw = Math.sin(t * 1.2);
      const pts = [[122, -6], [104, -8], [88, -16], [72, -12], [56, -2], [30, 6], [2, 8], [-26, 12], [-52, 22 + sw * 2], [-74, 38 + sw * 3], [-88, 58 + sw * 4], [-90, 76 + sw * 4], [-80, 86 + sw * 3]];
      const ws = [2.4, 3.2, 10, 9, 8, 13, 14, 12, 9, 6.5, 4.6, 3, 2];
      // leaves behind the body
      for (const [i, ang, len, w, ph] of [[3, -1.9, 34, 12, 0], [5, -1.7, 40, 13, 1], [7, -2.1, 40, 13, 2], [9, -2.6, 34, 11, 3], [6, 1.6, 36, 12, 4], [8, 2.0, 34, 11, 5], [10, 2.7, 30, 10, 6]]) leaf(ctx, pts[i][0], pts[i][1], ang, len, w, t, ph);
      const body = spineBody(ctx, pts, ws);
      shadeFree(ctx, body, [-90, -26, 122, 90], [[0, '#b0882a'], [0.4, '#e0b448'], [0.7, '#f0d27a'], [1, '#e8c890']], 'rgba(100,70,20,0.55)', { sheen: 0.35, pattern: () => {
        // pinkish bands and white freckles
        ctx.fillStyle = 'rgba(220,120,110,0.35)';
        for (let i = 4; i < 11; i++) { const [x, y] = pts[i]; ctx.beginPath(); ctx.ellipse(x, y, 5, ws[i] + 2, 0.3, 0, TAU); ctx.fill(); }
        spots(ctx, 421, 60, -90, 120, -24, 90, 0.8, 1.6, 'rgba(255,255,240,0.85)');
      } });
      // leaves in front, and the little clear fins that drive it
      for (const [i, ang, len, w, ph] of [[2, -1.4, 26, 9, 7], [4, -1.2, 30, 10, 8], [6, 1.9, 30, 10, 9], [11, 2.2, 22, 8, 10], [12, 0.8, 20, 7, 11]]) leaf(ctx, pts[i][0], pts[i][1], ang, len, w, t, ph);
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(10, -6); ctx.quadraticCurveTo(0, -20 - Math.sin(t * 9) * 3, -16, -8); ctx.closePath(); }, 'rgba(255,250,230,0.45)', { edge: 'rgba(255,255,255,0.5)' });
      line(ctx, [122, -6, 104, -9, 92, -14], 'rgba(100,70,20,0.6)', 1);
      eye(ctx, 84, -16, 4.6, '#e8c070', { irisEdge: '#906010', ring: 'rgba(100,70,20,0.5)' });
      for (const [x, y, ph] of [[40, -20, 0], [-40, 30, 2], [90, 20, 4]]) sparkle(ctx, x, y, 5, '#fff8e0', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
    }, [-121, 124, -48, 108]);
  }
  reg('ribboneel', eelArt({
    w: 7, len: 236, hx: 102, taper: 0.7, amp: 13, freq: 2.8, k: 6.2, fin: 6, finStart: 0.06,
    body: [[0, '#0a2a9a'], [0.5, '#1a58e0'], [1, '#3a80f0']], edge: 'rgba(5,15,60,0.6)', sheen: 0.2,
    finFill: 'rgba(255,214,30,0.95)', finEdge: 'rgba(200,140,0,0.6)', finEw: 1,
    pat: (ctx, res, prof) => { ctx.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 30; i++) { const [x, y] = along(res, i / 30, -0.3, prof); circle(ctx, x, y, 1); ctx.fill(); } },
    head: (ctx, t) => {
      const gape = 0.5 + 0.5 * Math.sin(t * 1.6);
      // the open mouth with its yellow jaw, the leaf-like flared nostrils
      ctx.fillStyle = '#ffd21e';
      ctx.beginPath(); ctx.moveTo(104, 2); ctx.quadraticCurveTo(118, 4 + gape * 3, 126, 8 + gape * 4); ctx.lineTo(124, 12 + gape * 4); ctx.quadraticCurveTo(112, 10, 102, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a58e0';
      ctx.beginPath(); ctx.moveTo(102, -7); ctx.quadraticCurveTo(116, -6, 128, 1); ctx.quadraticCurveTo(116, 3, 104, 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(5,15,60,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#ffd21e';
      for (const [x, y, a] of [[124, -1, -0.9], [120, -3, -1.3]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.sin(t * 2.5) * 0.15);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5, -8, 0, -14); ctx.quadraticCurveTo(5, -8, 0, 0); ctx.fill(); ctx.restore();
      }
      eye(ctx, 110, -3, 2.8, '#ffe060', { irisEdge: '#c09000' });
    },
  }), [-138, 129, -23, 22]);
  {
    const b = { n: 72, t: -54, th: 10, top: 58, bot: 54, fb: 0.3, rr: 0.5, ny: 6 };
    const yel = '#ffd23a', lite = 'rgba(170,220,255,0.95)';
    const fstripes = (at, ctx) => { ctx.strokeStyle = 'rgba(120,190,255,0.75)'; ctx.lineWidth = 1.6; for (let k = 1; k < 5; k++) { ctx.beginPath(); for (let i = 0; i <= 10; i++) { const p = at(i / 10, k / 5); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); } };
    reg('emperorangel', fish({
      b, body: [[0, '#0a2470'], [0.5, '#163e9c'], [1, '#2252b0']], edge: 'rgba(5,10,40,0.6)', sheen: 0.3,
      tail: { shape: 'round', L: 34, s: 30, fill: [[0, '#f0a800'], [0.5, '#ffd040'], [1, '#f0a800']], rays: 'rgba(160,100,0,0.3)', edge: 'rgba(160,100,0,0.5)' },
      fins: [
        { x0: 44, x1: -56, h: 24, shape: 'back', lean: 0.5, fill: '#16307e', edge: lite, ew: 1.6, deco: fstripes },
        { x0: 22, x1: -54, h: 24, shape: 'back', lean: 0.5, bottom: true, fill: '#122a70', edge: lite, ew: 1.6, deco: fstripes },
        { x0: 38, x1: 26, h: 26, shape: 'peak', bottom: true, fill: '#ffc830', edge: lite },
      ],
      pat: (ctx, t) => {
        // gold stripes sweeping back along the blue
        ctx.strokeStyle = yel; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
        for (let i = -7; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(-58, i * 8.5 + 6); ctx.quadraticCurveTo(-6, i * 8.5 - 4, 34, i * 9.4 - 10); ctx.stroke(); }
        // the pale face, the black mask through the eye, the dark patch behind the gills
        ctx.fillStyle = 'rgba(200,226,255,0.95)'; ctx.fillRect(38, -80, 50, 160);
        ctx.fillStyle = 'rgba(8,10,30,0.92)'; ctx.fillRect(24, -80, 14, 160);
        ctx.fillStyle = '#0a0c1c';
        ctx.beginPath(); ctx.moveTo(62, -52); ctx.quadraticCurveTo(54, -10, 60, 18); ctx.lineTo(50, 18); ctx.quadraticCurveTo(44, -10, 52, -52); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = lite; ctx.lineWidth = 1.6; ctx.stroke();
        sweep(ctx, t, 50, 0.28);
      },
      gill: [48, 32, 34, 'rgba(60,110,200,0.6)', 8],
      front: [{ k: 'pad', x: 34, y: 16, ang: 2.4, len: 24, w: 9, fill: 'rgba(20,40,110,0.9)', edge: lite }],
      eye: [58, -12, 5.6, '#2a3a6a', { ring: lite }],
      mouth: [72, 4, 69, 8, 65, 7, 'rgba(10,20,60,0.7)', 1.6],
      top: ctx => { ctx.strokeStyle = 'rgba(120,180,255,0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(46, 26); ctx.lineTo(36, 36); ctx.stroke(); },
    }), [-90, 74, -78, 66]);
  }
  {
    // the Flamboyant Cuttlefish: it strolls on its arms, waves of colour rippling across it
    const cx = -18, rx = 64, ry = 26, edgeAt = s => x => { const u = (x - cx) / rx; return s * ry * Math.sqrt(Math.max(0, 1 - u * u)); };
    reg('cuttlefish', (ctx, t) => {
      for (const s of [-1, 1]) waveFin(ctx, null, { x0: 40, x1: -78, h: 14, bottom: s > 0, edgeAt: edgeAt(s), tuck: 2, fill: 'rgba(250,200,80,0.85)', edge: 'rgba(255,120,150,0.9)', ew: 1.8, speed: 6, waves: 5, ripple: 0.4, lean: 0.1, env: u => Math.pow(Math.sin(Math.PI * (0.04 + u * 0.92)), 0.4) }, t);
      // the arms, purple with white tips, two of them walking along the bottom
      for (let i = 0; i < 6; i++) {
        const y0 = -9 + i * 4, a = -0.3 + i * 0.1, L = 34 + (i % 3) * 5;
        const r = ribbon(ctx, 62, y0, a, L, s => 4.4 * (1 - s) + 1, t, { freq: 3, k: 3.4, amp: 5, phase: i * 1.1 });
        ctx.fillStyle = lg(ctx, 62, 0, 62 + L, 0, [[0, '#8a2a6a'], [0.7, '#d04a9a'], [1, '#fff0f6']]); ctx.fill(); void r;
      }
      for (const [x, ph] of [[46, 0], [30, 1.6]]) {
        const r = ribbon(ctx, x, 18, 1.25 + Math.sin(t * 2.4 + ph) * 0.25, 28, s => 4.4 * (1 - s) + 1.4, t, { freq: 2.4, k: 2, amp: 2, phase: ph });
        ctx.fillStyle = '#b03a80'; ctx.fill(); void r;
      }
      const mantle = () => { ctx.beginPath(); ctx.ellipse(cx, 0, rx, ry, 0, 0, TAU); };
      const head = () => { ctx.beginPath(); ctx.ellipse(52, 2, 18, 18, 0, 0, TAU); };
      shadeFree(ctx, head, [34, -16, 70, 20], [[0, '#4a1a2a'], [0.6, '#7a2a4a'], [1, '#e0a0c0']], 'rgba(40,10,20,0.5)');
      shadeFree(ctx, mantle, [cx - rx, -ry, cx + rx, ry], [[0, '#2a1018'], [0.45, '#5a2030'], [0.75, '#a04a6a'], [1, '#f0d0e0']], 'rgba(255,170,190,0.7)', { sheen: 0.3, pattern: () => {
        // passing clouds of colour: yellow and pink waves running back along the mantle
        for (let k = 0; k < 3; k++) {
          const x = cx + rx - (((t * 34) + k * 46) % 138), hue = k % 2 ? '255,214,70' : '255,120,170';
          ctx.fillStyle = rg(ctx, x, 0, 0, x, 0, 30, [[0, `rgba(${hue},0.6)`], [1, `rgba(${hue},0)`]]); ctx.fillRect(x - 30, -ry, 60, ry * 2);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; for (const [x, y] of [[0, -16], [-30, -14], [-56, -8], [20, -10]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 3, 0, 0, TAU); ctx.fill(); }
      } });
      // the W-pupilled eye
      circle(ctx, 52, -6, 7.4); ctx.fillStyle = rg(ctx, 50, -8, 0, 52, -6, 7.4, [[0, '#fff4c0'], [1, '#d8a040']]); ctx.fill(); ctx.strokeStyle = 'rgba(40,10,20,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = '#120a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(48, -7); ctx.lineTo(50, -4.5); ctx.lineTo(52, -6.4); ctx.lineTo(54, -4.5); ctx.lineTo(56, -7); ctx.stroke();
      circle(ctx, 54, -9, 1.6); ctx.fillStyle = '#fff'; ctx.fill();
      for (const [x, y, ph] of [[-30, -30, 0], [20, 30, 2.2]]) sparkle(ctx, x, y, 5, '#ffe0f0', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
    }, [-86, 108, -71, 67]);
  }
  {
    const b = { n: 100, t: -78, th: 12, top: 52, bot: 46, fb: 0.16, rr: 0.42, ny: 14 };
    const fc = 'rgba(40,120,116,0.9)';
    reg('humphead', fish({
      b, body: [[0, '#1c5656'], [0.35, '#2c8682'], [0.65, '#56b4a4'], [1, '#a4d8c4']], edge: 'rgba(10,40,40,0.55)', sheen: 0.32,
      tail: { shape: 'round', L: 40, s: 34, fill: [[0, '#1c5656'], [0.5, '#3a9a90'], [1, '#1c5656']], rays: 'rgba(10,40,40,0.3)', edge: 'rgba(160,230,210,0.6)' },

      fins: [
        { x0: 40, x1: -72, h: 20, shape: 'low', fill: fc, rays: 'rgba(10,40,40,0.3)', edge: 'rgba(160,230,210,0.5)' },
        { x0: 0, x1: -68, h: 22, shape: 'back', bottom: true, fill: fc, edge: 'rgba(160,230,210,0.5)' },
        { x0: 34, x1: 20, h: 22, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        // every scale marked with a dark stroke, and a maze of lines over the face
        for (let row = 0, y = -46; y <= 44; y += 7, row++) for (let x = 88 - (row % 2) * 6; x >= -78; x -= 12) { ctx.strokeStyle = 'rgba(10,50,50,0.45)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke(); }
        scales(ctx, -78, 90, -46, 44, 12, 'rgba(160,230,210,0.2)', 0.8);
        ctx.strokeStyle = 'rgba(240,210,130,0.6)'; ctx.lineWidth = 1.4;
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(96, -14 + i * 6); for (let x = 96; x > 64; x -= 4) ctx.lineTo(x, -14 + i * 6 + Math.sin(x * 0.4 + i) * 2.4); ctx.stroke(); }
        sweep(ctx, t, 44, 0.26);
      },
      over: ctx => {
        // the great hump of its forehead, grown out of the head in the body's own colours
        const xa = 34, xb = 96, ya = edgeY(b, xa) + 2, yb = edgeY(b, xb) + 2;
        ctx.fillStyle = lg(ctx, 0, -64, 0, 36, [[0, '#184c4c'], [0.5, '#2c8682'], [1, '#56b4a4']]);
        ctx.beginPath(); ctx.moveTo(xa, ya); ctx.bezierCurveTo(46, -70, 84, -66, xb, yb); ctx.lineTo(xb - 8, yb + 10); ctx.lineTo(xa + 6, ya + 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rg(ctx, 66, -48, 2, 66, -48, 24, [[0, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]); ctx.fill();
        ctx.strokeStyle = 'rgba(10,40,40,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.bezierCurveTo(46, -70, 84, -66, xb, yb); ctx.stroke();
      },
      gill: [62, 34, 34, 'rgba(10,40,40,0.5)', 11],
      front: [{ k: 'pad', x: 54, y: 16, ang: 2.5, len: 30, w: 12, fill: 'rgba(220,200,110,0.9)', rays: 'rgba(100,80,20,0.3)' }],
      eye: [80, -10, 6, '#f0d080', { irisEdge: '#a07010' }],
      top: ctx => {
        line(ctx, [86, -12, 94, -18, 100, -16], 'rgba(10,40,40,0.6)', 1.4);
        line(ctx, [74, -8, 66, -10, 58, -6], 'rgba(10,40,40,0.6)', 1.4);
        // thick lips
        ctx.fillStyle = '#7ac0aa'; ctx.beginPath(); ctx.ellipse(99, 15, 6, 4, 0.2, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(10,40,40,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
        line(ctx, [104, 16, 98, 18, 90, 17], 'rgba(10,40,40,0.7)', 1.6);
      },
    }), [-120, 107, -72, 62]);
  }

  // ---- Frostveil Fjord ----
  {
    // the Sea Angel: a hand-sized, glass-clear sea snail that flies on two little wings
    reg('seaangel', (ctx, t) => {
      const flap = Math.sin(t * 4.2);
      const pts = [[0, -70], [0, -56], [0, -36], [2, -10], [4, 16], [5, 40], [4 + Math.sin(t * 2) * 2, 62], [2 + Math.sin(t * 2) * 4, 78]];
      const ws = [12, 15, 14, 16, 15, 11, 6, 1.5];
      // the wings, beating
      for (const s of [-1, 1]) {
        const a = s * (0.9 + flap * 0.45);
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(s * 6, -26); ctx.bezierCurveTo(s * 40, -60 + flap * 10, s * 70, -24 + flap * 20, s * 30 + Math.sin(a) * 30, -2 + flap * 16); ctx.quadraticCurveTo(s * 18, -12, s * 6, -12); ctx.closePath(); },
          lg(ctx, 0, -50, 0, 10, [[0, 'rgba(220,240,255,0.7)'], [1, 'rgba(180,220,255,0.45)']]), { edge: 'rgba(255,255,255,0.75)', ew: 1.4 });
      }
      const body = spineBody(ctx, pts, ws);
      body(); ctx.fillStyle = lg(ctx, 0, -80, 0, 80, [[0, 'rgba(230,246,255,0.75)'], [1, 'rgba(190,220,255,0.55)']]); ctx.fill();
      clipTo(ctx, body, () => {
        // the orange-red heart and gut, glowing through
        ctx.fillStyle = rg(ctx, 2, 4, 0, 2, 4, 26, [[0, 'rgba(255,120,60,0.95)'], [0.6, 'rgba(255,80,50,0.7)'], [1, 'rgba(255,80,50,0)']]); ctx.beginPath(); ctx.ellipse(2, 6, 10, 22, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,160,100,0.85)'; ctx.beginPath(); ctx.ellipse(0, -48, 8, 7, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-8, -60); ctx.quadraticCurveTo(-12, 0, -6, 40); ctx.stroke();
      });
      body(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
      // the two little horns on its head
      for (const s of [-1, 1]) line(ctx, [s * 6, -78, s * 10, -86, s * 12, -88], 'rgba(255,200,180,0.9)', 2);
      if (!PLAIN) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rg(ctx, 0, 0, 0, 0, 0, 60, [[0, 'rgba(255,140,110,0.18)'], [1, 'rgba(255,140,110,0)']]); ctx.fillRect(-60, -60, 120, 120);
      ctx.restore(); }
      for (const [x, y, ph] of [[-40, -40, 0], [36, 30, 2.4], [-20, 60, 4.2]]) sparkle(ctx, x, y, 5, '#ffffff', Math.max(0, Math.sin(t * 1.6 + ph)) * 0.8);
    }, [-65, 68, -91, 80]);
  }
  {
    const b = { n: 110, t: -86, th: 10, top: 34, bot: 30, fb: 0.12, rr: 0.36, ny: 6, k: 0.95 };
    const fc = '#4a4c4a';
    reg('greenlandshark', fish({
      b, body: [[0, '#2e2e2a'], [0.3, '#4c4c46'], [0.6, '#7c7c72'], [1, '#a8a89c']], edge: 'rgba(20,20,18,0.6)', sheen: 0.26,
      tail: { shape: 'shark', L: 50, s: 38, fill: [[0, '#2e2e2a'], [0.5, '#56564e'], [1, '#3a3a34']], edge: 'rgba(20,20,18,0.5)', sp: 1.4, amp: 0.05 },
      fins: [
        { x0: 6, x1: -14, h: 18, shape: 'tri', fill: fc },
        { x0: -40, x1: -56, h: 15, shape: 'tri', fill: fc },
        { x0: -36, x1: -52, h: 12, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        spots(ctx, 431, 36, -86, 100, -30, 14, 1.4, 3.2, 'rgba(20,20,18,0.22)');
        for (const x of [70, 65, 60, 55, 50]) line(ctx, [x, 2, x - 2, 10, x, 18], 'rgba(20,20,18,0.5)', 1.4);
        // frost glittering along its back
        for (let i = 0; i < 8; i++) sparkle(ctx, 80 - i * 20, -22 + (i % 2) * 6, 4, '#e8f6ff', Math.max(0, Math.sin(t * 1.3 + i * 1.9)) * 0.7);
        sweep(ctx, t, 36, 0.18);
      },
      front: [{ k: 'pad', x: 52, y: 20, ang: 2.3, len: 34, w: 12, thin: 0.5, fill: fc, edge: 'rgba(20,20,18,0.5)' }],
      eye: [90, -6, 3.6, '#5a6a6a', { irisEdge: '#20302e', pupil: 0.7 }],
      top: (ctx, t) => {
        // the pale copepod that hangs from its eye, a lifelong passenger
        ctx.strokeStyle = 'rgba(240,236,220,0.9)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(88, -4); ctx.quadraticCurveTo(80, 2, 70 - k * 4, 6 + k * 3 + Math.sin(t * 1.5 + k) * 2); ctx.stroke(); }
        line(ctx, [110, 8, 102, 14, 92, 13], 'rgba(20,20,18,0.7)', 1.8);
      },
    }), [-153, 112, -54, 53]);
  }
  reg('lionsmane', (ctx, t) => {
    const p = 0.5 + 0.5 * Math.sin(t * 1.4), w = 78 * (1 - p * 0.08), h = 46 * (1 + p * 0.1), top = -78 - p * 4, rim = top + h;
    // a mane of countless fine tentacles, flowing long
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const u = i / 69, x0 = -w * 0.92 + u * 1.84 * w, len = 110 + Math.sin(i * 1.7) * 30, ph = i * 0.37;
      const col = i % 3 === 0 ? '255,140,60' : i % 3 === 1 ? '255,200,110' : '230,80,50';
      ctx.strokeStyle = `rgba(${col},${0.35 + (i % 4) * 0.1})`; ctx.lineWidth = 0.8 + (i % 3) * 0.3;
      ctx.beginPath(); ctx.moveTo(x0, rim - 3);
      ctx.bezierCurveTo(x0 + Math.sin(t * 1.1 + ph) * 10, rim + len * 0.35, x0 - Math.sin(t * 0.9 + ph) * 16, rim + len * 0.7, x0 * 0.6 + Math.sin(t * 0.8 + ph) * 20, rim + len);
      ctx.stroke();
    }
    // the frilled curtains of its mouth arms
    for (let k = 0; k < 4; k++) {
      const x = -30 + k * 20, sw = Math.sin(t * 1.2 + k) * 6;
      ctx.fillStyle = `rgba(${k % 2 ? 255 : 240},${120 + k * 20},${80 + k * 10},0.55)`;
      ctx.beginPath(); ctx.moveTo(x - 10, rim - 6);
      for (let j = 0; j <= 6; j++) { const y = rim + j * 9, f = Math.sin(j * 1.8 + t * 2 + k) * 6; ctx.lineTo(x - 12 + f + sw * j / 6, y); }
      for (let j = 6; j >= 0; j--) { const y = rim + j * 9, f = Math.sin(j * 1.8 + t * 2 + k + 1) * 6; ctx.lineTo(x + 12 + f + sw * j / 6, y); }
      ctx.closePath(); ctx.fill();
    }
    // the bell: amber deepening to crimson, its rim in eight scalloped lobes
    const bell = () => {
      ctx.beginPath(); ctx.moveTo(-w, rim); ctx.bezierCurveTo(-w * 1.02, top - h * 0.15, -w * 0.5, top - 6, 0, top - 6); ctx.bezierCurveTo(w * 0.5, top - 6, w * 1.02, top - h * 0.15, w, rim);
      for (let j = 8; j > 0; j--) { const x1 = -w + (2 * w * (j - 1)) / 8, xm = (x1 + (-w + (2 * w * j) / 8)) / 2; ctx.quadraticCurveTo(xm, rim + 9, x1, rim); }
      ctx.closePath();
    };
    bell();
    ctx.fillStyle = rg(ctx, -w * 0.2, top + 6, 4, 0, top + h * 0.5, w * 1.1, [[0, 'rgba(255,214,140,0.95)'], [0.45, 'rgba(240,120,60,0.85)'], [1, 'rgba(150,30,30,0.85)']]); ctx.fill();
    clipTo(ctx, bell, () => {
      ctx.strokeStyle = 'rgba(120,20,20,0.35)'; ctx.lineWidth = 1.6;
      for (let i = -7; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(i * 2, top); ctx.quadraticCurveTo(i * 9, top + h * 0.5, i * w * 0.13, rim + 6); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,240,200,0.4)'; ctx.beginPath(); ctx.ellipse(0, top + h * 0.55, w * 0.42, h * 0.28, 0, 0, TAU); ctx.fill();
    });
    bell(); ctx.strokeStyle = 'rgba(255,220,170,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(-w * 0.2, top + h * 0.75, h * 0.8, Math.PI * 1.2, Math.PI * 1.45); ctx.stroke();
    if (!PLAIN) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rg(ctx, 0, rim, 0, 0, rim, 90, [[0, `rgba(255,150,80,${0.16 + 0.08 * p})`], [1, 'rgba(255,150,80,0)']]); ctx.fillRect(-100, rim - 90, 200, 180);
    ctx.restore(); }
    for (const [x, y, ph] of [[-50, top + 10, 0], [40, top + 20, 2], [-20, rim + 60, 4]]) sparkle(ctx, x, y, 5, '#fff4e0', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
  }, [-81, 80, -91, 110]);

  // ---- Dragonmere Sanctum ----
  {
    const b = { n: 70, t: -48, th: 10, top: 50, bot: 50, fb: 0.22, rr: 0.45, ny: 8 };
    const silk = a => [[0, `rgba(255,250,244,${0.85 * a})`], [0.6, `rgba(255,226,206,${0.6 * a})`], [1, `rgba(255,255,255,${0.3 * a})`]];
    reg('oranda', (ctx, t) => {
      // the twin silken tail
      for (const d of [-1, 1]) {
        const res = ribbon(ctx, -44, d * 5, Math.PI - d * 0.42, 96, s => 5 + 30 * Math.sin(Math.min(1, s * 1.1) * Math.PI * 0.6), t, { freq: 2, k: 3.2, amp: 14, phase: d * 0.9 });
        ctx.fillStyle = lg(ctx, -44, 0, -140, 0, silk(1)); ctx.fill();
        ribbonRays(ctx, res, 8, 'rgba(255,255,255,0.45)');
        res.build(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      }
      edgeFin(ctx, b, { x0: 28, x1: -40, h: 44, shape: 'sail', wave: 0.12, ws: 1.8, fill: 'rgba(255,244,236,0.7)', rays: 'rgba(255,255,255,0.5)', edge: 'rgba(255,255,255,0.6)' }, t);
      for (const [x, y, a, L, ph] of [[-20, 40, 2.3, 40, 2], [10, 46, 2.1, 30, 1]]) {
        const r = ribbon(ctx, x, y, a, L, s => 3 + 10 * Math.sin(s * Math.PI * 0.8), t, { freq: 3, k: 3, amp: 6, phase: ph });
        ctx.fillStyle = 'rgba(255,240,230,0.7)'; ctx.fill(); ribbonRays(ctx, r, 4, 'rgba(255,255,255,0.45)');
      }
      K.bodyShade(ctx, b, [[0, '#fffaf4'], [0.5, '#fbeee2'], [1, '#efd8c6']], 'rgba(170,110,80,0.35)', { sheen: 0.45, pattern: () => {
        scales(ctx, -48, 64, -48, 48, 9, 'rgba(255,255,255,0.45)', 0.9, 'rgba(255,200,170,0.3)');
        ctx.fillStyle = 'rgba(255,170,120,0.18)'; ctx.beginPath(); ctx.ellipse(-10, 20, 40, 20, 0, 0, TAU); ctx.fill();
        sweep(ctx, t, 60, 0.45);
      } });
      // the red cap: a raspberry hood over the crown of the head
      const capBase = []; for (let x = 74; x >= 28; x -= 4) capBase.push([x, edgeY(b, x) + 8]);
      const cap = () => { ctx.beginPath(); ctx.moveTo(28, edgeY(b, 28) + 6); ctx.bezierCurveTo(30, -66, 70, -66, 76, edgeY(b, 76) + 4); through(ctx, capBase, false); ctx.closePath(); };
      shadeFree(ctx, cap, [28, -62, 78, -18], [[0, '#c0101a'], [0.6, '#e8302e'], [1, '#ff6a4a']], 'rgba(120,10,10,0.5)', { sheen: 0.4, pattern: () => {
        const rnd = seeded(441);
        for (let i = 0; i < 34; i++) { const x = 38 + rnd() * 46, y = -60 + rnd() * 40, r = 2.6 + rnd() * 2.4; circle(ctx, x, y, r); ctx.fillStyle = 'rgba(150,10,15,0.5)'; ctx.fill(); circle(ctx, x - r * 0.3, y - r * 0.35, r * 0.4); ctx.fillStyle = 'rgba(255,200,180,0.6)'; ctx.fill(); }
      } });
      const pec = ribbon(ctx, 44, 16, 2.2, 40, s => 3 + 11 * Math.sin(s * Math.PI * 0.75), t, { freq: 2.6, k: 3, amp: 7, phase: 0.4 });
      ctx.fillStyle = 'rgba(255,240,232,0.7)'; ctx.fill(); ribbonRays(ctx, pec, 5, 'rgba(255,255,255,0.5)');
      eye(ctx, 62, -4, 6.4, '#2a2228', { pupil: 0.74, ring: 'rgba(150,90,70,0.4)' });
      line(ctx, [70, 10, 67, 14, 62, 13], 'rgba(170,90,70,0.6)', 1.4);
      for (const [x, y, ph] of [[0, -30, 0], [-30, 10, 2.2], [40, 30, 4]]) sparkle(ctx, x, y, 5, '#ffffff', Math.max(0, Math.sin(t * 1.6 + ph)) * 0.85);
    }, [-157, 78, -90, 89]);
  }
  {
    const b = { n: 100, t: -66, th: 10, top: 36, bot: 32, fb: 0.1, rr: 0.38, ny: 3 };
    const silk = (x0, x1) => (ctx => lg(ctx, x0, 0, x1, 0, [[0, 'rgba(255,236,170,0.85)'], [0.5, 'rgba(255,250,230,0.6)'], [1, 'rgba(230,240,255,0.35)']]));
    reg('butterflykoi', (ctx, t) => {
      // long butterfly fins: a streaming tail, a rippling dorsal, trailing pectorals
      for (const d of [-1, 1]) {
        const res = ribbon(ctx, -64, d * 3, Math.PI - d * 0.26, 128, s => 4 + 26 * Math.sin(Math.min(1, s * 1.05) * Math.PI * 0.58), t, { freq: 2, k: 3.4, amp: 16, phase: d * 0.7 });
        ctx.fillStyle = silk(-64, -190)(ctx); ctx.fill(); ribbonRays(ctx, res, 9, 'rgba(255,255,255,0.45)');
        res.build(); ctx.strokeStyle = 'rgba(255,250,220,0.55)'; ctx.lineWidth = 1; ctx.stroke();
      }
      const dPts = [];
      for (let i = 0; i <= 16; i++) { const s = i / 16, x = 34 - s * 104, base = edgeY(b, Math.max(-66, x)); dPts.push([x - 8, base - (14 + 18 * Math.sin(s * Math.PI * 0.9)) - Math.sin(t * 2.6 - s * 6) * 4]); }
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(36, edgeY(b, 36) + 2); through(ctx, dPts, false); ctx.lineTo(-62, edgeY(b, -62) + 2); ctx.closePath(); }, 'rgba(255,240,200,0.65)', { fan: [-10, -10, 'rgba(255,255,255,0.45)', 52], edge: 'rgba(255,250,220,0.55)' });
      for (const [x, y, a, L, ph] of [[0, 30, 2.2, 52, 1], [-40, 22, 2.5, 46, 2]]) { const r = ribbon(ctx, x, y, a, L, s => 3 + 11 * Math.sin(s * Math.PI * 0.8), t, { freq: 3, k: 3, amp: 7, phase: ph }); ctx.fillStyle = 'rgba(255,240,200,0.65)'; ctx.fill(); ribbonRays(ctx, r, 4, 'rgba(255,255,255,0.45)'); }
      K.bodyShade(ctx, b, [[0, '#a8761e'], [0.3, '#e6b23e'], [0.6, '#fbdc80'], [1, '#fff4d0']], 'rgba(120,80,10,0.4)', { sheen: 0.5, pattern: () => {
        scales(ctx, -66, 92, -36, 32, 9.5, 'rgba(160,110,20,0.35)', 1, 'rgba(255,255,230,0.6)');
        stripe(ctx, [[96, -6], [40, -30], [-20, -32], [-60, -12]], 10, 'rgba(255,250,235,0.3)');
        sweep(ctx, t, 70, 0.55, 26);
      } });
      const pec = ribbon(ctx, 54, 14, 2.15, 74, s => 4 + 15 * Math.sin(s * Math.PI * 0.75), t, { freq: 2.4, k: 3, amp: 10, phase: 0.4 });
      ctx.fillStyle = silk(54, -10)(ctx); ctx.fill(); ribbonRays(ctx, pec, 7, 'rgba(255,255,255,0.5)');
      pec.build(); ctx.strokeStyle = 'rgba(255,250,220,0.55)'; ctx.lineWidth = 1; ctx.stroke();
      gill(ctx, 72, 22, 22, 'rgba(150,100,20,0.4)', 9);
      line(ctx, [96, 7, 104, 13, 101, 20 + Math.sin(t * 2) * 2], 'rgba(200,150,60,0.9)', 1.5);
      eye(ctx, 84, -7, 5.4, '#2b2a33', { pupil: 0.7, ring: 'rgba(140,90,20,0.4)' });
      line(ctx, [100, 3, 96, 7, 90, 7], 'rgba(140,90,20,0.6)', 1.4);
      for (const [x, y, ph] of [[30, -20, 0], [-30, 0, 2], [-120, 20, 3.4], [60, 30, 5]]) sparkle(ctx, x, y, 5.5, '#fff8e0', Math.max(0, Math.sin(t * 1.7 + ph)) * 0.9);
    }, [-208, 104, -83, 92]);
  }
  {
    const b = { n: 104, t: -80, th: 11, top: 42, bot: 36, fb: 0.14, rr: 0.4, ny: 6 };
    const fc = 'rgba(236,100,48,0.92)';
    reg('mahseer', fish({
      b, body: [[0, '#5a4216'], [0.3, '#a8782a'], [0.55, '#e0b04a'], [0.8, '#f4d688'], [1, '#fbeed0']], edge: 'rgba(80,50,10,0.5)', sheen: 0.42,
      tail: { shape: 'fork', L: 54, s: 42, fill: [[0, '#c8401c'], [0.5, '#ff8a3a'], [1, '#c8401c']], rays: 'rgba(90,20,0,0.3)' },
      fins: [
        { x0: 12, x1: -24, h: 36, shape: 'peak', fill: fc, rays: 'rgba(90,20,0,0.3)' },
        { x0: -36, x1: -60, h: 26, shape: 'back', bottom: true, fill: fc },
        { x0: 18, x1: 2, h: 22, shape: 'tri', bottom: true, fill: fc },
      ],
      pat: (ctx, t) => {
        // great golden scales, each with its own dark rim and light
        for (let row = 0, y = -40; y <= 36; y += 6.5, row++) for (let x = 94 - (row % 2) * 6.5; x >= -82; x -= 13) {
          ctx.beginPath(); ctx.arc(x, y, 7.2, Math.PI * 0.5, Math.PI * 1.5); ctx.strokeStyle = 'rgba(110,70,10,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.beginPath(); ctx.arc(x + 1.6, y, 5.4, Math.PI * 0.65, Math.PI * 1.35); ctx.strokeStyle = 'rgba(255,246,200,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        }
        sweep(ctx, t, 58, 0.5, 26);
      },
      gill: [76, 26, 28, 'rgba(100,60,10,0.5)', 11],
      front: [{ k: 'pad', x: 68, y: 14, ang: 2.55, len: 28, w: 10, fill: fc, rays: 'rgba(90,20,0,0.3)' }],
      eye: [88, -10, 6, '#f2d080', { irisEdge: '#a06010' }],
      top: (ctx, t) => {
        // the thick lips and two pairs of barbels
        ctx.fillStyle = '#d8a060'; ctx.beginPath(); ctx.ellipse(101, 12, 6, 4, 0.3, 0, TAU); ctx.fill();
        line(ctx, [106, 10, 100, 15, 92, 14], 'rgba(80,50,10,0.7)', 1.6);
        ctx.strokeStyle = 'rgba(190,130,60,0.9)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(100, 14); ctx.quadraticCurveTo(102, 22, 98 + Math.sin(t * 2) * 2, 28); ctx.moveTo(104, 6); ctx.quadraticCurveTo(110, 10, 112 + Math.sin(t * 2 + 1) * 2, 16); ctx.stroke();
        for (const [x, y, ph] of [[40, -24, 0], [-30, -10, 2.2], [70, 20, 4]]) sparkle(ctx, x, y, 5.5, '#fff6d8', Math.max(0, Math.sin(t * 1.6 + ph)) * 0.9);
      },
    }), [-141, 116, -65, 52]);
  }

  // ---- Sirensong Cove ----
  reg('nautilus', (ctx, t) => {
    const bob = Math.sin(t * 1.3) * 1.5, cx = -14, cy = 4 + bob, R = 66;
    // tentacles reaching from the shell's mouth
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const y0 = cy - 2 + i * 2.4, a = -0.5 + i * 0.065, L = 40 + (i % 4) * 8, ph = i * 0.8;
      const x1 = 54 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L + Math.sin(t * 2 + ph) * 4;
      ctx.strokeStyle = i % 2 ? 'rgba(236,214,186,0.95)' : 'rgba(214,186,156,0.95)'; ctx.lineWidth = 2.4 - (i % 3) * 0.4;
      ctx.beginPath(); ctx.moveTo(48, y0); ctx.quadraticCurveTo(48 + Math.cos(a) * L * 0.6, y0 + Math.sin(a) * L * 0.6 - Math.sin(t * 2 + ph) * 3, x1, y1); ctx.stroke();
    }
    const shell = () => { circle(ctx, cx, cy, R); };
    shadeFree(ctx, shell, [cx - R, cy - R, cx + R, cy + R], [[0, '#fbf2e2'], [0.5, '#f4e6cc'], [1, '#e6d2b0']], 'rgba(110,70,30,0.55)', { sheen: 0.45, pattern: () => {
      // tiger stripes on the older half of the shell, curling out from the centre
      ctx.fillStyle = 'rgba(160,80,30,0.85)';
      for (let i = 0; i < 13; i++) {
        const a = -2.9 + i * 0.36, w = 0.1 + (i % 2) * 0.04;
        ctx.beginPath();
        for (let k = 0; k <= 10; k++) { const r = 14 + k * 5.6, aa = a + k * 0.07; ctx[k ? 'lineTo' : 'moveTo'](cx + Math.cos(aa) * r, cy + Math.sin(aa) * r); }
        for (let k = 10; k >= 0; k--) { const r = 14 + k * 5.6, aa = a + w + k * 0.085; ctx.lineTo(cx + Math.cos(aa) * r, cy + Math.sin(aa) * r); }
        ctx.closePath(); ctx.fill();
      }
      // the whorl turning in to its navel
      ctx.strokeStyle = 'rgba(110,70,30,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (let k = 0; k <= 60; k++) { const a = k * 0.2, r = 4 + k * 0.42; ctx[k ? 'lineTo' : 'moveTo'](cx - 6 + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(70,40,20,0.7)'; circle(ctx, cx - 6, cy, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(cx - 20, cy - 34, 26, 10, -0.5, 0, TAU); ctx.fill();
      sweep(ctx, t, 40, 0.3, 26);
    } });
    // the hood: leathery, brown with pale spots, over the mouth of the shell
    const hood = () => { ctx.beginPath(); ctx.moveTo(22, cy - 44); ctx.bezierCurveTo(46, cy - 46, 62, cy - 26, 60, cy - 2); ctx.lineTo(42, cy + 4); ctx.bezierCurveTo(36, cy - 14, 30, cy - 28, 22, cy - 44); ctx.closePath(); };
    shadeFree(ctx, hood, [22, cy - 46, 62, cy + 4], [[0, '#6a3a1c'], [1, '#a8683a']], 'rgba(60,30,10,0.6)', { pattern: () => spots(ctx, 451, 16, 24, 60, cy - 44, cy, 1.6, 3.2, 'rgba(250,236,210,0.8)') });
    // its pinhole eye
    circle(ctx, 50, cy + 10, 5.6); ctx.fillStyle = '#d8b890'; ctx.fill(); ctx.strokeStyle = 'rgba(60,30,10,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    circle(ctx, 50.5, cy + 10, 2.6); ctx.fillStyle = '#0c0a08'; ctx.fill();
    for (const [x, y, ph] of [[-40, -40, 0], [20, 50, 2], [-60, 40, 4]]) sparkle(ctx, x, y, 5, '#fff4e0', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
  }, [-83, 120, -67, 77]);
  {
    // the Mimic Octopus: banded arms streaming behind as it jets along
    reg('octopus', (ctx, t) => {
      for (let i = 0; i < 8; i++) {
        const y = -12 + i * 4.6, a = Math.PI + (i - 3.5) * 0.06, L = 112 + (i % 3) * 14;
        const res = ribbon(ctx, 30, y, a, L, s => 9 * Math.pow(1 - s, 0.85) + 0.9, t, { freq: 1.7 + (i % 2) * 0.3, k: 3.4, amp: 14 + (i % 3) * 5, phase: i * 0.9 });
        ctx.fillStyle = i % 2 ? '#7a4a2a' : '#8a5634'; ctx.fill();
        // cream bands across each arm
        ctx.fillStyle = 'rgba(246,234,214,0.95)';
        for (let k = 1; k < res.C.length - 1; k += 3) { ctx.beginPath(); ctx.moveTo(res.L[k][0], res.L[k][1]); ctx.lineTo(res.L[k + 1][0], res.L[k + 1][1]); ctx.lineTo(res.R[k + 1][0], res.R[k + 1][1]); ctx.lineTo(res.R[k][0], res.R[k][1]); ctx.closePath(); ctx.fill(); }
        res.build(); ctx.strokeStyle = 'rgba(50,25,10,0.45)'; ctx.lineWidth = 1; ctx.stroke();
      }
      const pulse = Math.sin(t * 2.6) * 2;
      const mantle = () => { ctx.beginPath(); ctx.ellipse(70, -8, 40 - pulse * 0.5, 24 + pulse, -0.12, 0, TAU); };
      const headP = () => { ctx.beginPath(); ctx.ellipse(34, 4, 22, 18, 0, 0, TAU); };
      shadeFree(ctx, headP, [12, -14, 56, 22], [[0, '#7a4a2a'], [1, '#c09070']], 'rgba(50,25,10,0.5)');
      shadeFree(ctx, mantle, [30, -32, 110, 16], [[0, '#6a3c20'], [0.5, '#9a6440'], [1, '#e0c0a0']], 'rgba(50,25,10,0.55)', { sheen: 0.35, pattern: () => {
        ctx.fillStyle = 'rgba(246,234,214,0.85)';
        for (const x of [52, 74, 96]) { ctx.beginPath(); ctx.ellipse(x, -8, 5, 26, -0.1, 0, TAU); ctx.fill(); }
        spots(ctx, 461, 20, 34, 106, -30, 14, 1, 2.4, 'rgba(60,30,15,0.5)');
      } });
      // the eye on its little turret, and the siphon
      ctx.fillStyle = '#9a6440'; ctx.beginPath(); ctx.ellipse(36, -10, 8, 9, 0, 0, TAU); ctx.fill();
      eye(ctx, 36, -11, 5.4, '#e8c060', { irisEdge: '#806010', pupil: 0.5 });
      ctx.fillStyle = '#0c0a08'; ctx.fillRect(32, -12, 8.6, 2.2);
      ctx.fillStyle = '#a87050'; ctx.beginPath(); ctx.ellipse(28, 16, 8, 4, 0.4, 0, TAU); ctx.fill();
      for (const [x, y, ph] of [[80, -40, 0], [-40, 20, 2.2], [-90, -10, 4]]) sparkle(ctx, x, y, 5, '#fff4e0', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
    }, [-115, 113, -37, 36]);
  }
  {
    // the Painted Frogfish: a lumpy, lure-waving ambusher that walks on its fins
    const blob = [[66, -12], [56, -40], [22, -56], [-22, -52], [-54, -28], [-62, 6], [-46, 36], [-8, 52], [30, 48], [56, 28], [68, 4], [66, -12]];
    reg('frogfish', (ctx, t) => {
      const sw = Math.sin(t * 2.4) * 0.1;
      tailX(ctx, -56, 'round', 30, 26, sw, 'rgba(250,170,60,0.92)', { rays: 'rgba(150,60,20,0.3)', edge: 'rgba(200,60,80,0.6)', ew: 1.6 });
      // the lure: a rod on its snout, a little tuft that dances
      const lx = 88 + Math.sin(t * 3.2) * 6, ly = -64 + Math.cos(t * 3.2) * 4;
      ctx.strokeStyle = '#c87a40'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(58, -36); ctx.quadraticCurveTo(70, -60, lx, ly); ctx.stroke();
      ctx.fillStyle = '#ff6a8a'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(lx + Math.cos(k * 1.3 + t * 4) * 3, ly + Math.sin(k * 1.3 + t * 4) * 3, 3.4, 2, k, 0, TAU); ctx.fill(); }
      // the hand-like fins it walks with
      for (const [x, y, ph] of [[16, 40, 0], [40, 36, 1.4]]) {
        const st = Math.sin(t * 1.8 + ph) * 4;
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x - 4, y + 16, x + st, y + 24); ctx.lineTo(x + 14 + st, y + 26); ctx.quadraticCurveTo(x + 10, y + 14, x + 8, y); ctx.closePath(); }, '#f08a3a', { edge: 'rgba(150,50,20,0.6)', fan: [x + 6 + st, y + 30, 'rgba(150,50,20,0.35)', 16] });
      }
      const body = () => { ctx.beginPath(); through(ctx, blob, true); ctx.closePath(); };
      shadeFree(ctx, body, [-62, -56, 68, 52], [[0, '#f07a1a'], [0.4, '#ffb030'], [0.75, '#ffd060'], [1, '#ffe4a0']], 'rgba(150,60,20,0.6)', { sheen: 0.35, pattern: () => {
        ctx.fillStyle = 'rgba(240,80,110,0.55)';
        for (const [x, y, rx, ry] of [[-24, -30, 18, 12], [10, 20, 16, 12], [-40, 14, 12, 10], [34, -24, 12, 9]]) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.4, 0, TAU); ctx.fill(); }
        const rnd = seeded(471);
        for (let i = 0; i < 14; i++) ocellus(ctx, -50 + rnd() * 100, -44 + rnd() * 84, 2.4 + rnd() * 2, 'rgba(120,40,30,0.9)', 'rgba(255,250,230,0.9)', { glint: false });
        for (let i = 0; i < 40; i++) { const x = -56 + rnd() * 118, y = -50 + rnd() * 98; circle(ctx, x, y, 1.6); ctx.fillStyle = 'rgba(255,240,200,0.5)'; ctx.fill(); }
      } });
      // the little warts of its outline, a wide upturned mouth, a small eye
      ctx.fillStyle = '#ffb040';
      for (let i = 1; i < blob.length - 1; i += 1) { const [x, y] = blob[i]; circle(ctx, x, y, 3.4); ctx.fill(); }
      ctx.strokeStyle = 'rgba(120,40,20,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(68, -12); ctx.quadraticCurveTo(64, 4, 50, 6); ctx.stroke();
      eye(ctx, 44, -26, 5.4, '#ffe080', { irisEdge: '#c07010', pupil: 0.62 });
      for (const [x, y, ph] of [[-30, -40, 0], [30, 50, 2.2]]) sparkle(ctx, x, y, 5, '#fff4e0', Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8);
    }, [-90, 102, -76, 74]);
  }
  {
    // the Firefly Squid: a finger-long squid that lights the night sea blue
    reg('fireflysquid', (ctx, t) => {
      const pulse = 0.6 + 0.4 * Math.sin(t * 3);
      // arms and the two long tentacles, reaching forward
      for (let i = 0; i < 8; i++) {
        const y0 = -8 + i * 2.4, a = (i - 3.5) * 0.08, len = 46 + (3.5 - Math.abs(i - 3.5)) * 4;
        const r = ribbon(ctx, 50, y0, a, len, s => 3 * (1 - s) + 0.6, t, { freq: 3, k: 3, amp: 3, phase: i });
        ctx.fillStyle = 'rgba(170,70,60,0.9)'; ctx.fill(); void r;
      }
      const tips = [];
      for (const d of [-1, 1]) { const r = ribbon(ctx, 50, d * 3, d * 0.12, 74, s => 1.6 * (1 - s) + 0.6, t, { freq: 2.6, k: 3, amp: 5, phase: d }); ctx.fillStyle = 'rgba(170,70,60,0.85)'; ctx.fill(); tips.push(r.C[r.C.length - 1]); }
      // diamond fins at the end of the mantle
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-88, -22 - Math.sin(t * 5) * 3); ctx.lineTo(-104, 0); ctx.lineTo(-88, 22 + Math.sin(t * 5) * 3); ctx.closePath(); }, 'rgba(180,80,70,0.75)', { edge: 'rgba(90,30,30,0.5)' });
      const mantle = () => { ctx.beginPath(); through(ctx, [[-104, 0], [-90, -10], [-40, -17], [20, -16], [36, -12], [36, 12], [20, 16], [-40, 17], [-90, 10], [-104, 0]], true); ctx.closePath(); };
      const head = () => { ctx.beginPath(); ctx.ellipse(44, 0, 14, 13, 0, 0, TAU); };
      shadeFree(ctx, head, [30, -13, 58, 13], [[0, '#8a2e2a'], [1, '#c8705a']], 'rgba(80,20,20,0.5)');
      shadeFree(ctx, mantle, [-104, -17, 36, 17], [[0, '#7a2422'], [0.5, '#b04a40'], [1, '#e0907a']], 'rgba(80,20,20,0.55)', { sheen: 0.35, pattern: () => spots(ctx, 481, 60, -100, 34, -16, 16, 0.8, 1.8, 'rgba(90,20,20,0.45)') });
      eye(ctx, 46, -3, 7, '#b8d8ff', { irisEdge: '#3a6aa0', pupil: 0.62, ring: 'rgba(120,200,255,0.6)' });
      // the lights: a scatter over its body, a bright trio at each long arm's tip
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const rnd = seeded(482);
      for (let i = 0; i < 44; i++) {
        const x = -98 + rnd() * 150, y = (rnd() - 0.5) * 28 * (x < -80 ? 0.4 : 1), tw = 0.5 + 0.5 * Math.sin(t * (2 + rnd() * 3) + rnd() * TAU);
        ctx.fillStyle = `rgba(90,190,255,${0.45 + 0.5 * tw})`; circle(ctx, x, y, 1.1 + rnd() * 0.8); ctx.fill();
      }
      for (const [x, y] of tips) for (let k = 0; k < 3; k++) {
        const px = x - k * 4, py = y;
        ctx.fillStyle = rg(ctx, px, py, 0, px, py, 12, [[0, `rgba(160,230,255,${0.9 * pulse})`], [0.4, `rgba(60,170,255,${0.45 * pulse})`], [1, 'rgba(60,170,255,0)']]); ctx.fillRect(px - 12, py - 12, 24, 24);
      }
      if (!PLAIN) { ctx.fillStyle = rg(ctx, 0, 0, 0, 0, 0, 120, [[0, `rgba(60,150,255,${0.1 + 0.06 * pulse})`], [1, 'rgba(60,150,255,0)']]); ctx.fillRect(-120, -120, 240, 240); }
      ctx.restore();
    }, [-108, 135, -29, 29]);
  }
  /* ================= LEGENDARY ================= */

  const twinkle = (ctx, t, pts, col = '#ffffff', r = 6) => { if (PLAIN) return; for (const [x, y, ph] of pts) sparkle(ctx, x, y, r, col, Math.max(0, Math.sin(t * 1.6 + ph)) * 0.95); };
  // drifting motes of light, rising
  const motes = (ctx, t, n, x0, x1, y0, y1, rgb, seed = 7) => {
    if (PLAIN) return;
    const rnd = seeded(seed);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const sp = 0.12 + rnd() * 0.16, ph = (t * sp + rnd()) % 1, x = x0 + rnd() * (x1 - x0) + Math.sin(t + i) * 4, y = y1 - ph * (y1 - y0), a = Math.sin(ph * Math.PI);
      ctx.fillStyle = `rgba(${rgb},${0.75 * a})`; circle(ctx, x, y, 1.2 + (i % 3) * 0.6); ctx.fill();
    }
    ctx.restore();
  };

  // ---- Coralspire Lagoon ----
  // the Manta Ray, seen from above as it flies: wings beating slow, white shoulders, horned head
  reg('mantaray', (ctx, t) => {
    const f = Math.cos(t * 1.4), span = 92 * (0.8 + 0.2 * f), sw = 12 * f;
    const tl = ribbon(ctx, -54, 0, Math.PI, 100, s => 3.2 * (1 - s) + 0.6, t, { freq: 1.4, k: 2.6, amp: 7 });
    ctx.fillStyle = '#18202c'; ctx.fill(); void tl;
    const wing = sg => () => {
      ctx.beginPath(); ctx.moveTo(66, sg * 12);
      ctx.bezierCurveTo(46, sg * span * 0.5, 4 + sw, sg * span * 0.92, -30 + sw * 1.4, sg * span);
      ctx.bezierCurveTo(-24 + sw, sg * span * 0.62, -34, sg * 28, -58, sg * 8);
      ctx.lineTo(-58, 0); ctx.lineTo(66, 0); ctx.closePath();
    };
    for (const sg of [-1, 1]) {
      shadeFree(ctx, wing(sg), [-60, -span, 70, span], sg < 0 ? [[0, '#2c3e56'], [0.5, '#0e1620'], [1, '#0e1620']] : [[0, '#0e1620'], [0.5, '#0e1620'], [1, '#2c3e56']], 'rgba(120,200,255,0.7)', { sheen: 0.12, belly: 0.04, pattern: () => {
        // the white shoulder patches, and pale freckles
        ctx.fillStyle = 'rgba(236,244,250,0.92)';
        ctx.beginPath(); ctx.moveTo(48, sg * 18); ctx.quadraticCurveTo(26, sg * 30, 4 + sw * 0.5, sg * 56); ctx.quadraticCurveTo(10, sg * 34, 30, sg * 16); ctx.closePath(); ctx.fill();
        spots(ctx, sg < 0 ? 501 : 502, 18, -30, 40, sg < 0 ? -span * 0.8 : 10, sg < 0 ? -10 : span * 0.8, 0.8, 1.8, 'rgba(200,230,250,0.25)');
        // the wing's leading edge catching the light
        ctx.strokeStyle = 'rgba(140,210,255,0.4)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(60, sg * 18); ctx.bezierCurveTo(42, sg * span * 0.5, 4 + sw, sg * span * 0.88, -28 + sw * 1.4, sg * span * 0.97); ctx.stroke();
      } });
    }
    // the body down the middle, and the broad head with its mouth
    const body = () => { ctx.beginPath(); ctx.ellipse(8, 0, 66, 20, 0, 0, TAU); };
    shadeFree(ctx, body, [-58, -20, 74, 20], [[0, '#1a2636'], [0.5, '#0c121a'], [1, '#1a2636']], 'rgba(120,200,255,0.2)', { sheen: 0.24, pattern: () => {
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.ellipse(20, -6, 40, 6, 0, 0, TAU); ctx.fill();
      sweep(ctx, t, 50, 0.22, 26);
    } });
    ctx.fillStyle = '#0c1018'; ctx.fillRect(72, -14, 6, 28);
    // the two curled horns (head fins) that steer food into its mouth
    for (const sg of [-1, 1]) {
      const c = Math.sin(t * 1.8 + sg) * 3;
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(70, sg * 12); ctx.quadraticCurveTo(92, sg * 18, 96 + c, sg * 8); ctx.quadraticCurveTo(86, sg * 10, 72, sg * 4); ctx.closePath(); }, '#2c3c52', { edge: 'rgba(170,210,240,0.5)' });
      eye(ctx, 66, sg * 20, 3.4, '#2a3040', { pupil: 0.7 });
    }
    twinkle(ctx, t, [[20, -60, 0], [-10, 70, 2], [60, 30, 4], [-80, -10, 5]], '#e8f6ff');
    motes(ctx, t, 16, -120, 90, -90, 90, '200,240,255', 503);
  }, [-157, 102, -95, 94]);
  {
    // the Green Sea Turtle: a patterned shell, a scaled face, great wing-like flippers
    const plates = (ctx, seed, x0, x1, y0, y1, col) => { const rnd = seeded(seed); ctx.strokeStyle = col; ctx.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = 3 + rnd() * 3; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + rnd() * 0.3; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.stroke(); } };
    const flipper = (ctx, x, y, ang, len, w, fill, seed) => {
      const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
      const P = (u, v) => [x + ca * len * u + nx * w * v, y + sa * len * u + ny * w * v];
      const build = () => { ctx.beginPath(); ctx.moveTo(...P(0, -0.5)); through(ctx, [P(0, -0.5), P(0.3, -1), P(0.7, -0.75), P(1, 0), P(0.6, 0.35), P(0.2, 0.55), P(0, 0.5)], false); ctx.closePath(); };
      fin(ctx, build, fill, { edge: 'rgba(40,40,20,0.6)', ew: 1.3, deco: () => plates(ctx, seed, Math.min(x, P(1, 0)[0]) - 10, Math.max(x, P(1, 0)[0]) + 10, Math.min(y, P(1, 0)[1]) - 12, Math.max(y, P(1, 0)[1]) + 12, 'rgba(250,240,190,0.55)') });
    };
    reg('seaturtle', (ctx, t) => {
      const row = Math.sin(t * 1.2);
      flipper(ctx, 30, 8, 2.75 + row * 0.3, 60, 15, '#4a5a2a', 511);
      flipper(ctx, -52, 10, 2.9 + row * 0.15, 26, 10, '#4a5a2a', 512);
      // neck and head
      const head = () => { ctx.beginPath(); ctx.moveTo(52, -8); ctx.quadraticCurveTo(70, -26, 96, -24); ctx.quadraticCurveTo(112, -20, 110, -8); ctx.quadraticCurveTo(108, 2, 96, 4); ctx.quadraticCurveTo(74, 8, 52, 12); ctx.closePath(); };
      shadeFree(ctx, head, [52, -26, 112, 12], [[0, '#6a6a30'], [0.5, '#8a8a46'], [1, '#d8d0a0']], 'rgba(40,40,20,0.6)', { pattern: () => plates(ctx, 513, 60, 108, -24, 8, 'rgba(250,236,170,0.75)') });
      ctx.fillStyle = '#e8dcae'; ctx.beginPath(); ctx.moveTo(110, -8); ctx.quadraticCurveTo(114, -2, 106, 2); ctx.lineTo(102, -3); ctx.closePath(); ctx.fill();
      line(ctx, [110, -4, 104, -1, 96, -2], 'rgba(40,40,20,0.7)', 1.4);
      eye(ctx, 94, -12, 4.2, '#3a2a18', { pupil: 0.72 });
      line(ctx, [100, -17, 94, -19, 88, -16], 'rgba(40,40,20,0.6)', 1.3);
      // the shell: a dome of patterned plates over a pale rim
      const rim = () => { ctx.beginPath(); ctx.moveTo(62, 4); ctx.quadraticCurveTo(40, 22, -6, 22); ctx.quadraticCurveTo(-52, 20, -70, 4); ctx.closePath(); };
      shadeFree(ctx, rim, [-70, 4, 62, 22], [[0, '#e8dca0'], [1, '#c8b878']], 'rgba(40,40,20,0.5)');
      const shell = () => { ctx.beginPath(); ctx.moveTo(64, 2); ctx.bezierCurveTo(56, -40, 0, -54, -36, -42); ctx.bezierCurveTo(-60, -32, -74, -12, -72, 4); ctx.closePath(); };
      shadeFree(ctx, shell, [-74, -54, 64, 4], [[0, '#5a4a22'], [0.5, '#7a6a30'], [1, '#4a4a22']], 'rgba(40,30,10,0.65)', { sheen: 0.35, pattern: () => {
        const cells = [[40, -18], [14, -30], [-14, -34], [-42, -24], [-58, -8], [22, -8], [-8, -12], [-36, -6], [46, -2]];
        for (const [x, y] of cells) {
          ctx.fillStyle = rg(ctx, x, y, 1, x, y, 16, [[0, 'rgba(230,190,90,0.7)'], [0.6, 'rgba(150,110,40,0.4)'], [1, 'rgba(60,40,10,0.2)']]);
          ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.2; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 14, y + Math.sin(a) * 11); } ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(40,30,10,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,230,160,0.35)'; ctx.lineWidth = 1;
          for (let k = 0; k < 7; k++) { const a = k * TAU / 7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 8); ctx.stroke(); }
        }
        sweep(ctx, t, 40, 0.3, 26);
      } });
      flipper(ctx, 34, 12, 2.4 + row * 0.38, 76, 18, '#5a6a32', 514);
      flipper(ctx, -48, 14, 2.6 + row * 0.2, 30, 11, '#5a6a32', 515);
      twinkle(ctx, t, [[0, -60, 0], [80, -40, 2], [-80, 30, 4], [40, 60, 5]], '#f0fff0');
      motes(ctx, t, 12, -90, 110, -70, 80, '220,255,220', 516);
    }, [-79, 113, -49, 87]);
  }

  // ---- Frostveil Fjord ----
  {
    const topP = [[74, 0], [72, -8], [66, -16], [54, -23], [30, -29], [0, -31], [-30, -28], [-60, -21], [-86, -13], [-104, -8], [-114, -6]];
    const botP = [[-114, 6], [-104, 7], [-86, 11], [-60, 18], [-30, 25], [0, 28], [30, 26], [54, 20], [66, 12], [72, 6], [74, 0]];
    reg('narwhal', (ctx, t) => {
      const beat = Math.sin(t * 1.8) * 8, bend = x => (x < -10 ? beat * Math.pow((-x - 10) / 104, 2) : 0);
      const T = topP.map(([x, y]) => [x, y + bend(x)]), B = botP.map(([x, y]) => [x, y + bend(x)]);
      const body = () => { ctx.beginPath(); through(ctx, T.concat(B), true); ctx.closePath(); };
      // the far flipper, the flukes
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(46, 14); ctx.bezierCurveTo(44, 24, 38, 30, 30, 30); ctx.bezierCurveTo(36, 24, 38, 18, 36, 14); ctx.closePath(); }, '#4a5460');
      ctx.save(); ctx.translate(-112, bend(-112)); ctx.rotate(Math.cos(t * 1.8) * 0.2);
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(2, -3); ctx.bezierCurveTo(-12, -10, -28, -18, -44, -14); ctx.bezierCurveTo(-36, -6, -32, -2, -30, 0); ctx.lineTo(0, 2); ctx.closePath(); }, '#46505c', { edge: 'rgba(20,26,34,0.5)' });
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(2, 2); ctx.bezierCurveTo(-14, 10, -32, 22, -50, 20); ctx.bezierCurveTo(-40, 10, -34, 4, -30, 0); ctx.lineTo(0, -3); ctx.closePath(); }, '#6a7480', { edge: 'rgba(20,26,34,0.5)' });
      ctx.restore();
      shadeFree(ctx, body, [-114, -31, 74, 28], [[0, '#4a525c'], [0.35, '#7a828c'], [0.6, '#c4c8cc'], [1, '#f0f0ec']], 'rgba(20,26,34,0.55)', { sheen: 0.35, belly: 0.08, pattern: () => {
        // mottled grey and white, darkest along the back
        const rnd = seeded(521);
        for (let i = 0; i < 120; i++) {
          const x = -110 + rnd() * 180, y0 = -30 + rnd() * 50, y = y0 + bend(x), d = 1 - (y0 + 30) / 50;
          ctx.fillStyle = `rgba(36,42,50,${0.25 + 0.45 * d})`; ctx.beginPath(); ctx.ellipse(x, y, 2 + rnd() * 3.5, 1.4 + rnd() * 2.4, rnd() * 3, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
        ctx.beginPath(); through(ctx, [[62, -18], [30, -27], [-10, -28 + bend(-10)], [-50, -21 + bend(-50)]], true); ctx.stroke();
        sweep(ctx, t, 44, 0.3, 30);
      } });
      // the near flipper
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(50, 16); ctx.bezierCurveTo(48, 28, 40, 38, 28, 40); ctx.bezierCurveTo(30, 34, 36, 24, 38, 16); ctx.closePath(); }, '#5a6470', { edge: 'rgba(20,26,34,0.5)' });
      // the tusk: a single spiralled tooth, longer than a man is tall
      const tusk = () => { ctx.beginPath(); ctx.moveTo(66, -10); ctx.lineTo(184, -24); ctx.lineTo(184, -22.6); ctx.lineTo(66, -2); ctx.closePath(); };
      tusk(); ctx.fillStyle = lg(ctx, 0, -14, 0, -4, [[0, '#fffbee'], [0.5, '#efe4c8'], [1, '#c8b890']]); ctx.fill();
      clipTo(ctx, tusk, () => { ctx.strokeStyle = 'rgba(140,120,80,0.6)'; ctx.lineWidth = 1.1; for (let x = 70; x < 186; x += 6) { ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x - 7, 2); ctx.stroke(); } });
      tusk(); ctx.strokeStyle = 'rgba(110,90,60,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      eye(ctx, 50, -6, 3.4, '#2a2a30', { pupil: 0.72 });
      line(ctx, [72, 4, 66, 6, 60, 5], 'rgba(20,26,34,0.5)', 1.2);
      ctx.fillStyle = 'rgba(30,36,44,0.6)'; ctx.beginPath(); ctx.ellipse(28, -29, 3.6, 1.6, 0, 0, TAU); ctx.fill();
      twinkle(ctx, t, [[120, -40, 0], [180, -10, 2.4], [0, -50, 4], [-80, 30, 5]], '#e8f6ff');
      motes(ctx, t, 14, -110, 180, -60, 50, '220,240,255', 522);
    }, [-170, 186, -34, 48]);
  }

  // ---- Dragonmere Sanctum ----
  {
    // the Chinese Giant Salamander: the largest amphibian alive, as old as the rivers
    reg('salamander', (ctx, t) => {
      const st = Math.sin(t * 1.6);
      const tl = ribbon(ctx, -26, 2, Math.PI + 0.04, 100, s => 13 * Math.pow(1 - s, 0.55) + 1 + (s > 0.15 ? 7 * Math.sin((s - 0.15) / 0.85 * Math.PI) : 0), t, { freq: 1.6, k: 3, amp: 9 });
      ctx.fillStyle = 'rgba(110,86,52,0.9)'; ctx.fill();
      const tb = ribbon(ctx, -26, 2, Math.PI + 0.04, 100, s => 13 * Math.pow(1 - s, 0.55) + 1, t, { freq: 1.6, k: 3, amp: 9 });
      ctx.fillStyle = lg(ctx, 0, -14, 0, 16, [[0, '#3a2c1a'], [0.5, '#6a5232'], [1, '#a88c60']]); ctx.fill();
      clipTo(ctx, tb.build, () => alongSpots(ctx, tb, s => 13 * Math.pow(1 - s, 0.55) + 1, 531, 40, 0, 1, 1.6, 3.6, 'rgba(30,20,10,0.5)'));
      void tl;
      // the far legs
      const leg = (x, y, ph, col) => {
        const sw = Math.sin(t * 1.6 + ph) * 5;
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 7, y - 4); ctx.quadraticCurveTo(x - 8 + sw * 0.4, y + 10, x - 4 + sw, y + 18); ctx.lineTo(x + 8 + sw, y + 18); ctx.quadraticCurveTo(x + 6, y + 8, x + 7, y - 4); ctx.closePath(); }, col, { edge: 'rgba(30,20,10,0.5)' });
        ctx.fillStyle = col; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(x - 4 + sw + k * 4, y + 19, 2.4, 1.6, 0, 0, TAU); ctx.fill(); }
      };
      leg(50, 10, 2.4, '#5a4428'); leg(-14, 10, 0, '#5a4428');
      const body = () => { ctx.beginPath(); through(ctx, [[114, 0], [110, -8], [96, -14], [76, -16], [40, -18], [0, -16], [-30, -12], [-30, 14], [0, 17], [40, 16], [76, 13], [98, 10], [110, 6], [114, 0]], true); ctx.closePath(); };
      shadeFree(ctx, body, [-30, -18, 114, 17], [[0, '#34281a'], [0.45, '#644e30'], [0.8, '#9c845a'], [1, '#c0a87a']], 'rgba(30,20,10,0.6)', { sheen: 0.28, pattern: () => {
        const rnd = seeded(532);
        ctx.fillStyle = 'rgba(30,20,10,0.5)';
        for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse(-28 + rnd() * 140, -16 + rnd() * 26, 2 + rnd() * 4, 1.6 + rnd() * 3, rnd() * 3, 0, TAU); ctx.fill(); }
        // the wrinkled fold of skin along its side, through which it breathes
        ctx.strokeStyle = 'rgba(200,170,120,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
        for (let x = 76; x >= -28; x -= 3) { const y = 8 + Math.sin(x * 0.5) * 1.6; x === 76 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
        ctx.strokeStyle = 'rgba(40,28,14,0.4)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = 76; x >= -28; x -= 3) { const y = 11 + Math.sin(x * 0.5 + 1) * 1.6; x === 76 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
        sweep(ctx, t, 40, 0.22, 26);
      } });
      leg(58, 12, 0, '#7a6040'); leg(-6, 12, 2.4, '#7a6040');
      // a broad flat head, a wide mouth, bead eyes
      line(ctx, [114, 2, 100, 7, 80, 6], 'rgba(30,20,10,0.75)', 1.8);
      circle(ctx, 98, -9, 2.6); ctx.fillStyle = '#120e08'; ctx.fill(); circle(ctx, 98.6, -9.8, 0.8); ctx.fillStyle = '#fff'; ctx.fill();
      circle(ctx, 111, -4, 1); ctx.fillStyle = '#2a1e10'; ctx.fill();
      // the old river's gold, hanging about it
      motes(ctx, t, 16, -120, 110, -50, 40, '255,220,140', 533);
      twinkle(ctx, t, [[60, -30, 0], [-40, -24, 2], [-100, 16, 4]], '#fff2d0', 5);
      void st;
    }, [-129, 116, -22, 37]);
  }
  {
    // the Dragon Gate Carp: the carp that leapt the falls and is becoming a dragon
    const b = { n: 100, t: -64, th: 11, top: 44, bot: 38, fb: 0.12, rr: 0.4, ny: 4 };
    const flame = (a, x0, x1) => ctx2 => lg(ctx2, x0, 0, x1, 0, [[0, `rgba(200,30,30,${0.92 * a})`], [0.55, `rgba(255,110,40,${0.85 * a})`], [1, `rgba(255,214,90,${0.6 * a})`]]);
    reg('gatecarp', (ctx, t) => {
      // a tail of three flowing flames
      for (const [d, L, ph] of [[-1, 120, 0.8], [0, 96, 0], [1, 120, -0.8]]) {
        const res = ribbon(ctx, -60, d * 4, Math.PI - d * 0.34, L, s => 4 + (d ? 24 : 16) * Math.sin(Math.min(1, s * 1.1) * Math.PI * 0.58), t, { freq: 2.4, k: 3.6, amp: 14, phase: ph });
        ctx.fillStyle = flame(1, -60, -60 - L)(ctx); ctx.fill(); ribbonRays(ctx, res, 7, 'rgba(255,230,150,0.45)');
      }
      // the mane along its back, rippling like fire
      const dPts = [];
      for (let i = 0; i <= 18; i++) { const s = i / 18, x = 64 - s * 124, base = edgeY(b, Math.max(-64, x)); dPts.push([x - 6, base - (10 + 22 * Math.sin(s * Math.PI * 0.95)) - Math.sin(t * 4 - s * 9) * 5 - Math.max(0, Math.sin(s * 30 + t * 6)) * 4]); }
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(66, edgeY(b, 66) + 2); through(ctx, dPts, false); ctx.lineTo(-60, edgeY(b, -60) + 2); ctx.closePath(); }, flame(0.95, 60, -60)(ctx), { fan: [0, 0, 'rgba(255,220,140,0.4)', 60], edge: 'rgba(255,220,120,0.6)' });
      for (const [x, y, a, L, ph] of [[0, 32, 2.25, 52, 1], [-40, 24, 2.5, 46, 2]]) { const r = ribbon(ctx, x, y, a, L, s => 3 + 11 * Math.sin(s * Math.PI * 0.8), t, { freq: 3, k: 3, amp: 7, phase: ph }); ctx.fillStyle = flame(0.9, x, x - L)(ctx); ctx.fill(); ribbonRays(ctx, r, 4, 'rgba(255,230,150,0.45)'); }
      K.bodyShade(ctx, b, [[0, '#a01c18'], [0.25, '#e0581c'], [0.5, '#f6b43a'], [0.75, '#ffe088'], [1, '#fff4d6']], 'rgba(120,40,10,0.45)', { sheen: 0.5, pattern: () => {
        for (let row = 0, y = -44; y <= 38; y += 6.5, row++) for (let x = 92 - (row % 2) * 6.5; x >= -64; x -= 13) {
          ctx.beginPath(); ctx.arc(x, y, 7.4, Math.PI * 0.5, Math.PI * 1.5); ctx.strokeStyle = 'rgba(150,50,10,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.beginPath(); ctx.arc(x + 1.8, y, 5.4, Math.PI * 0.65, Math.PI * 1.35); ctx.strokeStyle = 'rgba(255,250,210,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
        }
        sweep(ctx, t, 72, 0.6, 24);
      } });
      gill(ctx, 70, 26, 26, 'rgba(150,50,10,0.45)', 9);
      const pec = ribbon(ctx, 54, 16, 2.2, 66, s => 4 + 14 * Math.sin(s * Math.PI * 0.75), t, { freq: 2.8, k: 3, amp: 9, phase: 0.4 });
      ctx.fillStyle = flame(0.9, 54, -10)(ctx); ctx.fill(); ribbonRays(ctx, pec, 6, 'rgba(255,230,150,0.5)');
      // budding antlers of jade, and the long whiskers of a dragon
      for (const [x, s] of [[72, 1], [80, 0.8]]) {
        const y0 = edgeY(b, x) + 2;
        ctx.strokeStyle = '#3ac08a'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x - 4, y0 - 14 * s, x - 14 * s, y0 - 22 * s); ctx.moveTo(x - 4 * s, y0 - 12 * s); ctx.lineTo(x + 4 * s, y0 - 18 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,255,220,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 1, y0 - 2); ctx.quadraticCurveTo(x - 5, y0 - 14 * s, x - 14 * s, y0 - 21 * s); ctx.stroke();
      }
      ctx.lineCap = 'round';
      for (const [k, w] of [[0, 2], [1, 1.5]]) {
        ctx.strokeStyle = k ? 'rgba(255,214,110,0.85)' : 'rgba(255,190,80,0.95)'; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(96, 6 + k * 3);
        for (let i = 1; i <= 12; i++) { const s = i / 12; ctx.lineTo(96 - s * 90, 14 + k * 8 + s * 20 + Math.sin(t * 2.4 - s * 5 + k) * 7 * s); }
        ctx.stroke();
      }
      eye(ctx, 84, -8, 6, '#ffb030', { irisEdge: '#c02010', pupil: 0.55, ring: 'rgba(120,20,10,0.6)' });
      line(ctx, [90, -16, 84, -17, 77, -13], 'rgba(120,30,10,0.75)', 1.8);
      line(ctx, [100, 3, 96, 7, 90, 7], 'rgba(120,40,10,0.65)', 1.5);
      motes(ctx, t, 22, -170, 110, -80, 80, '255,210,120', 541);
      twinkle(ctx, t, [[40, -40, 0], [-30, 0, 2], [-140, 20, 3.4], [70, 30, 5]], '#fff4d0');
    }, [-193, 102, -95, 84]);
  }

  // ---- Sirensong Cove ----
  {
    // the Ocean Sunfish: the heaviest bony fish in the sea, a vast silver disc with no tail at all
    const disc = [[76, 4], [70, -24], [52, -48], [22, -62], [-18, -62], [-50, -50], [-68, -30]];
    reg('molamola', (ctx, t) => {
      const fl = Math.sin(t * 1.1);
      const finP = (sg) => () => { ctx.beginPath(); ctx.moveTo(-10, sg * 58); ctx.bezierCurveTo(-14, sg * 100, -30 + fl * 12, sg * 136, -42 + fl * 16, sg * 142); ctx.bezierCurveTo(-46 + fl * 10, sg * 110, -52, sg * 80, -50, sg * 50); ctx.closePath(); };
      for (const sg of [-1, 1]) fin(ctx, finP(sg), lg(ctx, 0, sg * 50, 0, sg * 142, [[0, '#6a7480'], [1, '#3a424c']]), { edge: 'rgba(20,26,34,0.5)', ew: 1.3 });
      const body = () => {
        ctx.beginPath(); through(ctx, disc, true);
        // the scalloped clavus where a tail should be
        for (let i = 0; i <= 6; i++) { const y = -30 + i * 10, x = -70 - (i % 2 ? 9 : 0) - Math.sin(t * 1.4 + i) * 1.5; ctx.lineTo(x, y); }
        through(ctx, [[-68, 30], [-50, 50], [-18, 62], [22, 62], [52, 48], [70, 24], [76, 4]], false); ctx.closePath();
      };
      shadeFree(ctx, body, [-80, -62, 76, 62], [[0, '#4a5462'], [0.35, '#8a96a2'], [0.65, '#c8d0d6'], [1, '#eef0f2']], 'rgba(20,26,34,0.55)', { sheen: 0.45, pattern: () => {
        const rnd = seeded(551);
        for (let i = 0; i < 18; i++) { ctx.fillStyle = 'rgba(240,244,248,0.3)'; ctx.beginPath(); ctx.ellipse(-60 + rnd() * 120, -50 + rnd() * 100, 6 + rnd() * 10, 4 + rnd() * 6, rnd() * 3, 0, TAU); ctx.fill(); }
        spots(ctx, 552, 80, -70, 70, -58, 58, 0.6, 1.4, 'rgba(255,255,255,0.45)');
        ctx.strokeStyle = 'rgba(40,50,60,0.25)'; ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-60, -40 + i * 16); ctx.quadraticCurveTo(0, -46 + i * 18, 60, -36 + i * 14); ctx.stroke(); }
        sweep(ctx, t, 40, 0.35, 34);
      } });
      fin(ctx, () => { ctx.beginPath(); ctx.ellipse(36, 8, 10, 6, 2.3 + Math.sin(t * 3) * 0.3, 0, TAU); }, 'rgba(110,120,130,0.9)', { edge: 'rgba(20,26,34,0.5)' });
      eye(ctx, 56, -12, 6.6, '#c8d0d8', { irisEdge: '#5a6a7a' });
      ctx.fillStyle = '#5a6470'; ctx.beginPath(); ctx.ellipse(76, 6, 3.4, 4, 0, 0, TAU); ctx.fill();
      twinkle(ctx, t, [[20, -80, 0], [-60, 80, 2], [70, 50, 4], [-20, 0, 5]], '#f0f8ff');
      motes(ctx, t, 14, -80, 80, -140, 140, '230,244,255', 553);
    }, [-83, 81, -150, 151]);
  }
  {
    // the Opah, or Moonfish: round as the moon, warm-blooded, painted crimson and silver
    const b = { n: 80, t: -60, th: 9, top: 64, bot: 56, fb: 0.3, rr: 0.48, ny: 8 };
    const red = '#e0242a';
    reg('opah', fish({
      b, body: [[0, '#34468a'], [0.3, '#6a64a0'], [0.55, '#c88aa8'], [0.8, '#eec4c6'], [1, '#f8e8e8']], edge: 'rgba(30,30,70,0.5)', sheen: 0.5,
      tail: { shape: 'lunate', L: 42, s: 42, fill: [[0, '#b01a20'], [0.5, '#f0383a'], [1, '#b01a20']], rays: 'rgba(90,10,10,0.3)', sp: 2 },
      fins: [
        { x0: 36, x1: -40, h: 74, shape: 'sickle', lean: 0.42, wave: 0.05, fill: red, rays: 'rgba(90,10,10,0.3)', edge: 'rgba(255,150,140,0.6)' },
        { x0: -4, x1: -48, h: 18, shape: 'low', bottom: true, fill: red },
        { x0: 26, x1: 14, h: 46, shape: 'sickle', bottom: true, lean: 0.5, fill: red, edge: 'rgba(255,150,140,0.6)' },
      ],
      pat: (ctx, t) => {
        spots(ctx, 561, 46, -56, 70, -58, 50, 1.6, 3.8, 'rgba(255,255,255,0.85)');
        spots(ctx, 562, 30, -56, 70, -58, 50, 1, 2, 'rgba(220,230,255,0.6)');
        sweep(ctx, t, 54, 0.45, 28);
      },
      gill: [52, 36, 34, 'rgba(60,40,90,0.45)', 11],
      front: [{ k: 'pad', x: 42, y: 4, ang: 2.8, len: 62, w: 12, thin: 0.3, fill: red, rays: 'rgba(90,10,10,0.3)', edge: 'rgba(255,150,140,0.6)' }],
      eye: [58, -12, 7.6, '#e8c050', { irisEdge: '#b07010', ring: 'rgba(255,214,90,0.85)', pupil: 0.56 }],
      top: ctx => {
        ctx.fillStyle = red; ctx.beginPath(); ctx.ellipse(79, 8, 4, 3, 0.3, 0, TAU); ctx.fill();
        line(ctx, [80, 9, 76, 11, 71, 10], 'rgba(90,10,10,0.6)', 1.4);
      },
    }), [-109, 84, -125, 97]);
  }
  {
    // the Coelacanth: the fish the world thought lost with the dinosaurs, walking the water on fleshy fins
    const b = { n: 100, t: -70, th: 18, top: 40, bot: 38, fb: 0.14, rr: 0.36, ny: 6, k: 0.95 };
    const lobe = (ctx, x, y, ang, len, w, t, ph) => {
      const a = ang + Math.sin(t * 1.4 + ph) * 0.3, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      const P = (u, v) => [x + ca * len * u + nx * w * v, y + sa * len * u + ny * w * v];
      // the fleshy stalk, scaled, ending in a fan of rays
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...P(0.45, -0.3)); through(ctx, [P(0.45, -0.3), P(0.75, -1.1), P(1.02, -0.6), P(1.08, 0), P(1.02, 0.6), P(0.75, 1.1), P(0.45, 0.3)], false); ctx.closePath(); }, 'rgba(40,80,130,0.9)', { edge: 'rgba(170,210,255,0.5)', fan: [P(0.45, 0)[0], P(0.45, 0)[1], 'rgba(170,210,255,0.35)', 40] });
      fin(ctx, () => { ctx.beginPath(); ctx.moveTo(...P(0, -0.42)); through(ctx, [P(0, -0.42), P(0.3, -0.55), P(0.55, -0.3), P(0.6, 0), P(0.55, 0.3), P(0.3, 0.55), P(0, 0.42)], false); ctx.closePath(); }, '#1e4470', { edge: 'rgba(10,20,40,0.6)', deco: () => { const m = P(0.3, 0); ctx.strokeStyle = 'rgba(140,190,240,0.4)'; ctx.lineWidth = 1; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(m[0] + k * 4, m[1], 4, 0, TAU); ctx.stroke(); } } });
    };
    reg('coelacanth', fish({
      b, body: [[0, '#0e2440'], [0.4, '#1c4270'], [0.7, '#2c5888'], [1, '#5a7ea0']], edge: 'rgba(5,12,25,0.6)', sheen: 0.32,
      fins: [
        // the tail of three lobes, a little tassel in the middle
        (ctx, t, sw) => {
          ctx.save(); ctx.translate(-68, 0); ctx.rotate(K.pose === null ? sw : sw * 0.3 + K.pose * 0.16);
          tailPath2(ctx, 'fan', 40, 34); ctx.fillStyle = lg(ctx, 0, -40, 0, 40, [[0, '#1a3c66'], [0.5, '#2c5888'], [1, '#1a3c66']]); ctx.fill();
          ctx.save(); tailPath2(ctx, 'fan', 40, 34); ctx.clip(); ctx.strokeStyle = 'rgba(170,210,255,0.3)'; ctx.lineWidth = 0.9; for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(4, i * 1.4); ctx.lineTo(-60, i * 6); ctx.stroke(); } spots(ctx, 571, 14, -40, 0, -34, 34, 1.4, 2.8, 'rgba(255,255,255,0.7)'); ctx.restore();
          tailPath2(ctx, 'fan', 40, 34); ctx.strokeStyle = 'rgba(170,210,255,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = '#1e4470'; ctx.beginPath(); ctx.moveTo(-36, -5); ctx.quadraticCurveTo(-56, -7 + Math.sin(t * 2) * 2, -62, 0); ctx.quadraticCurveTo(-56, 7 + Math.sin(t * 2) * 2, -36, 5); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(170,210,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.restore();
        },
        { x0: 34, x1: 10, h: 30, shape: 'round', fill: 'rgba(40,80,130,0.9)', rays: 'rgba(170,210,255,0.35)', edge: 'rgba(170,210,255,0.5)' },
        (ctx, t) => { lobe(ctx, -20, edgeY(b, -20) + 4, -2.2, 34, 9, t, 0); lobe(ctx, -22, edgeY(b, -22, true) - 4, 2.2, 32, 9, t, 1.6); lobe(ctx, 30, edgeY(b, 30, true) - 4, 2.1, 30, 8, t, 3.1); },
      ],
      pat: (ctx, t) => {
        scales(ctx, -70, 92, -40, 36, 11, 'rgba(120,170,230,0.3)', 1.1, 'rgba(200,230,255,0.2)');
        const rnd = seeded(572);
        for (let i = 0; i < 22; i++) { ctx.fillStyle = 'rgba(240,246,255,0.8)'; ctx.beginPath(); ctx.ellipse(-66 + rnd() * 150, -34 + rnd() * 66, 2.4 + rnd() * 3.6, 1.6 + rnd() * 2.6, rnd() * 3, 0, TAU); ctx.fill(); }
        sweep(ctx, t, 44, 0.32, 28);
      },
      gill: [70, 28, 30, 'rgba(5,12,25,0.55)', 11],
      front: [(ctx, t) => lobe(ctx, 58, 12, 2.45, 34, 9, t, 4.4)],
      eye: [84, -10, 7, '#6ae0a0', { irisEdge: '#0a6a5a', pupil: 0.6, ring: 'rgba(120,255,200,0.5)' }],
      mouth: [100, 8, 94, 13, 84, 12, 'rgba(5,12,25,0.7)', 1.6],
      top: (ctx, t) => { motes(ctx, t, 16, -110, 100, -70, 70, '170,220,255', 573); twinkle(ctx, t, [[40, -46, 0], [-50, 40, 2], [80, 34, 4]], '#e0f0ff'); },
    }), [-133, 102, -63, 63]);
  }
  /* ================= EXTREME ================= */

  /* The Red-Headed Mermaid: copper-red waves of hair parted in the middle, fair skin, brown eyes and a
     warm smile; a black top printed with pink, coral, yellow and green flowers; a tail of sea-green and
     gold. She swims facing right, one hand reaching forward, and now and then she sings. */
  {
    const SK = [[0, '#fde8da'], [0.55, '#f6cdb8'], [1, '#e6ac94']];
    const HAIR = { dark: '#8e2e12', base: '#bc4a1c', mid: '#d8662a', lite: '#f2a062' };
    const flower = (ctx, x, y, r, col, rot) => {
      ctx.fillStyle = col;
      for (let k = 0; k < 5; k++) { const a = rot + k * TAU / 5; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.34, a, 0, TAU); ctx.fill(); }
      circle(ctx, x, y, r * 0.3); ctx.fillStyle = '#ffe07a'; ctx.fill();
    };
    const leafy = (ctx, x, y, r, rot) => { ctx.fillStyle = '#5cb86a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + Math.cos(rot) * r * s, y + Math.sin(rot) * r * s, r * 0.9, r * 0.38, rot, 0, TAU); ctx.fill(); } };
    // a capsule between two points, r0 wide at the first and r1 at the second
    const limb = (ctx, a, b2, r0, r1) => {
      const dx = b2[0] - a[0], dy = b2[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, ang = Math.atan2(dy, dx);
      ctx.beginPath(); ctx.moveTo(a[0] + nx * r0, a[1] + ny * r0); ctx.lineTo(b2[0] + nx * r1, b2[1] + ny * r1);
      ctx.arc(b2[0], b2[1], r1, ang + Math.PI / 2, ang - Math.PI / 2, true);
      ctx.lineTo(a[0] - nx * r0, a[1] - ny * r0); ctx.arc(a[0], a[1], r0, ang - Math.PI / 2, ang + Math.PI / 2, true); ctx.closePath();
    };
    // her shimmer forms, in the tail and its fins: Pearl, Abyssal and Prismatic
    const TAILS = [
      { tail: [[0, '#13706a'], [0.35, '#23a08c'], [0.7, '#4cc8a8'], [1, '#a4ead2']], fluke: ['rgba(30,150,138,0.96)', 'rgba(70,206,176,0.85)', 'rgba(255,214,120,0.85)'], fin: 'rgba(120,220,190,0.65)', frill: 'rgba(150,236,206,0.4)', line: 'rgba(10,70,64,0.45)', hi: 'rgba(255,220,130,0.6)', edge: 'rgba(10,70,64,0.6)' },
      { tail: [[0, '#a67a98'], [0.35, '#e4c0d4'], [0.7, '#f6e2ec'], [1, '#fff8fb']], fluke: ['rgba(236,196,216,0.96)', 'rgba(255,236,244,0.9)', 'rgba(255,214,120,0.9)'], fin: 'rgba(250,220,236,0.7)', frill: 'rgba(255,236,246,0.5)', line: 'rgba(150,90,120,0.4)', hi: 'rgba(255,226,150,0.75)', edge: 'rgba(120,70,100,0.55)' },
      { tail: [[0, '#041228'], [0.35, '#0a3a6a'], [0.7, '#0a8aa0'], [1, '#6ae8e0']], fluke: ['rgba(8,30,70,0.96)', 'rgba(20,120,150,0.88)', 'rgba(120,255,230,0.9)'], fin: 'rgba(40,150,180,0.65)', frill: 'rgba(110,240,230,0.45)', line: 'rgba(120,240,255,0.35)', hi: 'rgba(130,255,235,0.7)', edge: 'rgba(0,20,40,0.7)', glow: true },
      { tail: null, fluke: null, fin: 'rgba(255,220,250,0.6)', frill: 'rgba(255,255,255,0.45)', line: 'rgba(255,255,255,0.35)', hi: 'rgba(255,255,255,0.8)', edge: 'rgba(60,40,90,0.5)', prism: true },
    ];
    const prism = (ctx, x0, x1, y, t, a = 1) => { const g = ctx.createLinearGradient(x0, y, x1, y); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsla(${((i * 60 + t * 40) % 360).toFixed(0)},85%,${i % 2 ? 72 : 64}%,${a})`); return g; };
    reg('mermaid', (ctx, t) => {
      const TL = TAILS[FishArt.variant || 0] || TAILS[0];
      const flow = Math.sin(t * 1.3), N = 16, pts = [], ws = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        // the tail dips in a long curve and sweeps back up into the fluke
        pts.push([30 - u * 114, 4 + 26 * Math.sin(u * Math.PI * 0.95) * (1 - 0.25 * u) - 10 * u * u + Math.sin(t * 1.5 - u * 2.6) * 8 * Math.pow(u, 1.6)]);
        ws.push(5 + 11 * Math.pow(1 - u, 0.85) + (u < 0.45 ? 4 * Math.sin((u / 0.45) * Math.PI) : 0));
      }
      const end = pts[N], pre = pts[N - 2], dirA = Math.atan2(end[1] - pre[1], end[0] - pre[0]);

      // ---- the fluke: two flowing lobes, sea-green turning gold at the edges
      for (const d of [-1, 1]) {
        const res = ribbon(ctx, end[0] + Math.cos(dirA) * -3, end[1] + Math.sin(dirA) * -3, dirA + d * 0.6, 50, s => 3 + 18 * Math.sin(Math.min(1, s * 1.1) * Math.PI * 0.6), t, { freq: 1.5, k: 3, amp: 10, phase: d * 0.8 });
        ctx.fillStyle = TL.prism ? prism(ctx, end[0] - 60, end[0], end[1], t, 0.9) : lg(ctx, end[0], end[1], end[0] + Math.cos(dirA + d * 0.6) * 60, end[1] + Math.sin(dirA + d * 0.6) * 60, [[0, TL.fluke[0]], [0.55, TL.fluke[1]], [1, TL.fluke[2]]]); ctx.fill();
        ribbonRays(ctx, res, 8, 'rgba(255,240,180,0.45)');
        res.build(); ctx.strokeStyle = 'rgba(255,210,110,0.85)'; ctx.lineWidth = 1.3; ctx.stroke();
      }
      // a frill along the top of the tail
      {
        const i0 = 5, i1 = 10, base = [], tip = [];
        for (let i = i0; i <= i1; i++) { const [x, y] = pts[i]; base.push([x, y - ws[i] + 2]); tip.push([x - 6, y - ws[i] - 9 * Math.sin(((i - i0) / (i1 - i0)) * Math.PI) - Math.sin(t * 3 + i) * 1.5]); }
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(base[0][0], base[0][1]); through(ctx, tip, false); for (let i = base.length - 1; i >= 0; i--) ctx.lineTo(base[i][0], base[i][1]); ctx.closePath(); }, TL.frill, { edge: 'rgba(255,214,120,0.7)', ew: 0.9, fan: [base[2][0] + 10, base[2][1] + 8, 'rgba(255,240,190,0.35)', 30] });
      }
      // ---- the tail: green scales edged in gold, following its sway
      const tailP = spineBody(ctx, pts, ws);
      tailP(); ctx.fillStyle = TL.prism ? prism(ctx, -110, 40, 0, t) : lg(ctx, 0, -14, 0, 26, TL.tail); ctx.fill();
      clipTo(ctx, tailP, () => {
        for (let i = 0; i < N; i++) {
          const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], ang = Math.atan2(y1 - y0, x1 - x0), w = ws[i];
          for (let k = -3; k <= 3; k++) {
            const off = (i % 2) * 0.5, v = (k + off) / 3.3, x = x0 + (-Math.sin(ang)) * v * w, y = y0 + Math.cos(ang) * v * w, r = 2.2 + w * 0.2;
            ctx.beginPath(); ctx.arc(x, y, r, ang - Math.PI / 2, ang + Math.PI / 2); ctx.strokeStyle = TL.line; ctx.lineWidth = 1.1; ctx.stroke();
            ctx.beginPath(); ctx.arc(x - Math.cos(ang) * 0.8, y - Math.sin(ang) * 0.8, r * 0.78, ang - Math.PI * 0.35, ang + Math.PI * 0.35); ctx.strokeStyle = TL.hi; ctx.lineWidth = 0.9; ctx.stroke();
            if (TL.glow && (i + k) % 3 === 0) { circle(ctx, x, y, 1.4); ctx.fillStyle = `rgba(140,255,240,${0.55 + 0.4 * Math.sin(t * 2 + i + k)})`; ctx.fill(); }
          }
        }
        // a gleam running down the tail
        const sx = ((t * 46) % 240) - 130;
        ctx.fillStyle = lg(ctx, sx - 22, -30, sx + 22, 30, [[0, 'rgba(255,250,220,0)'], [0.5, 'rgba(255,250,220,0.45)'], [1, 'rgba(255,250,220,0)']]); ctx.fillRect(-130, -40, 170, 80);
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); through(ctx, pts.map(([x, y], i) => [x, y - ws[i] * 0.55]), true); through(ctx, pts.slice().reverse().map(([x, y], i, a) => [x, y - ws[a.length - 1 - i] * 0.2]), false); ctx.closePath(); ctx.fill();
      });
      tailP(); ctx.strokeStyle = TL.edge; ctx.lineWidth = 1.4; ctx.stroke();
      // the little fin at her hip
      { const [fx, fy] = pts[2], fb = fy + ws[2] - 2;
        fin(ctx, () => { ctx.beginPath(); ctx.moveTo(fx + 8, fb); ctx.quadraticCurveTo(fx, fb + 14 + flow * 2, fx - 18, fb + 15 + flow * 3); ctx.quadraticCurveTo(fx - 10, fb + 7, fx - 8, fb - 1); ctx.closePath(); }, TL.fin, { edge: 'rgba(255,214,120,0.85)', ew: 1, fan: [fx + 6, fb, 'rgba(255,240,180,0.4)', 18] }); }

      // ---- hair behind her head, trailing back in the water in copper waves
      const backHair = () => {
        ctx.beginPath(); ctx.moveTo(108, -38);
        ctx.bezierCurveTo(104, -50, 86, -52, 76, -44);
        ctx.bezierCurveTo(68, -40 + flow * 2, 58, -42 + flow * 3, 50, -36 + flow * 4);
        ctx.quadraticCurveTo(42, -32 + flow * 4, 46, -26 + flow * 3);
        ctx.quadraticCurveTo(52, -28 + flow * 3, 56, -24 + flow * 2);
        ctx.quadraticCurveTo(58, -18 + flow * 2, 66, -20 + flow);
        ctx.quadraticCurveTo(70, -14 + flow, 78, -16);
        ctx.lineTo(90, -22); ctx.closePath();
      };
      backHair(); ctx.fillStyle = lg(ctx, 100, -50, 50, -20, [[0, HAIR.base], [0.5, HAIR.mid], [1, HAIR.dark]]); ctx.fill();
      clipTo(ctx, backHair, () => {
        ctx.lineCap = 'round';
        for (let k = 0; k < 9; k++) {
          ctx.strokeStyle = k % 3 === 0 ? 'rgba(250,180,110,0.7)' : k % 3 === 1 ? 'rgba(130,40,14,0.55)' : 'rgba(236,130,70,0.6)'; ctx.lineWidth = 1.4;
          const y0 = -46 + k * 3.4;
          ctx.beginPath(); ctx.moveTo(102, y0); ctx.bezierCurveTo(84, y0 - 2, 72, y0 + 4 + flow * 2, 50, y0 + 6 + flow * 4 + Math.sin(k * 1.7) * 3); ctx.stroke();
        }
      });
      backHair(); ctx.strokeStyle = 'rgba(110,30,10,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();

      // ---- her body, in the black floral top that runs down to her hips
      const torso = () => {
        ctx.beginPath(); ctx.moveTo(88, -16);
        ctx.bezierCurveTo(70, -18, 48, -15, 26, -13);
        // a scalloped hem over the start of her tail
        for (let k = 0; k < 5; k++) { const y = -13 + k * 7; ctx.quadraticCurveTo(18, y + 3.5, 24 + (k % 2) * 2, y + 7); }
        ctx.bezierCurveTo(44, 20, 62, 14, 76, 12);
        ctx.bezierCurveTo(86, 10, 92, 2, 92, -6);
        ctx.closePath();
      };
      // her neck first, under the collar
      ctx.fillStyle = lg(ctx, 0, -20, 0, -4, SK); ctx.beginPath(); ctx.moveTo(86, -18); ctx.quadraticCurveTo(94, -16, 100, -12); ctx.lineTo(96, -2); ctx.quadraticCurveTo(90, -4, 86, -8); ctx.closePath(); ctx.fill();
      shadeFree(ctx, torso, [20, -18, 92, 22], [[0, '#26222c'], [0.5, '#141218'], [1, '#0c0a10']], 'rgba(10,8,14,0.7)', { sheen: 0.16, belly: 0.1, pattern: () => {
        const rnd = seeded(591), cols = ['#f68cb8', '#ff7a5a', '#ffd04a', '#f5a0c8', '#ff9a6a'];
        for (let i = 0; i < 22; i++) {
          const x = 22 + rnd() * 70, y = -17 + rnd() * 36, r = 2.6 + rnd() * 2.2, rot = rnd() * TAU;
          leafy(ctx, x + r * 1.2, y + r * 0.6, r * 0.7, rot);
          flower(ctx, x, y, r, cols[i % cols.length], rot);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.ellipse(60, -10, 26, 5, -0.1, 0, TAU); ctx.fill();
      } });
      // the collar, a soft round neckline
      ctx.strokeStyle = 'rgba(40,36,46,0.9)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(88, -16); ctx.quadraticCurveTo(94, -10, 92, -5); ctx.stroke();

      // ---- her head: fair skin, rosy cheeks, brown eyes and a warm smile
      const hx = 100, hy = -29;
      const face = () => { ctx.beginPath(); ctx.ellipse(hx, hy, 13.6, 15.8, -0.12, 0, TAU); };
      face(); ctx.fillStyle = rg(ctx, hx + 4, hy - 4, 2, hx, hy, 17, SK); ctx.fill();
      ctx.strokeStyle = 'rgba(170,100,80,0.45)'; ctx.lineWidth = 1; ctx.stroke();
      clipTo(ctx, face, () => {
        for (const [x, y] of [[hx - 6.5, hy + 5], [hx + 7, hy + 5]]) { ctx.fillStyle = rg(ctx, x, y, 0, x, y, 4.6, [[0, 'rgba(240,120,120,0.45)'], [1, 'rgba(240,120,120,0)']]); ctx.fillRect(x - 5, y - 5, 10, 10); }
      });
      // eyes: brown, bright, a little crescent of a smile in them
      const blink = (t % 5.2) > 5.05 ? 0.15 : 1;
      for (const [x, s] of [[hx - 4.6, 0.92], [hx + 5, 1]]) {
        const y = hy - 2.2;
        ctx.save(); ctx.translate(x, y); ctx.scale(s, blink);
        ctx.fillStyle = '#fffaf6'; ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 2.2, 0, 0, TAU); ctx.fill();
        circle(ctx, 0.5, 0.1, 2); ctx.fillStyle = rg(ctx, 0.2, -0.4, 0, 0.5, 0.1, 2, [[0, '#b0703e'], [1, '#5a2e14']]); ctx.fill();
        circle(ctx, 0.6, 0.1, 1); ctx.fillStyle = '#1a0c06'; ctx.fill();
        circle(ctx, 1.2, -0.7, 0.6); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#4a2214'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(x, y + 0.2, 3.4 * s, 2.4 * blink, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
        ctx.strokeStyle = '#9a4422'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x - 2.8 * s, y - 3.6); ctx.quadraticCurveTo(x, y - 5, x + 2.8 * s, y - 3.8); ctx.stroke();
      }
      // nose, and the smile
      line(ctx, [hx + 1.6, hy - 0.4, hx + 2.6, hy + 3.2, hx + 1.2, hy + 3.8], 'rgba(190,110,90,0.7)', 0.9);
      ctx.fillStyle = '#c85a5e'; ctx.beginPath(); ctx.moveTo(hx - 3.6, hy + 7.2); ctx.quadraticCurveTo(hx + 0.6, hy + 11.6, hx + 4.8, hy + 7); ctx.quadraticCurveTo(hx + 0.6, hy + 8.4, hx - 3.6, hy + 7.2); ctx.fill();
      ctx.fillStyle = '#fffaf4'; ctx.beginPath(); ctx.moveTo(hx - 2.6, hy + 7.6); ctx.quadraticCurveTo(hx + 0.6, hy + 9.2, hx + 3.8, hy + 7.4); ctx.quadraticCurveTo(hx + 0.6, hy + 8.4, hx - 2.6, hy + 7.6); ctx.fill();
      ctx.strokeStyle = 'rgba(150,60,50,0.7)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx - 4.2, hy + 6.6); ctx.quadraticCurveTo(hx - 3.6, hy + 7.4, hx - 3, hy + 7.2); ctx.moveTo(hx + 5.4, hy + 6.4); ctx.quadraticCurveTo(hx + 4.8, hy + 7.2, hx + 4.2, hy + 7); ctx.stroke();

      // ---- the hair framing her face: parted in the middle, waving down past her cheeks
      const sideLock = (sg) => () => {
        const x0 = hx + 0.5, y0 = hy - 15.2, wv = Math.sin(t * 1.6 + sg) * 1.2;
        ctx.beginPath(); ctx.moveTo(x0, y0);
        if (sg < 0) {
          ctx.bezierCurveTo(hx - 10, hy - 17, hx - 15, hy - 10, hx - 13.5, hy - 2);
          ctx.bezierCurveTo(hx - 12 + wv, hy + 4, hx - 16 + wv, hy + 9, hx - 12 + wv, hy + 15);
          ctx.quadraticCurveTo(hx - 18 + wv, hy + 12, hx - 20, hy + 4);
          ctx.bezierCurveTo(hx - 22, hy - 8, hx - 14, hy - 20, x0, y0);
        } else {
          ctx.bezierCurveTo(hx + 9, hy - 17, hx + 14.5, hy - 11, hx + 12.6, hy - 4);
          ctx.bezierCurveTo(hx + 11.5 + wv, hy + 1, hx + 15 + wv, hy + 6, hx + 12.5 + wv, hy + 11);
          ctx.quadraticCurveTo(hx + 18 + wv, hy + 8, hx + 18, hy + 1);
          ctx.bezierCurveTo(hx + 19, hy - 10, hx + 12, hy - 19, x0, y0);
        }
        ctx.closePath();
      };
      // the crown of her head
      const crown = () => { ctx.beginPath(); ctx.moveTo(hx - 13, hy - 6); ctx.bezierCurveTo(hx - 14, hy - 20, hx + 13, hy - 22, hx + 13.4, hy - 6); ctx.bezierCurveTo(hx + 8, hy - 15, hx - 8, hy - 15, hx - 13, hy - 6); ctx.closePath(); };
      for (const p of [crown, sideLock(-1), sideLock(1)]) {
        p(); ctx.fillStyle = lg(ctx, hx - 16, hy - 20, hx + 16, hy + 14, [[0, HAIR.mid], [0.45, HAIR.base], [1, HAIR.dark]]); ctx.fill();
        clipTo(ctx, p, () => {
          ctx.lineCap = 'round';
          for (let k = -5; k <= 5; k++) {
            ctx.strokeStyle = k % 2 ? 'rgba(250,176,104,0.7)' : 'rgba(120,36,12,0.45)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(hx + 0.5, hy - 15); ctx.bezierCurveTo(hx + k * 3, hy - 14, hx + k * 3.6, hy - 2, hx + k * 3.2 + Math.sin(k + t) * 1, hy + 14); ctx.stroke();
          }
        });
        p(); ctx.strokeStyle = 'rgba(110,30,10,0.5)'; ctx.lineWidth = 0.9; ctx.stroke();
      }
      // the parting, and a glint of light across her hair
      line(ctx, [hx + 0.5, hy - 15.4, hx + 0.2, hy - 13, hx - 0.4, hy - 11.6], 'rgba(120,36,12,0.6)', 0.9);
      ctx.strokeStyle = 'rgba(255,214,160,0.7)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(hx, hy - 3, 16, Math.PI * 1.22, Math.PI * 1.46); ctx.stroke();

      // ---- her arm, reaching forward, sculling gently
      const sway = Math.sin(t * 1.5) * 0.14, sh = [80, -8], el = [sh[0] + Math.cos(1.0 + sway) * 15, sh[1] + Math.sin(1.0 + sway) * 15];
      const wr = [el[0] + Math.cos(-0.22 + sway * 1.6) * 17, el[1] + Math.sin(-0.22 + sway * 1.6) * 17];
      for (const [a, b2, r0, r1] of [[sh, el, 4.6, 3.6], [el, wr, 3.6, 2.6]]) { limb(ctx, a, b2, r0, r1); ctx.fillStyle = lg(ctx, 0, a[1] - 5, 0, b2[1] + 5, SK); ctx.fill(); ctx.strokeStyle = 'rgba(170,100,80,0.5)'; ctx.lineWidth = 0.9; ctx.stroke(); }
      const ha = -0.1 + sway * 2;
      ctx.save(); ctx.translate(wr[0], wr[1]); ctx.rotate(ha);
      ctx.fillStyle = '#f6cdb8'; ctx.beginPath(); ctx.ellipse(4.6, 0.4, 5.4, 2.8, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(170,100,80,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(2.4, -2.2, 2.4, 1.1, -0.6, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      // the cap sleeve, in the same print
      const sleeve = () => { limb(ctx, sh, [sh[0] + Math.cos(1.0 + sway) * 6, sh[1] + Math.sin(1.0 + sway) * 6], 5.6, 5); };
      shadeFree(ctx, sleeve, [76, -10, 94, 8], [[0, '#26222c'], [1, '#0c0a10']], 'rgba(10,8,14,0.7)', { sheen: 0.2, pattern: () => { flower(ctx, sh[0] + 3, sh[1] + 2, 2.6, '#f68cb8', 0.4); leafy(ctx, sh[0] + 6, sh[1] + 4, 1.6, 1); } });

      // ---- bubbles, and now and then a few notes of her song
      if (!PLAIN) {
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const ph = (t * 0.25 + i / 7) % 1, x = 40 - i * 22 + Math.sin(t + i) * 4, y = 30 - ph * 90, r = 1.4 + (i % 3) * 0.8, a = Math.sin(ph * Math.PI) * 0.8;
        circle(ctx, x, y, r); ctx.strokeStyle = `rgba(220,250,255,${a})`; ctx.lineWidth = 0.8; ctx.stroke();
        circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.3); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill();
      }
      const sing = Math.max(0, Math.sin(t * 0.7));
      if (sing > 0.05) for (let k = 0; k < 2; k++) {
        const ph = (t * 0.4 + k * 0.5) % 1, x = hx + 14 + ph * 20 + k * 6, y = hy - 4 - ph * 26, a = Math.sin(ph * Math.PI) * sing;
        ctx.fillStyle = `rgba(255,230,150,${a})`; ctx.strokeStyle = `rgba(255,230,150,${a})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, 2.2, 1.6, -0.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 2, y - 0.6); ctx.lineTo(x + 2, y - 9); ctx.quadraticCurveTo(x + 5, y - 7, x + 5, y - 4); ctx.stroke();
      }
      ctx.restore();
      }
      twinkle(ctx, t, [[-60, -44, 0], [60, 36, 1.8], [-120, 34, 3.2], [124, -30, 4.4], [10, -44, 5.4]], '#fff6dc', 6);
      motes(ctx, t, 18, -170, 120, -60, 50, '200,255,236', 592);
    }, [-145, 120, -67, 52]);
  }

  /* ================= FESTIVAL FISH =================
     Nine that come only in their own festival's week (js/events-data.js), painted the same way. */
  {
    const b = { n: 96, t: -70, th: 10, top: 30, bot: 27, fb: 0.14, rr: 0.4, ny: 3 };
    const fr = 'rgba(255,168,140,0.88)', red = '#d81f30', org = '#f6792a', lav = '#d9b6ee';
    reg('candybasslet', fish({
      b, body: [[0, '#f3c7c2'], [0.5, '#fff0ea'], [1, '#f8d6e6']], edge: 'rgba(120,20,30,0.5)', sheen: 0.42,
      tail: { shape: 'fan', L: 34, s: 26, fill: [[0, '#ffb08a'], [0.5, '#ffd6c0'], [1, '#ffb08a']], rays: 'rgba(160,40,30,0.28)', edge: 'rgba(200,40,40,0.7)', ew: 1.4,
        deco: (ctx, L, S) => { ocellus(ctx, -L * 0.62, -S * 0.42, 4.2, '#121016', '#fff0d0'); ocellus(ctx, -L * 0.62, S * 0.42, 4.2, '#121016', '#fff0d0'); } },
      fins: [
        { x0: 44, x1: 2, h: 22, spines: 8, split: 0.9, fill: fr, rays: 'rgba(160,40,30,0.3)', edge: 'rgba(210,40,40,0.7)' },
        { x0: -4, x1: -56, h: 24, shape: 'round', fill: fr, rays: 'rgba(160,40,30,0.3)', edge: 'rgba(210,40,40,0.7)', deco: (at, ctx) => { const p = at(0.62, 0.62); ocellus(ctx, p[0], p[1], 4.4, '#121016', '#fff0d0'); } },
        { x0: -24, x1: -52, h: 18, shape: 'round', bottom: true, fill: fr, edge: 'rgba(210,40,40,0.7)' },
        { x0: 18, x1: 4, h: 16, shape: 'tri', bottom: true, fill: fr },
      ],
      pat: (ctx, t) => {
        // the candy stripes, nose to tail: red, orange and lavender, each finely edged
        const rows = [[-24, red, 5], [-16, org, 4.6], [-8, lav, 4], [0, red, 5], [8, org, 4.6], [16, lav, 4], [23, red, 5]];
        for (const [y, c, w] of rows) {
          const pts = [[-74, y * 0.36], [-30, y * 0.8], [30, y], [70, y * 0.82 + 1], [100, y * 0.3 + 3]];
          stripe(ctx, pts, w + 1.6, 'rgba(90,10,20,0.35)'); stripe(ctx, pts, w, c);
        }
        sweep(ctx, t, 60, 0.42, 24);
      },
      gill: [70, 18, 20, 'rgba(150,30,30,0.4)', 8],
      front: [{ k: 'pad', x: 60, y: 10, ang: 2.6, len: 20, w: 7, fill: fr }],
      eye: [82, -5, 6, '#ff8a3a', { irisEdge: '#c0301a' }],
      mouth: [96, 4, 91, 7, 86, 6, 'rgba(140,20,30,0.6)', 1.4],
      top: (ctx, t) => twinkle(ctx, t, [[30, -30, 0], [-40, 20, 2.2], [80, 22, 4]], '#ffffff', 5),
    }), [-106, 98, -42, 34]);
  }
  {
    const b = { n: 112, t: -84, th: 6, top: 44, bot: 40, fb: 0.16, rr: 0.34, ny: 5 };
    const gold = 'rgba(236,200,64,0.95)', navy = '#14284e';
    reg('bluefin', fish({
      b, body: [[0, '#0a1832'], [0.22, '#183a74'], [0.4, '#3d64a6'], [0.52, '#a9bcd6'], [0.66, '#e2eaf4'], [1, '#f8fbff']], edge: 'rgba(8,20,44,0.5)', sheen: 0.48,
      tail: { shape: 'lunate', L: 54, s: 54, fill: [[0, '#0e2042'], [0.5, '#2a4a84'], [1, '#0e2042']], rays: 'rgba(0,10,30,0.25)' },
      fins: [
        { x0: 44, x1: 14, h: 24, shape: 'peak', fill: navy, rays: 'rgba(0,10,30,0.3)' },
        { x0: -4, x1: -22, h: 26, shape: 'sickle', fill: 'rgba(140,130,90,0.95)' },
        { x0: -10, x1: -26, h: 24, shape: 'sickle', bottom: true, fill: 'rgba(190,190,180,0.95)' },
        { x0: 46, x1: 34, h: 12, shape: 'tri', bottom: true, fill: 'rgba(170,180,200,0.9)' },
      ],
      pat: (ctx, t) => {
        // the pale broken lines and dots down the lower flank, and a cobalt stripe along the back
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        for (let i = 0; i < 12; i++) { const x = 60 - i * 12; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.ellipse(x - j * 1.6, 6 + j * 6, 2.4, 1.3, 0.2, 0, TAU); ctx.fill(); } }
        stripe(ctx, [[-84, -4], [-20, -22], [60, -24], [110, -6]], 4, 'rgba(110,170,255,0.35)');
        sweep(ctx, t, 70, 0.5, 28);
      },
      over: () => { },
      gill: [80, 28, 30, 'rgba(20,40,70,0.45)', 11],
      front: [{ k: 'pad', x: 74, y: 4, ang: 2.75, len: 34, w: 8, fill: 'rgba(30,50,96,0.92)' }],
      eye: [96, -8, 6.4, '#cdd6e2', { irisEdge: '#6a7a90' }],
      mouth: [112, 6, 106, 10, 98, 9, 'rgba(20,30,50,0.6)', 1.6],
      top: (ctx, t) => {
        // the little yellow finlets toward the tail, and the keel at its root
        ctx.fillStyle = gold;
        for (let i = 0; i < 8; i++) {
          const x = -30 - i * 6.6;
          for (const bot of [false, true]) { const y = edgeY(b, x, bot), s = bot ? 1 : -1; ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x - 3.4, y + s * 6); ctx.lineTo(x - 4.6, y - s * 0.5); ctx.closePath(); ctx.fill(); }
        }
        ctx.fillStyle = 'rgba(20,30,50,0.7)'; ctx.beginPath(); ctx.ellipse(-76, 0, 10, 2.4, 0, 0, TAU); ctx.fill();
        twinkle(ctx, t, [[40, -26, 0], [-20, 10, 2.4], [90, 18, 4]], '#ffffff', 6);
      },
    }), [-142, 114, -60, 58]);
  }
  {
    const b = { n: 62, t: -40, th: 13, top: 58, bot: 52, fb: 0.26, rr: 0.5, ny: 8 };
    const silk = a => [[0, `rgba(255,214,150,${0.9 * a})`], [0.6, `rgba(255,170,110,${0.65 * a})`], [1, `rgba(255,240,220,${0.35 * a})`]];
    reg('ranchu', (ctx, t) => {
      // a short twin tail, and no fin along the back: the "king of goldfish"
      for (const d of [-1, 1]) {
        const res = ribbon(ctx, -38, 6 + d * 8, Math.PI - d * 0.34 - 0.12, 60, s => 6 + 22 * Math.sin(Math.min(1, s * 1.1) * Math.PI * 0.62), t, { freq: 2.2, k: 3.4, amp: 10, phase: d * 0.8 });
        ctx.fillStyle = lg(ctx, -38, 0, -100, 0, silk(1)); ctx.fill();
        ribbonRays(ctx, res, 7, 'rgba(255,255,255,0.4)');
        res.build(); ctx.strokeStyle = 'rgba(255,230,200,0.55)'; ctx.lineWidth = 1; ctx.stroke();
      }
      for (const [x, y, a, L, ph] of [[-6, 44, 2.2, 26, 1], [-26, 40, 2.4, 22, 2]]) {
        const r = ribbon(ctx, x, y, a, L, s => 3 + 8 * Math.sin(s * Math.PI * 0.8), t, { freq: 3, k: 3, amp: 5, phase: ph });
        ctx.fillStyle = 'rgba(255,190,130,0.75)'; ctx.fill(); ribbonRays(ctx, r, 4, 'rgba(255,255,255,0.4)');
      }
      K.bodyShade(ctx, b, [[0, '#e8401a'], [0.4, '#ff7a2a'], [0.75, '#ffb054'], [1, '#fff0d8']], 'rgba(150,40,10,0.45)', { sheen: 0.45, pattern: () => {
        // a calico's white saddle, and fine scales
        ctx.fillStyle = 'rgba(255,250,240,0.85)';
        ctx.beginPath(); ctx.ellipse(-4, 16, 30, 22, -0.3, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-30, -10, 12, 16, 0.4, 0, TAU); ctx.fill();
        scales(ctx, -44, 60, -56, 50, 8, 'rgba(170,60,10,0.3)', 0.9, 'rgba(255,240,200,0.35)');
        sweep(ctx, t, 60, 0.45);
      } });
      // the raspberry hood (the wen) over its head and cheeks
      const rnd = seeded(902);
      for (let i = 0; i < 70; i++) {
        const a = -2.9 + rnd() * 3.5, rr = 8 + Math.sqrt(rnd()) * 20, x = 44 + Math.cos(a) * rr * 0.95, y = -8 + Math.sin(a) * rr * 1.05, r = 2.6 + rnd() * 3;
        if (Math.hypot(x - 50, y) < 8) continue;
        circle(ctx, x, y, r); ctx.fillStyle = rnd() < 0.5 ? '#ff6a2a' : '#f0501e'; ctx.fill();
        circle(ctx, x - r * 0.3, y - r * 0.35, r * 0.42); ctx.fillStyle = 'rgba(255,230,180,0.55)'; ctx.fill();
      }
      const pec = ribbon(ctx, 34, 22, 2.3, 28, s => 3 + 9 * Math.sin(s * Math.PI * 0.75), t, { freq: 2.6, k: 3, amp: 6, phase: 0.4 });
      ctx.fillStyle = 'rgba(255,200,150,0.75)'; ctx.fill(); ribbonRays(ctx, pec, 5, 'rgba(255,255,255,0.5)');
      eye(ctx, 50, 0, 5.4, '#2a1a10', { pupil: 0.74, ring: 'rgba(170,60,20,0.45)' });
      line(ctx, [64, 12, 61, 16, 56, 15], 'rgba(150,50,20,0.65)', 1.4);
      twinkle(ctx, t, [[0, -36, 0], [-30, 14, 2.2], [30, 34, 4]], '#fff4d0', 5);
    }, [-114, 74, -52, 74]);
  }
  {
    const b = { n: 90, t: -70, th: 12, top: 44, bot: 40, fb: 0.1, rr: 0.42, ny: 4 };
    const fc = 'rgba(255,214,214,0.6)';
    reg('kissinggourami', fish({
      b, body: [[0, '#d8b0b4'], [0.35, '#f4d4d2'], [0.7, '#fff0ec'], [1, '#ffe4e4']], edge: 'rgba(150,80,90,0.45)', sheen: 0.5,
      tail: { shape: 'notch', L: 40, s: 36, fill: [[0, 'rgba(255,200,200,0.7)'], [0.5, 'rgba(255,230,226,0.6)'], [1, 'rgba(255,200,200,0.7)']], rays: 'rgba(200,120,130,0.3)' },
      fins: [
        { x0: 34, x1: -66, h: 24, shape: 'low', fill: fc, rays: 'rgba(200,120,130,0.3)', edge: 'rgba(255,240,240,0.6)' },
        { x0: 34, x1: -66, h: 24, shape: 'low', bottom: true, fill: fc, rays: 'rgba(200,120,130,0.3)', edge: 'rgba(255,240,240,0.6)' },
      ],
      pat: (ctx, t) => {
        scales(ctx, -70, 80, -44, 40, 7, 'rgba(200,140,140,0.22)', 0.7, 'rgba(255,255,255,0.35)');
        ctx.fillStyle = lg(ctx, 0, -10, 0, 30, [[0, 'rgba(255,190,200,0)'], [1, 'rgba(255,160,180,0.3)']]); ctx.fillRect(-80, -10, 190, 50);
        sweep(ctx, t, 60, 0.5, 26);
      },
      gill: [64, 26, 26, 'rgba(180,110,120,0.4)', 9],
      front: [{ k: 'pad', x: 56, y: 14, ang: 2.5, len: 24, w: 8, fill: fc }],
      eye: [74, -8, 6, '#f2d0c0', { irisEdge: '#c08080' }],
      top: (ctx, t) => {
        // the famous lips, puckered for a kiss
        const p = 1 + Math.max(0, Math.sin(t * 2.2)) * 0.12;
        ctx.save(); ctx.translate(92, 4); ctx.scale(p, p);
        for (const [y, r] of [[-4.6, 5], [4.6, 5]]) { ctx.beginPath(); ctx.ellipse(4, y, 8, r, 0, 0, TAU); ctx.fillStyle = rg(ctx, 2, y - 2, 0, 4, y, 8, [[0, '#ffc2c8'], [1, '#e8788a']]); ctx.fill(); ctx.strokeStyle = 'rgba(150,50,60,0.5)'; ctx.lineWidth = 1.2; ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(10, 0, 2.6, 3.6, 0, 0, TAU); ctx.fillStyle = '#7a2030'; ctx.fill();
        ctx.restore();
        twinkle(ctx, t, [[20, -30, 0], [-40, 6, 2.2], [60, 28, 4]], '#fff0f4', 5);
      },
    }), [-112, 108, -50, 50]);
  }
  {
    const b = { n: 100, t: -78, th: 10, top: 38, bot: 32, fb: 0.12, rr: 0.4, ny: 4 };
    const fin1 = 'rgba(230,150,170,0.9)', tip = 'rgba(255,240,245,0.75)';
    reg('cherrysalmon', fish({
      b, body: [[0, '#33464a'], [0.24, '#5d7472'], [0.42, '#b9b6bc'], [0.56, '#f3a5ba'], [0.74, '#ff8aa8'], [1, '#fff0f2']], edge: 'rgba(60,40,50,0.5)', sheen: 0.42,
      tail: { shape: 'notch', L: 46, s: 34, fill: [[0, '#5a5a62'], [0.5, '#a88a9a'], [1, '#5a5a62']], rays: 'rgba(40,30,40,0.3)' },
      fins: [
        { x0: 18, x1: -16, h: 28, shape: 'peak', fill: 'rgba(120,120,130,0.92)', rays: 'rgba(40,30,40,0.3)' },
        { x0: -52, x1: -62, h: 9, shape: 'round', fill: '#5d7472' },
        { x0: -30, x1: -56, h: 22, shape: 'back', bottom: true, fill: fin1, edge: tip, ew: 1.4 },
        { x0: 12, x1: -4, h: 20, shape: 'tri', bottom: true, fill: fin1, edge: tip, ew: 1.4 },
      ],
      pat: (ctx, t) => {
        // the parr marks, the cherry-blossom flush along the side, a few dark freckles on the back
        ctx.fillStyle = 'rgba(70,60,80,0.3)';
        for (let i = 0; i < 9; i++) { const x = 70 - i * 17; ctx.beginPath(); ctx.ellipse(x, mid(b, x) - 4, 6, 11, 0, 0, TAU); ctx.fill(); }
        stripe(ctx, [[-78, 4], [-20, 0], [40, 0], [96, 4]], 10, 'rgba(255,110,150,0.45)');
        spots(ctx, 911, 26, -70, 70, -34, -14, 1.1, 2.2, 'rgba(30,30,40,0.7)');
        scales(ctx, -78, 94, -34, 30, 5, 'rgba(120,80,100,0.18)', 0.6, 'rgba(255,240,250,0.32)');
        sweep(ctx, t, 64, 0.4);
      },
      gill: [72, 22, 24, 'rgba(110,50,70,0.45)', 9],
      front: [{ k: 'pad', x: 64, y: 14, ang: 2.55, len: 26, w: 9, fill: fin1, edge: tip, ew: 1.2 }],
      eye: [86, -8, 6, '#e8e0d8', { irisEdge: '#90807a' }],
      mouth: [100, 6, 94, 10, 86, 9, 'rgba(70,40,50,0.6)', 1.6],
      top: (ctx, t) => {
        if (PLAIN) return;
        // petals drifting past
        for (let i = 0; i < 5; i++) {
          const ph = (t * 0.18 + i / 5) % 1, x = 90 - ph * 210, y = -50 + i * 22 + Math.sin(t * 1.3 + i) * 6, a = Math.sin(ph * Math.PI) * 0.9;
          ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.9 + i); ctx.fillStyle = `rgba(255,190,210,${a})`;
          ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 5.2, 0, 0, TAU); ctx.fill(); ctx.restore();
        }
      },
    }), [-126, 102, -52, 42]);
  }
  {
    const b = { n: 106, t: -86, th: 7, top: 46, bot: 34, fb: 0.02, rr: 0.3, ny: 12, k: 1.08 };
    const blue = 'rgba(30,120,190,0.92)', yel = 'rgba(226,206,60,0.92)';
    reg('mahimahi', fish({
      b, body: [[0, '#145c62'], [0.2, '#1f9a78'], [0.42, '#86ca4a'], [0.62, '#f0d838'], [0.82, '#fbe27a'], [1, '#fff6c8']], edge: 'rgba(20,60,40,0.5)', sheen: 0.46,
      tail: { shape: 'fork', L: 58, s: 48, fill: [[0, '#d8b828'], [0.5, '#f4e070'], [1, '#d8b828']], rays: 'rgba(100,80,10,0.3)' },
      fins: [
        { x0: 100, x1: -82, h: 22, shape: 'low', fill: blue, rays: 'rgba(10,50,90,0.35)', edge: 'rgba(120,210,255,0.6)' },
        { x0: -8, x1: -80, h: 18, shape: 'low', bottom: true, fill: yel, rays: 'rgba(100,80,10,0.3)' },
        { x0: 46, x1: 32, h: 16, shape: 'tri', bottom: true, fill: yel },
      ],
      pat: (ctx, t) => {
        spots(ctx, 921, 60, -80, 90, -36, 20, 1.4, 3, 'rgba(30,110,200,0.75)');
        spots(ctx, 922, 30, -80, 90, 0, 30, 1, 2, 'rgba(255,255,255,0.4)');
        sweep(ctx, t, 70, 0.55, 30);
      },
      gill: [84, 30, 22, 'rgba(30,80,60,0.45)', 10],
      front: [{ k: 'pad', x: 72, y: 12, ang: 2.6, len: 28, w: 9, fill: yel }],
      eye: [92, 0, 6, '#e8e0a0', { irisEdge: '#806010' }],
      mouth: [106, 12, 100, 16, 92, 15, 'rgba(30,60,30,0.6)', 1.6],
      top: (ctx, t) => twinkle(ctx, t, [[40, -24, 0], [-30, -4, 2.4], [70, 24, 4]], '#fffbe0', 6),
    }), [-146, 108, -54, 52]);
  }
  {
    const b = { n: 104, t: -80, th: 10, top: 48, bot: 32, fb: 0.1, rr: 0.44, ny: 10 };
    const olive = 'rgba(70,90,50,0.92)';
    reg('sockeye', fish({
      b, body: [[0, '#6a0c10'], [0.3, '#b8181c'], [0.6, '#de2e26'], [0.85, '#ee5a44'], [1, '#f6907a']], edge: 'rgba(70,10,10,0.55)', sheen: 0.34,
      tail: { shape: 'notch', L: 46, s: 36, fill: [[0, '#2c4a2c'], [0.5, '#4a6a3c'], [1, '#2c4a2c']], rays: 'rgba(10,30,10,0.3)' },
      fins: [
        { x0: 10, x1: -22, h: 28, shape: 'peak', fill: '#7a1a14', rays: 'rgba(40,0,0,0.3)' },
        { x0: -52, x1: -62, h: 9, shape: 'round', fill: '#8a1a16' },
        { x0: -30, x1: -56, h: 22, shape: 'back', bottom: true, fill: olive },
        { x0: 12, x1: -4, h: 20, shape: 'tri', bottom: true, fill: olive },
      ],
      pat: (ctx, t) => {
        // the spawning colours: the bright red body and the olive-green head
        ctx.fillStyle = lg(ctx, 58, 0, 74, 0, [[0, 'rgba(40,80,40,0)'], [1, 'rgba(46,92,52,1)']]); ctx.fillRect(58, -80, 60, 160);
        ctx.fillStyle = lg(ctx, 0, -10, 0, 40, [[0, 'rgba(160,190,140,0)'], [1, 'rgba(190,210,170,0.45)']]); ctx.fillRect(66, -10, 50, 50);
        scales(ctx, -80, 60, -46, 30, 5, 'rgba(90,0,0,0.2)', 0.6, 'rgba(255,190,170,0.2)');
        sweep(ctx, t, 60, 0.3);
      },
      gill: [72, 30, 26, 'rgba(20,40,20,0.55)', 10],
      front: [{ k: 'pad', x: 64, y: 16, ang: 2.55, len: 26, w: 9, fill: olive }],
      eye: [88, -4, 5.6, '#d8c890', { irisEdge: '#706020' }],
      top: (ctx, t) => {
        // the hooked jaw (the kype) of a male on the run
        ctx.fillStyle = '#3e6a40'; ctx.beginPath(); ctx.moveTo(98, 2); ctx.quadraticCurveTo(112, 6, 110, 16); ctx.quadraticCurveTo(104, 12, 96, 12); ctx.closePath(); ctx.fill();
        line(ctx, [110, 15, 100, 13, 88, 14], 'rgba(20,40,20,0.7)', 1.6);
        ctx.fillStyle = '#f4ead0'; for (const x of [96, 100, 104]) { ctx.beginPath(); ctx.moveTo(x, 13); ctx.lineTo(x + 1.4, 9.6); ctx.lineTo(x + 2.6, 13); ctx.fill(); }
        twinkle(ctx, t, [[30, -30, 0], [-30, 0, 2.2], [70, 22, 4]], '#fff0e0', 5);
      },
    }), [-128, 112, -56, 42]);
  }
  {
    const b = { n: 74, t: -64, th: 9, top: 26, bot: 24, fb: 0.16, rr: 0.42, ny: 4 };
    reg('barreleye', (ctx, t) => {
      // big glassy fins, then the dark little body
      const fw = Math.sin(t * 2.2) * 0.12;
      tailX(ctx, b.t + 2, 'fan', 34, 26, Math.sin(t * 2.4) * 0.08, 'rgba(160,140,120,0.5)', { rays: 'rgba(80,60,50,0.4)', edge: 'rgba(220,210,190,0.4)' });
      for (const [x, y, a, L] of [[16, 16, 2.3 + fw, 54], [-10, -16, 3.6 - fw, 34], [-30, 18, 2.6 + fw, 30]]) {
        const r = ribbon(ctx, x, y, a, L, s => 3 + 12 * Math.sin(s * Math.PI * 0.8), t, { freq: 2.4, k: 3, amp: 5, phase: x });
        ctx.fillStyle = 'rgba(170,150,130,0.45)'; ctx.fill(); ribbonRays(ctx, r, 6, 'rgba(90,70,60,0.45)');
      }
      K.bodyShade(ctx, b, [[0, '#2a2018'], [0.4, '#4a3828'], [0.7, '#6a5038'], [1, '#8a6a4a']], 'rgba(20,10,5,0.6)', { sheen: 0.3, pattern: () => {
        spots(ctx, 931, 40, -64, 70, -24, 24, 0.8, 1.6, 'rgba(20,14,10,0.6)');
        scales(ctx, -64, 70, -24, 24, 6, 'rgba(20,10,0,0.25)', 0.7, 'rgba(255,220,170,0.15)');
      } });
      // the clear dome of its head, and inside it the two green barrel eyes looking up
      const dome = () => { ctx.beginPath(); ctx.moveTo(22, -14); ctx.bezierCurveTo(16, -58, 70, -66, 82, -26); ctx.bezierCurveTo(84, -14, 78, -6, 70, -6); ctx.closePath(); };
      dome(); ctx.fillStyle = 'rgba(190,240,230,0.14)'; ctx.fill();
      for (const [x, s] of [[46, 1], [56, 0.86]]) {
        ctx.save(); ctx.translate(x, -14); ctx.rotate(-0.08); ctx.scale(s, s);
        ctx.fillStyle = lg(ctx, -6, 0, 6, 0, [[0, '#1a4a30'], [0.5, '#4aa870'], [1, '#1a4a30']]);
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -24); ctx.quadraticCurveTo(0, -30, 6, -24); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
        if (!PLAIN) { ctx.fillStyle = rg(ctx, 0, -26, 0, 0, -26, 10, [[0, 'rgba(160,255,190,0.7)'], [1, 'rgba(160,255,190,0)']]); ctx.fillRect(-10, -36, 20, 20); }
        circle(ctx, 0, -25, 5); ctx.fillStyle = rg(ctx, -1.6, -27, 0, 0, -25, 5, [[0, '#e8fff0'], [0.4, '#7aff9a'], [1, '#1a8a4a']]); ctx.fill();
        ctx.restore();
      }
      dome(); ctx.strokeStyle = 'rgba(220,255,250,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(52, -26, 26, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
      // the "eyes" that aren't: its nostrils, and a little mouth
      for (const x of [68, 62]) { circle(ctx, x, 0, 2.2); ctx.fillStyle = '#0c0806'; ctx.fill(); }
      line(ctx, [74, 6, 70, 9, 66, 8], 'rgba(10,5,0,0.7)', 1.3);
      twinkle(ctx, t, [[40, -50, 0], [-30, -24, 2.2], [10, 30, 4]], '#c8ffe0', 5);
    }, [-100, 84, -54, 70]);
  }
  {
    const b = { n: 98, t: -76, th: 10, top: 36, bot: 32, fb: 0.14, rr: 0.4, ny: 4 };
    const fin1 = 'rgba(150,210,200,0.75)', tip = 'rgba(240,255,250,0.8)';
    reg('auroratrout', fish({
      b, body: [[0, '#163444'], [0.22, '#2a6a6e'], [0.42, '#7ad2b8'], [0.58, '#c8c0f0'], [0.76, '#f0b0d8'], [1, '#faf2ff']], edge: 'rgba(20,40,60,0.5)', sheen: 0.5,
      tail: { shape: 'notch', L: 46, s: 34, fill: [[0, '#2a5a6a'], [0.5, '#7ac8c0'], [1, '#2a5a6a']], rays: 'rgba(10,40,50,0.3)', edge: tip, ew: 1.2 },
      fins: [
        { x0: 18, x1: -18, h: 30, shape: 'peak', fill: fin1, rays: 'rgba(20,60,70,0.3)', edge: tip, ew: 1.4 },
        { x0: -52, x1: -62, h: 9, shape: 'round', fill: '#2a6a6e' },
        { x0: -30, x1: -56, h: 22, shape: 'back', bottom: true, fill: 'rgba(240,160,200,0.8)', edge: tip, ew: 1.6 },
        { x0: 12, x1: -4, h: 20, shape: 'tri', bottom: true, fill: 'rgba(240,160,200,0.8)', edge: tip, ew: 1.6 },
      ],
      pat: (ctx, t) => {
        // spotless, as the real one is, with the northern lights rippling along its side
        for (const [c, y, ph] of [['rgba(110,255,190,0.35)', -18, 0], ['rgba(190,140,255,0.3)', -4, 1.6], ['rgba(255,150,210,0.28)', 10, 3]]) {
          const pts = [];
          for (let i = 0; i <= 8; i++) { const x = -76 + i * 22; pts.push([x, y + Math.sin(t * 1.4 + i * 0.9 + ph) * 5]); }
          stripe(ctx, pts, 9, c);
        }
        scales(ctx, -76, 92, -34, 30, 5, 'rgba(40,80,100,0.16)', 0.6, 'rgba(240,255,255,0.32)');
        sweep(ctx, t, 64, 0.5);
      },
      gill: [72, 22, 24, 'rgba(30,70,90,0.45)', 9],
      front: [{ k: 'pad', x: 64, y: 14, ang: 2.55, len: 26, w: 9, fill: 'rgba(240,160,200,0.8)', edge: tip, ew: 1.4 }],
      eye: [86, -8, 6, '#e0f0f0', { irisEdge: '#6a90a0' }],
      mouth: [98, 6, 92, 10, 84, 9, 'rgba(30,50,60,0.6)', 1.6],
      top: (ctx, t) => twinkle(ctx, t, [[40, -24, 0], [-20, -16, 2.5], [70, 10, 4.4], [-60, 20, 1.2]], '#d8fff0', 6),
    }), [-124, 100, -54, 42]);
  }

  FishArt.plain = v => { PLAIN = !!v; };
  // (and lends its painter to Emberfern Caldera's fish, js/fish-art3.js)
  FishArt.kit2 = {
    fish, edgeFin, waveFin, padFin, tailPath2, tailX, bars, stripe, ocellus, chain, pearls, squiggles, lateral, along, alongSpots, eelArt,
    sweep, twinkle, motes, shadeFree, mid, sparkle, get plain() { return PLAIN; },
  };
})();
