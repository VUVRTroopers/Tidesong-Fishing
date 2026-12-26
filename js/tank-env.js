/* Tidesong — the aquarium's six tanks: glass, water, sand and decor, drawn on a 2D canvas.
   build() lays a tank out for a canvas size and paints its still layers once; back(), mid() and front()
   draw the moving parts each frame around the fish (js/tank.js runs the fish). Decor a player can touch
   lives in scene.props; the places fish like to go (hiding holes, perches, bubble streams, gates) are
   scene.pois. */
'use strict';

const TankEnv = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, col] of stops) g.addColorStop(o, col); return g; }
  function rg(c, x0, y0, r0, x1, y1, r1, stops) { const g = c.createRadialGradient(x0, y0, Math.max(0, r0), x1, y1, Math.max(0.01, r1)); for (const [o, col] of stops) g.addColorStop(o, col); return g; }
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
  function mix(h1, h2, k) { const a = hex(h1), b = hex(h2); return `rgb(${Math.round(lerp(a[0], b[0], k))},${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))})`; }
  const ellipse = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); };
  const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); };
  /* A smooth path through points, drawn through their midpoints. */
  function smooth(c, P, move = true) {
    if (move) c.moveTo(P[0][0], P[0][1]); else c.lineTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
    c.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
  }
  /* An irregular rounded blob: rocks, moss, coral heads. */
  function blobPath(c, x, y, rx, ry, seed, jag = 0.16, n = 10) {
    const r = rng(seed), P = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 - jag + r() * jag * 2; P.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
    c.beginPath();
    const m = (i) => [(P[i % n][0] + P[(i + 1) % n][0]) / 2, (P[i % n][1] + P[(i + 1) % n][1]) / 2];
    const s = m(n - 1); c.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const e = m(i); c.quadraticCurveTo(P[i][0], P[i][1], e[0], e[1]); }
    c.closePath();
  }
  function rock(c, x, y, rx, ry, col, seed, o = {}) {
    const r = rng(seed + 9);
    c.save();
    // soft contact shadow where it sits in the sand
    ellipse(c, x, y + ry * 0.6, rx * 1.25, ry * 0.36);
    c.fillStyle = rg(c, x, y + ry * 0.6, 0, x, y + ry * 0.6, rx * 1.25, [[0, 'rgba(0,0,0,0.42)'], [1, 'rgba(0,0,0,0)']]);
    c.fill();
    blobPath(c, x, y, rx, ry, seed, o.jag ?? 0.14, 12);
    c.fillStyle = rg(c, x - rx * 0.35, y - ry * 0.6, rx * 0.05, x, y, Math.max(rx, ry) * 1.3, [[0, mix(col, '#ffffff', 0.38)], [0.4, col], [1, mix(col, '#000000', 0.6)]]);
    c.fill();
    c.save(); c.clip();
    // mottled stone: soft patches of lighter and darker mineral
    for (let i = 0; i < 26; i++) {
      const px = x + (r() - 0.5) * rx * 1.9, py = y + (r() - 0.5) * ry * 1.9, pr = (0.08 + r() * 0.22) * rx;
      ellipse(c, px, py, pr, pr * (0.5 + r() * 0.4), r() * 3);
      c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(0,0,0,${0.05 + r() * 0.08})`; c.fill();
    }
    // a seam or two through the stone, with a lit lip under each
    for (let i = 0; i < 2; i++) {
      const sy = y + (r() - 0.6) * ry, sx = x - rx;
      c.beginPath(); c.moveTo(sx, sy);
      for (let k = 1; k <= 6; k++) c.lineTo(sx + k * rx / 3, sy + (r() - 0.5) * ry * 0.25);
      c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = Math.max(0.7, rx * 0.025); c.stroke();
      c.translate(0, Math.max(0.8, rx * 0.025)); c.strokeStyle = 'rgba(255,255,255,0.08)'; c.stroke(); c.translate(0, -Math.max(0.8, rx * 0.025));
    }
    // the underside in shade, and light along the top
    c.fillStyle = lg(c, 0, y - ry * 0.1, 0, y + ry, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.42)']]); c.fillRect(x - rx * 1.3, y - ry * 0.1, rx * 2.6, ry * 1.2);
    c.restore();
    c.save(); blobPath(c, x, y, rx, ry, seed, o.jag ?? 0.14, 12); c.clip();
    blobPath(c, x, y + ry * 0.12, rx * 0.97, ry * 0.97, seed, o.jag ?? 0.14, 12);
    c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = Math.max(1, ry * 0.14); c.stroke();
    if (o.moss) {
      // moss over the crown, fuzzy at its edge
      blobPath(c, x - rx * 0.1, y - ry * 0.85, rx * 0.85, ry * 0.45, seed + 3, 0.3, 9);
      c.fillStyle = rgba(o.moss, 0.82); c.fill();
      for (let i = 0; i < 40; i++) {
        const a = r() * TAU, px = x - rx * 0.1 + Math.cos(a) * rx * 0.85 * (0.6 + r() * 0.45), py = y - ry * 0.85 + Math.sin(a) * ry * 0.45 * (0.6 + r() * 0.45);
        circle(c, px, py, rx * (0.03 + r() * 0.04)); c.fillStyle = r() < 0.5 ? mix(o.moss, '#d8f080', 0.35) : mix(o.moss, '#0a2008', 0.3); c.fill();
      }
    }
    c.restore();
    c.restore();
  }

  /* ---------- caustics: a tiling web of light, panned in two layers ---------- */
  let causticTex = null;
  function caustics() {
    if (causticTex) return causticTex;
    const N = 160, c = mkCanvas(N, N), x = c.getContext('2d'), img = x.createImageData(N, N), r = rng(7);
    const pts = Array.from({ length: 20 }, () => [r(), r()]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N;
      let f1 = 9, f2 = 9;
      for (const [px, py] of pts) {
        let dx = Math.abs(u - px), dy = Math.abs(v - py);
        dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      const k = Math.exp(-(f2 - f1) * 34);
      const o = (j * N + i) * 4;
      img.data[o] = 255; img.data[o + 1] = 255; img.data[o + 2] = 255; img.data[o + 3] = Math.round(255 * Math.min(1, k * 1.15));
    }
    x.putImageData(img, 0, 0);
    return (causticTex = c);
  }
  function drawCaustics(c, sc, t, path, alpha, scale = 1, squash = 0.45, always = false) {
    if (sc.gl && !always) return;
    if (!sc._pat) sc._pat = c.createPattern(caustics(), 'repeat');
    const pat = sc._pat, s = sc.U * 0.95 * scale;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = pat;
    for (let L = 0; L < 2; L++) {
      const ox = (L ? -t * 9 : t * 13) * sc.U * 0.1, oy = (L ? t * 5 : -t * 3) * sc.U * 0.1;
      try { pat.setTransform(new DOMMatrix().translateSelf(ox + L * 37, oy + L * 51).scaleSelf(s * (L ? 1.27 : 1), s * squash * (L ? 1.27 : 1))); } catch (e) { /* old browsers: unpanned */ }
      c.globalAlpha = alpha * (L ? 0.7 : 1);
      c.fill(path);
    }
    c.restore();
  }

  /* ---------- light shafts from the surface ---------- */
  function shafts(c, sc, t, o) {
    if (sc.gl) return;
    const r = rng(o.seed || 5), top = sc.surf, bot = o.to ?? sc.iy1;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.beginPath(); c.rect(sc.ix0, sc.surf, sc.iw, sc.iy1 - sc.surf); c.clip();
    for (let i = 0; i < o.n; i++) {
      const u = (o.u0 ?? 0.08) + ((o.u1 ?? 0.92) - (o.u0 ?? 0.08)) * (o.n === 1 ? 0.5 : i / (o.n - 1)) + (r() - 0.5) * 0.08;
      const x = sc.ix0 + sc.iw * u + Math.sin(t * 0.13 + i * 1.7) * sc.U * 1.2;
      const w0 = sc.U * (o.w || 3) * (0.6 + r() * 0.8), w1 = w0 * (o.spread || 2.4), slant = (o.slant || 0.18) * (bot - top);
      const a = o.alpha * (0.55 + 0.45 * Math.sin(t * (0.25 + r() * 0.3) + r() * TAU));
      c.beginPath();
      c.moveTo(x - w0 / 2, top); c.lineTo(x + w0 / 2, top);
      c.lineTo(x + slant + w1 / 2, bot); c.lineTo(x + slant - w1 / 2, bot); c.closePath();
      c.fillStyle = lg(c, 0, top, 0, bot, [[0, rgba(o.col, a)], [0.55, rgba(o.col, a * 0.35)], [1, rgba(o.col, 0)]]);
      c.fill();
    }
    c.restore();
  }

  /* ---------- plants: strands that sway in the current, and lean aside when a fish brushes past ---------- */
  function strand(o) {
    return Object.assign({ n: 8, w: 6, sway: 0.22, spd: 0.8, ph: Math.random() * TAU, lean: 0, bend: 0, bv: 0, kind: 'reed', col: '#4f9a5a', col2: '#2b6338', layer: 'back' }, o);
  }
  function strandPts(s, t) {
    const n = s.n, seg = s.len / n, P = new Array(n + 1), rest = -Math.PI / 2 + s.lean;
    let a = rest, x = s.x, y = s.y;
    P[0] = [x, y, a];
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      a += (Math.sin(t * s.spd + s.ph - k * 2.4) * s.sway + s.bend) * (0.5 + k) * 1.6 / n;
      a += (rest - a) * 0.07;
      x += Math.cos(a) * seg; y += Math.sin(a) * seg;
      P[i] = [x, y, a];
    }
    return P;
  }
  /* Each strand rides a soft spring: pushed aside, it leans over and eases back in a slow sway. */
  function stepStrand(s, dt) {
    s.bv += (-s.bend * 6 - s.bv * 2) * dt;
    s.bend = clamp(s.bend + s.bv * dt, -0.6, 0.6);
  }
  function ribbon(c, P, w0, w1, side = 0, twist = 0, ph = 0) {
    const L = [], R = [], n = P.length - 1;
    for (let i = 0; i <= n; i++) {
      const [x, y, a] = P[i], k = i / n, w = lerp(w0, w1, k) / 2 * (twist ? 1 - twist + twist * Math.abs(Math.cos(k * 4.2 + ph)) : 1);
      const nx = -Math.sin(a), ny = Math.cos(a);
      L.push(side < 0 ? [x, y] : [x + nx * w, y + ny * w]);
      R.push(side > 0 ? [x, y] : [x - nx * w, y - ny * w]);
    }
    c.beginPath(); smooth(c, L); smooth(c, R.reverse(), false); c.closePath();
  }
  /* A pointed leaf added to the current path; `half` gives just its upper half, for shading. */
  function leafPath(c, x, y, a, len, wd, half) {
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa * wd * 1.4, py = ca * wd * 1.4;
    const mx = x + ca * len * 0.42, my = y + sa * len * 0.42, ex = x + ca * len, ey = y + sa * len;
    c.moveTo(x, y);
    c.quadraticCurveTo(mx + px, my + py, ex, ey);
    if (half) c.lineTo(x, y); else c.quadraticCurveTo(mx - px, my - py, x, y);
  }
  function drawStrand(c, s, t) {
    const P = strandPts(s, t), n = P.length - 1, [bx, by] = P[0], [tx, ty] = P[n];
    const along = (a, b, cTip) => { const g = c.createLinearGradient(bx, by, tx, ty); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, cTip); return g; };
    if (s.kind === 'reed') {
      // a long ribbon leaf that twists as it rises, dark at the root and glowing where light comes through near the tip
      ribbon(c, P, s.w, s.w * 0.26, 0, 0.42, s.ph);
      c.fillStyle = along(s.col2, s.col, s.tip || mix(s.col, '#efffb0', 0.4)); c.fill();
      ribbon(c, P, s.w, s.w * 0.26, -1, 0.42, s.ph);
      c.fillStyle = 'rgba(0,28,12,0.24)'; c.fill();
      c.beginPath(); smooth(c, P.slice(0, n)); c.strokeStyle = 'rgba(235,255,205,0.17)'; c.lineWidth = Math.max(0.5, s.w * 0.09); c.stroke();
    } else if (s.kind === 'kelp') {
      c.beginPath(); smooth(c, P); c.strokeStyle = along(mix(s.col2, '#000000', 0.3), s.col2, s.col); c.lineWidth = s.w * 0.3; c.stroke();
      const g = along(s.col2, s.col, mix(s.col, '#ffe48a', 0.45));
      const W2 = s.w * 0.85;
      c.beginPath();
      const blades = [];
      for (let i = 1; i <= n; i++) {
        const [x, y, a] = P[i], side = i % 2 ? 1 : -1, L = s.w * (3.1 - (i / n) * 1.3);
        const ang = a + side * 0.62 + Math.sin(t * 1.2 + s.ph + i) * 0.13, ca = Math.cos(ang), sa = Math.sin(ang);
        const pt = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v];
        let q = pt(0, 0); c.moveTo(q[0], q[1]);
        for (let k = 1; k <= 9; k++) { const u = k / 9, h = Math.pow(Math.sin(u * Math.PI), 0.8) * W2 + Math.sin(u * 19 + t * 2 + i) * W2 * 0.09; q = pt(u * L, -side * h); c.lineTo(q[0], q[1]); }
        for (let k = 8; k >= 1; k--) { const u = k / 9; q = pt(u * L, side * Math.sin(u * Math.PI) * W2 * 0.45); c.lineTo(q[0], q[1]); }
        c.closePath();
        blades.push([x, y, ang, L, side]);
      }
      c.globalAlpha = 0.94; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
      c.beginPath();
      for (const [x, y, ang, L] of blades) { c.moveTo(x, y); c.lineTo(x + Math.cos(ang) * L * 0.9, y + Math.sin(ang) * L * 0.9); }
      c.strokeStyle = 'rgba(255,236,170,0.22)'; c.lineWidth = Math.max(0.6, s.w * 0.08); c.stroke();
      for (let i = 1; i <= n; i += 2) {
        const [x, y] = P[i], R = s.w * 0.34;
        circle(c, x, y, R); c.fillStyle = rg(c, x - R * 0.35, y - R * 0.35, 0, x, y, R, [[0, '#fff2b0'], [0.4, mix(s.col, '#e8c860', 0.5)], [1, mix(s.col2, '#000000', 0.3)]]); c.fill();
      }
    } else if (s.kind === 'stem' || s.kind === 'red') {
      const red = s.kind === 'red';
      c.beginPath(); smooth(c, P); c.strokeStyle = along(mix(s.col2, '#000000', 0.25), s.col2, s.col2); c.lineWidth = Math.max(1, s.w * 0.17); c.stroke();
      const leaves = [];
      for (let i = 1; i <= n; i++) {
        const [x, y, a] = P[i], k = i / n, L = s.w * (red ? 1.3 - 0.45 * k : 1.25 - 0.5 * k), wd = L * (red ? 0.3 : 0.17);
        const sw = Math.sin(t * 1.5 + i + s.ph) * 0.07;
        if (red) for (const side of [-1, 1]) leaves.push([x, y, a + side * 1.05 + sw, L, wd]);
        else { for (const side of [-1, 1]) leaves.push([x, y, a + side * 0.95 + sw, L, wd]); leaves.push([x, y, a + 0.3 + sw, L * 0.6, wd * 0.9]); }
      }
      c.beginPath(); for (const l of leaves) leafPath(c, l[0], l[1], l[2], l[3], l[4]);
      c.fillStyle = red ? along(mix(s.col, '#4a6a2c', 0.5), s.col, mix(s.col, '#ff9a70', 0.35)) : along(mix(s.col, '#123a14', 0.35), s.col, mix(s.col, '#e0ffb0', 0.45));
      c.fill();
      c.beginPath(); for (const l of leaves) leafPath(c, l[0], l[1], l[2], l[3], l[4], true);
      c.fillStyle = 'rgba(255,255,220,0.13)'; c.fill();
    } else if (s.kind === 'fan') {
      c.beginPath(); smooth(c, P); c.strokeStyle = s.col2; c.lineWidth = Math.max(1, s.w * 0.12); c.stroke();
      c.beginPath();
      for (let i = 1; i <= n; i++) {
        const [x, y, a] = P[i], L = s.w * (0.95 - 0.35 * (i / n));
        for (let k = -3; k <= 3; k++) {
          const b = a + Math.PI / 2 + k * 0.38 + Math.sin(t * 1.4 + i) * 0.05;
          for (const d of [1, -1]) {
            const ex = x + Math.cos(b) * L * d, ey = y + Math.sin(b) * L * d;
            c.moveTo(x, y); c.lineTo(ex, ey);
            c.moveTo(lerp(x, ex, 0.6), lerp(y, ey, 0.6)); c.lineTo(ex + Math.cos(b + 0.5 * d) * L * 0.25 * d, ey + Math.sin(b + 0.5 * d) * L * 0.25 * d);
          }
        }
      }
      c.strokeStyle = along(mix(s.col, '#103010', 0.35), s.col, mix(s.col, '#e8ffb8', 0.4)); c.lineWidth = Math.max(0.7, s.w * 0.075); c.stroke();
    } else if (s.kind === 'lantern') {
      c.beginPath(); smooth(c, P); c.strokeStyle = along('#0e2c26', s.col2, s.col); c.lineWidth = Math.max(1, s.w * 0.22); c.stroke();
      c.beginPath();
      for (let i = 2; i < n; i += 2) { const [x, y, a] = P[i], side = i % 4 ? 1 : -1; leafPath(c, x, y, a + side * 1.0, s.w * 1.5, s.w * 0.32); }
      c.fillStyle = along('#0c2a24', s.col2, mix(s.col, '#9ff0d0', 0.3)); c.fill();
      const [x, y, a] = P[n], g = s.glow || 0, R = s.w * 1.15;
      c.save(); c.globalCompositeOperation = 'lighter';
      circle(c, x, y, R * (3.4 + g * 4)); c.fillStyle = rg(c, x, y, 0, x, y, R * (3.4 + g * 4), [[0, rgba(s.lit, 0.22 + g * 0.45)], [1, rgba(s.lit, 0)]]); c.fill();
      c.restore();
      // a lantern-like bulb: papery ribs around a glowing heart
      c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
      ellipse(c, 0, 0, R, R * 1.25); c.fillStyle = rg(c, -R * 0.25, -R * 0.2, 0, 0, 0, R * 1.3, [[0, '#ffffff'], [0.3, mix(s.lit, '#ffffff', 0.45 + g * 0.3)], [1, mix(s.lit, '#1a1a30', 0.35)]]); c.fill();
      c.strokeStyle = rgba('#ffffff', 0.35); c.lineWidth = Math.max(0.6, R * 0.08);
      for (const k of [-0.55, 0, 0.55]) { c.beginPath(); c.ellipse(0, 0, R * Math.abs(k) + 0.01, R * 1.22, 0, -Math.PI / 2, Math.PI / 2, k < 0); c.stroke(); }
      c.fillStyle = s.col2; c.beginPath(); c.moveTo(-R * 0.35, R * 1.15); c.lineTo(R * 0.35, R * 1.15); c.lineTo(0, R * 1.6); c.closePath(); c.fill();
      c.restore();
    }
  }
  /* A fish swimming through plants leans them aside, in the direction it is going. */
  function brush(sc, x, y, r, amt, dir = 0) {
    for (const s of sc.strands) {
      if (y > s.y + r || y < s.y - s.len - r) continue;
      const h = clamp((s.y - y) / s.len, 0, 1), sx = s.x + Math.sin(s.lean + s.bend * 0.6) * s.len * h;
      if (Math.abs(x - sx) > r + s.w * 1.5) continue;
      s.bv = clamp(s.bv + (dir || (x < sx ? 1 : -1)) * amt * (0.4 + h), -0.9, 0.9);
      if (s.kind === 'lantern') s.glow = Math.min(1, (s.glow || 0) + amt * 0.8);
    }
    if (sc.onBrush) sc.onBrush(x, y, r, amt);
  }

  /* ---------- bubbles ---------- */
  function bubble(sc, x, y, r, o = {}) {
    if (sc.bubbles.length > 220) return;
    sc.bubbles.push({ x, y, r, vy: o.vy ?? sc.U * (2 + r / sc.U * 2.4), wob: o.wob ?? sc.U * 0.8, f: 2 + Math.random() * 3, ph: Math.random() * TAU, z: o.z ?? 0.5, ring: o.ring || 0 });
  }
  function stepBubbles(sc, dt) {
    const B = sc.bubbles;
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i];
      b.vy = Math.min(b.vy + sc.U * 6 * dt, sc.U * (5 + b.r / sc.U * 5));
      b.y -= b.vy * dt;
      b.ph += dt * b.f;
      b.x += Math.cos(b.ph) * b.wob * dt;
      if (b.y - b.r < sc.surf || (sc.ell && insideEll(sc, b.x, b.y) > 1)) {
        if (sc.pops.length < 40) sc.pops.push({ x: b.x, y: sc.surf, r: b.r, t: 0 });
        B.splice(i, 1);
      }
    }
    for (let i = sc.pops.length - 1; i >= 0; i--) { sc.pops[i].t += dt; if (sc.pops[i].t > 0.5) sc.pops.splice(i, 1); }
  }
  function drawBubbles(c, sc, filter) {
    c.save();
    c.lineWidth = Math.max(0.6, sc.U * 0.12);
    for (const b of sc.bubbles) {
      if (filter && !filter(b)) continue;
      circle(c, b.x, b.y, b.r);
      c.fillStyle = 'rgba(215,240,255,0.10)'; c.fill();
      c.strokeStyle = 'rgba(225,245,255,0.55)'; c.stroke();
      if (b.r > sc.U * 0.3) { circle(c, b.x - b.r * 0.35, b.y - b.r * 0.38, b.r * 0.28); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fill(); }
    }
    for (const p of sc.pops) {
      const k = p.t / 0.5;
      ellipse(c, p.x, p.y + 1, p.r * (1 + k * 3), p.r * (0.3 + k * 0.6));
      c.strokeStyle = `rgba(230,248,255,${0.5 * (1 - k)})`; c.stroke();
    }
    c.restore();
  }
  function drawMotes(c, sc, t, col = '230,245,255') {
    if (!sc.motes) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const m of sc.motes) {
      const a = (0.12 + 0.22 * Math.max(0, Math.sin(t * (0.6 + m.s) + m.ph))) * (1 - m.z * 0.5);
      circle(c, m.x, m.y, sc.U * (0.07 + m.s * 0.09)); c.fillStyle = `rgba(${col},${a})`; c.fill();
    }
    c.restore();
  }
  function addMotes(sc, n) { sc.motes = Array.from({ length: n }, () => ({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + Math.random() * sc.ih * 0.8, s: Math.random(), z: Math.random(), ph: Math.random() * TAU })); }
  const insideEll = (sc, x, y) => { const e = sc.ell; return ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2; };

  /* ---------- water: the surface seen from just below, wobbling ---------- */
  function surface(c, sc, t, x0, x1, col = '#e8f6ff') {
    const y = sc.surf, U = sc.U;
    c.save();
    // the underside of the surface mirrors the water below: a silvery band that fades down
    c.fillStyle = lg(c, 0, y, 0, y + U * 4.5, [[0, rgba(col, 0.2)], [1, rgba(col, 0)]]);
    c.fillRect(x0, y, x1 - x0, U * 4.5);
    c.beginPath();
    for (let x = x0; x <= x1 + 2; x += 6) {
      const yy = y + Math.sin(x * 0.045 + t * 1.6) * U * 0.16 + Math.sin(x * 0.11 - t * 2.3) * U * 0.09;
      if (x === x0) c.moveTo(x, yy); else c.lineTo(x, yy);
    }
    c.strokeStyle = rgba(col, 0.55); c.lineWidth = Math.max(1, U * 0.22); c.stroke();
    c.strokeStyle = rgba('#ffffff', 0.25); c.lineWidth = Math.max(0.6, U * 0.08); c.stroke();
    c.restore();
  }

  /* ---------- common layout ---------- */
  function interior(sc, f) {
    const U = sc.U;
    sc.ix0 = Math.round(f.l * U); sc.iy0 = Math.round(f.t * U); sc.ix1 = Math.round(sc.W - f.r * U); sc.iy1 = Math.round(sc.H - f.b * U);
    sc.iw = sc.ix1 - sc.ix0; sc.ih = sc.iy1 - sc.iy0;
    sc.surf = sc.iy0 + sc.ih * (f.air ?? 0.075);
  }
  const X = (sc, u) => sc.ix0 + sc.iw * u;
  const Y = (sc, v) => sc.iy0 + sc.ih * v;
  function floorFn(sc, base, amp, seed, mounds = []) {
    const r = rng(seed), p1 = r() * TAU, p2 = r() * TAU, k1 = TAU * (1.1 + r()), k2 = TAU * (3 + r() * 2);
    const yb = Y(sc, base), A = amp * sc.ih;
    sc.floor = x => {
      const u = (x - sc.ix0) / sc.iw;
      let y = yb + A * (0.6 * Math.sin(u * k1 + p1) + 0.4 * Math.sin(u * k2 + p2));
      for (const m of mounds) y -= m.h * sc.ih * Math.exp(-(((u - m.u) / m.w) ** 2));
      return Math.min(sc.iy1 - 2, y);
    };
    const path = new Path2D();
    path.moveTo(sc.ix0, sc.iy1 + 1);
    for (let x = sc.ix0; x <= sc.ix1 + 4; x += 4) path.lineTo(Math.min(x, sc.ix1), sc.floor(Math.min(x, sc.ix1)));
    path.lineTo(sc.ix1, sc.iy1 + 1); path.closePath();
    sc.sandPath = path;
  }
  function swimBox(sc) { sc.swim = { x0: sc.ix0 + sc.U * 2.5, x1: sc.ix1 - sc.U * 2.5, y0: sc.surf + sc.U * 2.6, y1: sc.iy1 }; }
  function waterFill(c, sc, stops, airCol) {
    c.fillStyle = lg(c, 0, sc.surf, 0, sc.iy1, stops);
    c.fillRect(sc.ix0, sc.surf, sc.iw, sc.iy1 - sc.surf);
    // above the waterline: the back of the tank seen through air, a touch lighter and clearer
    c.fillStyle = lg(c, 0, sc.iy0, 0, sc.surf, [[0, mix(airCol, '#000000', 0.25)], [1, airCol]]);
    c.fillRect(sc.ix0, sc.iy0, sc.iw, sc.surf - sc.iy0 + 1);
  }
  function paintSand(c, sc, o) {
    const r = rng(o.seed || 3), U = sc.U;
    let minY = sc.iy1;
    for (let x = sc.ix0; x <= sc.ix1; x += 8) minY = Math.min(minY, sc.floor(x));
    c.save();
    c.fillStyle = lg(c, 0, minY, 0, sc.iy1, [[0, o.top], [0.5, o.mid || o.top], [1, o.bot]]);
    c.fill(sc.sandPath);
    c.clip(sc.sandPath);
    // grains and pebbles
    const N = Math.round(sc.iw * (sc.iy1 - minY) / (U * U) * (o.density ?? 0.9));
    for (let i = 0; i < N; i++) {
      const x = sc.ix0 + r() * sc.iw, y0 = sc.floor(x), y = y0 + Math.pow(r(), 0.8) * (sc.iy1 - y0);
      circle(c, x, y, U * (0.06 + r() * 0.14));
      c.fillStyle = o.specks[Math.floor(r() * o.specks.length)]; c.fill();
    }
    // ripples the current has combed into the sand, each a soft ridge lit on its upper side
    for (let row = 0; row < 7; row++) {
      const off = U * (1.2 + row * 1.6 + r() * 0.6), ph = r() * TAU, amp = U * (0.25 + r() * 0.3);
      c.beginPath();
      for (let x = sc.ix0; x <= sc.ix1; x += 5) { const y = sc.floor(x) + off + Math.sin(x * 0.045 + ph) * amp + Math.sin(x * 0.11 + ph * 2) * amp * 0.4; if (x === sc.ix0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.strokeStyle = 'rgba(0,0,0,0.09)'; c.lineWidth = U * 0.35; c.stroke();
      c.translate(0, -U * 0.22); c.strokeStyle = 'rgba(255,250,230,0.07)'; c.lineWidth = U * 0.25; c.stroke(); c.translate(0, U * 0.22);
    }
    if (o.pebbles) for (let i = 0; i < o.pebbles; i++) {
      const x = sc.ix0 + r() * sc.iw, y0 = sc.floor(x), y = y0 + U * 0.4 + r() * (sc.iy1 - y0) * 0.9;
      const rx = U * (0.35 + r() * 0.6), ry = rx * (0.55 + r() * 0.25), col = o.pebCols[Math.floor(r() * o.pebCols.length)], rot = (r() - 0.5) * 0.6;
      ellipse(c, x + rx * 0.15, y + ry * 0.45, rx * 1.05, ry * 0.5); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fill();
      ellipse(c, x, y, rx, ry, rot);
      c.fillStyle = rg(c, x - rx * 0.3, y - ry * 0.4, 0, x, y, rx * 1.2, [[0, mix(col, '#ffffff', 0.4)], [0.55, col], [1, mix(col, '#000000', 0.5)]]);
      c.fill();
      ellipse(c, x - rx * 0.3, y - ry * 0.42, rx * 0.3, ry * 0.18, rot); c.fillStyle = 'rgba(255,255,255,0.32)'; c.fill();
    }
    // the crest of the sand catches the light
    c.beginPath();
    for (let x = sc.ix0; x <= sc.ix1; x += 4) { const y = sc.floor(x) + U * 0.25; if (x === sc.ix0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.strokeStyle = o.crest; c.lineWidth = U * 0.5; c.stroke();
    // through the front glass: the substrate in cross-section, darker and layered toward the bottom
    c.fillStyle = lg(c, 0, sc.iy1 - sc.ih * 0.07, 0, sc.iy1, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.38)']]);
    c.fillRect(sc.ix0, sc.iy1 - sc.ih * 0.07, sc.iw, sc.ih * 0.07);
    c.restore();
  }
  /* The glass of a rectangular tank: soft shadow inside its edges, and two long reflections. */
  function glass(c, sc, o = {}) {
    const U = sc.U, { ix0, iy0, ix1, iy1, iw, ih } = sc;
    c.save();
    const e = U * 2.2;
    c.fillStyle = lg(c, ix0, 0, ix0 + e, 0, [[0, 'rgba(0,0,0,0.32)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(ix0, iy0, e, ih);
    c.fillStyle = lg(c, ix1, 0, ix1 - e, 0, [[0, 'rgba(0,0,0,0.32)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(ix1 - e, iy0, e, ih);
    c.fillStyle = lg(c, 0, iy1, 0, iy1 - e, [[0, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(ix0, iy1 - e, iw, e);
    if (sc.gl) { c.restore(); return; }
    c.globalCompositeOperation = 'lighter';
    c.beginPath(); c.moveTo(ix0 + iw * 0.06, iy0); c.lineTo(ix0 + iw * 0.2, iy0); c.lineTo(ix0 + iw * 0.05, iy1); c.lineTo(ix0, iy1); c.lineTo(ix0, iy0 + ih * 0.25); c.closePath();
    c.fillStyle = lg(c, ix0, iy0, ix0 + iw * 0.2, iy0 + ih * 0.6, [[0, `rgba(255,255,255,${o.sheen ?? 0.06})`], [1, 'rgba(255,255,255,0)']]); c.fill();
    c.fillStyle = lg(c, ix1 - iw * 0.06, 0, ix1 - iw * 0.02, 0, [[0, 'rgba(255,255,255,0)'], [0.5, `rgba(255,255,255,${(o.sheen ?? 0.06) * 0.7})`], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(ix1 - iw * 0.06, iy0, iw * 0.04, ih);
    c.restore();
  }
  /* A frame around a rectangular tank, as a ring between the canvas edge and the glass. */
  function frameRing(c, sc) {
    const p = new Path2D();
    p.rect(0, 0, sc.W, sc.H);
    p.rect(sc.ix0, sc.iy0, sc.iw, sc.ih);
    return p;
  }
  function frameBevel(c, sc, light, dark) {
    c.save();
    c.lineWidth = Math.max(1, sc.U * 0.18);
    c.strokeStyle = dark; c.strokeRect(sc.ix0 - c.lineWidth / 2, sc.iy0 - c.lineWidth / 2, sc.iw + c.lineWidth, sc.ih + c.lineWidth);
    c.strokeStyle = light; c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, sc.W - c.lineWidth, sc.H - c.lineWidth);
    c.restore();
  }
  function grain(c, sc, path, cols, seed, horiz = true) {
    const r = rng(seed);
    c.save(); c.clip(path, 'evenodd');
    c.lineWidth = Math.max(0.6, sc.U * 0.09);
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = cols[i % cols.length];
      c.beginPath();
      if (horiz) {
        const y = r() * sc.H; c.moveTo(0, y);
        for (let x = 0; x <= sc.W; x += 30) c.lineTo(x, y + Math.sin(x * 0.02 + i) * sc.U * 0.25);
      } else {
        const x = r() * sc.W; c.moveTo(x, 0);
        for (let y = 0; y <= sc.H; y += 30) c.lineTo(x + Math.sin(y * 0.02 + i) * sc.U * 0.25, y);
      }
      c.stroke();
    }
    c.restore();
  }
  function rivets(c, sc, col, every) {
    const U = sc.U, r = U * 0.32;
    const put = (x, y) => {
      circle(c, x, y, r); c.fillStyle = rg(c, x - r * 0.3, y - r * 0.35, 0, x, y, r, [[0, '#fff6d0'], [0.4, col], [1, mix(col, '#000000', 0.5)]]); c.fill();
    };
    const t = sc.iy0 / 2, b = sc.iy1 + (sc.H - sc.iy1) / 2, l = sc.ix0 / 2, rr = sc.ix1 + (sc.W - sc.ix1) / 2;
    for (let x = U * 3; x < sc.W - U * 2; x += every) { put(x, t); put(x, b); }
    for (let y = sc.iy0 + every * 0.6; y < sc.iy1 - every * 0.3; y += every) { put(l, y); put(rr, y); }
  }

  /* ======================================================================
     The tanks
     ====================================================================== */
  const ENVS = {};
  const strandsIn = (sc, layer) => sc.strands.filter(s => s.layer === layer);
  function drawLayer(c, sc, t, layer) { for (const s of (sc._layers[layer] || [])) drawStrand(c, s, t); }
  /* A touch within reach of a plant's swaying stem sets it waving. */
  function hitStrand(sc, x, y, pad) {
    let hit = false;
    for (const s of sc.strands) {
      if (s.kind === 'lantern' || y > s.y + pad || y < s.y - s.len * 1.1 - pad || Math.abs(x - s.x) > s.len * 0.6 + pad) continue;
      const reach = pad + s.w * (s.kind === 'kelp' ? 1.6 : 0.9);
      if (strandPts(s, sc.t).some(([px, py]) => Math.hypot(px - x, py - y) < reach)) { s.bv = clamp(s.bv + (x < s.x ? 1 : -1) * 0.8, -1.2, 1.2); hit = true; }
    }
    return hit;
  }

  /* ---------------- Glass Bowl: a round bowl on a windowsill at night ---------------- */
  ENVS.bowl = {
    layout(sc) {
      const { W, H, U } = sc, R = Math.min(W * (W < H ? 0.46 : 0.36), H * 0.43);
      const cx = W > H * 1.3 ? W * 0.57 : W * 0.5, cy = H * 0.5;
      sc.bowl = { cx, cy, R, top: cy - R * 0.8, base: cy + R * 0.86 };
      sc.ix0 = cx - R; sc.ix1 = cx + R; sc.iy0 = sc.bowl.top; sc.iy1 = sc.bowl.base; sc.iw = 2 * R; sc.ih = sc.iy1 - sc.iy0;
      sc.surf = cy - R * 0.6;
      const pt = cy + R * 0.5;
      sc.floor = x => {
        const dx = x - cx, lim = cy + Math.sqrt(Math.max(0, R * R * 0.93 - dx * dx));
        return Math.min(pt + Math.sin(dx * 0.06) * U * 0.25 + (dx / R) ** 2 * R * 0.06, lim - U * 0.5);
      };
      const shape = (top, k = 1) => { const P = new Path2D(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU, x = cx + Math.cos(a) * R * k, y = clamp(cy + Math.sin(a) * R * k, top, sc.bowl.base); if (i) P.lineTo(x, y); else P.moveTo(x, y); } P.closePath(); return P; };
      sc.bowlPath = shape(sc.bowl.top);
      sc.waterPath = shape(sc.surf, 0.985);
      const sand = new Path2D();
      sand.moveTo(cx - R, sc.floor(cx - R));
      for (let x = cx - R; x <= cx + R; x += 3) sand.lineTo(x, sc.floor(x));
      for (let i = 0; i <= 36; i++) { const a = (i / 36) * Math.PI; sand.lineTo(cx + Math.cos(a) * R, Math.min(sc.bowl.base, cy + Math.sin(a) * R)); }
      sand.closePath();
      sc.sandPath = sand;
      sc.ell = { cx, cy: cy - R * 0.04, rx: R * 0.8, ry: R * 0.56 };
      sc.swim = { x0: cx - R * 0.8, x1: cx + R * 0.8, y0: sc.surf + U * 2.2, y1: pt };
      sc.inWater = (x, y) => y > sc.surf && y < sc.bowl.base && (x - cx) ** 2 + (y - cy) ** 2 < R * R;
      const r = rng(17);
      addMotes(sc, 14);
      for (const m of sc.motes) { m.x = cx + (Math.random() - 0.5) * R * 1.3; m.y = sc.surf + Math.random() * R; }
      sc.strands.push(
        strand({ kind: 'stem', x: cx + R * 0.4, y: sc.floor(cx + R * 0.4) + U * 0.5, len: R * 0.92, w: U * 1.5, n: 10, col: '#5fae4a', col2: '#2f6b2a', layer: 'mid', sway: 0.16, spd: 0.7 }),
        strand({ kind: 'stem', x: cx + R * 0.5, y: sc.floor(cx + R * 0.5) + U * 0.5, len: R * 0.62, w: U * 1.3, n: 8, col: '#6abb52', col2: '#2f6b2a', layer: 'mid', sway: 0.2, spd: 0.8, lean: 0.12 }),
        strand({ kind: 'stem', x: cx - R * 0.52, y: sc.floor(cx - R * 0.52) + U * 0.5, len: R * 0.5, w: U * 1.2, n: 7, col: '#58a646', col2: '#2b6227', layer: 'mid', sway: 0.2, spd: 0.75, lean: -0.15 }),
      );
      sc.loose = Array.from({ length: 8 }, (_, i) => {
        const x = cx + (r() - 0.5) * R * 1.3;
        return { x, y: sc.floor(x) - U * 0.2, rx: U * (0.6 + r() * 0.4), col: ['#f2a7b8', '#7fd6d0', '#f4d77a', '#f1efe6', '#b8a6e8', '#f49c7a'][i % 6], oy: 0, vy: 0, rot: r() };
      });
      sc.pois.push({ kind: 'perch', x: cx + R * 0.42, y: cy, z: 0.55 }, { kind: 'hide', x: cx + R * 0.45, y: pt - U * 2.2, z: 0.85 });
      sc.tint = { far: 'rgba(40,110,130,0.32)', near: 'rgba(60,130,150,0.06)' };
      sc.depthCol = '#3f8fa6';
      // the window, and what moves in it
      const wx0 = W * 0.05, wx1 = Math.max(W * 0.3, Math.min(cx - R * 0.2, W * 0.46)), wy0 = H * 0.08, wy1 = sc.bowl.base - H * 0.1, ww = wx1 - wx0, wh = wy1 - wy0;
      sc.win = { x0: wx0, x1: wx1, y0: wy0, y1: wy1, w: ww, h: wh, mx: wx0 + ww * 0.62, my: wy0 + wh * 0.24, hz: wy0 + wh * 0.63 };
      sc.stars = Array.from({ length: 46 }, () => ({ x: wx0 + r() * ww, y: wy0 + r() * wh * 0.55, s: r(), ph: r() * TAU }));
      sc.shore = [0.12, 0.3, 0.83].map(u => ({ x: wx0 + ww * u, y: wy0 + wh * (0.6 + r() * 0.02), ph: r() * TAU }));
      sc.dust = Array.from({ length: 34 }, () => ({ k: r(), j: r(), s: r(), ph: r() * TAU }));
      sc.shoot = { t: 12 + r() * 20, k: -1, y: 0, x: 0 };
    },
    paintBg(c, sc) {
      const { W, H, U } = sc, { cx, cy, R, base } = sc.bowl, r = rng(4);
      c.fillStyle = lg(c, 0, 0, 0, H, [[0, '#1e2b42'], [1, '#10182a']]); c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,0.022)';
      for (let x = 0; x < W; x += U * 3.2) c.fillRect(x, 0, U * 1.2, base);
      c.fillStyle = rg(c, W * 0.95, H * 0.08, 0, W * 0.95, H * 0.08, W * 0.55, [[0, 'rgba(255,196,120,0.2)'], [1, 'rgba(255,196,120,0)']]); c.fillRect(0, 0, W, H);
      // the window, with the lake under the moon outside
      const { x0: wx0, x1: wx1, y0: wy0, y1: wy1, w: ww, h: wh, mx, my, hz } = sc.win;
      c.save(); c.beginPath(); c.rect(wx0, wy0, ww, wh); c.clip();
      c.fillStyle = lg(c, 0, wy0, 0, hz, [[0, '#0a1430'], [0.7, '#1f3866'], [1, '#34548a']]); c.fillRect(wx0, wy0, ww, hz - wy0);
      c.fillStyle = lg(c, 0, hz, 0, wy1, [[0, '#1d3560'], [0.3, '#142848'], [1, '#0a1630']]); c.fillRect(wx0, hz, ww, wy1 - hz);
      c.fillStyle = rg(c, mx, my, 0, mx, my, ww * 0.7, [[0, 'rgba(160,180,230,0.22)'], [1, 'rgba(160,180,230,0)']]); c.fillRect(wx0, wy0, ww, wh);
      // the moon: a pale disc with soft maria
      circle(c, mx, my, U * 2.4); c.fillStyle = rg(c, mx - U * 0.6, my - U * 0.6, 0, mx, my, U * 2.4, [[0, '#fffcee'], [0.7, '#f2ead0'], [1, '#d8cca8']]); c.fill();
      for (const [dx, dy, rr] of [[-0.6, 0.3, 0.7], [0.5, -0.4, 0.5], [0.4, 0.7, 0.45]]) { circle(c, mx + dx * U, my + dy * U, rr * U); c.fillStyle = 'rgba(180,168,140,0.3)'; c.fill(); }
      // far hills, then a nearer ridge with trees, both with a moonlit rim
      for (const [k, col, rim, amp] of [[0.56, '#16264a', 'rgba(150,170,220,0.35)', 0.05], [0.6, '#0b1428', 'rgba(140,160,210,0.25)', 0.035]]) {
        c.beginPath(); c.moveTo(wx0, hz + 1);
        for (let x = wx0; x <= wx1 + 6; x += 5) c.lineTo(x, wy0 + wh * (k - amp * Math.sin((x - wx0) / ww * 5.5 + k * 9) - amp * 0.6 * Math.sin((x - wx0) / ww * 13 + k * 3)));
        c.lineTo(wx1, hz + 1); c.closePath(); c.fillStyle = col; c.fill();
        c.strokeStyle = rim; c.lineWidth = 1; c.beginPath();
        for (let x = wx0; x <= wx1 + 6; x += 5) { const y = wy0 + wh * (k - amp * Math.sin((x - wx0) / ww * 5.5 + k * 9) - amp * 0.6 * Math.sin((x - wx0) / ww * 13 + k * 3)); if (x === wx0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke();
      }
      for (let i = 0; i < 22; i++) { const x = wx0 + r() * ww, y = hz - U * 0.2, h = U * (0.8 + r() * 1.4); c.beginPath(); c.moveTo(x - h * 0.3, y); c.lineTo(x, y - h); c.lineTo(x + h * 0.3, y); c.closePath(); c.fillStyle = '#081020'; c.fill(); }
      // the far shore mirrored in the lake
      c.fillStyle = 'rgba(20,34,64,0.6)'; c.fillRect(wx0, hz, ww, wh * 0.04);
      c.restore();
      c.fillStyle = lg(c, wx0, 0, wx0 + ww * 0.25, 0, [[0, 'rgba(235,225,255,0.13)'], [1, 'rgba(235,225,255,0)']]); c.fillRect(wx0, wy0, ww * 0.25, wh);
      const fw = U * 1.1;
      c.strokeStyle = '#5b3d26'; c.lineWidth = fw; c.strokeRect(wx0, wy0, ww, wh);
      c.lineWidth = fw * 0.6; c.beginPath(); c.moveTo(wx0 + ww / 2, wy0); c.lineTo(wx0 + ww / 2, wy1); c.moveTo(wx0, wy0 + wh * 0.5); c.lineTo(wx1, wy0 + wh * 0.5); c.stroke();
      c.strokeStyle = 'rgba(255,220,170,0.18)'; c.lineWidth = 1; c.strokeRect(wx0 - fw / 2, wy0 - fw / 2, ww + fw, wh + fw);
      // the sill and table
      const ty = base - U * 0.2;
      c.fillStyle = lg(c, 0, ty, 0, ty + U * 2.6, [[0, '#8a5e3a'], [1, '#5f3d24']]); c.fillRect(0, ty, W, U * 2.6);
      c.fillStyle = lg(c, 0, ty + U * 2.6, 0, H, [[0, '#4a2e1a'], [1, '#26170c']]); c.fillRect(0, ty + U * 2.6, W, H);
      c.strokeStyle = 'rgba(255,225,180,0.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, ty + 0.5); c.lineTo(W, ty + 0.5); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 14; i++) { const y = ty + U * 3 + r() * (H - ty - U * 3); c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 40) c.lineTo(x, y + Math.sin(x * 0.01 + i) * U * 0.3); c.stroke(); }
      // a little potted fern, if there is room beside the bowl
      const px = W * 0.9;
      if (px - (cx + R) > U * 5) {
        const pw = U * 4.2, ph = U * 4.4, py = ty;
        ellipse(c, px, py + U * 0.3, pw * 0.8, U * 0.6); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + (i - 4) * 0.28, L = U * (6 + r() * 3);
          c.save(); c.translate(px, py - ph * 0.9); c.rotate(a + Math.PI / 2);
          c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(U * 1.4, -L * 0.5, 0, -L); c.quadraticCurveTo(-U * 1.4, -L * 0.5, 0, 0);
          c.fillStyle = i % 2 ? '#3f7a3a' : '#2f6430'; c.fill(); c.restore();
        }
        c.beginPath(); c.moveTo(px - pw / 2, py - ph); c.lineTo(px + pw / 2, py - ph); c.lineTo(px + pw * 0.38, py); c.lineTo(px - pw * 0.38, py); c.closePath();
        c.fillStyle = lg(c, px - pw / 2, 0, px + pw / 2, 0, [[0, '#a85a36'], [0.4, '#c77548'], [1, '#7a3c22']]); c.fill();
        c.fillStyle = '#b8683e'; c.fillRect(px - pw * 0.54, py - ph - U * 0.3, pw * 1.08, U * 0.9);
      }
      // the bowl's shadow and a spot of light it throws on the sill
      ellipse(c, cx, base + U * 0.5, R * 0.75, U * 1.5); c.fillStyle = rg(c, cx, base + U * 0.5, 0, cx, base + U * 0.5, R * 0.75, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]); c.fill();
      c.save(); c.globalCompositeOperation = 'lighter';
      ellipse(c, cx + R * 0.62, base + U * 1.1, R * 0.32, U * 0.9); c.fillStyle = rg(c, cx + R * 0.62, base + U * 1.1, 0, cx + R * 0.62, base + U * 1.1, R * 0.32, [[0, 'rgba(160,230,240,0.35)'], [1, 'rgba(160,230,240,0)']]); c.fill();
      c.restore();
      // glass and water
      c.fillStyle = 'rgba(190,225,245,0.06)'; c.fill(sc.bowlPath);
      c.fillStyle = lg(c, 0, sc.surf, 0, base, [[0, '#7cc6d2'], [0.5, '#3f8fa6'], [1, '#235a73']]); c.fill(sc.waterPath);
      c.save(); c.clip(sc.waterPath);
      c.fillStyle = rg(c, cx - R * 0.4, sc.surf, 0, cx - R * 0.4, sc.surf, R * 1.2, [[0, 'rgba(255,250,230,0.16)'], [1, 'rgba(255,250,230,0)']]); c.fillRect(cx - R, sc.surf, 2 * R, base - sc.surf);
      c.restore();
      // the pebble bed: a heap of coloured glass pebbles
      c.save(); c.clip(sc.sandPath);
      c.fillStyle = '#3a4a5a'; c.fill(sc.sandPath);
      const cols = ['#f2a7b8', '#7fd6d0', '#f4d77a', '#f1efe6', '#b8a6e8', '#f49c7a', '#8fc8f0'];
      for (let y = base + U; y > sc.floor(cx) - U * 2; y -= U * 0.75) {
        for (let x = cx - R; x < cx + R; x += U * (1.1 + r() * 0.5)) {
          if (y < sc.floor(x) - U * 0.2) continue;
          const rx = U * (0.55 + r() * 0.45), ry = rx * (0.62 + r() * 0.2), col = cols[Math.floor(r() * cols.length)], xx = x + (r() - 0.5) * U * 0.6;
          ellipse(c, xx, y, rx, ry, (r() - 0.5) * 0.8);
          c.fillStyle = rg(c, xx - rx * 0.3, y - ry * 0.45, 0, xx, y, rx * 1.15, [[0, mix(col, '#ffffff', 0.55)], [0.5, col], [1, mix(col, '#1a2030', 0.55)]]);
          c.fill();
        }
      }
      c.restore();
      ellipse(c, cx, sc.bowl.top, R * 0.6, U * 1.1); c.strokeStyle = 'rgba(210,235,250,0.22)'; c.lineWidth = Math.max(1, U * 0.25); c.stroke();
    },
    paintFg(c, sc) {
      const { U } = sc, { cx, cy, R, top, base } = sc.bowl;
      c.save();
      c.clip(sc.bowlPath);
      c.strokeStyle = 'rgba(180,220,240,0.16)'; c.lineWidth = U * 2.4; circle(c, cx, cy, R); c.stroke();
      c.restore();
      c.save();
      c.strokeStyle = 'rgba(225,242,255,0.5)'; c.lineWidth = Math.max(1, U * 0.28); c.stroke(sc.bowlPath);
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      c.beginPath(); c.arc(cx, cy, R * 0.86, Math.PI * 1.08, Math.PI * 1.36); c.strokeStyle = 'rgba(255,255,255,0.26)'; c.lineWidth = U * 1.4; c.stroke();
      c.beginPath(); c.arc(cx, cy, R * 0.86, Math.PI * 1.4, Math.PI * 1.44); c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = U * 1.1; c.stroke();
      c.beginPath(); c.arc(cx, cy, R * 0.9, Math.PI * 0.08, Math.PI * 0.2); c.strokeStyle = 'rgba(255,255,255,0.13)'; c.lineWidth = U * 0.8; c.stroke();
      // the window, reflected small in the glass
      c.save(); c.translate(cx - R * 0.5, cy - R * 0.28); c.rotate(-0.25);
      c.fillStyle = 'rgba(200,220,255,0.08)'; c.fillRect(-U * 2.4, -U * 2, U * 2.2, U * 1.9); c.fillRect(U * 0.2, -U * 2, U * 2.2, U * 1.9); c.fillRect(-U * 2.4, U * 0.2, U * 2.2, U * 1.9); c.fillRect(U * 0.2, U * 0.2, U * 2.2, U * 1.9);
      c.restore();
      c.globalCompositeOperation = 'source-over';
      // the thick lip at the opening, and the foot
      const hw = R * 0.6;
      ellipse(c, cx, top, hw, U * 1.1); c.strokeStyle = 'rgba(230,246,255,0.45)'; c.lineWidth = Math.max(1, U * 0.5); c.stroke();
      c.beginPath(); c.ellipse(cx, top, hw, U * 1.1, 0, 0, Math.PI); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(1, U * 0.25); c.stroke();
      const fw = R * Math.sqrt(1 - 0.86 * 0.86);
      ellipse(c, cx, base, fw, U * 0.7); c.strokeStyle = 'rgba(210,235,250,0.35)'; c.lineWidth = Math.max(1, U * 0.35); c.stroke();
      c.restore();
    },
    back(c, sc, t) {
      const U = sc.U, w = sc.win, { cx, R, base } = sc.bowl;
      // the night outside, seen through the glass around the bowl
      c.save();
      const view = new Path2D(); view.rect(w.x0, w.y0, w.w, w.h); view.addPath(sc.waterPath);
      c.clip(view, 'evenodd');
      c.globalCompositeOperation = 'lighter';
      const cloudX = w.x0 - w.w * 0.4 + ((t * U * 0.5) % (w.w * 1.8)), cloudY = w.my + U * 0.6, over = Math.max(0, 1 - Math.abs(cloudX - w.mx) / (w.w * 0.3));
      const halo = (0.3 + 0.05 * Math.sin(t * 0.4)) * (1 - over * 0.5);
      circle(c, w.mx, w.my, U * 10); c.fillStyle = rg(c, w.mx, w.my, U * 2, w.mx, w.my, U * 10, [[0, `rgba(255,246,220,${halo})`], [1, 'rgba(255,246,220,0)']]); c.fill();
      for (const st of sc.stars) { const a = 0.25 + 0.55 * Math.max(0, Math.sin(t * (0.8 + st.s * 2.2) + st.ph)); circle(c, st.x, st.y, 0.4 + st.s * U * 0.13); c.fillStyle = `rgba(255,255,255,${a})`; c.fill(); }
      // the moon's path on the lake: dashes of light that shiver and wink
      for (let i = 0; i < 26; i++) {
        const v = i / 25, y = w.hz + (w.y1 - w.hz) * Math.pow(v, 1.5) + U * 0.3, spread = U * (0.6 + v * 6);
        for (let k = 0; k < 3; k++) {
          const ph = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1, h = Math.abs(ph);
          const x = w.mx + (h - 0.5) * spread * 2 + Math.sin(t * (0.5 + h) + i) * U * 0.7, len = U * (0.5 + v * 2.6) * (0.5 + h);
          const a = (0.15 + 0.85 * Math.max(0, Math.sin(t * (1.4 + h * 2.2) + h * 30))) * (0.85 - v * 0.35);
          c.fillStyle = `rgba(255,244,210,${a})`; c.fillRect(x - len / 2, y, len, Math.max(1, U * 0.13 * (1 + v)));
        }
      }
      for (const L of sc.shore) {
        const a = 0.6 + 0.3 * Math.sin(t * 2 + L.ph);
        circle(c, L.x, L.y, U * 0.25); c.fillStyle = `rgba(255,200,120,${a})`; c.fill();
        for (let k = 0; k < 5; k++) { const yy = w.hz + U * (0.5 + k * 0.9); c.fillStyle = `rgba(255,190,110,${a * (0.5 - k * 0.08)})`; c.fillRect(L.x - U * 0.35 + Math.sin(t * 3 + k + L.ph) * U * 0.3, yy, U * 0.7, Math.max(1, U * 0.12)); }
      }
      const S = sc.shoot;
      if (S.k >= 0) { const k = S.k, x = S.x + k * w.w * 0.5, y = S.y + k * w.h * 0.12; c.strokeStyle = `rgba(255,255,255,${Math.sin(k * Math.PI) * 0.8})`; c.lineWidth = Math.max(1, U * 0.15); c.beginPath(); c.moveTo(x, y); c.lineTo(x - U * 4, y - U * 1); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
      // a thin cloud drifting past the moon
      for (const [dx, dy, rx, ry] of [[0, 0, 7, 1.1], [3.5, -0.6, 4.5, 0.9], [-4, 0.5, 4, 0.8]]) {
        const x = cloudX + dx * U, y = cloudY + dy * U;
        ellipse(c, x, y, rx * U, ry * U); c.fillStyle = rg(c, x, y - ry * U * 0.4, 0, x, y, rx * U, [[0, `rgba(150,165,205,${0.28 + over * 0.15})`], [1, 'rgba(120,135,180,0)']]); c.fill();
      }
      c.restore();
      // the sheer curtain at the window's edge, breathing in a draught
      c.save();
      const cl = w.x0 - U * 0.6, cw = w.w * 0.2;
      c.beginPath(); c.moveTo(cl, w.y0 - U);
      c.lineTo(cl + cw + Math.sin(t * 0.37) * U * 0.6, w.y0 - U);
      for (let y = w.y0; y <= w.y1 + U * 2; y += U * 2) c.lineTo(cl + cw + Math.sin(t * 0.37) * U * 0.6 + Math.sin(y * 0.04 + t * 0.6) * U * (0.6 + (y - w.y0) / w.h * 1.6), y);
      c.lineTo(cl, w.y1 + U * 2); c.closePath();
      c.fillStyle = lg(c, cl, 0, cl + cw * 1.1, 0, [[0, 'rgba(230,225,255,0.2)'], [0.5, 'rgba(220,215,250,0.12)'], [1, 'rgba(220,215,250,0.04)']]); c.fill();
      c.clip();
      c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = U * 0.5;
      for (let i = 1; i < 5; i++) { const x = cl + cw * i / 5; c.beginPath(); c.moveTo(x, w.y0 - U); c.quadraticCurveTo(x + Math.sin(t * 0.4 + i) * U, w.y0 + w.h * 0.5, x + Math.sin(t * 0.37) * U * 0.5 * i / 5, w.y1 + U * 2); c.stroke(); }
      c.restore();
      // the lamp's glow flickers a little; moonbeams slant into the room, dust turning in them
      c.save(); c.globalCompositeOperation = 'lighter';
      const fl = 0.06 + 0.02 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
      c.fillStyle = rg(c, sc.W * 0.95, sc.H * 0.08, 0, sc.W * 0.95, sc.H * 0.08, sc.W * 0.4, [[0, `rgba(255,190,110,${fl})`], [1, 'rgba(255,190,110,0)']]); c.fillRect(0, 0, sc.W, sc.H);
      const beam = [[w.x0 + w.w * 0.28, w.y0 + w.h * 0.5], [w.x1, w.y0 + w.h * 0.38], [cx + R * 1.05, base], [cx - R * 0.35, base]];
      c.beginPath(); c.moveTo(beam[0][0], beam[0][1]); for (const q of beam) c.lineTo(q[0], q[1]); c.closePath();
      c.fillStyle = lg(c, w.x0, w.y0, cx, base, [[0, 'rgba(190,205,255,0.05)'], [0.6, 'rgba(190,205,255,0.025)'], [1, 'rgba(190,205,255,0)']]); c.fill();
      for (const d of sc.dust) {
        const k = (d.k + t * 0.012 * (0.5 + d.s)) % 1, j = (d.j + Math.sin(t * 0.3 + d.ph) * 0.05 + 1) % 1;
        const x = lerp(lerp(beam[0][0], beam[1][0], j), lerp(beam[3][0], beam[2][0], j), k), y = lerp(lerp(beam[0][1], beam[1][1], j), lerp(beam[3][1], beam[2][1], j), k);
        circle(c, x, y, U * (0.06 + d.s * 0.08)); c.fillStyle = `rgba(220,230,255,${0.2 + 0.35 * Math.max(0, Math.sin(t * (0.7 + d.s) + d.ph))})`; c.fill();
      }
      // light bent through the bowl, rippling on the sill
      const sp = new Path2D(); sp.ellipse(cx + R * 0.58, base + U * 1.1, R * 0.34, U * 1.05, 0, 0, TAU);
      drawCaustics(c, sc, t * 1.3, sp, 0.5, 0.55, 0.32, true);
      c.restore();
      c.save(); c.clip(sc.waterPath);
      drawCaustics(c, sc, t, sc.sandPath, 0.16, 0.7);
      c.globalCompositeOperation = 'lighter';
      c.beginPath(); c.moveTo(cx - R * 0.9, sc.surf); c.lineTo(cx - R * 0.45, sc.surf); c.lineTo(cx + R * 0.2, sc.bowl.base); c.lineTo(cx - R * 0.5, sc.bowl.base); c.closePath();
      c.fillStyle = lg(c, 0, sc.surf, 0, sc.bowl.base, [[0, 'rgba(220,235,255,0.1)'], [1, 'rgba(220,235,255,0)']]); c.fill();
      drawMotes(c, sc, t);
      c.restore();
    },
    mid(c, sc, t) {
      c.save(); c.clip(sc.waterPath);
      drawLayer(c, sc, t, 'mid');
      for (const p of sc.loose) {
        const y = p.y + p.oy;
        ellipse(c, p.x, y, p.rx, p.rx * 0.7, p.rot);
        c.fillStyle = rg(c, p.x - p.rx * 0.3, y - p.rx * 0.35, 0, p.x, y, p.rx * 1.1, [[0, mix(p.col, '#ffffff', 0.55)], [0.5, p.col], [1, mix(p.col, '#1a2030', 0.5)]]);
        c.fill();
      }
      drawBubbles(c, sc);
      c.restore();
    },
    front(c, sc, t) {
      const { cx, R } = sc.bowl, hw = R * 0.8;
      c.save(); c.clip(sc.bowlPath);
      ellipse(c, cx, sc.surf, hw, sc.U * 1.0); c.fillStyle = 'rgba(200,240,255,0.08)'; c.fill();
      // the moon caught on the water's skin
      c.globalCompositeOperation = 'lighter';
      const gx = cx - hw * 0.35 + Math.sin(t * 0.7) * sc.U * 0.8;
      ellipse(c, gx, sc.surf + sc.U * 0.1, sc.U * (1.8 + Math.sin(t * 2.3) * 0.3), sc.U * 0.32); c.fillStyle = 'rgba(255,250,230,0.35)'; c.fill();
      c.restore();
      surface(c, sc, t, cx - hw * 0.995, cx + hw * 0.995);
    },
    step(sc, dt) {
      for (const p of sc.loose) { p.vy += sc.U * 60 * dt; p.oy = Math.min(0, p.oy + p.vy * dt); if (p.oy === 0) p.vy = 0; }
      const S = sc.shoot;
      if (S.k >= 0) { S.k += dt / 0.9; if (S.k >= 1) { S.k = -1; S.t = 25 + Math.random() * 40; } }
      else if ((S.t -= dt) <= 0) { S.k = 0; S.x = sc.win.x0 + sc.win.w * Math.random() * 0.4; S.y = sc.win.y0 + sc.win.h * (0.05 + Math.random() * 0.2); }
    },
    tap(sc, x, y, api) {
      const { cx, cy, R } = sc.bowl, d = Math.hypot(x - cx, y - cy);
      if (d > R + sc.U * 1.5 || y < sc.bowl.top - sc.U * 2) return false;
      if (sc.inWater(x, y) && y > sc.floor(x) - sc.U * 1.4) {
        for (const p of sc.loose) if (Math.abs(p.x - x) < R * 0.4) { p.vy = -sc.U * (8 + Math.random() * 8); p.rot += (Math.random() - 0.5) * 0.8; }
        api.play('pebbles'); api.scare(x, y, sc.U * 9);
        for (let i = 0; i < 4; i++) bubble(sc, x + (Math.random() - 0.5) * sc.U * 3, y - sc.U, sc.U * (0.15 + Math.random() * 0.2));
        return true;
      }
      if (sc.inWater(x, y) && hitStrand(sc, x, y, sc.U * 2)) { api.play('rustle'); return true; }
      if (!sc.inWater(x, y) || d > R * 0.94) { api.play('glass'); api.attract(x, clamp(y, sc.surf + sc.U * 3, sc.floor(x) - sc.U * 3), 3, 'curious'); return true; }
      return false;
    },
  };

  /* ---------------- Reed Tank: reeds, a mossy log, an air stone, a snail on the glass ---------------- */
  ENVS.reed = {
    layout(sc) {
      interior(sc, { l: 1.5, r: 1.5, t: 1.6, b: 2.6 });
      floorFn(sc, 0.83, 0.012, 11, [{ u: 0.87, w: 0.07, h: 0.022 }]);
      swimBox(sc);
      const U = sc.U, r = rng(12);
      const lx = X(sc, 0.31);
      sc.log = { x0: X(sc, 0.1), x1: X(sc, 0.5), y: sc.floor(lx) - sc.ih * 0.052, r: sc.ih * 0.066 };
      const sx = X(sc, 0.86);
      sc.stone = { x: sx, y: sc.floor(sx) - U * 0.3, r: U * 1.8 };
      sc.bubblers.push({ x: sx, y: sc.stone.y - U * 0.6, rate: 20, spread: U * 0.9, rmin: 0.12, rmax: 0.42, acc: 0, z: 0.5 });
      const greens = [['#5aa862', '#2d6a3c'], ['#6cb86a', '#336f40'], ['#4c9658', '#255a34'], ['#7cc070', '#3a7a44']];
      const reedAt = (u0, u1, n, h0, h1, layer) => { for (let i = 0; i < n; i++) { const x = X(sc, u0 + r() * (u1 - u0)), g = greens[Math.floor(r() * greens.length)]; sc.strands.push(strand({ kind: 'reed', x, y: sc.floor(x) + U * 0.6, len: sc.ih * (h0 + r() * (h1 - h0)), w: U * (0.9 + r() * 0.6), n: 9, col: g[0], col2: g[1], layer, sway: 0.2 + r() * 0.12, spd: 0.6 + r() * 0.4, lean: (r() - 0.5) * 0.2 })); } };
      reedAt(0.01, 0.3, 16, 0.5, 0.85, 'back');
      reedAt(0.56, 0.8, 11, 0.45, 0.8, 'back');
      reedAt(0.0, 0.05, 3, 0.7, 0.92, 'front');
      reedAt(0.95, 1.0, 2, 0.6, 0.85, 'front');
      for (const s of sc.strands) if (s.layer === 'front') { s.col = mix(s.col, '#0a2018', 0.35); s.col2 = mix(s.col2, '#0a2018', 0.35); s.w *= 1.4; }
      sc.snail = { x: X(sc, 0.6), y: 0, a: 0, dir: 1, hide: 0, ph: 0, trail: [] };
      sc.pearling = 1.5; sc.depthCol = '#1f5a55';
      addMotes(sc, 36);
      const L = sc.log;
      sc.pois.push(
        { kind: 'hide', x: L.x1 + L.r * 0.05, y: L.y + L.r * 0.1, z: 0.95, face: 1 },
        { kind: 'hide', x: X(sc, 0.15), y: Y(sc, 0.62), z: 0.88 },
        { kind: 'ride', x: sx, y: sc.stone.y - U * 2, z: 0.5 },
        { kind: 'nibble', x: X(sc, 0.3), y: L.y - L.r * 1.05, z: 0.5 },
        { kind: 'nibble', x: X(sc, 0.2), y: L.y - L.r * 0.95, z: 0.5 },
        { kind: 'perch', x: X(sc, 0.62), y: Y(sc, 0.5), z: 0.75 },
        { kind: 'perch', x: X(sc, 0.2), y: Y(sc, 0.45), z: 0.75 },
      );
      sc.tint = { far: 'rgba(18,64,60,0.4)', near: 'rgba(24,70,66,0.08)' };
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(5);
      waterFill(c, sc, [[0, '#4a948a'], [0.45, '#22625c'], [1, '#0c2c2e']], '#3a5c5a');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.surf, sc.iw, sc.ih); c.clip();
      c.strokeStyle = 'rgba(8,36,32,0.26)'; c.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const x = sc.ix0 + r() * sc.iw, y = sc.floor(x), L = sc.ih * (0.3 + r() * 0.5), bend = (r() - 0.5) * U * 8;
        c.lineWidth = U * (0.4 + r() * 0.5); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + bend * 0.3, y - L * 0.5, x + bend, y - L); c.stroke();
      }
      for (let i = 0; i < 6; i++) { const x = sc.ix0 + r() * sc.iw; rock(c, x, sc.floor(x) - U, U * (4 + r() * 5), U * (2.5 + r() * 2), '#24423c', 40 + i); }
      c.restore();
      paintSand(c, sc, { seed: 8, top: '#8e7a56', mid: '#6b5a3d', bot: '#30271a', crest: 'rgba(255,236,190,0.2)', specks: ['rgba(255,240,210,0.35)', 'rgba(0,0,0,0.25)', 'rgba(150,120,80,0.5)'], pebbles: 46, pebCols: ['#8a8278', '#6e665c', '#a39a8a', '#5a5048', '#9a8a70'] });
      const s = sc.stone;
      rock(c, s.x - U * 3.4, s.y + U * 0.2, U * 2.6, U * 1.6, '#6f6a62', 3);
      rock(c, s.x + U * 3.2, s.y + U * 0.4, U * 2.2, U * 1.3, '#7a746a', 4);
      rock(c, X(sc, 0.62), sc.floor(X(sc, 0.62)) - U * 0.4, U * 3, U * 1.7, '#5e5a52', 6, { moss: '#4a7a36' });
    },
    paintMid(c, sc) {
      const U = sc.U, L = sc.log, { x0, x1, y, r } = L, rr = rng(9);
      ellipse(c, (x0 + x1) / 2, y + r * 0.95, (x1 - x0) * 0.58, r * 0.34); c.fillStyle = rg(c, (x0 + x1) / 2, y + r * 0.95, 0, (x0 + x1) / 2, y + r * 0.95, (x1 - x0) * 0.58, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]); c.fill();
      const body = new Path2D();
      body.moveTo(x0, y - r); body.lineTo(x1, y - r * 0.94);
      body.ellipse(x1, y, r * 0.34, r * 0.94, 0, -Math.PI / 2, Math.PI / 2);
      body.lineTo(x0, y + r); body.ellipse(x0, y, r * 0.38, r, 0, Math.PI / 2, Math.PI * 1.5); body.closePath();
      c.fillStyle = lg(c, 0, y - r, 0, y + r, [[0, '#94724a'], [0.28, '#735535'], [0.65, '#4a3320'], [1, '#1e140a']]); c.fill(body);
      c.save(); c.clip(body);
      // deep bark: furrows that catch shadow above and light below
      for (let i = 0; i < 13; i++) {
        const yy = y - r + (i + 0.5) * (2 * r / 13);
        c.beginPath(); c.moveTo(x0 - r, yy);
        for (let x = x0; x <= x1 + r; x += U * 1.5) c.lineTo(x, yy + Math.sin(x * 0.07 + i * 2.1) * U * 0.45 + Math.sin(x * 0.19 + i) * U * 0.15);
        c.strokeStyle = 'rgba(22,12,4,0.55)'; c.lineWidth = Math.max(1, U * 0.24); c.stroke();
        c.translate(0, Math.max(1, U * 0.22)); c.strokeStyle = 'rgba(255,222,170,0.11)'; c.lineWidth = Math.max(0.6, U * 0.12); c.stroke(); c.translate(0, -Math.max(1, U * 0.22));
      }
      for (let i = 0; i < 18; i++) { const x = lerp(x0, x1, rr()), yy = y - r + rr() * r * 2; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + U * (0.5 + rr()), yy + U * (rr() - 0.5) * 1.5); c.strokeStyle = 'rgba(20,10,4,0.45)'; c.lineWidth = Math.max(0.8, U * 0.14); c.stroke(); }
      for (let i = 0; i < 3; i++) {
        const kx = lerp(x0, x1, 0.2 + i * 0.28), ky = y - r * 0.2 + rr() * r * 0.5;
        for (let k = 3; k >= 0; k--) { ellipse(c, kx, ky, U * (0.35 + k * 0.3), U * (0.22 + k * 0.18)); c.fillStyle = k % 2 ? '#3a2716' : '#5a3e24'; c.fill(); }
        ellipse(c, kx, ky, U * 0.3, U * 0.18); c.fillStyle = '#120a04'; c.fill();
      }
      // lichen, pale and crusty, and the shade underneath
      for (let i = 0; i < 9; i++) { const lx = lerp(x0, x1, rr()), ly = y - r * 0.3 + rr() * r * 0.8; for (let k = 0; k < 6; k++) { circle(c, lx + (rr() - 0.5) * U * 1.4, ly + (rr() - 0.5) * U, U * (0.12 + rr() * 0.2)); c.fillStyle = rr() < 0.5 ? 'rgba(190,200,160,0.55)' : 'rgba(150,170,120,0.5)'; c.fill(); } }
      c.fillStyle = lg(c, 0, y, 0, y + r, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.4)']]); c.fillRect(x0 - r, y, x1 - x0 + 2 * r, r);
      // moss along the top, fuzzy at the edges
      for (let i = 0; i < 8; i++) {
        const mx = lerp(x0, x1, 0.04 + rr() * 0.92), my = y - r * 0.96, mw = U * (1.8 + rr() * 2.4), mh = U * (0.7 + rr() * 0.6);
        blobPath(c, mx, my, mw, mh, 200 + i, 0.35, 9); c.fillStyle = rgba(['#5f9a3a', '#4f8a32', '#6aa842'][i % 3], 0.9); c.fill();
        for (let k = 0; k < 22; k++) { const a = rr() * TAU, px = mx + Math.cos(a) * mw * (0.5 + rr() * 0.55), py = my + Math.sin(a) * mh * (0.5 + rr() * 0.55); circle(c, px, py, U * (0.1 + rr() * 0.14)); c.fillStyle = rr() < 0.5 ? '#8ccc56' : '#3e7428'; c.fill(); }
      }
      c.restore();
      // the open, hollow end: end grain in rings, and the dark inside
      ellipse(c, x1, y, r * 0.34, r * 0.94); c.fillStyle = lg(c, x1 - r * 0.3, 0, x1 + r * 0.3, 0, [[0, '#7a5a38'], [1, '#c09a6c']]); c.fill();
      for (let k = 1; k <= 3; k++) { ellipse(c, x1 + r * 0.01 * k, y, r * (0.34 - k * 0.025), r * (0.94 - k * 0.06)); c.strokeStyle = 'rgba(90,60,30,0.45)'; c.lineWidth = 1; c.stroke(); }
      ellipse(c, x1 + r * 0.03, y + r * 0.03, r * 0.22, r * 0.68); c.fillStyle = rg(c, x1 + r * 0.03, y + r * 0.03, 0, x1 + r * 0.03, y + r * 0.03, r * 0.7, [[0, '#050302'], [0.7, '#1a0f06'], [1, '#3a2414']]); c.fill();
      // two tiny toadstools on top
      for (const [k, h] of [[0.18, 1.6], [0.24, 1.1]]) {
        const mx = lerp(x0, x1, k), my = y - r * 0.92, cw = U * (0.6 + h * 0.25);
        c.fillStyle = lg(c, mx - U * 0.2, 0, mx + U * 0.2, 0, [[0, '#d8cbb0'], [1, '#fff6e4']]); c.fillRect(mx - U * 0.2, my - U * h, U * 0.4, U * h);
        c.beginPath(); c.ellipse(mx, my - U * h, cw, U * 0.6, 0, Math.PI, TAU); c.fillStyle = rg(c, mx - cw * 0.3, my - U * (h + 0.4), 0, mx, my - U * h, cw * 1.2, [[0, '#f09058'], [0.6, '#c85a2c'], [1, '#8a3418']]); c.fill();
        c.beginPath(); c.ellipse(mx, my - U * h, cw, U * 0.16, 0, 0, Math.PI); c.fillStyle = '#e8d6b8'; c.fill();
        for (const [dx, dy] of [[-0.35, 0.35], [0.2, 0.5], [0.45, 0.22]]) { circle(c, mx + dx * cw, my - U * h - dy * U * 0.6, U * 0.1); c.fillStyle = '#fff3dc'; c.fill(); }
      }
      // the air stone
      const s = sc.stone;
      ellipse(c, s.x, s.y, s.r, s.r * 0.55); c.fillStyle = rg(c, s.x - s.r * 0.3, s.y - s.r * 0.3, 0, s.x, s.y, s.r * 1.1, [[0, '#d8d4cc'], [0.6, '#9a958c'], [1, '#5a564e']]); c.fill();
      for (let i = 0; i < 9; i++) { circle(c, s.x + (rr() - 0.5) * s.r * 1.3, s.y + (rr() - 0.5) * s.r * 0.6, U * 0.1); c.fillStyle = 'rgba(40,40,40,0.5)'; c.fill(); }
      c.strokeStyle = 'rgba(30,40,40,0.7)'; c.lineWidth = Math.max(1, U * 0.22);
      c.beginPath(); c.moveTo(s.x + s.r * 0.9, s.y); c.quadraticCurveTo(sc.ix1 - U * 0.6, s.y, sc.ix1 - U * 0.5, sc.iy0); c.stroke();
    },
    paintFg(c, sc) {
      glass(c, sc);
      const ring = frameRing(c, sc);
      c.fillStyle = lg(c, 0, 0, 0, sc.H, [[0, '#2c3236'], [0.5, '#15191c'], [1, '#08090a']]); c.fill(ring, 'evenodd');
      frameBevel(c, sc, 'rgba(255,255,255,0.14)', 'rgba(0,0,0,0.6)');
      c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(0, sc.iy1 + (sc.H - sc.iy1) * 0.45, sc.W, Math.max(1, sc.U * 0.12));
    },
    back(c, sc, t) {
      shafts(c, sc, t, { n: 3, col: '#d8fff0', alpha: 0.06, w: 4, seed: 3 });
      drawCaustics(c, sc, t, sc.sandPath, 0.13);
      drawMotes(c, sc, t, '220,255,235');
      drawLayer(c, sc, t, 'back');
    },
    mid(c, sc, t) {
      drawBubbles(c, sc);
      const s = sc.snail, U = sc.U;
      if (s.trail.length > 1) {
        c.beginPath(); c.moveTo(s.trail[0][0], s.trail[0][1]);
        for (const q of s.trail) c.lineTo(q[0], q[1]);
        c.strokeStyle = 'rgba(220,235,255,0.16)'; c.lineWidth = Math.max(1, U * 0.35); c.stroke();
      }
      c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.scale(s.dir, 1);
      if (s.hide <= 0) {
        const st = Math.sin(s.ph * 3) * U * 0.15;
        // its foot rippling along the sand, and two stalked eyes
        c.beginPath(); c.moveTo(-U * 1.8, 0); c.quadraticCurveTo(-U * 1.6, -U * 0.7, U * 0.6, -U * 0.75); c.quadraticCurveTo(U * 2.3 + st, -U * 0.9, U * 2.6 + st, -U * 0.15); c.lineTo(U * 2.4 + st, 0); c.closePath();
        c.fillStyle = lg(c, 0, -U, 0, 0, [[0, '#b8ac94'], [1, '#7a705e']]); c.fill();
        c.strokeStyle = '#a89c84'; c.lineWidth = Math.max(1, U * 0.18); c.lineCap = 'round';
        c.beginPath(); c.moveTo(U * 2.2 + st, -U * 0.6); c.lineTo(U * 2.9 + st, -U * 1.7); c.moveTo(U * 2.4 + st, -U * 0.5); c.lineTo(U * 3.3 + st, -U * 1.3); c.stroke();
        circle(c, U * 2.9 + st, -U * 1.7, U * 0.2); circle(c, U * 3.3 + st, -U * 1.3, U * 0.18); c.fillStyle = '#2a2620'; c.fill();
      }
      const wob = s.hide > 0 ? Math.sin(s.hide * 20) * 0.08 * Math.min(1, s.hide) : 0;
      c.rotate(wob);
      circle(c, 0, -U * 1.2, U * 1.45); c.fillStyle = rg(c, -U * 0.5, -U * 1.8, 0, 0, -U * 1.2, U * 1.6, [[0, '#f6cc80'], [0.5, '#b8742e'], [1, '#5a3010']]); c.fill();
      c.beginPath(); for (let a = 0; a < TAU * 2.3; a += 0.2) { const rr = U * 1.3 * (1 - a / (TAU * 2.6)); c.lineTo(Math.cos(a) * rr, -U * 1.2 + Math.sin(a) * rr); } c.strokeStyle = 'rgba(60,30,10,0.55)'; c.lineWidth = Math.max(1, U * 0.16); c.stroke();
      ellipse(c, -U * 0.45, -U * 1.85, U * 0.45, U * 0.25, -0.5); c.fillStyle = 'rgba(255,255,240,0.45)'; c.fill();
      c.restore();
    },
    front(c, sc, t) {
      drawLayer(c, sc, t, 'front');
      surface(c, sc, t, sc.ix0, sc.ix1);
    },
    step(sc, dt) {
      const s = sc.snail, U = sc.U;
      s.y = sc.floor(s.x) + U * 0.2;
      s.a = Math.atan2(sc.floor(s.x + U) - sc.floor(s.x - U), U * 2);
      if (s.hide > 0) { s.hide -= dt; return; }
      s.ph += dt;
      s.x += s.dir * U * 0.22 * dt;
      if (s.x > X(sc, 0.79)) s.dir = -1; else if (s.x < X(sc, 0.5)) s.dir = 1;
      const last = s.trail[s.trail.length - 1];
      if (!last || Math.abs(last[0] - s.x) > U * 0.8) { s.trail.push([s.x - s.dir * U * 1.6, s.y - U * 0.05]); if (s.trail.length > 36) s.trail.shift(); }
    },
    tap(sc, x, y, api) {
      const U = sc.U, s = sc.snail, L = sc.log, st = sc.stone;
      if (Math.hypot(x - s.x, y - (s.y - U * 1.2)) < U * 3) { if (s.hide <= 0) { s.hide = 6; api.play('snail'); } return true; }
      if (Math.hypot(x - st.x, (y - st.y) * 1.5) < U * 3.5) {
        for (let i = 0; i < 34; i++) bubble(sc, st.x + (Math.random() - 0.5) * U * 2.5, st.y - U * (0.5 + Math.random() * 3), U * (0.2 + Math.random() * 0.6), { vy: U * (6 + Math.random() * 6) });
        api.play('bubbles', 1.4); api.lift(st.x, sc.surf, st.y, U * 6, 3.5);
        return true;
      }
      if (x > L.x0 - L.r * 0.4 && x < L.x1 + L.r * 0.4 && Math.abs(y - L.y) < L.r * 1.05) {
        api.play('knock'); api.scare(L.x1, L.y, L.r * 3.5);
        return true;
      }
      if (hitStrand(sc, x, y, U * 1.5)) { api.play('rustle'); return true; }
      return false;
    },
  };

  /* ---------------- Lily Garden: lily pads overhead, a driftwood arch, moss balls ---------------- */
  ENVS.lily = {
    layout(sc) {
      interior(sc, { l: 2, r: 2, t: 2, b: 3, air: 0.12 });
      floorFn(sc, 0.84, 0.016, 21, [{ u: 0.2, w: 0.1, h: 0.02 }, { u: 0.82, w: 0.12, h: 0.028 }]);
      swimBox(sc);
      sc.swim.y0 = sc.surf + sc.U * 3.4;
      const U = sc.U, r = rng(22);
      sc.pads = [[0.09, 0.07, 0], [0.27, 0.085, 1], [0.49, 0.065, 0], [0.69, 0.095, 0], [0.9, 0.075, 1]].map(([u, k, fl], i) => ({ x: X(sc, u), r: clamp(k * sc.iw, U * 4, U * 11), flower: !!fl, bob: 0, ph: i * 1.3, sx: X(sc, u) + (r() - 0.5) * U * 6 }));
      sc.arch = { x0: X(sc, 0.31), x1: X(sc, 0.67), top: Y(sc, 0.46) };
      sc.balls = [[0.22, 2.4], [0.7, 2.0], [0.77, 2.7]].map(([u, k]) => ({ x: X(sc, u), r: U * k, vx: 0, ang: r() * TAU }));
      sc.frog = { pad: 3, hop: null, croak: 0, blink: 3 };
      sc.fly = { state: 'away', t: 12 + r() * 10, x: 0, y: 0, pad: 1, from: null, k: 0, wing: 0 };
      sc.pearling = 1.3; sc.depthCol = '#3a5e3e';
      addMotes(sc, 30);
      const add = (kind, u0, u1, n, h0, h1, w, col, col2, layer) => { for (let i = 0; i < n; i++) { const x = X(sc, u0 + r() * (u1 - u0)); sc.strands.push(strand({ kind, x, y: sc.floor(x) + U * 0.6, len: sc.ih * (h0 + r() * (h1 - h0)), w: U * w, n: 9, col, col2, layer, sway: 0.14 + r() * 0.1, spd: 0.5 + r() * 0.3, lean: (r() - 0.5) * 0.25 })); } };
      add('red', 0.84, 0.97, 7, 0.38, 0.62, 1.5, '#c8583a', '#6a2a18', 'back');
      add('fan', 0.01, 0.12, 6, 0.4, 0.66, 1.6, '#6cbf58', '#2f6b2a', 'back');
      add('stem', 0.13, 0.3, 4, 0.5, 0.72, 1.4, '#66b456', '#2f6b2a', 'back');
      add('fan', 0.94, 1.0, 2, 0.5, 0.7, 2.1, '#3c7a36', '#1f4a1e', 'front');
      add('stem', 0.0, 0.04, 2, 0.55, 0.75, 1.9, '#3a7a34', '#1a441a', 'front');
      const A = sc.arch, cy = A.top + (sc.floor((A.x0 + A.x1) / 2) - A.top) * 0.62;
      sc.pois.push(
        { kind: 'through', path: [[A.x0 - U * 10, cy + U * 2], [(A.x0 + A.x1) / 2, cy], [A.x1 + U * 10, cy - U]], z0: 0.8, z1: 0.25 },
        { kind: 'hide', x: (A.x0 + A.x1) / 2, y: sc.floor((A.x0 + A.x1) / 2) - U * 2.5, z: 0.88 },
        ...sc.pads.map(p => ({ kind: 'shade', x: p.x, y: sc.surf + U * 5, z: 0.5 })),
        ...sc.pads.map(p => ({ kind: 'perch', x: (p.x + p.sx) / 2, y: lerp(sc.surf, sc.floor(p.sx), 0.55), z: 0.7 })),
        { kind: 'nibble', x: X(sc, 0.45), y: A.top + U, z: 0.5 },
      );
      sc.tint = { far: 'rgba(40,70,40,0.38)', near: 'rgba(50,80,40,0.08)' };
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(31);
      waterFill(c, sc, [[0, '#78995a'], [0.3, '#466f48'], [1, '#132a1c']], '#55673f');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.surf, sc.iw, sc.ih); c.clip();
      for (let i = 0; i < 26; i++) { const x = sc.ix0 + r() * sc.iw, y = sc.floor(x) - r() * sc.ih * 0.35; blobPath(c, x, y, U * (3 + r() * 6), U * (4 + r() * 8), 300 + i, 0.3, 9); c.fillStyle = `rgba(16,44,22,${0.22 + r() * 0.2})`; c.fill(); }
      c.restore();
      paintSand(c, sc, { seed: 18, top: '#a08a62', mid: '#7a6646', bot: '#33281a', crest: 'rgba(255,240,190,0.24)', specks: ['rgba(255,240,200,0.4)', 'rgba(0,0,0,0.22)', 'rgba(120,90,50,0.5)'], pebbles: 52, pebCols: ['#b09a74', '#7d6a4c', '#c8b48c', '#6a5a40', '#9a8a6a'] });
      for (const [u, k] of [[0.34, 1.6], [0.66, 1.9], [0.08, 2.2]]) { const x = X(sc, u); rock(c, x, sc.floor(x) - U * 0.5, U * 2.4 * k, U * 1.3 * k, '#5d5a4a', 70 + k * 10, { moss: '#5a8a3a' }); }
    },
    paintMid(c, sc) {
      const U = sc.U, A = sc.arch, r = rng(41);
      const fL = sc.floor(A.x0), fR = sc.floor(A.x1), mx = (A.x0 + A.x1) / 2;
      const P = [];
      for (let i = 0; i <= 24; i++) {
        const k = i / 24, x = lerp(A.x0, A.x1, k) + Math.sin(k * 9) * U * 0.6;
        const y = lerp(fL, fR, k) - Math.pow(Math.sin(k * Math.PI), 0.55) * (lerp(fL, fR, k) - A.top) - Math.sin(k * 17) * U * 0.4;
        P.push([x, y]);
      }
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const [w, col] of [[3.4, '#2e2418'], [2.8, '#6e5a44'], [1.6, '#8e7a62'], [0.6, '#b8a68a']]) {
        c.beginPath(); smooth(c, P.map(([x, y]) => [x, y - (3.4 - w) * U * 0.18])); c.strokeStyle = col; c.lineWidth = U * w; c.stroke();
      }
      // grain running along the wood, a few splits, and knots
      for (const [off, col] of [[-0.9, 'rgba(40,28,16,0.45)'], [-0.3, 'rgba(60,44,28,0.35)'], [0.5, 'rgba(40,28,16,0.4)'], [1.1, 'rgba(30,20,10,0.5)']]) {
        c.beginPath(); smooth(c, P.map(([x, y], i) => [x, y + off * U + Math.sin(i * 1.7 + off * 4) * U * 0.2])); c.strokeStyle = col; c.lineWidth = Math.max(0.7, U * 0.12); c.stroke();
      }
      for (const i of [6, 13, 19]) { const [kx, ky] = P[i]; ellipse(c, kx, ky - U * 0.3, U * 0.7, U * 0.45); c.fillStyle = '#3a2c1c'; c.fill(); ellipse(c, kx, ky - U * 0.3, U * 0.35, U * 0.22); c.fillStyle = '#1a120a'; c.fill(); }
      // roots splaying into the sand, and a broken twig
      for (const [x0, y0, s] of [[A.x0, fL, -1], [A.x1, fR, 1]]) for (let i = 0; i < 3; i++) {
        c.beginPath(); c.moveTo(x0, y0 - U); c.quadraticCurveTo(x0 + s * U * (2 + i * 2), y0 - U * 0.5, x0 + s * U * (3 + i * 3), y0 + U * 0.6);
        c.strokeStyle = '#4e3e2c'; c.lineWidth = U * (1.2 - i * 0.3); c.stroke();
      }
      c.beginPath(); c.moveTo(P[7][0], P[7][1]); c.quadraticCurveTo(P[7][0] - U * 3, P[7][1] - U * 5, P[7][0] - U * 2, P[7][1] - U * 8); c.strokeStyle = '#6e5a44'; c.lineWidth = U * 0.8; c.stroke();
      // java fern on the wood
      for (let i = 0; i < 14; i++) {
        const p = P[2 + Math.floor(r() * 20)], a = -Math.PI / 2 + (r() - 0.5) * 1.8, L = U * (2.5 + r() * 3);
        c.save(); c.translate(p[0], p[1] - U); c.rotate(a + Math.PI / 2);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.28, -L * 0.5, 0, -L); c.quadraticCurveTo(-L * 0.28, -L * 0.5, 0, 0);
        c.fillStyle = r() < 0.5 ? '#3f8a3a' : '#2f7030'; c.fill();
        c.strokeStyle = 'rgba(160,220,120,0.35)'; c.lineWidth = Math.max(0.6, U * 0.08); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L * 0.9); c.stroke();
        c.restore();
      }
      void mx;
    },
    paintFg(c, sc) {
      glass(c, sc, { sheen: 0.05 });
      const ring = frameRing(c, sc);
      c.fillStyle = lg(c, 0, 0, sc.W, sc.H, [[0, '#a8743f'], [0.5, '#875a30'], [1, '#5e3c1e']]); c.fill(ring, 'evenodd');
      grain(c, sc, ring, ['rgba(60,32,12,0.25)', 'rgba(255,220,170,0.12)', 'rgba(90,50,20,0.2)'], 7);
      c.strokeStyle = 'rgba(40,20,8,0.45)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(sc.ix0, sc.iy0); c.moveTo(sc.W, 0); c.lineTo(sc.ix1, sc.iy0); c.moveTo(0, sc.H); c.lineTo(sc.ix0, sc.iy1); c.moveTo(sc.W, sc.H); c.lineTo(sc.ix1, sc.iy1); c.stroke();
      frameBevel(c, sc, 'rgba(255,230,190,0.28)', 'rgba(30,14,4,0.6)');
    },
    back(c, sc, t) {
      const U = sc.U;
      shafts(c, sc, t, { n: 4, col: '#fff2b8', alpha: 0.07, w: 3.6, seed: 9, u0: 0.18, u1: 0.8 });
      drawCaustics(c, sc, t, sc.sandPath, 0.15);
      drawMotes(c, sc, t, '255,250,220');
      c.save();
      for (const p of sc.pads) {
        const fx = p.sx + U * 2;
        ellipse(c, fx, sc.floor(fx) + U * 0.3, p.r * 0.9, U * 1.1); c.fillStyle = 'rgba(10,30,10,0.22)'; c.fill();
        c.beginPath(); c.moveTo(p.x, sc.surf + U * 0.5);
        c.bezierCurveTo(p.x + Math.sin(t * 0.6 + p.ph) * U * 2, lerp(sc.surf, sc.floor(p.sx), 0.35), p.sx - Math.sin(t * 0.5 + p.ph) * U * 2, lerp(sc.surf, sc.floor(p.sx), 0.7), p.sx, sc.floor(p.sx) + U * 0.4);
        c.strokeStyle = '#3e6a30'; c.lineWidth = Math.max(1, U * 0.32); c.stroke();
      }
      c.restore();
      drawLayer(c, sc, t, 'back');
    },
    mid(c, sc, t) {
      for (const b of sc.balls) {
        const y = sc.floor(b.x) - b.r * 0.85;
        ellipse(c, b.x, y + b.r * 0.85, b.r * 0.95, b.r * 0.25); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
        circle(c, b.x, y, b.r); c.fillStyle = rg(c, b.x - b.r * 0.35, y - b.r * 0.4, 0, b.x, y, b.r * 1.05, [[0, '#a6e076'], [0.5, '#4e9a3a'], [1, '#183e14']]); c.fill();
        // a ball of soft filaments: a fuzzy halo, and texture turning with it as it rolls
        c.save(); c.translate(b.x, y);
        c.beginPath();
        for (let i = 0; i < 70; i++) { const a = i * 0.0898 * TAU + Math.sin(i * 7.3) * 0.05, r0 = b.r * 0.82, r1 = b.r * (1.06 + 0.07 * Math.sin(i * 13.1)); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a + 0.05) * r1, Math.sin(a + 0.05) * r1); }
        c.strokeStyle = 'rgba(110,180,80,0.75)'; c.lineWidth = Math.max(0.6, b.r * 0.06); c.stroke();
        c.rotate(b.ang);
        for (let i = 0; i < 30; i++) { const a = i * 2.4, rr = b.r * (0.2 + (i % 5) * 0.15); circle(c, Math.cos(a) * rr, Math.sin(a) * rr, b.r * (0.06 + (i % 3) * 0.03)); c.fillStyle = i % 2 ? 'rgba(150,215,110,0.45)' : 'rgba(25,70,22,0.4)'; c.fill(); }
        c.restore();
        ellipse(c, b.x - b.r * 0.35, y - b.r * 0.42, b.r * 0.32, b.r * 0.2, -0.5); c.fillStyle = 'rgba(230,255,200,0.3)'; c.fill();
      }
      drawBubbles(c, sc);
    },
    front(c, sc, t) {
      const U = sc.U;
      drawLayer(c, sc, t, 'front');
      surface(c, sc, t, sc.ix0, sc.ix1, '#f0ffd8');
      for (const [i, p] of sc.pads.entries()) {
        const y = sc.surf + Math.sin(t * 7 + p.ph) * p.bob * U * 0.5 + Math.sin(t * 0.8 + p.ph) * U * 0.12;
        // the pad from just below: a wine-red underside veined in green, its rim lit where light comes through,
        // mirrored faintly in the underside of the surface
        ellipse(c, p.x, y + U * 1.9, p.r * 0.94, U * 0.55); c.fillStyle = 'rgba(40,70,30,0.16)'; c.fill();
        ellipse(c, p.x, y + U * 0.25, p.r, U * 0.95); c.fillStyle = rg(c, p.x, y + U * 0.4, 0, p.x, y + U * 0.4, p.r, [[0, '#5a2e30'], [0.55, '#4a3a26'], [0.85, '#3f6a2c'], [1, '#8cc860']]); c.fill();
        c.save(); ellipse(c, p.x, y + U * 0.25, p.r, U * 0.95); c.clip();
        c.strokeStyle = 'rgba(150,200,110,0.4)'; c.lineWidth = Math.max(0.6, U * 0.09);
        for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(p.x, y + U * 0.5); c.quadraticCurveTo(p.x + k * p.r * 0.09, y + U * 0.85, p.x + k * p.r * 0.17, y + U * 1.25); c.stroke(); }
        c.strokeStyle = 'rgba(20,40,16,0.8)'; c.lineWidth = Math.max(1, U * 0.18); c.beginPath(); c.moveTo(p.x, y + U * 0.3); c.lineTo(p.x + p.r * 0.45, y + U * 1.2); c.stroke();
        c.restore();
        c.beginPath(); c.ellipse(p.x, y - U * 0.12, p.r, U * 0.7, 0, Math.PI * 1.03, Math.PI * 1.97); c.strokeStyle = '#86c860'; c.lineWidth = U * 0.55; c.stroke();
        c.beginPath(); c.ellipse(p.x, y - U * 0.12, p.r * 0.96, U * 0.6, 0, Math.PI * 1.15, Math.PI * 1.6); c.strokeStyle = 'rgba(230,255,190,0.55)'; c.lineWidth = Math.max(0.6, U * 0.14); c.stroke();
        if (p.flower) this.lotus(c, p.x - p.r * 0.25, y - U * 0.4, U, t + i);
        if (sc.frog.pad === i && !sc.frog.hop) this.frog(c, sc, p.x + p.r * 0.2, y - U * 0.4, t);
      }
      const F = sc.frog;
      if (F.hop) {
        const a = sc.pads[F.hop.from], b = sc.pads[F.hop.to], k = F.hop.k;
        const x = lerp(a.x + a.r * 0.2, b.x + b.r * 0.2, k), y = sc.surf - U * 0.4 - Math.sin(k * Math.PI) * U * 7;
        this.frog(c, sc, x, y, t, true);
      }
      const D = sc.fly;
      if (D.state !== 'away') {
        c.save(); c.translate(D.x, D.y); c.rotate(D.state === 'perched' ? 0 : Math.sin(t * 3) * 0.15);
        c.fillStyle = 'rgba(220,240,255,0.35)';
        const fl = D.state === 'perched' ? Math.sin(t * 30) * 0.2 * (Math.sin(t * 2) > 0.7 ? 1 : 0) : Math.sin(t * 60) * 0.6;
        for (const s of [-1, 1]) for (const o of [0, 1]) { c.save(); c.translate(o * U * 0.6, 0); c.rotate(s * (0.25 + fl) - Math.PI / 2); ellipse(c, 0, -U * 1.6, U * 0.45, U * 1.6); c.fill(); c.restore(); }
        c.strokeStyle = '#2f7fd0'; c.lineWidth = U * 0.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-U * 2.6, 0); c.lineTo(U * 1.2, 0); c.stroke();
        circle(c, U * 1.4, 0, U * 0.45); c.fillStyle = '#1e5aa0'; c.fill();
        c.restore();
      }
    },
    lotus(c, x, y, U, t) {
      // petals pale at the heart and flushed pink at the tips, each with a few fine veins
      const pet = (a, L, w, tip, base) => {
        c.save(); c.translate(x, y); c.rotate(a);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w, -L * 0.55, 0, -L); c.quadraticCurveTo(-w, -L * 0.55, 0, 0);
        c.fillStyle = lg(c, 0, 0, 0, -L, [[0, base], [0.55, mix(base, tip, 0.5)], [1, tip]]); c.fill();
        c.strokeStyle = 'rgba(200,80,120,0.25)'; c.lineWidth = Math.max(0.5, U * 0.07);
        for (const k of [-0.4, 0, 0.4]) { c.beginPath(); c.moveTo(0, -L * 0.1); c.quadraticCurveTo(k * w * 0.8, -L * 0.5, k * w * 0.3, -L * 0.92); c.stroke(); }
        c.restore();
      };
      for (const a of [-1.15, 1.15, -0.8, 0.8]) pet(a, U * 3, U * 1.15, '#e2789c', '#f8e0e8');
      for (const a of [-0.42, 0.42, 0]) pet(a + Math.sin(t * 0.7) * 0.03, U * 3.5, U * 1.15, '#f090b4', '#fff4f6');
      circle(c, x, y - U * 0.85, U * 0.7); c.fillStyle = rg(c, x - U * 0.2, y - U * 1.05, 0, x, y - U * 0.85, U * 0.75, [[0, '#fff0a0'], [1, '#c8a030']]); c.fill();
      for (let k = 0; k < 6; k++) { circle(c, x + Math.cos(k) * U * 0.35, y - U * 0.9 + Math.sin(k * 2) * U * 0.15, U * 0.09); c.fillStyle = '#8a7020'; c.fill(); }
    },
    frog(c, sc, x, y, t, air) {
      const U = sc.U, F = sc.frog, croak = F.croak > 0 ? Math.sin(Math.min(1, F.croak) * Math.PI) : 0;
      c.save(); c.translate(x, y);
      if (air) c.rotate(-0.3);
      circle(c, U * 0.9, -U * 0.4, U * (0.6 + croak * 0.7)); c.fillStyle = 'rgba(230,220,160,0.9)'; c.fill();
      ellipse(c, -U * 1.2, -U * 0.2, U * 0.95, U * 0.38, 0.3); c.fillStyle = '#356a26'; c.fill();
      ellipse(c, 0, -U * 0.9, U * 1.7, U * 1.1); c.fillStyle = rg(c, -U * 0.4, -U * 1.6, 0, 0, -U * 0.9, U * 2, [[0, '#a8dc6a'], [0.6, '#5a9a3a'], [1, '#2f6624']]); c.fill();
      ellipse(c, U * 0.4, -U * 0.35, U * 1.1, U * 0.45); c.fillStyle = 'rgba(230,240,190,0.55)'; c.fill();
      for (const [dx, dy, rr] of [[-0.8, -1.2, 0.28], [-0.2, -1.5, 0.2], [-1.1, -0.7, 0.22]]) { circle(c, dx * U, dy * U, rr * U); c.fillStyle = 'rgba(40,80,30,0.6)'; c.fill(); }
      const bl = F.blink < 0.12 ? 0.2 : 1;
      for (const ex of [U * 0.3, U * 1.1]) {
        circle(c, ex, -U * 1.9, U * 0.52); c.fillStyle = '#82c052'; c.fill();
        ellipse(c, ex + U * 0.1, -U * 1.95, U * 0.3, U * 0.32 * bl); c.fillStyle = '#c8a030'; c.fill();
        ellipse(c, ex + U * 0.1, -U * 1.95, U * 0.12, U * 0.28 * bl); c.fillStyle = '#100c04'; c.fill();
        if (bl > 0.5) { circle(c, ex, -U * 2.05, U * 0.08); c.fillStyle = '#ffffff'; c.fill(); }
      }
      c.restore();
    },
    step(sc, dt, t, api) {
      const U = sc.U;
      for (const p of sc.pads) p.bob = Math.max(0, p.bob - dt * 0.8);
      for (const b of sc.balls) {
        b.vx *= Math.exp(-dt * 1.1);
        b.x += b.vx * dt; b.ang += b.vx * dt / b.r;
        if (b.x < sc.ix0 + b.r) { b.x = sc.ix0 + b.r; b.vx = Math.abs(b.vx) * 0.5; }
        if (b.x > sc.ix1 - b.r) { b.x = sc.ix1 - b.r; b.vx = -Math.abs(b.vx) * 0.5; }
        for (const o of sc.balls) if (o !== b) { const d = o.x - b.x, m = o.r + b.r; if (Math.abs(d) < m) { const push = (m - Math.abs(d)) * Math.sign(d || 1) * 0.5; o.x += push; b.x -= push; const v = (b.vx - o.vx) * 0.5; o.vx += v; b.vx -= v; } }
      }
      const F = sc.frog;
      F.blink -= dt; if (F.blink < 0) F.blink = 2 + Math.random() * 4;
      if (F.croak > 0) F.croak -= dt * 1.4;
      if (F.hop) {
        F.hop.k += dt / 0.7;
        if (F.hop.k >= 1) { F.pad = F.hop.to; sc.pads[F.pad].bob = 1; api.ripple(sc.pads[F.pad].x, sc.surf, 1.2); api.play('plip'); F.hop = null; }
      }
      const D = sc.fly;
      D.t -= dt;
      if (D.state === 'away' && D.t <= 0) {
        D.pad = Math.floor(Math.random() * sc.pads.length);
        if (D.pad === F.pad) D.pad = (D.pad + 2) % sc.pads.length;
        D.from = [Math.random() < 0.5 ? sc.ix0 - U * 5 : sc.ix1 + U * 5, sc.iy0 + U]; D.state = 'arrive'; D.k = 0;
      } else if (D.state === 'arrive') {
        D.k = Math.min(1, D.k + dt / 2.6);
        const p = sc.pads[D.pad], tx = p.x - p.r * 0.5, ty = sc.surf - U * 1.4, e = 1 - (1 - D.k) ** 2;
        D.x = lerp(D.from[0], tx, e) + Math.sin(D.k * 9) * U * 2 * (1 - D.k); D.y = lerp(D.from[1], ty, e) + Math.sin(D.k * 13) * U * 1.5 * (1 - D.k);
        if (D.k >= 1) { D.state = 'perched'; D.t = 9 + Math.random() * 14; }
      } else if (D.state === 'perched') {
        sc.target = { x: D.x, y: D.y };
        if (D.t <= 0) this.shoo(sc);
      } else if (D.state === 'leave') {
        D.k += dt / 1.8; D.x += D.vx * dt; D.y -= U * 9 * dt + Math.sin(D.k * 10) * U * 0.2; D.vx *= 1 + dt;
        if (D.k >= 1) { D.state = 'away'; D.t = 18 + Math.random() * 30; }
      }
      if (D.state !== 'perched') sc.target = null;
    },
    shoo(sc) {
      const D = sc.fly;
      if (D.state !== 'perched' && D.state !== 'arrive') return;
      D.state = 'leave'; D.k = 0; D.vx = (Math.random() < 0.5 ? -1 : 1) * sc.U * 8; sc.target = null;
    },
    tap(sc, x, y, api) {
      const U = sc.U, D = sc.fly, F = sc.frog;
      if (D.state === 'perched' && Math.hypot(x - D.x, y - D.y) < U * 4) { this.shoo(sc); api.play('flutter'); return true; }
      for (const [i, p] of sc.pads.entries()) {
        if (Math.abs(x - p.x) < p.r && Math.abs(y - sc.surf) < U * (F.pad === i ? 4.5 : 2.6)) {
          p.bob = 1; api.ripple(p.x, sc.surf, 1);
          if (F.pad === i && !F.hop) {
            F.croak = 1; api.play('frog');
            setTimeout(() => { if (!F.hop) { let to = (i + 1 + Math.floor(Math.random() * (sc.pads.length - 1))) % sc.pads.length; if (to === i) to = (i + 1) % sc.pads.length; F.hop = { from: F.pad, to, k: 0 }; } }, 650);
          } else api.play('plip');
          api.scare(p.x, sc.surf + U * 4, U * 8);
          return true;
        }
      }
      for (const b of sc.balls) {
        const by = sc.floor(b.x) - b.r * 0.85;
        if (Math.hypot(x - b.x, y - by) < b.r * 1.5) { b.vx += (x < b.x ? 1 : -1) * U * (9 + Math.random() * 5); api.play('moss'); return true; }
      }
      const A = sc.arch;
      if (x > A.x0 && x < A.x1 && y > A.top - U * 2 && y < A.top + U * 4) { api.play('knock'); api.procession('arch', 3); return true; }
      if (hitStrand(sc, x, y, U * 1.5)) { api.play('rustle'); return true; }
      return false;
    },
  };

  /* ---------------- Coral Reef: corals, an anemone, a giant clam, a chest ---------------- */
  /* Branching coral: the branches are gathered first, then drawn as a dark outline, the coral itself,
     a lit edge, and rows of polyps. */
  function branchCoral(c, x, y, len, ang, w, col, tip, r) {
    const segs = [];
    const grow = (x, y, len, ang, w, depth) => {
      const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len, cx = (x + x1) / 2 + (r() - 0.5) * len * 0.3, cy = (y + y1) / 2;
      segs.push([x, y, cx, cy, x1, y1, w, depth]);
      if (depth > 3 || len < w * 2) return;
      const n = r() < 0.7 ? 2 : 3;
      for (let i = 0; i < n; i++) grow(x1, y1, len * (0.62 + r() * 0.2), ang + (i - (n - 1) / 2) * (0.5 + r() * 0.3), w * 0.78, depth + 1);
    };
    grow(x, y, len, ang, w, 0);
    c.lineCap = 'round';
    const draw = (dw, dx, dy, style) => { for (const g of segs) { c.beginPath(); c.moveTo(g[0] + dx * g[6], g[1] + dy * g[6]); c.quadraticCurveTo(g[2] + dx * g[6], g[3] + dy * g[6], g[4] + dx * g[6], g[5] + dy * g[6]); c.strokeStyle = typeof style === 'function' ? style(g) : style; c.lineWidth = Math.max(0.6, g[6] * dw); c.stroke(); } };
    draw(1.3, 0, 0, mix(col, '#1a0820', 0.55));
    draw(1, 0, 0, g => mix(col, tip, g[7] / 6));
    draw(0.35, -0.22, -0.22, rgba('#ffffff', 0.22));
    for (const g of segs) {
      if (g[7] < 1) continue;
      for (let k = 0; k < 3; k++) { const u = 0.25 + k * 0.3, px = lerp(g[0], g[4], u) + (r() - 0.5) * g[6] * 0.6, py = lerp(g[1], g[5], u) + (r() - 0.5) * g[6] * 0.6; circle(c, px, py, g[6] * 0.16); c.fillStyle = rgba(tip, 0.75); c.fill(); }
      if (g[7] >= 3) { circle(c, g[4], g[5], g[6] * 0.62); c.fillStyle = tip; c.fill(); circle(c, g[4] - g[6] * 0.15, g[5] - g[6] * 0.15, g[6] * 0.22); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(); }
    }
  }
  function seaFan(c, x, y, R, col, r) {
    c.save(); c.globalAlpha = 0.85;
    const grow = (x0, y0, a, L, d) => {
      const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = Math.max(0.5, 2.2 - d * 0.35); c.strokeStyle = col; c.stroke();
      if (d < 6) { grow(x1, y1, a - 0.22 - r() * 0.16, L * 0.8, d + 1); grow(x1, y1, a + 0.22 + r() * 0.16, L * 0.8, d + 1); }
    };
    for (const a of [-0.5, -0.17, 0.17, 0.5]) grow(x, y, -Math.PI / 2 + a, R * 0.24, 1);
    c.restore();
  }
  ENVS.reef = {
    layout(sc) {
      interior(sc, { l: 1.8, r: 1.8, t: 1.9, b: 3, air: 0.07 });
      floorFn(sc, 0.85, 0.016, 31, [{ u: 0.1, w: 0.11, h: 0.045 }, { u: 0.62, w: 0.08, h: 0.045 }, { u: 0.88, w: 0.1, h: 0.025 }]);
      swimBox(sc);
      const U = sc.U, ax = X(sc, 0.62);
      sc.anem = { x: ax, y: sc.floor(ax) - sc.ih * 0.045, R: clamp(sc.ih * 0.13, U * 6, U * 14), shut: 0, n: 30 };
      const kx = X(sc, 0.4);
      sc.clam = { x: kx, y: sc.floor(kx) + U * 0.3, w: clamp(sc.iw * 0.12, U * 7, U * 15), open: 0.7, target: 0.7, snapT: 0, breath: 0 };
      const cx = X(sc, 0.8);
      sc.chest = { x: cx, y: sc.floor(cx) + U * 0.5, w: clamp(sc.iw * 0.1, U * 6.5, U * 12), lid: 0, open: 0 };
      sc.stars = [{ x: X(sc, 0.07), y: Y(sc, 0.34), r: U * 1.8, rot: 0.3, spin: 0 }, { x: X(sc, 0.94), y: Y(sc, 0.56), r: U * 1.5, rot: 1.2, spin: 0 }];
      const A = sc.anem;
      sc.pois.push(
        { kind: 'anemone', x: A.x, y: A.y - A.R * 0.45, z: 0.5, r: A.R * 0.5 },
        { kind: 'nibble', x: X(sc, 0.1), y: sc.floor(X(sc, 0.1)) - sc.ih * 0.18, z: 0.55 },
        { kind: 'nibble', x: X(sc, 0.27), y: sc.floor(X(sc, 0.27)) - U * 4, z: 0.5 },
        { kind: 'nibble', x: X(sc, 0.92), y: sc.floor(X(sc, 0.92)) - U * 7, z: 0.6 },
        { kind: 'hide', x: X(sc, 0.12), y: sc.floor(X(sc, 0.12)) - U * 3, z: 0.9 },
        { kind: 'hide', x: X(sc, 0.74), y: sc.floor(X(sc, 0.74)) - sc.ih * 0.14, z: 0.92 },
        { kind: 'gather', x: kx, y: sc.clam.y - U * 5, z: 0.45 },
        { kind: 'perch', x: X(sc, 0.5), y: Y(sc, 0.58), z: 0.8 },
      );
      sc.tint = { far: 'rgba(20,80,140,0.36)', near: 'rgba(30,100,160,0.06)' };
      sc.depthCol = '#2476a8';
      addMotes(sc, 40);
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(51);
      waterFill(c, sc, [[0, '#4cb8db'], [0.4, '#2180b5'], [1, '#0b3666']], '#467f9c');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.surf, sc.iw, sc.ih); c.clip();
      for (const [col, k, n] of [['rgba(25,90,150,0.55)', 0.42, 9], ['rgba(20,70,130,0.6)', 0.28, 11]]) {
        for (let i = 0; i < n; i++) {
          const x = sc.ix0 + (i + r()) / n * sc.iw, y = sc.floor(x), h = sc.ih * k * (0.4 + r() * 0.6);
          blobPath(c, x, y - h * 0.3, U * (4 + r() * 6), h * 0.55, 400 + i * 7, 0.35, 9); c.fillStyle = col; c.fill();
          c.strokeStyle = col; c.lineWidth = U * 0.8; c.lineCap = 'round';
          for (let b = 0; b < 3; b++) { c.beginPath(); c.moveTo(x, y - h * 0.5); c.lineTo(x + (r() - 0.5) * U * 9, y - h * (0.8 + r() * 0.4)); c.stroke(); }
        }
      }
      seaFan(c, X(sc, 0.5), sc.floor(X(sc, 0.5)) - U, sc.ih * 0.36, 'rgba(186,96,196,0.8)', r);
      // a table coral at the back
      const tx = X(sc, 0.74), ty = sc.floor(tx) - sc.ih * 0.2;
      c.fillStyle = '#7a6aa0'; c.fillRect(tx - U * 0.8, ty, U * 1.6, sc.floor(tx) - ty);
      ellipse(c, tx, ty, sc.iw * 0.08, U * 1.4); c.fillStyle = lg(c, 0, ty - U * 1.4, 0, ty + U * 1.4, [[0, '#d0b4f0'], [1, '#6a5a90']]); c.fill();
      c.restore();
      paintSand(c, sc, { seed: 28, top: '#e4d2a8', mid: '#c4ae82', bot: '#6e5c40', crest: 'rgba(255,250,225,0.4)', specks: ['rgba(255,255,255,0.55)', 'rgba(150,120,80,0.3)', 'rgba(240,170,160,0.45)', 'rgba(120,160,200,0.3)'], pebbles: 26, pebCols: ['#f4e8d8', '#e8c8b0', '#d8b8a8', '#c8d8e0', '#f0d0c0'] });
      for (let i = 0; i < 6; i++) {
        const x = sc.ix0 + r() * sc.iw, y = sc.floor(x) + U * (0.6 + r() * 2), s = U * (0.8 + r() * 0.6);
        c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.8);
        c.beginPath(); c.moveTo(0, s * 0.6); for (let k = 0; k <= 8; k++) { const a = Math.PI + k / 8 * Math.PI; c.lineTo(Math.cos(a) * s * 1.3, s * 0.6 + Math.sin(a) * s * 1.4); } c.closePath();
        c.fillStyle = ['#f6d6c2', '#f2c0b0', '#fbe6d0'][i % 3]; c.fill();
        c.strokeStyle = 'rgba(160,100,80,0.45)'; c.lineWidth = Math.max(0.6, U * 0.08);
        for (let k = 1; k < 8; k++) { const a = Math.PI + k / 8 * Math.PI; c.beginPath(); c.moveTo(0, s * 0.6); c.lineTo(Math.cos(a) * s * 1.2, s * 0.6 + Math.sin(a) * s * 1.3); c.stroke(); }
        c.restore();
      }
    },
    paintMid(c, sc) {
      const U = sc.U, r = rng(61);
      c.lineCap = 'round';
      const bx = X(sc, 0.1), by = sc.floor(bx);
      rock(c, bx, by - U, U * 7, U * 3.4, '#7a6a72', 5);
      for (const [dx, col, tip, L] of [[-4, '#e8785a', '#ffd0a0', 0.15], [0, '#f08aa8', '#ffe0ec', 0.2], [4, '#ef9a4a', '#ffe2a8', 0.14], [-1.5, '#c86ac8', '#f6c8ff', 0.11]]) branchCoral(c, bx + dx * U, by - U * 2.6, sc.ih * L, -Math.PI / 2 + dx * 0.05, U * 1.15, col, tip, r);
      const gx = X(sc, 0.27), gy = sc.floor(gx) - U * 0.6, gr = clamp(sc.iw * 0.05, U * 3.5, U * 7);
      ellipse(c, gx, gy + U * 0.2, gr * 1.1, U * 0.9); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
      c.beginPath(); c.ellipse(gx, gy, gr, gr * 0.78, 0, Math.PI, TAU); c.closePath();
      c.fillStyle = rg(c, gx - gr * 0.3, gy - gr * 0.6, 0, gx, gy, gr * 1.1, [[0, '#f0e098'], [0.55, '#b8a058'], [1, '#5a4a26']]); c.fill();
      c.save(); c.clip();
      // the maze of ridges and valleys, each valley shadowed and each ridge lit
      for (let i = 0; i < 9; i++) {
        c.beginPath(); for (let x = gx - gr; x <= gx + gr; x += U * 0.4) c.lineTo(x, gy - gr * 0.09 * (i + 0.5) * 1.15 + Math.sin(x * 0.55 + i * 2.3) * U * 0.4 + Math.sin(x * 1.3 + i) * U * 0.12);
        c.strokeStyle = 'rgba(80,60,24,0.6)'; c.lineWidth = Math.max(0.8, U * 0.2); c.stroke();
        c.translate(0, -U * 0.18); c.strokeStyle = 'rgba(255,248,200,0.25)'; c.lineWidth = Math.max(0.6, U * 0.1); c.stroke(); c.translate(0, U * 0.18);
      }
      c.fillStyle = lg(c, 0, gy - gr * 0.78, 0, gy, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(40,20,0,0.35)']]); c.fillRect(gx - gr, gy - gr, gr * 2, gr);
      c.restore();
      const A = sc.anem;
      rock(c, A.x, A.y + U * 1.5, A.R * 0.75, U * 2.4, '#6d5e74', 8, { moss: '#8a5a7a' });
      const tx = X(sc, 0.92), tyy = sc.floor(tx);
      for (let i = 0; i < 6; i++) {
        const x = tx + (i - 2.5) * U * 1.4, h = U * (4 + r() * 6.5), w = U * (0.9 + r() * 0.5);
        c.fillStyle = lg(c, x - w / 2, 0, x + w / 2, 0, [[0, '#4a2066'], [0.35, '#c07ee0'], [0.6, '#9a58c0'], [1, '#3a1458']]); c.fillRect(x - w / 2, tyy - h, w, h);
        for (let k = 1; k < 4; k++) { c.fillStyle = 'rgba(40,10,60,0.25)'; c.fillRect(x - w / 2, tyy - h * k / 4, w, Math.max(1, U * 0.12)); }
        ellipse(c, x, tyy - h, w * 0.5, w * 0.22); c.fillStyle = '#e0b0f8'; c.fill();
        ellipse(c, x, tyy - h + w * 0.03, w * 0.36, w * 0.15); c.fillStyle = '#1e0830'; c.fill();
      }
    },
    paintFg(c, sc) {
      glass(c, sc, { sheen: 0.07 });
      const ring = frameRing(c, sc);
      c.fillStyle = lg(c, 0, 0, 0, sc.H, [[0, '#fae6a8'], [0.12, '#e2b864'], [0.5, '#b88a3c'], [0.88, '#d6a448'], [1, '#8a6024']]); c.fill(ring, 'evenodd');
      c.save(); c.clip(ring, 'evenodd');
      c.fillStyle = lg(c, 0, 0, sc.W, 0, [[0, 'rgba(255,250,220,0.18)'], [0.5, 'rgba(255,250,220,0)'], [1, 'rgba(255,250,220,0.12)']]); c.fillRect(0, 0, sc.W, sc.H);
      c.restore();
      const inset = sc.U * 0.65;
      c.strokeStyle = 'rgba(110,70,20,0.55)'; c.lineWidth = 1; c.strokeRect(inset, inset, sc.W - inset * 2, sc.H - inset * 2);
      c.strokeStyle = 'rgba(255,245,210,0.4)'; c.strokeRect(inset + 1, inset + 1, sc.W - inset * 2, sc.H - inset * 2);
      rivets(c, sc, '#c8943a', sc.U * 7);
      frameBevel(c, sc, 'rgba(255,250,225,0.5)', 'rgba(70,44,10,0.7)');
    },
    back(c, sc, t) {
      shafts(c, sc, t, { n: 6, col: '#e6fbff', alpha: 0.085, w: 3.4, seed: 4 });
      drawCaustics(c, sc, t, sc.sandPath, 0.17);
      drawMotes(c, sc, t);
      if (!sc._wall) { sc._wall = new Path2D(); sc._wall.rect(sc.ix0, sc.surf, sc.iw, sc.iy1 - sc.surf); }
      drawCaustics(c, sc, t * 0.8, sc._wall, 0.04, 1.6, 0.8);
    },
    mid(c, sc, t) {
      const U = sc.U, A = sc.anem;
      // the anemone: a crown of tentacles that sway, and pull in when touched
      const open = 1 - A.shut;
      for (let i = 0; i < A.n; i++) {
        const k = i / (A.n - 1), base = -Math.PI * (0.92 - k * 0.84), L = A.R * (0.55 + 0.45 * Math.sin(k * Math.PI)) * (0.35 + 0.65 * open);
        const P = [[A.x + Math.cos(base) * A.R * 0.25, A.y + Math.sin(base) * A.R * 0.12]];
        let a = base;
        for (let s = 1; s <= 5; s++) { a += Math.sin(t * 1.4 + i * 0.7 - s * 0.6) * 0.16; const p = P[s - 1]; P.push([p[0] + Math.cos(a) * L / 5, p[1] + Math.sin(a) * L / 5]); }
        const g = lg(c, P[0][0], P[0][1], P[5][0], P[5][1], [[0, '#7a3a8a'], [0.6, '#d070b8'], [1, '#ffd0f2']]);
        c.beginPath(); smooth(c, P); c.strokeStyle = 'rgba(60,10,60,0.35)'; c.lineWidth = U * 0.95; c.lineCap = 'round'; c.stroke();
        c.strokeStyle = g; c.lineWidth = U * 0.72; c.stroke();
        c.strokeStyle = 'rgba(255,240,255,0.28)'; c.lineWidth = U * 0.22; c.stroke();
        circle(c, P[5][0], P[5][1], U * 0.46); c.fillStyle = rg(c, P[5][0] - U * 0.12, P[5][1] - U * 0.12, 0, P[5][0], P[5][1], U * 0.5, [[0, '#ffffff'], [1, '#ffaee6']]); c.fill();
      }
      ellipse(c, A.x, A.y, A.R * 0.34, U * 1.3); c.fillStyle = rg(c, A.x, A.y - U * 0.4, 0, A.x, A.y, A.R * 0.34, [[0, '#2a0830'], [0.6, '#7a3a8a'], [1, '#c070c0']]); c.fill();
      // the giant clam
      const C = sc.clam, w = C.w, open2 = C.open + Math.sin(t * 0.7) * 0.04 * (C.snapT <= 0 ? 1 : 0);
      const scallop = (dir, lift) => {
        c.beginPath(); c.moveTo(C.x - w / 2, C.y);
        for (let i = 0; i <= 10; i++) { const k = i / 10, x = C.x - w / 2 + k * w, y = C.y + dir * (Math.sin(k * Math.PI) * w * 0.32 + lift) + ((i % 2) ? dir * w * 0.04 : 0); c.lineTo(x, y); }
        c.lineTo(C.x + w / 2, C.y); c.closePath();
      };
      ellipse(c, C.x, C.y + U * 0.6, w * 0.6, U * 1.2); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fill();
      scallop(1, 0); c.fillStyle = lg(c, 0, C.y, 0, C.y + w * 0.36, [[0, '#d8d0c0'], [1, '#8a8070']]); c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(90,80,60,0.4)'; c.lineWidth = Math.max(0.8, U * 0.14);
      for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(C.x, C.y + w * 0.36); c.lineTo(C.x - w / 2 + i * w / 6, C.y); c.stroke(); }
      c.restore();
      if (open2 > 0.08) {
        const gap = open2 * w * 0.22;
        ellipse(c, C.x, C.y - gap * 0.4, w * 0.44, gap * 0.75); c.fillStyle = lg(c, C.x - w / 2, 0, C.x + w / 2, 0, [[0, '#1aa0a8'], [0.3, '#3ad0d0'], [0.5, '#4a6ae0'], [0.75, '#2ab0c0'], [1, '#147888']]); c.fill();
        for (let i = 0; i < 9; i++) { circle(c, C.x - w * 0.38 + i * w * 0.095, C.y - gap * 0.4 + Math.sin(i * 2) * gap * 0.3, U * 0.22); c.fillStyle = 'rgba(200,255,250,0.55)'; c.fill(); }
        if (C.pearl) { const px = C.x, py = C.y - gap * 0.35; circle(c, px, py, U * 3); c.fillStyle = rg(c, px, py, 0, px, py, U * 3, [[0, 'rgba(255,250,235,0.5)'], [1, 'rgba(255,250,235,0)']]); c.fill(); circle(c, px, py, U * 0.9); c.fillStyle = rg(c, px - U * 0.3, py - U * 0.3, 0, px, py, U, [[0, '#ffffff'], [0.6, '#f4ece0'], [1, '#c8bca8']]); c.fill(); }
        c.save(); c.translate(0, -gap); scallop(-1, 0); c.restore();
      } else { c.save(); c.translate(0, -U * 0.2); scallop(-1, 0); c.restore(); }
      c.fillStyle = lg(c, 0, C.y - w * 0.4 - open2 * w * 0.22, 0, C.y, [[0, '#ece6da'], [1, '#a89e8a']]); c.fill();
      c.strokeStyle = 'rgba(110,100,80,0.5)'; c.lineWidth = Math.max(0.8, U * 0.12); c.stroke();
      { const top = C.y - (open2 > 0.08 ? open2 * w * 0.22 : U * 0.2); c.save(); c.clip(); c.strokeStyle = 'rgba(110,100,80,0.35)';
        for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(C.x, top - w * 0.36); c.lineTo(C.x - w / 2 + i * w / 6, top); c.stroke(); } c.restore(); }
      this.chest(c, sc, sc.chest, t, ['#7a4a26', '#4a2a12', '#d8a848']);
      drawBubbles(c, sc);
    },
    chest(c, sc, K, t, [wood, dark, band]) {
      const U = sc.U, w = K.w, h = w * 0.5, x = K.x - w / 2, y = K.y - h;
      ellipse(c, K.x, K.y, w * 0.62, U * 1.2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
      c.fillStyle = lg(c, 0, y, 0, K.y, [[0, mix(wood, '#ffffff', 0.08)], [1, dark]]); c.fillRect(x, y, w, h);
      c.lineWidth = 1;
      for (let i = 1; i < 4; i++) { c.strokeStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.moveTo(x, y + h * i / 4); c.lineTo(x + w, y + h * i / 4); c.stroke(); c.strokeStyle = 'rgba(255,220,170,0.1)'; c.beginPath(); c.moveTo(x, y + h * i / 4 + 1); c.lineTo(x + w, y + h * i / 4 + 1); c.stroke(); }
      c.strokeStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 9; i++) { const gy = y + h * (0.06 + i * 0.105); c.beginPath(); c.moveTo(x + w * 0.2, gy); c.bezierCurveTo(x + w * 0.4, gy - U * 0.2, x + w * 0.6, gy + U * 0.2, x + w * 0.8, gy); c.stroke(); }
      for (const bx of [x + w * 0.12, x + w * 0.81]) {
        c.fillStyle = lg(c, bx, 0, bx + w * 0.07, 0, [[0, mix(band, '#000000', 0.3)], [0.5, mix(band, '#ffffff', 0.25)], [1, mix(band, '#000000', 0.35)]]); c.fillRect(bx, y, w * 0.07, h);
        for (let k = 0; k < 3; k++) { circle(c, bx + w * 0.035, y + h * (0.2 + k * 0.3), Math.max(0.8, U * 0.17)); c.fillStyle = mix(band, '#ffffff', 0.45); c.fill(); }
      }
      if (K.lid > 0.05) {
        c.save(); c.globalCompositeOperation = 'lighter';
        ellipse(c, K.x, y, w * 0.45, h * 0.5 * K.lid); c.fillStyle = rg(c, K.x, y, 0, K.x, y, w * 0.5, [[0, `rgba(255,220,120,${0.55 * K.lid})`], [1, 'rgba(255,200,80,0)']]); c.fill();
        c.restore();
        for (let i = 0; i < 6; i++) { circle(c, x + w * (0.25 + i * 0.1), y - U * 0.3 + Math.sin(i * 2.3) * U * 0.3, U * 0.6); c.fillStyle = i % 2 ? '#f6d468' : '#e8b840'; c.fill(); }
      }
      c.save(); c.translate(x, y); c.rotate(-K.lid * 1.1);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h * 0.25); c.bezierCurveTo(0, -h * 0.75, w, -h * 0.75, w, -h * 0.25); c.lineTo(w, 0); c.closePath();
      c.fillStyle = lg(c, 0, -h * 0.65, 0, 0, [[0, mix(wood, '#ffffff', 0.12)], [1, dark]]); c.fill();
      c.fillStyle = band; c.fillRect(w * 0.12, -h * 0.6, w * 0.07, h * 0.6); c.fillRect(w * 0.81, -h * 0.6, w * 0.07, h * 0.6);
      c.restore();
      c.fillStyle = lg(c, 0, y - h * 0.06, 0, y + h * 0.16, [[0, mix(band, '#ffffff', 0.3)], [1, mix(band, '#000000', 0.3)]]); c.fillRect(K.x - w * 0.07, y - h * 0.06, w * 0.14, h * 0.24);
      circle(c, K.x, y + h * 0.03, U * 0.24); c.fillStyle = '#1a1004'; c.fill();
      c.fillStyle = '#1a1004'; c.fillRect(K.x - U * 0.08, y + h * 0.03, U * 0.16, U * 0.5);
    },
    front(c, sc, t) {
      const U = sc.U;
      for (const s of sc.stars) {
        c.save(); c.translate(s.x, s.y); c.rotate(s.rot + Math.sin(s.spin * 12) * 0.25 * Math.min(1, s.spin));
        c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s.r * 0.42 : s.r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        c.closePath(); c.fillStyle = rg(c, 0, 0, 0, 0, 0, s.r, [[0, '#ffb070'], [1, '#e0582e']]); c.fill();
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; for (let k = 1; k <= 2; k++) { circle(c, Math.cos(a) * s.r * 0.3 * k, Math.sin(a) * s.r * 0.3 * k, U * 0.13); c.fillStyle = '#ffe0b0'; c.fill(); } }
        c.restore();
      }
      surface(c, sc, t, sc.ix0, sc.ix1);
      void U;
    },
    step(sc, dt, t, api) {
      const A = sc.anem, C = sc.clam, K = sc.chest;
      A.shut = Math.max(0, A.shut - dt * 0.35);
      if (C.snapT > 0) { C.snapT -= dt; C.open = Math.max(0, C.open - dt * 6); if (C.snapT <= 0) C.target = 0.7; }
      else C.open += (C.target - C.open) * Math.min(1, dt * 0.8);
      C.pearl = api.ready('clam');
      if (K.open > 0) { K.open -= dt; K.lid = Math.min(1, K.lid + dt * 2.2); } else K.lid = Math.max(0, K.lid - dt * 0.9);
      for (const s of sc.stars) s.spin = Math.max(0, s.spin - dt);
    },
    tap(sc, x, y, api) {
      const U = sc.U, A = sc.anem, C = sc.clam, K = sc.chest;
      for (const s of sc.stars) if (Math.hypot(x - s.x, y - s.y) < s.r * 1.3) { s.spin = 1; s.rot += 0.4; api.play('star'); return true; }
      if (Math.abs(x - C.x) < C.w * 0.55 && y > C.y - C.w * 0.45 && y < C.y + U * 1.5) {
        if (C.pearl && C.open > 0.4) {
          api.use('clam', 3 * 3600e3); C.pearl = false;
          api.pearl(C.x, C.y - C.w * 0.12, 10 + Math.floor(Math.random() * 9), 'epic');
          api.play('clamPearl');
        } else { C.snapT = 3.5; api.play('clam'); api.scare(C.x, C.y, C.w * 1.4); }
        return true;
      }
      if (Math.abs(x - K.x) < K.w * 0.6 && y > K.y - K.w * 0.65 && y < K.y + U) {
        if (K.open <= 0) {
          K.open = 4.5; api.play('chest');
          for (let i = 0; i < 26; i++) bubble(sc, K.x + (Math.random() - 0.5) * K.w * 0.8, K.y - K.w * 0.5, U * (0.2 + Math.random() * 0.5), { vy: U * (5 + Math.random() * 7) });
          if (api.ready('chest')) { api.use('chest', 6 * 3600e3); for (let i = 0; i < 3; i++) setTimeout(() => api.pearl(K.x + (i - 1) * U * 2, K.y - K.w * 0.45, 4 + Math.floor(Math.random() * 6), 'rare'), 300 + i * 260); }
          api.attract(K.x, K.y - U * 6, 4, 'curious');
        }
        return true;
      }
      if (Math.hypot(x - A.x, y - (A.y - A.R * 0.4)) < A.R * 0.9) { A.shut = 1; api.play('anemone'); api.event('anemone', A.x, A.y - A.R * 0.3); return true; }
      return false;
    },
  };

  /* ---------------- Shipwreck Cove: a sunken ship in a kelp forest ---------------- */
  ENVS.wreck = {
    layout(sc) {
      interior(sc, { l: 2, r: 2, t: 2, b: 3.2, air: 0.06 });
      floorFn(sc, 0.86, 0.02, 41, [{ u: 0.74, w: 0.22, h: 0.035 }, { u: 0.08, w: 0.07, h: 0.02 }]);
      swimBox(sc);
      const U = sc.U, r = rng(42);
      const L = sc.iw * 0.74, h = clamp(sc.ih * 0.3, U * 10, U * 26), ang = -0.3;
      const sx = X(sc, 0.43), sy = sc.floor(sx) + h * 0.12;
      const to = (u, v) => [sx + Math.cos(ang) * u * L - Math.sin(ang) * v * h, sy + Math.sin(ang) * u * L + Math.cos(ang) * v * h];
      sc.ship = { sx, sy, L, h, ang, to };
      sc.ports = [[0.42, -0.58], [0.56, -0.6], [0.7, -0.6]].map(([u, v]) => { const [x, y] = to(u, v); return { x, y, r: h * 0.09, glow: 0 }; });
      const [mx, my] = to(0.3, -1.0);
      const ma = -Math.PI / 2 - 0.38, ml = sc.ih * 0.5;
      sc.mast = { x: mx, y: my, a: ma, len: ml };
      const yk = 0.62, yx = mx + Math.cos(ma) * ml * yk, yy = my + Math.sin(ma) * ml * yk;
      sc.bell = { x: yx - U * 7, y: yy + U * 1.5, swing: 0, v: 0 };
      sc.yard = { x0: yx - U * 9, y0: yy - U * 1.6, x1: yx + U * 7, y1: yy + U * 1.4 };
      const hx = X(sc, 0.3);
      sc.helmet = { x: hx, y: sc.floor(hx) - U * 2.4, r: clamp(sc.ih * 0.075, U * 4, U * 8), burp: 4 };
      const cx = X(sc, 0.17);
      sc.chest = { x: cx, y: sc.floor(cx) + U * 1.2, w: clamp(sc.iw * 0.09, U * 6, U * 11), lid: 0, open: 0 };
      sc.anchor = { x: X(sc, 0.06), y: sc.floor(X(sc, 0.06)) };
      const kelp = (u0, u1, n, h0, h1, layer, dark) => { for (let i = 0; i < n; i++) { const x = X(sc, u0 + r() * (u1 - u0)); sc.strands.push(strand({ kind: 'kelp', x, y: sc.floor(x) + U * 0.5, len: sc.ih * (h0 + r() * (h1 - h0)), w: U * (1.5 + r() * 0.6), n: 10, col: mix('#b0a648', '#0a2018', dark), col2: mix('#6e6a2a', '#0a2018', dark), layer, sway: 0.18 + r() * 0.1, spd: 0.4 + r() * 0.25, lean: (r() - 0.5) * 0.15 })); } };
      kelp(0.0, 0.38, 7, 0.62, 0.9, 'back', 0.1);
      kelp(0.55, 0.98, 6, 0.75, 0.92, 'back', 0.18);
      kelp(0.0, 0.03, 2, 0.8, 0.95, 'front', 0.45);
      kelp(0.97, 1.0, 1, 0.7, 0.9, 'front', 0.45);
      const [bx, by] = to(0.25, -0.35);
      sc.breach = { x: bx, y: by, r: h * 0.2 };
      const H = sc.helmet;
      sc.pois.push(
        { kind: 'hide', x: bx, y: by, z: 0.95, face: -1 },
        { kind: 'hide', x: X(sc, 0.08), y: Y(sc, 0.55), z: 0.88 },
        { kind: 'ride', x: H.x + H.r * 0.2, y: H.y - H.r * 1.2, z: 0.5 },
        ...sc.ports.map(p => ({ kind: 'gather', x: p.x - U * 2, y: p.y + U * 0.5, z: 0.35, port: p })),
        { kind: 'perch', x: sc.yard.x0 + U * 2, y: sc.yard.y0 + U * 3, z: 0.6 },
        { kind: 'perch', x: X(sc, 0.2), y: Y(sc, 0.5), z: 0.8 },
        { kind: 'nibble', x: to(0.5, -1.02)[0], y: to(0.5, -1.02)[1] - U, z: 0.5 },
      );
      sc.tint = { far: 'rgba(6,40,66,0.46)', near: 'rgba(10,50,80,0.1)' };
      sc.depthCol = '#14506a';
      sc.snow = Array.from({ length: 70 }, () => ({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + Math.random() * sc.ih, s: 0.3 + Math.random() * 0.8, ph: Math.random() * TAU }));
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(71);
      waterFill(c, sc, [[0, '#3592ad'], [0.32, '#155878'], [1, '#04172a']], '#2c5c74');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.surf, sc.iw, sc.ih); c.clip();
      for (let i = 0; i < 7; i++) { const x = sc.ix0 + r() * sc.iw, y = sc.floor(x); blobPath(c, x, y - sc.ih * 0.1, U * (5 + r() * 8), sc.ih * (0.12 + r() * 0.22), 500 + i, 0.3, 8); c.fillStyle = 'rgba(8,40,62,0.6)'; c.fill(); }
      c.restore();
      // the anchor, half sunk, and its chain
      const A = sc.anchor, s = clamp(sc.ih * 0.012, U * 0.55, U * 1.1);
      c.save(); c.translate(A.x, A.y + s * 3); c.rotate(0.3);
      c.strokeStyle = '#5c6264'; c.lineCap = 'round';
      c.lineWidth = s * 2.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * 16); c.stroke();
      c.lineWidth = s * 1.6; c.beginPath(); c.moveTo(-s * 5, -s * 13); c.lineTo(s * 5, -s * 13); c.stroke();
      c.beginPath(); c.arc(0, -s * 4, s * 7, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
      c.lineWidth = s * 1.2; circle(c, 0, -s * 18, s * 2); c.stroke();
      c.strokeStyle = 'rgba(160,140,110,0.35)'; c.lineWidth = s * 0.5; c.beginPath(); c.moveTo(-s * 0.5, -s * 2); c.lineTo(-s * 0.5, -s * 15); c.stroke();
      c.restore();
      c.strokeStyle = '#4a5052'; c.lineWidth = Math.max(1, s * 0.7);
      const ax = A.x - Math.sin(0.3) * s * 18 + s * 3, ay = A.y + s * 3 - Math.cos(0.3) * s * 18;
      for (let i = 0; i < 16; i++) { const k = i / 16, x = lerp(ax, sc.ix0 - U, k), y = lerp(ay, sc.iy0 + sc.ih * 0.25, k) + Math.sin(k * Math.PI) * sc.ih * 0.1; ellipse(c, x, y, s * 1.2, s * 0.7, i % 2 ? 0.9 : -0.4); c.stroke(); }
      this.sand(c, sc);
      for (let i = 0; i < 5; i++) { const x = sc.ix0 + r() * sc.iw * 0.4; rock(c, x, sc.floor(x) - U * 0.5, U * (2 + r() * 2.5), U * (1.2 + r()), '#3e3c38', 80 + i); }
    },
    paintMid(c, sc) {
      const U = sc.U, S = sc.ship, { to, h } = S;
      // the broken mast, the yard and a rag of sail
      const M = sc.mast;
      const mt = [M.x + Math.cos(M.a) * M.len, M.y + Math.sin(M.a) * M.len];
      c.lineCap = 'butt';
      c.strokeStyle = lg(c, M.x - U, 0, M.x + U, 0, [[0, '#3a2a1a'], [0.5, '#6a5038'], [1, '#2a1c10']]); c.lineWidth = U * 1.8;
      c.beginPath(); c.moveTo(M.x, M.y); c.lineTo(mt[0], mt[1]); c.stroke();
      c.fillStyle = '#3a2a1a'; c.beginPath(); c.moveTo(mt[0] - U, mt[1] + U * 0.5); c.lineTo(mt[0] + U * 0.3, mt[1] - U * 2); c.lineTo(mt[0] + U * 1.1, mt[1] + U * 0.6); c.closePath(); c.fill();
      const Y2 = sc.yard;
      c.strokeStyle = '#4a3624'; c.lineWidth = U * 0.9; c.beginPath(); c.moveTo(Y2.x0, Y2.y0); c.lineTo(Y2.x1, Y2.y1); c.stroke();
      c.beginPath(); c.moveTo(Y2.x0 + U * 3, Y2.y0 + U * 0.6); c.quadraticCurveTo(Y2.x0 + U * 6, Y2.y0 + U * 9, Y2.x0 + U * 2, Y2.y0 + U * 14); c.lineTo(Y2.x0 + U * 9, Y2.y0 + U * 10); c.lineTo(Y2.x0 + U * 11, Y2.y0 + U * 1.6); c.closePath();
      c.fillStyle = 'rgba(200,190,160,0.22)'; c.fill();
      c.strokeStyle = 'rgba(40,30,20,0.6)'; c.lineWidth = Math.max(0.7, U * 0.12);
      c.beginPath(); c.moveTo(mt[0], mt[1] + U * 2); c.quadraticCurveTo(lerp(mt[0], to(0.9, -1)[0], 0.5), lerp(mt[1], to(0.9, -1)[1], 0.5) + U * 6, to(0.9, -1)[0], to(0.9, -1)[1]); c.stroke();
      // the hull
      const hull = new Path2D(), P = [];
      for (let i = 0; i <= 16; i++) { const k = i / 16; P.push(to(k, -1 + 0.04 * Math.sin(k * Math.PI))); }
      P.push(to(1.08, -0.85));
      for (let i = 16; i >= 0; i--) { const k = i / 16; P.push(to(k * (1.02 - 0.06 * (1 - k)), -0.12 + 0.35 * Math.sin(k * Math.PI) * (1 - k * 0.3) + (k > 0.85 ? (k - 0.85) * -4 : 0))); }
      hull.moveTo(P[0][0], P[0][1]); for (const p of P) hull.lineTo(p[0], p[1]); hull.closePath();
      c.fillStyle = lg(c, 0, S.sy - h * 1.4, 0, S.sy + h * 0.4, [[0, '#6a4a30'], [0.4, '#4a3220'], [1, '#1e140a']]); c.fill(hull);
      c.save(); c.clip(hull);
      c.strokeStyle = 'rgba(20,10,4,0.55)'; c.lineWidth = Math.max(1, U * 0.2);
      for (let i = 1; i < 9; i++) { c.beginPath(); for (let k = 0; k <= 1.05; k += 0.05) { const p = to(k, -1 + i * 0.13 + Math.sin(k * Math.PI) * 0.1 * (i / 9)); if (k === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke(); }
      c.strokeStyle = 'rgba(255,220,170,0.08)';
      for (let i = 1; i < 9; i++) { c.beginPath(); for (let k = 0; k <= 1.05; k += 0.05) { const p = to(k, -1 + i * 0.13 + 0.012 + Math.sin(k * Math.PI) * 0.1 * (i / 9)); if (k === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke(); }
      const rr = rng(77);
      // weathering: sea-bleached patches, a green tinge of old copper toward the keel
      for (let i = 0; i < 14; i++) { const p = to(rr(), -0.3 - rr() * 0.65); ellipse(c, p[0], p[1], U * (2 + rr() * 4), U * (0.8 + rr() * 1.2), S.ang); c.fillStyle = `rgba(200,180,150,${0.05 + rr() * 0.06})`; c.fill(); }
      c.fillStyle = lg(c, 0, S.sy - h * 0.35, 0, S.sy + h * 0.3, [[0, 'rgba(60,140,110,0)'], [1, 'rgba(60,140,110,0.3)']]); c.fill(hull);
      // rust bleeding down from each porthole
      for (const p of sc.ports) { const g = lg(c, 0, p.y, 0, p.y + h * 0.55, [[0, 'rgba(160,80,30,0.45)'], [1, 'rgba(160,80,30,0)']]); c.fillStyle = g; c.beginPath(); c.moveTo(p.x - p.r * 0.7, p.y); c.lineTo(p.x + p.r * 0.7, p.y); c.lineTo(p.x + p.r * 0.3, p.y + h * 0.55); c.lineTo(p.x - p.r * 0.4, p.y + h * 0.5); c.closePath(); c.fill(); }
      // barnacles in clusters, each a tiny lit cone
      for (let i = 0; i < 9; i++) {
        const q = to(rr(), -0.15 - rr() * 0.5);
        for (let k = 0; k < 7; k++) { const bx = q[0] + (rr() - 0.5) * U * 3, by = q[1] + (rr() - 0.5) * U * 2, br = U * (0.25 + rr() * 0.3); circle(c, bx, by, br); c.fillStyle = rg(c, bx - br * 0.3, by - br * 0.3, 0, bx, by, br, [[0, '#e8e0cc'], [1, '#8a8270']]); c.fill(); circle(c, bx, by, br * 0.35); c.fillStyle = '#3a342a'; c.fill(); }
      }
      c.restore();
      // weed trailing from the rail
      for (let i = 0; i < 26; i++) { const k = rr() * 0.95, q = to(k, -1.12), L = U * (1 + rr() * 2.6); c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(q[0] + U * (rr() - 0.5), q[1] - L * 0.6, q[0] + U * (rr() - 0.3) * 1.5, q[1] - L); c.strokeStyle = rr() < 0.5 ? 'rgba(90,140,70,0.8)' : 'rgba(60,110,50,0.8)'; c.lineWidth = Math.max(0.7, U * 0.22); c.stroke(); }
      c.strokeStyle = 'rgba(255,220,160,0.2)'; c.lineWidth = Math.max(1, U * 0.3); c.beginPath(); for (let i = 0; i <= 16; i++) { const p = P[i]; if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.stroke();
      // the hole in its side
      const B = sc.breach;
      c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, k = 0.7 + (i % 2) * 0.35; c.lineTo(B.x + Math.cos(a) * B.r * k * 1.3, B.y + Math.sin(a) * B.r * k); } c.closePath();
      c.fillStyle = '#05080a'; c.fill(); c.strokeStyle = '#2a1a0e'; c.lineWidth = U * 0.4; c.stroke();
      for (const p of sc.ports) {
        circle(c, p.x, p.y, p.r * 1.35); c.fillStyle = lg(c, 0, p.y - p.r, 0, p.y + p.r, [[0, '#d8a85a'], [1, '#6a4a1a']]); c.fill();
        circle(c, p.x, p.y, p.r); c.fillStyle = '#0a1418'; c.fill();
      }
      // the rail along the deck, and the stern with its cabin windows
      c.strokeStyle = '#3a2614'; c.lineWidth = Math.max(1, U * 0.35);
      c.beginPath(); for (let i = 0; i <= 20; i++) { const p = to(i / 20 * 0.98, -1.16); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.stroke();
      c.lineWidth = Math.max(1, U * 0.25);
      for (let i = 0; i <= 14; i++) { const a = to(i / 14 * 0.98, -1.0), b = to(i / 14 * 0.98, -1.16); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
      const st = [to(0, -1), to(0.07, -1), to(0.06, -0.1), to(0, -0.12)];
      c.beginPath(); c.moveTo(st[0][0], st[0][1]); for (const p of st) c.lineTo(p[0], p[1]); c.closePath(); c.fillStyle = 'rgba(30,18,8,0.55)'; c.fill();
      for (const v of [-0.82, -0.6]) { const p = to(0.035, v); c.fillStyle = '#0c1214'; c.fillRect(p[0] - U * 0.7, p[1] - U * 0.6, U * 1.4, U * 1.2); c.strokeStyle = '#b08a4a'; c.lineWidth = Math.max(1, U * 0.15); c.strokeRect(p[0] - U * 0.7, p[1] - U * 0.6, U * 1.4, U * 1.2); }
      // the sand it has sunk into, painted again over its keel
      c.save(); c.clip(hull);
      ENVS.wreck.sand(c, sc);
      c.restore();
      c.save(); c.clip(hull); c.beginPath(); for (let x = S.sx - h * 0.4; x <= sc.ix1; x += 6) c.lineTo(x, sc.floor(x) - U * 0.4); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = U * 1.2; c.stroke(); c.restore();
      // the diver's helmet
      const H = sc.helmet, R = H.r;
      ellipse(c, H.x, H.y + R * 0.95, R * 1.3, R * 0.3); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill();
      c.fillStyle = lg(c, 0, H.y + R * 0.5, 0, H.y + R, [[0, '#b0883a'], [1, '#5a4218']]); c.fillRect(H.x - R * 1.1, H.y + R * 0.55, R * 2.2, R * 0.45);
      circle(c, H.x, H.y, R); c.fillStyle = rg(c, H.x - R * 0.4, H.y - R * 0.45, 0, H.x, H.y, R * 1.05, [[0, '#fff0b8'], [0.25, '#e0b25a'], [0.6, '#9a6c26'], [1, '#3a2808']]); c.fill();
      c.save(); circle(c, H.x, H.y, R); c.clip();
      // polished brass: a band of reflected light and a darker band beneath it, then verdigris
      ellipse(c, H.x - R * 0.1, H.y + R * 0.15, R * 1.1, R * 0.22, -0.2); c.fillStyle = 'rgba(40,24,4,0.35)'; c.fill();
      ellipse(c, H.x - R * 0.45, H.y - R * 0.35, R * 0.35, R * 0.14, -0.7); c.fillStyle = 'rgba(255,255,235,0.55)'; c.fill();
      for (let i = 0; i < 10; i++) { circle(c, H.x + (rr() - 0.5) * R * 1.7, H.y + (rr() - 0.1) * R, R * (0.08 + rr() * 0.16)); c.fillStyle = `rgba(70,160,130,${0.35 + rr() * 0.25})`; c.fill(); }
      c.restore();
      circle(c, H.x, H.y, R); c.strokeStyle = 'rgba(40,24,4,0.6)'; c.lineWidth = Math.max(1, R * 0.04); c.stroke();
      circle(c, H.x + R * 0.15, H.y + R * 0.05, R * 0.55); c.fillStyle = '#8a6a2a'; c.fill();
      circle(c, H.x + R * 0.15, H.y + R * 0.05, R * 0.44); c.fillStyle = rg(c, H.x, H.y - R * 0.2, 0, H.x + R * 0.15, H.y, R * 0.5, [[0, '#2a4a58'], [1, '#081418']]); c.fill();
      c.strokeStyle = '#8a6a2a'; c.lineWidth = Math.max(1, R * 0.06); c.beginPath(); c.moveTo(H.x - R * 0.29, H.y + R * 0.05); c.lineTo(H.x + R * 0.59, H.y + R * 0.05); c.moveTo(H.x + R * 0.15, H.y - R * 0.39); c.lineTo(H.x + R * 0.15, H.y + R * 0.49); c.stroke();
      c.beginPath(); c.ellipse(H.x + R * 0.05, H.y - R * 0.1, R * 0.25, R * 0.1, -0.6, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fill();
      for (let i = 0; i < 6; i++) { circle(c, H.x - R * 0.9 + i * R * 0.36, H.y + R * 0.75, R * 0.07); c.fillStyle = '#f0d890'; c.fill(); }
      c.fillStyle = '#9a7a32'; c.fillRect(H.x - R * 0.12, H.y - R * 1.2, R * 0.24, R * 0.3);
    },
    sand(c, sc) { paintSand(c, sc, { seed: 38, top: '#8c7b5a', mid: '#5e5038', bot: '#1f1910', crest: 'rgba(255,240,200,0.16)', specks: ['rgba(255,240,210,0.25)', 'rgba(0,0,0,0.3)', 'rgba(110,90,60,0.5)'], pebbles: 30, pebCols: ['#5a5448', '#46403a', '#6a6250', '#3a3630'] }); },
    paintFg(c, sc) {
      glass(c, sc, { sheen: 0.05 });
      const ring = frameRing(c, sc);
      c.fillStyle = lg(c, 0, 0, 0, sc.H, [[0, '#7a4830'], [0.5, '#5a321e'], [1, '#2e180c']]); c.fill(ring, 'evenodd');
      c.save(); c.clip(ring, 'evenodd');
      c.strokeStyle = 'rgba(20,8,2,0.5)'; c.lineWidth = 1;
      for (let y = sc.U * 1.2; y < sc.H; y += sc.U * 1.4) { c.beginPath(); c.moveTo(0, y); c.lineTo(sc.W, y); c.stroke(); }
      c.restore();
      grain(c, sc, ring, ['rgba(30,12,4,0.25)', 'rgba(255,210,160,0.08)'], 9);
      const U = sc.U, P = U * 4.5;
      for (const [x, y] of [[0, 0], [sc.W - P, 0], [0, sc.H - P], [sc.W - P, sc.H - P]]) {
        c.fillStyle = lg(c, x, y, x + P, y + P, [[0, '#4a4440'], [1, '#1e1a18']]); c.fillRect(x, y, P, P);
        for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { circle(c, x + P * dx, y + P * dy, U * 0.3); c.fillStyle = '#7a726a'; c.fill(); }
      }
      frameBevel(c, sc, 'rgba(255,210,160,0.2)', 'rgba(10,4,0,0.7)');
    },
    back(c, sc, t) {
      shafts(c, sc, t, { n: 5, col: '#c8f2ff', alpha: 0.11, w: 4, spread: 3, slant: 0.32, seed: 6, u0: 0.05, u1: 0.7 });
      drawCaustics(c, sc, t, sc.sandPath, 0.1);
      drawLayer(c, sc, t, 'back');
      c.fillStyle = 'rgba(220,235,240,0.5)';
      for (const m of sc.snow) { circle(c, m.x + Math.sin(t * 0.4 + m.ph) * sc.U * 0.8, m.y, sc.U * 0.09 * (1 + m.s)); c.fill(); }
    },
    mid(c, sc, t) {
      const U = sc.U;
      for (const p of sc.ports) if (p.glow > 0.01) {
        const g = p.glow * (0.85 + 0.15 * Math.sin(t * 13 + p.x));
        c.save(); c.globalCompositeOperation = 'lighter';
        circle(c, p.x, p.y, p.r * 5); c.fillStyle = rg(c, p.x, p.y, 0, p.x, p.y, p.r * 5, [[0, `rgba(255,190,90,${0.4 * g})`], [1, 'rgba(255,190,90,0)']]); c.fill();
        circle(c, p.x, p.y, p.r * 0.95); c.fillStyle = `rgba(255,200,110,${0.85 * g})`; c.fill();
        c.restore();
      }
      const B = sc.bell, Y2 = sc.yard;
      c.save(); c.translate(B.x, Y2.y0 + (B.x - Y2.x0) / (Y2.x1 - Y2.x0) * (Y2.y1 - Y2.y0)); c.rotate(B.swing);
      c.strokeStyle = '#2a2018'; c.lineWidth = Math.max(1, U * 0.2); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, U * 2); c.stroke();
      c.beginPath(); c.moveTo(-U * 0.9, U * 2.2); c.quadraticCurveTo(-U * 1, U * 4, -U * 1.7, U * 4.6); c.lineTo(U * 1.7, U * 4.6); c.quadraticCurveTo(U * 1, U * 4, U * 0.9, U * 2.2); c.closePath();
      c.fillStyle = lg(c, -U * 1.7, 0, U * 1.7, 0, [[0, '#6a4a1a'], [0.35, '#e8c070'], [1, '#5a3a10']]); c.fill();
      circle(c, 0, U * 4.8, U * 0.35); c.fillStyle = '#4a3410'; c.fill();
      c.restore();
      this.chest(c, sc, sc.chest, t, ['#5a3a22', '#2a1a0c', '#9a8a6a']);
      drawBubbles(c, sc);
    },
    chest(...a) { return ENVS.reef.chest.apply(this, a); },
    front(c, sc, t) { drawLayer(c, sc, t, 'front'); surface(c, sc, t, sc.ix0, sc.ix1, '#d8f4ff'); },
    step(sc, dt, t, api) {
      const U = sc.U, H = sc.helmet, K = sc.chest, B = sc.bell;
      H.burp -= dt;
      if (H.burp <= 0) {
        H.burp = 4 + Math.random() * 5;
        for (let i = 0; i < 10; i++) bubble(sc, H.x + (Math.random() - 0.5) * U, H.y - H.r * 1.2 - i * U * 0.4, U * (0.25 + Math.random() * 0.5), { vy: U * 4 });
        api.lift(H.x, sc.surf, H.y - H.r, U * 4, 1.6);
        api.play('burble', 0.5);
      }
      for (const p of sc.ports) p.glow = Math.max(0, p.glow - dt * 0.12);
      B.v += (-B.swing * 18 - B.v * 1.2) * dt; B.swing += B.v * dt;
      if (K.open > 0) { K.open -= dt; K.lid = Math.min(1, K.lid + dt * 2.2); } else K.lid = Math.max(0, K.lid - dt * 0.9);
      for (const m of sc.snow) { m.y += U * 0.35 * m.s * dt; if (m.y > sc.floor(m.x)) { m.y = sc.surf; m.x = sc.ix0 + Math.random() * sc.iw; } }
    },
    tap(sc, x, y, api) {
      const U = sc.U, H = sc.helmet, K = sc.chest, B = sc.bell, Y2 = sc.yard;
      for (const p of sc.ports) if (Math.hypot(x - p.x, y - p.y) < p.r * 1.8) { p.glow = 1; api.play('lantern'); api.attract(p.x - U * 3, p.y, 7, 'curious'); return true; }
      const by = Y2.y0 + (B.x - Y2.x0) / (Y2.x1 - Y2.x0) * (Y2.y1 - Y2.y0);
      if (Math.abs(x - B.x) < U * 3 && y > by && y < by + U * 6) { B.v += 2.4; api.play('shipbell'); api.look(B.x, by + U * 4, 2.2); return true; }
      if (Math.hypot(x - H.x, y - H.y) < H.r * 1.25) {
        for (let i = 0; i < 26; i++) bubble(sc, H.x + (Math.random() - 0.5) * U * 1.5, H.y - H.r * 1.2 - i * U * 0.3, U * (0.3 + Math.random() * 0.7), { vy: U * 6 });
        H.burp = 6; api.play('burble', 1.3); api.lift(H.x, sc.surf, H.y - H.r, U * 6, 3.2);
        return true;
      }
      if (Math.abs(x - K.x) < K.w * 0.6 && y > K.y - K.w * 0.65 && y < K.y + U) {
        if (K.open <= 0) {
          K.open = 4.5; api.play('chest');
          for (let i = 0; i < 22; i++) bubble(sc, K.x + (Math.random() - 0.5) * K.w * 0.8, K.y - K.w * 0.5, U * (0.2 + Math.random() * 0.5), { vy: U * (5 + Math.random() * 7) });
          if (api.ready('wreckchest')) { api.use('wreckchest', 5 * 3600e3); for (let i = 0; i < 3; i++) setTimeout(() => api.pearl(K.x + (i - 1) * U * 2, K.y - K.w * 0.45, 6 + Math.floor(Math.random() * 7), 'rare'), 300 + i * 260); }
          api.attract(K.x, K.y - U * 6, 4, 'curious');
        }
        return true;
      }
      if (Math.abs(x - sc.anchor.x) < U * 5 && y > sc.anchor.y - U * 16 && y < sc.anchor.y + U) { api.play('clank'); api.scare(sc.anchor.x, sc.anchor.y - U * 6, U * 12); return true; }
      if (hitStrand(sc, x, y, U * 2)) { api.play('rustle'); return true; }
      return false;
    },
  };

  /* ---------------- Moon Palace: a moon gate, a stone dragon, lantern plants, singing geodes ---------------- */
  const GEODES = [['#b48cff', 72], ['#6fe0e8', 74], ['#ffd36a', 76], ['#ff9ac0', 79], ['#cfe0ff', 81]];
  function pagoda(c, x, base, w, tiers, h, U, wins) {
    let y = base, tw = w;
    for (let i = 0; i < tiers; i++) {
      const bh = h * (i === 0 ? 0.26 : 0.16), rw = tw * 1.36;
      c.fillStyle = '#111a40'; c.fillRect(x - tw / 2, y - bh, tw, bh);
      const n = Math.max(2, Math.round(tw / (U * 3.6)));
      for (let k = 0; k < n; k++) wins.push({ x: x - tw / 2 + (k + 0.5) * tw / n, y: y - bh * 0.5, w: Math.min(U * 1.1, tw / n * 0.45), h: bh * 0.42, ph: Math.random() * TAU });
      y -= bh;
      c.beginPath(); c.moveTo(x - rw / 2, y + U * 0.4); c.quadraticCurveTo(x - rw * 0.32, y - bh * 0.06, x - tw * 0.32, y - bh * 0.42); c.lineTo(x + tw * 0.32, y - bh * 0.42); c.quadraticCurveTo(x + rw * 0.32, y - bh * 0.06, x + rw / 2, y + U * 0.4); c.closePath();
      c.fillStyle = '#0b1230'; c.fill();
      c.strokeStyle = 'rgba(150,170,255,0.32)'; c.lineWidth = Math.max(1, U * 0.18); c.beginPath(); c.moveTo(x - rw / 2, y + U * 0.4); c.quadraticCurveTo(x - rw * 0.32, y - bh * 0.06, x - tw * 0.32, y - bh * 0.42); c.lineTo(x + tw * 0.32, y - bh * 0.42); c.stroke();
      y -= bh * 0.42; tw *= 0.76;
    }
    c.strokeStyle = '#0b1230'; c.lineWidth = U * 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * 0.12); c.stroke();
    circle(c, x, y - h * 0.12, U * 0.6); c.fillStyle = '#c8a860'; c.fill();
  }
  ENVS.palace = {
    layout(sc) {
      interior(sc, { l: 2.4, r: 2.4, t: 2.6, b: 3.6, air: 0.085 });
      floorFn(sc, 0.86, 0.012, 51, [{ u: 0.5, w: 0.15, h: 0.022 }]);
      swimBox(sc);
      const U = sc.U, r = rng(52);
      const Ro = Math.min(sc.ih * 0.24, sc.iw * 0.15);
      sc.gate = { cx: X(sc, 0.5), cy: Y(sc, 0.5), Ro, Ri: Ro * 0.78, glow: 0 };
      const dx = X(sc, 0.13), k = Math.min(sc.ih * 0.1, sc.iw * 0.07);
      sc.dragon = { x: dx, base: sc.floor(dx), k, mouth: [dx + k * 1.55, sc.floor(dx) - k * 3.35], next: 6, rings: [] };
      sc.geodes = GEODES.map(([col, note], i) => { const x = X(sc, [0.05, 0.255, 0.315, 0.62, 0.92][i]); return { x, y: sc.floor(x) + U * 0.8, col, note, glow: 0, s: U * (2.4 + r() * 0.8), seed: 600 + i }; });
      sc.played = [];
      for (const [u, h] of [[0.29, 0.34], [0.7, 0.42], [0.8, 0.28], [0.95, 0.36]]) {
        const x = X(sc, u);
        sc.strands.push(strand({ kind: 'lantern', x, y: sc.floor(x) + U * 0.5, len: sc.ih * h, w: U * 1.3, n: 9, col: '#2c6a5a', col2: '#1c4a40', lit: ['#8ff0e0', '#ffd88a', '#c8a8ff', '#9fe8ff'][Math.floor(r() * 4)], layer: 'mid', sway: 0.14, spd: 0.45, glow: 0 }));
      }
      sc.floats = [0.17, 0.57, 0.84].map((u, i) => ({ x: X(sc, u), ph: i * 2, bob: 0, col: ['#ff9a6a', '#ffc86a', '#ff8a9a'][i] }));
      sc.petals = [];
      sc.glows = [];
      sc.motes = Array.from({ length: 50 }, () => ({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + Math.random() * sc.ih, s: Math.random(), ph: Math.random() * TAU }));
      sc.wins = [];
      const G = sc.gate, D = sc.dragon;
      sc.pois.push(
        { kind: 'through', path: [[G.cx - G.Ro * 1.9, G.cy + U * 2], [G.cx, G.cy], [G.cx + G.Ro * 1.9, G.cy - U]], z0: 0.85, z1: 0.2 },
        { kind: 'through', path: [[G.cx + G.Ro * 1.9, G.cy - U * 3], [G.cx, G.cy + U], [G.cx - G.Ro * 1.9, G.cy]], z0: 0.85, z1: 0.2 },
        { kind: 'ring', x: D.mouth[0] + k * 2, y: D.mouth[1] - k * 0.5, z: 0.45 },
        ...sc.strands.filter(s => s.kind === 'lantern').map(s => ({ kind: 'gather', x: s.x, y: s.y - s.len, z: 0.4, strand: s })),
        { kind: 'hide', x: X(sc, 0.06), y: sc.floor(X(sc, 0.06)) - U * 3, z: 0.92 },
        { kind: 'hide', x: G.cx + G.Ro * 0.9, y: G.cy + G.Ro * 1.0, z: 0.92 },
        ...sc.strands.filter(s => s.kind === 'lantern').map(s => ({ kind: 'perch', x: s.x, y: s.y - s.len * 0.5, z: 0.6 })),
        { kind: 'ride', x: X(sc, 0.36), y: sc.floor(X(sc, 0.36)) - U * 3, z: 0.75 },
        { kind: 'ride', x: X(sc, 0.64), y: sc.floor(X(sc, 0.64)) - U * 3, z: 0.75 },
      );
      for (let u = 0.2; u <= 0.8; u += 0.035) if (Math.abs(u - 0.5) > 0.12) sc.bubblers.push({ x: X(sc, u), y: sc.floor(X(sc, u)) - U * 0.4, rate: 1.6, spread: U * 0.3, rmin: 0.1, rmax: 0.22, acc: Math.random(), z: 0.95 });
      sc.occluders = [{ x0: G.cx - G.Ro * 1.2, x1: G.cx + G.Ro * 1.2, y0: G.cy - G.Ro * 1.12, y1: sc.floor(G.cx) }];
      sc.dark = 0.6;
      sc.depthCol = '#1c2860';
      sc.tint = { far: 'rgba(14,20,70,0.5)', near: 'rgba(30,36,100,0.16)' };
      sc.onBrush = (x, y, rr, amt) => { if (y > sc.floor(x) - rr * 1.5 && sc.glows.length < 26 && Math.random() < amt * 2) sc.glows.push({ x, y: sc.floor(x) + U * 0.4, t: 0, s: 0.6 + Math.random() * 0.5 }); };
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(91), G = sc.gate;
      waterFill(c, sc, [[0, '#30478c'], [0.35, '#182660'], [1, '#060a22']], '#1c2a5c');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.surf, sc.iw, sc.ih); c.clip();
      c.fillStyle = rg(c, G.cx, sc.surf, 0, G.cx, sc.surf, sc.ih * 0.9, [[0, 'rgba(200,215,255,0.28)'], [1, 'rgba(200,215,255,0)']]); c.fillRect(sc.ix0, sc.surf, sc.iw, sc.ih);
      // the palace behind: walls, towers and a great pagoda, lit from within
      const fy = Y(sc, 0.84);
      c.fillStyle = '#0f1638';
      c.fillRect(sc.ix0, fy - sc.ih * 0.16, sc.iw, sc.ih * 0.2);
      for (let x = sc.ix0; x < sc.ix1; x += U * 2.4) c.fillRect(x, fy - sc.ih * 0.16 - U * 1.2, U * 1.4, U * 1.2);
      pagoda(c, X(sc, 0.8), fy - sc.ih * 0.1, sc.iw * 0.2, 4, sc.ih * 0.62, U, sc.wins);
      pagoda(c, X(sc, 0.24), fy - sc.ih * 0.12, sc.iw * 0.11, 3, sc.ih * 0.4, U, sc.wins);
      pagoda(c, X(sc, 0.97), fy - sc.ih * 0.14, sc.iw * 0.07, 2, sc.ih * 0.22, U, sc.wins);
      for (const w of sc.wins) {
        c.fillStyle = rg(c, w.x, w.y, 0, w.x, w.y, w.h * 1.5, [[0, 'rgba(255,200,120,0.26)'], [1, 'rgba(255,200,120,0)']]); c.fillRect(w.x - w.h * 1.5, w.y - w.h * 1.5, w.h * 3, w.h * 3);
        c.fillStyle = Math.random() < 0.3 ? '#8a6a3a' : '#e8b866'; c.fillRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h);
      }
      for (let i = 0; i < 70; i++) { circle(c, sc.ix0 + r() * sc.iw, sc.surf + r() * sc.ih * 0.7, r() * U * 0.1 + 0.3); c.fillStyle = `rgba(200,220,255,${0.15 + r() * 0.3})`; c.fill(); }
      c.restore();
      paintSand(c, sc, { seed: 48, top: '#8486b8', mid: '#4c4e82', bot: '#181a40', crest: 'rgba(210,220,255,0.32)', specks: ['rgba(210,225,255,0.65)', 'rgba(150,160,230,0.45)', 'rgba(255,255,255,0.8)', 'rgba(20,20,50,0.4)'], pebbles: 20, pebCols: ['#cfd8ff', '#a8b0e8', '#e8e0ff', '#8890c8'] });
    },
    paintMid(c, sc) {
      const U = sc.U, G = sc.gate, { cx, cy, Ro, Ri } = G;
      // the moon gate: a round doorway in a wall of pale stone under a tiled roof
      const wl = cx - Ro * 1.2, wr = cx + Ro * 1.2, wt = cy - Ro * 1.12, wb = sc.floor(cx) - U * 2.2;
      c.fillStyle = lg(c, wl, wb, wr, wb + U * 3, [[0, '#56527a'], [0.5, '#8a86ac'], [1, '#4a466c']]);
      c.beginPath(); c.moveTo(wl - U * 2.5, wb + U * 2.6); c.lineTo(wr + U * 2.5, wb + U * 2.6); c.lineTo(wr + U * 1.5, wb); c.lineTo(wl - U * 1.5, wb); c.closePath(); c.fill();
      const wall = new Path2D(); wall.rect(wl, wt, wr - wl, wb - wt); wall.arc(cx, cy, Ri, 0, TAU);
      c.fillStyle = lg(c, wl, wt, wr, wb, [[0, '#a6a2c4'], [0.5, '#77739a'], [1, '#45416a']]); c.fill(wall, 'evenodd');
      c.save(); c.clip(wall, 'evenodd');
      // dressed stones, each its own shade, with mortar lines and moss creeping into the lower joints
      const br = rng(17);
      for (let y = wt, row = 0; y < wb; y += U * 1.6, row++) {
        for (let x = wl - (row % 2) * U * 1.8; x < wr; x += U * 3.6) {
          const v = br();
          c.fillStyle = `rgba(${v < 0.5 ? '255,255,255' : '20,16,50'},${0.03 + br() * 0.07})`; c.fillRect(x + 1, y + 1, U * 3.6 - 2, U * 1.6 - 2);
          c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x + 1, y + 1, U * 3.6 - 2, Math.max(1, U * 0.15));
          if (y > wb - U * 6 && br() < 0.4) { c.fillStyle = 'rgba(70,130,90,0.4)'; c.fillRect(x, y + U * 1.4, U * (1 + br() * 2), U * 0.3); }
        }
      }
      c.strokeStyle = 'rgba(30,26,60,0.4)'; c.lineWidth = 1;
      for (let y = wt + U * 1.6, row = 0; y < wb; y += U * 1.6, row++) { c.beginPath(); c.moveTo(wl, y); c.lineTo(wr, y); c.stroke(); for (let x = wl + (row % 2) * U * 1.8; x < wr; x += U * 3.6) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + U * 1.6); c.stroke(); } }
      c.fillStyle = rg(c, cx, cy, Ri, cx, cy, Ro * 1.25, [[0, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(wl, wt, wr - wl, wb - wt);
      c.restore();
      circle(c, cx, cy, Ri); c.strokeStyle = '#d9b25e'; c.lineWidth = U * 0.7; c.stroke();
      circle(c, cx, cy, Ri + U * 0.9); c.strokeStyle = '#5fbf9f'; c.lineWidth = U * 0.45; c.stroke();
      circle(c, cx, cy, Ri + U * 1.6); c.strokeStyle = 'rgba(217,178,94,0.6)'; c.lineWidth = Math.max(1, U * 0.18); c.stroke();
      // the roof
      const rw = (wr - wl) * 1.3, ry = wt;
      c.beginPath(); c.moveTo(cx - rw / 2, ry + U * 0.6); c.quadraticCurveTo(cx - rw * 0.35, ry - U * 0.6, cx - rw * 0.3, ry - U * 3); c.lineTo(cx + rw * 0.3, ry - U * 3); c.quadraticCurveTo(cx + rw * 0.35, ry - U * 0.6, cx + rw / 2, ry + U * 0.6); c.closePath();
      c.fillStyle = lg(c, 0, ry - U * 3, 0, ry + U, [[0, '#1d5a4a'], [1, '#0c2a24']]); c.fill();
      c.strokeStyle = 'rgba(217,178,94,0.8)'; c.lineWidth = Math.max(1, U * 0.25); c.stroke();
      c.fillStyle = '#0c2a24'; c.fillRect(cx - rw * 0.31, ry - U * 3.8, rw * 0.62, U * 0.9);
      for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * rw * 0.31, ry - U * 3.4, U * 0.9, 0, TAU); c.fillStyle = '#d9b25e'; c.fill(); }
      circle(c, cx, cy - Ri - U * 2.6, U * 1.5); c.fillStyle = '#d9b25e'; c.fill();
      circle(c, cx + U * 0.5, cy - Ri - U * 2.8, U * 1.2); c.fillStyle = '#56527a'; c.fill();
      // the stone dragon on its plinth
      const D = sc.dragon, k = D.k, bx = D.x, by = D.base;
      c.fillStyle = lg(c, bx - k * 1.4, 0, bx + k * 1.4, 0, [[0, '#2c3a40'], [0.5, '#5a6a70'], [1, '#222e34']]);
      c.fillRect(bx - k * 1.2, by - k * 1.1, k * 2.4, k * 1.1);
      c.fillRect(bx - k * 1.45, by - k * 1.3, k * 2.9, k * 0.3);
      c.strokeStyle = 'rgba(160,220,200,0.35)'; c.lineWidth = 1; c.strokeRect(bx - k * 0.9, by - k * 0.9, k * 1.8, k * 0.6);
      const P = [[0.9, -1.35], [0.3, -1.45], [-0.55, -1.7], [-0.85, -2.3], [-0.5, -2.95], [0.2, -3.05], [0.55, -2.6], [0.4, -2.1], [0.75, -2.05], [1.05, -2.55], [1.2, -3.15]].map(([u, v]) => [bx + u * k, by + v * k]);
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const [w, col] of [[0.62, '#1a3a34'], [0.5, '#3a7a6a'], [0.28, '#6ab8a0'], [0.1, '#b8f0dc']]) { c.beginPath(); smooth(c, P.map(([x, y]) => [x, y - (0.62 - w) * k * 0.3])); c.strokeStyle = col; c.lineWidth = k * w; c.stroke(); }
      // carved scales along the coils, and pale belly plates underneath
      for (let i = 0; i < P.length - 1; i++) {
        for (let u = 0; u < 1; u += 0.2) {
          const x = lerp(P[i][0], P[i + 1][0], u), y = lerp(P[i][1], P[i + 1][1], u), a = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]);
          c.beginPath(); c.arc(x - Math.sin(a) * k * 0.08, y + Math.cos(a) * k * 0.08 - k * 0.06, k * 0.1, a - Math.PI * 0.9, a - Math.PI * 0.1); c.strokeStyle = 'rgba(20,50,44,0.55)'; c.lineWidth = Math.max(0.7, k * 0.025); c.stroke();
          c.beginPath(); c.moveTo(x + Math.sin(a) * k * 0.2, y - Math.cos(a) * k * 0.2 + k * 0.05); c.lineTo(x + Math.sin(a) * k * 0.27, y - Math.cos(a) * k * 0.27 + k * 0.05); c.strokeStyle = 'rgba(220,250,230,0.35)'; c.stroke();
        }
      }
      for (let i = 1; i < P.length - 1; i++) {
        const [x, y] = P[i], a = Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0]) - Math.PI / 2;
        c.beginPath(); c.moveTo(x + Math.cos(a) * k * 0.25 - Math.sin(a) * k * 0.08, y + Math.sin(a) * k * 0.25 + Math.cos(a) * k * 0.08); c.lineTo(x + Math.cos(a) * k * 0.5, y + Math.sin(a) * k * 0.5); c.lineTo(x + Math.cos(a) * k * 0.25 + Math.sin(a) * k * 0.08, y + Math.sin(a) * k * 0.25 - Math.cos(a) * k * 0.08);
        c.fillStyle = '#d9b25e'; c.fill();
      }
      const [hx, hy] = P[P.length - 1];
      c.save(); c.translate(hx, hy); c.rotate(-0.2);
      c.beginPath(); c.moveTo(-k * 0.3, -k * 0.25); c.quadraticCurveTo(k * 0.3, -k * 0.5, k * 0.7, -k * 0.18); c.lineTo(k * 0.45, -k * 0.02); c.lineTo(k * 0.7, k * 0.12); c.quadraticCurveTo(k * 0.3, k * 0.38, -k * 0.3, k * 0.25); c.closePath();
      c.fillStyle = lg(c, 0, -k * 0.5, 0, k * 0.4, [[0, '#7ac8b0'], [1, '#2a5a4e']]); c.fill();
      circle(c, k * 0.12, -k * 0.2, k * 0.08); c.fillStyle = '#c8ffe8'; c.fill();
      c.strokeStyle = '#d9b25e'; c.lineWidth = Math.max(1, k * 0.06);
      c.beginPath(); c.moveTo(-k * 0.1, -k * 0.3); c.quadraticCurveTo(-k * 0.4, -k * 0.75, -k * 0.75, -k * 0.7); c.moveTo(-k * 0.2, -k * 0.24); c.quadraticCurveTo(-k * 0.55, -k * 0.5, -k * 0.85, -k * 0.38); c.stroke();
      c.strokeStyle = 'rgba(200,240,220,0.5)'; c.lineWidth = Math.max(0.7, k * 0.03);
      c.beginPath(); c.moveTo(k * 0.55, -k * 0.1); c.bezierCurveTo(k * 0.8, -k * 0.6, k * 1.1, k * 0.1, k * 1.25, -k * 0.35); c.moveTo(k * 0.5, k * 0.15); c.bezierCurveTo(k * 0.8, k * 0.6, k * 1.0, k * 0.1, k * 1.2, k * 0.5); c.stroke();
      c.restore();
      D.mouth = [hx + k * 0.65, hy + k * 0.05];
      // a small stone lantern by the gate
      const lx = X(sc, 0.66), ly = sc.floor(lx);
      c.fillStyle = '#5a5878'; c.fillRect(lx - U * 0.6, ly - U * 4, U * 1.2, U * 4); c.fillRect(lx - U * 1.6, ly - U * 4.4, U * 3.2, U * 0.6);
      c.fillStyle = '#3a3858'; c.fillRect(lx - U * 1.2, ly - U * 6.4, U * 2.4, U * 2);
      c.fillStyle = '#ffd88a'; c.fillRect(lx - U * 0.6, ly - U * 6, U * 1.2, U * 1.2);
      c.beginPath(); c.moveTo(lx - U * 2.2, ly - U * 6.4); c.lineTo(lx, ly - U * 8); c.lineTo(lx + U * 2.2, ly - U * 6.4); c.closePath(); c.fillStyle = '#4a4868'; c.fill();
      sc.stoneLamp = { x: lx, y: ly - U * 5.4 };
    },
    paintFg(c, sc) {
      const U = sc.U, ring = frameRing(c, sc);
      c.fillStyle = lg(c, 0, 0, sc.W, sc.H, [[0, '#1f6a56'], [0.5, '#0f3e32'], [1, '#08261e']]); c.fill(ring, 'evenodd');
      c.save(); c.clip(ring, 'evenodd');
      c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(0, 0, sc.W, sc.H * 0.4);
      c.restore();
      const gold = '#d9b25e';
      c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.3);
      const i1 = U * 0.7, i2 = U * 0.32;
      c.strokeRect(i1, i1, sc.W - i1 * 2, sc.H - i1 * 2);
      c.lineWidth = Math.max(1, U * 0.16); c.strokeRect(sc.ix0 - i2, sc.iy0 - i2, sc.iw + i2 * 2, sc.ih + i2 * 2);
      // cloud scrolls in the corners
      const scroll = (x, y, sx, sy) => {
        c.save(); c.translate(x, y); c.scale(sx, sy); c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.22);
        c.beginPath(); c.arc(U * 2.4, U * 2.4, U * 1.3, Math.PI, Math.PI * 2.6); c.stroke();
        c.beginPath(); c.arc(U * 4.4, U * 1.8, U * 0.8, Math.PI * 0.9, Math.PI * 2.4); c.stroke();
        c.beginPath(); c.arc(U * 1.8, U * 4.4, U * 0.8, Math.PI * 0.4, Math.PI * 1.9); c.stroke();
        c.restore();
      };
      scroll(0, 0, 1, 1); scroll(sc.W, 0, -1, 1); scroll(0, sc.H, 1, -1); scroll(sc.W, sc.H, -1, -1);
      const mx = sc.W / 2, my = sc.iy0 / 2;
      circle(c, mx, my, U * 1.25); c.fillStyle = lg(c, 0, my - U, 0, my + U, [[0, '#fff0c0'], [1, '#b8903c']]); c.fill();
      circle(c, mx + U * 0.45, my - U * 0.25, U * 0.95); c.fillStyle = '#0f3e32'; c.fill();
      c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.16); c.beginPath(); c.moveTo(mx - U * 8, my); c.lineTo(mx - U * 2, my); c.moveTo(mx + U * 2, my); c.lineTo(mx + U * 8, my); c.stroke();
      const by = sc.iy1 + (sc.H - sc.iy1) / 2;
      c.beginPath(); for (let x = U * 6; x < sc.W - U * 6; x += U * 3) { c.moveTo(x, by); c.lineTo(x + U * 1.5, by - U * 0.7); c.lineTo(x + U * 3, by); } c.stroke();
      glass(c, sc, { sheen: 0.05 });
      frameBevel(c, sc, 'rgba(255,240,200,0.3)', 'rgba(0,10,8,0.7)');
    },
    back(c, sc, t) {
      const U = sc.U, G = sc.gate;
      shafts(c, sc, t, { n: 3, col: '#d8e4ff', alpha: 0.07, w: 5, spread: 1.6, slant: 0, seed: 2, u0: 0.4, u1: 0.6, to: G.cy + G.Ro });
      drawCaustics(c, sc, t * 0.6, sc.sandPath, 0.08);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const w of sc.wins) { const a = 0.05 + 0.06 * Math.sin(t * 0.9 + w.ph) + (Math.sin(t * 0.37 + w.ph * 3) > 0.97 ? 0.25 : 0); if (a > 0.01) { c.fillStyle = `rgba(255,200,110,${a})`; c.fillRect(w.x - w.w * 0.7, w.y - w.h * 0.7, w.w * 1.4, w.h * 1.4); } }
      for (const g of sc.glows) {
        const k = g.t / 2.2;
        ellipse(c, g.x, g.y, U * (1 + k * 7) * g.s, U * (0.4 + k * 2) * g.s);
        c.strokeStyle = `rgba(120,230,255,${0.5 * (1 - k)})`; c.lineWidth = Math.max(1, U * 0.3); c.stroke();
        ellipse(c, g.x, g.y, U * 2.4 * g.s, U * 0.7 * g.s); c.fillStyle = `rgba(140,240,255,${0.3 * (1 - k)})`; c.fill();
      }
      for (const m of sc.motes) { const a = 0.25 + 0.25 * Math.sin(t * 1.5 + m.ph); circle(c, m.x + Math.sin(t * 0.3 + m.ph) * U, m.y, U * (0.08 + m.s * 0.1)); c.fillStyle = `rgba(170,230,255,${a})`; c.fill(); }
      c.restore();
      drawBubbles(c, sc, b => b.z > 0.8);
    },
    mid(c, sc, t) {
      const U = sc.U, G = sc.gate;
      const g = G.glow;
      c.save(); c.globalCompositeOperation = 'lighter';
      circle(c, G.cx, G.cy, G.Ri); c.fillStyle = rg(c, G.cx, G.cy, G.Ri * 0.5, G.cx, G.cy, G.Ri * 1.02, [[0, 'rgba(200,220,255,0)'], [1, `rgba(200,225,255,${0.07 + 0.04 * Math.sin(t * 0.8) + g * 0.4})`]]); c.fill();
      if (g > 0.02) { circle(c, G.cx, G.cy, G.Ri + U); c.strokeStyle = `rgba(255,230,160,${g * 0.8})`; c.lineWidth = U * 0.8; c.stroke(); }
      circle(c, sc.stoneLamp.x, sc.stoneLamp.y, U * 4); c.fillStyle = rg(c, sc.stoneLamp.x, sc.stoneLamp.y, 0, sc.stoneLamp.x, sc.stoneLamp.y, U * 4, [[0, 'rgba(255,210,130,0.35)'], [1, 'rgba(255,210,130,0)']]); c.fill();
      const D = sc.dragon;
      circle(c, D.mouth[0] - D.k * 0.5, D.mouth[1] - D.k * 0.2, D.k * 0.35); c.fillStyle = rg(c, D.mouth[0] - D.k * 0.5, D.mouth[1] - D.k * 0.2, 0, D.mouth[0] - D.k * 0.5, D.mouth[1] - D.k * 0.2, D.k * 0.35, [[0, 'rgba(150,255,220,0.5)'], [1, 'rgba(150,255,220,0)']]); c.fill();
      c.restore();
      for (const R of sc.dragon.rings) {
        const k = R.t / R.life, a = (1 - k) * 0.8;
        c.save(); c.translate(R.x, R.y); c.rotate(R.rot);
        ellipse(c, 0, 0, R.r * 0.42, R.r); c.strokeStyle = `rgba(220,240,255,${a})`; c.lineWidth = Math.max(1.5, U * 0.55 * (1 - k * 0.4)); c.stroke();
        ellipse(c, -R.r * 0.06, -R.r * 0.1, R.r * 0.3, R.r * 0.8); c.strokeStyle = `rgba(255,255,255,${a * 0.5})`; c.lineWidth = Math.max(1, U * 0.18); c.stroke();
        c.restore();
      }
      drawLayer(c, sc, t, 'mid');
      drawBubbles(c, sc, b => b.z <= 0.8);
    },
    front(c, sc, t) {
      const U = sc.U;
      for (const p of sc.petals) {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); ellipse(c, 0, 0, U * 0.7, U * 0.4); c.fillStyle = `rgba(255,190,215,${p.a})`; c.fill(); c.restore();
      }
      for (const G of sc.geodes) {
        const r = rng(G.seed), s = G.s, g = G.glow;
        c.save(); c.globalCompositeOperation = 'lighter';
        circle(c, G.x, G.y - s, s * (2.6 + g * 2)); c.fillStyle = rg(c, G.x, G.y - s, 0, G.x, G.y - s, s * (2.6 + g * 2), [[0, rgba(G.col, 0.18 + g * 0.5)], [1, rgba(G.col, 0)]]); c.fill();
        c.restore();
        blobPath(c, G.x, G.y, s * 1.3, s * 0.6, G.seed, 0.3, 8); c.fillStyle = '#2a2a44'; c.fill();
        for (const [dx, dy] of [[-0.9, -0.1], [0.2, -0.35], [0.8, 0], [-0.2, 0.1]]) { circle(c, G.x + dx * s, G.y + dy * s, s * 0.08); c.fillStyle = rgba(G.col, 0.7); c.fill(); }
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (r() - 0.5) * 1.5, L = s * (0.9 + r() * 1.4), w = s * (0.2 + r() * 0.16), bx = G.x + (r() - 0.5) * s * 1.2, by = G.y - s * 0.2;
          c.save(); c.translate(bx, by); c.rotate(a + Math.PI / 2);
          // a six-sided prism: a lit face, a shaded face, a bright ridge between them, and a pointed cap
          c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, -L * 0.78); c.lineTo(0, -L); c.lineTo(0, 0); c.closePath();
          c.fillStyle = lg(c, -w, 0, 0, -L, [[0, mix(G.col, '#101030', 0.2)], [1, mix(G.col, '#ffffff', 0.35 + g * 0.45)]]); c.fill();
          c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L); c.lineTo(w, -L * 0.78); c.lineTo(w, 0); c.closePath();
          c.fillStyle = lg(c, 0, 0, w, -L, [[0, mix(G.col, '#0a0a24', 0.6)], [1, mix(G.col, '#101030', 0.25 - g * 0.2)]]); c.fill();
          c.strokeStyle = `rgba(255,255,255,${0.35 + g * 0.4})`; c.lineWidth = Math.max(0.6, w * 0.12); c.beginPath(); c.moveTo(0, -L * 0.05); c.lineTo(0, -L); c.stroke();
          c.restore();
        }
        if (g > 0.3) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,255,255,${g * 0.7})`; const sx = G.x + Math.sin(G.seed) * s * 0.4, sy = G.y - s * 1.4; c.beginPath(); c.moveTo(sx, sy - s * 0.5); c.quadraticCurveTo(sx, sy, sx + s * 0.5, sy); c.quadraticCurveTo(sx, sy, sx, sy + s * 0.5); c.quadraticCurveTo(sx, sy, sx - s * 0.5, sy); c.quadraticCurveTo(sx, sy, sx, sy - s * 0.5); c.fill(); c.restore(); }
      }
      surface(c, sc, t, sc.ix0, sc.ix1, '#dce6ff');
      for (const L of sc.floats) {
        const y = sc.surf - U * 1.4 + Math.sin(t * 1.1 + L.ph) * U * 0.3 + Math.sin(t * 8 + L.ph) * L.bob * U * 0.6;
        c.save(); c.globalCompositeOperation = 'lighter';
        circle(c, L.x, y, U * 5); c.fillStyle = rg(c, L.x, y, 0, L.x, y, U * 5, [[0, rgba(L.col, 0.32)], [1, rgba(L.col, 0)]]); c.fill();
        ellipse(c, L.x, sc.surf + U * 1.4, U * 2, U * 0.6); c.fillStyle = rgba(L.col, 0.2); c.fill();
        c.restore();
        ellipse(c, L.x, y, U * 1.5, U * 1.2); c.fillStyle = rg(c, L.x - U * 0.4, y - U * 0.4, 0, L.x, y, U * 1.6, [[0, '#fff4d8'], [0.5, L.col], [1, mix(L.col, '#000000', 0.4)]]); c.fill();
        c.fillStyle = '#3a2010'; c.fillRect(L.x - U * 0.7, y - U * 1.4, U * 1.4, U * 0.35); c.fillRect(L.x - U * 0.7, y + U * 1.05, U * 1.4, U * 0.35);
      }
    },
    step(sc, dt, t, api) {
      const U = sc.U, D = sc.dragon, G = sc.gate;
      G.glow = Math.max(0, G.glow - dt * 0.35);
      for (const s of sc.strands) if (s.kind === 'lantern') s.glow = Math.max(0, (s.glow || 0) - dt * 0.12);
      for (const g of sc.geodes) g.glow = Math.max(0, g.glow - dt * 0.6);
      for (const L of sc.floats) L.bob = Math.max(0, L.bob - dt * 0.7);
      for (let i = sc.glows.length - 1; i >= 0; i--) { sc.glows[i].t += dt; if (sc.glows[i].t > 2.2) sc.glows.splice(i, 1); }
      D.next -= dt;
      if (D.next <= 0) { D.next = 9 + Math.random() * 8; this.blow(sc, api); }
      for (let i = D.rings.length - 1; i >= 0; i--) {
        const R = D.rings[i];
        R.t += dt; R.x += R.vx * dt; R.y += R.vy * dt; R.vy -= U * 0.6 * dt; R.r += U * 0.9 * dt;
        if (R.t > R.life || R.y < sc.surf + R.r) D.rings.splice(i, 1);
      }
      sc.rings = D.rings;
      if (Math.random() < dt * 0.25 && sc.petals.length < 10) sc.petals.push({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + U, vy: U * (0.6 + Math.random() * 0.6), rot: Math.random() * TAU, ph: Math.random() * TAU, a: 0.85, rest: 0 });
      for (let i = sc.petals.length - 1; i >= 0; i--) {
        const p = sc.petals[i], fl = sc.floor(p.x);
        if (p.y < fl) { p.y += p.vy * dt; p.x += Math.sin(t * 1.3 + p.ph) * U * 0.8 * dt; p.rot += dt * 0.8; }
        else { p.rest += dt; p.a = Math.max(0, 0.85 - p.rest * 0.08); if (p.a <= 0) sc.petals.splice(i, 1); }
      }
      if (sc.played.length && Date.now() - sc.played[sc.played.length - 1].at > 6000) sc.played = [];
    },
    blow(sc, api) {
      const D = sc.dragon, U = sc.U;
      D.rings.push({ x: D.mouth[0], y: D.mouth[1], r: U * 1.4, vx: U * 6.5, vy: -U * 1.2, t: 0, life: 6, rot: -0.15 });
      for (let i = 0; i < 6; i++) bubble(sc, D.mouth[0] + U, D.mouth[1], U * (0.15 + Math.random() * 0.2), { z: 0.5 });
      api.play('ring');
    },
    tap(sc, x, y, api) {
      const U = sc.U, G = sc.gate, D = sc.dragon;
      for (const [i, g] of sc.geodes.entries()) {
        if (Math.abs(x - g.x) < g.s * 1.6 && y > g.y - g.s * 2.6 && y < g.y + g.s * 0.8) {
          g.glow = 1; api.play('geode', g.note);
          sc.played.push({ i, at: Date.now() });
          const seq = sc.played.slice(-5).map(p => p.i).join('');
          if (seq === '01234') { sc.played = []; this.bless(sc, api); }
          return true;
        }
      }
      for (const L of sc.floats) if (Math.abs(x - L.x) < U * 2.5 && Math.abs(y - (sc.surf - U * 1.4)) < U * 2.6) { L.bob = 1; api.ripple(L.x, sc.surf, 1); api.play('plip'); return true; }
      for (const s of sc.strands) {
        if (s.kind !== 'lantern') continue;
        const P = strandPts(s, sc.t), [tx, ty] = P[P.length - 1];
        if (Math.hypot(x - tx, y - ty) < U * 3.4) { s.glow = 1; s.bv += 0.5; api.play('lantern'); api.attract(tx, ty, 8, 'glow'); return true; }
      }
      if (Math.hypot(x - D.x, y - (D.base - D.k * 2.2)) < D.k * 1.6) { D.next = 10; this.blow(sc, api); return true; }
      const dG = Math.hypot(x - G.cx, y - G.cy);
      if (dG > G.Ri * 0.9 && dG < G.Ro * 1.25 && y < G.cy + G.Ro) { G.glow = 1; api.play('gate'); api.procession('gate', 6); return true; }
      if (y > sc.floor(x) - U) { for (let i = 0; i < 3; i++) sc.glows.push({ x: x + (Math.random() - 0.5) * U * 4, y: sc.floor(x) + U * 0.4, t: -i * 0.25, s: 1 }); api.play('sandglow'); api.scare(x, y, U * 6); return true; }
      return false;
    },
    bless(sc, api) {
      sc.gate.glow = 1.6;
      for (const s of sc.strands) if (s.kind === 'lantern') s.glow = 1;
      for (const g of sc.geodes) g.glow = 1.2;
      for (let i = 0; i < 24; i++) sc.glows.push({ x: sc.ix0 + Math.random() * sc.iw, y: 0, t: -Math.random() * 1.5, s: 1.3 });
      for (const g of sc.glows) if (!g.y) g.y = sc.floor(g.x) + sc.U * 0.4;
      api.play('blessing');
      api.party();
      if (api.ready('moon')) { api.use('moon', 12 * 3600e3); setTimeout(() => api.pearl(sc.gate.cx, sc.gate.cy, 30 + Math.floor(Math.random() * 21), 'legendary'), 900); }
    },
  };

  /* ======================================================================
     Building and drawing a scene
     ====================================================================== */
  function build(id, W, H, dpr, opts = {}) {
    const E = ENVS[id] || ENVS.bowl;
    const sc = { id, W, H, dpr, U: Math.sqrt(W * H) / 100, t: 0, props: [], pois: [], strands: [], bubbles: [], pops: [], bubblers: [], rings: [], dark: 0, target: null, gl: !!opts.gl };
    sc.inWater = (x, y) => x > sc.ix0 && x < sc.ix1 && y > sc.surf && y < sc.iy1;
    E.layout(sc);
    // plants at the back sink into the water's colour; plants at the front fall into shadow
    if (sc.depthCol) for (const s of sc.strands) {
      if (s.layer === 'back' && s.kind !== 'red') { s.col = mix(s.col, sc.depthCol, s.kind === 'kelp' ? 0.18 : 0.3); s.col2 = mix(s.col2, sc.depthCol, 0.35); if (s.tip) s.tip = mix(s.tip, sc.depthCol, 0.25); }
    }
    sc._layers = { back: strandsIn(sc, 'back'), mid: strandsIn(sc, 'mid'), front: strandsIn(sc, 'front') };
    const paint = fn => { const cv = mkCanvas(W * dpr, H * dpr), x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.lineJoin = 'round'; fn(x); return cv; };
    sc.bg = paint(x => E.paintBg(x, sc));
    if (E.paintMid) sc.mid = paint(x => E.paintMid(x, sc));
    sc.fg = paint(x => E.paintFg(x, sc));
    return sc;
  }
  function step(sc, dt, t, api) {
    sc.t = t;
    const E = ENVS[sc.id];
    for (const b of sc.bubblers) {
      b.acc += dt * b.rate;
      while (b.acc >= 1) { b.acc -= 1; bubble(sc, b.x + (Math.random() - 0.5) * b.spread, b.y, sc.U * (b.rmin + Math.random() * (b.rmax - b.rmin)), { z: b.z }); }
    }
    stepBubbles(sc, dt);
    for (const s of sc.strands) stepStrand(s, dt);
    // planted tanks: now and then a tiny bubble of oxygen beads off a leaf tip and rises
    if (sc.pearling && Math.random() < dt * sc.pearling) {
      const s = sc.strands[Math.floor(Math.random() * sc.strands.length)];
      if (s && s.kind !== 'lantern' && s.layer !== 'front') { const P = strandPts(s, t), [px, py] = P[Math.max(1, P.length - 1 - Math.floor(Math.random() * 3))]; bubble(sc, px, py, sc.U * (0.1 + Math.random() * 0.12), { vy: sc.U * 1.2, wob: sc.U * 0.3, z: 0.6 }); }
    }
    if (sc.motes) for (const m of sc.motes) { m.x += Math.sin(t * 0.2 + m.ph) * sc.U * 0.15 * dt; m.y += (Math.sin(t * 0.13 + m.ph * 2) * 0.1 + 0.04) * sc.U * dt; if (m.y > sc.floor(clamp(m.x, sc.ix0, sc.ix1))) m.y = sc.surf + sc.U; }
    if (E.step) E.step(sc, dt, t, api);
  }
  /* ---------- Starfall Observatory: a drowned stargazer's tower under a broken glass dome ----------
     A brass orrery turns in the middle of the room (its meridian ring a hoop to swim through, its planets
     wheeling round a little sun), a great telescope on the right sweeps the sky and, when touched, finds a
     shooting star, a celestial globe turns by the glass, and seven star-stones set in the floor make a
     constellation (the Great Carp): touch them one after another along its line, from either end, and the
     sky falls in stars. That is its treasure, back twelve hours after it is given. */
  function brassLG(c, x0, y0, x1, y1, k = 0) {
    return lg(c, x0, y0, x1, y1, [[0, mix('#4a3010', '#000000', k)], [0.32, mix('#c8963e', '#000000', k)], [0.5, mix('#fff1c4', '#000000', k * 0.7)], [0.68, mix('#d6a84e', '#000000', k)], [1, mix('#3a240c', '#000000', k)]]);
  }
  function starPath(c, x, y, r, n = 4, inner = 0.34, rot = -Math.PI / 2) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU, R = i % 2 ? r * inner : r; if (i) c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); else c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
    c.closePath();
  }
  // the Great Carp, across the middle of the floor: [across, depth into the sand]
  const CARP = [[0.425, 0.62], [0.47, 0.3], [0.52, 0.52], [0.57, 0.28], [0.615, 0.6], [0.66, 0.36], [0.705, 0.66]];
  const PLANETS = [
    { k: 0.42, size: 0.07, col: '#cfd6ff', spd: 1.6, ph: 0.4 },
    { k: 0.6, size: 0.1, col: '#ff9a6a', spd: 1.05, ph: 2.2 },
    { k: 0.8, size: 0.13, col: '#e8d08a', spd: 0.7, ph: 4.1, ring: true },
    { k: 0.98, size: 0.09, col: '#7ae0d0', spd: 0.48, ph: 5.6, moon: true },
  ];
  ENVS.observatory = {
    layout(sc) {
      interior(sc, { l: 2.6, r: 2.6, t: 3.2, b: 3.8, air: 0.08 });
      floorFn(sc, 0.855, 0.01, 61, [{ u: 0.29, w: 0.1, h: 0.018 }, { u: 0.8, w: 0.09, h: 0.016 }]);
      swimBox(sc);
      const U = sc.U, r = rng(62);
      const R = Math.min(sc.ih * 0.21, sc.iw * 0.12), ox = X(sc, 0.29);
      sc.orrery = { x: ox, y: Y(sc, 0.47), R, base: sc.floor(ox), spin: 0, boost: 0, glow: 0 };
      const tx = X(sc, 0.81), tb = sc.floor(tx);
      sc.scope = { x: tx, base: tb, px: tx, py: tb - sc.ih * 0.24, L: Math.min(sc.iw * 0.27, sc.ih * 0.62), a0: -2.42, a: -2.42, av: 0, glow: 0, aim: 0 };
      const gx = X(sc, 0.075);
      sc.globe = { x: gx, y: sc.floor(gx) - U * 5.2, r: clamp(sc.ih * 0.07, U * 3.2, U * 6), rot: 0, spin: 0 };
      sc.cons = { stars: CARP.map(([u, d], i) => { const x = X(sc, u); return { i, x, y: sc.floor(x) + (sc.iy1 - sc.floor(x)) * d, r: U * (0.7 + (i % 3 === 1 ? 0.25 : 0)), lit: 0, glow: 0, tw: 0 }; }), chain: [], at: 0, fall: 0 };
      sc.shooters = []; sc.sparks = [];
      sc.nextShoot = 8 + Math.random() * 10;
      sc.twinkles = Array.from({ length: 36 }, () => ({ x: sc.ix0 + Math.random() * sc.iw, y: sc.iy0 + Math.random() * sc.ih * 0.62, s: 0.4 + Math.random() * 0.8, ph: Math.random() * TAU, f: 0.6 + Math.random() * 1.6 }));
      addMotes(sc, 46);
      // violet sea grass in the corners, a teal fan or two by the glass
      const grass = (u0, u1, n, h0, h1, layer) => { for (let i = 0; i < n; i++) { const x = X(sc, u0 + r() * (u1 - u0)); sc.strands.push(strand({ kind: 'reed', x, y: sc.floor(x) + U * 0.5, len: sc.ih * (h0 + r() * (h1 - h0)), w: U * (1.1 + r() * 0.5), n: 9, col: '#8a6ae0', col2: '#2a1c5c', tip: '#e2d4ff', layer, sway: 0.16, spd: 0.5 + r() * 0.3 })); } };
      grass(0.0, 0.12, 6, 0.3, 0.55, 'back');
      grass(0.9, 1.0, 5, 0.28, 0.5, 'back');
      grass(0.15, 0.2, 2, 0.16, 0.26, 'mid');
      for (const u of [0.015, 0.985]) { const x = X(sc, u); sc.strands.push(strand({ kind: 'fan', x, y: sc.floor(x) + U, len: sc.ih * 0.2, w: U * 2.4, n: 5, col: '#5fc8b8', col2: '#1d4c50', layer: 'front', sway: 0.06, spd: 0.4 })); }
      const O = sc.orrery, S = sc.scope;
      sc.pois.push(
        { kind: 'through', path: [[ox - R * 1.9, O.y + U * 2], [ox, O.y], [ox + R * 1.9, O.y - U]], z0: 0.85, z1: 0.2 },
        { kind: 'through', path: [[ox + R * 1.9, O.y - U * 3], [ox, O.y + U], [ox - R * 1.9, O.y]], z0: 0.85, z1: 0.2 },
        { kind: 'gather', x: ox, y: O.y, z: 0.45, port: O },
        { kind: 'gather', x: S.px + Math.cos(S.a0) * S.L * 1.05, y: S.py + Math.sin(S.a0) * S.L * 1.05, z: 0.4, port: S },
        { kind: 'perch', x: S.px + Math.cos(S.a0) * S.L * 0.55, y: S.py + Math.sin(S.a0) * S.L * 0.55 - U * 2.6, z: 0.55 },
        { kind: 'perch', x: ox, y: O.y - R * 1.28, z: 0.6 },
        { kind: 'hide', x: X(sc, 0.05), y: sc.floor(X(sc, 0.05)) - U * 3, z: 0.92 },
        { kind: 'hide', x: X(sc, 0.95), y: sc.floor(X(sc, 0.95)) - U * 3, z: 0.92 },
        { kind: 'hide', x: tx - U * 6, y: tb - U * 2, z: 0.9 },
        { kind: 'ride', x: X(sc, 0.955), y: sc.floor(X(sc, 0.955)) - U * 3, z: 0.8 },
        { kind: 'ride', x: X(sc, 0.135), y: sc.floor(X(sc, 0.135)) - U * 3, z: 0.8 },
        { kind: 'nibble', x: ox + R * 0.4, y: sc.floor(ox) - U * 1.4, z: 0.7 },
      );
      for (const u of [0.135, 0.955]) sc.bubblers.push({ x: X(sc, u), y: sc.floor(X(sc, u)) - U * 0.4, rate: 2.4, spread: U * 0.4, rmin: 0.12, rmax: 0.3, acc: Math.random(), z: 0.9 });
      sc.occluders = [{ x0: ox - R * 0.3, x1: ox + R * 0.3, y0: O.y + R * 1.05, y1: O.base }];
      // what a decoration must leave clear: the orrery's foot, the telescope's tripod, the globe, the star-stones
      sc.keep = [
        { x0: ox - R * 0.55, y0: O.y + R, x1: ox + R * 0.55, y1: O.base + U * 1.5 },
        { x0: tx - U * 9, y0: S.py, x1: tx + U * 7, y1: tb + U },
        { x0: sc.globe.x - sc.globe.r * 1.4, y0: sc.globe.y - sc.globe.r * 1.3, x1: sc.globe.x + sc.globe.r * 1.4, y1: sc.floor(gx) + U },
        ...sc.cons.stars.map(s => ({ x0: s.x - U * 2.2, y0: s.y - U * 2.2, x1: s.x + U * 2.2, y1: s.y + U * 1.6 })),
      ];
      sc.dark = 0.55;
      sc.depthCol = '#2a2466';
      sc.tint = { far: 'rgba(30,18,80,0.5)', near: 'rgba(40,30,110,0.14)' };
      sc.onBrush = (x, y, rr) => { for (const s of sc.cons.stars) if (Math.abs(x - s.x) < rr + U && Math.abs(y - s.y) < rr + U * 3) s.tw = 1; };
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(93), cx = X(sc, 0.5);
      waterFill(c, sc, [[0, '#3c3a8a'], [0.4, '#1c1650'], [1, '#08061c']], '#2a2860');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.iy0, sc.iw, sc.ih); c.clip();
      // the night through the dome: a nebula, a scatter of stars, the Milky Way's dust
      for (const [u, v, rad, col, a] of [[0.62, 0.22, 0.42, '120,80,220', 0.22], [0.4, 0.34, 0.3, '60,170,200', 0.14], [0.78, 0.4, 0.26, '220,90,170', 0.12], [0.2, 0.18, 0.28, '90,110,230', 0.16]]) {
        const x = X(sc, u), y = Y(sc, v), R = sc.iw * rad;
        c.fillStyle = rg(c, x, y, 0, x, y, R, [[0, `rgba(${col},${a})`], [1, `rgba(${col},0)`]]); c.fillRect(sc.ix0, sc.iy0, sc.iw, sc.ih);
      }
      c.save(); c.translate(cx, Y(sc, 0.3)); c.rotate(-0.42);
      for (let i = 0; i < 260; i++) { const x = (r() - 0.5) * sc.iw * 1.3, y = (r() + r() + r() - 1.5) * sc.ih * 0.08; circle(c, x, y, r() * U * 0.08 + 0.25); c.fillStyle = `rgba(220,215,255,${0.1 + r() * 0.25})`; c.fill(); }
      c.restore();
      for (let i = 0; i < 170; i++) { circle(c, sc.ix0 + r() * sc.iw, sc.iy0 + r() * sc.ih * 0.75, r() * U * 0.09 + 0.3); c.fillStyle = `rgba(235,230,255,${0.2 + r() * 0.55})`; c.fill(); }
      for (let i = 0; i < 9; i++) { const x = sc.ix0 + r() * sc.iw, y = sc.iy0 + r() * sc.ih * 0.6, s = U * (0.5 + r() * 0.6); starPath(c, x, y, s, 4, 0.22); c.fillStyle = 'rgba(255,250,235,0.55)'; c.fill(); circle(c, x, y, s * 0.8); c.fillStyle = rg(c, x, y, 0, x, y, s * 0.8, [[0, 'rgba(255,245,220,0.35)'], [1, 'rgba(255,245,220,0)']]); c.fill(); }
      // the dome: ribs of green-bronze meeting high above, rings across them, panes of old glass, two broken
      const ay = sc.iy0 - sc.ih * 0.55, fy = Y(sc, 0.8);
      const panes = new Path2D(); panes.rect(sc.ix0, sc.iy0, sc.iw, fy - sc.iy0);
      c.fillStyle = 'rgba(150,190,255,0.05)'; c.fill(panes);
      const ribU = [-0.12, 0.04, 0.17, 0.3, 0.42, 0.58, 0.7, 0.83, 0.96, 1.12];
      const rib = u => { const x0 = X(sc, u), k = (u - 0.5) * 1.6; return [[x0, fy], [x0 + (x0 - cx) * 0.25 + k * U, lerp(fy, ay, 0.5)], [cx + (x0 - cx) * 0.05, ay]]; };
      c.lineCap = 'round';
      for (const u of ribU) {
        const P = rib(u);
        for (const [w, col] of [[1.6, 'rgba(10,26,30,0.9)'], [1.1, '#2c5a52'], [0.45, 'rgba(140,220,190,0.35)']]) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); c.quadraticCurveTo(P[1][0], P[1][1], P[2][0], P[2][1]); c.strokeStyle = col; c.lineWidth = U * w; c.stroke(); }
      }
      for (const v of [0.12, 0.34, 0.56]) {
        const y = lerp(fy, sc.iy0, v * 1.4) , rx = sc.iw * (0.78 - v * 0.42);
        for (const [w, col] of [[1.2, 'rgba(10,26,30,0.85)'], [0.8, '#2c5a52'], [0.3, 'rgba(140,220,190,0.3)']]) { c.beginPath(); c.ellipse(cx, y + U * 6, rx, U * 6, 0, Math.PI * 1.02, Math.PI * 1.98); c.strokeStyle = col; c.lineWidth = U * w; c.stroke(); }
      }
      // long reflections on the old glass, and two panes smashed in (sharp edges catching the light)
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const [u, v] of [[0.22, 0.25], [0.64, 0.12]]) { c.beginPath(); c.moveTo(X(sc, u), Y(sc, v)); c.lineTo(X(sc, u + 0.05), Y(sc, v)); c.lineTo(X(sc, u - 0.02), Y(sc, v + 0.3)); c.lineTo(X(sc, u - 0.06), Y(sc, v + 0.3)); c.closePath(); c.fillStyle = 'rgba(200,220,255,0.04)'; c.fill(); }
      c.restore();
      for (const [u, v, s] of [[0.5, 0.2, 1], [0.12, 0.42, 0.8]]) {
        const x = X(sc, u), y = Y(sc, v), R = U * 6 * s;
        c.beginPath();
        for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, k = i % 2 ? 0.45 + r() * 0.2 : 0.9 + r() * 0.2; c.lineTo(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k * 0.8); }
        c.closePath(); c.fillStyle = 'rgba(20,14,60,0.12)'; c.fill();
        c.strokeStyle = 'rgba(220,235,255,0.28)'; c.lineWidth = Math.max(0.8, U * 0.1); c.stroke();
        for (let i = 0; i < 5; i++) { const a = r() * TAU; c.beginPath(); c.moveTo(x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.72); c.lineTo(x + Math.cos(a) * R * (1.5 + r()), y + Math.sin(a) * R * (1.2 + r() * 0.6)); c.strokeStyle = 'rgba(210,230,255,0.18)'; c.lineWidth = 1; c.stroke(); }
      }
      // the tower's curved wall below the dome: dressed stone, bookshelves and an arched window
      const wt = fy, wb = Y(sc, 0.9);
      c.fillStyle = lg(c, 0, wt, 0, wb, [[0, '#2a2650'], [1, '#141030']]); c.fillRect(sc.ix0, wt, sc.iw, wb - wt);
      c.fillStyle = 'rgba(200,170,110,0.5)'; c.fillRect(sc.ix0, wt - U * 0.5, sc.iw, U * 0.5);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(sc.ix0, wt, sc.iw, U * 0.4);
      for (const [u0, u1] of [[0.43, 0.56], [0.88, 1.0]]) {
        const x0 = X(sc, u0), x1 = X(sc, u1), sh = (wb - wt) / 3;
        c.fillStyle = '#1a1230'; c.fillRect(x0, wt + U * 0.6, x1 - x0, wb - wt);
        for (let row = 0; row < 3; row++) {
          let x = x0 + U * 0.4; const y1 = wt + U * 0.6 + sh * (row + 1) - U * 0.3;
          while (x < x1 - U * 0.8) { const w = U * (0.5 + r() * 0.5), h = sh * (0.55 + r() * 0.35), lean = r() < 0.12 ? 0.25 : 0; c.save(); c.translate(x, y1); c.rotate(lean); c.fillStyle = ['#6a2e3a', '#2e4a6a', '#5a4a24', '#2e5a44', '#4a2e5a', '#7a5a2e'][Math.floor(r() * 6)]; c.fillRect(0, -h, w, h); c.fillStyle = 'rgba(230,200,120,0.35)'; c.fillRect(0, -h * 0.8, w, U * 0.12); c.restore(); x += w + U * 0.08 + lean * U * 2; }
          c.fillStyle = '#3a2a1a'; c.fillRect(x0, y1, x1 - x0, U * 0.35);
        }
      }
      c.restore();
      paintSand(c, sc, { seed: 63, top: '#7a70b0', mid: '#463e7a', bot: '#16123a', crest: 'rgba(220,210,255,0.3)', specks: ['rgba(230,220,255,0.6)', 'rgba(170,150,230,0.45)', 'rgba(255,240,200,0.7)', 'rgba(20,14,50,0.4)'], pebbles: 18, pebCols: ['#8a80c0', '#5a5090', '#c8b8f0', '#3a3466'] });
      // the constellation's grooves in the floor
      const Ss = sc.cons.stars;
      c.save(); c.lineCap = 'round';
      for (let i = 0; i < Ss.length - 1; i++) { const a = Ss[i], b = Ss[i + 1]; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.strokeStyle = 'rgba(10,6,30,0.45)'; c.lineWidth = U * 0.5; c.stroke(); c.strokeStyle = 'rgba(210,190,120,0.35)'; c.lineWidth = U * 0.16; c.stroke(); }
      c.restore();
      for (const s of Ss) {
        ellipse(c, s.x, s.y + s.r * 0.2, s.r * 2, s.r * 1.1); c.fillStyle = 'rgba(8,4,24,0.5)'; c.fill();
        ellipse(c, s.x, s.y, s.r * 1.7, s.r * 0.95); c.fillStyle = brassLG(c, s.x - s.r * 1.7, s.y, s.x + s.r * 1.7, s.y, 0.2); c.fill();
        ellipse(c, s.x, s.y - s.r * 0.05, s.r * 1.1, s.r * 0.6); c.fillStyle = '#251c56'; c.fill();
        starPath(c, s.x, s.y - s.r * 0.05, s.r * 0.9, 4, 0.3); c.fillStyle = 'rgba(200,190,255,0.55)'; c.fill();
      }
    },
    paintMid(c, sc) {
      const U = sc.U, O = sc.orrery, { x: ox, y: oy, R } = O;
      // the orrery's column: claw feet, a fluted shaft, a collar of gears, the fork that holds the great ring
      const fb = O.base, top = oy + R * 1.02;
      c.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(c, ox, fb + U * 0.4, R * 0.62, U * 1.2); c.fill();
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(ox + s * R * 0.12, fb - U * 2.2); c.quadraticCurveTo(ox + s * R * 0.42, fb - U * 2.4, ox + s * R * 0.5, fb); c.lineTo(ox + s * R * 0.36, fb); c.quadraticCurveTo(ox + s * R * 0.3, fb - U * 1.2, ox + s * R * 0.05, fb - U * 1.1); c.closePath(); c.fillStyle = brassLG(c, ox - R * 0.5, 0, ox + R * 0.5, 0, 0.25); c.fill(); }
      c.fillStyle = brassLG(c, ox - R * 0.3, 0, ox + R * 0.3, 0, 0.1); c.fillRect(ox - R * 0.28, fb - U * 3, R * 0.56, U * 1.1);
      const sw = R * 0.11;
      c.fillStyle = brassLG(c, ox - sw, 0, ox + sw, 0); c.fillRect(ox - sw, top, sw * 2, fb - U * 3 - top);
      c.strokeStyle = 'rgba(60,36,10,0.55)'; c.lineWidth = Math.max(0.7, U * 0.1);
      for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(ox + k * sw * 0.38, top); c.lineTo(ox + k * sw * 0.38, fb - U * 3); c.stroke(); }
      const gear = (x, y, rr, n, col) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, R2 = i % 2 ? rr * 0.82 : rr; c.lineTo(x + Math.cos(a) * R2, y + Math.sin(a) * R2); } c.closePath(); c.fillStyle = col; c.fill(); circle(c, x, y, rr * 0.3); c.fillStyle = '#2a1a08'; c.fill(); };
      gear(ox - sw * 1.6, top + R * 0.3, R * 0.15, 10, '#b8863a'); gear(ox + sw * 1.5, top + R * 0.42, R * 0.11, 8, '#d6a84e');
      c.beginPath(); c.moveTo(ox - R * 0.14, top + U); c.lineTo(ox - R * 0.06, top - R * 0.12); c.lineTo(ox + R * 0.06, top - R * 0.12); c.lineTo(ox + R * 0.14, top + U); c.closePath(); c.fillStyle = brassLG(c, ox - R * 0.14, 0, ox + R * 0.14, 0); c.fill();
      // the great meridian ring, engraved with degrees
      circle(c, ox, oy, R); c.strokeStyle = '#2a1a08'; c.lineWidth = U * 1.25; c.stroke();
      circle(c, ox, oy, R); c.strokeStyle = brassLG(c, ox - R, oy - R, ox + R, oy + R); c.lineWidth = U * 0.95; c.stroke();
      c.strokeStyle = 'rgba(60,36,10,0.7)'; c.lineWidth = Math.max(0.6, U * 0.08);
      for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, k = i % 6 ? 0.25 : 0.45; c.beginPath(); c.moveTo(ox + Math.cos(a) * (R - U * k), oy + Math.sin(a) * (R - U * k)); c.lineTo(ox + Math.cos(a) * (R + U * k), oy + Math.sin(a) * (R + U * k)); c.stroke(); }
      circle(c, ox, oy, R + U * 0.62); c.strokeStyle = 'rgba(255,240,190,0.3)'; c.lineWidth = Math.max(0.6, U * 0.1); c.stroke();
      // the back half of the horizon ring (the front half crosses in front of the planets: see mid)
      c.beginPath(); c.ellipse(ox, oy, R * 1.12, R * 0.3, 0, Math.PI, TAU); c.strokeStyle = brassLG(c, ox - R, 0, ox + R, 0, 0.35); c.lineWidth = U * 0.6; c.stroke();
      // a finial: a small brass star on top
      starPath(c, ox, oy - R - U * 1.4, U * 1.3, 5, 0.45); c.fillStyle = brassLG(c, ox - U, oy - R - U * 2.6, ox + U, oy - R); c.fill();
      // the telescope's tripod, its brass mount, and a heap of star charts and books at its feet
      const S = sc.scope, { x: tx, base: tb, px, py } = S;
      c.lineCap = 'round';
      for (const [dx, w] of [[-0.75, 0.9], [0.62, 0.9], [-0.05, 0.75]]) {
        const fx = tx + dx * sc.ih * 0.13;
        c.beginPath(); c.moveTo(px, py + U); c.lineTo(fx, tb + U * 0.3); c.strokeStyle = '#2a1608'; c.lineWidth = U * (w + 0.35); c.stroke();
        c.strokeStyle = lg(c, px, py, fx, tb, [[0, '#8a5a2a'], [1, '#4a2a10']]); c.lineWidth = U * w; c.stroke();
        circle(c, fx, tb + U * 0.2, U * 0.55); c.fillStyle = '#c8963e'; c.fill();
      }
      c.beginPath(); c.moveTo(tx - sc.ih * 0.075, tb - sc.ih * 0.09); c.lineTo(tx + sc.ih * 0.065, tb - sc.ih * 0.095); c.strokeStyle = '#6a4220'; c.lineWidth = U * 0.4; c.stroke();
      circle(c, px, py, U * 1.7); c.fillStyle = brassLG(c, px - U * 1.7, py, px + U * 1.7, py); c.fill();
      gear(px, py, U * 1.2, 12, '#a8792e');
      const bx = tx - U * 6.5, by = tb;
      for (let i = 0; i < 4; i++) { const w = U * (5.2 - i * 0.7), h = U * 0.95; c.save(); c.translate(bx + (i % 2 ? U * 0.4 : -U * 0.2), by - h * (i + 0.5)); c.rotate((i % 2 ? 0.06 : -0.05)); c.fillStyle = ['#5a2a34', '#2a4060', '#4a3a1a', '#2c4a3a'][i]; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = '#e8dcc0'; c.fillRect(-w / 2 + U * 0.2, -h / 2 + U * 0.15, w - U * 0.5, h - U * 0.3); c.fillStyle = ['#5a2a34', '#2a4060', '#4a3a1a', '#2c4a3a'][i]; c.fillRect(-w / 2, -h / 2, U * 0.4, h); c.fillStyle = 'rgba(230,200,120,0.6)'; c.fillRect(-w / 2 + U * 0.1, -h * 0.2, U * 0.2, h * 0.4); c.restore(); }
      for (let i = 0; i < 2; i++) { const x = bx + U * (3.6 + i * 1.6), y = by - U * (0.5 + i * 0.2); c.save(); c.translate(x, y); c.rotate(-0.15 + i * 0.3); c.fillStyle = lg(c, 0, -U * 0.5, 0, U * 0.5, [[0, '#f0e4c8'], [1, '#b8a47a']]); c.fillRect(-U * 2.2, -U * 0.45, U * 4.4, U * 0.9); ellipse(c, U * 2.2, 0, U * 0.3, U * 0.45); c.fillStyle = '#d8c8a0'; c.fill(); c.strokeStyle = '#8a2a2a'; c.lineWidth = U * 0.18; c.beginPath(); c.moveTo(-U * 0.3, -U * 0.45); c.lineTo(-U * 0.3, U * 0.45); c.stroke(); c.restore(); }
    },
    paintFg(c, sc) {
      const U = sc.U, ring = frameRing(c, sc);
      // walnut, with brass let into it
      c.fillStyle = lg(c, 0, 0, sc.W, sc.H, [[0, '#4a2c1a'], [0.5, '#2e1a0e'], [1, '#1c0e06']]); c.fill(ring, 'evenodd');
      grain(c, sc, ring, ['rgba(255,220,170,0.05)', 'rgba(0,0,0,0.12)', 'rgba(255,200,150,0.04)'], 64);
      const gold = '#d9b25e', i1 = U * 0.8, i2 = U * 0.34;
      c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.3); c.strokeRect(i1, i1, sc.W - i1 * 2, sc.H - i1 * 2);
      c.lineWidth = Math.max(1, U * 0.16); c.strokeRect(sc.ix0 - i2, sc.iy0 - i2, sc.iw + i2 * 2, sc.ih + i2 * 2);
      // a scale of degrees along the bottom rail, as on an astrolabe's rim
      const by = sc.iy1 + (sc.H - sc.iy1) * 0.42;
      c.strokeStyle = 'rgba(217,178,94,0.75)'; c.lineWidth = Math.max(0.7, U * 0.1);
      for (let x = U * 6, i = 0; x < sc.W - U * 6; x += U * 0.9, i++) { const h = i % 10 === 0 ? U * 1.1 : i % 5 === 0 ? U * 0.75 : U * 0.4; c.beginPath(); c.moveTo(x, by); c.lineTo(x, by + h); c.stroke(); }
      // compass roses in the corners
      const rose = (x, y) => {
        circle(c, x, y, U * 1.9); c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.16); c.stroke();
        starPath(c, x, y, U * 1.7, 4, 0.25); c.fillStyle = brassLG(c, x - U * 2, y - U * 2, x + U * 2, y + U * 2); c.fill();
        starPath(c, x, y, U * 1.05, 4, 0.3, -Math.PI / 4); c.fillStyle = 'rgba(255,240,200,0.6)'; c.fill();
      };
      const cx0 = sc.ix0 / 2, cy0 = sc.iy0 / 2, cx1 = sc.ix1 + (sc.W - sc.ix1) / 2, cy1 = sc.iy1 + (sc.H - sc.iy1) / 2;
      rose(cx0, cy0); rose(cx1, cy0); rose(cx0, cy1); rose(cx1, cy1);
      // the crest at the top: the sun, a crescent moon and a star, on a brass arc
      const mx = sc.W / 2, my = sc.iy0 / 2;
      c.beginPath(); c.arc(mx, my + U * 7, U * 8.4, Math.PI * 1.22, Math.PI * 1.78); c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.22); c.stroke();
      circle(c, mx, my, U * 1.25); c.fillStyle = lg(c, 0, my - U, 0, my + U, [[0, '#fff0c0'], [1, '#b8903c']]); c.fill();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(mx + Math.cos(a) * U * 1.5, my + Math.sin(a) * U * 1.5); c.lineTo(mx + Math.cos(a) * U * (i % 2 ? 1.9 : 2.3), my + Math.sin(a) * U * (i % 2 ? 1.9 : 2.3)); c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.16); c.stroke(); }
      circle(c, mx - U * 5.2, my, U * 0.95); c.fillStyle = '#e8d8a0'; c.fill(); circle(c, mx - U * 4.8, my - U * 0.25, U * 0.8); c.fillStyle = '#2e1a0e'; c.fill();
      starPath(c, mx + U * 5.2, my, U * 1.05, 5, 0.42); c.fillStyle = '#e8d8a0'; c.fill();
      glass(c, sc, { sheen: 0.05 });
      frameBevel(c, sc, 'rgba(255,230,190,0.3)', 'rgba(10,4,0,0.7)');
    },
    back(c, sc, t) {
      const U = sc.U;
      shafts(c, sc, t, { n: 3, col: '#cfc8ff', alpha: 0.06, w: 4, spread: 1.8, slant: 0.05, seed: 6, u0: 0.35, u1: 0.65 });
      drawCaustics(c, sc, t * 0.5, sc.sandPath, 0.07);
      c.save(); c.globalCompositeOperation = 'lighter';
      // stars twinkling beyond the glass
      for (const s of sc.twinkles) { const a = Math.max(0, Math.sin(t * s.f + s.ph)); if (a < 0.3) continue; const k = (a - 0.3) / 0.7, R = U * 0.5 * s.s * (0.6 + k); starPath(c, s.x, s.y, R, 4, 0.2); c.fillStyle = `rgba(255,250,235,${0.5 * k})`; c.fill(); }
      // shooting stars
      for (const S of sc.shooters) {
        const k = S.t / S.life, a = Math.sin(Math.PI * Math.min(1, k * 1.2)) * S.b, hx = S.x, hy = S.y, tx = hx - S.vx * 0.22, ty = hy - S.vy * 0.22;
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.strokeStyle = lg(c, tx, ty, hx, hy, [[0, 'rgba(255,240,220,0)'], [1, `rgba(255,246,230,${a})`]]); c.lineWidth = Math.max(1, U * 0.28); c.lineCap = 'round'; c.stroke();
        circle(c, hx, hy, U * 1.1); c.fillStyle = rg(c, hx, hy, 0, hx, hy, U * 1.1, [[0, `rgba(255,250,240,${a})`], [1, 'rgba(255,250,240,0)']]); c.fill();
      }
      c.restore();
      drawLayer(c, sc, t, 'back');
      c.save(); c.globalCompositeOperation = 'lighter';
      // the constellation: lit stones, the lines between lit neighbours, the next one along breathing
      const C = sc.cons, Ss = C.stars, next = this.nextStars(sc);
      for (let i = 0; i < Ss.length - 1; i++) { const a = Ss[i], b = Ss[i + 1], g = Math.min(a.glow, b.glow); if (g > 0.02) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.strokeStyle = `rgba(230,210,255,${g * 0.75})`; c.lineWidth = U * (0.25 + g * 0.25); c.lineCap = 'round'; c.stroke(); } }
      for (const s of Ss) {
        const hint = next.includes(s.i) ? 0.18 + 0.18 * Math.sin(t * 4) : 0, g = Math.max(s.glow, s.tw * 0.6, hint);
        if (g < 0.02) continue;
        circle(c, s.x, s.y, s.r * (3 + g * 3)); c.fillStyle = rg(c, s.x, s.y, 0, s.x, s.y, s.r * (3 + g * 3), [[0, `rgba(210,190,255,${0.45 * g})`], [1, 'rgba(210,190,255,0)']]); c.fill();
        starPath(c, s.x, s.y - s.r * 0.05, s.r * (0.9 + g * 0.6), 4, 0.28); c.fillStyle = `rgba(255,250,240,${0.4 + g * 0.6})`; c.fill();
      }
      drawMotes(c, sc, t, '210,200,255');
      c.restore();
      drawBubbles(c, sc, b => b.z > 0.8);
    },
    mid(c, sc, t) {
      const U = sc.U, O = sc.orrery, { x: ox, y: oy, R } = O;
      // the planets wheeling round the sun: those behind it first, then the sun, then those in front
      const pos = PLANETS.map(p => { const a = p.ph + O.spin * p.spd; return { p, a, x: ox + Math.cos(a) * R * p.k * 1.05, y: oy + Math.sin(a) * R * p.k * 0.3, front: Math.sin(a) > 0 }; });
      c.save(); c.strokeStyle = 'rgba(230,200,120,0.28)'; c.lineWidth = Math.max(0.6, U * 0.1);
      for (const p of PLANETS) { c.beginPath(); c.ellipse(ox, oy, R * p.k * 1.05, R * p.k * 0.3, 0, 0, TAU); c.stroke(); }
      c.restore();
      const planet = q => {
        const { p, x, y } = q, s = R * p.size;
        c.beginPath(); c.moveTo(ox, oy); c.lineTo(x, y); c.strokeStyle = brassLG(c, ox, oy - U, ox, oy + U, 0.2); c.lineWidth = Math.max(0.8, U * 0.22); c.stroke();
        if (p.ring) { c.beginPath(); c.ellipse(x, y, s * 1.9, s * 0.55, -0.25, Math.PI, TAU); c.strokeStyle = 'rgba(240,220,170,0.8)'; c.lineWidth = Math.max(1, s * 0.22); c.stroke(); }
        circle(c, x, y, s); c.fillStyle = rg(c, x - s * 0.4, y - s * 0.45, 0, x, y, s * 1.15, [[0, mix(p.col, '#ffffff', 0.55)], [0.55, p.col], [1, mix(p.col, '#100820', 0.6)]]); c.fill();
        if (p.ring) { c.beginPath(); c.ellipse(x, y, s * 1.9, s * 0.55, -0.25, 0, Math.PI); c.strokeStyle = 'rgba(250,230,180,0.9)'; c.lineWidth = Math.max(1, s * 0.22); c.stroke(); }
        if (p.moon) { const a = t * 1.6 + O.spin * 2, mx = x + Math.cos(a) * s * 2, my = y + Math.sin(a) * s * 0.7; circle(c, mx, my, s * 0.32); c.fillStyle = '#dcd8f0'; c.fill(); }
      };
      for (const q of pos) if (!q.front) planet(q);
      const g = O.glow, sr = R * 0.18;
      c.save(); c.globalCompositeOperation = 'lighter';
      circle(c, ox, oy, sr * (3.2 + g * 2.5)); c.fillStyle = rg(c, ox, oy, 0, ox, oy, sr * (3.2 + g * 2.5), [[0, `rgba(255,210,120,${0.4 + g * 0.4})`], [1, 'rgba(255,190,90,0)']]); c.fill();
      c.restore();
      circle(c, ox, oy, sr); c.fillStyle = rg(c, ox - sr * 0.3, oy - sr * 0.35, 0, ox, oy, sr * 1.1, [[0, '#fffbe8'], [0.45, '#ffd76a'], [1, '#d07a1e']]); c.fill();
      c.strokeStyle = 'rgba(255,230,150,0.7)'; c.lineWidth = Math.max(0.8, U * 0.12);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t * 0.3; c.beginPath(); c.moveTo(ox + Math.cos(a) * sr * 1.15, oy + Math.sin(a) * sr * 1.15); c.lineTo(ox + Math.cos(a) * sr * 1.55, oy + Math.sin(a) * sr * 1.55); c.stroke(); }
      for (const q of pos) if (q.front) planet(q);
      c.beginPath(); c.ellipse(ox, oy, R * 1.12, R * 0.3, 0, 0, Math.PI); c.strokeStyle = brassLG(c, ox - R, 0, ox + R, 0, 0.1); c.lineWidth = U * 0.6; c.stroke();
      // the telescope's tube, swinging on its mount
      const S = sc.scope, a = S.a, L = S.L, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      const r0 = U * 1.15, r1 = U * 2.15, back = L * 0.22;
      const p0 = [S.px - ca * back, S.py - sa * back], p1 = [S.px + ca * L, S.py + sa * L];
      c.beginPath(); c.moveTo(p0[0] + nx * r0, p0[1] + ny * r0); c.lineTo(p1[0] + nx * r1, p1[1] + ny * r1); c.lineTo(p1[0] - nx * r1, p1[1] - ny * r1); c.lineTo(p0[0] - nx * r0, p0[1] - ny * r0); c.closePath();
      c.fillStyle = brassLG(c, S.px + nx * r1, S.py + ny * r1, S.px - nx * r1, S.py - ny * r1, 0.05); c.fill();
      c.strokeStyle = 'rgba(40,24,6,0.6)'; c.lineWidth = Math.max(0.8, U * 0.12); c.stroke();
      for (const k of [0.15, 0.42, 0.7, 0.96]) { const bx = lerp(p0[0], p1[0], k), by = lerp(p0[1], p1[1], k), rr = lerp(r0, r1, k) * 1.12; c.beginPath(); c.moveTo(bx + nx * rr, by + ny * rr); c.lineTo(bx - nx * rr, by - ny * rr); c.strokeStyle = '#6a4416'; c.lineWidth = U * 0.55; c.stroke(); c.strokeStyle = 'rgba(255,236,180,0.5)'; c.lineWidth = U * 0.16; c.stroke(); }
      // the eyepiece, and the great lens, glinting
      c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p0[0] - ca * U * 2.2 + nx * U * 0.6, p0[1] - sa * U * 2.2 + ny * U * 0.6); c.strokeStyle = '#3a240c'; c.lineWidth = U * 1.1; c.stroke();
      c.beginPath(); c.ellipse(p1[0], p1[1], r1 * 0.42, r1 * 1.08, a, 0, TAU); c.fillStyle = rg(c, p1[0], p1[1], 0, p1[0], p1[1], r1, [[0, '#c8e0ff'], [0.6, '#3a5a8a'], [1, '#1a2440']]); c.fill();
      c.strokeStyle = '#e6c06a'; c.lineWidth = U * 0.35; c.stroke();
      const lg2 = 0.25 + 0.15 * Math.sin(t * 0.7) + S.glow;
      c.save(); c.globalCompositeOperation = 'lighter';
      circle(c, p1[0], p1[1], r1 * (1.6 + S.glow * 2)); c.fillStyle = rg(c, p1[0], p1[1], 0, p1[0], p1[1], r1 * (1.6 + S.glow * 2), [[0, `rgba(190,210,255,${0.3 * lg2})`], [1, 'rgba(190,210,255,0)']]); c.fill();
      c.restore();
      S.lens = p1;
      drawLayer(c, sc, t, 'mid');
      drawBubbles(c, sc, b => b.z <= 0.8);
    },
    front(c, sc, t) {
      const U = sc.U, G = sc.globe, { x, y, r: R } = G;
      // the celestial globe on its stand, turning: the stars of the sky on a deep blue sphere
      c.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(c, x, sc.floor(x) + U * 0.3, R * 0.9, U * 0.8); c.fill();
      c.fillStyle = brassLG(c, x - R * 0.5, 0, x + R * 0.5, 0, 0.15);
      c.beginPath(); c.moveTo(x - R * 0.55, sc.floor(x)); c.lineTo(x - R * 0.12, y + R * 1.05); c.lineTo(x + R * 0.12, y + R * 1.05); c.lineTo(x + R * 0.55, sc.floor(x)); c.closePath(); c.fill();
      circle(c, x, y, R); c.fillStyle = rg(c, x - R * 0.35, y - R * 0.4, 0, x, y, R * 1.1, [[0, '#4a5ab8'], [0.6, '#1c2470'], [1, '#0a0e34']]); c.fill();
      c.save(); circle(c, x, y, R); c.clip();
      const rot = G.rot;
      for (let i = 0; i < 46; i++) {
        const lon = (i * 2.39996) % TAU + rot, lat = Math.asin(((i * 0.618) % 1) * 2 - 1) * 0.9, z = Math.cos(lat) * Math.cos(lon);
        if (z < 0) continue;
        const px = x + Math.cos(lat) * Math.sin(lon) * R, py = y - Math.sin(lat) * R;
        circle(c, px, py, U * (0.08 + (i % 5 === 0 ? 0.1 : 0)) * (0.5 + z)); c.fillStyle = `rgba(255,240,200,${0.4 + z * 0.6})`; c.fill();
      }
      for (let k = 0; k < 6; k++) { const lon = (k / 6) * Math.PI + rot % Math.PI, sx = Math.sin(lon); c.beginPath(); c.ellipse(x, y, Math.abs(sx) * R + 0.01, R, 0, 0, TAU); c.strokeStyle = 'rgba(230,200,120,0.18)'; c.lineWidth = 1; c.stroke(); }
      c.beginPath(); c.ellipse(x, y, R, R * 0.25, 0, 0, TAU); c.strokeStyle = 'rgba(230,200,120,0.3)'; c.stroke();
      c.fillStyle = rg(c, x - R * 0.4, y - R * 0.5, 0, x - R * 0.4, y - R * 0.5, R * 0.7, [[0, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(x - R, y - R, R * 2, R * 2);
      c.restore();
      c.beginPath(); c.arc(x, y, R * 1.14, Math.PI * 0.62, Math.PI * 2.38); c.strokeStyle = brassLG(c, x - R, y - R, x + R, y + R); c.lineWidth = U * 0.5; c.stroke();
      c.beginPath(); c.ellipse(x, y, R * 1.25, R * 0.3, 0, 0, TAU); c.strokeStyle = brassLG(c, x - R, 0, x + R, 0, 0.1); c.lineWidth = U * 0.45; c.stroke();
      drawLayer(c, sc, t, 'front');
      surface(c, sc, t, sc.ix0, sc.ix1, '#d8d0ff');
      // sparks from a starfall drifting down through the water
      if (sc.sparks.length) {
        c.save(); c.globalCompositeOperation = 'lighter';
        for (const s of sc.sparks) { const a = Math.min(1, s.life - s.t) * 0.9; starPath(c, s.x, s.y, U * 0.45 * s.s, 4, 0.3, s.rot); c.fillStyle = `rgba(255,246,220,${a})`; c.fill(); }
        c.restore();
      }
    },
    // the star-stones that would carry the chain on (both ends, when it hasn't begun)
    nextStars(sc) {
      const ch = sc.cons.chain, n = sc.cons.stars.length;
      if (!ch.length) return [];
      if (ch.length === n) return [];
      const a = ch[0], b = ch[ch.length - 1], dir = ch.length > 1 ? Math.sign(b - a) : 0, out = [];
      if (dir >= 0 && b + 1 < n) out.push(b + 1);
      if (dir <= 0 && b - 1 >= 0) out.push(b - 1);
      return out;
    },
    shoot(sc, big) {
      const U = sc.U, x = sc.ix0 + sc.iw * (0.15 + Math.random() * 0.7), y = sc.iy0 + sc.ih * (0.04 + Math.random() * 0.25), sp = U * (26 + Math.random() * 18) * (big ? 1.2 : 1), ang = Math.PI * (0.12 + Math.random() * 0.14) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? 0 : Math.PI);
      const dir = Math.cos(ang) > 0 ? 1 : -1;
      sc.shooters.push({ x, y, vx: Math.abs(Math.cos(ang)) * sp * dir, vy: Math.abs(Math.sin(ang)) * sp, t: 0, life: 0.9 + Math.random() * 0.5, b: big ? 1 : 0.8 });
    },
    step(sc, dt, t, api) {
      const O = sc.orrery, S = sc.scope, G = sc.globe, C = sc.cons;
      O.boost = Math.max(0, O.boost - dt * 0.6); O.glow = Math.max(0, O.glow - dt * 0.5);
      O.spin += dt * (0.09 + O.boost);
      // the telescope eases toward where it is looking, on a spring
      const want = S.a0 + Math.sin(t * 0.05) * 0.05 + S.aim;
      S.av += ((want - S.a) * 5 - S.av * 2.2) * dt; S.a += S.av * dt;
      S.aim *= Math.max(0, 1 - dt * 0.15); S.glow = Math.max(0, S.glow - dt * 0.5);
      G.spin = Math.max(0, G.spin - dt * 0.8); G.rot += dt * (0.12 + G.spin * 2.5);
      for (const s of C.stars) { s.tw = Math.max(0, s.tw - dt * 1.2); s.glow += ((C.chain.includes(s.i) || C.fall > 0 ? 1 : 0) - s.glow) * Math.min(1, dt * 4); }
      if (C.chain.length && C.chain.length < C.stars.length && Date.now() - C.at > 9000) C.chain = [];
      if (C.fall > 0) { C.fall -= dt; if (Math.random() < dt * 9) this.shoot(sc, true); if (Math.random() < dt * 14 && sc.sparks.length < 70) sc.sparks.push({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + Math.random() * sc.ih * 0.2, vy: sc.U * (2 + Math.random() * 3), s: 0.6 + Math.random() * 0.8, rot: Math.random() * TAU, t: 0, life: 3 + Math.random() * 2 }); if (C.fall <= 0) C.chain = []; }
      sc.nextShoot -= dt;
      if (sc.nextShoot <= 0) { sc.nextShoot = 22 + Math.random() * 26; this.shoot(sc, false); }
      for (let i = sc.shooters.length - 1; i >= 0; i--) { const q = sc.shooters[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.t > q.life) sc.shooters.splice(i, 1); }
      for (let i = sc.sparks.length - 1; i >= 0; i--) { const q = sc.sparks[i]; q.t += dt; q.y += q.vy * dt; q.x += Math.sin(t * 1.4 + q.rot) * sc.U * 0.5 * dt; q.rot += dt; if (q.t > q.life || q.y > sc.floor(clamp(q.x, sc.ix0, sc.ix1))) sc.sparks.splice(i, 1); }
    },
    tap(sc, x, y, api) {
      const U = sc.U, O = sc.orrery, S = sc.scope, G = sc.globe, C = sc.cons;
      for (const s of C.stars) {
        if (Math.hypot(x - s.x, (y - s.y) * 1.4) > U * 2.6) continue;
        const ch = C.chain, n = C.stars.length, next = this.nextStars(sc);
        if (next.includes(s.i)) ch.push(s.i);
        else if (!ch.includes(s.i)) C.chain = s.i === 0 || s.i === n - 1 ? [s.i] : [];
        s.tw = 1; C.at = Date.now();
        api.play('starnote', ch.includes(s.i) || C.chain.includes(s.i) ? C.chain.length : 0);
        if (C.chain.length === n) this.starfall(sc, api);
        return true;
      }
      if (Math.hypot(x - G.x, y - G.y) < G.r * 1.3) { G.spin = 1; api.play('globe'); api.look(G.x, G.y, 2.5); return true; }
      const L = S.lens || [S.px + Math.cos(S.a) * S.L, S.py + Math.sin(S.a) * S.L];
      const along = ((x - S.px) * Math.cos(S.a) + (y - S.py) * Math.sin(S.a)) / S.L, off = Math.abs(-(x - S.px) * Math.sin(S.a) + (y - S.py) * Math.cos(S.a));
      if ((along > -0.25 && along < 1.1 && off < U * 3.2) || Math.hypot(x - S.px, y - S.py) < U * 4) {
        S.aim = (Math.random() - 0.5) * 0.35; S.av += (Math.random() < 0.5 ? -1 : 1) * 0.6; S.glow = 1;
        setTimeout(() => this.shoot(sc, true), 450);
        api.play('telescope'); api.attract(L[0], L[1], 6, 'glow');
        return true;
      }
      if (Math.hypot(x - O.x, y - O.y) < O.R * 1.1 || (Math.abs(x - O.x) < O.R * 0.3 && y > O.y && y < O.base)) {
        O.boost = 2.4; O.glow = 1; api.play('orrery'); api.twirl(O.x, O.y, O.R * 1.4);
        return true;
      }
      if (y > sc.floor(x) - U) { for (let i = 0; i < 3; i++) sc.sparks.push({ x: x + (Math.random() - 0.5) * U * 3, y: y - U * 2, vy: -sc.U * 1.5, s: 0.8, rot: Math.random() * TAU, t: 0, life: 1.2 }); api.play('sandglow'); api.scare(x, y, U * 6); return true; }
      return false;
    },
    starfall(sc, api) {
      const C = sc.cons;
      C.fall = 4.5;
      sc.orrery.boost = 3; sc.orrery.glow = 1.4; sc.scope.glow = 1.2;
      for (let i = 0; i < 6; i++) setTimeout(() => this.shoot(sc, true), i * 140);
      api.play('starfall');
      api.party();
      if (api.ready('star')) { api.use('star', 12 * 3600e3); setTimeout(() => api.pearl(sc.orrery.x, sc.orrery.y, 35 + Math.floor(Math.random() * 21), 'legendary'), 1100); }
    },
  };

  /* ---------- Glimmerdeep Trench: the deep sea, brought home ----------
     Black water between cliffs speckled with living light. On the left, chimneys breathe warm shimmer
     (fish ride it up); in the middle, a garden of tube worms ducks into its tubes at a touch or a passing
     fin; on the right lie the bones of an ancient whale, its ribs an arcade to swim along, each rib a note
     when touched. Jellies drift in the dark and flare when touched: light all of them at once and the
     whale's ghost swims by, and a pearl is waiting in the skull (back twelve hours after). */
  const JELLY = ['#5ff4ff', '#ff6ad8', '#9a8cff', '#7dffb0'];
  ENVS.trench = {
    layout(sc) {
      interior(sc, { l: 2.6, r: 2.6, t: 3.2, b: 3.8, air: 0.06 });
      floorFn(sc, 0.86, 0.012, 71, [{ u: 0.14, w: 0.1, h: 0.035 }, { u: 0.86, w: 0.08, h: 0.012 }]);
      swimBox(sc);
      const U = sc.U, r = rng(72);
      sc.vents = [[0.085, 0.3, 1.0], [0.15, 0.44, 1.25], [0.215, 0.25, 0.9]].map(([u, h, w], i) => { const x = X(sc, u), base = sc.floor(x) + U * 0.6; return { i, x, base, top: base - sc.ih * h, w: U * 2.2 * w, puff: 0, seed: 80 + i }; });
      const sk = X(sc, 0.87), sb = sc.floor(sk);
      sc.skull = { x: sk, y: sb - U * 3.2, w: Math.min(sc.iw * 0.1, sc.ih * 0.24), glow: 0 };
      // the ribs: arches over the spine, tallest by the skull, shorter toward the tail
      const n = 7;
      sc.ribs = Array.from({ length: n }, (_, i) => {
        const k = i / (n - 1), x = lerp(X(sc, 0.79), X(sc, 0.5), k), base = sc.floor(x) - U * 0.6, h = Math.min(sc.ih * lerp(0.3, 0.13, k), sc.iw * lerp(0.17, 0.075, k));
        return { i, x, base, h, lean: U * lerp(5.5, 3, k), g: 0 };
      });
      sc.spine = sc.ribs.map(R => [R.x, R.base]).concat([[X(sc, 0.44), sc.floor(X(sc, 0.44)) - U * 0.3], [X(sc, 0.4), sc.floor(X(sc, 0.4)) + U * 0.2]]);
      // the worm garden, in the sand in front
      sc.worms = Array.from({ length: 15 }, (_, i) => { const x = X(sc, 0.3 + r() * 0.12), fl = sc.floor(x), y = fl + (sc.iy1 - fl) * (0.2 + r() * 0.55); return { x, y, h: U * (2.2 + r() * 3.2), w: U * (0.38 + r() * 0.22), lean: (r() - 0.5) * 0.35, out: 1, ph: r() * TAU, wait: 0 }; }).sort((a, b) => a.y - b.y);
      sc.jellies = JELLY.map((col, i) => ({ i, col, x: X(sc, 0.3 + i * 0.16 + (r() - 0.5) * 0.06), y: Y(sc, 0.2 + r() * 0.28), vx: 0, vy: 0, s: U * (2 + r() * 0.9), ph: r() * TAU, lit: 0, jet: 0, home: [0.28 + i * 0.16, 0.18 + r() * 0.3] }));
      sc.snow = Array.from({ length: 90 }, () => ({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + Math.random() * sc.ih, s: Math.random(), ph: Math.random() * TAU }));
      sc.specks = Array.from({ length: 30 }, () => { const left = Math.random() < 0.5, u = left ? Math.random() * 0.07 : 0.93 + Math.random() * 0.07; return { x: X(sc, u), y: Y(sc, 0.15 + Math.random() * 0.65), col: JELLY[Math.floor(Math.random() * 4)], ph: Math.random() * TAU, f: 0.3 + Math.random() * 0.8 }; });
      sc.plume = []; sc.ghost = null; sc.flash = 0;
      // glow stalks: lanterns that light as fish pass
      for (const [u, h, lit] of [[0.555, 0.2, '#5ff4ff'], [0.63, 0.26, '#ff8ae0'], [0.955, 0.24, '#7dffb0'], [0.27, 0.17, '#9a8cff']]) { const x = X(sc, u); sc.strands.push(strand({ kind: 'lantern', x, y: sc.floor(x) + U * 0.4, len: sc.ih * h, w: U * 0.75, n: 8, col: '#3a6070', col2: '#1a2c3a', lit, layer: 'mid', sway: 0.1, spd: 0.45 })); }
      for (let i = 0; i < 5; i++) { const x = X(sc, 0.97 + (r() - 0.5) * 0.05); sc.strands.push(strand({ kind: 'reed', x, y: sc.floor(x) + U, len: sc.ih * (0.12 + r() * 0.12), w: U * 0.8, n: 7, col: '#2a5a6a', col2: '#0e1c26', tip: '#7fd8e8', layer: 'front', sway: 0.08, spd: 0.4 })); }
      const V = sc.vents[1], S = sc.skull, R0 = sc.ribs[0], Rn = sc.ribs[n - 1];
      const midY = k => lerp(R0.base - R0.h * 0.45, Rn.base - Rn.h * 0.5, k);
      sc.pois.push(
        { kind: 'through', path: [[R0.x + U * 4, midY(0) + U * 2], [lerp(R0.x, Rn.x, 0.5), midY(0.5)], [Rn.x - U * 5, midY(1) - U]], z0: 0.75, z1: 0.3 },
        { kind: 'through', path: [[Rn.x - U * 5, midY(1) - U * 2], [lerp(R0.x, Rn.x, 0.5), midY(0.5) + U], [R0.x + U * 4, midY(0)]], z0: 0.75, z1: 0.3 },
        { kind: 'ride', x: V.x, y: V.top - U * 3, z: 0.6 },
        { kind: 'ride', x: sc.vents[0].x, y: sc.vents[0].top - U * 3, z: 0.7 },
        { kind: 'gather', x: S.x - S.w * 0.2, y: S.y - U, z: 0.5, port: S },
        { kind: 'hide', x: S.x + S.w * 0.1, y: S.y + U, z: 0.85 },
        { kind: 'hide', x: X(sc, 0.04), y: Y(sc, 0.7), z: 0.9 },
        { kind: 'hide', x: X(sc, 0.96), y: Y(sc, 0.6), z: 0.9 },
        { kind: 'nibble', x: X(sc, 0.36), y: sc.floor(X(sc, 0.36)) - U * 1.2, z: 0.75 },
        { kind: 'nibble', x: sc.vents[2].x + U * 3, y: sc.floor(sc.vents[2].x + U * 3) - U, z: 0.7 },
        { kind: 'perch', x: R0.x - R0.lean * 0.5, y: R0.base - R0.h - U * 1.5, z: 0.55 },
        { kind: 'shade', x: X(sc, 0.62), y: Y(sc, 0.55), z: 0.6 },
      );
      sc.bubblers.push({ x: V.x, y: V.top, rate: 1.6, spread: U * 0.6, rmin: 0.1, rmax: 0.26, acc: 0, z: 0.85 });
      sc.keep = [
        { x0: X(sc, 0.285), y0: sc.floor(X(sc, 0.3)) - U * 2, x1: X(sc, 0.435), y1: sc.iy1 },
        { x0: S.x - S.w * 0.75, y0: S.y - S.w * 0.55, x1: S.x + S.w * 0.75, y1: sb + U },
        ...sc.vents.map(v => ({ x0: v.x - v.w * 1.4, y0: v.top - U * 2, x1: v.x + v.w * 1.4, y1: v.base + U })),
      ];
      sc.dark = 0.85;
      sc.depthCol = '#06142a';
      sc.tint = { far: 'rgba(0,8,24,0.6)', near: 'rgba(0,20,50,0.18)' };
      sc.onBrush = (x, y, rr) => { for (const w of sc.worms) if (Math.abs(x - w.x) < rr + U * 2 && Math.abs(y - (w.y - w.h)) < rr + U * 3) { w.out = Math.min(w.out, 0.2); w.wait = 2 + Math.random() * 2; } };
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(173);
      waterFill(c, sc, [[0, '#0e3a5e'], [0.25, '#06203c'], [0.6, '#030e22'], [1, '#01040e']], '#0a2a44');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.iy0, sc.iw, sc.ih); c.clip();
      // the last of the daylight, high up, a pale blue haze
      c.fillStyle = rg(c, X(sc, 0.55), sc.surf, 0, X(sc, 0.55), sc.surf, sc.ih * 0.7, [[0, 'rgba(80,150,200,0.22)'], [1, 'rgba(80,150,200,0)']]); c.fillRect(sc.ix0, sc.iy0, sc.iw, sc.ih);
      // the far wall of the trench, faint, and nearer cliffs closing in on both sides
      const wall = (pts, col) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.closePath(); c.fillStyle = col; c.fill(); };
      const far = [[sc.ix0, sc.iy1]]; for (let u = 0; u <= 1.001; u += 0.04) far.push([X(sc, u), Y(sc, 0.5 + 0.14 * Math.sin(u * 7 + 1) + 0.06 * Math.sin(u * 19) + (r() - 0.5) * 0.03)]); far.push([sc.ix1, sc.iy1]);
      wall(far, 'rgba(8,26,48,0.7)');
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? sc.ix0 : sc.ix1, pts = [[x0, sc.iy0]];
        for (let v = 0; v <= 1.001; v += 0.05) pts.push([x0 - side * sc.iw * (0.06 + 0.05 * Math.sin(v * 9 + side) + 0.03 * Math.sin(v * 23) + (r() - 0.3) * 0.02 + (v > 0.6 ? (v - 0.6) * 0.25 : 0)), Y(sc, v)]);
        pts.push([x0, sc.iy1]);
        wall(pts, lg(c, x0, 0, x0 - side * sc.iw * 0.14, 0, [[0, '#050c18'], [1, '#0c2034']]));
        // strata
        c.save(); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.closePath(); c.clip();
        for (let i = 0; i < 18; i++) { const y = Y(sc, r()), x = x0 - side * sc.iw * r() * 0.12; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo(x, y + U * (r() - 0.5) * 3, x0 - side * sc.iw * 0.16, y + U * (r() - 0.5) * 4); c.strokeStyle = r() < 0.5 ? 'rgba(40,80,110,0.25)' : 'rgba(0,0,0,0.35)'; c.lineWidth = U * (0.2 + r() * 0.4); c.stroke(); }
        c.restore();
      }
      c.restore();
      paintSand(c, sc, { seed: 74, top: '#3a4a5a', mid: '#1c2632', bot: '#070b12', crest: 'rgba(140,190,220,0.18)', specks: ['rgba(160,200,230,0.35)', 'rgba(60,80,100,0.5)', 'rgba(120,255,240,0.5)', 'rgba(10,14,20,0.5)'], pebbles: 12, pebCols: ['#4a5868', '#2a3440', '#6a7888'] });
      // the worms' patch: pale bacterial mat around their tubes
      const wx = X(sc, 0.36), wy = sc.floor(wx) + (sc.iy1 - sc.floor(wx)) * 0.45;
      ellipse(c, wx, wy, sc.iw * 0.08, (sc.iy1 - sc.floor(wx)) * 0.5); c.fillStyle = rg(c, wx, wy, 0, wx, wy, sc.iw * 0.08, [[0, 'rgba(230,220,200,0.22)'], [1, 'rgba(230,220,200,0)']]); c.fill();
      // around the chimneys, a mineral crust in rust and sulphur
      for (const v of sc.vents) { ellipse(c, v.x, v.base, v.w * 3, U * 1.4); c.fillStyle = rg(c, v.x, v.base, 0, v.x, v.base, v.w * 3, [[0, 'rgba(200,120,40,0.4)'], [0.6, 'rgba(160,150,60,0.18)'], [1, 'rgba(0,0,0,0)']]); c.fill(); }
    },
    paintMid(c, sc) {
      const U = sc.U;
      // the chimneys: knobbly black stacks crusted orange where the heat seeps out
      for (const v of sc.vents) {
        const r = rng(v.seed), h = v.base - v.top, steps = 10;
        c.beginPath(); c.moveTo(v.x - v.w * 1.5, v.base);
        for (let i = 0; i <= steps; i++) { const k = i / steps, y = v.base - h * k, w = v.w * (1.5 - k * 0.75) * (0.85 + r() * 0.3); c.lineTo(v.x - w, y); }
        c.lineTo(v.x - v.w * 0.55, v.top - U * 0.4); c.lineTo(v.x + v.w * 0.55, v.top - U * 0.4);
        for (let i = steps; i >= 0; i--) { const k = i / steps, y = v.base - h * k, w = v.w * (1.5 - k * 0.75) * (0.85 + r() * 0.3); c.lineTo(v.x + w, y); }
        c.closePath();
        c.fillStyle = lg(c, v.x - v.w * 1.5, 0, v.x + v.w * 1.5, 0, [[0, '#0a0a0e'], [0.4, '#2a2420'], [0.6, '#3a2e24'], [1, '#08080a']]); c.fill();
        for (let i = 0; i < 9; i++) { const k = r(), y = v.base - h * k, w = v.w * (1.5 - k * 0.75); blobPath(c, v.x + (r() - 0.5) * w * 1.4, y, U * (0.4 + r() * 0.6), U * (0.3 + r() * 0.4), v.seed * 10 + i, 0.3, 7); c.fillStyle = r() < 0.5 ? 'rgba(210,120,40,0.55)' : 'rgba(190,180,70,0.4)'; c.fill(); }
        ellipse(c, v.x, v.top - U * 0.4, v.w * 0.55, U * 0.35); c.fillStyle = '#ff9a3a'; c.fill();
      }
      // the whale's bones: the spine along the sand, the ribs arching over it, the jaw and skull
      const bone = (x0, y0, cx, cy, x1, y1, w0, w1) => {
        const N = 12; c.beginPath();
        const P = []; for (let i = 0; i <= N; i++) { const k = i / N, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), d = k * k; P.push([a * x0 + b * cx + d * x1, a * y0 + b * cy + d * y1]); }
        const side = sgn => P.map((p, i) => { const q = P[Math.min(N, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], L = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, i / N); return [p[0] - dy / L * w * sgn, p[1] + dx / L * w * sgn]; });
        const A = side(1), B = side(-1).reverse();
        c.moveTo(A[0][0], A[0][1]); for (const p of A) c.lineTo(p[0], p[1]); for (const p of B) c.lineTo(p[0], p[1]); c.closePath();
        c.fillStyle = lg(c, x0, y0 - (y0 - cy), x0, y0, [[0, '#d8d4c4'], [1, '#8a8676']]); c.fill();
        c.strokeStyle = 'rgba(30,30,24,0.5)'; c.lineWidth = Math.max(0.6, U * 0.1); c.stroke();
      };
      // the far side of the cage first, darker and a little behind, then the near ribs
      c.save(); c.globalAlpha = 0.55;
      for (const R of sc.ribs) bone(R.x + U * 1.4, R.base - U * 0.4, R.x + U * 1.4 - R.lean * 0.1, R.base - R.h * 1.3, R.x + U * 1.4 - R.lean * 1.15, R.base - R.h * 0.42, U * 0.45, U * 0.12);
      c.restore();
      for (const R of sc.ribs) bone(R.x, R.base, R.x - R.lean * 0.1, R.base - R.h * 1.3, R.x - R.lean * 1.15, R.base - R.h * 0.42, U * 0.6, U * 0.14);
      for (let i = 0; i < sc.spine.length - 1; i++) {
        const [x0, y0] = sc.spine[i], [x1, y1] = sc.spine[i + 1];
        for (let k = 0; k < 3; k++) { const x = lerp(x0, x1, k / 3), y = lerp(y0, y1, k / 3), s = U * (1.1 - i * 0.07); ellipse(c, x, y - s * 0.4, s * 0.8, s * 0.7); c.fillStyle = lg(c, x, y - s, x, y, [[0, '#d0ccbc'], [1, '#7a7666']]); c.fill(); c.beginPath(); c.moveTo(x, y - s); c.lineTo(x - s * 0.3, y - s * 2); c.lineTo(x + s * 0.2, y - s * 1.9); c.closePath(); c.fillStyle = '#a8a494'; c.fill(); }
      }
      const S = sc.skull, w = S.w, x = S.x, y = S.y;
      // the skull: a long rostrum to the right, the cranium dome to the left, the jaw bone on the sand
      bone(x - w * 0.55, y + w * 0.32, x, y + w * 0.5, x + w * 0.95, y + w * 0.38, U * 0.7, U * 0.3);
      c.beginPath(); c.moveTo(x - w * 0.6, y + w * 0.25); c.quadraticCurveTo(x - w * 0.65, y - w * 0.45, x - w * 0.15, y - w * 0.4); c.quadraticCurveTo(x + w * 0.4, y - w * 0.25, x + w * 0.9, y + w * 0.12); c.lineTo(x + w * 0.88, y + w * 0.24); c.quadraticCurveTo(x + w * 0.2, y + w * 0.14, x - w * 0.6, y + w * 0.25); c.closePath();
      c.fillStyle = lg(c, x, y - w * 0.45, x, y + w * 0.25, [[0, '#e2dece'], [0.6, '#b4b0a0'], [1, '#6a665a']]); c.fill();
      c.strokeStyle = 'rgba(30,30,24,0.5)'; c.lineWidth = Math.max(0.6, U * 0.1); c.stroke();
      ellipse(c, x - w * 0.22, y - w * 0.08, w * 0.13, w * 0.1); c.fillStyle = '#0a0c10'; c.fill();
      ellipse(c, x + w * 0.05, y - w * 0.25, w * 0.09, w * 0.04, -0.2); c.fillStyle = '#14161a'; c.fill();
      for (let i = 0; i < 5; i++) { blobPath(c, x - w * 0.5 + i * w * 0.3, y + w * 0.05 - (i % 2) * w * 0.15, U * 0.5, U * 0.35, 900 + i, 0.4, 6); c.fillStyle = 'rgba(120,150,110,0.35)'; c.fill(); }
    },
    paintFg(c, sc) {
      const U = sc.U, ring = frameRing(c, sc);
      c.fillStyle = lg(c, 0, 0, sc.W, sc.H, [[0, '#4a5258'], [0.45, '#2a3036'], [0.55, '#384046'], [1, '#14181c']]); c.fill(ring, 'evenodd');
      grain(c, sc, ring, ['rgba(255,255,255,0.04)', 'rgba(0,0,0,0.15)'], 75);
      // rivets all round, and a weld seam inside
      const rivet = (x, y) => { circle(c, x, y, U * 0.42); c.fillStyle = rg(c, x - U * 0.15, y - U * 0.15, 0, x, y, U * 0.5, [[0, '#c8d0d6'], [0.5, '#6a747c'], [1, '#22282c']]); c.fill(); };
      const m = U * 1.25;
      for (let x = m * 2; x < sc.W - m; x += U * 3.4) { rivet(x, m); rivet(x, sc.H - m); }
      for (let y = m * 3; y < sc.H - m * 2; y += U * 3.4) { rivet(m, y); rivet(sc.W - m, y); }
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = Math.max(1, U * 0.3); c.strokeRect(sc.ix0 - U * 0.6, sc.iy0 - U * 0.6, sc.iw + U * 1.2, sc.ih + U * 1.2);
      c.strokeStyle = 'rgba(120,230,255,0.35)'; c.lineWidth = Math.max(1, U * 0.12); c.strokeRect(sc.ix0 - U * 0.35, sc.iy0 - U * 0.35, sc.iw + U * 0.7, sc.ih + U * 0.7);
      // a depth gauge at the top: brass bezel, a dial reading deep
      const gx = sc.W / 2, gy = sc.iy0 / 2, gr = Math.min(sc.iy0 * 0.42, U * 2.6);
      circle(c, gx, gy, gr * 1.25); c.fillStyle = lg(c, gx - gr, gy - gr, gx + gr, gy + gr, [[0, '#f0d890'], [0.5, '#a07a30'], [1, '#4a3410']]); c.fill();
      circle(c, gx, gy, gr); c.fillStyle = '#e8ecee'; c.fill();
      c.strokeStyle = '#2a3036'; c.lineWidth = Math.max(0.6, U * 0.08);
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + i * 0.15); c.beginPath(); c.moveTo(gx + Math.cos(a) * gr * 0.72, gy + Math.sin(a) * gr * 0.72); c.lineTo(gx + Math.cos(a) * gr * 0.9, gy + Math.sin(a) * gr * 0.9); c.stroke(); }
      c.beginPath(); c.arc(gx, gy, gr * 0.8, Math.PI * 2.0, Math.PI * 2.25); c.strokeStyle = '#d03030'; c.lineWidth = Math.max(1, U * 0.25); c.stroke();
      const na = Math.PI * 2.15; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + Math.cos(na) * gr * 0.78, gy + Math.sin(na) * gr * 0.78); c.strokeStyle = '#14181c'; c.lineWidth = Math.max(1, U * 0.18); c.stroke();
      circle(c, gx, gy, gr * 0.12); c.fillStyle = '#14181c'; c.fill();
      // portholes in the side rails, glowing faintly from inside
      for (const [x, y] of [[sc.ix0 / 2, sc.H * 0.3], [sc.ix0 / 2, sc.H * 0.7], [sc.W - sc.ix0 / 2, sc.H * 0.3], [sc.W - sc.ix0 / 2, sc.H * 0.7]]) {
        const pr = Math.min(sc.ix0 * 0.32, U * 1.4);
        circle(c, x, y, pr * 1.3); c.fillStyle = '#7a848c'; c.fill();
        circle(c, x, y, pr); c.fillStyle = rg(c, x, y, 0, x, y, pr, [[0, '#4ae0ff'], [1, '#0a3040']]); c.fill();
      }
      glass(c, sc, { sheen: 0.05 });
      frameBevel(c, sc, 'rgba(220,235,245,0.3)', 'rgba(0,0,0,0.7)');
    },
    back(c, sc, t) {
      const U = sc.U;
      shafts(c, sc, t, { n: 2, col: '#7ab8e0', alpha: 0.05, w: 5, spread: 2.2, slant: 0.04, seed: 11, u0: 0.45, u1: 0.7, to: Y(sc, 0.6) });
      c.save(); c.globalCompositeOperation = 'lighter';
      // the ghost of the whale, when it comes
      const G = sc.ghost;
      if (G) {
        const k = G.t / G.life, a = Math.sin(Math.PI * clamp(k, 0, 1)) * 0.5, x = lerp(G.x0, G.x1, k), y = G.y + Math.sin(k * TAU) * U * 2, L = G.L, d = Math.sign(G.x1 - G.x0);
        c.save(); c.translate(x, y); c.scale(d, 1);
        c.beginPath(); c.moveTo(L * 0.5, 0); c.bezierCurveTo(L * 0.45, -L * 0.14, L * 0.1, -L * 0.17, -L * 0.2, -L * 0.1); c.quadraticCurveTo(-L * 0.42, -L * 0.04, -L * 0.48, -L * 0.13 + Math.sin(t * 2) * L * 0.03);
        c.lineTo(-L * 0.55, -L * 0.02); c.lineTo(-L * 0.48, L * 0.09 + Math.sin(t * 2) * L * 0.03); c.quadraticCurveTo(-L * 0.4, L * 0.04, -L * 0.2, L * 0.07); c.bezierCurveTo(L * 0.1, L * 0.14, L * 0.42, L * 0.12, L * 0.5, 0); c.closePath();
        c.fillStyle = `rgba(120,220,255,${a * 0.18})`; c.fill();
        c.strokeStyle = `rgba(170,240,255,${a * 0.7})`; c.lineWidth = Math.max(1, U * 0.25); c.stroke();
        c.beginPath(); c.moveTo(L * 0.05, L * 0.08); c.quadraticCurveTo(-L * 0.05, L * 0.22, -L * 0.12, L * 0.24); c.strokeStyle = `rgba(170,240,255,${a * 0.5})`; c.stroke();
        for (let i = 0; i < 14; i++) { const px = L * (0.4 - i * 0.065), py = L * (0.02 + 0.03 * Math.sin(i * 1.7)); circle(c, px, py, U * 0.3); c.fillStyle = `rgba(200,255,255,${a * (0.5 + 0.5 * Math.sin(t * 3 + i))})`; c.fill(); }
        c.restore();
      }
      // living light on the cliffs, and the marine snow falling past it
      for (const s of sc.specks) { const a = Math.max(0, Math.sin(t * s.f + s.ph)) * 0.6; if (a < 0.05) continue; circle(c, s.x, s.y, U * 0.9); c.fillStyle = rg(c, s.x, s.y, 0, s.x, s.y, U * 0.9, [[0, rgba(s.col, a)], [1, rgba(s.col, 0)]]); c.fill(); }
      for (const m of sc.snow) { circle(c, m.x, m.y, U * (0.05 + m.s * 0.08)); c.fillStyle = `rgba(200,225,240,${0.12 + m.s * 0.2})`; c.fill(); }
      // the chimneys' glow, and the shimmer rising off them
      for (const v of sc.vents) {
        const g = 0.35 + 0.15 * Math.sin(t * 1.3 + v.i) + v.puff * 0.6;
        circle(c, v.x, v.top, v.w * (2.2 + v.puff * 2)); c.fillStyle = rg(c, v.x, v.top, 0, v.x, v.top, v.w * (2.2 + v.puff * 2), [[0, `rgba(255,150,60,${g * 0.5})`], [1, 'rgba(255,120,40,0)']]); c.fill();
      }
      c.restore();
      for (const p of sc.plume) {
        const k = p.t / p.life, a = (1 - k) * 0.32, warm = Math.max(0, 1 - k * 3);
        ellipse(c, p.x, p.y, p.r * (1 + k * 2.2), p.r * (0.8 + k * 1.8));
        c.fillStyle = `rgba(${Math.round(lerp(70, 150, warm * (p.hot ? 1 : 0.6)))},${Math.round(lerp(84, 90, warm))},${Math.round(lerp(104, 60, warm))},${a})`; c.fill();
      }
      drawLayer(c, sc, t, 'back');
      drawBubbles(c, sc, b => b.z > 0.8);
    },
    mid(c, sc, t) {
      const U = sc.U;
      // a rib touched rings with light
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const R of sc.ribs) if (R.g > 0.02) { c.beginPath(); c.moveTo(R.x, R.base); c.quadraticCurveTo(R.x - R.lean * 0.1, R.base - R.h * 1.3, R.x - R.lean * 1.15, R.base - R.h * 0.42); c.strokeStyle = `rgba(150,240,255,${R.g * 0.8})`; c.lineWidth = U * (0.5 + R.g * 0.6); c.lineCap = 'round'; c.stroke(); }
      const S = sc.skull, sg = 0.25 + 0.15 * Math.sin(t * 0.8) + S.glow;
      circle(c, S.x - S.w * 0.22, S.y - S.w * 0.08, S.w * 0.22); c.fillStyle = rg(c, S.x - S.w * 0.22, S.y - S.w * 0.08, 0, S.x - S.w * 0.22, S.y - S.w * 0.08, S.w * 0.22, [[0, `rgba(120,255,230,${sg * 0.6})`], [1, 'rgba(120,255,230,0)']]); c.fill();
      c.restore();
      // the jellies: a pulsing bell, frilled at the rim, trailing tentacles that stream behind
      for (const J of sc.jellies) {
        const p = Math.sin(t * 2.2 + J.ph), s = J.s, w = s * (1 + p * 0.12 + J.jet * 0.2), h = s * (0.75 - p * 0.1 - J.jet * 0.15), g = 0.3 + J.lit * 0.7;
        c.save(); c.globalCompositeOperation = 'lighter';
        circle(c, J.x, J.y, s * (2.4 + J.lit * 3)); c.fillStyle = rg(c, J.x, J.y, 0, J.x, J.y, s * (2.4 + J.lit * 3), [[0, rgba(J.col, 0.12 + J.lit * 0.35)], [1, rgba(J.col, 0)]]); c.fill();
        c.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          const x0 = J.x + (k / 5 - 0.5) * w * 1.5; c.beginPath(); c.moveTo(x0, J.y + h * 0.1);
          for (let i = 1; i <= 7; i++) c.lineTo(x0 + Math.sin(t * 2 + i * 0.7 + k + J.ph) * s * 0.18 * i * 0.3 - J.vx * i * 0.02, J.y + h * 0.1 + i * s * 0.42 - J.vy * i * 0.02);
          c.strokeStyle = rgba(J.col, 0.25 + J.lit * 0.4); c.lineWidth = Math.max(0.6, U * 0.1); c.stroke();
        }
        for (let k = 0; k < 2; k++) { const x0 = J.x + (k ? 0.15 : -0.15) * w; c.beginPath(); c.moveTo(x0, J.y); for (let i = 1; i <= 5; i++) c.lineTo(x0 + Math.sin(t * 1.5 + i + k) * s * 0.3, J.y + i * s * 0.35); c.strokeStyle = rgba(mix(J.col, '#ffffff', 0.4), 0.35 + J.lit * 0.4); c.lineWidth = Math.max(1, U * 0.3); c.stroke(); }
        c.beginPath(); c.moveTo(J.x - w, J.y + h * 0.1); c.bezierCurveTo(J.x - w, J.y - h * 1.2, J.x + w, J.y - h * 1.2, J.x + w, J.y + h * 0.1);
        for (let i = 6; i >= 0; i--) c.lineTo(J.x - w + (i / 6) * w * 2, J.y + h * 0.1 + (i % 2 ? s * 0.12 : 0));
        c.closePath(); c.fillStyle = rg(c, J.x, J.y - h * 0.5, 0, J.x, J.y, w * 1.1, [[0, rgba(mix(J.col, '#ffffff', 0.6), 0.3 + g * 0.4)], [0.7, rgba(J.col, 0.15 + g * 0.3)], [1, rgba(J.col, 0.05)]]); c.fill();
        c.strokeStyle = rgba(J.col, 0.4 + g * 0.5); c.lineWidth = Math.max(0.7, U * 0.12); c.stroke();
        circle(c, J.x, J.y - h * 0.35, s * 0.22); c.fillStyle = rgba('#ffffff', 0.2 + g * 0.5); c.fill();
        c.restore();
      }
      drawLayer(c, sc, t, 'mid');
      drawBubbles(c, sc, b => b.z <= 0.8);
    },
    front(c, sc, t) {
      const U = sc.U;
      // the worm garden: white tubes, each with a crimson plume that ducks inside at a touch
      for (const w of sc.worms) {
        const tx = w.x + Math.sin(w.lean) * w.h, ty = w.y - w.h;
        c.beginPath(); c.moveTo(w.x - w.w, w.y); c.quadraticCurveTo(w.x + Math.sin(w.lean) * w.h * 0.4 - w.w, w.y - w.h * 0.6, tx - w.w * 0.85, ty); c.lineTo(tx + w.w * 0.85, ty); c.quadraticCurveTo(w.x + Math.sin(w.lean) * w.h * 0.4 + w.w, w.y - w.h * 0.6, w.x + w.w, w.y); c.closePath();
        c.fillStyle = lg(c, w.x - w.w, 0, w.x + w.w, 0, [[0, '#8a8478'], [0.4, '#f0ece0'], [1, '#9a9488']]); c.fill();
        for (let i = 1; i < 4; i++) { const k = i / 4; c.beginPath(); c.moveTo(lerp(w.x, tx, k) - w.w * 0.9, lerp(w.y, ty, k)); c.lineTo(lerp(w.x, tx, k) + w.w * 0.9, lerp(w.y, ty, k) - U * 0.1); c.strokeStyle = 'rgba(100,90,80,0.35)'; c.lineWidth = Math.max(0.5, U * 0.08); c.stroke(); }
        if (w.out > 0.05) {
          const o = w.out, ph = Math.sin(t * 1.6 + w.ph) * 0.15;
          for (let k = -3; k <= 3; k++) {
            const a = -Math.PI / 2 + w.lean + k * 0.28 + ph * (k / 3), L = w.w * 3.2 * o;
            c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.6 - U * 0.2, tx + Math.cos(a + ph) * L, ty + Math.sin(a + ph) * L);
            c.strokeStyle = k % 2 ? '#e0304a' : '#ff5a6a'; c.lineWidth = Math.max(1, w.w * 0.5 * o); c.lineCap = 'round'; c.stroke();
          }
          ellipse(c, tx, ty, w.w * 0.9, w.w * 0.4); c.fillStyle = '#b01a30'; c.fill();
        } else { ellipse(c, tx, ty, w.w * 0.85, w.w * 0.35); c.fillStyle = '#2a201c'; c.fill(); }
      }
      drawLayer(c, sc, t, 'front');
      surface(c, sc, t, sc.ix0, sc.ix1, '#9ad8f0');
      if (sc.flash > 0.01) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(140,240,255,${sc.flash * 0.18})`; c.fillRect(sc.ix0, sc.iy0, sc.iw, sc.ih); c.restore(); }
    },
    step(sc, dt, t, api) {
      const U = sc.U;
      for (const m of sc.snow) { m.y += U * (0.5 + m.s * 0.6) * dt; m.x += Math.sin(t * 0.3 + m.ph) * U * 0.2 * dt; if (m.y > sc.floor(clamp(m.x, sc.ix0, sc.ix1))) { m.y = sc.surf + Math.random() * U * 4; m.x = sc.ix0 + Math.random() * sc.iw; } }
      for (const v of sc.vents) {
        v.puff = Math.max(0, v.puff - dt * 0.5);
        if (Math.random() < dt * (2.5 + v.puff * 14) && sc.plume.length < 70) sc.plume.push({ x: v.x + (Math.random() - 0.5) * v.w * 0.5, y: v.top, vx: (Math.random() - 0.5) * U * 0.8, vy: -U * (2.5 + v.puff * 4 + Math.random() * 1.5), r: v.w * (0.4 + Math.random() * 0.3), t: 0, life: 4 + Math.random() * 2, hot: Math.random() < 0.4 });
      }
      for (let i = sc.plume.length - 1; i >= 0; i--) { const p = sc.plume[i]; p.t += dt; p.x += (p.vx + Math.sin(t + p.y * 0.05) * U * 0.5) * dt; p.y += p.vy * dt; p.vy *= 1 - dt * 0.15; if (p.t > p.life || p.y < sc.surf) sc.plume.splice(i, 1); }
      for (const w of sc.worms) { if (w.wait > 0) { w.wait -= dt; w.out = Math.max(0, w.out - dt * 8); } else w.out = Math.min(1, w.out + dt * 0.35); }
      for (const R of sc.ribs) R.g = Math.max(0, R.g - dt * 0.8);
      sc.skull.glow = Math.max(0, sc.skull.glow - dt * 0.4); sc.flash = Math.max(0, sc.flash - dt * 0.8);
      for (const J of sc.jellies) {
        J.lit = Math.max(0, J.lit - dt / 7); J.jet = Math.max(0, J.jet - dt * 1.2);
        const hx = X(sc, J.home[0]) + Math.sin(t * 0.05 + J.ph) * sc.iw * 0.08, hy = Y(sc, J.home[1]) + Math.sin(t * 0.07 + J.ph * 2) * sc.ih * 0.06;
        J.vx += ((hx - J.x) * 0.02 - J.vx * 0.4) * dt; J.vy += ((hy - J.y) * 0.02 - J.vy * 0.4 + Math.sin(t * 2.2 + J.ph) * U * 0.3) * dt;
        J.x += J.vx * dt; J.y += J.vy * dt;
        J.y = clamp(J.y, sc.surf + J.s * 2, sc.iy1 - sc.ih * 0.3);
      }
      if (sc.ghost) { sc.ghost.t += dt; if (sc.ghost.t > sc.ghost.life) sc.ghost = null; }
      else if (sc.jellies.every(J => J.lit > 0.12)) this.lights(sc, api);
    },
    tap(sc, x, y, api) {
      const U = sc.U;
      for (const J of sc.jellies) if (Math.hypot(x - J.x, y - (J.y + J.s * 0.6)) < J.s * 1.8) { J.lit = 1; J.jet = 1; J.vy -= U * 6; api.play('jelly', J.i); api.attract(J.x, J.y, 4, 'glow'); return true; }
      const S = sc.skull;
      if (Math.abs(x - S.x) < S.w * 0.9 && y > S.y - S.w * 0.5 && y < S.y + S.w * 0.55) { S.glow = 1; api.play('bone', -1); for (let i = 0; i < 8; i++) bubble(sc, S.x + S.w * 0.05 + (Math.random() - 0.5) * U, S.y - S.w * 0.25, U * (0.15 + Math.random() * 0.2), { z: 0.6 }); return true; }
      for (const R of sc.ribs) {
        const top = R.base - R.h;
        if (x > R.x - R.lean * 1.2 - U && x < R.x + U * 1.5 && y > top - U * 1.5 && y < R.base + U && Math.abs(x - (R.x - R.lean * 0.5)) < R.lean * 0.7 + U) { R.g = 1; api.play('bone', R.i); return true; }
      }
      for (const v of sc.vents) if (Math.abs(x - v.x) < v.w * 1.8 && y > v.top - U * 3 && y < v.base + U) { v.puff = 1; api.play('vent'); api.lift(v.x, v.base, v.top - sc.ih * 0.3, v.w * 3, 2.5); api.scare(v.x, v.top, U * 5); return true; }
      let hit = false;
      for (const w of sc.worms) if (Math.hypot(x - w.x, y - (w.y - w.h * 0.6)) < U * 4) { w.out = Math.min(w.out, 0.3); w.wait = 2.5 + Math.random() * 2.5; hit = true; }
      if (hit) { api.play('worms'); return true; }
      return false;
    },
    lights(sc, api) {
      const U = sc.U, d = Math.random() < 0.5 ? 1 : -1;
      sc.ghost = { t: 0, life: 13, x0: d > 0 ? sc.ix0 - sc.iw * 0.4 : sc.ix1 + sc.iw * 0.4, x1: d > 0 ? sc.ix1 + sc.iw * 0.4 : sc.ix0 - sc.iw * 0.4, y: Y(sc, 0.32), L: sc.iw * 0.55 };
      sc.flash = 1; sc.skull.glow = 1.5;
      for (const J of sc.jellies) J.lit = 1;
      for (const R of sc.ribs) R.g = 1;
      api.play('deepwhale');
      api.party();
      if (api.ready('deep')) { api.use('deep', 12 * 3600e3); setTimeout(() => api.pearl(sc.skull.x - sc.skull.w * 0.2, sc.skull.y, 40 + Math.floor(Math.random() * 21), 'legendary'), 2200); }
    },
  };

  /* ---------- Sunken Atlantis: the lost city itself ----------
     Bright water over a city of marble and gold: towers and domes fading into the blue, an aqueduct
     striding across, and in front a colonnade under a golden dome whose columns fish weave between. A sea
     goddess on the left holds the sun aloft; on the right a fountain pours its bubbles upward, and fish
     ride them. Four gold braziers stand before the temple: touch one and it burns with sea-fire for a
     while; set all four burning together and the city wakes, every window lit, the sun blazing in the
     goddess's hands. That is its treasure, back twelve hours after it is given. */
  ENVS.atlantis = {
    layout(sc) {
      interior(sc, { l: 3.4, r: 3.4, t: 3.4, b: 4.0, air: 0.07 });
      floorFn(sc, 0.85, 0.008, 81, [{ u: 0.17, w: 0.08, h: 0.012 }]);
      swimBox(sc);
      const U = sc.U, r = rng(82);
      const c0 = X(sc, 0.355), c1 = X(sc, 0.645), base = Math.max(sc.floor(c0), sc.floor(c1), sc.floor(X(sc, 0.5))) - U * 0.4;
      const ch = Math.min(sc.ih * 0.44, sc.iw * 0.2);
      sc.temple = { x0: c0, x1: c1, base, top: base - ch, cols: Array.from({ length: 6 }, (_, i) => lerp(c0, c1, i / 5)), cw: Math.min(U * 1.7, (c1 - c0) / 14), lit: Array(6).fill(0) };
      const gx = X(sc, 0.165), gb = sc.floor(gx);
      sc.goddess = { x: gx, base: gb, h: Math.min(sc.ih * 0.5, sc.iw * 0.24), glow: 0, rings: [] };
      sc.goddess.orb = [gx + sc.goddess.h * 0.03, gb - sc.goddess.h * 1.02];
      const fx = X(sc, 0.85), fb = sc.floor(fx);
      sc.fountain = { x: fx, base: fb, w: Math.min(sc.iw * 0.075, sc.ih * 0.17), burst: 0 };
      sc.braziers = [0.275, 0.415, 0.585, 0.725].map((u, i) => { const x = X(sc, u), fl = sc.floor(x); return { i, x, y: fl + (sc.iy1 - fl) * 0.3, s: U * 2.3, lit: 0, flick: r() * TAU }; });
      sc.wake = 0; sc.sparks = [];
      addMotes(sc, 40);
      // the city's windows, far off, that light when it wakes (placed with the skyline: see paintBg)
      sc.windows = [];
      // pink sea fans and red weed among the ruins, golden kelp by the glass
      for (const [u, h, layer] of [[0.03, 0.4, 'back'], [0.055, 0.32, 'back'], [0.96, 0.42, 'back'], [0.985, 0.3, 'back']]) { const x = X(sc, u); sc.strands.push(strand({ kind: 'kelp', x, y: sc.floor(x) + U, len: sc.ih * h, w: U * 1.4, n: 10, col: '#d8b24a', col2: '#7a5a1c', layer, sway: 0.18, spd: 0.5 })); }
      for (const u of [0.29, 0.71, 0.925]) { const x = X(sc, u); sc.strands.push(strand({ kind: 'fan', x, y: sc.floor(x) + U * 0.5, len: sc.ih * 0.14, w: U * 2, n: 5, col: '#ff8aa8', col2: '#a03a5a', layer: 'back', sway: 0.05, spd: 0.4 })); }
      for (const u of [0.08, 0.255, 0.75]) { const x = X(sc, u); sc.strands.push(strand({ kind: 'red', x, y: sc.floor(x) + U * 0.6, len: sc.ih * (0.12 + r() * 0.06), w: U * 1.2, n: 6, col: '#ff6a5a', col2: '#8a2a2a', layer: 'mid', sway: 0.1, spd: 0.6 })); }
      for (const u of [0.012, 0.99]) { const x = X(sc, u); sc.strands.push(strand({ kind: 'fan', x, y: sc.floor(x) + U * 1.2, len: sc.ih * 0.17, w: U * 2.4, n: 5, col: '#ff9ab8', col2: '#8a3050', layer: 'front', sway: 0.05, spd: 0.4 })); }
      const T = sc.temple, G = sc.goddess, F = sc.fountain, my = T.top + ch * 0.45;
      const weave = d => { const P = []; T.cols.forEach((cx, i) => { if (i < 5) P.push([(cx + T.cols[i + 1]) / 2, my + (i % 2 ? -U * 3 : U * 3)]); }); P.unshift([T.x0 - U * 6, my]); P.push([T.x1 + U * 6, my]); return d > 0 ? P : P.reverse(); };
      sc.pois.push(
        { kind: 'through', path: weave(1), z0: 0.7, z1: 0.35 },
        { kind: 'through', path: weave(-1), z0: 0.7, z1: 0.35 },
        { kind: 'ride', x: F.x, y: F.base - F.w * 2.2, z: 0.6 },
        { kind: 'ride', x: F.x + U, y: F.base - F.w * 2.5, z: 0.75 },
        { kind: 'gather', x: G.orb[0], y: G.orb[1] + U * 2, z: 0.45, port: G },
        { kind: 'perch', x: lerp(T.x0, T.x1, 0.3), y: T.top - U * 3.5, z: 0.5 },
        { kind: 'perch', x: lerp(T.x0, T.x1, 0.75), y: T.top - U * 3.5, z: 0.5 },
        { kind: 'hide', x: F.x - F.w * 0.4, y: F.base - U * 2, z: 0.88 },
        { kind: 'hide', x: G.x + U * 3, y: G.base - U * 2, z: 0.88 },
        { kind: 'nibble', x: X(sc, 0.5), y: sc.floor(X(sc, 0.5)) - U * 1.2, z: 0.75 },
        { kind: 'shade', x: lerp(T.x0, T.x1, 0.5), y: T.base - U * 4, z: 0.4 },
        { kind: 'ring', x: G.orb[0], y: G.orb[1], z: 0.5 },
      );
      sc.bubblers.push({ x: F.x, y: F.base - F.w * 1.55, rate: 7, spread: F.w * 0.25, rmin: 0.14, rmax: 0.36, acc: 0, z: 0.7 });
      sc.occluders = T.cols.map(cx => ({ x0: cx - T.cw * 0.6, x1: cx + T.cw * 0.6, y0: T.top + U * 2, y1: T.base }));
      sc.keep = [
        { x0: G.x - G.h * 0.22, y0: G.orb[1] - U * 2, x1: G.x + G.h * 0.22, y1: G.base + U },
        { x0: F.x - F.w * 1.2, y0: F.base - F.w * 1.8, x1: F.x + F.w * 1.2, y1: F.base + U },
        ...sc.braziers.map(b => ({ x0: b.x - b.s * 1.6, y0: b.y - b.s * 4, x1: b.x + b.s * 1.6, y1: b.y + b.s * 0.6 })),
      ];
      sc.dark = 0.15;
      sc.depthCol = '#3aa8c0';
      sc.tint = { far: 'rgba(40,150,190,0.35)', near: 'rgba(60,180,210,0.08)' };
    },
    paintBg(c, sc) {
      const U = sc.U, r = rng(183), cx = X(sc, 0.5);
      waterFill(c, sc, [[0, '#7ae4ee'], [0.35, '#3ab8d0'], [0.75, '#1a7ea4'], [1, '#0e5878']], '#9aeaf0');
      c.save(); c.beginPath(); c.rect(sc.ix0, sc.iy0, sc.iw, sc.ih); c.clip();
      c.fillStyle = rg(c, X(sc, 0.5), sc.surf, 0, X(sc, 0.5), sc.surf, sc.iw * 0.6, [[0, 'rgba(255,255,230,0.25)'], [1, 'rgba(255,255,230,0)']]); c.fillRect(sc.ix0, sc.iy0, sc.iw, sc.ih);
      // the far city, in two veils of haze: towers, domes, a stepped pyramid; windows to light later
      const skyline = (yb, scale, col, win) => {
        let x = sc.ix0 - U * 2;
        while (x < sc.ix1) {
          const w = U * (2.5 + r() * 4) * scale, h = sc.ih * (0.1 + r() * 0.22) * scale, kind = r();
          c.fillStyle = col;
          if (kind < 0.18) { c.fillRect(x, yb - h * 0.6, w, h * 0.6); ellipse(c, x + w / 2, yb - h * 0.6, w * 0.55, w * 0.5); c.fill(); c.fillRect(x + w * 0.47, yb - h * 0.6 - w * 0.75, w * 0.06, w * 0.3); }
          else if (kind < 0.3) { c.beginPath(); c.moveTo(x, yb); for (let s = 0; s < 4; s++) { const k = s / 4, k2 = (s + 1) / 4; c.lineTo(x + w * k * 0.5, yb - h * k); c.lineTo(x + w * k2 * 0.5, yb - h * k); } c.lineTo(x + w / 2, yb - h); for (let s = 3; s >= 0; s--) { const k = s / 4, k2 = (s + 1) / 4; c.lineTo(x + w - w * k2 * 0.5, yb - h * k); c.lineTo(x + w - w * k * 0.5, yb - h * k); } c.closePath(); c.fill(); }
          else { c.fillRect(x, yb - h, w, h); c.beginPath(); c.moveTo(x - U * 0.3 * scale, yb - h); c.lineTo(x + w / 2, yb - h - w * 0.5); c.lineTo(x + w + U * 0.3 * scale, yb - h); c.closePath(); c.fill(); }
          if (win) for (let k = 0; k < 3; k++) if (r() < 0.75) sc.windows.push({ x: x + w * (0.25 + r() * 0.5), y: yb - h * (0.2 + r() * 0.55), s: U * 0.35 * scale, ph: r() * TAU });
          x += w + U * (0.4 + r() * 2.2) * scale;
        }
      };
      skyline(Y(sc, 0.62), 1.15, 'rgba(40,140,175,0.45)', false);
      skyline(Y(sc, 0.7), 1, 'rgba(30,110,150,0.6)', true);
      // the aqueduct striding across the middle distance
      const ay = Y(sc, 0.5), ah = sc.ih * 0.04;
      c.fillStyle = 'rgba(160,215,225,0.5)'; c.fillRect(sc.ix0, ay - ah, sc.iw, ah);
      for (let x = sc.ix0; x < sc.ix1; x += U * 6) { c.fillRect(x, ay, U * 1.2, sc.ih * 0.22); c.beginPath(); c.arc(x + U * 3.6, ay + U * 2.4, U * 2.4, Math.PI, 0); c.lineTo(x + U * 6, ay); c.lineTo(x + U * 1.2, ay); c.closePath(); c.fill(); }
      // the temple's golden dome, behind the colonnade
      const T = sc.temple, dcx = (T.x0 + T.x1) / 2, dr = (T.x1 - T.x0) * 0.34, dy = T.top - U * 2.5;
      c.fillStyle = '#e8e2d0'; c.fillRect(dcx - dr * 1.05, dy - U, dr * 2.1, U * 3);
      c.beginPath(); c.arc(dcx, dy - U, dr, Math.PI, 0); c.closePath();
      c.fillStyle = lg(c, dcx - dr, dy - dr, dcx + dr, dy, [[0, '#8a6420'], [0.35, '#f0c860'], [0.5, '#fff0b0'], [0.7, '#d8a440'], [1, '#6a4a14']]); c.fill();
      c.strokeStyle = 'rgba(120,80,20,0.5)'; c.lineWidth = Math.max(0.6, U * 0.1);
      for (let k = -3; k <= 3; k++) { c.beginPath(); c.ellipse(dcx, dy - U, Math.abs(k) / 3 * dr + 0.01, dr, 0, Math.PI, TAU); c.stroke(); }
      c.fillStyle = '#f0c860'; c.fillRect(dcx - U * 0.25, dy - U - dr - U * 2.2, U * 0.5, U * 2.2); circle(c, dcx, dy - U - dr - U * 2.6, U * 0.7); c.fill();
      c.restore();
      paintSand(c, sc, { seed: 84, top: '#f0e4c4', mid: '#d4c094', bot: '#8a7650', crest: 'rgba(255,255,240,0.5)', specks: ['rgba(255,250,230,0.7)', 'rgba(200,170,110,0.5)', 'rgba(255,200,180,0.5)', 'rgba(120,100,70,0.35)'], pebbles: 10, pebCols: ['#f4f0e8', '#d8d0c0', '#e8c0b0'] });
      // the mosaic floor: marble slabs, a few cracked, and a sun inlaid before the temple
      c.save(); c.clip(sc.sandPath);
      for (let x = sc.ix0; x < sc.ix1; x += U * 4.2) { const fl = sc.floor(x); for (let row = 0; row < 3; row++) { const y = fl + U * (0.8 + row * 2.6), w = U * 4, off = row % 2 ? U * 2 : 0; c.fillStyle = r() < 0.5 ? 'rgba(255,252,245,0.28)' : 'rgba(220,210,190,0.22)'; c.fillRect(x + off, y, w - U * 0.2, U * 2.3); if (r() < 0.12) { c.beginPath(); c.moveTo(x + off + w * 0.2, y); c.lineTo(x + off + w * 0.5, y + U * 1.2); c.lineTo(x + off + w * 0.7, y + U * 2.3); c.strokeStyle = 'rgba(90,70,40,0.4)'; c.lineWidth = 1; c.stroke(); } } }
      const sx = cx, fl = sc.floor(cx), sy = fl + (sc.iy1 - fl) * 0.62, sr = Math.min(sc.iw * 0.07, (sc.iy1 - fl) * 1.2);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.beginPath(); c.moveTo(sx + Math.cos(a) * sr * 0.45, sy + Math.sin(a) * sr * 0.2); c.lineTo(sx + Math.cos(a + 0.12) * sr, sy + Math.sin(a + 0.12) * sr * 0.42); c.lineTo(sx + Math.cos(a - 0.12) * sr, sy + Math.sin(a - 0.12) * sr * 0.42); c.closePath(); c.fillStyle = i % 2 ? 'rgba(230,170,60,0.55)' : 'rgba(60,150,180,0.45)'; c.fill(); }
      ellipse(c, sx, sy, sr * 0.42, sr * 0.19); c.fillStyle = 'rgba(240,190,70,0.7)'; c.fill();
      c.restore();
    },
    paintMid(c, sc) {
      const U = sc.U, T = sc.temple, ch = T.base - T.top, cw = T.cw;
      const marble = (x0, x1) => lg(c, x0, 0, x1, 0, [[0, '#a8a498'], [0.3, '#f4f2ea'], [0.55, '#ffffff'], [1, '#b8b4a8']]);
      // the stylobate: three steps
      for (let s = 0; s < 3; s++) { const y = T.base - s * U * 0.8, ext = U * (3 - s) * 1.1; c.fillStyle = marble(T.x0 - ext, T.x1 + ext); c.fillRect(T.x0 - cw - ext, y - U * 0.8, T.x1 - T.x0 + cw * 2 + ext * 2, U * 0.85); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(T.x0 - cw - ext, y - U * 0.08, T.x1 - T.x0 + cw * 2 + ext * 2, U * 0.12); }
      const ct = T.top + U * 2.2, cb = T.base - U * 2.4;
      T.cols.forEach((x, i) => {
        const broken = i === 4;
        const top = broken ? ct + ch * 0.38 : ct;
        c.fillStyle = marble(x - cw, x + cw); c.fillRect(x - cw, top, cw * 2, cb - top);
        c.strokeStyle = 'rgba(90,90,80,0.3)'; c.lineWidth = Math.max(0.6, U * 0.09);
        for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * cw * 0.38, top + U * 0.5); c.lineTo(x + k * cw * 0.38, cb - U * 0.3); c.stroke(); }
        c.fillStyle = marble(x - cw * 1.3, x + cw * 1.3); c.fillRect(x - cw * 1.3, cb - U * 0.2, cw * 2.6, U * 0.9);
        if (broken) { c.beginPath(); c.moveTo(x - cw, top); c.lineTo(x - cw * 0.3, top - U * 1.2); c.lineTo(x + cw * 0.2, top - U * 0.3); c.lineTo(x + cw, top - U * 1.6); c.lineTo(x + cw, top + U * 0.2); c.lineTo(x - cw, top + U * 0.2); c.closePath(); c.fillStyle = '#e8e6dc'; c.fill(); }
        else { c.fillStyle = marble(x - cw * 1.5, x + cw * 1.5); c.fillRect(x - cw * 1.5, ct - U * 0.9, cw * 3, U * 0.9); for (const s of [-1, 1]) { circle(c, x + s * cw * 1.25, ct - U * 0.3, U * 0.55); c.fillStyle = '#e0dcd0'; c.fill(); circle(c, x + s * cw * 1.25, ct - U * 0.3, U * 0.22); c.fillStyle = '#a8a498'; c.fill(); } }
        // a glyph on each column, dark until lit
        starPath(c, x, lerp(ct, cb, 0.42), cw * 0.55, 6, 0.45); c.fillStyle = 'rgba(120,110,90,0.35)'; c.fill();
      });
      // the entablature and pediment, with a gold frieze; one corner broken away and fallen
      const ex0 = T.x0 - cw * 2.2, ex1 = T.x1 + cw * 2.2, ey = T.top;
      c.fillStyle = marble(ex0, ex1); c.fillRect(ex0, ey, ex1 - ex0, U * 2.2);
      c.fillStyle = 'rgba(210,170,70,0.9)'; c.fillRect(ex0, ey + U * 0.9, ex1 - ex0, U * 0.45);
      for (let x = ex0 + U; x < ex1 - U; x += U * 1.6) { c.fillStyle = '#7a5a1a'; c.fillRect(x, ey + U * 0.95, U * 0.3, U * 0.35); }
      c.beginPath(); c.moveTo(ex0 - U * 0.5, ey); c.lineTo((ex0 + ex1) / 2, ey - ch * 0.22); c.lineTo(ex1 - (ex1 - ex0) * 0.12, ey - ch * 0.22 * 0.24); c.lineTo(ex1 - (ex1 - ex0) * 0.17, ey); c.closePath();
      c.fillStyle = marble(ex0, ex1); c.fill(); c.strokeStyle = 'rgba(80,80,70,0.4)'; c.lineWidth = Math.max(0.6, U * 0.12); c.stroke();
      const pcx = (ex0 + ex1) / 2; circle(c, pcx, ey - ch * 0.09, U * 1.3); c.fillStyle = lg(c, pcx, ey - ch * 0.14, pcx, ey - ch * 0.04, [[0, '#fff0b0'], [1, '#b8862a']]); c.fill();
      // the fallen corner, on the sand by the steps
      c.save(); c.translate(T.x1 + cw * 3.2, T.base - U * 0.6); c.rotate(0.18); c.fillStyle = marble(-U * 3, U * 3); c.fillRect(-U * 3, -U * 1.6, U * 6, U * 1.6); c.fillStyle = 'rgba(210,170,70,0.8)'; c.fillRect(-U * 3, -U * 1.0, U * 6, U * 0.35); c.restore();
      // the goddess: a robed figure on a plinth, one arm raised, the sun in her hands
      const G = sc.goddess, gx = G.x, gb = G.base, h = G.h;
      c.fillStyle = marble(gx - h * 0.18, gx + h * 0.18); c.fillRect(gx - h * 0.17, gb - h * 0.22, h * 0.34, h * 0.22);
      c.fillStyle = 'rgba(210,170,70,0.85)'; c.fillRect(gx - h * 0.17, gb - h * 0.2, h * 0.34, U * 0.4); c.fillRect(gx - h * 0.17, gb - U * 0.6, h * 0.34, U * 0.4);
      c.fillStyle = marble(gx - h * 0.2, gx + h * 0.2); c.fillRect(gx - h * 0.2, gb - h * 0.25, h * 0.4, h * 0.04);
      const fy = gb - h * 0.25;
      c.beginPath(); c.moveTo(gx - h * 0.11, fy); c.quadraticCurveTo(gx - h * 0.1, fy - h * 0.3, gx - h * 0.06, fy - h * 0.5); c.lineTo(gx - h * 0.08, fy - h * 0.58); c.quadraticCurveTo(gx - h * 0.02, fy - h * 0.63, gx + h * 0.05, fy - h * 0.58); c.lineTo(gx + h * 0.06, fy - h * 0.48); c.quadraticCurveTo(gx + h * 0.09, fy - h * 0.3, gx + h * 0.12, fy); c.closePath();
      c.fillStyle = marble(gx - h * 0.12, gx + h * 0.12); c.fill();
      c.strokeStyle = 'rgba(110,110,100,0.35)'; c.lineWidth = Math.max(0.6, U * 0.1);
      for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(gx - h * 0.07 + k * h * 0.035, fy - h * 0.45); c.quadraticCurveTo(gx - h * 0.08 + k * h * 0.04, fy - h * 0.2, gx - h * 0.1 + k * h * 0.05, fy); c.stroke(); }
      circle(c, gx, fy - h * 0.66, h * 0.05); c.fillStyle = '#f2f0e8'; c.fill();
      c.beginPath(); c.arc(gx - h * 0.005, fy - h * 0.67, h * 0.055, Math.PI * 0.9, Math.PI * 2.05); c.strokeStyle = '#c8c0a8'; c.lineWidth = Math.max(1, h * 0.025); c.stroke();
      c.lineCap = 'round'; c.strokeStyle = '#ecead8'; c.lineWidth = Math.max(1.5, h * 0.035);
      c.beginPath(); c.moveTo(gx - h * 0.06, fy - h * 0.56); c.quadraticCurveTo(gx - h * 0.1, fy - h * 0.7, gx - h * 0.02, G.orb[1] + h * 0.05); c.stroke();
      c.beginPath(); c.moveTo(gx + h * 0.05, fy - h * 0.56); c.quadraticCurveTo(gx + h * 0.11, fy - h * 0.7, gx + h * 0.07, G.orb[1] + h * 0.05); c.stroke();
      c.beginPath(); c.moveTo(G.orb[0] - h * 0.07, G.orb[1] + h * 0.06); c.quadraticCurveTo(G.orb[0], G.orb[1] + h * 0.11, G.orb[0] + h * 0.07, G.orb[1] + h * 0.06); c.strokeStyle = '#d8b050'; c.lineWidth = Math.max(1, U * 0.35); c.stroke();
      // the fountain: a basin on a fluted stem, a smaller bowl above, a shell at the top
      const F = sc.fountain, fx = F.x, fb = F.base, fw = F.w;
      c.fillStyle = marble(fx - fw * 1.1, fx + fw * 1.1);
      c.beginPath(); c.moveTo(fx - fw * 1.1, fb - fw * 0.55); c.quadraticCurveTo(fx, fb + fw * 0.1, fx + fw * 1.1, fb - fw * 0.55); c.lineTo(fx + fw * 1.0, fb - fw * 0.7); c.lineTo(fx - fw * 1.0, fb - fw * 0.7); c.closePath(); c.fill();
      ellipse(c, fx, fb - fw * 0.7, fw * 1.02, fw * 0.16); c.fillStyle = '#5ab8d0'; c.fill(); c.strokeStyle = '#e8e4d8'; c.lineWidth = Math.max(1, U * 0.3); c.stroke();
      c.fillStyle = marble(fx - fw * 0.2, fx + fw * 0.2); c.fillRect(fx - fw * 0.13, fb - fw * 1.35, fw * 0.26, fw * 0.66); c.fillRect(fx - fw * 0.22, fb - fw * 0.05 - U * 0.4, fw * 0.44, U * 0.8);
      c.beginPath(); c.moveTo(fx - fw * 0.55, fb - fw * 1.3); c.quadraticCurveTo(fx, fb - fw * 1.0, fx + fw * 0.55, fb - fw * 1.3); c.lineTo(fx + fw * 0.5, fb - fw * 1.4); c.lineTo(fx - fw * 0.5, fb - fw * 1.4); c.closePath(); c.fillStyle = marble(fx - fw * 0.55, fx + fw * 0.55); c.fill();
      ellipse(c, fx, fb - fw * 1.4, fw * 0.5, fw * 0.09); c.fillStyle = '#5ab8d0'; c.fill();
      c.beginPath(); for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; c.lineTo(fx + Math.cos(a) * fw * 0.24, fb - fw * 1.45 + Math.sin(a) * fw * 0.2); } c.closePath(); c.fillStyle = '#f4c0a8'; c.fill();
      // gold trim on the basin
      c.strokeStyle = 'rgba(210,170,70,0.9)'; c.lineWidth = Math.max(1, U * 0.2); c.beginPath(); c.moveTo(fx - fw * 1.08, fb - fw * 0.6); c.quadraticCurveTo(fx, fb + fw * 0.02, fx + fw * 1.08, fb - fw * 0.6); c.stroke();
    },
    paintFg(c, sc) {
      const U = sc.U, ring = frameRing(c, sc), r = rng(185);
      c.fillStyle = lg(c, 0, 0, sc.W, sc.H, [[0, '#f8f6f0'], [0.5, '#e4e0d6'], [1, '#c8c2b4']]); c.fill(ring, 'evenodd');
      // veins in the marble
      c.save(); c.clip(ring, 'evenodd');
      for (let i = 0; i < 26; i++) { let x = r() * sc.W, y = r() * sc.H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.3) * U * 5; y += (r() - 0.5) * U * 3; c.lineTo(x, y); } c.strokeStyle = r() < 0.5 ? 'rgba(140,130,120,0.22)' : 'rgba(200,170,110,0.25)'; c.lineWidth = Math.max(0.5, U * (0.06 + r() * 0.1)); c.stroke(); }
      c.restore();
      const gold = '#d4a440', i1 = U * 0.55;
      c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.3); c.strokeRect(i1, i1, sc.W - i1 * 2, sc.H - i1 * 2);
      c.lineWidth = Math.max(1, U * 0.22); c.strokeRect(sc.ix0 - U * 0.4, sc.iy0 - U * 0.4, sc.iw + U * 0.8, sc.ih + U * 0.8);
      // a Greek key along the top and bottom rails
      const key = (y0, h) => {
        const s = h / 4; c.beginPath();
        for (let x = U * 4; x < sc.W - U * 4 - s * 4; x += s * 4) { c.moveTo(x, y0 + h); c.lineTo(x, y0); c.lineTo(x + s * 3, y0); c.lineTo(x + s * 3, y0 + s * 2); c.lineTo(x + s, y0 + s * 2); c.lineTo(x + s, y0 + s); c.lineTo(x + s * 2, y0 + s); c.moveTo(x, y0 + h); c.lineTo(x + s * 4, y0 + h); }
        c.strokeStyle = gold; c.lineWidth = Math.max(0.8, s * 0.32); c.stroke();
      };
      const kh = Math.min(sc.iy0 * 0.42, U * 1.5);
      key(sc.iy0 / 2 - kh / 2, kh); key(sc.iy1 + (sc.H - sc.iy1) / 2 - kh / 2, kh);
      // columns down both side rails
      for (const x of [sc.ix0 / 2, sc.ix1 + (sc.W - sc.ix1) / 2]) {
        const w = Math.min(sc.ix0 * 0.36, U * 1.3), y0 = sc.iy0 + U * 1.2, y1 = sc.iy1 - U * 1.2;
        c.fillStyle = lg(c, x - w, 0, x + w, 0, [[0, '#b8b2a4'], [0.4, '#ffffff'], [1, '#a8a294']]); c.fillRect(x - w, y0, w * 2, y1 - y0);
        c.strokeStyle = 'rgba(120,110,100,0.35)'; c.lineWidth = Math.max(0.5, U * 0.08);
        for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * w * 0.5, y0 + U); c.lineTo(x + k * w * 0.5, y1 - U); c.stroke(); }
        c.fillStyle = gold; c.fillRect(x - w * 1.4, y0 - U * 0.6, w * 2.8, U * 0.6); c.fillRect(x - w * 1.4, y1, w * 2.8, U * 0.6);
      }
      // the crest: a golden sun with a trident through it
      const mx = sc.W / 2, my = sc.iy0 / 2, R = Math.min(sc.iy0 * 0.36, U * 1.5);
      c.fillStyle = '#f4ead0'; c.fillRect(mx - R * 3.2, my - R * 1.15, R * 6.4, R * 2.3);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.beginPath(); c.moveTo(mx + Math.cos(a) * R * 1.05, my + Math.sin(a) * R * 1.05); c.lineTo(mx + Math.cos(a) * R * (i % 2 ? 1.4 : 1.75), my + Math.sin(a) * R * (i % 2 ? 1.4 : 1.75)); c.strokeStyle = gold; c.lineWidth = Math.max(1, U * 0.16); c.stroke(); }
      circle(c, mx, my, R); c.fillStyle = lg(c, mx, my - R, mx, my + R, [[0, '#fff2c0'], [1, '#b8862a']]); c.fill();
      c.strokeStyle = '#7a5a1a'; c.lineWidth = Math.max(1, U * 0.14); c.beginPath(); c.moveTo(mx, my + R * 0.8); c.lineTo(mx, my - R * 0.7); c.moveTo(mx - R * 0.5, my - R * 0.2); c.lineTo(mx - R * 0.5, my - R * 0.65); c.moveTo(mx + R * 0.5, my - R * 0.2); c.lineTo(mx + R * 0.5, my - R * 0.65); c.moveTo(mx - R * 0.5, my - R * 0.2); c.quadraticCurveTo(mx, my + R * 0.1, mx + R * 0.5, my - R * 0.2); c.stroke();
      glass(c, sc, { sheen: 0.07 });
      frameBevel(c, sc, 'rgba(255,255,255,0.6)', 'rgba(80,70,50,0.5)');
    },
    back(c, sc, t) {
      const U = sc.U, w = sc.wake;
      shafts(c, sc, t, { n: 5, col: '#fffbe0', alpha: 0.11, w: 4, spread: 2, slant: 0.08, seed: 21, u0: 0.12, u1: 0.88 });
      drawCaustics(c, sc, t, sc.sandPath, 0.14);
      c.save(); c.globalCompositeOperation = 'lighter';
      // the city's windows: a soft flicker now and then; all of them alight when it wakes
      for (const W of sc.windows) { const a = w * (0.6 + 0.4 * Math.sin(t * 3 + W.ph)) + (Math.sin(t * 0.3 + W.ph * 5) > 0.985 ? 0.35 : 0); if (a < 0.02) continue; c.fillStyle = `rgba(255,220,130,${a})`; c.fillRect(W.x - W.s / 2, W.y - W.s, W.s, W.s * 1.4); circle(c, W.x, W.y, W.s * 3); c.fillStyle = `rgba(255,210,120,${a * 0.2})`; c.fill(); }
      drawMotes(c, sc, t, w > 0.05 ? '255,230,150' : '255,250,220');
      c.restore();
      drawLayer(c, sc, t, 'back');
      drawBubbles(c, sc, b => b.z > 0.8);
    },
    mid(c, sc, t) {
      const U = sc.U, T = sc.temple, G = sc.goddess, w = sc.wake;
      c.save(); c.globalCompositeOperation = 'lighter';
      // glyphs on the columns, lit at a touch, and all of them as the city wakes
      const ct = T.top + U * 2.2, cb = T.base - U * 2.4;
      T.cols.forEach((x, i) => { const g = Math.max(T.lit[i], w); if (g < 0.02) return; const y = lerp(ct, cb, 0.42); circle(c, x, y, T.cw * 2.4); c.fillStyle = rg(c, x, y, 0, x, y, T.cw * 2.4, [[0, `rgba(255,220,120,${g * 0.45})`], [1, 'rgba(255,220,120,0)']]); c.fill(); starPath(c, x, y, T.cw * 0.55, 6, 0.45); c.fillStyle = `rgba(255,240,180,${g})`; c.fill(); });
      // the sun in the goddess's hands, and the rings of light it sends out
      const [ox, oy] = G.orb, R = G.h * 0.075, g = 0.35 + 0.1 * Math.sin(t * 1.2) + G.glow * 0.6 + w;
      if (w > 0.05) { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + t * 0.15, L = R * (5 + 3 * Math.sin(t * 2 + i)) * w; c.beginPath(); c.moveTo(ox + Math.cos(a) * R, oy + Math.sin(a) * R); c.lineTo(ox + Math.cos(a - 0.05) * L, oy + Math.sin(a - 0.05) * L); c.lineTo(ox + Math.cos(a + 0.05) * L, oy + Math.sin(a + 0.05) * L); c.closePath(); c.fillStyle = `rgba(255,230,140,${0.25 * w})`; c.fill(); } }
      circle(c, ox, oy, R * (4 + g * 3)); c.fillStyle = rg(c, ox, oy, 0, ox, oy, R * (4 + g * 3), [[0, `rgba(255,225,130,${Math.min(0.8, 0.3 + g * 0.35)})`], [1, 'rgba(255,200,90,0)']]); c.fill();
      for (const q of G.rings) { const k = q.t / 2; circle(c, ox, oy, R * (1.5 + k * 10)); c.strokeStyle = `rgba(255,235,160,${0.6 * (1 - k)})`; c.lineWidth = Math.max(1, U * 0.3 * (1 - k)); c.stroke(); }
      c.restore();
      circle(c, ox, oy, R); c.fillStyle = rg(c, ox - R * 0.3, oy - R * 0.35, 0, ox, oy, R * 1.1, [[0, '#ffffff'], [0.4, '#ffe58a'], [1, '#e09a2a']]); c.fill();
      drawLayer(c, sc, t, 'mid');
      drawBubbles(c, sc, b => b.z <= 0.8);
    },
    front(c, sc, t) {
      const U = sc.U;
      // the braziers: gold bowls on three legs, burning with sea-fire when lit
      for (const B of sc.braziers) {
        const { x, y, s } = B;
        c.strokeStyle = '#a87a24'; c.lineWidth = Math.max(1, s * 0.22); c.lineCap = 'round';
        for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(x + d * s * 0.5, y - s * 1.3); c.lineTo(x + d * s * 0.95, y); c.stroke(); }
        c.beginPath(); c.moveTo(x - s * 1.05, y - s * 1.75); c.quadraticCurveTo(x, y - s * 0.7, x + s * 1.05, y - s * 1.75); c.closePath();
        c.fillStyle = lg(c, x - s, 0, x + s, 0, [[0, '#6a4a14'], [0.4, '#f0c860'], [0.55, '#fff0b0'], [1, '#8a6420']]); c.fill();
        ellipse(c, x, y - s * 1.75, s * 1.05, s * 0.25); c.fillStyle = '#3a2a10'; c.fill();
        const L = B.lit, f = B.flick;
        c.save(); c.globalCompositeOperation = 'lighter';
        if (L > 0.02) {
          circle(c, x, y - s * 2.6, s * (3 + L * 2)); c.fillStyle = rg(c, x, y - s * 2.6, 0, x, y - s * 2.6, s * (3 + L * 2), [[0, `rgba(120,230,255,${0.35 * L})`], [1, 'rgba(120,230,255,0)']]); c.fill();
          for (let k = 0; k < 3; k++) {
            const hh = s * (2.2 + k * 0.5) * L * (0.85 + 0.15 * Math.sin(t * 9 + f + k)), ww = s * (0.75 - k * 0.18);
            c.beginPath(); c.moveTo(x - ww, y - s * 1.8); c.quadraticCurveTo(x - ww * 0.9 + Math.sin(t * 7 + k + f) * s * 0.2, y - s * 1.8 - hh * 0.6, x + Math.sin(t * 5 + f + k) * s * 0.3, y - s * 1.8 - hh); c.quadraticCurveTo(x + ww * 0.9, y - s * 1.8 - hh * 0.5, x + ww, y - s * 1.8); c.closePath();
            c.fillStyle = k === 2 ? `rgba(255,255,255,${0.7 * L})` : k === 1 ? `rgba(160,240,255,${0.6 * L})` : `rgba(60,170,255,${0.5 * L})`; c.fill();
          }
        } else { circle(c, x, y - s * 1.8, s * 0.5); c.fillStyle = `rgba(255,140,60,${0.25 + 0.1 * Math.sin(t * 2 + f)})`; c.fill(); }
        c.restore();
      }
      if (sc.sparks.length) { c.save(); c.globalCompositeOperation = 'lighter'; for (const p of sc.sparks) { const a = Math.min(1, p.life - p.t); circle(c, p.x, p.y, U * 0.25 * p.s); c.fillStyle = p.gold ? `rgba(255,220,120,${a})` : `rgba(160,240,255,${a})`; c.fill(); } c.restore(); }
      drawLayer(c, sc, t, 'front');
      surface(c, sc, t, sc.ix0, sc.ix1, '#f0ffff');
    },
    step(sc, dt, t, api) {
      const U = sc.U, T = sc.temple, G = sc.goddess, F = sc.fountain;
      sc.wake = Math.max(0, sc.wake - dt / (sc.wake > 0.6 ? 14 : 6));
      G.glow = Math.max(0, G.glow - dt * 0.6);
      for (let i = G.rings.length - 1; i >= 0; i--) { G.rings[i].t += dt; if (G.rings[i].t > 2) G.rings.splice(i, 1); }
      for (let i = 0; i < 6; i++) T.lit[i] = Math.max(0, T.lit[i] - dt * 0.5);
      F.burst = Math.max(0, F.burst - dt);
      if (F.burst > 0 && Math.random() < dt * 30) bubble(sc, F.x + (Math.random() - 0.5) * F.w * 0.5, F.base - F.w * 1.5, U * (0.15 + Math.random() * 0.3), { z: 0.7, vy: U * 8 });
      for (const B of sc.braziers) {
        const was = B.lit; B.lit = Math.max(0, B.lit - dt / 10);
        if (B.lit > 0.05 && Math.random() < dt * 6 && sc.sparks.length < 80) sc.sparks.push({ x: B.x + (Math.random() - 0.5) * B.s, y: B.y - B.s * 3, vx: (Math.random() - 0.5) * U, vy: -U * (2 + Math.random() * 2), s: 0.6 + Math.random() * 0.6, t: 0, life: 1.5 + Math.random() });
        if (was > 0.02 && B.lit <= 0.02) B.lit = 0;
      }
      if (sc.wake > 0.3 && Math.random() < dt * 10 && sc.sparks.length < 80) sc.sparks.push({ x: sc.ix0 + Math.random() * sc.iw, y: sc.surf + Math.random() * sc.ih * 0.4, vx: (Math.random() - 0.5) * U, vy: U * (0.5 + Math.random()), s: 0.8 + Math.random(), t: 0, life: 3 + Math.random() * 2, gold: true });
      for (let i = sc.sparks.length - 1; i >= 0; i--) { const p = sc.sparks[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.life) sc.sparks.splice(i, 1); }
      if (sc.wake < 0.5 && sc.braziers.every(B => B.lit > 0.02)) this.wakeCity(sc, api);
    },
    tap(sc, x, y, api) {
      const U = sc.U, T = sc.temple, G = sc.goddess, F = sc.fountain;
      for (const B of sc.braziers) if (Math.abs(x - B.x) < B.s * 1.7 && y > B.y - B.s * 4.2 && y < B.y + B.s * 0.6) { B.lit = 1; api.play('brazier', B.i); return true; }
      const [ox, oy] = G.orb;
      if (Math.hypot(x - ox, y - oy) < G.h * 0.16 || (Math.abs(x - G.x) < G.h * 0.17 && y > oy && y < G.base)) { G.glow = 1; G.rings.push({ t: 0 }); api.play('orb'); api.attract(ox, oy, 5, 'all'); return true; }
      if (Math.abs(x - F.x) < F.w * 1.15 && y > F.base - F.w * 1.7 && y < F.base + U) { F.burst = 1.6; api.play('fountain'); api.lift(F.x, F.base - F.w * 1.4, sc.surf + U * 4, F.w * 1.2, 3); return true; }
      for (let i = 0; i < 6; i++) { const cx = T.cols[i]; if (Math.abs(x - cx) < T.cw * 1.6 && y > T.top && y < T.base) { T.lit[i] = 1; api.play('column'); return true; } }
      if (y > T.top - (T.base - T.top) * 0.25 && y < T.top + U * 2.5 && x > T.x0 - T.cw * 2 && x < T.x1 + T.cw * 2) { api.procession('weave', 5); api.play('column'); T.lit = T.lit.map(() => 0.8); return true; }
      return false;
    },
    wakeCity(sc, api) {
      sc.wake = 1; sc.goddess.glow = 1.5;
      for (let i = 0; i < 3; i++) setTimeout(() => sc.goddess.rings.push({ t: 0 }), i * 350);
      api.play('citywakes');
      api.party();
      if (api.ready('sun')) { api.use('sun', 12 * 3600e3); setTimeout(() => api.pearl(sc.goddess.orb[0], sc.goddess.orb[1], 50 + Math.floor(Math.random() * 31), 'extreme'), 1400); }
    },
  };

  /* Where the GPU's caustics land (red: sand and decor) and where the water is (green). */
  function lightMask(sc, k = 0.5) {
    const c = mkCanvas(sc.W * k, sc.H * k), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.setTransform(k, 0, 0, k, 0, 0);
    x.fillStyle = 'rgb(0,255,0)';
    if (sc.waterPath) x.fill(sc.waterPath); else x.fillRect(sc.ix0, sc.surf, sc.iw, sc.iy1 - sc.surf);
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = 'rgb(255,0,0)'; x.fill(sc.sandPath);
    if (sc.mid) {
      const m = mkCanvas(c.width, c.height), mx = m.getContext('2d');
      mx.drawImage(sc.mid, 0, 0, m.width, m.height);
      mx.globalCompositeOperation = 'source-in'; mx.fillStyle = 'rgb(190,0,0)'; mx.fillRect(0, 0, m.width, m.height);
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(m, 0, 0);
    }
    // decorations standing on the sand catch the caustics too
    if (sc.decos && sc.decos.length && typeof Deco !== 'undefined') {
      const m = mkCanvas(c.width, c.height), mx = m.getContext('2d');
      Deco.maskOnto(mx, sc, k);
      mx.globalCompositeOperation = 'source-in'; mx.fillStyle = 'rgb(190,0,0)'; mx.fillRect(0, 0, m.width, m.height);
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(m, 0, 0);
    }
    return c;
  }
  /* How the GPU lights each tank. */
  const GLP = {
    bowl: { caustic: 0.32, lightCol: [0.85, 0.93, 1.0], shimmer: 0.9, rays: 0.3, rayCol: [0.82, 0.88, 1.0], rayThr: 0.55, flicker: 0, density: 0.7, bloomThr: 0.78, bloom1: 0.35, bloom2: 0.4, edge: 8, ca: 1.3, sheen: 0, vignette: 0.32, grade: 1 },
    reed: { caustic: 0.85, lightCol: [0.9, 1.0, 0.86], shimmer: 1, rays: 0.85, rayCol: [0.85, 1.0, 0.92], rayThr: 0.26, flicker: 1, density: 0.95, bloomThr: 0.7, bloom1: 0.4, bloom2: 0.45, edge: 13, ca: 1.3, sheen: 1, vignette: 0.28, grade: 1 },
    lily: { caustic: 0.85, lightCol: [1.0, 0.96, 0.78], shimmer: 1, rays: 0.95, rayCol: [1.0, 0.95, 0.75], rayThr: 0.26, flicker: 1, density: 0.95, bloomThr: 0.7, bloom1: 0.42, bloom2: 0.45, edge: 13, ca: 1.3, sheen: 0.9, vignette: 0.28, grade: 1 },
    reef: { caustic: 0.7, lightCol: [0.92, 1.0, 1.0], shimmer: 1, rays: 0.8, rayCol: [0.88, 0.98, 1.0], rayThr: 0.34, flicker: 1, density: 0.95, bloomThr: 0.86, bloom1: 0.28, bloom2: 0.32, edge: 13, ca: 1.3, sheen: 1, vignette: 0.26, grade: 1 },
    wreck: { caustic: 0.6, lightCol: [0.8, 0.95, 1.0], shimmer: 1, rays: 1.35, rayCol: [0.78, 0.93, 1.0], rayThr: 0.2, flicker: 1, density: 1.0, bloomThr: 0.66, bloom1: 0.45, bloom2: 0.5, edge: 13, ca: 1.4, sheen: 0.9, vignette: 0.34, grade: 1 },
    palace: { caustic: 0.3, lightCol: [0.8, 0.86, 1.0], shimmer: 0.9, rays: 0.5, rayCol: [0.8, 0.85, 1.0], rayThr: 0.26, flicker: 0.6, density: 0.9, bloomThr: 0.74, bloom1: 0.5, bloom2: 0.6, edge: 14, ca: 1.4, sheen: 0.6, vignette: 0.32, grade: 1 },
    observatory: { caustic: 0.28, lightCol: [0.86, 0.8, 1.0], shimmer: 0.85, rays: 0.55, rayCol: [0.84, 0.8, 1.0], rayThr: 0.3, flicker: 0.5, density: 0.9, bloomThr: 0.7, bloom1: 0.55, bloom2: 0.62, edge: 14, ca: 1.4, sheen: 0.6, vignette: 0.34, grade: 1 },
    trench: { caustic: 0.08, lightCol: [0.6, 0.85, 1.0], shimmer: 0.7, rays: 0.3, rayCol: [0.55, 0.8, 1.0], rayThr: 0.45, flicker: 0.3, density: 1.0, bloomThr: 0.55, bloom1: 0.7, bloom2: 0.75, edge: 14, ca: 1.5, sheen: 0.4, vignette: 0.42, grade: 1 },
    atlantis: { caustic: 0.5, lightCol: [1.0, 0.97, 0.88], shimmer: 0.9, rays: 0.6, rayCol: [1.0, 0.96, 0.86], rayThr: 0.32, flicker: 0.8, density: 0.9, bloomThr: 0.93, bloom1: 0.2, bloom2: 0.24, edge: 14, ca: 1.2, sheen: 0.8, vignette: 0.26, grade: 1 },
  };
  /* Everything the GPU needs to light this scene. */
  function glScene(sc) {
    const P = Object.assign({}, GLP[sc.id] || GLP.reed), W = sc.W, H = sc.H;
    P.recv = lightMask(sc);
    P.water = [sc.ix0 / W, sc.surf / H, sc.ix1 / W, sc.iy1 / H];
    P.glass = [sc.ix0 / W, sc.iy0 / H, sc.ix1 / W, sc.iy1 / H];
    if (sc.bowl) {
      const b = sc.bowl, w = sc.win;
      P.bowl = [b.cx / W, b.cy / H, b.R / H];
      P.light = [w.mx / W, 1 - w.my / H];
      P.band = [1 - w.y1 / H, 1 - w.y0 / H, w.x0 / W, w.x1 / W];
    } else {
      P.bowl = null;
      P.light = [0.5 + (sc.id === 'wreck' ? -0.35 : 0.08), 1.7];
      P.band = [1 - (sc.surf + sc.ih * 0.07) / H, 1 - sc.surf / H, sc.ix0 / W, sc.ix1 / W];
    }
    return P;
  }
  const back = (c, sc, t) => ENVS[sc.id].back(c, sc, t);
  const mid = (c, sc, t) => { if (sc.mid) c.drawImage(sc.mid, 0, 0, sc.W, sc.H); ENVS[sc.id].mid(c, sc, t); };
  // `under` draws between the front decor and the glass (the aquarium puts its pearls there)
  const front = (c, sc, t, under) => { ENVS[sc.id].front(c, sc, t); if (under) under(); c.drawImage(sc.fg, 0, 0, sc.W, sc.H); };
  const tap = (sc, x, y, api) => ENVS[sc.id].tap(sc, x, y, api);
  const shoo = sc => { if (ENVS[sc.id].shoo) ENVS[sc.id].shoo(sc); };

  return { build, step, back, mid, front, tap, brush, bubble, shoo, insideEll, strandPts, rgba, mix, glScene };
})();
