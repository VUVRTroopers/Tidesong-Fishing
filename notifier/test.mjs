// node --test test.mjs — the rules for what Tidesong sends, and when (logic.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, isQuiet, morning, CFG, _text } from './logic.mjs';

const H = 3600e3, M = 60e3;
// noon in London on a winter's day
const NOON = Date.UTC(2026, 11, 7, 12, 0);
const base = extra => Object.assign({ tz: 'Europe/London', quiet: true, planAt: NOON - 6 * H }, extra);
const hungry = (t, at, name) => ({ k: 'hungry', key: `hungry:${t}:${at}`, at, t, name });

test('nothing due: nothing sent, and it looks again when the next thing is due', () => {
  const r = decide(base({ plan: [hungry(0, NOON + 2 * H, 'Glass Bowl')] }), [], NOON);
  assert.equal(r.sends.length, 0);
  assert.equal(r.next, NOON + 2 * H);
});

test('hungry fish: one notification, and never the same one twice', () => {
  const doc = base({ plan: [hungry(0, NOON - 5 * M, 'Glass Bowl')] });
  const r = decide(doc, [], NOON);
  assert.equal(r.sends.length, 1);
  assert.equal(r.sends[0].payload.title, 'Your fish are hungry');
  assert.equal(r.sends[0].payload.body, 'The fish in your Glass Bowl could use a meal.');
  assert.equal(r.sends[0].payload.go, 'tank:0');
  const again = decide(Object.assign({}, doc, r.set), [], NOON + 20 * M);
  assert.equal(again.sends.length, 0);
  assert.equal(again.next, null);
});

test('news due close together goes as one notification that says it all', () => {
  const plan = [
    hungry(0, NOON - 5 * M, 'Glass Bowl'), hungry(1, NOON + 40 * M, 'Reed Tank'),
    { k: 'pearls', key: 'pearls:1', at: NOON + 70 * M, t: 1, name: 'Reed Tank', v: 1243, n: 2 },
    { k: 'lily', key: 'lily:a', at: NOON + 5 * H, t: 0, pair: 'Koi', out: 'young' },
  ];
  const r = decide(base({ plan }), [], NOON);
  assert.equal(r.sends.length, 1);
  const p = r.sends[0].payload;
  assert.equal(p.title, 'Your fish are hungry');
  assert.equal(p.body, 'Your fish in the Glass Bowl and Reed Tank are hungry, and about 1,240 Moonpearls are ready to gather.'.replace('1,240', '1,243'));
  // the lily, five hours off, is still to come
  assert.equal(r.next, NOON + 5 * H);
  const later = decide(Object.assign(base({ plan }), r.set), [], NOON + 5 * H + M);
  assert.equal(later.sends[0].payload.title, 'New life in your aquarium');
  assert.equal(later.sends[0].payload.body, 'Your Koi pair\'s Moonlily has closed, and a young one is waiting to meet you.');
});

test('a Moonlily whose outcome is unknown gets a gentle word; one that faded is never in the plan', () => {
  const r = decide(base({ plan: [{ k: 'lily', key: 'lily:b', at: NOON - M, t: 2, pair: 'Goldfish', out: 'unknown' }] }), [], NOON);
  assert.equal(r.sends[0].payload.title, 'Your Moonlily has closed');
  assert.match(r.sends[0].payload.body, /Goldfish pair/);
  assert.equal(r.sends[0].payload.go, 'tank:2');
});

test('quiet at night: it waits for the morning, in their own time zone', () => {
  const night = Date.UTC(2026, 11, 7, 23, 30); // 23:30 in London
  const doc = base({ plan: [hungry(0, night - 10 * M, 'Glass Bowl')] });
  const r = decide(doc, [], night, 0);
  assert.equal(r.sends.length, 0);
  assert.equal(new Date(r.next).toISOString(), '2026-12-08T08:00:00.000Z');
  // at 8 in the morning it goes
  const m = decide(Object.assign({}, doc, r.set), [], r.next);
  assert.equal(m.sends.length, 1);
  // with quiet hours off, it goes at once
  assert.equal(decide(base({ quiet: false, plan: doc.plan }), [], night).sends.length, 1);
  // in Tokyo, 23:30 London is 08:30: not quiet
  assert.equal(isQuiet(night, 'Asia/Tokyo'), false);
  assert.equal(isQuiet(night, 'Europe/London'), true);
  assert.equal(new Date(morning(Date.UTC(2026, 11, 7, 4, 0), 'America/New_York')).toISOString(), '2026-12-07T13:00:00.000Z');
});

test('news too late to be true is dropped, not sent', () => {
  const r = decide(base({ planAt: NOON - 31 * H, plan: [hungry(0, NOON - 30 * H, 'Glass Bowl')] }), [], NOON);
  assert.equal(r.sends.length, 0);
  assert.ok(r.set.sent['hungry:0:' + (NOON - 30 * H)]);
});

test('playing right now: nothing is sent; it looks again after they leave', () => {
  const r = decide(base({ live: NOON - 2 * M, plan: [hungry(0, NOON - 5 * M, 'Glass Bowl')] }), [], NOON);
  assert.equal(r.sends.length, 0);
  assert.equal(r.next, NOON - 2 * M + CFG.LIVE);
});

test('a kind turned off in the settings is never sent', () => {
  const r = decide(base({ kinds: { hungry: false }, plan: [hungry(0, NOON - 5 * M, 'Glass Bowl')] }), [], NOON);
  assert.equal(r.sends.length, 0);
});

test('a tank a friend has fed since is not hungry after all', () => {
  const plan = [hungry(0, NOON - 5 * M, 'Glass Bowl'), hungry(1, NOON - 5 * M, 'Reed Tank')];
  const notes = [{ id: 'fed-0-x', kind: 'fed', name: 'Mira', tank: 0, at: NOON - 3 * H }];
  const r = decide(base({ plan, socialAt: NOON - M }), notes, NOON);
  assert.equal(r.sends.length, 1);
  assert.equal(r.sends[0].payload.body, 'The fish in your Reed Tank could use a meal.');
});

test('a dozen gifts make one notification, not twelve', () => {
  const names = ['Mira', 'Jun', 'Sam', 'Ada', 'Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus', 'Hal', 'Ivy'];
  const notes = names.map((name, i) => ({ id: `gift-${i}`, kind: 'gift', name, at: NOON - (60 - i) * M }));
  const r = decide(base({}), notes, NOON);
  assert.equal(r.sends.length, 1);
  assert.equal(r.sends[0].payload.title, '12 gifts are waiting for you');
  assert.equal(r.sends[0].payload.body, 'From Mira, Jun and 10 others. Open your aquarium’s gift box to see them.');
  assert.equal(r.sends[0].payload.go, 'gifts');
  assert.equal(r.sends[0].payload.badge, 12);
  // more arrive an hour later: nothing until three hours have passed, then one that sums up all of them
  const doc = Object.assign(base({}), r.set);
  const more = notes.concat([{ id: 'fed-2-z', kind: 'fed', name: 'Zoe', tank: 2, at: NOON + 50 * M }]);
  const r2 = decide(doc, more, NOON + H);
  assert.equal(r2.sends.length, 0);
  assert.equal(r2.next, NOON + CFG.SOCIAL_GAP);
  const r3 = decide(doc, more, NOON + CFG.SOCIAL_GAP);
  assert.equal(r3.sends.length, 1);
  assert.equal(r3.sends[0].payload.title, 'Your friends stopped by');
  assert.equal(r3.sends[0].payload.body, 'Zoe fed your fish, and Mira, Jun and 10 others sent you 12 gifts.');
});

test('a friend who feeds the same tank again is told of again (the note keeps its name, renewed)', () => {
  const first = [{ id: 'fed-0-x', kind: 'fed', name: 'Mira', tank: 0, at: NOON - 20 * M }];
  const r = decide(base({}), first, NOON);
  assert.equal(r.sends.length, 1);
  assert.equal(r.sends[0].payload.title, 'Mira fed your fish');
  const doc = Object.assign(base({}), r.set);
  // the same note, still there: not told twice
  assert.equal(decide(doc, first, NOON + 4 * H).sends.length, 0);
  // the next day she feeds that tank again: the same note, renewed, is news again
  const again = [{ id: 'fed-0-x', kind: 'fed', name: 'Mira', tank: 0, at: NOON + 20 * H }];
  const r2 = decide(doc, again, NOON + 21 * H);
  assert.equal(r2.sends.length, 1);
  assert.equal(r2.sends[0].payload.body, 'Your fish in the Glass Bowl have had a meal.');
});

test('a friend\'s note waits a few minutes, so others that follow come along', () => {
  const r = decide(base({}), [{ id: 'friend-a', kind: 'friend', name: 'Mira', at: NOON - M }], NOON);
  assert.equal(r.sends.length, 0);
  assert.equal(r.next, NOON - M + CFG.HOLD);
});

test('one friend doing several things reads naturally', () => {
  const notes = [{ id: 'fed-1-a', kind: 'fed', name: 'Mira', tank: 1, at: NOON - 20 * M }, { id: 'gift-a-1', kind: 'gift', name: 'Mira', at: NOON - 19 * M }];
  const r = decide(base({}), notes, NOON);
  assert.equal(r.sends[0].payload.title, 'Mira stopped by');
  assert.equal(r.sends[0].payload.body, 'Mira fed your fish and sent you a gift.');
  assert.equal(r.sends[0].payload.go, 'lodge');
  // (names of more than one word, as angler names are)
  const n2 = [{ id: 'fed-1-b', kind: 'fed', name: 'Patient Pike 647', tank: 1, at: NOON - 20 * M }, { id: 'friend-b', kind: 'friend', name: 'Patient Pike 647', at: NOON - 19 * M }];
  assert.equal(decide(base({}), n2, NOON).sends[0].payload.body, 'Patient Pike 647 fed your fish and sent you a friend request.');
});

test('a friend request, and the answer to one', () => {
  const T = _text.socialText;
  const ask = T([{ id: 'friend-a', kind: 'friend', name: 'Mira', at: NOON }]);
  assert.equal(ask.title, 'Mira wants to be friends');
  assert.equal(ask.body, 'Answer their friend request in the Anglers’ Lodge.');
  const yes = T([{ id: 'friend-a', kind: 'friend', yes: true, name: 'Mira', at: NOON }]);
  assert.equal(yes.title, 'Mira accepted your friend request');
  assert.equal(yes.body, 'You’re friends now: you’ll see when they’re fishing.');
  const two = T([{ id: 'friend-a', kind: 'friend', yes: true, name: 'Mira', at: NOON }, { id: 'friend-b', kind: 'friend', name: 'Jun', at: NOON }]);
  assert.equal(two.title, 'Your friends stopped by');
  assert.equal(two.body, 'Mira accepted your friend request, and Jun sent you a friend request.');
});

test('no more than a few a day', () => {
  const log = [NOON - 10 * H, NOON - 8 * H, NOON - 6 * H, NOON - 4 * H];
  const r = decide(base({ log, plan: [hungry(0, NOON - 5 * M, 'Glass Bowl')] }), [], NOON);
  assert.equal(r.sends.length, 0);
  assert.equal(r.next, NOON - 10 * H + 24 * H + M);
});

test('a phone whose clock is wrong still hears on time', () => {
  // its clock runs an hour slow: it wrote the plan at what it thought was 11:00, really noon
  const doc = base({ skew: H, plan: [hungry(0, NOON - H + 30 * M, 'Glass Bowl')] });
  assert.equal(decide(doc, [], NOON).sends.length, 0);
  assert.equal(decide(doc, [], NOON + 31 * M).sends.length, 1);
});

test('words', () => {
  assert.equal(_text.people(['A']), 'A');
  assert.equal(_text.people(['A', 'B']), 'A and B');
  assert.equal(_text.people(['A', 'B', 'C']), 'A, B and C');
  assert.equal(_text.people(['A', 'B', 'C', 'D']), 'A, B and 2 others');
  assert.equal(_text.sentence(['a', 'b', 'c']), 'A, b and c.');
  const t = _text.careText([{ k: 'pearls', key: 'p', at: 0, t: 0, v: 640, n: 1 }]);
  assert.equal(t.body, 'About 640 Moonpearls are waiting to be gathered. The sand is full, so your fish have paused until you gather them.');
  const f = _text.socialText([{ kind: 'fed', name: 'Mira', tank: 3 }, { kind: 'fed', name: 'Jun', tank: 0 }]);
  assert.equal(f.title, '2 friends fed your fish');
  assert.equal(f.body, 'Mira and Jun stopped by and fed your fish in the Coral Reef and Glass Bowl.');
});

test('hungry as they left: a reminder only once they have been away a while, and only if still so', () => {
  // the Glass Bowl was hungry already; they played until 11:30 and left without feeding it
  const doc = base({ planAt: NOON - 3 * H, seen: NOON - 30 * M, plan: [hungry(0, NOON - 5 * H, 'Glass Bowl')] });
  const r = decide(doc, [], NOON);
  assert.equal(r.sends.length, 0);
  assert.equal(r.next, NOON - 30 * M + CFG.AWAY);
  const r2 = decide(doc, [], NOON + 90 * M);
  assert.equal(r2.sends.length, 1);
  assert.equal(r2.sends[0].payload.body, 'The fish in your Glass Bowl could use a meal.');
  // a Moonlily closing is told of at once, however recently they were here
  const L = decide(base({ seen: NOON - 10 * M, plan: [{ k: 'lily', key: 'lily:q', at: NOON - M, t: 1, pair: 'Koi', out: 'twins' }] }), [], NOON);
  assert.equal(L.sends[0].payload.title, 'New life in your aquarium');
});

test('the Marketplace: one piece of news, said plainly, and it opens the Marketplace', () => {
  const T = _text.socialText;
  const o = (kind, name, i = 0) => ({ id: `${kind}${i}`, kind, name, at: NOON - 20 * M });
  assert.deepEqual(T([o('offer', 'Mira')]), { title: 'Mira sent you a trade offer', body: 'See what they’re offering in the Lodge Marketplace.', go: 'market' });
  assert.equal(T([o('offer', 'Mira'), o('offer', 'Jun', 1), o('offer', 'Mira', 2)]).title, '3 trade offers are waiting for you');
  assert.equal(T([o('offer', 'Mira'), o('offer', 'Jun', 1)]).body, 'From Mira and Jun. See them in the Lodge Marketplace.');
  assert.equal(T([o('counter', 'Ada')]).title, 'Ada sent you a counter-offer');
  assert.deepEqual(T([o('sold', 'Jun')]), { title: 'Jun accepted your offer', body: 'Your trade is done. Come and collect what they paid.', go: 'market' });
  assert.equal(T([o('declined', 'Ada')]).body, 'Everything in it comes back to you.');
  // several kinds: one sentence
  const mix = T([o('offer', 'Mira'), o('sold', 'Jun')]);
  assert.equal(mix.title, 'News from the Marketplace');
  assert.equal(mix.body, 'Mira sent you a trade offer, and Jun accepted your offer.');
  assert.equal(mix.go, 'market');
  // with friends' notes too: the Lodge
  const all = T([o('fed', 'Mira'), o('declined', 'Jun')].map(x => Object.assign(x, { tank: 0 })));
  assert.equal(all.title, 'News from the Lodge');
  assert.equal(all.body, 'Mira fed your fish, and Jun declined your offer.');
  assert.equal(all.go, 'lodge');
  // (a name is only ever a name)
  assert.equal(T([o('offer', '<b>Mira</b>\n')]).title, 'bMira/b sent you a trade offer');
});

test('trade news is sent like friends\' notes: once, and turned off with them', () => {
  const notes = [{ id: 't-a_0-x', kind: 'offer', name: 'Mira', at: NOON - 30 * M }];
  const r = decide(base({ quiet: false }), notes, NOON);
  assert.equal(r.sends.length, 1);
  assert.equal(r.sends[0].payload.tag, 'social');
  assert.equal(r.sends[0].payload.go, 'market');
  assert.equal(decide(Object.assign(base({ quiet: false }), r.set), notes, NOON + 4 * H).sends.length, 0);
  assert.equal(decide(base({ quiet: false, kinds: { social: false } }), notes, NOON).sends.length, 0);
});
