/* Tidesong — your progress on every device.
   Sign in with Google (Facebook and Apple are ready, switched on in PROVIDERS once set up) and the save
   is kept in the cloud (Firebase: Authentication, and one Firestore document per player, saves/{uid}).
   Nothing loads for players who never sign in: Firebase is fetched only once a sign-in button is in
   view, or for a player who signed in before.

   The cloud is the one true copy of a signed-in angler's progress. There is no choosing between this
   device's game and the cloud's: an older copy can never be put back over newer progress (which would
   undo a trade, a sale or a catch made since), and nothing ever asks.
   How the two copies stay together: the cloud document carries the save and the time it was written
   (`at`) by which device (`dev`). This device remembers the `at` it last saw (`base`), whether it has
   changed the save since (`dirty`), and whether any of that was the angler's own doing (`own`) rather
   than the game's bookkeeping by itself (the aquarium's clock, see changed). It looks at the cloud on
   opening and on coming back to the game, and follows it live while it plays (watch):
   - the cloud has what this device last saw: this device's changes go up (an angler's own change goes
     up two seconds after it is made, and at once when the game is put away);
   - the cloud has moved on (another device played): the cloud's save is taken, in place, while the
     game plays on (Game's swap: no reload, nothing to answer). It waits for a calm moment, never with a
     fish on the line or a card open; a cast still waiting for a bite carries on. On opening, the splash
     waits for this (index.html), so the game is shown with the newest save from the start;
   - a device that has its own game and signs in for the first time to an account that already has
     progress: it is told so, and plays the account's progress, or stays signed out with its own
     (#sync-link). Its own game never goes up over the account's.
   Writes go through a transaction that only replaces the version this device last saw, so one device
   never overwrites another's newer progress; finding the cloud moved on, it takes the cloud's.
   The cloud's `at` only ever grows, so a copy older than the one this device last saw is never news:
   it is a look at the cloud that answered late, or a live update that arrived after this device's
   next save had gone up (on a phone's connection, a second or two), and it is passed over. Taking it
   would put the device back to before what it just did, and say the progress came from another device.
   And a copy of the game left open somewhere (a tab on a computer, a browser beside the installed app)
   sends nothing of its own accord: only changes made while someone is using it go up (changed), so it
   can never get in the way of the device being played. Each save says where it was made (sum.from:
   "Windows, in a browser"), so taking another device's progress names it.

   Signing in gives a bonus of Moonpearls, once. It belongs to the account's progress, whichever device
   that comes from: every save the cloud keeps has had it (its gifts list says so), so a save sent up
   without it (a first sign-in, or the other device's progress chosen over the one that had it) gets it
   then, and a save that has had it never gets it again, from any account. */
const Sync = (() => {
  const CONFIG = {
    apiKey: 'AIzaSyDQ95-aRzG046LX-Ons0sd-40-szi_RLH8',
    authDomain: 'tidesong-fishing.firebaseapp.com',
    projectId: 'tidesong-fishing',
    storageBucket: 'tidesong-fishing.firebasestorage.app',
    messagingSenderId: '37419310334',
    appId: '1:37419310334:web:a561faf9e21287206dd9af',
  };
  // which sign-ins are offered (each must also be switched on in the Firebase console)
  const PROVIDERS = { google: true, facebook: false, apple: false };
  const BONUS = 1500, BONUS_ID = 'sync1500';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  /* App Check: every request to the cloud carries a token showing it comes from this game on its own site
     (an invisible reCAPTCHA check, no puzzles), so the cloud can refuse scripts writing to it directly
     once enforcement is turned on in the Firebase console (README, Keeping the cloud honest). The site
     key is public by design. On the game's own computer (localhost), App Check's debug mode stands in:
     the console prints a debug token, to be added once in App Check › Apps › Manage debug tokens. */
  const APP_CHECK_KEY = '6Lf9f0EuAAAAAFjtI0ULEbpomziOMwrRo8dFWS3G';
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const META_KEY = 'tidesong.sync.v1', NOTE_KEY = 'tidesong.sync.note';

  let api = null, be = null, beP = null, listening = false, user = null;
  let told = false; // whether Firebase has said who is signed in yet (on a slow start, it takes a while)
  let pushT = 0, pushDue = 0, busy = false, pushing = false, lastPull = 0, failed = false, popOpen = false;
  /* The angler's own changes against the game's bookkeeping (changed): a change counts as their own
     when someone has touched this copy of the game in the last little while (or it is marked as theirs:
     a gift claimed from a link). Anything else (the aquarium's clock, a friend's note or cheer taken in,
     a badge, an event's results) is the game's own doing, the same on every device signed in, and goes
     up with the angler's next change. So a device left open never sends a save over another's play. */
  const OWN_MS = 20000, PUSH_MS = 2000;
  let lastInput = 0, gen = 0;
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { lastInput = Date.now(); }, { capture: true, passive: true });
  /* What the cloud has that is waiting: a newer save to be taken (at a calm moment: take), or, on a first
     sign-in from a device with its own game, the angler's answer (ask). While either waits, nothing goes
     up from here. `watching` follows the account's save live (the backend's watch). */
  let swapDoc = null, linkDoc = null, calmT = 0, swapping = false, watchStop = null, lastSnap = null;
  const sub = new Set();
  /* In step: as far as this device last knew, its save is the account's latest (the cloud had what it
     had, or took what it sent). Off while the cloud turns out to be ahead (another device played since),
     until that is settled one way or the other. `saved` subscribers hear of each save that reaches the
     cloud, with the time this device's save was read for it: anything it held by then is safe there
     (js/social.js clears friends' notes from the cloud only then, so a note taken in on a device whose
     save is about to be replaced is not lost with it). */
  let inStep = false;
  const savedSubs = new Set();
  /* Settled: this device knows where it stands with the cloud, so the splash can lift (see index.html).
     At once for an angler who isn't signed in; otherwise once the first look at the cloud is done
     (or failed, or they turned out to be signed out). A newer save found in the cloud is put in place
     before then, so the game is first shown with it. */
  let settleP = null, booting = true, missed = false;
  const settled = new Promise(r => { settleP = r; });
  /* Until then (the splash is up, so nobody has played yet), the saves the game makes by itself as it
     starts (the tanks catching up on the time away and the like) don't count: the cloud's save, if
     newer, makes those for itself once it is in place. A deliberate change (a gift claimed from a
     link) is this device's own (changed(true)). Once settled, anything skipped is marked as the game's
     own bookkeeping, which goes up with the angler's next change. */
  function settle() {
    if (!booting) return;
    booting = false;
    settleP();
    if (missed) { missed = false; changed(false, true); }
  }
  // (if the cloud never answers, the splash lifts anyway after a few seconds, and from then on it all counts)
  if (window.Splash) Splash.after(settle); else setTimeout(settle, 8000);

  /* ---------- what this device remembers ---------- */
  const readMeta = () => { try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { return {}; } };
  let meta = readMeta();
  // (a device's changes left unsent by the game before own changes were told apart count as its own)
  if (meta.dirty && meta.own === undefined) meta.own = true;
  const writeMeta = () => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* storage unavailable */ } };
  if (!meta.dev) { meta.dev = Math.random().toString(36).slice(2, 10); writeMeta(); }

  /* ---------- the backend ---------- */
  // (never in the way: if it can't start, the cloud is reached as before, which works until enforcement)
  async function appCheck(app) {
    try {
      const C = await import(SDK + 'firebase-app-check.js');
      if (LOCAL) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      C.initializeAppCheck(app, { provider: new C.ReCaptchaEnterpriseProvider(APP_CHECK_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) { /* offline, or blocked */ }
  }
  function backend() {
    if (window.TidesongSyncBackend) return Promise.resolve(window.TidesongSyncBackend); // tests
    if (!beP) beP = (async () => {
      const [App, A, F] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => import(SDK + f)));
      const app = App.initializeApp(CONFIG);
      await appCheck(app);
      const auth = A.getAuth(app), db = F.getFirestore(app);
      const make = { google: () => new A.GoogleAuthProvider(), facebook: () => new A.FacebookAuthProvider(), apple: () => new A.OAuthProvider('apple.com') };
      const ref = uid => F.doc(db, 'saves', uid);
      return {
        onUser: cb => A.onAuthStateChanged(auth, u => cb(u && { uid: u.uid, name: u.displayName || u.email || '', provider: ((u.providerData || [])[0] || {}).providerId || '' })),
        signIn: async p => {
          try { await A.signInWithPopup(auth, make[p]()); }
          catch (e) {
            // a browser that blocks the popup goes the long way round, through a redirect
            if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
              meta.pending = true; writeMeta();
              await A.signInWithRedirect(auth, make[p]());
            }
            else throw e;
          }
        },
        signOut: () => A.signOut(auth),
        get: async uid => { const s = await F.getDoc(ref(uid)); return s.exists() ? s.data() : null; },
        // the account's save as it is now and every time it changes (another device saved); returns a function that stops
        watch: (uid, cb, onErr) => F.onSnapshot(ref(uid), s => cb(s.exists() ? s.data() : null), onErr),
        tx: (uid, fn) => F.runTransaction(db, async t => {
          const s = await t.get(ref(uid)), next = fn(s.exists() ? s.data() : null);
          if (next) t.set(ref(uid), next);
          return !!next;
        }),
        /* The leaderboards (js/board.js): one public document per angler who has signed in, board/{uid},
           written only by its owner (firestore.rules checks its shape, its bounds and how often). A stat
           is a field, or a field of a map ('kg.koi'), each indexed on its own by Firestore. */
        /* Friends (js/social.js): an angler who shares their aquarium has a public showcase of it,
           aquaria/{code} (a short code of their own, written only by them), and under it an inbox of notes,
           aquaria/{code}/notes, that signed-in visitors leave (fed your fish, added you as a friend) and
           only the owner reads and clears (firestore.rules). */
        /* Problem reports (js/report.js): anyone may add one of the right shape; only the game's owner
           (an admins/{uid} document) reads or clears them (firestore.rules). */
        reports: {
          add: d => F.addDoc(F.collection(db, 'reports'), Object.assign({}, d, { at: F.serverTimestamp() })),
          list: async (n = 200) => {
            const snap = await F.getDocs(F.query(F.collection(db, 'reports'), F.orderBy('at', 'desc'), F.limit(n)));
            return snap.docs.map(x => { const d = x.data(); return Object.assign({ id: x.id }, d, { at: d.at && d.at.toMillis ? d.at.toMillis() : Date.now() }); });
          },
          drop: id => F.deleteDoc(F.doc(db, 'reports', id)),
        },
        social: (() => {
          const shelf = code => F.doc(db, 'aquaria', code), note = (code, id) => F.doc(db, 'aquaria', code, 'notes', id);
          const when = v => (v && v.toMillis ? v.toMillis() : Date.now());
          return {
            get: async code => { const d = await F.getDoc(shelf(code)); return d.exists() ? Object.assign({ code }, d.data(), { at: when(d.data().at) }) : null; },
            // a showcase under a code nobody has yet: false if the code is taken
            claim: (code, data) => F.runTransaction(db, async t => {
              const s = await t.get(shelf(code));
              if (s.exists()) return false;
              t.set(shelf(code), Object.assign({}, data, { at: F.serverTimestamp() }));
              return true;
            }),
            put: (code, data) => F.setDoc(shelf(code), Object.assign({}, data, { at: F.serverTimestamp() })),
            note: (code, id, data) => F.setDoc(note(code, id), Object.assign({}, data, { at: F.serverTimestamp() })),
            // the inbox, as it is now and every time it changes; returns a function that stops listening
            listen: (code, cb, onErr) => F.onSnapshot(F.collection(db, 'aquaria', code, 'notes'),
              snap => cb(snap.docs.map(d => Object.assign({ id: d.id }, d.data(), { at: when(d.data().at) }))), onErr),
            drop: (code, id) => F.deleteDoc(note(code, id)),
            // cleared only if it is still the note that was read (a friend may have renewed it since)
            dropIf: (code, id, at) => F.runTransaction(db, async t => {
              const d = await t.get(note(code, id));
              if (d.exists() && when(d.data().at) === at) t.delete(note(code, id));
            }),
          };
        })(),
        /* The anglers' directory (js/social.js): anglers/{code}, one small public card for each angler whose
           aquarium is open to visitors (their name, and in nk the same in small letters, for finding them by
           name; avatar, level, fish and tanks), written only by them. The same card says whether they are
           playing now: `at` is when it was last written (every few minutes while they play), `w` what they
           are doing (a water's id, 'tank' or 'visit'; '' once they have gone) and `on` when this time at the
           game began. */
        dir: (() => {
          const col = F.collection(db, 'anglers'), ref = code => F.doc(db, 'anglers', code);
          const when = v => (v && v.toMillis ? v.toMillis() : Date.now());
          const out = d => { const x = d.data({ serverTimestamps: 'estimate' }); return Object.assign({ code: d.id }, x, { at: when(x.at) }); };
          return {
            put: (code, data) => F.setDoc(ref(code), Object.assign({}, data, { at: F.serverTimestamp() })),
            get: async code => { const d = await F.getDoc(ref(code)); return d.exists() ? out(d) : null; },
            // the card of the angler with this uid (if their aquarium is open)
            byUid: async uid => { const s = await F.getDocs(F.query(col, F.where('uid', '==', uid), F.limit(1))); return s.empty ? null : out(s.docs[0]); },
            // anglers whose names begin with these letters (small letters), in order
            search: async (q, n) => (await F.getDocs(F.query(col, F.orderBy('nk'), F.startAt(q), F.endAt(q + '\uf8ff'), F.limit(n)))).docs.map(out),
            // these anglers' cards, as they are now and every time one changes (thirty to a query, as
            // Firestore allows); returns a function that stops watching
            watch: (codes, cb, onErr) => {
              const seen = new Map(), offs = [];
              for (let i = 0; i < codes.length; i += 30) {
                const part = codes.slice(i, i + 30);
                offs.push(F.onSnapshot(F.query(col, F.where(F.documentId(), 'in', part)), snap => {
                  for (const c of part) seen.delete(c);
                  for (const d of snap.docs) seen.set(d.id, out(d));
                  cb([...seen.values()]);
                }, onErr));
              }
              return () => { for (const off of offs) off(); };
            },
          };
        })(),
        /* Notifications (js/notify.js): push/{uid}, this angler's devices' push addresses, what is coming
           up in their aquarium and their choices, read by the sender (notifier/). Every write of theirs
           carries the cloud's time and this device's (wrote, cw), so the sender can put right a clock that
           runs fast or slow. A visitor who has just left a note nudges it (poke), so it is looked at soon. */
        push: (() => {
          const ref = uid => F.doc(db, 'push', uid);
          const stamp = () => ({ wrote: F.serverTimestamp(), cw: Date.now() });
          return {
            put: (uid, d) => {
              const o = Object.assign({}, d, stamp());
              if ('next' in o) o.next = o.next == null ? F.deleteField() : F.Timestamp.fromMillis(o.next);
              return F.setDoc(ref(uid), o, { merge: true });
            },
            // one device's push address, added (sub) or taken away (null)
            device: (uid, dev, sub) => F.setDoc(ref(uid), Object.assign({ v: 1, subs: { [dev]: sub || F.deleteField() } }, stamp()), { merge: true }),
            poke: uid => F.updateDoc(ref(uid), { next: F.serverTimestamp(), poke: F.serverTimestamp() }),
            // the public half of the key notifications are signed with (null until the sender has run)
            key: async () => { const d = await F.getDoc(F.doc(db, 'meta', 'push')); return d.exists() ? d.data().publicKey || null : null; },
          };
        })(),
        /* The weekly tournaments (js/events.js): cups/{week}-{n}/e/{uid}, one entry per angler in each
           cup (their best fish of the week that fits it), anyone may read, only its owner write
           (firestore.rules checks its shape, and that it is at most every 20 seconds). */
        cups: (() => {
          const col = key => F.collection(db, 'cups', key, 'e');
          return {
            put: (key, uid, d) => F.setDoc(F.doc(db, 'cups', key, 'e', uid), Object.assign({}, d, { at: F.serverTimestamp() })),
            get: async (key, uid) => { const d = await F.getDoc(F.doc(db, 'cups', key, 'e', uid)); return d.exists() ? Object.assign({ uid: d.id }, d.data()) : null; },
            top: async (key, n) => (await F.getDocs(F.query(col(key), F.orderBy('val', 'desc'), F.limit(n)))).docs.map(d => Object.assign({ uid: d.id }, d.data())),
            above: async (key, v) => (await F.getCountFromServer(F.query(col(key), F.where('val', '>', v)))).data().count,
            count: async key => (await F.getCountFromServer(col(key))).data().count,
          };
        })(),
        /* Trading (js/trade.js): trades/{uid}_{slot}, an angler's offers (twenty at most), open to everyone
           or meant for one angler (firestore.rules says who may do what to one, and when). Each step that
           depends on what an offer is now (taking it, changing it, taking it down, collecting) is a
           transaction, so two anglers can never both take one. What decides anything is read from the
           cloud itself, never from what this device last saw (find, get); what is only shown may be. */
        trades: (() => {
          const col = F.collection(db, 'trades'), ref = id => F.doc(db, 'trades', id);
          const ms = v => (v && v.toMillis ? v.toMillis() : 0);
          const out = s => { const d = s.data(); return Object.assign({ id: s.id }, d, { c: ms(d.c), at: ms(d.at) }); };
          const tx = fn => F.runTransaction(db, t => fn(t));
          const Q = { board: () => F.query(col, F.where('to', '==', ''), F.where('st', '==', 'open'), F.limit(300)),
            to: uid => F.query(col, F.where('to', '==', uid)), f: uid => F.query(col, F.where('f', '==', uid)), by: uid => F.query(col, F.where('by', '==', uid)) };
          return {
            // a new offer in a slot of its maker's: 'ok', or 'used' if the slot is in use in the cloud
            create: (id, data) => tx(async t => {
              if ((await t.get(ref(id))).exists()) return 'used';
              t.set(ref(id), Object.assign({}, data, { c: F.serverTimestamp() }));
              return 'ok';
            }),
            get: async id => { const s = await F.getDocFromServer(ref(id)); return s.exists() ? out(s) : null; },
            // every offer of one angler's (f), meant for them (to) or taken by them (by), from the cloud
            find: async (k, uid) => (await F.getDocsFromServer(Q[k](uid))).docs.map(out),
            // the same, as it is now and as it changes (from this device's copy too, so only for showing)
            listen: (k, uid, cb, onErr) => F.onSnapshot(Q[k](uid), snap => cb(snap.docs.map(out), snap.metadata.fromCache), onErr),
            // an open offer, still at version ver, changed: { ok } or { ok: false, doc } (doc: as it is now)
            edit: (id, n, ver, patch, renew) => tx(async t => {
              const s = await t.get(ref(id)), d = s.exists() ? out(s) : null;
              if (!d || d.n !== n || d.st !== 'open' || d.ver !== ver) return { ok: false, doc: d };
              t.update(ref(id), Object.assign({}, patch, { ver: ver + 1 }, renew ? { c: F.serverTimestamp() } : {}));
              return { ok: true };
            }),
            take: (id, n, ver, patch) => tx(async t => {
              const s = await t.get(ref(id)), d = s.exists() ? out(s) : null;
              if (!d || d.n !== n || d.st !== 'open' || d.ver !== ver) return { ok: false, doc: d };
              t.update(ref(id), Object.assign({}, patch, { at: F.serverTimestamp() }));
              return { ok: true };
            }),
            decline: (id, n, cr) => tx(async t => {
              const s = await t.get(ref(id)), d = s.exists() ? out(s) : null;
              if (!d || d.n !== n || d.st !== 'open') return { ok: false, doc: d };
              t.update(ref(id), cr ? { st: 'declined', cr } : { st: 'declined' });
              return { ok: true };
            }),
            // taken down by its maker: { ok } (gone, whether now or before), or { ok: false, doc } if taken
            cancel: (id, n) => tx(async t => {
              const s = await t.get(ref(id)), d = s.exists() ? out(s) : null;
              if (!d || d.n !== n) return { ok: true, gone: true };
              if (d.st === 'taken' || d.st === 'done') return { ok: false, doc: d };
              t.delete(ref(id));
              return { ok: true };
            }),
            // its maker has collected: done, or cleared away if the taker has theirs too
            claim: (id, n) => tx(async t => {
              const s = await t.get(ref(id)), d = s.exists() ? out(s) : null;
              if (!d || d.n !== n) return 'gone';
              if (d.st !== 'taken') return d.st;
              if (d.bg) { t.delete(ref(id)); return 'cleared'; }
              t.update(ref(id), { st: 'done' });
              return 'done';
            }),
            // the taker has what it gave: marked, or cleared away if its maker has collected already
            got: (id, n) => tx(async t => {
              const s = await t.get(ref(id)), d = s.exists() ? out(s) : null;
              if (!d || d.n !== n) return 'gone';
              if (d.st === 'done') { t.delete(ref(id)); return 'cleared'; }
              if (d.st === 'taken' && !d.bg) t.update(ref(id), { bg: true });
              return 'marked';
            }),
            drop: id => F.deleteDoc(ref(id)),
          };
        })(),
        board: (() => {
          const col = F.collection(db, 'board'), fp = path => new F.FieldPath(...path.split('.'));
          return {
            put: (uid, data) => F.setDoc(F.doc(db, 'board', uid), Object.assign({}, data, { at: F.serverTimestamp() })),
            drop: uid => F.deleteDoc(F.doc(db, 'board', uid)),
            get: async uid => { const d = await F.getDoc(F.doc(db, 'board', uid)); return d.exists() ? Object.assign({ uid: d.id }, d.data()) : null; },
            // the first n on a board, highest first
            top: async (path, n) => (await F.getDocs(F.query(col, F.orderBy(fp(path), 'desc'), F.limit(n)))).docs.map(d => Object.assign({ uid: d.id }, d.data())),
            // how many are ahead of a value, and how many are on the board at all
            above: async (path, v) => (await F.getCountFromServer(F.query(col, F.where(fp(path), '>', v)))).data().count,
            count: async path => (await F.getCountFromServer(F.query(col, F.where(fp(path), '>=', 0)))).data().count,
          };
        })(),
      };
    })();
    return beP;
  }
  // load the backend (once) and follow who is signed in
  function ready() {
    return backend().then(b => {
      be = b;
      if (!listening) { listening = true; b.onUser(onUser); }
      return b;
    });
  }
  const warm = () => { if (enabled()) ready().catch(() => { failed = true; render(); }); };
  const enabled = () => Object.values(PROVIDERS).some(Boolean);

  /* ---------- signing in and out ---------- */
  function signIn(p) {
    if (!PROVIDERS[p]) return;
    failed = false;
    api.play('click');
    const go = b => b.signIn(p).catch(e => {
      if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
      failed = true; render();
      api.toast('Signing in didn’t work this time. Please try again.', '#ff9a8a', 4000);
    });
    // straight from the tap when Firebase is already here, so the sign-in window is allowed to open
    if (be) go(be); else ready().then(go, () => { failed = true; render(); });
  }
  // (a moment for this device's other ties to the account to be undone first: its notifications)
  const outHooks = [];
  async function signOut() {
    if (!be) return;
    api.play('click');
    await Promise.race([Promise.all(outHooks.map(f => Promise.resolve().then(f).catch(() => {}))), new Promise(r => setTimeout(r, 1500))]);
    unwatch();
    be.signOut().catch(() => {});
    meta = { dev: meta.dev }; writeMeta();
    user = null; swapDoc = null; linkDoc = null; render();
    api.toast('Signed out. Your progress stays on this device.', '#9fe3b0', 3600);
  }
  function onUser(u) {
    told = true;
    if (!u) {
      // signed out (here or elsewhere): this device keeps its save, and stops syncing
      if (meta.uid || meta.pending) { meta = { dev: meta.dev }; writeMeta(); }
      unwatch(); swapDoc = null; linkDoc = null; clearTimeout(calmT);
      if (!document.getElementById('sync-link')?.hidden) api.closeModal('#sync-link', true);
      user = null; inStep = false; render(); settle(); return;
    }
    if (!user || user.uid !== u.uid) { inStep = false; unwatch(); }
    user = u;
    delete meta.pending;
    if (meta.uid !== u.uid) { meta = { dev: meta.dev, uid: u.uid, base: null, dirty: true, own: true }; }
    meta.name = u.name; meta.provider = u.provider; writeMeta();
    render();
    pull(true);
  }

  /* ---------- keeping the two copies together ---------- */
  const hasBonus = s => (s.gifts || []).includes(BONUS_ID);
  // where this copy of the game is: "iPhone, installed app", "Windows, in a browser" (no more than that)
  function where() {
    const os = /iPhone|iPod/.test(UA) ? 'iPhone' : isIOS ? 'iPad' : /Android/.test(UA) ? 'Android' : /Windows/.test(UA) ? 'Windows'
      : /CrOS/.test(UA) ? 'Chromebook' : /Mac/.test(UA) ? 'Mac' : /Linux/.test(UA) ? 'Linux' : '';
    let app = false;
    try { app = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); } catch (e) { /* no */ }
    return os ? `${os}, ${app ? 'installed app' : 'in a browser'}` : '';
  }
  const summary = s => ({ level: api.levelOf(s.xp || 0), pearls: s.pearls || 0, fish: (s.net || []).length, kinds: Object.keys(s.caught || {}).length, total: s.total || 0 });
  // a device that has hardly been played yet simply takes the cloud's save
  const slight = s => (s.total || 0) <= 3 && !(s.netTier > 0);

  // a look at the cloud (on opening, on coming back to the game)
  async function pull(force) {
    if (!user || !be || busy) return;
    if (!force && Date.now() - lastPull < 15000) return;
    busy = true; lastPull = Date.now();
    try { await consider(await be.get(user.uid)); }
    catch (e) { failed = true; render(); }
    finally { busy = false; if (!Sync.frozen) settle(); watch(); again(); }
  }
  // what the cloud has, against what this device last saw. sure: read inside a send's transaction, so
  // it is the cloud as it is now (anything else may have answered late)
  async function consider(doc, sure) {
    if (!user) return;
    const local = api.getSave();
    // older than what this device last saw: not news (see the top), whatever it says
    if (doc && meta.base && doc.at < meta.base && !sure) { stale(); if (meta.dirty && meta.own) await push(); return; }
    // the account has no save yet: this device's goes up (with the thank-you)
    if (!doc) { await push(); return; }
    // nothing new: send any changes, and a save that has never had the thank-you gets it now
    if (meta.base && doc.at === meta.base) { if ((meta.dirty && meta.own) || !hasBonus(local)) await push(); else inStep = true; return; }
    // the newest in the cloud is this device's own (sent as the game was put away, before it could note
    // it): this save carries on from it
    if (meta.base && doc.dev === meta.dev && doc.at > meta.base) { meta.base = doc.at; writeMeta(); if (meta.dirty) await push(); else inStep = true; return; }
    // the same save (opened elsewhere, and nothing changed there)
    if (doc.save === JSON.stringify(local)) { meta.base = doc.at; meta.dirty = false; meta.own = false; writeMeta(); inStep = true; render(); return; }
    inStep = false;
    // a device with a game of its own, signing in to an account that has progress: it is told, and answers
    if (!meta.base && !slight(local)) { ask(doc); return; }
    // the cloud has moved on (another device played): its save is taken
    take(doc, meta.base ? 'moved' : 'link');
  }
  // send this device's save, replacing only the version it last saw; finding the cloud moved on, take that
  async function push() {
    if (!user || !be || pushing || swapDoc || linkDoc) return;
    unsoon();
    pushing = true;
    const readAt = Date.now(), g0 = gen, s = api.getSave(), uid = user.uid;
    let grant = false, sent = null, moved = null, retry = 0;
    try {
      let ok = false;
      try {
        ok = await be.tx(uid, cur => {
        moved = null;
        if (cur && cur.at !== meta.base) { moved = cur; return null; }
        // every save the cloud keeps has had the thank-you: this one gets it now if it never has
        grant = !hasBonus(s);
        const copy = JSON.parse(JSON.stringify(s));
        if (grant) { copy.pearls = (copy.pearls || 0) + BONUS; copy.gifts = (copy.gifts || []).concat(BONUS_ID); }
        sent = { v: 1, save: JSON.stringify(copy), at: Math.max(Date.now(), (cur && cur.at || 0) + 1), dev: meta.dev, bonus: true, sum: Object.assign(summary(copy), { from: where() }) };
        return sent;
        });
      } catch (e) {
        // (no connection, or the cloud didn't answer: it is tried again in a little while)
        failed = true; render(); retry = 15000; return;
      }
      if (!user || user.uid !== uid) return;
      if (!ok) { pushing = false; if (moved) await consider(moved, true); return; }
      meta.base = sent.at; meta.syncedAt = Date.now(); failed = false; inStep = true;
      // (changes made while it was on its way go up next)
      if (gen === g0) meta.dirty = false;
      if (ownGen <= g0) meta.own = false;
      writeMeta();
      if (grant) api.grant(BONUS, BONUS_ID);
      render();
      for (const f of savedSubs) { try { f(readAt); } catch (e) { /* theirs */ } }
    } finally {
      pushing = false;
      if (meta.dirty && meta.own && user && !swapDoc && !linkDoc) soon(retry || PUSH_MS);
      again();
    }
  }
  /* When a send goes: two seconds after the angler's last change, so a run of them (a sale and what
     follows it) goes up together; but never more than MAX_WAIT after the first. The game's own saves
     (the aquarium's clock, every little while) never put it off: they used to, and could hold an
     angler's change on this device for long enough that another device's landed first and it was set
     aside. later: this is the angler's own change (otherwise a send already set keeps its time). */
  const MAX_WAIT = 6000;
  let pushFirst = 0;
  const soon = (ms = PUSH_MS, later = false) => {
    const now = Date.now();
    if (pushT && !later && pushDue <= now + ms) return;
    if (!pushT) pushFirst = now;
    const due = later && pushT ? Math.min(now + ms, Math.max(pushFirst + MAX_WAIT, now + 50)) : now + ms;
    clearTimeout(pushT);
    pushDue = due;
    pushT = setTimeout(() => { pushT = 0; pushDue = 0; if (busy || pushing) soon(600); else push().catch(() => { failed = true; render(); }); }, due - now);
  };
  function unsoon() { clearTimeout(pushT); pushT = 0; pushDue = 0; }
  /* Taking the cloud's save: in place, while the game plays on (api.swap), as soon as it is calm: at
     once while the splash is up, otherwise with no fish on the line and nothing open (api.calm). Should
     that fail, the page reloads with it, the way it used to. */
  let takeWhy = 'moved';
  function take(doc, why) {
    swapDoc = doc; takeWhy = why || takeWhy; inStep = false;
    unsoon(); clearTimeout(calmT);
    if (booting) swapNow(); else whenCalm();
  }
  function whenCalm() {
    clearTimeout(calmT);
    if (!swapDoc || !user) return;
    if (!api.calm()) { calmT = setTimeout(whenCalm, 500); return; }
    swapNow();
  }
  function swapNow() {
    const doc = swapDoc, why = takeWhy, boot = booting, prevBase = meta.base;
    swapDoc = null; clearTimeout(calmT);
    if (!doc || !user) return;
    // changes of the angler's own here, made since this device last met the cloud, were made on an older
    // copy of the game: they go with it (never over the newer one)
    const lost = why === 'moved' && meta.own && !boot;
    let ok = false;
    swapping = true;
    try { ok = api.swap(doc.save) !== false; } catch (e) { ok = false; report(e); }
    finally { swapping = false; }
    if (!ok) { adopt(doc); return; }
    meta.base = doc.at; meta.dirty = false; meta.own = false; meta.syncedAt = Date.now(); failed = false; writeMeta();
    gen++; inStep = true;
    render();
    const from = doc.sum && typeof doc.sum.from === 'string' && doc.sum.from ? ` (${doc.sum.from.slice(0, 40)})` : '';
    const words = why === 'link' ? 'Your account’s progress is here.'
      : lost ? `Your progress from your other device${from} is here. What you did here since was on an older copy of your game, so it carries on from the newer one.`
        : `Your progress from your other device${from} is here.`;
    // (so it can be told, from the reports, which device it was and how it came about)
    if (lost) report('Newer progress from another device replaced changes made here', { from: (doc.sum && doc.sum.from) || '?', here: where(), ownDev: doc.dev === meta.dev, ahead: Math.round((doc.at - (prevBase || 0)) / 1000), age: Math.round((Date.now() - doc.at) / 1000) });
    const say = () => api.toast(words, '#9fe3b0', lost ? 7000 : 4200);
    if (window.Splash && !Splash.done) Splash.after(() => setTimeout(say, 900)); else say();
  }
  // the old way: write it where the game keeps its save and start again with it (behind the splash)
  function adopt(doc) {
    Sync.frozen = true;
    try {
      localStorage.setItem(api.saveKey, doc.save);
      meta.base = doc.at; meta.dirty = false; meta.own = false; meta.syncedAt = Date.now(); writeMeta();
      sessionStorage.setItem(NOTE_KEY, 'loaded');
    } catch (e) { Sync.frozen = false; return; }
    location.reload();
  }
  // a problem report (js/report.js), never in the way
  function report(what, extra) { try { if (typeof Report !== 'undefined') Report.error('sync', what, extra); } catch (e) { /* no reports */ } }
  // a late copy passed over (counted, for the tests: Sync.stales)
  let stales = 0;
  function stale() { stales++; }
  /* Following the account live, while signed in: each time its save changes in the cloud (another device
     sent one), this device takes it, without waiting to be put away and opened again. Its own sends come
     back too, and are passed over (the same `at` it noted). */
  function watch() {
    if (watchStop || !user || !be || !be.watch) return;
    const uid = user.uid;
    try { watchStop = be.watch(uid, doc => { if (user && user.uid === uid) seen(doc); }, () => { watchStop = null; }) || null; }
    catch (e) { watchStop = null; }
  }
  function unwatch() { if (watchStop) { try { watchStop(); } catch (e) { /* gone already */ } } watchStop = null; lastSnap = null; }
  function seen(doc) {
    if (!doc || doc.at === meta.base || (swapDoc && swapDoc.at === doc.at)) return;
    // (older than what this device has sent or taken since: it arrived late, and is not news)
    if (meta.base && doc.at < meta.base) { stale(); return; }
    if (swapDoc && doc.at < swapDoc.at) return;
    // (in the middle of a look or a send: looked at once that is done)
    if (busy || pushing) { lastSnap = doc; return; }
    if (linkDoc) { linkDoc = doc; return; }
    busy = true;
    consider(doc).catch(() => { failed = true; render(); }).finally(() => { busy = false; again(); });
  }
  function again() { const d = lastSnap; lastSnap = null; if (d && user) seen(d); }
  /* The game saved: mark it, and send it two seconds later (at once if the game is put away). bg: the game's
     own bookkeeping by the clock (js/tank.js), which goes up with the angler's next change unless they
     have touched the game in the last little while. */
  let ownGen = 0;
  function changed(real, bg) {
    if (Sync.frozen || swapping || !meta.uid) return;
    gen++;
    if (booting && !real) { missed = true; return; }
    // (bg: the aquarium's clock, which marks its saves; kept for the record, as no change counts as the
    // angler's own without someone using the game now)
    const own = !!real || Date.now() - lastInput < OWN_MS;
    if (own) ownGen = gen;
    if (!meta.dirty || (own && !meta.own)) { meta.dirty = true; if (own) meta.own = true; writeMeta(); }
    if (meta.own && user && !swapDoc && !linkDoc) soon(PUSH_MS, own);
  }
  let hidAt = 0;
  const away = () => { hidAt = Date.now(); if (user && meta.dirty && meta.own && !busy) push().catch(() => {}); };
  document.addEventListener('visibilitychange', () => {
    if (!user) return;
    if (document.hidden) away();
    // back after a while: look at once (another device may have played meanwhile)
    else pull(Date.now() - hidAt > 4000);
  });
  window.addEventListener('pagehide', () => { if (!document.hidden) away(); });

  /* ---------- a first sign-in, on a device with a game of its own ----------
     The account already has progress: signed in, this device plays that. Its own game (played while
     signed out) can't be put over the account's, so the angler either plays their account here or stays
     signed out with this device's game. Closed any other way, it stays signed out: nothing changes. */
  const ago = ms => {
    const m = Math.round((Date.now() - ms) / 60000);
    return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 48 * 60 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago`;
  };
  function ask(doc) {
    linkDoc = doc; unsoon();
    const show = () => {
      if (linkDoc !== doc || !user) return;
      if (api.busy()) { setTimeout(show, 1500); return; }
      const a = doc.sum || summary(JSON.parse(doc.save)), h = summary(api.getSave());
      const el = document.getElementById('sync-link');
      el.querySelector('.sync-acct').innerHTML = `
        <span class="ss-where">${CLOUD}<b>${esc(meta.name || 'Your account')}</b></span>
        <span class="ss-stats">
          <span><small>Level</small><b>${a.level}</b></span>
          <span><small>Moonpearls</small><b><i class="pearl" aria-hidden="true"></i>${api.fmt(a.pearls)}</b></span>
          <span><small>Fish kept</small><b>${a.fish}</b></span>
          <span><small>Kinds found</small><b>${a.kinds}</b></span>
        </span>
        <span class="ss-when">Played ${ago(doc.at)}</span>`;
      el.querySelector('.sync-here').innerHTML = `${DEVICE}<span>The game on this device (level ${h.level}, ${h.fish} ${h.fish === 1 ? 'fish' : 'fish'} kept) was played signed out, so it can’t join your account. Signed in, this device plays your account.</span>`;
      api.openModal('#sync-link');
    };
    if (window.Splash && !Splash.done) Splash.after(() => setTimeout(show, 400)); else show();
  }
  function onLink(e) {
    const b = e.target.closest('[data-link]');
    if (!b || !linkDoc) return;
    const doc = linkDoc;
    linkDoc = null;
    api.closeModal('#sync-link');
    if (b.dataset.link === 'load') take(doc, 'link');
    else stayOut();
  }
  // (closed by Escape or the like: stays signed out)
  function linkClosed() { if (linkDoc) { linkDoc = null; stayOut(); } }
  function stayOut() {
    unwatch();
    if (be) be.signOut().catch(() => {});
    meta = { dev: meta.dev }; writeMeta();
    user = null; inStep = false; render();
    api.toast('Still signed out: this device’s game carries on here.', '#9fe3b0', 4200);
  }

  /* ---------- moving a save by hand ----------
     For when signing in can't happen here (an app's own browser, such as Snapchat's or Instagram's,
     where Google refuses to sign in): the whole save as one dense code (compressed, then base64), to
     copy here and paste into the game in a proper browser, where it can then be signed in and synced.
     Codes start "TS1." (compressed) or "TS0." (plain, for browsers without compression). */
  const UA = navigator.userAgent || '';
  const inApp = /Snapchat|Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Line\/|TikTok|musical_ly|Bytedance|Twitter|LinkedInApp|Pinterest|GSA\//i.test(UA) || (/Android/.test(UA) && /; wv\)/.test(UA));
  const isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  // a way out of an app's browser into the phone's own (iOS 17 and later, and Android)
  const outHref = () => isIOS ? `x-safari-${location.href.split('#')[0]}` : `intent://${location.host}${location.pathname}#Intent;scheme=https;end`;
  const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
  async function encode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) {
      const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
      return 'TS1.' + b64u(z);
    }
    return 'TS0.' + b64u(bytes);
  }
  async function decode(text) {
    const str = String(text || '').replace(/\s+/g, '');
    if (str.startsWith('{')) return JSON.parse(str);
    const m = /^TS([01])\.([A-Za-z0-9_-]+)$/.exec(str);
    if (!m) throw new Error('not a save code');
    let bytes = unb64u(m[2]);
    if (m[1] === '1') {
      if (!window.DecompressionStream) throw new Error('this browser cannot read that code');
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  const looksLikeSave = o => o && typeof o === 'object' && Array.isArray(o.net) && typeof o.pearls === 'number' && o.caught && typeof o.caught === 'object';
  async function copyText(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fall through */ }
    try {
      const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (e) { return false; }
  }
  let ioMode = null, ioSave = null;
  function openIO(mode) {
    popOpen = false; render();
    ioMode = mode; ioSave = null;
    const el = document.getElementById('save-io');
    el.querySelector('.sio-body').innerHTML = mode === 'out'
      ? `<h2>${COPY_ICO}Your save</h2>
         <p class="sio-note">Copy this code, open the game in your phone's browser, and paste it there with <b>Paste a save</b>.</p>
         <textarea class="sio-code" readonly rows="4" aria-label="Your save code">Making your code…</textarea>
         <div class="sio-acts"><button type="button" class="primary-btn" data-io="copy">${COPY_ICO}Copy</button>${inApp ? `<a class="secondary-btn" href="${esc(outHref())}" data-io="out">${OUT_ICO}Open in browser</a>` : ''}<span class="sio-status" aria-live="polite"></span></div>`
      : `<h2>${PASTE_ICO}Paste a save</h2>
         <p class="sio-note">Paste a code copied from the game on another browser or device. It replaces the progress here.</p>
         <textarea class="sio-code" rows="4" placeholder="TS1.…" aria-label="Save code"></textarea>
         <div class="sio-found" hidden></div>
         <div class="sio-acts"><button type="button" class="primary-btn" data-io="check">Check code</button><span class="sio-status" aria-live="polite"></span></div>`;
    api.openModal('#save-io');
    if (mode === 'out') encode(api.getSave()).then(code => {
      const ta = el.querySelector('.sio-code'); if (!ta) return;
      ta.value = code; ta.dataset.ready = '1';
      el.querySelector('.sio-status').textContent = `${Math.ceil(code.length / 1024)} KB`;
    }).catch(() => { el.querySelector('.sio-status').textContent = 'Couldn’t make a code here.'; });
  }
  async function onIO(e) {
    const b = e.target.closest('[data-io]'), el = document.getElementById('save-io');
    if (!b) { if (e.target.classList && e.target.classList.contains('sio-code') && ioMode === 'out') e.target.select(); return; }
    const status = el.querySelector('.sio-status'), ta = el.querySelector('.sio-code');
    if (b.dataset.io === 'copy') {
      if (!ta.dataset.ready) return;
      const ok = await copyText(ta.value);
      if (!ok) { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); }
      status.textContent = ok ? 'Copied ✓' : 'Selected: copy it from the menu';
      status.classList.toggle('ok', ok);
      api.play('click');
    } else if (b.dataset.io === 'check') {
      try {
        const o = await decode(ta.value);
        if (!looksLikeSave(o)) throw new Error('not a save');
        ioSave = o;
        const a = summary(api.getSave()), n = summary(o);
        const box = el.querySelector('.sio-found');
        box.hidden = false;
        box.innerHTML = `<div class="sio-cmp"><span><small>Here now</small><b>Lv ${a.level}</b><i><i class="pearl" aria-hidden="true"></i>${api.fmt(a.pearls)}</i><i>${a.fish} fish</i></span><span class="sio-arrow" aria-hidden="true">→</span><span class="new"><small>This code</small><b>Lv ${n.level}</b><i><i class="pearl" aria-hidden="true"></i>${api.fmt(n.pearls)}</i><i>${n.fish} fish</i></span></div>`;
        b.dataset.io = 'load'; b.textContent = 'Load this save';
        status.textContent = ''; status.classList.remove('ok');
        api.play('select');
      } catch (err) {
        status.textContent = /cannot read/.test(err.message) ? 'This browser can’t read that code: try another browser.' : 'That doesn’t look like a whole save code. Copy it again, all of it.';
        status.classList.remove('ok');
      }
    } else if (b.dataset.io === 'load' && ioSave) {
      // (signed in, the account's progress is the game here: a code can't be put over it)
      if (meta.uid) { status.textContent = 'You’re signed in, so this device plays your account. Sign out to load a save code.'; return; }
      Sync.frozen = true;
      try {
        localStorage.setItem(api.saveKey, JSON.stringify(ioSave));
        sessionStorage.setItem(NOTE_KEY, 'imported');
      } catch (err) { Sync.frozen = false; status.textContent = 'Couldn’t save it here.'; return; }
      location.reload();
    }
  }
  // typing a new code forgets the one checked
  function onIOInput(e) {
    if (!e.target.classList.contains('sio-code') || ioMode !== 'in') return;
    const b = document.querySelector('#save-io [data-io="load"]');
    if (b) { b.dataset.io = 'check'; b.textContent = 'Check code'; document.querySelector('#save-io .sio-found').hidden = true; ioSave = null; }
  }

  /* ---------- the little bits of interface ---------- */
  const G_LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const F_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path fill="#fff" d="M15.1 12.6l.4-2.7h-2.6V8.2c0-.7.4-1.5 1.5-1.5h1.2V4.4s-1.1-.2-2.1-.2c-2.2 0-3.6 1.3-3.6 3.7v2h-2.4v2.7h2.4V19h3V12.6z"/></svg>';
  const A_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.5 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.3.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.8-1.1-2.8-4.2zM13.9 5.2c.7-.8 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.2-.6 2.9-1.4z"/></svg>';
  const CLOUD_PATH = 'M7 18.5h10.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.5 9.2 4.7 4.7 0 0 0 7 18.5z';
  const CLOUD = `<svg class="sync-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${CLOUD_PATH}"/></svg>`;
  const CLOUD_OK = `<svg class="sync-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${CLOUD_PATH}"/><path class="tick" d="M9.4 13.6l1.9 1.9 3.6-3.8"/></svg>`;
  const COPY_ICO = '<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/></svg>';
  const PASTE_ICO = '<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.5h6v2.5H9z"/><path d="M15 5.5h1.8a1.7 1.7 0 0 1 1.7 1.7v11.6a1.7 1.7 0 0 1-1.7 1.7H7.2a1.7 1.7 0 0 1-1.7-1.7V7.2a1.7 1.7 0 0 1 1.7-1.7H9"/><path d="M12 10.5v6M9.5 14l2.5 2.5 2.5-2.5"/></svg>';
  const OUT_ICO = '<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5.5h5v5M18.5 5.5l-7.5 7.5"/><path d="M16.5 13.5v4.3a1.7 1.7 0 0 1-1.7 1.7H6.2a1.7 1.7 0 0 1-1.7-1.7V9.2a1.7 1.7 0 0 1 1.7-1.7h4.3"/></svg>';
  const DEVICE = '<svg class="sync-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.5h3"/></svg>';
  const BONUS_CHIP = `<span class="sync-bonus" data-tip="A thank-you for signing in: once per player"><i class="pearl" aria-hidden="true"></i>+${(1500).toLocaleString('en-US')}</span>`;
  const buttons = (long = false) => [
    PROVIDERS.google && `<button type="button" class="sync-prov google" data-sync="google">${G_LOGO}<span>${long ? 'Sign in with ' : ''}Google</span></button>`,
    PROVIDERS.facebook && `<button type="button" class="sync-prov facebook" data-sync="facebook">${F_LOGO}<span>${long ? 'Sign in with ' : ''}Facebook</span></button>`,
    PROVIDERS.apple && `<button type="button" class="sync-prov apple" data-sync="apple">${A_LOGO}<span>${long ? 'Sign in with ' : ''}Apple</span></button>`,
  ].filter(Boolean).join('');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const bonusOpen = () => !hasBonus(api.getSave());

  // (signed in, only the copy: the account's progress is the game here, and a code can't be put over it)
  const COPY_BTN = `<button type="button" class="text-btn" data-sync="copy">${'<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/></svg>'}Copy save</button>`, PASTE_BTN = `<button type="button" class="text-btn" data-sync="paste">${'<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.5h6v2.5H9z"/><path d="M15 5.5h1.8a1.7 1.7 0 0 1 1.7 1.7v11.6a1.7 1.7 0 0 1-1.7 1.7H7.2a1.7 1.7 0 0 1-1.7-1.7V7.2a1.7 1.7 0 0 1 1.7-1.7H9"/><path d="M12 10.5v6M9.5 14l2.5 2.5 2.5-2.5"/></svg>'}Paste a save</button>`;
  const SAVE_ROW = `<div class="sp-save">${COPY_BTN}${PASTE_BTN}</div>`, SAVE_ROW_IN = `<div class="sp-save">${COPY_BTN}</div>`;
  // inside an app's own browser, Google won't sign in: say so, and show the way out
  const IN_APP = `<p class="sp-inapp">Sign-in doesn't work inside this app's browser. Copy your save, open the game in your phone's browser, and paste it there.</p>`;
  function render() {
    if (!api) return;
    const signedIn = !!(user || meta.uid);
    // the welcome card: a quiet row under "Start fishing"
    const intro = document.getElementById('intro-sync');
    if (intro) {
      intro.hidden = !enabled() || signedIn;
      if (!intro.hidden && !intro.dataset.on) {
        intro.dataset.on = '1';
        intro.innerHTML = inApp
          ? `<span class="sync-lead">${CLOUD}To save your progress to an account, open the game in your phone's browser</span><a class="secondary-btn sync-out" href="${esc(outHref())}">${OUT_ICO}Open in browser</a>`
          : `<span class="sync-lead">${CLOUD}Play on all your devices</span><span class="sync-provs">${buttons()}</span>${bonusOpen() ? BONUS_CHIP : ''}`;
      }
    }
    // the cloud buttons (the wheel's, the scrapbook's, the aquarium's, the market's): the cloud, ticked
    // once you are signed in, with a pearl on it while the thank-you pearls are still waiting
    document.querySelectorAll('.cloud-btn').forEach(btn => {
      btn.hidden = !enabled();
      btn.classList.toggle('on', signedIn);
      btn.classList.toggle('err', signedIn && failed);
      const ico = btn.querySelector('.cb-ico') || btn;
      ico.innerHTML = (signedIn ? CLOUD_OK : CLOUD) + (!signedIn && bonusOpen() ? '<i class="sync-dot pearl" aria-hidden="true"></i>' : '');
      btn.setAttribute('aria-label', signedIn ? 'Your account: synced' : 'Play on all your devices');
    });
    // the account panel, wherever it is shown (its own sheet, and the settings)
    const pane = paneHTML(signedIn);
    document.querySelectorAll('.sync-pane').forEach(el => { if (el.dataset.html !== pane) { el.innerHTML = pane; el.dataset.html = pane; } });
    for (const f of sub) f();
  }
  /* The account panel: signed in, who as, when it last synced, and signing out; otherwise why to sign
     in (every device, and progress kept safe), the sign-in button and the thank-you pearls. Copying a
     save out and pasting one in are there either way. */
  // (App Check's reCAPTCHA corner badge is hidden, index.html, so its notice is here, as Google asks)
  const RC_NOTE = '<p class="sp-rc">This site is protected by reCAPTCHA and the Google <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Privacy Policy</a> and <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Terms of Service</a> apply.</p>';
  function paneHTML(signedIn) {
    if (signedIn) return `<div class="sp-who">${CLOUD_OK}<span><b>${esc(meta.name || 'Signed in')}</b><small>${failed ? 'Can’t reach the cloud right now: your progress is safe here and will sync later' : meta.syncedAt ? `Synced ${ago(meta.syncedAt)}` : 'Syncing…'}</small></span></div>
           <p class="sp-why">Your fish, pearls and progress are kept in your account, and follow you to any phone or computer you sign in on.</p>
           ${hasBonus(api.getSave()) ? `<p class="sp-got"><i class="pearl" aria-hidden="true"></i>+${(BONUS).toLocaleString('en-US')} thank-you pearls received</p>` : ''}
           <button type="button" class="secondary-btn sp-out" data-sync="out">Sign out</button>${SAVE_ROW_IN}${RC_NOTE}`;
    return `<div class="sp-lead">${CLOUD}<b>Play on all your devices</b></div>
           <p class="sp-why">Sign in to keep your fish, pearls and progress safe, and pick up where you left off on any phone or computer.</p>
           ${inApp ? IN_APP + `<a class="secondary-btn sync-out" href="${esc(outHref())}">${OUT_ICO}Open in browser</a>` : `<span class="sync-provs">${buttons(true)}</span>${bonusOpen() ? `<p class="sp-bonus">${BONUS_CHIP}<span>a thank-you, the first time you sign in</span></p>` : ''}`}${SAVE_ROW}${RC_NOTE}`;
  }
  function onClick(e) {
    const b = e.target.closest('[data-sync]');
    if (!b) return;
    if (b.dataset.sync === 'out') signOut();
    else if (b.dataset.sync === 'copy') { api.play('click'); openIO('out'); }
    else if (b.dataset.sync === 'paste') { api.play('click'); openIO('in'); }
    else signIn(b.dataset.sync);
  }

  /* ---------- start ---------- */
  function init(a) {
    api = a;
    document.getElementById('intro-sync')?.addEventListener('click', onClick);
    // the account panes, and every cloud button (which opens the account sheet)
    document.addEventListener('click', e => {
      if (e.target.closest('.sync-pane')) { onClick(e); return; }
      const cb = e.target.closest('.cloud-btn');
      if (cb) { e.stopPropagation(); warm(); api.openAccount(cb); }
    });
    document.getElementById('sync-link')?.addEventListener('click', onLink);
    document.getElementById('save-io')?.addEventListener('click', onIO);
    document.getElementById('save-io')?.addEventListener('input', onIOInput);
    render();
    // a player who signed in before: follow their account from the start
    if ((meta.uid || meta.pending) && enabled()) ready().catch(() => { failed = true; render(); settle(); });
    else settle();
    let note = null;
    try { note = sessionStorage.getItem(NOTE_KEY); sessionStorage.removeItem(NOTE_KEY); } catch (e) { /* storage unavailable */ }
    if (note === 'loaded') setTimeout(() => api.toast('Your progress from your other device is here.', '#9fe3b0', 4200), 900);
    if (note === 'imported') setTimeout(() => api.toast(meta.uid ? 'Your save is loaded.' : 'Your save is loaded. Sign in from the cloud in the menu to keep it safe.', '#9fe3b0', 5200), 900);
  }

  return {
    init, changed, warm, render, encode, decode, inApp, signIn, outHref, settled, linkClosed,
    // the leaderboards' way in: the backend's board (loading Firebase if need be), or null without one
    board: () => (enabled() ? ready().then(b => b.board || null) : Promise.resolve(null)),
    // friends' aquariums and their inboxes (js/social.js), the same way
    social: () => (enabled() ? ready().then(b => b.social || null) : Promise.resolve(null)),
    // the anglers' directory and who is playing now (js/social.js), the same way
    dir: () => (enabled() ? ready().then(b => b.dir || null) : Promise.resolve(null)),
    // notifications (js/notify.js), the same way
    push: () => (enabled() ? ready().then(b => b.push || null) : Promise.resolve(null)),
    // the weekly tournaments (js/events.js), the same way
    cups: () => (enabled() ? ready().then(b => b.cups || null) : Promise.resolve(null)),
    // trade offers (js/trade.js), the same way
    trades: () => (enabled() ? ready().then(b => b.trades || null) : Promise.resolve(null)),
    beforeSignOut: f => outHooks.push(f),
    // the project, for a public read without Firebase loaded (the key notifications are signed with)
    project: { id: CONFIG.projectId, key: CONFIG.apiKey },
    // a problem report (js/report.js), and the owner's way to read them
    report: d => (enabled() ? ready().then(b => (b.reports ? b.reports.add(d) : Promise.reject(new Error('no reports')))) : Promise.reject(new Error('no cloud'))),
    reports: () => (enabled() ? ready().then(b => b.reports) : Promise.resolve(null)),
    // the account signed in on this device right now (its uid), once Firebase has confirmed it
    get uid() { return user ? user.uid : null; },
    // whether that is known yet: false while the game is starting and Firebase hasn't said (signed in
    // or not), so "signed out" can't yet be told from "not confirmed yet"
    get known() { return !enabled() || told; },
    // a sign-in button of the house style, for elsewhere in the game (the reminder)
    button: (p, text, attr = '') => PROVIDERS[p] ? `<button type="button" class="sync-prov ${p}" ${attr}>${{ google: G_LOGO, facebook: F_LOGO, apple: A_LOGO }[p]}<span>${esc(text)}</span></button>` : '',
    get providers() { return Object.keys(PROVIDERS).filter(k => PROVIDERS[k]); },
    get enabled() { return enabled(); }, get bonusOpen() { return !!api && bonusOpen(); }, BONUS,
    frozen: false,
    onChange: f => sub.add(f),
    // each save of this device's that reaches the cloud (with the time the save was read for it)
    onSaved: f => savedSubs.add(f),
    // this device's save is in the cloud as it stands: in step with it, and nothing changed since
    get clean() { return !!user && inStep && !booting && !Sync.frozen && !meta.dirty; },
    // a newer save from another device is on its way in (waiting for a calm moment)
    get arriving() { return !!swapDoc; },
    get stales() { return stales; },
    // signed in, and this device's save is the account's latest (it may have changes still to send):
    // safe to make changes that the cloud must agree with (js/trade.js)
    get steady() { return !!user && inStep && !booting && !Sync.frozen; },
    get signedIn() { return !!(user || meta.uid); },
  };
})();
