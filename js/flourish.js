/* Tidesong — flourishes: rare, timed moments that make each water feel alive.
   Each water has its own set (a frog visiting a lily pad, a seagull swooping past, a whale surfacing...).
   Events are spaced out with a global cooldown so they never crowd the scene.
   Layers: 'sky' events are drawn into the sky layer (and so reflect in the water on the GPU path),
   'water' events sit on the water, 'front' events pass in front of everything. */
'use strict';

const Flourish = (() => {
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k * k * (3 - 2 * k);
  let api = null;
  let loc = null;
  let active = [];
  let next = {};
  let lastStart = -99;
  const GAP = 9;

  function rg(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }
  function glowDot(ctx, x, y, r, rgb, a) {
    ctx.fillStyle = rg(ctx, x, y, 0, r, [[0, `rgba(${rgb},${a})`], [0.35, `rgba(${rgb},${a * 0.35})`], [1, `rgba(${rgb},0)`]]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const waterDepth = (L, y) => (y - L.horizon) / (L.h - L.horizon);
  const persp = (L, y) => 0.35 + waterDepth(L, y);
  /* Distance from a point to the rod (a straight line from its base to its tip is close enough). */
  function rodDist(L, x, y) {
    const a = L.rodBase, b = L.rodTip, dx = b.x - a.x, dy = b.y - a.y;
    const k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(x - (a.x + dx * k), y - (a.y + dy * k));
  }
  /* A spot on open water, clear of the rod and the bobber, so the moment is actually seen. */
  function waterSpot(L, d0, d1) {
    const bob = api.bob();
    for (let tries = 0; tries < 24; tries++) {
      const d = rand(d0, d1), y = L.horizon + Math.pow(d, 1.2) * (L.h - L.horizon);
      const x = rand(Math.max(0.08, L.rodTip.x / L.w + 0.07), 0.93) * L.w;
      if (bob && Math.abs(x - bob.x) < L.w * 0.11) continue;
      if (rodDist(L, x, y) < L.m * 0.1) continue;
      return { x, y };
    }
    return { x: L.w * 0.85, y: L.horizon + Math.pow((d0 + d1) / 2, 1.2) * (L.h - L.horizon) };
  }

  /* ---------- shared drawings ---------- */
  function fishSilhouette(ctx, s, sheen) {
    ctx.fillStyle = '#26333d';
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.34, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.85, 0); ctx.lineTo(-s * 1.45, -s * 0.42); ctx.lineTo(-s * 1.32, 0); ctx.lineTo(-s * 1.45, s * 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(200,225,240,${sheen})`;
    ctx.beginPath(); ctx.ellipse(s * 0.1, -s * 0.12, s * 0.65, s * 0.08, 0, 0, TAU); ctx.fill();
  }

  /* ---------- leaping out of the water ----------
     A fish or a dolphin breaking the surface: one ballistic arc that begins and ends below the water,
     the body always pointing along its flight, so it noses out and dives back in head first. Under the
     surface it is a dim shape (squashed a little, as water makes things look shallower) rising into
     view; in the air it is fully lit, with a faint reflection below it. It throws up a cone of spray as
     it leaves, sheds drops from its tail in the air, and lands in a crown of spray, a patch of foam, a
     splash and rings. s: x (where it leaves the water), wy (the waterline), dir, z (body length),
     D (distance between leaving and landing), H (height of the arc), T (time in the air), k0 (when). */
  function leapAt(s, k) {
    const x = s.x + s.dir * s.D * k, y = s.wy - 4 * s.H * k * (1 - k);
    return { x, y, ang: Math.atan2(-4 * s.H * (1 - 2 * k), s.D) };
  }
  const leapK = (s, age) => (age - s.k0) / s.T;
  function leapSpray(s, x, n, up, spread, bias) {
    const g = (8 * s.H) / (s.T * s.T);
    for (let i = 0; i < n; i++) {
      const v = Math.sqrt(2 * g * s.z * up * rand(0.3, 1));
      s.spray.push({ x: x + rand(-0.2, 0.2) * s.z * spread, y: s.wy - 1, vx: (rand(-1, 1) * spread + bias * s.dir) * v * 0.55, vy: -v, r: Math.max(0.8, s.z * rand(0.012, 0.03)) });
    }
  }
  function leapTick(s, body) {
    const dt = Math.max(0, s.age - (s.last ?? s.age)), g = (8 * s.H) / (s.T * s.T), k = leapK(s, s.age);
    s.last = s.age;
    if (k >= 0 && !s.out) { s.out = 1; leapSpray(s, s.x, 14, 0.7, 0.6, 0.35); api.splash({ x: s.x, y: s.wy }, 0.35 * s.kk); }
    if (k >= 1 && !s.in) {
      s.in = 1;
      const ex = s.x + s.dir * s.D;
      leapSpray(s, ex, 22, 1.1, 1, 0.1);
      s.foam.push({ x: ex, age: 0, w: s.z * 0.55 });
      api.splash({ x: ex, y: s.wy }, 0.6 * s.kk); api.play('plop', body === 'dolphin' ? 0.95 : 0.7);
    }
    // drops shed from the tail while it is in the air
    if (k > 0.05 && k < 0.95 && Math.random() < dt * 40) {
      const P = leapAt(s, k), tx = P.x - s.dir * Math.cos(P.ang) * s.z * 0.45, ty = P.y + Math.sin(P.ang) * s.z * 0.45;
      s.spray.push({ x: tx, y: ty, vx: s.dir * rand(-0.2, 0.3) * s.D / s.T, vy: rand(-0.2, 0.3) * s.H / s.T, r: Math.max(0.7, s.z * rand(0.01, 0.022)) });
    }
    for (const d of s.spray) { d.vy += g * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    s.spray = s.spray.filter(d => d.y < s.wy + 1 || d.vy < 0);
    for (const f of s.foam) f.age += dt;
    s.foam = s.foam.filter(f => f.age < 1.4);
  }
  function drawLeaper(ctx, s, body) {
    const k = leapK(s, s.age), wy = s.wy, z = s.z, P = leapAt(s, k);
    const place = () => { ctx.translate(P.x, P.y); ctx.scale(s.dir, 1); ctx.rotate(P.ang); };
    const flex = Math.sin(s.age * 18) * 0.12 * (k > 0 && k < 1 ? 1 : 0.4);
    // foam left where it went back in
    for (const f of s.foam) {
      const a = 0.6 * (1 - f.age / 1.4), r = f.w * (1 + f.age * 0.8);
      ctx.save(); ctx.translate(f.x, wy + 1); ctx.scale(1, 0.17);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(240,250,255,${(a * 0.5).toFixed(3)})`); g.addColorStop(0.75, `rgba(240,250,255,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(240,250,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.restore();
    }
    const depth = Math.max(0, P.y - wy);
    // below the surface: a dim shape, squashed toward the surface
    if (depth < z * 1.6) {
      ctx.save();
      ctx.beginPath(); ctx.rect(P.x - z * 2, wy, z * 4, z * 2); ctx.clip();
      ctx.globalAlpha = 0.34 * Math.min(1, 1.4 - depth / (z * 1.2));
      ctx.translate(0, wy); ctx.scale(1, 0.72); ctx.translate(0, -wy);
      place(); BODY[body](ctx, z, 'under', flex);
      ctx.restore();
    }
    if (P.y - z < wy) {
      // its reflection, below the waterline: dark (the water mirrors its dark back), fading as it rises
      ctx.save();
      ctx.beginPath(); ctx.rect(P.x - z * 2, wy, z * 4, z * 3); ctx.clip();
      ctx.globalAlpha = 0.26 * Math.max(0, 1 - (wy - P.y) / (z * 2.5));
      ctx.translate(0, wy * 2); ctx.scale(1, -1);
      place(); BODY[body](ctx, z, 'under', flex);
      ctx.restore();
      // in the air
      ctx.save();
      ctx.beginPath(); ctx.rect(P.x - z * 2, P.y - z * 2, z * 4, wy - (P.y - z * 2)); ctx.clip();
      place(); BODY[body](ctx, z, 'air', flex);
      ctx.restore();
      // a bright line of water where the body cuts the surface
      if (Math.abs(P.y - wy) < z * 0.5) {
        const w = z * 0.3 * (1 - Math.abs(P.y - wy) / (z * 0.5));
        ctx.fillStyle = 'rgba(235,248,255,0.7)';
        ctx.beginPath(); ctx.ellipse(P.x, wy, w, Math.max(1, w * 0.18), 0, 0, TAU); ctx.fill();
      }
    }
    for (const d of s.spray) {
      ctx.fillStyle = 'rgba(236,248,255,0.85)';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
    }
  }
  /* ---------- the whale ----------
     A humpback far out on the fjord, seen from the shore: small, softened by the cold haze, its dark
     back mirrored faintly in the water. Its body is a rigid humpback outline (a broad, low back, a
     small hooked dorsal fin two thirds of the way back, the tail stock thinning to the flukes) carried
     along a wide arc under the surface, so the back rises, rolls forward and goes down again; near the
     end it arches, tipping its head down so the tail stock lifts, and dives. Then the flukes rise out of
     the water where the tail went down (always clipped at the waterline, so nothing ever appears in
     the air), hang a moment pouring water, and slide back under, leaving a smooth slick. Everything
     above water is drawn only above the waterline. */
  const WH = { roll: [0.8, 6.7], fluke: [6.0, 10.6] };
  const smooth = k => { k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
  // the outline: half-heights above and below the spine, from the tail stock (x = 0) to the snout (1)
  const WTOP = [[0, 0.02], [0.08, 0.028], [0.2, 0.05], [0.33, 0.078], [0.5, 0.104], [0.66, 0.116], [0.8, 0.108], [0.92, 0.084], [0.985, 0.04], [1, 0]];
  const WBOT = [[0, 0.018], [0.08, 0.024], [0.2, 0.042], [0.33, 0.066], [0.5, 0.09], [0.66, 0.1], [0.8, 0.096], [0.92, 0.07], [0.985, 0.03], [1, 0]];
  function wInterp(P, x) {
    for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], k = (x - x0) / (x1 - x0), e = (1 - Math.cos(k * Math.PI)) / 2; return y0 + (y1 - y0) * e; }
    return 0;
  }
  // the body's outline, bent along its spine (W.at: a point on the spine and its outward normal)
  function whaleBody(ctx, W, z) {
    const N = 48, pt = (x, h) => { const p = W.at(x); return [p.x + p.nx * h, p.y + p.ny * h]; };
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const x = i / N, [px, py] = pt(x, wInterp(WTOP, x) * z); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    for (let i = N; i >= 0; i--) { const x = i / N, [px, py] = pt(x, -wInterp(WBOT, x) * z); ctx.lineTo(px, py); }
    ctx.closePath();
    // the small, hooked dorsal fin, two thirds of the way back
    const top = x => wInterp(WTOP, x) * z;
    const a = pt(0.375, top(0.375) * 0.95), c = pt(0.345, top(0.345) + z * 0.03), tip = pt(0.31, top(0.31) + z * 0.044), d = pt(0.318, top(0.318) + z * 0.012), e = pt(0.29, top(0.29) * 0.9);
    ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], tip[0], tip[1]); ctx.quadraticCurveTo(d[0], d[1], e[0], e[1]); ctx.closePath();
  }
  // where the body is at a moment: its spine bent along the rim of a wide circle rolling forward through
  // the surface, the circle tightening as it arches to dive
  function whalePose(s, t) {
    const z = s.len, k = smooth((t - WH.roll[0]) / (WH.roll[1] - WH.roll[0]));
    // (and humps higher a moment as it arches, showing the knuckled tail stock before it sounds)
    const arch = smooth((k - 0.5) / 0.2) * (1 - smooth((k - 0.82) / 0.18));
    const R = z * lerp(1.2, 0.72, smooth((k - 0.5) / 0.5)), lift = z * (0.035 + 0.06 * arch);
    const th = lerp(-0.82, 1.2, k), C = { x: s.cx + s.dir * z * 0.3 * k, y: s.wy - lift + R };
    const at = x => { const a = th + (x - 0.6) * z / R; return { x: C.x + s.dir * R * Math.sin(a), y: C.y - R * Math.cos(a), nx: s.dir * Math.sin(a), ny: -Math.cos(a) }; };
    const sn = at(0.95), snout = { x: sn.x + sn.nx * z * 0.05, y: sn.y + sn.ny * z * 0.05 };
    return { at, snout, tail: at(0), k };
  }
  // the flukes: their base's height (positive below the waterline) and tilt, from when they rise
  function flukePose(s, t) {
    const ft = t - WH.fluke[0], z = s.len, hh = z * 0.17;
    if (ft < 0 || t > WH.fluke[1]) return null;
    const rise = smooth(ft / 1.5), sink = smooth((ft - 2.6) / 1.8);
    const off = lerp(hh * 1.3, -hh * 1.05, rise) + sink * hh * 2.5;
    return { x: s.flukeX, off, tilt: (1 - rise) * 0.55 * s.dir + sink * 0.08 * s.dir, w: z * 0.44, hh, rising: ft < 1.5, top: ft >= 1.5 && ft < 2.6 };
  }
  // the cold haze between the shore and the whale
  const HAZE = [150, 176, 196];
  const hazed = (rgb, m) => `rgb(${rgb.map((v, i) => Math.round(v + (HAZE[i] - v) * m)).join(',')})`;
  function drawWhale(ctx, s) {
    const z = s.len, wy = s.wy, t = s.age, W = whalePose(s, t), F = flukePose(s, t), m = s.haze;
    const span = z * 1.6, x0 = s.cx - span, x1 = s.cx + span;
    // the swell: the water lifting, glassy and smooth, before the back breaks it
    const sw = smooth(t / 1.4) * (1 - smooth((t - 3.5) / 2.5));
    if (sw > 0.01) {
      ctx.save(); ctx.translate(s.cx + s.dir * z * 0.2, wy + 1); ctx.scale(1, 0.12);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, z * 0.7);
      g.addColorStop(0, `rgba(210,230,245,${(0.14 * sw).toFixed(3)})`); g.addColorStop(1, 'rgba(210,230,245,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, z * 0.7, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // the slick where it went down
    if (s.flukeX != null) {
      const st = t - (WH.fluke[1] - 0.8), a = st > 0 ? 0.2 * (1 - smooth(st / 3)) : 0;
      if (a > 0.004) {
        ctx.save(); ctx.translate(s.flukeX, wy + 1); ctx.scale(1, 0.12);
        const r = z * (0.3 + st * 0.07), g = ctx.createRadialGradient(0, 0, z * 0.04, 0, 0, r);
        g.addColorStop(0, `rgba(200,224,240,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(200,224,240,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    const fade = smooth(t / 0.6);
    // the body and the flukes: each where it is (frame), its outline (path), and how far its shading runs
    const BODY_P = { frame: () => {}, path: () => whaleBody(ctx, W, z), g: [wy - 0.2 * z, wy + 0.02 * z] };
    const FLUKE_P = F && {
      frame: () => { ctx.translate(F.x, wy + F.off); ctx.rotate(F.tilt); },
      path: () => {
        const w = F.w, hh = F.hh;
        ctx.beginPath();
        // the tail stock, running down into the water
        ctx.moveTo(-z * 0.045, z * 0.4); ctx.lineTo(-z * 0.03, hh * 0.32);
        ctx.bezierCurveTo(-w * 0.2, hh * 0.28, -w * 0.42, -hh * 0.06, -w * 0.5, -hh * 0.58);
        ctx.quadraticCurveTo(-w * 0.3, -hh * 0.2, -w * 0.06, -hh * 0.14);
        ctx.quadraticCurveTo(0, -hh * 0.03, w * 0.06, -hh * 0.14);
        ctx.quadraticCurveTo(w * 0.3, -hh * 0.2, w * 0.5, -hh * 0.58);
        ctx.bezierCurveTo(w * 0.42, -hh * 0.06, w * 0.2, hh * 0.28, z * 0.03, hh * 0.32);
        ctx.lineTo(z * 0.045, z * 0.4); ctx.closePath();
      },
      g: [-F.hh * 0.6, F.hh * 0.6],
    };
    const top = hazed([46, 66, 84], m), bottom = hazed([26, 40, 54], m), rim = `rgba(205,228,245,${(0.42 * (1 - m)).toFixed(3)})`, mirror = hazed([44, 62, 78], m);
    // a faint reflection in the water below it
    const reflect = P => {
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, wy, x1 - x0, z * 0.3); ctx.clip();
      ctx.translate(0, wy * 2); ctx.scale(1, -1);
      ctx.globalAlpha = 0.2 * fade; ctx.fillStyle = mirror;
      P.frame(); P.path(); ctx.fill();
      ctx.restore();
    };
    // above the water: shaded dark, with moonlight along its wet top edge
    const above = P => {
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, wy - z * 0.9, x1 - x0, z * 0.9); ctx.clip();
      ctx.globalAlpha = fade;
      P.frame();
      const g = ctx.createLinearGradient(0, P.g[0], 0, P.g[1]);
      g.addColorStop(0, top); g.addColorStop(1, bottom);
      ctx.fillStyle = g; P.path(); ctx.fill();
      ctx.clip();
      ctx.translate(0, z * 0.016); P.path();
      ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, z * 0.022); ctx.stroke();
      ctx.restore();
    };
    const bodyOut = t < WH.roll[1] + 0.3;
    // just under the surface: a dark, water-softened shape where the rest of it lies
    if (bodyOut) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, wy, x1 - x0, z * 0.08); ctx.clip();
      ctx.globalAlpha = 0.18 * fade * (1 - smooth((t - WH.roll[1] + 0.6) / 0.9));
      ctx.fillStyle = hazed([14, 34, 48], m * 0.6);
      BODY_P.frame(); BODY_P.path(); ctx.fill();
      ctx.restore();
      reflect(BODY_P); above(BODY_P);
    }
    if (FLUKE_P) { reflect(FLUKE_P); above(FLUKE_P); }
    // white water where the back, or the tail stock, cuts the surface
    const cut = (xa, xb, a) => {
      for (let j = 0; j < 5; j++) {
        const u = j / 4, x = lerp(xa, xb, u) + Math.sin(t * 6 + j * 1.9) * z * 0.01, r = z * (0.028 + 0.012 * Math.sin(t * 5 + j));
        ctx.fillStyle = `rgba(236,246,255,${(0.42 * a).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(x, wy - r * 0.1, r, r * 0.3, 0, 0, TAU); ctx.fill();
      }
    };
    if (t < WH.roll[1] + 0.2) {
      // (where the body crosses the waterline, from its outline sampled along the spine)
      let first = null, last = null;
      for (let i = 0; i <= 24; i++) {
        const x = i / 24, p = W.at(x), h = wInterp(WTOP, x) * z, P = { x: p.x + p.nx * h, y: p.y + p.ny * h };
        if (P.y < wy) { if (first == null) first = P.x; last = P.x; }
      }
      if (first != null) cut(Math.min(first, last), Math.max(first, last), fade);
    }
    if (F && F.off < F.hh) cut(F.x - z * 0.06, F.x + z * 0.06, Math.min(1, (F.hh - F.off) / F.hh));
    // water pouring off the flukes
    for (const d of s.drops) { ctx.fillStyle = 'rgba(228,242,252,0.75)'; ctx.beginPath(); ctx.arc(d.x, d.y, Math.max(0.6, z * 0.006), 0, TAU); ctx.fill(); }
    // the blow: a plume of breath that rises, spreads and drifts away on the cold air
    for (const mm of s.mist) {
      if (mm.age <= 0) continue;
      const a = 0.24 * Math.min(1, mm.age * 10) * Math.pow(1 - mm.age / 2.8, 1.8);
      const g3 = ctx.createRadialGradient(mm.x, mm.y, 0, mm.x, mm.y, mm.r);
      g3.addColorStop(0, `rgba(228,240,250,${a.toFixed(3)})`); g3.addColorStop(1, 'rgba(228,240,250,0)');
      ctx.fillStyle = g3; ctx.beginPath(); ctx.arc(mm.x, mm.y, mm.r, 0, TAU); ctx.fill();
    }
  }

  /* Bodies seen side on, facing +x, centred, length z. mode 'under' is a dim water-coloured shape. */
  const BODY = {
    dolphin(ctx, z, mode, flex) {
      const under = mode === 'under';
      const g = ctx.createLinearGradient(0, -z * 0.17, 0, z * 0.14);
      if (under) { g.addColorStop(0, '#163a4c'); g.addColorStop(1, '#2a5a6c'); }
      else { g.addColorStop(0, '#36566b'); g.addColorStop(0.45, '#557a90'); g.addColorStop(0.62, '#a9c2cf'); g.addColorStop(1, '#e6eef1'); }
      ctx.fillStyle = g;
      // flukes and the tail stock, flicking a little
      ctx.save(); ctx.translate(-z * 0.36, 0); ctx.rotate(flex);
      ctx.beginPath(); ctx.moveTo(z * 0.06, -z * 0.06);
      ctx.quadraticCurveTo(-z * 0.08, -z * 0.04, -z * 0.15, -z * 0.01);
      ctx.quadraticCurveTo(-z * 0.2, -z * 0.12, -z * 0.27, -z * 0.13);
      ctx.quadraticCurveTo(-z * 0.2, -z * 0.03, -z * 0.17, 0);
      ctx.quadraticCurveTo(-z * 0.21, z * 0.08, -z * 0.27, z * 0.11);
      ctx.quadraticCurveTo(-z * 0.18, z * 0.08, -z * 0.14, z * 0.02);
      ctx.quadraticCurveTo(-z * 0.06, z * 0.04, z * 0.06, z * 0.06);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      // the body: beak, the round melon of the forehead, a long back, a pale belly
      ctx.beginPath();
      ctx.moveTo(z * 0.5, z * 0.035);
      ctx.quadraticCurveTo(z * 0.47, z * 0.0, z * 0.41, -z * 0.02);
      ctx.quadraticCurveTo(z * 0.38, -z * 0.11, z * 0.26, -z * 0.135);
      ctx.bezierCurveTo(z * 0.08, -z * 0.17, -z * 0.18, -z * 0.12, -z * 0.34, -z * 0.055);
      ctx.lineTo(-z * 0.36, z * 0.045);
      ctx.bezierCurveTo(-z * 0.16, z * 0.12, z * 0.12, z * 0.13, z * 0.3, z * 0.08);
      ctx.quadraticCurveTo(z * 0.42, z * 0.05, z * 0.5, z * 0.035);
      ctx.closePath(); ctx.fill();
      // the dorsal fin, swept back, and a flipper
      ctx.fillStyle = under ? '#163a4c' : '#33536a';
      ctx.beginPath(); ctx.moveTo(z * 0.04, -z * 0.15);
      ctx.quadraticCurveTo(-z * 0.02, -z * 0.26, -z * 0.1, -z * 0.29);
      ctx.quadraticCurveTo(-z * 0.08, -z * 0.2, -z * 0.12, -z * 0.135);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = under ? '#1c4456' : '#4a6c80';
      ctx.beginPath(); ctx.moveTo(z * 0.2, z * 0.07);
      ctx.quadraticCurveTo(z * 0.12, z * 0.17, z * 0.05, z * 0.2);
      ctx.quadraticCurveTo(z * 0.1, z * 0.11, z * 0.13, z * 0.075);
      ctx.closePath(); ctx.fill();
      if (under) return;
      // wet light along the back, the line of the mouth, an eye
      ctx.strokeStyle = 'rgba(235,248,255,0.55)'; ctx.lineWidth = Math.max(1, z * 0.012); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(z * 0.3, -z * 0.115); ctx.bezierCurveTo(z * 0.12, -z * 0.15, -z * 0.1, -z * 0.12, -z * 0.24, -z * 0.075); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,50,62,0.5)'; ctx.lineWidth = Math.max(0.7, z * 0.006);
      ctx.beginPath(); ctx.moveTo(z * 0.49, z * 0.03); ctx.quadraticCurveTo(z * 0.43, z * 0.03, z * 0.38, z * 0.02); ctx.stroke();
      ctx.fillStyle = '#1a2a34'; ctx.beginPath(); ctx.arc(z * 0.32, -z * 0.03, Math.max(0.8, z * 0.012), 0, TAU); ctx.fill();
    },
    fish(ctx, z, mode, flex) {
      const under = mode === 'under';
      const g = ctx.createLinearGradient(0, -z * 0.15, 0, z * 0.13);
      if (under) { g.addColorStop(0, '#173c4c'); g.addColorStop(1, '#2c5c6c'); }
      else { g.addColorStop(0, '#2f5568'); g.addColorStop(0.4, '#6f97a8'); g.addColorStop(0.6, '#d5e4ea'); g.addColorStop(1, '#f4f8f8'); }
      // the forked tail, flicking
      ctx.save(); ctx.translate(-z * 0.34, 0); ctx.rotate(flex * 2);
      ctx.fillStyle = under ? '#173c4c' : '#4a7185';
      ctx.beginPath(); ctx.moveTo(z * 0.04, 0); ctx.lineTo(-z * 0.16, -z * 0.15); ctx.quadraticCurveTo(-z * 0.1, 0, -z * 0.16, z * 0.15); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(z * 0.48, z * 0.01);
      ctx.bezierCurveTo(z * 0.42, -z * 0.13, z * 0.05, -z * 0.17, -z * 0.34, -z * 0.03);
      ctx.lineTo(-z * 0.34, z * 0.03);
      ctx.bezierCurveTo(z * 0.05, z * 0.15, z * 0.42, z * 0.12, z * 0.48, z * 0.01);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = under ? '#173c4c' : '#406678';
      ctx.beginPath(); ctx.moveTo(z * 0.1, -z * 0.12); ctx.quadraticCurveTo(-z * 0.02, -z * 0.22, -z * 0.12, -z * 0.1); ctx.closePath(); ctx.fill();
      if (under) return;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(0.8, z * 0.014); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(z * 0.34, -z * 0.07); ctx.quadraticCurveTo(z * 0.1, -z * 0.12, -z * 0.18, -z * 0.05); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,60,70,0.35)'; ctx.lineWidth = Math.max(0.6, z * 0.008);
      ctx.beginPath(); ctx.moveTo(z * 0.3, -z * 0.09); ctx.quadraticCurveTo(z * 0.34, 0, z * 0.3, z * 0.08); ctx.stroke();
      ctx.fillStyle = '#16222a'; ctx.beginPath(); ctx.arc(z * 0.38, -z * 0.02, Math.max(0.8, z * 0.022), 0, TAU); ctx.fill();
    },
  };

  function frog(ctx, s, pose, puff, blink) {
    const g = ctx.createLinearGradient(0, -s, 0, 0);
    g.addColorStop(0, '#8fd06a'); g.addColorStop(1, '#3f7d34');
    if (pose === 'jump') {
      ctx.strokeStyle = '#3f7d34'; ctx.lineWidth = s * 0.14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.3); ctx.lineTo(-s * 0.95, -s * 0.05); ctx.lineTo(-s * 1.2, -s * 0.18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.4); ctx.lineTo(s * 0.62, -s * 0.22); ctx.stroke();
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, -s * 0.4, s * 0.55, s * 0.26, -0.15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.42, -s * 0.52, s * 0.22, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#356b2c';
      ctx.beginPath(); ctx.ellipse(-s * 0.32, -s * 0.16, s * 0.36, s * 0.2, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, -s * 0.36, s * 0.52, s * 0.36, -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.36, -s * 0.62, s * 0.25, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8f2c0';
      ctx.beginPath(); ctx.ellipse(s * 0.2, -s * 0.2, s * 0.22, s * 0.12, -0.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3f7d34'; ctx.lineWidth = s * 0.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 0.28, -s * 0.28); ctx.lineTo(s * 0.36, -s * 0.02); ctx.stroke();
      if (puff > 0.02) {
        ctx.fillStyle = `rgba(246,240,190,${0.9})`;
        ctx.beginPath(); ctx.arc(s * 0.48, -s * 0.4, s * 0.2 * puff, 0, TAU); ctx.fill();
      }
    }
    const ey = pose === 'jump' ? -s * 0.7 : -s * 0.84, ex = pose === 'jump' ? s * 0.45 : s * 0.4;
    ctx.fillStyle = '#7fc25a'; ctx.beginPath(); ctx.arc(ex, ey, s * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2d36a'; ctx.beginPath(); ctx.ellipse(ex + s * 0.02, ey, s * 0.09, s * 0.09 * blink, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(ex + s * 0.03, ey, s * 0.06, s * 0.035 * blink, 0, 0, TAU); ctx.fill();
  }

  /* ---------- the mermaid ----------
     Far out in Sirensong Cove something passes just under the surface: a long sea-green glow with a dark
     shape in it and a drift of copper hair, the water lifting in a faint wake above her. Her song comes up
     out of the water, and the lights along her tail swell with each note. Then she arches and dives: her
     tail rolls up out of the sea with water pouring from it, the broad fluke drooping as it rises, hanging
     a moment against the moon with a glint along its edge, and curling as it slips back under with barely
     a sound. Rings of light spread where she went down, a few bubbles break the surface, and motes of
     sea-light drift up into the fog. Everything is drawn in her own frame (x the way she swims, y down
     from the waterline); her tail goes into a small canvas of its own so the water can mirror it, and
     the shape under the water into a smaller one, so it is soft, and drawn in bands the water bends. */
  const MER = { song: 1.0, notes: [0, 0.32, 0.62, 1.1, 1.45], glide: 2.7, breach: 2.55, top: 3.6, hang: 4.45, under: 5.5, dur: 9.6 };
  const merCv = {};
  function merCanvas(k, w, h) {
    const c = merCv[k] || (merCv[k] = document.createElement('canvas'));
    w = Math.max(2, Math.ceil(w)); h = Math.max(2, Math.ceil(h));
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.clearRect(0, 0, c.width, c.height);
    return c;
  }
  const bez = (p0, p1, p2, p3, u) => {
    const v = 1 - u, A = v * v * v, B = 3 * v * v * u, C = 3 * v * u * u, D = u * u * u;
    return [A * p0[0] + B * p1[0] + C * p2[0] + D * p3[0], A * p0[1] + B * p1[1] + C * p2[1] + D * p3[1]];
  };
  // how loud her song is at a moment: a swell at each note, dying away
  function merPulse(a) {
    let p = 0;
    for (const n of MER.notes) { const d = a - MER.song - n; if (d >= 0) p += Math.exp(-d * 3.2); }
    return Math.min(1, p);
  }
  // gliding in under the water: her head (x), her length as it shortens when she tips down, her depth, how clearly she shows
  function merGlide(a, z) {
    const e = 1 - Math.pow(1 - clamp(a / MER.glide, 0, 1), 1.7), dive = smooth((a - 1.95) / 0.85);
    return { hx: lerp(-3.3, 1.25, e) * z, Lb: z * 3.3 * (1 - 0.3 * dive), dy: z * (0.3 + 0.12 * dive), vis: smooth(a / 1.0) * (1 - smooth((a - 2.35) / 0.55)), dive };
  }
  // the tail out of the water: o, how high the root of the fluke stands above the water (below it, negative);
  // its lean (towards the way she swims, positive); and how far along it has drifted
  function merRise(a, z) {
    if (a < MER.breach || a > MER.under + 0.05) return null;
    const H = z * 1.85, F = z * 0.95;
    let o;
    if (a < MER.top) o = lerp(-F, H, 1 - Math.pow(1 - (a - MER.breach) / (MER.top - MER.breach), 2.2));
    else if (a < MER.hang) o = H + Math.sin((a - MER.top) / (MER.hang - MER.top) * Math.PI) * z * 0.05;
    else o = lerp(H, -F * 1.1, Math.pow(Math.min(1, (a - MER.hang) / (MER.under - MER.hang)), 1.7));
    const lean = a < MER.top ? lerp(-0.62, -0.04, ease((a - MER.breach) / (MER.top - MER.breach)))
      : a < MER.hang ? lerp(-0.04, 0.1, (a - MER.top) / (MER.hang - MER.top))
      : lerp(0.1, 0.6, ease(Math.min(1, (a - MER.hang) / (MER.under - MER.hang))));
    return { o, lean, drift: z * 0.55 * clamp((a - MER.breach) / (MER.under - MER.breach), 0, 1), H, F };
  }
  // her tail's spine from the root of the fluke down into the water, curving forward to where the rest of her is
  function merSpine(R, z) {
    const N = 16, Lt = R.H + R.F + z * 0.6, kap = 0.9 / Lt, step = Lt / N, pts = [];
    let x = R.drift + Math.sin(R.lean) * Math.max(0, R.o), y = -R.o;
    for (let i = 0; i <= N; i++) {
      const d = i * step, ph = R.lean - kap * d;
      // slim at the fluke, filling out towards her hips
      const w = z * (0.07 + 0.17 * Math.pow(Math.min(1, d / (R.H * 1.05)), 0.75));
      pts.push({ x, y, d, w, tx: -Math.sin(ph), ty: Math.cos(ph), nx: Math.cos(ph), ny: Math.sin(ph), ph });
      const ph2 = R.lean - kap * (d + step * 0.5);
      x -= Math.sin(ph2) * step; y += Math.cos(ph2) * step;
    }
    return pts;
  }
  /* The fluke, root at the origin, pointing up (-y): two broad lobes, their leading edges sweeping out to the
     tips, their trailing edges coming back to the notch in soft scallops that ripple. f bends it: -1 drooping
     (pulled down by the water as it rises), 1 curled up (as it sinks); sx narrows it as it turns. */
  function merFluke(z, f, a, sx) {
    const span = z * 1.05, lift = z * (0.42 + 0.22 * f), notch = z * (0.3 + 0.06 * f), out = [];
    for (const sd of [-1, 1]) {
      const B = [sd * z * 0.06, z * 0.1], T = [sd * span * sx, -lift], lead = [], trail = [];
      for (let i = 0; i <= 10; i++) lead.push(bez(B, [sd * span * 0.35 * sx, z * 0.12], [sd * span * 0.86 * sx, -lift * 0.25 + z * 0.06], T, i / 10));
      for (let i = 1; i <= 18; i++) {
        const u = i / 18, p = bez(T, [sd * span * 0.72 * sx, -lift - z * 0.1], [sd * span * 0.28 * sx, -notch - z * 0.22], [0, -notch], u);
        const sc = Math.abs(Math.sin(u * Math.PI * 4)) * z * 0.035 * (1 - u * 0.5) + Math.sin(u * 7 - a * 8 + sd) * z * 0.02 * (1 - u);
        const dx = p[0], dy = p[1] + z * 0.25, l = Math.hypot(dx, dy) || 1;
        trail.push([p[0] + dx / l * sc, p[1] + dy / l * sc]);
      }
      out.push({ sd, lead, trail, tip: T });
    }
    return out;
  }
  // the whole tail at a moment, in her frame
  function merPose(s, a) {
    const z = s.z, R = merRise(a, z);
    if (!R) return null;
    const R2 = merRise(Math.min(a + 0.01, MER.under + 0.05), z), v = R2 ? (R2.o - R.o) / 0.01 : 0;
    const pts = merSpine(R, z), p0 = pts[0], c = Math.cos(p0.ph), sn = Math.sin(p0.ph);
    const sx = 0.86 + 0.14 * Math.cos((a - MER.breach) * 1.4);
    const toL = ([fx, fy]) => [p0.x + fx * c - fy * sn, p0.y + fx * sn + fy * c];
    const lobes = merFluke(z, s.f, a, sx).map(l => ({ sd: l.sd, lead: l.lead.map(toL), trail: l.trail.map(toL), tip: toL(l.tip) }));
    return { R, v, pts, p0, lobes };
  }

  function merTick(s) {
    const a = s.age, z = s.z;
    let dt = clamp(a - (s.last ?? a), 0, 0.1);
    s.last = a;
    if (a > MER.song && !s.sung) { s.sung = 1; api.play('siren', { far: true, gain: 0.8 }); }
    if (a > MER.breach + 0.05 && !s.br) { s.br = 1; api.ripple(s.x, s.wy, 2, 0.6 * s.kk); }
    if (a > MER.under - 0.08 && !s.dn) {
      s.dn = 1;
      api.ripple(s.x + s.dir * z * 0.55, s.wy, 3, 0.9 * s.kk); api.play('plop', 0.45);
      s.lr.push({ at: a }, { at: a + 0.55 });
    }
    // the fluke's give: a spring, pulled down by the water while it rises and up while it sinks
    const v0 = s.P ? s.P.v : 0;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 60), tgt = clamp(-v0 / (z * 3.2), -1, 1);
      s.fv += ((tgt - s.f) * 70 - s.fv * 7) * h; s.f = clamp(s.f + s.fv * h, -1.3, 1.3);
      dt -= h;
    }
    dt = clamp(a - (s.prev ?? a), 0, 0.1); s.prev = a;
    const P = s.P = merPose(s, a);
    // water dripping from the fluke's edge and tips
    if (P && a > MER.breach + 0.15 && Math.random() < dt * 30) {
      const l = P.lobes[Math.random() < 0.5 ? 0 : 1], q = Math.random() < 0.3 ? l.tip : l.trail[Math.floor(Math.random() * 12)];
      if (q[1] < -z * 0.03) s.drops.push({ x: q[0], y: q[1], vx: z * rand(-0.12, 0.12), vy: z * rand(0, 0.4), r: rand(0.7, 1.2) });
    }
    for (const d of s.drops) {
      d.vy += z * 14 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y >= 0) { d.gone = 1; if (s.rings.length < 16) s.rings.push({ x: d.x, at: a }); }
    }
    s.drops = s.drops.filter(d => !d.gone);
    s.rings = s.rings.filter(r => a - r.at < 0.7);
    // motes of sea-light: around her as she passes, then rising out of the water where she went down
    const G = merGlide(a, z);
    if (a > 0.5 && a < 2.6 && Math.random() < dt * 8 * G.vis) s.motes.push({ x: G.hx - rand(0.1, 1) * G.Lb, y: z * rand(0.08, 0.3), vx: -z * 0.25, vy: -z * 0.03, age: 0, life: rand(1, 1.8), r: rand(0.6, 1.1), ph: rand(0, TAU) });
    if (a > MER.under - 0.1 && a < MER.under + 2.4 && Math.random() < dt * 9) s.motes.push({ x: z * (0.55 + rand(-0.5, 0.5)), y: z * rand(-0.02, 0.05), vx: z * rand(-0.08, 0.08), vy: -z * rand(0.4, 0.75), age: 0, life: rand(2.4, 3.6), r: rand(0.7, 1.2), ph: rand(0, TAU), up: 1 });
    for (const m of s.motes) { m.age += dt; m.x += (m.vx + Math.sin(m.age * 2 + m.ph) * z * 0.06) * dt; m.y += m.vy * dt; }
    s.motes = s.motes.filter(m => m.age < m.life);
  }

  // where a set of outlines cross the waterline: the span of white water
  function merCut(polys) {
    let lo = Infinity, hi = -Infinity;
    for (const P of polys) for (let i = 1; i < P.length; i++) {
      const [xa, ya] = P[i - 1], [xb, yb] = P[i];
      if ((ya < 0) !== (yb < 0)) { const x = xa + (xb - xa) * (-ya) / (yb - ya); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    }
    return lo <= hi ? [lo, hi] : null;
  }

  // the shape under the water: a dark body, her hair streaming back in copper, the fluke beating
  const MBODY = [[0, 0.04], [0.035, 0.15], [0.075, 0.155], [0.11, 0.1], [0.15, 0.25], [0.2, 0.27], [0.3, 0.17], [0.4, 0.21], [0.52, 0.18], [0.66, 0.125], [0.8, 0.075], [0.86, 0.06], [1, 0.06]];
  const MSY = 0.8;  // how flat she looks, seen from the shore at a low angle
  function merAt(G, a, z, u) { return [G.hx - u * G.Lb, G.dy + Math.sin(u * 4.4 - a * 3.4) * z * 0.075 * u * u * MSY]; }
  function merShape(c, G, a, z) {
    const N = 28, fl = Math.sin(a * 3.4 - 3.8) * 0.15;
    c.beginPath();
    for (let i = 0; i <= N; i++) { const u = i / N * 0.86, [x, y] = merAt(G, a, z, u); c.lineTo(x, y - wInterp(MBODY, u) * z * MSY); }
    const [fx, fy] = merAt(G, a, z, 0.86), Lb = G.Lb;
    c.quadraticCurveTo(fx - Lb * 0.05, fy - z * 0.2 * MSY, fx - Lb * 0.16, fy - z * (0.4 + fl) * MSY);
    c.quadraticCurveTo(fx - Lb * 0.11, fy, fx - Lb * 0.16, fy + z * (0.4 - fl) * MSY);
    c.quadraticCurveTo(fx - Lb * 0.05, fy + z * 0.2 * MSY, fx, fy + z * 0.045 * MSY);
    for (let i = N; i >= 0; i--) { const u = i / N * 0.86, [x, y] = merAt(G, a, z, u); c.lineTo(x, y + wInterp(MBODY, u) * z * MSY); }
    c.closePath();
    c.fillStyle = 'rgb(5,20,28)'; c.fill();
    c.lineCap = 'round'; c.lineWidth = z * 0.06;
    for (let k = 0; k < 6; k++) {
      c.strokeStyle = k % 2 ? 'rgba(170,74,36,0.75)' : 'rgba(120,48,24,0.75)';
      const len = z * (0.75 + 0.16 * (k % 3));
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, x = G.hx - z * 0.05 - u * len, v = (k - 2.5) * z * 0.04 * (0.45 + u) + Math.sin(u * 5.2 - a * 4.6 + k * 1.3) * z * 0.08 * u;
        i ? c.lineTo(x, G.dy + v * MSY) : c.moveTo(x, G.dy + v * MSY);
      }
      c.stroke();
    }
    // the front of her fading first as she tips down into the deep
    if (G.dive > 0.01) {
      c.globalCompositeOperation = 'destination-out';
      const g = c.createLinearGradient(G.hx + z * 0.2, 0, G.hx - Lb * 0.7, 0);
      g.addColorStop(0, `rgba(0,0,0,${G.dive})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(G.hx - Lb * 1.2, G.dy - z, Lb * 1.5, z * 2);
      c.globalCompositeOperation = 'source-over';
    }
  }

  function merUnder(ctx, s, a, z, sc, P) {
    const G = merGlide(a, z), pulse = merPulse(a);
    // the glow she carries, swelling with her song; after she has dived, a light sinking where she went
    const after = a > MER.under ? a - MER.under : 0;
    const gx = G.vis > 0.01 ? lerp(G.hx - G.Lb * 0.45, P ? P.R.drift : 0, G.dive) : (P ? P.R.drift : z * 0.55);
    const ga = smooth(a / 0.9) * (1 - smooth((after - 0.4) / 2.6)) * (0.11 + 0.12 * pulse + (after > 0 ? 0.16 * Math.exp(-after * 2) : 0));
    if (ga > 0.003) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(gx, z * (0.22 + after * 0.09)); ctx.scale(1, 0.32);
      const r = lerp(G.Lb * 0.62, z * 0.9, smooth((a - 2.2) / 1.2)) * (1 - 0.25 * smooth(after / 3));
      glowDot(ctx, 0, 0, r, '80,230,200', ga);
      ctx.restore();
    }
    if (G.vis > 0.01) {
      // her light, soft along the length of her, swelling with each note
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const u = 0.05 + i * 0.17, [x, y] = merAt(G, a, z, u), al = G.vis * (1 - G.dive * (1 - u)) * (0.05 + 0.08 * pulse);
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.45); glowDot(ctx, 0, 0, z * (0.75 - u * 0.2), '90,235,205', al); ctx.restore();
      }
      ctx.restore();
      // the shape: drawn small, then halved and halved again, so it comes out as soft as something deep in the water
      const x0 = G.hx - G.Lb * 1.08 - z * 1.2, x1 = G.hx + z * 1.2, y0 = G.dy - z, y1 = G.dy + z;
      const q = sc * 0.5, sizes = [1, 2, 4].map(k => [Math.ceil((x1 - x0) * q / k), Math.ceil((y1 - y0) * q / k)]);
      const cvs = ['silA', 'silB', 'silC'].map((k, i) => merCanvas(k, sizes[i][0], sizes[i][1]));
      const c = cvs[0].getContext('2d');
      c.setTransform(q, 0, 0, q, -x0 * q, -y0 * q);
      merShape(c, G, a, z);
      for (let i = 1; i < 3; i++) cvs[i].getContext('2d').drawImage(cvs[i - 1], 0, 0, sizes[i - 1][0], sizes[i - 1][1], 0, 0, sizes[i][0], sizes[i][1]);
      // (fading out towards the surface rather than cut off by it)
      const sx = cvs[2].getContext('2d'), k4 = q / 4, fg = sx.createLinearGradient(0, -y0 * k4, 0, (z * 0.28 - y0) * k4);
      fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,1)');
      sx.globalCompositeOperation = 'destination-in'; sx.fillStyle = fg; sx.fillRect(0, 0, sizes[2][0], sizes[2][1]);
      ctx.save();
      ctx.beginPath(); ctx.rect(x0 - z, 0, x1 - x0 + z * 2, z * 3); ctx.clip();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.42 * G.vis * (0.92 + 0.08 * Math.sin(a * 2.3));
      ctx.drawImage(cvs[2], 0, 0, sizes[2][0], sizes[2][1], x0, y0, sizes[2][0] * 4 / q, sizes[2][1] * 4 / q);
      ctx.restore();
      // the lights along her tail, brightening with each note
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const u = 0.4 + i * 0.09, [x, y] = merAt(G, a, z, u);
        // (a wave of light running down her with each note)
        const al = G.vis * (1 - G.dive * 0.6) * (0.06 + 0.3 * pulse) * (0.5 + 0.5 * Math.sin(a * 5 - i * 1.1));
        glowDot(ctx, x, y, z * 0.2, '140,255,220', al);
      }
      ctx.restore();
    }
    // the water lifting in a faint wake over her head as she passes just under it
    const wk = smooth((a - 0.4) / 0.8) * (1 - smooth((a - 2.0) / 0.6));
    if (wk > 0.01) {
      ctx.save(); ctx.lineCap = 'round';
      const wg = ctx.createLinearGradient(G.hx + z * 0.05, 0, G.hx - z * 1.9, 0);
      wg.addColorStop(0, `rgba(232,240,255,${(0.26 * wk).toFixed(3)})`); wg.addColorStop(1, 'rgba(232,240,255,0)');
      ctx.strokeStyle = wg; ctx.lineWidth = Math.max(0.6, z * 0.018);
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(G.hx + z * 0.05, z * 0.01); ctx.quadraticCurveTo(G.hx - z * 0.8, sd * z * 0.07, G.hx - z * 1.9, sd * z * 0.2); ctx.stroke(); }
      ctx.translate(G.hx - z * 0.2, 0); ctx.scale(1, 0.14);
      glowDot(ctx, 0, 0, z * 0.5, '235,240,255', 0.2 * wk);
      ctx.restore();
    }
    // and swelling, glassy, where she arches to dive
    const sw = smooth((a - 2.05) / 0.45) * (1 - smooth((a - MER.breach - 0.1) / 0.5));
    if (sw > 0.01) { ctx.save(); ctx.translate(0, 0); ctx.scale(1, 0.13); glowDot(ctx, 0, 0, z * 0.7, '225,236,255', 0.22 * sw); ctx.restore(); }
  }

  // the tail, painted into its own canvas in her frame: whole device pixels, its bottom edge the waterline
  function merTail(s, P, a, z, sc) {
    const x0 = -3 * z, w = 6 * z, h = P.R.H + 1.5 * z, Wd = Math.ceil(w * sc), Hd = Math.ceil(h * sc);
    const cv = merCanvas('tail', Wd, Hd), c = cv.getContext('2d');
    c.setTransform(sc, 0, 0, sc, -x0 * sc, Hd);
    const pts = P.pts, rim = s.rim, lw = v => Math.max(0.5 / sc, v);
    const side = o => pts.map(p => [p.x + p.nx * p.w * o * rim, p.y + p.ny * p.w * o * rim]);
    const Lf = side(-1), Rt = side(1);
    const outline = [...P.lobes[0].lead, ...P.lobes[0].trail];
    const r = P.lobes[1];
    outline.push(...[...r.trail].reverse(), r.tip, ...[...r.lead].reverse());
    P.cut = merCut([Lf, Rt, outline]);
    const poly = (Q, close) => { c.beginPath(); c.moveTo(Q[0][0], Q[0][1]); for (const q of Q) c.lineTo(q[0], q[1]); if (close) c.closePath(); };
    // a band along the tail between two offsets from its spine (-1 the side away from the moon, 1 the side towards it)
    const band = (o1, o2, col) => { poly([...side(o1), ...side(o2).reverse()], true); c.fillStyle = col; c.fill(); };
    const wet = 1 - smooth((a - MER.hang) / 0.8) * 0.5;
    if (pts[0].y < 0) {
      // the tail, shaded round: deep sea-green, darkest away from the moon, a band of light and a sheen of
      // the sky's rose along the side towards it, its edge lit
      band(-1, 1, '#0d4a4c');
      band(-1, -0.3, 'rgba(3,20,28,0.55)');
      band(-0.25, 1, 'rgba(26,122,112,0.55)');
      band(0.12, 1, 'rgba(44,164,144,0.5)');
      band(0.42, 1, 'rgba(84,206,176,0.45)');
      band(0.3, 0.62, 'rgba(255,176,220,0.12)');
      band(0.7, 0.94, 'rgba(206,248,232,0.45)');
      poly([...Lf, ...[...Rt].reverse()], true);
      c.save(); c.clip();
      // rows of scales, a shimmer running through them
      c.lineWidth = lw(z * 0.011);
      for (let d = z * 0.12, j = 0; d < P.R.H + P.R.F; d += z * 0.085, j++) {
        const i = Math.min(pts.length - 2, Math.floor(d / pts[1].d)), k = d / pts[1].d - i, A = pts[i], B = pts[i + 1];
        const px = lerp(A.x, B.x, k), py = lerp(A.y, B.y, k), pw = lerp(A.w, B.w, k);
        if (py > pw) break;
        const ang = Math.atan2(-A.ty, -A.tx), al = 0.08 + 0.2 * Math.max(0, Math.sin(d / z * 7 - a * 5));
        for (const cc of (j % 2 ? [-0.5, 0.5] : [-1, 0, 1])) {
          // (brighter towards the moon)
          c.strokeStyle = `rgba(180,255,230,${(al * (0.7 + 0.5 * cc * rim)).toFixed(3)})`;
          const cx = px + A.nx * pw * cc * 0.6, cy = py + A.ny * pw * cc * 0.6;
          c.beginPath(); c.arc(cx, cy, Math.max(0.6 / sc, pw * 0.42), ang - 1.1, ang + 1.1); c.stroke();
        }
      }
      // water running down it
      const run = (off, dash, gap, speed, al, wd) => {
        c.setLineDash([z * dash, z * gap]); c.lineDashOffset = -a * z * speed;
        c.strokeStyle = `rgba(235,255,250,${(al * wet).toFixed(3)})`; c.lineWidth = lw(z * wd);
        poly(side(off)); c.stroke();
      };
      run(0.55, 0.18, 0.12, 1.6, 0.4, 0.022); run(0.15, 0.1, 0.22, 2.3, 0.22, 0.016);
      c.setLineDash([]);
      c.restore();
      c.strokeStyle = 'rgba(3,24,30,0.55)'; c.lineWidth = lw(z * 0.016); poly(Lf); c.stroke();
      c.strokeStyle = 'rgba(214,255,240,0.8)'; c.lineWidth = lw(z * 0.022); poly(Rt); c.stroke();
    }
    // the fluke: translucent, deep sea-green at the root, paling towards its edge, where the moon shines
    // through it gold
    poly(outline, true);
    const p0 = P.p0, gf = c.createRadialGradient(p0.x, p0.y, 0, p0.x, p0.y, z * 1.1);
    gf.addColorStop(0, 'rgba(12,86,84,0.97)'); gf.addColorStop(0.35, 'rgba(24,132,120,0.9)'); gf.addColorStop(0.66, 'rgba(58,184,160,0.72)');
    gf.addColorStop(0.88, 'rgba(140,224,200,0.52)'); gf.addColorStop(1, 'rgba(255,214,150,0.5)');
    c.fillStyle = gf; c.fill();
    c.save(); c.clip();
    // shaded across, like the tail
    const L0 = P.lobes[0].tip, L1 = P.lobes[1].tip, gs = c.createLinearGradient(rim > 0 ? L0[0] : L1[0], 0, rim > 0 ? L1[0] : L0[0], 0);
    gs.addColorStop(0, 'rgba(3,20,28,0.3)'); gs.addColorStop(0.5, 'rgba(3,20,28,0)'); gs.addColorStop(1, 'rgba(210,255,240,0.14)');
    c.fillStyle = gs; c.fillRect(x0, -h, w, h);
    // its rays fanning out from the root
    c.lineWidth = lw(z * 0.01);
    for (const l of P.lobes) for (let i = 1; i < 18; i += 2) {
      const q = l.trail[i], mx = lerp(p0.x, q[0], 0.5) + (l.tip[0] - p0.x) * 0.12, my = lerp(p0.y, q[1], 0.5) + (l.tip[1] - p0.y) * 0.12;
      c.strokeStyle = `rgba(200,255,235,${(0.14 + 0.1 * Math.sin(i * 1.7 + a * 2)).toFixed(3)})`;
      c.beginPath(); c.moveTo(p0.x, p0.y); c.quadraticCurveTo(mx, my, q[0], q[1]); c.stroke();
    }
    c.restore();
    // the trailing edge glowing gold against the moon, the leading edges darker
    for (const l of P.lobes) {
      c.strokeStyle = 'rgba(6,60,60,0.55)'; c.lineWidth = lw(z * 0.02); poly(l.lead); c.stroke();
      const tr = [l.tip, ...l.trail];
      c.strokeStyle = 'rgba(255,214,130,0.16)'; c.lineWidth = lw(z * 0.07); poly(tr); c.stroke();
      c.strokeStyle = 'rgba(255,224,150,0.8)'; c.lineWidth = lw(z * 0.016); poly(tr); c.stroke();
    }
    // water sheeting off it as it first comes up
    const pour = clamp(1 - (a - MER.breach) / 1.2, 0, 1);
    if (pour > 0.01) {
      c.lineCap = 'round';
      for (const l of P.lobes) for (let i = 3; i <= 10; i++) {
        const q = l.lead[i];
        if (q[1] >= 0) continue;
        c.strokeStyle = `rgba(230,250,255,${(0.3 * pour * (0.6 + 0.4 * Math.sin(i * 2.3 + a * 20))).toFixed(3)})`;
        c.lineWidth = lw(z * (0.012 + 0.008 * (i % 3)));
        c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] + Math.sin(i + a * 9) * z * 0.015, 0); c.stroke();
      }
    }
    // and clinging to her, bright, where she leaves the water
    c.globalCompositeOperation = 'source-atop';
    const gw = c.createLinearGradient(0, -z * 0.4, 0, 0);
    gw.addColorStop(0, 'rgba(225,250,255,0)'); gw.addColorStop(1, `rgba(225,250,255,${(0.42 * wet).toFixed(3)})`);
    c.fillStyle = gw; c.fillRect(x0, -z * 0.4, w, z * 0.4);
    c.globalCompositeOperation = 'source-over';
    return { cv, x0, Wd, Hd };
  }

  /* Her reflection: the tail canvas mirrored about the waterline a row at a time, each row nudged sideways
     by the swell, fading with depth (built in a canvas of its own, then laid on the water faintly). */
  function merMirror(T, a, z, sc, depth) {
    const Rd = Math.min(T.Hd, Math.ceil(depth * sc)), cv = merCanvas('mirror', T.Wd, Rd), c = cv.getContext('2d');
    for (let y = 0; y < Rd; y += 2) {
      const ya = y / sc, off = Math.round(Math.sin(ya / z * 5.5 - a * 3.2) * z * 0.045 * Math.min(1, ya / z + 0.25) * sc);
      const hh = Math.min(2, Rd - y);
      c.drawImage(T.cv, 0, T.Hd - y - hh, T.Wd, hh, off, y, T.Wd, hh);
    }
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, Rd);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, T.Wd, Rd);
    c.globalCompositeOperation = 'source-over';
    return { cv, Rd };
  }

  function merDraw(ctx, s) {
    const a = s.age, z = s.z, m = ctx.getTransform(), sc = Math.max(1, Math.hypot(m.a, m.b));
    const P = s.P;
    ctx.save();
    ctx.translate(s.x, s.wy); ctx.scale(s.dir, 1);
    merUnder(ctx, s, a, z, sc, P);
    // rings of light spreading where she went down, and bubbles breaking the surface
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const r of s.lr) {
      const k = (a - r.at) / 2.4;
      if (k <= 0 || k >= 1) continue;
      const rx = z * (0.3 + 2.6 * Math.sqrt(k)), al = 0.26 * Math.pow(1 - k, 1.6) * (r === s.lr[0] ? 1 : 0.6);
      // (a little uneven, as light on moving water is)
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) { const th = i / 48 * TAU, rr = rx * (1 + 0.035 * Math.sin(th * 3 + a * 1.5) + 0.02 * Math.sin(th * 7 - a)); ctx.lineTo(z * 0.55 + Math.cos(th) * rr, Math.sin(th) * rr * 0.2); }
      ctx.strokeStyle = `rgba(110,250,215,${(al * 0.3).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, z * 0.16 * (1 - k * 0.5)); ctx.stroke();
      ctx.strokeStyle = `rgba(170,255,230,${(al * 0.8).toFixed(3)})`; ctx.lineWidth = Math.max(0.7, z * 0.025); ctx.stroke();
    }
    ctx.restore();
    for (const b of s.bub) {
      const k = (a - b.at) / 0.5;
      if (k > -0.8 && k < 0) glowDot(ctx, b.x, b.y + z * 0.3 * -k, z * 0.06, '200,255,240', 0.3 * (1 + k / 0.8));
      if (k >= 0 && k < 1) {
        const rx = z * (0.03 + 0.12 * k);
        ctx.strokeStyle = `rgba(230,250,255,${(0.55 * (1 - k)).toFixed(3)})`; ctx.lineWidth = Math.max(0.6, z * 0.014);
        ctx.beginPath(); ctx.ellipse(b.x, b.y, rx, rx * 0.32, 0, 0, TAU); ctx.stroke();
        if (k < 0.25) glowDot(ctx, b.x, b.y - z * 0.02, z * 0.08, '240,255,250', 0.6 * (1 - k * 4));
      }
    }
    if (P) {
      const T = merTail(s, P, a, z, sc);
      // a soft light behind the fluke, and the sea glowing round her where she leaves it
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glowDot(ctx, P.p0.x, P.p0.y - z * 0.25, z * 1.3, '160,255,225', 0.1);
      ctx.restore();
      // her reflection in the water below, then the tail itself
      const M = merMirror(T, a, z, sc, P.R.H + z * 1.2);
      ctx.save(); ctx.globalAlpha = 0.36;
      ctx.drawImage(M.cv, 0, 0, T.Wd, M.Rd, T.x0, 0, T.Wd / sc, M.Rd / sc * 0.9);
      ctx.restore();
      ctx.drawImage(T.cv, 0, 0, T.Wd, T.Hd, T.x0, -T.Hd / sc, T.Wd / sc, T.Hd / sc);
      // white water where she cuts the surface
      if (P.cut) {
        const [xa, xb] = P.cut, fa = 0.3 + 0.45 * Math.min(1, Math.abs(P.v) / (z * 2));
        for (let j = 0; j < 7; j++) {
          const u = j / 6, x = lerp(xa - z * 0.07, xb + z * 0.07, u) + Math.sin(a * 7 + j * 2.1) * z * 0.012, r = z * (0.035 + 0.014 * Math.sin(a * 6 + j * 1.3));
          ctx.fillStyle = `rgba(236,250,255,${(fa * (0.6 + 0.4 * Math.sin(a * 9 + j))).toFixed(3)})`;
          ctx.beginPath(); ctx.ellipse(x, -r * 0.1, r, r * 0.32, 0, 0, TAU); ctx.fill();
        }
      }
      // the moon catching the tip of the fluke as it hangs
      const gk = (a - MER.top - 0.3) / 0.6;
      if (gk > 0 && gk < 1) {
        const l = P.lobes[s.rim > 0 ? 1 : 0], al = Math.sin(gk * Math.PI);
        sparkle(ctx, l.tip[0], l.tip[1], z * 0.32 * al, al);
      }
    }
    // drips, and the rings they leave
    ctx.fillStyle = 'rgba(225,248,255,0.85)';
    for (const d of s.drops) { const r = Math.max(0.7, z * 0.02 * d.r); ctx.beginPath(); ctx.ellipse(d.x, d.y, r, r * (1 + d.vy / (z * 6)), 0, 0, TAU); ctx.fill(); }
    for (const r of s.rings) {
      const k = (a - r.at) / 0.7, rx = z * (0.02 + 0.1 * k);
      ctx.strokeStyle = `rgba(225,245,255,${(0.4 * (1 - k)).toFixed(3)})`; ctx.lineWidth = Math.max(0.5, z * 0.01);
      ctx.beginPath(); ctx.ellipse(r.x, 0, rx, rx * 0.3, 0, 0, TAU); ctx.stroke();
    }
    // motes of sea-light
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const mo of s.motes) {
      const k = mo.age / mo.life, al = Math.sin(k * Math.PI) * (0.55 + 0.45 * Math.sin(mo.age * 7 + mo.ph)) * (mo.up ? 0.85 : 0.5);
      glowDot(ctx, mo.x, mo.y, z * (mo.up ? 0.15 : 0.11) * mo.r, '140,255,220', al * 0.6);
      ctx.fillStyle = `rgba(225,255,245,${(al * 0.9).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(mo.x, mo.y, Math.max(0.5, z * 0.013 * mo.r), 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }
  // a four-pointed glint
  function sparkle(ctx, x, y, r, a) {
    if (r <= 0.2) return;
    glowDot(ctx, x, y, r * 1.4, '255,236,190', 0.45 * a);
    const w = r * 0.09;
    ctx.fillStyle = `rgba(255,248,225,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w, y + w); ctx.lineTo(x, y + r * 0.75); ctx.lineTo(x - w, y + w);
    ctx.lineTo(x - r, y); ctx.lineTo(x - w, y - w); ctx.lineTo(x, y - r * 0.75); ctx.lineTo(x + w, y - w);
    ctx.closePath(); ctx.fill();
  }

  /* ---------- event definitions ---------- */
  /* ---------- Emberfern Caldera's great beasts ---------- */
  const rgbMix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;

  /* The Megalodon's fin and tail: where they are, how far out of the water. */
  function megaPose(s) {
    const a = s.age, D = s.dur;
    const r = smooth((a - 0.3) / 1.6) * (1 - smooth((a - (D - 2.8)) / 1.9));
    const rt = smooth((a - 1.3) / 1.4) * (1 - smooth((a - (D - 3.4)) / 1.6));
    // a steady cruise, gathering way as it rises
    const u = a / D, x = s.x0 + s.dir * s.run * (u - 0.08 * Math.sin(u * Math.PI));
    const sw = Math.sin(a * TAU / 2.8);
    return { r, rt, x, sw, tx: x - s.dir * s.len * 0.82 + s.dir * sw * s.len * 0.025 };
  }
  function megaFinPath(ctx, h, w, tail) {
    ctx.beginPath();
    if (!tail) {
      ctx.moveTo(w * 0.55, 1);
      ctx.bezierCurveTo(w * 0.45, -h * 0.5, w * 0.15, -h * 0.92, -w * 0.24, -h);
      ctx.quadraticCurveTo(-w * 0.18, -h * 0.5, -w * 0.5, 1);
    } else {
      // the top lobe of the tail: a tall sickle raked far back
      ctx.moveTo(w * 0.4, 1);
      ctx.bezierCurveTo(w * 0.2, -h * 0.5, -w * 0.3, -h * 0.85, -w * 0.95, -h);
      ctx.quadraticCurveTo(-w * 0.35, -h * 0.55, -w * 0.2, 1);
    }
    ctx.closePath();
  }
  function megaFin(ctx, x, wy, h, w, dir, rim, tail, t) {
    if (h < 0.6) return;
    ctx.save(); ctx.translate(x, wy); ctx.scale(dir, 1);
    // its reflection, dark against the bright water
    ctx.save(); ctx.scale(1, -0.7); ctx.globalAlpha = 0.3; megaFinPath(ctx, h, w, tail); ctx.fillStyle = '#0c1416'; ctx.fill(); ctx.restore();
    megaFinPath(ctx, h, w, tail);
    const g = ctx.createLinearGradient(w * 0.5, 0, -w * 0.4, -h);
    g.addColorStop(0, '#404a4b'); g.addColorStop(0.5, '#283032'); g.addColorStop(1, '#171d1f');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // the low sun along one edge
    ctx.strokeStyle = 'rgba(255,170,110,0.62)'; ctx.lineWidth = Math.max(1, w * 0.08);
    ctx.beginPath();
    if (!tail && rim > 0) { ctx.moveTo(w * 0.55, 1); ctx.bezierCurveTo(w * 0.45, -h * 0.5, w * 0.15, -h * 0.92, -w * 0.24, -h); }
    else if (!tail) { ctx.moveTo(-w * 0.24, -h); ctx.quadraticCurveTo(-w * 0.18, -h * 0.5, -w * 0.5, 1); }
    else { ctx.moveTo(w * 0.4, 1); ctx.bezierCurveTo(w * 0.2, -h * 0.5, -w * 0.3, -h * 0.85, -w * 0.95, -h); }
    ctx.stroke();
    // water running off it, and an old pale scar
    ctx.fillStyle = 'rgba(200,225,230,0.16)';
    ctx.beginPath(); ctx.ellipse(w * 0.12, -h * 0.4, w * 0.08, h * 0.35, -0.35, 0, TAU); ctx.fill();
    if (!tail) {
      ctx.strokeStyle = 'rgba(190,200,196,0.35)'; ctx.lineWidth = Math.max(0.7, w * 0.025);
      ctx.beginPath(); ctx.moveTo(-w * 0.05, -h * 0.62); ctx.lineTo(w * 0.16, -h * 0.5); ctx.stroke();
    }
    ctx.restore();
    // where it cuts the water: a lip of white, and the bow wave curling off its front
    ctx.fillStyle = 'rgba(245,250,248,0.78)';
    ctx.beginPath(); ctx.ellipse(w * 0.02, 0.5, w * 0.6, Math.max(1, w * 0.07), 0, 0, TAU); ctx.fill();
    if (!tail) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, w * 0.05); ctx.lineCap = 'round';
      for (const sy of [-1, 1]) {
        const k = 0.5 + 0.5 * Math.sin(t * 9 + sy);
        ctx.beginPath(); ctx.moveTo(w * 0.56, 0.5); ctx.quadraticCurveTo(w * 0.8, sy * w * 0.04 - w * 0.03 * k, w * (0.95 + 0.08 * k), sy * w * 0.1); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function drawMegafin(ctx, s, t) {
    const M = megaPose(s), { len, wy, dir, flat } = s;
    if (M.r < 0.002 && M.rt < 0.002) return;
    const fw = len * 0.16, show = Math.max(M.r, M.rt);
    ctx.save();
    // the long shadow of the body under the water, from its snout to its tail
    const bx = M.x - dir * len * 0.3, bl = len * 0.72, bh = Math.max(3, len * 0.14 * flat * 1.6);
    ctx.save(); ctx.translate(bx, wy + bh * 0.55); ctx.scale(bl, bh);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1), sa = 0.32 * show;
    g.addColorStop(0, `rgba(4,18,20,${sa})`); g.addColorStop(0.6, `rgba(4,18,20,${sa * 0.5})`); g.addColorStop(1, 'rgba(4,18,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
    // the wake: two arms opening out behind the fin, little crests along them, and churned water in its track
    const trav = Math.abs(M.x - s.x0), A = Math.min(trav + len * 0.25, len * 1.8) * Math.max(M.r, 0.4 * M.rt);
    if (A > 3) {
      ctx.lineCap = 'round';
      const ox = M.x + dir * fw * 0.5;
      for (const side of [1, -1]) {
        const ex = ox - dir * A, ey = wy + side * A * 0.36 * flat * (side < 0 ? 0.65 : 1);
        const gl = ctx.createLinearGradient(ox, wy, ex, ey);
        gl.addColorStop(0, `rgba(255,238,220,${0.6 * show})`); gl.addColorStop(1, 'rgba(255,238,220,0)');
        ctx.strokeStyle = gl; ctx.lineWidth = Math.max(1, len * 0.012);
        ctx.beginPath(); ctx.moveTo(ox, wy + side * 0.5);
        for (let i = 1; i <= 12; i++) { const k = i / 12; ctx.lineTo(lerp(ox, ex, k), lerp(wy, ey, k) + Math.sin(k * 9 - t * 4 + side) * len * 0.006 * k); }
        ctx.stroke();
        ctx.lineWidth = Math.max(0.8, len * 0.007);
        for (let k = 0.18; k < 0.95; k += 0.16) {
          const cx = lerp(ox, ex, k), cy = lerp(wy, ey, k), l = len * 0.05 * (1 - k * 0.5);
          ctx.globalAlpha = 0.55 * (1 - k);
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - dir * l * 0.5, cy - side * l * flat * 0.9); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const gt = ctx.createLinearGradient(ox, 0, ox - dir * A * 0.85, 0);
      gt.addColorStop(0, `rgba(235,246,240,${0.32 * show})`); gt.addColorStop(1, 'rgba(235,246,240,0)');
      ctx.fillStyle = gt;
      ctx.beginPath(); ctx.ellipse(ox - dir * A * 0.42, wy + 1, A * 0.44, Math.max(1.2, len * 0.03 * flat), 0, 0, TAU); ctx.fill();
    }
    // the tail's tip far behind, sweeping side to side, then the great fin itself
    const swing = Math.abs(Math.cos(s.age * TAU / 2.8));
    megaFin(ctx, M.tx, wy, len * 0.12 * M.rt * (0.88 + 0.12 * swing), fw * (0.45 + 0.4 * swing), dir, s.rim, true, t);
    megaFin(ctx, M.x, wy, len * 0.17 * M.r, fw, dir, s.rim, false, t);
    ctx.restore();
  }

  /* The plesiosaur: its neck as a curve from where it leaves the water to the head, rising, swaying,
     looking back and round again, and arching forward to slide under head first. */
  function plesioPose(s) {
    const a = s.age, D = s.dur, n = s.n, d = s.dir;
    const up = smooth((a - 0.5) / 2.3), down = smooth((a - (D - 3)) / 2.4), dip = smooth((a - (D - 3.6)) / 1.3);
    const sway = Math.sin(a * 0.9) * n * 0.04, nod = Math.sin(a * 1.7) * n * 0.015;
    const turn = smooth((a - 4.3) / 0.7) - smooth((a - 6.5) / 0.7);
    const drop = (1 - up) * n * 1.15 + down * n * 1.25, fwd = down * n * 0.4;
    const bx = s.x + d * fwd, by = s.wy + drop;
    // (a swan's curve: leaning back a little from the water, then up and over to the head)
    const p0 = [bx, by + n * 0.14], p1 = [bx - d * n * 0.1, by - n * 0.5];
    const p2 = [bx + d * (n * 0.22 + sway + dip * n * 0.15), by - n * 1.08 + dip * n * 0.45];
    const p3 = [bx + d * (n * 0.4 + sway + dip * n * 0.3), by - n * 0.96 + nod + dip * n * 0.78];
    return { p0, p1, p2, p3, hx: p3[0], hy: p3[1], hd: Math.cos(turn * Math.PI), up, down, dip, drop, bx };
  }
  function drawPlesio(ctx, s, t) {
    const P = plesioPose(s), { n, wy, dir } = s;
    if (P.up < 0.002 || P.down > 0.998) return;
    const body = rgbMix([38, 46, 42], [190, 124, 102], s.haze), lit = `rgba(255,176,124,${0.55 * (1 - s.haze)})`;
    // the neck's outline: two edges either side of the curve, thick at the shoulders, slender at the head
    const N = 18, front = [], back = [];
    for (let i = 0; i <= N; i++) {
      const k = i / N, m = 1 - k;
      const x = m * m * m * P.p0[0] + 3 * m * m * k * P.p1[0] + 3 * m * k * k * P.p2[0] + k * k * k * P.p3[0];
      const y = m * m * m * P.p0[1] + 3 * m * m * k * P.p1[1] + 3 * m * k * k * P.p2[1] + k * k * k * P.p3[1];
      const dx = 3 * m * m * (P.p1[0] - P.p0[0]) + 6 * m * k * (P.p2[0] - P.p1[0]) + 3 * k * k * (P.p3[0] - P.p2[0]);
      const dy = 3 * m * m * (P.p1[1] - P.p0[1]) + 6 * m * k * (P.p2[1] - P.p1[1]) + 3 * k * k * (P.p3[1] - P.p2[1]);
      const l = Math.hypot(dx, dy) || 1, th = n * (0.1 - 0.065 * Math.sqrt(k));
      // (the side it faces, and the side behind it)
      const nx = dir * (-dy / l) * th, ny = dir * (dx / l) * th;
      front.push([x + nx, y + ny]); back.push([x - nx, y - ny]);
    }
    const neck = () => { ctx.beginPath(); front.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); for (let i = N; i >= 0; i--) ctx.lineTo(back[i][0], back[i][1]); ctx.closePath(); };
    const hump = () => { ctx.beginPath(); ctx.ellipse(P.bx - dir * n * 0.36, wy + n * 0.03 + P.drop * 0.85, n * 0.34, n * 0.12, 0, 0, TAU); };
    const head = () => {
      ctx.save(); ctx.translate(P.hx, P.hy);
      ctx.scale(dir * Math.sign(P.hd || 1) * Math.max(0.3, Math.abs(P.hd)) * 1.35, 1.35); ctx.rotate(0.22 + P.dip * 0.7);
      ctx.beginPath(); ctx.ellipse(n * 0.03, 0, n * 0.07, n * 0.045, 0, 0, TAU);
      ctx.moveTo(n * 0.06, -n * 0.034); ctx.quadraticCurveTo(n * 0.14, -n * 0.022, n * 0.17, -n * 0.002); ctx.quadraticCurveTo(n * 0.13, n * 0.026, n * 0.05, n * 0.036); ctx.closePath();
      ctx.restore();
    };
    ctx.save();
    // its reflection in the water below
    ctx.save(); ctx.beginPath(); ctx.rect(-1e4, wy, 2e4, 1e4); ctx.clip();
    ctx.translate(0, 2 * wy); ctx.scale(1, -1); ctx.globalAlpha = 0.24; ctx.fillStyle = '#10181a';
    hump(); ctx.fill(); neck(); ctx.fill(); head(); ctx.fill();
    ctx.restore();
    // above the water: the hump of the back, the neck, the head
    ctx.beginPath(); ctx.rect(-1e4, -1e4, 2e4, wy + 1e4); ctx.clip();
    ctx.fillStyle = body;
    hump(); ctx.fill();
    neck(); ctx.fill();
    head(); ctx.fill();
    // the low sun along its sunward side
    ctx.strokeStyle = lit; ctx.lineWidth = Math.max(1, n * 0.012); ctx.lineJoin = 'round';
    const edge = s.rim > 0 ? front : back;
    ctx.beginPath(); edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    // a glint of an eye, while it faces sideways
    if (Math.abs(P.hd) > 0.5) {
      const ex = P.hx + dir * Math.sign(P.hd) * n * 0.06, ey = P.hy - n * 0.006;
      ctx.fillStyle = `rgba(255,214,150,${0.8 * (1 - s.haze)})`; ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.8, n * 0.008), 0, TAU); ctx.fill();
    }
    ctx.restore();
    // rings of foam where neck and back cut the water
    ctx.save();
    ctx.strokeStyle = 'rgba(255,240,226,0.5)'; ctx.lineWidth = Math.max(0.8, n * 0.008);
    const vis = P.up * (1 - P.down);
    for (const [cx, rx] of [[P.bx + dir * n * 0.01, n * 0.12], [P.bx - dir * n * 0.36, n * 0.36]]) {
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.5 + i * 0.5) % 1;
        ctx.globalAlpha = vis * (1 - k);
        ctx.beginPath(); ctx.ellipse(cx, wy + 0.5, rx * (1 + k * 0.6), Math.max(1, rx * 0.12 * (1 + k * 0.6)), 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const m of s.puffs) glowDot(ctx, m.x, m.y, m.r * 2.4, '240,226,218', 0.4 * (1 - m.age / 2.6));
    ctx.restore();
  }

  /* The pterosaur fishing: down out of the sky, a skim over the water, and away again. */
  const PT = { dive: 2.5, dip: 2.66, skim: 2.95 };
  function pteroAt(s, a) {
    const { p, z, dir, A, C } = s;
    const E1 = { x: p.x - dir * z * 0.62, y: p.y - z * 0.3 }, E2 = { x: p.x + dir * z * 0.5, y: p.y - z * 0.33 };
    const q = (P0, P1, P2, k) => ({ x: (1 - k) * (1 - k) * P0.x + 2 * (1 - k) * k * P1.x + k * k * P2.x, y: (1 - k) * (1 - k) * P0.y + 2 * (1 - k) * k * P1.y + k * k * P2.y });
    if (a < PT.dive) return q(A, { x: E1.x - dir * z * 2.2, y: E1.y + z * 0.1 }, E1, Math.pow(clamp(a / PT.dive, 0, 1), 1.3));
    if (a < PT.skim) { const k = (a - PT.dive) / (PT.skim - PT.dive); return { x: lerp(E1.x, E2.x, k), y: lerp(E1.y, E2.y, k) + Math.sin(k * Math.PI) * z * 0.05 }; }
    return q(E2, { x: E2.x + dir * z * 2.6, y: E2.y - z * 0.05 }, C, Math.pow(clamp((a - PT.skim) / (s.dur - PT.skim), 0, 1), 0.9));
  }
  function pteroPose(s) {
    const a = s.age, P = pteroAt(s, a), Q = pteroAt(s, a + 0.03);
    const ang = clamp(Math.atan2(Q.y - P.y, (Q.x - P.x) * s.dir), -0.75, 0.75);
    let flap, sweep;
    if (a < PT.dive - 0.55) { const k = a / PT.dive; flap = 0.22 + Math.sin(a * 2) * 0.04; sweep = -0.1 - 0.3 * k; }
    else if (a < PT.skim) { const k = smooth((a - (PT.dive - 0.55)) / 0.5); flap = lerp(0.2, 0.95, k) - smooth((a - PT.dip) / 0.25) * 0.4; sweep = lerp(-0.38, 0.12, k); }
    else { const k = a - PT.skim, amp = lerp(1, 0.55, clamp(k / 2.5, 0, 1)); flap = 0.55 * Math.cos(k * TAU * 1.8) * amp + 0.1; sweep = 0.05; }
    const dip = Math.max(0, 1 - Math.abs(a - PT.dip) / 0.28);
    // the beak tip: where the catch is taken from the water
    const bx = P.x + s.dir * s.z * 0.45 * Math.cos(ang);
    return { x: P.x, y: P.y, ang, flap, sweep, dip, bx };
  }
  function pteroShape(ctx, z, D, caught, t, dark) {
    const wing = sy => {
      // (seen from a little below and to the side: the far wing above the body, the near one spread below it)
      const k = sy < 0 ? 1 : 0.7, tipY = -D.flap * z * 0.75 * k + sy * z * 0.3;
      const sh = { x: z * 0.06, y: sy * z * 0.012 }, wr = { x: z * 0.02 + D.sweep * z * 0.5, y: tipY * 0.55 }, tp = { x: -z * 0.36 + D.sweep * z, y: tipY }, hip = { x: -z * 0.2, y: sy * z * 0.03 };
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y);
      ctx.quadraticCurveTo((sh.x + wr.x) / 2 + z * 0.06, (sh.y + wr.y) / 2, wr.x, wr.y);
      ctx.quadraticCurveTo((wr.x + tp.x) / 2 + z * 0.01, (wr.y + tp.y) / 2, tp.x, tp.y);
      ctx.quadraticCurveTo(lerp(tp.x, hip.x, 0.5) + z * 0.04, lerp(tp.y, hip.y, 0.5), hip.x, hip.y);
      ctx.closePath();
      if (dark) { ctx.fill(); return; }
      const g = ctx.createLinearGradient(sh.x, sh.y, tp.x, tp.y);
      g.addColorStop(0, sy < 0 ? '#2a1a1c' : '#352224'); g.addColorStop(1, sy < 0 ? '#5a3430' : '#86493a');
      ctx.fillStyle = g; ctx.fill();
      // the sun shining through the membrane near its edge, and the long finger bone along the front
      ctx.strokeStyle = 'rgba(255,160,110,0.45)'; ctx.lineWidth = Math.max(1, z * 0.012);
      ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.quadraticCurveTo(lerp(tp.x, hip.x, 0.5) + z * 0.07, lerp(tp.y, hip.y, 0.5), hip.x, hip.y); ctx.stroke();
      ctx.strokeStyle = '#1a1214'; ctx.lineWidth = Math.max(1.2, z * 0.022); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.quadraticCurveTo((sh.x + wr.x) / 2 + z * 0.06, (sh.y + wr.y) / 2, wr.x, wr.y); ctx.quadraticCurveTo((wr.x + tp.x) / 2 + z * 0.01, (wr.y + tp.y) / 2, tp.x, tp.y); ctx.stroke();
    };
    const fill = c => { if (!dark) ctx.fillStyle = c; };
    wing(-1);
    // legs trailing (let down over the water), a short tail
    if (!dark) { ctx.strokeStyle = '#1e1618'; ctx.lineCap = 'round'; }
    ctx.lineWidth = Math.max(1, z * 0.014);
    const leg = D.dip > 0 || D.flap > 0.6 ? 0.05 : 0.02;
    for (const o of [0, 0.015]) { ctx.beginPath(); ctx.moveTo(-z * 0.1, z * 0.03); ctx.lineTo(-z * (0.24 + o), z * (leg + 0.03 + o)); ctx.stroke(); }
    // the body and neck
    fill('#2b1f21');
    ctx.beginPath(); ctx.ellipse(-z * 0.01, 0, z * 0.13, z * 0.05, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(z * 0.08, -z * 0.03); ctx.quadraticCurveTo(z * 0.17, -z * 0.06, z * 0.21, -z * 0.04); ctx.lineTo(z * 0.2, -z * 0.015); ctx.quadraticCurveTo(z * 0.15, -z * 0.01, z * 0.08, z * 0.02); ctx.fill();
    // the head: a long beak, dipping to take the fish, and a crest swept back
    ctx.save(); ctx.translate(z * 0.2, -z * 0.03); ctx.rotate(D.dip * 0.55);
    fill('#7d3527');
    ctx.beginPath(); ctx.moveTo(z * 0.0, -z * 0.02); ctx.lineTo(-z * 0.17, -z * 0.12); ctx.quadraticCurveTo(-z * 0.08, -z * 0.04, -z * 0.02, z * 0.005); ctx.fill();
    fill('#2f2224');
    ctx.beginPath(); ctx.ellipse(0, 0, z * 0.04, z * 0.024, 0, 0, TAU); ctx.fill();
    fill('#3d2c28');
    ctx.beginPath(); ctx.moveTo(z * 0.02, -z * 0.02); ctx.lineTo(z * 0.27, z * 0.01); ctx.lineTo(z * 0.02, z * 0.014); ctx.closePath(); ctx.fill();
    if (!dark) {
      ctx.strokeStyle = 'rgba(255,170,120,0.5)'; ctx.lineWidth = Math.max(0.8, z * 0.006);
      ctx.beginPath(); ctx.moveTo(z * 0.0, -z * 0.022); ctx.lineTo(-z * 0.17, -z * 0.12); ctx.stroke();
      ctx.fillStyle = '#ffcf8a'; ctx.beginPath(); ctx.arc(z * 0.012, -z * 0.006, Math.max(0.9, z * 0.007), 0, TAU); ctx.fill();
    }
    // the catch, flicking in the beak
    if (caught) {
      ctx.save(); ctx.translate(z * 0.2, z * 0.02); ctx.rotate(1.25 + Math.sin(t * 16) * 0.35);
      fill('#c9d6d8');
      ctx.beginPath(); ctx.ellipse(z * 0.04, 0, z * 0.05, z * 0.014, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(z * 0.085, 0); ctx.lineTo(z * 0.115, -z * 0.016); ctx.lineTo(z * 0.115, z * 0.016); ctx.fill();
      if (!dark) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(z * 0.04, -z * 0.005, z * 0.03, z * 0.004, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
    wing(1);
  }
  function drawPterodive(ctx, L, s, t) {
    const D = pteroPose(s), z = s.z, caught = s.age > PT.dip;
    ctx.save();
    // its reflection, while it is low over the water
    const hgt = s.p.y - D.y, near = 1 - clamp(hgt / (z * 1.4), 0, 1);
    if (near > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(-1e4, s.p.y, 2e4, 1e4); ctx.clip();
      ctx.globalAlpha = 0.3 * near; ctx.fillStyle = ctx.strokeStyle = '#140c0e';
      ctx.translate(D.x, 2 * s.p.y - D.y); ctx.scale(s.dir, -1); ctx.rotate(D.ang);
      pteroShape(ctx, z, D, caught, t, true);
      ctx.restore();
    }
    ctx.translate(D.x, D.y); ctx.scale(s.dir, 1); ctx.rotate(D.ang);
    pteroShape(ctx, z, D, caught, t, false);
    ctx.restore();
    ctx.fillStyle = 'rgba(225,240,245,0.85)';
    for (const d of s.drops) { ctx.beginPath(); ctx.arc(d.x, d.y, Math.max(1, z * 0.008), 0, TAU); ctx.fill(); }
  }

  const DEF = {
    fishjump: {
      layer: 'water',
      start(L) {
        const p = waterSpot(L, 0.08, 0.55), kk = persp(L, p.y), z = L.m * 0.075 * kk;
        const T = rand(0.55, 0.7);
        return { x: p.x, wy: p.y, dir: Math.random() < 0.5 ? -1 : 1, z, D: z * rand(1.6, 2.4), H: z * rand(1.1, 1.7), T, kk, k0: 0.35, dur: 0.35 + T * 1.3 + 1.4, spray: [], foam: [] };
      },
      tick(s) { leapTick(s, 'fish'); },
      draw(ctx, L, s) { drawLeaper(ctx, s, 'fish'); },
    },

    frog: {
      layer: 'water',
      start(L) {
        const bob = api.bob();
        const pads = api.pads().filter(p => waterDepth(L, p.y) > 0.12 && p.x > L.w * 0.08 && p.x < L.w * 0.92 && (!bob || Math.abs(p.x - bob.x) > L.w * 0.12) && rodDist(L, p.x, p.y) > L.m * 0.12);
        if (!pads.length) return null;
        const pad = pads[Math.floor(Math.random() * pads.length)];
        const dir = pad.x < L.w * 0.5 ? 1 : -1, sit = rand(3.4, 5.4);
        return {
          pad, dir, sit, size: Math.max(13, pad.r * 1.3), dur: 0.75 + sit + 0.75,
          from: { x: pad.x - dir * pad.r * 2.6, y: pad.y + pad.r * 0.2 }, to: { x: pad.x + dir * pad.r * 2.8, y: pad.y + pad.r * 0.25 },
        };
      },
      tick(s) {
        if (!s.a) { s.a = 1; api.splash(s.from, 0.35); }
        if (s.age > 0.75 && !s.b) { s.b = 1; api.ripple(s.pad.x, s.pad.y, 1, 0.45); }
        if (s.age > 1.4 && !s.c) { s.c = 1; api.play('croak'); }
        if (s.age > 0.75 + s.sit * 0.7 && !s.d) { s.d = 1; api.play('croak'); }
        if (s.age > s.dur - 0.08 && !s.e) { s.e = 1; api.splash(s.to, 0.45); api.play('plop', 0.75); }
      },
      draw(ctx, L, s, t) {
        const h1 = 0.75, h2 = 0.75 + s.sit;
        let x, y, pose = 'sit', puff = 0, alpha = 1, tilt = 0;
        if (s.age < h1) {
          const k = ease(s.age / h1);
          x = lerp(s.from.x, s.pad.x, k); y = lerp(s.from.y, s.pad.y, k) - Math.sin(k * Math.PI) * s.size * 1.6;
          pose = 'jump'; alpha = Math.min(1, s.age / 0.15); tilt = (0.5 - k) * 0.8;
        } else if (s.age < h2) {
          x = s.pad.x; y = s.pad.y - s.size * 0.05;
          const c1 = s.age - 1.4, c2 = s.age - (0.75 + s.sit * 0.7);
          for (const c of [c1, c2]) if (c > 0 && c < 0.9) puff = Math.max(puff, Math.sin((c / 0.9) * Math.PI));
        } else {
          const k = ease(clamp((s.age - h2) / 0.75, 0, 1));
          x = lerp(s.pad.x, s.to.x, k); y = lerp(s.pad.y, s.to.y, k) - Math.sin(k * Math.PI) * s.size * 1.6;
          pose = 'jump'; alpha = k > 0.85 ? (1 - k) / 0.15 : 1; tilt = (0.5 - k) * 0.8;
        }
        const blink = (t % 3.1) < 0.12 ? 0.15 : 1;
        ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(s.dir, 1); ctx.rotate(-tilt);
        frog(ctx, s.size, pose, puff, blink);
        ctx.restore();
      },
    },

    dragonfly: {
      layer: 'front',
      start(L) {
        const fromLeft = Math.random() < 0.5, pts = [];
        const y0 = L.horizon + (L.h - L.horizon) * rand(0.12, 0.4);
        const n = 5;
        for (let i = 0; i <= n; i++) {
          const fx = i / n;
          pts.push({ x: (fromLeft ? fx : 1 - fx) * (L.w + 80) - 40, y: y0 + rand(-1, 1) * L.h * 0.06 });
        }
        return { pts, n, size: L.m * 0.028, dur: n * 0.95 };
      },
      tick(s) { if (!s.a) { s.a = 1; api.play('buzz', s.dur); } },
      draw(ctx, L, s, t) {
        const segT = s.age / 0.95, i = Math.min(s.n - 1, Math.floor(segT)), f = segT - i;
        const travel = clamp(f / 0.45, 0, 1), k = ease(travel);
        const a = s.pts[i], b = s.pts[i + 1];
        const x = lerp(a.x, b.x, k) + (travel >= 1 ? Math.sin(t * 9) * 1.5 : 0), y = lerp(a.y, b.y, k) + (travel >= 1 ? Math.cos(t * 7) * 1.5 : 0);
        const ang = Math.atan2(b.y - a.y, b.x - a.x), z = s.size;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        const flick = 0.35 + 0.25 * Math.sin(t * 60);
        for (const [ox, sy] of [[z * 0.15, -1], [z * 0.15, 1], [-z * 0.1, -1], [-z * 0.1, 1]]) {
          ctx.fillStyle = `rgba(210,240,255,${flick})`;
          ctx.beginPath(); ctx.ellipse(ox, sy * z * 0.45, z * 0.16, z * 0.48, sy * 0.25, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#2b8aa8'; ctx.lineWidth = Math.max(1.5, z * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-z * 0.9, 0); ctx.lineTo(z * 0.25, 0); ctx.stroke();
        ctx.fillStyle = '#1f6f8a'; ctx.beginPath(); ctx.ellipse(z * 0.3, 0, z * 0.14, z * 0.1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#63d0ff'; ctx.beginPath(); ctx.arc(z * 0.42, 0, z * 0.08, 0, TAU); ctx.fill();
        ctx.restore();
      },
    },

    owl: {
      layer: 'sky',
      start(L) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        return { dir, y0: L.horizon * rand(0.28, 0.42), y1: L.horizon * rand(0.5, 0.62), size: L.m * 0.075, dur: 8 };
      },
      tick(s) { if (s.age > 2.2 && !s.a) { s.a = 1; api.play('hoot'); } },
      draw(ctx, L, s, t) {
        const k = s.age / s.dur;
        const x = s.dir > 0 ? lerp(-L.w * 0.1, L.w * 1.1, k) : lerp(L.w * 1.1, -L.w * 0.1, k);
        const y = lerp(s.y0, s.y1, ease(k)) + Math.sin(k * 9) * s.size * 0.08;
        const cyc = (s.age % 2.6) / 2.6, beat = cyc < 0.5 ? Math.sin((cyc / 0.5) * TAU * 2) : 0.2;
        const z = s.size;
        ctx.save(); ctx.translate(x, y); ctx.scale(s.dir, 1);
        ctx.fillStyle = '#1a1226';
        // far wing (below, foreshortened) then body then near wing
        const wing = (tipY, len, back) => {
          ctx.beginPath(); ctx.moveTo(z * 0.12, -z * 0.02);
          ctx.quadraticCurveTo(z * 0.05, tipY * 0.7, -z * 0.05 - back, tipY);
          ctx.quadraticCurveTo(-z * 0.22 - back, tipY * 0.95, -z * 0.3 - back * 0.6, tipY * 0.7);
          ctx.lineTo(-z * 0.26, tipY * 0.45);
          ctx.quadraticCurveTo(-z * 0.18, tipY * 0.15, -z * 0.12, z * 0.02);
          ctx.closePath(); ctx.fill();
        };
        wing(z * (0.18 - beat * 0.12), 0.6, z * 0.05);
        ctx.beginPath(); ctx.ellipse(0, 0, z * 0.24, z * 0.1, -0.05, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-z * 0.2, -z * 0.02); ctx.lineTo(-z * 0.36, -z * 0.04); ctx.lineTo(-z * 0.34, z * 0.05); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(z * 0.24, -z * 0.04, z * 0.095, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(z * 0.19, -z * 0.11); ctx.lineTo(z * 0.21, -z * 0.18); ctx.lineTo(z * 0.25, -z * 0.12); ctx.fill();
        wing(-z * (0.36 + beat * 0.2), 1, 0);
        ctx.fillStyle = 'rgba(255,200,90,0.95)'; ctx.beginPath(); ctx.arc(z * 0.29, -z * 0.05, z * 0.022, 0, TAU); ctx.fill();
        ctx.restore();
      },
    },

    wisp: {
      layer: 'water',
      start(L) {
        const p = waterSpot(L, 0.05, 0.3);
        return { bx: p.x, wy: p.y, lift: L.m * rand(0.05, 0.09), size: L.m * 0.03 * persp(L, p.y), drift: rand(-1, 1) * L.w * 0.08, dur: 9.5, ph: rand(0, TAU) };
      },
      tick(s) { if (!s.a) { s.a = 1; api.play('wisp'); } },
      draw(ctx, L, s, t) {
        const k = s.age / s.dur, a = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4);
        const x = s.bx + s.drift * k + Math.sin(s.age * 0.9 + s.ph) * s.size * 4;
        const y = s.wy - s.lift - Math.sin(s.age * 1.7 + s.ph) * s.size * 1.2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const pulse = 0.85 + 0.15 * Math.sin(t * 5);
        glowDot(ctx, x, y, s.size * 9, '120,255,215', 0.32 * a * pulse);
        glowDot(ctx, x, y, s.size * 3, '200,255,240', 0.75 * a);
        glowDot(ctx, x, y, s.size, '255,255,255', a);
        for (let i = 1; i <= 5; i++) {
          const tx = x - Math.sin(s.age * 0.9 + s.ph - i * 0.18) * s.size * 4 * 0.2 - s.drift / s.dur * i * 0.35, ty = y + Math.sin(s.age * 2 + i) * s.size * 0.6;
          glowDot(ctx, tx - i * s.size * 0.8, ty, s.size * 1.2, '150,255,220', 0.35 * a * (1 - i / 6));
        }
        const ry = s.wy + (s.wy - y) * 0.6;
        ctx.save(); ctx.translate(x, ry); ctx.scale(1, 0.35);
        glowDot(ctx, 0, 0, s.size * 7, '120,255,215', 0.22 * a);
        ctx.restore();
        ctx.restore();
      },
    },

    gull: {
      layer: 'front',
      start(L) {
        const fromRight = Math.random() < 0.65;
        return {
          dir: fromRight ? -1 : 1, dur: 2.0, span: L.m * 0.2,
          p0: { x: fromRight ? L.w * 1.15 : -L.w * 0.15, y: L.h * rand(0.12, 0.25) },
          p1: { x: L.w * rand(0.35, 0.65), y: L.horizon + (L.h - L.horizon) * rand(0.15, 0.3) },
          p2: { x: fromRight ? -L.w * 0.2 : L.w * 1.2, y: L.h * rand(0.05, 0.18) },
        };
      },
      tick(s) { if (s.age > 0.25 && !s.a) { s.a = 1; api.play('gull'); } },
      draw(ctx, L, s, t) {
        const k = s.age / s.dur, u = 1 - k;
        const x = u * u * s.p0.x + 2 * u * k * s.p1.x + k * k * s.p2.x, y = u * u * s.p0.y + 2 * u * k * s.p1.y + k * k * s.p2.y;
        const z = s.span * (0.75 + Math.sin(k * Math.PI) * 0.35);
        const flap = k < 0.35 || k > 0.75 ? Math.sin(s.age * 15) : 0.15 + Math.sin(s.age * 3) * 0.05;
        const tilt = (2 * u * (s.p1.y - s.p0.y) + 2 * k * (s.p2.y - s.p1.y)) / Math.max(1, Math.abs(2 * u * (s.p1.x - s.p0.x) + 2 * k * (s.p2.x - s.p1.x)));
        // a faint shadow on the water
        const wy = Math.max(L.horizon + 4, Math.min(L.h, y + (L.h - y) * 0.45 + z * 0.4));
        if (wy > L.horizon) {
          ctx.fillStyle = 'rgba(10,60,70,0.06)';
          ctx.beginPath(); ctx.ellipse(x + z * 0.1, wy, z * 0.3, z * 0.04, 0, 0, TAU); ctx.fill();
        }
        ctx.save(); ctx.translate(x, y); ctx.scale(s.dir, 1); ctx.rotate(clamp(tilt * s.dir, -0.5, 0.5) * 0.5);
        const lift = flap * 0.5;
        for (const side of [-1, 1]) {
          const far = side < 0 ? 0.82 : 1;
          const ex = -z * 0.04, ey = side * z * 0.2 * far - z * lift * 0.12;
          const tx = -z * 0.2, ty = side * z * 0.48 * far * (0.75 + 0.25 * Math.cos(s.age * 15)) - z * lift * 0.32;
          ctx.beginPath();
          ctx.moveTo(z * 0.07, 0);
          ctx.quadraticCurveTo(z * 0.05, ey * 0.6, ex, ey);
          ctx.quadraticCurveTo(-z * 0.06, ey + (ty - ey) * 0.5, tx, ty);
          ctx.quadraticCurveTo(-z * 0.12, ey * 0.9, -z * 0.1, ey * 0.55);
          ctx.quadraticCurveTo(-z * 0.08, ey * 0.2, -z * 0.06, 0);
          ctx.closePath();
          ctx.fillStyle = side < 0 ? '#c7d0d8' : '#dfe6ec'; ctx.fill();
          ctx.strokeStyle = 'rgba(80,95,110,0.35)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#2b2f36';
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + z * 0.05, ty - (ty - ey) * 0.22); ctx.lineTo(tx + z * 0.015, ty - (ty - ey) * 0.3); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#f7f9fb';
        ctx.beginPath(); ctx.ellipse(0, 0, z * 0.17, z * 0.05, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(z * 0.15, -z * 0.005, z * 0.045, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f2c24a'; ctx.beginPath(); ctx.moveTo(z * 0.19, -z * 0.01); ctx.lineTo(z * 0.25, 0); ctx.lineTo(z * 0.19, z * 0.012); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1d1f24'; ctx.beginPath(); ctx.arc(z * 0.165, -z * 0.018, z * 0.008, 0, TAU); ctx.fill();
        ctx.fillStyle = '#b9c3cc'; ctx.beginPath(); ctx.moveTo(-z * 0.15, 0); ctx.lineTo(-z * 0.24, -z * 0.03); ctx.lineTo(-z * 0.24, z * 0.03); ctx.closePath(); ctx.fill();
        ctx.restore();
      },
    },

    dolphins: {
      layer: 'water',
      // a pod of two or three, porpoising in a long low arc one after another
      start(L) {
        const p = waterSpot(L, 0.07, 0.28), kk = persp(L, p.y), z = L.m * 0.15 * kk, dir = Math.random() < 0.5 ? -1 : 1;
        const n = Math.random() < 0.35 ? 3 : 2, pod = [];
        for (let i = 0; i < n; i++) {
          const zz = z * (i ? rand(0.82, 0.95) : 1), T = rand(0.95, 1.1);
          pod.push({ x: p.x - dir * i * z * rand(0.5, 0.9), wy: p.y + i * z * 0.04, dir, z: zz, D: zz * rand(1.9, 2.3), H: zz * rand(0.55, 0.7), T, kk, k0: 0.3 + i * rand(0.35, 0.5), spray: [], foam: [] });
        }
        return { pod, dur: Math.max(...pod.map(d => d.k0 + d.T * 1.3)) + 1.5 };
      },
      tick(s) {
        if (!s.w) { s.w = 1; api.play('whistle'); }
        for (const d of s.pod) { d.age = s.age; leapTick(d, 'dolphin'); }
      },
      draw(ctx, L, s) {
        // the nearer (lower on screen) drawn last
        for (const d of s.pod.slice().sort((a, b) => a.wy - b.wy)) drawLeaper(ctx, d, 'dolphin');
      },
    },

    shootingstar: {
      layer: 'sky',
      start(L) {
        const dir = Math.random() < 0.5 ? 1 : -1, ang = rand(0.3, 0.55);
        return { x: L.w * (dir > 0 ? rand(0.1, 0.5) : rand(0.5, 0.9)), y: L.horizon * rand(0.06, 0.3), dx: Math.cos(ang) * dir, dy: Math.sin(ang), len: L.m * rand(0.35, 0.55), dur: 1.15 };
      },
      tick(s) { if (!s.a) { s.a = 1; api.play('shimmer'); } },
      draw(ctx, L, s) {
        const k = s.age / s.dur, e = 1 - Math.pow(1 - k, 2);
        const hx = s.x + s.dx * s.len * e, hy = s.y + s.dy * s.len * e;
        const tail = s.len * 0.45 * (1 - k * 0.5), a = Math.min(1, (1 - k) * 2.5);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(hx, hy, hx - s.dx * tail, hy - s.dy * tail);
        g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.3, `rgba(190,230,255,${a * 0.5})`); g.addColorStop(1, 'rgba(150,200,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - s.dx * tail, hy - s.dy * tail); ctx.stroke();
        glowDot(ctx, hx, hy, 14, '220,240,255', a * 0.8);
        ctx.restore();
      },
    },

    /* A humpback far out on the fjord (see drawWhale): a swell, the back rising and rolling forward with
       a misty blow from its head, the arch before it sounds, and the flukes lifting out of the water,
       pouring, and sliding back under into a smooth slick and rings. */
    whale: {
      layer: 'water',
      start(L) {
        const p = waterSpot(L, 0.03, 0.09), kk = persp(L, p.y), len = L.m * 0.3 * kk;
        // (the farther out, the more the haze softens it)
        const haze = clamp(0.55 - waterDepth(L, p.y) * 3, 0.25, 0.55);
        return { cx: p.x, wy: p.y, dir: Math.random() < 0.5 ? -1 : 1, len, kk, haze, dur: 13.5, mist: [], drops: [], flukeX: null, blew: false };
      },
      tick(s) {
        const dt = Math.max(0, s.age - (s.last ?? s.age));
        s.last = s.age;
        if (s.age > 0.6 && !s.a) { s.a = 1; api.ripple(s.cx, s.wy, 2, 0.9 * s.kk); }
        if (s.age > 1.6 && !s.c) { s.c = 1; api.play('whale'); }
        const W = whalePose(s, s.age);
        // the blow, as its head comes up
        if (!s.blew && W.snout.y < s.wy - s.len * 0.01 && s.age < WH.roll[1]) { s.blew = s.age; api.play('spout'); }
        if (s.blew && s.age - s.blew < 0.6) {
          const n = Math.round(dt * 70) + (Math.random() < (dt * 70) % 1 ? 1 : 0), B = whalePose(s, s.blew + Math.min(0.15, s.age - s.blew)).snout;
          for (let i = 0; i < n; i++) s.mist.push({ x: B.x - s.dir * s.len * 0.06 + rand(-0.01, 0.01) * s.len, y: Math.min(B.y, s.wy) - s.len * 0.02, vx: rand(-0.12, 0.12) * s.len, vy: -rand(0.85, 1.2) * s.len, r: s.len * rand(0.012, 0.02), age: 0 });
        }
        for (const m of s.mist) { m.age += dt; m.vy *= Math.exp(-dt * 3.2); m.vx = m.vx * Math.exp(-dt * 1.5) + s.dir * s.len * 0.05 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.r += s.len * 0.05 * dt; }
        s.mist = s.mist.filter(m => m.age < 2.8);
        // the flukes rise where the tail stock went down
        if (s.flukeX == null && s.age >= WH.fluke[0] - 0.4) s.flukeX = whalePose(s, WH.fluke[0] - 0.35).tail.x;
        const F = flukePose(s, s.age);
        if (F && (F.rising || F.top) && F.off < 0 && Math.random() < dt * 50) {
          const u = rand(-1, 1);
          s.drops.push({ x: F.x + u * F.w * 0.48, y: s.wy + F.off - F.hh * (0.5 - 0.3 * Math.abs(u)), vx: u * s.len * 0.04, vy: 0 });
        }
        const g = s.len * 3;
        for (const d of s.drops) { d.vy += g * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
        s.drops = s.drops.filter(d => d.y < s.wy);
        if (F && !F.rising && !F.top && !s.d) { s.d = 1; api.play('plop', 0.7); }
        if (F && F.off > F.hh * 1.2 && s.d && !s.e) { s.e = 1; api.ripple(F.x, s.wy, 3, 1.0 * s.kk); }
      },
      draw(ctx, L, s) { drawWhale(ctx, s); },
    },

    /* The mermaid of Sirensong Cove (see the mermaid, above): a glow passing under the water, her song,
       and her tail rising out of the sea and slipping back under. */
    siren: {
      layer: 'water',
      start(L) {
        const p = waterSpot(L, 0.07, 0.24), kk = persp(L, p.y), z = L.m * 0.095 * kk, reach = z * 4.6;
        // she comes in from whichever side leaves her whole way in view
        let dir = Math.random() < 0.5 ? -1 : 1;
        if (p.x - reach < L.w * 0.04) dir = -1; else if (p.x + reach > L.w * 0.96) dir = 1;
        const lt = api.light(L);
        const bub = Array.from({ length: 9 }, () => ({ at: MER.under + rand(0.3, 2.5), x: z * (0.55 + rand(-0.38, 0.38)), y: z * rand(-0.03, 0.05) }));
        return { x: p.x, wy: p.y, kk, z, dir, rim: (lt.x - p.x) * dir >= 0 ? 1 : -1, dur: MER.dur, f: 0, fv: 0, drops: [], rings: [], motes: [], bub, lr: [] };
      },
      tick(s) { merTick(s); },
      draw(ctx, L, s) { merDraw(ctx, s); },
    },

    /* A swell of living light rolling across the cove: crest after crest of blue-green fire, brightest
       where the wave is breaking, sweeping from one side to the other and fading. */
    glowwave: {
      layer: 'water',
      start() { return { dir: Math.random() < 0.5 ? 1 : -1, d0: rand(0.04, 0.12), dur: 5 }; },
      tick(s) { if (!s.a) { s.a = 1; api.play('shimmer'); } },
      draw(ctx, L, s, t) {
        const k = s.age / s.dur, fade = Math.sin(Math.PI * Math.min(1, k * 1.15));
        const xc = (s.dir > 0 ? lerp(-0.25, 1.25, k) : lerp(1.25, -0.25, k)) * L.w;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const d = s.d0 + i * 0.13 + k * 0.08;
          if (d > 0.9) continue;
          const y0 = L.horizon + Math.pow(d, 1.2) * (L.h - L.horizon), kk = persp(L, y0), span = L.w * 0.42 * (0.6 + kk * 0.5);
          const g = ctx.createLinearGradient(xc - span, 0, xc + span, 0);
          g.addColorStop(0, 'rgba(90,230,255,0)'); g.addColorStop(0.5, `rgba(150,250,255,${0.75 * fade})`); g.addColorStop(1, 'rgba(90,230,255,0)');
          ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, 2.6 * kk);
          ctx.beginPath();
          for (let x = xc - span; x <= xc + span; x += 8) { const y = y0 + Math.sin(x * 0.025 + t * 1.4 + i) * 3 * kk; x === xc - span ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
          ctx.stroke();
          ctx.lineWidth = Math.max(3, 10 * kk); ctx.globalAlpha = 0.25; ctx.stroke(); ctx.globalAlpha = 1;
        }
        ctx.restore();
      },
    },

    crane: {
      layer: 'sky',
      start(L) {
        const lt = api.light(L), dir = Math.random() < 0.5 ? 1 : -1;
        return { dir, y0: lt.y + lt.r * rand(-0.9, 0.2), y1: lt.y + lt.r * rand(-0.4, 0.7), size: L.m * 0.1, dur: 10 };
      },
      tick(s) { if (s.age > 3 && !s.a) { s.a = 1; api.play('crane'); } },
      draw(ctx, L, s) {
        const k = s.age / s.dur;
        const x = s.dir > 0 ? lerp(-L.w * 0.12, L.w * 1.12, k) : lerp(L.w * 1.12, -L.w * 0.12, k);
        const y = lerp(s.y0, s.y1, k) + Math.sin(s.age * 0.8) * s.size * 0.05;
        const flap = Math.sin(s.age * TAU / 1.5), z = s.size;
        ctx.save(); ctx.translate(x, y); ctx.scale(s.dir, 1);
        ctx.strokeStyle = '#120616'; ctx.fillStyle = '#120616'; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.2, z * 0.03);
        ctx.beginPath(); ctx.moveTo(z * 0.12, 0); ctx.quadraticCurveTo(z * 0.3, -z * 0.03, z * 0.48, -z * 0.02); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(z * 0.5, -z * 0.02, z * 0.035, z * 0.025, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = Math.max(1, z * 0.015);
        ctx.beginPath(); ctx.moveTo(z * 0.53, -z * 0.02); ctx.lineTo(z * 0.62, -z * 0.01); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-z * 0.12, z * 0.02); ctx.lineTo(-z * 0.5, z * 0.05); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, z * 0.16, z * 0.045, 0, 0, TAU); ctx.fill();
        for (const sy of [-1, 1]) {
          const tip = -flap * z * 0.32 * (sy < 0 ? 1 : 0.55);
          ctx.beginPath(); ctx.moveTo(z * 0.08, 0);
          ctx.quadraticCurveTo(-z * 0.02, tip * 0.6 - sy * z * 0.05, -z * 0.12, tip - sy * z * 0.02);
          ctx.lineTo(-z * 0.32, tip * 0.85);
          ctx.quadraticCurveTo(-z * 0.12, z * 0.0, -z * 0.08, z * 0.02);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      },
    },

    dragon: {
      layer: 'sky',
      start(L) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        return { dir, y: L.horizon * rand(0.22, 0.38), len: L.m * 0.55, amp: L.m * 0.035, dur: 12 };
      },
      tick(s) { if (s.age > 1 && !s.a) { s.a = 1; api.play('rumble'); } },
      draw(ctx, L, s, t) {
        const k = s.age / s.dur, a = Math.min(1, k * 6) * Math.min(1, (1 - k) * 6);
        const headX = s.dir > 0 ? lerp(-L.w * 0.1, L.w * 1.1 + s.len, k) : lerp(L.w * 1.1, -L.w * 0.1 - s.len, k);
        const N = 30, pts = [];
        for (let i = 0; i <= N; i++) {
          const x = headX - s.dir * (i / N) * s.len;
          pts.push([x, s.y + Math.sin(x * 0.012 - t * 1.6) * s.amp * (0.6 + 0.4 * (i / N)) + Math.sin(i * 0.4 + t) * s.amp * 0.15]);
        }
        ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [w, col] of [[3.2, 'rgba(255,90,60,0.18)'], [1, '#1c0820']]) {
          for (let i = 0; i < N; i++) {
            const th = L.m * 0.016 * (1 - i / N * 0.85);
            ctx.strokeStyle = col; ctx.lineWidth = th * w;
            ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
          }
        }
        ctx.fillStyle = '#1c0820';
        for (let i = 3; i < N - 3; i += 3) {
          const th = L.m * 0.016 * (1 - i / N * 0.85);
          ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1] - th * 0.4); ctx.lineTo(pts[i][0] - s.dir * th * 0.5, pts[i][1] - th * 1.3); ctx.lineTo(pts[i][0] - s.dir * th * 1.0, pts[i][1] - th * 0.3); ctx.fill();
        }
        const [hx, hy] = pts[0], hs = L.m * 0.02;
        ctx.save(); ctx.translate(hx, hy); ctx.scale(s.dir, 1);
        ctx.beginPath(); ctx.moveTo(hs * 1.6, 0); ctx.quadraticCurveTo(hs * 0.6, -hs * 0.9, -hs * 0.4, -hs * 0.5); ctx.quadraticCurveTo(-hs * 0.4, hs * 0.5, hs * 1.6, 0); ctx.fill();
        ctx.strokeStyle = '#1c0820'; ctx.lineWidth = Math.max(1, hs * 0.18);
        ctx.beginPath(); ctx.moveTo(-hs * 0.1, -hs * 0.5); ctx.quadraticCurveTo(-hs * 0.6, -hs * 1.4, -hs * 1.2, -hs * 1.3); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,140,90,0.55)'; ctx.lineWidth = Math.max(0.8, hs * 0.08);
        for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hs * 1.3, hs * 0.1 * sy); ctx.quadraticCurveTo(hs * 0.4, hs * (0.9 + Math.sin(t * 2) * 0.2) * sy, -hs * 1.4, hs * 1.2 * sy); ctx.stroke(); }
        ctx.fillStyle = '#ffb34a'; ctx.beginPath(); ctx.arc(hs * 0.55, -hs * 0.2, hs * 0.13, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.restore();
      },
    },

    /* ---------- Emberfern Caldera ---------- */

    /* The Megalodon: a great dark fin rising out of the lake and cutting slowly across it, a wake spreading
       behind it, the tip of a tail sweeping far behind that and a long shadow under the water between
       them, before it all sinks out of sight again. */
    megafin: {
      layer: 'water',
      start(L) {
        const p = waterSpot(L, 0.15, 0.32), kk = persp(L, p.y), len = L.m * 0.44 * kk;
        // it swims toward whichever side gives it the longer run
        const dir = p.x < L.w * 0.5 ? 1 : -1, run = Math.min(L.w * 0.55, dir > 0 ? L.w - p.x : p.x);
        const lt = api.light(L);
        return { x0: p.x, wy: p.y, kk, len, dir, run, rim: (lt.x - p.x) * dir >= 0 ? 1 : -1, flat: 0.18 + waterDepth(L, p.y) * 0.35, dur: 12 };
      },
      tick(s) {
        if (s.age > 0.4 && !s.a) { s.a = 1; api.ripple(s.x0, s.wy, 2, 1.2 * s.kk); api.play('finwake', s.dur - 1.5); }
        const M = megaPose(s);
        if (s.age > s.dur - 2.6 && !s.b) { s.b = 1; api.play('plop', 0.8); api.ripple(M.x, s.wy, 3, 1.3 * s.kk); }
        if (s.age > s.dur - 1.9 && !s.c) { s.c = 1; api.ripple(M.tx, s.wy, 2, 0.9 * s.kk); }
      },
      draw(ctx, L, s, t) { drawMegafin(ctx, s, t); },
    },

    /* A plesiosaur: far out on the lake, a long neck rises slowly out of the water with the hump of a back
       behind it, breathes out, turns its small head to look back over the water, and slides under again. */
    plesioneck: {
      layer: 'water',
      start(L) {
        // (out in open water, never in front of the basalt columns on the right where it would be lost)
        const p = waterSpot(L, 0.12, 0.22);
        if (p.x > L.w * 0.78) p.x = L.w * (0.5 + Math.random() * 0.26);
        const kk = persp(L, p.y), n = L.m * 0.27 * kk, lt = api.light(L);
        let dir = Math.random() < 0.5 ? -1 : 1;
        if (p.x + dir * n * 0.6 > L.w * 0.97 || p.x + dir * n * 0.6 < L.w * 0.03) dir = -dir;
        const haze = clamp(0.36 - waterDepth(L, p.y) * 1.6, 0.12, 0.3);
        return { x: p.x, wy: p.y, kk, n, dir, haze, rim: (lt.x - p.x) * dir >= 0 ? 1 : -1, dur: 10.5, puffs: [] };
      },
      tick(s) {
        const dt = Math.max(0, s.age - (s.last ?? s.age));
        s.last = s.age;
        if (s.age > 0.3 && !s.a) { s.a = 1; api.ripple(s.x, s.wy, 2, 0.8 * s.kk); }
        const P = plesioPose(s);
        // a breath, once the head is well clear of the water
        if (s.age > 3.1 && !s.b) {
          s.b = 1; api.play('exhale');
          for (let i = 0; i < 12; i++) s.puffs.push({ x: P.hx, y: P.hy - s.n * 0.03, vx: s.dir * s.n * rand(0.02, 0.12) + rand(-0.06, 0.06) * s.n, vy: -s.n * rand(0.12, 0.3), r: s.n * rand(0.012, 0.025), age: 0 });
        }
        for (const m of s.puffs) { m.age += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy *= Math.exp(-dt * 1.5); m.r += s.n * 0.05 * dt; }
        s.puffs = s.puffs.filter(m => m.age < 2.6);
        if (s.age > s.dur - 2.2 && !s.c) { s.c = 1; api.play('plop', 0.55); api.ripple(s.x + s.dir * s.n * 0.2, s.wy, 3, 0.9 * s.kk); }
      },
      draw(ctx, L, s, t) { drawPlesio(ctx, s, t); },
    },

    /* The far volcano erupts: a flash in the crater, a fountain of fire, glowing rocks flung out in arcs to
       land smoking on its flanks, and a dark new billow of ash rolling up into the plume. */
    eruption: {
      layer: 'sky',
      start(L) {
        if (typeof Scenes === 'undefined' || !Scenes.cone || Scenes.id !== 'emberfern') return null;
        const V = Scenes.cone(L), vh = L.horizon - V.y;
        const bombs = Array.from({ length: 16 }, (_, i) => {
          const a = rand(-1, 1);
          return { t0: i < 9 ? rand(0, 0.35) : rand(0.5, 1.6), vx: a * V.w * rand(0.18, 0.42), vy: -vh * rand(0.75, 1.35), r: rand(0.7, 1.4), tr: [], land: null };
        });
        return { V, vh, g: vh * 1.5, bombs, puffs: Array.from({ length: 7 }, (_, i) => ({ t0: i * 0.22, dx: rand(-0.06, 0.06), sp: rand(0.8, 1.2) })), dur: 7.5 };
      },
      tick(s, L) {
        if (!s.a) { s.a = 1; api.play('eruption'); }
        const sc = Math.max(1, L.m / 500);
        for (const b of s.bombs) {
          const lt = s.age - b.t0;
          if (lt < 0 || b.land) continue;
          const x = s.V.x + b.vx * lt, y = s.V.y + b.vy * lt + 0.5 * s.g * lt * lt;
          b.tr.push([x, y]); if (b.tr.length > 9) b.tr.shift();
          // the rock comes down on the slope, or drops out of sight behind the crater wall
          const slope = s.V.y + Math.max(0, Math.abs(x - s.V.x) - s.V.w * 0.05) * s.vh / s.V.w;
          if (lt > 0.25 && y >= slope) b.land = { x, y: slope, at: s.age, hid: slope > Scenes.wallY(L, x / L.w) - 1.5 * sc };
        }
      },
      draw(ctx, L, s) {
        const { V } = s, sc = Math.max(1, L.m / 500), age = s.age, fade = Math.min(1, (s.dur - age) / 1.5);
        const wall = x => Scenes.wallY(L, x / L.w);
        ctx.save();
        // a new billow of ash, lit from beneath, rolling up into the plume
        for (const p of s.puffs) {
          const k = age - p.t0;
          if (k < 0) continue;
          const u = Math.min(1, k / 6) * p.sp, px = V.x + (p.dx + u * u * 0.2) * L.w * 0.5, py = V.y - u * V.w * 0.9, r = V.w * (0.06 + u * 0.22);
          const a = Math.min(1, k * 2) * (1 - u) * fade;
          glowDot(ctx, px, py, r * 1.6, '58,38,52', 0.75 * a);
          glowDot(ctx, px, py + r * 0.4, r * 1.1, '255,120,60', 0.4 * a * Math.max(0, 1 - k / 3));
        }
        ctx.globalCompositeOperation = 'lighter';
        // the flash, and the crater glowing on after it
        const flash = Math.max(0, 1 - age / 0.7);
        glowDot(ctx, V.x, V.y, V.w * (0.35 + flash * 0.4), '255,170,90', (0.25 + 0.6 * flash) * fade);
        // the fountain of fire
        const jet = Math.max(0, 1 - Math.abs(age - 0.6) / 1.1);
        if (jet > 0) {
          const jh = s.vh * 0.45 * jet, jw = V.w * 0.03;
          const g = ctx.createLinearGradient(0, V.y, 0, V.y - jh);
          g.addColorStop(0, `rgba(255,236,170,${0.9 * jet})`); g.addColorStop(0.5, `rgba(255,140,60,${0.6 * jet})`); g.addColorStop(1, 'rgba(255,90,40,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(V.x - jw, V.y); ctx.quadraticCurveTo(V.x - jw * 0.3, V.y - jh * 0.6, V.x, V.y - jh); ctx.quadraticCurveTo(V.x + jw * 0.3, V.y - jh * 0.6, V.x + jw, V.y); ctx.fill();
        }
        // the rocks: a fading trail of fire behind each, and a glow where it lands, cooling
        ctx.lineCap = 'round';
        for (const b of s.bombs) {
          if (b.tr.length > 1 && !b.land) {
            for (let i = 1; i < b.tr.length; i++) {
              const [x0, y0] = b.tr[i - 1], [x1, y1] = b.tr[i];
              if (y1 > wall(x1)) continue;
              ctx.strokeStyle = `rgba(255,${120 + i * 10},60,${(i / b.tr.length) * 0.7 * fade})`;
              ctx.lineWidth = b.r * sc * (0.6 + i / b.tr.length);
              ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            }
            const [hx, hy] = b.tr[b.tr.length - 1];
            if (hy < wall(hx)) glowDot(ctx, hx, hy, b.r * sc * 4, '255,210,140', 0.9 * fade);
          } else if (b.land && !b.land.hid) {
            const c = Math.max(0, 1 - (age - b.land.at) / 3.2);
            if (c > 0) glowDot(ctx, b.land.x, b.land.y, b.r * sc * (3 + c * 2), '255,120,50', 0.75 * c * fade);
          }
        }
        ctx.restore();
      },
    },

    /* A pterosaur fishing: it drops out of the sky in a long glide, flares its wings just above the lake,
       snatches a fish from the surface in its long beak and climbs away, beating hard, with its catch. */
    pterodive: {
      layer: 'front',
      start(L) {
        const p = waterSpot(L, 0.2, 0.4), kk = persp(L, p.y), z = L.m * 0.2 * kk;
        const dir = p.x < L.w * 0.5 ? 1 : -1;
        const A = { x: p.x - dir * L.w * 0.55, y: -z * 0.4 }, C = { x: p.x + dir * L.w * 0.75, y: L.horizon * rand(0.05, 0.3) };
        return { p, kk, z, dir, A, C, dur: 6.4, drops: [] };
      },
      tick(s) {
        const dt = Math.max(0, s.age - (s.last ?? s.age));
        s.last = s.age;
        if (s.age > 0.25 && !s.a) { s.a = 1; api.play('ptero', s.dir * -0.5); }
        const D = pteroPose(s);
        if (s.age > PT.dip && !s.b) {
          s.b = 1; api.splash({ x: D.bx, y: s.p.y }, 0.65 * s.kk + 0.25); api.play('splash', 0.5);
          // water streaming from the catch as it is lifted out
          for (let i = 0; i < 10; i++) s.drops.push({ x: D.bx, y: s.p.y, vx: rand(-0.3, 0.6) * s.dir * s.z, vy: -rand(0.4, 1.1) * s.z, life: 0 });
        }
        if (s.age > 3.5 && !s.c) { s.c = 1; api.play('ptero', s.dir * 0.4); }
        const g = s.z * 3.2;
        for (const d of s.drops) { d.life += dt; d.vy += g * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
        s.drops = s.drops.filter(d => d.y < s.p.y + 2);
      },
      draw(ctx, L, s, t) { drawPterodive(ctx, L, s, t); },
    },
  };

  const SETS = {
    mistwillow: [['frog', 32, 65], ['dragonfly', 40, 80], ['fishjump', 45, 90]],
    lanternfen: [['owl', 40, 80], ['wisp', 35, 70], ['fishjump', 45, 90]],
    coralspire: [['gull', 30, 60], ['dolphins', 45, 85], ['fishjump', 50, 95]],
    frostveil: [['shootingstar', 25, 55], ['whale', 55, 100], ['fishjump', 55, 100]],
    dragonmere: [['crane', 45, 85], ['dragon', 150, 260], ['fishjump', 45, 90]],
    sirensong: [['glowwave', 28, 55], ['siren', 60, 110], ['shootingstar', 35, 70], ['fishjump', 50, 95]],
    emberfern: [['megafin', 70, 130], ['plesioneck', 50, 95], ['eruption', 40, 80], ['pterodive', 35, 70], ['fishjump', 45, 90]],
  };

  function init(a) { api = a; }

  function setLocation(id, now) {
    loc = id;
    active = [];
    next = {};
    const set = SETS[id] || [];
    set.forEach(([ev, a, b]) => { next[ev] = now + rand(a, b) * 0.6; });
    // one of the water's own flourishes greets you shortly after arriving
    const unique = set.filter(e => e[0] !== 'fishjump' && e[0] !== 'dragon');
    if (unique.length) next[unique[Math.floor(Math.random() * unique.length)][0]] = now + rand(7, 16);
    lastStart = now - GAP;
  }

  function start(ev, L, now) {
    const st = DEF[ev].start(L);
    if (!st) return false;
    st.ev = ev; st.age = 0;
    active.push(st);
    lastStart = now;
    return true;
  }

  function update(dt, L, now) {
    if (!loc) return;
    for (const [ev, a, b] of SETS[loc] || []) {
      if (now < next[ev]) continue;
      if (now - lastStart < GAP || active.some(s => s.ev === ev)) { next[ev] = now + rand(2, 5); continue; }
      start(ev, L, now);
      next[ev] = now + rand(a, b);
    }
    for (const s of active) {
      s.age += dt;
      if (DEF[s.ev].tick) DEF[s.ev].tick(s, L, now);
    }
    active = active.filter(s => s.age < s.dur);
  }

  function draw(ctx, layer, L, t) {
    for (const s of active) if (DEF[s.ev].layer === layer) DEF[s.ev].draw(ctx, L, s, t);
  }

  return {
    init, setLocation, update, draw,
    trigger(ev, L, now) { return DEF[ev] ? start(ev, L, now) : false; },
    get names() { return loc ? (SETS[loc] || []).map(e => e[0]) : []; },
    // (for tests and the console: the moments under way, to look at one at a given age)
    get active() { return active; },
  };
})();
