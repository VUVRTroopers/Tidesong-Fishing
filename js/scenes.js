/* Tidesong — painted, animated backdrops for the six fishing waters.
   Static scenery is rendered once per size into an offscreen canvas; water, sky motion
   and particles are drawn live each frame. */
'use strict';

const Scenes = (() => {
  const TAU = Math.PI * 2;

  function seeded(seed) {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  function lg(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }
  function rg(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }
  function rgbA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = v => v * v * (3 - 2 * v);
  function mixHex(a, b, k) {
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), m = (s) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * k);
    return `rgb(${m(16)},${m(8)},${m(0)})`;
  }
  /* Smooth 1-D value noise in [0,1]. */
  function noise1(seed, n) {
    const r = seeded(seed), pts = [];
    for (let i = 0; i <= n + 1; i++) pts.push(r());
    return x => {
      const f = Math.max(0, Math.min(0.9999, x)) * n, i = Math.floor(f), u = f - i;
      const s = (1 - Math.cos(u * Math.PI)) / 2;
      return pts[i] + (pts[i + 1] - pts[i]) * s;
    };
  }

  /* A smooth path through points (quadratic midpoints); move: start a new subpath at the first. */
  function through(ctx, pts, move) {
    if (move) ctx.moveTo(pts[0][0], pts[0][1]); else ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    const z = pts[pts.length - 1]; ctx.lineTo(z[0], z[1]);
  }

  const PAL = {
    mistwillow: {
      sky: [[0, '#8fb4d6'], [0.5, '#d9d3d8'], [0.85, '#f6dccb'], [1, '#fbe8d2']],
      water: [[0, '#d8e4da'], [0.18, '#9cc2b8'], [0.55, '#5c948d'], [1, '#2b5b58']],
      light: { x: 0.72, y: 0.2, r: 0.05, rgb: '255,238,205', halo: 10, haloA: 0.6 }, glint: 0.55, refl: 0.5, glintRgb: '255,252,240', dock: 0,
      gl: { haze: 0.3, sway: 1.0, thr: 0.86, b1: 0.45, b2: 0.4, rays: 0.5, vig: 0.2 },
      lit: { dir: [0.55, 0.55, 0.62], key: [1, 0.94, 0.84], amb: [0.62, 0.68, 0.7], rim: [1, 0.96, 0.9], night: 0 },
    },
    lanternfen: {
      sky: [[0, '#1a1532'], [0.4, '#4a2e5e'], [0.75, '#a65a6c'], [1, '#f0a072']],
      water: [[0, '#b0727a'], [0.15, '#5a3a5e'], [0.5, '#2c2142'], [1, '#100c1f']],
      light: { x: 0.3, y: 0.02, r: 0.07, rgb: '255,176,120', halo: 12, haloA: 0.55 }, glint: 0.5, refl: 0.58, glintRgb: '255,200,160', dock: 0.35,
      gl: { haze: 0.2, sway: 0.55, thr: 0.62, b1: 0.6, b2: 0.55, rays: 0.4, vig: 0.3 },
      lit: { dir: [-0.75, 0.2, 0.62], key: [1, 0.68, 0.5], amb: [0.42, 0.36, 0.52], rim: [1, 0.62, 0.48], night: 0.5 },
    },
    coralspire: {
      sky: [[0, '#38a9d8'], [0.55, '#8fd8ea'], [0.9, '#e9f5e6'], [1, '#fff0d0']],
      water: [[0, '#b8efe6'], [0.15, '#55d0c8'], [0.5, '#1ea3b0'], [1, '#0a5f78']],
      light: { x: 0.8, y: 0.62, r: 0.045, rgb: '255,250,228', halo: 14, haloA: 0.55 }, glint: 0.85, refl: 0.3, glintRgb: '255,255,255', dock: 0,
      gl: { haze: 0.24, sway: 0.85, thr: 0.88, b1: 0.45, b2: 0.4, rays: 0.45, vig: 0.18 },
      lit: { dir: [0.6, 0.62, 0.5], key: [1, 0.98, 0.92], amb: [0.66, 0.78, 0.82], rim: [0.9, 1, 1], night: 0 },
    },
    frostveil: {
      sky: [[0, '#030918'], [0.55, '#0b2242'], [1, '#1d4668']],
      water: [[0, '#2d5d7e'], [0.15, '#123754'], [0.55, '#081f36'], [1, '#020a16']],
      light: { x: 0.2, y: 0.7, r: 0.028, rgb: '220,236,255', halo: 8, haloA: 0.35 }, glint: 0.45, refl: 0.62, glintRgb: '180,255,225', dock: 0.45,
      gl: { haze: 0.14, sway: 0, thr: 0.76, b1: 0.55, b2: 0.55, rays: 0.25, vig: 0.32 },
      lit: { dir: [-0.62, 0.55, 0.56], key: [0.62, 0.74, 0.92], amb: [0.3, 0.38, 0.5], rim: [0.55, 1, 0.82], night: 1 },
    },
    dragonmere: {
      sky: [[0, '#0c0720'], [0.45, '#2a0e34'], [0.82, '#66193a'], [1, '#a2363f']],
      water: [[0, '#8a3040'], [0.15, '#451437'], [0.55, '#1d0a26'], [1, '#08030f']],
      light: { x: 0.68, y: 0.48, r: 0.085, rgb: '255,224,175', halo: 7, haloA: 0.55 }, glint: 0.55, refl: 0.6, glintRgb: '255,205,150', dock: 0.5,
      gl: { haze: 0.18, sway: 0, thr: 0.7, b1: 0.5, b2: 0.5, rays: 0.55, vig: 0.32 },
      lit: { dir: [0.45, 0.52, 0.72], key: [0.98, 0.84, 0.66], amb: [0.42, 0.28, 0.4], rim: [1, 0.5, 0.5], night: 0.8 },
    },
    // moonrise over a hidden cove: indigo overhead, violet and rose down to a peach horizon
    sirensong: {
      sky: [[0, '#121838'], [0.38, '#33296a'], [0.7, '#8e5488'], [0.9, '#e2908a'], [1, '#f6c29c']],
      water: [[0, '#c08aa6'], [0.15, '#4a4c8e'], [0.55, '#1a2452'], [1, '#070b22']],
      light: { x: 0.62, y: 0.34, r: 0.07, rgb: '255,246,230', halo: 6, haloA: 0.36 }, glint: 0.62, refl: 0.56, glintRgb: '230,240,255', dock: 0.35,
      gl: { haze: 0.18, sway: 0, thr: 0.86, b1: 0.38, b2: 0.32, rays: 0.3, vig: 0.28 },
      lit: { dir: [0.4, 0.5, 0.76], key: [0.94, 0.9, 0.98], amb: [0.42, 0.4, 0.58], rim: [0.6, 1, 0.92], night: 0.7 },
    },
    // a primeval dawn inside a drowned volcano: smoky violet overhead, ember and gold down to the crater's rim,
    // and a jade lake, warm from below
    emberfern: {
      sky: [[0, '#1e2342'], [0.36, '#4e3459'], [0.66, '#b04f45'], [0.88, '#f38c48'], [1, '#ffcf86']],
      water: [[0, '#eaa06c'], [0.15, '#3d8678'], [0.55, '#134c46'], [1, '#051e1d']],
      light: { x: 0.3, y: 0.16, r: 0.07, rgb: '255,206,150', halo: 9, haloA: 0.55 }, glint: 0.62, refl: 0.52, glintRgb: '255,214,168', dock: 0.3,
      gl: { haze: 0.3, sway: 0.7, thr: 0.74, b1: 0.52, b2: 0.46, rays: 0.62, vig: 0.28 },
      lit: { dir: [-0.62, 0.35, 0.7], key: [1, 0.8, 0.6], amb: [0.44, 0.44, 0.46], rim: [1, 0.66, 0.42], night: 0.25 },
    },
  };

  function layout(w, h) {
    const portrait = h > w * 1.05;
    const horizon = Math.round(h * (portrait ? 0.42 : 0.47));
    const m = Math.min(w, h);
    return {
      w, h, m, portrait, horizon,
      bob: { x: w * (portrait ? 0.62 : 0.6), y: horizon + (h - horizon) * (portrait ? 0.3 : 0.33) },
      rodBase: { x: -m * 0.03, y: h + m * 0.04 },
      rodTip: { x: portrait ? w * 0.4 : Math.min(w * 0.33, 560), y: portrait ? h * 0.5 : h * 0.42 },
    };
  }

  /* ---------- glow sprite cache ---------- */
  const sprites = {};
  function glowSprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = rg(x, 32, 32, 0, 32, [[0, `rgba(${rgb},1)`], [0.25, `rgba(${rgb},0.55)`], [1, `rgba(${rgb},0)`]]);
    x.fillRect(0, 0, 64, 64);
    sprites[rgb] = c;
    return c;
  }
  function glow(ctx, rgb, x, y, r, a) {
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- static background painters ---------- */
  function ridge(x, L, baseY, amp, seed, freq, fill, sharp) {
    const a = noise1(seed, freq), b = noise1(seed + 13, freq * 3);
    x.beginPath(); x.moveTo(0, L.horizon + 1);
    for (let px = 0; px <= L.w + 4; px += 4) {
      const u = px / L.w;
      let v = a(u) * 0.72 + b(u) * 0.28;
      if (sharp) v = Math.pow(1 - Math.abs(Math.sin(u * freq * 2.2 + seed)) * 0.5 - 0.5 + v, 1.2);
      x.lineTo(px, baseY - v * amp);
    }
    x.lineTo(L.w, L.horizon + 1); x.closePath();
    x.fillStyle = fill; x.fill();
  }

  function celestial(x, L, P, opts = {}) {
    const cx = P.light.x * L.w, cy = L.horizon - P.light.y * L.horizon, r = P.light.r * L.m;
    if (GLB) {
      x.beginPath(); x.arc(cx, cy, r, 0, TAU);
      x.fillStyle = opts.disc || `rgba(${P.light.rgb},0.96)`;
      x.fill();
      return { cx, cy, r };
    }
    x.fillStyle = rg(x, cx, cy, 0, r * (opts.halo || 9), [[0, `rgba(${P.light.rgb},${opts.haloA ?? 0.5})`], [0.3, `rgba(${P.light.rgb},${(opts.haloA ?? 0.5) * 0.3})`], [1, `rgba(${P.light.rgb},0)`]]);
    x.fillRect(0, 0, L.w, L.horizon);
    x.beginPath(); x.arc(cx, cy, r, 0, TAU);
    x.fillStyle = opts.disc || `rgba(${P.light.rgb},0.96)`;
    x.fill();
    return { cx, cy, r };
  }

  function stars(x, L, n, seed, maxY, a = 0.8) {
    const rnd = seeded(seed);
    for (let i = 0; i < n; i++) {
      const sx = rnd() * L.w, sy = rnd() * maxY, r = 0.4 + rnd() * 1.2;
      x.fillStyle = `rgba(255,250,240,${(0.25 + rnd() * 0.75) * a})`;
      x.beginPath(); x.arc(sx, sy, r, 0, TAU); x.fill();
    }
  }

  function willow(x, cx, groundY, s, seed, mk) {
    const rnd = seeded(seed);
    x.save();
    x.fillStyle = '#3d4a3d';
    x.beginPath();
    x.moveTo(cx - s * 0.06, groundY);
    x.quadraticCurveTo(cx - s * 0.02, groundY - s * 0.4, cx + s * 0.02, groundY - s * 0.78);
    x.lineTo(cx + s * 0.06, groundY - s * 0.76);
    x.quadraticCurveTo(cx + s * 0.04, groundY - s * 0.4, cx + s * 0.07, groundY);
    x.closePath(); x.fill();
    for (let i = 0; i < 10; i++) {
      x.fillStyle = `rgba(${60 + rnd() * 30},${100 + rnd() * 30},${80 + rnd() * 20},${0.55 + rnd() * 0.3})`;
      x.beginPath(); x.arc(cx + (rnd() - 0.5) * s * 0.9, groundY - s * (0.72 + (rnd() - 0.5) * 0.2), s * (0.14 + rnd() * 0.12), 0, TAU); x.fill();
    }
    for (let i = 0; i < 90; i++) {
      const sx = cx + (rnd() - 0.5) * s * 1.15, sy = groundY - s * (0.6 + rnd() * 0.22);
      const ex = sx + (rnd() - 0.5) * s * 0.1 + s * 0.03, ey = groundY - rnd() * s * 0.16;
      x.strokeStyle = `rgba(${70 + rnd() * 40},${110 + rnd() * 40},${80 + rnd() * 25},${0.35 + rnd() * 0.45})`;
      x.lineWidth = 0.8 + rnd() * 2.2;
      x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + s * 0.06, (sy + ey) / 2, ex, ey); x.stroke();
      if (mk) {
        mk.strokeStyle = lg(mk, sx, sy, ex, ey, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.95)']]);
        mk.lineWidth = 6 + rnd() * 4;
        mk.beginPath(); mk.moveTo(sx, sy); mk.quadraticCurveTo(sx + s * 0.06, (sy + ey) / 2, ex, ey); mk.stroke();
      }
    }
    if (mk) {
      mk.fillStyle = 'rgba(255,255,255,0.18)';
      mk.beginPath(); mk.ellipse(cx, groundY - s * 0.72, s * 0.6, s * 0.2, 0, 0, TAU); mk.fill();
    }
    x.restore();
  }

  function palm(x, bx, by, s, lean, col, mk) {
    x.strokeStyle = col; x.lineWidth = s * 0.06; x.lineCap = 'round';
    const tx = bx + lean * s, ty = by - s;
    x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + lean * s * 0.2, by - s * 0.6, tx, ty); x.stroke();
    x.fillStyle = col;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.5;
      const ex = tx + Math.cos(a) * s * 0.55, ey = ty + Math.sin(a) * s * 0.3 + s * 0.18;
      x.beginPath(); x.moveTo(tx, ty);
      x.quadraticCurveTo((tx + ex) / 2, ty - s * 0.18, ex, ey);
      x.quadraticCurveTo((tx + ex) / 2, ty - s * 0.06, tx, ty);
      x.fill();
    }
    if (mk) {
      mk.fillStyle = 'rgba(255,255,255,0.9)';
      mk.beginPath(); mk.ellipse(tx, ty + s * 0.08, s * 0.65, s * 0.32, 0, 0, TAU); mk.fill();
    }
  }

  /* ---------- Emberfern Caldera ---------- */
  // the smoking cone far across the caldera: its crater (x, y), half its width at the foot
  function cone(L) {
    const h = L.h, H = L.horizon;
    return { x: L.w * (L.portrait ? 0.72 : 0.68), y: H - h * (L.portrait ? 0.19 : 0.25), w: Math.max(L.w * (L.portrait ? 0.46 : 0.3), h * 0.42) };
  }
  // the crest of the crater's far wall at u (0 left .. 1 right)
  let efN = null;
  function wallY(L, u) {
    efN = efN || [noise1(87, 7), noise1(88, 23)];
    return L.horizon - L.h * (0.034 + 0.05 * efN[0](clamp01(u)) + 0.014 * efN[1](clamp01(u))) * (L.portrait ? 0.8 : 1);
  }
  // where the waterfall pours over the far wall
  const fall = L => { const u = L.portrait ? 0.4 : 0.46; return { x: u * L.w, top: wallY(L, u) + 1, bot: L.horizon }; };
  /* A tree fern: a slim scarred trunk, a crown of long arching fronds, each lined with leaflets; lit on its
     sunward side. mk: the GPU's sway mask (the fronds stir, the trunk stands). */
  function treeFern(x, bx, by, s, lean, seed, mk) {
    const rnd = seeded(seed), tx = bx + lean * s, ty = by - s;
    x.lineCap = 'round';
    x.strokeStyle = '#231a16'; x.lineWidth = s * 0.05;
    x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + lean * s * 0.15, by - s * 0.55, tx, ty); x.stroke();
    x.strokeStyle = 'rgba(255,170,110,0.25)'; x.lineWidth = s * 0.012;
    x.beginPath(); x.moveTo(bx - s * 0.018, by); x.quadraticCurveTo(bx + lean * s * 0.15 - s * 0.018, by - s * 0.55, tx - s * 0.016, ty); x.stroke();
    // the old frond scars, ringing the trunk
    x.strokeStyle = 'rgba(10,6,4,0.5)'; x.lineWidth = Math.max(1, s * 0.008);
    for (let k = 0.1; k < 0.92; k += 0.07) {
      const px = bx + (tx - bx) * k + lean * s * 0.15 * (1 - Math.abs(k - 0.5) * 2) * 0.5, py = by + (ty - by) * k;
      x.beginPath(); x.moveTo(px - s * 0.022, py); x.lineTo(px + s * 0.022, py - s * 0.008); x.stroke();
    }
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.3 + (rnd() - 0.5) * 0.12, len = s * (0.4 + rnd() * 0.16), ca = Math.cos(a);
      const P0 = [tx, ty], P1 = [tx + ca * len * 0.55, ty + Math.sin(a) * len * 0.75], P2 = [tx + ca * len, ty + Math.sin(a) * len * 0.2 + len * 0.42 * Math.abs(ca) + len * 0.12];
      const at = k => [P0[0] * (1 - k) * (1 - k) + 2 * P1[0] * k * (1 - k) + P2[0] * k * k, P0[1] * (1 - k) * (1 - k) + 2 * P1[1] * k * (1 - k) + P2[1] * k * k];
      const lit = ca < 0 ? 0.3 : 0;
      x.strokeStyle = '#1c2a1a'; x.lineWidth = Math.max(1, s * 0.01);
      x.beginPath(); x.moveTo(...P0); x.quadraticCurveTo(...P1, ...P2); x.stroke();
      for (let k = 0.12; k < 0.98; k += 0.05) {
        const [px, py] = at(k), [qx, qy] = at(k + 0.02), dx = qx - px, dy = qy - py, dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, ll = s * 0.075 * (1 - k * 0.72);
        for (const sd of [-1, 1]) {
          x.strokeStyle = sd < 0 && lit ? `rgba(${70 + 60 * lit},${86 + 40 * lit},${46},0.95)` : '#1f3220';
          x.lineWidth = Math.max(1, s * 0.012 * (1 - k * 0.5));
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + (nx * sd + dx / dl * 0.5) * ll, py + (ny * sd + dy / dl * 0.5) * ll); x.stroke();
        }
      }
      if (mk) { mk.strokeStyle = 'rgba(255,255,255,0.9)'; mk.lineWidth = s * 0.08; mk.beginPath(); mk.moveTo(...at(0.25)); mk.quadraticCurveTo(...P1, ...P2); mk.stroke(); }
    }
    // a few young fronds still curled tight
    for (let i = 0; i < 2; i++) {
      const fx = tx + (i ? 1 : -1) * s * 0.03, fy = ty - s * 0.05;
      x.strokeStyle = '#3a4a26'; x.lineWidth = Math.max(1, s * 0.012);
      x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(fx, fy - s * 0.05, fx + (i ? 1 : -1) * s * 0.02, fy - s * 0.08); x.stroke();
      x.beginPath(); x.arc(fx + (i ? 1 : -1) * s * 0.03, fy - s * 0.08, s * 0.014, 0, TAU); x.stroke();
    }
  }
  // giant horsetails: jointed green stems with whorls at each node
  function horsetails(x, cx, by, s, n, seed, mk) {
    const rnd = seeded(seed);
    for (let i = 0; i < n; i++) {
      const bx = cx + (rnd() - 0.5) * s * 0.6, hgt = s * (0.45 + rnd() * 0.55), lean = (rnd() - 0.5) * 0.12;
      x.strokeStyle = '#26361e'; x.lineWidth = Math.max(1.2, s * 0.022); x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + lean * hgt, by - hgt); x.stroke();
      for (let k = 0.12; k < 0.95; k += 0.11) {
        const px = bx + lean * hgt * k, py = by - hgt * k, w = s * 0.07 * (1 - k * 0.6);
        x.strokeStyle = 'rgba(30,44,24,0.9)'; x.lineWidth = Math.max(0.8, s * 0.006);
        x.beginPath(); x.moveTo(px - w, py + w * 0.5); x.lineTo(px, py); x.lineTo(px + w, py + w * 0.5); x.stroke();
      }
      x.fillStyle = '#4a4a26'; x.beginPath(); x.ellipse(bx + lean * hgt, by - hgt - s * 0.02, s * 0.012, s * 0.03, lean, 0, TAU); x.fill();
      if (mk) { mk.strokeStyle = 'rgba(255,255,255,0.5)'; mk.lineWidth = s * 0.03; mk.beginPath(); mk.moveTo(bx + lean * hgt * 0.5, by - hgt * 0.5); mk.lineTo(bx + lean * hgt, by - hgt); mk.stroke(); }
    }
  }
  // a cluster of basalt columns standing in the water: hexagonal, their tops catching the dawn
  function basalt(x, cx, base, w, hgt, seed) {
    // columns of basalt packed side by side, each a six-sided prism: a lit face toward the sun on the left,
    // a face toward us and one in shadow; their flat tops step up and down in a mound, cracked across
    const rnd = seeded(seed), n = 11, cw = w / n, cols = [];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; cols.push({ x: cx - w / 2 + (i + 0.5) * cw, h: hgt * (0.28 + 0.72 * Math.pow(1 - Math.abs(u) * 0.85, 1.6) * (0.72 + rnd() * 0.32)) }); }
    for (const c of cols) {
      const top = base - c.h, l = c.x - cw / 2, cap = cw * 0.3;
      x.fillStyle = '#6a4650'; x.fillRect(l, top, cw * 0.3, c.h + 2);
      x.fillStyle = '#3c2a36'; x.fillRect(l + cw * 0.3, top, cw * 0.44, c.h + 2);
      x.fillStyle = '#1e1620'; x.fillRect(l + cw * 0.74, top, cw * 0.26 + 0.5, c.h + 2);
      // the joints across it, each a little out of true
      x.strokeStyle = 'rgba(10,6,10,0.55)'; x.lineWidth = 1;
      for (let y = top + cap + c.h * (0.12 + rnd() * 0.1); y < base - 4; y += c.h * (0.16 + rnd() * 0.18)) { x.beginPath(); x.moveTo(l, y); x.lineTo(l + cw * 0.3, y + (rnd() - 0.5) * 2); x.lineTo(l + cw, y + (rnd() - 0.5) * 3); x.stroke(); }
      x.beginPath(); x.moveTo(l, top); x.lineTo(l, base); x.stroke();
      // the flat hexagonal top, seen from just above, lit gold at its front edge
      x.beginPath(); x.moveTo(l, top); x.lineTo(l + cw * 0.22, top - cap * 0.5); x.lineTo(l + cw * 0.8, top - cap * 0.5); x.lineTo(l + cw, top); x.lineTo(l + cw * 0.74, top + cap * 0.35); x.lineTo(l + cw * 0.3, top + cap * 0.35); x.closePath();
      x.fillStyle = '#8c5e5a'; x.fill();
      x.strokeStyle = 'rgba(255,196,146,0.6)'; x.beginPath(); x.moveTo(l, top); x.lineTo(l + cw * 0.3, top + cap * 0.35); x.lineTo(l + cw * 0.74, top + cap * 0.35); x.stroke();
    }
    // moss and little ferns in the joints, and the dark line where the water wets them
    x.fillStyle = 'rgba(70,100,56,0.6)';
    for (let i = 0; i < 16; i++) { const c = cols[Math.floor(rnd() * n)]; x.beginPath(); x.ellipse(c.x + (rnd() - 0.5) * cw * 0.8, base - rnd() * c.h * 0.85, cw * 0.2, cw * 0.07, 0, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(cx - w / 2, base - h0(hgt), w, h0(hgt));
  }
  const h0 = hgt => Math.max(3, hgt * 0.04);

  function spire(x, cx, base, width, height, seed) {
    const rnd = seeded(seed);
    const pts = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const wob = (rnd() - 0.5) * width * 0.18;
      pts.push([k, width * (0.5 - k * 0.22) + wob]);
    }
    x.beginPath();
    x.moveTo(cx - pts[0][1], base);
    for (const [k, hw] of pts) x.lineTo(cx - hw, base - k * height);
    x.quadraticCurveTo(cx, base - height - width * 0.4, cx + pts[steps][1], base - height);
    for (let i = steps; i >= 0; i--) x.lineTo(cx + pts[i][1], base - pts[i][0] * height);
    x.closePath();
    x.fillStyle = lg(x, cx - width / 2, 0, cx + width / 2, 0, [[0, '#ffc1b4'], [0.45, '#f28d97'], [1, '#b44d72']]);
    x.fill();
    x.save(); x.clip();
    for (let i = 0; i < 22; i++) {
      x.fillStyle = `rgba(150,40,80,${0.15 + rnd() * 0.2})`;
      x.beginPath(); x.ellipse(cx + (rnd() - 0.5) * width, base - rnd() * height, 1 + rnd() * width * 0.05, 1 + rnd() * width * 0.04, 0, 0, TAU); x.fill();
    }
    for (let i = 0; i < 5; i++) {
      x.strokeStyle = 'rgba(255,220,210,0.25)'; x.lineWidth = 1.5;
      const yy = base - (0.15 + i * 0.17) * height;
      x.beginPath(); x.moveTo(cx - width, yy); x.quadraticCurveTo(cx, yy - 6, cx + width, yy + 2); x.stroke();
    }
    x.restore();
  }

  function pagoda(x, cx, by, s, col) {
    x.fillStyle = col;
    let y = by, w = s * 0.5;
    for (let i = 0; i < 5; i++) {
      const bodyH = s * 0.1, roofH = s * 0.05;
      x.fillRect(cx - w * 0.36, y - bodyH, w * 0.72, bodyH);
      x.fillStyle = 'rgba(255,190,110,0.85)';
      for (let k = -1; k <= 1; k++) x.fillRect(cx + k * w * 0.18 - s * 0.008, y - bodyH * 0.7, s * 0.016, bodyH * 0.4);
      x.fillStyle = col;
      y -= bodyH;
      x.beginPath();
      x.moveTo(cx - w * 0.62, y + roofH * 0.2);
      x.quadraticCurveTo(cx - w * 0.4, y - roofH * 0.2, cx - w * 0.3, y - roofH);
      x.lineTo(cx + w * 0.3, y - roofH);
      x.quadraticCurveTo(cx + w * 0.4, y - roofH * 0.2, cx + w * 0.62, y + roofH * 0.2);
      x.closePath(); x.fill();
      y -= roofH;
      w *= 0.8;
    }
    x.fillRect(cx - s * 0.006, y - s * 0.12, s * 0.012, s * 0.12);
  }

  /* Sirensong Cove: a sea stack (a pillar of rock standing in the sea), lit along one edge by the moon. */
  function seaStack(x, cx, base, w, h, seed, rimLeft) {
    const rnd = seeded(seed), L = [], R = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10, hw = w * (0.5 - k * 0.14) * (1 + (rnd() - 0.5) * 0.16);
      L.push([cx - hw + (rnd() - 0.5) * w * 0.05, base - k * h]); R.push([cx + hw + (rnd() - 0.5) * w * 0.05, base - k * h]);
    }
    const path = () => {
      x.beginPath(); x.moveTo(L[0][0], L[0][1]);
      for (const p of L) x.lineTo(p[0], p[1]);
      x.quadraticCurveTo(cx - w * 0.1, base - h - w * 0.16, cx + w * 0.12, base - h - w * 0.06);
      x.lineTo(R[10][0], R[10][1]);
      for (let i = 10; i >= 0; i--) x.lineTo(R[i][0], R[i][1]);
      x.closePath();
    };
    path();
    x.fillStyle = lg(x, cx - w * 0.6, 0, cx + w * 0.6, 0, rimLeft ? [[0, '#5c5690'], [0.18, '#2c2856'], [1, '#161432']] : [[0, '#161432'], [0.82, '#2c2856'], [1, '#5c5690']]);
    x.fill();
    x.save(); path(); x.clip();
    // strata, and a few pale streaks of salt
    for (let i = 1; i < 9; i++) { x.strokeStyle = `rgba(150,140,210,${0.1 + rnd() * 0.1})`; x.lineWidth = 1; const y = base - h * (i / 9) + (rnd() - 0.5) * 6; x.beginPath(); x.moveTo(cx - w, y); x.quadraticCurveTo(cx, y - 4 + rnd() * 8, cx + w, y + (rnd() - 0.5) * 6); x.stroke(); }
    x.fillStyle = lg(x, 0, base - h * 0.12, 0, base, [[0, 'rgba(10,10,30,0)'], [1, 'rgba(10,10,30,0.5)']]); x.fillRect(cx - w, base - h * 0.12, w * 2, h * 0.12 + 2);
    x.restore();
    // the moonlit edge
    x.strokeStyle = 'rgba(200,196,255,0.55)'; x.lineWidth = 1.6;
    x.beginPath(); const E = rimLeft ? L : R; x.moveTo(E[1][0], E[1][1]); for (const p of E.slice(1)) x.lineTo(p[0], p[1]); x.stroke();
    // a tuft of grass on top
    x.fillStyle = '#1c2a32';
    for (let i = 0; i < 6; i++) { const gx = cx - w * 0.2 + i * w * 0.08; x.beginPath(); x.moveTo(gx, base - h - w * 0.04); x.lineTo(gx + w * 0.03, base - h - w * (0.16 + rnd() * 0.08)); x.lineTo(gx + w * 0.06, base - h - w * 0.04); x.fill(); }
  }
  /* A broken colonnade of white marble, sunk to its knees in the cove. */
  function colonnade(x, x0, base, colW, H, heights, seed) {
    const rnd = seeded(seed);
    heights.forEach((hk, i) => {
      if (hk <= 0) return;
      const cx = x0 + i * colW * 3.1, h = H * hk, w = colW;
      const broken = hk < 0.95;
      x.beginPath(); x.moveTo(cx - w / 2, base + 1); x.lineTo(cx - w / 2, base - h);
      if (broken) { x.lineTo(cx - w * 0.2, base - h - w * 0.4); x.lineTo(cx + w * 0.05, base - h + w * 0.15); x.lineTo(cx + w / 2, base - h - w * 0.2); }
      else x.lineTo(cx + w / 2, base - h);
      x.lineTo(cx + w / 2, base + 1); x.closePath();
      x.fillStyle = lg(x, cx - w / 2, 0, cx + w / 2, 0, [[0, '#8a82b2'], [0.45, '#d8d0ea'], [0.75, '#f4eefa'], [1, '#b4aad0']]); x.fill();
      x.strokeStyle = 'rgba(90,80,130,0.35)'; x.lineWidth = 0.8;
      for (let k = 1; k < 4; k++) { const fx = cx - w / 2 + (w * k) / 4; x.beginPath(); x.moveTo(fx, base); x.lineTo(fx, base - h + w * 0.3); x.stroke(); }
      if (!broken) {
        // its capital
        x.fillStyle = '#ece6f6'; x.fillRect(cx - w * 0.75, base - h - w * 0.35, w * 1.5, w * 0.35);
        x.fillStyle = 'rgba(90,80,130,0.35)'; x.fillRect(cx - w * 0.75, base - h - w * 0.05, w * 1.5, w * 0.06);
      }
      // weed and wet stone at the waterline
      x.fillStyle = 'rgba(40,60,70,0.55)'; x.fillRect(cx - w / 2, base - h * 0.12 * (0.6 + rnd() * 0.6), w, h * 0.12 + 1);
    });
    // a fallen lintel resting across two standing columns
    const a = heights.findIndex(h2 => h2 >= 0.95), b2 = heights.findIndex((h2, i) => i > a && h2 >= 0.95);
    if (a >= 0 && b2 > a) {
      const xa = x0 + a * colW * 3.1, xb = x0 + b2 * colW * 3.1, y = base - H * Math.min(heights[a], heights[b2]) - colW * 0.35;
      x.fillStyle = lg(x, 0, y - colW * 0.7, 0, y, [[0, '#f6f0fc'], [1, '#a89ec8']]);
      x.fillRect(xa - colW * 0.9, y - colW * 0.7, xb - xa + colW * 1.8, colW * 0.7);
      x.strokeStyle = 'rgba(90,80,130,0.4)'; x.lineWidth = 1; x.strokeRect(xa - colW * 0.9, y - colW * 0.7, xb - xa + colW * 1.8, colW * 0.7);
    }
  }
  /* The lighthouse on the headland: where its lamp is, for the beam drawn live in the sky. */
  const lamp = L => { const s = Math.max(26, Math.min(L.h * 0.085, L.w * 0.1)); return { x: L.w * (L.portrait ? 0.9 : 0.885), y: L.horizon - L.h * 0.115 - s, s }; };

  const BG = {
    mistwillow(x, L, P, mk) {
      celestial(x, L, P, { halo: 10, haloA: 0.6 });
      ridge(x, L, L.horizon - L.h * 0.02, L.h * 0.12, 5, 5, 'rgba(150,178,186,0.75)');
      ridge(x, L, L.horizon, L.h * 0.07, 9, 8, 'rgba(116,152,140,0.9)');
      ridge(x, L, L.horizon + 1, L.h * 0.025, 21, 30, '#5e8470');
      const s = Math.max(150, Math.min(L.m * 0.55, 420));
      willow(x, -s * 0.1, L.horizon + 2, s, 3, mk);
      willow(x, L.w + s * 0.12, L.horizon + 2, s * 1.1, 7, mk);
      if (!L.portrait) willow(x, L.w * 0.2, L.horizon + 1, s * 0.45, 11, mk);
    },
    lanternfen(x, L, P, mk) {
      stars(x, L, 50, 4, L.horizon * 0.5, 0.7);
      const c = celestial(x, L, P, { halo: 12, haloA: 0.55 });
      x.fillStyle = 'rgba(255,140,110,0.35)'; x.fillRect(0, c.cy - 1, L.w, 2);
      ridge(x, L, L.horizon, L.h * 0.05, 3, 6, 'rgba(90,50,90,0.65)');
      const rnd = seeded(12);
      x.fillStyle = '#251a35';
      for (let px = -10; px < L.w + 10; px += 6 + rnd() * 10) {
        const th = L.h * (0.03 + rnd() * 0.1), tw = 4 + rnd() * 8;
        x.beginPath(); x.moveTo(px - tw, L.horizon + 1);
        x.quadraticCurveTo(px - tw * 0.3, L.horizon - th * 0.6, px, L.horizon - th);
        x.quadraticCurveTo(px + tw * 0.3, L.horizon - th * 0.6, px + tw, L.horizon + 1);
        x.fill();
        if (mk) {
          mk.fillStyle = lg(mk, 0, L.horizon - th, 0, L.horizon, [[0, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]);
          mk.beginPath(); mk.moveTo(px - tw, L.horizon); mk.lineTo(px, L.horizon - th - 2); mk.lineTo(px + tw, L.horizon); mk.closePath(); mk.fill();
        }
      }
      ridge(x, L, L.horizon + 1, L.h * 0.02, 33, 40, '#1a1227');
    },
    coralspire(x, L, P, mk) {
      celestial(x, L, P, { halo: 14, haloA: 0.55 });
      x.fillStyle = lg(x, 0, L.horizon - L.h * 0.05, 0, L.horizon, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.45)']]);
      x.fillRect(0, L.horizon - L.h * 0.05, L.w, L.h * 0.05);
      const ix = L.w * 0.45, iw = L.w * 0.16;
      x.fillStyle = '#4f9f8f';
      x.beginPath(); x.ellipse(ix, L.horizon + 1, iw, L.h * 0.02, 0, Math.PI, TAU); x.fill();
      const ps = Math.max(26, L.m * 0.08);
      palm(x, ix - iw * 0.3, L.horizon - L.h * 0.012, ps, -0.25, '#2f7268', mk);
      palm(x, ix + iw * 0.1, L.horizon - L.h * 0.016, ps * 1.2, 0.18, '#2f7268', mk);
      palm(x, ix + iw * 0.45, L.horizon - L.h * 0.008, ps * 0.8, 0.3, '#2f7268', mk);
      const sw = Math.max(26, L.m * 0.07);
      spire(x, L.w * 0.07, L.horizon + 2, sw * 1.2, L.h * 0.27, 2);
      spire(x, L.w * 0.17, L.horizon + 2, sw * 0.8, L.h * 0.16, 3);
      spire(x, L.w * 0.84, L.horizon + 2, sw, L.h * 0.22, 4);
      spire(x, L.w * 0.95, L.horizon + 2, sw * 1.3, L.h * 0.3, 5);
      spire(x, L.w * 0.29, L.horizon + 2, sw * 0.45, L.h * 0.06, 6);
      spire(x, L.w * 0.7, L.horizon + 2, sw * 0.5, L.h * 0.08, 8);
    },
    frostveil(x, L, P) {
      stars(x, L, 160, 8, L.horizon * 0.85, 1);
      celestial(x, L, P, { halo: 8, haloA: 0.35 });
      const a = noise1(4, 7);
      x.beginPath(); x.moveTo(0, L.horizon + 1);
      for (let px = 0; px <= L.w + 6; px += 6) {
        const u = px / L.w;
        const peaks = Math.abs(Math.sin(u * 9.5 + 1.2)) * 0.55 + a(u) * 0.45;
        x.lineTo(px, L.horizon - peaks * L.h * 0.14);
      }
      x.lineTo(L.w, L.horizon + 1); x.closePath();
      x.fillStyle = lg(x, 0, L.horizon - L.h * 0.14, 0, L.horizon, [[0, '#dfeaf6'], [0.35, '#8fb0cc'], [1, '#1e3e5e']]);
      x.fill();
      const cliff = (pts, light) => {
        x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts.slice(1)) x.lineTo(p[0], p[1]);
        x.closePath();
        x.fillStyle = lg(x, 0, pts[0][1], 0, L.horizon, [[0, light], [0.5, '#9cc0de'], [1, '#365f86']]);
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 1;
        for (let i = 1; i < pts.length - 2; i++) { x.beginPath(); x.moveTo(pts[i][0], pts[i][1]); x.lineTo(pts[i][0] + (i % 2 ? 12 : -8), L.horizon); x.stroke(); }
      };
      const H = L.horizon, h = L.h;
      cliff([[0, H - h * 0.36], [L.w * 0.06, H - h * 0.33], [L.w * 0.1, H - h * 0.22], [L.w * 0.16, H - h * 0.18], [L.w * 0.2, H - h * 0.08], [L.w * 0.27, H - h * 0.02], [L.w * 0.3, H + 1], [0, H + 1]], '#f4fbff');
      cliff([[L.w, H - h * 0.3], [L.w * 0.95, H - h * 0.29], [L.w * 0.9, H - h * 0.17], [L.w * 0.85, H - h * 0.12], [L.w * 0.8, H - h * 0.04], [L.w * 0.76, H + 1], [L.w, H + 1]], '#eef7ff');
    },
    dragonmere(x, L, P) {
      stars(x, L, 70, 6, L.horizon * 0.6, 0.6);
      const c = celestial(x, L, P, { halo: 7, haloA: 0.55, disc: '#fff0d2' });
      x.save();
      x.beginPath(); x.arc(c.cx, c.cy, c.r, 0, TAU); x.clip();
      x.fillStyle = 'rgba(214,170,120,0.25)';
      const rnd = seeded(77);
      for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(c.cx + (rnd() - 0.5) * c.r * 1.4, c.cy + (rnd() - 0.5) * c.r * 1.4, c.r * (0.08 + rnd() * 0.16), 0, TAU); x.fill(); }
      x.restore();
      x.fillStyle = 'rgba(40,10,40,0.55)';
      x.beginPath(); x.ellipse(c.cx - c.r * 0.4, c.cy + c.r * 0.35, c.r * 1.8, c.r * 0.12, -0.05, 0, TAU); x.fill();
      x.beginPath(); x.ellipse(c.cx + c.r * 0.9, c.cy - c.r * 0.2, c.r * 1.2, c.r * 0.08, 0.04, 0, TAU); x.fill();
      ridge(x, L, L.horizon - L.h * 0.04, L.h * 0.2, 14, 4, 'rgba(92,34,74,0.75)', true);
      ridge(x, L, L.horizon - L.h * 0.01, L.h * 0.1, 18, 7, 'rgba(58,20,52,0.92)');
      // temple cliff
      const cw = L.portrait ? L.w * 0.34 : L.w * 0.22, top = L.horizon - L.h * 0.12;
      x.fillStyle = '#1c0a20';
      x.beginPath(); x.moveTo(0, L.horizon + 1); x.lineTo(0, top);
      x.quadraticCurveTo(cw * 0.5, top - L.h * 0.012, cw * 0.78, top + L.h * 0.02);
      x.quadraticCurveTo(cw * 0.95, L.horizon - L.h * 0.04, cw * 1.1, L.horizon + 1); x.closePath(); x.fill();
      pagoda(x, cw * 0.42, top + 2, Math.max(70, L.h * 0.2), '#170819');
    },
    sirensong(x, L, P) {
      stars(x, L, 110, 21, L.horizon * 0.62, 0.85);
      const c = celestial(x, L, P, { halo: 6, haloA: 0.36, disc: '#fff7ea' });
      // the moon's face: soft grey seas and a pearl rim
      x.save(); x.beginPath(); x.arc(c.cx, c.cy, c.r, 0, TAU); x.clip();
      const rnd = seeded(91);
      x.fillStyle = 'rgba(186,176,210,0.17)';
      for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(c.cx + (rnd() - 0.45) * c.r * 1.2, c.cy + (rnd() - 0.5) * c.r * 1.1, c.r * (0.12 + rnd() * 0.2), c.r * (0.1 + rnd() * 0.14), rnd() * 3, 0, TAU); x.fill(); }
      x.fillStyle = rg(x, c.cx + c.r * 0.3, c.cy - c.r * 0.3, 0, c.r * 1.2, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
      x.restore();
      // a rose glow along the far horizon, and the faint low islands far out
      x.fillStyle = lg(x, 0, L.horizon - L.h * 0.07, 0, L.horizon, [[0, 'rgba(255,190,170,0)'], [1, 'rgba(255,196,176,0.32)']]);
      x.fillRect(0, L.horizon - L.h * 0.07, L.w, L.h * 0.07);
      ridge(x, L, L.horizon, L.h * 0.03, 41, 5, 'rgba(110,84,140,0.5)');
      const H = L.horizon, h = L.h, W = L.w;
      // the headland on the right, its lighthouse on the point
      x.beginPath(); x.moveTo(W * 0.7, H + 1);
      x.bezierCurveTo(W * 0.76, H - h * 0.03, W * 0.8, H - h * 0.1, W * 0.86, H - h * 0.115);
      x.lineTo(W * 0.93, H - h * 0.13); x.quadraticCurveTo(W * 0.98, H - h * 0.14, W + 2, H - h * 0.16); x.lineTo(W + 2, H + 1); x.closePath();
      x.fillStyle = lg(x, W * 0.7, 0, W, 0, [[0, '#4e4a86'], [0.12, '#26234c'], [1, '#14122c']]); x.fill();
      x.strokeStyle = 'rgba(200,196,255,0.45)'; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(W * 0.7, H + 1); x.bezierCurveTo(W * 0.76, H - h * 0.03, W * 0.8, H - h * 0.1, W * 0.86, H - h * 0.115); x.stroke();
      const lp = lamp(L), ts = lp.s, tx = lp.x, tb = H - h * 0.118;
      // the tower: white and maroon bands, tapering to a gallery and the lamp room
      x.beginPath(); x.moveTo(tx - ts * 0.14, tb); x.lineTo(tx - ts * 0.09, tb - ts * 0.86); x.lineTo(tx + ts * 0.09, tb - ts * 0.86); x.lineTo(tx + ts * 0.14, tb); x.closePath();
      x.fillStyle = lg(x, tx - ts * 0.14, 0, tx + ts * 0.14, 0, [[0, '#f0eaf6'], [0.6, '#c8c0dc'], [1, '#8a82aa']]); x.fill();
      x.save(); x.clip(); x.fillStyle = 'rgba(120,34,52,0.9)';
      for (let k = 0; k < 3; k++) x.fillRect(tx - ts * 0.2, tb - ts * (0.18 + k * 0.26), ts * 0.4, ts * 0.11);
      x.restore();
      x.fillStyle = '#2a2440'; x.fillRect(tx - ts * 0.14, tb - ts * 0.9, ts * 0.28, ts * 0.05);
      x.fillStyle = '#ffe9b0'; x.fillRect(tx - ts * 0.075, tb - ts * 1.02, ts * 0.15, ts * 0.12);
      x.fillStyle = '#2a2440'; x.beginPath(); x.moveTo(tx - ts * 0.1, tb - ts * 1.02); x.quadraticCurveTo(tx, tb - ts * 1.16, tx + ts * 0.1, tb - ts * 1.02); x.closePath(); x.fill();
      // sea stacks and an arch on the left, and the sunken colonnade in the middle distance
      const sw = Math.max(24, L.m * 0.07);
      seaStack(x, W * 0.05, H + 2, sw * 1.5, h * (L.portrait ? 0.22 : 0.27), 4, false);
      seaStack(x, W * 0.17, H + 2, sw * 1.05, h * (L.portrait ? 0.13 : 0.16), 6, false);
      // the arch: a weathered span of rock with the sea worn right through it, the sky showing beneath
      const aw = W * (L.portrait ? 0.2 : 0.13), ax0 = W * (L.portrait ? 0.25 : 0.245), ab = H + 2, ah = h * (L.portrait ? 0.052 : 0.105);
      const ar = seeded(33), AP = (u, v, j = 0) => [ax0 + u * aw + (ar() - 0.5) * j * sw * 0.3, ab - v * ah + (ar() - 0.5) * j * sw * 0.2];
      const outer = [[-0.08, 0], [-0.04, 0.42], [0.03, 0.78], [0.12, 0.95], [0.3, 1], [0.48, 0.96], [0.66, 1.03], [0.84, 0.9], [0.95, 0.68], [1.02, 0.38], [1.08, 0]].map(([u, v]) => AP(u, v, v > 0 ? 1 : 0));
      const hole = [[0.3, 0], [0.31, 0.3], [0.4, 0.52], [0.53, 0.57], [0.64, 0.42], [0.69, 0]].map(([u, v]) => AP(u, v));
      const arch = () => { x.beginPath(); x.moveTo(outer[0][0], outer[0][1]); for (const q of outer) x.lineTo(q[0], q[1]); x.closePath(); through(x, hole, true); x.closePath(); };
      arch(); x.fillStyle = lg(x, ax0, 0, ax0 + aw, 0, [[0, '#16142f'], [0.6, '#29254f'], [1, '#4c4884']]); x.fill('evenodd');
      x.save(); arch(); x.clip('evenodd');
      for (let i = 1; i < 6; i++) { x.strokeStyle = 'rgba(150,140,210,0.14)'; x.lineWidth = 1; const y = ab - ah * (i / 6); x.beginPath(); x.moveTo(ax0 - sw, y); x.quadraticCurveTo(ax0 + aw / 2, y - 3, ax0 + aw + sw, y + 2); x.stroke(); }
      x.fillStyle = lg(x, 0, ab - ah * 0.15, 0, ab, [[0, 'rgba(10,10,30,0)'], [1, 'rgba(10,10,30,0.5)']]); x.fillRect(ax0 - sw, ab - ah * 0.15, aw + sw * 2, ah * 0.15 + 2);
      x.restore();
      x.strokeStyle = 'rgba(200,196,255,0.5)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(outer[6][0], outer[6][1]); for (const q of outer.slice(7)) x.lineTo(q[0], q[1]); x.stroke();
      colonnade(x, W * (L.portrait ? 0.5 : 0.44), H + 1, Math.max(4, L.m * 0.011), h * 0.075, [1, 0.62, 1, 0.38, 0.8, 0.2], 7);
    },
    emberfern(x, L, P, mk) {
      const W = L.w, h = L.h, H = L.horizon, rnd = seeded(71);
      stars(x, L, 46, 71, H * 0.3, 0.45);
      const c = celestial(x, L, P, { halo: 9, haloA: 0.55, disc: '#fff0d4' });
      // long bars of smoky cloud across the dawn, lit gold along their undersides
      for (let i = 0; i < 6; i++) {
        const y = H * (0.16 + i * 0.1 + rnd() * 0.04), cx = rnd() * W, w = W * (0.3 + rnd() * 0.4), hh = h * (0.007 + rnd() * 0.009);
        x.fillStyle = lg(x, 0, y - hh * 1.6, 0, y + hh * 1.6, [[0, 'rgba(90,60,96,0)'], [0.5, `rgba(104,62,90,${(0.28 + rnd() * 0.2).toFixed(2)})`], [1, `rgba(255,172,112,${(0.32 + rnd() * 0.2).toFixed(2)})`]]);
        x.beginPath(); x.ellipse(cx, y, w / 2, hh * 1.6, 0, 0, TAU); x.fill();
      }
      // the far volcano: a great dark cone, steep at the top and spreading at the foot, its sunward flank
      // catching the dawn; gullies and ridges running down it, a broken crater lip, old flows of black rock,
      // and a fresh ribbon of lava down the shadowed side
      const V = cone(L), vh = H - V.y, nA = noise1(91, 16), nB = noise1(92, 44);
      const flank = k => 1 - Math.pow(1 - clamp01(k), 1.9);
      const prof = u => {
        const a = Math.abs(u), q = (u + 1) / 2;
        // the crater: the far lip seen above the near one, broken lower on the right
        if (a < 0.085) return V.y + vh * (u < 0 ? 0.004 : 0.016) + vh * 0.012 * Math.sin((a / 0.085) * Math.PI);
        const k = (a - 0.085) / 0.915;
        return V.y + vh * (u < 0 ? 0 : 0.012) * (1 - k) + vh * flank(k) - (nA(q) - 0.5) * vh * 0.06 * (1 - k * 0.6) - (nB(q) - 0.5) * vh * 0.018;
      };
      const conePath = () => { x.beginPath(); x.moveTo(V.x - V.w, H + 1); for (let i = 0; i <= 240; i++) { const u = -1 + i / 120; x.lineTo(V.x + u * V.w, Math.min(H + 1, prof(u))); } x.lineTo(V.x + V.w, H + 1); x.closePath(); };
      conePath(); x.fillStyle = lg(x, V.x - V.w, 0, V.x + V.w, 0, [[0, '#7e4a4c'], [0.36, '#5e3442'], [0.5, '#3e2434'], [0.62, '#2e1c2a'], [1, '#24161f']]); x.fill();
      x.save(); conePath(); x.clip();
      // the gullies and ridges: lines down the fall of the slope, dark in the gully, lit on the ridge's sunward edge
      for (let i = 0; i < 34; i++) {
        const u0 = (rnd() - 0.5) * 0.2, spread = (u0 < 0 ? -1 : 1) * (0.25 + rnd() * 0.85), s0 = rnd() * 0.25, s1 = 0.55 + rnd() * 0.45, wob = noise1(100 + i, 6);
        const pts = [];
        for (let j = 0; j <= 18; j++) {
          const sg = s0 + (s1 - s0) * (j / 18), u = u0 + spread * sg + (wob(sg) - 0.5) * 0.07 * sg;
          pts.push([V.x + u * V.w, V.y + vh * (0.02 + 0.98 * flank(sg))]);
        }
        const lit = (pts[pts.length - 1][0] < V.x) ? 1 : 0.35, wd = 0.8 + rnd() * 1.6;
        x.lineWidth = wd; x.strokeStyle = `rgba(26,12,22,${(0.3 + rnd() * 0.25).toFixed(2)})`;
        x.beginPath(); pts.forEach(([px, py], j) => (j ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke();
        x.lineWidth = wd * 0.7; x.strokeStyle = `rgba(255,170,130,${(0.12 + 0.18 * lit * rnd()).toFixed(2)})`;
        x.beginPath(); pts.forEach(([px, py], j) => (j ? x.lineTo(px - wd * 1.2, py) : x.moveTo(px - wd * 1.2, py))); x.stroke();
      }
      // old flows of black rock tonguing down the lower slopes
      for (let i = 0; i < 5; i++) {
        const u = (rnd() - 0.5) * 1.3, top = 0.35 + rnd() * 0.25, len = 0.3 + rnd() * 0.3, wd = V.w * (0.03 + rnd() * 0.03);
        const cx = V.x + u * V.w, y0 = V.y + vh * flank(top), y1 = Math.min(H, V.y + vh * flank(top + len));
        x.fillStyle = 'rgba(20,12,18,0.35)';
        x.beginPath(); x.moveTo(cx, y0); x.quadraticCurveTo(cx + wd * 1.4 * Math.sign(u || 1), (y0 + y1) / 2, cx + wd * 0.6 + u * V.w * 0.2, y1); x.lineTo(cx - wd * 0.8 + u * V.w * 0.2, y1); x.quadraticCurveTo(cx - wd * 0.6, (y0 + y1) / 2, cx, y0); x.fill();
      }
      // the lava: a fresh, winding ribbon down the shadowed flank, branching near its foot, glowing
      const lava = [], nl = noise1(97, 9);
      for (let j = 0; j <= 30; j++) { const sg = j / 30; lava.push([V.x + V.w * (0.05 + 0.2 * sg + (nl(sg) - 0.5) * 0.09 * sg), V.y + vh * (0.025 + 0.9 * flank(sg * 0.95))]); }
      const fork = lava.slice(19).map(([px, py], j) => [px + j * V.w * 0.006, py + j * 0.4]);
      for (const [wd, col] of [[L.m * 0.012, 'rgba(255,90,40,0.16)'], [L.m * 0.0045, 'rgba(255,110,40,0.8)'], [L.m * 0.0016, 'rgba(255,214,140,0.85)']]) {
        x.lineWidth = Math.max(0.8, wd); x.strokeStyle = col; x.lineJoin = 'round'; x.lineCap = 'round';
        for (const line of [lava, fork]) { x.beginPath(); line.forEach(([px, py], j) => (j ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke(); }
      }
      // for the GPU: the lava, in the mask's green channel (foliage there is white), so it glows and flows
      if (mk) {
        mk.strokeStyle = 'rgb(0,255,0)'; mk.lineWidth = Math.max(1.2, L.m * 0.006); mk.lineJoin = 'round';
        for (const line of [lava, fork]) { mk.beginPath(); line.forEach(([px, py], j) => (j ? mk.lineTo(px, py) : mk.moveTo(px, py))); mk.stroke(); }
      }
      // the sunward flank in the dawn light, and haze gathering at the foot
      x.fillStyle = lg(x, V.x - V.w, 0, V.x + V.w * 0.2, 0, [[0, 'rgba(255,150,110,0.2)'], [1, 'rgba(255,150,110,0)']]); x.fillRect(V.x - V.w, V.y - 4, V.w * 1.2, vh + 6);
      x.fillStyle = lg(x, 0, V.y + vh * 0.45, 0, H, [[0, 'rgba(255,186,140,0)'], [1, 'rgba(255,186,140,0.3)']]); x.fillRect(V.x - V.w, V.y, V.w * 2, vh + 2);
      x.restore();
      // the crater's lip catching the glow from inside
      x.strokeStyle = 'rgba(255,170,100,0.75)'; x.lineWidth = Math.max(1, L.m * 0.0025);
      x.beginPath(); for (let i = 0; i <= 20; i++) { const u = -0.1 + i * 0.01; const py = prof(u); i ? x.lineTo(V.x + u * V.w, py) : x.moveTo(V.x + u * V.w, py); } x.stroke();
      x.fillStyle = rg(x, V.x, V.y, 0, V.w * 0.16, [[0, 'rgba(255,150,70,0.7)'], [0.4, 'rgba(255,110,60,0.25)'], [1, 'rgba(255,110,60,0)']]);
      x.fillRect(V.x - V.w * 0.16, V.y - V.w * 0.16, V.w * 0.32, V.w * 0.32);
      // the caldera's far wall: dark basalt in layers, its crest lit by the dawn
      const wall = [];
      for (let px = -4; px <= W + 4; px += 4) wall.push([px, wallY(L, px / W)]);
      const wallPath = () => { x.beginPath(); x.moveTo(-4, H + 1); for (const q of wall) x.lineTo(q[0], q[1]); x.lineTo(W + 4, H + 1); x.closePath(); };
      wallPath(); x.fillStyle = lg(x, 0, H - h * 0.1, 0, H, [[0, '#46304a'], [0.5, '#2c2032'], [1, '#1a141e']]); x.fill();
      // (the wall hides the foot of the lava, so its glow must stop there too)
      if (mk) { mk.fillStyle = '#000'; mk.beginPath(); mk.moveTo(-4, H + 1); for (const q of wall) mk.lineTo(q[0], q[1]); mk.lineTo(W + 4, H + 1); mk.closePath(); mk.fill(); }
      x.save(); wallPath(); x.clip();
      for (let i = 1; i < 6; i++) { const yy = H - h * 0.012 * i; x.strokeStyle = 'rgba(150,100,110,0.16)'; x.lineWidth = 1; x.beginPath(); for (let px = 0; px <= W; px += 12) x.lineTo(px, yy + Math.sin(px * 0.013 + i * 2) * h * 0.003); x.stroke(); }
      x.fillStyle = lg(x, 0, H - h * 0.03, 0, H, [[0, 'rgba(255,190,150,0)'], [1, 'rgba(255,190,150,0.28)']]); x.fillRect(0, H - h * 0.03, W, h * 0.03);
      x.restore();
      x.strokeStyle = lg(x, 0, 0, W, 0, [[0, 'rgba(255,186,128,0.7)'], [clamp01(c.cx / W), 'rgba(255,220,166,0.95)'], [1, 'rgba(255,160,110,0.28)']]); x.lineWidth = 1.6;
      x.beginPath(); wall.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke();
      // cloud pouring over the low places in the rim, from the sea of cloud beyond
      for (const u of [0.1, 0.92]) {
        const cx = u * W, cy = wallY(L, u), cw = W * 0.06, ch = H - cy;
        for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(255,${210 + k * 6},${190 + k * 8},${(0.22 - k * 0.03).toFixed(2)})`; x.beginPath(); x.ellipse(cx + (rnd() - 0.5) * cw, cy - ch * 0.08 + k * 2, cw * (0.6 + rnd() * 0.6), ch * 0.16, 0, 0, TAU); x.fill(); }
        x.fillStyle = lg(x, 0, cy, 0, H, [[0, 'rgba(255,226,210,0.42)'], [1, 'rgba(255,226,210,0.04)']]);
        x.beginPath(); x.moveTo(cx - cw * 0.7, cy); x.quadraticCurveTo(cx - cw * 0.5, (cy + H) / 2, cx - cw, H); x.lineTo(cx + cw * 0.9, H); x.quadraticCurveTo(cx + cw * 0.4, (cy + H) / 2, cx + cw * 0.6, cy); x.closePath(); x.fill();
      }
      // the waterfall, a thread of white down the wall, with spray where it meets the lake
      const F = fall(L), fw = Math.max(2.5, L.m * 0.007);
      x.fillStyle = lg(x, F.x - fw, 0, F.x + fw, 0, [[0, 'rgba(230,240,240,0.35)'], [0.5, 'rgba(255,255,250,0.85)'], [1, 'rgba(220,230,235,0.35)']]);
      x.beginPath(); x.moveTo(F.x - fw * 0.6, F.top); x.lineTo(F.x + fw * 0.6, F.top); x.lineTo(F.x + fw, F.bot); x.lineTo(F.x - fw, F.bot); x.closePath(); x.fill();
      x.fillStyle = rg(x, F.x, F.bot, 0, fw * 6, [[0, 'rgba(255,255,250,0.55)'], [1, 'rgba(255,255,250,0)']]); x.fillRect(F.x - fw * 6, F.bot - fw * 6, fw * 12, fw * 6);
      // the near shore on the left: a jungle of tree ferns and horsetails
      const sw = L.portrait ? W * 0.42 : W * 0.3, st = H - h * 0.035;
      x.beginPath(); x.moveTo(-4, H + 1); x.lineTo(-4, st - h * 0.01);
      for (let k = 0; k <= 12; k++) { const u = k / 12; x.lineTo(u * sw, st + (u * u) * (H - st) - Math.sin(u * 9 + 1) * h * 0.006); }
      x.lineTo(sw * 1.05, H + 1); x.closePath();
      x.fillStyle = lg(x, 0, st, 0, H, [[0, '#1e2a1e'], [1, '#121a12']]); x.fill();
      for (let k = 0; k < 18; k++) { const u = rnd() * 0.95; x.fillStyle = `rgba(${30 + rnd() * 20},${46 + rnd() * 24},${28},0.9)`; x.beginPath(); x.ellipse(u * sw, st + u * u * (H - st) - h * 0.006, sw * (0.04 + rnd() * 0.04), h * (0.012 + rnd() * 0.01), 0, 0, TAU); x.fill(); }
      const fs = h * (L.portrait ? 0.22 : 0.27);
      treeFern(x, sw * 0.12, st + h * 0.004, fs * 1.08, 0.06, 5, mk);
      treeFern(x, sw * 0.42, st + h * 0.01, fs * 0.78, -0.08, 9, mk);
      treeFern(x, sw * 0.7, st + h * 0.02, fs * 0.58, 0.1, 13, mk);
      horsetails(x, sw * 0.86, H - h * 0.004, fs * 0.42, 7, 17, mk);
      horsetails(x, sw * 0.26, st + h * 0.014, fs * 0.34, 5, 19, mk);
      // basalt columns standing in the lake on the right
      basalt(x, W * (L.portrait ? 0.86 : 0.88), H + 2, Math.max(40, W * (L.portrait ? 0.2 : 0.11)), h * (L.portrait ? 0.1 : 0.14), 23);
      // steam lying low on the far water
      x.fillStyle = lg(x, 0, H - h * 0.02, 0, H + h * 0.01, [[0, 'rgba(255,220,200,0)'], [0.6, 'rgba(255,220,200,0.2)'], [1, 'rgba(255,220,200,0)']]);
      x.fillRect(0, H - h * 0.02, W, h * 0.03);
    },
  };

  let GLB = false;
  const MASK_SCALE = 0.25;
  function buildBg(id, w, h, scale, glMode) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale));
    const x = c.getContext('2d');
    x.scale(scale, scale);
    let mask = null, mk = null;
    if (glMode) {
      mask = document.createElement('canvas');
      mask.width = Math.max(1, Math.ceil(w * MASK_SCALE)); mask.height = Math.max(1, Math.ceil(h * MASK_SCALE));
      mk = mask.getContext('2d');
      mk.fillStyle = '#000'; mk.fillRect(0, 0, mask.width, mask.height);
      mk.scale(MASK_SCALE, MASK_SCALE);
      mk.lineCap = 'round';
    }
    const L = layout(w, h);
    GLB = !!glMode;
    if (!glMode) {
      x.fillStyle = lg(x, 0, 0, 0, L.horizon, PAL[id].sky);
      x.fillRect(0, 0, w, L.horizon + 2);
    }
    BG[id](x, L, PAL[id], mk);
    GLB = false;
    return { bg: c, mask };
  }

  /* ---------- live state ---------- */
  let cur = { id: null, w: 0, h: 0, scale: 1, gl: false, bg: null, mask: null, parts: null, version: 0 };

  function makeParticles(id, L) {
    const rnd = seeded(1000 + id.length * 31);
    const P = { glints: [], list: [], fixed: [] };
    for (let i = 0; i < 110; i++) P.glints.push({ fx: rnd(), fy: rnd(), ph: rnd() * TAU, sp: 0.4 + rnd() * 0.8 });
    const n = (a) => Math.round(a * Math.min(1.4, Math.max(0.6, (L.w * L.h) / (1200 * 800))));
    if (id === 'mistwillow') {
      for (let i = 0; i < n(30); i++) P.list.push({ k: 'mote', x: rnd() * L.w, y: rnd() * L.h * 0.8, r: 1 + rnd() * 1.8, vx: 4 + rnd() * 8, ph: rnd() * TAU });
      for (let i = 0; i < 5; i++) P.list.push({ k: 'leaf', x: rnd() * L.w, y: rnd() * L.h, r: 3 + rnd() * 3, vy: 14 + rnd() * 16, ph: rnd() * TAU });
      for (let i = 0; i < 8; i++) P.fixed.push({ k: 'pad', fx: rnd(), fy: 0.12 + rnd() * 0.75, s: 0.6 + rnd() * 0.7, ph: rnd() * TAU, flower: rnd() < 0.3 });
    } else if (id === 'lanternfen') {
      for (let i = 0; i < n(34); i++) P.list.push({ k: 'fly', x: rnd() * L.w, y: L.horizon - L.h * 0.15 + rnd() * L.h * 0.55, vx: 0, vy: 0, ph: rnd() * TAU, f: 0.6 + rnd() * 1.2 });
      P.fixed.push({ k: 'post', fx: 0.16, fy: 0.08, s: 1 }, { k: 'post', fx: 0.82, fy: 0.15, s: 1.25 }, { k: 'post', fx: 0.5, fy: 0.03, s: 0.7 });
    } else if (id === 'coralspire') {
      for (let i = 0; i < 6; i++) P.list.push({ k: 'cloud', x: rnd() * L.w * 1.3, y: L.horizon * (0.26 + rnd() * 0.42), s: 0.6 + rnd() * 0.9, vx: 4 + rnd() * 6, seed: Math.floor(rnd() * 1000) });
      for (let i = 0; i < 3; i++) P.list.push({ k: 'gull', x: rnd() * L.w, y: L.horizon * (0.25 + rnd() * 0.4), vx: 16 + rnd() * 14, ph: rnd() * TAU, s: 0.7 + rnd() * 0.6 });
    } else if (id === 'frostveil') {
      for (let i = 0; i < n(90); i++) P.list.push({ k: 'snow', x: rnd() * L.w, y: rnd() * L.h, r: 0.7 + rnd() * 2, vy: 14 + rnd() * 30, ph: rnd() * TAU });
      for (let i = 0; i < 5; i++) P.fixed.push({ k: 'floe', fx: rnd(), fy: 0.05 + rnd() * 0.45, s: 0.6 + rnd() * 0.9, vx: (rnd() - 0.5) * 0.004, ph: rnd() * TAU });
    } else if (id === 'dragonmere') {
      for (let i = 0; i < n(14); i++) P.list.push({ k: 'lantern', x: rnd() * L.w, y: rnd() * L.horizon, vy: 5 + rnd() * 9, s: 0.5 + rnd() * 0.8, ph: rnd() * TAU, age: 99 });
      for (let i = 0; i < n(18); i++) P.list.push({ k: 'petal', x: rnd() * L.w, y: rnd() * L.h, vy: 10 + rnd() * 14, r: 2 + rnd() * 2.5, ph: rnd() * TAU });
      // paper lanterns adrift: each on the current at its own pace, turning its own way, with its own painted design
      for (let i = 0; i < 7; i++) P.fixed.push({ k: 'float', fx: rnd(), fy: 0.06 + rnd() * 0.58, s: 0.6 + rnd() * 0.7, ph: rnd() * TAU, vx: 0.003 + rnd() * 0.004, spin: (rnd() < 0.5 ? -1 : 1) * (0.08 + rnd() * 0.14), motif: Math.floor(rnd() * 3) });
      P.fixed.sort((a, b) => a.fy - b.fy);
    } else if (id === 'sirensong') {
      // sparks of living light in the tide, a few moonlit wisps of cloud, glass floats adrift from old nets
      for (let i = 0; i < n(70); i++) P.list.push({ k: 'glim', x: rnd() * L.w, fy: Math.pow(rnd(), 0.8), ph: rnd() * TAU, sp: 0.6 + rnd() * 1.4, vx: (rnd() - 0.5) * 6 });
      for (let i = 0; i < 4; i++) P.list.push({ k: 'wisp', x: rnd() * L.w * 1.3, y: L.horizon * (0.18 + rnd() * 0.4), s: 0.6 + rnd() * 0.8, vx: 3 + rnd() * 4 });
      for (let i = 0; i < n(14); i++) P.list.push({ k: 'seaglow', x: rnd() * L.w, y: L.horizon + rnd() * (L.h - L.horizon) * 0.7, ph: rnd() * TAU, r: 1 + rnd() * 1.6 });
      const hues = ['120,220,190', '110,190,240', '230,200,120', '150,230,160'];
      for (let i = 0; i < 5; i++) P.fixed.push({ k: 'glassfloat', fx: 0.12 + rnd() * 0.8, fy: 0.05 + rnd() * 0.55, s: 0.7 + rnd() * 0.5, ph: rnd() * TAU, hue: hues[i % hues.length] });
      P.fixed.sort((a, b) => a.fy - b.fy);
    } else if (id === 'emberfern') {
      // embers rising off the warm lake, pterosaurs wheeling high, giant dragonflies over the shallows;
      // hot springs steaming on the water, and fern fronds adrift
      for (let i = 0; i < n(26); i++) P.list.push({ k: 'ember', x: rnd() * L.w, y: L.horizon + rnd() * (L.h - L.horizon), vy: 12 + rnd() * 20, r: 0.8 + rnd() * 1.3, ph: rnd() * TAU, life: rnd() });
      for (let i = 0; i < 3; i++) P.list.push({ k: 'ptero', x: rnd() * L.w, y: L.horizon * (0.2 + rnd() * 0.36), vx: (rnd() < 0.5 ? -1 : 1) * (14 + rnd() * 10), ph: rnd() * TAU, s: 0.6 + rnd() * 0.6 });
      for (let i = 0; i < 2; i++) { const y = L.horizon + (L.h - L.horizon) * (0.1 + rnd() * 0.4), x = rnd() * L.w; P.list.push({ k: 'meganeura', x, y, tx: x, ty: y, vx: 0, vy: 0, ph: rnd() * TAU, s: 0.8 + rnd() * 0.4, wait: rnd() * 3 }); }
      for (let i = 0; i < 3; i++) P.fixed.push({ k: 'vent', fx: 0.2 + i * 0.27 + rnd() * 0.12, fy: 0.06 + rnd() * 0.42, s: 0.7 + rnd() * 0.5, ph: rnd() * TAU });
      for (let i = 0; i < 4; i++) P.fixed.push({ k: 'frond', fx: 0.08 + rnd() * 0.86, fy: 0.08 + rnd() * 0.6, s: 0.7 + rnd() * 0.5, ph: rnd() * TAU, rot: (rnd() - 0.5) * 1.4 });
      P.fixed.sort((a, b) => a.fy - b.fy);
    }
    return P;
  }

  /* Returns true when the scenery was rebuilt (the GPU renderer then re-uploads it). */
  function ensure(id, w, h, scale, glMode = false) {
    if (cur.id === id && cur.w === w && cur.h === h && cur.scale === scale && cur.gl === glMode) return false;
    const L = layout(w, h);
    const sameLoc = cur.id === id;
    const b = buildBg(id, w, h, scale, glMode);
    cur = { id, w, h, scale, gl: glMode, bg: b.bg, mask: b.mask, parts: sameLoc && cur.parts ? cur.parts : makeParticles(id, L), version: cur.version + 1 };
    return true;
  }

  function update(dt, L, t) {
    const P = cur.parts;
    if (!P) return;
    for (const p of P.list) {
      switch (p.k) {
        case 'mote':
          p.x += p.vx * dt; p.y += Math.sin(t * 0.6 + p.ph) * 6 * dt;
          if (p.x > L.w + 10) { p.x = -10; p.y = Math.random() * L.h * 0.8; }
          break;
        case 'leaf':
          p.y += p.vy * dt; p.x += Math.sin(t * 1.2 + p.ph) * 22 * dt + 6 * dt;
          if (p.y > L.h + 10) { p.y = -10; p.x = Math.random() * L.w; }
          break;
        case 'fly':
          p.vx += (Math.random() - 0.5) * 60 * dt; p.vy += (Math.random() - 0.5) * 60 * dt;
          p.vx *= 0.97; p.vy *= 0.97;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < -20) p.x = L.w + 20; if (p.x > L.w + 20) p.x = -20;
          p.y = Math.max(L.horizon - L.h * 0.2, Math.min(L.h, p.y));
          break;
        case 'cloud':
          p.x += p.vx * dt; if (p.x > L.w + 300) p.x = -300;
          break;
        case 'gull':
          p.x += p.vx * dt; p.y += Math.sin(t * 0.7 + p.ph) * 4 * dt;
          if (p.x > L.w + 40) { p.x = -40; p.y = L.horizon * (0.2 + Math.random() * 0.45); }
          break;
        case 'snow':
          p.y += p.vy * dt; p.x += Math.sin(t * 0.9 + p.ph) * 12 * dt;
          if (p.y > L.h + 5) { p.y = -5; p.x = Math.random() * L.w; }
          break;
        case 'lantern':
          p.y -= p.vy * dt; p.x += Math.sin(t * 0.5 + p.ph) * 4 * dt; p.age += dt;
          // a new lantern starts just under the far water, so it rises out of the lake rather than appearing
          if (p.y < -30) { p.y = L.horizon + 9 * p.s * (L.m / 600) + 2; p.x = p.x0 = Math.random() * L.w; p.age = 0; }
          break;
        case 'petal':
          p.y += p.vy * dt; p.x += (Math.sin(t * 1.1 + p.ph) * 20 + 10) * dt;
          if (p.y > L.h + 10) { p.y = -10; p.x = Math.random() * L.w; }
          break;
        case 'glim':
          p.x += p.vx * dt; if (p.x < -10) p.x = L.w + 10; if (p.x > L.w + 10) p.x = -10;
          break;
        case 'wisp':
          p.x += p.vx * dt; if (p.x > L.w + 260) p.x = -260;
          break;
        case 'seaglow':
          p.x += Math.sin(t * 0.4 + p.ph) * 6 * dt + 3 * dt; p.y += Math.cos(t * 0.5 + p.ph) * 3 * dt;
          if (p.x > L.w + 10) p.x = -10;
          break;
        case 'ember':
          p.y -= p.vy * dt; p.x += (Math.sin(t * 1.3 + p.ph) * 10 + 5) * dt; p.life += dt * 0.11;
          if (p.life > 1 || p.y < L.horizon * 0.4) { p.life = 0; p.y = L.horizon + (L.h - L.horizon) * (0.3 + Math.random() * 0.7); p.x = Math.random() * L.w; }
          break;
        case 'ptero':
          p.x += p.vx * dt; p.y += Math.sin(t * 0.35 + p.ph) * 5 * dt;
          if (p.x > L.w + 90) p.x = -90; if (p.x < -90) p.x = L.w + 90;
          break;
        case 'meganeura': {
          p.wait -= dt;
          if (p.wait <= 0) { p.tx = L.w * (0.05 + Math.random() * 0.9); p.ty = L.horizon + (L.h - L.horizon) * (0.06 + Math.random() * 0.45); p.wait = 1.4 + Math.random() * 3.6; }
          const h = Math.min(dt, 0.05);
          p.vx += ((p.tx - p.x) * 2.4 - p.vx * 1.8) * h; p.vy += ((p.ty - p.y) * 2.4 - p.vy * 1.8) * h;
          p.x += p.vx * h; p.y += p.vy * h;
          break;
        }
      }
    }
    for (const f of P.fixed) if (f.k === 'floe') { f.fx += f.vx * dt; if (f.fx < -0.15) f.fx = 1.15; if (f.fx > 1.15) f.fx = -0.15; }
    if (cur.id === 'sirensong') {
      if (!inVista) { lastT = t; lastL = L; }
      const h = Math.min(dt, 0.05);
      for (const f of P.fixed) if (f.k === 'glassfloat') gfStep(f, L, t, h);
      gfWaves(P, L, t);
    } else if (cur.id === 'dragonmere') {
      if (!inVista) { lastT = t; lastL = L; }
      const h = Math.min(dt, 0.05);
      for (const f of P.fixed) if (f.k === 'float') lnStep(f, L, t, h);
      lnBump(P, L, t, h);
      gfWaves(P, L, t);
      // (nearer lanterns draw over farther ones as they wander)
      P.fixed.sort((a, b) => a.fy - b.fy);
    }
  }

  /* ---------- live drawing ---------- */
  /* A fair-weather cumulus, painted once into its own small canvas and then simply drawn as it drifts:
     soft overlapping puffs heaped into a dome over a flat base, shaded blue-grey underneath and lit
     white toward the sun (high on the right), with a soft lower edge and a few thin wisps trailing off
     the base. Each cloud keeps its own shape (its seed). */
  const cloudCache = new Map();
  let puffTmp = null;
  function cloudSprite(seed, w) {
    const key = seed + '|' + Math.round(w / 8);
    let c = cloudCache.get(key);
    if (c) return c;
    const rnd = seeded(seed), rs = Math.min(2, window.devicePixelRatio || 1);
    const tall = 0.75 + rnd() * 0.5, wide = 0.85 + rnd() * 0.3;
    // the lobes, relative to the middle of the flat base: overlapping well (each about twice as wide as
    // the gap to the next), a row along the base, a bigger heap over the middle, and a crown on top,
    // tapering toward both ends; a soft core behind them all keeps it one cloud, not a pile of balls
    const puffs = [{ x: 0, y: -0.1 * w * tall, r: 0.3 * w, core: true }];
    const row = (n, spread, rMin, rMax, y0, lift) => {
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, dome = 1 - u * u;
        const r = w * (rMin + (rMax - rMin) * rnd()) * (0.62 + 0.38 * dome);
        puffs.push({ x: u * w * spread * wide + (rnd() - 0.5) * w * 0.035, y: -(y0 + dome * lift) * w * tall - r * 0.55, r });
      }
    };
    row(7 + Math.floor(rnd() * 3), 0.4, 0.085, 0.115, 0, 0.02);
    row(4 + Math.floor(rnd() * 2), 0.26, 0.13, 0.17, 0.1, 0.06);
    row(2 + Math.floor(rnd() * 2), 0.12 + rnd() * 0.06, 0.1, 0.14, 0.24, 0.04);
    let minX = 0, maxX = 0, minY = 0;
    for (const p of puffs) { minX = Math.min(minX, p.x - p.r); maxX = Math.max(maxX, p.x + p.r); minY = Math.min(minY, p.y - p.r); }
    const pad = w * 0.06, cw = maxX - minX + pad * 2, ch = -minY + pad * 2 + w * 0.05;
    const ox = -minX + pad, oy = -minY + pad;
    c = document.createElement('canvas');
    c.width = Math.ceil(cw * rs); c.height = Math.ceil(ch * rs);
    const x = c.getContext('2d');
    x.setTransform(rs, 0, 0, rs, 0, 0);
    // each lobe is shaded on its own (lit toward the sun, high on the right; blue-grey away from it),
    // with a feathered edge, and the lobes are laid back to front so each bulge reads against the next
    if (!puffTmp) puffTmp = document.createElement('canvas');
    puffs.sort((a, b) => (b.core ? 1 : 0) - (a.core ? 1 : 0) || a.y - b.y);
    for (const p of puffs) {
      if (p.core) {
        // the core: a broad soft mass, just lighter than shade
        x.save(); x.translate(ox + p.x, oy + p.y); x.scale(1, 0.42);
        const g = x.createRadialGradient(0, 0, 0, 0, 0, p.r * 1.3);
        g.addColorStop(0, 'rgba(240,246,252,1)'); g.addColorStop(0.7, 'rgba(222,234,245,0.9)'); g.addColorStop(1, 'rgba(222,234,245,0)');
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, p.r * 1.3, 0, TAU); x.fill();
        x.restore();
        continue;
      }
      const R = p.r * rs, size = Math.ceil(R * 2 + 4);
      puffTmp.width = size; puffTmp.height = size;
      const q = puffTmp.getContext('2d'), m = size / 2;
      // lit from the upper right: bright nearly to the sunward edge, shading only on the far side
      const g = q.createRadialGradient(m + R * 0.4, m - R * 0.45, 0, m + R * 0.4, m - R * 0.45, R * 1.9);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#fafcff'); g.addColorStop(0.75, '#dce8f2'); g.addColorStop(1, '#bccfe1');
      q.fillStyle = g; q.beginPath(); q.arc(m, m, R, 0, TAU); q.fill();
      // a little warm light on the sunward rim
      const wg = q.createRadialGradient(m + R * 0.55, m - R * 0.55, 0, m + R * 0.55, m - R * 0.55, R * 0.7);
      wg.addColorStop(0, 'rgba(255,250,232,0.55)'); wg.addColorStop(1, 'rgba(255,250,232,0)');
      q.fillStyle = wg; q.fillRect(0, 0, size, size);
      q.globalCompositeOperation = 'destination-in';
      const fg = q.createRadialGradient(m, m, R * 0.8, m, m, R);
      fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = fg; q.fillRect(0, 0, size, size);
      x.drawImage(puffTmp, ox + p.x - R / rs - 2 / rs, oy + p.y - R / rs - 2 / rs, size / rs, size / rs);
    }
    // the shaded underside, then a flat base that fades out softly
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = lg(x, 0, oy - w * tall * 0.3, 0, oy, [[0, 'rgba(156,188,216,0)'], [1, 'rgba(156,188,216,0.4)']]);
    x.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = 'destination-in';
    x.fillStyle = lg(x, 0, oy - w * 0.075, 0, oy - w * 0.012, [[0, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]);
    x.fillRect(0, 0, cw, ch);
    // thin wisps trailing off the base
    x.globalCompositeOperation = 'destination-over';
    for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
      const ww = w * (0.16 + rnd() * 0.14), wx = ox + (rnd() - 0.5) * (cw - 2 * ww - 2 * pad) * 0.9, wy = oy - w * 0.035;
      x.save(); x.translate(wx, wy); x.scale(1, 0.1);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, ww);
      g.addColorStop(0, 'rgba(236,245,251,0.45)'); g.addColorStop(1, 'rgba(236,245,251,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, ww, 0, TAU); x.fill();
      x.restore();
    }
    c = { c, w: cw, h: ch, ax: ox, ay: oy };
    if (cloudCache.size > 40) cloudCache.delete(cloudCache.keys().next().value);
    cloudCache.set(key, c);
    return c;
  }
  // clouds higher in the sky are nearer and larger; those down by the horizon are small and flat
  function cloud(ctx, x, y, s, seed, L) {
    const near = 1 - Math.min(1, Math.max(0, y / L.horizon));
    const w = Math.max(60, 300 * s * (0.55 + 0.75 * near));
    const S = cloudSprite(seed, w);
    ctx.drawImage(S.c, x - S.ax, y - S.ay, S.w, S.h);
  }

  function aurora(ctx, L, t, alpha = 1, flip = false) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bands = [[0.55, '120,255,190', 0], [0.42, '90,200,255', 1.7], [0.3, '190,120,255', 3.1]];
    for (const [yy, rgb, ph] of bands) {
      const base = L.horizon * yy;
      const top = [], bot = [];
      for (let px = -20; px <= L.w + 20; px += 16) {
        const u = px * 0.004;
        const c = base + Math.sin(u * 1.3 + t * 0.12 + ph) * L.h * 0.05 + Math.sin(u * 3.1 - t * 0.09 + ph) * L.h * 0.02;
        const hgt = L.h * (0.07 + 0.05 * Math.sin(u * 2 + t * 0.2 + ph));
        top.push([px, c - hgt]); bot.push([px, c + hgt * 0.15]);
      }
      const g = lg(ctx, 0, base - L.h * 0.13, 0, base + L.h * 0.03, [[0, `rgba(${rgb},0)`], [0.6, `rgba(${rgb},${0.22 * alpha})`], [1, `rgba(${rgb},0)`]]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(top[0][0], top[0][1]);
      for (const p of top) ctx.lineTo(p[0], p[1]);
      for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath();
      if (flip) { ctx.save(); ctx.translate(0, L.horizon * 2); ctx.scale(1, -1); ctx.fill(); ctx.restore(); }
      else ctx.fill();
    }
    ctx.restore();
  }

  /* Without WebGL the aurora is painted at half resolution into its own layer, refreshed a dozen times a
     second (it moves slowly), and laid over the sky and, mirrored and fainter, over the water. */
  let auLayer = null;
  function auroraLayer(L, t) {
    const sc = 0.5, w = Math.max(1, Math.ceil(L.w * sc)), h = Math.max(1, Math.ceil(L.horizon * sc));
    if (!auLayer) auLayer = { c: document.createElement('canvas'), t: -1 };
    const A = auLayer;
    if (A.c.width !== w || A.c.height !== h) { A.c.width = w; A.c.height = h; A.t = -1; }
    if (A.t < 0 || Math.abs(t - A.t) > 0.08) {
      const x = A.c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.setTransform(sc, 0, 0, sc, 0, 0);
      aurora(x, L, t);
      A.t = t;
    }
    return A.c;
  }
  function drawAurora(ctx, L, t, alpha, flip) {
    const c = auroraLayer(L, t);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
    if (flip) { ctx.translate(0, L.horizon * 2); ctx.scale(1, -1); }
    ctx.drawImage(c, 0, 0, L.w, L.horizon);
    ctx.restore();
  }
  /* Lighter work on slow devices: set by the game when it has had to lower the resolution. */
  let lite = false;

  function drawSky(ctx, L, t) {
    const id = cur.id, P = cur.parts;
    if (id === 'coralspire') {
      for (const p of P.list) if (p.k === 'cloud') cloud(ctx, p.x - 150, p.y, p.s * (L.m / 700), p.seed, L);
      ctx.strokeStyle = 'rgba(40,70,80,0.7)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      for (const p of P.list) if (p.k === 'gull') {
        const f = Math.sin(t * 6 + p.ph) * 4 * p.s, s = 8 * p.s;
        ctx.beginPath(); ctx.moveTo(p.x - s, p.y - f); ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.5 - f * 0.3, p.x, p.y);
        ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.5 - f * 0.3, p.x + s, p.y - f); ctx.stroke();
      }
    } else if (id === 'frostveil') {
      // with WebGL the aurora is drawn in the sky shader instead, lit and bloomed
      if (!glSky) drawAurora(ctx, L, t, 1, false);
      const rnd = seeded(5);
      for (let i = 0; i < 14; i++) {
        const x = rnd() * L.w, y = rnd() * L.horizon * 0.7, tw = Math.max(0, Math.sin(t * (0.8 + rnd()) + i * 2));
        glow(ctx, '230,240,255', x, y, 6, tw * 0.8);
      }
    } else if (id === 'mistwillow') {
      // drifting morning mist
      for (let i = 0; i < 4; i++) {
        const x = ((t * (6 + i * 3) + i * L.w * 0.4) % (L.w * 1.6)) - L.w * 0.3;
        glow(ctx, '255,255,250', x, L.horizon - L.h * 0.01, L.w * 0.35, 0.18);
      }
    } else if (id === 'sirensong') {
      // thin clouds drifting across the moon's light, lit along their tops
      for (const p of P.list) {
        if (p.k !== 'wisp') continue;
        const w = 220 * p.s * (L.m / 700), hh = w * 0.09;
        ctx.save(); ctx.translate(p.x - 130, p.y); ctx.scale(1, 0.16);
        ctx.fillStyle = rg(ctx, 0, 0, 0, w * 0.5, [[0, 'rgba(160,140,200,0.32)'], [0.6, 'rgba(140,120,190,0.16)'], [1, 'rgba(140,120,190,0)']]);
        ctx.beginPath(); ctx.arc(0, 0, w * 0.5, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = lg(ctx, 0, p.y - hh, 0, p.y, [[0, 'rgba(255,236,230,0.22)'], [1, 'rgba(255,236,230,0)']]);
        ctx.beginPath(); ctx.ellipse(p.x - 130, p.y - hh * 0.2, w * 0.36, hh * 0.5, 0, 0, TAU); ctx.fill();
      }
      const rnd = seeded(23);
      for (let i = 0; i < 12; i++) {
        const x = rnd() * L.w, y = rnd() * L.horizon * 0.55, tw = Math.max(0, Math.sin(t * (0.7 + rnd()) + i * 2.3));
        glow(ctx, '240,236,255', x, y, 5, tw * 0.75);
      }
      // the lighthouse: its beam turning, flaring as it swings toward you
      const lp = lamp(L), turn = t * 0.75, face = Math.cos(turn), side = Math.sin(turn), ly = lp.y + lp.s * 0.06;
      const reach = L.w * 0.55 * Math.abs(side), spread = L.h * 0.035;
      if (reach > 4) {
        const ex = lp.x + Math.sign(side) * -reach, a = 0.16 * Math.pow(Math.abs(side), 0.6);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = lg(ctx, lp.x, ly, ex, ly, [[0, `rgba(255,240,200,${a * 1.6})`], [0.4, `rgba(255,236,200,${a})`], [1, 'rgba(255,236,200,0)']]);
        ctx.beginPath(); ctx.moveTo(lp.x, ly - 1.5); ctx.lineTo(ex, ly - spread); ctx.lineTo(ex, ly + spread * 0.7); ctx.lineTo(lp.x, ly + 1.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      const flash = Math.pow(Math.max(0, face), 18);
      glow(ctx, '255,236,190', lp.x, ly, lp.s * (0.35 + 1.6 * flash), 0.55 + 0.45 * flash);
      glow(ctx, '255,250,235', lp.x, ly, lp.s * 0.12, 0.9);
    } else if (id === 'emberfern') {
      // the volcano's plume: billows of ash rising from the crater and leaning away on the wind, lit from
      // beneath by the fire inside it, which breathes brighter and dimmer
      // (with the GPU, the plume, the lava and the crater's fire are its own: see FS_PLUME in js/water-gl.js)
      const V = cone(L), breath = 0.65 + 0.2 * Math.sin(t * 0.7) + 0.15 * Math.sin(t * 1.9), N = glSky ? 0 : lite ? 10 : 18, R = V.w * 0.055;
      glow(ctx, '255,130,60', V.x, V.y, V.w * 0.26, (glSky ? 0.2 : 0.35) * breath);
      const puffs = [];
      for (let i = 0; i < N; i++) puffs.push({ i, u: (t * 0.02 + i / N) % 1 });
      puffs.sort((a, b) => b.u - a.u);
      for (const { i, u } of puffs) {
        const px = V.x + u * u * L.w * 0.26 + Math.sin(i * 2.1 + t * 0.3) * R * u * 1.4, py = V.y - R * 0.6 - u * (V.y - L.horizon * 0.02) * 0.95, r = R * (0.8 + u * 3.3);
        const a = Math.min(1, u * 10) * Math.pow(1 - u, 0.9);
        glow(ctx, '40,30,36', px, py, r * 1.5, 0.82 * a);
        glow(ctx, '236,146,112', px - r * 0.38, py - r * 0.3, r * 0.85, 0.2 * a);
        if (u < 0.35) glow(ctx, '255,130,60', px, py + r * 0.45, r * 1.1, 0.42 * breath * (1 - u / 0.35));
      }
      if (!glSky) glow(ctx, '255,200,120', V.x, V.y + 2, V.w * 0.05, 0.7 * breath);
      // the waterfall: light running down it
      const F = fall(L), fw = Math.max(2.5, L.m * 0.007);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let k = 0; k < 4; k++) { const v = (t * 0.5 + k / 4) % 1, y = F.top + v * (F.bot - F.top); ctx.fillRect(F.x - fw * 0.4 - v * fw * 0.3, y, fw * 0.8 + v * fw * 0.6, Math.max(2, (F.bot - F.top) * 0.08)); }
      glow(ctx, '255,255,250', F.x, F.bot, fw * (5 + Math.sin(t * 3) * 0.6), 0.32);
      // pterosaurs riding the warm air: long wings held still, a slow beat now and then, a crested head
      ctx.fillStyle = 'rgba(36,22,38,0.9)';
      for (const p of P.list) {
        if (p.k !== 'ptero') continue;
        const s = p.s * (L.m / 700) * 30, dir = Math.sign(p.vx), cyc = (t * 0.2 + p.ph) % 1, flex = cyc < 0.2 ? 0.3 + Math.sin(cyc / 0.2 * TAU * 2) * 0.9 : 0.3 + Math.sin(t * 0.8 + p.ph) * 0.06;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(dir, 1);
        for (const sd of [-1, 1]) {
          const wy = -flex * s * 0.22, tx = sd * s * 0.8, ty = -flex * s * 0.06 + s * 0.06;
          ctx.beginPath(); ctx.moveTo(sd * s * 0.04, -s * 0.03);
          ctx.quadraticCurveTo(sd * s * 0.18, wy - s * 0.05, sd * s * 0.32, wy - s * 0.02);
          ctx.quadraticCurveTo(sd * s * 0.6, wy, tx, ty);
          ctx.quadraticCurveTo(sd * s * 0.45, wy + s * 0.1, sd * s * 0.2, s * 0.04);
          ctx.quadraticCurveTo(sd * s * 0.1, s * 0.06, 0, s * 0.04); ctx.closePath(); ctx.fill();
        }
        // the body, the long beak forward and the crest swept back
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.05, s * 0.07, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(s * 0.02, -s * 0.065); ctx.lineTo(s * 0.32, -s * 0.035); ctx.lineTo(s * 0.03, -s * 0.02); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(s * 0.03, -s * 0.075); ctx.lineTo(-s * 0.16, -s * 0.14); ctx.lineTo(0, -s * 0.04); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else if (id === 'dragonmere') {
      for (const p of P.list) {
        if (p.k !== 'lantern') continue;
        const s = p.s * (L.m / 600);
        if (p.y - 8 * s > L.horizon) continue;
        const fade = Math.min(1, Math.max(0, p.y / (L.horizon * 0.4)));
        const flick = 0.85 + 0.15 * Math.sin(t * 7 + p.ph * 3);
        // rising out of the lake: the part still under the water is hidden by it, and the flame kindles
        // and its halo grows only as the lantern clears the surface
        const up = smooth(clamp01((L.horizon - (p.y - 8 * s)) / (16 * s)));
        const lit = up * smooth(clamp01((p.age - 0.3) / 2.6)) * flick;
        glow(ctx, '255,160,80', p.x, p.y, 34 * s * (0.55 + 0.45 * up), 0.42 * fade * lit);
        ctx.globalAlpha = fade;
        ctx.fillStyle = mixHex('#7a4a3a', '#ffd896', 0.25 + 0.75 * lit / flick);
        ctx.beginPath(); ctx.moveTo(p.x - 6 * s, p.y - 8 * s); ctx.lineTo(p.x + 6 * s, p.y - 8 * s); ctx.lineTo(p.x + 4.5 * s, p.y + 8 * s); ctx.lineTo(p.x - 4.5 * s, p.y + 8 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = `rgba(255,250,220,${0.85 * lit})`;
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 2 * s, 2.6 * s, 4.5 * s, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff8a4a'; ctx.fillRect(p.x - 4.5 * s, p.y + 5 * s, 9 * s, 3 * s);
        ctx.globalAlpha = 1;
      }
    }
    // (the game's rare moments belong to the water you are at, not to the map's pictures of the others)
    if (typeof Flourish !== 'undefined' && !inVista) Flourish.draw(ctx, 'sky', L, t);
  }

  /* The live sky layer for the GPU renderer, drawn into its own canvas (sky region only). */
  let dyn = null, dynCtx = null, glSky = false;
  function renderDyn(L, t, scale) {
    const w = Math.max(1, Math.ceil(L.w * scale)), h = Math.max(1, Math.ceil(L.horizon * scale));
    if (!dyn) { dyn = document.createElement('canvas'); dynCtx = dyn.getContext('2d'); }
    if (dyn.width !== w || dyn.height !== h) { dyn.width = w; dyn.height = h; }
    dynCtx.setTransform(1, 0, 0, 1, 0, 0);
    dynCtx.clearRect(0, 0, w, h);
    dynCtx.setTransform(scale, 0, 0, scale, 0, 0);
    glSky = true;
    drawSky(dynCtx, L, t);
    glSky = false;
    return dyn;
  }

  /* Emberfern's volcano for the GPU: the crater, and up to three hot springs in the lake (where the 2D
     layer draws their rings and steam), each with the radius of its glow in screen heights. */
  function emberMeta(L) {
    const V = cone(L), wh = L.h - L.horizon, vents = new Float32Array(12);
    const list = ((cur.parts && cur.parts.fixed) || []).filter(f => f.k === 'vent').slice(0, 3);
    list.forEach((f, i) => {
      const y0 = L.horizon + Math.pow(f.fy, 1.25) * wh, s = f.s * (0.35 + (y0 - L.horizon) / wh) * (L.m / 600);
      vents.set([f.fx, y0 / L.h, (46 * s) / L.h, f.ph], i * 4);
    });
    return { ember: 1, volc: [V.x / L.w, V.y / L.h, V.w / L.w, 0], vents };
  }

  /* Uniforms that describe the current water to the GPU renderer. */
  function glMeta(L) {
    const P = PAL[cur.id];
    const hex = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
    const stops = P.sky.slice();
    while (stops.length < 5) stops.push(stops[stops.length - 1]);
    return {
      hor: L.horizon / L.h,
      sky: stops.slice(0, 5).map(st => hex(st[1])),
      skyOff: [stops[1][0], stops[2][0], stops[3][0], stops[4][0]],
      light: [P.light.x, (L.horizon - P.light.y * L.horizon) / L.h],
      lightCol: P.light.rgb.split(',').map(v => v / 255),
      haloA: P.light.haloA, haloR: (P.light.r * L.m * P.light.halo) / L.h,
      water: [hex(P.water[0][1]), hex(P.water[1][1]), hex(P.water[P.water.length - 1][1])],
      aurora: cur.id === 'frostveil' ? 1 : 0,
      ...(cur.id === 'emberfern' ? emberMeta(L) : { ember: 0 }),
      refl: P.refl, glint: P.glint, haze: P.gl.haze, hazeCol: hex(P.sky[P.sky.length - 1][1]), sway: P.gl.sway,
      bloomThr: P.gl.thr, bloom1: P.gl.b1, bloom2: P.gl.b2, rays: P.gl.rays, vignette: P.gl.vig,
    };
  }

  /* Scene light for lit sprites (gear, the leaping fish): direction (x right, y up, z towards the viewer),
     key and ambient colours, rim colour, how dark it is (0 day, 1 night) and the water's body colour. */
  function lighting() {
    const P = PAL[cur.id];
    const hex = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
    if (!P.lit.water) P.lit.water = hex(P.water[2][1]);
    return P.lit;
  }

  /* ================= Sirensong's glass floats =================
     Old glass fishing floats in knotted nets, each moored by a short rope, riding the swell.
     - They move as real floats do: each heaves on a spring toward the water's height under it (the same
       swell that rolls in and brightens the glowing tide, with a little chop on top), so it lags and
       overshoots the swell a touch and the water climbs and falls around it; it rocks and tips with the
       water's slope, sways a little on its mooring and turns slowly about. A bobber that strikes one
       dunks it, rolls it away from the blow and pushes it back against its rope; a splash nearby (a
       cast, a bite, a fish breaking the surface) rocks it as the ripple passes.
     - Each is drawn pixel by pixel as a lit glass sphere: the sky mirrored in it (more at the rim), the
       water behind seen through the glass, which tints it deeper toward the rim where the light passes
       through more of it, the moon's light gathered into a glowing core on the near side, a moonlit
       catchlight, and the diamond net seen around it, its far side faint through the glass. The net is
       fixed to the float, so it turns as the float rolls. Below the waterline it is seen tinted and
       wavering through the water, a bright lip of water rings it, and its reflection (made from the
       same picture) hangs broken beneath it, with the glass's colour glowing on the water. */
  const GF = { R: 13.5, rest: 0.3 };
  const gfLut = {};
  function gfLuts(id) {
    if (gfLut[id]) return gfLut[id];
    const P = PAL[id], hexv = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
    const lut = (stops, n = 48) => {
      const out = new Float32Array(n * 3), S = stops.map(([o, c]) => [o, hexv(c)]);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        let j = 0; while (j < S.length - 2 && u > S[j + 1][0]) j++;
        const a = S[j], b = S[j + 1], k = clamp01((u - a[0]) / Math.max(1e-6, b[0] - a[0]));
        for (let c = 0; c < 3; c++) out[i * 3 + c] = a[1][c] + (b[1][c] - a[1][c]) * k;
      }
      return out;
    };
    return (gfLut[id] = { sky: lut(P.sky), water: lut(P.water), moon: P.light.rgb.split(',').map(v => v / 255), key: (P.lit && P.lit.key) || [1, 1, 1] });
  }
  // the sea under a float, in float radii: the swell (height, and its slope toward you) and the chop
  function gfSea(f, x, y0, t) {
    const ph = 0.9 * t - 0.035 * y0 - 0.004 * x, c1 = 2.1 * t + 0.05 * x + f.ph * 3, c2 = 3.3 * t - 0.03 * x + f.ph * 7;
    return {
      h: 0.2 * Math.sin(ph) + 0.07 * Math.sin(c1) + 0.05 * Math.sin(c2),
      roll: 0.13 * Math.cos(c1) + 0.08 * Math.cos(c2 + 1.1),
      pitch: 0.17 * Math.cos(ph),
    };
  }
  function gfState(f) { return f.b || (f.b = { h: 0, vh: 0, ro: 0, vro: 0, pi: 0, vpi: 0, dx: 0, vdx: 0, yaw: f.ph * 2, vyaw: 0, rings: [], ringT: 0, img: null }); }
  // where a float is: its rest point on the water, scale, radius, the water's line at it, and its middle
  function gfGeo(f, L, t) {
    const wh = L.h - L.horizon, y0 = L.horizon + Math.pow(f.fy, 1.25) * wh, persp = 0.35 + (y0 - L.horizon) / wh;
    const s = f.s * persp * (L.m / 600), R = GF.R * s, B = gfState(f), x = f.fx * L.w + B.dx * R;
    const sea = gfSea(f, f.fx * L.w, y0, t), yw = y0 - sea.h * R * 0.35;
    const hc = clamp(GF.rest + (B.h - sea.h), -0.85, 0.95);
    return { x, y0, s, R, yw, cy: yw - hc * R, hc, sea, B };
  }
  function gfStep(f, L, t, dt) {
    const g = gfGeo(f, L, t), B = g.B, sea = g.sea;
    const sway = 0.08 * Math.sin(0.5 * t + f.ph) + 0.04 * Math.sin(0.23 * t + f.ph * 3);
    // (stiff springs: a couple of small steps keep them steady at any frame rate)
    const n = dt > 0.02 ? 2 : 1, h = dt / n;
    for (let i = 0; i < n; i++) {
      B.vh += (26 * (sea.h - B.h) - 3.2 * B.vh) * h; B.h += B.vh * h;
      B.vro += (14 * (sea.roll - B.ro) - 1.9 * B.vro) * h; B.ro += B.vro * h;
      B.vpi += (14 * (sea.pitch - B.pi) - 1.9 * B.vpi) * h; B.pi += B.vpi * h;
      B.vdx += (2.2 * (sway - B.dx) - 1.6 * B.vdx) * h; B.dx += B.vdx * h;
    }
    B.vyaw += ((0.14 * Math.sin(0.17 * t + f.ph) + B.vdx * 0.6) - B.vyaw) * Math.min(1, dt * 0.8);
    B.yaw += B.vyaw * dt;
    // a float bobbing hard sheds little rings
    B.ringT -= dt;
    const rel = Math.abs(B.vh);
    if (rel > 0.9 && B.ringT <= 0) { B.rings.push({ t: 0, a: Math.min(1, rel / 3) }); B.ringT = 0.45; }
    for (const r of B.rings) r.t += dt;
    if (B.rings.length && B.rings[0].t > 1.8) B.rings.shift();
    return g;
  }
  /* Something struck it (at screen x ax): it dunks, rolls away from the blow and is pushed against its rope. */
  function gfKnock(f, a, ax, L, t) {
    const g = gfGeo(f, L, t), B = g.B, side = ax === undefined ? (Math.random() < 0.5 ? -1 : 1) : clamp((g.x - ax) / Math.max(1, g.R * 0.8), -1, 1);
    B.vh -= 3.4 * a; B.vro -= side * 3.2 * a; B.vpi += 1.9 * a; B.vdx += side * 1.2 * a; B.vyaw += (Math.random() - 0.5) * 2.4 * a;
    B.rings.push({ t: 0, a: Math.min(1, a) }, { t: -0.28, a: Math.min(1, a) * 0.6 });
  }
  /* A ripple spreading from (x, y): it rocks each float as it passes. */
  function disturb(x, y, a = 1) {
    const P = cur.parts;
    if (!P || (cur.id !== 'sirensong' && cur.id !== 'dragonmere')) return;
    (P.waves || (P.waves = [])).push({ x, y, a, t0: lastT, r: 0 });
  }
  let lastT = 0, lastL = null;
  function gfWaves(P, L, t) {
    if (!P.waves || !P.waves.length) return;
    const sp = L.m * 0.11;
    for (const w of P.waves) {
      const r0 = w.r, r1 = (w.r = Math.max(0, t - w.t0) * sp), reach = L.m * (0.12 + 0.12 * w.a);
      for (const f of P.fixed) {
        if (f.k !== 'glassfloat' && f.k !== 'float') continue;
        const g = f.k === 'float' ? lnGeo(f, L, t) : gfGeo(f, L, t), d = Math.hypot(g.x - w.x, (g.yw - w.y) / 0.32);
        if (d <= r0 || d > r1 || d > reach) continue;
        const k = w.a * Math.pow(1 - d / reach, 2), B = g.B;
        if (f.k === 'float') { lnWave(f, g, w, k); continue; }
        B.vh += 2.2 * k; B.vro -= Math.sign(g.x - w.x) * 1.5 * k; B.vpi += Math.sign(g.yw - w.y) * 1.1 * k;
        B.rings.push({ t: 0, a: Math.min(1, k) * 0.7 });
      }
    }
    P.waves = P.waves.filter(w => w.r < L.m * 0.3);
  }

  // 3×3 rotations as flat arrays (row-major)
  const m3 = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
  const rx3 = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
  const ry3 = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
  const rz3 = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
  // the diamond net on a float, in its own frame: how much of a knotted line covers this point (0..1)
  function gfNet(bx, by, bz, aa) {
    const lat = Math.asin(by < -1 ? -1 : by > 1 ? 1 : by), alat = Math.abs(lat);
    // the collar where the net gathers to its knot, top and bottom
    if (alat > 1.18) return 0.9;
    const u = Math.atan2(bz, bx) * (7 / TAU), v = lat * 1.3;
    const f1 = u + v, f2 = u - v;
    const d = Math.min(Math.abs(f1 - Math.round(f1)), Math.abs(f2 - Math.round(f2))) * (0.55 + 0.45 * Math.cos(lat));
    const ring = Math.abs(alat - 1.04) * 1.2;
    const w = 0.055, dm = Math.min(d, ring);
    const c = (w - dm) / aa + 0.5;
    return c <= 0 ? 0 : c >= 1 ? 1 : c;
  }
  const pow8 = x => { x *= x; x *= x; return x * x; };
  /* Paint one float into its sprites: the float itself (above and below the water), and what of it is
     above the water, for its reflection. k: device pixels per CSS pixel. */
  function gfPaint(f, g, L, t, k) {
    const B = g.B, R = g.R, Rd = Math.max(3, R * k), S = Math.ceil(Rd * 2 + 4), c = S / 2;
    let I = B.img;
    if (!I || I.S !== S) {
      const mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = S; return cv; };
      I = B.img = { S, body: mk(), refl: mk() };
      I.bx = I.body.getContext('2d'); I.rx = I.refl.getContext('2d');
      I.bd = I.bx.createImageData(S, S); I.rd = I.rx.createImageData(S, S);
    }
    const Lu = gfLuts(cur.id), sky = Lu.sky, wat = Lu.water, moon = Lu.moon;
    const hue = f.hue.split(',').map(v => 0.18 + 0.82 * (v / 255));
    // the view from the shore down to this float, and the moon's direction from it
    const F = L.h * 1.1, a = Math.atan((g.y0 - L.horizon) / F), ca = Math.cos(a), sa = Math.sin(a);
    const Pl = PAL[cur.id].light, mx = Pl.x * L.w, my = L.horizon - Pl.y * L.horizon;
    const az = Math.atan((mx - g.x) / F), el = Math.atan((L.horizon - my) / F) + a;
    const mvx = Math.cos(el) * Math.sin(az), mvy = Math.sin(el), mvz = -Math.cos(el) * Math.cos(az);
    const mwx = mvx, mwy = ca * mvy + sa * mvz, mwz = -sa * mvy + ca * mvz;
    // the glow inside: the moon's light gathered on the side away from it
    let gx = -mvx * 0.6, gy = -mvy - 0.25, gz = 0.9; const gl = Math.hypot(gx, gy, gz); gx /= gl; gy /= gl; gz /= gl;
    const kx = -0.45, ky = 0.75, kz = 0.5, kl = Math.hypot(kx, ky, kz);
    // view → world (tipped by the look down at it); world → the float's own frame (its roll, tip and turn)
    const C = [1, 0, 0, 0, ca, sa, 0, -sa, ca];
    const M = m3(m3(m3(rz3(-B.ro), rx3(-B.pi)), ry3(-B.yaw)), C);
    const env = (dx, dy, dz, out) => {
      if (dy >= 0) {
        const u = dy / 0.42, i = Math.max(0, Math.min(47, Math.round((1 - (u > 1 ? 1 : u)) * 47))) * 3;
        out[0] = sky[i]; out[1] = sky[i + 1]; out[2] = sky[i + 2];
        // the moon's halo, and the moon itself
        const md = dx * mwx + dy * mwy + dz * mwz;
        if (md > 0.9) { const q = (md - 0.9) * 10, h = q * q * 0.5 + (md > 0.995 ? 1.6 : 0); out[0] += moon[0] * h; out[1] += moon[1] * h; out[2] += moon[2] * h; }
      } else {
        const u = -dy / 0.3, uc = u > 1 ? 1 : u, i = Math.round(uc * 47) * 3, j = Math.round((1 - Math.min(1, -dy / 0.42)) * 47) * 3, m = 0.25 + 0.5 * (1 - uc);
        out[0] = wat[i] + (sky[j] - wat[i]) * m; out[1] = wat[i + 1] + (sky[j + 1] - wat[i + 1]) * m; out[2] = wat[i + 2] + (sky[j + 2] - wat[i + 2]) * m;
      }
    };
    const e1 = [0, 0, 0], e2 = [0, 0, 0];
    const bd = I.bd.data, rd = I.rd.data, hc = g.hc, wob = t * 3 + f.ph, aa = 1.3 / Rd;
    const rope = [0.3, 0.22, 0.15], ki = Lu.key;
    for (let j = 0; j < S; j++) {
      const py0 = -(j + 0.5 - c) / Rd;
      for (let i = 0; i < S; i++) {
        const o = (j * S + i) * 4;
        let px = (i + 0.5 - c) / Rd;
        const r2 = px * px + py0 * py0, cov = Math.min(1, Math.max(0, (1 - Math.sqrt(r2)) * Rd + 0.5));
        if (cov <= 0) { bd[o + 3] = 0; rd[o + 3] = 0; continue; }
        let py = py0, nz = Math.sqrt(Math.max(0, 1 - r2));
        const hp = hc + py * ca + nz * sa, under = hp < 0;
        if (under) {
          // seen through the water: wavering, as the surface moves over it
          px += 0.06 * Math.sin(py * 9 + wob);
          const q = px * px + py * py; if (q > 1) { px /= Math.sqrt(q); py /= Math.sqrt(q); }
          nz = Math.sqrt(Math.max(0, 1 - px * px - py * py));
        }
        // the normal in the world, and in the float's own frame
        const wy = C[4] * py + C[5] * nz, wz = C[7] * py + C[8] * nz;
        const bx = M[0] * px + M[1] * py + M[2] * nz, by = M[3] * px + M[4] * py + M[5] * nz, bz = M[6] * px + M[7] * py + M[8] * nz;
        const bbx = M[0] * px + M[1] * py - M[2] * nz, bby = M[3] * px + M[4] * py - M[5] * nz, bbz = M[6] * px + M[7] * py - M[8] * nz;
        const fr = 1 - nz, fres = 0.05 + 0.95 * fr * fr * fr * fr * fr;
        // the sky mirrored in it
        const rvx = 2 * nz * px, rvy = 2 * nz * py, rvz = 2 * nz * nz - 1;
        env(rvx, C[4] * rvy + C[5] * rvz, C[7] * rvy + C[8] * rvz, e1);
        // what is behind it, seen through the hollow glass (bent a little)
        const dvx = -0.25 * px, dvy = -0.25 * py, dvz = -1;
        env(dvx, C[4] * dvy + C[5] * dvz, C[7] * dvy + C[8] * dvz, e2);
        const p = 0.55 + 0.75 / Math.max(0.18, nz);
        const cq = Math.max(0, px * gx + py * gy + nz * gz), cs = cq * cq * cq * cq;
        let cr = 0, cg = 0, cb = 0;
        for (let ch = 0; ch < 3; ch++) {
          const tr = Math.pow(hue[ch], p);
          const body = e2[ch] * tr * 1.35 + hue[ch] * (0.1 + 0.08 * fr) + (hue[ch] * 0.65 + 0.35) * cs * 1.05 * moon[ch];
          const v = body * (1 - fres) + e1[ch] * fres;
          if (ch === 0) cr = v; else if (ch === 1) cg = v; else cb = v;
        }
        // catchlights: the moon at the rim, and a soft one from the bright sky above
        const sm = Math.max(0, rvx * mvx + rvy * mvy + rvz * mvz), smk = sm > 0.96 ? Math.pow(sm, 160) * 2.2 : 0;
        const sk = Math.max(0, (rvx * kx + rvy * ky + rvz * kz) / kl), skk = pow8(pow8(sk)) * 0.9 + pow8(sk) * 0.1;
        cr += moon[0] * smk + skk * ki[0]; cg += moon[1] * smk + skk * ki[1]; cb += moon[2] * smk + skk * ki[2];
        // the net: its far side faint through the glass, its near side over it, lit from above
        const nb = gfNet(bbx, bby, bbz, aa * 1.4) * 0.3;
        if (nb > 0) { cr += (rope[0] * 0.5 * hue[0] - cr) * nb; cg += (rope[1] * 0.5 * hue[1] - cg) * nb; cb += (rope[2] * 0.5 * hue[2] - cb) * nb; }
        const nf = gfNet(bx, by, bz, aa / Math.max(0.3, nz)) * 0.92;
        if (nf > 0) {
          const lit = 0.32 + 0.55 * Math.max(0, wy) + 0.25 * fr;
          cr += (rope[0] * lit * ki[0] * 1.6 - cr) * nf; cg += (rope[1] * lit * ki[1] * 1.6 - cg) * nf; cb += (rope[2] * lit * ki[2] * 1.6 - cb) * nf;
        }
        let al = cov;
        if (under) {
          const dpt = Math.min(1, -hp / 0.8), m = 0.45 + 0.35 * dpt;
          const w0 = wat[42], w1 = wat[43], w2 = wat[44];
          cr += (w0 - cr) * m; cg += (w1 - cg) * m; cb += (w2 - cb) * m;
          al *= 0.8 - 0.4 * dpt;
        } else {
          // the reflection's picture: what is above the water, a little darker
          rd[o] = Math.min(255, cr * 200); rd[o + 1] = Math.min(255, cg * 200); rd[o + 2] = Math.min(255, cb * 215); rd[o + 3] = cov * 255;
        }
        if (under) rd[o + 3] = 0;
        // a bright lip of water where it meets the surface
        const lip = 1 - Math.abs(hp) / (0.07 + 1.5 / Rd);
        if (lip > 0) { const q = lip * 0.6 * (0.6 + 0.4 * wz); cr += (ki[0] * 0.95 - cr) * q; cg += (ki[1] * 0.95 - cg) * q; cb += (ki[2] - cb) * q; }
        bd[o] = Math.min(255, cr * 255); bd[o + 1] = Math.min(255, cg * 255); bd[o + 2] = Math.min(255, cb * 255); bd[o + 3] = al * 255;
      }
    }
    I.bx.putImageData(I.bd, 0, 0);
    I.rx.putImageData(I.rd, 0, 0);
    return I;
  }
  function drawGlassFloat(ctx, f, L, t) {
    const B = gfState(f), g = gfGeo(f, L, t), R = g.R, x = g.x, yw = g.yw;
    const k = Math.max(1, Math.min(2, ctx.getTransform().a || 1));
    // (slow devices: each float is repainted every other frame)
    if (!B.img || !lite || (B.flip = !B.flip)) gfPaint(f, g, L, t, k);
    const I = B.img, S = I.S, sz = S / k, left = x - sz / 2, top = g.cy - sz / 2;
    const rho = R * Math.sqrt(Math.max(0.05, 1 - g.hc * g.hc)), sq = 0.2 + 0.25 * Math.min(1, (g.y0 - L.horizon) / (L.h - L.horizon));
    // the glass's colour, carried onto the water around it
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, f.hue, x, yw + R * 0.35, R * 2.6, 0.14);
    ctx.restore();
    // its reflection, mirrored about the water's line and broken by the waves
    const n = 6, wl = (yw - top) * k;
    ctx.save();
    ctx.translate(0, 2 * yw); ctx.scale(1, -1);
    for (let i = 0; i < n; i++) {
      const s0 = Math.max(0, wl - (S / n) * (i + 1)), s1 = Math.max(0, wl - (S / n) * i);
      if (s1 - s0 < 0.5) continue;
      const off = Math.sin(t * 2.3 + i * 1.3 + x * 0.05) * R * 0.14 * (i + 1) / n;
      ctx.globalAlpha = 0.5 * (1 - i / (n + 1));
      ctx.drawImage(I.refl, 0, s0, S, s1 - s0, left + off, top + s0 / k, sz, (s1 - s0) / k);
    }
    ctx.restore();
    // the shade of it just under the surface, and its mooring rope going down into the dark
    ctx.save();
    ctx.translate(x, yw + R * 0.12); ctx.scale(1, sq * 1.1);
    ctx.fillStyle = rg(ctx, 0, 0, 0, R * 1.35, [[0, 'rgba(4,6,20,0.3)'], [0.65, 'rgba(4,6,20,0.12)'], [1, 'rgba(4,6,20,0)']]);
    ctx.beginPath(); ctx.arc(0, 0, R * 1.35, 0, TAU); ctx.fill();
    ctx.restore();
    const sw = Math.sin(t * 0.8 + f.ph) * R * 0.25;
    ctx.strokeStyle = 'rgba(60,70,110,0.35)'; ctx.lineWidth = Math.max(0.7, R * 0.08);
    ctx.beginPath(); ctx.moveTo(x, g.cy + R * 0.9); ctx.quadraticCurveTo(x + sw, g.cy + R * 1.8, x + sw * 0.4, g.cy + R * 2.8); ctx.stroke();
    // the float
    ctx.drawImage(I.body, 0, 0, S, S, left, top, sz, sz);
    // rings of water around it: the meniscus, and little rings it sheds as it bobs
    const key = gfLuts(cur.id).key, kc = `${Math.round(key[0] * 255)},${Math.round(key[1] * 255)},${Math.round(key[2] * 255)}`;
    ctx.lineWidth = Math.max(0.7, R * 0.07);
    ctx.strokeStyle = `rgba(${kc},0.42)`;
    ctx.beginPath(); ctx.ellipse(x, yw, rho * 1.06, rho * sq + 0.5, 0, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.strokeStyle = `rgba(${kc},0.14)`;
    ctx.beginPath(); ctx.ellipse(x, yw, rho * 1.06, rho * sq + 0.5, 0, 1.08 * Math.PI, 1.92 * Math.PI); ctx.stroke();
    for (const r of B.rings) {
      if (r.t <= 0) continue;
      const q = r.t / 1.8, rr = rho * 1.1 + R * 3.2 * (1 - Math.pow(1 - q, 2));
      ctx.strokeStyle = `rgba(${kc},${0.38 * r.a * Math.pow(1 - q, 1.5)})`;
      ctx.lineWidth = Math.max(0.6, R * 0.06 * (1 - q * 0.5));
      ctx.beginPath(); ctx.ellipse(x, yw, rr, rr * sq, 0, 0, TAU); ctx.stroke();
    }
    // a twinkle when the moon catches it
    const tw = Math.max(0, Math.sin(t * 1.3 + f.ph * 4));
    if (tw > 0.7) glow(ctx, '240,240,255', x - R * 0.38, g.cy - R * 0.45, R * 0.9, (tw - 0.7) * 1.2);
  }

  /* ================= Dragonmere's floating lanterns =================
     Paper lanterns set adrift on the crimson lake: a paper box open at the top, a candle inside, on a little
     wooden raft. They live differently from Sirensong's moored glass floats:
     - Adrift, not moored: the lake's slow current carries them across, each at its own pace, wandering a little
       nearer and farther. One that drifts into another nudges it, and both rock and turn apart.
     - The flat raft rides the swell smoothly, without bobbing, but the tall box on it rocks like a little boat:
       it lags the water's slope and swings back past upright before it settles, the top swaying more than the base.
     - They turn slowly as they go, so their corners come round and each face brightens as it turns toward you.
     - The candle lives: it flickers and breathes, leans against the lantern's sway, gutters when the lantern is
       struck and flares back, and now and then lets a spark rise out of the open top.
     - Their light is the heart of them: it glows through the paper (brightest where the flame stands behind
       it, darker toward the base, the frame's shadow across it), fills the open top, spills a warm pool on the
       water and lays a shimmering column down the lake, with the lantern itself mirrored in it, broken by the
       ripples. A bobber that strikes one tips it away, spins it and pushes it off on the current; a splash
       nearby rocks it as the ripple passes. Each is drawn as a box in 3D (raft, four paper faces, the open top)
       into its own small picture, which also makes its reflection. */
  const LN = { U: 16, hw: 0.5, y0: 0.08, y1: 1.3, rw: 0.66, r0: -0.12 };
  // the swell under a lantern (the lake is calmer than the cove), in lantern units: height, and slopes
  function lnSea(f, x, y0, t) {
    const ph = 0.7 * t - 0.03 * y0 - 0.003 * x, c1 = 1.3 * t + 0.04 * x + f.ph * 3, c2 = 3.4 * t - 0.025 * x + f.ph * 5;
    return { h: 0.07 * Math.sin(ph) + 0.03 * Math.sin(c1) + 0.02 * Math.sin(c2), roll: 0.045 * Math.cos(c1) + 0.02 * Math.cos(c2 + 1.1), pitch: 0.05 * Math.cos(ph) };
  }
  function lnState(f) {
    return f.b || (f.b = { h: 0, vh: 0, ro: 0, vro: 0, pi: 0, vpi: 0, yaw: f.ph * 3, vyaw: f.spin, vdx: 0, vdy: 0, gut: 0, lean: 0, vlean: 0, fl: 1, sparks: [], sparkT: 1 + (f.ph % 1) * 4, rings: [], touch: new Set(), img: null });
  }
  // where a lantern is: its rest point, scale, size, the water's line under it, how it rides, and the look down at it
  function lnGeo(f, L, t) {
    const wh = L.h - L.horizon, y0 = L.horizon + Math.pow(f.fy, 1.25) * wh, persp = 0.35 + (y0 - L.horizon) / wh;
    const s = f.s * persp * (L.m / 600), u = LN.U * s, B = lnState(f), x = f.fx * L.w;
    const sea = lnSea(f, x, y0, t), yw = y0 - sea.h * u * 0.6, a = Math.atan((y0 - L.horizon) / (L.h * 1.1));
    const lift = clamp(B.h - sea.h, -0.45, 0.3) * u * 0.9;
    return { x, y0, s, u, yw, oy: yw - lift, sea, B, a, top: yw - lift - LN.y1 * u * Math.cos(a) };
  }
  function lnSpark(B, n, hot = 0) {
    for (let i = 0; i < n; i++) B.sparks.push({ x: (Math.random() - 0.5) * 0.45, y: LN.y1 + 0.05, vx: (Math.random() - 0.5) * (0.25 + hot), vy: 0.45 + Math.random() * 0.5 + hot * 0.6, t: 0, life: 1.1 + Math.random() * 1.1, ph: Math.random() * TAU, r: 0.05 + Math.random() * 0.05 });
  }
  function lnStep(f, L, t, dt) {
    const g = lnGeo(f, L, t), B = g.B, sea = g.sea;
    // (a couple of small steps keep the springs steady at any frame rate)
    const n = dt > 0.02 ? 2 : 1, h = dt / n;
    for (let i = 0; i < n; i++) {
      // the raft rides the swell smoothly; the box on it rocks slowly, lagging the slope and swinging past upright
      B.vh += (12 * (sea.h - B.h) - 6.6 * B.vh) * h; B.h += B.vh * h;
      B.vro += (5 * (sea.roll - B.ro) - 0.8 * B.vro) * h; B.ro += B.vro * h;
      B.vpi += (5 * (sea.pitch - B.pi) - 0.8 * B.vpi) * h; B.pi += B.vpi * h;
      // the flame leans against the sway and the push, and swings back
      B.vlean += (40 * (clamp(B.vro * 0.45 - B.vdx * 25, -0.6, 0.6) - B.lean) - 6 * B.vlean) * h; B.lean += B.vlean * h;
    }
    // turning slowly as it drifts; a knock's spin dies away in the water
    B.vyaw += (f.spin * (0.6 + 0.4 * Math.sin(0.07 * t + f.ph * 2)) - B.vyaw) * Math.min(1, dt * 0.6);
    B.yaw += B.vyaw * dt;
    // carried on the current; a push dies away
    const damp = Math.exp(-dt * 0.9);
    B.vdx *= damp; B.vdy *= damp;
    f.fx += (f.vx + B.vdx) * dt;
    f.fy = clamp(f.fy + (0.003 * Math.sin(0.05 * t + f.ph * 4) + B.vdy) * dt, 0.05, 0.64);
    if (f.fx > 1.1) { f.fx = -0.1; B.vdx = 0; } else if (f.fx < -0.12) { f.fx = 1.08; B.vdx = 0; }
    // the candle: flicker and breath; struck, it gutters low, then flares back
    B.gut = Math.max(0, B.gut - dt * 0.8);
    const e = 1 - B.gut, flick = 0.05 * Math.sin(t * 9.1 + f.ph) + 0.04 * Math.sin(t * 13.7 + f.ph * 2) + 0.03 * Math.sin(t * 23.3 + f.ph * 3) + 0.05 * Math.sin(t * 0.9 + f.ph);
    B.fl = (1 + flick + B.gut * 0.25 * Math.sin(t * 31 + f.ph)) * (B.gut > 0 ? 0.3 + 0.7 * smooth(Math.min(1, e * 1.5)) + 0.3 * Math.sin(Math.PI * clamp01((e - 0.45) / 0.55)) : 1);
    // sparks now and then from the open top
    B.sparkT -= dt;
    if (B.sparkT <= 0) { lnSpark(B, 1); B.sparkT = 2.5 + Math.random() * 5; }
    for (const s of B.sparks) { s.t += dt; s.y += s.vy * dt; s.vy *= Math.exp(-dt * 0.6); s.x += (s.vx + Math.sin(t * 2.2 + s.ph) * 0.12) * dt; }
    if (B.sparks.length) B.sparks = B.sparks.filter(s => s.t < s.life);
    for (const r of B.rings) r.t += dt;
    if (B.rings.length && B.rings[0].t > 2) B.rings.shift();
  }
  /* Lanterns that drift together nudge each other: they ease apart, and rock and turn at the touch. */
  function lnBump(P, L, t, dt) {
    const fl = P.fixed.filter(f => f.k === 'float'), G = fl.map(f => lnGeo(f, L, t));
    for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
      const a = G[i], b = G[j], dx = b.x - a.x, dy = (b.yw - a.yw) / 0.35, d = Math.hypot(dx, dy), r = (a.u + b.u) * 0.72;
      const was = a.B.touch.has(fl[j]);
      if (d >= r) { if (was && d > r * 1.15) { a.B.touch.delete(fl[j]); b.B.touch.delete(fl[i]); } continue; }
      const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0, k = 0.09 * (1 - d / r) * dt;
      a.B.vdx -= nx * k; b.B.vdx += nx * k; a.B.vdy -= ny * k * 0.25; b.B.vdy += ny * k * 0.25;
      if (!was) {
        a.B.touch.add(fl[j]); b.B.touch.add(fl[i]);
        a.B.vro -= nx * 0.35; b.B.vro += nx * 0.35; a.B.vyaw -= 0.3 * Math.sign(ny || 1); b.B.vyaw += 0.3 * Math.sign(ny || 1);
        a.B.rings.push({ t: 0, a: 0.4 }); b.B.rings.push({ t: 0, a: 0.4 });
      }
    }
  }
  /* Something struck it (at screen x ax): it dips, tips away from the blow and rocks, spins, is pushed off on the
     current, and its candle gutters and flares, throwing up a few sparks. */
  function lnKnock(f, a, ax, L, t) {
    const g = lnGeo(f, L, t), B = g.B, side = ax === undefined ? (Math.random() < 0.5 ? -1 : 1) : clamp((g.x - ax) / Math.max(1, g.u * 0.5), -1, 1) || 1;
    B.vh -= 2.4 * a; B.vro += side * 0.95 * a; B.vpi += 0.55 * a; B.vyaw += side * 1.5 * a + (Math.random() - 0.5) * 0.6;
    B.vdx += side * 0.02 * a; B.vdy += (Math.random() - 0.5) * 0.01 * a;
    B.gut = Math.min(1, B.gut + 0.85 * a);
    lnSpark(B, 3 + Math.round(Math.random() * 3), 0.6);
    B.rings.push({ t: 0, a: Math.min(1, a) }, { t: -0.3, a: Math.min(1, a) * 0.6 });
  }
  // as a ripple passes: lifted, rocked away from where it came from
  function lnWave(f, g, w, k) {
    const B = g.B;
    B.vh += 1.3 * k; B.vro += Math.sign(g.x - w.x) * 0.6 * k; B.vpi += Math.sign(g.yw - w.y) * 0.35 * k;
    B.rings.push({ t: 0, a: Math.min(1, k) * 0.6 });
  }

  /* Paint one lantern into its picture: the raft, the paper faces turned toward you, the glowing open top, and
     what sinks below the water tinted by it. k: device pixels per CSS pixel. */
  function lnPaint(f, g, t, k) {
    const B = g.B, u = g.u * k, Wd = Math.ceil(3.2 * u) + 4, Hd = Math.ceil(2.45 * u) + 4, ox = Wd / 2, oy = Math.ceil(1.78 * u) + 2;
    let I = B.img;
    if (!I || I.W !== Wd || I.H !== Hd) {
      const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Hd;
      I = B.img = { W: Wd, H: Hd, ox, oy, cv, x: cv.getContext('2d') };
    }
    const x = I.x, ca = Math.cos(g.a), sa = Math.sin(g.a), lift = (g.yw - g.oy) * k, fl = B.fl;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.clearRect(0, 0, Wd, Hd);
    // the lantern's frame: its roll (across), pitch (toward you) and turn
    const M = m3(m3(rz3(-B.ro), rx3(B.pi)), ry3(B.yaw));
    const P = (px, py, pz) => { const wx = M[0] * px + M[1] * py + M[2] * pz, wy = M[3] * px + M[4] * py + M[5] * pz, wz = M[6] * px + M[7] * py + M[8] * pz; return [ox + wx * u, oy - lift - (wy * ca - wz * sa) * u]; };
    const vis = (nx, ny, nz) => (M[3] * nx + M[4] * ny + M[5] * nz) * sa + (M[6] * nx + M[7] * ny + M[8] * nz) * ca;
    // a face as a unit square: (0,0) its bottom-left, (1,0) bottom-right, (0,1) top-left
    const onFace = (p0, p1, p3) => x.setTransform(p1[0] - p0[0], p1[1] - p0[1], p3[0] - p0[0], p3[1] - p0[1], p0[0], p0[1]);
    const sides = (hw, y0, y1) => [
      { n: [0, 0, 1], q: [[-hw, y0, hw], [hw, y0, hw], [-hw, y1, hw]], ux: 1 },
      { n: [1, 0, 0], q: [[hw, y0, hw], [hw, y0, -hw], [hw, y1, hw]], ux: 0 },
      { n: [0, 0, -1], q: [[hw, y0, -hw], [-hw, y0, -hw], [hw, y1, -hw]], ux: -1 },
      { n: [-1, 0, 0], q: [[-hw, y0, -hw], [-hw, y0, hw], [-hw, y1, -hw]], ux: 0 },
    ];
    const mix = (A, Bc, q) => `rgb(${Math.round(A[0] + (Bc[0] - A[0]) * q)},${Math.round(A[1] + (Bc[1] - A[1]) * q)},${Math.round(A[2] + (Bc[2] - A[2]) * q)})`;
    // the raft: dark wood, moonlit along its top edge
    const rw = LN.rw, r0 = LN.r0, r1 = LN.y0;
    for (const F of sides(rw, r0, r1)) {
      const v = vis(...F.n); if (v <= 0.01) continue;
      onFace(P(...F.q[0]), P(...F.q[1]), P(...F.q[2]));
      x.fillStyle = mix([28, 10, 10], [96, 42, 30], 0.25 + 0.45 * v); x.fillRect(0, 0, 1, 1);
      x.fillStyle = `rgba(255,170,120,${0.28 * v})`; x.fillRect(0, 0.78, 1, 0.22);
    }
    if (vis(0, 1, 0) > 0.01) {
      onFace(P(-rw, r1, rw), P(rw, r1, rw), P(-rw, r1, -rw));
      x.fillStyle = mix([40, 15, 12], [120, 52, 32], 0.4); x.fillRect(0, 0, 1, 1);
      // the candle's light falling on the raft around the paper
      const gr = x.createRadialGradient(0.5, 0.5, 0.2, 0.5, 0.5, 0.75);
      gr.addColorStop(0, `rgba(255,180,110,${0.55 * fl})`); gr.addColorStop(1, 'rgba(255,150,90,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 1, 1);
    }
    // the paper, lit from within
    const hw = LN.hw, y0 = LN.y0, y1 = LN.y1, motif = f.motif;
    sides(hw, y0, y1).forEach((F, i) => {
      const v = vis(...F.n); if (v <= 0.01) return;
      onFace(P(...F.q[0]), P(...F.q[1]), P(...F.q[2]));
      const lum = clamp01(fl * (0.6 + 0.4 * v));
      x.fillStyle = mix([92, 26, 22], [246, 160, 92], lum); x.fillRect(0, 0, 1, 1);
      // the flame's hot spot behind the paper, swaying with its lean
      const hx = 0.5 + B.lean * F.ux * 0.45, hot = 0.45 + 0.55 * v;
      const gr = x.createRadialGradient(hx, 0.42, 0, hx, 0.42, 0.62);
      gr.addColorStop(0, `rgba(255,250,228,${clamp01(0.95 * fl * hot)})`); gr.addColorStop(0.4, `rgba(255,218,150,${clamp01(0.6 * fl * hot)})`); gr.addColorStop(1, 'rgba(255,190,120,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 1, 1);
      // darker toward the base and the corners
      let lgr = x.createLinearGradient(0, 0, 0, 0.4); lgr.addColorStop(0, 'rgba(70,18,14,0.42)'); lgr.addColorStop(1, 'rgba(70,18,14,0)');
      x.fillStyle = lgr; x.fillRect(0, 0, 1, 1);
      lgr = x.createLinearGradient(0, 0, 1, 0); lgr.addColorStop(0, 'rgba(90,24,18,0.3)'); lgr.addColorStop(0.18, 'rgba(90,24,18,0)'); lgr.addColorStop(0.82, 'rgba(90,24,18,0)'); lgr.addColorStop(1, 'rgba(90,24,18,0.3)');
      x.fillStyle = lgr; x.fillRect(0, 0, 1, 1);
      // a painted design on every other face, its ink shadowed through the paper
      if (i % 2 === 0) {
        x.strokeStyle = x.fillStyle = `rgba(130,30,26,${0.34 * (0.5 + 0.5 * lum)})`; x.lineWidth = 0.055;
        x.beginPath();
        if (motif === 0) { x.arc(0.5, 0.48, 0.2, 0, TAU); x.stroke(); x.beginPath(); x.arc(0.5, 0.48, 0.07, 0, TAU); x.fill(); }
        else if (motif === 1) { for (const d of [-1, 0, 1]) { x.beginPath(); x.ellipse(0.5 + d * 0.13, 0.42 + Math.abs(d) * -0.03, 0.07, 0.17, d * 0.5, 0, TAU); x.fill(); } }
        else { for (const yy of [0.36, 0.54]) { x.beginPath(); x.arc(0.5, yy, 0.2, Math.PI * 0.05, Math.PI * 0.95); x.stroke(); } x.beginPath(); x.arc(0.5, 0.36, 0.09, Math.PI * 0.05, Math.PI * 0.95); x.stroke(); }
      }
      // the frame: corner posts, a rail at the foot, and a crossbar's shadow through the paper
      x.fillStyle = 'rgba(52,16,14,0.92)';
      x.fillRect(0, 0, 0.07, 1); x.fillRect(0.93, 0, 0.07, 1); x.fillRect(0, 0, 1, 0.06);
      x.fillStyle = 'rgba(110,34,24,0.32)'; x.fillRect(0.07, 0.3, 0.86, 0.03);
      // the lacquered band at the top, its rim catching the moon
      x.fillStyle = mix([110, 24, 22], [214, 70, 58], 0.35 + 0.5 * v); x.fillRect(0, 0.87, 1, 0.13);
      x.fillStyle = 'rgba(255,190,160,0.45)'; x.fillRect(0, 0.975, 1, 0.025);
    });
    // the open top: the inside lit by the candle, the flame's tip at its heart
    const vt = vis(0, 1, 0);
    if (vt > 0.02) {
      onFace(P(-hw, y1, hw), P(hw, y1, hw), P(-hw, y1, -hw));
      x.fillStyle = 'rgb(96,26,22)'; x.fillRect(0, 0, 1, 1);
      const cx = 0.5 + B.lean * 0.25, gr = x.createRadialGradient(cx, 0.5, 0, cx, 0.5, 0.5);
      gr.addColorStop(0, `rgba(255,250,225,${clamp01(fl)})`); gr.addColorStop(0.35, `rgba(255,200,120,${clamp01(0.85 * fl)})`); gr.addColorStop(1, 'rgba(190,70,40,0.2)');
      x.fillStyle = gr; x.fillRect(0.06, 0.06, 0.88, 0.88);
      x.fillStyle = 'rgba(70,16,14,0.95)';
      x.fillRect(0, 0, 1, 0.06); x.fillRect(0, 0.94, 1, 0.06); x.fillRect(0, 0, 0.06, 1); x.fillRect(0.94, 0, 0.06, 1);
    }
    // below the water line: seen dimly through the lake
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(46,10,38,0.68)'; x.fillRect(0, oy, Wd, Hd - oy);
    x.globalCompositeOperation = 'source-over';
    return I;
  }
  function drawLantern(ctx, f, L, t) {
    const B = lnState(f), g = lnGeo(f, L, t), u = g.u, x = g.x, yw = g.yw, fl = B.fl;
    const k = Math.max(1, Math.min(2, ctx.getTransform().a || 1));
    // (slow devices: each lantern is repainted every other frame)
    if (!B.img || !lite || (B.flip = !B.flip)) lnPaint(f, g, t, k);
    const I = B.img, sw = I.W / k, left = x - I.ox / k, top = yw - I.oy / k, sq = 0.2 + 0.22 * Math.min(1, (g.y0 - L.horizon) / (L.h - L.horizon));
    // the warm pool of its light on the water
    glow(ctx, '255,165,85', x, yw + u * 0.35, u * 3.4, 0.32 * fl);
    // its light laid down the lake: a column of glints that waver and break with the ripples
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // (slow devices: fewer glints, fewer slices of the reflection, one halo)
    const n = lite ? 5 : 7, hh = Math.max(1, u * 0.07);
    for (let i = 0; i < n; i++) {
      const yy = yw + u * (0.3 + i * 0.42), w = u * (0.55 - 0.04 * i) * (0.75 + 0.25 * Math.sin(t * 1.9 + i * 2.1 + f.ph));
      const off = Math.sin(t * 1.2 + i * 0.9 + f.ph * 2) * u * 0.12 * (1 + i * 0.25);
      const al = fl * 0.4 * Math.pow(1 - i / (n + 0.5), 1.3) * (0.55 + 0.45 * Math.sin(t * 2.4 + i * 1.7 + f.ph));
      if (al < 0.02) continue;
      ctx.fillStyle = `rgba(255,186,118,${al})`;
      if (Math.sin(t * 0.8 + i * 1.3 + f.ph) > 0.3) {
        const gap = w * (0.25 + 0.15 * Math.sin(t * 1.3 + i));
        ctx.fillRect(x + off - w, yy, w - gap / 2, hh); ctx.fillRect(x + off + gap / 2, yy, w - gap / 2, hh);
      } else ctx.fillRect(x + off - w, yy, w * 2, hh);
    }
    ctx.restore();
    // the lantern itself mirrored in the water, broken by the waves
    const wl = I.oy, ns = lite ? 3 : 6;
    ctx.save();
    ctx.translate(0, 2 * yw); ctx.scale(1, -1);
    for (let i = 0; i < ns; i++) {
      const s0 = Math.max(0, wl - (wl / ns) * (i + 1)), s1 = Math.max(0, wl - (wl / ns) * i);
      if (s1 - s0 < 0.5) continue;
      const off = Math.sin(t * 2.1 + i * 1.3 + x * 0.05) * u * 0.16 * (i + 1) / ns;
      ctx.globalAlpha = 0.34 * (1 - i / (ns + 1));
      ctx.drawImage(I.cv, 0, s0, I.W, s1 - s0, left + off, top + s0 / k, sw, (s1 - s0) / k);
    }
    ctx.restore();
    // the lantern
    ctx.drawImage(I.cv, 0, 0, I.W, I.H, left, top, sw, I.H / k);
    // its glow in the night air, swaying with the flame
    const cy = g.oy - u * 0.72 * Math.cos(g.a), lx = x + B.lean * u * 0.15 + Math.sin(B.ro) * u * 0.6;
    glow(ctx, '255,200,120', lx, cy, u * 1.35, 0.42 * fl);
    if (!lite) glow(ctx, '255,170,90', lx, cy, u * 2.6, 0.16 * fl);
    // the water lapping at the raft, and rings it sheds as it rocks or is struck
    const rho = u * LN.rw * 1.15;
    ctx.lineWidth = Math.max(0.6, u * 0.05);
    ctx.strokeStyle = `rgba(255,196,150,${0.13 * Math.min(1.2, fl)})`;
    ctx.beginPath(); ctx.ellipse(x, yw, rho, rho * sq + 0.5, 0, 0.08 * Math.PI, 0.92 * Math.PI); ctx.stroke();
    for (const r of B.rings) {
      if (r.t <= 0) continue;
      const q = r.t / 2, rr = rho + u * 2.6 * (1 - Math.pow(1 - q, 2));
      ctx.strokeStyle = `rgba(255,190,150,${0.34 * r.a * Math.pow(1 - q, 1.5)})`;
      ctx.lineWidth = Math.max(0.6, u * 0.045 * (1 - q * 0.5));
      ctx.beginPath(); ctx.ellipse(x, yw, rr, rr * sq, 0, 0, TAU); ctx.stroke();
    }
    // sparks rising from the open top, fading as they cool
    if (B.sparks.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const s of B.sparks) {
        const q = s.t / s.life, a = (q < 0.15 ? q / 0.15 : 1) * Math.pow(1 - q, 1.4);
        const sx = x + (s.x + Math.sin(B.ro) * LN.y1) * u, sy = g.oy - s.y * u * Math.cos(g.a);
        glow(ctx, '255,170,90', sx, sy, u * s.r * 5, a * 0.5);
        glow(ctx, '255,240,200', sx, sy, u * s.r * 1.6, a);
      }
      ctx.restore();
    }
  }

  /* What floats or stands on the water where a cast could strike it: its footprint on the water (an ellipse
     around x, y), the height it stands to, and what it is made of. Positions include any bob from a knock. */
  const knockDip = (f, t) => { const e = t - (f.hitT ?? -99); return e > 0 && e < 3 ? Math.sin(e * 13) * Math.exp(-e * 3) * (f.hitA || 1) : 0; };
  function obstacles(L, t) {
    const P = cur.parts, wh = L.h - L.horizon, out = [];
    if (!P) return out;
    for (const f of P.fixed) {
      const y = L.horizon + Math.pow(f.fy, 1.25) * wh, persp = 0.35 + (y - L.horizon) / wh, x = f.fx * L.w, s = f.s * persp * (L.m / 600), d = knockDip(f, t);
      if (f.k === 'pad') out.push({ f, kind: 'leaf', x, y: y + d * 2.5 * s, rx: 22 * s, ry: 22 * s * 0.38, top: y + d * 2.5 * s, s });
      else if (f.k === 'frond') out.push({ f, kind: 'leaf', x, y: y + d * 2.5 * s, rx: 30 * s, ry: 30 * s * 0.3, top: y + d * 2.5 * s, s });
      else if (f.k === 'floe') out.push({ f, kind: 'ice', x: x + s, y: y + 2 * s, rx: 45 * s, ry: 8 * s, top: y - 5 * s + d * 2 * s, s });
      else if (f.k === 'float') {
        const g = lnGeo(f, L, t);
        out.push({ f, kind: 'paper', x: g.x, y: g.yw, rx: g.u * 0.8, ry: Math.max(g.u * 0.3, 4), top: g.top, s: g.s, body: { x: g.x, y: (g.top + g.oy) / 2, r: Math.max(g.u * 0.85, 12) } });
      }
      else if (f.k === 'post') { const ph = L.m / 600 * f.s; out.push({ f, kind: 'wood', x, y, rx: 8 * ph, ry: 5 * ph, top: y - 50 * ph, post: true, s: ph }); }
      else if (f.k === 'glassfloat') {
        const g = gfGeo(f, L, t);
        out.push({ f, kind: 'glass', x: g.x, y: g.yw, rx: g.R * 1.1, ry: Math.max(g.R * 0.45, 4), top: g.cy - g.R, s: g.s, body: { x: g.x, y: g.cy, r: Math.max(g.R * 1.3, 12) } });
      }
    }
    return out;
  }
  /* Something struck it: it dips, rocks and settles. */
  function knock(f, t, a = 1, at) {
    f.hitT = t; f.hitA = a;
    if (f.k === 'glassfloat' && lastL) gfKnock(f, a, at, lastL, t);
    else if (f.k === 'float' && lastL) lnKnock(f, a, at, lastL, t);
  }

  /* Lily pad positions (for the frog). */
  function pads(L) {
    const wh = L.h - L.horizon, out = [];
    for (const f of (cur.parts ? cur.parts.fixed : [])) {
      if (f.k !== 'pad') continue;
      const y = L.horizon + Math.pow(f.fy, 1.25) * wh, persp = 0.35 + (y - L.horizon) / wh;
      out.push({ x: f.fx * L.w, y, s: f.s * persp * (L.m / 600), r: 22 * f.s * persp * (L.m / 600) });
    }
    return out;
  }

  function drawWater(ctx, L, t) {
    const id = cur.id, Pal = PAL[id], { w, h, horizon } = L;
    const wh = h - horizon;
    ctx.fillStyle = lg(ctx, 0, horizon, 0, h, Pal.water);
    ctx.fillRect(0, horizon, w, wh);

    // mirrored, rippling reflection of the scenery
    const bg = cur.bg, dpr = cur.scale;
    const reflH = Math.min(wh, horizon);
    const step = 3;
    ctx.globalAlpha = Pal.refl;
    for (let y = 0; y < reflH; y += step) {
      const k = y / reflH;
      const off = Math.sin(y * 0.11 + t * 1.6) * (1 + k * 8) + Math.sin(y * 0.035 - t * 0.8) * k * 6;
      const sy = horizon - y - step;
      if (sy < 0) break;
      ctx.drawImage(bg, 0, sy * dpr, bg.width, step * dpr, off, horizon + y, w, step + 0.6);
    }
    ctx.globalAlpha = 1;
    if (id === 'frostveil') drawAurora(ctx, L, t, 0.45, true);

    // fade reflection into deep water
    ctx.fillStyle = lg(ctx, 0, horizon, 0, h, Pal.water.map(([o, c]) => [o, rgbA(c, Math.min(1, 0.12 + o * 1.1))]));
    ctx.fillRect(0, horizon, w, wh);

    // light path under the sun/moon
    const lx = Pal.light.x * w;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 50; i++) {
      const k = i / 50, y = horizon + 2 + Math.pow(k, 1.6) * wh * 0.92;
      const spread = (6 + k * 80) * (L.m / 700);
      const x = lx + Math.sin(i * 12.9898 + t * (0.9 + (i % 5) * 0.25)) * spread;
      const len = (8 + k * 60) * (L.m / 700) * (0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.3));
      ctx.fillStyle = `rgba(${Pal.light.rgb},${0.32 * (1 - k * 0.75) * Pal.glint})`;
      ctx.fillRect(x - len / 2, y, len, 1 + k * 2.4);
    }
    // scattered glints
    for (const g of cur.parts.glints) {
      const y = horizon + 3 + Math.pow(g.fy, 1.7) * wh;
      const x = ((g.fx * (w + 60) + t * g.sp * (6 + g.fy * 22)) % (w + 60)) - 30;
      const a = Math.pow(Math.max(0, Math.sin(t * g.sp * 1.4 + g.ph)), 3) * Pal.glint * 0.55;
      if (a < 0.02) continue;
      const len = (3 + g.fy * 26) * (L.m / 700);
      ctx.fillStyle = `rgba(${Pal.glintRgb},${a})`;
      ctx.fillRect(x - len / 2, y, len, 1 + g.fy * 1.6);
    }
    ctx.restore();

    // a soft horizon line
    ctx.fillStyle = lg(ctx, 0, horizon - 2, 0, horizon + 6, [[0, 'rgba(255,255,255,0)'], [0.5, `rgba(${Pal.light.rgb},0.2)`], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(0, horizon - 2, w, 8);
  }

  /* Things floating on the water (drawn before the bobber/line). */
  function drawSurface(ctx, L, t) {
    const id = cur.id, P = cur.parts, wh = L.h - L.horizon;
    if (id === 'sirensong') {
      // the glowing tide: sparks of blue-green light in the water, brightening as each swell rolls in
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      P.list.forEach((p, i) => {
        if (p.k !== 'glim' || (lite && i % 3 === 0)) return;
        const y = L.horizon + 2 + Math.pow(p.fy, 1.3) * wh, k = 0.35 + (y - L.horizon) / wh, swell = 0.5 + 0.5 * Math.sin(t * 0.9 - y * 0.035);
        const a = Math.pow(Math.max(0, Math.sin(t * p.sp + p.ph)), 2) * (0.25 + 0.75 * swell * swell);
        if (a < 0.03) return;
        glow(ctx, '90,220,255', p.x, y, 12 * k * (L.m / 700) + 3, a * 0.45);
        glow(ctx, '210,255,255', p.x, y, 3 * k * (L.m / 700) + 1, a * 0.9);
      });
      ctx.restore();
    }
    if (id === 'dragonmere') {
      for (const p of P.list) {
        if (p.k !== 'lantern' || p.age > 4.5) continue;
        const s = p.s * (L.m / 600), y = L.horizon + 1.5;
        const up = smooth(clamp01((L.horizon - (p.y - 8 * s)) / (16 * s)));
        // the warm light it casts on the water just beneath it, fading as it lifts away
        glow(ctx, '255,160,80', p.x, y + 1, 16 * s, 0.22 * up * smooth(clamp01((p.age - 0.3) / 2.6)) * (1 - clamp01((p.age - 2.2) / 2.3)));
        // rings spreading where it broke the surface
        ctx.lineWidth = 1;
        for (const lag of [0, 0.9, 1.8]) {
          const a = p.age - lag;
          if (a <= 0 || a > 2.7) continue;
          const k = a / 2.7, rx = (3 + 26 * (1 - Math.pow(1 - k, 2))) * s;
          ctx.strokeStyle = `rgba(255,205,160,${0.34 * Math.pow(1 - k, 1.6) * Math.min(1, a * 4)})`;
          ctx.beginPath(); ctx.ellipse(p.x0, y, rx, rx * 0.14, 0, 0, TAU); ctx.stroke();
        }
      }
    }
    if (id === 'emberfern') {
      // the volcano's fire mirrored on the lake, a broken column of orange under it
      const V = cone(L), breath = 0.65 + 0.2 * Math.sin(t * 0.7) + 0.15 * Math.sin(t * 1.9);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const k = i / 14, y = L.horizon + 2 + Math.pow(k, 1.5) * wh * 0.5, len = (4 + k * 34) * (L.m / 700) * (0.6 + 0.4 * Math.sin(t * 1.9 + i * 1.7));
        ctx.fillStyle = `rgba(255,${120 + i * 4},70,${(0.3 * (1 - k) * breath).toFixed(3)})`;
        ctx.fillRect(V.x - len / 2 + Math.sin(i * 7.3 + t * 1.1) * (3 + k * 14), y, len, 1 + k * 2);
      }
      ctx.restore();
    }
    for (const f of P.fixed) {
      const y0 = L.horizon + Math.pow(f.fy, 1.25) * wh;
      const persp = 0.35 + (y0 - L.horizon) / wh;
      const x = f.fx * L.w;
      const s = f.s * persp * (L.m / 600);
      // a knock from a bobber: it dips, rocks and settles
      const kn = knockDip(f, t), y = y0 + (f.k === 'post' ? 0 : kn * (f.k === 'float' ? 3 : 2.5) * s);
      if (f.k === 'pad') {
        ctx.save(); ctx.translate(x, y + Math.sin(t * 0.8 + f.ph) * 1.2); ctx.rotate(kn * 0.05); ctx.scale(1, 0.38);
        ctx.fillStyle = 'rgba(30,60,45,0.35)'; ctx.beginPath(); ctx.arc(2, 3, 22 * s, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4f8a5a';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 22 * s, 0.25 + f.ph, TAU - 0.25 + f.ph); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(160,210,150,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
        if (f.flower) {
          ctx.save(); ctx.translate(x - 3 * s, y - 4 * s);
          for (let i = 0; i < 6; i++) {
            ctx.save(); ctx.rotate((i - 2.5) * 0.35);
            ctx.fillStyle = i % 2 ? '#ffd6e2' : '#f7b8cc';
            ctx.beginPath(); ctx.ellipse(0, -6 * s, 3 * s, 7 * s, 0, 0, TAU); ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.arc(0, -2 * s, 2.4 * s, 0, TAU); ctx.fill();
          ctx.restore();
        }
      } else if (f.k === 'post') {
        const ph = L.m / 600 * f.s;
        const top = y - 90 * ph;
        ctx.fillStyle = '#2a1d2c'; ctx.fillRect(x - 3 * ph, top, 6 * ph, 90 * ph);
        ctx.fillRect(x - 3 * ph, top, 18 * ph, 3 * ph);
        const flick = 0.85 + Math.sin(t * 9 + x) * 0.05 + Math.sin(t * 13.3 + x) * 0.05;
        glow(ctx, '255,190,110', x + 15 * ph, top + 16 * ph, 60 * ph, 0.55 * flick);
        ctx.save();
        ctx.translate(x + 15 * ph, top + 2 * ph);
        ctx.rotate(Math.sin(t * 1.2 + x * 0.01) * 0.09 + kn * 0.35);
        ctx.strokeStyle = '#3b2a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 3 * ph); ctx.stroke();
        ctx.fillStyle = '#3b2a2a'; ctx.fillRect(-5 * ph, 2 * ph, 10 * ph, 3 * ph);
        ctx.fillStyle = `rgba(255,214,140,${flick})`; ctx.fillRect(-4 * ph, 5 * ph, 8 * ph, 14 * ph);
        ctx.fillStyle = `rgba(255,250,225,${flick})`; ctx.fillRect(-1.6 * ph, 8 * ph, 3.2 * ph, 8 * ph);
        ctx.restore();
        glow(ctx, '255,180,100', x + 15 * ph, y + 20 * ph, 30 * ph, 0.25 * flick);
        ctx.fillStyle = 'rgba(255,190,120,0.25)';
        for (let i = 0; i < 5; i++) ctx.fillRect(x + 15 * ph - (10 - i) * ph, y + (4 + i * 7) * ph, (20 - i * 2) * ph, 1.4);
      } else if (f.k === 'floe') {
        ctx.save(); ctx.translate(x, y + Math.sin(t * 0.7 + f.ph) * 1.5); ctx.rotate(kn * 0.04);
        ctx.fillStyle = 'rgba(10,30,50,0.4)'; ctx.beginPath(); ctx.ellipse(3, 5 * s, 46 * s, 8 * s, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d9ebf8';
        ctx.beginPath(); ctx.moveTo(-44 * s, 2 * s); ctx.lineTo(-30 * s, -7 * s); ctx.lineTo(10 * s, -9 * s); ctx.lineTo(40 * s, -4 * s); ctx.lineTo(46 * s, 3 * s); ctx.lineTo(-20 * s, 6 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#9fc3df'; ctx.beginPath(); ctx.moveTo(-44 * s, 2 * s); ctx.lineTo(46 * s, 3 * s); ctx.lineTo(30 * s, 8 * s); ctx.lineTo(-30 * s, 7 * s); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (f.k === 'vent') {
        // a hot spring: a warm glow under the water, bubbles breaking in rings, steam curling up off it
        glow(ctx, '255,170,90', x, y0, 26 * s, 0.18 + 0.06 * Math.sin(t * 2 + f.ph));
        ctx.lineWidth = Math.max(0.8, s * 1.1);
        for (let k = 0; k < 3; k++) {
          const u = (t * 0.55 + k / 3 + f.ph) % 1, rx = (3 + u * 20) * s;
          ctx.strokeStyle = `rgba(255,236,210,${(0.42 * (1 - u)).toFixed(3)})`;
          ctx.beginPath(); ctx.ellipse(x + Math.sin(k * 2.3 + f.ph) * 4 * s, y0, rx, rx * 0.22, 0, 0, TAU); ctx.stroke();
        }
        for (let k = 0; k < 4; k++) {
          const u = (t * 0.6 + k * 0.29 + f.ph * 0.7) % 1;
          if (u < 0.2) { ctx.fillStyle = `rgba(255,250,240,${(0.7 * (1 - u / 0.2)).toFixed(3)})`; ctx.beginPath(); ctx.arc(x + Math.sin(k * 4.1 + f.ph) * 6 * s, y0 - u * 6 * s, (1 + u * 6) * s * 0.6, 0, TAU); ctx.fill(); }
        }
        for (let k = 0; k < (lite ? 3 : 5); k++) {
          const u = (t * 0.12 + k / 5 + f.ph) % 1, py = y0 - u * 90 * s, px = x + Math.sin(u * 5 + t * 0.6 + k) * 10 * s * u + u * 14 * s;
          glow(ctx, '255,238,226', px, py, (8 + u * 30) * s, 0.2 * Math.sin(u * Math.PI));
        }
      } else if (f.k === 'frond') {
        // a fern frond adrift, rocking on the water, a glint of wet along its stem
        ctx.save(); ctx.translate(x, y + Math.sin(t * 0.8 + f.ph) * 1.2); ctx.rotate(kn * 0.05); ctx.scale(1, 0.34); ctx.rotate(f.rot + Math.sin(t * 0.2 + f.ph) * 0.08);
        const len = 30 * s;
        ctx.fillStyle = 'rgba(10,30,26,0.35)'; ctx.beginPath(); ctx.ellipse(2, 4, len * 1.05, len * 0.32, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#5a7a34'; ctx.lineWidth = Math.max(1, s * 1.6); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-len, 0); ctx.quadraticCurveTo(0, -len * 0.12, len, 0); ctx.stroke();
        for (let k = 0.06; k < 0.96; k += 0.07) {
          const px = -len + k * 2 * len, py = -len * 0.12 * 4 * k * (1 - k), ll = len * 0.3 * (1 - Math.abs(k - 0.4) * 1.1);
          ctx.strokeStyle = k % 0.14 < 0.07 ? '#6c9040' : '#4e7230'; ctx.lineWidth = Math.max(1, s * 2.4);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ll * 0.4, py - ll); ctx.moveTo(px, py); ctx.lineTo(px + ll * 0.4, py + ll); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,230,180,0.35)'; ctx.lineWidth = Math.max(0.6, s * 0.6); ctx.beginPath(); ctx.moveTo(-len * 0.6, -len * 0.06); ctx.quadraticCurveTo(0, -len * 0.14, len * 0.5, -len * 0.04); ctx.stroke();
        ctx.restore();
      } else if (f.k === 'glassfloat') {
        drawGlassFloat(ctx, f, L, t);
      } else if (f.k === 'float') {
        drawLantern(ctx, f, L, t);
      }
    }
  }

  /* Foreground: dock and reeds (drawn after the line, before the rod). */
  function drawFront(ctx, L, t) {
    const id = cur.id, Pal = PAL[id];
    // the dock you stand on, dressed for each water (js/docks.js)
    Docks.draw(ctx, L, t, id, Pal);

    if (id === 'emberfern') {
      // great fern fronds leaning in from the right, stirring in the warm air, and a young one still curled
      const m = L.m, bx = L.w + m * 0.02, by = L.h + m * 0.02;
      for (const [len, a0, ph] of [[0.46, -2.05, 0], [0.38, -2.4, 1.3], [0.3, -1.75, 2.1]]) {
        const sw = Math.sin(t * 0.7 + ph) * 0.04 + Math.sin(t * 1.7 + ph * 2) * 0.012, a = a0 + sw, Lh = m * len;
        const P1 = [bx + Math.cos(a) * Lh * 0.6, by + Math.sin(a) * Lh * 0.75], P2 = [bx + Math.cos(a) * Lh, by + Math.sin(a) * Lh * 0.45 + Lh * 0.12];
        const at = k => [bx * (1 - k) * (1 - k) + 2 * P1[0] * k * (1 - k) + P2[0] * k * k, by * (1 - k) * (1 - k) + 2 * P1[1] * k * (1 - k) + P2[1] * k * k];
        ctx.strokeStyle = '#142014'; ctx.lineWidth = m * 0.008; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(...P1, ...P2); ctx.stroke();
        for (let k = 0.14; k < 0.98; k += 0.035) {
          const [px, py] = at(k), [qx, qy] = at(k + 0.02), dx = qx - px, dy = qy - py, dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, ll = Lh * 0.13 * (1 - k * 0.7);
          for (const sd of [-1, 1]) {
            ctx.strokeStyle = sd < 0 ? '#1e3018' : '#172616'; ctx.lineWidth = Math.max(1.5, m * 0.009 * (1 - k * 0.5));
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (nx * sd + dx / dl * 0.6) * ll, py + (ny * sd + dy / dl * 0.6) * ll); ctx.stroke();
          }
          if (k > 0.3 && k < 0.8) { ctx.strokeStyle = 'rgba(255,170,100,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - nx * ll * 0.9, py - ny * ll * 0.9); ctx.stroke(); }
        }
      }
      const fx = L.w - m * 0.1, fy = L.h - m * 0.2 + Math.sin(t * 0.9) * m * 0.004;
      ctx.strokeStyle = '#2a3a1c'; ctx.lineWidth = m * 0.007;
      ctx.beginPath(); ctx.moveTo(L.w - m * 0.08, L.h + 2); ctx.quadraticCurveTo(fx - m * 0.03, L.h - m * 0.1, fx, fy); ctx.stroke();
      ctx.beginPath(); ctx.arc(fx + m * 0.012, fy, m * 0.012, Math.PI, Math.PI * 2.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(fx + m * 0.014, fy + m * 0.002, m * 0.005, 0, TAU); ctx.stroke();
    }
    if (id === 'lanternfen' || id === 'mistwillow') {
      const col = id === 'lanternfen' ? '#1d1426' : '#3e6a4c';
      const rnd = seeded(id === 'lanternfen' ? 4 : 9);
      const clumps = id === 'lanternfen' ? [[L.w * 0.98, 1.1], [L.w * 0.9, 0.8]] : [[L.w * 0.99, 0.8]];
      for (const [cx, sc] of clumps) {
        for (let i = 0; i < 16; i++) {
          const bx = cx + (rnd() - 0.5) * L.m * 0.14, hgt = L.m * (0.16 + rnd() * 0.22) * sc;
          const sway = Math.sin(t * 0.9 + i * 0.7) * hgt * 0.06;
          ctx.strokeStyle = col; ctx.lineWidth = 2 + rnd() * 2.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(bx, L.h + 4); ctx.quadraticCurveTo(bx + sway * 0.3, L.h - hgt * 0.5, bx + sway, L.h - hgt); ctx.stroke();
          if (id === 'lanternfen' && i % 3 === 0) {
            ctx.fillStyle = '#3a2420';
            ctx.beginPath(); ctx.ellipse(bx + sway, L.h - hgt + 10, 3.4, 11, sway * 0.01, 0, TAU); ctx.fill();
          }
        }
      }
    }
  }

  /* Airborne particles over everything. */
  function drawAir(ctx, L, t) {
    const P = cur.parts;
    // snow is drawn in four batches by brightness, each one path, rather than flake by flake
    if (cur.id === 'frostveil') {
      const bins = [[], [], [], []];
      P.list.forEach((p, i) => {
        if (p.k !== 'snow' || (lite && i % 5 > 2)) return;
        bins[Math.min(3, Math.floor((0.5 + 0.5 * Math.sin(p.ph + t)) * 4))].push(p);
      });
      bins.forEach((b, i) => {
        if (!b.length) return;
        ctx.fillStyle = `rgba(240,248,255,${(0.55 + 0.35 * ((i + 0.5) / 4 * 2 - 1)).toFixed(3)})`;
        ctx.beginPath();
        for (const p of b) { ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, TAU); }
        ctx.fill();
      });
    }
    for (const p of P.list) {
      switch (p.k) {
        case 'mote': glow(ctx, '255,250,225', p.x, p.y, p.r * 4, 0.35 + 0.3 * Math.sin(t * 1.3 + p.ph)); break;
        case 'leaf':
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 1.5 + p.ph);
          ctx.fillStyle = 'rgba(150,180,90,0.8)'; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.6, p.r * 0.6, 0, 0, TAU); ctx.fill();
          ctx.restore(); break;
        case 'fly': {
          const a = Math.pow(Math.max(0, Math.sin(t * p.f + p.ph)), 2);
          if (a > 0.03) {
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, '190,255,120', p.x, p.y, 22, a * 0.45);
            glow(ctx, '230,255,170', p.x, p.y, 8, a * 0.8);
            glow(ctx, '255,255,235', p.x, p.y, 2.6, a);
            ctx.globalCompositeOperation = 'source-over';
          }
          break;
        }
        case 'seaglow': {
          const a = 0.35 + 0.35 * Math.sin(t * 1.4 + p.ph);
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, '120,240,230', p.x, p.y, p.r * 6, a * 0.5);
          glow(ctx, '230,255,250', p.x, p.y, p.r * 1.6, a);
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'petal':
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 2 + p.ph);
          ctx.fillStyle = 'rgba(255,170,190,0.8)'; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.8, 0, 0, TAU); ctx.fill();
          ctx.restore(); break;
        case 'ember': {
          const a = Math.sin(p.life * Math.PI) * (0.6 + 0.4 * Math.sin(t * 9 + p.ph * 5));
          if (a < 0.05) break;
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, '255,130,50', p.x, p.y, p.r * 7, a * 0.4);
          glow(ctx, '255,226,160', p.x, p.y, p.r * 1.8, a);
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'meganeura': {
          // a dragonfly as big as a crow: long banded body, four glassy wings in a blur, eyes catching the light
          const s = p.s * (L.m / 700) * 34, ang = Math.atan2(p.vy, p.vx) * 0.25 + (p.vx < 0 ? Math.PI : 0), dir = p.vx < 0 ? -1 : 1, hover = Math.sin(t * 3 + p.ph) * s * 0.03;
          ctx.save(); ctx.translate(p.x, p.y + hover); ctx.scale(dir, 1); ctx.rotate(dir < 0 ? ang - Math.PI : ang);
          const flap = Math.sin(t * 40 + p.ph);
          for (const [wx, wl, ww] of [[0.12, 0.62, 0.11], [-0.04, 0.56, 0.12]]) for (const sd of [-1, 1]) {
            ctx.fillStyle = `rgba(220,235,240,${(0.22 + 0.1 * flap * sd).toFixed(3)})`; ctx.strokeStyle = 'rgba(80,60,50,0.35)'; ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.ellipse(wx * s, sd * wl * s * 0.5 * (0.75 + 0.25 * flap * sd), ww * s, wl * s * 0.5, 0.15 * sd, 0, TAU); ctx.fill(); ctx.stroke();
          }
          ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(s * 0.18, 0); ctx.lineTo(-s * 0.62, 0); ctx.stroke();
          ctx.strokeStyle = 'rgba(200,150,60,0.8)'; ctx.lineWidth = s * 0.022;
          for (let k = 0; k < 6; k++) { const x0 = -s * (0.1 + k * 0.09); ctx.beginPath(); ctx.moveTo(x0, -s * 0.02); ctx.lineTo(x0, s * 0.02); ctx.stroke(); }
          ctx.fillStyle = '#4a3a22'; ctx.beginPath(); ctx.ellipse(s * 0.12, 0, s * 0.08, s * 0.045, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#5ab0a0'; ctx.beginPath(); ctx.arc(s * 0.22, 0, s * 0.045, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(s * 0.23, -s * 0.015, s * 0.014, 0, TAU); ctx.fill();
          ctx.restore();
          break;
        }
      }
    }
  }

  /* A living picture of a water, for the map: its own scenery and particles, laid out as a view of w×h
     (in the game's own units, so everything keeps its in-game proportions) and painted at `scale`.
     glMode: scenery with a clear sky for the GPU renderer (then dyn and meta feed it, and front draws
     what goes over it); otherwise back draws the whole picture with the 2D painter. Each call borrows
     the painter for a moment and gives it back to the game's own water. */
  let inVista = false;
  function vista(id, w, h, scale, glMode) {
    const L = layout(w, h), b = buildBg(id, w, h, scale, glMode);
    const st = { id, w, h, scale, gl: glMode, bg: b.bg, mask: b.mask, parts: makeParticles(id, L), version: 0 };
    const run = fn => { const saved = cur; cur = st; inVista = true; try { return fn(); } finally { cur = saved; inVista = false; } };
    return {
      id, L, bg: b.bg, mask: b.mask, gl: glMode,
      step: (dt, t) => run(() => update(dt, L, t)),
      dyn: t => run(() => renderDyn(L, t, scale)),
      meta: () => run(() => glMeta(L)),
      back: (ctx, t) => run(() => { ctx.drawImage(st.bg, 0, 0, L.w, L.h); drawSky(ctx, L, t); drawWater(ctx, L, t); }),
      front: (ctx, t) => run(() => { drawSurface(ctx, L, t); drawAir(ctx, L, t); }),
    };
  }

  return {
    layout, ensure, update, vista, renderDyn, glMeta, lighting, pads, obstacles, knock, disturb, drawSurface,
    // (Emberfern's volcano and crater wall, for its eruption)
    cone, wallY,
    set lite(v) { lite = !!v; }, get lite() { return lite; },
    _cloudSprite: (seed, w) => cloudSprite(seed, w),
    _lanterns: () => (cur.parts ? cur.parts.fixed : []).filter(f => f.k === 'float').map(f => ({ id: f.ph, fx: f.fx, fy: f.fy, ...(f.b ? { ro: f.b.ro, pi: f.b.pi, yaw: f.b.yaw, vyaw: f.b.vyaw, h: f.b.h, fl: f.b.fl, gut: f.b.gut, vdx: f.b.vdx, vdy: f.b.vdy, touch: f.b.touch.size } : {}) })),
    drawBack(ctx, L, t) { ctx.drawImage(cur.bg, 0, 0, L.w, L.h); drawSky(ctx, L, t); drawWater(ctx, L, t); drawSurface(ctx, L, t); },
    drawFront, drawAir,
    palette: id => PAL[id],
    get bg() { return cur.bg; }, get mask() { return cur.mask; }, get id() { return cur.id; },
  };
})();
