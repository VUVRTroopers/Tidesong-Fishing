/* Tidesong — the weekly events: what is on, week by week, through the year (the engine is js/events.js).

   A week runs from Monday 00:00 UTC to the next, the same moment for every angler on Earth (so a
   tournament ends for everyone at once). Which event a week brings is decided by this table:

   1. HOLIDAYS are tied to a date: Christmas, New Year's Day, the Lunar New Year, Easter, Halloween and
      the rest. Each takes the week its date falls in, that year. When two fall in the same week, the
      one listed first keeps it and the other moves on a week.
   2. Every other week is WEEKS[n], for its week number n (1 to 53, as ISO 8601 numbers them, so week 1
      is the week with the year's first Thursday). A week a holiday has taken skips its own entry that
      year.

   Adding more. An entry is plain data, so adding one is just writing it here:
   - Put another event under a week number (`w`) that already has one and the two take turns, year by
     year (in the order written). Several weeks of the same number make the calendar richer over the
     years without changing anything else.
   - Add a holiday with `on`: a month and day ({ md: [7, 4] }), or 'easter', or 'lunar'.
   - Change only weeks that have not started: an angler partway through a week keeps their progress by
     the entry's id and its tasks' order.
   `Tidesong.event('id')` in the browser's console (with the ?dev tools) brings any entry on now, to try.

   ---------------- An entry ----------------
   id      a short name, unique
   name    its title; `tag` a word or two above it (a holiday's name); `blurb` a line or two about it
   fx      its weather on screen: snow, stars, petals, embers, bubbles, leaves, fireworks, hearts,
           lanterns, sun, fog, motes (fireflies), rain, aurora
   c       its two colours [deep, bright]
   parts   what it brings, any of these (each may carry `d: [from, to]`, the days of the week it runs,
           0 Monday to 6 Sunday; without it, the whole week):
     guest    { k: 'guest', fish, at, p }       a fish turns up at a water (at: an id, a list, or '*'
                                                 for all): p of the bites there are this fish (bait
                                                 raises it as bait raises its rarity)
     premium  { k: 'premium', fish | at | r | shiny, x }   the market pays x times for these fish:
                                                 kinds (fish), from a water (at), of a rarity or above
                                                 (r), or shimmering ones (shiny: true)
     cup      { k: 'cup', fish | at | any, by, prize, av, name }   a tournament for every angler:
                                                 the heaviest (by 'kg'), the longest ('cm'), or the
                                                 biggest for its kind ('pct') caught that week; prize
                                                 one of PRIZES (below); av, an avatar for the top three
     tasks    { k: 'tasks', list, all }         things to do that week, each with a gift: list of
                                                 { do, n, gift, ...filters }; all, a gift for doing
                                                 them all (a festival's own avatar, often)
              do: 'catch' (filters: fish, at, r rarity or above, big: a fish at least this big for its
                  kind, shiny, bait; `what` names a list of fish), 'perfect' (perfect catches), 'feed' (meals in your aquarium),
                  'plant' (Moonlilies planted), 'sell' (fish sold), 'keep' (fish kept), 'tide' (daily
                  tides gathered), 'waters' (different waters fished, with a catch in each), 'kinds'
                  (different kinds caught), 'friend' (a friend's fish fed), 'gift' (gifts sent),
                  'decor' (decorations bought)
     boost    { k: 'boost', what, x, r, at }    xp (experience x), shiny (shimmering fish x as often),
                                                 size (fish run larger: x stretches the luck of size),
                                                 odds (fish of rarity r bite x as often, at a water or
                                                 everywhere), bloom (a Moonlily's chance of new life
                                                 + x, and twins twice as likely)
     sale     { k: 'sale', what, off }          the market takes off a share: bait, decor, lily,
                                                 gear, sticker, tank
   A gift is { p: Moonpearls, lily, bait: { worm, shrimp, roe }, deco: id, sticker: id, av: id }.
   Pearls from tasks grow with the finest water you have reached (as the daily tides do), so a gift
   means as much at level 50 as at level 5. Tournament prizes are the same for everyone. */
'use strict';

/* ================= Festival fish =================
   Fish that live in no water of their own: they come only with their festival (`ev`), a week a year.
   They are kept in SPECIES like any fish (the art, the aquarium and the card know them), but not in
   SPECIES_ORDER, so the journal's count, the badges and the leaderboards are just as they were; the
   journal shows them on a page of their own. */
const FEST_FISH = {
  candybasslet: { name: 'Candy Basslet', rarity: 'epic', kg: [0.008, 0.03], cm: [5, 9.5], worth: 1.1, ev: 'yule',
    blurb: 'Striped like a peppermint stick and shy as a secret. It only shows itself in the long nights around Yuletide.' },
  bluefin: { name: 'Bluefin Tuna', rarity: 'legendary', kg: [150, 680], cm: [200, 330], worth: 1.1, ev: 'newyear',
    blurb: 'A torpedo of blue steel. Landing the first one of the year is said to bring twelve months of fortune.' },
  ranchu: { name: 'Ranchu', rarity: 'epic', kg: [0.1, 0.45], cm: [8, 20], worth: 1.05, ev: 'lunar',
    blurb: 'The king of goldfish: no back fin, a velvet hood and a waddle that is pure good luck.' },
  kissinggourami: { name: 'Kissing Gourami', rarity: 'rare', kg: [0.2, 0.9], cm: [15, 30], worth: 1.1, ev: 'heart',
    blurb: 'Two of them press their lips together and hold it. Nobody knows quite why, and nobody minds.' },
  cherrysalmon: { name: 'Cherry Salmon', sub: 'Sakura Masu', rarity: 'rare', kg: [0.5, 3.5], cm: [30, 60], worth: 1.1, ev: 'hanami',
    blurb: 'It runs upriver as the cherry trees bloom, flushed as pink as the petals on the water.' },
  mahimahi: { name: 'Mahi-mahi', sub: 'Dorado', rarity: 'epic', kg: [7, 40], cm: [80, 200], worth: 1.05, ev: 'midsummer',
    blurb: 'Gold and green and electric blue, it chases the midsummer sun across the open sea.' },
  sockeye: { name: 'Sockeye Salmon', rarity: 'rare', kg: [2, 7], cm: [50, 84], worth: 1.1, ev: 'salmonrun',
    blurb: 'Silver at sea, it turns crimson with a green head for the last great journey home.' },
  barreleye: { name: 'Barreleye', rarity: 'epic', kg: [0.05, 0.3], cm: [10, 16], worth: 1.1, ev: 'hallow',
    blurb: 'Its head is a dome of clear glass, and its green eyes gaze up through it. A ghost of the deep, out for one night.' },
  auroratrout: { name: 'Aurora Trout', rarity: 'epic', kg: [0.5, 2.5], cm: [25, 55], worth: 1.1, ev: 'winterlights',
    blurb: 'Not a spot on it: only the colours of the northern lights, washed along its sides.' },
};
const FEST_ORDER = ['bluefin', 'ranchu', 'kissinggourami', 'cherrysalmon', 'mahimahi', 'sockeye', 'barreleye', 'auroratrout', 'candybasslet'];
for (const id of FEST_ORDER) SPECIES[id] = FEST_FISH[id];

/* ================= Tournament prizes =================
   places: 1st, 2nd and 3rd; entry: for everyone who took part (a fish entered). A cup's own `av` goes
   to all three on the podium as well. */
const PRIZES = {
  minor: { name: 'Weekly cup', places: [{ p: 3000, lily: 1 }, { p: 2000, bait: { shrimp: 5 } }, { p: 1200, bait: { worm: 10 } }], entry: { bait: { worm: 5 } } },
  major: { name: 'Major cup', places: [{ p: 6000, lily: 2, av: 'cup-gold' }, { p: 4000, lily: 1, av: 'cup-silver' }, { p: 2500, bait: { roe: 3 }, av: 'cup-bronze' }], entry: { p: 300, bait: { worm: 5 } } },
  grand: { name: 'Grand Tournament', places: [{ p: 12000, lily: 3, av: 'cup-gold' }, { p: 8000, lily: 2, av: 'cup-silver' }, { p: 5000, lily: 1, av: 'cup-bronze' }], entry: { p: 600, bait: { shrimp: 5 } } },
};

/* A week's ordinary tasks, where an entry doesn't set its own. */
const STD_TASKS = { k: 'tasks', list: [
  { do: 'catch', n: 25, gift: { p: 400 } },
  { do: 'catch', n: 5, r: 'rare', gift: { p: 600 } },
  { do: 'feed', n: 5, gift: { bait: { worm: 5 } } },
] };

/* ================= Holidays =================
   In order of precedence (an earlier one keeps a week two would share). */
const HOLIDAYS = [
  { id: 'yule', on: { md: [12, 25] }, tag: 'Christmas', name: 'Yuletide Lights', fx: 'snow', c: ['#7a1428', '#e8b04a'],
    blurb: 'Snow on the water and candles in every window. The Candy Basslet comes out of hiding, and the market keeps the old Christmas Eve feast of seven fishes.',
    parts: [
      { k: 'guest', fish: 'candybasslet', at: ['mistwillow', 'coralspire', 'frostveil'], p: 0.035 },
      { k: 'premium', name: 'The Feast of the Seven Fishes', fish: ['cod', 'eel', 'sardine', 'mackerel', 'herring', 'haddock', 'conger'], x: 2 },
      { k: 'cup', fish: ['cod'], by: 'kg', prize: 'major', name: 'The Christmas Cod' },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['candybasslet'], n: 1, gift: { p: 800 } },
        { do: 'catch', fish: ['cod', 'eel', 'sardine', 'mackerel', 'herring', 'haddock', 'conger'], what: 'fish for the feast', n: 7, gift: { p: 700 } },
        { do: 'gift', n: 1, gift: { sticker: 'trophy', p: 400 } },
        { do: 'feed', n: 7, gift: { lily: 1 } },
      ], all: { av: 'fest-yule', p: 1500 } },
    ] },
  { id: 'newyear', on: { md: [1, 1] }, tag: "New Year's Day", name: 'First Light', fx: 'fireworks', c: ['#14123a', '#f2c14e'],
    blurb: 'A new year on the water. Fireworks over the harbour, and far out past Sirensong the Bluefin Tuna are running: the first one landed is the luckiest catch of the year.',
    parts: [
      { k: 'guest', fish: 'bluefin', at: ['sirensong', 'coralspire'], p: 0.02 },
      { k: 'boost', what: 'xp', x: 1.5 },
      { k: 'cup', fish: ['bluefin'], by: 'kg', prize: 'major', name: 'The First Tuna' },
      { k: 'tasks', list: [
        { do: 'catch', n: 30, gift: { p: 600 } },
        { do: 'waters', n: 3, gift: { bait: { shrimp: 5 } } },
        { do: 'perfect', n: 5, gift: { p: 800 } },
        { do: 'tide', n: 4, gift: { lily: 1 } },
      ], all: { av: 'fest-newyear', p: 1500 } },
    ] },
  { id: 'lunar', on: 'lunar', tag: 'Lunar New Year', name: 'The Lantern Festival', fx: 'lanterns', c: ['#8c1018', '#f6c450'],
    blurb: 'Red lanterns over Dragonmere and firecrackers on the shore. The Ranchu, king of goldfish, swims up for luck, and every golden fish is worth double.',
    parts: [
      { k: 'guest', fish: 'ranchu', at: ['mistwillow', 'dragonmere'], p: 0.035 },
      { k: 'premium', name: 'Golden luck', fish: ['goldfish', 'koi', 'oranda', 'butterflykoi', 'gatecarp', 'ranchu', 'carp', 'crucian'], x: 2 },
      { k: 'cup', fish: ['koi', 'butterflykoi'], by: 'cm', prize: 'minor', name: 'The Longest Koi' },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['ranchu'], n: 1, gift: { p: 800 } },
        { do: 'catch', fish: ['goldfish', 'koi', 'oranda', 'butterflykoi', 'gatecarp', 'carp', 'crucian'], what: 'golden fish', n: 8, gift: { p: 600 } },
        { do: 'sell', n: 8, gift: { bait: { shrimp: 5 } } },
        { do: 'plant', n: 1, gift: { p: 800 } },
      ], all: { av: 'fest-lunar', lily: 1 } },
    ] },
  { id: 'easter', on: 'easter', tag: 'Easter', name: 'The Egg Hunt Tide', fx: 'petals', c: ['#3a6e4c', '#f4d98a'],
    blurb: 'Spring is properly here. Shimmering fish are three times as likely all week, like painted eggs hidden in the reeds, and bait is a third off.',
    parts: [
      { k: 'boost', what: 'shiny', x: 3 },
      { k: 'sale', what: 'bait', off: 0.33 },
      { k: 'premium', shiny: true, x: 1.5 },
      { k: 'tasks', list: [
        { do: 'waters', n: 4, gift: { p: 700 } },
        { do: 'kinds', n: 15, gift: { p: 700 } },
        { do: 'catch', shiny: true, n: 1, gift: { lily: 1 } },
        { do: 'catch', bait: true, n: 10, gift: { bait: { roe: 3 } } },
      ], all: { lily: 2 } },
    ] },
  { id: 'hallow', on: { md: [10, 31] }, tag: 'Halloween', name: 'Hallowtide', fx: 'motes', c: ['#1e0f2e', '#ff8a2a'],
    blurb: 'A pumpkin moon over Lanternfen. The Barreleye rises from the deep with its glass head aglow, and anything with fangs, lures or a scary face fetches double.',
    parts: [
      { k: 'guest', fish: 'barreleye', at: ['lanternfen', 'sirensong'], p: 0.035 },
      { k: 'premium', name: 'Things that go bump', fish: ['anglerfish', 'gar', 'piranha', 'snakehead', 'ratfish', 'stargazer', 'frogfish', 'moray', 'wolffish', 'monkfish', 'barreleye'], x: 2 },
      { k: 'cup', fish: ['anglerfish'], by: 'kg', prize: 'major', name: 'The Anglerfish Lantern' },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['barreleye'], n: 1, gift: { p: 800 } },
        { do: 'catch', fish: ['anglerfish', 'gar', 'piranha', 'snakehead', 'ratfish', 'stargazer', 'frogfish', 'moray', 'wolffish', 'monkfish'], what: 'things that go bump in the night', n: 5, gift: { p: 800 } },
        { do: 'catch', at: ['lanternfen'], n: 20, gift: { bait: { shrimp: 5 } } },
        { do: 'friend', n: 1, gift: { sticker: 'lure', p: 400 } },
      ], all: { av: 'fest-hallow', p: 1500 } },
    ] },
  { id: 'heart', on: { md: [2, 14] }, tag: "Valentine's Day", name: "Sweethearts' Tide", fx: 'hearts', c: ['#6e1238', '#ff9ab8'],
    blurb: 'Kissing Gouramis in the shallows, and love in the water: a Moonlily planted this week is far likelier to bring new life, and twice as likely to bring twins. Moonlilies are a quarter off.',
    parts: [
      { k: 'guest', fish: 'kissinggourami', at: ['mistwillow', 'lanternfen'], p: 0.04 },
      { k: 'boost', what: 'bloom', x: 0.15 },
      { k: 'sale', what: 'lily', off: 0.25 },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['kissinggourami'], n: 2, gift: { p: 600 } },
        { do: 'plant', n: 1, gift: { p: 800 } },
        { do: 'keep', n: 2, gift: { bait: { shrimp: 5 } } },
        { do: 'friend', n: 1, gift: { sticker: 'fish-heart', p: 400 } },
      ], all: { av: 'fest-heart', lily: 1 } },
    ] },
  { id: 'midsummer', on: { md: [6, 21] }, tag: 'Midsummer', name: 'Midsummer Sun', fx: 'sun', c: ['#0d5a7a', '#ffd257'],
    blurb: 'The longest day of the year, and the fish are bigger for it. Mahi-mahi chase the sun into Coralspire and Sirensong.',
    parts: [
      { k: 'guest', fish: 'mahimahi', at: ['coralspire', 'sirensong', 'lanternfen'], p: 0.03 },
      { k: 'boost', what: 'size', x: 1.35 },
      { k: 'cup', fish: ['mahimahi'], by: 'cm', prize: 'major', name: 'The Midsummer Dorado' },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['mahimahi'], n: 1, gift: { p: 800 } },
        { do: 'catch', big: 0.8, n: 5, gift: { p: 700 } },
        { do: 'catch', n: 40, gift: { bait: { shrimp: 5 } } },
        { do: 'perfect', n: 8, gift: { p: 700 } },
      ], all: { av: 'fest-midsummer', p: 1500 } },
    ] },
  { id: 'hanami', on: { md: [4, 3] }, tag: 'Cherry blossom', name: 'Blossom Week', fx: 'petals', c: ['#5a2a4e', '#ffc4d8'],
    blurb: 'The cherry trees are out along Mistwillow and Dragonmere, and the Cherry Salmon run beneath the falling petals.',
    parts: [
      { k: 'guest', fish: 'cherrysalmon', at: ['mistwillow', 'dragonmere', 'frostveil'], p: 0.04 },
      { k: 'premium', fish: ['cherrysalmon', 'salmon', 'trout', 'char', 'ayu', 'bitterling', 'koi'], x: 1.6 },
      { k: 'cup', fish: ['cherrysalmon'], by: 'cm', prize: 'minor', name: 'The Longest Cherry Salmon' },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['cherrysalmon'], n: 3, gift: { p: 700 } },
        { do: 'catch', at: ['mistwillow'], n: 20, gift: { p: 500 } },
        { do: 'decor', n: 1, gift: { bait: { shrimp: 5 } } },
        { do: 'feed', n: 6, gift: { lily: 1 } },
      ], all: { av: 'fest-hanami', p: 1200 } },
    ] },
  { id: 'harvest', on: { md: [9, 18] }, tag: 'Harvest moon', name: 'The Harvest Moon', fx: 'stars', c: ['#2a1c46', '#ffb24a'],
    blurb: 'A great orange moon over the water, and the Moonfish rise to meet it far from their home in Sirensong. Everything you have grown is worth more at the harvest market.',
    parts: [
      { k: 'guest', fish: 'opah', at: ['coralspire', 'frostveil', 'dragonmere'], p: 0.015 },
      { k: 'premium', name: 'The harvest market', r: 'rare', x: 1.3 },
      { k: 'boost', what: 'bloom', x: 0.1 },
      { k: 'tasks', list: [
        { do: 'catch', n: 40, gift: { p: 700 } },
        { do: 'sell', n: 15, gift: { p: 700 } },
        { do: 'plant', n: 1, gift: { bait: { roe: 3 } } },
        { do: 'feed', n: 8, gift: { lily: 1 } },
      ], all: { av: 'fest-harvest', p: 1500 } },
    ] },
  { id: 'salmonrun', on: { md: [10, 8] }, tag: 'Autumn', name: 'The Salmon Run', fx: 'leaves', c: ['#5a1a10', '#e8783a'],
    blurb: 'The rivers are full of red. Sockeye Salmon fight their way home through Frostveil and Mistwillow, and every salmon and trout sells for half as much again.',
    parts: [
      { k: 'guest', fish: 'sockeye', at: ['mistwillow', 'frostveil', 'dragonmere'], p: 0.05 },
      { k: 'premium', fish: ['sockeye', 'salmon', 'trout', 'char', 'goldentrout', 'cherrysalmon'], x: 1.5 },
      { k: 'cup', fish: ['sockeye'], by: 'kg', prize: 'minor', name: 'The Heaviest Sockeye' },
      STD_TASKS,
    ] },
  { id: 'ocean', on: { md: [6, 8] }, tag: 'World Oceans Day', name: 'Ocean Week', fx: 'bubbles', c: ['#073b5c', '#5fd2e0'],
    blurb: 'A week for the sea. Sea Turtles have been seen off Sirensong, and the market pays a quarter more for anything from Coralspire or Sirensong.',
    parts: [
      { k: 'guest', fish: 'seaturtle', at: ['sirensong'], p: 0.015 },
      { k: 'premium', at: 'coralspire', x: 1.25 },
      { k: 'premium', at: 'sirensong', x: 1.25 },
      { k: 'cup', at: 'coralspire', by: 'pct', prize: 'minor', name: 'Biggest of Its Kind at Coralspire' },
      STD_TASKS,
    ] },
  { id: 'winterlights', on: { md: [12, 13] }, tag: 'Winter solstice', name: 'Winter Lights', fx: 'aurora', c: ['#0a1d3a', '#7ef0c2'],
    blurb: 'The nights are at their longest, and the aurora is so bright over Frostveil that the Aurora Trout have come up to look.',
    parts: [
      { k: 'guest', fish: 'auroratrout', at: ['frostveil', 'mistwillow'], p: 0.04 },
      { k: 'boost', what: 'shiny', x: 2, at: 'frostveil' },
      { k: 'cup', fish: ['auroratrout'], by: 'cm', prize: 'minor', name: 'The Longest Aurora Trout' },
      STD_TASKS,
    ] },
  // the four Grand Tournaments: the fish biggest for its kind, any kind, any water
  { id: 'grandwinter', on: { md: [1, 21] }, tag: 'Grand Tournament', name: 'The Winter Grand', fx: 'snow', c: ['#13284f', '#bfe3ff'],
    blurb: 'The first Grand Tournament of the year: whoever lands the fish biggest for its kind, of any kind, in any water, takes the Winter Grand.',
    parts: [{ k: 'cup', any: true, by: 'pct', prize: 'grand', av: 'grand-winter', name: 'The Winter Grand' }, { k: 'boost', what: 'xp', x: 1.2 }, STD_TASKS] },
  { id: 'grandspring', on: { md: [3, 12] }, tag: 'Grand Tournament', name: 'The Spring Grand', fx: 'petals', c: ['#1c4a2e', '#bdf0a8'],
    blurb: 'The Spring Grand: the fish biggest for its kind, of any kind, in any water. Every bite could be the one.',
    parts: [{ k: 'cup', any: true, by: 'pct', prize: 'grand', av: 'grand-spring', name: 'The Spring Grand' }, { k: 'sale', what: 'bait', off: 0.2 }, STD_TASKS] },
  { id: 'grandsummer', on: { md: [7, 15] }, tag: 'Grand Tournament', name: 'The Summer Grand', fx: 'sun', c: ['#0b4a6a', '#ffe08a'],
    blurb: 'High summer and the Summer Grand: the fish biggest for its kind, of any kind, in any water.',
    parts: [{ k: 'cup', any: true, by: 'pct', prize: 'grand', av: 'grand-summer', name: 'The Summer Grand' }, { k: 'boost', what: 'xp', x: 1.2 }, STD_TASKS] },
  { id: 'grandautumn', on: { md: [9, 25] }, tag: 'Grand Tournament', name: 'The Autumn Grand', fx: 'leaves', c: ['#4a1e0c', '#ffb46a'],
    blurb: 'The last Grand of the year: the fish biggest for its kind, of any kind, in any water.',
    parts: [{ k: 'cup', any: true, by: 'pct', prize: 'grand', av: 'grand-autumn', name: 'The Autumn Grand' }, { k: 'sale', what: 'bait', off: 0.2 }, STD_TASKS] },
];

/* The Lunar New Year's day (it follows the moon), year by year. */
const LUNAR_DAYS = {
  2025: [1, 29], 2026: [2, 17], 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11],
  2033: [1, 31], 2034: [2, 19], 2035: [2, 8], 2036: [1, 28], 2037: [2, 15], 2038: [2, 4], 2039: [1, 24], 2040: [2, 12],
  2041: [2, 1], 2042: [1, 22], 2043: [2, 10], 2044: [1, 30], 2045: [2, 17],
};

/* ================= The weeks of the year =================
   By week number: winter (1 to 9 and 49 to 53), spring (10 to 22), summer (23 to 35), autumn (36 to 48). */
const WEEKS = [
  // ---------- winter ----------
  { w: 1, id: 'frostfair', name: 'The Frost Fair', fx: 'snow', c: ['#1a3354', '#cfe6ff'],
    blurb: 'Stalls on the ice and hot chestnuts on the shore. The fair pays well for good cold-water fish.',
    parts: [
      { k: 'premium', fish: ['cod', 'herring', 'haddock', 'char', 'capelin', 'pollock'], x: 1.6 },
      { k: 'cup', fish: ['cod'], by: 'kg', prize: 'minor', name: 'The Fair Cod' },
      STD_TASKS,
    ] },
  { w: 2, id: 'icehole', name: 'The Ice-Hole Derby', fx: 'snow', c: ['#16304a', '#9fd4ff'],
    blurb: 'Every angler with a drill is out on the ice. The longest Pike of the week takes the derby.',
    parts: [
      { k: 'cup', fish: ['pike'], by: 'cm', prize: 'major', name: 'The Ice-Hole Derby' },
      { k: 'premium', fish: ['pike', 'zander', 'muskie', 'pickerel'], x: 1.5 },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['pike'], n: 3, gift: { p: 600 } },
        { do: 'catch', n: 25, gift: { p: 400 } },
        { do: 'perfect', n: 3, gift: { bait: { shrimp: 5 } } },
      ] },
    ] },
  { w: 3, id: 'aurora', name: 'Aurora Nights', fx: 'aurora', c: ['#081a33', '#6af0c8'],
    blurb: 'Green fire across the sky. Icefish have drifted south into Mistwillow, and every shimmering fish is twice as likely in Frostveil.',
    parts: [
      { k: 'guest', fish: 'icefish', at: ['mistwillow'], p: 0.025 },
      { k: 'boost', what: 'shiny', x: 2, at: 'frostveil' },
      { k: 'cup', fish: ['icefish'], by: 'cm', prize: 'minor', name: 'The Longest Icefish' },
      STD_TASKS,
    ] },
  { w: 4, id: 'hearth', name: 'Hearth and Hook', fx: 'embers', c: ['#3a1a0e', '#ffaa5a'],
    blurb: 'Weather for staying in by the fire. Hearty fish for the pot fetch more, and bait is a quarter off.',
    parts: [
      { k: 'premium', fish: ['catfish', 'carp', 'tench', 'bream', 'cod', 'haddock'], x: 1.5 },
      { k: 'sale', what: 'bait', off: 0.25 },
      { k: 'tasks', list: [
        { do: 'catch', bait: true, n: 10, gift: { p: 600 } },
        { do: 'feed', n: 6, gift: { p: 500 } },
        { do: 'sell', n: 10, gift: { bait: { roe: 3 } } },
      ] },
    ] },
  { w: 5, id: 'longnight', name: 'The Long Night', fx: 'stars', c: ['#0c1030', '#b8c4ff'],
    blurb: 'The sun barely rises, and the marsh lanterns burn all day. Experience comes a quarter faster.',
    parts: [
      { k: 'boost', what: 'xp', x: 1.25 },
      { k: 'cup', at: 'lanternfen', by: 'kg', prize: 'minor', name: 'The Heaviest Fish at Lanternfen' },
      STD_TASKS,
    ] },
  { w: 6, id: 'penguins', name: 'The Penguin Parade', fx: 'snow', c: ['#10243c', '#e8f4ff'],
    blurb: 'A colony of Emperor penguins is fishing the fjord, and a few have wandered down to Sirensong. Penguins are three times as likely in Frostveil.',
    parts: [
      { k: 'guest', fish: 'penguin', at: ['sirensong'], p: 0.012 },
      { k: 'guest', fish: 'penguin', at: ['frostveil'], p: 0.012 },
      { k: 'cup', fish: ['penguin'], by: 'cm', prize: 'major', name: 'The Tallest Penguin' },
      STD_TASKS,
    ] },
  { w: 7, id: 'snowmelt', name: 'Snowmelt Streams', fx: 'rain', c: ['#123e4a', '#a8e6e0'],
    blurb: 'The first melt runs cold and clear. Trout and char are worth more, and Golden Trout have come down to Lanternfen.',
    parts: [
      { k: 'guest', fish: 'goldentrout', at: ['lanternfen'], p: 0.03 },
      { k: 'premium', fish: ['trout', 'char', 'goldentrout', 'salmon'], x: 1.6 },
      { k: 'cup', fish: ['trout'], by: 'cm', prize: 'minor', name: 'The Longest Trout' },
      STD_TASKS,
    ] },
  { w: 8, id: 'marshlights', name: 'Marsh Lights', fx: 'motes', c: ['#0e2a24', '#c4ff8a'],
    blurb: 'Will-o\'-the-wisps over Lanternfen. Rare fish there bite half as often again.',
    parts: [
      { k: 'boost', what: 'odds', r: 'rare', x: 1.5, at: 'lanternfen' },
      { k: 'cup', fish: ['catfish'], by: 'kg', prize: 'minor', name: 'The Heaviest Catfish' },
      { k: 'tasks', list: [
        { do: 'catch', at: ['lanternfen'], n: 20, gift: { p: 500 } },
        { do: 'catch', at: ['lanternfen'], r: 'rare', n: 5, gift: { p: 700 } },
        { do: 'feed', n: 5, gift: { bait: { worm: 5 } } },
      ] },
    ] },
  { w: 9, id: 'thaw', name: 'The Thaw', fx: 'rain', c: ['#1d3a32', '#b8e8c8'],
    blurb: 'The ice gives way and the ponds wake up. Decorations are a fifth off for a spring tidy of your tanks.',
    parts: [
      { k: 'sale', what: 'decor', off: 0.2 },
      { k: 'premium', fish: ['crucian', 'roach', 'rudd', 'tench', 'bream', 'perch'], x: 1.5 },
      { k: 'tasks', list: [
        { do: 'feed', n: 8, gift: { p: 500 } },
        { do: 'keep', n: 3, gift: { p: 500 } },
        { do: 'decor', n: 1, gift: { bait: { shrimp: 5 } } },
      ] },
    ] },
  // ---------- spring ----------
  { w: 10, id: 'springtide', name: 'Spring Tide', fx: 'petals', c: ['#24503a', '#d8f5b0'],
    blurb: 'The highest tides of the year bring the fish in close. Experience comes a fifth faster.',
    parts: [
      { k: 'boost', what: 'xp', x: 1.2 },
      { k: 'cup', any: true, by: 'kg', at: 'mistwillow', prize: 'minor', name: 'The Heaviest Fish at Mistwillow' },
      STD_TASKS,
    ] },
  { w: 11, id: 'windyshores', name: 'Windy Shores', fx: 'bubbles', c: ['#0f3a54', '#a6e4ff'],
    blurb: 'A stiff sea breeze over Coralspire. Reef fish fetch a third more.',
    parts: [
      { k: 'premium', at: 'coralspire', x: 1.35 },
      { k: 'cup', fish: ['barracuda'], by: 'cm', prize: 'minor', name: 'The Longest Barracuda' },
      STD_TASKS,
    ] },
  { w: 12, id: 'equinox', name: 'The Equinox', fx: 'stars', c: ['#1b1f4a', '#f0e2a8'],
    blurb: 'Day and night in balance. Shimmering fish are half as likely again, and experience comes a fifth faster.',
    parts: [
      { k: 'boost', what: 'shiny', x: 1.5 },
      { k: 'boost', what: 'xp', x: 1.2 },
      { k: 'tasks', list: [
        { do: 'waters', n: 3, gift: { p: 600 } },
        { do: 'kinds', n: 12, gift: { p: 600 } },
        { do: 'catch', n: 30, gift: { bait: { shrimp: 5 } } },
      ] },
    ] },
  { w: 13, id: 'frogsong', name: 'Frogsong Marsh', fx: 'motes', c: ['#173a1e', '#b6f08a'],
    blurb: 'The frogs are singing in Lanternfen, and Axolotls have wandered in from Mistwillow. Mudskippers and Archerfish are worth double.',
    parts: [
      { k: 'guest', fish: 'axolotl', at: ['lanternfen'], p: 0.03 },
      { k: 'premium', fish: ['mudskipper', 'archerfish', 'axolotl'], x: 2 },
      { k: 'cup', fish: ['bowfin'], by: 'kg', prize: 'minor', name: 'The Heaviest Bowfin' },
      STD_TASKS,
    ] },
  { w: 14, id: 'showers', name: 'April Showers', fx: 'rain', c: ['#203448', '#b4d4f0'],
    blurb: 'Rain on the water brings the rare ones up: Rare fish bite a third more often everywhere. Moonlilies are a fifth off.',
    parts: [
      { k: 'boost', what: 'odds', r: 'rare', x: 1.33 },
      { k: 'sale', what: 'lily', off: 0.2 },
      STD_TASKS,
    ] },
  { w: 15, id: 'coralspawn', name: 'The Coral Spawning', fx: 'bubbles', c: ['#3a1c3e', '#ffb0d0'],
    blurb: 'One night a year the reef spawns all at once, and the water is full of pink snow. A good week for Moonlilies, and for reef fish at market.',
    parts: [
      { k: 'boost', what: 'bloom', x: 0.1 },
      { k: 'premium', fish: ['clownfish', 'tang', 'anthias', 'chromis', 'damsel', 'butterflyfish', 'wrasse', 'banggai'], x: 1.6 },
      { k: 'cup', fish: ['parrotfish'], by: 'cm', prize: 'minor', name: 'The Longest Parrotfish' },
      STD_TASKS,
    ] },
  { w: 16, id: 'koigala', name: 'The Koi Gala', fx: 'petals', c: ['#3a1612', '#ffcf9a'],
    blurb: 'Breeders from every water bring their best. Koi of every kind fetch double, and the longest takes the gala.',
    parts: [
      { k: 'premium', fish: ['koi', 'butterflykoi'], x: 2 },
      { k: 'cup', fish: ['koi', 'butterflykoi'], by: 'cm', prize: 'major', name: 'The Koi Gala' },
      { k: 'tasks', list: [
        { do: 'catch', fish: ['koi', 'butterflykoi'], what: 'Koi', n: 2, gift: { p: 800 } },
        { do: 'keep', n: 2, gift: { p: 500 } },
        { do: 'feed', n: 6, gift: { lily: 1 } },
      ] },
    ] },
  { w: 17, id: 'mayfly', name: 'The Mayfly Hatch', fx: 'motes', c: ['#203a24', '#f2f0b0'],
    blurb: 'Clouds of mayflies over every stream, and the fish go mad for them. River fish are worth half as much again.',
    parts: [
      { k: 'premium', fish: ['trout', 'char', 'dace', 'chub', 'rudd', 'bleak', 'orfe', 'goldentrout'], x: 1.5 },
      { k: 'cup', fish: ['trout'], by: 'kg', prize: 'minor', name: 'The Heaviest Trout' },
      STD_TASKS,
    ] },
  { w: 18, id: 'spawning', name: 'Spawning Runs', fx: 'bubbles', c: ['#183a3a', '#a8f0d8'],
    blurb: 'Everything in the water is pairing off. Moonlilies are likelier to bring new life all week.',
    parts: [
      { k: 'boost', what: 'bloom', x: 0.15 },
      { k: 'tasks', list: [
        { do: 'plant', n: 1, gift: { p: 800 } },
        { do: 'feed', n: 8, gift: { p: 600 } },
        { do: 'keep', n: 2, gift: { bait: { shrimp: 5 } } },
      ] },
      { k: 'cup', any: true, by: 'pct', prize: 'minor', name: 'Biggest of Its Kind' },
    ] },
  { w: 19, id: 'seafog', name: 'Sea Fog', fx: 'fog', c: ['#1e2c3a', '#c8d8e4'],
    blurb: 'A fog has rolled into Sirensong and will not lift. Something old is moving down there: Legendary fish bite half as often again.',
    parts: [
      { k: 'boost', what: 'odds', r: 'legendary', x: 1.5, at: 'sirensong' },
      { k: 'premium', fish: ['octopus', 'nautilus', 'conger', 'stargazer'], x: 1.5 },
      { k: 'cup', fish: ['conger'], by: 'kg', prize: 'minor', name: 'The Heaviest Conger' },
      STD_TASKS,
    ] },
  { w: 20, id: 'bluebell', name: 'Bluebell Banks', fx: 'petals', c: ['#1e2a5a', '#b8c6ff'],
    blurb: 'Bluebells to the water\'s edge at Mistwillow. Sunfish of every sort sell for more, and Bass are biting.',
    parts: [
      { k: 'premium', fish: ['bluegill', 'pumpkinseed', 'crappie', 'bass'], x: 1.7 },
      { k: 'cup', fish: ['bass'], by: 'kg', prize: 'minor', name: 'The Heaviest Bass' },
      STD_TASKS,
    ] },
  { w: 21, id: 'dragonboat', name: 'Dragon Boats', fx: 'lanterns', c: ['#4a1010', '#ffc860'],
    blurb: 'Drums across Dragonmere and painted boats racing the length of the lake. Dragonmere\'s fish fetch more, and Salamanders have been seen in Lanternfen.',
    parts: [
      { k: 'guest', fish: 'salamander', at: ['lanternfen'], p: 0.01 },
      { k: 'premium', at: 'dragonmere', x: 1.3 },
      { k: 'cup', fish: ['snakehead'], by: 'cm', prize: 'minor', name: 'The Longest Snakehead' },
      STD_TASKS,
    ] },
  { w: 22, id: 'littlefish', name: 'The Little Fish Festival', fx: 'bubbles', c: ['#103a4a', '#9ff0ff'],
    blurb: 'A week for the small and the bright. Tiny fish fetch three times as much, and the cup goes to the fish biggest for its kind.',
    parts: [
      { k: 'premium', fish: ['neon', 'guppy', 'minnow', 'medaka', 'killifish', 'danio', 'glowlight', 'whitecloud', 'bitterling', 'goby', 'blenny'], x: 3 },
      { k: 'cup', any: true, by: 'pct', prize: 'minor', name: 'Biggest of Its Kind' },
      { k: 'tasks', list: [
        { do: 'kinds', n: 15, gift: { p: 700 } },
        { do: 'catch', n: 30, gift: { p: 500 } },
        { do: 'sell', n: 10, gift: { bait: { shrimp: 5 } } },
      ] },
    ] },
  // ---------- summer ----------
  { w: 23, id: 'summerswim', name: 'Summer Swim', fx: 'sun', c: ['#0a4a6a', '#9fe8ff'],
    blurb: 'Warm water at last. Everyone is in, and experience comes a quarter faster.',
    parts: [
      { k: 'boost', what: 'xp', x: 1.25 },
      { k: 'cup', fish: ['tang', 'clownfish'], by: 'cm', prize: 'minor', name: 'The Longest Tang or Clownfish' },
      STD_TASKS,
    ] },
  { w: 24, id: 'reefrally', name: 'The Reef Rally', fx: 'bubbles', c: ['#0c3a5a', '#ffd88a'],
    blurb: 'Epic fish are rising all over Coralspire, half as often again.',
    parts: [
      { k: 'boost', what: 'odds', r: 'epic', x: 1.5, at: 'coralspire' },
      { k: 'cup', fish: ['emperorangel'], by: 'cm', prize: 'major', name: 'The Emperor\'s Cup' },
      STD_TASKS,
    ] },
  { w: 25, id: 'longlight', name: 'The Long Light', fx: 'sun', c: ['#3a2a0a', '#ffe8a0'],
    blurb: 'Evenings that never end, and fish that keep growing: every fish runs larger this week.',
    parts: [
      { k: 'boost', what: 'size', x: 1.25 },
      { k: 'cup', at: 'mistwillow', by: 'kg', prize: 'minor', name: 'The Heaviest Fish at Mistwillow' },
      STD_TASKS,
    ] },
  { w: 26, id: 'regatta', name: 'The Flying Fish Regatta', fx: 'sun', c: ['#0a3a6a', '#c8f0ff'],
    blurb: 'Flying fish skipping across every warm water. They fetch double, and the longest flight wins.',
    parts: [
      { k: 'guest', fish: 'flyingfish', at: ['mistwillow', 'sirensong'], p: 0.03 },
      { k: 'premium', fish: ['flyingfish'], x: 2 },
      { k: 'cup', fish: ['flyingfish'], by: 'cm', prize: 'minor', name: 'The Flying Fish Regatta' },
      STD_TASKS,
    ] },
  { w: 27, id: 'dolphindays', name: 'Dolphin Days', fx: 'bubbles', c: ['#0a3456', '#a8e8ff'],
    blurb: 'A pod of dolphins has followed the warm current into Sirensong Cove.',
    parts: [
      { k: 'guest', fish: 'dolphin', at: ['sirensong'], p: 0.015 },
      { k: 'cup', fish: ['dolphin'], by: 'kg', prize: 'major', name: 'The Dolphin Cup' },
      STD_TASKS,
    ] },
  { w: 28, id: 'tidepools', name: 'Tidepool Week', fx: 'sun', c: ['#2a3a2a', '#f0e0a0'],
    blurb: 'Low tides and warm rock pools full of little lives. The fish of the pools are worth double.',
    parts: [
      { k: 'premium', fish: ['blenny', 'goby', 'sculpin', 'lumpfish', 'garibaldi', 'mudskipper'], x: 2 },
      { k: 'tasks', list: [
        { do: 'kinds', n: 12, gift: { p: 700 } },
        { do: 'waters', n: 3, gift: { p: 500 } },
        { do: 'catch', n: 30, gift: { bait: { shrimp: 5 } } },
      ] },
      { k: 'cup', fish: ['lumpfish'], by: 'kg', prize: 'minor', name: 'The Heaviest Lumpfish' },
    ] },
  { w: 29, id: 'heatwave', name: 'Heatwave', fx: 'sun', c: ['#4a2008', '#ffc070'],
    blurb: 'Too hot to think. The fish shimmer in the haze: shimmering fish half as likely again, and bait a third off.',
    parts: [
      { k: 'boost', what: 'shiny', x: 1.5 },
      { k: 'sale', what: 'bait', off: 0.33 },
      STD_TASKS,
    ] },
  { w: 30, id: 'glowweek', name: 'Glow Week', fx: 'motes', c: ['#0a1a2a', '#8affd8'],
    blurb: 'Every glowing thing in the water is worth double, and the marsh is lit up like a fair.',
    parts: [
      { k: 'premium', fish: ['lanternfish', 'glowlight', 'neon', 'hatchetfish', 'fireflysquid', 'electriceel', 'anglerfish', 'pondjelly'], x: 2 },
      { k: 'cup', fish: ['electriceel'], by: 'cm', prize: 'minor', name: 'The Longest Electric Eel' },
      STD_TASKS,
    ] },
  { w: 31, id: 'manta', name: 'The Manta Migration', fx: 'bubbles', c: ['#082a4a', '#9fd8ff'],
    blurb: 'Great rays gliding past Sirensong on their way north, wingtip to wingtip.',
    parts: [
      { k: 'guest', fish: 'mantaray', at: ['sirensong'], p: 0.015 },
      { k: 'cup', fish: ['mantaray'], by: 'cm', prize: 'major', name: 'The Widest Manta' },
      STD_TASKS,
    ] },
  { w: 32, id: 'perseids', name: 'The Perseids', fx: 'stars', c: ['#0a0e2a', '#e8eaff'],
    blurb: 'Shooting stars every night. Make a wish: shimmering fish are two and a half times as likely all week.',
    parts: [
      { k: 'boost', what: 'shiny', x: 2.5 },
      { k: 'premium', shiny: true, x: 1.25 },
      { k: 'tasks', list: [
        { do: 'catch', shiny: true, n: 1, gift: { lily: 1 } },
        { do: 'catch', n: 40, gift: { p: 600 } },
        { do: 'perfect', n: 5, gift: { bait: { roe: 3 } } },
      ] },
    ] },
  { w: 33, id: 'sunfish', name: 'Sunfish Sightings', fx: 'sun', c: ['#0a3a5a', '#d0f0ff'],
    blurb: 'Ocean Sunfish basking at the surface of Coralspire, enormous and unbothered.',
    parts: [
      { k: 'guest', fish: 'molamola', at: ['coralspire'], p: 0.012 },
      { k: 'cup', fish: ['molamola'], by: 'kg', prize: 'major', name: 'The Heaviest Sunfish' },
      STD_TASKS,
    ] },
  { w: 34, id: 'sandcastles', name: 'Sandcastle Week', fx: 'sun', c: ['#4a3a1a', '#ffe6b0'],
    blurb: 'Buckets and spades. Decorations are a quarter off, and a well-kept tank is worth showing off.',
    parts: [
      { k: 'sale', what: 'decor', off: 0.25 },
      { k: 'tasks', list: [
        { do: 'decor', n: 1, gift: { p: 800 } },
        { do: 'feed', n: 8, gift: { p: 500 } },
        { do: 'friend', n: 1, gift: { sticker: 'starfish', p: 400 } },
      ] },
      { k: 'cup', any: true, by: 'pct', prize: 'minor', name: 'Biggest of Its Kind' },
    ] },
  { w: 35, id: 'lull', name: 'The Late Summer Lull', fx: 'motes', c: ['#2a2a1a', '#f0e0a8'],
    blurb: 'Slow, golden days. Experience comes a third faster for anyone still on the water.',
    parts: [
      { k: 'boost', what: 'xp', x: 1.33 },
      STD_TASKS,
    ] },
  // ---------- autumn ----------
  { w: 36, id: 'backtoriver', name: 'Back to the River', fx: 'leaves', c: ['#3a2410', '#f0b878'],
    blurb: 'The salmon are gathering at the river mouths. Salmon and trout sell for half as much again.',
    parts: [
      { k: 'premium', fish: ['salmon', 'trout', 'char', 'sockeye'], x: 1.5 },
      { k: 'cup', fish: ['salmon'], by: 'cm', prize: 'minor', name: 'The Longest Salmon' },
      STD_TASKS,
    ] },
  { w: 37, id: 'mistymornings', name: 'Misty Mornings', fx: 'fog', c: ['#2a3034', '#dce6ea'],
    blurb: 'Mist so thick at Mistwillow you can hardly see your float. Epic fish bite half as often again there.',
    parts: [
      { k: 'boost', what: 'odds', r: 'epic', x: 1.5, at: 'mistwillow' },
      { k: 'cup', fish: ['catfish'], by: 'kg', prize: 'minor', name: 'The Heaviest Catfish' },
      STD_TASKS,
    ] },
  { w: 38, id: 'redfair', name: 'The Red Fair', fx: 'leaves', c: ['#4a0e0e', '#ff9a7a'],
    blurb: 'Apples, rosehips and red fish. Anything red-scaled sells for more.',
    parts: [
      { k: 'premium', fish: ['redfish', 'snapper', 'garibaldi', 'rudd', 'goldfish', 'tilapia', 'sockeye'], x: 1.6 },
      { k: 'cup', fish: ['snapper'], by: 'kg', prize: 'minor', name: 'The Heaviest Snapper' },
      STD_TASKS,
    ] },
  { w: 39, id: 'equinoxtides', name: 'The Equinox Tides', fx: 'stars', c: ['#1a1a40', '#ffd8a0'],
    blurb: 'Day and night in balance again. Shimmering fish half as likely again, and a fifth more experience.',
    parts: [
      { k: 'boost', what: 'shiny', x: 1.5 },
      { k: 'boost', what: 'xp', x: 1.2 },
      STD_TASKS,
    ] },
  { w: 40, id: 'leaffall', name: 'Leaf Fall', fx: 'leaves', c: ['#3a2008', '#ffb050'],
    blurb: 'Leaves on every pond. Perch and Zander are on the feed and fetch more.',
    parts: [
      { k: 'premium', fish: ['bream', 'rudd', 'perch', 'zander', 'roach'], x: 1.5 },
      { k: 'cup', fish: ['zander'], by: 'cm', prize: 'minor', name: 'The Longest Zander' },
      STD_TASKS,
    ] },
  { w: 41, id: 'sturgeon', name: 'The Great Sturgeon Hunt', fx: 'leaves', c: ['#22303a', '#c8d8e0'],
    blurb: 'The old giants are moving through the fjord before the ice comes. The heaviest Sturgeon takes the cup.',
    parts: [
      { k: 'cup', fish: ['sturgeon'], by: 'kg', prize: 'major', name: 'The Great Sturgeon Hunt' },
      { k: 'premium', fish: ['sturgeon', 'paddlefish'], x: 1.5 },
      STD_TASKS,
    ] },
  { w: 42, id: 'embers', name: 'Ember Week', fx: 'embers', c: ['#3a0a0a', '#ff7a3a'],
    blurb: 'The crimson moon hangs low over Dragonmere. Legendary fish there bite half as often again.',
    parts: [
      { k: 'boost', what: 'odds', r: 'legendary', x: 1.5, at: 'dragonmere' },
      { k: 'cup', fish: ['salamander'], by: 'cm', prize: 'minor', name: 'The Longest Salamander' },
      STD_TASKS,
    ] },
  { w: 43, id: 'eelseason', name: 'Eel Season', fx: 'rain', c: ['#1a2a20', '#a8d8b0'],
    blurb: 'Dark, wet nights, and the eels are on the move. Every eel fetches double.',
    parts: [
      { k: 'premium', fish: ['eel', 'moray', 'conger', 'ribboneel', 'electriceel', 'loach'], x: 2 },
      { k: 'cup', fish: ['eel'], by: 'cm', prize: 'minor', name: 'The Longest Eel' },
      STD_TASKS,
    ] },
  { w: 44, id: 'bonfire', name: 'Bonfire Night', fx: 'fireworks', c: ['#1a0e1e', '#ffb04a'],
    blurb: 'Bonfires on the beach and fireworks over the water. Bait is a quarter off, and a quarter more experience.',
    parts: [
      { k: 'sale', what: 'bait', off: 0.25 },
      { k: 'boost', what: 'xp', x: 1.25 },
      { k: 'cup', any: true, by: 'pct', prize: 'minor', name: 'Biggest of Its Kind' },
      STD_TASKS,
    ] },
  { w: 45, id: 'huntersmoon', name: "The Hunter's Moon", fx: 'stars', c: ['#1a1430', '#ffc89a'],
    blurb: 'A bright moon for night fishing. The Muskie, the fish of ten thousand casts, is on the prowl.',
    parts: [
      { k: 'cup', fish: ['muskie'], by: 'kg', prize: 'major', name: "The Hunter's Moon" },
      { k: 'boost', what: 'odds', r: 'rare', x: 1.3, at: 'mistwillow' },
      STD_TASKS,
    ] },
  { w: 46, id: 'deepwater', name: 'Deep Water', fx: 'fog', c: ['#0a1a2a', '#8ab8d8'],
    blurb: 'Autumn storms stir the deep at Sirensong, and the oldest fish come up. Legendary fish there bite half as often again.',
    parts: [
      { k: 'boost', what: 'odds', r: 'legendary', x: 1.5, at: 'sirensong' },
      { k: 'cup', fish: ['coelacanth'], by: 'kg', prize: 'major', name: 'The Living Fossil' },
      STD_TASKS,
    ] },
  { w: 47, id: 'gratitude', name: 'The Week of Thanks', fx: 'leaves', c: ['#3a240e', '#f0c080'],
    blurb: 'A week to look after each other. Feed your fish, visit your friends, and the gifts are generous.',
    parts: [
      { k: 'boost', what: 'bloom', x: 0.1 },
      { k: 'tasks', list: [
        { do: 'feed', n: 10, gift: { lily: 1 } },
        { do: 'friend', n: 2, gift: { p: 800 } },
        { do: 'gift', n: 1, gift: { p: 800 } },
        { do: 'tide', n: 5, gift: { bait: { roe: 3 } } },
      ] },
    ] },
  { w: 48, id: 'firstfrost', name: 'First Frost', fx: 'snow', c: ['#14283a', '#c8e0f0'],
    blurb: 'White on the reeds in the morning. Frostveil fish sell for more as the fjord begins to freeze.',
    parts: [
      { k: 'premium', at: 'frostveil', x: 1.35 },
      { k: 'cup', fish: ['halibut'], by: 'cm', prize: 'minor', name: 'The Longest Halibut' },
      STD_TASKS,
    ] },
  // ---------- winter ----------
  { w: 49, id: 'advent', name: 'Advent Lights', fx: 'lanterns', c: ['#2a0e1a', '#ffd080'],
    blurb: 'A candle in the window for every night until Christmas. Come back each day: this week\'s tasks reward the daily tides.',
    parts: [
      { k: 'tasks', list: [
        { do: 'tide', n: 5, gift: { lily: 1 } },
        { do: 'catch', n: 30, gift: { p: 600 } },
        { do: 'feed', n: 7, gift: { p: 600 } },
      ] },
      { k: 'premium', fish: ['goldfish', 'redfish', 'garibaldi', 'clownfish'], x: 1.5 },
      { k: 'cup', fish: ['carp'], by: 'kg', prize: 'minor', name: 'The Christmas Carp' },
    ] },
  { w: 50, id: 'frozenlake', name: 'The Frozen Lake Derby', fx: 'snow', c: ['#10283e', '#d8ecff'],
    blurb: 'The lake has frozen hard enough to hold the whole village. Every fish runs a little larger, and the heaviest Pike takes the derby.',
    parts: [
      { k: 'cup', fish: ['pike'], by: 'kg', prize: 'major', name: 'The Frozen Lake Derby' },
      { k: 'boost', what: 'size', x: 1.15 },
      STD_TASKS,
    ] },
  { w: 51, id: 'snowglobe', name: 'Snow Globe Week', fx: 'snow', c: ['#1a2a4a', '#ffffff'],
    blurb: 'Snow falling slowly on every water, as if someone shook the world. Decorations a quarter off for presents, and shimmering fish half as likely again.',
    parts: [
      { k: 'sale', what: 'decor', off: 0.25 },
      { k: 'boost', what: 'shiny', x: 1.5 },
      STD_TASKS,
    ] },
  { w: 52, id: 'holly', name: 'Holly and Ice', fx: 'snow', c: ['#0e2a1a', '#e85a4a'],
    blurb: 'Red berries on the holly and ice on the jetty. Red and green fish fetch more.',
    parts: [
      { k: 'premium', fish: ['redfish', 'snapper', 'garibaldi', 'char', 'tench', 'pike'], x: 1.5 },
      { k: 'cup', fish: ['char'], by: 'cm', prize: 'minor', name: 'The Longest Char' },
      STD_TASKS,
    ] },
  { w: 53, id: 'lastlight', name: "The Old Year's Last Light", fx: 'stars', c: ['#0e0e24', '#f0d890'],
    blurb: 'A week that only comes some years. Half as much experience again, to see the old year out.',
    parts: [
      { k: 'boost', what: 'xp', x: 1.5 },
      STD_TASKS,
    ] },
];
