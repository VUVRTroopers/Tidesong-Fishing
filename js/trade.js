/* Tidesong — trading between anglers: the engine of the Lodge Marketplace (js/market.js is what you see).

   An offer is what you give for what you ask (up to eight things each side): Moonpearls, bait,
   Moonlilies, gear, decorations and fish. A fish you ask for can be described rather than named: any
   fish, a kind, a rarity, shimmering or a particular shimmer form, or one particular fish from a
   friend's aquarium. An offer is open to everyone (on the Marketplace board) or meant for one friend,
   for one, three or seven days. You can have twenty out at once.

   Setting aside. What you give leaves your things the moment you post (the fish swim off to wait in
   the Lodge), so an offer can be accepted while you are away and you always have what it promised. Take
   it down, or let it run out, or have it declined, and everything comes back. The angler who accepts
   pays straight away, with exactly what it asks for (the cloud's rules check that: firestore.rules),
   and has what it gives at once; you collect what they paid the next time your game looks (at once,
   if you are playing).

   The cloud keeps the offers (trades/{uid}_{slot}); each device keeps, in the save (save.trade), what it
   has set aside and what it is waiting for:
   - mine: { [id]: an offer of yours in the cloud: its nonce n, version ver, what it gives (give) and
     the fish behind them (keep), what it asks (want), who it is for (to, tn), days (d), when (c), note,
     re (the offer it answers), w (written: the cloud has it), ed (a change on its way) }
   - pend: { [id]: an offer you are accepting: what you paid (pay, keep), what it gives (give), the
     token you took it with (tk), and st 'try' (on its way) or 'got' (you have its things) }
   - fin: { [id]: n } offers you have been paid for, still to be marked collected in the cloud
   - done: { 'id:n': when } every offer finished here, so none is ever counted twice
   - log: the latest trades, newest first, for the Marketplace's history (new ones glow)
   - seen: { 'id:n': 1 } offers meant for you that you have looked at

   Every decision that settles something (a missing offer means it is yours again; a taken one means
   you are paid) is made from what the cloud says now, never from a copy on this device, and only while
   this device's save is the account's latest (Sync.steady). Each step that could be cut short (a closed
   tab, a dropped connection) is written down before it starts, so the next look finishes it, the same
   way whichever moment it stopped at. A save from another device that never saw an offer (it was made
   on this one) settles it in the same way when it meets it. */
'use strict';
const Trade = (() => {
  const SLOTS = 20, MAX = 8, DAYS = [1, 3, 7], NOTE_MAX = 120, LOG_MAX = 60, DONE_KEEP = 120 * 864e5, DAY = 864e5;
  // (a finished offer the other angler hasn't come back for is cleared after this, so it never holds a slot)
  const CLEAR_DONE = 3 * DAY + 60e3;
  let api = null, be = null, uid = null, busy = false, again = false, tickT = 0, everyT = 0, ready = false;
  let stops = [], boardStop = null, boardWant = 0;
  const inflight = new Set();
  const live = { board: [], boardAt: 0, to: [], f: [], by: [], fAt: 0, toAt: 0, byAt: 0 };
  const subs = new Set();
  const emit = () => { for (const f of subs) { try { f(); } catch (e) { /* theirs */ } } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const token = () => Array.from({ length: 12 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
  const key = d => `${d.id}:${d.n}`;
  const born = d => d.c || Date.now();
  const ends = d => born(d) + (DAYS.includes(d.d) ? d.d : 3) * DAY;
  const expired = (d, now = Date.now()) => d.st === 'open' && now >= ends(d);

  /* ================= The save ================= */
  function st() {
    const s = api.getSave();
    if (!s.trade || typeof s.trade !== 'object') s.trade = {};
    const T = s.trade;
    for (const k of ['mine', 'pend', 'fin', 'done', 'seen']) if (!T[k] || typeof T[k] !== 'object' || Array.isArray(T[k])) T[k] = {};
    if (!Array.isArray(T.log)) T.log = [];
    return T;
  }
  function tidy() {
    const T = st(), now = Date.now(), cur = new Set(live.to.map(key));
    for (const k in T.done) if (now - T.done[k] > DONE_KEEP) delete T.done[k];
    for (const k in T.seen) if (!cur.has(k) && !T.done[k]) delete T.seen[k];
  }
  const dot = () => { if (typeof Social !== 'undefined') Social.dot(); };
  /* A trade's settling is the angler's own change wherever it happens, even on a copy of the game left
     open that nobody is using (js/sync.js sends only those by themselves): what it collects or pays
     back is settled in the cloud's offer at the same moment, so no other device will do it again, and
     it has to reach the account. */
  const mine = () => { try { if (typeof Sync !== 'undefined') Sync.changed(true); } catch (e) { /* no cloud */ } };
  const save = () => { api.persist(); mine(); if (api.refresh) api.refresh(); emit(); dot(); };
  function logIt(e) {
    const T = st();
    T.log.unshift(Object.assign({ at: Date.now(), new: 1 }, e));
    if (T.log.length > LOG_MAX) T.log.length = LOG_MAX;
  }

  /* ================= Things, and what they are worth =================
     An item: { k: 'p', n } Moonpearls; { k: 'b', id, n } bait; { k: 'l', n } Moonlilies; { k: 'g', s, id, sc? }
     a piece of gear (s: rods, bobbers or lines; sc: 1 when it is scuffed, and worth its price less the cost of
     repairing it, Gear.WEAR); { k: 'd', id, n } decorations; { k: 'f', ... } a fish,
     all of it; { k: 'fs', i, r, sh, u?, kg?, cm? } a fish asked for. Each is worth what the Market asks
     for it (a fish: what it sells for), so both sides of an offer can be weighed in Moonpearls. */
  const RAR = id => (SPECIES[id] || {}).rarity || 'common';
  // the species of the fish among some lists of things (for the badges: a trade with a fish of the hidden
  // water in it counts for nothing below the level it opens at, see heldBack in js/data.js)
  const fishIds = (...lists) => lists.flat().filter(it => it && it.k === 'f' && SPECIES[it.i]).map(it => it.i);
  const gearOf = (s, id) => ((Gear.CATALOG[s] || []).find(g => g.id === id)) || null;
  const KIND = { rods: 'rod', bobbers: 'bobber', lines: 'line' };
  const WORTH = {};
  for (const id in SPECIES) { const r = SPECIES[id].rarity; (WORTH[r] = WORTH[r] || []).push(SPECIES[id].worth || 1); }
  const avgWorth = r => { const w = WORTH[r] || [1]; return w.reduce((a, b) => a + b, 0) / w.length; };
  const shMult = (r, v) => (v ? ((SHIMMER.mult[r] || [1, 4])[v] || (SHIMMER.mult[r] || [1, 4])[1]) : 1);
  // a fish asked for: what one like it usually sells for (a particular fish: just what it sells for)
  function estimate(it) {
    const v = it.sh === 9 ? 1 : it.sh | 0;
    if (it.i && SPECIES[it.i]) {
      const sp = SPECIES[it.i];
      if (it.u && it.kg && it.cm) return fishValue(it.i, it.kg, it.cm, Math.min(v, formsOf(it.i)));
      return fishValue(it.i, (sp.kg[0] + sp.kg[1]) / 2, (sp.cm[0] + sp.cm[1]) / 2, Math.min(v, formsOf(it.i)));
    }
    const r = it.r || 'common';
    return Math.max(1, Math.round(VALUE[r] * avgWorth(r) * 1.05 * shMult(r, v)));
  }
  function worth(it) {
    if (!it) return 0;
    switch (it.k) {
      case 'p': return it.n;
      case 'b': return BAITS[it.id] ? Math.round(BAITS[it.id].price / BAITS[it.id].pack * it.n) : 0;
      case 'l': return LILY.price * it.n;
      case 'g': { const g = gearOf(it.s, it.id); return g ? g.price - (it.sc ? Gear.repairPrice(g) : 0) : 0; }
      case 'd': return Deco.DEF[it.id] ? Deco.DEF[it.id].price * it.n : 0;
      case 'f': return SPECIES[it.i] ? fishValue(it.i, it.kg, it.cm, it.v | 0) : 0;
      case 'fs': return estimate(it);
    }
    return 0;
  }
  const total = xs => (xs || []).reduce((a, it) => a + worth(it), 0);
  // what a thing is worth arriving here: a piece of gear you have already comes as Moonpearls, half its worth
  // (so gear can't be turned back into its full price by passing it to someone who has one)
  const DUP = 0.5;
  const dupe = it => !!it && it.k === 'g' && ownsGear(it.s, it.id);
  const worthIn = it => (dupe(it) ? Math.floor(worth(it) * DUP) : worth(it));
  const totalIn = xs => (xs || []).reduce((a, it) => a + worthIn(it), 0);
  // (a fish described, not named, is an estimate)
  const rough = xs => (xs || []).some(it => it.k === 'fs' && !it.u);
  const weight = kg => (kg < 1 ? `${Math.max(1, Math.round(kg * 1000))} g` : `${kg < 10 ? kg.toFixed(2) : kg.toFixed(1)} kg`);
  const formName = (id, v) => (v && SPECIES[id] && typeof FishGL !== 'undefined' ? FishGL.formName(id, Math.min(v, formsOf(id))) : '');
  // what an item is, in words: { name, sub, shimmer } (and how many, for a count shown apart)
  function describe(it) {
    switch (it.k) {
      case 'p': return { name: `${fmt(it.n)} Moonpearl${it.n === 1 ? '' : 's'}`, sub: 'Moonpearls' };
      case 'b': { const B = BAITS[it.id]; return { name: `${B ? B.name : 'Bait'} ×${it.n}`, sub: 'Bait' }; }
      case 'l': return { name: it.n === 1 ? 'A Moonlily' : `${it.n} Moonlilies`, sub: 'For a mated pair' };
      case 'g': { const g = gearOf(it.s, it.id); return { name: g ? g.name : 'Gear', sub: g ? `${Gear.TIERS[g.tier].name} ${KIND[it.s]}${it.sc ? ' · scuffed' : ''}` : '', scuffed: !!it.sc }; }
      case 'd': { const D = Deco.DEF[it.id]; return { name: `${D ? D.name : 'Decoration'}${it.n > 1 ? ` ×${it.n}` : ''}`, sub: 'Decoration' }; }
      case 'f': {
        const sp = SPECIES[it.i], bits = [weight(it.kg), `${it.cm} cm`];
        if (it.gen) bits.push(`bred, generation ${it.gen}`);
        if (!it.v && (it.known || it.tell)) bits.push('carries shimmer');
        return { name: sp ? sp.name : 'Fish', sub: `${RARITIES[RAR(it.i)].name} · ${bits.join(' · ')}`, shimmer: formName(it.i, it.v), rarity: RAR(it.i) };
      }
      case 'fs': {
        const sp = it.i && SPECIES[it.i], r = it.i ? RAR(it.i) : it.r;
        const sh = it.sh === 9 ? 'any shimmer' : it.sh ? (sp ? formName(it.i, it.sh) : `shimmer form ${it.sh}`) : '';
        if (it.u && sp) return { name: sp.name, sub: `${RARITIES[r].name}${it.kg ? ` · ${weight(it.kg)} · ${it.cm} cm` : ''}`, shimmer: it.sh ? formName(it.i, it.sh) : '', rarity: r, one: true };
        const name = sp ? sp.name : r ? `Any ${RARITIES[r].name} fish` : 'Any fish';
        return { name, sub: `${r ? `${RARITIES[r].name} · ` : ''}${sh ? (it.sh === 9 ? 'shimmering, any form' : `${sh} shimmer`) : 'any size'}`, shimmer: sh, rarity: r || '', any: true };
      }
    }
    return { name: '?', sub: '' };
  }
  // a few words for a list of things ("Koi, Carp and 4,500 Moonpearls")
  function words(xs) {
    const n = (xs || []).map(it => describe(it).name);
    if (n.length <= 1) return n[0] || 'nothing';
    if (n.length <= 3) return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
    return `${n.slice(0, 2).join(', ')} and ${n.length - 2} more`;
  }

  /* ================= Your things ================= */
  const S = () => api.getSave();
  // one of your fish, as it travels in an offer
  function fishItem(r) {
    const g = r.g && Array.isArray(r.g.a) ? r.g : { s: 0.5, a: [r.v | 0, r.v | 0] };
    const it = { k: 'f', i: r.id, r: RAR(r.id), kg: r.kg, cm: r.cm, v: r.v | 0, u: r.uid, s: Math.round(clamp(+g.s || 0, 0, 1) * 1000) / 1000, a: [g.a[0] | 0, g.a[1] | 0] };
    if (r.gen) it.gen = r.gen | 0;
    if (r.tell) it.tell = 1;
    if (r.known) it.known = 1;
    return it;
  }
  // a fish that has come from another angler: checked over (it came from the cloud), and given a place
  function newRec(it, from) {
    const s = S(), sp = SPECIES[it.i], forms = formsOf(it.i);
    const kg = clamp(+it.kg || sp.kg[0], sp.kg[0], sp.kg[1]), cm = clamp(+it.cm || sp.cm[0], sp.cm[0], sp.cm[1]);
    const al = x => { x = x | 0; return x >= 0 && x <= forms ? x : 0; };
    let a = Array.isArray(it.a) ? [al(it.a[0]), al(it.a[1])] : [0, 0];
    const v = clamp(it.v | 0, 0, forms);
    if (shimmerOf(a) !== v) a = v ? [v, v] : [a[0], 0];
    const prized = RARITIES[sp.rarity].tier >= 3 || !!v;
    const r = { uid: s.uid++, id: it.i, kg, cm, value: fishValue(it.i, kg, cm, v), at: Date.now(), fav: prized, seen: false, t: -1, g: { s: clamp(+it.s || 0.5, 0, 1), a }, v };
    if (it.gen) r.gen = clamp(it.gen | 0, 1, 999);
    if (it.tell) r.tell = 1;
    if (it.known) r.known = 1;
    if (from) r.tf = String(from).slice(0, 20);
    return r;
  }
  const decoCount = id => ((S().tank && S().tank.decos) || []).filter(d => d.id === id).length;
  const ownsGear = (s, id) => (S().owned[s] || []).includes(id);
  const level = () => (api.level ? api.level() : 1);
  /* Tank places kept for your offers. A fish you offer leaves its tank, but its place stays kept for it
     while the offer is open (and so do places for the fish an offer asks for): however the offer ends,
     taken (the fish it asks for arrive) or not (its own fish come back), they have somewhere to swim, and a
     catch kept meanwhile can't take their room. Each offer keeps the larger of the two; an offer you are
     accepting whose answer hasn't come keeps the same for its two sides. */
  const fishOf = xs => (xs || []).filter(it => it.k === 'f').length;
  const asksFish = xs => (xs || []).filter(it => it.k === 'fs').length;
  function held(except) {
    const T = st();
    let n = 0;
    for (const id in T.mine) {
      if (id === except) continue;
      const m = T.mine[id], e = m.ed;
      n += Math.max(fishOf(m.give) + (e ? fishOf(e.add) : 0), asksFish(m.want), e ? asksFish(e.want) : 0);
    }
    for (const id in T.pend) { const p = T.pend[id]; if (p.st === 'try') n += Math.max(fishOf(p.pay), fishOf(p.give)); }
    return n;
  }
  // room for more fish (young waiting in the nursery, and places kept for offers but `except`, count as taken)
  const room = except => api.cap() - S().net.length - Tank.nursery().length - held(except);
  // the best piece of a kind you have (what goes on when the one you used is traded away)
  function bestGear(kind) {
    const own = S().owned[kind] || [];
    const list = Gear.CATALOG[kind].filter(g => own.includes(g.id) && (!g.level || level() >= g.level)).sort((a, b) => b.tier - a.tier);
    return (list[0] || Gear.CATALOG[kind][0]).id;
  }
  const getSaveFish = u => (u == null ? null : S().net.find(r => r.uid === +u) || null);
  // everything you could put in an offer
  function stock() {
    const s = S(), decos = {};
    for (const d of (s.tank && s.tank.decos) || []) if (Deco.DEF[d.id]) decos[d.id] = (decos[d.id] || 0) + 1;
    const gear = [];
    for (const kind of ['rods', 'bobbers', 'lines']) for (const g of Gear.CATALOG[kind]) if (g.tier > 0 && ownsGear(kind, g.id)) gear.push({ s: kind, g, on: s.equip[Gear.SLOT[kind]] === g.id, sc: Gear.isScuffed(s, kind, g.id) });
    return { pearls: s.pearls || 0, bait: Object.assign({ worm: 0, shrimp: 0, roe: 0 }, s.bait), lilies: s.moonlilies || 0, gear, decos, fish: s.net.slice() };
  }
  // the same things added up (fish by their number)
  function tally(xs) {
    const t = { p: 0, b: {}, l: 0, g: new Set(), d: {}, f: new Set() };
    for (const it of xs || []) {
      if (it.k === 'p') t.p += it.n; else if (it.k === 'b') t.b[it.id] = (t.b[it.id] || 0) + it.n; else if (it.k === 'l') t.l += it.n;
      else if (it.k === 'g') t.g.add(`${it.s}:${it.id}:${it.sc ? 1 : 0}`); else if (it.k === 'd') t.d[it.id] = (t.d[it.id] || 0) + it.n; else if (it.k === 'f') t.f.add(it.u);
    }
    return t;
  }
  // what of xs you don't have (as items, with how many short), counting `extra` as yours too (an offer of
  // yours about to be taken down gives its things back first)
  function lack(xs, extra = []) {
    const s = S(), need = tally(xs), plus = tally(extra), out = [];
    if (need.p > (s.pearls || 0) + plus.p) out.push({ k: 'p', n: need.p - (s.pearls || 0) - plus.p });
    for (const id in need.b) { const have = (s.bait[id] || 0) + (plus.b[id] || 0); if (need.b[id] > have) out.push({ k: 'b', id, n: need.b[id] - have }); }
    if (need.l > (s.moonlilies || 0) + plus.l) out.push({ k: 'l', n: need.l - (s.moonlilies || 0) - plus.l });
    for (const g of need.g) {
      if (plus.g.has(g)) continue;
      const [k, id, c] = g.split(':'), it = c === '1' ? { k: 'g', s: k, id, sc: 1 } : { k: 'g', s: k, id };
      // (a piece goes as it is: a scuffed one can't go as new until it is repaired, and one asked for
      // scuffed is one you have scuffed)
      if (!ownsGear(k, id)) out.push(it);
      else if (Gear.isScuffed(s, k, id) !== !!it.sc) out.push(Object.assign(it, it.sc ? { fixed: 1 } : { worn: 1 }));
    }
    for (const id in need.d) { const have = decoCount(id) + (plus.d[id] || 0); if (need.d[id] > have) out.push({ k: 'd', id, n: need.d[id] - have }); }
    for (const it of xs || []) if (it.k === 'f' && !plus.f.has(it.u)) {
      const r = s.net.find(x => x.uid === it.u);
      if (!r || r.id !== it.i) out.push(Object.assign({}, it, { gone: 1 }));
      else if (Tank.tradeBlock(it.u)) out.push(Object.assign({}, it, { lily: 1 }));
    }
    return out;
  }
  // set aside (or pay): it leaves your things; returns what is needed to put it back exactly
  function takeOut(xs) {
    const s = S(), keep = { f: {}, g: {} };
    for (const it of xs) switch (it.k) {
      case 'p': s.pearls = Math.max(0, (s.pearls || 0) - it.n); break;
      case 'b': s.bait[it.id] = Math.max(0, (s.bait[it.id] || 0) - it.n); if (s.equip.bait === it.id && !(s.bait[it.id] > 0)) s.equip.bait = null; break;
      case 'l': s.moonlilies = Math.max(0, (s.moonlilies || 0) - it.n); break;
      case 'g': {
        const own = s.owned[it.s] || [], i = own.indexOf(it.id), slot = Gear.SLOT[it.s];
        if (i >= 0) own.splice(i, 1);
        Gear.setScuffed(s, it.s, it.id, false);
        if (s.equip[slot] === it.id) { keep.g[it.id] = 1; s.equip[slot] = bestGear(it.s); }
        break;
      }
      case 'd': Tank.takeDecos(it.id, it.n); break;
      case 'f': { const r = Tank.partFish(it.u); if (r) keep.f[it.u] = JSON.parse(JSON.stringify(r)); break; }
    }
    return keep;
  }
  // set-aside things coming back to you, as they were
  function putBack(xs, keep = {}) {
    const s = S();
    for (const it of xs) switch (it.k) {
      case 'p': s.pearls = (s.pearls || 0) + it.n; break;
      case 'b': s.bait[it.id] = (s.bait[it.id] || 0) + it.n; break;
      case 'l': s.moonlilies = (s.moonlilies || 0) + it.n; break;
      case 'g': {
        if (!ownsGear(it.s, it.id)) { s.owned[it.s].push(it.id); Gear.setScuffed(s, it.s, it.id, !!it.sc); }
        if (keep.g && keep.g[it.id]) s.equip[Gear.SLOT[it.s]] = it.id;
        break;
      }
      case 'd': for (let k = 0; k < it.n; k++) Tank.addDecor(it.id); break;
      case 'f': {
        // (into a tank with room: its place was kept; should there be none, it waits at the Lodge, js/tank.js)
        const r = keep.f && keep.f[it.u], same = x => r && x.uid === r.uid, there = r && (s.net.find(same) || Tank.waiting().find(same));
        if (r && !there) Tank.admitFish(Object.assign({}, r));
        // (back already, it isn't back twice; a different fish with its number, from a save since replaced,
        // leaves it a new number)
        else if (SPECIES[it.i] && (!r || there.id !== r.id || there.kg !== r.kg)) Tank.admitFish(newRec(it, null));
        break;
      }
    }
  }
  // things from another angler arriving: a piece of gear you have already brings half its worth instead (its
  // price, less a repair if it came scuffed, halved: DUP); a scuffed one stays scuffed until you repair it.
  // Says what came (got: such a piece as its Moonpearls) and anything worth a word (notes)
  function receive(xs, from) {
    const s = S(), notes = [], got = [];
    let back = 0;
    for (const it of xs) {
      let kept = true;
      switch (it.k) {
        case 'p': s.pearls = (s.pearls || 0) + it.n; break;
        case 'b': if (BAITS[it.id]) { s.bait[it.id] = (s.bait[it.id] || 0) + it.n; if (!s.equip.bait) s.equip.bait = it.id; } break;
        case 'l': s.moonlilies = (s.moonlilies || 0) + it.n; break;
        case 'g': {
          const g = gearOf(it.s, it.id);
          if (!g) break;
          if (ownsGear(it.s, it.id)) { const n = worthIn(it); s.pearls = (s.pearls || 0) + n; back += n; kept = false; notes.push(`You had ${g.name} already, so half its worth came instead.`); break; }
          s.owned[it.s].push(it.id);
          if (it.sc && Gear.wears(g)) { Gear.setScuffed(s, it.s, it.id, true); notes.push(`${g.name} came scuffed: repair it at the Market.`); }
          const slot = Gear.SLOT[it.s], cur = gearOf(it.s, s.equip[slot]);
          if ((!cur || g.tier > cur.tier) && (!g.level || level() >= g.level)) s.equip[slot] = it.id;
          break;
        }
        case 'd': if (Deco.DEF[it.id]) for (let k = 0; k < it.n; k++) Tank.addDecor(it.id); break;
        case 'f': if (SPECIES[it.i]) Tank.admitFish(newRec(it, from)); break;
      }
      if (kept) got.push(it);
    }
    if (back) { const i = got.findIndex(x => x.k === 'p'); if (i >= 0) got[i] = { k: 'p', n: got[i].n + back }; else got.push({ k: 'p', n: back }); }
    return { notes, got };
  }
  // a fish of yours that fits one asked for
  function fits(spec, r) {
    if (!r || !SPECIES[r.id]) return false;
    if (spec.u) return r.uid === spec.u && r.id === spec.i;
    if (spec.i && r.id !== spec.i) return false;
    if (spec.r && RAR(r.id) !== spec.r) return false;
    const v = r.v | 0;
    return !spec.sh || (spec.sh === 9 ? v > 0 : v === spec.sh);
  }
  // fish of yours for each fish asked for (those that can go: not with a Moonlily in bloom)
  const choices = spec => S().net.filter(r => fits(spec, r) && !Tank.tradeBlock(r.uid)).sort((a, b) => (b.v | 0) - (a.v | 0) || (b.value || 0) - (a.value || 0));

  /* ================= Who, and where ================= */
  const signedIn = () => !!Sync.uid;
  const steady = () => !!Sync.uid && Sync.steady && !Tank.visiting;
  const myName = () => Board.angler.name;
  function why() {
    if (!Sync.enabled) return 'cloud';
    if (!Sync.uid) return 'signin';
    if (!be) return 'loading';
    if (!Sync.steady) return 'sync';
    if (Tank.visiting) return 'visiting';
    return '';
  }
  // every offer of yours in the cloud, meant for you, or taken by you (as last seen: for showing)
  const offersMine = () => live.f.slice();
  const offersToMe = () => live.to.filter(d => d.st === 'open' && !expired(d) && !st().done[key(d)]);
  // (slots the cloud turned out to have in use, though this save didn't know: until the next look)
  const skip = new Set();
  const used = () => { const T = st(); return new Set([...Object.keys(T.mine), ...Object.keys(T.fin), ...live.f.map(d => d.id), ...skip]); };
  const slotsUsed = () => used().size;
  const poke = who => { if (who) Sync.push().then(p => p && p.poke(who)).catch(() => {}); };
  // (an error the cloud gave as an answer, not because it couldn't be reached)
  const sure = e => !!(e && /permission|invalid|failed-precondition|not-found|already-exists/i.test(`${e.code || ''} ${e.message || ''}`));

  /* ================= Making an offer =================
     draft: { give, want, to (uid, or '' for everyone), tn (their name), d (days), note, re } */
  function check(draft, editing) {
    const give = draft.give || [], want = draft.want || [], T = st();
    if (!give.length) return 'give';
    if (!want.length && !draft.to) return 'want';
    if (give.length > MAX || want.length > MAX) return 'many';
    const before = editing ? (T.mine[editing] || {}).give || [] : [];
    if (lack(give, before).length) return 'lack';
    for (const it of want) if (it.k === 'g') { const g = gearOf(it.s, it.id); if (!g || g.tier === 0 || ownsGear(it.s, it.id)) return 'owned'; if (g.level && level() < g.level) return 'level'; }
    for (const it of give) if (it.k === 'g') { const g = gearOf(it.s, it.id); if (!g || g.tier === 0) return 'starter'; }
    // (the fish it gives take their kept places with them; those it asks for need room of their own)
    const fishOut = fishOf(give) - fishOf(before), fishIn = asksFish(want);
    if (fishIn > room(editing) + fishOut) return 'room';
    if (!editing && slotsUsed() >= SLOTS) return 'slots';
    if (!DAYS.includes(draft.d)) return 'days';
    return '';
  }
  const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, NOTE_MAX);
  function docOf(draft, n) {
    const av = typeof Avatars !== 'undefined' ? Avatars.forCloud() : null, code = typeof Social !== 'undefined' ? Social.code : null;
    const d = { v: 1, f: uid, fn: myName(), to: draft.to || '', tn: draft.to ? String(draft.tn || '').slice(0, 20) : '', by: '', st: 'open', n, ver: 0, d: draft.d,
      give: draft.give, want: draft.want, gv: total(draft.give), wv: total(draft.want) };
    if (av) d.fa = av;
    if (code) d.fc = code;
    const note = clean(draft.note);
    if (note) d.note = note;
    if (draft.re) d.re = String(draft.re).slice(0, 48);
    return d;
  }
  async function make(draft) {
    const w = why();
    if (w) return { ok: false, why: w };
    const bad = check(draft);
    if (bad) return { ok: false, why: bad };
    const T = st(), taken = used();
    const slot = Array.from({ length: SLOTS }, (_, i) => `${uid}_${i}`).find(id => !taken.has(id));
    if (!slot) return { ok: false, why: 'slots' };
    const n = token(), doc = docOf(draft, n), give = JSON.parse(JSON.stringify(draft.give));
    const keep = takeOut(give);
    T.mine[slot] = { n, ver: 0, give, keep, want: doc.want, to: doc.to, tn: doc.tn, d: doc.d, note: doc.note || '', re: doc.re || '', c: Date.now(), w: 0 };
    save();
    inflight.add(slot);
    let r;
    try { r = await be.create(slot, doc); }
    catch (e) {
      inflight.delete(slot);
      // turned down: it's yours again at once; couldn't reach the cloud: the next look settles it
      if (sure(e)) { giveBack(slot, null, 'quiet'); return { ok: false, why: 'refused' }; }
      kick(4000);
      return { ok: false, why: 'net', held: true };
    }
    inflight.delete(slot);
    if (r === 'used') {
      // (that slot is in use in the cloud after all, by an offer this save never knew of: it is settled
      // by the next look, and this one goes in another slot)
      giveBack(slot, null, 'quiet');
      skip.add(slot);
      kick(200);
      return make(draft);
    }
    T.mine[slot].w = 1;
    save();
    api.play('buy');
    if (api.note) api.note('tradePost', { to: !!doc.to, ids: fishIds(doc.give, doc.want) });
    poke(doc.to);
    kick(1500);
    return { ok: true, id: slot };
  }

  /* ================= Changing one of yours =================
     What it gives can change too: anything added is set aside first, anything taken off comes back once
     the cloud has the change. "Renew" starts its time again. */
  function minus(A, B) {
    const a = tally(A), b = tally(B), out = [];
    if (a.p > b.p) out.push({ k: 'p', n: a.p - b.p });
    for (const id in a.b) if (a.b[id] > (b.b[id] || 0)) out.push({ k: 'b', id, n: a.b[id] - (b.b[id] || 0) });
    if (a.l > b.l) out.push({ k: 'l', n: a.l - b.l });
    for (const it of A) if (it.k === 'g' && !b.g.has(`${it.s}:${it.id}:${it.sc ? 1 : 0}`)) out.push(it);
    for (const id in a.d) if (a.d[id] > (b.d[id] || 0)) out.push({ k: 'd', id, n: a.d[id] - (b.d[id] || 0) });
    for (const it of A) if (it.k === 'f' && !b.f.has(it.u)) out.push(it);
    return out;
  }
  async function edit(id, draft, renew) {
    const w = why();
    if (w) return { ok: false, why: w };
    const T = st(), m = T.mine[id];
    if (!m || !m.w || m.ed || inflight.has(id)) return { ok: false, why: 'busy' };
    const bad = check(Object.assign({ d: m.d }, draft), id);
    if (bad) return { ok: false, why: bad };
    const give = JSON.parse(JSON.stringify(draft.give)), add = minus(give, m.give);
    const addKeep = takeOut(add);
    const doc = docOf(Object.assign({ d: m.d }, draft), m.n);
    const patch = { fn: doc.fn, to: doc.to, tn: doc.tn, d: doc.d, give: doc.give, want: doc.want, gv: doc.gv, wv: doc.wv, note: doc.note || '', re: doc.re || '' };
    if (doc.fa) patch.fa = doc.fa;
    if (doc.fc) patch.fc = doc.fc;
    m.ed = { ver: m.ver + 1, give, add, addKeep, want: doc.want, to: doc.to, tn: doc.tn, d: doc.d, note: patch.note, re: patch.re, renew: !!renew };
    save();
    inflight.add(id);
    let r;
    try { r = await be.edit(id, m.n, m.ver, patch, !!renew); }
    catch (e) { inflight.delete(id); if (sure(e)) { undoEdit(id); save(); return { ok: false, why: 'refused' }; } kick(4000); return { ok: false, why: 'net', held: true }; }
    inflight.delete(id);
    if (!r.ok) { undoEdit(id); save(); kick(100); return { ok: false, why: r.doc && r.doc.st === 'taken' ? 'taken' : r.doc ? 'changed' : 'gone' }; }
    doEdit(id);
    save();
    poke(m.to);
    return { ok: true };
  }
  function doEdit(id) {
    const m = st().mine[id], e = m.ed;
    const back = minus(m.give, e.give);
    // (the fish taken off come back as they were; those kept stay set aside)
    putBack(back, m.keep);
    const keep = { f: Object.assign({}, m.keep.f, e.addKeep.f), g: Object.assign({}, m.keep.g, e.addKeep.g) };
    for (const it of back) if (it.k === 'f') delete keep.f[it.u];
    Object.assign(m, { give: e.give, keep, want: e.want, to: e.to, tn: e.tn, d: e.d, note: e.note, re: e.re, ver: e.ver });
    if (e.renew) m.c = Date.now();
    delete m.ed;
  }
  function undoEdit(id) {
    const m = st().mine[id], e = m && m.ed;
    if (!e) return;
    putBack(e.add, e.addKeep);
    delete m.ed;
  }

  /* ================= Taking one of yours down ================= */
  // its things back to you (why: 'back' you took it down, 'declined', 'expired', or 'quiet')
  function giveBack(id, d, why = 'back') {
    const T = st(), m = T.mine[id];
    if (!m) return;
    if (m.ed) undoEdit(id);
    putBack(m.give, m.keep);
    delete T.mine[id];
    T.done[`${id}:${m.n}`] = Date.now();
    if (why !== 'quiet') logIt({ kind: why, id, n: m.n, who: m.tn || (d && d.bn) || '', to: m.to, gave: m.give, got: [], want: m.want, cr: d && d.cr ? d.cr : '', new: why === 'back' ? 0 : 1 });
  }
  async function cancel(id) {
    const w = why();
    if (w) return { ok: false, why: w };
    const T = st(), m = T.mine[id];
    if (!m || inflight.has(id)) return { ok: false, why: 'busy' };
    inflight.add(id);
    let r;
    try { r = await be.cancel(id, m.n); }
    catch (e) { inflight.delete(id); return { ok: false, why: 'net' }; }
    inflight.delete(id);
    if (!r.ok) { kick(50); return { ok: false, why: 'taken' }; }
    giveBack(id, null, 'back');
    save();
    api.play('release');
    return { ok: true };
  }

  /* ================= Accepting an offer =================
     picks: for each fish it asks for (by its place in want), the number of the fish of yours to send. */
  function payFor(d, picks = {}) {
    const s = S(), pay = [];
    for (let i = 0; i < (d.want || []).length; i++) {
      const w = d.want[i];
      if (w.k !== 'fs') { pay.push(JSON.parse(JSON.stringify(w))); continue; }
      const r = s.net.find(x => x.uid === picks[i]);
      if (!r || !fits(w, r)) return null;
      pay.push(fishItem(r));
    }
    // (the same fish can't pay twice)
    const us = pay.filter(it => it.k === 'f').map(it => it.u);
    if (new Set(us).size !== us.length) return null;
    return pay;
  }
  // what stands in the way of accepting it (or '')
  function blocker(d, picks) {
    if (!d || d.st !== 'open') return 'gone';
    if (expired(d)) return 'expired';
    if (d.f === uid) return 'own';
    if (d.to && d.to !== uid) return 'notyours';
    const pay = payFor(d, picks);
    if (!pay) return 'pick';
    const orig = counterOf(d), extra = orig ? orig.give : [];
    if (lack(pay, extra).length) return 'lack';
    // (an offer of yours it answers is taken down first: its kept places are freed and its fish come home
    // into them; then the fish you send make way for those it gives)
    const back = orig ? fishOf(orig.give) + (orig.ed ? fishOf(orig.ed.add) : 0) : 0;
    if (fishOf(d.give) > room(orig ? orig.id : undefined) - back + fishOf(pay)) return 'room';
    for (const it of d.give || []) if (it.k === 'g') { const g = gearOf(it.s, it.id); if (g && g.level && level() < g.level) return 'level'; }
    return '';
  }
  // an offer that answers one of yours still open (accepting it takes yours down first)
  function counterOf(d) {
    if (!d || !d.re) return null;
    const [id, n] = String(d.re).split(':'), m = st().mine[id];
    return m && m.n === n && m.w ? Object.assign({ id }, m) : null;
  }
  async function accept(d, picks) {
    const w = why();
    if (w) return { ok: false, why: w };
    if (!sane(d)) return { ok: false, why: 'gone' };
    const bad = blocker(d, picks);
    if (bad) return { ok: false, why: bad };
    if (inflight.has(d.id) || st().pend[d.id]) return { ok: false, why: 'busy' };
    const orig = counterOf(d);
    if (orig) {
      const r = await cancel(orig.id);
      if (!r.ok) return { ok: false, why: r.why === 'taken' ? 'origtaken' : r.why };
    }
    const pay = payFor(d, picks);
    if (!pay || lack(pay).length) return { ok: false, why: 'lack' };
    const T = st(), tk = token();
    const keep = takeOut(pay);
    T.pend[d.id] = { n: d.n, ver: d.ver, tk, pay, keep, give: d.give, f: d.f, fn: d.fn, fa: d.fa || '', want: d.want, st: 'try', at: Date.now() };
    save();
    inflight.add(d.id);
    const av = typeof Avatars !== 'undefined' ? Avatars.forCloud() : null;
    const patch = { st: 'taken', by: uid, bn: myName(), tk, bg: false, pv: total(pay), pay };
    if (av) patch.ba = av;
    let r;
    try { r = await be.take(d.id, d.n, d.ver, patch); }
    catch (e) {
      inflight.delete(d.id);
      if (sure(e)) { payBack(d.id); save(); return { ok: false, why: 'refused' }; }
      kick(4000);
      return { ok: false, why: 'net', held: true };
    }
    inflight.delete(d.id);
    if (!r.ok) {
      payBack(d.id); save();
      return { ok: false, why: !r.doc ? 'gone' : r.doc.st !== 'open' ? 'taken' : r.doc.ver !== d.ver ? 'changed' : 'gone', doc: r.doc };
    }
    const { notes, got } = gotIt(d.id);
    save();
    api.play('mates');
    if (api.note) api.note('trade', { n: 1, ids: fishIds(d.give, pay) });
    poke(d.f);
    finishTake(d.id);
    return { ok: true, notes, got };
  }
  // what you paid, back (the offer wasn't yours after all)
  function payBack(id) {
    const T = st(), p = T.pend[id];
    if (!p) return;
    putBack(p.pay, p.keep);
    delete T.pend[id];
  }
  // what it gives is yours
  function gotIt(id) {
    const T = st(), p = T.pend[id];
    if (!p || p.st !== 'try') return { notes: [], got: [] };
    const r = receive(p.give, p.fn);
    p.st = 'got';
    T.done[`${id}:${p.n}`] = Date.now();
    logIt({ kind: 'bought', id, n: p.n, who: p.fn, av: p.fa, gave: p.pay, got: p.give, new: 0 });
    return r;
  }
  async function finishTake(id) {
    const T = st(), p = T.pend[id];
    if (!p || p.st !== 'got' || inflight.has(id)) return;
    inflight.add(id);
    try { await be.got(id, p.n); delete T.pend[id]; api.persist(); mine(); }
    catch (e) { if (sure(e)) { delete T.pend[id]; api.persist(); mine(); } }
    finally { inflight.delete(id); }
  }
  async function decline(d, cr) {
    const w = why();
    if (w) return { ok: false, why: w };
    if (!d || d.to !== uid) return { ok: false, why: 'notyours' };
    try {
      const r = await be.decline(d.id, d.n, cr || '');
      st().seen[key(d)] = 1;
      api.persist(); emit();
      poke(d.f);
      return r.ok ? { ok: true } : { ok: false, why: 'gone' };
    } catch (e) { return { ok: false, why: 'net' }; }
  }

  /* ================= Collecting, and keeping things straight =================
     Each look: for every offer of yours, what the cloud says now settles it (taken: you are paid;
     declined, out of time or gone: its things come back); any change on its way is finished or undone;
     an offer you accepted whose answer never came is finished or undone; offers of yours or taken by
     you that this save never knew of are settled as if it had. */
  function sold(id, d) {
    const T = st(), m = T.mine[id];
    if (!m) return;
    if (m.ed) { if (d.ver === m.ed.ver) doEdit(id); else undoEdit(id); }
    const { notes, got } = receive(d.pay || [], d.bn);
    delete T.mine[id];
    T.done[key(d)] = Date.now();
    T.fin[id] = d.n;
    logIt({ kind: 'sold', id, n: d.n, who: d.bn, av: d.ba || '', gave: m.give, got: d.pay || [] });
    if (api.note) api.note('trade', { n: 1, sold: 1, ids: fishIds(m.give, d.pay) });
    told.push({ kind: 'sold', who: d.bn, got, notes });
  }
  // an offer of yours this save never knew of (made on another device, on a save since replaced)
  async function adopt(d) {
    const T = st(), k = key(d);
    if (T.done[k] || T.mine[d.id]) return;
    if (d.st === 'open' && !expired(d) && !lack(d.give).length) {
      const keep = takeOut(d.give);
      T.mine[d.id] = { n: d.n, ver: d.ver, give: d.give, keep, want: d.want, to: d.to, tn: d.tn, d: d.d, note: d.note || '', re: d.re || '', c: born(d), w: 1 };
      return;
    }
    if (d.st === 'taken' || d.st === 'done') {
      // (it was taken: what it gave is gone from you, and what was paid is yours)
      takeOut(d.give.filter(it => !lack([it]).length));
      receive(d.pay || [], d.bn);
      T.done[k] = Date.now();
      if (d.st === 'taken') T.fin[d.id] = d.n;
      logIt({ kind: 'sold', id: d.id, n: d.n, who: d.bn, av: d.ba || '', gave: d.give, got: d.pay || [] });
      return;
    }
    // (open but out of time, declined or closed, or open with things you no longer have: taken down)
    try { await be.cancel(d.id, d.n); T.done[k] = Date.now(); } catch (e) { /* next time */ }
  }
  // an offer taken by you that this save never knew of
  function adoptTake(d) {
    const T = st(), k = key(d);
    if (T.done[k] || T.pend[d.id]) return;
    takeOut((d.pay || []).filter(it => !lack([it]).length));
    T.pend[d.id] = { n: d.n, ver: d.ver, tk: d.tk, pay: d.pay || [], keep: {}, give: d.give, f: d.f, fn: d.fn, fa: d.fa || '', want: d.want, st: 'try', at: Date.now() };
    gotIt(d.id);
  }
  let told = [];
  function kick(ms = 300) { clearTimeout(tickT); tickT = setTimeout(tick, ms); }
  async function tick() {
    if (!ready || !be || !steady()) return;
    if (busy) { again = true; return; }
    busy = true; again = false;
    const T = st(), before = JSON.stringify(T);
    told = [];
    try {
      const now = Date.now();
      const mine = await be.find('f', uid);
      const byId = new Map(mine.map(d => [d.id, d]));
      for (const id of Object.keys(T.mine)) {
        if (inflight.has(id)) continue;
        const m = T.mine[id], d = byId.get(id);
        if (!d || d.n !== m.n) {
          // never reached the cloud, or taken down (here or elsewhere, or by the Lodge's caretaker once it
          // ran out): its things are yours again
          giveBack(id, null, m.w ? 'expired' : 'quiet');
          continue;
        }
        if (!m.w) m.w = 1;
        if (m.ed) { if (d.ver === m.ed.ver) doEdit(id); else if (d.ver === m.ver) undoEdit(id); }
        m.ver = d.ver; m.c = born(d);
        if (d.st === 'taken' || d.st === 'done') sold(id, d);
        else if (d.st === 'declined' || d.st === 'closed' || expired(d, now)) {
          inflight.add(id);
          try { const r = await be.cancel(id, d.n); if (r.ok) giveBack(id, d, d.st === 'declined' ? 'declined' : 'expired'); else if (r.doc) sold(id, r.doc); }
          catch (e) { /* next time */ }
          finally { inflight.delete(id); }
        }
      }
      for (const d of mine) if (!T.mine[d.id] && !inflight.has(d.id) && !T.done[key(d)] && !T.fin[d.id]) await adopt(d);
      // collected: marked so in the cloud (and cleared away once the other angler has theirs)
      for (const id of Object.keys(T.fin)) {
        try { await be.claim(id, T.fin[id]); delete T.fin[id]; } catch (e) { if (sure(e)) delete T.fin[id]; }
      }
      // finished offers of yours left in the cloud: cleared once the other angler has theirs, or after a while
      for (const d of mine) if (T.done[key(d)] && !T.fin[d.id] && ((d.st === 'done' && (d.bg || now - d.at > CLEAR_DONE)) || (d.st === 'taken' && d.bg))) {
        try { await be.drop(d.id); } catch (e) { /* the caretaker will */ }
      }
      // offers you were accepting when the answer was lost; and ones you have, still to be marked
      const pend = Object.keys(T.pend).filter(id => !inflight.has(id));
      if (pend.length || live.by.some(d => !T.done[key(d)])) {
        const took = await be.find('by', uid), tk = new Map(took.map(d => [d.id, d]));
        for (const id of pend) {
          const p = T.pend[id], d = tk.get(id);
          if (p.st === 'try') {
            if (d && d.n === p.n && d.tk === p.tk) gotIt(id);
            else { payBack(id); continue; }
          }
          finishTake(id);
        }
        for (const d of took) if (!T.pend[d.id] && !T.done[key(d)]) { adoptTake(d); finishTake(d.id); }
      }
      tidy();
    } catch (e) { /* the cloud is out of reach: next time */ }
    finally {
      busy = false;
      if (JSON.stringify(st()) !== before) save();
      for (const t of told) tell(t);
      told = [];
      if (again) kick(200);
    }
  }
  // a trade of yours done while you were busy elsewhere (or away)
  function tell(t) {
    if (t.kind !== 'sold') return;
    api.play('coin', 3);
    api.toast(`${t.who || 'Another angler'} accepted your offer: ${words(t.got)} ${t.got.length === 1 && t.got[0].k !== 'p' ? 'is' : 'are'} yours.${t.notes.length ? ` ${t.notes.join(' ')}` : ''}`, '#e8c46c', 5600, { go: 'market:history' });
    if (api.flashWallet && t.got.some(it => it.k === 'p')) api.flashWallet();
  }

  /* ================= Looking over what the cloud hands over =================
     firestore.rules holds an exchange to its steps (who may do what, when, and that what is paid is just
     what was asked), but with eight fish for eight in an offer it can only afford to see that each thing
     is of a kind that changes hands. The rest is looked at here, as an offer arrives: one with anything
     amiss is left out, as if it weren't there, so it is never shown, let alone taken. Your own offers are
     yours (leaving one out would look like it had gone, and give its things back), so only what was paid
     for one is tidied. A fish is checked again as it arrives in an aquarium (newRec). */
  const isWord = x => typeof x === 'string' && /^[a-z0-9-]{1,24}$/.test(x);
  const whole = (x, hi) => Number.isInteger(x) && x >= 1 && x <= hi;
  const isNum = x => typeof x === 'number' && isFinite(x);
  const isMap = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const RAR_IDS = ['common', 'rare', 'epic', 'legendary', 'extreme'];
  function saneThing(it) {
    if (!isMap(it)) return false;
    switch (it.k) {
      case 'p': return whole(it.n, 1e8);
      case 'b': return ['worm', 'shrimp', 'roe'].includes(it.id) && whole(it.n, 999);
      case 'l': return whole(it.n, 99);
      case 'g': return ['rods', 'bobbers', 'lines'].includes(it.s) && isWord(it.id) && (it.sc === undefined || it.sc === 1);
      case 'd': return isWord(it.id) && whole(it.n, 40);
    }
    return false;
  }
  function saneFish(it) {
    return isMap(it) && it.k === 'f' && isWord(it.i) && RAR_IDS.includes(it.r) && isNum(it.kg) && it.kg > 0 && isNum(it.cm) && it.cm > 0
      && Number.isInteger(it.v) && it.v >= 0 && it.v <= 3 && Number.isInteger(it.u) && it.u >= 0
      && isNum(it.s) && it.s >= 0 && it.s <= 1 && Array.isArray(it.a) && it.a.length === 2 && it.a.every(x => Number.isInteger(x) && x >= 0 && x <= 9)
      && (it.gen == null || (Number.isInteger(it.gen) && it.gen >= 0)) && [undefined, 0, 1].includes(it.tell) && [undefined, 0, 1].includes(it.known);
  }
  function saneAsk(it) {
    return isMap(it) && it.k === 'fs' && (it.i === '' || isWord(it.i)) && (it.r === '' || RAR_IDS.includes(it.r)) && [0, 1, 2, 3, 9].includes(it.sh)
      && (it.u == null || (Number.isInteger(it.u) && it.u >= 0)) && (it.kg == null || typeof it.kg === 'number') && (it.cm == null || typeof it.cm === 'number');
  }
  const saneGive = it => (isMap(it) && it.k === 'f' ? saneFish(it) : saneThing(it));
  const saneWant = it => (isMap(it) && it.k === 'fs' ? saneAsk(it) : saneThing(it));
  const STATES = ['open', 'taken', 'done', 'declined', 'closed'];
  // an offer as the cloud has it: itself if all is well, or null (left out)
  function sane(d) {
    const str = (x, n) => typeof x === 'string' && x.length <= n;
    if (!isMap(d) || !str(d.id, 80) || !str(d.f, 64) || !str(d.fn, 20) || !str(d.to, 64) || !str(d.tn == null ? '' : d.tn, 20)) return null;
    if (!STATES.includes(d.st) || !str(d.n, 16) || !DAYS.includes(d.d) || !Number.isInteger(d.ver) || !isNum(d.c)) return null;
    if (!Array.isArray(d.give) || !Array.isArray(d.want) || !d.give.length || d.give.length > MAX || d.want.length > MAX) return null;
    if (!d.give.every(saneGive) || !d.want.every(saneWant)) return null;
    if ((d.note != null && !str(d.note, NOTE_MAX)) || (d.re != null && !str(d.re, 48)) || (d.bn != null && !str(d.bn, 20))) return null;
    if (d.pay != null && (!Array.isArray(d.pay) || d.pay.length !== d.want.length || !d.pay.every(saneGive))) return null;
    return d;
  }
  // a fish someone else wrote, safe to show and to keep (its numbers are numbers, within reason)
  function fixFish(it) {
    const f = { k: 'f', i: isWord(it.i) ? it.i : 'unknown', r: RAR_IDS.includes(it.r) ? it.r : RAR(it.i), kg: isNum(it.kg) && it.kg > 0 ? it.kg : 0.1, cm: isNum(it.cm) && it.cm > 0 ? it.cm : 1,
      v: clamp(it.v | 0, 0, 3), u: Math.max(0, it.u | 0), s: isNum(it.s) ? clamp(it.s, 0, 1) : 0.5, a: Array.isArray(it.a) ? [clamp(it.a[0] | 0, 0, 9), clamp(it.a[1] | 0, 0, 9)] : [0, 0] };
    if (it.gen) f.gen = Math.max(1, it.gen | 0);
    if (it.tell) f.tell = 1;
    if (it.known) f.known = 1;
    return f;
  }
  // one of yours: only what was paid for it is tidied (it is just what you asked for, so only a fish's
  // own numbers can be amiss)
  const mineFix = d => (isMap(d) && Array.isArray(d.pay) ? Object.assign({}, d, { pay: d.pay.map(it => (isMap(it) && it.k === 'f' ? fixFish(it) : it)) }) : d);
  const look = d => (!isMap(d) ? null : d.f && d.f === uid ? mineFix(d) : sane(d));
  // the cloud, with everything it hands over looked at first
  function guard(b) {
    if (!b || b.looked) return b;
    const all = ds => (ds || []).map(look).filter(Boolean);
    const res = r => (r && r.doc ? Object.assign({}, r, { doc: look(r.doc) }) : r);
    return Object.assign({}, b, {
      looked: true,
      listen: (k, u, cb, onErr) => b.listen(k, u, (docs, cached) => cb(all(docs), cached), onErr),
      find: async (k, u) => all(await b.find(k, u)),
      get: async id => look(await b.get(id)),
      edit: async (...a) => res(await b.edit(...a)),
      take: async (...a) => res(await b.take(...a)),
      decline: async (...a) => res(await b.decline(...a)),
      cancel: async (...a) => res(await b.cancel(...a)),
    });
  }

  /* ================= Watching the cloud ================= */
  function follow() {
    const u = Sync.uid;
    if (u === uid && (u ? be : true)) return;
    for (const f of stops) { try { f(); } catch (e) { /* gone */ } }
    stops = []; uid = u; ready = false;
    live.to = []; live.f = []; live.by = [];
    clearInterval(everyT);
    if (!u) { emit(); return; }
    Sync.trades().then(b => {
      if (!b || uid !== u) return;
      be = guard(b); ready = true;
      const on = (k, at) => be.listen(k, u, (docs, cached) => {
        live[k] = docs; if (!cached) live[at] = Date.now();
        if (k === 'f' && !cached) skip.clear();
        // (something new meant for you, or one of yours taken: told at once)
        if (k === 'to') newOffers();
        emit(); kick(600);
      }, () => {});
      stops.push(on('f', 'fAt'), on('to', 'toAt'), on('by', 'byAt'));
      if (boardWant) watchBoard(true);
      everyT = setInterval(() => kick(0), 60e3);
      kick(1200);
      emit();
    }).catch(() => {});
  }
  let heard = null;
  function newOffers() {
    const fresh = offersToMe().filter(d => !st().seen[key(d)]);
    const ids = new Set(fresh.map(key));
    if (heard) {
      const brand = fresh.filter(d => !heard.has(key(d)));
      if (brand.length && !(typeof Market !== 'undefined' && Market.showing('inbox'))) {
        api.play('mates');
        api.toast(brand.length === 1 ? `${brand[0].fn} sent you a trade offer. See it in the Lodge's Marketplace.` : `${brand.length} new trade offers are waiting in the Lodge's Marketplace.`, '#ffcf9e', 5200, { go: 'market:inbox' });
      }
    }
    heard = ids;
    dot();
  }
  // the board (only while the Marketplace is open)
  function watchBoard(on) {
    boardWant = on ? 1 : 0;
    if (!on) { if (boardStop) { try { boardStop(); } catch (e) { /* gone */ } } boardStop = null; return; }
    if (boardStop || !be) { if (!be && Sync.enabled) Sync.trades().then(b => { if (b && boardWant && !boardStop) { be = be || guard(b); watchBoard(true); } }).catch(() => {}); return; }
    boardStop = be.listen('board', '', (docs) => { live.board = docs; live.boardAt = Date.now(); emit(); }, () => { boardStop = null; });
  }

  /* ================= Glow ================= */
  function unseen() {
    if (!api) return 0;
    const T = st();
    return offersToMe().filter(d => !T.seen[key(d)]).length + T.log.filter(e => e.new).length;
  }
  function markSeen(which) {
    const T = st();
    let ch = false;
    if (which === 'inbox') for (const d of offersToMe()) if (!T.seen[key(d)]) { T.seen[key(d)] = 1; ch = true; }
    if (which === 'history' || which === 'mine') for (const e of T.log) if (e.new) { e.new = 0; ch = true; }
    if (ch) { api.persist(); emit(); dot(); }
  }

  /* ================= Start ================= */
  function init(a) {
    api = a;
    st();
    Sync.onChange(follow);
    Sync.settled.then(() => { follow(); kick(1500); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(800); });
  }

  return {
    init, SLOTS, MAX, DAYS, NOTE_MAX,
    // what things are and are worth
    worth, total, worthIn, totalIn, dupe, DUP, rough, describe, words, weight, formName, estimate, sane,
    // your things
    stock, lack, fits, choices, fishItem, getSaveFish, room, level, ownsGear, gearOf, decoCount,
    held: except => (api ? held(except) : 0),
    // offers
    make, edit, cancel, accept, decline, blocker, payFor, counterOf, check, minus, expired, ends, key,
    get why() { return api ? why() : 'loading'; },
    get uid() { return uid; },
    get mine() { return api ? st().mine : {}; },
    get pend() { return api ? st().pend : {}; },
    get log() { return api ? st().log : []; },
    get slotsUsed() { return api ? slotsUsed() : 0; },
    offersMine, offersToMe,
    get board() { return live.board; },
    get boardAt() { return live.boardAt; },
    get took() { return live.by; },
    get loaded() { return !!live.fAt; },
    seen: d => !!(api && st().seen[key(d)]),
    watchBoard, unseen, markSeen,
    on: f => subs.add(f),
    off: f => subs.delete(f),
    tick: () => kick(0),
    _debug: { st: () => st(), live, tick, get busy() { return busy; } },
  };
})();
