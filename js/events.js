/* Tidesong — the weekly events: the engine (what is on now, what it does to the game, the week's
   tasks and their gifts, and the tournaments). The calendar itself is js/events-data.js; the screens
   (the week's card, the button under the menu, the Lodge's Events page) are js/festival.js.

   A week runs from Monday 00:00 UTC to the next. Its event is the holiday that falls in it, or else
   the ordinary event for its week number (see js/events-data.js). An event's parts can run all week or
   on some days of it (a weekend cup, say).

   What an event does, while it is on (each hook is asked by the game as it goes):
   - guest(loc, bait): whether this bite is the week's visiting fish (game.js, as a bite is rolled)
   - weights(loc, w): the rarities' bite weights with the week's odds boosts (game.js)
   - mod('xp' | 'shiny' | 'size'): how much more experience, how much likelier a shimmer, how much
     larger the fish run (game.js and data.js), at the water you are at
   - bloom(): what a Moonlily planted now gains (tank.js)
   - sale(rec): what the market pays for a fish now (its value, times a premium on it this week)
   - cost(kind, price): a market price, less any sale on that kind of thing (shop.js)

   The week's tasks count what you do from the moment the week begins (a catch, a meal, a Moonlily
   planted...; see note() and caught()), and each pays its gift the moment it is done, with a larger
   one for doing them all. Progress is kept in the save under the week, and starts again the next.

   Tournaments. A cup's entry is your best fish of the week that fits it (the heaviest, the longest, or
   the biggest for its kind: how far between the smallest and the largest its kind grows). Signed in, it
   goes up to the cloud, cups/{week}-{n}/e/{uid} (an angler name, an avatar, the figure and the fish;
   firestore.rules checks its shape and lets only its owner write it, at most every 20 seconds), so the
   standings show everyone's. Once the week is over, the game reads where you finished: the top three
   win the cup's prizes, and everyone who took part a small gift for it. Without an account your best
   is kept and measured all the same, and the Lodge shows where it would stand.

   save.events: { wk (the week the tasks below belong to), ev (its event), t ({ [part]: { c: counts,
   g: gifts given, s: sets (waters, kinds), all } }), seen (the last week whose card you have seen),
   cups ({ [key]: { val, id, kg, cm, v, at, sent } }), tries (the same, for an event being tried out from
   the console, never sent), res ({ [key]: { rank, n, top, gifts } }),
   show (results not yet shown), avs (event avatars earned), hist ([{ wk, ev, rank }]) }.
   game.js hands init() an api object. */
'use strict';
const Events = (() => {
  let api = null, shift = 0, forced = null;
  const DAY = 864e5, WEEK = 7 * DAY;
  const fmt = n => Math.round(n).toLocaleString('en-US');

  /* ================= Weeks ================= */
  const now = () => Date.now() + shift;
  // the Monday 00:00 UTC on or before a moment
  function weekStart(ms) {
    const d = new Date(ms), day = (d.getUTCDay() + 6) % 7;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - day * DAY;
  }
  // its ISO 8601 year and number (the week holding the year's first Thursday is week 1)
  function isoWeek(ms) {
    const ws = weekStart(ms), y = new Date(ws + 3 * DAY).getUTCFullYear();
    return { y, n: Math.round((ws - weekStart(Date.UTC(y, 0, 4))) / WEEK) + 1 };
  }
  const pad = n => String(n).padStart(2, '0');
  const weekId = ms => { const { y, n } = isoWeek(ms); return `${y}-W${pad(n)}`; };
  // a week's start from its id
  function idStart(id) {
    const m = /^(\d{4})-W(\d{2})$/.exec(id || '');
    return m ? weekStart(Date.UTC(+m[1], 0, 4)) + (+m[2] - 1) * WEEK : NaN;
  }

  /* ================= The calendar ================= */
  // Easter Sunday (the Gregorian reckoning, as Gauss and Butcher set it out)
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, month - 1, day);
  }
  function dateOf(H, y) {
    if (H.on === 'easter') return easter(y);
    if (H.on === 'lunar') { const L = LUNAR_DAYS[y] || [2, 5]; return Date.UTC(y, L[0] - 1, L[1]); }
    return Date.UTC(y, H.on.md[0] - 1, H.on.md[1]);
  }
  /* The holidays around a year, each in its week: Map of week start → holiday. In order of precedence,
     each takes the week its date falls in; one whose week is taken moves on a week. */
  const placedBy = new Map();
  function placed(y) {
    if (placedBy.has(y)) return placedBy.get(y);
    const all = [];
    for (const yy of [y - 1, y, y + 1]) HOLIDAYS.forEach((H, i) => all.push({ H, i, at: dateOf(H, yy) }));
    all.sort((a, b) => a.i - b.i || a.at - b.at);
    const M = new Map();
    for (const o of all) { let ws = weekStart(o.at); while (M.has(ws)) ws += WEEK; M.set(ws, o.H); }
    placedBy.set(y, M);
    return M;
  }
  // a week's entry: its holiday, or the ordinary one for its number (taking turns by year)
  function entryAt(ms) {
    const ws = weekStart(ms), { y, n } = isoWeek(ws);
    if (forced && ws === weekStart(now())) return forced;
    const P = placed(y);
    if (P.has(ws)) return P.get(ws);
    let list = WEEKS.filter(e => e.w === n);
    if (!list.length) list = WEEKS.filter(e => e.w === Math.min(52, n));
    return list.length ? list[y % list.length] : WEEKS[0];
  }
  const byId = id => HOLIDAYS.find(e => e.id === id) || WEEKS.find(e => e.id === id) || null;

  /* An event as it falls in a week: its entry, its week, and each part with the moments it runs. */
  const cache = new Map();
  function at(ms) {
    const ws = weekStart(ms), e = entryAt(ws), key = `${ws}|${e.id}`;
    if (cache.has(key)) return cache.get(key);
    const wk = weekId(ws);
    const parts = e.parts.map((p, i) => {
      const d = p.d || [0, 6];
      return Object.assign({}, p, { i, key: `${wk}-${i}`, from: ws + d[0] * DAY, to: ws + (d[1] + 1) * DAY });
    });
    const o = { e, id: e.id, wk, start: ws, end: ws + WEEK, parts, holiday: HOLIDAYS.includes(e) };
    if (cache.size > 40) cache.clear();
    cache.set(key, o);
    return o;
  }
  const current = () => at(now());
  const live = p => { const t = now(); return t >= p.from && t < p.to; };
  const active = (k, E = current()) => E.parts.filter(p => p.k === k && live(p));
  // the weeks to come (n of them) and the ones just gone
  const upcoming = n => Array.from({ length: n }, (_, i) => at(weekStart(now()) + (i + 1) * WEEK));
  const past = n => Array.from({ length: n }, (_, i) => at(weekStart(now()) - (i + 1) * WEEK));

  /* ================= What an event does ================= */
  const here = () => (api ? api.loc() : null);
  const atWater = (p, loc) => !p.at || p.at === '*' || (Array.isArray(p.at) ? p.at.includes(loc) : p.at === loc);
  const tierOf = id => (SPECIES[id] ? RARITIES[SPECIES[id].rarity].tier : 0);

  // whether this bite is a guest (its id), rolled once per bite
  function guest(loc, baitId) {
    if (!api) return null;
    for (const p of active('guest')) {
      if (!SPECIES[p.fish] || !atWater(p, loc)) continue;
      const b = BAITS[baitId], boost = b && b.boost[SPECIES[p.fish].rarity] ? b.boost[SPECIES[p.fish].rarity] : 1;
      if (Math.random() < p.p * boost) return p.fish;
    }
    return null;
  }
  // the guests at a water now (for the map and the Lodge)
  const guestsAt = loc => active('guest').filter(p => SPECIES[p.fish] && atWater(p, loc));
  // rarity weights, with the week's odds boosts
  function weights(loc, w) {
    const B = active('boost').filter(p => p.what === 'odds' && atWater(p, loc));
    if (!B.length) return w;
    const out = Object.assign({}, w);
    for (const p of B) if (out[p.r] != null) out[p.r] *= p.x;
    return out;
  }
  // xp, shiny, size: the product of the week's boosts at the water you are at
  function mod(what, loc = here()) {
    let x = 1;
    for (const p of active('boost')) if (p.what === what && atWater(p, loc)) x *= p.x;
    return x;
  }
  // a Moonlily planted now: its chance of new life gains `add`, and twins are `twins` times as likely
  function bloom() {
    let add = 0;
    for (const p of active('boost')) if (p.what === 'bloom') add += p.x;
    return { add, twins: add > 0 ? 2 : 1 };
  }
  // whether a premium takes in a fish
  function covers(p, rec) {
    if (!rec || !SPECIES[rec.id]) return false;
    if (p.fish) return p.fish.includes(rec.id);
    if (p.shiny) return !!rec.v;
    if (p.r) return tierOf(rec.id) >= RARITIES[p.r].tier;
    if (p.at) { const L = LOCATIONS.find(l => l.id === p.at); const t = L && L.fish[SPECIES[rec.id].rarity]; return !!(t && t[rec.id]); }
    return false;
  }
  // the week's premium on a fish (the best that applies), or null
  function premium(rec) {
    let best = null;
    for (const p of active('premium')) if (covers(p, rec) && (!best || p.x > best.x)) best = p;
    return best;
  }
  const sale = rec => { const p = premium(rec); return Math.max(1, Math.round((rec.value || 0) * (p ? p.x : 1))); };
  // a fish's premium, as a little tag beside its price (in the week's colour)
  const tag = rec => { const p = premium(rec); return p ? `<em class="ev-x" style="--ev:${current().e.c[1]}" title="${current().e.name}: the market pays ×${p.x} this week">×${p.x}</em>` : ''; };
  // the share off a kind of thing in the market (bait, decor, lily, gear, sticker, tank)
  function off(kind) {
    let o = 0;
    for (const p of active('sale')) if (p.what === kind) o = Math.max(o, p.off);
    return o;
  }
  const cost = (kind, price) => { const o = off(kind); return o ? Math.max(1, Math.round((price * (1 - o)) / 5) * 5) : price; };

  /* ================= The save ================= */
  function st() {
    const s = api.getSave();
    if (!s.events || typeof s.events !== 'object') s.events = {};
    const o = s.events;
    if (!o.cups || typeof o.cups !== 'object') o.cups = {};
    if (!o.res || typeof o.res !== 'object') o.res = {};
    if (!Array.isArray(o.avs)) o.avs = [];
    if (!Array.isArray(o.show)) o.show = [];
    if (!Array.isArray(o.hist)) o.hist = [];
    const E = current();
    // a new week: its tasks start from nothing
    if (o.wk !== E.wk || o.ev !== E.id) {
      if (o.wk && o.ev) { o.hist.push({ wk: o.wk, ev: o.ev, done: doneCount(o) }); if (o.hist.length > 60) o.hist.splice(0, o.hist.length - 60); }
      o.wk = E.wk; o.ev = E.id; o.t = {};
    }
    if (!o.t || typeof o.t !== 'object') o.t = {};
    return o;
  }
  const doneCount = o => Object.values(o.t || {}).reduce((a, T) => a + (T.g || []).filter(Boolean).length, 0);

  /* ================= Gifts ================= */
  // the finest water reached, whose richness scales the pearls from tasks (as the daily tides do)
  function scale() {
    const lv = api.level();
    let best = LOCATIONS[0];
    for (const L of LOCATIONS) if (L.level <= lv) best = L;
    return TIDE_SCALE[best.id] || 1;
  }
  const pearlsOf = (g, scaled) => (g && g.p ? (scaled ? Math.round((g.p * scale()) / 10) * 10 : g.p) : 0);
  function giftWords(g, scaled, short) {
    const out = [];
    const p = pearlsOf(g, scaled);
    if (p) out.push(`${fmt(p)} Moonpearls`);
    if (g.lily) out.push(g.lily === 1 ? 'a Moonlily' : `${g.lily} Moonlilies`);
    if (g.bait) for (const k in g.bait) out.push(`${g.bait[k]} ${BAITS[k] ? BAITS[k].name : k}`);
    if (g.deco && typeof Deco !== 'undefined' && Deco.DEF[g.deco]) out.push(`a ${Deco.DEF[g.deco].name}`);
    if (g.sticker && typeof Stickers !== 'undefined' && Stickers.DEF[g.sticker]) out.push(`a ${Stickers.DEF[g.sticker].name} sticker`);
    if (g.av && !short) out.push(`the ${avName(g.av)} avatar`);
    else if (g.av) out.push('an avatar');
    return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out[out.length - 1]}` : out[0] || '';
  }
  const avName = id => (typeof Avatars !== 'undefined' && Avatars.name ? Avatars.name(id) : id);
  function give(g, scaled) {
    const s = api.getSave(), o = st();
    const p = pearlsOf(g, scaled);
    if (p) { s.pearls += p; s.stats.events = (s.stats.events || 0) + p; }
    if (g.lily) s.moonlilies = (s.moonlilies || 0) + g.lily;
    if (g.bait) for (const k in g.bait) if (BAITS[k]) s.bait[k] = (s.bait[k] || 0) + g.bait[k];
    if (g.deco && typeof Tank !== 'undefined' && Deco.DEF[g.deco]) Tank.addDecor(g.deco);
    if (g.sticker && typeof Stickers !== 'undefined' && Stickers.DEF[g.sticker]) { s.stickers = s.stickers || {}; s.stickers[g.sticker] = (s.stickers[g.sticker] || 0) + 1; }
    if (g.av && !o.avs.includes(g.av)) o.avs.push(g.av);
    return p;
  }

  /* ================= The week's tasks ================= */
  const TASK_WORDS = {
    catch: (T, n) => {
      const what = T.what ? T.what : T.fish ? (T.fish.length === 1 ? SPECIES[T.fish[0]].name : T.fish.length <= 3 ? T.fish.map(id => SPECIES[id].name).join(' or ') : 'of the week\'s fish')
        : T.shiny ? (n === 1 ? 'shimmering fish' : 'shimmering fish') : T.r ? `${RARITIES[T.r].name} fish${T.r === 'legendary' || T.r === 'extreme' ? '' : ' or rarer'}` : 'fish';
      const where = T.at ? ` at ${T.at.map(id => LOCATIONS.find(l => l.id === id).name.split(' ')[0]).join(' or ')}` : '';
      const how = T.bait ? ' on bait' : T.big ? ` at least ${Math.round(T.big * 100)}% of full size` : '';
      return n === 1 && T.fish && T.fish.length === 1 ? `Catch a ${what}${where}${how}` : `Catch ${n === 1 ? 'a' : n} ${what}${where}${how}`;
    },
    perfect: (T, n) => `Make ${n === 1 ? 'a perfect catch' : `${n} perfect catches`}`,
    feed: (T, n) => `Feed your fish ${n === 1 ? 'once' : `${n} times`}`,
    plant: (T, n) => (n === 1 ? 'Plant a Moonlily' : `Plant ${n} Moonlilies`),
    sell: (T, n) => `Sell ${n} fish`,
    keep: (T, n) => (n === 1 ? 'Keep a fish in your aquarium' : `Keep ${n} fish in your aquarium`),
    tide: (T, n) => `Gather the daily tide ${n === 1 ? 'once' : `on ${n} days`}`,
    waters: (T, n) => `Catch a fish in ${n} different waters`,
    kinds: (T, n) => `Catch ${n} different kinds of fish`,
    friend: (T, n) => (n === 1 ? "Feed a friend's fish" : `Feed friends' fish ${n} times`),
    gift: (T, n) => (n === 1 ? 'Send a friend a gift' : `Send ${n} gifts to friends`),
    decor: (T, n) => (n === 1 ? 'Buy a decoration' : `Buy ${n} decorations`),
  };
  const taskText = T => (TASK_WORDS[T.do] || (() => T.do))(T, T.n);
  // the week's task lists, with how far each has come
  function tasks(E = current()) {
    const o = E.wk === current().wk ? st() : null;
    return E.parts.filter(p => p.k === 'tasks').map(p => {
      const T = o && o.t[p.i];
      const list = p.list.map((S, j) => {
        const have = Math.min(S.n, T ? T.c[j] || 0 : 0);
        return Object.assign({}, S, { j, have, done: have >= S.n, text: taskText(S), gift: S.gift });
      });
      return { part: p, list, all: p.all || null, allDone: !!(T && T.all), done: list.filter(x => x.done).length, live: live(p) };
    });
  }
  // something happened that a task may count
  function bump(what, test, by = 1, setVal) {
    if (!api) return;
    const o = st(), E = current(), done = [];
    for (const p of E.parts) {
      if (p.k !== 'tasks' || !live(p)) continue;
      const T = o.t[p.i] || (o.t[p.i] = { c: [], g: [], s: [], all: false });
      p.list.forEach((S, j) => {
        if (S.do !== what || (test && !test(S))) return;
        if ((T.c[j] || 0) >= S.n) return;
        if (setVal !== undefined) {
          const set = T.s[j] || (T.s[j] = []);
          if (set.includes(setVal)) return;
          set.push(setVal);
          T.c[j] = set.length;
        } else T.c[j] = (T.c[j] || 0) + by;
        if (T.c[j] >= S.n && !T.g[j]) {
          T.g[j] = true;
          const p2 = give(S.gift || {}, true);
          done.push({ text: taskText(S), gift: S.gift || {}, pearls: p2 });
        }
      });
      if (p.all && !T.all && p.list.every((S, j) => (T.c[j] || 0) >= S.n)) {
        T.all = true;
        give(p.all, true);
        done.push({ text: 'Every task this week', gift: p.all, all: true });
      }
    }
    if (done.length) {
      api.persist();
      api.refresh();
      for (const d of done) api.taskDone(d);
    }
  }
  // from Badges.note: the things tasks count, besides catches
  function note(kind, v = {}) {
    if (!api) return;
    switch (kind) {
      case 'perfect': bump('perfect'); break;
      case 'meal': bump('feed'); break;
      case 'plant': bump('plant'); break;
      case 'sale': bump('sell', null, v.n || 1); break;
      case 'keep': case 'keepBred': bump('keep'); break;
      case 'tide': bump('tide'); break;
      case 'friendfed': bump('friend'); break;
      case 'giftsent': bump('gift'); break;
      case 'decorBuy': bump('decor'); break;
      default: break;
    }
  }

  /* ================= Catches: tasks, and tournament entries ================= */
  // what a fish scores in a cup (by weight, length, or how big for its kind, as a percentage)
  function scoreOf(p, fish) {
    if (p.by === 'kg') return fish.kg;
    if (p.by === 'cm') return fish.cm;
    const sp = SPECIES[fish.id], u = v => Math.max(0, Math.min(1, v));
    const kgU = u((fish.kg - sp.kg[0]) / (sp.kg[1] - sp.kg[0])), cmU = u((fish.cm - sp.cm[0]) / (sp.cm[1] - sp.cm[0]));
    return Math.round(((kgU + cmU) / 2) * 100000) / 1000;
  }
  const fits = (p, fish, loc) => (p.fish ? p.fish.includes(fish.id) : true) && (p.at ? atWater({ at: p.at }, loc) : true) && !!SPECIES[fish.id];
  function caught(fish, ctx) {
    if (!api) return;
    const loc = ctx.loc, tier = tierOf(fish.id);
    bump('catch', S => (!S.fish || S.fish.includes(fish.id)) && (!S.at || S.at.includes(loc)) && (!S.r || tier >= RARITIES[S.r].tier)
      && (!S.big || (fish.size || 0) >= S.big) && (!S.shiny || !!fish.v) && (!S.bait || !!ctx.bait));
    bump('waters', null, 1, loc);
    bump('kinds', null, 1, fish.id);
    // the week's cups (an event being tried out keeps its own, apart: see trying())
    const o = st(), box = trying() ? (o.tries = o.tries && typeof o.tries === 'object' ? o.tries : {}) : o.cups;
    for (const p of active('cup')) {
      if (!fits(p, fish, loc)) continue;
      const val = scoreOf(p, fish), prev = best(p.key);
      if (prev && prev.val >= val) continue;
      box[p.key] = { val, id: fish.id, kg: fish.kg, cm: fish.cm, v: fish.v || 0, at: now(), sent: prev && !trying() ? prev.sent || 0 : 0, wk: current().wk, ev: current().id };
      api.persist();
      api.cupBest({ part: p, val, prev: prev ? prev.val : null, fish });
      send();
    }
  }

  /* ================= Tournaments in the cloud ================= */
  const signedIn = () => typeof Sync !== 'undefined' && !!Sync.uid;
  /* Trying an event out from the console (Tidesong.event(), Tidesong.eventShift()): its cups are measured
     as you fish, in save.events.tries, apart from your real entries, and never go to the cloud, so a try
     can't land in a real cup (the cups are numbered by week, so a tried event's cup would otherwise be
     sent as this week's). They are cleared on going back to the calendar. */
  const trying = () => !!forced || !!shift;
  const hidden = () => typeof Board !== 'undefined' && Board.angler && Board.angler.hidden;
  let sendT = 0, sentAt = 0, sending = null;
  /* How long after a cup closes its results are read: long enough for the last entries to reach the
     cloud (a best caught in the cup's last seconds waits up to 21 seconds to be sent, and a device's
     clock may be a little behind), short enough that the podium doesn't keep anyone waiting. */
  const WAIT = 2 * 60e3;
  const fails = new Map(); // results that couldn't be read this session: key → times tried
  // send any entry the cloud hasn't had (at most every 21 seconds, as the rules allow); a best caught
  // before a cup closed may still go up in the moments after, until its results are read
  function send() {
    clearTimeout(sendT);
    if (!api || trying() || !signedIn() || hidden() || sending) return;
    const o = st(), t = now();
    const due = Object.keys(o.cups).map(cupPart).filter(p => p && !o.res[p.key] && best(p.key) && best(p.key).val > (best(p.key).sent || 0) && t < p.to + WAIT - 20e3);
    if (!due.length) return;
    const wait = 21000 - (Date.now() - sentAt);
    if (wait > 0) { sendT = setTimeout(send, wait + 50); return; }
    sending = (async () => {
      try {
        const C = await Sync.cups();
        if (!C) return;
        for (const p of due) {
          const B = best(p.key);
          /* firestore.rules caps each figure at 1000; a record past that still enters, at the cap */
          const cap = x => Math.min(1000, Math.max(0, +x || 0));
          const d = { v: 1, name: Board.angler.name, val: cap(B.val), id: B.id, kg: cap(B.kg), cm: cap(B.cm), sh: Math.min(3, B.v || 0) };
          const av = Avatars.forCloud();
          if (av) d.av = av;
          sentAt = Date.now();
          await Avatars.write(d, x => C.put(p.key, Sync.uid, x));
          B.sent = B.val;
          api.persist();
          if (due.length > 1) { sending = null; sendT = setTimeout(send, 21050); return; }
        }
      } catch (e) {
        sendT = setTimeout(send, 60000);
      } finally { sending = null; }
    })();
  }
  /* The standings of a cup: the top n, how many took part, and your place (or where your best would
     stand, if it isn't in the cloud). Cached for a little while. */
  const standCache = new Map();
  async function standings(key, n = 10, fresh = false) {
    const c = standCache.get(key);
    if (c && !fresh && Date.now() - c.at < 45000) return c;
    const C = typeof Sync !== 'undefined' ? await Sync.cups().catch(() => null) : null;
    if (!C) return null;
    const o = st(), mine = best(key);
    const [top, count] = await Promise.all([C.top(key, n), C.count(key)]);
    let rank = 0, inCloud = false;
    if (mine) {
      const me = signedIn() ? top.find(r => r.uid === Sync.uid) : null;
      inCloud = !!me || (signedIn() && !!mine.sent);
      const v = me ? me.val : mine.val;
      rank = (await C.above(key, v)) + 1;
    }
    const out = { key, top, count, rank, inCloud, at: Date.now() };
    standCache.set(key, out);
    return out;
  }

  /* The cups you entered that have closed and wait for their results: [{ key, part, due (when the
     results are read), how: 'in' (your best is in the cloud, or still goes up before then), 'signin'
     (it is, but you've signed out since: signing in reads your result), 'out' (it never reached the
     cloud: signed out, or kept off the standings) or 'wait' (the game is starting, and the cloud hasn't
     yet said whether you're signed in) }]. */
  function closed() {
    if (!api || trying()) return [];
    const o = st(), t = now();
    return Object.keys(o.cups).filter(k => !o.res[k] && cupEnd(k) <= t).map(k => ({ key: k, part: cupPart(k), B: best(k) }))
      .filter(x => x.part && x.B).map(x => ({ key: x.key, part: x.part, due: x.part.to + WAIT, tries: fails.get(x.key) || 0,
        how: signedIn() ? (x.B.sent || !hidden() ? 'in' : 'out') : typeof Sync !== 'undefined' && Sync.known === false ? 'wait' : x.B.sent ? 'signin' : 'out' }));
  }
  // as each cup you entered closes, say so (once a session), and read its results the moment they're due
  const told = new Set();
  let dueT = 0;
  function watch() {
    if (!api) return;
    const list = closed(), t = now();
    for (const x of list) {
      if (told.has(x.key) || x.how === 'wait') continue;
      told.add(x.key);
      // (once its results are due, the results card says it all; this is for the wait, or what to do)
      if (t < x.due || (x.how !== 'in' && t < x.due + 3 * DAY)) api.cupClosed({ part: x.part, key: x.key, due: x.due, how: x.how });
    }
    // the next moment one is due: a closed cup's results, or a cup still open closing
    const o = st();
    const next = Object.keys(o.cups).filter(k => !o.res[k]).map(k => { const e = cupEnd(k); return t < e ? e : e + WAIT; }).filter(m => m > t).sort((a, b) => a - b)[0];
    clearTimeout(dueT);
    if (next && next - t < 3600e3) dueT = setTimeout(() => { watch(); settle(); send(); }, next - t + 1500);
  }

  /* After a week: where you finished in each cup you entered, and the prizes. Read two minutes after
     the cup closes (so the last entries are in), and again every half a minute if the cloud can't be
     reached; a failure that lasts is reported (js/report.js), never just dropped. */
  /* Whether you entered is the cloud's to say, not this device's: a device whose save hadn't caught up
     with the one that sent the entry would think it never went. So signed in, the cloud is asked; and a
     result already put down as "not entered in the cloud" is looked at again, once a session. */
  let settling = null;
  const rechecked = new Set();
  function settle() {
    // (never on a clock moved from the console: a try must not close a real cup early and pay it out)
    if (!api || settling || trying()) return settling;
    const o = st(), t = now();
    const keys = Object.keys(o.cups).filter(k => cupEnd(k) + WAIT < t && (!o.res[k] || (o.res[k].local && signedIn() && !rechecked.has(k))));
    if (!keys.length) return null;
    settling = (async () => {
      let changed = false;
      const local = (key, B) => { if (!o.res[key]) { o.res[key] = { rank: 0, local: true, val: B.val }; changed = true; } };
      for (const key of keys) {
        const B = best(key), part = cupPart(key);
        if (!part || !B) { if (!o.res[key]) { o.res[key] = { rank: 0, gone: true }; changed = true; } continue; }
        if (!signedIn()) { if (!B.sent) local(key, B); continue; }
        if (o.res[key]) rechecked.add(key);
        let step = 'the cloud';
        try {
          const C = await Sync.cups();
          if (!C) { failed(key, new Error('The cloud cups are not available'), step); continue; }
          step = 'your entry';
          const me = await C.get(key, Sync.uid);
          if (!me && !B.sent) { local(key, B); continue; }
          const v = me ? me.val : B.sent;
          step = 'the standings';
          const [above, count, top] = await Promise.all([C.above(key, v), C.count(key), C.top(key, 3)]);
          step = 'the prizes';
          const rank = above + 1, P = PRIZES[part.prize] || PRIZES.minor;
          const gifts = [P.entry];
          if (rank <= 3) { gifts.push(P.places[rank - 1]); if (part.av) gifts.push({ av: part.av }); }
          for (const g of gifts) give(g, false);
          o.res[key] = { rank, n: count, val: v, top: top.map(r => ({ name: r.name, av: r.av, val: r.val, id: r.id, uid: r.uid })), gifts };
          o.show.push(key);
          const h = o.hist.find(x => x.wk === key.slice(0, 8));
          if (h) h.rank = rank;
          fails.delete(key);
          changed = true;
        } catch (e) { failed(key, e, step); }
      }
      // keep only the last few weeks' entries
      for (const k of Object.keys(o.cups)) if (o.res[k] && cupEnd(k) < t - 6 * WEEK) { delete o.cups[k]; }
      for (const k of Object.keys(o.res)) if (cupEnd(k) < t - 26 * WEEK) delete o.res[k];
      if (changed) { api.persist(); api.refresh(); api.results(); }
    })().finally(() => { settling = null; });
    return settling;
  }
  // a result that couldn't be read: tried again in half a minute; reported once it has failed three
  // times running (a moment offline is not worth a report)
  function failed(key, e, step) {
    const n = (fails.get(key) || 0) + 1;
    fails.set(key, n);
    if (n === 3 && typeof Report !== 'undefined') Report.error('tournament results', e, { cup: key, step, online: navigator.onLine, signedIn: signedIn() });
  }
  // a cup's part and end, from its key (2026-W52-2)
  /* Your best in a cup, if it was made for the event that week holds (a week's cups are numbered by
     their place in its event, so an entry kept from an event tried out with Tidesong.event() is not
     carried into another's cup). */
  function best(key) {
    const o = st(), B = (trying() && o.tries && o.tries[key]) || o.cups[key];
    if (!B) return null;
    if (B.ev) { const ws = idStart(key.slice(0, 8)); if (Number.isFinite(ws) && at(ws).id !== B.ev) return null; }
    return B;
  }
  function cupPart(key) {
    const ws = idStart(key.slice(0, 8));
    if (!Number.isFinite(ws)) return null;
    const E = at(ws), p = E.parts[+key.slice(9)];
    return p && p.k === 'cup' ? p : null;
  }
  const cupEnd = key => { const p = cupPart(key); return p ? p.to : idStart(key.slice(0, 8)) + WEEK; };
  const cupName = p => p.name || `${p.by === 'kg' ? 'The heaviest' : p.by === 'cm' ? 'The longest' : 'The biggest for its kind'}${p.fish ? ` ${p.fish.map(id => SPECIES[id].name).join(' or ')}` : ''}`;

  // back on the calendar: what was caught in a try is let go
  function untry() { const o = st(); if (!trying() && o.tries) { delete o.tries; api.persist(); } }

  /* ================= Setup ================= */
  function init(a) {
    api = a;
    st();
    // the week turns over while you play: a fresh card at the next calm moment
    setInterval(() => { if (!api) return; const o = st(); if (o.wk !== current().wk) api.refresh(); watch(); settle(); send(); }, 30000);
    setTimeout(() => { watch(); settle(); send(); }, 4000);
    if (typeof Sync !== 'undefined' && Sync.onChange) Sync.onChange(() => setTimeout(() => { watch(); settle(); send(); }, 1500));
    // (a timer may sleep while the game is put away: look again as it comes back)
    document.addEventListener('visibilitychange', () => { if (!document.hidden && api) setTimeout(() => { watch(); settle(); send(); }, 800); });
  }

  return {
    init, now, weekStart, weekId, idStart, isoWeek, at, current, upcoming, past, entryAt, byId, live, active,
    guest, guestsAt, weights, mod, bloom, premium, sale, tag, off, cost, covers,
    tasks, taskText, note, caught, giftWords, pearlsOf, scoreOf, cupName, cupPart,
    standings, settle, send, best, closed, WAIT,
    get state() { return api ? st() : null; },
    // tests and the dev tools: bring an entry on now, or move the clock
    _force(id) { forced = id ? byId(id) : null; cache.clear(); if (api) { untry(); api.refresh(); } return forced ? forced.id : null; },
    _shift(ms) { shift = ms; cache.clear(); if (api) { untry(); api.refresh(); } return weekId(now()); },
    _placed: placed,
  };
})();
