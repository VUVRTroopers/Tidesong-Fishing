/* Tidesong — the aquarium. Kept fish live here: they swim and explore their tank, meet one another,
   make friends and sometimes mates, and the rarer ones leave Moonpearls on the sand. Most of this is
   never explained in the game; players find it by watching and touching. js/tank-env.js draws the
   tanks; game.js hands this module an api object and all state lives in the shared save. */
'use strict';

const Tank = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const $ = s => document.querySelector(s);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const pearlsHTML = n => `<span class="pearl" aria-hidden="true"></span>${fmt(n)}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HOUR = 3600e3;

  /* ================= Temperaments =================
     zone: where in the water a fish likes to be (t top, m middle, b bottom); spd: cruising pace;
     flags: S schools, Y shy, P playful, T territorial, F forages, C curious, G glows, A lurks and ambushes,
     H likes a hiding place, V swims upright, W walks the bottom, E long, eel-like body, J drifts like a
     jellyfish (upright, pulsing, and never perches);
     react: what it does when touched. */
  const TR = {
    trout: ['m', 1.1, 'C', 'dart'], salmon: ['m', 1.2, '', 'leap'], pomfret: ['m', 1.0, 'S', 'flash'],
    catfish: ['b', 0.65, 'FH', 'gulp'], crucian: ['b', 0.8, 'FS', 'nuzzle'], tilapia: ['m', 0.9, 'FC', 'nuzzle'],
    carp: ['b', 0.75, 'FC', 'gulp'], bluegill: ['m', 1.0, 'SC', 'nuzzle'], perch: ['m', 1.0, 'S', 'dart'],
    roach: ['m', 1.1, 'S', 'flash'], tench: ['b', 0.7, 'F', 'nuzzle'], mudskipper: ['b', 0.8, 'PW', 'hop'],
    lanternfish: ['m', 1.1, 'SG', 'glow'], killifish: ['t', 1.3, 'S', 'dart'], glassfish: ['m', 0.9, 'SYG', 'flash'],
    clownfish: ['m', 0.9, 'P', 'wiggle'], snapper: ['m', 1.0, '', 'dart'], tang: ['m', 1.1, 'S', 'wiggle'],
    butterflyfish: ['m', 0.9, 'Y', 'glide'], cod: ['b', 0.8, 'F', 'gulp'], char: ['m', 1.0, '', 'dart'],
    herring: ['t', 1.3, 'S', 'flash'], sculpin: ['b', 0.45, 'YH', 'flare'], goldfish: ['m', 0.8, 'CP', 'nuzzle'],
    loach: ['b', 0.8, 'FHE', 'bury'], paradise: ['m', 1.0, 'T', 'flare'],
    puffer: ['m', 0.55, 'C', 'puff'], grouper: ['b', 0.55, 'H', 'gulp'], pike: ['m', 1.3, 'A', 'dart'],
    barracuda: ['m', 1.4, 'A', 'dart'], bass: ['m', 1.0, 'AC', 'gulp'], gar: ['t', 0.8, 'A', 'glide'],
    eel: ['b', 0.75, 'HE', 'curl'], archerfish: ['t', 1.0, 'C', 'squirt'], paddlefish: ['m', 0.75, 'F', 'glide'],
    lionfish: ['m', 0.5, '', 'flare'], parrotfish: ['m', 0.9, 'F', 'bubble'], triggerfish: ['b', 1.0, 'TF', 'flare'],
    sturgeon: ['b', 0.55, 'F', 'glide'], halibut: ['b', 0.5, 'H', 'bury'], wolffish: ['b', 0.55, 'H', 'gulp'],
    snakehead: ['m', 0.9, 'T', 'dart'], tigerfish: ['m', 1.4, 'P', 'dart'],
    koi: ['m', 0.75, 'C', 'nuzzle'], flyingfish: ['t', 1.4, '', 'leap'], angelfish: ['m', 0.65, '', 'glide'],
    axolotl: ['b', 0.45, 'CPW', 'blush'], betta: ['m', 0.65, 'T', 'flare'], anglerfish: ['b', 0.45, 'GH', 'glow'],
    seahorse: ['m', 0.3, 'YV', 'curl'], mandarin: ['b', 0.55, 'Y', 'spin'], oarfish: ['m', 0.4, 'E', 'glide'],
    icefish: ['m', 0.65, 'G', 'glide'], swordfish: ['m', 1.6, '', 'dart'], flowerhorn: ['m', 0.9, 'TC', 'flare'],
    penguin: ['m', 1.5, 'PC', 'penguin'], dolphin: ['m', 1.4, 'PC', 'loop'],
    dragonfish: ['m', 1.0, 'GP', 'ember'],
    // Series 2
    rudd: ['t', 1.1, 'S', 'flash'], bream: ['b', 0.75, 'FS', 'nuzzle'], dace: ['m', 1.3, 'S', 'dart'], chub: ['m', 1.0, 'C', 'gulp'],
    minnow: ['m', 1.3, 'SY', 'dart'], gudgeon: ['b', 0.9, 'FS', 'dart'], pumpkinseed: ['m', 0.9, 'TC', 'flare'], bleak: ['t', 1.4, 'S', 'flash'],
    crappie: ['m', 0.9, 'SH', 'dart'], neon: ['m', 1.3, 'SG', 'flash'], glowlight: ['m', 1.2, 'SG', 'glow'], hatchetfish: ['t', 1.2, 'S', 'leap'],
    guppy: ['t', 1.1, 'PC', 'wiggle'], pickerel: ['m', 1.1, 'AH', 'dart'], molly: ['m', 0.9, 'FP', 'nuzzle'],
    damsel: ['m', 1.1, 'T', 'flare'], chromis: ['m', 1.2, 'S', 'flash'], anthias: ['m', 1.1, 'SP', 'wiggle'], goby: ['b', 0.8, 'HW', 'bury'],
    blenny: ['b', 0.9, 'CW', 'hop'], banggai: ['m', 0.5, 'SY', 'glide'], sergeant: ['m', 1.1, 'ST', 'dart'], wrasse: ['m', 1.3, 'PC', 'wiggle'],
    capelin: ['m', 1.4, 'S', 'flash'], haddock: ['b', 0.9, 'FS', 'gulp'], mackerel: ['m', 1.5, 'S', 'dart'], pollock: ['m', 1.2, 'S', 'dart'],
    redfish: ['b', 0.6, 'Y', 'glide'], medaka: ['t', 1.1, 'S', 'dart'], bitterling: ['m', 1.0, 'SC', 'flash'], whitecloud: ['t', 1.2, 'S', 'flash'],
    ayu: ['m', 1.3, 'T', 'dart'], gourami: ['m', 0.7, 'C', 'nuzzle'], danio: ['m', 1.0, 'SY', 'flash'],
    garibaldi: ['m', 0.9, 'T', 'flare'], sardine: ['t', 1.5, 'S', 'flash'], seabream: ['m', 1.0, 'S', 'dart'], mullet: ['t', 1.1, 'S', 'leap'],
    zander: ['b', 1.0, 'AY', 'dart'], muskie: ['m', 1.2, 'A', 'dart'], orfe: ['t', 1.2, 'SC', 'flash'], bowfin: ['b', 0.7, 'HT', 'gulp'],
    piranha: ['m', 1.2, 'S', 'gulp'], knifefish: ['m', 0.6, 'YH', 'glide'], bichir: ['b', 0.6, 'HE', 'curl'], moray: ['b', 0.6, 'HAE', 'gulp'],
    boxfish: ['m', 0.6, 'C', 'wiggle'], idol: ['m', 0.9, 'S', 'glide'], porcupinefish: ['m', 0.5, 'C', 'puff'], unicornfish: ['m', 1.1, 'S', 'dart'],
    batfish: ['m', 0.6, 'CY', 'glide'], lumpfish: ['b', 0.4, 'CH', 'wiggle'], monkfish: ['b', 0.35, 'AH', 'gulp'], ratfish: ['b', 0.7, 'YG', 'glide'],
    lingcod: ['b', 0.8, 'AT', 'gulp'], hifin: ['m', 0.8, 'F', 'glide'], giantgourami: ['m', 0.6, 'C', 'nuzzle'], mekong: ['b', 0.6, 'F', 'gulp'],
    gurnard: ['b', 0.6, 'WC', 'flare'], johndory: ['m', 0.5, 'A', 'gulp'], scorpionfish: ['b', 0.3, 'AH', 'flare'], conger: ['b', 0.6, 'HE', 'curl'],
    stargazer: ['b', 0.4, 'AH', 'bury'],
    pondjelly: ['m', 0.35, 'JG', 'pulse'], goldentrout: ['m', 1.2, 'C', 'leap'], electriceel: ['b', 0.6, 'GHE', 'zap'], discus: ['m', 0.7, 'SY', 'glide'],
    arapaima: ['m', 0.8, 'A', 'gulp'], seadragon: ['m', 0.25, 'Y', 'curl'], ribboneel: ['b', 0.5, 'HE', 'gulp'], emperorangel: ['m', 0.8, 'T', 'glide'],
    cuttlefish: ['b', 0.5, 'WC', 'ink'], humphead: ['m', 0.7, 'C', 'nuzzle'], seaangel: ['m', 0.4, 'JG', 'pulse'], greenlandshark: ['b', 0.35, '', 'glide'],
    lionsmane: ['m', 0.3, 'JG', 'pulse'], oranda: ['m', 0.6, 'CP', 'nuzzle'], butterflykoi: ['m', 0.7, 'C', 'nuzzle'], mahseer: ['m', 1.1, 'C', 'leap'],
    nautilus: ['m', 0.4, 'Y', 'glide'], octopus: ['b', 0.6, 'HC', 'ink'], frogfish: ['b', 0.3, 'WA', 'gulp'], fireflysquid: ['m', 0.9, 'SG', 'glow'],
    mantaray: ['m', 0.9, 'C', 'loop'], seaturtle: ['m', 0.6, 'C', 'glide'], narwhal: ['m', 1.0, 'PC', 'loop'], salamander: ['b', 0.3, 'WH', 'gulp'],
    gatecarp: ['m', 1.0, 'GP', 'leap'], molamola: ['m', 0.4, 'C', 'flash'], opah: ['m', 1.2, '', 'flash'], coelacanth: ['b', 0.45, 'HY', 'glide'],
    mermaid: ['m', 1.0, 'PCG', 'sing'],
    // Emberfern Caldera
    knightia: ['m', 1.3, 'S', 'flash'], dapedium: ['m', 0.8, 'F', 'nuzzle'], cephalaspis: ['b', 0.6, 'F', 'bury'], climatius: ['m', 1.2, 'S', 'dart'],
    priscacara: ['m', 1.0, 'SC', 'dart'], pteraspis: ['m', 0.9, 'S', 'glide'], bothriolepis: ['b', 0.4, 'FW', 'bury'], stethacanthus: ['m', 0.9, 'T', 'flare'],
    hybodus: ['b', 0.8, 'C', 'gulp'], eusthenopteron: ['m', 0.8, 'A', 'dart'], ammonite: ['m', 0.35, 'Y', 'ink'], helicoprion: ['m', 1.0, 'A', 'gulp'],
    tiktaalik: ['b', 0.45, 'WC', 'hop'], anomalocaris: ['m', 0.8, 'C', 'spin'], xiphactinus: ['m', 1.4, 'A', 'dart'], dunkleosteus: ['b', 0.6, 'T', 'gulp'],
    ichthyosaur: ['m', 1.4, 'PC', 'loop'], plesiosaur: ['m', 0.7, 'C', 'glide'], megalodon: ['m', 0.8, 'C', 'gulp'],
    // the festival fish (js/events-data.js)
    candybasslet: ['b', 0.8, 'YH', 'wiggle'], bluefin: ['m', 1.6, 'S', 'dart'], ranchu: ['m', 0.5, 'CP', 'nuzzle'],
    kissinggourami: ['m', 0.7, 'C', 'nuzzle'], cherrysalmon: ['m', 1.2, 'S', 'leap'], mahimahi: ['t', 1.5, 'P', 'flash'],
    sockeye: ['m', 1.2, 'S', 'leap'], barreleye: ['m', 0.35, 'YG', 'glow'], auroratrout: ['m', 1.1, 'CG', 'flash'],
  };
  const GLOW = {
    lanternfish: '#8ff4ff', glassfish: '#cfeeff', anglerfish: '#b8ffe8', icefish: '#bfe4ff', dragonfish: '#ffb05a',
    neon: '#6ae8ff', glowlight: '#ff9a60', pondjelly: '#ffd0b0', lionsmane: '#ffb070', seaangel: '#ffc0b0', electriceel: '#a8e8ff',
    fireflysquid: '#6ac8ff', ratfish: '#9affc8', gatecarp: '#ffc860', mermaid: '#a8fff0',
    barreleye: '#7aff9a', auroratrout: '#a8ffd8',
  };
  const AIR = new Set(['gar', 'snakehead', 'betta', 'paradise', 'mudskipper', 'axolotl', 'bowfin', 'bichir', 'electriceel', 'arapaima', 'gourami', 'giantgourami', 'seaturtle', 'narwhal', 'tiktaalik', 'ichthyosaur', 'plesiosaur']);
  // bodies that do not bend as they swim (a shell, a box, a disc, a frond-covered dragon, wings seen from above)
  const RIGID = new Set(['penguin', 'puffer', 'seahorse', 'boxfish', 'porcupinefish', 'lumpfish', 'seaturtle', 'nautilus', 'frogfish', 'molamola', 'seadragon', 'mantaray', 'ammonite', 'anomalocaris', 'bothriolepis', 'plesiosaur']);
  // the swift and the playful who sometimes lap the whole tank
  const LAPS = new Set(['penguin', 'dolphin', 'dragonfish', 'swordfish', 'flyingfish', 'mantaray', 'narwhal', 'opah', 'mermaid', 'bluefin', 'mahimahi', 'ichthyosaur', 'megalodon']);
  const TALL = new Set(['angelfish', 'seahorse', 'penguin', 'lionfish', 'pomfret', 'butterflyfish', 'mandarin']);
  const traits = id => {
    const t = TR[id] || ['m', 1, '', 'dart'];
    const f = t[2];
    return { zone: t[0], spd: t[1], flags: f, react: t[3], S: f.includes('S'), Y: f.includes('Y'), P: f.includes('P'), T: f.includes('T'), F: f.includes('F'), C: f.includes('C'), G: f.includes('G'), A: f.includes('A'), H: f.includes('H'), V: f.includes('V'), W: f.includes('W'), E: f.includes('E'), J: f.includes('J') };
  };
  function temperament(id) {
    if (id === 'mermaid') return 'Playful, curious and always singing';
    const t = traits(id), bits = [];
    if (t.P) bits.push('playful');
    if (t.C) bits.push('curious');
    if (t.Y) bits.push('shy');
    if (t.T) bits.push('territorial');
    if (t.S) bits.push('happiest in company');
    if (t.A) bits.push('a patient lurker');
    if (t.F && bits.length < 2) bits.push('always rummaging');
    if (t.G && bits.length < 2) bits.push('softly aglow');
    if (t.H && !t.Y && bits.length < 2) bits.push('fond of a hiding place');
    if (t.J && bits.length < 3) bits.push('drifting and dreamy');
    if (t.W && bits.length < 2) bits.push('happiest walking the bottom');
    if (t.spd >= 1.3 && bits.length < 3) bits.push('quick');
    if (t.spd <= 0.5 && bits.length < 3) bits.push('unhurried');
    if (!bits.length) bits.push('easy-going');
    const s = bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}` : bits[0];
    return s[0].toUpperCase() + s.slice(1);
  }

  /* ================= Bonds ================= */
  const HOMES = {};
  for (const L of LOCATIONS) for (const r in L.fish) for (const id in L.fish[r]) (HOMES[id] = HOMES[id] || new Set()).add(L.id);
  const shareHome = (a, b) => { const A = HOMES[a], B = HOMES[b]; if (!A || !B) return false; for (const x of A) if (B.has(x)) return true; return false; };
  const bkey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const hash01 = (a, b) => { let h = (Math.min(a, b) * 2654435761 + Math.max(a, b) * 40503) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
  /* How readily two fish warm to each other: kin and fish from the same waters get on best; two
     territorial fish least. Every pair also has a chemistry of its own. */
  function affinity(a, b) {
    const A = traits(a.id), B = traits(b.id);
    let k = 1;
    if (a.id === b.id) k *= 2.2; else if (shareHome(a.id, b.id)) k *= 1.4;
    if (A.T && B.T) k *= 0.4;
    if (A.Y || B.Y) k *= 0.8;
    if (A.P && B.P) k *= 1.3;
    if (A.S && a.id === b.id) k *= 1.2;
    // (a pair prone to ruffles seldom warms to each other)
    if (tempOf(a, b) >= PRONE) k *= 0.35;
    return k * (0.75 + 0.5 * hash01(a.uid, b.uid));
  }
  /* ================= Ruffles =================
     Not every pair of fish gets along. Two territorial fish, a shy one beside a boisterous one, two
     hiders after the same hidey-hole... and now and then two that simply don't click, for each pair has
     a chemistry of its own (so no two anglers' tanks turn out alike). Such a pair, sharing a tank,
     slowly ruffle each other's fins (S.rubs, 0..100, see tickRubs): faster when hungry, slower among
     decorations that give them places to keep apart, and never once they are friends. Ruffled (from
     RUFFLED), each is a little less content (MOOD.ruffle each, up to MOOD.ruffleCap), which tells on its
     pearls and on a mated pair's Moonlily; now and then they huff at each other and turn away. Apart,
     it smooths over within a few hours. It is never more than a ruffle: no fish comes to harm, and any
     tank can be made peaceful by moving a fish. About one pair in 25 is prone (one in an 8-fish tank,
     and a third of such tanks have none): two territorial fish two times in five, a shy fish and a bold
     one one in five, two schooling fish or two of a kind almost never. */
  const PRONE = 0.42, RUFFLED = 50, RUB = { grow: 60, ease: 14 };
  function temper(a, b) {
    if (a.id === 'mermaid' || b.id === 'mermaid') return 0;
    const A = traits(a.id), B = traits(b.id);
    if (A.J || B.J) return 0; // (jellies drift past everyone)
    let k = 0.05;
    if (A.T && B.T) k += 0.34; else if (A.T || B.T) k += 0.12;
    const bold = X => X.P || X.T || X.A || X.spd >= 1.3;
    if ((A.Y && bold(B)) || (B.Y && bold(A))) k += 0.22;
    if ((A.A && B.Y) || (B.A && A.Y)) k += 0.06;
    if (A.H && B.H) k += 0.1;
    if (A.F && B.F) k += 0.05;
    if (a.id === b.id) k -= A.T ? 0.04 : 0.3;
    if (A.S && B.S) k -= 0.18;
    if (A.P && B.P) k -= 0.1;
    // (a chemistry of their own, apart from the warmth of their bond)
    const c = hash01(a.uid * 7 + 3, b.uid * 13 + 5);
    k += (c - 0.5) * 0.34 + (c > 0.975 ? 0.3 : 0);
    return clamp(k, 0, 1);
  }
  const tempC = new Map();
  const tempOf = (a, b) => { const k = bkey(a.uid, b.uid); let v = tempC.get(k); if (v === undefined) { v = temper(a, b); tempC.set(k, v); } return v; };
  const rubOf = (u1, u2) => (S && S.rubs && S.rubs[bkey(u1, u2)]) || 0;
  const badge = (kind, v) => { if (api && api.note) api.note(kind, v); };
  const BOND = [[100, 'Mates'], [80, 'Best friends'], [50, 'Friends'], [20, 'Acquainted']];
  let S = null; // the save's tank state
  const bond = (a, b) => (S.bonds[bkey(a, b)] || 0);
  const mateOf = uid => S.mates[uid];
  const fishRec = uid => api.save.net.find(f => f.uid === uid);
  /* Raise a bond, and when two of a kind are closest of all and both free, they become mates. */
  function addBond(a, b, v, live) {
    const k = bkey(a.uid, b.uid), cur = S.bonds[k] || 0;
    const nv = clamp(cur + v, 0, 100);
    S.bonds[k] = Math.round(nv * 100) / 100;
    dirty = true;
    if ((cur < 50) !== (nv < 50) || (cur < 80) !== (nv < 80)) compDirty = true;
    if (cur < 80 && nv >= 80) badge('bestie', { ids: [a.id, b.id] });
    // (two mermaids are the dearest of friends, never mates)
    if (nv >= 100 && a.id === b.id && a.id !== 'mermaid' && !S.mates[a.uid] && !S.mates[b.uid]) {
      S.mates[a.uid] = b.uid; S.mates[b.uid] = a.uid; compDirty = true;
      badge('couple', { id: a.id });
      if (live) celebrate(a, b);
      else S.news = (S.news || []).concat([[a.uid, b.uid]]).slice(-6);
      heard('mates', a, b, live);
    } else if (cur < 80 && nv >= 80) heard('best', a, b, live);
    else if (cur < 50 && nv >= 50) heard('friends', a, b, live);
  }
  /* New friends, best friends and mates are always told about: right there in the tank when you are
     watching them become so (mates dance, friends get a little + over them), otherwise by a little
     float beside the Aquarium button at the next calm moment (game.js takes them with takeNews). */
  let fresh = [];
  function heard(kind, a, b, live) {
    if (live && isOpen) { if (kind !== 'mates') bondPop(kind, a, b); return; }
    fresh.push(kind);
    if (fresh.length > 40) fresh.shift();
  }
  function takeNews() {
    if (!fresh.length) return null;
    const out = { mates: 0, best: 0, friends: 0 };
    for (const k of fresh) out[k] += 1;
    fresh = [];
    return out;
  }
  function bondPop(kind, a, b) {
    if (view !== 'tank' || !sc) return;
    const el = document.createElement('div'), x = clamp((a.x + b.x) / 2, 24, W - 24), y = clamp(Math.min(a.y, b.y) - Math.max(a.len, b.len) * 0.85, 22, H - 22);
    el.className = `bond-pop in-tank ${kind}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<b>+</b>${FRIENDS_SVG}`;
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    $('#tank-stage').appendChild(el);
    setTimeout(() => el.remove(), 2700);
    if (kind === 'best') sparkle(x, y, '#ffe7a0', 4, 0.8);
    play('bond', kind);
  }
  function forget(uid) {
    compDirty = true;
    for (const k of Object.keys(S.bonds)) { const [a, b] = k.split('-').map(Number); if (a === uid || b === uid) delete S.bonds[k]; }
    for (const k of Object.keys(S.rubs || {})) { const [a, b] = k.split('-').map(Number); if (a === uid || b === uid) delete S.rubs[k]; }
    const m = S.mates[uid];
    if (m !== undefined) { delete S.mates[m]; delete S.mates[uid]; }
    if (S.news) S.news = S.news.filter(([a, b]) => a !== uid && b !== uid);
  }
  function bondsOf(uid) {
    const out = [];
    for (const k in S.bonds) {
      const [a, b] = k.split('-').map(Number);
      if (a !== uid && b !== uid) continue;
      const other = a === uid ? b : a, v = S.bonds[k];
      if (v >= 20 || S.mates[uid] === other) out.push({ uid: other, v: S.mates[uid] === other ? 101 : v });
    }
    return out.sort((x, y) => y.v - x.v);
  }

  /* ================= Aquariums =================
     Every tank bought is kept; each fish lives in one (its record's `t`). `here` is the tank on screen
     and `drops` the pearls on its sand. */
  let here = 0, drops = [];
  const tankOf = rec => clamp(rec.t | 0, 0, api.save.netTier);
  const fishIn = t => api.save.net.filter(r => tankOf(r) === t);
  const sandOf = t => (S.sands[t] || (S.sands[t] = []));
  const tanks = () => TANKS.slice(0, api.save.netTier + 1).map((T, i) => i);
  /* Where a new catch goes: the tank on screen (or last looked at) if it has room, else the newest
     tank with room, else (when every tank is full) the newest. */
  function homeFor() {
    const n = api.save.netTier, at = clamp((isOpen ? here : S.at) | 0, 0, n), room = t => fishIn(t).length < TANKS[t].cap;
    if (room(at)) return at;
    for (let t = n; t >= 0; t--) if (room(t)) return t;
    return n;
  }

  /* ================= Moonpearls =================
     Every kept fish slowly makes Moonpearls: PEARL_K x (its sale price)^PEARL_EXP an hour, times how
     content it is (MOOD below). Pearls grow only gently with a fish's worth, so a happy bowl of commons
     and a couple of rares pays its way from the first day (about 50 an hour: a pack of Glow Worms every
     hour and a half, a Tier I upgrade or a trinket in an afternoon or overnight), while a legendary or
     extreme catch is worth more sold than kept for a few days (it takes about 3 and 12 days of a happy
     fish's pearls to match its price). Bigger fish of a kind make a little more, and a shimmering one half as
     much again or more (SHIMMER.pearls in js/data.js: x1.5, x1.65 for a second form, x1.8 for a third).
     Tuned in a simulation of 30-day careers (fishing, keeping or selling, buying gear, tanks and
     decorations, checking in a few times a day, fish fed, making friends and pairing up hour by hour):
     a player who fishes an hour a day and keeps their fish happy now earns about 40% of their pearls
     from the tanks in days 2-3 (was 22%) and about 60% later (was 79%: the tanks out-earned fishing
     nearly four to one); one who fishes two hours a day, about 30% and then under 40% (was 80%). The
     tanks matter from the start, and at the top they keep pace with fishing rather than outrun it.
     While you watch, a fish drops a pearl of about DROP pearls now and then; while you are away its
     pearls pile up and appear as a few big ones when you come back. Each tank's sand holds BED_HOURS
     of what that tank's fish make when well fed (a whole night in the bowl, less in the grander, busier
     tanks, which want tending more often); when it is full its fish stop until you gather it.
     Shared moonlight: Moonpearls are made of moonlight, and the moon gives only so much. Up to MOON.full
     fish (all six of the first tanks, full) every fish has its fill; past that they share it, so that
     each fish past MOON.full adds MOON.past of an ordinary fish's pearls, and every fish makes the
     same fraction of its own (moonShare). With all three grand tanks full (170 fish) each makes about
     74%, and the aquarium about a fifth more than the best 80 fish alone; untouched, it would have made
     over 60% more and pushed the tanks' share of a keen angler's pearls from about 60-75% to 70-83%
     (a simulation of late-game keepers, best fish in the first six tanks). Adding a fish never makes
     the aquarium less: an ordinary fish still adds half of one. */
  const PEARL_K = 3.8, PEARL_EXP = 0.12;
  const MOON = { full: 80, past: 0.5 };
  const moonShare = (n = api ? api.save.net.length : 0) => (n <= MOON.full ? 1 : (MOON.full + MOON.past * (n - MOON.full)) / n);
  const baseYield = rec => PEARL_K * Math.pow(Math.max(1, rec.value || VALUE[rarityOf(rec)] || 1), PEARL_EXP) * shimmerPearls(rec.id, rec.v) * moonShare();
  const DROP = { common: 2.5, rare: 3, epic: 3.5, legendary: 4.5, extreme: 5.5 };
  const BED_HOURS = [10, 9, 7.5, 6.5, 5.5, 5, 5, 5, 5], MAX_LYING = 60;
  /* How content a fish is, as a multiplier on its pearls:
     - food: a meal keeps a tank's fish content for about fullH hours, wearing off steadily, from `fed`
       just after a meal down to `hungry`;
     - company: each friend (bond 50+) adds `friend` and each best friend (80+) `best`, up to `socialCap`;
       a mate in the same tank adds `mate`, and a fish pining for a mate in another tank loses `pine`;
     - home: its tank's decorations (js/deco.js), each piece a little less once a tank has several.
     Well-fed fish are more sociable too: friendships grow faster in a fed tank (0.6x hungry, 1.2x fed). */
  const MOOD = { hungry: 0.6, fed: 1.2, fullH: 10, friend: 0.1, best: 0.15, socialCap: 0.2, mate: 0.25, pine: 0.1, comfort: 0, ruffle: 0.08, ruffleCap: 0.16 };
  // how quickly fish warm to each other: friends within half a day of sharing a fed tank
  const BOND_PACE = 1.6;
  // how much a fish makes before it lets a pearl go: never less than one whole pearl, so no pearl is worth nothing
  const nextPearlAt = (r, lo, hi) => Math.max(1, DROP[r] * rand(lo, hi));
  const fedRecently = (t = here) => Date.now() - (S.fedAt[t] || 0) < 15 * 60e3;
  const rarityOf = rec => (SPECIES[rec.id] || {}).rarity;
  function mateRec(rec) { const m = S.mates[rec.uid]; return m === undefined ? null : fishRec(m) || null; }
  const together = rec => { const m = mateRec(rec); return !!m && tankOf(m) === tankOf(rec); };
  /* How fed a tank's fish are (1 just after a meal, 0 hungry), now or averaged over a stretch of time. */
  const FULL_MS = MOOD.fullH * HOUR;
  const satiety = (t = here, at = Date.now()) => clamp(1 - (at - (S.fedAt[t] || 0)) / FULL_MS, 0, 1);
  function satietyAvg(t, t0, t1) {
    if (t1 - t0 < 1000) return satiety(t, t1);
    const f = S.fedAt[t] || 0, a = clamp(t0 - f, 0, FULL_MS), b = clamp(t1 - f, 0, FULL_MS);
    // the area under a straight fall from 1 to 0 over FULL_MS, between a and b (and nothing after it)
    const area = (b - a) - (b * b - a * a) / (2 * FULL_MS);
    return clamp(area / (t1 - t0), 0, 1);
  }
  const sociable = sat => 0.6 + 0.6 * sat;
  /* Everyone's company, tallied once from the bonds (cached for a moment: bonds change slowly). */
  let compCache = null, compAt = 0;
  function companyAll() {
    const now = Date.now();
    if (compCache && now - compAt < 1500 && !compDirty) return compCache;
    const out = new Map();
    for (const r of api.save.net) out.set(r.uid, { friends: 0, best: 0, mate: null, w: 0, rivals: [] });
    for (const k in S.bonds) {
      const v = S.bonds[k];
      if (v < 50) continue;
      const [a, b] = k.split('-').map(Number), A = out.get(a), B = out.get(b);
      if (!A || !B || S.mates[a] === b) continue;
      const ra = fishRec(a), rb = fishRec(b);
      if (!ra || !rb || tankOf(ra) !== tankOf(rb)) continue;
      for (const X of [A, B]) { if (v >= 80) { X.best++; X.w += MOOD.best; } else { X.friends++; X.w += MOOD.friend; } }
    }
    // ruffled by a tankmate
    for (const k in S.rubs || {}) {
      if (S.rubs[k] < RUFFLED) continue;
      const [a, b] = k.split('-').map(Number), A = out.get(a), B = out.get(b);
      if (!A || !B) continue;
      const ra = fishRec(a), rb = fishRec(b);
      if (!ra || !rb || tankOf(ra) !== tankOf(rb)) continue;
      A.rivals.push(b); B.rivals.push(a);
    }
    for (const r of api.save.net) {
      const C = out.get(r.uid), m = mateRec(r);
      if (m) C.mate = tankOf(m) === tankOf(r) ? 'here' : 'away';
      C.social = 1 + Math.min(MOOD.socialCap, C.w) + (C.mate === 'here' ? MOOD.mate : 0) - (C.mate === 'away' ? MOOD.pine : 0) - Math.min(MOOD.ruffleCap, MOOD.ruffle * C.rivals.length);
    }
    compCache = out; compAt = now; compDirty = false;
    return out;
  }
  let compDirty = true;
  /* A fish's mood: what it eats, its company and its home, multiplied; sat is its tank's satiety. */
  /* Decorations please the fish of the tank they stand in (js/deco.js): their joy adds to comfort. */
  let joyCache = null;
  const decosIn = t => (S.decos || []).filter(d => d.t === t);
  function decoJoy(t) {
    if (!joyCache) {
      const ids = {};
      for (const d of S.decos || []) if (d.t >= 0) (ids[d.t] = ids[d.t] || []).push(d.id);
      joyCache = {};
      for (const k in ids) { const j = Deco.joyOf(ids[k]); joyCache[k] = j / (1 + j); }
    }
    return joyCache[t] || 0;
  }
  function moodOf(rec, sat = satiety(tankOf(rec))) {
    const C = companyAll().get(rec.uid) || { friends: 0, best: 0, mate: null, social: 1, rivals: [] };
    const food = MOOD.hungry + (MOOD.fed - MOOD.hungry) * sat, comfort = 1 + MOOD.comfort * tankOf(rec) + decoJoy(tankOf(rec));
    return { food, sat, social: C.social, comfort, friends: C.friends, best: C.best, mate: C.mate, rivals: C.rivals || [], mult: food * C.social * comfort };
  }
  const yieldOf = (rec, sat) => baseYield(rec) * moodOf(rec, sat).mult;
  const tankRate = (t = here, sat = satiety(t)) => fishIn(t).reduce((a, r) => a + yieldOf(r, sat), 0);
  // the sand holds BED_HOURS (for this tank) of what its fish make when well fed
  const bedCap = (t = here) => fishIn(t).reduce((a, r) => a + yieldOf(r, 1), 0) * (BED_HOURS[t] ?? BED_HOURS[BED_HOURS.length - 1]);
  // what lies on a tank's sand, plus what its fish have made and not yet let go
  function bedValue(t = here) {
    let v = 0;
    for (const d of sandOf(t)) v += d.v;
    for (const r of fishIn(t)) v += S.acc[r.uid] || 0;
    return v;
  }
  const bedFull = (t = here) => { const c = bedCap(t); return c > 0 && bedValue(t) >= c - 0.01; };
  // what a tank's fish have made and not yet let go is a batch worth a notification (and comes out on
  // the sand when you arrive) once it is about READY_H of what they make when well fed (see pending)
  const READY_H = 0.75, READY_MIN = 6;
  const readyAt = t => Math.max(READY_MIN, fishIn(t).reduce((a, r) => a + yieldOf(r, 1), 0) * READY_H);
  /* How a mood reads, from its multiplier. */
  const MOODS = [[1.75, 'Joyful'], [1.35, 'Happy'], [1.0, 'Content'], [0.75, 'Restless'], [0, 'Unhappy']];
  const moodName = mult => MOODS.find(([v]) => mult >= v)[1];
  const moodKey = mult => moodName(mult).toLowerCase();
  const hungry = t => fishIn(t).length > 0 && satiety(t) < 0.3;
  const foodKey = sat => sat > 0.6 ? 'full' : sat >= 0.3 ? 'peckish' : 'hungry';
  const rateWord = r => r < 10 ? r.toFixed(1).replace(/\.0$/, '') : Math.round(r).toLocaleString('en-US');
  const tipAttr = s => ` data-tip="${esc(s)}"`;
  function foodTip(sat, who = 'it') {
    const k = foodKey(sat), h = Math.round((sat - 0.3) * MOOD.fullH);
    if (k === 'hungry') return `Hungry: tap Feed to cheer ${who === 'it' ? 'it' : 'them'} up`;
    return `${k === 'full' ? 'Well fed' : 'Peckish'} · hungry ${h < 1 ? 'within the hour' : `in about ${h} ${h === 1 ? 'hour' : 'hours'}`}`;
  }
  /* Little pictures for how a fish is doing: a face for its mood, a bowl (or a knife and fork) for its
     food, two fish for its friends, a heart for its mate and a row of pearls for how much it makes. */
  const INK = '#22303a';
  const FACE_FEATURES = {
    joyful: `<path d="M7.1 10.9q1.7-2.5 3.4 0M13.5 10.9q1.7-2.5 3.4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M6.9 13.3q5.1 1 10.2 0q-.9 5.6-5.1 5.6t-5.1-5.6z" fill="${INK}"/><path d="M9.5 17.3q2.5-1.6 5 0q-.9 1.5-2.5 1.5t-2.5-1.5z" fill="#ff8597"/>
      <path d="M20.4 .9q.4 2.1 2.4 2.5q-2 .4-2.4 2.5q-.4-2.1-2.4-2.5q2-.4 2.4-2.5z" fill="#fff6cf"/>`,
    happy: `<circle cx="8.7" cy="10.3" r="1.35" fill="${INK}"/><circle cx="15.3" cy="10.3" r="1.35" fill="${INK}"/>
      <path d="M7.5 13.7q4.5 4.9 9 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
    content: `<circle cx="8.7" cy="10.7" r="1.25" fill="${INK}"/><circle cx="15.3" cy="10.7" r="1.25" fill="${INK}"/>
      <path d="M9.2 14.7q2.8 1.9 5.6 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,
    restless: `<path d="M6.8 8.7l3.3-1.2M17.2 8.7l-3.3-1.2" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="8.7" cy="11.2" r="1.25" fill="${INK}"/><circle cx="15.3" cy="11.2" r="1.25" fill="${INK}"/>
      <path d="M7.8 15.8q1.4-1.4 2.8 0t2.8 0t2.8 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    unhappy: `<path d="M6.5 7.7l3.9 1.8M17.5 7.7l-3.9 1.8" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="8.8" cy="11.6" r="1.25" fill="${INK}"/><circle cx="15.2" cy="11.6" r="1.25" fill="${INK}"/>
      <path d="M8.1 17.3q3.9-3.7 7.8 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
  };
  const CHEEKS = '<circle cx="5.3" cy="12.3" r="1.35" fill="#ff8a8a" opacity=".5"/><circle cx="18.7" cy="12.3" r="1.35" fill="#ff8a8a" opacity=".5"/>';
  const faceSVG = mood => `<svg class="ico face" data-mood="${mood}" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12.4" r="9.6" class="face-base"/>
      <path d="M2.6 13.6a9.6 9.6 0 0 0 18.8 0a9.6 7.4 0 0 1-18.8 0z" fill="#000" opacity=".13"/>
      <ellipse cx="8.6" cy="7.4" rx="3.7" ry="2" transform="rotate(-28 8.6 7.4)" fill="#fff" opacity=".38"/>
      ${mood === 'joyful' || mood === 'happy' ? CHEEKS : ''}${FACE_FEATURES[mood]}</svg>`;
  const BOWL = `<path d="M2.8 11h18.4q-.2 7.8-9.2 8.6q-9-.8-9.2-8.6z" fill="#d6e6ef"/>
      <path d="M3.5 14.2q8.5 1.7 17 0" fill="none" stroke="#6ea7c7" stroke-width="1.4"/>
      <path d="M4.6 16.4q7.4 2.6 14.8 0q-2.2 2.9-7.4 3.2q-5.2-.3-7.4-3.2z" fill="#000" opacity=".12"/>
      <path d="M2.8 11h18.4" stroke="#f6fbff" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="8.6" y="19.1" width="6.8" height="1.9" rx=".95" fill="#a9c2d2"/>`;
  const FOOD = {
    full: `<svg class="ico food" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.6 11.2q.9-6.1 7.4-6.5q6.5.4 7.4 6.5z" fill="#f3a65c"/>
      <path d="M7 8.9l1.9-.9.5 1.5zM11.2 6.6l1.8.3-.8 1.4zM14.4 9.1l1.9-.2-.6 1.6zM9.6 10.2l1.4-.9.7 1.3z" fill="#ff6f6f"/>
      <path d="M12.6 9.6l1.6-.6.3 1.5zM8.8 6.9l1.5.1-.6 1.2zM15.6 7.1l1.2.8-1.3.7z" fill="#ffd35c"/>
      <path d="M6 10.4l1.3-.3.1 1z M16.9 10.2l1.2.4-1 .7z" fill="#7fd38c"/>
      ${BOWL}
      <path d="M20.6 1.4q.4 1.9 2.2 2.3q-1.8.4-2.2 2.3q-.4-1.9-2.2-2.3q1.8-.4 2.2-2.3z" fill="#fff6cf"/></svg>`,
    peckish: `<svg class="ico food" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 11.2q6-4.6 12 0z" fill="#f3a65c"/><path d="M9.6 9.9l1.5-.6.4 1.2zM13.4 9.6l1.4.2-.7 1.1z" fill="#ff6f6f"/><path d="M11.8 9.2l1.2.3-.9.8z" fill="#ffd35c"/>
      ${BOWL}</svg>`,
    hungry: `<svg class="ico food hungry" viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="#ffb46e" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5.6 3v5.1a2.4 2.4 0 0 0 4.8 0V3M8 3v18"/><path d="M16.8 21V3c2.5 1.5 3.3 5.2 2.6 9.7h-2.6"/></g></svg>`,
  };
  const FRIENDS_SVG = `<svg class="ico friends" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.2 15.6l-3.5-3.3.1 6.6z" fill="#56ad9c"/><path d="M3.6 15.6q4.7-6.2 9.8-.4q-5.1 5.8-9.8.4z" fill="#7fd1c1"/>
      <path d="M6.6 12.9q1.5-2.2 3.6-1.3" fill="none" stroke="#56ad9c" stroke-width="1.1" stroke-linecap="round"/>
      <circle cx="10.7" cy="14.6" r="1" fill="${INK}"/>
      <path d="M19.8 8.6l3.5-3.3-.1 6.6z" fill="#e6a35c"/><path d="M20.4 8.6q-4.7-6.2-9.8-.4q5.1 5.8 9.8.4z" fill="#ffc98a"/>
      <path d="M17.4 5.9q-1.5-2.2-3.6-1.3" fill="none" stroke="#e6a35c" stroke-width="1.1" stroke-linecap="round"/>
      <circle cx="13.3" cy="7.6" r="1" fill="${INK}"/></svg>`;
  // a little grey cloud with a scribble in it: a fish ruffled by a tankmate
  const RUFFLE_SVG = `<svg class="ico ruffle" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.4 18.6h11.2a4 4 0 0 0 .7-7.94A5.6 5.6 0 0 0 7.5 9.2a4.7 4.7 0 0 0-1.1 9.4z" fill="#c2c8e2"/>
      <path d="M6.4 18.6h11.2a4 4 0 0 0 3.2-1.6q-7.5 1.4-17.6-.6a4.7 4.7 0 0 0 3.2 2.2z" fill="#000" opacity=".12"/>
      <ellipse cx="10.4" cy="10.3" rx="2.2" ry="1.1" transform="rotate(-20 10.4 10.3)" fill="#fff" opacity=".5"/>
      <path d="M8.3 14.6l2.3-2 2 2.3 2.6-2.5" fill="none" stroke="#39436a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const HEART_PATH = 'M12 20.4C6 16.2 3 12.9 3 9.4 3 6.8 5 5 7.4 5c1.9 0 3.5 1 4.6 2.7C13.1 6 14.7 5 16.6 5 19 5 21 6.8 21 9.4c0 3.5-3 6.8-9 11z';
  const heartSVG = away => `<svg class="ico heart${away ? ' away' : ''}" viewBox="0 0 24 24" aria-hidden="true">
      <path d="${HEART_PATH}" fill="${away ? '#a3788c' : '#ff7fb0'}"/>
      <ellipse cx="7.7" cy="8.6" rx="1.9" ry="1.2" transform="rotate(-30 7.7 8.6)" fill="#fff" opacity="${away ? '.25' : '.55'}"/>
      ${away ? '<path d="M12 7.6l-1.6 3.1 2.7 2.1-1.9 3.9" fill="none" stroke="#14212b" stroke-width="1.5" stroke-linejoin="round"/>' : ''}</svg>`;
  /* Pearls an hour as a row of five pearls, on a scale that runs from a hungry, lonely Common (half a
     pearl) to a joyful Extreme (all five), so a fish's row says at a glance how much it adds. */
  const GAUGE_LO = 2.5, GAUGE_HI = 30;
  const gaugeOf = rate => Math.max(1, Math.min(10, Math.round(10 * Math.log(Math.max(rate, GAUGE_LO) / GAUGE_LO) / Math.log(GAUGE_HI / GAUGE_LO))));
  const gaugeHTML = rate => {
    const h = gaugeOf(rate);
    let s = '';
    for (let i = 0; i < 5; i++) s += `<i class="pg${h >= 2 * i + 2 ? ' f' : h === 2 * i + 1 ? ' h' : ''}"></i>`;
    return s;
  };
  /* Every tank's fish make pearls for the `hours` up to `end`, up to what that tank's sand can hold, as
     fed as they were over that time (a meal wears off as the hours pass). */
  function accrue(hours, live = false, end = Date.now()) {
    // (a friend's aquarium, visited, makes no pearls: they are its owner's)
    if (hours <= 0 || GV) return;
    for (const t of tanks()) {
      const sat = live ? satiety(t, end) : satietyAvg(t, end - hours * HOUR, end), rate = tankRate(t, sat);
      if (rate <= 0) continue;
      const room = bedCap(t) - bedValue(t);
      if (room <= 0) continue;
      const k = Math.min(1, room / (rate * hours));
      for (const rec of fishIn(t)) {
        const y = yieldOf(rec, sat);
        if (y > 0) S.acc[rec.uid] = (S.acc[rec.uid] || 0) + y * hours * k;
      }
    }
  }
  /* What a tank's fish made while you were away appears on its sand: one pearl from each fish, or two
     when it made a lot, merged further if the sand gets crowded. That is when it is a good batch, the
     one a notification promised (see pending), or the sand is full; then on arriving (fresh) a pearl
     or two of it is kept back for the happiest fish to lay while you watch (layQueue: each fish's turn,
     a few seconds apart). Less than a batch stays with the fish, and each that has a pearl ready lays it
     in turn as you watch, so every pearl you find in a tank you have just looked over arrives in front
     of you, and visiting tanks over and over never scatters stray pearls about them. Nothing is lost if
     you leave first: it simply waits in what the fish has made. */
  function madeIn(t) { let v = 0; for (const r of fishIn(t)) { const a = Math.floor(S.acc[r.uid] || 0); if (a >= 1) v += a; } return v; }
  function materialize(t = here, fresh = false) {
    let made = 0;
    if (GV) return 0;
    const keep = new Map(), batch = madeIn(t) >= readyAt(t) || bedFull(t);
    if (fresh) {
      layQueue.clear();
      const recs = fishIn(t), ready = recs.filter(r => (S.acc[r.uid] || 0) >= 1 && DROP[rarityOf(r)]);
      let n = batch ? Math.min(ready.length, 1 + (recs.length >= 5 ? 1 : 0) + (recs.length >= 9 ? 1 : 0)) : ready.length, at = rand(2.5, 4.5);
      while (n-- > 0) {
        // the happier, the likelier to be the one
        let sum = 0; for (const r of ready) sum += moodOf(r).mult;
        let q = Math.random() * sum, i = 0;
        for (; i < ready.length - 1; i++) { q -= moodOf(ready[i]).mult; if (q <= 0) break; }
        const r = ready.splice(i, 1)[0];
        keep.set(r.uid, Math.max(1, Math.round(DROP[rarityOf(r)] * rand(0.5, 0.9))));
        layQueue.set(r.uid, { t: at });
        at += batch ? rand(7, 14) : rand(4.5, 8);
      }
    }
    if (!batch) return 0;
    for (const rec of fishIn(t)) {
      const a = S.acc[rec.uid] || 0, r = rarityOf(rec), v = Math.floor(a) - Math.min(Math.floor(a), keep.get(rec.uid) || 0);
      if (v < 1 || !r) continue;
      S.acc[rec.uid] = a - v;
      const parts2 = v >= DROP[r] * 3 ? [Math.round(v * 0.55), v - Math.round(v * 0.55)] : [v];
      for (const pv of parts2) { if (addDrop(rand(0.06, 0.94), pv, r, rec.uid, true, t)) made++; }
    }
    const sand = sandOf(t);
    while (sand.length > MAX_LYING) {
      // fold the smallest pearl into its nearest neighbour
      let i = 0;
      sand.forEach((d, j) => { if (d.v < sand[i].v) i = j; });
      const d = sand.splice(i, 1)[0];
      let n = 0, nd = Infinity;
      sand.forEach((q, j) => { const dd = Math.abs(q.x - d.x) + (q.row !== d.row ? 0.05 : 0); if (dd < nd) { nd = dd; n = j; } });
      sand[n].v += d.v;
      if (RARITIES[d.r] && RARITIES[sand[n].r] && RARITIES[d.r].tier > RARITIES[sand[n].r].tier) sand[n].r = d.r;
    }
    if (made) dirty = true;
    return made;
  }
  let dropKey = 1;
  function addDrop(x, v, r, from, born, t = here) {
    v = Math.floor(v);
    if (!(v >= 1)) return null;
    const d = { x: Math.round(x * 1000) / 1000, v, r, k: Date.now() % 1e7 + dropKey++ };
    if (t === here && sc && isOpen) place(d, drops);
    if (born) d.born = 1;
    sandOf(t).push(d);
    if (from) { const rec = fishRec(from); if (rec) rec.pearls = (rec.pearls || 0) + v; }
    dirty = true;
    return d;
  }

  /* ================= Time away =================
     While the tanks are closed their fish keep living: they make pearls (up to what each tank's sand will
     hold), and fish that get on spend the hours together, each with the few it likes best in its own
     tank. Friends in different tanks keep their bond, but it only grows while they share a tank. What a
     tank's fish made shows on its sand when you look at it. */
  function settle(now = Date.now(), show = false) {
    const s = api.save;
    S = s.tank;
    S.acc = S.acc || {}; S.sands = S.sands || {}; S.fedAt = S.fedAt || {};
    // pearls worth nothing (left by an older version) are swept away
    for (const t of Object.keys(S.sands)) if (S.sands[t].some(d => !(d.v >= 1))) { S.sands[t] = S.sands[t].filter(d => d.v >= 1); dirty = true; }
    drops = sandOf(here);
    const secs = S.last ? (now - S.last) / 1000 : 0;
    if (!S.last) S.last = now;
    if (secs >= 5) {
      S.last = now;
      accrue(secs / 3600);
      // bonds: each fish spends its time with the few in its tank it gets on with best
      const h = Math.min(secs / 3600, 24);
      if (h > 0.002) for (const t of tanks()) {
        const fish = fishIn(t);
        if (fish.length < 2) continue;
        const done = new Set(), soc = sociable(satietyAvg(t, now - secs * 1000, now));
        for (const a of fish) {
          const best = fish.filter(b => b !== a).map(b => ({ b, k: affinity(a, b) })).sort((x, y) => y.k - x.k).slice(0, 3);
          for (const { b, k } of best) {
            const key = bkey(a.uid, b.uid);
            if (done.has(key)) continue;
            done.add(key);
            addBond(a, b, h * 2.2 * k * soc * BOND_PACE * rand(0.6, 1.2), false);
          }
        }
      }
    }
    prune();
    overfull();
    // (an older version kept a lily's sprouting time in the save, which hid it after a reload)
    for (const L of lilies()) if ('sprout' in L) { delete L.sprout; dirty = true; }
    tickRubs(now);
    tickLilies(now);
    if (show) materialize(here);
  }
  /* Ruffles grow between prone pairs sharing a tank and smooth over for everyone else, by the clock,
     whether the aquarium is open or not (settle, and every little while). */
  function tickRubs(now = Date.now()) {
    if (!S || !api) return;
    S.rubs = S.rubs || {};
    const h = S.rubAt ? Math.min(48, (now - S.rubAt) / 3600e3) : 0;
    S.rubAt = now;
    if (h <= 0) return;
    const growing = new Set();
    for (const t of tanks()) {
      const fs = fishIn(t);
      if (fs.length < 2) continue;
      // hungry fish are grumpier; decorations give them places to keep apart
      const grump = 1.5 - 0.5 * satietyAvg(t, now - h * 3600e3, now), calm = 1 - 0.6 * decoJoy(t);
      for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
        const a = fs[i], b = fs[j], tp = tempOf(a, b);
        if (tp < PRONE || S.mates[a.uid] === b.uid || bond(a.uid, b.uid) >= 50) continue;
        const k = bkey(a.uid, b.uid), cur = S.rubs[k] || 0, nv = clamp(cur + h * RUB.grow * (tp - PRONE + 0.12) * grump * calm, 0, 100);
        growing.add(k);
        S.rubs[k] = Math.round(nv * 10) / 10;
        if (cur < RUFFLED && nv >= RUFFLED) { compDirty = true; ruffNew = true; }
      }
    }
    for (const k of Object.keys(S.rubs)) {
      if (growing.has(k)) continue;
      const cur = S.rubs[k], nv = cur - h * RUB.ease;
      // a squabble settled by giving them their own space (or by their making friends after all)
      if (cur >= RUFFLED && nv < RUFFLED) { compDirty = true; badge('peace'); }
      if (nv <= 0) delete S.rubs[k]; else S.rubs[k] = Math.round(nv * 10) / 10;
    }
    dirty = true;
  }
  let ruffNew = false;
  function prune() {
    const s = api.save, live = new Set(s.net.map(f => f.uid));
    for (const k of Object.keys(S.bonds)) { const [a, b] = k.split('-').map(Number); if (!live.has(a) || !live.has(b) || S.bonds[k] < 0.5) delete S.bonds[k]; }
    for (const k of Object.keys(S.mates)) if (!live.has(+k) || !live.has(S.mates[k])) delete S.mates[k];
    for (const k of Object.keys(S.rubs || {})) { const [a, b] = k.split('-').map(Number); if (!live.has(a) || !live.has(b)) delete S.rubs[k]; }
    // a fish that leaves takes its unfinished pearl with it
    for (const k of Object.keys(S.acc || {})) if (!live.has(+k)) delete S.acc[k];
    if (S.news) S.news = S.news.filter(([a, b]) => live.has(a) && live.has(b));
    if (S.meet) S.meet = S.meet.filter(([a, b]) => live.has(a) && live.has(b));
  }

  /* ================= Sprites =================
     Each species is painted and lit once per size, in eight frames through a swimming stroke: its fins
     swing from their roots and its tail flicks (FishArt's swim pose). As a fish swims, the frame that
     matches the moment of its stroke is drawn, bent along its body (drawFish). */
  const NF = 8;
  const poseAt = i => Math.sin(2.4 * (-0.65 + 1.3 * i / (NF - 1)));
  const SPR = new Map();
  const queue = [];
  // (each shimmer form of a kind is baked on its own)
  function sprite(id, px, v = 0) {
    const q = clamp(Math.round(px / 12) * 12, 24, 360), key = id + '|' + v + '|' + q;
    let s = SPR.get(key);
    if (!s) {
      const box = FishArt.BOX[id], bw = box[1] - box[0], bh = box[3] - box[2];
      s = { id, v, w: q, h: Math.max(8, Math.round(q * bh / bw)), frames: new Array(NF), n: 0 };
      SPR.set(key, s); queue.push(s);
    }
    return s;
  }
  function bake(budget) {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < budget) {
      const s = queue.find(q => q.n === 0) || queue[0];
      const i = s.n, t = -0.65 + 1.3 * i / (NF - 1);
      let img;
      FishArt.pose = poseAt(i);
      try { img = FishGL.render(s.id, t, s.w, s.h, { still: true, fit: 1, fill: 0.92, v: s.v }); } finally { FishArt.pose = null; }
      const c = document.createElement('canvas');
      c.width = s.w; c.height = s.h;
      c.getContext('2d').drawImage(img, 0, 0);
      s.frames[i] = c; s.n += 1;
      if (s.n >= NF) queue.splice(queue.indexOf(s), 1);
    }
  }
  /* The baked frame nearest a point in the stroke (pose -1..1). */
  function frameOf(s, pose) {
    const i = clamp(Math.round((Math.asin(clamp(pose, -0.999, 0.999)) / 2.4 + 0.65) / 1.3 * (NF - 1)), 0, NF - 1);
    if (s.frames[i]) return s.frames[i];
    for (let d = 1; d < NF; d++) { if (s.frames[i - d]) return s.frames[i - d]; if (s.frames[i + d]) return s.frames[i + d]; }
    return null;
  }

  /* ================= Moonlilies and breeding =================
     A mated pair sharing a tank can be given a Moonlily (see LILY in js/data.js): planted on the sand
     beside them, it opens over LILY.hours, the pair keep close to it, and when it closes it gives up a
     seed-pearl of new life (once in a while, two) or simply fades. Whether it does rests on how happy the
     pair were when it was planted and while it bloomed: every little while (and at every meal, and on
     coming back after time away) the pair's happiness over the time since is added in, exactly from
     their tank's meals, so a pair fed and among friends through the night does far better than one left
     hungry. A young one's genes come from its parents (breedGenes): its size near theirs, and its shimmer
     alleles one from each, so two carriers may raise a shimmering young.
     The young wait in the nursery (S.nursery) until you choose: keep, sell or release; its card is the
     catch card's, opened by game.js (api.birth). */
  const lilies = () => (S.lilies || (S.lilies = []));
  const nursery = () => (S.nursery || (S.nursery = []));
  const lilyOf = uid => lilies().find(L => L.a === uid || L.b === uid) || null;
  const lilyCount = () => api.save.moonlilies || 0;
  const roomLeft = () => api.cap() - api.save.net.length - nursery().length - held();
  // tank places kept for fish in your Marketplace offers (js/trade.js)
  const held = () => (api && api.held ? api.held() | 0 : 0);
  // how happy a pair are, 0..1, over a stretch of time (or now)
  function pairH(a, b, t0, t1) {
    let h = 0;
    for (const r of [a, b]) h += happyOf(moodOf(r, t0 != null && t1 - t0 > 1000 ? satietyAvg(tankOf(r), t0, t1) : satiety(tankOf(r))).mult);
    return h / 2;
  }
  function lilyTick(L, now = Date.now()) {
    if (L.res) return;
    const end = Math.min(now, L.end);
    if (end > L.last) {
      const a = fishRec(L.a), b = fishRec(L.b);
      if (a && b) { const h = pairH(a, b, L.last, end); L.hs += h * (end - L.last); L.ht += end - L.last; }
      L.last = end;
      dirty = true;
    }
    if (now >= L.end) resolveLily(L);
  }
  const tickLilies = (now = Date.now(), t) => { if (GV) return; for (const L of lilies()) if (t === undefined || L.t === t) lilyTick(L, now); };
  // the chance, from what is known so far (planting and the bloom so far)
  function lilyOdds(L) {
    const during = L.ht > 0 ? L.hs / L.ht : L.lead, h = LILY.lead * L.lead + (1 - LILY.lead) * during;
    // (planted during a week that favours new life, it keeps that week's blessing: js/events.js)
    return { h, p: Math.min(0.98, LILY.base + LILY.span * h + (L.bb || 0)) };
  }
  let forceRes = null; // (for tests and the console: 'ok', 'fail', 'twins' or 'shiny')
  function resolveLily(L) {
    const a = fishRec(L.a), b = fishRec(L.b), { h, p } = lilyOdds(L), F = forceRes;
    forceRes = null;
    L.res = { ok: false, n: 0, p, h, shown: false };
    dirty = true;
    if (!a || !b) { L.res.why = 'parted'; return; }
    if (F ? F !== 'fail' : (Number.isFinite(L.roll) ? L.roll : Math.random()) < p) {
      L.res.ok = true;
      const twins = F === 'twins' || (!F && h >= LILY.twinsFrom && (Number.isFinite(L.roll2) ? L.roll2 : Math.random()) < LILY.twins * (L.tw || 1));
      if (F === 'shiny') { const k = 1 + Math.floor(Math.random() * formsOf(a.id)); L.forceV = k; }
      nursery().push(makeKid(a, b, L, twins));
      if (twins) nursery().push(makeKid(a, b, L, true));
      L.res.n = twins ? 2 : 1;
    }
    badge('bloom', { ok: L.res.ok, ids: [a, b].filter(Boolean).map(r => r.id) });
  }
  function makeKid(a, b, L, twins) {
    const g = breedGenes(a, b);
    if (L.forceV) g.a = [L.forceV, L.forceV];
    const v = shimmerOf(g.a), { kg, cm } = sizeFromGene(a.id, g.s, Math.random, 0.1);
    const kid = { k: `${L.id}-${nursery().length}-${Math.random().toString(36).slice(2, 6)}`, id: a.id, kg, cm, g, v, value: fishValue(a.id, kg, cm, v), gen: Math.max(a.gen || 0, b.gen || 0) + 1, par: [a.uid, b.uid], born: L.end, t: L.t, lily: L.id };
    if (twins) kid.twins = 1;
    // a carrier: known for certain if a parent shimmers, else now and then a faint shimmer gives it away
    if (!v && carries(g.a)) { if ((a.v || 0) > 0 || (b.v || 0) > 0) kid.known = 1; else if (Math.random() < SHIMMER.tell) kid.tell = 1; }
    // how it compares with its parents, for its card
    const big = Math.max(a.g ? a.g.s : 0.5, b.g ? b.g.s : 0.5), small = Math.min(a.g ? a.g.s : 0.5, b.g ? b.g.s : 0.5);
    kid.size = g.s > big + 0.04 ? 'bigger' : g.s < small - 0.04 ? 'smaller' : 'between';
    return kid;
  }
  /* Whether a fish's pair can be given a Moonlily now, and if not, why. */
  function canPlant(rec) {
    const m = mateRec(rec);
    if (!m) return { ok: false, why: 'mate' };
    if (tankOf(m) !== tankOf(rec)) return { ok: false, why: 'apart', m };
    if (lilyOf(rec.uid) || lilyOf(m.uid)) return { ok: false, why: 'busy', m };
    if (roomLeft() < 1) return { ok: false, why: 'room', m };
    if (lilyCount() < 1) return { ok: false, why: 'none', m };
    return { ok: true, m };
  }
  function plant(rec) {
    const c = canPlant(rec);
    if (!c.ok) { play('deny'); return false; }
    const now = Date.now(), m = c.m, t = tankOf(rec), fa = byUid(rec.uid), fb = byUid(m.uid);
    // on the sand just beneath the pair
    const x = sc && here === t && fa && fb ? clamp(((fa.x + fb.x) / 2 - sc.ix0) / sc.iw, 0.14, 0.86) : rand(0.25, 0.75);
    // (the luck of the night is drawn now, the odds it is weighed against only as the night goes:
    // the same chances as drawing it at the end, and the game can tell, ahead, how it will end)
    const L = { id: (S.lilyN = (S.lilyN || 0) + 1), a: rec.uid, b: m.uid, t, x, at: now, end: now + LILY.hours * HOUR, last: now, hs: 0, ht: 0, lead: pairH(rec, m), res: null, roll: Math.random(), roll2: Math.random() };
    // a week that favours new life: a better chance, and twins likelier (kept with the lily)
    const B = Events.bloom();
    if (B.add) L.bb = B.add;
    if (B.twins > 1) L.tw = B.twins;
    lilies().push(L);
    api.save.moonlilies = lilyCount() - 1;
    dirty = true; api.persist();
    badge('plant', { id: rec.id });
    play('lilyPlant');
    if (isOpen && here === t) { sprouts.set(L.id, T); for (let i = 0; i < 10; i++) sparkle(lilyBase(L).x + rand(-1, 1) * U * 3, lilyBase(L).y - U * rand(0, 5), '#ffe6f6', 1, 0.8); puffSand(lilyBase(L).x, lilyBase(L).y, 1); }
    for (const f of [fa, fb]) if (f && isFree(f)) visitLily(f, L);
    cardSig = ''; renderCard(true); renderHead(); api.refresh();
    return true;
  }
  // where a lily stands in the tank on screen
  const lilyBase = L => { const x = lilyX(L); return { x, y: floorAt(x) + U * 0.4 }; };
  /* A lily stands where it was planted, unless a decoration now stands on that sand (one placed since,
     or the same tanks laid out afresh on a friend's screen): then on the nearest clear sand beside it,
     clear of other lilies too, so it is never painted over a decoration nor lost behind one. Worked out
     again whenever the tank's decorations, size or lilies change. */
  let spotFor = null, spots = new Map();
  function lilyX(L) {
    const mine = lilies().filter(q => q.t === here).sort((a, b) => a.id - b.id);
    const key = `${here}|${sc.W}|${sc.H}|${mine.map(q => `${q.id}:${q.x}`).join(',')}`;
    if (!spotFor || spotFor.sc !== sc || spotFor.decos !== sc.decos || spotFor.key !== key) {
      spotFor = { sc, decos: sc.decos, key };
      spots = new Map();
      const s = lilySize(), lo = sc.ix0 + sc.iw * 0.08, hi = sc.ix1 - sc.iw * 0.08, step = sc.iw * 0.01, taken = [];
      // how far a lily standing at x would reach into a decoration's sand, or another lily's
      const clash = x => {
        let o = 0;
        for (const d of sc.decos || []) o += Math.max(0, d.D.w * d.k * 0.5 + s * 3 - Math.abs(x - d.x)) * 2;
        for (const t of taken) o += Math.max(0, s * 5 - Math.abs(x - t));
        return o;
      };
      for (const q of mine) {
        const x0 = clamp(sc.ix0 + sc.iw * q.x, lo, hi);
        let best = null;
        for (let n = 0; n <= 200; n++) {
          const x = x0 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * step;
          if (x < lo || x > hi) continue;
          const c = clash(x), score = c + Math.abs(x - x0) * 0.02;
          if (!best || score < best.score) best = { x, score };
          if (c === 0) break;
        }
        spots.set(q.id, best ? best.x : x0);
        taken.push(best ? best.x : x0);
      }
    }
    return spots.has(L.id) ? spots.get(L.id) : sc.ix0 + sc.iw * L.x;
  }
  const lilySize = () => U * (TSCALE[sc.id] || 1) * 0.95;
  const lilyTop = L => { const b = lilyBase(L), s = lilySize(); return { x: b.x + Math.sin(T * 0.9 + L.id) * s * 0.25, y: b.y - s * 7.5 }; };
  const lilyHere = uid => { const L = lilyOf(uid); return L && !L.res && L.t === here && sc ? L : null; };
  function visitLily(f, L) {
    const p = lilyTop(L);
    f.poi = { kind: 'lily', L };
    go(f, 'poi', rand(7, 13), p.x + rand(-1, 1) * U * 4, p.y - U * rand(1, 4), 1.1);
  }
  /* Tapping a Moonlily shows whose it is: a thread of pollen-light drifts from the lily to each of its
     pair, a soft lilac glow rings them, they come over to it, and a word above the lily names them with
     how its night is going. Choosing one of the pair shows the same thread, more quietly. Tapping the
     lily again while the thread shows opens the pair's card. */
  let lilyLink = null;
  const LINK_S = 4.2;
  function lilyAt(x, y) {
    if (!sc) return null;
    const s = lilySize();
    for (const L of lilies()) {
      if (L.t !== here || (hatch && hatch.L === L)) continue;
      const b = lilyBase(L), top = lilyTop(L);
      if (Math.abs(x - (b.x + top.x) / 2) < Math.max(s * 3.2, 22) && y > top.y - s * 4.5 && y < b.y + Math.max(s * 1.5, 10)) return L;
    }
    return null;
  }
  function lilyWords(L) {
    const a = fishRec(L.a), b = fishRec(L.b), nm = r => (r ? SPECIES[r.id].name : 'one now gone');
    const who = a && b && a.id === b.id ? `the ${SPECIES[a.id].name} pair` : `the ${nm(a)} and ${nm(b)}`;
    if (L.res) return `${who[0].toUpperCase()}${who.slice(1)}'s Moonlily has closed`;
    const away = [a, b].filter(r => r && tankOf(r) !== L.t).length;
    return `Blooming for ${who} · ${hoursText(L.end - Date.now())} to go · ${hopeWord(lilyOdds(L).p)}${away ? ' · one of them is in another tank' : ''}`;
  }
  function tapLily(L) {
    if (lilyLink && lilyLink.L === L && !lilyLink.quiet && lilyLink.t > 0.4) {
      const f = byUid(L.a) || byUid(L.b);
      if (f) { select(f, f.x, f.y); return; }
    }
    lilyLink = { L, t: 0 };
    play('select');
    const top = lilyTop(L), s = lilySize();
    sparkle(top.x, top.y - s * 2, '#f6e2ff', 6, 0.9);
    for (const uid of [L.a, L.b]) {
      const f = byUid(uid);
      if (!f) continue;
      if (isFree(f) && !L.res) visitLily(f, L);
      heart(f.x, f.y - Math.max(f.dh * 0.6, U * 3), 0.7);
    }
    tipText(lilyWords(L), toClient(top.x, top.y - s * 3.5), 3600);
  }
  function stepLilyLink(dt) {
    const K = lilyLink;
    if (!K) return;
    K.t += dt;
    if (K.t > LINK_S || K.L.t !== here || !lilies().includes(K.L) || (hatch && hatch.L === K.L)) lilyLink = null;
  }
  function drawLilyLink() {
    const K = lilyLink;
    if (!K || !sc) return;
    const L = K.L, a = clamp(K.t / 0.35, 0, 1) * clamp((LINK_S - K.t) / 0.9, 0, 1) * (K.quiet ? 0.6 : 1);
    if (a <= 0) return;
    const s = lilySize(), top = lilyTop(L), o = { x: top.x, y: top.y - s * 2.2 };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, s * 7);
    g.addColorStop(0, `rgba(236,200,255,${0.32 * a})`); g.addColorStop(1, 'rgba(236,200,255,0)');
    ctx.fillStyle = g; ctx.fillRect(o.x - s * 7, o.y - s * 7, s * 14, s * 14);
    for (const [j, uid] of [L.a, L.b].entries()) {
      const f = byUid(uid);
      if (!f || f.leaving || f.alpha < 0.3) continue;
      // the thread: a gentle arc from the lily to the fish, pollen motes drifting along it
      const cx = (o.x + f.x) / 2, cy = Math.min(o.y, f.y) - Math.max(U * 5, Math.abs(f.x - o.x) * 0.25);
      const at = q => ({ x: (1 - q) * (1 - q) * o.x + 2 * (1 - q) * q * cx + q * q * f.x, y: (1 - q) * (1 - q) * o.y + 2 * (1 - q) * q * cy + q * q * f.y });
      ctx.strokeStyle = `rgba(240,214,255,${0.16 * a})`; ctx.lineWidth = Math.max(1, U * 0.35);
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.quadraticCurveTo(cx, cy, f.x, f.y); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const q = (i / 12 + K.t * 0.3 + j * 0.04) % 1, p = at(q), tw = 0.6 + 0.4 * Math.sin(T * 6 + i * 1.7 + j);
        ctx.fillStyle = `rgba(250,232,255,${0.85 * a * Math.sin(q * Math.PI) * tw})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, U * 0.28 * tw), 0, TAU); ctx.fill();
      }
      // a soft ring round the fish
      const zs = 1 - f.z * 0.2, rx = Math.max(f.dw * 0.55 * zs, U * 3.4), ry = Math.max(f.dh * 0.62 * zs, U * 2.8), pulse = 0.8 + 0.2 * Math.sin(T * 4 + j * 2);
      const rg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rx * 1.2);
      rg.addColorStop(0, `rgba(226,190,255,${0.2 * a})`); rg.addColorStop(0.7, `rgba(226,190,255,${0.12 * a})`); rg.addColorStop(1, 'rgba(226,190,255,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(f.x, f.y, rx * 1.2, ry * 1.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(244,222,255,${0.55 * a * pulse})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, rx * pulse, ry * pulse, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  /* How a bloom is going, in words, from its odds so far. */
  const hopeWord = p => (p >= 0.8 ? 'Looking very promising' : p >= 0.62 ? 'Looking promising' : p >= 0.45 ? 'Hopeful' : 'Uncertain');
  const hoursText = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

  /* ---------- the lily in the tank ----------
     A pale Moonlily on a slender stem with two leaves on the sand: a closed bud that opens petal by petal
     over its night, glowing softly, its gold heart dusting the water with pollen. When it closes it glows
     brighter, a seed-pearl of light rises out of it, trembles and cracks open (then the young one's card),
     and the lily lets its petals go; or, if nothing came of it, it droops and its petals drift down. */
  function lilyArt(c, x, y, s, k, t, o = {}) {
    const sway = Math.sin(t * 0.9 + o.ph) * s * 0.25, H = s * 7.5 * (o.grow ?? 1), fx = x + sway, fy = y - H, droop = o.droop || 0, a = o.alpha ?? 1;
    c.save(); c.globalAlpha = a;
    // leaves, stem
    c.fillStyle = '#2f7a60';
    for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * s * 1.5, y - s * 0.2, s * 1.8 * (o.grow ?? 1), s * 0.5, d * 0.12, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(160,230,190,0.5)'; c.lineWidth = Math.max(0.6, s * 0.12);
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * s * 0.2, y - s * 0.2); c.lineTo(x + d * s * 2.8, y - s * 0.35); c.stroke(); }
    c.strokeStyle = '#3f8f6a'; c.lineWidth = Math.max(1, s * 0.42); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.8 + droop * s * 2, y - H * 0.55, fx + droop * s * 2.5, fy + s * 0.7 + droop * s * 2.5); c.stroke();
    if ((o.grow ?? 1) < 0.35) { c.restore(); return; }
    const cx = fx + droop * s * 2.5, cy = fy + droop * s * 2.5;
    // its glow
    const glow = (o.glow ?? 1) * (0.35 + 0.65 * Math.max(k, o.bright || 0));
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, s * (4 + 5 * k + 4 * (o.bright || 0)));
    g.addColorStop(0, `rgba(255,232,250,${0.42 * glow})`); g.addColorStop(0.5, `rgba(230,200,255,${0.16 * glow})`); g.addColorStop(1, 'rgba(230,200,255,0)');
    c.fillStyle = g; c.fillRect(cx - s * 14, cy - s * 14, s * 28, s * 28);
    c.restore();
    // petals: a back row and a front row, from a closed bud to a full bloom
    const N = 7, grey = o.grey || 0;
    for (const row of [0, 1]) for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1, spread = (0.1 + 1.2 * k) * u * (row ? 0.82 : 1) + droop * 0.9;
      const L = s * (row ? 2.5 : 3) * (0.8 + 0.2 * k), w = s * (0.75 + 0.45 * k) * (1 - Math.abs(u) * 0.15);
      c.save(); c.translate(cx, cy); c.rotate(spread + (row ? 0 : 0.06 * u));
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w, -L * 0.3, -w * 0.8, -L * 0.85, 0, -L); c.bezierCurveTo(w * 0.8, -L * 0.85, w, -L * 0.3, 0, 0);
      const pg = c.createLinearGradient(0, 0, 0, -L);
      pg.addColorStop(0, row ? `rgba(${230 - grey * 60},${190 - grey * 40},${236 - grey * 70},0.95)` : `rgba(${206 - grey * 50},${170 - grey * 30},${232 - grey * 70},0.95)`);
      pg.addColorStop(0.7, `rgba(${250 - grey * 60},${236 - grey * 50},${250 - grey * 70},0.96)`); pg.addColorStop(1, `rgba(255,${226 - grey * 40},${240 - grey * 60},0.96)`);
      c.fillStyle = pg; c.fill();
      c.strokeStyle = `rgba(150,110,190,${0.35 + 0.2 * row})`; c.lineWidth = Math.max(0.5, s * 0.08); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.moveTo(0, -L * 0.1); c.lineTo(0, -L * 0.85); c.stroke();
      c.restore();
    }
    // its golden heart, once open
    if (k > 0.3 && !grey) {
      c.fillStyle = `rgba(255,214,110,${(k - 0.3) / 0.7})`;
      for (let i = 0; i < 6; i++) { const ang = -Math.PI / 2 + (i - 2.5) * 0.3; c.beginPath(); c.arc(cx + Math.cos(ang) * s * 0.9, cy + Math.sin(ang) * s * 0.9 - s * 0.3, s * 0.22, 0, TAU); c.fill(); }
      c.fillStyle = `rgba(255,246,210,${(k - 0.3) / 0.7})`; c.beginPath(); c.arc(cx, cy - s * 0.35, s * 0.4, 0, TAU); c.fill();
    }
    c.restore();
  }
  /* The Moonlily in the market: blooming and closing on a moonlit sand, with a mote or two of pollen. */
  function lilyPreview(c, t) {
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#26215a'); bg.addColorStop(0.6, '#152049'); bg.addColorStop(1, '#0d1630');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    const moon = x.createRadialGradient(w * 0.78, h * 0.18, 0, w * 0.78, h * 0.18, h * 0.5);
    moon.addColorStop(0, 'rgba(255,246,230,0.55)'); moon.addColorStop(0.12, 'rgba(255,240,220,0.35)'); moon.addColorStop(1, 'rgba(200,190,255,0)');
    x.fillStyle = moon; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,248,236,0.9)'; x.beginPath(); x.arc(w * 0.78, h * 0.18, h * 0.06, 0, TAU); x.fill();
    // light from above, and the sand
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) { const sx = w * (0.2 + i * 0.2) + Math.sin(t * 0.3 + i) * 10; const g = x.createLinearGradient(sx, 0, sx + 30, h); g.addColorStop(0, 'rgba(200,190,255,0.08)'); g.addColorStop(1, 'rgba(200,190,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(sx - 10, 0); x.lineTo(sx + 16, 0); x.lineTo(sx + 50, h); x.lineTo(sx + 10, h); x.fill(); }
    x.restore();
    x.fillStyle = '#2a2a48'; x.beginPath(); x.moveTo(0, h * 0.86); x.quadraticCurveTo(w * 0.5, h * 0.8, w, h * 0.87); x.lineTo(w, h); x.lineTo(0, h); x.fill();
    const k = 0.5 + 0.5 * Math.sin(t * 0.7), s = h / 15;
    lilyArt(x, w * 0.5, h * 0.88, s, 0.15 + 0.85 * k, t, { ph: 1 });
    // pollen
    for (let i = 0; i < 6; i++) { const u = (t * 0.12 + i / 6) % 1; x.globalAlpha = Math.sin(u * Math.PI) * k; x.fillStyle = '#ffe6a8'; x.beginPath(); x.arc(w * 0.5 + Math.sin(i * 2.1 + t * 0.8) * s * 3, h * 0.88 - s * 7.5 - u * h * 0.3, 1.3, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
  }
  // the hatching (or fading) of the lily on screen
  let hatch = null;
  /* When a lily was planted, on the tank's own clock, so it can grow out of the sand while you watch.
     Kept out of the save: the clock starts again from nothing on every visit, and a time saved from an
     earlier one would keep the lily unborn (and invisible) for as long as the tank had been open then. */
  const sprouts = new Map();
  const HATCH = { close: 0.9, rise: 1.1, crack: 0.55, fade: 1.6, wilt: 2.2 };
  // the lilies on the sand, each to be drawn in its place among the decorations (nearer over farther)
  const lilyLayers = () => (sc ? lilies().filter(L => L.t === here).map(L => ({ y: lilyBase(L).y, draw: () => drawLily(L) })) : []);
  function drawLily(L) {
    const s = lilySize(), now = Date.now();
    {
      const b = lilyBase(L), H = hatch && hatch.L === L ? hatch : null;
      const sp = sprouts.get(L.id), grow = sp != null ? clamp((T - sp) / 1.6, 0, 1) : 1;
      let k = L.res ? 0.2 : clamp((now - L.at) / (L.end - L.at), 0, 1) * 0.85 + 0.15, o = { ph: L.id, grow: grow * grow * (3 - 2 * grow) };
      if (L.res && !H) { o.bright = 0.6 + 0.4 * Math.sin(T * 3); k = 0.12; }
      if (H) {
        const q = clamp(H.t / HATCH[H.stage], 0, 1);
        if (H.stage === 'close') { k = 0.85 * (1 - q) + 0.12; o.bright = q; }
        else if (H.stage === 'rise' || H.stage === 'crack' || H.stage === 'card') { k = 0.12; o.bright = 1; }
        else if (H.stage === 'fade') { k = 0.12 + q * 0.6; o.alpha = 1 - q; }
        else if (H.stage === 'wilt') { k = 0.5 * (1 - q); o.droop = q; o.grey = q; o.alpha = 1 - Math.max(0, q - 0.6) / 0.4; o.glow = 1 - q; }
      }
      lilyArt(ctx, b.x, b.y, s, k, T, o);
      // the seed-pearl, rising, trembling and cracking
      if (H && (H.stage === 'rise' || H.stage === 'crack')) {
        const top = lilyTop(L), q = clamp(H.t / HATCH[H.stage], 0, 1), up = H.stage === 'rise' ? q * q * (3 - 2 * q) : 1;
        const shake = H.stage === 'crack' ? Math.sin(H.t * 60) * s * 0.25 * q : Math.sin(T * 5) * s * 0.08;
        const px = top.x + shake, py = top.y - s * (1 + 4 * up), R = s * (0.9 + 0.5 * up);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(px, py, 0, px, py, R * 4); g.addColorStop(0, `rgba(255,250,235,${0.6 + 0.4 * q})`); g.addColorStop(1, 'rgba(255,230,250,0)');
        ctx.fillStyle = g; ctx.fillRect(px - R * 4, py - R * 4, R * 8, R * 8); ctx.restore();
        const pg = ctx.createRadialGradient(px - R * 0.35, py - R * 0.4, R * 0.1, px, py, R);
        pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.5, '#fbeef8'); pg.addColorStop(1, '#d8c0e8');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.fill();
        if (H.stage === 'crack') {
          ctx.strokeStyle = `rgba(255,214,120,${0.4 + 0.6 * q})`; ctx.lineWidth = Math.max(1, s * 0.18);
          ctx.beginPath(); ctx.moveTo(px - R * 0.8, py - R * 0.1); ctx.lineTo(px - R * 0.3, py + R * 0.15); ctx.lineTo(px, py - R * 0.2); ctx.lineTo(px + R * 0.35, py + R * 0.1); ctx.lineTo(px + R * 0.8, py - R * 0.15); ctx.stroke();
        }
      }
    }
  }
  /* Each frame in the open tank: a lily whose night is over hatches (or fades) while you watch. */
  function stepLilies(dt) {
    if (!hatch) {
      if (view !== 'tank' || !sc || cardOpen()) return;
      const L = lilies().find(q => q.t === here && q.res && !q.res.shown);
      if (!L) return;
      hatch = { L, stage: L.res.ok ? 'close' : 'wilt', t: 0 };
      play(L.res.ok ? 'lilyClose' : 'lilyWilt');
      return;
    }
    const H = hatch, L = H.L;
    H.t += dt;
    const top = sc ? lilyTop(L) : null;
    if (H.stage === 'close' && H.t >= HATCH.close) { H.stage = 'rise'; H.t = 0; play('lilyRise'); }
    else if (H.stage === 'rise' && H.t >= HATCH.rise) { H.stage = 'crack'; H.t = 0; }
    else if (H.stage === 'crack' && H.t >= HATCH.crack) {
      H.stage = 'card'; H.t = 0;
      L.res.shown = true; dirty = true;
      if (top) { sparkle(top.x, top.y - lilySize() * 5, '#fff6dc', 12, 1.4); for (let i = 0; i < 4; i++) heart(top.x + rand(-1, 1) * U * 4, top.y - lilySize() * 5, 0.8); }
      play('hatch');
      const kids = nursery().filter(k => k.lily === L.id);
      // (its card grows out of the seed-pearl, and a kept young one swims out of the lily)
      api.birth(kids, () => { if (hatch === H) { H.stage = 'fade'; H.t = 0; } }, top ? toClient(top.x, top.y - lilySize() * 5) : null);
    } else if ((H.stage === 'fade' && H.t >= HATCH.fade) || (H.stage === 'wilt' && H.t >= HATCH.wilt)) {
      if (H.stage === 'wilt') {
        L.res.shown = true;
        api.toast(L.res.why === 'parted' ? 'The Moonlily faded: its pair were parted before it closed.' : 'The Moonlily faded without seed. A happier, well-fed pair blooms better.', '#e8c8f0', 4800);
      }
      lilies().splice(lilies().indexOf(L), 1);
      hatch = null; dirty = true; renderHead(); cardSig = ''; api.refresh();
    }
    // petals drift down as it lets them go
    if (top && (H.stage === 'fade' || H.stage === 'wilt') && Math.random() < dt * 9) spawn({ kind: 'petal', x: top.x + rand(-1, 1) * U * 2, y: top.y + rand(-1, 1) * U, vx: rand(-1, 1) * U * 1.5, vy: U * rand(0.6, 1.4), r: rand(0, TAU), s: rand(0.7, 1.1), grey: H.stage === 'wilt', t: 0, life: rand(2.2, 3.2) });
    if (top && H.stage === 'rise' && Math.random() < dt * 14) sparkle(top.x + rand(-1, 1) * U * 1.5, top.y - lilySize() * 3, '#ffeefa', 1, 0.6);
  }
  const cardOpen = () => { const m = document.querySelector('#m-reveal'); return m && !m.hidden; };
  /* A kept young one: into its parents' tank if there is room, else wherever there is; it swims out of
     the lily small and grows to its size. */
  function keepKid(kid) {
    const i = nursery().indexOf(kid);
    if (i < 0 || api.save.net.length >= api.cap()) return null;
    nursery().splice(i, 1);
    const room = t => fishIn(t).length < TANKS[t].cap;
    const t = room(kid.t) ? kid.t : homeFor();
    const prized = RARITIES[SPECIES[kid.id].rarity].tier >= 3 || !!kid.v;
    const rec = { uid: api.save.uid++, id: kid.id, kg: kid.kg, cm: kid.cm, value: kid.value, at: Date.now(), fav: prized, seen: true, t, g: kid.g, v: kid.v || 0, gen: kid.gen, par: kid.par, born: kid.born };
    if (kid.tell) rec.tell = 1;
    if (kid.known) rec.known = 1;
    api.save.net.push(rec);
    compDirty = true; dirty = true;
    if (isOpen && t === here && sc) {
      const f = makeFish(rec), L = lilies().find(q => q.id === kid.lily), p = L ? lilyTop(L) : { x: (sc.swim.x0 + sc.swim.x1) / 2, y: (sc.swim.y0 + sc.swim.y1) / 2 };
      dims(f); f.x = p.x; f.y = p.y - lilySize() * 4; f.state = 'enter'; f.st = 0; f.grow = 0; f.z = 0.2;
      fish.push(f);
      // its parents come to see it
      for (const u of kid.par) { const g = byUid(u); if (g && isFree(g)) { g.with = f; go(g, 'seek', 6, f.x, f.y, 1.2); } }
      setTimeout(() => isOpen && heart(f.x, f.y - f.dh * 0.6, 0.9), 900);
    }
    if (isOpen) { tabSig = ''; renderHead(); renderTabs(); renderBar(); if (view === 'list') renderList(); }
    return rec;
  }
  function dropKid(kid) { const i = nursery().indexOf(kid); if (i >= 0) { nursery().splice(i, 1); dirty = true; } if (isOpen) renderHead(); }

  /* ================= The open tank ================= */
  let api = null;
  /* Visiting a friend's aquarium (visit): their tanks, from the snapshot they share, are put in place of
     yours for as long as you look round. GV holds the visit: your own api (put back on leaving), the
     friend's name, and the hooks that js/social.js gives (whether you may feed a tank, feeding it, being
     friends). While it lasts, `api.save` is the friend's (held only in memory, never saved), and nothing
     that would change it for real happens: no pearls are made or gathered, no fish sold, moved or
     released, no decorations moved and no Moonlilies planted. You can look, tap, and feed. */
  let GV = null;
  let isOpen = false, sc = null, cv = null, ctx = null, layer = null, lctx = null, glc = null, glOn = false, glReady = false, glWant = true;
  // the GPU's light and water in the aquariums, on or off (off: the painted tanks alone)
  function setGL(on) {
    // (the fish are painted afresh, lit or not to match)
    if (!!on !== glWant) { SPR.clear(); queue.length = 0; }
    glWant = !!on;
    const next = glReady && glWant && TankGL.ok;
    if (next === glOn) return;
    glOn = next;
    // (the scene is built for one renderer or the other, so the next look at a tank builds it afresh)
    sc = null;
    if (isOpen) layout();
  }
  const ptr = [0.5, 0.5], ptrTo = [0.5, 0.5];
  let W = 0, H = 0, DPR = 1, T = 0, U = 1;
  let fish = [], parts = [], lifts = [], ints = [];
  let sel = null, view = 'tank', dirty = false, saveT = 0, socialT = 0, ambT = 3, cardT = 0;
  let drag = null, down = null, holdT = 0, sellAllArmed = 0, releaseArmed = 0, sellArmed = 0;
  const falling = new Map(), lifted = new Map(), pops = new Map();
  // fish due to lay a pearl kept back for you to see, and how long until each does (see materialize)
  const layQueue = new Map();
  const met = new Map();
  const affC = new Map();
  const TSCALE = { bowl: 1.15, reed: 1.05, lily: 1.0, reef: 0.95, wreck: 0.9, palace: 0.84, observatory: 0.8, trench: 0.76, atlantis: 0.72 };
  /* How long a fish draws (in tank units) from its real length: in proportion for small fish (a 9 cm
     fish is about half the length of a 36 cm one), then gently compressed so a dolphin still fits. */
  const sizeU = cm => Math.max(3.4, 0.85 * (cm <= 40 ? 1.7 * Math.pow(cm, 0.55) : 12.93 + 3.4 * Math.log(cm / 40)));
  const TC = {};
  const trait = id => TC[id] || (TC[id] = traits(id));
  const byUid = uid => fish.find(f => f.uid === uid && !f.leaving);
  const aff = (a, b) => { const k = bkey(a.uid, b.uid); let v = affC.get(k); if (v === undefined) { v = affinity(a, b); affC.set(k, v); } return v; };
  const play = (name, ...a) => api.play(name, ...a);

  function makeFish(rec) {
    const sp = SPECIES[rec.id], tr = trait(rec.id);
    const cm = clamp(rec.cm || Math.sqrt(sp.cm[0] * sp.cm[1]), 2, 900);
    const box = FishArt.BOX[rec.id], bw = box[1] - box[0], bh = box[3] - box[2];
    const f = {
      rec, uid: rec.uid, id: rec.id, sp, tr, tier: RARITIES[sp.rarity].tier,
      lenU: sizeU(cm), aspect: bh / bw, wk: bw / Math.max(bw, bh * 0.9), effort: 0.3, arch: 0, chew: 0, pvx: 0, pvy: 0,
      x: 0, y: 0, z: rand(0.12, 0.88), tz: 0.5, vx: 0, vy: 0, face: Math.random() < 0.5 ? 1 : -1, flip: 1, tilt: 0,
      state: 'wander', st: 0, dur: 0, tx: 0, ty: 0, boost: 1, poi: null, int: null, react: null, taps: [],
      phase: Math.random() * 10, wave: Math.random() * TAU, puff: 0, glow: 0, flare: 0, gulp: 0, wobble: 0, blush: 0, flash: 0, cocoon: 0, trail: 0,
      social: rand(3, 9), pearlAt: 0, faceLock: 0, leaving: null, eatDelay: 0, bury: 0, free: false, above: false, alpha: 1,
    };
    f.flip = f.face; f.tz = f.z;
    // (while you watch, fish lay a little and often: see startLay)
    if (DROP[sp.rarity]) f.pearlAt = nextPearlAt(sp.rarity, 0.4, 0.8);
    return f;
  }
  function dims(f) {
    const len = f.lenU * U * (TSCALE[sc.id] || 1);
    f.len = len; f.dw = len / 0.92 * f.wk; f.dh = f.dw * f.aspect; f.hh = Math.min(f.dh * 0.36, len * 0.45);
  }
  const floorAt = x => sc.floor(clamp(x, sc.ix0 + 1, sc.ix1 - 1));
  function clampPos(f) {
    const s = sc.swim, mx = Math.min(f.len * 0.45, (s.x1 - s.x0) * 0.2);
    f.x = clamp(f.x, s.x0 + mx, s.x1 - mx);
    // fish keep a little below the surface, except when coming up to it (to feed, or to gulp air)
    const top = f.state === 'eat' || f.state === 'surface' ? sc.surf + f.hh * 0.95 : s.y0 + f.hh * 0.5, bot = floorAt(f.x) - f.hh * (f.bury > 0.5 ? -0.2 : 0.8);
    f.y = clamp(f.y, top, Math.max(top, bot));
    if (sc.ell) {
      const e = TankEnv.insideEll(sc, f.x, f.y);
      if (e > 1) { const k = 1 / Math.sqrt(e); f.x = sc.ell.cx + (f.x - sc.ell.cx) * k; f.y = sc.ell.cy + (f.y - sc.ell.cy) * k; }
    }
  }
  /* A place to swim to, in the band of water this fish prefers. */
  function spot(f, zone = f.tr.zone) {
    const s = sc.swim;
    for (let i = 0; i < 10; i++) {
      const x = rand(s.x0 + f.len * 0.6, s.x1 - f.len * 0.6), top = s.y0 + f.hh, bot = floorAt(x) - f.hh, span = Math.max(1, bot - top);
      const y = zone === 't' ? top + span * rand(0, 0.3) : zone === 'b' || f.tr.W ? bot - span * rand(0, 0.12) : top + span * rand(0.1, 0.85);
      if (!sc.ell || TankEnv.insideEll(sc, x, y) < 0.8) return [x, y];
    }
    return [sc.ell ? sc.ell.cx : (s.x0 + s.x1) / 2, sc.ell ? sc.ell.cy : (s.y0 + floorAt((s.x0 + s.x1) / 2)) / 2];
  }
  function go(f, state, dur, tx, ty, boost = 1) {
    f.state = state; f.st = 0; f.dur = dur; f.boost = boost; f.arrived = false;
    if (tx !== undefined) { f.tx = tx; f.ty = ty; }
  }
  const near = (f, r) => Math.hypot(f.tx - f.x, f.ty - f.y) < r;
  const isFree = f => !f.leaving && !f.react && !f.free && ['wander', 'idle', 'forage', 'poi', 'surface'].includes(f.state);

  /* ---------- choosing what to do next ---------- */
  function pickNext(f) {
    f.poi = null; f.boost = 1; f.with = null; f.wantLeap = false; f.hide = 0; f.path = null; f.wantKind = null; f.beg = false; f.lead = null;
    // (a parade's leader, done waiting for its friends: off it goes)
    if (f.paradeP) { f.path = f.paradeP; f.paradeP = null; f.pi = 0; f.trail = 1.5; go(f, 'lap', 12, f.path[0][0], f.path[0][1], Math.max(1.25, 1.6 / f.tr.spd)); return; }
    if (f.bury > 0 && f.react && f.react.kind === 'bury') return;
    const tr = f.tr, opts = [];
    const add = (w, fn) => { if (w > 0) opts.push([w, fn]); };
    // how it feels colours what it does: a gloomy fish idles more and plays less, a joyful one plays more
    const mm = f.mood ?? 1, playK = mm >= 1.35 ? 1.4 : mm < 1 ? 0.5 : 1;
    add(4, () => {
      const [x, y] = spot(f);
      go(f, 'wander', rand(6, 14), x, y);
      f.tz = clamp(f.tz + rand(-0.35, 0.35), 0.06, 0.94);
      // where a wall would hide them, fish mostly swim in front of it
      if (sc.occluders && sc.occluders.some(o => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1) && Math.random() < 0.8) f.tz = rand(0.06, 0.42);
    });
    add((tr.A ? 3 : tr.spd < 0.6 ? 2 : 1.1) * (mm < 1 ? 1.8 : 1), () => go(f, 'idle', rand(2.5, 6), f.x, f.y));
    for (const p of sc.pois) {
      let w = 0;
      switch (p.kind) {
        case 'hide': w = tr.Y || tr.H ? 1.5 : 0.12; break;
        case 'perch': w = tr.V ? 4 : 0; break;
        case 'nibble': w = tr.F || ['parrotfish', 'butterflyfish', 'tang', 'triggerfish'].includes(f.id) ? 1.1 : 0.06; break;
        case 'ride': w = (tr.P ? 1.3 : tr.C ? 0.45 : 0.15) * playK; break;
        case 'gather': w = (tr.C ? 0.5 : 0.08) + (p.strand ? (p.strand.glow || 0) * 2 + (tr.G ? 0.8 : 0) : 0) + (p.port ? p.port.glow * 3 : 0); break;
        case 'anemone': w = f.id === 'clownfish' ? 9 : 0; break;
        case 'shade': w = tr.Y ? 0.5 : tr.zone === 't' ? 0.45 : 0.08; break;
        case 'through': w = (tr.P ? 0.8 : 0.3) * playK; break;
        case 'ring': w = (tr.P ? 1.1 : 0.15) * playK; break;
        // decorations: a cosy nook for a nap, and a light that fish who glow are drawn to
        case 'nap': w = tr.spd < 0.7 || tr.A ? 1.4 : 0.35; break;
        case 'glow': w = tr.G ? 2.6 : tr.C ? 0.4 : 0.1; break;
      }
      if (tr.W && p.kind !== 'hide' && p.kind !== 'nibble') w = 0;
      if (tr.V && !['perch', 'hide', 'shade'].includes(p.kind)) w *= 0.2;
      if (tr.J && !['gather', 'glow', 'shade'].includes(p.kind)) w *= 0.15;
      add(w, () => visit(f, p));
    }
    if (sc.balls && !tr.V && !tr.J) add((tr.P ? 1.4 : tr.C ? 0.5 : 0.08) * playK, () => { const b = pick(sc.balls); f.poi = { kind: 'ball', ball: b }; go(f, 'poi', rand(6, 10), b.x, floorAt(b.x) - b.r); });
    if (tr.F || tr.W) add(tr.W ? 3 : 2, () => { const [x] = spot(f); go(f, 'forage', rand(6, 12), x, floorAt(x) - f.hh); });
    if (AIR.has(f.id) || (tr.zone === 't' && !tr.W)) add(0.6, () => go(f, 'surface', rand(3, 5), f.x + rand(-2, 2) * f.len, sc.surf + f.hh * 0.6));
    if (tr.react === 'leap') add(0.35, () => { go(f, 'surface', 5, f.x + f.face * f.len * 3, sc.surf + f.hh, 1.6); f.wantLeap = true; });
    if (sc.target && f.id === 'archerfish') add(7, () => go(f, 'aim', 7, sc.target.x - f.face * f.len * 0.5, sc.surf + f.hh * 1.4, 1.2));
    if (LAPS.has(f.id)) add(0.9, () => lap(f, 1.9));
    const LH = lilyHere(f.uid);
    if (LH) add(6, () => visitLily(f, LH));
    const friends = bondsOf(f.uid).filter(b => b.v >= 50 && byUid(b.uid));
    if (friends.length) add(mateOf(f.uid) !== undefined ? 2.6 : 1.2, () => {
      const g = byUid(friends[0].v > 100 || Math.random() < 0.6 ? friends[0].uid : pick(friends).uid);
      if (g && g !== f) { f.with = g; go(f, 'seek', 9, g.x, g.y, 1.25); } else go(f, 'idle', 2, f.x, f.y);
    });
    let sum = 0;
    for (const o of opts) sum += o[0];
    let r = Math.random() * sum;
    for (const o of opts) { r -= o[0]; if (r <= 0) { o[1](); return; } }
    opts[0][1]();
  }
  function visit(f, p) {
    f.poi = p;
    if (p.kind === 'through') {
      f.path = p.path.map(q => q.slice()); f.pi = 0; f.pz = [p.z0, p.z1];
      go(f, 'through', 16, f.path[0][0], f.path[0][1]);
      return;
    }
    const dur = { hide: rand(6, 14), perch: rand(10, 24), nibble: rand(4, 8), ride: rand(4, 7), gather: rand(4, 8), anemone: rand(10, 22), shade: rand(5, 10), ring: rand(6, 10), nap: rand(8, 16), glow: rand(5, 10) }[p.kind] || 6;
    let x = p.x, y = p.y;
    if (p.kind === 'gather' || p.kind === 'shade' || p.kind === 'glow') { x += rand(-1, 1) * f.len; y += rand(-0.5, 0.5) * f.len * 0.6; }
    if (p.kind === 'nibble') x += rand(-1, 1) * f.len * 0.4;
    go(f, 'poi', dur, x, y);
    if (p.z !== undefined) f.tz = p.z;
  }
  /* A fast lap of the tank, for the swift and the playful. */
  function lap(f, boost) {
    const s = sc.swim, m = f.len * 1.1, P = [];
    if (sc.ell) { const e = sc.ell; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU * f.face; P.push([e.cx + Math.cos(a) * e.rx * 0.7, e.cy + Math.sin(a) * e.ry * 0.6]); } }
    else {
      const top = s.y0 + f.hh * 2, bot = x => floorAt(x) - f.hh * 2.5;
      P.push([s.x1 - m, lerp(top, bot(s.x1 - m), 0.25)], [s.x1 - m * 1.4, bot(s.x1 - m)], [s.x0 + m * 1.4, bot(s.x0 + m)], [s.x0 + m, lerp(top, bot(s.x0 + m), 0.25)]);
      if (f.face < 0) P.reverse();
      P.push(P[0].slice());
    }
    f.path = P; f.pi = 0;
    go(f, 'lap', 14, P[0][0], P[0][1], boost);
  }
  function hideAway(f) {
    const hides = sc.pois.filter(p => p.kind === 'hide');
    if (hides.length) { const p = hides.reduce((a, b) => (Math.hypot(a.x - f.x, a.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y) ? a : b)); visit(f, p); f.boost = 2.2; f.dur = rand(5, 9); }
    else flee(f, f.x - f.face * f.len, f.y, 1.2);
  }
  function flee(f, x, y, dur = 1, boost = 2.6) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) { x = f.x - f.face * U; y = f.y; }
    const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1, L = Math.max(f.len * 3, U * 18);
    go(f, 'flee', dur, f.x + dx / d * L, f.y + dy / d * L * 0.6, boost);
    if (f.int) endInt(f.int);
  }

  /* ---------- each fish, each frame ---------- */
  function think(f, dt) {
    f.st += dt;
    if (f.faceLock > 0) f.faceLock -= dt;
    if (f.react) { f.react.t += dt; if (f.react.t > f.react.dur) endReact(f); }
    // a fish with a pearl ready goes down to the sand to lay it (see startLay); one kept busy too long
    // simply lets it go where it is
    if (f.pearlAt && !f.leaving && !f.lay && !GV) {
      const q = layQueue.get(f.uid), acc = S.acc[f.uid] || 0;
      if (q ? (q.t -= dt) <= 0 && acc >= 1 : acc >= f.pearlAt) {
        if (!startLay(f) && (f.layWait = (f.layWait || 0) + dt) > 25) { f.layWait = 0; layQueue.delete(f.uid); quickDrop(f); }
      }
    }
    if (f.lay && f.state !== 'lay') f.lay = null;
    if (f.leaving) { f.leaving.t += dt; f.tx = f.x + f.face * f.len; f.ty = sc.surf - f.dh; f.boost = 1.6; return; }
    if ((f.missT = (f.missT ?? rand(4, 10)) - dt) <= 0) { f.missT = rand(4, 10); f.lonely = !!missing(f.rec); f.mood = moodOf(f.rec).mult; }
    if (f.lonely && isFree(f) && Math.random() < dt / 26) pine(f);
    if (f.free) return;
    switch (f.state) {
      case 'enter': if (f.st > 1.6) pickNext(f); break;
      case 'wander': if (near(f, f.len * 0.6) || f.st > f.dur) pickNext(f); break;
      case 'idle': case 'look': case 'gather': if (f.st > f.dur) pickNext(f); break;
      case 'flee': if (f.st > f.dur) { f.boost = 1; pickNext(f); } break;
      case 'forage':
        if (near(f, f.len * 0.4)) {
          if (Math.random() < dt * 1.5) puffSand(f.x + f.face * f.len * 0.4, floorAt(f.x), 0.6);
          const nx = clamp(f.x + rand(-1, 1) * f.len * 2, sc.swim.x0 + f.len, sc.swim.x1 - f.len);
          f.tx = nx; f.ty = floorAt(nx) - f.hh;
        }
        if (f.st > f.dur) pickNext(f);
        break;
      case 'poi': poiTick(f, dt); break;
      case 'through': case 'lap':
        if (near(f, f.len * 0.7)) {
          if (f.state === 'through' && f.pi === 1) { f.z = f.tz = f.pz[1]; sparkle(f.x, f.y, sc.id === 'palace' ? '#ffe6a0' : '#e8fff0', 3); }
          if (f.state === 'through' && f.pi === 0) { f.z = f.tz = f.pz[0]; }
          f.pi += 1;
          if (f.pi >= f.path.length) { pickNext(f); break; }
          f.tx = f.path[f.pi][0]; f.ty = f.path[f.pi][1];
        }
        if (f.state === 'lap' && f.trail > 0 && Math.random() < dt * 14) TankEnv.bubble(sc, f.x - f.face * f.len * 0.5, f.y, U * rand(0.15, 0.35), { z: f.z });
        if (f.st > f.dur) pickNext(f);
        break;
      case 'seek': {
        const g = f.with;
        if (!g || g.leaving || f.st > f.dur) { pickNext(f); break; }
        f.tx = g.x - g.face * g.len * 0.6; f.ty = g.y; f.tz = g.z;
        if (Math.hypot(g.x - f.x, g.y - f.y) < (f.len + g.len) * 0.7 && isFree(g)) { const k = f.wantKind; f.wantKind = null; startInteraction(f, g, k || (mateOf(f.uid) === g.uid && Math.random() < 0.5 ? pick(['kiss', 'dance']) : 'swimwith')); }
        break;
      }
      case 'surface':
        // a leap waits until the fish is right up at the surface (or its time there is nearly over)
        if (f.wantLeap && (f.y < sc.surf + f.hh * 2.2 || f.st > f.dur * 0.85)) { f.wantLeap = false; leap(f); break; }
        if (near(f, f.len * 0.5) || f.y < sc.surf + f.hh * 1.2) {
          if (f.wantLeap) break;
          if (!f.gulpedAir) { f.gulpedAir = true; ripple(f.x + f.face * f.len * 0.4, sc.surf, 0.6); TankEnv.bubble(sc, f.x + f.face * f.len * 0.4, f.y, U * 0.4, { z: f.z }); }
        }
        // a hungry fish at the top keeps mouthing at the surface, where food comes from
        if (f.beg && f.y < sc.surf + f.hh * 2 && (f.begT = (f.begT || 0) - dt) <= 0) { f.begT = rand(0.6, 1.1); f.gulp = 1; ripple(f.x + f.face * f.len * 0.4, sc.surf, 0.45); }
        if (f.st > f.dur) { f.gulpedAir = false; f.beg = false; pickNext(f); }
        break;
      case 'aim': {
        const tg = sc.target;
        if (!tg) { pickNext(f); break; }
        f.tx = tg.x - f.face * f.len * 0.6; f.ty = sc.surf + f.hh * 1.6;
        if (near(f, f.len * 0.4) && f.st > 1) { squirt(f); pickNext(f); }
        if (f.st > f.dur) pickNext(f);
        break;
      }
      case 'eat': eatTick(f, dt); break;
      case 'lay': layTick(f, dt); break;
      case 'chase': if (!drag) pickNext(f); else { f.tx = drag.x - f.face * f.len * 0.4; f.ty = drag.y; if (f.st > 8) pickNext(f); } break;
      case 'nuzzle':
        if (near(f, f.len * 0.35) && !f.nuzzled) { f.nuzzled = true; f.wobble = 1; TankEnv.bubble(sc, f.x + f.face * f.len * 0.45, f.y - f.hh * 0.2, U * 0.4, { z: 0 }); play('boop'); }
        if (f.st > f.dur) { f.nuzzled = false; pickNext(f); }
        break;
      case 'loop': {
        const k = Math.min(1, f.st / f.dur), a = Math.PI / 2 + f.face * k * TAU;
        f.tx = f.lc[0] + Math.cos(a) * f.lr * f.face; f.ty = f.lc[1] + Math.sin(a) * f.lr;
        if (f.st > f.dur) { blowRing(f); pickNext(f); }
        break;
      }
      case 'social': if (!f.int) pickNext(f); break;
      case 'follow': {
        // one of a little parade: close behind the fish ahead, nose to tail
        const g = f.lead;
        if (!g || g.leaving || f.st > f.dur || !(['lap', 'follow'].includes(g.state) || g.paradeP)) { f.lead = null; pickNext(f); break; }
        f.tx = g.x - g.flip * (g.len + f.len) * 0.55; f.ty = g.y + Math.sin(T * 2 + f.uid) * U * 0.5; f.tz = g.tz; f.boost = 1.5;
        if (Math.random() < dt * 2.5) TankEnv.bubble(sc, f.x - f.face * f.len * 0.5, f.y, U * rand(0.1, 0.22), { z: f.z });
        break;
      }
      default: if (f.st > (f.dur || 4)) pickNext(f);
    }
  }
  function poiTick(f, dt) {
    const p = f.poi;
    if (!p) { pickNext(f); return; }
    if (!f.arrived && near(f, Math.max(f.len * 0.5, U * 2))) { f.arrived = true; f.st = Math.min(f.st, 1); }
    if (f.arrived) {
      switch (p.kind) {
        case 'hide': f.hide = 1; f.boost = 0.4; if (p.face) { f.face = p.face; f.faceLock = 0.5; } break;
        case 'perch': f.boost = 0.25; f.ty = p.y + Math.sin(T * 0.8 + f.uid) * U * 0.6; break;
        case 'nibble': f.tx = p.x + Math.sin(T * 5 + f.uid) * f.len * 0.12; f.boost = 0.6; if (Math.random() < dt * 1.2) sparkle(p.x, p.y, 'rgba(255,255,255,0.6)', 1, 0.5); if (Math.random() < dt * 2) TankEnv.brush(sc, p.x, p.y, f.len * 0.6, 0.07, f.face); break;
        case 'ride': f.ty = sc.surf + f.hh * 1.5; f.tx = p.x + Math.sin(T * 3 + f.uid) * U * 1.5; f.boost = 1.4; f.wobble = Math.max(f.wobble, 0.3); if (f.y < sc.surf + f.hh * 2.5) pickNext(f); break;
        case 'gather': f.face = Math.sign(p.x - f.x) || f.face; f.faceLock = 0.3; f.boost = 0.4; break;
        case 'anemone': f.tx = p.x + Math.sin(T * 1.7 + f.uid) * p.r * 0.6; f.ty = p.y + Math.cos(T * 1.3 + f.uid) * p.r * 0.3; f.boost = 0.7; f.wobble = Math.max(f.wobble, 0.25); break;
        case 'shade': f.boost = 0.3; break;
        case 'nap': f.boost = 0.15; f.tx = p.x + Math.sin(T * 0.4 + f.uid) * f.len * 0.08; f.ty = p.y + Math.sin(T * 0.7 + f.uid) * U * 0.3; break;
        case 'glow': f.face = Math.sign(p.x - f.x) || f.face; f.faceLock = 0.3; f.boost = 0.35; f.glow = Math.max(f.glow, 0.4); break;
        case 'lily': {
          // circling the flower, slow and close
          if (p.L.res || p.L.t !== here) { pickNext(f); break; }
          const q = lilyTop(p.L), a = T * 0.7 + (f.uid % 7);
          f.tx = q.x + Math.cos(a) * U * 4.5; f.ty = q.y - U * 2.5 + Math.sin(a) * U * 2; f.boost = 0.6; f.tz = 0.3;
          if (Math.random() < dt * 0.12) heart(f.x, f.y - f.dh * 0.6, 0.6);
          break;
        }
        case 'ring': {
          const R = (sc.rings || []).concat(sc.decoRings || []).find(r => r.t < r.life * 0.8 && Math.abs(r.x - f.x) < U * 40);
          if (R) { f.tx = R.x + U * 3; f.ty = R.y; f.boost = 1.8; if (Math.hypot(R.x - f.x, R.y - f.y) < R.r && !R.hit) { R.hit = true; sparkle(R.x, R.y, '#dff6ff', 5); play('ringpass'); } }
          break;
        }
        case 'ball': {
          const b = p.ball, by = floorAt(b.x) - b.r, dir = f.pushDir || (f.pushDir = Math.random() < 0.5 ? 1 : -1);
          f.tx = b.x - dir * (b.r + f.len * 0.42); f.ty = by; f.face = dir; f.faceLock = 0.3; f.boost = 1.1;
          if (Math.hypot(f.x - f.tx, f.y - f.ty) < f.len * 0.3 && Math.random() < dt * 2) { b.vx += dir * U * rand(2, 5); f.pushDir = Math.random() < 0.15 ? -dir : dir; }
          break;
        }
      }
    }
    if (f.st > f.dur) { f.pushDir = 0; pickNext(f); }
  }
  /* ---------- moving ---------- */
  function move(f, dt) {
    const base = f.tr.spd * U * 4.4;
    if (f.free) {
      f.vy += U * (f.above ? 52 : 30) * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      f.freeT = (f.freeT || 0) + dt;
      // it can't fly through the glass
      const s = sc.swim, mx = Math.min(f.len * 0.45, (s.x1 - s.x0) * 0.2);
      if (f.x < s.x0 + mx || f.x > s.x1 - mx) { f.x = clamp(f.x, s.x0 + mx, s.x1 - mx); f.vx *= -0.35; }
      if (f.y < sc.surf) f.above = true;
      if (f.above && f.vy > 0 && f.y > sc.surf + f.hh * 0.3) { f.above = false; f.free = false; splash(f.x, f.len); if (f.state !== 'enter') pickNext(f); }
      else if (!f.above && f.vy > 0 && f.y >= (f.hopY ?? Infinity)) { f.free = false; f.hopY = undefined; puffSand(f.x, floorAt(f.x), 0.6); clampPos(f); }
      // a leap that never broke the surface, a fall through the sand, or anything airborne far too long:
      // it just carries on swimming from where it is
      else if ((!f.above && f.vy > 0 && f.hopY === undefined) || f.y > floorAt(f.x) || f.freeT > 4) settleFree(f);
      f.tilt = clamp(Math.atan2(f.vy, Math.abs(f.vx) + 1) * 0.9, -1, 1);
      f.effort = 1; f.wave += dt * TAU * 1.8;
      return;
    }
    let sp = base * f.boost * (f.state === 'idle' || (f.state === 'poi' && f.arrived && f.poi && ['hide', 'perch', 'shade', 'gather'].includes(f.poi.kind)) ? 0.35 : 1);
    if (f.react && f.react.kind === 'bubble') sp *= 0.15;
    if (f.state === 'eat') sp *= 1.45;
    else if (f.mood < 1 && f.boost <= 1) sp *= 0.8;
    // the fish being looked at keeps to the open water its card leaves, so it is never behind it
    if (f === sel && cardZone) {
      const z = cardZone, hx = f.len * 0.5, hy = f.hh;
      if (z.x1 - z.x0 > hx * 2) f.tx = clamp(f.tx, z.x0 + hx, z.x1 - hx);
      if (z.y1 - z.y0 > hy * 2) f.ty = clamp(f.ty, z.y0 + hy, z.y1 - hy);
      // caught under the card (just chosen, or nudged there): it swims out briskly, not at a dawdle
      const r = cardRect;
      if (r && f.x > r.x0 - hx && f.x < r.x1 + hx && f.y > r.y0 - hy && f.y < r.y1 + hy) sp = Math.max(sp, base * 2.2);
    }
    const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1;
    const arrive = clamp(d / (f.len * 1.1), 0, 1);
    let dvx = dx / d * sp * arrive, dvy = dy / d * sp * arrive;
    // (fish mostly swim level; one going down to lay a pearl dives more steeply)
    if (!f.tr.V && !f.tr.J && !f.tr.E && f.state !== 'loop' && f.state !== 'leap') { const vk = f.state === 'lay' || f.beg ? 0.9 : 0.65; dvy = clamp(dvy, -sp * vk, sp * vk); }
    // a jellyfish rises a little with every pulse of its bell, and sinks between
    if (f.tr.J) dvy += (Math.sin(f.wave) - 0.15) * base * 0.7;
    for (const o of fish) {
      if (o === f || o.leaving || (f.int && f.int === o.int)) continue;
      const ox = f.x - o.x, oy = f.y - o.y, r = (f.len + o.len) * 0.3;
      if (Math.abs(ox) > r || Math.abs(oy) > r || Math.abs(f.z - o.z) > 0.24) continue;
      const dd = Math.hypot(ox, oy) || 1, push = (r - dd) / r;
      if (push > 0) { dvx += ox / dd * push * base * 0.9; dvy += oy / dd * push * base * 0.5; }
    }
    if (f.tr.S && f.state === 'wander') {
      let n = 0, ax = 0, ay = 0, cx = 0, cy = 0;
      for (const o of fish) if (o !== f && o.id === f.id && !o.leaving && Math.abs(o.x - f.x) < f.len * 6 && Math.abs(o.y - f.y) < f.len * 4) { n++; ax += o.vx; ay += o.vy; cx += o.x; cy += o.y; }
      if (n) { dvx = lerp(dvx, ax / n, 0.4) + (cx / n - f.x) * 0.25; dvy = lerp(dvy, ay / n, 0.4) + (cy / n - f.y) * 0.2; f.tz += (0.5 - f.tz) * 0.01; }
    }
    const s = sc.swim, m = f.len * 0.8;
    if (f.x < s.x0 + m) dvx += base * (s.x0 + m - f.x) / m;
    if (f.x > s.x1 - m) dvx -= base * (f.x - (s.x1 - m)) / m;
    for (const L of lifts) if (Math.abs(f.x - L.x) < L.w && f.y > L.y0 && f.y < L.y1 + f.hh * 2 && (f.tr.P || f.tr.C || L.all)) { dvy -= U * 9 * Math.min(1, L.t); f.wobble = Math.max(f.wobble, 0.4); }
    if (f.bury > 0) { dvx *= 0.1; dvy = Math.max(dvy, 0); }
    const acc = Math.min(1, dt * (2 + f.tr.spd * 1.4) * (f.boost > 1.5 ? 1.8 : 1));
    f.vx += (dvx - f.vx) * acc; f.vy += (dvy - f.vy) * acc;
    f.x += f.vx * dt; f.y += f.vy * dt;
    if (f.state !== 'enter') clampPos(f);
    const v = Math.hypot(f.vx, f.vy);
    if (f.faceLock <= 0 && !(f.react && f.react.kind === 'spin')) { if (f.vx > base * 0.14) f.face = 1; else if (f.vx < -base * 0.14) f.face = -1; }
    f.flip += (f.face - f.flip) * Math.min(1, dt * 6.5);
    const tilt = f.tr.V || f.tr.W || f.tr.J ? 0 : clamp(Math.atan2(f.vy, Math.abs(f.vx) + base * 0.3) * 0.85, -0.55, 0.55);
    // a fish pitching up or down arches its body into the climb
    f.arch += (clamp((tilt - f.tilt) * 1.6, -0.45, 0.45) - f.arch) * Math.min(1, dt * 6);
    f.tilt += (tilt - f.tilt) * Math.min(1, dt * 4);
    f.z += (f.tz - f.z) * Math.min(1, dt * 0.5);
    const sr = clamp(v / base, 0, 3);
    // the stroke: harder and quicker the faster it swims, speeds up or turns; small fish beat faster than big ones,
    // and even a fish holding still keeps sculling gently
    const accel = Math.hypot(f.vx - f.pvx, f.vy - f.pvy) / Math.max(dt, 1e-3) / (base * 5);
    f.pvx = f.vx; f.pvy = f.vy;
    const effort = clamp(0.2 + sr * 0.55 + accel * 0.6 + Math.abs(f.face - f.flip) * 0.3 + (f.boost > 1.6 ? 0.35 : 0), 0.18, 1.6);
    f.effort += (effort - f.effort) * Math.min(1, dt * 4);
    const kind = f.tr.V ? 3.4 : f.tr.J ? 1.3 : f.id === 'puffer' ? 2.6 : f.tr.E ? 0.75 : 1;
    f.wave += dt * TAU * kind * (0.5 + f.effort * 1.15) * clamp(Math.sqrt(9 / f.lenU), 0.6, 1.5);
    f.chew = Math.max(0, f.chew - dt * 1.3);
    f.sr = sr;
    // swimming through plants leans them gently aside, the way the fish is going
    if (sr > 0.35 && (f.brushT = (f.brushT || 0) - dt) <= 0) { f.brushT = 0.2; TankEnv.brush(sc, f.x, f.y, f.len * 0.4, 0.06 * Math.min(sr, 1.6), Math.sign(f.vx)); }
  }
  function settleFree(f) {
    f.free = false; f.above = false; f.hopY = undefined; f.vy *= 0.2; f.vx *= 0.5;
    clampPos(f);
    if (f.state !== 'enter') pickNext(f);
  }
  function leap(f) {
    const depth = Math.max(0, f.y - sc.surf), clear = Math.sqrt(2 * 30 * U * (depth + U * rand(4, 7)));
    f.free = true; f.freeT = 0; f.vy = -Math.max(U * rand(17, 22), clear); f.vx = f.face * U * rand(7, 11); f.above = false;
    splash(f.x, f.len * 0.8);
  }

  /* ================= Meeting one another ================= */
  const GAIN = { greet: 1.5, circle: 1.2, swimwith: 3, kiss: 4, dance: 5, tag: 2.5, boop: 2, flare: 0.3, puff: 0.5, shy: 0.4, ring: 3, clean: 3, lure: 1, escort: 3, huff: 0, twirl: 2.5 };
  const DUR = { greet: 2.4, circle: 3.8, swimwith: 7.5, kiss: 2.6, dance: 5.5, tag: 5.5, boop: 1.9, flare: 3, puff: 3.4, shy: 0.2, ring: 4.6, clean: 5.5, lure: 4.2, escort: 8, huff: 2.4, twirl: 2.8 };
  function chooseKind(a, b) {
    const v = bond(a.uid, b.uid), mates = mateOf(a.uid) === b.uid, same = a.id === b.id, A = a.tr, B = b.tr, o = [];
    // (a ruffled pair mostly huff at each other; one getting ruffled now and then)
    const rb = rubOf(a.uid, b.uid);
    if (rb >= RUFFLED) return Math.random() < 0.8 ? 'huff' : 'greet';
    if (rb >= 25) o.push(['huff', 2]);
    if (mates) o.push(['kiss', 3], ['dance', 2.5], ['swimwith', 3]);
    else if (v >= 80) o.push(['swimwith', 3], ['boop', 1.5], ['kiss', same ? 1 : 0.2], ['tag', A.P && B.P ? 2 : 0.5]);
    else if (v >= 50) o.push(['swimwith', 2.5], ['boop', 1.2], ['greet', 1]);
    if (A.T && (same || B.T) && v < 60) o.push(['flare', 4]);
    if (a.id === 'puffer' && b.len > a.len * 1.2 && v < 50) o.push(['puff', 4]);
    if (B.Y && v < 40) o.push(['shy', 3]);
    if (A.P && B.P) o.push(['tag', 3]); else if (A.P) o.push(['tag', 0.8]);
    if (a.id === 'dolphin') o.push(['ring', 3]);
    if (a.len < b.len * 0.55 && !A.T) o.push(['clean', b.len > a.len * 1.8 ? 2 : 0.5]);
    if (a.id === 'anglerfish' && b.len < a.len * 0.9) o.push(['lure', 4]);
    if (a.id === 'dragonfish' || b.id === 'dragonfish' || a.id === 'mermaid' || b.id === 'mermaid') o.push(['escort', 3]);
    if (same && A.S) o.push(['swimwith', 2]);
    if (a.id === 'penguin' || b.id === 'penguin') o.push(['tag', 2]);
    o.push(['greet', 2], ['circle', 1.1]);
    let sum = 0; for (const x of o) sum += x[1];
    let r = Math.random() * sum;
    for (const x of o) { r -= x[1]; if (r <= 0) return x[0]; }
    return 'greet';
  }
  const LEAD = f => (f.tr.P ? 2 : 0) + (f.tr.T ? 2 : 0) + (f.id === 'dolphin' || f.id === 'anglerfish' || f.id === 'puffer' ? 3 : 0) + (f.tr.C ? 1 : 0) + Math.random();
  function startInteraction(a, b, kind) {
    if (!kind && LEAD(b) > LEAD(a)) [a, b] = [b, a];
    kind = kind || chooseKind(a, b);
    if (kind === 'shy') { hideAway(b); met.set(bkey(a.uid, b.uid), T); addBond(a, b, GAIN.shy * aff(a, b), true); b.social = rand(8, 14); return; }
    const I = { kind, a, b, t: 0, dur: DUR[kind] * rand(0.9, 1.15), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2], dir: Math.sign(b.x - a.x) || 1, hT: 0 };
    for (const f of [a, b]) { if (f.int) endInt(f.int); f.state = 'social'; f.st = 0; f.int = I; f.poi = null; f.hide = 0; f.social = rand(9, 18); f.boost = 1; f.path = null; }
    a.tz = b.tz = (a.z + b.z) / 2;
    met.set(bkey(a.uid, b.uid), T);
    addBond(a, b, GAIN[kind] * aff(a, b), true);
    ints.push(I);
    ev('int:' + kind, a);
    return I;
  }
  function interact(I, dt) {
    const { a, b } = I;
    I.t += dt;
    if (a.int !== I || b.int !== I || a.leaving || b.leaving) { endInt(I); return; }
    const k = I.t / I.dur, gapK = { kiss: 0.42, flare: 0.8, puff: 0.75, huff: 0.95 }[I.kind] || 0.6;
    switch (I.kind) {
      case 'greet': case 'kiss': case 'flare': case 'puff': case 'huff': {
        const gap = (a.len + b.len) * gapK / 2;
        a.tx = I.mid[0] - I.dir * gap; a.ty = I.mid[1]; b.tx = I.mid[0] + I.dir * gap; b.ty = I.mid[1];
        a.face = I.dir; b.face = -I.dir; a.faceLock = b.faceLock = 0.3; a.boost = b.boost = 0.7;
        if (I.kind === 'greet' && !I.fx && k > 0.45) { I.fx = 1; TankEnv.bubble(sc, a.x + a.face * a.len * 0.45, a.y, U * 0.35, { z: a.z }); }
        if (I.kind === 'kiss' && !I.fx && k > 0.5) { I.fx = 1; heart((a.x + b.x) / 2, (a.y + b.y) / 2 - U * 1.5, 1); play('kiss'); }
        if (I.kind === 'flare') { a.flare = b.flare = 1; if (!I.fx && k > 0.3) { I.fx = 1; play('flare'); } }
        if (I.kind === 'huff') { a.flare = b.flare = 0.55; if (!I.fx && k > 0.35) { I.fx = 1; ruffle((a.x + b.x) / 2, Math.min(a.y - a.dh * 0.5, b.y - b.dh * 0.5) - U); play('huff'); } }
        if (I.kind === 'puff') { const p = a.id === 'puffer' ? a : b, q = p === a ? b : a; p.puff = Math.min(1, p.puff + dt * 2); if (k > 0.35) { q.face = Math.sign(q.x - p.x) || 1; } if (!I.fx && k > 0.3) { I.fx = 1; play('puff'); } }
        break;
      }
      case 'circle': case 'dance': case 'twirl': {
        const R = (a.len + b.len) * (I.kind === 'dance' ? 0.42 : I.kind === 'twirl' ? 0.36 : 0.55), w = I.kind === 'dance' ? 2.3 : I.kind === 'twirl' ? 3.6 : 1.6;
        if (I.kind === 'twirl') { I.mid[1] = Math.max(sc.swim.y0 + R, I.mid[1] - U * 0.8 * dt); if (Math.random() < dt * 9) sparkle(I.mid[0] + rand(-1, 1) * R, I.mid[1] + rand(-0.5, 0.5) * R, '#fff1c2', 1, 0.5); }
        if (I.kind === 'dance') I.mid[1] = Math.max(sc.swim.y0 + R, I.mid[1] - U * 1.3 * dt);
        const th = I.t * w;
        a.tx = I.mid[0] + Math.cos(th) * R; a.ty = I.mid[1] + Math.sin(th) * R * 0.5;
        b.tx = I.mid[0] - Math.cos(th) * R; b.ty = I.mid[1] - Math.sin(th) * R * 0.5;
        a.boost = b.boost = 1.4;
        if (I.kind === 'dance' && (I.hT -= dt) <= 0) { I.hT = 0.6; heart(I.mid[0], I.mid[1] - U * 2, 0.8); }
        break;
      }
      case 'swimwith': case 'escort': {
        const lead = I.kind === 'escort' && (b.id === 'dragonfish' || b.id === 'mermaid') ? b : a, fol = lead === a ? b : a;
        if (!I.goal || Math.hypot(lead.x - I.goal[0], lead.y - I.goal[1]) < lead.len) I.goal = spot(lead, lead.tr.zone === 'b' && !fol.tr.W ? 'm' : lead.tr.zone);
        lead.tx = I.goal[0]; lead.ty = I.goal[1]; lead.boost = 0.9;
        const side = I.side || (I.side = Math.random() < 0.5 ? 1 : -1);
        fol.tx = lead.x - lead.face * lead.len * 0.3; fol.ty = lead.y + side * (lead.dh + fol.dh) * 0.38; fol.boost = 1.4;
        fol.tz = lead.tz;
        if (mateOf(a.uid) === b.uid && (I.hT -= dt) <= 0) { I.hT = rand(1.4, 2.6); heart((a.x + b.x) / 2, Math.min(a.y, b.y) - U * 2, 0.6); }
        if (I.kind === 'escort' && Math.random() < dt * 6) { if (lead.id === 'mermaid') { if (Math.random() < 0.35) note(lead.x + lead.face * lead.len * 0.35, lead.y - lead.dh * 0.4); else TankEnv.bubble(sc, fol.x, fol.y, U * rand(0.15, 0.3), { z: fol.z }); } else ember(fol.x, fol.y, 1); }
        break;
      }
      case 'tag': {
        if (!I.swap && k > 0.5) I.swap = 1;
        const ch = I.swap ? b : a, run = I.swap ? a : b;
        if (!I.goal || Math.hypot(run.x - I.goal[0], run.y - I.goal[1]) < run.len) I.goal = spot(run, 'm');
        run.tx = I.goal[0]; run.ty = I.goal[1]; run.boost = 1.9;
        ch.tx = run.x; ch.ty = run.y; ch.boost = 1.85;
        if (Math.random() < dt * 8) TankEnv.bubble(sc, run.x - run.face * run.len * 0.5, run.y, U * rand(0.12, 0.3), { z: run.z });
        if (Math.hypot(ch.x - run.x, ch.y - run.y) < (ch.len + run.len) * 0.3 && I.t - (I.tagT || -9) > 1) { I.tagT = I.t; sparkle(run.x, run.y, '#ffffff', 3); play('boop'); }
        break;
      }
      case 'boop': {
        a.tx = b.x - Math.sign(b.x - a.x || 1) * b.len * 0.3; a.ty = b.y; a.boost = 1.6;
        b.tx = b.x; b.ty = b.y; b.boost = 0.4;
        if (!I.fx && Math.hypot(a.x - a.tx, a.y - a.ty) < a.len * 0.4) { I.fx = 1; b.wobble = 1; TankEnv.bubble(sc, b.x, b.y - b.hh, U * 0.35, { z: b.z }); play('boop'); }
        break;
      }
      case 'ring': {
        if (!I.fx && k > 0.15) { I.fx = 1; a.face = Math.sign(b.x - a.x) || 1; a.faceLock = 0.5; blowRing(a, b); }
        a.tx = a.x; a.ty = a.y; a.boost = 0.4;
        const R = I.ring;
        if (R) { b.tx = R.x + R.vx * 0.3; b.ty = R.y; b.boost = 1.6; if (!R.hit && Math.hypot(R.x - b.x, R.y - b.y) < R.r * 0.9) { R.hit = 1; sparkle(R.x, R.y, '#dff6ff', 6); play('ringpass'); } }
        break;
      }
      case 'clean': {
        b.tx = b.x; b.ty = b.y; b.boost = 0.25;
        a.tx = b.x + Math.sin(I.t * 1.2) * b.len * 0.32; a.ty = b.y + Math.sin(I.t * 2.3) * b.dh * 0.22; a.boost = 1;
        a.tz = Math.max(0, b.z - 0.05);
        if (Math.random() < dt * 3) sparkle(a.x + a.face * a.len * 0.4, a.y, 'rgba(255,255,255,0.7)', 1, 0.4);
        break;
      }
      case 'lure': {
        a.glow = 1; a.tx = a.x; a.ty = a.y; a.boost = 0.3;
        const lx = a.x + a.face * a.dw * 0.5, ly = a.y - a.dh * 0.42;
        b.tx = lx + a.face * b.len * 0.6; b.ty = ly; b.boost = 0.6;
        if (k > 0.78 && !I.fx) { I.fx = 1; a.gulp = 1; play('gulp', a.tier); flee(b, a.x, a.y, 1.1, 3); endInt(I); return; }
        break;
      }
    }
    if (I.t >= I.dur) endInt(I);
  }
  function endInt(I) {
    const i = ints.indexOf(I);
    if (i >= 0) ints.splice(i, 1);
    for (const f of [I.a, I.b]) if (f.int === I) { f.int = null; f.boost = 1; if (f.state === 'social') pickNext(f); }
    if (I.kind === 'flare') { const lose = I.a.len < I.b.len ? I.a : I.b, win = lose === I.a ? I.b : I.a; if (!lose.leaving) flee(lose, win.x, win.y, 1.3, 2.2); }
    if (I.kind === 'puff') { const q = I.a.id === 'puffer' ? I.b : I.a; if (!q.leaving) flee(q, q.x - q.face, q.y, 0.9, 1.8); }
    // (a huff over, both turn their backs and swim off their separate ways)
    if (I.kind === 'huff') { if (!I.a.leaving) flee(I.a, I.b.x, I.b.y, 1.1, 1.5); if (!I.b.leaving) flee(I.b, I.a.x, I.a.y, 1.1, 1.5); }
    // (a twirl ends with both spinning off, bright with it)
    if (I.kind === 'twirl') { for (const f of [I.a, I.b]) if (!f.leaving && !f.free && !f.react) { startReact(f, 'spin', f.x, f.y); f.react.dur = 0.9; } spawn({ kind: 'hello', x: I.mid[0], y: I.mid[1] - U * 2, t: 0, best: true }); }
  }
  /* Two of a kind, closest of all, become mates. */
  function celebrate(a, b) {
    for (let i = 0; i < 9; i++) setTimeout(() => { if (isOpen) heart((a.x + b.x) / 2 + rand(-1, 1) * U * 5, (a.y + b.y) / 2 - U * 2, 1.2); }, i * 140);
    play('mates');
    if (a.int) endInt(a.int);
    startInteraction(a, b, 'dance');
    if (!S.breedIntro) breedIntro(4200);
  }
  function socialTick(dt) {
    const n = fish.length, fed = sociable(satiety(here));
    for (let i = 0; i < n; i++) {
      const a = fish[i];
      if (a.leaving || a.state === 'enter') continue;
      a.social -= dt;
      for (let j = i + 1; j < n; j++) {
        const b = fish[j];
        if (b.leaving || b.state === 'enter') continue;
        const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y), R = (a.len + b.len) * 0.7;
        if (dx > R * 2.2 || dy > R * 2.2) continue;
        const d = Math.hypot(dx, dy), dz = Math.abs(a.z - b.z);
        if (d < R * 2.2 && dz < 0.5) addBond(a, b, 0.03 * dt * aff(a, b) * fed * BOND_PACE, true);
        if (d < R * 1.6 && dz < 0.45 && !a.int && !b.int) passing(a, b);
        if (d < R && dz < 0.4 && a.social <= 0 && b.social <= 0 && isFree(a) && isFree(b) && T - (met.get(bkey(a.uid, b.uid)) ?? -99) > 25 && Math.random() < 0.45) startInteraction(a, b);
      }
    }
  }

  /* ================= Moments =================
     So that how each fish feels, and whom it is among, shows without a tap:
     - passing close: friends glance round at each other with a bright little hello; fish that ruffle each
       other turn their backs with a harrumph and swim off their separate ways;
     - every few seconds one fish (never the same one twice running) gets up to something that suits how
       it is: a happy one has a burst of zoomies or a twirl, plays with the scenery (a moss ball, the
       bubbles, an arch, the decorations) or swims off to find a friend for a game; one with friends about
       leads them in a little parade; a ruffled one keeps to the far side from the one that ruffles it, or
       the two stare each other down and turn away; a contented one potters about; a gloomy one mopes low
       in a corner with a sigh; and when the tank is hungry, fish come up and mouth at the surface. */
  const passed = new Map();
  let momentT = 3;
  // (what happened, for tests and the console: Tank._debug.events)
  const evlog = { on: false, list: [] };
  const ev = (k, f) => { if (evlog.on) evlog.list.push([+T.toFixed(1), k, f ? f.id : '']); };
  function passing(a, b) {
    const key = bkey(a.uid, b.uid);
    if (T - (passed.get(key) ?? -99) < 14) return;
    if (rubOf(a.uid, b.uid) >= 25) {
      if (!isFree(a) && !isFree(b)) return;
      passed.set(key, T);
      if (Math.random() > 0.7) return;
      for (const [f, o] of [[a, b], [b, a]]) {
        if (!isFree(f)) continue;
        const dir = Math.sign(f.x - o.x) || 1;
        go(f, 'wander', rand(1.3, 1.9), clamp(f.x + dir * f.len * 2.6, sc.swim.x0 + f.len, sc.swim.x1 - f.len), f.y + rand(-0.3, 0.3) * f.len, 1.6);
        f.face = dir; f.faceLock = 1.2; f.flare = 0.5;
        TankEnv.bubble(sc, f.x - dir * f.len * 0.1, f.y - f.hh * 0.3, U * 0.3, { z: f.z });
      }
      spawn({ kind: 'ruffle', x: (a.x + b.x) / 2, y: Math.min(a.y - a.dh * 0.5, b.y - b.dh * 0.5) - U * 0.5, s: 0.7, ph: rand(0, TAU), t: 0 });
      ev('snub', a);
      return;
    }
    const v = bond(a.uid, b.uid);
    if (v < 50 || mateOf(a.uid) === b.uid || !isFree(a) || !isFree(b)) return;
    passed.set(key, T);
    if (Math.random() > 0.6) return;
    for (const [f, o] of [[a, b], [b, a]]) { f.face = Math.sign(o.x - f.x) || f.face; f.faceLock = 0.9; f.wobble = Math.max(f.wobble, 0.5); }
    spawn({ kind: 'hello', x: (a.x + b.x) / 2, y: Math.min(a.y - a.dh * 0.4, b.y - b.dh * 0.4) - U, t: 0, best: v >= 80 });
    ev('hello', a);
  }
  function moments(dt) {
    if (!sc || view !== 'tank' || (momentT -= dt) > 0) return;
    momentT = rand(4.5, 8) * clamp(Math.sqrt(6 / Math.max(1, fish.length)), 0.55, 1.4);
    const free = fish.filter(f => isFree(f) && f !== sel && f.alpha > 0.8 && !f.grow && T - (f.featT ?? -99) > 16);
    if (!free.length) return;
    const f = pick(free), md = moodOf(f.rec), mult = md.mult, sat = satiety(here), opts = [];
    const add = (w, fn) => { if (w > 0) opts.push([w, fn]); };
    const fb = bondsOf(f.uid).filter(b => b.v >= 50 && b.v <= 100 && mateOf(f.uid) !== b.uid && byUid(b.uid)), friends = fb.map(b => byUid(b.uid)).filter(g => !g.leaving && !g.free);
    const rivals = md.rivals.map(byUid).filter(g => g && !g.leaving);
    // (a best friend first, most often)
    if (friends.length) add(mult >= 1 ? 3 : 1.2, () => playDate(f, fb[0].v >= 80 || Math.random() < 0.5 ? friends[0] : pick(friends)));
    // (a parade only with friends close enough to fall in)
    const pals = friends.filter(g => isFree(g) && Math.abs(g.x - f.x) < sc.iw * 0.4 && Math.abs(g.y - f.y) < sc.ih * 0.45);
    if (pals.length >= 1 && mult >= 1) add(pals.length >= 2 ? 2 : 0.8, () => parade(f, pals));
    if (rivals.length) add(2.6, () => keepAway(f, pick(rivals)));
    add(mult >= 1.35 ? 3.2 : mult >= 1.1 ? 1.2 : 0, () => zoomies(f));
    add(mult >= 1 ? 2.4 : 0.8, () => playScenery(f));
    add(mult < 1 ? 2.8 : 0, () => mope(f));
    add(sat < 0.3 && !f.tr.W ? 3 : 0, () => beg(f));
    if (!opts.length) return;
    let sum = 0; for (const o of opts) sum += o[0];
    let r = Math.random() * sum;
    for (const o of opts) { r -= o[0]; if (r <= 0) { o[1](); break; } }
    f.featT = T;
    ev('moment:' + f.state + (f.wantKind ? ':' + f.wantKind : ''), f);
  }
  // off to find a friend for a game: tag for the playful, a twirl, a boop or a swim together
  function playDate(f, g) {
    const both = (f.tr.P ? 1 : 0) + (g.tr.P ? 1 : 0);
    f.wantKind = pick(both ? ['tag', 'twirl', 'twirl', 'boop'] : ['twirl', 'boop', 'swimwith', 'swimwith']);
    f.with = g; go(f, 'seek', 9, g.x, g.y, 1.8);
    // (the friend notices, turns and waits for it)
    if (isFree(g)) { go(g, 'idle', 3, g.x, g.y); g.face = Math.sign(f.x - g.x) || g.face; g.faceLock = 2; g.featT = T; }
  }
  // a little parade: the fish leads its friends across the tank, nose to tail
  function parade(f, pals) {
    const s = sc.swim, dir = f.x < (s.x0 + s.x1) / 2 ? 1 : -1, P = [];
    for (let i = 1; i <= 5; i++) {
      const x = lerp(f.x, dir > 0 ? s.x1 - f.len * 1.2 : s.x0 + f.len * 1.2, i / 5), top = s.y0 + f.hh * 2, bot = floorAt(x) - f.hh * 2.5;
      P.push([x, lerp(top, bot, 0.45 + 0.28 * Math.sin(i * 1.9 + f.uid))]);
    }
    // it waits a moment, facing them, for its friends to fall in behind, then sets off (see pickNext)
    go(f, 'idle', 1.3, f.x, f.y); f.face = dir; f.faceLock = 1.3; f.paradeP = P;
    let ahead = f;
    for (const g of pals.slice(0, 3)) { g.lead = ahead; go(g, 'follow', 12, ahead.x, ahead.y, 1.5); g.featT = T; ahead = g; }
    spawn({ kind: 'hello', x: f.x, y: f.y - f.dh * 0.6 - U, t: 0, best: true });
  }
  // a ruffled fish: the two stare each other down and turn away, or it keeps to the far side
  function keepAway(f, r) {
    const near2 = Math.abs(f.x - r.x) < sc.iw * 0.45 && isFree(r);
    if (near2 && Math.random() < 0.45) {
      for (const [a, b] of [[f, r], [r, f]]) { go(a, 'look', 1.6, a.x, a.y, 0.3); a.face = Math.sign(b.x - a.x) || a.face; a.faceLock = 1.6; startReact(a, 'flare', a.x, a.y); a.react.dur = 1.4; }
      spawn({ kind: 'ruffle', x: (f.x + r.x) / 2, y: Math.min(f.y, r.y) - Math.max(f.dh, r.dh) * 0.6 - U, s: 0.85, ph: rand(0, TAU), t: 0 });
      play('huff');
      setTimeout(() => { if (!isOpen) return; for (const [a, b] of [[f, r], [r, f]]) if (!a.leaving && a.state === 'look') flee(a, b.x, b.y, 1.2, 1.6); }, 1500);
      return;
    }
    const left = r.x > (sc.swim.x0 + sc.swim.x1) / 2, x = left ? rand(sc.swim.x0 + f.len, sc.swim.x0 + sc.iw * 0.3) : rand(sc.swim.x1 - sc.iw * 0.3, sc.swim.x1 - f.len);
    go(f, 'wander', rand(5, 8), x, clamp(f.y + rand(-1, 1) * f.len, sc.swim.y0 + f.hh, floorAt(x) - f.hh), 1.25);
    f.face = left ? -1 : 1; f.faceLock = 1;
    TankEnv.bubble(sc, f.x, f.y - f.hh * 0.4, U * 0.32, { z: f.z });
  }
  // happiness bubbling over: a lap of the tank, a loop-the-loop, or a twirl and a hop
  function zoomies(f) {
    spawn({ kind: 'hello', x: f.x, y: f.y - f.dh * 0.5 - U, t: 0, best: false });
    const k = Math.random();
    if (!f.tr.V && !f.tr.J && !f.tr.W && (LAPS.has(f.id) || f.tr.P ? k < 0.55 : k < 0.3)) { f.trail = 2.5; lap(f, 2.3); return; }
    if (!f.tr.V && !f.tr.J && !f.tr.W && k < 0.7) { startReact(f, 'loop', f.x, f.y); return; }
    startReact(f, 'spin', f.x, f.y); f.react.dur = 1.2; f.trail = 1;
    go(f, 'wander', 2, clamp(f.x + f.face * f.len * 1.5, sc.swim.x0 + f.len, sc.swim.x1 - f.len), Math.max(sc.swim.y0 + f.hh, f.y - f.len * 0.9), 1.7);
  }
  // playing with the tank itself: a moss ball to nudge along, the bubbles to ride, an arch to swim through,
  // a decoration to look at, a plant to nibble
  function playScenery(f) {
    const tr = f.tr, opts = [];
    for (const p of sc.pois) {
      const w = { ride: tr.P ? 2 : 1, through: 1.6, ring: tr.P ? 1.5 : 0.6, gather: 1.1, glow: tr.G ? 2 : 0.8, nibble: tr.F ? 1.5 : 0.6, nap: tr.spd < 0.7 ? 0.8 : 0.2, perch: tr.V ? 2 : 0, anemone: f.id === 'clownfish' ? 3 : 0 }[p.kind] || 0;
      if (w > 0 && !(tr.W && p.kind !== 'nibble') && !(tr.J && !['gather', 'glow'].includes(p.kind))) opts.push([w, () => visit(f, p)]);
    }
    if (sc.balls && !tr.V && !tr.J && !tr.W) opts.push([tr.P ? 2.5 : 1.4, () => { const b = pick(sc.balls); f.poi = { kind: 'ball', ball: b }; go(f, 'poi', rand(6, 10), b.x, floorAt(b.x) - b.r); }]);
    if (tr.F || tr.W || !opts.length) opts.push([1, () => { const [x] = spot(f); go(f, 'forage', rand(6, 10), x, floorAt(x) - f.hh); }]);
    let sum = 0; for (const o of opts) sum += o[0];
    let r = Math.random() * sum;
    for (const o of opts) { r -= o[0]; if (r <= 0) { o[1](); f.boost = Math.max(f.boost, 1.2); return; } }
  }
  // a gloomy fish drifts low into a corner, faces the glass and sighs
  function mope(f) {
    const left = f.x < (sc.swim.x0 + sc.swim.x1) / 2, x = left ? sc.swim.x0 + f.len * rand(0.8, 2) : sc.swim.x1 - f.len * rand(0.8, 2);
    go(f, 'look', rand(4.5, 6.5), x, floorAt(x) - f.hh * rand(1.1, 1.8), 0.5);
    f.face = left ? -1 : 1; f.faceLock = 4;
    setTimeout(() => { if (isOpen && !f.leaving && f.state === 'look') TankEnv.bubble(sc, f.x + f.face * f.len * 0.45, f.y - f.hh * 0.3, U * 0.5, { z: f.z }); }, 1800);
  }
  // a hungry tank: up to the surface to mouth at it, where food comes from
  function beg(f) {
    go(f, 'surface', rand(5, 7), clamp(f.x + rand(-1.5, 1.5) * f.len, sc.swim.x0 + f.len, sc.swim.x1 - f.len), sc.surf + f.hh * 0.7, Math.max(1.6, 1.8 / f.tr.spd));
    f.beg = true; f.begT = 0.4;
  }

  /* ================= Touch ================= */
  const RDUR = { dart: 1, leap: 3, flash: 0.9, gulp: 1, nuzzle: 4, hop: 1.1, glow: 2.6, wiggle: 1.3, glide: 2.8, flare: 2, bury: 5, curl: 2, spin: 1.3, puff: 4, squirt: 1.2, bubble: 4.5, blush: 2.4, penguin: 3, loop: 2.4, ember: 2.4, pulse: 2.2, ink: 1.4, zap: 1.6, sing: 4.2 };
  function reactTo(f, x, y) {
    f.taps = f.taps.filter(t => T - t < 4);
    f.taps.push(T);
    if (f.int) endInt(f.int);
    if (f.free) return;
    if (f.taps.length >= 4 && !f.tr.P && f.tr.react !== 'puff') { f.taps = []; f.react = null; hideAway(f); play('shy'); badge('shy', { id: f.id }); return; }
    startReact(f, f.tr.react, x, y);
    play('fish', f.tr.react, f.tier);
    const m = mateOf(f.uid), mf = m !== undefined && byUid(m);
    if (mf && isFree(mf)) { mf.with = f; go(mf, 'seek', 7, f.x, f.y, 1.5); }
    if (f.tr.S && ['dart', 'flash'].includes(f.tr.react)) for (const o of fish) if (o !== f && o.id === f.id && Math.hypot(o.x - f.x, o.y - f.y) < f.len * 5 && isFree(o)) startReact(o, f.tr.react, x, y);
  }
  function startReact(f, kind, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) { x = f.x; y = f.y; }
    f.react = { kind, t: 0, dur: RDUR[kind] || 1.4, x, y };
    switch (kind) {
      case 'dart': flee(f, x, y, 0.9, 2.8); f.react.dur = 1; break;
      case 'leap': go(f, 'surface', 3, f.x + f.face * f.len, sc.surf + f.hh, 1.9); f.wantLeap = true; break;
      case 'flash': f.flash = 1; f.face = -f.face; f.faceLock = 0.7; sparkle(f.x, f.y, '#ffffff', 3); break;
      case 'gulp': f.gulp = 1; setTimeout(() => { if (!f.leaving) TankEnv.bubble(sc, f.x + f.face * f.len * 0.5, f.y - f.hh * 0.3, U * 0.5, { z: f.z }); }, 300); break;
      case 'nuzzle': go(f, 'nuzzle', 3.6, clamp(x, sc.swim.x0, sc.swim.x1), clamp(y, sc.swim.y0, floorAt(x) - f.hh), 1.4); f.tz = 0.02; f.nuzzled = false; break;
      case 'hop': f.free = true; f.freeT = 0; f.vy = -U * 13; f.vx = f.face * U * 4; f.above = f.y < sc.surf; f.hopY = f.y; puffSand(f.x, floorAt(f.x), 1); break;
      case 'glow': f.glow = 1; break;
      case 'wiggle': f.wobble = 1; TankEnv.bubble(sc, f.x, f.y - f.hh, U * 0.3, { z: f.z }); break;
      case 'glide': { f.lc = [f.x + f.face * f.len * 0.8, f.y - f.len * 0.2]; f.lr = f.len * 0.9; go(f, 'loop', 2.8, f.x, f.y, 0.9); f.glidePrev = true; break; }
      case 'flare': f.flare = 1; break;
      case 'bury': go(f, 'idle', 5, f.x, floorAt(f.x)); f.bury = 1; puffSand(f.x, floorAt(f.x), 1.6); break;
      case 'curl': f.wobble = 1; break;
      case 'spin': sparkle(f.x, f.y, '#ffe6ff', 4); break;
      case 'puff': f.puff = 1; f.react.dur = 3 + f.taps.length; break;
      case 'squirt': squirt(f); break;
      case 'bubble': f.cocoon = 1; go(f, 'idle', 4.5, f.x, f.y); break;
      case 'blush': f.blush = 1; heart(f.x, f.y - f.dh * 0.6, 0.7); setTimeout(() => isOpen && !f.leaving && heart(f.x, f.y - f.dh * 0.7, 0.6), 400); break;
      case 'penguin': f.trail = 3; lap(f, 2.7); break;
      case 'loop': f.lc = [f.x + f.face * f.len * 0.3, f.y - f.len * 1.05]; f.lr = f.len * 1.05; f.trail = 2.5; go(f, 'loop', 2.2, f.x, f.y, 2.2); break;
      case 'ember': f.glow = 1; ember(f.x, f.y, 18); for (const o of fish) if (o !== f && isFree(o) && Math.hypot(o.x - f.x, o.y - f.y) < U * 30 && Math.random() < 0.6) startInteraction(f, o, 'escort'); break;
      // a jellyfish (or sea angel) flushes with light and pulses itself up and away
      case 'pulse': f.glow = 1; go(f, 'wander', 2.2, clamp(f.x + rand(-0.6, 0.6) * f.len, sc.swim.x0 + f.len, sc.swim.x1 - f.len), Math.max(sc.swim.y0 + f.hh, f.y - f.len * 1.6), 2); break;
      // an octopus or cuttlefish leaves a cloud of ink where it was, and is gone
      case 'ink': inkCloud(f.x - f.face * f.len * 0.2, f.y); flee(f, x, y, 1.2, 3.2); break;
      // the electric eel lights up and crackles, and every fish near it scatters
      case 'zap':
        f.glow = 1; bolts(f);
        for (const o of fish) if (o !== f && !o.leaving && !o.free && Math.hypot(o.x - f.x, o.y - f.y) < U * 26) { o.flash = 1; flee(o, f.x, f.y, rand(0.8, 1.2), 2.8); }
        break;
      // the mermaid sings: notes rise around her, and the fish nearby come to listen
      case 'sing':
        f.glow = 1; go(f, 'idle', 4, f.x, f.y);
        for (let i = 0; i < 6; i++) setTimeout(() => { if (isOpen && !f.leaving) note(f.x + f.flip * f.len * 0.35, f.y - f.dh * 0.4); }, i * 520);
        for (const o of fish) if (o !== f && isFree(o) && !o.tr.W && Math.hypot(o.x - f.x, o.y - f.y) < U * 45) { const a = rand(0, TAU); go(o, 'gather', rand(4, 6), clamp(f.x + Math.cos(a) * f.len * 0.9, sc.swim.x0 + o.len, sc.swim.x1 - o.len), clamp(f.y + Math.sin(a) * f.len * 0.5, sc.swim.y0 + o.hh, floorAt(f.x) - o.hh), 1.2); o.face = Math.sign(f.x - o.x) || o.face; o.faceLock = 2; }
        if (Math.random() < 0.5) heart(f.x, f.y - f.dh * 0.7, 0.7);
        break;
    }
  }
  function endReact(f) {
    const k = f.react.kind;
    f.react = null;
    if (k === 'bury') f.bury = 0;
    if (k === 'bubble') f.cocoon = 0;
  }
  function squirt(f) {
    const mx = f.x + f.face * f.len * 0.5, my = f.y - f.hh * 0.3, tg = sc.target;
    const tx = tg ? tg.x : mx + f.face * U * 6, ty = tg ? tg.y : sc.surf - U * 4;
    parts.push({ kind: 'jet', x: mx, y: my, tx, ty, t: 0 });
    play('squirt');
    if (tg && Math.abs(tg.x - mx) < U * 14) setTimeout(() => { TankEnv.shoo(sc); ripple(tx, sc.surf, 0.8); play('flutter'); }, 350);
  }
  function blowRing(f, to) {
    const dir = f.face, R = { kind: 'ring', x: f.x + dir * f.len * 0.6, y: f.y - f.hh * 0.2, vx: dir * U * 9, vy: -U * 1.5, r: U * 1.2, t: 0, life: 4 };
    parts.push(R);
    if (f.int) f.int.ring = R;
    if (!sc.rings) sc.rings = [];
    play('ring');
    void to;
  }

  /* ================= Feeding ================= */
  /* Each tank has its own short feeding cooldown (S.feedAt, tank by tank, by the clock), so you can go
     round every tank and feed them one after another, but not shake the tub over one tank again and
     again. If you feed some tanks and go back to fishing while another could still do with a meal,
     game.js shows a little bowl by the Aquarium button a few seconds later (feedReady), once. */
  const FEED_MS = 30000, FEED_NUDGE_MS = 5000;
  let feedWatch = false, closedAt = 0;
  const feedAtOf = t => { const m = S && S.feedAt; return m && typeof m === 'object' ? +m[t] || 0 : 0; };
  const feedLeft = (t = here) => (S ? Math.max(0, FEED_MS - (Date.now() - feedAtOf(t))) : 0);
  function feedReady() {
    if (!S || !api || isOpen || GV || !feedWatch || Date.now() - closedAt < FEED_NUDGE_MS) return 0;
    feedWatch = false;
    return tanks().filter(t => fishIn(t).length && satiety(t) < 0.92).length;
  }
  // the Feed button's cooling bar, for the tank in view
  function renderCool() {
    const k = 1 - feedLeft() / FEED_MS, fb = $('#tank-feed');
    fb.style.setProperty('--cool', k.toFixed(3));
    fb.classList.toggle('cooling', k < 1);
  }
  // flake food in its usual mix of colours, each with a paler edge
  const FLAKE = [['#e2563a', '#f6a088'], ['#f0913a', '#ffc98a'], ['#f2c65a', '#fff0b0'], ['#86b34a', '#c8e890'], ['#b97a42', '#e8c090']];
  let rateT = 0;
  function feed() {
    if (!isOpen || view !== 'tank') return;
    // a friend's fish: only for a signed-in visitor, once a while for each tank, and the friend is told
    if (GV) {
      const ok = GV.hooks.canFeed(here);
      if (!ok.ok) { play('deny'); visitNote(ok.why); return; }
    }
    if (feedLeft() > 0) { play('deny'); return; }
    if (!fedRecently(here)) badge('meal');
    tickLilies(Date.now(), here);
    tickRubs();
    if (!S.feedAt || typeof S.feedAt !== 'object') S.feedAt = {};
    S.feedAt[here] = S.fedAt[here] = Date.now(); feedWatch = !GV; dirty = true;
    if (GV) { const t = here; GV.hooks.onFeed(t).then(ok => { if (GV) visitNote(ok ? 'fed' : 'unsent', t); }); }
    renderCool();
    renderRate(); tabSig = ''; renderTabs();
    const n = Math.min(24, 7 + Math.ceil(fish.length / 2.4));
    const cx = sc.ell ? sc.ell.cx + rand(-0.3, 0.3) * sc.ell.rx : lerp(sc.swim.x0, sc.swim.x1, rand(0.3, 0.7));
    const spread = Math.min((sc.ell ? sc.ell.rx * 0.75 : sc.iw * 0.22), U * 16);
    // sprinkled from above: flakes settle on the surface and float a while before tumbling down;
    // a few pellets plunk straight in and sink for the bottom-dwellers
    for (let i = 0; i < n; i++) {
      const pellet = Math.random() < 0.22, c = pick(FLAKE);
      parts.push({
        kind: 'flake', pellet, air: true, x: cx + rand(-1, 1) * spread, y: sc.surf - U * rand(2, 7), vy: U * rand(2, 5),
        ph: rand(0, TAU), rot: rand(0, TAU), spin: rand(0, TAU), spinR: rand(1.6, 3.4) * (Math.random() < 0.5 ? -1 : 1),
        col: pellet ? '#a8642c' : c[0], edge: pellet ? '#e0a060' : c[1], s: pellet ? rand(0.45, 0.65) : rand(0.75, 1.3),
        shape: Array.from({ length: 7 }, () => rand(0.5, 1)), float: pellet ? 0 : rand(1.2, 4.5), bites: !pellet && Math.random() < 0.4 ? 2 : 1,
        t: 0, delay: i * 0.045,
      });
    }
    play('flakes');
    for (const f of fish) {
      if (f.leaving || f.free) continue;
      if (f.int) endInt(f.int);
      f.eatDelay = rand(0.2, 1.5) / (f.tr.F || f.tr.C ? 1.7 : 1);
      go(f, 'eat', 16, f.x, f.y);
    }
    renderBar();
  }
  /* Where a fish's mouth is, as drawn. */
  function mouthOf(f) {
    const zs = 1 - f.z * 0.2, r = f.dw * 0.46 * zs, sg = f.flip < 0 ? -1 : 1;
    return [f.x + Math.cos(f.tilt) * r * sg, f.y + Math.sin(f.tilt) * r + f.dh * 0.04 * zs];
  }
  /* Feeding: each fish picks a morsel (bottom-dwellers wait for food to sink to them), noses up to it, and
     snaps it up: the morsel is sucked into its mouth, crumbs drift away, and it chews. A big flake can take
     two bites. */
  function eatTick(f, dt) {
    if (f.eatDelay > 0) { f.eatDelay -= dt; f.tx = f.x; f.ty = f.y; return; }
    const low = f.tr.W || f.tr.zone === 'b', deep = lerp(sc.surf, floorAt(f.x), 0.45);
    let best = null, bd = Infinity, any = false;
    for (const p of parts) {
      if (p.kind !== 'flake' || p.gone || p.suck || p.air || p.t <= p.delay) continue;
      any = true;
      if (p.claim && p.claim !== f && !p.claim.leaving && p.claim.state === 'eat') continue;
      if (low && !p.rest && p.y < deep) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y) * (f.tr.zone === 't' && p.float > 0 ? 0.6 : 1);
      if (d < bd) { bd = d; best = p; }
    }
    if ((!any && !parts.some(p => p.kind === 'flake' && (p.air || p.suck))) || f.st > f.dur) { pickNext(f); return; }
    if (!best) { f.tx = f.x + Math.sin(T + f.uid) * f.len * 0.2; f.ty = f.y; f.boost = 0.5; return; }
    if (bd < f.len * 3) best.claim = f;
    const dir = Math.sign(best.x - f.x) || f.face;
    f.face = dir; f.faceLock = 0.2;
    f.tx = best.x - dir * f.dw * 0.42; f.ty = clamp(best.y, sc.surf + f.hh * 0.95, floorAt(f.x) - f.hh * 0.5); f.boost = 1.25;
    const [mx, my] = mouthOf(f);
    if (Math.abs(f.flip) > 0.7 && Math.hypot(best.x - mx, best.y - my) < Math.max(f.len * 0.32, f.hh * 1.15, U * 2)) {
      // the snap: a quick lunge, and the morsel is drawn in
      best.suck = { f, k: 0, x0: best.x, y0: best.y };
      f.gulp = 1; f.boost = 2; f.effort = Math.max(f.effort, 1.2);
      if (best.y < sc.surf + U * 1.2) ripple(best.x, sc.surf, 0.45);
    }
  }
  function swallowed(p) {
    const f = p.suck.f, [mx, my] = mouthOf(f);
    f.chew = 1;
    for (let i = 0; i < 5; i++) spawn({ kind: 'crumb', x: mx + rand(-1, 1) * U * 0.5, y: my + rand(-1, 1) * U * 0.4, vx: rand(-1, 1) * U * 1.6 - (f.flip < 0 ? -1 : 1) * U * 0.6, vy: rand(-0.6, 0.8) * U, col: i % 2 ? p.col : p.edge, t: 0, life: rand(0.8, 1.5), s: rand(0.28, 0.55) });
    if (Math.random() < 0.6) TankEnv.bubble(sc, mx, my - U * 0.3, U * rand(0.15, 0.3), { z: f.z });
    if (T - eatSnd > 0.1) { eatSnd = T; play('gulp', f.tier); }
    if (p.bites > 1) {
      // a big flake: one bite, and the rest is knocked a little away, smaller
      p.bites -= 1; p.s *= 0.62; p.suck = null; p.claim = f;
      p.x = p.suck0x + (f.flip < 0 ? -1 : 1) * U * 0.9; p.y = p.suck0y + U * 0.3; p.vy = 0;
      return false;
    }
    for (const o of fish) if (o !== f && o.state === 'eat' && Math.hypot(o.x - f.x, o.y - f.y) < (f.len + o.len)) addBond(f, o, 0.5 * aff(f, o), true);
    return true;
  }
  let eatSnd = 0;

  /* ================= Moonpearls in the tank =================
     Pearls come to rest on the strip of sand nearest the glass, in front of every rock, plant and wreck,
     so none is ever hidden: up to three loose rows, each pearl taking a clear spot near where it fell.
     Bigger pearls are worth more. */
  const pearlR = d => U * clamp(1.15 + Math.log10(d.v + 1) * 0.45, 1.2, 2.55);
  // the sand nearest the glass at x, as [back edge, front edge]
  function bedBand(x) {
    const back = floorAt(x);
    let front = sc.iy1 - U * 2;
    if (sc.bowl) { const B = sc.bowl, dx = x - B.cx; front = Math.min(B.base - U * 1.6, B.cy + Math.sqrt(Math.max(0, B.R * B.R - dx * dx)) * 0.97 - U * 1.6); }
    return [back, Math.max(back + U, front)];
  }
  // how far across the sand pearls may lie (in the bowl, only where its gravel is deep enough)
  function bedX() {
    if (sc._bedX) return sc._bedX;
    let x0 = sc.ix0 + U * 3, x1 = sc.ix1 - U * 3;
    if (sc.bowl) {
      const ok = x => { const [b0, b1] = bedBand(x); return b1 - b0 > U * 3.2; };
      while (x0 < sc.bowl.cx && !ok(x0)) x0 += U * 0.5;
      while (x1 > sc.bowl.cx && !ok(x1)) x1 -= U * 0.5;
    }
    return (sc._bedX = [x0, x1]);
  }
  function restY(x, row, r) {
    const [b0, b1] = bedBand(x);
    return Math.max(b0 + r * 0.45, b1 - r * 1.05 - row * U * 1.8);
  }
  function restPos(d) {
    const [X0, X1] = bedX(), x = clamp(sc.ix0 + d.x * sc.iw, X0, X1), r = pearlR(d);
    return { x, y: restY(x, d.row || 0, r), r };
  }
  /* Find a pearl a clear spot near where it fell, nearest first, front row first. */
  function place(d) {
    const [X0, X1] = bedX(), r = pearlR(d), x0 = clamp(sc.ix0 + d.x * sc.iw, X0, X1), step = Math.max(2, U * 0.5);
    const others = drops.filter(q => q !== d).map(restPos);
    for (let k = 0; k < 200; k++) {
      const x = x0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
      if (x < X0 || x > X1) continue;
      for (let row = 0; row < 3; row++) {
        const y = restY(x, row, r);
        if (others.every(o => Math.hypot(o.x - x, o.y - y) > (o.r + r) * 1.06)) { d.x = (x - sc.ix0) / sc.iw; d.row = row; return; }
      }
    }
    d.x = (x0 - sc.ix0) / sc.iw; d.row = Math.floor(rand(0, 3));
  }
  /* ---------- laying a pearl ----------
     A fish with a pearl ready swims down to a clear bit of sand, gives a happy little shimmy as a light
     gathers beneath it, lets the pearl go (it drops the last few inches and lands with a gleam), and is off
     with a twirl and a hop, glad of it; a curious tankmate often comes over to see. Jellies and the like
     let theirs go where they drift. While you watch, fish lay a little more often, in smaller pearls. */
  // (a fish can break off pottering, looking about or heading to a friend to lay; not a meal or a game)
  const canLay = f => !f.leaving && !f.react && !f.free && !f.int && ['wander', 'idle', 'forage', 'poi', 'surface', 'look', 'seek', 'gather'].includes(f.state);
  function startLay(f) {
    if (!sc || !canLay(f)) return false;
    const drift = f.tr.J || f.tr.V, lo = sc.swim.x0 + f.len, hi = sc.swim.x1 - f.len;
    // the lowest open stretch of sand within a short swim (not the top of a rock or a root), ahead by preference
    let x = f.x, best = -Infinity;
    if (!drift) for (let i = 0; i < 9; i++) {
      const cx = clamp(f.x + f.face * f.len * (i - 2) * 0.7, lo, hi), sc2 = floorAt(cx) - Math.abs(cx - f.x) * 0.08;
      if (sc2 > best) { best = sc2; x = cx; }
    }
    const y = drift ? f.y : floorAt(x) - f.hh - U * rand(0.5, 1);
    f.lay = { ph: 'go', t: 0 }; f.layWait = 0;
    f.poi = null; f.path = null; f.with = null; f.hide = 0;
    // (it comes to the front, so the pearl lands where you can see it)
    if (!drift) f.tz = rand(0.04, 0.14);
    go(f, 'lay', 5, x, y, drift ? 1 : Math.max(2.6, 2.2 / f.tr.spd));
    return true;
  }
  function layTick(f, dt) {
    const L = f.lay;
    if (!L) { pickNext(f); return; }
    L.t += dt;
    if (L.ph === 'go') {
      if (near(f, Math.max(f.len * 0.45, U * 1.5)) || f.st > f.dur) { L.ph = 'shimmy'; L.t = 0; f.tx = f.x; f.ty = f.y; f.face = f.flip < 0 ? -1 : 1; f.faceLock = 1.3; }
    } else if (L.ph === 'shimmy') {
      f.boost = 0.35; f.wobble = Math.max(f.wobble, 0.9); f.glow = Math.max(f.glow, 0.2 + 0.5 * Math.min(1, L.t / 0.9));
      if (Math.random() < dt * 7) TankEnv.bubble(sc, f.x + rand(-0.3, 0.3) * f.len, f.y - f.hh * 0.4, U * rand(0.1, 0.22), { z: f.z });
      if (Math.random() < dt * 10) sparkle(f.x + rand(-0.25, 0.25) * f.len, f.y + f.hh * 0.6, RARITIES[f.sp.rarity].color, 1, 0.45);
      if (L.t > 0.95) { L.ph = 'joy'; L.t = 0; layDrop(f); }
    } else if (L.t > 1.6 || f.st > f.dur) { f.lay = null; pickNext(f); }
  }
  function layDrop(f) {
    layQueue.delete(f.uid);
    f.pearlAt = nextPearlAt(f.sp.rarity, 0.4, 0.8);
    const v = Math.floor(S.acc[f.uid] || 0);
    if (v < 1) return;
    S.acc[f.uid] -= v;
    const x = f.x - f.flip * f.len * 0.04, y = f.y + f.hh * 0.62, d = addDrop(clamp((x - sc.ix0) / sc.iw, 0.04, 0.96), v, f.sp.rarity, f.uid);
    if (!d) return;
    falling.set(d.k, { x0: x, y0: y, y, vy: U * 1.5, bounce: 0, laid: true });
    f.gulp = 1;
    sparkle(f.x, y, RARITIES[f.sp.rarity].color, 5, 0.9);
    play('pearlLay', f.tier);
    ev('lay', f);
    // (a new pearl on the sand is news on its tank's tab at once)
    renderTabs();
    // off it goes, glad of it: a twirl and a little hop up and away
    startReact(f, 'spin', f.x, f.y); f.react.dur = 1.1;
    go(f, 'lay', 1.8, clamp(f.x + f.face * f.len * 1.3, sc.swim.x0 + f.len, sc.swim.x1 - f.len), Math.max(sc.swim.y0 + f.hh, f.y - f.len * 1.2), 1.8);
    if (f.tr.P || moodOf(f.rec).mult >= 1.35) f.trail = 1.2;
    // and a curious tankmate often comes to see
    const R = restPos(d), o = fish.filter(q => q !== f && isFree(q) && (q.tr.C || q.tr.P) && !q.tr.W && Math.hypot(q.x - R.x, q.y - R.y) < U * 45)
      .sort((a, b) => Math.hypot(a.x - R.x, a.y - R.y) - Math.hypot(b.x - R.x, b.y - R.y))[0];
    if (o && Math.random() < 0.75) {
      const side = Math.sign(o.x - R.x) || 1;
      go(o, 'gather', rand(2.5, 3.5), clamp(R.x + side * o.len * 0.75, sc.swim.x0 + o.len, sc.swim.x1 - o.len), floorAt(R.x) - o.hh - U * 0.6, 1.25);
      o.face = -side; o.faceLock = 3;
    }
  }
  // the pearl taking shape beneath a fish in its shimmy: a soft light that gathers into a little pearl
  function drawLaying() {
    for (const f of fish) {
      const L = f.lay;
      if (!L || L.ph !== 'shimmy' || f.alpha < 0.5) continue;
      const k = Math.min(1, L.t / 0.95), e = k * k * (3 - 2 * k), x = f.x - f.flip * f.len * 0.04, y = f.y + f.hh * 0.62 + Math.sin(T * 9) * U * 0.08;
      const col = (RARITIES[f.sp.rarity] || RARITIES.rare).color, r = U * (0.35 + 0.55 * e);
      if (!Number.isFinite(x + y + r) || r <= 0) continue;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.5);
      g.addColorStop(0, `rgba(255,250,240,${0.55 * e})`); g.addColorStop(0.4, `rgba(240,230,255,${0.22 * e})`); g.addColorStop(1, 'rgba(240,230,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r * 4.5, y - r * 4.5, r * 9, r * 9);
      ctx.globalAlpha = 0.6 * e; star(ctx, x, y, r * (2.2 + Math.sin(T * 14) * 0.4), col);
      ctx.restore();
      const pg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.55, '#f3eefb'); pg.addColorStop(1, '#c9bedd');
      ctx.globalAlpha = Math.min(1, e * 1.4); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  // (a fish kept busy too long lets its pearl go where it is)
  function quickDrop(f) {
    const v = Math.floor(S.acc[f.uid] || 0);
    f.pearlAt = nextPearlAt(f.sp.rarity, 0.4, 0.8);
    if (v < 1) return;
    S.acc[f.uid] -= v;
    const y = f.y + f.hh * 0.3, d = addDrop(clamp((f.x - sc.ix0) / sc.iw, 0.04, 0.96), v, f.sp.rarity, f.uid);
    if (!d) return;
    falling.set(d.k, { x0: f.x, y0: y, y, vy: 0, bounce: 0 });
    f.gulp = 1;
    sparkle(f.x, y, RARITIES[f.sp.rarity].color, 4);
    play('pearlDrop', f.tier);
    ev('drop', f);
    renderTabs();
  }
  // where a pearl is now: falling, being drawn to a finger, popping into view, or at rest
  function pearlPos(d) {
    const R = restPos(d), F = falling.get(d.k), L = lifted.get(d.k);
    if (L) return { x: L.x, y: L.y, r: R.r, s: 1 };
    if (F) {
      const k = clamp((F.y - F.y0) / Math.max(1, R.y - F.y0), 0, 1);
      return { x: lerp(F.x0, R.x, Math.pow(k, 0.7)) + Math.sin(F.y * 0.08) * U * 0.5 * (1 - k), y: Math.min(F.y, R.y) - F.bounce, r: R.r, s: 1 };
    }
    const P = pops.get(d.k);
    if (P) { const k = clamp(P.t / 0.45, 0, 1); return { x: R.x, y: R.y, r: R.r, s: k <= 0 ? 0 : 1 + Math.sin(k * Math.PI) * 0.35 * (1 - k * 0.5) - (1 - k) * 0.6 }; }
    return { x: R.x, y: R.y, r: R.r, s: 1 };
  }
  /* Gathering pearls: one by one, or many in a sweep or a held finger, where each one in a quick run
     rings a note higher and the run's total counts up beside your finger. */
  const run = { n: 0, t: -9, sum: 0, label: null };
  // (pearls gathered from this tank's sand since it was last bare)
  let clearRun = 0, clearTank = -1;
  function collect(d, at) {
    const i = drops.indexOf(d);
    if (i < 0) return;
    drops.splice(i, 1);
    clearRun = clearTank === here ? clearRun + 1 : 1; clearTank = here;
    const p = pearlPos(d), s = api.save;
    falling.delete(d.k); lifted.delete(d.k); pops.delete(d.k);
    // (a friend's aquarium, seen from their snapshot, has no pearls to gather, and nothing of yours to count them in)
    if (GV) { dirty = true; renderTabs(); return; }
    s.pearls += d.v;
    s.stats = s.stats || {};
    s.stats.found = (s.stats.found || 0) + d.v;
    // (today's tasks may ask for pearls gathered: js/events.js)
    badge('pearl', { v: d.v });
    if (T - run.t > 0.75) { run.n = 0; run.sum = 0; run.label = null; }
    run.n++; run.t = T; run.sum += d.v;
    if (run.n >= 5) badge('sweep', { n: run.n });
    const col = (RARITIES[d.r] || RARITIES.rare).color;
    spawn({ kind: 'collect', x: p.x, y: p.y, t: 0, col, s: p.r / U });
    const lx = at ? at[0] : p.x, ly = (at ? at[1] : p.y) - U * 3.2;
    if (!run.label || run.label.t > 1.1) { run.label = { kind: 'tally', x: lx, y: ly, t: 0, v: 0, n: 0, pop: 0 }; parts.push(run.label); }
    const Lb = run.label;
    Lb.v = run.sum; Lb.n = run.n; Lb.t = 0; Lb.pop = 1; Lb.x = lerp(Lb.x, lx, 0.35); Lb.y = Math.min(Lb.y, ly);
    sparkle(p.x, p.y, '#ffffff', 4);
    sparkle(p.x, p.y, col, 2);
    play('pearlGet', d.v, run.n - 1);
    dirty = true;
    // the last pearl on the sand: after a good sweep, the sand glints clean with a soft flourish and the
    // tally says so; the tank's notification goes with it (renderTabs, and the aquarium button)
    if (!drops.length) {
      if (clearRun >= 3) {
        Lb.clear = 1; Lb.t = Math.min(Lb.t, 0.2);
        play('pearlsClear');
        for (let k = 0; k < 14; k++) { const sx = rand(sc.swim.x0, sc.swim.x1); setTimeout(() => { if (isOpen && sc) sparkle(sx, floorAt(sx) - U * 0.6, k % 3 ? '#fff4d6' : '#dfe6ff', 1, 0.8); }, 140 + k * 45); }
      }
      clearRun = 0;
    }
    api.refresh();
    renderTabs();
    renderHead();
    const w = $('#tank-pearls');
    w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash');
  }
  /* A sweep: every pearl the finger's path passes over (generously) is gathered. */
  function sweep(x0, y0, x1, y1) {
    const R = Math.max(U * 3.4, 26), vx = x1 - x0, vy = y1 - y0, l2 = vx * vx + vy * vy || 1;
    for (const d of drops.slice()) {
      if (falling.has(d.k) || lifted.has(d.k)) continue;
      const p = pearlPos(d), q = clamp(((p.x - x0) * vx + (p.y - y0) * vy) / l2, 0, 1);
      if (Math.hypot(p.x - x0 - vx * q, p.y - y0 - vy * q) < R + p.r) { collect(d, [x1, y1]); seenGather(); }
    }
  }
  /* A held finger: a moonlit eddy grows around it and draws pearls in, gathering each as it arrives. */
  let hold = null;
  function stepHold(dt) {
    for (const [k, L] of lifted) {
      const d = drops.find(q => q.k === k);
      if (!d) { lifted.delete(k); continue; }
      const tx = hold ? hold.x : L.x, ty = hold ? hold.y : L.y;
      L.v = Math.min(L.v + U * 60 * dt, U * 70);
      const dx = tx - L.x, dy = ty - L.y, dd = Math.hypot(dx, dy) || 1;
      // they spiral in a little, rather than flying straight
      L.x += (dx / dd * 0.9 - dy / dd * 0.45) * L.v * dt; L.y += (dy / dd * 0.9 + dx / dd * 0.45) * L.v * dt;
      if (!hold) { lifted.delete(k); continue; }
      if (dd < U * 1.6 + L.v * dt) collect(d, [hold.x, hold.y]);
    }
    if (!hold) return;
    hold.t += dt;
    hold.r = U * (4 + Math.min(1, hold.t / 1.1) * 20);
    for (const d of drops) {
      if (lifted.has(d.k) || falling.has(d.k)) continue;
      const p = pearlPos(d);
      if (Math.hypot(p.x - hold.x, p.y - hold.y) < hold.r) { lifted.set(d.k, { x: p.x, y: p.y, v: U * 4 }); sparkle(p.x, p.y, '#eaf2ff', 2, 0.6); }
    }
  }

  /* ================= Little effects ================= */
  const spawn = p => { if (parts.length < 420) parts.push(p); };
  function heart(x, y, s = 1) { spawn({ kind: 'heart', x, y, s, t: 0, ph: rand(0, TAU) }); }
  function sparkle(x, y, col, n = 3, s = 1) { for (let i = 0; i < n; i++) spawn({ kind: 'spark', x: x + rand(-1, 1) * U * 2 * s, y: y + rand(-1, 1) * U * 1.5 * s, col, s: s * rand(0.6, 1.1), t: 0, life: rand(0.5, 0.9) }); }
  function ember(x, y, n) { for (let i = 0; i < n; i++) spawn({ kind: 'ember', x: x + rand(-1, 1) * U, y: y + rand(-1, 1) * U, vx: rand(-1, 1) * U * 6, vy: rand(-1, 0.3) * U * 5, t: 0, life: rand(0.8, 1.6) }); }
  function ruffle(x, y) { spawn({ kind: 'ruffle', x, y, s: rand(0.9, 1.1), ph: rand(0, TAU), t: 0 }); }
  function note(x, y) { spawn({ kind: 'note', x, y, vx: rand(-0.6, 1) * U * 1.6, s: rand(0.8, 1.15), two: Math.random() < 0.4, ph: rand(0, TAU), t: 0, life: rand(2, 2.8) }); }
  function inkCloud(x, y) { for (let i = 0; i < 7; i++) spawn({ kind: 'ink', x: x + rand(-1, 1) * U * 1.5, y: y + rand(-1, 1) * U, vx: rand(-1, 1) * U * 1.2, vy: rand(-1, 0.4) * U, r: U * rand(1.4, 2.6), t: 0, life: rand(2.6, 3.6) }); }
  function bolts(f) {
    for (let i = 0; i < 7; i++) {
      const a = rand(0, TAU), L = f.len * rand(0.5, 1.1), pts = [[f.x + rand(-0.4, 0.4) * f.len, f.y]];
      for (let k = 1; k <= 5; k++) pts.push([pts[0][0] + Math.cos(a) * L * k / 5 + rand(-1, 1) * U * 0.9, pts[0][1] + Math.sin(a) * L * k / 5 + rand(-1, 1) * U * 0.9]);
      spawn({ kind: 'bolt', pts, t: 0, life: rand(0.25, 0.5), delay: i * 0.06 });
    }
    sparkle(f.x, f.y, '#cff4ff', 6);
  }
  function puffSand(x, y, s) { const col = { reef: '232,214,170', palace: '170,180,240', bowl: '220,200,230', observatory: '190,170,230', trench: '120,130,150', atlantis: '240,226,190' }[sc.id] || '170,150,110'; for (let i = 0; i < 6 * s; i++) spawn({ kind: 'sand', x: x + rand(-1, 1) * U, y: y - U * 0.3, vx: rand(-1, 1) * U * 5, vy: -rand(1, 3.5) * U, t: 0, life: rand(0.8, 1.4), col }); }
  function ripple(x, y, s = 1) { spawn({ kind: 'ripple', x, y, s, t: 0 }); }
  function splash(x, size) {
    ripple(x, sc.surf, 1.2);
    for (let i = 0; i < 8; i++) spawn({ kind: 'drop', x: x + rand(-1, 1) * U, y: sc.surf, vx: rand(-1, 1) * U * 6, vy: -rand(5, 11) * U, t: 0 });
    for (let i = 0; i < 6; i++) TankEnv.bubble(sc, x + rand(-1, 1) * size * 0.3, sc.surf + rand(1, 3) * U, U * rand(0.15, 0.4), { z: 0.3 });
    play('splashIn', clamp(size / (U * 10), 0.4, 1.3));
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      let dead = false;
      switch (p.kind) {
        case 'flake':
          if (p.t < p.delay) break;
          if (p.suck) {
            // being sucked into a mouth
            const S2 = p.suck, f = S2.f;
            if (!f || f.leaving || f.state !== 'eat') { p.suck = null; break; }
            S2.k += dt / 0.15;
            const [mx, my] = mouthOf(f), e = S2.k * S2.k;
            p.x = lerp(S2.x0, mx, e); p.y = lerp(S2.y0, my, e); p.spin += dt * 9;
            if (S2.k >= 1) { p.suck0x = S2.x0; p.suck0y = S2.y0; if (swallowed(p)) dead = true; }
          } else if (p.air) {
            p.vy += U * 40 * dt; p.y += p.vy * dt; p.spin += dt * p.spinR;
            if (p.y >= sc.surf) { p.air = false; p.y = sc.surf + U * 0.12; p.vy = p.pellet ? U * 2.5 : 0; if (Math.random() < 0.4) ripple(p.x, sc.surf, 0.3); }
          } else if (p.float > 0) {
            // afloat on the surface, drifting and bobbing
            p.float -= dt; p.x += Math.sin(p.t * 0.9 + p.ph) * U * 0.35 * dt; p.y = sc.surf + U * 0.12 + Math.sin(p.t * 2.2 + p.ph) * U * 0.06; p.spin = Math.PI / 2 + Math.sin(p.t + p.ph) * 0.2;
          } else if (!p.rest) {
            // sinking: a flake tumbles and sways as it drifts down; a pellet drops straighter
            const vT = p.pellet ? U * 3.2 : U * (0.8 + 0.5 * Math.abs(Math.sin(p.spin)));
            p.vy += (vT - p.vy) * Math.min(1, dt * 2);
            p.y += p.vy * dt; p.x += Math.sin(p.t * 1.6 + p.ph) * U * (p.pellet ? 0.15 : 0.95) * dt;
            p.spin += dt * p.spinR; p.rot += dt * p.spinR * 0.25;
            const fl = floorAt(p.x) - U * 0.25;
            if (p.y >= fl) { p.rest = 1; p.y = fl; p.rt = 0; p.spin = Math.PI / 2; }
          } else if ((p.rt += dt) > 25) dead = true;
          if (p.gone) dead = true;
          break;
        case 'crumb': p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-dt * 2); p.vy += U * 0.8 * dt; dead = p.t > p.life; break;
        case 'heart': p.y -= U * 2.4 * dt; p.x += Math.sin(p.t * 3 + p.ph) * U * 0.7 * dt; dead = p.t > 2; break;
        case 'spark': dead = p.t > p.life; break;
        case 'glint': dead = p.t > 1.6; break;
        case 'hello': p.y -= U * 1.6 * dt; dead = p.t > 1.2; break;
        case 'text': p.y -= U * 2.6 * dt; dead = p.t > 1.4; break;
        case 'collect': dead = p.t > 0.75; break;
        case 'tally': p.y -= U * 0.8 * dt; p.pop = Math.max(0, p.pop - dt * 5); dead = p.t > (p.clear ? 2.1 : 1.5); break;
        case 'ring': p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-dt * 0.35); p.r += U * 1.3 * dt; dead = p.t > p.life || p.y < sc.surf + p.r; break;
        case 'jet': dead = p.t > 0.6; break;
        case 'sand': p.x += p.vx * dt; p.y += p.vy * dt; p.vy += U * 3 * dt; p.vx *= Math.exp(-dt * 2.5); dead = p.t > p.life; break;
        case 'ripple': dead = p.t > 1.1; break;
        case 'ember': p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= U * 2 * dt; dead = p.t > p.life; break;
        case 'petal': p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.t * 2 + p.r) * U * 1.2) * dt; p.r += dt * 1.5; dead = p.t > p.life || p.y > floorAt(p.x); break;
        case 'ruffle': p.y -= U * 1.3 * dt; p.x += Math.sin(p.t * 7 + p.ph) * U * 0.35 * dt; dead = p.t > 1.7; break;
        case 'note': p.y -= U * 2.6 * dt; p.x += (p.vx + Math.sin(p.t * 2.4 + p.ph) * U * 1.2) * dt; dead = p.t > p.life || p.y < sc.surf; break;
        case 'ink': p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-dt); p.vy *= Math.exp(-dt); p.r += U * 1.5 * dt; dead = p.t > p.life; break;
        case 'bolt': dead = p.t > p.life + (p.delay || 0); break;
        case 'drop': p.x += p.vx * dt; p.y += p.vy * dt; p.vy += U * 55 * dt; dead = p.vy > 0 && p.y > sc.surf; break;
        case 'tap': dead = p.t > 0.8; break;
      }
      if (dead) parts.splice(i, 1);
    }
    // a falling pearl sinks, drifting over to its spot, lands with a little bounce and a puff of sand
    for (const [k, F] of falling) {
      const d = drops.find(q => q.k === k);
      if (!d) { falling.delete(k); continue; }
      const R = restPos(d);
      if (F.land !== undefined) {
        F.land += dt;
        F.bounce = Math.max(0, Math.sin(F.land * 11) * U * 0.9 * Math.exp(-F.land * 7));
        if (F.land > 0.55) falling.delete(k);
        continue;
      }
      F.vy = Math.min(F.vy + U * 22 * dt, U * 15); F.y += F.vy * dt;
      if (F.y >= R.y) {
        F.y = R.y; F.land = 0; play('pearlLand'); puffSand(R.x, R.y + R.r, 0.5); sparkle(R.x, R.y, '#ffffff', 2, 0.6);
        if (F.laid) spawn({ kind: 'glint', x: R.x, y: R.y, r: R.r, col: (RARITIES[d.r] || RARITIES.rare).color, t: 0 });
      }
    }
    for (const [k, P] of pops) {
      const was = P.t;
      P.t += dt;
      if (was < 0 && P.t >= 0) { const d = drops.find(q => q.k === k); if (d) { const R = restPos(d); sparkle(R.x, R.y, (RARITIES[d.r] || RARITIES.rare).color, 3); if (P.ring) play('pearlLand'); } }
      if (P.t > 0.45) pops.delete(k);
    }
    for (let i = lifts.length - 1; i >= 0; i--) if ((lifts[i].t -= dt) <= 0) lifts.splice(i, 1);
  }

  /* ================= Drawing ================= */
  function heartPath(c, x, y, s) {
    c.beginPath(); c.moveTo(x, y + s * 0.35);
    c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.5, y - s * 1.1, x, y - s * 0.5);
    c.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  }
  function drawFish(c, f) {
    if (!f.dw) return;
    const s = sprite(f.id, f.dw * DPR, f.rec.v || 0), img = frameOf(s, Math.sin(f.wave - 0.7));
    if (!img) return;
    const zs = (1 - f.z * 0.2) * (f.grow != null ? 0.35 + 0.65 * f.grow * f.grow * (3 - 2 * f.grow) : 1);
    let w = f.dw * zs * (1 + f.puff * 0.28), h = f.dh * zs * (1 + f.puff * 0.55) * (1 + f.flare * 0.12 * (0.75 + 0.25 * Math.sin(T * 18)));
    const g = f.gulp > 0 ? 1 + Math.sin((1 - f.gulp) * Math.PI) * 0.1 : 1;
    w *= g; h *= g;
    let flip = f.flip;
    if (f.react && f.react.kind === 'spin') flip = Math.cos(f.react.t / f.react.dur * TAU * 2) * f.face;
    if (Math.abs(flip) < 0.1) flip = flip < 0 ? -0.1 : 0.1;
    let rot = f.tilt + Math.sin(T * 24) * 0.12 * f.wobble;
    if (f.react && f.react.kind === 'curl') rot += Math.sin(f.react.t * 7) * 0.5 * (1 - f.react.t / f.react.dur);
    if (f.tr.V || f.tr.J) rot += Math.sin(T * 1.1 + f.uid) * 0.06 + Math.sin(f.wave * 0.5) * 0.03;
    if (f.id === 'penguin' || f.id === 'puffer') rot += Math.sin(f.wave) * 0.04 * f.effort;
    // after a mouthful: a quick little shake of the head as it chews
    if (f.chew > 0) { rot += Math.sin(T * 26) * 0.04 * f.chew; h *= 1 + Math.sin(T * 26) * 0.025 * f.chew; }
    c.save();
    c.globalAlpha = f.alpha;
    c.translate(f.x, f.y);
    c.scale(flip, 1);
    c.rotate(rot);
    const bends = !(f.tr.V || f.tr.J || RIGID.has(f.id)) && w >= 14;
    if (!bends) c.drawImage(img, -w / 2, -h / 2, w, h);
    else {
      // the body as a strip of slices along a wave that runs from head to tail: the head stays steady, the
      // tail sweeps widest; eels ripple along their whole length; a climbing fish arches into the climb
      const E = f.tr.E, thun = f.id === 'dolphin' || f.id === 'swordfish' || f.id === 'barracuda';
      const n = E ? 10 : 7, sw = img.width / n, ew = f.effort;
      const A = w * (E ? 0.045 + 0.05 * ew : thun ? 0.03 + 0.055 * ew : 0.024 + 0.05 * ew) * (f.tr.W ? 0.7 : 1);
      const kw = E ? TAU * 1.2 : thun ? TAU * 0.35 : TAU * 0.55, ex = E ? 0.5 : thun ? 2.4 : 1.7;
      const yAt = u => Math.sin(f.wave - u * kw) * A * (E ? 0.25 + 0.75 * Math.pow(1 - u, ex) : Math.pow(1 - u, ex)) + f.arch * w * 0.14 * ((u - 0.5) * (u - 0.5) - 0.083);
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n, y0 = yAt(u0), y1 = yAt(u1), dw = w / n;
        c.save();
        c.translate(-w / 2 + (u0 + u1) / 2 * w, (y0 + y1) / 2);
        c.rotate(Math.atan2(y1 - y0, dw));
        // the tail fin turns edge-on and back as it sweeps, narrowing at each end of the stroke
        const sx = i === 0 && !E ? 1 - 0.16 * Math.abs(Math.cos(f.wave)) * Math.min(1, ew) : 1;
        c.drawImage(img, i * sw, 0, sw, img.height, dw / 2 - dw * sx - 0.9, -h / 2, dw * sx + 1.8, h);
        c.restore();
      }
    }
    if (f.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = f.flash * 0.3; c.drawImage(img, -w / 2, -h / 2, w, h); c.globalCompositeOperation = 'source-over'; c.globalAlpha = f.alpha; }
    if (f.blush > 0) { c.fillStyle = `rgba(255,140,190,${f.blush * 0.45})`; c.beginPath(); c.arc(w * 0.28, -h * 0.05, h * 0.3, 0, TAU); c.fill(); }
    if (f.cocoon > 0) {
      c.beginPath(); c.ellipse(0, 0, w * 0.62, h * 0.8, 0, 0, TAU);
      c.fillStyle = `rgba(215,240,255,${0.12 * f.cocoon})`; c.fill();
      c.strokeStyle = `rgba(230,248,255,${0.55 * f.cocoon})`; c.lineWidth = 1.2; c.stroke();
      c.beginPath(); c.ellipse(-w * 0.22, -h * 0.42, w * 0.12, h * 0.1, -0.5, 0, TAU); c.fillStyle = `rgba(255,255,255,${0.5 * f.cocoon})`; c.fill();
    }
    c.restore();
  }
  function fishLayer(list, tint) {
    if (!list.length) return;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    lctx.save();
    lctx.clip(sc.clip);
    for (const f of list) {
      if (f.bury > 0) { lctx.save(); lctx.clip(sc.above); drawFish(lctx, f); lctx.restore(); } else drawFish(lctx, f);
    }
    lctx.restore();
    lctx.globalCompositeOperation = 'source-atop';
    lctx.fillStyle = tint; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0, W, H);
  }
  function shadows() {
    ctx.save();
    ctx.clip(sc.sandPath);
    for (const f of fish) {
      const fy = floorAt(f.x), h = Math.max(0, fy - f.y), reach = sc.ih * 0.4;
      if (h > reach || f.alpha < 0.3 || !Number.isFinite(f.x)) continue;
      const a = 0.22 * (1 - h / reach) * f.alpha, rx = f.dw * 0.32 * (1 - f.z * 0.2) * (1 + h / reach * 0.4);
      ctx.beginPath(); ctx.ellipse(f.x, fy + U * 0.4, rx, Math.max(U * 0.5, rx * 0.16), 0, 0, TAU);
      ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fill();
    }
    ctx.restore();
  }
  function glows() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fish) {
      const col = GLOW[f.id];
      const g = Math.min(1.4, (col ? 0.35 + (sc.dark || 0) * 0.6 : 0) + f.glow * 0.9);
      if (g <= 0.02) continue;
      const c = col || '#fff2c8', zs = 1 - f.z * 0.2;
      let x = f.x, y = f.y, r = f.len * 0.9 * zs;
      if (f.id === 'anglerfish') { x = f.x + f.flip * f.dw * 0.48 * zs; y = f.y - f.dh * 0.42 * zs; r = f.len * 0.45; }
      if (!Number.isFinite(x + y + r + f.glow + f.alpha) || r <= 0) continue;
      const pulse = 0.85 + 0.15 * Math.sin(T * 2.2 + f.uid);
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r * (1 + f.glow * 0.6));
      gr.addColorStop(0, TankEnv.rgba(c, 0.34 * g * pulse * f.alpha)); gr.addColorStop(1, TankEnv.rgba(c, 0));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y, r * (1 + f.glow * 0.6), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  /* A pearl is painted once per rarity and size: nacre that is warm white at its heart and takes the
     rarity's colour toward its rim, a pink and green sheen, a crisp highlight and a fine dark edge so it
     reads on pale sand; and, separately, its glow. */
  const pearlSprites = new Map();
  function pearlSprite(rar, r) {
    const R = Math.max(3, Math.round(r * DPR * 2) / 2), key = rar + '|' + R;
    let sp = pearlSprites.get(key);
    if (sp) return sp;
    if (pearlSprites.size > 90) pearlSprites.clear();
    const RA = RARITIES[rar] || RARITIES.rare, col = RA.color, deep = RA.deep;
    const mk = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const n = Math.ceil(R * 2.4) + 2, m = n / 2, body = mk(n), x = body.getContext('2d');
    let g = x.createRadialGradient(m - R * 0.35, m - R * 0.4, R * 0.05, m, m, R * 1.02);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#fbf8ff'); g.addColorStop(0.62, TankEnv.mix('#efe9f7', col, 0.28));
    g.addColorStop(0.86, TankEnv.mix('#cbc2dc', col, 0.55)); g.addColorStop(1, TankEnv.mix('#6e6684', deep, 0.5));
    x.fillStyle = g; x.beginPath(); x.arc(m, m, R, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.arc(m, m, R, 0, TAU); x.clip();
    g = x.createLinearGradient(m - R, m - R * 0.2, m + R * 0.6, m + R);
    g.addColorStop(0, 'rgba(255,170,220,0)'); g.addColorStop(0.45, 'rgba(255,175,225,0.35)'); g.addColorStop(0.7, 'rgba(160,255,230,0.3)'); g.addColorStop(1, 'rgba(160,220,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.restore();
    x.strokeStyle = TankEnv.rgba(col, 0.75); x.lineWidth = Math.max(1, R * 0.13); x.lineCap = 'round';
    x.beginPath(); x.arc(m, m, R * 0.9, 0.05, 1.75); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.95)';
    x.beginPath(); x.ellipse(m - R * 0.38, m - R * 0.42, R * 0.3, R * 0.19, -0.65, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.4)'; x.beginPath(); x.arc(m + R * 0.32, m + R * 0.4, R * 0.12, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(30,22,58,0.62)'; x.lineWidth = Math.max(1, R * 0.09); x.beginPath(); x.arc(m, m, R - x.lineWidth / 2, 0, TAU); x.stroke();
    const n2 = Math.ceil(R * 8), m2 = n2 / 2, halo = mk(n2), h = halo.getContext('2d');
    g = h.createRadialGradient(m2, m2, 0, m2, m2, m2);
    g.addColorStop(0, TankEnv.rgba(col, 0.55)); g.addColorStop(0.18, TankEnv.rgba(col, 0.36)); g.addColorStop(0.45, TankEnv.rgba(col, 0.1)); g.addColorStop(1, TankEnv.rgba(col, 0));
    h.fillStyle = g; h.fillRect(0, 0, n2, n2);
    // its moonbeam: soft at the sides, fading upward
    const beam = mk(32); beam.height = 128;
    const bx = beam.getContext('2d');
    g = bx.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, TankEnv.rgba(col, 1)); g.addColorStop(1, TankEnv.rgba(col, 0));
    bx.fillStyle = g; bx.fillRect(0, 0, 32, 128);
    bx.globalCompositeOperation = 'destination-in';
    g = bx.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    bx.fillStyle = g; bx.fillRect(0, 0, 32, 128);
    sp = { body, halo, beam, k: n / R / 2, k2: n2 / R / 2 };
    pearlSprites.set(key, sp);
    return sp;
  }
  /* Pearls on the sand float a little above it, bobbing gently over a shadow that breathes with them,
     so they never read as pebbles. Each glows (brighter when the sand is full), stands in a faint moonbeam
     (taller for bigger pearls), now and then sends out a soft ring, and a glint runs along the row. */
  const hash = k => { const x = Math.sin(k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  let poolImg = null;
  function pool() {
    if (poolImg) return poolImg;
    poolImg = document.createElement('canvas'); poolImg.width = poolImg.height = 64;
    const x = poolImg.getContext('2d'), g = x.createRadialGradient(32, 32, 7, 32, 32, 32);
    g.addColorStop(0, 'rgba(8,12,34,0.42)'); g.addColorStop(1, 'rgba(8,12,34,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return poolImg;
  }
  function drawPearls() {
    if (!drops.length) return;
    const full = bedFull(), c = ctx;
    for (const d of drops) {
      const P = pearlPos(d);
      if (P.s <= 0) continue;
      const r = P.r * P.s, sp = pearlSprite(d.r, P.r), resting = !falling.has(d.k) && !lifted.has(d.k), col = (RARITIES[d.r] || RARITIES.rare).color;
      const h = hash(d.k), bob = resting ? (0.5 + 0.5 * Math.sin(T * 2.3 + h * TAU)) : 0, lift = resting ? r * (0.25 + bob * 0.35) : 0, y = P.y - lift;
      // a pool of shade around each pearl, so white nacre stands out on the palest sand
      if (resting || lifted.has(d.k)) c.drawImage(pool(), P.x - r * 2.7, y - r * 2.7, r * 5.4, r * 5.4);
      if (resting) {
        const sk = 1 - bob * 0.18;
        c.fillStyle = `rgba(0,0,0,${0.34 - bob * 0.08})`; c.beginPath(); c.ellipse(P.x, P.y + r * 0.82, r * 1.15 * sk, r * 0.34 * sk, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(0,0,0,0.14)'; c.beginPath(); c.ellipse(P.x + r * 0.2, P.y + r * 0.86, r * 1.9, r * 0.52, 0, 0, TAU); c.fill();
      }
      c.save();
      c.globalCompositeOperation = 'lighter';
      if (resting) {
        // a moonbeam
        const big = Math.min(1, Math.log10(d.v + 1) / 2.2), bh = r * (5 + big * 9), bw = r * (1.6 + big), a = (0.06 + big * 0.12 + (full ? 0.06 : 0)) * (0.8 + 0.2 * Math.sin(T * 1.3 + h * 9));
        c.globalAlpha = a;
        c.drawImage(sp.beam, P.x - bw, y - bh, bw * 2, bh);
        c.globalAlpha = 1;
        // a ring that ripples out every few seconds
        const ph = (T * 0.21 + h) % 1;
        if (ph < 0.22) {
          const k = ph / 0.22;
          c.strokeStyle = TankEnv.rgba(col, 0.5 * (1 - k)); c.lineWidth = Math.max(1, U * 0.18 * (1 - k * 0.5));
          c.beginPath(); c.ellipse(P.x, P.y + r * 0.6, r * (1.2 + k * 3), r * (0.45 + k * 1.1), 0, 0, TAU); c.stroke();
        }
      }
      c.globalAlpha = clamp((sc.gl ? 0.42 : 0.6) + 0.2 * Math.sin(T * 2.1 + d.k * 0.37) + (full ? 0.25 : 0), 0, 1);
      const hs = r * sp.k2;
      c.drawImage(sp.halo, P.x - hs, y - hs, hs * 2, hs * 2);
      c.restore();
      const bs = r * sp.k;
      c.drawImage(sp.body, P.x - bs, y - bs, bs * 2, bs * 2);
      // the glint travels along the row, from left to right, every few seconds
      const gl = Math.pow(Math.max(0, Math.sin(T * 1.25 - P.x / W * 4.5 + (d.row || 0) * 0.4)), 30);
      if (gl > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; star(c, P.x - r * 0.38, y - r * 0.42, r * (0.8 + gl * 1.4), `rgba(255,255,255,${0.9 * gl})`); c.restore(); }
    }
  }
  /* Over everything: the eddy around a held finger, gathered pearls flying up to your purse, and the
     run's total. */
  function drawGather() {
    const c = ctx;
    if (hold && hold.t > 0.12) {
      const k = Math.min(1, (hold.t - 0.12) / 0.3), R = hold.r;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(hold.x, hold.y, 0, hold.x, hold.y, R);
      g.addColorStop(0, `rgba(230,240,255,${0.16 * k})`); g.addColorStop(0.7, `rgba(190,210,255,${0.06 * k})`); g.addColorStop(1, 'rgba(190,210,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(hold.x, hold.y, R, 0, TAU); c.fill();
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = -T * 2.4 + i * TAU / 3, rr = R * (0.55 + 0.3 * ((T * 0.8 + i / 3) % 1));
        c.strokeStyle = `rgba(235,244,255,${0.45 * k})`; c.lineWidth = Math.max(1.5, U * 0.35);
        c.beginPath(); c.arc(hold.x, hold.y, rr, a, a + 1.1); c.stroke();
      }
      c.strokeStyle = `rgba(225,238,255,${0.3 * k})`; c.lineWidth = Math.max(1, U * 0.2);
      c.beginPath(); c.arc(hold.x, hold.y, R, 0, TAU); c.stroke();
      c.restore();
    }
    for (const p of parts) {
      if (p.kind === 'collect') {
        const k = p.t / 0.75, e = k * k, x = lerp(p.x, W - U * 3, e), y = lerp(p.y, -U, e) - Math.sin(k * Math.PI) * U * 6, s = (p.s || 1) * (1 - k * 0.5);
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k * 0.5;
        c.fillStyle = TankEnv.rgba(p.col, 0.85); c.beginPath(); c.arc(x, y, U * 0.8 * s, 0, TAU); c.fill();
        star(c, x, y, U * 1.5 * s, 'rgba(255,255,255,0.9)');
        c.restore();
      } else if (p.kind === 'tally') {
        const hold = p.clear ? 1.6 : 1, a = 1 - Math.max(0, p.t - hold) / 0.5, sz = U * (2 + Math.min(1.6, Math.log10(p.n + 1) * 1.2)) * (1 + p.pop * 0.18);
        c.save(); c.globalAlpha = clamp(a, 0, 1);
        c.font = `700 ${Math.round(sz)}px Livvic, system-ui, sans-serif`; c.textAlign = 'center';
        const txt = `+${fmt(p.v)}`;
        c.lineWidth = Math.max(3, sz * 0.16); c.strokeStyle = 'rgba(10,16,34,0.75)'; c.strokeText(txt, p.x, p.y);
        c.fillStyle = '#ffe9a8'; c.fillText(txt, p.x, p.y);
        const sub = p.clear ? (p.n > 1 ? `${p.n} pearls · all gathered` : 'all gathered') : p.n > 1 ? `${p.n} pearls` : '';
        if (sub) { c.font = `700 ${Math.round(sz * 0.42)}px Livvic, system-ui, sans-serif`; c.lineWidth = 3; c.strokeText(sub, p.x, p.y + sz * 0.55); c.fillStyle = p.clear ? '#fff1c4' : '#dfe9ff'; c.fillText(sub, p.x, p.y + sz * 0.55); }
        c.restore();
      }
    }
  }
  function star(c, x, y, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
    c.fill();
  }
  function drawParts() {
    const c = ctx;
    for (const p of parts) {
      switch (p.kind) {
        case 'flake': {
          if (p.t < p.delay) break;
          const r = U * 0.74 * p.s * (p.suck ? 1 - p.suck.k * 0.65 : 1), a = p.rest ? clamp((25 - p.rt) / 3, 0, 1) : 1;
          c.save(); c.translate(p.x, p.y); c.globalAlpha = a;
          if (p.pellet) {
            c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU);
            const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 0.85); g.addColorStop(0, p.edge); g.addColorStop(1, p.col); c.fillStyle = g; c.fill();
          } else {
            // a thin, ragged flake that tumbles: seen face-on it is broad, edge-on a sliver
            c.rotate(p.rot); c.scale(1, 0.28 + 0.72 * Math.abs(Math.sin(p.spin)));
            c.beginPath();
            for (let i = 0; i < 7; i++) { const ang = i / 7 * TAU, rr = r * p.shape[i]; if (i) c.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); else c.moveTo(rr, 0); }
            c.closePath();
            c.globalAlpha = a * 0.92; c.fillStyle = p.col; c.fill();
            c.strokeStyle = p.edge; c.lineWidth = Math.max(0.6, r * 0.16); c.stroke();
            c.fillStyle = 'rgba(70,25,8,0.3)'; c.beginPath(); c.arc(r * 0.18, -r * 0.12, r * 0.18, 0, TAU); c.arc(-r * 0.3, r * 0.2, r * 0.12, 0, TAU); c.fill();
          }
          c.restore();
          break;
        }
        case 'crumb': { const k = p.t / p.life; c.globalAlpha = 1 - k; c.fillStyle = p.col; c.fillRect(p.x - U * p.s * 0.5, p.y - U * p.s * 0.5, U * p.s, U * p.s); c.globalAlpha = 1; break; }
        case 'heart': { const a = Math.min(1, p.t * 4) * (1 - Math.max(0, p.t - 1.3) / 0.7), s = U * 1.1 * p.s * (0.7 + Math.min(0.3, p.t)); c.save(); c.globalAlpha = a; c.shadowColor = 'rgba(255,120,170,0.8)'; c.shadowBlur = U * 1.2; heartPath(c, p.x, p.y, s); c.fillStyle = '#ff8ab4'; c.fill(); c.restore(); break; }
        case 'spark': { const k = p.t / p.life; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.sin(k * Math.PI); star(c, p.x, p.y, U * 0.9 * p.s, p.col); c.restore(); break; }
        // friends saying hello (and other bright little moments): two small stars that pop out and drift apart
        case 'hello': {
          const k = p.t / 1.2, a = Math.min(1, p.t * 8) * (1 - k), sp = U * (0.6 + 1.8 * Math.min(1, p.t * 3));
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
          const col = p.best ? '#ffd36e' : '#fff0c0';
          star(c, p.x - sp, p.y + Math.sin(p.t * 6) * U * 0.3, U * (0.9 + 0.4 * Math.sin(p.t * 9)), col);
          star(c, p.x + sp, p.y - U * 0.4 + Math.cos(p.t * 6) * U * 0.3, U * (0.75 + 0.35 * Math.cos(p.t * 9)), col);
          if (p.best) star(c, p.x, p.y - U * 1.4 - p.t * U, U * 0.6, '#ffffff');
          c.restore();
          break;
        }
        // a newly laid pearl's gleam: a ring of light opening out over the sand, and a star that winks twice
        case 'glint': {
          const k = Math.min(1, p.t / 0.7);
          c.save(); c.globalCompositeOperation = 'lighter';
          if (k < 1) { c.globalAlpha = (1 - k) * 0.8; c.strokeStyle = p.col; c.lineWidth = Math.max(1, U * 0.35 * (1 - k)); c.beginPath(); c.ellipse(p.x, p.y, p.r * (1.4 + 5 * k), p.r * (0.5 + 1.8 * k), 0, 0, TAU); c.stroke(); }
          const w = Math.max(0, Math.sin(p.t / 1.6 * Math.PI * 2)), w2 = Math.pow(w, 3);
          c.globalAlpha = w2; star(c, p.x + p.r * 0.35, p.y - p.r * 0.45, U * 1.6 * (0.5 + 0.5 * w), '#ffffff');
          c.restore();
          break;
        }
        case 'ember': { const k = p.t / p.life; c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,${150 + Math.round(80 * (1 - k))},80,${1 - k})`; c.beginPath(); c.arc(p.x, p.y, U * 0.35 * (1 - k * 0.5), 0, TAU); c.fill(); c.restore(); break; }
        case 'petal': {
          const a = Math.min(1, p.t * 3) * (1 - Math.max(0, p.t / p.life - 0.6) / 0.4), s = U * 0.7 * p.s;
          c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.r);
          c.fillStyle = p.grey ? '#c8bcc8' : '#f6e4f6'; c.beginPath(); c.ellipse(0, 0, s, s * 0.45, 0, 0, TAU); c.fill();
          c.restore(); break;
        }
        case 'ruffle': {
          // a little grey cloud with a scribble in it: a harrumph, not a fight
          const q = p.t / 1.7, a = Math.min(1, p.t * 6) * (1 - Math.max(0, q - 0.55) / 0.45), s = U * 0.95 * p.s * (0.75 + 0.25 * Math.min(1, p.t * 4));
          c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(Math.sin(p.t * 9) * 0.06);
          c.fillStyle = 'rgba(196,202,228,0.95)';
          c.beginPath(); c.arc(-s * 0.62, s * 0.05, s * 0.5, 0, TAU); c.arc(0, -s * 0.3, s * 0.68, 0, TAU); c.arc(s * 0.66, s * 0.05, s * 0.48, 0, TAU); c.arc(0, s * 0.2, s * 0.55, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(52,60,92,0.85)'; c.lineWidth = Math.max(1, s * 0.15); c.lineJoin = 'round'; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-s * 0.5, s * 0.05); c.lineTo(-s * 0.18, -s * 0.28); c.lineTo(s * 0.06, s * 0.08); c.lineTo(s * 0.4, -s * 0.26); c.stroke();
          c.restore(); break;
        }
        case 'note': {
          // a little musical note in gold, rocking as it rises
          const k = p.t / p.life, a = Math.min(1, p.t * 3) * (1 - Math.max(0, k - 0.6) / 0.4), s = U * 0.55 * p.s;
          c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(Math.sin(p.t * 3 + p.ph) * 0.2);
          c.shadowColor = 'rgba(255,220,140,0.9)'; c.shadowBlur = U * 0.8; c.fillStyle = '#ffe6a0'; c.strokeStyle = '#ffe6a0'; c.lineWidth = s * 0.35; c.lineCap = 'round';
          c.beginPath(); c.ellipse(0, 0, s, s * 0.72, -0.4, 0, TAU); c.fill();
          c.beginPath(); c.moveTo(s * 0.9, -s * 0.2); c.lineTo(s * 0.9, -s * 3.2);
          if (p.two) { c.lineTo(s * 3.4, -s * 3.8); c.lineTo(s * 3.4, -s * 0.8); c.stroke(); c.beginPath(); c.ellipse(s * 2.5, -s * 0.6, s, s * 0.72, -0.4, 0, TAU); c.fill(); }
          else { c.quadraticCurveTo(s * 2.4, -s * 2.4, s * 2, -s * 1.2); c.stroke(); }
          c.restore(); break;
        }
        case 'ink': { const k = p.t / p.life, a = 0.5 * (1 - k) * Math.min(1, p.t * 5); const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(30,22,34,${a})`); g.addColorStop(1, 'rgba(30,22,34,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); break; }
        case 'bolt': {
          const tt = p.t - (p.delay || 0);
          if (tt < 0) break;
          const a = 1 - tt / p.life;
          c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.lineCap = 'round';
          for (const [w, col] of [[U * 0.5, `rgba(120,200,255,${0.35 * a})`], [U * 0.16, `rgba(235,250,255,${a})`]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
          c.restore(); break;
        }
        case 'text': { const a = 1 - Math.max(0, p.t - 0.8) / 0.6; c.save(); c.globalAlpha = a; c.font = `700 ${Math.round(U * 2.2)}px Livvic, system-ui, sans-serif`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,20,30,0.7)'; c.strokeText(`+${p.v}`, p.x, p.y); c.fillStyle = '#ffe9a8'; c.fillText(`+${p.v}`, p.x, p.y); c.restore(); break; }
        case 'ring': { const a = (1 - p.t / p.life) * 0.85; c.save(); c.translate(p.x, p.y); c.rotate(-0.15); c.beginPath(); c.ellipse(0, 0, p.r * 0.42, p.r, 0, 0, TAU); c.strokeStyle = `rgba(225,245,255,${a})`; c.lineWidth = Math.max(1.5, U * 0.5); c.stroke(); c.restore(); break; }
        case 'jet': { const k = p.t / 0.6; c.save(); c.strokeStyle = `rgba(220,245,255,${0.9 * (1 - k)})`; c.lineWidth = Math.max(1.2, U * 0.35); c.lineCap = 'round'; c.beginPath(); const e = Math.min(1, k * 2.2); c.moveTo(p.x, p.y); c.quadraticCurveTo(lerp(p.x, p.tx, 0.4), Math.min(p.y, p.ty) - U * 3, lerp(p.x, p.tx, e), lerp(p.y, p.ty, e)); c.stroke(); c.restore(); break; }
        case 'sand': { const k = p.t / p.life; c.fillStyle = `rgba(${p.col},${0.55 * (1 - k)})`; c.beginPath(); c.arc(p.x, p.y, U * (0.3 + k * 0.5), 0, TAU); c.fill(); break; }
        case 'ripple': { const k = p.t / 1.1; c.save(); c.strokeStyle = `rgba(235,248,255,${0.6 * (1 - k)})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(p.x, p.y, U * (1 + k * 6) * p.s, U * (0.25 + k * 0.8) * p.s, 0, 0, TAU); c.stroke(); c.restore(); break; }
        case 'drop': c.fillStyle = 'rgba(225,245,255,0.8)'; c.beginPath(); c.arc(p.x, p.y, U * 0.25, 0, TAU); c.fill(); break;
        case 'tap': { const k = p.t / 0.8; c.save(); c.strokeStyle = `rgba(235,248,255,${0.5 * (1 - k)})`; c.lineWidth = 1.5; for (const o of [0, 0.25]) { const kk = clamp(k - o, 0, 1); if (kk <= 0) continue; c.beginPath(); c.arc(p.x, p.y, U * (0.6 + kk * 4.5), 0, TAU); c.stroke(); } c.restore(); break; }
      }
    }
  }
  function drawSelection() {
    const f = sel;
    if (!f || f.leaving) return;
    const zs = 1 - f.z * 0.2, rx = Math.max(f.dw * 0.58 * zs, U * 3.6), ry = Math.max(f.dh * 0.62 * zs, U * 3), p = 0.5 + 0.5 * Math.sin(T * 3);
    ctx.save();
    ctx.strokeStyle = `rgba(232,196,108,${0.55 + p * 0.3})`; ctx.lineWidth = 1.6; ctx.shadowColor = 'rgba(232,196,108,0.8)'; ctx.shadowBlur = 8;
    ctx.setLineDash([U * 1.6, U * 1.1]); ctx.lineDashOffset = -T * U * 3;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e8c46c';
    const ty = f.y - ry - U * 1.2 - p * U * 0.5;
    ctx.beginPath(); ctx.moveTo(f.x - U * 0.8, ty - U * 0.9); ctx.lineTo(f.x + U * 0.8, ty - U * 0.9); ctx.lineTo(f.x, ty); ctx.closePath(); ctx.fill();
    ctx.restore();
    const m = mateOf(f.uid), mf = m !== undefined && byUid(m);
    if (mf) { ctx.save(); ctx.globalAlpha = 0.85; heartPath(ctx, mf.x, mf.y - Math.max(mf.dh * 0.6, U * 3) - U, U * 1.1); ctx.fillStyle = '#ff8ab4'; ctx.fill(); ctx.restore(); }
  }
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(sc.bg, 0, 0, W, H);
    TankEnv.back(ctx, sc, T);
    shadows();
    const order = fish.slice().sort((a, b) => b.z - a.z);
    fishLayer(order.filter(f => f.z >= 0.5), sc.tint.far);
    TankEnv.mid(ctx, sc, T);
    // decorations stand in front of the tank's own decor, never behind it, with the lilies among them
    Deco.draw(ctx, sc, T, lilyLayers());
    fishLayer(order.filter(f => f.z < 0.5), sc.tint.near);
    Deco.drawFx(ctx, sc, T);
    glows();
    ctx.save(); ctx.clip(sc.clip); drawParts(); drawLilyLink(); drawLaying(); ctx.restore();
    TankEnv.front(ctx, sc, T, () => { ctx.save(); ctx.clip(sc.clip); drawPearls(); ctx.restore(); });
    drawStickers();
    drawSelection();
    drawGather();
  }

  /* ================= Each frame ================= */
  function update(dt) {
    T += dt;
    TankEnv.step(sc, dt, T, envApi);
    Deco.step(sc, dt, T, envApi);
    stepHold(dt);
    stepLilies(dt);
    stepLilyLink(dt);
    moments(dt);
    socialT -= dt;
    if (socialT <= 0) { socialT = 0.12; socialTick(0.12); }
    for (const f of fish) {
      think(f, dt);
      f.puff = f.react && f.react.kind === 'puff' ? Math.min(1, f.puff + dt * 3) : Math.max(0, f.puff - dt * (f.int && f.int.kind === 'puff' ? 0 : 0.5));
      f.flare = f.int && f.int.kind === 'flare' ? f.flare : f.react && f.react.kind === 'flare' ? 1 : Math.max(0, f.flare - dt * 1.5);
      f.glow = f.react && ['glow', 'ember', 'pulse', 'zap', 'sing'].includes(f.react.kind) ? 1 : Math.max(0, f.glow - dt * 0.6);
      f.wobble = Math.max(0, f.wobble - dt * 0.9); f.gulp = Math.max(0, f.gulp - dt * 2.2); f.flash = Math.max(0, f.flash - dt * 1.6);
      f.blush = Math.max(0, f.blush - dt * 0.35); f.trail = Math.max(0, f.trail - dt);
      if (f.grow != null) { f.grow += dt / 3.5; if (f.grow >= 1) f.grow = null; }
      if (f.cocoon > 0 && !(f.react && f.react.kind === 'bubble')) f.cocoon = Math.max(0, f.cocoon - dt * 2);
      if (f.react && f.react.kind === 'glide' && Math.random() < dt * 10) sparkle(f.x - f.face * f.len * 0.4, f.y, 'rgba(255,255,255,0.8)', 1, 0.5);
      if (f.trail > 0 && Math.random() < dt * 16) TankEnv.bubble(sc, f.x - f.flip * f.len * 0.5, f.y, U * rand(0.15, 0.35), { z: f.z });
      if (f.leaving) f.alpha = clamp(1 - (f.leaving.t - 0.5) / 1.1, 0, 1);
    }
    for (const I of ints.slice()) interact(I, dt);
    for (const f of fish) move(f, dt);
    fish = fish.filter(f => !(f.leaving && f.leaving.t > 1.7));
    stepParts(dt);
    if ((ambT -= dt) <= 0) { ambT = rand(3, 7); play('tankAmb', sc.id); }
  }

  /* ================= What decor can ask of the fish ================= */
  const envApi = {
    play: (n, ...a) => play(n, ...a),
    ripple: (x, y, s) => ripple(x, y, s),
    scare(x, y, r) { for (const f of fish) if (!f.leaving && !f.free && Math.hypot(f.x - x, f.y - y) < r * (f.tr.Y ? 1.6 : 1)) flee(f, x, y, rand(0.8, 1.3), 2.4); },
    attract(x, y, secs, who) {
      for (const f of fish) {
        if (!(isFree(f) || f.state === 'gather')) continue;
        const ok = who === 'all' || (who === 'glow' ? f.tr.G || f.tr.C || Math.random() < 0.2 : f.tr.C || f.tr.P || Math.random() < 0.25);
        if (!ok || Math.hypot(f.x - x, f.y - y) > Math.max(sc.iw, sc.ih) * 0.65) continue;
        go(f, 'gather', secs * rand(0.8, 1.2), clamp(x + rand(-1, 1) * f.len, sc.swim.x0, sc.swim.x1), clamp(y + rand(-0.6, 0.6) * f.len * 0.6, sc.swim.y0, floorAt(x) - f.hh), 1.2);
        f.face = Math.sign(x - f.x) || f.face; f.tz = clamp(f.tz, 0.2, 0.6);
      }
    },
    lift(x, y0, y1, w, secs) {
      lifts.push({ x, y0, y1, w, t: secs, all: secs > 3 });
      if (secs > 3) for (const f of fish) if (isFree(f) && (f.tr.P || f.tr.C) && Math.abs(f.x - x) < U * 28 && !f.tr.W) visit(f, { kind: 'ride', x, y: y1 - U * 2, z: 0.5 });
    },
    procession(kind, n, poi) {
      const P = poi ? [poi] : sc.pois.filter(p => p.kind === 'through' && !p.deco);
      if (!P.length) return;
      const p = pick(P), s0 = p.path[0];
      const line = fish.filter(f => isFree(f) && !f.tr.W && !f.tr.V && !f.tr.J).sort((a, b) => Math.hypot(a.x - s0[0], a.y - s0[1]) - Math.hypot(b.x - s0[0], b.y - s0[1])).slice(0, n);
      line.forEach((f, i) => { visit(f, p); f.boost = 1.25 - i * 0.04; f.dur = 24; });
    },
    look(x, y, secs) { for (const f of fish) if (!f.leaving && !f.free && f.state !== 'social') { go(f, 'look', secs * rand(0.8, 1.3), f.x, f.y, 0.3); f.face = Math.sign(x - f.x) || f.face; f.faceLock = secs; } },
    pearl(x, y, v, r) {
      if (!isOpen || GV) return;
      const d = addDrop(clamp((x - sc.ix0) / sc.iw, 0.04, 0.96), v, r);
      if (!d) return;
      falling.set(d.k, { x0: x, y0: y, y, vy: -U * 6, bounce: 0 });
      sparkle(x, y, (RARITIES[r] || RARITIES.rare).color, 6);
      play('pearlDrop', 2);
    },
    sparkle: (x, y, col, n) => sparkle(x, y, col, n),
    twirl(x, y, r) { for (const f of fish) if (isFree(f) && !f.tr.W && Math.hypot(f.x - x, f.y - y) < r) { startReact(f, 'spin', f.x, f.y); if (Math.random() < 0.3) heart(f.x, f.y - f.dh * 0.6, 0.6); } },
    party() { for (const f of fish) if (!f.leaving && !f.free) { if (f.int) endInt(f.int); startReact(f, 'spin', f.x, f.y); f.glow = 1; if (Math.random() < 0.5) heart(f.x, f.y - f.dh * 0.6, 0.7); } },
    event(kind) { if (kind === 'anemone') { const p = sc.pois.find(q => q.kind === 'anemone'); for (const f of fish) if (p && f.id === 'clownfish' && !f.leaving && !f.free) { if (f.int) endInt(f.int); visit(f, p); f.boost = 2.3; } } },
    /* The scenery's treasures (the reef's clam and chest, the wreck's chest, the palace's moon gate) give
       pearls now and then. In a friend's aquarium they are the friend's: they open, bubble and glow for a
       visitor as ever, but never have a pearl to give (and a visit never sets their clocks). */
    ready: key => !GV && Date.now() >= ((S.decor || {})[key] || 0),
    use(key, ms) { if (GV) return; S.decor = S.decor || {}; S.decor[key] = Date.now() + ms; dirty = true; badge('treasure', { key }); },
  };

  /* ================= Pointer ================= */
  // a point in the tank, as a point on the screen
  function toClient(x, y) { const b = cv.getBoundingClientRect(); return { x: b.left + x * b.width / W, y: b.top + y * b.height / H }; }
  function local(e) {
    const b = cv.getBoundingClientRect();
    let x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height;
    // through the bowl's lens, a point on screen shows what is a little nearer its middle
    if (sc && sc.gl && sc.bowl) {
      const B = sc.bowl, dx = (x - B.cx) / B.R, dy = (y - B.cy) / B.R, r2 = dx * dx + dy * dy;
      if (r2 < 1) { const k = 0.9 + 0.1 * r2 * r2; x = B.cx + dx * k * B.R; y = B.cy + dy * k * B.R; }
    }
    return [x, y];
  }
  /* A press that stays put becomes a hold (an eddy that draws pearls in); one that moves becomes a sweep
     (gathering every pearl it passes over, while curious fish follow the finger); a quick press is a tap. */
  function onDown(e) {
    if (!sc) return;
    const [x, y] = local(e);
    if (placing) aimPlacing(x, y);
    down = { x, y, lx: x, ly: y, t: performance.now(), moved: false };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    clearTimeout(holdT);
    holdT = setTimeout(() => { if (down && !down.moved && view === 'tank' && !placing) { hold = { x: down.lx, y: down.ly, t: 0, r: U * 4 }; down.held = true; } }, 230);
  }
  function onMove(e) {
    const [x, y] = local(e);
    ptrTo[0] = clamp(x / W, 0, 1); ptrTo[1] = clamp(y / H, 0, 1);
    if (placing) { aimPlacing(x, y); if (down) { down.lx = x; down.ly = y; } return; }
    if (!down) return;
    if (!down.moved && !hold && Math.hypot(x - down.x, y - down.y) > 10) {
      down.moved = true;
      clearTimeout(holdT);
      // a finger trailed through the water: the curious and the playful follow it
      for (const f of fish) if (isFree(f) && (f.tr.C || f.tr.P) && !f.tr.W) { go(f, 'chase', 8, x, y, 1.5); f.tz = 0.15; }
    }
    if (hold) { hold.x = x; hold.y = y; }
    else if (down.moved) {
      sweep(down.lx, down.ly, x, y);
      drag = { x: clamp(x, sc.swim.x0, sc.swim.x1), y: clamp(y, sc.swim.y0, floorAt(x)) };
      if (Math.random() < 0.3) TankEnv.bubble(sc, drag.x, drag.y, U * rand(0.1, 0.25), { z: 0.1 });
    }
    down.lx = x; down.ly = y;
  }
  function onUp(e) {
    clearTimeout(holdT);
    if (!down) return;
    const [x, y] = local(e), quick = performance.now() - down.t < 650;
    if (placing) { down = null; placeSticker(x, y); return; }
    if (!down.moved && !down.held && quick) tapAt(x, y);
    if (hold && hold.t > 0.15) seenGather();
    down = null; drag = null; hold = null;
  }
  // after the first gather by sweep or hold, the pearl hint has done its job
  function seenGather() { if (!S.swept) { S.swept = true; dirty = true; } }
  function tapAt(x, y) {
    // a sticker on the glass, in front of everything
    const stk = stickerAt(x, y);
    if (stk) { showStickPop(stk); return; }
    hideStickPop();
    // a pearl on the sand (generously, for fingers)
    let best = null, bd = Infinity;
    for (const d of drops) { const p = pearlPos(d), dd = Math.hypot(p.x - x, p.y - y); if (dd < Math.max(U * 3, 22) + p.r && dd < bd) { bd = dd; best = d; } }
    if (best) { collect(best); return; }
    const hit = f => {
      if (f.leaving || f.alpha < 0.5) return false;
      const zs = 1 - f.z * 0.2, rx = Math.max(f.dw * 0.42 * zs, 12), ry = Math.max(f.dh * 0.4 * zs, 11);
      return ((x - f.x) / rx) ** 2 + ((y - f.y) / ry) ** 2 <= 1;
    };
    // fish in view come first, nearest first; then decor; then fish tucked away in a hiding place
    const order = fish.slice().sort((a, b) => a.z - b.z);
    let f = order.find(q => !q.hide && hit(q));
    if (f) { select(f, x, y); return; }
    const lily = lilyAt(x, y);
    if (lily) { tapLily(lily); return; }
    const dh = Deco.hit(sc, x, y);
    if (dh) { Deco.tap(sc, x, y, envApi); badge('decotap', { id: dh.id }); return; }
    if (TankEnv.tap(sc, x, y, envApi)) return;
    f = order.find(q => hit(q));
    if (f) { select(f, x, y); return; }
    tapWater(x, y);
  }
  function select(f, x, y) {
    const again = sel === f;
    sel = f;
    if (!$('#breed-intro').hidden) { hideIntro(); if (!S.breedIntro) breedIntro(9000); }
    badge('tap', { id: f.id });
    reactTo(f, x, y);
    if (!again) { play('select'); const L = lilyHere(f.uid); if (L && !(lilyLink && lilyLink.L === L)) lilyLink = { L, t: 0, quiet: true }; }
    renderCard(true);
  }
  function tapWater(x, y) {
    if (!sc.inWater(x, y)) return;
    parts.push({ kind: 'tap', x, y, t: 0 });
    play('glass');
    if (sel) { sel = null; renderCard(); }
    for (const f of fish) {
      if (!(isFree(f) || f.state === 'gather')) continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (f.tr.Y && d < U * 24) { flee(f, x, y, 1.2, 2.4); continue; }
      if ((f.tr.C || f.tr.P) && d < Math.max(sc.iw, sc.ih) * 0.55 && Math.random() < 0.85) {
        go(f, 'gather', rand(2.5, 4), clamp(x - Math.sign(x - f.x || 1) * f.len * 0.7, sc.swim.x0, sc.swim.x1), clamp(y, sc.swim.y0, floorAt(x) - f.hh), 1.3);
        f.tz = 0.1;
      }
    }
  }

  /* ================= Interface ================= */
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>';
  const tankDef = () => TANKS[here];
  const multi = () => api.save.netTier > 0;
  const an = name => (/^[aeiou]/i.test(name) ? 'an' : 'a');
  const MOVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/></svg>';
  function since(at) {
    const m = (Date.now() - (at || Date.now())) / 60e3;
    if (m < 60) return 'Arrived a little while ago';
    if (m < 60 * 24) { const h = Math.round(m / 60); return `In your care for ${h} hour${h === 1 ? '' : 's'}`; }
    const d = Math.round(m / 1440);
    return `In your care for ${d} day${d === 1 ? '' : 's'}`;
  }
  function renderHead() {
    const T0 = tankDef();
    $('#tank-title').textContent = T0.name;
    $('#tank-sub').textContent = T0.blurb;
    renderVisit();
    $('#tank-pearls').hidden = !!GV;
    if (GV) { $('#tank-lilies').hidden = true; return; }
    $('#tank-pearls').innerHTML = pearlsHTML(api.save.pearls);
    const n = lilyCount(), young = nursery().length, el = $('#tank-lilies'), w = waiting().length;
    el.innerHTML = `${w ? `<button type="button" class="young-btn lodge-btn" data-lodge>${w} ${w === 1 ? 'fish' : 'fish'} waiting at the Lodge</button>` : ''}${young && (!hatch || hatch.stage === 'fade') ? `<button type="button" class="young-btn" data-young>🥚 ${young} young ${young === 1 ? 'one' : 'ones'} waiting</button>` : ''}${n || lilies().length ? `<span class="lily-chip"${tipAttr('Moonlilies: plant one beside a mated pair to raise young')}>${LILY_SVG}<b>${n}</b></span>` : ''}`;
    el.hidden = !el.innerHTML;
  }
  /* The tank tabs: one per tank you own, with how full it is and a pearl when pearls wait on its sand
     (gold when its sand is full), and "All fish" for the list of every fish. Only shown with two or
     more tanks. */
  let tabSig = '';
  let tabDots = {};
  function renderTabs() {
    const el = $('#tank-tabs'), s = api.save;
    if (!multi()) { el.hidden = true; tabSig = ''; return; }
    const P = pending(), all = view === 'list' && listAll;
    // (a tank whose pearls have just been gathered: its dot pops away)
    const was = tabDots;
    tabDots = {};
    for (const T of P.tanks) tabDots[T.t] = T.pearls > 0;
    const sig = [here, all, s.net.length, P.tanks.map(T => `${T.fish}.${T.pearls > 0}.${T.full}.${hungry(T.t)}`).join(',')].join('|');
    if (sig === tabSig) return;
    tabSig = sig;
    // (a friend's aquarium is looked at tank by tank, with no list of every fish)
    let h = GV ? '' : `<button type="button" class="filter tank-tab${all ? ' on' : ''}" data-tab="all" aria-pressed="${all}">All fish <small>${s.net.length}/${tanksRoom(s.netTier)}</small></button>`;
    for (const T of P.tanks) {
      const on = !all && T.t === here, name = TANKS[T.t].name;
      const hg = hungry(T.t), say = `${name}: ${T.fish} of ${T.cap} fish${hg ? ', hungry' : ''}${T.full ? ', its sand is full of pearls' : T.pearls ? ', pearls waiting' : ''}`;
      h += `<button type="button" class="filter tank-tab${on ? ' on' : ''}${T.fish >= T.cap ? ' full-tank' : ''}" data-tab="${T.t}" aria-pressed="${on}" aria-label="${esc(say)}">${hg ? `<i class="tt-hungry" aria-hidden="true">${FOOD.hungry}</i>` : ''}${T.pearls ? `<i class="tt-dot${T.full ? ' full' : ''}" aria-hidden="true"></i>` : was[T.t] && T.t === here ? '<i class="tt-dot gone" aria-hidden="true"></i>' : ''}${esc(name)} <small>${T.fish}/${T.cap}</small></button>`;
    }
    el.innerHTML = h;
    el.hidden = false;
    const on = el.querySelector('.on');
    if (on) { const l = on.offsetLeft - el.offsetLeft, r = l + on.offsetWidth; if (l < el.scrollLeft || r > el.scrollLeft + el.clientWidth) el.scrollTo({ left: l - 24, behavior: 'smooth' }); }
  }
  function onTabs(e) {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    closeMove();
    play('click');
    if (b.dataset.tab === 'all') {
      if (view === 'list' && listAll) return;
      listAll = true;
      staggerList = true;
      if (view !== 'list') { view = 'list'; sel = null; UIFX.swap($('#m-tank .card'), $('#tank-stage'), renderUI, 1); }
      else UIFX.swap($('#m-tank .card'), $('#tank-stage'), renderUI, 1);
      return;
    }
    const t = +b.dataset.tab;
    const was = view === 'list' && listAll;
    listAll = false;
    if (t === here && !was) return;
    // the new tank (or this tank's list) slides in from its side of the tabs
    const dir = was ? -1 : Math.sign(t - here);
    if (view === 'list') staggerList = true;
    if (t !== here && !was && view === 'tank') visitTank(t, null, dir);
    else UIFX.swap($('#m-tank .card'), $('#tank-stage'), () => { if (t !== here) switchTank(t); renderUI(); }, dir);
  }
  function renderBar() {
    const s = api.save, all = view === 'list' && listAll, room = tanksRoom(s.netTier), cap = TANKS[here].cap, n = fishIn(here).length;
    // (places kept for fish in your Marketplace offers count as taken: js/trade.js)
    const H = GV ? 0 : held(), kept = H ? ` <span class="tc-kept"${tipAttr('Kept for the fish in your Marketplace offers, so they have room whether the offer is taken or comes back')}>+ ${H} kept for offers</span>` : '';
    if (!multi()) $('#tank-count').innerHTML = `<b>${n}</b> of ${cap} fish${kept}`;
    else if (all) $('#tank-count').innerHTML = `<b>${s.net.length}</b> of ${room} fish in ${s.netTier + 1} tanks${kept}`;
    else $('#tank-count').innerHTML = `<b>${n}</b> of ${cap} here <span class="wide-only">· ${s.net.length} of ${room} in all</span>${kept}`;
    const k = all || !multi() ? (s.net.length + H) / room : n / cap;
    $('#tank-capbar').style.width = Math.min(100, k * 100) + '%';
    $('#tank-cap').classList.toggle('full', k >= 1);
    const loose = (all ? s.net : fishIn(here)).filter(f => !f.fav), total = loose.reduce((a, f) => a + Events.sale(f), 0), armed = Date.now() - sellAllArmed < 3200;
    const b = $('#tank-sellall');
    b.disabled = !loose.length;
    b.classList.toggle('armed', armed);
    b.innerHTML = armed ? `Tap again to sell ${loose.length} fish${all && multi() ? ' from every tank' : ''}`
      : !multi() ? `<span>Sell <span class="wide-only">all </span>unstarred ·</span>${pearlsHTML(total)}`
      : all ? `<span>Sell <span class="wide-only">every </span>unstarred ·</span>${pearlsHTML(total)}`
      : `<span>Sell unstarred <span class="wide-only">here </span>·</span>${pearlsHTML(total)}`;
    const v = $('#tank-view');
    v.setAttribute('aria-pressed', view === 'list' ? 'true' : 'false');
    v.querySelector('span').textContent = view === 'list' ? 'Tank' : 'List';
    $('#tank-feed').hidden = view === 'list';
    for (const id of ['#tank-decor', '#tank-view', '#tank-sellall']) $(id).hidden = !!GV;
    $('#tank-gift').hidden = !GV || view === 'list';
    if (GV) {
      $('#tank-count').innerHTML = `<b>${n}</b> ${n === 1 ? 'fish' : 'fish'} here${multi() ? ` <span class="wide-only">· ${s.net.length} in all</span>` : ''}`;
      const fed = GV.hooks.fedAt(here), fb = $('#tank-feed');
      fb.classList.toggle('given', !!fed);
      fb.lastChild.textContent = fed ? 'Fed' : 'Feed';
    }
    renderRate();
  }
  /* The tank's mood and pearls an hour (every tank's, in the list of all fish), and a warm glow on the
     Feed button when this tank's fish are hungry. Kept current while you watch. */
  function renderRate() {
    const el = $('#tank-rate'), all = view === 'list' && listAll, ts = all ? tanks() : [here];
    const recs = ts.flatMap(t => fishIn(t));
    if (!recs.length) { el.hidden = true; el.innerHTML = ''; el.dataset.sig = ''; }
    else {
      let r = 0, m = 0;
      for (const rec of recs) { const md = moodOf(rec); r += baseYield(rec) * md.mult; m += md.mult; }
      const avg = m / recs.length, full = ts.filter(t => fishIn(t).length);
      const low = full.reduce((a, t) => satiety(t) < satiety(a) ? t : a, full[0]), sat = satiety(low);
      const hungryIn = full.filter(hungry).map(t => TANKS[t].name);
      const ms = moonShare(), moonT = ms < 1 ? ` · moonlight shared by ${api.save.net.length} fish, ${Math.round(ms * 100)}% each` : '';
      const faceT = `${moodName(avg)} on the whole · about ${rateWord(r)} pearls an hour${all ? ' from every tank' : ''}${moonT}`;
      const foodT = all && hungryIn.length ? `Hungry in the ${hungryIn.join(', ')}` : foodTip(sat, 'they');
      const ruffled = recs.filter(r => moodOf(r).rivals.length).length;
      const rufT = ruffled ? `${ruffled} ${ruffled === 1 ? 'fish is' : 'fish are'} ruffled by a tankmate. Fish that don't quite get along make a few less pearls; moving one of a pair to another tank smooths it over` : '';
      const html = `<span class="mood-icons sm" role="img" aria-label="${esc(`${faceT}. ${foodT}.${rufT ? ` ${rufT}.` : ''}`)}"><i class="mi"${tipAttr(faceT)}>${faceSVG(moodKey(avg))}</i><i class="mi"${tipAttr(foodT)}>${FOOD[foodKey(sat)]}</i>${ruffled ? `<i class="mi ruffle"${tipAttr(rufT)}>${RUFFLE_SVG}${ruffled}</i>` : ''}</span>`;
      if (el.dataset.sig !== html) { el.innerHTML = html; el.dataset.sig = html; dropTip(); }
      el.hidden = false;
    }
    const fb = $('#tank-feed'), hg = hungry(here);
    renderCool();
    fb.classList.toggle('hungry', hg && !(GV && GV.hooks.fedAt(here)));
    fb.setAttribute('aria-label', GV ? (GV.hooks.fedAt(here) ? `You fed ${GV.name}'s fish here` : `Feed ${GV.name}'s fish${hg ? ': they are hungry' : ''}`) : hg ? 'Feed: your fish are hungry' : 'Feed');
  }
  /* The little pictures explain themselves: hover one with a mouse, or tap it, and a word or two
     appears above it. */
  let tipEl = null, tipOn = null, tipT = 0, tipPtr = 'mouse';
  function placeTip(text, r) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'mood-tip'; tipEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(tipEl); }
    tipEl.textContent = text;
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const x = clamp(r.left + r.width / 2 - w / 2, 8, window.innerWidth - w - 8), y = r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8;
    tipEl.style.left = `${Math.round(x)}px`; tipEl.style.top = `${Math.round(y)}px`;
    tipEl.classList.add('on');
    clearTimeout(tipT);
  }
  function showTip(el, linger) {
    placeTip(el.dataset.tip, el.getBoundingClientRect());
    tipOn = el;
    if (linger) tipT = setTimeout(hideTip, 2800);
  }
  // words over a spot in the tank (a point on the page), for a while
  function tipText(text, at, ms = 3200) {
    placeTip(text, { left: at.x, right: at.x, top: at.y, bottom: at.y, width: 0 });
    tipOn = null;
    tipT = setTimeout(hideTip, ms);
  }
  function hideTip() { clearTimeout(tipT); tipOn = null; if (tipEl) tipEl.classList.remove('on'); }
  // a redraw that took away what the tip points at takes the tip too
  const dropTip = () => { if (tipOn && !tipOn.isConnected) hideTip(); };
  function onTipOver(e) {
    if (e.pointerType !== 'mouse') return;
    const t = e.target.closest('[data-tip]');
    if (t && t !== tipOn) showTip(t, false);
  }
  function onTipOut(e) {
    if (e.pointerType !== 'mouse' || !tipOn) return;
    const t = e.target.closest('[data-tip]');
    if (t === tipOn && !(e.relatedTarget && t.contains(e.relatedTarget))) hideTip();
  }
  // hover (or tap) anything with a data-tip inside root to see its words
  function tipsOn(root) {
    root.addEventListener('pointerdown', e => { tipPtr = e.pointerType || 'mouse'; }, true);
    root.addEventListener('pointerover', onTipOver);
    root.addEventListener('pointerout', onTipOut);
    root.addEventListener('click', onTipTap);
  }
  function onTipTap(e) {
    const t = e.target.closest('[data-tip]'), touch = tipPtr !== 'mouse';
    // a click that redrew what it landed on (a button in a panel) has nothing left to point a tip at
    if (t && !t.isConnected) { hideTip(); return; }
    if (t) { if (tipOn === t && touch) hideTip(); else showTip(t, touch); }
    else if (tipOn) hideTip();
  }
  /* The first few times pearls are waiting, a hint says how to gather them. */
  let pearlHinted = false;
  function renderPearlHint() {
    let on = 0;
    for (const d of drops) if (!falling.has(d.k)) on++;
    if (!pearlHinted && !S.swept && on >= 2 && view === 'tank' && $('#tank-hint').hidden) { pearlHinted = true; $('#pearl-hint').hidden = false; }
    if (S.swept && !$('#pearl-hint').hidden) $('#pearl-hint').hidden = true;
  }
  /* A fish whose mate, or best friend, lives in another tank misses them. */
  function missing(rec) {
    const m = mateRec(rec);
    if (m) return tankOf(m) !== tankOf(rec) ? { rec: m, mate: true } : null;
    const b = bondsOf(rec.uid).find(q => q.v >= 80 && fishRec(q.uid));
    return b && tankOf(fishRec(b.uid)) !== tankOf(rec) ? { rec: fishRec(b.uid), mate: false } : null;
  }
  /* A fish's genes, as it shows them: its shimmer form, a carrier's hint, and its generation if raised here. */
  const LILY_SVG = '<svg class="lily-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5c-.4-3.6-.2-6.2.8-8.3" fill="none" stroke="#5fae86" stroke-width="1.6" stroke-linecap="round"/><path d="M12 13.5C9.2 12.6 7.4 10 7.6 6.2c2.4.8 4 2.6 4.4 5 .4-2.4 2-4.2 4.4-5 .2 3.8-1.6 6.4-4.4 7.3z" fill="#f1dcf6" stroke="#b48ad0" stroke-width=".9"/><path d="M12 12.6c-1.5-1.5-2-3.7-1.2-6.6 1.6 1.6 2 3.8 1.2 6.6z" fill="#fff6fb" stroke="#b48ad0" stroke-width=".8"/><circle cx="12" cy="11.6" r=".9" fill="#ffd27a"/></svg>';
  function geneHTML(rec) {
    const out = [];
    if (rec.v) out.push(`<em class="gene shiny"${tipAttr('A shimmer form, rare as anything in the wild')}>✨ ${esc(FishGL.formName(rec.id, rec.v))}</em>`);
    else if (rec.known) out.push(`<em class="gene carrier"${tipAttr('A shimmering parent passed its shimmer on: paired with another carrier, its young may shimmer')}>✧ Carries the shimmer</em>`);
    else if (rec.tell) out.push(`<em class="gene carrier"${tipAttr('A faint shimmer in its scales: it carries the shimmer, hidden. Paired with another carrier, its young may shimmer')}>✧ Faint shimmer</em>`);
    if (rec.gen) out.push(`<em class="gene bred"${tipAttr(`Raised in ${GV ? `${GV.name}'s` : 'your'} aquarium${rec.gen > 1 ? `, its family's ${rec.gen === 2 ? 'second' : rec.gen === 3 ? 'third' : `${rec.gen}th`} generation` : ''}`)}>Bred${rec.gen > 1 ? ` · gen ${rec.gen}` : ''}</em>`);
    return out.length ? `<p class="fc-genes">${out.join('')}</p>` : '';
  }
  /* Breeding, on a mated fish's card: a Moonlily to plant, or its bloom so far. */
  let plantArmed = 0;
  function breedHTML(rec) {
    const m = mateRec(rec);
    if (!m) return '';
    const L = lilyOf(rec.uid), now = Date.now();
    if (L && !L.res) {
      const k = clamp((now - L.at) / (L.end - L.at), 0, 1), { p } = lilyOdds(L), fretful = moodOf(rec).rivals.length || moodOf(m).rivals.length;
      if (fretful) return `<div class="fc-breed blooming"><span class="fb-ico">${LILY_SVG}</span><div class="fb-main"><b>Their Moonlily is blooming</b><span class="fb-bar" aria-hidden="true"><i style="width:${(k * 100).toFixed(1)}%"></i></span><small>${hoursText(L.end - now)} to go · ${hopeWord(p)}. ${moodOf(rec).rivals.length ? 'This one' : 'Its mate'} is ruffled by a tankmate</small></div></div>`;
      return `<div class="fc-breed blooming"><span class="fb-ico">${LILY_SVG}</span><div class="fb-main"><b>Their Moonlily is blooming</b><span class="fb-bar" aria-hidden="true"><i style="width:${(k * 100).toFixed(1)}%"></i></span><small>${hoursText(L.end - now)} to go · ${hopeWord(p)}${p < 0.62 ? '. Feed them and keep friends near' : ''}</small></div></div>`;
    }
    if (L && L.res) return `<div class="fc-breed"><span class="fb-ico">${LILY_SVG}</span><div class="fb-main"><b>Their Moonlily has closed</b><small>${L.t === here ? 'Watch it open' : `In the ${esc(TANKS[L.t].name)}`}</small></div></div>`;
    const c = canPlant(rec);
    if (c.why === 'apart') return `<p class="fc-breed-note">${LILY_SVG}Together in one tank, these mates could raise young.</p>`;
    const armed = Date.now() - plantArmed < 3200;
    const btn = c.ok ? `<button type="button" class="lily-btn${armed ? ' armed' : ''}" data-tk="plant">${LILY_SVG}${armed ? 'Tap again to plant' : `Plant a Moonlily <small>you have ${lilyCount()}</small>`}</button>`
      : c.why === 'none' ? `<button type="button" class="lily-btn ghost" data-tk="getlily">${LILY_SVG}Get a Moonlily</button>`
      : c.why === 'room' ? '<small class="fb-why">Make room for a young one first</small>' : '';
    const fretful = moodOf(rec).rivals.length || moodOf(m).rivals.length;
    return `<div class="fc-breed${Date.now() - introGlow < 8000 ? ' lead' : ''}"><div class="fb-main"><b>These mates could raise young</b>${fretful ? `<small>${moodOf(rec).rivals.length ? 'This one' : 'Its mate'} is ruffled by a tankmate: a calmer tank would give a Moonlily a better chance.</small>` : `<small class="fb-more">A Moonlily planted beside them blooms for ${LILY.hours} hours; the happier they are, the likelier it brings new life.</small>`}</div>${btn}</div>`;
  }
  let cardSig = '';
  function renderCard(force) {
    const el = $('#fish-card');
    if (!sel || sel.leaving || view !== 'tank' || !isOpen) { if (!el.hidden && !UIFX.leaving(el)) UIFX.overlay(el, false, dockCard); cardSig = ''; cardUid = null; cardRect = cardZone = null; zoneFor = null; dockCard(); return; }
    const f = sel, rec = f.rec, sp = f.sp, R = RARITIES[sp.rarity], c = api.save.caught[f.id] || {};
    const tags = [];
    if (c.best && rec.kg >= c.best) tags.push('Heaviest');
    if (c.len && rec.cm >= c.len) tags.push('Longest');
    const bonds = bondsOf(f.uid).filter(b => fishRec(b.uid)).slice(0, 3);
    const armedS = Date.now() - sellArmed < 3200, armedR = Date.now() - releaseArmed < 3200;
    const bondHTML = bonds.map(b => {
      const o = fishRec(b.uid), name = SPECIES[o.id].name, label = b.v > 100 ? 'Mates' : BOND.slice(1).find(([v]) => b.v >= v)[1], away = tankOf(o) !== here;
      return `<li><button type="button" class="fc-bond${b.v > 100 ? ' mates' : ''}" data-tk="goto" data-uid="${b.uid}">${b.v > 100 ? '<span aria-hidden="true">💕</span>' : '<i aria-hidden="true"></i>'}${label} with ${an(name)} ${esc(name)}${away ? ` <small>· ${esc(TANKS[tankOf(o)].name)}</small>` : ''}</button></li>`;
    }).join('');
    const miss = missing(rec);
    const missHTML = !miss ? '' : miss.mate ? `Misses its mate in the ${esc(TANKS[tankOf(miss.rec)].name)}. Mates make more pearls when they share a tank.`
      : `Misses its best friend, ${an(SPECIES[miss.rec.id].name)} ${esc(SPECIES[miss.rec.id].name)}, in the ${esc(TANKS[tankOf(miss.rec)].name)}.`;
    const md = moodOf(rec), nf = md.friends + md.best, rate = baseYield(rec) * md.mult, tr = tankRate(tankOf(rec));
    const rivals = md.rivals.map(fishRec).filter(Boolean);
    const rivalNames = rivals.map(o => `${an(SPECIES[o.id].name)} ${SPECIES[o.id].name}`);
    const rivalHTML = rivals.slice(0, 2).map(o => `<li><button type="button" class="fc-bond rival" data-tk="goto" data-uid="${o.uid}"${tipAttr('They ruffle each other\'s fins. Moving one of them to another tank smooths it over')}>${RUFFLE_SVG}Ruffled by ${an(SPECIES[o.id].name)} ${esc(SPECIES[o.id].name)}</button></li>`).join('');
    const share = Math.max(1, Math.round(100 * rate / (tr || rate || 1)));
    const T = {
      face: `${moodName(md.mult)} · pearls ×${md.mult.toFixed(1)}${moonShare() < 1 ? ` · ${Math.round(moonShare() * 100)}% of the moonlight (shared by ${api.save.net.length} fish)` : ''}`,
      food: foodTip(md.sat),
      friends: nf ? `${nf} ${nf === 1 ? 'friend' : 'friends'} in this tank${md.best ? ` · ${md.best} best` : ''}` : 'No friends in this tank yet',
      mate: md.mate === 'here' ? 'Its mate is here' : md.mate === 'away' ? `Misses its mate in the ${TANKS[tankOf(mateRec(rec))].name}` : '',
      ruffle: rivals.length ? `Ruffled by ${rivalNames.join(' and ')}: they don't quite get along, so it makes a few less pearls. Moving one of them to another tank smooths it over` : '',
      rate: `About ${rateWord(rate)} pearls an hour${share < 100 ? ` · ${share}% of this tank's` : ''}`,
    };
    const say = [T.face, T.food, T.friends, T.mate, T.ruffle, T.rate].filter(Boolean).join('. ') + '.';
    const happyHTML = `<p class="fc-status" role="img" aria-label="${esc(say)}"><span class="mood-icons"><i class="mi"${tipAttr(T.face)}>${faceSVG(moodKey(md.mult))}</i><i class="mi"${tipAttr(T.food)}>${FOOD[foodKey(md.sat)]}</i><i class="mi${nf ? '' : ' zero'}"${tipAttr(T.friends)}>${FRIENDS_SVG}${nf}</i>${md.mate ? `<i class="mi"${tipAttr(T.mate)}>${heartSVG(md.mate === 'away')}</i>` : ''}${rivals.length ? `<i class="mi ruffle"${tipAttr(T.ruffle)}>${RUFFLE_SVG}</i>` : ''}</span><span class="pgauge"${tipAttr(T.rate)}>${gaugeHTML(rate)}</span></p>`;
    const genes = geneHTML(rec), breed = GV ? '' : breedHTML(rec);
    const sig = [f.uid, rec.fav, armedS, armedR, bonds.map(b => b.uid + ':' + Math.floor(b.v / 10)).join(','), rivals.map(o => o.uid).join(','), rec.pearls || 0, missHTML, multi(), happyHTML, genes, breed, Events.sale(rec)].join('|');
    if (!force && sig === cardSig) return;
    cardSig = sig;
    const html = `<div class="fc-in">
      <div class="fc-head">
        <div class="fc-title"><h3>${esc(sp.name)}</h3>${tags.map(t => `<em class="tag">${t}</em>`).join('')}</div>
        <button type="button" class="fc-close" data-tk="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <p class="fc-meta"><i class="dot"></i>${R.name} · ${kgText(rec.kg)} · ${Math.round(rec.cm)} cm</p>
      ${genes}
      <p class="fc-mood">${temperament(f.id)}</p>
      ${happyHTML}
      ${bondHTML || rivalHTML ? `<ul class="fc-bonds">${bondHTML}${rivalHTML}</ul>` : ''}
      ${breed}
      ${missHTML ? `<p class="fc-miss">${missHTML}</p>` : ''}
      ${GV ? '' : `<p class="fc-since">${since(rec.at)}${rec.pearls ? ` · has left you ${pearlsHTML(rec.pearls)}` : ''}</p>`}
      ${GV ? '' : `<div class="fc-act">
        <button type="button" class="star-btn${rec.fav ? ' on' : ''}" data-tk="fav" aria-pressed="${rec.fav ? 'true' : 'false'}" aria-label="${rec.fav ? 'Unstar' : 'Star'} ${esc(sp.name)}">${STAR}</button>
        <button type="button" class="sell-btn${armedS ? ' armed' : ''}" data-tk="sell">${armedS ? 'Tap again to sell' : `Sell · ${pearlsHTML(Events.sale(rec))}${Events.tag(rec)}`}</button>
        ${multi() ? `<button type="button" class="secondary-btn move-btn" data-tk="move" aria-label="Move ${esc(sp.name)} to another tank">${MOVE}<span class="wide-only">Move</span></button>` : ''}
        <button type="button" class="text-btn${armedR ? ' armed' : ''}" data-tk="release">${armedR ? 'Tap again to release' : 'Release'}</button>
      </div>`}</div>`;
    el.style.setProperty('--rc', R.color);
    if (el.hidden || UIFX.leaving(el)) {
      // coming in: settle where it will sit first, then rise into view
      el.innerHTML = html;
      UIFX.overlay(el, true);
      dockCard();
      cardUid = f.uid;
      placeCard(true);
      // on a short screen (a phone held sideways) the sheet scrolls: bring the whole card into view
      requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        if (!el.hidden && (r.bottom > window.innerHeight - 4 || r.top < 0)) el.scrollIntoView({ block: 'nearest', behavior: UIFX.reduced() ? 'auto' : 'smooth' });
      });
    } else {
      // already showing: glide to the new height, and a different fish's details slide in
      const other = cardUid !== f.uid;
      cardUid = f.uid;
      UIFX.glide(() => el, () => { el.innerHTML = html; });
      if (other && !UIFX.reduced()) el.firstElementChild.classList.add('fc-swap');
    }
    dropTip();
    if (force) placeCard();
  }
  /* The card keeps one place: the bottom corner of the tank, or across the top on a narrow screen when
     the water sits low (over the bowl). It never hops about after its fish; the fish it describes
     keeps out from under it instead, swimming in the water beside or above it (see move). If its place
     has to change (the screen turned), it glides there. */
  let cardRect = null, cardUid = null, cardZone = null, zoneSide = null, zoneFor = null;
  /* On a phone the tank is about square and a fish's card is nearly as tall as it, so the card docks
     instead along the foot of the aquarium sheet: over the toolbar (which steps aside while you look at
     a fish), reaching up over the sand at the bottom of the tank, the water above left clear for the fish
     it describes. It is never taller than leaves 40% of the tank in view; anything more scrolls inside
     it, under its close button, which stays put. Everywhere else it floats in the tank's corner. */
  const dockMQ = window.matchMedia('(max-width: 560px)');
  const docked = () => $('#fish-card').parentElement !== $('#tank-stage');
  function dockCard() {
    const el = $('#fish-card'), stage = $('#tank-stage'), sheet = stage.closest('.card'), dock = dockMQ.matches;
    if (dock && el.parentElement !== sheet) { sheet.appendChild(el); el.classList.remove('top'); }
    else if (!dock && el.parentElement !== stage) { stage.insertBefore(el, $('#breed-intro')); el.style.left = el.style.width = el.style.maxHeight = ''; }
    const showing = !el.hidden && !UIFX.leaving(el);
    if (dock) {
      el.style.left = stage.offsetLeft + 'px';
      el.style.width = stage.offsetWidth + 'px';
      el.style.maxHeight = Math.max(160, sheet.clientHeight - 8 - (stage.offsetTop + stage.offsetHeight * 0.4)) + 'px';
    }
    // (a panel over the tank, moving a fish or the decorations, has the card step aside until it closes)
    sheet.classList.toggle('card-docked', dock && showing);
    sheet.classList.toggle('card-away', dock && showing && !!(moving || decorOpen || giftOpen));
  }
  function placeCard(instant) {
    const el = $('#fish-card');
    dockCard();
    if (el.hidden || !sel || UIFX.leaving(el)) { cardRect = cardZone = null; zoneFor = null; return; }
    // a short tank (a phone held sideways) gets a slimmer card
    el.classList.toggle('short', H < 380);
    const dock = docked(), top = !dock && el.offsetWidth > W * 0.6 && (sc.swim.y0 + sc.swim.y1) / 2 > H * 0.55;
    if (top !== el.classList.contains('top')) {
      const y0 = el.offsetTop;
      el.classList.toggle('top', top);
      if (!instant && !UIFX.reduced() && el.animate) el.animate([{ transform: `translateY(${y0 - el.offsetTop}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    }
    // where the card sits over the water, in the tank's own terms (docked, it is placed in the sheet)
    const st = $('#tank-stage'), ox = dock ? st.offsetLeft : 0, oy = dock ? st.offsetTop : 0;
    const r = cardRect = { x0: el.offsetLeft - ox, y0: el.offsetTop - oy, x1: el.offsetLeft - ox + el.offsetWidth, y1: Math.min(H, el.offsetTop - oy + el.offsetHeight) };
    // the open water beside or above the card: the roomiest, chosen once for each fish looked at
    const sw = sc.swim, m = 10, Z = {
      above: { x0: sw.x0, y0: sw.y0, x1: sw.x1, y1: Math.min(sw.y1, r.y0 - m) },
      below: { x0: sw.x0, y0: Math.max(sw.y0, r.y1 + m), x1: sw.x1, y1: sw.y1 },
      right: { x0: Math.max(sw.x0, r.x1 + m), y0: sw.y0, x1: sw.x1, y1: sw.y1 },
      left: { x0: sw.x0, y0: sw.y0, x1: Math.min(sw.x1, r.x0 - m), y1: sw.y1 },
    };
    const area = z => Math.max(0, z.x1 - z.x0) * Math.max(0, z.y1 - z.y0);
    if (zoneFor !== sel || !zoneSide) {
      // of the roomy ones (at least half the roomiest), the one the fish reaches soonest
      const big = Math.max(...Object.values(Z).map(area)), dist = z => Math.hypot(Math.max(z.x0 - sel.x, 0, sel.x - z.x1), Math.max(z.y0 - sel.y, 0, sel.y - z.y1));
      zoneFor = sel;
      zoneSide = Object.keys(Z).filter(k => area(Z[k]) >= big * 0.5).reduce((a, k) => (a === null || dist(Z[k]) < dist(Z[a]) ? k : a), null) || 'above';
    }
    cardZone = area(Z[zoneSide]) > 0 ? Z[zoneSide] : null;
  }
  /* The list: this tank's fish, or every fish tank by tank. */
  function rowHTML(f) {
    const s = api.save, sp = SPECIES[f.id], R = RARITIES[sp.rarity], rec = s.caught[f.id] || {}, tags = [];
    if (rec.best && f.kg >= rec.best) tags.push('Heaviest');
    if (rec.len && f.cm >= rec.len) tags.push('Longest');
    const mate = S.mates[f.uid] !== undefined, miss = mate && missing(f), md = moodOf(f), rate = baseYield(f) * md.mult;
    return `
          <li class="fishrow" style="--rc:${R.color}">
            <canvas class="fr-art" data-fish="${f.id}" data-v="${f.v || 0}" aria-hidden="true"></canvas>
            <div class="fr-main">
              <button type="button" class="fr-name fr-link" data-tk="show" data-uid="${f.uid}">${esc(sp.name)}${mate ? `<span class="fr-heart" role="img" aria-label="${miss ? 'misses its mate' : 'has a mate'}">${heartSVG(!!miss)}</span>` : ''}${f.v ? `<em class="tag shiny">✨ ${esc(FishGL.formName(f.id, f.v))}</em>` : ''}${lilyOf(f.uid) ? `<span class="fr-lily" role="img" aria-label="Moonlily blooming">${LILY_SVG}</span>` : ''}${md.rivals.length ? `<span class="fr-ruffle" role="img" aria-label="ruffled by a tankmate"${tipAttr(`Ruffled by ${md.rivals.map(fishRec).filter(Boolean).map(o => `${an(SPECIES[o.id].name)} ${SPECIES[o.id].name}`).join(' and ')}`)}>${RUFFLE_SVG}</span>` : ''}${tags.map(t => `<em class="tag">${t}</em>`).join('')}</button>
              <span class="fr-meta"><i class="dot"></i>${R.name} · ${kgText(f.kg)} · ${Math.round(f.cm)} cm<span class="fr-mood" role="img" aria-label="${esc(`${moodName(md.mult)}, about ${rateWord(rate)} pearls an hour`)}"><i class="mi"${tipAttr(`${moodName(md.mult)} · pearls ×${md.mult.toFixed(1)}`)}>${faceSVG(moodKey(md.mult))}</i><span class="pgauge sm"${tipAttr(`About ${rateWord(rate)} pearls an hour`)}>${gaugeHTML(rate)}</span></span></span>
            </div>
            <span class="fr-val">${pearlsHTML(Events.sale(f))}${Events.tag(f)}</span>
            <div class="fr-act">
              <button type="button" class="star-btn${f.fav ? ' on' : ''}" data-tk="fav" data-uid="${f.uid}" aria-pressed="${f.fav ? 'true' : 'false'}" aria-label="${f.fav ? 'Unstar' : 'Star'} ${esc(sp.name)}">${STAR}</button>
              ${multi() ? `<button type="button" class="secondary-btn fr-move" data-tk="move" data-uid="${f.uid}" aria-label="Move ${esc(sp.name)} to another tank">${MOVE}</button>` : ''}
              <button type="button" class="sell-btn" data-tk="sell" data-uid="${f.uid}">Sell</button>
            </div>
          </li>`;
  }
  // a fish waiting at the Lodge: home (when there is room) or sold
  function lodgeRowHTML(f, room) {
    const sp = SPECIES[f.id], R = RARITIES[sp.rarity];
    return `
          <li class="fishrow lodge-row" style="--rc:${R.color}">
            <canvas class="fr-art" data-fish="${f.id}" data-v="${f.v || 0}" aria-hidden="true"></canvas>
            <div class="fr-main">
              <span class="fr-name">${esc(sp.name)}${f.v ? `<em class="tag shiny">✨ ${esc(FishGL.formName(f.id, f.v))}</em>` : ''}</span>
              <span class="fr-meta"><i class="dot"></i>${R.name} · ${kgText(f.kg)} · ${Math.round(f.cm)} cm</span>
            </div>
            <span class="fr-val">${pearlsHTML(Events.sale(f))}${Events.tag(f)}</span>
            <div class="fr-act">
              <button type="button" class="secondary-btn fr-home" data-tk="home" data-uid="${f.uid}"${room ? '' : ' disabled'} aria-label="Bring ${esc(sp.name)} home${room ? '' : ' (make room first)'}">Bring home</button>
              <button type="button" class="sell-btn" data-tk="wsell" data-uid="${f.uid}">Sell</button>
            </div>
          </li>`;
  }
  function lodgeHTML() {
    const W = GV ? [] : waiting();
    if (!W.length) return '';
    const room = canBring(), byValue = (a, b) => b.value - a.value;
    return `<section class="tl-group tl-lodge"><div class="tl-head"><h4>Waiting at the Lodge<small>${W.length} ${W.length === 1 ? 'fish' : 'fish'}</small></h4></div>
      <p class="tl-note">${room ? 'Back from the Marketplace with no room for them at the time. There is room now: bring them home, or sell them.' : 'Back from the Marketplace with no room in your tanks. Sell or move a fish to make room, then bring them home.'}</p>
      <ul class="fishlist">${W.slice().sort(byValue).map(f => lodgeRowHTML(f, room)).join('')}</ul></section>`;
  }
  function renderList() {
    const box = $('#tank-list');
    if (view !== 'list') { box.hidden = true; return; }
    const s = api.save, byValue = (a, b) => b.value - a.value;
    let html = lodgeHTML();
    if (listAll && multi()) {
      if (!s.net.length) html += '<p class="empty">Your tanks are empty. Fish you keep come to live here.</p>';
      for (const t of tanks().slice().reverse()) {
        const list = fishIn(t).sort(byValue);
        html += `<section class="tl-group"><div class="tl-head"><h4>${esc(TANKS[t].name)}<small>${list.length} of ${TANKS[t].cap}</small></h4><button type="button" class="text-btn" data-tk="visit" data-t="${t}">Visit</button></div>`;
        html += list.length ? `<ul class="fishlist">${list.map(rowHTML).join('')}</ul>` : '<p class="empty">No fish here yet. Move some in from your other tanks.</p>';
        html += '</section>';
      }
    } else {
      const list = fishIn(here).sort(byValue);
      html += list.length ? `<ul class="fishlist">${list.map(rowHTML).join('')}</ul>`
        : `<p class="empty">${multi() ? `No fish in the ${esc(TANKS[here].name)} yet. Move some in from your other tanks, or keep a new catch.` : 'Your tank is empty. Fish you keep come to live here.'}</p>`;
    }
    box.innerHTML = html;
    box.hidden = false;
    if (staggerList && !UIFX.reduced()) {
      box.querySelectorAll('.fishrow, .tl-head, .empty').forEach((r, i) => r.style.setProperty('--i', Math.min(i, 12)));
      box.classList.add('stagger');
      clearTimeout(box._stT); box._stT = setTimeout(() => box.classList.remove('stagger'), 800);
    }
    staggerList = false;
    dropTip();
    paintList();
  }
  let staggerList = false;
  function paintList() {
    const d = Math.min(2, window.devicePixelRatio || 1);
    document.querySelectorAll('#tank-list canvas[data-fish]').forEach(c => {
      if (c.dataset.done) return;
      const w = c.clientWidth, h = c.clientHeight;
      if (!w) return;
      c.width = Math.round(w * d); c.height = Math.round(h * d);
      const x = c.getContext('2d');
      x.drawImage(FishGL.render(c.dataset.fish, 0.6, w * d, h * d, { still: true, fit: 0.98, v: +(c.dataset.v || 0) }), 0, 0);
      c.dataset.done = '1';
    });
  }
  function renderUI() {
    renderHead(); renderTabs(); renderBar(); renderList(); renderCard(true);
    // a new, empty tank says how to fill it
    $('#empty-tank').hidden = !(view === 'tank' && multi() && !fishIn(here).length && api.save.net.length);
    // (a friend's empty tank just says so)
    $('#empty-tank').querySelector('p').textContent = GV ? `${GV.name} hasn't moved any fish into this tank yet.` : 'This tank is empty. Move fish in from your other tanks, or keep a new catch here.';
    $('#empty-move').hidden = !!GV;
    $('#tank-stage').classList.toggle('listing', view === 'list');
  }
  function toggleView() {
    view = view === 'list' ? 'tank' : 'list';
    closeMove();
    hideIntro();
    play('click');
    if (view === 'list') { sel = null; staggerList = true; } else listAll = false;
    UIFX.swap($('#m-tank .card'), $('#tank-stage'), renderUI, view === 'list' ? 1 : -1);
  }

  /* ================= Decorations =================
     Bought in the market, each one goes straight into a tank with room for it (the one on screen, or
     last looked at, first), or into the storeroom when every tank's decorations are full. The Decor
     panel moves them between tanks, puts them away and brings them back out. */
  const decoCap = t => Deco.CAP[TANKS[t].id] || 0;
  const decoRec = uid => (S.decos || []).find(d => d.uid === uid);
  function decoChanged(tanksTouched) {
    joyCache = null; dirty = true; rateT = 0; tabSig = '';
    if (sc && tanksTouched.includes(here)) {
      Deco.install(sc, decosIn(here));
      if (sc.gl && glOn && TankGL.ok) TankGL.setScene(TankEnv.glScene(sc));
      cardSig = '';
    }
    api.persist();
    badge('decor', { n: (S.decos || []).filter(d => d.t >= 0).length, palace: decosIn(TANKS.length - 1).length });
  }
  /* a little welcome where a piece has just been set down */
  function settleDeco(uid) {
    if (!sc || !sc.decos) return;
    const d = sc.decos.find(q => q.uid === uid);
    if (!d) return;
    sparkle(d.x, d.y - d.D.h * d.k * 0.5, '#fff2c0', 8);
    for (let i = 0; i < 8; i++) TankEnv.bubble(sc, d.x + rand(-0.5, 0.5) * d.D.w * d.k, d.y - U, U * rand(0.15, 0.4), { z: 0.4 });
    puffSand(d.x, d.y, 1.2);
    play('decoPlace');
  }
  function addDecor(id) {
    S.decos = S.decos || [];
    const uid = S.decoUid = Math.max(S.decoUid || 0, ...S.decos.map(d => d.uid)) + 1;
    const order = [here, ...tanks().slice().reverse()];
    const t = order.find(q => decosIn(q).length < decoCap(q));
    S.decos.push({ uid, id, t: t === undefined ? -1 : t });
    decoChanged(t === undefined ? [] : [t]);
    return t === undefined ? -1 : t;
  }
  function placeDecor(uid, t) {
    const d = decoRec(uid);
    if (!d || d.t === t || (t >= 0 && decosIn(t).length >= decoCap(t))) return false;
    const from = d.t;
    d.t = t;
    decoChanged([from, t]);
    if (t === here) settleDeco(uid); else play(t < 0 ? 'click' : 'decoPlace');
    return true;
  }
  let decorOpen = false, decorMoving = null;
  let decorFresh = null;
  function openDecor() { decorOpen = true; decorMoving = null; play('click'); renderDecor(); }
  function closeDecor() { if (!decorOpen) return; decorOpen = false; renderDecor(); }
  const decoThumb = id => `<canvas class="dm-art" data-deco="${id}" aria-hidden="true"></canvas>`;
  // each piece's little picture is painted once and copied after that, so redrawing the panel is instant
  const thumbs = new Map();
  function paintThumb(c) {
    const key = `${c.dataset.deco}|${c.clientWidth}x${c.clientHeight}`, done = thumbs.get(key);
    if (done) { c.width = done.width; c.height = done.height; c.getContext('2d').drawImage(done, 0, 0); return; }
    Deco.preview(c, c.dataset.deco, T);
    const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height; copy.getContext('2d').drawImage(c, 0, 0);
    thumbs.set(key, copy);
  }
  // a tank's decoration spaces as a row of dots, filled for each piece standing in it
  const slotDots = (n, cap) => `<span class="slot-dots" aria-hidden="true">${'<i class="on"></i>'.repeat(Math.min(n, cap))}${'<i></i>'.repeat(Math.max(0, cap - n))}</span>`;
  const ICO = {
    move: '<path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5"/>',
    store: '<path d="M3.5 7h17v4h-17zM5 11v8.5h14V11M10 14.5h4"/>',
    place: '<path d="M12 3.5v10.5M8 10l4 4 4-4M4 15.5v4h16v-4"/>',
    bag: '<path d="M5.5 8.5h13l-1.2 11.5H6.7zM9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  };
  const ico = k => `<svg class="ln-ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
  const icoBtn = (k, dm, uid, label, extra = '') => `<button type="button" class="dm-ibtn" data-dm="${dm}" data-uid="${uid}" aria-label="${esc(label)}" data-tip="${esc(label)}" ${extra}>${ico(k)}</button>`;
  /* The decorations panel: this tank's pieces (move, or put away), its spaces as dots, the storeroom's
     pieces to place here, and the way to the market. Pictures and icons; the words wait in tips. */
  function renderDecor() {
    const el = $('#decor-menu');
    dockCard();
    if (!decorOpen || !isOpen) { UIFX.overlay(el, false, () => { if (!decorOpen) el.innerHTML = ''; }); return; }
    const T0 = TANKS[here], cap = decoCap(here), mine = decosIn(here), stored = (S.decos || []).filter(d => d.t < 0), full = mine.length >= cap;
    let h = `<div class="mm-box dm-box"><div class="mm-head"><h3>Decorations</h3><span class="dm-cap" data-tip="${esc(`${T0.name}: ${mine.length} of ${cap} spaces`)}">${slotDots(mine.length, cap)}</span><button type="button" class="fc-close" data-dm="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
    const others = tanks().filter(t => t !== here);
    // the gift box: what friends have given, to place where you like
    const box = gifts(), onHere = stickersIn(here), stickFull = onHere.length >= STICKER_CAP;
    if (box.length) h += `<div class="dm-sub gift-sub"><span class="gs-ico">${GIFT_SVG}</span><span>Gifts from friends</span></div><ul class="dm-list gift-list">${box.slice().reverse().map(g => `<li class="dm-item">${g.what === 'sticker' ? `<canvas class="dm-art" data-sticker="${g.id}" aria-hidden="true"></canvas>` : decoThumb(g.id)}<span class="dm-name">${esc(g.what === 'sticker' ? stickerName(g.id) : Deco.DEF[g.id].name)}<small class="from-av">${fromAv(g)}from ${esc(g.from)}</small></span>${g.what === 'sticker'
      ? `<button type="button" class="secondary-btn dm-gbtn" data-dm="gstick" data-k="${esc(g.k)}" ${stickFull ? 'disabled title="This glass has all the stickers it can take"' : ''}>Stick on</button>`
      : `<button type="button" class="secondary-btn dm-gbtn" data-dm="gplace" data-k="${esc(g.k)}" ${full ? 'disabled title="This tank has no room"' : ''}>Place here</button>`}</li>`).join('')}</ul>`;
    if (onHere.length) h += `<div class="dm-sub gift-sub"><span>Stickers on this glass</span><span class="dm-cap">${slotDots(onHere.length, STICKER_CAP)}</span></div><ul class="dm-list">${onHere.map(s => `<li class="dm-item"><canvas class="dm-art" data-sticker="${s.id}" aria-hidden="true"></canvas><span class="dm-name">${esc(stickerName(s.id))}${s.from ? `<small class="from-av">${fromAv(s)}from ${esc(s.from)}</small>` : ''}</span><span class="dm-acts"><button type="button" class="secondary-btn dm-gbtn" data-dm="smove" data-uid="${s.uid}">Move</button><button type="button" class="text-btn" data-dm="speel" data-uid="${s.uid}">Peel off</button></span></li>`).join('')}</ul>`;
    if (box.length || onHere.length) h += `<div class="dm-sub"><span>${esc(T0.name)}</span></div>`;
    if (mine.length) h += `<ul class="dm-list">${mine.map(d => {
      const D = Deco.DEF[d.id];
      let row = `<li class="dm-item">${decoThumb(d.id)}<span class="dm-name">${esc(D.name)}</span><span class="dm-acts">${others.length ? icoBtn('move', 'move', d.uid, 'Move to another tank', `aria-expanded="${decorMoving === d.uid}"`) : ''}${icoBtn('store', 'store', d.uid, 'Put away in your storeroom')}</span></li>`;
      if (decorMoving === d.uid) row += `<li class="dm-to${decorFresh === d.uid ? ' fresh' : ''}">${others.slice().reverse().map(t => {
        const n = decosIn(t).length, c2 = decoCap(t), tf = n >= c2;
        return `<button type="button" class="mm-tank${tf ? ' full' : ''}" data-dm="to" data-uid="${d.uid}" data-t="${t}" ${tf ? 'aria-disabled="true"' : ''}><span>${esc(TANKS[t].name)}</span>${slotDots(n, c2)}</button>`;
      }).join('')}</li>`;
      return row;
    }).join('')}</ul>`;
    else if (!stored.length) h += `<button type="button" class="dm-empty-add" data-dm="shop" aria-label="Find decorations in the market">${ico('plus')}</button>`;
    if (stored.length) {
      const groups = {};
      for (const d of stored) (groups[d.id] = groups[d.id] || []).push(d);
      h += `<div class="dm-sub" data-tip="Your storeroom">${ico('store')}<i></i></div><ul class="dm-list">${Object.entries(groups).map(([id, ds]) => `<li class="dm-item">${decoThumb(id)}<span class="dm-name">${esc(Deco.DEF[id].name)}${ds.length > 1 ? ` <small>×${ds.length}</small>` : ''}</span><span class="dm-acts">${icoBtn('place', 'place', ds[0].uid, full ? 'This tank is full' : 'Place in this tank', full ? 'aria-disabled="true"' : '')}</span></li>`).join('')}</ul>`;
    }
    h += `<button type="button" class="secondary-btn dm-shop" data-dm="shop">${ico('bag')}<span>Market</span></button></div>`;
    // previews are painted straight away, so nothing blinks when the panel is written afresh
    const write = () => { el.innerHTML = h; el.querySelectorAll('canvas[data-deco]').forEach(paintThumb); el.querySelectorAll('canvas[data-sticker]').forEach(c => Stickers.preview(c, c.dataset.sticker)); };
    if (el.hidden || UIFX.leaving(el)) { el.classList.remove('settled'); UIFX.overlay(el, true); write(); }
    else { el.classList.add('settled'); UIFX.glide(() => el.querySelector('.mm-box'), write); }
    decorFresh = null;
    dropTip();
  }
  function onDecorMenu(e) {
    if (e.target === e.currentTarget) { closeDecor(); return; }
    const b = e.target.closest('[data-dm]');
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const uid = +b.dataset.uid;
    switch (b.dataset.dm) {
      case 'close': closeDecor(); return;
      case 'move': decorMoving = decorMoving === uid ? null : uid; decorFresh = decorMoving; play('click'); break;
      case 'to': decorMoving = null; placeDecor(uid, +b.dataset.t); break;
      case 'store': placeDecor(uid, -1); break;
      case 'place': placeDecor(uid, here); break;
      case 'shop': closeDecor(); api.openShop('decor'); return;
      // from the gift box: a decoration placed here (it is then yours like any other), or a sticker stuck on
      case 'gplace': {
        const i = gifts().findIndex(g => g.k === b.dataset.k);
        if (i < 0 || decosIn(here).length >= decoCap(here)) return;
        const g = gifts().splice(i, 1)[0];
        S.decos = S.decos || [];
        const nu = S.decoUid = Math.max(S.decoUid || 0, ...S.decos.map(d => d.uid)) + 1;
        S.decos.push({ uid: nu, id: g.id, t: -1, from: g.from });
        placeDecor(nu, here);
        api.persist();
        break;
      }
      case 'gstick': { const g = gifts().find(q => q.k === b.dataset.k); if (!g) return; closeDecor(); startPlacing({ k: g.k, id: g.id }); return; }
      case 'smove': { const s = stickersAll().find(q => q.uid === uid); if (!s) return; closeDecor(); startPlacing({ uid: s.uid, id: s.id, r: s.r || 0 }); return; }
      case 'speel': peelSticker(uid); return;
    }
    renderDecor(); renderTabs(); renderRate();
  }


  /* ================= Gifts and stickers =================
     Friends give each other things (js/social.js carries them): a decoration of their own, or a sticker
     bought for giving (js/stickers.js; nobody can buy stickers for themselves). A gift never lands in
     a tank by itself: it waits in the gift box (S.gifts), at the top of the Decorations panel, until you
     place it. A decoration then becomes one of yours like any other. A sticker goes on the glass of the
     tank you are looking at, wherever you tap (up to STICKER_CAP to a tank), tilted a touch as a hand
     would stick it; tap it later to move it or peel it off (back into the gift box). Stickers please no
     fish and make no pearls: they are for showing off, and friends who visit see them, and who gave
     them. Visiting a friend, the Gift button opens a panel of what you could give them. */
  const STICKER_CAP = 6;
  const STK = () => U * 5.4;
  const GIFT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="1.5"/><path d="M3 7.5h18V10H3zM12 7.5V20"/><path d="M12 7.5c-1.5-3.5-5.5-4-5.5-1.6 0 1.6 3 1.6 5.5 1.6zM12 7.5c1.5-3.5 5.5-4 5.5-1.6 0 1.6-3 1.6-5.5 1.6z"/></svg>';
  const gifts = () => (S.gifts || (S.gifts = []));
  const stickersAll = () => (S.stickers || (S.stickers = []));
  const stickersIn = t => stickersAll().filter(s => s.t === t);
  const stickerName = id => (Stickers.DEF[id] || {}).name || 'Sticker';
  // a gift from a friend (social.js): into the gift box (yours, even while you visit someone)
  // the giver's little picture, beside their name
  const fromAv = g => (g && g.from ? Avatars.html(Avatars.of({ av: g.fa, name: g.from }), 'av-xs') : '');
  function receiveGift(g) {
    const R = GV ? GV.real.save.tank : S;
    if (!R || !g || (g.what === 'deco' ? !Deco.DEF[g.id] : !Stickers.DEF[g.id])) return false;
    R.gifts = R.gifts || [];
    if (g.key && R.gifts.some(x => x.k === g.key)) return false;
    R.gifts.push({ k: g.key || `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, what: g.what, id: g.id, from: String(g.from || 'A friend').slice(0, 24), ...(Avatars.valid(g.fa) ? { fa: g.fa } : {}), at: g.at || Date.now() });
    if (R.gifts.length > 60) R.gifts.splice(0, R.gifts.length - 60);
    if (isOpen && decorOpen && !GV) renderDecor();
    return true;
  }
  const stickerPos = s => ({ x: sc.ix0 + s.x * sc.iw, y: sc.iy0 + s.y * sc.ih });
  function drawStickers() {
    const list = stickersIn(here), ghost = placing && placing.x != null;
    if (!list.length && !ghost) return;
    ctx.save(); ctx.clip(sc.clip);
    const k = STK();
    for (const s of list) {
      if (placing && placing.uid === s.uid) continue;
      const p = stickerPos(s), pop = popT && popOn === s.uid ? 1 + 0.08 * Math.sin(Math.min(1, (T - popT) * 4) * Math.PI) : 1;
      Stickers.draw(ctx, s.id, p.x, p.y, k * pop, s.r || 0);
    }
    if (ghost) {
      ctx.globalAlpha = 1;
      Stickers.draw(ctx, placing.id, placing.x, placing.y - U * 0.6, k * 1.06, placing.r, placing.ok ? 0.72 : 0.32);
    }
    ctx.restore();
  }
  // on the glass? (the bowl is round; the rest are the tank's own window)
  function onGlass(x, y) {
    const m = STK() * 0.4;
    if (x < sc.ix0 + m || x > sc.ix1 - m || y < sc.iy0 + m || y > sc.iy1 - m) return false;
    if (sc.bowlPath) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const ok = ctx.isPointInPath(sc.bowlPath, x * DPR, y * DPR); ctx.restore(); return ok; }
    return true;
  }
  /* sticking one on: from the gift box (k) or moving one already on the glass (uid) */
  let placing = null, popOn = null, popT = 0;
  function startPlacing(p) {
    hideStickPop();
    placing = Object.assign({ x: null, y: null, r: rand(-0.2, 0.2), ok: false }, p);
    const el = $('#stick-hint');
    el.innerHTML = `<span>Tap the glass where you'd like your <b>${esc(stickerName(placing.id))}</b></span><button type="button" class="text-btn" data-stick="cancel">Cancel</button>`;
    UIFX.overlay(el, true);
  }
  function stopPlacing() { placing = null; UIFX.overlay($('#stick-hint'), false); }
  function aimPlacing(x, y) { if (placing) { placing.x = x; placing.y = y; placing.ok = onGlass(x, y); } }
  function placeSticker(x, y) {
    const p = placing;
    if (!p) return;
    if (!onGlass(x, y)) { aimPlacing(x, y); play('deny'); return; }
    const nx = Math.round((x - sc.ix0) / sc.iw * 1000) / 1000, ny = Math.round((y - sc.iy0) / sc.ih * 1000) / 1000, r = Math.round(p.r * 100) / 100;
    let s;
    if (p.uid) { s = stickersAll().find(q => q.uid === p.uid); if (s) Object.assign(s, { t: here, x: nx, y: ny, r }); }
    else {
      const i = gifts().findIndex(g => g.k === p.k);
      if (i < 0 || stickersIn(here).length >= STICKER_CAP) { stopPlacing(); return; }
      const g = gifts().splice(i, 1)[0];
      S.stickerUid = Math.max(S.stickerUid || 0, ...stickersAll().map(q => q.uid)) + 1;
      s = { uid: S.stickerUid, id: g.id, t: here, x: nx, y: ny, r, from: g.from, ...(g.fa ? { fa: g.fa } : {}) };
      stickersAll().push(s);
      api.note('sticker');
    }
    stopPlacing();
    if (s) { popOn = s.uid; popT = T; }
    play('sticker');
    sparkle(x, y, '#ffffff', 6, 0.8);
    dirty = true; api.persist(); api.refresh();
  }
  function stickerAt(x, y) {
    const k = STK() * 0.6;
    let best = null, bd = Infinity;
    for (const s of stickersIn(here)) { const p = stickerPos(s), d = Math.hypot(p.x - x, p.y - y); if (d < k && d < bd) { bd = d; best = s; } }
    return best;
  }
  // a sticker tapped: what it is and who gave it, and (in your own tank) Move and Peel off
  function showStickPop(s) {
    const el = $('#stick-pop'), p = stickerPos(s);
    el.innerHTML = `<p><b>${esc(stickerName(s.id))}</b><small${s.from ? ' class="from-av"' : ''}>${s.from ? `${fromAv(s)}A gift from ${esc(s.from)}` : 'A sticker'}</small></p>${GV ? '' : `<span class="sp-acts"><button type="button" class="secondary-btn" data-stick="move" data-uid="${s.uid}">Move</button><button type="button" class="text-btn" data-stick="peel" data-uid="${s.uid}">Peel off</button></span>`}`;
    el.style.left = `${clamp(p.x, 90, W - 90)}px`;
    el.style.top = `${p.y}px`;
    el.classList.toggle('below', p.y < H * 0.35);
    UIFX.overlay(el, true);
    popOn = s.uid; popT = T;
    play('click');
    clearTimeout(el._t); el._t = setTimeout(hideStickPop, GV ? 3200 : 6000);
  }
  function hideStickPop() { const el = $('#stick-pop'); if (el && !el.hidden) UIFX.overlay(el, false); }
  function onStick(e) {
    const b = e.target.closest('[data-stick]');
    if (!b) return;
    const s = stickersAll().find(q => q.uid === +b.dataset.uid);
    if (b.dataset.stick === 'cancel') { stopPlacing(); play('click'); return; }
    if (!s) return;
    hideStickPop();
    if (b.dataset.stick === 'move') startPlacing({ uid: s.uid, id: s.id, r: s.r || 0 });
    else if (b.dataset.stick === 'peel') peelSticker(s.uid);
  }
  // peeled off the glass, back into the gift box (to stick on again wherever you like)
  function peelSticker(uid) {
    const s = stickersAll().find(q => q.uid === uid);
    if (!s) return;
    S.stickers = stickersAll().filter(q => q.uid !== uid);
    gifts().push({ k: `peel${uid}t${Date.now().toString(36)}`, what: 'sticker', id: s.id, from: s.from || 'A friend', ...(s.fa ? { fa: s.fa } : {}), at: Date.now() });
    play('click'); dirty = true; api.persist(); api.refresh();
    if (decorOpen) renderDecor();
  }

  /* ---------- giving, while you visit a friend ---------- */
  let giftOpen = false, giftArmed = null, giftArmedT = 0;
  function openGift() { giftOpen = true; giftArmed = null; play('click'); renderGift(); }
  function closeGift() { if (!giftOpen) return; giftOpen = false; renderGift(); }
  function giftStock() {
    const R = GV ? GV.real.save : api.save, have = R.stickers || {}, decos = (R.tank && R.tank.decos) || [];
    const stickers = Stickers.LIST.filter(s => have[s.id] > 0).map(s => ({ key: `s:${s.id}`, what: 'sticker', id: s.id, n: have[s.id] }));
    const by = {};
    for (const d of decos) if (Deco.DEF[d.id]) (by[d.id] = by[d.id] || []).push(d);
    // a stored one goes first; otherwise one from a tank (it leaves that tank)
    const decorations = Object.entries(by).map(([id, ds]) => { const d = ds.find(q => q.t < 0) || ds[0]; return { key: `d:${id}`, what: 'deco', id, n: ds.length, from: d.t, uid: d.uid }; });
    return { stickers, decorations };
  }
  function renderGift() {
    const el = $('#gift-menu');
    dockCard();
    if (!giftOpen || !GV) { UIFX.overlay(el, false, () => { if (!giftOpen) el.innerHTML = ''; }); return; }
    const name = esc(GV.name), ok = GV.hooks.canGift(), st = giftStock();
    if (Date.now() - giftArmedT > 3200) giftArmed = null;
    const row = (g, art, label, sub) => `<li class="dm-item gm-item">${art}<span class="dm-name">${label}<small>${sub}</small></span>
      <button type="button" class="${giftArmed === g.key ? 'primary-btn armed' : 'secondary-btn'} gm-give" data-gm="give" data-key="${g.key}" ${ok.ok ? '' : 'disabled'}>${giftArmed === g.key ? 'Give it?' : 'Give'}</button></li>`;
    let h = `<div class="mm-box gm-box"><div class="mm-head"><h3>${GIFT_SVG}A gift for ${name}</h3><button type="button" class="fc-close" data-gm="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
    if (!ok.ok) h += `<p class="mm-note">${ok.why === 'signin' ? `Sign in to give gifts, so ${name} knows who they're from.` : 'Giving gifts needs the cloud, which isn\'t available here.'}</p>${ok.why === 'signin' ? `<div class="gm-acts">${Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-visit="signin"')}</div>` : ''}`;
    else h += `<p class="mm-note">It goes into ${name}'s gift box, and they put it wherever they like.</p>`;
    h += `<div class="dm-sub gm-sub"><span>Stickers</span></div>`;
    h += st.stickers.length ? `<ul class="dm-list">${st.stickers.map(g => row(g, `<canvas class="dm-art" data-sticker="${g.id}" aria-hidden="true"></canvas>`, esc(stickerName(g.id)), `${g.n} to give`)).join('')}</ul>`
      : `<p class="gm-empty">No stickers to give yet. <button type="button" class="text-btn" data-gm="shop">Get stickers at the Market</button></p>`;
    h += `<div class="dm-sub gm-sub"><span>Your decorations</span></div>`;
    h += st.decorations.length ? `<ul class="dm-list">${st.decorations.map(g => row(g, decoThumb(g.id), esc(Deco.DEF[g.id].name), g.from < 0 ? `from your storeroom${g.n > 1 ? ` · you have ${g.n}` : ''}` : `from your ${esc(TANKS[g.from].name)}${g.n > 1 ? ` · you have ${g.n}` : ''}`)).join('')}</ul>`
      : `<p class="gm-empty">You have no decorations to give.</p>`;
    h += '</div>';
    const write = () => { el.innerHTML = h; el.querySelectorAll('canvas[data-deco]').forEach(paintThumb); el.querySelectorAll('canvas[data-sticker]').forEach(c => Stickers.preview(c, c.dataset.sticker)); };
    if (el.hidden || UIFX.leaving(el)) { el.classList.remove('settled'); UIFX.overlay(el, true); write(); }
    else { el.classList.add('settled'); UIFX.glide(() => el.querySelector('.mm-box'), write); }
    dropTip();
  }
  function onGiftMenu(e) {
    if (e.target === e.currentTarget) { closeGift(); return; }
    const b = e.target.closest('[data-gm]');
    if (!b || b.disabled) return;
    if (b.dataset.gm === 'close') { closeGift(); return; }
    if (b.dataset.gm === 'shop') { closeGift(); api.openShop('stickers'); return; }
    if (b.dataset.gm !== 'give' || !GV) return;
    const key = b.dataset.key;
    if (giftArmed !== key) { giftArmed = key; giftArmedT = Date.now(); play('click'); renderGift(); return; }
    const g = [...giftStock().stickers, ...giftStock().decorations].find(q => q.key === key);
    if (!g) return;
    giftArmed = null;
    b.disabled = true;
    const hooks = GV.hooks, real = GV.real;
    hooks.gift(g.what, g.id).then(sent => {
      if (!sent) { if (GV) visitNote('giftunsent'); renderGift(); return; }
      // it leaves your things: a sticker from your stock, a decoration from your storeroom (or its tank)
      const R = real.save;
      if (g.what === 'sticker') { R.stickers[g.id] = Math.max(0, (R.stickers[g.id] || 0) - 1); if (!R.stickers[g.id]) delete R.stickers[g.id]; }
      else R.tank.decos = R.tank.decos.filter(d => d.uid !== g.uid);
      real.persist();
      if (GV) visitNote('gift', here, hooks.giftName(g.what, g.id));
      renderGift();
    });
  }

  /* ================= Moving fish between tanks =================
     A fish's Move button opens a small panel of your other tanks. A tank with room takes it at once; a
     full one opens to show its fish, and picking one swaps the two. A fish that leaves swims up and out;
     one that arrives drops in from above. Bonds go with them. */
  let moving = null, listAll = false;
  function openMove(uid) { moving = { uid, open: null }; play('click'); renderMove(); }
  function closeMove() { if (!moving) return; moving = null; renderMove(); }
  function renderMove() {
    const el = $('#move-menu');
    dockCard();
    const rec = moving && fishRec(moving.uid);
    if (!rec) { moving = null; UIFX.overlay(el, false, () => { if (!moving) el.innerHTML = ''; }); return; }
    const from = tankOf(rec), name = SPECIES[rec.id].name, m = mateRec(rec);
    let h = `<div class="mm-box"><div class="mm-head"><h3>Move your ${esc(name)}</h3><button type="button" class="fc-close" data-mm="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
    if (m) h += `<p class="mm-note">${tankOf(m) === from ? 'Its mate lives here too.' : `Its mate lives in the ${esc(TANKS[tankOf(m)].name)}.`} Mates make more pearls when they share a tank.</p>`;
    for (const t of tanks().slice().reverse()) {
      const n = fishIn(t).length, cap = TANKS[t].cap, full = n >= cap, isHere = t === from, withMate = m && tankOf(m) === t && !isHere;
      const label = `${esc(TANKS[t].name)}${withMate ? ' <span aria-label="its mate is here">💕</span>' : ''}`;
      if (isHere) h += `<button type="button" class="mm-tank here" data-mm="none" aria-disabled="true"><span>${label}</span><small>Lives here</small></button>`;
      else if (!full) h += `<button type="button" class="mm-tank" data-mm="to" data-t="${t}"><span>${label}</span><small>${n} of ${cap}</small></button>`;
      else {
        h += `<button type="button" class="mm-tank full" data-mm="swap" data-t="${t}" aria-expanded="${moving.open === t}"><span>${label}</span><small>Full · swap</small></button>`;
        if (moving.open === t) {
          h += `<div class="mm-swap${moving.fresh === t ? ' fresh' : ''}"><p>Swap places with…</p>${fishIn(t).sort((a, b) => b.value - a.value).map(o => {
            const sp = SPECIES[o.id];
            return `<button type="button" class="mm-fish" data-mm="with" data-uid="${o.uid}" style="--rc:${RARITIES[sp.rarity].color}"><i class="dot"></i>${esc(sp.name)}${o.fav ? ' <span aria-label="starred">★</span>' : ''}<small>${pearlsHTML(o.value)}</small></button>`;
          }).join('')}</div>`;
        }
      }
    }
    if (el.hidden || UIFX.leaving(el)) { el.classList.remove('settled'); el.innerHTML = h + '</div>'; UIFX.overlay(el, true); }
    else { el.classList.add('settled'); UIFX.glide(() => el.querySelector('.mm-box'), () => { el.innerHTML = h + '</div>'; }); }
    moving.fresh = null;
    const first = el.querySelector('[data-mm="to"], [data-mm="swap"], [data-mm="with"]');
    if (first && !moving.focused) { moving.focused = true; first.focus({ preventScroll: true }); }
  }
  function onMoveMenu(e) {
    if (e.target === e.currentTarget) { closeMove(); return; }
    const b = e.target.closest('[data-mm]');
    if (!b || !moving) return;
    const uid = moving.uid;
    switch (b.dataset.mm) {
      case 'close': closeMove(); break;
      case 'to': moving = null; moveFish(uid, +b.dataset.t); renderMove(); break;
      case 'swap': moving.open = moving.open === +b.dataset.t ? null : +b.dataset.t; moving.fresh = moving.open; play('click'); renderMove(); { const x = $('#move-menu [data-mm="with"]'); if (x) x.focus({ preventScroll: true }); } break;
      case 'with': moving = null; swapFish(uid, +b.dataset.uid); renderMove(); break;
    }
  }
  /* Send a fish to tank `to`. Returns false if that tank is full. */
  function relocate(rec, to) {
    const from = tankOf(rec);
    if (from === to) return false;
    rec.t = to; rec.seen = false;
    const f = fish.find(x => x.uid === rec.uid && !x.leaving);
    if (f) {
      if (f.int) endInt(f.int);
      f.react = null; f.leaving = { kind: 'move', t: 0 };
      sparkle(f.x, f.y, '#dff6ff', 4);
      for (let k = 0; k < 4; k++) TankEnv.bubble(sc, f.x + rand(-1, 1) * f.len * 0.4, f.y, U * rand(0.2, 0.45), { z: f.z });
      if (sel === f) sel = null;
    }
    // back with its mate: they greet each other when you next look in on them
    const m = mateRec(rec);
    if (m && tankOf(m) === to) { S.meet = (S.meet || []).filter(([a]) => a !== rec.uid).concat([[rec.uid, m.uid]]).slice(-8); badge('reunited', { id: rec.id }); }
    return true;
  }
  /* ================= A move, weighed =================
     Arranging the fish is the aquarium's little puzzle: friends and mates together, fish that ruffle
     each other apart. Every move or swap is weighed the moment it is made: what every tank together makes
     in a day, well fed (so hunger doesn't cloud it), just before and just after. A move that helps rises
     out of the tank's mood face as "+14 a day" with a glad chime and the face bounces; one that costs
     sinks as "−9 a day" with a soft fall and the face sulks; one that makes no real difference passes
     quietly. The message says why. Only what changes at once is counted: new friendships still take
     their time. */
  const aquariumDay = () => { compDirty = true; return api.save.net.reduce((a, r) => a + yieldOf(r, 1), 0) * 24; };
  // a fish's company, to tell what a move changed for it
  const companyOf = rec => { const C = companyAll().get(rec.uid) || {}; return { pals: (C.friends || 0) + (C.best || 0), mate: C.mate, rivals: (C.rivals || []).slice() }; };
  const nameOf = uid => { const r = fishRec(uid); return r ? SPECIES[r.id].name : 'fish'; };
  const listed = bits => bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}` : bits[0] || '';
  function whyOf(rec, was) {
    const now = companyOf(rec), bits = [];
    if (was.mate === 'away' && now.mate === 'here') bits.push('back with its mate 💕');
    else if (was.mate === 'here' && now.mate === 'away') bits.push('away from its mate');
    const gone = was.rivals.filter(u => !now.rivals.includes(u)), met = now.rivals.filter(u => !was.rivals.includes(u));
    if (gone.length) bits.push(`away from the ${nameOf(gone[0])} that ruffled it`);
    if (met.length) bits.push(`beside the ${nameOf(met[0])} that ruffles it`);
    const d = now.pals - was.pals;
    if (d > 0) bits.push(`with ${d === 1 ? 'a friend' : `${d} friends`}`);
    else if (d < 0) bits.push(`leaving ${d === -1 ? 'a friend' : `${-d} friends`} behind`);
    return bits;
  }
  function showVerdict(d) {
    if (!isOpen || GV) return;
    const good = d > 0, n = Math.max(1, Math.round(Math.abs(d))), bar = $('#tank-rate');
    const face = bar && !bar.hidden ? bar.querySelector('.mi') : null, at = (face || $('#tank-cap')).getBoundingClientRect(), row = $('#tank-cap').getBoundingClientRect();
    if (!at.width) return;
    const el = document.createElement('div');
    el.className = `move-verdict ${good ? 'up' : 'down'}`;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', `${good ? 'A good move' : 'A costly move'}: about ${fmt(n)} ${good ? 'more' : 'fewer'} Moonpearls a day`);
    el.innerHTML = `<i class="mv-arrow" aria-hidden="true"></i><b>${good ? '+' : '−'}${fmt(n)}</b><span class="pearl" aria-hidden="true"></span><small>a day</small>`;
    document.body.appendChild(el);
    el.style.left = `${Math.round(clamp(at.left + at.width / 2 - el.offsetWidth / 2, Math.max(8, row.left - 4), window.innerWidth - el.offsetWidth - 8))}px`;
    // (just above the tank's fish count, over the foot of the tank, so it rises into the water)
    el.style.top = `${Math.round(Math.max(8, Math.min(at.top, row.top) - el.offsetHeight - 8))}px`;
    setTimeout(() => el.remove(), 2700);
    if (face) { face.classList.remove('cheer', 'sulk'); void face.offsetWidth; face.classList.add(good ? 'cheer' : 'sulk'); setTimeout(() => face.classList.remove('cheer', 'sulk'), 1000); }
    play(good ? 'goodMove' : 'badMove');
  }
  function afterMove(msg, before) {
    dirty = true; affC.clear(); sellArmed = releaseArmed = 0; compDirty = true;
    play('boop');
    api.toast(msg, '#9fe3b0', 3200);
    api.persist(); api.refresh();
    layout();
    renderUI();
    // (a change too small to tell, under a pearl a day or half a percent, passes quietly)
    const d = aquariumDay() - before;
    if (Math.abs(d) >= 0.5 && Math.abs(d) >= before * 0.005) setTimeout(() => showVerdict(d), 280);
  }
  function moveFish(uid, to) {
    const rec = fishRec(uid);
    if (!rec || to < 0 || to > api.save.netTier || fishIn(to).length >= TANKS[to].cap || tankOf(rec) === to) return false;
    const before = aquariumDay(), was = companyOf(rec);
    if (!relocate(rec, to)) return false;
    compDirty = true;
    const why = whyOf(rec, was);
    afterMove(`Your ${SPECIES[rec.id].name} moves to the ${TANKS[to].name}${why.length ? `, ${listed(why)}` : ''}.`, before);
    return true;
  }
  function swapFish(a, b) {
    const A = fishRec(a), B = fishRec(b);
    if (!A || !B) return false;
    const ta = tankOf(A), tb = tankOf(B);
    if (ta === tb) return false;
    const before = aquariumDay(), wasA = companyOf(A), wasB = companyOf(B);
    relocate(A, tb); relocate(B, ta);
    compDirty = true;
    const why = [[A, whyOf(A, wasA)], [B, whyOf(B, wasB)]].filter(([, w]) => w.length).map(([R, w]) => `the ${SPECIES[R.id].name} ${w[0]}`);
    afterMove(`Your ${SPECIES[A.id].name} and ${SPECIES[B.id].name} swap tanks${why.length ? `: ${listed(why)}` : ''}.`, before);
    return true;
  }

  /* ================= Switching tanks ================= */
  function popBorn() {
    let i = 0;
    for (const d of drops) if (d.born) { delete d.born; pops.set(d.k, { t: -0.55 - i * 0.07, ring: i++ % 3 === 0 }); }
  }
  // which tank to show on opening: the one asked for, else the last one looked at, unless another's sand is full
  function pickTank(t) {
    const n = api.save.netTier;
    if (Number.isInteger(t)) return clamp(t, 0, n);
    const ready = lilies().find(L => L.res && !L.res.shown);
    if (ready) return clamp(ready.t, 0, n);
    const at = clamp(S.at | 0, 0, n);
    if (bedFull(at)) return at;
    for (let i = n; i >= 0; i--) if (bedFull(i)) return i;
    if (!fishIn(at).length) for (let i = n; i >= 0; i--) if (fishIn(i).length) return i;
    return at;
  }
  function switchTank(t) {
    t = clamp(t | 0, 0, api.save.netTier);
    if (t === here) return;
    // (a sticker being stuck on goes on the tank it was meant for: going elsewhere puts it back)
    if (placing) stopPlacing();
    hideStickPop();
    for (const I of ints.slice()) endInt(I);
    parts = []; falling.clear(); lifted.clear(); pops.clear(); lifts = []; hold = null;
    fish = []; sel = null; down = null; drag = null; pearlHinted = false; lilyLink = null;
    $('#pearl-hint').hidden = true;
    hideIntro();
    here = S.at = t; drops = sandOf(t); dirty = true;
    hideTip();
    if (decorOpen) { decorMoving = null; setTimeout(renderDecor, 0); }
    materialize(t, true);
    sc = null;
    layout();
    popBorn();
    play('tankOpen');
    greet();
  }
  /* The first time you see a mated pair together (newly mated, or mated before breeding came to the
     aquarium), a note rises at the top of the tank: mated pairs can raise young. "Show me" opens one of
     them, its card's Moonlily row aglow. Shown once. */
  let introT = 0, introGlow = 0;
  function breedIntro(delay = 2600) {
    if (S.breedIntro || introT) return;
    introT = setTimeout(() => { introT = 0; showBreedIntro(); }, delay);
  }
  function introPair() {
    for (const f of fish) { const m = mateRec(f.rec), g = m && byUid(m.uid); if (g && !f.leaving && !g.leaving) return [f, g]; }
    return null;
  }
  /* The first time a ruffled fish is in the tank you are looking at, a note says what it means, once. */
  let ruffT = 0;
  function ruffleIntro(delay = 2600) {
    if (S.ruffleIntro || ruffT) return;
    ruffT = setTimeout(() => { ruffT = 0; showRuffleIntro(); }, delay);
  }
  function showRuffleIntro() {
    if (!isOpen || S.ruffleIntro) return;
    if (view !== 'tank' || moving || decorOpen || hatch || sel || cardOpen() || !$('#breed-intro').hidden) { ruffleIntro(5000); return; }
    const f = fish.find(x => !x.leaving && moodOf(x.rec).rivals.length);
    if (!f) return;
    const o = fishRec(moodOf(f.rec).rivals[0]);
    if (!o) return;
    const el = $('#breed-intro'), a = SPECIES[f.id].name, b = SPECIES[o.id].name;
    el.innerHTML = `<span class="bi-ico ruffle">${RUFFLE_SVG}</span>
      <div class="bi-main"><b>Not every fish gets along</b>
        <p>Your ${esc(a)} and ${esc(b)} ruffle each other's fins. Fish that don't quite get along are a little less content, so they make a few less pearls. Some tempers simply clash; hunger makes it worse, and decorations soothe it. Moving one of them to another tank smooths it over.</p>
        <div class="bi-act"><button type="button" class="lily-btn" data-bi="ruffle">Show me</button><button type="button" class="text-btn" data-bi="later">Got it</button></div>
      </div>`;
    el.dataset.uid = f.uid; el.dataset.kind = 'ruffle';
    el.hidden = false;
    el.classList.remove('out'); void el.offsetWidth;
    play('huff');
  }
  function showBreedIntro() {
    if (!isOpen || S.breedIntro) return;
    if (view !== 'tank' || moving || decorOpen || hatch || sel || cardOpen()) { breedIntro(4000); return; }
    const P = introPair();
    if (!P) return;
    const sp = SPECIES[P[0].id], n = lilyCount(), el = $('#breed-intro');
    el.innerHTML = `<span class="bi-ico">${LILY_SVG}</span>
      <div class="bi-main"><b>Your ${esc(sp.name)} pair are mates</b>
        <p>Mated pairs can raise young. Plant a Moonlily beside them: it blooms for ${LILY.hours} hours, and the happier they are, the likelier it brings a young one, perhaps one that shimmers.</p>
        <div class="bi-act"><button type="button" class="lily-btn" data-bi="show">Show me</button>${n ? '' : '<button type="button" class="secondary-btn" data-bi="shop">Get a Moonlily</button>'}<button type="button" class="text-btn" data-bi="later">Later</button></div>
      </div>`;
    el.dataset.uid = P[0].uid; el.dataset.kind = 'breed';
    el.hidden = false;
    el.classList.remove('out'); void el.offsetWidth;
    play('lilyPlant');
  }
  function hideIntro(done) {
    clearTimeout(introT); introT = 0; clearTimeout(ruffT); ruffT = 0;
    const el = $('#breed-intro');
    if (el.hidden) return;
    if (done) { if (el.dataset.kind === 'ruffle') S.ruffleIntro = true; else S.breedIntro = true; dirty = true; api.persist(); }
    el.classList.add('out');
    setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, UIFX.reduced() ? 0 : 260);
  }
  function onIntro(e) {
    const b = e.target.closest('[data-bi]');
    if (!b) return;
    const act = b.dataset.bi, f = byUid(+$('#breed-intro').dataset.uid), kind = $('#breed-intro').dataset.kind;
    hideIntro(true);
    if (kind !== 'ruffle') badge('breedIntro');
    if (act === 'ruffle' && f) select(f, f.x, f.y);
    else if (act === 'show' && f) { introGlow = Date.now(); select(f, f.x, f.y); }
    else if (act === 'shop') api.openShop('decor');
    else play('click');
  }
  /* Fish who became mates while you were away, or who were brought back together, greet each other once
     you are looking at their tank. */
  function greet() {
    const both = ([a, b]) => byUid(a) && byUid(b);
    const news = (S.news || []).filter(both), meet = (S.meet || []).filter(both);
    S.news = (S.news || []).filter(p => !both(p));
    S.meet = (S.meet || []).filter(p => !both(p));
    news.concat(meet).forEach(([a, b], i) => setTimeout(() => { const A = byUid(a), B = byUid(b); if (isOpen && A && B) celebrate(A, B); }, 2300 + i * 1800));
    if (!S.breedIntro) breedIntro(news.length + meet.length ? 4400 + (news.length + meet.length) * 1800 : 3000);
    if (!S.ruffleIntro && fish.some(f => moodOf(f.rec).rivals.length)) ruffleIntro(S.breedIntro ? 3200 : 12000);
  }
  /* A fish that misses someone in another tank now and then drifts to the side glass and looks out. */
  function pine(f) {
    const left = f.x < (sc.swim.x0 + sc.swim.x1) / 2, x = left ? sc.swim.x0 + f.len * 0.7 : sc.swim.x1 - f.len * 0.7;
    go(f, 'look', rand(2.8, 4.2), x, clamp(f.y, sc.swim.y0, floorAt(x) - f.hh), 0.5);
    f.face = left ? -1 : 1; f.faceLock = 3.5;
    setTimeout(() => { if (isOpen && !f.leaving) TankEnv.bubble(sc, f.x + f.face * f.len * 0.45, f.y - f.hh * 0.3, U * 0.28, { z: f.z }); }, 1600);
  }

  function sellFish(uids, how = 'sell') {
    const s = api.save;
    // (hn, hg: fish of the hidden water held below its level, which count toward no sales badge yet)
    let total = 0, n = 0, top = 0, hn = 0, hg = 0;
    const lv = api.level ? api.level() : levelFromXp(s.xp || 0).level;
    for (const uid of uids) {
      const i = s.net.findIndex(f => f.uid === uid);
      if (i < 0) continue;
      const rec = s.net[i];
      s.net.splice(i, 1);
      forget(uid);
      // (what the market pays now: its value, and any premium on it this week, js/events.js)
      const got = Events.sale(rec);
      if (how === 'sell') {
        total += got; n += 1;
        if (heldBack(rec.id, lv)) { hn += 1; hg += got; } else top = Math.max(top, got);
        if (s.caught[rec.id]) s.caught[rec.id].sold = (s.caught[rec.id].sold || 0) + 1;
      }
      else s.stats.released += 1;
      const f = fish.find(x => x.uid === uid);
      if (f) {
        if (f.int) endInt(f.int);
        f.react = null; f.leaving = { kind: how, t: 0 };
        if (how === 'sell') { sparkle(f.x, f.y, '#ffe9a8', 5); parts.push({ kind: 'text', x: f.x, y: f.y - f.dh * 0.6, t: 0, v: got }); }
        else { sparkle(f.x, f.y, '#dff6ff', 6); for (let k = 0; k < 6; k++) TankEnv.bubble(sc, f.x + rand(-1, 1) * f.len * 0.4, f.y, U * rand(0.2, 0.5), { z: f.z }); }
        if (sel === f) sel = null;
      }
    }
    affC.clear();
    if (how === 'sell' && n) {
      s.pearls += total; s.stats.sold += n; s.stats.earned += total;
      badge('sale', { n: n - hn, top, hn, hg });
      play('coin', n);
      if (n > 1) api.toast(`Sold ${n} fish for ${fmt(total)} Moonpearls`, '#e8c46c', 2600);
      api.flashWallet();
    }
    if (how === 'release') play('release');
    sellArmed = releaseArmed = 0;
    api.persist(); api.refresh();
    renderUI();
  }
  /* ---------- waiting at the Lodge ----------
     A fish never squeezes into a full aquarium. One coming back from the Marketplace (an offer taken down,
     declined or out of time) or arriving in a trade when every tank is full waits at the Lodge (S.wait)
     until you bring it home, once there is room, or sell it; it shows at the top of the list, and a
     button in the header says it is there. Offers keep tank places for their fish (js/trade.js: held), so
     this is rare: an offer made before they did, or one settled on another device. A save holding more
     fish than its tanks have room for (left by a version before this) is put right the same way: the last
     fish to arrive wait at the Lodge, and a tank over its own size, with room elsewhere, sends its last to
     arrive to a tank with room. */
  const waiting = () => (S.wait || (S.wait = []));
  let lodgeNew = [], lodgeT = 0;
  function toLodge(rec, why = 'full') {
    rec.seen = false;
    waiting().push(rec);
    dirty = true;
    lodgeNew.push({ rec, why });
    clearTimeout(lodgeT);
    lodgeT = setTimeout(sayLodge, 1200);
  }
  function sayLodge() {
    const L = lodgeNew;
    lodgeNew = [];
    if (!L.length || !api || GV) return;
    const tanksAre = api.save.netTier ? 'aquariums are' : 'aquarium is', one = L.length === 1 ? `your ${SPECIES[L[0].rec.id].name}` : `${L.length} of your fish`;
    const wait = L.length === 1 ? 'waits' : 'wait', them = L.length === 1 ? 'it' : 'them';
    api.toast(L.some(x => x.why === 'over')
      ? `Your ${tanksAre} holding more fish than there is room for, so ${one} ${wait} at the Lodge. Make room, then bring ${them} home from the aquarium's list.`
      : `Your ${tanksAre} full, so ${one} ${wait} at the Lodge. Make room, then bring ${them} home from the aquarium's list.`, '#ffcf8c', 6000);
    api.persist(); api.refresh();
    if (isOpen) { tabSig = ''; renderUI(); }
  }
  // room to bring one home: a place not kept for an offer
  const canBring = () => api.save.net.length + held() < api.cap();
  function bringHome(uid) {
    const W = waiting(), i = W.findIndex(r => r.uid === uid);
    if (i < 0) return;
    if (!canBring()) { play('deny'); api.toast('No room yet: sell a fish, or move one to make room, then bring it home.', '#ff8c7c', 3400); return; }
    const rec = W.splice(i, 1)[0];
    admitFish(rec);
    play('equip');
    api.toast(`Your ${SPECIES[rec.id].name} is home, in the ${TANKS[tankOf(rec)].name}.`, '#9fe3b0', 2800);
    api.persist(); api.refresh();
    renderUI();
  }
  function sellWaiting(uid) {
    const s = api.save, W = waiting(), i = W.findIndex(r => r.uid === uid);
    if (i < 0) return;
    const rec = W.splice(i, 1)[0], got = Events.sale(rec);
    s.pearls += got; s.stats.sold += 1; s.stats.earned += got;
    if (s.caught[rec.id]) s.caught[rec.id].sold = (s.caught[rec.id].sold || 0) + 1;
    badge('sale', heldBack(rec.id, levelFromXp(s.xp || 0).level) ? { n: 0, hn: 1, hg: got } : { n: 1, top: got });
    play('coin', 1);
    api.flashWallet();
    dirty = true;
    api.persist(); api.refresh();
    renderUI();
  }
  // more fish than the tanks hold (from before fish waited at the Lodge): put right
  function overfull() {
    if (GV || !api || !S) return;
    const s = api.save, cap = api.cap(), free = r => !lilyOf(r.uid);
    let moved = false;
    while (s.net.length > cap) {
      // the last to arrive (the list is in the order they came), from a tank over its size if there is one
      const last = s.net.slice().reverse(), r = last.find(f => free(f) && fishIn(tankOf(f)).length > TANKS[tankOf(f)].cap) || last.find(free);
      const rec = r && partFish(r.uid);
      if (!rec) break;
      toLodge(rec, 'over');
    }
    for (const t of tanks()) {
      while (fishIn(t).length > TANKS[t].cap) {
        const to = tanks().slice().reverse().find(u => fishIn(u).length < TANKS[u].cap), r = fishIn(t).reverse().find(free);
        if (to === undefined || !r) break;
        relocate(r, to);
        moved = true;
      }
    }
    if (moved) { affC.clear(); compDirty = true; dirty = true; if (isOpen) { tabSig = ''; renderUI(); } }
  }

  /* ---------- trading (js/trade.js) ----------
     A fish offered in a trade leaves the aquarium at once (it waits in the Lodge until the trade is
     done or taken back), its friendships and any mate with it, like one sold; one that arrives (bought,
     or back from an offer) drops into a tank with room, as a new catch does. A fish whose Moonlily is
     still in bloom stays until the lily closes. */
  function tradeBlock(uid) { const L = lilyOf(uid); return L && !L.res ? 'lily' : ''; }
  function partFish(uid) {
    const s = api.save, i = s.net.findIndex(f => f.uid === uid);
    if (i < 0 || tradeBlock(uid)) return null;
    const rec = s.net.splice(i, 1)[0];
    forget(uid);
    if (S.acc) delete S.acc[uid];
    const f = fish.find(x => x.uid === uid);
    if (f) { if (f.int) endInt(f.int); if (sel === f) sel = null; fish = fish.filter(x => x !== f); }
    affC.clear(); compDirty = true; dirty = true;
    if (isOpen && sc) { tabSig = ''; renderUI(); }
    return rec;
  }
  function admitFish(rec) {
    // (every tank full: it waits at the Lodge rather than squeezing in over the top)
    if (api.save.net.length >= api.cap()) { toLodge(rec); return null; }
    // (never two fish of one number)
    if (!Number.isFinite(rec.uid) || api.save.net.some(r => r.uid === rec.uid)) rec.uid = api.save.uid++;
    const n = api.save.netTier, room = t => fishIn(t).length < TANKS[t].cap;
    rec.t = Number.isInteger(rec.t) && rec.t >= 0 && rec.t <= n && room(rec.t) ? rec.t : homeFor();
    rec.seen = false;
    api.save.net.push(rec);
    affC.clear(); compDirty = true; dirty = true;
    if (isOpen && sc) { syncFish(null); tabSig = ''; renderUI(); }
    return rec;
  }
  // decorations of one kind leaving (one in the storeroom first, then from the tanks)
  function takeDecos(id, n) {
    const out = [], D = S.decos || [];
    for (let k = 0; k < n; k++) {
      const mine = D.filter(d => d.id === id), d = mine.find(q => q.t < 0) || mine[mine.length - 1];
      if (!d) break;
      D.splice(D.indexOf(d), 1); out.push(d);
    }
    if (out.length) decoChanged([...new Set(out.map(d => d.t).filter(t => t >= 0))]);
    return out;
  }
  function sellAll() {
    const s = api.save, scope = view === 'list' && listAll ? s.net : fishIn(here);
    if (Date.now() - sellAllArmed < 3200) { sellAllArmed = 0; sellFish(scope.filter(f => !f.fav).map(f => f.uid)); return; }
    sellAllArmed = Date.now();
    play('click');
    renderBar();
    setTimeout(() => { if (sellAllArmed && Date.now() - sellAllArmed >= 3200) { sellAllArmed = 0; if (isOpen) renderBar(); } }, 3300);
  }
  function onCard(e) {
    const b = e.target.closest('[data-tk]');
    if (!b || !sel) return;
    const rec = sel.rec;
    switch (b.dataset.tk) {
      case 'close': sel = null; play('click'); renderCard(); break;
      case 'fav': rec.fav = !rec.fav; play('equip'); api.persist(); renderCard(true); renderBar(); break;
      case 'sell':
        if (rec.fav && Date.now() - sellArmed > 3200) { sellArmed = Date.now(); play('click'); renderCard(true); setTimeout(() => isOpen && renderCard(true), 3300); break; }
        sellFish([rec.uid]); break;
      case 'release':
        if (Date.now() - releaseArmed > 3200) { releaseArmed = Date.now(); play('click'); renderCard(true); setTimeout(() => isOpen && renderCard(true), 3300); break; }
        sellFish([rec.uid], 'release'); break;
      case 'move': openMove(rec.uid); break;
      case 'plant':
        if (Date.now() - plantArmed > 3200) { plantArmed = Date.now(); play('click'); renderCard(true); setTimeout(() => isOpen && renderCard(true), 3300); break; }
        plantArmed = 0; plant(rec); break;
      case 'getlily': api.openShop('decor'); break;
      case 'goto': {
        const uid = +b.dataset.uid, o = fishRec(uid);
        if (!o) break;
        if (tankOf(o) !== here) { switchTank(tankOf(o)); renderUI(); }
        const g = byUid(uid);
        if (g) select(g, g.x, g.y);
        break;
      }
    }
  }
  function onList(e) {
    const b = e.target.closest('[data-tk]');
    if (!b) return;
    if (b.dataset.tk === 'visit') {
      const t = +b.dataset.t;
      listAll = false; view = 'tank';
      visitTank(t, null, -1);
      return;
    }
    if (b.dataset.tk === 'home') { bringHome(+b.dataset.uid); return; }
    if (b.dataset.tk === 'wsell') { sellWaiting(+b.dataset.uid); return; }
    const uid = +b.dataset.uid, rec = fishRec(uid);
    if (!rec) return;
    if (b.dataset.tk === 'fav') { rec.fav = !rec.fav; play('equip'); api.persist(); UIFX.morph($('#m-tank .card'), renderUI); }
    else if (b.dataset.tk === 'sell') sellFish([uid]);
    else if (b.dataset.tk === 'move') openMove(uid);
    else if (b.dataset.tk === 'show') {
      const t = tankOf(rec);
      view = 'tank'; listAll = false;
      visitTank(t, () => { const f = byUid(uid); if (f) { sel = f; reactTo(f, f.x, f.y); renderCard(true); } });
    }
  }

  /* ================= Opening and closing ================= */
  let rT = 0, idleT = 0;
  /* If the tank keeps running under about 28 frames a second, it renders at a lower resolution (up to three
     times). It judges by the typical frame (the median), so the moment's work of opening or switching tanks
     can't pass for a slow device, and a steady 30 is left sharp: a phone in Low Power Mode keeps every page
     to 30 however little it draws, so a lower resolution would only blur the fish. */
  const perf = { acc: 0, dts: [], k: 1, cuts: 0 };
  function govern(dt) {
    perf.acc += dt; perf.dts.push(dt);
    if (perf.acc < 2.5) return;
    const typical = perf.dts.sort((a, b) => a - b)[perf.dts.length >> 1];
    perf.acc = 0; perf.dts.length = 0;
    if (typical > 1 / 28 && perf.cuts < 3 && DPR > 1.01) { perf.cuts += 1; perf.k *= 0.8; sc = null; layout(); }
  }
  function layout() {
    const stage = $('#tank-stage'), card = stage.closest('.card'), w = Math.max(200, stage.clientWidth);
    const narrow = window.innerWidth < 600;
    // the tank takes whatever height the window has left once everything else in the sheet is placed: the
    // header, the row of tanks, the toolbar (and the band across the top of a friend's aquarium), with
    // their margins, and the sheet's own padding
    const cs = getComputedStyle(card), ms = getComputedStyle(card.parentElement), px = v => parseFloat(v) || 0;
    let chrome = px(cs.paddingTop) + px(cs.paddingBottom) + px(ms.paddingTop) + px(ms.paddingBottom) + 2;
    for (const k of card.children) {
      const ks = getComputedStyle(k);
      if (k.hidden || ks.display === 'none' || ks.position === 'absolute' || ks.position === 'fixed') continue;
      chrome += px(ks.marginTop) + px(ks.marginBottom) + (k === stage ? 0 : k.offsetHeight);
    }
    const avail = window.innerHeight - chrome;
    const h = Math.round(clamp(Math.min(avail, w * (narrow ? 1.5 : 0.62)), 250, 700));
    stage.style.height = h + 'px';
    const id = tankDef().id;
    if (sc && sc.id === id && Math.abs(sc.W - w) < 2 && Math.abs(sc.H - h) < 2) { syncFish(null); return; }
    const old = sc;
    W = w; H = h;
    DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * perf.k);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    layer.width = cv.width; layer.height = cv.height;
    const gl = glOn && TankGL.ok;
    sc = TankEnv.build(id, W, H, DPR, { gl });
    Deco.install(sc, decosIn(here));
    U = sc.U;
    $('#tank-stage').classList.toggle('gl', gl);
    if (gl) { TankGL.resize(cv.width, cv.height); TankGL.setScene(TankEnv.glScene(sc)); }
    sc.above = new Path2D();
    sc.above.moveTo(sc.ix0 - 10, -10); sc.above.lineTo(sc.ix1 + 10, -10);
    for (let x = sc.ix1 + 10; x >= sc.ix0 - 10; x -= 4) sc.above.lineTo(x, sc.floor(clamp(x, sc.ix0, sc.ix1)) + U * 0.3);
    sc.above.closePath();
    if (sc.bowlPath) sc.clip = sc.bowlPath;
    else { sc.clip = new Path2D(); sc.clip.rect(sc.ix0, sc.iy0, sc.iw, sc.ih); }
    if (SPR.size > 90) { SPR.clear(); queue.length = 0; }
    pearlSprites.clear();
    for (const d of drops) if (d.row === undefined || !old) place(d);
    syncFish(old);
  }
  function syncFish(old) {
    const keep = new Map(fish.filter(f => !f.leaving).map(f => [f.uid, f]));
    const next = [];
    let entering = 0;
    for (const rec of fishIn(here)) {
      let f = keep.get(rec.uid);
      if (f) {
        f.rec = rec;
        if (old && (old !== sc)) {
          f.x = sc.ix0 + (f.x - old.ix0) / old.iw * sc.iw;
          f.y = sc.surf + (f.y - old.surf) / (old.iy1 - old.surf) * (sc.iy1 - sc.surf);
          f.tx = f.x; f.ty = f.y; f.path = null; f.poi = null;
          if (f.int) endInt(f.int);
          dims(f); clampPos(f); pickNext(f);
        }
        dims(f);
      } else {
        f = makeFish(rec);
        dims(f);
        if (!rec.seen) {
          rec.seen = true; dirty = true;
          const cx = sc.ell ? sc.ell.cx : (sc.swim.x0 + sc.swim.x1) / 2, half = sc.ell ? sc.ell.rx * 0.45 : (sc.swim.x1 - sc.swim.x0) * 0.4;
          f.x = cx + rand(-1, 1) * half; f.y = sc.surf - f.dh - entering * U * 10; f.free = true; f.freeT = 0; f.vy = U * 2; f.vx = 0; f.above = true;
          f.z = f.tz = 0.3; go(f, 'enter', 2, f.x, sc.surf + f.len * 1.5);
          entering += 1;
        } else {
          const [x, y] = spot(f);
          f.x = x; f.y = y;
          pickNext(f);
          f.st = rand(0, f.dur || 3);
        }
      }
      next.push(f);
    }
    fish = next.concat(fish.filter(f => f.leaving));
    for (const f of fish) sprite(f.id, f.dw * DPR, f.rec.v || 0);
    bake(160);
  }
  /* ---------- visiting a friend ----------
     snap is what the friend shares (see shareSnap); hooks: { name, isFriend(), befriend(), canFeed(t) ->
     { ok } or { why: 'signin' | 'done' | 'cloud' }, onFeed(t) -> Promise<bool>, fedAt(t), signIn() }. */
  // (always your own aquarium, even from inside a friend's: you may add them as a friend from there)
  function shareSnap() {
    const s = (GV ? GV.real : api).save, Y = s.tank, R = v => Math.round(v * 100) / 100;
    const bonds = {}, rubs = {};
    for (const k in Y.bonds || {}) if (Y.bonds[k] >= 20) bonds[k] = Math.round(Y.bonds[k]);
    for (const k in Y.rubs || {}) if (Y.rubs[k] >= 25) rubs[k] = Math.round(Y.rubs[k]);
    return {
      v: 1, tier: s.netTier,
      net: s.net.map(r => ({ u: r.uid, i: r.id, kg: R(r.kg), cm: R(r.cm), v: r.v || 0, t: r.t | 0, at: r.at || 0, ...(r.gen ? { gen: r.gen } : {}), ...(r.g ? { g: r.g } : {}),
        ...(r.tell ? { tell: 1 } : {}), ...(r.known ? { known: 1 } : {}) })),
      bonds, mates: Y.mates || {}, rubs,
      decos: (Y.decos || []).filter(d => d.t >= 0).map(d => ({ uid: d.uid, id: d.id, t: d.t })),
      stickers: (Y.stickers || []).map(q => ({ uid: q.uid, id: q.id, t: q.t, x: q.x, y: q.y, r: q.r || 0, ...(q.from ? { from: q.from } : {}), ...(q.fa ? { fa: q.fa } : {}) })),
      fedAt: Y.fedAt || {},
      lilies: (Y.lilies || []).filter(L => !L.res).map(L => ({ id: L.id, a: L.a, b: L.b, t: L.t, x: L.x, at: L.at, end: L.end, last: L.end, hs: 0, ht: 0, lead: L.lead, res: null })),
    };
  }
  // a friend's save, made from their snapshot, checked as it goes (it comes from the cloud)
  function guestSave(snap) {
    const tier = clamp(snap.tier | 0, 0, TANKS.length - 1), now = Date.now(), num = v => (Number.isFinite(+v) ? +v : 0);
    const net = (Array.isArray(snap.net) ? snap.net : []).filter(r => r && SPECIES[r.i] && (r.t | 0) >= 0 && (r.t | 0) <= tier).slice(0, 600).map(r => {
      const kg = num(r.kg), cm = num(r.cm), v = clamp(r.v | 0, 0, formsOf(r.i));
      // (its genes as far as they show: the size gene, and the two shimmer alleles, each a form it can have)
      const g = r.g && typeof r.g === 'object' && Array.isArray(r.g.a) ? { s: clamp(num(r.g.s), 0, 1), a: r.g.a.slice(0, 2).map(x => clamp(x | 0, 0, formsOf(r.i))) } : undefined;
      return { uid: r.u | 0, id: r.i, kg, cm, v, t: r.t | 0, at: num(r.at) || now, gen: r.gen | 0, g, value: fishValue(r.i, kg, cm, v), fav: false, seen: true, pearls: 0,
        ...(r.tell ? { tell: 1 } : {}), ...(r.known ? { known: 1 } : {}) };
    });
    const obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
    const fedAt = {}; for (const k in obj(snap.fedAt)) fedAt[k] = Math.min(num(snap.fedAt[k]), now);
    return {
      net, netTier: tier, pearls: 0, moonlilies: 0, caught: {}, uid: 1, stats: {},
      tank: {
        hinted: true, swept: true, breedIntro: true, ruffleIntro: true, at: 0, last: now, rubAt: now,
        bonds: obj(snap.bonds), mates: obj(snap.mates), rubs: obj(snap.rubs), acc: {}, sands: {}, fedAt, feedAt: {},
        decos: (Array.isArray(snap.decos) ? snap.decos : []).filter(d => d && Deco.DEF[d.id] && (d.t | 0) <= tier).map(d => ({ uid: d.uid | 0, id: d.id, t: d.t | 0 })),
        stickers: (Array.isArray(snap.stickers) ? snap.stickers : []).filter(q => q && Stickers.DEF[q.id] && (q.t | 0) >= 0 && (q.t | 0) <= tier).slice(0, 60)
          .map(q => ({ uid: q.uid | 0, id: q.id, t: q.t | 0, x: clamp(num(q.x), 0, 1), y: clamp(num(q.y), 0, 1), r: clamp(num(q.r), -0.5, 0.5), from: typeof q.from === 'string' ? q.from.slice(0, 24) : '', ...(Avatars.valid(q.fa) ? { fa: q.fa } : {}) })),
        lilies: (Array.isArray(snap.lilies) ? snap.lilies : []).filter(L => L && L.end > now).map(L => ({ ...L, res: null, last: now, hs: 0, ht: 0 })),
        nursery: [],
      },
    };
  }
  // (named apart from visit(f, p) above, a fish visiting a place in its tank: two functions of one name
  // in the same scope, and the later silently replaces the earlier)
  function visitFriend(snap, hooks, o = {}) {
    if (!api || isOpen || GV) return false;
    const real = api, gs = guestSave(snap), g = Object.create(real);
    Object.defineProperty(g, 'save', { get: () => gs });
    Object.assign(g, { persist() {}, note() {}, refresh() {}, birth() {}, cap: () => tanksRoom(gs.netTier), held: () => 0, canUse: () => true });
    GV = { real, hooks, name: hooks.name, P: pending(), young: nursery().slice() };
    api = g; S = gs.tank;
    swapClean();
    // the tank with the most fish in it first
    let best = 0;
    for (let t = 0; t <= gs.netTier; t++) if (fishIn(t).length > fishIn(best).length) best = t;
    S.at = best;
    document.body.classList.add('visiting');
    open({ tank: best });
    // (come with a gift: the giving panel opens once you are in)
    if (o.gift) setTimeout(() => { if (GV && isOpen && !giftOpen) openGift(); }, 700);
    return true;
  }
  function leaveVisit() {
    giftOpen = false; $('#gift-menu').hidden = true;
    const v = GV;
    GV = null;
    api = v.real; S = api.save.tank;
    swapClean();
    here = clamp(S.at | 0, 0, api.save.netTier); drops = sandOf(here);
    document.body.classList.remove('visiting');
    $('#visit-bar').hidden = true; $('#visit-note').hidden = true;
    if (v.hooks.onLeave) v.hooks.onLeave();
  }
  // (fish of the two aquariums share numbers, so everything remembered about this one's fish goes)
  function swapClean() {
    fish = []; sc = null; sel = null; hatch = null; lilyLink = null; moving = null; placing = null; popOn = null;
    met.clear(); passed.clear(); layQueue.clear(); affC.clear(); tempC.clear(); sprouts.clear();
    compDirty = true; joyCache = null; tabSig = ''; cardSig = '';
    parts = []; falling.clear(); lifted.clear(); pops.clear(); ints = [];
  }
  /* The band across the top of a friend's aquarium: whose it is, and becoming friends. */
  function renderVisit() {
    const el = $('#visit-bar');
    if (!GV) { el.hidden = true; return; }
    // (friends; a request of yours they haven't answered; one of theirs waiting for you; or neither)
    const fs = GV.hooks.friendState ? GV.hooks.friendState() : GV.hooks.isFriend() ? 'friend' : null;
    el.innerHTML = `${Avatars.html(GV.hooks.av || Avatars.forName(GV.name), 'vb-av')}<span class="vb-who"><small>Visiting</small><b>${esc(GV.name)}<span class="wide-only">'s aquarium</span></b></span>${fs === 'friend'
      ? `<span class="vb-friend" role="status">${FRIENDS_SVG}Friends</span>`
      : fs === 'sent' ? `<span class="vb-friend sent" role="status" title="Waiting for ${esc(GV.name)} to accept">${FRIENDS_SVG}Requested</span>`
      : fs === 'asked' ? `<button type="button" class="primary-btn vb-add" data-visit="friend" aria-label="Accept ${esc(GV.name)}'s friend request">${FRIENDS_SVG}Accept<span class="wide-only">&nbsp;request</span></button>`
      : `<button type="button" class="primary-btn vb-add" data-visit="friend" aria-label="Add ${esc(GV.name)} as a friend">${FRIENDS_SVG}Add<span class="wide-only">&nbsp;friend</span></button>`}`;
    el.hidden = false;
  }
  /* A word in the tank while visiting: how feeding went, or why it can't happen. */
  let visitNoteT = 0;
  function visitNote(why, t = here, what = '') {
    const el = $('#visit-note');
    if (!el || !GV) return;
    const name = esc(GV.name), tank = esc(TANKS[t].name);
    const H = {
      signin: `<p><b>Sign in to feed ${name}'s fish</b><span>Then they'll know it was you who came by.</span></p>${Sync.button(Sync.providers.includes('google') ? 'google' : Sync.providers[0], 'Sign in with Google', 'data-visit="signin"')}`,
      cloud: `<p><b>Feeding needs the cloud</b><span>It isn't available here, but you're welcome to look round.</span></p>`,
      done: `<p><b>You've fed this tank already</b><span>Come back in a few hours and they'll be glad of another meal.</span></p>`,
      fed: `<p><b>You fed ${name}'s fish!</b><span>They'll see it was you who fed the ${tank}.</span></p>`,
      unsent: `<p><b>They're eating happily</b><span>The cloud can't be reached just now, so ${name} will hear of it a little later.</span></p>`,
      gift: `<p><b>Your gift is on its way!</b><span>${name} will find ${esc(what || 'it')} in their gift box.</span></p>`,
      giftunsent: `<p><b>Your gift couldn't be sent</b><span>The cloud couldn't be reached. It's still yours: try again in a moment.</span></p>`,
    }[why];
    if (!H) return;
    el.className = `visit-note ${why}`;
    el.innerHTML = H;
    UIFX.overlay(el, true);
    clearTimeout(visitNoteT);
    if (why !== 'signin') visitNoteT = setTimeout(() => UIFX.overlay(el, false), why === 'fed' || why === 'gift' ? 4200 : 3600);
    if (why === 'gift') { el.className = 'visit-note fed gift'; play('buy'); for (let i = 0; i < 6; i++) setTimeout(() => { if (isOpen && sc) heart(rand(sc.swim.x0, sc.swim.x1), rand(sc.swim.y0, sc.surf + (sc.swim.y1 - sc.swim.y0) * 0.5), 0.9); }, i * 160); }
    if (why === 'fed') { play('kiss'); renderBar(); for (let i = 0; i < 6; i++) setTimeout(() => { if (isOpen && sc) heart(rand(sc.swim.x0, sc.swim.x1), rand(sc.swim.y0, sc.surf + (sc.swim.y1 - sc.swim.y0) * 0.5), 0.9); }, i * 160); }
  }
  function onVisitClick(e) {
    const b = e.target.closest('[data-visit]');
    if (!b || !GV) return;
    if (b.dataset.visit === 'friend') {
      const was = GV.hooks.friendState ? GV.hooks.friendState() : null;
      play('mates');
      Promise.resolve(GV.hooks.befriend()).then(() => { if (GV) renderVisit(); });
      renderVisit();
      // (hearts, once the request is on its way: not while signing in comes first)
      if (!GV.hooks.friendState || GV.hooks.friendState() !== was) for (const f of fish.slice(0, 6)) heart(f.x, f.y - f.dh * 0.6, 0.8);
    }
    else if (b.dataset.visit === 'signin') { UIFX.overlay($('#visit-note'), false); GV.hooks.signIn(); }
  }
  // a friend fed your fish while you were away (or just now): that tank was fed when they did it
  function friendFed(t, at) {
    const T0 = GV ? GV.real.save.tank : S;
    if (!T0 || !(t >= 0)) return;
    T0.fedAt = T0.fedAt || {};
    if (!(at > (T0.fedAt[t] || 0))) return;
    T0.fedAt[t] = Math.min(at, Date.now());
    if (!GV) { dirty = true; compDirty = true; if (isOpen) { tabSig = ''; renderTabs(); renderRate(); cardSig = ''; renderCard(true); } }
  }

  /* o: { tank (which tank to show), list (open on the list), all (the list of every fish), check } */
  function open(o = {}) {
    if (!api || isOpen) return;
    if (o.check && !api.canUse()) return;
    settle(Date.now());
    const t = pickTank(o.tank);
    if (t !== here) { fish = []; sc = null; }
    here = S.at = t; drops = sandOf(t);
    materialize(t, true);
    S.last = Date.now();
    isOpen = true;
    view = o.list ? 'list' : 'tank';
    listAll = !!o.all && multi();
    sel = null; sellAllArmed = sellArmed = releaseArmed = 0; cardSig = ''; tabSig = ''; pearlHinted = false; moving = null;
    $('#pearl-hint').hidden = true;
    api.openModal('#m-tank');
    play('tankOpen');
    // the header, tabs and bar first, so the tank is sized for the room they leave (and does not change
    // size the first time you switch tanks)
    renderHead(); renderTabs(); renderBar();
    layout();
    popBorn();
    renderUI();
    arrive();
    renderMove();
    // (opened from a gift's note: straight to the gift box)
    if (o.gifts && !GV) setTimeout(() => { if (isOpen && !decorOpen) openDecor(); }, 450);
    $('#tank-hint').hidden = !!S.hinted || view === 'list';
    if (!S.hinted) { S.hinted = true; dirty = true; }
    greet();
    api.refresh();
  }
  /* Visiting a tank: you walk up to the glass and it comes into focus, a glint runs across it, and the
     water stirs with a rush of bubbles from the sand. Walking along to the next tank (focus false), it
     slides into place instead (see visitTank), with just the glint and the bubbles, so it never
     zooms again once it has settled. */
  function arrive(focus = true) {
    const st = $('#tank-stage');
    if (!UIFX.reduced()) {
      const c = focus ? 'arrive' : 'glint';
      st.classList.remove('arrive', 'glint'); void st.offsetWidth; st.classList.add(c);
      clearTimeout(st._arT); st._arT = setTimeout(() => st.classList.remove(c), 1500);
    }
    if (!sc || view !== 'tank') return;
    for (let i = 0; i < (focus ? 22 : 14); i++) {
      const x = sc.ix0 + sc.iw * (0.05 + 0.9 * Math.random());
      TankEnv.bubble(sc, x, Math.min(sc.floor(x), sc.iy1) - U * rand(0.5, 3), U * rand(0.15, 0.5), { z: rand(0.2, 0.9) });
    }
  }
  /* Walking along to another of your tanks, as along a gallery: a picture of the tank you were looking at
     drifts away to one side and fades as the next glides in from the other, so the glass is never
     empty, and the next settles without any bounce. The name and description slide in to match. */
  function snapshot() {
    const g = document.createElement('canvas');
    g.className = 'tank-ghost'; g.setAttribute('aria-hidden', 'true');
    g.width = cv.width; g.height = cv.height;
    const x = g.getContext('2d');
    render();
    // (the GPU's picture can only be copied in the same moment it is drawn)
    if (sc.gl && glOn && TankGL.render(cv, T, ptr)) x.drawImage(glc, 0, 0, g.width, g.height);
    else x.drawImage(cv, 0, 0);
    return g;
  }
  const visitTank = (t, after, dir = Math.sign(t - here) || 1) => {
    const st = $('#tank-stage'), card = $('#m-tank .card'), go = () => { if (t !== here) switchTank(t); renderUI(); if (after) after(); };
    if (st._ghost) { st._ghost.remove(); st._ghost = null; }
    if (UIFX.reduced() || view !== 'tank' || !sc || card.closest('[hidden]')) { go(); play('glass'); return; }
    let ghost = null;
    try { ghost = snapshot(); } catch (e) { ghost = null; }
    const D = dir < 0 ? -1 : 1, ease = 'cubic-bezier(.3, .7, .25, 1)';
    // the picture starts drifting away at once (this motion carries on smoothly even while the next
    // tank is being built), and the live glass waits hidden behind it
    const old = sc.gl ? glc : cv;
    if (ghost) {
      cv.after(ghost); st._ghost = ghost; old.style.opacity = '0';
      const a = ghost.animate([{ transform: 'none', opacity: 1 }, { opacity: 0.9, offset: 0.3 }, { transform: `translateX(${-D * 12}%) scale(0.97)`, opacity: 0 }], { duration: 460, easing: ease, fill: 'forwards' });
      a.onfinish = () => { ghost.remove(); if (st._ghost === ghost) st._ghost = null; };
    }
    play('glass');
    // then, a moment later, the next tank is built and glides in from the other side
    requestAnimationFrame(() => {
      old.style.opacity = '';
      if (!isOpen) return;
      UIFX.morph(card, go);
      for (const el of [$('#tank-title'), $('#tank-sub')]) { el.classList.remove('swap-in', 'swap-in-l', 'swap-in-r'); void el.offsetWidth; el.classList.add(dir < 0 ? 'swap-in-l' : 'swap-in-r'); }
      arrive(false);
      if (view !== 'tank') return;
      const shown = sc && sc.gl ? glc : cv;
      shown.animate([{ transform: `translateX(${D * 9}%) scale(0.97)`, opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: ease });
    });
  };
  function onClosed() {
    if (!isOpen) return;
    isOpen = false; closedAt = Date.now();
    hideTip();
    hideIntro();
    decorOpen = false; $('#decor-menu').hidden = true;
    giftOpen = false; $('#gift-menu').hidden = true;
    placing = null; $('#stick-hint').hidden = true; $('#stick-pop').hidden = true;
    sel = null; down = null; drag = null; moving = null;
    $('#move-menu').hidden = true;
    S.at = here;
    S.last = Date.now();
    for (const I of ints.slice()) endInt(I);
    parts = []; falling.clear(); lifted.clear(); pops.clear(); lifts = []; hold = null;
    fish = fish.filter(f => !f.leaving);
    for (const f of fish) { f.react = null; f.free = false; f.leaving = null; f.taps = []; if (f.y < sc.surf) f.y = sc.surf + f.len; }
    $('#fish-card').hidden = true;
    dockCard();
    api.persist();
    dirty = false;
    api.refresh();
    if (GV) leaveVisit();
  }
  /* If anything in the aquarium goes wrong, say so once in the console, put every fish back somewhere
     sensible in its tank, and carry on: a bug here must never stop the game. */
  let failedOnce = false, lilyT = 0, errRun = 0, rebuilt = 0;
  function frame(dt) {
    try { frameInner(dt); errRun = 0; } catch (e) {
      errRun++;
      if (!failedOnce) { failedOnce = true; console.error('Aquarium recovered from an error:', e); }
      // every problem is reported (once a session each: js/report.js), with what the aquarium was doing
      if (typeof Report !== 'undefined') Report.tank(e, { run: errRun, tank: state() });
      rescueFish();
      // the same failure frame after frame would freeze the tank: build the scene afresh from the save
      if (errRun >= 12) {
        if (typeof Report !== 'undefined') Report.freeze('aquarium', e, { tank: state(), rebuilt });
        errRun = 0; rebuilt++;
        try { rebuild(); } catch (e2) { console.error('Aquarium could not rebuild:', e2); }
      }
    }
  }
  function rebuild() {
    for (const I of ints.slice()) { try { endInt(I); } catch (e) { /* gone */ } }
    ints.length = 0;
    sel = null; down = null; drag = null; hold = null; moving = null; placing = null; decorMoving = null; hatch = null; lilyLink = null;
    swapClean();
    layout(); renderUI();
  }
  // what the aquarium is doing, in a few words (for problem reports)
  function state() {
    return { open: isOpen, here, view, tanks: S ? tanks().length : 0, fish: fish.length, recs: api && api.save ? api.save.net.length : 0, sel: sel ? sel.id : null, moving: !!moving, decor: decorOpen, gift: giftOpen, placing: !!placing, visiting: !!GV, ints: ints.length, sc: !!sc, gl: !!(sc && sc.gl), drops: drops ? drops.length : 0 };
  }
  // back to an open aquarium after time away (the phone asleep): settle it, and show what came of it
  function catchUp(now) {
    settle(now);
    materialize(here, true);
    if (sc) { for (const d of drops) if (d.row === undefined) place(d); popBorn(); }
    if (sc) syncFish(null);
    renderUI();
  }
  const lost = f => !Number.isFinite(f.x + f.y + f.vx + f.vy + f.tx + f.ty + f.z);
  function rescueFish(only) {
    if (!sc) return;
    for (const f of fish) {
      if (only && !lost(f)) continue;
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) { f.x = (sc.swim.x0 + sc.swim.x1) / 2; f.y = (sc.swim.y0 + floorAt(f.x)) / 2; }
      f.vx = Number.isFinite(f.vx) ? f.vx : 0; f.vy = Number.isFinite(f.vy) ? f.vy : 0;
      if (!Number.isFinite(f.z)) f.z = 0.3;
      if (!Number.isFinite(f.tz)) f.tz = f.z;
      if (!Number.isFinite(f.tx) || !Number.isFinite(f.ty)) { f.tx = f.x; f.ty = f.y; f.state = 'idle'; f.st = 0; f.dur = 1; }
      if (f.free) { f.free = false; f.above = false; f.hopY = undefined; }
      if (only) { f.react = null; if (f.int) { try { endInt(f.int); } catch (e) { /* already ending */ } } }
      clampPos(f);
    }
  }
  // a fish that lost its place (a number that is not one) is put back before it is drawn, and before it
  // can pass it on to its neighbours; and it is reported, with what it was doing, so the cause is found
  function checkFish() {
    const bad = fish.find(lost);
    if (!bad) return;
    if (typeof Report !== 'undefined') Report.tank(new Error('A fish lost its place'), { st: bad.state, react: bad.react && bad.react.kind, int: bad.int && bad.int.kind, free: !!bad.free, lay: bad.lay && bad.lay.ph, poi: !!bad.poi, tank: state() });
    rescueFish(true);
  }
  function frameInner(dt) {
    if (!api) return;
    if (!isOpen) {
      if ((idleT += dt) > 30) {
        idleT = 0;
        const sig = P => `${P.pearls}|${P.full}|${P.hearts}|${P.lilies}`, before = sig(pending());
        settle();
        if (sig(pending()) !== before) { api.persist(); api.refresh(); }
      }
      return;
    }
    dt = Math.min(dt, 0.05);
    // (an open aquarium always has its scene: one cleared to be built afresh is built before the fish move)
    if (!sc) { layout(); if (!sc) return; }
    if (!document.hidden) govern(dt);
    /* The fish make pearls by the clock, not by the frame: however slowly the page draws, and however long
       it was stopped (a phone put to sleep with the aquarium open, a tab in the background), the time
       counts. A gap of more than a few seconds is time away, settled as if you had come back to the
       aquarium: what the fish made, and the friendships, and on the sand when it is a batch. */
    {
      const now = Date.now(), gap = now - (S.last || now);
      if (!GV && gap > 4000) catchUp(now);
      else if (gap > 0) accrue(gap / 3600e3, true);
      S.last = now;
    }
    bake(6);
    update(dt);
    checkFish();
    if (!sc) return;
    if (view === 'tank') {
      render();
      if (sc.gl) {
        ptr[0] += (ptrTo[0] - ptr[0]) * Math.min(1, dt * 3); ptr[1] += (ptrTo[1] - ptr[1]) * Math.min(1, dt * 3);
        // if the GPU is lost, carry on with the painting alone
        if (!TankGL.render(cv, T, ptr)) { glOn = false; sc = null; layout(); }
      }
    }
    if ((lilyT -= dt) <= 0) { lilyT = 20; tickLilies(); tickRubs(); if (ruffNew) { ruffNew = false; renderUI(); if (!S.ruffleIntro && fish.some(f => moodOf(f.rec).rivals.length)) ruffleIntro(1500); } }
    if ((cardT -= dt) <= 0) {
      cardT = 0.5;
      if ((rateT -= 1) <= 0) { rateT = 4; renderRate(); }
      renderCard();
      placeCard();
      renderPearlHint();
      renderTabs();
      renderCool();
    }
    // (the aquarium's own keeping by the clock: it goes up to the cloud with your next change, see js/sync.js)
    if (dirty && (saveT -= dt) <= 0) { saveT = 5; dirty = false; api.persist(true); }
  }
  function onResize() { if (isOpen) { clearTimeout(rT); rT = setTimeout(() => { layout(); renderCard(true); }, 140); } }
  /* What is waiting in the aquariums, in all and tank by tank: pearls you can go and gather, whether a
     tank's sand is full, and new friends. A notification means something to reap, and sweeping it up
     clears it:
     - the tank you are looking at waits only on the pearls lying on its sand; what its fish are making
       comes out as they lay it in front of you (and is news when it lands);
     - any other tank (or every tank, with the aquarium closed) also waits on what its fish have made and
       not yet let go, but only once that is a good handful, about READY_H of what they make when well
       fed (it all comes out on the sand when you visit), not the pearl or two any fish is always halfway
       through. Its sand being full always counts. */
  function pending() {
    const out = { pearls: 0, value: 0, full: false, hearts: S && S.news ? S.news.length : 0, tanks: [], lilies: 0, young: 0 };
    if (!S || !api) return out;
    out.lilies = lilies().filter(L => L.res && !L.res.shown).length;
    out.young = nursery().length;
    out.gifts = (S.gifts || []).length;
    out.waiting = waiting().length;
    S.sands = S.sands || {}; S.acc = S.acc || {}; S.fedAt = S.fedAt || {};
    for (const t of tanks()) {
      let n = sandOf(t).length, v = 0;
      for (const d of sandOf(t)) v += d.v;
      const full = bedFull(t);
      if (!(isOpen && t === here)) {
        let made = 0, m = 0;
        for (const r of fishIn(t)) { const a = Math.floor(S.acc[r.uid] || 0); if (a >= 1) { m++; made += a; } }
        if (made && (full || made >= readyAt(t))) { n += m; v += made; }
      }
      out.tanks.push({ t, pearls: n, value: v, full, fish: fishIn(t).length, cap: TANKS[t].cap });
      out.pearls += n; out.value += v; out.full = out.full || full;
    }
    return out;
  }

  /* What will happen in the tanks while you are away, as things stand now (js/notify.js turns it into
     notifications): when each tank's fish grow hungry; when its sand fills with pearls (its fish making
     them as fed as they will be, a meal wearing off) and so what will be waiting by any moment; and how
     each Moonlily will end ('young', 'twins', 'none', or 'unknown' when it is too close to call, or was
     planted before its luck was drawn at planting). Nothing while visiting a friend. */
  function forecast(now = Date.now()) {
    if (!S || !api || GV) return null;
    S.sands = S.sands || {}; S.acc = S.acc || {}; S.fedAt = S.fedAt || {};
    const STEP = 10 * 60e3, AHEAD = 48 * HOUR;
    const out = { at: now, tanks: [], lilies: [] };
    for (const t of tanks()) {
      const n = fishIn(t).length, cap = bedCap(t), v0 = bedValue(t), fedAt = S.fedAt[t] || 0;
      // the rate is a straight line in how fed they are
      const R0 = n ? tankRate(t, 0) : 0, R1 = n ? tankRate(t, 1) : 0;
      const pts = [[now, v0]];
      let v = v0, x = now, fullAt = cap > 0 && v0 >= cap - 0.01 ? now : null;
      while (cap > 0 && fullAt == null && x < now + AHEAD && R1 > 0) {
        const add = (R0 + (R1 - R0) * satietyAvg(t, x, x + STEP)) * STEP / HOUR;
        if (v + add >= cap) { fullAt = x + STEP * (cap - v) / Math.max(add, 1e-9); pts.push([fullAt, cap]); v = cap; break; }
        v += add; x += STEP; pts.push([x, v]);
      }
      const at = ms => {
        if (ms <= now) return v0;
        for (let i = 1; i < pts.length; i++) if (pts[i][0] >= ms) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + (vb - va) * (ms - a) / Math.max(1, b - a); }
        return v;
      };
      out.tanks.push({ t, name: TANKS[t].name, fish: n, fedAt, hungryAt: n ? fedAt + (1 - 0.3) * FULL_MS : null, cap, value: at, fullAt });
    }
    out.valueAt = ms => out.tanks.reduce((a, T) => a + T.value(ms), 0);
    for (const L of lilies()) {
      if (L.res) continue;
      const a = fishRec(L.a), b = fishRec(L.b);
      if (!a || !b || tankOf(a) !== tankOf(b)) continue;
      // the night so far, and the rest of it as the pair will be (fed as they are now)
      const span = Math.max(0, L.end - L.last);
      const hs = L.hs + (span > 1000 ? pairH(a, b, L.last, L.end) * span : 0), ht = L.ht + span;
      const during = ht > 0 ? hs / ht : L.lead, h = LILY.lead * L.lead + (1 - LILY.lead) * during, p = Math.min(0.98, LILY.base + LILY.span * h + (L.bb || 0));
      let res = 'unknown';
      if (Number.isFinite(L.roll) && Math.abs(L.roll - p) > 0.03) {
        if (L.roll > p) res = 'none';
        else res = Number.isFinite(L.roll2) && L.roll2 < LILY.twins * (L.tw || 1) && h > LILY.twinsFrom + 0.03 ? 'twins' : 'young';
      }
      out.lilies.push({ id: L.id, t: L.t, end: L.end, pair: (SPECIES[a.id] || {}).name || 'fish', out: res });
    }
    return out;
  }

  /* ================= Market previews ================= */
  const previews = new Map();
  let pvBuilt = -1;
  const quietApi = new Proxy({}, { get: (o, k) => (k === 'ready' ? () => false : () => {}) });
  function preview(c, id, t, recs) {
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, window.devicePixelRatio || 1), key = `${id}|${w}|${h}`;
    let p = previews.get(key);
    if (!p) {
      if (pvBuilt === t) return; // one new tank per frame, so the tab never stalls
      pvBuilt = t;
      p = { sc: TankEnv.build(id, w, h, d), last: t };
      previews.set(key, p);
      if (previews.size > 14) previews.delete(previews.keys().next().value);
    }
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const x = c.getContext('2d'), dt = clamp(t - p.last, 0, 0.05);
    p.last = t;
    TankEnv.step(p.sc, dt, t, quietApi);
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, w, h);
    x.drawImage(p.sc.bg, 0, 0, w, h);
    TankEnv.back(x, p.sc, t); TankEnv.mid(x, p.sc, t);
    if (recs && recs.length) shoal(x, p, recs, dt, d);
    TankEnv.front(x, p.sc, t);
  }
  /* A few of your fish going about their day in a preview (the window onto your aquarium in the Lodge):
     each drifts from one spot in the tank to the next, turning to face its way, with the same swimming
     stroke and sprites as in the aquarium. */
  function shoal(x, p, recs, dt, d) {
    const sc = p.sc, sw = sc.swim, U = sc.U, key = recs.map(r => r.uid).join(',');
    if (p.key !== key) {
      p.key = key;
      p.school = recs.filter(r => SPECIES[r.id] && FishArt.BOX[r.id]).map(r => {
        const box = FishArt.BOX[r.id], bw = box[1] - box[0], bh = box[3] - box[2];
        const len = sizeU(clamp(r.cm || Math.sqrt(SPECIES[r.id].cm[0] * SPECIES[r.id].cm[1]), 2, 900)) * U * (TSCALE[sc.id] || 1);
        const dw = len / 0.92 * (bw / Math.max(bw, bh * 0.9));
        const f = { r, dw, dh: dw * bh / bw, z: rand(0.1, 0.9), x: rand(sw.x0, sw.x1), y: rand(sw.y0, sw.y1 - dw * 0.3), tx: 0, ty: 0, vx: 0, vy: 0, face: 1, flip: 1, wave: rand(0, TAU), wait: 0, sp: rand(0.7, 1.15) };
        f.face = f.flip = Math.random() < 0.5 ? 1 : -1;
        return f;
      });
      for (const f of p.school) { f.tx = f.x; f.ty = f.y; }
    }
    if (queue.length) bake(3);
    const order = p.school.slice().sort((a, b) => b.z - a.z);
    for (const f of order) {
      // somewhere new to be, now and then
      f.wait -= dt;
      const ex = f.tx - f.x, ey = f.ty - f.y, far = Math.hypot(ex, ey);
      if (f.wait <= 0 && far < U * 1.5) {
        f.tx = clamp(f.x + rand(-1, 1) * (sw.x1 - sw.x0) * 0.6, sw.x0 + f.dw * 0.4, sw.x1 - f.dw * 0.4);
        f.ty = clamp(f.y + rand(-1, 1) * (sw.y1 - sw.y0) * 0.4, sw.y0 + f.dh * 0.5, sw.y1 - f.dh * 0.6);
        f.wait = rand(1.2, 4);
      }
      const top = U * 3.2 * f.sp, k = Math.min(1, far / (U * 6));
      f.vx += ((ex / (far || 1)) * top * k - f.vx) * Math.min(1, dt * 1.6);
      f.vy += ((ey / (far || 1)) * top * k * 0.6 - f.vy) * Math.min(1, dt * 1.6);
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (Math.abs(f.vx) > U * 0.4) f.face = f.vx > 0 ? 1 : -1;
      f.flip += (f.face - f.flip) * Math.min(1, dt * 5);
      const pace = Math.hypot(f.vx, f.vy) / (U * 3.2);
      f.wave += dt * (2.4 + 6 * pace);
      const s = sprite(f.r.id, f.dw * d, f.r.v || 0), img = frameOf(s, Math.sin(f.wave - 0.7));
      if (!img) continue;
      const zs = 1 - f.z * 0.2, w = f.dw * zs, h = f.dh * zs;
      let flip = f.flip;
      if (Math.abs(flip) < 0.1) flip = flip < 0 ? -0.1 : 0.1;
      x.save();
      x.globalAlpha = 1 - f.z * 0.25;
      x.translate(f.x, f.y);
      x.scale(flip, 1);
      x.rotate(clamp(f.vy / (U * 6), -0.3, 0.3));
      x.drawImage(img, -w / 2, -h / 2, w, h);
      x.restore();
    }
  }

  function init(a) {
    api = a;
    S = api.save.tank;
    cv = $('#tank-canvas'); ctx = cv.getContext('2d');
    glc = $('#tank-gl');
    glReady = !/nogl/.test(location.hash) && TankGL.init(glc);
    glOn = glReady && glWant;
    cv.addEventListener('pointerleave', () => { ptrTo[0] = 0.5; ptrTo[1] = 0.5; });
    layer = document.createElement('canvas'); lctx = layer.getContext('2d');
    cv.addEventListener('pointerdown', onDown);
    // (a held finger gathers pearls: the browser's long press, and its buzz on Android, are stopped)
    cv.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', () => { down = null; drag = null; });
    $('#tank-feed').addEventListener('click', feed);
    $('#tank-view').addEventListener('click', toggleView);
    $('#m-tank').addEventListener('click', onVisitClick);
    $('#tank-sellall').addEventListener('click', sellAll);
    $('#fish-card').addEventListener('click', onCard);
    $('#tank-list').addEventListener('click', onList);
    $('#tank-tabs').addEventListener('click', onTabs);
    $('#breed-intro').addEventListener('click', onIntro);
    // young waiting for a decision (a card closed with "Later", or a hatch while the tank was shut)
    $('#tank-lilies').addEventListener('click', e => {
      // fish waiting at the Lodge: the list, with them at the top
      if (e.target.closest('[data-lodge]')) {
        play('click');
        if (view === 'list') { $('#tank-list').scrollTop = 0; return; }
        view = 'list'; listAll = multi(); sel = null; staggerList = true;
        UIFX.swap($('#m-tank .card'), $('#tank-stage'), renderUI, 1);
        return;
      }
      if (!e.target.closest('[data-young]') || hatch || !nursery().length) return;
      play('click');
      api.birth(nursery().slice(), () => { renderHead(); cardSig = ''; renderCard(true); }, e.target.closest('[data-young]'));
    });
    tipsOn($('#m-tank'));
    $('#move-menu').addEventListener('click', onMoveMenu);
    $('#decor-menu').addEventListener('click', onDecorMenu);
    $('#gift-menu').addEventListener('click', onGiftMenu);
    $('#tank-gift').addEventListener('click', () => { if (GV) openGift(); });
    $('#stick-hint').addEventListener('click', onStick);
    $('#stick-pop').addEventListener('click', onStick);
    $('#tank-decor').addEventListener('click', () => (decorOpen ? closeDecor() : openDecor()));
    $('#empty-move').addEventListener('click', () => { listAll = true; view = 'list'; play('click'); UIFX.swap($('#m-tank .card'), $('#tank-stage'), renderUI, 1); });
    // Escape closes the move panel before it closes the aquarium
    window.addEventListener('keydown', e => {
      if (moving && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeMove(); }
      else if (decorOpen && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeDecor(); }
    }, true);
    window.addEventListener('resize', onResize);
    settle();
    here = clamp(S.at | 0, 0, api.save.netTier); drops = sandOf(here);
  }

  return {
    init, open, onClosed, frame, settle, preview, homeFor, addDecor, decoCap, tipsOn, hideTip, dropTip, setGL,
    // (while visiting a friend, the game still hears about your own aquarium, as it was)
    pending: () => (GV ? Object.assign({}, GV.P, { gifts: (GV.real.save.tank.gifts || []).length }) : pending()),
    forecast,
    // the pearls an hour all your tanks make with their fish well fed (for today's tasks)
    rate: () => (S && api && !GV ? tanks().reduce((a, t) => a + tankRate(t, 1), 0) : 0),
    // a notification tapped while the aquarium is open (your own): to the tank it means, or the gift box
    goTo(o = {}) {
      if (!isOpen || GV) return false;
      // (the header, tabs and counts follow: switchTank alone left the last tank's name showing)
      if (Number.isInteger(o.tank) && o.tank !== here) { switchTank(o.tank); renderUI(); }
      if (o.gifts && !decorOpen) openDecor();
      return true;
    },
    receiveGift,
    // trading (js/trade.js)
    tradeBlock, partFish, admitFish, takeDecos,
    // fish waiting at the Lodge for room
    waiting: () => (GV || !S ? [] : waiting().slice()), bringHome, sellWaiting,
    takeNews: () => (GV ? null : takeNews()),
    visit: visitFriend, shareSnap, friendFed,
    get visiting() { return !!GV; },
    // (a friend request or an answer arrived while visiting: the band across the top says so)
    refreshVisit: () => { if (GV) renderVisit(); },
    state,
    // breeding: the young waiting for a decision, and what becomes of them
    nursery: () => (GV ? GV.young : S ? nursery() : []), keepKid, dropKid, lilyIcon: LILY_SVG, lilyCount: () => (GV ? GV.real.save.moonlilies || 0 : api ? lilyCount() : 0), refreshHead: () => { if (isOpen) { renderHead(); cardSig = ''; renderCard(true); } },
    lilyPreview,
    feedReady,
    // the Moonlily alone on a clear canvas, opening and closing gently (the daily tide's gift)
    lilyGift(c, t) {
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const x = c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
      // (no glow painted here: on so small a canvas it would show its edges; the page gives it one)
      lilyArt(x, w * 0.5, h * 0.94, h / 10.5, 0.72 + 0.18 * Math.sin(t * 0.9), t, { ph: 2, glow: 0 });
    },
    // while the aquarium is shut: blooms carry on, and one that has just closed is told of once
    lilyCheck() {
      if (!S || !api || GV) return 0;
      if (!isOpen) { tickLilies(Date.now()); tickRubs(); }
      let n = 0;
      for (const L of lilies()) if (L.res && !L.res.shown && !L.res.told) { L.res.told = 1; n++; }
      if (n || dirty) { api.persist(!n); dirty = false; }
      return n;
    },
    /* A newer save put in place while the game plays on (js/sync.js, by game.js's swap): everything
       remembered of the old one goes, as when leaving a friend's aquarium, and the tanks catch up on the
       time since that save was last played. Only while the aquarium is shut (Sync waits for that). */
    reload() {
      if (isOpen || GV) return false;
      S = api.save.tank;
      swapClean();
      fresh = []; hatch = null; spotFor = null; spots.clear();
      settle();
      here = clamp(S.at | 0, 0, api.save.netTier); drops = sandOf(here);
      return true;
    },
    // mated pairs sharing a tank (each pair once), and those with a Moonlily already
    pairs: () => { if (!S || GV) return { n: 0, free: 0 }; let n = 0, free = 0; for (const r of api.save.net) { const m = mateRec(r); if (m && r.uid < m.uid && tankOf(m) === tankOf(r)) { n++; if (!lilyOf(r.uid)) free++; } } return { n, free }; },
    _ruffle: { temper: (a, b) => tempOf(a, b), tickRubs, get rubs() { return S.rubs; }, PRONE, RUFFLED },
    _breed: { plant, canPlant, lilies: () => lilies(),
      // (for checking: where each lily stands and how far each decoration reaches along the sand, on screen)
      layout: () => (sc ? { lilies: lilies().filter(L => L.t === here).map(L => ({ id: L.id, x: lilyBase(L).x, y: lilyBase(L).y, planted: sc.ix0 + sc.iw * L.x })), decos: (sc.decos || []).map(d => ({ id: d.id, x: d.x, y: d.y, hw: d.D.w * d.k / 2 })), s: lilySize(), ix0: sc.ix0, iw: sc.iw } : null), spot: L => { const b = lilyBase(L), t = lilyTop(L); return toClient((b.x + t.x) / 2, b.y * 0.4 + t.y * 0.6); }, tickLilies, resolveLily, lilyOdds, get hatch() { return hatch; }, force(k) { forceRes = k; }, pairH, nursery: () => nursery() },
    icons: { get heart() { return heartSVG(false); }, friends: FRIENDS_SVG, food: FOOD.full, ruffle: RUFFLE_SVG },
    decosIn: t => decosIn(t),
    get isOpen() { return isOpen; },
    /* for tests and the console */
    _debug: { get S() { return S; }, get T() { return T; }, moments: { playDate, parade, keepAway, zoomies, playScenery, mope, beg, passing, byUid }, events: evlog, sim(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) { accrue(step / 3600, true); update(step); } }, lay: uid => { const f = byUid(uid); if (f) { S.acc[uid] = Math.max(S.acc[uid] || 0, 3.2); return startLay(f); } }, get layQueue() { return [...layQueue].map(([u, q]) => [u, +q.t.toFixed(2)]); }, bond: (u1, u2, v) => { const a = byUid(u1), b = byUid(u2); if (a && b) addBond(a, b, v, true); }, get fish() { return fish; }, get sel() { return sel; }, get zone() { return cardZone; }, get sc() { return sc; }, get parts() { return parts; }, reactTo, startInteraction, select, feed, tapAt, collect, settle, pearlPos, sweep, accrue, bedValue, bedCap, tankRate, pending, baseYield, pearlSprite, moveFish, swapFish, switchTank, fishIn, placeDecor, decoJoy, get decor() { return sc && sc.decos; }, get here() { return here; }, get falling() { return falling.size; }, get lifted() { return lifted.size; } },
  };
})();
