// The heavy chores' timing (chores.mjs): node --test test-chores.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './referee.mjs';
import { CHORES, cupClosing, due, done } from './chores.mjs';

const HOUR = 3600e3, MIN = 60e3;
class Ts { constructor(m) { this.m = m; } toMillis() { return this.m; } static fromMillis(m) { return new Ts(m); } }
const fakeDb = (fail = false) => {
  const docs = new Map();
  return {
    docs,
    doc: p => ({
      get: async () => { if (fail) throw Object.assign(new Error('unavailable'), { code: 'unavailable' }); return { exists: docs.has(p), data: () => docs.get(p) }; },
      set: async (v, o) => { docs.set(p, o && o.merge ? Object.assign({}, docs.get(p), v) : v); },
    }),
  };
};

const G = loadGame();
const NOW = Date.UTC(2026, 11, 8, 12); // Tuesday of 2026-W50
const cup = G.Events.at(NOW).parts.find(p => p.k === 'cup');
// (another cup closing near this one would make these times ambiguous)
const closes = [-7, 0, 7].flatMap(d => G.Events.at(NOW + d * 864e5).parts).filter(p => p.k === 'cup').map(p => p.to);

test('the referee keeps the quarter-hour pace around a cup\'s close, and only then', () => {
  assert.ok(cup, 'a cup this week');
  assert.ok(closes.every(t => t === cup.to || Math.abs(t - cup.to) > 6 * HOUR));
  assert.equal(cupClosing(G, cup.to - 3 * HOUR), false, 'three hours before');
  assert.equal(cupClosing(G, cup.to - 2 * HOUR + MIN), true, 'just under two hours before');
  assert.equal(cupClosing(G, cup.to - 10 * MIN), true, 'ten minutes before');
  assert.equal(cupClosing(G, cup.to + 30 * MIN), true, 'half an hour after (last week\'s cup, once the week has turned)');
  assert.equal(cupClosing(G, cup.to + 2 * HOUR), false, 'two hours after');
  assert.equal(cupClosing(G, cup.from + 30 * MIN), true, 'half an hour into this week\'s cup, which is half an hour after last week\'s closed');
  assert.equal(cupClosing(G, cup.from + 2 * 864e5), false, 'mid-week');
});

test('a chore is due when it never ran, when its time has come, or when its time can\'t be read', async () => {
  const db = fakeDb();
  assert.equal(await due(db, 'referee', CHORES.referee, NOW), true, 'never ran');
  await done(db, Ts, 'referee', NOW);
  assert.equal(await due(db, 'referee', CHORES.referee, NOW + 15 * MIN), false, 'a quarter of an hour later');
  assert.equal(await due(db, 'referee', CHORES.referee, NOW + 50 * MIN), false, 'fifty minutes later');
  assert.equal(await due(db, 'referee', CHORES.referee, NOW + 57 * MIN), true, 'a run landing a few minutes early still counts');
  assert.equal(await due(db, 'tidy', CHORES.tidy, NOW), true, 'each chore has its own time');
  await done(db, Ts, 'tidy', NOW + HOUR);
  assert.deepEqual(Object.keys(db.docs.get('meta/chores')).sort(), ['referee', 'tidy'], 'both kept, side by side');
  assert.equal(await due(db, 'tidy', CHORES.tidy, NOW + 4 * HOUR), false, 'tidied three hours ago');
  assert.equal(await due(db, 'tidy', CHORES.tidy, NOW + 7 * HOUR), true, 'tidied six hours ago');
  assert.equal(await due(fakeDb(true), 'tidy', CHORES.tidy, NOW), true, 'the cloud unreadable: it runs, as it always did');
});

test('at a quarter-hour pace the heavy chores run a small share of the time', async () => {
  const db = fakeDb();
  let ref = 0, tidy = 0;
  // a week of runs every 15 minutes, starting mid-week, a little uneven like a real timer
  for (let t = NOW, i = 0; t < NOW + 7 * 864e5; t += 15 * MIN + (i++ % 3) * 20e3) {
    if (cupClosing(G, t) || await due(db, 'referee', CHORES.referee, t)) { ref++; await done(db, Ts, 'referee', t); }
    if (await due(db, 'tidy', CHORES.tidy, t)) { tidy++; await done(db, Ts, 'tidy', t); }
  }
  assert.ok(ref >= 7 * 24 && ref <= 7 * 24 + 20, `referee ran ${ref} times in a week`);
  assert.ok(tidy >= 27 && tidy <= 29, `caretaker ran ${tidy} times in a week`);
});
