/* Tidesong — the Lodge Marketplace (#lodge-market): trading with other anglers, on js/trade.js.

   Four lists across the top: the Board (every offer open to everyone, searchable by what is in it, its
   rarity, shimmer, or the angler, and sorted as you like), For you (offers friends have sent you,
   counter-offers among them), Your offers (with how many of your twenty are out) and History (trades
   done, and offers that came back). "New offer" opens the composer.

   Every offer is shown the same way: what changes hands on each side, each thing with its picture and
   its worth in Moonpearls, both sides added up, and a balance between them saying who comes out ahead
   and by how much (a fish asked for by description is an estimate, marked ≈). Opening one shows it in
   full from your side of it ("You get", "You give") with what you'd do: accept (choosing which of your
   fish to send for each fish it asks for), counter, or decline; or for one of yours, change it, renew
   it, or take it down. Anything in the way (not enough Moonpearls, no room in your tanks, a fish with a
   Moonlily in bloom) is said plainly before you try.

   The composer: who it is for (everyone, or a friend), what you give and what you ask for (each added
   from a picker of your things, or of everything there is: fish by kind, rarity and shimmer, or one
   particular fish from a friend's aquarium), how long it lasts and a note, with the balance kept up to
   date as you go. Amounts change in place. */
'use strict';
const Market = (() => {
  let api = null, root = null, on = false;
  let view = 'board', from = 'board', cur = null, curDoc = null, picks = {}, armed = '', armT = 0, flash = null, working = false;
  let draft = null, pickSide = 'give', pickCat = 'fish', pickQ = '', spec = null, theirs = null, theirsFor = '';
  const filt = { q: '', mode: 'all', rar: '', shiny: false, friends: false, sort: 'new', n: 30 };
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const pearls = n => `<span class="pearl" aria-hidden="true"></span>${fmt(n)}`;
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICO = {
    swap: svg('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    back: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    search: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'),
    x: svg('<path d="M7 7l10 10M17 7 7 17"/>'),
    tick: svg('<path d="m5.5 12.5 4 4 9-9"/>'),
    fish: svg('<path d="M3 12c2.6-4 7.6-5.2 11.4-2L18 7v10l-3.6-3c-3.8 3.2-8.8 2-11.4-2z"/><circle cx="7.4" cy="11.4" r=".9"/>'),
    clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'),
    stall: svg('<path d="M4 10.5 5.5 5h13L20 10.5"/><path d="M4 10.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5S20 11.9 20 10.5"/><path d="M5.5 13v6.5h13V13M10 19.5v-4h4v4"/>'),
    gift: svg('<rect x="4" y="10" width="16" height="10" rx="1.5"/><path d="M3 7.5h18V10H3zM12 7.5V20"/><path d="M12 7.5c-1.5-3.5-5.5-4-5.5-1.6 0 1.6 3 1.6 5.5 1.6zM12 7.5c1.5-3.5 5.5-4 5.5-1.6 0 1.6-3 1.6-5.5 1.6z"/>'),
    edit: svg('<path d="M15.5 5.5l3 3L9 18H6v-3z"/><path d="M13.5 7.5l3 3"/>'),
    lock: svg('<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
  };
  const RAR_IDS = ['common', 'rare', 'epic', 'legendary', 'extreme'];
  const CATS = [['fish', 'Fish'], ['p', 'Moonpearls'], ['b', 'Bait'], ['l', 'Moonlilies'], ['g', 'Gear'], ['d', 'Decorations']];
  const KIND_NAME = { rods: 'Rods', bobbers: 'Bobbers', lines: 'Lines' };
  const me = () => Trade.uid;
  const friends = () => (typeof Social !== 'undefined' ? Social.friends.filter(f => f.uid) : []);
  const friendUids = () => new Set(friends().map(f => f.uid));
  const isFriend = u => friendUids().has(u);

  /* ================= Pieces ================= */
  function left(ms) {
    if (ms <= 0) return 'ended';
    const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
    if (d >= 1) return `${d} day${d > 1 ? 's' : ''}${h % 24 ? ` ${h % 24} h` : ''} left`;
    if (h >= 1) return `${h} h ${m % 60} min left`;
    return `${Math.max(1, m)} min left`;
  }
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24);
    return d === 1 ? 'yesterday' : `${d} days ago`;
  }
  const avOf = (av, name, cls = 'av-row') => Avatars.html(Avatars.of({ av, name }), cls);
  // an item's picture (painted once it is on the page: paint())
  // A kind of fish you haven't caught yet is drawn as its outline, as the journal draws it: in the list
  // to ask for (it.sil), and wherever an offer describes one. A particular fish (on offer, or in a
  // friend's aquarium) is a real fish you are looking at, so it is drawn as itself.
  const unseen = id => !!(api && SPECIES[id] && !api.getSave().caught[id]);
  function art(it, cls = '') {
    const c = `mk-art ${cls}`;
    switch (it.k) {
      case 'f': return `<canvas class="${c} fish" data-fish="${esc(it.i)}" data-v="${it.v | 0}"${it.sil && unseen(it.i) ? ' data-sil="1"' : ''} aria-hidden="true"></canvas>`;
      case 'fs': return it.i && SPECIES[it.i] ? `<span class="${c} ask"><canvas class="fish" data-fish="${esc(it.i)}" data-v="${it.sh === 9 ? 1 : it.sh | 0}"${(!it.u || it.sil) && unseen(it.i) ? ' data-sil="1"' : ''} aria-hidden="true"></canvas>${it.u ? '' : '<i>?</i>'}</span>`
        : `<span class="${c} any r-${it.r || 'all'}" aria-hidden="true">${ICO.fish}<i>?</i></span>`;
      case 'p': return `<span class="${c} pearls" aria-hidden="true"><span class="pearl"></span></span>`;
      case 'b': return `<canvas class="${c} bait" data-bait="${esc(it.id)}" aria-hidden="true"></canvas>`;
      case 'l': return `<canvas class="${c} lily" data-lily="1" aria-hidden="true"></canvas>`;
      case 'g': return `<canvas class="${c} gear" data-gear="${esc(it.s)}" data-id="${esc(it.id)}"${it.sc ? ' data-worn="1"' : ''} aria-hidden="true"></canvas>`;
      case 'd': return `<canvas class="${c} deco" data-deco="${esc(it.id)}" aria-hidden="true"></canvas>`;
    }
    return '';
  }
  function paint(el = root) {
    if (!el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.querySelectorAll('canvas').forEach(c => {
      if (c.dataset.done) return;
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      const box = c.closest('.mk-browse');
      if (box) { const r = c.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.bottom < b.top - 120 || r.top > b.bottom + 120) return; }
      try {
        if (c.dataset.fish) {
          if (!SPECIES[c.dataset.fish]) return;
          c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
          const x = c.getContext('2d');
          if (c.dataset.sil) {
            // (its outline only, in the journal's moonlit grey)
            FishArt.drawFitted(x, c.dataset.fish, 0.6, c.width / 2, c.height / 2, c.width * 0.92, c.height * 0.9);
            x.globalCompositeOperation = 'source-in';
            x.fillStyle = 'rgba(150,175,200,0.24)'; x.fillRect(0, 0, c.width, c.height);
            x.globalCompositeOperation = 'source-over';
          } else x.drawImage(FishGL.render(c.dataset.fish, 0.6, w * dpr, h * dpr, { still: true, fit: 0.96, v: +(c.dataset.v || 0) }), 0, 0);
        } else if (c.dataset.bait) Gear.preview(c, 'bait', c.dataset.bait, 0.8, dpr);
        else if (c.dataset.gear) Gear.preview(c, c.dataset.gear, c.dataset.id, 1.1, dpr, !!c.dataset.worn);
        else if (c.dataset.deco) Deco.preview(c, c.dataset.deco, 0.8);
        else if (c.dataset.lily) Tank.lilyPreview(c, 1.4);
        c.dataset.done = '1';
      } catch (e) { /* a picture is never worth an error */ }
    });
  }
  // a thing in a list: its picture, name, what it is, and what it is worth
  // (a particular fish asked for is one of yours, or one of theirs, by which side you are on; a piece of
  // gear coming to you that you have already is worth half to you, as Moonpearls: Trade.worthIn)
  function row(it, extra = '', cls = '', whose = 'Their', inc = false) {
    const D = Trade.describe(it), est = it.k === 'fs' && !it.u, dup = inc && Trade.dupe(it);
    const val = dup ? `<s class="was">${fmt(Trade.worth(it))}</s>${pearls(Trade.worthIn(it))}` : `${est ? '<i>≈</i>' : ''}${pearls(Trade.worth(it))}`;
    return `<li class="mk-row k-${it.k}${D.rarity ? ` r-${D.rarity}` : ''}${D.scuffed ? ' scuffed' : ''}${dup ? ' dup' : ''} ${cls}">${art(it)}<span class="mk-row-main"><b>${esc(D.name)}${D.shimmer ? `<em class="tag shiny">✨ ${esc(D.shimmer)}</em>` : ''}${D.scuffed ? '<em class="tag scuffed">Scuffed</em>' : ''}${dup ? '<em class="tag dup">You have one</em>' : ''}</b><small>${D.one ? `${whose} fish · ` : ''}${esc(D.sub)}${dup ? ' · half its worth comes instead' : ''}</small></span><span class="mk-val">${val}</span>${extra}</li>`;
  }
  // the same, small, for a card in a list
  function chip(it, inc) {
    const D = Trade.describe(it), dup = inc === true && Trade.dupe(it);
    const name = it.k === 'p' ? fmt(it.n) : it.k === 'fs' && D.any ? D.name.replace(/^Any /, 'Any ') : D.name;
    return `<li class="mk-chip k-${it.k}${D.rarity ? ` r-${D.rarity}` : ''}${D.scuffed ? ' scuffed' : ''}">${art(it, 'sm')}<span>${esc(name)}</span>${D.shimmer ? '<em aria-label="shimmering">✨</em>' : ''}${D.scuffed ? '<em class="scuff" aria-label="scuffed">Scuffed</em>' : ''}${dup ? '<em class="dup" aria-label="you have one: half its worth comes instead">Half</em>' : ''}</li>`;
  }
  // who comes out ahead, and by how much: get is what you'd have, give what you'd hand over
  function scale(get, give, est, mine) {
    const diff = get - give, big = Math.max(get, give, 1), all = get + give || 1;
    const even = Math.abs(diff) <= big * 0.05;
    const word = even ? 'An even trade' : diff > 0 ? `You come out ${pearls(diff)} ahead` : `You give ${pearls(-diff)} more than you get`;
    return `<div class="mk-scale ${even ? 'even' : diff > 0 ? 'up' : 'down'}" role="img" aria-label="${esc(`You give ${fmt(give)} Moonpearls' worth and get ${fmt(get)}`)}">
      <div class="mk-bar"><i class="give" style="width:${(give / all * 100).toFixed(1)}%"></i><i class="get"></i></div>
      <div class="mk-scale-txt"><span>You give ${pearls(give)}</span><b>${est ? '≈ ' : ''}${word}</b><span>You get ${pearls(get)}</span></div></div>`;
  }
  // a short word on how an offer weighs up, from your side of it
  function deal(get, give, est) {
    const diff = get - give, big = Math.max(get, give, 1);
    if (Math.abs(diff) <= big * 0.05) return `<span class="mk-deal even">${est ? '≈ ' : ''}Even trade</span>`;
    return diff > 0 ? `<span class="mk-deal up">${est ? '≈ ' : ''}+${pearls(diff)} for you</span>` : `<span class="mk-deal down">${est ? '≈ ' : ''}−${pearls(-diff)} for you</span>`;
  }

  /* ================= The offers, from your side ================= */
  // an offer of yours, as your save has it, with what the cloud says of it
  function mineDocs() {
    const out = [], cloud = new Map(Trade.offersMine().map(d => [d.id, d])), M = Trade.mine;
    for (const id in M) {
      const m = M[id], c = cloud.get(id);
      out.push({ id, n: m.n, f: me(), fn: Board.angler.name, fa: Avatars.forCloud() || '', to: m.to, tn: m.tn, st: c && c.n === m.n ? c.st : 'open', c: m.c, d: m.d, ver: m.ver,
        give: m.give, want: m.want, note: m.note, re: m.re, bn: c && c.bn, posting: !m.w, mine: true, ed: !!m.ed });
    }
    return out.sort((a, b) => b.c - a.c);
  }
  function find(id) {
    return mineDocs().find(d => d.id === id) || Trade.offersToMe().find(d => d.id === id) || Trade.board.find(d => d.id === id) || null;
  }
  const relation = d => (d.mine || d.f === me() ? 'mine' : d.to && d.to === me() ? 'tome' : 'board');
  // what you'd get and give, by your side of it
  const sides = d => (relation(d) === 'mine' ? { get: d.want, give: d.give } : { get: d.give, give: d.want });

  function card(d) {
    const rel = relation(d), S = sides(d), get = Trade.totalIn(S.get), give = Trade.total(S.give);
    const est = Trade.rough(d.want), counter = rel === 'tome' && Trade.counterOf(d);
    const tag = rel === 'mine' ? '<span class="mk-tag mine">Yours</span>' : counter ? '<span class="mk-tag counter">Counter-offer</span>' : rel === 'tome' ? `<span class="mk-tag tome">${d.want.length ? 'For you' : 'A gift'}</span>` : isFriend(d.f) ? '<span class="mk-tag friend">Friend</span>' : '';
    const fresh = rel === 'tome' && !Trade.seen(d);
    const status = rel === 'mine' ? mineStatus(d) : left(Trade.ends(d) - Date.now());
    const whoLine = rel === 'mine' ? (d.to ? `for ${esc(d.tn || 'a friend')}` : 'on the board') : rel === 'tome' ? 'to you' : 'on the board';
    return `<li><article class="mk-card ${rel}${fresh ? ' fresh' : ''}" data-mk="open" data-id="${esc(d.id)}" tabindex="0" role="button" aria-label="${esc(`${rel === 'mine' ? 'Your offer' : `Offer from ${d.fn}`}: gives ${Trade.words(d.give)}, ${d.want.length ? `wants ${Trade.words(d.want)}` : 'asks nothing'}`)}">
      <header class="mk-head">${avOf(rel === 'mine' ? Avatars.mine() : d.fa, d.fn)}<span class="mk-who"><b>${esc(rel === 'mine' ? 'Your offer' : d.fn)}</b><small>${whoLine} · ${status}</small></span>${tag}</header>
      <div class="mk-swap">
        <div class="mk-side give"><span class="mk-lbl">${rel === 'mine' ? 'You give' : 'They give'}<b>${pearls(Trade.total(d.give))}</b></span><ul class="mk-chips">${d.give.map(it => chip(it, rel !== 'mine')).join('')}</ul></div>
        <span class="mk-arrow">${ICO.swap}</span>
        <div class="mk-side want"><span class="mk-lbl">${rel === 'mine' ? 'You ask for' : 'They want'}<b>${est ? '≈ ' : ''}${pearls(Trade.total(d.want))}</b></span>${d.want.length ? `<ul class="mk-chips">${d.want.map(it => chip(it, rel === 'mine')).join('')}</ul>` : '<p class="mk-none">Nothing: a gift</p>'}</div>
      </div>
      <footer class="mk-foot">${d.note ? `<q class="mk-note-q">${esc(d.note)}</q>` : '<span></span>'}${deal(get, give, est)}</footer>
    </article></li>`;
  }
  function mineStatus(d) {
    if (d.posting) return 'posting…';
    if (d.st === 'taken' || d.st === 'done') return `accepted by ${esc(d.bn || 'an angler')}: collecting…`;
    if (d.st === 'declined') return 'declined: coming back…';
    if (Trade.expired(d)) return 'ended: coming back…';
    return left(Trade.ends(d) - Date.now());
  }

  /* ================= Searching the board ================= */
  function hay(d) {
    const bits = [d.fn, d.note];
    for (const it of [...d.give, ...d.want]) { const D = Trade.describe(it); bits.push(D.name, D.sub, D.shimmer, D.rarity && RARITIES[D.rarity] ? RARITIES[D.rarity].name : ''); }
    return bits.join(' ').toLowerCase();
  }
  const fishRar = it => (it.k === 'f' ? (SPECIES[it.i] || {}).rarity : it.k === 'fs' ? (it.i ? (SPECIES[it.i] || {}).rarity : it.r) : '');
  const shiny = it => (it.k === 'f' ? it.v > 0 : it.k === 'fs' ? it.sh > 0 : false);
  function boardList() {
    const words = filt.q.toLowerCase().split(/\s+/).filter(Boolean), fr = friendUids(), now = Date.now();
    let list = Trade.board.filter(d => d.st === 'open' && !Trade.expired(d, now));
    list = list.filter(d => {
      const sell = d.give.filter(it => it.k === 'f'), buy = d.want.filter(it => it.k === 'fs');
      const pool = filt.mode === 'selling' ? sell : filt.mode === 'buying' ? buy : [...sell, ...buy];
      if (filt.mode === 'selling' && !sell.length) return false;
      if (filt.mode === 'buying' && !buy.length) return false;
      if (filt.rar && !pool.some(it => fishRar(it) === filt.rar)) return false;
      if (filt.shiny && !pool.some(shiny)) return false;
      if (filt.friends && !fr.has(d.f) && d.f !== me()) return false;
      if (words.length) { const h = hay(d); if (!words.every(w => h.includes(w))) return false; }
      return true;
    });
    const get = d => Trade.total(d.give), want = d => (d.f === me() ? 0 : Trade.total(d.want)), gain = d => (d.f === me() ? Trade.total(d.give) : Trade.totalIn(d.give));
    const by = { new: (a, b) => b.c - a.c, ending: (a, b) => Trade.ends(a) - Trade.ends(b), value: (a, b) => get(b) - get(a), deal: (a, b) => (gain(b) - want(b)) - (gain(a) - want(a)) };
    return list.sort(by[filt.sort] || by.new);
  }

  /* ================= Drawing the page ================= */
  function gate() {
    const w = Trade.why;
    if (w === 'cloud') return '<p class="fr-empty">Trading needs the cloud, which isn’t available here.</p>';
    if (w === 'signin') return `<section class="mk-gate"><span class="mk-gate-ico">${ICO.stall}</span><div><h3>Trade with other anglers</h3><p>Swap fish, Moonpearls, bait, Moonlilies, gear and decorations with friends, or post an offer for everyone on the board. Sign in to start: your things stay safe in the cloud while an offer is out.</p>
      <div class="fr-acts">${Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-mk="signin"')}</div></div></section>`;
    if (w === 'sync') return '<p class="mk-wait">Getting your save in step with the cloud. Trading opens as soon as it is.</p>';
    if (w === 'loading') return '<p class="mk-wait">Opening the Marketplace…</p>';
    return '';
  }
  function top() {
    const inbox = Trade.offersToMe(), n = inbox.filter(d => !Trade.seen(d)).length, used = Trade.slotsUsed, logNew = Trade.log.filter(e => e.new).length;
    const tab = (id, label, extra = '') => `<button type="button" class="mk-vb${view === id || (['offer', 'compose', 'pick'].includes(view) && from === id) ? ' on' : ''}" data-mk="view" data-v="${id}" role="tab" aria-selected="${view === id}">${label}${extra}</button>`;
    return `<div class="mk-top"><nav class="mk-views" role="tablist" aria-label="The Marketplace">
      ${tab('board', 'Board')}${tab('inbox', 'For you', inbox.length ? `<small class="${n ? 'new' : ''}">${inbox.length}</small>` : '')}${tab('mine', 'Your offers', `<small>${used}/${Trade.SLOTS}</small>`)}${tab('history', 'History', logNew ? '<small class="new">' + logNew + '</small>' : '')}
    </nav><button type="button" class="primary-btn mk-new" data-mk="new"${Trade.why ? ' disabled' : ''}>${ICO.plus}New offer</button></div>`;
  }
  function render() {
    if (!root || !on) return;
    const g = gate();
    let body = '';
    if (view === 'offer') body = detail();
    else if (view === 'compose') body = composer();
    else if (view === 'pick') body = picker();
    else if (view === 'board') body = boardView();
    else if (g && view !== 'board') body = g;
    else if (view === 'inbox') body = inboxView();
    else if (view === 'mine') body = mineView();
    else if (view === 'history') body = historyView();
    const lists = !['offer', 'compose', 'pick'].includes(view);
    root.innerHTML = `${lists ? top() : ''}<div class="mk-view" id="mk-view">${body}</div>`;
    after();
  }
  function after() {
    requestAnimationFrame(() => paint());
    if (view === 'inbox') { clearTimeout(after.t); after.t = setTimeout(() => { if (on && view === 'inbox') { Trade.markSeen('inbox'); } }, 1500); }
    if (view === 'history' || view === 'mine') { clearTimeout(after.t); after.t = setTimeout(() => { if (on && (view === 'history' || view === 'mine')) Trade.markSeen('history'); }, 1500); }
  }
  // (the board's results alone, so typing in the search box keeps its place)
  function results() {
    const list = boardList(), shown = list.slice(0, filt.n);
    const loaded = Trade.boardAt > 0;
    let h;
    if (!loaded) h = '<p class="mk-wait">Reading the board…</p>';
    else if (!Trade.board.length) h = `<p class="fr-empty">The board is empty just now. Be the first: post an offer for everyone to see.</p>`;
    else if (!list.length) h = '<p class="fr-empty">No offers match. Try fewer words, or clear the filters.</p>';
    else h = `<p class="mk-count">${list.length === 1 ? 'One offer' : `${list.length} offers`}${filt.q || filt.rar || filt.shiny || filt.friends || filt.mode !== 'all' ? ' match' : ' on the board'}</p><ul class="mk-list">${shown.map(card).join('')}</ul>${list.length > shown.length ? `<button type="button" class="secondary-btn mk-more" data-mk="more">Show more (${list.length - shown.length})</button>` : ''}`;
    return h;
  }
  function boardView() {
    const g = gate();
    const chipB = (k, v, label, onn) => `<button type="button" class="mk-f${onn ? ' on' : ''}" data-mk="f" data-k="${k}" data-val="${v}" aria-pressed="${onn}">${label}</button>`;
    return `${g}
      <section class="mk-search" aria-label="Search the board">
        <label class="mk-q">${ICO.search}<input type="search" id="mk-q" placeholder="Search fish, gear, bait, anglers…" value="${esc(filt.q)}" autocomplete="off" enterkeyhint="search"></label>
        <div class="mk-filters">
          <span class="mk-seg">${chipB('mode', 'all', 'All', filt.mode === 'all')}${chipB('mode', 'selling', 'Selling fish', filt.mode === 'selling')}${chipB('mode', 'buying', 'Buying fish', filt.mode === 'buying')}</span>
          <label class="mk-sort"><span>Sort</span><select id="mk-sort">${[['new', 'Newest'], ['ending', 'Ending soon'], ['value', 'Most valuable'], ['deal', 'Best for you']].map(([v, l]) => `<option value="${v}"${filt.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <div class="mk-filters">
          ${RAR_IDS.map(r => `<button type="button" class="mk-f rar r-${r}${filt.rar === r ? ' on' : ''}" data-mk="f" data-k="rar" data-val="${r}" aria-pressed="${filt.rar === r}">${RARITIES[r].name}</button>`).join('')}
          ${chipB('shiny', '1', '✨ Shimmering', filt.shiny)}${chipB('friends', '1', 'Friends', filt.friends)}
        </div>
      </section>
      <div id="mk-results">${results()}</div>`;
  }
  function inboxView() {
    const list = Trade.offersToMe().sort((a, b) => b.c - a.c);
    if (!list.length) return `<p class="fr-empty">No offers for you just now. When a friend sends you one it appears here (and the Lodge glows). You can send one too: tap New offer and choose a friend.</p>`;
    return `<ul class="mk-list">${list.map(card).join('')}</ul>`;
  }
  function mineView() {
    const list = mineDocs(), used = Trade.slotsUsed;
    const head = `<p class="mk-count">${used ? `${used} of your ${Trade.SLOTS} offers out` : 'No offers out'}. What an offer gives waits here in the Lodge, set aside, until it is accepted, or comes back to you if you take it down or it runs out.</p>`;
    if (!list.length) return `${head}<p class="fr-empty">You have no offers out. <button type="button" class="text-btn" data-mk="new">Make one</button></p>`;
    return `${head}<ul class="mk-list">${list.map(card).join('')}</ul>`;
  }
  function historyView() {
    const L = Trade.log;
    if (!L.length) return '<p class="fr-empty">Trades you make, and offers that come back to you, are kept here.</p>';
    const line = e => {
      const who = esc(e.who || 'an angler');
      const title = e.kind === 'sold' ? `${who} accepted your offer` : e.kind === 'bought' ? `You traded with ${who}` : e.kind === 'declined' ? `${who} declined your offer${e.cr ? ' and sent a counter-offer' : ''}` : e.kind === 'expired' ? 'Your offer ended' : 'You took an offer down';
      const back = ['declined', 'expired', 'back'].includes(e.kind);
      const body = back ? `<p class="mk-h-back">${esc(Trade.words(e.gave))} came back to you.</p>`
        : `<div class="mk-h-swap"><span><small>You gave</small>${e.gave.length ? `<ul class="mk-chips">${e.gave.map(chip).join('')}</ul>` : '<em>nothing</em>'}</span><span><small>You got</small><ul class="mk-chips">${e.got.map(chip).join('')}</ul></span></div>`;
      return `<li class="mk-hist ${e.kind}${e.new ? ' fresh' : ''}"><header><b>${title}</b><small>${ago(e.at)}</small></header>${body}${back && e.kind !== 'back' ? `<div class="mk-acts left"><button type="button" class="secondary-btn" data-mk="again" data-at="${e.at}">Post it again</button>${e.cr ? '<button type="button" class="text-btn" data-mk="view" data-v="inbox">See their counter-offer</button>' : ''}</div>` : ''}</li>`;
    };
    return `<ul class="mk-list">${L.map(line).join('')}</ul>`;
  }

  /* ================= One offer ================= */
  function defaultPicks(d) {
    const p = {}, used = new Set();
    (d.want || []).forEach((w, i) => {
      if (w.k !== 'fs') return;
      // (the least valuable fish that fits, so your best one is never sent by accident)
      const c = Trade.choices(w).filter(r => !used.has(r.uid)).sort((a, b) => (a.value || 0) - (b.value || 0));
      if (c.length) { p[i] = c[0].uid; used.add(c[0].uid); }
    });
    return p;
  }
  const WHY = {
    gone: 'This offer is no longer open.', expired: 'This offer has ended.', own: 'This is your own offer.', notyours: 'This offer is meant for someone else.',
    pick: 'Choose a fish of yours for each fish it asks for.', lack: 'You don’t have everything it asks for.',
    room: 'Your tanks don’t have room for the fish that would come to you (places kept for fish in your other offers count as taken). Sell, release or move a fish, or get another tank.',
    level: 'An heirloom piece in it needs a higher fishing level than yours.', signin: 'Sign in to trade.', cloud: 'Trading needs the cloud.',
    sync: 'Your save is getting in step with the cloud. Try again in a moment.', loading: 'The Marketplace is still opening.', visiting: 'Come home from your friend’s aquarium first.',
    taken: 'Someone else accepted it first.', changed: 'Its maker has just changed it. Take another look.', origtaken: 'Your own offer was accepted by someone else just now, so this counter-offer can’t be.',
    net: 'Couldn’t reach the cloud. Nothing is lost: it will be settled by itself as soon as it can.', refused: 'The cloud turned that down.', busy: 'One moment: still working on the last step.',
    give: 'Add something to give.', want: 'Ask for something in return (or send it to a friend as a gift).', many: `Up to ${8} things on each side.`,
    owned: 'You already have that piece of gear (or it can’t be traded).', starter: 'Starter gear can’t be traded.', slots: `You have ${20} offers out. Take one down to make another.`, days: 'Choose how long it lasts.',
  };
  function detail() {
    const d = curDoc;
    const back = `<button type="button" class="mk-back" data-mk="back">${ICO.back}${from === 'inbox' ? 'For you' : from === 'mine' ? 'Your offers' : from === 'history' ? 'History' : 'The board'}</button>`;
    if (!d) return `${back}<p class="fr-empty">This offer is no longer here: it may have been accepted or taken down.</p>`;
    if (flash && flash.done) return `${back}${doneView(flash)}`;
    const rel = relation(d), S = sides(d), get = Trade.totalIn(S.get), give = Trade.total(S.give), est = Trade.rough(d.want);
    const counter = rel === 'tome' && Trade.counterOf(d);
    const live = rel === 'mine' ? (d.st === 'open' && !d.posting) : (d.st === 'open' && !Trade.expired(d));
    const status = rel === 'mine' ? mineStatus(d) : d.st !== 'open' ? 'no longer open' : left(Trade.ends(d) - Date.now());
    const kind = rel === 'mine' ? (d.to ? `Your offer for ${esc(d.tn || 'a friend')}` : 'Your offer, on the board') : rel === 'tome' ? (counter ? 'A counter-offer to yours' : d.want.length ? 'An offer for you' : 'A gift for you') : 'An offer on the board';
    const whoBtn = rel !== 'mine' && d.fc ? `<button type="button" class="mk-whobtn" data-mk="card" data-code="${esc(d.fc)}">${avOf(d.fa, d.fn, 'av-row')}</button>` : avOf(rel === 'mine' ? Avatars.mine() : d.fa, d.fn, 'av-row');
    let giveRows;
    if (rel === 'mine') giveRows = d.give.map(it => row(it)).join('');
    else giveRows = d.want.map((w, i) => (w.k === 'fs' ? fishChoice(w, i) : row(w))).join('');
    const getRows = (rel === 'mine' ? d.want : d.give).map(it => row(it, '', '', 'Their', true)).join('');
    let acts = '', warn = '';
    if (rel === 'mine') {
      if (live) acts = `<button type="button" class="secondary-btn" data-mk="edit">${ICO.edit}Change it</button><button type="button" class="secondary-btn" data-mk="renew">${ICO.clock}Renew time</button><button type="button" class="${armed === 'down' ? 'secondary-btn armed' : 'text-btn'}" data-mk="down">${armed === 'down' ? 'Take it down? Tap again' : 'Take it down'}</button>`;
    } else if (live) {
      const b = Trade.blocker(d, picks);
      if (b === 'pick') {
        // (no fish of yours fits one it asks for: said with anything else you are short of)
        // (a fish that fits is said beside the fish asked for; here, anything else you are short of)
        warn = shortWords(Trade.lack(d.want.filter(w => w.k !== 'fs')));
      } else if (b === 'lack') warn = shortfall(d) || WHY.lack;
      else if (b) warn = WHY[b] || '';
      const can = !b && !Trade.why;
      acts = `${rel === 'tome' ? `<button type="button" class="text-btn" data-mk="decline">${armed === 'decline' ? 'Decline it? Tap again' : 'Decline'}</button>` : ''}<button type="button" class="secondary-btn" data-mk="counter"${Trade.why ? ' disabled' : ''}>${ICO.swap}Counter-offer</button>
        <button type="button" class="primary-btn${armed === 'accept' ? ' armed' : ''}" data-mk="accept"${can && !working ? '' : ' disabled'}>${working ? 'Trading…' : armed === 'accept' ? 'Tap again to trade' : d.want.length ? 'Accept trade' : 'Accept gift'}</button>`;
      if (Trade.why) warn = WHY[Trade.why] || warn;
    }
    if (flash && flash.err) warn = flash.err;
    return `${back}
      <header class="mk-dhead">${whoBtn}<span class="mk-who"><small>${kind}</small><b>${esc(rel === 'mine' ? Board.angler.name : d.fn)}</b><span class="mk-status">${ICO.clock}${status}</span></span></header>
      ${d.note ? `<blockquote class="mk-note-q big">${esc(d.note)}</blockquote>` : ''}
      ${counter ? `<p class="mk-hint">Accepting takes your own offer (${esc(Trade.words(counter.give))}) down first, so its things can go in this trade.</p>` : ''}
      <div class="mk-ledger">
        <section class="mk-col get"><h4>You get<span>${est && rel === 'mine' ? '≈ ' : ''}${pearls(get)}</span></h4>${getRows ? `<ul class="mk-rows">${getRows}</ul>` : '<p class="mk-none">Nothing in return: a gift</p>'}</section>
        <section class="mk-col give"><h4>You give<span>${est && rel !== 'mine' ? '' : ''}${pearls(rel === 'mine' ? Trade.total(d.give) : paidValue(d))}</span></h4>${giveRows ? `<ul class="mk-rows">${giveRows}</ul>` : '<p class="mk-none">Nothing</p>'}</section>
      </div>
      ${scale(get, rel === 'mine' ? give : paidValue(d), est && rel === 'mine', rel === 'mine')}
      ${rel === 'mine' && live ? `<p class="mk-hint">${d.to ? `Only ${esc(d.tn || 'your friend')} can see and accept it.` : 'Anyone can see it on the board and accept it.'} What you give is set aside in the Lodge until then.</p>` : ''}
      ${warn ? `<p class="mk-warn" role="alert">${esc(warn)}</p>` : ''}
      ${acts ? `<div class="mk-acts">${acts}</div>` : ''}`;
  }
  // what the fish you'd send are worth (or the estimate, until each is chosen)
  function paidValue(d) {
    let v = 0;
    (d.want || []).forEach((w, i) => {
      if (w.k !== 'fs') { v += Trade.worth(w); return; }
      const r = Trade.getSaveFish(picks[i]);
      v += r ? Trade.worth(Trade.fishItem(r)) : Trade.worth(w);
    });
    return v;
  }
  function shortfall(d) {
    const pay = Trade.payFor(d, picks);
    if (!pay) return '';
    return shortWords(Trade.lack(pay));
  }
  function shortWords(L) {
    const worn = L.filter(it => it.k === 'g' && (it.worn || it.fixed)), rest = L.filter(it => !worn.includes(it)), out = [];
    if (rest.length) out.push(`You’re short of ${Trade.words(rest.map(it => (it.k === 'f' ? Object.assign({}, it, { gone: 0 }) : it)))}${rest.some(it => it.lily) ? ' (a fish of yours with its Moonlily in bloom stays with its mate)' : ''}.`);
    for (const it of worn) out.push(it.worn ? `Your ${Trade.describe(it).name} is scuffed: repair it at the Market to send it.` : `This asks for your ${Trade.describe(it).name} as it was, scuffed, and it has been repaired since.`);
    return out.join(' ');
  }
  // for a fish it asks for: which of yours to send
  function fishChoice(w, i) {
    const opts = Trade.choices(w), chosen = picks[i];
    const taken = new Set(Object.entries(picks).filter(([k]) => +k !== i).map(([, u]) => u));
    const list = opts.filter(r => !taken.has(r.uid));
    const pick = list.length ? `<div class="mk-choose" role="radiogroup" aria-label="Which fish to send">${list.slice(0, 24).map(r => {
      const it = Trade.fishItem(r), D = Trade.describe(it);
      return `<button type="button" class="mk-opt${chosen === r.uid ? ' on' : ''}" data-mk="pickfish" data-i="${i}" data-u="${r.uid}" role="radio" aria-checked="${chosen === r.uid}">${art(it, 'opt')}<b>${esc(Trade.weight(r.kg))}</b><small>${D.shimmer ? `✨ ${esc(D.shimmer)}` : `${r.cm} cm`}</small><span>${pearls(Trade.worth(it))}</span></button>`;
    }).join('')}</div>` : '<p class="mk-warn small">You have no fish that fits this, so this trade can’t be accepted.</p>';
    return row(w, '', 'ask', 'Your') + `<li class="mk-pickrow">${pick}</li>`;
  }
  function doneView(f) {
    return `<section class="mk-done" role="status"><span class="mk-done-ico">${ICO.tick}</span><h3>${f.gift ? 'The gift is yours' : 'Trade done'}</h3>
      <p>${esc(Trade.words(f.got))} ${f.got.length === 1 && f.got[0].k !== 'p' ? 'is' : 'are'} yours${f.who ? `, from ${esc(f.who)}` : ''}.${f.fish ? ' New fish are settling into your aquarium.' : ''}</p>
      ${f.notes && f.notes.length ? `<p class="mk-hint">${esc(f.notes.join(' '))}</p>` : ''}
      <div class="mk-acts center">${f.fish ? '<button type="button" class="secondary-btn" data-mk="tank">See your aquarium</button>' : ''}<button type="button" class="primary-btn" data-mk="back">Back to the Marketplace</button></div></section>`;
  }

  /* ================= Making (or changing) an offer ================= */
  const blank = () => ({ give: [], want: [], to: '', tn: '', code: '', d: 3, note: '', re: '', edit: '', renew: false });
  let learning = false;
  function compose(o = {}, quiet = false) {
    draft = Object.assign(blank(), o);
    // (friends added before their uid was shared: looked up once, so they can be chosen)
    if (!learning && typeof Social !== 'undefined' && Social.friends.some(f => !f.uid) && Sync.enabled) {
      learning = true;
      Social.friendsEntries().catch(() => {}).then(() => { learning = false; if (on && view === 'compose') render(); });
    }
    if (draft.to && !draft.code) { const f = friends().find(x => x.uid === draft.to); if (f) draft.code = f.code; }
    flash = null; armed = '';
    if (quiet) view = 'compose'; else go('compose');
  }
  function sideRows(side) {
    const S = Trade.stock();
    return draft[side].map((it, i) => {
      const x = `<button type="button" class="mk-x" data-mk="rm" data-s="${side}:${i}" aria-label="Remove">${ICO.x}</button>`;
      // (an amount you can change: its name, and the amount in the box or between the buttons)
      if (it.k === 'p') return `<li class="mk-row k-p edit">${art(it)}<span class="mk-row-main"><b>Moonpearls</b>${side === 'give' ? `<small>You have ${fmt(S.pearls + (draft.edit ? origCount('p') : 0))}</small>` : ''}</span>
        <span class="mk-ctl"><label class="mk-num"><input type="number" inputmode="numeric" min="1" max="${side === 'give' ? S.pearls + (draft.edit ? origCount('p') : 0) : 100000000}" step="1" value="${it.n}" data-mk-n="${side}:${i}" aria-label="How many Moonpearls"></label>${x}</span></li>`;
      if (it.k === 'b' || it.k === 'l' || it.k === 'd') {
        const name = it.k === 'b' ? (BAITS[it.id] || {}).name || 'Bait' : it.k === 'l' ? 'Moonlilies' : (Deco.DEF[it.id] || {}).name || 'Decoration';
        const each = Trade.worth(Object.assign({}, it, { n: 1 }));
        return `<li class="mk-row k-${it.k} edit">${art(it)}<span class="mk-row-main"><b>${esc(name)}</b><small>${pearls(each)} each · ${pearls(each * it.n)}</small></span>
          <span class="mk-ctl"><span class="mk-step"><button type="button" data-mk="step" data-s="${side}:${i}" data-by="-1" aria-label="One fewer">−</button><b>${it.n}</b><button type="button" data-mk="step" data-s="${side}:${i}" data-by="1" aria-label="One more"${it.n >= capOf(side, it) ? ' disabled' : ''}>+</button></span>${x}</span></li>`;
      }
      return row(it, `<span class="mk-ctl">${x}</span>`, 'edit');
    }).join('');
  }
  function capOf(side, it) {
    const S = Trade.stock();
    if (side === 'give') {
      if (it.k === 'b') return Math.min(999, S.bait[it.id] || 0);
      if (it.k === 'l') return Math.min(99, S.lilies + (draft.edit ? origCount('l') : 0));
      if (it.k === 'd') return Math.min(40, (S.decos[it.id] || 0) + (draft.edit ? origCount('d', it.id) : 0));
    }
    return it.k === 'b' ? 999 : it.k === 'l' ? 99 : it.k === 'd' ? 40 : 1e8;
  }
  // (changing an offer: what it already sets aside counts as yours to give)
  function origCount(k, id) { const m = Trade.mine[draft.edit]; if (!m) return 0; return m.give.filter(x => x.k === k && (!id || x.id === id)).reduce((a, x) => a + (x.n || 1), 0); }
  function composer() {
    const fr = friends(), editing = !!draft.edit, counter = !!draft.re;
    const title = editing ? 'Change your offer' : counter ? `Counter-offer to ${esc(draft.tn)}` : 'New offer';
    const get = Trade.total(draft.want), give = Trade.total(draft.give), est = Trade.rough(draft.want);
    const toFriend = !!draft.to;
    const who = counter ? `<p class="mk-hint">It goes to ${esc(draft.tn)} only${draft.reTo ? ', and their offer to you is declined' : ''}.</p>` : `
      <div class="mk-field"><span class="mk-flbl">Who it’s for</span>
        <span class="mk-seg"><button type="button" class="mk-f${!toFriend ? ' on' : ''}" data-mk="to" data-uid="" aria-pressed="${!toFriend}">Everyone (the board)</button><button type="button" class="mk-f${toFriend ? ' on' : ''}" data-mk="tofriend" aria-pressed="${toFriend}"${fr.length ? '' : ' disabled'}>A friend</button></span>
        ${toFriend || draft.pickFriend ? `<div class="mk-friends">${fr.map(f => `<button type="button" class="mk-fr${draft.to === f.uid ? ' on' : ''}" data-mk="to" data-uid="${esc(f.uid)}" data-name="${esc(f.name)}" data-code="${esc(f.code)}" aria-pressed="${draft.to === f.uid}">${Avatars.html(Avatars.of(f), 'av-xs')}<span>${esc(f.name)}</span></button>`).join('')}</div>` : ''}
        ${fr.length ? '' : '<small class="mk-hint">Friends you can trade with appear here once they have shared their aquarium (the Friends page).</small>'}
      </div>`;
    return `<button type="button" class="mk-back" data-mk="back">${ICO.back}${editing ? 'Your offers' : 'Back'}</button>
      <h3 class="mk-title">${title}</h3>
      ${who}
      <div class="mk-ledger">
        <section class="mk-col give"><h4>You give<span>${pearls(give)}</span></h4>${draft.give.length ? `<ul class="mk-rows">${sideRows('give')}</ul>` : '<p class="mk-none">Nothing yet</p>'}
          ${draft.give.length < Trade.MAX ? `<button type="button" class="mk-add" data-mk="add" data-side="give">${ICO.plus}Add something to give</button>` : ''}</section>
        <section class="mk-col want"><h4>You ask for<span>${est ? '≈ ' : ''}${pearls(get)}</span></h4>${draft.want.length ? `<ul class="mk-rows">${sideRows('want')}</ul>` : `<p class="mk-none">${draft.to ? 'Nothing yet (or send it as a gift)' : 'Nothing yet'}</p>`}
          ${draft.want.length < Trade.MAX ? `<button type="button" class="mk-add" data-mk="add" data-side="want">${ICO.plus}Ask for something</button>` : ''}</section>
      </div>
      ${draft.give.length || draft.want.length ? scale(get, give, est, true) : ''}
      <div class="mk-field"><span class="mk-flbl">How long it lasts</span><span class="mk-seg">${Trade.DAYS.map(n => `<button type="button" class="mk-f${draft.d === n ? ' on' : ''}" data-mk="days" data-n="${n}" aria-pressed="${draft.d === n}">${n === 1 ? '1 day' : `${n} days`}</button>`).join('')}</span>
        ${editing ? `<label class="mk-check"><input type="checkbox" data-mk-renew${draft.renew ? ' checked' : ''}> Start its time again</label>` : ''}</div>
      <label class="mk-field"><span class="mk-flbl">A note <small>(optional)</small></span><input type="text" class="mk-input" id="mk-note" maxlength="${Trade.NOTE_MAX}" value="${esc(draft.note)}" placeholder="${counter ? 'Say why, or what would make it work' : 'A shimmering one I bred myself…'}" autocomplete="off"></label>
      <p class="mk-hint">${editing ? 'Anything you add is set aside now; anything you take off comes back to you.' : 'What you give leaves your things as soon as you post, and waits in the Lodge. Take the offer down any time to have it all back.'}${draft.give.some(it => it.k === 'f') ? ' Fish you offer leave their tanks (and their friends) while it is out.' : ''}</p>
      <div class="mk-cfoot" id="mk-cfoot">${composeFoot()}</div>`;
  }
  // (what stands in the way, and the button: redrawn alone as amounts are typed)
  function composeFoot() {
    const bad = Trade.check(Object.assign({}, draft), draft.edit || undefined), ok = !bad && !Trade.why && !working;
    return `${bad && (draft.give.length || draft.want.length) && bad !== 'give' && bad !== 'want' ? `<p class="mk-warn" role="alert">${esc(WHY[bad] || '')}</p>` : ''}
      ${flash && flash.err ? `<p class="mk-warn" role="alert">${esc(flash.err)}</p>` : ''}
      ${Trade.why ? `<p class="mk-warn">${esc(WHY[Trade.why] || '')}</p>` : ''}
      <div class="mk-acts"><button type="button" class="text-btn" data-mk="back">Cancel</button><button type="button" class="primary-btn" data-mk="post"${ok ? '' : ' disabled'}>${working ? 'Posting…' : draft.edit ? 'Save changes' : draft.to ? (draft.want.length ? `Send to ${esc(draft.tn)}` : 'Send as a gift') : 'Post on the board'}</button></div>`;
  }

  /* ================= Choosing what goes in ================= */
  function picker() {
    const give = pickSide === 'give';
    const cats = CATS.map(([k, l]) => `<button type="button" class="mk-f${pickCat === k ? ' on' : ''}" data-mk="cat" data-cat="${k}" aria-pressed="${pickCat === k}">${l}</button>`).join('');
    return `<button type="button" class="mk-back" data-mk="done">${ICO.back}Back to your offer</button>
      <h3 class="mk-title">${give ? 'Add to what you give' : 'Add to what you ask for'}</h3>
      <div class="mk-filters mk-cats">${cats}</div>
      <div id="mk-pick">${give ? pickGive() : pickWant()}</div>
      <div class="mk-acts"><span class="mk-sum">${give ? 'You give' : 'You ask for'} ${Trade.rough(draft[pickSide]) ? '≈ ' : ''}${pearls(Trade.total(draft[pickSide]))} · ${draft[pickSide].length}/${Trade.MAX} things</span><button type="button" class="primary-btn" data-mk="done">Done</button></div>`;
  }
  const full = () => draft[pickSide].length >= Trade.MAX;
  const tick = on2 => `<span class="mk-tick${on2 ? ' on' : ''}" aria-hidden="true">${on2 ? ICO.tick : ''}</span>`;
  function amountCard(k, have, cur2) {
    const give = pickSide === 'give', quick = give ? [100, 1000, 10000] : [500, 2500, 10000];
    return `<div class="mk-amount"><label class="mk-num big"><span class="pearl" aria-hidden="true"></span><input type="number" inputmode="numeric" id="mk-amt" min="1" max="${give ? have : 100000000}" value="${cur2 || ''}" placeholder="0" aria-label="How many Moonpearls"></label>
      <div class="mk-filters">${quick.map(q => `<button type="button" class="mk-f" data-mk="amt" data-by="${q}">+${fmt(q)}</button>`).join('')}${give ? `<button type="button" class="mk-f" data-mk="amt" data-all="1">All (${fmt(have)})</button>` : ''}</div>
      ${give ? `<small class="mk-hint">You have ${pearls(have)}.</small>` : ''}
      <button type="button" class="secondary-btn" data-mk="setamt">${cur2 ? 'Update' : 'Add'} Moonpearls</button></div>`;
  }
  const inDraft = (pred) => draft[pickSide].find(pred);
  function pickGive() {
    const S = Trade.stock();
    if (pickCat === 'fish') {
      const q = pickQ.toLowerCase(), chosen = new Set(draft.give.filter(it => it.k === 'f').map(it => it.u));
      const mates = (api.getSave().tank || {}).mates || {};
      const list = S.fish.filter(r => SPECIES[r.id] && (!q || SPECIES[r.id].name.toLowerCase().includes(q) || RARITIES[SPECIES[r.id].rarity].name.toLowerCase().includes(q))).sort((a, b) => (b.value || 0) - (a.value || 0));
      return `<label class="mk-q">${ICO.search}<input type="search" id="mk-pq" placeholder="Find a fish by name or rarity" value="${esc(pickQ)}" autocomplete="off"></label>
        ${list.length ? `<ul class="mk-plist">${list.map(r => {
          const it = Trade.fishItem(r), D = Trade.describe(it), on2 = chosen.has(r.uid), lily = Tank.tradeBlock(r.uid);
          const dis = lily || (!on2 && full());
          return `<li><button type="button" class="mk-prow r-${D.rarity}${on2 ? ' on' : ''}" data-mk="pfish" data-u="${r.uid}"${dis ? ' aria-disabled="true"' : ''} aria-pressed="${on2}">${art(it)}<span class="mk-row-main"><b>${esc(D.name)}${D.shimmer ? `<em class="tag shiny">✨ ${esc(D.shimmer)}</em>` : ''}${r.fav ? '<em class="tag">★</em>' : ''}</b><small>${esc(D.sub)} · ${esc(TANKS[r.t | 0] ? TANKS[r.t | 0].name : '')}${lily ? ' · with its Moonlily in bloom' : mates[r.uid] !== undefined ? ' · has a mate' : ''}</small></span><span class="mk-val">${pearls(Trade.worth(it))}</span>${tick(on2)}</button></li>`;
        }).join('')}</ul>` : `<p class="fr-empty">${S.fish.length ? 'No fish match.' : 'Your aquarium is empty.'}</p>`}`;
    }
    if (pickCat === 'p') { const c = inDraft(it => it.k === 'p'); return amountCard('p', S.pearls, c ? c.n : 0); }
    if (pickCat === 'b') return counters(Object.keys(BAITS).map(id => ({ it: { k: 'b', id, n: 1 }, have: S.bait[id] || 0, key: id })), 'b');
    if (pickCat === 'l') return counters([{ it: { k: 'l', n: 1 }, have: S.lilies, key: 'l' }], 'l');
    if (pickCat === 'g') {
      if (!S.gear.length) return '<p class="fr-empty">You have no gear to trade: starter pieces stay with you. Gear from the Market can be traded.</p>';
      return `<ul class="mk-plist">${S.gear.map(x => {
        const it = x.sc ? { k: 'g', s: x.s, id: x.g.id, sc: 1 } : { k: 'g', s: x.s, id: x.g.id }, on2 = !!inDraft(q => q.k === 'g' && q.id === x.g.id && q.s === x.s);
        return `<li><button type="button" class="mk-prow${on2 ? ' on' : ''}" data-mk="pgear" data-s="${x.s}" data-id="${esc(x.g.id)}"${x.sc ? ' data-sc="1"' : ''} aria-pressed="${on2}"${!on2 && full() ? ' aria-disabled="true"' : ''}>${art(it)}<span class="mk-row-main"><b>${esc(x.g.name)}${x.on ? '<em class="tag">In use</em>' : ''}${x.sc ? '<em class="tag scuffed">Scuffed</em>' : ''}</b><small>${esc(Trade.describe(it).sub)}${x.on ? ' · your best other piece goes on instead' : ''}</small></span><span class="mk-val">${pearls(Trade.worth(it))}</span>${tick(on2)}</button></li>`;
      }).join('')}</ul>`;
    }
    if (pickCat === 'd') {
      const ids = Object.keys(S.decos);
      if (!ids.length) return '<p class="fr-empty">You have no decorations to trade.</p>';
      return counters(ids.map(id => ({ it: { k: 'd', id, n: 1 }, have: S.decos[id], key: id })), 'd');
    }
    return '';
  }
  // a stepper for each thing you can have several of
  function counters(rows, k) {
    return `<ul class="mk-plist">${rows.map(({ it, have, key: kk }) => {
      const cur2 = inDraft(q => q.k === k && (k === 'l' || q.id === it.id)), n = cur2 ? cur2.n : 0, give = pickSide === 'give';
      const cap = give ? Math.min(have, k === 'b' ? 999 : k === 'l' ? 99 : 40) : (k === 'b' ? 999 : k === 'l' ? 99 : 40);
      const D = Trade.describe(Object.assign({}, it, { n: 1 }));
      const label = k === 'b' ? BAITS[it.id].name : k === 'l' ? 'Moonlily' : D.name;
      return `<li class="mk-prow static${n ? ' on' : ''}">${art(it)}<span class="mk-row-main"><b>${esc(label)}</b><small>${give ? `You have ${have}` : esc(D.sub)} · ${pearls(Trade.worth(Object.assign({}, it, { n: 1 })))} each</small></span>
        <span class="mk-step"><button type="button" data-mk="pstep" data-k="${k}" data-id="${esc(kk)}" data-by="-1" aria-label="One fewer"${n ? '' : ' disabled'}>−</button><b>${n}</b><button type="button" data-mk="pstep" data-k="${k}" data-id="${esc(kk)}" data-by="1" aria-label="One more"${n >= cap || (!n && full()) ? ' disabled' : ''}>+</button></span></li>`;
    }).join('')}</ul>${pickSide === 'give' && rows.every(r => !r.have) ? `<p class="fr-empty">You have none to give.</p>` : ''}`;
  }
  function pickWant() {
    if (pickCat === 'fish') return pickWantFish();
    if (pickCat === 'p') { const c = inDraft(it => it.k === 'p'); return amountCard('p', 0, c ? c.n : 0); }
    if (pickCat === 'b') return counters(Object.keys(BAITS).map(id => ({ it: { k: 'b', id, n: 1 }, have: 0, key: id })), 'b');
    if (pickCat === 'l') return counters([{ it: { k: 'l', n: 1 }, have: 0, key: 'l' }], 'l');
    if (pickCat === 'g') {
      const lv = Trade.level();
      return Object.keys(KIND_NAME).map(kind => `<div class="mk-sub">${KIND_NAME[kind]}</div><ul class="mk-plist">${Gear.CATALOG[kind].filter(g => g.tier > 0).map(g => {
        const it = { k: 'g', s: kind, id: g.id }, own = Trade.ownsGear(kind, g.id), lock = g.level && lv < g.level, on2 = !!inDraft(q => q.k === 'g' && q.id === g.id && q.s === kind);
        return `<li><button type="button" class="mk-prow${on2 ? ' on' : ''}" data-mk="pgear" data-s="${kind}" data-id="${esc(g.id)}" aria-pressed="${on2}"${own || lock || (!on2 && full()) ? ' aria-disabled="true"' : ''}>${art(it)}<span class="mk-row-main"><b>${esc(g.name)}${own ? '<em class="tag">Yours</em>' : ''}</b><small>${esc(Trade.describe(it).sub)}${lock ? ` · opens at level ${g.level}` : ''}</small></span><span class="mk-val">${lock ? ICO.lock : ''}${pearls(g.price)}</span>${tick(on2)}</button></li>`;
      }).join('')}</ul>`).join('');
    }
    if (pickCat === 'd') return counters(Deco.LIST.map(D => ({ it: { k: 'd', id: D.id, n: 1 }, have: 0, key: D.id })), 'd');
    return '';
  }
  // a fish asked for: one of a friend's (if the offer is for a friend), or described
  function pickWantFish() {
    if (!spec) spec = { i: '', r: '', sh: 0, n: 1 };
    let h = '';
    if (draft.to && draft.code) {
      if (theirsFor !== draft.code) loadTheirs(draft.code);
      const chosen = new Set(draft.want.filter(it => it.k === 'fs' && it.u).map(it => it.u));
      h += `<div class="mk-sub">From ${esc(draft.tn)}’s aquarium</div>`;
      if (!theirs) h += '<p class="mk-wait">Looking into their aquarium…</p>';
      else if (!theirs.length) h += `<p class="fr-empty">${esc(draft.tn)} has no fish to show just now.</p>`;
      else h += `<ul class="mk-plist">${theirs.slice(0, 60).map(r => {
        const it = { k: 'fs', i: r.i, r: '', sh: r.v | 0, u: r.u, kg: r.kg, cm: r.cm }, D = Trade.describe(Object.assign({ k: 'f', a: [0, 0], s: 0.5 }, r)), on2 = chosen.has(r.u);
        return `<li><button type="button" class="mk-prow r-${D.rarity}${on2 ? ' on' : ''}" data-mk="ptheirs" data-u="${r.u}" aria-pressed="${on2}"${!on2 && full() ? ' aria-disabled="true"' : ''}>${art(Object.assign({ k: 'f' }, r))}<span class="mk-row-main"><b>${esc(D.name)}${D.shimmer ? `<em class="tag shiny">✨ ${esc(D.shimmer)}</em>` : ''}</b><small>${esc(D.sub)}</small></span><span class="mk-val">${pearls(Trade.worth(it))}</span>${tick(on2)}</button></li>`;
      }).join('')}</ul>`;
      h += '<div class="mk-sub">Or describe a fish</div>';
    }
    const sp = spec.i && SPECIES[spec.i], forms = sp ? formsOf(spec.i) : 0;
    const q = pickQ.trim().toLowerCase(), save = api.getSave(), lv = levelFromXp(save.xp).level;
    // Any fish can be asked for, caught or not, from any water, opened or not. The fish of a water no
    // map shows yet stay out of the list to browse (it's a surprise), but are found by name, from three
    // letters at the start of a word: so one glimpsed in a friend's aquarium can be asked for, without
    // the list or a single letter giving the secret away.
    const open = id => !SECRET_SPECIES.has(id) || lv >= SECRET_LEVEL || !!(save.caught[id] && save.caught[id].n > 0);
    const named = id => { const n = SPECIES[id].name.toLowerCase(); return open(id) ? n.includes(q) : q.length >= 3 && n.split(/[\s-]+/).some(w => w.startsWith(q)); };
    const matches = q ? SPECIES_ORDER.filter(id => SPECIES[id] && named(id)).slice(0, 12) : [];
    // (choosing a rarity lists its fish, the most valuable first, to choose one by sight)
    const usual = id => Trade.worth({ k: 'fs', i: id, r: '', sh: 0 });
    const browse = !sp && !q && spec.r ? SPECIES_ORDER.filter(id => SPECIES[id] && SPECIES[id].rarity === spec.r && open(id)).sort((a, b) => usual(b) - usual(a)) : [];
    const kindRow = id => `<li><button type="button" class="mk-prow r-${SPECIES[id].rarity}" data-mk="spec" data-k="i" data-val="${id}">${art({ k: 'f', i: id, v: 0, sil: true })}<span class="mk-row-main"><b>${esc(SPECIES[id].name)}</b><small>${RARITIES[SPECIES[id].rarity].name}${save.caught[id] && save.caught[id].n > 0 ? '' : ' · not in your journal yet'}</small></span><span class="mk-val"><i>≈</i>${pearls(usual(id))}</span></button></li>`;
    const shOpts = [[0, 'Any'], [9, 'Shimmering']].concat(sp ? Array.from({ length: forms }, (_, k) => [k + 1, Trade.formName(spec.i, k + 1)]) : []);
    const it = { k: 'fs', i: spec.i, r: spec.i ? '' : spec.r, sh: spec.sh };
    h += `<div class="mk-describe">
      <div class="mk-field"><span class="mk-flbl">Kind</span>
        ${sp ? `<span class="mk-picked">${art({ k: 'fs', i: spec.i, sh: spec.sh, u: 1, sil: true }, 'sm')}<b>${esc(sp.name)}</b><small>${RARITIES[sp.rarity].name}</small><button type="button" class="mk-x" data-mk="spec" data-k="i" data-val="" aria-label="Any kind">${ICO.x}</button></span>`
          : `<label class="mk-q">${ICO.search}<input type="search" id="mk-sq" placeholder="Any kind, or type a name" value="${esc(pickQ)}" autocomplete="off"></label>
          ${matches.length ? `<ul class="mk-plist tight">${matches.map(kindRow).join('')}</ul>` : q ? `<p class="mk-hint">No fish by that name. Check the spelling, or choose a rarity below to see its fish.</p>` : spec.r ? '' : '<p class="mk-hint">Any fish can be asked for, even one you\'ve never caught. Type its name, or choose a rarity below to see its fish.</p>'}`}
      </div>
      ${sp ? '' : `<div class="mk-field"><span class="mk-flbl">Rarity</span><span class="mk-filters"><button type="button" class="mk-f${!spec.r ? ' on' : ''}" data-mk="spec" data-k="r" data-val="">Any</button>${RAR_IDS.map(r => `<button type="button" class="mk-f rar r-${r}${spec.r === r ? ' on' : ''}" data-mk="spec" data-k="r" data-val="${r}">${RARITIES[r].name}</button>`).join('')}</span></div>`}
      ${browse.length ? `<div class="mk-field"><span class="mk-flbl">${RARITIES[spec.r].name} fish <small>${browse.length}</small></span><ul class="mk-plist tight mk-browse">${browse.map(kindRow).join('')}</ul><p class="mk-hint">Or leave it there to ask for any ${RARITIES[spec.r].name.toLowerCase()} fish.</p></div>` : ''}
      <div class="mk-field"><span class="mk-flbl">Shimmer</span><span class="mk-filters">${shOpts.map(([v, l]) => `<button type="button" class="mk-f${spec.sh === v ? ' on' : ''}" data-mk="spec" data-k="sh" data-val="${v}">${v ? '✨ ' : ''}${esc(l)}</button>`).join('')}</span></div>
      <div class="mk-field row"><span class="mk-flbl">How many</span><span class="mk-step"><button type="button" data-mk="spec" data-k="n" data-val="${spec.n - 1}"${spec.n > 1 ? '' : ' disabled'} aria-label="One fewer">−</button><b>${spec.n}</b><button type="button" data-mk="spec" data-k="n" data-val="${spec.n + 1}"${spec.n < Trade.MAX - draft.want.length ? '' : ' disabled'} aria-label="One more">+</button></span>
        <span class="mk-est">usually worth about ${pearls(Trade.worth(it))}${spec.n > 1 ? ' each' : ''}</span></div>
      <button type="button" class="secondary-btn" data-mk="addspec"${full() ? ' disabled' : ''}>${ICO.plus}Add ${spec.n > 1 ? `${spec.n} fish` : 'this fish'} to what you ask for</button>
    </div>`;
    return h;
  }
  async function loadTheirs(code) {
    theirsFor = code; theirs = null;
    try {
      const { shelf } = await Social.anglerData(code);
      let snap = null;
      try { snap = shelf && shelf.snap ? JSON.parse(shelf.snap) : null; } catch (e) { snap = null; }
      const busy = new Set(((snap && snap.lilies) || []).flatMap(L => [L.a, L.b]));
      theirs = ((snap && snap.net) || []).filter(r => r && SPECIES[r.i] && !busy.has(r.u)).map(r => ({ i: r.i, kg: +r.kg, cm: +r.cm, v: r.v | 0, u: r.u | 0, gen: r.gen | 0 }))
        .sort((a, b) => fishValue(b.i, b.kg, b.cm, b.v) - fishValue(a.i, a.kg, a.cm, a.v));
    } catch (e) { theirs = []; }
    if (theirsFor === code && on && view === 'pick') swapPick();
  }
  // (the picker's list alone, so a search box keeps its place)
  function swapPick() {
    const el = $('#mk-pick');
    if (!el) { render(); return; }
    el.innerHTML = pickSide === 'give' ? pickGive() : pickWant();
    const sum = root.querySelector('.mk-sum');
    if (sum) sum.innerHTML = `${pickSide === 'give' ? 'You give' : 'You ask for'} ${Trade.rough(draft[pickSide]) ? '≈ ' : ''}${pearls(Trade.total(draft[pickSide]))} · ${draft[pickSide].length}/${Trade.MAX} things`;
    paint(el);
  }

  /* ================= Changing the draft ================= */
  function setCount(side, k, id, n) {
    const L = draft[side], i = L.findIndex(q => q.k === k && (k === 'l' || k === 'p' || q.id === id));
    if (n <= 0) { if (i >= 0) L.splice(i, 1); return; }
    if (i >= 0) L[i].n = n;
    else if (L.length < Trade.MAX) L.push(k === 'l' ? { k: 'l', n } : k === 'p' ? { k: 'p', n } : { k, id, n });
  }
  function toggle(side, pred, make) {
    const L = draft[side], i = L.findIndex(pred);
    if (i >= 0) L.splice(i, 1); else if (L.length < Trade.MAX) L.push(make());
  }

  /* ================= Going places ================= */
  function go(v, o = {}) {
    const lists = ['board', 'inbox', 'mine', 'history'];
    if (lists.includes(v)) { from = v; }
    const was = view;
    view = v;
    armed = '';
    if (o.id !== undefined) cur = o.id;
    const swap = () => { render(); const card2 = $('#m-board .card'); if (card2 && o.top !== false) card2.scrollTop = 0; };
    const dir = lists.includes(v) && lists.includes(was) ? (lists.indexOf(v) >= lists.indexOf(was) ? 1 : -1) : (['offer', 'compose', 'pick'].includes(v) ? 1 : -1);
    if (on && root && was !== v) UIFX.swap($('#m-board .card'), root, swap, dir); else swap();
  }
  function openOffer(id) {
    curDoc = find(id); picks = curDoc ? defaultPicks(curDoc) : {}; flash = null;
    go('offer', { id });
  }
  function disarm() { armed = ''; clearTimeout(armT); }
  function arm(what) { armed = what; clearTimeout(armT); armT = setTimeout(() => { if (armed === what) { armed = ''; if (on) render(); } }, 3400); }

  /* ================= Taps ================= */
  async function onClick(e) {
    const b = e.target.closest('[data-mk]');
    if (!b || !root.contains(b) || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const a = b.dataset.mk;
    switch (a) {
      case 'view': api.play('click'); go(b.dataset.v); return;
      case 'signin': Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]); return;
      case 'new': api.play('click'); compose(); return;
      case 'open': api.play('click'); openOffer(b.dataset.id); return;
      case 'more': filt.n += 30; $('#mk-results').innerHTML = results(); paint($('#mk-results')); return;
      case 'f': {
        const k = b.dataset.k, v = b.dataset.val;
        if (k === 'mode') filt.mode = v; else if (k === 'rar') filt.rar = filt.rar === v ? '' : v; else filt[k] = !filt[k];
        filt.n = 30; api.play('click');
        root.querySelectorAll(`[data-mk="f"][data-k="${k}"]`).forEach(x => { const onn = k === 'mode' ? x.dataset.val === filt.mode : k === 'rar' ? x.dataset.val === filt.rar : !!filt[k]; x.classList.toggle('on', onn); x.setAttribute('aria-pressed', onn); });
        $('#mk-results').innerHTML = results(); paint($('#mk-results'));
        return;
      }
      case 'back':
        api.play('click');
        if (view === 'pick') { go('compose'); return; }
        flash = null;
        go(draft && draft.edit && view === 'compose' ? 'offer' : from, draft && draft.edit && view === 'compose' ? { id: draft.edit } : {});
        if (view === 'offer') { curDoc = find(cur); render(); }
        return;
      case 'card': api.play('click'); Profile.open({ code: b.dataset.code }, b); return;
      case 'tank': api.play('click'); api.closeModal('#m-board'); setTimeout(() => api.openTank(), 320); return;
      case 'pickfish': picks[+b.dataset.i] = +b.dataset.u; api.play('click'); disarm(); render(); return;
      case 'accept': {
        if (armed !== 'accept') { arm('accept'); api.play('click'); render(); return; }
        disarm(); working = true; render();
        const d = curDoc, r = await Trade.accept(d, picks);
        working = false;
        if (r.ok) {
          flash = { done: 1, got: r.got && r.got.length ? r.got : d.give, who: d.fn, notes: r.notes, gift: !d.want.length, fish: d.give.some(it => it.k === 'f') };
          render();
        } else {
          flash = { err: WHY[r.why] || 'That didn’t work.' };
          api.play('deny');
          if (r.doc) curDoc = r.doc.st === 'open' ? r.doc : null;
          render();
        }
        return;
      }
      case 'decline': {
        if (armed !== 'decline') { arm('decline'); api.play('click'); render(); return; }
        disarm();
        const r = await Trade.decline(curDoc);
        if (r.ok) { api.play('release'); api.toast(`Declined. ${curDoc.fn}’s things go back to them.`, '#9fe3b0', 3200); curDoc = null; go('inbox'); }
        else { flash = { err: WHY[r.why] || 'That didn’t work.' }; render(); }
        return;
      }
      case 'counter': {
        api.play('click');
        const d = curDoc, pk = defaultPicks(d), give = [];
        (d.want || []).forEach((w, i) => {
          if (w.k !== 'fs') { give.push(JSON.parse(JSON.stringify(w))); return; }
          const r = Trade.getSaveFish(pk[i]);
          if (r) give.push(Trade.fishItem(r));
        });
        const want = d.give.map(it => (it.k === 'f' ? { k: 'fs', i: it.i, r: '', sh: it.v | 0, u: it.u, kg: it.kg, cm: it.cm } : JSON.parse(JSON.stringify(it))));
        const fr = friends().find(f => f.uid === d.f);
        compose({ give: give.filter(it => !Trade.lack([it]).length), want, to: d.f, tn: d.fn, code: d.fc || (fr && fr.code) || '', re: `${d.id}:${d.n}`, reTo: d.to === me() ? d : null, d: 3 });
        return;
      }
      case 'edit': {
        api.play('click');
        const m = Trade.mine[cur];
        if (!m) return;
        compose({ give: JSON.parse(JSON.stringify(m.give)), want: JSON.parse(JSON.stringify(m.want)), to: m.to, tn: m.tn, d: m.d, note: m.note, re: m.re, edit: cur });
        return;
      }
      case 'renew': {
        const m = Trade.mine[cur];
        if (!m) return;
        working = true;
        const r = await Trade.edit(cur, { give: m.give, want: m.want, to: m.to, tn: m.tn, d: m.d, note: m.note, re: m.re }, true);
        working = false;
        if (r.ok) { api.play('equip'); api.toast(`Renewed: it now lasts ${m.d === 1 ? 'a day' : `${m.d} days`} from now.`, '#9fe3b0', 2800); curDoc = find(cur); }
        else flash = { err: WHY[r.why] || 'That didn’t work.' };
        render();
        return;
      }
      case 'down': {
        if (armed !== 'down') { arm('down'); api.play('click'); render(); return; }
        disarm(); working = true;
        const r = await Trade.cancel(cur);
        working = false;
        if (r.ok) { api.toast('Taken down: everything in it is yours again.', '#9fe3b0', 3000); curDoc = null; go('mine'); }
        else { flash = { err: WHY[r.why] || 'That didn’t work.' }; curDoc = find(cur); render(); }
        return;
      }
      case 'again': {
        const e2 = Trade.log.find(x => String(x.at) === b.dataset.at);
        if (!e2) return;
        api.play('click');
        compose({ give: e2.gave.filter(it => !Trade.lack([it]).length), want: e2.want || [], to: e2.to || '', tn: e2.to ? e2.who : '', d: 3 });
        return;
      }
      // the composer
      case 'to': {
        draft.to = b.dataset.uid || ''; draft.tn = b.dataset.name || ''; draft.code = b.dataset.code || ''; draft.pickFriend = false;
        if (!draft.to) draft.want = draft.want.filter(it => !(it.k === 'fs' && it.u));
        api.play('click'); flash = null; render(); return;
      }
      case 'tofriend': draft.pickFriend = true; api.play('click'); render(); return;
      case 'days': draft.d = +b.dataset.n; api.play('click'); render(); return;
      case 'add': pickSide = b.dataset.side; pickCat = 'fish'; pickQ = ''; spec = null; api.play('click'); go('pick'); return;
      case 'rm': { const [s, i] = b.dataset.s.split(':'); draft[s].splice(+i, 1); api.play('click'); render(); return; }
      case 'step': {
        const [s, i] = b.dataset.s.split(':'), it = draft[s][+i];
        it.n = clampN(it.n + +b.dataset.by, 0, capOf(s, it));
        if (!it.n) draft[s].splice(+i, 1);
        api.play('click'); render(); return;
      }
      case 'post': {
        readNote();
        working = true; render();
        const r = draft.edit ? await Trade.edit(draft.edit, draft, draft.renew) : await Trade.make(draft);
        working = false;
        if (r.ok) {
          if (!draft.edit && draft.reTo) Trade.decline(draft.reTo, r.id);
          api.toast(draft.edit ? 'Your offer is changed.' : draft.to ? `Sent to ${draft.tn}.` : 'Your offer is on the board.', '#9fe3b0', 3000);
          const id = draft.edit || r.id; draft = null;
          curDoc = find(id); picks = {}; flash = null; from = 'mine'; go('offer', { id });
        } else {
          flash = { err: (r.held ? 'Couldn’t reach the cloud. Your things are set aside, and the offer will go up, or come back to you, by itself as soon as it can.' : WHY[r.why]) || 'That didn’t work.' };
          api.play('deny'); render();
        }
        return;
      }
      // the picker
      case 'done': api.play('click'); go('compose'); return;
      case 'cat': pickCat = b.dataset.cat; pickQ = ''; api.play('click'); root.querySelectorAll('[data-mk="cat"]').forEach(x => { x.classList.toggle('on', x.dataset.cat === pickCat); x.setAttribute('aria-pressed', x.dataset.cat === pickCat); }); swapPick(); return;
      case 'pfish': { const u = +b.dataset.u, r = Trade.getSaveFish(u); if (!r) return; toggle('give', it => it.k === 'f' && it.u === u, () => Trade.fishItem(r)); api.play('click'); swapPick(); return; }
      case 'pgear': { const s = b.dataset.s, id = b.dataset.id, sc = pickSide === 'give' && !!b.dataset.sc; toggle(pickSide, it => it.k === 'g' && it.s === s && it.id === id, () => (sc ? { k: 'g', s, id, sc: 1 } : { k: 'g', s, id })); api.play('click'); swapPick(); return; }
      case 'pstep': {
        const k = b.dataset.k, id = b.dataset.id, L = draft[pickSide], c = L.find(q => q.k === k && (k === 'l' || q.id === id)), n = (c ? c.n : 0) + +b.dataset.by;
        const S = Trade.stock(), have = pickSide === 'give' ? (k === 'b' ? S.bait[id] : k === 'l' ? S.lilies : S.decos[id] || 0) : 1e9;
        setCount(pickSide, k, id, clampN(n, 0, Math.min(have, k === 'b' ? 999 : k === 'l' ? 99 : 40)));
        api.play('click'); swapPick(); return;
      }
      case 'amt': {
        const inp = $('#mk-amt'), S = Trade.stock();
        if (!inp) return;
        inp.value = b.dataset.all ? S.pearls : (Math.max(0, +inp.value || 0) + +b.dataset.by);
        if (pickSide === 'give') inp.value = Math.min(+inp.value, S.pearls);
        api.play('click'); return;
      }
      case 'setamt': {
        const inp = $('#mk-amt'), S = Trade.stock();
        const n = clampN(Math.round(+inp.value || 0), 0, pickSide === 'give' ? S.pearls : 1e8);
        setCount(pickSide, 'p', '', n);
        api.play(n ? 'equip' : 'click'); swapPick(); return;
      }
      case 'ptheirs': {
        const u = +b.dataset.u, r = (theirs || []).find(x => x.u === u);
        if (!r) return;
        toggle('want', it => it.k === 'fs' && it.u === u, () => ({ k: 'fs', i: r.i, r: '', sh: r.v | 0, u: r.u, kg: r.kg, cm: r.cm }));
        api.play('click'); swapPick(); return;
      }
      case 'spec': {
        const k = b.dataset.k, v = b.dataset.val;
        if (k === 'i') { spec.i = v; /* (the rarity stays, so × goes back to its list) */ if (spec.sh && spec.sh !== 9 && (!v || spec.sh > formsOf(v))) spec.sh = 0; pickQ = ''; }
        else if (k === 'r') spec.r = v;
        else if (k === 'sh') spec.sh = +v;
        else if (k === 'n') spec.n = clampN(+v, 1, Trade.MAX);
        api.play('click'); swapPick(); return;
      }
      case 'addspec': {
        const n = Math.min(spec.n, Trade.MAX - draft.want.length);
        for (let k = 0; k < n; k++) draft.want.push({ k: 'fs', i: spec.i || '', r: spec.i ? '' : spec.r || '', sh: spec.sh | 0 });
        api.play('equip');
        spec = { i: '', r: '', sh: 0, n: 1 }; pickQ = '';
        swapPick(); return;
      }
    }
  }
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  function readNote() { const n = $('#mk-note'); if (n && draft) draft.note = n.value.slice(0, Trade.NOTE_MAX); }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'mk-q') { filt.q = t.value; filt.n = 30; $('#mk-results').innerHTML = results(); paint($('#mk-results')); return; }
    if (t.id === 'mk-note') { readNote(); return; }
    if (t.id === 'mk-pq' || t.id === 'mk-sq') {
      pickQ = t.value;
      const pos = t.selectionStart;
      swapPick();
      const again = $(`#${t.id}`);
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (er) { /* search inputs */ } }
      return;
    }
    if (t.dataset.mkN !== undefined && draft) {
      const [s, i] = t.dataset.mkN.split(':'), it = draft[s][+i];
      if (!it) return;
      it.n = clampN(Math.round(+t.value || 0), 1, s === 'give' ? Trade.stock().pearls + (draft.edit ? origCount('p') : 0) : 1e8);
      // (the sums alone: the box keeps its place)
      const col = t.closest('.mk-col'), get = Trade.total(draft.want), give = Trade.total(draft.give);
      if (col) col.querySelector('h4 span').innerHTML = `${s === 'want' && Trade.rough(draft.want) ? '≈ ' : ''}${pearls(Trade.total(draft[s]))}`;
      const sc = root.querySelector('.mk-scale');
      if (sc) sc.outerHTML = scale(get, give, Trade.rough(draft.want), true);
      const ft = $('#mk-cfoot');
      if (ft) ft.innerHTML = composeFoot();
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'mk-sort') { filt.sort = t.value; $('#mk-results').innerHTML = results(); paint($('#mk-results')); return; }
    // (the box shows the amount it was held to)
    if (t.dataset.mkN !== undefined) { if (draft) { const [sd, i] = t.dataset.mkN.split(':'), it = draft[sd][+i]; if (it && +t.value !== it.n) t.value = it.n; } return; }
    if (t.matches('[data-mk-renew]') && draft) { draft.renew = t.checked; return; }
  }
  function onKey(e) {
    if (e.key === 'Enter' && e.target.closest && e.target.closest('.mk-card')) { e.preventDefault(); openOffer(e.target.closest('.mk-card').dataset.id); return; }
    if (e.key === 'Enter' && e.target.id === 'mk-amt') { e.preventDefault(); const b = root.querySelector('[data-mk="setamt"]'); if (b) b.click(); }
  }

  /* ================= Showing, and keeping up to date ================= */
  function show(el, o = {}) {
    root = el; on = true;
    Trade.watchBoard(true);
    if (o.compose) compose(o.compose, true);
    else
    if (o.offer) { view = 'offer'; cur = o.offer; curDoc = find(cur); picks = curDoc ? defaultPicks(curDoc) : {}; flash = null; }
    else if (o.view) { view = o.view; from = ['board', 'inbox', 'mine', 'history'].includes(o.view) ? o.view : from; }
    else if (!['offer', 'compose', 'pick'].includes(view)) {
      const inbox = Trade.offersToMe().filter(d => !Trade.seen(d)).length;
      if (inbox) view = from = 'inbox'; else if (Trade.log.some(x => x.new)) view = from = 'history';
    }
    if (view === 'offer') curDoc = find(cur) || curDoc;
    render();
  }
  function hide() { on = false; Trade.watchBoard(false); }
  let sig = '';
  function update() {
    if (!on || !root) return;
    // (only what is shown, and only if it changed: nothing you are typing or choosing is swept away)
    if (view === 'board') {
      const s = JSON.stringify([Trade.boardAt, Trade.board.length, Trade.why, Trade.slotsUsed, Trade.offersToMe().length, Trade.log.length]);
      if (s === sig) return; sig = s;
      const box = $('#mk-results');
      if (box && !gate()) { box.innerHTML = results(); paint(box); const t2 = root.querySelector('.mk-top'); if (t2) { const tmp = document.createElement('div'); tmp.innerHTML = top(); t2.replaceWith(tmp.firstElementChild); } }
      else render();
      return;
    }
    if (view === 'offer') {
      if (working || (flash && flash.done)) return;
      const d = find(cur);
      const s = JSON.stringify([d && d.st, d && d.ver, d && d.c, Trade.why, !!d]);
      if (s === sig) return; sig = s;
      if (d) curDoc = d; else if (curDoc && relation(curDoc) !== 'mine') curDoc = Object.assign({}, curDoc, { st: 'gone' });
      else curDoc = null;
      render();
      return;
    }
    if (view === 'compose' || view === 'pick') return;
    const s = JSON.stringify([view, Trade.why, Trade.offersToMe().map(Trade.key), mineDocs().map(d => [d.id, d.st, d.posting, d.ver]), Trade.log.length, Trade.log.filter(x => x.new).length]);
    if (s === sig) return; sig = s;
    render();
  }

  function init(a) {
    api = a;
    const m = $('#m-board');
    m.addEventListener('click', e => { if (on && root && root.contains(e.target)) onClick(e); });
    m.addEventListener('input', e => { if (on && root && root.contains(e.target)) onInput(e); });
    m.addEventListener('change', e => { if (on && root && root.contains(e.target)) onChange(e); });
    // (a long list of fish paints as it scrolls)
    let browseRaf = 0;
    m.addEventListener('scroll', e => {
      const t = e.target;
      if (!on || browseRaf || !t.classList || !t.classList.contains('mk-browse')) return;
      browseRaf = requestAnimationFrame(() => { browseRaf = 0; paint(t); });
    }, true);
    m.addEventListener('keydown', e => { if (on && root && root.contains(e.target)) onKey(e); });
    // Escape steps back out of an offer or the composer before it closes the Lodge
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !on || m.hidden || !['offer', 'compose', 'pick'].includes(view)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const b = root.querySelector('.mk-back');
      if (b) b.click();
    }, true);
    // (the Lodge closing: the board is no longer watched)
    new MutationObserver(() => { if (m.hidden && on) hide(); }).observe(m, { attributes: true, attributeFilter: ['hidden'] });
    Trade.on(update);
    setInterval(() => { if (on && view !== 'compose' && view !== 'pick' && !document.hidden) { sig = ''; update(); } }, 30000);
  }

  return {
    init, show, hide, compose: (o) => { compose(o); },
    showing: v => on && (view === v || (v === 'inbox' && from === 'inbox' && view === 'offer')),
    get view() { return view; },
    _debug: { get draft() { return draft; }, get picks() { return picks; }, get cur() { return curDoc; }, filt, render },
  };
})();
