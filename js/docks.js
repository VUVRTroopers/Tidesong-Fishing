/* Tidesong — the dock you stand on, different on every water.
   Cross planks in perspective (each its own tone, with grain, knots, butt joints and nails), the far edge
   catching the light, the end of the dock with its plank ends, and a mooring post standing in the water
   with the water lapping round it and along the dock's side. Every water dresses it in its own way:
   Mistwillow's weathered boards with moss, a coil of rope and a tin of worms, a dragonfly that comes to
   rest on the post; Lanternfen's dark boardwalk under a paper lantern swaying on a crook, its light
   pooling on the planks and a moth circling it; Coralspire's sun-bleached boards with rope lashings,
   a starfish and shells, the lagoon's light dancing over them and a hermit crab now and then; Frostveil's
   boards under snow, icicles glinting and dripping, footprints and a little candle lantern; Dragonmere's
   red lacquered boards, a stone lantern with a living flame and embers, blossom petals settling;
   Sirensong's wet, weathered planks with moonlight sliding over them, barnacles, kelp and a net of
   softly glowing glass floats; Emberfern's dark, ash-dusted boards with a fossil slab, chunks of
   obsidian, a vine up the post and a clay pot of coals, sparks lifting off it.
   What never moves is painted once per size into an offscreen canvas; what lives is drawn each frame.
   scenes.js calls draw() in place of the old plain dock. */
'use strict';

const Docks = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgb = (c, k = 1, a = 1) => { const [r, g, b] = Array.isArray(c) ? c : hex(c); return `rgba(${Math.round(clamp(r * k, 0, 255))},${Math.round(clamp(g * k, 0, 255))},${Math.round(clamp(b * k, 0, 255))},${a})`; };
  const mixc = (a, b, k) => { const A = hex(a), B = hex(b); return A.map((v, i) => Math.round(v + (B[i] - v) * k)); };

  /* Each water's wood and light. plank: base tones; grain: the grain's ink; edge: light along plank
     edges; side: the dock's end; post: the mooring post's tones; lap: the foam where water meets wood. */
  const THEME = {
    mistwillow: { plank: ['#a08a6f', '#94806a', '#ab9478', '#9a8268'], grain: '#4a3a2a', edge: 'rgba(255,242,220,0.5)', gap: 'rgba(30,22,14,0.75)', side: '#6a5642', post: ['#5a4634', '#8a7258', '#3e3024'], lap: 'rgba(240,248,240,0.55)', shade: 0.9 },
    lanternfen: { plank: ['#5c4450', '#533d49', '#634a56', '#584150'], grain: '#22161e', edge: 'rgba(255,190,150,0.28)', gap: 'rgba(12,6,12,0.85)', side: '#3a2832', post: ['#2e1f28', '#4e3644', '#1e141a'], lap: 'rgba(255,200,180,0.35)', shade: 0.9 },
    coralspire: { plank: ['#d8c8ad', '#cbbb9e', '#e0d2b8', '#d2c1a4'], grain: '#8a7a60', edge: 'rgba(255,255,248,0.65)', gap: 'rgba(60,70,70,0.55)', side: '#a3927a', post: ['#8c7a62', '#c4b296', '#6a5a46'], lap: 'rgba(255,255,255,0.7)', shade: 0.95 },
    frostveil: { plank: ['#3c4a5c', '#364456', '#425166', '#394859'], grain: '#1a2432', edge: 'rgba(200,230,255,0.4)', gap: 'rgba(6,12,22,0.85)', side: '#28354a', post: ['#24303f', '#46566a', '#161e2a'], lap: 'rgba(190,240,230,0.4)', shade: 0.85 },
    dragonmere: { plank: ['#5e1c22', '#54181d', '#66222a', '#5a1a20'], grain: '#2a080c', edge: 'rgba(255,170,140,0.35)', gap: 'rgba(14,3,6,0.85)', side: '#3e1016', post: ['#3a0c12', '#7a2028', '#26070b'], lap: 'rgba(255,190,170,0.35)', shade: 0.9 },
    emberfern: { plank: ['#5a4232', '#523c2e', '#624838', '#563f30'], grain: '#24160e', edge: 'rgba(255,190,130,0.42)', gap: 'rgba(16,8,4,0.85)', side: '#3c2a1e', post: ['#30201a', '#5a4030', '#1e140e'], lap: 'rgba(255,230,200,0.45)', shade: 0.88 },
    sirensong: { plank: ['#505a76', '#48526d', '#57627e', '#4c5672'], grain: '#1e2438', edge: 'rgba(230,220,255,0.38)', gap: 'rgba(10,10,24,0.85)', side: '#343c56', post: ['#2c3248', '#4c5674', '#1c2032'], lap: 'rgba(230,225,255,0.45)', shade: 0.88 },
  };

  /* The dock's shape on screen: the far edge (sloping a little), the right edge (leaning out toward
     you), a row of planks from the far edge to your feet, each larger the nearer it is. */
  function geo(L) {
    const m = L.m, top = L.h - m * (L.portrait ? 0.17 : 0.125), w = L.portrait ? L.w * 0.56 : Math.min(L.w * 0.35, 540), slope = m * 0.02, side = m * 0.05;
    const E = x => top + (x / w) * slope;
    const right = y => w + ((y - E(w)) / (L.h - E(w))) * side;
    const N = 6, f = v => Math.pow(v, 1.3);
    const rowY = (i, x) => E(x) + (L.h + 3 - E(x)) * f(i / N);
    // a point on the deck: u across (0 left .. 1 at the right edge), v from the far edge (0) to your feet (1)
    const at = (u, v) => { const yE = E(u * w), y = yE + (L.h - yE) * f(v), x = u * right(y); return { x, y, s: m * (0.5 + 0.5 * v) }; };
    return { m, top, w, slope, side, E, right, N, rowY, at, h: L.h, fascia: m * 0.018 };
  }

  /* ---------- the still parts, painted once ---------- */
  function paintStatic(x, L, G, id, T, P) {
    const { m, w, E, right, N, rowY } = G;
    // the planks
    for (let i = 0; i < N; i++) {
      const y0 = xx => rowY(i, xx), y1 = xx => rowY(i + 1, xx), base = T.plank[i % T.plank.length], k = 0.92 + 0.16 * hash(i, 3);
      const xr0 = right(y0(w)), xr1 = right(y1(w));
      x.beginPath(); x.moveTo(-6, y0(0)); x.lineTo(xr0, y0(w)); x.lineTo(xr1, y1(w)); x.lineTo(-6, y1(0)); x.closePath();
      const yt = y0(w * 0.5), yb = y1(w * 0.5), hgt = yb - yt;
      const g = x.createLinearGradient(0, yt, 0, yb);
      g.addColorStop(0, rgb(base, k * 1.12)); g.addColorStop(0.35, rgb(base, k)); g.addColorStop(1, rgb(base, k * T.shade * 0.86));
      x.fillStyle = g; x.fill();
      x.save(); x.clip();
      // grain: long wavy lines along the board, and a knot or two
      x.strokeStyle = rgb(T.grain, 1, 0.16); x.lineWidth = Math.max(0.6, hgt * 0.03);
      const lines = 4 + Math.round(hgt / 7);
      for (let g2 = 0; g2 < lines; g2++) {
        const q = (g2 + 0.5) / lines, ph = hash(i * 13 + g2, 1) * TAU, fr = 0.006 + 0.012 * hash(i, g2);
        x.beginPath();
        for (let px = -6; px <= xr1 + 4; px += 6) { const yy = lerp(y0(px), y1(px), q) + Math.sin(px * fr + ph) * hgt * 0.06 + Math.sin(px * fr * 3.1 + ph * 2) * hgt * 0.02; px === -6 ? x.moveTo(px, yy) : x.lineTo(px, yy); }
        x.stroke();
      }
      for (let k2 = 0; k2 < 2; k2++) {
        if (hash(i, k2 + 7) < 0.45) continue;
        const kx = (0.15 + 0.7 * hash(i, k2 + 9)) * w, ky = lerp(y0(kx), y1(kx), 0.3 + 0.4 * hash(i, k2 + 11)), kr = hgt * (0.12 + 0.1 * hash(i, k2));
        x.fillStyle = rgb(T.grain, 1, 0.35); x.beginPath(); x.ellipse(kx, ky, kr * 1.8, kr, 0, 0, TAU); x.fill();
        x.strokeStyle = rgb(T.grain, 1, 0.2); x.lineWidth = Math.max(0.5, kr * 0.25);
        for (const rr of [1.6, 2.3]) { x.beginPath(); x.ellipse(kx, ky, kr * 1.8 * rr, kr * rr, 0, 0, TAU); x.stroke(); }
      }
      // butt joints, each with its nails
      const joints = 1 + (hash(i, 5) > 0.5 ? 1 : 0);
      for (let j = 0; j < joints; j++) {
        const jx = ((j + 0.35 + 0.4 * hash(i, j + 2)) / (joints + 0.3)) * w;
        x.strokeStyle = T.gap; x.lineWidth = Math.max(1, hgt * 0.05);
        x.beginPath(); x.moveTo(jx, y0(jx)); x.lineTo(jx + hgt * 0.15, y1(jx)); x.stroke();
        for (const side of [-1, 1]) for (const qq of [0.28, 0.72]) {
          const nx = jx + side * hgt * 0.22 + hgt * 0.15 * qq, ny = lerp(y0(nx), y1(nx), qq), nr = Math.max(0.8, hgt * 0.045);
          x.fillStyle = 'rgba(20,18,16,0.55)'; x.beginPath(); x.arc(nx, ny, nr, 0, TAU); x.fill();
          x.fillStyle = 'rgba(255,255,255,0.22)'; x.beginPath(); x.arc(nx - nr * 0.3, ny - nr * 0.3, nr * 0.45, 0, TAU); x.fill();
        }
      }
      // weathering: a few lighter worn patches
      for (let k3 = 0; k3 < 3; k3++) {
        const px = hash(i * 5 + k3, 21) * w, py = lerp(y0(px), y1(px), 0.5), r = hgt * (0.6 + hash(i, k3 + 31));
        x.fillStyle = rgb(base, 1.18, 0.12); x.beginPath(); x.ellipse(px, py, r * 3, r * 0.5, 0, 0, TAU); x.fill();
      }
      x.restore();
      // the gap above it, and light along its top edge
      x.strokeStyle = T.gap; x.lineWidth = Math.max(1, hgt * 0.06);
      x.beginPath(); x.moveTo(-6, y0(0)); x.lineTo(xr0, y0(w)); x.stroke();
      x.strokeStyle = T.edge; x.lineWidth = Math.max(0.7, hgt * 0.03);
      x.beginPath(); x.moveTo(-6, y0(0) + hgt * 0.06); x.lineTo(xr0, y0(w) + hgt * 0.06); x.stroke();
    }
    // the far edge catching the light
    x.strokeStyle = T.edge; x.lineWidth = Math.max(1.2, m * 0.004);
    x.beginPath(); x.moveTo(-6, E(0)); x.lineTo(w, E(w)); x.stroke();
    // the dock's end: the plank ends, in shadow
    x.save();
    x.beginPath(); x.moveTo(w, E(w)); x.lineTo(right(L.h + 3), L.h + 3); x.lineTo(right(L.h + 3) + G.fascia * 1.6, L.h + 3); x.lineTo(w + G.fascia, E(w) + G.fascia * 0.3); x.closePath();
    x.fillStyle = T.side; x.fill(); x.clip();
    for (let i = 0; i < N; i++) {
      const ya = rowY(i, w), yb = rowY(i + 1, w), xa = right(ya), xb = right(yb), cy = (ya + yb) / 2, cx = (xa + xb) / 2 + G.fascia * 0.7;
      x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 1; x.beginPath(); x.moveTo(xa, ya); x.lineTo(xa + G.fascia * 1.3, ya); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.08)';
      for (const r of [0.25, 0.45]) { x.beginPath(); x.ellipse(cx, cy, G.fascia * r * 1.4, (yb - ya) * r, 0, 0, TAU); x.stroke(); }
    }
    x.restore();
    // the sky's light lying along the boards from the side the sun or moon is on, and the boards
    // nearest you in the dock's own shade
    G.clipDeck = c => { c.beginPath(); c.moveTo(-6, E(0)); c.lineTo(w, E(w)); c.lineTo(right(L.h + 3), L.h + 3); c.lineTo(-6, L.h + 3); c.closePath(); c.clip(); };
    x.save(); G.clipDeck(x);
    const lx = clamp(P.light ? P.light.x : 0.6, 0, 1) * L.w * 0.9, glint = P.glintRgb || '255,250,235';
    const sh = x.createRadialGradient(lx, E(lx) - m * 0.05, 0, lx, E(lx) - m * 0.05, m * 0.75);
    sh.addColorStop(0, `rgba(${glint},${0.16 * (P.glint || 0.5)})`); sh.addColorStop(1, `rgba(${glint},0)`);
    x.fillStyle = sh; x.fillRect(-6, G.top - m * 0.05, w + m * 0.1, L.h - G.top + m * 0.1);
    const nr = x.createLinearGradient(0, E(0) + (L.h - E(0)) * 0.35, 0, L.h);
    nr.addColorStop(0, 'rgba(8,6,14,0)'); nr.addColorStop(1, `rgba(8,6,14,${0.26 + 0.2 * (P.dock || 0)})`);
    x.fillStyle = nr; x.fillRect(-6, G.top, w + m * 0.1, L.h - G.top + 4);
    x.restore();
    // the dock's shade on the water beside its end, which lifts it off the water
    // (drawn skewed so that it runs parallel to the end, which leans out toward you)
    x.save();
    const kk = G.side / (L.h - E(w));
    x.transform(1, 0, kk, 1, -kk * E(w), 0);
    const sx0 = w + G.fascia * 1.7, sy0 = E(w) + m * 0.01;
    x.beginPath(); x.rect(sx0, sy0, m * 0.07, L.h - sy0 + 4); x.clip();
    const sg = x.createLinearGradient(sx0, 0, sx0 + m * 0.07, 0);
    sg.addColorStop(0, 'rgba(4,6,14,0.34)'); sg.addColorStop(1, 'rgba(4,6,14,0)');
    x.fillStyle = sg; x.fillRect(sx0, sy0, m * 0.07, L.h - sy0 + 4);
    x.globalCompositeOperation = 'destination-out';
    const sf = x.createLinearGradient(0, sy0, 0, sy0 + m * 0.05);
    sf.addColorStop(0, 'rgba(0,0,0,1)'); sf.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = sf; x.fillRect(sx0, sy0, m * 0.07, m * 0.05);
    x.restore();
    // what each water has lying about (flat things clip themselves to the deck; standing things don't)
    DRESS[id] && DRESS[id].still && DRESS[id].still(x, L, G, T, P);
    DRESS[id] && DRESS[id].stillOut && DRESS[id].stillOut(x, L, G, T, P);
    // the mooring post at the far corner, standing in the water
    post(x, L, G, T, id);
  }
  function post(x, L, G, T, id) {
    const m = G.m, px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * (id === 'lanternfen' ? 0.2 : 0.07), r = m * 0.015;
    const g = x.createLinearGradient(px - r, 0, px + r, 0);
    g.addColorStop(0, T.post[0]); g.addColorStop(0.45, T.post[1]); g.addColorStop(1, T.post[2]);
    x.fillStyle = g; x.fillRect(px - r, top, r * 2, L.h - top + 4);
    // its weathered top
    x.fillStyle = T.post[1]; x.beginPath(); x.ellipse(px, top, r, r * 0.38, 0, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 1; x.stroke();
    // grain down it
    x.strokeStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 3; i++) { const gx = px - r * 0.5 + i * r * 0.5; x.beginPath(); x.moveTo(gx, top + r * 0.4); x.lineTo(gx + Math.sin(i) * 1.5, L.h); x.stroke(); }
    // rope wrapped round it, below the top
    if (id !== 'frostveil') {
      const ry = top + m * (id === 'lanternfen' ? 0.15 : 0.03);
      x.strokeStyle = id === 'dragonmere' ? '#c8a050' : id === 'sirensong' ? '#8a8a7a' : '#b89a68'; x.lineWidth = Math.max(1.2, m * 0.005);
      for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(px - r * 1.05, ry + i * m * 0.006); x.quadraticCurveTo(px, ry + i * m * 0.006 + m * 0.004, px + r * 1.05, ry + i * m * 0.006 - m * 0.002); x.stroke(); }
    }
    G.postX = px; G.postTop = top; G.postR = r;
  }

  /* ---------- each water's own things ----------
     still: painted once, on the deck (clipped to it); stillOut: once, beyond it; live: every frame. */
  const DRESS = {
    mistwillow: {
      still(x, L, G) {
        const m = G.m;
        // moss creeping out of the seams in soft cushions, thickest toward the damp far end
        x.save(); G.clipDeck(x);
        for (let c = 0; c < 16; c++) {
          const row = Math.min(G.N - 1, Math.floor(Math.pow(hash(c, 1), 1.8) * G.N)), cx = (0.03 + 1.0 * hash(c, 2)) * G.w, cy = G.rowY(row, cx) + 1;
          const sz = m * 0.003 * (1 + row * 0.16) * (0.7 + 0.6 * hash(c, 6));
          for (let k = 0; k < 26; k++) {
            const q = c * 41 + k, a = hash(q, 3) * TAU, d = Math.pow(hash(q, 4), 0.8), px = cx + Math.cos(a) * d * sz * 6, py = cy + Math.sin(a) * d * sz * 1.3;
            const r = sz * (0.4 + 0.55 * hash(q, 5)) * (1.1 - d * 0.6), lt = hash(q, 7);
            x.fillStyle = `rgba(${Math.round(70 + 46 * lt)},${Math.round(98 + 46 * lt)},${Math.round(52 + 20 * lt)},${0.35 + 0.4 * (1 - d)})`;
            x.beginPath(); x.ellipse(px, py, r * 1.3, r * 0.8, 0, 0, TAU); x.fill();
          }
        }
        x.restore();
        // a coil of rope, its loops stacked and twisted
        coil(x, G.at(0.6, 0.6), '#b89a68');
        // a tin of worms
        tin(x, G.at(0.82, 0.38), '#7c8f6a', '#c9c2a0');
      },
      live(ctx, L, G, t, st) {
        const m = G.m;
        // dew glinting on the boards
        for (let i = 0; i < 8; i++) {
          const p = G.at(0.08 + 0.85 * hash(i, 40), 0.15 + 0.7 * hash(i, 41)), tw = Math.pow(Math.max(0, Math.sin(t * (0.9 + hash(i, 42)) + i * 2.3)), 8);
          if (tw > 0.05) star(ctx, p.x, p.y, m * 0.008 * tw, `rgba(255,252,235,${0.9 * tw})`);
        }
        leaves(ctx, L, G, t, st, ['#8fae5a', '#a8c06a', '#c9c46a']);
        dragonfly(ctx, L, G, t, st);
      },
    },
    lanternfen: {
      still(x, L, G) {
        const m = G.m;
        // damp, darker toward the water; little toadstools in the far gap
        const g = x.createLinearGradient(0, G.E(0), 0, G.E(0) + m * 0.05);
        g.addColorStop(0, 'rgba(10,6,16,0.45)'); g.addColorStop(1, 'rgba(10,6,16,0)');
        x.save(); G.clipDeck(x); x.fillStyle = g; x.fillRect(-6, G.E(0) - 2, G.w + 20, m * 0.06); x.restore();
        // a little family of toadstools by the post
        for (let i = 0; i < 5; i++) {
          const p = G.at(0.8 + i * 0.035 + hash(i, 1) * 0.015, 0.1 + 0.16 * hash(i, 3)), s = p.s * (0.018 + 0.012 * hash(i, 2));
          x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(p.x, p.y, s * 0.6, s * 0.16, 0, 0, TAU); x.fill();
          x.fillStyle = '#d8cbb0'; x.fillRect(p.x - s * 0.18, p.y - s * 1.1, s * 0.36, s * 1.1);
          x.fillStyle = i % 2 ? '#b0503a' : '#c8784a'; x.beginPath(); x.ellipse(p.x, p.y - s * 1.1, s * 0.75, s * 0.45, 0, Math.PI, TAU); x.fill();
          x.fillStyle = 'rgba(255,240,220,0.7)'; x.beginPath(); x.arc(p.x - s * 0.25, p.y - s * 1.3, s * 0.1, 0, TAU); x.fill();
        }
      },
      stillOut(x, L, G, T) {
        // the crook on the post that the lantern hangs from
        const m = G.m, px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * 0.2;
        x.strokeStyle = T.post[1]; x.lineWidth = Math.max(2, m * 0.008); x.lineCap = 'round';
        x.beginPath(); x.moveTo(px, top + m * 0.01); x.quadraticCurveTo(px - m * 0.01, top - m * 0.03, px - m * 0.06, top - m * 0.025); x.stroke();
      },
      live(ctx, L, G, t) {
        const m = G.m, hx = G.w + G.fascia * 0.4 - m * 0.06, hy = G.E(G.w) - m * 0.225;
        const sw = Math.sin(t * 1.1) * 0.12 + Math.sin(t * 2.3) * 0.03, len = m * 0.05;
        const lx = hx + Math.sin(sw) * len, ly = hy + Math.cos(sw) * len;
        const fl = 0.85 + 0.1 * Math.sin(t * 9) + 0.06 * Math.sin(t * 23 + 1);
        // its light pooling on the planks and the post
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const pool = ctx.createRadialGradient(lx, G.E(G.w) + m * 0.04, 0, lx, G.E(G.w) + m * 0.04, m * 0.26);
        pool.addColorStop(0, `rgba(255,150,70,${0.22 * fl})`); pool.addColorStop(1, 'rgba(255,150,70,0)');
        ctx.fillStyle = pool; ctx.fillRect(lx - m * 0.3, G.E(G.w) - m * 0.25, m * 0.6, m * 0.5);
        const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, m * 0.13);
        halo.addColorStop(0, `rgba(255,190,110,${0.55 * fl})`); halo.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = halo; ctx.fillRect(lx - m * 0.14, ly - m * 0.14, m * 0.28, m * 0.28);
        ctx.restore();
        // the string and the paper lantern, ribbed, glowing from inside
        ctx.strokeStyle = 'rgba(30,20,20,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lx, ly - m * 0.018); ctx.stroke();
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(sw * 0.6);
        const rw = m * 0.022, rh = m * 0.03;
        const lg = ctx.createRadialGradient(-rw * 0.2, -rh * 0.1, 0, 0, 0, rw * 1.3);
        lg.addColorStop(0, `rgba(255,236,190,${fl})`); lg.addColorStop(0.6, `rgba(255,160,80,${0.95 * fl})`); lg.addColorStop(1, 'rgba(190,70,40,0.95)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(0, 0, rw, rh, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(140,50,30,0.5)'; ctx.lineWidth = 0.8;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(0, 0, rw * Math.abs(i) / 2.2 + 0.01, rh, 0, 0, TAU); ctx.stroke(); }
        ctx.fillStyle = '#2a1a16'; ctx.fillRect(-rw * 0.55, -rh - m * 0.004, rw * 1.1, m * 0.006); ctx.fillRect(-rw * 0.45, rh - m * 0.002, rw * 0.9, m * 0.005);
        ctx.restore();
        // a moth circling it
        const ma = t * 2.6, mx = lx + Math.cos(ma) * m * 0.05, my = ly + Math.sin(ma * 1.3) * m * 0.03 - m * 0.01, fw = Math.abs(Math.sin(t * 28));
        ctx.fillStyle = 'rgba(230,210,190,0.85)';
        ctx.beginPath(); ctx.ellipse(mx - m * 0.004, my, m * 0.005, m * 0.007 * (0.3 + fw), 0.4, 0, TAU); ctx.ellipse(mx + m * 0.004, my, m * 0.005, m * 0.007 * (0.3 + fw), -0.4, 0, TAU); ctx.fill();
        // fireflies drifting over the boards
        for (let i = 0; i < 4; i++) {
          const p = G.at(0.15 + 0.7 * ((hash(i, 50) + t * 0.01 * (i + 1)) % 1), 0.2 + 0.5 * hash(i, 51)), b = Math.max(0, Math.sin(t * 1.5 + i * 2));
          const fx = p.x + Math.sin(t * 0.7 + i) * m * 0.03, fy = p.y - m * (0.03 + 0.02 * Math.sin(t * 0.9 + i));
          if (b > 0.05) { glowDot(ctx, fx, fy, m * 0.02, '200,255,140', 0.6 * b); ctx.fillStyle = `rgba(230,255,180,${b})`; ctx.fillRect(fx - 0.8, fy - 0.8, 1.6, 1.6); }
        }
      },
    },
    coralspire: {
      still(x, L, G) {
        const m = G.m;
        // sand blown into the seams and drifted against the far edge
        x.save(); G.clipDeck(x);
        for (let i = 0; i < 160; i++) {
          const row = Math.floor(Math.pow(hash(i, 1), 1.5) * G.N), px = hash(i, 2) * G.w * 1.05, py = G.rowY(row, px) + hash(i, 3) * m * 0.005;
          x.fillStyle = `rgba(244,230,196,${0.3 + 0.45 * hash(i, 4)})`; x.beginPath(); x.arc(px, py, 0.6 + hash(i, 5) * 1.1, 0, TAU); x.fill();
        }
        x.restore();
        // a starfish and a spiral shell
        starfish(x, G.at(0.66, 0.52), m * 0.03, 0.4);
        shell(x, G.at(0.84, 0.3), m * 0.018);
        // a coconut, fibrous, with its three eyes
        const c = G.at(0.5, 0.25), cr = c.s * 0.024;
        x.fillStyle = 'rgba(40,40,30,0.3)'; x.beginPath(); x.ellipse(c.x + cr * 0.3, c.y, cr * 1.3, cr * 0.32, 0, 0, TAU); x.fill();
        const cg = x.createRadialGradient(c.x - cr * 0.4, c.y - cr * 1.4, cr * 0.1, c.x, c.y - cr * 0.9, cr * 1.15);
        cg.addColorStop(0, '#a57a50'); cg.addColorStop(0.6, '#6e4a2c'); cg.addColorStop(1, '#3e2716'); x.fillStyle = cg;
        x.beginPath(); x.ellipse(c.x, c.y - cr * 0.9, cr * 1.05, cr * 0.95, 0.2, 0, TAU); x.fill();
        x.save(); x.clip();
        x.strokeStyle = 'rgba(200,160,110,0.35)'; x.lineWidth = Math.max(0.5, cr * 0.06);
        for (let k = 0; k < 14; k++) { const a = hash(k, 9) * TAU; x.beginPath(); x.moveTo(c.x + Math.cos(a) * cr * 0.3, c.y - cr * 0.9 + Math.sin(a) * cr * 0.3); x.lineTo(c.x + Math.cos(a + 0.4) * cr * 1.1, c.y - cr * 0.9 + Math.sin(a + 0.4) * cr); x.stroke(); }
        x.restore();
        x.fillStyle = '#2a1a0e';
        for (const [ex, ey] of [[0.45, -1.35], [0.72, -1.2], [0.6, -1.0]]) { x.beginPath(); x.arc(c.x + ex * cr, c.y + ey * cr, cr * 0.1, 0, TAU); x.fill(); }
      },
      live(ctx, L, G, t, st) {
        const m = G.m;
        // the lagoon's light, reflected up, dancing over the boards nearest the water
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath(); ctx.moveTo(-6, G.E(0)); ctx.lineTo(G.w, G.E(G.w)); ctx.lineTo(G.right(G.E(G.w) + m * 0.06), G.E(G.w) + m * 0.06); ctx.lineTo(-6, G.E(0) + m * 0.06); ctx.closePath(); ctx.clip();
        for (let i = 0; i < 4; i++) {
          ctx.strokeStyle = `rgba(220,255,250,${(0.1 + 0.06 * Math.sin(t * 2 + i)) * (1 - i * 0.2)})`; ctx.lineWidth = Math.max(1, m * 0.0025);
          ctx.setLineDash([m * 0.03, m * 0.012]); ctx.lineDashOffset = -t * m * 0.02 * (i % 2 ? 1 : -0.7);
          ctx.beginPath();
          for (let px = -6; px <= G.w + 10; px += 8) { const yy = G.E(px) + m * (0.006 + i * 0.011) + Math.sin(px * 0.04 + t * 1.6 + i) * m * 0.004 + Math.sin(px * 0.11 - t * 2.3 + i * 2) * m * 0.002; px === -6 ? ctx.moveTo(px, yy) : ctx.lineTo(px, yy); }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
        crab(ctx, L, G, t, st);
      },
    },
    frostveil: {
      still(x, L, G) {
        const m = G.m;
        /* Snow lying over the boards as one soft blanket, painted on its own sheet so that the trodden
           path down the middle can be worn back toward the wood: moonlit on top, blue in the hollows,
           sagging into each seam with a bright lip where it rounds over the next board. */
        const tc = document.createElement('canvas'); tc.width = x.canvas.width; tc.height = x.canvas.height;
        const s = tc.getContext('2d'); s.setTransform(x.getTransform());
        G.clipDeck(s);
        const g = s.createLinearGradient(0, G.top, 0, L.h);
        g.addColorStop(0, '#f1f6ff'); g.addColorStop(0.45, '#d9e5f5'); g.addColorStop(1, '#9fb4d2');
        s.fillStyle = g; s.fillRect(-10, G.top - 10, G.w + m * 0.2, L.h - G.top + 20);
        for (let i = 0; i < 70; i++) {
          const p = G.at(hash(i, 101) * 1.05, Math.pow(hash(i, 102), 0.9)), r = p.s * (0.02 + 0.035 * hash(i, 103)), lt = hash(i, 104) > 0.45;
          const rg = s.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          rg.addColorStop(0, lt ? 'rgba(255,255,255,0.4)' : 'rgba(120,150,200,0.22)'); rg.addColorStop(1, lt ? 'rgba(255,255,255,0)' : 'rgba(120,150,200,0)');
          s.fillStyle = rg; s.beginPath(); s.ellipse(p.x, p.y, r * 2.2, r * 0.55, 0, 0, TAU); s.fill();
        }
        for (let i = 1; i < G.N; i++) {
          const hgt = G.rowY(i + 1, G.w / 2) - G.rowY(i, G.w / 2), wob = px => Math.sin(px * 0.05 + i * 2.1) * hgt * 0.05 + Math.sin(px * 0.13 + i) * hgt * 0.025;
          s.lineCap = 'round';
          s.strokeStyle = 'rgba(96,124,176,0.55)'; s.lineWidth = Math.max(1, hgt * 0.07);
          s.beginPath(); for (let px = -6; px <= G.w * 1.1; px += 6) { const yy = G.rowY(i, px) + wob(px); px === -6 ? s.moveTo(px, yy) : s.lineTo(px, yy); } s.stroke();
          s.strokeStyle = 'rgba(255,255,255,0.7)'; s.lineWidth = Math.max(0.8, hgt * 0.04);
          s.beginPath(); for (let px = -6; px <= G.w * 1.1; px += 6) { const yy = G.rowY(i, px) + wob(px) + hgt * 0.07; px === -6 ? s.moveTo(px, yy) : s.lineTo(px, yy); } s.stroke();
        }
        // footprints out to the edge and back, pressed blue into the snow
        for (let i = 0; i < 9; i++) {
          const p = G.at(0.36 + i * 0.045 + (i % 2) * 0.025, 0.95 - i * 0.1), fs = p.s * 0.011;
          s.fillStyle = 'rgba(98,128,180,0.42)'; s.beginPath(); s.ellipse(p.x, p.y, fs * 1.15, fs * 0.45, 0.25, 0, TAU); s.fill();
          s.fillStyle = 'rgba(255,255,255,0.5)'; s.beginPath(); s.ellipse(p.x, p.y + fs * 0.3, fs * 1.0, fs * 0.2, 0.25, 0, Math.PI); s.fill();
        }
        // the trodden patch where you stand, packed down and blue in the moonlight
        for (let i = 0; i < 7; i++) {
          const p = G.at(0.12 + i * 0.05 + 0.03 * hash(i, 105), 0.98 - i * 0.07), r = p.s * (0.06 + 0.03 * hash(i, 106));
          const rg = s.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          rg.addColorStop(0, 'rgba(150,172,212,0.2)'); rg.addColorStop(0.6, 'rgba(150,172,212,0.1)'); rg.addColorStop(1, 'rgba(150,172,212,0)');
          s.fillStyle = rg; s.beginPath(); s.ellipse(p.x, p.y, r * 1.8, r * 0.5, 0, 0, TAU); s.fill();
        }
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(tc, 0, 0); x.restore();
        // the snow rounding over the far edge, a little proud of the boards
        x.fillStyle = '#f4f8ff';
        for (let i = 0; i < 40; i++) {
          const px = (i / 39) * G.w * 1.02 - 4, r = m * (0.004 + 0.004 * hash(i, 107));
          x.beginPath(); x.ellipse(px, G.E(px) + r * 0.3, r * 2.2, r, 0, Math.PI, TAU); x.fill();
        }
        // a little iron candle lantern, its glass lit from inside, with snow on its roof
        const c = G.at(0.78, 0.42), ls = c.s * 0.045;
        x.fillStyle = 'rgba(60,80,120,0.35)'; x.beginPath(); x.ellipse(c.x + ls * 0.2, c.y, ls * 1.1, ls * 0.25, 0, 0, TAU); x.fill();
        x.fillStyle = '#232833'; x.fillRect(c.x - ls * 0.62, c.y - ls * 0.18, ls * 1.24, ls * 0.18);
        const gl = x.createLinearGradient(0, c.y - ls * 1.4, 0, c.y);
        gl.addColorStop(0, 'rgba(255,214,150,0.55)'); gl.addColorStop(1, 'rgba(255,170,90,0.75)');
        x.fillStyle = gl; x.fillRect(c.x - ls * 0.5, c.y - ls * 1.4, ls, ls * 1.22);
        x.fillStyle = '#232833';
        for (const bx of [-0.5, -0.04, 0.42]) x.fillRect(c.x + bx * ls, c.y - ls * 1.42, ls * 0.08, ls * 1.25);
        x.beginPath(); x.moveTo(c.x - ls * 0.72, c.y - ls * 1.4); x.lineTo(c.x, c.y - ls * 2.05); x.lineTo(c.x + ls * 0.72, c.y - ls * 1.4); x.closePath(); x.fill();
        x.strokeStyle = '#232833'; x.lineWidth = Math.max(1, ls * 0.08); x.beginPath(); x.arc(c.x, c.y - ls * 2.15, ls * 0.16, 0, TAU); x.stroke();
        x.fillStyle = 'rgba(244,248,255,0.96)'; x.beginPath(); x.moveTo(c.x - ls * 0.62, c.y - ls * 1.48); x.quadraticCurveTo(c.x - ls * 0.2, c.y - ls * 1.98, c.x + ls * 0.05, c.y - ls * 1.95); x.quadraticCurveTo(c.x + ls * 0.4, c.y - ls * 1.7, c.x + ls * 0.7, c.y - ls * 1.45); x.quadraticCurveTo(c.x, c.y - ls * 1.6, c.x - ls * 0.62, c.y - ls * 1.48); x.fill();
        G.candle = c;
      },
      stillOut(x, L, G) {
        // icicles hanging in a few clusters from the dock's end, long and short together
        const m = G.m;
        for (const [q, l, wdk] of ICE) {
          const y = lerp(G.E(G.w), L.h, q), xx = G.right(y) + G.fascia * 1.3, len = m * l, wd = m * wdk;
          const g = x.createLinearGradient(xx - wd, 0, xx + wd, 0);
          g.addColorStop(0, 'rgba(160,200,235,0.75)'); g.addColorStop(0.35, 'rgba(240,250,255,0.95)'); g.addColorStop(1, 'rgba(150,190,230,0.7)');
          x.fillStyle = g; x.beginPath(); x.moveTo(xx - wd, y); x.quadraticCurveTo(xx - wd * 0.6, y + len * 0.5, xx + wd * 0.1, y + len); x.quadraticCurveTo(xx + wd * 0.5, y + len * 0.45, xx + wd, y); x.closePath(); x.fill();
        }
        // snow on the post's top
        const px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * 0.07;
        x.fillStyle = '#eef4ff'; x.beginPath(); x.ellipse(px, top - m * 0.004, m * 0.019, m * 0.009, 0, 0, TAU); x.fill();
      },
      live(ctx, L, G, t, st) {
        const m = G.m;
        // the candle, flickering
        const c = G.candle;
        if (c) {
          const s = c.s * 0.045, fl = 0.8 + 0.12 * Math.sin(t * 11) + 0.08 * Math.sin(t * 27);
          glowDot(ctx, c.x, c.y - s * 0.7, m * 0.1, '255,190,110', 0.5 * fl);
          ctx.fillStyle = `rgba(255,236,170,${fl})`; ctx.beginPath(); ctx.ellipse(c.x + Math.sin(t * 3) * s * 0.03, c.y - s * 0.62, s * 0.11, s * 0.26 * fl, 0, 0, TAU); ctx.fill();
        }
        // snow sparkling in the moonlight
        for (let i = 0; i < 12; i++) {
          const p = G.at(0.05 + 0.9 * hash(i, 60), 0.1 + 0.8 * hash(i, 61)), tw = Math.pow(Math.max(0, Math.sin(t * (1.2 + hash(i, 62)) + i * 1.7)), 10);
          if (tw > 0.05) star(ctx, p.x, p.y, m * 0.007 * tw, `rgba(220,250,255,${tw})`);
        }
        // icicles glinting, and a drop now and then
        for (const [i, [q, l]] of ICE.entries()) {
          const y = lerp(G.E(G.w), L.h, q), xx = G.right(y) + G.fascia * 1.3, len = m * l;
          const ph = (t * 0.2 + hash(i, 3)) % 1;
          if (ph < 0.06) star(ctx, xx, y + len * 0.35, m * 0.007 * Math.sin(ph / 0.06 * Math.PI), 'rgba(235,252,255,0.95)');
          if (l < 0.03) continue;
          const dp = ((t * 0.16 + hash(i, 4) * 3) % 3.5);
          if (dp < 0.45) { const dy = y + len + dp * dp * m * 0.3; ctx.fillStyle = 'rgba(215,238,255,0.85)'; ctx.beginPath(); ctx.ellipse(xx + G.m * 0.0005, dy, m * 0.002, m * 0.0035, 0, 0, TAU); ctx.fill(); }
        }
      },
    },
    dragonmere: {
      still(x, L, G) {
        const m = G.m;
        // the lacquer's sheen: a soft band of reflected sky down each board
        for (let i = 0; i < G.N; i++) {
          const y0 = xx => G.rowY(i, xx), y1 = xx => G.rowY(i + 1, xx);
          x.beginPath(); x.moveTo(-6, lerp(y0(0), y1(0), 0.2)); x.lineTo(G.w, lerp(y0(G.w), y1(G.w), 0.2)); x.lineTo(G.w, lerp(y0(G.w), y1(G.w), 0.42)); x.lineTo(-6, lerp(y0(0), y1(0), 0.42)); x.closePath();
          x.fillStyle = 'rgba(255,150,130,0.07)'; x.fill();
        }
        // blossom petals that have settled
        for (let i = 0; i < 16; i++) { const p = G.at(0.1 + 0.85 * hash(i, 70), 0.1 + 0.85 * hash(i, 71)); petal(x, p.x, p.y, p.s * 0.012, hash(i, 72) * TAU, 0.85); }
        // a stone lantern near the corner
        const c = G.at(0.84, 0.3), s = c.s * 0.06;
        G.toro = { x: c.x, y: c.y, s };
        const stone = (y, w2, h2, k) => { const g = x.createLinearGradient(c.x - w2, 0, c.x + w2, 0); g.addColorStop(0, rgb('#4e4248', k * 0.8)); g.addColorStop(0.55, rgb('#6e6064', k)); g.addColorStop(1, rgb('#342a30', k * 0.8)); x.fillStyle = g; x.fillRect(c.x - w2, y, w2 * 2, h2);
          // lichen on its ledges
          for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(${110 + 30 * hash(i, y)},${120 + 20 * hash(i, y + 1)},80,0.45)`; x.beginPath(); x.arc(c.x - w2 + hash(i, y + 2) * w2 * 2, y + hash(i, y + 3) * h2 * 0.3, s * 0.05, 0, TAU); x.fill(); } };
        x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(c.x, c.y, s * 1.2, s * 0.3, 0, 0, TAU); x.fill();
        stone(c.y - s * 0.3, s * 0.9, s * 0.3, 1);
        stone(c.y - s * 1.4, s * 0.22, s * 1.1, 1);
        stone(c.y - s * 1.65, s * 0.7, s * 0.25, 1);
        stone(c.y - s * 2.35, s * 0.55, s * 0.7, 0.9);
        x.fillStyle = '#20141a'; x.fillRect(c.x - s * 0.3, c.y - s * 2.2, s * 0.6, s * 0.42);
        x.fillStyle = '#463a40'; x.beginPath(); x.moveTo(c.x - s * 0.95, c.y - s * 2.35); x.quadraticCurveTo(c.x, c.y - s * 2.75, c.x + s * 0.95, c.y - s * 2.35); x.lineTo(c.x + s * 0.6, c.y - s * 2.55); x.lineTo(c.x, c.y - s * 2.95); x.lineTo(c.x - s * 0.6, c.y - s * 2.55); x.closePath(); x.fill();
        x.fillStyle = '#56484e'; x.beginPath(); x.arc(c.x, c.y - s * 3, s * 0.12, 0, TAU); x.fill();
      },
      stillOut(x, L, G) {
        // a gold cap on the post
        const m = G.m, px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * 0.07;
        x.fillStyle = '#c99a48'; x.beginPath(); x.ellipse(px, top, m * 0.017, m * 0.007, 0, 0, TAU); x.fill();
        x.fillStyle = '#e8c070'; x.beginPath(); x.moveTo(px - m * 0.012, top); x.quadraticCurveTo(px, top - m * 0.03, px + m * 0.012, top); x.closePath(); x.fill();
      },
      live(ctx, L, G, t, st) {
        const m = G.m, T2 = G.toro;
        if (T2) {
          const fl = 0.8 + 0.12 * Math.sin(t * 10) + 0.08 * Math.sin(t * 25 + 2), fx = T2.x, fy = T2.y - T2.s * 2;
          // its light pooled warm on the boards round it, and spilling from the window
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const pool = ctx.createRadialGradient(fx, T2.y, 0, fx, T2.y, m * 0.2);
          pool.addColorStop(0, `rgba(255,130,60,${0.16 * fl})`); pool.addColorStop(1, 'rgba(255,130,60,0)');
          ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(fx, T2.y, m * 0.2, m * 0.07, 0, 0, TAU); ctx.fill();
          ctx.restore();
          glowDot(ctx, fx, fy, m * 0.1, '255,140,70', 0.5 * fl);
          ctx.fillStyle = `rgba(255,210,120,${fl})`; ctx.beginPath(); ctx.ellipse(fx, fy, T2.s * 0.12, T2.s * 0.22 * fl, 0, 0, TAU); ctx.fill();
          // embers rising from it
          for (let i = 0; i < 5; i++) {
            const ph = (t * 0.35 + hash(i, 80)) % 1, ex = fx + Math.sin(t * 2 + i * 1.7) * m * 0.015 * ph, ey = fy - ph * m * 0.18;
            ctx.fillStyle = `rgba(255,${150 + 60 * (1 - ph)},80,${(1 - ph) * 0.9})`; ctx.fillRect(ex, ey, 1.6, 1.6);
          }
        }
        // petals drifting down and settling
        leaves(ctx, L, G, t, st, ['#f3b6c8', '#f7c8d6', '#e8a0b8'], true);
      },
    },
    sirensong: {
      still(x, L, G) {
        const m = G.m;
        // wet toward the water: darker, with a few small puddles
        const g = x.createLinearGradient(0, G.E(0), 0, G.E(0) + m * 0.07);
        g.addColorStop(0, 'rgba(10,12,30,0.4)'); g.addColorStop(1, 'rgba(10,12,30,0)');
        x.save(); G.clipDeck(x); x.fillStyle = g; x.fillRect(-6, G.E(0) - 2, G.w + 20, m * 0.08);
        // puddles in the hollows, holding the sky
        for (const [u, v, r] of [[0.28, 0.3, 0.05], [0.52, 0.16, 0.035], [0.88, 0.7, 0.04]]) {
          const p = G.at(u, v), rr = p.s * r;
          const pg = x.createLinearGradient(0, p.y - rr * 0.3, 0, p.y + rr * 0.3);
          pg.addColorStop(0, 'rgba(150,140,210,0.35)'); pg.addColorStop(1, 'rgba(40,40,80,0.35)');
          x.fillStyle = pg; x.beginPath(); x.ellipse(p.x, p.y, rr * 1.6, rr * 0.3, 0, 0, TAU); x.fill();
          x.strokeStyle = 'rgba(230,225,255,0.25)'; x.lineWidth = 1; x.beginPath(); x.ellipse(p.x, p.y, rr * 1.6, rr * 0.3, 0, Math.PI * 1.1, Math.PI * 1.7); x.stroke();
        }
        G.puddles = [[0.28, 0.3, 0.05], [0.52, 0.16, 0.035], [0.88, 0.7, 0.04]];
        x.restore();
        // a net heaped on the boards, with glass floats in it
        const n = G.at(0.68, 0.4), s = n.s * 0.09;
        x.fillStyle = 'rgba(30,34,50,0.55)'; x.beginPath(); x.ellipse(n.x, n.y, s * 1.3, s * 0.35, 0, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(170,165,140,0.55)'; x.lineWidth = Math.max(0.7, m * 0.0018);
        for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(n.x - s * 1.2 + i * s * 0.3, n.y + s * 0.1); x.quadraticCurveTo(n.x - s * 0.6 + i * s * 0.18, n.y - s * 0.5, n.x - s * 0.2 + i * s * 0.12, n.y - s * 0.15); x.stroke(); }
        for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(n.x, n.y - s * 0.1, s * (0.4 + i * 0.15), s * (0.15 + i * 0.04), 0, Math.PI, TAU); x.stroke(); }
        G.floats = [[n.x - s * 0.55, n.y - s * 0.32, s * 0.24, '120,230,210'], [n.x + s * 0.2, n.y - s * 0.42, s * 0.28, '170,190,255'], [n.x + s * 0.75, n.y - s * 0.18, s * 0.2, '230,170,240']];
        // a conch
        shell(x, G.at(0.45, 0.62), m * 0.024, true);
      },
      stillOut(x, L, G) {
        // barnacles on the post, and kelp draped over the corner
        const m = G.m, px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * 0.07;
        for (let i = 0; i < 9; i++) { const by = top + m * (0.03 + 0.012 * i), bx = px + (hash(i, 1) - 0.5) * m * 0.022; x.fillStyle = 'rgba(200,200,190,0.7)'; x.beginPath(); x.arc(bx, by, m * (0.002 + 0.002 * hash(i, 2)), 0, TAU); x.fill(); }
      },
      live(ctx, L, G, t) {
        const m = G.m;
        // moonlight sliding over the wet boards
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const sx = ((t * 0.04) % 1.4 - 0.2) * G.w;
        const g = ctx.createLinearGradient(sx - m * 0.1, 0, sx + m * 0.1, 0);
        g.addColorStop(0, 'rgba(220,210,255,0)'); g.addColorStop(0.5, 'rgba(220,210,255,0.1)'); g.addColorStop(1, 'rgba(220,210,255,0)');
        ctx.fillStyle = g; ctx.fillRect(sx - m * 0.1, G.E(0), m * 0.2, m * 0.13);
        // the glass floats, glowing softly in turn
        for (const [i, f] of (G.floats || []).entries()) {
          const [fx, fy, r, c] = f, b = 0.55 + 0.45 * Math.sin(t * 1.2 + i * 2.1);
          glowDot(ctx, fx, fy, r * 3.2, c, 0.45 * b);
        }
        ctx.restore();
        for (const [i, f] of (G.floats || []).entries()) {
          const [fx, fy, r, c] = f, b = 0.55 + 0.45 * Math.sin(t * 1.2 + i * 2.1);
          const gg = ctx.createRadialGradient(fx - r * 0.35, fy - r * 0.35, r * 0.1, fx, fy, r);
          gg.addColorStop(0, `rgba(255,255,255,${0.7 + 0.3 * b})`); gg.addColorStop(0.5, `rgba(${c},${0.55 + 0.35 * b})`); gg.addColorStop(1, `rgba(${c},0.35)`);
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(fx, fy, r, 0, TAU); ctx.fill();
        }
        // kelp swaying off the corner
        const px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * 0.065;
        ctx.strokeStyle = 'rgba(70,110,70,0.85)'; ctx.lineWidth = Math.max(1.5, m * 0.006); ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const sw = Math.sin(t * 0.9 + i) * m * 0.006;
          ctx.beginPath(); ctx.moveTo(px - m * 0.01 + i * m * 0.008, top); ctx.quadraticCurveTo(px + m * 0.02 + sw, top + m * 0.04, px + m * 0.012 + i * m * 0.006 + sw * 2, top + m * (0.08 + i * 0.015)); ctx.stroke();
        }
      },
    },
  };

  DRESS.emberfern = {
    still(x, L, G) {
      const m = G.m;
      x.save(); G.clipDeck(x);
      // ash drifted into the far end and along the seams
      for (let i = 0; i < 160; i++) {
        const u = hash(i, 1), v = Math.pow(hash(i, 2), 2.2), p = G.at(u, v), r = p.s * 0.0026 * (0.5 + hash(i, 3));
        x.fillStyle = `rgba(${200 + 30 * hash(i, 4)},${190 + 30 * hash(i, 4)},${180 + 20 * hash(i, 4)},${(0.12 + 0.2 * (1 - v)).toFixed(3)})`;
        x.beginPath(); x.ellipse(p.x, p.y, r * 1.6, r * 0.6, 0, 0, TAU); x.fill();
      }
      x.restore();
      // a fossil slab: a flat grey stone with an ammonite pressed into it
      const f = G.at(0.6, 0.48), fs = f.s * 0.075;
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(f.x + fs * 0.1, f.y + fs * 0.12, fs * 1.25, fs * 0.42, 0, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(f.x - fs * 1.2, f.y); x.lineTo(f.x - fs * 0.7, f.y - fs * 0.4); x.lineTo(f.x + fs * 0.9, f.y - fs * 0.42); x.lineTo(f.x + fs * 1.25, f.y - fs * 0.05); x.lineTo(f.x + fs * 0.8, f.y + fs * 0.3); x.lineTo(f.x - fs * 0.9, f.y + fs * 0.28); x.closePath();
      const fg = x.createLinearGradient(0, f.y - fs * 0.4, 0, f.y + fs * 0.3); fg.addColorStop(0, '#a49c8c'); fg.addColorStop(1, '#6e665a'); x.fillStyle = fg; x.fill();
      x.strokeStyle = 'rgba(40,34,26,0.5)'; x.lineWidth = 1; x.stroke();
      x.save(); x.translate(f.x, f.y - fs * 0.06); x.scale(1, 0.38);
      x.strokeStyle = 'rgba(60,50,38,0.75)'; x.lineWidth = Math.max(0.8, fs * 0.05);
      x.beginPath(); for (let k = 0; k <= 60; k++) { const a = k * 0.2, r = fs * 0.62 * Math.exp(-0.035 * k); k ? x.lineTo(Math.cos(a) * r, Math.sin(a) * r) : x.moveTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke();
      x.strokeStyle = 'rgba(230,220,200,0.35)'; x.lineWidth = Math.max(0.6, fs * 0.025);
      for (let k = 0; k < 18; k++) { const a = k * 0.35; x.beginPath(); x.moveTo(Math.cos(a) * fs * 0.4, Math.sin(a) * fs * 0.4); x.lineTo(Math.cos(a) * fs * 0.6, Math.sin(a) * fs * 0.6); x.stroke(); }
      x.restore();
      // chunks of obsidian, black and glassy
      for (let i = 0; i < 3; i++) {
        const p = G.at(0.84 + i * 0.05, 0.22 + 0.08 * i), r = p.s * (0.016 + 0.008 * hash(i, 9));
        x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(p.x + r * 0.2, p.y + r * 0.1, r * 1.2, r * 0.4, 0, 0, TAU); x.fill();
        x.beginPath(); x.moveTo(p.x - r, p.y); x.lineTo(p.x - r * 0.4, p.y - r * 0.9); x.lineTo(p.x + r * 0.6, p.y - r * 0.7); x.lineTo(p.x + r, p.y - r * 0.1); x.lineTo(p.x + r * 0.3, p.y + r * 0.2); x.closePath();
        x.fillStyle = '#16121a'; x.fill();
        x.fillStyle = 'rgba(200,190,230,0.45)'; x.beginPath(); x.moveTo(p.x - r * 0.4, p.y - r * 0.85); x.lineTo(p.x + r * 0.5, p.y - r * 0.68); x.lineTo(p.x - r * 0.1, p.y - r * 0.4); x.closePath(); x.fill();
      }
      // a fern frond dropped across the boards
      const q = G.at(0.22, 0.72), ql = q.s * 0.16;
      x.strokeStyle = '#4a6a2a'; x.lineWidth = Math.max(1, q.s * 0.004); x.lineCap = 'round';
      x.beginPath(); x.moveTo(q.x - ql, q.y + ql * 0.06); x.quadraticCurveTo(q.x, q.y - ql * 0.08, q.x + ql, q.y); x.stroke();
      for (let k = 0.08; k < 0.95; k += 0.07) { const px = q.x - ql + k * 2 * ql, py = q.y + ql * 0.06 - k * ql * 0.1, ll = ql * 0.22 * (1 - Math.abs(k - 0.4)); x.strokeStyle = k % 0.14 < 0.07 ? '#5e8236' : '#46682a'; x.lineWidth = Math.max(1, q.s * 0.006); x.beginPath(); x.moveTo(px, py); x.lineTo(px + ll * 0.4, py - ll * 0.35); x.moveTo(px, py); x.lineTo(px + ll * 0.4, py + ll * 0.3); x.stroke(); }
      // a clay pot of coals by the far corner
      const c = G.at(0.8, 0.62), cs = c.s * 0.04;
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(c.x + cs * 0.2, c.y, cs * 1.3, cs * 0.4, 0, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(c.x - cs, c.y - cs * 1.2); x.quadraticCurveTo(c.x - cs * 1.3, c.y - cs * 0.3, c.x - cs * 0.6, c.y); x.lineTo(c.x + cs * 0.6, c.y); x.quadraticCurveTo(c.x + cs * 1.3, c.y - cs * 0.3, c.x + cs, c.y - cs * 1.2); x.closePath();
      const cg = x.createLinearGradient(c.x - cs, 0, c.x + cs, 0); cg.addColorStop(0, '#a8643c'); cg.addColorStop(0.5, '#7a4428'); cg.addColorStop(1, '#4a2818'); x.fillStyle = cg; x.fill();
      x.strokeStyle = 'rgba(255,220,170,0.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(c.x - cs * 1.05, c.y - cs * 0.75); x.quadraticCurveTo(c.x, c.y - cs * 0.6, c.x + cs * 1.05, c.y - cs * 0.75); x.stroke();
      x.fillStyle = '#2a1810'; x.beginPath(); x.ellipse(c.x, c.y - cs * 1.2, cs, cs * 0.3, 0, 0, TAU); x.fill();
      G.pot = { x: c.x, y: c.y - cs * 1.2, r: cs };
    },
    stillOut(x, L, G) {
      // a vine climbing the post, with a few leaves
      const m = G.m, px = G.w + G.fascia * 0.4, top = G.E(G.w) - m * 0.07, r = m * 0.015;
      x.strokeStyle = '#3a5a26'; x.lineWidth = Math.max(1, m * 0.003);
      x.beginPath(); for (let k = 0; k <= 24; k++) { const y = top + m * 0.012 + k * m * 0.004, xx = px + Math.sin(k * 0.9) * r * 1.05; k ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke();
      for (let k = 0; k < 5; k++) { const y = top + m * (0.02 + k * 0.016), xx = px + (k % 2 ? 1 : -1) * r * 1.1; x.fillStyle = k % 2 ? '#5a8236' : '#4a7030'; x.beginPath(); x.ellipse(xx, y, m * 0.007, m * 0.0035, (k % 2 ? 0.5 : -0.5), 0, TAU); x.fill(); }
    },
    live(ctx, L, G, t, st) {
      const m = G.m, P = G.pot;
      if (P) {
        // the coals breathing, and sparks lifting off them
        const b = 0.7 + 0.18 * Math.sin(t * 3.1) + 0.12 * Math.sin(t * 7.3);
        glowDot(ctx, P.x, P.y, P.r * 5, '255,120,50', 0.32 * b);
        ctx.fillStyle = `rgba(255,${Math.round(120 + 60 * b)},60,${(0.85 * b).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(P.x, P.y, P.r * 0.8, P.r * 0.22, 0, 0, TAU); ctx.fill();
        for (let k = 0; k < 4; k++) {
          const u = (t * 0.35 + k / 4 + hash(k, 3)) % 1, sx = P.x + Math.sin(u * 6 + k) * P.r * 0.8 * u, sy = P.y - u * m * 0.14;
          glowDot(ctx, sx, sy, P.r * 0.5, '255,190,110', 0.9 * (1 - u));
        }
      }
      // embers settling on the boards, glowing a moment and going out
      st.emb = st.emb || [];
      if (st.emb.length < 5 && Math.random() < 0.02) st.emb.push({ u: 0.05 + Math.random() * 0.9, v: 0.15 + Math.random() * 0.8, age: 0, life: 2 + Math.random() * 3 });
      for (const e of st.emb) {
        e.age += st.dt;
        const p = G.at(e.u, e.v), k = e.age / e.life, a = k < 0.1 ? k / 0.1 : Math.pow(1 - k, 2);
        glowDot(ctx, p.x, p.y, p.s * 0.012, '255,150,60', 0.7 * a * (0.7 + 0.3 * Math.sin(t * 11 + e.u * 20)));
      }
      st.emb = st.emb.filter(e => e.age < e.life);
      dragonfly(ctx, L, G, t, st);
    },
  };

  // Frostveil's icicles: where along the dock's end (0 far .. 1 near), how long, how thick (of m)
  const ICE = [[0.03, 0.05, 0.004], [0.06, 0.022, 0.003], [0.09, 0.034, 0.0035], [0.27, 0.018, 0.0028], [0.3, 0.042, 0.004], [0.52, 0.026, 0.0034]];

  /* ---------- little things, shared ---------- */
  function star(ctx, x, y, r, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y - r * 0.18); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 0.18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.18, y); ctx.closePath(); ctx.fill();
  }
  const glowCache = {};
  function glowDot(ctx, x, y, r, rgbS, a) {
    let c = glowCache[rgbS];
    if (!c) {
      c = glowCache[rgbS] = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${rgbS},1)`); gr.addColorStop(0.3, `rgba(${rgbS},0.5)`); gr.addColorStop(1, `rgba(${rgbS},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  function tin(x, p, col, label) {
    const s = p.s * 0.035;
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(p.x + s * 0.2, p.y, s * 1.1, s * 0.35, 0, 0, TAU); x.fill();
    const g = x.createLinearGradient(p.x - s, 0, p.x + s, 0);
    g.addColorStop(0, rgb(col, 0.7)); g.addColorStop(0.4, rgb(col, 1.25)); g.addColorStop(1, rgb(col, 0.6));
    x.fillStyle = g; x.fillRect(p.x - s, p.y - s * 1.5, s * 2, s * 1.5);
    x.fillStyle = label; x.fillRect(p.x - s, p.y - s * 1.1, s * 2, s * 0.55);
    x.fillStyle = rgb(col, 1.1); x.beginPath(); x.ellipse(p.x, p.y - s * 1.5, s, s * 0.32, 0, 0, TAU); x.fill();
    x.fillStyle = '#3a2618'; x.beginPath(); x.ellipse(p.x, p.y - s * 1.5, s * 0.82, s * 0.25, 0, 0, TAU); x.fill();
    x.strokeStyle = '#d88a8a'; x.lineWidth = Math.max(1, s * 0.15); x.lineCap = 'round';
    x.beginPath(); x.moveTo(p.x - s * 0.3, p.y - s * 1.55); x.quadraticCurveTo(p.x, p.y - s * 2.1, p.x + s * 0.4, p.y - s * 1.6); x.stroke();
  }
  function starfish(x, p, r, rot) {
    x.save(); x.translate(p.x, p.y); x.rotate(rot); x.scale(1, 0.5);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(r * 0.1, r * 0.3, r * 0.9, 0, TAU); x.fill();
    x.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, rr = i % 2 ? r * 0.38 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    x.closePath();
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#ffb070'); g.addColorStop(1, '#e06a3a');
    x.fillStyle = g; x.fill();
    x.fillStyle = 'rgba(255,230,190,0.7)';
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; for (let k = 1; k < 4; k++) { x.beginPath(); x.arc(Math.cos(a) * r * k * 0.22, Math.sin(a) * r * k * 0.22, r * 0.04, 0, TAU); x.fill(); } }
    x.restore();
  }
  function shell(x, p, r, conch) {
    x.save(); x.translate(p.x, p.y - r * 0.4);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(r * 0.2, r * 0.45, r * 1.2, r * 0.3, 0, 0, TAU); x.fill();
    const g = x.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, conch ? '#fbe3d0' : '#fff4e4'); g.addColorStop(1, conch ? '#e2a088' : '#d8b89a');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(-r * 1.1, r * 0.3); x.quadraticCurveTo(-r * 0.6, -r * 0.9, r * 0.5, -r * 0.6); x.quadraticCurveTo(r * 1.3, -r * 0.2, r * 1.0, r * 0.35); x.quadraticCurveTo(0, r * 0.6, -r * 1.1, r * 0.3); x.fill();
    x.strokeStyle = conch ? 'rgba(160,80,70,0.5)' : 'rgba(150,110,80,0.5)'; x.lineWidth = Math.max(0.6, r * 0.08);
    for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(r * 0.35, -r * 0.1, r * (0.2 + i * 0.18), Math.PI * 0.8, Math.PI * 1.9); x.stroke(); }
    if (conch) { x.fillStyle = '#f6b8b0'; x.beginPath(); x.ellipse(r * 0.7, r * 0.1, r * 0.3, r * 0.2, 0.4, 0, TAU); x.fill(); }
    x.restore();
  }
  // a coil of rope lying on the boards: loops stacked a little, each twisted, catching the light on top
  function coil(x, p, col) {
    const rr = p.s * 0.036, lw = Math.max(1.6, rr * 0.3);
    x.fillStyle = 'rgba(20,16,10,0.32)'; x.beginPath(); x.ellipse(p.x + rr * 0.15, p.y + rr * 0.08, rr * 1.75, rr * 0.62, 0, 0, TAU); x.fill();
    x.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = rr * (1.5 - k * 0.24), b = rr * (0.52 - k * 0.08), y = p.y - k * rr * 0.1;
      x.strokeStyle = rgb(col, 0.62); x.lineWidth = lw * 1.15; x.beginPath(); x.ellipse(p.x, y, a, b, 0, 0, TAU); x.stroke();
      x.strokeStyle = rgb(col, 1); x.lineWidth = lw; x.beginPath(); x.ellipse(p.x, y, a, b, 0, 0, TAU); x.stroke();
      x.setLineDash([lw * 0.5, lw * 0.7]); x.strokeStyle = rgb(col, 0.68); x.lineWidth = lw * 0.6;
      x.beginPath(); x.ellipse(p.x, y, a, b, 0, 0, TAU); x.stroke(); x.setLineDash([]);
      x.strokeStyle = 'rgba(255,246,220,0.45)'; x.lineWidth = lw * 0.3; x.beginPath(); x.ellipse(p.x, y - lw * 0.25, a, b, 0, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
    }
    x.strokeStyle = rgb(col, 0.95); x.lineWidth = lw;
    x.beginPath(); x.moveTo(p.x + rr * 1.45, p.y + rr * 0.1); x.bezierCurveTo(p.x + rr * 2.4, p.y + rr * 0.5, p.x + rr * 3.2, p.y - rr * 0.1, p.x + rr * 4.2, p.y + rr * 0.35); x.stroke();
  }
  function petal(ctx, px, py, r, a, al) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.scale(1, 0.55);
    ctx.fillStyle = `rgba(247,190,208,${al})`; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r, -r * 0.2, 0, r); ctx.quadraticCurveTo(-r, -r * 0.2, 0, -r); ctx.fill();
    ctx.restore();
  }
  // leaves (or petals) drifting down onto the boards, resting a while, and slipping off over the edge
  function leaves(ctx, L, G, t, st, cols, petals) {
    const m = G.m;
    st.leaves = st.leaves || [];
    if (st.leaves.length < 4 && Math.random() < 0.006) st.leaves.push({ u: 0.1 + 0.8 * Math.random(), v: 0.2 + 0.6 * Math.random(), age: 0, rot: Math.random() * TAU, col: cols[Math.floor(Math.random() * cols.length)], drop: 1.6 + Math.random() * 1.4, rest: 6 + Math.random() * 8 });
    for (const lf of st.leaves) {
      lf.age += st.dt;
      const p = G.at(lf.u, lf.v), k = clamp(lf.age / lf.drop, 0, 1), fall = (1 - k) * m * 0.25;
      const x = p.x + Math.sin(lf.age * 2.2 + lf.rot) * m * 0.02 * (1 - k), y = p.y - fall;
      const fade = lf.age > lf.drop + lf.rest ? 1 - (lf.age - lf.drop - lf.rest) / 1.2 : 1;
      if (fade <= 0) { lf.dead = true; continue; }
      const r = p.s * (petals ? 0.012 : 0.016);
      if (petals) petal(ctx, x, y, r, lf.rot + lf.age * (1 - k) * 2, 0.9 * fade);
      else {
        ctx.save(); ctx.translate(x, y); ctx.rotate(lf.rot + Math.sin(lf.age * 3) * 0.6 * (1 - k)); ctx.scale(1, k < 1 ? 0.7 : 0.45); ctx.globalAlpha = fade;
        ctx.fillStyle = lf.col; ctx.beginPath(); ctx.moveTo(-r * 1.6, 0); ctx.quadraticCurveTo(0, -r * 0.7, r * 1.6, 0); ctx.quadraticCurveTo(0, r * 0.7, -r * 1.6, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(60,80,30,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-r * 1.4, 0); ctx.lineTo(r * 1.4, 0); ctx.stroke();
        ctx.restore();
      }
    }
    st.leaves = st.leaves.filter(l => !l.dead);
  }
  // a dragonfly that comes to rest on the post now and then
  function dragonfly(ctx, L, G, t, st) {
    const m = G.m;
    if (!st.fly && Math.random() < 0.0025) st.fly = { age: 0, from: { x: G.postX + m * 0.4, y: G.postTop - m * 0.3 }, stay: 3 + Math.random() * 4 };
    const F = st.fly;
    if (!F) return;
    F.age += st.dt;
    const land = { x: G.postX, y: G.postTop - m * 0.006 }, inT = 1.4, outT = F.stay + inT;
    let x, y, rest = false;
    if (F.age < inT) { const k = F.age / inT, e = 1 - Math.pow(1 - k, 2); x = lerp(F.from.x, land.x, e) + Math.sin(k * 9) * m * 0.01; y = lerp(F.from.y, land.y, e) + Math.sin(k * 7) * m * 0.01; }
    else if (F.age < outT) { x = land.x; y = land.y; rest = true; }
    else if (F.age < outT + 1.2) { const k = (F.age - outT) / 1.2; x = lerp(land.x, land.x - m * 0.5, k * k); y = lerp(land.y, land.y - m * 0.35, k); }
    else { st.fly = null; return; }
    // seen from above and behind: four glassy wings (a blur in flight, spread flat at rest), a long
    // jewelled body and a big-eyed head
    const r = m * 0.034, wing = rest ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(F.age * 55)), dir = rest ? 1 : Math.sign(land.x - F.from.x) || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(-dir, 1);
    for (const [wx, ww, ang] of [[r * 0.12, r * 0.6, -0.18], [-r * 0.02, r * 0.52, 0.2]]) for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(wx, 0); ctx.rotate(s * (Math.PI / 2 + ang) * (rest ? 1 : 0.8)); ctx.scale(1, wing);
      ctx.fillStyle = 'rgba(225,245,255,0.42)'; ctx.beginPath(); ctx.ellipse(ww * 0.5, 0, ww * 0.5, r * 0.09, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ww * 0.95, 0); ctx.stroke();
      ctx.restore();
    }
    const bg = ctx.createLinearGradient(-r * 0.8, 0, r * 0.3, 0);
    bg.addColorStop(0, '#1d6a78'); bg.addColorStop(0.6, '#38b2c4'); bg.addColorStop(1, '#2a8a9a');
    ctx.strokeStyle = bg; ctx.lineWidth = Math.max(1.4, r * 0.08); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.2, 0); ctx.stroke();
    ctx.fillStyle = '#2f9cb0'; ctx.beginPath(); ctx.ellipse(r * 0.16, 0, r * 0.12, r * 0.07, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3cc4d0'; ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.035, r * 0.05, 0, TAU); ctx.arc(r * 0.32, r * 0.035, r * 0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(r * 0.33, -r * 0.045, r * 0.015, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // a hermit crab trundling across the boards now and then
  function crab(ctx, L, G, t, st) {
    const m = G.m;
    if (!st.crab && Math.random() < 0.0015) st.crab = { age: 0, dir: Math.random() < 0.5 ? 1 : -1, v: 0.3 + Math.random() * 0.4 };
    const C = st.crab;
    if (!C) return;
    C.age += st.dt;
    const dur = 12, k = C.age / dur;
    if (k >= 1) { st.crab = null; return; }
    const u = C.dir > 0 ? lerp(0.35, 1.05, k) : lerp(1.05, 0.35, k), p = G.at(u, C.v), s = p.s * 0.032;
    const bob = Math.abs(Math.sin(C.age * 9)) * s * 0.12, pause = Math.sin(C.age * 0.8) > 0.85;
    ctx.save(); ctx.translate(p.x, p.y - bob * (pause ? 0 : 1)); ctx.scale(C.dir, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, s * 0.2, s * 1.2, s * 0.25, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c0503a'; ctx.lineWidth = Math.max(1, s * 0.12);
    for (let i = 0; i < 3; i++) { const ph = pause ? 0 : Math.sin(C.age * 14 + i * 2) * s * 0.15; ctx.beginPath(); ctx.moveTo(s * 0.4 + i * s * 0.15, -s * 0.2); ctx.lineTo(s * 0.7 + i * s * 0.2 + ph, s * 0.2); ctx.stroke(); }
    ctx.fillStyle = '#d8604a'; ctx.beginPath(); ctx.ellipse(s * 0.75, -s * 0.35, s * 0.25, s * 0.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#20100c'; ctx.beginPath(); ctx.arc(s * 0.95, -s * 0.55, s * 0.06, 0, TAU); ctx.arc(s * 0.82, -s * 0.6, s * 0.06, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(-s, -s, s * 0.3, s * 0.2); g.addColorStop(0, '#f4dcc0'); g.addColorStop(1, '#b8906a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-s * 0.9, s * 0.1); ctx.quadraticCurveTo(-s * 0.9, -s * 1.1, s * 0.2, -s * 0.8); ctx.quadraticCurveTo(s * 0.6, -s * 0.3, s * 0.4, s * 0.1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(140,100,70,0.6)'; ctx.lineWidth = Math.max(0.6, s * 0.08);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-s * 0.2, -s * 0.35, s * (0.15 + i * 0.18), Math.PI * 0.9, Math.PI * 1.95); ctx.stroke(); }
    ctx.restore();
  }

  /* ---------- the water against the dock (every water) ----------
     A lap of foam along the dock's end, swelling and drawing back. */
  function lapping(ctx, L, G, T, t) {
    const m = G.m;
    ctx.save();
    ctx.strokeStyle = T.lap; ctx.lineCap = 'round';
    // the water against the end of the dock: a soft band of churn that swells out and draws back in a
    // wave running down its length, with flecks of foam riding on it
    const y0 = G.E(G.w) + m * 0.03, y1 = L.h + 2, edge = (y, k) => G.right(y) + G.fascia * 1.7 + m * k * (0.5 + 0.5 * Math.sin(t * 1.3 - (y - y0) / m * 30));
    for (const [k, lw, a] of [[0.012, 0.012, 0.07], [0.008, 0.005, 0.22]]) {
      ctx.globalAlpha = a * (0.8 + 0.2 * Math.sin(t * 1.3)); ctx.lineWidth = m * lw;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) { const y = lerp(y0, y1, i / 14); i ? ctx.lineTo(edge(y, k), y) : ctx.moveTo(edge(y, k), y); }
      ctx.stroke();
    }
    ctx.fillStyle = T.lap;
    for (let i = 0; i < 9; i++) {
      const q = ((hash(i, 8) + t * 0.03) % 1), y = lerp(y0, y1, q), b = Math.sin(q * Math.PI);
      ctx.globalAlpha = 0.7 * b; ctx.beginPath(); ctx.arc(edge(y, 0.01) + m * 0.006 * hash(i, 9), y, m * 0.0018 * (0.6 + q), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* The water under the dock catching the light, glimpsed through the gaps between the boards. */
  function seams(ctx, G, t, glint) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 1; i < G.N; i++) for (let k = 0; k < 2; k++) {
      const b = Math.pow(Math.max(0, Math.sin(t * (0.5 + 0.3 * hash(i, k + 92)) + hash(i, k + 90) * 7)), 5);
      if (b < 0.04) continue;
      const hgt = G.rowY(i + 1, G.w / 2) - G.rowY(i, G.w / 2), cx = (0.08 + 0.84 * hash(i * 3 + k, 91) + 0.04 * Math.sin(t * 0.3 + i + k)) * G.w, len = hgt * (0.8 + 0.8 * hash(i, k + 93));
      ctx.strokeStyle = `rgba(${glint},${0.55 * b})`; ctx.lineWidth = Math.max(1, hgt * 0.035);
      ctx.beginPath(); ctx.moveTo(cx - len, G.rowY(i, cx - len)); ctx.lineTo(cx + len, G.rowY(i, cx + len)); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- drawing ---------- */
  let cache = null;
  const state = {};
  let lastT = null;
  function draw(ctx, L, t, id, P = {}) {
    const T = THEME[id] || THEME.mistwillow, dpr = ctx.getTransform().a || 1;
    const G = geo(L);
    const key = `${id}|${L.w}|${L.h}|${dpr}`;
    const x0 = -6, y0 = Math.floor(G.top - G.m * 0.34), x1 = Math.ceil(G.right(L.h + 3) + G.m * 0.16), y1 = L.h + 4;
    if (!cache || cache.key !== key) {
      const c = document.createElement('canvas');
      c.width = Math.ceil((x1 - x0) * dpr); c.height = Math.ceil((y1 - y0) * dpr);
      const x = c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
      paintStatic(x, L, G, id, T, P);
      cache = { key, c, x0, y0, w: x1 - x0, h: y1 - y0, G };
    }
    const S = state[id] || (state[id] = {});
    S.dt = lastT == null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    ctx.drawImage(cache.c, cache.x0, cache.y0, cache.w, cache.h);
    const CG = cache.G;
    if (id !== 'frostveil') seams(ctx, CG, t, P.glintRgb || '255,250,235');
    lapping(ctx, L, CG, T, t);
    DRESS[id] && DRESS[id].live && DRESS[id].live(ctx, L, CG, t, S);
  }

  return { draw, geo };
})();
