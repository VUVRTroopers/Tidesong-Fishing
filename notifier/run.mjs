/* The sender's work, given the cloud (Firestore, as firebase-admin's) and Web Push to use: send.mjs runs
   it for real, test-run.mjs against a stand-in. See send.mjs for what it is for. */
import { decide } from './logic.mjs';

const SUBJECT = 'https://vuvrtroopers.github.io/tidesong-fishing/';
const CODE = /^[A-HJ-NP-Z2-9]{6}$/, DEV = /^[a-z0-9]{1,24}$/, UID = /^[A-Za-z0-9]{6,64}$/;
// the browsers' own push services: an address anywhere else is never sent to
export const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com)\//;

export async function run({ db, webpush, Timestamp, FieldValue, FieldPath, dry = false, log = console.log, rand = Math.random, hosts = PUSH_HOSTS }) {
  const ms = v => (v && typeof v.toMillis === 'function' ? v.toMillis() : Number.isFinite(v) ? v : 0);
  const stats = { looked: 0, sent: 0, notifications: 0, gone: 0, failed: 0, errors: 0 };

  // the key pair notifications are signed with, made the first time
  async function keys() {
    const ref = db.doc('meta/pushKey'), pubRef = db.doc('meta/push');
    let snap = await ref.get();
    if (!snap.exists) {
      const k = webpush.generateVAPIDKeys();
      await db.runTransaction(async t => {
        if ((await t.get(ref)).exists) return;
        t.set(ref, { publicKey: k.publicKey, privateKey: k.privateKey, at: Timestamp.now() });
      });
      snap = await ref.get();
      log('Made the key pair notifications are signed with.');
    }
    const { publicKey, privateKey } = snap.data();
    const pub = await pubRef.get();
    if (!pub.exists || pub.data().publicKey !== publicKey) await pubRef.set({ publicKey, at: Timestamp.now() });
    return { subject: SUBJECT, publicKey, privateKey };
  }

  // friends' notes still in their aquarium's inbox (only if that aquarium is theirs)
  async function notesFor(uid, code) {
    if (!CODE.test(code || '')) return [];
    const shelf = await db.doc(`aquaria/${code}`).get();
    if (!shelf.exists || shelf.data().uid !== uid) return [];
    const snap = await db.collection(`aquaria/${code}/notes`).get();
    return snap.docs.map(d => { const x = d.data(); return { id: d.id, kind: x.kind, name: x.name, tank: x.tank, yes: x.yes === true, at: ms(x.at) }; });
  }

  // news in the Lodge Marketplace, as notes: offers sent to them still open (a counter-offer among them),
  // and offers of theirs taken (not yet collected) or declined. Never more than that it happened, and who.
  async function tradesFor(uid) {
    if (!UID.test(uid)) return [];
    const now = Date.now(), col = db.collection('trades');
    const [to, f] = await Promise.all([col.where('to', '==', uid).get(), col.where('f', '==', uid).get()]);
    const out = [];
    for (const s of to.docs) {
      const d = s.data(), c = ms(d.c);
      if (d.st === 'open' && c && now < c + ([1, 3, 7].includes(d.d) ? d.d : 1) * 864e5) out.push({ id: `t-${s.id}-${d.n}`, kind: d.re ? 'counter' : 'offer', name: d.fn, at: c });
    }
    for (const s of f.docs) {
      const d = s.data();
      if (d.st === 'taken') out.push({ id: `s-${s.id}-${d.n}`, kind: 'sold', name: d.bn, at: ms(d.at) });
      else if (d.st === 'declined' && !d.cr) out.push({ id: `d-${s.id}-${d.n}`, kind: 'declined', name: d.tn, at: ms(s.updateTime) || ms(d.c) });
    }
    return out;
  }

  async function one(ref, vapid) {
    stats.looked++;
    const pre = (await ref.get()).data() || {};
    const [aq, tr] = await Promise.all([notesFor(ref.id, pre.code), tradesFor(ref.id).catch(() => [])]);
    const notes = aq.concat(tr);
    // decided and written down together (the game may be writing a new plan at the same moment), sent after
    const r = await db.runTransaction(async t => {
      const s = await t.get(ref);
      if (!s.exists) return null;
      const d = s.data(), now = Date.now();
      const subs = Object.entries(d.subs || {}).filter(([id, x]) => DEV.test(id) && x && typeof x.e === 'string' && hosts.test(x.e));
      if (!subs.length) { if (!dry) t.update(ref, { next: FieldValue.delete() }); return null; }
      const D = {
        plan: d.plan, kinds: d.kinds, quiet: d.quiet, tz: d.tz, live: d.live, seen: d.seen, planAt: d.planAt,
        skew: d.wrote && Number.isFinite(d.cw) ? ms(d.wrote) - d.cw : 0,
        sent: d.sent, nn: d.nn, socialAt: d.socialAt, log: d.log,
      };
      const out = decide(D, notes, now, rand());
      if (!dry) t.update(ref, Object.assign({}, out.set, { next: out.next ? Timestamp.fromMillis(out.next) : FieldValue.delete() }));
      return { out, subs };
    });
    if (!r || !r.out.sends.length) return;
    const gone = [];
    for (const s of r.out.sends) {
      stats.notifications++;
      for (const [id, x] of r.subs) {
        if (dry) { stats.sent++; continue; }
        try {
          await webpush.sendNotification({ endpoint: x.e, keys: { p256dh: x.k, auth: x.a } }, JSON.stringify(s.payload),
            { TTL: s.ttl, topic: s.topic, urgency: 'normal', vapidDetails: vapid, timeout: 15000 });
          stats.sent++;
        } catch (e) {
          // a device that has turned them off, or a browser that has dropped the subscription
          if (e && (e.statusCode === 404 || e.statusCode === 410)) { if (!gone.includes(id)) gone.push(id); stats.gone++; }
          else stats.failed++;
        }
      }
    }
    if (gone.length) await ref.update(...gone.flatMap(id => [new FieldPath('subs', id), FieldValue.delete()]));
  }

  const vapid = await keys();
  const due = await db.collection('push').where('next', '<=', Timestamp.now()).limit(500).get();
  // a few at a time
  const queue = due.docs.map(d => d.ref);
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const ref = queue.shift();
      try { await one(ref, vapid); } catch (e) { stats.errors++; log(`::warning::One angler's notifications failed: ${e && e.code ? e.code : 'error'}`); }
    }
  }));
  log(`${dry ? '(dry run) ' : ''}Looked at ${stats.looked}; sent ${stats.notifications} notifications (${stats.sent} deliveries, ${stats.gone} devices gone, ${stats.failed} failed); ${stats.errors} errors.`);
  return stats;
}
