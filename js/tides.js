/* Tidesong — the daily tides.
   Each day you visit, a tide comes in with a gift: Moonpearls, and on some days bait or Moonlilies (see
   TIDES in js/data.js). Seven days in a row make a full round, each day's gift a little grander than the
   last, the fourth and seventh bringing Moonlilies; miss a day and the round starts again from the first.
   Pearls grow with the finest water you have reached (TIDE_SCALE), so the gift keeps pace with the game.

   A day is the angler's own calendar day. save.tides keeps the last day gathered (as YYYY-MM-DD), the day
   of the round it was, the run of days in a row, the best run, how many tides in all, and the day the
   tide's card was last offered. The card offers itself once a day, after the welcome or the news; the
   scrapbook's first page, Daily Tides, shows the round any time: what came in, what is coming, and when.
   game.js hands init() an api object. */
'use strict';

const Tides = (() => {
  let api = null;
  const $ = s => document.querySelector(s);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => keyOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return keyOf(d); };

  function st() {
    const s = api.save;
    if (!s.tides || typeof s.tides !== 'object') s.tides = { last: null, day: 0, run: 0, best: 0, total: 0, shown: null };
    return s.tides;
  }
  /* Where the round stands now: whether today's tide is gathered, which day of the round it is (1-7),
     the run so far, and whether a run was broken by a missed day. */
  function status() {
    const T = st(), now = today();
    if (T.last === now) return { claimed: true, day: T.day, run: T.run, next: (T.day % 7) + 1 };
    const cont = T.last === yesterday();
    return { claimed: false, day: cont ? (T.day % 7) + 1 : 1, run: cont ? T.run : 0, broke: !!T.last && !cont && T.run >= 2 };
  }
  const waiting = () => !!api && !status().claimed;
  // the finest water reached, which sets how many pearls a tide brings
  function water() {
    const lv = api.level();
    let best = LOCATIONS[0];
    for (const L of LOCATIONS) if (L.level <= lv) best = L;
    return best;
  }
  function gift(day) {
    const R = TIDES[day - 1], k = TIDE_SCALE[water().id] || 1;
    return { pearls: Math.round((R.p * k) / 10) * 10, bait: R.bait || null, baitN: R.bait ? BAITS[R.bait].pack : 0, lily: R.lily || 0 };
  }
  const msToMidnight = () => { const d = new Date(), m = new Date(d); m.setHours(24, 0, 0, 0); return m - d; };
  const leftText = () => { const m = Math.max(1, Math.ceil(msToMidnight() / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  function giftWords(G) {
    const out = [`${fmt(G.pearls)} Moonpearls`];
    if (G.bait) out.push(`${G.baitN} ${BAITS[G.bait].name}`);
    if (G.lily) out.push(G.lily === 1 ? 'a Moonlily' : `${G.lily} Moonlilies`);
    return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out[out.length - 1]}` : out[0];
  }

  /* Gather today's tide. */
  function claim() {
    const S = status();
    if (S.claimed) return null;
    const G = gift(S.day), T = st(), s = api.save;
    T.last = today(); T.day = S.day; T.run = S.run + 1; T.best = Math.max(T.best || 0, T.run); T.total = (T.total || 0) + 1;
    s.pearls += G.pearls;
    s.stats.tides = (s.stats.tides || 0) + G.pearls;
    if (G.bait) s.bait[G.bait] = (s.bait[G.bait] || 0) + G.baitN;
    if (G.lily) s.moonlilies = (s.moonlilies || 0) + G.lily;
    api.persist();
    api.note('tide', { day: S.day, run: T.run });
    api.refresh();
    return Object.assign({ day: S.day, run: T.run }, G);
  }

  /* ---------- the round, as seven shells ---------- */
  const PEARL = '<span class="pearl" aria-hidden="true"></span>';
  function strip(S, justDone) {
    let h = '<ol class="tide-strip" aria-label="This round of seven tides">';
    for (let d = 1; d <= 7; d++) {
      const G = gift(d), done = S.claimed ? d <= S.day : d < S.day, now = !S.claimed && d === S.day;
      const extra = G.lily ? `<span class="tt-extra lily" title="${G.lily === 1 ? 'A Moonlily' : `${G.lily} Moonlilies`}">${api.lilyIcon()}${G.lily > 1 ? `<b>×${G.lily}</b>` : ''}</span>`
        : G.bait ? `<span class="tt-extra" title="${G.baitN} ${BAITS[G.bait].name}"><i class="tt-bait" style="background:${BAITS[G.bait].color}"></i><b>×${G.baitN}</b></span>` : '';
      const label = `Day ${d}: ${giftWords(G)}${done ? ', gathered' : now ? ', today' : ''}`;
      h += `<li class="tt${done ? ' done' : ''}${now ? ' now' : ''}${d === 7 ? ' d7' : ''}${justDone === d ? ' fresh' : ''}" aria-label="${label}">
        <span class="tt-day">${d === 7 ? 'Day 7' : `Day ${d}`}</span>
        <span class="tt-shell">${PEARL}${extra}<i class="tt-check" aria-hidden="true"></i></span>
        <span class="tt-amt">${fmt(G.pearls)}</span></li>`;
    }
    return h + '</ol>';
  }
  function giftHTML(G) {
    let h = `<div class="tide-gift"><span class="tg-item">${PEARL}<b>${fmt(G.pearls)}</b><small>Moonpearls</small></span>`;
    if (G.bait) h += `<span class="tg-item"><i class="tt-bait big" style="background:${BAITS[G.bait].color}"></i><b>${G.baitN}</b><small>${BAITS[G.bait].name}</small></span>`;
    if (G.lily) h += `<span class="tg-item lily">${api.lilyIcon()}<b>${G.lily}</b><small>${G.lily === 1 ? 'Moonlily' : 'Moonlilies'}</small></span>`;
    return h + '</div>';
  }
  const ABOUT = 'A new tide comes in every day. Seven days in a row make a full round, each gift grander than the last, with Moonlilies on the fourth and seventh. Miss a day and the round begins again.';

  /* ---------- the card ---------- */
  let cardState = null, tick = 0;
  function cardHTML(res) {
    const S = status(), T = st(), first = !T.total && !res;
    let h = '<div class="tide-art" aria-hidden="true"><canvas id="tide-sky"></canvas></div><div class="tide-body">';
    if (res) {
      h += `<p class="tide-kicker">Day ${res.day} of 7${res.run > 1 ? ` · ${res.run} days running` : ''}</p>`;
      h += `<h2 class="tide-title" id="tide-title">${res.day === 7 ? 'A full round of tides!' : 'The tide is in'}</h2>`;
      h += strip(S, res.day);
      h += giftHTML(res);
      const nextDay = (res.day % 7) + 1, N = gift(nextDay);
      h += `<p class="tide-next">${res.day === 7 ? 'Tomorrow a new round begins' : `Tomorrow, day ${nextDay}`}: ${giftWords(N)}. <span class="tide-left">Next tide in <b data-tide-left>${leftText()}</b></span></p>`;
      h += '<div class="tide-acts"><button type="button" class="primary-btn" data-tide="close" data-autofocus>Lovely</button></div>';
    } else if (S.claimed) {
      h += `<p class="tide-kicker">Day ${S.day} of 7</p><h2 class="tide-title" id="tide-title">Today's tide is gathered</h2>${strip(S)}`;
      h += `<p class="tide-next">Next tide in <b data-tide-left>${leftText()}</b>: ${giftWords(gift(S.next))}.</p>`;
      h += '<div class="tide-acts"><button type="button" class="primary-btn" data-tide="close" data-autofocus>Close</button></div>';
    } else {
      h += `<p class="tide-kicker">${first ? '<span class="tide-new">New</span>' : ''}Day ${S.day} of 7${S.run ? ` · ${S.run + 1} days running` : ''}</p>`;
      h += `<h2 class="tide-title" id="tide-title">${first ? 'The daily tide' : S.day === 7 ? 'The full-moon tide' : 'The tide has come in'}</h2>`;
      h += `<p class="tide-sub">${first ? ABOUT : S.broke ? 'The tide went out while you were away, so a new round begins. Come back each day to keep it going.' : 'It brought you a gift. Come back tomorrow for a bigger one.'}</p>`;
      h += strip(S);
      h += giftHTML(gift(S.day));
      if (first) h += `<p class="tide-hint">${api.lilyIcon()}<span>Moonlilies let mated fish raise young in your aquarium.</span></p>`;
      h += '<div class="tide-acts"><button type="button" class="primary-btn tide-claim" data-tide="claim" data-autofocus>Gather the tide</button></div>';
    }
    return h + '</div>';
  }
  function open(from) {
    if (!api) return;
    cardState = { res: null, surge: 0 };
    $('#tide-card').innerHTML = cardHTML(null);
    api.openModal('#m-tide', from);
    api.play('open');
    st().shown = today();
    api.persist();
    startSky();
  }
  function onCard(e) {
    const b = e.target.closest('[data-tide]');
    if (!b) return;
    if (b.dataset.tide === 'close') { api.closeModal('#m-tide'); return; }
    if (b.dataset.tide === 'claim') {
      const res = claim();
      if (!res) return;
      celebrate(b, res);
      cardState.res = res; cardState.surge = performance.now();
      const card = $('#m-tide .card');
      UIFX.morph(card, () => { $('#tide-card').innerHTML = cardHTML(res); });
      requestAnimationFrame(() => { const c = $('#tide-card [data-autofocus]'); if (c) c.focus({ preventScroll: true }); });
    }
  }
  /* The tide coming in: a rising run of bells, a wave on the card, and pearls flying off to your purse. */
  function celebrate(from, res) {
    api.play('tide', res.day);
    api.buzz('heave');
    const w = api.walletEl();
    if (!w || UIFX.reduced() || !document.body.animate) { setTimeout(() => api.flashWallet(), 200); return; }
    const a = from.getBoundingClientRect(), b = w.getBoundingClientRect();
    const n = Math.min(14, 6 + res.day);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'pearl fly-pearl';
      document.body.appendChild(p);
      const x0 = a.left + a.width / 2 + (Math.random() - 0.5) * a.width * 0.6, y0 = a.top + a.height / 2;
      const x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, mx = (x0 + x1) / 2 + (Math.random() - 0.5) * 160, my = Math.min(y0, y1) - 60 - Math.random() * 80;
      p.animate([
        { transform: `translate(${x0}px, ${y0}px) scale(0.4)`, opacity: 0 },
        { transform: `translate(${mx}px, ${my}px) scale(1.25)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.6)`, opacity: 0.9 },
      ], { duration: 820 + i * 40, delay: i * 45, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'forwards' }).onfinish = () => p.remove();
    }
    setTimeout(() => api.flashWallet(), 820 + n * 45);
  }
  function onClosed() { stopSky(); cardState = null; api.refresh(); }

  /* The card's picture: moonlit water whose tide stands higher each day of the round, and surges in when
     it is gathered. */
  let raf = 0;
  function startSky() { stopSky(); const loop = t => { drawSky(t); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); }
  function stopSky() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function drawSky(now) {
    const c = $('#tide-sky');
    if (!c) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext('2d'), t = now / 1000, S = status();
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#141a3e'); sky.addColorStop(0.6, '#26336a'); sky.addColorStop(1, '#3a4b86');
    x.fillStyle = sky; x.fillRect(0, 0, w, h);
    // stars and the moon
    for (let i = 0; i < 26; i++) { const sx = ((i * 97) % 100) / 100 * w, sy = ((i * 53) % 60) / 100 * h, a = 0.3 + 0.5 * Math.max(0, Math.sin(t * 1.3 + i)); x.fillStyle = `rgba(255,255,255,${a * 0.7})`; x.fillRect(sx, sy, 1.4, 1.4); }
    const mx = w * 0.76, my = h * 0.3, mr = Math.min(w, h) * 0.12;
    const halo = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4);
    halo.addColorStop(0, 'rgba(255,246,220,0.35)'); halo.addColorStop(1, 'rgba(255,246,220,0)');
    x.fillStyle = halo; x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff6df'; x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.fill();
    // the tide: higher each day, surging in when gathered
    const day = cardState && cardState.res ? cardState.res.day : S.claimed ? S.day : Math.max(0, S.day - 1);
    let level = 0.82 - 0.05 * day;
    if (cardState && cardState.surge) { const k = Math.min(1, (now - cardState.surge) / 1400); level -= 0.22 * Math.sin(k * Math.PI) * (1 - k * 0.4); }
    const layers = [['#2b4f8f', 0.0, 0.9], ['#356aa8', 0.05, 0.7], ['#4a86c0', 0.1, 0.55]];
    for (const [col, off, amp] of layers) {
      const y0 = h * (level + off);
      x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
      for (let px = 0; px <= w; px += 6) x.lineTo(px, y0 + Math.sin(px * 0.035 + t * (1.2 + off * 6)) * 4 * amp + Math.sin(px * 0.011 - t * 0.7) * 3 * amp);
      x.lineTo(w, h); x.fill();
    }
    // the moon's path on the water
    for (let i = 0; i < 12; i++) { const yy = h * level + 6 + i * 6; if (yy > h) break; const ww = 30 - i * 1.6 + Math.sin(t * 2 + i) * 4; x.fillStyle = `rgba(255,246,220,${0.35 - i * 0.025})`; x.fillRect(mx - ww / 2, yy, ww, 2); }
  }

  /* ---------- the scrapbook's page ---------- */
  function pageHTML() {
    const S = status(), T = st();
    let h = '<div class="tide-page">';
    h += `<div class="tp-head"><div><b>${S.claimed ? `Day ${S.day} gathered` : `Day ${S.day} is waiting`}</b><small>${S.claimed ? `Next tide in <span data-tide-left>${leftText()}</span>` : 'Gather it any time today'}</small></div>`;
    h += S.claimed ? '' : '<button type="button" class="primary-btn tide-claim" data-tide-book="claim">Gather the tide</button>';
    h += '</div>';
    h += strip(S);
    h += `<dl class="tp-stats"><div><dt>Days running</dt><dd>${S.run}</dd></div><div><dt>Best run</dt><dd>${T.best || 0}</dd></div><div><dt>Tides gathered</dt><dd>${fmt(T.total || 0)}</dd></div></dl>`;
    h += `<p class="tp-about">${ABOUT} Pearls grow with the finest water you have reached: now ${esc(water().name)}.</p>`;
    return h + '</div>';
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function bookClaim(btn) {
    const res = claim();
    if (!res) return false;
    celebrate(btn, res);
    api.toast(`Day ${res.day}'s tide: ${giftWords(res)}.`, '#9fd8f0', 3800);
    return true;
  }

  /* ---------- offering the card ----------
     Once a day, when the tide is waiting and nothing else is in the way: after the welcome card or the
     news for a newcomer or a returning angler, else soon after the game opens, or on coming back to the
     game on a new day. */
  let offerT = 0;
  function offer(delay = 1400, tries = 12) {
    clearTimeout(offerT);
    offerT = setTimeout(() => {
      if (!api || !waiting() || st().shown === today()) return;
      if (api.busy()) { if (tries > 0) offer(4000, tries - 1); return; }
      open();
    }, delay);
  }

  function init(a) {
    api = a;
    st();
    $('#tide-card').addEventListener('click', onCard);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { api.refresh(); offer(1200); } });
    // the countdowns, while they are on screen
    setInterval(() => { document.querySelectorAll('[data-tide-left]').forEach(el => { el.textContent = leftText(); }); if (api) api.refresh(); }, 30000);
    api.refresh();
  }

  return { init, open, onClosed, offer, waiting, status, claim, gift, pageHTML, bookClaim, leftText, get state() { return st(); } };
})();
