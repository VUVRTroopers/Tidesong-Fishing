/* Tidesong — the weekly events on screen (the engine is js/events.js, the calendar js/events-data.js).

   - The week's card (#m-event): the first time you play in a new week it rises over the water in the
     week's own colours and weather (snow, fireworks, lanterns, petals...), its title lettered in, with
     what the week brings laid out in tiles and how long it has left. The same card, later, carries a
     tournament's results: where you finished, the podium, and your prizes.
   - The medallion (#btn-event) under the menu's helm: the week's emblem and its countdown, glowing
     when there is news (a new week, a task done, results).
   - The Lodge's Events page: today's three tasks (gone at midnight, with a countdown to the next three),
     this week (its tasks with their progress, its tournaments' standings, the rest of what it brings),
     the weeks to come, last week's results, and the prizes you have won.
   - The journal's page of festival fish, and a toast when a task is done (at a calm moment). The
     medallion glows once a day for today's new tasks, until the Events page has been opened.
   game.js hands init() an api object. */
'use strict';
const Festival = (() => {
  let api = null, fxRun = null, mode = 'week', shownKeys = [], toastQ = [], qT = 0, lastWk = null, lastDay = null;
  const DAY = 864e5, WEEK = 7 * DAY;
  const $ = q => document.querySelector(q);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const reduced = () => typeof UIFX !== 'undefined' && UIFX.reduced();

  /* ================= Words ================= */
  const dateText = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const dayName = ms => new Date(ms).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  const span = E => {
    const a = new Date(E.start), b = new Date(E.end - DAY);
    return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()} to ${dateText(b)}` : `${dateText(a)} to ${dateText(b)}`;
  };
  /* "The Salmon Run" reads "the Salmon Run" in the middle of a sentence */
  const mid = n => String(n).replace(/^The /, 'the ');
  const cap = t => (t ? t[0].toUpperCase() + t.slice(1) : t);
  function leftText(to) {
    const d = to - Events.now();
    if (d <= 0) return 'over';
    const days = Math.floor(d / DAY), h = Math.floor((d % DAY) / 36e5), m = Math.floor((d % 36e5) / 6e4);
    if (days >= 1) return `${days} ${days === 1 ? 'day' : 'days'}${h ? ` ${h} hr` : ''}`;
    return h >= 1 ? `${h} hr ${m} min` : `${Math.max(1, m)} min`;
  }
  function shortLeft(to) {
    const d = Math.max(0, to - Events.now());
    return d >= DAY ? `${Math.floor(d / DAY)}d` : d >= 36e5 ? `${Math.floor(d / 36e5)}h` : `${Math.max(1, Math.floor(d / 6e4))}m`;
  }
  const wrapping = E => E.end - Events.now() < 2 * DAY;
  // when a closed cup's results arrive: "in about 2 minutes", "in about a minute", "any moment now"
  function soonText(due) {
    const d = due - Events.now();
    return d <= 20e3 ? 'any moment now' : d < 90e3 ? 'in about a minute' : `in about ${Math.round(d / 6e4)} minutes`;
  }
  /* The cups you entered that have closed, while their results are on the way: a line for the week's
     card and the Lodge ('' if there are none, or none of yours can place). */
  function pendText(list) {
    const mine = list.filter(x => x.how !== 'out');
    if (!mine.length) return '';
    const what = mine.length === 1 ? `${cap(Events.cupName(mine[0].part))} has closed` : `${mine.length} cups have closed`;
    if (mine.every(x => x.how === 'signin')) return `${esc(what)}: sign in to see where you finished.`;
    if (mine.some(x => x.tries >= 3)) return `${esc(what)}. Your result can't be read just now; the game keeps trying.`;
    // (the game is starting and the cloud hasn't said yet whether you're signed in)
    if (mine.every(x => x.how === 'wait')) return `${esc(what)}! Your result is on its way.`;
    return `${esc(what)}! Your place and prizes arrive <b>${soonText(Math.min(...mine.map(x => x.due)))}</b>.`;
  }
  const waterName = id => { const L = LOCATIONS.find(l => l.id === id); return L ? L.name : id; };
  const waters = at => (!at || at === '*' ? 'every water' : (Array.isArray(at) ? at : [at]).map(waterName).join(', ').replace(/, ([^,]*)$/, ' and $1'));
  const names = (ids, max = 4) => {
    const n = ids.map(id => (SPECIES[id] ? SPECIES[id].name : id));
    return n.length > max ? `${n.slice(0, max).join(', ')} and ${n.length - max} more` : n.join(', ').replace(/, ([^,]*)$/, ' and $1');
  };
  const days = p => {
    if (!p.d || (p.d[0] === 0 && p.d[1] === 6)) return '';
    const D = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return p.d[0] === p.d[1] ? ` (${D[p.d[0]]} only)` : p.d[0] === 5 && p.d[1] === 6 ? ' (the weekend only)' : ` (${D[p.d[0]]} to ${D[p.d[1]]})`;
  };
  const KIND = { bait: 'Bait', decor: 'Decorations', lily: 'Moonlilies', gear: 'Rods, bobbers and lines', sticker: 'Stickers', tank: 'Aquariums' };
  const prizeOf = p => PRIZES[p.prize] || PRIZES.minor;

  /* When an entry (or a festival fish's festival) comes round next: from this week, up to a year on. */
  function nextOf(pred, n = 60) {
    const ws = Events.weekStart(Events.now());
    for (let i = 0; i < n; i++) { const E = Events.at(ws + i * WEEK); if (pred(E)) return { E, i }; }
    return null;
  }
  function whenText(id) {
    const hol = SPECIES[id] && SPECIES[id].ev ? SPECIES[id].ev : id, e = Events.byId(hol);
    const f = e && nextOf(E => E.id === hol);
    if (!f) return '';
    if (f.i === 0) return `It comes only with ${mid(e.name)}, and that is this week: ${leftText(f.E.end)} left!`;
    return `It comes only with ${mid(e.name)}${e.tag && e.tag !== e.name ? ` (${e.tag})` : ''}: next from ${dateText(f.E.start)}.`;
  }
  const awards = (E, av) => E.parts.some(p => p.av === av || (p.k === 'cup' && prizeOf(p).places.some(x => x.av === av)) || (p.k === 'tasks' && p.all && p.all.av === av));
  function avWhen(av) {
    const f = nextOf(E => awards(E, av));
    if (!f) return '';
    return f.i === 0 ? `On now: ${f.E.e.name}, for ${leftText(f.E.end)} more.` : `Next chance: ${f.E.e.name}, from ${dateText(f.E.start)}.`;
  }

  /* ================= What a week brings, in words ================= */
  const ICO = {
    guest: '<svg viewBox="0 0 24 24"><path d="M2.5 12c2.6-4 7.4-5.3 11.2-2.6L18 6v12l-4.3-3.4C9.9 17.3 5.1 16 2.5 12z"/><circle cx="7.4" cy="11.4" r=".9" fill="currentColor"/><path d="M20.2 4.2l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="currentColor"/></svg>',
    premium: '<svg viewBox="0 0 24 24"><circle cx="10" cy="13" r="6.5"/><path d="M10 9.6v6.8M8 11.2c0-1 4-1 4 .5s-4 1-4 2.6 4 1.4 4 .3"/><path d="M17 3.5l4 4M21 3.5v4h-4"/></svg>',
    cup: '<svg viewBox="0 0 24 24"><path d="M7.5 4h9v4.6a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 5.6H4.6c0 3 1.4 4.4 3.4 4.6M16.5 5.6h2.9c0 3-1.4 4.4-3.4 4.6M12 13.1v3.4M8.4 20h7.2l-1-3.5H9.4z"/></svg>',
    tasks: '<svg viewBox="0 0 24 24"><rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M8 8.5l1.3 1.3 2.4-2.6M8 14l1.3 1.3 2.4-2.6M14 9h2.4M14 14.5h2.4"/></svg>',
    boost: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.1 6.1 6.1 2.1-6.1 2.1-2.1 6.1-2.1-6.1L3.8 11l6.1-2.1z"/><path d="M19 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>',
    sale: '<svg viewBox="0 0 24 24"><path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-6.9 6.9a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8.2" cy="8.2" r="1.5"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.1 6-.8z"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12.5" r="8"/><path d="M12 8v4.8l3 1.8M9.5 2.8h5"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2 8.8-9.2"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><path d="M6.5 16.5a5.5 5.5 0 0 1 11 0"/><path d="M3 16.5h18M12 5.5v2.2M5.6 8.4l1.5 1.5M18.4 8.4l-1.5 1.5M3.8 12.6h1.9M18.3 12.6h1.9M8 20h8"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.4 10.5V8a3.6 3.6 0 0 1 7.2 0v2.5"/></svg>',
  };
  const ico = k => `<i class="ev-ico" aria-hidden="true">${ICO[k] || ICO.star}</i>`;
  function boostText(p) {
    const at = p.at && p.at !== '*' ? ` at ${waters(p.at)}` : '';
    if (p.what === 'xp') return [`Experience ×${p.x}`, `Every catch${at} is worth ${Math.round((p.x - 1) * 100)}% more experience.`];
    if (p.what === 'shiny') return [`Shimmering fish ×${p.x}`, `A shimmering fish bites ${p.x === 2 ? 'twice' : p.x === 3 ? 'three times' : `${p.x} times`} as often${at}.`];
    if (p.what === 'size') return ['Big fish running', `The fish run larger than usual${at}: a better week than most for records.`];
    if (p.what === 'odds') return [`${RARITIES[p.r].name} fish ×${p.x}`, `${RARITIES[p.r].name} fish bite ${p.x}× as often${at}.`];
    if (p.what === 'bloom') return ['Moonlilies in bloom', `A Moonlily planted this week is ${Math.round(p.x * 100)}% likelier to bring new life, and twins twice as likely.`];
    return ['A lucky week', ''];
  }
  function premiumText(p) {
    const whom = p.fish ? names(p.fish) : p.shiny ? 'every shimmering fish' : p.r ? `every ${RARITIES[p.r].name} fish or rarer` : p.at ? `every fish from ${waters(p.at)}` : 'fish';
    return [p.name || `The market pays ×${p.x}`, `${p.name ? `×${p.x} for ` : 'For '}${whom}${days(p)}.`];
  }
  function cupText(p) {
    const P = prizeOf(p);
    const by = p.by === 'kg' ? 'the heaviest' : p.by === 'cm' ? 'the longest' : 'the biggest for its kind';
    const what = p.fish ? names(p.fish, 3) : p.at ? `fish from ${waters(p.at)}` : 'fish of any kind';
    const avs = [P.places[0].av, p.av].filter(Boolean).map(a => Avatars.name(a));
    const first = Events.giftWords(Object.assign({}, P.places[0], { av: null }), false, true);
    const tail = avs.length ? ` and the ${avs.join(' and ')} ${avs.length > 1 ? 'avatars' : 'avatar'}` : '';
    return [Events.cupName(p), `${P.name}: ${by} ${what} wins${days(p)}. First prize ${first.replace(/ and ([^,]*)$/, tail ? ', $1' : ' and $1')}${tail}.`];
  }
  // a part, as a tile: [kind, title, text]
  function partInfo(p) {
    switch (p.k) {
      case 'guest': { const sp = SPECIES[p.fish]; return ['guest', `Visiting: ${sp.name}`, `${sp.ev ? 'A festival fish, here this week only' : `A ${RARITIES[sp.rarity].name} fish far from home`}, at ${waters(p.at)}${days(p)}.`]; }
      case 'premium': return ['premium', ...premiumText(p)];
      case 'cup': return ['cup', ...cupText(p)];
      case 'tasks': { const n = p.list.length; return ['tasks', `${n} tasks for the week`, p.all ? `Each with a gift, and for doing all ${n}: ${Events.giftWords(p.all, true)}.` : 'Each with a gift of its own.']; }
      case 'boost': return ['boost', ...boostText(p)];
      case 'sale': return ['sale', `${KIND[p.what] || p.what} ${Math.round(p.off * 100)}% off`, `In the Driftwood Market this week${days(p)}.`];
      default: return ['star', '', ''];
    }
  }
  // the emblem a week wears: its tournament, else its visitor, else its first part
  function emblem(E) {
    const order = ['cup', 'guest', 'premium', 'boost', 'sale', 'tasks'];
    for (const k of order) if (E.parts.some(p => p.k === k)) return k;
    return 'star';
  }
  // what a week to come offers, as little chips
  function chips(E) {
    const out = [];
    for (const p of E.parts) {
      if (p.k === 'guest') out.push(['guest', SPECIES[p.fish].name]);
      else if (p.k === 'cup') out.push(['cup', Events.cupName(p)]);
      else if (p.k === 'premium') out.push(['premium', `×${p.x} ${p.fish && p.fish.length === 1 ? SPECIES[p.fish[0]].name : p.shiny ? 'shimmering' : p.r ? RARITIES[p.r].name : 'market'}`]);
      else if (p.k === 'boost') out.push(['boost', boostText(p)[0]]);
      else if (p.k === 'sale') out.push(['sale', `${KIND[p.what] || p.what} −${Math.round(p.off * 100)}%`]);
      else if (p.k === 'tasks' && p.all && p.all.av) out.push(['star', 'Festival avatar']);
    }
    return out;
  }

  /* ================= The weather on the card ================= */
  /* A canvas of falling, rising or bursting things in the week's colours, while it is on screen. */
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function weather(c, kind, colours, dense = 1) {
    const x = c.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, alive = true;
    const [r, g, b] = hexRgb(colours[1]), acc = a => `rgba(${r},${g},${b},${a})`;
    const P = [], rnd = Math.random;
    const fit = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); };
    fit();
    const N = Math.round({ snow: 70, stars: 60, petals: 34, embers: 40, bubbles: 30, leaves: 26, fireworks: 0, hearts: 22, lanterns: 14, sun: 26, fog: 8, motes: 30, rain: 80, aurora: 30 }[kind] * dense * Math.min(1.6, Math.max(0.6, (W * H) / 260000)));
    const spawn = (o = {}) => Object.assign({ x: rnd() * W, y: rnd() * H, s: 0.5 + rnd(), a: rnd() * Math.PI * 2, v: rnd(), t: rnd() * 10 }, o);
    for (let i = 0; i < N; i++) P.push(spawn());
    const bursts = [];
    const heart = (px, py, s) => { x.beginPath(); x.moveTo(px, py + s * 0.9); x.bezierCurveTo(px - s * 1.4, py, px - s * 0.9, py - s, px, py - s * 0.35); x.bezierCurveTo(px + s * 0.9, py - s, px + s * 1.4, py, px, py + s * 0.9); x.fill(); };
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
      if (c.clientWidth !== W || c.clientHeight !== H) fit();
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      const T = now / 1000;
      if (kind === 'aurora') {
        for (let k = 0; k < 3; k++) {
          const col = k === 1 ? [190, 130, 255] : k === 2 ? [r, g, b] : [110, 255, 190];
          x.beginPath();
          for (let i = 0; i <= 24; i++) { const px = (i / 24) * W, py = H * (0.16 + k * 0.08) + Math.sin(T * 0.6 + i * 0.5 + k * 2) * H * 0.05; i ? x.lineTo(px, py) : x.moveTo(px, py); }
          x.lineTo(W, 0); x.lineTo(0, 0); x.closePath();
          const gr = x.createLinearGradient(0, 0, 0, H * 0.45);
          gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.7, `rgba(${col},0.16)`); gr.addColorStop(1, `rgba(${col},0)`);
          x.fillStyle = gr; x.fill();
        }
      }
      if (kind === 'sun') {
        const cx = W * 0.82, cy = H * 0.1, R = Math.max(W, H) * 0.9;
        x.save(); x.translate(cx, cy); x.rotate(T * 0.05);
        for (let i = 0; i < 14; i++) { x.rotate(Math.PI / 7); x.beginPath(); x.moveTo(0, 0); x.lineTo(R, -R * 0.06); x.lineTo(R, R * 0.06); x.closePath(); x.fillStyle = acc(0.05); x.fill(); }
        x.restore();
      }
      if (kind === 'fireworks') {
        if (rnd() < dt * 1.1 && bursts.length < 5) {
          const hue = [[r, g, b], [255, 140, 200], [140, 220, 255], [255, 240, 200]][Math.floor(rnd() * 4)];
          bursts.push({ x: W * (0.15 + rnd() * 0.7), y: H * (0.1 + rnd() * 0.35), t: 0, c: hue, n: 26 + Math.floor(rnd() * 14), R: 50 + rnd() * 60 });
        }
        for (let i = bursts.length - 1; i >= 0; i--) {
          const B = bursts[i]; B.t += dt;
          const k = B.t / 1.6, a = Math.max(0, 1 - k);
          if (k >= 1) { bursts.splice(i, 1); continue; }
          for (let j = 0; j < B.n; j++) {
            const an = (j / B.n) * Math.PI * 2, d = B.R * (1 - Math.pow(1 - Math.min(1, k * 1.6), 3)), px = B.x + Math.cos(an) * d, py = B.y + Math.sin(an) * d + k * k * 30;
            x.fillStyle = `rgba(${B.c},${a})`; x.beginPath(); x.arc(px, py, 1.8, 0, Math.PI * 2); x.fill();
            x.fillStyle = `rgba(${B.c},${a * 0.25})`; x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill();
          }
        }
      }
      for (const p of P) {
        p.t += dt;
        switch (kind) {
          case 'snow':
            p.y += (14 + p.s * 22) * dt; p.x += Math.sin(p.t * 0.9 + p.a) * 10 * dt;
            if (p.y > H + 4) Object.assign(p, spawn({ y: -4 }));
            x.fillStyle = `rgba(255,255,255,${0.35 + p.v * 0.5})`; x.beginPath(); x.arc(p.x, p.y, 0.8 + p.s * 1.6, 0, Math.PI * 2); x.fill(); break;
          case 'rain':
            p.y += (360 + p.s * 200) * dt; p.x -= 60 * dt;
            if (p.y > H + 10) Object.assign(p, spawn({ y: -10 }));
            x.strokeStyle = `rgba(200,225,255,${0.15 + p.v * 0.25})`; x.lineWidth = 1; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + 3, p.y - 12); x.stroke(); break;
          case 'stars': case 'aurora': {
            const tw = 0.25 + 0.75 * Math.max(0, Math.sin(p.t * (0.8 + p.v) + p.a));
            x.fillStyle = `rgba(255,255,240,${tw * 0.85})`; x.beginPath(); x.arc(p.x, p.y * 0.8, 0.6 + p.s * 0.9, 0, Math.PI * 2); x.fill(); break;
          }
          case 'petals': case 'leaves': {
            p.y += (18 + p.s * 18) * dt; p.x += (Math.sin(p.t * 1.2 + p.a) * 22 + 8) * dt;
            if (p.y > H + 8 || p.x > W + 8) Object.assign(p, spawn({ y: -8, x: rnd() * W * 1.1 - W * 0.1 }));
            x.save(); x.translate(p.x, p.y); x.rotate(p.t * (0.8 + p.v) + p.a); x.scale(1, Math.abs(Math.sin(p.t * 1.6 + p.a)) * 0.7 + 0.3);
            if (kind === 'petals') { x.fillStyle = p.v > 0.5 ? acc(0.85) : 'rgba(255,214,228,0.85)'; x.beginPath(); x.ellipse(0, 0, 3 + p.s * 2, 5 + p.s * 2.4, 0, 0, Math.PI * 2); x.fill(); }
            else { x.fillStyle = [acc(0.9), 'rgba(214,110,40,0.9)', 'rgba(170,60,30,0.9)', 'rgba(230,170,60,0.9)'][Math.floor(p.v * 4)]; x.beginPath(); x.moveTo(0, -7 - p.s * 2); x.quadraticCurveTo(6, 0, 0, 7 + p.s * 2); x.quadraticCurveTo(-6, 0, 0, -7 - p.s * 2); x.fill(); }
            x.restore(); break;
          }
          case 'embers': case 'motes': {
            const up = kind === 'embers';
            p.y -= (up ? 20 + p.s * 26 : 4) * dt; p.x += Math.sin(p.t * (up ? 1.4 : 0.6) + p.a) * (up ? 14 : 18) * dt;
            if (up && p.y < -6) Object.assign(p, spawn({ y: H + 6 }));
            if (!up && (p.y < -6 || p.x < -6 || p.x > W + 6)) Object.assign(p, spawn());
            const a = up ? Math.min(1, p.y / H + 0.2) : 0.3 + 0.7 * Math.max(0, Math.sin(p.t * 1.3 + p.a));
            const col = up ? acc(a) : `rgba(220,255,150,${a})`;
            const gl = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 6 + p.s * 4);
            gl.addColorStop(0, col); gl.addColorStop(1, up ? acc(0) : 'rgba(220,255,150,0)');
            x.fillStyle = gl; x.beginPath(); x.arc(p.x, p.y, 6 + p.s * 4, 0, Math.PI * 2); x.fill(); break;
          }
          case 'bubbles':
            p.y -= (16 + p.s * 26) * dt; p.x += Math.sin(p.t * 2 + p.a) * 8 * dt;
            if (p.y < -10) Object.assign(p, spawn({ y: H + 10 }));
            x.strokeStyle = `rgba(220,250,255,${0.25 + p.v * 0.4})`; x.lineWidth = 1; x.beginPath(); x.arc(p.x, p.y, 2 + p.s * 4, 0, Math.PI * 2); x.stroke();
            x.fillStyle = 'rgba(255,255,255,0.5)'; x.beginPath(); x.arc(p.x - 1, p.y - 1, 0.8 + p.s * 0.6, 0, Math.PI * 2); x.fill(); break;
          case 'hearts':
            p.y -= (14 + p.s * 16) * dt; p.x += Math.sin(p.t * 1.2 + p.a) * 12 * dt;
            if (p.y < -10) Object.assign(p, spawn({ y: H + 10 }));
            x.fillStyle = p.v > 0.5 ? acc(0.5 + p.v * 0.3) : `rgba(255,120,160,${0.4 + p.v * 0.4})`; heart(p.x, p.y, 3 + p.s * 3); break;
          case 'lanterns': {
            p.y -= (8 + p.s * 10) * dt; p.x += Math.sin(p.t * 0.7 + p.a) * 6 * dt;
            if (p.y < -20) Object.assign(p, spawn({ y: H + 20 }));
            const s = 4 + p.s * 4, gl = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 3.2);
            gl.addColorStop(0, 'rgba(255,210,120,0.45)'); gl.addColorStop(1, 'rgba(255,180,80,0)');
            x.fillStyle = gl; x.beginPath(); x.arc(p.x, p.y, s * 3.2, 0, Math.PI * 2); x.fill();
            x.fillStyle = `rgba(${Math.min(255, r + 40)},${Math.round(g * 0.5)},${Math.round(b * 0.4)},0.95)`; x.beginPath(); x.ellipse(p.x, p.y, s, s * 1.2, 0, 0, Math.PI * 2); x.fill();
            x.fillStyle = 'rgba(255,240,190,0.75)'; x.beginPath(); x.ellipse(p.x, p.y + s * 0.2, s * 0.45, s * 0.6, 0, 0, Math.PI * 2); x.fill(); break;
          }
          case 'fog':
            p.x += (6 + p.s * 6) * dt;
            if (p.x > W + 160) Object.assign(p, spawn({ x: -160 }));
            { const gl = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 120 + p.s * 80); gl.addColorStop(0, 'rgba(230,240,245,0.09)'); gl.addColorStop(1, 'rgba(230,240,245,0)'); x.fillStyle = gl; x.fillRect(p.x - 220, p.y - 220, 440, 440); }
            break;
          case 'sun':
            p.y -= 6 * dt; p.x += Math.sin(p.t + p.a) * 5 * dt;
            if (p.y < -6) Object.assign(p, spawn({ y: H + 6 }));
            x.fillStyle = acc(0.2 + 0.4 * Math.max(0, Math.sin(p.t * 1.4 + p.a))); x.beginPath(); x.arc(p.x, p.y, 1 + p.s * 1.5, 0, Math.PI * 2); x.fill(); break;
          default: break;
        }
      }
    }
    if (reduced()) { frame(performance.now()); cancelAnimationFrame(raf); }
    else raf = requestAnimationFrame(frame);
    return { stop() { alive = false; cancelAnimationFrame(raf); } };
  }

  /* ================= The week's card ================= */
  const isOpen = () => { const m = $('#m-event'); return !!m && !m.hidden && !m.classList.contains('closing'); };
  const st = () => Events.state;
  const waitingWeek = () => { const o = st(); return !!o && o.seen !== Events.current().wk; };
  const waitingResults = () => { const o = st(); return !!o && o.show.length > 0; };

  function fishThumb(id) { return `<canvas class="ev-fish" data-evfish="${id}" aria-hidden="true"></canvas>`; }
  function drawThumbs(root) {
    root.querySelectorAll('canvas[data-evfish]').forEach(c => {
      const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return;
      c.width = Math.round(w * d); c.height = Math.round(h * d);
      const x = c.getContext('2d'), id = c.dataset.evfish;
      x.setTransform(d, 0, 0, d, 0, 0);
      try {
        if (c.dataset.dark) { FishArt.drawFitted(x, id, 0.6, w / 2, h / 2, w * 0.92, h * 0.9); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(8,16,24,0.82)'; x.fillRect(0, 0, w, h); }
        else if (typeof FishGL !== 'undefined' && FishGL.render) x.drawImage(FishGL.render(id, 0.6, w * d, h * d, { still: true, fit: 0.94 }), 0, 0, w, h);
        else FishArt.drawFitted(x, id, 0.6, w / 2, h / 2, w * 0.92, h * 0.9);
      } catch (e) { /* a drawing that can't be made leaves the space empty */ }
    });
  }
  function tilesHTML(E) {
    return E.parts.map((p, i) => {
      const [k, title, text] = partInfo(p);
      const thumb = p.k === 'guest' ? fishThumb(p.fish) : '';
      return `<li class="ev-tile k-${k}" style="--i:${i}">${thumb || ico(k)}<span><b>${esc(title)}</b><small>${esc(text)}</small></span></li>`;
    }).join('');
  }
  function titleHTML(t) {
    // each letter in turn (words kept whole, so the line breaks between them)
    let n = 0;
    return t.split(' ').map(w => `<span class="ev-word">${[...w].map(ch => `<span class="ev-l" style="--l:${n++}">${esc(ch)}</span>`).join('')}</span>`).join(' ');
  }
  function weekHTML(E) {
    const e = E.e, left = leftText(E.end), pend = pendText(Events.closed());
    return `<div class="ev-ribbon"><span>${e.tag ? esc(e.tag) : E.holiday ? 'Festival' : 'This week'}</span></div>
      <p class="ev-dates">${span(E)}</p>
      <h2 class="ev-title" id="ev-title">${titleHTML(e.name)}</h2>
      <p class="ev-blurb">${esc(e.blurb || '')}</p>
      <p class="ev-left${wrapping(E) ? ' soon' : ''}">${ico('clock')}<span>${wrapping(E) ? 'Wrapping up: ' : 'On for '}<b data-ev-left>${left}</b>${wrapping(E) ? ' left' : ''}</span></p>
      ${pend ? `<p class="ev-pend">${ico('cup')}<span>${pend}</span></p>` : ''}
      <ul class="ev-tiles">${tilesHTML(E)}</ul>
      <div class="ev-actions"><button type="button" class="primary-btn ev-go" data-ev="go" data-autofocus>Let's fish!</button><button type="button" class="secondary-btn" data-ev="lodge">See it in the Lodge</button></div>`;
  }
  const PLACE = ['1st', '2nd', '3rd'];
  const ordinal = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  function valText(p, v) { return p.by === 'kg' ? kgOf(v) : p.by === 'cm' ? `${Math.round(v)} cm` : `${v.toFixed(1)}%`; }
  const kgOf = kg => (kg >= 10 ? `${kg.toFixed(1)} kg` : kg >= 1 ? `${kg.toFixed(2)} kg` : `${Math.round(kg * 1000)} g`);
  function resultsHTML(keys) {
    const o = st();
    const cards = keys.map(key => {
      const R = o.res[key], p = Events.cupPart(key);
      if (!R || !p) return '';
      const E = Events.at(Events.idStart(key.slice(0, 8)));
      const podium = (R.top || []).map((r, i) => `<li class="pd-${i + 1}${r.uid && typeof Sync !== 'undefined' && r.uid === Sync.uid ? ' me' : ''}">${Avatars.html(Avatars.of(r), 'av-row')}<b>${esc(r.name || 'An angler')}</b><small>${valText(p, r.val)}</small><i>${PLACE[i]}</i></li>`).join('');
      const [entry, ...place] = R.gifts || [];
      const words = place.map(g => Events.giftWords(g, false)).filter(Boolean);
      const part = entry ? Events.giftWords(entry, false) : '';
      const won = words.length ? `${words.join(', ').replace(/, ([^,]*)$/, ' and $1')}${part ? `, plus ${part} for taking part` : ''}` : part ? `${part} for taking part` : '';
      return `<section class="ev-res${R.rank <= 3 ? ` top pl-${R.rank}` : ''}" style="--ev:${E.e.c[1]};--evd:${E.e.c[0]}">
        <p class="ev-res-kick">${esc(E.e.name)} · ${span(E)}</p>
        <h3>${esc(Events.cupName(p))}</h3>
        <p class="ev-rank">${R.rank <= 3 ? `<b class="medal m${R.rank}">${PLACE[R.rank - 1]}</b>` : `<b>${ordinal(R.rank)}</b>`}<span>of ${fmt(R.n || R.rank)} ${R.n === 1 ? 'angler' : 'anglers'}, with ${valText(p, R.val)}</span></p>
        ${podium ? `<ol class="ev-podium">${podium}</ol>` : ''}
        ${won ? `<p class="ev-won">${ico('star')}<span>Your prize: ${esc(won)}${R.rank <= 3 && (R.gifts || []).some(g => g.av) ? '. Wear your new avatar from the Lodge!' : '.'}</span></p>` : ''}
      </section>`;
    }).join('');
    const best = Math.min(...keys.map(k => (o.res[k] ? o.res[k].rank : 99)));
    return `<div class="ev-ribbon"><span>Tournament results</span></div>
      <h2 class="ev-title" id="ev-title">${titleHTML(best <= 3 ? 'On the podium!' : 'The results are in')}</h2>
      ${cards}
      <div class="ev-actions"><button type="button" class="primary-btn ev-go" data-ev="go" data-autofocus>${best <= 3 ? 'Wonderful!' : 'Thanks!'}</button>${best <= 3 && keys.some(k => o.res[k] && (o.res[k].gifts || []).some(g => g.av)) ? '<button type="button" class="secondary-btn" data-ev="avatar">Wear my trophy</button>' : ''}</div>`;
  }

  function open(m = 'week', from) {
    if (!api || (api.canUse && !api.canUse())) return false;
    const o = st(), E = Events.current();
    mode = m;
    const card = $('#m-event .card'), body = $('#ev-body');
    let fxKind = E.e.fx, cols = E.e.c;
    if (mode === 'results') {
      shownKeys = o.show.slice();
      if (!shownKeys.length) return false;
      const first = Events.at(Events.idStart(shownKeys[0].slice(0, 8)));
      cols = first.e.c; fxKind = 'fireworks';
      body.innerHTML = resultsHTML(shownKeys);
    } else body.innerHTML = weekHTML(E);
    card.style.setProperty('--evd', cols[0]); card.style.setProperty('--ev', cols[1]);
    card.dataset.fx = fxKind;
    card.classList.toggle('holiday', mode === 'week' && E.holiday);
    card.classList.remove('play'); void card.offsetWidth; card.classList.add('play');
    api.openModal('#m-event', from || ($('#btn-event') && !$('#btn-event').hidden ? $('#btn-event') : null));
    setTimeout(() => { if (isOpen()) drawThumbs(body); }, 60);
    if (fxRun) fxRun.stop();
    fxRun = weather($('#m-event .ev-fx'), fxKind, cols);
    api.play('unlock');
    setTimeout(() => { if (isOpen()) api.play('badge', mode === 'results' ? 5 : E.holiday ? 5 : 3); }, 650);
    if (mode === 'week') { o.seen = E.wk; api.persist(); held = []; }
    else { o.show = o.show.filter(k => !shownKeys.includes(k)); api.persist(); }
    dot();
    return true;
  }
  function onClosed() {
    if (fxRun) { fxRun.stop(); fxRun = null; }
    // (no card follows: one card on arriving, and a card still waiting shows on a later one)
  }
  /* Offered at a calm moment: the week's card once a week, results once. Arriving shows one card at
     most (api.mayGreet, see arrival in js/game.js): a cup's results first, as they carry prizes, and the
     week's card on a later arrival, the medallion glowing meanwhile. Results that come in while you
     play are news of the moment, and show at the next calm moment whatever came before. */
  let offerT = 0;
  function offer(delay = 1400, m) {
    clearTimeout(offerT);
    offerT = setTimeout(() => {
      if (!api) return;
      const want = m || (waitingResults() ? 'results' : waitingWeek() ? 'week' : null);
      if (want === 'week' && !api.mayGreet()) { const h = held; held = []; h.forEach(cupWord); return; }
      if (!want) return;
      if (api.busy()) { offer(2000, m); return; }
      if (open(want)) api.greeted();
    }, delay);
  }
  const waiting = () => waitingWeek() || waitingResults();
  // today's tasks are new and not yet looked at
  const newDay = () => { const D = Events.daily(); return !!D && D.list.length > 0 && !D.seen && !D.allDone; };

  /* ================= The medallion ================= */
  function medal() {
    const b = $('#btn-event');
    if (!b || !api) return;
    const E = Events.current(), o = st(), k = emblem(E);
    const fresh = waitingWeek() || waitingResults() || (o && o.peek > 0) || newDay();
    b.hidden = false;
    b.style.setProperty('--ev', E.e.c[1]); b.style.setProperty('--evd', E.e.c[0]);
    b.classList.toggle('holiday', E.holiday);
    b.classList.toggle('soon', wrapping(E));
    b.classList.toggle('notify', !!fresh);
    if (fresh) b.dataset.glow = 'event'; else delete b.dataset.glow;
    const sig = `${E.id}|${k}`;
    if (b.dataset.sig !== sig) { b.querySelector('.evm-ico').innerHTML = ICO[k] || ICO.star; b.dataset.sig = sig; }
    b.querySelector('.evm-left').textContent = shortLeft(E.end);
    b.setAttribute('aria-label', `This week: ${E.e.name}, ${leftText(E.end)} left${fresh ? ', with news' : ''}. Open the Lodge's Events page`);
  }
  function dot() {
    medal();
    const t = document.querySelector('#lodge-pages [data-page="events"]'), o = st();
    if (t) t.classList.toggle('has-new', waitingResults() || !!(o && o.peek > 0) || newDay());
  }

  /* ================= Toasts: a task done, a new best ================= */
  function queue(text, color, sound, ms = 4200, go = 'lodge:events') {
    toastQ.push({ text, color, sound, ms, go });
    flush();
  }
  function flush() {
    clearTimeout(qT);
    if (!toastQ.length || !api) return;
    if (api.busyToast()) { qT = setTimeout(flush, 1200); return; }
    const t = toastQ.shift();
    // (tapped: the Lodge's Events page, where the tasks and standings are)
    api.toast(t.text, t.color, t.ms, { go: t.go });
    if (t.sound) api.play(...t.sound);
    if (toastQ.length) qT = setTimeout(flush, 1400);
  }
  function taskDone(d) {
    const E = Events.current(), o = st();
    if (!lodgeOpen()) o.peek = (o.peek || 0) + 1;
    const g = Events.giftWords(d.gift || {}, true);
    /* on the Events page the tick says it; anywhere else the toast waits for the water */
    if (lodgeOpen()) api.play(...(d.all ? ['badge', d.daily ? 4 : 5] : ['coin']));
    else if (d.daily && d.all) queue(`All of today's tasks done!${g ? ` You've won ${g}.` : ''}`, DAY_C, ['badge', 4], 5600);
    else if (d.daily) queue(`Today's task done: ${d.text}.${g ? ` You've won ${g}.` : ''}`, DAY_C, ['coin']);
    else if (d.all) queue(`${E.e.name}: every task done!${g ? ` You've won ${g}.` : ''}`, E.e.c[1], ['badge', 5], 6200);
    else queue(`Task done: ${d.text}.${g ? ` You've won ${g}.` : ''}`, E.e.c[1], ['coin']);
    api.flashWallet();
    if (d.gift && d.gift.av) api.avatarNews();
    dot();
    if (lodgeOpen()) render();
  }
  /* A cup you entered has closed (js/events.js says so once a session): when your result arrives, or
     what stands in its way. Tapped: the Lodge's Events page (or the cloud sheet, to sign in). */
  // closes the week's card is about to tell of (said as messages after all if it can't show now)
  let held = [];
  function cupClosed(x) {
    // the week's over: its new card (about to show, or showing) says so, so it comes now instead (a
    // message still offers signing in, which a tap on it opens)
    const showing = isOpen() && mode === 'week', due = !showing && waitingWeek() && api.mayGreet();
    if (due && !isOpen()) offer(1200);
    if ((showing || due) && x.how === 'in') { if (due) held.push(x); dot(); if (lodgeOpen()) render(); return; }
    cupWord(x);
  }
  function cupWord(x) {
    const E = Events.at(Events.idStart(x.key.slice(0, 8))), name = cap(Events.cupName(x.part));
    if (x.how === 'in') queue(`${name} has closed! Your place and prizes arrive ${soonText(x.due)}.`, E.e.c[1], ['select'], 6200);
    else if (x.how === 'signin') queue(`${name} has closed! Sign in to see where you finished.`, E.e.c[1], ['select'], 6200, 'cloud');
    else queue(`${name} has closed. Your best never reached the cloud's standings, so it can't place this time.`, E.e.c[1], null, 6200);
    dot();
    if (lodgeOpen()) render();
  }
  function cupBest(x) {
    const p = x.part, E = Events.current();
    const v = valText(p, x.val);
    queue(`${x.prev == null ? 'Entered' : 'A new best in'} ${mid(Events.cupName(p))}: ${SPECIES[x.fish.id].name}, ${v}${typeof Sync !== 'undefined' && !Sync.uid && Sync.enabled ? ' (sign in to put it on the standings)' : ''}`, E.e.c[1], ['select']);
    if (lodgeOpen()) render();
  }

  /* ================= The Lodge's Events page ================= */
  let lodgeEl = null, bannerFx = null, standing = {};
  const lodgeOpen = () => !!lodgeEl && !lodgeEl.hidden && typeof Social !== 'undefined' && !$('#m-board').hidden;
  function tasksHTML(E) {
    const T = Events.tasks(E);
    if (!T.length) return '';
    return T.map(t => `<div class="ev-tasks${t.live ? '' : ' later'}">
      ${t.live ? '' : `<p class="ev-note">${ico('clock')}These open ${days(t.part).replace(/[()]/g, '').trim() || 'later this week'}.</p>`}
      <ul>${t.list.map(S => `<li class="${S.done ? 'done' : ''}"><i class="ev-tick" aria-hidden="true">${S.done ? ICO.check : ''}</i>
        <span class="ev-task"><b>${esc(S.text)}</b><small>${esc(cap(Events.giftWords(S.gift || {}, true, true)))}</small>
        <span class="ev-bar" aria-hidden="true"><i style="width:${Math.round((S.have / S.n) * 100)}%"></i></span></span>
        <em>${fmt(S.have)}/${fmt(S.n)}</em></li>`).join('')}</ul>
      ${t.all ? `<p class="ev-all${t.allDone ? ' done' : ''}">${t.all.av ? Avatars.html(t.all.av, 'av-xs') : ico('star')}<span>${t.allDone ? '<b>All done!</b> ' : `<b>Do all ${t.list.length}:</b> `}${esc(Events.giftWords(t.all, true))}</span></p>` : ''}
    </div>`).join('');
  }
  // today's tasks: three small ones, gone at midnight
  const DAY_C = '#f2c46b';
  function dailyHTML() {
    const D = Events.daily();
    if (!D || !D.list.length) return '';
    const row = S => `<li class="${S.done ? 'done' : ''}"><i class="ev-tick" aria-hidden="true">${S.done ? ICO.check : ''}</i>
        <span class="ev-task"><b>${esc(S.text)}</b><small>${S.hint ? `${esc(S.hint)} · ` : ''}${esc(cap(Events.giftWords(S.gift || {}, true, true)))}</small>
        <span class="ev-bar" aria-hidden="true"><i style="width:${Math.round((S.have / S.n) * 100)}%"></i></span></span>
        <em>${fmt(S.have)}/${fmt(S.n)}</em></li>`;
    return `<section class="ev-sec ev-today">
      <h4 class="ev-h">${ico('sun')}<span>Today's tasks</span><small class="ev-h-left">${D.allDone ? 'New ones in' : 'Ends in'} <b data-day-left>${leftText(D.ends)}</b></small></h4>
      <div class="ev-tasks daily"><ul>${D.list.map(row).join('')}</ul>
        <p class="ev-all${D.allDone ? ' done' : ''}">${ico('star')}<span>${D.allDone ? '<b>All done for today!</b> ' : `<b>Do all ${D.list.length}:</b> `}${esc(Events.giftWords(D.bonus || {}, true))}</span></p>
      </div></section>`;
  }
  function cupHTML(E, p) {
    const o = st(), mine = Events.best(p.key), P = prizeOf(p), S = standing[p.key];
    const signedIn = typeof Sync !== 'undefined' && !!Sync.uid, cloud = typeof Sync !== 'undefined' && Sync.enabled;
    const rows = S && S.top ? S.top.map((r, i) => `<li class="${signedIn && r.uid === Sync.uid ? 'me' : ''}${i < 3 ? ` pd-${i + 1}` : ''}"><i>${i + 1}</i>${Avatars.html(Avatars.of(r), 'av-row')}<b>${esc(r.name || 'An angler')}</b><small>${SPECIES[r.id] ? esc(SPECIES[r.id].name) : ''}</small><em>${valText(p, r.val)}</em></li>`).join('') : '';
    const meRow = mine && S && S.rank > S.top.length ? `<li class="me gap"><i>${fmt(S.rank)}</i>${Avatars.html(Avatars.mine(), 'av-row')}<b>You${S.inCloud ? '' : ' (not sent yet)'}</b><small>${esc(SPECIES[mine.id].name)}</small><em>${valText(p, mine.val)}</em></li>` : '';
    const state = !live(p) ? (Events.now() < p.from ? `Opens ${dayName(p.from)}.` : o.res[p.key] ? 'Closed.' : `Closed: results ${soonText(p.to + Events.WAIT)}.`) : `Closes in ${leftText(p.to)}.`;
    const prizes = P.places.map((g, i) => `<li><b class="medal m${i + 1}">${PLACE[i]}</b><span>${esc(Events.giftWords(g, false, true))}${g.av || p.av ? ` ${Avatars.html(g.av || p.av, 'av-xs')}` : ''}</span></li>`).join('');
    return `<section class="ev-cup" data-cup="${p.key}">
      <h4>${ico('cup')}<span>${esc(Events.cupName(p))}</span><small>${state}</small></h4>
      <p class="ev-cup-rules">${esc(cupText(p)[1])}</p>
      <div class="ev-mine">${mine ? `<span>Your best: <b>${esc(SPECIES[mine.id].name)}</b>, ${valText(p, mine.val)}</span>${S && S.rank ? `<span class="ev-place">${ordinal(S.rank)} of ${fmt(Math.max(S.count, S.rank))}</span>` : ''}` : '<span>No entry yet: catch one to enter.</span>'}</div>
      ${cloud && !signedIn ? '<p class="ev-note">Sign in (Account, on the wheel) to enter the cloud standings. Your best is kept either way.</p>' : ''}
      ${rows ? `<ol class="ev-stand">${rows}${meRow}</ol>` : cloud ? `<p class="ev-note">${S === null ? "The standings can't be reached just now." : S && !S.count ? 'No entries yet: the cup is wide open!' : 'Loading the standings…'}</p>` : ''}
      <ul class="ev-prizes">${prizes}<li class="entry"><b>All</b><span>${esc(Events.giftWords(P.entry, false, true))} for taking part</span></li></ul>
    </section>`;
  }
  const live = p => Events.live(p);
  function othersHTML(E) {
    const rest = E.parts.filter(p => p.k !== 'tasks' && p.k !== 'cup');
    if (!rest.length) return '';
    return `<ul class="ev-tiles compact">${rest.map((p, i) => { const [k, title, text] = partInfo(p); return `<li class="ev-tile k-${k}${live(p) ? '' : ' later'}" style="--i:${i}">${p.k === 'guest' ? fishThumb(p.fish) : ico(k)}<span><b>${esc(title)}</b><small>${esc(text)}</small></span></li>`; }).join('')}</ul>`;
  }
  function comingHTML() {
    return Events.upcoming(4).map((E, i) => `<li class="ev-next${E.holiday ? ' holiday' : ''}" style="--ev:${E.e.c[1]};--evd:${E.e.c[0]}">
      <span class="ev-next-when">${i === 0 ? 'Next week' : `In ${i + 1} weeks`}<small>${span(E)}</small></span>
      <span class="ev-next-what">${E.e.tag ? `<small>${esc(E.e.tag)}</small>` : ''}<b>${esc(E.e.name)}</b>
        <span class="ev-chips">${chips(E).map(([k, t]) => `<i class="ev-chip">${ICO[k] || ICO.star}${esc(t)}</i>`).join('')}</span></span>
      ${E.parts.some(p => p.k === 'guest') ? fishThumb(E.parts.find(p => p.k === 'guest').fish).replace('class="ev-fish"', 'class="ev-fish dark" data-dark="1"') : ''}
    </li>`).join('');
  }
  function lastHTML() {
    const o = st(), E = Events.past(1)[0];
    const keys = Object.keys(o.res).filter(k => k.slice(0, 8) === E.wk);
    const h = o.hist.find(x => x.wk === E.wk);
    const cups = keys.map(k => { const R = o.res[k], p = Events.cupPart(k); if (!p || !R || R.gone) return ''; return `<li>${ico('cup')}<span><b>${esc(Events.cupName(p))}</b>${R.local ? 'Not entered in the cloud' : `${ordinal(R.rank)} of ${fmt(R.n || R.rank)}`}</span>${R.rank && R.rank <= 3 ? `<b class="medal m${R.rank}">${PLACE[R.rank - 1]}</b>` : ''}</li>`; }).join('');
    const pend = Object.keys(o.cups).filter(k => k.slice(0, 8) === E.wk && !o.res[k]).length;
    // (plain here: this list sets a bold word on a line of its own)
    const when = pendText(Events.closed().filter(x => x.key.slice(0, 8) === E.wk)).replace(/<\/?b>/g, '');
    return `<div class="ev-last" style="--ev:${E.e.c[1]};--evd:${E.e.c[0]}"><p><b>${esc(E.e.name)}</b> <small>${span(E)}</small></p>
      <ul>${cups}${pend ? `<li>${ico('clock')}<span>${when || `${pend === 1 ? 'A result is' : `${pend} results are`} on the way.`}</span></li>` : ''}${h ? `<li>${ico('tasks')}<span>${h.done ? `${h.done} ${h.done === 1 ? 'task' : 'tasks'} done` : 'No tasks done'}</span></li>` : ''}
      ${!cups && !pend && !h ? `<li>${ico('star')}<span>You weren't fishing that week.</span></li>` : ''}</ul></div>`;
  }
  function trophiesHTML() {
    const o = st(), got = Avatars.EVENT.filter(a => o.avs.includes(a.id));
    return `<div class="ev-trophies"><span class="ev-av-row">${got.length ? got.map(a => Avatars.html(a.id, 'av-row')).join('') : Avatars.locked(7, 'av-row')}</span>
      <span><b>${got.length} of ${Avatars.EVENT.length}</b> festival and tournament avatars won</span>
      <button type="button" class="secondary-btn" data-ev="avatar">${got.length ? 'Wear one' : 'See them'}</button></div>`;
  }
  function render() {
    if (!lodgeEl || !api) return;
    const E = Events.current(), cups = E.parts.filter(p => p.k === 'cup');
    lodgeEl.innerHTML = `<section class="ev-banner${E.holiday ? ' holiday' : ''}${wrapping(E) ? ' soon' : ''}" style="--ev:${E.e.c[1]};--evd:${E.e.c[0]}">
        <canvas class="ev-fx" aria-hidden="true"></canvas>
        <div class="ev-banner-in"><small>${E.e.tag ? esc(E.e.tag) : 'This week'} · ${span(E)}</small><h3>${esc(E.e.name)}</h3><p>${esc(E.e.blurb || '')}</p>
        <p class="ev-left${wrapping(E) ? ' soon' : ''}">${ico('clock')}<span>${wrapping(E) ? 'Wrapping up: ' : 'Ends in '}<b data-ev-left>${leftText(E.end)}</b>${wrapping(E) ? ' left' : ''}</span></p>
        <button type="button" class="text-btn" data-ev="card">See the week's card</button></div>
      </section>
      ${dailyHTML()}
      ${Events.tasks(E).length ? `<section class="ev-sec"><h4 class="ev-h">${ico('tasks')}This week's tasks</h4>${tasksHTML(E)}</section>` : ''}
      ${cups.length ? `<section class="ev-sec"><h4 class="ev-h">${ico('cup')}${cups.length === 1 ? 'Tournament' : 'Tournaments'}</h4>${cups.map(p => cupHTML(E, p)).join('')}</section>` : ''}
      ${othersHTML(E) ? `<section class="ev-sec"><h4 class="ev-h">${ico('boost')}Also this week</h4>${othersHTML(E)}</section>` : ''}
      <section class="ev-sec"><h4 class="ev-h">${ico('clock')}Coming up</h4><ul class="ev-coming">${comingHTML()}</ul></section>
      <section class="ev-sec"><h4 class="ev-h">${ico('star')}Last week</h4>${lastHTML()}</section>
      <section class="ev-sec">${trophiesHTML()}</section>`;
    setTimeout(() => { if (lodgeEl) drawThumbs(lodgeEl); }, 30);
    if (bannerFx) bannerFx.stop();
    const c = lodgeEl.querySelector('.ev-banner .ev-fx');
    bannerFx = c ? weather(c, E.e.fx, E.e.c, 0.55) : null;
  }
  // the standings of this week's cups, fetched as the page opens (and now and then while it is open)
  async function fetchStandings(fresh) {
    const E = Events.current();
    for (const p of E.parts.filter(q => q.k === 'cup')) {
      try { standing[p.key] = await Events.standings(p.key, 10, fresh); } catch (e) { standing[p.key] = null; }
    }
    if (lodgeOpen()) render();
  }
  let pageT = 0;
  function show(el) {
    lodgeEl = el;
    const o = st();
    if (o && o.peek) { o.peek = 0; api.persist(); }
    render();
    Events.seeDay();
    medal();
    dot();
    fetchStandings(false);
    clearInterval(pageT);
    pageT = setInterval(() => { if (!lodgeOpen()) { clearInterval(pageT); if (bannerFx) { bannerFx.stop(); bannerFx = null; } return; } fetchStandings(true); }, 60000);
  }
  function hide() { if (bannerFx) { bannerFx.stop(); bannerFx = null; } clearInterval(pageT); }

  /* ================= The journal's festival fish ================= */
  function journalHTML(save, kgText) {
    const ids = FEST_ORDER.filter(id => SPECIES[id]);
    const n = ids.filter(id => save.caught[id]).length;
    return { n, total: ids.length, cards: ids.map(id => {
      const rec = save.caught[id], sp = SPECIES[id], e = Events.byId(sp.ev);
      return { id, rec, html: `<canvas data-fish="${id}" data-known="${rec ? 1 : 0}" aria-hidden="true"></canvas>
          <span class="jname">${rec ? esc(sp.name) : '???'}</span>
          <span class="jmeta">${rec ? `×${fmt(rec.n)} · ${kgText(rec.best || 0)}${rec.len ? ` · ${Math.round(rec.len)} cm` : ''}` : `Comes with ${esc(e ? mid(e.name) : 'a festival')}`}</span>` };
    }) };
  }

  /* ================= Clicks ================= */
  function onClick(e) {
    const b = e.target.closest('[data-ev]');
    if (!b) return;
    const k = b.dataset.ev;
    if (k === 'go') { api.closeModal('#m-event'); return; }
    if (k === 'lodge') { api.closeModal('#m-event', true); api.play('click'); setTimeout(() => api.openLodge('events'), 320); return; }
    if (k === 'avatar') { if (isOpen()) api.closeModal('#m-event', true); api.play('click'); setTimeout(() => Avatars.open(), isOpen() ? 320 : 0); return; }
    if (k === 'card') { api.play('click'); open('week', b); }
  }

  // every half a minute: the countdowns, the medallion, and a new week arriving while you play
  function tick() {
    if (!api) return;
    const E = Events.current();
    document.querySelectorAll('[data-ev-left]').forEach(el => { el.textContent = leftText(E.end); });
    const D = Events.daily();
    document.querySelectorAll('[data-day-left]').forEach(el => { el.textContent = D ? leftText(D.ends) : ''; });
    if (D && lastDay && lastDay !== D.day && lodgeOpen()) { render(); Events.seeDay(); }
    lastDay = D ? D.day : null;
    dot();
    if (lastWk && lastWk !== E.wk) { lastWk = E.wk; offer(1500); if (lodgeOpen()) render(); }
    lastWk = E.wk;
  }

  function init(a) {
    api = a;
    $('#m-event').addEventListener('click', onClick);
    const lp = $('#lodge-events');
    if (lp) lp.addEventListener('click', onClick);
    lastWk = Events.current().wk;
    medal();
    $('#btn-event').addEventListener('click', () => { api.play('open'); if (waitingResults()) open('results'); else if (waitingWeek()) open('week'); else api.openLodge('events'); });
    setInterval(tick, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); offer(1200); } });
  }

  return {
    init, open, offer, onClosed, waiting, dot, medal, taskDone, cupBest, cupClosed, whenText, avWhen, show, hide, render, journalHTML,
    refresh: () => { dot(); if (lodgeOpen()) render(); },
    results: () => { dot(); offer(1600, 'results'); },
    get isOpen() { return isOpen(); },
    _weather: weather,
  };
})();
