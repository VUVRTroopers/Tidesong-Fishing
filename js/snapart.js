/* Tidesong — pictures for the perfect catch (Heirloom gear only; see SNAP in js/game.js).

   hand(c, x, y, u, rot, a, dpr)
     A hand pointing up, its fingertip at (x, y), u across. It is drawn once into a sprite, so its
     shadow is one shape. The lake's lesson uses it, and so does the introduction below.

   demo(canvas, { onSnap })
     The introduction, without a word: shown the first time an angler is back on the water with an
     Heirloom piece on. It loops a few seconds of a quiet evening: a shadow circles the bobber and
     noses at it, the fish takes it, a gold ring closes on the bobber, a finger taps and the fish is
     yanked out under a "Perfect" stamp. The ring closes slower here than on the lake, so it can be
     read. onSnap(first) is called at each yank (the game plays the sound the first time).
     Returns { stop }. */
const SnapArt = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const easeOutBack = k => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

  let handCv = null;
  function hand(c, x, y, u, rot, a, dpr = 1) {
    const px = Math.max(4, Math.round(u * dpr));
    if (!handCv || handCv.px !== px) {
      handCv = document.createElement('canvas');
      handCv.px = px; handCv.width = Math.ceil(px * 1.1); handCv.height = Math.ceil(px * 1.35);
      const h = handCv.getContext('2d');
      h.translate(px * 0.4, px * 0.06); h.scale(px, px);
      h.fillStyle = h.strokeStyle = '#fbf4ea'; h.lineCap = 'round';
      const cap = (x0, y0, x1, y1, w) => { h.lineWidth = w; h.beginPath(); h.moveTo(x0, y0); h.lineTo(x1, y1); h.stroke(); };
      cap(0, 0.1, 0, 0.62, 0.22); // the finger
      cap(0.2, 0.5, 0.2, 0.66, 0.2); cap(0.37, 0.56, 0.37, 0.7, 0.19); cap(0.52, 0.64, 0.52, 0.76, 0.17); // the curled fingers
      cap(-0.12, 0.74, -0.3, 0.56, 0.17); // the thumb
      h.beginPath(); if (h.roundRect) h.roundRect(-0.13, 0.52, 0.76, 0.62, 0.22); else h.rect(-0.13, 0.52, 0.76, 0.62); h.fill(); // the palm
      // a crease or two, so it reads as a hand
      h.strokeStyle = 'rgba(150,120,100,0.45)'; h.lineWidth = 0.025;
      h.beginPath(); h.moveTo(0.11, 0.62); h.lineTo(0.11, 0.74); h.moveTo(0.29, 0.66); h.lineTo(0.29, 0.78); h.moveTo(0.45, 0.72); h.lineTo(0.45, 0.82); h.stroke();
    }
    c.save();
    c.translate(x, y); c.rotate(rot);
    c.globalAlpha *= a;
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = u * 0.22; c.shadowOffsetY = u * 0.05;
    c.drawImage(handCv, -0.4 * u, -0.06 * u, handCv.width / dpr, handCv.height / dpr);
    c.restore();
  }

  /* ---------------- the introduction ---------------- */
  // the loop, in seconds: nibbles, the bite (the ring opens), the tap, then the fish out and away
  const D = { len: 4.6, nib: [0.95, 1.25], bite: 1.6, close: 1.0, tap: 2.22, fade: 3.85 };
  function demo(cv, opts = {}) {
    const c = cv.getContext('2d');
    let raf = 0, t0 = performance.now(), loops = -1, snapped = false, w = 0, h = 0, dpr = 1;
    const sparks = [], drops = [];
    function size() {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(10, r.width); h = Math.max(10, r.height);
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      size();
      const T = (now - t0) / 1000, n = Math.floor(T / D.len), t = T - n * D.len;
      if (n !== loops) { loops = n; snapped = false; sparks.length = 0; drops.length = 0; }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(t, now);
    }
    // the evening: sky, a far shore, the water and its glints
    function scene(t) {
      const hz = h * 0.3;
      let g = c.createLinearGradient(0, 0, 0, hz);
      g.addColorStop(0, '#1c2546'); g.addColorStop(0.65, '#5a4b72'); g.addColorStop(1, '#e8a983');
      c.fillStyle = g; c.fillRect(0, 0, w, hz + 1);
      // the far shore
      c.fillStyle = '#2a2a4a';
      c.beginPath(); c.moveTo(0, hz);
      for (let i = 0; i <= 12; i++) { const x = (i / 12) * w; c.lineTo(x, hz - h * (0.03 + 0.035 * Math.abs(Math.sin(i * 1.7 + 0.6)))); }
      c.lineTo(w, hz); c.closePath(); c.fill();
      g = c.createLinearGradient(0, hz, 0, h);
      g.addColorStop(0, '#c9927e'); g.addColorStop(0.08, '#3d5a76'); g.addColorStop(0.5, '#1d3f57'); g.addColorStop(1, '#0d2333');
      c.fillStyle = g; c.fillRect(0, hz, w, h - hz);
      // the sun's road, and glints drifting on the water
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const y = hz + (h - hz) * Math.pow((i + 0.5) / 16, 1.6), sp = 0.3 + 0.7 * ((i * 0.37) % 1);
        const x = ((i * 0.61 + t * 0.02 * sp) % 1) * w * 1.2 - w * 0.1, len = w * (0.03 + 0.05 * ((i * 0.53) % 1)) * (0.5 + (y - hz) / (h - hz));
        c.strokeStyle = `rgba(255,214,180,${(0.07 + 0.08 * Math.sin(t * 2 + i)).toFixed(3)})`; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
      }
      c.restore();
    }
    const fishPath = (x, y, L, a, tail) => {
      c.save(); c.translate(x, y); c.rotate(a);
      c.beginPath(); c.ellipse(0, 0, L * 0.5, L * 0.2, 0, 0, TAU);
      c.moveTo(-L * 0.42, 0); c.lineTo(-L * 0.72, -L * 0.18 + tail); c.lineTo(-L * 0.66, 0); c.lineTo(-L * 0.72, L * 0.18 + tail); c.closePath();
      c.restore();
    };
    function bobber(x, y, r, a = 1) {
      c.save(); c.globalAlpha *= a;
      c.fillStyle = '#f4efe6'; c.beginPath(); c.arc(x, y, r, 0, Math.PI); c.fill();
      c.fillStyle = '#d2453f'; c.beginPath(); c.arc(x, y, r, Math.PI, TAU); c.fill();
      c.strokeStyle = '#2b2b33'; c.lineWidth = Math.max(1, r * 0.18); c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y - r * 1.7); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, TAU); c.fill();
      c.restore();
    }
    function draw(t, now) {
      scene(t);
      const bx = w * 0.56, by = h * 0.64, br = Math.max(4, h * 0.042), m = Math.min(w, h);
      const tip = { x: w * 0.12, y: h * 0.12 };
      const hit = t >= D.tap, ht = t - D.tap;
      // (a dusk veil falls at the end of each loop and lifts at the start of the next)
      const veil = t > D.fade ? clamp((t - D.fade) / 0.4, 0, 1) : clamp(1 - t / 0.35, 0, 1);
      // the yank: the fish (and the bobber with it) flies up toward the rod
      const fly = hit ? easeOut(clamp(ht / 0.9, 0, 1)) : 0;
      const fishAt = hit ? { x: lerp(bx, tip.x + w * 0.12, fly), y: lerp(by, tip.y + h * 0.12, fly) - Math.sin(fly * Math.PI) * h * 0.22 } : null;
      // the shadow below, circling closer, then taking the bait
      if (!hit) {
        const k = clamp(t / D.bite, 0, 1), rad = lerp(m * 0.3, m * 0.07, easeInOut(k)), ang = 1.2 + t * 1.6;
        const sx = bx + Math.cos(ang) * rad, sy = by + h * 0.03 + Math.sin(ang) * rad * 0.35;
        c.fillStyle = `rgba(4,16,26,${(0.42 * clamp(t / 0.4, 0, 1)).toFixed(3)})`;
        fishPath(sx, sy, m * 0.16, ang + Math.PI / 2, Math.sin(t * 9) * m * 0.01); c.fill();
      }
      // ripples: the nibbles, and the plunge at the bite
      for (const [at, s] of [[D.nib[0], 0.6], [D.nib[1], 0.7], [D.bite, 1.4]]) {
        const k = (t - at) / 1.1;
        if (k < 0 || k > 1) continue;
        for (let i = 0; i < 2; i++) {
          const kk = k - i * 0.18;
          if (kk < 0) continue;
          const r = br * (1.2 + 4 * s * easeOut(kk));
          c.strokeStyle = `rgba(230,240,255,${(0.4 * (1 - kk)).toFixed(3)})`; c.lineWidth = 1;
          c.beginPath(); c.ellipse(bx, by, r, r * 0.32, 0, 0, TAU); c.stroke();
        }
      }
      // the line from the rod, and the rod
      const end = hit ? { x: fishAt.x, y: fishAt.y - br * 0.6 } : { x: bx, y: by - br * 1.7 };
      c.strokeStyle = 'rgba(235,235,240,0.55)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(tip.x, tip.y);
      const sag = hit ? 0 : h * 0.08;
      c.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y); c.stroke();
      const bend = hit ? Math.sin(clamp(ht / 0.5, 0, 1) * Math.PI) * 0.12 : 0;
      c.strokeStyle = '#8a6a3a'; c.lineWidth = Math.max(2, m * 0.012); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-w * 0.05, h * 0.62); c.quadraticCurveTo(tip.x - w * 0.02 - bend * w, h * 0.3, tip.x, tip.y); c.stroke();
      c.fillStyle = '#e8c46c'; c.beginPath(); c.arc(tip.x, tip.y, Math.max(1.5, m * 0.008), 0, TAU); c.fill();
      // the bobber: nodding at the nibbles, plunging at the bite
      if (!hit) {
        let dip = 0;
        for (const at of D.nib) { const k = (t - at) / 0.25; if (k > 0 && k < 1) dip += Math.sin(k * Math.PI) * br * 0.5; }
        if (t > D.bite) dip += br * (0.7 + 0.25 * Math.sin((t - D.bite) * 22) * Math.exp(-(t - D.bite) * 3));
        bobber(bx, by + Math.sin(t * 2.2) * br * 0.12 + dip, br);
      } else {
        // the fish on the line, yanked out, the bobber dangling above it
        const a = -0.9 + fly * 0.5 + Math.sin(ht * 26) * 0.25 * (1 - fly);
        const L = m * 0.15;
        const g = c.createLinearGradient(fishAt.x, fishAt.y - L * 0.2, fishAt.x, fishAt.y + L * 0.2);
        g.addColorStop(0, '#ffd58a'); g.addColorStop(1, '#e0723c');
        c.fillStyle = g; fishPath(fishAt.x, fishAt.y + L * 0.25, L, a + Math.PI, Math.sin(ht * 30) * L * 0.06); c.fill();
        c.fillStyle = '#1b1b22'; c.beginPath(); c.arc(fishAt.x + Math.cos(a + Math.PI) * L * 0.3, fishAt.y + L * 0.25 + Math.sin(a + Math.PI) * L * 0.3, Math.max(1, L * 0.035), 0, TAU); c.fill();
        bobber(fishAt.x, fishAt.y - br * 0.4, br * 0.8, 1 - fly * 0.3);
        // water thrown up where it came out
        if (!snapped) {
          snapped = true;
          for (let i = 0; i < 16; i++) drops.push({ x: bx, y: by, vx: (Math.random() - 0.5) * m * 0.9, vy: -m * (0.5 + Math.random() * 0.9), r: 1 + Math.random() * 1.6 });
          for (let i = 0; i < 16; i++) { const an = (i / 16) * TAU; sparks.push({ x: bx + Math.cos(an) * br * 1.8, y: by + Math.sin(an) * br * 0.9, vx: Math.cos(an) * m * (0.4 + Math.random() * 0.4), vy: Math.sin(an) * m * 0.25 - m * 0.15, life: 0.4 + Math.random() * 0.3 }); }
          if (opts.onSnap) opts.onSnap(loops === 0);
        }
      }
      const dt = 1 / 60;
      c.fillStyle = 'rgba(225,240,255,0.85)';
      for (const d of drops) { d.vy += m * 2.4 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.y < by + 2) { c.beginPath(); c.arc(d.x, d.y, d.r, 0, TAU); c.fill(); } }
      // the "!" over the bobber, at the bite
      if (t > D.bite && !hit) {
        const k = easeOutBack(clamp((t - D.bite) / 0.2, 0, 1)), r = Math.max(7, m * 0.045) * k, x = bx, y = by - br * 2.2 - m * 0.06;
        const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
        g.addColorStop(0, '#fff0c0'); g.addColorStop(0.6, '#e8b85a'); g.addColorStop(1, '#a8742a');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
        c.fillStyle = '#4a2c0c'; c.fillRect(x - r * 0.09, y - r * 0.52, r * 0.18, r * 0.62); c.beginPath(); c.arc(x, y + r * 0.42, r * 0.11, 0, TAU); c.fill();
      }
      // the ring: closing on the bobber from the bite to the tap, bursting at the tap
      const r0 = m * 0.24, rt = br * 1.7, sq = 0.5;
      c.save(); c.globalCompositeOperation = 'lighter';
      const ring = (r, a, lw) => { c.strokeStyle = `rgba(255,222,140,${clamp(a, 0, 1).toFixed(3)})`; c.lineWidth = lw; c.beginPath(); c.ellipse(bx, by, r, r * sq, 0, 0, TAU); c.stroke(); };
      if (t > D.bite && !hit) {
        const k = clamp((t - D.bite) / D.close, 0, 1), r = lerp(r0, rt, k), a = Math.min(1, (t - D.bite) / 0.08) * (0.5 + 0.5 * k);
        c.strokeStyle = 'rgba(255,240,200,0.35)'; c.lineWidth = 1; c.beginPath(); c.ellipse(bx, by, rt, rt * sq, 0, 0, TAU); c.stroke();
        ring(r, a * 0.35, 6 + 4 * k); ring(r, a, 1.6 + 2 * k);
        for (let i = 0; i < 4; i++) {
          const an = (i / 4) * TAU + Math.PI / 4 + k * 0.7, len = Math.max(4, r * 0.2);
          c.lineWidth = 1.6 + 1.6 * k; c.lineCap = 'round';
          c.beginPath(); c.moveTo(bx + Math.cos(an) * (r + len * 0.35), by + Math.sin(an) * sq * (r + len * 0.35)); c.lineTo(bx + Math.cos(an) * (r - len), by + Math.sin(an) * sq * (r - len)); c.stroke();
        }
      }
      if (hit && ht < 0.6) {
        const kc = clamp((D.tap - D.bite) / D.close, 0, 1), from = lerp(r0, rt, kc);
        if (ht < 0.25) {
          const fr = m * 0.2 * (0.6 + ht * 2.5), fa = 0.85 * Math.pow(1 - ht / 0.25, 1.5);
          const g = c.createRadialGradient(bx, by, 0, bx, by, fr);
          g.addColorStop(0, `rgba(255,250,228,${fa.toFixed(3)})`); g.addColorStop(0.4, `rgba(255,214,130,${(fa * 0.45).toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,110,0)');
          c.fillStyle = g; c.beginPath(); c.arc(bx, by, fr, 0, TAU); c.fill();
        }
        const k = ht / 0.6;
        ring(lerp(from, r0 * 1.6, easeOut(k)), Math.pow(1 - k, 1.6), 3.5 * (1 - k) + 0.6);
      }
      for (const p of sparks) {
        p.life -= dt; if (p.life <= 0) continue;
        p.vy += m * 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        c.strokeStyle = `rgba(255,226,150,${Math.min(1, p.life * 2).toFixed(3)})`; c.lineWidth = 1.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.lineTo(p.x, p.y); c.stroke();
      }
      c.restore();
      // the finger: comes in as the ring opens, taps as it closes
      if (t > D.bite - 0.1 && t < D.tap + 0.7) {
        const u = Math.max(22, m * 0.15), inK = easeOut(clamp((t - D.bite + 0.1) / 0.3, 0, 1)), out = clamp((t - D.tap - 0.35) / 0.35, 0, 1);
        const press = Math.exp(-Math.pow((t - D.tap + 0.02) / 0.06, 2));
        const fx = bx + r0 * 0.7, fy = by + r0 * 0.42;
        if (t > D.tap) {
          const k = clamp((t - D.tap) / 0.45, 0, 1);
          c.strokeStyle = `rgba(255,240,210,${(0.75 * (1 - k)).toFixed(3)})`; c.lineWidth = 1.5;
          c.beginPath(); c.ellipse(fx, fy, u * (0.12 + 0.5 * k), u * (0.12 + 0.5 * k) * 0.7, 0, 0, TAU); c.stroke();
        }
        hand(c, fx + u * (0.5 * (1 - inK) + 0.1 * (1 - press)), fy + u * (0.6 * (1 - inK) + 0.16 * (1 - press)), u * (1 - 0.06 * press), -0.45, inK * (1 - out), dpr);
      }
      // the stamp
      if (hit && ht < 1.5) {
        const size = Math.max(16, m * 0.1), pop = easeOutBack(clamp(ht / 0.22, 0, 1)), a = ht < 1.1 ? 1 : 1 - (ht - 1.1) / 0.4;
        c.save();
        c.translate(bx + m * 0.22, by - m * 0.2 - m * 0.04 * ht); c.rotate(-0.07); c.scale(0.55 + 0.45 * pop, 0.55 + 0.45 * pop);
        c.globalAlpha = clamp(a, 0, 1);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `italic 500 ${Math.round(size)}px Fraunces, 'Iowan Old Style', Georgia, serif`;
        const g = c.createLinearGradient(0, -size * 0.55, 0, size * 0.5);
        g.addColorStop(0, '#fff6d6'); g.addColorStop(0.5, '#ffd27a'); g.addColorStop(1, '#e09a3c');
        c.lineJoin = 'round'; c.shadowColor = 'rgba(255,190,90,0.75)'; c.shadowBlur = size * 0.5;
        c.strokeStyle = 'rgba(70,34,8,0.6)'; c.lineWidth = Math.max(2.5, size * 0.11); c.strokeText('Perfect', 0, 0);
        c.shadowBlur = 0; c.fillStyle = g; c.fillText('Perfect', 0, 0);
        c.restore();
      }
      // into the next loop
      if (veil > 0) { c.fillStyle = `rgba(10,16,30,${(veil * 0.85).toFixed(3)})`; c.fillRect(0, 0, w, h); }
    }
    raf = requestAnimationFrame(frame);
    return { stop() { cancelAnimationFrame(raf); raf = 0; } };
  }

  return { hand, demo };
})();
