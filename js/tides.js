/* Tidesong — the daily tides.
   Each day you fish, a tide comes in with a gift: Moonpearls, and on some days bait or Moonlilies (see
   TIDES in js/data.js). It comes in with the day's first catch, once that fish is sold, kept or let go,
   so the round is a fishing streak, not a visiting one. Seven days of fishing in a row make a full
   round, each day's gift a little grander than the last, the fourth and seventh bringing Moonlilies;
   a day without a catch and the round starts again from the first.
   Pearls grow with the finest water you have reached (TIDE_SCALE), so the gift keeps pace with the game.

   A day is the angler's own calendar day. save.tides keeps the last day gathered (as YYYY-MM-DD), the day
   of the round it was, the run of days in a row, the best run, how many tides in all, the day the tide
   last came in (in: the day's first catch answered) and the day the tide's card was last offered. The
   card opens as the day's first catch card closes; the scrapbook's first page, Daily Tides, shows the
   round any time: what came in, what is coming, and when.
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
    if (T.last === now) return { claimed: true, came: true, day: T.day, run: T.run, next: (T.day % 7) + 1 };
    const cont = T.last === yesterday();
    return { claimed: false, came: T.in === now, day: cont ? (T.day % 7) + 1 : 1, run: cont ? T.run : 0, broke: !!T.last && !cont && T.run >= 2 };
  }
  // today's tide is in (the day's first catch answered) and not yet gathered
  const waiting = () => !!api && (S => !S.claimed && S.came)(status());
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
    if (S.claimed || !S.came) return null;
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

  /* ---------- the Tide Almanac ----------
     The tides follow the moon, so the round is a moon waxing over seven nights: the first a thin crescent,
     the seventh full. The card is a page from a night-sky almanac: the moon above the sea (its phase the
     nights gathered so far, the tide standing higher each night), the seven moons along the arc of the
     sky with each night's gift, and the gift itself washed up on a moonlit shore. Gathering it sends a
     wave up the shore that carries the gifts off to your purse, draws the gold path on to tonight's
     moon, and waxes the moon in the sky. */
  const TAU = Math.PI * 2;
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const NIGHT = [
    'A new round begins under a thin new moon.',
    'The crescent grows, and the tide climbs with it.',
    'The waxing moon draws the tide higher.',
    'Half the moon is lit tonight.',
    'The moon is filling, and the tide runs strong.',
    'One night from the full moon. Don’t miss tomorrow’s tide.',
    'The moon is full: the grandest tide of the round.',
  ];
  const ABOUT = 'Each day, your first catch brings in a tide once you sell or keep it. Fish seven days in a row for a full round, each gift grander than the last, with Moonlilies on the fourth and seventh. Miss a day and the round begins again.';
  // the lit part of a moon of radius r at (cx, cy), lit fraction k waxing from the right
  function litPath(cx, cy, r, k) {
    if (k <= 0.001) return '';
    if (k >= 0.999) return `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx} ${cy + r}A${r} ${r} 0 1 1 ${cx} ${cy - r}Z`;
    const rx = (r * Math.abs(1 - 2 * k)).toFixed(2);
    return `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${k < 0.5 ? 0 : 1} ${cx} ${cy - r}Z`;
  }
  const moonSVG = (k, cls = '') => `<svg class="ta-mini ${cls}" viewBox="-12 -12 24 24" aria-hidden="true"><circle class="mm-dark" r="10"/><path class="mm-lit" d="${litPath(0, 0, 10, k)}"/><circle class="mm-rim" r="10"/></svg>`;
  // the arc of the sky the seven moons stand on: a parabola from (30, 78) to (390, 78), 28 high
  const ARC = (() => {
    const P = t => [30 + 360 * t, 78 - 112 * t * (1 - t)], N = 600, cum = [0];
    let L = 0, prev = P(0);
    for (let i = 1; i <= N; i++) { const q = P(i / N); L += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; cum.push(L); }
    return { P, len: t => cum[Math.round(Math.max(0, Math.min(1, t)) * N)] / L };
  })();
  const LILY_GLYPH = '<path d="M0 3.2C-3.2 2.2-4.3-1-3.8-4.4c1.7.6 3 1.9 3.8 3.6.8-1.7 2.1-3 3.8-3.6.5 3.4-.6 6.6-3.8 7.6z"/><path class="lg-in" d="M0 1.6c-1.3-1.4-1.6-3.6 0-6.2 1.6 2.6 1.3 4.8 0 6.2z"/>';
  function arcSVG(S, o = {}) {
    // nights gathered so far (before tonight's is gathered, tonight's moon is the one waiting)
    const done = S.claimed ? S.day : S.day - 1, ti = Math.max(0, done - 1) / 6;
    let h = `<svg class="ta-arc${o.paper ? ' paper' : ''}" viewBox="0 0 420 112" role="img" aria-label="${esc(`This round of seven tides: ${done} gathered${S.claimed ? '' : `, day ${S.day} waiting`}`)}">`;
    h += '<path class="am-path" d="M30 78Q210 22 390 78"/>';
    h += `<path class="am-prog" d="M30 78Q210 22 390 78" pathLength="1" stroke-dasharray="1 1" style="stroke-dashoffset:${done ? (1 - ARC.len(ti)).toFixed(4) : 1}"/>`;
    for (let i = 0; i < 7; i++) {
      const d = i + 1, G = gift(d), [x, y] = ARC.P(i / 6), r = d === 7 ? 15 : 12;
      const state = d <= done ? 'done' : !S.claimed && d === S.day ? 'now' : 'ahead';
      h += `<g class="am ${state}${d === 7 ? ' d7' : ''}" data-d="${d}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">`;
      if (d === 7) h += `<path class="am-rays" d="${Array.from({ length: 8 }, (_, j) => { const a = (j / 8) * TAU; return `M${(Math.cos(a) * (r + 4)).toFixed(1)} ${(Math.sin(a) * (r + 4)).toFixed(1)}L${(Math.cos(a) * (r + 8)).toFixed(1)} ${(Math.sin(a) * (r + 8)).toFixed(1)}`; }).join('')}"/>`;
      h += `<circle class="am-halo" r="${r + 5}"/><circle class="am-dark" r="${r}"/><path class="am-lit" d="${litPath(0, 0, r, d / 7)}"/><circle class="am-rim" r="${r}"/>`;
      h += `<text class="am-num" y="${-r - 7}">${ROMAN[i]}</text><text class="am-amt" y="${r + 16}">${fmt(G.pearls)}</text>`;
      if (G.lily) h += `<g class="am-x lily" transform="translate(${r * 0.72} ${-r * 0.72})"><circle r="6.5"/><g transform="scale(1.05)">${LILY_GLYPH}</g>${G.lily > 1 ? `<text x="9" y="3.5">×${G.lily}</text>` : ''}</g>`;
      else if (G.bait) h += `<g class="am-x" transform="translate(${r * 0.72} ${-r * 0.72})"><circle r="6.5"/><circle class="am-bait" r="3.4" style="fill:${BAITS[G.bait].color}"/></g>`;
      h += '</g>';
    }
    if (!o.paper) { const [cx, cy] = ARC.P(ti); h += `<circle class="am-comet" r="3.2" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}"${done ? '' : ' opacity="0"'}/>`; }
    return h + '</svg>';
  }
  // the gifts, washed up on the shore: each painted as the game paints it (see drawGifts)
  function giftsHTML(G) {
    let h = `<div class="ta-gifts"><span class="gi" data-gi="pearls"><canvas class="gi-cv" data-art="pearls" aria-hidden="true"></canvas><b>${fmt(G.pearls)}</b><small>Moonpearls</small></span>`;
    if (G.bait) h += `<span class="gi" data-gi="bait"><canvas class="gi-cv" data-art="bait" data-id="${G.bait}" aria-hidden="true"></canvas><b>${G.baitN}</b><small>${esc(BAITS[G.bait].name)}</small></span>`;
    if (G.lily) h += `<span class="gi lily" data-gi="lily"><canvas class="gi-cv" data-art="lily" aria-hidden="true"></canvas><b>${G.lily}</b><small>${G.lily === 1 ? 'Moonlily' : 'Moonlilies'}</small></span>`;
    return h + '</div>';
  }
  const CLOCK = '<svg class="ta-clock-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  function tomorrowHTML(day) {
    const next = (day % 7) + 1;
    return `<div class="ta-tmrw">${moonSVG(next / 7)}<div class="tm-text"><small>${day === 7 ? 'Tomorrow a new round begins' : `Tomorrow’s tide · Day ${next}`}</small><b>${esc(giftWords(gift(next)))}</b></div><span class="ta-clock">${CLOCK}<b data-tide-left>${leftText()}</b></span></div>`;
  }
  const CORNER = '<svg class="ta-corner" viewBox="0 0 44 44" aria-hidden="true"><path d="M3 30C3 15 15 3 30 3"/><path d="M8 30C8 18 18 8 30 8" opacity=".55"/><path d="M30 3h8M3 30v8" opacity=".7"/><path class="cs" d="M12.5 7.5l1.1 2.8 2.9 1.1-2.9 1.1-1.1 2.8-1.1-2.8-2.9-1.1 2.9-1.1z"/></svg>';
  function headText(S, res) {
    const T = st(), first = !T.total && !res, day = res ? res.day : S.day;
    const title = res ? (day === 7 ? 'A Full Round of Tides!' : 'Gathered by Moonlight')
      : S.claimed ? 'Today’s Tide Is In' : first ? 'The Daily Tide' : S.broke ? 'The Tide Went Out' : day === 7 ? 'The Full Moon Tide' : 'The Tide Has Come In';
    const run = res ? res.run : S.claimed ? S.run : S.run + 1;
    const ribbon = `Day ${day} of 7${run > 1 ? ` · ${run} days running` : ''}`;
    const sub = res ? NIGHT[day - 1] : first ? ABOUT : S.broke ? 'A day went by without a catch, so a new round begins tonight. Catch a fish each day to keep the moon waxing.' : NIGHT[day - 1];
    return { title, ribbon, sub, first };
  }
  function cardHTML() {
    const S = status(), H = headText(S, null);
    const k0 = S.claimed ? S.day / 7 : (S.day - 1) / 7;
    cardState.k = cardState.kFrom = cardState.kTo = k0;
    let h = `<div class="ta-sky" aria-hidden="true"><canvas id="tide-sky"></canvas></div>`;
    h += `<div class="ta-frame" aria-hidden="true">${CORNER}${CORNER}${CORNER}${CORNER}</div>`;
    h += '<div class="ta-body">';
    h += `<p class="ta-kicker">${H.first ? '<span class="tide-new">New</span>' : '<i></i>'}<span>Tide Almanac</span><i></i></p>`;
    h += `<h2 class="ta-title" id="tide-title"><span>${H.title}</span></h2>`;
    h += `<p class="ta-ribbon"><span>${H.ribbon}</span></p>`;
    h += `<p class="ta-sub">${H.sub}</p>`;
    h += arcSVG(S);
    h += `<div class="ta-shore${S.claimed ? ' after' : ''}"><canvas class="ta-sand" aria-hidden="true"></canvas>${S.claimed ? tomorrowHTML(S.day) : giftsHTML(gift(S.day))}<canvas class="ta-wave" aria-hidden="true"></canvas></div>`;
    if (H.first) h += `<p class="ta-hint">${api.lilyIcon()}<span>Moonlilies let mated fish raise young in your aquarium.</span></p>`;
    h += `<div class="ta-acts">${S.claimed ? '<button type="button" class="primary-btn" data-tide="close" data-autofocus>Close</button>'
      : '<button type="button" class="ta-claim" data-tide="claim" data-autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 14c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.6-2.4 4.6 0"/><path d="M2.5 18.5c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.6-2.4 4.6 0"/><path d="M15 3.5a4.6 4.6 0 1 0 4.2 6.6A3.7 3.7 0 0 1 15 3.5z"/></svg><span>Gather the tide</span></button>'}</div>`;
    if (!S.claimed) h += '<p class="ta-later">Not now? It waits for you in the Scrapbook until midnight.</p>';
    return h + '</div>';
  }

  /* ---------- the card ---------- */
  let cardState = null;
  function open(from) {
    if (!api) return;
    cardState = { res: null, surge: 0, prog: null, wax: null, flash: 0, star: 0, wave: null, lace: [], spray: [], bubbles: [], wet: 0 };
    const root = $('#tide-card');
    root.innerHTML = cardHTML();
    root.className = `ta${status().day === 7 && !status().claimed ? ' full' : ''}`;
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
    if (b.dataset.tide === 'claim' && !b.disabled) {
      const res = claim();
      if (res) gather(b, res);
    }
  }
  /* The tide coming in: the wave, the gifts carried off, the path drawn on to tonight's moon, the moon
     waxing, and the page turning to tomorrow's tide. */
  function gather(btn, res) {
    const root = $('#tide-card'), R = UIFX.reduced(), now = performance.now(), at = ms => (R ? 0 : ms);
    cardState.res = res;
    btn.disabled = true;
    btn.classList.add('going');
    btn.querySelector('span').textContent = 'The tide comes in…';
    api.play('tide', res.day);
    api.buzz('heave');
    const shore = root.querySelector('.ta-shore');
    // the wave: it surges in from the sea over the gifts, holds, and draws back (see drawWave)
    if (!R) { cardState.surge = now; cardState.wave = { at: now }; }
    // the gifts are lifted as the water reaches them, and go with it: pearls to your purse, the rest away
    setTimeout(() => shore.querySelectorAll('.gi').forEach((g, i) => { g.style.setProperty('--gd', `${i * 70}ms`); g.classList.add('float'); }), at(WAVE.surge * 0.45));
    setTimeout(() => {
      shore.querySelectorAll('.gi').forEach((g, i) => { g.style.setProperty('--gd', `${i * 90}ms`); g.classList.add('lift'); });
      const p = shore.querySelector('[data-gi="pearls"] .gi-cv');
      flyPearls(p || btn, res);
    }, at(WAVE.surge + WAVE.hold * 0.6));
    // the path drawn on to tonight's moon, which lights, and the moon in the sky waxes
    const from = Math.max(0, res.day - 2) / 6, to = (res.day - 1) / 6;
    cardState.prog = { from, to, at: now + at(1050), dur: R ? 1 : 750, fresh: res.day };
    cardState.wax = { from: (res.day - 1) / 7, to: res.day / 7, at: now + at(1400), dur: R ? 1 : 950 };
    // the page turns to tomorrow
    setTimeout(() => {
      const H = headText(status(), res);
      swapText(root.querySelector('.ta-title span'), H.title);
      swapText(root.querySelector('.ta-ribbon span'), H.ribbon);
      swapText(root.querySelector('.ta-sub'), H.sub);
      // (the card glides to its new height as the shore turns to tomorrow's tide)
      UIFX.morph($('#m-tide .card'), () => {
        const old = shore.querySelector('.ta-gifts');
        shore.classList.add('after');
        shore.insertAdjacentHTML('beforeend', tomorrowHTML(res.day));
        if (old) old.remove();
        const hint = root.querySelector('.ta-hint');
        if (hint) hint.remove();
        const nw = root.querySelector('.ta-kicker .tide-new');
        if (nw) nw.outerHTML = '<i></i>';
        root.classList.toggle('full', res.day === 7);
        const acts = root.querySelector('.ta-acts');
        acts.innerHTML = '<button type="button" class="primary-btn ta-done" data-tide="close" data-autofocus>Lovely</button>';
        const later = root.querySelector('.ta-later');
        if (later) later.remove();
      });
      const done = root.querySelector('.ta-done');
      if (done) done.focus({ preventScroll: true });
    }, at(2100));
  }
  function swapText(el, text) {
    if (!el || el.textContent === text) return;
    if (UIFX.reduced() || !el.animate) { el.textContent = text; return; }
    el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(3px)' }], { duration: 220, easing: 'ease-in' }).onfinish = () => {
      el.textContent = text;
      el.animate([{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
    };
  }
  /* Pearls flying from where they lay to your purse. */
  function flyPearls(from, res) {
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
  function onClosed() {
    const gathered = cardState && cardState.res;
    stopSky(); cardState = null; api.refresh();
    // closed without gathering: the tide still waits, and the scrapbook's button says where
    if (!gathered && waiting()) {
      st().later = today(); api.persist();
      setTimeout(() => api.remind('Today’s tide is waiting', 'Gather it from the Scrapbook any time before midnight'), 420);
    }
  }

  /* ---------- the shore ----------
     A moonlit beach under the arc of moons: fine sand, darker and glossy where the sea has wet it, and
     the sea's edge lapping at the top with a lace of foam, the wet sand glinting as it drains. When the
     tide is gathered, a wave runs up out of the sea over the gifts (drawWave): its body clear and blue
     with light moving in it, a churning crest of foam that throws up spray, bubbles; it holds a moment,
     lifting the gifts, then draws back, leaving a lace of foam and a sheen of wet sand that fade. */
  const WAVE = { surge: 720, hold: 420, back: 1050 };
  const grain = { w: 0, h: 0, cv: null };
  function sizeCv(c) {
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return null;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { x, w, h, dpr };
  }
  // where the sea's edge lies across the shore, at rest
  const lapAt = (px, t) => 20 + 4.5 * Math.sin(t * 0.8) + 1.8 * Math.sin(t * 1.7 + 1) + 2.6 * Math.sin(px * 0.031 + t * 1.1) + 1.6 * Math.sin(px * 0.077 - t * 0.6);
  const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  function drawShore(now) {
    const c = document.querySelector('#tide-card .ta-sand');
    const S = c && sizeCv(c);
    if (!S) return;
    const { x, w, h, dpr } = S, t = now / 1000, C = cardState;
    x.clearRect(0, 0, w, h);
    // the sand, wet and dark by the sea, drier and paler toward you, fading into the card
    const sand = x.createLinearGradient(0, 0, 0, h);
    sand.addColorStop(0, 'rgba(40,46,92,0)'); sand.addColorStop(0.16, 'rgba(40,46,92,0.95)'); sand.addColorStop(0.36, 'rgba(66,64,108,0.95)'); sand.addColorStop(0.72, 'rgba(84,76,112,0.7)'); sand.addColorStop(1, 'rgba(84,76,112,0)');
    x.fillStyle = sand; x.fillRect(0, 0, w, h);
    // its grain (painted once for the size)
    if (grain.w !== w || grain.h !== h || !grain.cv) {
      grain.w = w; grain.h = h; grain.cv = document.createElement('canvas');
      grain.cv.width = Math.round(w * dpr); grain.cv.height = Math.round(h * dpr);
      const g = grain.cv.getContext('2d'); g.scale(dpr, dpr);
      for (let i = 0; i < w * h / 22; i++) {
        const gx = hash(i, 1) * w, gy = hash(i, 2) * h, lt = hash(i, 3) > 0.5;
        g.fillStyle = lt ? `rgba(220,215,255,${0.05 + 0.07 * hash(i, 4)})` : `rgba(10,10,30,${0.08 + 0.1 * hash(i, 4)})`;
        g.fillRect(gx, gy, 0.9, 0.9);
      }
      // a few pebbles and a tiny shell half in the sand
      for (let i = 0; i < 7; i++) {
        const px = (0.08 + 0.84 * hash(i, 9)) * w, py = h * (0.42 + 0.4 * hash(i, 8)), r = 1.4 + 1.6 * hash(i, 7);
        g.fillStyle = `rgba(${150 + 40 * hash(i, 6)},${140 + 30 * hash(i, 5)},${170 + 30 * hash(i, 4)},0.35)`;
        g.beginPath(); g.ellipse(px, py, r * 1.3, r * 0.8, hash(i, 3), 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(px - r * 0.4, py - r * 0.3, r * 0.35, 0, TAU); g.fill();
      }
    }
    x.drawImage(grain.cv, 0, 0, w, h);
    // the sheen of wet sand where the last lap reached, and after a wave, over the whole shore
    const reach = 26 + 4 * Math.sin(t * 0.8 - 0.6);
    let gl = x.createLinearGradient(0, 0, 0, reach + 8);
    gl.addColorStop(0, 'rgba(150,170,230,0.22)'); gl.addColorStop(1, 'rgba(150,170,230,0)');
    x.fillStyle = gl; x.fillRect(0, 0, w, reach + 8);
    if (C && C.wet) {
      const q = (now - C.wet) / 2600;
      if (q < 1) {
        gl = x.createLinearGradient(0, 0, 0, h);
        gl.addColorStop(0, `rgba(160,180,240,${0.3 * (1 - q)})`); gl.addColorStop(1, 'rgba(160,180,240,0)');
        x.fillStyle = gl; x.fillRect(0, 0, w, h);
        // the moon's light caught in the wet sand
        x.save(); x.globalCompositeOperation = 'lighter';
        const mg = x.createRadialGradient(w / 2, h * 0.35, 0, w / 2, h * 0.35, w * 0.4);
        mg.addColorStop(0, `rgba(255,240,210,${0.16 * (1 - q)})`); mg.addColorStop(1, 'rgba(255,240,210,0)');
        x.fillStyle = mg; x.fillRect(0, 0, w, h);
        x.restore();
      }
    }
    // the lace of foam a wave leaves, bubbles popping as it drains away
    if (C && C.lace.length) {
      for (let i = C.lace.length - 1; i >= 0; i--) {
        const L = C.lace[i], q = (now - L.at) / L.life;
        if (q >= 1) { C.lace.splice(i, 1); continue; }
        x.fillStyle = `rgba(235,242,255,${L.a * (1 - q) * (1 - q)})`;
        x.beginPath(); x.arc(L.x + L.dx * q, L.y + L.dy * q, L.r * (1 - 0.5 * q), 0, TAU); x.fill();
      }
    }
    // glints in the wet sand by the sea
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const gx = hash(i, 11) * w, gy = lapAt(gx, t) + 4 + hash(i, 12) * 14, tw = Math.pow(Math.max(0, Math.sin(t * (1.3 + hash(i, 13)) + i * 2.1)), 6);
      if (tw < 0.05) continue;
      x.fillStyle = `rgba(255,245,220,${0.85 * tw})`;
      x.fillRect(gx - 2.5 * tw, gy, 5 * tw, 0.8); x.fillRect(gx - 0.4, gy - 2 * tw, 0.8, 4 * tw);
    }
    x.restore();
    // the sea's edge, lapping
    if (!(C && C.wave && !C.wave.done)) seaEdge(x, w, t, px => lapAt(px, t), 1);
  }
  // the sea, down to the edge y(px), with its foam (k: how much foam)
  function seaEdge(x, w, t, ey, k) {
    // (the sea comes out of the dark above, so the shore has no edge of its own)
    const sea = x.createLinearGradient(0, 0, 0, 34);
    sea.addColorStop(0, 'rgba(28,48,104,0)'); sea.addColorStop(0.38, 'rgba(28,50,108,0.92)'); sea.addColorStop(1, 'rgba(74,124,194,0.62)');
    x.fillStyle = sea;
    x.beginPath(); x.moveTo(0, -2); x.lineTo(w, -2);
    for (let px = w; px >= 0; px -= 4) x.lineTo(px, ey(px));
    x.closePath(); x.fill();
    // moonlight on the water
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const gx = (w / 2) + Math.sin(t * 0.7 + i * 1.7) * w * 0.16, gy = 3 + i * 1.6, gw = 14 + 10 * Math.sin(t * 1.9 + i);
      if (gy < ey(gx) - 2) { x.fillStyle = `rgba(255,236,200,${0.22 - i * 0.025})`; x.fillRect(gx - gw / 2, gy, gw, 1); }
    }
    x.restore();
    // the foam along the edge: a soft band, a bright line, and bubbles of foam
    x.save();
    x.strokeStyle = `rgba(230,240,255,${0.28 * k})`; x.lineWidth = 5; x.lineJoin = 'round';
    x.beginPath(); for (let px = 0; px <= w; px += 4) x.lineTo(px, ey(px) - 1.5); x.stroke();
    x.strokeStyle = `rgba(250,252,255,${0.85 * k})`; x.lineWidth = 1.2;
    x.shadowColor = 'rgba(220,235,255,0.9)'; x.shadowBlur = 4;
    x.beginPath(); for (let px = 0; px <= w; px += 4) x.lineTo(px, ey(px)); x.stroke();
    x.shadowBlur = 0;
    for (let px = 2; px < w; px += 3.5) {
      const n = hash(Math.floor(px), Math.floor(t * 3)), r = 0.6 + 1.6 * n * k;
      x.fillStyle = `rgba(245,250,255,${(0.25 + 0.5 * n) * k})`;
      x.beginPath(); x.arc(px, ey(px) - 1 - n * 3 * k, r, 0, TAU); x.fill();
    }
    x.restore();
  }
  const easeOut3 = q => 1 - Math.pow(1 - q, 3), easeIO = q => (q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2);
  function drawWave(now) {
    const c = document.querySelector('#tide-card .ta-wave');
    const S = c && sizeCv(c);
    if (!S) return;
    const { x, w, h } = S, t = now / 1000, C = cardState, W = C && C.wave;
    x.clearRect(0, 0, w, h);
    if (!W || W.done) return;
    // (it runs up to just below the gifts, so its crest is seen at its furthest)
    const e = now - W.at, rest = px => lapAt(px, t), full = h * 0.86;
    let reach, phase;
    if (e < WAVE.surge) { reach = easeOut3(e / WAVE.surge); phase = 'surge'; }
    else if (e < WAVE.surge + WAVE.hold) { reach = 1 + 0.04 * Math.sin(((e - WAVE.surge) / WAVE.hold) * Math.PI); phase = 'hold'; }
    else if (e < WAVE.surge + WAVE.hold + WAVE.back) { reach = 1 - easeIO((e - WAVE.surge - WAVE.hold) / WAVE.back); phase = 'back'; }
    else { W.done = true; C.wet = now; return; }
    // the leading edge: a broken, rolling line
    const edge = px => rest(px) + (full - rest(px)) * reach + Math.sin(px * 0.045 + t * 5) * 4 * Math.min(1, reach * 3) + Math.sin(px * 0.12 - t * 7) * 1.6;
    // the body of the water: clear and blue, deeper toward the sea, light moving in it
    const body = x.createLinearGradient(0, 0, 0, Math.max(20, full * reach));
    body.addColorStop(0, 'rgba(28,54,118,0.15)'); body.addColorStop(0.14, 'rgba(30,60,126,0.7)'); body.addColorStop(0.62, 'rgba(58,112,184,0.5)'); body.addColorStop(1, 'rgba(150,205,245,0.38)');
    x.fillStyle = body;
    x.beginPath(); x.moveTo(0, -2); x.lineTo(w, -2);
    for (let px = w; px >= 0; px -= 4) x.lineTo(px, edge(px));
    x.closePath(); x.fill();
    x.save(); x.clip();
    x.globalCompositeOperation = 'lighter';
    // light moving in it: a net of caustics drifting with the water
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = `rgba(180,225,255,${0.14 + 0.08 * Math.sin(t * 3 + i)})`; x.lineWidth = 1 + (i % 2) * 0.6;
      x.beginPath();
      for (let px = 0; px <= w; px += 7) x.lineTo(px, 10 + i * (full / 9) * reach + Math.sin(px * 0.05 + t * 2.4 + i * 1.3) * 5 + Math.sin(px * 0.13 - t * 3.1 + i) * 2);
      x.stroke();
    }
    // and the thin wash of foam riding just behind its crest
    x.strokeStyle = 'rgba(235,245,255,0.3)'; x.lineWidth = 1.2;
    x.beginPath(); for (let px = 0; px <= w; px += 5) x.lineTo(px, edge(px) - 11 - Math.sin(px * 0.07 + t * 4) * 3); x.stroke();
    // bubbles tumbling in it
    if (phase !== 'back' && Math.random() < 0.9) C.bubbles.push({ x: Math.random() * w, y: edge(Math.random() * w) - Math.random() * 14, r: 0.8 + Math.random() * 2, vy: -10 - Math.random() * 20, at: now, life: 600 + Math.random() * 500 });
    for (let i = C.bubbles.length - 1; i >= 0; i--) {
      const B = C.bubbles[i], q = (now - B.at) / B.life;
      if (q >= 1) { C.bubbles.splice(i, 1); continue; }
      x.strokeStyle = `rgba(230,245,255,${0.55 * (1 - q)})`; x.lineWidth = 0.8;
      x.beginPath(); x.arc(B.x + Math.sin(q * 6 + i) * 2, B.y + B.vy * q, B.r, 0, TAU); x.stroke();
    }
    x.restore();
    // its crest of foam, churning, thickest as it runs in
    const thick = phase === 'surge' ? 1 : phase === 'hold' ? 0.8 : 0.55;
    x.save();
    x.strokeStyle = `rgba(235,244,255,${0.35 * thick})`; x.lineWidth = 9 * thick; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); for (let px = 0; px <= w; px += 4) x.lineTo(px, edge(px) - 3); x.stroke();
    x.strokeStyle = 'rgba(252,254,255,0.95)'; x.lineWidth = 1.6; x.shadowColor = 'rgba(220,240,255,1)'; x.shadowBlur = 6;
    x.beginPath(); for (let px = 0; px <= w; px += 4) x.lineTo(px, edge(px)); x.stroke();
    x.shadowBlur = 0;
    for (let px = 1; px < w; px += 2.6) {
      const n = hash(Math.floor(px * 3), Math.floor(now / 70)), r = (0.8 + 2.6 * n) * thick;
      x.fillStyle = `rgba(248,252,255,${0.35 + 0.55 * n})`;
      x.beginPath(); x.arc(px, edge(px) - 2 - n * 7 * thick, r, 0, TAU); x.fill();
    }
    x.restore();
    // spray thrown up from the crest as it runs in
    if (phase === 'surge') for (let i = 0; i < 5; i++) { const sx = Math.random() * w; C.spray.push({ x: sx, y: edge(sx) - 2, vx: (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 90, at: now, life: 380 + Math.random() * 300, r: 0.7 + Math.random() * 1.4 }); }
    for (let i = C.spray.length - 1; i >= 0; i--) {
      const P = C.spray[i], q = (now - P.at) / P.life, ts = (now - P.at) / 1000;
      if (q >= 1) { C.spray.splice(i, 1); continue; }
      x.fillStyle = `rgba(245,250,255,${0.85 * (1 - q)})`;
      x.beginPath(); x.arc(P.x + P.vx * ts, P.y + P.vy * ts - 240 * ts * ts, P.r, 0, TAU); x.fill();
    }
    // as it draws back it leaves a lace of foam on the sand
    if (phase === 'back' && Math.random() < 0.6) for (let i = 0; i < 3; i++) {
      const lx = Math.random() * w;
      C.lace.push({ x: lx, y: edge(lx) + 1 + Math.random() * 3, dx: (Math.random() - 0.5) * 5, dy: -3 - Math.random() * 5, r: 0.7 + Math.random() * 1.6, a: 0.35 + Math.random() * 0.3, at: now, life: 900 + Math.random() * 900 });
    }
  }
  /* The gifts, painted as the game paints them: Moonpearls heaped and glinting (as in your purse), the
     market's own bait, and the aquarium's Moonlily, opening and closing. */
  function drawGifts(now) {
    const t = now / 1000;
    document.querySelectorAll('#tide-card .gi-cv').forEach(c => {
      const art = c.dataset.art;
      if (art === 'lily') { if (typeof Tank !== 'undefined' && Tank.lilyGift) Tank.lilyGift(c, t); return; }
      const S = sizeCv(c);
      if (!S) return;
      const { x, w, h, dpr } = S;
      x.clearRect(0, 0, w, h);
      if (art === 'bait') Gear.paintBait(x, c.dataset.id, w / 2, h * 0.52, Math.min(w, h) * 0.95, t);
      else pearlHeap(x, w, h, t);
      void dpr;
    });
  }
  // a little heap of Moonpearls on the sand, the light wandering over them
  const HEAP = [[0, -2.7, 0.92], [-0.96, -1.42, 0.97], [0.96, -1.42, 0.97], [-1.9, 0, 1], [0, 0.05, 1.06], [1.9, 0, 1]];
  function pearlHeap(x, w, h, t) {
    // (sized so the top pearl and the shadow beneath both fit the canvas)
    const r = Math.min(w / 6.4, h / 5.6), cx = w / 2, base = h - r * 1.75;
    // its shadow in the sand (its glow is the canvas's own, in CSS, so it follows the pearls' shape)
    const sh = x.createRadialGradient(cx, base + r * 0.9, 0, cx, base + r * 0.9, r * 3.4);
    sh.addColorStop(0, 'rgba(8,8,24,0.55)'); sh.addColorStop(1, 'rgba(8,8,24,0)');
    x.fillStyle = sh; x.beginPath(); x.ellipse(cx, base + r * 0.9, r * 3.4, r * 0.8, 0, 0, TAU); x.fill();
    HEAP.forEach(([dx, dy, k], i) => {
      const pr = r * k, px = cx + dx * r, py = base + dy * r;
      const g = x.createRadialGradient(px - pr * 0.34, py - pr * 0.38, pr * 0.05, px, py, pr);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.16, '#ffffff'); g.addColorStop(0.3, '#f7ecff'); g.addColorStop(0.62, '#d4ddff'); g.addColorStop(1, '#8f9fc9');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, pr, 0, TAU); x.fill();
      // the shade beneath, and a breath of colour at the rim, as nacre has
      const rim = x.createRadialGradient(px + pr * 0.35, py + pr * 0.45, pr * 0.2, px, py, pr);
      rim.addColorStop(0, 'rgba(70,80,130,0.35)'); rim.addColorStop(0.6, 'rgba(70,80,130,0)'); rim.addColorStop(1, 'rgba(70,80,130,0)');
      x.fillStyle = rim; x.beginPath(); x.arc(px, py, pr, 0, TAU); x.fill();
      x.save(); x.globalCompositeOperation = 'lighter';
      x.strokeStyle = `hsla(${(i * 50 + t * 40) % 360},80%,80%,0.16)`; x.lineWidth = pr * 0.16;
      x.beginPath(); x.arc(px, py, pr * 0.86, 0.3, 1.9); x.stroke();
      x.restore();
      // a glint that wanders from pearl to pearl
      const gi = Math.floor(t / 0.9) % HEAP.length, gq = (t % 0.9) / 0.9;
      if (gi === i && gq < 0.6) {
        const tw = Math.sin((gq / 0.6) * Math.PI), sx = px - pr * 0.34, sy = py - pr * 0.4, L = pr * (0.6 + 1.1 * tw);
        x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,255,255,${0.9 * tw})`;
        x.beginPath(); x.moveTo(sx - L, sy); x.lineTo(sx, sy - pr * 0.12); x.lineTo(sx + L, sy); x.lineTo(sx, sy + pr * 0.12); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(sx, sy - L); x.lineTo(sx + pr * 0.12, sy); x.lineTo(sx, sy + L); x.lineTo(sx - pr * 0.12, sy); x.closePath(); x.fill();
        x.restore();
      }
    });
  }

  /* ---------- the sky ----------
     Night over the sea: stars that twinkle and now and then fall, the moon in its phase (earthshine on
     its dark part, craters on its lit part, a halo that brightens as it waxes), a lighthouse on a far
     rock sweeping its beam, the moon's path glittering on the water, and the tide at the foot of the
     picture, higher for each night gathered, surging in when the tide is gathered. The same loop moves
     the gold path and its comet along the arc of moons. */
  let raf = 0;
  function startSky() { stopSky(); const loop = t => { drawSky(t); stepArc(t); drawShore(t); drawWave(t); drawGifts(t); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); }
  function stopSky() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const ease = q => (q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q));
  function stepArc(now) {
    const P = cardState && cardState.prog;
    if (!P) return;
    const q = ease((now - P.at) / P.dur), t = P.from + (P.to - P.from) * q, svg = document.querySelector('#tide-card .ta-arc');
    if (!svg) return;
    svg.querySelector('.am-prog').style.strokeDashoffset = (1 - ARC.len(t)).toFixed(4);
    const c = svg.querySelector('.am-comet'), [x, y] = ARC.P(t);
    if (c && now >= P.at) { c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('opacity', '1'); }
    if (q >= 1 && !P.lit) {
      P.lit = true;
      const g = svg.querySelector(`.am[data-d="${P.fresh}"]`);
      if (g) { g.classList.remove('now'); g.classList.add('done', 'fresh'); }
      cardState.flash = now;
    }
  }
  function drawSky(now) {
    const c = $('#tide-sky');
    if (!c || !cardState) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext('2d'), t = now / 1000, C = cardState;
    // the moon's phase, waxing when the tide is gathered
    if (C.wax) { const q = ease((now - C.wax.at) / C.wax.dur); C.k = C.wax.from + (C.wax.to - C.wax.from) * q; }
    const k = C.k, waxing = C.wax && now >= C.wax.at ? Math.max(0, 1 - (now - C.wax.at) / 1600) : 0;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hz = h * 0.7;
    const sky = x.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#0a1030'); sky.addColorStop(0.55, '#18245a'); sky.addColorStop(1, '#3b3f7e');
    x.fillStyle = sky; x.fillRect(0, 0, w, hz);
    // a glow of dusk along the horizon
    const dusk = x.createLinearGradient(0, hz - 40, 0, hz);
    dusk.addColorStop(0, 'rgba(190,140,200,0)'); dusk.addColorStop(1, 'rgba(210,150,190,0.35)');
    x.fillStyle = dusk; x.fillRect(0, hz - 40, w, 40);
    // stars
    for (let i = 0; i < 46; i++) {
      const sx = ((i * 97.13) % 100) / 100 * w, sy = ((i * 53.7) % 100) / 100 * hz * 0.92, tw = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * (0.8 + (i % 5) * 0.3) + i * 1.7)), 2);
      const big = i % 9 === 0;
      x.fillStyle = `rgba(255,${big ? 240 : 250},${big ? 210 : 255},${(0.35 + 0.55 * tw) * (big ? 1 : 0.7)})`;
      x.fillRect(sx, sy, big ? 1.8 : 1.1, big ? 1.8 : 1.1);
      if (big && tw > 0.7) { x.fillRect(sx - 2.5, sy + 0.4, 6.8, 0.8); x.fillRect(sx + 0.5, sy - 2.5, 0.8, 6.8); }
    }
    // now and then a falling star
    const ph = (t % 9) / 9;
    if (ph < 0.09) {
      const q = ph / 0.09, sx = w * (0.15 + 0.5 * ((Math.floor(t / 9) * 0.37) % 1)), sy = hz * 0.12;
      const ex = sx + q * w * 0.25, ey = sy + q * hz * 0.25;
      const g = x.createLinearGradient(ex - 40, ey - 40 * (hz / w), ex, ey);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,250,235,${0.9 * Math.sin(q * Math.PI)})`);
      x.strokeStyle = g; x.lineWidth = 1.4; x.beginPath(); x.moveTo(ex - 40, ey - 40 * (hz / w)); x.lineTo(ex, ey); x.stroke();
    }
    // the moon
    const mr = Math.min(h * 0.17, w * 0.085), mx = w / 2, my = hz * 0.5;
    const glow = 0.25 + 0.5 * k + 0.6 * waxing;
    const halo = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * (4 + 2 * k));
    halo.addColorStop(0, `rgba(255,240,210,${0.32 * glow})`); halo.addColorStop(0.4, `rgba(220,200,255,${0.12 * glow})`); halo.addColorStop(1, 'rgba(220,200,255,0)');
    x.fillStyle = halo; x.fillRect(0, 0, w, hz);
    // its dark part, in earthshine
    const dark = x.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.2, mx, my, mr);
    dark.addColorStop(0, '#3a4378'); dark.addColorStop(1, '#232a56');
    x.fillStyle = dark; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(190,200,255,0.25)'; x.lineWidth = 1; x.stroke();
    // its lit part
    if (k > 0.001) {
      x.save();
      x.beginPath();
      if (k >= 0.999) x.arc(mx, my, mr, 0, TAU);
      else {
        const rx = mr * Math.abs(1 - 2 * k);
        x.arc(mx, my, mr, -Math.PI / 2, Math.PI / 2, false);
        if (k < 0.5) x.ellipse(mx, my, rx, mr, 0, Math.PI / 2, -Math.PI / 2, true);
        else x.ellipse(mx, my, rx, mr, 0, Math.PI / 2, Math.PI * 1.5, false);
        x.closePath();
      }
      const lit = x.createRadialGradient(mx - mr * 0.25, my - mr * 0.3, mr * 0.1, mx, my, mr);
      lit.addColorStop(0, '#fffdf2'); lit.addColorStop(0.7, '#f7ecc8'); lit.addColorStop(1, '#e6d29c');
      x.fillStyle = lit; x.fill();
      x.clip();
      x.fillStyle = 'rgba(200,180,130,0.28)';
      for (const [cx, cy, cr] of [[0.25, -0.3, 0.2], [0.45, 0.25, 0.14], [-0.15, 0.35, 0.17], [-0.4, -0.2, 0.12], [0.1, 0.05, 0.09], [0.55, -0.05, 0.08]]) { x.beginPath(); x.arc(mx + cx * mr, my + cy * mr, cr * mr, 0, TAU); x.fill(); }
      x.restore();
    }
    // the full moon's corona, slowly turning
    if (k >= 0.999) {
      x.save(); x.globalCompositeOperation = 'lighter'; x.translate(mx, my); x.rotate(t * 0.08);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, L = mr * (1.7 + 0.45 * Math.sin(t * 1.3 + i * 2.1)), wv = 0.06;
        const g = x.createRadialGradient(0, 0, mr, 0, 0, L);
        g.addColorStop(0, 'rgba(236,232,255,0.2)'); g.addColorStop(1, 'rgba(236,232,255,0)');
        x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, L, a - wv, a + wv); x.closePath(); x.fill();
      }
      x.restore();
    }
    // the flash as a night is gathered
    if (C.flash) {
      const q = (now - C.flash) / 900;
      if (q < 1) {
        x.save(); x.globalCompositeOperation = 'lighter';
        x.strokeStyle = `rgba(255,236,190,${0.8 * (1 - q)})`; x.lineWidth = 2 * (1 - q) + 0.5;
        x.beginPath(); x.arc(mx, my, mr * (1.1 + q * 1.6), 0, TAU); x.stroke();
        x.restore();
      }
    }
    // the sea
    const sea = x.createLinearGradient(0, hz, 0, h);
    sea.addColorStop(0, '#2c3b78'); sea.addColorStop(1, '#101a3c');
    x.fillStyle = sea; x.fillRect(0, hz, w, h - hz);
    // the lighthouse on its far rock, its beam sweeping
    const lx = w * 0.86, ly = hz;
    x.fillStyle = '#141a3a';
    x.beginPath(); x.moveTo(lx - 26, ly); x.quadraticCurveTo(lx - 12, ly - 9, lx, ly - 8); x.quadraticCurveTo(lx + 14, ly - 8, lx + 24, ly); x.fill();
    x.beginPath(); x.moveTo(lx - 3.2, ly - 8); x.lineTo(lx - 2.2, ly - 26); x.lineTo(lx + 2.2, ly - 26); x.lineTo(lx + 3.2, ly - 8); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(lx - 2.6, ly - 19, 5.2, 2.2);
    const sw = Math.cos(t * 0.9), lamp = 0.55 + 0.45 * Math.max(0, sw);
    x.fillStyle = `rgba(255,230,160,${lamp})`; x.beginPath(); x.arc(lx, ly - 27.5, 2.1, 0, TAU); x.fill();
    x.save(); x.globalCompositeOperation = 'lighter';
    const bl = w * 0.35 * Math.abs(sw), bd = sw > 0 ? -1 : 1, beam = x.createLinearGradient(lx, 0, lx + bd * bl, 0);
    beam.addColorStop(0, 'rgba(255,230,170,0.35)'); beam.addColorStop(1, 'rgba(255,230,170,0)');
    x.fillStyle = beam; x.beginPath(); x.moveTo(lx, ly - 27.5); x.lineTo(lx + bd * bl, ly - 27.5 - 9); x.lineTo(lx + bd * bl, ly - 27.5 + 7); x.closePath(); x.fill();
    const lg = x.createRadialGradient(lx, ly - 27.5, 0, lx, ly - 27.5, 10);
    lg.addColorStop(0, `rgba(255,230,170,${0.5 * lamp})`); lg.addColorStop(1, 'rgba(255,230,170,0)');
    x.fillStyle = lg; x.fillRect(lx - 10, ly - 38, 20, 20);
    // the moon's path glittering on the water, widening toward you, as bright as the moon is full
    if (k > 0.01) {
      for (let i = 0; i < 18; i++) {
        const yy = hz + 2 + i * i * 0.16 + i * 1.6;
        if (yy > h - 4) break;
        const spread = mr * (0.35 + i * 0.09) * (0.5 + 0.5 * k), a = (0.55 - i * 0.022) * k;
        for (let j = 0; j < 3; j++) {
          const f = Math.sin(t * (2.2 + j * 0.7) + i * 1.9 + j * 2.3), seg = spread * (0.35 + 0.3 * Math.abs(f));
          const ox = Math.sin(i * 7.3 + j * 3.1 + t * 0.9) * spread;
          if (a * (0.5 + 0.5 * f) > 0.02) { x.fillStyle = `rgba(255,240,200,${a * (0.5 + 0.5 * f)})`; x.fillRect(mx + ox - seg / 2, yy, seg, 1.2 + i * 0.04); }
        }
      }
    }
    x.restore();
    // the tide at the foot of the picture, higher for each night gathered, and surging when gathered
    const nights = C.wax ? C.wax.to * 7 : k * 7;
    let rise = 4 + nights * 2.2;
    if (C.surge) { const q = Math.min(1, (now - C.surge) / 1500); rise += 26 * Math.sin(q * Math.PI) * (1 - 0.3 * q); }
    const layers = [['rgba(60,90,160,0.9)', 0, 1], ['rgba(80,120,190,0.85)', -5, 0.8], ['rgba(140,180,230,0.35)', -7, 0.6]];
    for (const [col, off, amp] of layers) {
      const y0 = h - rise - off;
      x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
      for (let px = 0; px <= w; px += 5) x.lineTo(px, y0 + Math.sin(px * 0.03 + t * (1.1 - off * 0.05)) * 3 * amp + Math.sin(px * 0.012 - t * 0.6) * 2.5 * amp);
      x.lineTo(w, h); x.fill();
    }
  }

  /* ---------- the scrapbook's page ---------- */
  function pageHTML() {
    const S = status(), T = st();
    let h = '<div class="tide-page">';
    h += `<div class="tp-head"><div><b>${S.claimed ? `Day ${S.day} gathered` : S.came ? `Day ${S.day} is waiting` : `Day ${S.day} comes in with your first catch`}</b><small>${S.claimed ? `Next tide in <span data-tide-left>${leftText()}</span>` : S.came ? 'Gather it any time today' : 'Sell or keep a fish today to bring in the tide'}</small></div>`;
    h += S.claimed || !S.came ? '' : '<button type="button" class="primary-btn tide-claim" data-tide-book="claim">Gather the tide</button>';
    h += '</div>';
    h += arcSVG(S, { paper: true });
    h += `<dl class="tp-stats"><div><dt>Days running</dt><dd>${S.run}</dd></div><div><dt>Best run</dt><dd>${T.best || 0}</dd></div><div><dt>Tides gathered</dt><dd>${fmt(T.total || 0)}</dd></div></dl>`;
    h += `<p class="tp-about">${ABOUT} Pearls grow with the finest water you have reached: now ${esc(water().name)}.</p>`;
    return h + '</div>';
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function bookClaim(btn) {
    const res = claim();
    if (!res) return false;
    api.play('tide', res.day);
    api.buzz('heave');
    flyPearls(btn, res);
    api.toast(`Day ${res.day}'s tide: ${giftWords(res)}.`, '#9fd8f0', 3800);
    return true;
  }

  /* ---------- offering the card ----------
     Once a day, as the day's first catch card closes (the fish sold, kept or let go): the tide comes in
     with it, and its card follows the catch's. Never as the game opens, so arriving shows one card at
     most (see greet in js/game.js). It waits for a calm moment (api.busy: no line out, no menu open, no
     note on screen, no tap a moment ago, though the tap that answered the catch card doesn't count),
     however long that takes, so it never comes up over a cast or under a finger.
     Closed without being gathered, it says where the tide waits (the scrapbook, until midnight) and
     comes back once more, after the next catch. Only "Gather the tide" gives the gift. */
  let offerT = 0, soonTill = 0;
  function offer(delay = 1400, soon = false) {
    clearTimeout(offerT);
    offerT = setTimeout(() => {
      if (!api || !waiting() || st().shown === today()) return;
      if (api.busy(soon)) {
        // (still calm, just a note on screen or a tap a moment ago: it keeps its turn ahead of a badge's)
        if (soon && api.calm()) { soonTill = Date.now() + 2500; offer(600, true); } else offer(2000);
        return;
      }
      soonTill = 0;
      open();
    }, delay);
  }
  // the card is up, or about to follow a catch card: a badge's moment waits for it (see js/game.js)
  const holding = () => Date.now() < soonTill || !$('#m-tide').hidden;
  // a catch answered: the day's first brings the tide in, and its card; a tide closed earlier without
  // being gathered is offered once more
  function afterCatch() {
    const T = api && st(), now = today();
    if (!T || T.last === now) return;
    if (T.in !== now) {
      T.in = now; T.shown = null;
      api.persist(); api.refresh();
      soonTill = Date.now() + 2500; offer(650, true);
      return;
    }
    if (T.shown !== now) { soonTill = Date.now() + 2500; offer(650, true); return; }
    if (T.later !== now || T.again === now) return;
    T.again = now; T.shown = null;
    api.persist();
    offer(1800);
  }

  function init(a) {
    api = a;
    st();
    $('#tide-card').addEventListener('click', onCard);
    // (coming back to the game shows no card: a tide that came in unseen is offered after the next catch)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) api.refresh(); });
    // the countdowns, while they are on screen
    setInterval(() => { document.querySelectorAll('[data-tide-left]').forEach(el => { el.textContent = leftText(); }); if (api) api.refresh(); }, 30000);
    api.refresh();
  }

  return { init, open, onClosed, offer, afterCatch, waiting, holding, status, claim, gift, pageHTML, bookClaim, leftText, get state() { return st(); } };
})();
