# Tidesong Fishing

A calm, hand-crafted fishing game for phone and desktop browsers. Cast into six enchanted waters,
wait for a bite, then hold to keep the gold fish marker inside your green band until the ring fills.

![A reel fight at Mistwillow Pond: the rod bends, the fish's shadow swims beneath the surface and the catch ring fills](docs/screenshots/reel-fight.jpg)

- **No build step, no server, no assets.** Open `index.html` and play. Every fish, rod and lake is
  drawn in code, and every sound is synthesised with the Web Audio API.
- **150 species** across six waters, from a pond Bluegill to a Narwhal, the elusive Dragon Fish and,
  far out in Sirensong Cove, the Red-Headed Mermaid. Those who keep fishing may find that the map
  doesn't show everything.
- **WebGL water and lighting** with reflections, ripples, bloom and god rays, plus a 2D fallback for
  devices without WebGL.
- **A market of 88 pieces of gear** in seven themes on one tier ladder. Every tier offers several
  styles at the same price and boost, up to Heirloom pieces that take a whole career to save for,
  and with them the perfect catch: tap the instant a fish bites and it is yanked straight out.
- **A living aquarium** for the fish you keep: six tanks from a glass bowl to a moonlit palace, all
  kept as you buy them, where fish explore, meet, make friends and sometimes mates, and every one of
  them slowly makes pearls, about twice as many when they are well fed and among friends.
- **Shimmering fish and breeding.** Every species has a rare shimmer form (Legendary and Extreme fish
  have several), carried hidden from parent to young. Plant a Moonlily beside a mated pair and, if
  they are happy, it brings them a young one, perhaps one that shimmers.
- **Daily tides:** a gift for every day you fish, brought in by the day's first catch, grander for
  each day in a row, with Moonlilies on the fourth and seventh.
- **Friends' aquariums.** Share a link to your aquarium (on a phone, straight from the share sheet),
  look round your friends' tanks, feed their fish while you're there, and find in your visitors' book
  who came by and fed yours.
- **Friends' cards and boards.** Tap a friend for their card: every leaderboard figure of theirs set
  beside yours, all the badges they've earned, and a window onto their aquarium to visit or send a
  gift. The leaderboards switch between everyone and just you and your friends.
- **185 badges in a scrapbook**, from the first fish to a full Moon Palace, in five grades from bronze
  to moon, with secrets to find (eight of them stay out of sight until you own Heirloom gear, and three
  more until later still).
- **An avatar beside your name** wherever other anglers see you: twelve fishing pictures to choose
  from, and 22 grander ones, framed in moonlight or pearl, that stay hidden until a Moon or Pearl
  badge uncovers them.
- **Progress saves automatically** in the browser.

## Contents

- [Playing](#playing)
- [The wheel and the settings](#the-wheel-and-the-settings)
- [How a catch works](#how-a-catch-works)
- [The six waters](#the-six-waters)
- [The fish](#the-fish)
- [Off the map (spoilers)](#off-the-map-spoilers)
- [The Driftwood Market](#the-driftwood-market)
- [The aquarium](#the-aquarium)
- [Shimmer and breeding](#shimmer-and-breeding)
- [The daily tides](#the-daily-tides)
- [Weekly events](#weekly-events)
- [Badges and the scrapbook](#badges-and-the-scrapbook)
- [The Anglers' Lodge: friends, trading and leaderboards](#the-anglers-lodge-friends-trading-and-leaderboards)
- [Graphics](#graphics)
- [Sound](#sound)
- [Starting up](#starting-up)
- [Project structure](#project-structure)
- [Tuning the game](#tuning-the-game)
- [Installing it as an app](#installing-it-as-an-app)
- [Notifications](#notifications)
- [Problem reports](#problem-reports)
- [Testing shortcuts](#testing-shortcuts)
- [Browser support](#browser-support)

## Playing

Open `index.html` in a modern browser. That's it: there is nothing to install or build.

To serve it locally instead (handy for testing on a phone on the same network):

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

| Action | Desktop | Phone |
| --- | --- | --- |
| Cast | Click the water where you'd like the bobber to land, or press Space for a cast wherever it goes | Tap the water where you'd like it to land |
| Reel the line back in (before a bite) | Click or press Space | Tap |
| Push the green band right | Hold the mouse button or Space | Hold anywhere |
| Let the band drift left | Release | Lift your finger |
| Perfect catch (with Heirloom gear) | Click or press Space the instant a fish bites | Tap the instant a fish bites |

## The wheel and the settings

The game's menus live in one button at the top right, a ship's helm. Pressed, the helm turns, a disc
of dark glass opens out of it, and six menus ride out along its rim one after another, from beside
the helm round to below it, each settling into place with a little give, its name alongside: the
**Market**, the **Journal**, the **Scrapbook**, the **Lodge** (the Anglers' Lodge: friends' aquariums and the leaderboards), your **Account**,
the **Settings** and the **Sound**
(which switches in place, so the wheel stays open). Choosing one gives it a little flash as the wheel
gathers back in and its menu grows out of it; closing that menu gathers it back into the helm. A tap
anywhere else closes the wheel (without casting), as does Escape or a fish taking the bait. With a
keyboard, Enter opens it on the first menu and the arrow keys go round the rim. The helm clicks like
a ship's wheel as it turns. Anything waiting inside (new badges, a note in the visitors' book) glows on
the helm, and nudges it.

**Settings** (the gear on the wheel) apply at once and are kept on the device (all but Perfect catch,
which is kept with your progress):

| Setting | What it does |
| --- | --- |
| Perfect catch | Only for anglers who own a piece of Heirloom gear, at the top under **Fishing**. On (the default): a tap the instant a fish bites snatches it straight out (see [The perfect catch](#the-perfect-catch)). Off: every bite is a fight as usual, with no gold ring at the bite or on the float, and Heirloom gear keeps the rest of its strength. Kept in the save, so it follows you to every device |
| Rich graphics | On: the WebGL water, light, bloom and lit fish, in the lake, the map and the aquariums, and the sea fog over Sirensong Cove. Off: the simpler 2D renderer of the original game, lighter on a phone and its battery. Greyed out on a device without WebGL. |
| Frame rate | 60 or 30 a second (30 skips every other screen refresh, to save battery) |
| Sharpness | Full, or Lower (the picture drawn at one pixel per screen point, the GPU scene at 0.8, and Frostveil's aurora from a small texture): smoother on older phones |
| Lighter scenery | The thinner snow, the every-other-frame sky and the small aurora texture that the frame-rate governor otherwise uses only when it has to |
| Reduce motion | Exactly three things, as on a device set to reduce motion (off follows the device): the menus (every sheet and card, the wheel, the sign-in card) fade and settle in place instead of moving, a catch makes the classic leap instead of the hoist and TA-DA, and a perfect catch bursts the gentler way it does on a touch screen (see [The perfect catch](#the-perfect-catch)). It also stills one more thing, in a water you may not have found yet (see [Off the map](#off-the-map-spoilers)). Nothing else changes: the fight, its meter and timing, the bite, the glows and nudges, and the screen shake (which has its own switch) are the same for everyone |
| Screen shake | The jolt of the view when a big fish breaks the water |
| Vibration | Off, Soft (the default) or Strong: the buzz in your hand at the game's moments (below). Choosing a strength plays a sample. Greyed out where the device or browser can't vibrate |
| Sound | Music and the sounds of the water |
| Notifications | On or off for this device, and then each kind on its own (hungry fish, Moonpearls ready, new life, friends, gifts and trades) and **Quiet at night** (see [Notifications](#notifications)). Shown once the sender is set up |
| Send problem reports | On (the default): if something goes wrong, a short note goes to the cloud so it can be fixed (see [Problem reports](#problem-reports)). Off: nothing is sent |
| Problems on this device | How many problems this device has noted, and **Copy** to put them on the clipboard, to send by hand |

The settings also hold the account panel (signing in and out, and copying a save), as described in
[Playing on every device](#playing-on-every-device).

**Vibration** (`js/haptics.js`) is the only way the game vibrates the phone, so Off means off. Each
moment has its own feel: a sharp tug and a smaller one at a **bite**; a tick at each hard **kick** of
the fish on the line (at most one every 0.35 s); a lub-dub **heartbeat** while the ring is nearly
empty; a crisp double click at a **perfect catch**; a short pull at the **heave**; a thump as the fish **bursts** out (doubled for Epic, tripled
for Legendary and Extreme); a tap at the **TA-DA** that grows with rarity into a flourish for
Extreme; a let-down when a fish **escapes**; and a splash for the reduced-motion leap. How it gets
to the hand differs by phone, and the game evens it out:

- **Android** (Chrome, Samsung Internet, Edge): the Vibration API. A motor can only be told how long
  to run, so Soft is about half the length of Strong, with no pulse over 22 ms (and none under 7 ms,
  too short for some motors to spin up).
- **iPhone**: Safari has no Vibration API, so the game flips a hidden switch control, which Safari
  (iOS 18 and later) answers with a light tap: one tap on Soft, the whole pattern on Strong (and no
  taps for the fight's little kicks on Soft). Apple doesn't promise to keep this working, so it is
  tried quietly; where it doesn't work, nothing happens.
- **Firefox and desktops** can't vibrate, and the setting says so.
- **Holding to reel is a long press**, and Chrome on Android buzzes the phone for a long press by
  itself (as it would before opening a menu), whatever the game's setting. The water (and the
  aquarium's water, where a held finger gathers pearls) stops the browser's own gestures at the
  touch, so that buzz never comes.

## How a catch works

1. **Cast.** Tap or click where you'd like the float to land. A tap beyond the line's reach (on the
   sky, the dock, or water too near or too far) casts as far or as near as it can toward that spot.
   With a mouse, a faint ring on the water shows where a click would land; once cast, the float falls
   into a ring at that spot. Space casts wherever the cast happens to go: somewhere a little different
   each time. A longer cast flies longer and higher. If the float comes down on something in the water
   (a lily pad, an ice floe, a lantern post, a floating lantern, a glass float), it strikes it with a
   thud in that thing's own voice. The thing dips and rocks, and the float bounces, slides or drops off into the
   water beside it.
2. **Wait.** Shadows of fish drift under the surface: a few at a time, rising into view, cruising and
   sinking away again. Each is the size of a real fish, so a big shadow is a big fish. When the float
   lands, fish nearby turn to look and circle it, while one right under it bolts. The fish that bites
   circles closest and noses in on nibbles before it strikes; it might be one of the lookers, or one
   that rises from the deep to join them. Bites come on a rolling chance that grows the longer the line
   sits, once that fish has arrived. On the bite, a brass medallion with an engraved "!" springs up
   over the float with a burst of light. The meter sweeps into place beneath it: the ring spins up,
   the track opens out from the middle, the band grows in and the gold line drops into place. Then the
   medallion flies down into the ring, so the meter has settled by the time you take control. The
   timing of the fight is unchanged. Changed your mind? Tap, click or press Space again while you
   wait and the line is reeled back in (with a run of the reel's ratchet), ready for another cast.
3. **Fight.** A slider appears with a gold line (the fish) and a green band (your control). Hold to
   push the band right and release to let it drift left. While the gold line is inside the band, the
   ring fills. When it is outside, the ring drains. Fill the ring to land the fish. If it drops
   below the red mark, the fish gets away. The band is the same width whatever is on the line: only
   your rod widens it (22.6% of the track with the starter rod). So the band never gives away what
   you've hooked; a fish's rarity shows only in how it fights. A Common drifts slowly and holds
   still, while an Extreme darts and thrashes across the track several times as fast. A fight can't stall for minutes: after the first minute,
   if the ring hasn't reached a new high for 20 seconds, your line starts to tire. While it's tired,
   the ring drains faster whenever the fish is outside your band: twice as fast after 30 seconds of
   stalling, three times after a minute, and so on. An ember glow creeps into the meter, the red mark
   pulses and the line creaks. Push the ring to a new high and the line relaxes at once. The gold line
   moves like something alive: it leaves a short
   wake when it darts, leans into a dash and swings back as it brakes, sends a faint ripple from
   where it kicks off hard, and breathes when it holds still. Inside your band it warms, glowing and
   giving off sparks, with a pulse of light on each step the ring fills; outside it cools back to plain
   gold. All of this follows how the line actually moves, so a calm fish looks calm and a wild one
   looks wild, without giving its rarity away. The wake is also the line's motion blur, so a darting
   line reads as smooth movement rather than a strobe. The fight looks and plays exactly the same with
   reduced motion.
4. **The landing.** Fill the ring and the rod hauls back and bends hard, the line snaps bar-taut and
   the water boils where it goes in. Then the fish bursts out nose first, in a crown of spray with a
   column of white water chasing it up. A big fish shakes the view a little; Epic and rarer fish flash
   their colour as they break out, and an Extreme one lights the whole sky for a moment. The hoist is
   simulated rather than scripted: the fish is a weight on the line, which the reel shortens while
   gravity swings it, so it is swung up into the air by its mouth and comes toward you (growing as it
   nears, through the scene's own perspective), its body hanging from the hook like a second weight
   and trailing when the line jerks it. It fights the whole way, curling one way and the other with
   each kick and flinging spray off its tail; a bigger fish kicks slower and heavier, and the rod jolts
   as the line takes its weight. It reads as a solid, wet body: the scene's light stays still while
   the fish turns, so its sheen slides across it; it glistens wet as it leaves the water and dries over
   a couple of seconds; over open water it casts a soft shadow and shows its reflection; and moving
   fast it leaves a faint blur.

   **The TA-DA.** At the top of its swing into the air, time slows: light blooms behind the fish and
   rays turn there, a ring of its rarity's colour spreads out, sparks scatter, a shine runs across its
   body, the view leans in toward it and a bright chord rings. Then, as time picks up again, it leaves
   the line (the float springs back to the rod tip) and flies on into the catch card, carrying its own
   momentum, straightening out, levelling and taking on the card's light as the card grows around it.
   The music of the catch starts at the TA-DA and lands its chord as the card arrives, and the card's
   details settle in one after another, the rarity stamped on first. It all grows with rarity:

   | Rarity | Time slows to | Held | View leans in | Also |
   | --- | --- | --- | --- | --- |
   | Common | 60% | 0.1 s | 1.5% | a soft bloom, ring and sparks |
   | Rare | 45% | 0.22 s | 2.5% | faint rays, the edges darken a little |
   | Epic | 36% | 0.3 s | 4% | rays, a second ring, a deep swell under the chord |
   | Legendary | 27% | 0.42 s | 5.5% | strong rays and darkened edges, a rumble of water |
   | Extreme | 20% | 0.52 s | 7% | the most of everything, and the view shakes |

   The fish hovers at the top of its swing for its moment, and the ring, sparks and glow are sized to
   the screen as well as the fish, so they stay in view on a phone. The whole landing takes about a
   second (a little longer for rarer fish). Tapping speeds it along rather than cutting it short: each
   tap plays the rest a little faster (1.6× after one, up to 4×), slow motion and flight included, so
   the moment still plays out. Taps in the first moment after the catch (the fight's own taps carrying
   on) are not counted.

   **With reduced motion** (the device's setting, or Reduce motion in the settings), the landing is
   the classic leap of the game's first days instead: the fish springs out of the water where the line
   went in, in a splash, and arcs once toward the middle of the screen (up a fifth of its height),
   turning with its flight and fading as it comes down, while its card appears (0.72 s in), and the
   float springs back to the rod tip. No hoist, slow motion, shaking or flight into the card.
5. **Keep, sell or release.** Every catch has a weight, a length and a price.

A bite never announces its rarity: the cue and the slider look the same for every fish, and a shadow
shows only how big a fish is (a big carp and a small legend can look alike). You learn what you have
hooked from how hard it fights. Rarer fish move faster, change direction
more often, dart across the slider and thrash in place.

| Rarity | XP | Base price | How it fights |
| --- | --- | --- | --- |
| Common | 10 | 12 | Steady, with long pauses |
| Rare | 28 | 45 | Quicker, with the odd dash |
| Epic | 75 | 160 | Darts and thrashes |
| Legendary | 320 | 1,200 | Fast and erratic |
| Extreme | 1,200 | 5,000 | Relentless |

The first catch of each species earns a discovery bonus.

### The perfect catch

Late in a career, a common fish is a fight you have won a thousand times. With any Heirloom piece on
(a rod, bobber or line from the top three tiers of the market) there is a second way to land a fish:
tap, click or press Space the instant it bites, and you yank it straight out of the water. There is no
fight; the fish comes out in the usual hoist and catch card, with the same weight, price and XP as
ever. Until your first Heirloom piece the game never mentions it: nothing in the market, the scrapbook
or anywhere else hints at it.

![The perfect catch: the gold ring closing on the float at the bite, the ring bursting under a "Perfect" stamp, and the wordless introduction card with its looping picture and the angler's Heirloom pieces](docs/screenshots/perfect-catch.jpg)

- **The moment.** At the bite a gold ring opens wide around the float and closes on it over exactly
  the time there is to tap, four ticks turning on it as it tightens, while the meter waits. Tap in
  time and the ring bursts. The world holds still for a beat (0.09 s) as the line cracks taut, a flash
  and a ring of sparks go off, the line whip-cracks under a bright chord, the phone gives a crisp
  double click, "Perfect" is stamped over the water and the fish is yanked out with no boil under the
  water first. Its catch card carries a **Perfect catch** pill.
- **A miss changes nothing.** Too slow, and the ring sinks into the float and fades, the meter sweeps
  in and the fight goes on exactly as it always has. A tap after the moment only flickers a grey
  ring. A tap before the bite is the ordinary reel-in, so guessing early costs you the cast.
- **A run.** Perfect catches in a row make a run: the stamp counts it ("Perfect ×4"), the card's pill
  too, and the chord climbs the water's scale with it. A miss ends it.
- **Armed.** Each time the float settles with Heirloom gear on, a ring of gold spreads from it for
  each Heirloom piece, so you know the moment is there to be taken.
- **Gentler in the hand.** On a touch screen (or with Reduce motion on) the burst is softer, since a
  phone is held close and the game fills it. The ring is the same, but the tap brings a soft swell of
  gold at the float instead of a white flash, a single ring spreading out instead of two, and half as
  many sparks, dimmer. The "Perfect" stamp eases in rather than popping, the bite mark fades away
  rather than vanishing, and the view never jolts: not at the tap, not as the fish bursts out, not at
  an Extreme fish's TA-DA. The TA-DA is quieter (its flash at under half strength, fewer sparks, no
  white wash over the screen), and the catch card and the dimming behind it fade in over about half a
  second instead of a third. With a mouse or a keyboard it is all as above.

How long the moment lasts depends on the fish's rarity and on how much Heirloom gear is on. Each piece
adds its rank (Heirloom I adds 1, II adds 2, III adds 3), so the three slots stack from 1 to 9: an
Heirloom I rod with an Heirloom II bobber (3) gives more time than an Heirloom I bobber and line (2).
In milliseconds from the bite:

| Rarity | Heirloom 1 | 3 | 6 | 9 (all Heirloom III) |
| --- | --- | --- | --- | --- |
| Common | 226 | 242 | 266 | 290 |
| Rare | 201 | 213 | 231 | 249 |
| Epic | 181 | 190 | 204 | 217 |
| Legendary | 152 | 158 | 168 | 177 |
| Extreme | 138 | 144 | 152 | 160 |

These come from human reaction times to a sudden cue: about 235 ms (give or take 35) for a keen
player, about 205 for a very sharp one. Modelled that way, a keen player with one Heirloom I piece
snatches about 4 commons in 10, and with a full Heirloom III kit about 9 in 10; Rares go from about 1
in 7 to 2 in 3, and Epics from 1 in 25 to 1 in 3. Legendary and Extreme fish sit at the very edge of
what hands can do: even fully kitted, a keen player takes a Legendary this way about 1 time in 30 and
an Extreme hardly ever (about 1 in 200), and a very sharp, very focused one about 1 Legendary in 7 and
1 Extreme in 30. The rarest fish are nearly always still a fight.

The time is measured fairly: from the moment the bite is shown to the moment of the tap itself (the
input's own timestamp, not when the game gets round to reading it). A touch screen reports a tap about
30 ms after the finger lands, so a touch counts from 30 ms earlier; at 30 frames a second the bite
reaches the screen a frame late, worth another 16 ms.

**Learning it, without a word.** The first time you are on the water with an Heirloom piece on (just
after buying one, or the next time you open the game if you already have one), a card opens with no
text at all: a gold medallion with a lightning bolt; a looping picture, close up, of the water you
are fishing; and below it your rod, bobber and line, each lit with its Heirloom rank (one to three gold
diamonds), so you can see which pieces give you the moment. The picture is painted with the lake's
own pictures, not drawn for the card: the map's living picture of this water (on the GPU water, with
its ripples, the float's dent and the fish's shadow in it), your own rod, line and float in the
water's light, the brass medallion at the bite, the gold ring, its burst and the "Perfect" stamp. A
shadow circles the float and noses at it, the fish takes it, the ring closes, a finger taps, and a
fish of that water (the commonest kind there) is torn out of it nose first, throwing up water, to
swing wriggling from your rod. The ring closes slower than on the lake, so it can be read. A gold tick closes
it. Then, at the first bites with Heirloom gear, the lake itself teaches: time slows to a crawl as the
ring opens (it stays open 1.5 seconds), the edges darken and a hand taps beside the float. Land one
and the lesson is learned; miss three and it stops, leaving the real thing.

**Yours to turn off.** The perfect catch is there for anglers who want it: to farm fish, or to hurry
through Commons and Rares on the way to the bigger ones. Anyone who would rather fight every fish can
turn it off in the Settings (**Fishing › Perfect catch**), and back on any time. Off, the bite is the
ordinary bite: no ring, no gold on the float as it settles, no introduction card, and nothing to
miss; the Heirloom gear keeps the rest of its strength. The choice is kept in the save.

![The card that says perfect catches can be turned off, and the Settings opened from it at the Perfect catch switch, which glows](docs/screenshots/perfect-switch.jpg)

A player with Heirloom gear on who lets **12 bites in a row** go by without a try at it is told so,
once. A try is any tap at the bite: in time, or up to 0.3 s after the moment has closed (a slow hand,
not the fight); a tap starts the count again, and so does a perfect catch. At the next calm moment
(between casts or waiting for a bite, nothing open, no other card or badge on screen) a card like the
sign-in reminder's slips down beside the wheel: "Rather reel in every fish?", a line on what a perfect
catch is good for and that it can be turned off in the Settings, **Open Settings** (which opens them
at the switch, the row glowing twice) and **Keep them on**. It leaves by itself like the others, and
comes no more once it has been seen. If a bite cuts it short before it could be read (under five
seconds, untouched), it comes back at the next calm moment, three times in a sitting at most. Turning
the switch either way counts as having seen it.

### A glimpse of the fish

Now and then, in a fight with an Epic, Legendary or Extreme fish, the fish breaks the surface for a
moment: a brief glimpse of what is on the line, timed to the fight's turning points. It never touches
the fight itself: the slider, the band and the golden marker carry on exactly as they would.

- **Not too often:** at most once a fight, and not every fight (about 45% of Epic fights, 65% of
  Legendary and 85% of Extreme, decided as the fight begins), and never with reduced motion.
- **At the turning points:** never in the first five seconds, then at the first of these. **Closing
  in:** the ring passes 70%, and the fish makes one last bid for freedom. **Nearly lost:** the ring
  drains toward the edge with the fish outside your band (once it had been well up, or the fight has
  gone on a while), and it leaps to throw the hook, straight away. **A long, even fight:** past 16
  seconds. Otherwise it waits for the start of a surge on the slider, so the leap goes the way the
  golden marker is already going.
- **What you see:** the fish itself (in its shimmer form, if it has one), lit by the water's light,
  noses out where the line goes in, a little larger than life so it can be read at a distance. It
  arcs up about its own length forward and a little more than that high, shaking its head and beating
  its tail at the top, with a soft glow of its rarity, and dives back in. The line lifts out of the
  water to its mouth, its shadow below is gone, spray follows it up, drops fall from its tail, and it
  goes back in a crown of spray and rings. Then the point where the line meets the water glides back
  to where the fight has the fish.
- **Sound:** the water tearing as it leaves, a soft glassy run up the water's chord at the top (longer
  the rarer the fish) and a deep plunge as it goes back.
- **If the ring fills while it is in the air,** the landing waits for its splash (under a second), and
  the hoist bursts out from there. **If it gets away while in the air,** the line springs back and the
  fish finishes its leap, free.

Played by a simulated angler over many fights: a strong player sees it as the ring closes in, most
often a few seconds before the catch; a weaker one, as the ring drains and the fish is about to get
away, or in a long fight.

### Why fights tire

Before the tiring line, a legendary or extreme fish fought with gear just short of what it needed
could drift for minutes. The ring wandered around one level and only tipped one way by chance.
Measured over thousands of simulated fights, with casual, steady and focused players at each gear
tier:

- **Normal fights never feel it.** Every common and rare fight, and any fight your gear has the
  beating of, ends within a minute. These are untouched.
- **The worst fights no longer drag.** In the cases that dragged, the longest 1% of fights went
  from 3 to 9 minutes down to about 2 to 3 minutes.
- **A plain clock would have been worse.** Raising the drain after a fixed time also ended long
  fights, but it turned many slow, steady catches into losses (for example 93% → 54% for a casual
  player against a legendary on Tier IV gear). Strain only builds while the ring has stopped
  reaching new highs, so a player who keeps edging closer never feels it. The same case keeps about
  72%.
- **The economy barely moves.** Over a simulated 60-day career, milestones such as the first Tier V
  kit or each Heirloom arrive about 3–7% later, partly offset by fights ending sooner.

### Shadows and where you cast

Where you cast never changes what you catch. The fish that will bite is rolled with the water's
usual odds (and your bait) the moment the float lands, exactly as a bite always was, with its weight
and length too. The shadows only play it out:

- **Sizes are real.** Every passing shadow is the size of a fish rolled with the same odds, so the
  shadows show what lives in that water: mostly small and middling fish, now and then a big one. A
  shadow's length follows the fish's length, from a small fish's sliver to a dolphin's broad shape.
- **The fish that bites is shown faithfully.** If a looker is about the size of the fish that will
  bite, that looker is the one that takes the float. Otherwise a fish of the right size comes up from
  the deep to join them. Casting beside a big shadow can hook a big fish, but only when the roll says
  so. A big shadow that circles and swims off was a fish that didn't bite.
- **Placement changes how soon, not what.** Landing near fish (but not on one) draws lookers, and the
  bite comes sooner, about 15% sooner on average. Landing right on top of a fish scares it and its
  neighbours off, and the bite comes about 10% later. A cast with no fish nearby waits as long as a
  cast always did (measured over hundreds of casts at Mistwillow Pond: 5.3 s against 5.2 s before). Over a whole catch (cast, wait, fight and reveal), good aim saves only a few percent
  of the time, so the economy is unchanged.

The shadows live in `js/game.js` under "The fish below" (`SHOAL`, `stirShoal()`, `newcomer()`), and
WebGL draws up to six at once (`MAX_FISH` in `js/water-gl.js`).

## The six waters

Each water opens at a fishing level and has its own fish, odds, light, sounds and rare moments: a
frog hopping onto a lily pad, a gull sweeping past, dolphins leaping past the reef, a whale breaching
under the aurora, a mermaid's tail far out in the moonlight.

- **Dragonmere Sanctum** (level 15): a crimson lake under a great moon, a pagoda on its island, sky
  lanterns rising out of the water into the night and paper lanterns set adrift on it. Each floating
  lantern is a paper box open at the top, with a candle inside, on a little wooden raft, drawn in 3D:
  the paper glows from within, brightest where the flame stands behind it and darker toward its base
  and corners, with the frame's corner posts and crossbar shadowed through it, a lacquered band at the
  top whose rim catches the moon, and a painted design (a moon, a lotus or waves) on alternate faces.
  Seen from the shore you look down into its open top, lit by the candle. Unlike Sirensong's moored
  floats, the lanterns are adrift: the lake's slow current carries them across, each at its own pace,
  wandering nearer and farther, and one that drifts into another nudges it, both rocking and turning
  apart. The flat raft rides the swell smoothly while the tall box on it rocks like a little boat,
  lagging the water's slope and swinging back past upright. They turn slowly as they go, so their
  corners come round and each face brightens as it turns toward you. The candle flickers and breathes,
  leans against the lantern's sway, and now and then lets a spark rise from the open top. Its light
  spills a warm pool on the water and lays a shimmering column of glints down the lake, with the
  lantern itself mirrored in it, broken by the ripples. A cast that lands on one strikes it with a
  soft papery tap: the lantern ducks, tips away from the blow, spins and is pushed off on the current,
  its candle gutters low and flares back, throwing up sparks, and rings spread from it. A splash,
  a bite or the bobber landing nearby rocks the lanterns as the ripple passes.
- **Sirensong Cove** (Series 2, level 20) lies beyond Dragonmere: a hidden cove at moonrise under an
  indigo, violet and rose sky. Sea stacks and a weathered sea arch stand in the water on one side, a
  broken colonnade of white marble is sunk to its knees in the middle distance, and a lighthouse on
  the headland turns its beam, flaring as it swings toward you. The tide glows: sparks of blue-green
  light in the water brighten as each swell rolls in, and motes of sea-glow drift over it. Old glass
  fishing floats ride the swell in their nets, each moored where it is: they heave as the swell passes
  under them, roll and pitch with its slope, sway a little on the mooring and turn slowly, and shed a
  ring on the water when they bob hard. Each is a glass sphere drawn pixel by pixel, lit by the cove:
  the sky and the moon reflected in its curve (most strongly at its edge), the water seen through it in
  its own tint, a moon catchlight on its rim, the knotted net wrapped round it (the far side of the
  net faint through the glass), the part under the water wobbling and darker, and a lip of water where
  it meets the surface. Each has a broken reflection on the water and a soft glow of its colour beneath.
  A cast that lands on a float, or on the ball itself above the water, strikes it with a clear glass
  ring: the float ducks under, rolls away from the side it was struck on, sends out rings, and bobs
  back up and settles, while the bobber drops into the water beside it. A fish hooked nearby, a splash
  or the bobber landing close sets them rocking too. Over the water lies a bank of sea fog (with **Rich
  graphics** on): thin near the dock, thickening toward the horizon, so the sea stacks and the
  headland stand with their feet in it and the mermaid's tail, when she rises, is seen through it. It
  drifts on a light air in broad banks with gaps between them and wisps churning through them, glows
  silver toward the moon and lavender in the horizon's rose light, and the lighthouse beam brightens
  the fog it sweeps over.
  Its sounds are the sea breathing in and out of a cove that echoes off the rocks, shells chiming in
  the breeze, a bell buoy far off and, now and then, singing from somewhere past the rocks. Its rare
  moments are a wave of living light rolling across the water, shooting stars, leaping fish and,
  rarest, the mermaid herself, never quite seen. Something long passes just under the surface far
  out: a soft dark shape in a sea-green glow, a drift of copper hair at its head, the water lifting in
  a faint wake above it. Her song comes up out of the sea and her light swells with each note. Then
  she arches and dives, and her tail rolls up out of the water: deep sea-green scales shaded round,
  lit along one edge by the moon, water running down them and pouring off the fluke as it clears the
  surface. The broad, translucent fluke droops as it rises (the water's weight on it), springs open at
  the top and hangs a moment, gold where the moon shines through its edge and catching a glint at its
  tip, then curls as the tail slides back under with barely a sound. Her reflection follows her in the
  water, rippled and fading with depth. Where she went down, rings of light spread across the surface,
  a few bubbles break it, and motes of sea-light drift up out of the water into the fog.

- **Leaping fish and dolphins** follow a single arc that begins and ends below the water, the body
  always pointing along its flight, so they nose out and dive back in head first. Under the surface
  they are a dim shape rising into view (squashed a little, as water makes things look shallower);
  in the air they are lit and shaded (a dolphin dark above and pale below, with its beak, rounded
  forehead, swept-back fin, flippers and flukes; a fish silvery, with a flicking forked tail), with a
  faint reflection below. They throw up a cone of spray as they leave, shed drops from the tail, and
  land in a crown of spray, a patch of foam, a splash and rings. Dolphins come in pods of two or
  three, porpoising one after another.
- **The whale** in Frostveil surfaces far out, small against the fjord, and softened by the cold
  haze that lies on distant water. Its body is one shape (a broad head tapering through a hooked
  dorsal fin to the tail stock) bent along a curve that tightens as it rolls, so it surfaces
  like the rim of a turning wheel rather than a stiff log. First comes a glassy swell, then
  the head with white water where it cuts the surface, and a low misty blow that drifts off on the
  cold air. The back arches as it sounds, and the flukes rise through the waterline a few seconds
  later, already wet, pouring water, before they slide back down into a smooth slick and rings. Every
  part of it is clipped at the waterline and reflected faintly below, so nothing pops in or out.
- **The dock** you fish from is dressed for each water, and the boards themselves are painted:
  - Cross planks run in perspective, each with its own tone, wavy grain, knots, worn patches and butt
    joints with nails.
  - Light runs along each board's edge, and the near boards sit in the dock's own shade.
  - The end of the dock shows its plank ends, and casts a soft shade on the water beside it.
  - A mooring post stands at the corner.
  - The water laps along the dock's end, and light glints on the water through the gaps between the
    boards.

  The still parts are painted once into an offscreen canvas; the living parts are drawn every frame,
  for under a millisecond in all.

  | Water | On the dock | What moves |
  | --- | --- | --- |
  | Mistwillow | Weathered boards with moss, a coil of rope and a tin of worms | Dew glinting, willow leaves settling, a dragonfly that sometimes perches on the post |
  | Lanternfen | Dark boardwalk with toadstools by the post | A paper lantern on a crook, swaying and flickering and pooling its light on the planks, with a moth circling it and fireflies over the boards |
  | Coralspire | Sun-bleached boards with sand in the seams, a starfish, a shell and a coconut | The lagoon's light dancing over the far boards; now and then a hermit crab trundles across |
  | Frostveil | Boards under snow, footprints, icicles and a snow-capped iron candle lantern | Snow sparkling, the candle flickering, the icicles glinting and dripping |
  | Dragonmere | Red lacquered boards with blossom petals, a gold-capped post and a stone lantern | A living flame with embers rising, its light pooled warm on the boards, and petals drifting down |
  | Sirensong | Wet, moonlit planks with puddles, barnacles, a conch, kelp, and a net of glass floats | The floats glowing in turn, moonlight sliding over the boards, kelp swaying |
- **Coralspire's clouds** are fair-weather cumulus, each painted once from overlapping lobes laid back
  to front, every lobe lit white toward the sun and shaded blue-grey away from it, over a soft core,
  with a darker underside, a flat soft base and a few trailing wisps. Clouds high overhead are larger
  than those down by the horizon.

![Lanternfen Marsh, Coralspire Lagoon, Frostveil Fjord and Dragonmere Sanctum](docs/screenshots/waters.jpg)

| Water | Opens at | Time of day | Rarity odds per bite |
| --- | --- | --- | --- |
| Mistwillow Pond | Level 1 | Early morning | Common 87%, Rare 11%, Epic 2% |
| Lanternfen Marsh | Level 3 | Dusk | Common 78%, Rare 18%, Epic 4% |
| Coralspire Lagoon | Level 6 | Golden afternoon | Common 64%, Rare 26%, Epic 8.7%, Legendary 1.3% |
| Frostveil Fjord | Level 10 | Aurora night | Common 60%, Rare 27%, Epic 11%, Legendary 2% |
| Dragonmere Sanctum | Level 15 | Crimson moon | Common 52%, Rare 30%, Epic 14.6%, Legendary 2.8%, Extreme 0.6% |
| Sirensong Cove | Level 20 | Moonrise | Common 46%, Rare 31%, Epic 18%, Legendary 4%, Extreme 1% |

A catch pays the same for its rarity, size and weight wherever it is made; the deeper waters simply
turn up rarer fish more often. On average a bite is worth about 18 Moonpearls and 13 XP in
Mistwillow, 25 and 16 in Lanternfen, 52 and 24 in Coralspire, 62 and 28 in Frostveil, 110 and 41 in
Dragonmere, and 151 and 52 in Sirensong Cove.

## The fish

A hundred and fifty species: 64 Common, 42 Rare, 32 Epic, 10 Legendary and 2 Extreme. The first 58
came with the game; Series 2 brought 92 more, spread through every water (each of the five first
waters gained a dozen or more of its own, with new Legendaries in Coralspire, Frostveil and
Dragonmere) and a new water of their own, Sirensong Cove. Every water has its own signature fish,
and each species bites most often at its home water, so completing the journal means fishing all
six. The journal shows a silhouette of every fish you have not caught yet, with the
water where your odds are best.

| Water | Signature fish |
| --- | --- |
| Mistwillow Pond | Bluegill, Perch, Roach, Tench, Largemouth Bass, Longnose Gar, Angelfish, **Axolotl** |
| Lanternfen Marsh | Mudskipper, Lanternfish, Lyretail Killifish, Ghost Glassfish, Glowfen Eel, Archerfish, Paddlefish, Betta, **Anglerfish** |
| Coralspire Lagoon | Clownfish, Red Snapper, Blue Tang, Copperband Butterflyfish, Lionfish, Queen Parrotfish, Picasso Triggerfish, Golden Seahorse, Mandarinfish, **Dolphin** (Legendary) |
| Frostveil Fjord | Cod, Arctic Char, Herring, Sculpin, Sturgeon, Halibut, Wolffish, Oarfish, Crystal Icefish, **Penguin** (Legendary) |
| Dragonmere Sanctum | Temple Goldfish, Dojo Loach, Paradise Fish, Snakehead, Siamese Tigerfish, Swordfish, Flowerhorn, **Dragon Fish** (Extreme) |

Series 2's newcomers, by home water:

| Water | Series 2 |
| --- | --- |
| Mistwillow Pond | Rudd, Bream, Dace, Chub, Eurasian Minnow, Gudgeon, Pumpkinseed, Bleak, Black Crappie, Zander, Muskellunge, Golden Orfe, Peach Blossom Jellyfish, Golden Trout |
| Lanternfen Marsh | Neon and Glowlight Tetras, Marbled Hatchetfish, Fancy Guppy, Chain Pickerel, Black Sailfin Molly, Bowfin, Red-bellied Piranha, Clown Knifefish, Ornate Bichir, Electric Eel, Turquoise Discus, Arapaima |
| Coralspire Lagoon | Blue Damselfish, Green Chromis, Lyretail Anthias, Yellow Watchman Goby, Bicolor Blenny, Banggai Cardinalfish, Sergeant Major, Bird Wrasse, Yellow Boxfish, Moorish Idol, Porcupinefish, Bluespine Unicornfish, Pinnate Batfish, Spotted Moray, Leafy Sea Dragon, Ribbon Eel, Emperor Angelfish, Flamboyant Cuttlefish, Napoleon Wrasse, **Manta Ray** and **Green Sea Turtle** (Legendary) |
| Frostveil Fjord | Capelin, Haddock, Mackerel, Pollock, Redfish, Lumpfish, Monkfish, Spotted Ratfish, Lingcod, Sea Angel, Greenland Shark, Lion's Mane Jellyfish, **Narwhal** (Legendary) |
| Dragonmere Sanctum | Medaka, Rosy Bitterling, White Cloud Minnow, Ayu, Pearl Gourami, Celestial Pearl Danio, Hi-fin Banded Shark, Giant Gourami, Mekong Giant Catfish, Red Cap Oranda, Butterfly Koi, Golden Mahseer, **Chinese Giant Salamander** and **Dragon Gate Carp** (Legendary) |
| Sirensong Cove | Garibaldi, Sardine, Gilthead Sea Bream, Grey Mullet, Flying Gurnard, John Dory, Red Scorpionfish, Conger Eel, Stargazer, Chambered Nautilus, Mimic Octopus, Painted Frogfish, Firefly Squid, **Ocean Sunfish**, **Opah** and **Coelacanth** (Legendary), **Red-Headed Mermaid** (Extreme) |

The Emperor Penguin now lives only in Frostveil Fjord. The Red-Headed Mermaid is the game's second
Extreme catch, and the only one not a fish: copper-red waves of hair parted in the middle, brown eyes
and a warm smile, a black top printed with pink, coral, yellow and green flowers, and a tail of
sea-green and gold. She glows in her own Extreme light (sea-green and coral, with bubbles rising
through it where the Dragon Fish has flames and embers), and in the aquarium she sings when touched:
notes rise around her and the fish nearby come to listen. Two mermaids become the dearest of
friends, never mates.

Anglers who played before Series 2 are greeted once, on their next visit, with a card that it has
arrived (150 species to collect and a brand-new fishing hole, without giving away what they are),
and the new water says **Brand new** on the map until they first travel there. Weights under
100 g read in grams (a coin-sized jellyfish weighs a few grams, not "0.00 kg").

Most signature fish are found only in their home water. You can fish your way through the six waters
quickly, but every one of them keeps something you will have missed, so the journal keeps calling you
back. On the map, each water's ring shows how many of its fish you have found (see The map, below).

### The map

The map (the place name, top left) is a painted island, every water a corner of it, with the
biomes flowing into one another: Frostveil's snowfields and fjord in the north, Dragonmere's red
maples in the east, Lanternfen's marsh in the middle, Mistwillow's meadows and willows to the
south-west, Coralspire's lagoon on the southern shore and Sirensong's cove out on the western cliffs,
with rivers running between them down to the sea. Each water is a round porthole on the map with a
small picture of it, a ring round it filling as you find its fish, and its name on a tag beside it.
A bobber marks where you are fishing.

![The map at level 19: on a desktop, five waters open and Sirensong Cove under fog, with Dragonmere Sanctum chosen in the panel; on a phone, Mistwillow Pond chosen in the card at the bottom, then the card pulled up to show its fish](docs/screenshots/world-map.jpg)

**It's alive.** The sea moves, a sailing boat tacks about the north-east and now and then a whale
surfaces and blows. Each open water has its own hour on it: the aurora over Frostveil, fireflies and
lantern posts in the fen, Dragonmere's floating lanterns, the lighthouse beam sweeping out from
Sirensong, mist lying on Mistwillow Pond and glitter on the lagoon. With Reduce motion on, the map
holds still with its lights lit.

**Two taps to travel.** Tap a water to choose it: the panel beside the map (on a phone, the card at
the bottom) shows it. Tap it again, or **Travel here**, to go there. Tapping the water you are at
again takes you back to fishing. A water not yet open gives a little wiggle of its lock instead.

**The panel** has the water's living picture (the same renderer as the game, with its own sky,
scenery and light), its name and hour, its description, a ring with how many of its fish you have
found and the bite odds by rarity, and every fish that lives there, grouped by rarity: the ones you
have caught lit as in the journal (tap one for its page), the rest as silhouettes. At the bottom is
**Travel here**, **You are fishing here**, or, for a water still closed, the level it opens at, how
much XP you still need and a bar of the way there. The header counts the waters open and the fish
found across all of them. On a phone the card shows just the water's name, hour and count until you
pull it up (or tap **Fish**); swipe it down, or press Escape, to put it away again.

**Waters not yet open lie under fog.** Their part of the island is greyed and cold, with soft fog
drifting over it in two layers of mist and wisps, cast as a shadow on the ground below. Their
portholes are fogged over with a lock, and their tags give their name and the level they open at.

**New waters open before your eyes.** The first time you open the map after reaching a new water, the
map leans in on it. The lock wiggles and springs open with a chime, the fog breaks up and blows
outward, holes opening in it wider and wider, and the colour floods back into the land under it. Then
its lights come on, the porthole clears, its ring fills to what you have found, and a **Newly opened**
badge sits over it. The map leans back out and the panel shows the new water, ready to travel to.
(With Reduce motion on, the fog simply fades.) A newer water you have not fished yet says **Brand new**
until you first travel there.

**The names never crowd.** Each tag is placed by the game each time the map is laid out: it tries
below its porthole first, then above, to either side, then the four corners, and takes the place that
overlaps nothing (the other tags, the portholes, the bobber, the badges, the compass and the legend)
and stays inside the map. Then any that still touch are nudged apart. A tag keeps its place while the
map moves, so names don't jump about. On a small screen the portholes shrink with the map and the
tags shorten (a closed water's tag gives only its level).

**How it's drawn.** The island is painted once, offline, by `tools/worldmap` (see below) into the
pictures in `img/map/` (about 360 KB), so a phone only draws pictures and light. The fog, the
lights, the sea life and the moments are drawn live over it by `js/worldmap.js`, at 30 frames a
second (every frame while something is opening), and the lake behind rests while the map is open.
The panel's picture moves at 30 frames a second (15 with the 2D painter alone). The map's pictures are
let go when it closes.

**Changing the island.** The painter is `tools/worldmap/paint.js`. To bake it again, run
`node tools/worldmap/bake.js` (it needs Playwright): it paints the layers in a browser, writes them to
`img/map/` and prints the layout; copy those numbers to the top of `js/worldmap.js` if they have
changed. Where each water sits on the map is `SPOTS` in `js/worldmap.js`.

<details>
<summary>All 150 species by rarity</summary>

| Rarity | Species |
| --- | --- |
| Common | Trout, Salmon, Pomfret, Catfish, Crucian, Tilapia, Carp, Bluegill, Perch, Roach, Tench, Mudskipper, Lanternfish, Killifish (Lyretail), Glassfish (Ghost), Clownfish, Red Snapper, Blue Tang (Regal), Butterflyfish (Copperband), Cod, Arctic Char, Herring, Sculpin, Goldfish (Temple Ryukin), Loach (Dojo), Paradise Fish, Rudd, Bream, Dace, Chub, Minnow (Eurasian), Gudgeon, Pumpkinseed, Bleak, Crappie (Black), Neon Tetra, Glowlight Tetra, Hatchetfish (Marbled), Guppy (Fancy), Pickerel (Chain), Molly (Black Sailfin), Damselfish (Blue), Chromis (Green), Anthias (Lyretail), Goby (Yellow Watchman), Blenny (Bicolor), Cardinalfish (Banggai), Sergeant Major, Wrasse (Bird), Capelin, Haddock, Mackerel, Pollock, Redfish (Ocean Perch), Medaka (Ricefish), Bitterling (Rosy), White Cloud (Mountain Minnow), Ayu (Sweetfish), Gourami (Pearl), Danio (Celestial Pearl), Garibaldi, Sardine, Sea Bream (Gilthead), Mullet (Grey) |
| Rare | Pufferfish, Grouper, Pike, Barracuda, Bass (Largemouth), Gar (Longnose), Eel (Glowfen), Archerfish, Paddlefish, Lionfish, Parrotfish (Queen), Triggerfish (Picasso), Sturgeon, Halibut, Wolffish, Snakehead, Tigerfish (Siamese), Zander, Muskellunge, Golden Orfe, Bowfin, Piranha (Red-bellied), Knifefish (Clown), Bichir (Ornate), Moray Eel (Spotted), Boxfish (Yellow), Moorish Idol, Porcupinefish, Unicornfish (Bluespine), Batfish (Pinnate), Lumpfish, Monkfish, Ratfish (Spotted), Lingcod, Hi-fin Shark (Banded), Giant Gourami, Giant Catfish (Mekong), Gurnard (Flying), John Dory, Scorpionfish (Red), Conger Eel, Stargazer |
| Epic | Koi, Flying Fish (Sting Ray), Angelfish, Axolotl (Leucistic), Betta (Fighting Fish), Anglerfish (Lantern), Seahorse (Golden), Mandarinfish, Oarfish, Icefish (Crystal), Swordfish, Flowerhorn, Jellyfish (Peach Blossom), Golden Trout, Electric Eel, Discus (Turquoise), Arapaima, Sea Dragon (Leafy), Ribbon Eel, Emperor Angelfish, Cuttlefish (Flamboyant), Napoleon Wrasse (Humphead), Sea Angel, Greenland Shark, Jellyfish (Lion's Mane), Oranda (Red Cap), Butterfly Koi, Mahseer (Golden), Nautilus (Chambered), Octopus (Mimic), Frogfish (Painted), Firefly Squid |
| Legendary | Penguin (Emperor), Dolphin (Bottlenose), Manta Ray, Sea Turtle (Green), Narwhal, Giant Salamander (Chinese), Dragon Gate Carp, Ocean Sunfish (Mola), Moonfish (Opah), Coelacanth |
| Extreme | Dragon Fish (Arowana), Mermaid (Red-Headed) |

</details>

Detail grows with rarity. Commons are clean and simple, rares gain fin rays and patterning, epics
gain flowing animated fins, and the Legendary and Extreme catches get the full treatment.

![The 23 newest species, lit, with their rarity auras](docs/screenshots/new-fish.jpg)

## Off the map (spoilers)

The game holds one more water than its map shows, and finding it is meant to be a surprise. Everything
about it is below, folded away.

<details>
<summary>The seventh water (spoilers)</summary>

![Emberfern Caldera's rare moments: the Megalodon's fin crossing the lake, an eruption, a plesiosaur's neck rising from the water, and a pterosaur skimming the surface](docs/screenshots/emberfern.jpg)

**Emberfern Caldera** (level 32, primeval dawn) is a drowned volcano where time forgot to move on.
Until you reach level 32 the game gives nothing away: it isn't on the map at all, just open sea off the
island's eastern shore (not even under fog, as other waters are before they open), its fish aren't in the journal (not even as
silhouettes), and its badges aren't in the scrapbook. The species count reads 150 and the badges
still speak of six waters. The only clue is other anglers: visit a friend who fishes there and you
may find a fish you have never heard of swimming in their tanks. You can tap it and read its card,
but its home is given only as "a water no map shows".

**Trading before 32.** Prehistoric fish can change hands at any level. An angler below 32 can ask for
one in the Lodge Marketplace by name (a Megalodon glimpsed in a friend's aquarium, say), take one, keep it in a tank, breed it, tap it and sell it like any other fish, but none
of it counts toward badges yet. It isn't in their journal, it doesn't count as a species found (on the
leaderboards either), and nothing they do with it before 32 counts later either: selling it, breeding
it or its friendships. Once they reach 32, any prehistoric fish still in their tanks count like any
other fish from then on.

**When it opens.** On reaching level 32 the usual "Level 32 reached" message is followed by "New
waters discovered: Emberfern Caldera! No map has ever shown it…", with a deep rumble, and the map
button glows ember. Open the map and, with a deep rumble, the sea off the eastern shore starts to glow
from below, rings spreading and bubbles rising, until it boils. Wet black rock breaks the surface and
spreads out from the middle, foam where its new shore meets the sea; the volcano pushes up out of it
through rock dust and steam; steam boils off all of it; then the fire comes, lava running down to the
sea, the crater lit, the ash plume rolling up and away east, as ferns green the new island. Its
porthole rises in under a **New water discovered** badge, the map widens to show both islands, and
the panel shows it, ready to travel to. (With Reduce motion on, the island simply fades in.) Anglers already at level 32 or above when it arrives are
greeted once, at their next visit, by a card of its own, **Something ancient stirs**: a volcanic dawn
with the shapes of ancient fish gliding under the water and a great fin cutting across it, the
species count climbing from 150 to 169, and **Show me**, which opens the map for the island's rise, or
**Later**. It's the only card that visit: the week's card waits for the next one, and the day's tide
comes with the first catch. (With reduced motion on, the card simply
appears and the count doesn't climb.)

![The welcome card, Something ancient stirs, then Emberfern Caldera rising on the map: the sea glowing and boiling, the volcano pushing up, and the new island with its porthole and the New water discovered badge](docs/screenshots/emberfern-welcome.jpg)

**The water.** A great dark cone stands over the lake, smoking: a plume of ash lit from below by the
fire in its crater, which breathes brighter and dimmer, and a river of lava winding down its flank,
mirrored in a broken orange column on the water. A thread of a waterfall pours over the far wall. On
the near shore, a jungle of tree ferns and giant horsetails; on the right, a stand of basalt columns in
the water, mossy on their hexagonal tops; great fern fronds lean in over the corner. Embers rise off
the warm lake, hot springs steam on it, fern fronds drift, giant dragonflies cross the shallows and
pterosaurs wheel high in the dawn. The dock is dusted with ash, with chunks of obsidian, a fossil slab
with an ammonite pressed into it, a clay pot of coals and a vine climbing its post. It sounds of low
rumbles, bubbling vents, the buzz of dragonflies, crackling coals and far-off pterosaur cries, over a
slow, deep chord of its own.

**With Rich graphics on**, the volcano gets shader work of its own, as Frostveil's aurora does
(`FS_PLUME` and `volcano()` in `js/water-gl.js`):

- **The plume** is drawn by its own pass into a small texture, which the sky and the lake's
  reflection both sample. Its billows of ash grow as they rise and lean away on the wind. They're dark
  at the core, lit gold on the side toward the low sun, and orange underneath from the fire in the
  crater.
- **Lightning** flickers in the ash now and then, about once every twenty seconds: a soft violet glow
  deep in the plume with a thin thread through it, two or three pulses and gone, mirrored in the lake.
  With Reduce motion on there is none.
- **The lava** glows: brighter pulses creep down it, bright enough to bloom, and the lake mirrors it.
- **The crater** spits sparks that arc up and fall back behind the rim.
- **Hot air wavers** in a column over the crater and low over the far water.
- **The hot springs** shine up through the lake, a warm pool of light under each, broken into rings
  and flecks by the waves over it.
- A thin warm haze lies over the far water.

All of this costs about as much as Frostveil's aurora. Without WebGL, the 2D painter draws the plume
as billows of soft glow, as before.

![Emberfern Caldera before and after its shader work (top), the plume with a flicker of lightning in it, and the lake mirroring the lava, with a hot spring glowing up through the water](docs/screenshots/emberfern-gl.jpg)

*Top: before and after. Below: the plume, lit by a flicker of lightning, and the lake, with the lava
mirrored in it and a hot spring glowing up through the water.*

**Its rare moments** (`Tidesong.flourish('megafin')`, `'plesioneck'`, `'eruption'` or `'pterodive'`
plays one now):

- **The fin.** A great dorsal fin rises out in the lake and cuts slowly across it, with a vast shadow
  under the water, a wake spreading in two arms behind it and the tip of a tail sweeping after it,
  to a low hum and the hiss of the water parting. Then it sinks away.
- **The long neck.** Out in the haze a long neck rises from the water, curving like a swan's. The head
  turns to look about, breathes out a puff of mist, and slips back under.
- **The eruption.** The volcano coughs: a jet of fire from the crater, glowing rocks thrown in arcs
  that land on its slopes and smoulder, and a billow of ash, with a boom and rocks rattling down. The
  lake mirrors it.
- **The diving pterosaur.** One folds its wings and dives out of the sky, skims the water with its
  reflection racing beneath it, snatches a fish with a splash, and climbs away with it.

Fish leap there too, and on arriving you are greeted by one of its own moments.

**Its fish.** Nineteen species live nowhere else, and five living fossils from the other waters feel at
home there as well, so its ring on the map counts 24.

![The 19 species of Emberfern Caldera, from the Knightia to the Megalodon](docs/screenshots/prehistoric-fish.jpg)

| Rarity | Found only in Emberfern Caldera | Also there |
| --- | --- | --- |
| Common | Knightia (Fossil Herring), Dapedium, Cephalaspis (Shieldhead), Climatius (Spiny Shark), Priscacara (Fossil Perch), Pteraspis (Wingshield) | |
| Rare | Bothriolepis, Stethacanthus (Anvil Shark), Hybodus, Eusthenopteron (Lobe-Finned), Ammonite | Longnose Gar, Ornate Bichir, Sturgeon |
| Epic | Helicoprion (Buzzsaw Shark), Tiktaalik (Fishapod), Anomalocaris, Xiphactinus (Bulldog Fish) | Chambered Nautilus |
| Legendary | **Dunkleosteus**, **Ichthyosaur** (Big-Eyed), **Plesiosaur** (Long-Necked) | Coelacanth |
| Extreme | **Megalodon** | |

**How they're drawn.** Each has a colour of its own taken from the caldera: bronze and verdigris, cobalt
glaze, sulfur, obsidian, ember, fern. Their markings are laid out on purpose (bands, saddles, rows of
spots, ringed plates), never scattered, and armour is painted inside the fish's own outline, not set on
top of it. Their faces carry the character: a slit-eyed Dunkleosteus, a Helicoprion with its tooth-whorl
set in a deep jaw, a Megalodon with a mouthful of great teeth. The Legendaries and the Megalodon bring the
caldera's fire with them: the Dunkleosteus's bronze helmet glows at its seams, and the Megalodon's gills
and mouth glow like a furnace, its belly lit warm from below. They were redrawn in December 2026, when the
first versions read as muddy and alike. Every shimmering one kept the form it already had (`PINNED` in
`js/fish-gl.js`), so nobody's shimmering fish changed its name.

The **Megalodon** is the game's third Extreme catch: 11 to 18 metres and 25 to 60 tonnes of shark,
with its own Extreme light. Bites come at Common 43%, Rare 31%, Epic 19.5%, Legendary 5.3% and Extreme
1.2%, so roughly one catch in 83 there is a Megalodon. They bite a little more slowly than in Sirensong
Cove (0.85 against 0.9).

**Nothing new in the economy.** A prehistoric fish sells by its rarity and its size within its species,
like every other fish: a Megalodon for 3,500 to 7,000 Moonpearls, the same as a Dragon Fish or a
Mermaid, and a Knightia for 8 to 18. An average bite there is worth about 171 Moonpearls against about
145 in Sirensong Cove, so with the slower bites the caldera pays about a tenth more an hour, a step like
those between the other waters. Every one of them has shimmer forms (three for the Legendaries and the
Megalodon), breeds with a Moonlily, makes pearls in the aquarium and can be traded, all on the same
terms as any other fish. A shimmering Megalodon is worth exactly what a shimmering Dragon Fish of the
same size and form is.

**Badges.** Three secret badges join the scrapbook when the water opens: **Since the Dawn of Time**
(Moon: discover all 169 species), **Off the Map** (Pearl: catch a fish in all seven waters) and the
**Emberfern Journal** (Moon: discover every species that lives there). **Every Fish in the Sea** still
means the 150 species of the six waters, so nobody who earned it loses it, and the shoal avatar it
uncovers stays theirs.

**For developers.** A water marked `secret: true` in `LOCATIONS` (`js/data.js`) stays hidden until its
level: `SECRET_SPECIES` holds the fish found only in secret waters, `SECRET_LEVEL` the level they
open at, `knownSpecies(level, caught)` the species the journal, scrapbook and leaderboards may show
(a secret fish you have caught counts). The Marketplace's list of fish to ask for leaves the same ones
out, but its name search finds every fish, a secret one from three letters at the start of a word of
its name (so "meg" finds the Megalodon, but "a" doesn't give the Ammonite away). `heldBack(id, level)` whether a
fish must not count toward badges yet, and `shownWaters(level)` the waters on the map. `save.s3` records that word of it has been given, by the welcome card or the note on reaching its
level (an older save past level 32 gets the card once). The caldera first opened at level 35, when a new
save started out marked as told; `save.s3lv` records that a save has been checked since it moved to 32,
so an angler who was already at 32 to 34 then still gets the card. The art is in `js/fish-art3.js`, the moments in `js/flourish.js`, the scene in
`js/scenes.js` and the dock in `js/docks.js`.

</details>

## The Driftwood Market

Sell fish for **Moonpearls** (the price grows with rarity, weight and length), either straight from
the catch screen or later from your aquarium, and spend them on:

- **Bait:** Glow Worms, Moon Shrimp and Ember Roe. One is used up on each bite. Bait tilts the odds
  toward Epic, Legendary and Extreme fish and brings bites sooner, but never guarantees them.
- **Rods, bobbers and lines:** 27 rods, 31 bobbers and 28 lines in seven themes (Classic, Cosmic,
  Blossom, Critters, Beach, Mountain and Bakery), from a dog-leash line and a French Bulldog float
  to a baguette rod with a wheel of brie for a reel. Each slot helps a different part of the fight:
  - **Rods** widen the green band. The band is the same for every fish, so a better rod always looks
    and feels the same, whatever bites.
  - **Bobbers** make the ring fill faster while the fish is in the band.
  - **Lines** slow the ring's drain when it slips out.

  None of these changes with the fish: each piece's boost is the same percentage for every rarity.
  Bobbers and lines change no sizes on screen, only how fast the ring moves.
- **Aquariums:** six tanks, bought in order. Every tank you buy is kept and adds its room to the
  others, from 8 fish with the first up to 80 with all six, and each is more elaborate than the last
  (see [The aquarium](#the-aquarium)). When every tank is full, keeping a new fish means selling or
  releasing one first. A reminder that the tanks are full shows once, on the first cast after they
  fill; it stays quiet while you keep fishing at the ceiling to sell or swap, and comes back only when
  you reach a new one (after buying a tank, or emptying the tanks to three quarters and filling them
  again).

**One scene, not windows over it.** Every menu grows out of the spot you pressed (the market from its
button, or from your pearls; the scrapbook, the journal, the map, the aquarium from theirs) and
gathers itself back into that button when it closes. A catch's card grows from where the fish hung on
the line, with the fish flying into it, and when you decide, it goes where the fish went: into the Aquarium button if you keep
it (the button swells to take it in), into the pearls in your wallet if you sell it, or back into the
water if you let it go. With reduced motion, menus simply fade, and a landed fish makes the classic
leap out of the water while its card fades in, with no burst, shaking or flight.

**Notifications glow, and now and then nudge.** A notification waiting behind a button lights a soft
glow around it that breathes slowly: gold on the scrapbook for new badges, moonlight on the aquarium
button for pearls waiting to be gathered (gold when a tank's sand is full, pink for new mates), green on the place
card for new waters, and warm coral on the Lodge for a new note in your visitors' book. Now and then the button also nudges: it hops and wiggles, its glow flares, a ring
of its colour spreads out, and a soft sound comes from that corner (a bubble and chime for the
aquarium, a rustle and chime for the scrapbook, two rising notes for the map), in the water's key.
Nudges come only at calm moments (no fish on the line, no menu open), never within 75 seconds of each
other: the first about half a minute after a notification appears (a minute for a few pearls), and
each one waits twice as long before the next, up to five minutes. A notification that only changes its
count (one more badge, a few more pearls) keeps its place in the queue; one that grows more pressing (a
full sand, new mates) starts sooner.

**New friends and mates are always told.** When fish in your tanks become friends, best friends or
mates while you are not watching them (while you fish, or while the game was closed), a little **+**
floats up beside the Aquarium button and fades: with a heart for mates (the button swells to take it
in and keeps its pink glow until you visit them), and with two fish for friends, a gold twinkle on
them for best friends. Several at once rise one after another, side by side ("+2" for two pairs),
each with a soft chime from that side. They wait for a calm moment (no fish on the line, no menu
open). Watching in the aquarium as two fish become friends, the + rises over the pair instead; new
mates there dance, as before. When a friend has fed your fish, a little food bowl with a heart rises
beside the Aquarium button the same way, with a clink of the food tin and two soft notes (see
[Visiting friends](#visiting-friends)).

- **Decorations:** twelve pieces for the aquariums, from a teacup to a sleeping stone giant, that
  please the fish of the tank they stand in (so they make more pearls) and give them somewhere to
  hide, nap, gather, ride bubbles or swim through. Buy as many as you like (see
  [Decorations](#decorations)).

Star a fish to protect it from "Sell all unstarred". Legendary and Extreme catches are starred
automatically.
The journal keeps lifetime records (counts, heaviest, longest, most valuable, rarest) even after
fish are sold.

### Gear tiers

All gear sits on one tier ladder shared by the three slots. Every piece on a tier costs the same and
gives the same boost, and most themes appear on most tiers. Every theme has a piece on
Tier V, so you can dress your kit in cosmic, bakery or critters style without giving anything up.
You can skip tiers, and a new piece is equipped straight away unless it is a step down from what you
already have on.

| Tier | Boost | Price | Choice of styles |
| --- | --- | --- | --- |
| Starter | none | free | Willow Switch, Classic Float, Clear Mono |
| Tier I | 2.5% | 250 | 4 rods, 5 bobbers, 5 lines |
| Tier II | 5% | 750 | 4 rods, 5 bobbers, 4 lines |
| Tier III | 7.5% | 2,000 | 4 rods, 5 bobbers, 4 lines |
| Tier IV | 10% | 5,000 | 4 rods, 5 bobbers, 4 lines |
| Tier V | 12.5% | 12,000 | 7 rods, 7 bobbers, 7 lines: one in every theme |
| Heirloom I | 15% | 36,000, from level 18 | Enchanted Rose, Grand Gâteau, Summit Rope |
| Heirloom II | 17.5% | 55,000, from level 22 | Trident of the Tides, Diamond Tiara, Diamond Leash |
| Heirloom III | 20% | 80,000, from level 26 | Event Horizon, Galaxy Orb, Constellation Thread |

Heirloom pieces also bring [the perfect catch](#the-perfect-catch), and each Heirloom rank on gives a
little more time for it.

The ladder and the Legendary and Extreme fights were tuned together in a simulation of whole
careers, with three models of human play (casual, steady and focused):

- The first upgrade comes within minutes, and early on a new piece is affordable every 5 to 15 minutes.
- For a steady player, Tier V in every slot takes about six and a half hours, and the Heirlooms are
  the long goal after that.
- Each tier makes common fights shorter and lifts the odds on the hardest fish. A steady player lands
  a Legendary about half the time with Tier II in every slot, and nearly every time from Tier IV.
- Epic fish sit about two tiers of gear below Legendary ones. With the starter kit a steady player
  lands about half (each a fight of about a minute), a hurried one hardly ever (about one in five
  hundred), and only a practised, patient angler nearly every time; Tier I makes them likely for most
  (four in five for a steady player), and from Tier III they are all but certain. A casual player
  needs about Tier III to land half. Against the career simulation this slows a casual player's climb
  by about a day (Heirloom I on day 18 instead of 17) and steady and focused ones by half a day at
  most.
- The Dragon Fish is the real test. A steady player lands it about a quarter of the time with a full
  Tier V kit and two thirds of the time with Heirloom I. Only a full Heirloom III kit makes it close
  to certain, and a casual player still finds it a challenge even then.

**One band for every fish.** The green band used to narrow with the fish's rarity, from 30% of the
track for a Common to 21.2% for an Extreme, so you could tell what you'd hooked the moment the meter
appeared. Now every fish gets the same band, 22.6% (the width Legendary fish always had), times your
rod's boost. Each rarity was refitted to it in simulation against the old fights, with the same
three player models and every gear tier, rod-only and bobber-and-line-only upgrades included:

- **Epic** fish move a shade more calmly, and **Extreme** fish move faster and further, to make up
  for the band they lost or gained. **Legendary** fights are untouched.
- **Common** and **Rare** fish lost the most band, so their ring fills faster and drains more slowly.
  They're still landed every time, as before.
- **The result:** catch odds are within about a point of the old ones on average (3 points at
  worst), and fights last within about 3% as long.
- **Flawless:** with a narrower band, the gold line flicks past its edge more often. A fish now
  counts as flawless if it spent under 0.4 seconds outside the band in all, which keeps the badge as
  hard to earn as before. By a Whisker is unchanged.

A wider shared band was tried first: rare fish then have to move so fast that casual players gain
and practised ones lose, flattening the reward for skill. The narrow band keeps that gap as it was.

The aquariums' pearls were tuned the same way, over 30-day careers for players who fish for 30
minutes, an hour or two hours a day and look in two to four times a day, keep their best fish, feed
them, buy decorations when they pay, and whose fish make friends and pair up hour by hour. The goal:
the tanks matter from the very first day, and at the top they keep pace with fishing rather than
outrun it.

- **A beginner's bowl pays its way.** Six commons and two rares, fed and making friends, make about
  50 pearls an hour (was about 20): a pack of Glow Worms every hour and a half, a Tier I upgrade or a
  trinket from the tank alone in an afternoon, and about 560 pearls overnight (was 217). A Teacup
  Nook in that bowl pays for itself in about three days (was nearly a month).
- **Selling stays the way to get rich.** Pearls grow only gently with what a fish is worth (about 5
  an hour for a Common, 6 for a Rare, 7 for an Epic, 9 for a Legendary and 10 for an Extreme, before
  its mood), so a cheap fish earns back its sale price within hours, while a Legendary takes about
  three days and an Extreme nearly two weeks of happy pearls to match theirs.
- **The tanks' share of a player's pearls**, before and after:

  | Player | Days 2-3 | Days 4-7 | Days 8-14 | Days 15-30 |
  | --- | --- | --- | --- | --- |
  | Fishes 30 minutes a day | 33% → 51% | 54% → 75% | 78% → 82% | 83% → 78% |
  | Fishes an hour a day | 22% → 41% | 47% → 61% | 65% → 61% | 79% → 60% |
  | Fishes two hours a day | 24% → 30% | 40% → 40% | 51% → 41% | 80% → 38% |

  The tanks used to out-earn an hour's fishing nearly four to one by the third week; now it is about
  three to two, and for a player who fishes two hours a day fishing stays well ahead. A player who
  fishes only half an hour a day lives mostly on their tanks, as you would expect.
- **The climb is quicker early and a little longer at the very end.** A casual player reaches
  Heirloom I two days sooner (day 16.8 instead of 18.8), a steady one Tier V and Heirloom I a little
  sooner and the last Heirloom about two days later (day 22.3 instead of 19.9), a focused one
  Heirloom I sooner (day 5.3 instead of 5.9) and the last half a day later.

<p>
  <img src="docs/screenshots/rods.jpg" alt="Every rod by tier, lit by the dusk light of Lanternfen Marsh" width="49%">
  <img src="docs/screenshots/bobbers.jpg" alt="Every bobber by tier, floating on the water with reflections" width="49%">
</p>

### Gear wear

Now and then, losing a fish scuffs a piece of your gear. A scuffed piece keeps four fifths of its
boost: a Tier IV rod's band drops from +10% to +8%, and a scuffed Tier V piece works like a Tier IV
one. A short note tells you when it happens ("Oh no! Your Split Cane got scuffed losing that one."). In
the Market, the piece's card is marked **Scuffed**, shows the boost it has now and has a **Repair**
button, and its tab carries a small amber dot. Repairing costs a fifth of the piece's price and makes
it as good as new. Lose another fish while a piece is scuffed and it may break: it is gone, and the
best piece you have left of that kind goes on in its place.

- **Only a lost fish can do it, and only to one piece.** Each piece you have on takes its chance, in
  a random order, and the first one hurt ends it. Heirloom pieces and the starter kit never wear.

  | Fish lost | Each piece scuffs | A scuffed piece breaks |
  | --- | --- | --- |
  | Common | 1 in 100 | 1 in 20 |
  | Rare | 1 in 67 | 1 in 13 |
  | Epic | 1 in 50 | 1 in 10 |
  | Legendary | 1 in 33 | 1 in 7 |
  | Extreme | 1 in 25 | 1 in 5 |

  When the line itself gives way (a fight that went on until the line tired, which the game shows
  as "The line gave way…"), the line's odds are half as much again, and never more than one in four.
- **Repairs:** 50 for Tier I, 150 for Tier II, 400 for Tier III, 1,000 for Tier IV and 2,400 for
  Tier V (an event's sale on gear applies).
- **Trading:** a scuffed piece goes as it is, marked Scuffed, and is worth its price less the cost of
  repairing it (a scuffed Tier I rod is worth 200). Buying one scuffed and repairing it costs the
  same as buying it new, so neither condition is a bargain.

The odds were chosen in the career simulation, over 30-day careers, with each player's fights and
losses taken from the game's own fight model (who loses what, at each tier). Commons and Rares are
almost never lost; nearly every loss is an Epic or harder fish fought with gear too light for it.

| Player, 30 days | Fishing | Fish lost | Scuffs | Breaks | Spent on repairs and replacements | Heirloom I |
| --- | --- | --- | --- | --- | --- | --- |
| Casual, repairs straight away | 15 h | 88 | 6 (one per 2½ h) | 0 | 1.8% of earnings | half a day later |
| Casual, repairs now and then | 15 h | 88 | 7 | 2 | 4.3% | 1½ days later |
| Casual, never repairs | 15 h | 88 | 6 | 5 | 8.4% | 2½ days later |
| Steady, repairs straight away | 30 h | 24 | 2 (one per 15 h) | 0 | 0.1% | under half a day later |
| Steady, never repairs | 30 h | 24 | 2 | 1 | 1.1% | a third of a day later |
| Focused | 60 h | 1 | 0 | 0 | 0 | no change |

Higher odds were tried too: at 3% a casual player saw a scuff every 1½ hours, and at 5% nearly every
hour, which turned wear from an event into a tax on the players who already lose the most. At these
odds a scuff is a surprise, repairing straight away is always cheaper than ignoring it, and a break
happens only to a piece that was left scuffed.

#### What scuffed gear looks like

A scuffed piece looks the worse for wear until it is repaired: on the water while you fish with it,
and on its card in the Market and the Lodge Marketplace. Every piece has its own damage, fitting what
it is made of.

<p align="center">
  <img src="docs/screenshots/worn-gear.jpg" alt="Two rods, lines and bobbers on the water, new on the left and scuffed on the right" width="80%">
</p>

- **Rods.**
  - **The finish:** it is chipped down to the material under it, scratched and grimy, and metal
    fittings tarnish.
  - **Breaks:** some rods have a splintered tip, with the tip ring slipped askew. Others have a cracked
    blank, bound up with whatever suits the rod: tape, twine, string, ribbon, a strap or a sticking
    plaster.
  - **Ornaments:** they come loose. Blossoms hang by a thread, boughs brown and drop needles and
    berries, the bow comes untied, icicles snap off and drip, and charms droop.
  - **Particular rods:** the Fetch Stick is chewed, the baguette has a bite out of it (with crumbs),
    and rods that glow flicker.
  - **Guides:** on some rods a guide is bent, or a wrap's thread has come unwound.
  - **The reel:** it wobbles as it turns, and it is scratched and dented. On some rods it is also
    rusted, has a bent arm, or has a handle knob that is missing or hanging loose.
- **Bobbers.**
  - **In the water:** it sits low and lists to one side, rocking.
  - **The surface:** it is chipped, cracked, dented or dulled, according to its material, and patched
    up with plasters and tape.
  - **Particular bobbers:** the donut has a bite out of it, the daisy has lost petals, and the beach
    ball has gone soft and creased.
  - **Glow:** a bobber that glows gutters.
- **Lines.**
  - **The line itself:** it is dull, with two kinks where it was crushed and frayed fibres along its
    length.
  - **Tangles:** there are two tangles on the line, and loose loops spill off the reel's spool.
  - **Decorations:** beads and gems are missing, flowers wilt, one link of the chain is broken open,
    embers burn low, sparkles thin out, and glowing lines gutter.

**When it shows and what it costs:**

- **The moment it shows:** as soon as the piece is scuffed, as the fish gets away.
- **Repairing:** brings the new look back.
- **Pieces that never wear:** Heirloom pieces and the starter kit never look worn.
- **Frame cost:** on a desktop, worn gear adds about 1 ms per frame (in software rendering).
- **Texture bake:** a scuffed rod's texture is baked once, about 80 ms on a desktop. When a rod scuffs
  mid-session, its texture bakes a slice per frame (4 ms at most) and the worn look arrives a few
  frames later, so the escape splash never stalls.

## The aquarium

Fish you keep live in your aquariums, opened from the **Aquarium** button under the place name (a
goldfish in a bowl, with how many fish you keep). The first fish you keep shows the way: its card
gathers itself into that button, which swells to take it in, and a note points at it ("Your fish live
here"). Opening it is a visit: the card grows out of the button, and the tank comes into focus as you
reach the glass, a glint runs across it and the water stirs with a rush of bubbles; walking to another
tank (a tab, a fish's friend or mate, a tank in the list) is a walk along a gallery: this one drifts
aside and fades as the next glides in from its side at the same time (so the glass is never empty),
its name sliding in, and it settles without any bounce, with just a glint and a few bubbles. Tap a fish to
follow it with a card showing its weight, length, temperament and friendships, and to star, sell,
move or release it. The card never hops about: it keeps its place (the bottom corner, and slimmer in
a short tank, such as a phone held sideways), and the fish it describes keeps to the roomiest open
water beside or above it, swimming briskly out from under it when first chosen. On a phone held
upright the tank is about square, so the card docks instead along the foot of the aquarium sheet,
over the toolbar (which steps aside while it is open, and comes back when it closes), reaching up
only over the sand at the bottom of the tank; the water above stays clear for its fish. There it
keeps to the essentials: Move is its arrows, and the Moonlily's how-to is left to its introduction.
Wherever it is, the card is never wider than its place (its rows wrap instead), never taller than
leaves a good part of the tank in view (anything more scrolls inside it), its close button stays in
its corner, and on a screen too short for the whole sheet it scrolls itself into view. The tank's
height is worked out from everything else in the sheet (the header, the row of tanks and the
toolbar), so the sheet always fits the window when it can. The aquarium's menus move like the rest of the game's:
the card rises in and settles out, a different fish's details slide in as the card glides to its new
height, the Move and Decor panels fade their shade in and rise into place (and leave the same way),
grow and shrink smoothly as rows unfold, switching tanks slides the new one in from its side of the
tabs, and the list's rows fall into place one after another. All of it respects reduced motion.
**List** shows the tank's fish, most valuable first; **Sell unstarred** clears
out the rest; and **Feed** (each tank has its own 30-second wait, by the clock, so you can go round every tank and feed them one after another, but not shake the tub over the same tank again and again; if you feed some tanks and go back to fishing while another could still do with a meal, a little bowl floats up beside the Aquarium button a few seconds later; and once is enough for about ten hours) sprinkles food: ragged flakes in the usual mix of colours
that float a while, then tumble down, and a few pellets that sink straight to the bottom-dwellers.
Each fish noses up to a morsel and snaps it up: it is sucked into its mouth, crumbs drift away and
the fish chews. A big flake can take two bites.

Fish swim with their whole bodies. Each species is painted in eight frames through a stroke, its
fins swinging from their roots and its tail flicking, and as it swims the body bends along a wave
that runs from a steady head to a sweeping tail (eels ripple along their whole length). The stroke
quickens and deepens as a fish speeds up, turns or lunges, small fish beat faster than big ones, a
fish holding still keeps sculling, and one climbing or diving arches into it. Fish are sized by
their own length: a 9 cm fish is about half the length of a 36 cm one, and the very largest are
gently scaled down so they still fit.

**Every tank you buy is kept.** Each new tank adds its room to the ones you have, and fish move freely
between them:

- **Tabs** above the tank switch between your tanks. Each shows how full it is, and a pearl when
  pearls wait on its sand (gold when its sand is full). The aquarium opens on the tank you last looked
  at, unless another tank's sand is full.
- **Move** (on a fish's card, or beside it in the list) opens a small panel of your other tanks. A
  tank with room takes the fish at once. A full one opens to show its fish, and picking one swaps the
  two. The fish swims up and out, and drops in from above when you next look in on its new tank.
- **All fish** lists every fish tank by tank, with a Visit link for each, and its sell button sells
  the unstarred fish in every tank. In a single tank it only sells that tank's.
- **A new catch you keep** goes to the tank on screen (or last looked at) if it has room, and
  otherwise to the newest tank with room.
- **Friends and mates keep their bond** in different tanks, but bonds only grow while fish share a
  tank. A fish whose mate or best friend lives elsewhere misses them: its card says so, it now and
  then drifts to the side glass to look out, and mates lose their happiness bonus while apart and pine
  a little. Bring them back together and they greet each other with a dance.
- Saves from before tanks were kept move over on their own: every fish is given a home, the most
  valuable in the newest tank, mates together, and pearls on the old sand stay with them.

| Tank | Fish | Price | What is in it |
| --- | --- | --- | --- |
| Glass Bowl | 8 | free | A round bowl on a windowsill at night: coloured glass pebbles and a sprig of green |
| Reed Tank | +10 | 250 | Swaying reeds, a hollow mossy log, an air stone and a snail crawling on the sand |
| Lily Garden | +12 | 800 | Lily pads and lotus overhead, a frog, a driftwood arch, rolling moss balls, a visiting dragonfly |
| Coral Reef | +14 | 2,500 | Branching corals, a sea fan, an anemone, a giant clam and a treasure chest, under bright sunbeams |
| Shipwreck Cove | +16 | 7,000 | A sunken ship in a kelp forest, a ship's bell, portholes, an anchor and a diver's helmet that breathes bubbles |
| Moon Palace | +20 | 18,000 | A moon gate, a stone dragon blowing bubble rings, lantern plants, singing geodes, glowing sand and floating lanterns |

![The Coral Reef and the Moon Palace, with their fish](docs/screenshots/aquarium.jpg)

The game explains almost none of what follows; players find it by watching and touching.

- **Every species has a temperament** (`TR` in `js/tank.js`): the depth it likes, its pace, and
  flags such as schooling, shy, playful, territorial, foraging, curious, glowing, lurking, upright,
  bottom-walking or drifting like a jellyfish (upright, rising a little with every pulse of its bell).
  Bodies that do not bend (a shell, a box, a disc, wings seen from above) swim without the body wave. These steer where it swims, which decor it visits and how it meets others.
- **Decor is lived in.** Shy fish slip into hiding places, foragers rummage in the sand, seahorses
  hold on to stems, clownfish nestle in the anemone, playful fish ride bubble streams, nudge moss
  balls along and swim through arches and gates, and fish brush plants aside as they pass.
- **Touch matters.** Each species reacts in its own way when tapped (pufferfish puff up, archerfish
  spit, dolphins loop and blow a ring, axolotls blush, flatfish bury themselves, jellyfish flush with
  light and pulse away upward, octopuses and cuttlefish leave a cloud of ink, the electric eel
  crackles and every fish near it scatters, and the mermaid sings). Tapping the
  water draws curious fish and scatters shy ones, a finger trailed through the water is followed,
  and most decor does something when touched.
- **Fish meet.** When two fish come close they may greet, circle, swim together, play tag, boop,
  twirl, kiss, dance, flare at each other, or clean a larger fish, depending on who they are and how
  well they know each other. Friends who pass each other glance round with a bright little hello (two
  small stars, gold for best friends), and two fish that ruffle each other turn their backs with a
  harrumph and swim apart.
- **Fish live their moods.** Every few seconds one fish (never the same one twice running) gets up to
  something that suits how it feels and whom it is among. There's no need to tap:
  - **Happy fish:** a happy one has a burst of zoomies (a lap of the tank with a trail of bubbles, a
    loop-the-loop, or a twirl and a hop). It may play with the tank: nudging a moss ball, riding the
    bubbles, swimming through an arch, looking over a decoration or nibbling a plant, which sways.
  - **Friends:** a fish may swim off to find a friend, who turns and waits for it, and the two play
    tag, boop or twirl round each other in a spray of sparkles. One with friends nearby leads them in
    a little parade, nose to tail.
  - **Ruffled fish:** a ruffled one keeps to the far side from the fish that ruffles it, or the two
    stare each other down, flaring, and turn away.
  - **Gloomy and hungry fish:** a gloomy fish drifts low into a corner, faces the glass and sighs a
    bubble. Gloomy fish swim a little slower, idle more and play less; joyful ones play more. When a
    tank is hungry, its fish come up and mouth at the surface, where the food comes from.

  In a tank of eight, something you can see happens every few seconds.
- **Bonds.** Every pair has a bond from 0 to 100 that grows while they spend time near each other
  and with each meeting, faster for kin, for fish from the same waters, and for playful pairs, and
  slower for two territorial fish, and faster for fish that are well fed. While the tanks are closed,
  each fish spends its hours with the few in its tank it gets on with best. Bonds show on a fish's card as Acquainted (20), Friends (50) and Best
  friends (80); friends seek each other out. Two of the same species who reach 100, both free,
  become **mates 💕** for life.
- **Moonpearls.** Every kept fish slowly makes pearls, a little more the more it is worth: its base
  rate is 3.8 x its sale price to the power 0.12 an hour, about 5 for a Common, 6 for a Rare, 7 for an
  Epic, 9 for a Legendary and 10 for an Extreme (a big one of its kind a little more; a shimmering one
  about twice that for a Common, Rare or Epic and about 1.75 times for a Legendary or Extreme, from its
  shimmer bonus and its higher price), and how happy it is scales that up or down:
  - **Food.** A fish fed just now makes 1.2 times as much, and that slowly falls to 0.6 over the next
    ten hours, so a feed or two a day keeps a tank well fed.
  - **Friends.** Each friend in the same tank adds a tenth, and each best friend three twentieths,
    up to a fifth more in all. Fish warm to each other quickly: a fed tank's fish make friends within
    about half a day.
  - **Mates.** A fish whose mate shares its tank makes a quarter as much again; one whose mate lives
    in another tank pines and makes a tenth less.
  - **Decorations.** A tank's decorations please its fish (see Decorations below).
  - **Ruffles.** Not every pair of fish gets along (see Ruffles below): a fish ruffled by a tankmate
    makes 8% less, up to 16% for two or more.

  Friends and a mate add together (and ruffles take away), and food, company and decorations multiply, so a hungry, lonely
  fish makes about 0.6 times its rate, a fed one with no friends 1.2 times, and a well-fed fish with
  best friends and its mate in a well-decorated tank about twice. Moods read Unhappy below 0.75,
  Restless, Content from 1, Happy from 1.35 and Joyful from 1.75.

  **Ruffles: a light puzzle of who lives with whom.** Most fish get on, but now and then two ruffle
  each other's fins. It comes from their temperaments and from a chemistry of their own: two
  territorial fish two times in five, a shy fish beside a boisterous one one time in five, two hiders
  after the same hidey-hole, two rummagers after the same crumbs, now and then two that simply don't
  click; schooling fish together and fish of a kind almost never, and jellies and the singer of the
  cove never at all. About one pair in 25 is prone to it (one in a typical tank of eight, and a third of
  such tanks have none), and since each pair's chemistry is its own, no two anglers' tanks turn out
  alike. A prone pair sharing a tank grows ruffled over a few hours (faster when hungry, slower among
  decorations that give them places to keep apart, never once they are friends, and such a pair seldom
  warms to each other). Ruffled, each makes a little less (see above), which tells on a mated pair's
  Moonlily too; now and then the two huff at each other, a little grey cloud with a scribble in it
  puffing up, and turn their backs and swim off. Moved apart, a fish is at peace at once in its new
  tank, and the ruffle itself smooths over within a few hours (so moving one straight back brings it
  back). A ruffled fish shows a little cloud among its card's pictures and beside its name in the list,
  with "Ruffled by a …" on its card (a tap goes to that fish); the tank's bar counts its ruffled fish;
  the first time one is in the tank you are looking at, a note says what it means; and moving one
  away says "away from the … that ruffled it". The Peacemaker badge is for settling a pair.

  **Every move is weighed.** Moving or swapping fish is how the puzzle is played, so each move is
  judged the moment it is made: what all your tanks together make in a day, well fed, just before and
  just after. A move that helps rises out of the tank's mood face as a little green pill, "▲ +14 ⚪ a
  day", while the face bounces and a glad chime rises a fifth. A move that costs sinks away in rose,
  "▼ −9 a day", while the face sulks and two soft notes fall. A move that makes no real difference
  (under a pearl a day, or half a percent) passes quietly. The move's message says why: "back with its
  mate", "away from the Bluegill that ruffled it", "with 2 friends", "leaving a friend behind",
  "beside the Perch that ruffles it". Only what changes at once is counted: new friendships still take
  their time to grow.

  A fish's card shows how it is doing in little pictures rather than words:
  - **A face** for its mood: a red, grumpy face when it is Unhappy, amber when Restless, pale blue
    when Content, green and smiling when Happy, and a glowing gold grin when Joyful.
  - **Its food:** a heaped bowl when it is well fed, a half-empty one when it is peckish, and a knife
    and fork when it is hungry.
  - **Two fish** with the number of friends it has in its tank, faded when it has none yet.
  - **A heart** when its mate shares its tank, cracked when its mate lives in another.
  - **A row of five pearls** for how much it makes, from half a pearl for a hungry, lonely Common to
    all five for a joyful Extreme, each pearl about one and a half times the last.

  Hover over or tap any of them for a word or two, such as how many hours until it is hungry, or its
  pearls an hour and its share of its tank's. The list shows each fish's face and pearls, and the
  bar under the tank shows the tank's mood and food. When a tank's fish get hungry (about seven hours
  after a feed) its Feed button glows and its tab shows a knife and fork.

  **Laying pearls.** While you watch, fish lay their pearls:
  - **The laying:** a fish with a pearl ready swims down to the front of the tank, to the lowest open
    sand nearby. It gives a happy shimmy as a soft light gathers into a little pearl beneath it, and
    lets it go. The pearl drops the last inch and lands with a gleam (a ring of light opening over the
    sand and a star that winks twice), and the fish is off with a twirl and a hop, glad of it. A
    curious tankmate often comes over to see. Jellies and seahorses let theirs go where they drift.
  - **How often:** while you watch, fish lay a little and often, so a tank of eight lays about one a
    minute.
  - **Coming back:** when a tank's fish have made a good batch since you last looked (about 45
    minutes of what they make when well fed, or its sand is full), it is waiting on the sand when you
    arrive, but for a pearl or two kept back for the happiest of them to lay in the first half-minute.
    Less than that stays with the fish: each that has a pearl ready lays it in turn as you watch, a few
    seconds apart. So every pearl in a tank you have just looked over arrives in front of you, and
    flicking between tanks never scatters stray pearls about them. If you leave before they lay,
    nothing is lost. None of this changes how many pearls fish make.
  - **By the clock, even with the aquarium left open.** Fish make pearls for the time that passes, not
    for the frames the screen draws, so a slow phone makes as many as a fast one. Left open while the
    phone sleeps (or the tab is in the background), the hours still count: on waking, the aquarium
    settles them just as it would if you had closed it and come back, so the batch is on the sand and
    every other tank's dot is lit. (It used to count only a twentieth of a second for any gap, so a
    night asleep on the aquarium made almost nothing.)

  Pearls rest on the strip of sand nearest the glass, in front of every rock, plant and wreck, so
  none is ever hidden. Bigger pearls are worth more.
  - **Each tank's sand holds a stretch of that tank's making** while its fish are well fed: ten hours
    in the Glass Bowl (a whole night), nine in the Reed Tank, seven and a half in the Lily Garden, six
    and a half in the Coral Reef, five and a half in Shipwreck Cove and five in the Moon Palace, whose
    busy fish want tending more often. When it is full its fish stop until you gather what is there,
    and nobody out-earns play by leaving the game open.
  - **Gathering:** tap a pearl, sweep a finger (or the mouse) across the row to gather everything it
    passes over, or press and hold to open a moonlit eddy that draws nearby pearls in. Each pearl in a
    quick run rings a note higher, and the run's total counts up beside your finger.
  - **Seeing them:** pearls float and bob a little above the sand over a breathing shadow, sit in a
    pool of shade and a soft glow in their rarity's colour, stand in a faint moonbeam, send out a ring
    now and then, and a glint runs along the row.
  - **Notifications mean something to gather, and sweeping it clears them.** A dot on a tank's tab
    (and the soft glow around the aquarium button) means pearls you can go and gather. For the tank
    you are looking at, that is only the pearls lying on its sand: gather the last one and its dot
    swells with a glint and shrinks away at once. Any other tank (or every tank, with the aquarium
    closed) also counts what its fish have made and not yet let go, but only once it is a good batch
    (as above), never the pearl or two a fish is always halfway through; the glow turns gold when a
    tank's sand is full. So after you sweep your tanks the glow stays off until there is a proper
    handful again, about 45 minutes for well-fed fish. A fish laying a pearl while you watch lights
    its tank's dot as it lands, and gathering it clears it.
  - **Sweeping a tank clean** (three pearls or more, the last of them gathered) rings a soft run up the
    water's chord, sets glints winking along the sand, and the run's total says "all gathered".

<details>
<summary>Spoilers: what each tank's decor does</summary>

- **Glass Bowl:** tapping the pebbles makes them hop; tapping the glass draws curious fish.
- **Reed Tank:** the air stone bursts and lifts playful fish to the surface; knocking on the log
  flushes out whoever is hiding in it; the snail, crawling along the sand, pulls into its shell.
- **Lily Garden:** pads bob, the frog croaks and hops to another pad, the dragonfly flies off (an
  archerfish will try to knock it down first), moss balls roll, and knocking the arch sends a few
  fish through it.
- **Coral Reef:** the anemone pulls in and its clownfish dive home; the clam snaps shut, but every
  three hours it holds a pearl; the chest opens, and every six hours it spills a few pearls.
- **Shipwreck Cove:** the bell turns every fish to look; portholes light up and draw a crowd; the
  helmet burps a column of bubbles; the chest holds pearls every five hours; the anchor clanks.
- **Moon Palace:** lanterns glow and draw glowing fish; the gate lights and leads a procession
  through it; the dragon blows a ring that playful fish swim through; the sand glows where fish
  graze it. Playing the five geodes left to right lights the whole palace, sets every fish spinning,
  and twice a day leaves a moon pearl.

</details>

### Decorations

The market's **Decor** tab sells twelve decorations, each painted, animated and alive in its own way.
A decoration pleases the fish of the tank it stands in, so they make more pearls: a trinket about 7%
more, a centrepiece about 10% and a grand piece about 14%. Since the bonus scales a tank's whole
output, a piece is worth most in a tank full of fish. Fish love variety: a second copy of the same
piece in one tank pleases them half as much, and a tank's pieces together please a little less than
their sum (its joy J counts as J / (1 + J)), so two trinkets lift a bowl about 13% and a Moon Palace
full of grand pieces about half again.

- **Shown, not told:** the market's Decor tab is pictures and icons. A card has the piece's portrait,
  one to three hearts for how much it pleases fish, a row of icons for what fish do with it (an arched
  door to hide in, a moon to nap in, an eye for gathering round, a sparkle for glowing company, rising
  bubbles to ride, a ledge to rest on, an arch to swim through, a leaf to graze, a ring) and a ripple
  for its tap surprise, an ×N badge for how many you own, and its price. A heart-to-pearl chip and a
  row of dots for each tank's spaces sit on top. The words are all in tips: hover (or tap) an icon,
  the hearts or the picture.
- **Room:** the Glass Bowl holds 2 decorations, the Reed Tank 3, the Lily Garden 4, the Coral Reef 6,
  Shipwreck Cove 8 and the Moon Palace 10.
- **Never hidden:** every decoration is drawn in front of the tank's own decor, never behind it, and
  each is placed by its real outline. A piece slides along the sand from its spot to the nearest place
  where it covers none of the tank's things to touch or swim through (the log, stone and moss balls,
  the clam, chests, anemone and starfish, the helmet, anchor and bell, the dragon, the singing geodes
  and the lantern tops, the lily arch's passage, the palace gate's ring), stays out of the plants
  growing in front, and avoids standing over the rest of the scenery where it can. Tall pieces stand
  at the back and short ones before them, so no piece is lost behind another. In the two grandest
  tanks the pieces stand a little smaller, as befits bigger aquariums, and the palace's singing geodes
  sit closer together, leaving open sand on both sides of the gate. A tap goes to the nearest piece
  under the finger, by its outline.
- **Buying:** buy as many of each as you like. A new piece goes straight into the tank on screen (or
  last visited) if it has room, then the newest tank with room, or the storeroom if every tank is
  full.
- **Moving them:** the aquarium's **Decor** button opens a panel with the tank's spaces as dots, its
  pieces with icon buttons to move one (to any tank with room, each shown with its dots) or put it in
  the storeroom, and the storeroom's pieces with a button to place one here. A piece set down lands
  with a puff of sand, bubbles and a little chime.
- **Playing:** tap a decoration and it does something, with its own sound in the water's key.

| Decoration | Tier | Price | What fish do | When you tap it |
| --- | --- | --- | --- | --- |
| Teacup Nook | Trinket | 240 | Sleepy fish nap in the cup | It rocks and puffs out tea-coloured fizz |
| Snow Globe | Trinket | 280 | Curious fish gather to peer in | A flurry swirls inside, with tinkling glass |
| Mushroom Cottage | Trinket | 320 | Shy fish hide inside | The door swings open, lamplight spills out, and anyone hiding darts out |
| Jelly Lantern | Trinket | 360 | Fish that glow keep it company | It pulses bright and bobs up on its tether |
| Medieval Knight | Centrepiece | 980 | Shy fish shelter behind the shield | The visor lifts in a gust of bubbles and the sword rises in salute |
| Bubble Volcano | Centrepiece | 1,080 | Playful fish ride its bubbles; it puffs on its own now and then | It erupts, glowing, and lifts every fish nearby |
| Tin Rocket | Centrepiece | 1,160 | Curious fish peek in at the portholes | A countdown, a roaring blast of bubbles, fish scatter and creep back |
| Windmill | Centrepiece | 1,240 | Playful fish ride the bubbles that turn its sails | The sails whirl |
| Castle Keep | Grand | 3,400 | Fish swim in through the gate and out the other side; shy ones hide in a tower | The portcullis rises, pennants fly, and a little parade swims through |
| Lighthouse | Grand | 3,800 | Fish that glow gather in the beam sweeping through the water | The lamp flares, the foghorn sounds, and every fish turns to look |
| Carousel | Grand | 4,200 | Fish circle it, and seahorses love it | It spins up to a music-box waltz and the fish around it twirl |
| Sleeping Stone Giant | Grand | 4,600 | Shy fish hide behind it, foragers graze its moss; it breathes slow bubbles | It opens its eyes, yawns, and blows a ring for playful fish to chase |

Prices follow what a piece can earn, tuned in the same career simulation as the rest of the economy,
with a player who buys whichever piece would pay for itself soonest (within about six days) in
whichever tank. A trinket pays for itself in about three days in a happy beginner's bowl, so one is a
sensible first purchase alongside a Tier I upgrade; centrepieces suit the middle tanks, and the grand
pieces a grand tank full of fish, where the first of them pays back in about a week.

## Shimmer and breeding

### Shimmering fish

Every species has a **shimmer form**: the same fish in brilliant colours, with a glitter that catches
the light. Commons and Rares have one, Epics two, and Legendary and Extreme fish three (the last of
them, Prismatic, a rainbow sheen). The Red-Headed Mermaid has her own: Pearl, Abyssal and Prismatic
tails. A shimmering fish is worth many times as much (×15 for a common, ×10 rare, ×6 or ×8 epic,
×3 to ×4.5 legendary and extreme: a shimmering Common or Rare sells for more than an ordinary fish
one rarity up, an Epic nearly what an ordinary Legendary does, and Legendary and Extreme stay lower because a shimmering pair of
those already breeds young worth far more than their Moonlily), makes half as much again in Moonpearls
in a tank (×1.5, ×1.65 for a second form, ×1.8 for a third, on top of what its price adds), and its catch card says so with a rainbow pill and a card edged in
moving light. Shimmering fish are starred when kept, so "Sell all unstarred" leaves them alone. The
journal shows every form you have found, and keeps the rest a secret.

**Genes.** Each fish carries two shimmer alleles, one from each parent: 0 is ordinary, 1 to 3 are the
species' forms. A fish shimmers only when both its alleles are shimmer alleles (the lower form shows,
so a Prismatic needs two Prismatic alleles). A fish with one is a **carrier**: it looks ordinary, but
about half of carriers show a faint shimmer in their scales (its card says "Faint shimmer"), and the
young of a shimmering fish are always known carriers ("Carries the shimmer"). Its size is a gene too:
a young one's size falls near its parents', now and then a little beyond.

**The odds.** In the wild a shimmer allele is rare (7% of commons carry one, 3.5% of legendaries,
3% of extremes), so a wild shimmering fish is a once-in-a-long-while thing: about 1 in 260 commons and
1 in 1,130 legendaries. Breeding beats the wild, but only just, unless you know your fish: a pair
picked at random brings a shimmering legendary about 1 in 650 births, while two carriers bring one a
quarter of the time.

### Moonlilies and breeding

Two fish of a kind who grow closest of all become mates. The first time you see a mated pair together
(newly mated, or mated before breeding came), a note at the top of the tank says what they could do,
and "Show me" opens their card.

- **The Moonlily** is a pale, glowing lily bought in the market's **Decor** tab (2,500 Moonpearls) or
  given by the daily tides. Plant one from a mated fish's card: the pair must share a tank, and the
  aquariums need room for a young one.
- **It blooms for six hours** on the sand beside them. The pair keep close to it, circling it and
  trailing hearts. It always stands on clear sand: if a decoration now stands where it was planted
  (one placed since, or the same tank laid out afresh on a friend's screen), the lily stands on the
  nearest clear sand beside it, and lilies and decorations are drawn nearest last, so a lily is never
  painted over a decoration nor lost behind one. The card shows how far it has opened and how it is going (Uncertain, Hopeful,
  Looking promising, Looking very promising).
- **Whose lily is it?** Tap a Moonlily and a thread of pollen-light drifts from it to each of its
  pair. A soft lilac ring glows round them, they come over to it, and a word above the lily names them
  with its time to go and how it is going ("Blooming for the Koi pair · 3h 0m to go · Hopeful").
  Tap it again while the thread shows to open their card. Choosing one of the pair shows the thread
  too, more quietly.
- **Whether it brings new life** depends on how happy the pair were when it was planted (30%) and
  while it bloomed (70%), counted exactly from their tank's meals, friends and mates, and on chance:
  from 25% for a hungry, lonely pair up to 95% for a well-fed pair among friends and decorations. The happiest pairs
  (70% happiness or more) have a 15% chance of twins.
- **The hatching.** When it closes while you watch, the lily glows, a seed-pearl of light rises out of
  it, trembles and cracks, and the young one's card opens: a moonlit card that begins with the
  seed-pearl hatching in a burst of light and petals, with a **Bred** pill, its generation, how its
  size compares with its parents and what it carries. Keep it (it swims out of the lily, small, and
  grows to size while its parents come to see it), sell it, or release it. If the aquariums are full,
  "Decide later" leaves it waiting, and a button in the aquarium's header brings its card back. A bloom
  that brought nothing wilts, its petals drifting down.
- **While you are away** the lily keeps blooming. When one closes, a note tells you, and the aquarium
  button glows lilac until you have seen it.
- A young one is the same species as its parents, worth what its rarity, shimmer, weight and length
  make it, and can be bred in turn: its card names its generation.

## The daily tides

Each day you fish, a tide comes in with a gift. It comes in with the day's first catch, once you sell,
keep or release that fish, so the round is a fishing streak rather than a visiting one. Seven days of
fishing in a row make a full round, each day's gift grander than the last; a day without a catch and
the round begins again. Pearls grow with the finest water you have reached, so the gift keeps pace
with the game.

| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Moonpearls (Mistwillow) | 100 | 200 | 350 | 500 | 650 | 800 | 1,200 |
| And | | | 5 Glow Worms | a Moonlily | 5 Moon Shrimp | | 2 Moonlilies |

The tide's card is a page from a night-sky almanac in a gilded frame. The tides follow the moon, so the
round is a moon waxing over seven nights: the first a thin crescent, the seventh full. Above the sea
the moon shows the nights gathered so far, a lighthouse sweeps its beam on a far rock, stars twinkle
and now and then fall, and the tide at the foot of the picture stands higher each night. Under a foil
title and a ribbon with the day and the run, the seven moons stand along the arc of the sky (numbered
I to VII, each with its gift), joined by a gold path as far as the nights gathered, and tonight's gift
lies washed up on a moonlit beach, painted as the game paints it: a heap of glinting Moonpearls, the
market's own bait, the aquarium's Moonlily opening and closing. The beach is drawn live: fine sand and
pebbles, the sea's edge lapping with a line of foam, glints in the wet sand. Gathering the tide sends a
wave running up out of the sea over the gifts (clear water with light moving in it, a churning crest of
foam throwing spray, bubbles); the gifts lift and sway in it and go with it as it draws back (the
pearls fly to your purse), leaving a lace of foam and wet, shining sand. The gold path then draws on to
tonight's moon, which flares alight, the moon in the sky waxes with a ring of light, and the page turns
to tomorrow's tide and the time until it comes. On the seventh night the moon turns full and
wears a slowly turning corona.

Pearls scale by the finest water reached: ×1.15 at Lanternfen, ×1.68 Coralspire, ×1.83 Frostveil,
×2.44 Dragonmere and ×2.86 Sirensong (a full round there brings about 10,900 Moonpearls, 10 bait and
three Moonlilies). The tide's card opens once a day, as the day's first catch card closes, never as the
game opens. Until then the scrapbook's Daily Tides page says the day's tide comes in with your first
catch. The card waits for a calm moment (the line in, no menu open, no note on screen, no tap a moment
ago, though the tap that answered the catch card doesn't count), so it never comes up over a cast or
under a finger on its way to the water, and a tap outside it does not close it. If you cast again
before it opens, it waits until your line is back in. A badge earned with that catch shows after the
card closes. On a new angler's first catch it follows the note pointing at the aquarium. Only "Gather the tide" gives the gift (closing the card during the wave keeps it). If the
card is closed without gathering, a note under the wheel says the tide is waiting in the Scrapbook until
midnight, and the card comes back once more after the next catch. The scrapbook's first page, **Daily Tides**, shows the round at any time: what came
in, what is coming, when the next tide arrives, your run and best run, and the tide badges. While a
tide waits, the scrapbook's button glows sea-blue. A day is your own calendar day.

### One card on arriving

Opening the game shows one card at most: the first of the welcome (for a new angler), what's new,
**Something ancient stirs** (Emberfern's word), a tournament's results, or the week's card. Closing it
opens nothing else. A card that has to wait shows the next time you arrive, its button glowing
meanwhile (the week's card behind the event medallion). Coming back to the game after a quarter of an
hour or more away counts as arriving again; a quicker return shows nothing. A tournament's results
that arrive while you play are news of the moment, and come at the next calm moment whatever came
before. If the week's card has to wait while a cup closes, the close is said in a message instead.

## Weekly events

Every week brings something different, the same for every angler at once: a festival fish that comes
for a week a year, a market that pays double for certain fish, a tournament against everyone playing,
tasks with gifts, a lucky streak, a sale. A week runs from Monday 00:00 UTC to the next Monday, so a
tournament closes for the whole world at the same moment. When it ends, its fish, prices and prizes go
with it.

### What a week can bring

| Part | What it does | For example |
| --- | --- | --- |
| **A visiting fish** | A fish turns up at one water, a few or all of them, as a share of the bites there (bait raises it as bait raises its rarity) | The Candy Basslet at Christmas; sea turtles in Ocean Week; penguins at Sirensong in February |
| **The market pays more** | Chosen kinds, fish from one water, a rarity and up, or shimmering fish sell for ×1.5 to ×3 | The Feast of the Seven Fishes: ×2 for cod, eel, sardine and four more |
| **A tournament** | Everyone's single best fish of the week that fits the cup: the heaviest (kg), the longest (cm) or the biggest for its kind (how far up its own size range, 0 to 100, so any fish can win) | The Christmas Cod, the Longest Koi, the Winter Grand |
| **Tasks** | Three or four things to do, each with a gift, and often a gift for doing them all | Catch 7 fish for the feast; feed your fish 7 times; send a friend a gift |
| **A lucky streak** | More experience, more shimmering fish, bigger fish, a rarity biting more often, or Moonlilies blooming more readily | Experience ×1.5 at New Year; shimmering fish ×2 at the solstice |
| **A sale** | The market takes a share off bait, decorations, Moonlilies, gear, stickers or aquariums | Decorations −25% in Snow Globe Week |

A part can run on some days only (the weekend, say), and the cards and pages say so.

### The year's calendar

The calendar lives in `js/events-data.js` as plain data, written by hand rather than generated, so
each week has a name, a look and a reason. Sixteen **holidays** are tied to their dates and take
whichever week their date falls in that year; when two land in the same week, the first listed keeps
it and the other moves on a week. Every other week is the entry for its week number (1 to 53).

| Holiday | When | Event | What makes it |
| --- | --- | --- | --- |
| New Year's Day | 1 Jan | First Light | The Bluefin Tuna; experience ×1.5; the First Tuna (Major cup); the First Light avatar |
| | 21 Jan | The Winter Grand | A Grand Tournament for any fish (biggest for its kind); Winter Laurels for the podium |
| Lunar New Year | its date each year | The Lantern Festival | The Ranchu; ×2 for goldfish, koi and carp; the Longest Koi; the Lantern Ranchu avatar |
| Valentine's Day | 14 Feb | Sweethearts' Tide | The Kissing Gourami; a lucky streak; a sale; the Sweethearts avatar |
| | 12 Mar | The Spring Grand | A Grand Tournament; Spring Laurels; a bait sale |
| Cherry blossom | 3 Apr | Blossom Week | The Cherry Salmon; ×2 for river fish; the Longest Cherry Salmon; the Blossom Masu avatar |
| Easter | its date each year | The Egg Hunt Tide | A lucky streak, a sale and a premium |
| World Oceans Day | 8 Jun | Ocean Week | Sea turtles; two premiums; a cup |
| Midsummer | 21 Jun | Midsummer Sun | The Mahi-mahi; a lucky streak; the Midsummer Dorado (Major cup and avatar) |
| | 15 Jul | The Summer Grand | A Grand Tournament; Summer Laurels |
| Harvest moon | 18 Sep | The Harvest Moon | The Moonfish; a premium; a lucky streak; the Harvest Moon avatar |
| | 25 Sep | The Autumn Grand | A Grand Tournament; Autumn Laurels |
| Autumn | 8 Oct | The Salmon Run | The Sockeye; ×2 for salmon and trout; the Heaviest Sockeye |
| Halloween | 31 Oct | Hallowtide | The Barreleye; ×2 for the strange ones of the deep; the Anglerfish Lantern (Major cup); the Hallow Lantern avatar |
| Winter solstice | 13 Dec | Winter Lights | The Aurora Trout; shimmering fish ×2; the Longest Aurora Trout |
| Christmas | 25 Dec | Yuletide Lights | The Candy Basslet; the Feast of the Seven Fishes (×2); the Christmas Cod (Major cup); the Yuletide Wreath avatar |

The weeks between follow the seasons: the Frost Fair, the Ice-Hole Derby, Aurora Nights and the
Penguin Parade in winter; Snowmelt Streams, Frogsong Marsh, the Coral Spawning, the Koi Gala and the
Mayfly Hatch in spring; Dragon Boats, the Reef Rally, the Flying Fish Regatta, Dolphin Days, the Manta
Migration and the Perseids in summer; Leaf Fall, the Great Sturgeon Hunt, Eel Season, Bonfire Night and
the Hunter's Moon in autumn; then First Frost, Advent Lights, the Frozen Lake Derby, Snow Globe Week,
Holly and Ice and the Old Year's Last Light. `Tidesong.events(12)` in the console lists the coming weeks.

### Festival fish

Nine fish live in no water of their own and come only with their festival, one week a year: the
Bluefin Tuna (New Year), Ranchu (Lunar New Year), Kissing Gourami (Valentine's), Cherry Salmon (Blossom
Week), Mahi-mahi (Midsummer), Sockeye (the Salmon Run), Barreleye (Hallowtide), Aurora Trout (Winter
Lights) and Candy Basslet (Christmas). Each is painted like any other fish, swims in the aquarium with
its own temperament, and can be bred there, so a festival fish kept is a festival fish for good. The
journal gives them a page of their own ("Festival"), each with the festival it comes with; they are
not counted in the journal's total, the badges or the leaderboards, so nobody is held back by a week
they missed. A festival fish's catch card says when it comes round again.

### Tournaments

A tournament ("cup") takes your best fish of the week that fits it. Every catch that beats your entry
replaces it (a toast says so), and signed-in anglers send it to the cloud, where everyone's entries
make the standings. The Lodge's Events page shows the top ten, how many have entered and your place.

| Cup | 1st | 2nd | 3rd | Everyone who enters |
| --- | --- | --- | --- | --- |
| Weekly cup | 3,000 Moonpearls and a Moonlily | 2,000 Moonpearls and 5 Moon Shrimp | 1,200 Moonpearls and 10 Glow Worms | 5 Glow Worms |
| Major cup | 6,000, 2 Moonlilies and the Champion's Cup avatar | 4,000, a Moonlily and the Silver Cup | 2,500, 3 Ember Roe and the Bronze Cup | 300 Moonpearls and 5 Glow Worms |
| Grand Tournament | 12,000, 3 Moonlilies, the Champion's Cup and the season's Laurels | 8,000, 2 Moonlilies, the Silver Cup and the Laurels | 5,000, a Moonlily, the Bronze Cup and the Laurels | 600 Moonpearls and 5 Moon Shrimp |

Only Major cups and the Grand Tournament give avatars; a Weekly cup's prizes are Moonpearls, a Moonlily
and bait.

**When a cup closes.** The moment it closes, the game says so, and when your result will arrive. At
the end of a week, the new week's card carries it as a line ("The Longest Aurora Trout has closed! Your
place and prizes arrive in about 2 minutes"); a cup that closes mid-week brings a message (tap it for
the Lodge). The Lodge's Events page says the same under last week. Two minutes after the close, the
game reads the final standings, gives the prizes and shows a results card with the podium, your place
and what you have won. It reads them right on time while you play, and as soon as you come back if
the game was away. Those two minutes let the last entries in: a best caught in a cup's last seconds,
still waiting on the 21-second spacing between sends, goes up in that time and counts. Signed out,
the message asks you to sign in, and signing in reads your result.

Whether you entered is the cloud's to say, not the device's: a phone whose save hadn't yet caught up
with the device that sent the entry would otherwise think it was never sent. So, signed in, the game
asks the cloud for your entry, and a result already put down as "not entered in the cloud" is looked
at again once a session (if the entry is there, the results card and prizes follow).

If the standings can't be read (offline, say), the game tries again every half a minute, and the
Lodge says it keeps trying. After three failures in a row it files a problem report ("tournament
results", with the cup and which step failed), so a lasting failure shows up in
[Problem reports](#problem-reports) instead of passing unseen.

Tournament prizes are the same for everyone; task gifts grow with the finest water you have reached,
as the daily tides do. Taking part needs a sign-in (without one, your best still counts for your tasks,
and the toast says how to enter).

**The referee.** Each angler's game writes its own entry, so the cloud's rules can check an entry's
shape but not that its fish was ever caught. A referee looks over last week's, this week's and next
week's cups every hour, and every quarter of an hour from two hours before a cup closes until an hour
after, when the final standings are read (with the notifications: `notifier/referee.mjs`,
`notifier/chores.mjs`), using the game's
own calendar and fish (it loads `js/data.js`, `js/events-data.js` and `js/events.js` as they are):

- **Taken off:** an entry no fish caught in that cup could make: a kind the cup isn't for, a fish
  bigger than its kind ever grows, a figure that isn't the fish's own, a shimmer form its kind doesn't
  have, or one sent long before the cup began or after it ended (15 hours' grace for a device clock
  that is out). Nothing the game makes can fail these: its tests roll every size every fish can be, in
  every cup of the year, and none is ever judged impossible. The entry is kept with the reason, and the
  angler can't enter that cup again.
- **Marked for a look, and left standing:** an entry the angler's own save doesn't bear out (a save
  written well after it without that fish in that cup), or one made with no more of its kind caught
  than the referee saw before it. A genuine angler can now and then look like this (choosing the other
  device's save throws a catch away), so these are never taken off by the referee.
- **Left as they are:** every entry made before the referee first looked, whatever it says (it notes
  what it would have said, `would`). The exception is a cup that hasn't begun, which nothing caught yet
  can be in.

Its judgements are kept privately with each cup, `cups/{week}-{n}/x/{uid}` (`st`: `ok`, `flag`,
`struck` or `old`, and `why`), readable only in the Firebase console. There, in Firestore › cups › the
cup › x › the angler, adding a field `back` (boolean, true) to a struck one puts the entry back on the
next run and the referee never takes that angler off that cup again; `strike` (true) on any other takes
it off. The job's log, which is public, gives counts only. The rules in `firestore.rules` keep the
judgements private and stop a struck angler entering that cup again (publish them as in
[Setting it up, once](#notifications)). A determined cheat who edits their save with care, slowly,
can still pass: for that, the catch itself would have to be rolled by a server.

**Event avatars.** Fifteen avatars can be had only this way: the Champion's, Silver and Bronze Cups
(gold, silver and bronze rims), four seasons of Laurels from the Grand Tournaments, and eight festival
avatars (rose-gold rims) for doing every task of their festival: the Yuletide Wreath, First Light, the
Lantern Ranchu, Sweethearts, the Blossom Masu, the Midsummer Dorado, the Harvest Moon and the Hallow
Lantern. They have their own section in Your angler; tapping a locked one says when it next comes round.

### Where you see it

- **The week's card.** The first time you arrive in a new week with no other card to show (see
  [One card on arriving](#one-card-on-arriving)), the week arrives in its own card once the game is calm. Its colours and weather match the
  event (snow, lanterns, petals, embers, fireworks, aurora and more), the ribbon drops in, the title
  letters in, and each part of the week follows with its fish drawn in. "Let's fish!" closes it; "See
  it in the Lodge" goes to the details. A holiday's card has a brighter, gilded edge. When a
  tournament you entered has finished, its results card comes first and the week's card waits for your
  next arrival; while its results are still on the way, the week's card says when they'll arrive, and
  the results card follows when they do.
- **The medallion.** A small medallion under the helm wears the week's emblem and its time left (it
  turns warm in the last two days). It glows when there is news: a new week, results, or tasks done
  since you last looked. Tapping it opens the Lodge's Events page.
- **The Lodge's Events page.** The Anglers' Lodge has an Events tab between Friends and Leaderboards:
  the week's banner with its weather and countdown; the tasks with their progress and gifts; each
  tournament with its rules, your best, the standings and the prizes; anything else on this week; the
  next four weeks, with their parts and any festival fish as a silhouette to look forward to; last
  week's results; and how many event avatars you have.
- **In play.** The market's sell buttons carry a ×2 (or ×1.5) tag in the event's colour on fish it pays
  more for, and sale prices are struck through with the discount on the button's corner. Finishing a
  task brings a toast with its gift when you are back at the water, and your purse glints as the gift arrives.

### Adding events

`js/events-data.js` explains its format at the top. To add a week, write another entry with the same
`w` (week number) as an existing one, and the two take turns year by year; to add a holiday, give it
`on: { md: [month, day] }` (or `'easter'`, `'lunar'`). A festival fish is an entry in `FEST_FISH` with
its art in `js/fish-art2.js`. `Tidesong.event('yule')` brings any entry on now to try it.

**Setting it up in Firebase:** publish the updated `firestore.rules` (Firestore → Rules, paste,
**Publish**). They add `cups/{week}-{n}/e/{uid}`: anyone may read the standings; only you may write your
own entry, at most every 20 seconds, with its shape checked. Firestore's automatic single-field indexes
cover the standings, so nothing else is needed.

## Badges and the scrapbook

![The scrapbook's On the Line page, with earned medals and pencilled-in ones still to earn, and the Master Angler badge up close](docs/screenshots/scrapbook.jpg)

The ribbon medal on the wheel (top right) opens the scrapbook: 185 badges on ten pages (Daily Tides,
First Casts, On the Line, Field Journal, Driftwood Market, Tackle Box, The Aquarium, Friends & Mates,
Seasons and Secrets). The eight for perfect catches stay out of the book until you own an Heirloom
piece. Earned badges are stuck onto the page as medals. The rest are pencilled in, with progress for
the counting ones ("37 / 50"). Tap a badge to admire it up close. It sways gently, tilts toward your
finger or pointer with light sliding across it, and spins when tapped. The page also shows when it was
earned, how far there is to go, and the rest of its ladder.

Every badge has a grade, shown by its rim, that says roughly when it comes:

| Grade | Medal | When it usually comes | Badges |
| --- | --- | --- | --- |
| Bronze | A plain bronze coin | The first day | 35 |
| Silver | A beaded silver rim | The first week | 45 |
| Gold | A scalloped gold rosette with ribbons | A few weeks in | 46 |
| Pearl | A rosette studded with pearls | A season of fishing | 35 |
| Moon | A moon medal on a star of light | Mastery | 19 |

**Pacing.** The thresholds come from the economy simulation: 60 days of play for a casual (30 minutes
a day), steady (an hour) and focused (two hours) player, with the simulated fishing pace halved to
match real play (about 80 catches an hour). A new player earns about ten bronze badges in their first
session. The catch ladder runs 10, 25, 50, 100, 250, 500, 1,000, 2,500 and 5,000. A hundred fish take
an hour or two; a thousand take two to four weeks of regular play; five thousand take months. The other
ladders work the same way: fish sold, Moonpearls earned, pearls gathered from the tanks (100 up to
250,000), meals, treasures, levels, days by the water and couples of mates. A meal counts when the fish
are hungry again (a tank's fish stay full for 15 minutes), so the meals ladder follows days of looking
after the tanks, not taps on Feed.

**The moment.** A new badge drops in at the top of the screen with its medal spinning into place and a
chime that grows richer with the grade. Tap it to open the scrapbook at that badge. Badges wait while a
fish is on the line. Several at once come one after another, and a crowd is gathered into one note. A
glow around the scrapbook button and a dot on the page tabs mark new badges until you have seen them.
The first time you see a new badge it is placed into the book: lowered onto its spot from above with a
long shadow, pressed down with a ring and a puff of glitter and a little chime, and its "New" tag set
beside it, one after another when there are several.

**Saves from before the scrapbook** are credited quietly on first load, with one note ("Your scrapbook
is ready: 61 badges from your adventures so far"). Credit comes from everything the save already shows:
catches, species, sales, pearls, gear, tanks, levels, today's mates and best friends, and treasures
opened. Waters fished are worked out from species that live in only one water. Things an old save never
recorded (fish lost, meals served, streaks, trophy and tiddler sizes, days played) start counting from then.

<details>
<summary>Every badge (spoilers, except the secrets)</summary>

**Daily Tides** (8)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Turn of the Tide | Bronze | Gather your first daily tide. |
| Three Tides Running | Bronze | Gather the tide 3 days in a row. |
| Spring Tide | Silver | Gather a full round: the tide seven days in a row. |
| Fortnight of Tides | Gold | Gather the tide 14 days in a row. |
| Tide Keeper | Pearl | Gather the tide 30 days in a row. |
| Moon Calendar | Silver | Gather 30 daily tides. |
| Tidewatcher | Gold | Gather 100 daily tides. |
| A Year of Tides | Moon | Gather 365 daily tides. |

**First Casts** (12)

| Badge | Grade | To earn it |
| --- | --- | --- |
| First Catch | Bronze | Land your very first fish. |
| The One That Got Away | Bronze | Lose a fish off the hook. It happens to every angler. |
| Something Blue | Bronze | Catch your first Rare fish. |
| A Home in Glass | Bronze | Keep a fish in your aquarium. |
| Open for Business | Bronze | Sell a fish at the Driftwood Market. |
| Catch and Release | Bronze | Let a fish go back to the water. |
| Something Tasty | Bronze | Buy a pack of bait at the market. |
| Fresh Tackle | Bronze | Buy your first piece of new gear. |
| Dinner Bell | Bronze | Feed the fish in your aquarium. |
| Pearl on the Sand | Bronze | Gather a Moonpearl your fish left on the sand. |
| New Horizons | Bronze | Catch a fish in a second water. |
| Finding Your Feet | Bronze | Reach level 5. |

**On the Line** (17)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Nibbles | Bronze | Catch 10 fish. |
| Getting the Hang of It | Bronze | Catch 25 fish. |
| Steady Hands | Bronze | Catch 50 fish. |
| Century | Silver | Catch 100 fish. |
| Old Hand | Silver | Catch 250 fish. |
| Seasoned Angler | Gold | Catch 500 fish. |
| A Thousand Tides | Gold | Catch 1,000 fish. |
| Master Angler | Pearl | Catch 2,500 fish. |
| Tidesong Legend | Moon | Catch 5,000 fish. |
| Flawless | Silver | Land a fish without it slipping out of your band (a flicker at the edge is forgiven). |
| By a Whisker | Silver | Land a fish when the reel was a hair from letting it go. |
| Trophy Catch | Silver | Land a fish at the very top of its size range. |
| Trophy Wall | Gold | Land 25 trophy-sized fish. |
| Tiddler | Bronze | Land a fish at the very bottom of its size range (as rare as a trophy). |
| Small Fry Society | Silver | Land 25 of the tiniest fish. |
| On a Roll | Silver | Land 10 fish in a row without one getting away. |
| Steady as a Rock | Gold | Land 50 fish in a row without one getting away. |
| Unbreakable | Pearl | Land 200 fish in a row without one getting away. |
| Untouchable | Pearl | Land a Legendary or Extreme fish without it slipping out of your band (a flicker at the edge is forgiven). |

Under **Perfect catches** on the same page (8), shown once you own an Heirloom piece:

| Badge | Grade | To earn it |
| --- | --- | --- |
| Quick Draw | Gold | Snatch a fish out of the water the instant it bites. |
| Lightning Hands | Gold | Make 25 perfect catches. |
| Faster Than the Fish | Pearl | Make 100 perfect catches. |
| The Snap | Moon | Make 500 perfect catches. |
| In the Zone | Gold | Make 5 perfect catches in a row. |
| Unflinching | Pearl | Make 15 perfect catches in a row. |
| Blink and You Miss It | Pearl | Make a perfect catch of an Epic fish. |
| Faster Than Legend | Moon | Make a perfect catch of a Legendary or Extreme fish. |

**Field Journal** (24)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Purple Patch | Silver | Catch your first Epic fish. |
| Stuff of Legend | Gold | Catch your first Legendary fish. |
| Here Be Dragons | Pearl | Catch an Extreme fish. |
| Blue Ribbon | Silver | Catch 100 Rare fish. |
| Epic Haul | Gold | Catch 50 Epic fish. |
| Living Legend | Pearl | Catch 10 Legendary fish. |
| Dragon Tamer | Moon | Catch 5 Extreme fish. |
| Field Notes | Bronze | Discover 10 species. |
| Naturalist | Silver | Discover 25 species. |
| Ichthyologist | Gold | Discover 40 species. |
| Fifty-Eight and Counting | Pearl | Discover 58 species. |
| Marine Biologist | Pearl | Discover 100 species. |
| Every Fish in the Sea | Moon | Discover 150 species: every fish of the six waters. |
| Five Waters | Silver | Catch a fish in five different waters. |
| Every Water | Gold | Catch a fish in six different waters. |
| Mistwillow Journal | Silver | Discover every species that lives in Mistwillow Pond. |
| Lanternfen Journal | Gold | Discover every species that lives in Lanternfen Marsh. |
| Coralspire Journal | Gold | Discover every species that lives in Coralspire Lagoon. |
| Frostveil Journal | Gold | Discover every species that lives in Frostveil Fjord. |
| Dragonmere Journal | Pearl | Discover every species that lives in Dragonmere Sanctum. |
| Sirensong Journal | Moon | Discover every species that lives in Sirensong Cove. |
| Wild Shimmer | Pearl | Catch a shimmering fish in the wild. |
| Shimmer Collector | Pearl | Find 5 shimmer forms, caught or raised. |
| Kaleidoscope | Moon | Find 20 shimmer forms, caught or raised. |

**Driftwood Market** (18)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Fresh off the Boat | Bronze | Sell 10 fish. |
| Market Regular | Bronze | Sell 25 fish. |
| Fishmonger | Silver | Sell 50 fish. |
| Dockside Merchant | Silver | Sell 100 fish. |
| Harbour Trader | Gold | Sell 250 fish. |
| Tycoon of the Tides | Gold | Sell 500 fish. |
| Merchant Prince | Pearl | Sell 1,000 fish. |
| Fish Baron | Moon | Sell 2,500 fish. |
| Pocket Money | Bronze | Earn 1,000 Moonpearls selling fish. |
| Full Purse | Silver | Earn 10,000 Moonpearls selling fish. |
| Pearl Hoard | Gold | Earn 50,000 Moonpearls selling fish. |
| Treasury | Pearl | Earn 250,000 Moonpearls selling fish. |
| Moonpearl Millionaire | Moon | Earn 1,000,000 Moonpearls selling fish. |
| Clearance Sale | Silver | Sell 10 fish at once from your aquarium. |
| Big Ticket | Gold | Sell a single fish for 1,000 Moonpearls or more. |
| Crown Jewel | Pearl | Sell a single fish for 5,000 Moonpearls or more. |
| Kind Heart | Bronze | Release 10 fish. |
| Gentle Soul | Silver | Release 100 fish. |

**Tackle Box** (18)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Tinkerer | Silver | Own 5 pieces of new gear. |
| Well Equipped | Gold | Own 15 pieces of new gear. |
| Tackle Collector | Pearl | Own 40 pieces of new gear. |
| Every Last Lure | Moon | Own every rod, bobber and line in the market. |
| Dressed to Match | Silver | Fish with a rod, bobber and line all from one collection, beyond the starter kit. |
| Top of the Line | Gold | Own a Tier V (or finer) rod, bobber and line. |
| Family Heirloom | Gold | Own an Heirloom. |
| Treasured Set | Moon | Own an Heirloom III rod, bobber and line. |
| Bait Sampler | Silver | Buy all three kinds of bait. |
| Baited Breath | Silver | Catch 25 fish on bait. |
| Bait Whisperer | Gold | Catch 250 fish on bait. |
| Classic Collection | Gold | Own every rod, bobber and line in the Classic collection. |
| Bakery Collection | Pearl | Own every rod, bobber and line in the Bakery collection. |
| Mountain Collection | Pearl | Own every rod, bobber and line in the Mountain collection. |
| Beach Collection | Pearl | Own every rod, bobber and line in the Beach collection. |
| Critters Collection | Pearl | Own every rod, bobber and line in the Critters collection. |
| Blossom Collection | Pearl | Own every rod, bobber and line in the Blossom collection. |
| Cosmic Collection | Moon | Own every rod, bobber and line in the Cosmic collection. |

**The Aquarium** (26)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Full Bowl | Bronze | Fill an aquarium to the brim. |
| Moving Up | Bronze | Buy your second aquarium. |
| Aquarist | Silver | Own 4 aquariums. |
| Grand Aquarist | Gold | Own all 6 aquariums. |
| Full House | Pearl | Fill all 6 aquariums at once. |
| Home Comforts | Bronze | Set a decoration in one of your aquariums. |
| Interior Designer | Silver | Have 10 decorations standing in your aquariums. |
| Curator | Gold | Own one of every decoration in the market (12). |
| Palace Gardens | Pearl | Fill the Moon Palace with decorations. |
| Feeding Time | Silver | Feed your fish 10 times. |
| Flake Flinger | Silver | Feed your fish 25 times. |
| Head Chef | Gold | Feed your fish 50 times. |
| Banquet Host | Gold | Feed your fish 100 times. |
| Never a Hungry Fin | Pearl | Feed your fish 250 times. |
| Pearl Gatherer | Bronze | Gather 100 Moonpearls from your aquariums. |
| Pocketful of Pearls | Bronze | Gather 250 Moonpearls from your aquariums. |
| String of Pearls | Silver | Gather 500 Moonpearls from your aquariums. |
| Pearl Diver | Silver | Gather 1,000 Moonpearls from your aquariums. |
| Oyster Keeper | Silver | Gather 2,500 Moonpearls from your aquariums. |
| Moonlit Sands | Gold | Gather 10,000 Moonpearls from your aquariums. |
| Pearl Tide | Pearl | Gather 50,000 Moonpearls from your aquariums. |
| Sea of Pearls | Moon | Gather 250,000 Moonpearls from your aquariums. |
| Treasure Hunter | Silver | Open a treasure in one of your aquariums. |
| Finders Keepers | Gold | Open 10 aquarium treasures. |
| Treasure Trove | Pearl | Open 50 aquarium treasures. |
| Treasure Map | Gold | Find all four kinds of aquarium treasure. |

**Friends & Mates** (25)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Best Fishes | Silver | Two of your fish become best friends. |
| Circle of Friends | Gold | 10 pairs of fish become best friends. |
| Love in the Water | Silver | Two fish of a kind become mates. |
| Paired Up | Silver | 3 couples of fish become mates. |
| Matchmaker | Gold | 10 couples of fish become mates. |
| Grand Matchmaker | Pearl | 25 couples of fish become mates. |
| Peacemaker | Silver | Settle two ruffled fish by giving them a little space. |
| Open House | Bronze | Open your aquarium to visitors. |
| Fishing Buddies | Bronze | Add a friend while visiting their aquarium. |
| Bearing Gifts | Bronze | Give a friend a gift when you visit. |
| Stuck on You | Bronze | Stick a sticker a friend gave you on your glass. |
| Good Neighbour | Silver | Feed a friend's fish while you visit. |
| Rare Romance | Gold | Two Epic (or rarer) fish become mates. |
| Legendary Love | Pearl | Two Legendary (or rarer) fish become mates. |
| Dragons’ Dance | Moon | Two Extreme fish become mates. |
| First Bloom | Silver | Plant a Moonlily beside a mated pair. |
| First Hatchling | Silver | Raise your first young one from a Moonlily. |
| Proud Parents | Gold | Raise 10 young ones from Moonlilies. |
| Family Tree | Pearl | Raise 50 young ones from Moonlilies. |
| Double Delight | Gold | A Moonlily brings twins. |
| Three Generations | Gold | Raise a young one whose parents were raised in your aquarium, from parents raised there too. |
| Epic Lineage | Gold | Raise an Epic (or rarer) young one. |
| Legendary Lineage | Pearl | Raise a Legendary (or rarer) young one. |
| Something Shiny | Pearl | Raise a young one that shimmers. |
| Dazzling Legacy | Moon | Raise a shimmering Legendary or Extreme young one. |

**Seasons** (11)

| Badge | Grade | To earn it |
| --- | --- | --- |
| Apprentice | Silver | Reach level 10. |
| Journeyman | Silver | Reach level 20. |
| Expert Angler | Gold | Reach level 30. |
| Veteran of the Waters | Gold | Reach level 40. |
| Master of the Waters | Pearl | Reach level 50. |
| Tidesinger | Moon | Reach level 60, the highest there is. |
| Coming Back for More | Silver | Catch fish on 3 different days. |
| A Week of Tides | Silver | Catch fish on 7 different days. |
| Fortnight Fisher | Gold | Catch fish on 14 different days. |
| Moon Cycle | Pearl | Catch fish on 30 different days. |
| A Hundred Tides | Moon | Catch fish on 100 different days. |

</details>

<details>
<summary>The secrets (big spoilers)</summary>

Secrets show only a question mark and a hint until they are found.

| Badge | Grade | Hint | To earn it |
| --- | --- | --- | --- |
| Hello There | Bronze | Say hello to someone in your aquarium. | Tap a fish in your aquarium. |
| Give Me Some Space | Bronze | Even fish need a little space. | Tap a fish so often that it hides from you. |
| Rise and Shine | Bronze | Some things are only sleeping. | Wake the sleeping stone giant. |
| Bonk! | Bronze | Aim for something floating. | Cast your bobber onto something floating on the water. |
| Clean Sweep | Silver | Gather a great many at once. | Gather 10 pearls in a single sweep. |
| Reunited | Silver | Absence makes the heart grow fonder. | Bring a fish back to the tank where its mate lives. |
| Night Owl | Silver | Some fish are only seen by the moon. | Catch a fish between midnight and 4 in the morning. |
| Early Bird | Silver | Up with the sun. | Catch a fish between 5 and 7 in the morning. |
| Pearl of the Reef | Gold | Something in the reef opens for those who wait. | Receive the giant clam’s pearls in the Coral Reef. |
| Coral Chest | Gold | A chest that remembers treasure. | Open the chest in the Coral Reef. |
| Sunken Treasure | Gold | Every shipwreck keeps a secret. | Open the chest aboard the wreck in Shipwreck Cove. |
| Moon Blessing | Gold | The singing stones know a tune. | Play the singing stones of the Moon Palace in order, and receive its blessing. |

</details>

Badges live in `js/badges.js`. Most are read straight from the save. `save.ach` keeps the rest: `c`
holds counters and `k` holds flags, for moments the save doesn't otherwise remember (fish lost, meals,
treasures, friendships, streaks, the best single sale). `got` holds each badge's earned time (1 for
credit from before the scrapbook), and `fresh` holds the badges not yet seen. `game.js`, `shop.js` and
`tank.js` report those moments through `Badges.note()`. Every save checks for newly earned badges.

## The Anglers' Lodge: friends, trading and leaderboards

**Lodge** on the wheel opens the Anglers' Lodge, with four pages along its top: **Friends** (your
friends and who's playing, friend requests, finding anglers by name or code, your aquarium's link and
your visitors' book), the **Marketplace** (trading with other
anglers, see [below](#the-marketplace-trading-with-other-anglers)), **Events** and **Leaderboards**.
It opens on Friends when there is something new in the visitors' book or a friend request to answer, on the Marketplace when an
offer or a finished trade is waiting for you, and otherwise on the page you were last on.

### Your angler: name and avatar

Everywhere other anglers see you, your **angler name** has a little square **avatar** beside it: on the
leaderboards, in friends' lists and visitors' books, on the banner when a friend is looking round your
aquarium, and on gifts and stickers you give. Tap your picture (at the top of the Friends page, or on
your card on the Leaderboards page) to open **Your angler**: your picture large, your name (rename it
there with the pencil), and how others see you in a row.

- **Twelve to choose from at the start**, all fishing: a bobber, a hook, a trout, a heron at sunset, a
  rowboat, a lighthouse, a koi, an anchor, a dry fly, a reel, a kingfisher and an otter. Until you
  choose, you wear one picked from your name, the same one for everybody who sees you.
- **Twenty-two more are earned with badges**: sixteen of the Moon badges and six of the grandest Pearl
  ones each bring an avatar of their own, framed in moonlit silver (Moon) or pearl (Pearl), with a slow
  sheen and twinkling glints, and drawn for the badge (a trident for Master of the Waters, a dragon for
  Dragon Tamer, a crown on a heap of pearls for Moonpearl Millionaire). They stay hidden until earned:
  Your angler shows each as a locked tile marked with its grade, and a badge's page in the scrapbook
  says *A hidden avatar: earn this badge to uncover it*.

| Avatar | Badge | Grade |
| --- | --- | --- |
| Tidesong Legend | Catch 5,000 fish | Moon |
| The Snap | Make 500 perfect catches | Moon |
| Every Fish in the Sea | Discover 150 species | Moon |
| Fish Baron | Sell 2,500 fish | Moon |
| Moonpearl Millionaire | Earn 1,000,000 Moonpearls selling fish | Moon |
| Every Last Lure | Own every rod, bobber and line | Moon |
| Sea of Pearls | Gather 250,000 Moonpearls from your aquariums | Moon |
| Kaleidoscope | Find 20 shimmer forms | Moon |
| A Year of Tides | Gather 365 daily tides | Moon |
| Tidesinger | Reach level 60 | Moon |
| A Hundred Tides | Catch fish on 100 different days | Moon |
| Faster Than Legend | A perfect catch of a Legendary or Extreme fish | Moon |
| Dragon Tamer | Catch 5 Extreme fish | Moon |
| Treasured Set | Own an Heirloom III rod, bobber and line | Moon |
| Dragons' Dance | Two Extreme fish become mates | Moon |
| Dazzling Legacy | Raise a shimmering Legendary or Extreme young one | Moon |
| Here Be Dragons | Catch an Extreme fish | Pearl |
| Living Legend | Catch 10 Legendary fish | Pearl |
| Full House | Fill all 6 aquariums at once | Pearl |
| Wild Shimmer | Catch a shimmering fish in the wild | Pearl |
| Tide Keeper | Gather the tide 30 days in a row | Pearl |
| Master of the Waters | Reach level 50 | Pearl |

- **Finding a new one.** When such a badge is won, its pop-up says **New avatar unlocked!**, and the
  Lodge on the wheel glows moonlight blue (as it glows warm for a new visitors' note). The Lodge opens
  on Friends, where your own row glows with *A new avatar is yours!* and **See it**. In Your angler the
  new ones come first, each still under its locked tile, which breaks away in a burst of sparks to
  show the avatar beneath, with the badge's chime and a **New** tag. Once seen, the glow is gone. Tap
  any tile to wear it, or **Wear it** on the badge's page in the scrapbook.
- **Your choice is saved** in the save (`angler.av`, and `angler.avSeen` for the ones you've seen), so
  it follows your account to every device, and it goes up with your leaderboard entry, your showcase
  and the notes you leave friends, as a short id (`av`). Only a choice you made is sent. On the
  boards, an earned avatar on an entry whose figures couldn't have won its badge (5,000 fish for
  Tidesong Legend, level 50 for Master of the Waters) is shown as that angler's plain one instead.
- **Setting it up in Firebase:** publish the updated `firestore.rules`, which allow `av` on
  leaderboard entries, showcases and notes (a short id of letters, numbers and dashes). Until they
  are published, the game sends everything without the avatar and tries again ten minutes later, so
  nothing else stops working; others simply see the avatar picked from your name.

### Visiting friends

- **Opening your aquarium to visitors.** The Friends page starts with a little live window onto your
  own aquarium: the tank with the most fish, with up to eight of them swimming about. Signed in, **Open my aquarium to visitors** gives it a code of six letters and numbers
  (`K7QM2P`; no 0, O, 1 or I, so it reads aloud cleanly) and a link,
  `https://vuvrtroopers.github.io/Tidesong-Fishing/visit/?a=K7QM2P`, shown with the code in tiles.
  **Share** opens the phone's own share sheet (Messages, WhatsApp, email or whatever is installed) with
  an invitation ready to send: "Come and visit my aquarium in Tidesong Fishing! 7 fish in 2 tanks: come
  and admire them, and feed them while you're there." Where there is no share sheet, as on most
  computers, it copies the link instead, as **Copy link** always does. Shared in a chat, the link
  unfurls into an invitation card (see [Link previews](#link-previews)). The invitation also says how
  to add you: "Add me as a friend: search for Silver Gull 698, or use my code K7QM2P." Not signed in,
  the card offers **Sign in with Google** first (with the 1,500 thank-you pearls while they are waiting).
- **Links and the installed app.** A link opens in whatever the phone opens links in, which isn't
  always the installed game, and each keeps its own save. The link's page (`visit/index.html`) works
  out where it has landed and does the right thing:
  - **In the installed app**, or **in a browser where you play**, it goes straight to the aquarium.
  - **On Android, in Chrome, when the app is installed:** Chrome opens it in the app by itself where it
    can (the manifest asks for that with `handle_links: "preferred"`). Where it doesn't, the page says
    *Open it in your Tidesong app* and leaves the visit waiting: open Tidesong from the home screen
    within 20 minutes and it goes straight to your friend's aquarium, with your own save (the page then
    says *Opened in your Tidesong app. You can close this tab.*). **Visit here in the browser instead**
    is there too.
  - **On iPhone and iPad**, links always open in Safari, never in a Home Screen app. If this Safari has
    no save of its own, the page invites you round and also shows the friend's code, with **Copy the
    code** and three steps for visiting from the Home Screen app instead (open it, then the Lodge, and
    paste the code into **Find anglers**). If Safari is where you play, it goes straight on.
  - **In an app's own browser** (Instagram, Snapchat, TikTok, Facebook and the like), which keeps a save
    apart from yours, it says *Open this in your browser*, with **Open in Safari** (iOS) or **Open in
    your browser** (Android), **Carry on here instead**, and the code to paste into the app.

  The game knows it's installed because it marks this on the device when it runs from the home screen
  or is installed (`tidesong.app` in `localStorage`). A waiting visit is kept as `tidesong.go`.
- **What your friends see** is a showcase of your aquarium: your fish as they are, a true shimmer in
  its shimmer colours and, on its card, every mark your own card shows (a carrier's **Faint shimmer**,
  **Carries the shimmer** for a shimmering parent's young, and **Bred · gen 2**, raised in your
  aquarium), who is friends, best friends or mates, your decorations, any Moonlilies in bloom, and
  when each tank was last fed. It is sent to the cloud when you open your aquarium, then about 20
  seconds after your aquarium changes. Nothing else from your save leaves it: not your purse, your
  pearls or your gear.
- **Visiting.** A friend's link opens the game straight into their aquarium (waiting, if you're in the
  middle of something, until no fish is on the line and no menu is open), in the tank with the most
  fish. A band above the tank shows whose aquarium it is. Look round every tank, watch the fish go about
  their day, tap them and the glass, and open any fish's card to read about it. Visitors can't sell,
  move, breed or decorate, and there are no Moonpearls to gather: those are for the owner (the reef's
  clam and chest, the wreck's chest and the palace's moon gate open, bubble and glow for a visitor, but
  keep their pearls). Closing the aquarium brings you home, to your own tanks just as you left them.
- **Feeding a friend's fish.** **Feed** works in a friend's tank just as in your own: food drifts down,
  the fish rise for it, and a little note thanks you with hearts. It needs you signed in, so your friend
  knows who it was, and you can feed each of a friend's tanks once every three hours (the button reads
  **Fed** until then). The meal reaches their aquarium as if they had fed the fish themselves, so their
  fish stay happy and make more pearls. If the cloud can't be reached just then (a weak signal, or the
  game put away before the meal was sent), the note says so ("The cloud can't be reached just now, so
  Silver Gull 698 will hear of it a little later") and the meal is kept on your device, then sent as
  soon as it can be: when the connection is back, when you come back to the game, or within a minute.
- **Being visited.** When a friend feeds your fish, it is written in your **visitors' book**: "Patient
  Pike 647 fed your fish in the Coral Reef", and when, with **Visit back**. If you're playing just then,
  a note says so at once ("🐟 Patient Pike 647 just fed your fish in the Coral Reef!") and, at the next
  calm moment, a little food bowl with a heart rises beside the Aquarium button. If you were away, it is
  all waiting the next time you open the game, with one word for all of it ("🐟 While you were away,
  Patient Pike 647 fed your fish in the Coral Reef."): the Lodge glows warm coral on the wheel (and
  the helm with it), nudging now and then like the other notifications, until you've had a look,
  and the bowl rises then.
- **Friends.** While visiting, **Add friend** in the band sends the angler a friend request; it reads
  **Requested** until they answer, **Accept request** if they asked you first, and **Friends** once you
  are (see [Friends: requests, search and who's playing](#friends-requests-search-and-whos-playing)).
- **Gifts.** In a friend's aquarium, **Gift** (beside Feed) opens a panel of what you could give them:
  a sticker from your stock, or one of your own decorations (one from your storeroom first, otherwise
  from a tank). Tap **Give**, then **Give it?** to be sure. It needs you signed in, like feeding, and it
  leaves your things once it's in their inbox ("Your gift is on its way!"). A gift never lands in their
  tanks by itself: it waits in their **gift box**, at the top of each aquarium's **Decorations**, with
  who it's from. They hear of it like a meal (a toast if they're playing, a line in the visitors' book
  with **Open**, which goes straight to the gift box, and the Lodge glows), and the Aquarium button
  glows lilac while gifts are waiting. A decoration is placed with **Place here** and is then theirs
  like any other (it pleases fish as usual). A sticker is stuck on with **Stick on**.
- **Stickers** are little die-cut vinyl stickers, fishing themed, for giving only: the market's
  **Stickers** tab sells them (40 to 120 Moonpearls), and nobody can stick one on their own tanks unless
  a friend gave it to them. Ten to choose from: a Happy Bobber, Gone Fishin', Nice Catch!, a Fish Kiss,
  a Rubber Duck, a Starfish, an Anchor, a Lucky Lure, a Big Wave and a Trophy Fish (`js/stickers.js`,
  painted on a canvas with a white die-cut border, a soft shadow and a sheen). **Stick on** closes the
  panel, a ghost of the sticker follows your finger, and a tap on the glass sticks it there, tilted a
  touch, with a peel and a pat. Up to six go on each tank's glass, on any tank. Tap one to see what it
  is and who gave it, and to **Move** or **Peel off** it (back into the gift box). Friends who visit
  see your stickers, and tapping one tells them who gave it. Stickers please no fish and make no
  pearls: they're just for fun.
- **Your name** among friends is your angler name, the same made-up one you have on the leaderboards,
  so nobody's real name is shown, with your avatar beside it. Change either from your row at the top
  of the Friends page (see [Your angler](#your-angler-name-and-avatar)).
- **Badges:** **Open House** (open your aquarium to visitors), **Fishing Buddies** (make a friend: send
  a friend request, or accept one), **Bearing Gifts** (give a friend a gift), **Stuck on You** (stick on a sticker a friend
  gave you) and **Good Neighbour** (feed a friend's fish), on the scrapbook's Friends & Mates page.
- **In the cloud** (`js/social.js`, with the cloud calls in `js/sync.js`): each open aquarium is a
  public document, `aquaria/{code}`, holding the angler name, avatar, level, the numbers of fish and
  tanks, the showcase, and the ids of the badges earned (for your card; left off while you're hidden
  from the leaderboards). Visitors leave notes under it, `aquaria/{code}/notes/{id}`: one for each visitor and
  tank for meals (`fed-{tank}-{uid}`), one for each angler for a friend request or the answer to one (`friend-{uid}`, with `yes` on an
  answer), and one
  for each gift (`gift-{uid}-{a few letters}`, holding what it is: a decoration or a sticker, by id). While
  you're signed in, the game listens to your notes, moves each into the save (`save.social`: your
  code, your friends (`st: 'sent'` on one who hasn't answered yet), friend requests waiting for you
  (`asks`), the ones you said Not now to (`nope`, for 30 days), whether friends may see when you play
  (`hide`), the visitors' book with the latest 40 notes, and when you last fed each friend's tanks; a gift goes into the aquarium's gift box, `save.tank.gifts`, and stickers on the glass are kept
  in `save.tank.stickers` and sent with your showcase) and deletes it from the cloud once that save is
  safely in the cloud too, so it is only ever told once. (A note that comes in while a newer save from
  your other device is on its way, or while you're choosing between two saves, stays in the cloud and is
  read again into the save you keep, so no meal is lost.) A friend who feeds the same tank again
  rewrites their note with the new time, and it is told again, here and as a notification. The rules
  (`firestore.rules`) let anyone read a showcase but only its owner write it (its shape checked, no
  more than every 15 seconds), let any signed-in angler leave a note in their own name and of the
  right shape (no more than every 10 minutes for the same note; a gift can't be rewritten), and let
  only the aquarium's owner read or delete its notes. Without a server of its own, the cloud can't
  check that a gift was really the giver's to give (a determined cheat could send decorations they
  never bought); the game takes it from the giver's save when it is sent, and only accepts gifts of
  things the game knows.

### Friends: requests, search and who's playing

The Friends page opens with you, then any **friend requests**, then **your friends** with who's playing
now, then **Find anglers**, your aquarium's link and your visitors' book.

- **Friend requests.** Being friends takes a yes from both of you. **Add friend** sends a request from
  anywhere you meet an angler: the band in their aquarium, their card (from the leaderboards too),
  beside them in your visitors' book after they've fed your fish or sent a gift, or beside a name you
  searched for. They're listed on your Friends page as *Friend request sent · waiting for them to
  accept*, and you can visit their aquarium while you wait.
- **Answering one.** A request comes as a toast if they're playing ("💛 Patient Pike wants to be
  friends! Answer in the Anglers' Lodge."), as a notification if they've turned those on, with the
  Lodge glowing until it's answered, and in the **Friend requests** box at the top of the Friends page, with
  their picture, **Accept** and **Not now**. Accepting tells the other angler ("💛 Silver Gull accepted
  your friend request! You'll see when they're fishing."). **Not now** lets it go quietly: they aren't
  told, and the same angler's requests are let go for 30 days. Two anglers who ask each other are
  friends at once. Requests sent before this update (the old "added you as a friend" notes) arrive as
  requests to answer.
- **Your friends** are listed with who's playing first: a green dot pulses on their picture, and
  their line says *Fishing at Coralspire Lagoon now*, *In their aquarium now*, *Visiting aquariums now*
  or, when they're not playing, *Played 3 hours ago*. A water you haven't opened yet shows as
  *somewhere mysterious*, so no secret is spoiled. Tap a friend for their card, **Visit** to go round,
  and the × (twice) to remove them, or to take back a request they haven't answered.
- **Told when friends come to play.** While you're playing, a friend opening the game brings a note:
  "🎣 Patient Pike just started fishing at Coralspire Lagoon!". When you come to the game and friends
  are already playing, you hear of it once ("🎣 Patient Pike is fishing at Mistwillow Pond right
  now."), and again no sooner than half an hour later. The Lodge's Friends tab shows how many are
  playing, with a green dot on the Lodge itself.
- **Keeping it to yourself.** **Let friends see when I'm playing**, under your friends, is on to start
  with. Off, friends still see your name and fish, but not when or where you play. An angler who hasn't
  opened their aquarium to visitors can't be found or added at all; their card says so.
- **Find anglers.** Type at least two letters of an angler's name, or a code (or paste a whole link
  with the paste button), and matching anglers appear as you type, up to 15, with their picture,
  level and fish, and **Add friend**, **Requested**, **Accept** or **Friends** beside each. A code
  also offers **Visit**. Names are matched from their start ("pat" finds Patient Pike 647).
- **In the cloud**, each angler with an open aquarium has a small public card, `anglers/{code}`: name
  (and the same in lower case, `nk`, for searching), avatar, level, fish, tanks, when this session
  began (`on`), where they are (`w`: a water's id, `tank`, `visit`, or empty once they've left) and
  when it was written (`at`, the cloud's own time). The game writes it as you play, no more than once
  every 40 seconds and every two and a half minutes while you're playing, and once more as you leave.
  A friend counts as playing when their card was written in the last four and a half minutes. With
  **Let friends see when I'm playing** off, `on` and `w` are left empty. Your friends' cards are
  watched while the game is open, and searches look names up by prefix, so no index needs adding.
  `firestore.rules` lets anyone read a card but only the angler whose aquarium it belongs to write it,
  checks its shape, and refuses writes less than 40 seconds apart.
- **Setting it up in Firebase:** publish the updated `firestore.rules`, which add `anglers/{code}` and
  allow `yes` on friend notes. Until they are published, names can't be searched (codes still work),
  friends don't show as playing, and requests still arrive and can be accepted (the answer goes as a
  plain friend note, which still counts).

### Great catches and cheers

Fishing at the same moment as your friends, you hear about each other's best catches as they land,
and can cheer them on.

- **Which catches:** any Legendary or Extreme fish, and any shimmering fish of any rarity. An ordinary
  Common, Rare or Epic stays quiet.
- **What friends see:** a message with a **🎉 Cheer** button, in the rarity's colour (pale gold for a
  shimmering fish): "🎣 Silver Gull just landed a Megalodon! Their first ever!" or "✨ Silver Gull just
  landed a Jade Koi!". *Their first ever* appears when the kind (or that shimmer form) is new to their
  journal. For five minutes the friend's row on the Friends page also says *Just landed a Megalodon!*,
  with its own Cheer button (just 🎉 on a phone).
- **Cheering:** pressing Cheer sends one of a dozen cheers, picked at random, and the message becomes
  "🎉 You cheered on Silver Gull's Megalodon!". Each catch can be cheered once. The friend sees the
  cheer at once, for example "🎉 Your friend Patient Pike says “Way to nab that Megalodon!”" or
  "🎉 Your friend Patient Pike is cheering on your catch of a Megalodon!".
- **Only for playing together:** catches are told only to friends playing at that moment, and only
  catches made while they were watching (opening the game doesn't replay earlier ones). A cheer is
  shown as it arrives and cleared from the cloud at once. A cheer that waited while you were away
  (more than three minutes old when you open the game) is cleared without a word, and cheers are never
  kept in the visitors' book. Cheers from anglers who aren't your friends are dropped.
- **Keeping it to yourself:** with **Let friends see when I'm playing** off, your catches aren't told
  either.
- **In the cloud:** a great catch goes on your directory card as `c` (`i` its kind, `v` its shimmer
  form, `n` 1 if new to your journal, `k` a random key that tells one catch from the next) with the
  card's next write, so it reaches friends within about 40 seconds at most. It stays there until your
  next great catch, or until the page is reloaded. A cheer is a note in your visitors' book,
  `aquaria/{code}/notes/cheer-{their uid}` (`fish`, `sh` the shimmer form, `p` which cheer), one at a
  time from each friend. `firestore.rules` checks the shape of both, and a friend can't replace a
  cheer you haven't seen yet for ten minutes, so nobody can flood you with them.
- **Setting it up in Firebase:** publish the updated `firestore.rules`. Until then the cloud refuses a
  card with a catch on it, so the game writes the card without it: friends still see you playing, but
  catches aren't told. Cheers can't be sent either, and the message says the cheer couldn't reach your
  friend.

### A friend's card

Tap a friend on the Friends page (or a visitor's picture in your visitors' book, or anyone's row on the
leaderboards) and their card opens over the Lodge (`js/profile.js`):

- **Who they are:** their avatar large (an earned one says which badge it came with), their name and
  level, how many fish they keep in how many tanks, how long you've been friends and when you last fed
  their fish.
- **Visit their aquarium**, with their aquarium alive in a little window (the tank with the most fish,
  up to eight of them swimming), and **Send a gift**, which takes you round with the gift panel already
  open. Someone who left a note in your visitors' book but isn't a friend yet has **Add friend** too.
  **Remove from your friends** is at the foot (tap it twice).
- **Side by side:** every figure the leaderboards keep (all 23, page by page), theirs and yours in two
  columns, the leader's lit (coral for them, green for you), a bar beneath showing how the two split,
  and the fish behind each record. The heading counts who leads on how many.
- **Badges:** how many of each grade they have, how many you share and how many they have that you
  haven't earned yet (marked with a coral dot), their grandest (Moon and Pearl), and every badge by
  scrapbook page with how far through each page they are. Tap one to see what it's for and whether you
  have it. A secret you haven't found yourself stays a "?", as do the perfect-catch badges until you
  own Heirloom gear.
- **What comes from where:** their name, avatar, level, fish and badges from their showcase
  (`aquaria/{code}`), and their figures from their leaderboard entry (`board/{uid}`, found by the
  account id their showcase carries). Both are public, so this needs nothing new from them; what is
  read is kept for two minutes. A friend who hides from the leaderboards keeps both their figures and
  their badges off their card ("keeps their figures off the leaderboards"). A friend whose game hasn't
  updated yet shows their badge count, and the badges themselves once they next play.
- **Someone on the leaderboards who isn't a friend** has a card too, with their figures beside yours;
  their badges and aquarium are shared with their friends only.
- **Setting it up in Firebase:** publish the updated `firestore.rules`, which allow `ach` on showcases
  (badge ids joined by commas, letters, numbers and dashes only). Until they are published, the
  showcase goes up without the badges (and without the avatar) and tries again ten minutes later, so
  visiting keeps working; friends' cards simply say the badges will show once you next play.

### Leaderboards

The Lodge's **Leaderboards** page shows how your fishing measures up against every angler who has
signed in. Six pages of boards:

| Page | Boards |
| --- | --- |
| Angler | Level (with experience, as many share the top level), fish landed, species discovered, badges earned, days on the water |
| Records | Heaviest catch, longest catch and most valuable catch (each with the fish), trophy-size fish |
| Species | The heaviest and the longest of every kind of fish: a grid of all 58 (the ones you haven't caught are dark, and stay a mystery), each opening onto its two boards |
| Moonpearls | Moonpearls earned in all, from the aquariums (pearls gathered from the sand), from selling fish, and the biggest single sale |
| Skill | Catch rate (fish landed of all fish hooked, once you have hooked 30), longest catch streak, flawless catches (landed without the ring ever draining), Epic or rarer catches, Legendary or rarer |
| Aquarium | Fish kept, pairs of mates, best friends, treasures found, decorations placed |

Each board shows your own figure and your place (**#12**, and **top 5%** when you are in the top half
of a big board), how many anglers are on it, and its top three with gold, silver and bronze. Tap it
to open it out to the top 50; when you are further down, your own row is held at the foot. Lists and
places are kept for a minute and a half, so moving between pages doesn't fetch them again. Your friends
are marked **friend** on the lists, and tapping anyone's name opens their card (see
[A friend's card](#a-friends-card)).

- **Everyone or Friends:** the switch above the pages shows every angler (**Everyone**) or only you and
  your friends (**Friends**, with how many). In the Friends view each board ranks you among them
  ("#2 of 5", with the top five and **See all**) and still gives your place among everyone ("you and 4
  friends · #213 overall"). A line at the top says how many of your friends keep their figures off the
  boards, and with no friends yet the view says how to find some, with a way to the Friends page. The
  choice is remembered. Friends' entries are read one by one (`board/{uid}`), each found by the
  account id on their showcase, and kept with the rest for a minute and a half.

- **Not signed in**, your figures are still measured against the boards ("would be #12", and your
  row at the foot marked "you, if you signed in"), and the card at the top offers **Sign in with
  Google**, with the 1,500 thank-you pearls while they are waiting.
- **Signed in**, you are on the boards under an **angler name**: a made-up one to start ("Misty
  Heron 381"), so nobody's real name is ever shown, which you can change with the pencil (3 to 20
  letters, numbers, spaces, dots, dashes and apostrophes; rude words are turned away). **Hide me**
  takes you off the boards (your entry is deleted) and **Show me on the boards** puts you back.
- **Your entry** is built from the save and sent up about half a minute after things change, when
  you sign in and when you open the boards, but only when it has changed and never more than once
  every 30 seconds. It holds your angler name and the figures above, and your best weight and length
  of each species, nothing else. The name and the hidden switch are in the save, so they follow your
  account to every device.
- **Keeping it honest:** the cloud's rules (`firestore.rules`) let only you write your entry, check
  its shape, that every figure is a number within sensible bounds and that the parts add up (no more
  Legendary catches than Epic ones, no streak longer than the fish landed, no catch rate before 30
  fish hooked), and allow one write every 20 seconds. And the game leaves off the lists any entry
  that couldn't be real (a fish heavier or longer than its kind ever grows, more species than there
  are), and doesn't count those ahead of you in your place. Without a server of its own, a determined
  cheat could still write believable figures; for full protection the entries would need to be
  worked out by a Cloud Function from the saves.
- **Offline**, or if the cloud can't be reached, each board shows your own figure and "Can't reach
  the boards right now", with **Try again**.

**Setting it up in Firebase:** publish the updated `firestore.rules` (Firestore → Rules, paste, and
Publish). No indexes need adding: each board orders by a single field, which Firestore indexes on its
own. Until the rules are published, the boards say they can't be reached, entries aren't saved, and
aquariums can't be opened to visitors or visited.

### The Marketplace: trading with other anglers

![The board, searchable and filtered; and a bundle of fish and a Moonlily on offer, with what each side is worth](docs/screenshots/marketplace.jpg)

The Lodge's **Marketplace** is where anglers trade fish, Moonpearls, bait, Moonlilies, gear and
decorations with each other. It has four lists, **Board** (offers open to everyone), **For you**
(offers and counter-offers sent to you), **Your offers** and **History**, and a **New offer** button.

- **Making an offer.** **New offer** asks who it is for (everyone, on the board, or one friend; a
  friend's card has **Offer a trade**, which starts one addressed to them), what you give, what you
  ask for in return, how long it stays open (a day, three days or a week) and a note if you like. Up
  to eight things on each side, so a bundle of fish can go in one offer. You can give fish from any
  tank, Moonpearls, bait, Moonlilies, gear (not the starter pieces) and decorations, and ask for the
  same. A fish you ask for can be a particular fish in a friend's aquarium, or one you describe: a
  kind and/or a rarity, and ordinary, any shimmer or one shimmer form in particular (a player hunting
  a Jade Clownfish can ask for exactly that, and offer a premium for it), as many as you like. An
  offer to a friend can ask for nothing: it is a gift.
- **Any fish can be asked for**, whether or not you've caught one or opened its water: a level 5
  angler can ask for a Dragon Fish. Type its name, or choose a rarity and every fish of that rarity is
  listed, the most valuable first, with what one usually sells for, to choose one from (or leave the
  rarity on its own to ask for any fish of it). A fish you haven't caught is shown as the journal shows
  it, as its outline only, marked *not in your journal yet*: in the list, once chosen, and wherever an
  offer asks for one. A particular fish you can see (one on offer, or one in a friend's aquarium) is
  shown as itself. The list scrolls in a window of its own, and its pictures are drawn as they come into
  view.
- **What everything is worth, always in view.** Every thing shows its value in Moonpearls: a fish what
  the Market pays for it (shimmer and all), bait, gear, Moonlilies and decorations what they cost in
  the shop; a fish described rather than named is marked ≈ (what one like it usually sells for). An
  offer shows both sides' totals and a balance between them: *An even trade* (within 5%), *You come
  out 2,168 ahead*, or *You give 400 more than you get*. Each card on the board says what it comes to
  for you, and the composer shows the balance as you build an offer.
- **Set aside, never lost.** What an offer gives leaves your aquarium, wallet or tackle box as you post
  it and waits in the Lodge. If you take it down, it runs out or the friend declines it, everything
  comes back (each fish just as it was, gear back on the rod if it was there). Accepting pays at once
  and what the offer gives is yours at once; its maker is paid as soon as their game next looks
  (straight away, if it is open). Two anglers can never both take one offer: the second is told
  someone accepted it first, and keeps everything. A piece of gear you already own brings half its
  worth in Moonpearls instead; an offer marks it **You have one** and counts it at half before you
  accept. (Passing gear to someone who has it can't turn it back into its full price, which the
  Market never pays.)
- **Fish keep their places.** A fish you offer leaves its tank, but its place stays kept for it while
  the offer is open, and so does a place for each fish an offer asks for (whichever is more): however
  the offer ends, its fish have somewhere to swim. A new catch or a young one can't take a kept place,
  so catching while an offer is up never leaves the tanks past their size when it comes back. The HUD's
  count includes kept places (*18/18* with 16 fish and two kept), the catch card says so (*full (18 of
  18, 2 places kept for your Marketplace offers)*), and the aquarium's count reads *16 of 18 fish + 2
  kept for offers*.
- **Waiting at the Lodge.** No fish is ever squeezed into a full aquarium. One that comes back or
  arrives with no room (an offer from before places were kept, or one settled on another device) waits
  at the Lodge instead: a button in the aquarium's header says so, and it sits at the top of the list
  with **Bring home** (once there is room) and **Sell**. A save left with more fish than its tanks hold
  by the old bug is put right when it loads: the last fish to arrive wait at the Lodge, and a tank past
  its own size with room elsewhere sends its last to arrive to a tank with room.
- **Scuffed gear goes as it is.** It is marked **Scuffed** wherever it appears and is worth its price
  less the cost of repairing it. It arrives scuffed, and comes back scuffed if the offer doesn't go
  through. An offer that asks for a piece as new can't be paid with a scuffed one until it has been
  repaired (the Lodge says so), and one that asks for it scuffed can't be paid with a repaired one.
- **Accepting.** For each fish an offer asks for you choose which of yours to send (it starts with the
  least valuable that fits, so a prized fish is never sent by mistake). If you can't accept, it says
  why: not enough Moonpearls, no fish that fits, no room in your tanks, an heirloom piece above your
  level, a piece of yours that needs repairing first. **Accept trade**, **Decline** and **Take it
  down** each ask for a second tap.
- **Counter-offers.** **Counter-offer** opens the composer with the offer turned round, ready to
  change. Sending it declines the offer it answers; its maker finds it in For you, marked
  *Counter-offer*, and accepting it takes down their original first (giving its things back).
- **Changing yours.** **Change it** edits what an offer gives and asks for, who it is for and its note
  (anyone looking at the older version is told it has changed); **Renew time** starts its time again.
  History keeps your latest 60 trades and offers that came back, with **Post it again**.
- **Searching the board:** by fish, gear, bait or angler's name; **Selling fish** or **Buying fish**;
  by rarity; **✨ Shimmering**; **Friends**; sorted by Newest, Ending soon, Most valuable or Best for you.
- **Told when it matters.** The Lodge's button glows, For you and History show what's new, and while
  you are away a notification says so (*Mira sent you a trade offer*, *Jun accepted your offer*, see
  [Notifications](#notifications)).
- **Keeping the cloud tidy.** Twenty offers out at a time per angler (each has one of twenty places in
  the cloud, so the limit is the cloud's, not only the game's). Every offer has an end. The
  notification sender clears away offers a day after they run out, declined ones after two weeks,
  finished trades once both anglers have theirs (or after two months), and a taken offer whose maker
  never came back after four months. Nothing is lost by this: an offer that has gone
  from the cloud comes back to its maker.

**How it's kept fair**

- An offer is a document, `trades/{uid}_{0–19}`. `firestore.rules` lets only its maker post it, change
  it (each change raises its version, so accepting an out-of-date copy fails) or take it down while
  it is open. Anyone (or just the friend it is for) may accept it once, before it runs out, and only
  by paying exactly what it asks: the very same things, and for each fish asked for, a fish of that
  kind, rarity and shimmer form, or the very fish named. Each angler then marks their side done, and
  whichever finishes last clears it away. Every step that depends on what an offer is now is a
  transaction (`js/sync.js`).
- Firestore weighs at most 1,000 expressions a request, and an offer can hold eight fish for eight, so
  the rules look only at each thing's kind and hold strictly to the exchange; measured in the emulator,
  the largest offer costs about 640 to post, 680 to change and 800 to accept. The game looks at every
  offer in full as it reads it (`Trade.sane`): one with anything amiss is left out, never shown and
  never taken, and a fish is checked again as it arrives in an aquarium.
- Each step that could be cut short (a closed tab, a dropped connection) is written into the save
  before it starts, so the next look finishes it. Saves, here as everywhere in the game, are the
  players' own, so a determined cheat with a modified game could offer things they never earned: what
  the rules guarantee is the exchange itself.

**Setting it up in Firebase:** publish the updated `firestore.rules`. No indexes need adding.

## Graphics

The sky and water render in WebGL behind a 2D canvas:

- **Water:** perspective waves whose reflections distort more toward the foreground, ripple rings
  from casts, bites and splashes, and a glitter path under the sun or moon.
- **Light:** bloom on bright light, god rays, horizon haze, a vignette and dithering. Foliage
  sways in the wind.
- **The aurora** over Frostveil is drawn by its own shader pass into a texture each frame, which the
  sky, its reflection in the water and the green light on the ice all sample, so it is drawn once
  rather than for the sky and its reflection apart. At the highest settings (Full sharpness, Lighter
  scenery off, and the governor not past its first step) the texture is as fine as the scene itself,
  so the rays stay crisp; otherwise it is a small one (at most 640 by 200), a fraction of the cost,
  whose magnified rays step a little along the curtains' lower edges. Curtains of fine, shimmering
  rays hang from bright lower edges, fold across the sky and burn brighter where they fold. Each runs
  from green to violet, with slow pulses of light travelling along it. It blooms, mirrors in the water
  and casts a faint green light on the ice and the haze.
- **Fish:** each painted fish is lit as a three-dimensional material, with volume, specular
  highlights, rim light, iridescence, scale relief, caustics and a swimming wave.
- **Sea fog** over Sirensong Cove (`js/fog-gl.js`) is a volume, not a painted layer: for each pixel,
  a ray from the dock is marched through a bank of fog lying on the water, thickest low down and
  thinning with height, its top ragged and standing higher where the bank is thick. Its density comes
  from a tiling noise sampled in slices as a volume, in broad banks and finer wisps that drift and
  churn, so the fog has depth and parallax. It is lit by the sky's colour and by the moon, scattering
  forward (brighter looking toward the moon), and by the lighthouse's beam where it sweeps over the
  bank. It starts a little way out, so the near water stays clear. It is drawn into its own small
  WebGL canvas and laid over the water and what floats on it (the floats, the mermaid's tail), under
  the line, the dock and the rod. It is drawn only with Rich graphics on, and its cost follows the
  settings: at Full sharpness with Lighter scenery off, half the screen's resolution and 28 steps
  along each ray; otherwise a third and 16 steps; and once the governor has stepped down four times,
  a quarter and 10 steps. It is never more than about 300,000 pixels, and the sky well above the
  horizon, where there is no fog, is skipped. Each ray starts a slightly different distance in (a
  fixed dither), which keeps the fog from banding; a second, tiny pass then softens the result (four
  samples between neighbouring pixels), so that when the fog is stretched up to the screen the
  dither melts into it instead of showing as a fine pattern of scales.

Each water has its own light (direction, key and ambient colour, rim colour), and the gear and the
leaping fish are lit by it:

- **Rods** are modelled as tapered tubes laid along a bending spline: a thick grip, a metal reel seat
  with locking hoods, then a blank that tapers to a whippy tip and bends most near the tip when a fish
  pulls (and quivers under a heavy load). Each rod's surface is baked once into a texture wrapped round
  the tube, with patterns projected onto the round surface: cork rings, cord, leather and rope wraps,
  wood grain, split bamboo, bark, ice and frost, glowing runes, thread wraps at every guide, and stripes
  that spiral round the blank and tighten as it tapers. Each frame the surface is lit unrolled, using
  lighting baked per material for the water's light (lacquer, candy, ice, glass, metal, pearl, fur,
  bread...), then wrapped onto the bent rod. The key light always comes from above the rod, so every rod
  has a specular ridge along its top, a dark core underneath and a warm bounce on its lower edge, and
  ice and glass add a Fresnel rim. The guides are angled rings with a ceramic insert and a catchlight.
  The reel has a bevelled rim, a recessed spool with the equipped line showing through its ports, and a
  drop shadow. The line runs from the spool through every guide to a tip-top that glints. A candy
  cane's crook is part of the tube, the Tabby Tail ends in a fluffy wagging tail, and themed rods carry
  a mist that drifts and dissolves along them, plus a small pool of particles: ice crystals, sugar
  sparkles, embers, petals, bubbles, water drops, flour or stardust.
- **Bobbers** share the fish's lighting engine, with a material each: plastic, wood, felt, paper,
  metal, pearl, glass or icing. On the water, the part below the waterline is tinted and wobbles
  through the water, with a broken reflection and a meniscus at the surface.
- **Lines** taper away from you, sway in the wind and carry glints that run along them.
- **The fish below** is drawn by the water shader, under the surface: bent by the waves, softer
  when deep and seen through the reflections. It is the same shape for every fish.

Phones render the scene at reduced resolution, and a governor lowers it further if the frame rate
stays under about 28 frames a second (under about 26 for a player who chose 30 in the settings):
first the GPU scene's resolution, then the 2D canvas's (the only canvas without WebGL), and from the
second step the snow thins a little and the live sky layer is refreshed every other frame. A steady
30 is left alone. A phone in Low Power Mode, or on some battery savers, keeps every web page to 30
frames a second however little it draws, so lowering the resolution there only blurred the picture;
before this, such a phone was stepped down seven times in its first minute, every time the game was
opened, to about a fifth of the lake's pixels. It never acts while the aquarium or the map is open.
It judges each two seconds by the typical frame (the median), not the average, so a moment's work,
such as painting a water's scenery on arriving, can't pass for a slow device; and it waits a few
seconds after arriving at a water, after any change of size (its own steps down included), and after
coming back from the aquarium, the map or another tab, before it watches again. A step that brings no
faster frames is undone, and the governor stops. What it learns is kept on the device for a week
(`tidesong.quality.v1` in local storage): the steps that helped, so the next visit starts there rather
than sliding down again in front of the player, or that stepping down doesn't help on this device, so
it isn't tried again. Changing a graphics setting (Rich graphics, frame rate, sharpness, Lighter
scenery, or resetting the settings) starts it afresh.

A phone can take the GPU back while the game is put away or when memory runs short. The game's WebGL
contexts are then lost, and the simpler 2D look fills in until the device restores them. When they
come back, the lake, the fog, the fish's and floats' lighting and the aquarium all rebuild themselves.
If a fish-lighting context still hasn't come back a few seconds after the game is shown again, it is
replaced with a new one. Meanwhile the Settings page says that Rich graphics are paused, with the
switch left as the player set it, rather than that the device can't show them. Without WebGL, with **Rich graphics** off in the settings, or with
`#nogl` in the URL, the game uses a 2D renderer, which paints the aurora at half resolution a dozen
times a second and draws the snow in four batches. Measured with software rendering (where the
shaders' cost shows most, as on an older phone's GPU), Frostveil runs about twice as fast as before
and every other water about two thirds faster, with frames that match the old ones pixel for pixel
to within half a shade.

### The aquariums

Each tank is painted on a 2D canvas (`js/tank-env.js` for the scenery, `js/tank.js` for the fish)
and then lit on the GPU by `js/tank-gl.js`:

- **Water:** caustics that fall hardest on the sand and decor and dapple the fish as they pass, a
  faint shimmer that is strongest just under the surface, and light shafts scattered from the bright
  water at the top, so fish and leaves near the surface throw shadows down the beams. Bright
  things (lanterns, pearls, glints) bloom.
- **Glass:** the thick edge of each pane doubles the picture and turns it faintly green, colour
  fringes grow toward the edges, the polished edge catches the light, and soft reflections and
  smudges drift as the pointer moves. The round bowl is a lens: its middle swells and its sides
  crowd toward the rim (taps are mapped through it, so a tap lands on the fish you see).
- **The Glass Bowl's room:** the moon's path glitters on the lake outside, stars twinkle, a cloud
  drifts past the moon, the shore's lights shiver in the water, a sheer curtain breathes, the
  lamp flickers, moonbeams slant in with dust turning in them, and the bowl throws rippling light
  on the sill. The moon's rays scatter across the room.
- **Scenery:** plants are ribbons, kelp blades, whorled stems and fans, shaded from root to
  sunlit tip; plants at the back fade into the water's colour. Each plant rides a soft spring, so a
  passing fish leans it gently aside and it sways back. Planted tanks bead tiny oxygen bubbles from
  leaf tips, and motes drift in the water.

Without WebGL (or with Rich graphics off, or `#nogl`) the tanks keep their 2D light shafts, caustics and glass. Like the
lake, a tank that keeps running under about 28 frames a second (judged by its typical frame) renders
at a lower resolution, and a steady 30 is left sharp.

### Interface

**On a phone, everything is in reach.** Every menu fits the screen, and its header (the title, the
wallet and the close button) stays pinned at the top with its tabs just beneath, so only the contents
scroll and closing is always one tap. The common things are where the thumb expects them:

- **A catch** keeps Keep, Sell and Release in one row pinned along the card's foot, whatever the fish.
- **The market:** each item is a slim row with its button beside it, so every bait's Buy is on the
  first screen. A section's note is cut to two lines (a tap shows the rest). Gear comes two to a row
  with its theme filters on one sliding line, and Rods, Bobbers and Lines open at your next upgrade
  (the tier after what you're using); scrolling up shows your kit and the tiers before. The market
  always opens at the top of its section.
- **The scrapbook** sets three medals to a row; **the journal** three fish to a row, under a compact
  tally, with a row of the rarities (on every screen) that jumps to each and stays pinned as you
  scroll; **the map** shows shorter views of each water.
- In the aquarium, a fish's card docks along the foot of the sheet (see [The aquarium](#the-aquarium)).

The interface is made of four materials, lit from above like the scenes, so it feels set into the
world rather than laid over it:

- **Slabs** of frosted glass with a bevelled edge and a faint grain hold the HUD, the prompt and
  the cards.
- **Wells** are shallow carved recesses, shadowed under their top lip and catching light along
  their bottom edge: the reel track, bars, stat cells and the panels inside cards.
- **Pebbles** are smooth raised stone buttons that sink into a well when pressed.
- **Brass** marks the main actions, with engraved lettering. Anything you cannot afford yet dulls
  and sits back into the stone.

The reel track is a groove with etched graduations, the green band a piece of polished jade, the
fish a gilded needle, and the catch ring a groove cut into a stone disc.

**Messages land like a float on the water.** A message (a level reached, a move in the aquarium, a
gift, a problem) is a slab with a little porthole of night water at its head, where a night float
with a glowing tip, its cap in the message's colour, drops in, plunges, bobs itself level and rides
the swell as rings spread round it. The slab lands the same way, dipping and settling with rings
opening beneath it, and a glint of moonlight runs over the glass. When its time is up, something
takes the line: the float is pulled under, the message sinks after it, and the ones below rise into
its place. Messages always show above whatever is open (a menu, the catch card, the aquarium), so
one is never hidden behind the panel it is about; only badges, a move's verdict and the little tips
sit above them. The same words again while they are up give the float a nibble and keep it a little
longer instead of stacking a copy, and no more than three show at once (the oldest is drawn under
early to make room). With reduced motion, a message simply fades in and out in place.

**Tap a message to go where it's about.** A message that is about somewhere ends in a small chevron
(›), and tapping it (or pressing Enter on it) opens that place straight away. The menus in front
close first; if the place is already open, it changes there instead, to another tank, section or
page. The Market scrolls to the piece the message means, and it glows gold for a moment.

| The message | Tapping it opens |
|---|---|
| That was your last bait | The Market's Bait section, at that bait |
| A piece of gear got scuffed, or broke | The Market at that rod, bobber or line, to repair or buy it again |
| Level 18, 22 or 26 reached (Heirloom gear opens) | The Market's Rods section, at the new Heirloom tier |
| New waters discovered | The map, where the new water opens before your eyes |
| A fish swims off to another tank, or is starred | The aquarium, at that tank |
| Your aquariums are full | The aquarium's list of every fish, to choose some to sell |
| A Moonlily has closed | The aquarium, at the lily's tank |
| A new tank, a decoration or a Moonlily bought | The aquarium, where it went |
| A sticker bought, a friend request sent or answered, a friend fishing or landing a great catch, a cheer | The Anglers' Lodge's Friends page |
| A friend fed your fish, or sent a gift | That tank, or the aquarium's gift box |
| An event task done, or a new best in a tournament | The Lodge's Events page |
| A trade offer for you, or your offer accepted | The Lodge Marketplace, at your offers or your trade history |
| Sign in to send a friend request | The cloud sheet |
| No problem: Install is in the Settings | Settings, at Install |
| A phone notification that arrives while you're playing | Wherever the notification itself leads |

A badge's pop-up already opened the scrapbook at that badge, and still does. While a fish is on the
line, from the bite until the catch is answered, no message takes a tap: every tap goes through to
the fight, and the chevron dims until it's over. The message stays up, so it can still be tapped
afterwards if it hasn't sunk yet. A message with nowhere to go (a sale, an error) has no chevron and
lets taps through as before. Phone notifications use the same destinations (`goTo` in
`js/game.js`).

**Type.** Two typefaces, both from Google Fonts:
- **Fraunces** gives the game its voice: names, titles, the prompt, the catch card and the
  scrapbook. It is a warm old-style serif with its soft axis turned right up, which rounds its
  serifs and stroke ends and gives its italics a brushed look.
- **Livvic** is for everything you read at a glance: buttons, labels, figures and descriptions. It
  is a crisp humanist sans with a geometric lilt (an open single-storey g, a straight-tailed y).

Livvic replaced a stock rounded sans. It was chosen from about twenty candidates, each rendered
in the game's own HUD, fish card and market and checked at 1× for the smallest labels. It was the
one that kept the same comfort and clarity while adding character, and it has the lining, tabular
figures that counting pearls and XP need. It is loaded from Medium (body text keeps its weight)
to Bold, which also stands in for the extra-bold labels. The canvas and badge lettering (pearl
counts, badge banners) use it too.

## Sound

All sound is synthesised at runtime with the Web Audio API: there are no audio files. It is
built to feel natural rather than electronic:

- **Soft instruments:** musical notes are a physically modelled plucked string (Karplus–Strong,
  plucked from a triangle shape like a fingered harp string, with a round body under it),
  bells and chimes are modal (a few decaying partials, the higher ones dying first), and noise is
  pink or brown rather than harsh white noise. Every envelope is smooth, so nothing clicks.
- **Real-sounding water:** drops and splashes are clusters of tiny bubbles whose pitch rises as they
  ring, as real bubbles do. Small waves lap the bank, surf gathers, breaks and washes back, and
  droplets patter down after a splash.
- **Living creatures:** frogs and gulls are a pulsing voice shaped by throat formants, crickets are a
  tone gated into chirps of pulses, songbirds sing phrases of rising chirps, slurs and trills, and a
  dove coos across the pond.
- **A space for every water:** each one has its own generated reverb, from the open air of
  Coralspire to the cliff echoes of Frostveil and the long temple ring of Dragonmere.
- **Scenes that dissolve into each other:** travelling muffles the old water and lets it drift into
  its own echo while the new one opens up, and the reverb itself crossfades.
- **A living backdrop:** a quiet chord breathes under each scene and moves to a new chord every
  twenty seconds or so, one voice at a time.
- **Music that grows out of the water:** each water's music sits in its own key (C for the pond,
  the marsh and the lagoon, D for the fjord, B-flat for the sanctum), and everything musical in a
  catch is played in that key and in tune with the backdrop: the bite, the meter's chime, the
  reel's harp and drone, the catch, an escape, and the chimes for level-ups, badges, coins and the
  market. The backdrop's chord holds while a fish is on the line, so the fight's drone (on that
  chord's root and fifth) always agrees with it.
- **The fight:** you hear the water churned up by the fish, panned to where it pulls; the line
  humming under strain when the fish is outside the band; the reel's ratchet clicking in an even
"trrrr" as you wind (real metallic clicks scheduled ahead on the audio clock at the spool's rate, so
they never stutter), coasting down when you let go and clicking faster as drag when the fish runs; a harp
  climbing the water's scale as the ring fills; a soft drone that leans in as the ring fills and
  eases back (never drops out) while the fish slips out of the band; and a soft heartbeat when the
  fish is about to escape.
- **The landing:** the line hisses bar-taut and the rod groans as it hauls back; the fish breaks the
  surface with a deep gulp, a rushing sheet of spray and a patter of drops falling back from it as
  it rises (heavier for bigger and rarer fish); and it leaves the line for the catch card on a soft
  rush of air.
- **The catch blooms:** as the fish rises, the drone brightens and lingers a moment, and the backdrop
  itself swells and opens for a few seconds. A harp runs up the scale, quickening a little and growing louder as it
  climbs, and settles on a note of the backdrop's chord; then that chord rings out, rolled on the
  harp over a soft glow (single round tones that swell in and settle away, so nothing pulses or
  buzzes). Rarer fish add a chime, then a low root and a cascade of chimes, and the rarest a deep
  bell and a rumble of water. A fish that gets away lets the drone sigh down a step instead.
- **Bells that shimmer slowly:** each bell has a faint twin a fraction of a hertz away, like the
  slow shimmer of a real bell, rather than a fast warble on high notes.
- **The perfect catch:** the line whip-cracks with a quick rising chirp and a glassy bell, over a
  chord note that climbs the water's scale with each perfect catch in a row. Reeling in before a bite
  has its own short run of the ratchet and a whirr of line.
- **Gear with a voice of its own:** almost every rod, bobber and line sounds different, and the
  market never says how. A line sings as it flies out on the cast, a bobber announces itself as it
  lands, and a rod's reel turns with its own ratchet. Equip something new and listen. The starter
  kit keeps the plain sounds.
- **No two plays alike:** every effect is played as a fresh take, shifted a few cents in pitch, a
  touch louder or softer, its notes a few milliseconds early or late (anything played with the
  backdrop, like the catch's music, or a melody, like the Moon Palace's singing geodes, keeps its
  pitch). The sounds heard most (clicks and tabs, opening menus,
  buying, equipping, coins, a refusal, level-ups, the bite and the catch, pearls and the aquarium's
  little chimes) also rotate through several variants of their notes, in the same key and never the
  same one twice running, so buying bait five times in a row sounds like five purchases rather than
  one played five times.
- **Nothing piles up into one loud note:** sounds are laid on the audio clock, which a phone can stop
  while the game carries on (in the background, during a call, with the screen locked). Effects asked
  for while it stands still are let go rather than kept waiting, because otherwise they would all
  sound together the moment it woke, as one loud note rung out through the reverb. The touch that
  wakes the sound is still heard. The same effect asked for several times in one instant (one swipe
  gathering a heap of pearls, a shoal laying together) rolls out as a quick flurry, a few hundredths
  of a second apart, instead of stacking up.

| Water | Soundscape |
| --- | --- |
| Mistwillow Pond | Songbirds, a cooing dove, willow leaves stirring, fish rising |
| Lanternfen Marsh | Cricket chorus, frogs calling and answering, marsh bubbles |
| Coralspire Lagoon | Surf on the reef, distant gulls, palms in the breeze |
| Frostveil Fjord | Howling wind, ice chimes, groaning and singing ice, the aurora's hum |
| Dragonmere Sanctum | Temple wind chimes, a far-off temple bell, crackling lanterns |

A master chain softens the top end and glues everything with a gentle compressor and limiter.
Sound can be muted from the top bar.

## Starting up

![The splash on a computer and a phone: the title over a moonlit lake, the bar part filled and "Gathering the tackle…"](docs/screenshots/splash.jpg)

The game takes a few seconds to get ready (its scripts arrive, it builds the water, bakes the rod and
paints the first frames, its fonts arrive, and a player who is signed in looks at the cloud). So nobody
sees it half-built or taps it before it can answer, a splash covers it from the first paint until it can
be played: the title over a night lake, the moon and its reflection, a small bar and a line saying what
it is doing. Then it fades up and away. It is all in `index.html` (its styles at the top, its markup
before `#app`, and its script, `window.Splash`, just before the game's scripts).

- **The bar follows what is really happening.** The game's scripts fill the first 70%, each by its size
  as it arrives (from the browser's resource timings, so it moves on a slow connection); the game
  starting fills 8% more (`Splash.booted()`, the last line of `game.js`'s start); its first frames 10%
  (three smooth ones in a row, or 1.6 seconds at most, since the first frames are the heaviest); the
  fonts 6% (at most 2.5 seconds after the start); and the first look at the cloud the last 6% (at once
  for a player who isn't signed in; for one who is, at most 15 seconds online and 2.5 seconds offline). It edges on a little while it waits,
  never past the next step, and never goes back. It stays up at least 0.9 seconds, so a quick load
  doesn't flash it. The line under it says **Gathering the tackle…**, then **Painting the water…**,
  **Bringing your catch from the cloud…** while the cloud is slow (**Still bringing your catch from the
  cloud…** after six and a half seconds of it), and **Still on its way: the connection is slow…** after
  nine seconds without the game.
- **Nothing gets through.** Taps, clicks, wheel and keys are stopped before anything in the game hears
  them (listeners added before any game script runs), and the page behind is `inert`, so nothing can be
  focused. The browser's own keys (reload and the like) still work.
- **What waits for it.** Whatever the game shows on arriving (the welcome card for a new player, the
  news, the daily tides' card, toasts, badges) waits until it has lifted: `Splash.after(fn)` runs `fn`
  then (at once if it already has).
- **A newer save from another device** is put in place behind it, without reloading the page, so the
  game is shown with the player's latest progress from the start. If the cloud answers only after the
  splash has gone, the progress is swapped in place at the next calm moment (see
  [Playing on every device](#playing-on-every-device); `Sync.settled` is the promise the splash waits
  for). The saves the game makes by itself as it starts (the tanks catching up on the time away) don't
  count as the player's own changes.
- **If the game doesn't start** (a script failed to arrive, or one threw before the game could start),
  the splash says **Tidesong couldn't finish starting.** with **Try again** (reloads) and **Carry on**
  (lifts it anyway), and sends a `boot` [problem report](#problem-reports) with which scripts never
  came.
- **The fonts no longer hold up the first paint.** Their stylesheet loads alongside the page
  (`media="print"`, switched on when it arrives, with a `<noscript>` copy), and the splash waits for the
  faces the game uses most instead.
- **Reduced motion:** the stars, the reflection's shimmer and the bar's glint keep still, and the title
  fades in and out without rising.

**Adding a script:** add its file name and its size in KB to `W` in the splash's script, so the bar
counts it (one missing from the table still loads, it just doesn't move the bar).

## Project structure

```text
index.html          Page markup and all styling (HUD, reel slider and ring, panels), and the splash (its script runs first)
js/
  report.js         Problem reports: errors caught, kept on the device, sent to the cloud; the owner's viewer
  data.js           Rarities, species, the six waters and their odds, reel tuning, XP curve
  events-data.js    The weekly events' calendar: holidays, the 53 weeks, festival fish, prizes (plain data)
  audio.js          Synthesised sound: instruments, water, creatures, spaces, ambience and the fight
  voices.js         The gear's own voices: each line's cast, each bobber's landing, each rod's reel
  fish-art.js       Procedural drawings of the first 58 species, their rarity auras and the shared painting kit
  fish-art3.js      The seventh water's 19 species (see Off the map), painted with the same kit
  fish-art2.js      Series 2: the 92 newer species, painted with the same kit (a fish painter, fin and tail
                    shapes, patterns, eels) and their boxes, measured over a swim cycle
  fish-gl.js        WebGL lighting engine for painted sprites (fish and bobbers)
  flourish.js       Rare per-water moments (frog, gull, dolphins, owl, whale, dragon and more)
  docks.js          The dock you fish from, dressed and lit for each water
  scenes.js         The six painted, animated waters and each water's light
  water-gl.js       WebGL sky and water, underwater fish shadow, bloom, god rays, haze
  fog-gl.js         WebGL volumetric sea fog (Sirensong Cove, Rich graphics only)
  snapart.js        The perfect catch's tapping hand (the lesson, and the introduction card's loop)
  worldmap.js       The map of waters, living: the painted island, fog over closed waters, each water's lights,
                    life at sea, a water's fog lifting and the seventh water rising (game.js builds its markers and panel)
  gear.js           Rod, bobber and line catalogue, and the code that draws and lights bobbers and lines
  rods.js           Rod modelling: materials, baked surfaces, lighting, guides, reels, ornaments, effects
  ui.js             Interface motion: cards glide to new sizes, new sections slide in, panels come and go, places are visited
  badges.js         Badges and the scrapbook: the catalogue, counters, medal art, unlock moment, the book
  tides.js          The daily tides: the round of seven, the tide's card and its scrapbook page
  sync.js           Your progress on every device: signing in, the cloud save, copying a save by hand
  avatars.js        Avatars: the twelve to choose and the 22 earned with badges (their art), Your angler, the reveal
  board.js          The leaderboards: your entry from the save, sending it up, the boards and their page
  social.js         The Anglers' Lodge: your showcase and link, visiting friends, the visitors' book, friend
                    requests, finding anglers, and who's playing now
  profile.js        A friend's card: their figures beside yours, their badges, a window onto their aquarium
  trade.js          Trading: offers and what they're worth, setting things aside, accepting, counter-offers,
                    getting paid, giving back, and looking over every offer the cloud hands over (Trade.sane)
  market.js         The Lodge's Marketplace: the board and its search, For you, your offers, history, an offer,
                    the composer and its picker
  notify.js         Notifications: the invitation, the Settings, this device's push address and the aquarium's plan
  stickers.js       Tank stickers, given between friends: the catalogue and their die-cut art
  shop.js           The Driftwood Market: bait, gear, aquariums and decorations
  tank-env.js       The six aquariums: glass, water, sand, plants and decor that can be touched
  tank-gl.js        The aquariums' light and glass on the GPU: caustics, shafts, bloom, lensing, glass
  deco.js           Aquarium decorations: the catalogue, their art, places for fish, taps and comfort
  tank.js           The aquarium's life: swimming, temperaments, meetings, bonds, pearls, feeding, Moonlilies and young
  app.js            Tidesong as an app: the offline worker's registration, the install offer, the install sheet
  events.js         The weekly events' engine: which week it is, its effects on the game, tasks, tournaments and prizes
  festival.js       The weekly events on screen: the week's card, results, the medallion, the Lodge's Events page
  game.js           Game loop, cast, bite, reel and catch logic, input, saving, map and journal
manifest.webmanifest  The app's name, colours, icons and store-style screenshots
sw.js               The service worker: the game's files kept for offline play, fonts kept, the cloud left alone;
                    notifications shown, and a tap opening the game where it points
icons/              The app icon (any, maskable, Apple), the notification badge, the favicon and the install screenshots
img/map/            The map's island, painted offline: the whole map, its fog, and the seventh water's island and volcano
tools/worldmap/     The map's painter (paint.js) and the script that bakes it into img/map/ (bake.js)
notifier/           The notification sender, run by GitHub Actions (.github/workflows/notify.yml): what is due,
                    what to say (logic.mjs, tested in test.mjs) and sending it by Web Push (run.mjs, send.mjs);
                    then the tournaments' referee (referee.mjs, tested in test-referee.mjs; judge.mjs) and
                    the Marketplace's caretaker, clearing old offers (tidy.mjs, tested in test-run.mjs), each
                    run only as often as it needs (chores.mjs, tested in test-chores.mjs)
visit/
  index.html        The page a friend's aquarium link points to: its own preview, then on to the game
docs/
  social-preview.jpg  The 1200×630 banner shown when the site's link is shared
  visit-preview.jpg   The 1200×630 invitation shown when a friend's aquarium link is shared
  screenshots/        Images used in this README
```

### Link previews

`index.html` carries Open Graph and Twitter card tags, so a shared link to the hosted site
(`https://vuvrtroopers.github.io/Tidesong-Fishing/`) shows a title, a short description and the
banner in `docs/social-preview.jpg`. If the site moves, update the absolute URLs in those tags.

![The link preview banner](docs/social-preview.jpg)

A friend's aquarium link (`…/Tidesong-Fishing/visit/?a=K7QM2P`) points at `visit/index.html`, which has
tags of its own: "You're invited: come and see my aquarium!" over `docs/visit-preview.jpg`. A person
opening the link is usually sent straight on to the game with `?visit=K7QM2P`, which opens that
aquarium; where the link has opened outside the app they play in, the page helps first (see
[Visiting friends](#visiting-friends)).

![The invitation shown when a friend's aquarium link is shared](docs/visit-preview.jpg)

### Scripts and saves

Scripts load in the order above as plain `<script>` tags (after the splash's own script, then
`report.js`, so it hears of problems while the rest start), and each file exposes one global (`FishArt`, `WaterGL`, `Gear` and so on). Saves are stored in `localStorage` under
`tidesong.save.v1`.

## Tuning the game

Most balance lives in `js/data.js`:

| What | Where |
| --- | --- |
| Bite odds per water | `LOCATIONS[].rarity` (which rarity bites) and `LOCATIONS[].fish` (which species) |
| Unlock levels and XP curve | `LOCATIONS[].level` and `xpForLevel()` |
| Fight difficulty | `REEL`, per rarity: fill and drain rates, and how fast, how far and how erratically the fish moves (`reach`, `shake`). The band's width is `REEL_BAND`, the same for every fish |
| Band feel | `BAND_PHYS`: acceleration while holding, sink speed, drag |
| The ring | `REEL_START` (starting fill), `REEL_ESCAPE` (the red mark), `REEL_GRACE` |
| Fish prices | `VALUE` (base price per rarity) and each species' `worth`, `kg` and `cm` ranges |
| Shimmer | `SHIMMER`: how many fish carry it (`q`), what a shimmering fish is worth (`mult`) and the Moonpearls it makes in a tank (`pearls`), by form |
| Bait | `BAITS`: pack size, price, odds boost per rarity, bite speed-up |
| Aquarium sizes and prices | `TANKS` |
| Tiring line in stalled fights | `REEL_STRAIN`: grace before it can start, seconds without a new high, seconds per extra 100% drain |

The perfect catch's timing is `SNAP` in `js/game.js`: for each rarity, the window with one Heirloom
rank and how much each further rank adds; the touch and 30-frame allowances; and the lesson's window,
slow motion and number of tries.

The gear tier ladder (boost, price and level for each tier) is `TIERS` at the top of `js/gear.js`.
Each piece in the catalogue below it names its theme and tier and takes everything else from the
ladder. If you change the ladder, retune the Legendary and Extreme rows of `REEL` with it. Each water's colours and light are in `PAL` in
`js/scenes.js`.

In `js/tank.js`, `TR` holds each species' temperament, `PEARL_K` and `PEARL_EXP` the pearls a fish
makes an hour from its sale price, `MOOD` how food, company and decorations scale that, `BOND_PACE` how
fast friendships grow, `DROP` the usual size of a pearl dropped while you watch, `BED_HOURS` how much
each tank's sand holds, and
`affinity()` how readily two fish bond.

The badge catalogue is built at the top of `js/badges.js` with `add()` and `ladder()`. Each badge names
its page, grade, glyph, what it measures and its goal. `GLYPH` holds the engraved icons.

## Installing it as an app

Tidesong is a Progressive Web App: it can be installed from the browser, and then has its own icon on
the home screen, the Start menu or the dock, opens full screen with no browser bars, and plays
offline. It is the same game, updated the moment the site is.

- **The icon** is a koi leaping across a moonlit pond, painted by the game's own fish renderer, in
  every shape the platforms want: a rounded one, a maskable one (Android trims it to its own shape;
  the koi stays inside the safe circle) and Apple's.
- **Install** is in the Settings (an **App** group). Where the browser offers to install the game
  (Chrome and Edge on Android, Windows, macOS and Linux), it makes that offer in a tap. On iPhone and
  iPad, which have no offer to make, it opens a short guide: tap **Share**, then **Add to Home
  Screen**, then **Add**. Other browsers get the steps for their own menus; a social app's own
  browser (Instagram, Facebook, TikTok) is told to open the game in Safari or Chrome first; Firefox on
  a computer, which can't install web apps, suggests Chrome, Edge or Safari. In the installed app the
  row simply says **Installed**.
- **An invitation**, once a player has settled in (a dozen minutes of play and ten fish), in a
  browser that installs in a tap or a few clear steps: a card like the sign-in reminder's, at a calm
  moment, never over another card or within three minutes of the reminder, with **Install** (or
  **Show me how** on iPhone) and **Not now**. If not taken up, once more an hour and a half of play
  later, and never again. Kept on the device (`tidesong.appnag.v1`).
- **Your progress** is shared between the browser and the installed app on Android and computers. On
  iPhone and iPad the home-screen app keeps its own save, apart from Safari's, so the guide there asks
  a player who hasn't signed in to sign in first (and once more in the app): their progress then
  comes along through the cloud.
- **Offline** (`sw.js`): the game's own files come from the network first, so an update pushed to the
  site arrives the next time it is opened, and each is kept; with no connection the kept copies are
  used, and the core files are kept the moment it installs, so it opens offline from the first.
  Fonts are kept once fetched. Sign-in, cloud saves, the leaderboards and friends' aquariums go
  straight to the network, and offline say the cloud can't be reached, as ever. `VERSION` at the top
  of `sw.js` only needs changing to throw every kept copy away.
- **Links:** a friend's aquarium link opens in the installed app on Android (it is within the app's
  scope), and opening the app again brings back the running one (`launch_handler`).
- **Its identity** (`id` in `manifest.webmanifest`) is `/Tidesong-Fishing/`. Browsers resolve a
  manifest's `id` against the site's origin, not the manifest's folder, so `"./"` or `"/"` would mean
  `https://vuvrtroopers.github.io/`, the same identity as every other app on that address that does
  the same, and the browser would take them for one app (installing one over the other, or opening
  the wrong one). The `id` must never change again: a browser treats a new one as a different app,
  and a copy installed under the old one stops receiving the manifest's updates until it is
  uninstalled and installed again. Everything else on the address is still shared with the other
  apps: storage (every key here starts `tidesong.`), and the offline caches (the worker only ever
  clears its own, `tidesong-…`); the worker itself only covers `/Tidesong-Fishing/`.
- **The app stores:** the same app can be packaged for Google Play and the Microsoft Store with
  PWABuilder (pwabuilder.com), from the live site's address.

## Playing on every device

Players can sign in with Google (Facebook and Apple are built in and switched on in `PROVIDERS` at the
top of `js/sync.js` once they are set up in Firebase) and their progress follows them between
devices. It is offered on the welcome card (a row under **Start fishing**), on the wheel (**Account**),
in the settings, and as a cloud button in the headers of the market, the aquarium and the scrapbook
(each with a tiny pearl on it until the bonus is claimed). Every cloud opens the account sheet: why to
sign in, the **Sign in with Google** button and the pearls, or, once signed in, the account, when it
last synced and a **Sign out** button, with a note once the thank-you pearls have arrived. Signing in
gives **1,500 Moonpearls**, once. They belong to the account's progress, whichever device it comes from: every save
the cloud keeps has had them, so a save sent up without them (a first sign-in) gets them then, and a save that has had them never gets
them again, from any account. A sign-in that had to go by redirect (a browser that blocks the
sign-in window) is picked up when the page comes back.

- **Backend:** Firebase Authentication and one Firestore document per player (`saves/{uid}`), written
  only by that player (`firestore.rules`), plus the leaderboard entries (`board/{uid}`) and the
  aquariums open to visitors (`aquaria/{code}`, see [Visiting friends](#visiting-friends)). Firebase is loaded from Google's CDN only when a sign-in
  button is on screen or for a player who has signed in before, so nobody else downloads it.
- **The cloud is the one true copy.** A signed-in player's progress is whatever the cloud holds, and
  the game never asks which copy to keep. A device sends its changes only on top of the version it last
  saw (writes are transactions that refuse to replace anything newer), so nothing done on one device
  can be undone by going back to another: a device that was left behind, or played offline on an older
  copy, carries on from the cloud's newer progress, and says so ("What you did here since was on an
  older copy of your game, so it carries on from the newer one.").
- **No reloads.** The cloud's progress is put in place in the running game (`swapSave` in
  `js/game.js`, `Tank.reload()` for the aquarium). While the splash is up it happens at once. In play
  it waits for a calm moment: no menu, catch card, wheel, map or aquarium open, not visiting, no fish
  on the line, and no tap in the last moment. A line waiting for a bite stays out when the water is
  the same. The message "Your progress from your other device (Windows, in a browser) is here." says
  it has happened, naming where that progress was made (each save carries it, `sum.from`: the kind of
  device and whether it is the installed app or a browser, nothing more), so a copy left open
  somewhere can be found. If the swap can't be made, the game falls back to reloading with the cloud's
  progress.
- **Live follow.** While the game is open it listens to the cloud (`onSnapshot`), so progress made on
  another device arrives within moments, and on coming back to the game it looks again. The splash
  waits up to 15 seconds for the cloud's answer (2.5 offline) so the game normally opens on the newest
  progress; the Firebase scripts are fetched early for players who have signed in before
  (`modulepreload` in the page's head).
- **What gets sent.** A change is the player's own when someone has tapped or pressed a key in that
  copy of the game in the last 20 seconds (a sale, a catch, a purchase, a setting), or it settles a
  trade (collecting or paying back, which the cloud's offer records at the same moment). It goes up two
  seconds after the last such change, so a run of them goes together, but never more than six seconds
  after the first; the game's own saves never put it off. Everything the game does by itself (the
  aquarium's clock, a friend's note or cheer taken in, a badge, an event's results) is the same on
  every device signed in, and goes up with the player's next change rather than on its own. So a copy
  left open and untouched (a tab on a computer, Safari beside the installed app on an iPhone, which
  keep separate storage) writes nothing, and can't send its progress over the device being played.
- **Late answers are passed over.** The cloud's version time only ever grows, so a copy older than the
  one this device last sent or took is not news: a look at the cloud that answered late, or a live
  update that arrived after the device's next save had already gone up (on a phone's connection, a
  second or two). Taking it would undo what the player had just done (a setting changed back) and
  claim it came from another device; the game ignores it (`Sync.stales` counts them, for the tests).
  Only a copy read inside a send's own transaction, which is the cloud as it is now, can move it on.
- **Signing in on a device with its own game.** When a device that was played signed out signs in to
  an account that already has progress, a card says so: the account's progress (level, pearls, fish
  kept, kinds found, when it was last played) and that this device's game, played signed out, can't
  join it. **Play my account** puts the account's progress here; **Stay signed out** keeps this
  device's game and signs out again. A device with hardly any play, or an account with no progress
  yet, simply goes ahead.
- **Signing out** keeps the progress on that device and stops syncing it.
- **The one way to lose a change:** if the game is closed within about two seconds of a change, before
  it was sent, and another device then plays first, that change is gone, because the other device's
  newer progress wins.
- **A reminder:** a player who has fished a good while without signing in is reminded, gently. At a
  calm moment (no fish on the line, no menu open) a card slips down from beside the wheel with the
  pearls on it ("Keep your catch safe … We'll add 1,500 Moonpearls to your purse as a thank-you"), a
  **Sign in with Google** button and **Not now**; it leaves by itself after 16 seconds, a thin line
  along its foot running down to show how long (it waits while touched). The first comes after eight
  minutes of play and five fish, the next after 25 more minutes, then an hour, then two hours, and no
  more after that. Only time playing counts (the game in view and touched in the last two minutes),
  kept on the device (`tidesong.nag.v1`). Signing in, anywhere, ends them; in an app's own browser it
  offers **How to sign in** instead, which opens the account sheet.
- **Setting up Firebase:** enable Google under Authentication → Sign-in method, add the site's domain
  (`vuvrtroopers.github.io`) under Authentication → Settings → Authorized domains, create the Firestore
  database and paste `firestore.rules` into its Rules tab.

### Keeping the cloud honest

The cloud's rules (`firestore.rules`) let each player write only their own save, board entry, cup
entries and trade offers, but anyone with the site's Firebase settings (which every web page has to hand out) could
write those with a script instead of the game. **App Check** closes that door: every request to the
cloud carries a short-lived token showing it comes from the game on its own site, issued after an
invisible reCAPTCHA Enterprise check (no puzzles), and once enforcement is on the cloud refuses
requests without one. It is started in `Sync.backend()` (`js/sync.js`) before anything else touches
the cloud, with the site key in `APP_CHECK_KEY` (public by design); if its script can't load, the game
carries on as before, which works until enforcement is on. Its corner badge is hidden and the notice
Google asks for in its place sits at the foot of the account sheet. The tournaments' referee
([Tournaments](#tournaments)) does the rest: App Check stops scripts, the referee checks what the game sent.

- **Setting it up:** in Google Cloud, Security → reCAPTCHA, a website key for `vuvrtroopers.github.io`
  (and `localhost`) with the checkbox challenge off; in Firebase, App Check → Apps → the web app →
  reCAPTCHA Enterprise, with that key (a token lifetime of a day is plenty).
- **Testing on your own computer:** on `localhost` or `127.0.0.1` the game uses App Check's debug mode.
  Open it there, sign in, and the browser console prints *App Check debug token: …*; add it once under
  App Check → Apps → the web app's menu → **Manage debug tokens**. Keep it private: it stands in for
  the game. A new browser profile prints a new one.
- **Turning it on:** App Check → APIs → Cloud Firestore shows how many requests come with a valid
  token. Once nearly all do (give it a week, so players' open copies of the old page have reloaded),
  press **Enforce**. Authentication can be enforced the same way. Enforcement can be switched off
  again at any time from the same page.
- **Its limit:** reCAPTCHA Enterprise assesses 10,000 tokens a month free, without billing. Each
  player's game asks for one when it opens and once a day after; past the limit no new tokens are
  issued until the month turns, so with enforcement on, watch the count (Security → reCAPTCHA → the
  key's metrics) as the game grows, and add billing before it nears the limit.

### Moving a save by hand

Google won't sign in inside an app's own browser (Snapchat's, Instagram's, Facebook's, TikTok's and
the like), so a game opened from a link in one of those apps can't be saved to an account there. The
account sheet has **Copy save** and **Paste a save** for that, and in an app's browser
it says so in place of the sign-in buttons (the welcome card offers **Open in browser**). Signed in,
the sheet offers only **Copy save**: the account's progress lives in the cloud, so loading a save
code is refused until the player signs out.

- **Copy save** shows the whole save as one dense code (compressed and written in letters and
  digits, starting `TS1.`) and copies it; where an app's browser won't let a page copy, the code is
  selected for you to copy from the menu. In an app's browser it also offers **Open in browser**,
  which hands the game to the phone's own browser (Safari on iOS 17 and later, the default browser
  on Android).
- **Paste a save**, in the other browser, reads the code, shows the progress it holds beside what is
  here (level, pearls, fish), and loads it with **Load this save**. A code that was cut short is
  caught and you are asked to copy it again. Once loaded, signing in keeps it safe in the cloud (to
  an account with no progress of its own yet).

## Gift links

`claim/` is a link for rewarding players: https://vuvrtroopers.github.io/Tidesong-Fishing/claim/ shows
a preview card ("Come Back and Claim your 500 FREE Moon-Pearls!", `docs/claim-preview.jpg`) where links
are shared, and sends whoever opens it to the game with `?gift=playtest500`. The game adds the gift's
pearls once per save and remembers it, so opening the link again only says it was already claimed.
`decor/` is the same for the decorations update:
https://vuvrtroopers.github.io/Tidesong-Fishing/decor/ shows "NEW: Decorate your tanks! Claim 300 FREE
Moon-Pearls" over a decorated Coral Reef (`docs/decor-preview.jpg`) and sends players to the game with
`?gift=decor300`, which adds 300 Moonpearls and points them to the market's Decor tab. Each gift is
claimed separately, so a player who took the first can still take this one.
`new/` is the link for Series 2 and everything since:
https://vuvrtroopers.github.io/Tidesong-Fishing/new/ shows "NEW: 150 Fish to Catch! Claim 2,000 FREE
Moon-Pearls" over a moonlit shoal around a Prismatic Gate Carp, with a song drifting in from off the
edge (`docs/catch150-preview.jpg`; the mermaid is kept a surprise, only hinted at), and sends players to
the game with `?gift=catch150`. That gift is a welcome
gift: instead of a toast, it opens the welcome card for what is new ("The tide has turned", even for an
angler who has seen it before, and after the intro for a newcomer), with the 2,000 Moonpearls counted
into the purse on a plaque at its top, and the daily tide's card follows it.
Gifts are listed in `GIFTS` in `js/game.js`; give one an `until` date to close it, or `welcome: true`
to show it on the welcome card. The game runs in
the browser with no server, so a gift is once per player's save rather than once in the world: someone
could claim it again in another browser or after clearing their save.

## Notifications

While the game is closed, Tidesong can tell a player, as any phone app would, when their aquarium
needs them: one quiet notification at a time, a few a day at most, never at night.

![Asked at a moment it makes sense, with the very notification it offers; and their place in the Settings](docs/screenshots/notifications.jpg)

**What they say**

| When | Notification | A tap opens |
| --- | --- | --- |
| A tank's fish grow hungry | **Your fish are hungry** · The fish in your Reed Tank could use a meal. | That tank |
| A tank's sand fills with Moonpearls (its fish pause until gathered) | **Your Moonpearls are ready** · About 1,240 Moonpearls are waiting to be gathered. | That tank |
| A Moonlily closes and leaves a young one | **New life in your aquarium** · Your Koi pair's Moonlily has closed, and a young one is waiting to meet you. | That tank |
| Friends feed your fish, send gifts or add you | **Your friends stopped by** · Zoe fed your fish, and Mira, Jun and 10 others sent you 12 gifts. | The Lodge (or the gift box, for gifts alone) |
| A trade offer or counter-offer arrives, or yours is accepted or declined | **Mira sent you a trade offer** · See what they're offering in the Lodge Marketplace. (**Jun accepted your offer** · Your trade is done. Come and collect what they paid.) | The Marketplace |

- **One, not twelve.** Friends' visits are summed up in a single notification that says it all
  ("12 gifts are waiting for you · From Mira, Jun and 10 others"), sent a few minutes after the first
  so the rest come along, and at most every three hours; a later one replaces the earlier in the tray.
  Care news due within an hour and a half of each other goes as one ("Your fish in the Glass Bowl and
  Reed Tank are hungry, and about 1,240 Moonpearls are ready to gather"). A Moonlily that faded is
  never announced.
- **Never in the way.** Nothing between 10 pm and 8 am in the player's own time zone (it waits for
  the morning; **Quiet at night** can be turned off), no more than four a day, and nothing while they
  are playing (the game says it itself). What was so as they left (a tank already hungry, a full
  sand) they saw in the game: it is mentioned only if it is still so two hours later. News that would
  arrive over a day late is dropped rather than sent out of date, and a tank a friend has fed since
  is not hungry after all.
- **Polished:** the game's icon, a monochrome koi-and-moon badge for Android's status bar
  (`icons/badge-96.png`), a number on the app's icon where the system shows one, and every
  notification cleared from the tray the moment the game is opened. One that arrives while the game
  is open becomes a word in the game instead.

**Asking.** Never cold, and never the browser's own question out of the blue. A small card slides
down from the top, like a notification itself, at a moment the offer makes sense: just after feeding
the fish ("Know when they're hungry"), planting a Moonlily ("Be there when it closes"), gathering a
sweep of pearls, sending a gift, sharing the aquarium or making a friend. It shows the very
notification it offers, drawn from the player's own aquarium, with **Turn on** and **Not now**, and
leaves by itself. Turned on, it says so in place and goes. Not in a player's first sitting, each
moment once, three days apart, three times at most, and never again after two "Not now"s.
Notifications come with an account, so a player who isn't signed in is offered **Sign in to turn on**
(and asked straight after); on iPhone and iPad, where they come from the Home Screen app (iOS 16.4
and later), **Show me how** opens the guide to adding it. Settings › **Notifications** turns them on
or off for the device, and each kind (hungry fish, Moonpearls, new life, friends, gifts and trades) and the
quiet night on its own; blocked in the browser, it says how to allow them.

**How it works**

- The game works out ahead what will happen in the aquarium while the player is away
  (`Tank.forecast`: when each tank grows hungry, when its sand fills and how much it holds then, how
  each Moonlily will end, as each lily's outcome is drawn when it is planted) and keeps it in the
  cloud, `push/{uid}`, with each device's push address, the player's choices and time zone, and when
  they were last playing. It rewrites it whenever it changes (`js/notify.js`).
- A friend who leaves a note (a meal, a gift, a friendship) nudges `push/{their uid}`, so it is looked
  at within minutes; the nudge carries nothing but the time. While the game is out of sight, friends'
  notes stay in the cloud for the sender to sum up, and are taken into the game when it is back. The
  sender remembers each note it has told of by its name and its time, so a friend who comes back and
  feeds the same tank tomorrow is told of again.
- **The sender** (`notifier/`) is a small Node program that GitHub Actions runs every quarter of an
  hour (`.github/workflows/notify.yml`), started by an outside timer ([step 5](#notifications) below;
  GitHub's own schedule is the fallback). It reads what is due, decides what to say (`logic.mjs`, every
  rule above, tested in `test.mjs`), and sends it by Web Push (encrypted for the device, signed with
  the game's own key), only to the browsers' push services, forgetting a device whose address has
  gone. Its log says how many, never who. The same job then runs the tournaments' referee
  (`judge.mjs`, see [Tournaments](#tournaments)) and the Marketplace's caretaker (`tidy.mjs`, see
  [The Marketplace](#the-marketplace-trading-with-other-anglers)), with the same secret. Those two read
  far more each time than the sender does (every older offer, every entry in three weeks' cups), so
  they run only as often as they need (`chores.mjs`): the caretaker every six hours, the referee every
  hour and every quarter of an hour around a cup's close, which costs them about a quarter and a
  twenty-fourth of the reads they would make every quarter of an hour. When each last ran is kept in
  `meta/chores`. Trade news
  (an offer or counter-offer for a player, theirs accepted or declined) is read from the offers
  themselves and summed up with friends' notes, in the same single notification.
- The signing key is made the first time the sender runs and kept in Firestore (`meta/pushKey`, which
  only the sender can read; its public half, `meta/push`, is what the game subscribes with). Until
  then the game doesn't offer notifications at all.

**Setting it up, once**

1. Firebase console › Project settings › **Service accounts** › **Generate new private key**: a JSON
   file downloads. Keep it private.
2. GitHub › this repository › Settings › Secrets and variables › Actions › **New repository secret**:
   name `FIREBASE_SERVICE_ACCOUNT`, and paste the whole JSON file as the value.
3. Publish the latest `firestore.rules` (Firebase console › Firestore › Rules, paste, **Publish**).
4. Actions › **Notifications** › **Run workflow**, once: it makes the key. A few minutes later the
   game offers notifications. From then on GitHub's own schedule runs it.
5. **Keep it on time with an outside timer.** GitHub's schedule asks for a run every 15 minutes, but
   in practice GitHub starts it only every few hours (5 to 13 hours apart in December 2026), so a
   trade offer or a friend's visit could be told hours late. A free timer service that starts the job
   every 15 minutes fixes that:
   1. **A key for the timer.** GitHub › your picture › Settings › Developer settings › Personal access
      tokens › **Fine-grained tokens** › **Generate new token**. Name it "Tidesong notifications
      timer", choose the longest expiry offered, and under **Repository access** choose **Only select
      repositories** and this repository. Under **Permissions**, set **Actions** to **Read and write**
      and leave everything else as it is. Generate it and copy it (it starts `github_pat_`); GitHub
      shows it only once.
   2. **The timer.** Make a free account at [cron-job.org](https://cron-job.org) and create a cron job:
      - URL: `https://api.github.com/repos/VUVRTroopers/tidesong-fishing/actions/workflows/notify.yml/dispatches`
      - Schedule: every 15 minutes
      - Request method **POST**, with these headers: `Authorization` = `Bearer ` and the token;
        `Accept` = `application/vnd.github+json`; `X-GitHub-Api-Version` = `2022-11-28`;
        `Content-Type` = `application/json`. Request body: `{"ref":"main"}`
      - Turn on the email for failed runs.
   3. **Keeping it switched on.** A second cron job, once a day: the same headers, method **PUT**, no
      body, URL `https://api.github.com/repos/VUVRTroopers/tidesong-fishing/actions/workflows/notify.yml/enable`.
      GitHub switches the job off in a public repository after 60 days without a commit, and this
      switches it back on (it does nothing while it is on).
   4. **Check it.** The first job's test run should answer **204**, and a minute later Actions shows a
      Notifications run started by `workflow_dispatch`.

   The token can only work this repository's Actions (start, cancel, switch on or off and delete its
   runs, and read their logs, which are public anyway). It can't change the code, read the secret or
   touch the game's data. If it is ever exposed, delete it in GitHub's settings and make another. When
   it expires the timer's runs fail (the email says so) and notifications fall back to GitHub's
   schedule until a new token is pasted into both jobs. Runs never overlap, however they are started
   (the workflow takes them one at a time), and each takes about 20 seconds of Actions time, which is
   free for a public repository.

The sender works on Firebase's free plan.
`node --test test.mjs test-run.mjs test-chores.mjs test-referee.mjs` in `notifier/` runs its tests; `DRY=1 node send.mjs` decides
without sending or writing.

## Problem reports

When something goes wrong in a player's game, it is noted on the device and sent to the cloud, so it
can be found and fixed without the player having to describe it (`js/report.js`).

- **What is caught:** any error the game doesn't handle, any promise that fails with nobody to hear
  it, and the aquarium's own troubles: a frame that throws (`tank`), a fish whose position stops
  being a number (`tank`, "A fish lost its place", with what the fish was doing), and an aquarium
  that throws a dozen frames in a row, which would look frozen (`freeze`), and a game that never
  started (`boot`, from the [splash](#starting-up), with which scripts never came), and one of the
  game's own scripts that didn't arrive (`load`, with what the site said when asked for it again: a
  status such as 200 or 404, or that it couldn't be reached), and a tournament result that couldn't be
  read three times running (`error` in "tournament results", with the cup and the step that failed),
  and a device's own changes being set aside for newer progress from another device (`error` in
  "sync", with where each was made, whether the newer one came from this same device, and how far
  ahead it was). The browser's own noise
  (a `ResizeObserver` loop, other people's scripts such as extensions) is left out.
- **What a report says:** the kind of problem, where, the message and the top of the stack (this
  game's files only), how many times it happened, which copy of the game it was (when the site was
  last published), the device's browser and screen, whether it is the installed app, whether it is
  online, and a few words about what the game was doing: its phase, the water, the level, how many fish
  and tanks, which menu was open, and the aquarium's state (which tank, which view, whether a fish was
  being moved or decor placed, whether it was a friend's aquarium). An install id, random and kept on
  the device, groups reports from one phone. **Never** the player's name, account, save or fish.
- **How often:** each problem once a session (repeats are counted in it, sent a moment later so a
  burst arrives with its count), and at most eight a session. Reports that couldn't be sent
  (offline, or the game closed too soon) go the next time it opens, if under a week old.
- **The player's say:** Settings › Help › **Send problem reports** turns sending off; **Problems on
  this device** copies the device's log (the latest 30) to send by hand.
- **The aquarium mends itself:** a frame that throws puts every fish back in the water, and a dozen in
  a row rebuild the aquarium's view from the save, so a problem shows as a blink, not a frozen tank.
- **The game plays on without its sound:** if the sound file (`js/audio.js`) doesn't arrive, a silent
  stand-in takes its place, so casting and reeling still work, and the file is asked for twice more
  (2 and 10 seconds in). If it comes, the gear voices follow and the sound starts at the next tap.

**Reading them.** Open the game with `#reports` at the end of the address
(`https://vuvrtroopers.github.io/Tidesong-Fishing/#reports`) and sign in. The reports come grouped by
problem, the most frequent first, each with how many times, on how many devices, from which copies of
the game and when; open one for its stack, its context and the browser. **Copy all as text** puts the
lot on the clipboard, ready to paste into a conversation or an issue. Only the game's owner can read
them; setting that up, once:

1. Publish the latest `firestore.rules` (Firebase console › Firestore › Rules, paste, **Publish**).
   It lets anyone add a report of the right shape and size (nothing else), and only an owner read
   or delete them.
2. Open the game with `#reports` and sign in. The viewer says the cloud said no and shows your
   account's id (`admins/<your id>`).
3. In Firebase console › Firestore › Data, start a collection `admins` and add a document whose id is
   that id (it needs no fields; add any one if the console insists). Then **Try again**.

Reports go to Firestore rather than GitHub because sending to GitHub from a player's browser would
mean putting a GitHub token inside the game, where anyone could take it. With Firestore the rules
decide what may be written, and nothing secret is in the page.

## Testing shortcuts

Add `#dev` to the URL to unlock every water, jump to level 26 (so Heirloom gear can be bought) and
show buttons that choose the rarity of the next bite or grant 50,000 Moonpearls.

In the browser console:

| Command | Effect |
| --- | --- |
| `Tidesong.hook('dolphin')` | The next bite is that species (any id from `SPECIES`) |
| `Tidesong.hookRarity('epic')` | The next bite is a random species of that rarity |
| `Tidesong.land()` | Wins the fight on the line now, to see a landing |
| `Tidesong.say('Hello')` | Shows a message (a toast), to see how one lands, stacks and leaves; a colour such as `'#ff9a8a'` and a time in ms may follow, then where tapping it leads, such as `'shop:bait'` |
| `Tidesong.goTo('lodge:events')` | Goes where a message would lead: `tank`, `tank:2`, `tanks`, `gifts`, `shop:rods:#6` (a tier) or `shop:bait:worm` (an item), `map`, `journal`, `book`, `book:tides`, `cloud`, `settings:app`, `lodge:friends`, `lodge:events`, `market:inbox`, `market:history` |
| `Tidesong.__bite()` | While waiting, the fish bites now (with Heirloom gear, the perfect catch's moment opens); `Tidesong.__bite(3000)` holds the moment open 3 seconds |
| `Tidesong.__snap()` | The perfect catch: Heirloom ranks on, the moment's state, the run and lesson, the window for each rarity, and in `save` the Settings switch (`off`), the bites let go by in a row (`quiet`) and whether the reminder has been seen (`told`) |
| `Tidesong.__scuff('rods')` | Scuffs the rod you have on (or `'bobbers'`, `'lines'`), which then looks worn on the water; with nothing, lists what is scuffed |
| `Tidesong.__lose()` | During a fight, the fish gets away on the next step; `Tidesong.__lose(true)` with the line giving way |
| `Tidesong.glimpse()` | The fish on the line (or the next one) shows itself as soon as it can, whatever its rarity |
| `Tidesong.aim()` | The next cast comes down on something floating in this water; `Tidesong.aim(0.6, 0.3)` aims it at a point (across, and down from the horizon) |
| `Tidesong.addXp(500)` | Grants XP |
| `Tidesong.addPearls(1000)` | Grants Moonpearls |
| `Tidesong.flourish('frog')` | Plays a water's rare moment now: `frog`, `dragonfly`, `fishjump`, `owl`, `wisp`, `gull`, `dolphins`, `shootingstar`, `whale`, `crane` or `dragon` (at the matching water) |
| `Tank._debug.feed()` | Feeds the tank in view (it has the same 30-second wait for that tank as the button) |
| `Tank.settle(Date.now() + 6 * 3600e3)` | Lets six hours pass for the tanks (pearls and bonds), then open one |
| `Tidesong.badges()` | Earns every badge, to see all the medals; `Tidesong.badges(['first-catch'])` earns just those |
| `Badges.open('level-60')` | Opens the scrapbook at a badge |
| `Tidesong.nagNow()` | Brings the sign-in reminder at the next calm moment (for a player with five fish, not signed in) |
| `Tidesong.shiny(2)` | The next catch shimmers, in that form |
| `Tidesong.lilies(3)` | Grants Moonlilies |
| `Tidesong.bloom()` | Every blooming Moonlily closes now; `Tidesong.bloom('ok')`, `'fail'`, `'twins'` or `'shiny'` decides how |
| `Tidesong.tideDay()` | The daily tides as if a day had passed since the last; `Tidesong.tideDay(true)` as if a day were missed |
| `Report.text()` | This device's problem log, as text (`#reports` in the address opens the owner's viewer) |
| `Tank.state()` | What the aquarium is doing: open, which tank and view, fish, menus (sent with every problem report) |
| `Splash.state()` | Where the splash is: how full the bar is, scripts arrived, and whether the game has started, its frames are smooth, the fonts are in and the cloud has answered |
| `Tidesong.phase()` | What the game is doing: `idle`, `casting`, `waiting`, `bite`, `reeling`, `landing` or `escaped` |
| `Tidesong.event('yule')` | Brings a weekly event on now (any id from `js/events-data.js`) and shows its card; `Tidesong.event()` goes back to the calendar. A cup tried this way measures your catches as usual but keeps them apart from your real entries and never sends them; they are let go on going back |
| `Tidesong.eventShift(7)` | Moves the events' clock on by days, to see the next weeks and the end of a tournament; catches made meanwhile are kept apart and never sent, as above, and no real cup is settled (paid out) on the moved clock |
| `Tidesong.eventCard()` | Shows this week's card again |
| `Tidesong.events(12)` | Lists this week's event and the next ones |
| `Tidesong.reset()` | Wipes the save |

## Browser support

Current versions of Chrome, Edge, Firefox and Safari, on desktop, Android and iOS. WebGL is used
where available, and the game falls back to its 2D renderer when it isn't.
