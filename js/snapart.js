/* Tidesong — pictures for the perfect catch (Heirloom gear only; see SNAP in js/game.js).

   hand(c, x, y, u, rot, a, dpr)
     A hand pointing up, its fingertip at (x, y), u across. It is drawn once into a sprite, so its
     shadow is one shape. The lake's lesson uses it, and so does the introduction card's loop (which
     is otherwise painted with the lake's own pictures: see heirFrame in js/game.js). */
const SnapArt = (() => {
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

  return { hand };
})();
