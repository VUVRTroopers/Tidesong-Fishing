/* The tournaments' referee: judge.mjs runs it after the notifications (.github/workflows/notify.yml), and
   test-referee.mjs against a stand-in for the cloud.

   Each angler writes their own cup entry (cups/{key}/e/{uid}), so the cloud's rules can check its shape
   but not that the fish was ever caught. The referee looks at every entry in last week's, this week's
   and next week's cups with the game's own calendar and fish (js/data.js, js/events-data.js and
   js/events.js, loaded as they are, so the two never disagree about a cup), and:

   - takes off the standings an entry no fish caught in that cup could make (impossible(), below): a
     kind the cup isn't for, a fish bigger than its kind ever grows, a figure that isn't the fish's, a
     shimmer form its kind doesn't have, or sent long before the cup began or after it ended. Nothing
     the game makes can fail these. The entry is kept with the judgement, cups/{key}/x/{uid}
     (st 'struck', why, the entry), and the rules then stop that angler entering that cup again;
   - marks for the owner, and leaves standing, an entry its angler's own save doesn't bear out
     (suspicious(), below): a save written well after the entry with no such fish in that cup, or no
     more catches of its kind than before the entry was made (from what the referee saw last time,
     something an angler can't rewrite afterwards). A genuine angler can now and then look like this
     (choosing the other device's save throws a catch away), so these are only ever marked: st 'flag';
   - never acts on an entry written before its own first look (meta/referee.since): those are only
     noted (st 'old', with what it would have said, `would`) and left as they are. An entry in a cup that
     hasn't begun is the exception: no fish caught yet can be in it.

   The owner decides in the Firebase console (Firestore, cups, the cup, x, the angler): `back: true` on
   a struck entry puts it back on the next run, and the referee never strikes that angler in that cup
   again; `strike: true` on any other takes the entry off. Judgements are kept private (firestore.rules
   lets no player read them). The log is public, so it holds counts only. */
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CFG = {
  SKEW: 15 * 3600e3,      // how wrong a device's clock may be (an entry is stamped by the cloud, a cup is entered by the device's clock)
  KG: 0.006, CM: 0.051,   // rounding: weights are kept to 10 g (1 g for the tiny ones), lengths to a millimetre
  VAL: 0.011,             // a figure, to its rounding
  LAG: 10 * 60e3,         // a save this long after an entry should already hold it
  CAP: 1000,              // firestore.rules caps every figure at 1000 (js/events.js sends a bigger one at the cap)
};
const DAY = 864e5;
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* The game's calendar and fish, from the game's own files. */
export function loadGame(root = path.join(HERE, '..')) {
  const quiet = { log() {}, warn() {}, error() {}, info() {} };
  const ctx = vm.createContext({ console: quiet });
  for (const f of ['js/data.js', 'js/events-data.js', 'js/events.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  return vm.runInContext('({ SPECIES, formsOf, Events, sizeFromGene, wildGenes, shimmerOf })', ctx);
}

const num = v => typeof v === 'number' && Number.isFinite(v);

/* Why no fish caught in this cup could make this entry ([] if one could). e: { id, kg, cm, val, sh, at (ms) }. */
export function impossible(G, part, e) {
  const why = [];
  if (![e.kg, e.cm, e.val, e.at].every(num) || (e.sh != null && !num(e.sh))) return ['shape'];
  const sp = G.SPECIES[e.id];
  if (!sp || (part.fish && !part.fish.includes(e.id))) why.push('kind');
  else {
    if (e.kg > sp.kg[1] + Math.max(CFG.KG, sp.kg[1] * 1e-6) || e.cm > sp.cm[1] + CFG.CM) why.push('size');
    const capped = e.kg >= CFG.CAP || e.cm >= CFG.CAP;
    const want = part.by === 'kg' ? e.kg : part.by === 'cm' ? e.cm : capped ? null : G.Events.scoreOf(part, { id: e.id, kg: e.kg, cm: e.cm });
    if ((want != null && Math.abs(Math.min(CFG.CAP, want) - e.val) > CFG.VAL) || (part.by !== 'kg' && part.by !== 'cm' && e.val > 100 + CFG.VAL)) why.push('figure');
    if ((e.sh || 0) > G.formsOf(e.id)) why.push('shimmer');
  }
  if (e.at < part.from - CFG.SKEW || e.at > part.to + CFG.SKEW) why.push('time');
  return why;
}

/* Whether the angler's own save bears the entry out: { why } ([] if it does), or { pend: true } while it
   can't yet say (the save may simply not have caught up). save: the save (parsed) or null; saveAt: when
   it was written (ms); base: what the referee saw of an earlier save ({ id, n, sat }: a kind, how many
   of it that save had caught, and when it was written). */
export function suspicious(key, e, save, saveAt, base, now) {
  // (a signed-in angler's save is in the cloud from the moment they sign in; one written since the entry
  // holds it, as the game saves a catch before it sends it; until there is one, there is nothing to say)
  if (!save) return now > e.at + 2 * 3600e3 ? { why: ['nosave'] } : { pend: true };
  if (!(saveAt > e.at + CFG.LAG)) return { pend: true };
  const why = [];
  const rec = save.events && save.events.cups && save.events.cups[key];
  if (!rec || rec.id !== e.id || !num(rec.val) || Math.min(CFG.CAP, rec.val) + CFG.VAL < e.val) why.push('save');
  // no more of its kind caught than before the entry was made
  if (base && base.id === e.id && num(base.n) && num(base.sat) && base.sat > 0 && base.sat < e.at && caughtOf(save, e.id) <= base.n) why.push('count');
  return { why };
}
const caughtOf = (save, id) => (save && save.caught && save.caught[id] && num(save.caught[id].n) ? save.caught[id].n : 0);

/* One run over the cups. db: firebase-admin's Firestore (or a stand-in). */
export async function referee({ db, Timestamp, G = loadGame(), now = Date.now(), dry = false, log = console.log }) {
  const ms = v => (v && typeof v.toMillis === 'function' ? v.toMillis() : num(v) ? v : 0);
  const stats = { cups: 0, entries: 0, judged: 0, struck: 0, flagged: 0, back: 0, old: 0, oldWould: 0, errors: 0 };

  // the referee's first look: everything entered before it is left as it is
  const metaRef = db.doc('meta/referee');
  const metaSnap = await metaRef.get();
  let since = metaSnap.exists ? ms(metaSnap.data().since) : 0;
  if (!since) {
    since = now;
    if (!dry) await metaRef.set({ since: Timestamp.fromMillis(now) });
    log('The referee\'s first look: entries made before now are left as they are.');
  }

  // the cups of last week, this week and next
  const parts = [], keys = new Set();
  for (const d of [-7, 0, 7]) for (const p of G.Events.at(now + d * DAY).parts) if (p.k === 'cup' && !keys.has(p.key)) { keys.add(p.key); parts.push(p); }

  const saves = new Map();
  async function saveOf(uid) {
    if (!saves.has(uid)) {
      saves.set(uid, (async () => {
        const s = await db.doc(`saves/${uid}`).get();
        if (!s.exists) return { save: null, at: 0 };
        const d = s.data();
        let save = null;
        try { save = typeof d.save === 'string' ? JSON.parse(d.save) : null; } catch (e) { save = null; }
        return { save, at: ms(d.at) };
      })());
    }
    return saves.get(uid);
  }

  for (const part of parts) {
    stats.cups++;
    const eCol = `cups/${part.key}/e`, xCol = `cups/${part.key}/x`;
    const [es, xs] = await Promise.all([db.collection(eCol).get(), db.collection(xCol).get()]);
    const xOf = new Map(xs.docs.map(d => [d.id, d.data()]));
    const begun = now >= part.from;

    const handled = new Set();
    for (const doc of es.docs) {
      stats.entries++;
      const uid = doc.id, raw = doc.data(), x = xOf.get(uid) || null;
      const e = { id: raw.id, kg: raw.kg, cm: raw.cm, val: raw.val, sh: raw.sh, at: ms(raw.at) };
      handled.add(uid);
      try {
        const owner = !!x && x.strike === true && x.st !== 'struck' && x.back !== true;
        // already judged as it stands (an entry is rewritten, with a new time, whenever it improves)
        if (x && ms(x.at) === e.at && x.st !== 'struck' && !x.pend && !owner) continue;
        const { save, at: saveAt } = await saveOf(uid);
        // what was seen of the save before this entry: kept until a save from before the entry replaces it
        const prev = x && num(x.n) ? { id: x.id, n: x.n, sat: ms(x.sat) } : null;
        const base = saveAt && saveAt < e.at ? { id: e.id, n: caughtOf(save, e.id), sat: saveAt } : prev && prev.sat < e.at ? prev : { id: e.id, n: caughtOf(save, e.id), sat: saveAt };
        const mark = (o) => Object.assign(o, keep(x), { at: Timestamp.fromMillis(e.at), id: base.id, n: base.n, sat: Timestamp.fromMillis(base.sat || 0), t: Timestamp.fromMillis(now) });
        const xRef = db.doc(`${xCol}/${uid}`), eRef = db.doc(`${eCol}/${uid}`);

        if (!owner && begun && e.at < since) {
          // made before the referee: noted, never acted on
          const would = impossible(G, part, e);
          stats.old++; if (would.length) stats.oldWould++;
          if (!dry) await xRef.set(mark({ st: 'old', would }));
          continue;
        }
        stats.judged++;
        const why = owner ? ['owner'] : x && x.back === true ? [] : impossible(G, part, e);
        if (why.length) {
          if (dry) { stats.struck++; continue; }
          // taken off as it was read: if the angler has written a new one since, it is judged next time
          const done = await db.runTransaction(async t => {
            const cur = await t.get(eRef);
            if (!cur.exists || ms(cur.data().at) !== e.at) return false;
            t.delete(eRef);
            t.set(xRef, mark({ st: 'struck', why, entry: cur.data() }));
            return true;
          });
          if (done) stats.struck++;
          continue;
        }
        const S = suspicious(part.key, e, save, saveAt, prev, now);
        if (S.why && S.why.length) stats.flagged++;
        if (!dry) await xRef.set(mark(S.pend ? { st: 'ok', why: [], pend: true } : { st: S.why.length ? 'flag' : 'ok', why: S.why }));
      } catch (err) {
        stats.errors++;
        log(`::warning::One entry couldn't be judged: ${err && err.code ? err.code : 'error'}`);
      }
    }

    // struck entries the owner has let back
    for (const [uid, x] of xOf) {
      if (x.st !== 'struck' || x.back !== true || handled.has(uid)) continue;
      if (dry) { stats.back++; continue; }
      try {
        const eRef = db.doc(`${eCol}/${uid}`), xRef = db.doc(`${xCol}/${uid}`);
        await db.runTransaction(async t => {
          const cur = await t.get(eRef);
          if (!cur.exists && x.entry) t.set(eRef, x.entry);
          const at = cur.exists ? cur.data().at : x.entry ? x.entry.at : x.at;
          t.set(xRef, Object.assign({}, x, { st: 'ok', why: [], at, t: Timestamp.fromMillis(now) }));
        });
        stats.back++;
      } catch (err) { stats.errors++; log(`::warning::A struck entry couldn't be put back: ${err && err.code ? err.code : 'error'}`); }
    }
  }
  log(`${dry ? '(dry run) ' : ''}Referee: ${stats.cups} cups, ${stats.entries} entries; judged ${stats.judged}: ${stats.struck} taken off, ${stats.flagged} marked for a look; `
    + `${stats.back} put back; ${stats.old} made before the referee and left as they are${stats.oldWould ? ` (${stats.oldWould} of them look impossible)` : ''}; ${stats.errors} errors.`);
  return stats;
}
// the owner's word, kept from one judgement to the next
const keep = x => (x ? Object.assign({}, x.back === true ? { back: true } : {}, x.strike === true ? { strike: true } : {}) : {});
