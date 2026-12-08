/* Runs the tournaments' referee (referee.mjs) once: .github/workflows/notify.yml runs it after the
   notifications, every quarter of an hour, and it looks over the cups when that is due (every hour, and
   every quarter of an hour around a cup's close: chores.mjs). It needs the same secret as the sender,
   FIREBASE_SERVICE_ACCOUNT, and the game's files beside it (it reads the calendar and the fish from
   js/). Its log is public, so it says how many, never who. DRY=1 judges without changing anything
   (and always looks). */
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { referee, loadGame } from './referee.mjs';
import { CHORES, cupClosing, due, done } from './chores.mjs';

const SA = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!SA) {
  console.log('::notice::The referee is not set up yet: add the FIREBASE_SERVICE_ACCOUNT secret (README, Notifications).');
  process.exit(0);
}
let cred;
try { cred = cert(JSON.parse(SA)); } catch (e) {
  console.log('::error::The FIREBASE_SERVICE_ACCOUNT secret isn\'t a service-account key: paste the whole JSON file Firebase gave you.');
  process.exit(1);
}
initializeApp({ credential: cred });
const db = getFirestore(), dry = !!process.env.DRY, now = Date.now(), G = loadGame();
if (!dry && !cupClosing(G, now) && !(await due(db, 'referee', CHORES.referee, now))) {
  console.log('Referee: looked over the cups within the hour; it looks again later.');
  process.exit(0);
}
referee({ db, Timestamp, G, now, dry })
  .then(() => (dry ? null : done(db, Timestamp, 'referee', now).catch(() => {})))
  .then(() => process.exit(0), e => { console.log(`::error::${e && e.code ? `Firestore: ${e.code}` : 'The referee failed'}`); process.exit(1); });
