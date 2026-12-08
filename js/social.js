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
   and their fish in that tank count as fed from that moment. "Add friend" keeps them in your list to
   visit any time (and, signed in, tells them, with your own code so they can visit back).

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
  const MAX_NOTES = 40, MAX_FRIENDS = 60;

  /* ================= What is kept, in the save ================= */
  // save.social: { code, friends: [{ code, name, at, fish, tanks, seen }], notes: [{ key, kind, name, code,
  // tank, at, seen }], fed: { [code]: { [tank]: when you last fed it } } }
  function st() {
    const s = api.getSave();
    if (!s.social || typeof s.social !== 'object') s.social = {};
    const o = s.social;
    if (!CODE_RE.test(o.code || '')) delete o.code;
    if (!Array.isArray(o.friends)) o.friends = [];
    if (!Array.isArray(o.notes)) o.notes = [];
    if (!o.fed || typeof o.fed !== 'object') o.fed = {};
    return o;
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
          return code;
        }
      } catch (e) { return null; }
    }
    return null;
  }
  const sigOf = d => `${d.name}|${d.av || ''}|${d.ach || ''}|${d.snap}`;
  // the game saved: send the showcase on a little later, if it has changed
  function changed() {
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
    for (const n of list || []) {
      if (!n || !['fed', 'friend', 'gift'].includes(n.kind)) continue;
      // (a gift is a decoration or a sticker the game knows; anything else is dropped)
      const gift = n.kind === 'gift' && giftOk(n.what, n.item) ? { what: n.what, id: n.item } : null;
      if (n.kind === 'gift' && !gift) { Sync.social().then(B => B && B.drop(S.code, n.id)).catch(() => {}); continue; }
      const key = `${n.id}@${n.at}`;
      if (!S.notes.some(x => x.key === key)) {
        const rec = {
          key, kind: n.kind, name: String(n.name || 'An angler').slice(0, 24), code: CODE_RE.test(n.code || '') && n.code !== S.code ? n.code : null,
          tank: n.kind === 'fed' ? Math.max(0, Math.min(TANKS.length - 1, n.tank | 0)) : null, at: Math.min(+n.at || Date.now(), Date.now()), seen: false,
          ...(gift ? { what: gift.what, item: gift.id } : {}), ...(Avatars.valid(n.av) ? { av: n.av } : {}),
        };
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
      api.toast(n.kind === 'fed' ? `🐟 ${n.name} just fed your fish in the ${tankName(n.tank)}!` : n.kind === 'gift' ? `🎁 ${n.name} sent you ${giftName(n.what, n.item)}! It's waiting in your aquarium's gift box.` : `💛 ${n.name} added you as a friend`, '#ffcf9e', 5600);
    } else api.toast(awayWords(fresh), '#ffcf9e', 6000);
    if (isOpen() && page === 'friends') renderFriends();
  }
  // what friends did while you were away, in a sentence: "Mira fed your fish in the Reed Tank." or
  // "While you were away, Mira and Jun fed your fish, and Sam sent you a gift."
  function awayWords(notes) {
    const names = kind => [...new Set(notes.filter(n => n.kind === kind).map(n => n.name))];
    const who = xs => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`);
    const fed = names('fed'), gave = names('gift'), added = names('friend'), gifts = notes.filter(n => n.kind === 'gift').length;
    const tanks = [...new Set(notes.filter(n => n.kind === 'fed').map(n => tankName(n.tank)))];
    const bits = [];
    if (fed.length) bits.push(`${who(fed)} fed your fish${tanks.length === 1 ? ` in the ${tanks[0]}` : ''}`);
    if (gave.length) bits.push(`${who(gave)} sent you ${gifts === 1 ? 'a gift' : `${gifts} gifts`}`);
    if (added.length) bits.push(`${who(added)} added you as a friend`);
    const icon = fed.length ? '🐟' : gave.length ? '🎁' : '💛';
    return `${icon} While you were away, ${bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}`}.`;
  }
  // new notes glow on the Lodge (and so on the helm), and on the Friends tab inside it
  // (or a new avatar, earned with a badge and not yet seen: moonlight)
  function dot() {
    const b = $('#btn-board'), n = unseen(), w = Avatars.waiting(), tr = typeof Trade !== 'undefined' ? Trade.unseen() : 0;
    if (b) {
      b.classList.toggle('notify', n > 0 || w > 0 || tr > 0);
      if (n) b.dataset.glow = 'friend'; else if (tr) b.dataset.glow = 'trade'; else if (w) b.dataset.glow = 'avatar'; else delete b.dataset.glow;
      b.setAttribute('aria-label', `Anglers' Lodge${n ? `: ${n} new ${n === 1 ? 'note' : 'notes'} in your visitors' book` : tr ? `: ${tr === 1 ? 'news' : `${tr} pieces of news`} in the Marketplace` : w ? `: ${w === 1 ? 'a new avatar' : `${w} new avatars`} to see` : ''}`);
    }
    const t = document.querySelector('#lodge-pages [data-page="friends"]');
    if (t) t.classList.toggle('has-new', n > 0 || w > 0);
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
      isFriend: () => S.friends.some(x => x.code === code),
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
  async function befriend(code, name, shelf, av) {
    const S = st();
    if (!S.friends.some(x => x.code === code)) {
      // (their avatar: from their showcase, or from the note they left)
      const fav = shelf && Avatars.valid(shelf.av) ? shelf.av : Avatars.valid(av) ? av : null;
      S.friends.unshift({ code, name, at: Date.now(), fish: shelf ? shelf.fish | 0 : 0, tanks: shelf ? shelf.tanks | 0 : 1, seen: Date.now(), ...(fav ? { av: fav } : {}), ...(shelf && typeof shelf.uid === 'string' ? { uid: shelf.uid } : {}) });
      if (S.friends.length > MAX_FRIENDS) S.friends.length = MAX_FRIENDS;
      api.persist();
      api.note('friend');
      api.toast(`${name} is one of your friends now: visit any time from the Anglers' Lodge.`, '#ffcf9e', 4800);
    }
    // signed in, they hear of it, with your own code so they can come and see yours
    if (!signedIn()) return;
    try {
      const mine = await ensureShelf(), B = await Sync.social();
      if (B) { await Avatars.write({ v: 1, kind: 'friend', by: Sync.uid, name: myName(), ...myAv(), ...(mine ? { code: mine } : {}) }, d => B.note(code, `friend-${Sync.uid}`, d)); poke(code, shelf); }
    } catch (e) { /* they'll not hear this time */ }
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
    const S = st();
    if (!S.friends.length) return [];
    const B = await Sync.board();
    if (!B) throw new Error('no cloud');
    let learned = false;
    await Promise.all(S.friends.filter(f => !f.uid).map(f => shelfOf(f.code).then(sh => { if (learn(f, sh)) learned = true; }).catch(() => {})));
    if (learned) api.persist();
    return Promise.all(S.friends.filter(f => f.uid !== Sync.uid).map(f => (f.uid ? entryOf(f.uid).then(e => ({ f, e }), () => ({ f, e: undefined })) : { f, e: undefined })));
  }
  function removeFriend(code) {
    const S = st();
    S.friends = S.friends.filter(x => x.code !== code);
    api.persist();
    if (isOpen() && page === 'friends') renderFriends();
  }

  /* ================= Sharing ================= */
  async function share() {
    const code = st().code;
    if (!code) return;
    publish(true);
    const url = linkFor(code), s = api.getSave(), n = s.net.length, t = s.netTier + 1;
    const text = `Come and visit my aquarium in Tidesong Fishing! ${n} ${n === 1 ? 'fish' : 'fish'} in ${t} ${t === 1 ? 'tank' : 'tanks'}: come and admire them, and feed them while you're there.`;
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
    page = pg || (unseen() || Avatars.waiting() ? 'friends' : typeof Trade !== 'undefined' && Trade.unseen() ? 'market' : page);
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
      $('#lodge-sub').textContent = page === 'friends' ? "Visit your friends' aquariums, and see who has been to yours."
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

  function renderFriends() {
    const el = $('#lodge-friends');
    if (!el) return;
    const S = st(), s = api.getSave(), cloud = Sync.enabled, signed = signedIn() || Sync.signedIn;
    const n = s.net.length, tanks = s.netTier + 1;
    let shareHTML;
    if (!cloud) shareHTML = `<div class="fr-share-main"><h3>Your aquarium</h3><p>Sharing aquariums needs the cloud, which isn't available here.</p></div>`;
    else if (!signed) shareHTML = `<div class="fr-share-main"><h3>Share your aquarium</h3>
        <p>Sign in to invite friends round to see your ${n ? `${n} fish` : 'fish'}, and to feed theirs when you visit${Sync.bonusOpen ? `. You'll get <b class="lb-bonus"><i class="pearl" aria-hidden="true"></i>+${api.fmt(Sync.BONUS)}</b> Moonpearls as a thank-you` : ''}.</p>
        <div class="fr-acts">${Sync.inApp ? '<button type="button" class="secondary-btn" data-fr="how">How to sign in</button>' : Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-fr="signin"')}</div></div>`;
    else if (!S.code) shareHTML = `<div class="fr-share-main"><h3>Share your aquarium</h3>
        <p>Invite friends round to admire your ${n ? `${n} fish` : 'fish'}${tanks > 1 ? ` in ${tanks} tanks` : ''}. They can feed them while they're there, and you'll see who came by.</p>
        <div class="fr-acts"><button type="button" class="primary-btn" data-fr="open">${SHARE}<span>Open my aquarium to visitors</span></button></div></div>`;
    else shareHTML = `<div class="fr-share-main"><h3>Your aquarium is open to visitors</h3>
        <p>Send your link to a friend: they can look round your ${n ? `${n} fish` : 'fish'} and feed them.</p>
        <div class="fr-link" title="${esc(linkFor(S.code))}"><span class="fr-code" aria-label="Your aquarium code">${S.code.split('').map(c => `<i>${c}</i>`).join('')}</span><span class="fr-url">${esc(linkFor(S.code).replace(/^https?:\/\//, ''))}</span></div>
        <div class="fr-acts"><button type="button" class="primary-btn" data-fr="share">${SHARE}<span>Share</span></button><button type="button" class="secondary-btn" data-fr="copy">${LINK}<span>Copy link</span></button></div></div>`;
    const noteHTML = nt => {
      const isFriend = nt.code && S.friends.some(x => x.code === nt.code);
      const act = nt.kind === 'gift' ? `<button type="button" class="primary-btn" data-fr="gifts">Open</button>`
        : nt.kind === 'friend' && nt.code ? (isFriend ? `<button type="button" class="secondary-btn" data-fr="visit" data-code="${nt.code}">Visit</button>` : `<button type="button" class="primary-btn" data-fr="addback" data-code="${nt.code}" data-name="${esc(nt.name)}"${Avatars.valid(nt.av) ? ` data-av="${nt.av}"` : ''}>Add back</button>`)
        : nt.code ? `<button type="button" class="text-btn" data-fr="visit" data-code="${nt.code}">Visit back</button>` : '';
      return `<li class="fr-note ${nt.kind}${nt.seen ? '' : ' new'}">
        ${nt.code ? `<button type="button" class="fn-av" data-fr="card" data-code="${nt.code}" aria-label="${esc(nt.name)}: their card">` : '<span class="fn-av" aria-hidden="true">'}${Avatars.html(Avatars.of(nt), 'av-note')}<i class="fn-kind">${nt.kind === 'fed' ? BOWL : nt.kind === 'gift' ? GIFT : HEART}</i>${nt.code ? '</button>' : '</span>'}
        <span class="fn-text"><span>${nt.kind === 'fed' ? `<b>${esc(nt.name)}</b> fed your fish in the <b>${esc(tankName(nt.tank))}</b>` : nt.kind === 'gift' ? `<b>${esc(nt.name)}</b> sent you <b>${esc(giftName(nt.what, nt.item))}</b>` : `<b>${esc(nt.name)}</b> added you as a friend`}</span><small>${ago(nt.at)}${nt.seen ? '' : ' · <em>new</em>'}</small></span>
        ${act}</li>`;
    };
    const notes = S.notes.slice(0, 12);
    const bookHTML = `<section class="fr-sec fr-book"><h4>Visitors' book${notes.length ? '' : ''}</h4>${notes.length ? `<ul class="fr-notes">${notes.map(noteHTML).join('')}</ul>`
      : `<p class="fr-empty">${S.code ? 'No visitors yet. When a friend comes by and feeds your fish, you\'ll find it written here.' : 'Open your aquarium to visitors, and friends who come by and feed your fish will be written in here.'}</p>`}</section>`;
    const friendHTML = f => {
      const fedAt = Math.max(0, ...Object.values(S.fed[f.code] || {}));
      const bits = [f.fish ? `${f.fish} fish` : '', f.tanks > 1 ? `${f.tanks} tanks` : '', fedAt ? `you fed them ${ago(fedAt)}` : ''].filter(Boolean).join(' · ');
      const armed = removeArmed === f.code;
      return `<li class="fr-friend"><button type="button" class="ff-card" data-fr="card" data-code="${f.code}" aria-label="${esc(f.name)}: their card, stats and badges">${Avatars.html(Avatars.of(f), 'ff-av')}<span class="ff-who"><b>${esc(f.name)}</b><small>${bits || 'Friends since ' + new Date(f.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></span><i class="ff-chev" aria-hidden="true"></i></button>
        <button type="button" class="secondary-btn ff-visit" data-fr="visit" data-code="${f.code}">Visit</button>
        <button type="button" class="ff-x${armed ? ' armed' : ''}" data-fr="remove" data-code="${f.code}" aria-label="${armed ? `Tap again to remove ${esc(f.name)}` : `Remove ${esc(f.name)} from your friends`}">${armed ? 'Remove?' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>'}</button></li>`;
    };
    const friendsHTML = `<section class="fr-sec fr-friends-sec"><h4>Friends${S.friends.length ? ` <small>${S.friends.length}</small>` : ''}</h4>
      ${S.friends.length ? `<ul class="fr-friends">${S.friends.map(friendHTML).join('')}</ul>` : `<p class="fr-empty">Anglers you add from their aquarium appear here, so you can pop round any time.</p>`}
      <form class="fr-code-form" data-fr="code" autocomplete="off"><label for="fr-code-in">Visit with a code or a link</label>
        <span class="fr-code-row"><input id="fr-code-in" type="text" maxlength="200" spellcheck="false" placeholder="K7QM2P" aria-describedby="fr-code-help"><button type="submit" class="secondary-btn">Visit</button></span>
        <small id="fr-code-help" class="${codeErr ? 'bad' : ''}">${codeErr ? esc(codeErr) : 'Paste a friend\'s link, or type the six letters and numbers of their code.'}</small></form></section>`;
    // the window shows the tank with the most fish in it (the grander one, of two as full), and its fish
    const top = Math.min(s.netTier, TANKS.length - 1), count = i => s.net.filter(r => (r.t | 0) === i).length;
    let win = top;
    for (let i = top - 1; i >= 0; i--) if (count(i) > count(win)) win = i;
    winFish = s.net.filter(r => (r.t | 0) === win).slice(0, 8);
    const w = Avatars.waiting();
    const meHTML = `<section class="fr-me${w ? ' waiting' : ''}"><button type="button" class="fr-me-av${w ? ' av-new' : ''}" data-fr="avatar" aria-label="Choose your avatar">${Avatars.html(Avatars.mine(s), 'av-me')}<i class="av-pen" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15.5 5.5l3 3L9 18H6v-3z"/><path d="M13.5 7.5l3 3"/></svg></i></button>
      <span class="fr-me-who"><small>${w ? (w === 1 ? 'A new avatar is yours!' : `${w} new avatars are yours!`) : 'You, as other anglers see you'}</small><b>${esc(myName())}</b></span>
      <button type="button" class="${w ? 'primary-btn notify' : 'secondary-btn'} fr-me-btn" data-fr="avatar"${w ? ' data-glow="avatar"' : ''}>${w ? 'See it' : 'Change'}</button></section>`;
    el.innerHTML = `${meHTML}<section class="fr-share${S.code ? ' open' : ''}"><div class="fr-window" aria-hidden="true"><canvas class="fr-tank" data-tank="${TANKS[win].id}"></canvas><i class="fr-glint"></i></div>${shareHTML}</section>${bookHTML}${friendsHTML}`;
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
    else if (act === 'share') share();
    else if (act === 'copy') { const c = st().code; if (c) { publish(true); copy(linkFor(c)); } }
    else if (act === 'visit') { api.play('click'); visit(b.dataset.code, b); }
    else if (act === 'card') { api.play('click'); Profile.open({ code: b.dataset.code }, b); }
    else if (act === 'addback') { api.play('mates'); befriend(b.dataset.code, b.dataset.name, null, b.dataset.av).then(() => renderFriends()); renderFriends(); }
    else if (act === 'remove') {
      const code = b.dataset.code;
      if (removeArmed !== code) { removeArmed = code; api.play('click'); renderFriends(); clearTimeout(removeT); removeT = setTimeout(() => { removeArmed = null; if (isOpen()) renderFriends(); }, 3200); return; }
      const S = st();
      S.friends = S.friends.filter(x => x.code !== code); removeArmed = null;
      api.persist(); api.play('click'); renderFriends();
    }
  }
  function onSubmit(e) {
    if (!e.target.matches('form.fr-code-form')) return;
    e.preventDefault();
    const v = $('#fr-code-in').value, code = codeIn(v);
    if (!code) { codeErr = "That doesn't look like a code: it's six letters and numbers, like K7QM2P."; renderFriends(); setTimeout(() => { const i = $('#fr-code-in'); if (i) { i.value = v; i.focus(); } }, 20); return; }
    codeErr = '';
    visit(code, e.target);
  }

  /* ================= Start ================= */
  function init(a) {
    api = a;
    const m = $('#m-board');
    m.addEventListener('click', onClick);
    m.addEventListener('submit', onSubmit);
    dot();
    // signed in (or out): start (or stop) listening for notes, and bring the showcase up to date
    const follow = () => {
      const uid = Sync.uid;
      if (uid === wasUid) { if (isOpen() && page === 'friends') renderFriends(); return; }
      wasUid = uid;
      if (uid) { listen(); if (st().code) setTimeout(() => publish(), 2500); setTimeout(flushOutbox, 3000); }
      else stop();
      if (isOpen() && page === 'friends') renderFriends();
    };
    Sync.onChange(follow);
    // a save of this device's reached the cloud: the notes it holds can be cleared from the inbox now
    Sync.onSaved(clearSaved);
    // (a player who signed in before: the cloud wakes up on its own, and we follow it)
    follow();
  }

  return {
    init, open, changed, publish, visit, paint, unseen, codeIn, dot,
    // friends, for their cards (js/profile.js) and the boards' Friends view (js/board.js)
    anglerData, friendsEntries, befriend, removeFriend,
    get friends() { return api ? st().friends : []; },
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
    _inbox: inbox,
  };
})();
