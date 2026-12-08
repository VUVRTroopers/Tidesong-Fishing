/* Housekeeping that needn't run every quarter of an hour.

   The sender (run.mjs) reads only the anglers who have something due, so it costs the same however often
   it runs. These two read much more each time: the Marketplace's caretaker (tidy.mjs) every offer older
   than a day, and the tournaments' referee (referee.mjs) every entry in three weeks' cups. Run every
   quarter of an hour, their reads would grow with the number of players until they passed Firebase's
   free allowance, so they run less often:

   - the caretaker every six hours (it clears offers days and weeks old);
   - the referee every hour, and every quarter of an hour from two hours before a cup closes until an
     hour after (the game reads the final standings five minutes after the close, so that is when a
     look matters most).

   When each last ran is kept in meta/chores, which only these jobs read (firestore.rules). */
const HOUR = 3600e3, DAY = 864e5;
export const CHORES = {
  tidy: 6 * HOUR,
  referee: HOUR,
  close: [2 * HOUR, HOUR],
  // (a run every quarter of an hour can land a few minutes early: due a little ahead of time)
  slack: 5 * 60e3,
};
const ms = v => (v && typeof v.toMillis === 'function' ? v.toMillis() : typeof v === 'number' ? v : 0);

// a cup closing within two hours, or closed within the hour (this week's and last week's)
export function cupClosing(G, now, [before, after] = CHORES.close) {
  for (const d of [-7, 0]) {
    for (const p of G.Events.at(now + d * DAY).parts) if (p.k === 'cup' && now >= p.to - before && now <= p.to + after) return true;
  }
  return false;
}

// whether a chore is due: it last ran at least `every` ago (or never, or its time can't be read)
export async function due(db, name, every, now = Date.now()) {
  try {
    const snap = await db.doc('meta/chores').get();
    const last = snap.exists ? ms((snap.data() || {})[name]) : 0;
    return now - last >= every - CHORES.slack;
  } catch (e) {
    return true;
  }
}

// a chore ran: noted
export async function done(db, Timestamp, name, now = Date.now()) {
  await db.doc('meta/chores').set({ [name]: Timestamp.fromMillis(now) }, { merge: true });
}
