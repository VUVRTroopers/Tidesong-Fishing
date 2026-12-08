// node --test test-run.mjs — the sender end to end, against a stand-in for Firestore and a push service
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import webpushReal from 'web-push';
import { run } from './run.mjs';
import { tidyTrades, stale, TIDY } from './tidy.mjs';

/* ---------- a stand-in for firebase-admin's Firestore: just what run.mjs uses ---------- */
const DEL = Symbol('delete');
class Ts { constructor(m) { this.m = m; } toMillis() { return this.m; } static fromMillis(m) { return new Ts(m); } static now() { return new Ts(Date.now()); } }
const FieldValue = { delete: () => DEL };
class FieldPath { constructor(...p) { this.p = p; } }
// (a copy that keeps timestamps as timestamps)
const clone = v => (v instanceof Ts ? v : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
function store(init = {}) {
  const docs = new Map(Object.entries(init).map(([k, v]) => [k, clone(v)]));
  const snap = (path, d) => ({ id: path.split('/').pop(), exists: d !== undefined, data: () => (d === undefined ? undefined : clone(d)), ref: ref(path) });
  const apply = (path, upd) => {
    const d = docs.get(path);
    if (!d) throw Object.assign(new Error('no doc'), { code: 'not-found' });
    for (const [k, v] of upd) {
      const p = typeof k === 'string' ? k.split('.') : k.p;
      let o = d;
      for (const seg of p.slice(0, -1)) o = o[seg] = o[seg] || {};
      if (v === DEL) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = v;
    }
  };
  const pairs = args => (args.length === 1 ? Object.entries(args[0]) : Array.from({ length: args.length / 2 }, (_, i) => [args[2 * i], args[2 * i + 1]]));
  function ref(path) {
    return {
      id: path.split('/').pop(), path,
      get: async () => snap(path, docs.get(path)),
      set: async d => { docs.set(path, clone(d)); },
      update: async (...a) => apply(path, pairs(a)),
      delete: async () => { docs.delete(path); },
    };
  }
  const db = {
    docs,
    doc: path => ref(path),
    collection: path => {
      const list = () => [...docs.keys()].filter(k => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1);
      const val = x => (x instanceof Ts ? x.toMillis() : x);
      const test = (d, field, op, v) => (op === '==' ? d[field] === v : (d[field] instanceof Ts) && (op === '<=' ? val(d[field]) <= val(v) : op === '<' ? val(d[field]) < val(v) : assert.fail(op)));
      const q = (f = () => true, n = 1e9) => ({
        limit: m => q(f, m),
        where: (field, op, v) => q(d => f(d) && test(d, field, op, v), n),
        get: async () => ({ docs: list().filter(k => f(docs.get(k))).slice(0, n).map(k => snap(k, docs.get(k))) }),
      });
      return q();
    },
    runTransaction: async fn => {
      const writes = [];
      const t = { get: r => r.get(), update: (r, d) => writes.push(() => apply(r.path, Object.entries(d))), set: (r, d) => writes.push(() => docs.set(r.path, clone(d))), delete: r => writes.push(() => docs.delete(r.path)) };
      const out = await fn(t);
      writes.forEach(w => w());
      return out;
    },
  };
  return db;
}

/* ---------- a push service that keeps what it is sent, checking each could really be sent ---------- */
function pusher(goneEndpoints = []) {
  const got = [];
  return {
    got,
    generateVAPIDKeys: () => webpushReal.generateVAPIDKeys(),
    sendNotification: async (sub, payload, opts) => {
      // (the real library builds the request: the payload encrypted for the device and signed)
      const req = webpushReal.generateRequestDetails(sub, payload, opts);
      assert.equal(req.method, 'POST');
      assert.ok(req.headers.Authorization.startsWith('vapid t='));
      assert.equal(req.headers.Topic, opts.topic);
      if (goneEndpoints.includes(sub.endpoint)) throw Object.assign(new Error('gone'), { statusCode: 410 });
      got.push({ endpoint: sub.endpoint, payload: JSON.parse(payload), ttl: opts.TTL });
      return { statusCode: 201 };
    },
  };
}
const device = endpoint => {
  const ec = crypto.createECDH('prime256v1'); ec.generateKeys();
  return { e: endpoint, k: ec.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url'), at: Date.now() };
};
const quietLog = () => {};
const env = (db, wp) => ({ db, webpush: wp, Timestamp: Ts, FieldValue, FieldPath, log: quietLog, rand: () => 0.5, hosts: /^https:\/\/push\.example\// });

test('first run makes the keys; the public half is where the game can read it', async () => {
  const db = store();
  await run(env(db, pusher()));
  const k = db.docs.get('meta/pushKey'), p = db.docs.get('meta/push');
  assert.ok(k.privateKey && k.publicKey);
  assert.equal(p.publicKey, k.publicKey);
  assert.equal(p.privateKey, undefined);
  // and the same keys are kept after
  await run(env(db, pusher()));
  assert.equal(db.docs.get('meta/pushKey').privateKey, k.privateKey);
});

test('due news goes to every device; a device that is gone is forgotten; it looks again when next due', async () => {
  const now = Date.now();
  const db = store({
    'push/u1': {
      v: 1, tz: 'UTC', quiet: false, planAt: now - 3 * 3600e3, wrote: Ts.fromMillis(now - 3 * 3600e3), next: Ts.fromMillis(now - 1000),
      subs: { phone: device('https://push.example/phone'), laptop: device('https://push.example/laptop') },
      plan: [
        { k: 'hungry', key: 'hungry:0:1', at: now - 60e3, t: 0, name: 'Glass Bowl' },
        { k: 'lily', key: 'lily:x', at: now + 5 * 3600e3, t: 1, pair: 'Koi', out: 'twins' },
      ],
    },
    // someone with nothing due yet is not looked at
    'push/u2': { v: 1, subs: { a: device('https://push.example/a') }, next: Ts.fromMillis(now + 3600e3), plan: [] },
  });
  const wp = pusher(['https://push.example/laptop']);
  const st = await run(env(db, wp));
  assert.equal(st.looked, 1);
  assert.equal(wp.got.length, 1);
  assert.equal(wp.got[0].endpoint, 'https://push.example/phone');
  assert.deepEqual(Object.keys(wp.got[0].payload).sort(), ['body', 'go', 'renotify', 'tag', 'title', 'ts']);
  assert.equal(wp.got[0].payload.title, 'Your fish are hungry');
  const d = db.docs.get('push/u1');
  assert.deepEqual(Object.keys(d.subs), ['phone']);
  assert.ok(d.sent['hungry:0:1']);
  assert.equal(d.next.toMillis(), now + 5 * 3600e3);
  // run again straight away: nothing more
  const wp2 = pusher();
  await run(env(db, wp2));
  assert.equal(wp2.got.length, 0);
});

test('friends\' notes: only from the angler\'s own aquarium, summed up in one', async () => {
  const now = Date.now();
  const notes = {};
  for (let i = 0; i < 5; i++) notes[`aquaria/K7QM2P/notes/gift-v${i}-abcdef`] = { v: 1, kind: 'gift', by: `v${i}`, name: `Friend ${i}`, what: 'deco', item: 'arch', at: Ts.fromMillis(now - 40 * 60e3) };
  const db = store(Object.assign({
    'aquaria/K7QM2P': { v: 1, uid: 'u1', name: 'Mira' },
    'aquaria/ZZZZZZ': { v: 1, uid: 'someone-else', name: 'Other' },
    'aquaria/ZZZZZZ/notes/friend-q': { v: 1, kind: 'friend', by: 'q', name: 'Spy', at: Ts.fromMillis(now - 40 * 60e3) },
    // a friend's nudge brought this one up (no plan due)
    'push/u1': { v: 1, tz: 'UTC', quiet: false, code: 'K7QM2P', next: Ts.fromMillis(now - 1000), poke: Ts.fromMillis(now - 1000), subs: { phone: device('https://push.example/p1') } },
    // a code that isn't theirs: nothing is read from it
    'push/u3': { v: 1, tz: 'UTC', quiet: false, code: 'ZZZZZZ', next: Ts.fromMillis(now - 1000), subs: { phone: device('https://push.example/p3') } },
  }, notes));
  const wp = pusher();
  await run(env(db, wp));
  assert.equal(wp.got.length, 1);
  assert.equal(wp.got[0].endpoint, 'https://push.example/p1');
  assert.equal(wp.got[0].payload.title, '5 gifts are waiting for you');
  assert.equal(wp.got[0].payload.badge, 5);
  assert.equal(wp.got[0].payload.go, 'gifts');
  assert.equal(db.docs.get('push/u1').nn.length, 5);
  assert.equal(db.docs.get('push/u1').next, undefined);
  assert.equal(db.docs.get('push/u3').next, undefined);
});

test('no devices left: it stops looking', async () => {
  const db = store({ 'push/u1': { v: 1, subs: {}, next: Ts.fromMillis(Date.now() - 1000) } });
  await run(env(db, pusher()));
  assert.equal(db.docs.get('push/u1').next, undefined);
});

test('a dry run sends and writes nothing', async () => {
  const now = Date.now();
  const doc = { v: 1, tz: 'UTC', quiet: false, next: Ts.fromMillis(now - 1000), subs: { phone: device('https://push.example/p') }, plan: [{ k: 'hungry', key: 'h', at: now - 1000, t: 0 }] };
  const db = store({ 'push/u1': doc });
  const wp = pusher();
  const st = await run(Object.assign(env(db, wp), { dry: true }));
  assert.equal(st.notifications, 1);
  assert.equal(wp.got.length, 0);
  assert.equal(db.docs.get('push/u1').sent, undefined);
});

test('only the browsers\' own push services are ever sent to', async () => {
  const { PUSH_HOSTS } = await import('./run.mjs');
  for (const ok of ['https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/QK', 'https://wns2-par02p.notify.windows.com/w/?token=1'])
    assert.ok(PUSH_HOSTS.test(ok), ok);
  for (const no of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://evil.example/fcm.googleapis.com/', 'https://169.254.169.254/latest'])
    assert.ok(!PUSH_HOSTS.test(no), no);
  // and with the real list, an address elsewhere is passed over
  const db = store({ 'push/u1': { v: 1, tz: 'UTC', quiet: false, next: Ts.fromMillis(Date.now() - 1000), subs: { a: device('https://push.example/a') }, plan: [{ k: 'hungry', key: 'h', at: Date.now() - 3 * 3600e3, t: 0 }], planAt: Date.now() - 3 * 3600e3 } });
  const wp = pusher();
  await run(Object.assign(env(db, wp), { hosts: PUSH_HOSTS }));
  assert.equal(wp.got.length, 0);
});

/* ---------- the Lodge Marketplace ---------- */
const DAY = 864e5;
const offer = (o = {}) => Object.assign({ v: 1, f: 'uidAlice01', fn: 'Mira', to: '', tn: '', by: '', st: 'open', n: 'abcdefgh1', ver: 0, d: 3, give: [{ k: 'p', n: 10 }], want: [{ k: 'p', n: 20 }], gv: 10, wv: 20 }, o);

test('trade news reaches the angler it is for, and no one else', async () => {
  const now = Date.now(), at = Ts.fromMillis(now - 30 * 60e3);
  const db = store({
    'push/uidAlice01': { v: 1, tz: 'UTC', quiet: false, next: Ts.fromMillis(now - 1000), subs: { phone: device('https://push.example/a') } },
    'push/uidBobby01': { v: 1, tz: 'UTC', quiet: false, next: Ts.fromMillis(now - 1000), subs: { phone: device('https://push.example/b') } },
    // for Alice: an offer from Jun (open); one of hers Ada accepted; one ran out (nothing to say)
    'trades/uidJunJun01_0': offer({ f: 'uidJunJun01', fn: 'Jun', to: 'uidAlice01', tn: 'Mira', c: at }),
    'trades/uidAlice01_0': offer({ st: 'taken', by: 'uidAdaAda01', bn: 'Ada', c: at, at }),
    'trades/uidAlice01_1': offer({ c: Ts.fromMillis(now - 5 * DAY) }),
    // on the board for everyone: news to nobody
    'trades/uidBobby01_3': offer({ f: 'uidBobby01', fn: 'Pike', c: at }),
  });
  const wp = pusher();
  await run(env(db, wp));
  const a = wp.got.find(g => g.endpoint === 'https://push.example/a');
  assert.equal(wp.got.length, 1);
  assert.equal(a.payload.title, 'News from the Marketplace');
  assert.equal(a.payload.body, 'Jun sent you a trade offer, and Ada accepted your offer.');
  assert.equal(a.payload.go, 'market');
  // and not again
  for (const k of ['push/uidAlice01', 'push/uidBobby01']) db.docs.get(k).next = Ts.fromMillis(now - 1000);
  const wp2 = pusher();
  await run(env(db, wp2));
  assert.equal(wp2.got.length, 0);
});

test('the caretaker clears what nobody will come back for, and nothing else', async () => {
  const now = Date.now(), ago = d => Ts.fromMillis(now - d * DAY);
  const docs = {
    'trades/a_0': offer({ c: ago(0.5) }),                                       // new
    'trades/a_1': offer({ c: ago(3.5) }),                                       // ran out half a day ago: not yet
    'trades/a_2': offer({ c: ago(4.5) }),                                       // ran out a day and a half ago
    'trades/a_3': offer({ c: ago(2), d: 7 }),                                    // still open
    'trades/a_4': offer({ st: 'declined', c: ago(10) }),                         // declined, not long ago
    'trades/a_5': offer({ st: 'declined', c: ago(15) }),
    'trades/a_6': offer({ st: 'done', bg: true, c: ago(5), at: ago(2) }),        // both finished
    'trades/a_7': offer({ st: 'done', bg: false, c: ago(5), at: ago(2) }),       // the taker hasn't marked it
    'trades/a_8': offer({ st: 'done', bg: false, c: ago(70), at: ago(61) }),
    'trades/a_9': offer({ st: 'taken', bg: true, c: ago(40), at: ago(30) }),     // its maker hasn't collected
    'trades/a_10': offer({ st: 'taken', bg: false, c: ago(130), at: ago(121) }),
  };
  const db = store(docs);
  const logs = [];
  const st = await tidyTrades({ db, Timestamp: Ts, log: m => logs.push(m), now });
  const left = [...db.docs.keys()].filter(k => k.startsWith('trades/')).sort();
  assert.deepEqual(left, ['trades/a_0', 'trades/a_1', 'trades/a_3', 'trades/a_4', 'trades/a_7', 'trades/a_9']);
  assert.deepEqual([st.expired, st.ended, st.done, st.abandoned], [1, 1, 2, 1]);
  // (counts only in the log)
  assert.ok(!/a_\d|uid/.test(logs.join(' ')));
  // a dry run clears nothing
  const db2 = store(docs);
  await tidyTrades({ db: db2, Timestamp: Ts, log: () => {}, now, dry: true });
  assert.equal([...db2.docs.keys()].length, Object.keys(docs).length);
  // and the rules for it hold at the edges
  assert.equal(stale(offer({ c: now - (3 * DAY + TIDY.OPEN) + 1000 }), now), '');
  assert.equal(stale(offer({ c: now - (3 * DAY + TIDY.OPEN) - 1000 }), now), 'expired');
  assert.equal(stale({ st: 'open' }, now), '');
});
