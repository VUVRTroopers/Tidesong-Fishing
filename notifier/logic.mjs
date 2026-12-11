/* Tidesong's notifications: what to send an angler, and when. Pure functions, no network (send.mjs does
   that), so every rule here is tested in test.mjs.

   Each angler who turns notifications on has one document, push/{uid} (see firestore.rules and
   js/notify.js), with:
   - plan: what the game worked out will happen in their aquarium while they are away, each with its
     time: a tank's fish growing hungry, a tank's sand filling with Moonpearls, a Moonlily closing.
     The game rewrites it whenever that changes (a meal, pearls gathered, a lily planted), so it is
     always the latest word; this only decides when and how to tell them.
   - their friends' notes (fed your fish, sent you a gift, added you as a friend), read from their
     aquarium's inbox, aquaria/{code}/notes, which the game clears once they have seen them.
   The rules, so the notifications stay few and welcome:
   - Care news (hungry fish, pearls ready, a Moonlily) due within MERGE of each other goes as one
     notification; news more than STALE late is dropped rather than sent out of date.
   - Friends' notes go as one notification that sums up all of them, at most every SOCIAL_GAP, a little
     after the first (HOLD), so a dozen gifts make one "12 gifts are waiting", not twelve buzzes. A later
     one replaces the earlier in the notification tray (same tag), so it always says it all.
   - Nothing at night (QUIET hours, in the angler's own time zone): it waits for the morning.
   - No more than DAY_MAX in a day.
   - Nothing while they are playing (live within LIVE): the game shows it all itself. And news of their
    tanks (hungry fish, a full sand) waits until they have been away a while (AWAY): what was so as they
    left, they saw in the game; it is a reminder only if it is still so.
   - Never a lily that faded: only new life, or (for a lily whose outcome isn't known) a gentle word. */

export const CFG = {
  LIVE: 8 * 60e3,
  AWAY: 2 * 3600e3,
  MERGE: 90 * 60e3,
  STALE: 24 * 3600e3,
  SOCIAL_GAP: 3 * 3600e3,
  HOLD: 5 * 60e3,
  NOTE_AGE: 3 * 24 * 3600e3,
  DAY_MAX: 4,
  QUIET: [22, 8],
  KEEP_SENT: 8 * 24 * 3600e3,
  NN_MAX: 200,
  TTL_CARE: 12 * 3600,
  TTL_SOCIAL: 24 * 3600,
};

const KINDS = ['hungry', 'pearls', 'lily', 'social'];
const TANK_NAMES = ['Glass Bowl', 'Reed Tank', 'Lily Garden', 'Coral Reef', 'Shipwreck Cove', 'Moon Palace'];

/* ---------- words ---------- */
const fmt = n => Math.round(n).toLocaleString('en-US');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// "A", "A and B", "A, B and C"
function list(xs) {
  if (xs.length <= 1) return xs[0] || '';
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}
// names of people: "Mira", "Mira and Jun", "Mira, Jun and Sam", "Mira, Jun and 3 others"
function people(names) {
  if (names.length <= 3) return list(names);
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} others`;
}
// a sentence of clauses: "A." "A, and B." "A, B and C."
function sentence(clauses) {
  if (clauses.length === 2) return `${cap(clauses[0])}, and ${clauses[1]}.`;
  return `${cap(list(clauses))}.`;
}
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 40);
const tankName = it => clean(it.name) || TANK_NAMES[it.t] || 'aquarium';

/* ---------- care news: hungry fish, pearls ready, Moonlilies ---------- */
// the item a notification is about first, and so its title and where a tap takes you
const PRIORITY = it => (it.k === 'lily' && it.out !== 'unknown' ? 0 : it.k === 'hungry' ? 1 : it.k === 'pearls' ? 2 : 3);
function careText(items) {
  const hungry = items.filter(i => i.k === 'hungry'), pearls = items.find(i => i.k === 'pearls');
  const born = items.filter(i => i.k === 'lily' && i.out !== 'unknown'), closed = items.filter(i => i.k === 'lily' && i.out === 'unknown');
  const top = items.slice().sort((a, b) => PRIORITY(a) - PRIORITY(b) || a.at - b.at)[0];
  const tanks = hungry.map(tankName);
  const fishIn = tanks.length <= 2 ? `your fish in the ${list(tanks)}` : `your fish in ${tanks.length} of your tanks`;
  const pair = it => `${clean(it.pair) || 'fish'} pair's`;
  const clauses = [];
  if (born.length === 1) clauses.push(`your ${pair(born[0])} Moonlily brought ${born[0].out === 'twins' ? 'twins' : 'a young one'}`);
  else if (born.length > 1) clauses.push(`${born.length} Moonlilies brought new life`);
  if (closed.length === 1) clauses.push(`your ${pair(closed[0])} Moonlily has closed`);
  else if (closed.length > 1) clauses.push(`${closed.length} Moonlilies have closed`);
  if (hungry.length) clauses.push(`${fishIn} are hungry`);
  if (pearls) clauses.push(`about ${fmt(pearls.v || 0)} Moonpearls are ready to gather`);

  let title, body;
  if (top.k === 'lily' && top.out !== 'unknown') {
    title = 'New life in your aquarium';
    body = born.length === 1 ? `Your ${pair(born[0])} Moonlily has closed, and ${born[0].out === 'twins' ? 'twins are' : 'a young one is'} waiting to meet you.`
      : `${born.length} Moonlilies have closed, and young ones are waiting to meet you.`;
  } else if (top.k === 'hungry') {
    title = 'Your fish are hungry';
    body = `${cap(tanks.length <= 2 ? `the fish in your ${list(tanks)}` : `the fish in ${tanks.length} of your tanks`)} could use a meal.`;
  } else if (top.k === 'pearls') {
    title = 'Your Moonpearls are ready';
    body = `About ${fmt(pearls.v || 0)} Moonpearls are waiting to be gathered. ${pearls.n > 1 ? `The sand in your ${tankName(pearls)} is full, so its fish have paused.` : 'The sand is full, so your fish have paused until you gather them.'}`;
  } else {
    title = closed.length > 1 ? 'Your Moonlilies have closed' : 'Your Moonlily has closed';
    body = closed.length > 1 ? 'Come and see what the night left behind.' : `Come and see what the night left beside your ${clean(closed[0].pair) || 'fish'} pair.`;
  }
  // more than one kind of news: one sentence that says it all, under the first one's title
  if (clauses.length > 1) body = sentence(clauses);
  return { title, body, go: `tank:${Number.isInteger(top.t) ? top.t : 0}` };
}

/* ---------- friends: fed your fish, sent you a gift, added you; the Marketplace: an offer for you, a
   counter-offer, one of yours accepted or declined ---------- */
const TRADE_KINDS = ['offer', 'counter', 'sold', 'declined'];
function tradeText(notes, by) {
  const n = k => notes.filter(x => x.kind === k).length;
  const offers = by('offer'), counters = by('counter'), buyers = by('sold'), no = by('declined');
  const c = [];
  if (offers.length) c.push([people(offers), n('offer') === 1 ? 'sent you a trade offer' : `sent you ${n('offer')} trade offers`]);
  if (counters.length) c.push([people(counters), n('counter') === 1 ? 'answered your offer with a counter-offer' : `sent you ${n('counter')} counter-offers`]);
  if (buyers.length) c.push([people(buyers), n('sold') === 1 ? 'accepted your offer' : `accepted ${n('sold')} of your offers`]);
  if (no.length) c.push([people(no), n('declined') === 1 ? 'declined your offer' : `declined ${n('declined')} of your offers`]);
  return c;
}
// a friend note is a friend request, or (with yes) the answer to one of yours
const friendly = notes => notes.map(n => (n.kind === 'friend' && n.yes === true ? Object.assign({}, n, { kind: 'friendok' }) : n));
function socialText(all) {
  if (all.some(x => TRADE_KINDS.includes(x.kind))) return marketText(all);
  const notes = friendly(all);
  const by = kind => {
    const seen = new Set(), names = [];
    for (const n of notes) if (n.kind === kind) { const nm = clean(n.name) || 'A friend'; if (!seen.has(nm)) { seen.add(nm); names.push(nm); } }
    return names;
  };
  const fed = by('fed'), givers = by('gift'), friends = by('friend'), okd = by('friendok');
  const gifts = notes.filter(n => n.kind === 'gift').length;
  const fedTanks = [...new Set(notes.filter(n => n.kind === 'fed').map(n => TANK_NAMES[n.tank] || 'aquarium'))];
  const kinds = [fed.length > 0, gifts > 0, friends.length > 0, okd.length > 0].filter(Boolean).length;
  let title, body;
  if (kinds > 1) {
    const all = new Set([...fed, ...givers, ...friends, ...okd]);
    title = all.size === 1 ? `${[...all][0]} stopped by` : 'Your friends stopped by';
    const c = [];
    if (fed.length) c.push([people(fed), 'fed your fish']);
    if (gifts) c.push([people(givers), `sent you ${gifts === 1 ? 'a gift' : `${gifts} gifts`}`]);
    if (okd.length) c.push([people(okd), 'accepted your friend request']);
    if (friends.length) c.push([people(friends), friends.length === 1 ? 'sent you a friend request' : 'sent you friend requests']);
    // (one person throughout: "Mira fed your fish and sent you a gift")
    body = all.size === 1 ? `${[...all][0]} ${list(c.map(x => x[1]))}.` : sentence(c.map(x => `${x[0]} ${x[1]}`));
  } else if (gifts) {
    title = gifts === 1 ? `${givers[0]} sent you a gift` : `${gifts} gifts are waiting for you`;
    body = gifts === 1 ? 'It’s waiting in your aquarium’s gift box.' : `From ${people(givers)}. Open your aquarium’s gift box to see them.`;
  } else if (fed.length) {
    title = fed.length === 1 ? `${fed[0]} fed your fish` : `${fed.length} friends fed your fish`;
    body = fed.length === 1 ? `Your fish in the ${list(fedTanks)} have had a meal.` : `${people(fed)} stopped by and fed your fish in the ${list(fedTanks)}.`;
  } else if (okd.length) {
    title = okd.length === 1 ? `${okd[0]} accepted your friend request` : `${okd.length} anglers accepted your friend requests`;
    body = okd.length === 1 ? 'You’re friends now: you’ll see when they’re fishing.' : `${people(okd)}. You’ll see when they’re fishing.`;
  } else {
    title = friends.length === 1 ? `${friends[0]} wants to be friends` : `${friends.length} anglers want to be friends`;
    body = friends.length === 1 ? 'Answer their friend request in the Anglers’ Lodge.' : `${people(friends)}. Answer their requests in the Anglers’ Lodge.`;
  }
  return { title, body, go: gifts && kinds === 1 ? 'gifts' : 'lodge' };
}
// news from the Marketplace (with anything friends did besides, in the same sentence)
function marketText(all) {
  const notes = friendly(all);
  const by = kind => {
    const seen = new Set(), names = [];
    for (const x of notes) if (x.kind === kind) { const nm = clean(x.name) || 'An angler'; if (!seen.has(nm)) { seen.add(nm); names.push(nm); } }
    return names;
  };
  const trade = tradeText(notes, by), others = notes.filter(x => !TRADE_KINDS.includes(x.kind));
  const one = trade.length === 1 && !others.length, n = k => notes.filter(x => x.kind === k).length;
  if (one) {
    const k = TRADE_KINDS.find(x => n(x)), who = by(k), single = who.length === 1 && n(k) === 1;
    const T = {
      offer: single ? [`${who[0]} sent you a trade offer`, 'See what they’re offering in the Lodge Marketplace.'] : [`${n(k)} trade offers are waiting for you`, `From ${people(who)}. See them in the Lodge Marketplace.`],
      counter: single ? [`${who[0]} sent you a counter-offer`, 'They’ve answered your offer with one of their own.'] : [`${n(k)} counter-offers are waiting for you`, `From ${people(who)}, in the Lodge Marketplace.`],
      sold: single ? [`${who[0]} accepted your offer`, 'Your trade is done. Come and collect what they paid.'] : [`${n(k)} of your offers were accepted`, `By ${people(who)}. Come and collect what they paid.`],
      declined: single ? [`${who[0]} declined your offer`, 'Everything in it comes back to you.'] : [`${n(k)} of your offers were declined`, `By ${people(who)}. Everything in them comes back to you.`],
    }[k];
    return { title: T[0], body: T[1], go: 'market' };
  }
  // (more than one kind of news: one sentence that says it all)
  const fed = by('fed'), givers = by('gift'), friends = by('friend'), okd = by('friendok'), gifts = n('gift');
  const c = [];
  if (fed.length) c.push([people(fed), 'fed your fish']);
  if (gifts) c.push([people(givers), `sent you ${gifts === 1 ? 'a gift' : `${gifts} gifts`}`]);
  if (okd.length) c.push([people(okd), 'accepted your friend request']);
  if (friends.length) c.push([people(friends), friends.length === 1 ? 'sent you a friend request' : 'sent you friend requests']);
  c.push(...trade);
  return { title: others.length ? 'News from the Lodge' : 'News from the Marketplace', body: sentence(c.map(x => `${x[0]} ${x[1]}`)), go: others.length ? 'lodge' : 'market' };
}

/* ---------- time ---------- */
function localHour(ms, tz) {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(ms));
    const h = +p.find(x => x.type === 'hour').value, m = +p.find(x => x.type === 'minute').value;
    return h + m / 60;
  } catch (e) { return localHour(ms, 'UTC'); }
}
export function isQuiet(ms, tz, [from, to] = CFG.QUIET) {
  const h = localHour(ms, tz);
  return from > to ? h >= from || h < to : h >= from && h < to;
}
// the first moment after ms that isn't quiet (to the nearest five minutes)
export function morning(ms, tz) {
  let t = ms;
  for (let i = 0; i < 12 * 24 + 1 && isQuiet(t, tz); i++) t += 5 * 60e3;
  return t;
}

/* ---------- the decision ----------
   doc: the push/{uid} document (times as milliseconds); notes: their aquarium's notes still in the cloud
   ({ id, kind, name, tank, at }); now: the time; jitter: 0..1 (spreads morning sends).
   Returns { sends: [{ payload, ttl, topic }], set: { field: value }, next: ms | null }. */
export function decide(doc, notes, now, jitter = 0.5) {
  const out = { sends: [], set: {}, next: null };
  const kinds = Object.assign(Object.fromEntries(KINDS.map(k => [k, true])), doc.kinds || {});
  const sent = Object.assign({}, doc.sent || {});
  for (const k in sent) if (now - sent[k] > CFG.KEEP_SENT) delete sent[k];
  // (the game's clock may run fast or slow: its times are put right by how far off it was when it wrote)
  const skew = Number.isFinite(doc.skew) ? doc.skew : 0;
  // (when they were last in the game: news of their tanks waits until they have been away a while)
  const seen = Math.max(Number(doc.seen) || 0, Number(doc.planAt) || 0) + skew;
  const plan = (Array.isArray(doc.plan) ? doc.plan : []).filter(i => i && KINDS.includes(i.k) && typeof i.key === 'string' && Number.isFinite(i.at))
    .map(i => Object.assign({}, i, { at: i.k === 'lily' ? i.at + skew : Math.max(i.at + skew, seen + CFG.AWAY) }));
  const waiting = [];
  const later = t => { waiting.push(t); };

  // playing right now: the game says it all; look again once they've gone
  if (Number.isFinite(doc.live) && doc.live > 0 && now - (doc.live + skew) < CFG.LIVE) {
    out.next = doc.live + skew + CFG.LIVE;
    return out;
  }

  // care news: due, wanted and not yet sent (and not too late to be true)
  let due = [];
  for (const it of plan) {
    if (sent[it.key]) continue;
    if (!kinds[it.k]) continue;
    if (it.at > now) continue;
    if (now - it.at > CFG.STALE) { sent[it.key] = now; continue; }
    due.push(it);
  }
  // a tank a friend has fed since the plan was written isn't hungry after all
  const planAt = (doc.planAt || 0) + skew;
  const fedBy = new Set(notes.filter(n => n.kind === 'fed' && n.at > planAt).map(n => n.tank));
  due = due.filter(it => { if (it.k === 'hungry' && fedBy.has(it.t)) { sent[it.key] = now; return false; } return true; });

  // friends' notes: any not yet told of starts one, which then tells of all of them. (A note is known by
  // its name and its time: a friend's note for a tank keeps its name, and each meal renews it.)
  const fresh = notes.filter(n => now - n.at < CFG.NOTE_AGE && ['fed', 'gift', 'friend', ...TRADE_KINDS].includes(n.kind));
  const told = new Set(doc.nn || []), nk = n => `${n.id}@${n.at}`;
  const untold = kinds.social ? fresh.filter(n => !told.has(nk(n))) : [];
  let social = false;
  if (untold.length) {
    const newest = Math.max(...untold.map(n => n.at)), gapEnd = (doc.socialAt || 0) + CFG.SOCIAL_GAP;
    if (now - newest < CFG.HOLD) later(newest + CFG.HOLD);
    else if (now < gapEnd) later(gapEnd);
    else social = true;
  }

  if (due.length || social) {
    const log = (doc.log || []).filter(t => now - t < 24 * 3600e3).sort((a, b) => a - b);
    if (doc.quiet !== false && isQuiet(now, doc.tz)) later(morning(now, doc.tz) + jitter * 20 * 60e3);
    else if (log.length >= CFG.DAY_MAX) later(log[0] + 24 * 3600e3 + 60e3);
    else {
      if (due.length) {
        // and what is due soon after goes along with it
        for (const it of plan) if (!sent[it.key] && kinds[it.k] && it.at > now && it.at - now <= CFG.MERGE && !due.includes(it) && !(it.k === 'hungry' && fedBy.has(it.t))) due.push(it);
        const T = careText(due);
        out.sends.push({ payload: { title: T.title, body: T.body, tag: 'care', go: T.go, ts: now, renotify: true }, ttl: CFG.TTL_CARE, topic: 'care' });
        for (const it of due) sent[it.key] = now;
        log.push(now);
      }
      if (social && log.length < CFG.DAY_MAX) {
        const T = socialText(fresh);
        out.sends.push({ payload: { title: T.title, body: T.body, tag: 'social', go: T.go, ts: now, renotify: true, badge: fresh.length }, ttl: CFG.TTL_SOCIAL, topic: 'social' });
        out.set.socialAt = now;
        out.set.nn = [...told, ...untold.map(nk)].slice(-CFG.NN_MAX);
        log.push(now);
      } else if (social) later(log[0] + 24 * 3600e3 + 60e3);
      out.set.log = log;
    }
  }
  // what is still to come, from the plan as it now stands
  for (const it of plan) if (!sent[it.key] && kinds[it.k] && it.at > now) later(it.at);
  out.set.sent = sent;
  out.next = waiting.length ? Math.max(now + 60e3, Math.min(...waiting)) : null;
  return out;
}

export const _text = { careText, socialText, marketText, people, sentence };
