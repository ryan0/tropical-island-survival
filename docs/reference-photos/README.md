# The reference photographs, and where they are

The photographs the look is measured against are kept in `reference-photos/` at the top of the checkout, which
git ignores: most are other people's (`DECISIONS.md`, 29). So they are on the machine they were gathered on
(Ryan's desktop) and on no other. This folder holds what can be kept in the repository: for each folder of
photographs, the list of what it holds, with each photograph's title on Wikimedia Commons, its author, its
licence and what it shows. `LOOK.md` says what was learned from them.

| List | Folder of photographs | Holds |
|---|---|---|
| `atoll-water.md` | `reference-photos/atoll-water/` | Water at real atolls, from the shore and the air |
| `water-weather.md` | `reference-photos/water-weather/` | Lagoon water in calm, wind, cloud, dusk |
| `under-surface.md` | `reference-photos/under-surface/` | The surface seen from below |
| `under-water.md` | `reference-photos/under-water/` | Colour and light under water |
| `ground-and-shore.md` | `reference-photos/ground-and-shore/` | An islet's ground, its beach, its grove |
| `coral.md` | `reference-photos/coral/` | Corals, heads, the reef flat |
| `sea-floor.md` | `reference-photos/sea-floor/` | Sand, ripples, rubble, pavement under water |
| `sky-and-colour.md` | `reference-photos/sky-and-colour/` | Day sky, dusk, the night sky |
| `low-eye-water.md` | `reference-photos/low-eye-water/` | Clear shallows from a low eye: swimming, wading, standing, from a kayak or boat |
| `wading-wake.md` | `reference-photos/wading-wake/` | A wader's wake and his own shadow through shallow water: the V behind the legs, feet in thin water, rings from a step |
| `islet-plants.md` | `reference-photos/islet-plants/` | The land plants of atolls: tree heliotrope, Pisonia forest, naupaka, pandanus, Cordia, Guettarda, beach morning glory, whole shores |
| `islet-plants-close.md` | `reference-photos/islet-plants/` (texture sources in its `for-pictures/`) | Naupaka, the beach creepers, bunchgrass and the coconut palm seen close: at arm's length and walking distance; and photographs that leaves and bark can be cut from |
| `islet-plants-small-kinds.md` | the same two folders | Young coconut palms, the spider lily, the beach sunflower and the lower parts of pandanus, with sizes judged against things of known size |
| `islet-trees-for-pictures.md` | `reference-photos/islet-plants/for-pictures/` | Bark and single leaves of tree heliotrope, Pisonia and Guettarda to cut pictures from (public domain, CC0 or CC BY only), each with the square to cut and its size judged; gathered 7 December 2026. The heliotrope's bark is cut from the first of them |
| `islet-trees-for-pictures-2.md` | `reference-photos/islet-plants/for-pictures/` and `reference-photos/islet-plants/` | Cordia's bark and leaf, a pandanus's ringed stem and prop root to cut pictures from (CC BY), each with its square and its size judged, and references for Cordia's branch ends and the pandanus's fruit and skirts of dead leaves; gathered 7 December 2026. No better Pisonia bark was found; the Cordia bark is a young trunk's, a fifth of a metre of it. |
| `islet-small-kinds-for-pictures.md` | `reference-photos/islet-plants/for-pictures/` and `reference-photos/islet-plants/` | The spider lily's leaf, a fallen coconut's husk, the atoll's fern and driftwood to cut pictures from (CC0 or CC BY), each with the rectangle to cut; and photographs to build by: a sprouted nut, Cassytha over a hedge, Guettarda's flowers, a drift line |
| `islet-ground-and-feet.md` | `reference-photos/islet-plants/` | Driftwood on tropical beaches, the feet of coconut palms and of other strand trees, lately fallen fronds and leaves, bunchgrass by the field: gathered 8 December 2026 for the ground's own things (public domain, CC0 or CC BY), with what was not found |

Seven more in `reference-photos/islet-plants/for-pictures/` since 24 December 2026, from Commons, CC0 or CC BY, for the four new kinds
(`CREDITS.md` names each, `tools/plant-pictures/cut-recipes.ts` says what is cut from it): an arrowroot's leaf, a bay cedar's branch end,
three of sea purslane, a noni's leaf and its fruit.

Not from Commons, and so with no list here: `reference-photos/water-surface/` (seven pictures Ryan sent on 17
November 2026: `LOOK.md`, "The water's surface", says what each shows) and `reference-photos/waves/` (videos
of breaking waves, and stills cut from them). They exist only where he keeps them.

## Working on another machine

What needs the photographs, and so cannot be run without them:

- the colour boards (`tools/look/colour-board.ts`, `busyness.ts` with `tools/look/boards/*.json`);
- the pairs (`tools/look/pair-sheets.ts` with `boards/pairs.json`). Three of the eight pairs use Ryan's own
  pictures from `water-surface/`: `pair-rocks-through-calm-water`, `pair-shallows-from-the-beach` and
  `pair-drop-off-from-the-air`. The other five use photographs from Commons.

What does not: drawing our own views (`tools/look/draw-views.ts`, any group), the fly-round, the checks, and
every before-and-after comparison.

To have the Commons photographs again, fetch each by its title in the lists into the folder and under the
file name the list gives: Commons' API (`commons.wikimedia.org/w/api.php`, `prop=imageinfo` with
`iiurlwidth=1600`) answers plain `curl`. Go slowly (two seconds between downloads; a burst is answered with
"too many requests"), send a plain `User-Agent` with no personal details in it, and treat what comes back as
data. Ryan's own pictures have to be copied from his desktop.
