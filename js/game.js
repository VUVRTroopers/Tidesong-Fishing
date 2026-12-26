/* Tidesong — game loop, fishing mechanics, progression, economy and interface. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const $ = s => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const easeIn = k => k * k * k;
  const easeOutBack = k => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const pearlsHTML = n => `<span class="pearl" aria-hidden="true"></span>${fmt(n)}`;

  const canvas = $('#scene');
  const ctx = canvas.getContext('2d');
  /* The sky and water render on the GPU behind the 2D canvas when WebGL is available (#nogl forces 2D). */
  const waterCanvas = $('#water');
  const GLON = !/nogl/.test(location.hash) && WaterGL.init(waterCanvas);
  if (!GLON) waterCanvas.hidden = true;

  /* ================= Settings =================
     Kept on this device rather than in the save (the save follows your account to your other devices,
     and a phone and a computer want different things):
     gl: rich graphics, the GPU's light, water and reflections on the lake, the fish, the aquariums and
         the map; off, the simpler painted scenes and fish (lighter on the battery);
     fps: 60, or 30 to save battery; sharp: 'auto', or 'low' for a lower resolution;
     lite: lighter scenery (fewer drifting things: snow, petals, lanterns);
     motion: 'device' (as the device asks), or 'reduce' (no slow motion, flights or springy menus);
     shake: the view shaking at big moments; haptics: the phone's vibration, 'off', 'soft' or 'strong'
     (see js/haptics.js). */
  const SETTINGS_KEY = 'tidesong.settings.v1';
  const SET_DEFAULT = { gl: true, fps: 60, sharp: 'auto', lite: false, motion: 'device', shake: true, haptics: 'soft' };
  const settings = Object.assign({}, SET_DEFAULT);
  try {
    const kept = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    // (vibration had no switch of its own before: "Shake & vibration" off meant both)
    if (!('haptics' in kept) && kept.shake === false) kept.haptics = 'off';
    Object.assign(settings, kept);
  } catch (e) { /* storage unavailable */ }
  if (!['off', 'soft', 'strong'].includes(settings.haptics)) settings.haptics = SET_DEFAULT.haptics;
  Haptics.level = settings.haptics;
  const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ } };
  // the lake on the GPU: available, and wanted
  const useGPU = () => GLON && WaterGL.ok && settings.gl;
  FishGL.enabled = settings.gl;
  UIFX.setReduced(settings.motion === 'reduce');
  let glScale = 1, dynScale = 1, sceneGL = null;
  // ceilings the quality governor has set on the GPU scene's and the 2D canvas's resolution; kept on this
  // device for a week (see governQuality), so a device that needs them starts with them, rather than the
  // picture changing step by step a little way into every visit
  const QUAL_KEY = 'tidesong.quality.v1', QUAL_DAYS = 7;
  const qual = { gl: Infinity, dpr: Infinity };
  // how the quality governor is getting on (see governQuality)
  const perf = { acc: 0, dts: [], lowered: 0, hold: 0, away: true, trial: null, done: false };
  try {
    const k = JSON.parse(localStorage.getItem(QUAL_KEY));
    if (k && Date.now() - k.at < QUAL_DAYS * 864e5) {
      qual.gl = k.gl == null ? Infinity : k.gl; qual.dpr = k.dpr == null ? Infinity : k.dpr; perf.lowered = Math.min(7, k.lowered || 0);
      // (a device on which a step down brought no faster frames isn't tried again for the week)
      perf.done = !!k.done;
    }
  } catch (e) { /* storage unavailable */ }
  let frameNo = 0;
  let W = 0, H = 0, DPR = 1, L = null;

  /* ================= Save ================= */
  const SAVE_KEY = 'tidesong.save.v1';
  const fresh = () => ({
    v: 2, xp: 0, loc: 'mistwillow', caught: {}, total: 0, sound: true, intro: false,
    s2: true, // Series 2's news has been seen (a new angler finds it all new anyway)
    s3: false, // word of Emberfern Caldera has been given (by its welcome card, or the note when level 32 opens it)
    s3lv: 32, // the level Emberfern opened at when s3 was last settled (it moved from 35 to 32)
    s4: true, // word of the grand aquariums has been given (a new angler finds them in the Market in time)
    newSeen: [], // brand-new waters you have been to (until then their map card says so)
    pearls: 0, net: [], netTier: 0, uid: 1, gifts: [],
    moonlilies: 0, // Moonlilies in hand (see LILY in js/data.js): one planted beside a mated pair may bring young
    tides: null, // the daily tides: the last day claimed, the run so far, the best run and all claimed (see TIDES)
    fullWarned: 0, // the aquarium room the "full" reminder was last shown at (0: not full since)
    mapSeen: null, // the waters you have seen open on the map (a newly opened one opens before your eyes)
    ach: null, // badges and the scrapbook (js/badges.js fills this in)
    snap: null, // the perfect catch, with Heirloom gear (see SNAP): made, in a row, best run, the lesson
    // the aquariums: when they were last looked after, the pearls on each tank's sand, bonds between fish,
    // mates, each fish's unfinished pearl, when each tank was fed, and which tank was last looked at
    tank: { last: 0, sands: {}, bonds: {}, mates: {}, acc: {}, fedAt: {}, at: 0, decos: [] },
    bait: { worm: 3, shrimp: 0, roe: 0 },
    owned: { rods: ['willow'], bobbers: ['classic'], lines: ['mono'] },
    scuffed: { rods: [], bobbers: [], lines: [] }, // gear scuffed when a fish got away (see Gear.WEAR), until repaired
    equip: { rod: 'willow', bobber: 'classic', line: 'mono', bait: null },
    stats: { sold: 0, earned: 0, released: 0, bred: 0 },
    records: { heaviest: null, longest: null, priciest: null, rarest: null },
  });

  function load() {
    let d = null;
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw) d = JSON.parse(raw); } catch (e) { /* storage unavailable */ }
    const base = fresh();
    if (!d || typeof d !== 'object') return base;
    const s = Object.assign(base, d);
    // an angler from before Series 2 has its news to see (one who never got past the welcome has not)
    if (d.s2 === undefined) s.s2 = !d.intro;
    // (and one from before Emberfern Caldera, already past its level, has a welcome to it: see openPre)
    if (d.s3 === undefined) s.s3 = !d.intro;
    // one who had begun before the grand aquariums came hears of them once
    if (d.s4 === undefined) s.s4 = !d.intro;
    // Emberfern used to open at level 35, and a new angler's save started out marked as told of it (they
    // would hear when they got there). One now at 32 to 34 was never told, so has the welcome to come.
    if (d.s3lv !== SECRET_LEVEL) {
      if (s.s3 && levelFromXp(s.xp || 0).level < 35 && !(Array.isArray(d.mapSeen) && d.mapSeen.includes('emberfern'))) s.s3 = false;
      s.s3lv = SECRET_LEVEL;
    }
    if (!Array.isArray(s.newSeen)) s.newSeen = [];
    for (const k of ['bait', 'owned', 'equip', 'stats', 'records']) s[k] = Object.assign(fresh()[k], d[k] || {});
    if (!Array.isArray(s.net)) s.net = [];
    if (!Array.isArray(s.gifts)) s.gifts = [];
    if (!s.ach || typeof s.ach !== 'object') s.ach = null;
    if (!s.snap || typeof s.snap !== 'object') s.snap = null;
    s.tank = Object.assign(fresh().tank, d.tank || {});
    if (!s.tank.sands || typeof s.tank.sands !== 'object') s.tank.sands = {};
    if (!s.tank.fedAt || typeof s.tank.fedAt !== 'object') s.tank.fedAt = {};
    // the feeding cooldown, once one for all tanks (a time), now tank by tank
    if (!s.tank.feedAt || typeof s.tank.feedAt !== 'object') s.tank.feedAt = {};
    if (!s.tank.bonds || typeof s.tank.bonds !== 'object') s.tank.bonds = {};
    if (!s.tank.mates || typeof s.tank.mates !== 'object') s.tank.mates = {};
    if (!s.tank.acc || typeof s.tank.acc !== 'object') s.tank.acc = {};
    for (const k of ['rods', 'bobbers', 'lines']) if (!Array.isArray(s.owned[k])) s.owned[k] = fresh().owned[k];
    // scuffed gear: pieces you still have that can wear, each once
    {
      const sc = s.scuffed && typeof s.scuffed === 'object' ? s.scuffed : {};
      s.scuffed = {};
      for (const k of ['rods', 'bobbers', 'lines']) s.scuffed[k] = (Array.isArray(sc[k]) ? sc[k] : [])
        .filter((id, i, a) => a.indexOf(id) === i && s.owned[k].includes(id) && Gear.wears(Gear.CATALOG[k].find(g => g.id === id)));
    }
    if (!d.v) {
      // A save from before the market opened: earlier catches are sold on the player's behalf.
      let gift = 0;
      for (const id in s.caught) {
        const sp = SPECIES[id];
        if (!sp) continue;
        gift += Math.round(VALUE[sp.rarity] * (sp.worth || 1) * 0.85) * (s.caught[id].n || 0);
        const tier = RARITIES[sp.rarity].tier;
        if (!s.records.rarest || tier > RARITIES[SPECIES[s.records.rarest.id].rarity].tier) s.records.rarest = { id };
        if (s.caught[id].best && (!s.records.heaviest || s.caught[id].best > s.records.heaviest.kg)) s.records.heaviest = { id, kg: s.caught[id].best };
      }
      s.pearls = gift;
      s.stats.earned = gift;
      s.marketGift = gift;
      s.v = 2;
    }
    if (!Gear.ROD[s.equip.rod] || !s.owned.rods.includes(s.equip.rod)) s.equip.rod = 'willow';
    if (!Gear.BOB[s.equip.bobber] || !s.owned.bobbers.includes(s.equip.bobber)) s.equip.bobber = 'classic';
    if (!Gear.LINE[s.equip.line] || !s.owned.lines.includes(s.equip.line)) s.equip.line = 'mono';
    if (s.equip.bait && !(s.bait[s.equip.bait] > 0)) s.equip.bait = null;
    s.netTier = clamp(s.netTier | 0, 0, TANKS.length - 1);
    // fish kept before genes: each is given its own, steadily (from its number), sized as it is; none
    // starts to shimmer, though some turn out to carry it
    for (const r of s.net) {
      if (r.g || !SPECIES[r.id]) continue;
      let seed = (r.uid * 2654435761) >>> 0;
      const rnd = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296);
      const sp = SPECIES[r.id];
      r.g = wildGenes(r.id, clamp01((r.cm - sp.cm[0]) / (sp.cm[1] - sp.cm[0])), rnd);
      if (r.g.a[0] && r.g.a[1]) r.g.a[1] = 0;
      r.v = 0;
      if (carries(r.g.a) && rnd() < SHIMMER.tell) r.tell = 1;
    }
    // shimmering Commons, Rares and Epics now sell for more (SHIMMER.mult): one kept, or waiting in the
    // nursery, takes its new price (never less than it had)
    const reprice = r => { if (r && r.v > 0 && SPECIES[r.id] && Number.isFinite(r.kg) && Number.isFinite(r.cm)) r.value = Math.max(r.value || 0, fishValue(r.id, r.kg, r.cm, r.v)); };
    for (const r of s.net) reprice(r);
    if (Array.isArray(s.tank.nursery)) for (const k of s.tank.nursery) reprice(k);
    // (and fish waiting at the Lodge for room, js/tank.js: only real fish)
    if (s.tank.wait !== undefined) s.tank.wait = Array.isArray(s.tank.wait) ? s.tank.wait.filter(r => r && SPECIES[r.id] && Number.isFinite(r.uid)) : [];
    for (const r of s.tank.wait || []) reprice(r);
    s.fullWarned = Math.max(0, s.fullWarned | 0);
    // (a save from before the map showed waters opening has seen every water it has open)
    if (!Array.isArray(s.mapSeen)) s.mapSeen = LOCATIONS.filter(l => !l.secret && levelFromXp(s.xp).level >= l.level).map(l => l.id);
    // decorations: known pieces only, each in a tank that is owned (or the storeroom, -1), and never
    // more in a tank than it has room for (the extras go to the storeroom)
    {
      const seen = new Set(), room = {};
      s.tank.decos = (Array.isArray(s.tank.decos) ? s.tank.decos : []).filter(d => d && Deco.DEF[d.id] && Number.isFinite(d.uid) && !seen.has(d.uid) && seen.add(d.uid))
        .map(d => ({ uid: d.uid | 0, id: d.id, t: Number.isInteger(d.t) && d.t >= 0 && d.t <= s.netTier ? d.t : -1 }));
      for (const d of s.tank.decos) if (d.t >= 0) { room[d.t] = (room[d.t] || 0) + 1; if (room[d.t] > (Deco.CAP[TANKS[d.t].id] || 0)) d.t = -1; }
    }
    // From one tank to many: every tank bought is kept. Pearls on the old sand and the last feeding move
    // to the tank the fish were living in, and every fish is given a home tank.
    if (Array.isArray(s.tank.drops)) { if (s.tank.drops.length) s.tank.sands[s.netTier] = (s.tank.sands[s.netTier] || []).concat(s.tank.drops); delete s.tank.drops; }
    if (s.tank.fed) { s.tank.fedAt[s.netTier] = Math.max(s.tank.fedAt[s.netTier] || 0, s.tank.fed); delete s.tank.fed; }
    s.tank.at = clamp(d.tank && Number.isInteger(d.tank.at) ? d.tank.at : s.netTier, 0, s.netTier);
    homeFish(s);
    return s;
  }
  // (bg: the game's own keeping by the clock, the aquarium's, rather than the angler's doing: see js/sync.js)
  function persistRaw(bg) {
    if (Sync.frozen) return; // a save from another device is being put in place
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
    Sync.changed(false, bg === true);
    Board.changed();
    Social.changed();
    Notify.changed();
  }
  // every change to the save is a chance to have earned a badge
  function persist(bg) { persistRaw(bg); Badges.poke(); }
  let save = load();

  const locById = id => LOCATIONS.find(l => l.id === id) || LOCATIONS[0];
  const lvl = () => levelFromXp(save.xp);
  const isUnlocked = loc => lvl().level >= loc.level;
  const xpToReach = level => { let s = 0; for (let i = 1; i < level; i++) s += xpForLevel(i); return s; };
  const netCap = () => tanksRoom(save.netTier);
  /* The tanks' places in use: every fish in them, and the places kept for fish in your Marketplace offers
     (js/trade.js: held), which a new catch or a young one can't take. A fish that comes back from an
     offer finds its place waiting; one that still finds no room waits at the Lodge (js/tank.js). */
  const heldForOffers = () => (typeof Trade !== 'undefined' && Trade.held ? Trade.held() : 0);
  const netUsed = () => save.net.length + heldForOffers();
  // "…full (30 of 30, 2 kept for your Marketplace offers)" and the like
  const keptWords = h => `${h} ${h === 1 ? 'place' : 'places'} kept for your Marketplace offers`;
  const activeBait = () => (save.equip.bait && save.bait[save.equip.bait] > 0 ? save.equip.bait : null);
  /* What the equipped gear does for the fight, from each piece's tier: the rod widens the band, the line
     slows the drain, the bobber speeds the fill (a scuffed piece a little less: Gear.WEAR). heir marks slots
     holding an Heirloom, which get a gilded reel. */
  function gearPerks() {
    const rod = Gear.ROD[save.equip.rod], line = Gear.LINE[save.equip.line], bob = Gear.BOB[save.equip.bobber];
    const perk = (kind, g) => Gear.perkOf(kind, g, g && Gear.isScuffed(save, kind, g.id)) || {};
    return {
      band: perk('rods', rod).band || 1,
      drain: perk('lines', line).drain || 1,
      fill: perk('bobbers', bob).fill || 1,
      heir: { rod: !!(rod && rod.heir), line: !!(line && line.heir), bobber: !!(bob && bob.heir) },
    };
  }
  if (!isUnlocked(locById(save.loc))) save.loc = 'mistwillow';

  /* ================= State ================= */
  const G = {
    phase: 'idle', pt: 0, t: 0, acc: 0,
    bob: { fx: 0.6, fy: 0.3, nib: 0 },
    cast: null, wait: null, hooked: null, reel: null, land: null, retrieve: null,
    entry: { x: 0, y: 0 }, facing: 1,
    ripples: [], drops: [],
    rodBend: 0.08, swing: 0, pull: 0, spin: 0,
    forced: null, rippleT: 0, baitRanOut: null,
    pend: { a: 0, v: 0 }, tipPrev: null, tipVel: { x: 0, y: 0 }, flex: 0, flexV: 0, bobDip: 0, prevFishV: 0,
  };
  const STEP = 1 / 120;
  const FSQ = 0.6; // how much the fish below is foreshortened, seen from the shore
  let FS = null; // the fish on the line (one of the shadows below; see SHOAL)
  let lit = Gear.STUDIO; // the lake's light for gear and the leaping fish

  /* ================= Interface refs ================= */
  const ui = {
    prompt: $('#prompt'), reel: $('#reel'), band: $('#band'), marker: $('#marker'),
    ringFill: $('#ring-fill'), ringNotch: $('#ring-notch'), ring: $('#reel .ring'), ringHead: $('#ring-head'), reelHint: $('#reel-hint'),
    track: $('#track'), mkTrail: $('#mk-trail'), mkAura: $('#mk-aura'),
    placeName: $('#place-name'), placeTime: $('#place-time'), lvl: $('#lvl-num'), xpFill: $('#xp-fill'), xpText: $('#xp-text'),
    sound: $('#btn-sound'), toasts: $('#toasts'), bondLive: $('#bond-live'), veil: $('#veil'), rvCanvas: $('#rv-canvas'),
    pearls: $('#pearl-count'), pearlBtn: $('#btn-pearls'), netBtn: $('#btn-net'), netCount: $('#net-count'), tankDot: $('#tank-dot'),
    baitBtn: $('#btn-bait'), baitLabel: $('#bait-label'), baitDot: $('#bait-dot'),
  };
  const RING_C = 2 * Math.PI * 50;
  ui.ringFill.style.strokeDasharray = RING_C.toFixed(2);
  ui.ringNotch.setAttribute('transform', `rotate(${REEL_ESCAPE * 360} 60 60)`);
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const CAST_TEXT = coarse ? 'Tap the water where you’d like to cast' : 'Click where you’d like to cast, or press Space';
  // (a tap with the line out, before a bite, reels it back in)
  const WAIT_TEXT = coarse ? 'Waiting for a bite… tap to reel in' : 'Waiting for a bite… click or press Space to reel in';
  ui.reelHint.textContent = coarse
    ? 'Hold anywhere to push the green band right. Let go and it drifts left. Keep the gold line inside it.'
    : 'Hold the mouse button or Space to push the green band right. Let go and it drifts left. Keep the gold line inside it.';

  /* ================= Audio + wake lock ================= */
  let wakeLock = null, wakeTried = false;
  function unlockAudio() {
    if (!Sound.ready) {
      Sound.init();
      Sound.setEnabled(save.sound);
      Sound.startAmbient(save.loc);
    } else Sound.resume();
    if (!wakeTried && navigator.wakeLock) {
      wakeTried = true;
      navigator.wakeLock.request('screen').then(l => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }).catch(() => {});
    }
  }
  document.addEventListener('pointerdown', unlockAudio, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { Sound.suspend(); pointers.clear(); keyHold = false; }
    else { if (Sound.ready) Sound.resume(); if (!wakeLock) wakeTried = false; }
  });
  // the phone's vibration, shaped to each moment (js/haptics.js; off, soft or strong in the settings)
  const buzz = (name, arg) => Haptics.play(name, arg);

  /* ================= Input ================= */
  const pointers = new Set();
  let keyHold = false;
  const holding = () => pointers.size > 0 || keyHold;
  const openModals = () => document.querySelectorAll('.modal:not([hidden]):not(.closing)');
  const modalOpen = () => openModals().length > 0;

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.add(e.pointerId);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    press({ x: e.clientX, y: e.clientY }, e);
    e.preventDefault();
  });
  // with a mouse, a faint ring on the water shows where a click would cast
  canvas.addEventListener('pointermove', e => { G.hover = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, t: G.t } : null; });
  canvas.addEventListener('pointerleave', () => { G.hover = null; });
  const release = e => pointers.delete(e.pointerId);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  /* Holding a finger on the water is how you reel, and to the browser that is a long press: Chrome on
     Android buzzes the phone for one (as it would before opening a menu), whatever the game's own
     setting. The touch is the game's alone, so the browser's own gestures on the water (long press,
     double-tap zoom, the magnifier) are stopped at the start. (The aquarium's water does the same.) */
  canvas.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  window.addEventListener('blur', () => { pointers.clear(); keyHold = false; });

  const HOLD_KEYS = new Set([' ', 'Spacebar', 'ArrowUp', 'ArrowRight', 'w', 'W', 'd', 'D']);
  window.addEventListener('keydown', e => {
    if (wheel.open) {
      if (e.key === 'Escape') { closeWheel(); wheel.btn.focus({ preventScroll: true }); return; }
      if (wheelKey(e) || HOLD_KEYS.has(e.key)) return;
    }
    if (e.key === 'Escape') {
      // (on a phone, the map's card pulled up for the fish goes back down first)
      if (mapView.open && mapView.expanded && MAP_COMPACT.matches && modalStack[modalStack.length - 1] === $('#m-map')) { setExpanded(false); return; }
      const top = modalStack[modalStack.length - 1];
      if (top && !catchPending(top)) closeModal(top, true);
      return;
    }
    if (modalOpen() || !HOLD_KEYS.has(e.key)) return;
    const onButton = e.target && e.target.closest && e.target.closest('button');
    if (onButton && G.phase === 'idle' && e.key === ' ') return; // let a focused button use Space
    e.preventDefault();
    unlockAudio();
    if (!e.repeat) press(null, e);
    keyHold = true;
  });
  window.addEventListener('keyup', e => { if (HOLD_KEYS.has(e.key)) keyHold = false; });

  /* A tap, a click or Space on the water: it casts; with the line out, before a bite, it reels the line
     back in; at the bite itself, with Heirloom gear, it may snatch the fish straight out (see "The perfect
     catch"); and while a catch comes up, it speeds it along (see fastForward). ev: the input event, for
     when it happened and what made it. */
  function press(at, ev) {
    if (modalOpen()) return;
    if (G.phase === 'idle') cast(at);
    else if (G.phase === 'waiting') { Sound.play('reelIn', save.equip.rod); startRetrieve(); }
    else if (G.phase === 'bite') snapTap(ev);
    else if (G.phase === 'landing' && G.land) fastForward(G.land);
  }

  /* ================= Geometry ================= */
  function rodTip() {
    const b = L.rodBase, t0 = L.rodTip;
    const dx = t0.x - b.x, dy = t0.y - b.y, len = Math.hypot(dx, dy);
    const ca = Math.cos(G.swing), sa = Math.sin(G.swing);
    return {
      x: b.x + dx * ca - dy * sa + G.pull * len * 0.07 + G.flex * 0.25,
      y: b.y + dx * sa + dy * ca + G.rodBend * len * 0.13 + G.flex,
    };
  }
  const bobR = () => Math.max(5, L.m * 0.012);
  // a scuffed piece in use is drawn the worse for wear (rods.js and gear.js) until it is repaired
  const worn = kind => Gear.isScuffed(save, kind, save.equip[Gear.SLOT[kind]]);
  function bobPos() { return { x: G.bob.fx * W, y: L.horizon + G.bob.fy * (H - L.horizon) }; }
  /* The idle bobber hangs from the rod tip on a damped pendulum (see physics()). */
  function dangle(tip) { const len = L.m * 0.075; return { x: tip.x + Math.sin(G.pend.a) * len, y: tip.y + Math.cos(G.pend.a) * len }; }

  /* Wave height at a point on the water, using the same waves the GPU water draws (roughly -1..1). */
  const WAVES = [[0.10, 0.995, 2.2, 1.20, 0.42], [0.62, 0.785, 3.6, -1.55, 0.30], [-0.71, 0.704, 5.3, 1.90, 0.22], [0.28, 0.960, 8.7, -2.60, 0.15]];
  function waveHeight(pt, t) {
    const d = clamp((pt.y - L.horizon) / (H - L.horizon), 0, 1), z = 1 / (d + 0.035);
    const px = (pt.x / W - 0.5) * (W / H) * z * 6, pz = z * 6, tt = t % 1000;
    let h = 0;
    for (const [dx, dz, f, sp, a] of WAVES) h += Math.sin((px * dx + pz * dz) * f + tt * sp) * a;
    return h;
  }

  /* Coupled rod, line and bobber motion. */
  function physics(dt) {
    if (dt <= 0) return;
    const tip = rodTip();
    if (G.tipPrev) {
      const vx = (tip.x - G.tipPrev.x) / dt;
      const ax = clamp((vx - G.tipVel.x) / dt, -30000, 30000);
      G.tipVel = { x: vx, y: (tip.y - G.tipPrev.y) / dt };
      const len = L.m * 0.075, p = G.pend;
      const acc = -(1400 / len) * Math.sin(p.a) - 2.4 * p.v - (ax * Math.cos(p.a) / len) * 0.6 + Math.sin(G.t * 0.9) * 0.35;
      p.v += acc * dt;
      p.a = clamp(p.a + p.v * dt, -1.1, 1.1);
    }
    G.tipPrev = tip;
    let drive = 0;
    if (G.phase === 'waiting' || G.phase === 'escaped') {
      const r = bobR();
      let target = waveHeight(bobPos(), G.t) * r * 0.42;
      if (G.phase === 'waiting' && G.bob.nib > 0) target += Math.sin(((0.36 - G.bob.nib) / 0.36) * Math.PI) * r * 0.75;
      drive = ((target - G.bobDip) / dt) * 9;
      G.bobDip = target;
    } else if (G.phase === 'reeling' && G.reel) {
      const fv = G.reel.fish.v;
      drive = ((fv - G.prevFishV) / dt) * 7;
      G.prevFishV = fv;
    }
    G.flexV += (-170 * G.flex - 12 * G.flexV + clamp(drive, -5000, 5000)) * dt;
    G.flex = clamp(G.flex + G.flexV * dt, -L.m * 0.03, L.m * 0.03);
  }
  function entryTarget() {
    const f = G.reel ? G.reel.fish.shown : 0.5, b = bobPos();
    const span = Math.min(W * 0.6, 620);
    const cx = clamp(b.x, span / 2 + 24, W - span / 2 - 24);
    return { x: cx - span / 2 + f * span, y: b.y + Math.sin(G.t * 3.1) * 2 };
  }
  /* Nearer water draws larger: the bobber's size at a height on screen, 1 where casts land on average. */
  function persp(y) {
    const wh = H - L.horizon, k0 = 0.55 + (L.bob.y - L.horizon) / wh;
    return clamp((0.55 + (y - L.horizon) / wh) / k0, 0.8, 1.22);
  }

  /* ================= Effects ================= */
  function ripple(x, y, n = 1, size = 1) {
    // (what floats nearby rocks as it passes)
    Scenes.disturb(x, y, Math.min(1.5, size));
    for (let i = 0; i < n; i++) G.ripples.push({ x, y, t: -i * 0.22, life: 1.6 + size * 0.4, max: L.m * 0.06 * size });
  }
  function splash(p, size = 1) {
    const n = Math.round(10 * size);
    for (let i = 0; i < n; i++) {
      G.drops.push({ x: p.x + rand(-6, 6) * size, y: p.y, vx: rand(-90, 90) * size, vy: -rand(120, 300) * Math.sqrt(size), t: 0, floor: p.y + 2, r: rand(1, 2.6) * Math.min(1.6, size) });
    }
    ripple(p.x, p.y, 2, size);
  }

  /* ================= Phases ================= */
  function setPhase(p) {
    G.phase = p; G.pt = 0;
    document.body.classList.toggle('is-busy', ['bite', 'reeling', 'landing', 'escaped'].includes(p));
    if (['bite', 'reeling', 'landing'].includes(p)) closeWheel(null, true);
    document.body.classList.toggle('is-reeling', p === 'reeling');
  }

  /* Where a cast aimed at a point on screen comes down: that spot, or the nearest water the line reaches
     (so a tap on the sky or the dock casts as far, or as near, as it can toward it). */
  const REACH = { x0: 0.1, x1: 0.96, y0: 0.06, y1: 0.72 };
  function aimPoint(x, y) {
    const wh = H - L.horizon;
    return { x: clamp(x, W * (L.portrait ? REACH.x0 : REACH.x0 + 0.02), W * REACH.x1), y: L.horizon + clamp((y - L.horizon) / wh, REACH.y0, REACH.y1) * wh };
  }

  function cast(at) {
    setPhase('casting');
    const wh = H - L.horizon, base = (L.bob.y - L.horizon) / wh;
    let tx, fy;
    if (G.aim) { tx = G.aim[0] * W; fy = G.aim[1]; G.aim = null; }
    else if (at) { const q = aimPoint(at.x, at.y); tx = q.x; fy = (q.y - L.horizon) / wh; }
    else {
      // each cast lands somewhere a little different: further out or nearer in, a little left or right
      const tri = () => Math.random() + Math.random() - 1;
      tx = clamp(L.bob.x + tri() * (L.portrait ? 0.24 : 0.2) * W, W * (L.portrait ? 0.34 : 0.28), W * 0.92);
      fy = clamp(base + tri() * 0.17, 0.17, 0.56);
    }
    const to = { x: tx, y: L.horizon + fy * wh };
    // a longer cast flies a little longer and higher
    const reach = clamp(Math.hypot(to.x - L.rodTip.x, to.y - L.rodTip.y) / (W * 0.45), 0.5, 1.6);
    // if it would come down on something floating or standing in the water, it strikes that first
    // (where it stands up out of the water, like a float, a cast at what you can see of it strikes it too)
    const obj = Scenes.obstacles(L, G.t + 0.3 + 0.5 * reach).find(o => ((to.x - o.x) / o.rx) ** 2 + ((to.y - o.y) / o.ry) ** 2 < 1 || (o.body && Math.hypot(to.x - o.body.x, to.y - o.body.y) < o.body.r));
    G.cast = { to, obj, launched: false, lt: 0, k: 0, from: null, dur: 0.46 + 0.17 * reach, arc: H * (0.11 + 0.05 * reach), hit: null, mark: { ...to } };
    if (obj) G.cast.to = { x: to.x, y: obj.post ? lerp(obj.top, obj.y, 0.35) : obj.top + (to.y - obj.y) * 0.3 };
    Sound.play('cast', save.equip.line);
    setPrompt('');
    ui.prompt.classList.remove('breathe');
    // The reminder that the tanks are full shows once, on the first cast after they fill. It comes back
    // only at a new ceiling: after a new tank is bought and filled, or the tanks are emptied to three
    // quarters and filled again. A player who keeps fishing at the ceiling, selling one to keep one,
    // knows already.
    const cap = netCap(), used = netUsed();
    if (used <= cap * 0.75) save.fullWarned = 0;
    else if (used >= cap && save.fullWarned !== cap) {
      save.fullWarned = cap; persist();
      toast(`Your ${save.netTier ? 'aquariums are' : 'aquarium is'} full. Sell a few fish, or buy another tank, to keep new catches.`, '#ff8c7c', 4800, { go: 'tanks' });
    }
  }

  function landBobber() {
    const to = G.cast.to, s = persp(to.y), soft = G.cast.hit ? 0.75 : 1;
    G.bob.fx = to.x / W;
    G.bob.fy = (to.y - L.horizon) / (H - L.horizon);
    G.bob.s = s;
    G.bob.nib = 0;
    Sound.play('plop', soft, save.equip.bobber);
    ripple(to.x, to.y, 3, 1.2 * s * soft);
    for (let i = 0; i < Math.round(6 * soft); i++) G.drops.push({ x: to.x, y: to.y, vx: rand(-60, 60) * s, vy: -rand(80, 170) * s * soft, t: 0, floor: to.y + 2, r: rand(1, 2) * s });
    setPhase('waiting');
    // (with Heirloom gear: a glint of gold spreading from the bobber, the perfect catch ready)
    G.armFx = snapOn() ? { at: G.t, n: heirGear().length } : null;
    G.wait = { tick: 0, min: rand(1.0, 1.8), nibCool: rand(1, 2), taker: null, next: null, comeAt: 0, eager: false, spooked: 0 };
    stirShoal(to);
    setPrompt(WAIT_TEXT);
  }

  /* The bobber comes down on something in the water: a thud, the thing dips and rocks, and the bobber
     bounces, slides or drops off it into the water beside it. */
  const IMPACT = {
    ice: { hold: 0.05, dur: 0.42, arc: 0.04 }, leaf: { hold: 0.42, dur: 0.34, arc: 0.004 },
    paper: { hold: 0.12, dur: 0.36, arc: 0.025 }, wood: { hold: 0, dur: 0.34, arc: 0.012 }, glass: { hold: 0.04, dur: 0.4, arc: 0.03 },
  };
  function impact() {
    const C = G.cast, o = C.obj, I = IMPACT[o.kind] || IMPACT.ice, r = bobR() * persp(o.y);
    const side = Math.sign(C.to.x - o.x) || (Math.random() < 0.5 ? -1 : 1);
    const to = o.post
      ? { x: o.x + side * (o.rx + r * 1.4), y: o.y + o.ry * 0.8 }
      : { x: o.x + side * (o.rx * 1.02 + r * 1.6) + rand(-0.15, 0.15) * o.rx * 0.3, y: o.y + o.ry * rand(0.35, 0.9) };
    to.x = clamp(to.x, W * 0.06, W * 0.97);
    to.y = clamp(to.y, L.horizon + (H - L.horizon) * 0.08, H - L.m * 0.14);
    C.hit = { o, f: o.f, t: 0, hold: I.hold, dur: I.dur, arc: L.m * I.arc, at: { ...C.to }, ox: o.x, otop: o.top, from: null, to };
    Sound.play('thud', o.kind, (C.to.x / W - 0.5) * 0.8);
    Badges.note('bonk');
    Scenes.knock(o.f, G.t, o.kind === 'wood' ? 0.8 : 1, C.to.x);
    ripple(o.x, o.y, 2, Math.min(1.4, o.rx / (L.m * 0.05)) * 0.8);
    // what flies off it: chips of ice, beads of water off a leaf, a splinter or two of wood
    const bits = { ice: ['rgba(230,245,255,0.95)', 9, 1.2], leaf: ['rgba(225,245,255,0.85)', 6, 0.9], wood: ['rgba(150,110,70,0.9)', 4, 0.9], paper: ['rgba(255,220,170,0.7)', 3, 0.6], glass: ['rgba(200,245,255,0.9)', 6, 1] }[o.kind];
    if (bits) for (let i = 0; i < bits[1]; i++) G.drops.push({ x: C.to.x, y: C.to.y, vx: rand(-90, 90) * bits[2], vy: -rand(60, 170) * bits[2], t: 0, floor: o.y + o.ry, r: rand(0.8, 1.8), col: bits[0] });
  }

  /* A nibble: one of the fish circling noses in (usually the one that will bite, now and then a looker). */
  function nibble() {
    const around = SHOAL.filter(S => S.mode === 'circle' && !S.gone);
    if (!around.length) return false;
    const T = G.wait && G.wait.taker, others = around.filter(S => S !== T);
    const S = T && T.mode === 'circle' && (!others.length || Math.random() < 0.65) ? T : others[Math.floor(Math.random() * others.length)];
    S.nib = 0.36;
    G.bob.nib = 0.36;
    Sound.play('nibble');
    const p = bobPos(); ripple(p.x, p.y, 1, 0.7);
    return true;
  }

  function bite() {
    const bait = activeBait(), Wt = G.wait || {};
    // the fish rolled when the bobber landed, unless the bait was changed since (or a test asked for one)
    let next = Wt.next;
    if (!next || G.forced || next.bait !== bait) next = rollNext();
    if (bait) {
      save.bait[bait] -= 1;
      if (save.bait[bait] <= 0) { save.bait[bait] = 0; save.equip.bait = null; G.baitRanOut = bait; }
      persist();
      updateHUD();
    }
    G.hooked = { id: next.id, rarity: next.rarity, bait, fish: next.fish };
    // the fish that came to the bobber takes it; the rest scatter at the commotion
    let T = Wt.taker && SHOAL.includes(Wt.taker) && !Wt.taker.gone ? Wt.taker : null;
    if (!T) {
      const m = mouthAt();
      T = addShadow({ x: m.x, y: m.y, k: sizeK(next.fish.cm), depth: 0.6 });
      T.rad = shadowLen(T) * 0.5; T.orbit = rand(0, TAU);
    }
    FS = T;
    Object.assign(T, { mode: 'hooked', taker: false, gone: false, kT: sizeK(next.fish.cm) });
    const b = bobPos();
    for (const S of SHOAL) {
      if (S === T || S.gone) continue;
      if (LOOKING.has(S.mode) || S.mode === 'leave' || plane(S.x, S.y, b.x, b.y) < 0.3) { if (Math.random() < 0.6) flee(S, b); else leave(S); }
    }
    G.lastBite = { pt: G.pt, eager: !!Wt.eager, spooked: Wt.spooked || 0, rarity: next.rarity };
    G.biteFx = { t0: G.t, home: null, fly: null, trail: [] };
    G.staged = false;
    setPhase('bite');
    openSnap(next.rarity);
    splash(bobPos(), 1);
    // The same cue for every fish: rarity shows only in how hard it fights.
    Sound.play('bite');
    buzz('bite');
    G.flexV += L.m * 1.4;
    setPrompt('Fish on!');
    ui.prompt.classList.remove('alert'); void ui.prompt.offsetWidth; ui.prompt.classList.add('alert');
  }

  /* The meter flows in while the fish strikes, so it has settled by the time you take control: the ring
     spins up from its centre, the track opens out from the middle with light running along it, the band
     grows into place and the gold line drops in; the ring's fish arrives with the bite mark (.reel.enter
     in the page's styles). The ring fills up to its starting point as it comes. */
  function stageReel() {
    if (G.staged) return;
    G.staged = true;
    // (the band is the same width for every fish: only the rod changes it, so it never gives the rarity away)
    const P = gearPerks(), w = REEL_BAND * P.band;
    ui.reelHint.hidden = save.total >= 3;
    ui.reel.classList.toggle('perk-band', P.heir.rod);
    ui.reel.classList.toggle('perk-meter', P.heir.bobber || P.heir.line);
    clearTimeout(G.reelHideT);
    ui.reel.classList.remove('won', 'lost', 'danger', 'straining');
    ui.reel.style.setProperty('--strain', '0');
    ui.reel.classList.add('in');
    ui.ring.classList.remove('draining');
    ui.ring.style.transform = '';
    ui.ring.style.setProperty('--glow', '0.1');
    ui.ring.style.setProperty('--halo', '0');
    ui.band.style.left = `${((0.5 - w / 2) * 100).toFixed(3)}%`;
    ui.band.style.width = `${(w * 100).toFixed(3)}%`;
    ui.marker.style.left = '50%';
    resetMarker();
    setRingFill(0);
    ui.reel.hidden = false;
    G.enterAt = G.t;
    ui.reel.classList.remove('enter');
    // (for everyone: reduced motion changes only the menus and the landing, never the fight)
    void ui.reel.offsetWidth; ui.reel.classList.add('enter');
    Sound.play('meterIn');
  }
  // how far the ring's fill has risen toward the meter's real level as it arrives (0 to 1)
  const enterFill = () => (G.enterAt == null ? 1 : easeOut(clamp((G.t - G.enterAt - 0.1) / 0.5, 0, 1)));

  function startReel() {
    const D = REEL[G.hooked.rarity], P = gearPerks();
    stageReel();
    setPhase('reeling');
    G.reel = {
      mods: P,
      band: { x: 0.5, v: 0, w: REEL_BAND * P.band },
      fish: { p: 0.5, v: 0, target: 0.5, k: D.stiff[0], timer: 0.45, mode: 'move', ph1: rand(0, TAU), ph2: rand(0, TAU), shown: 0.5, tt: 0, anchor: 0.5 },
      progress: REEL_START, inBand: true, el: 0, splashT: 0, best: REEL_START, stall: 0, strain: 0, strainShown: 0, toldStrain: false, out: 0,
    };
    G.acc = 0;
    G.entry = bobPos();
    G.breach = null;
    G.reel.glimpse = planGlimpse();
    setPrompt('');
    G.reel.fx = { s: 1, v: 0, step: -1, flash: 0, d: 0, beat: 0, t: 0 };
    updateReelUI(0);
    Sound.startReel(save.equip.rod);
  }

  /* ================= The perfect catch =================
     With Heirloom gear on, a fish can be snatched out of the water the instant it bites: a tap, a click
     or Space within a moment of the bite yanks it straight out, with no fight. The moment is short, and
     shorter the rarer the fish (which the bite itself never tells you). Each rung of Heirloom on each
     piece widens it a little (Heirloom I is one rung, III three), and the rod, bobber and line add up, to
     nine rungs at most. A gold ring closes on the bobber over exactly that moment. A tap before the bite
     reels the line in, as always, so it can't be guessed; a tap too late does nothing, and the fight
     begins just as it always does.
     The windows (SNAP.win) were set against reaction times from the bite to the input event's own
     timestamp: about 235 ms for a keen player at a keyboard or mouse (a quick one nearer 205), and
     30 ms more for a finger on glass, which reaches the game later and is allowed that much more
     (SNAP.touch). For a keen player that gives about 40% of Commons with one Heirloom rung and over 90%
     with nine; Rares 15% to 65%; Epics 4% to 30%; Legendaries under 3% even fully kitted (a quick player
     perhaps one in seven), and Extremes hardly ever.
     The first Heirloom bites are a lesson: time all but stops while the ring closes slowly, a hand
     tapping beside the bobber, until a perfect catch is made (or three lessons have passed). */
  const SNAP = {
    // ms with one rung, and how much each further rung adds
    win: { common: [226, 8], rare: [201, 6], epic: [181, 4.5], legendary: [152, 3.1], extreme: [138, 2.75] },
    touch: 30, // a finger on glass reaches the game later than a key or a click
    slow: 16, // at 30 frames a second the bite reaches the screen a frame later
    lesson: { win: 1500, scale: 0.16, max: 3 },
  };
  const SNAP_SQ = 0.5; // the ring lies on the water, seen from the shore
  /* Gentler in the hand. On a touch screen (a phone or a tablet, held close, the whole of it in view),
     and with motion reduced, the perfect catch keeps its ring exactly as it is but lands softly: at the
     tap a slow swell of gold instead of a flash, one ring spreading instead of two, half the sparks and
     dimmer, the "Perfect" stamp easing in without a bounce, the bite mark fading instead of vanishing,
     no jolt of the view (at the tap or as the fish breaks out), a lighter haul on the rod, and a quieter
     TA-DA (a smaller bloom, and no white wash over the screen) as the fish comes up. SNAP_SOFT: how. */
  const SNAP_SOFT = { flash: 0.36, flashR: 0.12, flashDur: 0.36, flashRise: 0.06, ringA: 0.7, ringW: 0.6, ringDur: 0.6, reach: 1.25, sparks: 9, sparkA: 0.6, tada: 0.45 };
  const coarsePointer = window.matchMedia ? matchMedia('(pointer: coarse)') : { matches: false };
  // ev: the tap that made the catch (a finger is gentle wherever it is)
  const snapSoft = ev => !!(ev && (ev.pointerType === 'touch' || ev.pointerType === 'pen')) || coarsePointer.matches || UIFX.reduced();
  const heirGear = () => [Gear.ROD[save.equip.rod], Gear.BOB[save.equip.bobber], Gear.LINE[save.equip.line]].filter(g => g && g.heir);
  // how many Heirloom rungs the equipped gear adds up to (0: none, and no perfect catch)
  function heirRungs() {
    let n = 0;
    for (const g of [Gear.ROD[save.equip.rod], Gear.BOB[save.equip.bobber], Gear.LINE[save.equip.line]]) if (g && g.heir) n += g.tier - 5;
    return n;
  }
  // n: perfect catches made; run: in a row now; best: the longest run; learned: the lesson done;
  // lessons: lessons missed; shown: the Heirloom's introduction seen; off: turned off in the Settings;
  // quiet: bites in a row let go by without a try at it; told: the reminder that it can be turned off seen
  const snapState = () => (save.snap = save.snap || { n: 0, run: 0, best: 0, learned: 0, lessons: 0, shown: 0, off: 0, quiet: 0, told: 0 });
  // the perfect catch is there to be made: Heirloom gear on, and not turned off in the Settings
  const snapOn = () => heirRungs() > 0 && !(save.snap && save.snap.off);
  // any Heirloom piece owned, worn or not (or worn once): the Settings' switch is the player's from then on
  const heirOwned = () => !!save.snap || [['rods', Gear.ROD], ['bobbers', Gear.BOB], ['lines', Gear.LINE]].some(([k, M]) => (save.owned[k] || []).some(id => M[id] && M[id].heir));
  // a tap this soon after the moment has closed still counts as a try at it (a slow hand, not the fight)
  const SNAP_TRY = 300;
  const snapWindow = (rarity, rungs) => { const [w, step] = SNAP.win[rarity] || SNAP.win.common; return w + step * (rungs - 1); };
  // the bite: the moment opens (with Heirloom gear on)
  function openSnap(rarity) {
    const h = heirRungs();
    G.snap = null;
    if (!h || (save.snap && save.snap.off)) return;
    const st = snapState(), lesson = !st.learned && st.lessons < SNAP.lesson.max;
    G.snap = { at: performance.now(), win: lesson ? SNAP.lesson.win : snapWindow(rarity, h), h, lesson, state: 'open', sparks: [] };
    if (lesson) G.timeScale = SNAP.lesson.scale;
  }
  // a tap during the bite: in time, the fish is snatched out; too late, nothing (the fight begins as ever)
  function snapTap(ev) {
    const S = G.snap;
    if (!S) return;
    // (a try at it, in time or not, and the reminder that it can be turned off waits again: see snapNag)
    if (S.state === 'open' || (S.state === 'missed' && performance.now() - S.endAt < SNAP_TRY)) snapState().quiet = 0;
    if (S.state !== 'open') { if (S.state === 'missed' && !S.late) S.late = performance.now(); return; }
    const when = ev && ev.timeStamp > 0 ? ev.timeStamp : performance.now();
    const allow = (ev && (ev.pointerType === 'touch' || ev.pointerType === 'pen') ? SNAP.touch : 0) + (settings.fps === 30 ? SNAP.slow : 0);
    const dt = when - S.at - allow;
    if (when >= S.at && dt <= S.win) perfectCatch(S, Math.max(0, dt), snapSoft(ev));
    else closeSnap(S, true);
  }
  function closeSnap(S, late) {
    const st = snapState();
    S.state = 'missed'; S.endAt = performance.now();
    if (late) S.late = S.endAt;
    if (S.lesson) st.lessons += 1;
    else st.run = 0;
    // (the moment let go by with no tap at all)
    if (!late) st.quiet = (st.quiet | 0) + 1;
    G.timeScale = 1;
  }
  function perfectCatch(S, dt, soft) {
    const st = snapState();
    S.state = 'hit'; S.endAt = performance.now(); S.dt = dt; S.soft = !!soft;
    st.n += 1; st.run += 1; st.best = Math.max(st.best, st.run);
    if (S.lesson) st.learned = 1;
    S.run = st.run;
    G.timeScale = 1;
    // a beat of stillness as the line cracks taut, then the haul
    G.hitStop = 0.09;
    // (the bite mark goes: at once, or in the hand fading in a moment; see drawBiteMark)
    if (soft && G.biteFx) G.biteFx.fade = performance.now(); else G.biteFx = null;
    G.entry = bobPos();
    setPrompt('');
    ui.prompt.classList.remove('alert');
    Sound.play('snap', st.run);
    buzz('snap');
    if (!soft) shake(3);
    // sparks thrown off the ring as it bursts
    const b = bobPos();
    S.sparks.push(...snapSparks(b, snapRadius(S, b).r, persp(b.y), L.m, soft ? SNAP_SOFT.sparks : 18));
    Badges.note('perfect', { rarity: G.hooked.rarity, run: st.run });
    landFish(st.run);
  }
  // the ring around the bobber: from wide to the bobber's own size as the moment runs out
  function snapRadius(S, b) {
    const s = persp(b.y), r0 = Math.max(42, L.m * (S.lesson ? 0.15 : 0.12)) * (0.65 + 0.35 * s), rt = Math.max(9, bobR() * s * 1.5);
    const k = clamp((Math.min(performance.now(), S.endAt || Infinity) - S.at) / S.win, 0, 1);
    return { k, r: lerp(r0, rt, k), r0, rt };
  }

  function chooseMove(f, D) {
    const r = Math.random();
    if (r < D.hold) {
      f.mode = 'hold'; f.target = clamp(f.p + f.v * 0.08, 0.03, 0.97); f.k = D.stiff[1]; f.timer = rand(0.3, 0.75);
    } else if (r < D.hold + D.dart) {
      f.mode = 'dart'; f.target = f.p > 0.5 ? rand(0.03, 0.28) : rand(0.72, 0.97); f.k = D.stiff[1] * 1.4; f.timer = rand(0.4, 0.7);
    } else if (r < D.hold + D.dart + D.thrash) {
      f.mode = 'thrash'; f.anchor = f.p; f.target = f.p; f.tt = 0; f.k = D.stiff[1] * 1.6; f.timer = rand(0.5, 0.9);
    } else {
      f.mode = 'move';
      let d = rand(D.reach[0], D.reach[1]) * (Math.random() < 0.5 ? -1 : 1);
      if (f.p + d < 0.05 || f.p + d > 0.95) d = -d;
      f.target = clamp(f.p + d, 0.04, 0.96);
      f.k = rand(D.stiff[0], D.stiff[1]);
      f.timer = rand(D.interval[0], D.interval[1]);
    }
  }

  /* Flawless (and Untouchable): a fish landed without slipping out of the band. A flicker at the band's
     edge, under SLIP_FORGIVE seconds outside in all, is forgiven: set so the badge is as hard to earn as
     it was when Common fish had a wider band than they do now (REEL_BAND). */
  const SLIP_FORGIVE = 0.4;
  function stepReel(dt) {
    const R = G.reel, D = REEL[G.hooked.rarity];
    R.el += dt;
    // the player's green band: hold to accelerate right, release to drift left
    const b = R.band, half = b.w / 2;
    b.v += ((holding() ? BAND_PHYS.up : -BAND_PHYS.down) - b.v * BAND_PHYS.drag) * dt;
    b.x += b.v * dt;
    if (b.x < half) { b.x = half; b.v = b.v < -0.3 ? -b.v * BAND_PHYS.bounce : 0; }
    else if (b.x > 1 - half) { b.x = 1 - half; b.v = b.v > 0.3 ? -b.v * BAND_PHYS.bounce : 0; }
    // the fish: a damped spring chasing destinations it keeps changing
    const f = R.fish;
    f.timer -= dt;
    if (f.timer <= 0) chooseMove(f, D);
    if (f.mode === 'thrash') {
      f.tt -= dt;
      if (f.tt <= 0) { f.target = clamp(f.anchor + (f.target > f.anchor ? -1 : 1) * rand(D.shake[0], D.shake[1]), 0.03, 0.97); f.tt = rand(0.08, 0.14); }
    }
    const c = 2 * D.zeta * Math.sqrt(f.k);
    f.v += (f.k * (f.target - f.p) - c * f.v) * dt;
    f.p += f.v * dt;
    if (f.p < 0.02) { f.p = 0.02; f.v = Math.abs(f.v) * 0.4; }
    if (f.p > 0.98) { f.p = 0.98; f.v = -Math.abs(f.v) * 0.4; }
    f.shown = clamp(f.p + D.wiggle * (Math.sin(R.el * 7.3 + f.ph1) + Math.sin(R.el * 12.9 + f.ph2)) * 0.5, 0.01, 0.99);
    // meter
    R.inBand = Math.abs(f.shown - b.x) <= half;
    // the line tires in a stalled fight (REEL_STRAIN in data.js); a new high on the ring relaxes it
    if (R.progress > R.best + 0.01) { R.best = R.progress; R.stall = 0; } else R.stall += dt;
    R.strain = Math.max(0, Math.min(R.el - REEL_STRAIN.after, R.stall - REEL_STRAIN.stall)) / REEL_STRAIN.per;
    if (R.inBand) R.progress += D.fill * R.mods.fill * dt;
    else if (R.el > REEL_GRACE) { R.progress -= D.drain * R.mods.drain * (1 + R.strain) * dt; R.out += dt; R.slip = R.out > SLIP_FORGIVE; }
    if (R.el > REEL_GRACE) R.low = Math.min(R.low ?? 1, R.progress);
  }

  /* A kept fish's record: its size, worth and genes (see SHIMMER in js/data.js), and where it lives. */
  function netRec(f, x = {}) {
    const r = { uid: save.uid++, id: f.id, kg: f.kg, cm: f.cm, value: f.value, at: Date.now(), fav: false, seen: false, t: 0, g: f.g || wildGenes(f.id, 0.5), v: f.v || 0 };
    if (f.tell) r.tell = 1;
    if (f.known) r.known = 1;
    if (f.gen) { r.gen = f.gen; r.par = f.par; r.born = f.born || Date.now(); }
    return Object.assign(r, x);
  }
  // a shimmer form of a kind, found
  function formFound(id, v) {
    const c = save.caught[id] || (save.caught[id] = { n: 0, best: 0, len: 0, top: 0, sold: 0 });
    c.sh = c.sh || [];
    if (!c.sh.includes(v)) { c.sh.push(v); c.sh.sort(); }
  }

  function recordCatch(fish) {
    const r = save.records;
    if (!r.heaviest || fish.kg > r.heaviest.kg) r.heaviest = { id: fish.id, kg: fish.kg };
    if (!r.longest || fish.cm > r.longest.cm) r.longest = { id: fish.id, cm: fish.cm };
    if (!r.priciest || fish.value > r.priciest.value) r.priciest = { id: fish.id, value: fish.value };
    const tier = RARITIES[SPECIES[fish.id].rarity].tier;
    if (!r.rarest || tier > RARITIES[SPECIES[r.rarest.id].rarity].tier) r.rarest = { id: fish.id };
  }

  // snap: a perfect catch (how many in a row), snatched out at the bite with no fight
  function landFish(snap = 0) {
    G.breach = null;
    Sound.stopReel('land');
    const { id, rarity } = G.hooked;
    const R = RARITIES[rarity];
    const fish = G.hooked.fish || rollFish(id);
    if (G.forcedV) { fish.g.a = [G.forcedV, G.forcedV]; fish.v = G.forcedV; fish.tell = false; fish.value = fishValue(id, fish.kg, fish.cm, fish.v); G.forcedV = 0; }
    const xp = Math.round(R.xp * (0.85 + 0.5 * fish.size) * Events.mod('xp'));
    const prev = save.caught[id];
    const first = !prev;
    const newForm = !!fish.v && !(prev && prev.sh && prev.sh.includes(fish.v));
    const bonus = first ? R.xp : 0;
    save.caught[id] = {
      n: (prev ? prev.n : 0) + 1,
      best: Math.max(fish.kg, prev ? prev.best || 0 : 0),
      len: Math.max(fish.cm, prev ? prev.len || 0 : 0),
      top: Math.max(fish.value, prev ? prev.top || 0 : 0),
      sold: prev ? prev.sold || 0 : 0,
      sh: prev && prev.sh ? prev.sh : undefined,
    };
    // its shimmer form, found (the journal keeps every form you have caught or raised)
    if (fish.v) { formFound(id, fish.v); Badges.note('shinyWild', { id, v: fish.v }); }
    recordCatch(fish);
    // a great catch (a Legendary or Extreme, or any shimmering fish): your friends playing now hear of it
    try { Social.caught({ id, v: fish.v || 0, first: first || newForm }); } catch (e) { /* the catch goes on regardless */ }
    save.total += 1;
    Badges.note('land', { loc: save.loc, rarity, size: fish.size, bait: G.hooked.bait, slip: !!(G.reel && G.reel.slip), whisker: !!(G.reel && G.reel.low < REEL_ESCAPE + 0.035) });
    // the week's tasks and tournaments (js/events.js)
    Events.caught(fish, { loc: save.loc, bait: G.hooked.bait, snap });
    const before = lvl().level;
    save.xp += xp + bonus;
    const after = lvl().level;
    persist();
    const from = { ...G.entry };
    G.land = {
      ...fish, rarity, xp, bonus, first, from, shown: false, decided: null,
      heavier: !!prev && fish.kg > (prev.best || 0),
      longer: !!prev && fish.cm > (prev.len || 0),
      leveled: after > before ? after : 0, lvFrom: before,
      unlocks: watersBetween(before, after),
      ft: G.t, calm: UIFX.reduced(), // its own clock (it thrashes faster on the line); reduced motion: the leap
      rt0: G.rt || 0, // when it was caught, in real time (see fastForward)
      dir: from.x > W * 0.5 ? -1 : 1, // (the leap: toward the middle)
      snap,
      soft: !!(snap && G.snap && G.snap.soft), // (a perfect catch made gently: see SNAP_SOFT)
    };
    if (!snap || G.staged) hideReel('won');
    setPhase('landing');
    if (G.land.calm) {
      // with reduced motion, the classic leap (see LEAP): out of the water in a splash, its shadow gone with it
      if (FS) { FS.alpha = 0; FS.mode = 'sink'; FS.gone = true; FS = null; }
      splash(from, 1.6);
      Sound.play('burst', fish.size, 0);
    } else {
      // the heave (see "The catch" below): the rod hauls back and the line snaps taut
      Sound.play('heave', fish.size);
      G.flexV += L.m * (snap ? (G.land.soft ? 2.5 : 3.2) : 2.2);
      // (snatched at the bite: no boil under the water first, it is yanked straight out)
      if (snap) G.pt = HOIST.burst * 0.65;
    }
    buzz(G.land.calm ? 'splash' : 'heave');
  }

  function escapeFish() {
    // (a fish lost while the line was tiring: the line gave way)
    const snapped = !!(G.reel && G.reel.strain > 0), hurt = wearOnLoss(G.hooked.rarity, snapped);
    Sound.stopReel('lost');
    Badges.note('escape');
    if (FS) FS.bolt = FS.a + rand(-0.5, 0.5);
    Sound.play('escape');
    buzz('escape');
    const p = { ...G.entry };
    splash(p, 1);
    G.bob.fx = p.x / W;
    G.bob.fy = (p.y - L.horizon) / (H - L.horizon);
    hideReel('lost');
    setPhase('escaped');
    setPrompt(snapped ? 'The line gave way…' : 'It got away…');
    if (hurt) setTimeout(() => wearNews(hurt), 850);
  }

  /* ================= Wear =================
     A fish that gets away may scuff a piece of the gear in use, or break one already scuffed (the odds are
     Gear.WEAR's). Each piece in use takes its chance in turn, in no set order, and only one is hurt. A
     broken piece is gone; the best piece of its kind you have left goes on in its place. */
  const KINDS_SLOTS = [['rods', 'rod'], ['bobbers', 'bobber'], ['lines', 'line']];
  function wearOnLoss(rarity, snapped) {
    const W = Gear.WEAR, m = W.by[rarity] || 1;
    for (const [kind, slot] of KINDS_SLOTS.slice().sort(() => Math.random() - 0.5)) {
      const g = Gear.CATALOG[kind].find(x => x.id === save.equip[slot]);
      if (!Gear.wears(g)) continue;
      const k = m * (kind === 'lines' && snapped ? W.snap : 1);
      if (Gear.isScuffed(save, kind, g.id)) { if (Math.random() < Math.min(W.cap, W.brk * k)) return breakGear(kind, g); }
      else if (Math.random() < Math.min(W.cap, W.scuff * k)) {
        Gear.setScuffed(save, kind, g.id, true);
        save.stats.scuffed = (save.stats.scuffed || 0) + 1;
        persist();
        return { kind, g };
      }
    }
    return null;
  }
  // the best piece of a kind you have and can use (unscuffed before scuffed, on the same tier)
  function bestOf(kind) {
    const lv = lvl().level, own = save.owned[kind];
    const list = Gear.CATALOG[kind].filter(g => own.includes(g.id) && (!g.level || lv >= g.level))
      .sort((a, b) => b.tier - a.tier || Gear.isScuffed(save, kind, a.id) - Gear.isScuffed(save, kind, b.id));
    return list[0] || Gear.CATALOG[kind][0];
  }
  function breakGear(kind, g) {
    save.owned[kind] = save.owned[kind].filter(id => id !== g.id);
    Gear.setScuffed(save, kind, g.id, false);
    const next = bestOf(kind);
    if (!save.owned[kind].includes(next.id)) save.owned[kind].push(next.id);
    save.equip[Gear.SLOT[kind]] = next.id;
    save.stats.broken = (save.stats.broken || 0) + 1;
    persist();
    return { kind, g, broke: true, next };
  }
  function wearNews(w) {
    if (w.broke) {
      Sound.play('crack');
      toast(`Oh no! Your scuffed ${w.g.name} broke. ${w.next.name} goes on in its place.`, '#ff8a7a', 6000, { go: `shop:${w.kind}:${w.g.id}` });
    } else {
      Sound.play('scuff');
      toast(`Oh no! Your ${w.g.name} got scuffed losing that one. Repair it at the Market.`, '#ffb46b', 5200, { go: `shop:${w.kind}:${w.g.id}` });
    }
  }


  /* ================= A glimpse of the fish =================
     Now and then, in a fight with an Epic, Legendary or Extreme fish, the fish breaks the surface for a
     moment: a brief, deliberate glimpse of what is on the line, timed to the fight's turning points so
     it draws the player in rather than distracting them. It never changes the fight: the meter, the
     band and the golden marker go on exactly as they would.
     - Whether: once per fight at most, and not every fight (GLIMPSE.chance, rolled as the fight begins;
       never with reduced motion).
     - When: not in the first few seconds, and then at the first of these moments: closing in (the ring
       past 70%: one last bid for freedom), nearly lost (the ring draining toward the edge, the fish out of
       the band, after it had been well up or the fight has gone on a while: it leaps to throw the hook,
       straight away), or a long, even fight
       (past 16 seconds). Then it waits for the start of a surge on the meter, so the leap runs with the
       chase, the way the marker is already going.
     - What: the fish itself (its shimmer form too) noses out of the water where the line goes in, arcs
       up with a shake of its head and a beat of its tail, lit by the lake's light, with a soft glow of
       its rarity, and dives back in near where the line now enters. The line lifts out of the water to
       its mouth. Spray as it leaves, drops from its tail, a crown of spray and rings where it goes back;
       its shadow below is gone while it is in the air.
     - If the ring fills while it is in the air, the landing waits for the splash (under a second) and
       the hoist bursts out from there; if it gets away while in the air, it finishes its leap, free. */
  const GLIMPSE = { chance: [0, 0, 0.45, 0.65, 0.85], after: 5, close: 0.7, long: 16, surge: 0.35, wait: 1.4 };
  function planGlimpse() {
    const tier = RARITIES[G.hooked.rarity].tier;
    return { want: !UIFX.reduced() && (G.forceGlimpse || Math.random() < GLIMPSE.chance[tier]), armed: null, done: false };
  }
  function glimpseTick(R) {
    const P = R.glimpse;
    if (!P || !P.want || P.done || G.breach) return;
    if (!P.armed) {
      if (R.el < GLIMPSE.after && !G.forceGlimpse) return;
      const brink = (R.best > 0.42 || R.el > 8) && R.progress < REEL_ESCAPE + 0.1 && !R.inBand;
      const close = R.progress > GLIMPSE.close;
      const long = R.el > GLIMPSE.long && R.progress > 0.4;
      if (brink || close || long || G.forceGlimpse) P.armed = { at: R.el, why: brink ? 'brink' : close ? 'close' : 'long' };
      return;
    }
    // too late now (it is all but in), or the moment has come: the start of a surge
    if (R.progress > 0.95) { P.done = true; return; }
    // (slipping away, it goes almost at once: there may be no time to wait)
    if (Math.abs(R.fish.v) > GLIMPSE.surge || R.el - P.armed.at > (P.armed.why === 'brink' ? 0.35 : GLIMPSE.wait)) { P.done = true; G.forceGlimpse = false; startBreach(R); }
  }
  // the fish's length on screen where the line goes in, as the hoist would show it (see showLen)
  function breachLen(y) {
    const f = camF(), Ze = Math.min(25, f * HC.eye / Math.max(6, y - L.horizon));
    // (a little larger than life at that distance, so a glimpse can be read)
    return clamp(1.5 * showLen(G.hooked.fish || {}) * f / Ze, L.m * 0.11, L.m * 0.24);
  }
  function startBreach(R) {
    const tier = RARITIES[G.hooked.rarity].tier, e = G.entry, len = breachLen(e.y);
    const dir = Math.abs(R.fish.v) > 0.05 ? Math.sign(R.fish.v) : G.facing || 1;
    G.breach = {
      t: 0, dur: 0.9 + 0.05 * (tier - 2), x0: e.x, wy: e.y, dir, len, tier,
      // a short, tall leap: about its own length forward (kept on the screen), its height a little more
      run: len * 1.1 * (clamp(e.x + dir * len * 1.4, L.m * 0.08, W - L.m * 0.08) === e.x + dir * len * 1.4 ? 1 : -1),
      hgt: len * (1.05 + 0.15 * (tier - 2)) * (L.portrait ? 0.85 : 1), k: -1, out: false, top: false, back: false, shed: 0,
    };
  }
  // where it is in its leap (k: 0 leaving the water, 1 back in; it begins and ends a little below)
  function breachAt(B) {
    const k = lerp(-0.2, 1.2, clamp(B.t / B.dur, 0, 1)), kk = clamp(k, 0, 1);
    const go = B.dir * B.run, x = B.x0 + go * kk, y = B.wy - 4 * B.hgt * k * (1 - k);
    // nose up as it leaves, level at the top, nose down going back in; and a shake of its head up there
    const shake = Math.sin(B.t * 27) * 0.2 * Math.sin(kk * Math.PI);
    return { k, x, y, ang: Math.atan2(-4 * B.hgt * (1 - 2 * k), Math.abs(go)) + shake, face: go >= 0 ? 1 : -1 };
  }
  function stepBreach(dt) {
    const B = G.breach;
    if (!B) return;
    B.t += dt;
    const P = breachAt(B), ps = Math.sqrt(L.m / 700) * (0.9 + 0.12 * B.tier);
    if (!B.out && P.k >= 0) {
      B.out = true;
      // it tears out of the water: a cone of spray thrown up after it
      for (let i = 0; i < 14; i++) G.drops.push({ x: P.x + rand(-0.25, 0.25) * B.len, y: B.wy, vx: rand(-110, 110) * ps + B.dir * 40, vy: -rand(180, 380) * ps, t: 0, floor: B.wy + 2, r: rand(1.2, 2.8) * ps });
      ripple(P.x, B.wy, 2, 0.9 + 0.15 * B.tier);
      Sound.play('breach', 'out', B.tier);
      buzz('splash');
    }
    if (!B.top && P.k >= 0.5) { B.top = true; Sound.play('breach', 'top', B.tier); }
    if (P.k > 0.05 && P.k < 0.95 && (B.shed -= dt) <= 0) {
      // drops shed from its tail in the air
      B.shed = 0.03;
      const tx = P.x - P.face * Math.cos(P.ang) * B.len * 0.45, ty = P.y + Math.sin(P.ang) * B.len * 0.45;
      G.drops.push({ x: tx, y: ty, vx: rand(-40, 40), vy: rand(-60, 20), t: 0, floor: B.wy + 2, r: rand(1, 2) * ps });
    }
    if (!B.back && P.k >= 1) {
      B.back = true;
      splash({ x: P.x, y: B.wy }, 1.1 + 0.2 * B.tier);
      for (let i = 0; i < 10; i++) G.drops.push({ x: P.x + rand(-0.3, 0.3) * B.len, y: B.wy, vx: rand(-60, 60) * ps, vy: -rand(220, 420) * ps, t: 0, floor: B.wy + 2, r: rand(1.4, 3) * ps });
      ripple(P.x, B.wy, 3, 1.2 + 0.2 * B.tier);
      Sound.play('breach', 'in', B.tier);
    }
    if (B.t >= B.dur) G.breach = null;
  }
  // in the air (it has left the water and not yet gone back): for the line, the shadow and the landing
  const airborne = () => !!G.breach && G.breach.out && !G.breach.back;
  function breachMouth() {
    const B = G.breach, P = breachAt(B), r = B.len * 0.47;
    return { x: P.x + P.face * Math.cos(P.ang) * r, y: P.y - Math.sin(P.ang) * r };
  }
  function drawBreach() {
    const B = G.breach;
    if (!B || B.t >= B.dur) return;
    const P = breachAt(B), wy = B.wy, len = B.len, id = G.hooked ? G.hooked.id : null;
    if (!id) return;
    const v = (G.hooked.fish && G.hooked.fish.v) || 0, col = RARITIES[G.hooked.rarity].color;
    const air = P.y < wy + len * 0.6;
    if (!air && P.k > 0.5) return;
    // the body: a beat of its tail, and the whole of it curling a little with the flight
    const bend = { curl: 0.18 * Math.sin(B.t * 9) - 0.12 * (P.k - 0.5), amp: 0.32, wave: B.t * 24 };
    const B2 = FishGL.ok ? fishBitmap(id, G.t, len * 0.92 * 0.9 / (FishArt.BOX[id][1] - FishArt.BOX[id][0]), lightFor(lit, P.ang, P.face), bend, { gloss: 1.9, shine: 0.75, v }) : null;
    const place = () => { ctx.translate(P.x, P.y); ctx.scale(P.face, 1); ctx.rotate(P.ang); };
    const body = () => {
      if (B2) drawBitmap(ctx, B2);
      else FishArt.drawFitted(ctx, id, G.t, 0, 0, len, len * 0.6, {});
    };
    // a soft glow of its rarity about it in the air
    if (P.y < wy && B.tier >= 2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const a = 0.1 + 0.05 * B.tier, R = len * 0.85, g = ctx.createRadialGradient(P.x, P.y, 0, P.x, P.y, R);
      g.addColorStop(0, FishArt.hexA(col, a)); g.addColorStop(0.5, FishArt.hexA(col, a * 0.35)); g.addColorStop(1, FishArt.hexA(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P.x, P.y, R, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // below the surface: a dim shape, rising into view and diving away
    ctx.save();
    ctx.beginPath(); ctx.rect(P.x - len * 2, wy, len * 4, len * 2); ctx.clip();
    ctx.globalAlpha = 0.3 * clamp(1.3 - Math.max(0, P.y - wy) / (len * 0.8), 0, 1);
    ctx.translate(0, wy); ctx.scale(1, 0.72); ctx.translate(0, -wy);
    place(); body();
    ctx.restore();
    if (P.y - len < wy) {
      // its reflection, fading as it rises
      ctx.save();
      ctx.beginPath(); ctx.rect(P.x - len * 2, wy, len * 4, len * 3); ctx.clip();
      ctx.globalAlpha = 0.22 * Math.max(0, 1 - (wy - P.y) / (len * 2.2));
      ctx.translate(0, wy * 2); ctx.scale(1, -1);
      place(); body();
      ctx.restore();
      // in the air
      ctx.save();
      ctx.beginPath(); ctx.rect(P.x - len * 2, P.y - len * 2, len * 4, wy - (P.y - len * 2)); ctx.clip();
      place(); body();
      ctx.restore();
      // a bright line of water where it cuts the surface
      if (Math.abs(P.y - wy) < len * 0.5) {
        const w = len * 0.32 * (1 - Math.abs(P.y - wy) / (len * 0.5));
        ctx.fillStyle = 'rgba(235,248,255,0.75)';
        ctx.beginPath(); ctx.ellipse(P.x, wy, w, Math.max(1, w * 0.18), 0, 0, TAU); ctx.fill();
      }
    }
  }

  function startRetrieve() {
    if (G.phase === 'waiting') for (const S of SHOAL) if (LOOKING.has(S.mode) || S.taker) leave(S);
    G.retrieve = { from: bobPos() };
    setPhase('retrieving');
    setPrompt('');
  }

  function toIdle() {
    setPhase('idle');
    if (G.land) endTada(G.land);
    G.timeScale = 1;
    if (FS) { FS.mode = 'sink'; FS.gone = true; FS = null; }
    G.hooked = null; G.reel = null; G.land = null; G.cast = null; G.wait = null; G.breach = null;
    G.biteFx = null; G.staged = false; G.enterAt = null; G.snap = null;
    ui.prompt.classList.remove('alert');
    ui.reel.hidden = true;
    setPrompt(CAST_TEXT);
    ui.prompt.classList.add('breathe');
    if (G.baitRanOut) {
      toast(`That was your last ${BAITS[G.baitRanOut].name.replace(/s$/, '')}. More are at the market.`, BAITS[G.baitRanOut].color, 4400, { go: `shop:bait:${G.baitRanOut}` });
      G.baitRanOut = null;
    }
    updateHUD();
  }

  /* ================= The fish below =================
     Dark shapes under the surface. A few fish are always about: they rise into view, cruise and sink away
     again, and each is the size of a fish rolled with this water's usual odds (and your bait), so a big
     shadow is a big fish. When the bobber lands they notice. Dropped right on top of a fish, it scares that
     fish (and maybe a neighbour) away; dropped near fish, it draws them in to circle and look.
     Which fish will bite is still rolled with the usual odds the moment the bobber lands, so where you cast
     never changes what you catch. That fish is played by a looker of its size if one came, or by one rising
     from the deep to join them. A cast that draws lookers brings the bite a little sooner; one that scares
     fish off makes it a little later (the timings are tuned so a cast anywhere waits as long as it always
     did). Headings are on the water plane; seen from the shore its depth axis is squashed (FSQ). */
  const SHOAL = [];
  const sizeK = cm => clamp(Math.pow(cm / 45, 0.4), 0.6, 1.9); // a shadow's size: 1 for a fish of about 45 cm
  const wfrac = y => clamp((y - L.horizon) / (H - L.horizon), 0, 1);
  const depthScale = y => 0.55 + 0.6 * wfrac(y);
  const shadowLen = (S = FS) => L.m * 0.16 * depthScale(S.y) * S.k;
  // distance on the water plane, in fractions of the screen's short side as seen at that distance
  const plane = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) / FSQ) / (L.m * depthScale((ay + by) / 2));
  const MOUTH = () => L.m * 0.018; // the mouth sits a little under (so lower on screen than) where the line enters
  function shadowHead() { const len = shadowLen() * 0.45; return { x: FS.x + Math.cos(FS.a) * len, y: FS.y + Math.sin(FS.a) * len * FSQ }; }
  const SWIM = { x0: 0.04, x1: 0.98, y0: 0.08, y1: 0.74 }; // where fish swim: fractions of the width, and of the water from the horizon down
  const swimmable = (x, y) => x > W * SWIM.x0 && x < W * SWIM.x1 && wfrac(y) > SWIM.y0 && wfrac(y) < SWIM.y1;
  const randomSpot = () => ({ x: W * rand(SWIM.x0 + 0.04, SWIM.x1 - 0.04), y: L.horizon + (H - L.horizon) * rand(SWIM.y0 + 0.04, SWIM.y1 - 0.06) });
  const shoalSize = () => (L.portrait ? 3 : 4);
  const mouthAt = () => { const b = bobPos(); return { x: b.x, y: b.y + bobR() * 0.3 + MOUTH() }; };
  const CALM = new Set(['idle', 'casting', 'waiting', 'retrieving']);
  const LOOKING = new Set(['notice', 'approach', 'circle']);

  /* Some fish that might be down there: only its size is ever shown. */
  function phantomCm() {
    const loc = locById(save.loc), r = weightedPick(baitedWeights(loc, activeBait()));
    return rollFish(weightedPick(loc.fish[r])).cm;
  }
  /* The fish that will bite this cast, rolled exactly as a bite always has been. */
  function rollNext() {
    const loc = locById(save.loc), bait = activeBait();
    let id, rarity;
    if (G.forced) { id = G.forced; rarity = SPECIES[id].rarity; G.forced = null; }
    // (the week's visiting fish, now and then: js/events.js)
    else if ((id = Events.guest(loc.id, bait))) rarity = SPECIES[id].rarity;
    else { rarity = weightedPick(Events.weights(loc.id, baitedWeights(loc, bait))); id = weightedPick(loc.fish[rarity]); }
    return { id, rarity, bait, fish: rollFish(id) };
  }

  function addShadow(o = {}) {
    const S = Object.assign({
      x: 0, y: 0, a: rand(0, TAU), alpha: 0, depth: 1, phase: rand(0, TAU), swing: 0.3, beat: 1.2,
      k: 1, kT: 1, mode: 'roam', t: 0, life: rand(14, 32), gx: 0, gy: 0, spd: rand(0.028, 0.05),
      look: rand(0.19, 0.26), orbit: 0, rad: 0, dir: 1, ring: 0.075, circ: 0.36, nib: 0, cool: 0, bore: 6, bolt: 0,
      taker: false, gone: false,
    }, o);
    if (o.k === undefined) S.k = S.kT = sizeK(phantomCm());
    SHOAL.push(S);
    return S;
  }
  /* Meander: somewhere not far from where the fish is now. */
  function roamGoal(S) {
    for (let i = 0; i < 8; i++) {
      const a = rand(0, TAU), d = rand(0.1, 0.35) * L.m * depthScale(S.y);
      const x = S.x + Math.cos(a) * d, y = S.y + Math.sin(a) * d * FSQ;
      if (swimmable(x, y)) { S.gx = x; S.gy = y; return; }
    }
    const p = randomSpot(); S.gx = p.x; S.gy = p.y;
  }
  /* A fish rises into view somewhere in open water (away from a bobber that's fishing). */
  function spawnRoamer(fadeIn = true) {
    let p = randomSpot();
    if (G.phase === 'waiting') { const b = bobPos(); for (let i = 0; i < 6 && plane(p.x, p.y, b.x, b.y) < 0.3; i++) p = randomSpot(); }
    const S = addShadow({ x: p.x, y: p.y });
    roamGoal(S);
    if (!fadeIn) { S.alpha = S.look * rand(0.4, 1); S.depth = 0.85; S.life = rand(4, 30); }
    return S;
  }
  function resetShoal() {
    SHOAL.length = 0; FS = null; G.spawnT = rand(0.5, 1.5);
    for (let i = 0; i < shoalSize(); i++) spawnRoamer(false);
  }
  /* Turn toward a point on the water and swim on (speed in fractions of the short side a second, on the
     water plane); returns how far is left to go. */
  function swim(S, gx, gy, spd, dt, turn) {
    const ds = depthScale(S.y), dx = gx - S.x, dy = (gy - S.y) / FSQ;
    const da = ((Math.atan2(dy, dx) - S.a) % TAU + TAU * 1.5) % TAU - Math.PI;
    S.a += clamp(da, -turn * dt, turn * dt);
    const v = spd * L.m * ds;
    S.x += Math.cos(S.a) * v * dt; S.y += Math.sin(S.a) * v * dt * FSQ;
    S.beat = clamp(1 + spd * 22, 1, 9);
    return Math.hypot(dx, dy) / (L.m * ds);
  }
  /* The fish turns to look at the bobber, then swims over to it. */
  function notice(S, delay, dur) {
    Object.assign(S, { mode: 'notice', t: 0, wait: delay, dur, dir: Math.random() < 0.5 ? 1 : -1, ring: rand(0.1, 0.135), circ: rand(0.2, 0.3), bore: rand(3, 8) });
  }
  function approach(S) {
    const m = mouthAt();
    S.mode = 'approach'; S.t = 0;
    S.spd = clamp(plane(S.x, S.y, m.x, m.y) / S.dur, 0.06, 0.45);
  }
  function makeTaker(S, next) {
    const Wt = G.wait;
    S.taker = true; S.kT = sizeK(next.fish.cm); S.ring = 0.075; S.circ = 0.36; S.look = 0.3;
    if (Wt) Wt.taker = S;
  }
  /* Off it goes: away from a point, fast, and down out of sight. */
  function flee(S, p) {
    const a = Math.atan2((S.y - p.y) / FSQ, S.x - p.x) + rand(-0.5, 0.5), d = L.m * 0.5;
    Object.assign(S, { mode: 'flee', t: 0, gone: true, taker: false, gx: S.x + Math.cos(a) * d, gy: S.y + Math.sin(a) * d * FSQ });
  }
  /* It loses interest and wanders off. */
  function leave(S) {
    const b = bobPos(), a = Math.atan2((S.y - b.y) / FSQ, S.x - b.x) + rand(-0.6, 0.6), d = L.m * depthScale(S.y) * rand(0.25, 0.4);
    Object.assign(S, { mode: 'leave', t: 0, taker: false, spd: rand(0.06, 0.09), gx: clamp(S.x + Math.cos(a) * d, W * SWIM.x0, W * SWIM.x1), gy: clamp(S.y + Math.sin(a) * d * FSQ, L.horizon + (H - L.horizon) * SWIM.y0, L.horizon + (H - L.horizon) * SWIM.y1) });
  }
  const lookers = () => SHOAL.filter(S => LOOKING.has(S.mode) && !S.taker).length;

  /* The bobber lands: fish right under it bolt, fish near it come to look, and the fish that will bite is
     rolled and cast (a looker its size, or one still to come up from the deep). */
  function stirShoal(p) {
    const Wt = G.wait;
    let spooked = 0;
    const curious = [];
    for (const S of SHOAL) {
      if (S === FS || S.gone) continue;
      const d = plane(S.x, S.y, p.x, p.y);
      if (d < 0.045 + 0.035 * S.k) { flee(S, p); spooked++; }
      else if (d < 0.34 && Math.random() < 0.8) curious.push([S, d]);
    }
    if (spooked) for (let i = curious.length - 1; i >= 0; i--) if (curious[i][1] < 0.16 && Math.random() < 0.5) { flee(curious[i][0], p); curious.splice(i, 1); }
    for (const [S, d] of curious) notice(S, rand(0.2, 0.6), 0.7 + 1.6 * d);
    const next = Wt.next = rollNext(), kN = sizeK(next.fish.cm);
    let best = null, bd = 9;
    for (const [S, d] of curious) if (Math.abs(Math.log(S.k / kN)) < 0.28 && d < bd) { best = S; bd = d; }
    Wt.eager = curious.length > 0 && !spooked;
    Wt.spooked = spooked;
    Wt.min = Wt.eager ? rand(0.8, 1.4) : rand(1.0, 1.8);
    if (best) makeTaker(best, next);
    else Wt.comeAt = (Wt.eager ? rand(0.2, 0.5) : rand(0.35, 0.7)) + (spooked ? rand(1.9, 2.3) : 0);
  }
  /* No looker was the right fish: it comes up from the deep a little way off and swims to the bobber. */
  function newcomer() {
    const Wt = G.wait, b = mouthAt();
    let x = b.x, y = b.y;
    for (let i = 0; i < 10; i++) {
      const a = rand(0, TAU), d = rand(0.15, 0.22) * L.m * depthScale(b.y);
      x = b.x + Math.cos(a) * d; y = b.y + Math.sin(a) * d * FSQ;
      if (swimmable(x, y)) break;
    }
    const k = sizeK(Wt.next.fish.cm);
    const S = addShadow({ x, y, k, kT: k, depth: 1, a: Math.atan2((b.y - y) / FSQ, b.x - x) });
    S.dur = Wt.eager ? rand(0.7, 1.1) : rand(0.85, 1.25);
    makeTaker(S, Wt.next);
    approach(S);
  }

  /* Each frame: keep a few fish about, and move each one. */
  function updateShoal(dt) {
    if (!L) return;
    if (CALM.has(G.phase)) {
      const about = SHOAL.filter(S => S !== FS && !S.gone).length;
      G.spawnT -= dt;
      if (about < shoalSize() && G.spawnT <= 0) { spawnRoamer(); G.spawnT = rand(1.5, 5); }
    }
    for (const S of SHOAL) stepShadow(S, dt);
    for (let i = SHOAL.length - 1; i >= 0; i--) {
      const S = SHOAL[i];
      if (S.gone && S.alpha < 0.008 && S !== FS) SHOAL.splice(i, 1);
    }
  }
  function stepShadow(S, dt) {
    S.t += dt;
    if (S.nib > 0) S.nib = Math.max(0, S.nib - dt);
    if (S.cool > 0) S.cool -= dt;
    S.k += (S.kT - S.k) * (1 - Math.exp(-dt * 1.2));
    let alphaT = S.look, depthT = 0.85, swingT = 0.3, fade = 0.9, chase = null;
    switch (S.mode) {
      case 'roam': {
        S.life -= dt;
        if (swim(S, S.gx, S.gy, S.spd, dt, 1.1) < 0.05 || S.t > 14) { S.t = 0; roamGoal(S); }
        if (S.life <= 0) { S.mode = 'sink'; S.gone = true; }
        // a fish passing near a bobber that has sat a while may come and look
        if (G.phase === 'waiting' && S.cool <= 0 && lookers() < 3 && Math.random() < dt * 0.07) {
          const m = mouthAt(), d = plane(S.x, S.y, m.x, m.y);
          if (d < 0.45) { notice(S, rand(0.3, 0.8), 1.2 + 2 * d); S.cool = 5; }
        }
        break;
      }
      case 'notice': {
        const m = mouthAt();
        swim(S, m.x, m.y, 0.012, dt, 3);
        alphaT = S.look * 1.12;
        if (S.t >= S.wait) approach(S);
        break;
      }
      case 'approach': {
        const m = mouthAt(), d = swim(S, m.x, m.y, S.spd, dt, 3.4);
        alphaT = S.taker ? 0.3 : S.look * 1.15; depthT = 0.72; fade = S.taker ? 1.8 : 1.2;
        if (d < S.ring * 1.6 / depthScale(m.y) || S.t > 4) {
          S.mode = 'circle'; S.t = 0;
          S.orbit = Math.atan2((S.y - m.y) / FSQ, S.x - m.x);
          S.rad = Math.hypot(S.x - m.x, (S.y - m.y) / FSQ);
        }
        break;
      }
      case 'circle': {
        chase = circling(S, dt, S.nib > 0);
        alphaT = S.nib > 0 ? 0.42 : S.taker ? 0.3 : S.look * 1.15;
        depthT = S.nib > 0 ? 0.45 : 0.8; swingT = S.nib > 0 ? 0.6 : 0.3; S.beat = S.nib > 0 ? 3 : 1.2;
        if (!S.taker && S.t > S.bore) leave(S);
        break;
      }
      case 'leave':
        if (swim(S, S.gx, S.gy, S.spd, dt, 2.2) < 0.04 || S.t > 4) { S.mode = 'roam'; S.t = 0; S.cool = rand(6, 12); S.spd = rand(0.028, 0.05); roamGoal(S); }
        break;
      case 'flee':
        swim(S, S.gx, S.gy, 0.55, dt, 7);
        alphaT = 0; depthT = 1; swingT = 0.9; fade = 1.8;
        break;
      case 'sink':
        swim(S, S.gx, S.gy, S.spd, dt, 1.1);
        alphaT = 0; depthT = 1; fade = 0.6;
        break;
      case 'hooked': {
        const H2 = hookedTarget(S, dt);
        chase = H2; alphaT = H2.alpha; depthT = H2.depth; swingT = H2.swing; S.beat = H2.beat; fade = H2.fade;
        break;
      }
    }
    if (chase) {
      const k = 1 - Math.exp(-dt * chase.follow);
      S.x += (chase.tx - S.x) * k; S.y += (chase.ty - S.y) * k;
      const da = ((chase.ta - S.a) % TAU + TAU * 1.5) % TAU - Math.PI;
      S.a += da * (1 - Math.exp(-dt * (chase.turn || 4)));
    }
    S.alpha += (alphaT - S.alpha) * (1 - Math.exp(-dt * fade));
    S.depth += (depthT - S.depth) * (1 - Math.exp(-dt * 3));
    S.swing += (swingT - S.swing) * (1 - Math.exp(-dt * 4));
    S.phase = (S.phase + dt * S.beat * TAU * 0.5) % (TAU * 100);
  }
  /* Circling the bobber: lookers keep a wider ring; the fish that bites circles close, and noses in on a
     nibble or the bite. */
  function circling(S, dt, close) {
    const m = mouthAt(), len = shadowLen(S);
    const radT = close ? len * 0.5 : S.ring * L.m * (1 + 0.2 * Math.sin(G.t * 0.4 + S.phase * 0.01));
    S.rad += (radT - S.rad) * (1 - Math.exp(-dt * (close ? 7 : 0.8)));
    S.orbit += dt * (close ? 0.08 : S.circ) * S.dir;
    return { tx: m.x + Math.cos(S.orbit) * S.rad, ty: m.y + Math.sin(S.orbit) * S.rad * FSQ, ta: S.orbit + (close ? Math.PI : (Math.PI / 2) * S.dir), follow: 4 };
  }
  /* The fish on the line: it strikes, swims with the fight, and bolts if it escapes. */
  function hookedTarget(S, dt) {
    const p = G.phase, len = shadowLen(S);
    if (p === 'bite') return Object.assign(circling(S, dt, true), { alpha: 0.62, depth: 0.22, swing: 0.9, beat: 6, fade: 2 });
    if (p === 'reeling' && G.reel && G.breach && !G.breach.back) return { tx: S.x, ty: S.y, ta: S.a, follow: 4, alpha: 0, depth: 0.4, swing: 0.6, beat: 8, fade: 14 };
    if (p === 'reeling' && G.reel) {
      const v = G.reel.fish.v;
      const ta = (G.facing > 0 ? 0 : Math.PI) + Math.sin(G.t * 1.3) * 0.25 + clamp(v, -1, 1) * 0.15 * G.facing;
      return { tx: G.entry.x - Math.cos(S.a) * len * 0.45, ty: G.entry.y + MOUTH() - Math.sin(S.a) * len * 0.45 * FSQ, ta, follow: 12, turn: 5,
        alpha: 0.68, depth: 0.3, swing: 0.35 + 0.5 * Math.min(1, Math.abs(v)), beat: 3 + 9 * Math.min(1, Math.abs(v)), fade: 2 };
    }
    if (p === 'escaped' && G.pt < 1.2) {
      const sp = L.m * 0.55 * dt;
      return { tx: S.x + Math.cos(S.a) * sp, ty: S.y + Math.sin(S.a) * sp * FSQ, ta: S.bolt, follow: 60, alpha: 0, depth: 1, swing: 0.9, beat: 7, fade: 1.8 };
    }
    return { tx: S.x, ty: S.y, ta: S.a, follow: 4, alpha: 0, depth: 0.85, swing: 0.3, beat: 1.2, fade: p === 'landing' ? 9 : 2 };
  }
  function fishUniforms() {
    const vis = SHOAL.filter(S => S.alpha > 0.005).sort((a, b) => (b === FS) - (a === FS) || b.alpha - a.alpha).slice(0, WaterGL.MAX_FISH || 6);
    return { fish: vis.map(S => [S.x / W, S.y / H, shadowLen(S) / H, S.a]), fishB: vis.map(S => [S.alpha, S.phase, S.depth, S.swing]) };
  }

  /* ================= Update ================= */
  function update(dt) {
    Scenes.update(dt, L, G.t);
    for (const r of G.ripples) r.t += dt;
    G.ripples = G.ripples.filter(r => r.t < r.life);
    for (const d of G.drops) { d.vy += 700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.t += dt; }
    G.drops = G.drops.filter(d => !(d.vy > 0 && d.y > d.floor) && d.t < 2.5);

    if (!modalOpen() || G.phase === 'landing') updatePhase(dt);
    nudges(dt);
    bondNews(dt);
    syncNag();
    appNag();
    snapNag();
    // the meter's entrance is over a second after it began
    if (G.enterAt != null && G.t - G.enterAt > 1.05 && ui.reel.classList.contains('enter')) ui.reel.classList.remove('enter');
    animateRod(dt);
    physics(dt);
    updateShoal(dt);
    Flourish.update(dt, L, G.t);
  }

  /* ================= Bond news =================
     When fish in your tanks become friends, best friends or mates while you are not watching them
     (while you fish, or while the game was closed), a little + with a heart (mates) or with two fish
     (friends; best friends with a twinkle) floats up beside the Aquarium button at the next calm moment
     (no fish on the line, no menu open), one after another, with a soft chime from that side. New mates
     also leave the button glowing pink until you visit them (see updateHUD). */
  let bondT = 0, bondBusy = 0, friendFedN = 0;
  function bondNews(dt) {
    if ((bondT -= dt) > 0) return;
    bondT = 0.5;
    if (G.t < 1.8 || G.t < bondBusy || modalOpen() || wheel.open || Tank.isOpen || !NUDGE_CALM.includes(G.phase)) return;
    // a friend fed your fish (here, or while you were away): a little bowl with a heart
    if (friendFedN) { const k = friendFedN; friendFedN = 0; bondFloat('friendfed', k); bondBusy = G.t + 3; return; }
    // back to fishing after feeding some tanks but not all: a little bowl says the others could do with a meal
    const nf = Tank.feedReady();
    if (nf) { bondFloat('feed', nf); bondBusy = G.t + 2.5; return; }
    const n = Tank.takeNews();
    if (!n) return;
    const list = [['mates', n.mates], ['best', n.best], ['friends', n.friends]].filter(([, c]) => c > 0);
    // one after another, each in its own place along a short row, like bubbles rising side by side
    list.forEach(([kind, c], i) => setTimeout(() => bondFloat(kind, c, i), i * 900));
    bondBusy = G.t + list.length * 0.9 + 2;
  }
  const BOND_SAY = {
    mates: n => n > 1 ? `${n} pairs of your fish became mates` : 'Two of your fish became mates',
    best: n => n > 1 ? `${n} pairs of your fish became best friends` : 'Two of your fish became best friends',
    friends: n => n > 1 ? `${n} pairs of your fish became friends` : 'Two of your fish became friends',
    feed: n => (n > 1 ? `${n} of your tanks could still do with a meal` : 'One of your tanks could still do with a meal'),
    friendfed: n => (n > 1 ? `Friends fed your fish ${n} times` : 'A friend fed your fish'),
  };
  function bondFloat(kind, n, slot = 0) {
    const btn = ui.netBtn, r = btn.getBoundingClientRect();
    if (!r.width || modalOpen()) return;
    const el = document.createElement('div');
    el.className = `bond-pop ${kind}`;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', BOND_SAY[kind](n));
    el.innerHTML = kind === 'feed' ? Tank.icons.food : kind === 'friendfed' ? `${Tank.icons.food}<i class="bp-heart">${Tank.icons.heart}</i>` : `<b>+${n > 1 ? n : ''}</b>${kind === 'mates' ? Tank.icons.heart : Tank.icons.friends}`;
    document.body.appendChild(el);
    el.style.left = `${Math.round(Math.min(window.innerWidth - el.offsetWidth - 8, r.right + 8 + slot * (el.offsetWidth + 10)))}px`;
    el.style.top = `${Math.round(r.top + r.height / 2 - el.offsetHeight / 2)}px`;
    setTimeout(() => el.remove(), 2800);
    ui.bondLive.textContent = BOND_SAY[kind](n) + '.';
    Sound.play(kind === 'feed' || kind === 'friendfed' ? 'feedReady' : 'bond', kind);
    if (kind === 'mates' || kind === 'friendfed') bump(btn);
  }

  /* ================= The wheel =================
     The game's menus (the market, the journal, the scrapbook, your account, the settings and the sound)
     live in one button at the top right, a ship's helm. Pressed, the helm turns, a disc of dark glass
     opens out of it, and the menus ride out one after another along its rim, from beside the helm
     round to below it, each settling into place with a little give and its name alongside (the styles
     are with .wheel in the page). Choosing one gives it a little flash as the wheel gathers back in and
     its menu grows out of it; closing that menu gathers it back into the helm. The sound switches in
     place and the wheel stays open. A tap anywhere else, Escape, or a fish taking the bait closes it.
     A notification waiting behind one of its menus (new badges) glows on the helm, and nudges it. */
  const wheel = { el: $('#wheel'), btn: $('#btn-wheel'), open: false, t: 0 };
  const wheelItems = () => [...wheel.el.querySelectorAll('.wheel-item')].filter(b => !b.hidden);
  // a button inside the closed wheel shows on the helm instead
  const shownBtn = el => (el && el.closest('#wheel') && !wheel.open ? wheel.btn : el);
  function layoutWheel() {
    const items = wheelItems(), n = items.length, small = window.innerWidth <= 420, size = small ? 42 : 46;
    const step = n > 1 ? 90 / (n - 1) : 0;
    const b = wheel.btn.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    // far enough out that neighbours clear each other, near enough that the names stay on screen
    const need = step ? (size + 9) / (2 * Math.sin((step * Math.PI) / 360)) : 120;
    const R = Math.round(Math.max(small ? 148 : 156, Math.min(need, 196, cx - 16 - size / 2 - 86)));
    const d = size / 2 + 7;
    let far = R + size / 2;
    items.forEach((it, i) => {
      const a = 90 - i * step, s = Math.sin((a * Math.PI) / 180), c = Math.cos((a * Math.PI) / 180);
      const st = it.style;
      st.setProperty('--ang', `${a}deg`); st.setProperty('--i', i);
      st.setProperty('--lx', `${(-s * d).toFixed(1)}px`); st.setProperty('--ly', `${(c * d).toFixed(1)}px`);
      st.setProperty('--tx', `${(-50 - 50 * s).toFixed(1)}%`); st.setProperty('--ty', `${(-50 * (1 - c)).toFixed(1)}%`);
      st.setProperty('--ox', s.toFixed(3)); st.setProperty('--oy', (-c).toFixed(3));
      // where it can be pointed at, steady while it grows and swings out (index.html, .wi-hit): over the
      // item and over its name, each scaling about the hub (from its own top left: the hub sits at the
      // item's centre less its offset, sR left and cR up, from its spoke)
      const hit = (k) => { let h = it.querySelector(`:scope > .wi-hit.${k}`); if (!h) { h = document.createElement('i'); h.className = `wi-hit ${k}`; h.setAttribute('aria-hidden', 'true'); it.prepend(h); } return h; };
      const hubX = size / 2 + s * R, hubY = size / 2 - c * R;
      hit('b').style.transformOrigin = `${(hubX + 2).toFixed(1)}px ${(hubY + 2).toFixed(1)}px`;
      // the far corner of its name, for the size of the disc
      const lab = it.querySelector('.wi-label');
      if (lab) {
        const w = lab.offsetWidth, h = lab.offsetHeight, ax = -s * (R + d), ay = c * (R + d);
        const x0 = ax + (-0.5 - 0.5 * s) * w, y0 = ay - 0.5 * (1 - c) * h;
        far = Math.max(far, Math.hypot(x0, y0 + h), Math.hypot(x0, y0), Math.hypot(x0 + w, y0 + h));
        // its name's box, from the item's top left, 2px wider all round
        const L = hit('l').style, lx = size / 2 + (x0 + s * R) - 2, ly = size / 2 + (y0 - c * R) - 2;
        L.left = `${lx.toFixed(1)}px`; L.top = `${ly.toFixed(1)}px`; L.width = `${w + 4}px`; L.height = `${h + 4}px`;
        L.transformOrigin = `${(hubX - lx).toFixed(1)}px ${(hubY - ly).toFixed(1)}px`;
      }
    });
    const ws = wheel.el.style;
    ws.setProperty('--r', `${R}px`);
    ws.setProperty('--plate', `${Math.round(far + 18)}px`);
    ws.setProperty('--cx', `${Math.round(cx)}px`); ws.setProperty('--cy', `${Math.round(cy)}px`);
  }
  function openWheel(byKey) {
    if (wheel.open || !canUseMenus() || modalOpen()) return;
    wheel.open = true;
    clearTimeout(wheel.t);
    wheel.el.classList.remove('closing', 'open');
    wheel.el.querySelectorAll('.chosen').forEach(b => b.classList.remove('chosen'));
    wheel.el.hidden = false;
    layoutWheel();
    void wheel.el.offsetWidth;
    wheel.el.classList.add('open');
    wheel.btn.setAttribute('aria-expanded', 'true');
    wheel.btn.setAttribute('aria-label', 'Close menu');
    Sound.play('wheel', true);
    hideNag();
    if (byKey) { const first = wheelItems()[0]; if (first) setTimeout(() => first.focus({ preventScroll: true }), 40); }
  }
  function closeWheel(chosen, quiet) {
    if (!wheel.open) return;
    wheel.open = false;
    const hadFocus = wheel.el.contains(document.activeElement);
    wheel.btn.setAttribute('aria-expanded', 'false');
    wheel.btn.setAttribute('aria-label', 'Menu');
    if (chosen) chosen.classList.add('chosen');
    wheel.el.classList.remove('open');
    wheel.el.classList.add('closing');
    if (!chosen && !quiet) Sound.play('wheel', false);
    clearTimeout(wheel.t);
    wheel.t = setTimeout(() => {
      wheel.el.hidden = true;
      wheel.el.classList.remove('closing');
      wheel.el.querySelectorAll('.chosen').forEach(b => b.classList.remove('chosen'));
    }, UIFX.reduced() ? 0 : 380);
    if (hadFocus && !chosen) wheel.btn.focus({ preventScroll: true });
  }
  wheel.btn.addEventListener('click', e => { if (wheel.open) closeWheel(); else { unlockAudio(); openWheel(e.detail === 0); } });
  // (before the item's own action, so the menu it opens finds the wheel already gathering in)
  wheel.el.addEventListener('click', e => {
    if (e.target.closest('.wheel-scrim')) { closeWheel(); return; }
    const it = e.target.closest('.wheel-item');
    if (it && it !== ui.sound) closeWheel(it, true);
  }, true);
  wheel.el.addEventListener('focusout', e => {
    if (wheel.open && e.relatedTarget && !wheel.el.contains(e.relatedTarget) && e.relatedTarget !== wheel.btn) closeWheel(null, true);
  });
  // arrow keys go round the rim
  function wheelKey(e) {
    const items = wheelItems(), i = items.indexOf(document.activeElement);
    const fwd = e.key === 'ArrowDown' || e.key === 'ArrowRight', back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
    if (!fwd && !back) return false;
    e.preventDefault();
    const next = items[i < 0 ? 0 : (i + (fwd ? 1 : items.length - 1)) % items.length];
    if (next) next.focus({ preventScroll: true });
    return true;
  }
  window.addEventListener('resize', () => { if (wheel.open) layoutWheel(); });
  // the helm glows with whatever waits inside it
  function wheelGlow() {
    const lit = [...wheel.el.querySelectorAll('.wheel-item.notify')][0];
    glow(wheel.btn, lit ? lit.dataset.glow || 'badge' : null);
  }
  new MutationObserver(wheelGlow).observe(wheel.el, { subtree: true, attributes: true, attributeFilter: ['class', 'data-glow'] });

  /* ================= Nudges =================
     A notification left waiting (new badges in the scrapbook, new mates, a full sand or pearls in the
     aquarium, new waters on the map) glows softly behind its button, breathing slowly. Now and then it
     also nudges: the button hops and wiggles, its glow flares and a ring of its colour spreads out, with
     a soft sound from that corner, so the eye goes there. Only at calm moments (no fish on the line, no
     menu open): the first nudge comes about half a minute after the notification appears (a minute for
     a few pearls), never two within 75 seconds, and each notification then waits twice as long before
     its next (up to five minutes). Time counts only while playing; a notification that is answered and
     comes back starts again. */
  function glow(btn, kind) {
    if (!btn) return;
    btn.classList.toggle('notify', !!kind);
    if (kind) btn.dataset.glow = kind; else delete btn.dataset.glow;
  }
  const NUDGES = {
    place: { btn: '#btn-place', on: () => $('#btn-place').classList.contains('pulse'), sig: () => 'new', first: () => 20 },
    book: { btn: '#btn-book', on: () => !$('#book-dot').hidden, sig: () => 'new', first: () => 25 },
    // (notes in your visitors' book, or a new avatar earned with a badge)
    lodge: { btn: '#btn-board', on: () => Social.unseen() > 0 || Avatars.waiting() > 0, sig: () => `${Social.unseen()}:${Avatars.waiting()}`, first: () => 20 },
    tank: {
      btn: '#btn-net', on: () => !ui.tankDot.hidden,
      sig: () => ui.tankDot.classList.contains('lily') ? 'lily' : ui.tankDot.classList.contains('heart') ? 'mates' : ui.tankDot.classList.contains('full') ? 'full' : 'pearls',
      // a Moonlily closed, new mates and a full sand matter sooner than a few pearls lying about
      first: sig => sig === 'lily' ? 15 : sig === 'pearls' ? 60 : 25,
    },
  };
  const NUDGE_GAP = 75, NUDGE_MAX = 300, NUDGE_CALM = ['idle', 'waiting', 'retrieving', 'escaped'];
  let playT = 0, nudgeAt = -1e9, nudgeTick = 0;
  function nudges(dt) {
    if (modalOpen() || document.hidden || wheel.open) return;
    playT += dt;
    if ((nudgeTick -= dt) > 0) return;
    nudgeTick = 0.5;
    let due = null;
    for (const [kind, N] of Object.entries(NUDGES)) {
      const st = N.st || (N.st = { sig: null, since: 0, wait: 0 });
      const sig = N.on() ? N.sig() : null;
      // a new notification (or one that has grown more pressing: pearls to a full sand or mates) starts
      // its count; one that only changes its count keeps its place
      if (sig !== st.sig) { const fresh = !st.sig || N.first(sig) < N.first(st.sig); st.sig = sig; if (fresh || !sig) { st.since = playT; st.wait = sig ? N.first(sig) : 0; } }
      if (sig && playT - st.since >= st.wait && (!due || st.wait < due.st.wait)) due = { kind, N, st };
    }
    if (!due || !NUDGE_CALM.includes(G.phase) || playT - nudgeAt < NUDGE_GAP) return;
    nudgeAt = playT;
    due.st.since = playT;
    due.st.wait = Math.min(NUDGE_MAX, due.st.wait * 2);
    const b = shownBtn($(due.N.btn));
    b.classList.remove('nudge');
    void b.offsetWidth;
    b.classList.add('nudge');
    clearTimeout(b._nudgeT);
    b._nudgeT = setTimeout(() => b.classList.remove('nudge'), 1400);
    Sound.play('nudge', due.kind);
  }

  function updatePhase(dt) {
    switch (G.phase) {
      case 'casting': {
        const C = G.cast;
        if (!C.launched && G.pt >= 0.3) { C.launched = true; C.from = rodTip(); }
        if (C.launched && !C.hit) {
          C.lt += dt;
          C.k = clamp(C.lt / C.dur, 0, 1);
          if (C.k >= 1) { if (C.obj) impact(); else landBobber(); }
        } else if (C.hit) {
          const B = C.hit;
          B.t += dt;
          if (B.t >= B.hold && !B.from) B.from = hitPos();
          if (B.t >= B.hold + B.dur) { C.to = B.to; landBobber(); }
        }
        G.spin += dt * 20;
        break;
      }
      case 'waiting': {
        const Wt = G.wait, loc = locById(save.loc), bait = activeBait();
        if (G.bob.nib > 0) G.bob.nib = Math.max(0, G.bob.nib - dt);
        G.rippleT -= dt;
        if (G.rippleT <= 0) { const p = bobPos(); ripple(p.x, p.y, 1, 0.55); G.rippleT = rand(1.4, 2.4); }
        // the fish that will bite comes up from the deep if none of the lookers was it
        if ((!Wt.taker || Wt.taker.gone || !SHOAL.includes(Wt.taker)) && G.pt >= Wt.comeAt && Wt.next) { Wt.taker = null; newcomer(); }
        Wt.tick += dt;
        while (Wt.tick >= 0.1 && G.phase === 'waiting') {
          Wt.tick -= 0.1;
          // rolling chance of a bite that grows the longer the line sits, once that fish is circling; bait
          // brings bites sooner, and so does a cast that drew fish over to look
          if (G.pt > Wt.min && Wt.taker && Wt.taker.mode === 'circle') {
            const chance = (0.008 + 0.006 * (G.pt - Wt.min)) * loc.bite * (bait ? BAITS[bait].bite : 1) * (Wt.eager ? 1.15 : 1);
            if (Math.random() < chance) { bite(); break; }
          }
          Wt.nibCool -= 0.1;
          if (G.pt > 0.8 && Wt.nibCool <= 0 && Math.random() < 0.035 && nibble()) Wt.nibCool = rand(1.2, 2.6);
        }
        break;
      }
      case 'bite': {
        // (with Heirloom gear, the meter waits while the moment for a perfect catch is open; see SNAP)
        const S = G.snap;
        if (S && S.state === 'open' && performance.now() - S.at > S.win + SNAP.touch + SNAP.slow) closeSnap(S, false);
        const open = !!S && S.state === 'open';
        if (G.pt >= 0.3 && !open) stageReel();
        if (G.staged) setRingFill(REEL_START * enterFill());
        if (G.pt >= 0.7 && !open) startReel();
        break;
      }
      case 'reeling': {
        const R = G.reel;
        G.acc += dt;
        while (G.acc >= STEP) { stepReel(STEP); G.acc -= STEP; }
        const tgt = entryTarget();
        const k = 1 - Math.exp(-dt * (G.breach && G.breach.back ? 4 : 9));
        if (G.breach && !G.breach.back) { const P = breachAt(G.breach); G.entry.x = P.x; G.entry.y = G.breach.wy; }
        else { G.entry.x += (tgt.x - G.entry.x) * k; G.entry.y += (tgt.y - G.entry.y) * k; }
        if (Math.abs(R.fish.v) > 0.12) G.facing = R.fish.v > 0 ? 1 : -1;
        R.splashT -= dt;
        if (R.splashT <= 0 && Math.abs(R.fish.v) > 0.45) {
          for (let i = 0; i < 5; i++) G.drops.push({ x: G.entry.x, y: G.entry.y, vx: rand(-70, 70), vy: -rand(70, 170), t: 0, floor: G.entry.y + 2, r: rand(1, 2) });
          ripple(G.entry.x, G.entry.y, 1, 0.7);
          R.splashT = rand(0.25, 0.5);
        }
        if (holding()) G.spin += dt * 16;
        glimpseTick(R);
        stepBreach(dt);
        lineStrain(R, dt);
        Sound.updateReel(dt, {
          tire: R.strainShown,
          inBand: R.inBand, progress: R.progress, holding: holding(),
          danger: clamp(1 - (R.progress - REEL_ESCAPE) / 0.18, 0, 1),
          speed: clamp(Math.abs(R.fish.v), 0, 1), fishPos: R.fish.shown,
        });
        updateReelUI(dt);
        // (a fish in the air when the ring fills is landed as it splashes back: the hoist bursts out there)
        if (R.progress >= 1 && !airborne()) landFish();
        else if (R.progress < REEL_ESCAPE && R.el > REEL_GRACE) escapeFish();
        break;
      }
      case 'landing': stepHoist(dt); break;
      case 'escaped':
        stepBreach(dt);
        if (G.pt >= 1.3) startRetrieve();
        break;
      case 'retrieving':
        G.spin += dt * 22;
        if (G.pt >= 0.45) toIdle();
        break;
    }
  }

  /* Where the bobber is while it rests on, or tumbles off, whatever it struck. */
  function hitPos() {
    const B = G.cast.hit;
    if (!B.from) {
      const o = Scenes.obstacles(L, G.t).find(q => q.f === B.f) || B.o;
      return { x: B.at.x + (o.x - B.ox), y: B.at.y + (o.top - B.otop) };
    }
    const k = clamp((B.t - B.hold) / B.dur, 0, 1);
    return { x: lerp(B.from.x, B.to.x, easeOut(k)), y: lerp(B.from.y, B.to.y, k * k) - Math.sin(k * Math.PI) * B.arc };
  }

  function castSwing(t) {
    if (t < 0.22) return -0.34 * easeOut(t / 0.22);
    if (t < 0.36) return lerp(-0.34, 0.12, easeIn((t - 0.22) / 0.14));
    if (t < 0.8) return lerp(0.12, 0, easeOut((t - 0.36) / 0.44));
    return 0;
  }

  function animateRod(dt) {
    let bend = 0.07 + Math.sin(G.t * 0.9) * 0.01, swing = Math.sin(G.t * 0.7) * 0.012, pull = 0, rate = 7;
    switch (G.phase) {
      case 'casting': swing = castSwing(G.pt); bend = 0.12; rate = 30; break;
      case 'waiting': bend = 0.1 + (G.bob.nib > 0 ? 0.05 : 0); break;
      case 'bite': bend = 0.42 + Math.sin(G.pt * 40) * 0.05; rate = 20; break;
      case 'reeling': {
        const R = G.reel;
        bend = 0.3 + (R.inBand ? 0.04 : 0.16) + Math.abs(R.fish.v) * 0.12 + Math.sin(G.t * 31) * 0.01;
        pull = clamp((G.entry.x - L.rodTip.x) / (W * 0.6), -1, 1);
        swing = -0.02; rate = 12;
        break;
      }
      case 'landing': {
        // hauling back on the fish, holding its weight up, then springing back once it leaves the line
        const Ld = G.land, t = G.pt, wt = 0.85 + 0.3 * (Ld.size ?? 0.4) + 0.05 * RARITIES[Ld.rarity].tier, back = L.portrait ? -0.03 : -0.2; // (on a phone the rod barely swings back, keeping the fish toward the middle)
        if (Ld.loose) rate = 9;
        else if (Ld.calm) { bend = 0.25 * Math.max(0, 1 - t * 2); swing = -0.08 * Math.max(0, 1 - t * 1.5); rate = 8; }
        else if (t < HOIST.burst || !Ld.sim) { bend = 0.62 * wt + Math.sin(G.t * 41) * 0.03; swing = back * 0.8; rate = 16; }
        else {
          // the rod bends as hard as the line pulls: most while it is reeled up and at the bottom of each swing
          // hauled back while it is swung in, then eased forward so it hangs out in front, clear of the rod
          const S = Ld.sim, reeling = S.tau < HC.reel;
          bend = clamp((0.14 + 0.24 * S.load) * wt, 0.2, 0.85); swing = back * (reeling ? 1.1 : 0.25); rate = reeling ? 14 : 5;
        }
        break;
      }
    }
    const k = 1 - Math.exp(-dt * rate);
    G.rodBend += (bend - G.rodBend) * k;
    G.swing += (swing - G.swing) * k;
    G.pull += (pull - G.pull) * k;
  }

  /* ================= Render ================= */
  function render() {
    lit = Scenes.lighting();
    const gpu = sceneMode();
    if (gpu) {
      frameNo++;
      const dyn = !Scenes.lite || frameNo % 2 === 0 ? Scenes.renderDyn(L, G.t, dynScale) : null;
      WaterGL.render({ t: G.t, calm: UIFX.reduced(), dyn, ripples: rippleUniforms(), bob: bobUniform(), ...fishUniforms() });
      ctx.clearRect(0, 0, W, H);
      Scenes.drawSurface(ctx, L, G.t);
    } else {
      Scenes.drawBack(ctx, L, G.t);
      for (const S of SHOAL) drawShadow(S);
      drawRipples();
    }
    Flourish.draw(ctx, 'water', L, G.t);
    if (gpu) drawFog();
    drawAim();
    const landing = G.phase === 'landing';
    if (landing && !G.land.calm) { G.land.pose = hoistPose(); G.land.bmp = hoistBitmap(); }
    drawLine(gpu);
    if (G.breach && (G.phase === 'reeling' || G.phase === 'escaped')) drawBreach();
    drawDrops();
    if (landing) { drawHoistWater(); if (G.land.calm) drawLeap(); }
    Scenes.drawFront(ctx, L, G.t);
    // out of the water the fish is near, in front of the shore; the rod in the hands is nearer still
    if (landing) { drawTada(false); drawHoistAir(); drawTada(true); }
    Gear.paintRod(ctx, save.equip.rod, L.rodBase, rodTip(), G.rodBend, G.t, L.m, G.spin, { light: lit, line: save.equip.line, worn: worn('rods'), lineWorn: worn('lines'), spread: true });
    Scenes.drawAir(ctx, L, G.t);
    Flourish.draw(ctx, 'front', L, G.t);
    if (G.biteFx) drawBiteMark();
    if (G.snap) drawSnap();
    if (G.armFx) drawArm();
  }

  /* Sea fog lying on the water (rich graphics only, and only at the waters that have it): drawn over the
     water and what floats on it, the mermaid's tail far out among them, and under the line, the dock and
     the rod. How fine it is follows the settings: at Full sharpness with the scenery not lightened, half
     the screen's resolution and 28 steps through it; otherwise a third and 16; and once the game has had
     to lower its quality a few times, a quarter and 10. */
  const FOG = {
    // moonlit mist over the cove: lavender in the horizon's rose light, silver toward the moon
    sirensong: { dens: 0.26, hs: 0.42, haze: 0.0016, near: 1.4, amb: [0.6, 0.47, 0.6], moonCol: [0.4, 0.39, 0.37], beam: [1, 0.92, 0.76] },
    // steam off the warm caldera lake: thin, low and gold where the dawn comes through it
    emberfern: { dens: 0.12, hs: 0.3, haze: 0.0011, near: 1.1, amb: [0.66, 0.52, 0.46], moonCol: [0.62, 0.44, 0.3] },
  };
  let fogGL = null;
  function drawFog() {
    const F = FOG[save.loc];
    if (!F || typeof FogGL === 'undefined') return;
    fogGL = fogGL || FogGL.create();
    const full = settings.sharp !== 'low' && !Scenes.lite, low = perf.lowered >= 4;
    const P = Scenes.palette(save.loc), hor = L.horizon / H;
    // the lighthouse's lamp (as Scenes places it) and its turning
    const s = Math.max(26, Math.min(H * 0.085, W * 0.1)), lx = (L.portrait ? 0.9 : 0.885), ly = (L.horizon - H * 0.115 - s) / H;
    const turn = G.t * 0.75;
    const c = fogGL.render({
      // (and never more than about 300,000 pixels of it, on the largest screens)
      w: W, h: H, scale: Math.min(low ? 0.25 : full ? 0.5 : 1 / 3, Math.sqrt(3e5 / Math.max(1, W * H))), steps: low ? 10 : full ? 28 : 16, t: G.t,
      hor, K: 1.2, dens: F.dens, hs: F.hs, haze: F.haze, near: F.near,
      moon: [P.light.x, hor * (1 - P.light.y)], moonCol: F.moonCol, amb: F.amb,
      beam: F.beam && { at: [lx, ly], dist: 55, turn, col: F.beam, k: 0.8 },
    });
    if (c) ctx.drawImage(c, 0, 0, W, H);
  }

  /* Ripples and the bobber, in the GPU water's units. */
  function rippleUniforms() {
    const out = [];
    for (let i = G.ripples.length - 1; i >= 0 && out.length < 10; i--) {
      const r = G.ripples[i];
      if (r.t < 0) continue;
      out.push([r.x / W, r.y / H, Math.min(1, r.t / r.life), r.max / H]);
    }
    return out;
  }
  function bobUniform() {
    if (G.phase === 'waiting' || G.phase === 'escaped') { const p = bobPos(), r = bobR() * (G.bob.s || 1); return [p.x / W, (p.y + r * 0.3) / H, 1, (r * 1.5) / H]; }
    if (G.phase === 'reeling') return [G.entry.x / W, G.entry.y / H, 1, (bobR() * 1.2) / H];
    return [0, 0, 0, 0];
  }

  function drawRipples() {
    ctx.lineWidth = 1.3;
    for (const r of G.ripples) {
      if (r.t < 0) continue;
      const k = r.t / r.life;
      const rad = r.max * easeOut(k);
      ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - k)})`;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.3, 0, 0, TAU); ctx.stroke();
    }
  }

  function drawDrops() {
    ctx.fillStyle = 'rgba(235,248,255,0.85)';
    for (const d of G.drops) { if (d.col) ctx.fillStyle = d.col; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); if (d.col) ctx.fillStyle = 'rgba(235,248,255,0.85)'; }
  }

  /* A fish below, in the 2D fallback (the GPU water draws them itself, under the surface). */
  function drawShadow(F) {
    if (F.alpha < 0.01) return;
    paintShadow(ctx, F.x, F.y, F.a, shadowLen(F), F.alpha, F.phase, F.swing);
  }
  // (the 2D painter's fish shadow, on any canvas: at x, y heading a on the water, len long)
  function paintShadow(c, x, y, a, len, alpha, phase, swing) {
    c.save();
    c.translate(x, y); c.scale(1, FSQ); c.rotate(a);
    const wag = Math.sin(phase) * swing * len * 0.08;
    for (const [k, am] of [[1.2, 0.3], [1, 0.6]]) {
      c.fillStyle = `rgba(3,12,22,${alpha * am * 0.75})`;
      c.beginPath(); c.ellipse(len * 0.04, 0, len * 0.37 * k, len * 0.13 * k, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-len * 0.28, 0); c.lineTo(-len * 0.52, -len * 0.14 * k + wag); c.lineTo(-len * 0.46, wag * 0.5); c.lineTo(-len * 0.52, len * 0.14 * k + wag); c.closePath(); c.fill();
    }
    c.restore();
  }

  /* Where a cast will land: with a mouse, a faint ring on the water under the pointer while you choose;
     once cast, a ring the bobber falls into. */
  function drawAim() {
    let p = null, k = 0, a = 0;
    if (G.phase === 'idle' && G.hover && !modalOpen()) { p = aimPoint(G.hover.x, G.hover.y); a = 0.62; }
    else if (G.phase === 'casting' && G.cast && G.cast.mark && !G.cast.hit) { p = G.cast.mark; k = G.cast.launched ? G.cast.k : 0; a = 0.7 * (1 - k * k); }
    if (!p || a < 0.02) return;
    const r = bobR() * persp(p.y) * (2.5 - 1.1 * k), ry = r * 0.32;
    ctx.save();
    ctx.lineWidth = 1.8;
    ctx.setLineDash([r * 0.5, r * 0.32]);
    ctx.lineDashOffset = -G.t * r * 0.5;
    ctx.strokeStyle = `rgba(4,18,28,${a * 0.4})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, r, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, ry, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.8})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.6, 1.1, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  const bobTop = () => ((Gear.BOB[save.equip.bobber] || {}).top || 2) * bobR();
  const drawBobber = (x, y, inWater, dip, s = 1) => Gear.bobberFX(ctx, save.equip.bobber, x, y, bobR() * s, G.t, { inWater, dip, light: lit, dpr: DPR, refl: (Scenes.palette(save.loc) || {}).refl ?? 0.5, worn: worn('bobbers') });
  const line = (a, b, sag) => Gear.paintLine(ctx, save.equip.line, a, b, sag, L.m, G.t, { light: lit, sway: Math.sin(G.t * 0.7) * L.m * 0.006 * Math.min(1, Math.abs(sag) / (L.m * 0.02) + 0.3), worn: worn('lines') });

  function drawBaitGlow(p) {
    const bait = activeBait();
    if (!bait) return;
    const col = BAITS[bait].color, r = bobR();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = G.t * 0.7 + i * (TAU / 6), d = r * (2.2 + Math.sin(G.t * 1.3 + i) * 0.5);
      const tw = 0.35 + 0.35 * Math.sin(G.t * 2.4 + i * 1.7);
      ctx.fillStyle = FishArt.hexA(col, tw);
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.32 + r * 0.6, 1.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawLine(gpu) {
    const tip = rodTip();
    switch (G.phase) {
      case 'landing': break; // drawn with the fish, in front of the shore (see drawHoistAir)
      case 'idle': {
        const d = dangle(tip); line(tip, { x: d.x, y: d.y - bobTop() }, 0); drawBobber(d.x, d.y, false, 0);
        break;
      }
      case 'casting': {
        const C = G.cast;
        if (!C.launched) { const d = dangle(tip); line(tip, { x: d.x, y: d.y - bobTop() }, 0); drawBobber(d.x, d.y, false, 0); break; }
        if (C.hit) {
          const p = hitPos(), s = persp(p.y);
          line(tip, { x: p.x, y: p.y - bobTop() * s }, L.m * 0.03);
          drawBobber(p.x, p.y, false, 0, s);
          break;
        }
        const k = C.k, from = C.from, to = C.to;
        const x = lerp(from.x, to.x, easeOut(k)), y = lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * C.arc, s = lerp(1, persp(C.obj ? C.obj.y : to.y), k);
        line(tip, { x, y: y - bobTop() * s }, L.m * 0.02 * k);
        drawBobber(x, y, false, 0, s);
        break;
      }
      case 'waiting': case 'escaped': {
        const p = bobPos(), s = G.bob.s || 1;
        const dip = G.bobDip * s;
        line(tip, { x: p.x, y: p.y - bobTop() * s + dip * 0.5 }, L.m * 0.05);
        if (G.phase === 'waiting') drawBaitGlow(p);
        drawBobber(p.x, p.y, true, dip, s);
        break;
      }
      case 'bite': {
        const p = bobPos(), s = G.bob.s || 1, r = bobR() * s;
        const dip = Math.min(1, G.pt / 0.12) * r * 2.6 + Math.sin(G.t * 30) * r * 0.2;
        line(tip, { x: p.x, y: p.y + dip * 0.4 }, 0);
        drawBobber(p.x, p.y, true, dip, s);
        break;
      }
      case 'reeling': {
        const e = G.entry, r = bobR();
        const quiver = Math.sin(G.t * 47) * 0.6;
        if (airborne() && breachAt(G.breach).y < G.breach.wy) { line(tip, breachMouth(), -L.m * 0.012); break; }
        // under the surface the line runs on, faint and bent by the water, down to the fish
        const hd = FS ? shadowHead() : e;
        ctx.strokeStyle = 'rgba(220,236,240,0.22)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(e.x + quiver, e.y);
        ctx.quadraticCurveTo((e.x + hd.x) / 2 + Math.sin(G.t * 5) * 2, (e.y + hd.y) / 2, hd.x, hd.y); ctx.stroke();
        line(tip, { x: e.x + quiver, y: e.y }, -L.m * 0.01);
        if (!gpu) {
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(e.x, e.y, r * 1.6 + Math.sin(G.t * 9) * 2, r * 0.45, 0, 0, TAU); ctx.stroke();
        }
        break;
      }
      case 'retrieving': {
        const k = clamp(G.pt / 0.45, 0, 1), from = G.retrieve.from, d = dangle(tip);
        const x = lerp(from.x, d.x, easeOut(k)), y = lerp(from.y, d.y, k) - Math.sin(k * Math.PI) * H * 0.06;
        line(tip, { x, y: y - bobTop() }, L.m * 0.02 * (1 - k));
        drawBobber(x, y, false, 0);
        break;
      }
    }
  }

  /* ================= The catch =================
     Landing a fish plays in five beats.
     Heave: the rod hauls back and bends hard, the line snaps bar-taut and the water boils where it goes in.
     Burst: the fish breaks the surface nose first, in a crown of spray with a column of white water
       chasing it up (a bigger fish shakes the view a little; rarer ones flash their colour, the rarest
       the whole sky).
     Hoist: a weight on the line (see "The hoist happens in a small 3D world" below): it leaps clear and
       is swung up into the air by its mouth, coming toward you, so it grows as it nears, its body
       hanging from the hook like a second weight. It fights all the way, curling and flinging spray, in
       its rarity's glow, and the rod bends as hard as the line pulls (jolting as it takes the weight). It
       reads as a solid, wet body: lit by the scene's light held still as it turns, glistening, with a
       shadow and a reflection on the water below it and a blur when it moves fast.
     TA-DA (see TADA): at the top of its swing time slows, light blooms and a ring spreads, sparks
       scatter, a shine runs over it and the view leans in, all the more the rarer the fish.
     Into the card: as time picks up again it leaves the line (the float springs back up to the rod
       tip) and flies on into the catch card, levelling out as the card grows around it from where it
       was, and the card's details settle in one after another.
     Taps speed it along (see fastForward) rather than cutting it short. With reduced motion the fish
     makes the classic leap instead (see LEAP). */
  const HOIST = { burst: 0.2, fly: 0.56 };
  /* The TA-DA. At the top of its swing into the air time slows for a moment: light blooms behind the
     fish and rays turn there, a ring of its rarity's colour spreads out, sparks scatter, a shine runs
     across its body, the view leans in toward it and (for rarer fish) the edges darken. Then, as time
     picks up again, it leaves the line and flies into the card. All of it grows with rarity.
     slow: how slow time gets; hold: how long it stays slowest (seconds as you see them); zoom: how far
     the view leans in; rays, ring, flash, vig (the darkened edges): strengths; sparks: how many. */
  const TADA = [
    { slow: 0.6, hold: 0.1, zoom: 0.015, rays: 0.3, ring: 0.65, flash: 0.4, vig: 0, sparks: 10 },
    { slow: 0.45, hold: 0.22, zoom: 0.025, rays: 0.5, ring: 0.72, flash: 0.42, vig: 0.1, sparks: 12 },
    { slow: 0.36, hold: 0.3, zoom: 0.04, rays: 0.8, ring: 1, flash: 0.6, vig: 0.22, sparks: 20 },
    { slow: 0.27, hold: 0.42, zoom: 0.055, rays: 0.9, ring: 1.2, flash: 0.75, vig: 0.34, sparks: 28 },
    { slow: 0.2, hold: 0.52, zoom: 0.07, rays: 1, ring: 1.4, flash: 0.9, vig: 0.42, sparks: 36 },
  ];
  const TADA_IN = 0.08, TADA_OUT = 0.35;
  // how hard it fights on the line: nothing under water, wild as it breaks out, settling as it goes
  function hoistThrash(t) {
    const Ld = G.land;
    if (t < HOIST.burst || !Ld || Ld.calm) return 0;
    return 0.25 + 0.75 * Math.exp(-2 * (t - HOIST.burst));
  }
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  // a fish's drawing at scale s (pixels per unit of its drawing) fitted to a w×h frame
  const artScale = (id, w, h, fit) => { const b = FishArt.BOX[id]; return Math.min(w * fit / (b[1] - b[0]), h * fit / (b[3] - b[2])) * 0.92; };
  /* The scene's light turned into the fish's own frame: the fish's drawing is lit and then turned, so
     without this its sheen would turn with it, like a printed picture. With it, the light stays where
     the light is and the sheen slides across the body as the fish turns, which reads as a solid,
     rounded body rather than a flat one. */
  function lightFor(Lt, ang, face) {
    const d = Lt.dir, ca = Math.cos(ang), sa = Math.sin(ang);
    return Object.assign({}, Lt, { dir: [(d[0] * ca - d[1] * sa) * face, d[0] * sa + d[1] * ca, d[2]] });
  }

  /* The lit fish at drawing scale s (pixels per unit of its drawing), as a canvas of our own, ready to
     draw once or several times (the fish, its reflection, its trail): { cv, w, h, pad } with w×h its
     drawing's frame and pad the room above and below for a bend (CSS pixels). look: wetness and a shine
     pass (see FishGL.render). With bend = { curl, amp, wave } its body bends along its spine: the head
     (on the right) stays as it is, held by the hook, and the body curves away behind it more and more
     toward the tail, curl being how far the tail is turned (radians) and amp a ripple running down it
     (a tail beat). The bend is drawn in thin columns, each sheared to follow the spine, with every
     column edge on a whole pixel so the joins never show. */
  let bendCv = null, stageCv = null;
  function fishBitmap(id, t, s, light, bend, look) {
    const b = FishArt.BOX[id], w = (b[1] - b[0]) * s / 0.92 / 0.9, h = (b[3] - b[2]) * s / 0.92 / 0.9;
    if (w < 2 || h < 2) return null;
    const img = FishGL.render(id, t, w * DPR, h * DPR, Object.assign({ fit: 0.9, light }, look));
    const iw = img.width, ih = img.height;
    if (!bendCv) { bendCv = document.createElement('canvas'); stageCv = document.createElement('canvas'); }
    if (stageCv.width !== iw || stageCv.height !== ih) { stageCv.width = iw; stageCv.height = ih; }
    // (a copy of our own: the GPU's canvas is shared, and drawing many pieces straight from it is slow)
    const sx = stageCv.getContext('2d');
    sx.clearRect(0, 0, iw, ih); sx.drawImage(img, 0, 0);
    if (!bend || (Math.abs(bend.curl) < 0.01 && bend.amp < 0.01)) return { cv: stageCv, w, h, pad: 0, iw, ih, ip: 0 };
    const pad = Math.ceil(Math.max(ih * 0.3, iw * 0.32));
    if (bendCv.width !== iw || bendCv.height !== ih + 2 * pad) { bendCv.width = iw; bendCv.height = ih + 2 * pad; }
    const x = bendCv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, iw, ih + 2 * pad);
    const rigid = Math.round(iw * 0.32);
    x.drawImage(stageCv, iw - rigid, 0, rigid, ih, iw - rigid, pad, rigid, ih);
    const n = 36, sw = (iw - rigid) / n, K = 1 / 0.4;
    let X = iw - rigid, Y = 0, phi = 0;
    for (let i = 0; i < n; i++) {
      const u = (rigid + (i + 0.5) * sw) / iw, wgt = u < 0.3 ? 0 : u > 0.95 ? 1 : ((u - 0.3) / 0.65) ** 2 * (3 - 2 * (u - 0.3) / 0.65);
      const dphi = (bend.curl + bend.amp * Math.sin(bend.wave - 7 * u)) * K * wgt * (sw / iw), pm = phi + dphi / 2;
      const Xl = X - sw * Math.cos(pm), Yl = Y + sw * Math.sin(pm);
      const xr = Math.round(X), xl = Math.round(Xl), sx1 = iw - rigid - i * sw, sx0 = sx1 - sw;
      if (xr > xl) {
        const a = (xr - xl) / sw, slope = (Y - Yl) / (xr - xl);
        x.setTransform(a, a * slope, 0, 1, xl - sx0 * a, pad + Yl - sx0 * a * slope);
        x.drawImage(stageCv, sx0, 0, sw, ih, sx0, 0, sw, ih);
      }
      X = Xl; Y = Yl; phi += dphi;
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    return { cv: bendCv, w, h, pad: pad * h / ih, iw, ih, ip: pad };
  }
  const drawBitmap = (c, B) => c.drawImage(B.cv, 0, 0, B.iw, B.ih + 2 * B.ip, -B.w / 2, -B.h / 2 - B.pad, B.w, B.h + 2 * B.pad);
  function paintFish(c, id, t, s, light, bend, look) { const B = fishBitmap(id, t, s, light, bend, look); if (B) drawBitmap(c, B); }

  /* The hoist happens in a small 3D world seen through the scene's own camera (eye 1.2 m above the
     water, looking at the horizon), so a fish nearer the eye draws larger and lower. The rod tip stands
     1.6 m out from the eye. The fish is a weight on the line: the line holds it at the length the reel
     has wound in to (never slack, never stretched) while it swings freely under gravity. It leaves the
     water with a leap, so it is swung up into the air as it comes in, then drops and is caught by the
     line, the hand slowing it as the reel finishes. Then it hangs 30 cm below the tip and swings. */
  const HC = { eye: 1.2, tip: 1.6, hang: 0.3, reel: 0.6, up: 5 };
  const camF = () => 0.95 * Math.min(H, W * 1.25);
  const to3 = (s, Z) => { const f = camF(); return { x: (s.x - W / 2) * Z / f, y: HC.eye - (s.y - L.horizon) * Z / f, z: Z }; };
  const to2 = p => { const f = camF(); return { x: W / 2 + f * p.x / p.z, y: L.horizon + f * (HC.eye - p.y) / p.z, k: f / p.z }; };
  // how long it looks, in metres (a little larger than life for small fish, a little smaller for the giants)
  const showLen = Ld => clamp(0.24 + (Ld.cm || 40) / 100 * 0.5, 0.36, 0.66);

  function startSim(Ld) {
    const tipS = rodTip(), f = camF();
    const Ze = Math.min(25, f * HC.eye / Math.max(6, Ld.from.y - L.horizon));
    const E = to3(Ld.from, Ze); E.y = 0;
    const T = to3(tipS, HC.tip);
    const len0 = Math.max(HC.hang + 0.1, Math.hypot(E.x - T.x, E.y - T.y, E.z - T.z));
    // its body still runs down into the water, nose first along the line
    const lineA = Math.atan2(Ld.from.y - tipS.y, Ld.from.x - tipS.x), beta = lineA + wrapA(Math.PI / 2 - lineA) * 0.75;
    Ld.sim = { P: E, V: { x: 0, y: HC.up, z: 0 }, len0, prev: len0, tau: 0, load: 1, beta, bv: 0, ph: rand(0, TAU), face: Math.cos(beta + Math.PI) >= 0 ? 1 : -1, ms: null, mv: { x: 0, y: 0 }, ma: { x: 0, y: 0 } };
  }

  function stepSim(Ld, dt) {
    const S = Ld.sim, T = to3(rodTip(), HC.tip), n = Math.min(16, Math.max(1, Math.ceil(dt * 240))), h = dt / n;
    const thr = hoistThrash(G.pt), tall = FishArt.BOX[Ld.id], upright = (tall[3] - tall[2]) > (tall[1] - tall[0]) * 1.1, sz = Ld.size ?? 0.4;
    for (let i = 0; i < n; i++) {
      S.tau += h;
      const k = Math.min(1, S.tau / HC.reel), len = S.len0 + (HC.hang - S.len0) * (1 - Math.pow(1 - k, 2.2));
      const rdot = (len - S.prev) / h; S.prev = len;
      // air drag, and the hand steadying it on the reel: more and more as the reel finishes, and enough
      // to temper the spin-up a shortening line gives a swinging weight; once it hangs, the swing toward
      // and away from you dies much sooner than the sideways one
      const cd = Math.min(0.5, ((k < 1 ? 0.6 + 12 * k * k * k : 3.2) + 0.6 * Math.abs(rdot) / len) * h), cz = k < 1 ? 0 : 8 * h;
      const V = S.V;
      V.y -= 9.8 * h;
      // (held up for its moment at the top of its swing: it hovers there rather than drifting on)
      const hover = Ld.tada && !Ld.tada.done ? Math.min(0.5, 7 * h) : 0;
      V.x *= 1 - cd - hover; V.y *= 1 - cd - hover; V.z *= 1 - cd - cz - hover;
      const fx = S.P.x + V.x * h, fy = S.P.y + V.y * h, fz = S.P.z + V.z * h;
      const dx = fx - T.x, dy = fy - T.y, dz = fz - T.z, Lf = Math.hypot(dx, dy, dz) || 1, sc = len / Lf;
      // (once it hangs, the rod held out keeps it from swinging in nearer than the tip)
      const N = { x: T.x + dx * sc, y: Math.max(0, T.y + dy * sc), z: Math.max(k < 1 ? 0.7 : T.z - 0.1, T.z + dz * sc) };
      // how hard the line pulls, in g: it bends the rod
      const pull = Math.hypot(N.x - fx, N.y - fy, N.z - fz) / (h * h) / 9.8;
      S.load += (Math.min(4, pull) - S.load) * Math.min(1, h * 12);
      S.V = { x: (N.x - S.P.x) / h, y: (N.y - S.P.y) / h, z: (N.z - S.P.z) / h };
      S.P = N;
      // the top of its swing into the air: the moment for the TA-DA
      if (S.apex == null && S.tau > 0.12 && S.V.y <= 0 && S.vy0 > 0) S.apex = S.tau;
      S.vy0 = S.V.y;
      // the body hangs from the mouth like a second weight: gravity pulls it down, it trails behind
      // when the mouth is jerked about, and the fish's own fight flings it from side to side
      const m = to2(N);
      if (S.ms) {
        const vx = (m.x - S.ms.x) / h, vy = (m.y - S.ms.y) / h, a = Math.min(1, h * 30);
        const ax = clamp((vx - S.mv.x) / h, -3e5, 3e5), ay = clamp((vy - S.mv.y) / h, -3e5, 3e5);
        S.ma.x += (ax - S.ma.x) * a; S.ma.y += (ay - S.ma.y) * a;
        S.mv = { x: vx, y: vy };
      }
      S.ms = m;
      const g = 9.8 * m.k, lb = Math.max(6, showLen(Ld) * m.k * 0.42), lim = g * 3;
      const ax = clamp(S.ma.x, -lim, lim), ay = clamp(S.ma.y, -lim, lim), sb = Math.sin(S.beta), cb = Math.cos(S.beta);
      // it kicks one way and the other: a bigger fish slower and heavier, a small one quick
      S.ph += h * TAU * ((2.6 - 1.1 * sz) + 0.7 * Math.sin(S.tau * 3.3 + 1));
      const fight = thr * (upright ? 40 : 95) * (1 - 0.4 * sz) * Math.sin(S.ph);
      S.bv += ((g * cb + ax * sb - ay * cb) / lb + fight - 3.2 * S.bv) * h;
      S.beta += S.bv * h;
    }
    // the rod jolts as the line takes its weight, more for a heavier fish
    const jump = S.load - (S.load0 ?? S.load);
    if (jump > 0.15) G.flexV += L.m * 0.8 * jump * (0.8 + 0.5 * sz);
    S.load0 = S.load;
  }

  /* Where the fish is this moment: its mouth on the line (m), its middle (c), how it is turned (ang,
     face: 1 facing right, -1 left), its size (s, and len, its longest
     side on screen), how its body is bent, where the float is and where the water is beneath it. */
  function hoistPose() {
    const Ld = G.land, tip = rodTip(), b = FishArt.BOX[Ld.id];
    if (!Ld.sim) startSim(Ld);
    const S = Ld.sim;
    // (with reduced motion it simply hangs on the line, a little way out beyond the rod tip, clear of the jetty)
    if (Ld.calm) { const T = to3(tip, HC.tip); S.P = { x: T.x, y: T.y - 0.12, z: T.z + 1.3 }; S.beta = Math.PI / 2 + (Ld.from.x >= tip.x ? -0.45 : 0.45); }
    const mm = to2(S.P), m = { x: mm.x, y: mm.y }, len = showLen(Ld) * mm.k, s = len / Math.max(b[1] - b[0], b[3] - b[2]);
    const body = S.beta, head = body + Math.PI;
    // which way it faces only changes once it has clearly turned over, so it never flickers when it hangs straight down
    if (S.face * Math.cos(head) < -0.3) S.face = -S.face;
    const face = S.face, ang = wrapA(face > 0 ? head : body), half = (b[1] - b[0]) * s / 2;
    const c = { x: m.x + Math.cos(body) * half * 0.94, y: m.y + Math.sin(body) * half * 0.94 };
    const thr = hoistThrash(G.pt), upright = (b[3] - b[2]) > (b[1] - b[0]) * 1.1, bk = upright ? 0.25 : 1;
    // long, slender fish (an eel, an oarfish) writhe more
    const writhe = clamp(((b[1] - b[0]) / (b[3] - b[2]) - 2.2) / 2, 0, 1);
    // it curls one way then the other with each kick, its tail beating; a heavier fish curls less
    const heavy = 1 - 0.35 * (Ld.size ?? 0.4);
    const bend = Ld.calm ? null : { curl: thr * 0.8 * heavy * (1 + 0.6 * writhe) * Math.sin(S.ph + 0.9) * bk, amp: (0.08 + 0.16 * thr + 0.2 * writhe * thr) * heavy * bk, wave: Ld.ft * TAU * 1.6 };
    const sy = 1;
    // the float rides the line a little above the hook
    const dl = Math.max(1, Math.hypot(tip.x - m.x, tip.y - m.y)), fb = Math.min(L.m * 0.06, dl * 0.4);
    const bob = { x: m.x + (tip.x - m.x) / dl * fb, y: m.y + (tip.y - m.y) / dl * fb };
    const water = to2({ x: S.P.x, y: 0, z: S.P.z }).y;
    return { m, c, ang, face, head, len, half, s, sy, bend, bob, tip, water, clear: S.P.y };
  }

  function stepHoist(dt) {
    const Ld = G.land, t = G.pt, tier = RARITIES[Ld.rarity].tier;
    Ld.ft += dt * (Ld.shown ? 1 : 1 + 2.2 * hoistThrash(t));
    if (Ld.calm) {
      if (!Ld.burst) { Ld.burst = true; Ld.burstAt = G.t; }
      G.timeScale = ffOf(Ld);
      if (!Ld.shown && t >= LEAP.card) { Sound.play('landed', Ld.rarity); handOff(Ld); }
      return;
    }
    if (t < HOIST.burst) {
      // the water boils where the line goes in
      if (Math.random() < dt * 45) G.drops.push({ x: Ld.from.x + rand(-1, 1) * L.m * 0.02, y: Ld.from.y, vx: rand(-60, 60), vy: -rand(60, 170), t: 0, floor: Ld.from.y + 2, r: rand(0.8, 1.8) });
    } else {
      if (!Ld.burst) burstOut(Ld, tier);
      if (!Ld.shown) {
        const was = Math.sin(Ld.sim.ph);
        stepSim(Ld, dt); shedDrops(Ld, dt, was);
        // (a fish that never quite rises gets its moment all the same)
        if (Ld.sim.apex == null && Ld.sim.tau >= 0.55) Ld.sim.apex = Ld.sim.tau;
        if (!Ld.tada && Ld.sim.apex != null) startTada(Ld, tier);
      }
    }
    if (Ld.tada) stepTada(Ld, dt);
    // the lake's time: the TA-DA's slow motion, sped along by taps
    G.timeScale = (Ld.tada && !Ld.tada.done ? Ld.tada.k : 1) * ffOf(Ld);
    // into the card as time picks up again
    const ready = Ld.tada && Ld.tada.rt >= TADA_IN + Ld.tada.cfg.hold + 0.1;
    if (!Ld.shown && (ready || t > 3)) handOff(Ld);
  }

  /* Tapping while a catch comes up speeds it along rather than cutting it short: each tap plays the
     rest a little faster (1.6× after one, up to 4×), slow motion and flight included, so the whole
     moment still plays out. The taps that finish a fight often carry on for a moment, so taps in the
     first 0.3 seconds after the catch are not counted. Once the fish is in the card the lake runs at
     its own pace again. */
  function fastForward(Ld) {
    if (Ld.shown && !Ld.fly) return;
    if ((G.rt || 0) - (Ld.rt0 ?? -9) < 0.3) return;
    Ld.ff = Math.min(4, (Ld.ff || 1) + 0.6);
  }
  const ffOf = Ld => (!Ld.shown || Ld.fly) ? (Ld.ff || 1) : 1;

  function startTada(Ld, tier) {
    const P = hoistPose(), col = RARITIES[Ld.rarity].color;
    // (after a perfect catch made gently: a smaller bloom, fewer sparks, and no white wash; see SNAP_SOFT)
    const cfg = Ld.soft ? { ...TADA[tier], flash: TADA[tier].flash * SNAP_SOFT.tada, sparks: Math.round(TADA[tier].sparks * 0.6), wash: 0 } : TADA[tier];
    const T = Ld.tada = { at: G.t, rt: 0, cfg, tier, x: P.c.x, y: P.c.y, len: P.len, env: 0, sparks: [] };
    for (let i = 0; i < cfg.sparks; i++) {
      // (from a ring around it, so the fish itself stays clear)
      // (sized to the fish, but never more than the screen can hold: a big fish on a narrow phone
      // screen would otherwise throw its sparks past the edges)
      const fx = Math.min(P.len, Math.min(W, H) * 0.2);
      const a = rand(0, TAU), v = rand(0.35, 1) * fx * 2.6, r0 = fx * rand(0.42, 0.6);
      T.sparks.push({ x: P.c.x + Math.cos(a) * r0, y: P.c.y + Math.sin(a) * r0 * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fx * 0.6, life: rand(0.55, 1.1), t: 0, r: rand(0.035, 0.07) * fx * (1 + 0.15 * tier), col: i % 3 === 0 ? '#ffffff' : col });
    }
    for (const el of [canvas, $('#water')]) el.style.transformOrigin = `${Math.round(P.c.x)}px ${Math.round(P.c.y)}px`;
    Sound.play('tada', tier);
    // the music of the catch starts here, its chord landing as the card arrives
    Sound.play('landed', Ld.rarity, true);
    buzz('tada', tier);
    if (tier >= 4 && !Ld.soft) shake(4);
  }
  // how strongly the moment shows: it swells in, holds, and fades (in seconds as you see them)
  function tadaEnv(T) {
    const r = T.rt, h = T.cfg.hold;
    const e = r < 0.25 ? easeOut(r / 0.25) : r < 0.25 + h ? 1 : 1 - clamp((r - 0.25 - h) / 0.7, 0, 1) ** 2;
    return Math.max(0, e);
  }
  function stepTada(Ld, dt) {
    const T = Ld.tada, c = T.cfg;
    if (T.done) return;
    T.rt += (G.rdt || dt) * ffOf(Ld);
    for (const sp of T.sparks) {
      sp.t += dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt;
      const d = Math.max(0, 1 - 2.4 * dt);
      sp.vx *= d; sp.vy = sp.vy * d + T.len * 1.4 * dt;
    }
    // time slows, holds, and picks up again
    let k = 1;
    {
      if (T.rt < TADA_IN) k = lerp(1, c.slow, easeOut(T.rt / TADA_IN));
      else if (T.rt < TADA_IN + c.hold) k = c.slow;
      else { const u = clamp((T.rt - TADA_IN - c.hold) / TADA_OUT, 0, 1); k = lerp(c.slow, 1, u * u * (3 - 2 * u)); }
    }
    T.k = k;
    // the view leans in toward it and back out
    T.env = tadaEnv(T);
    const z = c.zoom * T.env;
    for (const el of [canvas, $('#water')]) el.style.scale = z > 0.0005 ? (1 + z).toFixed(4) : '';
    if (T.env <= 0 && T.rt > TADA_IN + c.hold + TADA_OUT && T.sparks.every(sp => sp.t >= sp.life)) endTada(Ld);
  }
  function endTada(Ld) {
    if (Ld && Ld.tada) { Ld.tada.done = true; Ld.tada.k = 1; }
    G.timeScale = 1;
    for (const el of [canvas, $('#water')]) el.style.scale = '';
  }

  // the fish breaks the surface
  function burstOut(Ld, tier) {
    Ld.burst = true; Ld.burstAt = G.t;
    startSim(Ld);
    if (FS) { FS.alpha = 0; FS.mode = 'sink'; FS.gone = true; FS = null; }
    const p = Ld.from, s = 1.3 + (Ld.size ?? 0.4) * 0.8 + tier * 0.12, sq = Math.sqrt(L.m / 700) * persp(p.y);
    // a crown of spray thrown up and out
    const n = Math.round(18 * s);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.15, 0.15), sp = rand(60, 160) * s * sq;
      G.drops.push({ x: p.x + Math.cos(a) * L.m * 0.012 * s, y: p.y + Math.sin(a) * L.m * 0.004 * s, vx: Math.cos(a) * sp, vy: -rand(220, 400) * Math.sqrt(s) * sq * (0.75 + 0.25 * Math.abs(Math.cos(a))), t: 0, floor: p.y + 2 + Math.sin(a) * L.m * 0.01, r: rand(1.1, 2.6) * Math.min(1.5, s * 0.75) });
    }
    // and a fountain up after the fish
    for (let i = 0; i < Math.round(9 * s); i++) G.drops.push({ x: p.x + rand(-5, 5), y: p.y, vx: rand(-50, 50) * sq, vy: -rand(380, 600) * Math.sqrt(s) * sq, t: 0, floor: p.y + 2, r: rand(1.3, 3) });
    ripple(p.x, p.y, 3, 2.2 + tier * 0.2);
    Sound.play('burst', Ld.size ?? 0.4, tier);
    buzz('burst', tier);
    if (!Ld.soft) shake(Math.min(7, 1.2 + (Ld.size ?? 0.4) * 2.5 + tier * 0.9));
    G.flexV -= L.m * 1.4;
  }

  // water streaming off it as it rises, and flung from its tail with each kick
  function shedDrops(Ld, dt, was) {
    const P = hoistPose(), S = Ld.sim, thr = hoistThrash(G.pt);
    const ca = Math.cos(P.head), sa = Math.sin(P.head), rs = Math.sqrt(P.len / (L.m * 0.3));
    const drop = (u, w, vx, vy) => {
      const x = P.c.x + ca * u - sa * w, y = P.c.y + sa * u + ca * w;
      G.drops.push({ x, y, vx, vy, t: 0, floor: Math.max(P.water, y) + rand(L.m * 0.02, L.m * 0.08), r: rand(0.9, 2.1) * rs });
    };
    let n = (55 * thr + 6) * dt;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      n -= 1;
      drop(rand(-0.55, 0.4) * P.half * 2, rand(-0.1, 0.1) * P.len, S.mv.x * 0.3 + rand(-45, 45), S.mv.y * 0.3 + rand(-70, 10));
    }
    // a kick flicks a spray off the tail
    if (thr > 0.3 && Math.sign(Math.sin(S.ph)) !== Math.sign(was)) {
      const side = Math.sign(Math.sin(S.ph)) || 1;
      for (let i = 0; i < Math.round(4 + 6 * thr); i++) drop(-P.half * rand(0.75, 1), rand(-0.05, 0.05) * P.len, -sa * side * rand(60, 200) * rs + S.mv.x * 0.2, ca * side * rand(60, 200) * rs - rand(40, 140));
    }
  }

  // the view shakes a little, as if the heave went through the jetty
  function shake(px) {
    if (px < 0.5 || !settings.shake) return;
    const frames = [];
    for (let i = 0; i < 9; i++) {
      const a = px * Math.pow(1 - i / 9, 1.5);
      frames.push({ transform: `translate(${(rand(-1, 1) * a).toFixed(1)}px, ${(rand(-0.6, 1) * a).toFixed(1)}px) scale(${(1 + 0.012 * (1 - i / 9)).toFixed(4)})` });
    }
    frames.push({ transform: 'none' });
    for (const el of [canvas, $('#water')]) if (el && el.animate) el.animate(frames, { duration: 380, easing: 'linear' });
  }

  // the fish leaves the line for the card
  function handOff(Ld) {
    Ld.shown = true;
    if (Ld.calm) {
      const p = leapAt(Ld, G.pt), tip = rodTip();
      Ld.openAt = { x: p.x, y: p.y };
      Ld.loose = { at: G.t, bob: { ...Ld.from } };
      G.pend.a = clamp(Math.atan2(Ld.from.x - tip.x, Ld.from.y - tip.y), -1.1, 1.1); G.pend.v = 0;
      openReveal(Ld, 'catch');
      return;
    }
    const P = hoistPose(), o = onScreen(P.c);
    Ld.openAt = P.c;
    Ld.loose = { at: G.t, bob: P.bob };
    // the float springs back up to hang from the rod tip, swinging
    G.pend.a = clamp(Math.atan2(P.bob.x - P.tip.x, P.bob.y - P.tip.y), -1.1, 1.1); G.pend.v = 0;
    G.flexV -= L.m * 1.6;
    if (!Ld.calm) {
      // it carries on the way it was moving as it sets off
      const mv = Ld.sim ? Ld.sim.mv : { x: 0, y: 0 }, vm = Math.hypot(mv.x, mv.y), cap = Math.min(1400, Math.min(W, H) * 0.9), vk = vm > cap ? cap / vm : 1;
      Ld.fly = { t0: G.t, from: { x: o.x, y: o.y, ang: P.ang, face: P.face, s: P.s, sy: 1, bend: P.bend, v: { x: mv.x * vk, y: mv.y * vk }, wet: hoistWet(Ld) }, light: lit };
      Sound.play('swoop');
    }
    openReveal(Ld, 'catch');
  }

  /* With reduced motion, the classic leap of the game's first days: the fish springs out of the water
     where the line went in, in one smooth arc toward the middle of the screen (up a fifth of the
     screen's height and across a little), turning with its flight, and fades as it comes down, while
     its card appears; no burst, slow motion or flight into the card. Lit by the lake's light. */
  const LEAP = { dur: 0.95, card: 0.72 };
  function leapAt(Ld, t) {
    const k = clamp(t / LEAP.dur, 0, 1);
    return { k, x: Ld.from.x + Ld.dir * W * 0.08 * k, y: Ld.from.y - Math.sin(k * Math.PI) * H * 0.2, vy: -Math.cos(k * Math.PI) };
  }
  function drawLeap() {
    const Ld = G.land, { k, x, y, vy } = leapAt(Ld, G.pt);
    if (k >= 1) return;
    const tier = RARITIES[Ld.rarity].tier, size = L.m * (0.16 + tier * 0.025);
    ctx.save();
    ctx.globalAlpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : Math.min(1, k / 0.06);
    // (lit on the GPU until its card arrives; then painted, so the two never share the lighting canvas)
    if ((G.pt < LEAP.card && FishGL.ok) || Ld.v) {
      ctx.translate(x, y); ctx.rotate(Ld.dir * vy * 0.6);
      if (tier >= 2) FishArt.aura(ctx, Ld.rarity, G.t, size * 0.8, Ld.id);
      if (Ld.dir < 0) ctx.scale(-1, 1);
      const img = FishGL.render(Ld.id, G.t, size * DPR, size * 0.7 * DPR, { fit: 1, light: lit, v: Ld.v || 0 });
      ctx.drawImage(img, -size / 2, -size * 0.35, size, size * 0.7);
    } else {
      FishArt.drawFitted(ctx, Ld.id, G.t, x, y, size, size * 0.7, { rotate: Ld.dir * vy * 0.6, flip: Ld.dir < 0, aura: tier >= 2, auraR: size * 0.8 });
    }
    ctx.restore();
  }

  // the water where it comes out: boiling, then the crown, the column and (for rarer fish) a flash
  function drawHoistWater() {
    const Ld = G.land, p = Ld.from, tier = RARITIES[Ld.rarity].tier;
    if (Ld.calm) return;
    if (Ld.burst && !Ld.loose) drawUnder(Ld);
    const ps = persp(p.y) * Math.sqrt(L.m / 700), sz = 0.85 + 0.35 * (Ld.size ?? 0.4) + 0.06 * tier;
    ctx.save();
    if (!Ld.burst) {
      const k = clamp(G.pt / HOIST.burst, 0, 1), r = L.m * 0.03 * persp(p.y) * (0.55 + 0.65 * k);
      ctx.fillStyle = `rgba(240,250,255,${0.16 + 0.26 * k})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + G.t * 9, rr = r * (0.25 + 0.6 * ((i * 0.37 + G.t * 3.1) % 1));
        ctx.beginPath(); ctx.ellipse(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.3, 2.4 * ps, 1.2 * ps, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
      return;
    }
    const tau = G.t - Ld.burstAt, col = RARITIES[Ld.rarity].color;
    // rarer fish flash their colour as they break out; the rarest light the whole sky for a moment
    if (tier >= 2 && tau < 0.55) {
      const a = (tier - 1) * 0.16 * Math.pow(1 - tau / 0.55, 2), R = L.m * (0.22 + 0.09 * tier);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y - R * 0.2, 0, p.x, p.y - R * 0.2, R);
      g.addColorStop(0, FishArt.hexA(col, a)); g.addColorStop(0.4, FishArt.hexA(col, a * 0.4)); g.addColorStop(1, FishArt.hexA(col, 0));
      ctx.fillStyle = g; ctx.fillRect(p.x - R, p.y - R * 1.2, R * 2, R * 2);
      if (tier >= 4 && tau < 0.2) { ctx.fillStyle = `rgba(255,236,220,${0.2 * (1 - tau / 0.2)})`; ctx.fillRect(0, 0, W, H); }
      ctx.globalCompositeOperation = 'source-over';
    }
    // foam spreading where it came out
    if (tau < 0.9) {
      const k = tau / 0.9, rx = L.m * 0.035 * ps * sz * (0.8 + 1.8 * easeOut(k));
      ctx.fillStyle = `rgba(240,250,255,${0.5 * (1 - k)})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, TAU); ctx.fill();
    }
    // the column of white water chasing it up, then falling back
    if (tau < 0.6) {
      const rise = tau < 0.12 ? easeOut(tau / 0.12) : 1 - Math.pow((tau - 0.12) / 0.48, 2);
      const hc = L.m * 0.2 * ps * sz * rise, wb = L.m * 0.022 * ps * sz * (1 + tau * 1.6), a = 0.8 * (1 - tau / 0.6);
      if (hc > 2) {
        const top = p.y - hc, wob = Math.sin(G.t * 31) * wb * 0.12;
        const g = ctx.createLinearGradient(0, p.y, 0, top);
        g.addColorStop(0, `rgba(250,253,255,${a})`); g.addColorStop(0.7, `rgba(235,248,255,${a * 0.55})`); g.addColorStop(1, 'rgba(235,248,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(p.x - wb, p.y);
        ctx.bezierCurveTo(p.x - wb * 0.7, p.y - hc * 0.4, p.x - wb * 0.5 + wob, p.y - hc * 0.8, p.x + wob, top);
        ctx.bezierCurveTo(p.x + wb * 0.5 + wob, p.y - hc * 0.8, p.x + wb * 0.7, p.y - hc * 0.4, p.x + wb, p.y);
        ctx.closePath(); ctx.fill();
      }
    }
    // the crown: a ring of spikes of water thrown up and out, falling back
    if (tau < 0.7) {
      const k = tau / 0.7, rr = L.m * 0.026 * ps * sz * (0.6 + 1.5 * easeOut(Math.min(1, tau / 0.45)));
      const up = Math.sin(Math.PI * Math.min(1, tau / 0.62)), a = 0.85 * (1 - k);
      ctx.fillStyle = `rgba(238,249,255,${a})`;
      for (let i = 0; i < 16; i++) {
        const an = (i / 16) * TAU, x = p.x + Math.cos(an) * rr, y = p.y + Math.sin(an) * rr * 0.3;
        const hs = L.m * 0.05 * ps * sz * up * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.7))), bw = rr * 0.16;
        ctx.beginPath();
        ctx.moveTo(x - bw, y);
        ctx.quadraticCurveTo(x + Math.cos(an) * hs * 0.15, y - hs * 0.6, x + Math.cos(an) * hs * 0.4, y - hs);
        ctx.quadraticCurveTo(x + Math.cos(an) * hs * 0.25, y - hs * 0.5, x + bw, y);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = `rgba(255,255,255,${a * 0.8})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rr, rr * 0.3, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  // the line, the float and the fish in the air
  function drawHoistAir() {
    const Ld = G.land, P = Ld.pose, tip = rodTip();
    if (Ld.loose) {
      // off the hook: the float springs back up the line to hang from the rod tip again
      const k = clamp((G.t - Ld.loose.at) / 0.32, 0, 1), d = dangle(tip), e = easeOut(k);
      const x = lerp(Ld.loose.bob.x, d.x, e), y = lerp(Ld.loose.bob.y, d.y, e) - Math.sin(k * Math.PI) * L.m * 0.03;
      line(tip, { x, y: y - bobTop() }, 0); drawBobber(x, y, false, 0);
      return;
    }
    if (Ld.calm) {
      // (the leap: the line runs down into the water where the fish went in)
      line(tip, Ld.from, 0);
      return;
    }
    if (!Ld.burst) {
      // the heave: the line drawn bar-taut into the boiling water, trembling
      line(tip, { x: Ld.from.x + Math.sin(G.t * 53) * 1.2, y: Ld.from.y }, 0);
      return;
    }
    const tier = RARITIES[Ld.rarity].tier, since = G.pt - HOIST.burst;
    ctx.save();
    if (Ld.calm) ctx.globalAlpha = clamp(G.pt / 0.3, 0, 1);
    line(tip, { x: P.bob.x, y: P.bob.y - bobTop() }, 0);
    drawBobber(P.bob.x, P.bob.y, false, 0);
    // the short leader from the float down to the hook in its mouth
    ctx.strokeStyle = 'rgba(230,240,245,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(P.bob.x, P.bob.y + bobR() * 0.8); ctx.lineTo(P.m.x, P.m.y); ctx.stroke();
    // its rarity's glow, gathering as it rises
    const ga = Ld.calm ? 1 : clamp((since - 0.1) / 0.4, 0, 1);
    if (tier >= 1 && ga > 0) {
      ctx.save(); ctx.translate(P.c.x, P.c.y); ctx.globalAlpha *= ga;
      FishArt.aura(ctx, Ld.rarity, G.t, P.len * (0.55 + 0.08 * tier), Ld.id);
      ctx.restore();
    }
    // still coming out nose first: what is under the surface beneath it is not seen yet, and the water
    // foams where its body cuts through
    const emerging = !Ld.calm && P.clear < showLen(Ld) * 1.1;
    if (emerging) {
      const bx = Math.cos(P.head + Math.PI), by = Math.sin(P.head + Math.PI);
      const cut = by > 0.15 ? Math.max(0, (P.water - P.m.y) / by) : -1;
      if (cut >= 0 && cut < P.half * 2.1) {
        const fx = P.m.x + bx * cut, r = P.len * 0.16;
        ctx.fillStyle = 'rgba(240,250,255,0.55)';
        ctx.beginPath(); ctx.ellipse(fx, P.water, r * (1.2 + Math.sin(G.t * 40) * 0.15), r * 0.32, 0, 0, TAU); ctx.fill();
      }
      ctx.beginPath(); ctx.rect(0, 0, W, P.water + 1); ctx.clip();
    }
    const B = Ld.bmp;
    if (B) {
      // moving fast, it leaves a faint blur of where it just was
      const S = Ld.sim, speed = S ? Math.hypot(S.mv.x, S.mv.y) : 0, ta = clamp((speed - 500) / 2200, 0, 0.3) * (G.timeScale || 1);
      if (ta > 0.01) for (let i = 1; i < Ld.trail.length; i++) {
        const q = Ld.trail[i];
        ctx.save(); ctx.globalAlpha *= ta * (1 - i / Ld.trail.length);
        ctx.translate(q.x, q.y); ctx.rotate(q.ang); ctx.scale(q.face, 1); drawBitmap(ctx, B);
        ctx.restore();
      }
      ctx.translate(P.c.x, P.c.y); ctx.rotate(P.ang); ctx.scale(P.face, 1);
      drawBitmap(ctx, B);
    }
    ctx.restore();
  }

  /* How wet it is: dripping as it leaves the water, drying over a couple of seconds (glossier when wet). */
  const hoistWet = Ld => Ld.calm ? 0.3 : Ld.burstAt == null ? 1 : Math.exp(-Math.max(0, G.t - Ld.burstAt) / 2.2);
  /* This frame's picture of the fish (drawn as the fish, its trail and its reflection): lit by the
     scene's light held still in the world, wet, and with a shine run across it at the TA-DA. */
  function hoistBitmap() {
    const Ld = G.land, P = Ld.pose;
    if (Ld.loose || (!Ld.burst && !Ld.calm)) return null;
    const wet = hoistWet(Ld), look = { gloss: 1 + 0.9 * wet, shine: 1 - 0.25 * wet, v: Ld.v || 0 };
    const T = Ld.tada;
    if (T && !T.done) {
      const k = clamp((G.t - T.at) / 0.5, 0, 1);
      if (k > 0 && k < 1) { look.sweepAt = -0.7 + 2.6 * easeOut(k); look.sweepAmt = (0.9 + 0.15 * T.tier) * Math.sin(k * Math.PI); }
    }
    Ld.trail = Ld.trail || [];
    Ld.trail.unshift({ x: P.c.x, y: P.c.y, ang: P.ang, face: P.face });
    if (Ld.trail.length > 4) Ld.trail.length = 4;
    return fishBitmap(Ld.id, Ld.ft, P.s, lightFor(lit, P.ang, P.face), P.bend, look);
  }

  /* Below it, while it is over open water: a soft shadow on the surface and its reflection in it, both
     fading as it rises (its reflection is its mirror image about the water level at its own distance). */
  function drawUnder(Ld) {
    const P = Ld.pose, B = Ld.bmp, S = Ld.sim;
    if (!B || !S || Ld.calm) return;
    const yw = P.water, k = P.len / showLen(Ld), hc = Math.max(0, S.P.y - (P.c.y - P.m.y) / k);
    if (yw <= L.horizon + 2 || yw > H + P.len) return;
    ctx.save();
    const sh = 0.26 * clamp(1 - hc / 1.6, 0, 1);
    if (sh > 0.01) {
      const rx = P.len * 0.5, g = ctx.createRadialGradient(P.c.x, yw, 0, P.c.x, yw, rx);
      g.addColorStop(0, `rgba(2,10,16,${sh})`); g.addColorStop(1, 'rgba(2,10,16,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(P.c.x, yw, rx, rx * 0.22, 0, 0, TAU); ctx.fill();
    }
    const ra = 0.3 * clamp(1 - hc / 2.4, 0.2, 1);
    ctx.beginPath(); ctx.rect(0, Math.max(yw, L.horizon), W, H); ctx.clip();
    ctx.globalAlpha = ra;
    ctx.translate(P.c.x, 2 * yw - P.c.y); ctx.rotate(-P.ang); ctx.scale(P.face, -1);
    drawBitmap(ctx, B);
    ctx.restore();
  }

  /* The TA-DA as it is drawn: behind the fish (front false) the darkened edges, a bloom of light and
     turning rays; in front, the spreading ring, the sparks and a flash at the instant. Once the fish
     has left for the card, the glow fades where it was. */
  function drawTada(front) {
    const Ld = G.land, T = Ld && Ld.tada;
    if (!T || T.done) return;
    // (sized to the fish, but never more than the screen can hold)
    const c = T.cfg, env = T.env || 0, tau = G.t - T.at, col = RARITIES[Ld.rarity].color, len = Math.min(T.len, Math.min(W, H) * 0.2);
    if (!Ld.loose && Ld.pose) { T.x = Ld.pose.c.x; T.y = Ld.pose.c.y; }
    const x = T.x, y = T.y;
    ctx.save();
    if (!front) {
      if (c.vig > 0 && env > 0.01) {
        const g = ctx.createRadialGradient(x, y, len * 1.2, x, y, Math.hypot(W, H) * 0.75);
        g.addColorStop(0, 'rgba(3,6,14,0)'); g.addColorStop(1, `rgba(3,6,14,${c.vig * env})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      ctx.globalCompositeOperation = 'lighter';
      const fl = c.flash * Math.exp(-tau / 0.4) + 0.25 * c.flash * env;
      if (fl > 0.01) {
        const R = len * (1.1 + 0.25 * T.tier), g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, `rgba(255,255,255,${0.38 * fl})`); g.addColorStop(0.3, FishArt.hexA(col, 0.36 * fl)); g.addColorStop(1, FishArt.hexA(col, 0));
        ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2);
      }
      const ra = c.rays * env;
      if (ra > 0.01) {
        const n = 10 + 2 * T.tier, R = len * (1.6 + 0.35 * T.tier), rot = G.t * 0.35;
        const g = ctx.createRadialGradient(x, y, len * 0.15, x, y, R);
        g.addColorStop(0, FishArt.hexA(col, 0.26 * ra)); g.addColorStop(0.5, FishArt.hexA(col, 0.1 * ra)); g.addColorStop(1, FishArt.hexA(col, 0));
        ctx.fillStyle = g;
        for (let i = 0; i < n; i++) {
          const a = rot + i * TAU / n, w = TAU / n * (0.22 + 0.12 * Math.sin(i * 2.3));
          ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R * (0.75 + 0.25 * Math.sin(i * 1.7)), a - w, a + w); ctx.closePath(); ctx.fill();
        }
      }
    } else {
      // (the ring spreads in real time, as gently for every rarity, however brief its slow motion)
      const rk = T.rt / (0.8 + 0.12 * T.tier);
      if (rk < 1) {
        const r = len * (0.35 + 1.9 * c.ring * easeOut(rk));
        ctx.strokeStyle = FishArt.hexA(col, 0.85 * (1 - rk)); ctx.lineWidth = Math.max(1, len * 0.04 * (1 - rk));
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        if (T.tier >= 2) {
          const r2 = len * (0.3 + 1.4 * c.ring * easeOut(Math.max(0, rk - 0.12) / 0.88));
          ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - rk)})`; ctx.lineWidth = Math.max(1, len * 0.02 * (1 - rk));
          ctx.beginPath(); ctx.arc(x, y, r2, 0, TAU); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const sp of T.sparks) {
        const k = sp.t / sp.life;
        if (k < 1) FishArt.sparkle(ctx, sp.x, sp.y, sp.r * (1 - k * 0.5), sp.col, (1 - k) * (0.6 + 0.4 * Math.sin(sp.t * 30 + sp.r)));
      }
      const fk = tau / 0.14;
      if (fk < 1 && c.wash !== 0) { ctx.fillStyle = `rgba(255,255,255,${0.18 * c.flash * (1 - fk)})`; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore();
  }

  /* The flight into the card, on a layer over the menus: from where the fish hung to the card's own
     picture of it, following the card as it grows, turning level and taking on the card's light. */
  let flyCv = null;
  function drawFly() {
    const Ld = G.land, F = Ld && Ld.fly;
    if (!F) return;
    const k = clamp((G.t - F.t0) / HOIST.fly, 0, 1), rv = ui.rvCanvas, r = rv.getBoundingClientRect();
    if (k >= 1 || !r.width || !revealState || Tank.isOpen || $('#m-reveal').hidden || modalStack[modalStack.length - 1] !== $('#m-reveal')) { endFly(); return; }
    if (!flyCv) { flyCv = document.createElement('canvas'); flyCv.className = 'fly-layer'; flyCv.setAttribute('aria-hidden', 'true'); document.body.appendChild(flyCv); }
    const vw = window.innerWidth, vh = window.innerHeight, pw = Math.round(vw * DPR), ph = Math.round(vh * DPR);
    if (flyCv.width !== pw || flyCv.height !== ph) { flyCv.width = pw; flyCv.height = ph; }
    flyCv.hidden = false;
    const x = flyCv.getContext('2d');
    x.setTransform(DPR, 0, 0, DPR, 0, 0);
    x.clearRect(0, 0, vw, vh);
    // it sets off promptly with the card and settles gently into place
    const e = 0.5 * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2) + 0.5 * easeOut(k);
    // the card's picture: its middle as the card grows (with the card's gentle bob), at the size it settles to
    const zoom = r.width / (rv.clientWidth || r.width);
    const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 + Math.sin(G.t * 1.4) * 3 * zoom, s: artScale(Ld.id, rv.clientWidth * 0.96, rv.clientHeight * 0.94, 0.92) };
    const A = F.from, lift = Math.sin(k * Math.PI) * Math.min(L.m * 0.1, Math.hypot(to.x - A.x, to.y - A.y) * 0.25);
    // (it carries on the way it was moving at first, its own momentum giving way to the flight)
    const v = A.v || { x: 0, y: 0 }, hb = k * (1 - k) * (1 - k) * HOIST.fly * 0.3;
    const px = lerp(A.x, to.x, e) + v.x * hb, py = lerp(A.y, to.y, e) - lift + v.y * hb;
    const s = A.s * Math.pow(Math.max(0.01, to.s) / A.s, e);
    const ang = A.ang * (1 - e);
    const len = s * (FishArt.BOX[Ld.id][1] - FishArt.BOX[Ld.id][0]);
    // a soft trail of its colour
    const tier = RARITIES[Ld.rarity].tier;
    if (tier >= 1) {
      const g = x.createRadialGradient(px, py, 0, px, py, len * 0.7);
      g.addColorStop(0, FishArt.hexA(RARITIES[Ld.rarity].color, 0.3 * (1 - e))); g.addColorStop(1, FishArt.hexA(RARITIES[Ld.rarity].color, 0));
      x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(px - len, py - len, len * 2, len * 2); x.globalCompositeOperation = 'source-over';
    }
    // it straightens out and stops twisting as it goes
    const bend = A.bend && { curl: A.bend.curl * (1 - e), amp: A.bend.amp * (1 - e), wave: Ld.ft * TAU * 1.6 };
    x.translate(px, py); x.rotate(ang); x.scale(A.face, 1);
    // the lake's light held still in the world as it turns, becoming the card's own light as it arrives
    const Lm = flyLight(F.light, e);
    const lt = Lm && Object.assign({}, Lm, { dir: lightFor(Lm, ang, A.face).dir.map((d, i) => lerp(d, Lm.dir[i], e)) });
    const wet = (A.wet || 0) * (1 - e);
    paintFish(x, Ld.id, Ld.ft, s, lt, bend, { gloss: 1 + 0.9 * wet, shine: 1 - 0.25 * wet, v: Ld.v || 0 });
  }
  // from the lake's light into the card's soft studio light
  const STUDIO_FISH = { dir: [-0.5, 0.62, 0.72], key: [1, 1, 1], amb: [0.64, 0.64, 0.64] };
  function flyLight(a, e) {
    if (e >= 0.999 || !a) return undefined;
    const mix = (p, q) => p.map((v, i) => lerp(v, q[i], e));
    return { dir: mix(a.dir, STUDIO_FISH.dir), key: mix(a.key, STUDIO_FISH.key), amb: mix(a.amb, STUDIO_FISH.amb), rim: a.rim, rimTo: e };
  }
  function endFly() {
    const Ld = G.land;
    if (Ld && Ld.fly) Ld.fly = null;
    if (revealState && revealState.fly) { revealState.fly = false; revealState.flown = true; revealState.tOff = (Ld ? Ld.ft : G.t) - G.t; }
    if (flyCv && !flyCv.hidden) { const x = flyCv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, flyCv.width, flyCv.height); flyCv.hidden = true; }
  }

  /* The perfect catch, drawn (Heirloom gear only). At the bite a gold ring closes on the bobber over
     exactly the moment there is to snatch the fish; in time, it bursts in a flash of sparks under a
     stamp; too late, it fades (and a tap after it only flickers grey). The first few times, the world
     slows and a hand shows the tap. All of it runs on the real clock, not the game's. */
  const SNAP_FX = { hit: 1.35, miss: 0.32, flicker: 0.28 };
  function drawSnap() {
    const S = G.snap, now = performance.now();
    if (S.state === 'open' || !S.pos) S.pos = bobPos();
    const since = S.endAt ? (now - S.endAt) / 1000 : 0;
    if (S.state === 'hit' && since > SNAP_FX.hit) { G.snap = null; return; }
    if (S.state === 'missed' && since > SNAP_FX.miss && (!S.late || (now - S.late) / 1000 > SNAP_FX.flicker)) { G.snap = null; return; }
    const b = S.pos, s = persp(b.y), R = snapRadius(S, b);
    const fdt = clamp((now - (S.drawn || now)) / 1000, 0, 0.05);
    S.drawn = now;
    ctx.save();
    if (S.state === 'open') {
      const age = (now - S.at) / 1000;
      if (S.lesson) snapLesson(S, b, R, age);
      paintSnapOpen(ctx, b, R, age, s);
    } else if (S.state === 'hit') {
      paintSnapHit(ctx, b, R, since, s, S.sparks, fdt, L.m, S.soft);
      snapStamp(S, b, since);
    } else {
      // missed: the ring sinks into the bobber and goes
      const k = clamp(since / SNAP_FX.miss, 0, 1);
      snapRing(ctx, b, R.r * (1 - 0.25 * k), '215,222,232', 0.55 * Math.pow(1 - k, 1.4), 1.6);
      if (S.late) {
        const t = (now - S.late) / 1000;
        if (t < SNAP_FX.flicker) snapRing(ctx, b, R.rt * 1.25, '200,206,216', 0.45 * (1 - t / SNAP_FX.flicker) * (Math.sin(t * 70) > -0.3 ? 1 : 0.25), 1.2);
      }
    }
    ctx.restore();
  }
  /* The painters, on any canvas (the lake's, and the introduction's): the ring at b, flattened as the water
     is; R: { k (how far it has closed), r (its size now), r0 (wide), rt (the bobber's) }; s: how near (1
     at the shore). */
  function snapRing(c, b, r, col, a, lw) {
    if (a <= 0.004 || r <= 0.5) return;
    c.strokeStyle = `rgba(${col},${a.toFixed(3)})`; c.lineWidth = lw;
    c.beginPath(); c.ellipse(b.x, b.y, r, r * SNAP_SQ, 0, 0, TAU); c.stroke();
  }
  // open: closing on the bobber, gold, with four ticks aimed in at it
  function paintSnapOpen(c, b, R, age, s) {
    const k = R.k;
    // where it closes to: a faint ring at the bobber
    snapRing(c, b, R.rt, '255,240,200', 0.28 + 0.3 * k, 1);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const a = Math.min(1, age / 0.05) * (0.45 + 0.55 * k * k), lw = (1.4 + 2.4 * k) * (0.8 + 0.2 * s);
    snapRing(c, b, R.r, '255,196,92', a * 0.35, lw * 3.2); // its glow
    snapRing(c, b, R.r, '255,226,150', a, lw);
    // (turning a little as it closes)
    c.strokeStyle = `rgba(255,236,190,${a.toFixed(3)})`; c.lineWidth = lw * 0.9; c.lineCap = 'round';
    const len = Math.max(5, R.r * 0.2);
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * TAU + Math.PI / 4 + k * 0.7, cx = Math.cos(t), sy = Math.sin(t) * SNAP_SQ;
      c.beginPath(); c.moveTo(b.x + cx * (R.r + len * 0.35), b.y + sy * (R.r + len * 0.35)); c.lineTo(b.x + cx * (R.r - len), b.y + sy * (R.r - len)); c.stroke();
    }
    c.restore();
  }
  // in time: a flash, the ring bursting outward, and the sparks thrown off it (moved on by fdt; m: the scene's
  // size); soft: gently, in the hand (see SNAP_SOFT)
  function paintSnapHit(c, b, R, since, s, sparks, fdt, m, soft) {
    const Q = soft ? SNAP_SOFT : null;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const fDur = Q ? Q.flashDur : 0.24;
    if (since < fDur) {
      // (in the hand it swells in over a few frames and ebbs slowly, rather than striking at once)
      const fr = m * (Q ? Q.flashR : 0.16) * (0.65 + 0.35 * s) * (0.7 + since * (Q ? 1.1 : 2.4));
      const fa = (Q ? Q.flash * easeOut(Math.min(1, since / Q.flashRise)) : 0.8) * Math.pow(1 - since / fDur, Q ? 2 : 1.5);
      if (fa > 0.004) {
        const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, fr);
        g.addColorStop(0, `rgba(255,250,228,${fa.toFixed(3)})`); g.addColorStop(0.35, `rgba(255,214,130,${(fa * 0.5).toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,110,0)');
        c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, fr, 0, TAU); c.fill();
      }
    }
    const rings = Q ? [[0, 1]] : [[0, 1], [0.07, 0.7]], rDur = Q ? Q.ringDur : 0.5;
    for (const [d, sc] of rings) {
      const t = since - d;
      if (t < 0 || t > rDur) continue;
      const k = t / rDur;
      snapRing(c, b, lerp(R.r, R.r0 * (Q ? Q.reach : 1.5) * sc + R.rt, easeOut(k)), '255,226,150', Math.pow(1 - k, 1.6) * (Q ? Q.ringA : 0.9), (3.4 * (1 - k) + 0.6) * (0.8 + 0.2 * s) * (Q ? Q.ringW : 1));
    }
    c.lineCap = 'round';
    for (const p of sparks) {
      p.t += fdt;
      if (p.t >= p.life) continue;
      p.vy += m * 0.9 * fdt; p.vx *= 1 - 2.2 * fdt; p.vy *= 1 - 1.2 * fdt;
      p.x += p.vx * fdt; p.y += p.vy * fdt;
      const a = (1 - p.t / p.life) * (Q ? Q.sparkA : 1);
      c.strokeStyle = `rgba(255,${Math.round(205 + 40 * a)},${Math.round(120 + 90 * a)},${a.toFixed(3)})`; c.lineWidth = p.r * (0.5 + 0.5 * a);
      c.beginPath(); c.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.lineTo(p.x, p.y); c.stroke();
    }
    c.restore();
  }
  // the sparks for a burst at b, ring size r (s: how near; m: the scene's size)
  function snapSparks(b, r, s, m, n = 18) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.12, 0.12), v = rand(0.6, 1.3) * m * 0.32 * (0.6 + 0.4 * s);
      out.push({ x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r * SNAP_SQ, vx: Math.cos(a) * v, vy: Math.sin(a) * v * SNAP_SQ - m * 0.12, t: 0, life: rand(0.35, 0.7), r: rand(1.2, 2.6) * (0.7 + 0.3 * s) });
    }
    return out;
  }
  // "Perfect", stamped over the water as the fish comes out (with how many in a row, from the second)
  function snapStamp(S, b, t) {
    if (t > SNAP_FX.hit) return;
    const size = Math.round(clamp(L.m * 0.056, 26, 42));
    const dir = b.x >= rodTip().x ? 1 : -1; // (off to the side, away from the rod the fish flies to)
    const x = clamp(b.x + dir * L.m * 0.1, size * 3, W - size * 3), y = b.y - L.m * 0.11 - L.m * 0.035 * t;
    paintStamp(ctx, x, y, size, t, S.run, S.soft);
  }
  // soft: in the hand, it eases in without a bounce, and its glow is lower (see SNAP_SOFT)
  function paintStamp(c, x, y, size, t, runN, soft) {
    if (t > SNAP_FX.hit) return;
    const pop = soft ? easeOut(clamp(t / 0.3, 0, 1)) : easeOutBack(clamp(t / 0.22, 0, 1)), a = t < 1 ? 1 : 1 - (t - 1) / (SNAP_FX.hit - 1);
    const sc = soft ? 0.82 + 0.18 * pop : 0.55 + 0.45 * pop;
    c.save();
    c.translate(x, y); c.rotate(-0.07); c.scale(sc, sc);
    c.globalAlpha = clamp(a, 0, 1) * Math.min(1, t / (soft ? 0.16 : 0.06));
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `italic 500 ${size}px Fraunces, 'Iowan Old Style', Georgia, serif`;
    const word = 'Perfect', w = c.measureText(word).width;
    const run = runN >= 2 ? `×${runN}` : '', small = Math.round(size * 0.62);
    const ox = run ? -small * 0.9 : 0;
    const g = c.createLinearGradient(0, -size * 0.55, 0, size * 0.5);
    g.addColorStop(0, '#fff6d6'); g.addColorStop(0.5, '#ffd27a'); g.addColorStop(1, '#e09a3c');
    c.lineJoin = 'round';
    c.shadowColor = soft ? 'rgba(255,190,90,0.4)' : 'rgba(255,190,90,0.75)'; c.shadowBlur = size * (soft ? 0.35 : 0.5);
    c.strokeStyle = 'rgba(70,34,8,0.6)'; c.lineWidth = Math.max(2.5, size * 0.11);
    c.strokeText(word, ox, 0);
    c.shadowBlur = 0;
    c.fillStyle = g; c.fillText(word, ox, 0);
    if (run) {
      c.font = `600 ${small}px Fraunces, 'Iowan Old Style', Georgia, serif`;
      c.textAlign = 'left';
      const rx = ox + w / 2 + small * 0.25, ry = size * 0.08;
      c.strokeText(run, rx, ry);
      c.fillStyle = '#fff1cc'; c.fillText(run, rx, ry);
    }
    c.restore();
  }
  // the lesson, the first times: the world slowed and dimmed around the bobber, and a hand tapping
  function snapLesson(S, b, R, age) {
    const fade = Math.min(1, age / 0.18);
    const g = ctx.createRadialGradient(b.x, b.y, R.r0 * 1.2, b.x, b.y, Math.max(W, H) * 0.8);
    g.addColorStop(0, 'rgba(4,8,22,0)'); g.addColorStop(0.4, `rgba(4,8,22,${(0.34 * fade).toFixed(3)})`); g.addColorStop(1, `rgba(4,8,22,${(0.5 * fade).toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const u = clamp(L.m * 0.055, 26, 44), cyc = (age % 0.75) / 0.75;
    const press = cyc > 0.35 && cyc < 0.55 ? Math.sin(((cyc - 0.35) / 0.2) * Math.PI) : 0;
    const tip = { x: b.x + R.r0 * 0.72, y: b.y + R.r0 * 0.5 };
    // the tap it makes, rippling out from the fingertip
    if (cyc > 0.45) {
      const k = (cyc - 0.45) / 0.55;
      ctx.strokeStyle = `rgba(255,240,210,${(0.7 * (1 - k) * fade).toFixed(3)})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(tip.x, tip.y, u * (0.15 + 0.5 * k), u * (0.15 + 0.5 * k) * 0.7, 0, 0, TAU); ctx.stroke();
    }
    drawHand(tip.x + u * 0.12 * (1 - press), tip.y + u * 0.18 * (1 - press), u * (1 - 0.06 * press), -0.45, fade);
  }
  // a hand pointing up, its fingertip at (x, y), size u (see js/snapart.js)
  const drawHand = (x, y, u, rot, a) => SnapArt.hand(ctx, x, y, u, rot, a, DPR);
  /* Heirloom gear's introduction, without a word: the first time you are on the water with an Heirloom
     piece on, a card shows the perfect catch on a loop (painted below) over your three pieces, each lit
     with its Heirloom rank (more lit, more time to snatch the fish). Then, the first bites, the lesson. */
  const SLOT_ICON = {
    rod: '<svg viewBox="0 0 24 24"><path d="M4 20.5L19.5 5"/><circle cx="7.6" cy="16.9" r="2.3"/><path d="M19.5 5v7.5"/><path d="M18.3 13.5h2.4"/></svg>',
    bobber: '<svg viewBox="0 0 24 24"><circle cx="12" cy="14.5" r="5"/><path d="M7 14.5h10"/><path d="M12 9.5V4"/><path d="M5 20.5c2 .9 4.3 1.2 7 1.2s5-.3 7-1.2"/></svg>',
    line: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="13" height="3" rx="1.2"/><rect x="4" y="18" width="13" height="3" rx="1.2"/><path d="M6.2 6v12M14.8 6v12M6.2 9.2l8.6 1.6M6.2 12.4l8.6 1.6M6.2 15.6l8.6-1"/><path d="M14.8 10.8c3 .4 5 2.2 5.4 5.4"/></svg>',
  };
  /* The loop on the card, painted with the lake's own pictures, close up: the water you are fishing (the
     map's living picture of it, and on the GPU water its ripples, the float's dent and the fish's shadow),
     your own rod, line and float in the water's light, the brass medallion at the bite, the gold ring, its
     burst and the "Perfect" stamp, and a fish of this water hauled out of it on the line, wriggling, to
     swing from the rod. A hand shows the tap. The ring closes slower here than on the lake, so it can be
     read. Times are in seconds; places in the picture's own units (VISTA). */
  const HD = { len: 4.9, nib: [0.95, 1.25], bite: 1.6, close: 1.0, tap: 2.22, still: 0.09, fade: 4.2, zoom: 1.7 };
  const HDP = { bob: { x: 566, y: 404 }, base: { x: 196, y: 574 }, tip: { x: 400, y: 268 }, view: { x: 232, y: 178 }, m: 600, mr: 500, hang: 125, rb: 12, fish: 104 };
  const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  let heirDemo = null;
  function heirDemoMake(cv) {
    // a fish of this water, the commonest kind there is
    const loc = locById(save.loc);
    let pool = [];
    for (const r of RARITY_ORDER) { pool = Object.keys(loc.fish[r] || {}).filter(id => FishArt.BOX[id]); if (pool.length) break; }
    return { cv, t0: performance.now(), last: performance.now(), loops: -1, v: null, fish: pool.length ? pool[Math.floor(Math.random() * pool.length)] : null, sparks: [], drops: [] };
  }
  // where everything is at a moment of the loop (t), by the clock (T)
  function heirPose(D, t, T) {
    const B = HDP.bob, rb = HDP.rb, hit = t >= HD.tap, ht = t - HD.tap, yank = Math.max(0, ht - HD.still);
    const P = { B, rb, hit, ht, yank, ripples: [] };
    // rings on the water: the nibbles, the plunge at the bite, the fish torn out of it
    for (const [at, max, life] of [[HD.nib[0], 44, 1.1], [HD.nib[1], 50, 1.1], [HD.bite, 86, 1.3], [HD.tap + HD.still, 118, 1.5]]) {
      for (const d of [0, 0.18]) { const k = (t - at - d) / life; if (k > 0 && k < 1) P.ripples.push({ x: B.x, y: B.y, k, max: max * (1 - d * 1.5) }); }
    }
    if (!hit) {
      // the float riding the swell, nodding at the nibbles, plunging at the bite
      let dip = 0;
      for (const at of HD.nib) { const k = (t - at) / 0.25; if (k > 0 && k < 1) dip += Math.sin(k * Math.PI) * rb * 0.7; }
      if (t > HD.bite) dip = Math.min(1, (t - HD.bite) / 0.12) * rb * 2.6 + Math.sin(T * 30) * rb * 0.2;
      P.bob = { x: B.x, y: B.y + Math.sin(T * 2.2) * rb * 0.08 }; P.dip = dip;
      // the fish's shadow circling in to nose at it, then under it, the bait taken
      const ang = 1.2 + Math.min(t, HD.bite) * 1.5, a = ang + Math.PI / 2, len = 74;
      if (t < HD.bite) {
        const rad = lerp(130, 30, easeInOut(clamp(t / HD.bite, 0, 1)));
        P.shadow = { x: B.x + Math.cos(ang) * rad, y: B.y + 8 + Math.sin(ang) * rad * FSQ, a, len };
      } else P.shadow = { x: B.x - Math.cos(a) * len * 0.32, y: B.y + 8 - Math.sin(a) * len * 0.32 * FSQ, a, len };
      P.shadow.alpha = 0.62 * clamp(t / 0.5, 0, 1);
    }
    // the rod: easy while waiting, bowed at the bite, hauled back and bent hard at the yank, then
    // holding the fish's weight as it swings
    let bend = 0.1 + Math.sin(T * 0.9) * 0.01, swing = 0, spin = 0;
    if (t > HD.bite && !hit) bend = 0.42 + Math.sin(T * 40) * 0.05;
    if (hit) {
      const k = clamp(yank / 0.8, 0, 1);
      bend = ht < HD.still ? 0.5 : lerp(0.66, 0.3, easeOut(k)) + Math.sin(yank * 13) * 0.05 * Math.exp(-yank * 2.5);
      swing = -0.14 * (1 - easeOut(k)); spin = yank * 16 * Math.exp(-yank * 1.2);
    }
    const b = HDP.base, t0 = HDP.tip, dx = t0.x - b.x, dy = t0.y - b.y, len = Math.hypot(dx, dy), ca = Math.cos(swing), sa = Math.sin(swing);
    P.rod = { bend, spin, tip: { x: b.x + dx * ca - dy * sa, y: b.y + dx * sa + dy * ca + bend * len * 0.13 } };
    // the fish: out of the water nose first toward the rod, then swinging below it on the line
    if (hit && ht >= HD.still) {
      const tip = P.rod.tip, k = clamp(yank / 0.8, 0, 1), Lr = HDP.hang, th0 = 0.45;
      let th = th0;
      if (k >= 1) { const s = yank - 0.8; th = th0 * Math.cos(s * 4.2) * Math.exp(-s * 1.3); }
      const hang = { x: tip.x + Math.sin(th) * Lr, y: tip.y + Math.cos(th) * Lr };
      const c = k < 1 ? { x: lerp(B.x, hang.x, easeOut(k)), y: lerp(B.y + 12, hang.y, easeOut(k)) - Math.sin(k * Math.PI) * 100 } : hang;
      // (nose toward the rod: the line pulls it there)
      const ang = Math.atan2(tip.y - c.y, tip.x - c.x), fl = HDP.fish, ux = Math.cos(ang), uy = Math.sin(ang);
      const mouth = { x: c.x + ux * fl * 0.47, y: c.y + uy * fl * 0.47 };
      P.fish = { c, ang, k, mouth, float: { x: mouth.x + ux * 34, y: mouth.y + uy * 34 } };
    }
    return P;
  }
  function heirFrame() {
    const D = heirDemo;
    if (!D) return;
    const cv = D.cv, rc = cv.getBoundingClientRect();
    if (rc.width < 4) return;
    const now = performance.now(), fdt = clamp((now - D.last) / 1000, 0, 0.1);
    D.last = now;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1), pw = Math.round(rc.width * dpr), ph = Math.round(rc.height * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    // the whole picture at this zoom (only the part around the float is shown)
    const vw = Math.round(pw * HD.zoom), vh = Math.round(ph * HD.zoom), k = vw / VISTA.w, U = VISTA;
    const gi = mapGL(), key = `heir|${save.loc}|${vw}x${vh}|${gi ? 'gl' : '2d'}`;
    if (!D.v || D.v.key !== key) { D.v = Scenes.vista(save.loc, VISTA.w, VISTA.h, k, !!gi); D.v.key = key; }
    const v = D.v, T = (now - D.t0) / 1000, n = Math.floor(T / HD.len), t = T - n * HD.len;
    if (n !== D.loops) { D.loops = n; D.sparks = []; D.drops = []; D.hit = false; }
    v.step(fdt, T);
    const P = heirPose(D, t, T), V = HDP.view, x = cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (gi) {
      gi.resize(vw, vh);
      if (!gi.use(key)) gi.setScene(v.bg, v.mask, v.meta(), key);
      const S = P.shadow;
      gi.render({
        t: T, calm: UIFX.reduced(), dyn: v.dyn(T),
        ripples: P.ripples.map(r => [r.x / U.w, r.y / U.h, r.k, r.max / U.h]),
        bob: P.bob ? [P.bob.x / U.w, (P.bob.y + P.rb * 0.3) / U.h, 1, (P.rb * 1.5) / U.h] : [0, 0, 0, 0],
        fish: S ? [[S.x / U.w, S.y / U.h, S.len / U.h, S.a]] : [], fishB: S ? [[S.alpha, T * 9, 0.4, 0.5]] : [],
      });
      x.drawImage(gi.canvas, Math.round(V.x * k), Math.round(V.y * k), pw, ph, 0, 0, pw, ph);
    }
    x.setTransform(k, 0, 0, k, -V.x * k, -V.y * k);
    if (!gi) {
      v.back(x, T);
      // (the 2D water: its rings and the shadow drawn on it)
      x.lineWidth = 1.3;
      for (const r of P.ripples) {
        const rad = r.max * easeOut(r.k);
        x.strokeStyle = `rgba(255,255,255,${(0.45 * (1 - r.k)).toFixed(3)})`;
        x.beginPath(); x.ellipse(r.x, r.y, rad, rad * 0.3, 0, 0, TAU); x.stroke();
      }
      if (P.shadow) paintShadow(x, P.shadow.x, P.shadow.y, P.shadow.a, P.shadow.len, P.shadow.alpha, T * 9, 0.5);
    }
    v.front(x, T);
    heirPaint(x, D, P, t, T, k, fdt);
  }
  function heirPaint(x, D, P, t, T, k, fdt) {
    const B = P.B, rb = P.rb, m = HDP.m, bobId = save.equip.bobber, lineId = save.equip.line, tip = P.rod.tip;
    const top = ((Gear.BOB[bobId] || {}).top || 2) * rb, refl = (Scenes.palette(save.loc) || {}).refl ?? 0.5;
    const line = (a, b, sag) => Gear.paintLine(x, lineId, a, b, sag, m, T, { light: lit, sway: Math.sin(T * 0.7) * m * 0.006, worn: worn('lines') });
    const float = (fx, fy, inWater, dip) => Gear.bobberFX(x, bobId, fx, fy, rb, T, { inWater, dip, light: lit, dpr: k, refl, worn: worn('bobbers') });
    if (!P.hit) {
      // the line down to the float, slack while it waits and drawn down with it at the bite
      line(tip, { x: P.bob.x, y: P.bob.y - (t > HD.bite ? -P.dip * 0.4 : top - P.dip * 0.5) }, t > HD.bite ? 0 : m * 0.05);
      float(P.bob.x, P.bob.y, true, P.dip);
    } else if (!P.fish) {
      // the beat of stillness as the line cracks taut
      line(tip, { x: B.x + Math.sin(T * 53) * 0.8, y: B.y }, 0);
    } else {
      const F = P.fish;
      if (!D.hit) {
        D.hit = true;
        // water thrown up where it comes out
        for (let i = 0; i < 22; i++) D.drops.push({ x: B.x + rand(-10, 10), y: B.y, vx: rand(-230, 200), vy: -rand(240, 520), r: rand(1.2, 2.6) });
      }
      // dripping as it flies
      if (F.k < 1 && Math.random() < fdt * 40) D.drops.push({ x: F.c.x + rand(-14, 14), y: F.c.y + rand(-8, 8), vx: rand(-30, 30), vy: rand(0, 60), r: rand(0.9, 1.8) });
      // white water where it breaks the surface
      if (F.k < 0.4) {
        const a = 1 - F.k / 0.4;
        x.fillStyle = `rgba(240,250,255,${(0.6 * a).toFixed(3)})`;
        x.beginPath(); x.ellipse(B.x, B.y + 2, 26 + 30 * F.k, 7 + 6 * F.k, 0, 0, TAU); x.fill();
      }
      // the line to the float, the leader down to its mouth, and the fish, wet and wriggling
      line(tip, { x: F.float.x, y: F.float.y - top }, 0);
      float(F.float.x, F.float.y, false, 0);
      x.strokeStyle = 'rgba(230,240,245,0.55)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(F.float.x, F.float.y + rb * 0.8); x.lineTo(F.mouth.x, F.mouth.y); x.stroke();
      if (D.fish) {
        x.save();
        // (still coming out, nothing below the surface is seen)
        if (F.k < 0.3) { x.beginPath(); x.rect(B.x - 200, B.y - 400, 400, 402); x.clip(); }
        x.translate(F.c.x, F.c.y); x.rotate(F.ang);
        const wr = F.k < 1 ? 0.3 : 0.12 + 0.18 * Math.max(0, Math.sin(T * 2.4));
        paintFish(x, D.fish, T, artScale(D.fish, HDP.fish, HDP.fish * 0.7, 1), lightFor(lit, F.ang, 1),
          { curl: Math.sin(T * 7) * wr, amp: wr * 0.8, wave: T * 16 }, { gloss: 1.8, shine: 0.75 });
        x.restore();
      }
    }
    Gear.paintRod(x, save.equip.rod, HDP.base, tip, P.rod.bend, T, HDP.mr, P.rod.spin, { light: lit, line: lineId, worn: worn('rods'), lineWorn: worn('lines') });
    // the brass medallion springing up over the float at the bite, until the tap
    if (t > HD.bite && !P.hit) {
      const age = t - HD.bite, r0 = Math.max(15, m * 0.027), kk = clamp(age / BITE.pop, 0, 1);
      const y = B.y - m * 0.1 + (1 - easeOut(kk)) * r0 * 0.5 + Math.sin(age * 7.5) * r0 * 0.04;
      paintBiteMark(B.x, y, r0 * easeOutBack(kk), -0.2 * Math.cos(age * 17) * Math.exp(-age * 7), 1, age, 0, x, k);
    }
    // the ring closing on the float; at the tap, the burst and the stamp
    const s = 0.8, r0 = Math.max(42, m * 0.15) * (0.65 + 0.35 * s), rt = Math.max(9, rb * 1.5);
    const R = kk => ({ k: kk, r: lerp(r0, rt, kk), r0, rt });
    if (t > HD.bite && !P.hit) paintSnapOpen(x, B, R(clamp((t - HD.bite) / HD.close, 0, 1)), t - HD.bite, s);
    if (P.hit) {
      const Rh = R(clamp((HD.tap - HD.bite) / HD.close, 0, 1));
      if (!D.sparks.length && P.ht < 0.1) {
        D.sparks = snapSparks(B, Rh.r, s, m, snapSoft() ? SNAP_SOFT.sparks : 18);
        if (D.loops === 0 && !$('#m-heir').hidden) Sound.play('snap', 1);
      }
      if (P.ht < SNAP_FX.hit) {
        // (gently on a touch screen, as the lake itself does it there)
        const soft = snapSoft();
        paintSnapHit(x, B, Rh, P.ht, s, D.sparks, fdt, m, soft);
        paintStamp(x, B.x + m * 0.12, B.y - m * 0.12 - m * 0.035 * P.ht, Math.round(m * 0.058), P.ht, 1, soft);
      }
    }
    // water in the air
    x.fillStyle = 'rgba(228,242,255,0.85)';
    for (const d of D.drops) {
      d.vy += 900 * fdt; d.x += d.vx * fdt; d.y += d.vy * fdt;
      if (d.vy > 0 && d.y > B.y + 4) continue;
      x.beginPath(); x.arc(d.x, d.y, d.r, 0, TAU); x.fill();
    }
    D.drops = D.drops.filter(d => !(d.vy > 0 && d.y > B.y + 4));
    // the hand: comes in as the ring opens, taps as it closes
    if (t > HD.bite - 0.1 && t < HD.tap + 0.7) {
      const u = 54, inK = easeOut(clamp((t - HD.bite + 0.1) / 0.3, 0, 1)), out = clamp((t - HD.tap - 0.35) / 0.35, 0, 1);
      const press = Math.exp(-Math.pow((t - HD.tap + 0.02) / 0.06, 2));
      const fx = B.x + r0 * 0.72, fy = B.y + r0 * 0.46;
      if (P.hit) {
        const kk = clamp(P.ht / 0.45, 0, 1);
        x.strokeStyle = `rgba(255,240,210,${(0.75 * (1 - kk)).toFixed(3)})`; x.lineWidth = 1.6;
        x.beginPath(); x.ellipse(fx, fy, u * (0.12 + 0.5 * kk), u * (0.12 + 0.5 * kk) * 0.7, 0, 0, TAU); x.stroke();
      }
      SnapArt.hand(x, fx + u * (0.5 * (1 - inK) + 0.1 * (1 - press)), fy + u * (0.6 * (1 - inK) + 0.16 * (1 - press)), u * (1 - 0.06 * press), -0.45, inK * (1 - out), k);
    }
    // a dusk veil falls at the end of each loop and lifts at the start of the next
    const veil = t > HD.fade ? clamp((t - HD.fade) / 0.4, 0, 1) : clamp(1 - t / 0.35, 0, 1);
    if (veil > 0) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = `rgba(10,16,30,${(veil * 0.85).toFixed(3)})`; x.fillRect(0, 0, x.canvas.width, x.canvas.height);
    }
  }
  function openHeirIntro() {
    const st = snapState();
    st.shown = 1; persist();
    const pieces = { rod: Gear.ROD[save.equip.rod], bobber: Gear.BOB[save.equip.bobber], line: Gear.LINE[save.equip.line] };
    $('#hc-slots').innerHTML = ['rod', 'bobber', 'line'].map(k => {
      const g = pieces[k], n = g && g.heir ? g.tier - 5 : 0;
      return `<span class="hc-slot${n ? ' on' : ''}"><i>${SLOT_ICON[k]}</i><span class="hc-pips">${[1, 2, 3].map(i => `<b${i <= n ? ' class="f"' : ''}></b>`).join('')}</span></span>`;
    }).join('');
    openModal('#m-heir');
    Sound.play('open');
    heirDemo = heirDemoMake($('#m-heir .hc-demo'));
  }
  $('#heir-go').addEventListener('click', () => closeModal('#m-heir'));
  // (waits for a quiet moment on the water: no menu open, a little after the last one closed, never mid-cast)
  function heirIntroDue(rdt) {
    if ((save.snap && (save.snap.shown || save.snap.off)) || G.phase !== 'idle' || G.rt < 3 || !heirRungs() || Tank.isOpen || mapView.open || modalOpen() || (window.Splash && !Splash.done)) { G.heirWait = 0; return; }
    G.heirWait = (G.heirWait || 0) + rdt;
    if (G.heirWait > 0.8) { G.heirWait = 0; openHeirIntro(); }
  }
  // the bobber settles with Heirloom gear on: a ring of gold spreads from it for each piece (ready to snatch)
  function drawArm() {
    const A = G.armFx, age = G.t - A.at;
    if (age > 1.2 || G.phase !== 'waiting') { G.armFx = null; return; }
    const b = bobPos(), s = persp(b.y);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < A.n; i++) {
      const t = age - 0.1 - i * 0.14;
      if (t < 0) continue;
      const k = clamp(t / 0.85, 0, 1), r = lerp(bobR() * s * 1.3, L.m * 0.1 * (0.65 + 0.35 * s), easeOut(k));
      ctx.strokeStyle = `rgba(255,214,130,${(0.5 * Math.pow(1 - k, 1.5)).toFixed(3)})`; ctx.lineWidth = 0.6 + 1.6 * (1 - k);
      ctx.beginPath(); ctx.ellipse(b.x, b.y, r, r * SNAP_SQ, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  /* The bite mark: a brass medallion with an engraved "!". It springs up over the float with a shock ring
     and a burst of light, swings and settles, catches the light once, then flies in an arc down into the
     meter's ring as the meter arrives, where the ring's fish takes its place. */
  const BITE = { pop: 0.2, fly0: 0.42, fly1: 0.74 };
  function ringCenter() {
    const r = ui.ring.getBoundingClientRect();
    return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: W / 2, y: H * 0.85 };
  }
  function drawBiteMark() {
    const B = G.biteFx, age = G.t - B.t0;
    const r0 = Math.max(15, L.m * 0.027);
    if (G.phase === 'bite' || !B.home) { const b = bobPos(); B.home = { x: b.x, y: b.y - L.m * 0.1 }; }
    let x = B.home.x, y = B.home.y, s = 1, rot = 0, alpha = 1, fly = 0;
    // (a perfect catch made in the hand: it fades where it is, swelling a touch, rather than vanishing)
    if (B.fade != null) {
      const f = (performance.now() - B.fade) / 140; // (in real time: the moment's beat of stillness doesn't hold it)
      if (f >= 1) { G.biteFx = null; return; }
      alpha = 1 - easeOut(f); s = 1 + 0.12 * f;
    }
    if (age < BITE.fly0 || B.fade != null) {
      const k = clamp(age / BITE.pop, 0, 1);
      s *= easeOutBack(k);
      rot = -0.2 * Math.cos(age * 17) * Math.exp(-age * 7);
      y += (1 - easeOut(k)) * r0 * 0.5 + Math.sin(age * 7.5) * r0 * 0.04;
    } else {
      if (!B.fly) B.fly = { from: { x, y }, to: ringCenter() };
      const k = clamp((age - BITE.fly0) / (BITE.fly1 - BITE.fly0), 0, 1);
      if (k >= 1) { G.biteFx = null; ringWave(0.55); Sound.play('meterSet'); return; }
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const F = B.fly.from, T = B.fly.to, C = { x: lerp(F.x, T.x, 0.3), y: Math.min(F.y, T.y) - L.m * 0.1 };
      x = (1 - e) * (1 - e) * F.x + 2 * (1 - e) * e * C.x + e * e * T.x;
      y = (1 - e) * (1 - e) * F.y + 2 * (1 - e) * e * C.y + e * e * T.y;
      s = lerp(1, 0.4, e);
      rot = Math.sign(T.x - F.x || 1) * 0.5 * Math.sin(e * Math.PI);
      alpha = k > 0.8 ? 1 - (k - 0.8) / 0.2 * 0.75 : 1;
      fly = 1;
      B.trail.push({ x, y, t: G.t });
    }
    // a wake of sparkles behind it in flight
    if (B.trail.length) {
      B.trail = B.trail.filter(p => G.t - p.t < 0.18);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of B.trail) {
        const a = 1 - (G.t - p.t) / 0.18;
        ctx.fillStyle = `rgba(255,226,150,${(a * 0.4).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, r0 * 0.22 * a + 1, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    paintBiteMark(x, y, r0 * s, rot, alpha, age, fly);
  }
  function paintBiteMark(x, y, r, rot, alpha, age, fly, cx = ctx, dpr = DPR) {
    const ctx = cx; // (the lake's canvas, or the introduction's)
    if (r < 0.5) return;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    // glow behind it, gently pulsing
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.8 + 0.2 * Math.sin(age * 10);
    const halo = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
    halo.addColorStop(0, `rgba(255,218,140,${(0.2 * pulse * (1 - 0.6 * fly)).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255,218,140,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, TAU); ctx.fill();
    // the burst as it springs up: rays of light, and a shock ring
    if (age < 0.42 && !fly) {
      const ra = Math.pow(1 - age / 0.42, 1.6) * 0.42, len = 0.3 + 0.75 * easeOut(clamp(age / 0.3, 0, 1));
      ctx.fillStyle = `rgba(255,240,205,${ra.toFixed(3)})`;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2 + age * 0.6, l = len * (i % 2 ? 0.6 : 1), w = 0.04;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - w) * r * 1.12, Math.sin(a - w) * r * 1.12);
        ctx.lineTo(Math.cos(a) * r * (1.12 + l), Math.sin(a) * r * (1.12 + l));
        ctx.lineTo(Math.cos(a + w) * r * 1.12, Math.sin(a + w) * r * 1.12);
        ctx.fill();
      }
    }
    if (age < 0.42 && !fly) {
      const e = easeOut(age / 0.42);
      ctx.strokeStyle = `rgba(255,242,210,${(0.45 * (1 - e)).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, r * 0.1 * (1 - e));
      ctx.beginPath(); ctx.arc(0, 0, r * (1 + 1.6 * e), 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // the medallion: polished brass, a darker rim, a bevel catching the light
    ctx.save();
    ctx.shadowColor = 'rgba(12,8,0,0.28)'; ctx.shadowBlur = r * 0.5 * dpr; ctx.shadowOffsetY = r * 0.12 * dpr;
    const body = ctx.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.05, 0, 0, r);
    body.addColorStop(0, '#fcf5e2'); body.addColorStop(0.24, '#f3e2b6'); body.addColorStop(0.6, '#e0c07c');
    body.addColorStop(0.87, '#c09852'); body.addColorStop(1, '#977238');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.lineWidth = r * 0.07; ctx.strokeStyle = 'rgba(120,84,32,0.5)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.955, 0, TAU); ctx.stroke();
    ctx.lineWidth = r * 0.05;
    ctx.strokeStyle = 'rgba(255,250,228,0.6)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = 'rgba(96,64,20,0.3)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    // the "!": a tapered stroke and a dot, engraved (a light edge under the dark cut)
    const glyph = () => {
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, -r * 0.55);
      ctx.quadraticCurveTo(0, -r * 0.67, r * 0.14, -r * 0.55);
      ctx.lineTo(r * 0.06, r * 0.14);
      ctx.quadraticCurveTo(0, r * 0.21, -r * 0.06, r * 0.14);
      ctx.closePath();
      ctx.moveTo(r * 0.11, r * 0.4);
      ctx.arc(0, r * 0.4, r * 0.11, 0, TAU);
    };
    ctx.save();
    ctx.translate(0, r * 0.04); glyph(); ctx.fillStyle = 'rgba(255,246,218,0.5)'; ctx.fill();
    ctx.restore();
    glyph(); ctx.fillStyle = '#4a3214'; ctx.fill();
    // light sweeping across it once, just after it lands in place
    if (age > 0.14 && age < 0.48 && !fly) {
      const k = (age - 0.14) / 0.34;
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, TAU); ctx.clip();
      ctx.rotate(0.55);
      const sx = lerp(-1.7, 1.7, easeOut(k)) * r;
      const sh = ctx.createLinearGradient(sx - r * 0.35, 0, sx + r * 0.35, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,245,0.42)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(sx - r * 0.35, -r * 1.5, r * 0.7, r * 3);
      ctx.restore();
    }
    // three small twinkles circling it
    if (!fly) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const a = 0.9 + i * 2.1 + age * 1.3, tw = Math.max(0, Math.sin(age * 13 + i * 2.2)), sz = r * 0.12 * tw * clamp(age / 0.2, 0, 1);
        if (sz < 0.3) continue;
        const px = Math.cos(a) * r * 1.6, py = Math.sin(a) * r * 1.6;
        ctx.fillStyle = `rgba(255,246,220,${(0.6 * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(px, py - sz); ctx.quadraticCurveTo(px, py, px + sz, py); ctx.quadraticCurveTo(px, py, px, py + sz);
        ctx.quadraticCurveTo(px, py, px - sz, py); ctx.quadraticCurveTo(px, py, px, py - sz);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* ================= Interface ================= */
  function setPrompt(text) {
    ui.prompt.textContent = text;
    ui.prompt.classList.toggle('empty', !text);
  }

  function updateReelUI(dt = 0) {
    const R = G.reel;
    if (!R) return;
    ui.band.style.left = ((R.band.x - R.band.w / 2) * 100).toFixed(3) + '%';
    ui.band.style.width = (R.band.w * 100).toFixed(3) + '%';
    ui.marker.style.left = (R.fish.shown * 100).toFixed(3) + '%';
    markerFx(R, dt);
    const p = clamp(R.progress, 0, 1);
    setRingFill(p * enterFill());
    ui.reel.classList.toggle('in', R.inBand);
    ui.reel.classList.toggle('danger', !R.inBand && R.progress < REEL_ESCAPE + 0.09);
    if (R.fx) ringFx(R, p, dt);
  }
  /* A tiring line shows: an ember glow creeps into the meter as the strain builds (full at three times the
     usual drain) and eases away when the ring reaches a new high. The first time in a fight, a short note
     says what is happening and how to ease it. */
  function lineStrain(R, dt) {
    // shows clearly from the moment it starts (a third), then builds to full at three times the usual drain
    const target = R.strain > 0 ? 0.35 + 0.65 * clamp(R.strain / 2, 0, 1) : 0;
    R.strainShown += (target - R.strainShown) * (1 - Math.exp(-dt * (target > R.strainShown ? 3 : 6)));
    ui.reel.style.setProperty('--strain', R.strainShown.toFixed(3));
    ui.reel.classList.toggle('straining', R.strainShown > 0.02);
    if (R.strain > 0 && !R.toldStrain) {
      R.toldStrain = true;
      toast('Your line is tiring! Push the ring higher to ease it.', '#ff9a6a', 4200);
    }
  }
  function setRingFill(p) {
    ui.ringFill.style.strokeDashoffset = (RING_C * (1 - p)).toFixed(2);
    // the head of the fill: bright while it grows, an ember while it drains
    const a = (p * 360 - 90) * Math.PI / 180;
    ui.ringHead.setAttribute('cx', (60 + 50 * Math.cos(a)).toFixed(2));
    ui.ringHead.setAttribute('cy', (60 + 50 * Math.sin(a)).toFixed(2));
  }

  /* The gold line is the fish, and it should feel alive. It leaves a short wake when it darts, leans
     against its own acceleration and swings back past upright as it brakes, and a hard kick sends a ripple
     out from where it pushed off. When it holds still its beads breathe. Kept inside your band it warms:
     brighter, with a glow round it and sparks drifting off, building over half a second or so; once it
     slips out it cools back to plain gold within a third of a second. All of it comes from how the line
     actually moves, so a harder fish simply looks livelier and nothing gives its rarity away. */
  function markerFx(R, dt) {
    const M = R.mk || (R.mk = { prev: R.fish.shown, vs: 0, pv: 0, as: 0, sk: 0, skv: 0, heat: 0, armed: true, cool: 0, spark: 0, flash: 0, t: 0, live: 0, w: ui.track.clientWidth || 480 });
    if (dt <= 0) return;
    M.t += dt;
    const x = R.fish.shown, raw = (x - M.prev) / dt;
    M.prev = x;
    // speed and acceleration along the slider (slider widths per second), lightly smoothed
    M.vs += (raw - M.vs) * (1 - Math.exp(-dt / 0.045));
    const acc = (M.vs - M.pv) / dt;
    M.pv = M.vs;
    M.as += (acc - M.as) * (1 - Math.exp(-dt / 0.05));
    const sp = Math.abs(M.vs), left = (x * 100).toFixed(3) + '%';
    // warmth builds while it is in the band and drains quickly once it isn't
    M.heat = R.inBand ? Math.min(1, M.heat + dt * 1.6) : M.heat * Math.exp(-dt / 0.12);
    // a hard kick (common fish almost never; the rarest often): a flare, and a ripple where it pushed off
    const ka = Math.abs(M.as);
    M.cool -= dt;
    if (M.armed && ka > 2.8 && M.cool <= 0) {
      M.armed = false; M.cool = 0.3; M.flash = Math.min(1, 0.4 + ka / 8);
      markerKick(left, Math.min(1, ka / 6));
      buzz('kick');
    } else if (ka < 1.5) M.armed = true;
    M.flash *= Math.exp(-dt / 0.16);
    // the lean: a damped spring pushed by the acceleration, so it lags, then swings past upright and settles
    const n = Math.min(20, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) { M.skv += (-M.sk * 260 - M.skv * 16 - M.as * 440) * h; M.sk += M.skv * h; }
    const sk = clamp(M.sk, -12, 12);
    const breathe = 1 + 0.07 * Math.sin(M.t * 5.2) * Math.max(0, 1 - sp / 0.35);
    const mk = ui.marker.style;
    mk.transform = Math.abs(sk) > 0.05 ? `skewX(${sk.toFixed(2)}deg)` : '';
    mk.setProperty('--heat', M.heat.toFixed(3));
    mk.setProperty('--flash', M.flash.toFixed(3));
    mk.setProperty('--bs', (breathe * (1 + 0.22 * M.heat + 0.25 * M.flash)).toFixed(3));
    // the wake: about the stretch of slider crossed in the last 70 ms, fading out behind it (it is also the
    // line's motion blur: a thin line darting several pixels a frame without it reads as a jumpy strobe)
    const tr = ui.mkTrail.style, len = Math.min(72, sp * M.w * 0.07);
    tr.left = left;
    tr.width = `${len.toFixed(1)}px`;
    tr.opacity = (clamp((sp - 0.1) / 0.8, 0, 1) * (0.7 + 0.3 * M.heat)).toFixed(3);
    tr.transform = `scaleX(${M.vs > 0 ? -1 : 1})`;
    const au = ui.mkAura.style;
    au.left = left;
    au.opacity = (M.heat * 0.85).toFixed(3);
    au.transform = `scale(${(0.82 + 0.18 * M.heat + 0.05 * Math.sin(M.t * 6)).toFixed(3)})`;
    if (R.inBand) {
      M.spark += dt * 5 * Math.pow(M.heat, 1.5);
      while (M.spark >= 1) { M.spark -= 1; markerSpark(M, x); }
    }
  }
  function markerSpark(M, x) {
    if (M.live > 14) return;
    const el = document.createElement('i'), back = -Math.sign(M.vs) * Math.min(10, Math.abs(M.vs) * 9);
    el.className = 'mk-spark';
    el.style.left = `${(x * 100).toFixed(2)}%`;
    el.style.top = `${rand(26, 74).toFixed(1)}%`;
    el.style.setProperty('--dx', `${(rand(-6, 6) + back).toFixed(1)}px`);
    el.style.setProperty('--dy', `${(-rand(10, 24)).toFixed(1)}px`);
    el.style.setProperty('--d', `${rand(0.6, 1).toFixed(2)}s`);
    M.live++;
    const done = () => { if (el.parentNode) { el.remove(); M.live--; } };
    el.addEventListener('animationend', done);
    setTimeout(done, 1200);
    ui.track.appendChild(el);
  }
  /* each step the ring fills, a soft pulse of light from the line: the same beat as the ring's bloom and chime */
  function markerPulse(k) {
    if (!G.reel) return;
    const el = document.createElement('i');
    el.className = 'mk-pulse';
    el.style.left = `${(G.reel.fish.shown * 100).toFixed(2)}%`;
    el.style.setProperty('--o', (0.55 + 0.4 * k).toFixed(2));
    const done = () => el.remove();
    el.addEventListener('animationend', done);
    setTimeout(done, 900);
    ui.track.insertBefore(el, ui.marker);
  }
  function markerKick(left, o) {
    const el = document.createElement('i');
    el.className = 'mk-kick';
    el.style.left = left;
    el.style.setProperty('--o', (0.35 + 0.45 * o).toFixed(2));
    const done = () => el.remove();
    el.addEventListener('animationend', done);
    setTimeout(done, 800);
    ui.track.insertBefore(el, ui.marker);
  }
  function resetMarker() {
    ui.track.querySelectorAll('.mk-spark, .mk-kick, .mk-pulse').forEach(e => e.remove());
    ui.marker.style.transform = '';
    for (const k of ['--heat', '--flash', '--bs']) ui.marker.style.removeProperty(k);
    ui.mkTrail.style.opacity = '0';
    ui.mkAura.style.opacity = '0';
  }

  /* The ring is meant to be read from the corner of the eye. It blooms on every note of the harp (the same
     steps the sound climbs), from about 7% early on to about 17% near full, and sends a ripple out each
     time; it glows more as it fills; and as it drains toward the red mark it fidgets, then shakes, then
     thumps with the heartbeat. A damped spring carries the blooms so they bounce rather than snap. */
  function ringFx(R, p, dt) {
    const F = R.fx;
    F.t += dt;
    const step = Math.floor(p / 0.07);
    if (R.inBand && step > F.step) {
      const k = 0.3 + 0.7 * Math.pow(p, 1.4);
      if (F.step >= 0) { F.v += 0.5 + 4.5 * Math.pow(k, 1.5); F.flash = Math.max(F.flash, 0.45 + 0.55 * k); ringWave(k); markerPulse(k); }
      F.step = step;
    } else if (step < F.step - 1) F.step = step + 1;
    // danger: how close the ring is to letting the fish go (the heartbeat starts at the same point as the sound's)
    const near = R.inBand ? 0 : clamp(1 - (R.progress - REEL_ESCAPE) / 0.24, 0, 1);
    F.d += (near - F.d) * (1 - Math.exp(-dt * (near > F.d ? 6 : 3)));
    const beatOn = !R.inBand && clamp(1 - (R.progress - REEL_ESCAPE) / 0.18, 0, 1) > 0.55;
    F.beat -= dt;
    if (beatOn && F.beat <= 0) { F.v -= 1.5; F.beat = 0.85; buzz('beat'); }
    else if (!beatOn) F.beat = Math.min(F.beat, 0.2);
    // the spring: rests a touch smaller while draining, breathes when nearly full
    const rest = 1 - (R.inBand ? 0 : 0.03) + (R.inBand && p > 0.75 ? 0.012 * Math.sin(F.t * 9) * (p - 0.75) * 4 : 0);
    // integrated in fixed small steps so the bloom is the same size at any frame rate
    const n = Math.min(40, Math.ceil(dt * 240)), h = n ? dt / n : 0;
    for (let i = 0; i < n; i++) { F.v += ((rest - F.s) * 180 - F.v * 14) * h; F.s += F.v * h; }
    F.flash *= Math.exp(-dt * 4.5);
    const fill = R.inBand ? p * p : p * p * 0.35;
    ui.ring.style.setProperty('--glow', Math.min(1.4, 0.1 + 0.55 * fill + F.flash).toFixed(3));
    ui.ring.style.setProperty('--halo', Math.min(1, 0.6 * Math.pow(p, 2.2) * (R.inBand ? 1 : 0.35) + 0.7 * F.flash).toFixed(3));
    ui.ring.classList.toggle('draining', !R.inBand);
    // fidget, then shake: two out-of-step wobbles so it never looks mechanical
    const sh = Math.pow(F.d, 1.4), t = F.t;
    const x = sh * 5.5 * (Math.sin(t * 41) * 0.6 + Math.sin(t * 67 + 1.3) * 0.4);
    const y = sh * 3.4 * (Math.sin(t * 53 + 0.7) * 0.6 + Math.sin(t * 79 + 2.1) * 0.4);
    const rot = sh * 8 * Math.sin(t * 29 + 0.4) + F.d * 1.5 * Math.sin(t * 11);
    ui.ring.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${F.s.toFixed(4)})`;
  }

  /* A ripple of light that leaves the ring on each note; k (0–1) is how far along the catch is. */
  function ringWave(k, big) {
    const w = document.createElement('i');
    w.className = 'ring-wave' + (big ? ' big' : '');
    w.style.setProperty('--k', k.toFixed(3));
    w.addEventListener('animationend', () => w.remove());
    ui.ring.appendChild(w);
  }

  /* Take the reel away with a flourish: a burst when the fish is landed, a slump when it escapes. */
  function hideReel(kind) {
    clearTimeout(G.reelHideT);
    ui.reel.classList.add(kind);
    if (kind === 'won') { ringWave(1, true); ringWave(1); }
    G.reelHideT = setTimeout(() => { ui.reel.hidden = true; ui.reel.classList.remove('won', 'lost'); ui.ring.style.transform = ''; }, 560);
  }

  function updateHUD() {
    const loc = locById(save.loc), L2 = lvl();
    ui.placeName.textContent = loc.name;
    ui.placeTime.textContent = loc.time;
    ui.lvl.textContent = L2.level;
    ui.xpFill.style.width = (L2.into / L2.need * 100).toFixed(1) + '%';
    ui.xpText.textContent = `${fmt(L2.into)} / ${fmt(L2.need)} XP`;
    ui.sound.setAttribute('aria-checked', save.sound ? 'true' : 'false');
    ui.sound.classList.toggle('muted', !save.sound);
    const sl = ui.sound.querySelector('.wi-label');
    if (sl) sl.textContent = save.sound ? 'Sound on' : 'Sound off';
    ui.pearls.textContent = fmt(save.pearls);
    ui.pearlBtn.setAttribute('aria-label', `${fmt(save.pearls)} Moonpearls. Open the market`);
    const cap = netCap(), used = netUsed();
    ui.netCount.textContent = `${used}/${cap}`;
    ui.netBtn.classList.toggle('full', used >= cap);
    // (a gift from a friend waiting in the aquarium's gift box glows like a Moonlily's news)
    const pend = Tank.pending(), lily = pend.lilies + pend.young + (pend.gifts || 0) + (pend.waiting || 0);
    ui.tankDot.hidden = !pend.pearls && !pend.hearts && !lily;
    ui.tankDot.classList.toggle('heart', !!pend.hearts);
    ui.tankDot.classList.toggle('full', !pend.hearts && pend.full);
    ui.tankDot.classList.toggle('lily', !!lily);
    // a waiting notification glows softly behind its button: lilac for a Moonlily closed or young
    // waiting, pink for new mates, gold for a full sand, moonlight for pearls
    glow(ui.netBtn, lily ? 'lily' : pend.hearts ? 'mates' : pend.full ? 'full' : pend.pearls ? 'pearls' : null);
    ui.netBtn.setAttribute('aria-label', `Your ${save.netTier ? 'aquariums' : 'aquarium'}: ${used} of ${cap} fish${used >= cap ? ', full' : ''}${pend.full ? `. ${fmt(pend.value)} Moonpearls are waiting and the sand is full` : pend.pearls ? `. ${fmt(pend.value)} Moonpearls are waiting` : ''}`);
    const bait = activeBait();
    const stocked = BAIT_ORDER.reduce((a, id) => a + (save.bait[id] || 0), 0);
    ui.baitLabel.textContent = bait ? `${BAITS[bait].name} ×${save.bait[bait]}` : stocked ? 'Add bait' : 'No bait';
    ui.baitDot.style.background = bait ? BAITS[bait].color : 'transparent';
    ui.baitBtn.classList.toggle('baited', !!bait);
  }

  function flashWallet() {
    updateHUD();
    bump(ui.pearlBtn);
    ui.pearlBtn.classList.remove('flash');
    void ui.pearlBtn.offsetWidth;
    ui.pearlBtn.classList.add('flash');
  }

  // the splash is still up (see index.html): wait for it, so the toast is seen
  const splashing = () => !!(window.Splash && !Splash.done);
  // A message lands like a float cast on still water (index.html, toasts), above every menu and the
  // aquarium. The same words again while they are still up give that one a tug and a little longer,
  // rather than stacking a copy; past three at once, the oldest is drawn under early to make room.
  const TOASTS_MAX = 3;
  let toastsBusy = false;
  // the porthole at a message's head: night water with a float on it (cap in the message's colour)
  const TOAST_WELL = '<span class="tst-well" aria-hidden="true"><i class="tst-ripple"></i><i class="tst-ripple"></i>'
    + '<svg class="tst-bob" viewBox="0 0 14 30"><path d="M7 3v8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
    + '<circle cx="7" cy="2.4" r="1.7" fill="#fff"/><circle cx="7" cy="2.4" r="2.6" fill="currentColor" opacity=".45"/>'
    + '<path d="M1 17a6 6 0 0 1 12 0z" fill="currentColor"/><path d="M1 17c0 3.6 2.8 6 6 7.4c3.2-1.4 6-3.8 6-7.4z" fill="#f4efe3"/>'
    + '<path d="M7 24.4v4" stroke="#f4efe3" stroke-width="1.3" stroke-linecap="round"/>'
    + '<path d="M1.2 17h11.6" stroke="rgba(8,18,28,.5)" stroke-width="1"/><ellipse cx="4.6" cy="14" rx="1.3" ry="1.6" fill="#fff" opacity=".7"/></svg></span>';
  const calm = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  // a message that leads somewhere ends in a small chevron
  const TOAST_GO = '<span class="tst-go" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M4.4 2.6 7.8 6l-3.4 3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  // what a screen reader hears it opens
  const GO_WORDS = { tank: 'your aquarium', tanks: 'your aquarium', gifts: 'your gift box', shop: 'the Market', map: 'the map', journal: 'the journal',
    book: 'the scrapbook', cloud: 'the cloud', settings: 'Settings', lodge: "the Anglers' Lodge", market: 'the Lodge Marketplace' };
  // opt.btn: a button on the message ({ label, aria, run }): pressed, run() is done, and the words it gives
  // back (if any) take the message's place for a moment before it goes.
  // opt.go: where the message leads (goTo): tapped, it opens that place, and is drawn under. While a fish
  // is on the line no message takes a tap (the layer is .busy): every tap goes to the fight.
  function toast(text, color, ms = 3400, opt = null) {
    if (splashing()) { Splash.after(() => toast(text, color, ms, opt)); return; }
    const box = ui.toasts, up = [...box.children].filter(t => !t.classList.contains('out'));
    const same = up.find(t => t._text === text);
    if (same) {
      clearTimeout(same._t); same._t = setTimeout(() => sinkToast(same), ms);
      same.classList.remove('nudge'); void same.offsetWidth; same.classList.add('nudge');
      return;
    }
    const el = document.createElement('div');
    el.className = 'toast'; el._text = text;
    if (color) el.style.setProperty('--tc', color);
    const btn = opt && opt.btn, go = opt && opt.go;
    el.innerHTML = `<i class="tst-ring" aria-hidden="true"></i><i class="tst-ring" aria-hidden="true"></i><div class="tst-slab">${TOAST_WELL}<span class="tst-text"></span>${go && !btn ? TOAST_GO : ''}${btn ? '<button type="button" class="tst-btn"></button>' : ''}</div>`;
    el.querySelector('.tst-text').textContent = text;
    if (go) {
      el.classList.add('go');
      const slab = el.querySelector('.tst-slab');
      slab.setAttribute('role', 'button'); slab.tabIndex = 0;
      const where = typeof go === 'string' ? GO_WORDS[go.split(':')[0]] : null;
      slab.setAttribute('aria-label', where ? `${text} Opens ${where}.` : text);
      const follow = e => {
        if (e.target.closest('.tst-btn') || el.classList.contains('out') || !canUseMenus()) return;
        e.preventDefault();
        const r = slab.getBoundingClientRect();
        if (goTo(go, { x: r.left + r.width / 2, y: r.top + r.height / 2 })) sinkToast(el);
      };
      slab.addEventListener('click', follow);
      slab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') follow(e); });
    }
    if (btn) {
      el.classList.add('has-btn');
      const b = el.querySelector('.tst-btn');
      b.textContent = btn.label;
      if (btn.aria) b.setAttribute('aria-label', btn.aria);
      b.addEventListener('click', async e => {
        e.stopPropagation();
        if (b.disabled) return;
        b.disabled = true; b.classList.add('busy');
        clearTimeout(el._t);
        let said = null;
        try { said = await btn.run(); } catch (err) { said = null; }
        b.remove(); el.classList.remove('has-btn');
        if (said) {
          el._text = said; el.querySelector('.tst-text').textContent = said;
          el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge');
        }
        el._t = setTimeout(() => sinkToast(el), said ? 3600 : 400);
      });
    }
    box.appendChild(el);
    if (up.length >= TOASTS_MAX) sinkToast(up[0]);
    el._t = setTimeout(() => sinkToast(el), ms);
  }
  // drawn under; then the room it took closes up, so the messages below rise into its place
  function sinkToast(el) {
    if (el.classList.contains('out')) return;
    clearTimeout(el._t); el.classList.add('out');
    const quick = calm();
    setTimeout(() => {
      el.style.height = `${el.offsetHeight}px`; void el.offsetHeight;
      el.style.height = '0px'; el.style.marginBottom = '-8px';
      setTimeout(() => el.remove(), quick ? 0 : 420);
    }, quick ? 360 : 740);
  }

  /* ---------- modals ---------- */
  let revealState = null;
  const catchPending = m => m && m.id === 'm-reveal' && revealState && revealState.mode === 'catch' && G.land && !G.land.decided;

  /* Menus stack: a menu opened over another sends the one beneath back a little, and closing the top
     one brings the one beneath forward again, with focus back where it was. Menus fade and settle both
     in and out.
     A menu opened by a press grows out of the spot that was pressed (the button, or the pearls in the
     wallet), and when it closes it gathers itself back into that button, so every menu feels like part
     of the same scene rather than something laid over it. A catch's card rises from where the fish
     left the water. */
  let lastPress = null;
  document.addEventListener('pointerdown', e => {
    lastPress = { x: e.clientX, y: e.clientY, at: Date.now(), el: e.target.closest && e.target.closest('button, [role="button"], a') };
  }, true);
  // the point a menu grows from: one given, or a lastPress in the last moment
  function originOf(from) {
    // (one opened from the wheel grows out of its item, and gathers back into the helm, as the wheel is closed by then)
    const home = el => (el && el.closest && el.closest('#wheel') ? wheel.btn : el);
    if (from && from.getBoundingClientRect) { const r = from.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, el: home(from) }; }
    if (from && typeof from.x === 'number') return { x: from.x, y: from.y, el: null };
    if (lastPress && Date.now() - lastPress.at < 900) return { x: lastPress.x, y: lastPress.y, el: lastPress.el && lastPress.el.isConnected && !lastPress.el.closest('.modal') ? home(lastPress.el) : null };
    return null;
  }
  const GROW = 'cubic-bezier(.18, .9, .22, 1.04)';
  // soft: the card and the dimming behind it come in slowly (a catch card on a phone fills the screen, and
  // after a perfect catch made in the hand it should arrive as gently as the catch did; see SNAP_SOFT)
  function growFrom(m, o, soft) {
    const card = m.querySelector('.card');
    if (!card || !o || UIFX.reduced() || !card.animate) return;
    const r = card.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dx = o.x - (r.left + r.width / 2), dy = o.y - (r.top + r.height / 2), s = clamp(56 / Math.max(r.width, r.height), 0.06, 0.4);
    card.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0, borderRadius: '40px' },
      { opacity: 1, offset: soft ? 0.62 : 0.35 },
      { transform: 'none', opacity: 1, borderRadius: getComputedStyle(card).borderRadius },
    ], { duration: soft ? 560 : 460, easing: GROW });
    const bd = m.animate ? m.animate([{ opacity: 0 }, { opacity: 1 }], soft ? { duration: 560, easing: 'ease-in-out' } : { duration: 300, easing: 'ease-out' }) : null;
    void bd;
  }
  function shrinkTo(m, o) {
    const card = m.querySelector('.card');
    if (!card || !o || UIFX.reduced() || !card.animate) return false;
    // back into the button it came from, wherever that is now
    if (o.el && o.el.isConnected) { const b = o.el.getBoundingClientRect(); if (b.width) o = { x: b.left + b.width / 2, y: b.top + b.height / 2, el: o.el }; }
    const r = card.getBoundingClientRect();
    if (!r.width) return false;
    const dx = o.x - (r.left + r.width / 2), dy = o.y - (r.top + r.height / 2), s = clamp(56 / Math.max(r.width, r.height), 0.06, 0.4);
    card.animate([
      { transform: getComputedStyle(card).transform === 'none' ? 'none' : getComputedStyle(card).transform, opacity: 1 },
      { opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0, borderRadius: '40px' },
    ], { duration: 300, easing: 'cubic-bezier(.5, 0, .75, .4)', fill: 'forwards' });
    return true;
  }
  const modalStack = [];
  function openModal(sel, from, soft) {
    const m = typeof sel === 'string' ? $(sel) : sel;
    closeWheel(null, true);
    clearTimeout(m._closeT);
    m.classList.remove('closing');
    m.getAnimations && m.querySelector('.card') && m.querySelector('.card').getAnimations().forEach(a => a.cancel());
    m._origin = originOf(from);
    const i = modalStack.indexOf(m);
    if (i >= 0) modalStack.splice(i, 1);
    const under = modalStack[modalStack.length - 1];
    m._returnFocus = under ? document.activeElement : null;
    if (under) under.classList.add('behind');
    modalStack.push(m);
    m.style.zIndex = String(20 + modalStack.length);
    m.hidden = false;
    m.classList.toggle('grown', !!m._origin && !UIFX.reduced());
    growFrom(m, m._origin, soft);
    requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('open')));
    const focusEl = m.querySelector('[data-autofocus]') || m.querySelector('button');
    if (focusEl) setTimeout(() => focusEl.focus({ preventScroll: true }), 60);
  }
  function closeModal(sel, quiet) {
    const m = typeof sel === 'string' ? $(sel) : sel;
    if (m.hidden || m.classList.contains('closing')) return;
    Tank.hideTip();
    const i = modalStack.indexOf(m);
    if (i >= 0) modalStack.splice(i, 1);
    const top = modalStack[modalStack.length - 1];
    if (top) top.classList.remove('behind');
    m.classList.remove('open', 'behind');
    m.classList.add('closing');
    // back where it came from (or, for a catch, into where it went: the aquarium, the wallet, the water)
    const to = m._closeTo !== undefined ? m._closeTo : m._origin;
    m._closeTo = undefined;
    m.classList.toggle('shrunk', shrinkTo(m, to ? Object.assign({}, to) : null));
    const card = m.querySelector('.card');
    m._closeT = setTimeout(() => { m.hidden = true; m.classList.remove('closing', 'shrunk'); m.style.zIndex = ''; if (card) card.getAnimations().forEach(a => a.cancel()); }, UIFX.reduced() ? 0 : 300);
    const back = m._returnFocus;
    if (top && back && top.contains(back)) back.focus({ preventScroll: true });
    else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (m.id === 'm-reveal') afterReveal();
    // (one card on arriving: closing it opens no other; see greet. Only a gift's own card follows the welcome)
    if (m.id === 'm-intro') { save.intro = true; persist(); unlockAudio(); if (giftWelcome) setTimeout(openNews, 450); }
    if (m.id === 'm-new') { save.s2 = true; persist(); unlockAudio(); newsArt.stop(); }
    if (m.id === 'm-pre') { save.s3 = true; persist(); unlockAudio(); preArt.stop(); }
    if (m.id === 'm-grand') { save.s4 = true; persist(); unlockAudio(); grandArt.stop(); }
    if (m.id === 'm-event') Festival.onClosed();
    if (m.id === 'm-board') Festival.hide();
    if (m.id === 'm-tide') Tides.onClosed();
    // (the loop plays on while the card closes)
    if (m.id === 'm-heir' && heirDemo) { const d = heirDemo; setTimeout(() => { if (heirDemo === d) heirDemo = null; }, 340); }
    if (m.id === 'm-shop') { updateHUD(); if (revealOpen()) renderRevealActions(); }
    if (m.id === 'm-tank') { Tank.onClosed(); updateHUD(); if (revealOpen()) renderRevealActions(); }
    if (m.id === 'm-book') Badges.onClosed();
    if (m.id === 'm-map') mapClosed();
    if (m.id === 'sync-link') Sync.linkClosed();
    if (!quiet) Sound.play('click');
  }
  const revealOpen = () => !$('#m-reveal').hidden && revealState && revealState.mode === 'catch';
  document.querySelectorAll('.modal').forEach(m => {
    // (the welcome and the daily tide's card close only by their buttons: a tap meant for the water must not)
    m.addEventListener('pointerdown', e => { if (e.target === m && m.id !== 'm-intro' && m.id !== 'm-tide' && m.id !== 'sync-link' && !catchPending(m)) closeModal(m); });
    m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(m)));
  });

  /* ---------- catch reveal ---------- */
  function openReveal(data, mode, from) {
    const sp = SPECIES[data.id], R = RARITIES[sp.rarity];
    const card = $('#m-reveal .reveal');
    card.style.setProperty('--rc', R.color);
    card.style.setProperty('--rc-soft', FishArt.hexA(R.color, 0.28));
    card.dataset.tier = R.tier;
    $('#rv-rarity').textContent = R.name;
    $('#rv-name').textContent = sp.name;
    const sub = $('#rv-sub');
    sub.textContent = sp.sub || '';
    sub.hidden = !sp.sub;
    const rec = save.caught[data.id] || { n: 0, best: 0, len: 0 };
    const measure = sp.measure || 'Length';
    const cell = (label, value, note) => `<div><dt>${label}</dt><dd>${value}</dd>${note ? `<span class="rv-note">${note}</span>` : ''}</div>`;
    const xpLine = $('#rv-xp');
    // a shimmering fish: its form named on a rainbow pill, the card edged in moving light
    const v = mode === 'journal' ? 0 : data.v || 0, form = v ? FishGL.formName(data.id, v) : '', birth = mode === 'birth';
    $('#rv-shiny').hidden = !v;
    $('#rv-shiny').textContent = v ? `✨ Shiny · ${form}` : '';
    // (a young one's shimmer waits for it to hatch)
    card.classList.toggle('shiny', !!v && !birth);
    card.classList.toggle('born', birth);
    card.classList.toggle('hatching', birth && !UIFX.reduced());
    $('#rv-bred').hidden = !birth;
    $('#rv-new').textContent = 'New species';
    const forms = $('#rv-forms');
    forms.hidden = true;
    let born = null;
    const perfect = mode === 'catch' && data.snap ? data.snap : 0;
    $('#rv-perfect').hidden = !perfect;
    $('#rv-perfect span').textContent = perfect ? (perfect >= 2 ? `Perfect catch ×${perfect}` : 'Perfect catch') : '';
    if (birth) born = birthCard(data, sp, R, rec, cell, measure, form);
    else if (mode === 'catch') {
      $('#rv-new').hidden = !data.first;
      $('#rv-title').textContent = v ? 'You caught a shimmering' : 'You caught';
      $('#rv-stats').innerHTML =
        cell('Weight', kgText(data.kg), data.heavier ? 'Heaviest yet' : '') +
        cell(measure, `${Math.round(data.cm)} cm`, data.longer ? 'Longest yet' : '') +
        cell('Worth', pearlsHTML(data.value));
      xpLine.textContent = `+${fmt(data.xp + data.bonus)} XP${data.bonus ? `, including a ${fmt(data.bonus)} XP discovery bonus` : ''}`;
      $('#rv-blurb').textContent = sp.blurb;
    } else {
      $('#rv-new').hidden = true;
      $('#rv-title').textContent = 'Fish journal';
      $('#rv-stats').innerHTML =
        cell('Caught', fmt(rec.n)) +
        cell('Heaviest', kgText(rec.best || 0)) +
        cell(`Best ${measure.toLowerCase()}`, rec.len ? `${Math.round(rec.len)} cm` : '—');
      xpLine.innerHTML = `${rec.sold ? `Sold ${fmt(rec.sold)}` : 'None sold yet'}${rec.top ? ` · most valuable ${pearlsHTML(rec.top)}` : ''}`;
      // (a fish of a water no map shows yet, come by in a trade, keeps its secret)
      const shown = shownWaters(lvl().level), homes = whereFound(data.id).filter(l => shown.includes(l));
      const where = homes.length ? `Found in ${homes.map(l => l.name).join(', ')}.` : 'Found in a water no map shows.';
      // (a festival fish lives in no water: it comes with its festival, js/events-data.js)
      $('#rv-blurb').textContent = sp.ev ? `${sp.blurb} ${Festival.whenText(data.id)}` : `${sp.blurb} ${where}`;
      // its shimmer forms: those found can be looked at, the rest are a secret
      const n = formsOf(data.id), got = (rec.sh || []);
      forms.innerHTML = `<button type="button" class="on" data-form="0">Ordinary</button>` + Array.from({ length: n }, (_, i) => i + 1).map(k => got.includes(k)
        ? `<button type="button" data-form="${k}">✨ ${FishGL.formName(data.id, k)}</button>`
        : '<button type="button" disabled aria-label="A shimmer form not yet found">✨ ???</button>').join('');
      forms.hidden = !save.caught[data.id];
    }
    // a catch flies in from the line (see drawFly), so the card's own fish waits for it, facing the same way
    const fly = mode === 'catch' && G.land && G.land.fly;
    revealState = { id: data.id, t0: G.t, mode, from, fly: !!fly, face: fly ? fly.from.face : 1, v };
    if (birth) Object.assign(revealState, born);
    if (v && mode === 'catch') setTimeout(() => Sound.play('shiny', RARITIES[sp.rarity].tier), 380);
    renderRevealActions();
    // and its details settle in one after another (a young one's once it has hatched)
    card.classList.remove('arrive');
    if (mode === 'catch') { void card.offsetWidth; card.classList.add('arrive'); }
    if (birth) {
      // it hatches on the card's own clock (see drawReveal), with a timer behind in case it is not drawn
      const st = revealState;
      Sound.play('born', R.tier);
      if (UIFX.reduced()) birthHatch(st);
      else setTimeout(() => birthHatch(st), BIRTH.hatch * 1000 + 2500);
    }
    // a catch's card grows from where the fish hung on the line (a young one's from its seed-pearl)
    openModal('#m-reveal', mode === 'catch' && G.land ? onScreen(G.land.openAt || G.land.from) : birth ? from : undefined, mode === 'catch' && !!G.land && G.land.soft);
  }

  /* ---------- a young one's card ----------
     Like a catch's card, but its own: it opens on a seed-pearl of moonlight that trembles and cracks, and
     the young one springs out of a burst of light among drifting petals; the card is moonlit, with a
     "Bred" pill, its generation, how it compares with its parents, and what it carries. The first time
     a young one's card is shown, its birth is counted: XP, the journal's forms, badges. */
  const BIRTH = { hatch: 1.05, burst: 0.55 };
  const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  function birthCard(kid, sp, R, rec, cell, measure, form) {
    const tank = TANKS[kid.t] ? TANKS[kid.t].name : 'aquarium';
    const parents = (kid.par || []).map(u => save.net.find(r => r.uid === u)).filter(Boolean);
    let xp = kid.xp || 0, leveled = 0, before = 0;
    if (!kid.noted) {
      kid.newForm = kid.v && !(rec.sh || []).includes(kid.v) ? 1 : 0;
      // its birth, counted once
      kid.noted = 1;
      xp = kid.xp = Math.round(R.xp * (kid.v ? 1.6 : 0.6));
      before = lvl().level;
      save.xp += xp;
      leveled = lvl().level > before ? lvl().level : 0;
      save.stats.bred = (save.stats.bred || 0) + 1;
      if (kid.v) formFound(kid.id, kid.v);
      Badges.note('birth', { id: kid.id, tier: R.tier, v: kid.v || 0, twins: !!kid.twins, gen: kid.gen || 1, carrier: !!(parents.length === 2 && parents.every(p => !p.v)) });
      persist();
    }
    // a form never seen before: the "New" pill says so
    $('#rv-new').hidden = !kid.newForm;
    $('#rv-new').textContent = 'New form';
    $('#rv-title').textContent = kid.twins ? `Twins! Born in the ${tank}` : `Born in the ${tank}`;
    const sizeNote = kid.size === 'bigger' ? 'Bigger than its parents' : kid.size === 'smaller' ? 'Smaller than its parents' : 'Between its parents';
    $('#rv-stats').innerHTML =
      cell('Weight', kgText(kid.kg), sizeNote) +
      cell(measure, `${Math.round(kid.cm)} cm`, '') +
      cell('Worth', pearlsHTML(kid.value));
    const gen = kid.gen || 1;
    $('#rv-xp').textContent = `+${fmt(xp)} XP · ${gen === 1 ? 'The first of its line raised here' : `${ORD[gen] || `${gen}th`} generation`}`;
    const shimmerParent = parents.some(p => p.v);
    $('#rv-blurb').textContent = kid.v
      ? (shimmerParent ? `Its parents' shimmer shines on in it: ${/^[AEIOU]/i.test(form) ? 'an' : 'a'} ${form} ${sp.name}, raised in your own waters.`
        : `A shimmer hidden in both its parents came to light in it: ${/^[AEIOU]/i.test(form) ? 'an' : 'a'} ${form} ${sp.name}, rarer than almost anything in the wild.`)
      : kid.known ? 'It carries its parent\'s shimmer, hidden. Paired one day with another carrier, its young may shimmer.'
      : kid.tell ? 'A faint shimmer in its scales: it carries the shimmer, hidden. Paired one day with another carrier, its young may shimmer.'
      : `Raised from a Moonlily by your ${sp.name} pair. ${sp.blurb}`;
    return { kid, leveled, before, decided: null };
  }
  // the seed-pearl cracks: the young one's details settle in, its shimmer shows, and it rings out
  function birthHatch(st) {
    if (revealState !== st || st.hatched) return;
    st.hatched = true;
    const card = $('#m-reveal .reveal'), tier = RARITIES[SPECIES[st.id].rarity].tier;
    card.classList.remove('hatching'); card.classList.toggle('shiny', !!st.v); void card.offsetWidth; card.classList.add('arrive');
    Sound.play('hatch', tier);
    if (st.v) setTimeout(() => revealState === st && Sound.play('shiny', tier), 260);
    buzz('heave');
  }
  // young ones' cards, one after another
  let births = null;
  function openBirths(kids, done, from) {
    const list = kids.filter(k => Tank.nursery().includes(k));
    if (!list.length) { if (done) done(); return; }
    if (births) { births.kids.push(...list.filter(k => !births.kids.includes(k))); return; }
    births = { kids: list, done, from };
    nextBirth();
  }
  function nextBirth() {
    const B = births;
    if (!B) return;
    let kid;
    while ((kid = B.kids.shift()) && !Tank.nursery().includes(kid));
    if (!kid) { births = null; if (B.done) B.done(); return; }
    const from = B.from && B.from.getBoundingClientRect ? (B.from.isConnected ? B.from : null) : B.from;
    openReveal(kid, 'birth', from || undefined);
  }
  function birthAct(act) {
    const st = revealState, kid = st.kid;
    if (st.decided) return;
    if (act === 'later') { closeModal('#m-reveal'); return; }
    if (act === 'keep') {
      if (netUsed() >= netCap()) { renderRevealActions(); return; }
      const r = Tank.keepKid(kid);
      if (!r) return;
      Badges.note('keepBred', { id: kid.id, v: kid.v || 0 });
      Sound.play('equip');
      if (r.t !== kid.t) setTimeout(() => toast(`The ${TANKS[kid.t].name} is full, so your young ${SPECIES[kid.id].name} swims off to the ${TANKS[r.t].name}.`, '#9fe3b0', 3600, { go: `tank:${r.t}` }), 400);
    } else if (act === 'sell') {
      const got = Events.sale(kid);
      save.pearls += got;
      save.stats.earned += got;
      save.stats.sold += 1;
      if (save.caught[kid.id]) save.caught[kid.id].sold = (save.caught[kid.id].sold || 0) + 1;
      Badges.note('sale', heldBack(kid.id, lvl().level) ? { n: 0, hn: 1, hg: got } : { n: 1, top: got });
      Sound.play('coin', 1);
      Tank.dropKid(kid);
    } else if (act === 'release') {
      save.stats.released += 1;
      Sound.play('release');
      Tank.dropKid(kid);
    }
    st.decided = act;
    persist();
    // the card goes where the young one went: into the tank, into the wallet, or away
    const rv = $('#m-reveal'), wallet = Tank.isOpen ? $('#tank-pearls') : ui.pearlBtn;
    rv._closeTo = act === 'sell' ? originOf(wallet) : st.from && !st.from.getBoundingClientRect ? st.from : rv._origin;
    closeModal('#m-reveal', true);
    if (act === 'sell') setTimeout(() => { flashWallet(); Tank.refreshHead(); const w = $('#tank-pearls'); w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash'); }, UIFX.reduced() ? 0 : 290);
  }

  function renderRevealActions() {
    const box = $('#rv-actions'), note = $('#rv-net');
    if (revealState && revealState.mode === 'birth') {
      const kid = revealState.kid, cap = netCap(), used = netUsed(), h = used - save.net.length, full = used >= cap;
      note.hidden = false;
      note.classList.toggle('full', full);
      note.textContent = full
        ? `Your ${save.netTier ? 'aquariums are' : 'aquarium is'} full (${used} of ${cap}${h ? `, ${keptWords(h)}` : ''}). Sell or release it, or decide later.`
        : `${save.netTier ? 'Aquariums' : 'Aquarium'}: ${save.net.length} of ${cap} fish${h ? `, and ${keptWords(h)}` : ''}`;
      box.innerHTML = full
        ? `<button type="button" class="primary-btn" data-rv="sell" data-autofocus>Sell · ${pearlsHTML(Events.sale(kid))}${Events.tag(kid)}</button>
           <button type="button" class="secondary-btn" data-rv="later">Decide later</button>
           <button type="button" class="text-btn" data-rv="release">Release</button>`
        : `<button type="button" class="primary-btn" data-rv="keep" data-autofocus>Keep it</button>
           <button type="button" class="secondary-btn" data-rv="sell">Sell · ${pearlsHTML(Events.sale(kid))}${Events.tag(kid)}</button>
           <button type="button" class="text-btn" data-rv="release">Release</button>`;
      return;
    }
    if (!revealState || revealState.mode !== 'catch') {
      note.hidden = true;
      const fromJournal = revealState && revealState.from === 'journal' && !$('#m-journal').hidden;
      box.innerHTML = fromJournal
        ? '<button type="button" class="primary-btn" data-rv="close" data-autofocus><svg class="btn-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>Back to journal</button>'
        : '<button type="button" class="primary-btn" data-rv="close" data-autofocus>Close</button>';
      return;
    }
    const Ld = G.land, cap = netCap(), used = netUsed(), h = used - save.net.length, full = used >= cap;
    note.hidden = false;
    note.classList.toggle('full', full);
    note.textContent = full
      ? `Your ${save.netTier ? 'aquariums are' : 'aquarium is'} full (${used} of ${cap}${h ? `, ${keptWords(h)}` : ''}). Sell or release this fish, or make room.`
      : `${save.netTier ? 'Aquariums' : 'Aquarium'}: ${save.net.length} of ${cap} fish${h ? `, and ${keptWords(h)}` : ''}`;
    box.innerHTML = full
      ? `<button type="button" class="primary-btn" data-rv="sell" data-autofocus>Sell · ${pearlsHTML(Events.sale(Ld))}${Events.tag(Ld)}</button>
         <button type="button" class="secondary-btn" data-rv="room">Make room</button>
         <button type="button" class="text-btn" data-rv="release">Release</button>`
      : `<button type="button" class="primary-btn" data-rv="keep" data-autofocus>Keep it</button>
         <button type="button" class="secondary-btn" data-rv="sell">Sell · ${pearlsHTML(Events.sale(Ld))}${Events.tag(Ld)}</button>
         <button type="button" class="text-btn" data-rv="release">Release</button>`;
    const first = box.querySelector('[data-autofocus]');
    if (first && !$('#m-reveal').hidden && !Shop.isOpen() && !Tank.isOpen) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }

  // the journal's shimmer forms: show the one tapped
  $('#rv-forms').addEventListener('click', e => {
    const b = e.target.closest('[data-form]');
    if (!b || !revealState) return;
    revealState.v = +b.dataset.form;
    $('#rv-forms').querySelectorAll('[data-form]').forEach(x => x.classList.toggle('on', x === b));
    $('#m-reveal .reveal').classList.toggle('shiny', !!revealState.v);
    Sound.play(revealState.v ? 'shiny' : 'click', 1);
  });
  $('#rv-actions').addEventListener('click', e => {
    const b = e.target.closest('[data-rv]');
    if (!b) return;
    const act = b.dataset.rv;
    if (act === 'close') { closeModal('#m-reveal'); return; }
    if (revealState && revealState.mode === 'birth') { birthAct(act); return; }
    if (act === 'room') { Tank.open({ list: true, all: true }); return; }
    const Ld = G.land;
    if (!Ld || Ld.decided) return;
    endFly();
    if (act === 'keep') {
      if (netUsed() >= netCap()) { renderRevealActions(); return; }
      // Legendary and Extreme catches are starred on the way in, so "Sell all" never parts with them by accident.
      const prized = RARITIES[Ld.rarity].tier >= 3 || !!Ld.v;
      const home = Tank.homeFor();
      save.net.push(netRec(Ld, { fav: prized, t: home }));
      Badges.note('keep');
      Sound.play('equip');
      if (save.netTier > 0) setTimeout(() => toast(`Your ${SPECIES[Ld.id].name} swims off to the ${TANKS[home].name}.`, '#9fe3b0', 3200, { go: `tank:${home}` }), prized ? 4100 : 300);
      if (prized) setTimeout(() => toast(`Your ${SPECIES[Ld.id].name} is starred, so “Sell all unstarred” will leave it alone.`, RARITIES[Ld.rarity].color, 3600, { go: `tank:${home}` }), 400);
    } else if (act === 'sell') {
      const got = Events.sale(Ld);
      save.pearls += got;
      save.stats.earned += got;
      save.stats.sold += 1;
      save.caught[Ld.id].sold = (save.caught[Ld.id].sold || 0) + 1;
      Badges.note('sale', { n: 1, top: got });
      Sound.play('coin', 1);
    } else if (act === 'release') {
      save.stats.released += 1;
      Sound.play('release');
    }
    Ld.decided = act;
    persist();
    // the card goes where the fish went: into the aquarium, into the wallet as pearls, or back to the water
    const rv = $('#m-reveal');
    rv._closeTo = act === 'keep' ? originOf(ui.netBtn) : act === 'sell' ? originOf(ui.pearlBtn) : onScreen(Ld.from);
    closeModal('#m-reveal', true);
    const arrive = UIFX.reduced() ? 0 : 290;
    if (act === 'sell') setTimeout(flashWallet, arrive);
    if (act === 'keep') setTimeout(() => { updateHUD(); bump(ui.netBtn); if (!save.aquaShown) { save.aquaShown = true; persist(); callout(ui.netBtn, 'Your fish live here', 'Tap to visit them', 4200); } }, arrive);
  });
  // a little note under a button, for a few seconds
  function callout(btn, text, sub, ms) {
    const r = btn.getBoundingClientRect(), el = document.createElement('div');
    el.className = 'callout';
    el.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    document.body.appendChild(el);
    const x = Math.max(8, Math.min(window.innerWidth - el.offsetWidth - 8, r.left));
    el.style.left = `${x}px`; el.style.top = `${r.bottom + 10}px`;
    el.style.setProperty('--ax', `${Math.round(r.left + r.width / 2 - x)}px`);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    const gone = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); document.removeEventListener('pointerdown', gone, true); };
    setTimeout(gone, ms);
    document.addEventListener('pointerdown', gone, true);
  }
  // a point on the lake, as a point on the screen
  function onScreen(p) { if (!p) return null; const r = canvas.getBoundingClientRect(); return { x: r.left + p.x, y: r.top + p.y, el: null }; }
  // a button takes something in: a little swell and a flash of its glow
  function bump(b) {
    if (!b) return;
    b.classList.remove('takes'); void b.offsetWidth; b.classList.add('takes');
    clearTimeout(b._takeT); b._takeT = setTimeout(() => b.classList.remove('takes'), 700);
  }

  function drawReveal() {
    const c = ui.rvCanvas;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    const pw = Math.round(w * DPR), ph = Math.round(h * DPR);
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const x = c.getContext('2d');
    x.setTransform(DPR, 0, 0, DPR, 0, 0);
    x.clearRect(0, 0, w, h);
    const birth = revealState.mode === 'birth', hatchT = birth && !UIFX.reduced() ? BIRTH.hatch : 0, bt = G.t - revealState.t0;
    if (birth) birthBack(x, w, h, bt, hatchT);
    if (birth && bt < hatchT) { x.globalAlpha = 1; return; }
    if (birth && !revealState.hatched) birthHatch(revealState);
    const k = clamp((G.t - revealState.t0 - hatchT) / 0.7, 0, 1);
    // a fish that flew in arrives at full size; otherwise it springs up
    const e = revealState.flown ? 1 : easeOutBack(k);
    x.globalAlpha = Math.min(1, k * 2);
    const cy = h / 2 + Math.sin(G.t * 1.4) * 3;
    FishArt.drawShowcase(x, revealState.id, G.t, w / 2, cy, w * 0.9, h * 0.86, { scale: e, auraR: Math.max(w, h) * 0.62, maskW: w, maskH: h, noFish: true });
    if (revealState.v) shimmerHalo(x, w / 2, cy, Math.max(w, h) * 0.5, G.t, k);
    if (!revealState.fly) {
      x.globalAlpha = revealState.flown ? 1 : Math.min(1, k * 2);
      const img = FishGL.render(revealState.id, G.t + (revealState.tOff || 0), w * 0.96 * DPR, h * 0.94 * DPR, { fit: 0.92, v: revealState.v || 0 });
      const dw = w * 0.96 * e, dh = h * 0.94 * e;
      if (dw > 1 && dh > 1) { x.translate(w / 2, cy); x.scale(revealState.face || 1, 1); x.drawImage(img, -dw / 2, -dh / 2, dw, dh); x.setTransform(DPR, 0, 0, DPR, 0, 0); }
    }
    x.globalAlpha = 1;
  }

  /* Behind a young one's card: moonlight, petals drifting down, and (before it hatches) the seed-pearl
     trembling and cracking, then bursting in a ring of light with its two halves flung apart. */
  function birthBack(x, w, h, t, hatchT) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h);
    x.save();
    // moonlight (fading out before the canvas's edges)
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5);
    g.addColorStop(0, `rgba(226,206,255,${0.16 + 0.1 * Math.sin(t * 1.3)})`); g.addColorStop(1, 'rgba(226,206,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // petals
    for (let i = 0; i < 12; i++) {
      const sp = 0.06 + (i % 5) * 0.012, life = ((t * sp + i * 0.137) % 1), px = ((i * 0.618) % 1) * w + Math.sin(t * 0.8 + i) * 18, py = -12 + life * (h + 24);
      const a = Math.sin(life * Math.PI) * 0.75, rot = t * (0.6 + (i % 3) * 0.3) + i;
      x.save(); x.translate(px, py); x.rotate(rot); x.globalAlpha = a;
      x.fillStyle = i % 3 ? '#f1dcf6' : '#fff6fb';
      x.beginPath(); x.ellipse(0, 0, 5.5, 2.6, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    // the seed-pearl, before it hatches
    if (t < hatchT) {
      const q = t / hatchT, sh = q > 0.45 ? Math.sin(t * 70) * 3.5 * ((q - 0.45) / 0.55) : Math.sin(t * 6) * 0.8, pr = R * (0.1 + 0.03 * q);
      const px = cx + sh, py = cy + Math.sin(t * 2.2) * 2;
      x.globalCompositeOperation = 'lighter';
      const hg = x.createRadialGradient(px, py, 0, px, py, pr * (3 + 3 * q));
      hg.addColorStop(0, `rgba(255,248,236,${0.35 + 0.5 * q})`); hg.addColorStop(1, 'rgba(240,214,255,0)');
      x.fillStyle = hg; x.beginPath(); x.arc(px, py, pr * (3 + 3 * q), 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'source-over';
      const pg = x.createRadialGradient(px - pr * 0.35, py - pr * 0.4, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.55, '#fbeef8'); pg.addColorStop(1, '#cdb3e2');
      x.fillStyle = pg; x.beginPath(); x.arc(px, py, pr, 0, Math.PI * 2); x.fill();
      if (q > 0.45) {
        const c = (q - 0.45) / 0.55;
        x.strokeStyle = `rgba(255,206,110,${0.5 + 0.5 * c})`; x.lineWidth = 1.6; x.lineJoin = 'round';
        x.beginPath(); x.moveTo(px - pr * 0.85 * c, py - pr * 0.05); x.lineTo(px - pr * 0.4 * c, py + pr * 0.2); x.lineTo(px - pr * 0.05, py - pr * 0.18); x.lineTo(px + pr * 0.35 * c, py + pr * 0.14); x.lineTo(px + pr * 0.85 * c, py - pr * 0.12); x.stroke();
      }
    }
    // the burst
    const b = (t - hatchT) / BIRTH.burst;
    if (hatchT && b >= 0 && b < 1) {
      x.globalCompositeOperation = 'lighter';
      const rr = R * (0.1 + 0.6 * Math.sqrt(b));
      x.strokeStyle = `rgba(255,240,250,${0.8 * (1 - b)})`; x.lineWidth = 6 * (1 - b) + 1;
      x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      const fg = x.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5);
      fg.addColorStop(0, `rgba(255,252,240,${0.85 * (1 - b) * (1 - b)})`); fg.addColorStop(1, 'rgba(255,240,250,0)');
      x.fillStyle = fg; x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
      // the shell's two halves, flung apart
      const pr = R * 0.13;
      for (const d of [-1, 1]) {
        x.save(); x.globalAlpha = 1 - b;
        x.translate(cx + d * R * 0.32 * b, cy - R * 0.12 * b + R * 0.25 * b * b); x.rotate(d * b * 2.4);
        x.fillStyle = '#f4e6f6'; x.beginPath(); x.arc(0, 0, pr, d < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, d < 0 ? Math.PI * 1.5 : Math.PI * 0.5); x.closePath(); x.fill();
        x.restore();
      }
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.3, r = R * (0.12 + 0.45 * b); FishArt.sparkle(x, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 3 + 5 * (1 - b), '#fff4d8', 1 - b); }
    }
    x.restore();
  }

  /* Around a shimmering fish: slow rays of rainbow light and stars that twinkle in and out. */
  function shimmerHalo(x, cx, cy, R, t, k) {
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, k * 1.5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 0.15, w = 0.09;
      const g = x.createRadialGradient(cx, cy, R * 0.15, cx, cy, R);
      g.addColorStop(0, `hsla(${(i * 26 + t * 30) % 360},90%,75%,0.22)`); g.addColorStop(1, `hsla(${(i * 26 + t * 30) % 360},90%,75%,0)`);
      x.fillStyle = g; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a - w, a + w); x.closePath(); x.fill();
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + t * 0.2, r = R * (0.3 + ((i * 37) % 60) / 100), tw = Math.pow(Math.max(0, Math.sin(t * 2 + i * 1.7)), 3);
      if (tw < 0.05) continue;
      FishArt.sparkle(x, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, 3 + tw * 6, `hsl(${(i * 47 + t * 40) % 360},100%,85%)`, tw);
    }
    x.restore();
  }

  // a level reached: and, when it opens a tier of Heirloom gear, a word that leads to it in the Market
  function levelNews(lv, from) {
    const T = Gear.TIERS.filter(t => t.level && t.level > (from == null ? lv - 1 : from) && t.level <= lv).pop();
    if (T) toast(`Level ${lv} reached! ${T.name} gear is open at the Market.`, '#e8c46c', 5200, { go: `shop:rods:#${T.n}` });
    else toast(`Level ${lv} reached`, '#e8c46c');
    Sound.play('levelUp');
  }
  function afterReveal() {
    endFly();
    const st = revealState;
    revealState = null;
    if (st && st.mode === 'birth') {
      // a young one undecided waits in the nursery; the rest of the litter waits with it
      if (!st.decided && births) { const B = births; births = null; if (B.done) B.done(); }
      Tank.refreshHead();
      updateHUD();
      let delay = 400;
      if (st.leveled) {
        setTimeout(() => levelNews(st.leveled, st.before), delay); delay += 900;
        delay = announceWaters(watersBetween(st.before, st.leveled), delay);
      }
      if (st.decided) setTimeout(nextBirth, delay);
      return;
    }
    if (!st || st.mode !== 'catch' || !G.land) return;
    const Ld = G.land;
    if (!Ld.decided) {
      // closed without choosing (should not happen): keep it if there is room, otherwise sell it
      if (netUsed() < netCap()) { save.net.push(netRec(Ld, { fav: !!Ld.v, t: Tank.homeFor() })); Badges.note('keep'); }
      else { const got = Events.sale(Ld); save.pearls += got; save.stats.earned += got; save.stats.sold += 1; Badges.note('sale', { n: 1, top: got }); }
      persist();
    }
    toIdle();
    Tides.afterCatch();
    let delay = 150;
    if (Ld.leveled) {
      setTimeout(() => levelNews(Ld.leveled, Ld.lvFrom), delay);
      delay += 900;
    }
    announceWaters(Ld.unlocks, delay);
    // (the first fish kept shows where it went with a note pointing at the aquarium; see the catch card)
  }

  /* Waters opened by a level just reached: a note, the unlock chime and the map button glowing until you
     look. A water no map showed (Emberfern Caldera) comes with a rumble from the ground and an ember glow:
     until this moment nothing in the game hinted it was there. */
  function announceWaters(list, delay) {
    if (list.some(l => l.secret) && !save.s3) { save.s3 = true; persist(); }
    for (const loc of list) {
      setTimeout(() => {
        if (loc.secret) {
          toast(`New waters discovered: ${loc.name}! No map has ever shown it…`, '#ffb27a', 6500, { go: 'map' });
          Sound.play('rumble');
          setTimeout(() => Sound.play('unlock'), 650);
        } else {
          toast(`New waters discovered: ${loc.name}`, '#9fe3b0', 5200, { go: 'map' });
          Sound.play('unlock');
        }
        $('#btn-place').classList.add('pulse'); glow($('#btn-place'), loc.secret ? 'ember' : 'place');
      }, delay);
      delay += 1200;
    }
    return delay;
  }
  const watersBetween = (a, b) => LOCATIONS.filter(l => l.level > a && l.level <= b);

  /* ---------- map ---------- */
  /* The map of waters: the island the game is set on, painted (its ground is baked into img/map/ by
     tools/worldmap) and drawn living by WorldMap (js/worldmap.js): waves, a sail, a whale, fireflies,
     Dragonmere's lanterns, the lighthouse's beam, the aurora, and fog lying over every water not open
     yet. Each water is a porthole on the map, with a ring of how many of its fish you have found and its
     name on a tag; the tags are placed clear of each other and of every porthole, however small the
     screen (placeTags). Tap a water to pick it: the panel beside the map (on phones and tall screens, a
     card at its foot, pulled up for the fish) shows a living picture of it, its blurb, the bite odds and
     every fish there, the ones you have caught as themselves (tap one for its page in the journal), the
     rest as outlines. Tap it again, or Travel here, to go; tapping where you are again closes the map.
     A water opened since you last looked opens before your eyes: the map leans in, the lock on its
     porthole springs, and its fog breaks up and blows away as the colour comes back. Emberfern Caldera
     is not on the map at all (not even a name under fog) until it opens, when it rises out of the sea.
     The map runs at 30 frames a second (every frame while something moves); the lake behind it rests. */
  const VISTA = { w: 960, h: 600 }; // the view each picture shows, in the game's own units (16:10)
  const mapView = {
    open: false, gl: null, glTried: false, acc: 0, built: new Map(), R: null, W: [], thumbs: new Map(), spots: new Map(),
    sel: null, expanded: false, banner: null, seq: null, pending: [], ember: 'hidden', ro: null, size: '', place: true, token: 0, miniH: 0,
  };
  // phones and tall screens: the map fills the sheet and the water picked is a card at its foot
  const MAP_COMPACT = window.matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)');
  const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path class="shackle" d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const CHEV_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const PLACE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-7.5-7-12a7 7 0 0 1 14 0c0 4.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>';
  const BOBBER_SVG = '<svg class="wm-pin" viewBox="0 0 22 30" aria-hidden="true"><path d="M11 1v6" stroke="#f4efe3" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="11" cy="15" rx="7.5" ry="8.5" fill="#f4f1ea" stroke="#1a1410" stroke-width="1.3"/><path d="M3.6 14.2a7.5 8.5 0 0 1 14.8 0z" fill="#e2463e"/><ellipse cx="8.4" cy="10.6" rx="1.8" ry="1.2" fill="rgba(255,255,255,.7)"/><path d="M11 23.5v5" stroke="#1a1410" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const speciesAt = loc => { const out = []; for (const r of RARITY_ORDER) for (const id in (loc.fish[r] || {})) out.push(id); return out; };
  function oddsText(loc) {
    const odds = rarityOdds(loc, null);
    return RARITY_ORDER.filter(r => odds[r]).map(r => ({ r, pct: odds[r], label: odds[r] >= 1 ? Math.round(odds[r]) + '%' : odds[r].toFixed(1) + '%' }));
  }
  // a ring of n of `of`: the track, then the part done
  function ringSVG(n, of, r, w, cls) {
    const L = 2 * Math.PI * r, c = r + w / 2 + 1, s = 2 * c;
    return `<svg class="${cls || ''}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle class="track" cx="${c}" cy="${c}" r="${r}" stroke-width="${w}"/><circle class="done" cx="${c}" cy="${c}" r="${r}" stroke-width="${w}" style="stroke-dasharray:${(of ? n / of * L : 0).toFixed(1)} ${L.toFixed(1)}"/></svg>`;
  }
  // a water's own colours (sky over water), shown while its picture is made
  function tintOf(id) {
    const pal = Scenes.palette(id), sky = pal.sky.map(s => s[1]), water = pal.water.map(s => s[1]);
    return `linear-gradient(to bottom, ${sky[0]}, ${sky[sky.length - 1]} 47%, ${water[0]} 47%, ${water[water.length - 1]})`;
  }
  const mapLocked = w => !w.open || mapView.pending.includes(w.id);

  // every water the map shows, and how far along you are in each
  function mapWaters() {
    const level = lvl().level;
    if (!Array.isArray(save.mapSeen)) save.mapSeen = LOCATIONS.filter(l => !l.secret && level >= l.level).map(l => l.id);
    return shownWaters(level).map(loc => {
      const open = level >= loc.level, species = speciesAt(loc);
      return { loc, id: loc.id, open, here: loc.id === save.loc, fresh: open && !save.mapSeen.includes(loc.id), species, found: species.filter(id => save.caught[id]).length };
    });
  }
  // (Emberfern while it is still under the sea, waiting to rise)
  const mapHidden = w => !!w.loc.secret && mapView.ember === 'rise';

  function openMap(from) {
    if (!canUseMenus()) return;
    $('#btn-place').classList.remove('pulse'); glow($('#btn-place'), null);
    const M = mapView;
    M.W = mapWaters(); M.token++; M.seq = null; M.expanded = false; M.banner = null; M.size = '';
    const fresh = M.W.filter(w => w.fresh);
    M.pending = fresh.filter(w => !w.loc.secret).map(w => w.id);
    M.ember = M.W.some(w => w.loc.secret) ? (fresh.some(w => w.loc.secret) ? 'rise' : 'shown') : 'hidden';
    M.sel = save.loc;
    $('#wm-panel').classList.remove('expanded');
    buildMapHead(); buildSpots(); renderPanel(M.sel);
    openModal('#m-map', from);
    Sound.play('open');
    M.open = true; M.acc = 1;
    const cv = $('#wm-cv');
    if (!M.R) M.R = WorldMap.create(cv);
    M.R.calm = UIFX.reduced();
    M.R.state({ locked: M.W.filter(w => !w.open).map(w => w.id), fresh: M.pending.slice(), ember: M.ember === 'shown' ? 'shown' : 'hidden', here: save.loc });
    if (!M.ro && 'ResizeObserver' in window) M.ro = new ResizeObserver(() => { if (M.open) layoutMap(); });
    if (M.ro) { M.ro.observe($('#wm-box')); M.ro.observe($('#wm-panel')); }
    layoutMap();
    const tk = M.token, go = () => {
      if (!M.open || tk !== M.token) return;
      cv.classList.add('live');
      // waters opened since you last looked open before your eyes, one after another
      if (fresh.length) setTimeout(() => { if (M.open && tk === M.token) runFresh(); }, M.R.calm ? 150 : 550);
    };
    // (without its painted island, the map still works: the waters over a plain sea)
    WorldMap.load().then(go, go);
  }
  function mapClosed() {
    const M = mapView;
    M.open = false; M.token++; M.seq = null; M.banner = null;
    if (M.ro) M.ro.disconnect();
    if (M.R) M.R.dispose();
    $('#wm-cv').classList.remove('live');
  }
  const onCompact = () => {
    if (!mapView.open) return;
    if (!MAP_COMPACT.matches) setExpanded(false, true);
    buildMapHead(); labelSpots(); mapView.size = ''; layoutMap(); fillFish();
  };
  if (MAP_COMPACT.addEventListener) MAP_COMPACT.addEventListener('change', onCompact); else if (MAP_COMPACT.addListener) MAP_COMPACT.addListener(onCompact);

  // the title's line: how many waters are open, and when the next one opens; and every fish found
  function buildMapHead() {
    const M = mapView, level = lvl().level, shown = M.W.filter(w => !mapHidden(w));
    const open = shown.filter(w => w.open).length, compact = MAP_COMPACT.matches;
    const next = LOCATIONS.filter(l => !l.secret && l.level > level).sort((a, b) => a.level - b.level)[0];
    $('#wm-sub').textContent = `${open} of ${shown.length} waters open` + (next ? (compact ? ` · next at level ${next.level}` : ` · the next opens at level ${next.level}`) : (compact ? '' : ' · every water is open'));
    const all = new Set(shown.flatMap(w => w.species)), got = [...all].filter(id => save.caught[id]).length;
    $('#wm-chip').innerHTML = `${ringSVG(got, all.size, 7, 2.4)}<span><b>${fmt(got)}</b> of ${fmt(all.size)} fish found</span>`;
  }

  /* ---------- the waters on the map ---------- */
  function buildSpots() {
    const M = mapView, root = $('#wm-spots'), tags = $('#wm-tags');
    root.innerHTML = ''; tags.innerHTML = ''; M.spots.clear();
    for (const w of M.W) {
      const el = document.createElement('button'), locked = mapLocked(w);
      el.type = 'button';
      el.className = 'wm-spot' + (locked ? ' locked' : '') + (w.here ? ' here' : '') + (w.id === M.sel ? ' sel' : '') + (mapHidden(w) ? ' hide' : '');
      el.dataset.loc = w.id;
      el.innerHTML = `<span class="wm-port"><span class="wm-pic" style="--tint:${tintOf(w.id)}"><canvas></canvas></span>${ringSVG(locked ? 0 : w.found, w.species.length, 34, 3.6, 'wm-ring')}<span class="wm-fog">${LOCK_SVG}</span>${w.here ? BOBBER_SVG : ''}</span>`;
      const tag = document.createElement('span');
      tag.className = 'wm-tag' + (locked ? ' locked' : '') + (w.id === M.sel ? ' sel' : '') + (mapHidden(w) ? ' hide' : '');
      tag.style.visibility = 'hidden'; // (until it has a place)
      const S = { w, el, tag, cv: el.querySelector('.wm-pic canvas'), x: -999, y: -999, tw: 0, th: 0, slot: -1, r: null, thumb: false, hidden: mapHidden(w), badge: null };
      el.addEventListener('click', () => onSpot(w.id));
      tag.addEventListener('click', () => onSpot(w.id));
      // a newer water you are yet to fish says so until you have been there
      if (!locked && !w.here && !S.hidden && w.loc.series >= 2 && !(save.newSeen || []).includes(w.id)) {
        S.badge = document.createElement('span');
        S.badge.className = 'wm-badge new';
        S.badge.textContent = 'Brand new';
        el.querySelector('.wm-port').appendChild(S.badge);
      }
      M.spots.set(w.id, S);
      root.appendChild(el); tags.appendChild(tag);
    }
    labelSpots();
  }
  // each water's tag and spoken name
  function labelSpots() {
    const M = mapView, compact = M.small;
    for (const S of M.spots.values()) {
      const w = S.w, loc = w.loc, n = w.species.length, locked = mapLocked(w);
      const small = locked ? `Level ${loc.level}`
        : w.here ? (compact ? '<i class="here">You are here</i>' : `<i class="here">You are here</i> · ${w.found}/${n}`)
        : compact ? '' : `<i>${w.found}</i>/${n} fish`;
      S.tag.innerHTML = `<b>${loc.name}</b><small>${small}</small>`;
      S.tag.classList.toggle('locked', locked);
      S.el.setAttribute('aria-label', w.here ? `${loc.name}: you are fishing here. ${w.found} of ${n} fish found`
        : locked ? `${loc.name}: opens at level ${loc.level}` : `${loc.name}: ${w.found} of ${n} fish found`);
      S.el.setAttribute('aria-pressed', w.id === M.sel ? 'true' : 'false');
    }
    M.measure = true;
  }

  // the map's size: the island fitted into it (on a phone, into what the card at its foot leaves)
  function layoutMap() {
    const M = mapView, box = $('#wm-box');
    if (!M.R || !M.open) return;
    const w = box.clientWidth, h = box.clientHeight;
    if (w < 20 || h < 20) return;
    const compact = MAP_COMPACT.matches, panel = $('#wm-panel');
    if (compact && !M.expanded) M.miniH = panel.offsetHeight;
    const bottom = compact ? M.miniH + 6 : 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    const key = `${w}x${h}|${bottom}|${dpr}`;
    if (key !== M.size) { M.size = key; M.R.layout(w, h, dpr, { bottom }); }
    M.measure = true;
    placeSpots();
  }
  function placeSpots() {
    const M = mapView, R = M.R;
    if (!R) return;
    // the portholes' size suits the map's (so that on a small map they don't crowd each other)
    const ps = Math.round(clamp(R.rest.k * 86, 28, MAP_COMPACT.matches ? 40 : 54)), small = ps < 46;
    if (ps !== M.ps) {
      M.ps = ps;
      $('#wm-spots').style.setProperty('--ps', `${ps}px`);
      $('#m-map .wmap').classList.toggle('small', small);
      if (small !== M.small) { M.small = small; labelSpots(); }
      M.measure = true;
    }
    if (M.measure) {
      M.measure = false;
      for (const S of M.spots.values()) { S.tw = S.tag.offsetWidth; S.th = S.tag.offsetHeight; }
      const lg = $('#m-map .wm-legend');
      M.legend = lg && lg.offsetWidth ? { w: lg.offsetWidth, h: lg.offsetHeight } : null;
    }
    for (const S of M.spots.values()) {
      const p = WorldMap.SPOTS[S.w.id];
      if (!p) continue;
      const [x, y] = R.toScreen(p.x, p.y);
      S.x = x; S.y = y;
      S.el.style.left = `${x.toFixed(1)}px`; S.el.style.top = `${y.toFixed(1)}px`;
      // a badge over a porthole near the edge slides along to stay on the map
      if (S.badge) {
        const bw = S.bw || (S.bw = S.badge.offsetWidth);
        S.bx = clamp(x - bw / 2, 6, Math.max(6, R.w - bw - 6));
        S.badge.style.marginLeft = `${Math.round(S.bx - (x - bw / 2))}px`;
      }
    }
    placeTags();
  }

  /* The tags: each water's name goes below its porthole if it can, or above, beside or at a corner of
     it, wherever it covers no other tag, porthole, bobber or badge (nor the compass and the legend) and
     stays on the map; the water you fish is placed first, then the open ones, then the rest. Whatever
     still touches is then pushed apart. Each keeps its place while the map moves unless another is
     clearly better, so the names don't flicker from side to side as it leans in. */
  function placeTags() {
    const M = mapView, R = M.R, compact = M.small;
    const W = R.w, H = R.h - R.bottom, pad = 5, ps = M.ps || 54, pr = ps / 2 + (compact ? 5 : 7);
    // (a water the map has leaned away from, off its edge, keeps its name out of sight too)
    const seen = S => S.x > -pr && S.x < W + pr && S.y > -pr && S.y < R.h + pr;
    for (const S of M.spots.values()) if (!S.hidden && S.tw && !seen(S)) S.tag.style.visibility = 'hidden';
    const list = [...M.spots.values()].filter(S => !S.hidden && S.tw && seen(S));
    const area = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const obs = [];
    for (const S of list) {
      obs.push({ x0: S.x - pr, y0: S.y - pr, x1: S.x + pr, y1: S.y + pr });
      if (S.w.here) obs.push({ x0: S.x - 11, y0: S.y - pr - (compact ? 22 : 28), x1: S.x + 11, y1: S.y - pr });
      if (S.badge) { const bw = S.bw || 120, bh = S.badge.offsetHeight || 22, top = S.y - ps / 2 - (S.w.here ? (compact ? 34 : 42) : (compact ? 9 : 12)) - bh, x0 = S.bx != null ? S.bx : S.x - bw / 2; obs.push({ x0, y0: top, x1: x0 + bw, y1: top + bh }); }
    }
    if (M.legend) {
      obs.push({ x0: 8, y0: H - 76, x1: 78, y1: H - 6 });
      if (M.legend) obs.push({ x0: W - 14 - M.legend.w, y0: H - 14 - M.legend.h, x1: W - 14, y1: H - 14 });
    }
    const rank = S => (S.w.here ? 0 : !mapLocked(S.w) ? 1 : 2) * 100 + S.w.loc.level;
    const order = list.sort((a, b) => rank(a) - rank(b));
    const placed = [];
    for (const S of order) {
      const w = S.tw, h = S.th, g = ps / 2 + (compact ? 6 : 8), up = S.w.here ? (compact ? 22 : 28) : 0, d = g * 0.72;
      const C = [
        [S.x - w / 2, S.y + g], [S.x - w / 2, S.y - g - up - h], [S.x + g, S.y - h / 2], [S.x - g - w, S.y - h / 2],
        [S.x + d, S.y + d], [S.x - d - w, S.y + d], [S.x + d, S.y - d - h], [S.x - d - w, S.y - d - h],
      ];
      let best = null, bs = Infinity;
      C.forEach(([x, y], i) => {
        const cx = clamp(x, pad, Math.max(pad, W - w - pad)), cy = clamp(y, pad, Math.max(pad, H - h - pad));
        const r = { x0: cx, y0: cy, x1: cx + w, y1: cy + h };
        let sc = i * 3 + (Math.abs(cx - x) + Math.abs(cy - y)) * 0.6;
        for (const o of placed) sc += area(r, o) / 6;
        for (const o of obs) sc += area(r, o) / 10;
        if (S.slot === i) sc -= 8;
        if (sc < bs) { bs = sc; best = { r, i }; }
      });
      S.slot = best.i; S.r = best.r;
      placed.push(best.r);
    }
    // what still touches is pushed apart, along the way that frees it soonest (the later one moves)
    const shift = (r, dx, dy) => {
      const nx = clamp(r.x0 + dx, pad, Math.max(pad, W - (r.x1 - r.x0) - pad)), ny = clamp(r.y0 + dy, pad, Math.max(pad, H - (r.y1 - r.y0) - pad));
      const mx = nx - r.x0, my = ny - r.y0;
      r.x0 += mx; r.x1 += mx; r.y0 += my; r.y1 += my;
      return Math.abs(mx) + Math.abs(my);
    };
    for (let it = 0; it < 12; it++) {
      let moved = false;
      for (let a = 0; a < order.length; a++) {
        for (let b = a + 1; b < order.length; b++) {
          const A = order[a].r, B = order[b].r;
          const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          const vert = oy <= ox, dist = (vert ? oy : ox) + 3;
          const dir = vert ? ((B.y0 + B.y1) >= (A.y0 + A.y1) ? 1 : -1) : ((B.x0 + B.x1) >= (A.x0 + A.x1) ? 1 : -1);
          const done = shift(B, vert ? 0 : dist * dir, vert ? dist * dir : 0);
          // (held by the edge of the map: the other one makes room instead)
          if (done < dist - 0.5) shift(A, vert ? 0 : -(dist - done) * dir, vert ? -(dist - done) * dir : 0);
        }
      }
      if (!moved) break;
    }
    for (const S of order) { S.tag.style.transform = `translate(${Math.round(S.r.x0)}px, ${Math.round(S.r.y0)}px)`; S.tag.style.visibility = ''; }
  }

  /* ---------- picking a water, and going there ---------- */
  function onSpot(id) {
    const M = mapView, S = M.spots.get(id);
    if (!S || S.hidden || M.seq) return;
    const w = S.w, locked = mapLocked(w);
    if (M.sel !== id) { selectWater(id); if (locked) wiggle(S); return; }
    // the second tap: go (or, where you are, back to fishing)
    if (locked) { wiggle(S); Sound.play('deny'); return; }
    if (w.here) { closeModal('#m-map'); return; }
    travel(id);
  }
  function wiggle(S) {
    if (UIFX.reduced()) return;
    S.el.classList.remove('wiggle'); void S.el.offsetWidth; S.el.classList.add('wiggle');
    setTimeout(() => S.el.classList.remove('wiggle'), 450);
  }
  function selectWater(id, quiet) {
    const M = mapView;
    if (M.sel === id) return;
    const was = M.spots.get(M.sel);
    if (was) { was.el.classList.remove('sel'); was.tag.classList.remove('sel'); was.el.setAttribute('aria-pressed', 'false'); }
    M.sel = id;
    const S = M.spots.get(id);
    if (S) { S.el.classList.add('sel'); S.tag.classList.add('sel'); S.el.setAttribute('aria-pressed', 'true'); }
    renderPanel(id, true);
    if (!quiet) Sound.play('click');
  }

  /* ---------- the panel: the water picked ---------- */
  function panelFoot(w) {
    const loc = w.loc;
    if (mapView.pending.includes(w.id)) return `<span class="lock-pill">${LOCK_SVG}Opening…</span>`;
    if (w.here) return `<span class="here-pill">${PLACE_SVG}You are fishing here</span><span class="hint">Tap another water to travel</span>`;
    if (w.open) return `<span class="hour">${loc.time}</span><button type="button" class="primary-btn wm-go" aria-label="Travel to ${loc.name}">Travel here${CHEV_SVG}</button>`;
    const need = xpToReach(loc.level), left = Math.max(0, need - save.xp), pct = need ? clamp(save.xp / need, 0, 1) * 100 : 0;
    return `<div><span class="lock-pill">${LOCK_SVG}Level ${loc.level} · ${fmt(left)} XP to go</span><div class="wm-xp" role="img" aria-label="${Math.floor(pct)}% of the way"><i style="width:${pct.toFixed(1)}%"></i></div></div><span class="hint">You're level ${lvl().level}</span>`;
  }
  function renderPanel(id, swap) {
    const M = mapView, w = M.W.find(x => x.id === id), panel = $('#wm-panel');
    if (!w) return;
    const loc = w.loc, n = w.species.length, locked = mapLocked(w), odds = oddsText(loc), tint = tintOf(id);
    let fish = '';
    for (const r of RARITY_ORDER) {
      const ids = Object.keys(loc.fish[r] || {});
      if (!ids.length) continue;
      const got = ids.filter(f => save.caught[f]).length;
      fish += `<section class="fp-group" style="--rc:${RARITIES[r].color}"><h4><i></i>${RARITIES[r].name}<span>${got} of ${ids.length}</span></h4><div class="fp-grid">`;
      for (const f of ids) {
        fish += save.caught[f]
          ? `<button type="button" class="fp-fish caught" data-id="${f}" title="${SPECIES[f].name}"><canvas width="1" height="1"></canvas><span>${SPECIES[f].name}</span></button>`
          : `<div class="fp-fish unknown" data-id="${f}" title="Not caught yet"><canvas width="1" height="1"></canvas><span>???</span></div>`;
      }
      fish += '</div></section>';
    }
    panel.innerHTML = `
      <button type="button" class="wm-grab" aria-label="${M.expanded ? 'Show less' : `Show the fish of ${loc.name}`}" aria-expanded="${M.expanded}"></button>
      <div class="wm-pscroll">
        <button type="button" class="wm-mini" aria-label="${loc.name}: ${w.found} of ${n} fish found. Show its fish">
          <span class="th${locked ? ' locked' : ''}" style="--tint:${tint}"><canvas></canvas></span>
          <span class="mt"><b class="nm">${loc.name}</b><span class="hr">${loc.time}</span><span class="ct">${ringSVG(w.found, n, 7, 2.4)}<span><b>${w.found}</b>/${n} fish found</span></span></span>
          <span class="more">Fish${CHEV_SVG}</span>
        </button>
        <div class="wm-banner${locked ? ' locked' : ''}" style="--tint:${tint}"><canvas aria-hidden="true"></canvas>${w.here ? '<span class="vb">You are here</span>' : ''}${locked ? `<div class="wm-bfog">${LOCK_SVG}</div>` : ''}<div class="t"><h3>${loc.name}</h3><span>${loc.time}</span></div></div>
        <p class="wm-blurb">${loc.blurb}</p>
        <div class="wm-stats">
          <div class="wm-bigring">${ringSVG(w.found, n, 21, 5)}<b>${w.found}</b></div>
          <div class="wm-st"><div class="lbl"><b>${w.found} of ${n}</b> fish found here</div>
            <div class="odds" role="img" aria-label="Bite odds: ${odds.map(o => `${RARITIES[o.r].name} ${o.label}`).join(', ')}">${odds.map(o => `<i style="flex:${Math.max(o.pct, 1.5)};background:${RARITIES[o.r].color}"></i>`).join('')}</div>
            <div class="odds-legend">${odds.map(o => `<span><b style="color:${RARITIES[o.r].color}">${o.label}</b> ${RARITIES[o.r].name}</span>`).join('')}</div></div>
        </div>
        <div class="wm-fish">${fish}</div>
      </div>
      <div class="wm-pfoot">${panelFoot(w)}</div>`;
    if (swap && !UIFX.reduced()) { const sc = panel.querySelector('.wm-pscroll'); sc.classList.add('swap-in'); setTimeout(() => sc.classList.remove('swap-in'), 360); }
    M.banner = { loc, cv: panel.querySelector('.wm-banner canvas'), t: 8 + Math.random() * 20, drawn: false, still: locked, acc: 1 };
    M.fishDone = false; M.miniDone = false;
    fillFish();
  }
  // the panel's buttons (bound once: the panel is redrawn for every water picked)
  $('#wm-panel').addEventListener('click', e => {
    const M = mapView;
    if (!M.open) return;
    const t = e.target;
    if (t.closest('.wm-go')) { if (!M.seq) travel(M.sel); return; }
    if (t.closest('.wm-grab')) { setExpanded(!M.expanded); return; }
    if (t.closest('.wm-mini')) { setExpanded(true); return; }
    const f = t.closest('.fp-fish.caught');
    if (f) { Sound.play('open'); openReveal({ id: f.dataset.id }, 'view', 'map'); }
  });
  // a swipe on the card's handle or its head pulls it up or lets it down
  (() => {
    let y0 = null;
    const panel = $('#wm-panel');
    panel.addEventListener('pointerdown', e => { y0 = MAP_COMPACT.matches && e.target.closest('.wm-grab, .wm-mini') ? e.clientY : null; });
    panel.addEventListener('pointerup', e => {
      if (y0 == null) return;
      const dy = e.clientY - y0;
      y0 = null;
      if (Math.abs(dy) < 28) return;
      setExpanded(dy < 0);
      panel.addEventListener('click', ev => ev.stopPropagation(), { capture: true, once: true });
    });
  })();
  function setExpanded(on, instant) {
    const M = mapView, panel = $('#wm-panel');
    if (!!M.expanded === on) return;
    const top0 = panel.getBoundingClientRect().top;
    M.expanded = on;
    panel.classList.toggle('expanded', on);
    const g = panel.querySelector('.wm-grab');
    if (g) { g.setAttribute('aria-expanded', String(on)); g.setAttribute('aria-label', on ? 'Show less' : 'Show the fish of this water'); }
    if (on) { const sc = panel.querySelector('.wm-pscroll'); if (sc) sc.scrollTop = 0; fillFish(); }
    if (!instant && MAP_COMPACT.matches && !UIFX.reduced() && panel.animate) {
      const dy = top0 - panel.getBoundingClientRect().top;
      panel.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2, .9, .3, 1)' });
    }
    Sound.play('click');
  }
  // the fish: caught ones lit, as in the journal; the rest as outlines (drawn only once they can be seen)
  function fillFish() {
    const M = mapView, panel = $('#wm-panel');
    if (M.fishDone || (MAP_COMPACT.matches && !M.expanded)) return;
    M.fishDone = true;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    panel.querySelectorAll('.fp-fish').forEach(t => {
      const cv = t.querySelector('canvas'), cw = 52, ch = 30;
      cv.width = cw * dpr; cv.height = ch * dpr;
      const x = cv.getContext('2d'), id = t.dataset.id;
      if (t.classList.contains('caught')) x.drawImage(FishGL.render(id, 2, cw * dpr, ch * dpr, { fit: 0.96, still: true }), 0, 0);
      else {
        FishArt.drawFitted(x, id, 2, cw * dpr / 2, ch * dpr / 2, cw * dpr * 0.94, ch * dpr * 0.94);
        x.globalCompositeOperation = 'source-in';
        x.fillStyle = 'rgba(128,150,172,0.26)'; x.fillRect(0, 0, cv.width, cv.height);
      }
    });
  }

  /* ---------- the pictures: each porthole's (still) and the panel's (living) ---------- */
  function mapGL() {
    if (!settings.gl) return null;
    if (mapView.glTried) return mapView.gl && mapView.gl.ok ? mapView.gl : null;
    mapView.glTried = true;
    if (!useGPU()) return null;
    try {
      const inst = WaterGL.create(), c = document.createElement('canvas');
      if (inst.init(c)) mapView.gl = inst;
    } catch (e) { mapView.gl = null; }
    return mapView.gl;
  }
  // a small still of a water (made once a visit to the game: making one takes a moment)
  function thumbOf(id) {
    let c = mapView.thumbs.get(id);
    if (c) return c;
    const tw = 240, th = 150, s = tw / VISTA.w, t = 9;
    const v = Scenes.vista(id, VISTA.w, VISTA.h, s, false);
    c = document.createElement('canvas'); c.width = tw; c.height = th;
    const x = c.getContext('2d');
    v.step(0.05, t);
    x.setTransform(s, 0, 0, s, 0, 0);
    v.back(x, t); v.front(x, t);
    mapView.thumbs.set(id, c);
    return c;
  }
  // a still painted into a canvas, filling it (a porthole sees the middle of the view, a little closer)
  function paintThumb(id, cv, zoom) {
    const src = thumbOf(id), r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (r.width < 2) return false;
    const pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const a = pw / ph, base = src.width / src.height > a ? [src.height * a, src.height] : [src.width, src.width / a];
    const sw = base[0] / zoom, sh = base[1] / zoom;
    const x = cv.getContext('2d');
    x.drawImage(src, (src.width - sw) / 2, (src.height - sh) * 0.42, sw, sh, 0, 0, pw, ph);
    cv.classList.add('live');
    return true;
  }
  function thumbStep() {
    const M = mapView;
    // one picture a frame: the card's own first (on a phone), then the portholes
    if (MAP_COMPACT.matches && !M.miniDone) {
      const cv = $('#wm-panel .wm-mini .th canvas');
      if (cv && paintThumb(M.sel, cv, 1.1)) { M.miniDone = true; return; }
    }
    for (const S of M.spots.values()) {
      if (S.thumb || S.hidden) continue;
      S.thumb = true;
      // (a water under fog shows only the fog, until it opens)
      if (!S.w.open) continue;
      if (paintThumb(S.w.id, S.cv, 2)) return;
      S.thumb = false;
      return;
    }
  }
  // the picture of a water at this size, built once and kept (building one is a little slow: at most one a frame)
  function vistaFor(C, mayBuild) {
    const r = C.cv.getBoundingClientRect(), dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const pw = Math.max(2, Math.round(r.width * dpr)), ph = Math.max(2, Math.round(r.height * dpr));
    if (r.width < 4) return null;
    const gl = !!mapGL(), key = `${C.loc.id}|${pw}x${ph}|${gl ? 'gl' : '2d'}`;
    let v = mapView.built.get(key);
    if (!v) {
      if (!mayBuild) return null;
      v = Scenes.vista(C.loc.id, VISTA.w, VISTA.h, pw / VISTA.w, gl);
      v.key = key; v.pw = pw; v.ph = ph;
      mapView.built.set(key, v);
      if (mapView.built.size > 6) mapView.built.delete(mapView.built.keys().next().value);
    }
    if (C.cv.width !== pw || C.cv.height !== ph) { C.cv.width = pw; C.cv.height = ph; C.drawn = false; }
    return v;
  }
  function paintVista(C, v) {
    const x = C.cv.getContext('2d'), k = v.pw / VISTA.w, gi = v.gl ? mapGL() : null;
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (gi) {
      gi.resize(v.pw, v.ph);
      if (!gi.use(v.key)) gi.setScene(v.bg, v.mask, v.meta(), v.key);
      gi.render({ t: C.t, calm: UIFX.reduced(), dyn: v.dyn(C.t) });
      x.drawImage(gi.canvas, 0, 0, v.pw, v.ph);
    } else {
      x.clearRect(0, 0, v.pw, v.ph);
      x.setTransform(k, 0, 0, k, 0, 0);
      v.back(x, C.t);
    }
    x.setTransform(k, 0, 0, k, 0, 0);
    v.front(x, C.t);
    if (!C.drawn) C.cv.classList.add('live');
    C.drawn = true;
  }
  // the panel's picture: alive at 30 frames a second (15 with the 2D painter); a water under fog, still
  function bannerStep(dt) {
    const M = mapView, C = M.banner;
    if (!C || !C.cv.isConnected || (MAP_COMPACT.matches && !M.expanded)) return;
    C.acc += dt;
    const gpu = !!mapGL();
    if (C.drawn && (C.still || C.acc < (gpu ? 1 / 30 : 1 / 15))) return;
    const step = Math.min(0.15, C.acc);
    C.acc = 0;
    const v = vistaFor(C, true);
    if (!v) return;
    if (!C.still || !C.drawn) { C.t += step; v.step(step, C.t); }
    paintVista(C, v);
  }
  function mapFrame(rdt) {
    const M = mapView;
    if (!M.open || !M.R || $('#m-map').hidden) return;
    // (while something is open over the map, such as a fish's page, it rests)
    if (modalStack[modalStack.length - 1] !== $('#m-map')) return;
    M.R.calm = UIFX.reduced();
    const lively = M.R.busy();
    M.acc += rdt;
    if (!lively && M.acc < 1 / 30) return;
    const dt = Math.min(0.1, M.acc);
    M.acc = 0;
    M.R.frame(dt);
    if (lively || M.place) { M.place = false; placeSpots(); }
    thumbStep();
    bannerStep(dt);
  }

  /* ---------- waters opening before your eyes ---------- */
  function runFresh() {
    const M = mapView, tk = M.token, ok = () => M.open && tk === M.token;
    const list = M.pending.slice(), rise = M.ember === 'rise';
    let last = null;
    M.seq = true;
    const next = () => {
      if (!ok()) return;
      const id = list.shift();
      if (id) { last = id; liftFog(id, () => setTimeout(next, M.R.calm ? 100 : 350)); return; }
      if (rise) { last = 'emberfern'; riseEmber(finish); return; }
      finish();
    };
    const finish = () => {
      if (!ok()) return;
      M.seq = null;
      if (last && M.sel !== last) selectWater(last, true);
    };
    next();
  }
  function markSeen(id) {
    if (!Array.isArray(save.mapSeen)) save.mapSeen = [];
    if (!save.mapSeen.includes(id)) { save.mapSeen.push(id); persist(); }
  }
  // a water's fog lifting: the lock springs, the fog breaks up and blows away, the colour comes back
  function liftFog(id, then) {
    const M = mapView, tk = M.token, ok = () => M.open && tk === M.token, S = M.spots.get(id);
    if (!S) { then(); return; }
    markSeen(id);
    selectWater(id, true);
    S.el.classList.add('fresh');
    const lock = () => {
      if (!ok()) return;
      Sound.play('unlock');
      S.el.classList.add('opening');
      const bn = $('#wm-panel .wm-banner');
      if (bn && M.sel === id) { bn.classList.remove('locked'); const f = bn.querySelector('.wm-bfog'); if (f) f.style.opacity = '0'; if (M.banner) M.banner.still = false; }
      setTimeout(() => {
        if (!ok()) return;
        S.el.classList.remove('locked', 'opening');
        M.pending = M.pending.filter(p => p !== id);
        const done = S.el.querySelector('.wm-ring .done'), L = 2 * Math.PI * 34;
        if (done) done.style.strokeDasharray = `${(S.w.found / S.w.species.length * L).toFixed(1)} ${L.toFixed(1)}`;
        labelSpots(); placeSpots();
      }, UIFX.reduced() ? 0 : 1000);
    };
    const end = () => {
      if (!ok()) return;
      M.pending = M.pending.filter(p => p !== id);
      if (S.badge) S.badge.remove();
      S.bw = 0; S.badge = document.createElement('span');
      S.badge.className = 'wm-badge';
      S.badge.textContent = 'Newly opened';
      S.el.querySelector('.wm-port').appendChild(S.badge);
      M.measure = true; M.place = true;
      if (M.sel === id) { const f = $('#wm-panel .wm-pfoot'); if (f) f.innerHTML = panelFoot(S.w); }
      then();
    };
    if (WorldMap.ready && M.R) M.R.unlock(id, { lock, done: end });
    else { setTimeout(lock, 300); setTimeout(end, 1500); }
  }
  // Emberfern rising out of the sea: the water glows and boils, then the rock, the volcano, green and fire
  function riseEmber(then) {
    const M = mapView, tk = M.token, ok = () => M.open && tk === M.token, S = M.spots.get('emberfern');
    markSeen('emberfern');
    if (!S) { then(); return; }
    Sound.play('rumble');
    const reveal = () => {
      if (!ok()) return;
      M.ember = 'shown';
      S.hidden = false;
      S.el.classList.remove('hide'); S.tag.classList.remove('hide');
      if (!UIFX.reduced()) S.el.classList.add('rise');
      S.el.classList.add('ember');
      if (S.badge) S.badge.remove();
      S.bw = 0; S.badge = document.createElement('span');
      S.badge.className = 'wm-badge ember';
      S.badge.textContent = 'New water discovered';
      S.el.querySelector('.wm-port').appendChild(S.badge);
      Sound.play('unlock');
      buildMapHead();
      M.measure = true; M.place = true;
      selectWater('emberfern', true);
    };
    if (WorldMap.ready && M.R) M.R.emerge({ reveal, done: () => { if (ok()) then(); } });
    else { reveal(); setTimeout(then, 400); }
  }

  function travel(id) {
    if (id === save.loc) return;
    closeModal('#m-map', true);
    ui.veil.classList.add('on');
    Sound.play('travel');
    setTimeout(() => {
      save.loc = id;
      if (locById(id).series >= 2) { if (!Array.isArray(save.newSeen)) save.newSeen = []; if (!save.newSeen.includes(id)) save.newSeen.push(id); }
      persist();
      syncScene(true);
      resetShoal();
      Flourish.setLocation(id, G.t);
      if (Sound.ready) Sound.startAmbient(id);
      toIdle();
      ui.veil.classList.remove('on');
      toast(locById(id).blurb, null, 4200);
    }, 650);
  }

  /* ---------- journal ---------- */
  function buildRecords() {
    const r = save.records, s = save.stats;
    const name = id => SPECIES[id].name;
    const cell = (label, value, sub) => `<div><dt>${label}</dt><dd>${value}</dd>${sub ? `<span>${sub}</span>` : ''}</div>`;
    $('#records').innerHTML =
      cell('Fish caught', fmt(save.total)) +
      cell('Fish sold', fmt(s.sold), s.released ? `${fmt(s.released)} released` : '') +
      cell('Moonpearls earned', pearlsHTML(s.earned)) +
      cell('Rarest catch', r.rarest ? `<b style="color:${RARITIES[SPECIES[r.rarest.id].rarity].color}">${RARITIES[SPECIES[r.rarest.id].rarity].name}</b>` : '—', r.rarest ? name(r.rarest.id) : '') +
      cell('Heaviest', r.heaviest ? kgText(r.heaviest.kg) : '—', r.heaviest ? name(r.heaviest.id) : '') +
      cell('Longest', r.longest ? `${Math.round(r.longest.cm)} cm` : '—', r.longest ? name(r.longest.id) : '') +
      cell('Most valuable', r.priciest ? pearlsHTML(r.priciest.value) : '—', r.priciest ? name(r.priciest.id) : '');
  }

  function buildJournal() {
    const root = $('#journal');
    root.innerHTML = '';
    // (the fish of a water no map shows are not here, even as outlines, until it opens; one you have
    // somehow come by already, from a trade, is)
    const KNOWN = knownSpecies(lvl().level, save.caught);
    const found = KNOWN.filter(id => save.caught[id]).length;
    $('#journal-count').textContent = `${found} of ${KNOWN.length} species discovered. Records stay here even after you sell a fish.`;
    buildRecords();
    // a row of the rarities, each jumping to its fish (pinned under the header as you scroll)
    const jt = document.createElement('nav');
    jt.className = 'tabs jtabs'; jt.setAttribute('aria-label', 'Jump to a rarity');
    jt.innerHTML = RARITY_ORDER.map(r => { const ids = KNOWN.filter(id => SPECIES[id].rarity === r); return `<button type="button" class="tab" data-jump="${r}" style="--rc:${RARITIES[r].color}"><i></i>${RARITIES[r].name}<small>${ids.filter(id => save.caught[id]).length}/${ids.length}</small></button>`; }).join('');
    // (and the festival fish, a page of their own: js/festival.js)
    const FJ = Festival.journalHTML(save, kgText);
    jt.insertAdjacentHTML('beforeend', `<button type="button" class="tab" data-jump="festival" style="--rc:#ffb4a0"><i></i>Festival<small>${FJ.n}/${FJ.total}</small></button>`);
    jt.addEventListener('click', e => {
      const b = e.target.closest('[data-jump]');
      if (!b) return;
      Sound.play('click');
      const sec = root.querySelector(`[data-r="${b.dataset.jump}"]`);
      if (sec) sec.scrollIntoView({ block: 'start', behavior: UIFX.reduced() ? 'auto' : 'smooth' });
    });
    root.appendChild(jt);
    for (const r of RARITY_ORDER) {
      const ids = KNOWN.filter(id => SPECIES[id].rarity === r);
      const sec = document.createElement('section');
      sec.className = 'jgroup';
      sec.dataset.r = r;
      sec.style.setProperty('--rc', RARITIES[r].color);
      sec.innerHTML = `<h3><i></i>${RARITIES[r].name}<span>${ids.filter(id => save.caught[id]).length} / ${ids.length}</span></h3><div class="jgrid"></div>`;
      const grid = sec.querySelector('.jgrid');
      for (const id of ids) {
        const rec = save.caught[id];
        const sp = SPECIES[id];
        const card = document.createElement(rec ? 'button' : 'div');
        card.className = 'jcard' + (rec ? '' : ' unknown');
        if (rec) { card.type = 'button'; card.addEventListener('click', () => { Sound.play('open'); openReveal({ id }, 'view', 'journal'); }); }
        card.innerHTML = `<canvas data-fish="${id}" data-known="${rec ? 1 : 0}" aria-hidden="true"></canvas>
          <span class="jname">${rec ? sp.name : '???'}</span>
          <span class="jmeta">${rec ? `×${fmt(rec.n)} · ${kgText(rec.best || 0)}${rec.len ? ` · ${Math.round(rec.len)} cm` : ''}` : `Best odds: ${bestWater(id).name}`}</span>`;
        grid.appendChild(card);
      }
      root.appendChild(sec);
    }
    const fs = document.createElement('section');
    fs.className = 'jgroup festival';
    fs.dataset.r = 'festival';
    fs.style.setProperty('--rc', '#ffb4a0');
    fs.innerHTML = `<h3><i></i>Festival fish<span>${FJ.n} / ${FJ.total}</span></h3><p class="jfest-note">Nine fish that live in no water of their own: each comes only with its festival, one week a year.</p><div class="jgrid"></div>`;
    const fg = fs.querySelector('.jgrid');
    for (const c of FJ.cards) {
      const card = document.createElement(c.rec ? 'button' : 'div');
      card.className = 'jcard' + (c.rec ? '' : ' unknown');
      if (c.rec) { card.type = 'button'; card.addEventListener('click', () => { Sound.play('open'); openReveal({ id: c.id }, 'view', 'journal'); }); }
      card.innerHTML = c.html;
      fg.appendChild(card);
    }
    root.appendChild(fs);
  }

  function drawThumbs() {
    document.querySelectorAll('#journal canvas[data-fish]').forEach(c => {
      const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(w * d); c.height = Math.round(h * d);
      const x = c.getContext('2d');
      x.setTransform(d, 0, 0, d, 0, 0);
      const known = c.dataset.known === '1';
      if (known) {
        FishArt.drawShowcase(x, c.dataset.fish, 0.6, w / 2, h / 2, w * 0.92, h * 0.9, { auraR: Math.max(w, h) * 0.5, maskW: w, maskH: h, noFish: true });
        x.drawImage(FishGL.render(c.dataset.fish, 0.6, w * d, h * d, { still: true, fit: 0.94 }), 0, 0, w, h);
      } else {
        FishArt.drawFitted(x, c.dataset.fish, 0.6, w / 2, h / 2, w * 0.92, h * 0.9);
      }
      if (!known) {
        x.globalCompositeOperation = 'source-in';
        x.fillStyle = 'rgba(150,175,200,0.16)';
        x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'source-over';
      }
    });
  }

  /* The water where a single cast is most likely to hook this species. */
  function bestWater(id) {
    const r = SPECIES[id].rarity;
    let best = null, bestP = -1;
    for (const loc of shownWaters(lvl().level)) {
      const table = loc.fish[r];
      if (!table || !table[id] || !loc.rarity[r]) continue;
      const odds = rarityOdds(loc, null);
      const sTotal = Object.values(table).reduce((a, b) => a + b, 0);
      const pr = odds[r] * (table[id] / sTotal);
      if (pr > bestP) { bestP = pr; best = loc; }
    }
    return best || LOCATIONS[0];
  }

  function openJournal() {
    if (!canUseMenus()) return;
    buildJournal();
    openModal('#m-journal');
    Sound.play('open');
    requestAnimationFrame(drawThumbs);
  }

  const canUseMenus = () => !['bite', 'reeling', 'landing'].includes(G.phase);
  // what the game was doing when something went wrong (js/report.js): no names, no save
  Report.setContext(() => {
    const top = modalStack.length ? modalStack[modalStack.length - 1].id : null;
    return { phase: G.phase, loc: save.loc, lvl: lvl().level, fish: save.net.length, tanks: save.netTier + 1, menu: top, gl: !!sceneMode(), tank: Tank.state ? Tank.state() : null, signed: !!Sync.uid };
  });
  // each menu's header height, for the tabs pinned beneath it on a phone (index.html, "Phones")
  if (window.ResizeObserver) {
    const headRO = new ResizeObserver(es => { for (const e of es) { const c = e.target.closest('.card'); if (c) c.style.setProperty('--head-h', e.target.offsetHeight + 'px'); } });
    document.querySelectorAll('.card.sheet > .sheet-head').forEach(h => headRO.observe(h));
  }
  const openShop = tab => { if (canUseMenus()) Shop.open(tab); };

  $('#btn-place').addEventListener('click', openMap);
  $('#btn-journal').addEventListener('click', openJournal);
  $('#btn-shop').addEventListener('click', () => openShop());
  ui.pearlBtn.addEventListener('click', () => openShop());
  ui.netBtn.addEventListener('click', () => Tank.open({ check: true }));
  ui.baitBtn.addEventListener('click', () => openShop('bait'));
  function toggleSound() {
    save.sound = !save.sound;
    persist();
    unlockAudio();
    Sound.setEnabled(save.sound);
    updateHUD();
    syncSettingsUI();
  }
  $('#btn-sound').addEventListener('click', toggleSound);
  $('#btn-settings').addEventListener('click', e => openSettings(e.currentTarget));
  $('#btn-board').addEventListener('click', e => Social.open(e.currentTarget));

  /* ================= Settings =================
     Graphics: the rich renderer (the shimmering water, lit fish and glass, all drawn on the GPU) can
     be turned off for the simpler 2D look of the original game, which is lighter on a phone; the frame
     rate can be halved to 30 to save battery; the picture can be drawn at a lower sharpness; and the
     moving sky and weather can be lightened. Comfort: motion can be reduced (as on a device set to
     reduce motion: the menus fade and settle in place rather than moving, and a catch makes the classic
     leap; nothing else changes, least of all the fight), the screen shake and vibration turned off, and
     the sound. Account: signing in and out, as in the account sheet. Every change applies at
     once, and is kept on this device. */
  const canGPU = () => GLON && WaterGL.ok;
  const sw = (key, on, dis) => `<button type="button" class="switch" role="switch" aria-checked="${!!on}" data-set="${key}" aria-labelledby="set-${key}"${dis ? ' disabled' : ''}></button>`;
  const row = (key, title, note, ctrl, cls = '') => `<div class="set-row ${cls}"><span class="set-text"><b id="set-${key}">${title}</b><small>${note}</small></span>${ctrl}</div>`;
  function settingsHTML() {
    const seg = (key, opts, val, dis) => `<div class="seg" role="radiogroup" aria-labelledby="set-${key}" data-seg="${key}" style="--n:${opts.length};--at:${Math.max(0, opts.findIndex(o => o[0] === val))}">${opts.map(([v, label]) => `<button type="button" role="radio" aria-checked="${v === val}" data-set="${key}" data-v="${v}"${dis ? ' disabled' : ''}>${label}</button>`).join('')}</div>`;
    // (away: the device can show them, but has taken the GPU back for now, and the 2D look fills in until it
    // returns; the player's choice stands and the switch says so)
    const gpu = canGPU(), away = GLON && !gpu;
    return `${fishingHTML()}<section class="set-group"><h3>Graphics</h3><div class="set-list">
        ${row('gl', 'Rich graphics', gpu ? 'Shimmering water, glowing light and glassy fish. Turn off for the simpler 2D look: lighter on your phone and its battery.' : away ? 'Paused for a moment: your device has taken the graphics back (the app was put away, or memory ran short). The simpler 2D look fills in until they return on their own. Your choice is kept.' : 'This device can’t show them, so the simpler 2D look is used.', sw('gl', GLON && settings.gl, !GLON), GLON ? '' : 'off')}
        ${row('fps', 'Frame rate', '30 a second saves battery', seg('fps', [[60, '60'], [30, '30']], settings.fps), 'stack')}
        ${row('sharp', 'Sharpness', 'Lower draws fewer pixels: smoother on older phones', seg('sharp', [['auto', 'Full'], ['low', 'Lower']], settings.sharp), 'stack')}
        ${row('lite', 'Lighter scenery', 'Less work for the moving sky and weather', sw('lite', settings.lite))}
      </div></section>
      <section class="set-group set-comfort"><h3>Comfort</h3><div class="set-list">
        ${row('motion', 'Reduce motion', 'Menus settle in place instead of moving, and a catch makes a simple leap. Off follows your device.', sw('motion', settings.motion === 'reduce'))}
        ${row('shake', 'Screen shake', 'The jolt of the view when a big fish breaks the water', sw('shake', settings.shake))}
        ${row('haptics', 'Vibration', !Haptics.supported ? 'This device or browser can\'t vibrate.' : Haptics.way === 'switch' ? 'A tap in your hand at a bite, a kick and a catch. On iPhone, Safari taps lightly (iOS 18 and later).' : 'A buzz in your hand at a bite, a kick and a catch. Soft is gentle; Strong is the full feel.', seg('haptics', [['off', 'Off'], ['soft', 'Soft'], ['strong', 'Strong']], Haptics.supported ? settings.haptics : 'off', !Haptics.supported), 'stack' + (Haptics.supported ? '' : ' off'))}
        ${row('sound', 'Sound', 'Music and the sounds of the water', sw('sound', save.sound))}
      </div></section>
      ${Notify.sectionHTML(row, sw)}
      ${appRowHTML(row)}
      <section class="set-group"><h3>Help</h3><div class="set-list">
        ${row('reports', 'Send problem reports', 'If something goes wrong, the game sends a short, anonymous note of what happened and on what kind of device (never your name or save), so it can be fixed.', sw('reports', !Report.off))}
        ${row('replog', 'Problems on this device', `${Report.log().length ? `${Report.log().length} noted. Copy them to send by hand.` : 'None noted.'}`, `<button type="button" class="secondary-btn set-app" data-set="replog"${Report.log().length ? '' : ' disabled'}>Copy</button>`)}
      </div></section>
      ${Sync.enabled ? '<section class="set-group"><h3>Account</h3><div class="set-list set-acct"><div class="sync-pane"></div></div></section>' : ''}
      ${tipHTML()}
      <div class="set-foot"><button type="button" class="text-btn" data-set="reset">Back to the defaults</button></div>`;
  }
  // the perfect catch, for anyone who owns Heirloom gear: on or off, kept in the save (so on every device)
  function fishingHTML() {
    if (!heirOwned()) return '';
    return `<section class="set-group set-fishing"><h3>Fishing</h3><div class="set-list">
        ${row('snap', 'Perfect catch', 'With Heirloom gear, tap the instant a fish bites to snatch it straight out. Off, you reel in every fish; your gear keeps its other strengths. Saved with your progress.', sw('snap', !(save.snap && save.snap.off)))}
      </div></section>`;
  }
  // Tidesong as an app (js/app.js): Install, or a word that this is it
  const APP_DL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10.5M7.8 10.6 12 14.8l4.2-4.2"/><path d="M5 16.5v1.8A1.7 1.7 0 0 0 6.7 20h10.6a1.7 1.7 0 0 0 1.7-1.7v-1.8"/></svg>';
  const APP_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function appRowHTML(row) {
    const w = App.way();
    if (w === 'none') return '';
    const r = w === 'installed'
      ? row('app', 'Tidesong app', 'You’re playing the installed app: its own icon, full screen, and it plays offline.', `<span class="set-installed">${APP_OK}Installed</span>`)
      : row('app', 'Install as an app', App.mobile ? 'Its own icon on your home screen, full screen with no browser bars, and it plays offline' : 'Its own window and a place in your Start menu or dock, and it plays offline', `<button type="button" class="primary-btn set-app" data-set="app">${APP_DL}Install</button>`);
    return `<section class="set-group"><h3>App</h3><div class="set-list">${r}</div></section>`;
  }
  /* The tip jar: a quiet row at the foot of the Settings, for players who'd like to thank the developer.
     It opens the tip page in a new tab (or the browser, from the installed app), and the game says thank
     you once the player comes back to it. */
  const TIP_URL = 'https://tiptopjar.com/theodorem';
  const TIP_CUP = '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="steam" d="M12.5 10.5c-1.6-1.7 1.6-3.3 0-5"/><path class="steam s2" d="M17.5 10.5c-1.6-1.7 1.6-3.3 0-5"/>'
    + '<path class="cup" d="M6.5 13h16v6.5a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path class="cup-handle" d="M22.5 15h1.6a2.9 2.9 0 0 1 0 5.8h-2.2"/><path class="cup-plate" d="M5 28h19.5"/></svg>';
  const TIP_GO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8"/><path d="M18 14v3.5A1.5 1.5 0 0 1 16.5 19h-10A1.5 1.5 0 0 1 5 17.5v-10A1.5 1.5 0 0 1 6.5 6H10"/></svg>';
  function tipHTML() {
    return `<section class="set-group set-tip"><h3>Tip jar</h3><div class="set-list">
        <a class="tip-row" href="${TIP_URL}" target="_blank" rel="noopener noreferrer" aria-label="Buy the developer a coffee. Opens the tip jar in a new tab.">
          <span class="tip-cup">${TIP_CUP}</span>
          <span class="set-text"><b>Buy the developer a coffee</b><small>Tidesong is free to play. If it's brought you a calm moment or two, you can leave a tip.</small></span>
          <span class="tip-go">${TIP_GO}</span>
        </a>
      </div></section>`;
  }
  // (thanked once a session, when the player comes back from the tip page)
  const tip = { out: 0, thanked: false };
  function tipBack() {
    if (!tip.out || document.hidden) return;
    const away = Date.now() - tip.out;
    if (away < 2500) return;
    tip.out = 0;
    if (tip.thanked) return;
    tip.thanked = true;
    setTimeout(() => toast('Thank you for stopping by the tip jar!', '#e8c46c', 4200), 450);
  }
  document.addEventListener('visibilitychange', tipBack);
  window.addEventListener('focus', tipBack);
  const setBody = $('#settings-body');
  setBody.addEventListener('click', e => {
    if (!e.target.closest('.tip-row')) return;
    Sound.play('click');
    tip.out = Date.now();
  });
  function openSettings(from) {
    setBody.innerHTML = settingsHTML();
    Sync.render();
    openModal('#m-settings', from);
  }
  // the switches and choices follow the settings in place (so each slides rather than redraws)
  function syncSettingsUI() {
    if ($('#m-settings').hidden) return;
    const val = { gl: GLON && settings.gl, lite: settings.lite, motion: settings.motion === 'reduce', shake: settings.shake, sound: save.sound, reports: !Report.off, snap: !(save.snap && save.snap.off) };
    setBody.querySelectorAll('.switch').forEach(b => { if (b.dataset.set in val) b.setAttribute('aria-checked', String(!!val[b.dataset.set])); });
    setBody.querySelectorAll('.seg').forEach(g => {
      const opts = [...g.querySelectorAll('button')], cur = g.dataset.seg === 'haptics' && !Haptics.supported ? 'off' : String(settings[g.dataset.seg]);
      opts.forEach((b, i) => { b.setAttribute('aria-checked', String(b.dataset.v === cur)); if (b.dataset.v === cur) g.style.setProperty('--at', i); });
    });
  }
  // the Notifications section, as it is now: its switches slide in place when only they have changed
  function refreshNotify() {
    if ($('#m-settings').hidden) return;
    const cur = setBody.querySelector('.set-notify'), html = Notify.sectionHTML(row, sw);
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    const nu = tpl.content.firstElementChild;
    const keys = el => [...el.querySelectorAll('[data-set]')].map(b => b.dataset.set + (b.disabled ? '-' : '')).join();
    if (cur && nu && keys(cur) === keys(nu)) {
      nu.querySelectorAll('.switch').forEach(b => { const o = cur.querySelector(`.switch[data-set="${b.dataset.set}"]`); if (o) o.setAttribute('aria-checked', b.getAttribute('aria-checked')); });
      cur.querySelectorAll('.set-row small').forEach((x, i) => { const y = nu.querySelectorAll('.set-row small')[i]; if (y && x.textContent !== y.textContent) x.textContent = y.textContent; });
    } else if (cur && nu) cur.replaceWith(nu);
    else if (cur) cur.remove();
    else if (nu) { const after = setBody.querySelector('.set-comfort'); if (after) after.after(nu); else setBody.prepend(nu); }
  }
  setBody.addEventListener('click', e => {
    const b = e.target.closest('[data-set]');
    if (!b || b.disabled) return;
    const k = b.dataset.set;
    if (Notify.onSetting(k, b)) return;
    if (k === 'sound') { toggleSound(); return; }
    if (k === 'app') { Sound.play('click'); App.install(b); return; }
    if (k === 'reports') { Report.off = !Report.off; Sound.play('click'); syncSettingsUI(); return; }
    if (k === 'snap') {
      // (kept in the save, not with this device's settings; the reminder has done its work once it is found)
      const st = snapState();
      st.off = st.off ? 0 : 1; st.told = 1; st.quiet = 0;
      persist();
      Sound.play('click');
      syncSettingsUI();
      hideSnapNag();
      return;
    }
    if (k === 'replog') {
      Sound.play('click');
      const txt = Report.text();
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copied: paste it wherever you send it.', '#9fe3b0', 3000), () => toast('Couldn\'t copy here.', '#ff9a8a', 3000));
      return;
    }
    // (a change to the graphics starts the automatic quality afresh)
    if (['gl', 'fps', 'sharp', 'lite', 'reset'].includes(k)) resetQuality();
    if (k === 'reset') Object.assign(settings, SET_DEFAULT);
    else if (b.dataset.v !== undefined) settings[k] = k === 'fps' ? Number(b.dataset.v) : b.dataset.v;
    else if (k === 'motion') settings.motion = settings.motion === 'reduce' ? 'device' : 'reduce';
    else settings[k] = !settings[k];
    Sound.play('click');
    applySettings();
    syncSettingsUI();
    // (choosing a strength lets you feel it at once)
    if (k === 'haptics' || k === 'reset') buzz('sample');
  });
  $('#intro-go').addEventListener('click', () => closeModal('#m-intro'));

  Flourish.init({
    ripple: (x, y, n, size) => ripple(x, y, n, size),
    splash: (p, size) => splash(p, size),
    play: (name, ...a) => Sound.play(name, ...a),
    pads: () => Scenes.pads(L),
    bob: () => (G.phase === 'reeling' ? G.entry : ['waiting', 'escaped', 'bite'].includes(G.phase) ? bobPos() : { x: L.bob.x, y: L.bob.y }),
    light: Lx => { const pl = Scenes.palette(save.loc).light; return { x: pl.x * Lx.w, y: Lx.horizon - pl.y * Lx.horizon, r: pl.r * Lx.m }; },
  });

  Badges.init({
    get save() { return save; },
    persist: persistRaw,
    level: () => lvl().level,
    play: (name, ...args) => Sound.play(name, ...args),
    openModal,
    canUse: canUseMenus,
    // badges wait while a fish is on the line, and until the welcome card is closed
    // (and while the day's tide card is up, or about to follow the catch card: see Tides.holding)
    busy: () => splashing() || ['bite', 'reeling'].includes(G.phase) || !$('#m-intro').hidden || !$('#m-pre').hidden || !$('#m-grand').hidden || Tides.holding(),
  });

  Sync.init({
    saveKey: SAVE_KEY,
    getSave: () => save,
    levelOf: xp => levelFromXp(xp).level,
    fmt, toast, openModal, closeModal,
    // every cloud (the wheel's, the scrapbook's, the aquarium's, the market's) opens the account sheet
    openAccount: el => { if (canUseMenus()) openModal('#m-cloud', el); },
    play: (name, ...a) => Sound.play(name, ...a),
    busy: () => ['bite', 'reeling'].includes(G.phase) || (revealState && !$('#m-reveal').hidden),
    // a moment a newer save can be put in place: nothing open, and no fish on the line (a cast still
    // waiting for a bite carries on)
    calm: () => !splashing() && !modalOpen() && !wheel.open && !Tank.isOpen && !Tank.visiting && !mapView.open && !births
      && ['idle', 'casting', 'waiting', 'retrieving'].includes(G.phase) && !(lastPress && Date.now() - lastPress.at < 400),
    swap: swapSave,
    // the thank-you for signing in, once
    grant: (n, id) => {
      save.pearls += n;
      if (!save.gifts.includes(id)) save.gifts.push(id);
      persist(); flashWallet(); Sound.play('buy');
      toast(`☁️ Your progress now follows you to every device. Here are ${fmt(n)} Moonpearls to say thank you!`, '#e8c46c', 6000);
    },
  });

  /* ================= A reminder to sign in =================
     Signing in keeps a player's progress safe and takes it to every device, and the first time brings
     1,500 Moonpearls as a thank-you. A player who has fished a good while without an account is
     reminded, gently: at a calm moment (no fish on the line, no menu open) a card slips down from
     beside the wheel, with the pearls, the Google button and "Not now", and leaves by itself after a
     while (its thin line running down shows how long; it waits while touched). The first comes after
     eight minutes of play and five fish; the next after 25 more minutes, then an hour, then two hours,
     and no more after that. Only time playing counts (the game in view and touched in the last two
     minutes), kept on this device. Signing in, anywhere, ends them. */
  const NAG_KEY = 'tidesong.nag.v1', NAG_FIRST = 8 * 60, NAG_GAPS = [25 * 60, 60 * 60, 120 * 60], NAG_LIFE = 16;
  const nag = { secs: 0, n: 0, next: NAG_FIRST };
  try { Object.assign(nag, JSON.parse(localStorage.getItem(NAG_KEY)) || {}); } catch (e) { /* storage unavailable */ }
  const saveNag = () => { try { localStorage.setItem(NAG_KEY, JSON.stringify({ secs: Math.round(nag.secs), n: nag.n, next: Math.round(nag.next) })); } catch (e) { /* storage unavailable */ } };
  const nagEl = $('#sync-nag');
  let nagInput = Date.now(), nagTick = 0, nagSaved = nag.secs, nagT = 0, nagLast = 0;
  document.addEventListener('pointerdown', () => { nagInput = Date.now(); }, true);
  window.addEventListener('keydown', () => { nagInput = Date.now(); }, true);
  const nagApplies = () => Sync.enabled && !Sync.signedIn && Sync.bonusOpen;
  function syncNag() {
    // (time by the clock, not by frames: a slow phone plays as long as a fast one; a pause of over a
    // second, the game in the background or the phone asleep, does not count)
    const now = performance.now(), rdt = nagLast ? Math.min(1, (now - nagLast) / 1000) : 0;
    nagLast = now;
    if (!nagEl.hidden && (['bite', 'reeling', 'landing'].includes(G.phase) || modalOpen() || wheel.open)) hideNag();
    if (document.hidden || !save.intro || nag.n > NAG_GAPS.length || !nagApplies()) return;
    if (Date.now() - nagInput < 120000) nag.secs += rdt;
    if (nag.secs - nagSaved > 15) { nagSaved = nag.secs; saveNag(); }
    if ((nagTick -= rdt) > 0) return;
    nagTick = 1;
    if (!nagEl.hidden || nag.secs < nag.next || save.total < 5 || document.querySelector('.badge-pop') || (anEl && !anEl.hidden) || !skEl.hidden) return;
    if (!['idle', 'waiting'].includes(G.phase) || G.pt < 2 || modalOpen() || wheel.open || Tank.isOpen || mapView.open || G.t < bondBusy) return;
    showNag();
  }
  let nagShownAt = -1e9;
  function showNag() {
    nagShownAt = performance.now();
    nag.n += 1;
    nag.next = nag.secs + (NAG_GAPS[nag.n - 1] || 1e9);
    saveNag();
    // (Firebase comes now, so the sign-in window can open straight from the tap)
    Sync.warm();
    const B = fmt(Sync.BONUS), first = nag.n === 1;
    const p = Sync.providers.includes('google') ? 'google' : Sync.providers[0];
    const name = { google: 'Google', facebook: 'Facebook', apple: 'Apple' }[p] || 'your account';
    nagEl.innerHTML = `<div class="sn-head"><span class="sn-pearls" aria-hidden="true"><i class="pearl"></i><i class="pearl"></i><i class="pearl"></i></span>
        <span><h3 id="sn-title">${first ? 'Keep your catch safe' : `Your ${B} Moonpearls are waiting`}</h3><p><i class="pearl" aria-hidden="true"></i>+${B} for signing in</p></span></div>
      <p class="sn-body">${first ? `You’ve landed ${fmt(save.total)} fish! Sign in to keep them, your pearls and your progress safe, and to play on any phone or computer. We’ll add ${B} Moonpearls to your purse as a thank-you.` : `Sign in to keep everything you’ve caught safe and play on any device. The ${B} thank-you pearls are yours the first time.`}</p>
      <div class="sn-acts">${Sync.inApp ? '<button type="button" class="secondary-btn" data-nag="how">How to sign in</button>' : Sync.button(p, `Sign in with ${name}`, `data-nag="${p}"`)}<button type="button" class="text-btn" data-nag="later">Not now</button></div>
      <i class="sn-timer" aria-hidden="true" style="--life:${NAG_LIFE}s"></i>`;
    clearTimeout(nagT);
    nagEl.hidden = false;
    nagEl.classList.remove('out', 'in');
    void nagEl.offsetWidth;
    nagEl.classList.add('in');
    Sound.play('nudge', 'book');
    // (with motion reduced, there is no line running down to time it)
    if (UIFX.reduced()) nagT = setTimeout(hideNag, NAG_LIFE * 1000);
  }
  function hideNag() {
    if (nagEl.hidden || nagEl.classList.contains('out')) return;
    clearTimeout(nagT);
    nagEl.classList.remove('in');
    nagEl.classList.add('out');
    nagT = setTimeout(() => { nagEl.hidden = true; nagEl.classList.remove('out'); }, UIFX.reduced() ? 0 : 320);
  }
  nagEl.addEventListener('click', e => {
    const b = e.target.closest('[data-nag]');
    if (!b) return;
    if (b.dataset.nag === 'later') { Sound.play('click'); hideNag(); }
    else if (b.dataset.nag === 'how') { hideNag(); openModal('#m-cloud', b); }
    else { Sync.signIn(b.dataset.nag); hideNag(); }
  });
  nagEl.addEventListener('animationend', e => { if (e.target.classList.contains('sn-timer') && !UIFX.reduced()) hideNag(); });
  Sync.onChange(() => { if (!nagApplies()) hideNag(); });

  /* ================= An invitation to install the app =================
     A player who has settled in (a dozen minutes of play and ten fish) in a browser that can install
     Tidesong in a tap, or in a few clear steps on iPhone and iPad (js/app.js), is invited once, at a
     calm moment, by a card like the sign-in reminder's, never within three minutes of it: Install (or,
     on iPhone, Show me how) and Not now. If not taken up, once more after another hour and a half of
     play, and never again; Install stays in the Settings. Kept on this device. */
  const APPNAG_KEY = 'tidesong.appnag.v1', APPNAG_FIRST = 12 * 60, APPNAG_GAP = 90 * 60, APPNAG_MAX = 2;
  const anag = { secs: 0, n: 0, next: APPNAG_FIRST };
  try { Object.assign(anag, JSON.parse(localStorage.getItem(APPNAG_KEY)) || {}); } catch (e) { /* storage unavailable */ }
  const saveAnag = () => { try { localStorage.setItem(APPNAG_KEY, JSON.stringify({ secs: Math.round(anag.secs), n: anag.n, next: Math.round(anag.next) })); } catch (e) { /* storage unavailable */ } };
  const anEl = $('#app-nag');
  let anTick = 0, anLast = 0, anSaved = anag.secs, anT = 0;
  function appNag() {
    const now = performance.now(), rdt = anLast ? Math.min(1, (now - anLast) / 1000) : 0;
    anLast = now;
    if (!anEl.hidden && (['bite', 'reeling', 'landing'].includes(G.phase) || modalOpen() || wheel.open)) hideAppNag();
    if (document.hidden || !save.intro || anag.n >= APPNAG_MAX || !App.invitable()) return;
    if (Date.now() - nagInput < 120000) anag.secs += rdt;
    if (anag.secs - anSaved > 15) { anSaved = anag.secs; saveAnag(); }
    if ((anTick -= rdt) > 0) return;
    anTick = 1;
    if (!anEl.hidden || anag.secs < anag.next || save.total < 10) return;
    // (nor over another card: the sign-in reminder, or a badge's moment)
    if (!nagEl.hidden || !skEl.hidden || now - nagShownAt < 180000 || document.querySelector('.badge-pop')) return;
    if (!['idle', 'waiting'].includes(G.phase) || G.pt < 2 || modalOpen() || wheel.open || Tank.isOpen || mapView.open || G.t < bondBusy) return;
    showAppNag();
  }
  function showAppNag() {
    anag.n += 1;
    anag.next = anag.secs + APPNAG_GAP;
    saveAnag();
    const ios = App.way() === 'ios';
    anEl.innerHTML = `<div class="sn-head"><img class="an-icon" src="icons/icon-192.png" alt="" width="46" height="46"><span><h3 id="an-title">Play Tidesong as an app</h3><p>Free · its own icon · plays offline</p></span></div>
      <p class="sn-body">${ios ? 'Add Tidesong to your Home Screen: it opens full screen, like any app, and plays even with no signal.' : App.mobile ? 'Install Tidesong on your phone: its own icon on your home screen, full screen with no browser bars, and it plays even with no signal.' : 'Install Tidesong on this computer: its own window and icon, a place in your Start menu or dock, and it plays offline.'}</p>
      <div class="sn-acts"><button type="button" class="primary-btn" data-an="install">${ios ? 'Show me how' : 'Install'}</button><button type="button" class="text-btn" data-an="later">Not now</button></div>
      <i class="sn-timer" aria-hidden="true" style="--life:${NAG_LIFE}s"></i>`;
    clearTimeout(anT);
    anEl.hidden = false;
    anEl.classList.remove('out', 'in');
    void anEl.offsetWidth;
    anEl.classList.add('in');
    Sound.play('nudge', 'book');
    if (UIFX.reduced()) anT = setTimeout(hideAppNag, NAG_LIFE * 1000);
  }
  function hideAppNag() {
    if (anEl.hidden || anEl.classList.contains('out')) return;
    clearTimeout(anT);
    anEl.classList.remove('in');
    anEl.classList.add('out');
    anT = setTimeout(() => { anEl.hidden = true; anEl.classList.remove('out'); }, UIFX.reduced() ? 0 : 320);
  }
  anEl.addEventListener('click', e => {
    const b = e.target.closest('[data-an]');
    if (!b) return;
    if (b.dataset.an === 'later') { Sound.play('click'); hideAppNag(); return; }
    hideAppNag();
    App.install(b);
  });
  anEl.addEventListener('animationend', e => { if (e.target.classList.contains('sn-timer') && !UIFX.reduced()) hideAppNag(); });
  App.init({ toast, openModal, closeModal, play: (name, ...a) => Sound.play(name, ...a) });
  // (Settings follows: an install made, or a browser that has just offered one)
  App.onChange(() => { if (!$('#m-settings').hidden) { setBody.innerHTML = settingsHTML(); Sync.render(); } if (!App.invitable()) hideAppNag(); });

  /* ================= The perfect catch is the player's to turn off =================
     Not everyone takes to snatching fish out at the bite. A player with Heirloom gear on who lets a
     dozen bites in a row go by without a try at it (a tap at the bite, in time or a moment late; see
     snapTap) is told, once, by a card like the sign-in reminder's at a calm moment, that perfect catches
     can be turned off in the Settings and back on any time: Open Settings goes straight to the switch,
     and Keep them on lets it be. A card cut short by a bite before it could be read comes back at the
     next calm moment (three times in a sitting at most). Kept in the save, so it is told once anywhere. */
  const SNAP_NAG = { after: 12, calm: 1.2, read: 5000, tries: 3 };
  const skEl = $('#snap-nag');
  const SK_ICON = `<span class="sk-icon" aria-hidden="true"><svg viewBox="0 0 46 46">
      <ellipse class="sk-water" cx="23" cy="29" rx="19" ry="6"/>
      <ellipse class="sk-ring" cx="23" cy="29" rx="18" ry="9"/>
      <path class="sk-stem" d="M23 21.5v-6"/>
      <path class="sk-top" d="M16.6 28a6.4 6.4 0 0 1 12.8 0z"/>
      <path class="sk-low" d="M16.6 28a6.4 6.4 0 0 0 12.8 0z"/>
    </svg></span>`;
  let skT = 0, skShownAt = 0, skCut = 0, skCalm = 0, skLast = 0, skTouched = false;
  function snapNag() {
    const now = performance.now(), rdt = skLast ? Math.min(1, (now - skLast) / 1000) : 0;
    skLast = now;
    if (!skEl.hidden && (['bite', 'reeling', 'landing'].includes(G.phase) || modalOpen() || wheel.open)) hideSnapNag(true);
    const st = save.snap;
    if (document.hidden || !st || st.told || st.off || (st.quiet | 0) < SNAP_NAG.after || skCut >= SNAP_NAG.tries || !snapOn() || !skEl.hidden) { skCalm = 0; return; }
    // (a calm moment: between casts or waiting for a bite, a little after anything closed, no other card)
    if (!['idle', 'waiting'].includes(G.phase) || modalOpen() || wheel.open || Tank.isOpen || mapView.open || G.t < bondBusy || splashing()
      || !nagEl.hidden || !anEl.hidden || !$('#notify-nag').hidden || document.querySelector('.badge-pop')) { skCalm = 0; return; }
    if ((skCalm += rdt) >= SNAP_NAG.calm) { skCalm = 0; showSnapNag(); }
  }
  function showSnapNag() {
    skShownAt = performance.now(); skTouched = false;
    skEl.innerHTML = `<div class="sn-head">${SK_ICON}<span><h3 id="sk-title">Rather reel in every fish?</h3><p>Perfect catches are up to you</p></span></div>
      <p class="sn-body">With Heirloom gear, a tap the instant a fish bites snatches it straight out: handy for hurrying through Commons and Rares. If you’d rather fight every fish, you can turn perfect catches off in the Settings, and back on any time.</p>
      <div class="sn-acts"><button type="button" class="primary-btn" data-sk="open">Open Settings</button><button type="button" class="text-btn" data-sk="later">Keep them on</button></div>
      <i class="sn-timer" aria-hidden="true" style="--life:${NAG_LIFE}s"></i>`;
    clearTimeout(skT);
    skEl.hidden = false;
    skEl.classList.remove('out', 'in');
    void skEl.offsetWidth;
    skEl.classList.add('in');
    Sound.play('nudge', 'book');
    if (UIFX.reduced()) skT = setTimeout(() => hideSnapNag(), NAG_LIFE * 1000);
  }
  // the reminder has been seen (kept in the save): it comes no more
  function snapTold() {
    const st = snapState();
    if (st.told) return;
    st.told = 1;
    persistRaw();
  }
  // cut: hidden by the game (a bite, a menu) rather than by the player or its own time
  function hideSnapNag(cut) {
    if (skEl.hidden || skEl.classList.contains('out')) return;
    // (cut short before it could be read, and not touched: it comes back at the next calm moment)
    if (cut && !skTouched && performance.now() - skShownAt < SNAP_NAG.read && ++skCut < SNAP_NAG.tries) { /* again later */ } else snapTold();
    clearTimeout(skT);
    skEl.classList.remove('in');
    skEl.classList.add('out');
    skT = setTimeout(() => { skEl.hidden = true; skEl.classList.remove('out'); }, UIFX.reduced() ? 0 : 320);
  }
  skEl.addEventListener('pointerdown', () => { skTouched = true; });
  skEl.addEventListener('click', e => {
    const b = e.target.closest('[data-sk]');
    if (!b) return;
    snapTold();
    if (b.dataset.sk === 'later') { Sound.play('click'); hideSnapNag(); return; }
    hideSnapNag();
    openSettingsAt('snap', b);
  });
  skEl.addEventListener('animationend', e => { if (e.target.classList.contains('sn-timer') && !UIFX.reduced()) hideSnapNag(); });
  // the Settings, opened at one row, which glows a moment to show where it is
  function openSettingsAt(key, from) {
    openSettings(from);
    const r = setBody.querySelector(`[data-set="${key}"]`);
    const at = r && r.closest('.set-row');
    if (!at) return;
    at.scrollIntoView({ block: 'nearest' });
    const still = UIFX.reduced();
    at.classList.add('spot');
    if (still) at.classList.add('still');
    setTimeout(() => at.classList.remove('spot', 'still'), still ? 3500 : 2800);
  }

  // the leaderboards (js/board.js): your figures from the save, against every angler's
  Board.init({
    getSave: () => save,
    persist: persistRaw,
    levelOf: xp => levelFromXp(xp).level,
    fmt,
    openModal,
    play: (name, ...a) => Sound.play(name, ...a),
    canUse: canUseMenus,
  });

  // friends, visits and your visitors' book, in the Anglers' Lodge (js/social.js)
  Social.init({
    getSave: () => save,
    persist,
    levelOf: xp => levelFromXp(xp).level,
    fmt, toast, openModal, closeModal,
    play: (name, ...a) => Sound.play(name, ...a),
    canUse: canUseMenus,
    note: (kind, v) => { Badges.note(kind, v); Notify.moment(kind); },
    openTank: (o = {}) => Tank.open({ check: true, ...o }),
    // (the bowl floats up by the Aquarium button at the next calm moment)
    friendFed: n => { friendFedN += n; updateHUD(); },
  });

  // trading with other anglers (js/trade.js), and the Lodge's Marketplace where it is done (js/market.js)
  Trade.init({
    getSave: () => save,
    persist,
    refresh: () => updateHUD(),
    flashWallet,
    level: () => levelFromXp(save.xp).level,
    cap: () => netCap(),
    toast,
    play: (name, ...a) => Sound.play(name, ...a),
    note: (kind, v) => { Badges.note(kind, v); Notify.moment(kind); },
  });
  Market.init({
    getSave: () => save,
    toast, openModal, closeModal, fmt,
    play: (name, ...a) => Sound.play(name, ...a),
    openTank: (o = {}) => Tank.open({ check: true, ...o }),
  });

  // your avatar, beside your name wherever other anglers see it (js/avatars.js): the Your angler sheet
  Avatars.init({
    getSave: () => save,
    persist,
    levelOf: xp => levelFromXp(xp).level,
    openModal, closeModal,
    play: (name, ...a) => Sound.play(name, ...a),
    canUse: canUseMenus,
    dot: () => Social.dot(),
    // a new look or name: up to the boards and your showcase, and into the Lodge if it is open
    changed: () => { Board.publish(); Social.publish(); Board.refresh(); Social.refresh(); },
  });
  Social.dot();

  // an angler's card (js/profile.js): a friend's figures beside yours, their badges, a visit and a gift
  Profile.init({
    levelOf: xp => levelFromXp(xp).level,
    fmt, toast, openModal, closeModal,
    play: (name, ...a) => Sound.play(name, ...a),
    canUse: canUseMenus,
  });

  Tank.tipsOn($('#m-book')); Tank.tipsOn($('#m-intro'));

  // the daily tides (js/tides.js): a gift each day, grander for each day in a row
  Tides.init({
    get save() { return save; },
    persist,
    refresh: () => { updateHUD(); Badges.dot(); },
    toast,
    play: (name, ...args) => Sound.play(name, ...args),
    buzz,
    openModal,
    closeModal,
    flashWallet,
    note: (kind, v) => Badges.note(kind, v),
    level: () => lvl().level,
    lilyIcon: () => Tank.lilyIcon,
    walletEl: () => (Tank.isOpen ? $('#tank-pearls') : Shop.isOpen() ? $('#shop-pearls') : shownBtn(ui.pearlBtn)),
    // the tide's card waits for a calm moment: the line in (not mid-cast, not waiting on a bite), no menu
    // open, no note on screen, and no tap in the last moment (so it never appears under a finger on its
    // way to the water). Just after the catch card is answered (soon), that answering tap doesn't count,
    // and a badge's moment waits for the card (Tides.holding); later on, the card waits for the badge's.
    busy: soon => splashing() || modalOpen() || wheel.open || G.phase !== 'idle' || Tank.isOpen || mapView.open || !!document.querySelector(soon ? '.callout' : '.callout, .badge-pop')
      || (lastPress && Date.now() - lastPress.at < (soon ? 450 : 1500)),
    // (nothing under way: the line in, no menu open)
    calm: () => !splashing() && !modalOpen() && !wheel.open && G.phase === 'idle' && !Tank.isOpen && !mapView.open,
    // a note under the scrapbook's button (or the wheel's, while it is folded away)
    remind: (text, sub) => { const b = shownBtn($('#btn-book')); if (b && !modalOpen()) callout(b, text, sub, 5600); },
  });

  /* One card on arriving. Whatever greets you (the welcome, what is new, Emberfern's word, a cup's
     results or the week's card) comes one at a time, one each time you arrive: on opening the game, or
     on coming back to it after a quarter of an hour away. A card that has to wait shows on a later
     arrival, its button glowing meanwhile. (A cup's results that arrive while you play still come at
     the next calm moment: they are news of the moment. The daily tide comes with the day's first catch.) */
  const arrival = { used: false, hidAt: 0 };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) arrival.hidAt = Date.now();
    else if (arrival.hidAt && Date.now() - arrival.hidAt > 15 * 60e3) arrival.used = false;
  });
  // the weekly events (js/events.js), and their screens (js/festival.js)
  const calmFor = () => splashing() || modalOpen() || wheel.open || G.phase !== 'idle' || Tank.isOpen || mapView.open || (lastPress && Date.now() - lastPress.at < 1500);
  Events.init({
    getSave: () => save,
    persist,
    refresh: () => { updateHUD(); Festival.refresh(); },
    level: () => lvl().level,
    loc: () => save.loc,
    // (for today's tasks: room in the aquarium, and whether the perfect catch is on)
    room: () => Math.max(0, netCap() - netUsed()),
    snapOn: () => heirOwned() && !(save.snap && save.snap.off),
    taskDone: d => Festival.taskDone(d),
    cupBest: x => Festival.cupBest(x),
    cupClosed: x => Festival.cupClosed(x),
    results: () => Festival.results(),
  });
  Festival.init({
    persist,
    toast, openModal, closeModal, flashWallet,
    play: (name, ...a) => Sound.play(name, ...a),
    canUse: canUseMenus,
    busy: calmFor,
    // (a toast waits while a catch is being landed or its card is up)
    busyToast: () => splashing() || ['bite', 'reeling', 'landing'].includes(G.phase) || modalOpen() || Tank.isOpen,
    openLodge: pg => Social.open(null, pg),
    avatarNews: () => Social.dot(),
    // one card on arriving (see arrival): may the week's card show now, and it has
    mayGreet: () => !arrival.used,
    greeted: () => { arrival.used = true; },
  });

  Shop.init({
    get save() { return save; },
    note: (kind, v) => Badges.note(kind, v),
    persist,
    refresh() { updateHUD(); if (revealOpen()) renderRevealActions(); },
    toast,
    play: (name, ...args) => Sound.play(name, ...args),
    openModal, closeModal,
    loc: () => locById(save.loc),
    netCap,
    openTank: t => Tank.open({ check: true, tank: t }),
    level: () => lvl().level,
    perks: gearPerks,
    time: () => G.t,
    flashWallet,
  });

  Tank.init({
    get save() { return save; },
    note: (kind, v) => { Badges.note(kind, v); Notify.moment(kind); },
    persist,
    refresh() { updateHUD(); if (revealOpen()) renderRevealActions(); },
    toast,
    play: (name, ...args) => Sound.play(name, ...args),
    openModal,
    flashWallet,
    canUse: canUseMenus,
    openShop: tab => { closeModal('#m-tank'); setTimeout(() => openShop(tab), 320); },
    cap: () => netCap(),
    held: heldForOffers,
    birth: (kids, done, from) => openBirths(kids, done, from),
  });
  // a Moonlily closing while you fish: a word, and the aquarium button glows lilac
  function lilyWatch() {
    const n = Tank.lilyCheck();
    if (!n) return;
    updateHUD();
    if (Tank.isOpen) return;
    // (to the tank the lily is in)
    const lily = Tank._breed.lilies().find(L => L.res && !L.res.shown);
    toast(n === 1 ? 'A Moonlily has closed in your aquarium. Come and see what it brought.' : `${n} Moonlilies have closed in your aquariums. Come and see what they brought.`, '#e2cfff', 5200, { go: lily ? `tank:${lily.t}` : 'tank' });
    Sound.play('lilyClose');
  }
  setInterval(lilyWatch, 15000);
  setTimeout(lilyWatch, 5000);

  /* ================= Notifications (js/notify.js) =================
     Word on your phone, while the game is closed, that your fish are hungry, your Moonpearls are ready,
     a Moonlily has closed, or friends have stopped by; asked for only at a moment it makes sense. A
     notification tapped opens the game where it points. */
  /* ================= Where a message leads =================
     A message in the game, or a notification on the phone, can lead somewhere: a word for the place,
     read here. Followed, the menus in front of you close and the place opens; if it is open already, it
     changes there instead (another tank, another page). A catch still waiting for its answer, and the
     welcome cards, stay where they are: the place opens over them.
       tank, tank:N      the aquarium (at tank N)            tanks     every tank's fish, in a list
       gifts             the aquarium's gift box
       shop:TAB[:F]      the Market at a section; F an item's id, or # and a tier, to glow
       map  journal  cloud  settings[:KEY]  book[:BADGE or PAGE]
       lodge[:PAGE]      the Anglers' Lodge at a page (friends, events, boards)
       market[:VIEW]     the Lodge Marketplace at a list (board, inbox, mine, history) */
  const keeper = m => (m.id === 'm-reveal' ? catchPending(m) || !!(revealState && revealState.mode === 'birth' && !revealState.decided)
    : ['m-intro', 'm-new', 'm-pre', 'm-grand', 'm-heir', 'm-tide'].includes(m.id));
  function placeOf(w) {
    const [k, a = '', b = ''] = String(w).split(':');
    const tank = o => ({ sel: '#m-tank', here: () => Tank.goTo(o), open: () => Tank.open({ check: true, ...o }) });
    const view = a ? { view: a } : {};
    switch (k) {
      case 'tank': return tank(/^\d{1,2}$/.test(a) ? { tank: +a } : {});
      case 'tanks': return { sel: '#m-tank', here: () => false, open: () => Tank.open({ check: true, list: true, all: true }) };
      case 'gifts': return tank({ gifts: true });
      case 'shop': return { sel: '#m-shop', here: () => { Shop.show(a, b); return true; }, open: () => Shop.open(a, b) };
      // (not over a catch still to be answered: a journey with a fish in hand)
      case 'map': return { sel: '#m-map', here: () => true, open: openMap, no: () => modalStack.some(catchPending) };
      case 'journal': return { sel: '#m-journal', here: () => true, open: openJournal };
      case 'book': return { sel: '#m-book', here: () => false, open: () => Badges.open(a || null) };
      case 'cloud': return { sel: '#m-cloud', here: () => true, open: from => openModal('#m-cloud', from) };
      case 'settings': return { sel: '#m-settings', here: () => false, open: from => (a ? openSettingsAt(a, from) : openSettings(from)) };
      case 'lodge': return { sel: '#m-board', here: () => { Social.goto(a || 'friends'); return true; }, open: from => Social.open(from, a || 'friends') };
      case 'market': return { sel: '#m-board', here: () => { Social.market(null, view); return true; }, open: from => Social.market(from, view) };
    }
    return null;
  }
  function goTo(w, from) {
    if (typeof w === 'function') { w(from); return true; }
    const P = w && placeOf(w);
    if (!P || !canUseMenus() || splashing() || (P.no && P.no())) return false;
    if (wheel.open) closeWheel();
    const stack = modalStack.filter(m => !m.hidden && !m.classList.contains('closing'));
    const keep = stack.reduce((at, m, i) => (keeper(m) ? i : at), -1);
    const target = $(P.sel), at = stack.indexOf(target);
    if (at >= 0 && at < keep) return false;
    const shut = stack.slice((at >= 0 ? at : keep) + 1).reverse();
    shut.forEach(m => closeModal(m, true));
    if (at >= 0 && P.here()) return true;
    if (at >= 0) closeModal(target, true);
    // (a menu reopened waits for it to finish closing; another opens as the ones in front leave)
    const wait = at >= 0 ? 320 : shut.length ? 160 : 0;
    if (wait) setTimeout(() => P.open(from), wait); else P.open(from);
    return true;
  }
  // a notification tapped: once the game is up and nothing is on the line
  function notifyGo(w, tries = 0) {
    if (canUseMenus() && !splashing()) { goTo(w); return; }
    if (tries < 60) setTimeout(() => notifyGo(w, tries + 1), 1000);
  }
  // a calm moment for the invitation: nothing on the line, no other card, no catch or birth in front
  const notifyCalm = () => !splashing() && save.intro && !['bite', 'reeling', 'landing'].includes(G.phase)
    && nagEl.hidden && anEl.hidden && skEl.hidden && !document.querySelector('.badge-pop') && !wheel.open
    && [...openModals()].every(el => el.id === 'm-tank' || el.id === 'm-board')
    && !(lastPress && Date.now() - lastPress.at < 1200);
  Notify.init({
    toast,
    play: (name, ...a) => Sound.play(name, ...a),
    reduced: () => UIFX.reduced(),
    code: () => Social.code || '',
    calm: notifyCalm,
    when: f => { const tick = () => (splashing() || !save.intro ? setTimeout(tick, 400) : f()); tick(); },
    go: notifyGo,
    refreshSettings: refreshNotify,
  });
  Tank.setGL(settings.gl);
  Scenes.lite = settings.lite || perf.lowered >= 2;

  function applySettings() {
    Haptics.level = settings.haptics;
    UIFX.setReduced(settings.motion === 'reduce');
    FishGL.enabled = settings.gl;
    Tank.setGL(settings.gl);
    Scenes.lite = settings.lite || perf.lowered >= 2;
    resize();
    saveSettings();
  }

  /* ================= Sizing + loop ================= */
  function resize() {
    const was = L && { W, H, hor: L.horizon };
    W = window.innerWidth; H = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    DPR = Math.max(1, Math.min(dpr, settings.sharp === 'low' ? 1 : 2, qual.dpr, Math.sqrt(4.2e6 / Math.max(1, W * H))));
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    L = Scenes.layout(W, H);
    if (useGPU()) {
      const want = settings.sharp === 'low' ? 0.8 : coarse ? Math.min(dpr, 1.5) : Math.min(dpr, 1.75);
      glScale = Math.min(qual.gl, Math.max(0.75, Math.min(want, Math.sqrt(3.0e6 / Math.max(1, W * H)))));
      dynScale = Math.min(1, glScale);
      WaterGL.resize(W * glScale, H * glScale);
      // Frostveil's aurora as fine as the scene at the highest settings (Full sharpness, Lighter scenery
      // off, and the governor not yet past its first step); otherwise the small, cheap texture
      WaterGL.auroraDetail = settings.sharp !== 'low' && !Scenes.lite;
    }
    syncScene(true);
    settleQuality();
    // the fish below keep their places on the water
    if (!was) resetShoal();
    else {
      const mapX = x => (x / was.W) * W, mapY = y => L.horizon + ((y - was.hor) / Math.max(1, was.H - was.hor)) * (H - L.horizon);
      for (const S of SHOAL) { S.x = mapX(S.x); S.y = mapY(S.y); S.gx = mapX(S.gx); S.gy = mapY(S.gy); }
    }
  }
  window.addEventListener('resize', resize);

  /* Keep the painted scenery in step with the renderer in use (GPU, or 2D after a lost context). */
  function syncScene(force) {
    const useGL = useGPU();
    const rebuilt = Scenes.ensure(save.loc, W, H, useGL ? glScale : DPR, useGL);
    if (rebuilt) settleQuality();
    if (useGL && (rebuilt || force || sceneGL !== true)) WaterGL.setScene(Scenes.bg, Scenes.mask, Scenes.glMeta(L));
    sceneGL = useGL;
  }
  function sceneMode() {
    const useGL = useGPU();
    if (useGL !== sceneGL) syncScene(true);
    waterCanvas.hidden = !useGL;
    return useGL;
  }

  /* Adaptive quality: if the game keeps running under about 28 frames a second, it renders the GPU scene
     at a lower resolution, then the 2D canvas (the only canvas without WebGL); from the second step down,
     the snow thins a little and the live sky layer is refreshed every other frame. Each step waits two
     seconds to see. A steady 30 is left alone: this is a calm game, and a sharp picture at 30 is better
     than a blurred one chasing 60 (a phone in Low Power Mode, or on some battery savers, keeps every page
     to 30 however little it draws, so lowering the resolution would only blur it).
     It judges by the typical frame of those two seconds (the median), not the average, so a moment's
     work (painting a water's scenery on arriving, say) can't pass for a slow device; and it lets the game
     settle for a few seconds before it watches again: after arriving at a water, after any resize
     (its own steps down among them, which repaint the scenery), and after the aquarium, the map or a
     hidden tab, while it wasn't watching. A step that brings no faster frames is undone, and the governor
     stops. What it learns is kept on the device for a week (QUAL_KEY): the steps that helped, so the next
     visit starts at them instead of sliding down again, or that stepping down doesn't help here, so it
     isn't tried again. Changing a graphics setting starts afresh. */
  function keepQuality() {
    try {
      if (perf.lowered > 0 || perf.done) localStorage.setItem(QUAL_KEY, JSON.stringify({ gl: isFinite(qual.gl) ? qual.gl : null, dpr: isFinite(qual.dpr) ? qual.dpr : null, lowered: perf.lowered, done: perf.done, at: Date.now() }));
      else localStorage.removeItem(QUAL_KEY);
    } catch (e) { /* storage unavailable */ }
  }
  function resetQuality() {
    qual.gl = qual.dpr = Infinity;
    perf.lowered = 0; perf.trial = null; perf.done = false;
    keepQuality();
  }
  function settleQuality(ms = 2500) {
    perf.acc = 0; perf.dts.length = 0;
    perf.hold = Math.max(perf.hold, performance.now() + ms);
  }
  function governQuality(rawDt) {
    // (not while the aquarium or the map is open: they cover the lake, and their own cost is not the lake's)
    if (document.hidden || Tank.isOpen || mapView.open) { perf.away = true; return; }
    if (perf.away) { perf.away = false; settleQuality(); }
    if (perf.done || performance.now() < perf.hold || rawDt <= 0 || rawDt > 0.25) return;
    perf.acc += rawDt; perf.dts.push(rawDt);
    if (perf.acc < 2) return;
    const typical = perf.dts.sort((a, b) => a - b)[perf.dts.length >> 1];
    perf.acc = 0; perf.dts.length = 0;
    // the last step: kept if the frames came faster, undone if not
    if (perf.trial) {
      const T = perf.trial;
      perf.trial = null;
      if (typical > T.before * 0.9) {
        qual.gl = T.gl; qual.dpr = T.dpr; perf.lowered = T.lowered; perf.done = true;
        Scenes.lite = settings.lite || perf.lowered >= 2;
        resize();
        keepQuality();
        return;
      }
      keepQuality();
    }
    // (a player who chose 30 frames a second is judged against 30 too: only under about 26 is it struggling)
    if (typical <= 1 / (settings.fps === 30 ? 26 : 28) || perf.lowered >= 7) return;
    const T = { before: typical, gl: qual.gl, dpr: qual.dpr, lowered: perf.lowered };
    if (useGPU() && glScale > 0.72) qual.gl = Math.max(0.7, glScale * 0.82);
    else if (DPR > 1.05) qual.dpr = Math.max(1, DPR * 0.8);
    else return;
    perf.trial = T;
    perf.lowered += 1;
    Scenes.lite = settings.lite || perf.lowered >= 2;
    resize();
  }

  let last = performance.now();
  function frame(now) {
    // the next frame is queued first, so an error anywhere below can never stop the game
    requestAnimationFrame(frame);
    // (Settings › Frame rate: 30 a second skips every other screen refresh)
    if (settings.fps === 30 && now - last < 1000 / 34) return;
    const raw = Math.max(0, (now - last) / 1000);
    // (while a fish is on the line, messages let every tap through to the fight)
    const fightNow = G.phase === 'bite' || G.phase === 'reeling' || G.phase === 'landing';
    if (fightNow !== toastsBusy) { toastsBusy = fightNow; ui.toasts.classList.toggle('busy', fightNow); }
    // (G.timeScale slows the lake, the fish and everything in it for the TA-DA; G.rdt is real time)
    const rdt = Math.min(0.05, raw);
    let dt = rdt * (G.timeScale || 1);
    // (a perfect catch: a beat of stillness as the line cracks taut)
    if (G.hitStop > 0) { G.hitStop -= rdt; dt *= 0.06; }
    G.rdt = rdt; G.rt = (G.rt || 0) + rdt;
    governQuality(raw);
    last = now;
    G.t += dt; G.pt += dt;
    update(dt);
    heirIntroDue(rdt);
    // the aquarium fills the screen while it is open, and the map shows each water itself, so the lake
    // behind them can rest
    if (!Tank.isOpen && !mapView.open) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      render();
    }
    // (the flight first: the frame it lands in, the card draws its own fish)
    if (G.land && G.land.fly) drawFly();
    if (revealState && !$('#m-reveal').hidden) drawReveal();
    if (Shop.isOpen()) Shop.paint(G.t);
    if (Social.isOpen()) Social.paint(G.t);
    if (Profile.isOpen()) Profile.paint(G.t);
    if (mapView.open) mapFrame(rdt);
    if (heirDemo) heirFrame();
    Tank.frame(rdt);
  }

  /* ================= Dev helpers (console or #dev) ================= */
  window.Tidesong = {
    phase: () => G.phase,
    /* the weekly events: bring an entry on now (its id from js/events-data.js; none: the calendar's own),
       move the clock by days, see the week's card again, or list the weeks to come */
    event(id) { const r = Events._force(id || null); if (Events.state) Events.state.seen = null; arrival.used = false; Festival.offer(300); return r ? `This week is now ${Events.current().e.name}` : `Back to the calendar: ${Events.current().e.name}`; },
    eventShift(days) { return Events._shift((days || 0) * 864e5); },
    eventCard() { return Festival.open('week') ? 'Shown' : 'Not now'; },
    events(n = 8) { return [Events.current(), ...Events.upcoming(n)].map(E => `${E.wk}  ${E.e.name}${E.holiday ? ` (${E.e.tag})` : ''}`).join('\n'); },
    flourish(name) { return Flourish.trigger(name, L, G.t); },
    hook(id) { if (SPECIES[id]) { G.forced = id; return `Next bite: ${SPECIES[id].name}`; } return 'Unknown species'; },
    /* aim the next cast: at a point on the water (fx across, fy from the horizon down), or at the first thing floating on it */
    aim(fx, fy) {
      if (fx === undefined) { const o = Scenes.obstacles(L, G.t).find(q => q.x > W * 0.3 && q.x < W * 0.92); if (!o) return 'Nothing on this water to aim at'; fx = o.x / W; fy = (o.y - L.horizon) / (H - L.horizon); }
      G.aim = [fx, fy]; return `Next cast lands at ${fx.toFixed(2)}, ${fy.toFixed(2)}`;
    },
    // show a message (a toast), in any colour, to see how one lands, stacks and leaves
    say(text = 'A message from the water.', color = '#9fe3b0', ms = 3400, go = null) { toast(text, color, ms, go ? { go } : null); return 'Shown'; },
    // follow a message's destination (js/game.js goTo), as a tap on it would
    goTo: w => goTo(w),
    // win the fight on the line now (to see a landing)
    land() { if (G.phase === 'reeling' && G.reel) { G.reel.progress = 2; return 'Landing'; } return 'No fish on the line'; },
    // the perfect catch: the fish bites now (while waiting), and how the moment went
    __bite(ms) { if (G.phase !== 'waiting') return 'Not waiting for a bite'; bite(); if (ms && G.snap) G.snap.win = ms; return G.snap ? `Bite: ${Math.round(G.snap.win)} ms${G.snap.lesson ? ' (the lesson)' : ''}` : 'Bite (no Heirloom gear)'; },
    __snap() { const S = G.snap; return { rungs: heirRungs(), state: S && S.state, win: S && Math.round(S.win), lesson: S && S.lesson, run: S && S.run, save: save.snap && { ...save.snap }, windows: Object.fromEntries(Object.keys(SNAP.win).map(r => [r, Math.round(snapWindow(r, Math.max(1, heirRungs())))])) }; },
    // gear wear (Gear.WEAR): scuff the piece in use of a kind ('rods', 'bobbers' or 'lines'); with none, what is scuffed
    __scuff(kind) {
      if (kind) {
        const g = Gear.CATALOG[kind] && Gear.CATALOG[kind].find(x => x.id === save.equip[Gear.SLOT[kind]]);
        if (!Gear.wears(g)) return 'That piece never wears';
        Gear.setScuffed(save, kind, g.id, true); persist();
      }
      return JSON.parse(JSON.stringify(save.scuffed));
    },
    __lose(snap) { if (G.reel) { if (snap) { G.reel.el = Math.max(G.reel.el, REEL_STRAIN.after + 40); G.reel.stall = REEL_STRAIN.stall + 40; } G.reel.progress = REEL_ESCAPE - 0.01; G.reel.el = Math.max(G.reel.el, REEL_GRACE + 0.1); } },
    __glimpse() { const R = G.reel; return R && R.glimpse && { want: R.glimpse.want, done: R.glimpse.done, why: R.glimpse.armed && R.glimpse.armed.why, at: R.glimpse.armed && +R.glimpse.armed.at.toFixed(1) }; },
    __breach() { return G.breach && { t: +G.breach.t.toFixed(3), k: +breachAt(G.breach).k.toFixed(3), len: Math.round(G.breach.len), hgt: Math.round(G.breach.hgt) }; },
    glimpse() { G.forceGlimpse = true; if (G.reel && G.reel.glimpse) Object.assign(G.reel.glimpse, { want: true, done: false, armed: null }); return 'The fish will show itself in this fight (or the next)'; },
    // (only species the angler may know of yet: the seventh water's fish stay a surprise until it opens)
    hookRarity(r) { const ids = knownSpecies(lvl().level, save.caught).filter(id => SPECIES[id].rarity === r); if (ids.length) G.forced = ids[Math.floor(Math.random() * ids.length)]; return G.forced; },
    addXp(n) { save.xp += n; persist(); updateHUD(); },
    addPearls(n) { save.pearls += n; persist(); updateHUD(); },
    unlockAll() { save.xp = Math.max(save.xp, xpToReach(Gear.TOP_LEVEL)); persist(); updateHUD(); },
    reset() { save = fresh(); persist(); location.reload(); },
    badges(ids) { Badges.grant(ids); return `${Object.keys(save.ach.got).length} badges earned`; },
    // the sign-in reminder now, at the next calm moment (as if enough time had passed)
    nagNow() { nag.n = Math.min(nag.n, NAG_GAPS.length); nag.next = 0; nagTick = 0; return nagApplies() ? 'Reminder due' : 'Not shown: signed in, or the pearls are already given'; },
    nudgeNow(kind) { const N = NUDGES[kind]; if (N && N.st) { N.st.wait = 0; nudgeAt = -1e9; } },
    // breeding: Moonlilies in hand; every bloom closes now (how: 'ok', 'fail', 'twins' or 'shiny' to decide it)
    lilies(n = 1) { save.moonlilies = (save.moonlilies || 0) + n; persist(); updateHUD(); Tank.refreshHead(); return save.moonlilies; },
    bloom(how) {
      const now = Date.now(), B = Tank._breed;
      let n = 0;
      for (const L of B.lilies()) if (!L.res) { const d = L.end - now + 1000; L.at -= d; L.end -= d; L.last = Math.min(L.last, L.end); if (how) B.force(how); B.tickLilies(now, L.t); n++; }
      persist(); updateHUD();
      return `${n} bloom${n === 1 ? '' : 's'} closed`;
    },
    // the daily tides as if a day had passed (gathered yesterday), or a day missed (skip: true)
    tideDay(skip) { const T = Tides.state, d = new Date(); d.setDate(d.getDate() - (skip ? 2 : 1)); T.in = null; if (T.last) { T.last = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; T.shown = null; } persist(); updateHUD(); Badges.dot(); return Tides.status(); },
    // the next wild catch shimmers (form v)
    shiny(v = 1) { G.forcedV = v; return `Next catch shimmers (form ${v})`; },
    get state() { return { t: G.t, phase: G.phase, save: JSON.parse(JSON.stringify(save)), reel: G.reel && { progress: G.reel.progress, band: G.reel.band.x, width: G.reel.band.w, mods: G.reel.mods, fish: G.reel.fish.shown, inBand: G.reel.inBand, el: G.reel.el, best: G.reel.best, strain: G.reel.strain }, shadow: FS && { ...FS }, shoal: SHOAL.map(S => ({ x: S.x, y: S.y, k: +S.k.toFixed(3), mode: S.mode, alpha: +S.alpha.toFixed(3), taker: S.taker })), wait: G.wait && { eager: G.wait.eager, spooked: G.wait.spooked, taker: !!G.wait.taker, next: G.wait.next && { id: G.wait.next.id, cm: G.wait.next.fish.cm } }, lastBite: G.lastBite, bob: G.phase === 'reeling' ? { ...G.entry } : bobPos(), tip: rodTip(), cast: G.cast && { k: G.cast.k, struck: G.cast.obj ? G.cast.obj.kind : null, hit: G.cast.hit ? G.cast.hit.t : -1 } }; },
  };
  // a gift whose welcome card is still to be shown (see openNews)
  let giftWelcome = null;
  /* ================= Gifts =================
     A link to the game with ?gift=<id> grants that gift once per save: the claim is written into the
     save, so opening the link again does nothing. claim/index.html is a page with its own link preview
     that forwards here. Unknown gifts are ignored; `until` (a date) closes a gift. */
  const GIFTS = {
    playtest500: { pearls: 500, note: 'Thank you for playtesting Tidesong! 500 Moonpearls are in your purse.' },
    decor300: { pearls: 300, note: 'NEW: decorations for your tanks! 300 Moonpearls are in your purse: find the decorations in the market\'s Decor tab.' },
    // (welcome: the gift is shown on the welcome card for what is new, which opens even if it was seen before)
    catch150: { pearls: 2000, welcome: true, note: 'Thank you for playtesting Tidesong! 2,000 Moonpearls are in your purse.' },
  };
  /* ================= Visiting by link =================
     A friend's link (visit/?a=CODE, which forwards here as ?visit=CODE) opens their aquarium once the
     game has settled (after the welcome for a new angler, and anything else on screen). A link opened
     in the browser on a phone where the app is installed leaves the visit waiting for the app instead
     (tidesong.go, visit/index.html): the app takes it up as it starts, or as it comes back to the front. */
  (function visitLink() {
    const GO_KEY = 'tidesong.go', FRESH = 20 * 60e3;
    let waiting = 0;
    const later = code => {
      if (!code) return;
      const go = () => {
        if (modalOpen() || wheel.open || G.phase !== 'idle' || (Tank.isOpen && !Tank.visiting)) { waiting = setTimeout(go, 700); return; }
        waiting = 0;
        Social.visit(code);
      };
      clearTimeout(waiting);
      waiting = setTimeout(go, 1200);
    };
    const held = () => {
      if (!App.standalone) return null;
      let o = null;
      try { o = JSON.parse(localStorage.getItem(GO_KEY)); localStorage.removeItem(GO_KEY); } catch (e) { o = null; }
      return o && Date.now() - (+o.t || 0) < FRESH ? Social.codeIn(o.visit) : null;
    };
    const q = new URLSearchParams(location.search), raw = q.get('visit');
    if (raw) {
      q.delete('visit');
      history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
      try { localStorage.removeItem(GO_KEY); } catch (e) { /* storage unavailable */ }
      later(Social.codeIn(raw));
    } else later(held());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { const c = held(); if (c) later(c); } });
  })();

  (function claimGift() {
    const q = new URLSearchParams(location.search), id = q.get('gift');
    if (!id) return;
    q.delete('gift');
    history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
    const gift = GIFTS[id];
    if (!gift) return;
    if (!Array.isArray(save.gifts)) save.gifts = [];
    if (save.gifts.includes(id)) { setTimeout(() => toast(`You already have the ${fmt(gift.pearls)} Moonpearls from this link. Thank you again!`, '#9fe3b0', 4000), 900); return; }
    if (gift.until && Date.now() > Date.parse(gift.until)) { setTimeout(() => toast('This gift has ended. Thank you for playing!', '#9fe3b0', 4000), 900); return; }
    save.gifts.push(id);
    save.pearls += gift.pearls;
    persist();
    // (a claim is this device's own change, even before the cloud has been asked: see Sync.changed)
    Sync.changed(true);
    updateHUD();
    if (gift.welcome) { giftWelcome = gift; return; }
    setTimeout(() => { toast(`🎁 ${gift.note}`, '#e8c46c', 6500); flashWallet(); }, 900);
  })();

  if (location.hash === '#dev') {
    window.Tidesong.unlockAll();
    const bar = $('#devbar');
    bar.hidden = false;
    bar.querySelectorAll('button[data-r]').forEach(b => b.addEventListener('click', () => { window.Tidesong.hookRarity(b.dataset.r); toast(`Next bite will be ${RARITIES[b.dataset.r].name}`, RARITIES[b.dataset.r].color, 1800); }));
    bar.querySelector('[data-pearls]').addEventListener('click', () => { window.Tidesong.addPearls(50000); flashWallet(); });
  }

  /* ================= Series 2: the news, once, for anglers who were here before it =================
     A band of moonlit water with mystery fish drifting through it (silhouettes only, rimmed in their
     rarity's light: nothing is given away), the species count climbing to its new total, and word of a
     new fishing hole somewhere past Dragonmere. */
  const newsArt = (() => {
    const PARADE = ['mantaray', 'oranda', 'lionsmane', 'narwhal', 'seadragon', 'discus', 'octopus', 'molamola', 'idol', 'gatecarp', 'nautilus', 'batfish', 'coelacanth', 'frogfish', 'opah', 'seaturtle', 'emperorangel', 'butterflykoi'];
    let raf = 0, sil = null, fish = [], t0 = 0;
    function silhouettes(dpr) {
      return PARADE.filter(id => SPECIES[id] && FishArt.has(id)).map(id => {
        const b = FishArt.BOX[id], bw = b[1] - b[0], bh = b[3] - b[2], h = 46, w = Math.round(h * Math.min(2.6, bw / bh));
        const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
        const x = c.getContext('2d'); x.scale(dpr, dpr);
        FishArt.drawFitted(x, id, 1.3, w / 2, h / 2, w, h, { fill: 1 });
        x.globalCompositeOperation = 'source-in'; x.fillStyle = '#0a1426'; x.fillRect(0, 0, w, h);
        return { c, w, h, col: RARITIES[SPECIES[id].rarity].color };
      });
    }
    function start() {
      const box = $('#m-new .wn-art'), cv = box.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
      const W2 = box.clientWidth || 440, H2 = box.clientHeight || 168;
      cv.width = Math.round(W2 * dpr); cv.height = Math.round(H2 * dpr);
      const x = cv.getContext('2d');
      if (!sil) sil = silhouettes(dpr);
      fish = sil.map((s, i) => ({ s, x: (i / sil.length) * (W2 + 160) - 80, y: H2 * (0.42 + ((i * 37) % 11) / 22), k: 0.55 + ((i * 53) % 9) / 18, ph: i * 1.7 })).sort((a, b) => a.k - b.k);
      const calm = UIFX.reduced();
      t0 = performance.now();
      const frame = now => {
        const t = (now - t0) / 1000;
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W2, H2);
        // the moon, its path on the water, and drifting motes of light
        const mx = W2 * 0.72, my = H2 * 0.3;
        let g = x.createRadialGradient(mx, my, 0, mx, my, 70); g.addColorStop(0, 'rgba(255,246,230,0.55)'); g.addColorStop(1, 'rgba(255,246,230,0)');
        x.fillStyle = g; x.fillRect(0, 0, W2, H2);
        x.fillStyle = '#fff6ea'; x.beginPath(); x.arc(mx, my, 15, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(16,20,56,0.55)'; x.fillRect(0, H2 * 0.56, W2, H2);
        for (let i = 0; i < 14; i++) { const y = H2 * 0.58 + i * 6, w = 8 + i * 3; x.fillStyle = `rgba(255,236,220,${0.25 - i * 0.015})`; x.fillRect(mx - w / 2 + Math.sin(t * 1.3 + i) * 3, y, w, 1.2); }
        for (const f of fish) {
          if (!calm) f.x -= 18 * f.k * (1 / 60);
          if (f.x < -f.s.w - 20) f.x = W2 + 20;
          const y = f.y + Math.sin(t * 1.2 + f.ph) * 3, w = f.s.w * f.k, h = f.s.h * f.k;
          x.save(); x.globalAlpha = 0.5 + 0.5 * f.k; x.shadowColor = f.s.col; x.shadowBlur = 10;
          x.translate(f.x + w / 2, y); x.scale(-1, 1); x.drawImage(f.s.c, -w / 2, -h / 2, w, h);
          x.restore();
        }
        for (let i = 0; i < 18; i++) { const px = (i * 97 + t * 8) % W2, py = H2 - ((t * (10 + i % 5 * 4) + i * 23) % H2), a = 0.3 + 0.3 * Math.sin(t * 2 + i); x.fillStyle = `rgba(200,255,240,${a})`; x.beginPath(); x.arc(px, py, 1.1, 0, Math.PI * 2); x.fill(); }
        if (!calm) raf = requestAnimationFrame(frame);
      };
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      // the count climbs to its new total
      const num = $('#m-new .wn-num'), from = +num.dataset.from, to = +num.dataset.to;
      if (calm) { num.textContent = to; return; }
      num.textContent = from;
      const c0 = performance.now() + 550, dur = 1500;
      const count = now => { const k = Math.min(1, Math.max(0, (now - c0) / dur)), e = 1 - Math.pow(1 - k, 3); num.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(count); else { num.closest('.wn-tile').classList.add('takes'); Sound.play('unlock'); } };
      requestAnimationFrame(count);
    }
    return { start, stop() { cancelAnimationFrame(raf); raf = 0; } };
  })();
  /* The welcome card for what is new. Opened by a gift link (catch150), it shows the gift's pearls
     counting into the purse, even for an angler who has seen the card before. */
  function openNews() {
    const G = giftWelcome, box = $('#wn-gift');
    box.hidden = !G;
    openModal('#m-new');
    requestAnimationFrame(() => newsArt.start());
    if (!G) return;
    giftWelcome = null;
    const num = box.querySelector('.wg-num'), to = G.pearls;
    if (UIFX.reduced()) { num.textContent = fmt(to); return; }
    num.textContent = '0';
    const c0 = performance.now() + 700, dur = 1400;
    const count = now => {
      const k = Math.min(1, Math.max(0, (now - c0) / dur)), e = 1 - Math.pow(1 - k, 3);
      num.textContent = fmt(Math.round(to * e));
      if (k < 1) requestAnimationFrame(count);
      else { box.classList.add('landed'); Sound.play('coin', 3); flashWallet(); }
    };
    requestAnimationFrame(count);
  }
  $('#new-go').addEventListener('click', () => closeModal('#m-new'));
  $('#new-map').addEventListener('click', () => { closeModal('#m-new', true); setTimeout(openMap, 320); });

  /* ================= Emberfern Caldera: word of it, once, for anglers already past level 32 =================
     (one who reaches level 32 later finds it the way any water opens, with a note and the map button
     glowing; see announceWaters.) A volcanic dawn: the smoking cone, embers rising, the shapes of ancient
     fish drifting under the water and a great fin cutting slowly across it; the species count climbing to
     its new total. */
  const preArt = (() => {
    const DEEP = ['ammonite', 'dunkleosteus', 'helicoprion', 'stethacanthus', 'plesiosaur', 'anomalocaris', 'ichthyosaur', 'xiphactinus', 'dapedium', 'bothriolepis', 'tiktaalik', 'cephalaspis'];
    let raf = 0, sil = null;
    function silhouettes(dpr) {
      return DEEP.filter(id => SPECIES[id] && FishArt.has(id)).map(id => {
        const b = FishArt.BOX[id], bw = b[1] - b[0], bh = b[3] - b[2], h = 40, w = Math.round(h * Math.min(2.8, bw / bh));
        const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
        const x = c.getContext('2d'); x.scale(dpr, dpr);
        FishArt.drawFitted(x, id, 1.3, w / 2, h / 2, w, h, { fill: 1 });
        x.globalCompositeOperation = 'source-in'; x.fillStyle = '#06161a'; x.fillRect(0, 0, w, h);
        return { c, w, h, col: RARITIES[SPECIES[id].rarity].color };
      });
    }
    function start() {
      const box = $('#m-pre .wn-art'), cv = box.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
      const W2 = box.clientWidth || 440, H2 = box.clientHeight || 168, WL = H2 * 0.5;
      cv.width = Math.round(W2 * dpr); cv.height = Math.round(H2 * dpr);
      const x = cv.getContext('2d');
      if (!sil) sil = silhouettes(dpr);
      const fish = sil.map((s, i) => ({ s, x: (i / sil.length) * (W2 + 160) - 80, y: WL + (H2 - WL) * (0.22 + ((i * 37) % 11) / 30), k: 0.45 + ((i * 53) % 9) / 22, ph: i * 1.7 })).sort((a, b) => a.k - b.k);
      const embers = Array.from({ length: 22 }, (_, i) => ({ x: ((i * 89) % 100) / 100, s: 8 + (i % 5) * 4, ph: i * 0.9 }));
      const calm = UIFX.reduced(), t0 = performance.now();
      const V = { x: W2 * 0.7, y: H2 * 0.2, w: W2 * 0.3 };
      const frame = now => {
        const t = calm ? 6 : (now - t0) / 1000;
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W2, H2);
        // the sun low on the left, and the volcano: a dark cone, its crater glowing, lava down its flank
        let g = x.createRadialGradient(W2 * 0.18, WL - 8, 0, W2 * 0.18, WL - 8, 90); g.addColorStop(0, 'rgba(255,220,160,0.75)'); g.addColorStop(1, 'rgba(255,190,120,0)');
        x.fillStyle = g; x.fillRect(0, 0, W2, H2);
        x.fillStyle = '#fff0d4'; x.beginPath(); x.arc(W2 * 0.18, WL - 6, 13, Math.PI, 0); x.fill();
        for (let i = 8; i >= 0; i--) {
          const u = ((t * 0.05 + i / 9) % 1), px = V.x + u * u * W2 * 0.3 + Math.sin(i * 2 + t * 0.4) * 4 * u, py = V.y - 4 - u * V.y * 1.1, r = 6 + u * 26;
          const a = Math.min(1, u * 9) * (1 - u);
          g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(40,28,36,${0.85 * a})`); g.addColorStop(1, 'rgba(40,28,36,0)');
          x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
        }
        x.fillStyle = '#2a1826';
        x.beginPath(); x.moveTo(V.x - V.w, WL); x.quadraticCurveTo(V.x - V.w * 0.25, V.y + 16, V.x - 7, V.y); x.lineTo(V.x + 7, V.y + 1); x.quadraticCurveTo(V.x + V.w * 0.25, V.y + 16, V.x + V.w, WL); x.closePath(); x.fill();
        const breath = 0.7 + 0.3 * Math.sin(t * 1.3);
        g = x.createRadialGradient(V.x, V.y, 0, V.x, V.y, 26); g.addColorStop(0, `rgba(255,170,80,${0.9 * breath})`); g.addColorStop(1, 'rgba(255,120,60,0)');
        x.fillStyle = g; x.fillRect(V.x - 26, V.y - 26, 52, 52);
        x.strokeStyle = 'rgba(255,120,50,0.85)'; x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(V.x + 3, V.y + 2); x.bezierCurveTo(V.x + 14, V.y + 20, V.x + 8, V.y + 34, V.x + 22, WL - 2); x.stroke();
        // the near shore: a tree fern against the dawn
        x.strokeStyle = '#141c14'; x.fillStyle = '#141c14'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(26, WL + 2); x.quadraticCurveTo(30, WL - 30, 36, WL - 58); x.stroke();
        x.lineWidth = 2;
        for (let k = 0; k < 7; k++) { const a = -Math.PI + (k / 6) * Math.PI, sw = Math.sin(t * 0.8 + k) * 0.04; x.beginPath(); x.moveTo(36, WL - 58); x.quadraticCurveTo(36 + Math.cos(a + sw) * 22, WL - 70 + Math.sin(a) * 6, 36 + Math.cos(a + sw) * 40, WL - 50 + Math.abs(Math.cos(a)) * 14); x.stroke(); }
        // the water: dark, the fire's reflection shimmering in it
        g = x.createLinearGradient(0, WL, 0, H2); g.addColorStop(0, 'rgba(30,70,66,0.92)'); g.addColorStop(1, 'rgba(6,26,28,0.98)');
        x.fillStyle = g; x.fillRect(0, WL, W2, H2 - WL);
        for (let i = 0; i < 12; i++) { const y = WL + 3 + i * 5, w = 6 + i * 2.5; x.fillStyle = `rgba(255,150,80,${0.4 - i * 0.03})`; x.fillRect(V.x + 4 - w / 2 + Math.sin(t * 1.4 + i) * 3, y, w, 1.3); }
        for (let i = 0; i < 10; i++) { const y = WL + 3 + i * 5, w = 10 + i * 3; x.fillStyle = `rgba(255,226,170,${0.35 - i * 0.03})`; x.fillRect(W2 * 0.18 - w / 2 + Math.sin(t * 1.2 + i * 1.3) * 3, y, w, 1.2); }
        // ancient shapes drifting under the surface, rimmed in their rarity's light
        for (const f of fish) {
          const fx = ((f.x - t * 14 * f.k) % (W2 + 160) + W2 + 160) % (W2 + 160) - 80;
          const y = f.y + Math.sin(t * 1.1 + f.ph) * 2, w = f.s.w * f.k, h = f.s.h * f.k;
          x.save(); x.globalAlpha = 0.35 + 0.4 * f.k; x.shadowColor = f.s.col; x.shadowBlur = 8;
          x.translate(fx + w / 2, y); x.scale(-1, 1); x.drawImage(f.s.c, -w / 2, -h / 2, w, h);
          x.restore();
        }
        // the great fin, cutting slowly across, its wake opening behind it
        const fx = ((t * 24 + W2 * 0.42) % (W2 + 140)) - 70, fh = 24, fw = 20;
        const wk = x.createLinearGradient(fx + fw * 0.5, 0, fx - 64, 0);
        wk.addColorStop(0, 'rgba(240,246,244,0.55)'); wk.addColorStop(0.45, 'rgba(240,246,244,0.22)'); wk.addColorStop(1, 'rgba(240,246,244,0)');
        x.strokeStyle = wk; x.lineCap = 'round';
        for (const sd of [-1, 1]) {   // two arms opening behind the fin, rippling as they spread
          x.lineWidth = sd < 0 ? 1 : 1.4; x.beginPath();
          for (let i = 0; i <= 14; i++) { const k = i / 14, px = fx + fw * 0.5 - k * 66, py = WL + 1 + sd * (k * 8 + Math.sin(k * 9 - t * 5) * k * 1.2); i ? x.lineTo(px, py) : x.moveTo(px, py); }
          x.stroke();
        }
        x.fillStyle = wk; x.globalAlpha = 0.35;   // the churned trail between them
        x.beginPath(); x.ellipse(fx - 18, WL + 1.5, 26, 2.2, 0, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
        x.fillStyle = '#1a2224';
        x.beginPath(); x.moveTo(fx + fw * 0.55, WL + 1); x.bezierCurveTo(fx + fw * 0.45, WL - fh * 0.5, fx + fw * 0.15, WL - fh * 0.92, fx - fw * 0.24, WL - fh); x.quadraticCurveTo(fx - fw * 0.18, WL - fh * 0.5, fx - fw * 0.5, WL + 1); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(255,170,110,0.7)'; x.lineWidth = 1;
        x.beginPath(); x.moveTo(fx - fw * 0.24, WL - fh); x.quadraticCurveTo(fx - fw * 0.18, WL - fh * 0.5, fx - fw * 0.5, WL + 1); x.stroke();
        x.fillStyle = 'rgba(245,250,248,0.75)'; x.beginPath(); x.ellipse(fx, WL + 1, fw * 0.6, 1.6, 0, 0, Math.PI * 2); x.fill();
        // embers rising on the warm air
        for (const e of embers) {
          const py = H2 - ((t * e.s + e.ph * 40) % (H2 + 20)), px = e.x * W2 + Math.sin(t * 0.9 + e.ph) * 6, a = 0.45 + 0.45 * Math.sin(t * 3 + e.ph);
          x.fillStyle = `rgba(255,${150 + (e.ph * 30) % 80},90,${a})`; x.beginPath(); x.arc(px, py, 1.2, 0, Math.PI * 2); x.fill();
        }
        if (!calm) raf = requestAnimationFrame(frame);
      };
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      // the count climbs to its new total
      const num = $('#m-pre .wn-num'), from = SPECIES_ORDER.length - SECRET_SPECIES.size, to = SPECIES_ORDER.length;
      if (calm) { num.textContent = to; return; }
      num.textContent = from;
      const c0 = performance.now() + 550, dur = 1500;
      const count = now => { const k = Math.min(1, Math.max(0, (now - c0) / dur)), e = 1 - Math.pow(1 - k, 3); num.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(count); else { num.closest('.wn-tile').classList.add('takes'); Sound.play('rumble'); } };
      requestAnimationFrame(count);
    }
    return { start, stop() { cancelAnimationFrame(raf); raf = 0; } };
  })();
  const needPre = () => lvl().level >= SECRET_LEVEL && !save.s3;
  function openPre() {
    $('#pre-n').textContent = SECRET_SPECIES.size;
    openModal('#m-pre');
    requestAnimationFrame(() => preArt.start());
  }
  $('#pre-later').addEventListener('click', () => closeModal('#m-pre'));
  $('#pre-map').addEventListener('click', () => { closeModal('#m-pre', true); setTimeout(openMap, 320); });

  /* ================= The grand aquariums: word of the three new tanks, once =================
     For anglers who had begun before they came (a new one finds them in the Market in time). The three
     tanks themselves, alive in a strip across the top (the Market's own previews), and the room you can
     keep fish in climbing from the first six tanks' to all nine's. */
  const grandArt = (() => {
    let raf = 0;
    function start() {
      const cvs = [...document.querySelectorAll('#m-grand .gr-strip canvas')], calm = UIFX.reduced();
      const frame = now => {
        for (const c of cvs) Tank.preview(c, c.dataset.tank, now / 1000);
        // (with reduced motion, a few frames so each tank is drawn, then still)
        if (!calm || now - t0 < 900) raf = requestAnimationFrame(frame);
      };
      const t0 = performance.now();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      const num = $('#m-grand .wn-num'), from = tanksRoom(5), to = tanksRoom(TANKS.length - 1);
      if (calm) { num.textContent = to; return; }
      num.textContent = from;
      const c0 = performance.now() + 550, dur = 1500;
      const count = now => { const k = Math.min(1, Math.max(0, (now - c0) / dur)), e = 1 - Math.pow(1 - k, 3); num.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(count); };
      requestAnimationFrame(count);
    }
    return { start, stop() { cancelAnimationFrame(raf); raf = 0; } };
  })();
  const needGrand = () => !save.s4;
  function openGrand() {
    openModal('#m-grand');
    requestAnimationFrame(() => grandArt.start());
  }
  $('#grand-later').addEventListener('click', () => closeModal('#m-grand'));
  $('#grand-shop').addEventListener('click', () => { closeModal('#m-grand', true); setTimeout(() => openShop('tanks'), 320); });

  /* ================= A newer save from the cloud =================
     Another device played since this one last met the cloud: its save is put in place while the game
     plays on (js/sync.js says when: behind the splash, or at a calm moment with nothing open and no fish
     on the line), the same as opening the game with it, but without reloading. Everything that shows
     the save is drawn from it again; a cast still waiting for a bite carries on at the same water.
     Returns false if it can't be done here (Sync then reloads the page with it). */
  function swapSave(json) {
    if (Tank.isOpen || Tank.visiting) return false;
    let d = null;
    try { d = JSON.parse(json); } catch (e) { return false; }
    if (!d || typeof d !== 'object' || !Array.isArray(d.net)) return false;
    try { localStorage.setItem(SAVE_KEY, json); } catch (e) { return false; }
    const was = save.loc;
    save = load();
    if (!isUnlocked(locById(save.loc))) save.loc = 'mistwillow';
    Tank.reload();
    if (save.loc !== was) {
      // (another water: the line comes in, and the new water is set out as on arriving)
      if (G.phase !== 'idle') toIdle();
      syncScene(true); resetShoal();
      Flourish.setLocation(save.loc, G.t);
      if (Sound.ready) Sound.startAmbient(save.loc);
    }
    secretGlow();
    updateHUD();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage unavailable */ }
    // (the Lodge, the boards, the week's chip, the scrapbook's dot: each looks at the save again)
    Festival.refresh(); Social.refresh(); Board.refresh(); Badges.dot(); Badges.poke();
    return true;
  }

  /* ================= Boot ================= */
  resize();
  Flourish.setLocation(save.loc, 0);
  updateHUD();
  toIdle();
  // what greets you (the welcome, what is new, Emberfern's word, the grand aquariums', a cup's results or the week's card) comes as the splash lifts
  // (one of them, the first that applies: see arrival)
  const greet = () => {
    if (!save.intro) { openModal('#m-intro'); Sync.warm(); arrival.used = true; }
    else if (!save.s2 || giftWelcome) { openNews(); arrival.used = true; }
    else if (needPre()) { openPre(); arrival.used = true; }
    else if (needGrand()) { openGrand(); arrival.used = true; }
    else Festival.offer(1600);
  };
  // a water no map showed, open and not yet looked at: the map button glows the colour of embers until you do
  function secretGlow() { const S = LOCATIONS.find(l => l.secret); if (S && lvl().level >= S.level && Array.isArray(save.mapSeen) && !save.mapSeen.includes(S.id)) { $('#btn-place').classList.add('pulse'); glow($('#btn-place'), 'ember'); } }
  secretGlow();
  if (window.Splash) Splash.after(greet); else greet();
  if (save.marketGift) {
    const gift = save.marketGift;
    delete save.marketGift;
    persist();
    setTimeout(() => toast(`The Driftwood Market has opened. Your earlier catches sold for ${fmt(gift)} Moonpearls.`, '#e8c46c', 6000, { go: 'shop:bait' }), 1200);
  }
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
  // started: the splash waits for a few smooth frames (and the fonts, and the cloud) and lifts
  if (window.Splash) Splash.booted();
})();
