# Tidesong Fishing

A calm fishing game for phones and computers, played in the browser. Cast into enchanted waters, tell
what's on the line by the way it fights, and keep your favourite catches in aquariums where they make
friends, find mates and earn you Moonpearls.

**[Play Tidesong](https://vuvrtroopers.github.io/Tidesong-Fishing/)**: free, nothing to download,
and it can be installed as an app.

![A fight at Mistwillow Pond: the rod bends as the fish's shadow pulls on the line, the gold line sits inside the green band and the catch ring fills](docs/screenshots/reel-fight.jpg)

- **150 fish in six waters**, from a pond Bluegill to a Narwhal, each water with its own light,
  weather, wildlife and music.
- **Fights you read by feel.** The green band looks the same whatever bites; only the way the fish
  moves tells you whether it's a Common or a legend.
- **Living aquariums** where the fish you keep explore, make friends, find mates and make Moonpearls.
- **Shimmering forms and breeding.** Rare colour forms are passed down to the young your mated pairs
  raise.
- **Friends**: visit each other's tanks, feed their fish, send gifts, cheer great catches, trade in
  the Marketplace, and compete on leaderboards and in weekly tournaments.
- **Made entirely in code.** Every fish, rod and water is drawn by the game and every sound is
  synthesised. There is no build step and no framework.

## Contents

- [How to play](#how-to-play)
  - [Getting started](#getting-started)
  - [Controls](#controls)
  - [Catching a fish](#catching-a-fish)
  - [Levels and waters](#levels-and-waters)
  - [The Driftwood Market](#the-driftwood-market)
  - [The aquarium](#the-aquarium)
  - [Shimmer and breeding](#shimmer-and-breeding)
  - [Daily tides](#daily-tides)
  - [Weekly events and tournaments](#weekly-events-and-tournaments)
  - [Badges, the journal and your angler](#badges-the-journal-and-your-angler)
  - [Friends and the Anglers' Lodge](#friends-and-the-anglers-lodge)
  - [Saving and playing on several devices](#saving-and-playing-on-several-devices)
  - [Settings](#settings)
  - [Tips for new anglers](#tips-for-new-anglers)
- [For developers](#for-developers)
  - [Running it locally](#running-it-locally)
  - [How the repository is organised](#how-the-repository-is-organised)
  - [How the code fits together](#how-the-code-fits-together)
  - [Tuning the game](#tuning-the-game)
  - [Testing shortcuts](#testing-shortcuts)
  - [Making changes](#making-changes)
- [Hosting and online services](#hosting-and-online-services)
- [Browser support](#browser-support)
- [Spoilers](#spoilers)

---

## How to play

### Getting started

1. **Open the game** at [vuvrtroopers.github.io/Tidesong-Fishing](https://vuvrtroopers.github.io/Tidesong-Fishing/)
   on a phone, tablet or computer. Once it has loaded, it also plays offline.
2. **Start fishing.** You begin at Mistwillow Pond with a starter rod, float and line. A short
   introduction shows the basics.
3. **Sign in (optional, recommended).** Signing in with Google keeps your progress safe and lets it
   follow you between devices. It also unlocks friends, trading and the leaderboards, and adds
   **1,500 Moonpearls** to your purse as a thank-you, once. Sign in from **Account** on the wheel.
4. **Install it (optional).** Settings › App › **Install as an app** gives the game its own icon and a
   full screen. On iPhone and iPad: **Share** › **Add to Home Screen**.

The screen has two corners to know:

- **Top left: where you are.** The place name opens the **map of waters**. Below it are your
  **Moonpearls** (which open the Market) and the **Aquarium** button, which shows how many fish you
  keep.
- **Top right: the wheel**, a ship's helm. It opens the **Market**, **Journal**, **Scrapbook**,
  **Lodge**, **Account**, **Settings** and **Sound**. Something new inside glows on the helm.

Messages that slide in (a new badge, a friend's visit, an offer) can be tapped to go straight to what
they're about.

### Controls

| Action | Computer | Phone or tablet |
| --- | --- | --- |
| Cast | Click the water where you want the float to land (Space casts anywhere) | Tap the water where you want it to land |
| Reel back in before a bite | Click or press Space | Tap |
| Push the green band right | Hold the mouse button or Space | Hold anywhere |
| Let the band drift left | Let go | Lift your finger |
| Perfect catch (with Heirloom gear) | Click or press Space the instant a fish bites | Tap the instant a fish bites |

### Catching a fish

1. **Cast.** Tap where you'd like the float to land. Casts that reach too far or too short go as far
   as the line allows toward that spot.
2. **Wait.** Fish shadows drift under the surface; a big shadow is a big fish. Fish nearby turn to
   look at the float, and one circles in and nibbles before it strikes. When a brass **!** springs up
   over the float, you have a bite. Changed your mind? Tap before a bite to reel the line back in.
3. **Fight.** A track appears with a **gold line** (the fish) and a **green band** (you). Hold to push
   the band right; let go and it drifts left. While the gold line is inside the band, the ring fills.
   When it slips outside, the ring drains. **Fill the ring to land the fish.** If it drops below the
   **red mark**, the fish gets away.
4. **Keep, sell or release.** Every fish has its own weight, length and price. Keep it in your
   aquarium, sell it for Moonpearls, or let it go.

**What's on the line?** A bite never tells you its rarity, and the green band is the same width for
every fish (only your rod widens it). You find out from the fight: rarer fish move faster, change
direction more often and thrash.

| Rarity | Colour | XP | Base price | How it fights |
| --- | --- | --- | --- | --- |
| Common | Green | 10 | 12 | Steady, with long pauses |
| Rare | Blue | 28 | 45 | Quicker, with the odd dash |
| Epic | Purple | 75 | 160 | Darts and thrashes |
| Legendary | Gold | 320 | 1,200 | Fast and erratic |
| Extreme | Red | 1,200 | 5,000 | Relentless |

- **Bigger is worth more.** A fish's price grows with its weight and length on top of its rarity.
- **First catches** of each species earn a discovery bonus and a page in your journal.
- **No endless fights.** After a minute, if the ring hasn't reached a new high for 20 seconds, the
  line starts to tire: the ring drains faster while the fish is outside the band, and the meter glows
  ember-red. Push the ring to a new high and the line recovers at once.

### Levels and waters

Catches earn XP, and XP raises your level, up to level 60. New waters open as you level up. Each has
its own fish, odds of rarer bites, time of day and rare sights (a frog on a lily pad, dolphins past
the reef, a whale under the aurora).

| Water | Opens at | Fish | What it's like |
| --- | --- | --- | --- |
| Mistwillow Pond | Level 1 | 30 | A sleepy pond under weeping willows in the early-morning mist |
| Lanternfen Marsh | Level 3 | 35 | Fireflies over black water at dusk |
| Coralspire Lagoon | Level 6 | 40 | Turquoise shallows ringed by pink coral spires |
| Frostveil Fjord | Level 10 | 32 | Ice cliffs under the aurora |
| Dragonmere Sanctum | Level 15 | 37 | A crimson lake under floating lanterns and a great moon |
| Sirensong Cove | Level 20 | 28 | A hidden cove of sea stacks and sunken marble at moonrise |

Some fish live in more than one water, so the six hold 150 species between them. Keep fishing: the
map may not show everything.

![The map of waters: the painted island with each water's porthole, a water's fish and odds in the panel, and the phone layout](docs/screenshots/world-map.jpg)

**The map.** Tap the place name to open it. Waters you haven't reached lie under fog, with the level
they open at. Tap a water to see its picture, how many of its fish you've found (with outlines for
the rest) and its odds of each rarity. Then tap **Travel here**.

### The Driftwood Market

**Moonpearls** are the game's money. You earn them by selling fish, gathering them from your
aquarium, and from the daily tides, events and tournaments. You spend them in the Market (the wheel,
or tap your Moonpearls) on bait, gear, aquariums and decorations.

**Gear.** Each slot helps a different part of the fight:

- **Rods** widen the green band.
- **Bobbers** make the ring fill faster.
- **Lines** make the ring drain more slowly.

There are 86 pieces in seven themes, from Classic to Cosmic, Blossom, Critters, Beach, Mountain and
Bakery. Every piece in a tier gives the same boost for the same price, so you can choose by looks.

| Tier | Boost | Price (Moonpearls) | Level needed |
| --- | --- | --- | --- |
| Starter | none | free | 1 |
| Tier I | 2.5% | 250 | 1 |
| Tier II | 5% | 750 | 1 |
| Tier III | 7.5% | 2,000 | 1 |
| Tier IV | 10% | 5,000 | 1 |
| Tier V | 12.5% | 12,000 | 1 |
| Heirloom I | 15% | 36,000 | 18 |
| Heirloom II | 17.5% | 55,000 | 22 |
| Heirloom III | 20% | 80,000 | 26 |

<img src="docs/screenshots/rods.jpg" alt="Every rod from the Starter Willow Switch to the Heirloom Event Horizon, labelled by tier" width="640">

**The perfect catch.** With any Heirloom piece on, tap the instant a fish bites to yank it straight
out of the water with no fight. A gold ring closing on the float shows how long you have. Miss it and
the fight goes on as usual. You can turn this off in Settings.

**Gear wear.** Losing a fish can sometimes scuff a piece of your gear, more often with rarer fish.
Scuffed gear looks worn on the water and keeps four fifths of its boost. Repairing it in the Market
costs a fifth of its price. Lose another fish while a piece is scuffed and it may break, and your best
remaining piece goes on instead. Starter and Heirloom gear never wear.

**Bait.** Each bite uses up one bait. Bait brings bites sooner and makes rarer fish more likely,
though never certain.

| Bait | Pack | Price | Best for |
| --- | --- | --- | --- |
| Glow Worms | 5 | 75 | A gentle nudge toward Rare and Epic |
| Moon Shrimp | 5 | 300 | Noticeably more Epic and Legendary bites |
| Ember Roe | 3 | 750 | The best odds of Legendary and Extreme fish |

### The aquarium

Fish you keep live in your aquariums. Open them with the **Aquarium** button.

![Two aquariums: the Coral Reef and the Moon Palace, with fish, decorations and Moonpearls on the sand](docs/screenshots/aquarium.jpg)

| Tank | Holds | Price |
| --- | --- | --- |
| Glass Bowl | 8 fish | free |
| Reed Tank | 10 | 250 |
| Lily Garden | 12 | 800 |
| Coral Reef | 14 | 2,500 |
| Shipwreck Cove | 16 | 7,000 |
| Moon Palace | 20 | 18,000 |

Tanks are bought in order, and you keep every one, so you can hold up to 80 fish. Tabs switch between
your tanks, and fish can be moved or swapped between them.

- **Feed them.** A tank's fish get hungry about seven hours after a meal: its **Feed** button glows
  and its tab shows a knife and fork. Each tank has its own short wait between feeds.
- **Moonpearls.** Every fish you keep slowly makes Moonpearls, more for more valuable fish. A
  well-fed fish among friends makes about twice as much as a hungry, lonely one. Fish lay their
  pearls on the sand at the front of the tank. Tap a pearl, sweep your finger along the row, or press
  and hold to draw them in. Each tank's sand holds only a few hours' worth (more in the smaller
  tanks), and when it's full the fish stop until you gather.
- **Friendships.** Fish that spend time together become Acquainted, then Friends, then Best friends.
  Two of the same species who grow closest of all become **mates** for life. Now and then two fish
  don't get on and grow ruffled while they share a tank, which costs them a little of their pearls.
  Giving one of them another tank solves it.
- **Decorations** from the Market's Decor tab make fish happier and give them places to explore.
- **Tap a fish** for its card: its size, temperament and friends. You can star it, sell it, move it
  to another tank or release it. **Sell unstarred** clears out every fish you haven't starred.

### Shimmer and breeding

**Shimmering fish.** Every species has a rare shimmer form: brilliant colours with a glitter that
catches the light. Epics have two, and Legendary and Extreme fish have three. A shimmering fish is
worth many times as much, makes more Moonpearls in a tank and is starred automatically when kept.

**Breeding.** Plant a **Moonlily** (2,500 Moonpearls in the Decor tab, or a gift from the daily tides)
from a mated fish's card. The pair must share a tank, and your aquariums need room for a young one.
The lily blooms beside them for six hours. If the pair are happy (well fed, in good company), it
leaves them a young one when it closes, occasionally twins.

**Shimmer is inherited.** Each fish carries two hidden shimmer genes, one from each parent. A fish
with one gene looks ordinary but can pass it on. Its card may say "Faint shimmer" or "Carries the
shimmer". Breed two carriers, or a carrier with a shimmering fish, and some of the young may shimmer.
Size runs in families too.

### Daily tides

Each day you fish, a tide comes in with a gift, brought by the day's first catch once you sell, keep
or release it. Fish on seven days in a row for the full round. Each day's gift is grander than the
last, and a day without a catch starts the round again. The Moonpearls grow with the finest water you
have reached; these are the Mistwillow amounts:

| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Moonpearls | 100 | 200 | 350 | 500 | 650 | 800 | 1,200 |
| And | | | 5 Glow Worms | a Moonlily | 5 Moon Shrimp | | 2 Moonlilies |

### Weekly events and tournaments

Every week brings something new, the same for everyone. A week runs from Monday 00:00 UTC. It can
bring:

- a festival fish that visits once a year
- a market paying more for certain fish
- tasks with gifts
- a lucky streak (more XP, more shimmering fish, bigger fish)
- a sale
- a **tournament**

The week's card shows what's on, and the Lodge's **Events** page has the details.

**Tournaments** take your single best fish of the week that fits the cup: the heaviest, the longest,
or the biggest for its kind. Every catch that beats your entry replaces it. Signed-in anglers appear
in the standings, and when the cup closes the prizes arrive in a couple of minutes.

| Cup | 1st | 2nd | 3rd | Everyone who enters |
| --- | --- | --- | --- | --- |
| Weekly cup | 3,000 Moonpearls and a Moonlily | 2,000 and 5 Moon Shrimp | 1,200 and 10 Glow Worms | 5 Glow Worms |
| Major cup | 6,000, 2 Moonlilies and the Champion's Cup avatar | 4,000, a Moonlily and the Silver Cup | 2,500, 3 Ember Roe and the Bronze Cup | 300 Moonpearls and 5 Glow Worms |
| Grand Tournament | 12,000, 3 Moonlilies, the Champion's Cup and the season's Laurels | 8,000, 2 Moonlilies, the Silver Cup and the Laurels | 5,000, a Moonlily, the Bronze Cup and the Laurels | 600 Moonpearls and 5 Moon Shrimp |

### Badges, the journal and your angler

![The scrapbook's On the Line page, with earned medals and pencilled-in ones still to earn](docs/screenshots/scrapbook.jpg)

- **The Scrapbook** holds 185 badges in five grades (bronze, silver, gold, moon and pearl), from your
  first fish to a full Moon Palace. Some are secret until you earn them.
- **The Journal** lists every species you've found, with outlines for the ones still to find.
- **Your angler** is your name and avatar, shown wherever other anglers see you. Choose from twelve
  fishing pictures. Another 22, framed in moonlight or pearl, are earned with the grandest badges.

### Friends and the Anglers' Lodge

**Lodge** on the wheel opens the Anglers' Lodge. Signing in is needed for everything here.

![The Lodge Marketplace: the board of offers, and an offer opened with what you get and what you give](docs/screenshots/marketplace.jpg)

- **Friends.** Open your aquarium to visitors to get your own code and link. Share the link, give
  someone your code, or search for anglers by name, then send a friend request. Your friends list
  shows who is fishing right now, and you'll hear when a friend starts.
- **Visiting.** Look round a friend's tanks, feed their fish while you're there, and leave a gift (a
  decoration or a sticker for their glass). Your **visitors' book** shows who came by.
- **Cheers.** When a friend fishing at the same time as you lands a Legendary, an Extreme or a
  shimmering fish, you'll see it and can send them a cheer.
- **Marketplace.** Trade fish, Moonpearls, bait, Moonlilies, gear and decorations with other
  anglers. Post an offer for a day, three days or a week, or answer someone else's. You can accept or
  make a counter-offer. What you offer is set aside until the trade is done or the offer ends, so
  nobody can be short-changed.
- **Leaderboards.** See how you rank among everyone or just your friends: level, species found,
  heaviest and longest catches, Moonpearls earned, catch rate, your aquarium and more. Tap a friend's name for their card, with their figures beside yours and their
  badges.

### Saving and playing on several devices

- **Progress saves itself** in your browser after everything you do.
- **Signed in, your progress lives in the cloud** and follows you to every device. Each change is
  sent within a few seconds. Open the game on another device and it carries on from your latest
  progress, with no choosing and no reloading. Progress can't be rewound by going back to an older
  device.
- **On iPhone and iPad**, the Home Screen app keeps its own storage, separate from Safari's. Sign in
  in both to share one game.

### Settings

The gear on the wheel opens Settings. Everything applies at once.

- **Graphics:**
  - **Rich graphics** turns the WebGL water and lighting on or off; the simpler 2D look is lighter on
    a phone's battery.
  - **Frame rate:** 60 or 30 a second.
  - **Sharpness** and **Lighter scenery**, for older phones.
- **Comfort:**
  - **Reduce motion** gives calmer menus and a simpler catch animation.
  - **Screen shake** and **Vibration** (Off, Soft or Strong).
  - **Sound**.
- **Notifications:** reminders about hungry fish, Moonpearls to gather, new young, friends, gifts and
  trades. Choose which you want. They are quiet at night.
- **Help:** send problem reports, and see this device's problem log.
- **Account**, **Fishing** (the Perfect catch switch, once you own Heirloom gear) and **App**
  (install it).

### Tips for new anglers

- **Keep a few fish early.** Kept fish earn Moonpearls while you're away. Feed them and gather their
  pearls when you come back.
- **Upgrade the rod first.** A wider band makes every fight easier.
- **Save bait for better waters.** Bait matters most where rarer fish already bite.
- **Fish every day** to keep your tide going. Days 4 and 7 bring Moonlilies.
- **Repair scuffed gear promptly.** A repair costs far less than replacing a broken piece.
- **Star the fish you love** before you use **Sell unstarred**.
- **Open your aquarium to visitors** so friends can find you, visit and feed your fish.

---

## For developers

### Running it locally

There is nothing to install or build. Serve the folder and open it:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. To try it on a phone, use your computer's address on the same
network, such as `http://192.168.1.20:8000`. Opening `index.html` straight from disk mostly works, but
the offline worker and sign-in need a real web address.

### How the repository is organised

```text
index.html            The page: all markup and styling, and the loading screen
manifest.webmanifest  The installed app's name, colours, icons and identity (keep "id" as it is)
sw.js                 The service worker: offline play, and notifications and their taps
firestore.rules       The cloud's security rules: who may read and write what
js/                   The game, as plain scripts (each file sets one global; see below)
  data.js             Balance: rarities, species, waters, odds, the fight, prices, tanks, bait
  events-data.js      The calendar of weekly events, festival fish and prizes (plain data)
  game.js             The game loop: casting, bites, the fight, catches, saving, map, journal
  scenes.js           The painted, animated waters and their light (2D)
  water-gl.js         WebGL sky and water: reflections, ripples, bloom, god rays, haze
  fog-gl.js           WebGL sea fog for Sirensong Cove
  docks.js            The dock you fish from, dressed for each water
  flourish.js         Each water's rare moments (frog, dolphins, whale, dragon and more)
  worldmap.js         The living map of waters
  fish-art.js         Fish drawings and the shared painting kit (first 58 species)
  fish-art2.js        The next 92 species, painted with the same kit
  fish-art3.js        A later water's species (see Spoilers)
  fish-gl.js          WebGL lighting for painted fish and bobbers
  gear.js             The gear catalogue and tier ladder; bobbers and lines on the water
  rods.js             Rod modelling and lighting: materials, guides, reels, ornaments, wear
  snapart.js          The perfect catch's tutorial art
  shop.js             The Driftwood Market
  tank.js             The aquarium's life: swimming, bonds, pearls, feeding, Moonlilies, young
  tank-env.js         The six aquariums' glass, water, sand and plants
  tank-gl.js          The aquariums' light on the GPU: caustics, shafts, glass
  deco.js             Aquarium decorations
  stickers.js         Stickers friends give for each other's glass
  badges.js           Badges and the scrapbook
  tides.js            The daily tides
  avatars.js          Avatars and the Your angler card
  events.js           The weekly events' engine and tournaments
  festival.js         The weekly events on screen: the week's card, results, the Events page
  sync.js             Sign-in and the cloud save (Firebase)
  social.js           The Anglers' Lodge: friends, visits, the visitors' book, presence, cheers
  profile.js          A friend's card
  board.js            The leaderboards
  trade.js            Trading: offers, setting items aside, counter-offers, settling up
  market.js           The Marketplace screens
  notify.js           Notifications: the invitation, the settings, this device's subscription
  report.js           Problem reports: caught errors, kept on the device and sent to the cloud
  audio.js            Synthesised music, water, creatures and the fight
  voices.js           Each piece of gear's own sounds
  haptics.js          Vibration
  ui.js               Interface motion: cards and panels growing, gliding and settling
  app.js              Installing the app and registering the service worker
icons/                App icons, the favicon, the notification badge and install screenshots
img/map/              The map's island, painted ahead of time by tools/worldmap
tools/worldmap/       The map painter (paint.js) and the script that bakes img/map (bake.js)
notifier/             The background job on GitHub Actions: notifications, the tournament
                      referee and the Marketplace clean-up (see Notifications below)
.github/workflows/    notify.yml, which runs notifier/ every 15 minutes
visit/                A friend's aquarium link: its own link preview, then on to the game
claim/ decor/ new/    Gift links: each with a link preview, then on to the game with a gift
docs/                 Link-preview banners and the screenshots in this README
```

### How the code fits together

- **Plain scripts, no bundler.** `index.html` loads each file in `js/` in order with a `<script>` tag.
  Each file defines one global (`Gear`, `Tank`, `Sync`, `Social` and so on) and talks to the others
  through it. `game.js` comes last and runs the game.
- **Balance is data.** Almost every number a player feels is in `js/data.js` (see
  [Tuning the game](#tuning-the-game)).
- **Drawing.** The waters, fish and aquariums draw with WebGL where the device supports it, and fall
  back to a 2D canvas renderer. Fish and gear are painted procedurally, so there are no sprite sheets.
- **Saves.** The game saves to `localStorage` under `tidesong.save.v1`. Everything the game keeps on a
  device has a key starting `tidesong.`, because the site's address (`vuvrtroopers.github.io`) is
  shared with other apps.
- **The cloud** is Firebase:
  - Firebase Authentication for sign-in.
  - Firestore for cloud saves, friends' showcases and notes, the leaderboards, tournament entries,
    trade offers and problem reports.
  - `firestore.rules` decides who may write what. The Firebase scripts load only for players who sign
    in.
  - A signed-in player's cloud save is the one true copy. Writes are transactions that refuse to
    replace a newer version (`js/sync.js`).
- **Offline.** `sw.js` serves the game's own files network first and keeps a copy of each, so updates
  arrive the next time the game opens and it still opens without a connection.
- **Background work** (`notifier/`) runs on GitHub Actions with a Firebase service account:
  - sending notifications
  - settling tournaments
  - closing expired trade offers

### Tuning the game

| What | Where |
| --- | --- |
| Bite odds per water, its fish and unlock level | `LOCATIONS` in `js/data.js` |
| XP curve | `xpForLevel()` in `js/data.js` |
| Fight difficulty per rarity | `REEL`; the band's width is `REEL_BAND`; its feel is `BAND_PHYS` |
| The ring's start, red mark and grace period | `REEL_START`, `REEL_ESCAPE`, `REEL_GRACE` |
| Tiring line in long fights | `REEL_STRAIN` |
| Fish prices | `VALUE` per rarity, and each species' `worth`, `kg` and `cm` |
| Shimmer odds, value and pearls | `SHIMMER` |
| Bait | `BAITS` |
| Aquarium sizes and prices | `TANKS` |
| Moonlilies | `LILY` |
| Daily tides | `TIDES` and `TIDE_SCALE` |
| Gear tiers (boost, price, level) | `TIERS` in `js/gear.js` |
| Gear wear odds | the wear table in `js/gear.js` |
| Perfect catch timing | `SNAP` in `js/game.js` |
| Pearls, moods and bonds in the aquarium | `PEARL_K`, `MOOD`, `BOND_PACE`, `BED_HOURS` in `js/tank.js` |
| Badges | `add()` and `ladder()` at the top of `js/badges.js` |
| Weekly events | `js/events-data.js` |
| Each water's colours and light | `PAL` in `js/scenes.js` |

If you change the gear tiers, retune the Legendary and Extreme rows of `REEL` with them.

### Testing shortcuts

Add `#dev` to the address to jump to level 26 (which opens the six waters and every piece of gear). A
bar appears with buttons to choose the next bite's rarity and to add 50,000 Moonpearls. In the browser console:

| Command | Effect |
| --- | --- |
| `Tidesong.hook('narwhal')` | The next bite is that species (any id in `SPECIES`) |
| `Tidesong.hookRarity('epic')` | The next bite is a random fish of that rarity |
| `Tidesong.land()` | Wins the fight on the line |
| `Tidesong.__bite()` | The fish bites now |
| `Tidesong.__lose()` | The fish on the line gets away |
| `Tidesong.__scuff('rods')` | Scuffs the rod you have on (`'bobbers'`, `'lines'` too) |
| `Tidesong.shiny(2)` | The next catch shimmers, in that form |
| `Tidesong.addXp(500)` / `Tidesong.addPearls(1000)` | Grants XP or Moonpearls |
| `Tidesong.lilies(3)` / `Tidesong.bloom('twins')` | Grants Moonlilies / closes every blooming lily now (`'ok'`, `'fail'`, `'twins'`, `'shiny'`) |
| `Tank.settle(Date.now() + 6 * 3600e3)` | Lets six hours pass in the aquariums |
| `Tidesong.tideDay()` | The daily tides as if a day had passed |
| `Tidesong.event('yule')` / `Tidesong.event()` | Brings on a weekly event (any id in `js/events-data.js`) / back to the calendar. Catches made this way never enter a real cup |
| `Tidesong.badges()` | Earns every badge |
| `Tidesong.flourish('whale')` | Plays a water's rare moment |
| `Tidesong.goTo('lodge:events')` | Opens a screen the way a message would (`tank:2`, `shop:bait`, `map`, `book:tides`, `market:inbox`…) |
| `Tidesong.phase()` | What the game is doing: `idle`, `waiting`, `bite`, `reeling`, `landing`… |
| `Report.text()` | This device's problem log |
| `Tidesong.reset()` | Wipes the save |

The notifier has its own tests. In `notifier/`, run:

```bash
node --test test.mjs test-run.mjs test-chores.mjs test-referee.mjs
```

`DRY=1 node send.mjs` decides what to send without sending or writing anything.

### Making changes

- **Pushing to `main` publishes the site** through GitHub Pages, usually within a couple of minutes.
- **Adding a script:**
  - Add a `<script>` tag for it to `index.html`, in the right place in the order.
  - Add it to `FILES` in `sw.js`, so it is kept for offline play.
- **Don't rename save keys or the manifest's `id`.**
  - Players' saves are found by their keys, which start `tidesong.`.
  - Installed copies of the app are recognised by the manifest's `id`, `/Tidesong-Fishing/`. Browsers
    read the `id` from the site's root, so `"./"` would collide with other apps on the same github.io
    address.
- **Changing the cloud's data:** update `firestore.rules`, then publish it in the Firebase console
  (Firestore › Rules › **Publish**). The rules don't deploy with the site.
- **Older, very detailed notes** on how each system was designed are in this file's git history, in
  commits before the README was rewritten.

---

## Hosting and online services

The game itself is static files, so GitHub Pages hosts it for free. Sign-in, friends, trading,
leaderboards and tournaments use a Firebase project on its free plan. Notifications and tournament
results use a GitHub Actions job.

### GitHub Pages

Repository › Settings › Pages: deploy from the `main` branch, root folder. The site is served at
`https://vuvrtroopers.github.io/Tidesong-Fishing/`.

**If the address changes**, update:

- The absolute URLs in the link-preview tags of `index.html`, `visit/`, `claim/`, `decor/` and `new/`.
- The authorised domain in Firebase.
- The App Check key's domain.

Shared links show the banners in `docs/` (`social-preview.jpg` for the game, `visit-preview.jpg` for
a friend's aquarium).

### Firebase: sign-in and the cloud

The project's web settings are in `CONFIG` at the top of `js/sync.js`. They are public by design;
the rules are what protect the data. To set up a project:

1. In the Firebase console, enable **Google** under Authentication › Sign-in method. Facebook and
   Apple are built in too: switch them on in `PROVIDERS` in `js/sync.js` once they're set up in
   Firebase.
2. Add the site's domain (`vuvrtroopers.github.io`) under Authentication › Settings › Authorized
   domains.
3. Create the Firestore database and paste `firestore.rules` into its Rules tab, then **Publish**.

### Keeping the cloud honest

Anyone could call the cloud with the site's public settings from a script. **App Check** stops that:
each request carries a token showing it comes from the game on its own site. It is started in
`js/sync.js` with the site key in `APP_CHECK_KEY`. The tournament referee in `notifier/` also checks
every entry against what a real catch could be.

<details>
<summary>Setting up App Check</summary>

1. In Google Cloud, Security › reCAPTCHA: create a website key for `vuvrtroopers.github.io` (and
   `localhost`), with the checkbox challenge off.
2. In Firebase, App Check › Apps › the web app › **reCAPTCHA Enterprise**, with that key. A token
   lifetime of a day is plenty.
3. **Testing locally:** on `localhost` the game uses App Check's debug mode. Sign in, copy the *App
   Check debug token* printed in the browser console, and add it under App Check › Apps › **Manage
   debug tokens**. Keep it private.
4. **Turning it on:** App Check › APIs › Cloud Firestore shows how many requests carry a valid token.
   Once nearly all do (give it a week, so open copies of the old page reload), press **Enforce**. It
   can be switched off again from the same page.
5. **Its limit:** reCAPTCHA Enterprise assesses 10,000 tokens a month for free. Each player's game
   asks for one when it opens and once a day after. Watch the count as the game grows, and add billing
   before it nears the limit.

</details>

### Notifications

While the game is closed, players can get a few gentle notifications a day:

- Hungry fish.
- Moonpearls ready to gather.
- New young in the aquarium.
- Friends' visits and gifts.
- Trade offers.

They never come at night. The same job settles tournaments and closes expired Marketplace offers.
It's `notifier/`, run by `.github/workflows/notify.yml`, and it works on Firebase's free plan.

<details>
<summary>Setting it up, once</summary>

1. Firebase console › Project settings › **Service accounts** › **Generate new private key**. A JSON
   file downloads. Keep it private.
2. GitHub › this repository › Settings › Secrets and variables › Actions › **New repository secret**:
   name it `FIREBASE_SERVICE_ACCOUNT`, and paste the whole JSON file as the value.
3. Publish the latest `firestore.rules` in the Firebase console.
4. Actions › **Notifications** › **Run workflow**, once. It creates the signing key, and a few minutes
   later the game starts offering notifications.
5. **Keep it on time with an outside timer.** GitHub's schedule asks for a run every 15 minutes, but
   in practice it often runs only every few hours. A free timer fixes that:
   1. **A token for the timer:** GitHub › your picture › Settings › Developer settings › Personal
      access tokens › **Fine-grained tokens** › **Generate new token**.
      - Choose the longest expiry.
      - **Only select repositories**: this one.
      - **Actions**: **Read and write**, and nothing else.

      Copy the token, which starts `github_pat_`.
   2. **The timer:** at [cron-job.org](https://cron-job.org), create a job:
      - URL: `https://api.github.com/repos/VUVRTroopers/tidesong-fishing/actions/workflows/notify.yml/dispatches`
      - Schedule: every 15 minutes.
      - Method **POST**.
      - Headers: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`,
        `X-GitHub-Api-Version: 2022-11-28` and `Content-Type: application/json`.
      - Body: `{"ref":"main"}`.
      - Turn on emails for failed runs.
   3. **Keeping it switched on:** a second job, once a day, with the same headers, method **PUT**, no
      body, and the URL ending `/notify.yml/enable` instead. GitHub switches scheduled jobs off after
      60 days without a commit, and this turns it back on.
   4. **Check it:** the first job's test run should answer **204**, and a Notifications run started by
      `workflow_dispatch` appears in Actions a minute later.

   The token can only run this repository's Actions. If it leaks, delete it in GitHub and make
   another. When it expires, notifications fall back to GitHub's own schedule until you paste a new
   token into both jobs.

</details>

### Problem reports

When something goes wrong in a player's game, a short report goes to the cloud. It says what failed,
where, which copy of the game, the device and what the game was doing, and **never** includes the
player's name, account or save. Players can turn this off in Settings.

**To read the reports**, open the game with `#reports` at the end of the address and sign in. The
first time, the viewer shows your account's id. In Firestore, create a document `admins/<that id>` (it
needs no fields), then press **Try again**. **Copy all as text** puts every report on the clipboard.

### Gift links

`claim/`, `decor/` and `new/` are links for rewarding players. Each shows its own preview card where
the link is shared, then opens the game with `?gift=…`. Each gift is added once per save. Gifts are
listed in `GIFTS` in `js/game.js`:

- Give one an `until` date to close it.
- Give one `welcome: true` to show it on the welcome card.

---

## Browser support

Current Chrome, Edge, Firefox and Safari, on computers, Android, iPhone and iPad. WebGL is used where
it's available, and the game falls back to its 2D renderer where it isn't. Installing as an app works
in Chrome and Edge, and in Safari through Add to Home Screen. Firefox on a computer can't install web
apps, but plays the game as normal.

---

## Spoilers

<details>
<summary>The seventh water (don't open this if you'd like to find it yourself)</summary>

**Emberfern Caldera** opens at level 32: a drowned volcano above the clouds, ringed by ferns as tall
as towers. Until then it isn't on the map and its fish aren't in the journal. Players only glimpse
them in a friend's aquarium. At level 32 the sea boils on the map and the island rises out of it.

It holds 19 prehistoric fish found nowhere else, drawn in `js/fish-art3.js`. The rarest is the
**Megalodon**, an Extreme. Its fish can be traded below level 32, but their badges wait until the
water is reached. In code, the water is marked `secret: true` in `LOCATIONS`, and `SECRET_LEVEL` is
the level it opens at.

![Emberfern Caldera](docs/screenshots/emberfern.jpg)

</details>
