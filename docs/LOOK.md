# The look

What the island should look like, what Ryan has approved, and what was tried and rejected. The reference
photographs are not in the repository (most are other people's); each group is described here instead. If
`reference-photos/` exists on this machine, look there first.

## Standing rules

- **Match the reference.** When Ryan sends a photo, the scene is compared with it and worked on until it matches.
- **As a person's eye sees it, not a camera.** "We are not going for a camera perfect look, we instead want it
  to be exactly what a human eye would see, so any effects specific to cameras but not human eye are out"
  (Ryan, 26 November 2026). Nothing is added that is a camera's: darkened corners, flare from a lens, a depth
  of field, blur from motion, grain. And a photograph is matched for what an eye there would have seen, not
  for what is the camera's in it: a polarising filter takes most of the sky's mirror off water, exposure
  blows out the bright and blackens the dark, a wide lens bends the horizon. (A screen shows one eye's view:
  what two eyes tell a person of depth has to be told some other way.)
- **Nothing regular.** No grids, rows, rings or repeats. A pattern made of cells needs random size, shape, angle
  and gaps, in more than one layer. Never colour by a cell alone; shape the thing inside it.
- **No hard bands and no drawn lines**, above all at the water's edge. A line that follows a height reads as a
  contour line. Edges are broken along their length and in time.
- **Painted things read as flat.** Rocks, rubble, coral and bushes have to be real shapes.
- **Subtle before loud.** Mist was "a bit much". Wet-sand darkening beyond a few per cent reads as a stripe.
- **Smaller and quieter in sheltered water, and never still.** The lagoon and the reef flat get the open sea's effects at a third
  of the size and with less foam. Ryan, 25 December 2026: the lagoon was "a bit too sheltered from the wind", and it was "strange that it has no
  chop/wind waves of its own even if they should be smaller", most of all near the horns. Its waves are a hand high, 4 to 7 m long, and higher at the inlet.
- **One sea.** No line where one piece of water meets another, in colour, ripples or height; and a wave's face is the same water as the sea it stands in.
- **Colour is checked against the photos.** The reef went too green, then orange, then pink, then "slightly too
  yellow" before it was right. Ryan, 19 November 2026, of the whole scene: "a lot of our colors feel a bit too
  busy? Or maybe over saturated? (including the water)". So each material's colour is to be measured in the
  photos and in our pictures, side by side.
- **Things move the way they point.** Fish once slid sideways and swam backwards; heading now comes from motion.

## Colour, measured (photos)

Ryan, 19 November 2026: "a lot of our colors feel a bit too busy? Or maybe over saturated? (including the
water)". His phone shows Adaptive colour, and he wants the scene to look right on most screens. So colour is no
longer judged by eye alone: parts of the reference photos and the same parts of our pictures are measured and
laid side by side. A photo's numbers are the same on every screen, and a screen that deepens colours deepens
the photos as it does ours.

**How.** With the tools in `tools/look/` (their `README.md` says how to run a pass). A part of a picture holding
one material is averaged (its darkest and brightest fifths left out) and given in OKLCH, in which equal steps
look equal: lightness 0 to 1, saturation (chroma: 0 is grey, 0.1 a clear colour, 0.2 a loud one) and hue in
degrees (30 red, 70 orange, 110 yellow-green, 140 green, 200 turquoise, 250 blue, 300 violet). Several photos
from different cameras are averaged for each material, since any one photo's exposure and white balance are its
own.

**What the photos measure, and where ours stood** before and after the first sitting of "The look, against
references" (`ROADMAP_HISTORY.md`). The last two columns are our saturation as a multiple of the photos'. (The four
rows of the ground, from low plants to litter, are before and after the third sitting, when the ground was
redrawn: `tools/look/boards/ground.json`.)

| Material | Photos | Lightness | Saturation | Hue | Ours before | Ours after |
|---|---|---|---|---|---|---|
| Sky, high up, midday | 12 | 0.66 | 0.107 | 250 | 1.4 | 1.0 |
| Sky at the horizon | 6 | 0.74 | 0.094 | 247 | 1.0 | 1.0 |
| Sea over the reef, far | 4 | 0.68 | 0.083 | 247 | 1.5 | 1.1 |
| Deep ocean | 5 | 0.44 | 0.094 | 260 | 1.5 | 1.1 |
| Lagoon, deep | 5 | 0.57 | 0.081 | 231 | 1.7 | 1.2 |
| Shallow water over sand | 13 | 0.66 | 0.074 | 210 | 1.3 | 1.1 |
| Shallows from the air | 4 | 0.71 | 0.099 | 211 | 1.0 | 0.9 |
| Coral sand in sun | 6 | 0.86 | 0.008 | 116 | 2.0 | 1.6 |
| The same sand in a palm's shade | 5 | 0.63 | 0.009 | 194 | 3.0 | 1.8 |
| Palm crowns in sun | 8 | 0.45 | 0.047 | 146 | 2.3 | 1.3 |
| Shrubs and trees in sun | 6 | 0.42 | 0.076 | 127 | 1.6 | 1.2 |
| Low plants on sand (creepers, herbs) | 4 | 0.47 | 0.065 | 124 | 1.4 | 1.2 |
| The floor of a coconut grove in sun | 7 | 0.54 | 0.019 | 90 | 3.9 | 1.3 |
| Coral gravel in sun | 4 | 0.65 | 0.005 | 79 | 12.6 | 3.2 |
| Litter under the trees | 3 | 0.54 | 0.050 | 106 | 1.5 | 0.7 |
| Sunset: the sky low, towards the sun | 5 | 0.72 | 0.064 | 67 | 2.0 | 1.3 |
| Sunset: the sky high | 4 | 0.50 | 0.037 | 247 | 1.9 | 0.9 |
| Sunset: the water | 6 | 0.45 | 0.023 | 141 | 2.0 | 2.0 |
| Lobed and massive corals | 6 | 0.40 | 0.051 | 114 | 0.4 | 1.1 |
| Brain corals | 2 | 0.48 | 0.057 | 83 | | |
| Table corals | 3 | 0.58 | 0.056 | 82 | 1.0 | 1.0 |
| Old reef rock under turf algae | 4 | 0.58 | 0.037 | 81 | | |

Read with these in mind:

- **Ours was one and a half to twice as saturated as the photos** in the sky, the sea, the lagoon and every
  plant. That is what "over saturated" was, and it is what Adaptive colour then deepened again.
- **Hue was wrong in three places:** the lagoon and the shallows too blue by 13 to 16 degrees (cobalt for teal);
  the sunset's sky high up a mauve (355) where the photos have blue-grey (247), and its water violet (289); the
  sand's shade a blue.
- **Lightness was wrong in two:** the corals, pastels at 0.76 and 0.84 where the photos have earth colours at
  0.40 to 0.58 (they are at 0.55 and 0.66 now, seen through water); and shade on sand, 0.42 where the photos
  have 0.63, two thirds as light as the sand in the sun beside it (0.58 now).
- **Sand has next to no colour** (0.008): it is white, a touch warm. The sunset's water has little (0.023), and
  what it has is as often a grey or a dark teal as anything: in our last column it is a slate blue, which two of
  the six photos are.
- **"Busy", measured:** how far the dots of one patch stray from the patch's own average. In lightness ours
  strays no further than the photos do, for water near and far, palm crowns and shrubs. In colour it strayed
  further in one material: dry sand, whose hollows were shaded blue (clean sand in the photos is all of one
  colour: 0.002 to 0.003, against our 0.02).
- **After the first sitting Ryan found the whole "perhaps slightly too pale".** The sky and the water were the
  two that measured lighter than the photos: the sky is now at their lightness, and the water's own colours a
  notch deeper and richer (`ROADMAP_HISTORY.md`, "The second sitting"). The table's last column is as the first sitting
  left it.
- **The numbers are to steer by, not to hit.** A photo's exposure is its own (the same white sand measures 0.66
  to 0.92 in seven photos), and a patch of ours is never quite the same thing as a patch of theirs. A material
  within a fifth of the photos' saturation and ten degrees of their hue has been left alone.

## The atoll from the air

*References:* an oval ring of green land round a turquoise lagoon in deep blue sea; a long sand spit beside a reef
flat; a reef edge where pale shallows turn turquoise and then drop abruptly to deep blue.

*In the scene:* a horseshoe of land, thick in the south and tapering to two horns, open to the north through a
pass that is mostly closed by a low sandbar with one channel. A sandbank with palms sits in the lagoon. Water
colour goes by depth: pale aqua over sand, turquoise, then abrupt deep blue beyond the reef.

## The sea

*References:* surf breaking in lines on a reef; a hollow wave throwing its lip in front of palms; a windy deep-blue
sea covered in whitecaps to the horizon, with lacy foam trailing the nearer crests; clear shallows over rippled
white sand under a net of light.

*Approved:*
- Swell lines beyond the reef, with variation in period and height ("Beautiful").
- Wind patches: gusts roughen and darken the water, slicks between them are glassy.
- Whitecaps in a high wind: a crest turns white, runs, and leaves foam that breaks into lace and is gone in about
  three seconds. Bright streaks and lacy patches close to, white dashes out to the horizon.
- The ocean beach's shore break stands up shin to knee high and breaks on the sand (build 78).

*Rejected:* whitecaps as small flecks; foam as solid white shapes; anything pale and translucent lying on the
water like a decal; hairline crests.

## Water at real atolls (photos)

*References,* in `reference-photos/atoll-water/`: eleven photos from Wikimedia Commons (`SOURCES.md` there lists
them and their licences), gathered on 17 November 2026 for the water's colour. What they show:

- **From the air** (`aitutaki-from-top`, `maina-island`): the lagoon is pale aqua over sand flats, a saturated
  turquoise where it deepens to a few metres, and deep blue at once beyond the reef's white line of surf. The
  edges between sand flat and deeper basin are sharp.
- **From the water's level** (`aitutaki-lagune`, `rangiroa-lagoon`, `fakarava-blue-lagoon`,
  `fakarava-lagon-vert`): close by, the floor shows through nearly clear water, coral as dark patches; further
  off the water keeps its aqua for a long way over bright sand; furthest it mirrors the sky. Over dark coral the
  same water is deep blue.
- **At the beach** (`lagoon-swim`): a few centimetres of water has no colour of its own.
- **The reef from outside** (`reef-outside-aitutaki`): the reef flat is red-brown under thin water, the surf is
  white lines with pale milky water between, and outside it a narrow turquoise band goes quickly to deep blue.
- **A wave's face** (`teahupoo1`, `vague-de-teahupoo`): there is no edge between the flat water ahead and the
  face. The flat water is pale, mirroring the sky; as the surface tilts up towards the eye it mirrors less and
  shows more of the water, a deep clear blue low on the face; towards the top, where the wave is thin and the
  light comes through it, it brightens to cyan. Fine lines run up the face along its curve. The lip is a
  translucent sheet that whitens as it falls.

### The shallows' colour (23 December 2026)

Measured in four of those photographs, taken from a person's height over water on coral sand (Malapascua, the Maldives, a boat in Bacuit bay,
a swimmer's at Rangiroa), by how far under the horizon the water lies. The hue is OKLCH's: 200 is turquoise, 230 sky blue, 250 blue.

| | photographs | ours before | ours now |
|---|---|---|---|
| sand under a few metres, near | 187 to 205 | 221 | 206 |
| dark coral and grass there | 182 to 218 | 212 | 190 |
| the deep channel, from 18 m up | (no pair) | 228 | 216 |
| looking along, 45 dots under the horizon | 199 to 229 | 231 to 235 | 222 to 227 |
| looking along, 180 dots under | 176 to 202 | 217 to 222 | 203 to 208 |

Near the eye and from above, ours now lies among the photographs. In the middle distance it is still bluer than three of the four, and about half as strong
again in colour: that is the sky our water mirrors there (`DECISIONS.md`, 124).

## The water's surface (photos)

*References,* in `reference-photos/water-surface/`: five photos Ryan sent on 17 November 2026, with two
screenshots of ours. He asked that the water feel "real", and less like "a thin pane of glass/ice", while still
being seen through. What they show:

- **Calm water over reef rock** (`calm-water-over-reef-rock`; "best ref for calmer water"): near the eye the
  floor shows clear, under a bold net of light whose lines are bright and broad in some places and faint in
  others. A few metres out the surface begins to show: streaks of the sky's blue lie on it, more and more of
  them with distance, drawn out level by the view. Far off it is all a deep blue, deeper than the sky above the
  horizon, and never the pale of the sky's foot.
- **Clear shallows under palms** (`clear-shallows-under-palms`): the same, with the wind on it: where the water
  is ruffled it is a band of dark blue, and between the bands it is clear to the sand.
- **A shore break from above** (`shore-break-from-above`): foam is lace, with the water showing through it
  everywhere but along the breaking line; its edge on the sand is scalloped; the water behind it is clouded.
- **A shore break's face** (`shore-break-green-face`): a wave that stands in shallow water is green and cannot
  be seen through; sand is stirred into its foot.
- **A reef flat and its drop-off from above** (`reef-flat-to-drop-off-from-above`): pale over the flat, a
  glowing turquoise where it deepens, deep blue beyond, the one running into the next over some metres.

- **Ruffled water, against photographs and footage** (23 December 2026; `water-weather/heron-island-ruffled-turquoise-glint`,
  `rangiroa-lagoon-glinting-shallows`, `lagoon-ruffled-blue-motu`, and the wave videos): wavelets have crisp crests, short
  and crossing, with sky on their far sides and the water's own colour on the near ones; glitter runs from faint to white
  and is never all one brightness; out at sea the ruffle goes on to the horizon as dark dashes, level and thinner and
  thinner, and does not end anywhere. Ours has the last two; close to, its ripples are still softer than theirs, and
  combed one way.

- **A wind on the open sea, his four photographs** (25 December 2026; `water-weather/ryan-chop-against-the-sun`, `ryan-chop-in-an-estuary`,
  `ryan-fair-wind-long-ripples`, `ryan-storm-peaked-waves`): "higher highs and lower lows, many smaller ripples chaotically coalescing into
  larger chop". In a fair wind the face is smooth and heaves in long low ripples. As it rises the sea is peaks of every size, steep and dark
  on the side away from the sky and bright on their backs, with streaks of foam between; in a storm they stand against the horizon and spill
  white from their crests. The fine texture does not grow coarser: it is the waves that grow. (Ours has the peaks and the crests now; its
  fronts are still less dark than theirs.)

- **The sea's surface in every wind, some sixty photographs and stills** (25 December 2026; `sea-surface/`, whose `WHAT-THEY-SHOW.md` has the
  measures and `SOURCES.md` where each is from). What the work went by: near water over the deep is a third to a fifth as bright as far
  water, and over pale sand it is the other way about. In any breeze the sea at the horizon is 0.2 to 0.4 as bright as the sky above it: a pale far
  sea in a wind is wrong. A fresh wind's crests are short, end or cross after a few times their spacing, and stand in no rows. Its whitecaps cover
  0.3 to 1.7% of the sea, in very uneven sizes; a strong wind's, 8 to 12%. A whitecap is a torn heap on the top of a peak, brightest at its front
  and thinning softly up the back; the largest lasts about four seconds. Over clear shallows the floor's own colour holds almost to the
  horizon. A wave's crest lets light through, and its hue holds or turns greener down the face (`DECISIONS.md`, 260).

*Rejected:* a coral head showing through the water beside where it stands; the sky showing through clear water;
a sheet of foam with pools of blue-grey in it, which reads as snow.

## Water in weather (photos)

*References,* in `reference-photos/water-weather/`: 27 photos from Wikimedia Commons (`SOURCES.md` there lists
them and their licences), gathered on 18 November 2026 for how clear tropical water looks from a person's
height in different wind and light. What they show:

- **Calm and clear, near the eye** (`kaimbu-lagoon-calm-turquoise`, `bahamas-clear-shallows-ripples`,
  `heron-island-clear-ripples-floor`): the net of light is long flowing lines that branch and join, bright in
  places and faint in others, never a net of even cells; the floor between them is a little darker. Small
  ripples each carry a streak of sky.
- **A breeze on it** (`heron-island-ruffled-turquoise-glint`, `lagoon-ruffled-blue-motu`,
  `miyako-reef-flat-from-cliff`): ruffled all over, from the eye to the horizon: near, the floor shows green
  through crossing ripples; at mid distance blue streaks of sky and windows of green lie mixed; far off it is a
  dark, finely ruffled blue. Over deep water it is dark blue chop in rows.
- **Under cloud** (`mayotte-overcast-turquoise-bay`, `tarawa-lagoon-overcast-shallows`,
  `gili-meno-storm-over-turquoise`, `cocos-keeling-stormy-sky-turquoise`): the shallows keep their turquoise
  under a dark sky, duller; the surface mirrors grey cloud as pale streaks; no net of light, no sparkle.
- **Low sun** (`maldives-sunset-lagoon-glitter`, `heron-island-sunset-sun-glitter`,
  `maldives-dusk-jetty-calm-lagoon`, `cocos-keeling-morning-calm-reflection`): calm water is a pale mirror of
  the sky with a bright path of glitter under the sun; ruffled sea at sunset is dark navy under an orange sky,
  with faint lighter flecks; at dusk a calm lagoon is pale teal and glassy.
- **The water's edge** (`heron-island-foam-lace-sand`, `heron-island-thin-sheet-wet-sand`,
  `seychelles-beach-lapping-waves`): a thin clear sheet slides over the sand with a lace edge; the foam lines of
  small waves are thin and broken; the sand under the sheet shows its own ripple marks. A small wave breaking on coral sand
  (`maldives-eriyadu-wet-coral-sand-at-swash`, in `ground-and-shore/`) is torn and half clear, green water showing through grey-white
  lumps, and little of it is at its lightest; the froth at the sheet's front is a lumpy roll of bubbles with sand showing through; and the next
  wave's front runs up over the last one's sheet (`DECISIONS.md`, 111 to 113, has what ours measures).

No photo was found of cloud shadows lying on a lagoon, nor of rain on the water.

## Waves breaking (videos)

*References,* in `reference-photos/waves/`, each named by its YouTube id; Ryan's words on what each is for.
`docs/ROADMAP_HISTORY.md` has what was measured from them.

- `3jOXW2jrrn0` A drone over Pipeline's reef (96 s). Top-down views, at a slight angle, of waves breaking over a
  real reef in a little wind; also how a reef looks from above, through the water.
- `I0jNG4Ihk8o` A surf film (23 min). Many front-on and angled shots of waves breaking, with surfers for scale.
- `rFgV7EpyxAw` Under water (16 s). How a reef looks under water, and a wave from below.
- `652zUeqI7_E` Waves breaking towards a beach, with surfers and waders for scale (3 min); 0:52 to 1:02 is a good
  stretch: white water spreading over a shallow flat, several lines of break behind.
- `Gd1ZKedLwKE` A cove from the shore on a very windy night (12 hours, a still camera).
- `7bHltyWh_Qc` A reef in Australia from a still vantage point (2 hours). How many breaks there often are, and
  how far a reef can reach.
- `irBF_I8g7y8` Softer, crumbling waves head on (0:10 to 0:40). Not every wave has a lip and crashes: we want
  some of both.
- `y9MEmtDdhB4` A wave breaking on a beach, head on, in a very high wind (19 s).

*What the footage shows, and our wave is held to* (22 December 2026):

- White water is lowest where the lip has just landed and highest about a second later, higher in one place than the
  next. Its outline is torn, never closed, and mist hangs behind the crest, thickest where the wave is breaking now.
- It is a heap of round billows of every size, pale blue-grey between them and never dark. *Rejected on the way:*
  creases like leather, a net printed on it, a grey that read as limestone, single towers that read as snowy hills.
- Foam left behind is threads round stretched openings of every size, with turquoise between; thick in one place and
  thin a stride away. *Rejected:* an even sheet with pinholes, which reads as paper; tan or blue blotches in it.
- The falling lip comes down unevenly, in stretches of some metres. *Rejected:* unevenness finer than about three
  metres, which the mesh draws as stairs.
- The lip's edge is thick and round, never a blade.
- The lip is white in long strands from the crest down the whole of its fall, with clear green between them.
- White water is grainy all through, with clots and hollows between the size of a billow and of a drop, and as bright at its
  foot as half way up. It ends in thrown drops all round, never in a line and never in haze. *Rejected on the way:* a
  smooth blue belt along the foot, speckled fog, cotton wool, creases like old paint.
- From the air the wave's body is the whitest thing there is, and the sheet it leaves is a net over milky teal. (The body
  is burnt out to one white in the drone's film; that is the camera's.)
- A small bore crumbles over some seconds, from a line along its crest outwards, and tapers at its ends.
- A wave's face is darker and bluer than its top, and its glow comes in patches. The ripples climb it slower and slower
  and go out with the lip; they never run over the top of a wave that is about to break.

*And of the wave on the sand, its foam and the hour* (24 December 2026, evening; `DECISIONS.md`, 238 to 242):

- A wave comes in to the beach green, with nothing white on it, until its own lip throws. *Rejected:* a patch of white on its face a second before.
- The falling sheet of a small wave begins to whiten along a soft line. *Rejected:* threads each from a height of its own (fur), wide patches (a row of blots).
- The froth on that lip lies on its edge. *Rejected:* round tufts (a string of pompoms), flat dashes under the edge.
- The reef's dying wave stays one white bank until it is low. *Rejected:* torn like a shore wave (a pane of glass with holes), a row of pale pads at its foot.
- A whitecap is a slim bright crest with a wide patch of fine net beside it and the blue in every mesh. *Rejected:* one solid white over both.
- Foam is never lighter than the light it stands in: with the sun on the horizon it is darker than the sky.
- From below, the surface's patches are long and liquid. *Rejected:* a torn hem of bright threads (too sharp), a sheet of plastic (too smooth).

### Waves from soft to heavy (photographs, 23 December 2026)

*References,* in `reference-photos/waves/breaker-types/`, with who took each and its licence in `sources.md` there. H is the wave's height. How far down
the white reaches was measured on the pictures, to within 0.15 H; the slopes are judged by eye, for hardly any picture looks along a crest.

| Shape | The face, a third, half and three quarters up | The crest | The white |
|---|---|---|---|
| Soft | 25, 35, 45 degrees | round | starts at the crest, often in patches; 0.2 to 0.5 H down at first, then all of it; hugs the face, 0.1 H thick |
| Crumbling | 30, 45, 70 | sharp, and feathers first | a small thin lip, clear, that lands 0.35 to 0.6 H down, in a low white roll |
| Plunging | 35, 55, 90 | sharp | a curtain with clear streaks right down to the foot, and a splash before it 0.7 H high |
| Barrelling, heavy | past upright | a thick lip | thrown clear, a lit teal wall behind it, a burst as high as the wave and higher |

- From soft to plunging it is the crest that changes first: it sharpens and feathers while the lower face hardly alters.
- A plunge that has closed and a soft wave that has broken both are white to the foot. What tells them apart is how far the white stands off the face, and the burst.
- *Rejected on the way:* a small lip that whitens all over at once (a ruled curtain); the first white of a soft wave as separate balls; mist on the
  water ahead of a lip that has not landed; the lip's white starting in one row of points part of the way down (a fence); the hollow under a lip nearly black.
- *Still short of the photographs, by a critic who saw only them and ours:* barrelling and heavy are too alike from in front; from the side the hollow is
  flat, with no round wall; run-out white water is one even mass with a smooth top, where theirs has clumps, hollows and dark water between.

### White water, measured (23 December 2026)

Ryan's seven photographs of waves between soft and barrelling (`reference-photos/waves/breaker-types/ryan-*.png`: a crumbling wave with a steep face, two from the side, a very large
soft one, one nearer crumbling, two nearer a barrel). What they show that ours had not: the faces are smooth and deep green, with hardly a ripple; the white comes down a soft
wave in tongues, with clear face between; it is lumps of light and shade and not one even white; a mist of drops stands off the crest; and behind the wave lies lace, not a sheet.

The light of the white water, as shares of the lightest there is, over a box of it: how much it varies between patches a quarter and an eighth of the wave's height across, and
its darkest tenth, its middle and its lightest tenth.

| | a quarter | an eighth | darkest | middle | lightest |
|---|---|---|---|---|---|
| photograph, sunlit | 0.086 | 0.104 | 0.71 | 0.87 | 0.94 |
| photograph, overcast, a soft wave | 0.043 | 0.051 | | | |
| ours, before | 0.024 to 0.027 | 0.028 to 0.030 | 0.84 | | |
| ours, now | 0.048 to 0.055 | 0.057 to 0.060 | 0.77 | 0.86 | 0.94 |

Its shade is a grey blue: 155 178 201 in the photograph, 175 200 223 in ours (it was paler still).

## The lagoon shore

*References:* a lagoon with sand islets from the air; a gentle shore where clear water thins to nothing over
white sand; a leaning palm over the water's edge.

*Approved:* no surf. A film of water laps a hand's breadth up the sand and slides back. (In a light wind ripples a finger or two high come in too,
since 23 December 2026: Ryan has not seen them yet.) From a medium wind small
waves come in every couple of seconds, in stretches a few metres long and at a slant, break a step or two out and
run up as a foamy sheet with an uneven edge. In a high wind they have real height and come in sets.

*Rejected:* a white edge line that looked detached from the water; any straight or hard-edged shape at the
waterline.

## Reef and sea floor

*References:* coral gardens under water (branching, brain and table corals in tan, purple and pink); a reef flat
seen through clear water as brown and olive patches; coral heads rising from sand.

*Approved:* flat-topped coral heads with rocky, buttressed feet that run into a rocky apron on the floor; corals of
several kinds on top; clams; reef fish in small parties that spread through the lagoon; short sea-grass beds.
Ryan plans more reef passes later.

*Corals (22 December 2026, for Ryan to judge):* boulders are domes of lobes, dark in the creases; tables flare from a
stalk to a thin, ragged, pale rim, in one to three tiers; staghorn is a thicket; a stand is of one kind and one
colour, and stands cover the high ground of the reef's slopes, which were bare. Five of five to a fresh judge.

*Rejected:* kelp (replaced by short sea grass); bare platform tops; heads that sat on the sand without blending in;
heads as platforms of cracked rock; one lacy mottle on every kind of coral; a table coral as a flat many-sided
disc; the old-reef ground round a head ending in a straight line at the waterline where the head stands near
the beach ("weird/hard cutoff", 19 November 2026).

*Still weak (Ryan, 19 November 2026):* "the coral and other under water textures need refining".

*Now (20 November 2026, for Ryan to judge):* a head is one great boulder coral, its sides alive and lobed and
its flat top dead rock; each kind of coral has its own surface close to (a brain coral's grooves, a boulder
coral's skin, warts); tables are thin uneven plates with pale rims; the sand of a shallow floor is rippled;
rubble is the gravel's picture (`ROADMAP_HISTORY.md`, "The fourth sitting").

*References for it,* in `reference-photos/coral/`: 28 photos from Wikimedia Commons, gathered the same day
(`SOURCES.md` there), all but one in natural light, most from Rose Atoll, Kingman Reef, French Frigate Shoals,
American Samoa, the Maldives, Réunion and the Torres Strait. What they show:

- *Colour.* Corals in daylight are earth colours: mustard, khaki, olive, tan, brown, a dusty pink, a grey-blue
  staghorn. None is a pastel, and none is as light as sand (the table above). Tips of branches and rims of
  tables are paler. The colours first given from these are in `world/reef/coral-kinds.ts`.
- *Surface.* A lobed coral (`porites-lobata-surface-close-hawaii`) is lumps a hand across under a fine even
  grain of polyps; a brain coral (`leptoria-brain-coral-grooves-reunion`) is close winding grooves, pale ridge
  and dark valley; a table (`table-acropora-hyacinthus-surface-maldives`) is a carpet of short upright twigs.
  Ours are smooth.
- *Whole heads* (`porites-lutea-head-on-sand-reunion`, `massive-coral-heads-on-sand-tau-american-samoa`,
  `lagoon-coral-head-porites-pocillopora-french-frigate-shoals`): a head is one or two great domes, or a rock
  crowded with a few kinds, standing straight out of clean sand. Ours are piles of balls.
- *The floor.* Old reef and rubble are grey-brown under a fuzz of turf algae
  (`pocillopora-verrucosa-on-rubble-maldives`); crusting pink algae is a dusty salmon
  (`coralline-algae-encrusted-coral-rose-atoll`); sea grass is sparse green blades on grey-white sand
  (`seagrass-thalassia-sand-floor-vanuatu`).

*More,* gathered 20 November 2026 (nine, in the same folder): four boulder corals seen whole from the side,
khaki domes of close-packed lumps standing on sand or rubble, one with a diver for scale, two to three metres
high (`porites-lobata-dome-on-sand-side-reunion`, `porites-lobata-big-round-head-with-diver-guam`,
`porites-domes-field-american-samoa`); a mushroom-shaped bommie on white sand; patch reefs from the air and
from a boat, round and dark in a pale lagoon (`fakarava-lagoon-patch-reefs-from-air`); ripples in lagoon sand
seen from a drone (`maldives-meeru-rippled-lagoon-sand-from-drone`). Not found: coral rubble under water;
sand ripples from under water.

Not found: ripple marks on a sand floor; a microatoll at a useful size.

*Ryan, of that (20 November 2026):* "the under water grounds textures and patterns have a lot more room to be
improved. Much more variance is needed and as well the patterns we have now do not look natural." The floor
then was one sheet of pale sand with ripples in combed bunches, soft dark blots where reef was meant, and a
fuzz of pink and grey on the crest: every pattern a noise, and every edge a blur.

*References for the floor,* in `reference-photos/sea-floor/`: 23 photos from Wikimedia Commons, gathered that
day (`SOURCES.md` there). Some are Caribbean or the Red Sea, and two reef flats were taken dry at low tide:
those are for shapes, not colour. What they show:

- *Ripples* (`cuba-shallow-sand-ripples-from-above-water`, `bahamas-rippled-sand-caustics-looking-along`):
  low ridges a hand's breadth apart, each only a few hand's lengths long before it forks, joins its neighbour
  or dies: a tight net over the whole of a shallow floor, soft in contrast. Never long combed lines, and never
  in bunches that fade out.
- *Rubble* (`maldives-ari-rubble-and-sand-from-above`, `tahiti-lagoon-sand-with-scattered-rubble`): small
  lumps and sticks a finger to a hand long, packed close, grey-white and nearly as light as the sand, dark only
  in the crevices between. A few pale pieces lie about on open sand; slabs do not.
- *Hard floor* (`kaneohe-bay-reef-flat-pavement-looking-along`, `midway-back-reef-coralline-rock-and-pale-floor`,
  `guam-reef-flat-exposed-pitted-pavement-and-channels`): knobs and humps of old coral cemented together,
  pitted everywhere, olive to brown under turf, mauve to pink where coralline algae crusts it (very pink at
  Rose Atoll, grey in the Bahamas).
- *Where grounds meet* (`heron-island-reef-flat-sand-pockets-among-acropora`,
  `american-samoa-sand-with-ray-beds-against-reef-rock`): white sand lies in pockets and gutters of the rock
  and meets it at a crisp edge; knobs of rock stand out of the sand near a reef.
- *A reef from the air* (`lizard-island-reef-patches-on-sand-from-the-air`): a patch's edge is lace, with
  islands of rock off it and bays of sand in it.
- *Sand with life on it* (`raiatea-shallow-lagoon-sand-with-algae-patches-from-above`,
  `red-sea-sand-with-red-brown-algae-tufts-ray`): blotches and tufts a hand to an arm across, only a shade
  darker than the sand.

Not found, and so painted from what is known of lagoon floors and not from a photo: the mounds and funnel
pits that burrowing shrimps and worms make in lagoon sand. Thin: the fore reef's floor in natural light.

*Now (20 November 2026, for Ryan to judge):* the floor is sand, rubble and rock, each laid by how much of it
belongs in a place. The rock is a painted picture of reef pavement, and the sand floods it to a level, so
that a reef's edge is knobs of rock standing out of sand and then gutters of sand running into rock. Rubble
fringes each reef. Shallow sand is a net of ripples; deeper it is humped and pitted by what lives in it, and
blotched with a film of algae. The lagoon's rock is under turf, the ocean reef's is crusted pink, most of all
on the crest (`ROADMAP_HISTORY.md`, "After the night").

*Ryan's second notes, the same day:* ripples "banded and unnatural" in places (they came and went in bands,
where the waves they were summed from cancelled: now of one height everywhere, forking where the sum comes
to nothing); "the face of the cliff/dropoff should be less sandy probably more rocky" (sand rests at some 30
degrees: steeper ground is now bare reef, and the fore reef's slope is rock unless it is a terrace). And of
the water, "the level of opaqueness based on depth is a bit too stark", and then "distance from the observer
is what would determine opaqueness looking at something through water. Not strictly the depth": the surface
hid things by the depth under each spot of it, with a step, and was a lid over every pool; now each thing
under the sea is veiled by the water its own light comes up through, by degrees (`ROADMAP_HISTORY.md`, "his second
notes"). Rejected with it: water that turns solid at a depth, or along a line across the lagoon for a low
eye; the surf zone's cloudiness as a veil of its own; shadows on the sea floor at a low sun, which the
straight shadow map lays tens of metres from where bent light would. And after: what is under the water
drawn where it stands and not where it seems to (from a shore that falls away, its shallows were a flat
band of the water's colour); the screen's own drawing let show through the shallowest water (a dark line
along the beach's edge, things showing in it a second time); things raised less than the whole way to
where they seem (a blue band at the beach's edge); the ripples bending what is under them by a quarter of
their slope, as real water does ("slightly too busy and disorienting on eyes": it is 0.14 now); only what
is under the sea moved in its picture, and nothing out of it (a seam along the lagoon's waterline, the
shadows on the sand under the water a hand's breadth off the same shadows on dry sand). On his return, 24
November 2026: "looking amazing", and still "a bit busy for eyes and disorienting", to be made softer and
not taken away (`ROADMAP_HISTORY.md`, "After the weekend", has what moves, measured); the water a step clearer at
his word (two thirds hidden by 6 m of it, where it was 4.6). 26 November 2026: "still a bit clearer" (8 m);
and the two softenings he chose from those proposed are made: what is under the water is bent by the broad
and middling ripples and not the fine ones (which made it shiver), and the net of light is fainter (five
eighths of what it was). Rejected with them: a footprint painted on the sand in a colour of its own (a pale
tan disc by night: a print is light and shade, and now darkens the sand under it in whatever light that is
in), and spray with a colour rule of its own (warm whenever the sun was down, so tan against a blue sea at
night, as the foam had been before it: the two now share one rule, `src/sea/foam-in-this-light.glsl`).

Moving through that water in a full screen turned his stomach (26 November 2026; `ROADMAP_HISTORY.md`, "Wading made
him queasy"). His eyes on six switches: a slower pace through water was a very large benefit, no raising a
large one ("the effect is overdone and something about it seems off, something about the way we do this is
far from natural": but without it "the scene does not look realistic"), a raising steadied against the
eye's rise and fall and a steadier eye some, no bending and no net of light none. Rejected for it, each
measured: a pace that jumps between walking, wading and swimming, and a swimmer at three times a
swimmer's pace; **the raising worked out for the eye's height over the still sea** while a wave lifts the
swimmer and the water with him (the floor heaved five degrees for a hand's breadth of wave); **a rule for
the raising that had not settled** (from a swimmer's eye the floor lay up to two degrees from where the law
of refraction puts it); and **only the ground's corners raised**, two metres apart, with the sand between
them going in proportion where the raising does not (a level floor worked like dough as the eye passed
over it). What is under the sea is now drawn where the law puts it, to a fifth of a degree at the worst
measured, and a level floor flows steadily under a steadily moving eye.

*What real water shows from a low eye* (twenty photographs from a swimmer's eye to a boat's side,
`docs/reference-photos/low-eye-water.md`; the physics in `docs/research/seeing-through-water-from-a-low-eye.md`):
the floor's detail reads over the nearest quarter of the water at most from a swimmer's eye, over two
thirds wading in very shallow water with the camera a metre up, over four to six tenths from standing
height. In sun and ripples it goes by degrees, over a fifth of the water: a crisp net of light, then fine
squeezed lines, then soft mottle, then plain tone, then the sky's mirror, and every abrupt change is a
change of depth. The far water is the sky's mirror or the water's own colour. A breeze breaks up the near
floor but hardly shortens the reach; glassy water under a low sun is mirror almost at once. Rejected by
it: **the floor drawn sharp to the horizon from a low eye** (squeezed up under the surface, it crawled as
the eye moved, and no photograph shows it). The fine ripples now smear it, by the law's own measure. Dusk
is a step lighter (the water's own colour with the sun at the horizon, 0.54 of its day colour where it was
0.46): his "maybe a bit lighter".

*How deep water looks, and why* (26 November 2026, when Ryan asked what the raising is in the world: with
it whole the water "looks more natural" but "loses all of its feeling of depth"). Water does look shallower
than it is, by an amount that is the law of refraction's and no one's to choose: three quarters of its depth
looking straight down, half at thirty degrees below level, a third at twenty, a fifth at ten. So a level
floor 1.5 m down seems, to a wader with his eye a metre over the water, 1.1 m down at his feet, 0.75 m three
metres off and a hand's depth (0.26 m) at eight; to a swimmer's eye it seems a hand's depth at five metres.
That is what a camera at the eye records, and what we draw to a twentieth of a degree. What tells a man the
water is deep all the same is not the floor's place: it is the water's colour, which deepens with every
metre (ours does as clear water's does: seen straight down, sand five metres down is 0.43 as bright as sand
one metre down and has lost its red, where the arithmetic of clear water gives four to five tenths); the
surface seen as a sheet of its own, with the sky in it, sliding over the floor as he moves; the far floor's
detail lost in the ripples' smear, so that he sees the floor clearly only near his feet, where it is least
raised; his own legs and shadow, and the wake he makes; and knowing how deep he stands. (Not, as was first
said here, the far floor lost in the sky's mirror: measured against the law on 27 November, a sea in a
breeze mirrors four tenths of the sky at most, and ours had mirrored six. Its share is the law's now, for an
eye with no filter before it: a twentieth looking down at thirty degrees, a fifth at fifteen, a third at
five. `ROADMAP_HISTORY.md`, "The feeling of depth: a plan", has the table.) His wake and his shadow are drawn since
then; his body is not. The debug panel's `raising`
slider sets how strongly the sea bends light, as a share of what water does: less than 1 is another liquid,
drawn truly for what it is.

*The targets (20 November 2026):* eight pairs, each a photograph beside our view from the same height, way of
looking and light (`tools/look/boards/pairs.json`, which says what each shows; `ROADMAP_HISTORY.md`, "the plan"). A
pass at the water or at its floor is judged on them, and on the fly-round, at full size. What the photographs
have that ours has not, as the pairs first showed it: patches of reef and weed have soft edges that the
ripples break up; at a low angle far water is the sky's mirror, and nothing under it shows; a lagoon at dusk
is all mirror but at the feet; sand ripples are fine, even and everywhere, and low in contrast. (It was
also said then that water half a metre deep over white sand is all but colourless where ours was turquoise
from the first step: measured, ours is no stronger in colour there than the photograph's. By day our water
is within the photographs' own spread: `ROADMAP_HISTORY.md`, "The water's colours, measured on the pairs".)

*A caution for the boards:* a row whose photographs differ in kind averages to a colour none of them has.
"Sunset: the water" is a teal sea, a pink-grey lagoon and a navy sea, and their average is grey: measure
such a row photograph by photograph.

*Rejected in that pass:* the stones' picture laid twice as large for rubble (slabs on sand); a thin scatter
of the same over wide stretches (a mosaic with sand in the gaps); a skirt of rubble as wide as the old soft
halo round a head (the lagoon by home, which is bright sand, became a grey field); the litter's picture,
bleached, as sticks of broken coral (it read as leaves and straws); the film of algae as one broad even
stain (a blot again); crust painted as discs (stickers); trails in the sand as smooth arcs (they read as
drawn rings). And after: ripples laid by the shore's picture (kinked at its every step); steepness from the
mesh (stepped edges); rubble as an amount falling away from a reef (a grey halo, sprayed on), and as a
scatter on open sand (slabs); the film of algae as noise cut at a level, with a speckle (an airbrushed
stain), and covering most of the sand with holes in it (camouflage).

## Under water

*References,* in `reference-photos/under-water/`: 21 photos from Wikimedia Commons, gathered 19 November 2026 for
the second sitting (`SOURCES.md` there lists each with its licence, depth, light and colours). All but three are
in plain natural light, which matters: a flash puts back the red that water takes away. What they are for:

- *How colour goes with distance* (`palmyra-snorkeler-over-table-coral-shallows`,
  `palmyra-coral-field-fading-to-blue-green`, `kingman-reef-natural-light-red-gone`): at 2 to 4 m, tan coral is
  cyan-green by 10 m and plain turquoise by 20; deeper, khaki goes to blue-green with no red anywhere.
- *The surface from below* (`moorea-shark-mirrored-in-surface-from-below`, `red-sea-reef-looking-up-at-surface`,
  `bahamas-sun-through-surface-from-depth-bubble-ring`, `eilat-sun-through-surface-blue-gradient`): a window of
  bright sky overhead, and outside it a dark mirror of the floor; the sun a blurred white spot in a pale glow.
- *Shafts of light* (`red-sea-sun-rays-in-open-blue-water`, the only clear one): slanting, soft-edged, fading
  downwards.
- *The net of light* (three from Kona): coarse and bright on sand, lying across rubble, coral and fish alike.
- *Half above, half below* (two from Moorea), one of them under heavy cloud.

Not found: white water under a breaking wave from below; dusk; a level view across bare lagoon sand.

*More,* in `reference-photos/under-surface/`: 23 photos from Wikimedia Commons, gathered 20 November 2026 after
Ryan's notes on the second sitting (`SOURCES.md` there), for three things:

- *Shafts of light* (8). Looking up towards the sun there is a burst of very many fine streaks all round it
  (`rays-sun-through-ripples-looking-up-bondi`, `rays-fine-fan-all-round-sun-brittany`,
  `rays-sun-starburst-open-blue-mediterranean`), only a little brighter than the water, and the sun itself a
  white dazzle. With the sun to one side there are a few broad, soft, slanting bands that fade halfway to the
  floor (`rays-slanting-shafts-sun-to-side-over-reef`). Over white sand they fade well above the floor
  (`rays-faint-shafts-over-white-sand-bahamas`).
- *The surface as a mirror* (8). Calm, it doubles the reef almost perfectly, with a band of far blue water
  between the thing and its image (`mirror-calm-surface-over-reef-flat-red-sea`). Ruffled, the image breaks into
  long fine streaks, dark and bright side by side (`mirror-rippled-surface-reflecting-reef-red-sea`,
  `mirror-ruffled-surface-green-reflection-red-sea`): that is what looks like metal. Over shallow sand it
  mirrors the sand (`mirror-surface-reflecting-sand-shallows-aqaba`). Straight up, the window of sky has a sharp
  edge made wavy by the ripples, and outside it the surface is dark
  (`mirror-snells-window-edge-from-below-barbados`).
- *Waves from the water* (7, all toned as surf photographs are). Only one is from wholly under water
  (`wave-breaking-crest-from-below-bubbles`): the curl's underside a bright cyan sheet, a sharp white line at
  the lip, a ceiling of fine bubbles above and dark green water below. The others are from inside a barrel at
  the waterline: the wall goes from teal to a clear cyan at the lip, and white water is white.

Not found: a swell passing overhead; a plain cloud of white water driven down; rays reaching a sand floor.

Ryan, 19 November 2026: "we want beautiful and realistic underwater scenes as the player will spend decent amount
of time there", and that includes "how the surface looks from underwater".

*Rejected:* bubbles as rings circling the eye, and rays of light as stripes fixed to the screen ("tacky"); the
sun from below as ovals with a rim; glints all of one size in rows ("polka dots" again); rays as thin rods of
even brightness.

*Now (20 November 2026):* the water a bright turquoise over sand and a deeper blue over the reef, as the photos
measure it; things losing their colour with distance, red first, until at twenty-five metres there is only the
water; sand under water pale under its net of light; fine specks hanging in the water. Ryan, of that: "This is
great", with the surface to be "a bit more metallic maybe" and the rays "a bit more realistic". Since then: the
surface a window of sky broken into white pieces by the sun, with a crisp edge, and beyond it a dark mirror of
the floor with bright glints on it; a burst of fine rays about the sun and broad soft shafts from the side; foam
a pale ceiling from below, and a cloud of bubbles driven down where a wave breaks (`ROADMAP_HISTORY.md`, "The second
sitting" and "after Ryan's notes", has the figures and what is left).

## Sand and beach

*References:* white coral sand with rubble, shells and a line of wrack; footprints and hollows; palm shade on
sand; dark boulders and pale jagged limestone at the water's edge; a beach hut under palms.

*Approved:* clean, near-white sand in zones by height, each boundary wandering; dimples and wind ripples in dry
sand; a narrow wet strip; scattered shells and pebbles; real rocks of five kinds placed in groups.

*References (photos),* in `reference-photos/ground-and-shore/`: 26 photos from Wikimedia Commons, gathered 19
November 2026 (`SOURCES.md` there), nine of them from one islet of Majuro Atoll, the rest from Rangiroa, Midway,
Palmyra, Fakarava, Aitutaki, Diego Garcia, the Maldives and Heron Island. What they show:

- *Sand.* White, of one colour, marked by footprints in light and shade alone
  (`heron-island-coral-sand-beach-footprints`). A palm's shade on it is a soft grey two thirds as light as the
  sand beside it, never dark and never blue (`rangiroa-motu-palm-shade-on-white-sand`).
- *The ground under coconut palms* (`majuro-bikrin-coconut-sprout-on-gravel-floor`,
  `majuro-bikrin-coconut-grove-interior`, `rangiroa-coconut-grove-on-white-sand`): pale grey coral gravel and
  sand, strewn with brown husks, grey dead fronds and dry leaves; green comes from scattered herbs, seedlings
  and vines, not from a lawn. (Ours was turf until the third sitting.)
- *Where plants begin* (`midway-beach-morning-glory-runners-over-sand`, `midway-beach-top-plant-edge-midday`):
  creepers run out over white sand in loose patches from a wall of shrub; the sand between stays clean.
- *Rubble and reef flat* (`majuro-bikrin-reef-flat-low-tide-meets-beach`,
  `majuro-bikrin-coral-rubble-and-sand-close`): sand, then a band of grey rubble and cemented slabs, then the
  flat.

*More,* gathered 20 November 2026 for the third sitting (12, in the same folder and its `SOURCES.md`):

- *Grove floors from standing height* (five, from Kiribati, Fakarava and Cocos Keeling). Three kinds, all
  grey: pale coral gravel with a few nuts and a dead frond (`kiribati-coconut-grove-gravel-floor-fallen-nuts`);
  bare grey-white sand under leaning trunks (`fakarava-farakau-open-coconut-grove-on-sand`); and, where the
  palms stand thick and nobody clears it, a floor buried in grey-brown fronds
  (`cocos-keeling-direction-island-coconut-grove-floor`). Litter is grey-brown, not orange.
- *A track through palms* (`kiribati-sand-track-through-coconut-palms`,
  `cocos-keeling-west-island-sand-road-through-palms`): smooth pale sand, low green creepers along its edges.
- *From the air* (`diego-garcia-east-point-coconut-plantation-from-air`,
  `diego-garcia-west-island-islet-from-air`): canopy from beach to beach, the ground between the crowns a pale
  grey; a ring of rubble round a small islet.
- *Nuts and fronds close to* (three): weathered nuts are grey; dead leaflets are grey strips.

*Now (20 November 2026, for Ryan to judge):* the islet's ground is coral sand from shore to shore, with banks
of grey gravel, the trees' litter under their crowns and creepers running out from the shrubs, each a picture
of the real thing (`ROADMAP_HISTORY.md`, "The third sitting"; `DECISIONS.md` 20). The lawn is gone. Ryan, before it
was tried: "judge both what looks best and as well fits a real island".

*Leaves' edges (22 December 2026, for Ryan to judge on the desktop):* smooth, near and far, where they were staircases of
dots that crawled as the eye turned.

*Hollows, shells and shade (22 December 2026, for Ryan to judge):* a hollow is a narrow, broken crescent of shade
with a bright wall across from it, and the floor between as light as the sand; shells are bleached, with now and then
a faint pink one. Shade on our sand was suspected of being too dark and measured right: 77 to 96 of 255 against 72 to
99 in the photographs. What lies in a tree's shade has only a quarter of the relief the sun gives it.

*Wet sand (measured 24 December 2026):* beside the same sand dry it has 0.86, 0.84 and 0.80 of the red, the green and the blue: darker,
and hardly warmer. On a white beach it is grey-beige; tan wet sand belongs to a tan beach.

*Rejected:* tide lines that read as contour lines; hollows as soft grey ovals (smudges), and with an even rim all
round (craters); large shells all salmon pink; one pebble per cell ("polka dots"); rocks made of noise
("crumpled dark paper"); relief strong enough to read as dirt; ground cover as blotches of noise, and as lawn;
a scatter of grey stones on white sand (a leopard's coat: a lone stone is bleached pale).

## Plants

*References:* groves of tall coconut palms with leaning trunks; a dense belt of beach shrub under the palms;
broadleaf trees; patchy sun-bleached turf.

*Approved:* palms in four trunk shapes, a shrub hedge, scrub, broadleaf trees, screw pines, ground rosettes,
vines, fallen fronds and stumps. All sway with the wind.

*Shade (measured 24 December 2026):* the middle tones of a bush in a tree's shade are 67 to 104 of 255 in the photographs, its trunks 88 to 108: no
leaf there is black. A fern in a grove has 1.1 to 1.3 times as much green as red, and a third to two thirds as much blue as green.

*Rejected:* lawn-like grass; bushes that were faceted balls wrapped in a leaf picture ("circular"); fronds folded
so steeply that they read as bare ribs.

*Still weak:* short turf is sparse flat cut-outs; vine leaves are angular close to. (Far palms looked thinner
than near ones until 19 November 2026.) Ryan, the same day: "the ground textures/cover do not look great", to be
refined over a good number of passes against real references "for a more realistic and aesthetic look".

### The ground's own things against photographs (8 December 2026)

What fresh judges and critics said of each, shown it beside photographs (`docs/ROADMAP_HISTORY.md`, "The sixth
sitting", has the rounds; `docs/reference-photos/islet-ground-and-feet.md` the photographs):

- **Driftwood** is bleached "bone-white to silver-grey in sun, mid grey in shade", "as bright as or brighter
  than the sand", a cool silver and not a warm one; its grain and long cracks run along the limb; its broken
  ends are as pale as the rest, worn round or splintered; it lies part sunk, with sand banked against it.
  Ours passes at ten metres and not at arm's length: its ends are dark, it is not bedded, it is two shapes.
- **A tussock of bunchgrass** is two to three times wider than it is tall; its blades, a few millimetres
  wide, leave a broad foot at every angle from upright to lying on the sand; a third of it to all of it is
  straw, bleached grey-tan, packed in the heart and matted round the foot; its green is a greyish blue-green,
  dark against the sand; tussocks stand apart, no two alike. Under trees the grass is a low patchy sward.
  Near the eye (the judges of 8 December, the afternoon): a blade is flat and lance-shaped, "about forty
  times longer than wide, folded along the rib", glaucous, with a paler midrib; blades are of "very
  unequal lengths", the long ones arching over and trailing on the sand "to twice the radius"; the dead
  are "tan to grey-brown, narrower and curled", shredded and tangled, "under and outside the green",
  round "a dark grey-brown" heart of thatch; slender jointed flower spikes stand above the leaves. Ours
  has the blades, the dead and the heart; it has not the spikes, and inland it is tufts on bare litter
  and not a sward. Its far tussocks are a picture of its near ones, each blade once, and are thin for it: a
  tussock's bulk wants to be the plant's own (more blades, more dead), not the card's. Near and far change
  places dot by dot at one size: what grows or sinks as one walks up to it is what the eye catches.
- **A tree's foot** has no clean line where bark meets ground: sand is lapped against it, litter lies in
  the angles of its roots, the ground is darker and more littered at it than a step away, and the bark
  itself changes towards the ground (stained, mossy, lichened). A coconut's is a swollen bole ending in a
  mass of fine roots; a broadleaf's sends out rounded ridges that dive into the soil.
  *Kind by kind, from the seventh sitting's judges (8 December, the morning):* a coconut's bole "swells
  in a convex curve" over two hands' height and "is widest at or within a few centimetres of the ground",
  "lumpy and lopsided", a dull grey-brown at the sand and not orange; a leaning palm's is "a broad
  upright mound and the trunk curves out of it". A Cordia's roots (and any tall broadleaf's) "are few
  and unequal, several times longer than wide", each "a ridge whose crest starts one to two
  trunk-widths up the trunk", "round-backed like half-buried pipes"; they "come down steeply, then bend
  to run flat, wander, and are still thick where they go under"; "the hollows between roots and the
  join with the ground are the darkest places", and the trunk "comes straight down to the ground between
  the roots". A Pisonia's stems, several from one spot, are "fused into a single lumpy shared base",
  and its slender ones "enter the ground with hardly any flare": yet ours with plain slender stems
  were "pipes or sawn posts", and each stem keeps roots of its own. A heliotrope's trunk "goes into
  the sand nearly straight", its bark's plates "chunky...
  darker and more broken towards the sand": yet drawn with no spread at all ours was "a post pushed into
  the sand", and what passed is a narrow foot broken into ridges. *Still owed at every foot:* "the shade
  stops at the bark" (the ground in the hollows is as bright as open litter), nothing is banked against
  the bark or caught between the roots, and the foot wears the trunk's own bark stretched over it.
- **A frond lately fallen** is seldom green. On the palm a frond turns before it falls, "yellow-olive
  leaflets and golden midrib"; on the ground it is "russet to orange-brown with limp, folded leaflets", then
  "silver-straw to grey-brown". A leaflet browns from its tip, in blotches, and is never one colour from end
  to end. No photograph has a green frond on the ground; one in five of ours is green all the same, by
  Ryan's own note ("would expect to see some fallen fresher/green").
- **Young naupaka** at a hedge's edge is the hedge's own leaf at its own size, in "a tight cupped rosette
  held up on a bare stalk a hand to a forearm high", its stems "stout, tan, ringed, often leaning"; it
  stands as a skirt against the parent mound or as a colony of dozens thinning outward, never one alone
  on open sand; it is "evenly a little lighter and yellower than the hedge", with dry brown leaves at
  its foot. A hard edge over bare sand is real too, and tidier.
- **A plant of few leaves in the open wants light in its shade.** The sun at noon stands two fifths of
  the way up the southern sky here, and the cups on the side of a young shrub away from it, lit as that
  side of a ball, had a quarter of the light of the ones beside them: "unlit leaves go black... reads as
  a bug up close", where on white sand "the shade is filled with light" and shaded leaves "stay a glossy
  mid green". In a bush that side is hidden, and in the bush's own shade. Lighting every cup from the sky
  instead is no mend ("one flat mid-green... paper cut-outs beside the lit mound"); a least light, the
  sand's thrown back up, is ("dark green and still read as leaves"): `leaf-light.ts`,
  `lightLeavesInTheOpen`.
- **Rejected:** a frond turned russet ("a pure orange-red that no photograph shows... dark green beside
  rust"); a young shrub as a few rosettes held up on thin forking stems ("spindly shuttlecocks of straight
  sticks with small tufts", taken only when seen from above), and one lit evenly from the sky; a fresh nut browned a little (not to be
  seen from two steps).
- **Rejected:** a flat mat drawn under a tussock ("a sheet of green paper"); a skirt of roots drawn round a
  palm's foot as a shape of its own ("a pleated curtain"); driftwood warmed to bone and softly shaded
  ("a fresh brown log", "a bone"); a scanned limb drawn a fifth of its size for a stick ("a small smooth
  cream stick"); a tussock of a few long blades thrown out among short ones ("small agaves"); a card of
  grass near the eye, whatever its picture ("five or six thick fuzzy arms" from above, "a blur... with
  no blade in focus" at arm's length); a card bearing another plant than the blades it gives way to
  (scanned tufts of a meadow grass: "the transitions on the grass are far too obvious and jarring"); a tussock most of whose blades are short ("meagre"), or with a
  heart of rust-brown; dead blades the width and shape of living ones ("cream-white paper strips").

### Leaves against photographs (7 December 2026)

What the photographs measure (`tools/look/leaf-colour.ts`): the dots of a picture that are leaf (far less blue
than green, no less green than red), their mean, and that as a share of the same picture's sand.

- **Over 24 photographs of islets at midday** the leaf dots have 1.05 to 1.37 of green to 1 of red (middle 1.18)
  and 0.36 to 0.59 of blue to 1 of green (middle 0.49), and are 0.39 to 0.55 as light as the sand beside them.
  Ours were as light, and too pure a green: 1.33 and 0.41.
- **Palm crowns** in seven of them: 1.05 to 1.27 of green to red (middle 1.16); ours 1.32, now 1.14 to 1.27.
  Every dot of a crown that is not sky, sorted from dark to light in thirds (nine photographs, 22 December 2026): the
  darkest third is 0.30 to 0.48 as light as the lightest (0.36 on the average). Ours was 0.39 to 0.50, and is 0.34 to
  0.43 (`docs/DECISIONS.md`, 65). A critic's "too olive" was this: a crown lit alike all through.
- **Kind by kind, close:** naupaka 1.14 to 1.55 (its own green is right, and vivid); beach sunflower 1.5 to 1.56;
  morning glory 1.04 to 1.13 in four (a yellow olive), but 1.05 to 1.43 in twelve, the middle 1.18, with 0.27 to 0.60 of blue
  to green, the middle 0.38 (24 December 2026: ours was 1.07 and 0.15, and is 1.21 and 0.34); bunchgrass 1.10 to 1.18 with three fifths as much blue as green
  (grey); the fern 1.26; the pea 1.28 to 1.38; young palms about 1.17; the spider lily 1.18 to 1.30.
- **A hedge of naupaka at midday beside its sand** (Midway, `midway-beach-top-plant-edge-midday`), its dots
  sorted from dark to light and averaged in fifths: 22 46 3, 46 74 15, 62 91 29, 80 109 46, 128 153 105, with
  the sand at 216. A fifth of it is nearly black (the inside, seen between the rosettes), and its lightest
  fifth is whitened by the sky on its wax. Ours, after the undersides and the dark hearts: 17 28 9, 40 58 20,
  64 90 32, 94 127 47, 134 179 93 with the sand at 216 (`tools/look/leaf-colour.ts --fifths`, the left 45
  hundredths of the belt seen from the beach, between 44 and 61 hundredths of the way down). What is left: the lightest fifth is still a purer green
  than the photograph's (the far leaves had no shine of the sky; since 24 December 2026 every leaf has some,
  `docs/DECISIONS.md`, 193, and a hedge's blue is to its green as 0.45, was 0.40).
- The bench's light is mid-afternoon and warm: a kind measured there has less blue than the same kind at noon.
  Green to red is the number to go by there.
- **The spider lily** in three photographs of the whole plant: 79 102 32, 95 117 29 and 107 140 55, which is 1.22
  to 1.31 of green to red and 0.25 to 0.39 of blue to green. Ours was 69 100 11 (1.44 and 0.11: "acid"), and no
  tone mended the blue, because its leaf was photographed with the sun behind it and has none to multiply. A
  picture like that is given blue as a share of its own green, dot by dot (`plantsConfig.blueOfGreen`): at a
  half, the lily measures 76 99 32. (The same blue added flat turns the leaf's dark veins teal.) How light
  it is was not measured until the sitting's end: beside the same picture's sand the three photographs have
  it 0.47, 0.46 and 0.56 as light; ours was 0.50 in the sun and 0.38 in shade ("dark olive"). Its living
  leaves are 1.28 times its picture (`LILY.green`): 0.57 and 0.43. Measure a kind's lightness beside the
  sand in sun and in shade both, as well as its green to red.
- **The beach sunflower** matches on the whole (78 123 32 for 81 127 45 and 77 115 33) and not in its lightest
  fifth (148 224 60 for 128 171 75 and 137 172 69): in the sun every leaf of ours is a purer, lighter green
  than a photograph's, which is the light on leaves and no kind's own tone.
  (24 December 2026: in a patch of sun in the wood it was 111 171 41; it has red and blue of its own now,
  `docs/DECISIONS.md`, 189.)
- **Shade on white sand** (Rangiroa, `rangiroa-motu-palm-shade-on-white-sand`, dark fifth to light): 38 46 34,
  67 76 74, 86 103 113, 130 153 169, 225 226 226. Ours under the lagoon's palms: 103 114 123, 131 141 147,
  160 168 168, 171 179 178, 183 191 190. The shade's blue-grey is right; what is missing is full sun between
  the fronds' shadows, with a sharp edge to it.

## Sky and light

*References:* towering white cumulus over the sea by day; a single cumulus lit orange and pink at dusk against
grey-blue; a pink band of sunset over a dark sea.

*Approved:* volumetric clouds that are soft, drift and change shape ("truly amazing"); cloud shadows crossing the
island and the water; clouds mirrored in the sea; golden hour and sunset light on the clouds.

*Rejected:* clouds that looked "far too solid"; cumulus that contrasted with the other clouds; noise lumps that
read as snowy mountains; perfect balls that read as bubbles.

*References (photos),* in `reference-photos/sky-and-colour/`: 31 photos from Wikimedia Commons, gathered 19
November 2026 (`SOURCES.md` there): eight plain midday scenes with sand, palms, sea and sky in one frame, from
seven cameras, which are what the table of colours rests on; palms and shrubs; lagoons from the air; the open
ocean; six sunsets; and six of the night (a full moon's disc, the moon rising at dusk, its path on the sea, the
Milky Way), most of them long exposures, which show the night brighter and more coloured than the eye has it.
What the sunsets show: gold and peach low down towards the sun, a grey-blue above, clouds the only thing that
goes pink or red; the sea a dark slate or grey with a narrow path of orange glitter. Not found: a coconut grove
from above; the clear sky from overhead down to the horizon in one frame; a moonlit palm beach at an ordinary
exposure.

*Still weak (Ryan, 19 November 2026):* the "sky box/stars/moon ... could use refinement for realism and
aesthetics".

*Clouds against the photographs (22 December 2026, for Ryan to judge):* flat bases all at one height, lumps with
dark creases between them, crisp edges; a broken row of small cumulus along the horizon even on a clear day; high
cloud broken into ripples; at sunset the clouds' bodies slate and only their edges burning. A fresh judge took them
over the old in five pairs of five. (The test pictures draw the sky from a picture 1024 dots wide and the page from
one of 4096: clouds are judged on the page, or with the harness set to the page's width.)

*Clouds again (24 December 2026):* a great cloud over the sea is wider than it is tall, on a flat base, a
heap with low cumulus about its foot (`docs/DECISIONS.md`, 198). High cloud is fibres and never lumps of one size (204).

*Night (19 November 2026):* a full moon that rises out of the sea in the east as the sun
sets, pale in the dusk with a path of glitter under it, crosses the sky at an even pace, stands high over the
sea from home at midnight and sets in the west at dawn; its disc as wide as the sun's, with grey seas and a
darker limb; its light cold and strong enough to walk by, with the palms' shadows on pale sand, long while it
is low; the sky's own light cold too, where the low sun's warm colours had been kept on through the night;
foam cold, not tan. Phases are to come (`sky-config.ts`, `moonBehindSun`).

*The night sky (20 November 2026, for Ryan to judge):* stars as points of every brightness, the brightest of
them the real ones in their places, turning about the pole through the night; the Milky Way a pale knotted
band split by its rift, bright towards Scorpius; the moon's face the real one's; the moonlit sky a deep blue
(`ROADMAP_HISTORY.md`, "The fourth sitting"). Nine more photographs were gathered for it, into the same folder: four
of the Milky Way (`faint-milky-way-and-stars-in-sky-glow` is the nearest to what the eye sees: a faint haze),
two star fields (`queenstown-southern-cross-star-field`: sparse, as the eye has them under a moon), the moon's
path on a dark sea twice (`andaman-moon-and-moon-path-on-dark-sea`: a slate sky, a small moon, a silver
path), and the full moon small and high over a dark sea. None is quite what the eye sees: a camera shows more
stars and more colour.

*Rejected:* stars as squares of one size; the Milky Way as a broad band of blue noise over half the sky; a
moon whose seas were noise; a moonlit sky that was black.

## Props

Removed for now. Anything that returns should look primitive: made by a castaway from what the island offers.
