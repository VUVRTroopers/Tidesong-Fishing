/* Runs the tournaments' referee (referee.mjs) once: .github/workflows/notify.yml runs it after the
   notifications, every quarter of an hour. It needs the same secret as the sender,
   FIREBASE_SERVICE_ACCOUNT, and the game's files beside it (it reads the calendar and the fish from
   js/). Its log is public, so it says how many, never who. DRY=1 judges without changing anything. */
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { referee } from './referee.mjs';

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
referee({ db: getFirestore(), Timestamp, dry: !!process.env.DRY })
  .then(() => process.exit(0), e => { console.log(`::error::${e && e.code ? `Firestore: ${e.code}` : 'The referee failed'}`); process.exit(1); });
