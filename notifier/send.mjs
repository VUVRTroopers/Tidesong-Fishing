/* Sends Tidesong's notifications: run every quarter of an hour by .github/workflows/notify.yml.
   It looks at every angler whose push/{uid} document has something due (its `next` time has come: news
   in their plan, or a friend has just left a note and nudged it), decides what to send (logic.mjs), sends
   it to each of their devices by Web Push, and writes down what it sent and when to look again (run.mjs).

   It needs one secret, FIREBASE_SERVICE_ACCOUNT: the Firebase project's service-account key (JSON),
   which lets it read and write the cloud. Without it, it says so and does nothing. The first time it
   runs it makes the key pair notifications are signed with (VAPID): the private half stays in
   meta/pushKey, which nobody else can read (firestore.rules); the public half goes to meta/push, where
   the game reads it to subscribe a device. Until then the game doesn't offer notifications at all.

   Afterwards the Lodge Marketplace's caretaker (tidy.mjs) clears away offers nobody will come back for.

   The repository is public, and so are this job's logs: they hold counts only, never a name, an
   account or an address. DRY=1 decides without sending or writing anything. */
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldValue, FieldPath } from 'firebase-admin/firestore';
import webpush from 'web-push';
import { run } from './run.mjs';
import { tidyTrades } from './tidy.mjs';

const SA = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!SA) {
  console.log('::notice::Notifications are not set up yet: add the FIREBASE_SERVICE_ACCOUNT secret (README, Notifications).');
  process.exit(0);
}
let cred;
try { cred = cert(JSON.parse(SA)); } catch (e) {
  console.log('::error::The FIREBASE_SERVICE_ACCOUNT secret isn\'t a service-account key: paste the whole JSON file Firebase gave you.');
  process.exit(1);
}
initializeApp({ credential: cred });
const db = getFirestore(), dry = !!process.env.DRY;
// (then the Marketplace's caretaker, tidy.mjs, whether or not sending went well)
const fail = what => e => { console.log(`::error::${e && e.code ? `Firestore: ${e.code}` : `The ${what} failed`}`); return false; };
const sent = await run({ db, webpush, Timestamp, FieldValue, FieldPath, dry }).then(() => true, fail('sender'));
const tidied = await tidyTrades({ db, Timestamp, dry }).then(() => true, fail('Marketplace caretaker'));
process.exit(sent && tidied ? 0 : 1);
