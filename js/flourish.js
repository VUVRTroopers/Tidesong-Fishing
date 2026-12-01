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

  /* ---------- event definitions ---------- */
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

    /* Far out in Sirensong Cove, a mermaid's tail: a swirl on the water, then a sea-green tail rising out of
       it, its fluke spread against the moonlight, rolling over and slipping back under with barely a splash;
       a moment later, from where she went down, a few notes of her song rise and fade. */
    siren: {
      layer: 'water',
      start(L) {
        const p = waterSpot(L, 0.05, 0.2), kk = persp(L, p.y);
        return { x: p.x, wy: p.y, kk, z: L.m * 0.075 * kk, dir: Math.random() < 0.5 ? -1 : 1, dur: 6.4, drops: [] };
      },
      tick(s) {
        const dt = Math.max(0, s.age - (s.last ?? s.age));
        s.last = s.age;
        if (s.age > 0.15 && !s.a) { s.a = 1; api.ripple(s.x, s.wy, 2, 0.7 * s.kk); }
        if (s.age > 0.9 && !s.b) { s.b = 1; api.play('siren', { far: true, gain: 0.8 }); }
        if (s.age > 3.15 && !s.c) { s.c = 1; api.ripple(s.x + s.dir * s.z * 0.6, s.wy, 3, 1 * s.kk); api.splash({ x: s.x + s.dir * s.z * 0.6, y: s.wy }, 0.35 * s.kk); }
        // water running off the fluke while it is up
        if (s.tip && s.age > 1.2 && s.age < 3 && Math.random() < dt * 24) s.drops.push({ x: s.tip.x + rand(-1, 1) * s.z * 0.5, y: s.tip.y, vy: 0 });
        for (const d of s.drops) { d.vy += s.z * 9 * dt; d.y += d.vy * dt; }
        s.drops = s.drops.filter(d => d.y < s.wy);
      },
      draw(ctx, L, s) {
        const a = s.age, z = s.z;
        let up = 0;
        if (a > 0.6 && a < 3.25) up = a < 1.6 ? ease((a - 0.6) / 1.0) : a < 2.5 ? 1 : 1 - ease((a - 2.5) / 0.75);
        const lean = s.dir * (a < 2.5 ? 0.12 + Math.sin(a * 2) * 0.04 : 0.16 + ((a - 2.5) / 0.75) * 0.95);
        // a dark shape under the water, and moonlight glancing off the swirl
        if (a < 3.6) {
          const k = Math.min(1, a / 0.6) * (a > 3 ? 1 - (a - 3) / 0.6 : 1);
          ctx.save(); ctx.translate(s.x, s.wy + z * 0.1); ctx.scale(1, 0.25);
          ctx.fillStyle = `rgba(10,30,40,${0.35 * k})`; ctx.beginPath(); ctx.ellipse(0, 0, z * 1.1, z * 0.7, 0, 0, TAU); ctx.fill();
          ctx.restore();
          glowDot(ctx, s.x, s.wy, z * 1.2, '120,240,230', 0.18 * k);
        }
        if (up > 0.01) {
          const H = z * 2.1 * up, bx = s.x + Math.sin(lean) * H, by = s.wy - Math.cos(lean) * H;
          s.tip = { x: bx, y: by };
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, L.w, s.wy); ctx.clip();
          // the tail: sea-green scales catching the moon along one side
          const w0 = z * 0.3, w1 = z * 0.11, nx = Math.cos(lean), ny = Math.sin(lean);
          ctx.beginPath();
          ctx.moveTo(s.x - w0, s.wy + 2);
          ctx.quadraticCurveTo(s.x - w0 * 0.6 + (bx - s.x) * 0.5, s.wy - H * 0.45, bx - nx * w1, by - ny * w1);
          ctx.lineTo(bx + nx * w1, by + ny * w1);
          ctx.quadraticCurveTo(s.x + w0 * 0.6 + (bx - s.x) * 0.5, s.wy - H * 0.45, s.x + w0, s.wy + 2);
          ctx.closePath();
          const g = ctx.createLinearGradient(s.x - w0, 0, s.x + w0, 0);
          g.addColorStop(0, '#0f3e44'); g.addColorStop(0.55, '#1c7a72'); g.addColorStop(1, '#6ee0c4');
          ctx.fillStyle = g; ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,140,0.5)'; ctx.lineWidth = Math.max(0.8, z * 0.02); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,225,150,0.35)'; ctx.lineWidth = Math.max(0.6, z * 0.012);
          for (let i = 1; i < 6; i++) { const k = i / 6, cx = lerp(s.x, bx, k), cy = lerp(s.wy, by, k), w = lerp(w0, w1, k); ctx.beginPath(); ctx.arc(cx, cy, w * 0.8, Math.PI * 0.15 + lean, Math.PI * 0.85 + lean); ctx.stroke(); }
          // the fluke, two flowing lobes, translucent and edged in gold
          ctx.save(); ctx.translate(bx, by); ctx.rotate(lean);
          const fl = Math.sin(a * 3) * 0.08;
          for (const sd of [-1, 1]) {
            ctx.beginPath(); ctx.moveTo(0, 0);
            ctx.bezierCurveTo(sd * z * 0.3, -z * 0.15, sd * z * 0.9, -z * (0.55 + fl), sd * z * 1.15, -z * (0.35 + fl));
            ctx.bezierCurveTo(sd * z * 0.8, -z * 0.2, sd * z * 0.4, -z * 0.02, 0, z * 0.08);
            ctx.closePath();
            const fg = ctx.createLinearGradient(0, 0, sd * z * 1.1, -z * 0.4);
            fg.addColorStop(0, 'rgba(30,150,138,0.95)'); fg.addColorStop(0.6, 'rgba(80,210,180,0.8)'); fg.addColorStop(1, 'rgba(255,214,120,0.85)');
            ctx.fillStyle = fg; ctx.fill();
            ctx.strokeStyle = 'rgba(255,214,120,0.85)'; ctx.lineWidth = Math.max(0.8, z * 0.02); ctx.stroke();
          }
          ctx.restore();
          ctx.restore();
          glowDot(ctx, bx, by, z * 1.2, '200,255,240', 0.25 * up);
        }
        ctx.fillStyle = 'rgba(220,250,255,0.85)';
        for (const d of s.drops) { ctx.beginPath(); ctx.arc(d.x, d.y, Math.max(0.8, z * 0.025), 0, TAU); ctx.fill(); }
        // the notes of her song, rising from where she went down
        for (let i = 0; i < 4; i++) {
          const k = (a - 3.3 - i * 0.4) / 2;
          if (k <= 0 || k >= 1) continue;
          const nx2 = s.x + s.dir * z * 0.6 + Math.sin(k * 5 + i) * z * 0.35, ny2 = s.wy - z * 0.4 - k * z * 2.6, al = Math.sin(k * Math.PI), r = Math.max(1.2, z * 0.08);
          ctx.fillStyle = `rgba(255,230,160,${al})`; ctx.strokeStyle = `rgba(255,230,160,${al})`; ctx.lineWidth = Math.max(0.8, r * 0.35);
          ctx.beginPath(); ctx.ellipse(nx2, ny2, r, r * 0.72, -0.4, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(nx2 + r * 0.9, ny2 - r * 0.2); ctx.lineTo(nx2 + r * 0.9, ny2 - r * 3.2); ctx.quadraticCurveTo(nx2 + r * 2.4, ny2 - r * 2.4, nx2 + r * 2, ny2 - r * 1.2); ctx.stroke();
          glowDot(ctx, nx2, ny2, r * 4, '255,220,150', 0.3 * al);
        }
      },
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
  };

  const SETS = {
    mistwillow: [['frog', 32, 65], ['dragonfly', 40, 80], ['fishjump', 45, 90]],
    lanternfen: [['owl', 40, 80], ['wisp', 35, 70], ['fishjump', 45, 90]],
    coralspire: [['gull', 30, 60], ['dolphins', 45, 85], ['fishjump', 50, 95]],
    frostveil: [['shootingstar', 25, 55], ['whale', 55, 100], ['fishjump', 55, 100]],
    dragonmere: [['crane', 45, 85], ['dragon', 150, 260], ['fishjump', 45, 90]],
    sirensong: [['glowwave', 28, 55], ['siren', 60, 110], ['shootingstar', 35, 70], ['fishjump', 50, 95]],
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
