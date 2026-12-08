/* The Lodge Marketplace's caretaker: send.mjs runs it after the notifications, and test-run.mjs against a
   stand-in. Offers (trades/{uid}_{slot}, js/trade.js) are cleared away by the two anglers they are
   between as they finish with them; this clears what is left behind, so the cloud doesn't fill up with
   offers nobody will come back for:

   - an open offer a day after it ran out (nobody can take it once it has: firestore.rules). Its maker's
     game gives back what it set aside as soon as it finds the offer gone, as it would have anyway;
   - a declined or closed offer two weeks after it was made (its maker's game does the same);
   - a finished one both anglers have collected from (done, and the taker has theirs: bg), a day after;
   - a finished one the taker never came back to mark (done, no bg), two months after the trade;
   - one taken and never collected by its maker (taken), four months after the trade. Either angler
     coming back after that would find it gone; by then they have long since stopped playing.

   Each is looked at again as it is cleared (a transaction), so one changed in the meantime is left be.
   The log is public, so it holds counts only. */
const DAY = 864e5;
export const TIDY = { OPEN: DAY, ENDED: 14 * DAY, BOTH: DAY, DONE: 60 * DAY, TAKEN: 120 * DAY, BATCH: 400 };

const ms = v => (v && typeof v.toMillis === 'function' ? v.toMillis() : Number.isFinite(v) ? v : 0);
// why an offer can be cleared away now ('' if it can't)
export function stale(d, now) {
  if (!d || typeof d !== 'object') return '';
  const c = ms(d.c), at = ms(d.at) || c, days = [1, 3, 7].includes(d.d) ? d.d : 7;
  if (!c) return '';
  switch (d.st) {
    case 'open': return now > c + days * DAY + TIDY.OPEN ? 'expired' : '';
    case 'declined': case 'closed': return now > c + TIDY.ENDED ? 'ended' : '';
    case 'done': return now > at + (d.bg === true ? TIDY.BOTH : TIDY.DONE) ? 'done' : '';
    case 'taken': return now > at + TIDY.TAKEN ? 'abandoned' : '';
  }
  return '';
}

export async function tidyTrades({ db, Timestamp, dry = false, log = console.log, now = Date.now() }) {
  const stats = { looked: 0, expired: 0, ended: 0, done: 0, abandoned: 0, errors: 0 };
  // (everything made more than a day ago: the newest can't be stale)
  const snap = await db.collection('trades').where('c', '<', Timestamp.fromMillis(now - DAY)).limit(TIDY.BATCH).get();
  for (const s of snap.docs) {
    stats.looked++;
    if (!stale(s.data(), now)) continue;
    try {
      const why = await db.runTransaction(async t => {
        const cur = await t.get(s.ref);
        const w = cur.exists ? stale(cur.data(), now) : '';
        if (w && !dry) t.delete(s.ref);
        return w;
      });
      if (why) stats[why]++;
    } catch (e) { stats.errors++; }
  }
  const n = stats.expired + stats.ended + stats.done + stats.abandoned;
  log(`${dry ? '(dry run) ' : ''}Marketplace: looked at ${stats.looked} older offers; cleared ${n} (${stats.expired} ran out, ${stats.ended} declined, ${stats.done} finished, ${stats.abandoned} left uncollected); ${stats.errors} errors.`);
  return stats;
}
