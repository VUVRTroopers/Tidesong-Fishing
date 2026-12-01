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
  const ABOUT = 'A new tide comes in every day. Seven days in a row make a full round, each gift grander than the last, with Moonlilies on the fourth and seventh. Miss a day and the round begins again.';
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
  // the gifts, washed up on the shore
  const CLAM = '<svg class="gi-art" viewBox="0 0 56 44" aria-hidden="true"><defs><radialGradient id="tgPearl" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f6eeff"/><stop offset="1" stop-color="#c3b0e6"/></radialGradient><linearGradient id="tgShell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6ee"/><stop offset="1" stop-color="#d996b2"/></linearGradient></defs><path d="M8 24C8 12 17 5 28 5s20 7 20 19c-8-3-32-3-40 0z" fill="url(#tgShell)" opacity=".9"/><path d="M28 6v16M20 8l2 14M36 8l-2 14M13 13l4 9.5M43 13l-4 9.5" stroke="#b46e8c" stroke-width=".9" opacity=".55" fill="none"/><circle class="gi-pearl" cx="28" cy="27" r="8" fill="url(#tgPearl)"/><circle cx="25" cy="24" r="2.2" fill="#fff" opacity=".9"/><path d="M5 28c5-3 41-3 46 0-2 8-11 13-23 13S7 36 5 28z" fill="url(#tgShell)"/><path d="M28 28v12M19 28.5l-1 10M37 28.5l1 10M11.5 29l-1 6M44.5 29l1 6" stroke="#b46e8c" stroke-width=".9" opacity=".55" fill="none"/></svg>';
  const jar = color => `<svg class="gi-art" viewBox="0 0 40 44" aria-hidden="true"><rect x="12" y="3" width="16" height="6" rx="1.5" fill="#9a7442"/><rect x="11" y="7.5" width="18" height="2.5" rx="1" fill="#7a5a32"/><path d="M8.5 22h23v14c0 2.5-2 4.5-4.5 4.5H13c-2.5 0-4.5-2-4.5-4.5z" fill="${color}" opacity=".9"/><circle cx="15" cy="29" r="1.6" fill="#fff" opacity=".5"/><circle cx="24" cy="33" r="1.3" fill="#fff" opacity=".45"/><circle cx="20" cy="26" r="1.1" fill="#fff" opacity=".4"/><path d="M11 10h18c2 0 3.5 1.5 3.5 3.5V36c0 3-2.5 5.5-5.5 5.5H13c-3 0-5.5-2.5-5.5-5.5V13.5C7.5 11.5 9 10 11 10z" fill="rgba(210,235,255,.12)" stroke="rgba(225,240,255,.6)" stroke-width="1.2"/><path d="M12 14v19" stroke="#fff" opacity=".4" stroke-width="2" stroke-linecap="round"/></svg>`;
  function giftsHTML(G) {
    let h = `<div class="ta-gifts"><span class="gi" data-gi="pearls">${CLAM}<b>${fmt(G.pearls)}</b><small>Moonpearls</small></span>`;
    if (G.bait) h += `<span class="gi" data-gi="bait">${jar(BAITS[G.bait].color)}<b>${G.baitN}</b><small>${esc(BAITS[G.bait].name)}</small></span>`;
    if (G.lily) h += `<span class="gi lily" data-gi="lily">${api.lilyIcon()}<b>${G.lily}</b><small>${G.lily === 1 ? 'Moonlily' : 'Moonlilies'}</small></span>`;
    return h + '</div>';
  }
  const CLOCK = '<svg class="ta-clock-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  function tomorrowHTML(day) {
    const next = (day % 7) + 1;
    return `<div class="ta-tmrw">${moonSVG(next / 7)}<div class="tm-text"><small>${day === 7 ? 'Tomorrow a new round begins' : `Tomorrow’s tide · Day ${next}`}</small><b>${esc(giftWords(gift(next)))}</b></div><span class="ta-clock">${CLOCK}<b data-tide-left>${leftText()}</b></span></div>`;
  }
  const FOAM = '<svg class="ta-foam" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8C25 2 50 2 75 8s50 6 75 0 50-6 75 0 50 6 75 0 50-6 75 0 50 6 75 0V16H0z"/><path class="f2" d="M0 10C25 5 50 5 75 10s50 5 75 0 50-5 75 0 50 5 75 0 50-5 75 0 50 5 75 0"/></svg>';
  const CORNER = '<svg class="ta-corner" viewBox="0 0 44 44" aria-hidden="true"><path d="M3 30C3 15 15 3 30 3"/><path d="M8 30C8 18 18 8 30 8" opacity=".55"/><path d="M30 3h8M3 30v8" opacity=".7"/><path class="cs" d="M12.5 7.5l1.1 2.8 2.9 1.1-2.9 1.1-1.1 2.8-1.1-2.8-2.9-1.1 2.9-1.1z"/></svg>';
  function headText(S, res) {
    const T = st(), first = !T.total && !res, day = res ? res.day : S.day;
    const title = res ? (day === 7 ? 'A Full Round of Tides!' : 'Gathered by Moonlight')
      : S.claimed ? 'Today’s Tide Is In' : first ? 'The Daily Tide' : S.broke ? 'The Tide Went Out' : day === 7 ? 'The Full Moon Tide' : 'The Tide Has Come In';
    const run = res ? res.run : S.claimed ? S.run : S.run + 1;
    const ribbon = `Day ${day} of 7${run > 1 ? ` · ${run} days running` : ''}`;
    const sub = res ? NIGHT[day - 1] : first ? ABOUT : S.broke ? 'A day was missed, so a new round begins tonight. Come back each day to keep the moon waxing.' : NIGHT[day - 1];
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
    h += `<div class="ta-shore${S.claimed ? ' after' : ''}">${FOAM}<div class="ta-wash" aria-hidden="true"></div>${S.claimed ? tomorrowHTML(S.day) : giftsHTML(gift(S.day))}</div>`;
    if (H.first) h += `<p class="ta-hint">${api.lilyIcon()}<span>Moonlilies let mated fish raise young in your aquarium.</span></p>`;
    h += `<div class="ta-acts">${S.claimed ? '<button type="button" class="primary-btn" data-tide="close" data-autofocus>Close</button>'
      : '<button type="button" class="ta-claim" data-tide="claim" data-autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 14c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.6-2.4 4.6 0"/><path d="M2.5 18.5c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.6-2.4 4.6 0"/><path d="M15 3.5a4.6 4.6 0 1 0 4.2 6.6A3.7 3.7 0 0 1 15 3.5z"/></svg><span>Gather the tide</span></button>'}</div>`;
    return h + '</div>';
  }

  /* ---------- the card ---------- */
  let cardState = null;
  function open(from) {
    if (!api) return;
    cardState = { res: null, surge: 0, prog: null, wax: null, flash: 0, star: 0 };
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
    if (!R) { cardState.surge = now; shore.classList.add('washing'); }
    // the gifts lift on the wave and go: pearls to your purse, the rest drift up and away
    setTimeout(() => shore.querySelectorAll('.gi').forEach((g, i) => { g.style.setProperty('--gd', `${i * 90}ms`); g.classList.add('lift'); }), at(380));
    setTimeout(() => { const p = shore.querySelector('[data-gi="pearls"] .gi-art'); flyPearls(p || btn, res); }, at(620));
    // the path drawn on to tonight's moon, which lights, and the moon in the sky waxes
    const from = Math.max(0, res.day - 2) / 6, to = (res.day - 1) / 6;
    cardState.prog = { from, to, at: now + at(700), dur: R ? 1 : 750, fresh: res.day };
    cardState.wax = { from: (res.day - 1) / 7, to: res.day / 7, at: now + at(1050), dur: R ? 1 : 950 };
    // the page turns to tomorrow
    setTimeout(() => {
      const H = headText(status(), res);
      swapText(root.querySelector('.ta-title span'), H.title);
      swapText(root.querySelector('.ta-ribbon span'), H.ribbon);
      swapText(root.querySelector('.ta-sub'), H.sub);
      // (the card glides to its new height as the shore turns to tomorrow's tide)
      UIFX.morph($('#m-tide .card'), () => {
        const old = shore.querySelector('.ta-gifts');
        shore.classList.remove('washing'); shore.classList.add('after');
        shore.insertAdjacentHTML('beforeend', tomorrowHTML(res.day));
        if (old) old.remove();
        const hint = root.querySelector('.ta-hint');
        if (hint) hint.remove();
        const nw = root.querySelector('.ta-kicker .tide-new');
        if (nw) nw.outerHTML = '<i></i>';
        root.classList.toggle('full', res.day === 7);
        const acts = root.querySelector('.ta-acts');
        acts.innerHTML = '<button type="button" class="primary-btn ta-done" data-tide="close" data-autofocus>Lovely</button>';
      });
      const done = root.querySelector('.ta-done');
      if (done) done.focus({ preventScroll: true });
    }, at(1700));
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
  function onClosed() { stopSky(); cardState = null; api.refresh(); }

  /* ---------- the sky ----------
     Night over the sea: stars that twinkle and now and then fall, the moon in its phase (earthshine on
     its dark part, craters on its lit part, a halo that brightens as it waxes), a lighthouse on a far
     rock sweeping its beam, the moon's path glittering on the water, and the tide at the foot of the
     picture, higher for each night gathered, surging in when the tide is gathered. The same loop moves
     the gold path and its comet along the arc of moons. */
  let raf = 0;
  function startSky() { stopSky(); const loop = t => { drawSky(t); stepArc(t); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); }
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
    h += `<div class="tp-head"><div><b>${S.claimed ? `Day ${S.day} gathered` : `Day ${S.day} is waiting`}</b><small>${S.claimed ? `Next tide in <span data-tide-left>${leftText()}</span>` : 'Gather it any time today'}</small></div>`;
    h += S.claimed ? '' : '<button type="button" class="primary-btn tide-claim" data-tide-book="claim">Gather the tide</button>';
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
