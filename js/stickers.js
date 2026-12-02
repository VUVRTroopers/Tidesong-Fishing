/* Tank stickers: little die-cut vinyl stickers, fishing themed, bought only to give to friends
   (js/social.js sends them, js/tank.js places them on the glass). They are just for fun: they please
   no fish and make no pearls. Each is drawn here as flat, bright art, then given a thick white die-cut
   border, a soft shadow and a sheen, and kept as an image at the size it is wanted. */
const Stickers = (() => {
  const TAU = Math.PI * 2;
  // id, name, price, and a line about it
  const LIST = [
    { id: 'bobber', name: 'Happy Bobber', price: 40, about: 'A cheerful red-and-white bobber, bobbing along.' },
    { id: 'gone-fishin', name: "Gone Fishin'", price: 60, about: 'The sign on every good angler\'s door.' },
    { id: 'nice-catch', name: 'Nice Catch!', price: 60, about: 'For a friend who landed a beauty.' },
    { id: 'fish-heart', name: 'Fish Kiss', price: 80, about: 'Two little fish, nose to nose, making a heart.' },
    { id: 'duck', name: 'Rubber Duck', price: 50, about: 'Every tank needs a duck. Even underwater.' },
    { id: 'starfish', name: 'Starfish', price: 50, about: 'A smiling starfish, waving one arm.' },
    { id: 'anchor', name: 'Anchor', price: 50, about: 'Steady as she goes.' },
    { id: 'lure', name: 'Lucky Lure', price: 70, about: 'A gleaming spoon lure, for luck on the line.' },
    { id: 'wave', name: 'Big Wave', price: 40, about: 'A curl of sea, ready to break.' },
    { id: 'trophy', name: 'Trophy Fish', price: 120, about: 'A golden cup with a fish leaping out: you\'re the best.' },
  ];
  const DEF = Object.fromEntries(LIST.map(s => [s.id, s]));

  /* ---------- the art, on a 100 × 100 square, centred ---------- */
  const rr = (x, c, y, w, h, r) => { x.beginPath(); x.roundRect(c, y, w, h, r); };
  const line = (x, w, col) => { x.lineWidth = w; x.strokeStyle = col; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke(); };
  const fill = (x, col) => { x.fillStyle = col; x.fill(); };
  const face = (x, cx, cy, s, col = '#2a1d16') => {
    x.fillStyle = col;
    x.beginPath(); x.arc(cx - 7 * s, cy - 2 * s, 2.6 * s, 0, TAU); x.arc(cx + 7 * s, cy - 2 * s, 2.6 * s, 0, TAU); x.fill();
    x.beginPath(); x.arc(cx, cy + 3 * s, 6 * s, 0.15 * Math.PI, 0.85 * Math.PI); line(x, 2.4 * s, col);
    x.fillStyle = 'rgba(255,120,140,0.55)';
    x.beginPath(); x.ellipse(cx - 12 * s, cy + 3 * s, 3.2 * s, 2 * s, 0, 0, TAU); x.ellipse(cx + 12 * s, cy + 3 * s, 3.2 * s, 2 * s, 0, 0, TAU); x.fill();
  };
  const fish = (x, cx, cy, s, body, fin, flip = 1) => {
    x.save(); x.translate(cx, cy); x.scale(flip * s, s);
    x.beginPath(); x.moveTo(-14, 0); x.lineTo(-24, -9); x.lineTo(-24, 9); x.closePath(); fill(x, fin);
    x.beginPath(); x.ellipse(0, 0, 16, 10.5, 0, 0, TAU); fill(x, body);
    x.beginPath(); x.ellipse(-2, 4, 10, 4.5, 0, 0, TAU); fill(x, 'rgba(255,255,255,0.28)');
    x.fillStyle = '#20232e'; x.beginPath(); x.arc(8, -2.5, 2.4, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(8.8, -3.3, 0.9, 0, TAU); x.fill();
    x.restore();
  };
  const ART = {
    bobber(x) {
      x.beginPath(); x.moveTo(50, 6); x.lineTo(50, 22); line(x, 5, '#3b3b44');
      x.beginPath(); x.arc(50, 58, 34, Math.PI, 0); x.closePath(); fill(x, '#ef4b4b');
      x.beginPath(); x.arc(50, 58, 34, 0, Math.PI); x.closePath(); fill(x, '#fbfbf6');
      x.beginPath(); x.rect(16, 55, 68, 6); fill(x, '#2c3f63');
      face(x, 50, 74, 1.15);
      x.beginPath(); x.ellipse(36, 40, 9, 5, -0.6, 0, TAU); fill(x, 'rgba(255,255,255,0.45)');
    },
    'gone-fishin'(x) {
      x.beginPath(); x.moveTo(26, 30); x.lineTo(50, 10); x.lineTo(74, 30); line(x, 3.5, '#6b4a2b');
      rr(x, 6, 28, 88, 50, 10); fill(x, '#7b5534');
      rr(x, 11, 33, 78, 40, 7); fill(x, '#f4e3bf');
      x.fillStyle = '#5a3a1e'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '800 17px Livvic, system-ui, sans-serif'; x.fillText('GONE', 50, 45);
      x.font = '800 15px Livvic, system-ui, sans-serif'; x.fillText("FISHIN'", 50, 62);
      fish(x, 76, 86, 0.55, '#4fb3d9', '#2f86ad');
    },
    'nice-catch'(x) {
      x.beginPath(); x.moveTo(12, 22); x.quadraticCurveTo(12, 10, 26, 10); x.lineTo(78, 10); x.quadraticCurveTo(92, 10, 92, 24); x.lineTo(92, 56); x.quadraticCurveTo(92, 70, 78, 70);
      x.lineTo(42, 70); x.lineTo(24, 88); x.lineTo(28, 70); x.lineTo(26, 70); x.quadraticCurveTo(12, 70, 12, 56); x.closePath(); fill(x, '#ffd34d');
      x.fillStyle = '#3a2408'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '800 18px Livvic, system-ui, sans-serif'; x.fillText('NICE', 52, 31);
      x.font = '800 18px Livvic, system-ui, sans-serif'; x.fillText('CATCH!', 52, 51);
    },
    'fish-heart'(x) {
      x.beginPath(); x.moveTo(50, 88); x.bezierCurveTo(8, 60, 6, 30, 26, 20); x.bezierCurveTo(38, 14, 48, 22, 50, 30); x.bezierCurveTo(52, 22, 62, 14, 74, 20); x.bezierCurveTo(94, 30, 92, 60, 50, 88); x.closePath(); fill(x, '#ff7fae');
      fish(x, 34, 50, 0.72, '#ffb347', '#e8812a', 1);
      fish(x, 66, 50, 0.72, '#6fd0f0', '#3a9cc4', -1);
      x.fillStyle = '#fff'; x.beginPath(); x.arc(50, 40, 3, 0, TAU); x.fill();
    },
    duck(x) {
      x.beginPath(); x.ellipse(50, 66, 36, 22, 0, 0, TAU); fill(x, '#ffd23f');
      x.beginPath(); x.arc(60, 36, 20, 0, TAU); fill(x, '#ffd23f');
      x.beginPath(); x.moveTo(76, 36); x.quadraticCurveTo(94, 34, 92, 42); x.quadraticCurveTo(86, 46, 76, 44); x.closePath(); fill(x, '#ff8a2a');
      x.fillStyle = '#20232e'; x.beginPath(); x.arc(66, 31, 3.2, 0, TAU); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(67, 30, 1.1, 0, TAU); x.fill();
      x.beginPath(); x.ellipse(38, 62, 16, 9, -0.3, 0, TAU); fill(x, '#f5b800');
      x.beginPath(); x.ellipse(50, 47, 9, 4, -0.4, 0, TAU); fill(x, 'rgba(255,255,255,0.5)');
    },
    starfish(x) {
      x.save(); x.translate(50, 52); x.rotate(-0.12);
      x.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 42; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.closePath(); x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#ff8c5a'; x.stroke(); fill(x, '#ff8c5a');
      x.fillStyle = 'rgba(255,210,170,0.7)';
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; for (let j = 1; j < 3; j++) { x.beginPath(); x.arc(Math.cos(a) * j * 12, Math.sin(a) * j * 12, 2.2, 0, TAU); x.fill(); } }
      face(x, 0, 2, 0.8, '#6a2a12');
      x.restore();
    },
    anchor(x) {
      x.beginPath(); x.arc(50, 18, 9, 0, TAU); line(x, 7, '#2f4d7a');
      x.beginPath(); x.moveTo(50, 27); x.lineTo(50, 86); line(x, 8, '#2f4d7a');
      x.beginPath(); x.moveTo(32, 40); x.lineTo(68, 40); line(x, 7, '#2f4d7a');
      x.beginPath(); x.moveTo(14, 60); x.quadraticCurveTo(18, 88, 50, 88); x.quadraticCurveTo(82, 88, 86, 60); line(x, 8, '#2f4d7a');
      x.beginPath(); x.moveTo(8, 66); x.lineTo(14, 56); x.lineTo(22, 64); x.closePath(); fill(x, '#2f4d7a');
      x.beginPath(); x.moveTo(92, 66); x.lineTo(86, 56); x.lineTo(78, 64); x.closePath(); fill(x, '#2f4d7a');
      x.beginPath(); x.moveTo(38, 36); x.bezierCurveTo(20, 50, 78, 54, 62, 72); line(x, 3.5, '#d9a35e');
    },
    lure(x) {
      x.beginPath(); x.moveTo(50, 8); x.lineTo(50, 16); line(x, 3, '#6b6f7a');
      x.beginPath(); x.arc(50, 19, 4, 0, TAU); line(x, 3, '#6b6f7a');
      x.save(); x.translate(50, 52); x.rotate(0.35);
      const g = x.createLinearGradient(-20, -30, 20, 30); g.addColorStop(0, '#fff6c8'); g.addColorStop(0.45, '#f2c94c'); g.addColorStop(1, '#c48a18');
      x.beginPath(); x.ellipse(0, 0, 17, 30, 0, 0, TAU); x.fillStyle = g; x.fill();
      x.beginPath(); x.ellipse(-5, -8, 5, 14, 0, 0, TAU); fill(x, 'rgba(255,255,255,0.55)');
      x.beginPath(); x.moveTo(-6, 30); x.lineTo(6, 30); line(x, 3, '#6b6f7a');
      x.restore();
      x.beginPath(); x.moveTo(42, 84); x.quadraticCurveTo(40, 96, 50, 94); x.quadraticCurveTo(58, 92, 56, 84); line(x, 3, '#6b6f7a');
      x.fillStyle = 'rgba(255,255,255,0.9)'; for (const [sx, sy, r] of [[78, 30, 5], [24, 68, 4]]) { x.beginPath(); x.arc(sx, sy, r, 0, TAU); x.fill(); }
    },
    wave(x) {
      x.beginPath(); x.moveTo(8, 84); x.bezierCurveTo(8, 40, 40, 12, 72, 18); x.bezierCurveTo(94, 22, 96, 46, 80, 52); x.bezierCurveTo(70, 56, 60, 48, 66, 40);
      x.bezierCurveTo(48, 40, 40, 62, 56, 72); x.lineTo(92, 84); x.closePath(); fill(x, '#3fa7d6');
      x.beginPath(); x.moveTo(18, 80); x.bezierCurveTo(20, 50, 44, 28, 70, 28); line(x, 4, 'rgba(255,255,255,0.6)');
      x.fillStyle = '#e9f8ff'; for (const [cx, cy, r] of [[84, 30, 5], [90, 40, 3.5], [76, 22, 3]]) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }
    },
    trophy(x) {
      x.beginPath(); x.moveTo(26, 22); x.lineTo(74, 22); x.lineTo(70, 52); x.quadraticCurveTo(50, 66, 30, 52); x.closePath(); fill(x, '#f2c14e');
      x.beginPath(); x.arc(24, 34, 10, Math.PI * 0.5, Math.PI * 1.5); line(x, 5, '#d9a23a');
      x.beginPath(); x.arc(76, 34, 10, -Math.PI * 0.5, Math.PI * 0.5); line(x, 5, '#d9a23a');
      x.beginPath(); x.rect(45, 60, 10, 14); fill(x, '#d9a23a');
      rr(x, 30, 74, 40, 12, 3); fill(x, '#8a5a2b');
      x.beginPath(); x.ellipse(40, 32, 5, 8, -0.3, 0, TAU); fill(x, 'rgba(255,255,255,0.45)');
      x.save(); x.translate(56, 18); x.rotate(-0.7); fish(x, 0, 0, 0.62, '#4fc3a1', '#2e8f74'); x.restore();
    },
  };

  /* ---------- die-cut: the art, a white border all round it, a shadow and a sheen ---------- */
  const cache = new Map();
  function image(id, px) {
    px = Math.max(16, Math.round(px));
    const key = id + '|' + px;
    if (cache.has(key)) return cache.get(key);
    const pad = Math.round(px * 0.1), S = px + pad * 2;
    const art = document.createElement('canvas'); art.width = art.height = S;
    const a = art.getContext('2d');
    a.translate(pad, pad); a.scale(px / 100, px / 100);
    (ART[id] || ART.bobber)(a);
    // the white border: the art's shape, grown on every side
    const white = document.createElement('canvas'); white.width = white.height = S;
    const w = white.getContext('2d'), b = Math.max(2, px * 0.055);
    for (const k of [0.34, 0.67, 1]) for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; w.drawImage(art, Math.cos(t) * b * k, Math.sin(t) * b * k); }
    w.drawImage(art, 0, 0);
    w.globalCompositeOperation = 'source-in'; w.fillStyle = '#fffdf6'; w.fillRect(0, 0, S, S);
    const out = document.createElement('canvas'); out.width = out.height = S;
    const o = out.getContext('2d');
    o.shadowColor = 'rgba(0,0,0,0.35)'; o.shadowBlur = px * 0.05; o.shadowOffsetY = px * 0.025;
    o.drawImage(white, 0, 0);
    o.shadowColor = 'transparent';
    o.drawImage(art, 0, 0);
    // a sheen across the vinyl
    o.globalCompositeOperation = 'source-atop';
    const g = o.createLinearGradient(0, 0, S, S); g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.12)');
    o.fillStyle = g; o.fillRect(0, 0, S, S);
    out.pad = pad / S;
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  }
  // a sticker centred at (cx, cy), `size` across (its art; the border reaches a little beyond), turned by rot
  function draw(c, id, cx, cy, size, rot = 0, alpha = 1) {
    const img = image(id, size * Math.min(3, window.devicePixelRatio || 1));
    const S = size / (1 - img.pad * 2);
    c.save(); c.globalAlpha = alpha; c.translate(cx, cy); c.rotate(rot); c.drawImage(img, -S / 2, -S / 2, S, S); c.restore();
  }
  // a sticker filling a canvas (the market, the gift box)
  function preview(cv, id) {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    const x = cv.getContext('2d');
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    draw(x, id, w / 2, h / 2, Math.min(w, h) * 0.78, -0.06);
  }
  return { LIST, DEF, draw, preview, image };
})();
