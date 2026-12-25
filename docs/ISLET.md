# The islet: what grows where, and what it gives

What a real atoll islet wears on its land, belt by belt, and what we take from it. It comes from research done
on 6 December 2026 for the plants' redesign. The full report, with its sources, is
`research/atoll-islet-land-plants.md`. The reef and the lagoon have a document of their own, `REEF.md`.

How far to trust it: the research was done by helpers reading the web. The measured widths and heights come
mostly from two atolls surveyed belt by belt (Caroline in the southern Line Islands, and Nui in Tuvalu), read
in full; the uses come mostly from accounts of Kiribati, the Marshalls and Tongareva, read in full. Much of the
rest was read only as search summaries, and nobody has checked the citations by hand. A number here is a good
guide, not a fact.

## What Ryan decided (6 December 2026)

- **The land before the sea's plants.** Vegetation above the sea is to be "more visually stunning and accurate
  to the biome as well as support future gameplay"; what grows under water (sea grass, the chalky seaweed)
  follows in a sitting of its own.
- **Realism is where we start, and not a law.** "While we want to lean into realism generally it does not have
  to be a law. We can pull vegetation from other similar biomes or invent our own that fits if it would be
  aesthetic and enhance gameplay. We should prefer/start from realism though." (The research's answer: nearly
  everything striking is native already, and the true borrowings are few. "What could be borrowed", below.)
- **Each kind is brought to its photographs, the near ones nearest** (6 December, evening). "Iterate until
  either it is near indistinguishable from the reference or else after an hour or so." A plant of the ground
  or the lower canopy is judged at arm's length, "as that is what will be most apparent to the player"; of a
  tall tree only the lower trunk is, "unless we later add climbing". Leaves and bark may be cut from
  photographs ("I suspect we will be best served by textures"), tried beside painted ones. More variety is
  wanted, most "in smaller/midsize plants". (`ROADMAP_HISTORY.md`, "The plants against photographs".)
- **For now the plants cost what they did.** The phone runs late in the view that land plants fill
  (`ROADMAP_HISTORY.md`, "The next performance pass"), so a new kind takes the place of some of an old one, and the
  plants' triangles and draws are counted before and after. More outright waits on "far things as pictures of
  themselves" (`ROADMAP_HISTORY.md`, "A proposal: many more kinds at a flat cost"). (That evening, of the work on
  each kind's look: "lets try not to impact performance too much if it can be avoided but yes for now the
  look is priority". So the count is still taken and reported for every kind, and is no longer a bar.)

## The rule: salt sorts the plants into rings

Two things decide what grows on a spot of a low islet: how much salt reaches it, and how fresh the water under
it is. So the plants stand in belts that follow the shore, the same all round but for their width:

| Belt, from the ocean in | What stands in it on a real islet | How high | How wide |
|---|---|---|---|
| The open beach | nothing rooted; drift, and seedlings in it | | |
| The herb mat | creepers (beach morning glory, beach pea), bunchgrass, purslane, with low round bushes of heliotrope: "a low savannah" | a hand; the bushes 1.4 m | 36 m on a windward ocean shore, under 1 m on its lagoon shore |
| The hedge | naupaka before all, with bushy heliotrope; bay cedar on sand, Pemphis on rock | 2 to 5 m | 10 to 25 m |
| The small trees | tree heliotrope and pandanus, a narrow belt; the pandanus in groves of five to ten | 6 to 9 m | 15 to 25 m, the trees 6 to 8 m apart |
| The middle | Pisonia, pure or mixed with Cordia, Guettarda and others: a closed roof over a bare, dark floor | 10 to 21 m | whatever is left |
| The lagoon's shore | a thin return of naupaka, Cordia and heliotrope, its edge "abrupt, vertical or rounded" | to several metres | a few metres |

- **The windward shore is a ramp and the lee a wall.** Where the surf and the trade wind throw salt, the tops of
  the herbs, the hedge and the trees behind make one inclined plane from the top of the beach. In the lee and on
  the lagoon the scrub stands up from its front edge.
- **Coconut means people.** A palm grove is planted; so is a pandanus grove of any size, a row of white lilies,
  a breadfruit tree, a pit dug to the fresh water. An islet never lived on shows a pale rim of heliotrope round
  a dark middle, and few palms.
- **Size and rain decide how much of it there is.** From some 0.8 hectares an islet carries every belt,
  Pisonia among them; a spit carries the hedge alone across its whole width. A dry atoll has nine kinds of
  plant and a wet one over a hundred.
- **What is not there:** no palm but the coconut, no bamboo, no tree fern, few ferns at all. Flowers are small
  and white, cream or yellow, but for the pink of the morning glory and the orange of Cordia.

## Our islet, measured

The ring of land as the game has it (`src/world/island-shape/island.glsl`), by the direction from the atoll's
centre: home is at 90°, due south, where the swell arrives; the trade wind comes from the east, 0°.

| Direction | Width, waterline to waterline | Highest ground | What it can carry |
|---|---|---|---|
| 60° to 150° (home) | 49 to 65 m | 2.8 to 3.3 m | every belt: some 1.2 hectares |
| 0° to 30° (the east arm, to windward) | 34 to 44 m | 2.7 to 2.9 m | the mat, the hedge, a row of small trees |
| 180° to 210° (the west arm) | 26 to 28 m | 2.2 m | the hedge and a few small trees |
| 240° to 330° (the north) | 13 to 22 m | 0.6 to 2.1 m | the herb mat, and a bush here and there |

Real belts are wider than a 65 m strip has room for, so ours are the real ones squeezed: the order and the
shapes are kept, the widths are a third to a half.

## How the game knows a spot's belt

`src/world/islet-zones.ts` gives any spot three numbers and the grove: how many metres it lies behind the back
of the ocean beach (where the ground first reaches 1.6 m) and behind the back of the lagoon's (1.25 m), and how
hard the sea's salt beats on its ocean shore, from 0.25 in the lee to 1 where the swell breaks; the wind's own
shore, the east, takes 0.8. The belts are written once, as so many metres behind a beach, for a shore in the lee
and for the most exposed (`src/world/plants/plants-config.ts`, `belts`):

| | in the lee | where the sea beats hardest |
|---|---|---|
| The hedge begins | 0.5 m behind the beach | 3 m |
| and is so deep | 5 m | 12 m |
| The creepers run out onto the beach by | 1.5 m | 4 m |
| The small trees end | 22 m behind the beach | 26 m |

The lagoon's fringe is 5 m deep everywhere. The grove of tall trees stands east of home, between 43° and 75°,
from 15 m behind the ocean beach to 6 m behind the lagoon's (`world-config.ts`, `isletZones.grove`).

## What stands where: the kinds we have

Since 24 December every kind stands in groups by one rule, `gathers` in `plants-config.ts`: so many of it find
spots of their own, and the rest come up within so many metres of one of those (`DECISIONS.md`, 226 to 230).

Each kind is placed by a rule of its own in `src/world/plants/plants.ts`, by these belts. "Gives" is what a
castaway took from the real plant: nothing can be picked or cut yet.

| Kind (its name in the code) | The real plant | Where it stands | Gives |
|---|---|---|---|
| Beach shrub (`beachShrub`) | naupaka, *Scaevola taccada*: rosettes of spoon-shaped leaves, each on a twig that joins a branch and a stem to the ground; the nearest drawn leaf by leaf and shining as waxed leaves do, the rest as cups bearing pictures of those same leaves; white half-flowers and white berries on some | the hedge: a ramp from knee high at its front to over a man's head at its back where the sea beats hardest, upright in the lee; a fringe a few shrubs deep at the lagoon | pith; remedies for stings; a thicket that is "penetrable only with difficulty" |
| The hedge's young (`youngBeachShrub`), new on 8 December | young naupaka: a dozen rosettes of the hedge's own leaves at their own size, low on the sand on a foot of thin tan stems; the nearest drawn leaf by leaf as the hedge's are | a skirt against the hedge's bushes on the side of the open beach, and the lagoon fringe's, in patches: the hedge's edge thins out through them | as the hedge |
| Tree heliotrope (`treeHeliotrope`), new | *Heliotropium foertherianum*: a pale umbrella on a short crooked trunk, half as wide again as it is tall; whorls of soft spoon-shaped leaves cut from a photograph, the nearest drawn leaf by leaf, with balls of buds; its trunk and limbs in corky furrowed bark, cut from a photograph too | the belt behind the hedge and up through its back, smaller towards the salt; low round bushes of it out among the creepers; the tree of the arms | the board of the fire plough (Kiribati); firewood; leaves for stings and for fish poisoning; seabirds roost on it |
| Pandanus (`screwPine`) | *Pandanus tectorius* | groves of a few trees among the small trees and at the lagoon's edge | the dry season's food, and a paste that keeps for years; thatch that lasts fifteen; mats; spined leaves |
| Scrub bush (`scrubBush`) | the looser scrub behind the hedge: naupaka grown tall on a few stout leaning stems, built as the hedge's shrub is, as most of an islet's scrub is (it stands for the hedge's other shrubs too) | behind the hedge among the small trees; the lagoon's fringe | firewood |
| Grove tree (`groveTree`) | *Pisonia grandis*: two or three pale, smooth, wandering stems from one foot, one of them old and thick, a roof of large soft leaves far overhead, nothing under it | the grove east of home, crown to crown, the smaller at its edge | little: soft, brittle wood; the seabirds' tree, and the guano under it; sticky seeds that kill small birds |
| Broadleaf tree (`broadleafTree`) | *Cordia subcordata*: a short leaning trunk, crooked limbs that go out nearly level, a dense dome of pointed leaves, a few apricot trumpets (it stands for *Guettarda speciosa* too, which has no model yet) | round the home clearing, in the islet's middle | carving wood (Cordia); the best wood for the fire plough in the Marshalls (Guettarda) |
| Coconut palms (`palms.ts`) | *Cocos nucifera*, planted; young ones with no trunk yet stand near the grown, where nuts fell | the grove round home; a few in the salt at the hedge's front; none under the tall trees; those by a beach lean out over the nearer water, the sea or the lagoon | water, fat, cord, fuel, cups, thatch: the whole kit, read by the age of the nut |
| Beach sunflower (`beachSunflower`), new | *Wollastonia biflora*: a scrambling thicket waist to chest high, of rough toothed leaves sprinkled with small yellow daisies, both cut from photographs | along the back of the hedge and a little way in among the small trees; the lagoon's fringe; none under the grove (the research has it on rocky shores, as a weed of coconut groves, and in mats a metre or two thick on cleared ground) | nothing the research records |
| Beach creeper (`vineMat`) | beach morning glory, *Ipomoea pes-caprae*: red-brown runners lying straight out over the sand, its leaves and purple trumpets cut from photographs of it (`beach-creeper.ts`): each leaf folded along its midrib and held up on a stalk of its own | the herb mat: out over the back of the ocean beach, further and wider the harder the sea beats; a thread behind the lagoon's | cord of a poor kind; remedies |
| Grass (`grass.ts`) | bunchgrass (*Lepturus*) on the dunes, turf inland: every kind is a low tussock, wider than it is tall. Since 8 December (decision 50): for the few nearest the eye, and without their cards, a dense tussock of flat lance-shaped blades of unequal length that wear scans of real blades (Poly Haven's, CC0), dead ones narrower and curled, over a heart of dark thatch; further off, four cards (one of them lying) with each of that same tussock's blades on the one it runs nearest to, the two forms changing places dot by dot between seven metres and three; the tussocks on open sand shade it under them; one beach tussock in four is dry | the beach's in patches, a few grown tussocks and their young, with bare sand between; the turf by the ground's lushness; none under the tall trees, whose floor is bare, nor within its reach of a trunk or a log | |
| Beach pea (`peaMat`), new on 7 December | *Vigna marina*: thin green runners, each leaf three broad leaflets on one stalk held a hand above the sand, yellow pea flowers over them; cut from a photograph. (The painted yellow and white stars on sticks, `flowers.ts`, are gone.) | in the sun behind the hedge's back and among the small trees; a little at the lagoon's fringe; none under the tall trees | the yellow of the island; nothing else the research records |
| Spider lily (`rosette`, its name from when it was a plain star of leaves) | *Crinum asiaticum*: a fountain of forty broad straps of a light yellow-green, waist to chest high, that spring from all along a neck a forearm tall, rise steeply, arch over and fall, the oldest a dull straw on the ground round it; the grown ones carry a head of white flowers on a stalk; leaf and flowers cut from photographs (`spider-lily.ts`) | near home, behind the hedge | a sign of people: lilies were planted in rows as boundary marks |
| The atoll's fern (`fern`), new on 7 December | *Microsorum grossum*, the lauaʻe: a low clump of lobed fronds on short dark stalks, the frond cut from a photograph of Aitutaki's (`atoll-fern.ts`) | in the shade under the palms and at the feet of the trees | scent for garlands and oil (Cook Islands, Hawaiʻi) |
| Sprouted nut (`sproutedNut`), new on 7 December | a coconut that has sprouted where it fell: the nut in its husk, gone grey, and out of one end a bare stalk with four undivided leaves at its top, folded like a fan and parting into two points (`coconut-sprouts.ts`) | under the palms; a few on the open sand | the "apple" inside it, weeks after it sprouts |
| Bay cedar (`bayCedar`), new on 24 December | *Suriana maritima*: a grey-green shrub, knee to chest high, of leaves so small and close that none can be made out from three paces (`bay-cedar.ts`), cut from a photograph | on open sand at the front of the ocean's hedge, a few together | hard, heavy wood that sinks |
| Arrowroot (`arrowroot`), new on 24 December | *Tacca leontopetaloides*: one wide leaf, cut deep into five and those cut again, level at the top of a stalk like celery (`arrowroot.ts`), from a photograph | in half shade behind the hedge and under the palms, in patches | the one starch a lone person can make, in a week |
| Sea purslane (`seaPurslane`), new on 24 December | *Sesuvium portulacastrum*: a low mat of fleshy leaves on red stems, with a few pink stars, wandering along a line and running out at its ends (`sea-purslane.ts`); three photographs | the lagoon's edge; less of it before the ocean's hedge | salty greens, raw or boiled |
| Noni (`noni`), new on 24 December | *Morinda citrifolia*: a shrub chest to head high, with dark leaves as long as a forearm and pale lumpy fruit (`noni.ts`), both from photographs | in the shade inland, two or three together | fruit for a hungry season, and a medicine; a yellow dye from its root |
| What lies under the palms (`fallenFrond`, `coconut`, `stump`, `fallenTrunk`) | dry fronds on an arched rib; nuts in a husk cut from a photograph, grey where they have lain and brown where they fell lately, a nut or two under a palm in three (140 on the island: 460, knotted under each bunch, and 14 gathered heaps were "not natural", 8 December; a heap is the player's to make); one fallen nut in about nine is an open, empty husk (24 December); stumps with a rim of splinters round a rotted hollow, a few snapped at the hip; a palm's trunk where it fell, bent, with a torn foot | under the palms, a few in the open | husk for cord and tinder; fronds for thatch and fuel |
| Fallen fronds (`fallenFrond`) | a dry frond lying where it fell, straw to grey-brown: a sheet wearing a dead frond's own picture (narrow folded leaflets, uneven, bent, broken, gone in runs, on a broad rib), rolled over on one side with its rib low (leaflets of its own near the eye were tried three ways on 7 December and not kept; the picture and the lie were each chosen blind) | under the palms | |
| Fallen leaves (`fallenLeaf`), new on 7 December | the trees' dead leaves, each a shape of its own for the few steps round the eye, over the painted litter; one in eight lately fallen, yellow or, a few, still green (8 December, when they were also found not to have been drawn since the day they were made) | under the crowns of the grove's trees, Cordia and the heliotropes | |
| Fronds lately fallen (`freshFrond`), new on 8 December | a fallen frond with nearly all its leaflets and a bare stalk at its foot: one in five still green, the rest yellowing or turned to tan | one to a dozen dry ones, where they lie | thatch while it is green |
| Driftwood (`driftwood`, `driftwoodLog`; sticks `driftwoodStickBroken`, `driftwoodStickCrooked`, `driftwoodStickForked`), new on 7 December | two scans of real dead branches cut down to a twelfth of their triangles (8 December; Poly Haven's, CC0): a forked limb and a log, bleached silver, bare wood's grain laid along them from a photograph, lying a hand deep in the sand. Since the morning of 8 December two fifths as many of those (36 where there were 90) and 66 sticks about a metre long among them, three shapes cut from a third scan of dry branches (Ryan: "less would be better or else swap out some of the larger pieces with more smaller sticks") | in heaps along the top of the ocean beach, lying along the shore, with sticks and coral stones about them; a little behind the lagoon's beach | fuel; the only timber an atoll gets that it did not grow |
| Dead bush (`deadBush`), new on 7 December | a shrub's bare grey frame, still standing, its limbs ending in a haze of painted twigs | in the hedge's front, where the salt cuts it, the more the harder the sea beats; a few in the scrub and at the lagoon's fringe | kindling |

## What was built on 6 December 2026, and what it cost

On the branch `islet-1-plants-by-zone`: the belts above; two new trees made from the leaf atlas and bark the
island had (a stem and a mass of leaves may now carry a colour of their own, `plant-shape.ts`,
`leaf-masses.ts`); every older kind placed afresh by belt; the palms and the grass taught the same belts; the
flowers given their belts' colours; and, with time left, orange flowers on the broadleaf tree and roots at the
grove tree's foot.

What a frame draws, the whole of it (the screen, the picture of what is under the sea and the shadows), counted
before and after (`tools/look/frame-counts.ts`), in thousands of triangles and in draws:

| View | Before | After |
| --- | --- | --- |
| From the sea, chest deep, facing home (the phone's late view) | 958 in 533 | 974 in 528 |
| Inland from the ocean beach | 1079 in 509 | 1097 in 526 |
| The home clearing | 897 in 435 | 882 in 439 |
| The islet's middle, east of home | 880 in 335 | 799 in 323 |
| From the lagoon, facing home | 940 in 315 | 909 in 310 |
| Above the home shore | 911 in 521 | 909 in 518 |
| The east arm from the air | 770 in 518 | 799 in 506 |

Level from the two beaches to within a fiftieth, less in the islet's middle and from the lagoon; the east
arm, where heliotrope now stands, a twenty-fifth more. To hold
it, some of the older kinds are fewer (the hedge's shrubs 480 to 425, scrub 200 to 115, broadleaf trees 46 to
30, rosettes 420 to 360, vine mats 260 to 230, palms 200 to 184) and three of them change to their simpler
shapes a little sooner. **The phone's frame rate is the phone's to say.**

**The far shore (22 December 2026).** Across the lagoon the palms stand thicker the further from home, taller in the
trunk and with their young under them, so that from the home beach the far side is a wall of crowns, as a real motu
is, and not palms one by one with the sky between (`away` in `palms-config.ts`; more scrub there by the same rule,
`farFromHome` in `landmarks.ts`). From afar a bush is a heap of leaves and no smooth ball (`far-shapes.ts`).

## Each kind against its photographs (begun the evening of 6 December 2026)

`ROADMAP_HISTORY.md`, "The plants against photographs", has the method, what each sitting did and what each kind still
lacks. In short: a kind's leaves, flowers and bark are cut from photographs of the real plant where one can be
found that may be shipped (`tools/plant-pictures/`, `CREDITS.md`); a kind a player comes within arm's length
of has a finer shape for the few of it near the eye; a tall one of a kind has more leaves, never larger ones.
Done so far: the hedge (naupaka) and the scrub behind it, the beach creeper, the tall grasses, the palm from
the ground (bark, stump, fallen nuts and fronds, young palms), the spider lily, the beach sunflower, tree
heliotrope, and since 7 December 2026 the grove tree, the broadleaf tree and the pandanus, each from its own
leaf and bark (`docs/ROADMAP_HISTORY.md`, "The third sitting: the trees and the pandanus", has what a fresh critic
still finds wrong with each: none passes yet). Not yet: short turf, the painted flowers, a frond's own
leaflets near the eye.

## What to build next, in the order proposed

Each with what it adds to the look, what it would give the player, and how large a liberty it is. None is
begun; the order is Ryan's to change.

1. **Seabirds in the grove and on the heliotropes.** White terns and black noddies by the hundred in the tall
   trees, boobies on the heliotropes' crowns; none in the palms. The loudest, most alive thing a real islet
   has, and the reason its middle is rich: guano. Native.
2. **A second tree, for Guettarda,** whose white flowers open at night and lie under it by morning. (The
   broadleaf tree has Cordia's orange flowers since 6 December.) Native. The best wood for fire.
3. **Pemphis on rock:** grey, rigid, close-set, taken at a distance for a conifer, with nothing under it. It
   wants a rampart of reef rock or rubble on the shore, which the island's shape has not got. Native. Every
   hard tool: the husking stick, the digging stick, fish hooks.
4. **The orange tangle of Cassytha** thrown over the hedge in places: a colour no other plant gives. Native.
   Free to draw, as a tint of the vine mat set on the shrubs.
5. **The marks of people, round home:** a row of white lilies; an old pit dug to the fresh water, with black
   muck and wild arrowroot in it; one breadfruit tree on the lagoon side. Native to lived-on atolls. The pit
   is where a well would go; arrowroot is the one starch a lone person can make, in a week.
6. **The stages of the coconut,** on the palm and under it: green drinking nuts, brown fallen ones, sprouted
   ones. The same model in three tints and sizes. Everything the palm gives is read by the nut's age.
7. **Trees with a tell of their own for the lagoon's shore:** the fish-poison tree (*Barringtonia*), whose
   pink and white flowers fall by sunrise and whose box-shaped fruit drifts onto every beach; the sea almond
   (*Terminalia*), whose leaves turn red before they fall. Native to wetter atolls.

## What the plants gave, and what gates each use

For the game's design, when it comes (`ROADMAP.md`, "Survival systems"). Almost every use waits behind one of
five gates: the right stage or season, a climb, a soak or a drying of days to weeks, a tool that must first be
made, or the place where the plant will grow.

| Use | The gate | Where on the islet |
|---|---|---|
| A drinking nut: 0.3 to 0.7 litres | a green nut of the middle stages; a climb; a husking stick, or a midrib through the one soft eye | any bearing palm |
| Coconut flesh, and the sprouted nut's "apple" | a fallen nut keeps three months; the apple comes weeks after sprouting | under the palms |
| Toddy, the palm's sap: drink that goes on through a drought | cord, an edge, a cup, two climbs a day, four days before it flows | a healthy palm in flower |
| Cord from the husk | a soak of days to two months in the lagoon, then beating and rolling on the thigh | the lagoon's shallows |
| Pandanus fruit: 20 keys are 1,060 kilocalories | two seasons a year; a wild tree's keys sting the mouth unless cooked | the groves |
| Pandanus paste and flour, which keep for years | an earth oven for a day, then days of sun | wants dry weather |
| Thatch | coconut frond in minutes, for three years; pandanus leaf stripped of its thorns, for fifteen | anywhere |
| Arrowroot starch | dug when its tops die back; grated on coral and washed in sea water, about a week | half shade behind the hedge |
| Swamp taro | a pit dug to the fresh water, and one to three years | the islet's middle |
| A well | brackish near the shore, and in a drought | the islet's middle |
| Fire by the plough | a board of Guettarda or heliotrope, a hard stick, dry husk for tinder, strength | the middle and the shore |
| Hard tools | Pemphis wood, worked with shell and coral | rock on the shore |
| Remedies for stings and for poisoned fish | leaves pounded or boiled | the hedge and the heliotropes |

**What hurts.** The dangers are mechanical: a fall from a palm, a nut on the head (one to four kilograms from
the height of a house), pandanus spines, sharp coral under foot, and a hedge that cannot be walked through.
Poison is rare and seldom tempting: the fish-poison tree's seed, and foods that punish haste (raw arrowroot,
wild pandanus). Water held in plants is a myth: on an atoll water is nuts, toddy, rain and a shallow well.

## What could be borrowed

The research's verdict: the best-looking additions are native already, only less famous than the coconut. The
true borrowings, by how large a liberty each is:

- **Small:** a banyan with hanging roots (listed for Kiribati and Tuvalu); ironwood (*Casuarina*), a
  pine-like plume over a carpet of needles, honest if shown as planted; beach vitex, the one blue flower on
  the beach; latherleaf, whose leaves foam as soap; the sea mango, a fragrant tree with a deadly fruit.
- **Moderate:** a fan palm (the only other palm's outline the Pacific offers, from Tonga); the scarlet coral
  tree; a cycad; mangroves with knee-high buttress roots, round a pond.
- **Large (another ocean):** sea grape, the small thatch palms, gumbo-limbo's red peeling bark, manchineel.
- **Not believable on a low islet:** tree ferns, bamboo thickets, heliconia. A wet atoll that people lived on
  honestly has breadfruit, bananas, frangipani, garden hibiscus and lilies.

## What the research could not find

- No atoll has a measured section from ocean to lagoon; ours is arranged from Caroline's averages.
- The angle of the wind-cut ramp, and how far spray carries inland.
- How the plants move in wind and catch the light: almost no source says.
- Times for the fire plough, for digging a well, for shaping hardwood with shell.
- Photographs of some things (`reference-photos/README.md`, `islet-plants.md`: 38 were fetched): a tree
  heliotrope taller than a man on an atoll (Midway's are all shrubs); a Pisonia forest from inside on a
  Pacific atoll at any size worth looking at (the good one is from a Great Barrier Reef cay, and its page
  says only "Forest": it was taken for Pisonia by its look); a pandanus grove; coconuts leaning over a
  lagoon; anything from the air.

## What the photographs corrected

The two new trees were first shaped from the written descriptions, and the photographs put both right:

- **The tree heliotrope is a pale, fresh green, not grey.** "Silver" is its felt of hairs in some lights;
  made silver-grey it was not the plant. It is a dome that hangs well down, not a flat umbrella, and its
  crown is sprinkled with curled heads of cream flowers. (Made the hedge's own green it could not be told
  from the hedge: it is kept a little paler and greyer than the photographs show, and that is a liberty.)
- **A Pisonia grove is many crooked stems, not columns.** Each tree stands on two or three pale, smooth,
  leaning stems from one foot, forking low; its roof is thin, a light green with the sky showing through,
  and the floor is litter and flecks of sun. Ours had one straight trunk a metre through under a dark
  closed roof.
- **The hedge where the sea beats is one smooth ramp** of bright yellow-green down to the rubble (Caroline):
  ours is mounds that grow up the ramp, which is the idea and not yet the smoothness.
