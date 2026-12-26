/* Tidesong — game data: rarities, species, fishing waters and progression. */
'use strict';

/* A weight for people to read: grams for the very small (a neon tetra, a jellyfish no bigger than a coin),
   kilograms to two places, and the giants (a Megalodon) in whole kilograms with a separator. */
const kgText = kg => (kg < 0.1 ? `${Math.max(1, Math.round(kg * 1000))} g` : kg >= 1000 ? `${Math.round(kg).toLocaleString('en-GB')} kg` : `${kg.toFixed(2)} kg`);
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'extreme'];

const RARITIES = {
  common:    { id: 'common',    name: 'Common',    color: '#bfe0c9', deep: '#5c9a78', xp: 10,   tier: 0 },
  rare:      { id: 'rare',      name: 'Rare',      color: '#86c9f7', deep: '#2f78b8', xp: 28,   tier: 1 },
  epic:      { id: 'epic',      name: 'Epic',      color: '#c8a2ff', deep: '#7a45d6', xp: 75,   tier: 2 },
  legendary: { id: 'legendary', name: 'Legendary', color: '#ffd46e', deep: '#c98a12', xp: 320,  tier: 3 },
  extreme:   { id: 'extreme',   name: 'Extreme',   color: '#ff6f86', deep: '#c0123a', xp: 1200, tier: 4 },
};

/* The green band: its width with the starter rod (a fraction of the slider). It is the same for every
   fish, so the band never tells you what is on the line; only your rod widens it (js/gear.js). A fish's
   rarity shows only in how it fights. (It is the width Legendary fish always had; every rarity below
   was retuned to it in simulation, so the odds and the length of a fight are what they were.) */
const REEL_BAND = 0.226;

/* Reel fight tuning per rarity.
   fill/drain: meter change per second inside/outside the band.
   interval: seconds between the fish choosing a new destination.
   stiff: spring stiffness range (how violently the fish moves to its destination).
   zeta: damping ratio (lower = more overshoot and twitchiness).
   hold/dart/thrash: probabilities of pausing, dashing to the far side, or thrashing in place.
   reach: how far one move takes it (a fraction of the slider); shake: how far each jerk of a thrash goes.
   wiggle: amplitude of constant small jitter.
   Legendary and extreme fish are tuned against the gear ladder in js/gear.js: with the starter kit they
   are a long shot, every tier of rod, bobber and line lifts the odds, and only a full Heirloom kit makes
   the Dragon Fish a likely catch. Epic fish sit about two tiers of gear below legendary ones (most of the
   way from rare to legendary in every setting): with the starter kit only a patient, practised angler
   lands them (about half the time, in a fight of about a minute; a hurried one hardly ever), Tier I
   makes them likely for most, and from Tier III nearly certain.
   When the band became one width for all (REEL_BAND), each rarity was refitted against the fights it had
   before, for three kinds of player at every tier of gear: Epic fish a shade calmer (their band was a
   little wider), Extreme fish quicker and reaching further (theirs was narrower), Legendary fish
   unchanged, and Common and Rare fish moving as they did, with a ring that fills a little faster and
   drains more slowly to make up for the narrower band. Catch odds came out within a point or two
   of what they were, and fights within a few percent of their length. */
const REEL = {
  common:    { fill: 0.19,  drain: 0.021, interval: [1.2, 2.5],  stiff: [3, 6],      zeta: 0.9,  hold: 0.32, dart: 0.04,  thrash: 0,    reach: [0.12, 0.5],   shake: [0.05, 0.1],    wiggle: 0.006 },
  rare:      { fill: 0.157, drain: 0.05,  interval: [0.9, 1.9],  stiff: [5, 10],     zeta: 0.78, hold: 0.26, dart: 0.1,   thrash: 0.03, reach: [0.12, 0.5],   shake: [0.05, 0.1],    wiggle: 0.01 },
  epic:      { fill: 0.112, drain: 0.087, interval: [0.6, 1.28], stiff: [6.7, 12.6], zeta: 0.61, hold: 0.18, dart: 0.205, thrash: 0.08, reach: [0.115, 0.48], shake: [0.048, 0.096], wiggle: 0.0178 },
  legendary: { fill: 0.106, drain: 0.088, interval: [0.55, 1.2], stiff: [9, 17],     zeta: 0.58, hold: 0.17, dart: 0.22,  thrash: 0.09, reach: [0.12, 0.5],   shake: [0.05, 0.1],    wiggle: 0.02 },
  extreme:   { fill: 0.092, drain: 0.084, interval: [0.5, 1.1],  stiff: [13.5, 25.7], zeta: 0.52, hold: 0.15, dart: 0.24, thrash: 0.11, reach: [0.127, 0.53], shake: [0.053, 0.106], wiggle: 0.0254 },
};

/* The player's band: holding accelerates it right, releasing lets it sink left; drag keeps it responsive. */
const BAND_PHYS = { up: 5.6, down: 4.6, drag: 3.2, bounce: 0.25 };

const REEL_START = 0.3;      // meter starts here
const REEL_ESCAPE = 0.1;     // dropping below this frees the fish
const REEL_GRACE = 1.0;      // seconds at the start before the meter can fall
/* The line tires in a fight that has stalled, so no fight drags on for minutes. For the first `after`
   seconds nothing changes. After that, whenever the ring hasn't reached a new high for `stall` seconds,
   the drain while the fish is outside the band grows by a further 100% for every `per` seconds of
   stalling (twice as fast, then three times...). Pushing the ring to a new high relaxes the line
   completely. Tuned in simulation: fights that used to drift for three to nine minutes now settle
   within about two and a half, and anything won inside a minute (all commons and rares, and every fight
   your gear has the beating of) is untouched. */
const REEL_STRAIN = { after: 60, stall: 20, per: 30 };

/* kg / cm: size ranges. measure: what the cm figure describes. worth: sale-price multiplier. */
const SPECIES = {
  trout:      { name: 'Trout',       rarity: 'common', kg: [0.4, 3.5], cm: [25, 75],  worth: 1.0,
                blurb: 'Speckled like river pebbles and quick to strike in the early light.' },
  salmon:     { name: 'Salmon',      rarity: 'common', kg: [2, 14],    cm: [50, 110], worth: 1.15,
                blurb: 'A silver traveller that remembers every river it has ever swum.' },
  pomfret:    { name: 'Pomfret',     rarity: 'common', kg: [0.3, 2],   cm: [15, 40],  worth: 1.05,
                blurb: 'A coin-bright disc that flashes like a mirror as it turns.' },
  catfish:    { name: 'Catfish',     rarity: 'common', kg: [1, 20],    cm: [40, 140], worth: 1.0,
                blurb: 'Whiskered and wise. It hums to itself on the muddy bottom.' },
  crucian:    { name: 'Crucian',     rarity: 'common', kg: [0.2, 1.6], cm: [12, 35],  worth: 0.85,
                blurb: 'A round little bronze fish, content in any still water.' },
  tilapia:    { name: 'Tilapia',     rarity: 'common', kg: [0.3, 2.8], cm: [18, 50],  worth: 0.9,
                blurb: 'Banded and bold. It guards its nest with surprising courage.' },
  carp:       { name: 'Carp',        rarity: 'common', kg: [1.5, 16],  cm: [35, 100], worth: 1.0,
                blurb: 'Patient and golden-scaled. Some say a carp can live a hundred years.' },
  puffer:     { name: 'Pufferfish',  rarity: 'rare',   kg: [0.4, 3],   cm: [15, 45],  worth: 1.1,
                blurb: 'Swells into a spiky lantern when startled. Handle with care.' },
  grouper:    { name: 'Grouper',     rarity: 'rare',   kg: [4, 45],    cm: [45, 150], worth: 1.0,
                blurb: 'A heavyweight with a cavernous mouth and a permanently grumpy face.' },
  pike:       { name: 'Pike',        rarity: 'rare',   kg: [2, 18],    cm: [50, 130], worth: 0.95,
                blurb: 'An ambush hunter that waits among the reeds like a green arrow.' },
  barracuda:  { name: 'Barracuda',   rarity: 'rare',   kg: [2.5, 24],  cm: [60, 170], worth: 1.05,
                blurb: 'Sleek, toothy and as fast as a thrown knife.' },
  bluegill:   { name: 'Bluegill',    rarity: 'common', kg: [0.1, 1.2], cm: [12, 30],  worth: 0.9,
                blurb: 'A pond sunfish with a dark ear-flap and a sunset belly. Small, scrappy and always hungry.' },
  perch:      { name: 'Perch',       rarity: 'common', kg: [0.2, 2.2], cm: [15, 45],  worth: 0.95,
                blurb: 'Barred in olive and gold with flame-orange fins. It hunts in little schools along the reeds.' },
  mudskipper: { name: 'Mudskipper',  rarity: 'common', kg: [0.03, 0.25], cm: [8, 25], worth: 0.9,
                blurb: 'Half fish, half frog. It hops across the mud on its fins and blinks with eyes on top of its head.' },
  lanternfish:{ name: 'Lanternfish', rarity: 'common', kg: [0.02, 0.15], cm: [6, 16], worth: 1.0,
                blurb: 'Rows of tiny lights glimmer along its sides, like a string of lanterns across the fen at dusk.' },
  clownfish:  { name: 'Clownfish',   rarity: 'common', kg: [0.05, 0.3], cm: [8, 16],  worth: 1.05,
                blurb: 'Orange and white with a jester\'s grin. It never strays far from its home anemone.' },
  snapper:    { name: 'Red Snapper', rarity: 'common', kg: [1, 18],    cm: [35, 100], worth: 1.05,
                blurb: 'A rosy reef fish with a sharp eye and a sharper bite.' },
  cod:        { name: 'Cod',         rarity: 'common', kg: [2, 40],    cm: [40, 150], worth: 1.0,
                blurb: 'A speckled traveller of cold water with a single chin whisker. It has fed whole villages.' },
  char:       { name: 'Arctic Char', rarity: 'common', kg: [0.5, 12],  cm: [30, 90],  worth: 1.1,
                blurb: 'Its belly blushes red in the cold and every fin is edged in white, as if dipped in snow.' },
  goldfish:   { name: 'Goldfish',    sub: 'Temple Ryukin', rarity: 'common', kg: [0.2, 2], cm: [12, 35], worth: 1.0,
                blurb: 'A temple goldfish with a flowing double tail. The keepers of Dragonmere feed them rice at dawn.' },
  roach:      { name: 'Roach',       rarity: 'common', kg: [0.1, 1.8], cm: [15, 45],  worth: 0.95,
                blurb: 'Silver as a spoon, with fins dipped in red and a ruby eye. It shoals under the willows at first light.' },
  tench:      { name: 'Tench',       rarity: 'common', kg: [0.5, 7],   cm: [25, 70],  worth: 1.0,
                blurb: 'Olive and velvet-smooth, with soft round fins and a ruby eye. Old anglers call it the doctor fish.' },
  killifish:  { name: 'Killifish',   sub: 'Lyretail', rarity: 'common', kg: [0.005, 0.03], cm: [5, 9], worth: 1.05,
                blurb: 'A sliver of sapphire freckled in red, with a lyre for a tail. It lives in the fen\'s smallest puddles.' },
  glassfish:  { name: 'Glassfish',   sub: 'Ghost', rarity: 'common', kg: [0.005, 0.02], cm: [4, 8], worth: 1.1,
                blurb: 'So clear you can count its bones. In the dusk light it is little more than a shimmer and an eye.' },
  tang:       { name: 'Blue Tang',   sub: 'Regal', rarity: 'common', kg: [0.3, 0.9], cm: [15, 31], worth: 1.05,
                blurb: 'Sapphire blue with a painter\'s palette in black and a lemon-yellow tail. Forgetful, but never unfriendly.' },
  butterflyfish: { name: 'Butterflyfish', sub: 'Copperband', rarity: 'common', kg: [0.1, 0.4], cm: [12, 22], worth: 1.05,
                blurb: 'Banded in copper, with a false eye on its back fin and a snout like tweezers for picking at the coral.' },
  herring:    { name: 'Herring',     rarity: 'common', kg: [0.1, 0.7], cm: [20, 45],  worth: 0.85,
                blurb: 'Silver of the north. Where there is one, there are a million, flashing rainbows as they turn.' },
  sculpin:    { name: 'Sculpin',     rarity: 'common', kg: [0.2, 3],   cm: [15, 60],  worth: 0.95,
                blurb: 'A big-headed grump in mottled rust and moss, all horns and fan-like fins. It sits very still and dares you.' },
  loach:      { name: 'Loach',       sub: 'Dojo', rarity: 'common', kg: [0.02, 0.15], cm: [12, 30], worth: 0.95,
                blurb: 'A golden, whiskered weather-teller. The temple keepers say it dances before a storm.' },
  paradise:   { name: 'Paradise Fish', rarity: 'common', kg: [0.01, 0.06], cm: [6, 11], worth: 1.1,
                blurb: 'Scarlet barred with electric blue, trailing its fins like a festival banner. Small, proud and quarrelsome.' },
  bass:       { name: 'Bass',        sub: 'Largemouth', rarity: 'rare', kg: [0.8, 10], cm: [30, 75], worth: 1.0,
                blurb: 'A bucket-mouthed ambusher that bursts out from under the lily pads.' },
  eel:        { name: 'Eel',         sub: 'Glowfen', rarity: 'rare', kg: [0.5, 6],  cm: [50, 150], worth: 1.05,
                blurb: 'It slips through the marsh like a ribbon of shadow, its fins faintly glowing.' },
  lionfish:   { name: 'Lionfish',    rarity: 'rare',   kg: [0.4, 1.4], cm: [20, 45],  worth: 1.15,
                blurb: 'Striped in candy red and wrapped in fan-like fins full of venomous spines. Beautiful, and it knows it.' },
  sturgeon:   { name: 'Sturgeon',    rarity: 'rare',   kg: [10, 120],  cm: [100, 300], worth: 0.95,
                blurb: 'An armoured giant older than the ice. Rows of bony plates run along its back.' },
  snakehead:  { name: 'Snakehead',   rarity: 'rare',   kg: [1, 9],     cm: [40, 100], worth: 1.0,
                blurb: 'A dark, patterned hunter that can breathe air. It glares at you as if it owns the lake.' },
  gar:        { name: 'Gar',         sub: 'Longnose', rarity: 'rare', kg: [1, 22], cm: [60, 200], worth: 1.0,
                blurb: 'Armoured in diamond scales older than the dinosaurs, with a beak full of needles. It basks at the surface like a floating log.' },
  archerfish: { name: 'Archerfish',  rarity: 'rare',   kg: [0.1, 0.6], cm: [12, 40],  worth: 1.05,
                blurb: 'It spits a jet of water to knock fireflies off the reeds, and almost never misses.' },
  paddlefish: { name: 'Paddlefish',  rarity: 'rare',   kg: [5, 70],    cm: [80, 220], worth: 1.0,
                blurb: 'An ancient giant with a snout like an oar, freckled with pits that feel the smallest stir in the water.' },
  parrotfish: { name: 'Parrotfish',  sub: 'Queen', rarity: 'rare', kg: [0.5, 3.5], cm: [25, 60], worth: 1.1,
                blurb: 'Turquoise and rose, with a beak of fused teeth for nibbling coral. Much of the lagoon\'s white sand passed through a parrotfish.' },
  triggerfish:{ name: 'Triggerfish', sub: 'Picasso', rarity: 'rare', kg: [0.2, 1.2], cm: [15, 30], worth: 1.1,
                blurb: 'Painted in bold strokes of blue, gold and black. When frightened it wedges into the reef and locks its spine like a trigger.' },
  halibut:    { name: 'Halibut',     rarity: 'rare',   kg: [2, 150],   cm: [50, 250], worth: 1.0,
                blurb: 'A great flatfish with both eyes on one side. It lies on the fjord floor like a mottled carpet, watching upward.' },
  wolffish:   { name: 'Wolffish',    rarity: 'rare',   kg: [2, 18],    cm: [50, 150], worth: 1.0,
                blurb: 'Banded in grey, with a grin of fangs that cracks shellfish like walnuts. Less fierce than it looks. Slightly.' },
  tigerfish:  { name: 'Tigerfish',   sub: 'Siamese', rarity: 'rare', kg: [0.5, 4], cm: [20, 50], worth: 1.1,
                blurb: 'Gold barred in black, it patrols the temple shallows like a guardian. Its stripes darken when it is cross.' },
  koi:        { name: 'Koi',         rarity: 'epic',   kg: [1.2, 10],  cm: [35, 90],  worth: 1.1,
                blurb: 'Painted in crimson and snow, with fins like silk. A koi is said to bring good fortune.' },
  flyingfish: { name: 'Flying Fish', sub: 'Sting Ray', rarity: 'epic', kg: [5, 32], cm: [60, 180], measure: 'Wingspan', worth: 1.0,
                blurb: 'It glides through the deep on luminous wings, trailing a whip of a tail.' },
  angelfish:  { name: 'Angelfish',   rarity: 'epic',   kg: [0.1, 0.6], cm: [15, 35],  measure: 'Height', worth: 1.1,
                blurb: 'Tall as a sail and striped like moonlight through reeds, it drifts with impossible grace.' },
  betta:      { name: 'Betta',       sub: 'Fighting Fish', rarity: 'epic', kg: [0.02, 0.12], cm: [6, 16], worth: 1.1,
                blurb: 'A little warrior in a gown of sapphire and crimson silk. Its fins ripple like a dancer\'s veils.' },
  seahorse:   { name: 'Seahorse',    sub: 'Golden', rarity: 'epic', kg: [0.02, 0.15], cm: [12, 35], measure: 'Height', worth: 1.15,
                blurb: 'It curls its tail around the coral and rises like a chess knight cast in gold.' },
  oarfish:    { name: 'Oarfish',     rarity: 'epic',   kg: [20, 200],  cm: [300, 800], worth: 1.0,
                blurb: 'A silver ribbon of the deep with a crimson crown. Sailors once swore it was a sea serpent.' },
  swordfish:  { name: 'Swordfish',   rarity: 'epic',   kg: [50, 450],  cm: [150, 450], worth: 1.0,
                blurb: 'A blade-billed sprinter. It cuts through Dragonmere\'s red moonlight like a drawn sword.' },
  axolotl:    { name: 'Axolotl',     sub: 'Leucistic', rarity: 'epic', kg: [0.06, 0.25], cm: [15, 30], worth: 1.15,
                blurb: 'Rose-pink and forever smiling, with feathery gills that wave like fronds. It never quite grows up, and seems happier for it.' },
  anglerfish: { name: 'Anglerfish',  sub: 'Lantern', rarity: 'epic', kg: [0.5, 8], cm: [20, 100], worth: 1.05,
                blurb: 'It fishes in the dark with a lantern of its own, a cold blue light on a rod above a mouthful of needles.' },
  mandarin:   { name: 'Mandarinfish', rarity: 'epic',  kg: [0.01, 0.05], cm: [5, 8], worth: 1.15,
                blurb: 'Painted in swirls of orange and electric blue, as if a child had been let loose with every colour. Shy, slow and impossibly bright.' },
  icefish:    { name: 'Icefish',     sub: 'Crystal', rarity: 'epic', kg: [0.5, 3.5], cm: [25, 75], worth: 1.1,
                blurb: 'Pale as frost with a crocodile\'s snout. Its blood carries no red at all, so it glows white even in the deep.' },
  flowerhorn: { name: 'Flowerhorn',  rarity: 'epic',   kg: [0.4, 1.6], cm: [20, 40],  worth: 1.1,
                blurb: 'Crowned with a great crimson dome and scattered with pearls. The temple keepers say it brings luck to whoever it chooses.' },
  penguin:    { name: 'Penguin',     sub: 'Emperor',   rarity: 'legendary', kg: [22, 42], cm: [100, 130], measure: 'Height', worth: 1.0,
                blurb: 'Royalty of the frozen deep. Nobody knows how it ended up on your hook, and it is not telling.' },
  dolphin:    { name: 'Dolphin',     sub: 'Bottlenose', rarity: 'legendary', kg: [150, 300], cm: [200, 400], worth: 1.05,
                blurb: 'Clever, playful and endlessly curious. It came to see what you were doing, and stayed long enough to be remembered.' },
  dragonfish: { name: 'Dragon Fish', sub: 'Arowana',   rarity: 'extreme', kg: [3.5, 8], cm: [60, 110], worth: 1.0,
                blurb: 'Scales of molten gold and ember, whiskers like a dragon. Its catch is spoken of for generations.' },
};

/* ================= Series 2 =================
   92 more to find, for 150 in all: new fish in every water (each with its own exclusives), and a sixth
   water beyond Dragonmere, Sirensong Cove, where the Red-Headed Mermaid sings at moonrise. Prices,
   rarities and sizes follow the first series, so a catch is worth what it always was. */
Object.assign(SPECIES, {
  // ---- Mistwillow Pond ----
  rudd:       { name: 'Rudd',        rarity: 'common', kg: [0.1, 1.8],  cm: [15, 45],  worth: 0.95,
                blurb: 'Brassy gold with blood-red fins and an upturned mouth for sipping flies from the surface.' },
  bream:      { name: 'Bream',       rarity: 'common', kg: [0.5, 8],    cm: [30, 75],  worth: 1.0,
                blurb: 'A deep bronze slab of a fish that grubs along the bottom in big lazy shoals. Its slime is the stuff of legend.' },
  dace:       { name: 'Dace',        rarity: 'common', kg: [0.05, 0.6], cm: [12, 30],  worth: 0.95,
                blurb: 'A slim silver dart with lemon-tinted fins. It lives wherever the water runs quickest.' },
  chub:       { name: 'Chub',        rarity: 'common', kg: [0.5, 5],    cm: [30, 60],  worth: 1.0,
                blurb: 'Big-headed and bronze, with fins edged in coral. It eats anything and fears everything.' },
  minnow:     { name: 'Minnow',      sub: 'Eurasian', rarity: 'common', kg: [0.005, 0.03], cm: [5, 12], worth: 0.9,
                blurb: 'A tiny striped scrap of a fish. In spring the males turn green-backed and red-bellied for the season.' },
  gudgeon:    { name: 'Gudgeon',     rarity: 'common', kg: [0.02, 0.2], cm: [8, 20],   worth: 0.9,
                blurb: 'A freckled bottom-dweller with a little pair of whiskers. Many an angler\'s very first catch.' },
  pumpkinseed:{ name: 'Pumpkinseed', rarity: 'common', kg: [0.05, 0.4], cm: [10, 25],  worth: 1.05,
                blurb: 'A sunfish painted in orange and turquoise squiggles, with a scarlet spot on its ear flap.' },
  bleak:      { name: 'Bleak',       rarity: 'common', kg: [0.01, 0.06], cm: [8, 18],  worth: 0.9,
                blurb: 'A ribbon of pure silver. Its scales were once ground up to make artificial pearls.' },
  crappie:    { name: 'Crappie',     sub: 'Black', rarity: 'common', kg: [0.2, 2], cm: [15, 40], worth: 1.0,
                blurb: 'Speckled like ink on paper, with sail-like fins and a mouth as thin as tissue.' },
  zander:     { name: 'Zander',      rarity: 'rare',   kg: [1, 12],     cm: [40, 100], worth: 1.0,
                blurb: 'A glassy-eyed hunter of murky water. Its eyes catch the light like a cat\'s, and it hunts best at twilight.' },
  muskie:     { name: 'Muskellunge', rarity: 'rare',   kg: [4, 30],     cm: [70, 160], worth: 1.0,
                blurb: 'The fish of ten thousand casts: a great barred pike that ignores almost everything you offer it.' },
  orfe:       { name: 'Golden Orfe', rarity: 'rare',   kg: [0.5, 4],    cm: [30, 60],  worth: 1.1,
                blurb: 'Molten orange-gold, it cruises just under the surface on sunny mornings, gleaming like a candle flame.' },
  pondjelly:  { name: 'Jellyfish',   sub: 'Peach Blossom', rarity: 'epic', kg: [0.001, 0.005], cm: [1.5, 2.5], measure: 'Bell', worth: 1.15,
                blurb: 'A freshwater jellyfish no bigger than a coin. In late summer they appear in the pond all at once, like falling blossom.' },
  goldentrout:{ name: 'Golden Trout', rarity: 'epic',  kg: [0.2, 2],    cm: [15, 45],  worth: 1.1,
                blurb: 'Gold flanks blazing with a crimson stripe and a row of dark thumbprints. It lives only where the water is coldest and clearest.' },
  // ---- Lanternfen Marsh ----
  neon:       { name: 'Neon Tetra',  rarity: 'common', kg: [0.001, 0.005], cm: [2.5, 4], worth: 1.1,
                blurb: 'A sliver of electric blue over a ruby belly. A shoal of them glows like a dropped necklace in the dark water.' },
  glowlight:  { name: 'Glowlight Tetra', rarity: 'common', kg: [0.001, 0.004], cm: [3, 4.5], worth: 1.1,
                blurb: 'Clear as amber glass, with a single fiery stripe from nose to tail lit like a lantern wick.' },
  hatchetfish:{ name: 'Hatchetfish', sub: 'Marbled', rarity: 'common', kg: [0.003, 0.012], cm: [3, 6], worth: 1.05,
                blurb: 'Shaped like the blade of a hatchet. It skims the surface, and can flutter right out of the water to escape.' },
  guppy:      { name: 'Guppy',       sub: 'Fancy', rarity: 'common', kg: [0.001, 0.005], cm: [3, 6], worth: 1.05,
                blurb: 'A small body and an enormous tail, every one painted differently. The marsh children call them rainbow fish.' },
  pickerel:   { name: 'Pickerel',    sub: 'Chain', rarity: 'common', kg: [0.3, 3], cm: [30, 70], worth: 0.95,
                blurb: 'A little pike in a chain-link coat of green and gold, waiting among the reeds for something to pass.' },
  molly:      { name: 'Molly',       sub: 'Black Sailfin', rarity: 'common', kg: [0.005, 0.03], cm: [6, 12], worth: 1.0,
                blurb: 'Velvet black with a sail of a fin. It grazes the soft green fuzz off every reed in the marsh.' },
  bowfin:     { name: 'Bowfin',      rarity: 'rare',   kg: [1, 9],      cm: [45, 100], worth: 1.0,
                blurb: 'A living fossil with a long ribbon of a back fin and an eyespot on its tail. It breathes air and fears nothing.' },
  piranha:    { name: 'Piranha',     sub: 'Red-bellied', rarity: 'rare', kg: [0.3, 3.5], cm: [15, 35], worth: 1.05,
                blurb: 'Silver flecked with gold, a belly like a sunset and a smile of razor teeth. Much shyer than its name.' },
  knifefish:  { name: 'Knifefish',   sub: 'Clown', rarity: 'rare', kg: [1, 5], cm: [40, 100], worth: 1.0,
                blurb: 'A humpbacked silver blade with a row of black eyespots. It swims forwards or backwards on one long rippling fin.' },
  bichir:     { name: 'Bichir',      sub: 'Ornate', rarity: 'rare', kg: [0.3, 2.5], cm: [30, 60], worth: 1.05,
                blurb: 'A dragon-like relic with a row of little sail fins down its back, gilded in a net of black and white.' },
  electriceel:{ name: 'Electric Eel', rarity: 'epic',  kg: [5, 20],     cm: [100, 250], worth: 1.0,
                blurb: 'It hunts the black water by its own electric field, and can light a lantern with a single shiver.' },
  discus:     { name: 'Discus',      sub: 'Turquoise', rarity: 'epic', kg: [0.1, 0.4], cm: [12, 20], worth: 1.15,
                blurb: 'A perfect disc painted in waves of turquoise and red. The marsh folk call it the king of the black water.' },
  arapaima:   { name: 'Arapaima',    rarity: 'epic',   kg: [30, 200],   cm: [150, 300], worth: 0.95,
                blurb: 'A giant of the flooded forest with scales like armour plates edged in red. It gulps air with a sound like a cough.' },
  // ---- Coralspire Lagoon ----
  damsel:     { name: 'Damselfish',  sub: 'Blue', rarity: 'common', kg: [0.02, 0.1], cm: [6, 10], worth: 1.0,
                blurb: 'Electric blue and fearless. It will chase fish twenty times its size away from its patch of reef.' },
  chromis:    { name: 'Chromis',     sub: 'Green', rarity: 'common', kg: [0.01, 0.06], cm: [6, 10], worth: 0.95,
                blurb: 'Pale apple-green and never alone, it hovers in a cloud of its friends over the branching coral.' },
  anthias:    { name: 'Anthias',     sub: 'Lyretail', rarity: 'common', kg: [0.01, 0.06], cm: [8, 15], worth: 1.1,
                blurb: 'Peach and lavender with a lyre for a tail. Whole fiery clouds of them hang off the edge of the reef.' },
  goby:       { name: 'Goby',        sub: 'Yellow Watchman', rarity: 'common', kg: [0.005, 0.03], cm: [6, 13], worth: 1.0,
                blurb: 'A lemon-yellow sentry dotted in blue. It shares a burrow with a blind shrimp and keeps watch for them both.' },
  blenny:     { name: 'Blenny',      sub: 'Bicolor', rarity: 'common', kg: [0.01, 0.04], cm: [8, 11], worth: 1.0,
                blurb: 'Half chocolate, half orange, with eyebrows like a cartoon. It peeks out of its little hole and grins.' },
  banggai:    { name: 'Cardinalfish', sub: 'Banggai', rarity: 'common', kg: [0.01, 0.05], cm: [5, 8], worth: 1.1,
                blurb: 'Silver barred in black and dotted with pearls, with fins like a cape. The father carries the eggs in his mouth.' },
  sergeant:   { name: 'Sergeant Major', rarity: 'common', kg: [0.05, 0.25], cm: [10, 22], worth: 0.95,
                blurb: 'Five bold black bars on yellow and silver, like stripes on a uniform. Always first to the food.' },
  wrasse:     { name: 'Wrasse',      sub: 'Bird', rarity: 'common', kg: [0.1, 0.6], cm: [20, 30], worth: 1.05,
                blurb: 'Turquoise and green with a long beak of a snout. It rows along with its fins like a bird beating its wings.' },
  moray:      { name: 'Moray Eel',   sub: 'Spotted', rarity: 'rare', kg: [2, 15], cm: [80, 200], worth: 1.0,
                blurb: 'It lives in a crack in the reef and breathes with its mouth open, looking far crosser than it is.' },
  boxfish:    { name: 'Boxfish',     sub: 'Yellow', rarity: 'rare', kg: [0.1, 0.8], cm: [10, 45], worth: 1.1,
                blurb: 'A little yellow box with black polka dots and fins like propellers. It swims as if wound up with a key.' },
  idol:       { name: 'Moorish Idol', rarity: 'rare',  kg: [0.1, 0.6],  cm: [15, 23],  worth: 1.1,
                blurb: 'Banded in black, white and gold, with a trailing banner of a fin. Sailors held it lucky to see one.' },
  porcupinefish:{ name: 'Porcupinefish', rarity: 'rare', kg: [0.5, 3], cm: [20, 60], worth: 1.05,
                blurb: 'Spotted and spiny, with big round eyes. Puffed up, it becomes a prickly ball nobody wants to swallow.' },
  unicornfish:{ name: 'Unicornfish', sub: 'Bluespine', rarity: 'rare', kg: [1, 6], cm: [40, 70], worth: 1.0,
                blurb: 'A blue-grey surgeonfish with a horn on its forehead. Nobody is quite sure what the horn is for.' },
  batfish:    { name: 'Batfish',     sub: 'Pinnate', rarity: 'rare', kg: [0.5, 2.5], cm: [25, 45], worth: 1.1,
                blurb: 'Velvet black rimmed in flame orange, it drifts like a dead leaf so that nothing thinks to eat it.' },
  seadragon:  { name: 'Sea Dragon',  sub: 'Leafy', rarity: 'epic', kg: [0.05, 0.2], cm: [20, 35], worth: 1.15,
                blurb: 'Draped in leafy fronds of gold and green, it drifts through the kelp disguised as a scrap of seaweed.' },
  ribboneel:  { name: 'Ribbon Eel',  rarity: 'epic',   kg: [0.05, 0.3], cm: [65, 130], worth: 1.1,
                blurb: 'Electric blue with a bright yellow jaw, like a ribbon fluttering out of the sand. It changes colour as it grows.' },
  emperorangel:{ name: 'Emperor Angelfish', rarity: 'epic', kg: [0.5, 1.5], cm: [25, 40], worth: 1.1,
                blurb: 'Striped in blue and gold like a royal robe, with a mask of black. It clicks crossly at intruders.' },
  cuttlefish: { name: 'Cuttlefish', sub: 'Flamboyant', rarity: 'epic', kg: [0.05, 0.3], cm: [6, 12], worth: 1.15,
                blurb: 'It walks the reef on its arms, its skin rippling in waves of purple, yellow and red like a living neon sign.' },
  humphead:   { name: 'Napoleon Wrasse', sub: 'Humphead', rarity: 'epic', kg: [20, 190], cm: [80, 230], worth: 1.0,
                blurb: 'A great blue-green giant with a bulging forehead and lips like a king. It lives for thirty years or more.' },
  mantaray:   { name: 'Manta Ray',   rarity: 'legendary', kg: [300, 900], cm: [350, 700], measure: 'Wingspan', worth: 1.05,
                blurb: 'A great flying shadow with a snow-white belly and wings seven metres wide. It loops slowly over the lagoon, curious about you.' },
  seaturtle:  { name: 'Sea Turtle',  sub: 'Green', rarity: 'legendary', kg: [70, 190], cm: [80, 120], measure: 'Shell', worth: 1.05,
                blurb: 'An old mariner with a shell like a map of the sea. It has swum this lagoon longer than anyone has fished it.' },
  // ---- Frostveil Fjord ----
  capelin:    { name: 'Capelin',     rarity: 'common', kg: [0.01, 0.05], cm: [12, 20], worth: 0.85,
                blurb: 'Small, silver and olive-backed, in shoals so vast that whales follow them across the sea.' },
  haddock:    { name: 'Haddock',     rarity: 'common', kg: [0.5, 5],    cm: [35, 80],  worth: 1.0,
                blurb: 'Grey-backed with a black thumbprint on each side. The old fishermen call it the devil\'s thumbprint.' },
  mackerel:   { name: 'Mackerel',    rarity: 'common', kg: [0.3, 1.5],  cm: [25, 50],  worth: 0.95,
                blurb: 'Zebra-striped in green and black above, mother-of-pearl below. Fast, bold and always hungry.' },
  pollock:    { name: 'Pollock',     rarity: 'common', kg: [0.5, 9],    cm: [35, 90],  worth: 0.95,
                blurb: 'A bronze-green hunter of the kelp edges, with a jaw that juts out like a stubborn chin.' },
  redfish:    { name: 'Redfish',     sub: 'Ocean Perch', rarity: 'common', kg: [0.3, 2.5], cm: [25, 55], worth: 1.05,
                blurb: 'Flame-red and big-eyed, it lives deep and slow. Some redfish see their hundredth winter.' },
  lumpfish:   { name: 'Lumpfish',    rarity: 'rare',   kg: [1, 6],      cm: [25, 60],  worth: 1.05,
                blurb: 'Round, warty and blue-green, it clings to the rocks with a sucker on its belly. A gentle little blob.' },
  monkfish:   { name: 'Monkfish',    rarity: 'rare',   kg: [3, 40],     cm: [50, 200], worth: 1.0,
                blurb: 'Mostly mouth, fringed in seaweed whiskers. It lies on the fjord floor and waits for dinner to swim past.' },
  ratfish:    { name: 'Ratfish',     sub: 'Spotted', rarity: 'rare', kg: [0.4, 2.5], cm: [40, 100], worth: 1.1,
                blurb: 'A ghost shark with emerald eyes, a rabbit\'s face and a whip of a tail, peppered with white stars.' },
  lingcod:    { name: 'Lingcod',     rarity: 'rare',   kg: [2, 30],     cm: [50, 150], worth: 1.0,
                blurb: 'Mottled like old copper, with a mouth full of fangs. Some have flesh as blue-green as sea glass.' },
  seaangel:   { name: 'Sea Angel',   rarity: 'epic',   kg: [0.001, 0.01], cm: [1.5, 5], worth: 1.15,
                blurb: 'A tiny see-through sea snail that gave up its shell. It flaps through the icy water on little wings, its heart glowing orange.' },
  greenlandshark:{ name: 'Greenland Shark', rarity: 'epic', kg: [200, 1000], cm: [250, 640], worth: 0.95,
                blurb: 'Slow, grey and ancient. Some were already old when the first ships sailed into the fjord, four hundred years ago.' },
  lionsmane:  { name: 'Jellyfish',   sub: "Lion's Mane", rarity: 'epic', kg: [5, 150], cm: [30, 200], measure: 'Bell', worth: 1.05,
                blurb: 'The largest jellyfish of all: a golden bell trailing a mane of tentacles longer than a whale. It glows faintly under the aurora.' },
  narwhal:    { name: 'Narwhal',     rarity: 'legendary', kg: [700, 980], cm: [400, 550], worth: 1.0,
                blurb: 'The unicorn of the sea: a dappled grey whale with a spiral tusk of ivory. It sings in clicks beneath the ice.' },
  // ---- Dragonmere Sanctum ----
  medaka:     { name: 'Medaka',      sub: 'Ricefish', rarity: 'common', kg: [0.001, 0.005], cm: [3, 4.5], worth: 1.05,
                blurb: 'A little golden fish of the rice paddies, kept in ceramic bowls by the temple for a thousand years.' },
  bitterling: { name: 'Bitterling',  sub: 'Rosy', rarity: 'common', kg: [0.002, 0.01], cm: [4, 8], worth: 1.05,
                blurb: 'Its scales flush rose and violet in spring. It lays its eggs inside a freshwater mussel for safe keeping.' },
  whitecloud: { name: 'White Cloud', sub: 'Mountain Minnow', rarity: 'common', kg: [0.001, 0.004], cm: [3, 4], worth: 1.0,
                blurb: 'A mountain minnow with a golden stripe and fins tipped in cherry red. It came down from White Cloud Mountain.' },
  ayu:        { name: 'Ayu',         sub: 'Sweetfish', rarity: 'common', kg: [0.05, 0.3], cm: [15, 30], worth: 1.1,
                blurb: 'Olive and gold with a yellow mark behind the gill. Its flesh smells faintly of melon.' },
  gourami:    { name: 'Gourami',     sub: 'Pearl', rarity: 'common', kg: [0.01, 0.06], cm: [8, 12], worth: 1.05,
                blurb: 'Lace-patterned in pearls, with long feelers it uses to taste the water. The males blush orange at the throat.' },
  danio:      { name: 'Danio',       sub: 'Celestial Pearl', rarity: 'common', kg: [0.001, 0.003], cm: [2, 3], worth: 1.1,
                blurb: 'A galaxy in miniature: midnight blue scattered with golden stars, its fins striped in orange.' },
  hifin:      { name: 'Hi-fin Shark', sub: 'Banded', rarity: 'rare', kg: [1, 8], cm: [30, 100], worth: 1.1,
                blurb: 'Not a shark at all, but a sucker with a towering sail of a fin, banded in amber and black like a temple banner.' },
  giantgourami:{ name: 'Giant Gourami', rarity: 'rare', kg: [3, 15], cm: [40, 70], worth: 1.0,
                blurb: 'A big-lipped gentle giant that grows a bump on its head with age. It will eat from the keepers\' hands.' },
  mekong:     { name: 'Giant Catfish', sub: 'Mekong', rarity: 'rare', kg: [20, 150], cm: [100, 300], worth: 0.95,
                blurb: 'The largest fish of the great river: toothless, gentle and grey as river stone.' },
  oranda:     { name: 'Oranda',      sub: 'Red Cap', rarity: 'epic', kg: [0.1, 0.8], cm: [10, 25], worth: 1.15,
                blurb: 'Snow-white with a crimson crown of a hood, waddling through the water in a gown of fins. A gift for an emperor.' },
  butterflykoi:{ name: 'Butterfly Koi', rarity: 'epic', kg: [1, 8], cm: [35, 90], worth: 1.1,
                blurb: 'A koi with fins like silk banners in platinum and gold, trailing longer than its own body.' },
  mahseer:    { name: 'Mahseer',     sub: 'Golden', rarity: 'epic', kg: [5, 50], cm: [60, 180], worth: 1.05,
                blurb: 'Scales like gold coins, each as big as a thumbnail. The mightiest fighter of the mountain rivers: the tiger of the water.' },
  salamander: { name: 'Giant Salamander', sub: 'Chinese', rarity: 'legendary', kg: [15, 60], cm: [80, 180], worth: 1.0,
                blurb: 'A wrinkled, smiling giant older than the temples, with skin like river stone. The keepers bow when it surfaces.' },
  gatecarp:   { name: 'Dragon Gate Carp', rarity: 'legendary', kg: [8, 30], cm: [70, 120], worth: 1.05,
                blurb: 'A golden carp with scales like temple bells. It is said that if it leaps the falls at the Dragon Gate, it becomes a dragon.' },
  // ---- Sirensong Cove ----
  garibaldi:  { name: 'Garibaldi',   rarity: 'common', kg: [0.3, 1],    cm: [20, 35],  worth: 1.05,
                blurb: 'Bright orange as a lantern, guarding its little red garden of seaweed against all comers.' },
  sardine:    { name: 'Sardine',     rarity: 'common', kg: [0.03, 0.12], cm: [12, 22], worth: 0.85,
                blurb: 'A silver sliver with a row of dark spots. A million of them turn as one, flashing in the moonlight.' },
  seabream:   { name: 'Sea Bream',   sub: 'Gilthead', rarity: 'common', kg: [0.4, 3], cm: [25, 60], worth: 1.05,
                blurb: 'Silver with a band of gold between its eyes like a diadem. Sailors thought it the queen of the cove.' },
  mullet:     { name: 'Mullet',      sub: 'Grey', rarity: 'common', kg: [0.3, 4], cm: [30, 75], worth: 0.9,
                blurb: 'Striped in soft grey, it leaps clear of the water for no reason anyone has ever found.' },
  gurnard:    { name: 'Gurnard',     sub: 'Flying', rarity: 'rare', kg: [0.3, 2], cm: [20, 50], worth: 1.1,
                blurb: 'It walks the sea floor on finger-like fins, and opens great blue wings spotted with stars when startled.' },
  johndory:   { name: 'John Dory',   rarity: 'rare',   kg: [0.5, 3],    cm: [25, 65],  worth: 1.05,
                blurb: 'A thin golden disc with a dark thumbprint on each side, said to be left by a saint who once held it.' },
  scorpionfish:{ name: 'Scorpionfish', sub: 'Red', rarity: 'rare', kg: [0.2, 3], cm: [15, 50], worth: 1.05,
                blurb: 'A frilled and mottled red rock with eyes. It is usually discovered by someone very nearly stepping on it.' },
  conger:     { name: 'Conger Eel',  rarity: 'rare',   kg: [3, 60],     cm: [80, 300], worth: 1.0,
                blurb: 'A great grey eel that hides in the sunken ruins by day and roams the cove by night.' },
  stargazer:  { name: 'Stargazer',   rarity: 'rare',   kg: [0.5, 3],    cm: [20, 50],  worth: 1.1,
                blurb: 'It buries itself in the sand with only its eyes on top of its head, gazing up at the stars all night.' },
  nautilus:   { name: 'Nautilus',    sub: 'Chambered', rarity: 'epic', kg: [0.4, 1.3], cm: [15, 25], measure: 'Shell', worth: 1.15,
                blurb: 'An ancient wanderer that rises from the deep each night, steering its tiger-striped shell like a little submarine.' },
  octopus:    { name: 'Octopus',     sub: 'Mimic', rarity: 'epic', kg: [0.2, 1], cm: [30, 60], measure: 'Arm span', worth: 1.1,
                blurb: 'A shape-shifter in brown and cream stripes that can pretend to be a lionfish, a sea snake or a flounder.' },
  frogfish:   { name: 'Frogfish',    sub: 'Painted', rarity: 'epic', kg: [0.1, 0.6], cm: [8, 30], worth: 1.1,
                blurb: 'A lumpy orange blob that walks on its fins and fishes with a lure of its own. It can swallow prey bigger than itself.' },
  fireflysquid:{ name: 'Firefly Squid', rarity: 'epic', kg: [0.005, 0.02], cm: [5, 8], worth: 1.15,
                blurb: 'Studded with tiny blue lights, it rises on spring nights in such numbers that the whole cove glows.' },
  molamola:   { name: 'Ocean Sunfish', sub: 'Mola', rarity: 'legendary', kg: [250, 990], cm: [180, 330], worth: 1.0,
                blurb: 'A gigantic, gentle swimming head with hardly any tail. It basks on its side at the surface like a silver moon.' },
  opah:       { name: 'Moonfish',    sub: 'Opah', rarity: 'legendary', kg: [20, 80], cm: [80, 200], worth: 1.05,
                blurb: 'Round as a moon, crimson-finned and dappled with silver stars: the only fish with warm blood all through its body.' },
  coelacanth: { name: 'Coelacanth',  rarity: 'legendary', kg: [40, 90], cm: [120, 200], worth: 1.0,
                blurb: 'A deep-blue living fossil flecked with white, walking the water on lobed fins. It was thought to have vanished with the dinosaurs.' },
  mermaid:    { name: 'Mermaid',     sub: 'Red-Headed', rarity: 'extreme', kg: [45, 60], cm: [150, 175], worth: 1.0,
                blurb: 'Copper-red curls, a warm smile and a tail of sea-green and gold. She sings to the cove at moonrise, and now and then comes up to see who is listening.' },
  // ---- Emberfern Caldera (opens at level 32, and is kept secret until then) ----
  knightia:   { name: 'Knightia',    sub: 'Fossil Herring', rarity: 'common', kg: [0.01, 0.12], cm: [8, 25], worth: 0.9,
                blurb: 'A little silver herring, so common in its day that whole shoals turned to stone together. Here they still flash through the shallows by the thousand.' },
  dapedium:   { name: 'Dapedium',    rarity: 'common', kg: [0.2, 1.6],  cm: [15, 40],  worth: 1.05,
                blurb: 'Round as a dinner plate and armoured in glossy diamond scales, like tiles of black enamel. It nibbles shellfish with its little peg teeth.' },
  cephalaspis:{ name: 'Cephalaspis', sub: 'Shieldhead', rarity: 'common', kg: [0.05, 0.5], cm: [12, 30], worth: 1.0,
                blurb: 'A fish from before fish had jaws: a horseshoe of bone for a head and both eyes on top, hoovering the silt as it has for four hundred million years.' },
  climatius:  { name: 'Climatius',   sub: 'Spiny Shark', rarity: 'common', kg: [0.005, 0.05], cm: [6, 15], worth: 1.05,
                blurb: 'Not quite a shark, and bristling with spines from chin to tail, so that nothing much bigger dares to swallow it.' },
  priscacara: { name: 'Priscacara',  sub: 'Fossil Perch', rarity: 'common', kg: [0.03, 0.35], cm: [8, 20], worth: 1.0,
                blurb: 'A plucky little perch with a spiny back: the great-great-grandparent of every perch that ever took a hook.' },
  pteraspis:  { name: 'Pteraspis',   sub: 'Wingshield', rarity: 'common', kg: [0.05, 0.5], cm: [12, 25], worth: 1.05,
                blurb: 'Jawless and sealed in a shell like a little bony boat, with a pointed snout, a spike on its back and a stiff wing at each shoulder.' },
  bothriolepis:{ name: 'Bothriolepis', rarity: 'rare', kg: [0.4, 6], cm: [25, 80], worth: 1.05,
                blurb: 'A boxy armoured fish that rows along the bottom on a pair of jointed, crab-like arms. It always looks faintly puzzled.' },
  stethacanthus:{ name: 'Stethacanthus', sub: 'Anvil Shark', rarity: 'rare', kg: [8, 40], cm: [70, 200], worth: 1.1,
                blurb: 'A shark with an anvil on its back, crowned with a brush of tooth-like bristles. Nobody knows what it is for, least of all the shark.' },
  hybodus:    { name: 'Hybodus',     rarity: 'rare',   kg: [15, 120],   cm: [100, 250], worth: 1.0,
                blurb: 'A sturdy old shark with a spike before each fin on its back and two kinds of teeth: sharp ones for fish, flat ones for crunching shells.' },
  eusthenopteron:{ name: 'Eusthenopteron', sub: 'Lobe-Finned', rarity: 'rare', kg: [3, 30], cm: [50, 180], worth: 1.0,
                blurb: 'Its fins have bones inside, laid out just like an arm. Give its family a few million years and they will walk out onto the land.' },
  ammonite:   { name: 'Ammonite',    rarity: 'rare',   kg: [0.5, 25],   cm: [10, 70],  measure: 'Shell', worth: 1.1,
                blurb: 'A curl of ribbed, pearly shell with a squid peeking out. Its cousins are sold in every fossil shop; this one is very much alive, and mildly offended.' },
  helicoprion:{ name: 'Helicoprion', sub: 'Buzzsaw Shark', rarity: 'epic', kg: [150, 700], cm: [300, 750], worth: 1.1,
                blurb: 'Its lower teeth grow in a spiral like a circular saw, rolling outward all its life. One of the strangest jaws ever to swim.' },
  tiktaalik:  { name: 'Tiktaalik',   sub: 'Fishapod', rarity: 'epic', kg: [15, 80], cm: [100, 280], worth: 1.05,
                blurb: 'Half fish, half something new: a flat, crocodile head on a neck that turns, and fins with wrists strong enough to do press-ups in the shallows.' },
  anomalocaris:{ name: 'Anomalocaris', rarity: 'epic', kg: [0.5, 4], cm: [40, 100], worth: 1.15,
                blurb: 'The terror of the oldest seas: a rippling, flap-sided hunter with two spiny arms before its face and eyes on stalks. Once, it was the biggest thing alive.' },
  xiphactinus:{ name: 'Xiphactinus', sub: 'Bulldog Fish', rarity: 'epic', kg: [150, 600], cm: [350, 600], worth: 1.05,
                blurb: 'A great silver bulldog of a fish with an underbite full of fangs. It swallows supper whole: one was found with a two-metre fish still inside it.' },
  dunkleosteus:{ name: 'Dunkleosteus', rarity: 'legendary', kg: [800, 3500], cm: [350, 800], worth: 1.0,
                blurb: 'An armoured titan with no teeth at all: its jaws are self-sharpening blades of bone that snap shut faster than you can blink. It bites through other armour.' },
  ichthyosaur:{ name: 'Ichthyosaur', sub: 'Big-Eyed', rarity: 'legendary', kg: [600, 1800], cm: [350, 600], worth: 1.05,
                blurb: 'A sea reptile shaped like a dolphin, with eyes as big as dinner plates for hunting squid in the dark. It breathes air, and leaps for the joy of it.' },
  plesiosaur: { name: 'Plesiosaur',  sub: 'Long-Necked', rarity: 'legendary', kg: [500, 2500], cm: [350, 800], worth: 1.0,
                blurb: 'Four great flippers, a little smiling head and a neck as long as a rowing boat. People have been mistaking it for a lake monster for centuries.' },
  megalodon:  { name: 'Megalodon',   rarity: 'extreme', kg: [25000, 60000], cm: [1100, 1800], worth: 1.0,
                blurb: 'The largest shark that ever lived, with teeth the size of your hand and a bite that could crush a car. It circles the caldera at dawn, and the whole lake goes very quiet.' },
});

// (within each rarity, the first series, then Series 2 water by water, then Emberfern Caldera's)
const SPECIES_ORDER = [
  'trout', 'salmon', 'pomfret', 'catfish', 'crucian', 'tilapia', 'carp',
  'bluegill', 'perch', 'roach', 'tench', 'mudskipper', 'lanternfish', 'killifish', 'glassfish',
  'clownfish', 'snapper', 'tang', 'butterflyfish', 'cod', 'char', 'herring', 'sculpin', 'goldfish', 'loach', 'paradise',
  'rudd', 'bream', 'dace', 'chub', 'minnow', 'gudgeon', 'pumpkinseed', 'bleak', 'crappie',
  'neon', 'glowlight', 'hatchetfish', 'guppy', 'pickerel', 'molly',
  'damsel', 'chromis', 'anthias', 'goby', 'blenny', 'banggai', 'sergeant', 'wrasse',
  'capelin', 'haddock', 'mackerel', 'pollock', 'redfish',
  'medaka', 'bitterling', 'whitecloud', 'ayu', 'gourami', 'danio',
  'garibaldi', 'sardine', 'seabream', 'mullet',
  'knightia', 'dapedium', 'cephalaspis', 'climatius', 'priscacara', 'pteraspis',
  'puffer', 'grouper', 'pike', 'barracuda', 'bass', 'gar', 'eel', 'archerfish', 'paddlefish',
  'lionfish', 'parrotfish', 'triggerfish', 'sturgeon', 'halibut', 'wolffish', 'snakehead', 'tigerfish',
  'zander', 'muskie', 'orfe', 'bowfin', 'piranha', 'knifefish', 'bichir',
  'moray', 'boxfish', 'idol', 'porcupinefish', 'unicornfish', 'batfish',
  'lumpfish', 'monkfish', 'ratfish', 'lingcod', 'hifin', 'giantgourami', 'mekong',
  'gurnard', 'johndory', 'scorpionfish', 'conger', 'stargazer',
  'bothriolepis', 'stethacanthus', 'hybodus', 'eusthenopteron', 'ammonite',
  'koi', 'flyingfish', 'angelfish', 'axolotl', 'betta', 'anglerfish', 'seahorse', 'mandarin', 'oarfish', 'icefish', 'swordfish', 'flowerhorn',
  'pondjelly', 'goldentrout', 'electriceel', 'discus', 'arapaima', 'seadragon', 'ribboneel', 'emperorangel', 'cuttlefish', 'humphead',
  'seaangel', 'greenlandshark', 'lionsmane', 'oranda', 'butterflykoi', 'mahseer', 'nautilus', 'octopus', 'frogfish', 'fireflysquid',
  'helicoprion', 'tiktaalik', 'anomalocaris', 'xiphactinus',
  'penguin', 'dolphin', 'mantaray', 'seaturtle', 'narwhal', 'salamander', 'gatecarp', 'molamola', 'opah', 'coelacanth',
  'dunkleosteus', 'ichthyosaur', 'plesiosaur',
  'dragonfish', 'mermaid', 'megalodon'];

/* Each water has its own signature fish, and every species bites most often at its home water.
   rarity: relative weights for which rarity bites.
   fish: per rarity, relative weights for which species of that rarity bites.
   bite: multiplier on how quickly bites come. */
const LOCATIONS = [
  {
    id: 'mistwillow', name: 'Mistwillow Pond', level: 1, time: 'Early morning',
    blurb: 'A sleepy pond beneath weeping willows, where the morning mist never quite lifts.',
    rarity: { common: 87, rare: 11, epic: 2 },
    fish: {
      common: { crucian: 17, roach: 16, carp: 15, bluegill: 15, perch: 12, tench: 11, tilapia: 9, trout: 8, catfish: 6,
                rudd: 12, bream: 12, dace: 10, chub: 10, minnow: 9, gudgeon: 9, pumpkinseed: 9, bleak: 8, crappie: 8 },
      rare: { pike: 34, bass: 32, gar: 22, puffer: 12, zander: 24, muskie: 14, orfe: 20 },
      epic: { koi: 40, angelfish: 34, axolotl: 26, pondjelly: 22, goldentrout: 26 },
    },
    bite: 1.1,
  },
  {
    id: 'lanternfen', name: 'Lanternfen Marsh', level: 3, time: 'Dusk',
    blurb: 'Fireflies drift above black water. The catfish here grow whiskers like old sages.',
    rarity: { common: 78, rare: 18, epic: 4 },
    fish: {
      common: { catfish: 16, lanternfish: 15, mudskipper: 13, killifish: 13, glassfish: 12, tilapia: 9, carp: 7, bluegill: 5, crucian: 4, tench: 4, trout: 2,
                neon: 14, glowlight: 12, hatchetfish: 11, guppy: 12, pickerel: 9, molly: 10 },
      rare: { eel: 30, archerfish: 22, paddlefish: 16, pike: 12, puffer: 10, grouper: 6, bass: 4, bowfin: 20, piranha: 22, knifefish: 16, bichir: 16 },
      epic: { betta: 40, anglerfish: 30, koi: 18, flyingfish: 12, electriceel: 24, discus: 28, arapaima: 16 },
    },
    bite: 1.0,
  },
  {
    id: 'coralspire', name: 'Coralspire Lagoon', level: 6, time: 'Golden afternoon',
    blurb: 'Turquoise shallows ringed by towering spires of pink coral. Dolphins have been seen past the reef.',
    rarity: { common: 64, rare: 26, epic: 8.7, legendary: 1.3 },
    fish: {
      common: { clownfish: 20, tang: 18, butterflyfish: 16, pomfret: 14, snapper: 13, salmon: 7, tilapia: 7, catfish: 5,
                damsel: 15, chromis: 14, anthias: 14, goby: 12, blenny: 12, banggai: 10, sergeant: 13, wrasse: 11 },
      rare: { lionfish: 24, parrotfish: 20, triggerfish: 18, barracuda: 15, puffer: 12, grouper: 11,
              moray: 16, boxfish: 15, idol: 14, porcupinefish: 13, unicornfish: 12, batfish: 11 },
      epic: { seahorse: 34, mandarin: 28, flyingfish: 28, koi: 10, seadragon: 22, ribboneel: 20, emperorangel: 24, cuttlefish: 20, humphead: 14 },
      legendary: { dolphin: 40, mantaray: 32, seaturtle: 28 },
    },
    bite: 1.0,
  },
  {
    id: 'frostveil', name: 'Frostveil Fjord', level: 10, time: 'Aurora night',
    blurb: 'Ice cliffs hum beneath the aurora. Something regal is said to waddle in these waters.',
    rarity: { common: 60, rare: 27, epic: 11, legendary: 2 },
    fish: {
      common: { cod: 20, char: 18, herring: 18, sculpin: 14, salmon: 14, trout: 9, perch: 5, pomfret: 2,
                capelin: 16, haddock: 15, mackerel: 14, pollock: 13, redfish: 12 },
      rare: { sturgeon: 26, halibut: 22, wolffish: 18, pike: 12, barracuda: 12, grouper: 10, lumpfish: 16, monkfish: 14, ratfish: 13, lingcod: 15 },
      epic: { oarfish: 38, icefish: 30, flyingfish: 16, koi: 16, seaangel: 22, greenlandshark: 18, lionsmane: 20 },
      // (the penguin lives here and nowhere else)
      legendary: { penguin: 55, narwhal: 45 },
    },
    bite: 0.95,
  },
  {
    id: 'dragonmere', name: 'Dragonmere Sanctum', level: 15, time: 'Crimson moon',
    blurb: 'A crimson lake beneath floating lanterns. Legends tell of a golden dragon in its depths.',
    rarity: { common: 52, rare: 30, epic: 14.6, legendary: 2.8, extreme: 0.6 },
    fish: {
      common: { goldfish: 18, loach: 14, paradise: 13, carp: 10, salmon: 8, pomfret: 8, tilapia: 8, trout: 7, crucian: 7, catfish: 7,
                medaka: 12, bitterling: 12, whitecloud: 11, ayu: 12, gourami: 12, danio: 10 },
      rare: { snakehead: 30, tigerfish: 22, puffer: 10, grouper: 10, pike: 10, barracuda: 10, gar: 8, hifin: 20, giantgourami: 18, mekong: 14 },
      epic: { swordfish: 36, flowerhorn: 28, koi: 20, flyingfish: 16, oranda: 26, butterflykoi: 24, mahseer: 20 },
      legendary: { dolphin: 30, salamander: 36, gatecarp: 34 },
      extreme: { dragonfish: 1 },
    },
    bite: 0.9,
  },
  {
    id: 'sirensong', name: 'Sirensong Cove', level: 20, time: 'Moonrise', series: 2,
    blurb: 'A hidden cove of sea-stacks and sunken marble, where the tide glows as the moon rises. Sailors swear they hear singing.',
    rarity: { common: 46, rare: 31, epic: 18, legendary: 4, extreme: 1 },
    fish: {
      common: { garibaldi: 18, sardine: 18, seabream: 16, mullet: 15, mackerel: 9, herring: 8, snapper: 8, wrasse: 6, anthias: 5 },
      rare: { gurnard: 20, johndory: 18, scorpionfish: 17, conger: 16, stargazer: 16, moray: 8, barracuda: 7, halibut: 5 },
      epic: { nautilus: 22, octopus: 20, frogfish: 18, fireflysquid: 22, oarfish: 10, seahorse: 8, flyingfish: 6 },
      legendary: { molamola: 34, opah: 36, coelacanth: 30 },
      extreme: { mermaid: 1 },
    },
    bite: 0.9,
  },
  {
    // the seventh water: kept off the map, out of the journal and out of the scrapbook until it opens
    // (see knownSpecies and shownWaters below); its own fish live nowhere else, and a few living fossils
    // from the other waters feel at home there too
    id: 'emberfern', name: 'Emberfern Caldera', level: 32, time: 'Primeval dawn', series: 3, secret: true,
    blurb: 'A drowned volcano above the clouds, ringed by ferns as tall as towers, where time forgot to move on. Something enormous circles in the deep.',
    rarity: { common: 43, rare: 31, epic: 19.5, legendary: 5.3, extreme: 1.2 },
    fish: {
      common: { knightia: 20, dapedium: 17, cephalaspis: 16, climatius: 15, priscacara: 17, pteraspis: 15 },
      rare: { bothriolepis: 20, stethacanthus: 17, hybodus: 18, eusthenopteron: 18, ammonite: 20, gar: 5, bichir: 5, sturgeon: 4 },
      epic: { helicoprion: 24, tiktaalik: 26, anomalocaris: 26, xiphactinus: 22, nautilus: 6 },
      legendary: { dunkleosteus: 32, ichthyosaur: 30, plesiosaur: 30, coelacanth: 12 },
      extreme: { megalodon: 1 },
    },
    bite: 0.85,
  },
];

/* A secret water stays out of sight until it opens: its card is not on the map, and its own fish are
   not in the journal (not even as silhouettes), the scrapbook, the leaderboards or the Marketplace's
   search. They can still be glimpsed in a friend's aquarium, or bought from another angler. */
const SECRET_SPECIES = new Set();
for (const L of LOCATIONS) if (L.secret) for (const r in L.fish) for (const id in L.fish[r]) SECRET_SPECIES.add(id);
for (const L of LOCATIONS) if (!L.secret) for (const r in L.fish) for (const id in L.fish[r]) SECRET_SPECIES.delete(id);
const SECRET_LEVEL = Math.min(...LOCATIONS.filter(l => l.secret).map(l => l.level));
const isSecret = id => SECRET_SPECIES.has(id);
// the species an angler of this level knows of: every one once the secret water is open; before then
// all but its own, except any they have caught or been given (an `caught` record)
/* A fish of the hidden water can come to an angler below the level it opens at, traded for in the Lodge
   Marketplace or raised from such a pair. It is theirs to keep, sell, breed and trade, but until they reach
   that level it earns nothing: no badge, no week's task, no species found on the boards. */
const heldBack = (id, lv) => SECRET_SPECIES.has(id) && lv < SECRET_LEVEL;
// (a form raised from a traded pair is kept on record, but shows only once the water opens)
const knownSpecies = (lv, caught = {}) => SPECIES_ORDER.filter(id => !SECRET_SPECIES.has(id) || lv >= SECRET_LEVEL || (caught[id] && caught[id].n > 0));
// the waters on an angler's map
const shownWaters = lv => LOCATIONS.filter(l => !l.secret || lv >= l.level);

const MAX_LEVEL = 60;

/* XP needed to go from level L to L+1. */
function xpForLevel(L) {
  return Math.round(30 * Math.pow(L, 1.2));
}

function levelFromXp(xp) {
  let level = 1, floor = 0, need = xpForLevel(1);
  while (xp >= floor + need && level < MAX_LEVEL) {
    floor += need;
    level += 1;
    need = xpForLevel(level);
  }
  return { level, into: xp - floor, need };
}

function weightedPick(weights, rnd = Math.random) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = rnd() * total;
  for (const k in weights) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return Object.keys(weights)[0];
}

/* Which waters a species can be found in (for the journal). */
function whereFound(speciesId) {
  return LOCATIONS.filter(loc => {
    const table = loc.fish[SPECIES[speciesId].rarity];
    return table && table[speciesId] > 0 && loc.rarity[SPECIES[speciesId].rarity] > 0;
  });
}

/* ================= Market ================= */

/* Base sale price in Moonpearls for an average fish of each rarity. */
const VALUE = { common: 12, rare: 45, epic: 160, legendary: 1200, extreme: 5000 };

const clamp01 = v => Math.max(0, Math.min(1, v));

/* ================= Genes and shimmer =================
   Every fish carries two genes an aquarist cares about (its record's `g`):
   - size, g.s (0..1): where its length and weight sit in its kind's range. A caught fish's is simply
     where it sits; a bred one's comes from its parents: their mean, give or take, and now and then a
     growth spurt. Big parents have big young.
   - shimmer, g.a: two alleles, one from each parent. 0 is the ordinary form; 1, 2, 3 are its kind's
     shimmer forms (one for Commons and Rares, two for Epics, three for Legendary and Extreme fish).
     Shimmer is recessive: a fish shows a shimmer form only when both its alleles are shimmer ones (the
     lower-numbered form shows when they differ, so the last form, the rarest, shows only when both
     alleles are it). A fish with one shimmer allele looks ordinary but carries it; half the time a
     faint shimmer in its scales gives it away (`tell`), and the young of a shimmering parent are known
     to carry it (`known`).
   In the wild a fish's alleles are each a shimmer one with chance q, so about 2q of wild fish carry the
   shimmer, and a wild fish shimmers a quarter less often than q squared: very slightly less often than
   two ordinary carriers, found by chance, would breed one. Two known carriers raise a shimmering young
   a quarter of the time; a shimmering fish and a carrier, half the time. */
const SHIMMER = {
  forms: { common: 1, rare: 1, epic: 2, legendary: 3, extreme: 3 },
  q: { common: 0.07, rare: 0.055, epic: 0.045, legendary: 0.035, extreme: 0.03 },
  // which form a shimmer allele is, for kinds with one, two or three forms
  w: [[1], [0.65, 0.35], [0.55, 0.3, 0.15]],
  // what a shimmering fish is worth, as a multiple of an ordinary one, by form. A shimmering Common or Rare
  // sells for more than an ordinary fish one rarity up (it is rarer than one), an Epic nearly what an
  // ordinary Legendary does; Legendary
  // and Extreme stay lower, as a shimmering pair of those already breeds young worth far more than the
  // Moonlily (raising them would make breeding them a money press)
  mult: { common: [1, 15], rare: [1, 10], epic: [1, 6, 8], legendary: [1, 3, 3.6, 4.5], extreme: [1, 3, 3.6, 4.5] },
  // the Moonpearls a shimmering fish makes in a tank, as a multiple of an ordinary one's, by form
  // (on top of what its higher price adds: js/tank.js)
  pearls: [1, 1.5, 1.65, 1.8],
  tell: 0.5, mutate: 0.005, wildDamp: 0.25,
};
const formsOf = id => SHIMMER.forms[(SPECIES[id] || {}).rarity] || 1;
/* How many more Moonpearls a fish makes for its shimmer form v. */
const shimmerPearls = (id, v) => (v > 0 ? SHIMMER.pearls[Math.min(v, formsOf(id))] || SHIMMER.pearls[1] : 1);
/* The form a fish shows: 0 ordinary, else its shimmer form. */
const shimmerOf = a => (a && a[0] && a[1] ? Math.min(a[0], a[1]) : 0);
const carries = a => !!(a && (a[0] || a[1]));
function shimmerAllele(id, rnd = Math.random) {
  const n = formsOf(id), w = SHIMMER.w[n - 1];
  let r = rnd(), k = 0;
  while (k < n - 1 && r > w[k]) { r -= w[k]; k++; }
  return k + 1;
}
/* A wild fish's genes. */
function wildGenes(id, s, rnd = Math.random) {
  // (a week's event can make shimmering fish likelier: js/events.js)
  const q = (SHIMMER.q[SPECIES[id].rarity] || 0.05) * (typeof Events !== 'undefined' ? Math.sqrt(Events.mod('shiny')) : 1);
  const a = [rnd() < q ? shimmerAllele(id, rnd) : 0, rnd() < q ? shimmerAllele(id, rnd) : 0];
  if (a[0] && a[1] && rnd() < SHIMMER.wildDamp) a[1] = 0;
  return { s: clamp01(s), a };
}
/* A newborn's genes, from its parents' (each passes one of its two shimmer alleles; once in a long
   while an ordinary allele turns shimmer on the way). */
function breedGenes(A, B, rnd = Math.random) {
  const gA = A.g || { s: 0.5, a: [0, 0] }, gB = B.g || { s: 0.5, a: [0, 0] }, id = A.id;
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += rnd(); return (u - 2) / 0.577; };
  let s = (gA.s + gB.s) / 2 + gauss() * 0.1;
  if (rnd() < 0.06) s += 0.12 + rnd() * 0.08; // a growth spurt
  const pass = g => { let x = g.a[rnd() < 0.5 ? 0 : 1] || 0; if (!x && rnd() < SHIMMER.mutate) x = shimmerAllele(id, rnd); return x; };
  return { s: clamp01(s), a: [pass(gA), pass(gB)] };
}
/* Length and weight for a size gene (a little scatter, so two siblings are not twins in every way). */
function sizeFromGene(id, s, rnd = Math.random, spread = 0.14) {
  const sp = SPECIES[id], jitter = () => (rnd() - 0.5) * spread;
  const cmU = clamp01(s + jitter()), kgU = clamp01(Math.pow(s, 1.1) + jitter());
  const cm = Math.round((sp.cm[0] + (sp.cm[1] - sp.cm[0]) * cmU) * 10) / 10;
  // (to the gram for the tiny ones, to ten grams for the rest)
  const rawKg = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * kgU, kg = rawKg < 0.1 ? Math.max(0.001, Math.round(rawKg * 1000) / 1000) : Math.round(rawKg * 100) / 100;
  return { kg, cm };
}

/* Sale price from rarity, weight, length and shimmer (bigger fish within a species are worth more, and a
   shimmering one several times more). */
function fishValue(id, kg, cm, v = 0) {
  const sp = SPECIES[id];
  const kgU = clamp01((kg - sp.kg[0]) / (sp.kg[1] - sp.kg[0]));
  const cmU = clamp01((cm - sp.cm[0]) / (sp.cm[1] - sp.cm[0]));
  const m = v ? (SHIMMER.mult[sp.rarity] || [1, 4])[Math.min(v, formsOf(id))] || 3 : 1;
  return Math.max(1, Math.round(VALUE[sp.rarity] * (sp.worth || 1) * (0.7 + 0.4 * kgU + 0.3 * cmU) * m));
}

/* Roll a freshly caught fish: its size (most are modest; trophies are rare) and its genes. A week's
   event can make fish run larger (js/events.js): the luck of size stretched toward the top. */
function rollFish(id) {
  const size = Math.pow(Math.random(), 1.6 / (typeof Events !== 'undefined' ? Events.mod('size') : 1)), { kg, cm } = sizeFromGene(id, size);
  const g = wildGenes(id, size), v = shimmerOf(g.a);
  const tell = !v && carries(g.a) && Math.random() < SHIMMER.tell;
  return { id, kg, cm, size, g, v, tell, value: fishValue(id, kg, cm, v) };
}

/* ================= Moonlilies and breeding =================
   A Moonlily blooms once, for a single night. Planted beside a mated pair, it opens over BLOOM hours;
   the pair spawn in the shelter of its petals, and when it closes it gives up a seed-pearl of new life,
   or simply fades. The chance rests on how happy the pair were when it was planted (a third) and while it
   bloomed (two thirds): from 25% for a miserable pair to 95% for a joyful one. A very happy pair now and
   then has twins. Bought at the market or given by the daily tides (below). */
const LILY = { price: 2500, hours: 6, base: 0.25, span: 0.7, lead: 0.3, twins: 0.15, twinsFrom: 0.7 };
// how happy a pair is, 0..1, from a fish's pearl mood multiplier (Restless 0.75 to Joyful 1.75)
const happyOf = mult => clamp01((mult - 0.75) / 1.0);

/* ================= Daily tides =================
   A gift for coming back each day, on a seven-day round: claim once a day; a day missed and the round
   starts again. Pearls grow through the week and with the richest water you have reached (by the square
   root of what a bite there is worth next to Mistwillow, so a Sirensong angler's tides are worth about
   three times a beginner's); bait on days 3 and 5, a Moonlily on day 4, two on day 7. */
const TIDES = [
  { p: 100 }, { p: 200 }, { p: 350, bait: 'worm' }, { p: 500, lily: 1 }, { p: 650, bait: 'shrimp' }, { p: 800 }, { p: 1200, lily: 2 },
];
const TIDE_SCALE = { mistwillow: 1, lanternfen: 1.15, coralspire: 1.68, frostveil: 1.83, dragonmere: 2.44, sirensong: 2.86, emberfern: 3.1 };

/* Premium bait: used up whenever a fish bites. boost multiplies each rarity's bite weight;
   bite speeds up how soon fish bite. */
const BAITS = {
  worm:   { name: 'Glow Worms',  pack: 5, price: 75,  color: '#b8f27a', bite: 1.15,
            boost: { rare: 1.3, epic: 1.35, legendary: 1.3, extreme: 1.3 },
            blurb: 'Plump worms with a soft green glow. Rare fish find them hard to ignore.' },
  shrimp: { name: 'Moon Shrimp', pack: 5, price: 300, color: '#cfe6ff', bite: 1.25,
            boost: { rare: 1.35, epic: 1.75, legendary: 1.7, extreme: 1.7 },
            blurb: 'Silvery shrimp netted under a full moon. Prized by epic and legendary fish.' },
  roe:    { name: 'Ember Roe',   pack: 3, price: 750, color: '#ff9a5a', bite: 1.35,
            boost: { rare: 1.4, epic: 2.2, legendary: 2.3, extreme: 2.5 },
            blurb: 'Warm, glittering roe that smoulders in the water. The rarest fish rise to it.' },
};
const BAIT_ORDER = ['worm', 'shrimp', 'roe'];

function baitedWeights(loc, baitId) {
  const b = BAITS[baitId];
  const out = {};
  for (const r in loc.rarity) out[r] = loc.rarity[r] * (b && b.boost[r] ? b.boost[r] : 1);
  return out;
}

/* Percentage chance of each rarity per bite at a water, with optional bait. */
function rarityOdds(loc, baitId) {
  const w = baitedWeights(loc, baitId);
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  const out = {};
  for (const r in w) out[r] = (w[r] / total) * 100;
  return out;
}

/* Aquariums, bought in order and all kept: each new tank adds its room to the ones you have, and fish can
   move between them. Sizes, prices and the pearl yields in js/tank.js were tuned together so that a
   player who keeps good fish moves up the gear ladder about a fifth faster than one who sells
   everything, while fishing stays the main income. Every tank you own holds at least as many fish in
   all as the one tank you had before tanks were kept (8, 12, 16, 24, 32, 48), so no save loses a fish.
   The last three, the grand tanks, came later: they more than double the room (80 fish to 170), for
   pairs, families and collections. Their price is for the room and the spectacle, not the pearls: past
   80 fish your fish share the moonlight (MOON in js/tank.js), so filling them adds pearls more gently. */
const TANKS = [
  { id: 'bowl',   name: 'Glass Bowl',     cap: 8,  price: 0,
    blurb: 'A round glass bowl on the windowsill, with coloured pebbles and a sprig of green.' },
  { id: 'reed',   name: 'Reed Tank',      cap: 10, price: 250,
    blurb: 'A proper little tank: reeds, a mossy log, and an air stone that keeps the water fizzing.' },
  { id: 'lily',   name: 'Lily Garden',    cap: 12, price: 800,
    blurb: 'An oak-framed water garden with lily pads overhead, a driftwood arch and soft green moss balls.' },
  { id: 'reef',   name: 'Coral Reef',     cap: 14, price: 2500,
    blurb: 'A brass-trimmed reef of corals and swaying anemone, with a giant clam and a chest that remembers treasure.' },
  { id: 'wreck',  name: 'Shipwreck Cove', cap: 16, price: 7000,
    blurb: 'A sunken ship in a kelp forest, sunbeams slanting down through blue water. A diver\'s helmet still breathes bubbles.' },
  { id: 'palace', name: 'Moon Palace',    cap: 20, price: 18000,
    blurb: 'A moonlit underwater palace: a moon gate, a stone dragon blowing rings of bubbles, lantern plants that glow at a touch.' },
  { id: 'observatory', name: 'Starfall Observatory', cap: 24, price: 45000, grand: true,
    blurb: 'A drowned stargazer\'s tower under a broken glass dome: a brass orrery that turns, a great telescope that finds shooting stars, and constellations set in the floor that light under your fingers.' },
  { id: 'trench', name: 'Glimmerdeep Trench', cap: 30, price: 100000, grand: true,
    blurb: 'The deep sea, brought home: chimneys breathing warm shimmer, a garden of tube worms that duck at a touch, jellies glowing in the dark, and the ribs of an ancient whale to swim between.' },
  { id: 'atlantis', name: 'Sunken Atlantis', cap: 36, price: 200000, grand: true,
    blurb: 'The lost city itself: a marble colonnade under a golden dome, a sea goddess holding the sun aloft, a fountain pouring bubbles upward, and gold braziers that wake the city when they burn together.' },
];

/* Room in all the tanks owned when the newest is tier n. */
const tanksRoom = n => TANKS.slice(0, n + 1).reduce((a, t) => a + t.cap, 0);

/* Give every kept fish a home tank (its `t`). A fish already at home stays unless its tank is over its
   size. The rest settle, most valuable first: beside their mate if there is room, mates together
   otherwise, in the newest tank with room. No fish is ever dropped: if every tank is full, it goes to
   the newest. */
function homeFish(s) {
  const n = s.netTier, room = TANKS.slice(0, n + 1).map(t => t.cap), used = room.map(() => 0);
  const mates = (s.tank && s.tank.mates) || {}, byUid = new Map(s.net.map(f => [f.uid, f])), placed = new Set();
  const ok = f => Number.isInteger(f.t) && f.t >= 0 && f.t <= n;
  const put = (f, t) => { f.t = t; used[t] += 1; placed.add(f.uid); };
  const free = need => { for (let i = n; i >= 0; i--) if (room[i] - used[i] >= need) return i; return -1; };
  for (const f of s.net) if (ok(f) && used[f.t] < room[f.t]) { used[f.t] += 1; placed.add(f.uid); }
  const rest = s.net.filter(f => !placed.has(f.uid)).sort((a, b) => (b.value || 0) - (a.value || 0));
  for (const f of rest) {
    if (placed.has(f.uid)) continue;
    const m = byUid.get(mates[f.uid]);
    if (m && placed.has(m.uid) && used[m.t] < room[m.t]) { put(f, m.t); continue; }
    if (m && !placed.has(m.uid)) { const t = free(2); if (t >= 0) { put(f, t); put(m, t); continue; } }
    const t = free(1);
    put(f, t >= 0 ? t : n);
  }
}
