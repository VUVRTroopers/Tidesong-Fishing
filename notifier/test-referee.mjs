// node --test test-referee.mjs — the tournaments' referee, against a stand-in for Firestore
import test from 'node:test';
import assert from 'node:assert/strict';
import { referee, impossible, suspicious, loadGame, CFG } from './referee.mjs';

const G = loadGame();
const DAY = 864e5, H = 3600e3, MIN = 60e3;

/* ---------- a stand-in for firebase-admin's Firestore: just what referee.mjs uses ---------- */
class Ts { constructor(m) { this.m = m; } toMillis() { return this.m; } static fromMillis(m) { return new Ts(m); } }
const clone = v => (v instanceof Ts ? v : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
function store(init = {}) {
  const docs = new Map(Object.entries(init).map(([k, v]) => [k, clone(v)]));
  const snap = (path, d) => ({ id: path.split('/').pop(), exists: d !== undefined, data: () => (d === undefined ? undefined : clone(d)) });
  const ref = path => ({ id: path.split('/').pop(), path, get: async () => snap(path, docs.get(path)), set: async d => { docs.set(path, clone(d)); } });
  return {
    docs,
    doc: ref,
    collection: path => ({ get: async () => ({ docs: [...docs.keys()].filter(k => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1).map(k => snap(k, docs.get(k))) }) }),
    runTransaction: async fn => {
      const w = [];
      const out = await fn({ get: r => r.get(), set: (r, d) => w.push(() => docs.set(r.path, clone(d))), delete: r => w.push(() => docs.delete(r.path)) });
      w.forEach(f => f());
      return out;
    },
    // (between the referee's read and its transaction, as an angler might)
    before: null,
  };
}
// the cups this week (the referee's calendar is the game's own)
const NOW = Date.UTC(2026, 11, 8, 12); // Tuesday of 2026-W50: the Longest Aurora Trout
const part = G.Events.at(NOW).parts.find(p => p.k === 'cup');
const K = part.key;
const entry = (o = {}) => Object.assign({ v: 1, name: 'Misty Heron 381', id: 'auroratrout', kg: 2.1, cm: 51.2, val: 51.2, sh: 0 }, o, { at: Ts.fromMillis(o.at) });
const save = (at, cups = {}, n = 4) => ({ v: 1, at, save: JSON.stringify({ caught: { auroratrout: { n } }, events: { cups } }) });
const rec = (o = {}) => Object.assign({ val: 51.2, id: 'auroratrout', kg: 2.1, cm: 51.2, v: 0 }, o);
const quiet = () => {};
const run = (db, now, o = {}) => referee(Object.assign({ db, Timestamp: Ts, G, now, log: quiet }, o));

test('the calendar is the game\'s: this week is the Longest Aurora Trout', () => {
  assert.equal(K, '2026-W50-2');
  assert.equal(part.by, 'cm');
  assert.deepEqual([...part.fish], ['auroratrout']);
});

test('no fish the game can catch is ever judged impossible, in any cup of the year', () => {
  let checked = 0;
  const seen = new Set();
  for (let w = 0; w < 60; w++) {
    for (const p of G.Events.at(Date.UTC(2026, 0, 5) + w * 7 * DAY).parts) {
      if (p.k !== 'cup' || seen.has(p.key)) continue;
      seen.add(p.key);
      const kinds = p.fish || Object.keys(G.SPECIES);
      for (const id of kinds) {
        for (let i = 0; i <= 40; i++) {
          // every size the gene can give (a week that makes fish run larger stretches the luck, never the range)
          const s = i / 40, r = [() => 0, () => 1, Math.random][i % 3];
          const { kg, cm } = G.sizeFromGene(id, s, r);
          for (let sh = 0; sh <= G.formsOf(id); sh++) {
            // what js/events.js sends: the figure and the fish, at the cap
            const cap = x => Math.min(1000, Math.max(0, +x || 0));
            const val = G.Events.scoreOf(p, { id, kg, cm });
            const at = p.from + Math.random() * (p.to - p.from);
            const why = impossible(G, p, { id, kg: cap(kg), cm: cap(cm), val: cap(val), sh: Math.min(3, sh), at });
            assert.deepEqual(why, [], `${p.key} ${id} ${kg} kg ${cm} cm form ${sh}: ${why}`);
            checked++;
          }
        }
      }
    }
  }
  assert.ok(checked > 10000, `checked ${checked}`);
});

test('what can\'t be caught in the cup is impossible', () => {
  const at = NOW;
  const e = o => Object.assign({ id: 'auroratrout', kg: 2.1, cm: 51.2, val: 51.2, sh: 0, at }, o);
  assert.deepEqual(impossible(G, part, e({ id: 'carp', kg: 9, cm: 60, val: 60 })), ['kind']);
  assert.deepEqual(impossible(G, part, e({ cm: 80, val: 80 })), ['size']);
  assert.deepEqual(impossible(G, part, e({ kg: 40 })), ['size']);
  assert.deepEqual(impossible(G, part, e({ val: 54.9 })), ['figure']);
  assert.deepEqual(impossible(G, part, e({ sh: 3 })), ['shimmer']);
  assert.deepEqual(impossible(G, part, e({ at: part.from - 2 * DAY })), ['time']);
  assert.deepEqual(impossible(G, part, e({ at: part.to + 2 * DAY })), ['time']);
  assert.deepEqual(impossible(G, part, e({ val: 'lots' })), ['shape']);
  // a device clock a few hours out is not cheating
  assert.deepEqual(impossible(G, part, e({ at: part.from - 6 * H })), []);
  assert.deepEqual(impossible(G, part, e({ at: part.to + 6 * H })), []);
  // the biggest an Aurora Trout grows, to its rounding
  assert.deepEqual(impossible(G, part, e({ kg: 2.5, cm: 55, val: 55 })), []);
});

test('the save: a later save without the fish, or no more of its kind caught, is marked; too soon, it waits', () => {
  const e = { id: 'auroratrout', val: 51.2, at: NOW };
  const s = (cups, n = 4) => ({ caught: { auroratrout: { n } }, events: { cups } });
  assert.deepEqual(suspicious(K, e, s({ [K]: rec() }), NOW + 20 * MIN, null, NOW + H), { why: [] });
  assert.deepEqual(suspicious(K, e, s({ [K]: rec({ val: 53, cm: 53 }) }), NOW + 20 * MIN, null, NOW + H), { why: [] }); // a better one since, not yet sent
  assert.deepEqual(suspicious(K, e, s({}), NOW + 20 * MIN, null, NOW + H), { why: ['save'] });
  assert.deepEqual(suspicious(K, e, s({ [K]: rec({ val: 40, cm: 40 }) }), NOW + 20 * MIN, null, NOW + H), { why: ['save'] });
  assert.deepEqual(suspicious(K, e, s({ [K]: rec() }, 4), NOW + 20 * MIN, { id: 'auroratrout', n: 4, sat: NOW - H }, NOW + H), { why: ['count'] });
  assert.deepEqual(suspicious(K, e, s({ [K]: rec() }, 5), NOW + 20 * MIN, { id: 'auroratrout', n: 4, sat: NOW - H }, NOW + H), { why: [] });
  // the angler caught it and stopped playing: no later save yet, so nothing to say
  assert.deepEqual(suspicious(K, e, s({}), NOW + 5000, null, NOW + 3 * DAY), { pend: true });
  assert.deepEqual(suspicious(K, e, null, 0, null, NOW + H), { pend: true });
  assert.deepEqual(suspicious(K, e, null, 0, null, NOW + 3 * H), { why: ['nosave'] });
});

test('first look: every entry already made is left exactly as it is, even an impossible one', async () => {
  const db = store({
    [`cups/${K}/e/a`]: entry({ at: NOW - 30 * H }),
    [`cups/${K}/e/b`]: entry({ at: NOW - 2 * H, cm: 90, val: 90 }),
    [`cups/${K}/e/c`]: entry({ at: NOW - H, id: 'carp', kg: 9, cm: 60, val: 60 }),
    'saves/a': save(NOW - 20 * H, { [K]: rec() }), 'saves/b': save(NOW - H, {}),
  });
  const before = JSON.stringify([...db.docs].filter(([k]) => k.includes('/e/')));
  const st = await run(db, NOW);
  assert.equal(JSON.stringify([...db.docs].filter(([k]) => k.includes('/e/'))), before);
  assert.deepEqual([st.old, st.oldWould, st.struck, st.flagged], [3, 2, 0, 0]);
  assert.equal(db.docs.get(`cups/${K}/x/b`).st, 'old');
  assert.deepEqual(db.docs.get(`cups/${K}/x/b`).would, ['size']);
  assert.equal(db.docs.get('meta/referee').since.toMillis(), NOW);
  // and the next look leaves them be too
  const st2 = await run(db, NOW + 15 * MIN);
  assert.deepEqual([st2.judged, st2.struck], [0, 0]);
  assert.equal(JSON.stringify([...db.docs].filter(([k]) => k.includes('/e/'))), before);
});

test('after the first look: a genuine catch stands, an impossible one is taken off and kept', async () => {
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) } });
  const t = NOW + H;
  db.docs.set(`cups/${K}/e/good`, entry({ at: t }));
  db.docs.set('saves/good', save(t + 30 * MIN, { [K]: rec() }));
  db.docs.set(`cups/${K}/e/big`, entry({ at: t, cm: 70, val: 70 }));
  db.docs.set(`cups/${K}/e/carp`, entry({ at: t, id: 'carp', kg: 9, cm: 60, val: 60 }));
  db.docs.set(`cups/${K}/e/fudge`, entry({ at: t, val: 54.9 }));
  const st = await run(db, t + H);
  assert.ok(db.docs.has(`cups/${K}/e/good`));
  assert.equal(db.docs.get(`cups/${K}/x/good`).st, 'ok');
  for (const [u, why] of [['big', 'size'], ['carp', 'kind'], ['fudge', 'figure']]) {
    assert.ok(!db.docs.has(`cups/${K}/e/${u}`), u);
    const x = db.docs.get(`cups/${K}/x/${u}`);
    assert.equal(x.st, 'struck'); assert.ok(x.why.includes(why), `${u}: ${x.why}`); assert.ok(x.entry && x.entry.name);
  }
  assert.equal(st.struck, 3);
});

test('an entry planted in next week\'s cup before it begins is taken off, even before the referee\'s first look', async () => {
  const now = Date.UTC(2026, 11, 15, 12), next = G.Events.at(now + 7 * DAY).parts.find(p => p.k === 'cup');
  const db = store({ [`cups/${next.key}/e/early`]: entry({ at: now - H, id: next.fish[0], kg: 5, cm: 50, val: next.by === 'cm' ? 50 : 5 }) });
  await run(db, now);
  assert.ok(!db.docs.has(`cups/${next.key}/e/early`));
  assert.deepEqual(db.docs.get(`cups/${next.key}/x/early`).why, ['time']);
});

test('an entry made before the referee and improved since is judged like any new one', async () => {
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) }, [`cups/${K}/e/a`]: entry({ at: NOW - H }), 'saves/a': save(NOW - H, { [K]: rec() }, 4) });
  await run(db, NOW);
  assert.equal(db.docs.get(`cups/${K}/x/a`).st, 'old');
  // a genuine better one: stands
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + H, cm: 53, val: 53 }));
  db.docs.set('saves/a', save(NOW + 2 * H, { [K]: rec({ cm: 53, val: 53 }) }, 5));
  await run(db, NOW + 3 * H);
  assert.equal(db.docs.get(`cups/${K}/x/a`).st, 'ok');
  assert.equal(db.docs.get(`cups/${K}/e/a`).val, 53);
  // then one no trout could be: off
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + 4 * H, cm: 99, val: 99 }));
  await run(db, NOW + 5 * H);
  assert.ok(!db.docs.has(`cups/${K}/e/a`));
  assert.equal(db.docs.get(`cups/${K}/x/a`).st, 'struck');
});

test('doubtful entries are marked for a look and left standing', async () => {
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) } });
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + H }));
  db.docs.set('saves/a', save(NOW + H + 1000, {}, 4)); // saved straight after, without it: the save may lag, so it waits
  await run(db, NOW + H + 5 * MIN);
  let x = db.docs.get(`cups/${K}/x/a`);
  assert.equal(x.st, 'ok'); assert.equal(x.pend, true);
  db.docs.set('saves/a', save(NOW + 2 * H, {}, 4)); // a save well after, still without it
  const st = await run(db, NOW + 3 * H);
  x = db.docs.get(`cups/${K}/x/a`);
  assert.equal(x.st, 'flag'); assert.deepEqual(x.why, ['save']); assert.ok(!x.pend);
  assert.ok(db.docs.has(`cups/${K}/e/a`));
  assert.equal(st.flagged, 1);
});

test('no more of its kind caught than before the entry: marked, from what the referee saw earlier', async () => {
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) } });
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + H }));
  db.docs.set('saves/a', save(NOW + 2 * H, { [K]: rec() }, 4));
  await run(db, NOW + 3 * H);
  assert.equal(db.docs.get(`cups/${K}/x/a`).st, 'ok');
  // a better trout entered, its save edited to match, but no trout caught since
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + 4 * H, cm: 54, val: 54 }));
  db.docs.set('saves/a', save(NOW + 5 * H, { [K]: rec({ cm: 54, val: 54 }) }, 4));
  await run(db, NOW + 6 * H);
  assert.deepEqual(db.docs.get(`cups/${K}/x/a`).why, ['count']);
  assert.ok(db.docs.has(`cups/${K}/e/a`));
});

test('the owner\'s word: back puts a struck entry back for good; strike takes one off', async () => {
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) } });
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + H, cm: 70, val: 70 }));
  db.docs.set(`cups/${K}/e/b`, entry({ at: NOW + H }));
  db.docs.set('saves/b', save(NOW + 2 * H, { [K]: rec() }));
  await run(db, NOW + 3 * H);
  assert.ok(!db.docs.has(`cups/${K}/e/a`));
  db.docs.get(`cups/${K}/x/a`).back = true;
  db.docs.get(`cups/${K}/x/b`).strike = true;
  const st = await run(db, NOW + 4 * H);
  assert.equal(st.back, 1);
  assert.equal(db.docs.get(`cups/${K}/e/a`).val, 70);
  assert.equal(db.docs.get(`cups/${K}/x/a`).st, 'ok');
  assert.ok(!db.docs.has(`cups/${K}/e/b`));
  assert.deepEqual(db.docs.get(`cups/${K}/x/b`).why, ['owner']);
  // let back stays back
  await run(db, NOW + 5 * H);
  assert.ok(db.docs.has(`cups/${K}/e/a`));
  assert.equal(db.docs.get(`cups/${K}/x/a`).back, true);
});

test('an entry rewritten while it was being judged is left for the next look', async () => {
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) } });
  db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + H, cm: 70, val: 70 }));
  const tx = db.runTransaction;
  db.runTransaction = async fn => { db.docs.set(`cups/${K}/e/a`, entry({ at: NOW + 2 * H })); return tx(fn); };
  const st = await run(db, NOW + 3 * H);
  assert.equal(st.struck, 0);
  assert.ok(db.docs.has(`cups/${K}/e/a`));
});

test('last week\'s cup, over: entries from before the referee stay; a dry run changes nothing', async () => {
  const last = G.Events.at(NOW - 7 * DAY).parts.find(p => p.k === 'cup');
  const db = store({ [`cups/${last.key}/e/a`]: entry({ at: last.to - H, id: last.fish[0], kg: 999, cm: 1, val: 999 }) });
  const before = JSON.stringify([...db.docs]);
  const st = await run(db, NOW, { dry: true });
  assert.equal(JSON.stringify([...db.docs]), before);
  assert.equal(st.oldWould, 1);
  await run(db, NOW);
  assert.ok(db.docs.has(`cups/${last.key}/e/a`));
});

test('its log says how many, never who', async () => {
  const lines = [];
  const db = store({ 'meta/referee': { since: Ts.fromMillis(NOW) } });
  db.docs.set(`cups/${K}/e/someone-uid`, entry({ at: NOW + H, cm: 70, val: 70, name: 'Secret Name 123' }));
  await referee({ db, Timestamp: Ts, G, now: NOW + 2 * H, log: l => lines.push(l) });
  const all = lines.join('\n');
  assert.ok(!/someone-uid|Secret Name/.test(all), all);
  assert.match(all, /1 taken off/);
});
