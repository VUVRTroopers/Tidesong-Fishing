/* Tidesong — notifications: a word on your phone (or computer) when your aquarium needs you.

   What you hear of, while the game is closed:
   - your fish are hungry (a tank's meal has worn off);
   - your Moonpearls are ready (a tank's sand is full, so its fish have paused);
   - new life (a Moonlily has closed and left a young one; one that faded is never announced);
   - your friends stopped by (fed your fish, sent you gifts, added you), or there is news in the Lodge
     Marketplace (an offer sent to you, one of yours accepted or declined): one note that sums them all
     up, however many, at most every few hours.
   Never at night (10 pm to 8 am where you are, unless you turn that off), a few a day at most, and
   nothing while you are playing. Each kind can be turned off in the Settings.

   How: the game works out ahead what will happen in your tanks while you are away (Tank.forecast: when
   each tank grows hungry, when its sand fills, how each Moonlily will end) and keeps that plan in the
   cloud, push/{uid} (js/sync.js), with this device's push address; it rewrites the plan whenever it
   changes (a meal, pearls gathered, a lily planted), and says while you are playing (live). The sender,
   notifier/ in this repository, run every quarter of an hour, sends what is due by Web Push, and sums up
   your friends' notes from your aquarium's inbox. sw.js shows each notification and, tapped, opens the
   game where it points: the hungry tank, the gift box, the Anglers' Lodge.

   Notifications come with your account (signed in), so the plan and your friends' notes have somewhere
   to live. On iPhone and iPad they come from Tidesong on the Home Screen (iOS 16.4 and later), not from
   Safari. Until the sender has been set up (its key is in meta/push), none of this is offered.

   Asking: never cold. A small card, at a moment it makes sense (just after feeding your fish, planting a
   Moonlily, gathering a sweep of pearls, sending a gift or sharing your aquarium), not in your first
   sitting, each moment once, at most three times in all, days apart, and not again after two "Not now"s.
   The browser's own question comes only from the card's button (or the Settings). */
'use strict';
const Notify = (() => {
  const KEY = 'tidesong.notify.v1', DAY = 864e5, MIN = 60e3, LIFE = 18;
  const KINDS = [
    ['hungry', 'Hungry fish', 'When a tank’s fish could use a meal'],
    ['pearls', 'Moonpearls ready', 'When a tank’s sand is full of pearls to gather'],
    ['lily', 'New life', 'When a Moonlily closes and a young one is waiting'],
    ['social', 'Friends, gifts and trades', 'When friends feed your fish, send gifts or add you, and news of your trades'],
  ];
  const INVITE = { max: 3, gap: 3 * DAY, no: 2 };
  // the moments worth asking at (Badges' events), and what to say
  const MOMENT = { meal: 'care', plant: 'lily', sweep: 'pearls', giftsent: 'social', shared: 'social', friend: 'social', trade: 'social' };
  const ASK = {
    care: ['Know when they’re hungry', 'Get a quiet word when your fish need feeding, so their mood (and their pearls) never slips.'],
    lily: ['Be there when it closes', 'Your Moonlily blooms for six hours. Hear the moment it closes and a young one arrives.'],
    pearls: ['Never leave pearls in the sand', 'When the sand is full, your fish stop making pearls. Hear when it’s time to gather them.'],
    social: ['Hear from your friends', 'One quiet note when friends feed your fish, send you gifts or answer your trades, however many stop by.'],
  };
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg>';
  const BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 16.6V11a5.8 5.8 0 0 1 11.6 0v5.6l1.6 1.9H4.6z"/><path d="M10 20.4a2.1 2.1 0 0 0 4 0"/><path d="M12 3.2v2"/></svg>';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* ---------- what this device remembers ---------- */
  const st = { on: false, uid: null, endpoint: '', devAt: 0, dev: '', kinds: {}, quiet: true, pk: '', pkAt: 0, sessions: 0, inv: { n: 0, last: 0, no: 0, done: {} }, after: null };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* storage unavailable */ }
  st.inv = Object.assign({ n: 0, last: 0, no: 0, done: {} }, st.inv);
  if (!/^[a-z0-9]{8,24}$/.test(st.dev)) st.dev = Array.from({ length: 12 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } };
  const kindOn = k => st.kinds[k] !== false;
  let api = null;

  /* ---------- what this browser can do ----------
     'ok' (it can), 'ios' (iPhone or iPad in Safari: from the Home Screen app only), 'denied' (turned off
     for this site in the browser's settings), 'none' (it can't). */
  function way() {
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return 'none';
    if (typeof App !== 'undefined' && App.ios && !App.standalone) return 'ios';
    if (!('PushManager' in window) || !('Notification' in window)) return 'none';
    if (Notification.permission === 'denied') return 'denied';
    return 'ok';
  }
  const granted = () => 'Notification' in window && Notification.permission === 'granted';
  // offered at all: the sender is set up, and this browser could (in time) show them
  const offered = () => !!st.pk && way() !== 'none' && Sync.enabled;
  const isOn = () => st.on && granted() && way() === 'ok';
  const active = () => isOn() && !!Sync.uid && st.uid === Sync.uid;

  // the public half of the key notifications are signed with: none until the sender has run once
  let keyP = null;
  function loadKey(force) {
    if (!force && st.pkAt && Date.now() - st.pkAt < 12 * 3600e3) return Promise.resolve(st.pk);
    if (keyP) return keyP;
    keyP = (async () => {
      try {
        if (Sync.signedIn || window.TidesongSyncBackend) {
          const P = await Sync.push();
          if (P) { st.pk = (await P.key()) || ''; st.pkAt = Date.now(); write(); return st.pk; }
        }
        // (signed out, Firebase isn't loaded: one small public read instead)
        const r = await fetch(`https://firestore.googleapis.com/v1/projects/${Sync.project.id}/databases/(default)/documents/meta/push?key=${Sync.project.key}`, { cache: 'no-store' });
        if (r.ok) { const j = await r.json(); st.pk = ((j.fields || {}).publicKey || {}).stringValue || ''; st.pkAt = Date.now(); write(); }
        else if (r.status === 404 || r.status === 403) { st.pk = ''; st.pkAt = Date.now(); write(); }
      } catch (e) { /* offline: keep what was known */ }
      return st.pk;
    })().finally(() => { keyP = null; });
    return keyP;
  }

  /* ---------- this device's push address ---------- */
  const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  async function subscription(create) {
    const reg = await within(navigator.serviceWorker.ready, 10000);
    let sub = await reg.pushManager.getSubscription();
    const key = b64u(st.pk);
    // (made with another key, it can't be used: start again)
    if (sub && sub.options && sub.options.applicationServerKey) {
      const a = new Uint8Array(sub.options.applicationServerKey);
      if (a.length !== key.length || a.some((x, i) => x !== key[i])) { await sub.unsubscribe().catch(() => {}); sub = null; }
    }
    if (!sub) {
      if (!create) return null;
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    }
    const j = sub.toJSON();
    return { e: j.endpoint, k: j.keys.p256dh, a: j.keys.auth };
  }
  // this device, on the account signed in now (again if its address has changed, or once a week)
  async function syncDevice(force) {
    if (!st.on) return;
    if (way() !== 'ok' || !granted()) { st.on = false; write(); render(); dropDevice(); return; }
    if (!Sync.uid || !st.pk) return;
    // (another account signed in on this device: they choose for themselves)
    if (st.acct && st.acct !== Sync.uid) { st.on = false; st.acct = null; write(); render(); return; }
    try {
      const sub = await subscription(true), P = await Sync.push();
      if (!P) return;
      if (force || Sync.uid !== st.uid || sub.e !== st.endpoint || Date.now() - st.devAt > 7 * DAY) {
        await P.device(Sync.uid, st.dev, Object.assign(sub, { at: Date.now() }));
        st.uid = Sync.uid; st.endpoint = sub.e; st.devAt = Date.now(); write();
        await prefs();
        flush({ force: true });
      }
    } catch (e) { /* next time */ }
  }
  async function dropDevice() {
    const uid = st.uid;
    st.uid = null; st.endpoint = ''; write();
    try { const s = await subscription(false); if (s) { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } } catch (e) { /* gone already */ }
    if (uid && Sync.uid === uid) { try { const P = await Sync.push(); if (P) await P.device(uid, st.dev, null); } catch (e) { /* the sender forgets it when it bounces */ } }
  }

  /* ---------- turning them on and off ---------- */
  // from a tap (a browser asks for permission only then). What came of it: 'on'; 'ios' (shown how to add
  // the app); 'signin' (signing in first); 'blocked' (turned off for this site in the browser); 'no' (the
  // browser's question answered no, or set aside); 'failed' (couldn't reach the cloud); 'none'
  async function enable(from, ctx = 'settings') {
    const w = way();
    if (w === 'ios') { App.open(from); return 'ios'; }
    if (w === 'denied') return 'blocked';
    if (w !== 'ok' || !st.pk) return 'none';
    if (!Sync.uid) { signIn(ctx); return 'signin'; }
    // (asked first, straight from the tap: Safari allows it only then)
    const p = granted() ? 'granted' : await new Promise(r => { const x = Notification.requestPermission(r); if (x && x.then) x.then(r); });
    if (p !== 'granted') return p === 'denied' ? 'blocked' : 'no';
    st.on = true; write();
    await syncDevice(true);
    if (st.uid === Sync.uid && st.on) { st.acct = Sync.uid; write(); api.play('buy'); return 'on'; }
    st.on = false; write();
    return 'failed';
  }
  async function disable() {
    st.on = false; write();
    await dropDevice();
  }
  function signIn(ctx) {
    st.after = ctx; write();
    Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]);
  }
  // a word beside the switch in the Settings, for a little while
  let flash = null;
  const flashSay = (text, bad) => { flash = { text, bad, until: Date.now() + 7000 }; render(); setTimeout(render, 7100); };

  /* ---------- the plan: what will happen while you're away ---------- */
  function planNow() {
    const f = typeof Tank !== 'undefined' && Tank.forecast ? Tank.forecast() : null;
    if (!f) return null;
    const now = f.at, items = [];
    // each tank's fish growing hungry (or hungry already: the sender says so only once you've been away a
    // while, if they still are), and the first sand to fill (or full already, the same)
    for (const T of f.tanks) if (T.fish) items.push({ k: 'hungry', key: `hungry:${T.t}:${T.fedAt}`, at: Math.round(T.hungryAt), t: T.t, name: T.name });
    for (const T of f.tanks) if (!(T.fullAt && T.fullAt <= now + MIN)) delete fullSince[T.t];
    const fill = f.tanks.filter(T => T.fish && T.fullAt).sort((a, b) => a.fullAt - b.fullAt)[0];
    if (fill) {
      const full = fill.fullAt <= now + MIN, at = full ? (fullSince[fill.t] = fullSince[fill.t] || now) : fill.fullAt;
      const v = Math.max(10, Math.round(f.valueAt(Math.max(now, fill.fullAt)) / 10) * 10);
      items.push({ k: 'pearls', key: `pearls:${fill.t}:${Math.round(at / (30 * MIN))}`, at: Math.round(at), t: fill.t, name: fill.name, v, n: f.tanks.filter(T => T.fish).length });
    }
    for (const L of f.lilies) if (L.out !== 'none' && L.end > now + MIN) items.push({ k: 'lily', key: `lily:${L.id}`, at: L.end, t: L.t, pair: L.pair, out: L.out });
    return items.sort((a, b) => a.at - b.at).slice(0, 12);
  }
  const fullSince = {};
  const sigOf = plan => plan.map(i => `${i.key}@${Math.round(i.at / (10 * MIN))}:${i.out || ''}`).join('|');
  let planSig = null, liveAt = 0, flushT = 0, busy = false, again = null;
  const code = () => (api ? api.code() : '');
  // your choices, and where your friends' notes arrive
  async function prefs() {
    if (!Sync.uid) return;
    const P = await Sync.push().catch(() => null);
    if (!P) return;
    let tz = 'UTC';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* UTC */ }
    await P.put(Sync.uid, { v: 1, kinds: Object.fromEntries(KINDS.map(([k]) => [k, kindOn(k)])), quiet: st.quiet, tz, code: code(), next: Date.now() }).catch(() => {});
    st.code = code(); write();
  }
  // the plan up to the cloud when it has changed, and whether you are here (hidden: you've gone)
  async function flush({ hidden = false, force = false } = {}) {
    if (!active()) return;
    // (out of sight, whatever asked: you aren't playing)
    hidden = hidden || document.visibilityState === 'hidden';
    if (busy) { again = { hidden: hidden || (again && again.hidden), force: force || (again && again.force) }; return; }
    const plan = planNow();
    if (!plan) return;
    const now = Date.now(), sig = sigOf(plan);
    const d = {};
    if (force || sig !== planSig) Object.assign(d, { plan, planAt: now });
    // (and when you were last here: what the sender says of your tanks waits until you've been away a while)
    if (hidden) { if (liveAt || d.plan) { d.live = 0; d.seen = now; } }
    else if (force || now - liveAt > 4 * MIN) d.live = d.seen = now;
    if (code() !== (st.code || '')) { d.code = code(); }
    if (!Object.keys(d).length) return;
    // (the sender looks soon after, so it always works from this)
    d.next = now;
    busy = true;
    try {
      const P = await Sync.push();
      if (P) { await P.put(Sync.uid, d); if (d.plan) planSig = sig; if ('live' in d) liveAt = d.live; if ('code' in d) { st.code = d.code; write(); } }
    } catch (e) { /* the next change tries again */ }
    busy = false;
    if (again) { const a = again; again = null; flush(a); }
  }
  // the game's save changed (a meal, pearls gathered, a lily planted, ...): look again in a little while
  function changed() {
    if (flushT || !active()) return;
    flushT = setTimeout(() => { flushT = 0; flush(); }, 8000);
  }

  /* ---------- a tap on a notification, and the tray ---------- */
  let goPending = null;
  function go(where) {
    if (!where || !api) return;
    goPending = where;
    api.when(() => { const w = goPending; goPending = null; if (w) api.go(w); });
  }
  // once you are here, what the notifications said is in front of you: clear them
  function clearTray() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistration().then(r => r && r.getNotifications ? r.getNotifications() : []).then(ns => ns.forEach(n => n.close())).catch(() => {});
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
  }

  /* ---------- the invitation ----------
     A card that slides down from the top, like a notification itself, over whatever is open (it comes
     just after feeding your fish, in the aquarium): what the moment is about, an example of the very
     notification you would get, Turn on and Not now. It leaves by itself (the thin line shows how long;
     it waits while touched). Turned on, it says so, and goes. */
  let invT = 0, invEl = null, invHideT = 0, invCtx = '';
  function inviteOk(ctx, after) {
    if (!offered() || isOn() || way() === 'denied') return false;
    if (after) return true;
    const I = st.inv;
    if (I.n >= INVITE.max || I.no >= INVITE.no || I.done[ctx]) return false;
    if (Date.now() - I.last < INVITE.gap) return false;
    // (not in your first sitting: a Moonlily, though, is never planted that early)
    return st.sessions >= 2 || ctx === 'lily';
  }
  function moment(kind) {
    const ctx = MOMENT[kind];
    if (!ctx || !api || !inviteOk(ctx)) return;
    clearTimeout(invT);
    let tries = 0;
    const attempt = () => {
      if (!inviteOk(ctx) || (invEl && !invEl.hidden)) return;
      if (!api.calm()) { if (++tries < 8) invT = setTimeout(attempt, 2500); return; }
      showInvite(ctx);
    };
    invT = setTimeout(attempt, ctx === 'lily' ? 2400 : 3200);
  }
  // the notification you would get, as an example: from this aquarium where it can be
  function example(ctx) {
    const f = typeof Tank !== 'undefined' && Tank.forecast ? Tank.forecast() : null;
    const T = f && (f.tanks.find(x => x.fish && x.t === (Tank.state && Tank.state().here)) || f.tanks.find(x => x.fish));
    const tank = (T && T.name) || 'Glass Bowl';
    if (ctx === 'pearls') {
      const v = f && T && T.fullAt ? Math.max(100, Math.round(f.valueAt(T.fullAt) / 10) * 10) : 1240;
      return ['Your Moonpearls are ready', `About ${v.toLocaleString('en')} Moonpearls are waiting to be gathered.`];
    }
    if (ctx === 'lily') {
      const L = f && f.lilies[0];
      return ['New life in your aquarium', `${L && L.pair ? `Your ${L.pair} pair’s` : 'Your'} Moonlily has closed, and a young one is waiting to meet you.`];
    }
    if (ctx === 'social') return ['Your friends stopped by', 'Mira fed your fish, and Jun and Ada sent you 3 gifts.'];
    return ['Your fish are hungry', `The fish in your ${tank} could use a meal.`];
  }
  function showInvite(ctx, after = false) {
    if (!invEl || !inviteOk(ctx, after)) return;
    invCtx = ctx;
    const w = way(), [title, body] = after ? ['You’re signed in', 'Turn on notifications, and Tidesong will let you know when your fish need you and when friends stop by.'] : ASK[ctx];
    if (!after) { st.inv.n++; st.inv.last = Date.now(); st.inv.done[ctx] = 1; write(); }
    const p = Sync.providers.includes('google') ? 'google' : Sync.providers[0];
    const acts = w === 'ios' ? '<button type="button" class="primary-btn" data-nt="ios">Show me how</button>'
      : !Sync.uid ? Sync.button(p, 'Sign in to turn on', 'data-nt="signin"')
      : `<button type="button" class="primary-btn nt-on" data-nt="on">${BELL}<span>Turn on</span></button>`;
    const note = w === 'ios' ? 'On iPhone and iPad, notifications come from Tidesong on your Home Screen.' : !Sync.uid ? 'Notifications come with your account, so sign in first.' : '';
    const [et, eb] = example(after ? 'care' : ctx);
    invEl.innerHTML = `<div class="sn-head"><span class="nt-bell" aria-hidden="true">${BELL}</span><span><h3 id="nt-title">${esc(title)}</h3><p>A few a day at most · never at night</p></span></div>
      <p class="sn-body nt-why">${esc(body)}</p>
      <div class="nt-eg" role="img" aria-label="${esc(`For example: ${et}. ${eb}`)}"><img src="icons/icon-192.png" alt="" width="34" height="34"><span aria-hidden="true"><span class="nt-eg-top"><small>Tidesong</small><small>now</small></span><b>${esc(et)}</b><span class="nt-eg-body">${esc(eb)}</span></span></div>
      ${note ? `<p class="sn-body nt-note">${esc(note)}</p>` : ''}
      <div class="sn-acts">${acts}<button type="button" class="text-btn" data-nt="later">Not now</button></div>
      <i class="sn-timer" aria-hidden="true" style="--life:${LIFE}s"></i>`;
    invEl.classList.remove('done');
    clearTimeout(invHideT);
    invEl.hidden = false;
    invEl.classList.remove('out', 'in');
    void invEl.offsetWidth;
    invEl.classList.add('in');
    api.play('nudge', 'book');
    if (api.reduced()) invHideT = setTimeout(hideInvite, LIFE * 1000);
  }
  // the card says how it went, in place of the asking, and goes
  function inviteSays(title, text, ok) {
    if (!invEl || invEl.hidden) return;
    clearTimeout(invHideT);
    invEl.classList.add('done');
    invEl.innerHTML = `<div class="sn-head"><span class="nt-bell${ok ? ' ok' : ''}" aria-hidden="true">${ok ? TICK : BELL}</span><span><h3 id="nt-title">${esc(title)}</h3><p class="nt-msg">${esc(text)}</p></span></div>`;
    invHideT = setTimeout(hideInvite, ok ? 3200 : 5600);
  }
  function hideInvite() {
    if (!invEl || invEl.hidden || invEl.classList.contains('out')) return;
    clearTimeout(invHideT);
    invEl.classList.remove('in');
    invEl.classList.add('out');
    invHideT = setTimeout(() => { invEl.hidden = true; invEl.classList.remove('out', 'done'); }, api.reduced() ? 0 : 320);
  }
  async function onInvite(e) {
    const b = e.target.closest('[data-nt]');
    if (!b || b.disabled) return;
    const k = b.dataset.nt;
    if (k === 'later') { api.play('click'); st.inv.no++; write(); hideInvite(); return; }
    if (k === 'signin') { hideInvite(); signIn(invCtx || 'care'); return; }
    if (k === 'ios') { hideInvite(); App.open(b); return; }
    // (the card stays while the browser asks, its line paused)
    invEl.classList.add('asking');
    b.disabled = true;
    const r = await enable(b, invCtx);
    invEl.classList.remove('asking');
    if (r === 'on') inviteSays('Notifications are on', st.quiet ? 'Only what matters, and never at night. You can change them in the Settings.' : 'Only what matters. You can change them in the Settings.', true);
    else if (r === 'blocked') inviteSays('Notifications are blocked', 'Tidesong can’t send them in this browser. You can allow them in its site settings, then turn them on in the Settings.');
    else if (r === 'failed') inviteSays('Couldn’t turn them on', 'The cloud couldn’t be reached just now. You can try again in the Settings.');
    else { if (r === 'no') { st.inv.no++; write(); } hideInvite(); }
  }

  /* ---------- the Settings ---------- */
  function sectionHTML(row, sw) {
    if (!offered()) return '';
    const w = way(), on = isOn(), p = Sync.providers.includes('google') ? 'google' : Sync.providers[0];
    let rows;
    if (w === 'ios') rows = row('nt', 'Notifications', 'On iPhone and iPad, notifications come from Tidesong on your Home Screen. Add it there, open it, and turn them on.', '<button type="button" class="secondary-btn set-app" data-set="nt-ios">Show me how</button>');
    else if (w === 'denied') rows = row('nt', 'Notifications', 'Blocked for Tidesong in this browser. Allow notifications in its site settings, then turn them on here.', sw('nt', false, true), 'off');
    else if (!Sync.uid) rows = row('nt', 'Notifications', 'Hear when your fish are hungry, your pearls are ready or friends stop by. They come with your account, so sign in first.', `<span class="nt-signin">${Sync.button(p, 'Sign in', 'data-set="nt-signin"')}</span>`, 'stack');
    else {
      const f = flash && Date.now() < flash.until ? flash : null;
      rows = row('nt', 'Notifications', f ? `<span class="${f.bad ? 'nt-bad' : 'nt-good'}">${esc(f.text)}</span>` : on ? 'On for this device. Only what matters, a few a day at most.' : 'Hear when your fish are hungry, your pearls are ready, new life arrives or friends stop by.', sw('nt', on));
      if (on) {
        rows += KINDS.map(([k, t, n]) => row(`nt-${k}`, t, n, sw(`nt-${k}`, kindOn(k)), 'sub')).join('');
        rows += row('nt-quiet', 'Quiet at night', 'Nothing between 10 pm and 8 am: it waits for the morning', sw('nt-quiet', st.quiet), 'sub');
      }
    }
    return `<section class="set-group set-notify"><h3>Notifications</h3><div class="set-list">${rows}</div></section>`;
  }
  // a Settings control: true if it was one of these
  function onSetting(k, b) {
    if (!k.startsWith('nt')) return false;
    if (k === 'nt') {
      if (isOn()) disable().then(() => flashSay('Off on this device.'));
      else {
        // (the switch slides on at once, and back if it didn't work)
        b.setAttribute('aria-checked', 'true');
        enable(b).then(r => {
          if (r === 'on') flashSay(st.quiet ? 'On. Only what matters, and never at night.' : 'On. Only what matters.');
          else if (r === 'failed') flashSay('Couldn’t turn them on just now. Please try again in a moment.', true);
          else if (r === 'no') flashSay('Not turned on. Your browser asked, and it was set aside.', true);
          else render();
        });
      }
    }
    else if (k === 'nt-ios') App.open(b);
    else if (k === 'nt-signin') signIn('settings');
    else if (k === 'nt-quiet') { st.quiet = !st.quiet; write(); prefs(); render(); }
    else { const kind = k.slice(3); st.kinds[kind] = !kindOn(kind); write(); prefs(); render(); }
    api.play('click');
    return true;
  }
  const render = () => { if (api) api.refreshSettings(); };

  /* ---------- starting up ---------- */
  function init(a) {
    api = a;
    invEl = $('#notify-nag');
    if (invEl) {
      invEl.addEventListener('click', onInvite);
      invEl.addEventListener('animationend', e => { if (e.target.classList.contains('sn-timer') && !api.reduced()) hideInvite(); });
    }
    st.sessions = (st.sessions || 0) + 1; write();
    // a notification tapped: ?go= on a fresh start, or a word from the service worker to a page already open
    try {
      const q = new URLSearchParams(location.search), g = q.get('go');
      if (g) { q.delete('go'); history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash); go(g); }
    } catch (e) { /* no history here */ }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', e => {
        const d = e.data || {};
        if (d.type === 'tidesong-go') go(d.go);
        // (one arriving while you play: a word in the game instead)
        else if (d.type === 'tidesong-push' && d.d && d.d.title) api.toast(`${d.d.title}. ${d.d.body || ''}`, '#c8d8ff', 5600, d.d.go ? { go: d.d.go } : null);
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { clearTray(); flush({ force: false }); syncDevice(); }
      else { clearTimeout(flushT); flushT = 0; flush({ hidden: true }); }
    });
    window.addEventListener('pagehide', () => flush({ hidden: true }));
    clearTray();
    // while you play, now and then: you're still here
    setInterval(() => { if (document.visibilityState === 'visible') flush(); }, 60 * 1000);
    Sync.onChange(() => {
      if (Sync.uid) {
        syncDevice();
        // signed in from the card: ask straight away, as they were about to say yes
        if (st.after) { const ctx = st.after; st.after = null; write(); setTimeout(() => { if (ctx === 'settings') render(); else showInvite(ctx, true); }, 900); }
      }
      render();
    });
    // signing out: this device stops hearing for that account
    Sync.beforeSignOut(() => (st.on && st.uid ? (async () => { const P = await Sync.push(); if (P) await P.device(st.uid, st.dev, null); st.uid = null; st.endpoint = ''; write(); })() : null));
    // is the sender set up? (and this device, on its account)
    if (way() !== 'none') setTimeout(() => loadKey().then(() => { render(); syncDevice(); }), 2500);
  }

  return {
    init, moment, changed, enable, disable, sectionHTML, onSetting, flush, way,
    get on() { return isOn(); }, get offered() { return offered(); },
    _plan: planNow, _st: st, _loadKey: loadKey, _showInvite: showInvite,
  };
})();
