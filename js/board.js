/* Tidesong — the leaderboards.
   Every angler who has signed in has one public entry in the cloud, board/{uid}: an angler name and their
   fishing stats, nothing else (see firestore.rules, which checks its shape and bounds and lets only its
   owner write it, at most every 20 seconds). The entry is built from the save as you play and sent up a
   little after things change (and on signing in, and on opening the boards), only when it has changed.

   The sheet (#m-board, from the wheel) has six pages of boards: Angler (level, fish landed, species
   found, badges, days fished), Records (heaviest, longest and most valuable catch, trophy-size fish),
   Species (the heaviest and the longest of every kind of fish), Moonpearls (earned in all, from the
   aquariums, from selling, the biggest sale), Skill (catch rate, longest streak, flawless catches, Epic
   and Legendary catches) and Aquarium (fish kept, mates, best friends, treasures, decorations). Each
   board shows your own figure and your place (#12 of 340), the top three, and opens out to the top 50
   with your row held at the foot when you are further down.

   Without an account your figures are measured against the boards all the same ("would be #12"), with
   the way to sign in and take your place, and the thank-you pearls for doing so. Signed in, you go up
   under an angler name (a made-up one to start, which you can change), or can hide from the boards.

   Entries that cannot be real (a fish heavier than its kind ever grows, more species than there are)
   are left off the lists. */
'use strict';
const Board = (() => {
  let api = null, tab = 'angler', sp = null, token = 0, editing = false, err = '', scope = 'all';
  const $ = s => document.querySelector(s);
  const STORE = 'tidesong.board.v1';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => api.fmt(n);
  const IDS = SPECIES_ORDER.filter(id => SPECIES[id]);
  const MAX_KG = Math.max(...IDS.map(id => SPECIES[id].kg[1])), MAX_CM = Math.max(...IDS.map(id => SPECIES[id].cm[1]));
  const tierOf = id => (SPECIES[id] ? RARITIES[SPECIES[id].rarity].tier : 0);

  /* ================= Icons ================= */
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICO = {
    star: svg('<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.5l-5.1 2.8L8 13.5l-4.3-4 5.8-.7z"/>'),
    fish: svg('<path d="M3.5 12c2.8-4.6 8.6-5.6 12.6-1.8L20.5 7v10l-4.4-3.2C12.1 17.6 6.3 16.6 3.5 12z"/><circle cx="8.2" cy="11.2" r=".9"/>'),
    book: svg('<path d="M4 5.5h5.5A2.5 2.5 0 0 1 12 8v11a2.5 2.5 0 0 0-2.5-2H4z"/><path d="M20 5.5h-5.5A2.5 2.5 0 0 0 12 8v11a2.5 2.5 0 0 1 2.5-2H20z"/>'),
    medal: svg('<circle cx="12" cy="14.5" r="5"/><path d="M8.5 3.5l3.5 6 3.5-6"/><path d="M12 12.3v4.4"/>'),
    sun: svg('<circle cx="12" cy="12" r="3.8"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/>'),
    weight: svg('<path d="M7 9.5h10l2 10.5H5z"/><circle cx="12" cy="6.2" r="2.4"/>'),
    ruler: svg('<rect x="2.8" y="8" width="18.4" height="8" rx="1.6"/><path d="M6.6 8v3.2M10.2 8v4.4M13.8 8v3.2M17.4 8v4.4"/>'),
    gem: svg('<path d="M6.5 4.5h11l3 4.6L12 20 3.5 9.1z"/><path d="M3.5 9.1h17M9.5 4.5 12 20l2.5-15.5"/>'),
    trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3 4.2M16 6h2.8a3 3 0 0 1-3 4.2M12 13v3.5M8.5 20h7M9.5 16.5h5"/>'),
    tank: svg('<rect x="3" y="6.5" width="18" height="13" rx="2.4"/><path d="M3 11c3 2 6-2 9 0s6-2 9 0"/><circle cx="15.5" cy="15.5" r="1"/>'),
    coin: svg('<circle cx="12" cy="12" r="8.2"/><path d="M14.6 9.4c-.4-1-1.5-1.5-2.6-1.5-1.5 0-2.6.8-2.6 2s1.1 1.6 2.6 2 2.6.9 2.6 2.1-1.1 2-2.6 2c-1.2 0-2.3-.6-2.7-1.6M12 6.5v1.4M12 16.1v1.4"/>'),
    target: svg('<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r=".9"/>'),
    flame: svg('<path d="M12 3.2c1 3.8 5.2 5.3 5.2 10.3a5.2 5.2 0 0 1-10.4 0c0-2.6 1.6-3.8 2.2-5.8 1.6 1 2.6 2.4 2.7 4 1-1.8 1.2-5 .3-8.5z"/>'),
    sparkle: svg('<path d="M12 3.5l1.9 5.2 5.3 1.9-5.3 1.9L12 17.8l-1.9-5.3-5.3-1.9 5.3-1.9z"/><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'),
    crown: svg('<path d="M4.5 18.5h15M5.2 16l-1.2-9 4.8 3.8L12 5l3.2 5.8L20 7l-1.2 9z"/>'),
    gems: svg('<path d="M4 9.5 7 6h5l3 3.5-5.5 6z"/><path d="M12 13.5 15 10h4l2 2.6-4.5 5z"/>'),
    heart: svg('<path d="M12 19.5s-7-4.3-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.1c0 5.1-7 9.4-7 9.4z"/>'),
    friends: svg('<circle cx="8.5" cy="9" r="3"/><circle cx="16" cy="9.5" r="2.6"/><path d="M3 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M13.6 14.4c.7-.3 1.5-.4 2.4-.4 2.4 0 4.4 1.6 5 4.6"/>'),
    chest: svg('<rect x="4" y="9.5" width="16" height="9.5" rx="1.6"/><path d="M4 13.2h16M5.6 9.5a6.4 4.4 0 0 1 12.8 0M10.8 12.2h2.4v3h-2.4z"/>'),
    plant: svg('<path d="M12 20.5V11M12 11c0-3.8-3-6-7-6 0 3.8 3 6 7 6zM12 14c0-3.8 3-6 7-6 0 3.8-3 6-7 6z"/>'),
    back: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z"/>'),
    edit: svg('<path d="M15.5 5.5l3 3L9 18H6v-3z"/><path d="M13.5 7.5l3 3"/>'),
  };
  const pearl = v => `<i class="pearl" aria-hidden="true"></i>${fmt(Math.round(v))}`;

  /* ================= The boards ================= */
  const CATS = [
    { id: 'angler', name: 'Angler' }, { id: 'records', name: 'Records' }, { id: 'species', name: 'Species' },
    { id: 'pearls', name: 'Moonpearls' }, { id: 'skill', name: 'Skill' }, { id: 'aquarium', name: 'Aquarium' },
  ];
  // how a figure is written: a count, a level, a weight, a length, pearls, a share
  const SHOW = {
    n: v => fmt(Math.round(v)),
    lvl: v => `Lv ${api.levelOf(v)}`,
    kg: v => kgText(+v),
    cm: v => `${Math.round(v * 10) / 10} cm`,
    pearl,
    pct: v => `${(+v).toFixed(1)}%`,
  };
  const BOARDS = [
    { k: 'xp', cat: 'angler', name: 'Level', ico: 'star', show: 'lvl', note: () => 'by experience earned' },
    { k: 'caught', cat: 'angler', name: 'Fish landed', ico: 'fish' },
    { k: 'kinds', cat: 'angler', name: 'Species discovered', ico: 'book', note: () => `of ${api ? knownSpecies(levelFromXp(api.getSave().xp).level, api.getSave().caught).length : IDS.length} kinds of fish` },
    { k: 'badges', cat: 'angler', name: 'Badges earned', ico: 'medal', note: () => `of ${Badges.count} in the scrapbook` },
    { k: 'days', cat: 'angler', name: 'Days on the water', ico: 'sun', note: () => 'days with a catch' },
    { k: 'heavy', cat: 'records', name: 'Heaviest catch', ico: 'weight', show: 'kg', id: 'heavyId' },
    { k: 'long', cat: 'records', name: 'Longest catch', ico: 'ruler', show: 'cm', id: 'longId' },
    { k: 'prize', cat: 'records', name: 'Most valuable catch', ico: 'gem', show: 'pearl', id: 'prizeId' },
    { k: 'trophies', cat: 'records', name: 'Trophy-size fish', ico: 'trophy', note: () => 'the biggest 3% of their kind' },
    { k: 'pearls', cat: 'pearls', name: 'Moonpearls earned', ico: 'pearl', show: 'pearl', note: () => 'from the aquariums and the market together' },
    { k: 'farm', cat: 'pearls', name: 'From the aquariums', ico: 'tank', show: 'pearl', note: () => 'pearls gathered from the sand' },
    { k: 'sell', cat: 'pearls', name: 'From selling fish', ico: 'coin', show: 'pearl', note: () => 'pearls from the market' },
    { k: 'bigSale', cat: 'pearls', name: 'Biggest single sale', ico: 'gem', show: 'pearl' },
    { k: 'rate', cat: 'skill', name: 'Catch rate', ico: 'target', show: 'pct', note: () => 'fish landed of all fish hooked, from 30 hooked' },
    { k: 'streak', cat: 'skill', name: 'Longest catch streak', ico: 'flame', note: () => 'fish landed in a row' },
    { k: 'flawless', cat: 'skill', name: 'Flawless catches', ico: 'sparkle', note: () => 'landed without the ring ever draining' },
    { k: 'epic', cat: 'skill', name: 'Epic or rarer catches', ico: 'gems' },
    { k: 'legend', cat: 'skill', name: 'Legendary or rarer', ico: 'crown' },
    { k: 'kept', cat: 'aquarium', name: 'Fish kept', ico: 'tank' },
    { k: 'mates', cat: 'aquarium', name: 'Pairs of mates', ico: 'heart' },
    { k: 'besties', cat: 'aquarium', name: 'Best friends', ico: 'friends' },
    { k: 'treasures', cat: 'aquarium', name: 'Treasures found', ico: 'chest' },
    { k: 'decor', cat: 'aquarium', name: 'Decorations placed', ico: 'plant' },
  ];
  // each species has two boards of its own: its heaviest and its longest
  const speciesBoards = id => [
    { k: `kg.${id}`, name: 'Heaviest', ico: 'weight', show: 'kg', species: id, preview: 10 },
    { k: `cm.${id}`, name: 'Longest', ico: 'ruler', show: 'cm', species: id, preview: 10 },
  ];
  const valueAt = (o, path) => path.split('.').reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), o);

  /* ================= Your entry, from the save ================= */
  const ADJ = ['Misty', 'Quiet', 'Silver', 'Golden', 'Mossy', 'Drifting', 'Moonlit', 'Gentle', 'Patient', 'Lucky', 'Amber', 'Willow', 'Reedy', 'Dawn', 'Dusk', 'Starry', 'Tidal', 'Frosty', 'Coral', 'Lantern', 'Still', 'Wandering'];
  const NOUN = ['Heron', 'Otter', 'Kingfisher', 'Carp', 'Pike', 'Trout', 'Angler', 'Reed', 'Lily', 'Ripple', 'Minnow', 'Koi', 'Gull', 'Crane', 'Perch', 'Bobber', 'Brook', 'Tide', 'Loon', 'Salmon'];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // an angler name of your own: a made-up one to start (so nobody's real name is shown), yours to change
  function angler() {
    const s = api.getSave();
    if (!s.angler || typeof s.angler !== 'object' || !nameOk(s.angler.name)) {
      const old = s.angler && typeof s.angler === 'object' ? s.angler : {};
      s.angler = Object.assign({}, old, { name: `${pick(ADJ)} ${pick(NOUN)} ${10 + Math.floor(Math.random() * 990)}`, hidden: !!old.hidden });
      api.persist();
    }
    return s.angler;
  }
  // names: 3 to 20 letters, digits, spaces and . ' -, starting with a letter or digit, and nothing rude
  const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} .'-]{1,18}[\p{L}\p{N}.]$/u;
  const RUDE = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fag', 'rape', 'nazi', 'porn', 'dick', 'cock', 'pussy', 'whore', 'slut', 'penis', 'vagina', 'hitler', 'kike', 'spic', 'retard', 'twat', 'wank'];
  const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim();
  function nameOk(n) {
    n = cleanName(n);
    if (!NAME_RE.test(n)) return false;
    const flat = n.toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '').replace(/0/g, 'o');
    return !RUDE.some(w => flat.includes(w));
  }
  function mine() {
    const s = api.getSave(), A = s.ach || {}, c = A.c || {}, st = s.stats || {}, e = { v: 1, name: angler().name };
    const av = Avatars.forCloud(s);
    if (av) e.av = av;
    const put = (k, v) => { if (Number.isFinite(v) && v > 0) e[k] = v; };
    put('xp', Math.round(s.xp || 0));
    put('caught', s.total | 0);
    put('days', c.days | 0);
    put('badges', Object.keys(A.got || {}).length);
    const kg = {}, cm = {};
    let kinds = 0, heavy = null, long = null, prize = null, epic = 0, legend = 0;
    for (const id in s.caught || {}) {
      const r = s.caught[id];
      if (!SPECIES[id] || !r) continue;
      // (a festival fish, js/events-data.js, counts among your records but not as a species found, nor
      // on the species boards: those are for the fish every water holds all year)
      const fest = !!SPECIES[id].ev;
      // (a fish of the hidden water held below its level, raised from a traded pair, isn't counted yet)
      if (heldBack(id, levelFromXp(s.xp || 0).level)) continue;
      if (!fest) kinds++;
      if (r.best > 0) { const v = Math.round(r.best * 100) / 100; if (!fest) kg[id] = v; if (!heavy || r.best > heavy.v) heavy = { v, id }; }
      if (r.len > 0) { const v = Math.round(r.len * 10) / 10; if (!fest) cm[id] = v; if (!long || r.len > long.v) long = { v, id }; }
      if (r.top > 0 && (!prize || r.top > prize.v)) prize = { v: Math.round(r.top), id };
      if (tierOf(id) >= 2) epic += r.n || 0;
      if (tierOf(id) >= 3) legend += r.n || 0;
    }
    put('kinds', kinds);
    if (heavy) { e.heavy = heavy.v; e.heavyId = heavy.id; }
    if (long) { e.long = long.v; e.longId = long.id; }
    if (prize) { e.prize = prize.v; e.prizeId = prize.id; }
    put('trophies', c.trophies | 0);
    const farm = Math.round(st.found || 0), sell = Math.round(st.earned || 0);
    put('farm', farm); put('sell', sell); put('pearls', farm + sell); put('bigSale', Math.round(c.bigSale || 0));
    const fights = (s.total | 0) + (c.escaped | 0);
    put('fights', fights);
    if (fights >= 30) put('rate', Math.round(((s.total | 0) / fights) * 1000) / 10);
    put('streak', Math.min(c.best | 0, s.total | 0));
    put('flawless', Math.min(c.flawless | 0, s.total | 0));
    put('epic', Math.min(epic, s.total | 0)); put('legend', Math.min(legend, epic, s.total | 0));
    put('kept', c.kept | 0); put('mates', c.couples | 0); put('besties', c.besties | 0); put('treasures', c.treasures | 0);
    put('decor', ((s.tank && s.tank.decos) || []).filter(d => d.t >= 0).length);
    if (Object.keys(kg).length) e.kg = kg;
    if (Object.keys(cm).length) e.cm = cm;
    return e;
  }
  // an entry that cannot be real is left off the lists
  function plausible(r) {
    const n = k => (typeof r[k] === 'number' ? r[k] : 0);
    if (n('kinds') > IDS.length || n('badges') > Badges.list.length || n('rate') > 100) return false;
    if (n('heavy') > MAX_KG + 1e-6 || n('long') > MAX_CM + 1e-6) return false;
    if (r.heavyId && SPECIES[r.heavyId] && n('heavy') > SPECIES[r.heavyId].kg[1] + 1e-6) return false;
    if (r.longId && SPECIES[r.longId] && n('long') > SPECIES[r.longId].cm[1] + 1e-6) return false;
    for (const id in r.kg || {}) if (SPECIES[id] && r.kg[id] > SPECIES[id].kg[1] + 1e-6) return false;
    for (const id in r.cm || {}) if (SPECIES[id] && r.cm[id] > SPECIES[id].cm[1] + 1e-6) return false;
    if (n('streak') > n('caught') || n('epic') > n('caught') || n('legend') > n('epic') || n('caught') > Math.max(n('fights'), n('caught'))) return false;
    return typeof r.name === 'string';
  }

  /* ================= Sending it up ================= */
  const store = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } })();
  const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) { /* storage unavailable */ } };
  let pubT = 0, pubAt = 0, pubBusy = null, wasUid = null;
  const GAP = 30000; // never more often than this (the cloud allows one write every 20 seconds)
  function changed() {
    if (!Sync.uid) return;
    clearTimeout(pubT);
    pubT = setTimeout(() => publish(), 25000);
  }
  // send the entry if it has changed since it was last sent (or as soon as the gap allows)
  async function publish() {
    const uid = Sync.uid, s = api && api.getSave();
    if (!uid || !s) return false;
    if (angler().hidden) return false;
    const e = mine(), sig = JSON.stringify(e);
    if (store.uid === uid && store.sig === sig) return true;
    const wait = GAP - (Date.now() - pubAt);
    if (wait > 0) { clearTimeout(pubT); pubT = setTimeout(() => publish(), wait + 50); return false; }
    if (pubBusy) return pubBusy;
    pubBusy = (async () => {
      try {
        const B = await Sync.board();
        if (!B) return false;
        pubAt = Date.now();
        await Avatars.write(e, d => B.put(uid, d));
        // (sent without the avatar, if the cloud wouldn't take it yet: what was sent is what is kept)
        store.uid = uid; store.sig = e.av && !Avatars.forCloud() ? JSON.stringify(mine()) : sig; keep();
        cache.clear();
        return true;
      } catch (err) { return false; } finally { pubBusy = null; }
    })();
    return pubBusy;
  }
  async function hide(on) {
    const A = angler(), uid = Sync.uid;
    A.hidden = !!on; api.persist();
    cache.clear();
    if (on && uid) {
      try { const B = await Sync.board(); if (B) await B.drop(uid); } catch (e) { /* tried */ }
      store.sig = null; keep();
    } else if (!on) await publish();
    // (your badges go from your showcase while you're hidden, and come back with you)
    if (typeof Social !== 'undefined') Social.publish();
    api.play('click');
    renderMe(); renderBody();
  }

  /* ================= Reading the boards ================= */
  // what has been fetched, for a minute and a half: each board's top (as many as asked for so far), how
  // many are on it, and how many are ahead of a figure
  const cache = new Map(), TTL = 90000;
  async function cached(key, fetch) {
    const c = cache.get(key);
    if (c && Date.now() - c.t < TTL) return c.v;
    const v = await fetch();
    cache.set(key, { t: Date.now(), v });
    return v;
  }
  async function topOf(B, path, n) {
    const c = cache.get(`top:${path}`);
    // (a fetch of more than are on the board already holds all of them)
    if (c && Date.now() - c.t < TTL && (c.asked >= n || c.v.length < c.asked)) return c.v.slice(0, n);
    const v = await B.top(path, n);
    cache.set(`top:${path}`, { t: Date.now(), v, asked: n });
    return v;
  }

  /* ================= The sheet ================= */
  const onBoard = () => !!(Sync.uid && !angler().hidden);
  // (the boards are a page of the Anglers' Lodge: js/social.js opens it, and shows this page)
  function open(from) { Social.open(from, 'boards'); }
  function show() {
    editing = false; err = '';
    angler();
    renderMe();
    renderScope();
    renderTabs();
    renderBody();
    // your latest figures go up first, so your place on each board is your place now
    if (onBoard()) publish().then(ok => { if (ok) renderBody(); });
  }

  function renderMe() {
    const el = $('#lb-me');
    if (!el) return;
    const A = angler(), signed = Sync.signedIn, w = Avatars.waiting();
    const avBtn = `<button type="button" class="lb-avbtn${w ? ' av-new' : ''}" data-lb="avatar" aria-label="Choose your avatar${w ? `: ${w === 1 ? 'a new one is' : `${w} new ones are`} waiting` : ''}">${Avatars.html(Avatars.mine(), 'av-me')}<i class="av-pen" aria-hidden="true">${ICO.edit}</i></button>`;
    if (!Sync.enabled) { el.className = 'lb-me'; el.innerHTML = `<p class="lb-note">The leaderboards need the cloud, which isn't available here. Your own figures are below.</p>`; return; }
    if (editing) {
      el.className = 'lb-me editing';
      el.innerHTML = `${Avatars.html(Avatars.mine(), 'av-me')}
        <form class="lb-edit" data-lb="save">
          <label for="lb-name">Your angler name</label>
          <span class="lb-edit-row"><input id="lb-name" type="text" maxlength="20" autocomplete="off" spellcheck="false" value="${esc(A.name)}" aria-describedby="lb-name-help">
          <button type="submit" class="primary-btn">Save</button><button type="button" class="text-btn" data-lb="cancel">Cancel</button></span>
          <small id="lb-name-help" class="${err ? 'bad' : ''}">${err ? esc(err) : '3 to 20 letters or numbers. It is all the boards show of you.'}</small>
        </form>`;
      setTimeout(() => { const i = $('#lb-name'); if (i) { i.focus(); i.select(); } }, 30);
      return;
    }
    const rename = `<button type="button" class="lb-ibtn" data-lb="edit" aria-label="Change your angler name">${ICO.edit}</button>`;
    if (signed) {
      const state = A.hidden ? 'Hidden from the boards: your figures are only shown to you' : Sync.uid ? 'On the boards, as you play' : 'Joining the boards…';
      el.className = 'lb-me' + (A.hidden ? ' hidden-me' : ' on');
      el.innerHTML = `${avBtn}
        <span class="lb-who"><b><span class="lb-nm">${esc(A.name)}</span>${rename}</b><small>${state}</small></span>
        <span class="lb-acts"><button type="button" class="secondary-btn" data-lb="${A.hidden ? 'show' : 'hide'}">${A.hidden ? 'Show me on the boards' : 'Hide me'}</button></span>`;
      return;
    }
    el.className = 'lb-me out';
    el.innerHTML = `${avBtn}
      <span class="lb-who"><b><span class="lb-nm">${esc(A.name)}</span>${rename}</b><small>Not on the boards yet: your figures are measured against them below</small></span>
      <span class="lb-cta">
        <span class="lb-cta-text">Sign in to take your place on the boards${Sync.bonusOpen ? `, and get <b class="lb-bonus"><i class="pearl" aria-hidden="true"></i>+${fmt(Sync.BONUS)}</b> Moonpearls as a thank-you` : ''}.</span>
        ${Sync.inApp ? '<button type="button" class="secondary-btn" data-lb="how">How to sign in</button>' : Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-lb="signin"')}
      </span>`;
  }

  // whose figures: everyone's, or only you and your friends'
  const friendsView = () => scope === 'friends' && Sync.enabled;
  function renderScope() {
    const el = $('#lb-scope');
    if (!el) return;
    const n = Social.friends.length;
    el.hidden = !Sync.enabled;
    el.innerHTML = [['all', ICO.globe, 'Everyone', ''], ['friends', ICO.friends, 'Friends', n ? `<small>${n}</small>` : '']]
      .map(([k, ico, name, x]) => `<button type="button" role="radio" class="lb-sc${scope === k ? ' on' : ''}" aria-checked="${scope === k}" data-scope="${k}">${ico}<span>${name}</span>${x}</button>`).join('');
  }

  function renderTabs() {
    const nav = $('#lb-tabs');
    nav.innerHTML = CATS.map(c => `<button type="button" class="tab${c.id === tab ? ' on' : ''}" role="tab" aria-selected="${c.id === tab}" data-cat="${c.id}">${c.name}</button>`).join('');
  }

  // one board: its heading (your figure and place), then its top rows, filled in as they arrive
  function boardHTML(d, open) {
    const my = valueAt(mineNow, d.k);
    const val = my > 0 ? SHOW[d.show || 'n'](my) : '—';
    const sub = d.species ? '' : d.note ? d.note() : '';
    return `<section class="lb-board${open ? ' open' : ''}" data-k="${d.k}">
      <button type="button" class="lb-head" aria-expanded="${open}">
        <span class="lb-ico">${d.ico === 'pearl' ? '<i class="pearl" aria-hidden="true"></i>' : ICO[d.ico]}</span>
        <span class="lb-title"><b>${d.name}</b><small class="lb-count">${sub}</small></span>
        <span class="lb-you"><b>${val}</b><small class="lb-rank-me">${my > 0 ? '<i class="lb-dots"></i>' : 'not yet'}</small></span>
        <span class="lb-chev" aria-hidden="true"></span>
      </button>
      <ol class="lb-rows">${'<li class="lb-skel"></li>'.repeat(Math.min(3, d.preview || 3))}</ol>
    </section>`;
  }
  let mineNow = {};
  function renderBody() {
    const body = $('#lb-body');
    if (!body) return;
    mineNow = mine();
    seen.clear();
    const t = ++token;
    // (the Friends view, with no friends yet: how to find some)
    if (friendsView() && !Social.friends.length) { body.innerHTML = emptyHTML(); return; }
    if (tab === 'species') { renderSpecies(body, t); return; }
    const list = BOARDS.filter(b => b.cat === tab);
    body.innerHTML = introHTML() + list.map(d => boardHTML(d, false)).join('') + footHTML();
    for (const d of list) fill(body.querySelector(`.lb-board[data-k="${d.k}"]`), d, t, false);
    if (friendsView()) friendsNote(t);
  }
  const emptyHTML = () => `<div class="lb-empty"><span class="lb-empty-ico">${ICO.friends}</span><b>No friends here yet</b>
    <p>Find anglers by name in the Lodge, or send a friend the link to your aquarium. Once they accept your friend request, every board shows how the two of you measure up.</p>
    <button type="button" class="primary-btn" data-lb="friends">Find friends in the Lodge</button></div>`;
  // the Friends view's first line: who is on it, and (once known) who keeps their figures to themselves
  const introHTML = () => {
    if (!friendsView()) return '';
    const n = Social.friends.length;
    return `<p class="lb-intro lb-fr-note" id="lb-fr-note">You and your ${n === 1 ? 'friend' : `${n} friends`}, board by board. Tap a friend for their card.</p>`;
  };
  async function friendsNote(t) {
    const list = await friendsData().catch(() => null), el = $('#lb-fr-note');
    if (t !== token || !el || !list) return;
    const off = list.filter(x => x.e === null).length;
    if (off) el.insertAdjacentHTML('beforeend', ` <span>${off === 1 ? 'One friend keeps' : `${off} friends keep`} their figures off the boards.</span>`);
  }
  // your friends' entries (js/social.js), kept with the rest of what has been read for a minute and a half
  const friendsData = () => cached(`friends:${Social.friends.map(f => f.code).join(',')}`, () => Social.friendsEntries());
  // the anglers on the rows shown, for their cards
  const seen = new Map();
  // one row: a place, an angler (tap anyone else for their card) and their figure
  function rowHTML(d, r, rank, o = {}) {
    const v = valueAt(r, d.k), sid = d.id && r[d.id], g = !o.held && rank <= 3 ? ` g${rank}` : '';
    const tag = o.mine ? `<small class="lb-tag">${o.tag || 'you'}</small>` : o.friend ? '<small class="lb-tag fr">friend</small>' : '';
    const who = `${Avatars.html(o.mine ? Avatars.mine() : Avatars.of(r, true), 'av-row')}<span class="lb-nt"><b>${esc(o.mine ? angler().name : r.name || 'Angler')}</b>${tag}${sid && SPECIES[sid] ? `<small>${esc(SPECIES[sid].name)}</small>` : ''}</span>`;
    const pickable = !o.mine && typeof r.uid === 'string' && r.uid;
    if (pickable) seen.set(r.uid, r);
    const name = pickable ? `<button type="button" class="lb-name lb-pick" data-lb="card" data-uid="${esc(r.uid)}" aria-label="${esc(r.name || 'Angler')}: their figures and badges">${who}</button>` : `<span class="lb-name">${who}</span>`;
    return `<li class="lb-row${g}${o.mine ? ' me' : ''}${o.ghost ? ' ghost' : ''}"><span class="lb-rank">${fmt(rank)}</span>${name}
      <span class="lb-val">${SHOW[d.show || 'n'](v)}${d.show === 'lvl' && !o.held ? `<small>${fmt(v)} XP</small>` : ''}</span></li>`;
  }
  const footHTML = () => `<p class="lb-foot">The boards show each angler's name and fishing figures, nothing else, and follow along as you play. Entries that couldn't be real are left off.</p>`;

  // fill a board in: its count, your place, and its top rows (3, or all 50 when opened out)
  async function fill(el, d, t, full) {
    if (!el) return;
    if (friendsView()) return fillFriends(el, d, t, full);
    const rows = el.querySelector('.lb-rows'), my = valueAt(mineNow, d.k), me = Sync.uid, mineOn = onBoard();
    const want = full ? 50 : d.preview || 3;
    if (full) rows.innerHTML = '<li class="lb-skel"></li>'.repeat(4);
    let B = null;
    try { B = await Sync.board(); } catch (e) { B = null; }
    if (t !== token) return;
    if (!B) { rows.innerHTML = `<li class="lb-msg">${Sync.enabled ? 'Can\'t reach the boards right now.' : 'The boards aren\'t available here.'}</li>`; el.querySelector('.lb-rank-me').textContent = ''; return; }
    try {
      const [top, count, ahead] = await Promise.all([
        topOf(B, d.k, want + 5),
        cached(`n:${d.k}`, () => B.count(d.k)),
        my > 0 ? cached(`a:${d.k}:${my}`, () => B.above(d.k, my)) : Promise.resolve(null),
      ]);
      if (t !== token || !el.isConnected) return;
      const shown = top.filter(plausible).slice(0, want);
      // (entries left off that are ahead of you don't count against your place)
      const offAhead = my > 0 ? top.filter(r => !plausible(r) && valueAt(r, d.k) > my).length : 0;
      const listed = mineOn && shown.some(r => r.uid === me);
      // how many are on it, counting you if you aren't up there yet
      const n = Math.max(count, shown.length) + (my > 0 && !mineOn ? 1 : 0);
      const many = `${fmt(n)} ${n === 1 ? 'angler' : 'anglers'}`;
      el.querySelector('.lb-count').textContent = d.note ? `${d.note()} · ${many}` : many;
      const rk = el.querySelector('.lb-rank-me');
      const rank = ahead == null ? null : Math.max(1, ahead - offAhead + 1);
      if (rank == null) rk.textContent = 'not yet';
      else {
        const pct = Math.max(1, Math.ceil((rank / n) * 100)), top10 = n >= 100 && pct <= 50 ? ` · top ${pct}%` : '';
        rk.textContent = mineOn ? `#${fmt(rank)}${top10}` : `would be #${fmt(rank)}`;
        rk.classList.toggle('would', !mineOn);
        rk.classList.toggle('lead', rank <= 3 && mineOn);
      }
      // (your friends are marked)
      const fr = new Set(Social.friends.map(f => f.uid).filter(Boolean));
      let html = shown.slice(0, want).map((r, i) => rowHTML(d, r, i + 1, { mine: mineOn && r.uid === me, friend: fr.has(r.uid) })).join('');
      if (!shown.length) html = `<li class="lb-msg">${my > 0 ? (mineOn ? 'You\'re the first here: your place is being saved.' : 'No one is on this board yet. Sign in to be the first!') : 'No one is on this board yet.'}</li>`;
      // you, held at the foot when you're further down (or not up there at all)
      if (my > 0 && rank != null && !listed && (full || rank > want)) {
        html += '<li class="lb-gap" aria-hidden="true">···</li>' + rowHTML(d, mineNow, rank, { mine: true, held: true, ghost: !mineOn, tag: mineOn ? 'you' : 'you, if you signed in' });
      }
      if (!full && count > want) html += `<li class="lb-more"><button type="button" class="text-btn" data-lb="more">See the top ${Math.min(50, count)}</button></li>`;
      rows.innerHTML = html;
    } catch (e) {
      if (t !== token) return;
      rows.innerHTML = `<li class="lb-msg bad">Can't reach the boards right now. <button type="button" class="text-btn" data-lb="retry">Try again</button></li>`;
      el.querySelector('.lb-rank-me').textContent = '';
    }
  }

  /* ---------- the Friends view of a board: you and your friends in order, and your place among everyone ---------- */
  async function fillFriends(el, d, t, full) {
    const rows = el.querySelector('.lb-rows'), rk = el.querySelector('.lb-rank-me'), my = valueAt(mineNow, d.k), mineOn = onBoard();
    const want = full ? 100 : Math.max(5, d.preview || 3);
    if (full) rows.innerHTML = '<li class="lb-skel"></li>'.repeat(3);
    let B = null;
    try { B = await Sync.board(); } catch (e) { B = null; }
    if (t !== token) return;
    if (!B) { rows.innerHTML = '<li class="lb-msg">Can\'t reach the boards right now.</li>'; rk.textContent = ''; return; }
    const [list, ahead] = await Promise.all([
      friendsData().catch(() => null),
      my > 0 ? cached(`a:${d.k}:${my}`, () => B.above(d.k, my)).catch(() => null) : null,
    ]);
    if (t !== token || !el.isConnected) return;
    if (!list) {
      rows.innerHTML = '<li class="lb-msg bad">Can\'t reach your friends\' figures right now. <button type="button" class="text-btn" data-lb="retry">Try again</button></li>';
      rk.textContent = '';
      return;
    }
    const people = list.filter(x => x.e && plausible(x.e) && +valueAt(x.e, d.k) > 0).map(x => ({ r: x.e, v: +valueAt(x.e, d.k) }));
    const nf = people.length;
    if (my > 0) people.push({ r: mineNow, v: my, me: true });
    // (level pegging: you first, as the one looking)
    people.sort((a, b) => b.v - a.v || (a.me ? -1 : b.me ? 1 : 0));
    const rankOf = p => 1 + people.filter(q => q.v > p.v).length, n = people.length;
    const meAt = people.findIndex(p => p.me), myRank = meAt >= 0 ? rankOf(people[meAt]) : null;
    rk.classList.remove('would');
    rk.classList.toggle('lead', myRank === 1 && n > 1);
    rk.textContent = myRank ? `#${myRank} of ${n}` : 'not yet';
    // and where you stand among everyone
    const all = ahead == null ? '' : ` · ${mineOn ? '' : 'would be '}#${fmt(ahead + 1)} overall`;
    el.querySelector('.lb-count').textContent = nf ? `${my > 0 ? 'you and ' : ''}${nf} ${nf === 1 ? 'friend' : 'friends'}${all}` : `none of your friends yet${all}`;
    let html = people.slice(0, want).map(p => rowHTML(d, p.r, rankOf(p), { mine: p.me })).join('');
    if (meAt >= want) html += '<li class="lb-gap" aria-hidden="true">···</li>' + rowHTML(d, mineNow, myRank, { mine: true, held: true });
    if (!nf) html += `<li class="lb-msg">${my > 0 ? 'None of your friends has a figure here yet: you lead the way.' : 'None of your friends has a figure here yet.'}</li>`;
    if (!full && n > want) html += `<li class="lb-more"><button type="button" class="text-btn" data-lb="more">See all ${n}</button></li>`;
    rows.innerHTML = html;
  }

  /* ---------- the species page: every kind of fish, then one kind's two boards ---------- */
  function renderSpecies(body, t) {
    const s = api.getSave();
    if (sp && SPECIES[sp]) {
      const S = SPECIES[sp], rec = (s.caught || {})[sp], R = RARITIES[S.rarity];
      body.innerHTML = `<div class="lb-sp-head" style="--rc:${R.color}">
          <button type="button" class="secondary-btn lb-back" data-lb="species-back">${ICO.back}All fish</button>
          <canvas class="lb-sp-art" data-fish="${sp}" data-known="${rec ? 1 : 0}" aria-hidden="true"></canvas>
          <span class="lb-sp-who"><b>${rec ? esc(S.name) : 'Not yet caught'}</b><small style="color:${R.color}">${R.name}${rec ? ` · your best ${kgText(rec.best || 0)}${rec.len ? `, ${Math.round(rec.len * 10) / 10} cm` : ''}` : ''}</small></span>
        </div>` + speciesBoards(sp).map(d => boardHTML(d, false)).join('') + footHTML();
      drawArt(body);
      for (const d of speciesBoards(sp)) fill(body.querySelector(`.lb-board[data-k="${d.k}"]`), d, t, false);
      return;
    }
    let html = '<p class="lb-intro">The heaviest and the longest of every kind of fish. Pick one to see its record holders.</p>';
    // (the fish of a water no map shows stay out of the list until it opens, or one is caught)
    const known = new Set(knownSpecies(levelFromXp(s.xp).level, s.caught));
    for (const r of RARITY_ORDER) {
      const ids = IDS.filter(id => SPECIES[id].rarity === r && known.has(id));
      html += `<section class="lb-sp-group" style="--rc:${RARITIES[r].color}"><h3><i></i>${RARITIES[r].name}<span>${ids.filter(id => s.caught[id]).length} / ${ids.length}</span></h3><div class="lb-sp-grid">`;
      for (const id of ids) {
        const rec = s.caught[id];
        html += `<button type="button" class="lb-sp${rec ? '' : ' unknown'}" data-sp="${id}" aria-label="${rec ? esc(SPECIES[id].name) : 'A fish not yet caught'}: its leaderboards">
          <canvas data-fish="${id}" data-known="${rec ? 1 : 0}" aria-hidden="true"></canvas>
          <b>${rec ? esc(SPECIES[id].name) : '???'}</b><small>${rec ? kgText(rec.best || 0) : 'not yet caught'}</small></button>`;
      }
      html += '</div></section>';
    }
    body.innerHTML = html + footHTML();
    drawArt(body);
  }
  // each fish's little picture (still), dark for the ones not yet caught
  function drawArt(root) {
    requestAnimationFrame(() => root.querySelectorAll('canvas[data-fish]').forEach(c => {
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(w * d); c.height = Math.round(h * d);
      const x = c.getContext('2d');
      x.setTransform(d, 0, 0, d, 0, 0);
      const id = c.dataset.fish, known = c.dataset.known === '1';
      if (known && FishGL.ok) x.drawImage(FishGL.render(id, 0.6, w * d, h * d, { still: true, fit: 0.94 }), 0, 0, w, h);
      else FishArt.drawFitted(x, id, 0.6, w / 2, h / 2, w * 0.92, h * 0.9);
      if (!known) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(150,175,200,0.16)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
    }));
  }

  /* ================= Taps ================= */
  function onClick(e) {
    const sc = e.target.closest('[data-scope]');
    if (sc) {
      if (sc.dataset.scope === scope) return;
      scope = store.scope = sc.dataset.scope; keep();
      api.play('click');
      renderScope();
      swapBody(scope === 'friends' ? 1 : -1);
      return;
    }
    const tabBtn = e.target.closest('[data-cat]');
    if (tabBtn) {
      if (tabBtn.dataset.cat === tab) return;
      const order = CATS.map(c => c.id), dir = order.indexOf(tabBtn.dataset.cat) > order.indexOf(tab) ? 'r' : 'l';
      tab = tabBtn.dataset.cat; sp = null;
      api.play('click');
      renderTabs();
      swapBody(dir === 'r' ? 1 : -1);
      return;
    }
    const spBtn = e.target.closest('[data-sp]');
    if (spBtn) { sp = spBtn.dataset.sp; api.play('click'); swapBody(1, true); return; }
    const head = e.target.closest('.lb-head');
    if (head) {
      const el = head.closest('.lb-board'), d = defOf(el.dataset.k), isOpen = el.classList.toggle('open');
      head.setAttribute('aria-expanded', String(isOpen));
      api.play('click');
      if (d) fill(el, d, token, isOpen);
      return;
    }
    const b = e.target.closest('[data-lb]');
    if (!b) return;
    const act = b.dataset.lb;
    if (act === 'more') { const el = b.closest('.lb-board'); el.classList.add('open'); el.querySelector('.lb-head').setAttribute('aria-expanded', 'true'); api.play('click'); fill(el, defOf(el.dataset.k), token, true); }
    else if (act === 'retry') { cache.clear(); renderBody(); }
    else if (act === 'species-back') { sp = null; api.play('click'); swapBody(-1, true); }
    else if (act === 'card') { const uid = b.dataset.uid; api.play('click'); Profile.open({ uid, entry: seen.get(uid) }, b); }
    else if (act === 'friends') { api.play('click'); Social.goto('friends'); }
    else if (act === 'avatar') { api.play('click'); Avatars.open(b); }
    else if (act === 'edit') { editing = true; err = ''; api.play('click'); renderMe(); }
    else if (act === 'cancel') { editing = false; err = ''; api.play('click'); renderMe(); }
    else if (act === 'hide') hide(true);
    else if (act === 'show') hide(false);
    else if (act === 'signin') Sync.signIn(Sync.providers.includes('google') ? 'google' : Sync.providers[0]);
    else if (act === 'how') api.openModal('#m-cloud', b);
  }
  function onSubmit(e) {
    if (!e.target.matches('form.lb-edit')) return;
    e.preventDefault();
    const v = cleanName($('#lb-name').value);
    if (!NAME_RE.test(v)) { err = 'Use 3 to 20 letters or numbers (spaces, dots, dashes and apostrophes are fine too).'; renderMe(); return; }
    if (!nameOk(v)) { err = 'Please choose a different name.'; renderMe(); return; }
    const A = angler();
    A.name = v; editing = false; err = '';
    api.persist(); api.play('select');
    renderMe();
    publish().then(ok => { if (ok) renderBody(); });
  }
  function swapBody(dir, toTop) {
    const card = $('#m-board .card');
    UIFX.swap(card, $('#lb-body'), () => { renderBody(); if (toTop) card.scrollTop = Math.min(card.scrollTop, $('#lb-tabs').offsetTop - 12); }, dir);
  }
  const defOf = k => BOARDS.find(b => b.k === k) || (k.includes('.') ? speciesBoards(k.split('.')[1]).find(b => b.k === k) : null);

  /* ================= Start ================= */
  function init(a) {
    api = a;
    scope = store.scope === 'friends' ? 'friends' : 'all';
    const m = $('#m-board');
    m.addEventListener('click', onClick);
    m.addEventListener('submit', onSubmit);
    // signing in (or out) changes the card at the top, and puts your entry up
    Sync.onChange(() => {
      const uid = Sync.uid;
      if (uid !== wasUid) {
        wasUid = uid;
        cache.clear();
        if (!m.hidden) renderBody();
        if (uid) setTimeout(() => publish().then(() => { if (!m.hidden) renderBody(); }), 1200);
      }
      if (!m.hidden && !editing && !$('#lodge-boards').hidden) renderMe();
    });
  }

  return {
    init, open, show, changed, publish, mine, plausible, nameOk, cleanName, NAME_RE,
    // your name or avatar changed elsewhere (the Your angler sheet): the card at the top, and your rows
    refresh: () => { const m = $('#m-board'); if (m && !m.hidden && !editing && !$('#lodge-boards').hidden) { renderMe(); renderBody(); } },
    get angler() { return angler(); },
    BOARDS, CATS, ICO, valueAt,
    // a figure as the boards write it
    fmt: (d, v) => SHOW[d.show || 'n'](v),
  };
})();
