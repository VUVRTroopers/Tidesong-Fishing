/* Tidesong — friends, in the Anglers' Lodge.
   The Lodge (#m-board, from the wheel) has two pages: Friends, here, and the Leaderboards (js/board.js).

   Sharing your aquarium. Signed in, you can open your aquarium to visitors: it is given a short code of
   its own (six letters and digits, say K7QM2P) and a public showcase in the cloud, aquaria/{code}: your
   angler name and a snapshot of your tanks (the fish, their friendships, the decorations, when each tank
   was last fed and any Moonlily in bloom), kept up to date a little after things change while you play.
   Its link, …/visit/?a=K7QM2P, opens a page with its own preview for chat apps that sends the visitor on
   to the game. On a phone, Share opens the phone's own share sheet; elsewhere the link is copied.

   Visiting. A link, a code typed in, or a friend in your list opens their aquarium in place of yours
   (Tank.visit): you can look round every tank, tap the fish and the decorations, and feed them, but
   nothing of theirs is bought, sold, moved or gathered. Feeding needs you signed in (so they know who
   came by), once every few hours for each tank: it leaves a note in their inbox, aquaria/{code}/notes,
   and their fish in that tank count as fed from that moment.

   Friends. "Add friend" (in their aquarium, on their card, on a note they left you, or on a search
   result) sends them a friend request: a 'friend' note in their inbox, with your own code so they can
   answer. They're in your list at once, marked "Request sent", to visit any time. Their answer is a
   'friend' note back (with yes); a request from someone you already asked counts as their answer too.
   A request to you waits at the top of the Friends page (Accept or Not now). Signed in, sending a
   request opens your aquarium to visitors, so they can add you back.

   Finding anglers, and who is playing now. Every angler whose aquarium is open has a small public card
   in the directory, anglers/{code} (js/sync.js): their name (and in small letters, to search by), avatar,
   level and fish, and whether they're playing now (what they're doing, and when it was last written:
   every couple of minutes while the game is in front of them, and once more as they leave). The Friends
   page searches it by the start of a name, or finds a code or a link. Your friends' cards are watched
   while you play: the list shows who is fishing now, and where, and a friend who starts playing gets a
   word ("Mira just started fishing!"). "Let friends see when I'm playing" (on the Friends page) keeps
   your card to your name and fish alone. Waters you haven't found yet stay unnamed.

   Great catches, and cheering them on. A great catch (a Legendary or an Extreme, or any shimmering fish)
   goes on your card too (c: its kind, its shimmer form, whether it's new to your journal, and a key of
   its own), with the card's next write. Friends playing at the same moment see it land ("Mira just landed
   a Megalodon! Their first ever!") with a Cheer button, which leaves you a cheer note (one of a dozen
   cheers, picked at random: "Your friend Mira says “Way to nab that Megalodon!”"). Cheers are only for
   playing together: one is shown as it arrives and cleared at once, and one that waited while you were
   away is cleared without a word. A friend's catch can be cheered from their row on the Friends page for
   a few minutes too. Hiding when you play keeps your catches to yourself as well.

   Your visitors' book. Notes left for you arrive while you play (live) or the next time you come back.
   Each is kept in the save (the last 40), the friend's meal counted for your tank, and the note cleared
   from the cloud. New ones glow on the Lodge in the wheel (and the helm), a little bowl floats up by the
   Aquarium button, and they are marked seen once you have looked at the Friends page.

   Without the cloud (Sync.enabled false) the page says so; signed out, you can still visit, and a sign-in
   button explains what signing in adds. */
'use strict';
const Social = (() => {
  let winFish = [];
  let api = null, page = 'friends', live = null, liveCode = null, firstBatch = true, pubT = 0, pubAt = 0, pubBusy = null, pubSig = '';
  let opening = false, removeArmed = null, removeT = 0, codeErr = '', seenT = 0, wasUid = null;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
  const FEED_GAP = 3 * 3600e3; // a visitor feeds each of a friend's tanks at most this often
  const GAP = 16000; // the showcase is written at most this often (the rules allow every 15 s)
  const MAX_NOTES = 40, MAX_FRIENDS = 60, MAX_ASKS = 30;
  const NOPE_FOR = 30 * 864e5; // a request you said Not now to isn't shown again for this long

  /* ================= What is kept, in the save ================= */
  // save.social: { code, friends: [{ code, name, at, fish, tanks, seen, st }], notes: [{ key, kind, name,
  // code, tank, at, seen, sub }], fed: { [code]: { [tank]: when you last fed it } }, asks: [{ code, name, av,
  // at }] (friend requests to you, waiting for an answer), nope: { [code]: when you said Not now }, hide
  // (true: friends don't see when you're playing) }. A friend with st 'sent' hasn't answered your request yet.
  function st() {
    const s = api.getSave();
    if (!s.social || typeof s.social !== 'object') s.social = {};
    const o = s.social;
    if (!CODE_RE.test(o.code || '')) delete o.code;
    if (!Array.isArray(o.friends)) o.friends = [];
    if (!Array.isArray(o.notes)) o.notes = [];
    if (!o.fed || typeof o.fed !== 'object') o.fed = {};
    if (!o.nope || typeof o.nope !== 'object') o.nope = {};
    if (!Array.isArray(o.asks)) {
      // (before friend requests, an angler who added you left an "added you as a friend" note, and you
      // could add them back: any you haven't are requests now)
      o.asks = [];
      for (const n of o.notes) if (n.kind === 'friend' && n.code && !o.friends.some(f => f.code === n.code) && !o.asks.some(a => a.code === n.code))
        o.asks.push({ code: n.code, name: n.name, at: n.at, ...(Avatars.valid(n.av) ? { av: n.av } : {}) });
      o.asks = o.asks.slice(0, MAX_ASKS);
    }
    return o;
  }
  // where you stand with an angler: 'friend', 'sent' (you asked; no answer yet), 'asked' (they asked you), or null
  function stateOf(code) {
    const S = st(), f = S.friends.find(x => x.code === code);
    return f ? (f.st === 'sent' ? 'sent' : 'friend') : S.asks.some(a => a.code === code) ? 'asked' : null;
  }
  const myName = () => Board.angler.name;
  const myAv = () => { const av = Avatars.forCloud(); return av ? { av } : {}; };
  const signedIn = () => !!Sync.uid;
  const unseen = () => (api ? st().notes.filter(n => !n.seen).length : 0);
  const newCode = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
  // the code in a link, or typed in on its own
  function codeIn(text) {
    const t = String(text || '').trim(), m = /(?:[?&#](?:a|visit)=)([A-Za-z0-9]{6})/.exec(t) || /^([A-Za-z0-9]{6})$/.exec(t.replace(/[\s-]/g, ''));
    const c = m ? m[1].toUpperCase() : '';
    return CODE_RE.test(c) ? c : null;
  }
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const linkFor = code => `${base()}visit/?a=${code}`;
  const ago = ms => {
    const m = Math.round((Date.now() - ms) / 60000);
    return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 120 ? 'an hour ago' : m < 48 * 60 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago`;
  };
  const tankName = t => (TANKS[t] ? TANKS[t].name : 'aquarium');

  /* ================= Your showcase ================= */
  function shelfData() {
    const s = api.getSave(), snap = Tank.shareSnap();
    const av = Avatars.forCloud(s), ach = achOf(s);
    return { v: 1, uid: Sync.uid, name: myName(), ...(av ? { av } : {}), ...(ach ? { ach } : {}), snap: JSON.stringify(snap), fish: snap.net.length, tanks: snap.tier + 1, level: api.levelOf(s.xp || 0) };
  }
  // the badges you have earned, for your friends to see on your card (not while you keep your figures
  // off the leaderboards, nor while the cloud won't take them yet)
  function achOf(s) {
    if (Board.angler.hidden || Avatars.held()) return '';
    return Object.keys((s.ach && s.ach.got) || {}).filter(id => /^[a-z0-9-]{1,24}$/.test(id)).join(',').slice(0, 4000);
  }
  // open your aquarium to visitors: a code of its own, and its first showcase (null if that can't be done)
  async function ensureShelf() {
    const S = st();
    if (S.code) return S.code;
    if (!signedIn()) return null;
    const B = await Sync.social().catch(() => null);
    if (!B) return null;
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        if (await Avatars.write(shelfData(), d => B.claim(code, d))) {
          S.code = code; api.persist();
          pubAt = Date.now(); pubSig = sigOf(shelfData());
          listen();
          // (and its card in the directory, so friends can find you)
          setTimeout(() => beat(), 300);
          return code;
        }
      } catch (e) { return null; }
    }
    return null;
  }
  const sigOf = d => `${d.name}|${d.av || ''}|${d.ach || ''}|${d.snap}`;
  // the game saved: send the showcase on a little later, if it has changed
  function changed() {
    stir();
    if (!api || !st().code || !signedIn() || Tank.visiting) return;
    clearTimeout(pubT);
    pubT = setTimeout(() => publish(), 20000);
  }
  async function publish(now) {
    const S = st();
    if (!S.code || !signedIn() || Tank.visiting) return false;
    const d = shelfData(), sig = sigOf(d);
    if (sig === pubSig && !now) return true;
    const wait = GAP - (Date.now() - pubAt);
    if (wait > 0) { clearTimeout(pubT); pubT = setTimeout(() => publish(), wait + 60); return false; }
    if (pubBusy) return pubBusy;
    pubBusy = (async () => {
      try {
        const B = await Sync.social();
        if (!B) return false;
        pubAt = Date.now();
        await Avatars.write(d, x => B.put(S.code, x));
        // (sent without the avatar and badges, if the cloud wouldn't take them yet: what was sent is what is kept)
        pubSig = Avatars.held() ? sigOf(shelfData()) : sig;
        return true;
      } catch (e) { return false; } finally { pubBusy = null; }
    })();
    return pubBusy;
  }

  /* ================= Your visitors' book ================= */
  async function listen() {
    const S = st();
    if (!S.code || !signedIn()) { stop(); return; }
    if (live && liveCode === S.code) return;
    stop();
    const B = await Sync.social().catch(() => null);
    if (!B || !B.listen || live) return;
    liveCode = S.code; firstBatch = true;
    try { live = B.listen(S.code, inbox, () => { stop(); setTimeout(listen, 60000); }); } catch (e) { live = null; liveCode = null; }
  }
  function stop() { if (live) { try { live(); } catch (e) { /* gone */ } } live = null; liveCode = null; }
  // (while the game is out of sight, you're away: notes stay in the cloud, where your notifications find
  // them and sum them up; they're taken as soon as you're back)
  let held = null;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && held) { const l = held; held = null; firstBatch = true; inbox(l); } });
  /* A note is cleared from the cloud only once the save that holds it is safely there too
     (Sync.onSaved). Opening the game on a device that is behind (another device played since), the
     notes can be taken in a moment before the newer save arrives from the cloud and replaces this one;
     they are then still in the cloud, and taken in again with the newer save. (A note already in the
     book goes as soon as this device's save is in the cloud as it stands.) */
  const pend = new Map();
  const dropNote = (id, at) => {
    const code = st().code;
    if (code) Sync.social().then(B => B && (B.dropIf ? B.dropIf(code, id, at) : B.drop(code, id))).catch(() => {});
  };
  function clearSaved(upTo) { for (const [id, p] of [...pend]) if (p.t <= upTo) { pend.delete(id); dropNote(p.id, p.at); } }
  function clearLater(n) { const p = pend.get(n.id); if (!p || p.at !== n.at) pend.set(n.id, { id: n.id, at: n.at, t: Date.now() }); }
  function inbox(list) {
    if (document.hidden) { held = list; return; }
    const S = st(), fresh = [];
    for (const n of list || []) if (n && n.kind === 'cheer') cheerIn(n, firstBatch);
    for (const n of list || []) {
      if (!n || !['fed', 'friend', 'gift'].includes(n.kind)) continue;
      // (a gift is a decoration or a sticker the game knows; anything else is dropped)
      const gift = n.kind === 'gift' && giftOk(n.what, n.item) ? { what: n.what, id: n.item } : null;
      if (n.kind === 'gift' && !gift) { Sync.social().then(B => B && B.drop(S.code, n.id)).catch(() => {}); continue; }
      const key = `${n.id}@${n.at}`;
      if (!S.notes.some(x => x.key === key) && !handled.has(key)) {
        const rec = {
          key, kind: n.kind, name: String(n.name || 'An angler').slice(0, 24), code: CODE_RE.test(n.code || '') && n.code !== S.code ? n.code : null,
          tank: n.kind === 'fed' ? Math.max(0, Math.min(TANKS.length - 1, n.tank | 0)) : null, at: Math.min(+n.at || Date.now(), Date.now()), seen: false,
          ...(gift ? { what: gift.what, item: gift.id } : {}), ...(Avatars.valid(n.av) ? { av: n.av } : {}),
        };
        handled.add(key);
        // (a friend request, or an answer to yours; one with nothing new in it isn't written in the book)
        if (rec.kind === 'friend' && !friendNote(rec, n.yes === true)) { clearLater(n); continue; }
        S.notes.push(rec); fresh.push(rec);
        if (rec.kind === 'fed') Tank.friendFed(rec.tank, rec.at);
        // a gift goes into the gift box in the aquarium (Decorations), for you to place where you like
        if (gift) Tank.receiveGift({ what: gift.what, id: gift.id, from: rec.name, fa: rec.av, at: rec.at, key });
        const f = rec.code && S.friends.find(x => x.code === rec.code);
        if (f) { f.name = rec.name; if (rec.av) f.av = rec.av; else delete f.av; }
      }
      // (read: cleared from the cloud once this save is safely there)
      clearLater(n);
    }
    const wasFirst = firstBatch;
    firstBatch = false;
    if (fresh.length) {
      S.notes.sort((a, b) => b.at - a.at);
      if (S.notes.length > MAX_NOTES) S.notes.length = MAX_NOTES;
      api.persist();
    }
    if (Sync.clean) clearSaved(Date.now());
    if (!fresh.length) return;
    dot();
    const fed = fresh.filter(n => n.kind === 'fed');
    if (fed.length) api.friendFed(fed.length);
    // while you play, a friendly word as it happens; coming back, one word for all that came while you
    // were away (and the glow and the book say it all)
    if (!wasFirst) {
      const n = fresh[0];
      api.toast(n.kind === 'fed' ? `🐟 ${n.name} just fed your fish in the ${tankName(n.tank)}!` : n.kind === 'gift' ? `🎁 ${n.name} sent you ${giftName(n.what, n.item)}! It's waiting in your aquarium's gift box.`
        : n.sub === 'ok' ? `💛 ${n.name} accepted your friend request! You'll see when they're fishing.` : `💛 ${n.name} wants to be friends! Answer in the Anglers' Lodge.`, '#ffcf9e', 5600,
        // (tapped: to the tank they fed, the gift box, or the Lodge's Friends page)
        { go: n.kind === 'fed' ? (Number.isInteger(n.tank) ? `tank:${n.tank}` : 'tank') : n.kind === 'gift' ? 'gifts' : 'lodge:friends' });
    } else api.toast(awayWords(fresh), '#ffcf9e', 6000, { go: 'lodge:friends' });
    if (isOpen() && page === 'friends') renderFriends();
    if (fresh.some(n => n.kind === 'friend')) { watch(); if (Tank.visiting) Tank.refreshVisit(); }
  }
  const handled = new Set();
  /* A friend note: a request, or the answer to one of yours. Their answer (or their own request, if you
     had asked them too) makes you friends; a request from someone already your friend is answered
     quietly; one from someone you said Not now to lately is let go. False: nothing worth writing down. */
  function friendNote(rec, yes) {
    const S = st();
    if (!rec.code) return false;
    const f = S.friends.find(x => x.code === rec.code);
    S.asks = S.asks.filter(a => a.code !== rec.code);
    if (f) {
      if (f.st === 'sent') { delete f.st; f.at = rec.at; rec.sub = 'ok'; return true; }
      if (!yes) sendFriend(rec.code, true).catch(() => {});
      return false;
    }
    if (S.nope[rec.code] && Date.now() - S.nope[rec.code] < NOPE_FOR) return false;
    delete S.nope[rec.code];
    rec.sub = 'ask';
    S.asks.unshift({ code: rec.code, name: rec.name, at: rec.at, ...(rec.av ? { av: rec.av } : {}) });
    if (S.asks.length > MAX_ASKS) S.asks.length = MAX_ASKS;
    return true;
  }
  // what friends did while you were away, in a sentence: "Mira fed your fish in the Reed Tank." or
  // "While you were away, Mira and Jun fed your fish, and Sam sent you a gift."
  function awayWords(notes) {
    const names = kind => [...new Set(notes.filter(n => n.kind === kind).map(n => n.name))];
    const who = xs => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`);
    const fed = names('fed'), gave = names('gift'), gifts = notes.filter(n => n.kind === 'gift').length;
    const asked = [...new Set(notes.filter(n => n.kind === 'friend' && n.sub !== 'ok').map(n => n.name))];
    const okd = [...new Set(notes.filter(n => n.kind === 'friend' && n.sub === 'ok').map(n => n.name))];
    const tanks = [...new Set(notes.filter(n => n.kind === 'fed').map(n => tankName(n.tank)))];
    const bits = [];
    if (fed.length) bits.push(`${who(fed)} fed your fish${tanks.length === 1 ? ` in the ${tanks[0]}` : ''}`);
    if (gave.length) bits.push(`${who(gave)} sent you ${gifts === 1 ? 'a gift' : `${gifts} gifts`}`);
    if (okd.length) bits.push(`${who(okd)} accepted your friend request`);
    if (asked.length) bits.push(`${who(asked)} sent you ${asked.length === 1 ? 'a friend request' : 'friend requests'}`);
    const icon = fed.length ? '🐟' : gave.length ? '🎁' : '💛';
    return `${icon} While you were away, ${bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}`}.`;
  }
  // new notes glow on the Lodge (and so on the helm), and on the Friends tab inside it
  // (or a new avatar, earned with a badge and not yet seen: moonlight)
  function dot() {
    const b = $('#btn-board'), n = unseen(), w = Avatars.waiting(), tr = typeof Trade !== 'undefined' ? Trade.unseen() : 0;
    const asks = api ? st().asks.length : 0; // (a friend request glows until it's answered)
    if (b) {
      b.classList.toggle('notify', n > 0 || w > 0 || tr > 0 || asks > 0);
      if (n || asks) b.dataset.glow = 'friend'; else if (tr) b.dataset.glow = 'trade'; else if (w) b.dataset.glow = 'avatar'; else delete b.dataset.glow;
      b.setAttribute('aria-label', `Anglers' Lodge${asks ? `: ${asks === 1 ? 'a friend request' : `${asks} friend requests`} to answer` : n ? `: ${n} new ${n === 1 ? 'note' : 'notes'} in your visitors' book` : tr ? `: ${tr === 1 ? 'news' : `${tr} pieces of news`} in the Marketplace` : w ? `: ${w === 1 ? 'a new avatar' : `${w} new avatars`} to see` : ''}`);
    }
    const t = document.querySelector('#lodge-pages [data-page="friends"]'), live = liveCount();
    if (t) {
      t.classList.toggle('has-new', n > 0 || w > 0 || asks > 0);
      // (a green count: friends playing now)
      if (live) t.dataset.live = live; else delete t.dataset.live;
    }
    if (b) { if (live) b.dataset.live = live; else delete b.dataset.live; }
    const tm = document.querySelector('#lodge-pages [data-page="market"]');
    if (tm) tm.classList.toggle('has-new', tr > 0);
    if (typeof Festival !== 'undefined') Festival.dot();
    if (isOpen() && page === 'friends') { const me = $('#lodge-friends .fr-me'); if (me && me.classList.contains('waiting') !== w > 0) renderFriends(); }
    const ab = document.querySelector('#lb-me .lb-avbtn');
    if (ab) ab.classList.toggle('av-new', w > 0);
  }
  function markSeen() {
    const S = st();
    if (!S.notes.some(n => !n.seen)) return;
    for (const n of S.notes) n.seen = true;
    api.persist();
    dot();
  }

  /* ================= Visiting ================= */
  async function visit(raw, from, o = {}) {
    const code = codeIn(raw);
    if (!code) { api.toast("That doesn't look like an aquarium code: it's six letters and numbers, like K7QM2P.", '#ff9a8a', 4200); return false; }
    // your own: your own aquarium
    if (code === st().code) { closeLodge(); setTimeout(() => api.openTank(), 300); return true; }
    if (opening) return false;
    opening = true;
    try {
      const B = await Sync.social().catch(() => null);
      if (!B) { api.toast("Visiting friends needs the cloud, which isn't available here.", '#ff9a8a', 4200); return false; }
      let shelf = null;
      try { shelf = await B.get(code); } catch (e) { api.toast("Couldn't reach the cloud just now. Please try again in a moment.", '#ff9a8a', 4200); return false; }
      if (!shelf) { api.toast("There's no aquarium under that code. Check the link and try again.", '#ff9a8a', 4200); return false; }
      let snap = null;
      try { snap = JSON.parse(shelf.snap); } catch (e) { snap = null; }
      if (!snap || typeof snap !== 'object') { api.toast("That aquarium couldn't be opened. Please try again later.", '#ff9a8a', 4200); return false; }
      const name = Board.nameOk(shelf.name) ? shelf.name : 'An angler';
      const S = st(), f = S.friends.find(x => x.code === code);
      looked.set(`s:${code}`, { t: Date.now(), v: shelf });
      if (f) { learn(f, shelf); f.seen = Date.now(); api.persist(); }
      const go = () => {
        // (from a friend's card, Send a gift: their gift box opens as you arrive)
        if (!Tank.visit(snap, hooks(code, name, shelf), { gift: !!o.gift })) { api.toast('Close your own aquarium first, then try again.', '#ff9a8a', 3600); return; }
        api.play('tankOpen');
      };
      if (isOpen()) { closeLodge(); setTimeout(go, 320); } else go();
      return true;
    } finally { opening = false; }
  }
  /* ---------- gifts: a decoration of yours, or a sticker bought for giving ---------- */
  const giftOk = (what, id) => (what === 'deco' ? !!Deco.DEF[id] : what === 'sticker' ? !!Stickers.DEF[id] : false) && /^[a-z0-9-]{1,24}$/.test(id);
  const aAn = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
  const giftName = (what, id) => what === 'sticker' ? `${aAn((Stickers.DEF[id] || {}).name || 'sticker')} sticker` : aAn((Deco.DEF[id] || {}).name || 'decoration');
  const nonce = () => Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
  // a note just left for them: their notifications look soon (if they have them on), rather than whenever
  // their aquarium next needs them. Nothing is said about who, or what: it only wakes the sender.
  async function poke(code, shelf) {
    try {
      const uid = (shelf && shelf.uid) || ((await (await Sync.social()).get(code)) || {}).uid;
      const P = uid && uid !== Sync.uid ? await Sync.push() : null;
      if (P) await P.poke(uid);
    } catch (e) { /* no notifications there, or nudged a moment ago */ }
  }
  /* A meal left for a friend is kept on this device (the outbox) until the cloud has its note: if it
     can't be written just now (no connection, or the game is closed before it goes), it is sent when the
     game next starts or comes back, for as long as the meal is still news (FEED_GAP). */
  const OUTBOX_KEY = 'tidesong.outbox.v1';
  const outbox = () => { try { const l = JSON.parse(localStorage.getItem(OUTBOX_KEY)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const keepOutbox = l => { try { if (l.length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(l)); else localStorage.removeItem(OUTBOX_KEY); } catch (e) { /* storage unavailable */ } };
  const sameNote = (x, o) => x.code === o.code && x.id === o.id;
  let flushing = false, flushT = 0;
  async function leave(o) {
    keepOutbox(outbox().filter(x => !sameNote(x, o)).concat(o));
    const ok = await deliver(o);
    if (!ok) { clearTimeout(flushT); flushT = setTimeout(flushOutbox, 60000); }
    return ok;
  }
  async function deliver(o) {
    const sent = () => keepOutbox(outbox().filter(x => !(sameNote(x, o) && x.t <= o.t)));
    try {
      const B = await Sync.social();
      if (!B || !Sync.uid || o.uid !== Sync.uid) return false;
      await Promise.race([Avatars.write(o.d, d => B.note(o.code, o.id, d)), new Promise((_, no) => setTimeout(() => no(new Error('no answer')), 15000))]);
      sent();
      return true;
    } catch (e) {
      // (refused: it reached them a moment ago, from here or another of your devices, or it never will)
      if (e && /permission/i.test(`${e.code || ''} ${e.message || ''}`)) sent();
      return false;
    }
  }
  async function flushOutbox() {
    if (flushing || !api || !signedIn() || document.hidden) return;
    const now = Date.now(), list = outbox().filter(o => o && now - o.t < FEED_GAP && o.t <= now);
    keepOutbox(list);
    if (!list.length) return;
    flushing = true;
    try {
      for (const o of list) if (o.uid === Sync.uid && await deliver(o)) poke(o.code);
    } finally { flushing = false; }
    if (outbox().some(o => o.uid === Sync.uid)) { clearTimeout(flushT); flushT = setTimeout(flushOutbox, 60000); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) flushOutbox(); });
  window.addEventListener('online', () => flushOutbox());
  function hooks(code, name, shelf) {
    const S = st();
    return {
      name,
      av: Avatars.of({ av: shelf && shelf.av, name }),
      isFriend: () => stateOf(code) === 'friend',
      // 'friend', 'sent' (asked, no answer yet), 'asked' (they asked you) or null
      friendState: () => stateOf(code),
      befriend: () => befriend(code, name, shelf),
      signIn: () => Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]),
      fedAt: t => { const v = (S.fed[code] || {})[t] || 0; return Date.now() - v < FEED_GAP ? v : 0; },
      canFeed: t => {
        if (!Sync.enabled) return { why: 'cloud' };
        if (!signedIn()) return { why: 'signin' };
        if (Date.now() - ((S.fed[code] || {})[t] || 0) < FEED_GAP) return { why: 'done' };
        return { ok: true };
      },
      onFeed: async t => {
        (S.fed[code] = S.fed[code] || {})[t] = Date.now();
        // (only the last few dozen anglers fed are remembered)
        const keys = Object.keys(S.fed);
        if (keys.length > MAX_FRIENDS) for (const k of keys.slice(0, keys.length - MAX_FRIENDS)) delete S.fed[k];
        api.persist();
        api.note('friendfed');
        if (!Sync.uid) return false;
        const mine = S.code;
        const ok = await leave({ code, id: `fed-${t}-${Sync.uid}`, uid: Sync.uid, t: Date.now(),
          d: { v: 1, kind: 'fed', by: Sync.uid, name: myName(), ...myAv(), tank: t, ...(mine ? { code: mine } : {}) } });
        if (ok) poke(code, shelf);
        return ok;
      },
      canGift: () => (!Sync.enabled ? { why: 'cloud' } : !signedIn() ? { why: 'signin' } : { ok: true }),
      // a gift to this angler: true once it is in their inbox (the caller then takes it from yours)
      gift: async (what, id) => {
        if (!giftOk(what, id)) return false;
        try {
          const B = await Sync.social(), mine = S.code;
          if (!B) return false;
          const nid = `gift-${Sync.uid}-${nonce()}`;
          await Avatars.write({ v: 1, kind: 'gift', by: Sync.uid, name: myName(), ...myAv(), what, item: id, ...(mine ? { code: mine } : {}) }, d => B.note(code, nid, d));
          poke(code, shelf);
          api.note('giftsent');
          return true;
        } catch (e) { return false; }
      },
      giftName,
      onLeave: () => { const f = S.friends.find(x => x.code === code); if (f) f.seen = Date.now(); api.persist(); },
    };
  }
  /* Add friend: a friend request to them, or, if they asked you, your yes. They're in your list at once
     (a request, marked so until they answer). Signed out, signing in comes first, so they know who it's
     from. shelf: what is known of them (their showcase, or their card in the directory). */
  async function befriend(code, name, shelf, av) {
    const S = st();
    if (!CODE_RE.test(code || '') || code === S.code) return false;
    if (!signedIn()) {
      api.toast(`Sign in to send ${name} a friend request, so they know who it's from.`, '#ffcf9e', 5200, { go: 'cloud' });
      if (Sync.enabled && !Sync.inApp) Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]);
      return false;
    }
    const was = stateOf(code), ask = S.asks.find(a => a.code === code);
    if (was === 'friend' || was === 'sent') return true;
    // (their avatar: from their showcase or card, or from the note they left)
    const fav = shelf && Avatars.valid(shelf.av) ? shelf.av : Avatars.valid(av) ? av : ask && Avatars.valid(ask.av) ? ask.av : null;
    S.friends.unshift({ code, name, at: Date.now(), fish: shelf ? shelf.fish | 0 : 0, tanks: shelf ? Math.max(1, shelf.tanks | 0) : 1, seen: Date.now(),
      ...(fav ? { av: fav } : {}), ...(shelf && typeof shelf.uid === 'string' ? { uid: shelf.uid } : {}), ...(shelf && shelf.level > 0 ? { level: shelf.level | 0 } : {}), ...(ask ? {} : { st: 'sent' }) });
    if (S.friends.length > MAX_FRIENDS) S.friends.length = MAX_FRIENDS;
    S.asks = S.asks.filter(a => a.code !== code);
    delete S.nope[code];
    api.persist();
    api.note('friend');
    const opened = !S.code;
    api.toast(ask ? `💛 You and ${name} are friends now! You'll see when they're fishing.` : `💛 Friend request sent to ${name}. You can visit their aquarium while you wait.`, '#ffcf9e', 4800, { go: 'lodge:friends' });
    watch();
    dot();
    // they hear of it, with your own code so they can answer (and visit back)
    try {
      await sendFriend(code, !!ask, shelf);
      if (opened && S.code) setTimeout(() => api.toast('Your aquarium is open to visitors now, so friends can find you and add you back.', '#ffcf9e', 4600), 900);
    } catch (e) { /* they'll not hear this time */ }
    return true;
  }
  // a friend request (yes: the answer to theirs), as a note in their inbox
  async function sendFriend(code, yes, shelf) {
    const mine = await ensureShelf(), B = await Sync.social();
    if (!B || !Sync.uid) return false;
    const d = { v: 1, kind: 'friend', by: Sync.uid, name: myName(), ...myAv(), ...(mine ? { code: mine } : {}) };
    const put = x => Avatars.write(x, y => B.note(code, `friend-${Sync.uid}`, y));
    // (the answer says so, where the cloud takes it; their game knows it either way)
    if (yes) { try { await put({ ...d, yes: true }); } catch (e) { await put(d); } } else await put(d);
    poke(code, shelf);
    return true;
  }
  // Not now: their request goes, and theirs again isn't shown for a while
  function decline(code) {
    const S = st();
    S.asks = S.asks.filter(a => a.code !== code);
    S.nope[code] = Date.now();
    for (const k of Object.keys(S.nope)) if (Date.now() - S.nope[k] > NOPE_FOR) delete S.nope[k];
    api.persist();
    dot();
  }

  /* ================= Friends' cards and their figures =================
     A friend's card (js/profile.js) and the leaderboards' Friends view (js/board.js) read two public
     records: the friend's showcase, aquaria/{code} (their name, avatar, level, fish, tanks and the badges
     they have earned), and their leaderboard entry, board/{uid} (every figure the boards show). Each is
     kept for two minutes once fetched. What a showcase says of a friend (their name, avatar, uid, fish and
     tanks) is kept in the friend's record too, so the friends list stays up to date. */
  const looked = new Map(), LOOK_TTL = 120000;
  async function lookup(key, fetch, fresh) {
    const c = looked.get(key);
    if (c && !fresh && Date.now() - c.t < LOOK_TTL) return c.v;
    const v = await fetch();
    looked.set(key, { t: Date.now(), v });
    return v;
  }
  const shelfOf = (code, fresh) => lookup(`s:${code}`, async () => {
    const B = await Sync.social();
    if (!B) throw new Error('no cloud');
    return B.get(code);
  }, fresh);
  const entryOf = (uid, fresh) => lookup(`e:${uid}`, async () => {
    const B = await Sync.board();
    if (!B) throw new Error('no cloud');
    return B.get(uid);
  }, fresh);
  // what a friend's showcase says of them, into their record (true if anything changed)
  function learn(f, shelf) {
    if (!f || !shelf) return false;
    const before = JSON.stringify(f);
    if (Board.nameOk(shelf.name)) f.name = shelf.name;
    if (typeof shelf.uid === 'string' && shelf.uid) f.uid = shelf.uid;
    f.fish = shelf.fish | 0; f.tanks = Math.max(1, shelf.tanks | 0);
    if (shelf.level > 0) f.level = shelf.level | 0;
    if (Avatars.valid(shelf.av)) f.av = shelf.av; else delete f.av;
    return JSON.stringify(f) !== before;
  }
  // one angler's showcase and entry, by their code (entry: null when they keep off the boards, or
  // undefined when it couldn't be read)
  async function anglerData(code, fresh) {
    const shelf = await shelfOf(code, fresh);
    const f = st().friends.find(x => x.code === code);
    if (f && shelf && learn(f, shelf)) api.persist();
    // (a showcase since closed: their entry is still found by the uid known from before)
    const uid = (shelf && shelf.uid) || (f && f.uid);
    let entry = null;
    if (uid) { try { entry = await entryOf(uid, fresh); } catch (e) { entry = undefined; } }
    return { shelf, entry };
  }
  // every friend's leaderboard entry, for the Friends view of the boards: [{ f, e }] (e null for a friend
  // who keeps off the boards, undefined for one that couldn't be read just now, or whose uid isn't known).
  // A friend whose uid isn't known yet is looked up from their showcase once.
  async function friendsEntries() {
    const fr = answered();
    if (!fr.length) return [];
    const B = await Sync.board();
    if (!B) throw new Error('no cloud');
    let learned = false;
    await Promise.all(fr.filter(f => !f.uid).map(f => shelfOf(f.code).then(sh => { if (learn(f, sh)) learned = true; }).catch(() => {})));
    if (learned) api.persist();
    return Promise.all(fr.filter(f => f.uid !== Sync.uid).map(f => (f.uid ? entryOf(f.uid).then(e => ({ f, e }), () => ({ f, e: undefined })) : { f, e: undefined })));
  }
  function removeFriend(code) {
    const S = st();
    S.friends = S.friends.filter(x => x.code !== code);
    api.persist();
    watch();
    if (isOpen() && page === 'friends') renderFriends();
  }

  /* ================= Your card in the directory, and when you're playing =================
     Written while the game is in front of you, signed in with your aquarium open: as you start (a time
     at the game starts after ten minutes away), every couple of minutes, soon after what you're doing
     changes (another water, your aquarium, a friend's), and once more as you leave ('' then). The cloud
     takes one write every 40 seconds at most. Hiding it (S.hide) keeps the card to your name and fish:
     on 0, nothing about when or where. */
  const HERE_KEY = 'tidesong.here.v1', BEAT = 150e3, ONLINE = 4.5 * 60e3, NEW_TIME = 10 * 60e3;
  let DIR_GAP = 42e3;
  let dirAt = 0, dirT = 0, dirBusy = false, sessOn = 0, sessUid = null, goneAt = 0, lastW = null, lastDir = '', noNk = false, watchT = 0;
  const here = () => { try { return JSON.parse(localStorage.getItem(HERE_KEY)) || {}; } catch (e) { return {}; } };
  const keepHere = () => { try { localStorage.setItem(HERE_KEY, JSON.stringify({ uid: Sync.uid, on: sessOn, t: dirAt })); } catch (e) { /* storage unavailable */ } };
  // what you're doing now, as your friends see it ('' while away, or keeping it to yourself)
  function doingNow() {
    if (!api || st().hide || document.hidden) return '';
    if (Tank.visiting) return 'visit';
    if (Tank.isOpen) return 'tank';
    const loc = api.getSave().loc;
    return /^[a-z]{1,16}$/.test(loc || '') ? loc : '';
  }
  function dirData() {
    const s = api.getSave(), name = myName(), av = Avatars.forCloud(s), hide = !!st().hide;
    return { v: 1, uid: Sync.uid, name, ...(noNk ? {} : { nk: name.toLowerCase() }), ...(av ? { av } : {}), level: api.levelOf(s.xp || 0), fish: s.net.length, tanks: s.netTier + 1, on: hide ? 0 : sessOn, w: doingNow(), ...(myCatch && !hide && !noCatch ? { c: myCatch } : {}) };
  }
  // a new time at the game (on the first write, or after ten minutes away)
  function newTime() {
    const h = here();
    if (h.uid === Sync.uid && h.on && Date.now() - (h.t || 0) < NEW_TIME) { sessOn = h.on; dirAt = Math.max(dirAt, h.t || 0); } else sessOn = Date.now();
    sessUid = Sync.uid;
  }
  async function beat(now) {
    clearTimeout(dirT);
    if (!api || !Sync.uid || !Sync.enabled || !st().code) return;
    if (sessUid !== Sync.uid) newTime();
    const wait = DIR_GAP - (Date.now() - dirAt);
    if (wait > 0) { if (!document.hidden || now) dirT = setTimeout(() => beat(now), wait + 80); return; }
    if (dirBusy) return;
    dirBusy = true;
    const d = dirData(), code = st().code;
    try {
      const B = await Sync.dir();
      if (!B) return;
      dirAt = Date.now();
      try { await Avatars.write(d, x => B.put(code, x)); } catch (e) {
        if (!/permission/i.test(`${e.code || ''} ${e.message || ''}`)) throw e;
        if ('c' in d) {
          // (the cloud's rules from before great catches: the card goes without it, so friends still see
          // you playing, and no catch is put on it again this time at the game)
          const { c, ...noC } = d;
          await Avatars.write(noC, x => B.put(code, x));
          noCatch = true;
        } else if ('nk' in d) {
          // (a name whose small letters the cloud reckons differently: written without them, so not found by name)
          noNk = true;
          const { nk, ...bare } = d;
          await Avatars.write(bare, x => B.put(code, x));
        } else throw e;
      }
      lastW = d.w; lastDir = dirSig(d);
      keepHere();
    } catch (e) { /* offline, or the cloud's rules not yet published: tried again on the next beat */ }
    finally { dirBusy = false; }
    if (!document.hidden) dirT = setTimeout(beat, BEAT);
  }
  const dirSig = d => `${d.name}|${d.av || ''}|${d.level}|${d.fish}|${d.tanks}|${d.on}|${d.c ? d.c.k : ''}`;
  // something changed (a water, the aquarium, your name or your fish): the card follows soon
  function stir() {
    if (!api || !Sync.uid || !st().code || document.hidden) return;
    const d = dirData();
    if (d.w !== lastW || dirSig(d) !== lastDir) beat();
  }
  document.addEventListener('visibilitychange', () => {
    if (!api) return;
    if (document.hidden) { goneAt = Date.now(); beat(true); unwatch(); return; }
    if (goneAt && Date.now() - goneAt > NEW_TIME) sessOn = Date.now();
    goneAt = 0;
    beat(); watch();
  });
  window.addEventListener('pagehide', () => { if (api && Sync.uid && st().code && lastW) beat(true); });

  /* ---------- your friends, as they play ---------- */
  const pres = new Map(); // code -> their card, as last seen
  let watchOff = null, watchSig = '', watchFirst = true, startedQ = [], startedT = 0;
  const isLive = d => !!(d && d.w && d.on && Date.now() - d.at < ONLINE);
  // friends who have answered (or are friends from before requests): their cards are watched
  const answered = () => st().friends.filter(f => !f.st);
  function watch() {
    clearTimeout(watchT);
    if (!api) return;
    const codes = answered().map(f => f.code).sort(), sig = codes.join(',');
    if (!Sync.uid || !Sync.enabled || document.hidden || !codes.length) { unwatch(); return; }
    if (watchOff && sig === watchSig) return;
    unwatch();
    watchSig = sig;
    Sync.dir().then(B => {
      if (!B || !B.watch || watchSig !== sig || watchOff) return;
      try { watchOff = B.watch(codes, seen, () => { unwatch(); watchT = setTimeout(watch, 60000); }); } catch (e) { watchOff = null; }
    }).catch(() => {});
  }
  function unwatch() { if (watchOff) { try { watchOff(); } catch (e) { /* gone */ } } watchOff = null; watchSig = ''; ckSeen.clear(); }
  function seen(list) {
    const S = st(), first = watchFirst && pres.size === 0;
    let learned = false;
    for (const d of list || []) {
      if (!d || !CODE_RE.test(d.code || '')) continue;
      const prev = pres.get(d.code), f = S.friends.find(x => x.code === d.code);
      pres.set(d.code, d);
      if (!f || f.st) continue;
      if (learn(f, d)) learned = true;
      // a friend who has just come to the game (a new time at it, while you were watching)
      if (isLive(d) && prev && prev.on !== d.on) startedQ.push({ name: f.name, w: d.w });
      // a great catch of theirs, landed while you were watching (one from before is only noted)
      const c = d.c && typeof d.c === 'object' && typeof d.c.k === 'string' && isGreat(d.c.i, d.c.v | 0) ? d.c : null;
      if (c && ckSeen.has(d.code) && ckSeen.get(d.code) !== c.k && isLive(d)) catchQ.push({ code: f.code, name: f.name, c });
      ckSeen.set(d.code, c ? c.k : '');
    }
    watchFirst = false;
    if (learned) api.persist();
    if (first) {
      // as you come to the game: who is playing already (once in a while, not every time it reloads)
      const on = answered().filter(f => isLive(pres.get(f.code)));
      let last = 0;
      try { last = +sessionStorage.getItem('tidesong.liveSaid') || 0; } catch (e) { last = 0; }
      if (on.length && Date.now() - last > 30 * 60e3) {
        try { sessionStorage.setItem('tidesong.liveSaid', String(Date.now())); } catch (e) { /* storage unavailable */ }
        const names = on.map(f => f.name);
        setTimeout(() => api.toast(on.length === 1 ? `🎣 ${names[0]} is ${doingWords(pres.get(on[0].code).w)} right now.` : `🎣 ${listWords(names)} are playing right now.`, '#9fe3b0', 5200, { go: 'lodge:friends' }), 2500);
      }
    }
    if (startedQ.length) { clearTimeout(startedT); startedT = setTimeout(saidStarted, 2500); }
    if (catchQ.length) { clearTimeout(catchT); catchT = setTimeout(saidCaught, 400); }
    dot();
    if (isOpen() && page === 'friends') paintFriends();
  }
  function saidStarted() {
    const q = startedQ.splice(0);
    const names = [...new Set(q.map(x => x.name))];
    if (!names.length) return;
    api.play('select');
    api.toast(names.length === 1 ? `🎣 ${names[0]} just started ${startWords(q[0].w)}!` : `🎣 ${listWords(names)} just started playing!`, '#9fe3b0', 5600, { go: 'lodge:friends' });
  }
  const listWords = xs => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`);
  // a water's name, unless it's one you haven't found yet
  function waterName(w) {
    const L = LOCATIONS.find(l => l.id === w);
    if (!L) return null;
    return L.secret && api.levelOf(api.getSave().xp || 0) < L.level ? null : L.name;
  }
  const doingWords = w => (w === 'tank' ? 'in their aquarium' : w === 'visit' ? 'visiting aquariums' : waterName(w) ? `fishing at ${waterName(w)}` : 'fishing somewhere mysterious');
  const startWords = w => (w === 'tank' || w === 'visit' ? 'playing' : waterName(w) ? `fishing at ${waterName(w)}` : 'fishing somewhere mysterious');
  // how many of your friends are playing now
  const liveCount = () => (api ? answered().filter(f => isLive(pres.get(f.code))).length : 0);

  /* ---------- great catches, and cheering them on ---------- */
  const isGreat = (id, v) => typeof id === 'string' && !!SPECIES[id] && (['legendary', 'extreme'].includes(SPECIES[id].rarity) || (v > 0 && v <= 3));
  const CHEER_ROW = 5 * 60e3, CHEER_FRESH = 3 * 60e3;
  let myCatch = null, catchQ = [], catchT = 0, noCatch = false;
  const ckSeen = new Map(); // a friend's code -> the key of their great catch as last seen ('' none)
  const recent = new Map(); // a friend's code -> { c, at }: their great catch, seen land (to cheer for a while)
  const cheered = new Set(); // the keys of catches you have cheered
  const fishWords = (id, v) => `${v && SPECIES[id] ? `${FishGL.formName(id, v)} ` : ''}${SPECIES[id] ? SPECIES[id].name : 'fish'}`;
  const an = w => (/^[aeiou]/i.test(w) ? 'an' : 'a');
  // the cheers, as their angler sees them (n: "Your friend Mira", f: the fish); which one is picked at random
  // by the friend cheering, and sent as its number
  const CHEERS = [
    (n, f) => `${n} is cheering on your catch of ${an(f)} ${f}!`,
    (n, f) => `${n} says “Way to nab that ${f}!”`,
    (n, f) => `${n} says “What a catch! That ${f} is a beauty!”`,
    (n, f) => `${n} says “I can't believe you landed ${an(f)} ${f}!”`,
    (n, f) => `${n} gives your ${f} a round of applause! 👏`,
    (n, f) => `${n} says “Save some fish for the rest of us! Lovely ${f}!”`,
    (n, f) => `${n} says “That ${f} belongs in a museum!”`,
    (n, f) => `${n} tips their hat to your ${f}!`,
    (n, f) => `${n} says “Your aquarium is going to love that ${f}!”`,
    (n, f) => `${n} raises a mug of cocoa to your ${f}! ☕`,
    (n, f) => `${n} says “Now THAT is a fish! Congrats on the ${f}!”`,
    (n, f) => `${n} is telling everyone at the dock about your ${f}!`,
  ];
  // a fish you've just landed: a great one goes on your card at its next write (as soon as the cloud allows)
  function caught(f) {
    if (!api || !f || !isGreat(f.id, f.v | 0)) return;
    myCatch = { i: f.id, v: f.v | 0, n: f.first ? 1 : 0, k: Math.random().toString(36).slice(2, 10).padEnd(8, '0') };
    const go = () => (dirBusy ? setTimeout(go, 1200) : beat());
    go();
  }
  function saidCaught() {
    const q = catchQ.splice(0).slice(-2);
    for (const { code, name, c } of q) {
      const fish = fishWords(c.i, c.v | 0);
      recent.set(code, { c, at: Date.now() });
      api.play('select');
      api.toast(`${c.v ? '✨' : '🎣'} ${name} just landed ${an(fish)} ${fish}!${c.n ? ' Their first ever!' : ''}`,
        c.v ? '#ffe39a' : RARITIES[SPECIES[c.i].rarity].color, 12000,
        { btn: { label: '🎉 Cheer', aria: `Cheer ${name} on`, run: () => cheer(code, c.k) }, go: 'lodge:friends' });
    }
    if (isOpen() && page === 'friends') paintFriends();
  }
  // a friend's great catch that can still be cheered (seen land in the last few minutes, not cheered yet)
  function cheerable(code) {
    const r = recent.get(code);
    return r && Date.now() - r.at < CHEER_ROW && !cheered.has(r.c.k) ? r : null;
  }
  // cheer a friend's catch: a note in their visitors' book, which they see at once (the words it gives back
  // are for the message the Cheer button was on)
  async function cheer(code, k) {
    const r = recent.get(code), f = st().friends.find(x => x.code === code && !x.st);
    if (!r || r.c.k !== k || !f) return null;
    const fish = fishWords(r.c.i, r.c.v | 0);
    if (cheered.has(k)) return `🎉 You've cheered on ${f.name}'s ${fish}.`;
    cheered.add(k);
    const p = Math.floor(Math.random() * CHEERS.length), mine = st().code;
    try {
      const B = await Sync.social();
      if (!B || !Sync.uid) throw new Error('no cloud');
      await Promise.race([
        Avatars.write({ v: 1, kind: 'cheer', by: Sync.uid, name: myName(), ...myAv(), ...(mine ? { code: mine } : {}), fish: r.c.i, sh: r.c.v | 0, p }, d => B.note(code, `cheer-${Sync.uid}`, d)),
        new Promise((_, no) => setTimeout(() => no(new Error('no answer')), 12000)),
      ]);
    } catch (e) {
      cheered.delete(k);
      if (isOpen() && page === 'friends') paintFriends();
      return `Your cheer couldn't reach ${f.name} just now.`;
    }
    api.play('bond');
    if (isOpen() && page === 'friends') paintFriends();
    return `🎉 You cheered on ${f.name}'s ${fish}!`;
  }
  // a cheer for one of your catches: shown as it arrives (or if it came only a moment before you opened the
  // game), never kept; cleared from the cloud at once
  function cheerIn(n, first) {
    const key = `${n.id}@${n.at}`;
    if (handled.has(key)) return;
    handled.add(key);
    dropNote(n.id, n.at);
    const S = st(), f = CODE_RE.test(n.code || '') ? S.friends.find(x => x.code === n.code && !x.st) : null;
    const fresh = !first || Math.abs(Date.now() - (+n.at || 0)) < CHEER_FRESH;
    const p = Number.isInteger(n.p) ? n.p : -1;
    if (!f || !fresh || !SPECIES[n.fish] || p < 0 || p >= CHEERS.length) return;
    if (Avatars.valid(n.av)) f.av = n.av;
    api.play('bond');
    api.toast(`🎉 ${CHEERS[p](`Your friend ${f.name}`, fishWords(n.fish, n.sh | 0))}`, '#ffcf9e', 7000, { go: 'lodge:friends' });
  }

  /* ---------- finding anglers ---------- */
  let findQ = '', findRes = null, findBusy = false, findErr = '', findTok = 0, findT = 0;
  function findSoon(q) {
    findQ = q;
    clearTimeout(findT);
    findT = setTimeout(() => find(q), codeIn(q) ? 0 : 380);
  }
  async function find(q) {
    const t = ++findTok, text = String(q || '').trim(), code = codeIn(text);
    if (!text || (!code && text.length < 2)) { findRes = null; findErr = ''; findBusy = false; paintFind(); return; }
    findBusy = true; paintFind();
    let list = null, err = '';
    try {
      const B = await Sync.dir();
      if (!B) throw new Error('no cloud');
      if (code) {
        let d = await B.get(code).catch(() => null);
        // (an aquarium whose angler hasn't played since the directory began: found by its showcase)
        if (!d) { const sh = await shelfOf(code, true).catch(() => null); if (sh) d = { code, name: sh.name, av: sh.av, level: sh.level, fish: sh.fish, tanks: sh.tanks, uid: sh.uid }; }
        list = d ? [d] : [];
      } else list = await B.search(text.toLowerCase(), 15);
    } catch (e) { err = "Couldn't search just now. Please check your connection and try again."; }
    if (t !== findTok) return;
    findBusy = false;
    findErr = err;
    findRes = list ? list.filter(d => d && CODE_RE.test(d.code || '') && Board.nameOk(d.name)) : null;
    for (const d of findRes || []) { const f = st().friends.find(x => x.code === d.code); if (f && learn(f, d)) api.persist(); }
    paintFind();
  }

  /* ================= Sharing ================= */
  async function share() {
    const code = st().code;
    if (!code) return;
    publish(true);
    const url = linkFor(code), s = api.getSave(), n = s.net.length, t = s.netTier + 1;
    const text = `Come and visit my aquarium in Tidesong Fishing! ${n} fish in ${t} ${t === 1 ? 'tank' : 'tanks'}: come and admire them, and feed them while you're there. Add me as a friend: search for ${myName()}, or use my code ${code}.`;
    if (navigator.share) {
      try { await navigator.share({ title: `${myName()}'s aquarium · Tidesong Fishing`, text, url }); api.play('select'); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    copy(url);
  }
  async function copy(url) {
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
      // (an older browser: the old way)
      const ta = document.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
    }
    api.play(ok ? 'select' : 'deny');
    const b = document.querySelector('[data-fr="copy"]');
    if (ok && b) { b.classList.add('done'); b.lastChild.textContent = 'Copied'; clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('done'); b.lastChild.textContent = 'Copy link'; }, 2200); }
    api.toast(ok ? 'Link copied: send it to a friend however you like.' : `Couldn't copy it: your link is ${url}`, ok ? '#9fe3b0' : '#ff9a8a', 4200);
  }

  /* ================= The Lodge ================= */
  const isOpen = () => { const m = $('#m-board'); return !!m && !m.hidden && !m.classList.contains('closing'); };
  function open(from, pg) {
    if (api.canUse && !api.canUse()) return;
    page = pg || (unseen() || st().asks.length || Avatars.waiting() ? 'friends' : typeof Trade !== 'undefined' && Trade.unseen() ? 'market' : page);
    removeArmed = null; codeErr = '';
    renderPages();
    showPage(false);
    api.openModal('#m-board', from);
    Sync.warm();
    if (page === 'boards') Board.show();
  }
  function closeLodge() { if (isOpen()) api.closeModal('#m-board'); }
  function renderPages() {
    const nav = $('#lodge-pages');
    nav.innerHTML = [['friends', 'Friends', FR_ICO, 'Friends'], ['market', 'Marketplace', MK_ICO, 'Market'], ['events', 'Events', EV_ICO, 'Events'], ['boards', 'Leaderboards', BOARD_ICO, 'Boards']].map(([id, name, ico, short]) =>
      `<button type="button" class="lodge-page-btn${id === page ? ' on' : ''}" role="tab" aria-selected="${id === page}" data-page="${id}">${ico}<span class="lp-long">${name}</span><span class="lp-short" aria-hidden="true">${short}</span><i class="lp-dot" aria-hidden="true"></i></button>`).join('');
    dot();
  }
  const ORDER = ['friends', 'market', 'events', 'boards'];
  let shownPage = null, mkView = null;
  function showPage(anim) {
    const fr = $('#lodge-friends'), bd = $('#lodge-boards'), ev = $('#lodge-events'), mk = $('#lodge-market');
    const apply = () => {
      fr.hidden = page !== 'friends'; bd.hidden = page !== 'boards'; ev.hidden = page !== 'events'; mk.hidden = page !== 'market';
      $('#board-title').textContent = "Anglers' Lodge";
      $('#lodge-sub').textContent = page === 'friends' ? "Find friends, see who's playing, and visit their aquariums."
        : page === 'market' ? 'Trade fish, Moonpearls, bait, Moonlilies, gear and decorations with other anglers.'
        : page === 'events' ? "This week's event, its tasks and tournaments, and the weeks to come." : 'How your fishing measures up, against anglers everywhere or just your friends.';
      if (page !== 'events') Festival.hide();
      if (page !== 'market' && typeof Market !== 'undefined') Market.hide();
      if (page === 'friends') renderFriends(); else if (page === 'events') Festival.show(ev); else if (page === 'market') Market.show(mk, mkView || {}); else Board.show();
      mkView = null;
    };
    const dir = ORDER.indexOf(page) >= ORDER.indexOf(shownPage || 'friends') ? 1 : -1;
    shownPage = page;
    if (anim) UIFX.swap($('#m-board .card'), $('#lodge-body'), apply, dir); else apply();
    clearTimeout(seenT);
    // the notes count as seen once you have had a moment with them
    if (page === 'friends' && unseen()) seenT = setTimeout(() => { if (isOpen() && page === 'friends') markSeen(); }, 1800);
  }

  const FR_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12.5c2.2-3.6 6.6-4.4 9.6-1.4L16 8.5v8l-3.4-2.6c-3 3-7.4 2.2-9.6-1.4z"/><circle cx="6.8" cy="11.8" r=".8"/><path d="M17.6 6.3c.8-1 2.6-.9 3 .6.5 1.7-2.3 3.4-3 3.8-.7-.4-3.5-2.1-3-3.8.4-1.5 2.2-1.6 3-.6z"/></svg>';
  const EV_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M12 11.6l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/></svg>';
  const MK_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 5.5 5h13L20 10.5"/><path d="M4 10.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5S20 11.9 20 10.5"/><path d="M5.5 13v6.5h13V13M10 19.5v-4h4v4"/></svg>';
  const BOARD_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 4.5h7v4.2a3.5 3.5 0 0 1-7 0z"/><path d="M8.5 6H6a2.6 2.6 0 0 0 2.7 3.6M15.5 6H18a2.6 2.6 0 0 1-2.7 3.6M12 12.2v2.3"/><path d="M3.5 20.5v-4h5v4M8.5 20.5v-6h7v6M15.5 20.5v-3h5v3"/></svg>';
  const BOWL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" fill="currentColor" opacity=".22"/><path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><circle cx="8.5" cy="8.6" r="1.2"/><circle cx="12.4" cy="7.4" r="1.3"/><circle cx="15.8" cy="9" r="1.1"/></svg>';
  const GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="1.5"/><path d="M3 7.5h18V10H3zM12 7.5V20"/><path d="M12 7.5c-1.5-3.5-5.5-4-5.5-1.6 0 1.6 3 1.6 5.5 1.6zM12 7.5c1.5-3.5 5.5-4 5.5-1.6 0 1.6-3 1.6-5.5 1.6z"/></svg>';
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>';
  const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.8M7.5 8.2 12 3.8l4.5 4.4"/><path d="M6.5 11.5H5a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 5 20.5h14a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5h-1.5"/></svg>';
  const LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.1 1.1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.1-1.1"/></svg>';

  const DOT = '<i class="ff-dot" aria-hidden="true"></i>';
  const PASTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9.5 4.5V3.6c0-.6.4-1.1 1-1.1h3c.6 0 1 .5 1 1.1v.9M9.5 10.5h5M9.5 14h5"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
  function renderFriends() {
    const el = $('#lodge-friends');
    if (!el) return;
    // (the search box keeps what was typed in it, and its place, across a fresh draw)
    const ae = document.activeElement, keep = ae && ae.id === 'fr-find-in' ? [ae.selectionStart, ae.selectionEnd] : null;
    const S = st(), s = api.getSave(), cloud = Sync.enabled, signed = signedIn() || Sync.signedIn;
    const n = s.net.length, tanks = s.netTier + 1;
    let shareHTML;
    if (!cloud) shareHTML = `<div class="fr-share-main"><h3>Your aquarium</h3><p>Sharing aquariums needs the cloud, which isn't available here.</p></div>`;
    else if (!signed) shareHTML = `<div class="fr-share-main"><h3>Share your aquarium</h3>
        <p>Sign in to add friends, invite them round to see your ${n ? `${n} fish` : 'fish'}, and feed theirs when you visit${Sync.bonusOpen ? `. You'll get <b class="lb-bonus"><i class="pearl" aria-hidden="true"></i>+${api.fmt(Sync.BONUS)}</b> Moonpearls as a thank-you` : ''}.</p>
        <div class="fr-acts">${Sync.inApp ? '<button type="button" class="secondary-btn" data-fr="how">How to sign in</button>' : Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-fr="signin"')}</div></div>`;
    else if (!S.code) shareHTML = `<div class="fr-share-main"><h3>Share your aquarium</h3>
        <p>Open your aquarium to visitors so friends can find you by name, add you, and admire your ${n ? `${n} fish` : 'fish'}${tanks > 1 ? ` in ${tanks} tanks` : ''}. They can feed them while they're there, and you'll see who came by.</p>
        <div class="fr-acts"><button type="button" class="primary-btn" data-fr="open">${SHARE}<span>Open my aquarium to visitors</span></button></div></div>`;
    else shareHTML = `<div class="fr-share-main"><h3>Your aquarium is open to visitors</h3>
        <p>Friends can find you by name, or you can send them your link or code: they can look round your ${n ? `${n} fish` : 'fish'}, feed them, and add you as a friend.</p>
        <div class="fr-link" title="${esc(linkFor(S.code))}"><span class="fr-code" aria-label="Your aquarium code">${S.code.split('').map(c => `<i>${c}</i>`).join('')}</span><span class="fr-url">${esc(linkFor(S.code).replace(/^https?:\/\//, ''))}</span></div>
        <div class="fr-acts"><button type="button" class="primary-btn" data-fr="share">${SHARE}<span>Share</span></button><button type="button" class="secondary-btn" data-fr="copy">${LINK}<span>Copy link</span></button></div></div>`;
    const noteHTML = nt => {
      const stt = nt.code ? stateOf(nt.code) : null;
      const visit = `<button type="button" class="${nt.kind === 'friend' ? 'secondary-btn' : 'text-btn'}" data-fr="visit" data-code="${nt.code}">${nt.kind === 'friend' ? 'Visit' : 'Visit back'}</button>`;
      const add = `<button type="button" class="secondary-btn" data-fr="add" data-code="${nt.code}" data-name="${esc(nt.name)}"${Avatars.valid(nt.av) ? ` data-av="${nt.av}"` : ''}>Add friend</button>`;
      const act = nt.kind === 'gift' ? `<button type="button" class="primary-btn" data-fr="gifts">Open</button>`
        : !nt.code ? ''
        : stt === 'asked' ? `<button type="button" class="primary-btn" data-fr="accept" data-code="${nt.code}">Accept</button>`
        : stt ? visit : add;
      const what = nt.kind === 'fed' ? `<b>${esc(nt.name)}</b> fed your fish in the <b>${esc(tankName(nt.tank))}</b>`
        : nt.kind === 'gift' ? `<b>${esc(nt.name)}</b> sent you <b>${esc(giftName(nt.what, nt.item))}</b>`
        : nt.sub === 'ok' ? `<b>${esc(nt.name)}</b> accepted your friend request`
        : nt.sub === 'ask' ? `<b>${esc(nt.name)}</b> sent you a friend request` : `<b>${esc(nt.name)}</b> added you as a friend`;
      return `<li class="fr-note ${nt.kind}${nt.seen ? '' : ' new'}">
        ${nt.code ? `<button type="button" class="fn-av" data-fr="card" data-code="${nt.code}" aria-label="${esc(nt.name)}: their card">` : '<span class="fn-av" aria-hidden="true">'}${Avatars.html(Avatars.of(nt), 'av-note')}<i class="fn-kind">${nt.kind === 'fed' ? BOWL : nt.kind === 'gift' ? GIFT : HEART}</i>${nt.code ? '</button>' : '</span>'}
        <span class="fn-text"><span>${what}</span><small>${ago(nt.at)}${nt.seen ? '' : ' · <em>new</em>'}</small></span>
        ${act}</li>`;
    };
    const notes = S.notes.slice(0, 12);
    const bookHTML = `<section class="fr-sec fr-book"><h4>Visitors' book</h4>${notes.length ? `<ul class="fr-notes">${notes.map(noteHTML).join('')}</ul>`
      : `<p class="fr-empty">${S.code ? 'No visitors yet. When a friend comes by and feeds your fish, you\'ll find it written here.' : 'Open your aquarium to visitors, and friends who come by and feed your fish will be written in here.'}</p>`}</section>`;
    // the window shows the tank with the most fish in it (the grander one, of two as full), and its fish
    const top = Math.min(s.netTier, TANKS.length - 1), count = i => s.net.filter(r => (r.t | 0) === i).length;
    let win = top;
    for (let i = top - 1; i >= 0; i--) if (count(i) > count(win)) win = i;
    winFish = s.net.filter(r => (r.t | 0) === win).slice(0, 8);
    const w = Avatars.waiting();
    const meHTML = `<section class="fr-me${w ? ' waiting' : ''}"><button type="button" class="fr-me-av${w ? ' av-new' : ''}" data-fr="avatar" aria-label="Choose your avatar">${Avatars.html(Avatars.mine(s), 'av-me')}<i class="av-pen" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15.5 5.5l3 3L9 18H6v-3z"/><path d="M13.5 7.5l3 3"/></svg></i></button>
      <span class="fr-me-who"><small>${w ? (w === 1 ? 'A new avatar is yours!' : `${w} new avatars are yours!`) : 'You, as other anglers see you'}</small><b>${esc(myName())}</b></span>
      <button type="button" class="${w ? 'primary-btn notify' : 'secondary-btn'} fr-me-btn" data-fr="avatar"${w ? ' data-glow="avatar"' : ''}>${w ? 'See it' : 'Change'}</button></section>`;
    const findHTML = cloud ? `<section class="fr-sec fr-find"><h4>Find anglers</h4>
      <form class="fr-code-form fr-find-form" data-fr="find" autocomplete="off" role="search"><label for="fr-find-in">Search by angler name, or paste a friend's code or link</label>
        <span class="fr-code-row"><input id="fr-find-in" type="search" maxlength="200" spellcheck="false" autocapitalize="off" enterkeyhint="search" placeholder="Name or code" aria-describedby="fr-find-help" aria-controls="fr-results">${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="secondary-btn fr-icon-btn" data-fr="paste" aria-label="Paste">${PASTE}</button>` : ''}<button type="submit" class="secondary-btn fr-icon-btn" aria-label="Search">${SEARCH}</button></span>
        <small id="fr-find-help">Anglers whose aquariums are open to visitors can be found by the start of their name.</small></form>
      <div id="fr-results" aria-live="polite"></div></section>` : '';
    el.innerHTML = `${meHTML}<div id="fr-asks"></div><section class="fr-sec fr-friends-sec" id="fr-friends-sec"></section>${findHTML}<section class="fr-share${S.code ? ' open' : ''}"><div class="fr-window" aria-hidden="true"><canvas class="fr-tank" data-tank="${TANKS[win].id}"></canvas><i class="fr-glint"></i></div>${shareHTML}</section>${bookHTML}`;
    paintFriends();
    const inp = $('#fr-find-in');
    if (inp) {
      inp.value = findQ;
      paintFind();
      if (keep) { inp.focus(); try { inp.setSelectionRange(keep[0], keep[1]); } catch (e) { /* not a text field */ } }
    }
  }
  // friend requests waiting for you, and your friends (who is playing now), drawn on their own so a
  // friend coming or going doesn't disturb the rest of the page
  function paintFriends() {
    const S = st(), asksEl = $('#fr-asks'), sec = $('#fr-friends-sec');
    if (!asksEl || !sec) return;
    asksEl.innerHTML = S.asks.length ? `<section class="fr-sec fr-asks"><h4>Friend requests <small>${S.asks.length}</small></h4><ul class="fr-notes">${S.asks.map(a => `<li class="fr-note friend ask">
        <button type="button" class="fn-av" data-fr="card" data-code="${a.code}" aria-label="${esc(a.name)}: their card">${Avatars.html(Avatars.of(a), 'av-note')}<i class="fn-kind">${HEART}</i></button>
        <span class="fn-text"><span><b>${esc(a.name)}</b> wants to be friends</span><small>${ago(a.at)}</small></span>
        <span class="fr-ask-acts"><button type="button" class="primary-btn" data-fr="accept" data-code="${a.code}">Accept</button><button type="button" class="text-btn" data-fr="decline" data-code="${a.code}">Not now</button></span></li>`).join('')}</ul></section>` : '';
    const live = f => !f.st && isLive(pres.get(f.code));
    const lastOf = f => { const d = pres.get(f.code); return d && d.on ? d.at : 0; };
    const list = S.friends.slice().sort((a, b) => (live(b) - live(a)) || (!!a.st - !!b.st) || (lastOf(b) - lastOf(a)));
    const nLive = list.filter(live).length;
    const friendHTML = f => {
      const d = pres.get(f.code), on = live(f);
      const fedAt = Math.max(0, ...Object.values(S.fed[f.code] || {}));
      const bits = [f.fish ? `${f.fish} fish` : '', f.tanks > 1 ? `${f.tanks} tanks` : '', fedAt ? `you fed them ${ago(fedAt)}` : ''].filter(Boolean).join(' · ');
      const cr = on && cheerable(f.code), crFish = cr ? fishWords(cr.c.i, cr.c.v | 0) : '';
      const line = f.st ? 'Friend request sent · waiting for them to accept'
        : cr ? `Just landed ${an(crFish)} ${crFish}!`
        : on ? `${doingWords(d.w).replace(/^./, c => c.toUpperCase())} now`
        : d && d.on && d.at ? `Played ${ago(d.at)}${f.fish ? ` · ${f.fish} fish` : ''}`
        : bits || 'Friends since ' + new Date(f.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      const armed = removeArmed === f.code;
      return `<li class="fr-friend${on ? ' live' : ''}${f.st ? ' sent' : ''}${cr ? ' cheer' : ''}"><button type="button" class="ff-card" data-fr="card" data-code="${f.code}" aria-label="${esc(f.name)}${on ? ', playing now' : ''}: their card, stats and badges"><span class="ff-pic">${Avatars.html(Avatars.of(f), 'ff-av')}${on ? DOT : ''}</span><span class="ff-who"><b>${esc(f.name)}</b><small${cr ? ' class="caught"' : ''}>${esc(line)}</small></span><i class="ff-chev" aria-hidden="true"></i></button>
        ${cr ? `<button type="button" class="primary-btn ff-cheer" data-fr="cheer" data-code="${f.code}" aria-label="Cheer on ${esc(f.name)}'s ${esc(crFish)}">🎉<span class="ff-cheer-l"> Cheer</span></button>` : ''}<button type="button" class="secondary-btn ff-visit" data-fr="visit" data-code="${f.code}">Visit</button>
        <button type="button" class="ff-x${armed ? ' armed' : ''}" data-fr="remove" data-code="${f.code}" aria-label="${armed ? `Tap again to ${f.st ? 'cancel your request to' : 'remove'} ${esc(f.name)}` : f.st ? `Cancel your friend request to ${esc(f.name)}` : `Remove ${esc(f.name)} from your friends`}">${armed ? (f.st ? 'Cancel?' : 'Remove?') : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>'}</button></li>`;
    };
    const signed = signedIn();
    const hideHTML = signed && S.code && Sync.enabled ? `<div class="fr-here"><span id="fr-here-l"><b>Let friends see when I'm playing</b><small>${S.hide ? 'Friends see your name and fish, but not when you play.' : 'Your friends see when you\'re fishing, and where.'}</small></span><button type="button" class="switch" role="switch" aria-checked="${!S.hide}" data-fr="hide" aria-labelledby="fr-here-l"></button></div>` : '';
    const nYes = S.friends.filter(f => !f.st).length;
    sec.innerHTML = `<h4>Friends${nYes ? ` <small>${nYes}</small>` : ''}${nLive ? `<span class="fr-live-n">${DOT}${nLive} playing now</span>` : ''}</h4>
      ${S.friends.length ? `<ul class="fr-friends">${list.map(friendHTML).join('')}</ul>` : `<p class="fr-empty">No friends yet. Find anglers by name below, or send a friend your link: when they accept, you'll see here when they're fishing.</p>`}${hideHTML}`;
  }
  // what a search found
  function paintFind() {
    const el = $('#fr-results');
    if (!el) return;
    const q = findQ.trim(), code = codeIn(q);
    if (!q || (!code && q.length < 2)) { el.innerHTML = ''; return; }
    if (findBusy && !findRes) { el.innerHTML = `<ul class="fr-friends fr-results">${'<li class="fr-friend fr-skel"><i></i><span></span></li>'.repeat(2)}</ul>`; return; }
    if (findErr) { el.innerHTML = `<p class="fr-empty bad">${esc(findErr)}</p>`; return; }
    if (!findRes) { el.innerHTML = ''; return; }
    if (!findRes.length) { el.innerHTML = `<p class="fr-empty">${code ? "There's no aquarium under that code. Check it and try again." : `No anglers with an open aquarium have a name starting “${esc(q)}”.`}</p>`; return; }
    el.innerHTML = `<ul class="fr-friends fr-results${findBusy ? ' busy' : ''}">${findRes.map((d, i) => {
      const stt = stateOf(d.code), level = d.level > 0 ? `Level ${d.level | 0}` : '', fish = d.fish > 0 ? `${d.fish | 0} fish` : '';
      const act = stt === 'friend' ? `<span class="fr-tag">${HEART}Friends</span>`
        : stt === 'sent' ? '<span class="fr-tag">Requested</span>'
        : stt === 'asked' ? `<button type="button" class="primary-btn ff-add" data-fr="accept" data-code="${d.code}">Accept</button>`
        : `<button type="button" class="primary-btn ff-add" data-fr="add" data-i="${i}">Add friend</button>`;
      // (found by their code: Visit, as before there was a search)
      const visit = code ? `<button type="button" class="secondary-btn ff-visit" data-fr="visit" data-code="${d.code}">Visit</button>` : '';
      return `<li class="fr-friend"><button type="button" class="ff-card" data-fr="card" data-code="${d.code}" data-name="${esc(d.name)}" aria-label="${esc(d.name)}: their card">${Avatars.html(Avatars.of(d), 'ff-av')}<span class="ff-who"><b>${esc(d.name)}</b><small>${[level, fish].filter(Boolean).join(' · ') || 'An angler'}</small></span><i class="ff-chev" aria-hidden="true"></i></button>${visit}${act}</li>`;
    }).join('')}</ul>`;
  }
  // the little window onto your own aquarium on the share card, alive while the Lodge is open
  function paint(t) {
    if (!isOpen() || page !== 'friends' || $('#m-board').classList.contains('behind')) return;
    const c = document.querySelector('#lodge-friends .fr-tank');
    if (c) Tank.preview(c, c.dataset.tank, t, winFish);
  }

  function onClick(e) {
    const pg = e.target.closest('[data-page]');
    if (pg) {
      if (pg.dataset.page === page) return;
      page = pg.dataset.page;
      api.play('click');
      renderPages();
      showPage(true);
      return;
    }
    const b = e.target.closest('[data-fr]');
    if (!b || b.tagName === 'FORM') return;
    const act = b.dataset.fr;
    if (act === 'avatar') { api.play('click'); Avatars.open(b); }
    else if (act === 'signin') Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]);
    else if (act === 'how') api.openModal('#m-cloud', b);
    // a gift's line: off to the aquarium, its gift box open
    else if (act === 'gifts') { api.play('click'); closeLodge(); setTimeout(() => api.openTank({ gifts: true }), 320); }
    else if (act === 'open') {
      b.disabled = true; b.classList.add('busy');
      api.play('click');
      ensureShelf().then(code => {
        if (!code) { api.toast("Couldn't open your aquarium to visitors just now. Please try again in a moment.", '#ff9a8a', 4200); b.disabled = false; b.classList.remove('busy'); return; }
        api.play('mates');
        api.note('shared');
        renderFriends();
        const card = document.querySelector('#lodge-friends .fr-share');
        if (card) { card.classList.add('opened'); setTimeout(() => card.classList.remove('opened'), 1400); }
      });
    }
    else if (act === 'cheer') {
      const r = recent.get(b.dataset.code);
      if (!r) return;
      b.disabled = true; b.classList.add('busy');
      cheer(b.dataset.code, r.c.k).then(said => { if (said) api.toast(said, '#ffcf9e', 3600); paintFriends(); });
    }
    else if (act === 'share') share();
    else if (act === 'copy') { const c = st().code; if (c) { publish(true); copy(linkFor(c)); } }
    else if (act === 'visit') { api.play('click'); visit(b.dataset.code, b); }
    else if (act === 'card') { api.play('click'); Profile.open({ code: b.dataset.code, name: b.dataset.name }, b); }
    // Add friend: from a note they left you (its name and avatar), or a search result (all its card says)
    else if (act === 'add') {
      const d = b.dataset.i != null && findRes ? findRes[+b.dataset.i] : null, code = d ? d.code : b.dataset.code;
      if (!code) return;
      api.play('mates');
      befriend(code, d ? d.name : b.dataset.name, d, d ? d.av : b.dataset.av).then(() => { if (isOpen() && page === 'friends') renderFriends(); });
      renderFriends();
    }
    else if (act === 'accept') {
      const code = b.dataset.code, S = st(), a = S.asks.find(x => x.code === code), nt = S.notes.find(x => x.code === code);
      if (!a && !nt) return;
      api.play('mates');
      befriend(code, (a || nt).name, null, (a || nt).av).then(() => { if (isOpen() && page === 'friends') renderFriends(); });
      renderFriends();
    }
    else if (act === 'decline') { api.play('click'); decline(b.dataset.code); renderFriends(); }
    else if (act === 'hide') {
      const S = st();
      S.hide = !S.hide;
      if (!S.hide) delete S.hide;
      api.persist(); api.play('click');
      lastDir = ''; beat();
      paintFriends();
    }
    else if (act === 'paste') {
      navigator.clipboard.readText().then(t => {
        const i = $('#fr-find-in');
        if (!i || !t) return;
        i.value = String(t).trim().slice(0, 200);
        findSoon(i.value);
      }).catch(() => api.toast("Couldn't paste just now: try typing it in instead.", '#ff9a8a', 3600));
    }
    else if (act === 'remove') {
      const code = b.dataset.code;
      if (removeArmed !== code) { removeArmed = code; api.play('click'); paintFriends(); clearTimeout(removeT); removeT = setTimeout(() => { removeArmed = null; if (isOpen()) paintFriends(); }, 3200); return; }
      removeArmed = null;
      api.play('click');
      removeFriend(code);
    }
  }
  function onSubmit(e) {
    if (!e.target.matches('form.fr-find-form')) return;
    e.preventDefault();
    const i = $('#fr-find-in');
    if (!i) return;
    findQ = i.value;
    clearTimeout(findT);
    find(i.value);
  }
  function onInput(e) { if (e.target && e.target.id === 'fr-find-in') findSoon(e.target.value); }

  /* ================= Start ================= */
  function init(a) {
    api = a;
    const m = $('#m-board');
    m.addEventListener('click', onClick);
    m.addEventListener('submit', onSubmit);
    m.addEventListener('input', onInput);
    dot();
    // signed in (or out): start (or stop) listening for notes, and bring the showcase up to date
    const follow = () => {
      const uid = Sync.uid;
      if (uid === wasUid) { if (isOpen() && page === 'friends') renderFriends(); return; }
      wasUid = uid;
      if (uid) { listen(); if (st().code) setTimeout(() => publish(), 2500); setTimeout(flushOutbox, 3000); setTimeout(() => { beat(); watch(); }, 3500); }
      else { stop(); unwatch(); clearTimeout(dirT); pres.clear(); sessUid = null; }
      if (isOpen() && page === 'friends') renderFriends();
    };
    Sync.onChange(follow);
    // a save of this device's reached the cloud: the notes it holds can be cleared from the inbox now
    Sync.onSaved(clearSaved);
    // (a player who signed in before: the cloud wakes up on its own, and we follow it)
    follow();
    // what you're doing, looked at now and then (another water, the aquarium), for your card
    setInterval(() => { if (!document.hidden) stir(); }, 20000);
  }

  return {
    init, open, changed, publish, visit, paint, unseen, codeIn, dot,
    // a fish just landed (js/game.js): a great one is told to your friends playing now
    caught: f => { if (api) caught(f); },
    // friends, for their cards (js/profile.js) and the boards' Friends view (js/board.js)
    anglerData, friendsEntries, befriend, removeFriend, decline, stateOf: code => (api ? stateOf(code) : null),
    // an angler's card in the directory, by their uid (for a row on the leaderboards): null if their aquarium isn't open
    cardOf: async uid => { const B = await Sync.dir(); return B && B.byUid ? B.byUid(uid) : null; },
    // what a friend is doing now ('' if not playing), and how many friends are playing
    liveOf: code => { const d = pres.get(code); return isLive(d) ? d.w : ''; }, liveCount, doingWords,
    // (friends who said yes: a request still waiting for an answer isn't one yet)
    get friends() { return api ? answered() : []; },
    friend: code => (api ? st().friends.find(x => x.code === code) || null : null),
    fedAt: code => (api ? Math.max(0, ...Object.values(st().fed[code] || {})) : 0),
    goto: pg => { if (!isOpen() || pg === page) return; page = pg; renderPages(); showPage(true); },
    // the Marketplace, at one of its lists (or the composer): opening the Lodge if it is shut
    market: (from, o = {}) => {
      if (isOpen()) { if (page === 'market') { Market.show($('#lodge-market'), o); return; } mkView = o; page = 'market'; renderPages(); showPage(true); return; }
      mkView = o; open(from, 'market');
    },
    // your name or avatar changed (the Your angler sheet): the Friends page shows it
    refresh: () => { if (isOpen() && page === 'friends') renderFriends(); },
    isOpen: () => isOpen() && page === 'friends',
    get code() { return api ? st().code || null : null; },
    _inbox: inbox, _cheer: cheer, _recent: recent, _all: () => (api ? st().friends : []), _beat: beat, _pres: pres, _gap: ms => { DIR_GAP = ms; },
  };
})();
